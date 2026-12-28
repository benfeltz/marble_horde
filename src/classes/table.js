// The four classes: name, colour, seconds until the ability is back, its name and what it says. Numbers and words only.
import { UP } from '../skills/table.js';

/** `col`: its colour. `cd`: seconds. `act`: the ability. `g`: its picture. Never rename an id, or old saves break. @typedef {{name: string, col: string, cd: number, act: string, say: string, g: string}} Class */

/** @type {Readonly<Record<string, Class>>} */
export const CLS = Object.freeze({
  archer: {
    name: 'Archer',
    col: '#0c8a5b',
    cd: 2.4,
    act: 'Arrow',
    say: "Tap to fire a piercing arrow where you're rolling.",
    g: '<path d="M15 37L33 19" fill="none" stroke="#fff" stroke-width="4"/><path d="M43 9L38 26 26 14z"/><path d="M19 33v-8l-9 8v8zM19 33h8l-8 9h-8z"/>',
  },
  mage: {
    name: 'Mage',
    col: '#c2185b',
    cd: 4,
    act: 'Fireball',
    say: 'Tap to lob a fireball at the nearest enemy ahead.',
    g: UP.fire.g,
  },
  bruiser: {
    name: 'Bruiser',
    col: '#e8590c',
    cd: 5,
    act: 'Knockback',
    say: 'Tap to slam everyone away and clear shots. Pits and edges do the rest.',
    g: '<circle cx="26" cy="26" r="7"/><path d="M26 6v8M26 38v8M6 26h8M38 26h8" stroke="#fff" stroke-width="5"/>',
  },
  guardian: {
    name: 'Guardian',
    col: '#2447e0',
    cd: 9,
    act: 'Shield',
    say: 'Tap for a short shield. Turret shots bounce back.',
    g: '<path d="M26 8l15 5v12c0 10-7 16-15 19-8-3-15-9-15-19V13z"/>',
  },
});
for (const c of Object.values(CLS)) Object.freeze(c);
