import { NextRequest, NextResponse } from 'next/server';
import { createSessionToken, setSessionCookie } from '@/lib/auth';
import { supabase } from '@/lib/supabase';
import { checkRateLimit } from '@/lib/rate-limit';

export async function POST(request: NextRequest) {
  try {
    const ip = request.headers.get('x-forwarded-for')?.split(',')[0]?.trim() || 'unknown';
    const { allowed, retryAfterMs } = checkRateLimit(ip);
    if (!allowed) {
      return NextResponse.json(
        { error: `Zbyt wiele prób logowania. Spróbuj ponownie za ${Math.ceil((retryAfterMs || 0) / 1000)} sekund.` },
        { status: 429 }
      );
    }

    const body = await request.json();
    const { type } = body;

    if (type === 'admin') {
      const { password } = body;
      if (!password) {
        return NextResponse.json({ error: 'Hasło jest wymagane' }, { status: 400 });
      }

      const adminPassword = process.env.ADMIN_PASSWORD;
      if (!adminPassword) {
        return NextResponse.json({ error: 'Konfiguracja serwera niekompletna' }, { status: 500 });
      }

      if (password !== adminPassword) {
        return NextResponse.json({ error: 'Nieprawidłowe hasło' }, { status: 401 });
      }

      const token = await createSessionToken({ role: 'admin' });
      setSessionCookie(token);

      return NextResponse.json({ role: 'admin', redirect: '/admin' });
    }

    if (type === 'sales') {
      const { phone } = body;
      if (!phone) {
        return NextResponse.json({ error: 'Numer telefonu jest wymagany' }, { status: 400 });
      }

      const digits = phone.replace(/[^0-9]/g, '');
      if (digits.length < 9) {
        return NextResponse.json({ error: 'Nieprawidłowy numer telefonu' }, { status: 400 });
      }

      const { data: salesperson, error } = await supabase
        .from('salespeople')
        .select('id, name, phone')
        .eq('phone', digits)
        .single();

      if (error || !salesperson) {
        return NextResponse.json({ error: 'Nie znaleziono handlowca z tym numerem' }, { status: 401 });
      }

      const token = await createSessionToken({
        role: 'sales',
        id: salesperson.id,
        name: salesperson.name,
        phone: salesperson.phone,
      });
      setSessionCookie(token);

      return NextResponse.json({
        role: 'sales',
        name: salesperson.name,
        redirect: '/panel',
      });
    }

    return NextResponse.json({ error: 'Nieprawidłowy typ logowania' }, { status: 400 });
  } catch {
    return NextResponse.json({ error: 'Wewnętrzny błąd serwera' }, { status: 500 });
  }
}
