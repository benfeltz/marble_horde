// Every skill in the game: its branch, how many levels it has, its price in the tree and its picture. Numbers and words only.
// Within a run you find skills by levelling. Between runs, points unlock which ones can turn up at all.
// Each should change how you want to roll, not just add damage.

/** By branch: name and colour. */
export const BR = Object.freeze({
  heavy: ['Heavy', '#2447e0'],
  split: ['Split', '#c2185b'],
  fire: ['Fire', '#e8590c'],
  magnet: ['Magnet', '#7a2cf0'],
  cls: ['Class', '#b06a14'],
});

/**
 * `b`: branch. `max`: levels. `cost`: points in the tree, none for a branch's core. `cap`: the big one at the end. `say`: one line per level, the last one for the rest. `g`: its picture.
 * Never rename an id, or old saves break.
 * @typedef {{b: string, name: string, max: number, cost?: number, cap?: number, say: string[], g: string}} Skill
 */

/** The first of each branch is its core. @type {Readonly<Record<string, Skill>>} */
export const UP = Object.freeze({
  heavy: {
    b: 'heavy',
    name: 'Heavy',
    max: 3,
    say: [
      'Hit 25% harder and send bodies further. You turn slower.',
      'Hit harder still. Crowds barely slow you.',
      'Hardest hits, widest turns.',
    ],
    g: '<circle cx="26" cy="26" r="13"/>',
  },
  tough: {
    b: 'heavy',
    name: 'Thick glass',
    max: 2,
    cost: 3,
    say: ['One more health, and heal one now.'],
    g: '<path d="M26 40C8 28 14 13 26 20c12-7 18 8 0 20z"/>',
  },
  plow: {
    b: 'heavy',
    name: 'Plow',
    max: 2,
    cost: 3,
    say: ['Every body you send flying speeds you up.'],
    g: '<path d="M12 14l14 12-14 12zM27 14l14 12-14 12z"/>',
  },
  quake: {
    b: 'heavy',
    name: 'Quake',
    max: 1,
    cost: 8,
    cap: 1,
    say: ['Land a jump and the shockwave throws everyone nearby.'],
    g: '<path d="M26 10v18m-7-7l7 8 7-8" fill="none" stroke="#fff" stroke-width="5"/><path d="M10 38h32" stroke="#fff" stroke-width="5"/>',
  },
  split: {
    b: 'split',
    name: 'Split',
    max: 3,
    say: ['Two small marbles whip around behind you.', 'A third small marble joins.', 'A fourth small marble joins.'],
    g: '<circle cx="26" cy="17" r="8"/><circle cx="16" cy="34" r="6"/><circle cx="36" cy="34" r="6"/>',
  },
  wide: {
    b: 'split',
    name: 'Long leash',
    max: 2,
    cost: 3,
    say: ['Small marbles swing wider when you turn.'],
    g: '<path d="M12 34a16 16 0 0 1 28 0" fill="none" stroke="#fff" stroke-width="4"/><circle cx="12" cy="35" r="6"/><circle cx="40" cy="35" r="6"/>',
  },
  shell: {
    b: 'split',
    name: 'Steel shot',
    max: 1,
    cost: 3,
    say: ['Small marbles hit twice as hard and can hurt big enemies.'],
    g: '<path d="M26 11l13 7v15l-13 8-13-8V18z"/>',
  },
  pinball: {
    b: 'split',
    name: 'Pinball',
    max: 1,
    cost: 8,
    cap: 1,
    say: ['Small marbles hunt nearby enemies by themselves.'],
    g: '<path d="M11 38l9-22 9 16 12-20" fill="none" stroke="#fff" stroke-width="5"/>',
  },
  fire: {
    b: 'fire',
    name: 'Fire trail',
    max: 3,
    say: [
      'The ground burns behind you at smashing speed.',
      'Flames are wider and last longer.',
      'Flames last longest and burn faster.',
    ],
    g: '<path d="M27 9c2 8 11 11 11 20a12 12 0 0 1-24 0c0-6 4-8 5-13 3 2 4 4 4 7 2-4 4-8 4-14z"/>',
  },
  embers: {
    b: 'fire',
    name: 'Embers',
    max: 2,
    cost: 3,
    say: ['Enemies you smash can leave a flame behind.'],
    g: '<circle cx="16" cy="33" r="5"/><circle cx="28" cy="20" r="6"/><circle cx="37" cy="34" r="4"/>',
  },
  after: {
    b: 'fire',
    name: 'Afterburner',
    max: 2,
    cost: 3,
    say: ['Roll through your own flames for a burst of speed.'],
    g: '<path d="M30 9L15 29h10l-4 15 16-21H27z"/>',
  },
  loop: {
    b: 'fire',
    name: 'Ring of fire',
    max: 1,
    cost: 8,
    cap: 1,
    say: ['Close a loop with your trail and everyone inside burns.'],
    g: '<circle cx="26" cy="26" r="13" fill="none" stroke="#fff" stroke-width="6"/>',
  },
  magnet: {
    b: 'magnet',
    name: 'Magnet',
    max: 3,
    say: ['XP gems come from further away. Drops drift to you.', 'Pulls from further.', 'Pulls from furthest.'],
    g: '<path d="M14 12v14a12 12 0 0 0 24 0V12h-8v14a4 4 0 0 1-8 0V12z"/>',
  },
  drag: {
    b: 'magnet',
    name: 'Undertow',
    max: 2,
    cost: 3,
    say: ['At speed, enemies ahead get dragged into your path.'],
    g: '<path d="M11 13l10 10M41 13L31 23M26 40V20" stroke="#fff" stroke-width="5"/><circle cx="26" cy="36" r="6"/>',
  },
  recharge: {
    b: 'magnet',
    name: 'Recharge',
    max: 2,
    cost: 3,
    say: ['Every gem takes a moment off your ability cooldown.'],
    g: '<path d="M26 12a14 14 0 1 0 14 14" fill="none" stroke="#fff" stroke-width="5"/><path d="M26 5l9 7-9 7z"/>',
  },
  hole: {
    b: 'magnet',
    name: 'Collapse',
    max: 1,
    cost: 8,
    cap: 1,
    say: ['Every 25 gems, yank everyone nearby in and rush through them.'],
    g: '<circle cx="26" cy="26" r="6"/><path d="M26 9a17 17 0 0 1 17 17M26 43A17 17 0 0 1 9 26" fill="none" stroke="#fff" stroke-width="5"/>',
  },
  power: {
    b: 'cls',
    name: 'Mastery',
    max: 3,
    say: ['Your ability is stronger and comes back 12% faster.'],
    g: '<path d="M26 9l5 11 12 1-9 8 3 12-11-6-11 6 3-12-9-8 12-1z"/>',
  },
  twin: {
    b: 'cls',
    name: 'Double tap',
    max: 1,
    cost: 8,
    cap: 1,
    say: ['Hold two charges of your ability.'],
    g: '<circle cx="19" cy="26" r="8"/><circle cx="34" cy="26" r="8"/>',
  },
});
for (const u of Object.values(UP)) Object.freeze(u);
