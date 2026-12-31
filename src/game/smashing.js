// What a hit means: a smash gives you a combo and prizes, and being hurt costs you a heart. What it does to the enemies is in src/enemies/damage.js.
import * as den from '../den/visit.js';
import * as race from '../downhill/race.js';
import { showBreak, showHit } from '../enemies/art/pieces.js';
import { ALONE } from '../enemies/damage.js';
import * as roster from '../enemies/roster.js';
import * as boosting from '../marble/boost.js';
import { marble, radiusNow } from '../marble/marble.js';
import { haptic } from '../native.js';
import * as coins from '../pickups/coins.js';
import * as gems from '../pickups/gems.js';
import { relic } from '../pickups/relics.js';
import { countSmash, endCombo, heal, loseHeart, makeSafe, run, standStill } from '../run/run.js';
import { showClockChange } from '../screen/board.js';
import { say } from '../screen/message.js';
import { shake, shakeTo } from '../screen/shake.js';
import * as fires from '../skills/fires.js';
import { skill } from '../skills/levels.js';
import { sfx, thump } from '../sound/play.js';
import { tuning } from '../tuning.js';
import { rnd } from '../util.js';
import * as level from '../world/level.js';
import { commit } from './den.js';
import { runOut } from './ending.js';
import { canBeHit, game, isImmune } from './game.js';
import { refreshBoard } from './report.js';
import { bits, feel } from './stage.js';

/** @typedef {import('../../types/enemies').Enemy} Enemy */

const TOP_PITCH = 24; // the combo after which smashes sound no higher

/* ---------- You hit one ---------- */

/** Downhill a smash counts for only part of one, or you'd never stop boosting: there are so many. */
function fillBoost() {
  if (boosting.fill((race.isRacing() ? tuning.straw : 1) / tuning.fill)) feel.boostReady();
}

/** The Plow skill: each smash makes you a little faster. */
function plow() {
  const v = Math.hypot(marble.vx, marble.vz);
  if (!skill.plow || v <= 1 || v >= tuning.top * 1.35) return;
  const more = 1 + (0.45 * skill.plow) / v;
  marble.vx *= more;
  marble.vz *= more;
}

/** Raised bones give nothing, so they can't be farmed. @param {Enemy} e */
const givesLoot = e => level.hasRooms() && !race.isRacing() && !den.isInside() && !e.raised && !level.inPit(e.x, e.z);

/** @param {Enemy} e @param {number} gen */
function reward(e, gen) {
  if (relic.thirst && (run.ko + 1) % 30 === 0) heal();
  if (gen < ALONE) {
    // your own hit, or a body you threw
    fillBoost();
    if (skill.embers && Math.random() < 0.3 * skill.embers) fires.light(e.x, e.z, 1.8);
    plow();
  }
  if (!givesLoot(e)) return;
  gems.dropGems(e);
  if (e.kind !== 'boss' && (e.big || e.el)) coins.spill({ x: e.x, y: e.y + 0.6, z: e.z }, 2);
}

/** What it is made of. @type {Record<string, string>} */
const SOUND_OF = Object.freeze({ bones: 'bones', skull: 'bones', slime: 'splat' });

/** Higher with every one in a row. @param {Enemy} e */
function smashSound(e) {
  const high = Math.min(run.combo, TOP_PITCH);
  const name = e.big ? 'big' : (SOUND_OF[e.body] ?? 'hit');
  const pitch = (e.big ? 0.95 : 0.92) + high * 0.02 + rnd(-0.04, 0.04);
  sfx(name, e.big ? 0.8 : 0.5, pitch) || thump(150 + high * 16, 0.28);
}

/** @param {Enemy} e */
function score(e) {
  countSmash();
  smashSound(e);
  const { combo } = run;
  if (race.countCombo(combo)) showClockChange(-1);
  if (combo >= 5 && combo % 5 === 0) say(combo + ' combo');
  shake(e.big ? 0.35 : 0.1, 0.7);
  if (e.big) standStill(0.05);
  refreshBoard();
  haptic(e.big ? 'MEDIUM' : 'LIGHT');
}

/* ---------- One hits you ---------- */

/** Push the crowd back, so you can get rolling. */
function shoveCrowd() {
  for (const e of roster.all()) {
    if (e.mode) continue;
    const dx = e.x - marble.x;
    const dz = e.z - marble.z;
    const far = Math.hypot(dx, dz) || 1;
    if (far < 7) Object.assign(e, { kx: (dx / far) * 20, kz: (dz / far) * 20 });
  }
}

/** Downhill it costs you your combo, never a heart: you have just beaten a boss. */
function knocked() {
  endCombo();
  makeSafe('hurt');
  shakeTo(0.4);
  haptic('MEDIUM');
  sfx('hit', 0.7, 0.7) || thump(90, 0.35, 0.25);
  shoveCrowd();
}

export function hurt() {
  if (isImmune() || !run.on || race.isTimed()) return;
  if (race.isRacing()) return knocked();
  const isLast = loseHeart();
  makeSafe('hurt');
  commit();
  shakeTo(0.8);
  haptic('HEAVY');
  sfx('hurt', 0.9) || thump(90, 0.5, 0.35);
  refreshBoard();
  shoveCrowd();
  if (isLast) runOut();
}

/** It lands with its weight on whatever is within `radius`. @param {Enemy} e @param {number} radius */
function pound(e, radius) {
  sfx('hit', 0.5, 0.7) || thump(90, 0.35, 0.2);
  shake(0.12, 0.6);
  const isNear = Math.hypot(marble.x - e.x, marble.z - e.z) < radius + radiusNow() * 0.4;
  if (isNear && marble.y - radiusNow() < e.y + 1 && canBeHit()) game.hurt();
}

/** For `connectGame`. */
export const hits = {
  hurt,
  pound,
  reward,
  score,
  /** @param {Enemy} e @param {unknown} _ @param {boolean} isBoss */
  clang: (e, _, isBoss) => showHit(bits(), e, { x: marble.x, z: marble.z, radius: radiusNow(), isBoss }),
  /** @param {Enemy} e @param {{vx: number, vz: number}} push @param {number} gen */
  breakUp(e, push, gen) {
    if (e.fell) return;
    commit();
    showBreak(bits(), e, marble, push, gen);
  },
};
