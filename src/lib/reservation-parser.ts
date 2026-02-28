interface ParsedReservation {
  name: string;
  date: string; // YYYY-MM-DD
  time: string; // HH:MM
  description: string;
}

export function parseReservationText(text: string): ParsedReservation | null {
  // Expected formats:
  // "Kowalski 15.03 10:00 sprzatanie biura"
  // "Kowalski 15.03.2026 10:00 sprzatanie biura"
  // "Jan Kowalski 15.03 10:00 sprzatanie"

  const trimmed = text.trim();

  // Pattern: name date time description
  // Date: DD.MM or DD.MM.YYYY
  // Time: HH:MM
  const regex = /^(.+?)\s+(\d{1,2})\.(\d{1,2})(?:\.(\d{4}))?\s+(\d{1,2}):(\d{2})\s+(.+)$/;
  const match = trimmed.match(regex);

  if (!match) return null;

  const [, name, day, month, year, hour, minute, description] = match;

  // Validate month/day range before formatting
  const dayNum = parseInt(day);
  const monthNum = parseInt(month);
  if (monthNum < 1 || monthNum > 12) return null;
  if (dayNum < 1 || dayNum > 31) return null;

  const resolvedYear = year || new Date().getFullYear().toString();
  const date = `${resolvedYear}-${month.padStart(2, '0')}-${day.padStart(2, '0')}`;
  const time = `${hour.padStart(2, '0')}:${minute}`;

  // Validate date (catches invalid day-month combos like Feb 30)
  const dateObj = new Date(date + 'T00:00:00Z');
  if (isNaN(dateObj.getTime()) || !dateObj.toISOString().startsWith(date)) return null;

  // Validate time
  const h = parseInt(hour);
  const m = parseInt(minute);
  if (h < 0 || h > 23 || m < 0 || m > 59) return null;

  return {
    name: name.trim(),
    date,
    time,
    description: description.trim(),
  };
}
