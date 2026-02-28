import { supabase } from './supabase';
import { generateContractHtml, saveContractHtml } from './contract-generator';
import { appendContractRow } from './google-sheets';
import { APP_URL } from './config';
import { v4 as uuidv4 } from 'uuid';
import { createContractSchema, formatZodError } from './schemas';
import type { Contract } from './supabase';
import type { z } from 'zod';

export type CreateContractInput = z.input<typeof createContractSchema>;

export class ContractValidationError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'ContractValidationError';
  }
}

export async function createContract(input: CreateContractInput): Promise<Contract> {
  // Validate with Zod schema
  const result = createContractSchema.safeParse(input);
  if (!result.success) {
    throw new ContractValidationError(formatZodError(result.error));
  }

  const {
    client_name, event_name, product, date_start, date_end,
    amount, client_address, client_nip, client_phone,
    time_start, time_end, delivery_address,
    client_designation, offer_valid_until,
    items, equipment_value, equipment_weight,
    net_rental, net_sales, service_fees, net_total, tax_total, gross_total,
    salesperson_id, template_id,
  } = result.data;

  const resolvedEventName = event_name || product;

  // Auto-calculate amount from items if not provided
  const resolvedAmount = amount
    ? (typeof amount === 'string' ? parseFloat(amount) : amount)
    : (items && items.length > 0
      ? items.reduce((sum, i) => sum + (i.total || 0), 0)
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
      product: product || resolvedEventName,
      event_name: resolvedEventName,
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
    reviewLink: `${APP_URL}/contract/${contract.token}/review`,
    signLink: null,
    createdAt: contract.created_at,
    signedAt: null,
  }).catch((e: unknown) => console.error('Google Sheets append error:', e));

  return contract;
}
