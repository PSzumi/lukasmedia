import { NextRequest, NextResponse } from 'next/server';
import { createSessionToken, setSessionCookie, timingSafeStringEqual } from '@/lib/auth';
import { supabase } from '@/lib/supabase';
import { checkRateLimit } from '@/lib/rate-limit';
import { requireEnv } from '@/lib/env';
import { loginSchema, formatZodError } from '@/lib/schemas';
import { t } from '@/lib/i18n';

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

    const parsed = loginSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: formatZodError(parsed.error) }, { status: 400 });
    }

    const data = parsed.data;

    if (data.type === 'admin') {
      const adminPassword = requireEnv('ADMIN_PASSWORD');

      if (!timingSafeStringEqual(data.password, adminPassword)) {
        return NextResponse.json({ error: t['error.auth.invalidPassword'] }, { status: 401 });
      }

      const token = await createSessionToken({ role: 'admin' });
      setSessionCookie(token);

      return NextResponse.json({ role: 'admin', redirect: '/admin' });
    }

    if (data.type === 'sales') {
      const digits = data.phone.replace(/[^0-9]/g, '');
      if (digits.length < 9) {
        return NextResponse.json({ error: t['error.auth.invalidPhone'] }, { status: 400 });
      }

      const { data: salesperson, error } = await supabase
        .from('salespeople')
        .select('id, name, phone')
        .eq('phone', digits)
        .single();

      if (error || !salesperson) {
        return NextResponse.json({ error: t['error.auth.phoneNotFound'] }, { status: 401 });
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

    return NextResponse.json({ error: t['error.auth.invalidLoginType'] }, { status: 400 });
  } catch {
    return NextResponse.json({ error: t['error.internal'] }, { status: 500 });
  }
}
