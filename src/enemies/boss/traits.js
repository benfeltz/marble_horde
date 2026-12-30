// What a boss is made of: one trait from each list. Its name comes from them; its weakness has no words, you see it (`isOpen` in boss.js).

/** @typedef {{move: string, attack: string, weak: string, twist: string}} Traits */

export const TRAITS = {
  move: { charge: 'Bull', hop: 'Toad', roll: 'Boulder', blink: 'Ghost' },
  attack: { rings: 'of Thunder', lobs: 'of Mortars', fire: 'of Embers', pull: 'of the Void' },
  weak: {
    back: true, // a plate in front: hit it from behind
    dizzy: true, // only while it is dizzy
    thick: true, // only near your top speed
    shield: true, // three hits break its shield, for a while
  },
  twist: { split: 'Splitting', summon: 'Calling', rage: 'Raging', mines: 'Volatile' },
};

function pick(list) {
  const kinds = Object.keys(TRAITS[list]);
  return kinds[(Math.random() * kinds.length) | 0];
}

/** Pairs you couldn't fairly beat. */
export const isUnfair = ({ move, attack, weak }) =>
  (move === 'blink' && (weak === 'back' || attack === 'pull')) || (move === 'roll' && weak === 'back');

/** @returns {Traits} */
export function rollBoss() {
  let b;
  do b = { move: pick('move'), attack: pick('attack'), weak: pick('weak'), twist: pick('twist') };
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
