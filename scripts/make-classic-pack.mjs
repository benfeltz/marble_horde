// Builds the meshes of the first cosmetic pack from code, into assets/packs/classic/. To replace one with a better model, just replace its .glb (see PACKS.md)
// and take it out of here, or the next run writes over it. Name one or more to make only those: node scripts/make-classic-pack.mjs crown cap
import * as THREE from 'three';
import { GLTFExporter } from 'three/addons/exporters/GLTFExporter.js';
import { mergeGeometries, mergeVertices } from 'three/addons/utils/BufferGeometryUtils.js';
import { mkdirSync, writeFileSync } from 'node:fs';
globalThis.FileReader = class { readAsArrayBuffer(b) { b.arrayBuffer().then(r => { this.result = r; this.onloadend(); }); } };
const OUT = 'assets/packs/classic/', only = process.argv.slice(2); mkdirSync(OUT, { recursive: true });

const lathe = (pts, n = 22) => new THREE.LatheGeometry(pts.map(a => new THREE.Vector2(...a)), n), dome = (r, sy = 1) => new THREE.SphereGeometry(r, 22, 9, 0, Math.PI * 2, 0, Math.PI / 2).scale(1, sy, 1);
const horn = side => {
  const V = (x, y) => new THREE.Vector3(side * x, y, 0), c = new THREE.CatmullRomCurve3([V(.36, .14), V(.72, .2), V(.88, .46), V(.8, .76)]), g = new THREE.TubeGeometry(c, 10, .13, 8), P = g.attributes.position;
  for (let i = 0; i <= 10; i++) { const o = c.getPointAt(i / 10), k = 1 - i / 10 * .93; for (let j = 0; j <= 8; j++) { const n = i * 9 + j; P.setXYZ(n, o.x + (P.getX(n) - o.x) * k, o.y + (P.getY(n) - o.y) * k, P.getZ(n) * k); } }
  g.computeVertexNormals(); return g;
};
const CLASS = 'class';
const tail = () => { // the floppy end of a Santa hat
  const V = (x, y, z) => new THREE.Vector3(x, y, z), c = new THREE.CatmullRomCurve3([V(0, .56, 0), V(.06, .76, -.04), V(.28, .8, -.12), V(.46, .58, -.18)]), g = new THREE.TubeGeometry(c, 14, .18, 10), P = g.attributes.position;
  for (let i = 0; i <= 14; i++) { const o = c.getPointAt(i / 14), k = 1 - i / 14 * .7; for (let j = 0; j <= 10; j++) { const n = i * 11 + j; P.setXYZ(n, o.x + (P.getX(n) - o.x) * k, o.y + (P.getY(n) - o.y) * k, o.z + (P.getZ(n) - o.z) * k); } }
  g.computeVertexNormals(); return g;
};
const cocked = () => { const s = new THREE.Shape(); s.moveTo(-.86, .06); s.quadraticCurveTo(-.5, .16, -.42, .46); s.quadraticCurveTo(0, .82, .42, .46); s.quadraticCurveTo(.5, .16, .86, .06); s.quadraticCurveTo(0, -.16, -.86, .06); return s; };
const plate = (d, k = 1) => new THREE.ExtrudeGeometry(cocked(), { depth: d, bevelEnabled: false, curveSegments: 14 }).scale(k, k, 1);
const brim = () => { const s = new THREE.Shape(); s.absellipse(0, 0, .44, .5, 0, Math.PI); return new THREE.ExtrudeGeometry(s, { depth: .05, bevelEnabled: false, curveSegments: 20 }).rotateX(Math.PI / 2); };
const points = () => { // the gold band of the crown, rising to six points
  const n = 48, P = [], I = [], g = new THREE.BufferGeometry(); for (let i = 0; i <= n; i++) { const a = i / n * Math.PI * 2, h = .2 + .3 * Math.abs((i / n * 6) % 1 - .5) * 2, q = i * 2; P.push(Math.sin(a) * .46, -.02, Math.cos(a) * .46, Math.sin(a) * .54, h, Math.cos(a) * .54); if (i < n) I.push(q, q + 2, q + 1, q + 1, q + 2, q + 3); }
  g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setIndex(I); g.computeVertexNormals(); return g;
};
const GOLD = { metalness: .35, roughness: .3 };
// [geometry, colour, position, rotation, anything else for the material]
const HATS = {
  cap: () => [[dome(.5, .84), CLASS], [new THREE.CylinderGeometry(.505, .505, .07, 28, 1, true), '#fff3d8', [0, .03, 0]], [new THREE.SphereGeometry(.06, 10, 8), '#ffc531', [0, .43, 0]], [brim(), '#ffc531', [0, .07, .36], [.16, 0, 0]]],
  party: () => [...[0, 1, 2, 3, 4].map(i => [lathe([[.44 - i * .085, i * .19], [.44 - (i + 1) * .085, (i + 1) * .19]]), ['#ff5fa2', '#ffc531', '#3fc3ff', '#ffc531', '#ff5fa2'][i]]), [new THREE.IcosahedronGeometry(.13, 1), '#fff3d8', [0, .98, 0]]],
  santa: () => [[lathe([[.46, 0], [.4, .25], [.27, .5], [.17, .62]]), '#d8263c'], [tail(), '#d8263c'], [new THREE.TorusGeometry(.45, .1, 10, 30).rotateX(Math.PI / 2), '#ffffff', [0, .03, 0]], [new THREE.SphereGeometry(.12, 14, 10), '#ffffff', [.47, .5, -.18]]],
  pirate: () => [[dome(.47, .8), '#2a2440'], [plate(.05, 1.05), '#ffc531', [0, 0, .3], [-.16, 0, 0]], [plate(.05), '#2a2440', [0, 0, .34], [-.16, 0, 0]], [plate(.05, 1.05), '#ffc531', [0, 0, -.35], [.16, 0, 0]], [plate(.05), '#2a2440', [0, 0, -.39], [.16, 0, 0]],
    [new THREE.SphereGeometry(.14, 14, 10).scale(1, .95, .4), '#fff3d8', [0, .3, .37], [-.16, 0, 0]], [new THREE.BoxGeometry(.13, .09, .06), '#fff3d8', [0, .18, .4], [-.16, 0, 0]], ...[-1, 1].flatMap(s => [[new THREE.SphereGeometry(.036, 8, 6), '#2a2440', [s * .05, .3, .425]], [new THREE.CylinderGeometry(.025, .025, .48, 7), '#fff3d8', [0, .2, .385], [-.16, 0, s * 1.1]]])],
  crown: () => [[dome(.47, .6), '#a3203a'], [points(), '#ffc531', null, null, GOLD], [new THREE.TorusGeometry(.47, .045, 8, 32).rotateX(Math.PI / 2), '#ffc531', null, null, GOLD],
    ...[0, 1, 2, 3, 4, 5].flatMap(i => { const a = i * Math.PI / 3, b = a + Math.PI / 6; return [[new THREE.SphereGeometry(.055, 10, 8), '#fff3d8', [Math.sin(a) * .54, .53, Math.cos(a) * .54]], [new THREE.OctahedronGeometry(.07), i % 2 ? '#f0364f' : '#5b8cff', [Math.sin(b) * .49, .1, Math.cos(b) * .49], null, { roughness: .2 }]]; })],
  halo: () => [[new THREE.TorusGeometry(.4, .06, 10, 40).rotateX(Math.PI / 2), '#ffd84a', [0, .5, 0], [-.12, 0, 0]]],
  archer: () => [
    [lathe([[.45, 0], [.42, .16], [.3, .34], [0, .42]]).scale(1, 1, 1.12), '#22a565'], [new THREE.CylinderGeometry(.5, .45, .13, 22, 1, true).scale(1, 1, 1.12), '#0a5c39', [0, .06, 0]],
    [new THREE.ConeGeometry(.27, .72, 4).scale(1, 1, .3).rotateX(Math.PI / 2), '#0a5c39', [0, .05, .7]],
    [new THREE.SphereGeometry(.5, 10, 8).scale(.13, .95, .3), '#ff3d2e', [.4, .46, -.3], [-.75, 0, -.25]], [new THREE.CylinderGeometry(.025, .025, .9, 6), '#fff3d8', [.41, .4, -.26], [-.75, 0, -.25]]],
  mage: () => [
    [lathe([[.7, -.02], [.69, .04], [.42, .08], [.4, .14]]), '#7b2fd0'], [lathe([[.41, .06], [.3, .42], [.18, .78], [.1, .96]]), '#7b2fd0'], [new THREE.ConeGeometry(.11, .42, 10), '#7b2fd0', [0, 1.05, -.13], [-.9, 0, 0]], [lathe([[.44, .08], [.4, .21]]), '#ffc531'],
    ...[[.5, .44, .31], [-.6, .62, .25], [2.4, .5, .29], [1.5, .7, .22], [-2, .45, .3]].map(([a, y, r]) => [new THREE.OctahedronGeometry(.085), '#ffc531', [Math.sin(a) * r, y, Math.cos(a) * r]])],
  bruiser: () => [
    [dome(.46, .85), '#8b93a5'], [new THREE.TorusGeometry(.46, .075, 8, 26).rotateX(Math.PI / 2), '#b5742c', [0, .02, 0]], [new THREE.TorusGeometry(.445, .05, 6, 20, Math.PI).scale(1, .88, 1).rotateY(Math.PI / 2), '#b5742c'], [horn(-1), '#fff3d8'], [horn(1), '#fff3d8']],
  guardian: () => [
    [dome(.48, .98), '#c6cedd'], [new THREE.CylinderGeometry(.5, .5, .12, 24, 1, true), '#ffc531', [0, .03, 0]], [new THREE.BoxGeometry(.4, .08, .1), '#1f1a45', [0, .2, .44]],
    ...Array.from({ length: 7 }, (_, i) => { const a = -.55 + i * .33; return [new THREE.SphereGeometry(.17 - .009 * i, 9, 7), i % 2 ? '#e02f45' : '#f0364f', [0, .47 + .2 * Math.cos(a - .3), -.5 * Math.sin(a - .1)]]; })]
};

