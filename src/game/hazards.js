// What enemies threw, laid or raised: shots and mines, the snake's slime, bones that stand up, and the goblins' chains.
import * as ability from '../classes/ability.js';
import * as attacks from '../enemies/attacks/attacks.js';
import * as bombs from '../enemies/attacks/bombs.js';
import * as graves from '../enemies/kinds/graves.js';
import * as slime from '../enemies/kinds/slime.js';
import * as tethers from '../enemies/kinds/tethers.js';
import * as roster from '../enemies/roster.js';
import { groundY, marble, radiusNow, speed } from '../marble/marble.js';
import * as powerups from '../pickups/powerups.js';
import { relic } from '../pickups/relics.js';
import { run } from '../run/run.js';
import { sfx, thump } from '../sound/play.js';
import { tuning } from '../tuning.js';
import * as level from '../world/level.js';
import { burst, canBeHit, game, hit, newEnemy } from './game.js';
import { ring } from './stage.js';

const ROOM_FOR_BONES = roster.MOST - 4;

/** A shot you sent back hits the first enemy it touches. True if it did. @param {Readonly<import('../../types/attacks').Attack>} shot */
function hitEnemy({ x, z, vx, vz }) {
  const e = roster.all().find(o => !o.mode && !o.gone && Math.hypot(o.x - x, o.z - z) < 0.4 + 0.46 * o.s);
  if (e) hit(e, 3, { vx: vx * 0.5, vy: 5, vz: vz * 0.5 }, 1);
  return !!e;
}

/** `own`: an enemy's bomb, which hurts only you. @param {Readonly<import('../../types/attacks').Bomb>} bomb */
function exploded({ x, y, z, r, own }) {
  if (own) ring.start({ x, y: y + 0.3, z }, r, '#ff9d00');
  else burst({ x, y, z }, { radius: r, kill: r, colour: '#ff9d00' });
  sfx('boom', 0.7, 1.1) || thump(60, 0.5, 0.35);
}

/** What attacks may ask about you and do to you. @type {import('../../types/attacks').ShotTarget & import('../../types/attacks').BombTarget} */
const target = {
  marble,
  get radius() {
    return radiusNow();
  },
  groundY,
  isLow: (x, z, height) => marble.y - radiusNow() < groundY(x, z) + height,
  canHurt: canBeHit,
  isShotproof: () => !!relic.comet && speed() >= tuning.top * 0.82,
  isShielded: ability.isShielded,
  /** True if you are still playing. */
  hurt() {
    game.hurt();
    return run.on;
  },
  onSplash: () => void (sfx('spit', 0.35, 0.6) || thump(110, 0.2, 0.15)),
  onReflect: () => void (sfx('wall', 0.6, 1.6) || thump(900, 0.2, 0.08)),
  hitEnemy,
  onExplode: exploded,
};

/** @param {number} dt */
function stepAttacks(dt) {
  if (powerups.isFrozen()) return;
  const slowed = run.slow > 0 ? dt * 0.5 : dt;
  if (attacks.stepAttacks(slowed, target)) bombs.stepBombs(slowed, target);
}

/** The snake's slime saps your speed. @param {number} dt */
function stepSlime(dt) {
  if (powerups.isFrozen() || !slime.stepSlime(dt, marble.x, marble.z)) return;
  if (marble.air || marble.fall || powerups.isRushing() || ability.isShielded()) return;
  const keeps = Math.exp(-2.6 * dt);
  marble.vx *= keeps;
  marble.vz *= keeps;
}

/** What a caller raises stands up. @param {number} dt */
function stepGraves(dt) {
  graves.ageGraves(dt);
  if (powerups.isFrozen()) return;
  for (const { x, z, rm, by } of graves.stepRises(dt)) {
    if (roster.all().length >= ROOM_FOR_BONES || !level.isFloor(x, z)) continue;
    const bones = newEnemy({ x, z, rm, plain: true });
    Object.assign(bones, { body: 'bones', raised: by, awake: true });
    bones.hp = bones.mhp *= 0.6;
    level.enemyJoined(rm);
  }
}

/** The goblins' chains. @param {number} dt */
function stepTethers(dt) {
  if (!powerups.isFrozen()) tethers.stepTethers(run.slow > 0 ? dt * 0.5 : dt, game, hit);
}

/** @param {number} dt */
export function stepHazards(dt) {
  stepAttacks(dt);
  stepSlime(dt);
  stepGraves(dt);
  stepTethers(dt);
}
