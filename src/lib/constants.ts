// Shared constants used across the codebase

export const VAT_RATE = 0.23;

export const PROVIDER = {
  name: 'CT MEDIA GROUP spółka z ograniczoną odpowiedzialnością',
  short_name: 'CT MEDIA GROUP sp. z o.o.',
  address: 'ul. Kościerska 8',
  city: '89-600 Chojnice',
  vat_id: '555 213 07 72',
};

/**
 * Get current date in Warsaw timezone as YYYY-MM-DD string.
 * Avoids UTC vs local-time mismatch near midnight.
 */
export function getWarsawDate(date: Date = new Date()): string {
  return new Intl.DateTimeFormat('sv-SE', { timeZone: 'Europe/Warsaw' }).format(date);
}

/**
 * Calculate end time by adding 1 hour to start time.
 * Used for reservation calendar events (hardcoded 1-hour duration).
 */
export function calculateEndTime(startTime: string): string {
  const [hours, minutes] = startTime.split(':').map(Number);
  const endHour = (hours + 1) % 24;
  return `${endHour.toString().padStart(2, '0')}:${minutes.toString().padStart(2, '0')}`;
}
