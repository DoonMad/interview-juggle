import assert from 'node:assert/strict';
import {mkdtempSync, readFileSync, rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {DatabaseSync} from 'node:sqlite';
import test from 'node:test';
import {DEMO_NOW, openStore} from '../core/store.mjs';

function fixture(t, options) {
  const store = openStore(options);
  t.after(() => store.close());
  return store;
}

test('the weekly queue shows 30 rounds, six grounded exceptions and the earlier round only in the brief', t => {
  const store = fixture(t);
  const {interviews, risks} = store.snapshot();
  assert.equal(interviews.length, 30);
  assert.equal(new Set(interviews.map(i => i.role)).size, 4);
  assert.equal(new Set(interviews.map(i => i.id)).size, 30);
  assert.deepEqual(risks.map(r => r.kind).sort(), [
    'clarify-feedback','complete-feedback','follow-up','offer-deadline','panel-conflict','repair-link'
  ]);
  for (const risk of risks) assert.ok(risk.evidence.every(e => e.source && e.detail));
  const brief = store.brief('rohit');
  assert.deepEqual(brief.interviews.map(i => i.panelists[0]), ['Neha Singh', 'Arjun Mehta']);
  assert.match(brief.evidence.map(e => e.detail).join(' '), /2\/5/);
  assert.match(brief.evidence.map(e => e.detail).join(' '), /good guy go ahead/);
  assert.deepEqual(brief.interviews[0].feedbackAssessment.map(a => a.rating), [2]);
  assert.equal(store.brief('ananya').interviews[0].feedbackAssessment[0].hasRecommendation, false);
});

test('reported leave and a relative-day request retain their original source context', t => {
  const store = fixture(t);
  const leave = store.brief('vikram').risks[0];
  assert.ok(leave.evidence.some(e => /Team chat/.test(e.source) && /Thursday/.test(e.detail)));
  assert.doesNotMatch(JSON.stringify(leave), /approved leave|leave register/i);
  const imran = store.brief('imran');
  assert.ok(imran.evidence.some(e => /Sir meeting link not working, kal kar sakte hain kya/.test(e.detail)));
  const proposal = store.propose({interviewId:'i-imran',kind:'repair-link'});
  assert.match(proposal.draft,/Thursday/);
  assert.match(proposal.draft,/10 Dec|Dec 10/);
  assert.match(proposal.draft,/once the panel is available/);
});

test('every risk identifies its recipient and a candidate-specific grounded question', t => {
  const store = fixture(t);
  const expected = {
    rohit:['Arjun Mehta',/concurrency.*if you assessed it/i],
    sneha:['Farhan Qureshi',/one observation.*next step/i],
    vikram:['Deepa Iyer',/cover.*panel.*if Arjun Mehta is unavailable/i],
    ananya:['Karan Malhotra',/which next step do you recommend and why/i],
    imran:['Imran Shaikh',/which times.*Thursday.*IST/i],
    pooja:['HR team',/next update before the Monday offer deadline/i]
  };
  for (const r of store.snapshot().risks) {
    const [owner, context] = expected[r.candidateId];
    assert.equal(r.owner,owner);
    assert.match(r.clarificationQuestion,/^[^?]+\?$/);
    assert.match(r.clarificationQuestion,context);
    assert.ok(r.clarificationQuestion.includes(store.brief(r.candidateId).candidate));
    assert.equal(store.propose({interviewId:r.interviewId,kind:r.kind}).recipient,r.owner);
    if (r.candidateId === 'imran') assert.doesNotMatch(r.clarificationQuestion,/SQL|feedback|leave|score|hire|panelist/i);
  }
});

test('vague and unassessed additions preserve the earlier low-score concern', t => {
  const store = fixture(t);
  const input = {interviewId:'i-rohit',panelist:'Arjun Mehta'};
  for (const text of ['Looks fine.', 'Concurrency was not assessed. Strong SQL. Recommend advancing.']) {
    store.feedback({...input,text});
    assert.equal(store.brief('rohit').risks[0].kind,'clarify-feedback');
  }
  store.feedback({...input,text:'Explained concurrency with a race condition example. Recommend advancing.'});
  const brief = store.brief('rohit');
  assert.equal(brief.risks.length,0);
  assert.match(brief.summary,/Neha Singh previously recorded/);
  assert.ok(brief.evidence.some(e => e.detail.includes('2/5')));
});

test('a vague addition cannot erase a missing recommendation', t => {
  const store = fixture(t);
  for (const text of ['Looks okay.', 'I cannot recommend advancing yet.']) {
    store.feedback({interviewId:'i-ananya',panelist:'Karan Malhotra',text});
    assert.equal(store.brief('ananya').risks[0].kind,'complete-feedback');
  }
});

test('an overdue reminder has one delivery across days, even while feedback remains missing', t => {
  let current = DEMO_NOW;
  const store = fixture(t,{now:() => current});
  const input = {interviewId:'i-sneha',kind:'follow-up'};
  const draft = store.propose(input);
  const approved = store.decide({actionId:draft.id,approve:true});
  current = '2026-12-10T09:00:00+05:30';
  assert.deepEqual(store.propose(input),approved);
  assert.equal(store.snapshot().actions.length,1);
  assert.ok(store.brief('sneha').risks.some(r => r.kind === 'follow-up'));
});

test('an exact approved draft survives retry and reopen with a single simulated delivery', t => {
  const dir = mkdtempSync(join(tmpdir(),'recruiter-core-'));
  const filename = join(dir,'recruiter.sqlite');
  const a = openStore({filename}), b = openStore({filename});
  const db = new DatabaseSync(filename);
  t.after(() => { db.close(); a.close(); b.close(); rmSync(dir, {recursive: true, force: true}); });
  const input = {interviewId: 'i-imran', kind: 'repair-link'};
  const action = a.propose(input);
  assert.deepEqual(action, b.propose(input));
  assert.equal(action.recipient, 'Imran Shaikh');
  assert.doesNotMatch(action.draft, /SQL|2\/5|leave|Deepa|rejected|confirmed the slot/i);
  assert.equal(db.prepare('SELECT COUNT(*) AS n FROM outbox').get().n, 0);
  const result = a.decide({actionId: action.id, approve: true, draft: 'overridden', recipient: 'other'});
  assert.equal(result.status,'approved');
  assert.deepEqual(result,b.decide({actionId: action.id, approve: true}));
  assert.deepEqual(result,b.propose(input));
  assert.throws(() => b.decide({actionId: action.id, approve: false}), {code:'already_decided'});
  const outbox = db.prepare('SELECT recipient,draft FROM outbox').all();
  assert.equal(outbox.length, 1);
  assert.equal(outbox[0].recipient, action.recipient);
  assert.equal(outbox[0].draft, action.draft);
  const reopened = openStore({filename});
  try { assert.deepEqual(reopened.snapshot().actions,[result]); } finally { reopened.close(); }
});

test('pending follow-up becomes stale when the missing panel note arrives', t => {
  const store = fixture(t);
  const input = {interviewId:'i-sneha',kind:'follow-up'};
  const draft = store.propose(input);
  const update = {interviewId:input.interviewId, panelist:'Farhan Qureshi', text:'Explained rendering trade-offs. Recommend advancing.'};
  assert.equal(store.feedback(update).feedback.length,1);
  assert.equal(store.feedback(update).feedback.length,1);
  assert.throws(() => store.decide({actionId:draft.id,approve:true}), {code:'stale_action'});
  assert.equal(store.snapshot().actions[0].status,'stale');
  assert.ok(!store.snapshot().risks.some(r => r.interviewId === input.interviewId));
  assert.throws(() => store.propose(input), {code:'risk_unavailable'});
});

test('rejection is bound to a single action and accepts idempotent retries', t => {
  const store = fixture(t);
  const a = store.propose({interviewId:'i-rohit',kind:'clarify-feedback'});
  const b = store.propose({interviewId:'i-ananya',kind:'complete-feedback'});
  const decision = store.decide({actionId:a.id,approve:false});
  assert.equal(decision.status,'rejected');
  assert.deepEqual(store.decide({actionId:a.id,approve:false}),decision);
  assert.throws(() => store.decide({actionId:a.id,approve:true}),{code:'already_decided'});
  assert.equal(store.snapshot().actions.find(it => it.id === b.id).status,'pending');
  assert.throws(() => store.decide({actionId:b.id,approve:'false'}),{code:'invalid_input'});
});

test('the scheduled start invalidates a proposal even without a new note', t => {
  let current = DEMO_NOW;
  const store = fixture(t,{now:() => current});
  const draft = store.propose({interviewId:'i-imran',kind:'repair-link'});
  current = '2026-12-09T17:01:00+05:30';
  assert.throws(() => store.decide({actionId:draft.id,approve:true}),{code:'stale_action'});
  assert.equal(store.snapshot().actions[0].status,'stale');
});

test('scheduled reviews respect rejection across days and a manual retry remains available', t => {
  let current = DEMO_NOW;
  const store = fixture(t,{now:() => current});
  const input = {interviewId:'i-rohit',kind:'clarify-feedback'};
  const scheduled = {...input,scheduled:true};
  const original = store.propose(scheduled);
  const rejected = store.decide({actionId:original.id,approve:false});
  assert.deepEqual(store.propose(scheduled),rejected);
  current = '2026-12-10T09:00:00+05:30';
  assert.deepEqual(store.propose(scheduled),rejected);
  assert.equal(store.snapshot().actions.length,1);
  const retry = store.propose(input);
  assert.notEqual(retry.id,rejected.id);
  assert.equal(retry.status,'pending');
  assert.deepEqual(store.propose(scheduled),retry);
});

test('new evidence reopens a rejected scheduled clarification', t => {
  const store = fixture(t);
  const input = {interviewId:'i-rohit',kind:'clarify-feedback',scheduled:true};
  const original = store.propose(input);
  store.decide({actionId:original.id,approve:false});
  store.feedback({interviewId:'i-rohit',panelist:'Arjun Mehta',text:'Explained SQL joins. Concurrency was not assessed.'});
  const updated = store.propose(input);
  assert.notEqual(updated.id,original.id);
  assert.equal(updated.status,'pending');
  assert.deepEqual(store.propose(input),updated);
});

test('feedback is attributed and limited to started interviews', t => {
  const store = fixture(t);
  const update = {interviewId:'i-ananya',panelist:'Karan Malhotra',text:'Recommend advancing based on SQL.'};
  assert.throws(() => store.feedback({...update,panelist:'Farhan Qureshi'}),{code:'invalid_panelist'});
  assert.throws(() => store.feedback({...update,text:' '}),{code:'invalid_input'});
  assert.throws(() => store.feedback({...update,interviewId:'i-imran',panelist:'Farhan Qureshi'}),{code:'interview_upcoming'});
  assert.equal(store.feedback(update).feedback.length,2);
  assert.equal(store.brief('ananya').risks.length,0);
  assert.throws(() => store.brief('absent'),{code:'candidate_not_found'});
});

test('calendar revisions are bound to an interview and preserve the freshest schedule', t => {
  const store = fixture(t);
  const input = {interviewId:'i-vikram',eventId:'calendar-vikram',status:'scheduled',
    startsAt:'2026-12-12T14:00:00+05:30',updatedAt:'2026-12-09T08:15:00+05:30'};
  const draft = store.propose({interviewId:'i-vikram',kind:'panel-conflict'});
  const rescheduled = store.syncCalendar(input);
  assert.equal(rescheduled.startsAt,'2026-12-12T08:30:00.000Z');
  assert.deepEqual(store.syncCalendar(input),rescheduled);
  assert.deepEqual(store.syncCalendar({...input,updatedAt:'2026-12-08T09:30:00Z',status:'cancelled'}),rescheduled);
  assert.throws(() => store.syncCalendar({...input,status:'cancelled'}),{code:'calendar_revision_conflict'});
  assert.throws(() => store.syncCalendar({...input,interviewId:'i-imran'}),{code:'calendar_event_conflict'});
  assert.throws(() => store.syncCalendar({...input,eventId:'another'}),{code:'calendar_event_conflict'});
  const brief = store.brief('vikram');
  assert.deepEqual(brief.risks,[]);
  assert.ok(brief.evidence.some(e => e.source.includes('calendar-vikram')));
  assert.throws(() => store.decide({actionId:draft.id,approve:true}),{code:'stale_action'});
  assert.throws(() => store.syncCalendar({...input,startsAt:'2026-02-30T15:00:00Z'}),{code:'invalid_timestamp'});
  assert.throws(() => store.syncCalendar({...input,updatedAt:'2026-12-09T12:00'}),{code:'invalid_timestamp'});
  assert.throws(() => store.syncCalendar({...input,status:'finished'}),{code:'invalid_status'});
});

test('cancelled rounds stay visible but cannot be nudged or accept late feedback', t => {
  const store = fixture(t);
  const request = {interviewId:'i-sneha',kind:'follow-up'};
  const a = store.propose(request);
  const calendar = {interviewId:request.interviewId,eventId:'calendar-sneha',status:'cancelled',
    startsAt:'2026-12-08T16:00:00+05:30',updatedAt:'2026-12-09T08:00:00+05:30'};
  store.syncCalendar(calendar);
  assert.equal(store.snapshot().interviews.find(i => i.id === request.interviewId).status,'cancelled');
  assert.equal(store.brief('sneha').risks.length,0);
  assert.throws(() => store.propose(request),{code:'risk_unavailable'});
  assert.throws(() => store.decide({actionId:a.id,approve:true}),{code:'stale_action'});
  assert.throws(() => store.feedback({interviewId:request.interviewId,panelist:'Farhan Qureshi',text:'Seen.'}),{code:'interview_cancelled'});
  store.syncCalendar({...calendar,status:'scheduled',updatedAt:'2026-12-09T09:00:00+05:30',startsAt:'2026-12-11T09:00:00+05:30'});
  assert.equal(store.brief('sneha').risks.length,0);
});

test('Imran’s imported invite prompts a new availability and link check for the recorded slot', t => {
  const store = fixture(t);
  const event = JSON.parse(readFileSync(new URL('../fixtures/imran-calendar.json',import.meta.url),'utf8'));
  const request = {interviewId:'i-imran',kind:'repair-link'};
  const first = store.propose(request);
  store.decide({actionId:first.id,approve:true});
  store.syncCalendar({interviewId:request.interviewId,eventId:event.id,startsAt:event.start.dateTime,status:'scheduled',updatedAt:event.updated});
  const updated = store.propose(request);
  assert.notEqual(updated.id,first.id);
  assert.equal(updated.status,'pending');
  assert.match(updated.draft,/10 Dec.*3:00 pm IST/i);
  assert.match(updated.draft,/does that time work.*can you open the meeting link/i);
  assert.doesNotMatch(updated.draft,/share a couple of times|link is working/i);
  const brief = store.brief('imran');
  assert.ok(brief.evidence.some(e => e.detail.includes('Sir meeting link not working')));
  assert.match(brief.risks[0].clarificationQuestion,/3:00 pm IST.*can you open/i);
  const delivered = store.decide({actionId:updated.id,approve:true});
  assert.deepEqual(store.propose(request),delivered);
});
