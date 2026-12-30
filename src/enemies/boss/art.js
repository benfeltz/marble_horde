// Draws bosses. The body shows the move, and every other trait is something it wears or carries. Looks only: how it fights is in boss.js.
import * as THREE from 'three';
import { SpriteSheet, hop, stride, viewOf } from '../../sprites.js';
import { clamp } from '../../util.js';
import { BossBodies } from './body-3d.js';
import { isMad } from './boss.js';
import { HIT, ICE } from '../tints.js';
import { TRAITS } from './traits.js';

/** @typedef {import('../../../types/enemies').Boss} Boss */
/** This frame: seconds of game time, seconds since the last picture, and whether everything is frozen. `isOpen`: whether a hit would hurt it now. @typedef {{time: number, dt: number, frozen: boolean, facing: THREE.Quaternion, calm?: boolean, isOpen: (e: Boss) => boolean}} Now */
/** `frame` of the sheet, metres `up`, radians it leans or rolls by, `flip`: -1 mirrors it, `side`: 1 or -1 when seen from the side. @typedef {{frame: number, up: number, turn: number, flip: number, view: number, side: number}} Pose */

/** Per move: a row in the sheet. `top` of the head for each frame, how far forward the `head` is from the side, height and width of the `neck`, all in body heights. */
const BODY = {
  charge: { row: 0, top: [0.84, 0.8, 0.8], head: 0.15, neck: [0.48, 0.62] },
  hop: { row: 1, top: [0.88, 0.76, 1.2], head: 0.14, neck: [0.27, 0.84] },
  roll: { row: 2, top: [0.95, 0.95, 0.84], head: 0, neck: [0.42, 1.02] },
  blink: { row: 3, top: [0.95, 0.95, 0.95], head: 0, neck: [0.42, 0.72] },
  throw: { row: 4, top: [0.95, 0.95, 0.8], head: 0.1, neck: [0.62, 0.5] },
  flow: { row: 5, top: [0.9, 0.86, 0.36], head: 0.06, neck: [0.42, 0.8] },
};
/** In the sheet of things it wears: attacks in row 0, weaknesses in 1, twists in 2, and a skeleton's loose skull. */
const PART = { front: 0, target: 1, collar: 2, star: 3 };
const column = (list, kind) => Object.keys(TRAITS[list]).indexOf(kind);

const STEEL = new THREE.Color('#8f9bb5');
const MAD = new THREE.Color('#ff3a1a');
const SKULL = { cell: [0, 3], size: 0.36, up: 0.24, spin: 11 }; // in body heights, radians a second
const MOST_SHIELDS = 3;
const GOLD = new THREE.Color('#ffb400');
const FLAT = 3; // that colour all over
const EDGE = { width: 0.034, behind: 0.06 }; // in body heights
const CORNERS = [[1, 1], [1, -1], [-1, 1], [-1, -1]]; // prettier-ignore

const isBusy = e => e.st === 'wind' || e.st === 'cast';
const isDazed = e => e.st === 'dizzy' || e.st === 'thrown';
const isWave = e => e.st === 'flow' || e.st === 'rise';
const isRolling = e => e.b.move === 'roll' && e.st === 'run';

/* ---------- Poses ---------- */

/** One picture of a step, mirrored for the other foot. @param {number} step */
const twoStep = step => ({ frame: step ? 1 : 0, flip: step === 2 ? -1 : 1 });

/** Which frame, and how far up, by move. `step`: the walking frame, 0 while it stands. */
const FRAME = {
  charge(e, { time }, step) {
    return { frame: e.st === 'aim' ? (time * 7) & 1 : step }; // paws the ground, then runs
  },
  hop(e, now, step, walking) {
    if (e.st === 'leap') return { frame: 1 - e.tm / e.T < 0.1 ? 1 : 2 };
    if (isBusy(e)) return { frame: 1 };
    const [frame, up] = walking ? hop(e.wk) : [0, 0];
    return { frame, up };
  },
  roll(e, now, step) {
    if (e.st === 'run' || e.st === 'aim') return { frame: 2 };
    return twoStep(step);
  },
  blink(e, { time }) {
    const frame = isBusy(e) ? 2 : Math.sin(time * 4) > 0 ? 1 : 0;
    return { frame, up: 0.5 + 0.25 * Math.sin(time * 2.6) };
  },
  throw: (e, now, step) => (e.st === 'thrown' ? { frame: 2 } : twoStep(step)),
  flow: (e, now, step) => (isWave(e) ? { frame: 2 } : twoStep(step)),
};

