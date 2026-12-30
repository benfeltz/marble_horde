// What waits on the downhill track, standing like bowling pins: scarecrows, or those who live there. And coins along the fast way.
import { all } from '../enemies/roster.js';
import { enemyJoined, exitRoom, isFloor, nearPit, rooms, stretches } from '../world/level.js';
import { along, gatesOf, weaveAt } from '../world/slope.js';

/** @typedef {import('../../types/world').Stretch} Stretch */
/** @typedef {import('../../types/enemies').Enemy} Enemy */
/** Metres along the stretch, metres to the side, and is it a big one? @typedef {[number, number, boolean?]} Spot */

/** A triangle of `rows`, point first. A large one has a big scarecrow in the middle of the back. @returns {Spot[]} */
function pins(t, rows) {
  /** @type {Spot[]} */
  const spots = [];
  for (let a = 0; a < rows; a++)
    for (let b = 0; b <= a; b++)
      spots.push([t + a * 1.5, (b - a / 2) * 1.7, rows > 3 && a === rows - 1 && b === a >> 1]);
  return spots;
}

/** By kind of stretch. @type {Record<string, (g: Stretch) => Spot[]>} */
const STAND = {
  ramp: () => [...pins(6, 4), ...pins(16, 3)],
  stairs: () => {
    /** @type {Spot[]} */
    const spots = [];
    for (let q = 1; q < 6; q++) for (let l = -3; l <= 3; l += 2) spots.push([q * 4 + 1.4, l + (q % 2 ? 0.7 : -0.4)]);
    return spots;
  },
  slalom: g => {
    /** @type {Spot[]} */
    const spots = [];
    for (const [t, l] of gatesOf(g)) spots.push([t, l], [t + 1.6, l - 0.8], [t + 1.6, l + 0.8]);
    return spots;
  },
  jump: () => [[3, -1.8], [3, 1.8], ...pins(20, 2)], // prettier-ignore
};
/** Scarecrows in the corner after a stretch. @returns {Spot[]} */
const corner = g => [[g.L + 4, -1], [g.L + 6, 1], [g.L + 6, -1.5]]; // prettier-ignore

const ASIDE = 2.9; // metres from the middle to a pack
const CLEAR = 1.4; // metres from the middle that nobody stands in
/** A pack on one side, point first. @param {number} t @param {number} rows @param {number} side -1 or 1 @returns {Spot[]} */
const pack = (t, rows, side) =>
  pins(t, rows)
    .map(([a, l, big]) => /** @type {Spot} */ ([a, l * 0.8 + side * ASIDE, big]))
    .filter(([, l]) => l * side > CLEAR);

/** Those who live there stand beside the rails or the water: that takes you past, and you have to leave it to get them. @type {Record<string, (g: Stretch) => Spot[]>} */
const BESIDE = {
  ramp: () => [...pack(4, 3, -1), ...pack(10, 4, 1), ...pack(17, 3, -1)],
  stairs: () => [1, 2, 3, 4, 5].flatMap(q => pack(q * 4 + 0.8, 2, q % 2 ? 1 : -1)),
  slalom: g => [0, 1, 2, 3].flatMap(q => pack(5 + q * 6.5, 2, (q % 2 ? -1 : 1) * g.s)),
  bridge: () => [...pack(2, 3, -1), ...pack(3, 3, 1), ...pack(20.5, 3, 1), ...pack(23, 3, -1)],
  jump: () => [...pack(1, 2, -1), ...pack(3, 2, 1), ...pack(19, 3, 1)],
};

/** Out of the bend, in that corner: the line turns the other way. @returns {Spot[]} */
const outside = g => [[g.L + 2.5, -3], [g.L + 5, -3.2], [g.L + 7.5, -2.8]]; // prettier-ignore

/** @param {(g: Stretch, isLast: boolean) => Spot[]} spotsOf @param {(at: {x: number, z: number, big: boolean, id: number}, g: Stretch) => Enemy} put */
function onEverySpot(spotsOf, put) {
  for (const { id } of rooms()) {
    const g = stretches()[id];
    for (const [t, l, big = false] of spotsOf(g, id === exitRoom().id)) {
      const [x, z] = along(g, t, l);
      if (nearPit(x, z, 0.7) || !isFloor(x, z)) continue;
      put({ x, z, big, id }, g).face = g.ax ? -Math.PI / 2 : Math.PI; // up the track, at you
      enemyJoined(id);
    }
  }
}

/** Puts one down. @typedef {(x: number, z: number, big: boolean, room: number, kind?: string) => Enemy} Add */

/** They can't hurt you, and even a slow hit knocks one over. @param {Add} add */
export const standScarecrows = add =>
  onEverySpot(
    (g, isLast) => [...STAND[g.kind](g), ...(isLast ? [] : corner(g))],
    ({ x, z, big, id }) => dress(add(x, z, big, id)),
  );

/** Each of these takes others with it when you hit it, and stays where it is. */
const BOWLS = Object.freeze({ dungeon: 'gong', mine: 'wheelback', sewers: 'leech' });

/** The crowd that lives there, with one to bowl with on every stretch. A hit at speed is enough for any of them. @param {Add} add @param {import('../enemies/homes.js').Home} home */
export function standLocals(add, { kind }) {
  let stretch = -1;
  onEverySpot(
    (g, isLast) => [...BESIDE[g.kind](g), ...(isLast ? [] : outside(g))],
    ({ x, z, big, id }) => {
      const isFirst = id !== stretch;
      stretch = id;
      const e = add(x, z, big, id, isFirst ? BOWLS[kind] : undefined);
      e.hp = e.mhp = big ? 2 : 1;
      e.stays = isFirst;
      e.sp *= 0.45; // or they would all be on your line before you get there
      return e;
    },
  );
}

/** You came to this stretch: those on it wake, and those behind you give up, so waiting for them wins nothing. @param {number} id */
export function wakeStretch(id) {
  for (const e of all()) e.awake = e.rm === id;
}

/** @param {Enemy} e */
function dress(e) {
  e.hp = e.mhp = e.big ? 2 : 1;
  e.dummy = true;
  e.body = 'imp';
  e.look = e.big ? 3 : all().length % 3;
  e.sp *= 0.45;
  return e;
}

/** Where coins lie: down the middle, and round the columns of a slalom. @returns {number[][]} */
export function coinSpots() {
  const spots = [];
  for (const g of stretches())
    for (let t = 2; t < g.L - 1; t += 2.1) {
      const l = g.kind === 'slalom' ? weaveAt(g, t) : 0;
      const [x, z] = along(g, t, l);
      if (isFloor(x, z) && !nearPit(x, z, 0.8)) spots.push([x, z]);
    }
  return spots;
}
