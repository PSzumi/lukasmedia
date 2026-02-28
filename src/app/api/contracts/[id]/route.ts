import { NextRequest, NextResponse } from 'next/server';
import { supabase } from '@/lib/supabase';
import { generateContractHtml, saveContractHtml } from '@/lib/contract-generator';
import { isValidUUID } from '@/lib/validation';
import { requireAuth, isAuthError } from '@/lib/auth';
import { patchContractSchema, formatZodError } from '@/lib/schemas';
import { t } from '@/lib/i18n';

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
    return NextResponse.json({ error: t['error.contracts.notFound'] }, { status: 404 });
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
  const auth = await requireAuth();
  if (isAuthError(auth)) return auth;

  try {
    const { id } = params;
    const body = await request.json();

    // Validate with Zod schema (strict mode rejects unknown fields)
    const parsed = patchContractSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: formatZodError(parsed.error) }, { status: 400 });
    }

    const validated = parsed.data;
    const updates: Record<string, unknown> = { updated_at: new Date().toISOString() };
    for (const [key, value] of Object.entries(validated)) {
      if (value !== undefined) {
        updates[key] = value;
      }
    }

    // Sync product with event_name for backwards compat
    if (validated.event_name !== undefined && validated.product === undefined) {
      updates.product = validated.event_name;
    }
    // Auto-recalculate amount when items change
    if (validated.items !== undefined && validated.amount === undefined) {
      updates.amount = validated.items.reduce((sum, i) => sum + i.total, 0);
    }

    // Find contract (by token or id)
    let existing: { id: string; status: string; salesperson_id: string | null } | null = null;
    const { data: byToken } = await supabase
      .from('contracts')
      .select('id, status, salesperson_id')
      .eq('token', id)
      .single();

    if (byToken) {
      existing = byToken;
    } else if (isValidUUID(id)) {
      const { data: byId } = await supabase
        .from('contracts')
        .select('id, status, salesperson_id')
        .eq('id', id)
        .single();
      existing = byId;
    }

    if (!existing) {
      return NextResponse.json({ error: t['error.contracts.notFound'] }, { status: 404 });
    }

    // Sales users can only modify their own contracts
    if (auth.role === 'sales' && existing.salesperson_id !== auth.id) {
      return NextResponse.json({ error: t['error.contracts.editDenied'] }, { status: 403 });
    }

    // Validate status transitions if status is being changed
    if (body.status !== undefined) {
      const validTransitions: Record<string, string[]> = {
        draft: ['cancelled'],
        sent: ['cancelled'],
      };
      const allowed = validTransitions[existing.status];
      if (!allowed || !allowed.includes(body.status)) {
        return NextResponse.json({ error: `Nie można zmienić statusu z "${existing.status}" na "${body.status}"` }, { status: 400 });
      }
    }

    const { data, error } = await supabase
      .from('contracts')
      .update(updates)
      .eq('id', existing.id)
      .select()
      .single();

    if (error) {
      console.error('Contract update error:', error);
      return NextResponse.json({ error: t['error.contracts.updateFailed'] }, { status: 500 });
    }

    // Regenerate contract HTML if content fields changed
    const contentFields = [
      'client_name', 'client_address', 'client_nip', 'product', 'event_name',
      'amount', 'date_start', 'date_end', 'time_start', 'time_end',
      'delivery_address', 'client_designation', 'items',
      'net_rental', 'net_sales', 'service_fees', 'net_total', 'tax_total', 'gross_total',
      'equipment_value', 'equipment_weight',
    ];
    if (contentFields.some(f => (validated as Record<string, unknown>)[f] !== undefined)) {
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
    return NextResponse.json({ error: t['error.internal'] }, { status: 500 });
  }
}

// DELETE: Cancel contract
export async function DELETE(
  request: NextRequest,
  { params }: { params: { id: string } }
) {
  const auth = await requireAuth();
  if (isAuthError(auth)) return auth;

  const { id } = params;

  let existing: { id: string; status: string; salesperson_id: string | null } | null = null;
  const { data: byToken } = await supabase
    .from('contracts')
    .select('id, status, salesperson_id')
    .eq('token', id)
    .single();

  if (byToken) {
    existing = byToken;
  } else if (isValidUUID(id)) {
    const { data: byId } = await supabase
      .from('contracts')
      .select('id, status, salesperson_id')
      .eq('id', id)
      .single();
    existing = byId;
  }

  if (!existing) {
    return NextResponse.json({ error: t['error.contracts.notFound'] }, { status: 404 });
  }

  // Sales users can only cancel their own contracts
  if (auth.role === 'sales' && existing.salesperson_id !== auth.id) {
    return NextResponse.json({ error: t['error.contracts.cancelDenied'] }, { status: 403 });
  }

  // Cannot cancel a signed contract
  if (existing.status === 'signed') {
    return NextResponse.json({ error: t['error.contracts.cannotCancelSigned'] }, { status: 400 });
  }

  const { error } = await supabase
    .from('contracts')
    .update({ status: 'cancelled', updated_at: new Date().toISOString() })
    .eq('id', existing.id);

  if (error) {
    console.error('Contract cancel error:', error);
    return NextResponse.json({ error: t['error.contracts.cancelFailed'] }, { status: 500 });
  }

  return NextResponse.json({ status: 'cancelled' });
}
