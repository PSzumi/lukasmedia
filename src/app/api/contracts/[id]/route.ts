import { NextRequest, NextResponse } from 'next/server';
import { supabase } from '@/lib/supabase';
import { generateContractHtml, saveContractHtml } from '@/lib/contract-generator';
import { isValidUUID, validateDate, validateAmount, validateTime, validateItems } from '@/lib/validation';
import { requireAuth, isAuthError } from '@/lib/auth';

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
    return NextResponse.json({ error: 'Nie znaleziono umowy' }, { status: 404 });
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
  const authP = await requireAuth();
  if (isAuthError(authP)) return authP;

  try {
    const { id } = params;
    const body = await request.json();

    // Validate individual fields if present
    if (body.amount !== undefined && !validateAmount(body.amount)) {
      return NextResponse.json({ error: 'Kwota musi być liczbą dodatnią' }, { status: 400 });
    }
    if (body.date_start !== undefined && !validateDate(body.date_start)) {
      return NextResponse.json({ error: 'Nieprawidłowy format daty rozpoczęcia' }, { status: 400 });
    }
    if (body.date_end !== undefined && !validateDate(body.date_end)) {
      return NextResponse.json({ error: 'Nieprawidłowy format daty zakończenia' }, { status: 400 });
    }
    if (body.time_start !== undefined && body.time_start !== null && !validateTime(body.time_start)) {
      return NextResponse.json({ error: 'Nieprawidłowy format godziny rozpoczęcia (oczekiwany GG:MM)' }, { status: 400 });
    }
    if (body.time_end !== undefined && body.time_end !== null && !validateTime(body.time_end)) {
      return NextResponse.json({ error: 'Nieprawidłowy format godziny zakończenia (oczekiwany GG:MM)' }, { status: 400 });
    }
    if (body.items !== undefined && !validateItems(body.items)) {
      return NextResponse.json({ error: 'Nieprawidłowy format pozycji' }, { status: 400 });
    }

    // Validate status transitions if status is being changed
    if (body.status !== undefined) {
      const validTransitions: Record<string, string[]> = {
        draft: ['cancelled'],
        sent: ['cancelled'],
      };
      // Fetch current status
      const { data: current } = await supabase
        .from('contracts')
        .select('status')
        .or(`token.eq.${id},id.eq.${id}`)
        .single();
      if (current) {
        const allowed = validTransitions[current.status];
        if (!allowed || !allowed.includes(body.status)) {
          return NextResponse.json({ error: `Nie można zmienić statusu z "${current.status}" na "${body.status}"` }, { status: 400 });
        }
      }
    }

    const allowedFields = [
      'client_name', 'client_address', 'client_nip', 'client_phone',
      'product', 'event_name', 'amount', 'date_start', 'date_end',
      'time_start', 'time_end', 'delivery_address', 'client_designation',
      'offer_valid_until', 'items',
      'equipment_value', 'equipment_weight',
      'net_rental', 'net_sales', 'service_fees', 'net_total', 'tax_total', 'gross_total',
      'status',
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
      return NextResponse.json({ error: 'Nie znaleziono umowy' }, { status: 404 });
    }

    const { data, error } = await supabase
      .from('contracts')
      .update(updates)
      .eq('id', existing.id)
      .select()
      .single();

    if (error) {
      console.error('Contract update error:', error);
      return NextResponse.json({ error: 'Nie udało się zaktualizować umowy' }, { status: 500 });
    }

    // Sync product with event_name for backwards compat
    if (body.event_name !== undefined && body.product === undefined) {
      updates.product = body.event_name;
    }
    // Auto-recalculate amount when items change
    if (body.items !== undefined && body.amount === undefined) {
      updates.amount = body.items.reduce((sum: number, i: { total: number }) => sum + i.total, 0);
    }

    // Regenerate contract HTML if content fields changed
    const contentFields = [
      'client_name', 'client_address', 'client_nip', 'product', 'event_name',
      'amount', 'date_start', 'date_end', 'time_start', 'time_end',
      'delivery_address', 'client_designation', 'items',
      'net_rental', 'net_sales', 'service_fees', 'net_total', 'tax_total', 'gross_total',
      'equipment_value', 'equipment_weight',
    ];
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
    console.error('Błąd aktualizacji umowy:', error);
    return NextResponse.json({ error: 'Wewnętrzny błąd serwera' }, { status: 500 });
  }
}

// DELETE: Cancel contract
export async function DELETE(
  request: NextRequest,
  { params }: { params: { id: string } }
) {
  const authD = await requireAuth();
  if (isAuthError(authD)) return authD;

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
    return NextResponse.json({ error: 'Nie znaleziono umowy' }, { status: 404 });
  }

  const { error } = await supabase
    .from('contracts')
    .update({ status: 'cancelled', updated_at: new Date().toISOString() })
    .eq('id', existing.id);

  if (error) {
    console.error('Contract cancel error:', error);
    return NextResponse.json({ error: 'Nie udało się anulować umowy' }, { status: 500 });
  }

  return NextResponse.json({ status: 'cancelled' });
}
