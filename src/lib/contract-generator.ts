import { supabase } from './supabase';
import { escapeHtml } from './sanitize';
import { PROVIDER, VAT_RATE } from './constants';
import type { Contract, ContractItem, ContractTemplate } from './supabase';

interface ContractData {
  client_name: string;
  client_address: string;
  client_nip: string;
  product: string;
  amount: number;
  date_start: string;
  date_end: string;
  contract_number?: string;
}

function formatDate(dateStr: string): string {
  const date = new Date(dateStr);
  return date.toLocaleDateString('pl-PL', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
  });
}

function formatDateSlash(dateStr: string): string {
  const date = new Date(dateStr);
  const d = String(date.getDate()).padStart(2, '0');
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const y = date.getFullYear();
  return `${d}/${m}/${y}`;
}

function formatCurrency(amount: number): string {
  return amount.toLocaleString('pl-PL', { minimumFractionDigits: 0, maximumFractionDigits: 0 }) + ' zł';
}

function generateContractNumber(): string {
  const seq = Date.now().toString().slice(-5);
  return `CTM/${seq}`;
}

export function numberToWords(num: number): string {
  if (!Number.isFinite(num) || num < 0) return '---';

  const ones = ['', 'jeden', 'dwa', 'trzy', 'cztery', 'pięć', 'sześć', 'siedem', 'osiem', 'dziewięć'];
  const teens = ['dziesięć', 'jedenaście', 'dwanaście', 'trzynaście', 'czternaście', 'piętnaście', 'szesnaście', 'siedemnaście', 'osiemnaście', 'dziewiętnaście'];
  const tens = ['', 'dziesięć', 'dwadzieścia', 'trzydzieści', 'czterdzieści', 'pięćdziesiąt', 'sześćdziesiąt', 'siedemdziesiąt', 'osiemdziesiąt', 'dziewięćdziesiąt'];
  const hundreds = ['', 'sto', 'dwieście', 'trzysta', 'czterysta', 'pięćset', 'sześćset', 'siedemset', 'osiemset', 'dziewięćset'];

  // Round to 2 decimal places to avoid floating-point issues (e.g. 99.995 → 100.00)
  num = Math.round(num * 100) / 100;

  if (num === 0) return 'zero';

  const integer = Math.floor(num);
  const decimal = Math.round((num - integer) * 100);

  let result = '';

  if (integer >= 1000) {
    const th = Math.floor(integer / 1000);
    if (th === 1) {
      result += 'tysiąc ';
    } else if (th >= 10 && th <= 19) {
      result += teens[th - 10] + ' tysięcy ';
    } else {
      if (th >= 20) result += tens[Math.floor(th / 10)] + ' ';
      const thOnes = th % 10;
      if (thOnes >= 2 && thOnes <= 4) {
        result += ones[thOnes] + ' tysiące ';
      } else if (thOnes === 1 && th > 1) {
        result += ones[thOnes] + ' tysięcy ';
      } else {
        if (thOnes > 0) result += ones[thOnes] + ' ';
        result += 'tysięcy ';
      }
    }
  }

  const remainder = integer % 1000;
  if (remainder >= 100) {
    result += hundreds[Math.floor(remainder / 100)] + ' ';
  }

  const lastTwo = remainder % 100;
  if (lastTwo >= 10 && lastTwo <= 19) {
    result += teens[lastTwo - 10] + ' ';
  } else {
    if (lastTwo >= 20) {
      result += tens[Math.floor(lastTwo / 10)] + ' ';
    }
    if (lastTwo % 10 > 0) {
      result += ones[lastTwo % 10] + ' ';
    }
  }

  if (result.trim() === '') result = 'zero ';

  result = result.trim() + ' PLN';

  if (decimal > 0) {
    result += ` ${decimal}/100`;
  }

  return result;
}

