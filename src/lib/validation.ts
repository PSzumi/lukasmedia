const UUID_REGEX = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export function isValidUUID(value: string): boolean {
  return UUID_REGEX.test(value);
}

export function validateDate(value: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const date = new Date(value + 'T00:00:00Z');
  return !isNaN(date.getTime()) && date.toISOString().startsWith(value);
}

export function validateAmount(value: unknown): boolean {
  const num = typeof value === 'string' ? parseFloat(value) : value;
  return typeof num === 'number' && Number.isFinite(num) && num > 0;
}

export function validateTime(value: string): boolean {
  if (!/^\d{2}:\d{2}$/.test(value)) return false;
  const [h, m] = value.split(':').map(Number);
  return h >= 0 && h <= 23 && m >= 0 && m <= 59;
}

export function validateStringLength(value: unknown, maxLength: number): boolean {
  return typeof value !== 'string' || value.length <= maxLength;
}

export function validateItems(items: unknown): boolean {
  if (!Array.isArray(items) || items.length > 500) return false;
  return items.every(item =>
    typeof item === 'object' && item !== null &&
    typeof item.name === 'string' && item.name.length > 0 &&
    typeof item.category === 'string' &&
    (item.type === 'Rental' || item.type === 'Sale') &&
    typeof item.quantity === 'number' && item.quantity > 0 &&
    typeof item.days === 'number' && item.days > 0 &&
    typeof item.unit_price === 'number' && item.unit_price >= 0 &&
    typeof item.total === 'number' && item.total >= 0
  );
}
