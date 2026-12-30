// What enemies, skills and abilities may ask about the game and do in it. The one place where everything meets: it hands out what `connectGame` was given,
// so that files which need each other don't have to import each other.
import * as ability from '../classes/ability.js';
import { abilityFeel } from '../classes/feel.js';
import * as den from '../den/visit.js';
import { trackFeel } from '../downhill/feel.js';
import * as race from '../downhill/race.js';
import * as damage from '../enemies/damage.js';
import { enemyFeel } from '../enemies/feel.js';
import { addEnemy } from '../enemies/newcomers.js';
import * as roster from '../enemies/roster.js';
import { stick } from '../input/steering.js';
import { groundY, marble, radiusNow, speed } from '../marble/marble.js';
import * as powerups from '../pickups/powerups.js';
import { relic } from '../pickups/relics.js';
import { partAt } from '../run/biomes.js';
import { run, useDouble } from '../run/run.js';
import { say } from '../screen/message.js';
import { shake, shakeAtLeast, shakeTo } from '../screen/shake.js';
import { skill } from '../skills/levels.js';
import { isTuning, tuning } from '../tuning.js';
import * as level from '../world/level.js';
import { ring } from './stage.js';

/** @typedef {import('../../types/enemies').Game} Game */
/** @typedef {import('../../types/enemies').Enemy} Enemy */
/** What happens to you and to the level: those who own it say what it means. @typedef {Pick<Game, 'hurt' | 'pound' | 'clang' | 'breakUp' | 'reward' | 'score' | 'roomEmpty' | 'bossDown' | 'meetBoss' | 'slam'>} Events */

const looks = { shake, shakeTo, shakeAtLeast, say };
const EFFECTS = { ...enemyFeel(looks), ...abilityFeel(looks), ...trackFeel(looks) };

/** The floor your enemies are as tough as: the one you are on, unless Tune says otherwise. Which ones you meet is up to `home`. */
export const monsterLevel = () => (run.mode === 'dungeon' && tuning.monsters) || run.floor;
/** How tough new enemies are: that floor, and in the arena behind a gate its waves on top. */
export const depth = () => (level.hasRooms() ? monsterLevel() + den.floorsDeeper() : 1);
const power = () => (level.hasRooms() ? 1 + 0.04 * (run.level - 1) : 1) * (relic.glass ? 1.6 : 1);
/** The part of the run whose monsters you meet, with the arena's waves counted as floors. Null without parts. */
export function home() {
  const here = level.hasRooms() ? partAt(run.floor) : null;
  return here && { ...here, nth: here.nth + den.floorsDeeper() };
}
const floorOrWave = () => (level.hasRooms() ? monsterLevel() : run.wave);

/** Which way you push, in the level's own directions. */
export const pushed = () => ({ x: stick.sx - stick.sy, z: -stick.sx - stick.sy });
export const isImmune = () => run.safe > 0 || ability.isShielded() || powerups.isRushing() || isTuning();
/** Something may hit you right now. */
export const canBeHit = () => !isImmune() && !marble.fall;

const you = {
  get radius() {
    return radiusNow();
  },
  get smashSpeed() {
    return tuning.smash;
  },
  get topSpeed() {
    return tuning.top;
  },
  get heavy() {
    return skill.heavy;
  },
  get power() {
    return skill.power;
  },
};

/** @type {Omit<Game, keyof Events>} */
const known = {
  marble,
  you,
  groundY,
  speed,
  depth,
  power,
  floorOrWave,
  home,
  push: pushed,
  time: () => run.time,
  isOn: () => run.on,
  isSafe: () => run.safe > 0,
  isSlowed: () => run.slow > 0,
  isFast: () => speed() >= tuning.top * 0.72,
  isImmune,
  isFrozen: powerups.isFrozen,
  isRushing: powerups.isRushing,
  isShielded: ability.isShielded,
  isRacing: race.isRacing,
  isWayOutOpen: den.isWayOutOpen,
  enemySpeed: () => tuning.espeed,
  enemies: roster.all,
  effect: name => void EFFECTS[name](),
  useDoubles: () => (useDouble() ? 2 : 1) * (relic.feather && marble.air ? 2 : 1),
  trample: (e, other) => void hit(other, 2.5, { vx: e.ax * 13, vy: 6, vz: e.az * 13 }, 2),
  dropHeart: (x, z) => void powerups.layPowerup('heart', { x, y: groundY(x, z), z }, 20),
  burst,
  pull(vx, vz) {
    if (marble.fall || ability.isShielded()) return;
    marble.vx += vx;
    marble.vz += vz;
  },
  addHelper(x, z, rm) {
    newEnemy({ x, z, rm, plain: true }).awake = true;
    level.enemyJoined(rm);
  },
};
/** Complete once `connectGame` has added the events. */
export const game = /** @type {Game} */ (known);

/** Once, at the start. @param {Events} events */
export const connectGame = events => void Object.assign(game, events);

/** @param {import('../enemies/newcomers.js').Wish} wish */
export const newEnemy = wish => addEnemy(wish, { depth: depth(), floorOrWave: floorOrWave(), home: home() });

/** @param {Enemy} e @param {number} much @param {{vx: number, vy: number, vz: number}} push @param {number} gen */
export const hit = (e, much, push, gen) => damage.hit(e, much, push, gen, game);
/** @param {Enemy} e @param {{vx: number, vy: number, vz: number}} push @param {number} [gen] */
export const smash = (e, push, gen) => damage.smash(e, push, gen, game);

/** Throw (or just shove) everyone in a circle. @param {{x: number, y: number, z: number}} at @param {{radius: number, kill: number, damage?: number, colour: string}} how */
export function burst(at, { radius, kill, damage: much = 3, colour }) {
  ring.start(at, radius, colour);
  shakeAtLeast(0.6);
  damage.blast({ x: at.x, z: at.z }, { radius, kill, damage: much }, game);
}
