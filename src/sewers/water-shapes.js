// The shapes of the running water, its kerbs and its drains, laid over the ground. What the corners of the water carry is explained in water-look.js.
import * as THREE from 'three';
import { DRAIN } from './placing.js';
import { HALF } from './route.js';

/** @typedef {import('../../types/world').Stream} Stream */
/** @typedef {(x: number, z: number) => number} GroundY */
/** @typedef {{x: number, z: number, dx: number, dz: number, along: number}} Step a place on a stream, which way it runs there, and metres from its start */

export const WATER_UP = 0.1; // metres above the ground
const [KERB_UP, STONES_UP, GRATE_UP] = [0.07, 0.08, 0.15];
export const HOLE = DRAIN * 0.72; // metres, to the inside of a drain's iron rim
const KERB = 0.42; // metres wide
const BLOCKS = 1.8; // metres of kerb one copy of the bricks covers, two to a copy
const ROW = 1 / 8; // of the bricks' picture is one row
const MEETS = 0.9; // metres over which a stream runs into other water
const [NARROWS, NECK] = [2.6, 0.62]; // metres before a drain it starts to, and what is left of its width there
const STONES = 0.95; // metres before a drain's middle where the kerbs stop, at the stones round it

/** @param {Record<string, [number[], number]>} attributes numbers, and how many to a corner @param {number[]} index */
export function shapeOf(attributes, index) {
  const shape = new THREE.BufferGeometry();
  for (const [name, [numbers, size]] of Object.entries(attributes))
    shape.setAttribute(name, new THREE.Float32BufferAttribute(numbers, size));
  shape.setIndex(index);
  shape.computeVertexNormals();
  return shape;
}

/** @param {Readonly<Stream>} stream @returns {Step[]} */
function stepsOf({ points, length }) {
  const last = points.length - 1;
  return points.map(([x, z], i) => {
    const [a, b] = [points[Math.max(0, i - 1)], points[Math.min(last, i + 1)]];
    const l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
    return { x, z, dx: (b[0] - a[0]) / l, dz: (b[1] - a[1]) / l, along: (length * i) / last };
  });
}

/** Tunnels go on a little into the rooms, over the water there. @param {Step[]} steps @returns {Step[]} */
function longer(steps) {
  const [first, last] = [steps[0], steps[steps.length - 1]];
  const on = ({ x, z, dx, dz, along }, by) => ({ x: x + dx * by, z: z + dz * by, dx, dz, along: along + by });
  return [on(first, -MEETS), on(first, -MEETS / 2), ...steps, on(last, MEETS / 2), on(last, MEETS)];
}

/** Rows of three corners across. `side`: metres off the middle at -1, 0 and 1. @param {Step[]} steps @param {(step: Step, k: number) => number} side @param {number} up @param {GroundY} groundY */
function ribbon(steps, side, up, groundY) {
  const [at, index] = [[], []];
  steps.forEach((step, i) => {
    const { x, z, dx, dz } = step;
    const inside = i ? (i === steps.length - 1 ? -0.05 : 0) : 0.05; // on a room's very edge there is no ground
    for (const k of [0, 1, 2]) {
      const off = side(step, k - 1);
      const [px, pz] = [x - dz * off, z + dx * off];
      at.push(px, groundY(px + dx * inside, pz + dz * inside) + up, pz);
      const n = i * 3 + k;
      if (i && k) index.push(n - 4, n - 3, n, n - 4, n, n - 1);
    }
  });
  return { at, index };
}

/** @param {Readonly<Stream>} stream @param {GroundY} groundY */
export function streamShape(stream, groundY) {
  const { length, meets, drains } = stream;
  const steps = meets?.start && meets.end && !drains ? longer(stepsOf(stream)) : stepsOf(stream);
  const [from, to] = [steps[0].along, steps[steps.length - 1].along];
  const near = ({ along }) => (drains ? Math.max(0, 1 - (length - along) / NARROWS) : 0); // 1 at the drain
  const { at, index } = ribbon(steps, (step, k) => k * HALF * (1 - near(step) * (1 - NECK)), WATER_UP, groundY);
  const flow = steps.flatMap(step => {
    const [start, end] = [meets?.start ? (step.along - from) / MEETS : 1, meets?.end ? (to - step.along) / MEETS : 1];
    const solid = Math.min(1, start, end);
    return [-1, 0, 1].flatMap(k => [k * HALF, step.along, near(step) * 0.45, solid]);
  });
  return shapeOf({ position: [at, 3], flow: [flow, 4], whirl: [steps.flatMap(() => Array(9).fill(0)), 3] }, index);
}

/** Bricks along both sides. @param {Readonly<Stream>} stream @param {GroundY} groundY */
export function kerbShapes(stream, groundY) {
  const steps = stepsOf(stream).filter(({ along }) => !stream.drains || along < stream.length - STONES);
  return [-1, 1].map(side => {
    const { at, index } = ribbon(steps, (_, k) => side * (HALF + KERB / 2) + (k * KERB) / 2, KERB_UP, groundY);
    const uv = steps.flatMap(({ along }) => [0, 0.5, 1].flatMap(k => [along / BLOCKS / 2, k * ROW]));
    return shapeOf({ position: [at, 3], uv: [uv, 2] }, index);
  });
}

/** A round piece over uneven ground, its picture's middle in the middle. @param {{x: number, z: number}} spot @param {number} radius @param {number} up @param {GroundY} groundY */
function disc({ x, z }, radius, up, groundY) {
  const shape = new THREE.RingGeometry(0, radius, 32, 4).rotateX(-Math.PI / 2).translate(x, 0, z);
  const at = shape.attributes.position;
  for (let i = 0; i < at.count; i++) at.setY(i, groundY(at.getX(i), at.getZ(i)) + up);
  return shape;
}

/** The stones round a drain go under the water, its grate over it. @param {{x: number, z: number}} drain @param {GroundY} groundY */
export const stonesShape = (drain, groundY) => disc(drain, DRAIN, STONES_UP, groundY);
/** @param {{x: number, z: number}} drain @param {GroundY} groundY */
export const grateShape = (drain, groundY) => disc(drain, DRAIN, GRATE_UP, groundY);

/** The water going down. @param {{x: number, z: number}} drain @param {GroundY} groundY */
export function swirlShape(drain, groundY) {
  const shape = disc(drain, HOLE, WATER_UP + 0.01, groundY);
  const at = shape.attributes.position;
  const [flow, whirl] = [[], []];
  for (let i = 0; i < at.count; i++) {
    const [x, z] = [(at.getX(i) - drain.x) / HOLE, (at.getZ(i) - drain.z) / HOLE];
    flow.push(0, 0, 0, 1);
    whirl.push(x, z, 1);
  }
  shape.setAttribute('flow', new THREE.Float32BufferAttribute(flow, 4));
  shape.setAttribute('whirl', new THREE.Float32BufferAttribute(whirl, 3));
  shape.deleteAttribute('uv');
  return shape;
}
