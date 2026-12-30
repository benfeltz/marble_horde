// Draws what enemies throw and mark on the ground. Looks only: the rules are in attacks.js and bombs.js.
import * as THREE from 'three';
import * as attacks from './attacks.js';
import * as bombs from './bombs.js';
import { AIM } from '../kinds/turret.js';
import { LINE } from '../kinds/minotaur.js';
import { flatMesh } from '../flat-mesh.js';

/** @typedef {Readonly<import('../../../types/attacks').Attack>} Attack */

const SPIT = new THREE.Color('#0b6e64');
const BOLT = new THREE.Color('#f0364f');
const RETURNED = new THREE.Color('#2447e0'); // your shield sent it back
const WOBBLE = [0, 1, 0, 2]; // pictures of spit, in turn
const lie = g => g.rotateX(-Math.PI / 2);

/** A ring with an opening, facing +z. */
function openRing() {
  const open = 0.77; // half the opening, radians
  return lie(new THREE.RingGeometry(0.94, 1, 64, 1, Math.PI / 2 + open, Math.PI * 2 - 2 * open)).rotateY(Math.PI);
}

function solid(scene, geometry, color, max) {
  const mesh = new THREE.InstancedMesh(geometry, new THREE.MeshBasicMaterial({ color }), max);
  mesh.frustumCulled = false;
  mesh.count = 0;
  scene.add(mesh);
  return mesh;
}

const at = new THREE.Object3D(); // scratch
const trail = new THREE.Vector3();
const unturn = new THREE.Quaternion();

/** Add one more, where `at` is. Returns its number, or -1 when there is no room. */
function put(mesh) {
  if (mesh.count >= mesh.instanceMatrix.count) return -1;
  at.updateMatrix();
  mesh.setMatrixAt(mesh.count, at.matrix);
  return mesh.count++;
}

export class AttackArt {
  #groundY;
  #rim;
  #fill;
  #line;
  #flames;
  #rings;
  #last = new WeakMap(); // per spit: where it was drawn last, and which way its drips point

  constructor({ scene, groundY }) {
    this.#groundY = groundY;
    const red = { color: '#ff3b52', opacity: 0.45, max: 60 };
    this.#rim = flatMesh(scene, lie(new THREE.RingGeometry(0.88, 1, 36)), { ...red, color: '#ff4d62', opacity: 1 });
    this.#fill = flatMesh(scene, lie(new THREE.CircleGeometry(1, 30)), red);
    const plank = lie(new THREE.PlaneGeometry(1, 1)).translate(0, 0, 0.5);
    this.#line = flatMesh(scene, plank, { ...red, opacity: 0.55, max: 40 });
    this.shots = solid(scene, new THREE.SphereGeometry(0.34, 12, 8), '#ffffff', 160);
    this.shots.setColorAt(0, SPIT); // makes room for colours
    this.#flames = solid(scene, new THREE.ConeGeometry(0.42, 1.1, 7).translate(0, 0.5, 0), '#d6003c', 90);
    this.#rings = flatMesh(scene, openRing(), { color: '#f0364f', opacity: 0.9, max: 8 });
  }

  /** `painted`: spit has its picture, drawn by `drawSpit`, so it needs no ball here. */
  draw({ enemies, time, painted }) {
    const meshes = [this.#rim, this.#fill, this.#line, this.shots, this.#flames, this.#rings];
    for (const m of meshes) m.count = 0;
    for (const a of attacks.views()) this.#drawAttack(a, time, painted);
    for (const b of bombs.views()) this.#blot(b.x, b.y, b.z, b.r, b.t / b.T);
    for (const e of enemies) this.#aim(e);
    for (const m of meshes) m.instanceMatrix.needsUpdate = true;
    this.shots.instanceColor.needsUpdate = true;
  }

  /** @param {Attack} a */
  #drawAttack(a, time, painted) {
    if (a.k === 'ring') return this.#ring(a);
    if (a.k === 'zone' && a.t >= a.T) return this.#fire(a, time);
    if (a.k !== 'bolt') {
      const [x, z] = a.k === 'lob' ? [a.tx, a.tz] : [a.x, a.z];
      this.#blot(x, this.#groundY(x, z), z, a.r, Math.min(1, a.t / a.T));
    }
    if (a.k === 'bolt' || (a.k === 'lob' && !painted)) this.#ball(a);
  }

