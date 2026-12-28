// The level you are on. Everyone may read these; only enterWorld replaces them.
import { clamp } from '../util.js';

export let WORLD = null;
export let N,
  HALF,
  F,
  H,
  RID,
  PITS = [],
  PILLARS = [],
  D = null; // cells per side, half of that, floor mask, corner heights, room id per cell, pits, columns, dungeon (null in the arena)
export function enterWorld(w) {
  WORLD = w;
  ({ N, H, F, RID, PITS, D } = w);
  PILLARS = w.PILLARS || [];
  HALF = N / 2;
}

export const isFloor = (x, z) => {
  const i = Math.floor(x + HALF),
    j = Math.floor(z + HALF);
  return i >= 0 && j >= 0 && i < N && j < N && F[j * N + i] === 1;
};
export const roomAt = (x, z) => (isFloor(x, z) ? RID[Math.floor(z + HALF) * N + Math.floor(x + HALF)] : -1);
export const inPit = (x, z) => PITS.find(p => !p.shut && x > p.x0 && x < p.x1 && z > p.z0 && z < p.z1);
export const nearPit = (x, z, r) =>
  PITS.some(p => x > p.x0 - r && x < p.x1 + r && z > p.z0 - r && z < p.z1 + r) ||
  PILLARS.some(c => Math.hypot(x - c.x, z - c.z) < r + c.r); // or a column: nothing should be put down there
export const inCol = (x, z, r) =>
  PILLARS.find(c => Math.abs(x - c.x) < r + c.r && Math.hypot(x - c.x, z - c.z) < r + c.r);
const gs = { h: 0, gx: 0, gz: 0 };
export function ground(x, z) {
  const u = clamp(x + HALF, 0, N - 0.001),
    v = clamp(z + HALF, 0, N - 0.001),
    i = u | 0,
    j = v | 0,
    a = u - i,
    b = v - j,
    k = j * (N + 1) + i;
  const p = H[k],
    q = H[k + 1],
    r = H[k + N + 1],
    s = H[k + N + 2];
  gs.h = (p * (1 - a) + q * a) * (1 - b) + (r * (1 - a) + s * a) * b;
  gs.gx = (q - p) * (1 - b) + (s - r) * b;
  gs.gz = (r - p) * (1 - a) + (s - q) * a;
  return gs;
}
