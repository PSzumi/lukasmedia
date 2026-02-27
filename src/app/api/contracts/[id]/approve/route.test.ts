import { describe, it, expect, vi, beforeEach } from 'vitest';
import { NextRequest } from 'next/server';

const singleResults: Array<{ data: unknown; error: unknown }> = [];
const chain: Record<string, ReturnType<typeof vi.fn>> = {};
for (const m of ['select', 'update', 'eq', 'or']) {
  chain[m] = vi.fn().mockImplementation(() => chain);
}
chain.single = vi.fn().mockImplementation(() => {
  return singleResults.shift() ?? Promise.resolve({ data: null, error: null });
});
chain.then = vi.fn().mockImplementation((resolve: (v: unknown) => unknown) => {
  return Promise.resolve({ error: null }).then(resolve);
});

vi.mock('@/lib/supabase', () => ({
  supabase: { from: vi.fn(() => chain) },
}));

vi.mock('@/lib/validation', async (importOriginal) => importOriginal());

vi.mock('@/lib/whatsapp', () => ({
  sendWhatsAppMessage: vi.fn().mockResolvedValue(undefined),
}));

vi.mock('@/lib/google-sheets', () => ({
  updateContractRow: vi.fn(),
}));

const { sendWhatsAppMessage } = await import('@/lib/whatsapp') as any;
const { updateContractRow } = await import('@/lib/google-sheets') as any;
const { POST } = await import('./route');

const validUuid = '550e8400-e29b-41d4-a716-446655440000';

describe('POST /api/contracts/[id]/approve', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    singleResults.length = 0;
  });

  it('transitions draft to sent', async () => {
    singleResults.push({
      data: {
        id: 'c-1', token: 'tok-1', status: 'draft',
        client_name: 'Jan', salespeople: { phone: '48123' },
      },
      error: null,
    });

    const request = new NextRequest('http://localhost', { method: 'POST' });
    const response = await POST(request, { params: { id: validUuid } });

    expect(response.status).toBe(200);
    const data = await response.json();
    expect(data.status).toBe('sent');
    expect(data.sign_link).toContain('/contract/tok-1/sign');
  });

  it('sends WhatsApp notification to salesperson', async () => {
    singleResults.push({
      data: {
        id: 'c-1', token: 'tok-1', status: 'draft',
        client_name: 'Jan', salespeople: { phone: '48999' },
      },
      error: null,
    });

    const request = new NextRequest('http://localhost', { method: 'POST' });
    await POST(request, { params: { id: validUuid } });

    expect(sendWhatsAppMessage).toHaveBeenCalledWith(
      '48999',
      expect.stringContaining('Umowa zatwierdzona')
    );
  });

  it('updates Google Sheets with sent status', async () => {
    singleResults.push({
      data: { id: 'c-1', token: 'tok-1', status: 'draft', client_name: 'Jan' },
      error: null,
    });

    const request = new NextRequest('http://localhost', { method: 'POST' });
    await POST(request, { params: { id: validUuid } });

    expect(updateContractRow).toHaveBeenCalledWith('c-1', expect.objectContaining({ status: 'sent' }));
  });

  it('returns 400 for invalid UUID', async () => {
    const request = new NextRequest('http://localhost', { method: 'POST' });
    const response = await POST(request, { params: { id: 'not-a-uuid' } });
    expect(response.status).toBe(400);
  });

  it('returns 404 when contract not found', async () => {
    singleResults.push({ data: null, error: { message: 'not found' } });

    const request = new NextRequest('http://localhost', { method: 'POST' });
    const response = await POST(request, { params: { id: validUuid } });
    expect(response.status).toBe(404);
  });

  it('returns 400 when contract is not in draft status', async () => {
    singleResults.push({
      data: { id: 'c-1', status: 'sent' },
      error: null,
    });

    const request = new NextRequest('http://localhost', { method: 'POST' });
    const response = await POST(request, { params: { id: validUuid } });
    expect(response.status).toBe(400);
    const data = await response.json();
    expect(data.error).toContain('cannot be approved');
  });
});
