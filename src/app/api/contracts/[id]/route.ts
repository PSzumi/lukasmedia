import { NextRequest, NextResponse } from 'next/server';
import { supabase } from '@/lib/supabase';
import { generateContractHtml, saveContractPdf } from '@/lib/contract-generator';

// GET: Get contract by ID or token
export async function GET(
  request: NextRequest,
  { params }: { params: { id: string } }
) {
  const { id } = params;

  // Try by token first, then by ID
  const query = supabase.from('contracts').select('*');

  if (id.includes('-')) {
    // UUID format - could be id or token
    const { data } = await query.eq('token', id).single();
    if (data) return NextResponse.json(data);

    const { data: byId } = await supabase.from('contracts').select('*').eq('id', id).single();
    if (byId) return NextResponse.json(byId);
  } else {
    const { data } = await query.eq('token', id).single();
    if (data) return NextResponse.json(data);
  }

  return NextResponse.json({ error: 'Contract not found' }, { status: 404 });
}

// PATCH: Update contract
export async function PATCH(
  request: NextRequest,
  { params }: { params: { id: string } }
) {
  try {
    const { id } = params;
    const body = await request.json();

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
    const { data: existing } = await supabase
      .from('contracts')
      .select('id')
      .or(`token.eq.${id},id.eq.${id}`)
      .single();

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
        await saveContractPdf(data.id, html);
      } catch (genError) {
        console.error('PDF regeneration error:', genError);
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

  const { data: existing } = await supabase
    .from('contracts')
    .select('id')
    .or(`token.eq.${id},id.eq.${id}`)
    .single();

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
