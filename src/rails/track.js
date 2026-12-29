// The line a mine track follows: straight stretches with round bends, open or a loop. Distances along it are metres from its start.
import { clamp } from '../util.js';

/** @typedef {import('../../types/world').Track} Track */
/** A place on a track. `tx`, `tz`: which way it runs there, length 1. @typedef {{x: number, z: number, tx: number, tz: number}} Place */

const APART = 0.5; // metres between the points it is kept as
const PER_BEND = 16; // points round one bend, before they are spaced evenly

/** The rounded corner at `b`, coming from `a` and going to `c`. */
function bend(a, b, c, radius) {
  const from = Math.hypot(a[0] - b[0], a[1] - b[1]);
  const to = Math.hypot(c[0] - b[0], c[1] - b[1]);
  const cut = Math.min(radius, from / 2, to / 2);
  const start = [b[0] + ((a[0] - b[0]) / from) * cut, b[1] + ((a[1] - b[1]) / from) * cut];
  const end = [b[0] + ((c[0] - b[0]) / to) * cut, b[1] + ((c[1] - b[1]) / to) * cut];
  return Array.from({ length: PER_BEND + 1 }, (_, i) => {
    const t = i / PER_BEND;
    const [p, q, r] = [(1 - t) ** 2, 2 * t * (1 - t), t * t];
    return [p * start[0] + q * b[0] + r * end[0], p * start[1] + q * b[1] + r * end[1]];
  });
}

/** Through every corner, rounded. @param {number[][]} corners @param {boolean} isLoop @param {number} radius */
function rounded(corners, isLoop, radius) {
  const n = corners.length;
  const line = corners.flatMap((b, i) => {
    if (!isLoop && (i === 0 || i === n - 1)) return [b];
    return bend(corners[(i + n - 1) % n], b, corners[(i + 1) % n], radius);
  });
  if (isLoop) line.push(line[0]);
  return line;
}

/** @param {number[][]} corners x and z of each @param {{isLoop?: boolean, radius?: number, reach?: number}} [how] `radius`: metres of straight track a bend takes up on either side, `reach`: how far off it catches you @returns {Track} */
export function layTrack(corners, { isLoop = false, radius = 6, reach = 0.95 } = {}) {
  const line = rounded(corners, isLoop, radius);
  const far = [0];
  for (let i = 1; i < line.length; i++)
    far.push(far[i - 1] + Math.hypot(line[i][0] - line[i - 1][0], line[i][1] - line[i - 1][1]));
  const length = far[far.length - 1];
  const count = Math.max(1, Math.round(length / APART));
  const points = [];
  for (let k = 0, i = 1; k <= count; k++) {
    const s = (length * k) / count;
    while (i < line.length - 1 && far[i] < s) i++;
    const t = (s - far[i - 1]) / (far[i] - far[i - 1] || 1);
    points.push(Object.freeze([line[i - 1][0] + (line[i][0] - line[i - 1][0]) * t, line[i - 1][1] + (line[i][1] - line[i - 1][1]) * t])); // prettier-ignore
  }
  return Object.freeze({ points: Object.freeze(points), length, isLoop, reach });
}

/** The same place on a loop, or the nearest end of an open track. @param {Track} track @param {number} s */
export const onTrack = ({ length, isLoop }, s) => (isLoop ? ((s % length) + length) % length : clamp(s, 0, length));

/** @param {Track} track @param {number} s @returns {Place} */
export function placeAt(track, s) {
  const { points, length } = track;
  const u = (onTrack(track, s) / length) * (points.length - 1);
  const i = Math.min(points.length - 2, Math.floor(u));
  const [a, b] = [points[i], points[i + 1]];
  const [dx, dz] = [b[0] - a[0], b[1] - a[1]];
  const l = Math.hypot(dx, dz) || 1;
  return { x: a[0] + dx * (u - i), z: a[1] + dz * (u - i), tx: dx / l, tz: dz / l };
}

/** The spot on the track nearest to a point: how far along, and how far off. @param {Track} track */
export function nearest({ points, length }, x, z) {
  const best = { s: 0, off: Infinity };
  const each = length / (points.length - 1);
  for (let i = 0; i < points.length - 1; i++) {
    const [ax, az] = points[i];
    const [dx, dz] = [points[i + 1][0] - ax, points[i + 1][1] - az];
    const t = clamp(((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz || 1), 0, 1);
    const off = Math.hypot(x - ax - dx * t, z - az - dz * t);
    if (off < best.off) Object.assign(best, { s: (i + t) * each, off });
  }
  return best;
}
