// The stone rim round the platform. It holds a marble until a piece breaks: then there is a gap, and nothing between you and the lava.
import { readOnly } from '../util.js';

/** @typedef {import('../../types/duel').Roller} Roller */

export const RADIUS = 16; // metres, to the inside of the rim
export const PIECES = 20; // a multiple of four, so a chain hangs between two
const STRENGTH = 2;
const HARD = 6; // metres a second into it that cracks it
const HARDEST = 12; // and that breaks it at once
const GIVES_BACK = 0.7; // of the speed

const TURN = Math.PI * 2;

/** @type {import('../../types/duel').Piece[]} */
let pieces = [];
/** Whether a chain holds the rim up there: only breaking the chain brings it down. @type {(angle: number) => boolean} */
let isHung = () => false;

/** @param {(angle: number) => boolean} hung whether a chain holds it up there */
export function resetRim(hung) {
  isHung = hung;
  pieces = Array.from({ length: PIECES }, () => ({ strength: STRENGTH, fell: 0 }));
}

/** @param {number} x @param {number} z */
export const angleOf = (x, z) => (Math.atan2(z, x) + TURN) % TURN;
/** @param {number} angle */
export const pieceAt = angle => Math.floor((angle / TURN) * PIECES) % PIECES;
/** The middle of a piece, radians. @param {number} i */
export const middleOf = i => ((i + 0.5) / PIECES) * TURN;

export const views = () => pieces.map(readOnly);
/** Whether there is nothing to stop you that way. @param {number} x @param {number} z */
export const isGap = (x, z) => !(pieces[pieceAt(angleOf(x, z))]?.strength > 0);
export const gaps = () => pieces.flatMap((p, i) => (p.strength > 0 ? [] : [middleOf(i)]));

/** @param {number} i @param {number} time */
export function breakPiece(i, time) {
  if (pieces[i].strength <= 0 && pieces[i].fell) return;
  Object.assign(pieces[i], { strength: 0, fell: time });
}

/** @param {number} i @param {number} into @param {number} time */
function wear(i, into, time) {
  if (into < HARD) return 'held';
  pieces[i].strength -= into >= HARDEST ? STRENGTH : 1;
  if (pieces[i].strength > 0) return 'cracked';
  breakPiece(i, time);
  return 'broke';
}

/**
 * Keeps a marble in, unless there is a gap. Null if it touches nothing. `into`: how hard it hit.
 * One that breaks a piece still bounces off, so you never fall by the hit that opens a gap.
 * @param {Roller} M @param {number} time
 * @returns {{into: number, angle: number, nx: number, nz: number, end: 'held' | 'cracked' | 'broke'} | null}
 */
export function strikeRim(M, time) {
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
  return { into, angle, nx: -ox, nz: -oz, end: isHung(angle) ? 'held' : wear(pieceAt(angle), into, time) };
}

/** Over the edge: most of it hangs over nothing. @param {{x: number, z: number}} at */
export const isOver = ({ x, z }) => Math.hypot(x, z) > RADIUS + 0.7;