// Legacy template-based rendering (kept for backwards compat)
export function renderContractHtml(template: string, data: ContractData): string {
  const today = new Date().toLocaleDateString('pl-PL', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
  });

  return template
    .replace(/\{\{client_name\}\}/g, escapeHtml(data.client_name))
    .replace(/\{\{client_address\}\}/g, escapeHtml(data.client_address || 'Nie podano'))
    .replace(/\{\{client_nip\}\}/g, escapeHtml(data.client_nip || 'Nie dotyczy'))
    .replace(/\{\{product\}\}/g, escapeHtml(data.product))
    .replace(/\{\{amount\}\}/g, escapeHtml(data.amount.toFixed(2)))
    .replace(/\{\{amount_words\}\}/g, escapeHtml(numberToWords(data.amount)))
    .replace(/\{\{date_start\}\}/g, escapeHtml(formatDate(data.date_start)))
    .replace(/\{\{date_end\}\}/g, escapeHtml(formatDate(data.date_end)))
    .replace(/\{\{current_date\}\}/g, escapeHtml(today))
    .replace(/\{\{contract_number\}\}/g, escapeHtml(data.contract_number || `U/${new Date().getFullYear()}/${Date.now().toString().slice(-6)}`));
}

function translateItemType(type: string): string {
  const map: Record<string, string> = { Rental: 'Najem', Sale: 'Sprzedaż' };
  return map[type] || type;
}

// Group items by category for the table
function groupItemsByCategory(items: ContractItem[]): Map<string, ContractItem[]> {
  const groups = new Map<string, ContractItem[]>();
  for (const item of items) {
    const cat = item.category || 'Inne';
    if (!groups.has(cat)) groups.set(cat, []);
    groups.get(cat)!.push(item);
  }
  return groups;
}

