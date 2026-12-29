// The four chains the platform hangs from. Break one and that corner drops: the rim there falls, and everything rolls towards the gap.
import { readOnly } from '../util.js';
import { PIECES, breakPiece, pieceAt } from './rim.js';

const COUNT = 4;
const STRENGTH = 2;
const HARD = 6; // metres a second into the rim beside it
const WIDE = (Math.PI * 2) / PIECES; // radians either side of a chain that it holds up: one piece of the rim
const DROP = 0.15; // how steep one missing chain makes it: metres down for each metre out
const TIPS = 1.6; // how fast it tips over

/** @type {import('../../types/duel').Chain[]} */
let chains = [];
const lean = { x: 0, z: 0 };

export function resetChains() {
  const angle = i => (i / COUNT) * Math.PI * 2;
  chains = Array.from({ length: COUNT }, (_, i) => ({ angle: angle(i), strength: STRENGTH, fell: 0 }));
  lean.x = lean.z = 0;
}

export const views = () => chains.map(readOnly);
const whole = () => chains.filter(c => c.strength > 0);
const apart = (a, b) => Math.abs(Math.atan2(Math.sin(a - b), Math.cos(a - b)));

const chainAt = angle => whole().find(c => apart(c.angle, angle) < WIDE);
/** Whether a chain holds the rim up there. @param {number} angle radians */
export const isHeld = angle => !!chainAt(angle);

/** The rim that this chain held up: a piece either side. @param {import('../../types/duel').Chain} chain @param {number} time */
function dropRim({ angle }, time) {
  const at = pieceAt(angle);
  breakPiece(at, time);
  breakPiece((at + PIECES - 1) % PIECES, time);
}

/**
 * Something hit the rim at `angle`. Null if no chain is there, or it is the last one, which always holds.
 * @param {{angle: number, into: number}} hit @param {number} time
 * @returns {{end: 'cracked' | 'broke', angle: number} | null}
 */
export function strikeChain({ angle, into }, time) {
  const chain = chainAt(angle);
  if (!chain || into < HARD || (chain.strength === 1 && whole().length === 1)) return null;
  chain.strength--;
  if (chain.strength > 0) return { end: 'cracked', angle: chain.angle };
  chain.fell = time;
  dropRim(chain, time);
  return { end: 'broke', angle: chain.angle };
}

/** How the platform leans now: metres up for each metre along x and z. @param {number} dt */
export function stepLean(dt) {
  let x = 0;
  let z = 0;
  for (const c of chains) {
    if (c.strength > 0) continue;
    x -= Math.cos(c.angle) * DROP;
    z -= Math.sin(c.angle) * DROP;
  }
  const k = 1 - Math.exp(-TIPS * dt);
  lean.x += (x - lean.x) * k;
  lean.z += (z - lean.z) * k;
  return { ...lean };
}
