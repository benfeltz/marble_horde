// The shapes of the platforms' rims and of the rock under them. The same place always gets the same shape.
import * as THREE from 'three';
import { isFloor, inPit, roomAt, rooms, size } from '../world/level.js';
import { Triangles } from '../scenery/triangles.js';

/** @typedef {import('../../types/world').Rim} Rim */
/** @typedef {import('../scenery/triangles.js').Point} Point */

const FOOT = 0.5; // metres below the floor
const [SHALLOW, DEEP] = [1.1, 2.2]; // metres the rock under a platform goes down: thin, so there is air between it and the next

const colour = c => new THREE.Color(c);
const [ROCK, EMBERS] = [colour('#7d73a0'), colour('#d8502f')];

/** Metres: a rim that holds is thick, tall and closed. */
const WHOLE = { wide: 0.7, up: 0.8, uneven: 0.12, long: 2, gap: 0, shade: colour('#6f688f') };
/** One that breaks is low, light and in pieces. */
const LOOSE = { wide: 0.5, up: 0.4, uneven: 0.22, long: 1.35, gap: 0.09, shade: colour('#c4bbdf') };

/** One that is cracked glows: brighter than white, because the platforms are dark. */
export const CRACKED = new THREE.Color(4, 1.05, 0.28);

/** Between 0 and 1. @param {number} x @param {number} z */
export function roughness(x, z) {
  const s = Math.sin(x * 127.1 + z * 311.7) * 43758.5453;
  return s - Math.floor(s);
}

/** Platforms are level to their edge. The ground itself won't do: at a ledge it is as high as the platform above. @param {number} room */
const heightOf = room => rooms()[room].y;

/** One block of a rim, from and to along it. @param {Triangles} faces @param {Rim} rim @param {number[]} span @param {typeof WHOLE} kind */
function addBlock(faces, rim, [lo, hi], kind) {
  const { shade } = kind;
  const { a, at, in: way } = rim;
  const y = heightOf(rim.rm);
  const top = roughness(at + lo, lo - at) * kind.uneven + kind.up;
  /** @returns {Point} */
  const point = (t, out, up) => {
    const across = at - way * out;
    return a === 'x' ? [across, y + up, t] : [t, y + up, across];
  };
  const wide = kind.wide * (0.85 + 0.3 * roughness(lo, at));
  const slope = kind.uneven * 0.5;
  const [p, q] = [lo + kind.gap, hi - kind.gap];
  const [inP, inQ] = [point(p, 0.04, top - slope), point(q, 0.04, top)];
  const [outP, outQ] = [point(p, wide, top), point(q, wide, top - slope)];
  const down = (t, out) => point(t, out, -FOOT);
  const side = shade.clone().multiplyScalar(0.62);
  faces.quad(inP, inQ, outQ, outP, shade);
  faces.quad(inP, inQ, down(q, 0), down(p, 0), side);
  faces.quad(outP, outQ, down(q, wide), down(p, wide), side);
  faces.quad(inP, outP, down(p, wide), down(p, 0), side);
  faces.quad(inQ, outQ, down(q, wide), down(q, 0), side);
}

/** Every piece of rim in one shape. `parts`: which of its corners belong to each piece, first and count. @param {readonly Rim[]} rims */
export function rimShape(rims) {
  const faces = new Triangles();
  const parts = rims.map(rim => {
    const first = faces.count;
    if (rim.broken) return { first, count: 0 };
    const kind = rim.holds ? WHOLE : rim.cracked ? { ...LOOSE, shade: CRACKED } : LOOSE;
    const n = Math.max(1, Math.round((rim.to - rim.from) / kind.long));
    const cut = k => rim.from + ((rim.to - rim.from) * k) / n;
    for (let k = 0; k < n; k++) addBlock(faces, rim, [cut(k), cut(k + 1)], kind);
    return { first, count: faces.count - first };
  });
  return { shape: faces.geometry(), parts };
}

/** The rock the platforms stand on, on the two sides you see: darker, then red from the lava. */
export function rockShape() {
  const half = size() / 2;
  const faces = new Triangles();
  const isRock = (x, z) => isFloor(x, z) && !inPit(x, z)?.overLava;
  const depth = (x, z) => SHALLOW + (DEEP - SHALLOW) * roughness(x, z);
  /** From one corner of the floor to the next. */
  const cliff = ([x0, z0], [x1, z1], room) => {
    /** @returns {Point} */
    const point = (x, z, share) => [x, heightOf(room) - depth(x, z) * share, z];
    const band = (from, to, shade) =>
      faces.quad(point(x0, z0, from), point(x1, z1, from), point(x1, z1, to), point(x0, z0, to), shade);
    band(0, 0.6, ROCK);
    band(0.6, 1, EMBERS);
  };
  /** The next platform is lower, so this one's side shows there too. */
  const ends = (x, z, room) => !isRock(x, z) || roomAt(x, z) !== room;
  for (let z = -half; z < half; z++)
    for (let x = -half; x < half; x++) {
      if (!isRock(x + 0.5, z + 0.5)) continue;
      const room = roomAt(x + 0.5, z + 0.5);
      if (ends(x + 1.5, z + 0.5, room)) cliff([x + 1, z], [x + 1, z + 1], room);
      if (ends(x + 0.5, z + 1.5, room)) cliff([x, z + 1], [x + 1, z + 1], room);
    }
  return faces.geometry();
}
