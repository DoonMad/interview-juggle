import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {DEMO_NOW, openStore} from '../../core/store.mjs';
import {bookingReceipt} from '../../agent/lib/store.ts';

const {now, roster, cases} = JSON.parse(readFileSync(new URL('./cases.json', import.meta.url), 'utf8'));

function checkReceipt(interview, action, localStart) {
  const receipt = bookingReceipt(interview, action);
  assert.equal(receipt.startsAt, localStart.replace('+05:30', '.000+05:30'));
  assert.ok(receipt.confirmation.startsWith(action));
  assert.ok(receipt.confirmation.includes(interview.candidate));
  assert.match(receipt.confirmation, /IST/);
}

test('each rehearsal has a unique ID and prompt and uses the demo clock', () => {
  assert.equal(now, DEMO_NOW);
  for (const key of ['id', 'prompt']) {
    assert.equal(new Set(cases.map(row => row[key])).size, cases.length);
  }
  assert.deepEqual(cases.filter(row => 'offerDue' in row.expected).map(row => row.id), ['explicit-offer']);
});

for (const {id, expected} of cases) {
  test(id, t => {
    const store = openStore({mode:'pilot', now});
    t.after(() => store.close());
    const before = roster.map(row => store.createInterview(row));
    const {action, candidateId, ...fields} = expected;
    const target = before.find(row => row.candidateId === candidateId);
    if (fields.startsAt) assert.match(fields.startsAt, /\+05:30$/);

    switch (action) {
      case 'clarify':
        assert.ok(['candidateId','startsAt'].includes(fields.missing));
        assert.match(fields.question, /^[^?]+\?$/);
        assert.equal(candidateId, undefined);
        if (id === 'ambiguous-name') {
          assert.equal(new Set(before.map(row => row.candidate)).size, 1);
          assert.equal(new Set(before.map(row => row.candidateId)).size, 2);
        }
        break;
      case 'read':
        assert.equal(target.startsAt, new Date(fields.startsAt).toISOString());
        break;
      case 'create': {
        assert.equal(target, undefined);
        const created = store.createInterview({candidateId, ...fields});
        assert.equal(created.startsAt, new Date(fields.startsAt).toISOString());
        assert.equal(created.offerDue, fields.offerDue);
        checkReceipt(created, 'Recorded', fields.startsAt);
        break;
      }
      case 'move':
      case 'cancel': {
        assert.equal(fields.expectedStart, target.startsAt);
        assert.equal(fields.expectedRevision, target.scheduleRevision);
        const changed = store.changeInterview({interviewId:target.id, ...fields});
        assert.equal(changed.startsAt, action === 'move' ? new Date(fields.startsAt).toISOString() : target.startsAt);
        assert.equal(changed.status, action === 'move' ? 'scheduled' : 'cancelled');
        assert.equal(changed.offerDue, undefined);
        checkReceipt(changed, action === 'move' ? 'Rescheduled' : 'Cancelled',
          fields.startsAt ?? roster.find(item => item.candidateId === candidateId).startsAt);
        break;
      }
      default: assert.fail('Unexpected rehearsal action');
    }
    const {interviews, actions} = store.snapshot();
    assert.equal(interviews.length, before.length + Number(action === 'create'));
    assert.deepEqual(actions, []);
    for (const original of before) {
      if (original === target && ['move','cancel'].includes(action)) continue;
      assert.deepEqual(interviews.find(row => row.id === original.id), original);
    }
  });
}

test('a shared panelist blocks overlapping rounds, but an unrelated simultaneous booking is valid', t => {
  const store = openStore({mode:'pilot', now});
  t.after(() => store.close());
  const [first] = roster.map(row => store.createInterview(row));
  const move = cases.find(row => row.id === 'hinglish-correction').expected;
  store.changeInterview({interviewId:first.id, expectedStart:move.expectedStart,
    expectedRevision:move.expectedRevision, startsAt:move.startsAt});
  const {action, ...booking} = cases.find(row => row.id === 'explicit-offer').expected;
  assert.equal(action, 'create');
  const before = store.snapshot();
  assert.throws(() => store.createInterview(booking), {code:'panelist_busy'});
  assert.deepEqual(store.snapshot(), before);
  assert.equal(store.createInterview({...booking, panelist:'Other panelist'}).offerDue, booking.offerDue);
});
