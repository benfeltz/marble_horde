// The downhill track after a boss: stretches down a mountain, a hole at the bottom. What else a part of the run puts on it is in src/downhill/themes.js.
import { blankPlan, fill, raise } from './plan.js';
import { stoneOf } from './boss-floors.js';
import { PALETTES } from './looks.js';

/* Stretches run +x and +z in turn, so on screen the track zigzags down towards you.
   `t` is metres along a stretch, `l` metres to the side. A new kind of stretch needs a line in DROP_AT and in LONG. */
export const HALFWIDE = 5;
/** The way through a slalom: past its four columns, `every` so many metres, `aside` of the middle on the other side of each. */
const WEAVE = Object.freeze({ from: 3, every: 6.5, aside: 1.7, columns: 4 });
const DROP_AT = {
  ramp: t => 0.4 * t,
  stairs: t => Math.floor(t / 4) * 1.45 + Math.max(0, (t % 4) - 3) * 1.45,
  slalom: t => 0.3 * t,
  bridge: t => 0.3 * t,
  jump: t => 0.3 * Math.min(t, 8) + 0.3 * Math.max(0, t - 18) - (t > 8 && t <= 13 ? ((t - 8) / 5) * 1.9 : 0),
};
const LONG = { ramp: 22, stairs: 25, slalom: 26, bridge: 28, jump: 24 };
const USUAL = Object.freeze(['ramp', 'stairs', 'slalom', 'jump']); // in this order: the daily track draws from it

/** From metres along a stretch and to the side, to a place in the world. */
export const along = (g, t, l) => (g.ax ? [g.x + HALFWIDE + t, g.z + l] : [g.x + l, g.z + HALFWIDE + t]);
/** Where that way passes the columns: metres along, and to the side. @param {import('../../types/world').Stretch} g @returns {[number, number][]} */
export const gatesOf = ({ s }) =>
  Array.from({ length: WEAVE.columns }, (_, q) => [WEAVE.from + q * WEAVE.every, (q % 2 ? 1 : -1) * WEAVE.aside * s]);
/** The same way anywhere, in one smooth line: metres to the side. @param {import('../../types/world').Stretch} g @param {number} t */
export const weaveAt = ({ s }, t) =>
  Math.sin(((t - WEAVE.from) / WEAVE.every) * Math.PI + Math.PI / 2) * -WEAVE.aside * s;
/** And back. */
const place = (g, x, z) => (g.ax ? [x - g.x - HALFWIDE, z - g.z] : [z - g.z - HALFWIDE, x - g.x]);

/**
 * Never the same stretch twice running, and a fair mix: the next is one of those there are fewest of.
 * One draw each, and no sorting by chance: browsers sort in different ways, and the daily track must be the same in all of them.
 */
function pickKinds(many, from) {
  const kinds = ['ramp'];
  const count = k => kinds.filter(other => other === k).length;
  while (kinds.length < many) {
    const others = from.filter(k => k !== kinds[kinds.length - 1]);
    const fewest = Math.min(...others.map(count));
    const rare = others.filter(k => count(k) === fewest);
    kinds.push(rare[Math.floor(Math.random() * rare.length)]);
  }
  return kinds;
}

/** What stands on a stretch. */
const FURNISH = {
  ramp: (g, { pads }) => addPad(g, 2, pads),
  slalom: (g, { PILLARS }) => {
    g.s = Math.random() < 0.5 ? -1 : 1;
    for (let q = 0; q < WEAVE.columns; q++) {
      const [x, z] = along(g, WEAVE.from + q * WEAVE.every, (q % 2 ? -2.1 : 2.1) * g.s);
      PILLARS.push({ x, z, r: 0.95 });
    }
  },
  /** No floor from side to side. The rails go across. */
  bridge: (g, { PITS }) => {
    const [a, b] = along(g, 9, -HALFWIDE);
    const [c, d] = along(g, 19, HALFWIDE);
    const box = { x0: Math.min(a, c), x1: Math.max(a, c), z0: Math.min(b, d), z1: Math.max(b, d) };
    PITS.push({ ...box, y: g.y - DROP_AT.bridge(19), gap: true, flat: g.ax, out: along(g, 21.5, 0) });
  },
  jump: (g, { pads, PITS }) => {
    addPad(g, 4, pads);
    const [a, b] = along(g, 14, -3);
    const [c, d] = along(g, 18, 3);
    const box = { x0: Math.min(a, c), x1: Math.max(a, c), z0: Math.min(b, d), z1: Math.max(b, d) };
    PITS.push({ ...box, y: g.y - 2.4, out: along(g, 21.5, 0) });
  },
};
function addPad(g, t, pads) {
  const [x, z] = along(g, t, 0);
  pads.push({ x, z, ax: g.ax, t: 0 });
}

