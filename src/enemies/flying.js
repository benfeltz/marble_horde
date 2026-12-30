// Bodies you have thrown: they bounce, bowl over others, spring back off vines and stick to webs.
import { rnd } from '../util.js';
import { ground, inPit, isFloor, isUpLedge } from '../world/level.js';
import { COLUMN_HEIGHT, GRAVITY } from '../world/physics.js';
import { strike, vineAt } from '../world/surfaces.js';
import { hit } from './damage.js';
import { roll } from './rolling-bodies.js';
import * as roster from './roster.js';

/** @typedef {import('../../types/enemies').Enemy} Enemy */
/** @typedef {import('../../types/enemies').Game} Game */

const LIFE = 1.3; // seconds until it has faded
const BOWLS = 2; // how many bodies in a row can knock over the next; Heavy adds one a level

/** @param {Enemy} e @param {number} dt @param {Game} game */
export function fly(e, dt, game) {
  if (e.mode === 1 && e.rolls > 0) return roll(e, dt, game);
  if (e.hung) e.vx = e.vy = e.vz = e.spin = 0;
  else {
    e.vy -= GRAVITY * dt;
    if (isUpLedge(e, e.x + e.vx * dt, e.z + e.vz * dt, e.y)) [e.vx, e.vz] = [-0.5 * e.vx, -0.5 * e.vz];
    e.x += e.vx * dt;
    e.y += e.vy * dt;
    e.z += e.vz * dt;
    if (e.mode === 1) {
      bounce(e);
      bowl(e, game);
      touchVine(e, game);
    }
  }
  if (e.t > LIFE) e.dead = true;
}

/** @param {Enemy} e */
function bounce(e) {
  const { h } = ground(e.x, e.z);
  if (e.y >= h || !isFloor(e.x, e.z) || inPit(e.x, e.z)) return;
  e.y = h;
  e.vy = Math.abs(e.vy) * 0.4;
  e.vx *= 0.6;
  e.vz *= 0.6;
}

/** @param {Enemy} e @param {Game} game */
function bowl(e, game) {
  const { heavy } = game.you;
  if (e.gen >= BOWLS + heavy || e.t >= 0.5 || Math.hypot(e.vx, e.vz) <= 5) return;
  const reach = (0.95 + 0.12 * heavy) * e.s;
  for (const o of roster.all()) {
    if (o.mode || o.big || o.by === e || Math.hypot(o.x - e.x, o.y - e.y, o.z - e.z) >= reach) continue;
    o.by = e;
    hit(o, 1.1 + 0.3 * heavy, { vx: e.vx * 0.75, vy: rnd(4, 7), vz: e.vz * 0.75 }, e.gen + 1, game);
  }
}

/** @param {Enemy} e @param {Game} game */
function touchVine(e, game) {
  const edge = vineAt(e.x, e.z, 0.4 * e.s);
  if (!edge) return;
  const { nx, nz, o } = edge;
  if (o.web) {
    e.hung = true;
    e.t = 0;
    strike(o, game.time(), nx ? e.z : e.x);
    return;
  }
  const into = e.vx * nx + e.vz * nz;
  if (into >= 0 || e.y >= game.groundY(e.x, e.z) + COLUMN_HEIGHT) return;
  e.vx -= 2.1 * into * nx;
  e.vz -= 2.1 * into * nz;
  e.x += nx * 0.2;
  e.z += nz * 0.2;
  e.vy = Math.max(e.vy, 4);
  e.t = Math.min(e.t, 0.15); // so it can bowl again
  strike(o, game.time(), nx ? e.z : e.x);
}
