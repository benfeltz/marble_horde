// The shapes of track and cart, built from boxes of one colour each.
import * as THREE from 'three';
import { Triangles } from '../scenery/triangles.js';
import { breakAt } from './breaks.js';
import { placeAt } from './track.js';
import { addTrestles } from './trestle.js';

/** @typedef {import('../scenery/triangles.js').Point} Point */
/** @typedef {import('./track.js').Place} Place */

const colour = c => new THREE.Color(c);
const [WOOD, WOOD_SIDE] = [colour('#8f6242'), colour('#5a3c29')];
const [STEEL, STEEL_SIDE] = [colour('#eef3ff'), colour('#97a0be')];
const [TUB, TUB_DARK, IRON, ROCK, GOLD] = ['#c98a55', '#a06a40', '#8d95b2', '#a9a2c4', '#ffc531'].map(colour);

export const GAUGE = 0.62; // metres from the middle to each rail
const SLEEPERS = 0.95; // metres apart
const PIECE = 0.5; // metres of rail between two joints
const [CURL, CURL_LONG, CURL_HIGH] = [5, 1.6, 1.1]; // a torn end of rail: pieces, and metres long and high
const HOT = colour('#ff8a3c'); // so you see it coming
/** Sleepers left lying in a break: how far along it, how they are turned (radians), and metres into the room. */
const LOOSE = [[0.35, 0.7, 0.5], [0.55, -0.5, -0.2], [0.7, 1.2, 1.3]]; // prettier-ignore
const HALVES = [
  [-1.05, 0],
  [0, 1.05],
]; // a sleeper in two parts, so its middle follows the ground too

/** Metres along the track, to its side, and up from the ground right there, so it follows every bump. @param {Place} at @param {(x: number, z: number) => number} groundY @returns {(along: number, side: number, up: number) => Point} */
const frameAt = (at, groundY) => (along, side, up) => {
  const x = at.x + at.tx * along - at.tz * side;
  const z = at.z + at.tz * along + at.tx * side;
  return [x, groundY(x, z) + up, z];
};

/** A box without a bottom. `p(along, side, up)` places its corners. */
function box(faces, p, { a0, a1, s0, s1, low, high }, top, side) {
  faces.quad(p(a0, s0, high), p(a1, s0, high), p(a1, s1, high), p(a0, s1, high), top);
  faces.quad(p(a0, s0, low), p(a1, s0, low), p(a1, s0, high), p(a0, s0, high), side);
  faces.quad(p(a0, s1, low), p(a1, s1, low), p(a1, s1, high), p(a0, s1, high), side);
  faces.quad(p(a0, s0, low), p(a0, s1, low), p(a0, s1, high), p(a0, s0, high), side);
  faces.quad(p(a1, s0, low), p(a1, s1, low), p(a1, s1, high), p(a1, s0, high), side);
}

/** A bar of rail or beam along a whole stretch, its pieces sharing their ends so it never breaks. @param {Triangles} faces @param {((along: number, side: number, up: number) => Point)[]} ends */
function bar(faces, ends, { s0, s1, low, high }, top, side) {
  for (let i = 1; i < ends.length; i++) {
    const [p, q] = [ends[i - 1], ends[i]];
    faces.quad(p(0, s0, high), q(0, s0, high), q(0, s1, high), p(0, s1, high), top);
    faces.quad(p(0, s0, low), q(0, s0, low), q(0, s0, high), p(0, s0, high), side);
    faces.quad(p(0, s1, low), q(0, s1, low), q(0, s1, high), p(0, s1, high), side);
  }
}

/** A place with the direction smoothed over a joint. @param {import('../../types/world').Track} track @param {number} s @returns {Place} */
function jointAt(track, s) {
  const [a, b] = [placeAt(track, s - PIECE / 2), placeAt(track, s + PIECE / 2)];
  const l = Math.hypot(a.tx + b.tx, a.tz + b.tz) || 1;
  const { x, z } = placeAt(track, s);
  return { x, z, tx: (a.tx + b.tx) / l, tz: (a.tz + b.tz) / l };
}

/** @param {Triangles} faces @param {Place[]} joints */
function addRails(faces, joints, groundY, isHole) {
  const ends = joints.map(at => frameAt(at, groundY));
  for (const side of [-GAUGE, GAUGE]) bar(faces, ends, { s0: side - 0.085, s1: side + 0.085, low: 0.05, high: 0.22 }, STEEL, STEEL_SIDE); // prettier-ignore
  for (let i = 0; i < joints.length - 1; i++) {
    if (!isHole(joints[i].x, joints[i].z) && !isHole(joints[i + 1].x, joints[i + 1].z)) continue;
    for (const side of [-0.85, 0.85]) bar(faces, [ends[i], ends[i + 1]], { s0: side - 0.12, s1: side + 0.12, low: -0.45, high: -0.02 }, WOOD, WOOD_SIDE); // prettier-ignore
  }
}

