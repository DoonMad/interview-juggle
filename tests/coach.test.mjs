import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import test from 'node:test';
import {coach} from '../core/coach.mjs';
import {renderCoach} from '../web/coach.js';

const fixtures = JSON.parse(readFileSync(new URL('../research/feedback/cases.json', import.meta.url), 'utf8'));
const panelist = 'Isha Roy';
const note = (text, role = 'Backend SDE-2', round = 'Technical screen') => ({text, role, round, panelist});

function check(input, status, anchors = []) {
  const result = coach(Object.freeze(input));
  assert.equal(result.status, status, input.text);
  if (status === 'usable' || status === 'unassessed') assert.equal(result.question, null);
  else assert.match(result.question, /^[^?]+\?$/, 'ask exactly one question');
  assert.ok(Array.isArray(result.evidenceQuotes));
  for (const quote of result.evidenceQuotes) {
    assert.ok(typeof quote === 'string' && quote.trim() && input.text.includes(quote), 'invented quote ' + quote);
  }
  for (const phrase of anchors) {
    assert.ok(result.evidenceQuotes.some(quote => quote.includes(phrase)), 'missing verbatim evidence ' + phrase);
  }
  return result;
}

test('the coach preserves exact evidence and flags partial coverage separately from note quality', () => {
  assert.equal(fixtures.length, 12);
  for (const {id, role, round, raw, expected} of fixtures) {
    // The benchmark scores evidence quality. The coach additionally flags remaining coverage.
    const status = id === 'data-analyst-partial-assessment' ? 'unassessed' : expected.status;
    check(note(raw, role, round), status, expected.evidenceQuotes);
  }
});

test('vague praise prompts one role-specific example without supplying a verdict', () => {
  const questions = new Set();
  for (const [role, topic] of [
    ['Backend SDE-2', /backend|service|code|system|concurrency|query|lock|race|trade.?off/i],
    ['Frontend SDE-1', /frontend|interface|UI\b|accessib|render|browser|state/i],
    ['Data Analyst', /data|analysis|SQL|join|query|assumption|statistic/i],
    ['Engineering Manager', /manager|team|coach|prioriti|incident|leadership/i]
  ]) {
    const {question} = check(note('good guy', role), 'needs_detail');
    assert.ok(question.includes(panelist));
    assert.match(question, topic);
    assert.doesNotMatch(question, /hire|reject|advance|good guy/i);
    questions.add(question);
  }
  assert.equal(questions.size, 4);
});

test('a score, praise and a future task cannot stand in for a direct observation', () => {
  for (const text of ['4/5. Go ahead.', 'Achha laga. Go ahead.', 'Please test concurrency in the next round.']) {
    check(note(text), 'needs_detail');
  }
});

test('English and Hinglish coverage gaps retain the negation and never request a fabricated observation', () => {
  for (const phrase of ['Did not assess concurrency', 'Concurrency assess nahi kiya']) {
    const {question} = check(note(phrase + '. Recommendation: hold.'), 'unassessed', [phrase, 'hold']);
    assert.equal(question, null);
  }
  check(note('SQL joins explain kiya. Recommend advancing.', 'Data Analyst'), 'usable',
    ['SQL joins explain kiya', 'Recommend advancing']);
});

test('a withheld, conditional or second-hand decision stays open even with a concrete observation', () => {
  const observed = 'Reproduced the race condition';
  for (const decision of ['I wouldn’t recommend advancing.', 'Recommend advancing if the review passes.', 'Neha said “go ahead”.']) {
    const {question} = check(note(observed + '. ' + decision), 'needs_recommendation', [observed]);
    assert.ok(question.includes(panelist));
    assert.match(question, /recommend|next step|decision/i);
  }
  check(note(observed + '. Do not advance.'), 'usable', [observed, 'Do not advance']);
});

test('opposing recommendations in either order require clarification and preserve both statements', () => {
  const advance = 'Recommend advancing';
  const decline = 'Do not advance';
  for (const pair of [[advance, decline], [decline, advance]]) {
    const {question} = check(note('Explained locking trade-offs. ' + pair.join('. ') + '.'), 'needs_recommendation', pair);
    assert.ok(question.includes(panelist));
    assert.match(question, /which|clarif|confirm|recommend/i);
  }
});

test('contradictory coverage asks about scope without losing either quote', () => {
  const claims = ['Strong concurrency', 'Concurrency was not assessed'];
  const {question} = check(note(claims.join('. ') + '. Recommendation: hold.'), 'needs_detail', claims);
  assert.match(question, /whether concurrency was assessed/i);
  check(note('Strong SQL. Concurrency was not assessed. Recommendation: hold.'), 'unassessed');
});

test('HR and blank notes elicit one example without creating evidence', () => {
  const {question, evidenceQuotes} = check(note('  ', 'Data Analyst', 'HR round'), 'needs_detail');
  assert.match(question, /workplace/);
  assert.deepEqual(evidenceQuotes, []);
  assert.deepEqual(check(note('Good guy.'), 'needs_detail').evidenceQuotes, []);
});

// Exercise the standalone renderer without a browser dependency or a live tracker.
function element() {
  let children = [];
  return {
    ownerDocument: {createElement: element},
    set innerHTML(_) { assert.fail('Panelist text must never be parsed as markup'); },
    set textContent(value) { children = [String(value)]; },
    get textContent() { return children.map(child => typeof child === 'string' ? child : child.textContent).join(''); },
    append(...items) { children.push(...items); },
    replaceChildren(...items) { children = [...items]; }
  };
}

test('the renderer shows literal source text and removes stale questions after the note changes', () => {
  const container = element();
  const input = note('Explained SQL joins for <b>orders</b>.', 'Data Analyst');
  const result = check(input, 'needs_recommendation', ['Explained SQL joins for <b>orders</b>']);
  renderCoach(container, input);
  assert.ok(container.textContent.includes(result.question));
  assert.ok(container.textContent.includes('<b>orders</b>'));
  const next = check(note('Explained locking. Recommendation: hold.'), 'usable', ['Explained locking']);
  renderCoach(container, next);
  assert.doesNotMatch(container.textContent, /orders|\?/);
  assert.ok(container.textContent.includes('Explained locking'));
});
