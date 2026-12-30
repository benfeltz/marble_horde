// The small marbles of the Split branch: they spring to a place behind you, loose enough to swing wide when you turn.
import * as THREE from 'three';
import { hit } from '../enemies/damage.js';
import { all } from '../enemies/roster.js';
import { readOnly } from '../util.js';
import { isAbove } from '../world/level.js';
import { skill } from './levels.js';

/** @typedef {import('../../types/enemies').Enemy} Enemy */
/** @typedef {import('../../types/enemies').Game} Game */
/** `q`: how it has rolled. `tgt`: whom it hunts. @typedef {{x: number, y: number, z: number, vx: number, vz: number, q: THREE.Quaternion, tgt?: Enemy | null}} Mini */

export const RADIUS = 0.36;
export const MOST = 4;
const TOP = 26; // metres a second

/** @type {Mini[]} */
const minis = [];
const axle = new THREE.Vector3();
const turn = new THREE.Quaternion();

/** As many as your level of Split gives. New ones start at the marble. */
export function matchSkill({ x, y, z }) {
  const count = skill.split ? skill.split + 1 : 0;
  while (minis.length < count) minis.push({ x, y, z, vx: 0, vz: 0, q: new THREE.Quaternion() });
  minis.length = count;
}

/** The marble was put somewhere else: they come along. */
export function moveTo(x, z) {
  for (const m of minis) Object.assign(m, { x, z, vx: 0, vz: 0 });
}

export function resetMinis() {
  minis.length = 0;
}

export const views = () => minis.map(readOnly);

/** @param {number} dt @param {Game} game */
export function stepMinis(dt, game) {
  const { marble: M } = game;
  const speed = Math.hypot(M.vx, M.vz);
  const way = speed > 0.5 ? { x: M.vx / speed, z: M.vz / speed } : null;
  minis.forEach((m, i) => {
    let to = placeOf(i, M, way);
    if (skill.pinball && !M.fall) {
      m.tgt = targetOf(m, M);
      if (m.tgt) to = towards(m, m.tgt);
    }
    roll(m, to, dt, game);
    if (Math.hypot(m.vx, m.vz) >= game.you.smashSpeed * 0.6 && !M.fall) strike(m, game);
  });
}

/** Behind you in pairs, wider with Long leash. `way` is where you are going, null when you stand still. */
function placeOf(i, M, way) {
  const pair = i >> 1;
  const side = (i % 2 ? 1 : -1) * (1.9 + 0.7 * pair) * (1 + 0.45 * skill.wide);
  const back = 0.7 + 0.7 * pair;
  if (!way) return { x: M.x + side, z: M.z };
  return { x: M.x - way.x * back - way.z * side, z: M.z - way.z * back + way.x * side };
}

/** Pinball: the nearest enemy near you both that no other one hunts. @param {Mini} m @returns {Enemy | null} */
function targetOf(m, M) {
  let near = 7;
  let best = null;
  for (const e of all()) {
    if (e.mode || e.gone || e.t <= 0.35 || (e.big && !skill.shell) || Math.hypot(e.x - M.x, e.z - M.z) >= 9) continue;
    if (minis.some(o => o !== m && o.tgt === e)) continue;
    const d = Math.hypot(e.x - m.x, e.z - m.z);
    if (d >= near) continue;
    near = d;
    best = e;
  }
  return best;
}

function towards(m, e) {
  const d = Math.max(Math.hypot(e.x - m.x, e.z - m.z), 0.5);
  return { x: m.x + ((e.x - m.x) / d) * 5, z: m.z + ((e.z - m.z) / d) * 5 };
}

/** @param {Mini} m @param {{x: number, z: number}} to @param {number} dt @param {Game} game */
function roll(m, to, dt, { marble: M, you, groundY }) {
  m.vx += ((to.x - m.x) * 34 - m.vx * 4 + M.vx * 1.5) * dt;
  m.vz += ((to.z - m.z) * 34 - m.vz * 4 + M.vz * 1.5) * dt;
  const v = Math.hypot(m.vx, m.vz);
  if (v > TOP) {
    m.vx *= TOP / v;
    m.vz *= TOP / v;
  }
  const [x, z] = [m.x + m.vx * dt, m.z + m.vz * dt];
  const foot = M.y - you.radius;
  if (isAbove(x, z, foot) && !isAbove(m.x, m.z, foot))
    m.vx = m.vz = 0; // against a ledge, unless you just left it behind up there
  else [m.x, m.z] = [x, z];
  const floor = groundY(m.x, m.z) + RADIUS;
  const beside = M.y - you.radius + RADIUS; // in the air with you
  m.y = M.fall ? floor : Math.max(floor, m.y + (beside - m.y) * Math.min(1, dt * 14));
  if (v <= 0.01) return;
  axle.set(m.vz / v, 0, -m.vx / v);
  m.q.premultiply(turn.setFromAxisAngle(axle, (v * dt) / RADIUS));
}

/** @param {Mini} m @param {Game} game */
function strike(m, game) {
  for (const e of all()) {
    if (e.mode || e.gone || e.t <= 0.35 || e.mT > game.time()) continue;
    const dx = e.x - m.x;
    const dz = e.z - m.z;
    const d = Math.hypot(dx, dz) || 0.01;
    if (d >= RADIUS + 0.46 * e.s || m.y - RADIUS >= e.y + 0.85 * e.s || m.y + RADIUS <= e.y) continue;
    e.mT = game.time() + 0.3;
    if (e.big && !skill.shell) {
      e.kx += m.vx * 0.5;
      e.kz += m.vz * 0.5;
      m.vx *= -0.4;
      m.vz *= -0.4;
      continue;
    }
    hit(e, skill.shell ? 2 : 1.1, { vx: m.vx * 0.7 + (dx / d) * 3, vy: 5, vz: m.vz * 0.7 + (dz / d) * 3 }, 1, game);
    m.vx *= 0.85;
    m.vz *= 0.85;
  }
}

export const forTests = minis;
