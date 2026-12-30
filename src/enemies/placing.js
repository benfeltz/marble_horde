// Where enemies stand when a floor is new, and where the arena mode lets the next one in. The order of the random draws matters to the recorded runs.
import { rnd } from '../util.js';
import { isBossFloor } from '../world/boss-floors.js';
import { exitRoom, inPit, isFloor, isOverLava, nearPit, rooms } from '../world/level.js';
import { waterAt } from '../sewers/water.js';
import { companyOf } from './company.js';
import { swarmsOf } from './homes.js';
import { SPECIALS, livesAt, pickSpecials } from './kinds/index.js';
import * as roster from './roster.js';

/** Room kept free in the roster for those that turn up later: helpers, bones that rise. */
export const FULL = roster.MOST - 60;

/** @typedef {import('../../types/world').Room} Room */
/** @typedef {import('./homes.js').Home} Home */
/** `enemy` puts one down, `boss` the boss of a room. @typedef {{enemy: (x: number, z: number, room: Room, more: {big?: boolean, kind?: string, skull?: boolean}) => void, boss: (room: Room) => void}} Hands */

const isCrowded = (x, z) => nearPit(x, z, 1.2) || roster.all().some(e => Math.hypot(e.x - x, e.z - z) < 2.5);

/** One kind, near the corners of the room and apart from each other. @param {Room} room @param {string} kind @param {number} count @param {Hands['enemy']} enemy */
function putInCorners(room, kind, count, enemy) {
  for (let i = 0, tries = 0; i < count && tries < 60; tries++) {
    const left = rnd(0, 1) < 0.5 ? -1 : 1;
    const top = rnd(0, 1) < 0.5 ? -1 : 1;
    const x = room.cx + left * (room.hx - rnd(4, 6));
    const z = room.cz + top * (room.hz - rnd(4, 6));
    if (isCrowded(x, z)) continue;
    enemy(x, z, room, { kind });
    i++;
  }
}

/** One kind, anywhere in the room but apart from the others; `isWet`: only in water, so none if it has none. @param {Room} room @param {{kind: string, count: number, isWet: boolean}} who @param {Hands['enemy']} enemy */
function putAbout(room, { kind, count, isWet }, enemy) {
  for (let i = 0, tries = 0; i < count && tries < 150; tries++) {
    const x = room.cx + rnd(-1, 1) * (room.hx - 3);
    const z = room.cz + rnd(-1, 1) * (room.hz - 3);
    if ((isWet && !waterAt(x, z)) || isCrowded(x, z)) continue;
    enemy(x, z, room, { kind });
    i++;
  }
}

const HORDE = 8; // metres from the middle of a platform of the depths: you drop into the thick of them

/** The crowd, all over the room. Deeper down more of them are big. @param {Room} room @param {number} count @param {number} floor @param {Hands['enemy']} enemy */
function putCrowd(room, count, floor, enemy) {
  const [wide, deep] = isOverLava() ? [HORDE, HORDE] : [room.hx - 2, room.hz - 2];
  const everyBig = Math.max(5, 10 - floor);
  for (let i = 0, tries = 0; i < count && tries < 900 && roster.all().length < FULL; tries++) {
    const x = room.cx + rnd(-wide, wide);
    const z = room.cz + rnd(-deep, deep);
    if (nearPit(x, z, 0.8)) continue;
    enemy(x, z, room, { big: i % everyBig === 4 });
    i++;
  }
}

const SWARM = 1.7; // times as many as there would be in a crowd
const NEST = 4; // metres: they wake up in a heap

/** Skulls instead of the crowd, in heaps on both sides of the room. @param {Room} room @param {number} crowd how many of the crowd it would have @param {Hands['enemy']} enemy */
function putSwarm(room, crowd, enemy) {
  const count = Math.round(crowd * SWARM);
  for (let i = 0, tries = 0; i < count && tries < 900 && roster.all().length < FULL; tries++) {
    const side = i % 2 ? 1 : -1;
    const x = room.cx + side * room.hx * 0.45 + rnd(-NEST, NEST);
    const z = room.cz - side * room.hz * 0.45 + rnd(-NEST, NEST);
    if (nearPit(x, z, 0.8) || !isFloor(x, z)) continue;
    enemy(x, z, room, { skull: true });
    i++;
  }
}

