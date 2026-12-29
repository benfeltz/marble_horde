// Checks every cosmetic pack before it ships: the format, ids nobody else uses, files that are really there, and meshes a phone can draw. `npm run build` runs it too.
// To check packs that aren't in the manifest yet, name them: node scripts/check-packs.mjs winter
import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs';
import { faults, meshes, pictures } from '../src/wardrobe/packs.js';
const listed = JSON.parse(readFileSync('assets/manifest.json')).packs || [], packs = [...new Set([...listed, ...process.argv.slice(2).filter(a => !a.startsWith('--'))])], ids = new Set(), bad = [];
const MAXTRI = 12000, MAXKB = 600, MAXPIC = 150;                                                               // for one item, everything it draws; for one file
const triangles = file => { const b = readFileSync(file); if (b.toString('latin1', 0, 4) !== 'glTF') throw new Error('not a .glb'); const j = JSON.parse(b.toString('utf8', 20, 20 + b.readUInt32LE(12))); let n = 0; for (const m of j.meshes || []) for (const p of m.primitives) n += j.accessors[p.indices ?? p.attributes.POSITION].count / 3; return n; };
for (const p of packs) {
  const dir = `assets/packs/${p}/`; let pack; try { pack = JSON.parse(readFileSync(dir + 'pack.json')); } catch (e) { bad.push(`${p}: ${e.message}`); continue; }
  if (pack.format !== 1 || !Array.isArray(pack.items) || !pack.name) { bad.push(`${p}: needs format 1, a name and items`); continue; }
  const used = new Set(['pack.json']), tri = {}; let most = 0;
  for (const it of pack.items) {
    const say = m => bad.push(`${p}/${it?.id}: ${m}`); faults(it, p).forEach(say); if (ids.has(it?.id)) say('id is taken'); ids.add(it?.id); let sum = 0;
    const count = v => { if (!v || typeof v !== 'object') return; for (const k in v) if (k === 'mesh') { const f = v.mesh.src || v.mesh; sum += (tri[f] ||= need(f, say)) * (v.count || v.at?.length || 1); } else count(v[k]); };
    for (const m of meshes(it)) used.add(m.src); for (const f of pictures(it)) { used.add(f); if (!existsSync(dir + f)) say(`${f} is missing`); else if (statSync(dir + f).size > MAXPIC * 1024) say(`${f} is over ${MAXPIC} KB`); } count(it); if (sum > MAXTRI) say(`${Math.round(sum)} triangles, over ${MAXTRI}`); most = Math.max(most, sum);
  }
  for (const f of readdirSync(dir)) if (!used.has(f)) bad.push(`${p}: nothing uses ${f}`);
  console.log(`pack ${p}: ${pack.items.length} items, ${[...used].filter(f => f.endsWith('.glb')).length} meshes, heaviest ${Math.round(most)} triangles`);
  function need(f, say) { if (!existsSync(dir + f)) { say(`${f} is missing`); return 0; } if (statSync(dir + f).size > MAXKB * 1024) say(`${f} is over ${MAXKB} KB`); try { return triangles(dir + f); } catch (e) { say(`${f}: ${e.message}`); return 0; } }
}
if (bad.length) { console.error('Problems in the packs:\n  ' + bad.join('\n  ')); process.exit(1); }
