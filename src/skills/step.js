// What your skills do on every step, in the order they act. Collapse, which counts gems, is here too; those that act on a smash or a jump are where that happens.
import { all } from '../enemies/roster.js';
import { isFloor, isUpLedge } from '../world/level.js';
import { isBurning, resetFires, resetLoop, stepFires } from './fires.js';
import { resetLevels, skill } from './levels.js';
import { resetMinis, stepMinis } from './minis.js';

/** @typedef {import('../../types/enemies').Game} Game */

/** @param {number} dt @param {Game} game */
export function stepSkills(dt, game) {
  if (skill.after) afterburn(dt, game);
  if (skill.drag) undertow(dt, game);
  stepMinis(dt, game);
  stepFires(dt, game);
}

const GEMS_TO_COLLAPSE = 25;
const collapse = { gems: 0 };

/** Collapse: every 25th gem pulls everyone nearby onto you. True when it does. @param {Game['marble']} M */
export function countGem(M) {
  if (!skill.hole || ++collapse.gems % GEMS_TO_COLLAPSE) return false;
  for (const e of all()) {
    if (e.mode) continue;
    const x = M.x - e.x;
    const z = M.z - e.z;
    const d = Math.hypot(x, z) || 1;
    if (d >= 10) continue;
    e.awake = true;
    e.kx = (x / d) * d * 4;
    e.kz = (z / d) * d * 4;
  }
  return true;
}

/** For a new run. */
export function resetSkills() {
  collapse.gems = 0;
  resetLevels();
  resetFires();
  resetLoop();
  resetMinis();
}

/** Your own flames push you on. @param {number} dt @param {Game} game */
function afterburn(dt, { marble: M, you }) {
  if (M.air) return;
  const v = Math.hypot(M.vx, M.vz);
  if (v <= 1 || v >= you.topSpeed * 1.7 || !isBurning(M.x, M.z)) return;
  const k = 1 + ((14 + 14 * skill.after) * dt) / v;
  M.vx *= k;
  M.vz *= k;
}

/** At smashing speed, those ahead and a little to the side slide into your path. @param {Game} game */
function undertow(dt, game) {
  const { marble: M, you } = game;
  if (game.speed() < you.smashSpeed) return;
  const v = Math.hypot(M.vx, M.vz);
  if (!v) return; // falling straight down
  const [a, b] = [M.vx / v, M.vz / v];
  const reach = 7 + 2 * skill.drag;
  for (const e of all()) {
    if (e.mode || e.gone || e.kind === 'boss') continue;
    const dx = e.x - M.x;
    const dz = e.z - M.z;
    const ahead = dx * a + dz * b;
    const aside = -dx * b + dz * a;
    if (ahead <= 0 || ahead >= reach || Math.abs(aside) >= 2.5 + skill.drag || Math.abs(aside) <= 0.3) continue;
    const step = -Math.sign(aside) * 7 * skill.drag * dt;
    const [x, z] = [e.x - b * step, e.z + a * step];
    if (isFloor(x, z) && !isUpLedge(e, x, z, e.y)) [e.x, e.z] = [x, z];
  }
}

export const forTests = collapse;
