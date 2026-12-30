// The stone rim round the platform. It holds a marble until two hard hits, or one boost, break a piece off: then there is a gap, and nothing between you and the lava.
import { readOnly } from '../util.js';

/** @typedef {import('../../types/duel').Roller} Roller */

export const RADIUS = 16; // metres, to the inside of the rim
export const PIECES = 20; // a multiple of four, so a chain hangs between two
const GIVES_BACK = 0.7; // of the speed

const TURN = Math.PI * 2;

/** @type {import('../../types/duel').Piece[]} */
let pieces = [];
/** Whether a chain holds the rim up there: only breaking the chain brings it down. @type {(angle: number) => boolean} */
let isHung = () => false;

/** @param {(angle: number) => boolean} hung whether a chain holds it up there */
export function resetRim(hung) {
  isHung = hung;
  pieces = Array.from({ length: PIECES }, () => ({ isCracked: false, isGone: false, fell: 0 }));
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

/** @param {number} i @param {boolean} isBoost @param {number} time @returns {'cracked' | 'broke'} */
function wear(i, isBoost, time) {
  if (!isBoost && !pieces[i].isCracked) {
    pieces[i].isCracked = true;
    return 'cracked';
  }
  breakPiece(i, time);
  return 'broke';
}

/**
 * Keeps a marble in, unless there is a gap. Null if it touches nothing. `into`: how hard it hit. `isBoost`: it was hard, and a boost.
 * Hard is as fast as smashing takes, straight into it: the first such hit cracks a piece, the next breaks it, and a boost does so at once.
 * One that breaks a piece still bounces off, so you never fall by the hit that opens a gap.
 * @param {Roller} M @param {number} time @param {{smash: number, spendBoost: () => boolean}} how `spendBoost`: whether this hit is a boost's; asked once, when it hits hard
 * @returns {{into: number, angle: number, nx: number, nz: number, isBoost: boolean, end: 'held' | 'cracked' | 'broke'} | null}
 */
export function strikeRim(M, time, { smash, spendBoost }) {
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
  const isHard = into >= smash;
  const isBoost = isHard && spendBoost();
  const end = isHard && !isHung(angle) ? wear(pieceAt(angle), isBoost, time) : 'held';
  return { into, angle, nx: -ox, nz: -oz, isBoost, end };
}

/** Over the edge: most of it hangs over nothing. @param {{x: number, z: number}} at */
export const isOver = ({ x, z }) => Math.hypot(x, z) > RADIUS + 0.7;
