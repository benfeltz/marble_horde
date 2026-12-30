// What flies off an enemy: sparks when it takes a hit, bones, straw, horns or a miner's ore when it breaks. Looks only, and only near you.
import * as THREE from 'three';
import { BONE, HORN, SHARD, SKULL, STONE, SPARK as STALK } from '../../bits.js';

const NEAR = 20; // metres
const DUSTY = new THREE.Color('#e8d3b0');
/** How much dust, for a body that isn't an imp's: slimes are nothing else. */
const WISPS = { bones: 3, skull: 3, slime: 12 };
const STRAW = new THREE.Color('#e3b95a');

/** @typedef {import('../../../types/enemies').Enemy} Enemy */
/** @typedef {import('../../bits.js').Bits | null} Bits `power`: how much flies, 1 for ordinary hits, 1.8 for bosses and big enemies. Null until the art has loaded. */

const isNear = (e, marble) => Math.hypot(e.x - marble.x, e.z - marble.z) < NEAR;

/** It took the hit. `isBoss`: more sparks, and a bigger flash. @param {Bits} bits @param {Enemy} e @param {{x: number, z: number, radius: number, isBoss: boolean}} marble */
export function showHit(bits, e, marble) {
  if (!bits || !isNear(e, marble)) return;
  const { isBoss, radius } = marble;
  bits.power = isBoss || e.big ? 1.8 : 1;
  const [dx, dz] = [e.x - marble.x, e.z - marble.z];
  const far = Math.hypot(dx, dz) || 1;
  const x = marble.x + (dx / far) * radius * 1.3;
  const z = marble.z + (dz / far) * radius * 1.3;
  const y = e.y + 0.8;
  bits.sparks(isBoss ? 14 : 9, x, y, z, -dx / far, -dz / far, 8);
  if (isBoss) bits.flash(x, y + 0.3, z, 3);
  else bits.flash(x, y + 0.2, z, 2);
  if (e.arm > 0) bits.chunks([SHARD], 3, x, y, z, -dx / far, -dz / far, 5, 0.65);
}

/** What it was made of. `way`: which way it goes, and how hard. */
function bodyPieces(bits, e, { x, y, z }, { dx, dz, force }, isClose) {
  const size = e.big ? 1.5 : 1;
  if (e.dummy) return bits.chunks([STALK], isClose ? 11 : 5, x, y, z, dx, dz, force, 0.75, STRAW);
  if (e.body === 'slime') return;
  if (e.body === 'bones')
    return bits.chunks([BONE, BONE, SKULL], isClose ? 6 * size : 3, x, y, z, dx, dz, force, 0.72 * size);
  if (e.body === 'skull') return bits.chunks([BONE], isClose ? 4 : 2, x, y, z, dx, dz, force, 0.55);
  if (e.body === 'miner') return bits.chunks([STONE], isClose ? 4 * size : 2, x, y, z, dx, dz, force, 0.6 * size);
  const isGrunt = e.kind === 'grunt';
  bits.chunks([HORN], isGrunt && isClose ? 2 : 0, x, y, z, dx, dz, force, 0.6 * size, isGrunt ? null : e.c);
}

function dustColour(e) {
  if (e.body === 'bones') return DUSTY;
  return e.dummy ? STRAW : e.c;
}

/** It broke. `gen`: 0 you hit it yourself, 1 a body you threw did, and so on. @param {Bits} bits @param {Enemy} e @param {{x: number, z: number}} marble @param {{vx: number, vz: number}} push @param {number} gen */
export function showBreak(bits, e, marble, { vx, vz }, gen) {
  if (!bits || !isNear(e, marble)) return;
  bits.power = e.big || e.kind === 'boss' ? 1.8 : 1;
  const speed = Math.hypot(vx, vz) || 1;
  const at = { x: e.x, y: e.y + 0.8, z: e.z };
  const { x, y, z } = at;
  const size = e.big ? 1.5 : 1;
  const hard = Math.min(speed, 16);
  const way = { dx: vx / speed, dz: vz / speed, force: hard * 0.7 };
  bodyPieces(bits, e, at, way, gen < 2);
  bits.dust(gen < 2 ? (WISPS[e.body] ?? 6) * size : 2, x, y, z, 5, 1.25 * size, dustColour(e), 0.85);
  if (e.arm > 0) bits.chunks([SHARD], 3, x, y, z, way.dx, way.dz, way.force, 0.65);
  if (gen !== 0) return;
  bits.flash((x + marble.x) / 2, y + 0.2, (z + marble.z) / 2, (e.big ? 3.4 : 1.7) + hard * 0.05);
  bits.sparks(4 * size, x, y, z, way.dx, way.dz, hard);
}
