// The arena: a level of its own in the arena mode, and as a floor with one room behind the gates (the den).
import { clamp } from '../util.js';
import { stoneOf } from './boss-floors.js';
import { PALETTES } from './looks.js';
import { bankLeft, hill } from './shapes.js';
import { withoutThrowers } from './terrain.js';

/* The arena's ground is always the same. What stands on it is new each visit, by the rules in DESIGN.md: pits to throw enemies in, or vines and a web to bounce off, never both; and two or three columns.
   Clear of the middle (the way out opens there), of where you and a boss land (KEEP), of the pits' run-ups and landings, and of the space in front of vines and webs. */
export const KEEP = [
  [0, 12],
  [-12, 4],
  [12, -4],
  [-4, -14],
  [4, 14],
];
/** In a pit, its run-up or its landing. */
const isByPit = (x, z) => [1, -1].some(k => x * k > 9 && x * k < 21 && z * k > -3);
/** In the space in front of a vine wall or a web. */
const isBefore = ({ a, at, in: inward, from, to }, x, z) => {
  const [deep, along] = a === 'x' ? [x, z] : [z, x];
  return (deep - at) * inward < 8 && along > from - 3 && along < to + 3;
};
/** @type {(x: number, z: number) => boolean} */
const nowhere = () => false;
/** Where you or a boss land. */
const isKept = (x, z) => KEEP.some(k => Math.hypot(k[0] - x, k[1] - z) < 4.5);

/** @param {boolean} vines @param {(x: number, z: number) => boolean} isTaken where no column may stand */
function growArena(vines, isTaken) {
  const strips = [],
    PILLARS = [],
    rand = Math.random,
    flip = () => (rand() < 0.5 ? 1 : -1);
  if (vines) {
    const a = rand() < 0.5 ? 'x' : 'z',
      t = flip() * (9 + rand() * 3),
      w = (rand() * 2 - 1) * 11,
      put = (axis, at, start, what) =>
        strips.push({ a: axis, at, in: at < 0 ? 1 : -1, from: start - 5, to: start + 5, ...what });
    put(a, -24, t, { vine: true });
    put(a, 24, t, { vine: true });
    put(a === 'x' ? 'z' : 'x', -24, w, { web: true });
  } // two vine walls face to face, past the plateau; the web on the other tall wall
  const want = 2 + ((rand() * 2) | 0);
  for (let i = 0; i < 400 && PILLARS.length < want; i++) {
    const x = (rand() * 2 - 1) * 18,
      z = (rand() * 2 - 1) * 18;
    if (
      Math.max(Math.abs(x), Math.abs(z)) < 10 ||
      PILLARS.some(c => Math.hypot(c.x - x, c.z - z) < 9) ||
      isKept(x, z) ||
      isTaken(x, z)
    )
      continue;
    if (vines ? strips.some(strip => isBefore(strip, x, z)) : isByPit(x, z)) continue;
    PILLARS.push({ x, z, r: 0.95, ...(vines && (!PILLARS.length || rand() < 0.4) ? { vine: true } : {}) });
  }
  return { strips, PILLARS };
}
export function arenaWorld(vines = Math.random() < 0.5, isTaken = nowhere) {
  const N = 48,
    h = 24,
    H = new Float32Array((N + 1) ** 2),
    grown = growArena(vines, isTaken),
    shape = (x, z) => {
      let y = clamp((8 - Math.max(Math.abs(x), Math.abs(z))) / 4, 0, 1) * 2.6; // centre plateau
      if (!vines && x >= 13 && x <= 17 && z >= 1 && z <= 7) y += ((z - 1) / 6) * 1.7; // jump ramps before each pit
      if (!vines && x <= -13 && x >= -17 && z <= -1 && z >= -7) y += ((-z - 1) / 6) * 1.7;
      y += 1.1 * hill(Math.hypot(x - 13, z + 13), 7) - 1.2 * hill(Math.hypot(x + 13, z - 13), 8); // round hill, bowl
      const e = Math.max(0, 3 - (h - Math.max(Math.abs(x), Math.abs(z)))) / 3;
      return y + e * e * 1.8 * bankLeft(grown.strips, x, z); // banked rim
    };
  for (let j = 0; j <= N; j++) for (let i = 0; i <= N; i++) H[j * (N + 1) + i] = shape(i - h, j - h);
  return {
    N,
    H,
    F: new Uint8Array(N * N).fill(1),
    RID: new Int8Array(N * N).fill(-1),
    PITS: vines
      ? []
      : [
          { x0: 12, x1: 18, z0: 8, z1: 12, y: 0 },
          { x0: -18, x1: -12, z0: -12, z1: -8, y: 0 },
        ],
    pal: PALETTES[0],
    tex: 'floor.tile',
    D: null,
    ...grown,
    ramp: (x, z) => !vines && ((x > 13 && x < 17 && z > 1 && z < 7) || (x > -17 && x < -13 && z > -7 && z < -1)),
  };
}
/* The arena behind a door: the old arena as a one-room floor, so levels, floor strength and rooms all work as usual. The way out is on the hill in the middle. */
/** @param {number} floor @param {{hasThrowers?: boolean, hasPits?: boolean, isTaken?: (x: number, z: number) => boolean}} [how] `hasPits`: else by chance. `isTaken`: where no column may stand */
export function denWorld(floor, { hasThrowers = true, hasPits, isTaken } = {}) {
  const w = arenaWorld(hasPits === undefined ? undefined : !hasPits, isTaken),
    m = { cx: 0, cz: 0, hx: 24, hz: 24, y: 0, kind: 'den', seen: true, awake: true, alive: 0, id: 0, depth: 0, rot: 0 };
  w.RID.fill(0);
  w.PITS.push({ x0: -2, x1: 2, z0: -2, z1: 2, y: 2.6, exit: true, shut: true });
  return Object.assign(w, hasThrowers ? {} : withoutThrowers(w), {
    pal: PALETTES[floor % PALETTES.length],
    tex: stoneOf(floor),
    D: { rooms: [m], halls: [], exit: m, den: true },
  });
}
