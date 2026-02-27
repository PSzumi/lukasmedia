import { describe, it, expect, vi, beforeEach } from 'vitest';
import { NextRequest } from 'next/server';

vi.mock('@/lib/google-calendar', () => ({
  listCalendarEvents: vi.fn(),
  createCalendarEvent: vi.fn(),
  deleteCalendarEvent: vi.fn(),
}));

vi.mock('@/lib/auth', () => ({
  requireAuth: vi.fn().mockResolvedValue({ role: 'admin' }),
  requireAdmin: vi.fn().mockResolvedValue({ role: 'admin' }),
  isAuthError: vi.fn().mockReturnValue(false),
}));

const { listCalendarEvents, createCalendarEvent, deleteCalendarEvent } = await import('@/lib/google-calendar') as any;
const { GET, POST, DELETE } = await import('./route');

describe('GET /api/calendar', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('returns events for valid time range', async () => {
    const events = [{ id: 'e1', summary: 'Test' }];
    listCalendarEvents.mockResolvedValueOnce(events);

    const request = new NextRequest('http://localhost/api/calendar?time_min=2026-03-01&time_max=2026-03-31');
    const response = await GET(request);

    expect(response.status).toBe(200);
    const data = await response.json();
    expect(data).toEqual(events);
  });

  it('returns 400 when time_min is missing', async () => {
    const request = new NextRequest('http://localhost/api/calendar?time_max=2026-03-31');
    const response = await GET(request);
    expect(response.status).toBe(400);
  });

  it('returns 400 when time_max is missing', async () => {
    const request = new NextRequest('http://localhost/api/calendar?time_min=2026-03-01');
    const response = await GET(request);
    expect(response.status).toBe(400);
  });

  it('returns 500 on calendar error', async () => {
    listCalendarEvents.mockRejectedValueOnce(new Error('API error'));

    const request = new NextRequest('http://localhost/api/calendar?time_min=2026-03-01&time_max=2026-03-31');
    const response = await GET(request);
    expect(response.status).toBe(500);
  });
});

describe('POST /api/calendar', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('creates event and returns 201', async () => {
    createCalendarEvent.mockResolvedValueOnce('new-event-id');

    const request = new NextRequest('http://localhost', {
      method: 'POST',
      body: JSON.stringify({ summary: 'Meeting', startDate: '2026-03-15', endDate: '2026-03-15' }),
    });

    const response = await POST(request);
    expect(response.status).toBe(201);
    const data = await response.json();
    expect(data.event_id).toBe('new-event-id');
  });

  it('returns 400 for missing required fields', async () => {
    const request = new NextRequest('http://localhost', {
      method: 'POST',
      body: JSON.stringify({ summary: 'Meeting' }),
    });

    const response = await POST(request);
    expect(response.status).toBe(400);
  });

  it('returns 500 on calendar error', async () => {
    createCalendarEvent.mockRejectedValueOnce(new Error('error'));

    const request = new NextRequest('http://localhost', {
      method: 'POST',
      body: JSON.stringify({ summary: 'X', startDate: '2026-03-15', endDate: '2026-03-15' }),
    });

    const response = await POST(request);
    expect(response.status).toBe(500);
  });
});

describe('DELETE /api/calendar', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('deletes event and returns success', async () => {
    deleteCalendarEvent.mockResolvedValueOnce(undefined);

    const request = new NextRequest('http://localhost/api/calendar?event_id=ev-1', { method: 'DELETE' });
    const response = await DELETE(request);

    expect(response.status).toBe(200);
    const data = await response.json();
    expect(data.status).toBe('deleted');
  });

  it('returns 400 when event_id is missing', async () => {
    const request = new NextRequest('http://localhost/api/calendar', { method: 'DELETE' });
    const response = await DELETE(request);
    expect(response.status).toBe(400);
  });

  it('returns 500 on calendar error', async () => {
    deleteCalendarEvent.mockRejectedValueOnce(new Error('error'));

    const request = new NextRequest('http://localhost/api/calendar?event_id=ev-1', { method: 'DELETE' });
    const response = await DELETE(request);
    expect(response.status).toBe(500);
  });
});
