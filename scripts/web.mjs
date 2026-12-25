// Collects marblehorde.app into _site/: the website at the front, the game under /play.
import { cpSync, mkdirSync, rmSync } from 'node:fs';
rmSync('_site', { recursive: true, force: true }); mkdirSync('_site');
cpSync('site', '_site', { recursive: true });
for (const f of ['index.html', 'src', 'vendor', 'assets']) cpSync(f, '_site/play/' + f, { recursive: true });
console.log('_site/ ready');
