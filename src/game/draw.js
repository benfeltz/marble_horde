// Draws a frame, and says which music fits it. It changes nothing in the game.
import * as ability from '../classes/ability.js';
import * as den from '../den/visit.js';
import * as race from '../downhill/race.js';
import { isOpen } from '../enemies/boss/boss.js';
import * as roster from '../enemies/roster.js';
import { CALM, DEBUG } from '../flags.js';
import { drawSpiritLevel } from '../input/spirit-level.js';
import * as steering from '../input/steering.js';
import * as tilt from '../input/tilt.js';
import { glowOf } from '../marble/ball.js';
import * as boosting from '../marble/boost.js';
import { groundY, marble, radiusNow, sizeNow, speed } from '../marble/marble.js';
import { howSunk } from '../marble/roll.js';
import * as cards from '../menus/cards.js';
import * as pause from '../menus/pause.js';
import * as powerups from '../pickups/powerups.js';
import { partAt } from '../run/biomes.js';
import { run } from '../run/run.js';
import { save } from '../save.js';
import { drawAbility } from '../screen/ability-button.js';
import { drawSpeedBar, drawPowerupBars } from '../screen/bars.js';
import { drawClockChange, drawRunGold, showClock } from '../screen/board.js';
import { hideCard, showBoss, showRival } from '../screen/foe-card.js';
import { drawMap } from '../screen/map.js';
import { howShaken } from '../screen/shake.js';
import { musicFor, playMusic } from '../sound/play.js';
import { isTuning, showSensor, tuning } from '../tuning.js';
import * as level from '../world/level.js';
import * as sling from '../world/sling.js';
import * as duel from './duel.js';
import { game } from './game.js';
import * as stage from './stage.js';

const FRAME = 1 / 60; // seconds, for what only fades
const { ball, scenery, view } = stage;

/** Playing, or just ended. */
const isOnBoard = () => run.on || run.dead;
const isSmashing = () => speed() >= tuning.smash;

/** Mud and webs move only the picture of the marble: it sinks, or is pulled along. */
function shiftBall() {
  if (sling.isHeld()) {
    const { nx, nz } = sling.wall();
    const pull = 0.25 * sling.stretch();
    ball.shift(-nx * pull, 0, -nz * pull);
  }
  if (howSunk()) ball.shift(0, -0.22 * howSunk(), 0);
}

function drawLesson() {
  const { lesson } = stage;
  if (!lesson.isOn) return;
  const { time } = run;
  lesson.draw({ time, marble, isTilting: steering.isTilting(), hasFired: !ability.isFull(), calm: CALM });
}

function drawMarble() {
  const { time } = run;
  const radius = radiusNow();
  const isShown = run.on && !marble.fall;
  stage.beam.draw(marble, { push: steering.wanted(), radius, size: sizeNow(), isFast: isSmashing(), isShown });
  ball.moveTo(marble.x, marble.y, marble.z);
  stage.outfit.draw(marble, stage.lookNow(), { time, size: sizeNow(), glow: ball.glow });
}

function drawLevel() {
  const { x, y, z } = marble;
  view.moveLamp(marble);
  scenery.draw({
    time: run.time,
    marble: { x, y, z, radius: radiusNow(), speed: speed() },
    push: steering.stick,
    camera: view.camera,
    isExitLit: den.isWayOutOpen(),
    calm: CALM,
  });
  shiftBall();
  drawLesson();
  const isBlinking = run.safe > 0 && run.hp < run.max && Math.floor(run.safe * 10) % 2 === 1;
  ball.glow = glowOf({ time: run.time, isRushing: powerups.isRushing(), isBlinking, isFast: isSmashing() });
  stage.hotStone.draw(run.time, scenery.stonePicture);
}

/** Pickups, attacks and enemies. */
function drawThings() {
  const { time } = run;
  const facing = view.camera.quaternion;
  const enemies = roster.all();
  stage.duelArt.draw(marble, { time, calm: CALM, facing });
  stage.skillArt.draw(time);
  stage.pickupArt.draw(time, run.on);
  stage.ring.draw(FRAME);
  stage.bits()?.draw(facing);
  stage.classArt.draw(marble, radiusNow());
  stage.attackArt.draw({ enemies, time, painted: !!stage.hordeArt.sheets.extras });
  stage.traceArt.draw(enemies, time);
  stage.tetherArt.draw(enemies, marble);
  stage.chestArt.draw(time, isOnBoard());
  const frozen = powerups.isFrozen();
  const bosses = /** @type {any[]} */ (isOnBoard() ? enemies.filter(e => e.kind === 'boss') : []);
  stage.bossArt.draw(bosses, { time, frozen, facing, isOpen: isOpenNow, calm: CALM });
  stage.hordeArt.draw(enemies, { time, frozen, marble, facing, light: scenery.lightRound(marble) });
}

/** Whether a hit from you would hurt that boss now. @param {any} boss */
const isOpenNow = boss => isOpen(boss, marble, game.isFast());

/** Elsewhere you want the map. */
const isWithBoss = () => den.isInside() || level.roomAt(marble.x, marble.z) === run.boss.rm;

/** One, or the halves of one that split. */
const bossesAlive = () =>
  roster
    .all()
    .filter(e => e.kind === 'boss' && !e.mode)
    .map(boss => ({ health: boss.hp, isOpen: isOpenNow(boss) }));

function drawFoe() {
  if (!isOnBoard()) hideCard();
  else if (duel.isFighting()) showRival(duel.rivalNow());
  else if (run.boss && isWithBoss()) showBoss(/** @type {any} */ (run.boss), bossesAlive());
  else hideCard();
}

function drawBoard() {
  if (race.isTimed()) showClock(race.timeNow());
  if (DEBUG && run.on) drawSpiritLevel(tuning);
  drawPowerupBars();
  drawRunGold(FRAME);
  drawClockChange(FRAME);
  drawAbility(save.cls);
  drawFoe();
  if (run.on) drawMap(marble);
  const boost = boosting.howFull();
  drawSpeedBar({ speed: speed(), top: tuning.top, smash: tuning.smash, boost, hasBoost: boosting.isReady() });
}

/** Called every frame; only a change does anything. */
function pickMusic() {
  const isFight = !!run.boss || race.isTimed() || den.isInside();
  const now = {
    isOver: run.dead,
    isPlaying: run.on,
    isDuel: duel.isFighting(),
    isFight,
    part: partAt(run.floor)?.kind,
    view: scenery.backdrop.id,
  };
  const isQuiet = run.on && (cards.isChoosing() || pause.isResting() || isTuning());
  playMusic(musicFor(now), isQuiet, run.floor);
}

/** @param {number} fps frames a second, for the Tune panel */
export function draw(fps) {
  if (isTuning()) showSensor(`${Math.round(fps)} frames a second. ${tilt.report()}`);
  drawMarble();
  scenery.shadows.begin();
  drawLevel();
  drawThings();
  scenery.shadows.end();
  drawBoard();
  const rival = duel.isFighting() && !duel.rivalNow().falling ? duel.rivalNow() : null;
  const under = marble.fall ? marble.pit.y : groundY(marble.x, marble.z);
  const shake = CALM ? 0 : howShaken() * 0.5;
  view.follow(marble, { ground: under, speed: speed(), isRacing: race.isRacing(), shake, rival });
  const isShown = boosting.isReady() && run.on && !marble.fall;
  stage.halo.draw(marble, { radius: radiusNow(), time: run.time, isShown, calm: CALM });
  scenery.backdrop.slide(view.camera, view.middle, view.distance);
  pickMusic();
  view.draw();
}
