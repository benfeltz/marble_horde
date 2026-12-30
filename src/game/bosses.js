// A boss comes, lands and falls. How it thinks and fights is in src/enemies/boss/.
import * as den from '../den/visit.js';
import { ALONE } from '../enemies/damage.js';
import * as attacks from '../enemies/attacks/attacks.js';
import { makeBoss, makeHalf } from '../enemies/boss/boss.js';
import { bossName, rollBoss } from '../enemies/boss/traits.js';
import * as roster from '../enemies/roster.js';
import { groundY, marble, radiusNow } from '../marble/marble.js';
import { haptic } from '../native.js';
import * as coins from '../pickups/coins.js';
import * as gems from '../pickups/gems.js';
import { countBoss, heal, setBoss, standStill } from '../run/run.js';
import { say } from '../screen/message.js';
import { shakeTo } from '../screen/shake.js';
import { sfx, thump } from '../sound/play.js';
import { rnd } from '../util.js';
import { bossTier } from '../world/boss-floors.js';
import * as level from '../world/level.js';
import { canBeHit, game, home, monsterLevel, newEnemy, smash } from './game.js';
import { refreshBoard } from './report.js';
import { ring } from './stage.js';

/** @typedef {import('../../types/enemies').Boss} Boss */

const HALF = 3; // metres: smaller than this is half of one that split

/** Every third floor, one of those that live there, with one trait from each list. In the arena behind a gate it is at least as tough as the first. @param {import('../../types/world').Room} room @param {any} [traits] */
export function spawnBoss(room, traits = rollBoss(home())) {
  const body = newEnemy({ x: room.cx - 4, z: room.cz - 4, rm: room.id, big: true, kind: 'boss', plain: true });
  const tough = Math.max(den.isInside() ? 2 : 0, bossTier(monsterLevel()));
  const boss = makeBoss(body, traits, room, tough);
  level.enemyJoined(room.id);
  return boss;
}

/** @param {Boss} boss */
export function meetBoss(boss) {
  setBoss(boss);
  heal(2);
  refreshBoard();
  say(bossName(boss.b), 2.6);
  sfx('roar', 0.9) || thump(70, 0.7, 0.8);
}

/** It lands on whatever is within `radius`. @param {number} x @param {number} z @param {number} radius */
export function slam(x, z, radius) {
  shakeTo(0.7);
  haptic('HEAVY');
  sfx('slam', 0.7) || thump(55, 0.7, 0.35);
  ring.start({ x, y: groundY(x, z) + 0.3, z }, radius, '#f0364f');
  const isNear = Math.hypot(marble.x - x, marble.z - z) < radius + radiusNow() * 0.3;
  const isLow = marble.y - radiusNow() < groundY(x, z) + 1.2;
  if (isNear && isLow && canBeHit()) game.hurt();
}

/** @param {Boss} boss */
function split(boss) {
  say('It split!');
  for (const side of [-1, 1]) {
    const half = spawnBoss(boss.m, { ...boss.b });
    makeHalf(half, boss, side);
    setBoss(half);
  }
}

/** @param {Boss} boss */
export function bossDown(boss) {
  const at = { x: boss.x, y: boss.y + 1.5, z: boss.z };
  const isHalf = boss.s < HALF;
  coins.spill(at, isHalf ? 6 : 20, 7);
  if (!den.isInside()) gems.burstOfGems(at, { count: isHalf ? 8 : 18, out: [2, 7], up: [6, 12] });
  shakeTo(1);
  standStill(0.12);
  sfx('boom', 1, 0.7) || thump(50, 0.8, 0.7);
  if (boss.b.twist === 'split' && !boss.half) return split(boss);
  const left = roster.all().filter(o => o !== boss && o.kind === 'boss' && !o.mode);
  if (left.length) return setBoss(left[0]);
  countBoss();
  attacks.resetAttacks();
  for (const o of [...roster.all()]) {
    if (o !== boss && !o.mode && o.rm === boss.rm) smash(o, { vx: rnd(-5, 5), vy: 9, vz: rnd(-5, 5) }, ALONE); // its helpers go with it
  }
  say('Boss smashed!', 2);
}
