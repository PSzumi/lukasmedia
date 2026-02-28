import { NextRequest, NextResponse } from 'next/server';
import { supabase } from '@/lib/supabase';
import { createContract, ContractValidationError } from '@/lib/create-contract';
import { requireAuth, isAuthError } from '@/lib/auth';
import { t } from '@/lib/i18n';

// GET: List contracts
export async function GET(request: NextRequest) {
  const auth = await requireAuth();
  if (isAuthError(auth)) return auth;
  const searchParams = request.nextUrl.searchParams;
  const status = searchParams.get('status');
  const salesperson_id = searchParams.get('salesperson_id');
  const date_from = searchParams.get('date_from');
  const date_to = searchParams.get('date_to');

  const page = Math.max(1, parseInt(searchParams.get('page') || '1'));
  const limit = Math.min(100, Math.max(1, parseInt(searchParams.get('limit') || '50')));
  const from = (page - 1) * limit;
  const to = from + limit - 1;

  let query = supabase
    .from('contracts')
    .select('*, salespeople(name)', { count: 'exact' })
    .order('created_at', { ascending: false })
    .range(from, to);

  if (status) query = query.eq('status', status);

  // Sales users can only see their own contracts
  if (!isAuthError(auth) && auth.role === 'sales') {
    query = query.eq('salesperson_id', auth.id);
  } else if (salesperson_id) {
    query = query.eq('salesperson_id', salesperson_id);
  }
  if (date_from) query = query.gte('created_at', date_from);
  if (date_to) query = query.lte('created_at', date_to + 'T23:59:59');

  const { data, error, count } = await query;

  if (error) {
    console.error('Contracts list error:', error);
    return NextResponse.json({ error: t['error.contracts.fetchFailed'] }, { status: 500 });
  }

  return NextResponse.json({ data, total: count ?? 0, page, limit });
}

// POST: Create contract
export async function POST(request: NextRequest) {
  const auth = await requireAuth();
  if (isAuthError(auth)) return auth;

  try {
    const body = await request.json();

    // event_name is primary; fall back to product for backwards compat
    const resolvedEventName = body.event_name || body.product;

    const contract = await createContract({
      ...body,
      event_name: resolvedEventName,
    });

    return NextResponse.json(contract, { status: 201 });
  } catch (error) {
    if (error instanceof ContractValidationError) {
      return NextResponse.json({ error: error.message }, { status: 400 });
    }
    console.error('Błąd tworzenia umowy:', error);
    return NextResponse.json({ error: t['error.internal'] }, { status: 500 });
  }
}
