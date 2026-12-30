// What the special enemies share: turning, circling, picking a place to land, and dropping what they were doing.
import { clamp, rnd } from '../../util.js';
import { hasRooms, isFloor, nearPit, roomAt } from '../../world/level.js';
import * as attacks from '../attacks/attacks.js';
import * as graves from './graves.js';

/** @typedef {import('../../../types/enemies').Enemy} Enemy */
/** @typedef {import('../../../types/enemies').Game} Game */
/** @typedef {import('../../../types/enemies').Way} Way */
/** What it knows this frame: the way to you, whether it sees you, your room, and the angle you are at. @typedef {Way & {dt: number, room: number, spotted: boolean, at: number, game: Game}} Look */

/** Drop whatever it was doing: hit, stunned or smashed. @param {Enemy} e */
export function quit(e) {
  if (e.mk) attacks.cancel(e.mk);
  graves.breakSpell(e);
  Object.assign(e, { mk: null, st: null, wind: 0, yo: 0, gone: false, tm: rnd(1.4, 2.6) });
}

/** Smashed, it rolls on the way it was hit instead of flying off (../rolling-bodies.js). `speed`: metres a second. @param {Enemy} e @param {{speed: number, seconds: number}} how */
export function rollOff(e, { speed, seconds }) {
  const l = Math.hypot(e.vx, e.vz) || 1;
  Object.assign(e, { rolls: seconds, vx: (e.vx / l) * speed, vz: (e.vz / l) * speed, vy: 0 });
}

/** An ordinary one of the crowd that something `wide` metres to its side runs over at x, z. @param {Enemy} e who does it @param {Enemy} o @param {{x: number, z: number, wide: number}} at */
export const isRunOver = (e, o, { x, z, wide }) =>
  o !== e && !o.mode && !o.gone && o.kind === 'grunt' && !o.big && Math.hypot(o.x - x, o.z - z) < wide + 0.5 * o.s;

/** `most`: radians. */
export function turnTo(e, angle, most) {
  const turn = Math.atan2(Math.sin(angle - e.face), Math.cos(angle - e.face));
  e.face += clamp(turn, -most, most);
}

/** Back off when nearer than `near`, circle up to `most` metres, else come closer. `side`: which way round. */
export function orbit(dir, d, [near, most], side) {
  const ahead = d < near ? -1 : d < most ? 0 : 1;
  const across = d < most ? side : 0;
  const [a, b] = dir;
  dir[0] = a * ahead - b * across;
  dir[1] = b * ahead + a * across;
}

const isSafe = (x, z, room) => isFloor(x, z) && !nearPit(x, z, 0.9) && (!hasRooms() || roomAt(x, z) === room);

/** Pick where you'll be in `lead` seconds, or where you are if that is no place to land. Returns whether either will do. @param {Enemy} e @param {Look} look */
export function aimAhead(e, lead, look) {
  const { room } = look;
  const M = look.game.marble;
  const [x, z] = [M.x + M.vx * lead, M.z + M.vz * lead];
  const ok = isSafe(x, z, room);
  e.x1 = ok ? x : M.x;
  e.z1 = ok ? z : M.z;
  return isSafe(e.x1, e.z1, room);
}
