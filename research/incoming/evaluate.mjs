import { readFileSync } from 'node:fs';
import assert from 'node:assert/strict';
import { extractIncoming } from '../../core/incoming.mjs';

const kinds = ['broken-link', 'reschedule', 'offer', 'withdrawal'];
const ids = new Set();
const counts = new Map();
const failures = [];
const ratio = (n,d) => d ? (100*n/d).toFixed(1)+'%' : 'n/a';
let exact = 0;
const final = process.argv.includes('--final');
const review = process.argv.includes('--review');
assert(!(review && final), 'Select one evaluation set at a time.');
const files = review ? ['review-english','review-hinglish'] : final ? ['final'] : ['english','hinglish'];
for (const file of files) {
  const rows = JSON.parse(readFileSync(new URL('./'+file+'.json', import.meta.url), 'utf8'));
  for (const {id,text,receivedAt = '2026-12-09T09:00:00+05:30',expected} of rows) {
    const language = final ? (id.startsWith('final-en-') ? 'english' : 'hinglish') : file.replace(/^review-/, '');
    assert(!ids.has(id), id);
    ids.add(id);
    for (const item of expected) {
      assert(kinds.includes(item.kind) && item.anchor && text.includes(item.anchor), id);
      assert(item.date === null || /^\d{4}-\d{2}-\d{2}$/.test(item.date), id);
    }
    const {signals} = extractIncoming({text, receivedAt});
    assert.equal(new Set(signals.map(s => s.kind)).size, signals.length, id);
    assert.equal(new Set(expected.map(s => s.kind)).size, expected.length, id);
    assert(signals.every(s => kinds.includes(s.kind) && s.quote && text.includes(s.quote)), id);
    const mistakes = [];
    for (const kind of kinds) {
      const gold = expected.find(s => s.kind === kind);
      const got = signals.find(s => s.kind === kind);
      if (!gold && !got) continue;
      for (const group of [language,kind,'overall']) {
        if (!counts.has(group)) counts.set(group, {tp:0,fp:0,fn:0,date:0,anchor:0});
        const c = counts.get(group);
        if (!gold) c.fp++;
        else if (!got) c.fn++;
        else {
          c.tp++;
          if (gold.date === got.date) c.date++;
          if (got.quote.includes(gold.anchor)) c.anchor++;
        }
      }
      if (!gold) mistakes.push('extra '+kind);
      else if (!got) mistakes.push('missed '+kind);
      else {
        if (got.date !== gold.date) mistakes.push(kind+' date '+got.date+' vs '+gold.date);
        if (!got.quote.includes(gold.anchor)) mistakes.push(kind+' evidence missing '+gold.anchor);
      }
    }
    if (mistakes.length) failures.push({id, mistakes});
    else exact++;
  }
}
for (const [group,c] of counts) console.log(group, JSON.stringify({...c,
  precision:ratio(c.tp,c.tp+c.fp),recall:ratio(c.tp,c.tp+c.fn)}));
console.log('Exact messages '+exact+'/'+ids.size+' (kinds, dates and anchors)');
for (const {id,mistakes} of failures) console.log(id,mistakes.join(', '));

if (failures.length && process.argv.includes('--check')) process.exitCode = 1;
