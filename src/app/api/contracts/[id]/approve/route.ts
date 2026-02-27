import { NextRequest, NextResponse } from 'next/server';
import { supabase } from '@/lib/supabase';
import { sendWhatsAppMessage } from '@/lib/whatsapp';

// POST: Approve contract and generate client signing link
export async function POST(
  request: NextRequest,
  { params }: { params: { id: string } }
) {
  try {
    const { id } = params;

    // Find contract
    const { data: contract, error: findError } = await supabase
      .from('contracts')
      .select('*, salespeople(phone)')
      .or(`token.eq.${id},id.eq.${id}`)
      .single();

    if (findError || !contract) {
      return NextResponse.json({ error: 'Contract not found' }, { status: 404 });
    }

    if (contract.status !== 'draft') {
      return NextResponse.json(
        { error: `Contract cannot be approved from status: ${contract.status}` },
        { status: 400 }
      );
    }

    // Update status to approved
    const { error: updateError } = await supabase
      .from('contracts')
      .update({
        status: 'sent',
        updated_at: new Date().toISOString(),
      })
      .eq('id', contract.id);

    if (updateError) {
      return NextResponse.json({ error: updateError.message }, { status: 500 });
    }

    const appUrl = process.env.NEXT_PUBLIC_APP_URL || 'https://app.example.com';
    const signLink = `${appUrl}/contract/${contract.token}/sign`;

    // Notify salesperson via WhatsApp
    const salespersonPhone = (contract as Record<string, unknown> & { salespeople?: { phone: string } }).salespeople?.phone;
    if (salespersonPhone) {
      try {
        await sendWhatsAppMessage(
          salespersonPhone,
          `Umowa zatwierdzona!\n\n` +
          `Klient: ${contract.client_name}\n` +
          `Link do podpisu dla klienta:\n${signLink}`
        );
      } catch (e) {
        console.error('WhatsApp notification error:', e);
      }
    }

    return NextResponse.json({
      status: 'sent',
      sign_link: signLink,
    });
  } catch (error) {
    console.error('Approve contract error:', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}
