// Small promises about the repo that are easy to forget. Part of `just lint`.
import { readFileSync, readdirSync, statSync } from 'node:fs';
const bad = [], read = f => readFileSync(f, 'utf8');

if (read('CLAUDE.md') !== read('AGENTS.md')) bad.push('CLAUDE.md and AGENTS.md differ: change both');

const listed = read('.github/workflows/ci.yml').match(/suite: \[(.+)\]/)[1].split(', ');
for (const f of readdirSync('test')) {
  const suite = f.replace(/\.py$/, '');
  if (f.endsWith('.py') && suite !== 'page' && !listed.includes(suite)) bad.push(`test/${f} never runs: add it to the list in ci.yml`);
}

// Raw data is for tests. Its owner may offer it as `forTests`, and only the test hook, window.proto, may pass it on.
for (const f of readdirSync('src', { recursive: true }).filter(name => name.endsWith('.js'))) {
  const uses = read('src/' + f).split('\n').some(line => line.includes('forTests') && !/^(window\.proto=|export const forTests\b)/.test(line));
  if (uses) bad.push(`src/${f} uses forTests: add a function to the file that owns the data instead`);
}

const version = JSON.parse(read('package.json')).version.replace(/\.0$/, '');
for (const [, v] of read('ios/App/App.xcodeproj/project.pbxproj').matchAll(/MARKETING_VERSION = (.*);/g)) if (v !== version) bad.push(`The app says version ${v}, package.json says ${version}`);

// What the player downloads. Raise a limit on purpose, not by accident.
const MB = 1024 * 1024, LIMIT = { assets: 12, vendor: 4, src: 1 };
const size = p => (statSync(p).isDirectory() ? readdirSync(p).reduce((n, f) => n + size(`${p}/${f}`), 0) : statSync(p).size);
for (const [dir, max] of Object.entries(LIMIT)) {
  const mb = size(dir) / MB;
  console.log(`${dir}: ${mb.toFixed(1)} of ${max} MB`);
  if (mb > max) bad.push(`${dir}/ is ${mb.toFixed(1)} MB, over ${max}`);
}
if (bad.length) { console.error(bad.join('\n')); process.exit(1); }
