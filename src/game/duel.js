// The duel: you against one marble on a platform over lava. A mode of its own, and the end of a run (last-duel.js). The rules are in src/duel/.
import * as ability from '../classes/ability.js';
import * as chains from '../duel/chains.js';
import { CHAMPIONS_USE, newChampion, newCharacter } from '../duel/character.js';
import { winnerOf } from '../duel/clash.js';
import { LAVA, duelWorld } from '../duel/platform.js';
import { dropSlam, resetPowers, stepPowers } from '../duel/powers.js';
import * as rim from '../duel/rim.js';
import * as rivals from '../duel/rival.js';
import * as boosting from '../marble/boost.js';
import { marble, radiusNow } from '../marble/marble.js';
import { haptic } from '../native.js';
import * as powerups from '../pickups/powerups.js';
import { resetHeart } from '../duel/heart.js';
import { healAll, keepSafe, loseHeart, makeSafe, readyDouble, run, winRun } from '../run/run.js';
import { save } from '../save.js';
import { say } from '../screen/message.js';
import { shake, shakeTo } from '../screen/shake.js';
import { relic } from '../pickups/relics.js';
import { offers, raise, skill } from '../skills/levels.js';
import { UP } from '../skills/table.js';
import { sfx, thump } from '../sound/play.js';
import { tuning } from '../tuning.js';
import { ITEMS } from '../wardrobe/packs.js';
import { tip } from '../world/level.js';
import { endRun, runOut } from './ending.js';
import { game, newEnemy } from './game.js';
import { putDown } from './place.js';
import { refreshBoard } from './report.js';
import { assets, closet, duelArt, enterLevel, feel, hotStone, ring } from './stage.js';
import { playAs } from './you.js';

const { rival } = rivals;
const LAVA_COSTS = 2; // hearts, yours and its own
const YOUR_SKILLS = 4; // you'd have more by the end of a real run
const BOUNCE = 3; // metres a second into the rim that count for Rubber core, as at any wall
const REFILL = 4; // seconds for a new boost: there is no crowd to smash
const CLEAN_HIT_FILLS = 0.5; // of a boost
const ABILITIES_COUNT = 0.5; // of their usual damage: the lava should decide it
const YOUR_PLACE = 8.5; // metres along x and z from the middle, where you start
const SLOWED = 0.45; // of its pace, like a boss
const PLENTY = 1e6; // health of the stand-in, which never runs out
const THROWN = { rival: 14, you: 5 }; // metres a second extra for whoever lost the clash, before its weight

/** Stands where the rival is, so that your abilities and skills find it like any enemy. What they do to it is passed on every step. @type {import('../../types/enemies').Enemy | null} */
let standIn = null;
/** What winning means. */
let won = () => {};

/** To look at. */
export const rivalNow = () => /** @type {any} */ (rival);
/** You are on the platform. */
export const isOn = () => rival.isHere;
/** And the rival still has hearts. */
export const isFighting = () => isOn() && !rivals.isBeaten();

/* ---------- Starting ---------- */

const wearable = slot => Object.keys(ITEMS).filter(id => ITEMS[id].slot === slot);

const ALL = { own: Object.keys(UP) };

/** Random skills of those that matter here, unlocked or not: they are the champion's. @returns {Record<string, number>} the level of each */
function drawSkills() {
  /** @type {Record<string, number>} */
  const levels = {};
  for (let i = 0; i < YOUR_SKILLS; i++) {
    const left = offers(ALL).filter(k => CHAMPIONS_USE.includes(k));
    const id = left[(Math.random() * left.length) | 0];
    raise(id);
    levels[id] = (levels[id] ?? 0) + 1;
  }
  if (skill.twin) ability.addCharge();
  return levels;
}

/** Loads what a duel looks like. */
export function prepareDuel() {
  duelArt.make();
  assets.preload(['floor.flagstone', 'music.duel', 'music.duel2']);
}

/** Puts you on the platform with a rival. @param {{skills?: number, hearts?: number}} how what it has, if not the usual @param {() => void} whenWon */
export function meetRival({ skills, hearts }, whenWon) {
  won = whenWon;
  prepareDuel();
  enterLevel(duelWorld());
  chains.resetChains();
  rim.resetRim(chains.isHeld);
  resetPowers();
  const who = newCharacter({ hats: wearable('hat'), backs: wearable('back') }, skills);
  rivals.arrive(who, hearts);
  putDown();
  Object.assign(marble, { x: YOUR_PLACE, z: YOUR_PLACE });
  standIn = newEnemy({ x: rival.x, z: rival.z, rm: -1, plain: true });
  Object.assign(standIn, { self: true, hp: PLENTY, mhp: PLENTY, s: rival.radius * 2, awake: true });
  powerups.waitForNext(Infinity);
  closet.load([who.hat, who.back].filter(Boolean));
  return who;
}

