import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';

// Set env before importing
const SECRET = 'test-secret-that-is-at-least-32-chars-long!!';
process.env.SESSION_SECRET = SECRET;

const { createSessionToken, verifySessionToken, verifySessionFromValue } = await import('./auth');

describe('auth', () => {
  describe('createSessionToken + verifySessionToken', () => {
    it('creates and verifies admin session', async () => {
      const token = await createSessionToken({ role: 'admin' });
      expect(typeof token).toBe('string');
      expect(token).toContain('admin:');

      const session = await verifySessionToken(token);
      expect(session).toEqual({ role: 'admin' });
    });

    it('creates and verifies sales session', async () => {
      const token = await createSessionToken({
        role: 'sales',
        id: 'sp-123',
        name: 'Jan',
        phone: '48500111222',
      });
      expect(token).toContain('sales:');

      const session = await verifySessionToken(token);
      expect(session).toEqual({
        role: 'sales',
        id: 'sp-123',
        name: 'Jan',
        phone: '48500111222',
      });
    });

    it('rejects tampered token', async () => {
      const token = await createSessionToken({ role: 'admin' });
      const tampered = token.slice(0, -4) + 'XXXX';
      const session = await verifySessionToken(tampered);
      expect(session).toBeNull();
    });

    it('rejects empty or malformed tokens', async () => {
      expect(await verifySessionToken('')).toBeNull();
      expect(await verifySessionToken('abc')).toBeNull();
      expect(await verifySessionToken('admin:')).toBeNull();
    });

    it('rejects expired token', async () => {
      // Create token with past timestamp
      const expiredTimestamp = Math.floor(Date.now() / 1000) - 90000; // 25h ago
      const payload = `admin:${expiredTimestamp}`;

      // Sign it manually
      const encoder = new TextEncoder();
      const key = await crypto.subtle.importKey(
        'raw',
        encoder.encode(SECRET),
        { name: 'HMAC', hash: 'SHA-256' },
        false,
        ['sign']
      );
      const sig = await crypto.subtle.sign('HMAC', key, encoder.encode(payload));
      const signature = Array.from(new Uint8Array(sig))
        .map(b => b.toString(16).padStart(2, '0'))
        .join('');

      const token = `${payload}:${signature}`;
      const session = await verifySessionToken(token);
      expect(session).toBeNull();
    });
  });

  describe('verifySessionFromValue', () => {
    it('verifies valid admin token', async () => {
      const token = await createSessionToken({ role: 'admin' });
      const session = await verifySessionFromValue(token);
      expect(session).toEqual({ role: 'admin' });
    });

    it('verifies valid sales token', async () => {
      const token = await createSessionToken({
        role: 'sales',
        id: 'x',
        name: 'Test',
        phone: '123456789',
      });
      const session = await verifySessionFromValue(token);
      expect(session).toEqual({ role: 'sales', id: 'x', name: 'Test', phone: '123456789' });
    });

    it('returns null for invalid token', async () => {
      expect(await verifySessionFromValue('garbage')).toBeNull();
    });
  });
});
