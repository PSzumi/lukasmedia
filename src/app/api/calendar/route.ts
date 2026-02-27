import { NextRequest, NextResponse } from 'next/server';
import { listCalendarEvents, createCalendarEvent, deleteCalendarEvent } from '@/lib/google-calendar';
import { requireAuth, isAuthError } from '@/lib/auth';

// GET: List calendar events
export async function GET(request: NextRequest) {
  const auth = await requireAuth();
  if (isAuthError(auth)) return auth;

  try {
    const searchParams = request.nextUrl.searchParams;
    const timeMin = searchParams.get('time_min');
    const timeMax = searchParams.get('time_max');

    if (!timeMin || !timeMax) {
      return NextResponse.json(
        { error: 'Parametry time_min i time_max są wymagane' },
        { status: 400 }
      );
    }

    const events = await listCalendarEvents(timeMin, timeMax);
    return NextResponse.json(events);
  } catch (error) {
    console.error('Calendar list error:', error);
    return NextResponse.json({ error: 'Nie udało się pobrać wydarzeń kalendarza' }, { status: 500 });
  }
}

// POST: Create calendar event
export async function POST(request: NextRequest) {
  const authP = await requireAuth();
  if (isAuthError(authP)) return authP;

  try {
    const body = await request.json();
    const { summary, description, startDate, endDate, startTime, endTime } = body;

    if (!summary || !startDate || !endDate) {
      return NextResponse.json(
        { error: 'Wymagane pola: summary, startDate, endDate' },
        { status: 400 }
      );
    }

    const eventId = await createCalendarEvent({
      summary,
      description,
      startDate,
      endDate,
      startTime,
      endTime,
    });

    return NextResponse.json({ event_id: eventId }, { status: 201 });
  } catch (error) {
    console.error('Calendar create error:', error);
    return NextResponse.json({ error: 'Nie udało się utworzyć wydarzenia w kalendarzu' }, { status: 500 });
  }
}

// DELETE: Delete calendar event
export async function DELETE(request: NextRequest) {
  const authD = await requireAuth();
  if (isAuthError(authD)) return authD;

  try {
    const searchParams = request.nextUrl.searchParams;
    const eventId = searchParams.get('event_id');

    if (!eventId) {
      return NextResponse.json({ error: 'Parametr event_id jest wymagany' }, { status: 400 });
    }

    await deleteCalendarEvent(eventId);
    return NextResponse.json({ status: 'deleted' });
  } catch (error) {
    console.error('Calendar delete error:', error);
    return NextResponse.json({ error: 'Nie udało się usunąć wydarzenia z kalendarza' }, { status: 500 });
  }
}
