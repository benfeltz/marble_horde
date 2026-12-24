// Collects only what ships into www/, which is what Capacitor packs into the app.
import { cpSync, mkdirSync, readFileSync, rmSync } from 'node:fs';
rmSync('www', { recursive: true, force: true }); mkdirSync('www');
for (const f of ['index.html', 'src', 'vendor', 'assets']) cpSync(f, 'www/' + f, { recursive: true });
const html = readFileSync('www/index.html', 'utf8');
const remote = [...html.matchAll(/(?:src|href)="(https?:[^"]+)"/g)].map(m => m[1]);
if (remote.length) { console.error('These would need the network inside the app:', remote); process.exit(1); }
console.log('www/ ready');
