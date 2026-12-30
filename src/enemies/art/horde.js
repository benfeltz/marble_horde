// Draws every enemy but bosses: pictures that face the camera, one draw call per sheet, or the built-in shapes without them. Looks only.
import * as THREE from 'three';
import { SpriteSheet, viewOf } from '../../sprites.js';
import { clamp } from '../../util.js';
import { SHOOTERS, SPECIALS, isShooter, isSpecial } from '../kinds/index.js';
import { hopOf, poseOf, rolledBy } from '../kinds/poses.js';
import { MOST } from '../roster.js';
import { HIT, ICE } from '../tints.js';
import { HealthBars } from './health-bars.js';
import { Helmets } from './helmets.js';
import { newPlainBodies } from './plain-bodies.js';

/** @typedef {import('../../../types/enemies').Enemy} Enemy */
/** `facing`: the camera. `light`: how bright it is somewhere, up to 1. @typedef {{light: (at: {x: number, z: number}) => number, time: number, frozen: boolean, marble: {x: number, z: number}, facing: THREE.Quaternion}} Now */

/** The sheets: across, down, and how many can be drawn. */
const SHEETS = {
  extras: { id: 'sprite.extras', grid: [4, 1, 300] }, // what toads spit
  dummies: { id: 'sprite.dummy', grid: [1, 1, 12] },
  horde: { id: 'sprite.horde', grid: [12, 6, MOST] },
  armoured: { id: 'sprite.armoured', grid: [12, 7, MOST] }, // the same rows in armour, then the turret; from floor 4 on
  miners: { id: 'sprite.miners', grid: [12, 4, MOST] }, // the crowd of the mines: ordinary, big, and both in armour
  skulls: { id: 'sprite.skulls', grid: [12, 1, MOST] },
  shooters: { id: 'sprite.ranged', grid: [12, Object.keys(SHOOTERS).length, 120] },
  specials: { id: 'sprite.deep', grid: [12, 6, 90] },
  locals: { id: 'sprite.locals', grid: [12, 6, 90] }, // specials too, only in runs with parts
  crows: { id: 'sprite.scarecrows', grid: [4, 1, MOST] },
};
/** The rows of the crowd in `horde`: ordinary, big. */
const ROWS = { imp: [0, 2], bones: [1, 3], slime: [4, 5] };
/** Metres a miner is taller, for the candle on top. */
const CANDLE = 0.35;
/** Metres, for a skull of size 1. */
const SKULL_TALL = 1.5;
/** @typedef {keyof typeof SHEETS} SheetName */

/** Which picture an enemy has, and how tall it is, metres for one of size 1. @param {Pick<Enemy, 'kind' | 'big' | 'body' | 'arm'>} e @returns {{name: SheetName, row: number, tall: number}} */
export function pictureOf(e) {
  if (isSpecial(e)) {
    const { sheet = 'specials', row, h } = SPECIALS[e.kind];
    return { name: sheet, row, tall: h };
  }
  if (isShooter(e)) {
    const { row, h, armourRow } = SHOOTERS[e.kind].stats;
    if (e.arm > 0 && armourRow !== undefined) return { name: 'armoured', row: armourRow, tall: h };
    return { name: 'shooters', row, tall: h };
  }
  const [size, tall] = e.big ? [1, 1.62] : [0, 1.75];
  if (e.body === 'skull') return { name: 'skulls', row: 0, tall: SKULL_TALL };
  if (e.body === 'miner') return { name: 'miners', row: e.arm > 0 ? size + 2 : size, tall: tall + CANDLE };
  return { name: e.arm > 0 ? 'armoured' : 'horde', row: ROWS[e.body ?? 'imp'][size], tall };
}

/** Radians. Thrown ones tumble; the sway of a walk shows from the front and back only. @param {Enemy} e @param {number} view @param {number} sway */
function leanOf(e, view, sway) {
  if (e.mode) return e.t * e.spin * (e.ph > 3 ? 1 : -1);
  return view % 2 ? 0 : sway;
}
/** Curled up and rolling, by itself or after you smashed it. @param {Enemy} e */
const isRolling = e => (e.mode === 1 && e.rolls > 0) || (e.kind === 'wheelback' && e.st === 'run');
/** Thrown ones shrink away at the end. */
const fading = e => (e.mode ? clamp((1.3 - e.t) * 3, 0.001, 1) : 1);
/** A new one grows, unless it was thrown at once. */
export const sizeOf = e => e.s * Math.min(1, e.t / 0.3 + (e.mode ? 1 : 0)) * fading(e);

