// The skeleton's move: it throws its own skull, which bounces round the room and comes back. Until then the body gropes about, as open as when it is dizzy.
import { begin, step } from './footing.js';

/** @typedef {import('../../../types/enemies').Boss} Boss */
/** @typedef {import('./boss.js').Look} Look */

const SKULL = { speed: 15, home: 21, bounces: 3, time: 3, size: 0.85, high: 2.2 }; // metres a second, seconds, metres
const WHOLE = 3.3; // the size of a boss that hasn't split
const LOST = { speed: 1.5, turn: 1.7 }; // the body, metres and radians a second
const DIZZY = { caught: 0.7, struck: 2 }; // seconds, longer if you sent it back

/** Metres from its middle; half of one that split has a smaller head. @param {Boss} e */
const sizeOf = e => SKULL.size * (e.s / WHOLE);

/** @param {Boss} e */
export function throwSkull(e) {
  e.skull = { x: e.x, y: e.y, z: e.z, ux: e.ux, uz: e.uz, bounces: 0, isBack: false, isStruck: false };
  begin(e, 'thrown', SKULL.time);
}

/** Fast enough and you send it home; else it hurts. @param {Boss} e @param {Look} look */
function meetYou(e, { game }) {
  const { marble: M, you } = game;
  const { skull } = e;
  const above = M.y - you.radius - skull.y;
  if (skull.isStruck || M.fall || above > SKULL.high || above < -SKULL.high) return;
  if (Math.hypot(M.x - skull.x, M.z - skull.z) > you.radius + sizeOf(e)) return;
  if (game.speed() >= you.smashSpeed || game.isRushing() || game.isShielded()) {
    skull.isStruck = skull.isBack = true;
    game.effect('sore');
  } else if (!game.isImmune() && !game.isFrozen()) {
    skull.isBack = true;
    game.hurt();
  }
}

/** @param {Boss} e @param {Look} look */
export function whileThrown(e, look) {
  const { skull } = e;
  const { dt, game } = look;
  e.stun = 0.15;
  e.face += LOST.turn * dt;
  step(e, e.m, { vx: Math.sin(e.face) * LOST.speed, vz: Math.cos(e.face) * LOST.speed, dt });
  if (skull.isBack) {
    const [dx, dz] = [e.x - skull.x, e.z - skull.z];
    const d = Math.hypot(dx, dz);
    const far = SKULL.home * dt;
    if (d <= Math.max(far, 0.5)) {
      e.skull = null;
      return begin(e, 'dizzy', skull.isStruck ? DIZZY.struck : DIZZY.caught);
    }
    skull.x += (dx / d) * far;
    skull.z += (dz / d) * far;
  } else {
    const size = sizeOf(e);
    const by = { vx: skull.ux * SKULL.speed, vz: skull.uz * SKULL.speed, dt, margin: size, body: size };
    if (step(skull, e.m, by)) {
      skull.bounces++;
      game.effect('bounce');
    }
    skull.isBack = skull.bounces >= SKULL.bounces || e.tm <= 0;
  }
  skull.y = game.groundY(skull.x, skull.z);
  meetYou(e, look);
}
