// The arena behind a gate: waves until you leave or drop. After each wave the way out opens, and stays open until you smash something or get hurt.
// src/den/ keeps the visit; here is what it does to the rest of the game. The floor you came from is put back exactly as it was.
import { cardFor, goldOf, inWords, sumUp } from '../den/prizes.js';
import * as den from '../den/visit.js';
import { bossSpot, landingSpot, planWave } from '../den/waves.js';
import * as attacks from '../enemies/attacks/attacks.js';
import * as graves from '../enemies/kinds/graves.js';
import * as slime from '../enemies/kinds/slime.js';
import * as tethers from '../enemies/kinds/tethers.js';
import * as roster from '../enemies/roster.js';
import { marble, radiusNow } from '../marble/marble.js';
import * as cards from '../menus/cards.js';
import { haptic } from '../native.js';
import { keepPickups, restorePickups } from '../pickups/all.js';
import { waitForNext } from '../pickups/powerups.js';
import { unowned } from '../pickups/relics.js';
import { hasThrowers, lookOf } from '../run/biomes.js';
import { addXp, endCombo, healAll, run, setBoss, setHearts, setStart, xpFor } from '../run/run.js';
import { say } from '../screen/message.js';
import { shakeTo } from '../screen/shake.js';
import * as fires from '../skills/fires.js';
import { sfx, thump } from '../sound/play.js';
import { denWorld } from '../world/arena.js';
import * as level from '../world/level.js';
import { award } from './award.js';
import { spawnBoss } from './bosses.js';
import { depth, home, monsterLevel, newEnemy, pushed } from './game.js';
import { lookAtStart, putDown, sweep } from './place.js';
import { gainGold } from './gold.js';
import { offer } from './offer.js';
import { refreshBoard } from './report.js';
import { assets, enterLevel, scenery, view } from './stage.js';
import { offerRelics } from './upgrades.js';

/** Everything on the floor you leave, to put back later. */
const packUp = () => ({
  hp: run.hp,
  world: level.bookmark(),
  enemies: roster.keep(),
  pickups: keepPickups(),
  graves: graves.keepGraves(),
  slime: slime.keepSlime(),
  tethers: tethers.keepTethers(),
});

export function enterDen() {
  assets.preload(['sprite.deep', 'sprite.armoured', 'sprite.bosses', 'sprite.bossarmour', 'sprite.traits']);
  den.enter(packUp());
  roster.clear();
  sweep();
  enterLevel({ ...denWorld(run.floor, hasThrowers(run.floor)), ...lookOf(run.floor) });
  setStart(0, 12);
  healAll();
  putDown();
  lookAtStart();
  waitForNext(8);
  refreshBoard();
  say('The arena! Survive the waves', 2);
  sfx('roar', 0.6, 1.2) || thump(70, 0.7, 0.6);
  haptic('HEAVY');
}

/** Roll into its gate to go in. */
export function stepGate() {
  if (!level.isDoorOpen() || marble.fall) return;
  if (den.isGoingIn(level.door(), marble, { radius: radiusNow(), push: pushed() })) enterDen();
}

/* ---------- Waves ---------- */

/** @param {number} wave */
function startWave(wave) {
  const plan = planWave({ wave, floor: monsterLevel(), depth: depth(), home: home() });
  say('Wave ' + wave, 1.3);
  refreshBoard();
  if (plan.boss) {
    const boss = spawnBoss(level.exitRoom());
    const { x, z } = bossSpot(marble);
    Object.assign(boss, { x, z, y: level.ground(x, z).h, awake: true });
  }
  return plan;
}

/** @param {() => string} nextKind */
function land(nextKind) {
  const at = landingSpot(marble);
  if (!at) return;
  const kind = nextKind();
  const big = kind === 'grunt' && roster.all().length % 9 === 8;
  newEnemy({ ...at, rm: 0, big, kind }).awake = true;
  level.enemyJoined(0);
}

/** @param {boolean} isOpen */
export function setWayOut(isOpen) {
  if (!den.setWayOut(isOpen)) return;
  if (isOpen) scenery.hatch.open();
  else scenery.hatch.shut();
  say(isOpen ? "The exit's open. Stay if you dare!" : 'The exit slammed shut!', isOpen ? 2.6 : 1);
  (isOpen ? sfx('hatch', 0.9, 1, 0.25) : sfx('hatchshut', 0.9)) || thump(330, 0.35, 0.5);
}

/** You smashed something or got hurt: no leaving until the next wave is done. */
export function commit() {
  if (!den.isInside() || marble.fall) return;
  den.commit();
  if (den.isWayOutOpen()) setWayOut(false);
}

function clearWave() {
  const { wave, boss, won } = den.winWave();
  const gold = goldOf(boss);
  gainGold(gold);
  const trophy = boss ? award('arena10').join(' and ') : '';
  if (trophy) den.winTrophy(trophy);
  fires.resetFires();
  graves.resetGraves();
  attacks.resetAttacks();
  if (trophy) say(`You won the ${trophy.toLowerCase()}!`, 2.8);
  else say(`Wave ${wave} cleared: ${inWords(won)}, +${gold} gold`, 1.8);
  sfx('level', 0.5) || thump(520, 0.3, 0.4);
}

/** What `den.stepVisit` makes happen. */
export const denDoes = { openWayOut: () => setWayOut(true), startWave, land, clearWave };

/* ---------- Out again ---------- */

/** @param {boolean} isAlive you rolled out, or you dropped */
export function leaveDen(isAlive) {
  const { title, button, say: words } = cardFor(den.endVisit(!!isAlive));
  endCombo();
  setBoss(null);
  (isAlive ? sfx('level', 0.6) : sfx('over', 0.5)) || thump(isAlive ? 700 : 90, 0.4, 0.4);
  haptic('HEAVY');
  const colour = isAlive ? '#ffc531' : '#8d8aa6';
  offer(title, [cards.starCard('denGo', colour, { name: button, say: words, go: backToFloor })]);
}

/** Out of the gate you went in by, rolling. */
function comeOut() {
  const { x, z, left } = level.door();
  setStart(x + (left ? 3 : 0), z + (left ? 0 : 3));
  putDown();
  marble.y -= 4.5;
  marble[left ? 'vx' : 'vz'] = 9;
  view.jumpTo(marble.x, marble.y, marble.z);
  shakeTo(0.6);
  sfx('boom', 0.5, 0.8) || thump(60, 0.5, 0.35);
}

/** What you won. Levels open their cards as soon as you are back. @param {number} hp @param {readonly string[]} keep */
function handOut(hp, keep) {
  const won = sumUp(keep, unowned().length);
  setHearts(hp + won.hearts);
  addXp(won.bonuses * (10 + 2 * run.floor) + xpFor(won.levels));
  refreshBoard();
  let left = won.relics;
  const next = () => void (left-- > 0 && offerRelics('Arena prize! Take one relic.', next));
  next();
}

export function backToFloor() {
  const { back, keep } = den.leave();
  cards.closeCards();
  sweep();
  roster.restore(back.enemies);
  restorePickups(back.pickups);
  graves.restoreGraves(back.graves);
  slime.restoreSlime(back.slime);
  tethers.restoreTethers(back.tethers);
  level.enterWorld(back.world);
  level.useDoor(); // before its walls are built, so the gate is drawn shut
  enterLevel(back.world);
  comeOut();
  handOut(back.hp, keep);
}
