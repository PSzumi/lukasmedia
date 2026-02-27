import { NextRequest, NextResponse } from 'next/server';
import { supabase } from '@/lib/supabase';
import { isValidUUID } from '@/lib/validation';
import { generateContractHtml } from '@/lib/contract-generator';
import { createCalendarEvent } from '@/lib/google-calendar';
import { sendWhatsAppMessage } from '@/lib/whatsapp';
import { updateContractRow } from '@/lib/google-sheets';

// POST: Sign contract (client submits signature)
export async function POST(
  request: NextRequest,
  { params }: { params: { id: string } }
) {
  try {
    const { id } = params;

    if (!isValidUUID(id)) {
      return NextResponse.json({ error: 'Nieprawidłowy format ID umowy' }, { status: 400 });
    }

    const body = await request.json();
    const { signature_image, scroll_completed_at } = body;

    if (!signature_image) {
      return NextResponse.json({ error: 'Podpis jest wymagany' }, { status: 400 });
    }

    if (typeof signature_image !== 'string' || !signature_image.startsWith('data:image/png;base64,')) {
      return NextResponse.json({ error: 'Nieprawidłowy format podpisu' }, { status: 400 });
    }

    // Validate signature size (max ~1MB base64)
    if (signature_image.length > 1_500_000) {
      return NextResponse.json({ error: 'Podpis jest zbyt duży' }, { status: 400 });
    }

    // Find contract
    const { data: contract, error: findError } = await supabase
      .from('contracts')
      .select('*, salespeople(phone, name)')
      .or(`token.eq.${id},id.eq.${id}`)
      .single();

    if (findError || !contract) {
      return NextResponse.json({ error: 'Nie znaleziono umowy' }, { status: 404 });
    }

    if (contract.status !== 'sent') {
      return NextResponse.json(
        { error: `Nie można podpisać umowy o statusie: ${contract.status}` },
        { status: 400 }
      );
    }

    // Save signature image to Supabase Storage
    const signatureFileName = `signatures/${contract.id}_signature.png`;
    const signatureBuffer = Buffer.from(
      signature_image.replace(/^data:image\/\w+;base64,/, ''),
      'base64'
    );

    await supabase.storage
      .from('contracts')
      .upload(signatureFileName, signatureBuffer, {
        contentType: 'image/png',
        upsert: true,
      });

    // Generate signed HTML with embedded signature and content hash for integrity
    const signedPdfPath = `contracts/${contract.id}_signed.html`;
    let contentHash = '';
    try {
      const baseHtml = await generateContractHtml(contract);

      // Compute SHA-256 hash of contract content for integrity verification
      const hashBuffer = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(baseHtml));
      contentHash = Array.from(new Uint8Array(hashBuffer)).map(b => b.toString(16).padStart(2, '0')).join('');

      const signatureTag = `<div style="margin-top:40px;"><p><strong>Podpis klienta:</strong></p><img src="${signature_image}" style="max-width:300px;height:auto;" alt="Podpis klienta"/><p style="font-size:11px;color:#666;">Podpisano: ${new Date().toLocaleString('pl-PL')}</p><p style="font-size:9px;color:#999;">Hash treści: ${contentHash}</p></div>`;
      const signedHtml = baseHtml.replace('</body>', `${signatureTag}</body>`);

      await supabase.storage
        .from('contracts')
        .upload(signedPdfPath, signedHtml, {
          contentType: 'text/html',
          upsert: true,
        });
    } catch (genError) {
      console.error('Signed HTML generation error:', genError);
    }

    // Atomic transition: sent → signed (WHERE status='sent' prevents race condition)
    const { data: updated, error: updateError } = await supabase
      .from('contracts')
      .update({
        status: 'signed',
        signature_image: signatureFileName,
        signed_pdf_path: signedPdfPath,
        scroll_completed_at: scroll_completed_at || null,
        signed_at: new Date().toISOString(),
        updated_at: new Date().toISOString(),
      })
      .eq('id', contract.id)
      .eq('status', 'sent')
      .select('id')
      .single();

    if (updateError) {
      console.error('Contract sign error:', updateError);
      return NextResponse.json({ error: 'Nie udało się podpisać umowy' }, { status: 500 });
    }
    if (!updated) {
      return NextResponse.json({ error: 'Umowa została już podpisana lub anulowana' }, { status: 409 });
    }

    // Create Google Calendar event
    try {
      const eventId = await createCalendarEvent({
        summary: `Najem: ${contract.client_name} - ${contract.event_name || contract.product}`,
        description: `Kwota: ${contract.amount} PLN netto\nOkres najmu: ${contract.date_start}${contract.time_start ? ' ' + contract.time_start : ''} - ${contract.date_end}${contract.time_end ? ' ' + contract.time_end : ''}`,
        startDate: contract.date_start,
        endDate: contract.date_end,
        startTime: contract.time_start || undefined,
        endTime: contract.time_end || undefined,
      });

      await supabase
        .from('contracts')
        .update({ calendar_event_id: eventId })
        .eq('id', contract.id);
    } catch (calError) {
      console.error('Google Calendar error:', calError);
    }

    // Update Google Sheets
    updateContractRow(contract.id, {
      status: 'signed',
      signedAt: new Date().toISOString(),
    });

    // Notify salesperson via WhatsApp
    const salesperson = contract.salespeople as { phone: string; name: string } | null;
    if (salesperson?.phone) {
      try {
        await sendWhatsAppMessage(
          salesperson.phone,
          `Klient ${contract.client_name} podpisał umowę najmu!\n\n` +
          `Wydarzenie: ${contract.event_name || contract.product}\n` +
          `Kwota: ${contract.amount} PLN netto\n` +
          `Wydarzenie dodane do kalendarza.`
        );
      } catch (e) {
        console.error('WhatsApp notification error:', e);
      }
    }

    return NextResponse.json({ status: 'signed' });
  } catch (error) {
    console.error('Błąd podpisywania umowy:', error);
    return NextResponse.json({ error: 'Wewnętrzny błąd serwera' }, { status: 500 });
  }
}
