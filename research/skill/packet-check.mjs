import {packetReview} from '../../core/packet.mjs';
import {readFileSync} from 'node:fs';

// No model calls. Keep failures visible even when a conservative handoff
// prevents the wrong panelist from receiving a question.
const sets = ['live-cases.json', '../feedback/transfer-holdout.json', '../feedback/independent-29.json'];
for (const file of sets) {
  const cases = JSON.parse(readFileSync(new URL(file, import.meta.url), 'utf8'));
  let passed = 0;
  let count = 0;
  for (const {id,prompt,expected} of cases) {
    if (id === 'stored') continue;
    count++;
    const answer = packetReview(prompt) ?? '';
    const lines = answer.split('\n');
    const get = key => lines.find(line => line.startsWith(key + ' | '))?.slice(key.length + 3) ?? '';
    const source = prompt.split('\n').slice(1);
    const evidence = lines.filter(line => line.startsWith('Evidence | '));
    const copied = source.length === evidence.length * 2 && evidence.every((row, index) => {
      const [round, date, author] = source[index * 2].split(' | ');
      return row === ['Evidence',author,round,date,source[index * 2 + 1]].join(' | ');
    });
    const question = get('Question');
    const checks = {
      copied,
      status:get('Status') === expected.status,
      owner:get('Owner') === (expected.owner ?? 'none'),
      question:expected.owner ? /^[^?]+\?$/.test(question) : question === 'none',
      topic:!expected.topic || question.toLowerCase().includes(expected.topic.toLowerCase())
    };
    const misses = Object.keys(checks).filter(key => !checks[key]);
    if (!misses.length) passed++;
    else {
      process.exitCode = 1;
      console.log(id, misses.join(', '), get('Status'), get('Owner'), question);
    }
  }
  console.log(file, passed + '/' + count);
}
