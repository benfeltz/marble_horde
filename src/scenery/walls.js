// Draws the stone walls round every edge, so you can see what you bounce off. Where they stand is in ../world/walls.js.
import * as THREE from 'three';
import { corner, size } from '../world/level.js';
import { AROUND, isFloorCell } from '../world/walls.js';
import { Triangles } from './triangles.js';

const INTO_THE_VOID = -6; // metres

/** The height the wall stands on: the floor beside it, or beside its neighbour. */
function footAt(i, j) {
  const N = size();
  const touches = (a, b) =>
    a >= 0 && b >= 0 && a <= N && b <= N &&
    (isFloorCell(a, b) || isFloorCell(a - 1, b) || isFloorCell(a, b - 1) || isFloorCell(a - 1, b - 1)); // prettier-ignore
  if (touches(i, j)) return corner(i, j);
  let y = -1e9;
  for (const [a, b] of AROUND) if (touches(i + a, j + b)) y = Math.max(y, corner(i + a, j + b));
  return y;
}

/** @param {Map<string, number>} heights @param {{side: string, slab: string}} colours of this level */
export function wallShape(heights, { side, slab }) {
  const HALF = size() / 2;
  const dark = new THREE.Color(side).lerp(new THREE.Color('#77718c'), 0.55);
  const cap = dark.clone().lerp(new THREE.Color(slab), 0.5);
  const faces = new Triangles();
  /** @returns {import('./triangles.js').Point} */
  const at = (i, j, up) => [i - HALF, footAt(i, j) + up, j - HALF];
  for (const [key, h] of heights) {
    const [i, j] = key.split(',').map(Number);
    faces.quad(at(i, j, h), at(i, j + 1, h), at(i + 1, j + 1, h), at(i + 1, j, h), cap);
    const sides = [
      [i, j, i + 1, j, i, j - 1],
      [i, j + 1, i + 1, j + 1, i, j + 1],
      [i, j, i, j + 1, i - 1, j],
      [i + 1, j, i + 1, j + 1, i + 1, j],
    ]; // from corner, to corner, and the cell on that side
    for (const [a, b, c, d, ni, nj] of sides) {
      const next = heights.get(ni + ',' + nj);
      if (next >= h) continue;
      const down = next ?? (isFloorCell(ni, nj) ? 0 : INTO_THE_VOID);
      faces.quad(at(a, b, h), at(c, d, h), at(c, d, down), at(a, b, down), dark);
    }
  }
  return faces.geometry();
}
