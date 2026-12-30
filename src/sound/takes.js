// Some places have more than one track. Which one you hear: chance to begin with, then never the same twice in a row.

/** The first is the name the rest of the game knows it by. @type {Readonly<Record<string, readonly string[]>>} */
const TAKES = Object.freeze({
  'music.dungeon': ['music.dungeon', 'music.dungeon2'],
  'music.mines': ['music.mines', 'music.mines2'],
  'music.sewers': ['music.sewers', 'music.sewers2'],
  'music.depths': ['music.depths', 'music.depths2'],
  'music.duel': ['music.duel', 'music.duel2'],
});

/** Its own random numbers: with the game's, music would change how a run plays. */
const chance = () => crypto.getRandomValues(new Uint32Array(1))[0] / 2 ** 32;

/** @type {{music: string | null, floor: number, take: string | null}} */
let playing = { music: null, floor: 0, take: null };
/** What each place played last. @type {Map<string, string>} */
const heard = new Map();

/** The track to play for this music. Ask as often as you like: it only changes with the music or the floor. @param {string | null} music @param {number} floor @returns {string | null} */
export function takeOf(music, floor) {
  if (music === playing.music && floor === playing.floor) return playing.take;
  const takes = TAKES[music];
  if (!takes) {
    playing = { music, floor, take: music };
    return music;
  }
  const fresh = takes.filter(take => take !== heard.get(music));
  const take = fresh[Math.floor(chance() * fresh.length)];
  heard.set(music, take);
  playing = { music, floor, take };
  return take;
}
