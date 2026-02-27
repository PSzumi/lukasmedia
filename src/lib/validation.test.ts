import { describe, it, expect } from 'vitest';
import { isValidUUID, validateDate, validateAmount, validateTime } from './validation';

describe('isValidUUID', () => {
  it('accepts valid UUID v4', () => {
    expect(isValidUUID('550e8400-e29b-41d4-a716-446655440000')).toBe(true);
  });

  it('accepts uppercase UUID', () => {
    expect(isValidUUID('550E8400-E29B-41D4-A716-446655440000')).toBe(true);
  });

  it('rejects empty string', () => {
    expect(isValidUUID('')).toBe(false);
  });

  it('rejects too short string', () => {
    expect(isValidUUID('550e8400-e29b-41d4-a716')).toBe(false);
  });

  it('rejects string with invalid characters', () => {
    expect(isValidUUID('550e8400-e29b-41d4-a716-44665544000g')).toBe(false);
  });

  it('rejects string without hyphens', () => {
    expect(isValidUUID('550e8400e29b41d4a716446655440000')).toBe(false);
  });
});

describe('validateDate', () => {
  it('accepts valid date YYYY-MM-DD', () => {
    expect(validateDate('2024-01-15')).toBe(true);
  });

  it('accepts leap year date', () => {
    expect(validateDate('2024-02-29')).toBe(true);
  });

  it('rejects non-leap year Feb 29', () => {
    expect(validateDate('2023-02-29')).toBe(false);
  });

  it('rejects invalid month', () => {
    expect(validateDate('2024-13-01')).toBe(false);
  });

  it('rejects invalid day', () => {
    expect(validateDate('2024-04-31')).toBe(false);
  });

  it('rejects wrong format DD.MM.YYYY', () => {
    expect(validateDate('15.01.2024')).toBe(false);
  });

  it('rejects empty string', () => {
    expect(validateDate('')).toBe(false);
  });
});

describe('validateAmount', () => {
  it('accepts positive number', () => {
    expect(validateAmount(100)).toBe(true);
  });

  it('accepts positive string number', () => {
    expect(validateAmount('99.50')).toBe(true);
  });

  it('rejects zero', () => {
    expect(validateAmount(0)).toBe(false);
  });

  it('rejects negative number', () => {
    expect(validateAmount(-10)).toBe(false);
  });

  it('rejects non-numeric string', () => {
    expect(validateAmount('abc')).toBe(false);
  });
});

describe('validateTime', () => {
  it('accepts valid time 10:30', () => {
    expect(validateTime('10:30')).toBe(true);
  });

  it('accepts midnight 00:00', () => {
    expect(validateTime('00:00')).toBe(true);
  });

  it('accepts 23:59', () => {
    expect(validateTime('23:59')).toBe(true);
  });

  it('rejects 24:00', () => {
    expect(validateTime('24:00')).toBe(false);
  });

  it('rejects single digit hour', () => {
    expect(validateTime('9:30')).toBe(false);
  });

  it('rejects invalid minutes', () => {
    expect(validateTime('10:60')).toBe(false);
  });
});
