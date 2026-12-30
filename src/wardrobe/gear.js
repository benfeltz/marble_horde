/** Draws what the marble wears, from the items in the packs (packs.js, PACKS.md). Everything belongs to one of three groups:
 *  it rolls with the marble, it stays upright and turns to face the way you go, or it streams out behind. Looks only. */
import * as THREE from 'three';
import { ITEMS } from './packs.js';

const cloth = (o = {}) => new THREE.MeshStandardMaterial({ color: '#fff', roughness: .8, side: THREE.DoubleSide, ...o });
const mesh = (g, m) => { const o = new THREE.Mesh(g, m); o.castShadow = true; return o; };

/* A cape: held at the collar, blown back and lifted by speed `v` (0 to 1). `paint` picks the colour of each patch, unless there is a picture, `map`. */
function cape(paint, map) {
  const N = 20, M = 14, P = new Float32Array(N * M * 12), C = new Float32Array(N * M * 12), U = [], I = [], g = new THREE.BufferGeometry(), c = new THREE.Color(), V = new Float32Array((N + 1) * (M + 1) * 3);
  for (let j = 0, q = 0; j < M; j++) for (let i = 0; i < N; i++, q += 4) { c.set(map ? '#fff' : paint(i, j, N, M)); for (const [a, b] of [[i, j], [i + 1, j], [i, j + 1], [i + 1, j + 1]]) U.push(1 - a / N, 1 - b / M); for (let k = 0; k < 4; k++) C.set([c.r, c.g, c.b], (q + k) * 3); I.push(q, q + 1, q + 2, q + 1, q + 3, q + 2); }   // every patch has its own corners, so colours stay crisp
  g.setAttribute('position', new THREE.BufferAttribute(P, 3)); g.setAttribute('color', new THREE.BufferAttribute(C, 3)); g.setAttribute('normal', new THREE.BufferAttribute(new Float32Array(P.length), 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(U, 2)); g.setIndex(I);
  const m = mesh(g, cloth({ vertexColors: true, map })); m.frustumCulled = false; const nrm = g.attributes.normal, W = new Float32Array(V.length);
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
function banner(cls, col, { trim, pole: wood, map: art, staff }) {
  const G = new THREE.Group(); if (staff) G.add(staff); else { const pole = mesh(new THREE.CylinderGeometry(.03, .036, 1.75, 8), cloth({ color: wood })), tip = mesh(new THREE.OctahedronGeometry(.09), cloth({ color: trim, metalness: .3, roughness: .4 })); pole.position.y = .62; tip.position.y = 1.56; G.add(pole, tip); }
  const c = document.createElement('canvas'); c.width = 512; c.height = 256; const x = c.getContext('2d'); x.scale(2, 2); x.fillStyle = trim; x.fillRect(0, 0, 256, 128); x.fillStyle = col; if (art) { x.fillRect(0, 0, 256, 128); x.drawImage(art.image, 0, 0, 256, 128); } else x.fillRect(0, 12, 256, 104);      // the picture is see-through where the class colour goes
  if (emblems[cls]) x.drawImage(emblems[cls], 36, 18, 92, 92); else { x.fillStyle = '#fff'; x.beginPath(); x.arc(84, 64, 32, 0, 7); x.fill(); }
  const map = new THREE.CanvasTexture(c); map.colorSpace = THREE.SRGBColorSpace; map.anisotropy = 4;
  const L = 1.35, g = new THREE.PlaneGeometry(L, 1, 18, 6), p = g.attributes.position, b = p.array.slice(), f = mesh(g, cloth({ map })); f.frustumCulled = false; G.add(f); G.position.set(0, .12, -.56); G.rotation.x = -.28;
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
/* A strip of cloth along a rope, twisting as it goes. `map` is a picture repeated `times` along it, tinted by the colours. */
function strip(rope, wide, colours, every, map, times = 1) {
  const N = 44, P = new Float32Array(N * 12), C = [], U = [], I = [], E = new Float32Array((N + 1) * 6), g = new THREE.BufferGeometry(), c = colours.map(x => new THREE.Color(x)), a = new THREE.Vector3(), b = new THREE.Vector3(), s = new THREE.Vector3();
  for (let i = 0; i < N; i++) { const k = c[Math.floor(i / every) % c.length], q = i * 4; for (let j = 0; j < 4; j++) { C.push(k.r, k.g, k.b); U.push((i + (j >> 1)) / N * times, j & 1); } I.push(q, q + 1, q + 2, q + 1, q + 3, q + 2); }
  g.setAttribute('position', new THREE.BufferAttribute(P, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(C, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(U, 2)); g.setIndex(I); const m = mesh(g, cloth({ vertexColors: true, map })); m.frustumCulled = false;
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
const O = new THREE.Object3D(), Y = new THREE.Vector3(0, 1, 0);
function scatter(geo, mat, where, rope) {
  const m = new THREE.InstancedMesh(geo, mat, where.length); m.frustumCulled = false; m.castShadow = true;
  const put = k => { where.forEach(([at, turn, size], i) => { if (rope) rope.at(at, O.position); else O.position.copy(at); O.quaternion.copy(turn); O.scale.setScalar(size * k); O.updateMatrix(); m.setMatrixAt(i, O.matrix); }); m.instanceMatrix.needsUpdate = true; }; m.userData.shared = m.userData.dyed = true;
  where.forEach((w, i) => { if (w[3]) m.setColorAt(i, new THREE.Color(w[3])); }); if (rope) m.tick = ({ k }) => put(k); else put(1); return m;
}
/* The band goes round the middle and tips with the marble. `pieces` are small meshes spread round it, or along a tail. */
const out = v => new THREE.Quaternion().setFromUnitVectors(Y, v.clone().normalize()), any = i => new THREE.Quaternion().setFromUnitVectors(Y, new THREE.Vector3(Math.sin(i * 12.9), Math.sin(i * 78.2 + 1), Math.sin(i * 37.7 + 2)).normalize());        // fixed scatter: never Math.random, see bits.js
const spin = i => new THREE.Quaternion().setFromEuler(new THREE.Euler(.3 * Math.sin(i * 4), i * 3.4, .3 * Math.cos(i * 6)));
function spread(p, dye, rope) {
  const { count = 1, colours, lay = 'any', size = 1, radius = .63, y = 0, rise = 0, start = 0, from = 0, to = 1 } = p, [s0, s1] = Array.isArray(size) ? size : [size, size];
  return Array.from({ length: count }, (_, i) => {
    const a = (i + start) / count * Math.PI * 2, v = new THREE.Vector3(Math.sin(a), 0, Math.cos(a)), u = count > 1 ? i / (count - 1) : 0;
    return [rope ? from + (to - from) * u : v.clone().multiplyScalar(radius).setY(y), lay === 'out' ? out(v.clone().setY(rise)) : lay === 'spin' ? spin(i) : any(i), s0 + (s1 - s0) * u, colours && dye(colours[i % colours.length])];
  });
}
function wrap(it, { closet, col, dye }) {
  const { band = {}, tails } = it, ring = new THREE.Group(), ropes = [], world = [], scattered = (list, rope) => (list || []).map(p => { const g = closet.piece(it, p.mesh); return g && scatter(g.geometry, g.material, spread(p, dye, rope), rope); }).filter(Boolean);
  const m = band.mesh && closet.model(it, band.mesh, col); if (m) ring.add(m); ring.add(...scattered(band.pieces), new THREE.Object3D()); ring.rotation.x = .16; ring.position.y = .02;
  for (const { length, side = 0, cloth: c, pieces } of tails) { const r = new Rope(20, length); ropes.push([r, side]); if (c) world.push(strip(r, c.width, c.colours.map(dye), c.stripe || 4, closet.picture(it, c.picture), c.repeat)); world.push(...scattered(pieces, r)); }
  return { up: [ring], ropes, world };
}

/* ---------- Inside: the marble turns to glass and carries something that rolls with it ---------- */
/* Two shells. The far one is solid colour, so nothing behind the marble shows through and it sorts like the plain marble; the near one is only rim and shine. `hot` is the glow of a smash: it burns round the rim, so your class's colour stays clean in the middle. */
const glass = (col, far, fire = '#000') => new THREE.ShaderMaterial({ transparent: !far, depthWrite: far, side: far ? THREE.BackSide : THREE.FrontSide, uniforms: { c: { value: new THREE.Color(col) }, hot: { value: 0 }, fire: { value: new THREE.Color(fire) }, beat: { value: 0 } },
  vertexShader: 'varying vec3 n,v;void main(){vec4 p=modelViewMatrix*vec4(position,1.);n=normalMatrix*normal;v=-p.xyz;gl_Position=projectionMatrix*p;}',
  fragmentShader: `uniform vec3 c,fire;uniform float hot,beat;varying vec3 n,v;void main(){vec3 N=normalize(n),E=normalize(v);float d=abs(dot(N,E)),f=pow(1.-d,2.2);float h=min(1.,hot*1.6);vec3 k=mix(c,vec3(1.,.2,.05),h*smoothstep(.75,.25,d));
  ${far ? 'gl_FragColor=vec4(k*(.34+.55*(1.-d))+fire*beat*d*d,1.);' : 'float s=pow(max(dot(N,normalize(normalize(vec3(-.45,.75,.6))+E)),0.),70.)+.35*smoothstep(.93,.97,dot(N,normalize(vec3(.5,-.55,.6))));gl_FragColor=vec4(mix(k*1.25+.12*f,vec3(1.),clamp(s,0.,1.)),clamp(.03+.8*f+s+.5*h*smoothstep(.75,.3,d),0.,1.));'}
  #include <colorspace_fragment>
  }` });
/** Two knocks and a rest, 0 to 1. @param {number} t seconds */
const heartbeat = t => { const p = t * 1.1 % 1; return Math.max(Math.exp(-90 * (p - .12) ** 2), .7 * Math.exp(-90 * (p - .38) ** 2)); };
/* `mesh` rolls along inside; if it `burns`, it stays upright, beats like a heart and lights the glass in that colour. `pulse` is one mesh opening and fading in several places, one after another, like fireworks. */
function inGlass(it, { closet, col, dye }) {
  const near = new THREE.Mesh(new THREE.SphereGeometry(.6, 32, 20), glass(col, false)), roll = [near], m = it.mesh && closet.model(it, it.mesh, col), { mesh: pm, at = [], speed = .7 } = it.pulse || {}, shell = glass(col, true, it.burns); near.renderOrder = 4;
  if (m) { m.traverse(x => { x.castShadow = false; }); if (!it.burns) roll.push(m); else m.tick = ({ t }) => { const b = heartbeat(t); m.scale.setScalar(1 + .09 * b); shell.uniforms.beat.value = .55 + .75 * b; }; }
  at.forEach(([x, y, z, c], k) => {
    const g = closet.piece(it, pm); if (!g) return; const b = new THREE.Mesh(g.geometry, g.material); b.userData.shared = b.userData.dyed = true; b.material.color.set(dye(c)); b.position.set(x, y, z);
    b.tick = ({ t }) => { const p = (t * speed + k * .21) % 1; b.scale.setScalar(p < .8 ? .15 + 1.05 * Math.sqrt(p / .8) : 1.2 * (1 - p) / .2 + .001); }; roll.push(b);
  });
  return { shell, roll, up: m && it.burns ? [m] : [] };
}

/* One builder per kind. `up` parts hang on the upright group, `world` parts are drawn where their ropes really are, `roll` parts turn with the marble and `shell` replaces its skin. */
const MAKE = {
  mesh: (it, { closet, col }) => ({ up: [closet.model(it, it.mesh, col)].filter(Boolean) }),
  cape: (it, { closet, col, dye }) => ({ up: [cape(it.checks ? (i, j) => dye(it.checks[((i >> 1) + (j >> 1)) % it.checks.length]) : edged(dye(it.colour), dye(it.trim)), closet.picture(it, it.picture)), it.mesh && closet.model(it, it.mesh, col)].filter(Boolean) }),
  banner: (it, { closet, cls, col, dye }) => ({ up: [banner(cls, it.colour ? dye(it.colour) : col, { trim: dye(it.trim || '#ffc531'), pole: dye(it.pole || '#8a5a2c'), map: closet.picture(it, it.picture), staff: it.mesh && closet.model(it, it.mesh, col) })] }),
  wrap, glass: inGlass
};
/* Meshes from a pack are shared by every copy, so only what was made for this one is thrown away. */
const scrap = o => { o.removeFromParent(); o.traverse(m => { const s = m.userData.shared; if (!s) m.geometry?.dispose(); if (!s || m.userData.dyed) { if (!s && m.material?.map?.isCanvasTexture) m.material.map.dispose(); m.material?.dispose(); } if (m.isInstancedMesh) m.dispose(); }); };

/* Drawn after the boost ring, so the ring stays behind. Every part needs it: an inner group starts the order again. */
const over = o => { o.traverse(p => { p.renderOrder = 3; }); return o; };

/** The hat on its own group, because it leans and lifts off. `on` is the id being shown. */
/** How far back a 26 degree camera must stand, and how high it must look, to show the marble and everything up to `top`, with `room` below the middle. Never closer than asked. */
export const frame = (top, far, aim, room = .72) => { far = Math.max(far, (top + room) / .462); return [far, Math.max(aim, top + .06 - far * .231)]; };
export class Rack {
  constructor(group, closet) { this.group = group; this.closet = closet; this.on = this.part = null; this.key = ''; this.top = 0; }
  set(id, cls, col) {
    const key = id ? id + cls : ''; if (key === this.key || id && !this.closet.ready(id)) return; this.key = key; this.on = id; if (this.part) scrap(this.part); this.part = null; this.top = 0; if (!id) return;
    const it = ITEMS[id]; this.part = it && this.closet.model(it, it.mesh, col) || mesh(new THREE.SphereGeometry(.48, 22, 9, 0, Math.PI * 2, 0, Math.PI / 2), cloth({ color: col })); this.top = .4 + new THREE.Box3().setFromObject(this.part).max.y; this.group.add(over(this.part));      // a plain cap when the real one is missing
  }
}
const BACK = new THREE.Vector3(), HOLD = new THREE.Vector3();
/** Builds what is worn and keeps it moving. `up` is a group at the marble's centre that never rolls, `world` the scene, `ball` the marble itself. */
export class Gear {
  constructor(up, world, ball, closet) { this.closet = closet; this.up = up; this.world = world; this.ball = ball; this.skin = ball.material; this.glass = []; this.parts = []; this.ropes = []; this.key = ''; }
  /* What isn't loaded yet is left off, and goes on by itself a moment later. */
  set(ids, cls, col) {
    ids = ids.filter(id => this.closet.ready(id) && ITEMS[id]); const key = [cls, ...ids].join(); if (key === this.key) return; this.key = key; for (const p of this.parts) scrap(p); this.parts = []; this.ropes = []; this.glass = [];
    const kit = { closet: this.closet, cls, col, dye: c => c === 'class' ? col : c };
    if (this.ball.material !== this.skin) { this.ball.material.dispose(); this.ball.material = this.skin; }
    for (const id of ids) { const m = MAKE[ITEMS[id].kind || 'mesh'](ITEMS[id], kit); for (const p of m.up || []) { this.up.add(over(p)); this.parts.push(p); } for (const p of m.world || []) { this.world.add(over(p)); this.parts.push(p); } this.ropes.push(...m.ropes || []);
      for (const p of m.roll || []) { this.ball.add(p); this.parts.push(p); if (p.material?.uniforms?.hot) this.glass.push(p.material); } if (m.shell) { this.ball.material = m.shell; this.glass.push(m.shell); }
    }
  }
  /** The marble was put somewhere else: start the tails afresh there instead of dragging them over. */
  moved() { for (const [r] of this.ropes) r.fresh = true; }
  /** at: { t: seconds, dt, v: how fast you look, 0 to 1, k: size, floor(x, z): height there, wind: blows the tails back when you stand still, hot: how red the marble glows, trim: shortens the tails so they fit a picture } */
  tick(at) {
    for (const g of this.glass) g.uniforms.hot.value = at.hot || 0;
    if (this.ropes.length) { const y = this.up.rotation.y; BACK.set(-Math.sin(y), 0, -Math.cos(y)); for (const [r, side] of this.ropes) { HOLD.copy(this.up.position).addScaledVector(BACK, .68 * at.k); HOLD.x += BACK.z * side * .3 * at.k; HOLD.z -= BACK.x * side * .3 * at.k; HOLD.y += .06 * at.k; r.move(HOLD, BACK, { ...at, t: at.t + side }); } }
    for (const p of this.parts) p.tick?.(at);
  }
}
