import { describe, it, expect, vi, beforeEach } from 'vitest';
import { NextRequest } from 'next/server';

// Chain mock with controllable single() responses
const singleResults: Array<{ data: unknown; error: unknown }> = [];
const chain: Record<string, ReturnType<typeof vi.fn>> = {};
const methods = ['select', 'update', 'eq', 'or'];
for (const m of methods) {
  chain[m] = vi.fn().mockImplementation(() => chain);
}
chain.single = vi.fn().mockImplementation(() => {
  return singleResults.shift() ?? Promise.resolve({ data: null, error: null });
});
// Make chain thenable for `await supabase.from(...).update(...).eq(...)`
chain.then = vi.fn().mockImplementation((resolve: (v: unknown) => unknown) => {
  return Promise.resolve({ error: null }).then(resolve);
});

vi.mock('@/lib/supabase', () => ({
  supabase: { from: vi.fn(() => chain) },
}));

vi.mock('@/lib/contract-generator', () => ({
  generateContractHtml: vi.fn().mockResolvedValue('<html>rendered</html>'),
  saveContractHtml: vi.fn().mockResolvedValue('contracts/c-1.html'),
}));

vi.mock('@/lib/validation', async (importOriginal) => importOriginal());

vi.mock('@/lib/auth', () => ({
  requireAuth: vi.fn().mockResolvedValue({ role: 'admin' }),
  requireAdmin: vi.fn().mockResolvedValue({ role: 'admin' }),
  isAuthError: vi.fn().mockReturnValue(false),
}));

const { GET, PATCH, DELETE } = await import('./route');

const mockParams = { params: { id: '550e8400-e29b-41d4-a716-446655440000' } };
const mockContract = {
  id: 'c-1',
  token: '550e8400-e29b-41d4-a716-446655440000',
  client_name: 'Jan',
  product: 'Test',
  event_name: 'Test',
  amount: 100,
  status: 'draft',
};

describe('GET /api/contracts/[id]', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    singleResults.length = 0;
  });

  it('finds contract by token', async () => {
    singleResults.push({ data: mockContract, error: null });

    const request = new NextRequest('http://localhost/api/contracts/tok-1');
    const response = await GET(request, { params: { id: 'tok-1' } });
    expect(response.status).toBe(200);
  });

  it('falls back to UUID lookup when token not found', async () => {
    singleResults.push({ data: null, error: null }); // token lookup
    singleResults.push({ data: mockContract, error: null }); // id lookup

    const request = new NextRequest('http://localhost/api/contracts/550e8400-e29b-41d4-a716-446655440000');
    const response = await GET(request, mockParams);
    expect(response.status).toBe(200);
  });

  it('returns 404 when not found', async () => {
    singleResults.push({ data: null, error: null });
    singleResults.push({ data: null, error: null });

    const request = new NextRequest('http://localhost/api/contracts/550e8400-e29b-41d4-a716-446655440000');
    const response = await GET(request, mockParams);
    expect(response.status).toBe(404);
  });

  it('includes rendered HTML when ?include=html', async () => {
    singleResults.push({ data: mockContract, error: null });

    const request = new NextRequest('http://localhost/api/contracts/tok-1?include=html');
    const response = await GET(request, { params: { id: 'tok-1' } });
    const data = await response.json();
    expect(data.rendered_html).toBe('<html>rendered</html>');
  });
});

