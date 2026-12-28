// Collects only what ships into www/, which is what Capacitor packs into the app.
import { cpSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import './check-packs.mjs';
import { stamp } from './stamp.mjs';
rmSync('www', { recursive: true, force: true }); mkdirSync('www');
for (const f of ['index.html', 'src', 'vendor', 'assets']) cpSync(f, 'www/' + f, { recursive: true });
const html = readFileSync('www/index.html', 'utf8');
const remote = [...html.matchAll(/(?:src|href)="(https?:[^"]+)"/g)].map(m => m[1]);
if (remote.length) { console.error('These would need the network inside the app:', remote); process.exit(1); }
const debug = process.argv.includes('--debug');   // shows Tune, Recenter and the spirit level
if (debug) writeFileSync('www/index.html', html.replace('<html', '<html data-debug'));
console.log('www/ ready, ' + stamp('www/index.html') + (debug ? ' (debug)' : ''));
