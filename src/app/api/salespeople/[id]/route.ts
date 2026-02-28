import { NextRequest, NextResponse } from 'next/server';
import { supabase } from '@/lib/supabase';
import { isValidUUID } from '@/lib/validation';
import { requireAdmin, isAuthError } from '@/lib/auth';
import { t } from '@/lib/i18n';

type Params = { params: { id: string } };

export async function GET(_request: NextRequest, { params }: Params) {
  const auth = await requireAdmin();
  if (isAuthError(auth)) return auth;
  const { id } = params;

  if (!isValidUUID(id)) {
    return NextResponse.json({ error: t['error.validation.invalidId'] }, { status: 400 });
  }

  const { data, error } = await supabase
    .from('salespeople')
    .select('*')
    .eq('id', id)
    .single();

  if (error || !data) {
    return NextResponse.json({ error: t['error.salespeople.notFound'] }, { status: 404 });
  }

  return NextResponse.json(data);
}

export async function PATCH(request: NextRequest, { params }: Params) {
  const auth = await requireAdmin();
  if (isAuthError(auth)) return auth;

  const { id } = params;

  if (!isValidUUID(id)) {
    return NextResponse.json({ error: t['error.validation.invalidId'] }, { status: 400 });
  }

  try {
    const body = await request.json();
    const updates: Record<string, string> = {};

    if (body.name !== undefined) {
      if (!body.name.trim()) {
        return NextResponse.json({ error: t['error.validation.nameRequired'] }, { status: 400 });
      }
      updates.name = body.name.trim();
    }

    if (body.phone !== undefined) {
      const digits = body.phone.replace(/[^0-9]/g, '');
      if (digits.length < 9) {
        return NextResponse.json({ error: t['error.validation.invalidPhone'] }, { status: 400 });
      }
      updates.phone = digits;
    }

    if (Object.keys(updates).length === 0) {
      return NextResponse.json({ error: t['error.validation.noData'] }, { status: 400 });
    }

    const { data, error } = await supabase
      .from('salespeople')
      .update(updates)
      .eq('id', id)
      .select()
      .single();

    if (error) {
      if (error.code === '23505') {
        return NextResponse.json(
          { error: t['error.salespeople.phoneExists'] },
          { status: 409 }
        );
      }
      return NextResponse.json({ error: t['error.salespeople.updateFailed'] }, { status: 500 });
    }

    if (!data) {
      return NextResponse.json({ error: t['error.salespeople.notFound'] }, { status: 404 });
    }

    return NextResponse.json(data);
  } catch {
    return NextResponse.json({ error: t['error.internal'] }, { status: 500 });
  }
}

export async function DELETE(_request: NextRequest, { params }: Params) {
  const auth = await requireAdmin();
  if (isAuthError(auth)) return auth;

  const { id } = params;

  if (!isValidUUID(id)) {
    return NextResponse.json({ error: t['error.validation.invalidId'] }, { status: 400 });
  }

  const { error } = await supabase
    .from('salespeople')
    .delete()
    .eq('id', id);

  if (error) {
    return NextResponse.json({ error: t['error.salespeople.deleteFailed'] }, { status: 500 });
  }

  return NextResponse.json({ ok: true });
}
