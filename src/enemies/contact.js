// What happens when the marble touches an enemy: fast enough and it takes a hit, too slow and you do.
import { isFloor, isGap, isUpLedge } from '../world/level.js';
import { hit } from './damage.js';
import { isFixed } from './kinds/index.js';

/** @typedef {import('../../types/enemies').Enemy} Enemy */
/** @typedef {import('../../types/enemies').Boss} Boss */
/** @typedef {import('../../types/enemies').Game} Game */
/** From the marble to the enemy, length 1; `into`: how fast you are going that way. @typedef {{nx: number, nz: number, into: number}} Meet */

const NEVER = 1e9;
const AGAIN = 0.3; // seconds before you can hit the same one again

/** @param {Enemy} e @param {number} speed the marble's, when this step began @param {Game} game */
export function touch(e, speed, game) {
  const { marble: M, you } = game;
  const dx = e.x - M.x;
  const dz = e.z - M.z;
  const d = Math.hypot(dx, dz) || 0.01;
  const reach = you.radius + 0.46 * e.s;
  const height = (game.isRacing() ? 1.6 : 0.85) * e.s;
  if (d >= reach || M.y - you.radius >= e.y + height || M.y + you.radius <= e.y) return;
  const nx = dx / d;
  const nz = dz / d;
  const meet = { nx, nz, into: M.vx * nx + M.vz * nz };
  if (e.kind === 'boss') slideOut(/** @type {Boss} */ (e), meet, { gap: reach - d, isSlow: speed < you.smashSpeed }, game); // prettier-ignore
  if (speed >= speedNeeded(e, meet, game) && game.time() >= e.hitT) smashInto(e, speed, meet, game);
  else if (game.isShielded()) {
    e.kx = nx * 22;
    e.kz = nz * 22;
  } else bump(e, meet, game);
}

/** Floor that holds you, and not a higher platform. @param {Game['marble']} M @param {number} x @param {number} z @param {number} radius */
const isFirm = (M, x, z, radius) => isFloor(x, z) && !isGap(x, z) && !isUpLedge(M, x, z, M.y - radius);

/** Never pinned: out of the boss, or towards the middle of the room if you are against the edge. @param {Boss} e @param {Meet} meet @param {{gap: number, isSlow: boolean}} how @param {Game} game */
function slideOut(e, { nx, nz }, { gap, isSlow }, { marble: M, you }) {
  let [ox, oz] = [-nx, -nz];
  const clear = gap + you.radius + 0.3;
  if (!isFirm(M, M.x + ox * clear, M.z + oz * clear, you.radius)) {
    ox = e.m.cx - e.x;
    oz = e.m.cz - e.z;
    const l = Math.hypot(ox, oz) || 1;
    ox /= l;
    oz /= l;
  }
  if (isFirm(M, M.x + ox * gap, M.z + oz * gap, you.radius)) {
    M.x += ox * gap;
    M.z += oz * gap;
  }
  if (isSlow) {
    M.vx += ox * 7;
    M.vz += oz * 7;
  }
}

/** Metres a second. @param {Enemy} e @param {Meet} meet @param {Game} game */
function speedNeeded(e, { nx, nz }, game) {
  if (game.isShielded()) return 0;
  const headOn = e.st === 'run' && -(nx * e.ax + nz * e.az) > 0.35; // one that charges, coming at you
  if (headOn && !game.isRushing() && !game.isFrozen()) return NEVER;
  if (game.isRushing()) return 1.5;
  const eased = game.isRacing() ? 0.35 : game.isSafe() ? 0.5 : 1; // easier to break out right after you were hurt
  return (game.isFrozen() ? 0.6 : 1) * game.you.smashSpeed * eased;
}

/** Against 1 for just fast enough. Uses up a double. @param {number} speed @param {Game} game */
function damageAt(speed, game) {
  const { you } = game;
  const least = Math.max(game.isRushing() ? 3 : 0, game.isShielded() ? 1.5 + 0.5 * you.power : 0);
  const frozen = game.isFrozen() ? 1.5 : 1;
  return Math.max(1, speed / you.smashSpeed, least) * (1 + 0.25 * you.heavy) * frozen * game.useDoubles();
}

/** @param {Enemy} e @param {number} speed @param {Meet} meet @param {Game} game */
function smashInto(e, speed, { nx, nz, into }, game) {
  const { marble: M, you } = game;
  const kick = speed * 0.45 + (game.isShielded() ? 9 : 0);
  const damage = damageAt(speed, game);
  e.hitT = game.time() + AGAIN;
  const push = { vx: M.vx * 0.9 + nx * kick, vy: 4 + speed * 0.35, vz: M.vz * 0.9 + nz * kick };
  if (hit(e, damage, push, 0, game)) {
    const kept = game.isRushing() ? 1 : 1 - (e.big ? 0.28 : 0.035) * (1 - 0.3 * you.heavy);
    M.vx *= kept;
    M.vz *= kept;
  } else if (into > 0) {
    const back = (e.kind === 'boss' ? 1.8 : e.big ? 1.45 : 1.15) * (game.isRushing() ? 0.3 : 1);
    M.vx -= back * into * nx;
    M.vz -= back * into * nz;
    game.effect('held');
  }
}

/** Too slow: you stop against it, and it hurts you if it can. @param {Enemy} e @param {Meet} meet @param {Game} game */
function bump(e, { nx, nz, into }, game) {
  const { marble: M } = game;
  if (into > 0) {
    const back = e.big ? 1.5 : 1;
    M.vx -= back * into * nx;
    M.vz -= back * into * nz;
    if (!isFixed(e)) {
      e.kx += nx * into;
      e.kz += nz * into;
    }
  }
  const harmless = e.dummy || isFixed(e) || e.stun > 0 || e.guardT > game.time();
  if (!harmless && !game.isImmune() && !game.isFrozen()) game.hurt();
}