/** The mode: a random rival, and a random champion of your class. */
export function startDuel() {
  const who = meetRival({}, () => {
    winRun();
    endRun('You win!', 2200);
  });
  const you = newChampion(save.cls, drawSkills(), wearable('back'));
  playAs(you);
  closet.load([you.hat, you.back].filter(Boolean));
  say(`${you.called} vs ${who.called}`, 2.2);
}

/** After your skills are counted, which may give you more hearts. */
export const readyForDuel = () => healAll();

/** For a new run of any kind. */
export function resetDuel() {
  playAs(null);
  rivals.leave();
  resetHeart();
  standIn = null;
}

/* ---------- What happens ---------- */

/** Its last heart went on the platform. */
function shatter() {
  const { x, y, z } = rival;
  ring.start({ x, y, z }, 7, '#ff5a14');
  for (let turn = 0; turn < 6; turn++) feel.chip({ x, y, z }, { nx: Math.cos(turn), nz: Math.sin(turn) }, 14);
}

function rivalHurt(hearts) {
  shake(0.4, 0.9);
  haptic('HEAVY');
  sfx('big', 0.8) || thump(130, 0.5, 0.3);
  if (!rivals.loseHearts(hearts)) return;
  if (!rival.falling) shatter();
  won();
}

/** @param {'held' | 'cracked' | 'broke'} end @param {boolean} isChain */
function crumble(end, isChain) {
  if (end === 'held') return;
  const isBroken = end === 'broke';
  shakeTo(isBroken ? 0.9 : 0.35);
  const [loud, rate] = isBroken ? [1, 1] : [0.4, 1.35];
  if (isChain) sfx('snap', loud, rate) || thump(240, 0.5, 0.35);
  if (!isChain || isBroken) sfx('crumble', loud, rate, isChain ? 0.25 : 0) || thump(60, 0.5, 0.35); // the rim falls after its chain
  if (!isBroken) return;
  haptic('HEAVY');
  if (isChain) hotStone.clear(); // it was drawn on a floor that didn't lean like this
}

/** Either marble hit the stone. @param {{x: number, y: number, z: number, radius: number}} M @param {NonNullable<ReturnType<typeof rim.strikeRim>>} hit */
function hitRim({ x, y, z, radius }, hit) {
  feel.wall({ x: x - hit.nx * radius, y, z: z - hit.nz * radius }, hit, hit.into);
  crumble(hit.end, false);
  const chain = chains.strikeChain(hit, run.time);
  if (chain) crumble(chain.end, true);
}

/** @param {{x: number, y: number, z: number}} at @param {number} reach */
function slammed(at, reach) {
  ring.start(at, reach, '#ff4d62');
  shakeTo(0.5);
  sfx('boom', 0.5, 1.2) || thump(70, 0.5, 0.3);
  const dx = marble.x - at.x;
  const dz = marble.z - at.z;
  const d = Math.hypot(dx, dz) || 1;
  if (d > reach || marble.fall || ability.isShielded()) return;
  marble.vx += (dx / d) * 15;
  marble.vz += (dz / d) * 15;
}

const sizzle = () => sfx('sizzle', 1) || thump(90, 0.6, 0.35);

const doing = {
  began(what) {
    if (what === 'aim') sfx('roar', 0.35, 1.3) || thump(150, 0.4, 0.3);
  },
  hitRim: hit => hitRim(rival, hit),
  wentOver: () => keepSafe(1),
  inLava() {
    sizzle();
    rivalHurt(LAVA_COSTS);
  },
};

/* ---------- You ---------- */

/** You as something that can be thrown. */
const youNow = () => ({ ...marble, radius: radiusNow(), mass: 1 + 0.25 * skill.heavy });

