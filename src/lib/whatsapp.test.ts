import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';

// Must mock fetch before importing the module
const mockFetch = vi.fn();
vi.stubGlobal('fetch', mockFetch);

const { sendWhatsAppMessage, extractMessage } = await import('./whatsapp');

describe('sendWhatsAppMessage', () => {
  beforeEach(() => {
    mockFetch.mockReset();
  });

  it('sends message via WhatsApp Graph API', async () => {
    mockFetch.mockResolvedValueOnce({ ok: true });

    await sendWhatsAppMessage('48123456789', 'Hello');

    expect(mockFetch).toHaveBeenCalledWith(
      expect.stringContaining('graph.facebook.com/v18.0/'),
      expect.objectContaining({
        method: 'POST',
        headers: expect.objectContaining({
          'Authorization': 'Bearer test-whatsapp-token',
          'Content-Type': 'application/json',
        }),
        body: expect.any(String),
      })
    );

    const body = JSON.parse(mockFetch.mock.calls[0][1].body);
    expect(body.messaging_product).toBe('whatsapp');
    expect(body.to).toBe('48123456789');
    expect(body.text.body).toBe('Hello');
  });

  it('throws on non-ok response', async () => {
    mockFetch.mockResolvedValueOnce({
      ok: false,
      status: 401,
      text: () => Promise.resolve('Unauthorized'),
    });

    await expect(sendWhatsAppMessage('48123456789', 'Hello'))
      .rejects.toThrow('WhatsApp API error: 401');
  });
});

describe('extractMessage', () => {
  it('extracts text message from valid payload', () => {
    const payload = {
      object: 'whatsapp_business_account',
      entry: [{
        id: 'entry-1',
        changes: [{
          value: {
            messaging_product: 'whatsapp',
            metadata: { display_phone_number: '123', phone_number_id: '456' },
            messages: [{
              from: '48123456789',
              text: { body: '  umowa  ' },
              type: 'text',
              timestamp: '1234567890',
            }],
          },
          field: 'messages',
        }],
      }],
    };

    const result = extractMessage(payload);
    expect(result).toEqual({ from: '48123456789', text: 'umowa' });
  });

  it('returns null when no messages', () => {
    const payload = {
      object: 'whatsapp_business_account',
      entry: [{
        id: 'entry-1',
        changes: [{
          value: {
            messaging_product: 'whatsapp',
            metadata: { display_phone_number: '123', phone_number_id: '456' },
            statuses: [{ id: 's1', status: 'delivered', timestamp: '123' }],
          },
          field: 'messages',
        }],
      }],
    };

    expect(extractMessage(payload)).toBeNull();
  });

  it('returns null for non-text message type', () => {
    const payload = {
      object: 'whatsapp_business_account',
      entry: [{
        id: 'entry-1',
        changes: [{
          value: {
            messaging_product: 'whatsapp',
            metadata: { display_phone_number: '123', phone_number_id: '456' },
            messages: [{
              from: '48123456789',
              type: 'image',
              timestamp: '123',
            }],
          },
          field: 'messages',
        }],
      }],
    };

    expect(extractMessage(payload)).toBeNull();
  });

  it('returns null for empty entry', () => {
    const payload = { object: 'whatsapp_business_account', entry: [] };
    expect(extractMessage(payload as any)).toBeNull();
  });
});