/** Colour, and how much of it; 2 is a white flash. One that will explode blinks. @param {Enemy} e @param {Pick<Now, 'time' | 'frozen'>} now @returns {[THREE.Color, number]} */
export function tintOf(e, { time, frozen }) {
  const blinks = e.el === 'bomb' && !e.mode && Math.sin(time * 14 + e.ph) > 0.5;
  if (e.flash > 0 || blinks) return [HIT, 2];
  if (frozen && !e.mode) return [ICE, 0.75];
  return [e.c, e.el ? 0.8 : 0];
}

export class HordeArt {
  #shown;
  #bodies;
  #helmets;
  #bars;
  #last = 0;
  #at = new THREE.Object3D();
  #middle = new THREE.Vector3();
  /** The ones that have loaded. @type {Partial<Record<SheetName, SpriteSheet>>} */
  sheets = {};

  /** `shadow(x, z, r)` lays one on the floor. `drawSpit` draws what toads spit, from a sheet of its own.
   * @param {{scene: THREE.Scene, assets: any, shadow: (x: number, z: number, r: number) => void, drawSpit: (sheet: SpriteSheet, time: number, facing: THREE.Quaternion) => void}} shown */
  constructor(shown) {
    this.#shown = shown;
    this.#bodies = newPlainBodies(shown.scene);
    this.#helmets = new Helmets(shown.scene);
    this.#bars = new HealthBars(shown.scene);
  }

