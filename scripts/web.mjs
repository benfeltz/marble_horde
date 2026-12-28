// Collects marblehorde.app into _site/: the website at the front, the game under /play.
import { cpSync, mkdirSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { stamp } from './stamp.mjs';
rmSync('_site', { recursive: true, force: true }); mkdirSync('_site');
cpSync('site', '_site', { recursive: true });
for (const f of ['index.html', 'src', 'vendor', 'assets']) cpSync(f, '_site/play/' + f, { recursive: true });
// Browsers keep files for ten minutes, so without this a visitor can get the new game with old scripts.
const v = (process.env.GITHUB_SHA || Date.now().toString(36)).slice(0, 8);
for (const f of ['index.html', ...readdirSync('src', { recursive: true }).filter(name => name.endsWith('.js')).map(name => 'src/' + name)]) {
  const p = '_site/play/' + f; writeFileSync(p, readFileSync(p, 'utf8').replace(/((?:from '\.{1,2}\/|src="src\/)[^'"]+\.js)(['"])/g, `$1?v=${v}$2`));
}
console.log('_site/ ready, ' + stamp('_site/play/index.html', ' web'));
