import {execFileSync} from 'node:child_process';
import {copyFileSync, mkdirSync, mkdtempSync, readFileSync, renameSync, rmSync, writeFileSync} from 'node:fs';
import {dirname, join} from 'node:path';
import {fileURLToPath} from 'node:url';

// Stage only the agent's runtime and its offline checks, including uncommitted source.
const project = fileURLToPath(new URL('../', import.meta.url));
const files = [
  'package-lock.json', 'tsconfig.json',
  'agent/agent.ts', 'agent/instructions.md', 'agent/channels/eve.ts',
  'agent/lib/model.ts', 'agent/lib/store.ts', 'agent/schedules/morning-review.ts',
  'agent/skills/review-panel-feedback/SKILL.md',
  'agent/subagents/feedback_reviewer/agent.ts',
  'agent/subagents/feedback_reviewer/instructions.md',
  'agent/tools/candidate_brief.ts', 'agent/tools/dispatch_follow_up.ts',
  'agent/tools/morning_queue.ts', 'agent/tools/prepare_follow_up.ts',
  'agent/tools/record_panel_note.ts',
  'core/assessment.mjs', 'core/fixtures.mjs', 'core/store.mjs',
  'evals/evals.config.ts', 'evals/offline.mjs', 'evals/rohit.eval.ts',
  'evals/fixtures/approval.fixture.ts', 'evals/fixtures/model.ts',
  'fixtures/imran-calendar.json', 'tests/core.test.mjs', 'tests/feedback.test.mjs',
];

const dist = join(project, 'dist');
mkdirSync(dist, {recursive: true});
const stage = mkdtempSync(join(dist, 'stage-'));
const root = 'interview-juggle';
const bundle = join(stage, root);
const archive = 'interview-juggle-agent.zip';
try {
  for (const file of files) {
    const destination = join(bundle, file);
    mkdirSync(dirname(destination), {recursive: true});
    copyFileSync(join(project, file), destination);
  }
  copyFileSync(join(project, 'SUBMISSION.md'), join(bundle, 'README.md'));
  const manifest = JSON.parse(readFileSync(join(project, 'package.json'), 'utf8'));
  delete manifest.scripts.demo;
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