  /** The grunt's built-in shape, and the steel caps. */
  get plain() {
    return { grunt: this.#bodies.grunt.mesh, helmets: this.#helmets.mesh };
  }

  /** Put on every picture and model there is. */
  dress() {
    for (const name of /** @type {const} */ (['extras', 'dummies', 'horde', 'shooters'])) this.#load(name);
    for (const [kind, { mesh }] of Object.entries(this.#bodies)) {
      const model = this.#shown.assets.geometry('enemy.' + kind);
      if (model) Object.assign(mesh, { geometry: model.geometry, material: model.material });
    }
  }

  /** @param {SheetName} name */
  #load(name) {
    if (this.sheets[name]) return;
    const { id, grid } = SHEETS[name];
    const picture = this.#shown.assets.texture(id);
    if (!picture) return;
    const sheet = new SpriteSheet(picture, ...grid);
    this.#shown.scene.add(sheet.mesh);
    this.sheets[name] = sheet;
  }

  /** @param {readonly Enemy[]} enemies @param {Now} now */
  draw(enemies, now) {
    this.#load('specials'); // these come with the art of a later floor
    this.#load('locals');
    this.#load('armoured');
    this.#load('miners');
    this.#load('skulls');
    if (enemies.some(e => e.look >= 0)) this.#load('crows');
    const dt = clamp(now.time - this.#last, 0, 0.1);
    this.#last = now.time;
    const all = [...Object.values(this.sheets), ...Object.values(this.#bodies), this.#helmets, this.#bars];
    for (const drawn of all) drawn.begin();
    if (this.sheets.extras) this.#shown.drawSpit(this.sheets.extras, now.time, now.facing);
    for (const e of enemies) {
      if (e.self || e.kind === 'boss' || (e.gone && e.kind === 'mole')) continue;
      const straw = e.dummy && this.sheets[e.look >= 0 ? 'crows' : 'dummies'];
      if (straw) this.#addStraw(straw, e, now);
      else this.#addEnemy(e, { ...now, dt });
    }
    for (const drawn of all) drawn.end();
  }

  /** @param {SpriteSheet} sheet @param {Enemy} e @param {Now} now */
  #addStraw(sheet, e, { time, facing }) {
    const tall = 2.3 * e.s * fading(e);
    const turn = e.mode ? e.t * e.spin : Math.sin(time * 1.5 + e.ph) * 0.03;
    const isHit = e.flash > 0;
    sheet.add(e.look || 0, 0, e.x, e.y, e.z, tall, tall, facing, turn, isHit ? HIT : null, isHit ? 2 : 0);
    if (e.mode !== 2) this.#shown.shadow(e.x, e.z, 0.5 * e.s);
  }

  /** @param {Enemy} e @param {Now & {dt: number}} now */
  #addEnemy(e, now) {
    // until miners and skulls have loaded they are skeletons, and until its armour has, one wears a cap
    const isMissing = (e.body === 'miner' && !this.sheets.miners) || (e.body === 'skull' && !this.sheets.skulls);
    const like = isMissing ? { ...e, body: /** @type {const} */ ('bones') } : e;
    let picture = pictureOf(like);
    const hasCap = e.arm > 0 && !this.sheets[picture.name];
    if (hasCap) picture = pictureOf({ ...like, arm: 0 });
    const sheet = this.sheets[picture.name];
    if (sheet) this.#addPicture(sheet, picture, e, now, hasCap);
    else this.#addPlain(e, now);
    this.#bars.add(e, e.y + (sheet ? 2.35 : 1.35) * e.s + 0.25);
  }

  /** @param {SpriteSheet} sheet @param {ReturnType<typeof pictureOf>} picture @param {Enemy} e @param {Now & {dt: number}} now @param {boolean} hasCap */
  #addPicture(sheet, { name, row, tall }, e, now, hasCap) {
    const { facing } = now;
    const [frame, hop, sway] = poseOf(e, now);
    const s = sizeOf(e);
    const h = tall * s * (this.#shown.assets.manifest.assets[SHEETS[name].id]?.zoom?.[row] ?? 1);
    const view = (e.vw = viewOf(e.face, e.vw));
    const isBall = isRolling(e);
    const turn = isBall ? rolledBy(e) : leanOf(e, view, sway);
    const [colour, amount] = tintOf(e, now);
    sheet.light = amount === 2 ? 1 : now.light(e); // a flash is a flash in the dark too
    const y = e.y + hop + (e.yo || 0);
    const [wide, high] = [h * (1 + hop * 0.4), h * (1 - hop * 0.4)]; // squashed as it hops
    if (isBall) this.#pinBall(sheet, view + 4 * frame, row, e, { h, turn, facing, colour, amount });
    else sheet.add(view + 4 * frame, row, e.x, y, e.z, wide, high, facing, turn, colour, amount);
    if (e.mode !== 2) this.#shown.shadow(e.x, e.z, 0.46 * s * (e.mode ? 0.7 : 1));
    if (hasCap) this.#helmets.addCap(e, { tall: h, up: hop, turn, s }, facing);
  }

  /** It turns about the middle of its body, which is lower than the middle of the picture. @param {SpriteSheet} sheet @param {number} col @param {number} row @param {Enemy} e @param {{h: number, turn: number, facing: THREE.Quaternion, colour: THREE.Color, amount: number}} how */
  #pinBall(sheet, col, row, e, { h, turn, facing, colour, amount }) {
    const { middle } = SPECIALS[e.kind];
    const off = (0.5 - middle) * h;
    this.#at.position.set(e.x, e.y, e.z);
    const from = this.#middle.set(-Math.sin(turn) * off, middle * h + Math.cos(turn) * off, 0).applyQuaternion(facing);
    sheet.pin(col, row, from.add(this.#at.position), h, h, facing, turn, colour, amount);
  }

  /** @param {Enemy} e @param {Now} now */
  #addPlain(e, now) {
    const hop = hopOf(e, now);
    const s = sizeOf(e);
    const at = this.#at;
    at.position.set(e.x, e.y + hop + (e.yo || 0), e.z);
    at.rotation.set(e.mode ? e.t * e.spin : 0, e.face, e.mode ? e.t * e.spin * 0.6 : 0);
    at.scale.set(s * (1 + hop * 0.4), s * (1 - hop * 0.4), s * (1 + hop * 0.4));
    at.updateMatrix();
    (this.#bodies[e.kind] ?? this.#bodies.grunt).add(at.matrix, tintOf(e, now)[0]);
    if (e.arm > 0) this.#helmets.capAt(e, at.matrix);
  }
}