/** What is left at either end of a break: the rails curl up and into the room, the way you will fly, and a few sleepers lie about. @param {Triangles} faces @param {import('../../types/world').Track} track @param {import('../../types/world').Break} gone */
function addBreak(faces, track, { s0, s1, inX, inZ }, groundY) {
  for (const [s, way] of [
    [s0, 1],
    [s1, -1],
  ]) {
    const at = jointAt(track, s);
    const into = Math.sign(-at.tz * inX + at.tx * inZ);
    const curl = Array.from({ length: CURL + 1 }, (_, i) => {
      const t = i / CURL;
      const p = frameAt(at, groundY);
      return (_along, side, up) => p(way * t * CURL_LONG, side + into * t * t * 0.9, up + t * t * CURL_HIGH);
    });
    for (const side of [-GAUGE, GAUGE]) bar(faces, curl, { s0: side - 0.085, s1: side + 0.085, low: 0.05, high: 0.22 }, HOT, STEEL_SIDE); // prettier-ignore
  }
  LOOSE.forEach(([share, turn, aside], i) => {
    const { x, z, tx, tz } = placeAt(track, s0 + (s1 - s0) * share);
    const [c, s] = [Math.cos(turn), Math.sin(turn)];
    const p = frameAt({ x: x + inX * aside, z: z + inZ * aside, tx: tx * c - tz * s, tz: tz * c + tx * s }, groundY);
    box(faces, p, { a0: -0.2, a1: 0.2, s0: i % 2 ? -0.9 : -0.35, s1: 0.6, low: -0.05, high: 0.12 }, WOOD, WOOD_SIDE);
  });
}

/** The joints of the rails, in stretches without a break. @param {import('../../types/world').Track} track */
function wholeStretches(track) {
  const count = Math.round(track.length / PIECE);
  /** @type {Place[][]} */
  const stretches = [[]];
  for (let i = 0; i <= count; i++) {
    const s = (track.length * i) / count;
    if (!breakAt(track, s)) stretches[stretches.length - 1].push(jointAt(track, s));
    else if (stretches[stretches.length - 1].length) stretches.push([]);
  }
  return stretches;
}

/** Sleepers and two rails for every track. Over a hole they stand on beams, and over a gap on a trestle. @param {readonly import('../../types/world').Track[]} tracks @param {{groundY: (x: number, z: number) => number, isHole: (x: number, z: number) => boolean, gaps?: readonly import('../../types/world').Pit[], dark?: string}} floor */
export function trackShape(tracks, { groundY, isHole, gaps = [], dark = '#000000' }) {
  const faces = new Triangles();
  addTrestles(faces, gaps, { groundY, dark });
  for (const track of tracks) {
    for (let s = 0.3; s < track.length; s += SLEEPERS) {
      if (breakAt(track, s)) continue;
      const p = frameAt(jointAt(track, s), groundY);
      for (const [s0, s1] of HALVES) box(faces, p, { a0: -0.2, a1: 0.2, s0, s1, low: -0.05, high: 0.1 }, WOOD, WOOD_SIDE); // prettier-ignore
    }
    for (const gone of track.breaks ?? []) addBreak(faces, track, gone, groundY);
    for (const joints of wholeStretches(track)) addRails(faces, joints, groundY, isHole);
  }
  return faces.geometry();
}

/** A wooden tub on wheels, wider at the top, with iron bands and a heap of ore. It runs along z. */
export function cartShape() {
  const faces = new Triangles();
  const [foot, rim, low, high] = [[0.62, 0.85], [0.92, 1.12], 0.42, 1.35]; // prettier-ignore
  /** @param {number[]} half @returns {Point} */
  const at = ([x, z], sx, sz, y) => [x * sx, y, z * sz];
  const lerp = t => [foot[0] + (rim[0] - foot[0]) * t, foot[1] + (rim[1] - foot[1]) * t];
  const ways = [[-1, -1, 1, -1], [1, -1, 1, 1], [1, 1, -1, 1], [-1, 1, -1, -1]]; // prettier-ignore
  const band = (t0, t1, out, shade) => {
    const [p, q] = [lerp(t0), lerp(t1)].map(([x, z]) => [x + out, z + out]);
    const [y0, y1] = [low + (high - low) * t0, low + (high - low) * t1];
    ways.forEach(([a, b, c, d], i) => {
      const lit = shade ?? (i % 2 ? TUB : TUB_DARK);
      faces.quad(at(p, a, b, y0), at(p, c, d, y0), at(q, c, d, y1), at(q, a, b, y1), lit);
    });
  };
  band(0, 1, 0);
  band(0, 0.14, 0.04, IRON);
  band(0.84, 1.03, 0.05, IRON);
  const plain = (x, y, z) => /** @type {Point} */ ([x, y, z]);
  for (const z of [-0.55, 0.55])
    for (const x of [-GAUGE, GAUGE])
      box(faces, (a, s, u) => plain(x + s, u, z + a), { a0: -0.26, a1: 0.26, s0: -0.1, s1: 0.1, low: 0.16, high: 0.62 }, IRON, IRON); // prettier-ignore
  const heap = [[0, 0, 0.62, 1.78], [-0.42, 0.5, 0.42, 1.62], [0.4, -0.52, 0.45, 1.66], [0.42, 0.45, 0.38, 1.58], [-0.4, -0.5, 0.4, 1.6]]; // prettier-ignore
  heap.forEach(([x, z, r, y], i) => {
    const tip = plain(x, y, z);
    for (let k = 0; k < 6; k++) {
      const [a, b] = [k, k + 1].map(n => (n / 6) * Math.PI * 2 + i);
      const [p, q] = [a, b].map(t => plain(x + Math.cos(t) * r, 1.2, z + Math.sin(t) * r));
      faces.quad(p, q, tip, tip, (k + i) % 3 ? ROCK : GOLD);
    }
  });
  return faces.geometry();
}
