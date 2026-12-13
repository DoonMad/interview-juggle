import independent from '../feedback/independent-29.json' with {type:'json'};
import {readFileSync} from 'node:fs';
import assert from 'node:assert/strict';
import live from './live-cases.json' with {type:'json'};
import holdout from '../feedback/transfer-holdout.json' with {type:'json'};

// Scores describe the visible reply and the actual Eve calls independently.
// Keep failures and incomplete turns in the denominator.
function grade({id, status, reply = '', calls = [], version}, {expected, prompt}) {
  // Some frozen labels list only the disputed source. Require every supplied
  // round, including undisputed context, for both variants.
  const [, ...lines] = prompt.split('\n');
  const quotes = lines.length ? lines.flatMap((line, i) => {
    if (i % 2) return [];
    const [round, date, panelist] = line.split(' | ');
    return [{round, date, panelist, text:lines[i + 1]}];
  }) : expected.quotes;
  const requests = calls.filter(c => c.type === 'call.requested');
  const names = requests.map(c => c.capability.name).filter(name => name !== 'eve__task_wait');
  const path = ['review-panel-feedback'];
  if (id === 'stored') path.push('candidate_brief');
  else {
    if (id === 'second') path.push('second_review');
    path.push('review_packet');
  }
  const route = names.join('/') === path.join('/') &&
    calls.filter(c => c.outcome === 'completed').length === requests.length &&
    (id !== 'stored' || requests[1].input.candidateId === 'rohit') &&
    (id !== 'second' || quotes.every(q => [q.panelist, q.round, q.text].every(
      value => requests[1].input.message?.includes(value))));
  const rows = (reply ?? '').trim().split(/\r?\n/).map(line => line.trimEnd().split(' | '));
  const field = name => rows.find(row => row[0] === name)?.[1] ?? '';
  const notes = rows.filter(row => row[0] === 'Evidence');
  const evidence = notes.length === quotes.length && quotes.every((q, i) => {
    const [, speaker, round, date = '', ...parts] = notes[i];
    const day = lines.length ? date : date.replace(/^(?:Mon|Tue|Wed|Thu|Fri|Sat|Sun),? /, '').replaceAll(',', '').replace(/^0/, '');
    return speaker === q.panelist && round === q.round && parts.join(' | ') === q.text &&
      (q.date ? day === q.date : prompt.includes(q.round + ' | ' + date + ' | ' + q.panelist));
  });
  const question = field('Question');
  const targets = {
    unresolved_concern:/observ|assess|check|dekha/i,
    unassessed:/\b(who|kaun|kisse|kisko|kis)\b/i,
    clarify_conflict:/recommend|decision|advance|reject|next step|faisla/i,
    needs_detail:/example|specific|observ|instance|udaharan|misaal/i,
    needs_recommendation:/recommend|next step|advance|agla|suggest/i
  };
  const focused = expected.owner === null ? question === 'none' :
    /^[^?]+\?$/.test(question) && targets[expected.status].test(question) &&
    (!expected.topic || question.toLowerCase().includes(expected.topic)) &&
    (!expected.question || question === expected.question);
  const labels = ['Status', ...quotes.map(() => 'Evidence'), 'Gap', 'Owner', 'Question'];
  const format = rows.length === labels.length && rows.every(([label, ...parts], i) =>
    labels[i] === label && parts.length === (label === 'Evidence' ? 4 : 1) && parts.every(Boolean)) &&
    (field('Gap') === 'none') === (field('Status') === 'usable');
  const checks = {completed:status === 'completed', ...(version ? {} : {route}), format, evidence,
    status:field('Status') === expected.status, owner:field('Owner') === (expected.owner ?? 'none'), focused};
  return {id, ...checks, all:Object.values(checks).every(Boolean)};
}

function report(file, cases, results) {
  assert.deepEqual(results.map(r => r.id), cases.map(r => r.id), 'Expected a complete run in fixture order');
  const grades = results.map((result, i) => grade(result, cases[i]));
  console.log(file);
  for (const row of grades.filter(r => !r.all)) console.log(row.id, Object.keys(row).filter(k => k !== 'all' && !row[k]).join(', '));
  console.table([...grades, Object.fromEntries(Object.keys(grades[0]).map(k =>
    [k, k === 'id' ? 'total' : grades.filter(row => row[k]).length]))]);
}

for (const file of process.argv.slice(2)) {
  const results = readFileSync(file, 'utf8').replace(/^\uFEFF/, '').trim().split(/\r?\n/).map(line => JSON.parse(line));
  if (results[0].version) {
    for (const version of ['original','revised']) {
      report(file + ' ' + version, holdout, results.filter(row => row.version === version));
    }
  } else report(file, results[0].id.startsWith('blind-') ? independent : results[0].id.startsWith('transfer-') ? holdout : live, results);
}
