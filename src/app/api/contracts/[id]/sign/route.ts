import { NextRequest, NextResponse } from 'next/server';
import { supabase } from '@/lib/supabase';
import { isValidUUID } from '@/lib/validation';
import { escapeHtml } from '@/lib/sanitize';
import { generateContractHtml } from '@/lib/contract-generator';
import { createCalendarEvent } from '@/lib/google-calendar';
import { sendWhatsAppMessage } from '@/lib/whatsapp';
import { updateContractRow } from '@/lib/google-sheets';
import { signContractSchema, formatZodError } from '@/lib/schemas';
import { t } from '@/lib/i18n';

// POST: Sign contract (client submits signature)
export async function POST(
  request: NextRequest,
  { params }: { params: { id: string } }
) {
  try {
    const { id } = params;

    if (!isValidUUID(id)) {
      return NextResponse.json({ error: t['error.contracts.invalidId'] }, { status: 400 });
    }

    const body = await request.json();

    const parsed = signContractSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: formatZodError(parsed.error) }, { status: 400 });
    }

    const { signature_image, scroll_completed_at } = parsed.data;

    // Find contract
    const { data: contract, error: findError } = await supabase
      .from('contracts')
      .select('*, salespeople(phone, name)')
      .or(`token.eq.${id},id.eq.${id}`)
      .single();

    if (findError || !contract) {
      return NextResponse.json({ error: t['error.contracts.notFound'] }, { status: 404 });
    }

    if (contract.status !== 'sent') {
      return NextResponse.json(
        { error: `Nie można podpisać umowy o statusie: ${contract.status}` },
        { status: 400 }
      );
    }

    // Atomic transition: sent → signed (WHERE status='sent' prevents race condition)
    // Done BEFORE storage uploads to avoid TOCTOU — only the winner proceeds
    const signatureFileName = `signatures/${contract.id}_signature.png`;
    const signedPdfPath = `contracts/${contract.id}_signed.html`;

    const { data: updated, error: updateError } = await supabase
      .from('contracts')
      .update({
        status: 'signed',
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
      return NextResponse.json({ error: t['error.contracts.signFailed'] }, { status: 500 });
    }
    if (!updated) {
      return NextResponse.json({ error: t['error.contracts.alreadySignedOrCancelled'] }, { status: 409 });
    }

    // Save signature image to Supabase Storage (after atomic update succeeded)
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
    try {
      const baseHtml = await generateContractHtml(contract);

      // Compute SHA-256 hash of contract content for integrity verification
      const hashBuffer = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(baseHtml));
      const contentHash = Array.from(new Uint8Array(hashBuffer)).map(b => b.toString(16).padStart(2, '0')).join('');

      // Escape signature data URL to prevent stored XSS via attribute injection
      const escapedSig = escapeHtml(signature_image);
      const signatureTag = `<div style="margin-top:40px;"><p><strong>Podpis klienta:</strong></p><img src="${escapedSig}" style="max-width:300px;height:auto;" alt="Podpis klienta"/><p style="font-size:11px;color:#666;">Podpisano: ${new Date().toLocaleString('pl-PL')}</p><p style="font-size:9px;color:#999;">Hash treści: ${contentHash}</p></div>`;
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

    // Update file paths in DB after storage uploads
    await supabase
      .from('contracts')
      .update({
        signature_image: signatureFileName,
        signed_pdf_path: signedPdfPath,
      })
      .eq('id', contract.id);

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
    }).catch((e: unknown) => console.error('Google Sheets update error:', e));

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
    return NextResponse.json({ error: t['error.internal'] }, { status: 500 });
  }
}
