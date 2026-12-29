// The mine's test room: a loop of track with a cart, a short track over a hole, and a dead end with a cart. Only with the debug flag.
import { layTrack } from '../rails/track.js';
import { MINES } from './looks.js';

const HALF = 24;
const BANK = 3; // metres

/** @param {number} [look] which of the mines' floors, round and round @returns {import('../../types/world').World} */
export function mineRoom(look = 0) {
  const N = HALF * 2;
  const H = new Float32Array((N + 1) ** 2);
  for (let j = 0; j <= N; j++)
    for (let i = 0; i <= N; i++) {
      const up = Math.max(0, BANK - Math.min(i, j, N - i, N - j)) / BANK;
      H[j * (N + 1) + i] = up * up * 1.8;
    }
  return {
    N,
    H,
    F: new Uint8Array(N * N).fill(1),
    RID: new Int8Array(N * N).fill(-1),
    PITS: [{ x0: -3, x1: 3, z0: 5, z1: 10, y: 0 }],
    PILLARS: [
      { x: -11, z: 0, r: 0.95 },
      { x: 11, z: 1, r: 0.95 },
    ],
    ...MINES[look % MINES.length],
    D: null,
    ramp: () => false,
    lab: true,
    tracks: [
      layTrack([[-17, -17], [17, -17], [17, 17], [-17, 17]], { isLoop: true, radius: 8 }), // prettier-ignore
      layTrack([[-12, 7.5], [12, 7.5]]), // prettier-ignore
      layTrack([[-10, -8], [4, -8], [10, -2]], { radius: 5 }), // prettier-ignore
    ],
    carts: [
      { track: 0, s: 6 },
      { track: 2, s: 5 },
    ],
  };
}
