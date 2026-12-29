// The test room, for trying terrain ideas. Only with the debug flag.
import { PALETTES } from './looks.js';
import { bankLeft } from './shapes.js';

/** Far left wall: vines in the middle, bare flat stone either side. Far right wall: webs in the middle, flat stone either side. Mud on the floor. The two near sides keep their bank. */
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
    pal: PALETTES[0],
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
