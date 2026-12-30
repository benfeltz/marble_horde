// How well the marble obeys: full grip on stone, little in the air or just after a throw, hardly any on ice.
// Ice has no drag either, so you keep your speed but can't change your mind.
import { skill } from '../skills/levels.js';
import { iceAt } from '../world/surfaces.js';

const LOOSE = 0.35;
const ON_ICE = 0.28;

let looseFor = 0; // seconds
let onIce = false;

/** Something threw it: for a moment you can hardly steer. @param {number} seconds */
export function loosen(seconds) {
  looseFor = seconds;
}
export const isLoose = () => looseFor > 0;
export function resetGrip() {
  looseFor = 0;
}

/** One step. True as it rolls onto ice. @param {{x: number, z: number, air: boolean}} marble @param {number} dt */
export function stepGrip({ x, z, air }, dt) {
  if (looseFor > 0) looseFor -= dt;
  const was = onIce;
  onIce = !air && !!iceAt(x, z);
  return onIce && !was;
}

/** `grip`: how much of your push counts. `drag`: speed lost, a second. @param {boolean} isInAir @param {{accel: number, top: number}} settings */
export function gripNow(isInAir, { accel, top }) {
  const grip = onIce ? ON_ICE : isInAir || looseFor > 0 ? LOOSE : 1;
  return { grip, drag: onIce ? 0 : (accel / top) * grip };
}

/** Swing the way it goes toward the push while keeping its speed, so turning doesn't kill momentum. @param {{vx: number, vz: number, air: boolean}} M @param {{x: number, z: number}} push metres a second, every second @param {number} dt @param {{accel: number, turn: number}} settings */
export function steer(M, push, dt, { accel, turn }) {
  const a = Math.hypot(push.x, push.z);
  const v = Math.hypot(M.vx, M.vz);
  if (M.air || onIce || looseFor > 0 || a < 0.5 || v < 0.5 || !turn) return;
  swing(M, push, turn * (1 - 0.13 * skill.heavy) * Math.min(1, a / accel) * dt);
}

/** `much`: 0 changes nothing, 3 is all the way. Neither the push nor the speed may be 0. @param {{vx: number, vz: number}} M @param {{x: number, z: number}} push @param {number} much */
export function swing(M, push, much) {
  const a = Math.hypot(push.x, push.z);
  const v = Math.hypot(M.vx, M.vz);
  const ux = push.x / a;
  const uz = push.z / a;
  let along = M.vx * ux + M.vz * uz;
  let aside = -M.vx * uz + M.vz * ux;
  aside *= Math.exp(-much);
  if (along >= 0) along = Math.sqrt(Math.max(0, v * v - aside * aside));
  M.vx = along * ux - aside * uz;
  M.vz = along * uz + aside * ux;
}
