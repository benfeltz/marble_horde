// Breaks the mines' track in every large room, so nobody gets past a crowd without meeting it.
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
const RUN_UP = 6; // metres of whole track between a corridor and a break
const RIDES = [10, 15, 19]; // metres a second: slow and fast riders both have to land well
const STEP = 0.02; // seconds
const ROLLS = 0.25; // seconds after landing: time to steer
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

/** Where you touch the floor, and a little further on. @param {{x: number, z: number}} from @param {{vx: number, vz: number, vy: number}} thrown @param {(x: number, z: number) => number} heightAt */
function landing({ x, z }, { vx, vz, vy }, heightAt) {
  const y = heightAt(x, z);
  let t = STEP;
  while (t < 2 && y + vy * t - (GRAVITY * t * t) / 2 > heightAt(x + vx * t, z + vz * t)) t += STEP;
  return [t, t + ROLLS].map(by => [x + vx * by, z + vz * by]);
}

/** Is there floor to land on, for whoever comes from either side? @param {World} world @param {Track} track @param {Room} room @param {Break} gone */
function landsWell({ PITS, PILLARS = [] }, track, room, gone) {
  const heightAt = (x, z) => feature(room, x - room.cx, z - room.cz);
  const isFree = ([x, z]) =>
    !PITS.some(pit => nearBox(pit, x, z, CLEAR)) && !PILLARS.some(c => Math.hypot(c.x - x, c.z - z) < c.r + CLEAR);
  return [1, -1].every(way => {
    const { x, z, tx, tz } = placeAt(track, way > 0 ? gone.s0 : gone.s1);
    const from = { x, z, tx: tx * way, tz: tz * way };
    return RIDES.every(v => landing(from, thrownFrom(gone, from, v, heightAt), heightAt).every(isFree));
  });
}

/** With its middle here, if that will do: on a straight, and where you land on your feet. @param {World} world @param {Track} track @param {Room} room @param {number} s @returns {Break | null} */
function breakHere(world, track, room, s) {
  if ([-GONE, -GONE / 2, 0, GONE / 2, GONE].some(by => isInBend(track, s + by))) return null;
  const { x, z, tx, tz } = placeAt(track, s);
  const side = Math.sign(-tz * (room.cx - x) + tx * (room.cz - z)) || 1;
  const gone = { s0: s - GONE / 2, s1: s + GONE / 2, inX: -tz * side, inZ: tx * side };
  return landsWell(world, track, room, gone) ? Object.freeze(gone) : null;
}

/** As near the middle of the pass as it goes. @param {World} world @param {Track} track @param {Pass} pass */
function breakIn(world, track, { room, from, to }) {
  const middle = (from + to) / 2;
  const most = (to - from) / 2 - RUN_UP - GONE / 2;
  for (let by = 0; by <= most; by += 0.5)
    for (const s of [middle + by, middle - by]) {
      const gone = breakHere(world, track, room, s);
      if (gone) return gone;
    }
  return null;
}

/** The track with a piece missing from every way through a large room. @param {World} world @param {Track} track @returns {Track} */
export function breakTrack(world, track) {
  const large = passes(track, world.D.rooms).filter(({ room }) => room.hx + room.hz >= LARGE);
  const breaks = large.map(pass => breakIn(world, track, pass)).filter(gone => gone !== null);
  return Object.freeze({ ...track, breaks: Object.freeze(breaks) });
}
