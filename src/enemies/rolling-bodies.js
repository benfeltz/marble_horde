// Bodies that roll on after you smash them (`rollOff` in kinds/shared.js): they keep their speed, bounce off every edge, go along with running water and bowl over whoever is in the way.
import { waterAt } from '../sewers/water.js';
import { ground, inCol, inPit, isFloor, isUpLedge } from '../world/level.js';
import { hit } from './damage.js';
import * as roster from './roster.js';

/** @typedef {import('../../types/enemies').Enemy} Enemy */
/** @typedef {import('../../types/enemies').Game} Game */

const EDGE = 0.5; // metres it keeps from one
const HIGH = 1.5; // metres: whoever stands that much higher or lower is missed
const SWEPT = 8; // how fast water turns it along, a second
const HOP = 5; // metres a second, up, when it is done

/** @param {Enemy} e @param {number} dt @param {Game} game */
export function roll(e, dt, game) {
  e.t = 0; // it starts to fade only when it is done
  e.rolls -= dt;
  goWithWater(e, dt);
  const isOpen = (x, z) => isFloor(x, z) && !isUpLedge(e, x, z, e.y) && !inCol(x, z, 0.4 * e.s);
  if (!isOpen(e.x + e.vx * dt + Math.sign(e.vx) * EDGE, e.z)) e.vx *= -1;
  if (!isOpen(e.x, e.z + e.vz * dt + Math.sign(e.vz) * EDGE)) e.vz *= -1;
  e.x += e.vx * dt;
  e.z += e.vz * dt;
  e.face = Math.atan2(e.vx, e.vz);
  if (inPit(e.x, e.z)) return void Object.assign(e, { rolls: 0, mode: 2, vy: 0 });
  e.y = ground(e.x, e.z).h;
  if (e.rolls <= 0) e.vy = HOP;
  bowlOver(e, game);
}

/** @param {Enemy} e @param {number} dt */
function goWithWater(e, dt) {
  const water = waterAt(e.x, e.z);
  if (!water) return;
  const speed = Math.hypot(e.vx, e.vz);
  const much = Math.min(1, SWEPT * dt);
  e.vx += (water.tx * speed - e.vx) * much;
  e.vz += (water.tz * speed - e.vz) * much;
  const k = speed / (Math.hypot(e.vx, e.vz) || 1);
  e.vx *= k;
  e.vz *= k;
}

/** Each of them once. @param {Enemy} e @param {Game} game */
function bowlOver(e, game) {
  for (const o of roster.all()) {
    if (o === e || o.mode || o.gone || o.by === e || Math.abs(o.y - e.y) > HIGH) continue;
    if (Math.hypot(o.x - e.x, o.z - e.z) >= 0.5 * (e.s + o.s) + 0.2) continue;
    o.by = e;
    hit(o, 3, { vx: e.vx * 0.8, vy: 6, vz: e.vz * 0.8 }, 1, game);
  }
}
