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

/* id: what it is made of. `up` parts hang on the upright group. The ids are the ones in ITEMS. */
const MAKE = {
  cape_red: () => ({ up: [cape(edged('#d8263c', '#ffc531'))] }),
  cape_race: () => ({ up: [cape((i, j) => (i >> 1) + (j >> 1) & 1 ? '#f4f1ff' : '#1f1a45')] }),
  cape_royal: () => ({ up: [cape(edged('#6a35c9', '#fff3d8'))] }),
  banner: (cls, col) => ({ up: [banner(cls, col)] })
};
const scrap = o => { o.removeFromParent(); o.traverse(m => { m.geometry?.dispose(); m.material?.map?.dispose(); m.material?.dispose(); }); };
/** Builds what is worn and keeps it moving. `up` is a group at the marble's centre that never rolls. */
export class Gear {
  constructor(up) { this.up = up; this.parts = []; this.key = ''; }
  set(ids, cls, col) {
    const key = [cls, ...ids].join(); if (key === this.key) return; this.key = key; for (const p of this.parts) scrap(p); this.parts = [];
    for (const id of ids) { const m = MAKE[id]?.(cls, col); if (!m) continue; for (const p of m.up || []) { this.up.add(p); this.parts.push(p); } }
  }
  /** at: { t: seconds, dt, v: how fast you look, 0 to 1 } */
  tick(at) { for (const p of this.parts) p.tick?.(at); }
}