  /** Where it lands: a rim, filling up as time runs out. `full`: 0 to 1. */
  #blot(x, y, z, r, full) {
    at.rotation.set(0, 0, 0);
    at.position.set(x, y + 0.12, z);
    at.scale.set(r, 1, r);
    put(this.#rim);
    at.scale.set(r * full, 1, r * full);
    put(this.#fill);
  }

  /** Five flames that shrink as it burns out. @param {Attack} a */
  #fire(a, time) {
    const left = a.life + a.T - a.t;
    for (let i = 0; i < 5; i++) {
      const turn = i * 1.257 + a.x;
      const out = i ? a.r * 0.62 : 0;
      at.position.set(a.x + Math.cos(turn) * out, this.#groundY(a.x, a.z), a.z + Math.sin(turn) * out);
      at.rotation.set(0, turn, Math.sin(time * 15 + i) * 0.14);
      at.scale.setScalar(1.5 * Math.min(1, left * 3, (a.t - a.T) * 6 + 0.1));
      put(this.#flames);
    }
  }

  /** @param {Attack} a */
  #ring(a) {
    if (a.t <= 0) return;
    const reached = a.t * a.v;
    at.position.set(a.x, this.#groundY(a.x, a.z) + 0.25, a.z);
    at.rotation.set(0, a.gap, 0);
    at.scale.set(reached, 1, reached);
    put(this.#rings);
  }

  /** @param {Attack} a */
  #ball(a) {
    if (a.t < 0) return;
    at.position.set(a.x, a.y, a.z);
    at.rotation.set(0, 0, 0);
    at.scale.setScalar(a.k === 'lob' ? 1.25 : 0.85);
    const i = put(this.shots);
    if (i >= 0) this.shots.setColorAt(i, a.back ? RETURNED : a.k === 'lob' ? SPIT : BOLT);
  }

  /** The line an enemy is about to shoot or charge along. */
  #aim(e) {
    const boss = e.kind === 'boss' && e.st === 'aim';
    if (!boss && !(e.wind > 0 && !e.mode)) return;
    const charges = e.kind === 'minotaur' || e.self;
    at.position.set(e.x, e.y + 0.12, e.z);
    at.rotation.set(0, boss ? Math.atan2(e.ux, e.uz) : Math.atan2(e.ax, e.az), 0);
    if (boss) at.scale.set(3.2, 1, e.b.move === 'charge' ? 26 : 12);
    else at.scale.set(charges ? 1.7 : 0.25 + 0.5 * (1 - e.wind / AIM), 1, charges ? (e.len ?? LINE) : 17);
    put(this.#line);
  }

  /** Toad spit wobbles as it flies, with its drips trailing behind. `sheet`: a SpriteSheet that is being filled. */
  drawSpit(sheet, time, facing) {
    for (const a of attacks.views()) {
      if (a.k !== 'lob' || a.t < 0) continue;
      at.position.set(a.x, a.y, a.z);
      const picture = WOBBLE[(time * 11 + a.tx * 3) & 3];
      const [tint, amount] = a.back ? [RETURNED, 0.7] : [null, 0];
      sheet.pin(picture, 1, at.position, 1.45, 1.45, facing, this.#turnOf(a, facing), tint, amount);
    }
  }

  /** @param {Attack} a */
  #turnOf(a, facing) {
    const last = this.#last.get(a) || { x: a.x, y: a.y - 0.1, z: a.z, turn: 0 };
    trail.set(a.x - last.x, a.y - last.y, a.z - last.z).applyQuaternion(unturn.copy(facing).invert());
    const turn = trail.x || trail.y ? Math.atan2(trail.y, trail.x) + Math.PI : last.turn;
    this.#last.set(a, { x: a.x, y: a.y, z: a.z, turn });
    return turn;
  }
}
