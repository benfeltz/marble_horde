// Draws vines, webs, flat walls, mud and ice, and the arrow while a web holds you. Looks only: the rules are in src/world/.
import * as THREE from 'three';
import { clamp } from '../util.js';
import * as level from '../world/level.js';
import * as sling from '../world/sling.js';
import { spotOf, swing } from '../world/surfaces.js';

/* A picture bent over the wall: hung on the tall walls, draped across the low ones so it never hides the marble. [metres into the room, height] */
const TALL = [[0.8, -0.2], [0.35, 0.9], [-0.05, 1.9], [-0.4, 2.8]]; // prettier-ignore
const LOW = [[0.55, 0.1], [0.1, 0.85], [-0.7, 1.05], [-1.7, 0.7]]; // prettier-ignore
const COLS = 24;

const positions = a => new THREE.Float32BufferAttribute(a, 3);

/** A point `t` metres along a wall, `d` into the room and `h` above `y`. */
const wallPoint = (s, y, t, d, h) => (s.a === 'x' ? [s.at + d * s.in, y + h, t] : [t, y + h, s.at + d * s.in]);

/** A brass edging says: flat wall, no bank. */
function edging(s, y) {
  const corners = [[s.from, 0.02], [s.to, 0.02], [s.to, 0.42], [s.from, 0.02], [s.to, 0.42], [s.from, 0.42]]; // prettier-ignore
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', positions(corners.flatMap(([t, d]) => wallPoint(s, y, t, d, 0.05))));
  return new THREE.Mesh(g, new THREE.MeshBasicMaterial({ color: '#b98a3e', side: THREE.DoubleSide }));
}

/** `look`: its picture, how the picture is tinted, and its colour without one. `grows`: it stands on the wall's foot, so on a low wall, which you see from behind, it has to be turned round. @typedef {{map: THREE.Texture | null, tint: string, plain: string, grows?: boolean}} Look */

/** @param {import('../../types/world').Strip} s @param {number} y @param {Look} look */
function hanging(s, y, { map, tint, plain, grows }) {
  const a = s.from - 1.2;
  const b = s.to + 1.2;
  const points = [];
  const uv = [];
  const index = [];
  const isTurned = grows && s.in < 0;
  (s.in > 0 ? TALL : LOW).forEach(([d, h], r) => {
    for (let c = 0; c <= COLS; c++) {
      points.push(...wallPoint(s, y, a + ((b - a) * c) / COLS, d, h));
      uv.push(c / COLS, isTurned ? 1 - r / 3 : r / 3);
      const k = r * (COLS + 1) + c;
      if (r && c) index.push(k - COLS - 2, k - COLS - 1, k, k - COLS - 2, k, k - 1);
    }
  });
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', positions(points));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(index);
  const look = { map, color: map ? tint : plain, transparent: true, alphaTest: 0.05, side: THREE.DoubleSide };
  const mesh = new THREE.Mesh(g, new THREE.MeshBasicMaterial(look));
  mesh.renderOrder = 2;
  return { s, mesh, rest: points, bent: false };
}

/** Mud or ice, laid over the ground. */
function puddle(w, map, color, groundY) {
  const g = new THREE.PlaneGeometry(w.r * 2.1, w.r * 2.1, 24, 24).rotateX(-Math.PI / 2).rotateY(w.x);
  const p = g.attributes.position;
  const edge = level.size() / 2 - 0.1;
  for (let i = 0; i < p.count; i++)
    p.setY(i, groundY(clamp(w.x + p.getX(i), -edge, edge), clamp(w.z + p.getZ(i), -edge, edge)) + 0.13);
  const mesh = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ map, color, transparent: true, depthWrite: false }));
  mesh.position.set(w.x, 0, w.z);
  mesh.renderOrder = 1;
  return mesh;
}