describe('PATCH /api/contracts/[id]', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    singleResults.length = 0;
  });

  it('updates allowed fields', async () => {
    singleResults.push({ data: { id: 'c-1', status: 'draft', salesperson_id: null }, error: null }); // find by token
    singleResults.push({ data: { ...mockContract, client_name: 'Updated' }, error: null }); // update

    const request = new NextRequest('http://localhost/api/contracts/tok-1', {
      method: 'PATCH',
      body: JSON.stringify({ client_name: 'Updated' }),
    });

    const response = await PATCH(request, { params: { id: 'tok-1' } });
    expect(response.status).toBe(200);
  });

  it('accepts new rental fields', async () => {
    singleResults.push({ data: { id: 'c-1', status: 'draft', salesperson_id: null }, error: null });
    singleResults.push({ data: { ...mockContract, time_start: '08:00', delivery_address: 'Hala' }, error: null });

    const request = new NextRequest('http://localhost/api/contracts/tok-1', {
      method: 'PATCH',
      body: JSON.stringify({ time_start: '08:00', time_end: '20:00', delivery_address: 'Hala' }),
    });

    const response = await PATCH(request, { params: { id: 'tok-1' } });
    expect(response.status).toBe(200);
  });

  it('returns 400 for invalid time format', async () => {
    const request = new NextRequest('http://localhost/api/contracts/c-1', {
      method: 'PATCH',
      body: JSON.stringify({ time_start: '25:00' }),
    });

    const response = await PATCH(request, { params: { id: 'c-1' } });
    expect(response.status).toBe(400);
  });

  it('returns 400 for invalid items', async () => {
    const request = new NextRequest('http://localhost/api/contracts/c-1', {
      method: 'PATCH',
      body: JSON.stringify({ items: [{ name: '' }] }),
    });

    const response = await PATCH(request, { params: { id: 'c-1' } });
    expect(response.status).toBe(400);
  });

  it('returns 400 for invalid amount', async () => {
    const request = new NextRequest('http://localhost/api/contracts/c-1', {
      method: 'PATCH',
      body: JSON.stringify({ amount: -5 }),
    });

    const response = await PATCH(request, { params: { id: 'c-1' } });
    expect(response.status).toBe(400);
  });

  it('returns 400 for invalid date', async () => {
    const request = new NextRequest('http://localhost/api/contracts/c-1', {
      method: 'PATCH',
      body: JSON.stringify({ date_start: 'invalid' }),
    });

    const response = await PATCH(request, { params: { id: 'c-1' } });
    expect(response.status).toBe(400);
  });

  it('returns 404 when contract not found', async () => {
    singleResults.push({ data: null, error: null }); // token lookup
    singleResults.push({ data: null, error: null }); // id lookup

    const request = new NextRequest('http://localhost/api/contracts/550e8400-e29b-41d4-a716-446655440000', {
      method: 'PATCH',
      body: JSON.stringify({ client_name: 'X' }),
    });

    const response = await PATCH(request, mockParams);
    expect(response.status).toBe(404);
  });
});

describe('DELETE /api/contracts/[id]', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    singleResults.length = 0;
  });

  it('cancels contract', async () => {
    singleResults.push({ data: { id: 'c-1', status: 'draft', salesperson_id: null }, error: null }); // find by token

    const request = new NextRequest('http://localhost/api/contracts/tok-1', { method: 'DELETE' });
    const response = await DELETE(request, { params: { id: 'tok-1' } });

    expect(response.status).toBe(200);
    const data = await response.json();
    expect(data.status).toBe('cancelled');
  });

  it('returns 404 when not found', async () => {
    singleResults.push({ data: null, error: null });
    singleResults.push({ data: null, error: null });

    const request = new NextRequest('http://localhost/api/contracts/550e8400-e29b-41d4-a716-446655440000', { method: 'DELETE' });
    const response = await DELETE(request, mockParams);
    expect(response.status).toBe(404);
  });

  it('returns 400 when trying to cancel a signed contract', async () => {
    singleResults.push({ data: { id: 'c-1', status: 'signed', salesperson_id: null }, error: null });

    const request = new NextRequest('http://localhost/api/contracts/tok-1', { method: 'DELETE' });
    const response = await DELETE(request, { params: { id: 'tok-1' } });
    expect(response.status).toBe(400);
    const data = await response.json();
    expect(data.error).toContain('podpisanej');
  });
});
