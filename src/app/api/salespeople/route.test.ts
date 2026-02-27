import { describe, it, expect, vi, beforeEach } from 'vitest';
import { NextRequest } from 'next/server';

const chain: Record<string, ReturnType<typeof vi.fn>> = {};
const singleResults: Array<{ data: unknown; error: unknown }> = [];
let queryResult: { data: unknown; error: unknown } = { data: [], error: null };

for (const m of ['select', 'insert', 'eq', 'order']) {
  chain[m] = vi.fn().mockImplementation(() => chain);
}
chain.single = vi.fn().mockImplementation(() => {
  return singleResults.shift() ?? Promise.resolve({ data: null, error: null });
});
chain.then = vi.fn().mockImplementation((resolve: (v: unknown) => unknown) => {
  return Promise.resolve(queryResult).then(resolve);
});

vi.mock('@/lib/supabase', () => ({
  supabase: { from: vi.fn(() => chain) },
}));

vi.mock('@/lib/validation', async (importOriginal) => importOriginal());

vi.mock('@/lib/auth', () => ({
  requireAuth: vi.fn().mockResolvedValue({ role: 'admin' }),
  requireAdmin: vi.fn().mockResolvedValue({ role: 'admin' }),
  isAuthError: vi.fn().mockReturnValue(false),
}));

const { GET, POST } = await import('./route');

describe('GET /api/salespeople', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    singleResults.length = 0;
    queryResult = { data: [], error: null };
  });

  it('returns list of salespeople', async () => {
    queryResult = {
      data: [{ id: 'sp-1', name: 'Jan', phone: '48500' }],
      error: null,
    };

    const res = await GET();
    expect(res.status).toBe(200);
    const data = await res.json();
    expect(data).toHaveLength(1);
    expect(data[0].name).toBe('Jan');
  });

  it('returns 500 on database error', async () => {
    queryResult = { data: null, error: { message: 'db error' } };

    const res = await GET();
    expect(res.status).toBe(500);
  });
});

describe('POST /api/salespeople', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    singleResults.length = 0;
  });

  it('creates a new salesperson', async () => {
    singleResults.push({
      data: { id: 'sp-new', name: 'Anna', phone: '48600111222' },
      error: null,
    });

    const req = new NextRequest('http://localhost', {
      method: 'POST',
      body: JSON.stringify({ name: 'Anna', phone: '48600111222' }),
    });

    const res = await POST(req);
    expect(res.status).toBe(201);
    const data = await res.json();
    expect(data.name).toBe('Anna');
  });

  it('returns 400 for missing name', async () => {
    const req = new NextRequest('http://localhost', {
      method: 'POST',
      body: JSON.stringify({ phone: '48600111222' }),
    });

    const res = await POST(req);
    expect(res.status).toBe(400);
  });

  it('returns 400 for short phone number', async () => {
    const req = new NextRequest('http://localhost', {
      method: 'POST',
      body: JSON.stringify({ name: 'Anna', phone: '123' }),
    });

    const res = await POST(req);
    expect(res.status).toBe(400);
  });

  it('returns 409 for duplicate phone', async () => {
    singleResults.push({
      data: null,
      error: { code: '23505', message: 'duplicate' },
    });

    const req = new NextRequest('http://localhost', {
      method: 'POST',
      body: JSON.stringify({ name: 'Anna', phone: '48600111222' }),
    });

    const res = await POST(req);
    expect(res.status).toBe(409);
  });
});