/** @param {Boss} e @param {Now} now @param {number} tall @returns {Pose} */
function poseOf(e, now, tall) {
  const { move } = e.b;
  const step = stride(e, now.dt, (e.st === 'run' ? 1.5 : 0.75) * e.s);
  const walking = !e.mode && e.still < 0.1 && e.st !== 'leap';
  const look = e.mode ? { frame: move === 'hop' ? 2 : 1 } : FRAME[move](e, now, walking ? step : 0, walking);
  const view = isRolling(e) ? 0 : viewOf(e.face, e.vw);
  const side = view % 2 ? (view === 1 ? 1 : -1) : 0;
  e.vw = view;
  e.roll = isRolling(e) ? rolledOn(e, now.dt, tall) : 0;
  const turn = turnOf(e, now.time, walking && !side);
  return { up: 0, ...look, flip: side ? 1 : (look.flip ?? 1), turn, view, side };
}

/** As far as the ground it covers. */
function rolledOn(e, dt, tall) {
  const way = e.ux - e.uz < 0 ? -1 : 1;
  return (e.roll || 0) - ((dt * 12.5) / (0.42 * tall)) * way;
}

/** `rocks`: walking towards you or away, so it can rock from foot to foot. */
function turnOf(e, time, rocks) {
  const { move } = e.b;
  if (e.mode) return e.t * 6;
  if (isRolling(e)) return e.roll;
  if (e.st === 'dizzy') return Math.sin(time * 7) * 0.12;
  if (e.st === 'aim' && move === 'roll') return Math.sin(time * 30) * 0.06;
  if (rocks && move !== 'hop' && move !== 'blink') return Math.cos((Math.PI / 2) * (e.wk - 0.5)) * 0.06;
  return 0;
}

/** Colour, and how much of it. 2 is a white flash. @returns {[THREE.Color | null, number]} */
function tintOf(e, { time, frozen }) {
  if (e.flash > 0) return [HIT, 2];
  if (frozen) return [ICE, 0.6];
  if (isMad(e)) return [MAD, 0.4 + 0.2 * Math.sin(time * 12)];
  return e.b.weak === 'thick' ? [STEEL, 0.42] : [null, 0];
}

/** 1 as it stands. It trembles before it does something, a slime sinks as it melts, and a wave rolls. @param {Boss} e */
function squashOf(e, time) {
  if (e.st === 'melt') return 0.45 + 0.55 * clamp(e.tm / 0.5, 0, 1);
  if (e.st === 'flow') return 1 + 0.12 * Math.sin(time * 13);
  if (isBusy(e) || e.st === 'aim' || e.st === 'rise') return 1 - 0.08 * Math.abs(Math.sin(time * 16));
  return 1 + 0.02 * Math.sin(time * 4);
}

/* ---------- Drawing ---------- */

const right = new THREE.Vector3();
const up = new THREE.Vector3();
const near = new THREE.Vector3(); // towards the camera
const middle = new THREE.Vector3();
const at = new THREE.Vector3();
const held = new THREE.Vector3();

function newDomes(scene) {
  const look = { color: '#7db4ff', transparent: true, opacity: 0.3, depthWrite: false };
  const first = new THREE.Mesh(new THREE.SphereGeometry(1, 24, 16), new THREE.MeshBasicMaterial(look));
  const domes = [first];
  while (domes.length < MOST_SHIELDS) domes.push(first.clone());
  for (const d of domes) {
    d.visible = false;
    scene.add(d);
  }
  return domes;
}

export class BossArt {
  #scene;
  #assets;
  #shadow;
  #domes;
  #bodies;
  #last = 0;
  /** The bosses' own sheet and the one with what they wear, once loaded. */
  sheet = null;
  parts = null;

