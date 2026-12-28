// The empty grid a level is drawn on: which cells are floor, which room they belong to, how high each corner is.

/** @typedef {{x0:number, x1:number, z0:number, z1:number}} Box */

export function blankPlan(N) {
  const F = new Uint8Array(N * N);
  const RID = new Int8Array(N * N).fill(-1);
  return { N, F, RID, H: new Float32Array((N + 1) ** 2) };
}

/** Lay floor in a box, as part of room `id` (-1 for a corridor). */
export function fill({ N, F, RID }, { x0, x1, z0, z1 }, id) {
  const h = N / 2;
  for (let z = z0; z < z1; z++) for (let x = x0; x < x1; x++) F[(z + h) * N + x + h] = 1;
  for (let z = z0; z < z1; z++) for (let x = x0; x < x1; x++) RID[(z + h) * N + x + h] = id;
}

const isCell = ({ N, F }, i, j) => i >= 0 && j >= 0 && i < N && j < N && F[j * N + i] === 1;

const touchesFloor = (plan, i, j) =>
  isCell(plan, i, j) || isCell(plan, i - 1, j) || isCell(plan, i, j - 1) || isCell(plan, i - 1, j - 1);

/** Metres from a corner to the nearest void, no more than `reach`. */
function toVoid(plan, i, j, reach) {
  let d = reach;
  for (let b = -reach; b < reach; b++)
    for (let a = -reach; a < reach; a++)
      if (!isCell(plan, i + a, j + b)) d = Math.min(d, Math.hypot(Math.max(0, a, -a - 1), Math.max(0, b, -b - 1)));
  return d;
}

/**
 * Set the height of every corner that touches floor.
 * `height(x, z, rim)` gets how far up the bank the corner is: 0 from `reach` metres inside, 1 at the very edge.
 */
export function raise(plan, reach, height) {
  const { N, H } = plan;
  const h = N / 2;
  for (let j = 0; j <= N; j++)
    for (let i = 0; i <= N; i++)
      if (touchesFloor(plan, i, j))
        H[j * (N + 1) + i] = height(i - h, j - h, (reach - toVoid(plan, i, j, reach)) / reach);
}

/** Is a point in a box, or within `gap` of it? */
export const nearBox = (box, x, z, gap) => x > box.x0 - gap && x < box.x1 + gap && z > box.z0 - gap && z < box.z1 + gap;
