import {execFileSync} from 'node:child_process';
import {readFileSync} from 'node:fs';
import cases from './transfer-holdout.json' with {type:'json'};

// Compare wording alone. Both variants get the same vocabulary and answer
// scaffold because the original skill didn't prescribe machine-readable labels.
const port = Number(process.argv[2] ?? 8097);
if (!Number.isInteger(port) || port < 1024 || port > 65535) throw new Error('Invalid local port');
const path = 'agent/skills/review-panel-feedback/SKILL.md';
const versions = {
  original:execFileSync('git', ['show', 'b5ccf62:' + path], {encoding:'utf8'}),
  revised:readFileSync(path, 'utf8')
};
const scaffold = `You are a private panel reviewer. The skill is already loaded. Only the pasted notes are available. There are no tools. Answer in English, leaving evidence in its original language. Use only these lines, repeating Evidence per source in order.
Status | one of clarify_conflict, unassessed, unresolved_concern, needs_detail, needs_recommendation, usable
Evidence | panelist | round | date as supplied | exact note
Gap | one sentence or none
Owner | full name, Recruiter or none
Question | one question or none`;

for (const [version, skill] of Object.entries(versions)) {
  for (const {id, prompt} of cases) {
    const response = await fetch('http://127.0.0.1:' + port + '/v1/chat/completions', {
      method:'POST', redirect:'error', signal:AbortSignal.timeout(90000),
      headers:{'content-type':'application/json'},
      body:JSON.stringify({model:'qwen3-4b', temperature:0, seed:1213, max_tokens:512,
        messages:[{role:'system',content:skill.replaceAll('\r','').trim() + '\n\n' + scaffold},
          {role:'user',content:prompt}]})
    });
    if (!response.ok) throw new Error('Local model HTTP ' + response.status);
    const {choices} = await response.json();
    console.log(JSON.stringify({version, id, status:choices[0].finish_reason === 'stop' ? 'completed' : 'incomplete',
      reply:choices[0].message.content}));
  }
}
