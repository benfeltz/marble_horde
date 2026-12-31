// What a boss is made of: one trait from each list. Its name comes from them; its weakness has no words, you see it (`isOpen` in boss.js).

/** @typedef {{move: string, attack: string, weak: string, twist: string}} Traits */

export const TRAITS = {
  move: { charge: 'Bull', hop: 'Toad', roll: 'Boulder', blink: 'Ghost', throw: 'Skeleton', flow: 'Slime' },
  attack: { rings: 'of Thunder', lobs: 'of Mortars', fire: 'of Embers', pull: 'of the Void' },
  weak: {
    back: true, // a plate in front: hit it from behind
    dizzy: true, // only while it is dizzy
    thick: true, // only near your top speed
    shield: true, // three hits break its shield, for a while
  },
  twist: { split: 'Splitting', summon: 'Calling', rage: 'Raging', mines: 'Volatile' },
};

/** Which ones live in each part of a run; you meet one of them. The depths have no boss of their own, only the arena there. @type {Readonly<Record<import('../homes.js').Home['kind'], readonly string[]>>} */
const LOCALS = Object.freeze({
  dungeon: ['blink', 'throw'],
  mine: ['charge', 'roll'],
  sewers: ['hop', 'flow'],
  depths: Object.keys(TRAITS.move),
});
/** Without parts: the arena mode and the test rooms. */
const ANYWHERE = ['charge', 'hop', 'roll', 'blink'];

const oneOf = kinds => kinds[(Math.random() * kinds.length) | 0];
const pick = list => oneOf(Object.keys(TRAITS[list]));

/** Pairs you couldn't fairly beat. */
export const isUnfair = ({ move, attack, weak }) =>
  (move === 'blink' && (weak === 'back' || attack === 'pull')) || (move === 'roll' && weak === 'back');

/** @param {import('../homes.js').Home | null} [home] @returns {Traits} */
export function rollBoss(home = null) {
  const moves = home ? LOCALS[home.kind] : ANYWHERE;
  let b;
  do b = { move: oneOf(moves), attack: pick('attack'), weak: pick('weak'), twist: pick('twist') };
  while (isUnfair(b));
  return b;
}

export const bossName = b => `${TRAITS.twist[b.twist]} ${TRAITS.move[b.move]} ${TRAITS.attack[b.attack]}`;

const WEAK_SPOT = 1.3;
const BLOCKED = 0.15;

/**
 * How much of a hit gets through, for every weakness but the shield, which has to be broken first.
 * `angle` is where you are, measured from the way it faces (0 = in front). `fast`: near your top speed.
 */
export function hitShare(weak, { angle, dizzy, fast }) {
  if (weak === 'thick') return fast ? 1.5 : BLOCKED;
  if (weak === 'dizzy') return dizzy ? WEAK_SPOT : BLOCKED;
  const behind = Math.cos(angle) < (dizzy ? 0.35 : -0.1); // a dizzy one leaves its sides open too
  return behind ? WEAK_SPOT : BLOCKED;
}
