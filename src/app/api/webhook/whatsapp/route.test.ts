import { describe, it, expect, vi, beforeEach } from 'vitest';
import { NextRequest } from 'next/server';

// Mock dependencies
vi.mock('@/lib/whatsapp', () => ({
  extractMessage: vi.fn(),
}));

vi.mock('@/lib/conversation-engine', () => ({
  processMessage: vi.fn(),
}));

const { extractMessage } = await import('@/lib/whatsapp');
const { processMessage } = await import('@/lib/conversation-engine');
const { GET, POST } = await import('./route');

describe('WhatsApp Webhook GET (verification)', () => {
  it('returns challenge when token matches', async () => {
    const url = new URL('http://localhost/api/webhook/whatsapp?hub.mode=subscribe&hub.verify_token=test-verify-token&hub.challenge=challenge123');
    const request = new NextRequest(url);

    const response = await GET(request);
    expect(response.status).toBe(200);
    const text = await response.text();
    expect(text).toBe('challenge123');
  });

  it('returns 403 when token does not match', async () => {
    const url = new URL('http://localhost/api/webhook/whatsapp?hub.mode=subscribe&hub.verify_token=wrong-token&hub.challenge=challenge');
    const request = new NextRequest(url);

    const response = await GET(request);
    expect(response.status).toBe(403);
  });

  it('returns 403 when mode is not subscribe', async () => {
    const url = new URL('http://localhost/api/webhook/whatsapp?hub.mode=other&hub.verify_token=test-verify-token&hub.challenge=challenge');
    const request = new NextRequest(url);

    const response = await GET(request);
    expect(response.status).toBe(403);
  });
});

describe('WhatsApp Webhook POST (incoming messages)', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('processes text message and returns 200', async () => {
    (extractMessage as any).mockReturnValue({ from: '48123', text: 'umowa' });
    (processMessage as any).mockResolvedValue(undefined);

    const request = new NextRequest('http://localhost/api/webhook/whatsapp', {
      method: 'POST',
      body: JSON.stringify({ object: 'whatsapp_business_account', entry: [] }),
    });

    const response = await POST(request);
    expect(response.status).toBe(200);
    expect(extractMessage).toHaveBeenCalled();
    expect(processMessage).toHaveBeenCalledWith('48123', 'umowa');
  });

  it('returns 200 even when no message extracted', async () => {
    (extractMessage as any).mockReturnValue(null);

    const request = new NextRequest('http://localhost/api/webhook/whatsapp', {
      method: 'POST',
      body: JSON.stringify({ object: 'whatsapp_business_account', entry: [] }),
    });

    const response = await POST(request);
    expect(response.status).toBe(200);
    expect(processMessage).not.toHaveBeenCalled();
  });

  it('returns 200 even on error', async () => {
    (extractMessage as any).mockImplementation(() => { throw new Error('parse error'); });

    const request = new NextRequest('http://localhost/api/webhook/whatsapp', {
      method: 'POST',
      body: JSON.stringify({}),
    });

    const response = await POST(request);
    expect(response.status).toBe(200);
  });
});
