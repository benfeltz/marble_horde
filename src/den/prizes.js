// What the waves of the arena behind the gates pay, what you keep when you leave, and how the card says it.

/** One a wave, round and round. */
const LADDER = Object.freeze(['xp', 'heart', 'level', 'xp', 'relic']);
const NAMES = Object.freeze({ xp: 'bonus XP', heart: 'a heart', level: 'a level', relic: 'a relic' });
const GOLD = 10; // a wave
const BOSS_EVERY = 10;

export const isBossWave = wave => wave % BOSS_EVERY === 0;
export const prizeAt = wave => LADDER[(wave - 1) % LADDER.length];
/** What a cleared wave gives: a boss adds a level. @returns {string[]} */
export const prizesOf = (wave, boss) => (boss ? [prizeAt(wave), 'level'] : [prizeAt(wave)]);
export const goldOf = boss => GOLD * (boss ? 5 : 1);
export const inWords = prizes => prizes.map(kind => NAMES[kind]).join(' and ');

/** Everything if you rolled out, the first half if you dropped. @param {readonly string[]} bank @param {boolean} alive */
export const keptFrom = (bank, alive) => bank.slice(0, alive ? bank.length : bank.length >> 1);

const waves = n => `${n} wave${n === 1 ? '' : 's'}`;

/** `a heart, 2 levels` */
function listOf(prizes) {
  /** @type {Record<string, number>} */
  const counts = {};
  for (const k of prizes) counts[k] = (counts[k] || 0) + 1;
  return Object.entries(counts)
    .map(([k, n]) => (k === 'xp' || n === 1 ? NAMES[k] : `${n} ${k}s`))
    .join(', ');
}

/** `trophy`: something to wear, won from a boss. @param {{alive: boolean, wave: number, done: number, keep: readonly string[], trophy: string}} end */
export function cardFor({ alive, wave, done, keep, trophy }) {
  const title = alive ? `Out alive! ${waves(done)}` : `Thrown out on wave ${wave}`;
  const yours = trophy ? `The ${trophy.toLowerCase()} is yours: put it on under Your marble. ` : '';
  if (keep.length) {
    const lost = alive ? '' : ` You lost the rest of ${waves(done)}.`;
    return {
      title,
      button: alive ? 'Take it all' : 'Take what is left',
      say: `${yours}You keep ${listOf(keep)}.${lost}`,
    };
  }
  const why = done
    ? 'One wave is not enough to keep a prize. Leave by the hole next time.'
    : 'Clear a wave to win a prize.';
  return { title, button: 'Back to the dungeon', say: yours + why };
}

/** What the prizes come to. A relic is a level once you have them all. @param {readonly string[]} keep @param {number} relicsLeft */
export function sumUp(keep, relicsLeft) {
  const count = kind => keep.filter(k => k === kind).length;
  const relics = Math.min(count('relic'), relicsLeft);
  return { hearts: count('heart'), bonuses: count('xp'), relics, levels: count('level') + count('relic') - relics };
}
