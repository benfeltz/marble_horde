// What a dungeon room has to roll on. Heights are measured from the middle of the room.
import { clamp } from '../util.js';
import { hill, spin } from './shapes.js';

export const KINDS = ['jump', 'bowl', 'bumps', 'ring', 'plateau', 'twin'];

const SHAPE = {
  jump: (x, z, rot) => {
    const [u, v] = spin(rot, x, z);
    return Math.abs(u) <= 3 && v >= -7 && v <= -1 ? ((v + 7) / 6) * 1.7 : 0;
  },
  bowl: (x, z) => -1.2 * hill(Math.hypot(x, z), 8),
  bumps: (x, z) => 0.8 * hill(Math.hypot(Math.abs(x) - 4.5, Math.abs(z) - 4.5), 3.5),
  ring: (x, z) => 0.75 * hill(Math.abs(Math.hypot(x, z) - 6), 2.5),
  plateau: (x, z) => 2.4 * clamp((7 - Math.max(Math.abs(x), Math.abs(z))) / 4, 0, 1),
  exit: (x, z) => -2 * clamp((8 - Math.max(Math.abs(x), Math.abs(z))) / 6, 0, 1),
};

export const feature = (m, x, z) => SHAPE[m.kind]?.(x, z, m.rot) ?? 0;