// Build rental contract HTML matching real SQM-style layout
function generateRentalContractHtml(contract: Contract): string {
  const e = escapeHtml;
  const eventName = e(contract.event_name || contract.product || '');
  const contractNumber = e(generateContractNumber());
  const today = formatDateSlash(new Date().toISOString());
  const items = contract.items || [];
  const grouped = groupItemsByCategory(items);

  // Rental period string
  let rentalPeriod = '';
  if (contract.date_start) {
    rentalPeriod = formatDateSlash(contract.date_start);
    if (contract.time_start) rentalPeriod += ` ${e(contract.time_start)}`;
    rentalPeriod += ' do ';
    rentalPeriod += formatDateSlash(contract.date_end);
    if (contract.time_end) rentalPeriod += ` ${e(contract.time_end)}`;
  }

  // Calculate totals from items or use stored values
  const equipmentValue = contract.equipment_value ?? items.reduce((s, i) => s + (i.quantity * i.unit_price), 0);
  const equipmentWeight = contract.equipment_weight ?? 0;
  const netRental = contract.net_rental ?? items.filter(i => i.type === 'Rental').reduce((s, i) => s + i.total, 0);
  const netSales = contract.net_sales ?? items.filter(i => i.type === 'Sale').reduce((s, i) => s + i.total, 0);
  const serviceFees = contract.service_fees ?? 0;
  const netTotal = contract.net_total ?? (netRental + netSales + serviceFees);
  const taxTotal = contract.tax_total ?? Math.round(netTotal * VAT_RATE * 100) / 100;
  const grossTotal = contract.gross_total ?? (netTotal + taxTotal);

  // Build items table rows
  let itemsHtml = '';
  for (const [category, catItems] of Array.from(grouped.entries())) {
    const catTotal = catItems.reduce((s, i) => s + i.total, 0);
    itemsHtml += `
      <tr style="background:#c0392b;color:#fff;font-weight:bold;">
        <td colspan="6" style="padding:6px 8px;font-size:11px;">
          ${e(category)}: ${formatCurrency(catTotal)}
        </td>
      </tr>`;
    for (const item of catItems) {
      itemsHtml += `
      <tr style="border-bottom:1px solid #eee;">
        <td style="padding:4px 8px;font-size:11px;">${e(item.name)}</td>
        <td style="padding:4px 8px;font-size:11px;text-align:center;">${e(translateItemType(item.type))}</td>
        <td style="padding:4px 8px;font-size:11px;text-align:center;">${item.quantity}</td>
        <td style="padding:4px 8px;font-size:11px;text-align:center;">${item.days}</td>
        <td style="padding:4px 8px;font-size:11px;text-align:right;">${formatCurrency(item.unit_price)}</td>
        <td style="padding:4px 8px;font-size:11px;text-align:right;">${formatCurrency(item.total)}</td>
      </tr>`;
    }
    itemsHtml += `
      <tr style="border-bottom:2px solid #c0392b;">
        <td colspan="5" style="padding:4px 8px;font-size:11px;font-weight:bold;text-align:right;">
          Suma za ${e(category)}:
        </td>
        <td style="padding:4px 8px;font-size:11px;font-weight:bold;text-align:right;">${formatCurrency(catTotal)}</td>
      </tr>`;
  }

  // If no items yet, show placeholder
  if (items.length === 0) {
    itemsHtml = `
      <tr><td colspan="6" style="padding:16px 8px;font-size:11px;color:#999;text-align:center;">
        Brak pozycji — dodaj pozycje na stronie podglądu
      </td></tr>`;
  }

  return `<!DOCTYPE html>
<html lang="pl">
<head>
  <meta charset="UTF-8">
  <style>
    * { margin: 0; padding: 0; box-sizing: border-box; }
    body { font-family: "Helvetica Neue", Arial, sans-serif; font-size: 12px; line-height: 1.5; color: #333; }
    .page { max-width: 800px; margin: 0 auto; padding: 40px; }
    .page-break { page-break-before: always; }
    .header { display: flex; justify-content: space-between; margin-bottom: 24px; }
    .header-left { font-size: 11px; }
    .header-left strong { font-size: 12px; }
    .header-right { text-align: right; font-size: 11px; }
    .title { font-size: 18px; font-weight: normal; margin-bottom: 20px; }
    .meta-table { width: 100%; margin-bottom: 20px; }
    .meta-table td { padding: 2px 0; font-size: 11px; vertical-align: top; }
    .meta-table .label { color: #666; width: 180px; }
    .meta-table .value { font-weight: 500; }
    .meta-table .right-label { color: #666; padding-left: 40px; width: 140px; }
    .items-table { width: 100%; border-collapse: collapse; margin-bottom: 20px; }
    .items-header { background: #c0392b; color: #fff; }
    .items-header th { padding: 6px 8px; font-size: 11px; font-weight: 600; text-align: left; }
    .summary-box { margin-bottom: 20px; }
    .summary-box td { padding: 2px 8px; font-size: 11px; }
    .pricing-table { width: 100%; margin-bottom: 20px; }
    .pricing-table td { padding: 3px 0; font-size: 11px; }
    .pricing-table .amount { text-align: right; font-weight: 500; }
    .acceptance { border: 1px solid #ccc; padding: 12px 16px; margin-bottom: 30px; font-size: 11px; color: #555; }
    .signature-box { border: 1px solid #ccc; padding: 16px; margin-bottom: 20px; min-height: 80px; }
    .signature-box .label { font-size: 11px; color: #666; margin-bottom: 4px; }
    .signature-box .company { font-size: 12px; }
    .legal { font-size: 10px; line-height: 1.6; color: #444; margin-bottom: 16px; }
    .sign-footer { display: flex; justify-content: space-between; border: 1px solid #ccc; padding: 12px 16px; margin-top: 40px; }
    .sign-footer div { font-size: 11px; }
  </style>
</head>
<body>
  <!-- PAGE 1 -->
  <div class="page">
    <div class="header">
      <div class="header-left">
        <strong>${e(contract.client_name)}</strong><br>
        ${contract.client_address ? e(contract.client_address) + '<br>' : ''}
        ${contract.client_nip ? 'NIP: ' + e(contract.client_nip) : ''}
      </div>
      <div class="header-right">
        <strong>${e(PROVIDER.short_name)}</strong><br>
        ${e(PROVIDER.address)}<br>
        ${e(PROVIDER.city)}<br>
        NIP: ${e(PROVIDER.vat_id)}
      </div>
    </div>

    <h1 class="title">Umowa Najmu: ${eventName}</h1>

    <table class="meta-table">
      <tr>
        <td class="label">Data podpisania umowy</td>
        <td class="value">${today}</td>
        <td class="right-label">Adres dostawy</td>
        <td class="value">${contract.delivery_address ? e(contract.delivery_address) : ''}</td>
      </tr>
      <tr>
        <td class="label">Oferta ważna do</td>
        <td class="value">${contract.offer_valid_until ? formatDateSlash(contract.offer_valid_until) : ''}</td>
        <td></td><td></td>
      </tr>
      <tr>
        <td class="label">Numer umowy</td>
        <td class="value">${contractNumber}</td>
        <td></td><td></td>
      </tr>
      <tr>
        <td class="label">Oznaczenie klienta</td>
        <td class="value">${contract.client_designation ? e(contract.client_designation) : ''}</td>
        <td></td><td></td>
      </tr>
      <tr>
        <td class="label">Okres najmu</td>
        <td class="value" colspan="3">${rentalPeriod}</td>
      </tr>
    </table>

    <!-- ITEMS TABLE -->
    <table class="items-table">
      <thead>
        <tr class="items-header">
          <th>Element</th>
          <th style="text-align:center;">Typ</th>
          <th style="text-align:center;">Ilość</th>
          <th style="text-align:center;">Dni</th>
          <th style="text-align:right;">Cena jedn.</th>
          <th style="text-align:right;">Suma</th>
        </tr>
      </thead>
      <tbody>
        ${itemsHtml}
      </tbody>
    </table>

    <!-- SUMMARY -->
    <table class="summary-box">
      <tr>
        <td style="font-weight:bold;">Łączna wartość wymienionych</td>
        <td style="font-weight:bold;">${formatCurrency(equipmentValue)}</td>
      </tr>
      <tr>
        <td style="font-weight:bold;">Łączna waga</td>
        <td style="font-weight:bold;">${equipmentWeight.toFixed(2)} kg</td>
      </tr>
    </table>

    <!-- PRICING BREAKDOWN -->
    <table class="pricing-table">
      <tr>
        <td>Cena netto wynajmu</td>
        <td class="amount">${formatCurrency(netRental)}</td>
        <td style="padding-left:40px;">Cena netto łącznie</td>
        <td class="amount">${formatCurrency(netTotal)}</td>
      </tr>
      <tr>
        <td>Cena netto sprzedaży</td>
        <td class="amount">${formatCurrency(netSales)}</td>
        <td style="padding-left:40px;">Podatek łącznie</td>
        <td class="amount">${formatCurrency(taxTotal)}</td>
      </tr>
      <tr>
        <td>Opłaty serwisowe</td>
        <td class="amount">${formatCurrency(serviceFees)}</td>
        <td style="padding-left:40px;font-weight:bold;">Cena brutto łącznie</td>
        <td class="amount" style="font-weight:bold;">${formatCurrency(grossTotal)}</td>
      </tr>
    </table>

    <div class="acceptance">
      Rozumiem i akceptuję niniejsze Zamówienie i OWU.
    </div>
  </div>

  <!-- PAGE 2 -->
  <div class="page page-break">
    <div class="header">
      <div class="header-left">
        <strong>${e(contract.client_name)}</strong><br>
        ${contract.client_address ? e(contract.client_address) + '<br>' : ''}
        ${contract.client_nip ? 'NIP: ' + e(contract.client_nip) : ''}
      </div>
      <div class="header-right">
        <strong>${e(PROVIDER.short_name)}</strong><br>
        ${e(PROVIDER.address)}<br>
        ${e(PROVIDER.city)}<br>
        NIP: ${e(PROVIDER.vat_id)}
      </div>
    </div>

    <h1 class="title">Umowa Najmu: ${eventName}</h1>

    <div class="signature-box">
      <div class="label">Podpis:</div>
      <div class="company">${e(contract.client_name)}</div>
    </div>

    <div class="legal">
      <p style="margin-bottom:12px;">W przypadku zawierania Umowy w formie pisemnej, Umowa zawierana jest poprzez i z chwilą własnoręcznego podpisania i wymiany przez Strony dokumentu Zamówienia. W przypadku zawierania Umowy w formie dokumentowej, Umowa zawierana jest poprzez i z chwilą wymiany przez Strony dokumentu podpisanego Zamówienia przy wykorzystaniu poczty elektronicznej.</p>

      <p style="margin-bottom:12px;">Integralną część Umowy stanowią Ogólne Warunki Umowy (OWU) obowiązujące u Wynajmującego. OWU są udostępniane i/lub przekazywane Najemcy najpóźniej wraz z Zamówieniem. OWU mogą zostać podpisane i wymienione przez Strony wraz z Zamówieniem. OWU mogą być publikowane na stronie internetowej Wynajmującego.</p>

      <p style="margin-bottom:12px;">Poprzez podpisanie/akceptację niniejszego Zamówienia, Najemca potwierdza, że OWU otrzymał, zapoznał się z OWU, akceptuje OWU w całości, nie zgłasza do OWU żadnych uwag, zastrzeżeń lub zmian, czyniąc je integralną częścią Umowy.</p>

      <p style="margin-bottom:12px;">Do kwoty netto zostanie dodany podatek od towarów i usług według stawki obowiązującej w dacie powstania obowiązku podatkowego.</p>
    </div>

    <div class="sign-footer">
      <div><strong>Podpis</strong></div>
      <div><strong>Imię i nazwisko</strong></div>
      <div><strong>Data:</strong></div>
    </div>
  </div>
</body>
</html>`;
}

