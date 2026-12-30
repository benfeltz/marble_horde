// Nothing an enemy or a skill does takes an enemy up a ledge of the depths. `just unit`.
import assert from 'node:assert/strict';
import { beforeEach, test } from 'node:test';
import { depthsWorld } from '../../src/depths/platforms.js';
import * as attacks from '../../src/enemies/attacks/attacks.js';
import { smash } from '../../src/enemies/damage.js';
import { think } from '../../src/enemies/kinds/index.js';
import { addEnemy } from '../../src/enemies/newcomers.js';
import * as roster from '../../src/enemies/roster.js';
import * as levels from '../../src/skills/levels.js';
import { stepSkills } from '../../src/skills/step.js';
import { seeded } from '../../src/util.js';
import * as level from '../../src/world/level.js';

const DT = 1 / 60;
let ledge;
let game;

/** A ledge you drop down along x, on whichever floor has one. */
function findLedge() {
  for (let seed = 1; seed < 20; seed++) {
    seeded(seed, () => level.enterWorld(depthsWorld(10)));
    const found = level.halls().find(h => h.flat);
    if (found) return found;
  }
  throw new Error('no ledge along x');
}

/** `by` metres past the line: above 0 is the lower platform. */
const at = by => ({ x: ledge.x0 + by, z: (ledge.z0 + ledge.z1) / 2 + 0.5 });

/** @returns {any} */
function add(by, more = {}) {
  const { x, z } = at(by);
  const e = addEnemy({ x, z, rm: level.roomAt(x, z), plain: true }, { depth: 10, floorOrWave: 10 });
  return Object.assign(e, { t: 1, s: 1, y: level.ground(x, z).h }, more);
}
const isUpstairs = e => level.roomAt(e.x, e.z) === level.roomAt(at(-1).x, at(-1).z);

beforeEach(() => {
  ledge = findLedge();
  roster.clear();
  attacks.resetAttacks();
  levels.resetLevels();
  const quiet = () => {};
  game = {
    marble: { ...at(-1), y: 0, vx: 0, vz: 0, fall: 0 },
    you: { radius: 0.6, smashSpeed: 5.5 },
    time: () => 0, depth: () => 10, floorOrWave: () => 10, home: () => null, enemies: roster.all, speed: () => 9, isSlowed: () => false,
    effect: quiet, breakUp: quiet, reward: quiet, score: quiet, roomEmpty: quiet, pound: quiet,
  }; // prettier-ignore
});

test('Undertow pulls along the foot of a ledge, but nobody up it', () => {
  levels.raise('drag');
  const e = add(0.05);
  const from = e.z - 4;
  Object.assign(game.marble, { ...at(-1), z: from, vz: 9 });
  for (let i = 0; i < 30; i++) stepSkills(DT, game);
  assert.ok(!isUpstairs(e));
  const above = add(-1.8);
  Object.assign(game.marble, { ...at(-3.5), z: from });
  const { x } = above;
  stepSkills(DT, game);
  assert.ok(above.x < x, 'those on your own platform still come');
});

test('a spider shoved down a ledge gives up its leap', () => {
  const mark = at(-3);
  const crouch = { kind: 'spider', st: 'crouch', tm: 0, x1: mark.x, z1: mark.z };
  const way = /** @type {any} */ ({ dx: 1, dz: 0, d: 5, dir: [1, 0], speed: 3 });
  const [shoved, stayed] = [add(2, { ...crouch }), add(-6, { ...crouch })];
  think(shoved, way, DT, game);
  think(stayed, way, DT, game);
  assert.notEqual(shoved.st, 'leap');
  assert.ok(!shoved.gone);
  assert.equal(stayed.st, 'leap');
});

test('one that splits at the foot of a ledge leaves no half upstairs', () => {
  const halves = by => {
    roster.clear();
    smash(add(by, { el: 'split', mhp: 3 }), { vx: 0, vy: 5, vz: 0 }, 0, game);
    return roster.all().filter(e => !e.mode);
  };
  assert.equal(halves(0.5).length, 1);
  assert.ok(halves(0.5).every(e => !isUpstairs(e)));
  assert.equal(halves(2).length, 2);
});
