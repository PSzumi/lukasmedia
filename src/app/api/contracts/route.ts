import { NextRequest, NextResponse } from 'next/server';
import { supabase } from '@/lib/supabase';
import { createContract, ContractValidationError } from '@/lib/create-contract';
import { requireAuth, isAuthError } from '@/lib/auth';

// GET: List contracts
export async function GET(request: NextRequest) {
  const auth = await requireAuth();
  if (isAuthError(auth)) return auth;
  const searchParams = request.nextUrl.searchParams;
  const status = searchParams.get('status');
  const salesperson_id = searchParams.get('salesperson_id');
  const date_from = searchParams.get('date_from');
  const date_to = searchParams.get('date_to');

  let query = supabase
    .from('contracts')
    .select('*, salespeople(name)')
    .order('created_at', { ascending: false });

  if (status) query = query.eq('status', status);
  if (salesperson_id) query = query.eq('salesperson_id', salesperson_id);
  if (date_from) query = query.gte('created_at', date_from);
  if (date_to) query = query.lte('created_at', date_to + 'T23:59:59');

  const { data, error } = await query;

  if (error) {
    console.error('Contracts list error:', error);
    return NextResponse.json({ error: 'Nie udało się pobrać umów' }, { status: 500 });
  }

  return NextResponse.json(data);
}

// POST: Create contract
export async function POST(request: NextRequest) {
  const authP = await requireAuth();
  if (isAuthError(authP)) return authP;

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
    return NextResponse.json({ error: 'Wewnętrzny błąd serwera' }, { status: 500 });
  }
}
