import { NextRequest, NextResponse } from 'next/server';
import { supabase } from '@/lib/supabase';
import { isValidUUID } from '@/lib/validation';
import { sendWhatsAppMessage } from '@/lib/whatsapp';
import { updateContractRow } from '@/lib/google-sheets';
import { requireAuth, isAuthError } from '@/lib/auth';
import { APP_URL } from '@/lib/config';
import { t } from '@/lib/i18n';

// POST: Approve contract (draft → sent) and generate client signing link
export async function POST(
  request: NextRequest,
  { params }: { params: { id: string } }
) {
  const auth = await requireAuth();
  if (isAuthError(auth)) return auth;

  try {
    const { id } = params;

    if (!isValidUUID(id)) {
      return NextResponse.json({ error: t['error.contracts.invalidId'] }, { status: 400 });
    }

    // Find contract
    const { data: contract, error: findError } = await supabase
      .from('contracts')
      .select('*, salespeople(phone)')
      .or(`token.eq.${id},id.eq.${id}`)
      .single();

    if (findError || !contract) {
      return NextResponse.json({ error: t['error.contracts.notFound'] }, { status: 404 });
    }

    if (contract.status !== 'draft') {
      return NextResponse.json(
        { error: `Nie można zatwierdzić umowy o statusie: ${contract.status}` },
        { status: 400 }
      );
    }

    // Atomic transition: draft → sent (WHERE status='draft' prevents race condition)
    const { data: updated, error: updateError } = await supabase
      .from('contracts')
      .update({
        status: 'sent',
        updated_at: new Date().toISOString(),
      })
      .eq('id', contract.id)
      .eq('status', 'draft')
      .select('id')
      .single();

    if (updateError) {
      console.error('Contract approve error:', updateError);
      return NextResponse.json({ error: t['error.contracts.approveFailed'] }, { status: 500 });
    }
    if (!updated) {
      return NextResponse.json({ error: t['error.contracts.alreadyProcessed'] }, { status: 409 });
    }

    const signLink = `${APP_URL}/contract/${contract.token}/sign`;

    // Notify salesperson via WhatsApp
    const salesperson = contract.salespeople as { phone: string } | null;
    const salespersonPhone = salesperson?.phone;
    if (salespersonPhone) {
      try {
        await sendWhatsAppMessage(
          salespersonPhone,
          `Umowa najmu zatwierdzona!\n\n` +
          `Klient: ${contract.client_name}\n` +
          `Wydarzenie: ${contract.event_name || contract.product}\n` +
          `Link do podpisu dla klienta:\n${signLink}`
        );
      } catch (e) {
        console.error('WhatsApp notification error:', e);
      }
    }

    // Notify client via WhatsApp
    if (contract.client_phone) {
      try {
        await sendWhatsAppMessage(
          contract.client_phone,
          `Dzień dobry,\n\n` +
          `Umowa najmu na wydarzenie "${contract.event_name || contract.product}" jest gotowa do podpisu.\n\n` +
          `Prosimy o zapoznanie się z treścią i podpisanie umowy:\n${signLink}\n\n` +
          `Pozdrawiamy,\nCT Media Group`
        );
      } catch (e) {
        console.error('Błąd powiadomienia klienta:', e);
      }
    }

    // Update Google Sheets
    updateContractRow(contract.id, { status: 'sent', signLink }).catch((e: unknown) => console.error('Google Sheets update error:', e));

    return NextResponse.json({
      status: 'sent',
      sign_link: signLink,
    });
  } catch (error) {
    console.error('Błąd zatwierdzania umowy:', error);
    return NextResponse.json({ error: t['error.internal'] }, { status: 500 });
  }
}