/** The cells of a stretch and the corner after it. */
function boxOf({ ax, x, z }, ex, ez) {
  const W = HALFWIDE;
  return ax ? { x0: x + W, x1: ex + W, z0: z - W, z1: z + W } : { x0: x - W, x1: x + W, z0: z + W, z1: ez + W };
}

const roomOf = ({ x0, x1, z0, z1 }, { y, kind, i }) => ({
  cx: (x0 + x1) / 2,
  cz: (z0 + z1) / 2,
  hx: (x1 - x0) / 2,
  hz: (z1 - z0) / 2,
  ...{ y, kind, seen: !i, awake: false, alive: 0, id: i, depth: i, rot: 0 },
});

/** Height of the track at a point, and how much of a corner it is (0 to 1). */
function trackAt(segs, x, z) {
  let y = 0;
  let corner = 1;
  for (const g of segs) {
    const [t, l] = place(g, x, z);
    if (Math.abs(l) > HALFWIDE || t < 0 || t > g.L + 2 * HALFWIDE) continue;
    if (t > g.L) {
      y = g.end;
      continue;
    }
    y = g.y - DROP_AT[g.kind](t);
    corner = Math.max(0, 1 - Math.min(t, g.L - t) / 4);
  }
  return { y, corner };
}

const onRamp = (segs, x, z) =>
  segs.some(g => {
    const [t, l] = place(g, x, z);
    return g.kind === 'jump' && t > 8 && t < 13 && Math.abs(l) < 3;
  });

/** @param {number} floor the one you leave @param {readonly string[]} [from] the kinds of stretches it may have */
export function slopeWorld(floor, from = USUAL) {
  const plan = blankPlan(176);
  const W = HALFWIDE;
  const start = -plan.N / 2 + 10;
  const built = { PITS: [], PILLARS: [], pads: [] };
  const rooms = [];
  const segs = [];
  const firstAlongX = Math.random() < 0.5;
  let [x, z, y] = [start, start, 0];
  pickKinds(Math.min(8, 5 + floor / 3), from).forEach((kind, i) => {
    const L = LONG[kind];
    const ax = (i % 2 === 0) === firstAlongX;
    const g = { kind, L, ax, x, z, y, i };
    segs.push(g);
    y -= DROP_AT[kind](L);
    g.end = y;
    if (ax)
      x += L + 2 * W; // from the middle of one corner to the middle of the next
    else z += L + 2 * W;
    const box = boxOf(g, x, z);
    fill(plan, box, i);
    rooms.push(roomOf(box, g));
    FURNISH[kind]?.(g, built);
  });
  fill(plan, { x0: start - W, x1: start + W, z0: start - W, z1: start + W }, 0);
  built.PITS.push({ x0: x - 2, x1: x + 2, z0: z - 2, z1: z + 2, y, exit: true, shut: false });
  raise(plan, 4, (X, Z, q) => {
    const at = trackAt(segs, X, Z);
    return at.y + q * q * (0.7 + 2.1 * at.corner); // corners are banked higher, to carry you round
  });
  return {
    ...plan,
    PITS: built.PITS,
    PILLARS: built.PILLARS,
    pal: PALETTES[floor % PALETTES.length],
    tex: stoneOf(floor),
    D: { rooms, halls: [], exit: rooms[rooms.length - 1], slope: true, segs, pads: built.pads },
    ramp: (X, Z) => onRamp(segs, X, Z),
  };
}
