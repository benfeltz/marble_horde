// Breaks the mines' track in the large rooms, so nobody rides all the way to the exit past every crowd.
import { isInBend } from '../rails/bend.js';
import { thrownFrom } from '../rails/breaks.js';
import { placeAt } from '../rails/track.js';
import { GRAVITY } from './physics.js';
import { nearBox } from './plan.js';
import { feature } from './rooms.js';

/** @typedef {import('../../types/world').World} World */
/** @typedef {import('../../types/world').Track} Track */
/** @typedef {import('../../types/world').Break} Break */
/** @typedef {import('../../types/world').LiveRoom} Room */
/** The track from where it comes into a room to where it leaves it, metres along it. @typedef {{room: Room, from: number, to: number}} Pass */

const LARGE = 24; // metres, both half sides together
const GONE = 4.5; // metres of track
const RUN_UP = 3; // metres of whole track between a corridor and a break
const INWARD = [0.8, 1.4, 0.45]; // how far you turn into the room, for each part that goes on along the rails: the first that lands well
const RIDES = [10, 15, 19]; // metres a second: slow and fast riders both have to land well
const STEP = 0.02; // seconds
const ROLLS = [0.25]; // seconds after landing that must be free too: time to steer
const FAR_ROLLS = [0.25, 0.5, 0.75, 1, 1.25]; // the same in an arena, where you may be busy with a crowd
const CLEAR = 1.4; // metres between where you fly low and a hole or a column

const roomAt = (rooms, { x, z }) => rooms.find(m => Math.abs(x - m.cx) < m.hx && Math.abs(z - m.cz) < m.hz);

/** In the order of the track. The first room is left out, as the track begins and ends there. @param {Track} track @param {Room[]} rooms @returns {Pass[]} */
function passes(track, rooms) {
  /** @type {Pass[]} */
  const found = [];
  for (let s = 0; s < track.length; s++) {
    const room = roomAt(rooms, placeAt(track, s));
    const last = found[found.length - 1];
    if (last?.room === room && last?.to === s - 1) last.to = s;
    else if (room) found.push({ room, from: s, to: s });
  }
  return found.filter(({ room }) => room.id > 0);
}

/** Where you fly, where you touch the floor, and a little further on. @param {{x: number, z: number}} from @param {{vx: number, vz: number, vy: number}} thrown @param {Into} room */
function landing({ x, z }, { vx, vz, vy }, { heightAt, rolls = ROLLS }) {
  const at = by => [x + vx * by, z + vz * by];
  const y = heightAt(x, z);
  let t = STEP;
  while (t < 2 && y + vy * t - (GRAVITY * t * t) / 2 > heightAt(x + vx * t, z + vz * t)) t += STEP;
  return { way: [t / 4, t / 2, (t * 3) / 4].map(at), floor: [t, ...rolls.map(more => t + more)].map(at) };
}

/** The room a break throws you into: its middle, how high its floor is, and which seconds after landing must be free. @typedef {{cx: number, cz: number, heightAt: (x: number, z: number) => number, rolls?: readonly number[]}} Into */

/** @param {Room} room @returns {Into} */
const into = room => ({ cx: room.cx, cz: room.cz, heightAt: (x, z) => feature(room, x - room.cx, z - room.cz) });

/** Is there floor to land on, for whoever comes from either side? @param {World} world @param {Track} track @param {Into} room @param {Break} gone */
function landsWell({ PITS, PILLARS = [] }, track, room, gone) {
  const { heightAt } = room;
  const isOpen = ([x, z]) => !PILLARS.some(c => Math.hypot(c.x - x, c.z - z) < c.r + CLEAR);
  const isFree = ([x, z]) => isOpen([x, z]) && !PITS.some(pit => nearBox(pit, x, z, CLEAR));
  return [1, -1].every(way => {
    const { x, z, tx, tz } = placeAt(track, way > 0 ? gone.s0 : gone.s1);
    const from = { x, z, tx: tx * way, tz: tz * way };
    return RIDES.every(v => {
      const { way: over, floor } = landing(from, thrownFrom(gone, from, v, heightAt), room);
      return over.every(isOpen) && floor.every(isFree);
    });
  });
}

/** With its middle here, if that will do: on a straight, and where you land on your feet. @param {World} world @param {Track} track @param {Into} room @param {number} s @returns {Break | null} */
function breakHere(world, track, room, s) {
  if ([-GONE, -GONE / 2, 0, GONE / 2, GONE].some(by => isInBend(track, s + by))) return null;
  const { x, z, tx, tz } = placeAt(track, s);
  const side = Math.sign(-tz * (room.cx - x) + tx * (room.cz - z)) || 1;
  for (const inward of INWARD) {
    const gone = { s0: s - GONE / 2, s1: s + GONE / 2, inX: -tz * side * inward, inZ: tx * side * inward };
    if (landsWell(world, track, room, gone)) return Object.freeze(gone);
  }
  return null;
}

/** As near the middle of the pass as it goes. @param {World} world @param {Track} track @param {Pass} pass */
function breakIn(world, track, { room, from, to }) {
  const middle = (from + to) / 2;
  const most = (to - from) / 2 - RUN_UP - GONE / 2;
  for (let by = 0; by <= most; by += 0.5)
    for (const s of [middle + by, middle - by]) {
      const gone = breakHere(world, track, into(room), s);
      if (gone) return gone;
    }
  return null;
}

/** The passes on the way from the start to the exit room, whichever way round you ride. @param {Pass[]} all in the order of the track @param {Room} exit */
function waysToExit(all, exit) {
  const [first, last] = [all.findIndex(({ room }) => room === exit), all.findLastIndex(({ room }) => room === exit)];
  return [all.slice(0, first + 1), all.slice(last)];
}

/** The track with pieces missing: in every pass through a large room where you can land, and at least one on either way to the exit, in a smaller room if need be. @param {World} world @param {Track} track @returns {Track} */
export function breakTrack(world, track) {
  const { rooms, exit } = world.D;
  const all = passes(track, rooms);
  /** @type {Map<Pass, Break | null>} */
  const found = new Map();
  const tryIn = pass => found.set(pass, found.get(pass) ?? breakIn(world, track, pass)).get(pass);
  all.filter(({ room }) => room.hx + room.hz >= LARGE).forEach(tryIn);
  for (const way of waysToExit(all, exit)) if (!way.some(pass => found.get(pass))) way.some(tryIn);
  const breaks = all.map(pass => found.get(pass)).filter(gone => !!gone);
  return Object.freeze({ ...track, breaks: Object.freeze(breaks) });
}

/** A loop round one room with pieces missing, by chance but well apart. Fewer if there is no safe landing. @param {World} world @param {Track} track @param {Into} room @param {number} count @returns {Track} */
export function breakLoop(world, track, room, count) {
  const breaks = [];
  const apart = track.length / (count + 1); // metres
  const isApart = s => breaks.every(({ s0 }) => Math.abs(s - s0) > apart && Math.abs(s - s0) < track.length - apart);
  for (let tries = 0; tries < 80 && breaks.length < count; tries++) {
    const s = GONE + Math.random() * (track.length - 2 * GONE);
    const gone = isApart(s) ? breakHere(world, track, { ...room, rolls: FAR_ROLLS }, s) : null;
    if (gone) breaks.push(gone);
  }
  return Object.freeze({ ...track, breaks: Object.freeze(breaks) });
}
