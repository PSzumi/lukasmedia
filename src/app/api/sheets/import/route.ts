import { NextResponse } from 'next/server';
import { readInputRows, writeImportResult } from '@/lib/google-sheets';
import { createContract, ContractValidationError } from '@/lib/create-contract';
import { supabase } from '@/lib/supabase';
import { sendWhatsAppMessage } from '@/lib/whatsapp';
import { requireAdmin, isAuthError } from '@/lib/auth';

export async function GET() {
  const auth = await requireAdmin();
  if (isAuthError(auth)) return auth;

  try {
    const rows = await readInputRows();
    const szczegoly: { wiersz: number; status: string; idUmowy?: string }[] = [];

    for (const row of rows) {
      // Pomiń już przetworzone wiersze
      if (row.status) continue;

      try {
        // Walidacja wymaganych pól
        if (!row.clientName || !row.eventName || !row.dateStart || !row.dateEnd) {
          await writeImportResult(row.rowIndex, 'błąd: brakujące pola', null, null);
          szczegoly.push({ wiersz: row.rowIndex, status: 'błąd: brakujące pola' });
          continue;
        }

        // Wyszukaj handlowca po nazwisku
        let salespersonId: string | null = null;
        if (row.salespersonName) {
          const { data: sp } = await supabase
            .from('salespeople')
            .select('id')
            .ilike('name', row.salespersonName)
            .limit(1)
            .single();
          salespersonId = sp?.id || null;
        }

        const contract = await createContract({
          client_name: row.clientName,
          event_name: row.eventName,
          date_start: row.dateStart,
          date_end: row.dateEnd,
          time_start: row.timeStart,
          time_end: row.timeEnd,
          amount: row.amount ?? undefined,
          client_address: row.clientAddress,
          client_nip: row.clientNip,
          client_phone: row.clientPhone,
          delivery_address: row.deliveryAddress,
          salesperson_id: salespersonId,
        });

        const appUrl = process.env.NEXT_PUBLIC_APP_URL || 'https://app.example.com';
        const reviewLink = `${appUrl}/contract/${contract.token}/review`;

        // Powiadom handlowca przez WhatsApp
        if (salespersonId) {
          try {
            const { data: sp } = await supabase
              .from('salespeople')
              .select('phone')
              .eq('id', salespersonId)
              .single();

            if (sp?.phone) {
              await sendWhatsAppMessage(
                sp.phone,
                `Nowa umowa z arkusza!\n\n` +
                `Klient: ${row.clientName}\n` +
                `Wydarzenie: ${row.eventName}\n` +
                `Podgląd i edycja:\n${reviewLink}`
              );
            }
          } catch (e) {
            console.error('Błąd powiadomienia WhatsApp:', e);
          }
        }

        await writeImportResult(row.rowIndex, 'draft', contract.id, reviewLink);
        szczegoly.push({ wiersz: row.rowIndex, status: 'utworzono', idUmowy: contract.id });
      } catch (error) {
        const msg = error instanceof ContractValidationError
          ? `błąd: ${error.message}`
          : 'błąd: wewnętrzny błąd';
        await writeImportResult(row.rowIndex, msg, null, null);
        szczegoly.push({ wiersz: row.rowIndex, status: msg });
      }
    }

    const utworzono = szczegoly.filter(r => r.status === 'utworzono').length;
    const bledy = szczegoly.filter(r => r.status.startsWith('błąd')).length;

    return NextResponse.json({
      przetworzono: szczegoly.length,
      utworzono,
      bledy,
      szczegoly,
    });
  } catch (error) {
    console.error('Błąd importu z arkusza:', error);
    return NextResponse.json({ error: 'Import nie powiódł się' }, { status: 500 });
  }
}
