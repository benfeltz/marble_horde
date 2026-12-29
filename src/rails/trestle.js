// The wooden trestle a bridge stands on: frames on splayed legs, braced crosswise, going down until they fade into the dark.
import * as THREE from 'three';

/** @typedef {import('../scenery/triangles.js').Point} Point */
/** @typedef {import('../../types/world').Pit} Pit */

const EVERY = 5.5; // metres between two frames, about
const DEEP = 18; // metres the legs go down
const STOREY = 6; // metres between the crossbeams
const TOP = -0.45; // metres: right under the beams that carry the rails
const [HALF_TOP, SPLAY] = [3, 0.13]; // metres from the middle to a leg, and how much further out for every metre down
const LEG = 0.26; // metres from a timber's middle to its side
const [LIT, SHADED] = ['#a8744c', '#6e4a31'].map(c => new THREE.Color(c));

/** A place on the bridge: metres along the gap, across it, and down. @typedef {[number, number, number]} Spot */

/** The timbers of one bridge, from spot to spot. @param {number} length metres @returns {[Spot, Spot][]} */
export function timbers(length) {
  const count = Math.max(1, Math.round(length / EVERY));
  const wide = down => HALF_TOP + SPLAY * down;
  const levels = Array.from({ length: Math.ceil(DEEP / STOREY) }, (_, i) => i * STOREY);
  /** @type {[Spot, Spot][]} */
  const all = [];
  for (let k = 0; k <= count; k++) {
    const at = (length * k) / count;
    for (const down of levels) {
      const next = down + STOREY;
      const [a, b] = [wide(down), wide(next)];
      all.push([[at, -a - 0.4, down], [at, a + 0.4, down]]); // prettier-ignore
      for (const side of [-1, 1]) all.push([[at, side * a, down], [at, side * b, next]]); // prettier-ignore
      all.push([[at, -a, down], [at, b, next]], [[at, a, down], [at, -b, next]]); // prettier-ignore
      if (k === count) continue;
      const on = (length * (k + 1)) / count;
      for (const side of [-1, 1]) {
        if (down) all.push([[at, side * a, down], [on, side * a, down]]); // prettier-ignore
        all.push(k % 2 ? [[at, side * a, down], [on, side * b, next]] : [[at, side * b, next], [on, side * a, down]]); // prettier-ignore
      }
    }
  }
  return all;
}

/** A square timber between two points, each end as dark as it is deep. @param {import('../scenery/triangles.js').Triangles} faces @param {THREE.Vector3} a @param {THREE.Vector3} b @param {(share: number) => (colour: THREE.Color) => THREE.Color} fade by the share of the way from `a` to `b` */
function timber(faces, a, b, fade) {
  const way = b.clone().sub(a).normalize();
  const side = new THREE.Vector3(0, 1, 0).cross(way);
  if (side.lengthSq() < 0.01) side.set(1, 0, 0);
  side.normalize().multiplyScalar(LEG);
  const front = way.clone().cross(side).normalize().multiplyScalar(LEG);
  /** @returns {Point} */
  const at = (t, u, v) => {
    const p = a.clone().lerp(b, t).addScaledVector(side, u).addScaledVector(front, v);
    return [p.x, p.y, p.z];
  };
  const round = [[-1, -1], [1, -1], [1, 1], [-1, 1]]; // prettier-ignore
  for (const [t0, t1] of [
    [0, 0.5],
    [0.5, 1],
  ])
    // prettier-ignore
    round.forEach(([u, v], i) => {
      const [w, x] = round[(i + 1) % 4];
      faces.quad(at(t0, u, v), at(t0, w, x), at(t1, w, x), at(t1, u, v), fade((t0 + t1) / 2)(i % 2 ? SHADED : LIT));
    });
}

/** @param {import('../scenery/triangles.js').Triangles} faces @param {readonly Pit[]} gaps @param {{groundY: (x: number, z: number) => number, dark: string}} level `dark`: the colour far below */
export function addTrestles(faces, gaps, { groundY, dark }) {
  const below = new THREE.Color(dark).multiplyScalar(0.35);
  for (const { x0, x1, z0, z1, flat } of gaps) {
    const [mx, mz] = [(x0 + x1) / 2, (z0 + z1) / 2];
    /** @param {Spot} spot */
    const place = ([along, across, down]) => {
      const [x, z] = flat ? [x0 + along, mz] : [mx, z0 + along];
      const y = groundY(x, z) + TOP - down;
      return flat ? new THREE.Vector3(x, y, z + across) : new THREE.Vector3(x + across, y, z);
    };
    for (const [a, b] of timbers(flat ? x1 - x0 : z1 - z0)) {
      const fade = share => colour =>
        colour.clone().lerp(below, Math.min(1, (a[2] + (b[2] - a[2]) * share) / (DEEP * 0.9)));
      timber(faces, place(a), place(b), fade);
    }
  }
}
