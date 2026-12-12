import assert from 'node:assert/strict';
import {openStore} from '../core/store.mjs';

// Compare the tracker with an independent schedule in quarter-hour ticks.
// A fixed seed makes a failing sequence replayable without customer data.
const seed = Number(process.argv[2] ?? 120026);
assert.ok(Number.isSafeInteger(seed), 'Pass an integer seed.');
let state = seed;
function draw(n) {
  state = (Math.imul(1664525,state) + 1013904223) >>> 0;
  return state % n;
}
const store = openStore({mode:'pilot', now:'2026-12-10T00:00Z'});
const active = new Map();
const stats = {created:0, moved:0, cancelled:0, rejected:0, retried:0};
const slot = tick => new Date(Date.parse('2027-02-01T00:00Z') + tick * 900000).toISOString();

function overlaps(row, tick) {
  return [...active.values()].some(other => other.id !== row.id &&
    (other.panelist === row.panelist || other.candidate === row.candidate) &&
    Math.abs(other.tick - tick) < 4);
}

function checkRoster() {
  const {interviews, risks, actions} = store.snapshot();
  assert.deepEqual(risks, []);
  assert.deepEqual(actions, []);
  assert.equal(interviews.length, stats.created);
  const roster = interviews.filter(item => item.status !== 'cancelled');
  assert.equal(roster.length, active.size);
  for (const item of roster) {
    const row = active.get(item.id);
    assert.ok(row);
    assert.equal(item.startsAt, slot(row.tick));
    assert.equal(item.candidateId, 'trial-' + row.candidate);
    assert.deepEqual(item.panelists, ['Panelist ' + row.panelist]);
  }
}

try {
  for (let i = 0; i < 1200; i++) {
    const op = draw(100);
    const tick = draw(56);
    if (op < 58 || !active.size) {
      const row = {candidate:draw(40), panelist:draw(20), tick};
      const booking = {candidateId:'trial-' + row.candidate, candidate:'Person ' + row.candidate,
        role:'Analyst', panelist:'Panelist ' + row.panelist, round:'Round ' + i, startsAt:slot(tick)};
      if (overlaps(row,tick)) {
        assert.throws(() => store.createInterview(booking), {status:409});
        stats.rejected++;
      } else {
        const {id} = store.createInterview(booking);
        active.set(id, {...row,id,revision:0});
        stats.created++;
        assert.equal(store.createInterview(booking).id, id);
        stats.retried++;
      }
    } else {
      const row = [...active.values()][draw(active.size)];
      const patch = {interviewId:row.id, expectedStart:slot(row.tick), expectedRevision:row.revision};
      if (op >= 80) {
        store.changeInterview({...patch, status:'cancelled'});
        active.delete(row.id);
        stats.cancelled++;
      } else if (overlaps(row,tick)) {
        assert.throws(() => store.changeInterview({...patch, startsAt:slot(tick)}), {status:409});
        stats.rejected++;
      } else {
        store.changeInterview({...patch, startsAt:slot(tick)});
        if (row.tick !== tick) row.revision++;
        row.tick = tick;
        stats.moved++;
      }
    }
    if ((i + 1) % 50 === 0) checkRoster();
  }
  console.log({seed, active:active.size, ...stats});
} finally {
  store.close();
}
