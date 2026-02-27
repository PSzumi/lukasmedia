import { NextRequest, NextResponse } from 'next/server';
import { supabase } from '@/lib/supabase';
import { requireAdmin, isAuthError } from '@/lib/auth';

export async function GET() {
  const auth = await requireAdmin();
  if (isAuthError(auth)) return auth;
  const { data, error } = await supabase
    .from('salespeople')
    .select('*')
    .order('name');

  if (error) {
    return NextResponse.json({ error: 'Nie udało się pobrać handlowców' }, { status: 500 });
  }

  return NextResponse.json(data);
}

export async function POST(request: NextRequest) {
  const auth = await requireAdmin();
  if (isAuthError(auth)) return auth;

  try {
    const body = await request.json();
    const { name, phone } = body;

    if (!name || !phone) {
      return NextResponse.json(
        { error: 'Imię i telefon są wymagane' },
        { status: 400 }
      );
    }

    const digits = phone.replace(/[^0-9]/g, '');
    if (digits.length < 9) {
      return NextResponse.json(
        { error: 'Nieprawidłowy numer telefonu' },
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
          { error: 'Handlowiec z tym numerem telefonu już istnieje' },
          { status: 409 }
        );
      }
      return NextResponse.json({ error: 'Nie udało się dodać handlowca' }, { status: 500 });
    }

    return NextResponse.json(data, { status: 201 });
  } catch {
    return NextResponse.json({ error: 'Wewnętrzny błąd serwera' }, { status: 500 });
  }
}