function newArrow() {
  const g = new THREE.BufferGeometry().setAttribute('position', positions([-0.4, 0, 0, 0.4, 0, 0, 0, 0, 1]));
  const look = { color: '#ffc531', transparent: true, opacity: 0.95, depthWrite: false, side: THREE.DoubleSide };
  const mesh = new THREE.Mesh(g, new THREE.MeshBasicMaterial(look));
  mesh.visible = false;
  mesh.renderOrder = 3;
  return mesh;
}

/** It gives where you hit it: `k` metres into the room at that spot, less further along. */
function bend({ s, mesh, rest }, k) {
  const p = mesh.geometry.attributes.position;
  const [across, along] = s.a === 'x' ? [0, 2] : [2, 0];
  const spot = spotOf(s);
  for (let i = 0; i < p.count; i++) {
    const t = (rest[i * 3 + along] - spot) / 1.5;
    p.array[i * 3 + across] = rest[i * 3 + across] + s.in * k * Math.exp(-t * t);
  }
  p.needsUpdate = true;
}

export class TerrainArt {
  /** `groundY(x, z)` is the height to draw things at. */
  constructor({ scene, assets, groundY }) {
    this.scene = scene;
    this.assets = assets;
    this.groundY = groundY;
    this.meshes = [];
    this.hangings = [];
    this.puddles = [];
    this.arrow = newArrow();
    scene.add(this.arrow);
  }

  add(mesh) {
    this.scene.add(mesh);
    this.meshes.push(mesh);
    return mesh;
  }

  /** Replace everything with what this level has. */
  dress() {
    for (const m of this.meshes) {
      this.scene.remove(m);
      m.geometry.dispose();
      m.material.dispose();
    }
    this.meshes = [];
    const art = id => this.assets.texture('sprite.' + id);
    this.hangings = [];
    const web = { map: art('webwall'), tint: '#d4d5e0', plain: '#dfe6f5' };
    const mushrooms = level.isDark() && art('mushrooms');
    const bouncy = mushrooms
      ? { map: mushrooms, tint: '#ffffff', plain: '', grows: true }
      : { map: art('vinewall'), tint: '#d4d5e0', plain: '#5fae2e' };
    for (const s of level.strips()) {
      const mid = (s.from + s.to) / 2;
      const inside = s.at + s.in * 0.2;
      const y = s.a === 'x' ? this.groundY(inside, mid) : this.groundY(mid, inside);
      if (s.vine || s.web) this.hangings.push(hanging(s, y, s.web ? web : bouncy));
      else this.add(edging(s, y));
    }
    for (const h of this.hangings) this.add(h.mesh);
    const lay = (w, map, color) => this.add(puddle(w, map, color, this.groundY));
    const [mud, ice] = [art('mud'), art('ice')];
    this.puddles = level.muds().map(w => ({ w, mesh: lay(w, mud, mud ? '#c4bfd0' : '#6b4223') }));
    for (const w of level.ices()) lay(w, ice, ice ? '#dfe4f2' : '#bfeaf7');
  }

  /** `M` is the marble, `R` its radius, `push` where you steer. */
  draw(time, M, R, push) {
    const held = sling.isHeld();
    for (const h of this.hangings) {
      const pulled = held && sling.wall().web === h.s ? -0.75 * Math.sin(sling.stretch() * 1.57) : 0;
      const k = pulled || swing(h.s, time) * 0.9;
      if (k || h.bent) bend(h, k);
      h.bent = !!k;
    }
    for (const { w, mesh } of this.puddles) {
      const k = 1 + Math.sin(time * 1.6 + w.x) * 0.012;
      mesh.scale.set(k, 1, k);
    }
    this.arrow.visible = held;
    if (held) this.drawArrow(M, R, push);
  }

  drawArrow(M, R, push) {
    const [x, z] = sling.aim(push);
    const u = sling.stretch();
    this.arrow.material.color.set(u < 1 ? '#ffc531' : '#ff7a1a');
    this.arrow.position.set(M.x + x * 0.9, M.y - R + 0.12, M.z + z * 0.9);
    this.arrow.rotation.y = Math.atan2(x, z);
    this.arrow.scale.set(1, 1, 1.5 + 4 * u);
  }
}
