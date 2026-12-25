/** What the marble wears besides a hat. Everything belongs to one of three groups:
 *  it rolls with the marble, it stays upright and turns to face the way you go, or it streams out behind. Looks only. */
import * as THREE from 'three';

const cloth = (o = {}) => new THREE.MeshStandardMaterial({ color: '#fff', roughness: .8, side: THREE.DoubleSide, ...o });
const mesh = (g, m) => { const o = new THREE.Mesh(g, m); o.castShadow = true; return o; };

/* A cape: held at the collar, blown back and lifted by speed `v` (0 to 1). `paint` picks the colour of each patch. */
function cape(paint) {
  const N = 20, M = 14, P = new Float32Array(N * M * 12), C = new Float32Array(N * M * 12), I = [], g = new THREE.BufferGeometry(), c = new THREE.Color(), V = new Float32Array((N + 1) * (M + 1) * 3);
  for (let j = 0, q = 0; j < M; j++) for (let i = 0; i < N; i++, q += 4) { c.set(paint(i, j, N, M)); for (let k = 0; k < 4; k++) C.set([c.r, c.g, c.b], (q + k) * 3); I.push(q, q + 1, q + 2, q + 1, q + 3, q + 2); }   // every patch has its own corners, so colours stay crisp
  g.setAttribute('position', new THREE.BufferAttribute(P, 3)); g.setAttribute('color', new THREE.BufferAttribute(C, 3)); g.setAttribute('normal', new THREE.BufferAttribute(new Float32Array(P.length), 3)); g.setIndex(I);
  const m = mesh(g, cloth({ vertexColors: true })); m.frustumCulled = false; const nrm = g.attributes.normal, W = new Float32Array(V.length);
  m.tick = ({ t, v }) => {
    for (let j = 0; j <= M; j++) for (let i = 0; i <= N; i++) {
      const u = i / N * 2 - 1, w = j / M, y = .44 - w * (1 - .55 * v), a = u * (1.15 - .35 * v * w), k = (j * (N + 1) + i) * 3;
      const r = Math.max(.5, Math.sqrt(Math.max(0, .45 - y * y))) + w * w * (.16 + v) + Math.sin(u * 9 + t * 5) * .035 * w + Math.sin(w * 7 - t * (5 + 9 * v)) * .07 * w * (.3 + v);
      V[k] = Math.sin(a) * r; V[k + 1] = y + Math.sin(w * 6 - t * (6 + 8 * v) + u) * .07 * w * v; V[k + 2] = -Math.cos(a) * r;
    }
    const at = (i, j) => (j * (N + 1) + i) * 3;
    for (let j = 0; j <= M; j++) for (let i = 0; i <= N; i++) {                                 // smooth shading across the patches
      const l = at(Math.max(0, i - 1), j), r = at(Math.min(N, i + 1), j), a = at(i, Math.max(0, j - 1)), b = at(i, Math.min(M, j + 1)), ux = V[r] - V[l], uy = V[r + 1] - V[l + 1], uz = V[r + 2] - V[l + 2], wx = V[b] - V[a], wy = V[b + 1] - V[a + 1], wz = V[b + 2] - V[a + 2];
      const x = wy * uz - wz * uy, y = wz * ux - wx * uz, z = wx * uy - wy * ux, d = Math.hypot(x, y, z) || 1, k = at(i, j); W[k] = -x / d; W[k + 1] = -y / d; W[k + 2] = -z / d;
    }
    for (let j = 0, q = 0; j < M; j++) for (let i = 0; i < N; i++) for (const k of [at(i, j), at(i + 1, j), at(i, j + 1), at(i + 1, j + 1)]) { for (let e = 0; e < 3; e++) { P[q + e] = V[k + e]; nrm.array[q + e] = W[k + e]; } q += 3; }
    g.attributes.position.needsUpdate = nrm.needsUpdate = true;
  };
  return m;
}
const edged = (a, b) => (i, j, N, M) => j >= M - 1 || i < 1 || i >= N - 1 ? b : a;