/** The rooms that skulls have to themselves: never the last one. @param {Home | null} home @returns {Room[]} */
function swarmRooms(home) {
  if (!home || !swarmsOf(home)) return [];
  const free = rooms().slice(1).filter(room => room !== exitRoom()); // prettier-ignore
  const picked = [];
  while (picked.length < swarmsOf(home) && free.length)
    picked.push(...free.splice((Math.random() * free.length) | 0, 1));
  return picked;
}

/** Those who live in this part of the run. @param {{floor: number, home: Home}} at @param {Room} room @param {Hands['enemy']} enemy */
function putLocals(at, room, enemy) {
  for (const { kind, count } of companyOf(at)) putAbout(room, { kind, count, isWet: !!SPECIALS[kind]?.isWet }, enemy);
}

/** Without parts: the floor decides. @param {number} floor @param {Room} room @param {Hands['enemy']} enemy */
function putSpecials(floor, room, enemy) {
  for (const kind of pickSpecials(floor)) {
    const isPair = kind === 'spider' || (kind === 'knight' && floor > 6);
    putInCorners(room, kind, isPair ? 2 : 1, enemy);
  }
  if (livesAt('toad', floor, null)) {
    putInCorners(room, 'toad', 1 + ((Math.random() * Math.min(3, (floor - 1) / 2)) | 0), enemy);
  }
  if (livesAt('turret', floor, null)) {
    putInCorners(room, 'turret', (Math.random() * Math.min(3.5, 1 + floor / 3)) | 0, enemy);
  }
}

/** How many of the crowd stand in a room. Fewer on the platforms of the depths: there you come down fast and need room to stay fast. @param {boolean} isExit @param {number} floor */
function crowdOf(isExit, floor) {
  if (isOverLava()) return isExit ? 22 : 19;
  return (isExit ? 16 : 11) + Math.min(14, floor * 2);
}

/** Whether a boss waits at the end of the floor you are on. The depths have none: the rival at the bottom is theirs. @param {number} floor */
export const hasBoss = floor => isBossFloor(floor) && !isOverLava();

/** Every room but the one you start in. Every third floor a boss has the exit room to itself. @param {number} floor @param {Hands} hands @param {{as?: number, home?: Home | null}} [who] `as`: which floor's enemies, `home`: the part of the run */
export function fillFloor(floor, { enemy, boss }, { as = floor, home = null } = {}) {
  const [, ...others] = rooms();
  const swarms = swarmRooms(home);
  for (const room of others) {
    const isExit = room === exitRoom();
    if (isExit && hasBoss(floor)) {
      boss(room);
      continue;
    }
    if (swarms.includes(room)) {
      putSwarm(room, crowdOf(isExit, as), enemy);
      continue;
    }
    if (home) putLocals({ floor: as, home }, room, enemy);
    else putSpecials(as, room, enemy);
    putCrowd(room, crowdOf(isExit, as), as, enemy);
  }
}

/** For the chest: the side room that is furthest in, if there is one. @returns {Room | undefined} */
export function deepestSideRoom() {
  const [, ...others] = rooms();
  return others.filter(m => m !== exitRoom()).sort((a, b) => b.depth - a.depth)[0];
}

/** A place in the arena mode, not too near the marble. Null if it can't find one. @param {{x: number, z: number}} marble */
export function openSpot(marble) {
  for (let tries = 0; tries < 30; tries++) {
    const x = rnd(-22, 22);
    const z = rnd(-22, 22);
    if (Math.hypot(x - marble.x, z - marble.z) >= 11 && !inPit(x, z)) return { x, z };
  }
  return null;
}
