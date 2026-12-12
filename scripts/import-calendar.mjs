import { readFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { openRecruiterStore } from '../core/store.mjs';

function checkIdentifiers(calendarId, eventId) {
  if ([calendarId,eventId].some(id => typeof id !== 'string' || !id || id.trim() !== id)) {
    throw new Error('Supply valid calendar and event identifiers without surrounding whitespace.');
  }
}

// Explicit pairing prevents two people with the same name from sharing an interview.
export function applyGoogleEvent(store, interviewId, calendarId, event) {
  checkIdentifiers(calendarId,event?.id);
  if (event?.kind !== 'calendar#event' || !event.id || !event.updated) {
    throw new Error('The event must include its Google event ID and updated timestamp.');
  }
  if (!['confirmed', 'cancelled'].includes(event.status)) {
    throw new Error('The calendar event is tentative or has an unknown status. Ask the recruiter to review it.');
  }
  const interview = store.snapshot().interviews.find(item => item.id === interviewId);
  if (!interview) throw new Error('Unknown current-week interview ID.');
  const start = event.status === 'cancelled' ? interview.startsAt : event.start?.dateTime;
  if (!start) throw new Error('A confirmed interview needs a time of day and timezone.');
  const eventId = createHash('sha256').update(JSON.stringify([calendarId, event.id])).digest('hex');
  return store.syncCalendar({ interviewId, eventId, startsAt: start, status: event.status === 'cancelled' ? 'cancelled' : 'scheduled', updatedAt: event.updated });
}

export async function fetchGoogleEvent(calendarId, eventId, token, request = fetch) {
  checkIdentifiers(calendarId,eventId);
  if (!token) throw new Error('Set GOOGLE_CALENDAR_ACCESS_TOKEN to an existing read-only access token for a test calendar.');
  const url = new URL('https://www.googleapis.com/calendar/v3/calendars/' + encodeURIComponent(calendarId) + '/events/' + encodeURIComponent(eventId));
  url.searchParams.set('fields', 'kind,id,status,updated,start(dateTime,timeZone)');
  const response = await request(url, { headers: { Authorization: 'Bearer ' + token }, redirect: 'error', signal: AbortSignal.timeout(10000) });
  if (!response.ok) throw new Error('Google Calendar returned HTTP ' + response.status + '. The local record was left untouched.');
  const event = await response.json();
  if (event.id !== eventId) throw new Error('Unexpected event identifier.');
  return event;
}

async function main() {
  const [mode, interviewId, calendarId, source, ...extra] = process.argv.slice(2);
  if (!['--file','--google'].includes(mode) || !interviewId || !calendarId || !source || extra.length) {
    throw new Error('Usage: node scripts/import-calendar.mjs --file INTERVIEW_ID CALENDAR_ID EVENT.json (or --google INTERVIEW_ID CALENDAR_ID EVENT_ID)');
  }
  const event = mode === '--file' ? JSON.parse(readFileSync(source, 'utf8')) : await fetchGoogleEvent(calendarId, source, process.env.GOOGLE_CALENDAR_ACCESS_TOKEN);
  const store = openRecruiterStore();
  try {
    const record = applyGoogleEvent(store, interviewId, calendarId, event);
    console.log(JSON.stringify({ interviewId: record.id, startsAt: record.startsAt, status: record.status }));
  } finally { store.close(); }
}

if (process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href) {
  main().catch(error => { console.error(error.message); process.exitCode = 1; });
}
