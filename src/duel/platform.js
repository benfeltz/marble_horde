// The level a duel is fought on: a round platform over lava. It draws itself (platform-art.js); the grid under it is only there to roll on.
import { PALETTES } from '../world/looks.js';

const SIZE = 64; // cells a side: the edge of the grid is far beyond the rim

/** @returns {import('../../types/world').World} */
export const duelWorld = () => ({
  N: SIZE,
  F: new Uint8Array(SIZE * SIZE).fill(1),
  H: new Float32Array((SIZE + 1) ** 2),
  RID: new Int8Array(SIZE * SIZE).fill(-1),
  PITS: [],
  pal: PALETTES[3],
  tex: 'floor.flagstone',
  D: null,
  bare: true,
  ramp: () => false,
});

/** The hole under everything beyond the edge. `y`: where falling starts. */
export const LAVA = Object.freeze({ x0: -99, x1: 99, z0: -99, z1: 99, y: 0 });
export const LAVA_DEPTH = 9; // metres under the platform
