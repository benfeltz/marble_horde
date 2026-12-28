// The first room of a new player's first floor: who gets the lesson, and where its pictures and straw dummies go.
import { clamp } from '../util.js';

/** @typedef {[number, number]} Spot x and z */
/** A direction on the floor, one step long. @typedef {{x: number, z: number}} Way */

/** The dummy to tap at: metres from the middle of the room towards the way out, and to the side. */
const TO_TAP = [5.2, -3.4];
/** The ones to flick at stand in the corridor like bowling pins: metres past the edge of the room, and to the side. */
const PINS = [[2.4, 0], [3.6, -0.75], [3.6, 0.75], [4.8, -1.5], [4.8, 0], [4.8, 1.5]]; // prettier-ignore
const FROM_WALL = 4.2; // the marble starts this far from it, on level floor
const START = -5.5; // metres from the middle of the room, so away from the way out
const TAP_PICTURE = 1;
const FLICK_PICTURE = 3; // metres before the edge
const ABOVE = 2.9; // the first picture is just above the marble on screen

/** `isAsked`: by the address, for trying it out. @param {{mode: string, floor: number}} run @param {{taught?: boolean, stats?: {runs?: number}}} save @param {boolean} isAsked */
export const isWanted = ({ mode, floor }, save, isAsked) =>
  mode === 'dungeon' && floor === 1 && (isAsked || (!save.taught && !(save.stats?.runs > 0)));

/** @typedef {import('../../types/world').Room} Room */
/** @param {readonly Room[]} rooms @param {readonly import('../../types/world').Hall<Room>[]} halls */
export function layOut([room, next], halls) {
  /** @type {Way} */
  const way = { x: Math.sign(next.gx - room.gx), z: Math.sign(next.gz - room.gz) };
  const hall = halls.find(h => (h.a === room && h.b === next) || (h.b === room && h.a === next));
  const long = way.x ? room.hx : room.hz; // from the middle to the way out
  const aside = way.x ? (hall.z0 + hall.z1) / 2 - room.cz : (hall.x0 + hall.x1) / 2 - room.cx; // the way out is not always in the middle
  /** @returns {Spot} */
  const at = (along, side = 0) =>
    way.x ? [room.cx + way.x * along, room.cz + aside + side] : [room.cx + aside + side, room.cz + way.z * along];
  const inside = (v, middle, half) => clamp(v, middle + FROM_WALL - half, middle + half - FROM_WALL);
  const [x, z] = at(START);
  /** @type {Spot} */
  const start = [inside(x + ABOVE, room.cx, room.hx), inside(z + ABOVE, room.cz, room.hz)];
  /** @type {Spot} */
  const lean = [start[0] - ABOVE, start[1] - ABOVE];
  const dummies = [at(TO_TAP[0], TO_TAP[1]), ...PINS.map(([along, side]) => at(long + along, side))];
  return { way, start, lean, tap: at(TAP_PICTURE), flick: at(long - FLICK_PICTURE), dummies };
}
