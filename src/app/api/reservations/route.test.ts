import { describe, it, expect, vi, beforeEach } from 'vitest';
import { NextRequest } from 'next/server';

// Chain mock with controllable single() and thenable
const singleResults: Array<{ data: unknown; error: unknown }> = [];
let queryResult: { data: unknown; error: unknown; count?: number } = { data: [], error: null, count: 0 };

const chain: Record<string, ReturnType<typeof vi.fn>> = {};
const methods = ['select', 'insert', 'update', 'eq', 'ilike', 'gte', 'lte', 'order', 'range'];
for (const m of methods) {
  chain[m] = vi.fn().mockImplementation(() => chain);
}
chain.single = vi.fn().mockImplementation(() => {
  return singleResults.shift() ?? Promise.resolve({ data: null, error: null });
});
chain.then = vi.fn().mockImplementation((resolve: (v: unknown) => unknown) => {
  return Promise.resolve(queryResult).then(resolve);
});

vi.mock('@/lib/supabase', () => ({
  supabase: { from: vi.fn(() => chain) },
}));

vi.mock('@/lib/validation', async (importOriginal) => importOriginal());

vi.mock('@/lib/google-calendar', () => ({
  createCalendarEvent: vi.fn().mockResolvedValue('cal-1'),
  updateCalendarEvent: vi.fn().mockResolvedValue(undefined),
  deleteCalendarEvent: vi.fn().mockResolvedValue(undefined),
}));

vi.mock('@/lib/auth', () => ({
  requireAuth: vi.fn().mockResolvedValue({ role: 'admin' }),
  requireAdmin: vi.fn().mockResolvedValue({ role: 'admin' }),
  isAuthError: vi.fn().mockReturnValue(false),
}));

const { createCalendarEvent, deleteCalendarEvent } = await import('@/lib/google-calendar') as any;
const { GET, POST, PATCH, DELETE } = await import('./route');

describe('GET /api/reservations', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    singleResults.length = 0;
  });

  it('returns active reservations with pagination', async () => {
    const reservations = [{ id: 'r-1', client_name: 'Jan' }];
    queryResult = { data: reservations, error: null, count: 1 };

    const request = new NextRequest('http://localhost/api/reservations');
    const response = await GET(request);
    expect(response.status).toBe(200);
    const body = await response.json();
    expect(body.data).toEqual(reservations);
    expect(body.total).toBe(1);
    expect(body.page).toBe(1);
    expect(body.limit).toBe(50);
  });

  it('filters by client_name', async () => {
    queryResult = { data: [], error: null, count: 0 };

    const request = new NextRequest('http://localhost/api/reservations?client_name=Kowalski');
    await GET(request);
    expect(chain.ilike).toHaveBeenCalledWith('client_name', '%Kowalski%');
  });

  it('filters by date range', async () => {
    queryResult = { data: [], error: null, count: 0 };

    const request = new NextRequest('http://localhost/api/reservations?date_from=2026-01-01&date_to=2026-01-31');
    await GET(request);
    expect(chain.gte).toHaveBeenCalledWith('date', '2026-01-01');
    expect(chain.lte).toHaveBeenCalledWith('date', '2026-01-31');
  });
});

describe('POST /api/reservations', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    singleResults.length = 0;
  });

  it('creates reservation with valid data', async () => {
    const reservation = { id: 'r-new', client_name: 'Jan', date: '2026-03-15', time: '10:00' };
    singleResults.push({ data: reservation, error: null });

    const request = new NextRequest('http://localhost', {
      method: 'POST',
      body: JSON.stringify({ client_name: 'Jan', date: '2026-03-15', time: '10:00', description: 'test' }),
    });

    const response = await POST(request);
    expect(response.status).toBe(201);
    expect(createCalendarEvent).toHaveBeenCalledWith(expect.objectContaining({
      summary: 'Rezerwacja: Jan',
      startTime: '10:00',
      endTime: '11:00',
    }));
  });

  it('returns 400 for missing required fields', async () => {
    const request = new NextRequest('http://localhost', {
      method: 'POST',
      body: JSON.stringify({ client_name: 'Jan' }),
    });

    const response = await POST(request);
    expect(response.status).toBe(400);
  });

  it('returns 400 for invalid date', async () => {
    const request = new NextRequest('http://localhost', {
      method: 'POST',
      body: JSON.stringify({ client_name: 'Jan', date: 'bad-date', time: '10:00' }),
    });

    const response = await POST(request);
    expect(response.status).toBe(400);
  });

  it('returns 400 for invalid time', async () => {
    const request = new NextRequest('http://localhost', {
      method: 'POST',
      body: JSON.stringify({ client_name: 'Jan', date: '2026-03-15', time: '25:00' }),
    });

    const response = await POST(request);
    expect(response.status).toBe(400);
  });
});

describe('PATCH /api/reservations', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    singleResults.length = 0;
  });

  it('updates reservation', async () => {
    singleResults.push({
      data: { id: '550e8400-e29b-41d4-a716-446655440000', calendar_event_id: 'cal-1', date: '2026-04-01', time: '14:00' },
      error: null,
    });

    const request = new NextRequest('http://localhost', {
      method: 'PATCH',
      body: JSON.stringify({ id: '550e8400-e29b-41d4-a716-446655440000', date: '2026-04-01', time: '14:00' }),
    });

    const response = await PATCH(request);
    expect(response.status).toBe(200);
  });

  it('returns 400 when id is missing', async () => {
    const request = new NextRequest('http://localhost', {
      method: 'PATCH',
      body: JSON.stringify({ date: '2026-04-01' }),
    });

    const response = await PATCH(request);
    expect(response.status).toBe(400);
  });

  it('returns 400 for invalid UUID id', async () => {
    const request = new NextRequest('http://localhost', {
      method: 'PATCH',
      body: JSON.stringify({ id: 'not-a-uuid', date: '2026-04-01' }),
    });

    const response = await PATCH(request);
    expect(response.status).toBe(400);
    const data = await response.json();
    expect(data.error).toContain('UUID');
  });
});

describe('DELETE /api/reservations', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    singleResults.length = 0;
  });

  it('cancels reservation and deletes calendar event', async () => {
    singleResults.push({ data: { calendar_event_id: 'cal-1' }, error: null });
    queryResult = { error: null, count: 0 };

    const request = new NextRequest('http://localhost/api/reservations?id=550e8400-e29b-41d4-a716-446655440000', { method: 'DELETE' });
    const response = await DELETE(request);

    expect(response.status).toBe(200);
    expect(deleteCalendarEvent).toHaveBeenCalledWith('cal-1');
  });

  it('returns 400 when id param is missing', async () => {
    const request = new NextRequest('http://localhost/api/reservations', { method: 'DELETE' });
    const response = await DELETE(request);
    expect(response.status).toBe(400);
  });

  it('returns 400 for invalid UUID id', async () => {
    const request = new NextRequest('http://localhost/api/reservations?id=not-a-uuid', { method: 'DELETE' });
    const response = await DELETE(request);
    expect(response.status).toBe(400);
    const data = await response.json();
    expect(data.error).toContain('ID rezerwacji');
  });
});
