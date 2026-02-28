import { NextRequest, NextResponse } from 'next/server';
import { extractMessage } from '@/lib/whatsapp';
import { processMessage } from '@/lib/conversation-engine';
import type { WebhookPayload } from '@/lib/whatsapp';
import { requireEnv } from '@/lib/env';

const VERIFY_TOKEN = requireEnv('WHATSAPP_VERIFY_TOKEN');

// Webhook verification (GET)
export async function GET(request: NextRequest) {
  const searchParams = request.nextUrl.searchParams;
  const mode = searchParams.get('hub.mode');
  const token = searchParams.get('hub.verify_token');
  const challenge = searchParams.get('hub.challenge');

  if (mode === 'subscribe' && token === VERIFY_TOKEN) {
    return new NextResponse(challenge, { status: 200 });
  }

  return NextResponse.json({ error: 'Brak dostępu' }, { status: 403 });
}

// Incoming messages (POST)
export async function POST(request: NextRequest) {
  try {
    const body: WebhookPayload = await request.json();

    const message = extractMessage(body);

    if (message) {
      // Process asynchronously to respond quickly to WhatsApp
      processMessage(message.from, message.text).catch((error) => {
        console.error('Error processing message:', error);
      });
    }

    // Always return 200 to WhatsApp
    return NextResponse.json({ status: 'ok' }, { status: 200 });
  } catch (error) {
    console.error('Webhook error:', error);
    return NextResponse.json({ status: 'ok' }, { status: 200 });
  }
}