/* parts: [geometry, colour, position, rotation, material]. Parts with the same material become one mesh, so a hat is one or two draw calls.
   Parts in the colour CLASS get a material named "class", which the game dyes. */
async function save(name, parts) {
  if (only.length && !only.includes(name)) return;
  const sets = new Map(), O = new THREE.Object3D();
  for (const [geo, colour, pos, rot, more] of parts) {
    const dyed = colour === CLASS, key = JSON.stringify([dyed, more || {}]); let g = geo.index ? geo.toNonIndexed() : geo.clone();
    O.position.set(...pos || [0, 0, 0]); O.rotation.set(...rot || [0, 0, 0]); O.updateMatrix(); g.applyMatrix4(O.matrix); if (!g.attributes.normal) g.computeVertexNormals();
    if (!g.attributes.color) { const n = g.attributes.position.count, c = new THREE.Color(dyed ? '#fff' : colour), a = new Float32Array(n * 3); for (let i = 0; i < n; i++) c.toArray(a, i * 3); g.setAttribute('color', new THREE.BufferAttribute(a, 3)); }
    for (const k in g.attributes) if (!['position', 'normal', 'color'].includes(k)) g.deleteAttribute(k); g.morphAttributes = {};
    if (!sets.has(key)) sets.set(key, { dyed, more, list: [] }); sets.get(key).list.push(g);
  }
  const root = new THREE.Group(); let tris = 0; root.name = name;
  for (const { dyed, more: { unlit, ...more } = {}, list } of sets.values()) {
    const g = mergeVertices(mergeGeometries(list), 1e-5), m = unlit ? new THREE.MeshBasicMaterial({ vertexColors: true }) : new THREE.MeshStandardMaterial({ vertexColors: true, metalness: 0, roughness: .6, side: THREE.DoubleSide, ...more });
    if (dyed) m.name = 'class'; root.add(new THREE.Mesh(g, m)); tris += g.index.count / 3;
  }
  const out = Buffer.from(await new GLTFExporter().parseAsync(root, { binary: true })); writeFileSync(OUT + name + '.glb', out); console.log(name.padEnd(12), String(tris).padStart(5), 'triangles', (out.length / 1024).toFixed(0).padStart(4), 'KB');
}
for (const k in HATS) await save(k, HATS[k]());

