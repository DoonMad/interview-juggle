import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { openStore } from '../core/store.mjs';
import { applyGoogleEvent, fetchGoogleEvent } from '../scripts/import-calendar.mjs';

const event = JSON.parse(readFileSync(new URL('../fixtures/imran-calendar.json', import.meta.url)));
test('a changed external event invalidates the old draft and can be replayed', () => {
  const store = openStore();
  try {
    const draft = store.propose({interviewId:'i-imran',kind:'repair-link'});
    const apply = value => applyGoogleEvent(store, 'i-imran', 'test-calendar', value);
    const updated = apply(event);
    assert.equal(Date.parse(updated.startsAt), Date.parse(event.start.dateTime));
    assert.deepEqual(apply(event), updated);
    assert.throws(() => store.decide({actionId:draft.id,approve:true}), /changed|stale|review/i);
    assert.throws(() => apply({...event,status:'tentative'}), /tentative/);
    const cancelled = apply({...event,status:'cancelled',updated:'2026-12-10T10:00:00Z',start:undefined});
    assert.equal(cancelled.status,'cancelled');
    assert.ok(!store.snapshot().risks.some(r => r.interviewId === 'i-imran'));
  } finally { store.close(); }
});

test('malformed calendar identifiers cannot lock a manual round or initiate a lookup', async t => {
  const store = openStore({mode:'pilot',now:'2026-12-09T00:00Z'});
  t.after(() => store.close());
  const row = store.createInterview({candidateId:'trial',candidate:'Riya Rao',panelist:'Anil Nair',
    role:'Analyst',round:'Screen',startsAt:'2026-12-10T10:00Z'});
  for (const invalid of ['', '   ', ' padded ', {}, 7, null]) {
    for (const [calendarId,id] of [[invalid,event.id],['test',invalid]]) {
      assert.throws(() => applyGoogleEvent(store,row.id,calendarId,{...event,id}), /identifiers/);
      await assert.rejects(fetchGoogleEvent(calendarId,id,'stub',() => assert.fail('unexpected lookup')), /identifiers/);
    }
  }
  assert.deepEqual(store.snapshot().interviews,[row]);
  assert.equal(store.changeInterview({interviewId:row.id,expectedStart:row.startsAt,status:'cancelled'}).status,'cancelled');
});

test('read-only Google adapter validates provider status and the exact event ID', async () => {
  const stub = async (url, opts) => {
    assert.equal(url.origin, 'https://www.googleapis.com');
    assert.match(url.pathname, /calendars\/example%40local\/events\/demoeventimran$/);
    assert.equal(opts.redirect,'error');
    return Response.json(event);
  };
  assert.deepEqual(await fetchGoogleEvent('example@local', event.id, 'fixture-only', stub), event);
  await assert.rejects(fetchGoogleEvent('demo','wrong','fixture-only', async () => Response.json(event)), /identifier/);
  await assert.rejects(fetchGoogleEvent('demo','id','fixture-only', async () => new Response(null,{status:403})), /403/);
  await assert.rejects(fetchGoogleEvent('demo','id','', stub), /token/);
});