  /** `shadow(x, z, r)` lays one on the floor. */
  constructor({ scene, assets, shadow }) {
    this.#scene = scene;
    this.#assets = assets;
    this.#shadow = shadow;
    this.#domes = newDomes(scene);
    this.#bodies = new BossBodies(scene);
  }

  /** @param {Boss[]} bosses @param {Omit<Now, 'dt'>} now */
  draw(bosses, now) {
    const dt = clamp(now.time - this.#last, 0, 0.1);
    this.#last = now.time;
    for (const d of this.#domes) d.visible = false;
    if (!this.#load()) return this.#bodies.draw(bosses, now.time);
    this.#bodies.draw([], now.time);
    this.sheet.begin();
    this.parts.begin();
    const seen = bosses.filter(e => e.st !== 'gone' || e.mode);
    seen.forEach((e, i) => this.#paint(e, this.#domes[i], { ...now, dt }));
    this.sheet.end();
    this.parts.end();
  }

  #load() {
    if (this.sheet) return true;
    const [bodies, parts] = ['sprite.bosses', 'sprite.traits'].map(id => this.#assets.texture(id));
    if (!bodies || !parts) return false;
    this.sheet = new SpriteSheet(bodies, 12, 6, 30); // each with its edge
    this.parts = new SpriteSheet(parts, 4, 4, 60);
    this.#scene.add(this.sheet.mesh, this.parts.mesh);
    return true;
  }

  /** @param {Boss} e @param {THREE.Mesh | undefined} dome @param {Now} now */
  #paint(e, dome, now) {
    const { row } = BODY[e.b.move];
    const grown = e.mode ? clamp((1.3 - e.t) * 2, 0.001, 1) : Math.min(1, e.t / 0.3);
    const tall = 1.5 * e.s * grown;
    const zoom = this.#assets.manifest.assets['sprite.bosses']?.zoom?.[row] ?? 1;
    const pose = poseOf(e, now, tall);
    const { time, facing } = now;
    const squash = squashOf(e, time);
    const h = tall * zoom * squash;
    const w = (tall * zoom) / Math.sqrt(squash);
    right.set(1, 0, 0).applyQuaternion(facing);
    up.set(0, 1, 0).applyQuaternion(facing);
    near.set(0, 0, 1).applyQuaternion(facing);
    middle.set(e.x, e.y + pose.up, e.z).addScaledVector(up, h / 2);
    const [tint, amount] = tintOf(e, now);
    const cell = pose.view + 4 * pose.frame;
    if (now.isOpen(e))
      this.#edge([cell, row], [w * pose.flip, h], pose.turn, { tall, time: now.calm ? 0 : time, facing });
    this.sheet.pin(cell, row, middle, w * pose.flip, h, facing, pose.turn, tint, amount);
    this.#dress(e, pose, now, { tall, squash, mid: h / 2 / tall });
    if (e.skull && !e.mode) this.#looseSkull(e, tall, now);
    if (dome) this.#shield(e, dome, tall, time);
    const high = Math.min(0.5, (e.yo || 0) * 0.07);
    if (e.mode !== 2) this.#shadow(e.x, e.z, 0.42 * e.s * grown * (1 - high));
  }

  /** Gold all round it: its own picture four times, a little to each side. @param {number[]} cell column and row @param {number[]} size */
  #edge([col, row], [w, h], turn, { tall, time, facing }) {
    const out = tall * EDGE.width * (1 + 0.35 * Math.sin(time * 9));
    for (const [x, y] of CORNERS) {
      at.copy(middle)
        .addScaledVector(right, x * out)
        .addScaledVector(up, y * out);
      this.sheet.pin(col, row, at.addScaledVector(near, -tall * EDGE.behind), w, h, facing, turn, GOLD, FLAT);
    }
  }

  /** Attack on its head, twist in its hand, weakness on its body. @param {Boss} e @param {Pose} pose @param {Now} now */
  #dress(e, pose, { time, facing }, { tall, squash, mid }) {
    const [cos, sin] = [Math.cos(pose.turn), Math.sin(pose.turn)];
    const flash = e.flash > 0;
    /** `x` right, `y` up from the feet, `d` towards the camera and `size`, all in body heights; everything turns with the body. */
    const wear = ([col, row], { x, y, d, size, turn = 0, stretch = 1 }) => {
      const v = y - mid;
      at.copy(middle)
        .addScaledVector(right, (x * cos - v * sin) * tall)
        .addScaledVector(up, (x * sin + v * cos) * tall)
        .addScaledVector(near, d * tall);
      const width = size * tall * stretch;
      this.parts.pin(col, row, at, width, size * tall, facing, pose.turn + turn, flash ? HIT : null, flash ? 2 : 0);
    };
    const { attack, twist, weak, move } = e.b;
    const body = BODY[move];
    const busy = isBusy(e);
    const top = body.top[pose.frame] * squash;
    const x = pose.side * body.head;
    const bob = busy ? 0.05 * Math.abs(Math.sin(time * 14)) : 0;
    if (e.st !== 'thrown')
      wear([column('attack', attack), 0], { x, y: top + 0.13 + bob, d: 0.12, size: 0.36 * (busy ? 1.15 : 1) });
    if (isWave(e)) return; // only that floats on it
    const sway = pose.up ? 0 : 0.02 * Math.sin(time * 5);
    const hand = { x: pose.side ? -pose.side * 0.05 : 0.43, y: 0.3 + sway, d: 0.25, size: 0.32 };
    wear([column('twist', twist), 2], { ...hand, turn: Math.sin(time * 3) * 0.12 });
    if (weak === 'back') this.#frontAndBack(e, wear, time);
    if (weak === 'thick') {
      const [height, width] = body.neck;
      wear([PART.collar, 1], { x: 0, y: height + width * 0.2, d: 0.1, size: width });
    }
    if (isDazed(e) && !e.mode) stars(wear, x, top, time);
  }

  /** Tumbling along the floor, with what its owner wore on its head. @param {Boss} e @param {number} tall @param {Now} now */
  #looseSkull({ skull, y, b }, tall, { time, facing }) {
    const size = SKULL.size * tall;
    at.set(skull.x, y + SKULL.up * tall, skull.z);
    this.parts.pin(SKULL.cell[0], SKULL.cell[1], at, size, size, facing, -time * SKULL.spin);
    at.addScaledVector(up, size * 0.75);
    this.parts.pin(column('attack', b.attack), 0, at, size * 0.8, size * 0.8, facing, Math.sin(time * 20) * 0.2);
    this.#shadow(skull.x, skull.z, size * 0.42);
  }