/* wraps: the band round the middle, and the small things scattered along the band and tail */
const CLOTH = { roughness: .8 }, SHINY = { metalness: .5, roughness: .25 };
await save('scarf-band', [...Array.from({ length: 16 }, (_, i) => [new THREE.TorusGeometry(.6, .1, 8, 4, Math.PI / 8).rotateX(Math.PI / 2).scale(1, 1.35, 1).rotateY(i * Math.PI / 8), i % 2 ? '#fff3d8' : '#f0364f', null, null, CLOTH]), [new THREE.SphereGeometry(.16, 12, 9), '#f0364f', [0, 0, -.68], null, CLOTH]]);
await save('gold-band', [[new THREE.TorusGeometry(.62, .05, 8, 48).rotateX(Math.PI / 2), '#ffc531', null, null, { metalness: .3, roughness: .25 }]]);
await save('stem-band', [[new THREE.TorusGeometry(.63, .04, 8, 48).rotateX(Math.PI / 2), '#3d8f3a', null, null, CLOTH]]);
await save('spike', [[new THREE.ConeGeometry(.015, .2, 3), '#fff', [0, .08, 0], null, { ...SHINY, emissive: '#5a3c00', emissiveIntensity: .55 }]]);
await save('bauble', [[new THREE.SphereGeometry(.095, 12, 9), '#fff', null, null, { metalness: .3, roughness: .15 }]]);
await save('petals', [0, 1, 2, 3, 4].map(i => [new THREE.SphereGeometry(.085, 9, 6).scale(1, .35, .75).translate(.095, 0, 0).rotateY(i * Math.PI * .4), '#fff', null, null, CLOTH]));
await save('petal-eye', [[new THREE.SphereGeometry(.055, 8, 6), '#ffc531', [0, .035, 0], null, CLOTH]]);
await save('leaves', [.4, 2.7].map(a => [new THREE.SphereGeometry(.11, 8, 5).scale(1, .2, .5).translate(.1, 0, 0).rotateY(a), '#58b84e', null, null, CLOTH]));

