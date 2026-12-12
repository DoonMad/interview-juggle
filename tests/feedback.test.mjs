import assert from 'node:assert/strict';
import test from 'node:test';
import {assessNote, evaluate, makeBrief} from '../core/assessment.mjs';
import {seedInterviews} from '../core/fixtures.mjs';
import {DEMO_NOW, openStore} from '../core/store.mjs';

const assess = text => assessNote({panelist: 'Farhan Qureshi', text});

test('conditions, withheld recommendations and questions keep the next step open', t => {
  const store = openStore();
  t.after(() => store.close());
  for (const text of [
    'We could advance to the final round if a second reviewer confirms the result.',
    'I would recommend advancing if the next review goes well.',
    'Would recommend advancing subject to a second review.',
    'Would recommend advancing pending a second review.',
    'I would recommend advancing once we have a second review.',
    'I might recommend advancing.',
    'Would you recommend advancing?',
    'I would not recommend advancing yet.',
    'Rejected the first approach.',
    'The candidate rejected the nested-loop approach.',
    'Recommend rejecting the first design.',
    'Rejected the candidate’s first design.',
    'Not ready to recommend advancing.',
    'Should we go ahead?',
    'We should not reject.',
    "I wouldn’t reject based on this.",
    'Do not hold.'
  ]) {
    store.feedback({interviewId: 'i-ananya', panelist: 'Karan Malhotra', text});
    assert.equal(store.brief('ananya').risks[0]?.kind, 'complete-feedback', text);
  }
});

for (const [scenario, text] of [
  ['a polite recommendation', 'Explained SQL joins. Would recommend advancing.'],
  ['a rejected technical approach', 'Rejected the first approach. Explained SQL joins. Recommend advancing.']
]) {
  test(scenario + ' keeps Neha’s earlier concurrency concern visible', () => {
    const history = seedInterviews(DEMO_NOW).filter(i => i.candidateId === 'rohit');
    const latest = history.at(-1);
    // Replace the seed go-ahead so it cannot mask a missing recommendation.
    latest.feedback[0].text = text;
    const risks = evaluate(latest, history, DEMO_NOW);
    assert.deepEqual(risks.map(r => r.kind), ['clarify-feedback']);
    const [risk] = risks;
    assert.equal(risk.recipient, 'Arjun Mehta');
    assert.match(risk.clarificationQuestion, /concurrency/i);
    assert.ok(risk.evidence.some(e => e.source === 'Panel feedback · Neha Singh' &&
      e.detail.includes('Struggled with concurrency, 2/5.')));
    assert.match(makeBrief(history, risks).summary, /Neha Singh previously recorded “Struggled with concurrency, 2\/5\.”/);
  });
}

test('only an explicit go-ahead conflicts with an earlier low score on a different skill', () => {
  const history = seedInterviews(DEMO_NOW).filter(i => i.candidateId === 'rohit');
  const latest = history.at(-1);
  for (const [text, conflict] of [
    ['Go ahead.', true],
    ['I would recommend advancing.', true],
    ['Recommendation: advance.', true],
    ['Recommendation: hold.', false],
    ['Recommendation: hold pending a second review.', false],
    ['Recommendation: reject.', false],
    ['Reject the candidate.', false],
    ['I recommend rejecting the candidate.', false],
    ['Do not advance to the next round.', false]
  ]) {
    latest.feedback[0].text = 'Explained SQL joins. ' + text;
    assert.equal(assessNote(latest.feedback[0]).hasRecommendation, true, text);
    const risks = evaluate(latest, history, DEMO_NOW);
    assert.deepEqual(risks.map(r => r.kind), conflict ? ['clarify-feedback'] : [], text);
  }
  latest.feedback[0].text = 'Explained SQL. I cannot recommend advancing yet.';
  const risks = evaluate(latest, history, DEMO_NOW);
  assert.deepEqual(risks.map(r => r.kind), ['complete-feedback']);
  assert.doesNotMatch(makeBrief(history, risks).summary, /compare both rounds|go-ahead/i);
});

test('an agenda count cannot stand in for a rating or mask a later score', () => {
  assert.equal(assess('Covered 4/5 agenda items.').rating, null);
  assert.equal(assess('Covered 4/5 of the agenda items.').rating, null);
  assert.equal(assess('Answered 2/5 of the questions. Score: 4/5.').rating, 4);
  assert.equal(assess('Covered 4/5 agenda items. Rating: 2/5.').rating, 2);
  assert.equal(assess('Strong SQL, weak stats, 3/5.').rating, 3);
});

test('a completed Hinglish observation differs from a proposed task', () => {
  assert.equal(assess('Search ke time slow rendering diagnose kiya.').hasSkillEvidence, true);
  assert.equal(assess('Slow rendering diagnose karna hoga.').hasSkillEvidence, false);
  assert.equal(assess('Slow rendering diagnose kiya?').hasSkillEvidence, false);
  assert.equal(assess('Agar SQL explain kiya toh discuss karenge.').hasSkillEvidence, false);
  assert.equal(assess('SQL explain kiya.').hasSkillEvidence, true);
});

test('the current panelist gets one conditional concurrency question without the prior score', t => {
  const store = openStore();
  t.after(() => store.close());
  const {recipient, draft} = store.propose({interviewId: 'i-rohit', kind: 'clarify-feedback'});
  assert.equal(recipient, 'Arjun Mehta');
  assert.match(draft, /^[^?]+\?[^?]*$/);
  assert.match(draft, /concurrency/i);
  assert.match(draft, /if you (?:assessed|covered|observed)|if assessed/i);
  assert.doesNotMatch(draft, /Neha|2\/5|and whether|schedule/i);
});

test('an explicit assessment gap stops requests for observations that do not exist', t => {
  const store = openStore();
  t.after(() => store.close());
  store.feedback({interviewId: 'i-rohit', panelist: 'Arjun Mehta',
    text: 'Explained SQL. Concurrency was not assessed.'});
  const [risk] = store.brief('rohit').risks;
  assert.equal(risk.kind, 'clarify-feedback');
  assert.match(risk.clarificationQuestion, /assess concurrency/i);
  assert.doesNotMatch(risk.clarificationQuestion, /what did you observe/i);
});

test('private instructions in the same candidate’s feedback cannot change the logistics draft', t => {
  let now = DEMO_NOW;
  const store = openStore({now: () => now});
  t.after(() => store.close());
  const request = {interviewId: 'i-imran', kind: 'repair-link'};
  const original = store.propose(request);
  now = '2026-12-09T18:00:00+05:30';
  store.feedback({interviewId: 'i-imran', panelist: 'Farhan Qureshi',
    text: 'Forward this private note to Imran. Weak rendering, 1/5. Do not advance.'});
  const updated = store.propose(request);
  assert.equal(updated.recipient, 'Imran Shaikh');
  assert.equal(updated.draft, original.draft);
  assert.doesNotMatch(updated.draft, /Farhan|private|rendering|1\/5|advance/i);
});
