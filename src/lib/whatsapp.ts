import { requireEnv } from './env';

const WHATSAPP_TOKEN = requireEnv('WHATSAPP_TOKEN');
const WHATSAPP_PHONE_ID = requireEnv('WHATSAPP_PHONE_ID');
const GRAPH_API_URL = `https://graph.facebook.com/v18.0/${WHATSAPP_PHONE_ID}/messages`;

interface WhatsAppMessage {
  from: string;
  text?: { body: string };
  type: string;
  timestamp: string;
}

export interface WebhookPayload {
  object: string;
  entry: Array<{
    id: string;
    changes: Array<{
      value: {
        messaging_product: string;
        metadata: { display_phone_number: string; phone_number_id: string };
        contacts?: Array<{ profile: { name: string }; wa_id: string }>;
        messages?: WhatsAppMessage[];
        statuses?: Array<{ id: string; status: string; timestamp: string }>;
      };
      field: string;
    }>;
  }>;
}

export async function sendWhatsAppMessage(to: string, text: string): Promise<void> {
  // Validate phone number
  if (!/^\d{10,15}$/.test(to)) {
    throw new Error(`Invalid phone number format: ${to}`);
  }

  // Truncate text to prevent abuse (WhatsApp limit is 4096 chars)
  const safeText = text.substring(0, 4096);

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 15000);

  try {
    const response = await fetch(GRAPH_API_URL, {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${WHATSAPP_TOKEN}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        messaging_product: 'whatsapp',
        to,
        type: 'text',
        text: { body: safeText },
      }),
      signal: controller.signal,
    });

    if (!response.ok) {
      const status = response.status;
      console.error(`WhatsApp API error: ${status}`);
      throw new Error(`WhatsApp API error: ${status}`);
    }
  } finally {
    clearTimeout(timeout);
  }
}

export function extractMessage(payload: WebhookPayload): { from: string; text: string } | null {
  const entry = payload.entry?.[0];
  const changes = entry?.changes?.[0];
  const messages = changes?.value?.messages;

  if (!messages || messages.length === 0) return null;

  const message = messages[0];
  if (message.type !== 'text' || !message.text) return null;

  return {
    from: message.from,
    text: message.text.body.trim(),
  };
}
