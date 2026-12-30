// The chains the platforms hang from: where, which way they go up, and which pieces of rim they hold.

/** @typedef {import('../../types/world').Chain} Chain */
/** @typedef {import('../../types/world').Rim} Rim */
/** @typedef {import('../../types/world').Room} Room */
/** Where a chain could hang. `ways`: along x and z, the best first. @typedef {{x: number, z: number, ways: number[][]}} Place */

export const STRENGTH = 2; // boosts: the first cracks it, as in the duel
export const [OUT, UP] = [26, 45]; // metres it goes out and up from its corner, to where you no longer see it
const NEAR = 9; // metres out from its corner where a lower platform would be hard to see behind it
const CORNERS = [[-1, 1], [1, -1], [-1, -1], [1, 1]]; // prettier-ignore

/** Does it miss every platform? A higher one would be in its way, and it would hide a lower one. @param {readonly Room[]} rooms @param {Omit<Chain, 'strength'>} chain */
function isClear(rooms, { rm, x, z, ux, uz }) {
  for (let by = 1; by <= OUT; by++) {
    const [a, b] = [x + ux * by, z + uz * by];
    const inTheWay = by < NEAR ? rooms : rooms.slice(0, rm);
    if (inTheWay.some(m => Math.abs(a - m.cx) < m.hx + 1 && Math.abs(b - m.cz) < m.hz + 1)) return false;
  }
  return true;
}

/** Straight away from the corner if it can, else along one side. Not at the corner nearest the camera: along a side it would hang in front of you there. @param {Room} room @returns {Place[]} */
const cornersOf = ({ cx, cz, hx, hz }) =>
  CORNERS.map(([sx, sz]) => {
    const isNearest = sx > 0 && sz > 0;
    const [away, ...aside] = [[sx * Math.SQRT1_2, sz * Math.SQRT1_2], [sx, 0], [0, sz]]; // prettier-ignore
    return { x: cx + sx * hx, z: cz + sz * hz, ways: isNearest ? [away] : [away, ...aside] };
  });

/** Halfway along the two edges at the top of the screen, between two pieces of rim: there you see it from anywhere, and it hides nothing. @param {Room} room @param {readonly Rim[]} rims @returns {Place[]} */
const middlesOf = ({ id, cx, cz, hx, hz }, rims) =>
  ['x', 'z'].flatMap(a => {
    const [at, middle] = a === 'x' ? [cx - hx, cz] : [cz - hz, cx];
    const pieces = rims.filter(rim => rim.rm === id && rim.a === a && rim.at === at && !rim.holds);
    const joints = pieces.map(({ to }) => to).filter(to => pieces.some(({ from }) => from === to));
    const [along] = joints.sort((p, q) => Math.abs(p - middle) - Math.abs(q - middle));
    if (along === undefined) return [];
    return a === 'x' ? [{ x: at, z: along, ways: [[-1, 0]] }] : [{ x: along, z: at, ways: [[0, -1]] }];
  });

/** @param {readonly Room[]} rooms @param {readonly Rim[]} rims @returns {Chain[]} */
export const layChains = (rooms, rims) =>
  rooms.flatMap(room =>
    [...cornersOf(room), ...middlesOf(room, rims)].flatMap(({ x, z, ways }) => {
      const chains = ways.map(([ux, uz]) => ({ rm: room.id, x, z, ux, uz, strength: STRENGTH }));
      return chains.filter(chain => isClear(rooms, chain)).slice(0, 1);
    }),
  );

/** Does this piece end where the chain is? @param {Rim} rim @param {Chain} chain */
const endsAt = ({ a, at, from, to, rm }, { x, z, rm: room }) =>
  rm === room && at === (a === 'x' ? x : z) && [from, to].includes(a === 'x' ? z : x);

/** The rims, with the chain that holds up those beside it. @param {readonly Rim[]} rims @param {readonly Chain[]} chains @returns {Rim[]} */
export const hangRims = (rims, chains) =>
  rims.map(rim => {
    const chain = rim.holds ? -1 : chains.findIndex(c => endsAt(rim, c));
    return chain < 0 ? rim : { ...rim, chain };
  });
