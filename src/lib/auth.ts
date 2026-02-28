import { cookies } from 'next/headers';
import { NextResponse } from 'next/server';
import { requireEnv } from './env';

const COOKIE_NAME = 'session';
const MAX_AGE = 24 * 60 * 60; // 24 hours

export type SessionData =
  | { role: 'admin' }
  | { role: 'sales'; id: string; name: string; phone: string };

function getSecret(): string {
  const secret = requireEnv('SESSION_SECRET');
  if (secret.length < 32) {
    throw new Error('SESSION_SECRET must be at least 32 characters');
  }
  return secret;
}

async function hmacSign(payload: string, secret: string): Promise<Uint8Array> {
  const encoder = new TextEncoder();
  const key = await crypto.subtle.importKey(
    'raw',
    encoder.encode(secret),
    { name: 'HMAC', hash: 'SHA-256' },
    false,
    ['sign']
  );
  const signature = await crypto.subtle.sign('HMAC', key, encoder.encode(payload));
  return new Uint8Array(signature);
}

function sigToHex(sig: Uint8Array): string {
  return Array.from(sig).map(b => b.toString(16).padStart(2, '0')).join('');
}

function hexToBytes(hex: string): Uint8Array {
  const bytes = new Uint8Array(hex.length / 2);
  for (let i = 0; i < hex.length; i += 2) {
    bytes[i / 2] = parseInt(hex.substring(i, i + 2), 16);
  }
  return bytes;
}

/** Constant-time comparison to prevent timing attacks */
function timingSafeEqual(a: Uint8Array, b: Uint8Array): boolean {
  if (a.length !== b.length) return false;
  let result = 0;
  for (let i = 0; i < a.length; i++) {
    result |= a[i] ^ b[i];
  }
  return result === 0;
}

/** Constant-time string comparison wrapper */
export function timingSafeStringEqual(a: string, b: string): boolean {
  const encoder = new TextEncoder();
  const bufA = encoder.encode(a);
  const bufB = encoder.encode(b);
  if (bufA.length !== bufB.length) return false;
  return timingSafeEqual(bufA, bufB);
}

export async function createSessionToken(data: SessionData): Promise<string> {
  const secret = getSecret();
  const timestamp = Math.floor(Date.now() / 1000);

  let payload: string;
  if (data.role === 'admin') {
    payload = `admin:${timestamp}`;
  } else {
    payload = `sales:${data.id}:${btoa(data.name)}:${data.phone}:${timestamp}`;
  }

  const sig = await hmacSign(payload, secret);
  return `${payload}:${sigToHex(sig)}`;
}

export async function verifySessionToken(token: string): Promise<SessionData | null> {
  const secret = getSecret();
  const parts = token.split(':');

  if (parts.length < 3) return null;

  const role = parts[0];
  const signatureHex = parts[parts.length - 1];
  const payload = parts.slice(0, -1).join(':');

  const expectedSig = await hmacSign(payload, secret);
  const providedSig = hexToBytes(signatureHex);
  if (!timingSafeEqual(expectedSig, providedSig)) return null;

  // Check expiry
  const timestampStr = parts[parts.length - 2];
  const timestamp = parseInt(timestampStr, 10);
  if (isNaN(timestamp)) return null;

  const now = Math.floor(Date.now() / 1000);
  if (now - timestamp > MAX_AGE) return null;

  if (role === 'admin') {
    return { role: 'admin' };
  }

  if (role === 'sales' && parts.length >= 5) {
    return {
      role: 'sales',
      id: parts[1],
      name: atob(parts[2]),
      phone: parts[3],
    };
  }

  return null;
}

export function setSessionCookie(token: string) {
  const cookieStore = cookies();
  cookieStore.set(COOKIE_NAME, token, {
    httpOnly: true,
    secure: process.env.NODE_ENV === 'production',
    sameSite: 'lax',
    path: '/',
    maxAge: MAX_AGE,
  });
}

export function clearSessionCookie() {
  const cookieStore = cookies();
  cookieStore.set(COOKIE_NAME, '', {
    httpOnly: true,
    secure: process.env.NODE_ENV === 'production',
    sameSite: 'lax',
    path: '/',
    maxAge: 0,
  });
}

export async function getSession(): Promise<SessionData | null> {
  const cookieStore = cookies();
  const token = cookieStore.get(COOKIE_NAME)?.value;
  if (!token) return null;
  return verifySessionToken(token);
}

/** Lightweight verify for Edge middleware (no cookies() import needed) */
export async function verifySessionFromValue(cookieValue: string): Promise<SessionData | null> {
  try {
    const secret = process.env.SESSION_SECRET;
    if (!secret || secret.length < 32) return null;

    const parts = cookieValue.split(':');
    if (parts.length < 3) return null;

    const role = parts[0];
    const signature = parts[parts.length - 1];
    const payload = parts.slice(0, -1).join(':');

    const encoder = new TextEncoder();
    const key = await crypto.subtle.importKey(
      'raw',
      encoder.encode(secret),
      { name: 'HMAC', hash: 'SHA-256' },
      false,
      ['sign']
    );
    const expectedSig = new Uint8Array(await crypto.subtle.sign('HMAC', key, encoder.encode(payload)));
    const providedSig = hexToBytes(signature);
    if (!timingSafeEqual(expectedSig, providedSig)) return null;

    const timestampStr = parts[parts.length - 2];
    const timestamp = parseInt(timestampStr, 10);
    if (isNaN(timestamp)) return null;

    const now = Math.floor(Date.now() / 1000);
    if (now - timestamp > 24 * 60 * 60) return null;

    if (role === 'admin') return { role: 'admin' };
    if (role === 'sales' && parts.length >= 5) {
      return { role: 'sales', id: parts[1], name: atob(parts[2]), phone: parts[3] };
    }
    return null;
  } catch {
    return null;
  }
}

// --- API route auth helpers ---

function unauthorized() {
  return NextResponse.json({ error: 'Brak autoryzacji' }, { status: 401 });
}

function forbidden() {
  return NextResponse.json({ error: 'Brak uprawnień' }, { status: 403 });
}

/** Require any authenticated session. Returns session or 401 response. */
export async function requireAuth(): Promise<SessionData | NextResponse> {
  const session = await getSession();
  if (!session) return unauthorized();
  return session;
}

/** Require admin role. Returns session or 401/403 response. */
export async function requireAdmin(): Promise<(SessionData & { role: 'admin' }) | NextResponse> {
  const session = await getSession();
  if (!session) return unauthorized();
  if (session.role !== 'admin') return forbidden();
  return session as SessionData & { role: 'admin' };
}

/** Type guard: true if value is an error response (NextResponse) */
export function isAuthError(result: SessionData | NextResponse): result is NextResponse {
  return result instanceof NextResponse;
}
