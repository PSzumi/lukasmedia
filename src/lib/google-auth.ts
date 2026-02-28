import { google } from 'googleapis';
import { requireEnv } from './env';

/**
 * Shared Google Auth client factory.
 * Parses GOOGLE_SERVICE_ACCOUNT_KEY once and creates a GoogleAuth instance
 * with the specified scopes.
 */
export function getGoogleAuth(scopes: string[]) {
  let serviceAccountKey: Record<string, unknown>;
  try {
    serviceAccountKey = JSON.parse(requireEnv('GOOGLE_SERVICE_ACCOUNT_KEY'));
  } catch {
    throw new Error('Invalid GOOGLE_SERVICE_ACCOUNT_KEY JSON');
  }

  return new google.auth.GoogleAuth({
    credentials: serviceAccountKey,
    scopes,
  });
}
