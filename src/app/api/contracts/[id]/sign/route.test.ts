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

const storageBucket = {
  upload: vi.fn().mockResolvedValue({ data: { path: '' }, error: null }),
};

vi.mock('@/lib/supabase', () => ({
  supabase: {
    from: vi.fn(() => chain),
    storage: { from: vi.fn(() => storageBucket) },
  },
}));

vi.mock('@/lib/validation', async (importOriginal) => importOriginal());

vi.mock('@/lib/contract-generator', () => ({
  generateContractHtml: vi.fn().mockResolvedValue('<html><body></body></html>'),
}));

vi.mock('@/lib/google-calendar', () => ({
  createCalendarEvent: vi.fn().mockResolvedValue('cal-event-1'),
}));

vi.mock('@/lib/whatsapp', () => ({
  sendWhatsAppMessage: vi.fn().mockResolvedValue(undefined),
}));

vi.mock('@/lib/google-sheets', () => ({
  updateContractRow: vi.fn(),
}));

const { sendWhatsAppMessage } = await import('@/lib/whatsapp') as any;
const { createCalendarEvent } = await import('@/lib/google-calendar') as any;
const { updateContractRow } = await import('@/lib/google-sheets') as any;
const { POST } = await import('./route');

const validUuid = '550e8400-e29b-41d4-a716-446655440000';
const validSignature = 'data:image/png;base64,iVBORw0KGgo=';

const sentContract = {
  id: 'c-1', token: 'tok-1', status: 'sent',
  client_name: 'Jan', product: 'Tetka', event_name: 'Tetka', amount: 100,
  date_start: '2026-01-01', date_end: '2026-12-31',
  time_start: '08:00', time_end: '20:00',
  salespeople: { phone: '48123', name: 'Marek' },
};

describe('POST /api/contracts/[id]/sign', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    singleResults.length = 0;
  });

  it('transitions sent to signed', async () => {
    singleResults.push({ data: sentContract, error: null }); // contract lookup
    singleResults.push({ data: { id: 'c-1' }, error: null }); // atomic update

    const request = new NextRequest('http://localhost', {
      method: 'POST',
      body: JSON.stringify({ signature_image: validSignature }),
    });

    const response = await POST(request, { params: { id: validUuid } });
    expect(response.status).toBe(200);
    const data = await response.json();
    expect(data.status).toBe('signed');
  });

  it('returns 400 for invalid UUID', async () => {
    const request = new NextRequest('http://localhost', {
      method: 'POST',
      body: JSON.stringify({ signature_image: validSignature }),
    });

    const response = await POST(request, { params: { id: 'not-uuid' } });
    expect(response.status).toBe(400);
  });

  it('returns 400 when signature is missing', async () => {
    const request = new NextRequest('http://localhost', {
      method: 'POST',
      body: JSON.stringify({}),
    });

    const response = await POST(request, { params: { id: validUuid } });
    expect(response.status).toBe(400);
    const data = await response.json();
    expect(data.error).toContain('Podpis jest wymagany');
  });

  it('returns 400 for invalid signature format', async () => {
    const request = new NextRequest('http://localhost', {
      method: 'POST',
      body: JSON.stringify({ signature_image: 'not-a-data-url' }),
    });

    const response = await POST(request, { params: { id: validUuid } });
    expect(response.status).toBe(400);
    const data = await response.json();
    expect(data.error).toContain('Nieprawidłowy format podpisu');
  });

  it('returns 400 when contract is not in sent status', async () => {
    singleResults.push({ data: { id: 'c-1', status: 'draft' }, error: null });

    const request = new NextRequest('http://localhost', {
      method: 'POST',
      body: JSON.stringify({ signature_image: validSignature }),
    });

    const response = await POST(request, { params: { id: validUuid } });
    expect(response.status).toBe(400);
    const data = await response.json();
    expect(data.error).toContain('Nie można podpisać umowy');
  });

  it('returns 404 when contract not found', async () => {
    singleResults.push({ data: null, error: { message: 'not found' } });

    const request = new NextRequest('http://localhost', {
      method: 'POST',
      body: JSON.stringify({ signature_image: validSignature }),
    });

    const response = await POST(request, { params: { id: validUuid } });
    expect(response.status).toBe(404);
  });

  it('saves signature to Storage', async () => {
    singleResults.push({ data: { ...sentContract, salespeople: null }, error: null }); // contract lookup
    singleResults.push({ data: { id: 'c-1' }, error: null }); // atomic update

    const request = new NextRequest('http://localhost', {
      method: 'POST',
      body: JSON.stringify({ signature_image: validSignature }),
    });

    await POST(request, { params: { id: validUuid } });

    expect(storageBucket.upload).toHaveBeenCalledWith(
      'signatures/c-1_signature.png',
      expect.any(Buffer),
      expect.objectContaining({ contentType: 'image/png' })
    );
  });

  it('creates Google Calendar event with rental details', async () => {
    singleResults.push({ data: { ...sentContract, salespeople: null }, error: null }); // contract lookup
    singleResults.push({ data: { id: 'c-1' }, error: null }); // atomic update

    const request = new NextRequest('http://localhost', {
      method: 'POST',
      body: JSON.stringify({ signature_image: validSignature }),
    });

    await POST(request, { params: { id: validUuid } });
    expect(createCalendarEvent).toHaveBeenCalledWith(expect.objectContaining({
      summary: expect.stringContaining('Najem'),
      startDate: '2026-01-01',
      endDate: '2026-12-31',
      startTime: '08:00',
      endTime: '20:00',
    }));
  });

  it('updates Google Sheets', async () => {
    singleResults.push({ data: { ...sentContract, salespeople: null }, error: null }); // contract lookup
    singleResults.push({ data: { id: 'c-1' }, error: null }); // atomic update

    const request = new NextRequest('http://localhost', {
      method: 'POST',
      body: JSON.stringify({ signature_image: validSignature }),
    });

    await POST(request, { params: { id: validUuid } });
    expect(updateContractRow).toHaveBeenCalledWith('c-1', expect.objectContaining({ status: 'signed' }));
  });
});
