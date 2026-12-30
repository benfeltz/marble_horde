// Where a boss can stand and go in its room, and how it passes from one state to the next. Shared by all its moves.
import { clamp } from '../../util.js';
import { inCol } from '../../world/level.js';

/** @typedef {import('../../../types/enemies').Boss} Boss */
/** @typedef {import('../../../types/world').Room} Room */

const BODY = 1.5; // metres from its middle that touch a column
const CLEAR = 1.52; // where it stands after that, just free of it

/** @param {Boss} e @param {string} state @param {number} seconds */
export function begin(e, state, seconds) {
  e.st = state;
  e.tm = seconds;
}

/** @param {Room} m @param {number} margin metres from the room's edge */
export const isInside = (m, x, z, margin) =>
  x > m.cx - m.hx + margin && x < m.cx + m.hx - margin && z > m.cz - m.hz + margin && z < m.cz + m.hz - margin;

/** The nearest point in the room, `margin` metres from its edge. @param {Room} m */
export const inside = (m, x, z, margin) => ({
  x: clamp(x, m.cx - m.hx + margin, m.cx + m.hx - margin),
  z: clamp(z, m.cz - m.hz + margin, m.cz + m.hz - margin),
});

/** Columns are solid to a boss too (the arena has both): the nearest spot beside the one it would stand in, or null. */
export function clearOf(x, z, body = BODY) {
  const c = inCol(x, z, body);
  if (!c) return null;
  const l = Math.hypot(x - c.x, z - c.z) || 0.01;
  const [nx, nz] = [(x - c.x) / l, (z - c.z) / l];
  const out = c.r + body + CLEAR - BODY;
  return { x: c.x + nx * out, z: c.z + nz * out, nx, nz };
}

/** What moves: a boss, or what it threw. @typedef {{x: number, z: number, ux?: number, uz?: number}} Mover */

/** One step at vx, vz. It bounces off the room's edge, and a column stops a charge and turns a roll like a wall; a graze slides past. Returns whether it hit. @param {Mover} e @param {Room} m @param {{vx: number, vz: number, dt: number, margin?: number, body?: number}} by */
export function step(e, m, { vx, vz, dt, margin = 2, body = BODY }) {
  let hit = false;
  const [x, z] = [e.x + vx * dt, e.z + vz * dt];
  if (isInside(m, x, e.z, margin)) e.x = x;
  else [hit, e.ux] = [true, -e.ux];
  if (isInside(m, e.x, z, margin)) e.z = z;
  else [hit, e.uz] = [true, -e.uz];
  const spot = clearOf(e.x, e.z, body);
  if (!spot) return hit;
  [e.x, e.z] = [spot.x, spot.z];
  const into = e.ux * spot.nx + e.uz * spot.nz;
  if (into >= -0.3) return hit;
  e.ux -= 2 * into * spot.nx;
  e.uz -= 2 * into * spot.nz;
  return true;
}
