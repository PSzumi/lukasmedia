import { escapeHtml } from '@/lib/sanitize';
import { PROVIDER } from '@/lib/constants';
import type { Contract } from '@/lib/supabase';

export function buildFallbackHtml(data: Contract): string {
  const eventName = escapeHtml(data.event_name || data.product || '');

  // Rental contract format
  if (data.event_name) {
    let rentalPeriod = escapeHtml(data.date_start);
    if (data.time_start) rentalPeriod += ` ${escapeHtml(data.time_start)}`;
    rentalPeriod += ` - ${escapeHtml(data.date_end)}`;
    if (data.time_end) rentalPeriod += ` ${escapeHtml(data.time_end)}`;

    return `
      <div style="font-family: Arial, sans-serif; max-width: 800px; margin: 0 auto; padding: 40px; line-height: 1.5; font-size: 12px;">
        <div style="display:flex;justify-content:space-between;margin-bottom:24px;">
          <div>
            <strong>${escapeHtml(data.client_name)}</strong><br>
            ${data.client_address ? escapeHtml(data.client_address) + '<br>' : ''}
            ${data.client_nip ? 'NIP: ' + escapeHtml(data.client_nip) : ''}
          </div>
          <div style="text-align:right;">
            <strong>${escapeHtml(PROVIDER.short_name)}</strong><br>
            ${escapeHtml(PROVIDER.address)}<br>${escapeHtml(PROVIDER.city)}<br>NIP: ${escapeHtml(PROVIDER.vat_id)}
          </div>
        </div>
        <h1 style="font-size:18px;font-weight:normal;margin-bottom:16px;">Umowa Najmu: ${eventName}</h1>
        <p style="margin-bottom:8px;"><strong>Okres najmu:</strong> ${rentalPeriod}</p>
        ${data.delivery_address ? `<p style="margin-bottom:8px;"><strong>Adres dostawy:</strong> ${escapeHtml(data.delivery_address)}</p>` : ''}
        <p style="margin-bottom:16px;"><strong>Kwota brutto:</strong> ${Number(data.amount).toFixed(2)} zł</p>
        <div style="border:1px solid #ccc;padding:12px;margin:20px 0;">
          <p>Rozumiem i akceptuję niniejsze Zamówienie i OWU.</p>
        </div>
        <div style="border:1px solid #ccc;padding:16px;margin-top:30px;">
          <p style="color:#666;font-size:11px;">Podpis:</p>
          <p>${escapeHtml(data.client_name)}</p>
        </div>
      </div>`;
  }

  // Legacy format
  return `
    <div style="font-family: Arial, sans-serif; max-width: 800px; margin: 0 auto; padding: 40px; line-height: 1.6;">
      <h1 style="text-align: center; font-size: 18px;">UMOWA O SWIADCZENIE USLUG</h1>
      <p style="text-align: center;">zawarta w dniu ${escapeHtml(new Date(data.created_at).toLocaleDateString('pl-PL'))}</p>
      <div style="margin: 30px 0;">
        <p><strong>Zleceniodawca:</strong> ${escapeHtml(data.client_name)}</p>
        <p>Adres: ${escapeHtml(data.client_address || 'Nie podano')}</p>
        <p>NIP: ${escapeHtml(data.client_nip || 'Nie dotyczy')}</p>
      </div>
      <div style="margin: 30px 0;">
        <p><strong>Zleceniobiorca:</strong> ${escapeHtml(PROVIDER.short_name)}</p>
        <p>Adres: ${escapeHtml(PROVIDER.address)}, ${escapeHtml(PROVIDER.city)}</p>
        <p>NIP: ${escapeHtml(PROVIDER.vat_id)}</p>
      </div>
      <div style="margin: 20px 0;">
        <p><strong>&sect; 1. Przedmiot umowy</strong></p>
        <p>${escapeHtml(data.product)}</p>
      </div>
      <div style="margin: 20px 0;">
        <p><strong>&sect; 2. Okres</strong></p>
        <p>Od <strong>${escapeHtml(data.date_start)}</strong> do <strong>${escapeHtml(data.date_end)}</strong></p>
      </div>
      <div style="margin: 20px 0;">
        <p><strong>&sect; 3. Wynagrodzenie</strong></p>
        <p style="font-size: 16px; font-weight: bold;">${escapeHtml(Number(data.amount).toFixed(2))} PLN netto</p>
      </div>
    </div>
  `;
}
