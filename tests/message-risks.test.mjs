import test from 'node:test'
import assert from 'node:assert/strict'
import {openStore} from '../core/store.mjs'

const setup = t => {
  const store = openStore()
  t.after(()=>store.close())
  return store
}
const input = {candidateId:'rohit',interviewId:'i-rohit',receivedAt:'2026-12-09T08:30+05:30',
  text:'My interview link is broken. Please reschedule to Friday. I have another offer. I must respond by Monday.'}
const open = store => store.snapshot().risks.filter(r=>r.interviewId===input.interviewId && r.messageVersion)

test('one message yields one safe candidate reply and one HR escalation with separate dates', t=>{
  const store = setup(t)
  assert.equal(store.recordIncoming(input).updated.length,3)
  const risks = open(store)
  assert.equal(risks.length,2)
  assert.match(risks[0].reason,/2026-12-11/)
  assert.match(risks[1].reason,/2026-12-14/)
  assert.equal(risks[1].owner,'HR team')
  assert.equal(store.brief('rohit').risks.filter(r=>r.messageVersion).length,2)
  assert.equal(store.snapshot().actions.length,0)
  const draft = store.propose(risks[0])
  assert.equal(draft.recipient,'Rohit Bansal')
  assert.doesNotMatch(draft.draft,/offer|Arjun|Neha|concurrency|2\/5|good guy/i)
  assert.deepEqual(store.recordIncoming(input).updated,[])
  assert.equal(store.propose(risks[0]).id,draft.id)
  store.recordIncoming({...input,text:'Please reschedule to Monday.',receivedAt:'2026-12-09T08:31+05:30'})
  assert.throws(()=>store.decide({actionId:draft.id,approve:true}),{code:'stale_action'})
  assert.throws(()=>store.resolveIncoming({...risks[0],version:risks[0].messageVersion}),{code:'stale_message'})
  const current = open(store)[0]
  assert.match(current.reason,/2026-12-14/)
  store.resolveIncoming({...current,version:current.messageVersion})
  assert.deepEqual(open(store).map(r=>r.kind),['offer-deadline'])
})

test('rejected inputs cannot corrupt the queue and older messages roll back atomically',t=>{
  const store = setup(t)
  const before = store.snapshot()
  assert.throws(()=>store.recordIncoming({...input,candidateId:'imran'}),{code:'wrong_round'})
  assert.throws(()=>store.recordIncoming({...input,receivedAt:'2026-12-10T09:00Z'}),{code:'future_receipt'})
  assert.deepEqual(store.recordIncoming({...input,text:'Please do not reschedule.'}).updated,[])
  assert.deepEqual(store.snapshot(),before)
  store.recordIncoming({...input,text:'I have another offer.'})
  const recorded = store.snapshot()
  assert.throws(()=>store.recordIncoming({...input,receivedAt:'2026-12-09T07:00+05:30'}),{code:'old_message'})
  assert.throws(()=>store.recordIncoming(input),{code:'same_time'})
  assert.deepEqual(store.snapshot(),recorded)
})

test('ambiguous dates and conflicting requests stay tentative, with no guessed date or cancellation',t=>{
  const store = setup(t)
  store.recordIncoming({...input,text:'Kal interview reschedule kar sakte hain? I withdraw my application.'})
  const [r] = open(store)
  assert.match(r.title,/Conflicting/)
  assert.match(r.reason,/unclear/)
  assert.doesNotMatch(store.propose(r).draft,/2026|confirmed|cancelled/i)
  assert.equal(store.snapshot().interviews.find(i=>i.id===input.interviewId).status,'completed')
})
