import { NextRequest, NextResponse } from 'next/server';
import { supabase } from '@/lib/supabase';
import { generateContractHtml, saveContractHtml } from '@/lib/contract-generator';
import { validateDate, validateAmount } from '@/lib/validation';
import { appendContractRow } from '@/lib/google-sheets';
import { v4 as uuidv4 } from 'uuid';

// GET: List contracts
export async function GET(request: NextRequest) {
  const searchParams = request.nextUrl.searchParams;
  const status = searchParams.get('status');
  const salesperson_id = searchParams.get('salesperson_id');

  let query = supabase
    .from('contracts')
    .select('*')
    .order('created_at', { ascending: false });

  if (status) query = query.eq('status', status);
  if (salesperson_id) query = query.eq('salesperson_id', salesperson_id);

  const { data, error } = await query;

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }

  return NextResponse.json(data);
}

// POST: Create contract
export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const { client_name, client_address, client_nip, product, amount, date_start, date_end, salesperson_id, template_id } = body;

    if (!client_name || !product || !amount || !date_start || !date_end) {
      return NextResponse.json(
        { error: 'Missing required fields: client_name, product, amount, date_start, date_end' },
        { status: 400 }
      );
    }

    if (!validateAmount(amount)) {
      return NextResponse.json({ error: 'Amount must be a positive number' }, { status: 400 });
    }

    if (!validateDate(date_start) || !validateDate(date_end)) {
      return NextResponse.json({ error: 'Invalid date format, expected YYYY-MM-DD' }, { status: 400 });
    }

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
        product,
        amount: parseFloat(amount),
        date_start,
        date_end,
        status: 'draft',
      })
      .select()
      .single();

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 500 });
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

    // Log to Google Sheets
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
      product: contract.product,
      amount: contract.amount,
      dateStart: contract.date_start,
      dateEnd: contract.date_end,
      clientAddress: contract.client_address,
      clientNip: contract.client_nip,
      salespersonName,
      status: 'draft',
      reviewLink: `${appUrl}/contract/${contract.token}/review`,
      signLink: null,
      createdAt: contract.created_at,
      signedAt: null,
    });

    return NextResponse.json(contract, { status: 201 });
  } catch (error) {
    console.error('Create contract error:', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}
