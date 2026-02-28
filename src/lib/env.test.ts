import { describe, it, expect, vi, beforeEach } from 'vitest';

// Import directly — no mocks needed for this module
const { requireEnv, validateEnv } = await import('./env');

describe('requireEnv', () => {
  it('returns env var value when present', () => {
    process.env.TEST_VAR = 'hello';
    expect(requireEnv('TEST_VAR')).toBe('hello');
    delete process.env.TEST_VAR;
  });

  it('throws when env var is missing', () => {
    delete process.env.MISSING_VAR;
    expect(() => requireEnv('MISSING_VAR')).toThrow('Missing required environment variable: MISSING_VAR');
  });

  it('throws when env var is empty string', () => {
    process.env.EMPTY_VAR = '';
    expect(() => requireEnv('EMPTY_VAR')).toThrow('Missing required environment variable: EMPTY_VAR');
    delete process.env.EMPTY_VAR;
  });
});

describe('validateEnv', () => {
  const requiredVars: Record<string, string> = {
    NEXT_PUBLIC_SUPABASE_URL: 'https://project.supabase.co',
    NEXT_PUBLIC_SUPABASE_ANON_KEY: 'anon-key',
    SUPABASE_SERVICE_ROLE_KEY: 'service-key',
    SESSION_SECRET: 'a'.repeat(32),
    ADMIN_PASSWORD: 'admin-pass',
    WHATSAPP_TOKEN: 'wa-token',
    WHATSAPP_PHONE_ID: '12345',
    WHATSAPP_VERIFY_TOKEN: 'verify-token',
    GOOGLE_SERVICE_ACCOUNT_KEY: '{"type":"service_account"}',
    GOOGLE_CALENDAR_ID: 'cal-id@group.calendar.google.com',
    GOOGLE_SHEETS_SPREADSHEET_ID: 'sheet-id',
  };

  beforeEach(() => {
    // Clean up all required vars
    for (const key of Object.keys(requiredVars)) {
      delete process.env[key];
    }
  });

  it('passes with all required vars present', () => {
    Object.assign(process.env, requiredVars);
    expect(() => validateEnv()).not.toThrow();
  });

  it('throws when required var is missing', () => {
    const partial = { ...requiredVars };
    delete partial.SESSION_SECRET;
    Object.assign(process.env, partial);
    expect(() => validateEnv()).toThrow('Missing or invalid environment variables');
  });

  it('throws when SESSION_SECRET is too short', () => {
    Object.assign(process.env, { ...requiredVars, SESSION_SECRET: 'short' });
    expect(() => validateEnv()).toThrow('at least 32 characters');
  });

  it('throws when GOOGLE_SERVICE_ACCOUNT_KEY is invalid JSON', () => {
    Object.assign(process.env, { ...requiredVars, GOOGLE_SERVICE_ACCOUNT_KEY: 'not-json' });
    expect(() => validateEnv()).toThrow('Must be valid JSON');
  });

  it('throws when NEXT_PUBLIC_SUPABASE_URL is not a URL', () => {
    Object.assign(process.env, { ...requiredVars, NEXT_PUBLIC_SUPABASE_URL: 'not-a-url' });
    expect(() => validateEnv()).toThrow('Missing or invalid environment variables');
  });
});