/** You ran into each other. */
function meet() {
  if (marble.fall) return;
  const you = youNow();
  const isCharge = rivals.isBoosted(); // before the hit ends it
  const hit = rivals.meet(you);
  const { x, z, vx, vz } = you;
  Object.assign(marble, { x, z, vx, vz });
  if (!hit) return;
  const { nx, nz } = hit;
  const winner = winnerOf(hit, tuning.smash);
  shake(Math.min(0.6, hit.closing * 0.03), 0.8);
  sfx('wall', Math.min(0.9, hit.closing * 0.05), 0.7) || thump(120, 0.4, 0.15);
  const at = { x: marble.x + nx * radiusNow(), y: marble.y, z: marble.z + nz * radiusNow() };
  feel.chip(at, { nx: -nx, nz: -nz }, hit.closing);
  const isBoost = boosting.spendHit(run.time);
  if (winner === 'a' && rivals.canBeHurt()) {
    if (isBoost) rivals.carryBoost();
    rivals.shove(nx * THROWN.rival, nz * THROWN.rival);
    if (boosting.fill(CLEAN_HIT_FILLS)) feel.boostReady();
    if (rivals.takeHit(game.power() * game.useDoubles())) rivalHurt(1);
  } else if (winner === 'b' && !ability.isShielded()) {
    if (isCharge) boosting.carryHit(run.time);
    marble.vx -= nx * THROWN.you;
    marble.vz -= nz * THROWN.you;
    game.hurt();
  }
}

/** You against the rim, and over it. @param {number} dt */
function stepYou(dt) {
  if (marble.fall) {
    marble.x += marble.vx * dt;
    marble.z += marble.vz * dt;
    return;
  }
  const you = youNow();
  const hit = rim.strikeRim(you, run.time, {
    smash: tuning.smash,
    spendBoost: () => boosting.spendHit(run.time),
  });
  if (hit) {
    const { x, z, vx, vz } = you;
    Object.assign(marble, { x, z, vx, vz });
    hitRim(you, hit);
    if (relic.rubber && hit.into > BOUNCE) readyDouble();
  }
  if (!rim.isOver(marble)) return;
  Object.assign(marble, { fall: 0.001, pit: LAVA });
  dropSlam();
}

/** For `rolling.js`: you are in the lava. */
export function fellInLava() {
  sizzle();
  putDown();
  if (rivals.isBeaten()) return void Object.assign(marble, { x: YOUR_PLACE, z: YOUR_PLACE }); // it costs nothing any more, and the prize is in the middle
  rivals.rest(1.6);
  let isLast = false;
  for (let i = 0; i < LAVA_COSTS && !isLast; i++) isLast = loseHeart();
  makeSafe('placed');
  shakeTo(0.7);
  haptic('HEAVY');
  sfx('hurt', 0.9) || thump(90, 0.5, 0.35);
  refreshBoard();
  if (isLast) runOut();
}

/* ---------- Every step ---------- */

/** What your abilities did to the stand-in happens to the rival, and it moves along. */
function passOn() {
  const damage = (PLENTY - standIn.hp) * ABILITIES_COUNT;
  if (standIn.kx || standIn.kz) rivals.shove(standIn.kx * 0.55, standIn.kz * 0.55);
  if (damage > 0 && rivals.wear(damage)) rivalHurt(1);
  Object.assign(standIn, { hp: PLENTY, kx: 0, kz: 0, stun: 0 });
  const { x, y, z, radius, falling, mind } = rival;
  Object.assign(standIn, { x, z, y: y - radius, gone: falling > 0 || !rival.isHere });
  Object.assign(standIn, { wind: mind.doing === 'aim' ? mind.left : 0, ax: mind.ax, az: mind.az, len: 13 });
}

const isInPlay = () => run.on && !rivals.isBeaten();

/** @param {number} dt */
export function stepDuel(dt) {
  const { x, z } = chains.stepLean(dt);
  tip(x, z);
  stepYou(dt);
  if (rivals.isBeaten()) return;
  const isStill = powerups.isFrozen() || marble.fall > 0;
  const now = { you: marble, settings: tuning, time: run.time, isStill };
  const pace = game.isSlowed() ? dt * SLOWED : dt;
  for (let i = 0; i < 2 && isInPlay(); i++) {
    rivals.stepRival(pace / 2, now, doing);
    if (isInPlay()) meet();
  }
  if (!isInPlay()) return;
  if (!isStill) stepPowers(dt, marble, standIn, { used: cls => void (cls === 'guardian' && game.effect('shieldUp')), slammed }); // prettier-ignore
  if (boosting.fill(dt / REFILL)) feel.boostReady();
  passOn();
}
