// The stone rim round the platform. It holds a marble until a boost breaks a piece off: then there is a gap, and nothing between you and the lava.
import { readOnly } from '../util.js';

/** @typedef {import('../../types/duel').Roller} Roller */

export const RADIUS = 16; // metres, to the inside of the rim
export const PIECES = 20; // a multiple of four, so a chain hangs between two
const HARD = 6; // metres a second straight into it: less is a graze, boost or not
const GIVES_BACK = 0.7; // of the speed

const TURN = Math.PI * 2;

/** @type {import('../../types/duel').Piece[]} */
let pieces = [];
/** Whether a chain holds the rim up there: only breaking the chain brings it down. @type {(angle: number) => boolean} */
let isHung = () => false;

/** @param {(angle: number) => boolean} hung whether a chain holds it up there */
export function resetRim(hung) {
  isHung = hung;
  pieces = Array.from({ length: PIECES }, () => ({ isGone: false, fell: 0 }));
}

/** @param {number} x @param {number} z */
export const angleOf = (x, z) => (Math.atan2(z, x) + TURN) % TURN;
/** @param {number} angle */
export const pieceAt = angle => Math.floor((angle / TURN) * PIECES) % PIECES;
/** The middle of a piece, radians. @param {number} i */
export const middleOf = i => ((i + 0.5) / PIECES) * TURN;

export const views = () => pieces.map(readOnly);
/** Whether there is nothing to stop you that way. @param {number} x @param {number} z */
export const isGap = (x, z) => pieces[pieceAt(angleOf(x, z))]?.isGone !== false;

/** @param {number} i @param {number} time */
export function breakPiece(i, time) {
  if (!pieces[i].isGone) Object.assign(pieces[i], { isGone: true, fell: time });
}

/**
 * Keeps a marble in, unless there is a gap. Null if it touches nothing. `into`: how hard it hit. `isBoost`: it was hard, and a boost.
 * One that breaks a piece still bounces off, so you never fall by the hit that opens a gap.
 * @param {Roller} M @param {number} time @param {() => boolean} spendBoost whether this hit is a boost's; asked once, when it hits hard
 * @returns {{into: number, angle: number, nx: number, nz: number, isBoost: boolean, end: 'held' | 'broke'} | null}
 */
export function strikeRim(M, time, spendBoost) {
  const far = Math.hypot(M.x, M.z);
  if (far + M.radius <= RADIUS || isGap(M.x, M.z)) return null;
  const [ox, oz] = [M.x / far, M.z / far];
  const into = M.vx * ox + M.vz * oz;
  M.x = ox * (RADIUS - M.radius);
  M.z = oz * (RADIUS - M.radius);
  if (into <= 0) return null;
  M.vx -= (1 + GIVES_BACK) * into * ox;
  M.vz -= (1 + GIVES_BACK) * into * oz;
  const angle = angleOf(ox, oz);
  const isBoost = into >= HARD && spendBoost();
  const breaks = isBoost && !isHung(angle);
  if (breaks) breakPiece(pieceAt(angle), time);
  return { into, angle, nx: -ox, nz: -oz, isBoost, end: breaks ? 'broke' : 'held' };
}

/** Over the edge: most of it hangs over nothing. @param {{x: number, z: number}} at */
export const isOver = ({ x, z }) => Math.hypot(x, z) > RADIUS + 0.7;
