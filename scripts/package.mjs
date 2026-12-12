import { execFileSync } from 'node:child_process';
import { mkdirSync } from 'node:fs';
import { resolve } from 'node:path';

const git = (...args) => execFileSync('git', args, { encoding: 'utf8' }).trim();
const revision = git('rev-parse', '--short', 'HEAD');
const files = git('ls-tree', '-r', '--name-only', 'HEAD').split('\n');
const forbidden = /(^|\/)(node_modules|\.eve|\.output|\.local|\.vercel|dist|\.git)(\/|$)|(^|\/)\.env(?!\.example$)(\.|$)|\.(sqlite|pem|key|gguf)$/i;
const excluded = files.filter(name => forbidden.test(name));
if (excluded.length) throw new Error('Remove private or generated files from the release commit: ' + excluded.join(', '));
for (const file of ['README.md', 'agent/instructions.md', 'package.json', 'package-lock.json', 'web/server.mjs', 'core/store.mjs']) {
  if (!files.includes(file)) throw new Error('Commit the required file before packaging: ' + file);
}
mkdirSync('dist', { recursive: true });
const path = resolve('dist', 'interview-juggle-' + revision + '.zip');
git('archive', '--format=zip', '--prefix=interview-juggle/', '--output=' + path, 'HEAD');
console.log(path);
