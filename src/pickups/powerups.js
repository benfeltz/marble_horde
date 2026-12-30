// Power-ups: where they lie, how long they stay, and how long Rush and Freeze last.
import { skill } from '../skills/levels.js';
import { readOnly, rnd } from '../util.js';
import { ground, hasRooms, isFloor, isUpLedge, nearPit } from '../world/level.js';
import { clearAway } from './flight.js';

/** @typedef {import('../../types/pickups').PowerUp} PowerUp */
/** @typedef {import('../../types/enemies').Game} Game */

/** In the order of their pictures. `bg`: behind the icon, `glow`: the light around it. */
export const POWERUPS = Object.freeze({
  rush: { say: 'Rush!', bg: '#f0364f', glow: '#ffc531' },
  freeze: { say: 'Freeze!', bg: '#2447e0', glow: '#3fa8ff' },
  blast: { say: 'Blast!', bg: '#ff7a1a', glow: '#ff7a1a' },
  heart: { say: '+1 health', bg: '#ffffff', glow: '#ff4a6a' },
});
for (const p of Object.values(POWERUPS)) Object.freeze(p);
const LASTS = Object.freeze({ rush: 5, freeze: 4.5 }); // seconds
const LIFE = 12; // seconds one lies there
const ROOM_LIFE = 25; // and the one for clearing a room
const FIRST = 6; // seconds into a run
const ANY = ['rush', 'freeze', 'blast'];

/** @type {PowerUp[]} */
const lying = [];
/** Seconds left, and `next`: until another appears. */
const timers = { rush: 0, freeze: 0, next: FIRST };

/* ---------- What they do ---------- */

export const isRushing = () => timers.rush > 0;
export const isFrozen = () => timers.freeze > 0;
/** How much is left, 1 for all of it. @param {'rush' | 'freeze'} kind */
export const shareLeft = kind => timers[kind] / LASTS[kind];

/** You picked it up. Blast and Heart are over at once, so the game does those. @param {string} kind */
export function start(kind) {
  if (kind in LASTS) timers[kind] = LASTS[kind];
}

/** At least this many seconds of Rush. */
export function rushFor(seconds) {
  timers.rush = Math.max(timers.rush, seconds);
}

export function stopEffects() {
  timers.rush = timers.freeze = 0;
}

/* ---------- Where they lie ---------- */

/** @param {string} kind @param {{x: number, y: number, z: number}} at @param {number} life seconds */
export function layPowerup(kind, { x, y, z }, life) {
  lying.push({ kind, x, y, z, t: 0, life });
}

/** Somewhere near you, but not on top of you: worth a detour. False if there was no room. @param {{x: number, z: number}} marble @param {{isLow: boolean, kind?: string}} what `isLow`: short of health */
export function appear(marble, { isLow, kind }) {
  const all = isLow ? [...ANY, 'heart', 'heart'] : ANY;
  const free = all.filter(k => !lying.some(d => d.kind === k));
  const [mx, mz] = hasRooms() ? [marble.x, marble.z] : [0, 0];
  for (let t = 0; t < 40; t++) {
    const x = mx + rnd(-20, 20);
    const z = mz + rnd(-20, 20);
    const d = Math.hypot(x - marble.x, z - marble.z);
    if (d < 8 || d > 24 || nearPit(x, z, 1.5) || !hasFloorAround(x, z) || isOutOfReach(marble, x, z)) continue;
    layPowerup(kind || free[Math.floor(Math.random() * free.length)], { x, y: ground(x, z).h, z }, LIFE);
    return true;
  }
  return false;
}

/** On a platform above you: there is no way back up. */
const isOutOfReach = (marble, x, z) => isUpLedge(marble, x, z, ground(marble.x, marble.z).h);

const hasFloorAround = (x, z) => [-1.5, 1.5].every(a => isFloor(x + a, z) && isFloor(x, z + a));

/** For clearing a room: a heart if you need one. @param {import('../../types/world').Room} room @param {boolean} isHurt */
export function rewardRoom(room, isHurt) {
  for (let t = 0; t < 40; t++) {
    const x = room.cx + rnd(-8, 8);
    const z = room.cz + rnd(-8, 8);
    if (nearPit(x, z, 1.5)) continue;
    layPowerup(isHurt ? 'heart' : ANY[Math.floor(Math.random() * 3)], { x, y: ground(x, z).h, z }, ROOM_LIFE);
    return;
  }
}

/* ---------- Every step ---------- */

/**
 * @param {number} dt
 * @param {Game} game
 * @param {{bringOne(): void, take(kind: string): void}} doing `bringOne`: it is time for another; `take`: you rolled over one
 */
export function stepPowerups(dt, game, doing) {
  timers.rush = Math.max(0, timers.rush - dt);
  timers.freeze = Math.max(0, timers.freeze - dt);
  if (!game.isRacing() && (timers.next -= dt) <= 0 && lying.length < 2) {
    doing.bringOne();
    timers.next = rnd(7, 11);
  }
  const { marble: M, you } = game;
  for (const d of lying) {
    d.t += dt;
    if (skill.magnet) drawNear(d, dt, game);
    if (M.fall || Math.hypot(d.x - M.x, d.z - M.z) >= you.radius + 1 || Math.abs(M.y - d.y) >= 3) continue;
    d.t = 99;
    doing.take(d.kind);
  }
  clearAway(lying, d => d.t > d.life);
}

/** Magnet: it slides to you over the floor. @param {PowerUp} d @param {number} dt @param {Game} game */
function drawNear(d, dt, { marble: M, groundY }) {
  const x = M.x - d.x;
  const z = M.z - d.z;
  const l = Math.hypot(x, z);
  if (l >= 4 + 2.5 * skill.magnet || l <= 0.1 || !isFloor(d.x + (x / l) * 0.3, d.z + (z / l) * 0.3)) return;
  d.x += (x / l) * 7 * dt;
  d.z += (z / l) * 7 * dt;
  d.y = groundY(d.x, d.z);
}

/** No new one for this many seconds. */
export function waitForNext(seconds) {
  timers.next = seconds;
}

/** To look at, not to change. */
export const views = () => lying.map(readOnly);

export const keepPowerups = () => [...lying];
/** @param {PowerUp[]} kept */
export function restorePowerups(kept) {
  lying.push(...kept);
}
export function clearPowerups() {
  lying.length = 0;
}
/** For a new run. */
export function resetPowerups() {
  clearPowerups();
  stopEffects();
  timers.next = FIRST;
}

export const forTests = { lying, timers };
