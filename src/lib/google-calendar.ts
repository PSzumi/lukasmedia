import { google } from 'googleapis';

const CALENDAR_ID = process.env.GOOGLE_CALENDAR_ID || '';

/** Retry with exponential backoff for transient Google API failures */
async function withRetry<T>(fn: () => Promise<T>, retries = 2): Promise<T> {
  for (let i = 0; i <= retries; i++) {
    try {
      return await fn();
    } catch (error: unknown) {
      const isLast = i === retries;
      const status = (error as { code?: number })?.code;
      const isRetryable = status === 429 || status === 500 || status === 503;
      if (isLast || !isRetryable) throw error;
      await new Promise(r => setTimeout(r, Math.pow(2, i) * 1000));
    }
  }
  throw new Error('Unreachable');
}

function getCalendarClient() {
  let serviceAccountKey: Record<string, unknown>;
  try {
    serviceAccountKey = JSON.parse(process.env.GOOGLE_SERVICE_ACCOUNT_KEY || '{}');
  } catch {
    throw new Error('Invalid GOOGLE_SERVICE_ACCOUNT_KEY JSON');
  }

  const auth = new google.auth.GoogleAuth({
    credentials: serviceAccountKey,
    scopes: ['https://www.googleapis.com/auth/calendar'],
  });

  return google.calendar({ version: 'v3', auth });
}

export interface CalendarEvent {
  summary: string;
  description?: string;
  startDate: string; // ISO date or datetime
  endDate: string;
  startTime?: string; // HH:MM format
  endTime?: string;
}

export async function createCalendarEvent(event: CalendarEvent): Promise<string> {
  const calendar = getCalendarClient();

  const hasTime = event.startTime && event.endTime;

  const eventBody = hasTime
    ? {
        summary: event.summary,
        description: event.description,
        start: {
          dateTime: `${event.startDate}T${event.startTime}:00`,
          timeZone: 'Europe/Warsaw',
        },
        end: {
          dateTime: `${event.endDate}T${event.endTime}:00`,
          timeZone: 'Europe/Warsaw',
        },
      }
    : {
        summary: event.summary,
        description: event.description,
        start: { date: event.startDate },
        end: { date: event.endDate },
      };

  const response = await withRetry(() => calendar.events.insert({
    calendarId: CALENDAR_ID,
    requestBody: eventBody,
  }));

  return response.data.id!;
}

export async function updateCalendarEvent(
  eventId: string,
  event: Partial<CalendarEvent>
): Promise<void> {
  const calendar = getCalendarClient();

  const updateBody: Record<string, unknown> = {};
  if (event.summary) updateBody.summary = event.summary;
  if (event.description) updateBody.description = event.description;

  if (event.startDate && event.startTime) {
    updateBody.start = {
      dateTime: `${event.startDate}T${event.startTime}:00`,
      timeZone: 'Europe/Warsaw',
    };
  } else if (event.startDate) {
    updateBody.start = { date: event.startDate };
  }

  if (event.endDate && event.endTime) {
    updateBody.end = {
      dateTime: `${event.endDate}T${event.endTime}:00`,
      timeZone: 'Europe/Warsaw',
    };
  } else if (event.endDate) {
    updateBody.end = { date: event.endDate };
  }

  await withRetry(() => calendar.events.patch({
    calendarId: CALENDAR_ID,
    eventId,
    requestBody: updateBody,
  }));
}

export async function deleteCalendarEvent(eventId: string): Promise<void> {
  const calendar = getCalendarClient();

  await withRetry(() => calendar.events.delete({
    calendarId: CALENDAR_ID,
    eventId,
  }));
}

export async function listCalendarEvents(
  timeMin: string,
  timeMax: string
): Promise<Array<{ id: string; summary: string; start: string; end: string }>> {
  const calendar = getCalendarClient();

  const response = await withRetry(() => calendar.events.list({
    calendarId: CALENDAR_ID,
    timeMin: new Date(timeMin).toISOString(),
    timeMax: new Date(timeMax).toISOString(),
    singleEvents: true,
    orderBy: 'startTime',
  }));

  return (response.data.items || []).map((item) => ({
    id: item.id!,
    summary: item.summary || '',
    start: item.start?.dateTime || item.start?.date || '',
    end: item.end?.dateTime || item.end?.date || '',
  }));
}
