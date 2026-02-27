import { describe, it, expect, vi, beforeEach } from 'vitest';
import { NextRequest } from 'next/server';

// Thenable chain mock - supports both chaining and await
function createChainMock() {
  let resolveValue: unknown = { data: null, error: null };

  const chain: Record<string, ReturnType<typeof vi.fn>> = {};
  const methods = ['select', 'insert', 'update', 'eq', 'order', 'limit', 'single'];

  for (const method of methods) {
    chain[method] = vi.fn().mockImplementation(() => chain);
  }

  // Make chain thenable (for `await query`)
  chain.then = vi.fn().mockImplementation((resolve: (v: unknown) => unknown) => {
    return Promise.resolve(resolveValue).then(resolve);
  });

  const setResult = (data: unknown, error: unknown = null) => {
    resolveValue = { data, error };
  };

  return { chain, setResult };
}

const { chain, setResult } = createChainMock();

vi.mock('@/lib/supabase', () => ({
  supabase: { from: vi.fn(() => chain) },
}));

vi.mock('@/lib/contract-generator', () => ({
  generateContractHtml: vi.fn().mockResolvedValue('<html>test</html>'),
  saveContractHtml: vi.fn().mockResolvedValue('contracts/c-1.html'),
}));

vi.mock('@/lib/validation', async (importOriginal) => importOriginal());

vi.mock('@/lib/google-sheets', () => ({
  appendContractRow: vi.fn(),
}));

vi.mock('uuid', () => ({
  v4: vi.fn().mockReturnValue('mock-token-uuid'),
}));

const { GET, POST } = await import('./route');

describe('GET /api/contracts', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('returns list of contracts', async () => {
    const contracts = [{ id: 'c-1', client_name: 'Jan' }];
    setResult(contracts);

    const request = new NextRequest('http://localhost/api/contracts');
    const response = await GET(request);
    expect(response.status).toBe(200);
    const data = await response.json();
    expect(data).toEqual(contracts);
  });

  it('filters by status', async () => {
    setResult([]);

    const request = new NextRequest('http://localhost/api/contracts?status=draft');
    await GET(request);

    expect(chain.eq).toHaveBeenCalledWith('status', 'draft');
  });

  it('filters by salesperson_id', async () => {
    setResult([]);

    const request = new NextRequest('http://localhost/api/contracts?salesperson_id=s-1');
    await GET(request);

    expect(chain.eq).toHaveBeenCalledWith('salesperson_id', 's-1');
  });

  it('returns 500 on Supabase error', async () => {
    setResult(null, { message: 'DB error' });

    const request = new NextRequest('http://localhost/api/contracts');
    const response = await GET(request);
    expect(response.status).toBe(500);
  });
});

describe('POST /api/contracts', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('creates contract with valid data', async () => {
    const mockContract = {
      id: 'c-new', token: 'mock-token-uuid', client_name: 'Jan',
      product: 'Reklama', amount: 1500, date_start: '2026-01-01',
      date_end: '2026-06-30', status: 'draft', salesperson_id: null,
      created_at: '2026-01-01T00:00:00Z',
    };
    chain.single
      .mockResolvedValueOnce({ data: { id: 'tpl-1' }, error: null })
      .mockResolvedValueOnce({ data: mockContract, error: null });

    const request = new NextRequest('http://localhost/api/contracts', {
      method: 'POST',
      body: JSON.stringify({
        client_name: 'Jan', product: 'Reklama', amount: 1500,
        date_start: '2026-01-01', date_end: '2026-06-30',
      }),
    });

    const response = await POST(request);
    expect(response.status).toBe(201);
  });

  it('returns 400 for missing required fields', async () => {
    const request = new NextRequest('http://localhost/api/contracts', {
      method: 'POST',
      body: JSON.stringify({ client_name: 'Jan' }),
    });

    const response = await POST(request);
    expect(response.status).toBe(400);
    const data = await response.json();
    expect(data.error).toContain('Missing required fields');
  });

  it('returns 400 for invalid amount', async () => {
    const request = new NextRequest('http://localhost/api/contracts', {
      method: 'POST',
      body: JSON.stringify({
        client_name: 'Jan', product: 'X', amount: -10,
        date_start: '2026-01-01', date_end: '2026-06-30',
      }),
    });

    const response = await POST(request);
    expect(response.status).toBe(400);
  });

  it('returns 400 for invalid date format', async () => {
    const request = new NextRequest('http://localhost/api/contracts', {
      method: 'POST',
      body: JSON.stringify({
        client_name: 'Jan', product: 'X', amount: 100,
        date_start: '01-01-2026', date_end: '2026-06-30',
      }),
    });

    const response = await POST(request);
    expect(response.status).toBe(400);
  });
});
