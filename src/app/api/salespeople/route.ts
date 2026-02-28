import { NextRequest, NextResponse } from 'next/server';
import { supabase } from '@/lib/supabase';
import { requireAdmin, isAuthError } from '@/lib/auth';
import { createSalespersonSchema, formatZodError } from '@/lib/schemas';
import { t } from '@/lib/i18n';

export async function GET() {
  const auth = await requireAdmin();
  if (isAuthError(auth)) return auth;
  const { data, error } = await supabase
    .from('salespeople')
    .select('*')
    .order('name');

  if (error) {
    return NextResponse.json({ error: t['error.salespeople.fetchFailed'] }, { status: 500 });
  }

  return NextResponse.json(data);
}

export async function POST(request: NextRequest) {
  const auth = await requireAdmin();
  if (isAuthError(auth)) return auth;

  try {
    const body = await request.json();

    const parsed = createSalespersonSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: formatZodError(parsed.error) }, { status: 400 });
    }

    const { name, phone } = parsed.data;

    const digits = phone.replace(/[^0-9]/g, '');
    if (digits.length < 9) {
      return NextResponse.json(
        { error: t['error.validation.invalidPhone'] },
        { status: 400 }
      );
    }

    const { data, error } = await supabase
      .from('salespeople')
      .insert({ name: name.trim(), phone: digits })
      .select()
      .single();

    if (error) {
      if (error.code === '23505') {
        return NextResponse.json(
          { error: t['error.salespeople.phoneExists'] },
          { status: 409 }
        );
      }
      return NextResponse.json({ error: t['error.salespeople.createFailed'] }, { status: 500 });
    }

    return NextResponse.json(data, { status: 201 });
  } catch {
    return NextResponse.json({ error: t['error.internal'] }, { status: 500 });
  }
}
