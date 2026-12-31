// Playing a floor of the dungeon: going down, rooms that wake and are cleared, the way out, and chests.
import * as den from '../den/visit.js';
import { depthsWorld } from '../depths/platforms.js';
import { digSewers } from '../sewers/placing.js';
import { wakeStretch } from '../downhill/layout.js';
import * as race from '../downhill/race.js';
import { resetPaths, stepPaths } from '../enemies/paths.js';
import { deepestSideRoom, fillFloor, hasBoss } from '../enemies/placing.js';
import { TOUGH_FROM } from '../enemies/newcomers.js';
import * as roster from '../enemies/roster.js';
import * as steering from '../input/steering.js';
import { isWanted } from '../lesson/layout.js';
import * as boosting from '../marble/boost.js';
import { marble } from '../marble/marble.js';
import { haptic } from '../native.js';
import * as chests from '../pickups/chests.js';
import * as coins from '../pickups/coins.js';
import { clearPickups } from '../pickups/all.js';
import * as gems from '../pickups/gems.js';
import * as powerups from '../pickups/powerups.js';
import { isDepthsFloor, isMineFloor, lookOf } from '../run/biomes.js';
import { clearTimers, heal, nextFloor, run, setStart } from '../run/run.js';
import { rememberLesson, save } from '../save.js';
import { say } from '../screen/message.js';
import { shakeTo } from '../screen/shake.js';
import * as fires from '../skills/fires.js';
import { sfx, thump } from '../sound/play.js';
import { isBossFloor } from '../world/boss-floors.js';
import { dungeonWorld } from '../world/dungeon.js';
import { mineWorld } from '../world/mine.js';
import * as level from '../world/level.js';
import { spawnBoss } from './bosses.js';
import { tuning } from '../tuning.js';
import { home, monsterLevel, newEnemy } from './game.js';
import { isNearEnd, prepareLastDuel } from './last-duel.js';
import { clearAttacks, lookAtStart, putDown } from './place.js';
import { refreshBoard } from './report.js';
import { assets, bossArt, enterLevel, lesson, scenery } from './stage.js';
import { offerRelics } from './upgrades.js';

/** @typedef {import('../../types/world').Room} Room */

/** A new player's first floor starts with straw dummies to try things on. Not in a mine, where the rails would catch you, or over lava. */
function teach() {
  if (isMineFloor(run.floor) || isDepthsFloor(run.floor)) return;
  const room = isWanted(run, save, tuning.lesson > 0) && lesson.begin(steering.isTilting());
  if (!room) return;
  const straw = { dummy: true, raised: true, body: 'imp', sp: 0, hp: 0.5, mhp: 0.5, s: 1.1 };
  for (const [x, z] of room.dummies) Object.assign(newEnemy({ x, z, rm: -1, plain: true }), straw);
  setStart(room.start[0], room.start[1]);
  putDown();
}

function fill() {
  const hands = {
    boss: room => void spawnBoss(room),
    enemy(x, z, room, more) {
      newEnemy({ x, z, rm: room.id, ...more });
      level.enemyJoined(room.id);
    },
  };
  fillFloor(run.floor, hands, { as: monsterLevel(), home: home() });
  const side = deepestSideRoom();
  if (side) chests.addChest(side, false, marble);
}

/** A new floor as this part of the dungeon has it. @returns {import('../../types/world').World} */
function layFloor() {
  const look = lookOf(run.floor);
  if (isDepthsFloor(run.floor)) return { ...depthsWorld(run.floor), ...look };
  const isSewer = !!look?.dark;
  const plan = isMineFloor(run.floor) ? mineWorld(run.floor) : dungeonWorld(run.floor, { hasPipes: isSewer });
  const world = { ...plan, ...look };
  return isSewer ? { ...world, ...digSewers(world) } : world;
}

