// Type checks src/ without building anything. Part of `just lint`.
// Complaints from before the checker are counted in types-known.json; only new ones fail. After fixing old ones run with --prune.
// Never add to that file to get past a failure.
import { spawnSync } from 'node:child_process';
import { readFileSync, writeFileSync } from 'node:fs';

const KNOWN = 'types-known.json';
const { stdout, error } = spawnSync('npx', ['tsc', '-p', '.', '--pretty', 'false'], { encoding: 'utf8' });
if (error) throw error;

const found = {};
const lines = {};
for (const line of stdout.split('\n')) {
  const [, file, at, message] = line.match(/^(\S+?)\((\d+),\d+\): error (.+)$/) || [];
  if (file) {
    const key = `${file}: ${message}`; // no line numbers, so moving code doesn't matter
    found[key] = (found[key] || 0) + 1;
    (lines[key] ||= []).push(at);
  } else if (/^error/.test(line)) {
    console.error(line); // the checker itself is set up wrong
    process.exit(1);
  }
}

const known = JSON.parse(readFileSync(KNOWN, 'utf8'));
const fresh = Object.keys(found).filter(key => found[key] > (known[key] || 0));
const left = Object.keys(known).filter(key => (found[key] || 0) < known[key]);
if (fresh.length) {
  for (const key of fresh) console.error(`${key} (line ${lines[key].join(', ')})`);
  process.exit(1);
}
if (process.argv.includes('--prune')) writeFileSync(KNOWN, JSON.stringify(found, null, 1) + '\n');
else if (left.length) {
  console.error('Some known type complaints are gone. Run: npm run types -- --prune');
  process.exit(1);
}
const total = Object.values(found).reduce((a, b) => a + b, 0);
console.log(`types: nothing new, ${total} old complaints left`);
