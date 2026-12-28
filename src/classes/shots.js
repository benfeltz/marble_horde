// What you shoot: the archer's arrows and the mage's fireball.
import { hit } from '../enemies/damage.js';
import { all } from '../enemies/roster.js';
import * as fires from '../skills/fires.js';
import { skill } from '../skills/levels.js';
import { readOnly } from '../util.js';
import { isFloor } from '../world/level.js';

/** @typedef {import('../../types/enemies').Enemy} Enemy */
/** @typedef {import('../../types/enemies').Game} Game */
/** `t`: seconds since it was shot. @typedef {{k: 'arrow', x: number, y: number, z: number, vx: number, vz: number, t: number, dead?: boolean}} Arrow */
/** `x0`: where from, `tx`: where to, which follows the enemy `e` while it lives. @typedef {{k: 'ball', x: number, y: number, z: number, x0: number, y0: number, z0: number, tx: number, ty: number, tz: number, e: Enemy | null, t: number, dead?: boolean}} Ball */

const ARROW = { speed: 36, life: 0.55 };
const BALL = { air: 0.5, height: 3 };

/** @type {(Arrow | Ball)[]} */
const shots = [];

/** @param {{x: number, y: number, z: number}} from @param {number} angle from +x towards +z */
export function shootArrow({ x, y, z }, angle) {
  shots.push({ k: 'arrow', x, z, y, vx: Math.cos(angle) * ARROW.speed, vz: Math.sin(angle) * ARROW.speed, t: 0 });
}

/** @param {{x: number, y: number, z: number}} from @param {{x: number, y: number, z: number}} to @param {Enemy | null} e whom it follows */
export function lobBall({ x, y, z }, to, e) {
  shots.push({ k: 'ball', x, y, z, x0: x, y0: y, z0: z, tx: to.x, ty: to.y, tz: to.z, e, t: 0 });
}

export function resetShots() {
  shots.length = 0;
}

export const views = () => shots.map(readOnly);

/** @param {number} dt @param {Game} game */
export function stepShots(dt, game) {
  for (const s of shots) {
    s.t += dt;
    if (s.k === 'arrow') flyArrow(s, dt, game);
    else flyBall(s, game);
  }
  for (let i = shots.length; i--;) if (shots[i].dead) shots.splice(i, 1);
}

/** Two steps a frame, or it would skip over small enemies. @param {Arrow} s @param {number} dt @param {Game} game */
function flyArrow(s, dt, game) {
  for (let n = 0; n < 2; n++) {
    s.x += (s.vx * dt) / 2;
    s.z += (s.vz * dt) / 2;
    pierce(s, game);
  }
  if (isFloor(s.x, s.z)) s.y += (game.groundY(s.x, s.z) + 0.6 - s.y) * Math.min(1, dt * 20);
  if (s.t > ARROW.life) s.dead = true;
}

/** Goes through everyone once, but a big one that holds stops it until Mastery 2. @param {Arrow} s @param {Game} game */
function pierce(s, game) {
  for (const e of all()) {
    if (e.mode || e.gone || e.shot === s || Math.hypot(e.x - s.x, e.z - s.z) >= 0.5 + 0.46 * e.s) continue;
    e.shot = s;
    if (hit(e, 1.6 + 0.5 * skill.power, { vx: s.vx * 0.35, vy: 5, vz: s.vz * 0.35 }, 1, game)) continue;
    if (!e.big || skill.power >= 2) continue;
    s.t = 9;
    return;
  }
}

/** @param {Ball} s @param {Game} game */
function flyBall(s, game) {
  const { e } = s;
  if (e && !e.mode) Object.assign(s, { tx: e.x, tz: e.z, ty: e.y + 0.4 });
  const u = Math.min(1, s.t / BALL.air);
  s.x = s.x0 + (s.tx - s.x0) * u;
  s.z = s.z0 + (s.tz - s.z0) * u;
  s.y = s.y0 + (s.ty - s.y0) * u + Math.sin(Math.PI * u) * BALL.height;
  if (u < 1) return;
  s.dead = true;
  const w = 3 + 0.6 * skill.power;
  game.burst({ x: s.tx, y: s.ty, z: s.tz }, { radius: w, kill: w, damage: 3.2 + skill.power, colour: '#ff5a1a' });
  game.effect('boom');
  for (let i = 0; i < 6; i++)
    fires.light(s.tx + Math.cos(i * 1.05) * w * 0.6, s.tz + Math.sin(i * 1.05) * w * 0.6, 1.8);
}

export const forTests = shots;