/** Load what only that part of the dungeon has. @param {number} floor */
export function preloadPart(floor) {
  const look = lookOf(floor);
  if (!look) return;
  const groups = [look.dark && 'dark', isMineFloor(floor) && 'mine', isDepthsFloor(floor) && 'depths'];
  assets.preload([
    look.tex,
    'sprite.locals',
    'sprite.skulls',
    ...groups.filter(Boolean).flatMap(group => assets.group(group)),
  ]);
}

export function descend() {
  boosting.refill();
  nextFloor();
  race.resetRace();
  den.resetVisit();
  for (const floor of [run.floor, run.floor + 1]) assets.preload(assets.group('floor.' + floor)); // the next one's art loads while you play this one
  preloadPart(run.floor + 1);
  if (Math.max(run.floor + 1, monsterLevel()) >= TOUGH_FROM) assets.preload(['sprite.armoured']);
  preloadPart(run.floor);
  enterLevel(layFloor(), run.floor > 1 && !isBossFloor(run.floor) && Math.random() < 0.5);
  roster.clear();
  bossArt.forget();
  fires.resetFires();
  clearPickups();
  clearAttacks();
  clearTimers();
  powerups.waitForNext(12);
  resetPaths();
  const [first] = level.rooms();
  setStart(first.cx, first.cz);
  putDown();
  teach();
  lookAtStart();
  fill();
  if (isNearEnd()) prepareLastDuel();
  say('Floor ' + run.floor, 1.4);
  refreshBoard();
}

export function openExit() {
  level.openExit();
  scenery.hatch.open();
  sfx('hatch', 0.9, 1, 0.25) || thump(330, 0.35, 0.5); // a beat after the smash that did it, so you hear it
}

/** On boss floors the relic in the chest opens the hole. @param {Room} room */
function exitCleared(room) {
  if (!hasBoss(run.floor)) return openExit();
  chests.addChest(room, true, marble);
  sfx('chestland', 0.8, 1, 0.25) || thump(330, 0.35, 0.5);
}

/** @param {Room} room */
export function roomCleared(room) {
  const isExit = room.id === level.exitRoom().id;
  if (isExit) heal();
  refreshBoard();
  chests.unlock(room.id);
  if (isExit) return exitCleared(room);
  const hasGate = level.door()?.id === room.id && !level.isDoorUsed();
  if (hasGate) {
    say('A door opens', 1.4);
    sfx('gate', 0.9, 1, 0.25) || thump(220, 0.5, 0.4);
  } else sfx('clear', 0.45, 1, 0.3) || thump(660, 0.2, 0.25); // a beat after the last smash
  powerups.rewardRoom(room, run.hp < run.max);
}

/** For `connectGame`: the last enemy of a room is gone. @param {number} id */
export function roomEmpty(id) {
  if (!race.isRacing() && !den.isInside()) roomCleared(level.rooms()[id]);
}

/** @param {{x: number, y: number, z: number, gold?: boolean}} chest */
export function chestOpened(chest) {
  shakeTo(0.4);
  haptic('MEDIUM');
  sfx('chest', 0.6) || thump(560, 0.35, 0.3);
  if (chest.gold) return offerRelics('Boss chest', openExit);
  const at = { x: chest.x, y: chest.y + 1.2, z: chest.z };
  coins.spill(at, 8, 6);
  gems.burstOfGems(at, { count: 10 + run.floor * 2, out: [2, 6], up: [6, 11] });
  heal();
  refreshBoard();
}

/** Wakes the room you roll into, and remembers where you last stood firmly. @param {number} dt */
export function stepFloor(dt) {
  const { x, z, air, fall } = marble;
  const id = level.roomAt(x, z);
  if (id >= 0 && level.wakeRoom(id) && !race.isTimed()) {
    if (race.isRacing()) wakeStretch(id);
    else for (const e of roster.all()) if (e.rm === id) e.awake = true;
  }
  if (lesson.isOn && lesson.hasLeft()) rememberLesson();
  if (!air && !fall && !level.nearPit(x, z, 3) && level.isFloor(x, z)) setStart(x, z);
  stepPaths(dt, x, z);
}
