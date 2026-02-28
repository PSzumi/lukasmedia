import { NextRequest, NextResponse } from 'next/server';
import { supabase } from '@/lib/supabase';
import { isValidUUID } from '@/lib/validation';
import { createCalendarEvent, updateCalendarEvent, deleteCalendarEvent } from '@/lib/google-calendar';
import { calculateEndTime } from '@/lib/constants';
import { requireAuth, isAuthError } from '@/lib/auth';
import { createReservationSchema, patchReservationSchema, formatZodError } from '@/lib/schemas';
import { t } from '@/lib/i18n';

// GET: List reservations
export async function GET(request: NextRequest) {
  const auth = await requireAuth();
  if (isAuthError(auth)) return auth;
  const searchParams = request.nextUrl.searchParams;
  const client_name = searchParams.get('client_name');
  const date = searchParams.get('date');
  const date_from = searchParams.get('date_from');
  const date_to = searchParams.get('date_to');

  const page = Math.max(1, parseInt(searchParams.get('page') || '1'));
  const limit = Math.min(100, Math.max(1, parseInt(searchParams.get('limit') || '50')));
  const from = (page - 1) * limit;
  const to = from + limit - 1;

  let query = supabase
    .from('reservations')
    .select('*', { count: 'exact' })
    .eq('status', 'active')
    .order('date', { ascending: true })
    .order('time', { ascending: true })
    .range(from, to);

  if (client_name) query = query.ilike('client_name', `%${client_name}%`);
  if (date) query = query.eq('date', date);
  if (date_from) query = query.gte('date', date_from);
  if (date_to) query = query.lte('date', date_to);

  const { data, error, count } = await query;

  if (error) {
    console.error('Reservations error:', error);
    return NextResponse.json({ error: t['error.internal'] }, { status: 500 });
  }

  return NextResponse.json({ data, total: count ?? 0, page, limit });
}

// POST: Create reservation
export async function POST(request: NextRequest) {
  const auth = await requireAuth();
  if (isAuthError(auth)) return auth;

  try {
    const body = await request.json();

    const parsed = createReservationSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: formatZodError(parsed.error) }, { status: 400 });
    }

    const { client_name, date, time, description, salesperson_id } = parsed.data;

    // Create reservation in DB
    const { data: reservation, error } = await supabase
      .from('reservations')
      .insert({
        salesperson_id: salesperson_id || null,
        client_name,
        date,
        time,
        description: description || null,
        status: 'active',
      })
      .select()
      .single();

    if (error) {
      console.error('Reservations error:', error);
      return NextResponse.json({ error: t['error.internal'] }, { status: 500 });
    }

    // Create Google Calendar event
    try {
      const endTime = calculateEndTime(time);

      const eventId = await createCalendarEvent({
        summary: `Rezerwacja: ${client_name}`,
        description: description || undefined,
        startDate: date,
        endDate: date,
        startTime: time,
        endTime,
      });

      await supabase
        .from('reservations')
        .update({ calendar_event_id: eventId })
        .eq('id', reservation.id);

      reservation.calendar_event_id = eventId;
    } catch (calError) {
      console.error('Google Calendar error:', calError);
    }

    return NextResponse.json(reservation, { status: 201 });
  } catch (error) {
    console.error('Błąd tworzenia rezerwacji:', error);
    return NextResponse.json({ error: t['error.internal'] }, { status: 500 });
  }
}

// PATCH: Update reservation
export async function PATCH(request: NextRequest) {
  const auth = await requireAuth();
  if (isAuthError(auth)) return auth;

  try {
    const body = await request.json();

    const parsed = patchReservationSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: formatZodError(parsed.error) }, { status: 400 });
    }

    const { id, date, time, description } = parsed.data;

    const updates: Record<string, unknown> = { updated_at: new Date().toISOString() };
    if (date) updates.date = date;
    if (time) updates.time = time;
    if (description !== undefined) updates.description = description;

    const { data: reservation, error } = await supabase
      .from('reservations')
      .update(updates)
      .eq('id', id)
      .select()
      .single();

    if (error) {
      console.error('Reservations error:', error);
      return NextResponse.json({ error: t['error.internal'] }, { status: 500 });
    }

    // Update Google Calendar event
    if (reservation.calendar_event_id) {
      try {
        const calendarUpdate: Record<string, string> = {};
        if (date) {
          calendarUpdate.startDate = date;
          calendarUpdate.endDate = date;
        }
        if (time) {
          calendarUpdate.startTime = time;
          calendarUpdate.endTime = calculateEndTime(time);
        }
        await updateCalendarEvent(reservation.calendar_event_id, calendarUpdate);
      } catch (calError) {
        console.error('Google Calendar update error:', calError);
      }
    }

    return NextResponse.json(reservation);
  } catch (error) {
    console.error('Update reservation error:', error);
    return NextResponse.json({ error: t['error.internal'] }, { status: 500 });
  }
}

// DELETE: Cancel reservation
export async function DELETE(request: NextRequest) {
  const auth = await requireAuth();
  if (isAuthError(auth)) return auth;
  const searchParams = request.nextUrl.searchParams;
  const id = searchParams.get('id');

  if (!id) {
    return NextResponse.json({ error: t['error.reservations.idRequired'] }, { status: 400 });
  }

  if (!isValidUUID(id)) {
    return NextResponse.json({ error: t['error.reservations.invalidId'] }, { status: 400 });
  }

  const { data: reservation } = await supabase
    .from('reservations')
    .select('calendar_event_id')
    .eq('id', id)
    .single();

  const { error } = await supabase
    .from('reservations')
    .update({ status: 'cancelled', updated_at: new Date().toISOString() })
    .eq('id', id);

  if (error) {
    console.error('Reservations error:', error);
    return NextResponse.json({ error: t['error.internal'] }, { status: 500 });
  }

  // Delete Google Calendar event
  if (reservation?.calendar_event_id) {
    try {
      await deleteCalendarEvent(reservation.calendar_event_id);
    } catch (calError) {
      console.error('Google Calendar delete error:', calError);
    }
  }

  return NextResponse.json({ status: 'cancelled' });
}
