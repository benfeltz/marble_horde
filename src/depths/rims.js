// The low stone rims round the platforms of the depths: where each piece stands, and which ones hold whatever hits them.

/** @typedef {import('../../types/world').Rim} Rim */
/** @typedef {import('../../types/world').Room} Room */
/** @typedef {import('../../types/world').Hall} Hall */

const LONG = 4; // metres of rim that break off together, about
const POST = 1; // metres either side of a ledge that always hold, so you see where it begins
export const DROP = 4; // metres out from the rim that you can fall: beyond that there is nothing

/** The four sides of a room. `a`: the axis across it, `in`: which way is into the room. @param {Room} room */
const sidesOf = ({ cx, cz, hx, hz }) => [
  { a: 'x', at: cx - hx, in: 1, from: cz - hz, to: cz + hz },
  { a: 'x', at: cx + hx, in: -1, from: cz - hz, to: cz + hz },
  { a: 'z', at: cz - hz, in: 1, from: cx - hx, to: cx + hx },
  { a: 'z', at: cz + hz, in: -1, from: cx - hx, to: cx + hx },
];

/** Where a side is open, onto the next platform or from the last, in order. @param {ReturnType<typeof sidesOf>[number]} side @param {readonly Hall[]} halls */
const mouthsOf = ({ a, at, from, to }, halls) =>
  halls
    .filter(hall => hall.flat === (a === 'x') && (a === 'x' ? [hall.x0, hall.x1] : [hall.z0, hall.z1]).includes(at))
    .map(hall => (a === 'x' ? [hall.z0, hall.z1] : [hall.x0, hall.x1]))
    .filter(([lo, hi]) => hi > from && lo < to)
    .sort((p, q) => p[0] - q[0]);

/** One side of a room: posts beside the ledges, and in between pieces that break off. @param {Room} room @param {readonly Hall[]} halls @param {boolean} holds @returns {Rim[]} */
function rimsOf(room, halls, holds) {
  return sidesOf(room).flatMap(side => {
    const { a, at, in: way, from, to } = side;
    /** @returns {Rim} */
    const rim = (lo, hi, isPost) => ({
      a,
      at,
      in: way,
      from: lo,
      to: hi,
      rm: room.id,
      holds: holds || isPost,
      drop: dropBy({ a, at, in: way, from: lo, to: hi }),
    });
    const rims = [];
    let start = from;
    for (const [lo, hi] of [...mouthsOf(side, halls), [to, to]]) {
      const isMouth = lo < to;
      const end = isMouth ? lo - POST : to;
      const count = Math.max(1, Math.round((end - start) / LONG));
      const cut = k => start + Math.round((k * (end - start)) / count);
      for (let k = 0; k < count; k++) if (cut(k + 1) > cut(k)) rims.push(rim(cut(k), cut(k + 1), false));
      if (isMouth) rims.push(rim(Math.max(start, end), lo, true), rim(hi, Math.min(to, hi + POST), true));
      start = hi + POST;
    }
    return rims.filter(({ from: lo, to: hi }) => hi > lo);
  });
}

/** Along the foot of a ledge: what you bounce off there, since the platform above floats. The ground rises to it within a metre. @param {Hall} ledge @returns {Rim} */
const footOf = ({ flat, x0, x1, z0, z1, b }) =>
  flat
    ? { a: 'x', at: x0 + 1, in: 1, from: z0, to: z1, rm: b.id, holds: true }
    : { a: 'z', at: z0 + 1, in: 1, from: x0, to: x1, rm: b.id, holds: true };

/** `firm`: a room whose whole rim holds. @param {{rooms: readonly Room[], halls: readonly Hall[]}} plan @param {Room | null} firm @returns {Rim[]} */
export const layRims = ({ rooms, halls }, firm) => [
  ...rooms.flatMap(room => rimsOf(room, halls, room === firm)),
  ...halls.map(footOf),
];

/** What you can fall into once a piece is gone. @param {Pick<Rim, 'a' | 'at' | 'in' | 'from' | 'to'>} rim */
function dropBy({ a, at, in: way, from, to }) {
  const [near, far] = way > 0 ? [at - DROP, at] : [at, at + DROP];
  return a === 'x' ? { x0: near, x1: far, z0: from, z1: to } : { x0: from, x1: to, z0: near, z1: far };
}
