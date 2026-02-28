import { z } from 'zod';

/**
 * Simple env var getter with clear error messages.
 * Use this in place of `process.env.X!` non-null assertions.
 */
export function requireEnv(name: string): string {
  const value = process.env[name];
  if (!value) {
    throw new Error(`Missing required environment variable: ${name}`);
  }
  return value;
}

/**
 * Full Zod schema for all environment variables.
 * Call validateEnv() at startup to fail fast with clear messages.
 */
const envSchema = z.object({
  // Required - Supabase
  NEXT_PUBLIC_SUPABASE_URL: z.string().url(),
  NEXT_PUBLIC_SUPABASE_ANON_KEY: z.string().min(1),
  SUPABASE_SERVICE_ROLE_KEY: z.string().min(1),

  // Required - Auth
  SESSION_SECRET: z.string().min(32, 'SESSION_SECRET must be at least 32 characters'),
  ADMIN_PASSWORD: z.string().min(1),

  // Required - WhatsApp
  WHATSAPP_TOKEN: z.string().min(1),
  WHATSAPP_PHONE_ID: z.string().min(1),
  WHATSAPP_VERIFY_TOKEN: z.string().min(1),

  // Required - Google
  GOOGLE_SERVICE_ACCOUNT_KEY: z.string().min(1).refine(
    v => { try { JSON.parse(v); return true; } catch { return false; } },
    'Must be valid JSON'
  ),
  GOOGLE_CALENDAR_ID: z.string().min(1),
  GOOGLE_SHEETS_SPREADSHEET_ID: z.string().min(1),

  // Optional
  NEXT_PUBLIC_APP_URL: z.string().url().optional(),
  NODE_ENV: z.enum(['development', 'production', 'test']).optional(),
});

/**
 * Validate all environment variables at startup.
 * Call from instrumentation.ts or server startup to fail fast.
 */
export function validateEnv(): void {
  const result = envSchema.safeParse(process.env);
  if (!result.success) {
    const issues = result.error.issues
      .map(i => `  ${i.path.join('.')}: ${i.message}`)
      .join('\n');
    console.error(`Environment validation failed:\n${issues}`);
    throw new Error(`Missing or invalid environment variables:\n${issues}`);
  }
}
