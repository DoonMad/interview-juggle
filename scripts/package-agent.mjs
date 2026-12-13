import {execFileSync} from 'node:child_process';
import {copyFileSync, mkdirSync, mkdtempSync, readFileSync, renameSync, rmSync, writeFileSync} from 'node:fs';
import {dirname, join} from 'node:path';
import {fileURLToPath} from 'node:url';

// The submission stays agent-only. Opt in to the dashboard and benchmark for pilot use.
const pilot = process.argv.includes('--pilot');
const project = fileURLToPath(new URL('../', import.meta.url));
const files = [
  'agent/tools/record_incoming.ts', 'tests/message-risks.test.mjs',
  'agent/tools/review_incoming.ts', 'core/incoming.mjs', 'tests/incoming.test.mjs',
  'package-lock.json', 'tsconfig.json',
  'agent/agent.ts', 'agent/instructions.md', 'agent/instructions/review.ts', 'agent/channels/eve.ts',
  'agent/lib/model.ts', 'agent/lib/store.ts', 'agent/schedules/morning-review.ts',
  'agent/skills/review-panel-feedback/SKILL.md',
  'agent/subagents/feedback_reviewer/agent.ts',
  'agent/subagents/feedback_reviewer/instructions.md',
  'agent/tools/candidate_brief.ts', 'agent/tools/dispatch_follow_up.ts',
  'agent/tools/morning_queue.ts', 'agent/tools/prepare_follow_up.ts',
  'agent/tools/record_panel_note.ts', 'agent/tools/second_review.ts',
  'agent/tools/review_packet.ts', 'core/packet.mjs',
  'agent/tools/create_interview.ts', 'agent/tools/change_interview.ts',
  'core/review-route.mjs', 'core/coach.mjs', 'tests/review-policy.test.mjs', 'core/assessment.mjs', 'core/fixtures.mjs', 'core/store.mjs',
  'evals/evals.config.ts', 'evals/offline.mjs', 'evals/rohit.eval.ts',
  'evals/fixtures/approval.fixture.ts', 'evals/fixtures/model.ts',
  'fixtures/imran-calendar.json', 'tests/core.test.mjs', 'tests/feedback.test.mjs',
  'tests/intake.test.mjs', 'tests/references.test.mjs',
];

if (pilot) files.push(
  'web/incoming.js', 'research/incoming/README.md', 'research/incoming/evaluate.mjs',
  ...['english','hinglish','final','review-english','review-hinglish'].map(file => 'research/incoming/' + file + '.json'),
  '.env.example','scripts/local.mjs','scripts/start-local-model.ps1','tests/local.test.mjs',
  'scripts/watch-calendar.mjs','tests/recruiter-tools.test.mjs',
  'web/voice.js','web/chat.mjs',
  'web/manager.mjs','web/print.js',
  'web/coach.js','web/insights.js','tests/coach.test.mjs','tests/insights.test.mjs',
  'research/scheduling/cases.json','research/scheduling/cases.test.mjs','research/scheduling/README.md',
  'web/assistant.js', 'tests/assistant.test.mjs',
  'web/app.js', 'web/index.html', 'web/styles.css', 'web/eve.mjs', 'web/server.mjs',
  'tests/web.test.mjs', 'tests/calendar.test.mjs', 'scripts/import-calendar.mjs',
  'research/feedback/cases.json', 'research/feedback/evaluate.test.mjs', 'research/feedback/rubric.md',
);

const dist = join(project, 'dist');
mkdirSync(dist, {recursive: true});
const stage = mkdtempSync(join(dist, 'stage-'));
const root = 'interview-juggle';
const bundle = join(stage, root);
const archive = pilot ? 'interview-juggle-pilot.zip' : 'interview-juggle-agent.zip';
try {
  for (const file of files) {
    const destination = join(bundle, file);
    mkdirSync(dirname(destination), {recursive: true});
    copyFileSync(join(project, file), destination);
  }
  copyFileSync(join(project, pilot ? 'PILOT.md' : 'SUBMISSION.md'), join(bundle, 'README.md'));
  const manifest = JSON.parse(readFileSync(join(project, 'package.json'), 'utf8'));
  if (!pilot) {
    delete manifest.scripts['start:local'];
    delete manifest.scripts['start:chatgpt'];
    delete manifest.scripts['stop:local'];
    delete manifest.scripts.demo;
    delete manifest.scripts['demo:ai'];
    delete manifest.scripts.pilot;
  }
  writeFileSync(join(bundle, 'package.json'), JSON.stringify(manifest, null, 2) + '\n');

  // Build a fresh archive so removed files cannot persist from an earlier run.
  if (process.platform === 'win32') {
    execFileSync('tar.exe', ['-a', '-cf', archive, root], {cwd: stage});
  } else {
    execFileSync('zip', ['-qr', archive, root], {cwd: stage});
  }
  renameSync(join(stage, archive), join(dist, archive));
  console.log(join(dist, archive));
} finally {
  rmSync(stage, {recursive: true, force: true});
}
