import { NextRequest, NextResponse } from 'next/server';
import { listCalendarEvents, createCalendarEvent, deleteCalendarEvent } from '@/lib/google-calendar';

// GET: List calendar events
export async function GET(request: NextRequest) {
  try {
    const searchParams = request.nextUrl.searchParams;
    const timeMin = searchParams.get('time_min');
    const timeMax = searchParams.get('time_max');

    if (!timeMin || !timeMax) {
      return NextResponse.json(
        { error: 'time_min and time_max parameters are required' },
        { status: 400 }
      );
    }

    const events = await listCalendarEvents(timeMin, timeMax);
    return NextResponse.json(events);
  } catch (error) {
    console.error('Calendar list error:', error);
    return NextResponse.json({ error: 'Failed to list calendar events' }, { status: 500 });
  }
}

// POST: Create calendar event
export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const { summary, description, startDate, endDate, startTime, endTime } = body;

    if (!summary || !startDate || !endDate) {
      return NextResponse.json(
        { error: 'summary, startDate, and endDate are required' },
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
    return NextResponse.json({ error: 'Failed to create calendar event' }, { status: 500 });
  }
}

// DELETE: Delete calendar event
export async function DELETE(request: NextRequest) {
  try {
    const searchParams = request.nextUrl.searchParams;
    const eventId = searchParams.get('event_id');

    if (!eventId) {
      return NextResponse.json({ error: 'event_id parameter is required' }, { status: 400 });
    }

    await deleteCalendarEvent(eventId);
    return NextResponse.json({ status: 'deleted' });
  } catch (error) {
    console.error('Calendar delete error:', error);
    return NextResponse.json({ error: 'Failed to delete calendar event' }, { status: 500 });
  }
}
