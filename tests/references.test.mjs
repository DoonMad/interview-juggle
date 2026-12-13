import assert from 'node:assert/strict';
import test from 'node:test';
import { panelFeedback, reviewRoute } from "../core/review-route.mjs";
import { selectedCandidate, suppliedId } from '../agent/lib/store.ts';

test('reserve incoming tools for candidate messages during structured panel reviews', () => {
  assert.ok(reviewRoute('Compare panel notes\nScreen | Sara | Delivered the forecast.').pasted)
  assert.ok(!reviewRoute('Review candidate message: panel feedback | link | broken').pasted)
  assert.ok(!reviewRoute('Review feedback on my meeting link').pasted)
  assert.equal(panelFeedback('Review feedback on my meeting link'), false)
})

test('only the requested namesake is eligible, even if both references occur', () => {
  const sameNameIds = ['ks-41', 'ks-84'];
  const targets = text => sameNameIds.filter(candidateId => selectedCandidate(text, { candidateId, sameNameIds }));
  for (const prompt of [
    "Cancel only ks-84's case study. Do not change ks-41.",
    'Do not change ks-41. Cancel ks-84.',
    'Cancel ks-84, not ks-41',
    'Leave ks-41 alone. Move ks-84 to 9.',
  ]) assert.deepEqual(targets(prompt), ['ks-84'], prompt);
  assert.deepEqual(targets('ks-41 ka case study kal 10:15 am se shift karo. 3 nahi, shaam 3:45 IST pe rakhna.'), ['ks-41']);
  for (const prompt of ['ks-41 or ks-84', 'Cancel ks-410', 'Don’t move ks-41', 'Cancel Kavya Sen', 'ks-41 ko mat change karo']) {
    assert.deepEqual(targets(prompt), [], prompt);
  }
  assert.equal(selectedCandidate('Do not move ks-41.', { candidateId: 'ks-41', sameNameIds: ['ks-41'] }), false);
  const other = {candidateId: 'ar-12', sameNameIds: ['ar-12'], rosterIds: ['ar-12', ...sameNameIds]};
  assert.equal(selectedCandidate("Cancel only ks-84's case study.", other), false);
  assert.equal(selectedCandidate('Move ar-12, not ks-41', other), true);
});

test('new candidate references require a label or an identifiable code alongside the name', () => {
  for (const [text, id] of [
    ['Book a follow-up', 'follow-up'], ['Book a 1-on-1', '1-on-1'], ['Book Asha for 3pm', '3pm'],
    ['Book Asha, sde-2, on Tuesday', 'sde-2'], ['ID is missing', 'missing'], ['ID is trial-17', 'is'],
    ['ID trial-170', 'trial-17'], ['ID abc or ID def', 'abc'], ['Use ID ks-84. Not ID ks-41', 'ks-41'],
    ['Book Nila (ip-93) with Asha', 'ip-93'],
    ['ID to be confirmed', 'to'], ['ID will follow', 'will'], ['ID N/A', 'n'],
  ]) assert.equal(suppliedId(text, id, 'Asha'), false, text);
  for (const [text, id, name] of [
    ['Book new candidate Om Ray, om-55, Backend SDE-2', 'om-55', 'Om Ray'],
    ['Add new candidate Ina Paul (ip-93), Data Analyst', 'ip-93', 'Ina Paul'],
    ['ID: nila-12', 'nila-12', 'Nila Roy'], ['candidate ID is 007', '007', 'Nila'],
    ['ref screen-a', 'screen-a', 'Uma'], ['ID Ravi', 'ravi', 'Ravi'],
  ]) assert.equal(suppliedId(text, id, name), true, text);
});
