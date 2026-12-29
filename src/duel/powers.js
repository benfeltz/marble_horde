// The rival's ability: the same four as yours, by its class, each marked on the floor first like every attack.
import * as attacks from '../enemies/attacks/attacks.js';
import { CLS } from '../classes/table.js';
import { has, raiseShield, rival } from './rival.js';

/** Seconds against yours: it has more time to think than you do. */
const SLOWER = 1.9;
const REACH = 5.5; // metres of its knockback
const SLAM = 0.6; // seconds of warning
const EMBERS = { every: 0.45, above: 11 }; // seconds, metres a second

/** `slam`: seconds until its knockback lands, 0 if none is coming. `at`: where. */
const fresh = () => ({ cooldown: 3, slam: 0, mark: 0, at: { x: 0, y: 0, z: 0 }, again: 0, ember: 0 });
const now = fresh();

export const resetPowers = () => void Object.assign(now, fresh());

/** @param {{x: number, z: number}} you */
function wayTo(you) {
  const dx = you.x - rival.x;
  const dz = you.z - rival.z;
  const l = Math.hypot(dx, dz) || 1;
  return { x: dx / l, z: dz / l };
}

/** By class. `by`: its stand-in, so that your shield can send a bolt back. @type {Record<string, (you: {x: number, z: number, vx: number, vz: number}, by: any) => void>} */
const CAST = {
  archer(you, by) {
    const { x, z } = wayTo(you);
    attacks.bolts(by, x, z);
  },
  mage(you) {
    const from = { x: rival.x, y: rival.y + 0.6, z: rival.z };
    attacks.lob(from, { x: you.x + you.vx * 0.5, z: you.z + you.vz * 0.5 }, { r: 2.4, time: 0.95 });
  },
  bruiser() {
    now.slam = SLAM;
    now.at = { x: rival.x, y: rival.y, z: rival.z };
    now.mark = attacks.mark(rival.x, rival.z, REACH, SLAM);
  },
  guardian() {
    raiseShield(2.4);
  },
};

/** Nothing lands after all: one of the two fell. */
export function dropSlam() {
  if (now.slam) attacks.cancel(now.mark);
  now.slam = 0;
}

/** The knockback lands where it was marked, wherever the rival has rolled since. @param {number} dt @param {(at: {x: number, z: number, y: number}, reach: number) => void} slammed */
function stepSlam(dt, slammed) {
  if (!now.slam) return;
  if (rival.falling) return dropSlam();
  now.slam = Math.max(0, now.slam - dt);
  if (!now.slam) slammed(now.at, REACH);
}

/** Fire trail: it leaves flames where it charges. @param {number} dt */
function stepEmbers(dt) {
  now.ember -= dt;
  if (!has('fire') || now.ember > 0 || Math.hypot(rival.vx, rival.vz) < EMBERS.above) return;
  now.ember = EMBERS.every;
  attacks.fire(rival.x, rival.z);
}

/** @param {{x: number, z: number}} you Only when it is of use: a knockback needs you near. */
const isUseful = you => rival.who.cls !== 'bruiser' || Math.hypot(you.x - rival.x, you.z - rival.z) < REACH;

/**
 * @param {number} dt @param {{x: number, z: number, vx: number, vz: number}} you @param {any} by
 * @param {{used: (cls: string) => void, slammed: (at: {x: number, y: number, z: number}, reach: number) => void}} doing
 */
export function stepPowers(dt, you, by, doing) {
  stepSlam(dt, doing.slammed);
  if (rival.falling || !rival.who) return;
  stepEmbers(dt);
  const { cls } = rival.who;
  now.cooldown -= dt;
  if (now.again > 0 && (now.again -= dt) <= 0) CAST[cls](you, by);
  if (now.cooldown > 0 || rival.mind.doing === 'charge' || !isUseful(you)) return;
  now.cooldown = CLS[cls].cd * SLOWER * (has('power') ? 0.7 : 1);
  if (has('twin')) now.again = 0.5;
  CAST[cls](you, by);
  doing.used(cls);
}
