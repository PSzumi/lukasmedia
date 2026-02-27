import { supabase } from './supabase';
import { generateContractHtml, saveContractHtml } from './contract-generator';
import { validateDate, validateAmount, validateTime, validateItems } from './validation';
import { appendContractRow } from './google-sheets';
import { v4 as uuidv4 } from 'uuid';
import type { Contract } from './supabase';

export interface CreateContractInput {
  client_name: string;
  event_name: string;
  date_start: string;
  date_end: string;
  // Optional fields
  amount?: number | string;
  client_address?: string | null;
  client_nip?: string | null;
  client_phone?: string | null;
  product?: string;
  time_start?: string | null;
  time_end?: string | null;
  delivery_address?: string | null;
  client_designation?: string | null;
  offer_valid_until?: string | null;
  items?: unknown[];
  equipment_value?: number | null;
  equipment_weight?: number | null;
  net_rental?: number | null;
  net_sales?: number | null;
  service_fees?: number | null;
  net_total?: number | null;
  tax_total?: number | null;
  gross_total?: number | null;
  salesperson_id?: string | null;
  template_id?: string | null;
}

export class ContractValidationError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'ContractValidationError';
  }
}

export async function createContract(input: CreateContractInput): Promise<Contract> {
  const {
    client_name, event_name, date_start, date_end,
    amount, client_address, client_nip, client_phone, product,
    time_start, time_end, delivery_address,
    client_designation, offer_valid_until,
    items, equipment_value, equipment_weight,
    net_rental, net_sales, service_fees, net_total, tax_total, gross_total,
    salesperson_id, template_id,
  } = input;

  // Validate required fields
  if (!client_name || !event_name || !date_start || !date_end) {
    throw new ContractValidationError('Brak wymaganych pól: nazwa klienta, nazwa wydarzenia, data rozpoczęcia, data zakończenia');
  }

  if (!validateDate(date_start) || !validateDate(date_end)) {
    throw new ContractValidationError('Nieprawidłowy format daty, oczekiwany RRRR-MM-DD');
  }

  if (date_start > date_end) {
    throw new ContractValidationError('Data rozpoczęcia musi być przed datą zakończenia');
  }

  if (amount !== undefined && amount !== null && !validateAmount(amount)) {
    throw new ContractValidationError('Kwota musi być liczbą dodatnią');
  }

  if (time_start && !validateTime(time_start)) {
    throw new ContractValidationError('Nieprawidłowy format godziny rozpoczęcia, oczekiwany GG:MM');
  }

  if (time_end && !validateTime(time_end)) {
    throw new ContractValidationError('Nieprawidłowy format godziny zakończenia, oczekiwany GG:MM');
  }

  if (items !== undefined && items !== null && !validateItems(items)) {
    throw new ContractValidationError('Nieprawidłowy format pozycji');
  }

  // Auto-calculate amount from items if not provided
  const resolvedAmount = amount
    ? (typeof amount === 'string' ? parseFloat(amount) : amount)
    : (items && Array.isArray(items) && items.length > 0
      ? items.reduce((sum: number, i: unknown) => sum + ((i as { total: number }).total || 0), 0)
      : 0);

  const token = uuidv4();

  // Get template
  let resolvedTemplateId = template_id;
  if (!resolvedTemplateId) {
    const { data: defaultTemplate } = await supabase
      .from('contract_templates')
      .select('id')
      .limit(1)
      .single();
    resolvedTemplateId = defaultTemplate?.id;
  }

  const { data: contract, error } = await supabase
    .from('contracts')
    .insert({
      token,
      salesperson_id: salesperson_id || null,
      template_id: resolvedTemplateId,
      client_name,
      client_address: client_address || null,
      client_nip: client_nip || null,
      client_phone: client_phone || null,
      product: product || event_name,
      event_name,
      amount: resolvedAmount,
      date_start,
      date_end,
      time_start: time_start || null,
      time_end: time_end || null,
      delivery_address: delivery_address || null,
      client_designation: client_designation || null,
      offer_valid_until: offer_valid_until || null,
      items: items || [],
      equipment_value: equipment_value ?? null,
      equipment_weight: equipment_weight ?? null,
      net_rental: net_rental ?? null,
      net_sales: net_sales ?? null,
      service_fees: service_fees ?? null,
      net_total: net_total ?? null,
      tax_total: tax_total ?? null,
      gross_total: gross_total ?? null,
      status: 'draft',
    })
    .select()
    .single();

  if (error) {
    throw new Error(`Failed to create contract: ${error.message}`);
  }

  // Generate and save contract HTML
  try {
    const html = await generateContractHtml(contract);
    const pdfPath = await saveContractHtml(contract.id, html);
    await supabase
      .from('contracts')
      .update({ pdf_path: pdfPath })
      .eq('id', contract.id);
    contract.pdf_path = pdfPath;
  } catch (genError) {
    console.error('HTML generation error:', genError);
  }

  // Log to Google Sheets (fire-and-forget)
  const appUrl = process.env.NEXT_PUBLIC_APP_URL || 'https://app.example.com';
  let salespersonName: string | null = null;
  if (contract.salesperson_id) {
    const { data: sp } = await supabase
      .from('salespeople')
      .select('name')
      .eq('id', contract.salesperson_id)
      .single();
    salespersonName = sp?.name || null;
  }

  appendContractRow({
    id: contract.id,
    clientName: contract.client_name,
    eventName: contract.event_name || contract.product,
    amount: contract.amount,
    dateStart: contract.date_start,
    dateEnd: contract.date_end,
    timeStart: contract.time_start,
    timeEnd: contract.time_end,
    clientAddress: contract.client_address,
    clientNip: contract.client_nip,
    deliveryAddress: contract.delivery_address,
    salespersonName,
    status: 'draft',
    reviewLink: `${appUrl}/contract/${contract.token}/review`,
    signLink: null,
    createdAt: contract.created_at,
    signedAt: null,
  });

  return contract;
}
