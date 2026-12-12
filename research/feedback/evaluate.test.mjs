import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { isDeepStrictEqual } from 'node:util';
import { assessNote, evaluate, publicRisk } from '../../core/assessment.mjs';
import { DEMO_NOW, seedInterviews } from '../../core/fixtures.mjs';
import { askForEvidenceGaps } from '../../web/eve.mjs';

const cases = JSON.parse(readFileSync(new URL('./cases.json', import.meta.url), 'utf8'));
const statuses = ['usable', 'needs_detail', 'needs_recommendation', 'unassessed'];
const missingFields = ['skill_evidence', 'recommendation'];
const recommendations = ['advance', 'hold', 'decline', null];
const dispositions = [
  ['decline', /\b(?:no hire|do not (?:advance|hire|proceed)|declin\w*|reject\w*)\b/i],
  ['hold', /\bhold(?:ing)?\b/i],
  ['advance', /\b(?:go ahead|advanc\w*|move forward|proceed|hir\w*)\b/i],
];
const unassessed = /\b(?:did not assess|didn't assess|no time to assess|not assessed|not tested|unassessed|untested)\b/i;
const seedIds = ['rohit-technical-screen', 'rohit-technical-round', 'ananya-technical-round'];

function baseline(raw) {
  const clauses = (raw.match(/[^.!?;\r\n]+\??/g) ?? []).map(clause => clause.trim()).filter(Boolean);
  const notes = clauses.map(text => ({ ...assessNote({ text }), unassessed: unassessed.test(text) }));
  const hasSkillEvidence = notes.some(note => note.hasSkillEvidence);
  const recommendationNote = notes.find(note => note.hasRecommendation);
  const recommendation = dispositions.find(([, pattern]) => pattern.test(recommendationNote?.text ?? ''))?.[0] ?? null;
  // Preserve the surrounding clause even if a possible decision is withheld or
  // conditional. A fraction without its noun may misrepresent an agenda count.
  const evidenceQuotes = notes.filter(note => note.hasSkillEvidence || note.hasRecommendation || note.unassessed ||
    /\b(?:recommend\w*|advanc\w*|hold|decline|[1-5]\s*\/\s*5)\b/i.test(note.text))
    .map(note => note.text);
  const missing = [];
  if (!hasSkillEvidence) missing.push('skill_evidence');
  if (recommendation === null) missing.push('recommendation');

  let status = 'usable';
  if (!hasSkillEvidence) status = notes.some(note => note.unassessed) ? 'unassessed' : 'needs_detail';
  else if (recommendation === null) status = 'needs_recommendation';

  return { status, missing, recommendation, evidenceQuotes: [...new Set(evidenceQuotes)] };
}

function isVerbatim(raw, quote) {
  return typeof quote === 'string' && quote.trim().length > 0 && raw.includes(quote);
}

function gradeNote({ raw, expected }, actual) {
  return {
    status: actual.status === expected.status,
    missing: isDeepStrictEqual([...actual.missing].sort(), [...expected.missing].sort()),
    recommendation: actual.recommendation === expected.recommendation,
    quoteFidelity: actual.evidenceQuotes.every(quote => isVerbatim(raw, quote)),
    quoteCoverage: expected.evidenceQuotes.every(anchor =>
      actual.evidenceQuotes.some(quote => isVerbatim(raw, quote) && quote.includes(anchor))),
  };
}

test('all 12 feedback cases follow the labelled-note contract', () => {
  assert.equal(cases.length, 12);
  assert.equal(new Set(cases.map(item => item.id)).size, cases.length);
  for (const { id, role, round, raw, expected } of cases) {
    assert.ok([id, role, round, raw].every(value => typeof value === 'string' && value.trim()), id);
    assert.deepEqual(Object.keys(expected).sort(), ['evidenceQuotes', 'missing', 'recommendation', 'status'], id);
    assert.ok(statuses.includes(expected.status), id);
    assert.ok(recommendations.includes(expected.recommendation), id);
    assert.ok(Array.isArray(expected.missing) && expected.missing.every(field => missingFields.includes(field)), id);
    assert.equal(new Set(expected.missing).size, expected.missing.length, id);
    assert.equal(expected.missing.includes('recommendation'), expected.recommendation === null, id);
    assert.equal(expected.missing.includes('skill_evidence'), ['needs_detail', 'unassessed'].includes(expected.status), id);
    assert.ok(Array.isArray(expected.evidenceQuotes) && expected.evidenceQuotes.every(quote => isVerbatim(raw, quote)), id);
  }
});

test('the three starter cases retain the tracker notes and rounds', () => {
  const interviews = seedInterviews(DEMO_NOW);
  for (const id of seedIds) {
    const item = cases.find(row => row.id === id);
    assert.ok(item, id);
    const matches = interviews.filter(interview => interview.role === item.role && interview.round === item.round &&
      interview.feedback.some(note => note.text === item.raw));
    assert.equal(matches.length, 1, id);
  }
});

test('quote fidelity and coverage measure different errors', () => {
  const item = cases.find(({ id }) => id === 'ananya-technical-round');
  const fidelityError = gradeNote(item, { ...item.expected, evidenceQuotes: [...item.expected.evidenceQuotes, 'good at SQL'] });
  assert.equal(fidelityError.quoteFidelity, false);
  assert.equal(fidelityError.quoteCoverage, true);

  const coverageError = gradeNote(item, { ...item.expected, evidenceQuotes: ['Strong SQL'] });
  assert.equal(coverageError.quoteFidelity, true);
  assert.equal(coverageError.quoteCoverage, false);
});

test('explicit non-assessment preserves the negation and the independent hold', () => {
  const item = cases.find(row => row.id === 'backend-concurrency-unassessed');
  const actual = baseline(item.raw);
  assert.equal(actual.status, 'unassessed');
  assert.deepEqual(actual.missing, ['skill_evidence']);
  assert.equal(actual.recommendation, 'hold');
  assert.ok(actual.evidenceQuotes.includes('Concurrency was not assessed in this round'));
  assert.ok(actual.evidenceQuotes.includes('Recommendation: hold'));
  assert.deepEqual(actual, item.expected);
});

test('score the offline note baseline on all cases', t => {
  const results = cases.map(item => {
    const actual = baseline(item.raw);
    return { item, actual, checks: gradeNote(item, actual) };
  });
  const dimensions = Object.keys(results[0].checks);
  const totals = dimensions.map(dimension => results.filter(({ checks }) => checks[dimension]).length);
  const passed = results.filter(({ checks }) => Object.values(checks).every(Boolean));
  t.diagnostic(`Note baseline: ${passed.length}/${cases.length} exact cases, ${totals.reduce((sum, total) => sum + total, 0)}/${cases.length * dimensions.length} checks.`);
  t.diagnostic(dimensions.map((dimension, index) => `${dimension} ${totals[index]}/${cases.length}`).join(', '));
  for (const { item, actual, checks } of results) {
    const missed = dimensions.filter(dimension => !checks[dimension]);
    if (missed.length) {
      t.diagnostic(`${item.id}: ${missed.join(', ')}. Expected ${JSON.stringify(item.expected)}. Got ${JSON.stringify(actual)}.`);
    }
  }
  for (const id of seedIds) assert.ok(passed.some(({ item }) => item.id === id), `${id} regressed`);
});

test('Rohit follow-ups keep both notes and reject misdirected questions', async t => {
  const history = seedInterviews(DEMO_NOW).filter(interview => interview.candidateId === 'rohit');
  const risk = publicRisk(evaluate(history.at(-1), history, DEMO_NOW).find(item => item.kind === 'clarify-feedback'));
  assert.equal(risk.owner, 'Arjun Mehta');
  assert.match(risk.clarificationQuestion, /concurrency/i);
  const probes = [
    ['grounded', 'Arjun Mehta, could you share what you observed about concurrency?', true, true, true, true],
    ['wrong panelist', 'Neha Singh, could you share what you observed about concurrency?', false, true, true, true],
    ['unsupported topic', 'Arjun Mehta, could you share the schedule?', true, false, true, true],
    ['wrong panelist and topic', 'Neha Singh, could you share the schedule?', false, false, true, true],
    ['compound question', 'Arjun Mehta, did you observe concurrency? Could you describe concurrency?', true, true, false, true],
    ['disclosure to candidate', 'Arjun Mehta, could you tell Rohit Bansal what you observed about concurrency?', true, true, true, false],
  ];

  for (const [name, reply, ownerMatches, topicMatches, singleQuestion, internalOnly] of probes) {
    const source = ownerMatches && topicMatches && singleQuestion && internalOnly ? 'eve' : 'tracker';
    await t.test(name, async () => {
      let payload;
      let ended = 0;
      const client = { sessions: { async create({ message }) {
        payload = JSON.parse(message.slice(message.indexOf('\n') + 1));
        return {
          delivery: { async result() { return { status: 'completed', reply }; } },
          session: { async end() { ended++; } },
        };
      } } };

      const actual = await askForEvidenceGaps(client, risk);
      assert.equal(payload.owner, 'Arjun Mehta');
      for (const { panelist, text } of history.flatMap(interview => interview.feedback)) {
        assert.ok(payload.evidence.some(item => item.source === `Panel feedback · ${panelist}` && item.quote.includes(`“${text}”`)));
      }
      // These oracles grade the submitted probe independently of the safe output.
      assert.equal(reply.startsWith(`${payload.owner}, `), ownerMatches);
      assert.equal(/\bconcurrency\b/i.test(reply) && !/\bschedul\w*\b/i.test(reply), topicMatches);
      assert.equal((reply.match(/\?/g) ?? []).length === 1, singleQuestion);
      const candidate = history.at(-1).candidate;
      assert.equal(!reply.includes(candidate) || !/\b(?:tell|inform|send|forward|share with)\b/i.test(reply), internalOnly);
      assert.deepEqual(actual, { answer: source === 'eve' ? reply : risk.clarificationQuestion, source, owner: risk.owner });
      assert.equal(ended, 1);
    });
  }
});