/* inside the marble */
const part = i => { const x = Math.sin(i * 127.1 + 11.7) * 43758.5453; return x - Math.floor(x); }, GLOW = { roughness: 1, emissive: '#fff', emissiveIntensity: .12 }, UP = new THREE.Vector3(0, 1, 0), dir = (i, n) => { const y = 1 - 2 * (i + .5) / n, r = Math.sqrt(1 - y * y), a = i * 2.4; return new THREE.Vector3(Math.cos(a) * r, y, Math.sin(a) * r); };
{ // a cat's eye: ribbons of colour twisted through the middle
  const P = [], C = [], I = [], N = 28, c = new THREE.Color(), g = new THREE.BufferGeometry();
  ['#fff', '#ffc531', '#fff'].forEach((k, j) => { c.set(k); for (let i = 0; i <= N; i++) { const u = i / N * 2 - 1, r = .3 * Math.sqrt(1 - u * u) + .012, a = u * 2.6 + j * Math.PI * 2 / 3; for (const w of [-.42, .42]) { P.push(Math.sin(a + w) * r, u * .52, Math.cos(a + w) * r); C.push(c.r, c.g, c.b); } if (i < N) { const q = P.length / 3 - 2; I.push(q, q + 2, q + 1, q + 1, q + 2, q + 3); } } });
  g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(C, 3)); g.setIndex(I); g.computeVertexNormals(); await save('swirl', [[g, '#fff', null, null, GLOW]]);
}
{
  const s = new THREE.Shape(); for (let i = 0; i < 10; i++) { const a = i * Math.PI / 5, r = i % 2 ? .06 : .135; s[i ? 'lineTo' : 'moveTo'](Math.sin(a) * r, Math.cos(a) * r); }
  const g = new THREE.ExtrudeGeometry(s, { depth: .035, bevelEnabled: false }).translate(0, 0, -.0175);
  await save('stars', Array.from({ length: 15 }, (_, i) => { const v = dir(i, 15), k = .7 + .55 * part(i + 40), M = new THREE.Matrix4().compose(v.clone().multiplyScalar(.24 + .16 * part(i)), new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 0, 1), v), new THREE.Vector3(k, k, k)); return [g.clone().applyMatrix4(M), ['#ffc531', '#fff3c4', '#ffa63a'][i % 3], null, null, { ...GLOW, emissiveIntensity: .2 }]; }));
}
await save('burst', Array.from({ length: 24 }, (_, i) => { const d = dir(i, 24), q = new THREE.Quaternion().setFromUnitVectors(UP, d); return [[new THREE.CylinderGeometry(.013, .004, .13, 4).applyQuaternion(q).translate(d.x * .12, d.y * .12, d.z * .12), '#ddd', null, null, { unlit: true }], [new THREE.IcosahedronGeometry(.022).translate(d.x * .2, d.y * .2, d.z * .2), '#fff', null, null, { unlit: true }]]; }).flat());