  /** A plate before it and a target behind, turning as it does. @param {Boss} e */
  #frontAndBack(e, wear, time) {
    const hold = (part, out, size) => {
      held.set(Math.sin(e.face) * out, 0, Math.cos(e.face) * out);
      const [x, y, d] = [right, up, near].map(axis => held.dot(axis));
      const stretch = 0.3 + 0.7 * Math.min(1, (Math.abs(d) / Math.abs(out)) * 1.35); // thin when seen from the side
      wear([part, 1], { x, y: 0.42 + y * 0.35, d: d + Math.sign(d) * 0.08, size, stretch });
    };
    hold(PART.front, 0.42, 0.5);
    hold(PART.target, -0.38, 0.44 + 0.05 * Math.sin(time * 6));
  }

  /** @param {Boss} e @param {any} dome */
  #shield(e, dome, tall, time) {
    if (e.b.weak !== 'shield' || e.shieldHp <= 0 || e.mode) return;
    dome.visible = true;
    dome.position.copy(middle);
    dome.scale.setScalar(tall * 0.62 * (1 + 0.02 * Math.sin(time * 5)));
    dome.material.opacity = 0.14 + 0.06 * e.shieldHp;
  }
}

/** Four of them round its head. */
function stars(wear, x, top, time) {
  for (let i = 0; i < 4; i++) {
    const a = time * 5 + i * 1.571;
    const [side, front] = [Math.cos(a), Math.sin(a)];
    wear([PART.star, 1], { x: x + side * 0.3, y: top + 0.3 - front * 0.07, d: 0.16 + front * 0.12, size: 0.17 });
  }
}
