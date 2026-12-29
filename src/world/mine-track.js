// The mines' one long track: along the walls of every room, out through each corridor and back again, until it meets its own start.
import { layTrack } from '../rails/track.js';

/** @typedef {import('../../types/world').LiveRoom} Room */
/** @typedef {import('../../types/world').Hall<Room>} Hall */

const INSET = 3.2; // metres from the wall: just inside the bank
const LANE = 1.8; // metres from a corridor's middle to either of its two lanes
const RADIUS = 2.6; // metres of straight track a bend takes up

/** The sides of a room in the order the track passes them. `out`: towards the wall, `on`: the way the track runs along it. x and z of each. */
const SIDES = [
  { out: [1, 0], on: [0, 1] },
  { out: [0, 1], on: [-1, 0] },
  { out: [-1, 0], on: [0, -1] },
  { out: [0, -1], on: [1, 0] },
];

/** Which side of a room a corridor leaves by. @param {Room} room @param {Hall} hall */
const sideOf = (room, { flat, a }) => (flat ? (a === room ? 0 : 2) : a === room ? 1 : 3);

/** A spot by one side of a room. `along`: metres past the middle of that side, the way the track runs; or a corridor's lane, before or after its middle. @param {Room} room @param {number} side @param {number} along @returns {[number, number]} */
function spot({ cx, cz, hx, hz }, side, along) {
  const { out, on } = SIDES[side];
  const [far, wide] = [hx - INSET, hz - INSET];
  return [cx + out[0] * far + on[0] * along, cz + out[1] * wide + on[1] * along];
}

/** How far a corridor's middle is from the middle of a room's side, the way the track runs. @param {Room} room @param {Hall} hall @param {number} side */
function middleOf({ cx, cz }, { x0, x1, z0, z1, flat }, side) {
  const { on } = SIDES[side];
  return flat ? ((z0 + z1) / 2 - cz) * on[1] : ((x0 + x1) / 2 - cx) * on[0];
}

/** Round a room from one lane of the corridor you came by to its other lane, visiting every room beyond on the way. @param {Room} room @param {Hall[]} halls @param {Hall | null} from @returns {[number, number][]} */
function round(room, halls, from) {
  const first = from ? sideOf(room, from) : 0;
  const corners = [];
  for (let k = 0; k < 4; k++) {
    const side = (first + k) % 4;
    const hall = halls.find(h => (h.a === room || h.b === room) && h !== from && sideOf(room, h) === side);
    if (hall) {
      const middle = middleOf(room, hall, side);
      const next = hall.a === room ? hall.b : hall.a;
      corners.push(spot(room, side, middle - LANE), ...round(next, halls, hall), spot(room, side, middle + LANE));
    }
    const { on } = SIDES[side];
    corners.push(spot(room, side, (on[0] ? room.hx : room.hz) - INSET));
  }
  if (!from) return corners;
  const middle = middleOf(room, from, first);
  return [spot(room, first, middle + LANE), ...corners, spot(room, first, middle - LANE)];
}

/** Rooms and corridors must make a tree: no way round in a circle. @param {{rooms: Room[], halls: Hall[]}} plan */
export const layPerimeter = ({ rooms, halls }) => layTrack(round(rooms[0], halls, null), { isLoop: true, radius: RADIUS }); // prettier-ignore
