import { describe, it, expect } from 'vitest';
import {
  createContractSchema,
  patchContractSchema,
  createReservationSchema,
  patchReservationSchema,
  createSalespersonSchema,
  loginSchema,
  signContractSchema,
  dateString,
  timeString,
  formatZodError,
} from './schemas';

describe('dateString', () => {
  it('accepts valid dates', () => {
    expect(dateString.safeParse('2026-01-15').success).toBe(true);
    expect(dateString.safeParse('2026-12-31').success).toBe(true);
  });

  it('rejects invalid formats', () => {
    expect(dateString.safeParse('15-01-2026').success).toBe(false);
    expect(dateString.safeParse('2026/01/15').success).toBe(false);
    expect(dateString.safeParse('not-a-date').success).toBe(false);
  });

  it('rejects invalid dates', () => {
    expect(dateString.safeParse('2026-02-30').success).toBe(false);
    expect(dateString.safeParse('2026-13-01').success).toBe(false);
  });
});

describe('timeString', () => {
  it('accepts valid times', () => {
    expect(timeString.safeParse('00:00').success).toBe(true);
    expect(timeString.safeParse('23:59').success).toBe(true);
    expect(timeString.safeParse('10:30').success).toBe(true);
  });

  it('rejects invalid times', () => {
    expect(timeString.safeParse('25:00').success).toBe(false);
    expect(timeString.safeParse('10:60').success).toBe(false);
    expect(timeString.safeParse('1:30').success).toBe(false);
  });
});

describe('createContractSchema', () => {
  const validContract = {
    client_name: 'Jan Kowalski',
    event_name: 'Gala',
    date_start: '2026-01-01',
    date_end: '2026-06-30',
  };

  it('accepts valid contract', () => {
    expect(createContractSchema.safeParse(validContract).success).toBe(true);
  });

  it('accepts contract with product instead of event_name', () => {
    const { event_name, ...rest } = validContract;
    expect(createContractSchema.safeParse({ ...rest, product: 'Reklama' }).success).toBe(true);
  });

  it('rejects when both event_name and product missing', () => {
    const { event_name, ...rest } = validContract;
    expect(createContractSchema.safeParse(rest).success).toBe(false);
  });

  it('rejects when date_start > date_end', () => {
    expect(createContractSchema.safeParse({
      ...validContract,
      date_start: '2026-12-01',
      date_end: '2026-01-01',
    }).success).toBe(false);
  });

  it('rejects missing client_name', () => {
    const { client_name, ...rest } = validContract;
    expect(createContractSchema.safeParse(rest).success).toBe(false);
  });

  it('validates optional fields when present', () => {
    expect(createContractSchema.safeParse({
      ...validContract,
      amount: -5,
    }).success).toBe(false);
  });

  it('accepts string amount', () => {
    expect(createContractSchema.safeParse({
      ...validContract,
      amount: '1500',
    }).success).toBe(true);
  });

  it('validates items array', () => {
    expect(createContractSchema.safeParse({
      ...validContract,
      items: [{ name: '', category: 'A', type: 'Rental', quantity: 1, days: 1, unit_price: 100, total: 100 }],
    }).success).toBe(false); // empty name
  });
});

describe('patchContractSchema', () => {
  it('accepts partial updates', () => {
    expect(patchContractSchema.safeParse({ client_name: 'Updated' }).success).toBe(true);
  });

  it('accepts empty object', () => {
    expect(patchContractSchema.safeParse({}).success).toBe(true);
  });

  it('rejects unknown fields (strict mode)', () => {
    expect(patchContractSchema.safeParse({ unknown_field: 'x' }).success).toBe(false);
  });

  it('validates amount when present', () => {
    expect(patchContractSchema.safeParse({ amount: -1 }).success).toBe(false);
  });
});

describe('createReservationSchema', () => {
  it('accepts valid reservation', () => {
    expect(createReservationSchema.safeParse({
      client_name: 'Jan',
      date: '2026-03-15',
      time: '10:00',
    }).success).toBe(true);
  });

  it('rejects missing fields', () => {
    expect(createReservationSchema.safeParse({ client_name: 'Jan' }).success).toBe(false);
  });

  it('rejects invalid date', () => {
    expect(createReservationSchema.safeParse({
      client_name: 'Jan',
      date: 'bad-date',
      time: '10:00',
    }).success).toBe(false);
  });
});

describe('patchReservationSchema', () => {
  it('requires id', () => {
    expect(patchReservationSchema.safeParse({ date: '2026-01-01' }).success).toBe(false);
  });

  it('accepts valid UUID id', () => {
    expect(patchReservationSchema.safeParse({
      id: '550e8400-e29b-41d4-a716-446655440000',
      date: '2026-01-01',
    }).success).toBe(true);
  });
});

describe('loginSchema', () => {
  it('validates admin login', () => {
    expect(loginSchema.safeParse({ type: 'admin', password: 'test' }).success).toBe(true);
  });

  it('validates sales login', () => {
    expect(loginSchema.safeParse({ type: 'sales', phone: '48500111222' }).success).toBe(true);
  });

  it('rejects unknown type', () => {
    expect(loginSchema.safeParse({ type: 'unknown' }).success).toBe(false);
  });

  it('rejects admin without password', () => {
    expect(loginSchema.safeParse({ type: 'admin' }).success).toBe(false);
  });
});

describe('signContractSchema', () => {
  it('accepts valid signature', () => {
    expect(signContractSchema.safeParse({
      signature_image: 'data:image/png;base64,iVBORw0KGgo=',
    }).success).toBe(true);
  });

  it('rejects non-png signature', () => {
    expect(signContractSchema.safeParse({
      signature_image: 'data:image/jpeg;base64,/9j/',
    }).success).toBe(false);
  });

  it('rejects oversized signature', () => {
    expect(signContractSchema.safeParse({
      signature_image: 'data:image/png;base64,' + 'A'.repeat(1_500_000),
    }).success).toBe(false);
  });
});

describe('formatZodError', () => {
  it('joins multiple errors', () => {
    const result = createReservationSchema.safeParse({});
    expect(result.success).toBe(false);
    if (!result.success) {
      const formatted = formatZodError(result.error);
      expect(formatted).toContain(',');
    }
  });
});
