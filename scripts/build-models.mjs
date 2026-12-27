// Builds the models that are written as Blender scripts: models/blender/<name>.py becomes assets/packs/classic/<name>.glb. Needs Blender (brew install --cask blender).
//   npm run models            all of them        npm run models pirate     just one
//   npm run models -- --check builds them somewhere else and fails if the ones in the pack are out of date (CI does this)
import { execFileSync } from 'node:child_process';
import { copyFileSync, mkdtempSync, readdirSync, statSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { NodeIO } from '@gltf-transform/core';
import { ALL_EXTENSIONS } from '@gltf-transform/extensions';
import { MeshoptDecoder } from 'meshoptimizer';
const FROM = 'models/blender/', TO = 'assets/packs/classic/', NEAR = .004, args = process.argv.slice(2), check = args.includes('--check'), asked = args.filter(a => !a.startsWith('--'));
const all = readdirSync(FROM).filter(f => f.endsWith('.py') && f !== 'kit.py').map(f => f.slice(0, -3)), names = asked.length ? asked : all, tmp = mkdtempSync(join(tmpdir(), 'models-')), bad = [];
for (const n of names) if (!all.includes(n)) { console.error(`There is no ${FROM}${n}.py`); process.exit(1); }
const run = (cmd, a) => { try { return execFileSync(cmd, a, { encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] }); } catch (e) { console.error(e.code === 'ENOENT' ? `Can't find ${cmd}. Is Blender installed?` : (e.stdout || '') + (e.stderr || '')); process.exit(1); } };
await MeshoptDecoder.ready; const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({ 'meshopt.decoder': MeshoptDecoder });
/** Every point of a model as [x, y, z, r, g, b], and how many triangles it has. */
async function points(file) {
  const pts = []; let tri = 0;
  for (const node of (await io.read(file)).getRoot().listNodes()) for (const p of node.getMesh()?.listPrimitives() || []) {
    const P = p.getAttribute('POSITION'), C = p.getAttribute('COLOR_0'), m = node.getWorldMatrix(), v = [], c = []; tri += p.getIndices().getCount() / 3;
    for (let i = 0; i < P.getCount(); i++) { P.getElement(i, v); C?.getElement(i, c); pts.push([0, 1, 2].map(k => m[k] * v[0] + m[4 + k] * v[1] + m[8 + k] * v[2] + m[12 + k]).concat(C ? c.slice(0, 3) : [])); }
  }
  return { pts, tri };
}
/** Different computers round differently, so files are never compared byte by byte: every point needs a twin in the other model, in the same place and colour. */
async function differ(a, b) {
  const [A, B] = [await points(a), await points(b)]; if (A.tri !== B.tri) return `${A.tri} triangles, not ${B.tri}`;
  const cell = v => Math.floor(v / NEAR), lost = (X, Y) => {
    const box = new Map(); for (const p of Y) { const k = p.slice(0, 3).map(cell).join(); box.has(k) ? box.get(k).push(p) : box.set(k, [p]); }
    return X.filter(p => { const [x, y, z] = p.map(cell); for (let i = -1; i < 2; i++) for (let j = -1; j < 2; j++) for (let k = -1; k < 2; k++) if (box.get([x + i, y + j, z + k].join())?.some(q => q.every((w, n) => Math.abs(w - p[n]) < (n < 3 ? NEAR : .03)))) return false; return true; }).length;
  };
  const n = lost(A.pts, B.pts) + lost(B.pts, A.pts); return n ? `${n} points moved or changed colour` : '';
}
for (const n of names) {
  const big = join(tmp, n + '-big.glb'), small = join(tmp, n + '.glb');
  run(process.env.BLENDER || 'blender', ['-b', '--factory-startup', '--python-exit-code', '1', '-P', `${FROM}${n}.py`, '--', big]); run('npx', ['gltf-transform', 'meshopt', big, small]);
  const { tri } = await points(small), size = `${tri} triangles, ${Math.round(statSync(small).size / 1024)} KB`;
  if (!check) { copyFileSync(small, TO + n + '.glb'); console.log(`${TO}${n}.glb: ${size}`); continue; }
  let d; try { d = await differ(small, TO + n + '.glb'); } catch (e) { d = e.message; } console.log(`${n}: ${d || 'matches its script'} (${size})`); if (d) bad.push(n);
}
if (bad.length) { console.error(`Out of date: ${bad.join(', ')}. Run: npm run models ${bad.join(' ')}`); process.exit(1); }
