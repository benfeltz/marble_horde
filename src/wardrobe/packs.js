/** Cosmetic packs: everything the marble can wear is data in assets/packs/<pack>/pack.json, with its meshes beside it. The format is in PACKS.md.
 *  This file knows the format and nothing about drawing, so scripts/check-packs.mjs can use it too. Looks only: a pack can't change how the marble plays. */
import { readOnlyDeep } from '../util.js';

/* Each slot: label, plural, and what its default look is called. The default is always there, so you can always go back. */
export const SLOTS = { hat: ['Hat', 'Hats', 'No hat'], back: ['Cape', 'Capes', 'Nothing'], wrap: ['Wrap', 'Wraps', 'Nothing'], inside: ['Inside', 'Inside', 'Solid'] };
/* What an item can be, and where it can go. Only `mesh` is a fixed shape; the others move, and are built in gear.js. */
export const KINDS = { mesh: ['hat', 'back', 'wrap'], cape: ['back'], banner: ['back'], wrap: ['wrap'], glass: ['inside'] };
/* What an item can be earned with instead of gold. The game calls `award(feat)` in src/game/award.js when it happens. */
export const FEATS = { arena10: 'Beat the arena boss on wave 10', run_archer: 'Reach floor 2 as the Archer', run_mage: 'Reach floor 2 as the Mage', run_bruiser: 'Reach floor 2 as the Bruiser', run_guardian: 'Reach floor 2 as the Guardian', ending: 'Win the last duel of a run' };
const items = {};
/** id: item, from every pack, in shop order. Filled by Closet.open, for everyone else to read. */
export const ITEMS = readOnlyDeep(items);

