// The plugfish: sits in the water and pulls its plug. The whirl drags you and everyone near towards it; its own side goes down, and you arrive fast enough to smash it.
import { rnd } from '../../util.js';
import { areApart } from '../../world/level.js';
import * as attacks from '../attacks/attacks.js';
import { quit } from './shared.js';

/** @typedef {import('../../../types/enemies').Enemy} Enemy */
/** @typedef {import('../../../types/enemies').Game} Game */
/** @typedef {import('./shared.js').Look} Look */

/** See `Stats` in index.js. */
export const stats = Object.freeze({
  from: Infinity,
  sheet: 'locals',
  row: 5,
  s: 1.25,
  hp: 1,
  sp: 0,
  h: 1.6,
  isWet: true,
});
export const WHIRL = Object.freeze({ warning: 1, lasts: 1, reach: 4.5, sees: 7 }); // seconds, metres
const PULL = { you: 24, others: 34 }; // metres a second, every second
const [GULP, LOW, TIRED] = [1.1, 1.2, 1.2]; // metres from it where they go down, metres above it that it still reaches, seconds

/** @param {Enemy} e @param {Look} look */
export function think(e, { at, d, dt, spotted, game }) {
  e.face = at;
  if (e.st === 'whirl') {
    whirl(e, dt, game);
    if (e.tm > 0) return 0;
    quit(e);
    Object.assign(e, { stun: TIRED, tm: rnd(2.5, 4) });
  } else if (e.st === 'plug') {
    if (e.tm > 0) return 0;
    Object.assign(e, { st: 'whirl', tm: WHIRL.lasts });
    game.effect('whirl');
  } else if (spotted && e.tm <= 0 && d < WHIRL.sees) {
    Object.assign(e, { st: 'plug', tm: WHIRL.warning, mk: attacks.mark(e.x, e.z, WHIRL.reach, WHIRL.warning) });
  }
  return 0;
}

/** @param {Enemy} e @param {number} dt @param {Game} game */
function whirl(e, dt, game) {
  const { marble: M } = game;
  const [dx, dz] = [e.x - M.x, e.z - M.z];
  const d = Math.hypot(dx, dz) || 1;
  const isLow = M.y - game.you.radius < e.y + LOW;
  if (d < WHIRL.reach && isLow && !game.isImmune()) game.pull((dx / d) * PULL.you * dt, (dz / d) * PULL.you * dt);
  for (const o of game.enemies())
    if (o !== e && !o.mode && !o.gone && o.kind !== 'boss' && !areApart(e, o)) suck(e, o, dt, game);
}

/** @param {Enemy} e @param {Enemy} o @param {number} dt @param {Game} game */
function suck(e, o, dt, game) {
  const [dx, dz] = [e.x - o.x, e.z - o.z];
  const d = Math.hypot(dx, dz) || 0.01;
  if (d >= WHIRL.reach) return;
  const way = { x: dx / d, z: dz / d };
  if (d < GULP) return game.trample(e, o, way);
  o.awake = true;
  o.kx += way.x * PULL.others * dt;
  o.kz += way.z * PULL.others * dt;
}