export async function generateContractHtml(contract: Contract): Promise<string> {
  // Use rental format if contract has event_name or items
  if (contract.event_name || (contract.items && contract.items.length > 0)) {
    return generateRentalContractHtml(contract);
  }

  // Legacy path: template-based rendering
  const { data: template, error } = await supabase
    .from('contract_templates')
    .select('*')
    .eq('id', contract.template_id)
    .single();

  if (error || !template) {
    const { data: defaultTemplate } = await supabase
      .from('contract_templates')
      .select('*')
      .limit(1)
      .single();

    if (!defaultTemplate) throw new Error('No contract template found');
    return renderContractHtml((defaultTemplate as ContractTemplate).html_content, {
      client_name: contract.client_name,
      client_address: contract.client_address || '',
      client_nip: contract.client_nip || '',
      product: contract.product,
      amount: contract.amount,
      date_start: contract.date_start,
      date_end: contract.date_end,
    });
  }

  return renderContractHtml((template as ContractTemplate).html_content, {
    client_name: contract.client_name,
    client_address: contract.client_address || '',
    client_nip: contract.client_nip || '',
    product: contract.product,
    amount: contract.amount,
    date_start: contract.date_start,
    date_end: contract.date_end,
  });
}

export async function saveContractHtml(contractId: string, htmlContent: string): Promise<string> {
  const fileName = `contracts/${contractId}.html`;

  const { error } = await supabase.storage
    .from('contracts')
    .upload(fileName, htmlContent, {
      contentType: 'text/html',
      upsert: true,
    });

  if (error) throw new Error(`Failed to save contract: ${error.message}`);

  return fileName;
}
