// Builds the small moving pieces of the first cosmetic pack from code (its hats and bands are Blender scripts, see PACKS.md), into assets/packs/classic/. To replace one with a better model, just replace its .glb (see PACKS.md)
// and take it out of here, or the next run writes over it. Name one or more to make only those: node scripts/make-classic-pack.mjs bauble stars
import * as THREE from 'three';
import { GLTFExporter } from 'three/addons/exporters/GLTFExporter.js';
import { mergeGeometries, mergeVertices } from 'three/addons/utils/BufferGeometryUtils.js';
import { mkdirSync, writeFileSync } from 'node:fs';
globalThis.FileReader = class { readAsArrayBuffer(b) { b.arrayBuffer().then(r => { this.result = r; this.onloadend(); }); } };
const OUT = 'assets/packs/classic/', only = process.argv.slice(2); mkdirSync(OUT, { recursive: true });

const CLASS = 'class';
/* parts: [geometry, colour, position, rotation, material]. Parts with the same material become one mesh, so an item is one or two draw calls.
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

/* wraps: the band round the middle, and the small things scattered along the band and tail */
const CLOTH = { roughness: .8 }, SHINY = { metalness: .5, roughness: .25 };
await save('spike', [[new THREE.ConeGeometry(.015, .2, 3), '#fff', [0, .08, 0], null, { ...SHINY, emissive: '#5a3c00', emissiveIntensity: .55 }]]);
await save('bauble', [[new THREE.SphereGeometry(.095, 12, 9), '#fff', null, null, { metalness: .3, roughness: .15 }]]);
await save('petals', Array.from({ length: 8 }, (_, i) => [new THREE.SphereGeometry(.07, 8, 5).scale(1, .42, .58).translate(.105, 0, 0).rotateY(i * Math.PI / 4), '#fff', null, null, CLOTH]));
await save('petal-eye', [[new THREE.SphereGeometry(.055, 8, 6), '#ffc531', [0, .035, 0], null, CLOTH]]);
await save('leaves', [.4, 2.7].map(a => [new THREE.SphereGeometry(.11, 8, 5).scale(1, .2, .5).translate(.1, 0, 0).rotateY(a), '#58b84e', null, null, CLOTH]));

/* inside the marble */
const part = i => { const x = Math.sin(i * 127.1 + 11.7) * 43758.5453; return x - Math.floor(x); }, GLOW = { roughness: 1, emissive: '#fff', emissiveIntensity: .12 }, UP = new THREE.Vector3(0, 1, 0), dir = (i, n) => { const y = 1 - 2 * (i + .5) / n, r = Math.sqrt(1 - y * y), a = i * 2.4; return new THREE.Vector3(Math.cos(a) * r, y, Math.sin(a) * r); };
/* a closed skin over a grid of rows of points; every row is a loop */
const skin = rows => { const n = rows[0].length, g = new THREE.BufferGeometry(), I = []; for (let i = 0; i < rows.length - 1; i++) for (let j = 0; j < n; j++) { const a = i * n + j, b = i * n + (j + 1) % n; I.push(a, a + n, b, b, a + n, b + n); } g.setAttribute('position', new THREE.Float32BufferAttribute(rows.flat(2), 3)); g.setIndex(I); g.computeVertexNormals(); return g; };
// a cat's eye: three thick vanes of colour round the middle, twisted, pointed at both ends
await save('swirl', ['#ffffff', '#ffc531', '#2fd6c3'].map((k, v) => [skin(Array.from({ length: 41 }, (_, i) => { const t = i / 40, w = .43 * Math.sin(Math.PI * t) ** .75 + .004, a = v * Math.PI * 2 / 3 + (t - .5) * 4.2, y = (t - .5) * .98;
  return Array.from({ length: 12 }, (_, j) => { const q = j * Math.PI / 6, r = w * (.54 + .46 * Math.cos(q)), d = Math.sin(q) * (.012 + .13 * w); return [Math.sin(a) * r + Math.cos(a) * d, y, Math.cos(a) * r - Math.sin(a) * d]; }); })), k, null, null, { roughness: .35, emissive: '#fff', emissiveIntensity: .1 }]));
{ // puffy stars
  const edge = a => { const k = .94, m = 3 * Math.PI, f = x => Math.cos((2 * Math.asin(x) + m) / 10); return .15 * f(k) / f(k * Math.cos(5 * a)); }, A = 30, rows = [];
  for (const q of [0, .3, .62, .86, 1, 1.14, 1.38, 1.7, 2]) { const r = Math.sin(q * Math.PI / 2), h = Math.cos(q * Math.PI / 2) * .055; rows.push(Array.from({ length: A }, (_, i) => { const a = i / A * Math.PI * 2, e = edge(a) * Math.max(r, .001); return [Math.sin(a) * e, Math.cos(a) * e, h]; })); }
  const g = skin(rows);
  await save('stars', Array.from({ length: 13 }, (_, i) => { const v = dir(i, 13), k = .75 + .5 * part(i + 40), M = new THREE.Matrix4().compose(v.clone().multiplyScalar(.25 + .13 * part(i)), new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 0, 1), v), new THREE.Vector3(k, k, k)); return [g.clone().applyMatrix4(M), ['#ffc531', '#fff3c4', '#ff9d3a'][i % 3], null, null, { roughness: .4, emissive: '#ffb020', emissiveIntensity: .25 }]; }));
}
await save('burst', Array.from({ length: 24 }, (_, i) => { const d = dir(i, 24), q = new THREE.Quaternion().setFromUnitVectors(UP, d); return [[new THREE.CylinderGeometry(.013, .004, .13, 4).applyQuaternion(q).translate(d.x * .12, d.y * .12, d.z * .12), '#ddd', null, null, { unlit: true }], [new THREE.IcosahedronGeometry(.022).translate(d.x * .2, d.y * .2, d.z * .2), '#fff', null, null, { unlit: true }]]; }).flat());
