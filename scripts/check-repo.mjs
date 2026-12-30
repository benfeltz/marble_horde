// Small promises about the repo that are easy to forget. Part of `just lint`.
import { readFileSync, readdirSync, statSync } from 'node:fs';
import { dirname, join } from 'node:path';
const bad = [], read = f => readFileSync(f, 'utf8');

if (read('CLAUDE.md') !== read('AGENTS.md')) bad.push('CLAUDE.md and AGENTS.md differ: change both');

const listed = read('.github/workflows/ci.yml').match(/suite: \[(.+)\]/)[1].split(', ');
for (const f of readdirSync('test')) {
  const suite = f.replace(/\.py$/, '');
  if (f.endsWith('.py') && suite !== 'page' && !listed.includes(suite)) bad.push(`test/${f} never runs: add it to the list in ci.yml`);
}

// Raw data is for tests. Its owner may offer it as `forTests`, and only the test hook, src/test-hook.js, may pass it on.
for (const f of readdirSync('src', { recursive: true }).filter(name => name.endsWith('.js') && name !== 'test-hook.js')) {
  const uses = read('src/' + f).split('\n').some(line => line.includes('forTests') && !/^export const forTests\b/.test(line));
  if (uses) bad.push(`src/${f} uses forTests: add a function to the file that owns the data instead`);
}

// Files that import each other in a circle load in an order nobody chose, and can't be understood or tested one at a time.
const sources = readdirSync('src', { recursive: true }).filter(name => name.endsWith('.js'));
const imports = Object.fromEntries(sources.map(f => [f, [...read('src/' + f).matchAll(/^(?:import|export)\b(?:[^'"]*?\bfrom)?\s*['"](\.[^'"]+)['"]/gm)].map(([, to]) => join(dirname(f), to))]));
const settled = new Set();
function follow(f, path) {
  if (path.includes(f)) return void bad.push('These import each other: ' + [...path.slice(path.indexOf(f)), f].join(' -> '));
  if (settled.has(f)) return;
  for (const to of imports[f] ?? []) follow(to, [...path, f]);
  settled.add(f);
}
sources.forEach(f => follow(f, []));

const version = JSON.parse(read('package.json')).version.replace(/\.0$/, '');
for (const [, v] of read('ios/App/App.xcodeproj/project.pbxproj').matchAll(/MARKETING_VERSION = (.*);/g)) if (v !== version) bad.push(`The app says version ${v}, package.json says ${version}`);

// What the player downloads. Raise a limit on purpose, not by accident.
const MB = 1024 * 1024, LIMIT = { assets: 16, vendor: 4, src: 1 };
const size = p => (statSync(p).isDirectory() ? readdirSync(p).reduce((n, f) => n + size(`${p}/${f}`), 0) : statSync(p).size);
for (const [dir, max] of Object.entries(LIMIT)) {
  const mb = size(dir) / MB;
  console.log(`${dir}: ${mb.toFixed(1)} of ${max} MB`);
  if (mb > max) bad.push(`${dir}/ is ${mb.toFixed(1)} MB, over ${max}`);
}
if (bad.length) { console.error(bad.join('\n')); process.exit(1); }
