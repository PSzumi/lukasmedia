import { describe, it, expect, vi, beforeEach } from 'vitest';
import { NextRequest } from 'next/server';

// Thenable chain mock - supports both chaining and await
function createChainMock() {
  let resolveValue: unknown = { data: null, error: null, count: 0 };

  const chain: Record<string, ReturnType<typeof vi.fn>> = {};
  const methods = ['select', 'insert', 'update', 'eq', 'order', 'limit', 'single', 'range', 'gte', 'lte'];

  for (const method of methods) {
    chain[method] = vi.fn().mockImplementation(() => chain);
  }

  // Make chain thenable (for `await query`)
  chain.then = vi.fn().mockImplementation((resolve: (v: unknown) => unknown) => {
    return Promise.resolve(resolveValue).then(resolve);
  });

  const setResult = (data: unknown, error: unknown = null, count?: number) => {
    resolveValue = { data, error, count: count ?? (Array.isArray(data) ? data.length : 0) };
  };

  return { chain, setResult };
}

const { chain, setResult } = createChainMock();

vi.mock('@/lib/supabase', () => ({
  supabase: { from: vi.fn(() => chain) },
}));

const mockCreateContract = vi.fn();
vi.mock('@/lib/create-contract', () => ({
  createContract: (...args: unknown[]) => mockCreateContract(...args),
  ContractValidationError: class extends Error {
    constructor(msg: string) { super(msg); this.name = 'ContractValidationError'; }
  },
}));

vi.mock('@/lib/auth', () => ({
  requireAuth: vi.fn().mockResolvedValue({ role: 'admin' }),
  requireAdmin: vi.fn().mockResolvedValue({ role: 'admin' }),
  isAuthError: vi.fn().mockReturnValue(false),
}));

const { GET, POST } = await import('./route');
const { ContractValidationError } = await import('@/lib/create-contract');

describe('GET /api/contracts', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('returns list of contracts with pagination', async () => {
    const contracts = [{ id: 'c-1', client_name: 'Jan' }];
    setResult(contracts);

    const request = new NextRequest('http://localhost/api/contracts');
    const response = await GET(request);
    expect(response.status).toBe(200);
    const body = await response.json();
    expect(body.data).toEqual(contracts);
    expect(body.total).toBe(1);
    expect(body.page).toBe(1);
    expect(body.limit).toBe(50);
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

  it('forces salesperson_id filter for sales role', async () => {
    const { requireAuth, isAuthError } = await import('@/lib/auth') as any;
    requireAuth.mockResolvedValueOnce({ role: 'sales', id: 'sp-mine', name: 'Test', phone: '123' });
    isAuthError.mockReturnValueOnce(false);
    setResult([]);

    const request = new NextRequest('http://localhost/api/contracts?salesperson_id=sp-other');
    await GET(request);

    // Should filter by the sales user's own id, not the query param
    expect(chain.eq).toHaveBeenCalledWith('salesperson_id', 'sp-mine');
  });
});

describe('POST /api/contracts', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('creates contract via createContract()', async () => {
    const mockContract = {
      id: 'c-new', token: 'tok-1', client_name: 'Jan',
      event_name: 'Tetka', amount: 1500, status: 'draft',
    };
    mockCreateContract.mockResolvedValueOnce(mockContract);

    const request = new NextRequest('http://localhost/api/contracts', {
      method: 'POST',
      body: JSON.stringify({
        client_name: 'Jan', event_name: 'Tetka', amount: 1500,
        date_start: '2026-01-01', date_end: '2026-06-30',
      }),
    });

    const response = await POST(request);
    expect(response.status).toBe(201);
    expect(mockCreateContract).toHaveBeenCalledWith(expect.objectContaining({
      client_name: 'Jan',
      event_name: 'Tetka',
    }));
  });

  it('accepts product as fallback for event_name', async () => {
    mockCreateContract.mockResolvedValueOnce({ id: 'c-new', event_name: 'Reklama' });

    const request = new NextRequest('http://localhost/api/contracts', {
      method: 'POST',
      body: JSON.stringify({
        client_name: 'Jan', product: 'Reklama', amount: 1500,
        date_start: '2026-01-01', date_end: '2026-06-30',
      }),
    });

    const response = await POST(request);
    expect(response.status).toBe(201);
    expect(mockCreateContract).toHaveBeenCalledWith(expect.objectContaining({
      event_name: 'Reklama',
    }));
  });

  it('returns 400 for validation errors', async () => {
    mockCreateContract.mockRejectedValueOnce(new ContractValidationError('Brak wymaganych pól'));

    const request = new NextRequest('http://localhost/api/contracts', {
      method: 'POST',
      body: JSON.stringify({ client_name: 'Jan' }),
    });

    const response = await POST(request);
    expect(response.status).toBe(400);
    const data = await response.json();
    expect(data.error).toContain('Brak wymaganych');
  });

  it('returns 500 for unexpected errors', async () => {
    mockCreateContract.mockRejectedValueOnce(new Error('DB down'));
    vi.spyOn(console, 'error').mockImplementation(() => {});

    const request = new NextRequest('http://localhost/api/contracts', {
      method: 'POST',
      body: JSON.stringify({
        client_name: 'Jan', event_name: 'X',
        date_start: '2026-01-01', date_end: '2026-06-30',
      }),
    });

    const response = await POST(request);
    expect(response.status).toBe(500);
  });
});
