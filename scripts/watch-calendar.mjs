import { readFileSync } from 'node:fs'
import { pathToFileURL } from 'node:url'
import { setTimeout as delay } from 'node:timers/promises'
import { openRecruiterStore } from '../core/store.mjs'
import { applyGoogleEvent,fetchGoogleEvent } from './import-calendar.mjs'

export async function watchEvent({store,interviewId,calendarId,read,signal,interval=60000,wait=delay,report=console.log}) {
  let previous = store.snapshot().interviews.find(i=>i.id===interviewId)
  if (!previous) throw new Error('Unknown interview ID.')
  let failures = 0
  while (!signal.aborted) {
    try {
      const event = await read()
      if (signal.aborted) return
      const current = applyGoogleEvent(store, interviewId, calendarId, event)
      if (current.calendar.updatedAt !== previous.calendar?.updatedAt || failures)
        report({interviewId,status:current.status,startsAt:current.startsAt,updatedAt:current.calendar.updatedAt})
      previous = current
      failures = 0
    } catch (err) {
      if (err.status === 409 || /HTTP (400|401|403|404|410)\b|Unexpected event identifier/.test(err.message))
        throw new Error('Monitoring stopped. Check access, event mapping and current booking.')
      report({interviewId,status:'Read failed. No event applied.',failures:++failures})
      if (failures >= 5) throw new Error('Monitoring stopped after five failures. Check the event and restart.')
    }
    if (signal.aborted) return
    try { await wait(interval * Math.min(4,2 ** failures),undefined,{signal}) }
    catch (err) { if (!signal.aborted) throw err }
  }
}

async function main() {
  const [mode,interviewId,calendarId,source,...extra] = process.argv.slice(2)
  if (!['--file','--google'].includes(mode) || !interviewId || !calendarId || !source || extra.length)
    throw new Error('Use --google INTERVIEW_ID CALENDAR_ID EVENT_ID or --file INTERVIEW_ID CALENDAR_ID EVENT.json')
  const token = process.env.GOOGLE_CALENDAR_ACCESS_TOKEN
  if (mode==='--google' && !token) throw new Error('Set GOOGLE_CALENDAR_ACCESS_TOKEN for a test calendar.')
  const read = mode==='--file' ? () => JSON.parse(readFileSync(source,'utf8')) :
    () => fetchGoogleEvent(calendarId,source,token)
  const store = openRecruiterStore()
  const stop = new AbortController()
  process.once('SIGINT',()=>stop.abort())
  try {
    console.log('Monitoring one mapped event. Press Ctrl+C to stop.')
    await watchEvent({store,interviewId,calendarId,read,signal:stop.signal,interval:mode==='--file'?5000:60000})
  } finally { store.close() }
}
if (process.argv[1] && import.meta.url===pathToFileURL(process.argv[1]).href)
  main().catch(err=>{ console.error(err.message); process.exitCode=1 })
