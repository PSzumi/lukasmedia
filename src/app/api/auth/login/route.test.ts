import { describe, it, expect, vi, beforeEach } from 'vitest';
import { NextRequest } from 'next/server';
import { resetRateLimit } from '@/lib/rate-limit';

// Mock auth module
const mockCreateSessionToken = vi.fn().mockResolvedValue('mock-token');
const mockSetSessionCookie = vi.fn();

vi.mock('@/lib/auth', () => ({
  createSessionToken: (...args: unknown[]) => mockCreateSessionToken(...args),
  setSessionCookie: (...args: unknown[]) => mockSetSessionCookie(...args),
  timingSafeStringEqual: (a: string, b: string) => {
    const encoder = new TextEncoder();
    const bufA = encoder.encode(a);
    const bufB = encoder.encode(b);
    if (bufA.length !== bufB.length) return false;
    let result = 0;
    for (let i = 0; i < bufA.length; i++) result |= bufA[i] ^ bufB[i];
    return result === 0;
  },
}));

// Mock supabase
const singleResults: Array<{ data: unknown; error: unknown }> = [];
const chain: Record<string, ReturnType<typeof vi.fn>> = {};
for (const m of ['select', 'eq']) {
  chain[m] = vi.fn().mockImplementation(() => chain);
}
chain.single = vi.fn().mockImplementation(() => {
  return singleResults.shift() ?? Promise.resolve({ data: null, error: null });
});

vi.mock('@/lib/supabase', () => ({
  supabase: { from: vi.fn(() => chain) },
}));

const { POST } = await import('./route');

process.env.ADMIN_PASSWORD = 'test-admin-pass';
process.env.SESSION_SECRET = 'test-secret-that-is-at-least-32-chars-long!!';

describe('POST /api/auth/login', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    singleResults.length = 0;
    resetRateLimit();
  });

  it('logs in admin with correct password', async () => {
    const req = new NextRequest('http://localhost', {
      method: 'POST',
      body: JSON.stringify({ type: 'admin', password: 'test-admin-pass' }),
    });

    const res = await POST(req);
    expect(res.status).toBe(200);

    const data = await res.json();
    expect(data.role).toBe('admin');
    expect(data.redirect).toBe('/admin');
    expect(mockCreateSessionToken).toHaveBeenCalledWith({ role: 'admin' });
    expect(mockSetSessionCookie).toHaveBeenCalledWith('mock-token');
  });

  it('rejects admin with wrong password', async () => {
    const req = new NextRequest('http://localhost', {
      method: 'POST',
      body: JSON.stringify({ type: 'admin', password: 'wrong' }),
    });

    const res = await POST(req);
    expect(res.status).toBe(401);
  });

  it('rejects admin with missing password', async () => {
    const req = new NextRequest('http://localhost', {
      method: 'POST',
      body: JSON.stringify({ type: 'admin' }),
    });

    const res = await POST(req);
    expect(res.status).toBe(400);
  });

  it('logs in salesperson with valid phone', async () => {
    singleResults.push({
      data: { id: 'sp-1', name: 'Jan', phone: '48500111222' },
      error: null,
    });

    const req = new NextRequest('http://localhost', {
      method: 'POST',
      body: JSON.stringify({ type: 'sales', phone: '48500111222' }),
    });

    const res = await POST(req);
    expect(res.status).toBe(200);

    const data = await res.json();
    expect(data.role).toBe('sales');
    expect(data.name).toBe('Jan');
    expect(data.redirect).toBe('/panel');
  });

  it('rejects salesperson with unknown phone', async () => {
    singleResults.push({ data: null, error: { message: 'not found' } });

    const req = new NextRequest('http://localhost', {
      method: 'POST',
      body: JSON.stringify({ type: 'sales', phone: '48999999999' }),
    });

    const res = await POST(req);
    expect(res.status).toBe(401);
  });

  it('rejects invalid login type', async () => {
    const req = new NextRequest('http://localhost', {
      method: 'POST',
      body: JSON.stringify({ type: 'unknown' }),
    });

    const res = await POST(req);
    expect(res.status).toBe(400);
  });

  it('rejects too-short phone number', async () => {
    const req = new NextRequest('http://localhost', {
      method: 'POST',
      body: JSON.stringify({ type: 'sales', phone: '123' }),
    });

    const res = await POST(req);
    expect(res.status).toBe(400);
  });
});
