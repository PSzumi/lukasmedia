import { NextRequest, NextResponse } from 'next/server';
import { supabase } from '@/lib/supabase';
import { generateContractHtml, saveContractHtml } from '@/lib/contract-generator';
import { isValidUUID, validateDate, validateAmount } from '@/lib/validation';

// GET: Get contract by ID or token
export async function GET(
  request: NextRequest,
  { params }: { params: { id: string } }
) {
  const { id } = params;

  // Try by token first, then by ID
  const { data } = await supabase.from('contracts').select('*').eq('token', id).single();
  if (!data) {
    if (isValidUUID(id)) {
      const { data: byId } = await supabase.from('contracts').select('*').eq('id', id).single();
      if (byId) {
        const result = await maybeIncludeHtml(request, byId);
        return NextResponse.json(result);
      }
    }
    return NextResponse.json({ error: 'Contract not found' }, { status: 404 });
  }

  const result = await maybeIncludeHtml(request, data);
  return NextResponse.json(result);
}

async function maybeIncludeHtml(request: NextRequest, contract: Record<string, unknown>) {
  const include = request.nextUrl.searchParams.get('include');
  if (include === 'html') {
    try {
      const renderedHtml = await generateContractHtml(contract as unknown as import('@/lib/supabase').Contract);
      return { ...contract, rendered_html: renderedHtml };
    } catch {
      return { ...contract, rendered_html: null };
    }
  }
  return contract;
}

// PATCH: Update contract
export async function PATCH(
  request: NextRequest,
  { params }: { params: { id: string } }
) {
  try {
    const { id } = params;
    const body = await request.json();

    // Validate individual fields if present
    if (body.amount !== undefined && !validateAmount(body.amount)) {
      return NextResponse.json({ error: 'Amount must be a positive number' }, { status: 400 });
    }
    if (body.date_start !== undefined && !validateDate(body.date_start)) {
      return NextResponse.json({ error: 'Invalid date_start format' }, { status: 400 });
    }
    if (body.date_end !== undefined && !validateDate(body.date_end)) {
      return NextResponse.json({ error: 'Invalid date_end format' }, { status: 400 });
    }

    const allowedFields = [
      'client_name', 'client_address', 'client_nip',
      'product', 'amount', 'date_start', 'date_end', 'status',
    ];

    const updates: Record<string, unknown> = { updated_at: new Date().toISOString() };
    for (const field of allowedFields) {
      if (body[field] !== undefined) {
        updates[field] = body[field];
      }
    }

    // Find contract (by token or id)
    let existing;
    const { data: byToken } = await supabase
      .from('contracts')
      .select('id')
      .eq('token', id)
      .single();

    if (byToken) {
      existing = byToken;
    } else if (isValidUUID(id)) {
      const { data: byId } = await supabase
        .from('contracts')
        .select('id')
        .eq('id', id)
        .single();
      existing = byId;
    }

    if (!existing) {
      return NextResponse.json({ error: 'Contract not found' }, { status: 404 });
    }

    const { data, error } = await supabase
      .from('contracts')
      .update(updates)
      .eq('id', existing.id)
      .select()
      .single();

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 500 });
    }

    // Regenerate contract HTML if content fields changed
    const contentFields = ['client_name', 'client_address', 'client_nip', 'product', 'amount', 'date_start', 'date_end'];
    if (contentFields.some(f => body[f] !== undefined)) {
      try {
        const html = await generateContractHtml(data);
        await saveContractHtml(data.id, html);
      } catch (genError) {
        console.error('HTML regeneration error:', genError);
      }
    }

    return NextResponse.json(data);
  } catch (error) {
    console.error('Update contract error:', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}

// DELETE: Cancel contract
export async function DELETE(
  request: NextRequest,
  { params }: { params: { id: string } }
) {
  const { id } = params;

  let existing;
  const { data: byToken } = await supabase
    .from('contracts')
    .select('id')
    .eq('token', id)
    .single();

  if (byToken) {
    existing = byToken;
  } else if (isValidUUID(id)) {
    const { data: byId } = await supabase
      .from('contracts')
      .select('id')
      .eq('id', id)
      .single();
    existing = byId;
  }

  if (!existing) {
    return NextResponse.json({ error: 'Contract not found' }, { status: 404 });
  }

  const { error } = await supabase
    .from('contracts')
    .update({ status: 'cancelled', updated_at: new Date().toISOString() })
    .eq('id', existing.id);

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }

  return NextResponse.json({ status: 'cancelled' });
}