/* The class emblems for the banner. Pictures load in a moment; a plain marble stands in until then. */
const emblems = {};
export function loadEmblems(classes) {
  for (const k in classes) { const im = new Image(); im.onload = () => { emblems[k] = im; }; im.src = 'data:image/svg+xml,' + encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" width="128" height="128" viewBox="0 0 52 52"><g fill="#fff">${classes[k].g}</g></svg>`); }
}
/* A banner on a pole at your back. The pole stays upright, the cloth blows out behind. */
function banner(cls, col) {
  const G = new THREE.Group(), pole = mesh(new THREE.CylinderGeometry(.03, .036, 1.75, 8), cloth({ color: '#8a5a2c' })), tip = mesh(new THREE.OctahedronGeometry(.09), cloth({ color: '#ffc531', metalness: .3, roughness: .4 })); pole.position.y = .62; tip.position.y = 1.56;
  const c = document.createElement('canvas'); c.width = 256; c.height = 128; const x = c.getContext('2d'); x.fillStyle = '#ffc531'; x.fillRect(0, 0, 256, 128); x.fillStyle = col; x.fillRect(0, 12, 256, 104);
  if (emblems[cls]) x.drawImage(emblems[cls], 34, 14, 100, 100); else { x.fillStyle = '#fff'; x.beginPath(); x.arc(84, 64, 32, 0, 7); x.fill(); }
  const map = new THREE.CanvasTexture(c); map.colorSpace = THREE.SRGBColorSpace; map.anisotropy = 4;
  const L = 1.35, g = new THREE.PlaneGeometry(L, 1, 18, 6), p = g.attributes.position, b = p.array.slice(), f = mesh(g, cloth({ map })); f.frustumCulled = false; G.add(pole, tip, f); G.position.set(0, .12, -.56); G.rotation.x = -.28;
  G.tick = ({ t, v }) => {
    for (let i = 0; i < p.count; i++) {
      const u = b[i * 3] / L + .5, y = b[i * 3 + 1], cut = u > .76 ? (u - .76) * 1.5 * (1 - Math.abs(y) / .5) : 0;                 // cut: the swallow tail
      p.setXYZ(i, Math.sin(u * 6.5 - t * (4 + 7 * v)) * .24 * u * (.4 + .6 * v) + u * .25, 1 + y * (1 - .2 * u) - u * u * .7 * (1 - v) + Math.sin(u * 5 - t * (3 + 6 * v) + 1) * .12 * u * v, -(u - cut * .8) * 2.2 * (.5 + .5 * v));
    }
    p.needsUpdate = true; g.computeVertexNormals();
  };
  return G;
}

/* ---------- Wraps: a band round the middle that the marble rolls inside, and a tail that follows the way you really went ---------- */
/* The tail's bones. The first point is held at your back, the rest are dragged along, wave in the wind of your speed, and rest on the floor when you stop. */
const STEP = 1 / 60;
class Rope {
  constructor(n, length) { this.n = n; this.gap = this.full = length / (n - 1); this.p = Array.from({ length: n }, () => new THREE.Vector3()); this.o = this.p.map(() => new THREE.Vector3()); this.fresh = true; this.acc = 0; }
  move(a, back, { dt, k, t, v, wind = 0, floor, trim = 1 }) {
    this.gap = this.full * trim;
    if (this.fresh || a.distanceToSquared(this.p[0]) > 16) { this.p.forEach((q, i) => { q.copy(a).addScaledVector(back, i * this.gap * k); this.o[i].copy(q); }); this.fresh = false; }      // new, or you were moved somewhere else
    this.p[0].copy(a); this.acc = Math.min(.1, this.acc + dt); while (this.acc >= STEP) { this.acc -= STEP; this.#step(a, back, k, t, v, wind, floor); }
  }
  #step(a, back, k, t, v, wind, floor) {
    const { p, o, n } = this, d = this.gap * k;
    for (let i = 1; i < n; i++) {
      const q = p[i], x = q.x, y = q.y, z = q.z, u = i / n, w = Math.sin(t * 10 - i * .62) * .034 * k * v * (.35 + u), f = wind * k * STEP * STEP;
      q.x += (x - o[i].x) * .9 + back.z * w + back.x * f; q.z += (z - o[i].z) * .9 - back.x * w + back.z * f;
      q.y += (y - o[i].y) * .86 - 7 * STEP * STEP * k * (1 - .85 * v) + (Math.sin(t * 8 - i * .55) * .016 + .006) * k * v; o[i].set(x, y, z);
    }
    for (let r = 0; r < 6; r++) {
      for (let i = 1; i < n; i++) { const A = p[i - 1], B = p[i], x = B.x - A.x, y = B.y - A.y, z = B.z - A.z, l = Math.hypot(x, y, z) || 1e-5, s = (l - d) / l, f = i === 1 ? 0 : .35, g = 1 - f; A.x += x * s * f; A.y += y * s * f; A.z += z * s * f; B.x -= x * s * g; B.y -= y * s * g; B.z -= z * s * g; }
      p[0].copy(a);
    }
    for (let i = 1; i < n; i++) { const g = floor(p[i].x, p[i].z) + .09 * k; if (p[i].y < g) p[i].y = g; }
  }
  at(u, out) { const f = Math.min(.9999, Math.max(0, u)) * (this.n - 1), i = Math.floor(f); return out.copy(this.p[i]).lerp(this.p[i + 1], f - i); }
}
/* A strip of cloth along a rope, twisting as it goes. */
function strip(rope, wide, colours, every) {
  const N = 44, P = new Float32Array(N * 12), C = [], I = [], E = new Float32Array((N + 1) * 6), g = new THREE.BufferGeometry(), c = colours.map(x => new THREE.Color(x)), a = new THREE.Vector3(), b = new THREE.Vector3(), s = new THREE.Vector3();
  for (let i = 0; i < N; i++) { const k = c[Math.floor(i / every) % c.length], q = i * 4; for (let j = 0; j < 4; j++) C.push(k.r, k.g, k.b); I.push(q, q + 1, q + 2, q + 1, q + 3, q + 2); }
  g.setAttribute('position', new THREE.BufferAttribute(P, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(C, 3)); g.setIndex(I); const m = mesh(g, cloth({ vertexColors: true })); m.frustumCulled = false;
  m.tick = ({ t, k }) => {
    for (let i = 0; i <= N; i++) {
      const u = i / N, tw = .45 + .6 * Math.sin(u * 6 - t * 6), w = wide * k * (.75 + .35 * u) / 2; rope.at(u, a); rope.at(Math.min(1, u + .03), b); if (i > N - 2) { b.copy(a); rope.at(u - .03, s); b.sub(s); } else b.sub(a);
      s.set(b.z, 0, -b.x); if (s.lengthSq() < 1e-8) s.set(1, 0, 0); s.normalize().multiplyScalar(Math.cos(tw) * w); s.y = Math.sin(tw) * w; E.set([a.x - s.x, a.y - s.y, a.z - s.z, a.x + s.x, a.y + s.y, a.z + s.z], i * 6);
    }
    for (let i = 0; i < N; i++) P.set(E.subarray(i * 6, i * 6 + 12), i * 12);
    g.attributes.position.needsUpdate = true; g.computeVertexNormals();
  };
  return m;
}
/* Many small copies of one shape in one draw call. `where` lists [place along the tail 0-1 or a fixed point, turn, size, colour]. */
const O = new THREE.Object3D(), Y = new THREE.Vector3(0, 1, 0), TMP = new THREE.Vector3();
function scatter(geo, mat, where, rope) {
  const m = new THREE.InstancedMesh(geo, mat, where.length); m.frustumCulled = false; m.castShadow = true;
  const put = k => { where.forEach(([at, turn, size], i) => { if (rope) rope.at(at, O.position); else O.position.copy(at); O.quaternion.copy(turn); O.scale.setScalar(size * k); O.updateMatrix(); m.setMatrixAt(i, O.matrix); }); m.instanceMatrix.needsUpdate = true; };
  where.forEach((w, i) => { if (w[3]) m.setColorAt(i, new THREE.Color(w[3])); }); if (rope) m.tick = ({ k }) => put(k); else put(1); return m;
}
const join = list => { // several shapes as one, so they draw together
  const P = [], N = [], C = [], c = new THREE.Color(); for (const [g0, colour] of list) { const g = g0.index ? g0.toNonIndexed() : g0; P.push(...g.attributes.position.array); N.push(...g.attributes.normal.array); c.set(colour || '#fff'); for (let i = 0; i < g.attributes.position.count; i++) C.push(c.r, c.g, c.b); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(C, 3)); return g;
};
const round = (a, r = .63, y = 0) => new THREE.Vector3(Math.sin(a) * r, y, Math.cos(a) * r), band = (...parts) => { const g = new THREE.Group(); g.add(...parts); g.rotation.x = .16; g.position.y = .02; return g; };
const out = v => new THREE.Quaternion().setFromUnitVectors(Y, v.clone().normalize()), any = i => new THREE.Vector3(Math.sin(i * 12.9), Math.sin(i * 78.2 + 1), Math.sin(i * 37.7 + 2)), part = i => { const x = Math.sin(i * 127.1 + 11.7) * 43758.5453; return x - Math.floor(x); };        // fixed scatter: never Math.random, see bits.js
const shiny = (o = {}) => new THREE.MeshStandardMaterial({ color: '#fff', metalness: .5, roughness: .25, ...o });

function scarf() {
  const c = ['#f0364f', '#fff3d8'], rope = new Rope(20, 3.7), ring = Array.from({ length: 16 }, (_, i) => [new THREE.TorusGeometry(.6, .1, 8, 4, Math.PI / 8).rotateX(Math.PI / 2).scale(1, 1.35, 1).rotateY(i * Math.PI / 8), c[i % 2]]);
  ring.push([new THREE.SphereGeometry(.16, 12, 9).translate(0, 0, -.68), c[0]]); return { up: [band(mesh(join(ring), cloth({ vertexColors: true })))], ropes: [[rope, 0]], world: [strip(rope, .56, c, 4)] };
}
function ribbons() {
  const c = ['#ffc531', '#5b8cff', '#f0364f'], ropes = c.map((_, i) => [new Rope(18, 3.6), i - 1]); return { up: [band(mesh(new THREE.TorusGeometry(.62, .05, 8, 48).rotateX(Math.PI / 2), shiny({ color: '#ffc531', metalness: .3 })))], ropes, world: ropes.map(([r], i) => strip(r, .24, [c[i]], 9)) };
}
function tinsel() {
  const cs = ['#ffc531', '#ffe48a', '#f0364f', '#ffd45a'], bs = ['#f0364f', '#5b8cff', '#fff3d8'], rope = new Rope(20, 3.7), spike = () => new THREE.ConeGeometry(.015, .2, 3).translate(0, .08, 0), glint = () => shiny({ emissive: '#5a3c00', emissiveIntensity: .55 }), ball = () => new THREE.SphereGeometry(.095, 12, 9), gloss = () => shiny({ metalness: .3, roughness: .15 });
  const ringS = Array.from({ length: 420 }, (_, i) => { const a = part(i) * 6.283; return [round(a, .62), out(any(i).multiplyScalar(.6).add(round(a, .5))), 1, cs[i % 4]]; }), tailS = Array.from({ length: 560 }, (_, i) => { const u = part(i + 900); return [u, out(any(i + 50)), 1.15 - .45 * u, cs[i % 4]]; });
  return { up: [band(scatter(spike(), glint(), ringS), scatter(ball(), gloss(), Array.from({ length: 7 }, (_, i) => [round(i * .9, .72, -.05), new THREE.Quaternion(), 1, bs[i % 3]])))], ropes: [[rope, 0]],
    world: [scatter(spike(), glint(), tailS, rope), scatter(ball(), gloss(), [.3, .62, .97].map((u, i) => [u, new THREE.Quaternion(), 1.05, bs[(i + 1) % 3]]), rope)] };
}
function flowers() {
  const cs = ['#ff8fc0', '#fff3d8', '#ffb03a'], rope = new Rope(20, 3.6), petal = new THREE.SphereGeometry(.085, 9, 6).scale(1, .35, .75).translate(.095, 0, 0), leaf = new THREE.SphereGeometry(.11, 8, 5).scale(1, .2, .5).translate(.1, 0, 0);
  const bloom = () => join([0, 1, 2, 3, 4].map(i => [petal.clone().rotateY(i * Math.PI * .4)])), eye = () => new THREE.SphereGeometry(.055, 8, 6).translate(0, .035, 0), leaves = () => join([.4, 2.7].map(a => [leaf.clone().rotateY(a)])), stem = '#3d8f3a';
  const ring = Array.from({ length: 14 }, (_, i) => { const a = i / 14 * Math.PI * 2; return [round(a, .68), out(round(a, 1, .55)), 1, cs[(i >> 1) % 3]]; }), tail = Array.from({ length: 17 }, (_, i) => [.05 + i * .058, new THREE.Quaternion().setFromEuler(new THREE.Euler(.3 * Math.sin(i * 2), i * 1.7, .3 * Math.cos(i * 3))), 1.05 - .28 * i / 17, cs[(i >> 1) % 3]]);
  const odd = l => l.filter((_, i) => i % 2).map(([a, b, c]) => [a, b, c]), even = l => l.filter((_, i) => i % 2 === 0), plain = l => even(l).map(([a, b, c]) => [a, b, c]);
  const set = (l, r) => [scatter(bloom(), cloth(), even(l), r), scatter(eye(), cloth({ color: '#ffc531' }), plain(l), r), scatter(leaves(), cloth({ color: '#58b84e' }), odd(l), r)];
  return { up: [band(mesh(new THREE.TorusGeometry(.63, .04, 8, 48).rotateX(Math.PI / 2), cloth({ color: stem })), ...set(ring))], ropes: [[rope, 0]], world: [strip(rope, .1, [stem, '#4aa344'], 3), ...set(tail, rope)] };
}

/* id: what it is made of. `up` parts hang on the upright group, `world` parts are drawn where their ropes really are. The ids are the ones in ITEMS. */
const MAKE = {
  cape_red: () => ({ up: [cape(edged('#d8263c', '#ffc531'))] }),
  cape_race: () => ({ up: [cape((i, j) => (i >> 1) + (j >> 1) & 1 ? '#f4f1ff' : '#1f1a45')] }),
  cape_royal: () => ({ up: [cape(edged('#6a35c9', '#fff3d8'))] }),
  banner: (cls, col) => ({ up: [banner(cls, col)] }),
  scarf, ribbons, tinsel, flowers
};
const scrap = o => { o.removeFromParent(); o.traverse(m => { m.geometry?.dispose(); m.material?.map?.dispose(); m.material?.dispose(); }); };
const BACK = new THREE.Vector3(), HOLD = new THREE.Vector3();
/** Builds what is worn and keeps it moving. `up` is a group at the marble's centre that never rolls, `world` the scene. */
export class Gear {
  constructor(up, world) { this.up = up; this.world = world; this.parts = []; this.ropes = []; this.key = ''; }
  set(ids, cls, col) {
    const key = [cls, ...ids].join(); if (key === this.key) return; this.key = key; for (const p of this.parts) scrap(p); this.parts = []; this.ropes = [];
    for (const id of ids) { const m = MAKE[id]?.(cls, col); if (!m) continue; for (const p of m.up || []) { this.up.add(p); this.parts.push(p); } for (const p of m.world || []) { this.world.add(p); this.parts.push(p); } this.ropes.push(...m.ropes || []); }
  }
  /** at: { t: seconds, dt, v: how fast you look, 0 to 1, k: size, floor(x, z): height there, wind: blows the tails back when you stand still, trim: shortens the tails so they fit a picture } */
  tick(at) {
    if (this.ropes.length) { const y = this.up.rotation.y; BACK.set(-Math.sin(y), 0, -Math.cos(y)); for (const [r, side] of this.ropes) { HOLD.copy(this.up.position).addScaledVector(BACK, .68 * at.k); HOLD.x += BACK.z * side * .3 * at.k; HOLD.z -= BACK.x * side * .3 * at.k; HOLD.y += .06 * at.k; r.move(HOLD, BACK, { ...at, t: at.t + side }); } }
    for (const p of this.parts) p.tick?.(at);
  }
}
