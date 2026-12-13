import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {openStore} from '../core/store.mjs'
import {watchEvent} from '../scripts/watch-calendar.mjs'
import {conversations,supportedEvidence} from '../web/chat.mjs'

test('quoted evidence and ratings must belong to one identified source',()=>{
  const rounds = [{round:'Screen',feedback:[{panelist:'Nina',text:'Reconciled invoices, 2/5.'}]},
    {round:'Final',feedback:[{panelist:'Adi',text:'Good.'}]}]
  assert.ok(supportedEvidence('Nina (Screen) said “Reconciled invoices” and gave 2/5.',rounds))
  for (const reply of ['Unknown said “Good.”','Nina (Final) gave 2/5.', 'Nina gave 5/5.',
    'Adi and Nina said “Good.”', '2/5.', 'Adi said “Good work.”'])
    assert.equal(supportedEvidence(reply,rounds),false,reply)
})

const event = JSON.parse(readFileSync(new URL('../fixtures/imran-calendar.json',import.meta.url)))
test('watch processes real fixture revisions in sequence, backs off, deduplicates and stops',async t=>{
  const store=openStore()
  t.after(()=>store.close())
  const controller=new AbortController()
  const delays=[], reports=[]
  const events=[event,null,event,{...event,updated:'2026-12-09T10:00:00+05:30',status:'cancelled'},event]
  await watchEvent({store,interviewId:'i-imran',calendarId:'demo',signal:controller.signal,
    read:async()=>{const e=events.shift(); if(!e)throw new Error('temporary');return e},
    report:r=>reports.push(r),wait:async ms=>{delays.push(ms);if (!events.length) controller.abort()}})
  assert.deepEqual(delays,[60000,120000,60000,60000,60000])
  assert.equal(reports.at(-1).status,'cancelled')
  assert.equal(store.brief('imran').interviews[0].status,'cancelled')
  assert.equal(store.snapshot().actions.length,0)
})
test('calendar authorization failure stops without exposing credentials or changing state',async t=>{
  const store=openStore()
  t.after(()=>store.close())
  const before=store.snapshot()
  await assert.rejects(watchEvent({store,interviewId:'i-imran',calendarId:'demo',signal:new AbortController().signal,
    read:async()=>{throw new Error('HTTP 401 fake-token')}}), {message:'Monitoring stopped. Check access, event mapping and current booking.'})
  assert.deepEqual(store.snapshot(),before)
})
test('chat keeps follow-ups together, excludes recruiter notes and invalidates changed records',async t=>{
  const store=openStore()
  const calls=[]
  let ended=0
  const delivery={result:async()=>({status:'completed',reply:'Check the evidence.'})}
  const session={send:async text=>{calls.push(text);return delivery},end:async()=>{ended++}}
  const chat=conversations({sessions:{create:async({message})=>{calls.push(message);return {session,delivery}}}},store)
  t.after(()=>{chat.shutdown();store.close()})
  store.addRecruiterNote({interviewId:'i-rohit',text:'hidden recruiter note'})
  const first=await chat.ask({candidateId:'rohit',message:'Compare the rounds'})
  assert.match(calls[0],/concurrency/)
  assert.equal(first.sources[0].round,'Technical round')
  assert.equal(first.sources[0].owner,'Arjun Mehta')
  assert.match(first.sources[0].question,/concurrency/)
  assert.match(calls[0],/exactQuestion/)
  assert.doesNotMatch(calls[0],/hidden recruiter note|Imran Shaikh/)
  const next={candidateId:'rohit',message:'Who can clarify?',threadId:first.threadId}
  await assert.rejects(chat.ask({...next,candidateId:'imran'}),{status:409})
  assert.equal((await chat.ask(next)).threadId,first.threadId)
  assert.equal(calls[1],next.message)
  for (const reply of ['Arjun Mehta rated this 2/5.', 'Neha said “Excellent result”.',
    'The technical round scored 2/5.', 'Arjun said “Struggled with concurrency, 2/5.”']) {
    delivery.result = async()=>({status:'completed',reply})
    const safe = await chat.ask(next)
    assert.equal(safe.source,'tracker',reply)
    assert.match(safe.answer,/Neha Singh/)
  }
  delivery.result = async()=>({status:'completed',reply:'{"name":"tool","arguments":{}}'})
  const fallback = await chat.ask(next)
  assert.equal(fallback.source,'tracker')
  assert.match(fallback.answer,/Neha Singh/)
  assert.doesNotMatch(fallback.answer,/arguments/)
  store.feedback({interviewId:'i-rohit',panelist:'Arjun Mehta',text:'Explained concurrency.'})
  await assert.rejects(chat.ask(next),{status:409})
  assert.equal(ended,1)
  assert.equal(store.snapshot().actions.length,0)
})
