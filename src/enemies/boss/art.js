// Draws bosses. The body shows the move, and what it wears is its weakness. How it attacks and its twist are in its name. Looks only: how it fights is in boss.js.
import * as THREE from 'three';
import { SpriteSheet, hop, stride, viewOf } from '../../sprites.js';
import { clamp } from '../../util.js';
import { BossBodies } from './body-3d.js';
import { isMad } from './boss.js';
import { HIT, ICE } from '../tints.js';

/** @typedef {import('../../../types/enemies').Boss} Boss */
/** This frame: seconds of game time, seconds since the last picture, and whether everything is frozen. `isOpen`: whether a hit would hurt it now. @typedef {{time: number, dt: number, frozen: boolean, facing: THREE.Quaternion, calm?: boolean, isOpen: (e: Boss) => boolean}} Now */
/** `frame` of the sheet, metres `up`, radians it leans or rolls by, `flip`: -1 mirrors it, `side`: 1 or -1 when seen from the side. @typedef {{frame: number, up: number, turn: number, flip: number, view: number, side: number}} Pose */

/** Per move: a row in the sheet and one for each armour. `top` of the head for each frame and how far forward the `head` is from the side, in body heights. */
const BODY = {
  charge: { row: 0, armour: { back: 0, thick: 4 }, top: [0.84, 0.8, 0.8], head: 0.15 },
  hop: { row: 1, armour: { back: 1, thick: 5 }, top: [0.88, 0.76, 1.2], head: 0.14 },
  roll: { row: 2, armour: { thick: 6 }, top: [0.95, 0.95, 0.84], head: 0 }, // never open from behind only
  blink: { row: 3, armour: { thick: 7 }, top: [0.95, 0.95, 0.95], head: 0 }, // nor this one
  throw: { row: 4, armour: { back: 2, thick: 8 }, top: [0.95, 0.95, 0.8], head: 0.1 },
  flow: { row: 5, armour: { back: 3, thick: 9 }, top: [0.9, 0.86, 0.36], head: 0.06 },
};
/** Columns in the sheet of loose things. */
const PART = { star: 0, skull: 1 };

const MAD = new THREE.Color('#ff3a1a');
const SKULL = { size: 0.36, up: 0.24, spin: 11 }; // in body heights, radians a second
const SHEETS = ['sprite.bosses', 'sprite.bossarmour', 'sprite.traits'];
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
  const look = e.mode ? { frame: move === 'hop' || e.skull ? 2 : 1 } : FRAME[move](e, now, walking ? step : 0, walking);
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
  return [null, 0];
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
  /** The bosses, the same ones in armour, and loose things, once loaded. */
  sheet = null;
  armour = null;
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
    for (const sheet of [this.sheet, this.armour, this.parts]) sheet.begin();
    const seen = bosses.filter(e => e.st !== 'gone' || e.mode);
    seen.forEach((e, i) => this.#paint(e, this.#domes[i], { ...now, dt }));
    for (const sheet of [this.sheet, this.armour, this.parts]) sheet.end();
  }

  #load() {
    if (this.sheet) return true;
    const [bodies, armoured, parts] = SHEETS.map(id => this.#assets.texture(id));
    if (!bodies || !armoured || !parts) return false;
    this.sheet = new SpriteSheet(bodies, 12, 6, 30); // each with its edge
    this.armour = new SpriteSheet(armoured, 12, 10, 30);
    this.parts = new SpriteSheet(parts, 2, 1, 20);
    this.#scene.add(this.sheet.mesh, this.armour.mesh, this.parts.mesh);
    return true;
  }

  /** Which sheet and row it is drawn from: its armour is part of the picture. @param {Boss} e @returns {[SpriteSheet, number]} */
  #pictureOf({ b }) {
    const { row, armour } = BODY[b.move];
    return b.weak in armour ? [this.armour, armour[b.weak]] : [this.sheet, row];
  }

  /** @param {Boss} e @param {THREE.Mesh | undefined} dome @param {Now} now */
  #paint(e, dome, now) {
    const [sheet, row] = this.#pictureOf(e);
    const grown = e.mode ? clamp((1.3 - e.t) * 2, 0.001, 1) : Math.min(1, e.t / 0.3);
    const tall = 1.5 * e.s * grown;
    const zoom = this.#assets.manifest.assets['sprite.bosses']?.zoom?.[BODY[e.b.move].row] ?? 1;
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
      this.#edge(sheet, [cell, row], [w * pose.flip, h], pose.turn, { tall, time: now.calm ? 0 : time, facing });
    sheet.pin(cell, row, middle, w * pose.flip, h, facing, pose.turn, tint, amount);
    this.#stars(e, pose, now, { tall, squash, mid: h / 2 / tall });
    if (e.skull) this.#looseSkull(e, tall, now);
    if (dome) this.#shield(e, dome, tall, time);
    const high = Math.min(0.5, (e.yo || 0) * 0.07);
    if (e.mode !== 2) this.#shadow(e.x, e.z, 0.42 * e.s * grown * (1 - high));
  }

  /** Gold all round it: its own picture four times, a little to each side. @param {SpriteSheet} sheet @param {number[]} at column and row @param {number[]} size */
  #edge(sheet, [col, row], [w, h], turn, { tall, time, facing }) {
    const out = tall * EDGE.width * (1 + 0.35 * Math.sin(time * 9));
    for (const [x, y] of CORNERS) {
      at.copy(middle)
        .addScaledVector(right, x * out)
        .addScaledVector(up, y * out);
      sheet.pin(col, row, at.addScaledVector(near, -tall * EDGE.behind), w, h, facing, turn, GOLD, FLAT);
    }
  }

  /** Four stars round its head while it is dazed, turning with the body. @param {Boss} e @param {Pose} pose @param {Now} now */
  #stars(e, pose, { time, facing }, { tall, squash, mid }) {
    if (!isDazed(e) || e.mode) return;
    const { top, head } = BODY[e.b.move];
    const [cos, sin] = [Math.cos(pose.turn), Math.sin(pose.turn)];
    for (let i = 0; i < 4; i++) {
      const a = time * 5 + i * 1.571;
      const x = pose.side * head + Math.cos(a) * 0.3;
      const y = top[pose.frame] * squash + 0.3 - Math.sin(a) * 0.07 - mid;
      at.copy(middle)
        .addScaledVector(right, (x * cos - y * sin) * tall)
        .addScaledVector(up, (x * sin + y * cos) * tall)
        .addScaledVector(near, (0.16 + Math.sin(a) * 0.12) * tall);
      const size = 0.17 * tall;
      this.parts.pin(PART.star, 0, at, size, size, facing, pose.turn, e.flash > 0 ? HIT : null, e.flash > 0 ? 2 : 0);
    }
  }

  /** Tumbling along the floor. @param {Boss} e @param {number} tall @param {Now} now */
  #looseSkull({ skull }, tall, { time, facing }) {
    const size = SKULL.size * tall;
    at.set(skull.x, skull.y + SKULL.up * tall, skull.z);
    this.parts.pin(PART.skull, 0, at, size, size, facing, -time * SKULL.spin);
    this.#shadow(skull.x, skull.z, size * 0.42);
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
