import { supabase } from './supabase';
import type { Contract, ContractTemplate } from './supabase';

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

function numberToWords(num: number): string {
  // Simplified Polish number to words converter
  const ones = ['', 'jeden', 'dwa', 'trzy', 'cztery', 'piec', 'szesc', 'siedem', 'osiem', 'dziewiec'];
  const teens = ['dziesiec', 'jedenascie', 'dwanascie', 'trzynascie', 'czternascie', 'pietnascie', 'szesnascie', 'siedemnascie', 'osiemnascie', 'dziewietnascie'];
  const tens = ['', 'dziesiec', 'dwadziescia', 'trzydziesci', 'czterdziesci', 'piecdziesiat', 'szescdziesiat', 'siedemdziesiat', 'osiemdziesiat', 'dziewiecdziesiat'];
  const hundreds = ['', 'sto', 'dwiescie', 'trzysta', 'czterysta', 'piecset', 'szescset', 'siedemset', 'osiemset', 'dziewiecset'];
  // thousands forms used inline below

  if (num === 0) return 'zero';

  const integer = Math.floor(num);
  const decimal = Math.round((num - integer) * 100);

  let result = '';

  if (integer >= 1000) {
    const th = Math.floor(integer / 1000);
    if (th === 1) result += 'tysiac ';
    else if (th >= 2 && th <= 4) result += ones[th] + ' tysiace ';
    else result += ones[th] + ' tysiecy ';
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

  result = result.trim() + ' PLN';

  if (decimal > 0) {
    result += ` ${decimal}/100`;
  }

  return result;
}

export function renderContractHtml(template: string, data: ContractData): string {
  const today = new Date().toLocaleDateString('pl-PL', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
  });

  return template
    .replace(/\{\{client_name\}\}/g, data.client_name)
    .replace(/\{\{client_address\}\}/g, data.client_address || 'Nie podano')
    .replace(/\{\{client_nip\}\}/g, data.client_nip || 'Nie dotyczy')
    .replace(/\{\{product\}\}/g, data.product)
    .replace(/\{\{amount\}\}/g, data.amount.toFixed(2))
    .replace(/\{\{amount_words\}\}/g, numberToWords(data.amount))
    .replace(/\{\{date_start\}\}/g, formatDate(data.date_start))
    .replace(/\{\{date_end\}\}/g, formatDate(data.date_end))
    .replace(/\{\{current_date\}\}/g, today)
    .replace(/\{\{contract_number\}\}/g, data.contract_number || `U/${new Date().getFullYear()}/${Date.now().toString().slice(-6)}`);
}

export async function generateContractHtml(contract: Contract): Promise<string> {
  // Get template
  const { data: template, error } = await supabase
    .from('contract_templates')
    .select('*')
    .eq('id', contract.template_id)
    .single();

  if (error || !template) {
    // Fallback: get default template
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

export async function saveContractPdf(contractId: string, htmlContent: string): Promise<string> {
  const fileName = `contracts/${contractId}.html`;

  // Store the HTML (will be rendered client-side or via a PDF service)
  const { error } = await supabase.storage
    .from('contracts')
    .upload(fileName, htmlContent, {
      contentType: 'text/html',
      upsert: true,
    });

  if (error) throw new Error(`Failed to save contract: ${error.message}`);

  return fileName;
}
