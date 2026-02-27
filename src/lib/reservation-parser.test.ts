import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { parseReservationText } from './reservation-parser';

describe('parseReservationText', () => {
  beforeEach(() => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date('2026-03-15T12:00:00'));
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it('parses full format with year', () => {
    const result = parseReservationText('Kowalski 15.03.2026 10:00 sprzatanie biura');
    expect(result).toEqual({
      name: 'Kowalski',
      date: '2026-03-15',
      time: '10:00',
      description: 'sprzatanie biura',
    });
  });

  it('parses format without year (uses current year)', () => {
    const result = parseReservationText('Kowalski 15.03 10:00 sprzatanie biura');
    expect(result).toEqual({
      name: 'Kowalski',
      date: '2026-03-15',
      time: '10:00',
      description: 'sprzatanie biura',
    });
  });

  it('parses multi-word name', () => {
    const result = parseReservationText('Jan Kowalski 20.06 14:30 konsultacja');
    expect(result).toEqual({
      name: 'Jan Kowalski',
      date: '2026-06-20',
      time: '14:30',
      description: 'konsultacja',
    });
  });

  it('parses single digit day and month', () => {
    const result = parseReservationText('Nowak 5.3 9:00 wizyta');
    expect(result).toEqual({
      name: 'Nowak',
      date: '2026-03-05',
      time: '09:00',
      description: 'wizyta',
    });
  });

  it('parses multi-word description', () => {
    const result = parseReservationText('Nowak 10.04 11:00 mycie okien i podlog');
    expect(result).toEqual({
      name: 'Nowak',
      date: '2026-04-10',
      time: '11:00',
      description: 'mycie okien i podlog',
    });
  });

  it('returns null for invalid month > 12', () => {
    expect(parseReservationText('Kowalski 15.13 10:00 opis')).toBeNull();
  });

  it('returns null for invalid day > 31', () => {
    expect(parseReservationText('Kowalski 32.03 10:00 opis')).toBeNull();
  });

  it('returns null for Feb 30 (invalid date)', () => {
    expect(parseReservationText('Kowalski 30.02 10:00 opis')).toBeNull();
  });

  it('returns null for missing description', () => {
    expect(parseReservationText('Kowalski 15.03 10:00')).toBeNull();
  });

  it('returns null for empty string', () => {
    expect(parseReservationText('')).toBeNull();
  });

  it('returns null for random text', () => {
    expect(parseReservationText('jakis losowy tekst')).toBeNull();
  });
});