/** Every mesh an item uses, as { src, ...how to place it }. */
export function meshes(item) {
  const out = [], walk = (v, k) => { if (k === 'mesh') out.push(spec(v)); else if (v && typeof v === 'object') for (const n in v) walk(v[n], n); };
  walk(item, ''); return out;
}
/** Every cloth picture an item uses: a .webp beside pack.json. */
export function pictures(item) {
  const out = [], walk = (v, k) => { if (k === 'picture') out.push(v); else if (v && typeof v === 'object') for (const n in v) walk(v[n], n); };
  walk(item, ''); return out;
}
export const spec = m => typeof m === 'string' ? { src: m } : m || {};
const COLOUR = /^(#[0-9a-f]{6}|class)$/i, num = (v, a, b) => typeof v === 'number' && v >= a && v <= b;
/** What is wrong with one item, in words. Empty means fine. */
export function faults(it, pack) {
  const bad = [], no = (ok, say) => { if (!ok) bad.push(say); }; if (!it || typeof it !== 'object') return ['not an item'];
  no(typeof it.id === 'string' && /^[a-z0-9_.]+$/.test(it.id), 'id must be small letters, numbers, _ or .');
  no(pack === 'classic' || String(it.id).startsWith(pack + '.'), `id must start with "${pack}."`);                       // so two packs can never claim the same id
  no(typeof it.name === 'string' && it.name.length > 0 && it.name.length <= 14, 'name must be 1 to 14 letters, to fit its card');
  no(Object.hasOwn(SLOTS, it.slot), `no slot "${it.slot}"`); const kind = it.kind || 'mesh', ok = Object.hasOwn(KINDS, kind); no(ok, `no kind "${kind}"`); no(!ok || KINDS[kind].includes(it.slot), `a ${kind} can't go in the ${it.slot} slot`);
  no([it.cost !== undefined, it.earn !== undefined, it.free === true].filter(Boolean).length === 1, 'needs exactly one of cost, earn or free');
  no(it.secret === undefined || it.secret === true && !!it.earn, 'secret is only true, on something you earn');
  no(it.cost === undefined || Number.isInteger(it.cost) && it.cost > 0, 'cost must be a whole number above 0'); no(it.earn === undefined || Object.hasOwn(FEATS, it.earn), `nothing called "${it.earn}" to earn it with`);
  no(kind !== 'mesh' || it.mesh, 'needs a mesh'); for (const m of meshes(it)) no(/^[\w-]+\.glb$/.test(m.src), `"${m.src}" must be a .glb beside pack.json`); for (const f of pictures(it)) no(typeof f === 'string' && /^[\w-]+\.webp$/.test(f), `"${f}" must be a .webp beside pack.json`);
  const walk = (v, k) => { if (['colour', 'trim', 'pole', 'burns'].includes(k)) no(COLOUR.test(v), `${k} "${v}" is not a colour`); else if (['colours', 'checks'].includes(k)) no(Array.isArray(v) && v.length && v.every(c => COLOUR.test(c)), `${k} must be a list of colours`); else if (k === 'count') no(Number.isInteger(v) && num(v, 1, 600), 'count must be 1 to 600'); else if (v && typeof v === 'object') for (const n in v) walk(v[n], n); };
  walk(it, '');
  if (kind === 'cape') no(it.checks || it.colour && it.trim, 'a cape needs colour and trim, or checks (they show if its picture is missing)');
  if (kind === 'wrap') { const t = it.tails; no(Array.isArray(t) && num(t.length, 1, 3) && t.every(size => num(size.length, .5, 4)), 'a wrap needs 1 to 3 tails, each with a length from 0.5 to 4'); for (const x of Array.isArray(t) ? t : []) no(!x.cloth || num(x.cloth.width, .02, 1) && x.cloth.colours, 'cloth needs a width up to 1 and colours'); }
  if (kind === 'glass') { no(it.mesh || it.pulse, 'glass needs a mesh or a pulse'); no(!it.pulse || it.pulse.mesh && Array.isArray(it.pulse.at) && it.pulse.at.every(p => Array.isArray(p) && p.length === 4 && p.slice(0, 3).every(n => num(n, -.5, .5)) && COLOUR.test(p[3])), 'pulse needs a mesh, and `at` as a list of [x, y, z, colour]'); }
  return bad;
}

/** Opens the packs and hands out their meshes. A mesh is only fetched when something needs it, so a big shop doesn't slow the start. */
export class Closet {
  constructor(assets) { this.assets = assets; this.asked = new Map(); this.opened = false; }
  /** Read every pack the manifest lists. Bad items are left out and logged; the rest still work. */
  async open() {
    const { assets } = this, names = assets.manifest.packs || [], warn = (id, say) => { assets.problems.push(id); console.warn(`[packs] ${id}: ${say}`); };
    const got = await Promise.all(names.map(async n => { try { const r = await fetch(`${assets.base}packs/${n}/pack.json`, { cache: 'no-cache' }); if (!r.ok) throw new Error('HTTP ' + r.status); return await r.json(); } catch (e) { warn(n, e.message); return null; } }));
    got.forEach((p, i) => {
      if (!p) return; if (p.format !== 1 || !Array.isArray(p.items)) return warn(names[i], 'not format 1');
      for (const it of p.items) {
        const bad = faults(it, names[i]); if (ITEMS[it?.id]) bad.push('id is taken'); if (bad.length) { warn(`${names[i]}/${it?.id}`, bad.join('; ')); continue; }
        items[it.id] = { ...it, pack: names[i] }; for (const f of pictures(it)) assets.manifest.assets[this.#key(items[it.id], f)] = { src: `packs/${names[i]}/${f}` }; for (const m of meshes(it)) assets.manifest.assets[this.#key(items[it.id], m)] = { ...m, src: `packs/${names[i]}/${m.src}`, pivot: m.pivot || (m.height ? undefined : 'keep') };
      }
    });
    this.opened = true;
  }
  #key(it, m) { const { at, tilt, ...rest } = spec(m); return `pack/${it.pack}/${JSON.stringify(rest)}`; }
  #ask(id) {
    let a = this.asked.get(id);
    if (!a) { a = { done: false }; a.wait = this.assets.preload([...meshes(ITEMS[id]), ...pictures(ITEMS[id])].map(m => this.#key(ITEMS[id], m))).then(() => { a.done = true; }); this.asked.set(id, a); }
    return a;
  }
  /** Can this be drawn yet? Asking starts the download. An id no pack has is "ready": there is nothing to wait for. */
  ready(id) { return this.opened && (!ITEMS[id] || this.#ask(id).done); }
  load(ids) { return Promise.all(ids.filter(id => ITEMS[id]).map(id => this.#ask(id).wait)); }
  /** A copy of a mesh, placed as the pack says. Materials named "class" take the class colour. Null if the file is missing or broken. */
  model(it, m, col) {
    const o = this.assets.model(this.#key(it, m)), { at, tilt } = spec(m); if (!o) return null;
    if (at) o.position.set(...at); if (tilt) o.rotation.set(...tilt.map(a => a * Math.PI / 180), 'YXZ');
    o.traverse(x => { if (!x.isMesh) return; x.userData.shared = true; if (x.material.name === 'class') { x.material = x.material.clone(); x.material.color.set(col); x.userData.dyed = true; } }); return o;
  }
  /** A cloth picture. Null if there is none, or the file is missing: then the plain colours show. */
  picture(it, f) { return f ? this.assets.texture(this.#key(it, f)) : null; }
  /** A mesh as one geometry and one material, for drawing many small copies at once. */
  piece(it, m) {
    const k = this.#key(it, m), g = this.assets.geometry(k)?.geometry; if (!g) return null;
    let mat; this.assets.model(k).traverse(x => { mat ||= x.isMesh && x.material; }); mat = mat.clone(); mat.color.set('#fff'); mat.vertexColors = true; return { geometry: g, material: mat };
  }
}
