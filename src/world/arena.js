// The arena, the arena behind a door, and the test room.
import { clamp } from '../util.js';
import { PAL, STONE, bankLeft, cos } from './shared.js';

/* The arena's ground is always the same. What stands on it is new each visit, by the rules in DESIGN.md: pits to throw enemies in, or vines and a web to bounce off, never both; and two or three columns.
   Clear of the middle (the way out opens there), of where you and a boss land (KEEP), of the pits' run-ups and landings, and of the space in front of vines and webs. */
export const KEEP = [
  [0, 12],
  [-12, 4],
  [12, -4],
  [-4, -14],
  [4, 14],
];
function growArena(vines) {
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
      KEEP.some(k => Math.hypot(k[0] - x, k[1] - z) < 4.5)
    )
      continue;
    if (!vines && [1, -1].some(k => x * k > 9 && x * k < 21 && z * k > -3)) continue;
    if (
      strips.some(s => {
        const d = ((s.a === 'x' ? x : z) - s.at) * s.in,
          t = s.a === 'x' ? z : x;
        return d < 8 && t > s.from - 3 && t < s.to + 3;
      })
    )
      continue;
    PILLARS.push({ x, z, r: 0.95, ...(vines && (!PILLARS.length || rand() < 0.4) ? { vine: true } : {}) });
  }
  return { strips, PILLARS };
}
export function arenaWorld(vines = Math.random() < 0.5) {
  const N = 48,
    h = 24,
    H = new Float32Array((N + 1) ** 2),
    grown = growArena(vines),
    shape = (x, z) => {
      let y = clamp((8 - Math.max(Math.abs(x), Math.abs(z))) / 4, 0, 1) * 2.6; // centre plateau
      if (!vines && x >= 13 && x <= 17 && z >= 1 && z <= 7) y += ((z - 1) / 6) * 1.7; // jump ramps before each pit
      if (!vines && x <= -13 && x >= -17 && z <= -1 && z >= -7) y += ((-z - 1) / 6) * 1.7;
      y += 1.1 * cos(Math.hypot(x - 13, z + 13), 7) - 1.2 * cos(Math.hypot(x + 13, z - 13), 8); // round hill, bowl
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
    pal: PAL[0],
    tex: 'floor.tile',
    D: null,
    ...grown,
    ramp: (x, z) => !vines && ((x > 13 && x < 17 && z > 1 && z < 7) || (x > -17 && x < -13 && z > -7 && z < -1)),
  };
}
/* Test room for terrain ideas (debug only). Far left wall: vines in the middle, bare flat stone either side. Far right wall: webs in the middle, flat stone either side. Mud on the floor. The two near sides keep their bank. */
export function labWorld() {
  const N = 48,
    h = 24,
    H = new Float32Array((N + 1) ** 2),
    strips = [
      { a: 'x', at: -24, in: 1, from: -5, to: 5, vine: true },
      { a: 'x', at: 24, in: -1, from: -5, to: 5, vine: true },
      { a: 'x', at: -24, in: 1, from: -20, to: -10 },
      { a: 'z', at: -24, in: 1, from: -3, to: 7, web: true },
      { a: 'z', at: -24, in: 1, from: 11, to: 21 },
    ];
  for (let j = 0; j <= N; j++)
    for (let i = 0; i <= N; i++) {
      const e = Math.max(0, 3 - Math.min(i, j, N - i, N - j)) / 3;
      H[j * (N + 1) + i] = e * e * 1.8 * bankLeft(strips, i - h, j - h);
    }
  return {
    N,
    H,
    F: new Uint8Array(N * N).fill(1),
    RID: new Int8Array(N * N).fill(-1),
    PITS: [],
    pal: PAL[0],
    tex: 'floor.mossy',
    D: null,
    ramp: () => false,
    lab: true,
    strips,
    PILLARS: [
      { x: -9, z: -3, r: 0.95, vine: true },
      { x: -3, z: -9, r: 0.95, vine: true },
      { x: -10, z: -10, r: 0.95, vine: true },
      { x: 11, z: 3, r: 0.95 },
      { x: 2, z: 12, r: 0.95 },
    ],
    muds: [
      { x: 15, z: -13, r: 3.8 },
      { x: -14, z: 13, r: 3.8 },
    ],
    ices: [{ x: 12, z: 12, r: 5 }],
  };
}
/* The arena behind a door: the old arena as a one-room floor, so levels, floor strength and rooms all work as usual. The way out is on the hill in the middle. */
export function denWorld(floor) {
  const w = arenaWorld(),
    m = { cx: 0, cz: 0, hx: 24, hz: 24, y: 0, kind: 'den', seen: true, awake: true, alive: 0, id: 0, depth: 0, rot: 0 };
  w.RID.fill(0);
  w.PITS.push({ x0: -2, x1: 2, z0: -2, z1: 2, y: 2.6, exit: true, shut: true });
  return Object.assign(w, {
    pal: PAL[floor % PAL.length],
    tex: STONE[Math.floor((floor - 1) / 3) % STONE.length],
    D: { rooms: [m], halls: [], exit: m, den: true },
  });
}
