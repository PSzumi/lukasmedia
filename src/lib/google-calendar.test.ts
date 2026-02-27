import { describe, it, expect, vi, beforeEach } from 'vitest';

// Mock googleapis
const mockInsert = vi.fn();
const mockPatch = vi.fn();
const mockDelete = vi.fn();
const mockList = vi.fn();

vi.mock('googleapis', () => ({
  google: {
    auth: {
      GoogleAuth: vi.fn().mockImplementation(function(this: object) { return this; }),
    },
    calendar: vi.fn(() => ({
      events: {
        insert: mockInsert,
        patch: mockPatch,
        delete: mockDelete,
        list: mockList,
      },
    })),
  },
}));

const { createCalendarEvent, updateCalendarEvent, deleteCalendarEvent, listCalendarEvents } = await import('./google-calendar');

describe('createCalendarEvent', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('creates timed event with dateTime', async () => {
    mockInsert.mockResolvedValueOnce({ data: { id: 'event-1' } });

    const result = await createCalendarEvent({
      summary: 'Meeting',
      description: 'Test',
      startDate: '2026-03-15',
      endDate: '2026-03-15',
      startTime: '10:00',
      endTime: '11:00',
    });

    expect(result).toBe('event-1');
    expect(mockInsert).toHaveBeenCalledWith(expect.objectContaining({
      calendarId: 'test-calendar@group.calendar.google.com',
      requestBody: expect.objectContaining({
        summary: 'Meeting',
        start: { dateTime: '2026-03-15T10:00:00', timeZone: 'Europe/Warsaw' },
        end: { dateTime: '2026-03-15T11:00:00', timeZone: 'Europe/Warsaw' },
      }),
    }));
  });

  it('creates all-day event without time', async () => {
    mockInsert.mockResolvedValueOnce({ data: { id: 'event-2' } });

    await createCalendarEvent({
      summary: 'All day',
      startDate: '2026-03-15',
      endDate: '2026-03-16',
    });

    expect(mockInsert).toHaveBeenCalledWith(expect.objectContaining({
      requestBody: expect.objectContaining({
        start: { date: '2026-03-15' },
        end: { date: '2026-03-16' },
      }),
    }));
  });
});

describe('updateCalendarEvent', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('patches event with timed start/end', async () => {
    mockPatch.mockResolvedValueOnce({});

    await updateCalendarEvent('event-1', {
      startDate: '2026-04-01',
      endDate: '2026-04-01',
      startTime: '14:00',
      endTime: '15:00',
    });

    expect(mockPatch).toHaveBeenCalledWith(expect.objectContaining({
      eventId: 'event-1',
      requestBody: expect.objectContaining({
        start: { dateTime: '2026-04-01T14:00:00', timeZone: 'Europe/Warsaw' },
        end: { dateTime: '2026-04-01T15:00:00', timeZone: 'Europe/Warsaw' },
      }),
    }));
  });

  it('patches event with date-only (all-day)', async () => {
    mockPatch.mockResolvedValueOnce({});

    await updateCalendarEvent('event-1', {
      startDate: '2026-04-01',
      endDate: '2026-04-02',
    });

    expect(mockPatch).toHaveBeenCalledWith(expect.objectContaining({
      requestBody: expect.objectContaining({
        start: { date: '2026-04-01' },
        end: { date: '2026-04-02' },
      }),
    }));
  });

  it('patches summary only', async () => {
    mockPatch.mockResolvedValueOnce({});
    await updateCalendarEvent('event-1', { summary: 'Updated' });
    expect(mockPatch).toHaveBeenCalledWith(expect.objectContaining({
      requestBody: { summary: 'Updated' },
    }));
  });
});

describe('deleteCalendarEvent', () => {
  it('deletes event by ID', async () => {
    mockDelete.mockResolvedValueOnce({});
    await deleteCalendarEvent('event-1');
    expect(mockDelete).toHaveBeenCalledWith({
      calendarId: 'test-calendar@group.calendar.google.com',
      eventId: 'event-1',
    });
  });
});

describe('listCalendarEvents', () => {
  it('returns mapped events', async () => {
    mockList.mockResolvedValueOnce({
      data: {
        items: [
          { id: 'e1', summary: 'Test', start: { dateTime: '2026-03-15T10:00:00+01:00' }, end: { dateTime: '2026-03-15T11:00:00+01:00' } },
          { id: 'e2', summary: 'All day', start: { date: '2026-03-16' }, end: { date: '2026-03-17' } },
        ],
      },
    });

    const result = await listCalendarEvents('2026-03-15', '2026-03-17');
    expect(result).toHaveLength(2);
    expect(result[0]).toEqual({ id: 'e1', summary: 'Test', start: '2026-03-15T10:00:00+01:00', end: '2026-03-15T11:00:00+01:00' });
    expect(result[1]).toEqual({ id: 'e2', summary: 'All day', start: '2026-03-16', end: '2026-03-17' });
  });

  it('returns empty array when no items', async () => {
    mockList.mockResolvedValueOnce({ data: {} });
    const result = await listCalendarEvents('2026-03-15', '2026-03-17');
    expect(result).toEqual([]);
  });
});
