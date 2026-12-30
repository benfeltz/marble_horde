// `window.proto`: what the browser tests may look at and do. The only file that may use `forTests`; the game itself never reads this.
// The short names are what the tests have always called them.
import * as ability from './classes/ability.js';
import * as shots from './classes/shots.js';
import { CLS } from './classes/table.js';
import { prizeAt } from './den/prizes.js';
import * as den from './den/visit.js';
import * as daily from './downhill/daily.js';
import * as race from './downhill/race.js';
import * as chains from './duel/chains.js';
import { heart } from './duel/heart.js';
import * as rim from './duel/rim.js';
import * as rivals from './duel/rival.js';
import * as attacks from './enemies/attacks/attacks.js';
import * as bombs from './enemies/attacks/bombs.js';
import { TRAITS, bossName, rollBoss } from './enemies/boss/traits.js';
import * as graves from './enemies/kinds/graves.js';
import { SPECIALS, pickSpecials } from './enemies/kinds/index.js';
import * as slime from './enemies/kinds/slime.js';
import * as tethers from './enemies/kinds/tethers.js';
import * as roster from './enemies/roster.js';
import { DEBUG } from './flags.js';
import { nextWave } from './game/arena-mode.js';
import { backToFloor, commit, enterDen, leaveDen, setWayOut } from './game/den.js';
import { spawnBoss } from './game/bosses.js';
import { bringPowerup, takePowerup } from './game/collecting.js';
import { finishRace, startDownhill } from './game/downhill.js';
import { draw } from './game/draw.js';
import { endRun, runOut } from './game/ending.js';
import { descend, roomCleared } from './game/floors.js';
import { game, hit, newEnemy } from './game/game.js';
import { artReady } from './game/loading.js';
import { setClass, setMode } from './game/menus.js';
import { gainGold } from './game/gold.js';
import { boost, useAbility } from './game/rolling.js';
import { hits } from './game/smashing.js';
import * as stage from './game/stage.js';
import { begin } from './game/starting.js';
import { step } from './game/step.js';
import { applyUpgrades, skillsLeft, takeRelic, takeSkill } from './game/upgrades.js';
import * as keys from './input/keys.js';
import * as steering from './input/steering.js';
import * as tilt from './input/tilt.js';
import * as boosting from './marble/boost.js';
import { marble } from './marble/marble.js';
import * as cards from './menus/cards.js';
import * as pause from './menus/pause.js';
import * as chests from './pickups/chests.js';
import * as coins from './pickups/coins.js';
import * as gems from './pickups/gems.js';
import * as powerups from './pickups/powerups.js';
import * as relics from './pickups/relics.js';
import * as running from './run/run.js';
import * as saving from './save.js';
import * as skillSteps from './skills/step.js';
import * as fires from './skills/fires.js';
import * as skills from './skills/levels.js';
import * as minis from './skills/minis.js';
import { BR, UP } from './skills/table.js';
import * as playing from './sound/play.js';
import * as tuningPanel from './tuning.js';
import { seeded } from './util.js';
import { worn } from './wardrobe/owning.js';
import { award } from './game/award.js';
import { KEEP, arenaWorld, denWorld } from './world/arena.js';
import { dungeonWorld } from './world/dungeon.js';
import { isRiding } from './rails/ride.js';
import * as level from './world/level.js';
import * as sling from './world/sling.js';
import { along, slopeWorld } from './world/slope.js';
import { iceAt, mudAt } from './world/surfaces.js';
import { mineWorld } from './world/mine.js';
import { mineRoom } from './world/mine-room.js';
import { labWorld } from './world/test-room.js';

const { scenery, hordeArt, pickupArt, chestArt, bossArt, attackArt, outfit, lesson, view } = stage;

/** The game's own objects, as they are now. */
const looking = {
  get race() { return race.forTests.race; },
  get den() { return den.forTests.visit; },
  get les() { return lesson.pictures; },
  get held() { return sling.isNear() ? { on: sling.isHeld() } : null; },
  get snd() { return playing.forTests.sound; },
  get cards() { return cards.forTests.cards; },
  get bits() { return stage.bits(); },
  get E() { return roster.forTests.list; },
  /* the level */
  get WORLD() { return level.forTests.WORLD; },
  get PILLARS() { return level.forTests.PILLARS; },
  get D() { return level.forTests.D; },
  get PITS() { return level.forTests.PITS; },
  get N() { return level.forTests.N; },
  get F() { return level.forTests.F; },
  get H() { return level.forTests.H; },
  /* pictures: null until they have loaded */
  get hordeS() { return hordeArt.sheets.horde ?? null; },
  get rangeS() { return hordeArt.sheets.shooters; },
  get specialS() { return hordeArt.sheets.specials; },
  get localS() { return hordeArt.sheets.locals; },
  get armourS() { return hordeArt.sheets.armoured; },
  get minerS() { return hordeArt.sheets.miners; },
  get extraS() { return hordeArt.sheets.extras; },
  get crowS() { return hordeArt.sheets.crows; },
  get bossS() { return bossArt.sheet; },
  get bossArmourS() { return bossArt.armour; },
  get partS() { return bossArt.parts; },
  get chestS() { return chestArt.sheet; },
  get pickS() { return pickupArt.sheet; },
  get kerb() { return scenery.meshes.walls; },
  get posts() { return scenery.columns.posts; },
  get beams() { return scenery.beams.mesh; },
  get vaults() { return scenery.vaults.seen; },
  get water() { return scenery.water.meshes; },
  get sea() { return scenery.sea.meshes; },
  get rimArt() { return scenery.rim.mesh; },
  get chainArt() { return scenery.chains.meshes; },
  get fittings() { return scenery.fittings.mesh; },
  get lightAt() { return scenery.lightRound({ x: 900, z: 900 }); }, // without the marble's own
  get bats() { return scenery.bats.mesh; },
  get floorId() { return scenery.stoneId; },
  get props() { return scenery.braziers.mesh; },
}; // prettier-ignore

/** What is drawn. */
const drawn = {
  scene: view.scene,
  cam: view.camera,
  ren: view.renderer,
  assets: stage.assets,
  closet: stage.closet,
  wardrobe: stage.wardrobe,
  gear: outfit.gear,
  hats: outfit.rack,
  hatG: outfit.groups.head,
  upG: outfit.groups.middle,
  capM: hordeArt.plain.helmets,
  crowd: hordeArt.plain.grunt,
  foeM: attackArt.shots,
  glowM: pickupArt.glow,
  halo: stage.halo.mesh,
  heat: stage.hotStone.mesh,
  beam: stage.beam.mesh,
  gate: scenery.gate,
  lid: scenery.hatch.meshes.lid,
  shaft: scenery.hatch.meshes.light,
  torchM: scenery.torches.cards,
  landMat: scenery.meshes.floor.material,
};

/** The data the game's files keep to themselves. */
const data = {
  M: marble,
  S: running.forTests.data,
  T: tuningPanel.forTests.values,
  SAVE: saving.forTests.data,
  LV: skills.forTests,
  RL: relics.forTests,
  tank: boosting.forTests.tank,
  coins: coins.forTests,
  orbs: gems.forTests,
  chests: chests.forTests,
  drops: powerups.forTests.lying,
  powerTimers: powerups.forTests.timers,
  foe: attacks.forTests,
  booms: bombs.forTests,
  slime: slime.forTests,
  tethers: tethers.views,
  ...graves.forTests,
  shots: shots.forTests,
  ability: ability.forTests,
  collapse: skillSteps.forTests,
  minis: minis.forTests,
  fires: fires.forTests,
  paused: pause.forTests,
  breakRim: level.breakRim,
  duel: { rival: rivals.forTests, rim: rim.views, chains: chains.views, breakPiece: rim.breakPiece, heart },
  choice: cards.forTests,
  inp: Object.defineProperty(steering.forTests.input, 'keys', {
    get: () => keys.forTests.held,
    set(held) {
      keys.forTests.held = held;
    },
  }),
};

/** Tables and questions. */
const facts = {
  DEBUG, CLS, BR, UP, SPECIALS, KEEP, BT: TRAITS, RELIC: relics.RELIC, seeded, worn, award, along, mudAt, iceAt, prizeAt, pickSpecials, rollBoss, bossName,
  arenaWorld, labWorld, mineRoom, mineWorld, isRiding, denWorld, dungeonWorld, slopeWorld,
  isFloor: level.isFloor, ground: level.ground, roomAt: level.roomAt, nearPit: level.nearPit, doorOpen: level.isDoorOpen,
  medalTimes: race.medalTimes, xpNeed: running.xpNeed, avail: skillsLeft, dayNow: daily.dayNow, artReady,
  dayBook: n => daily.bookOf(saving.save, n),
  owned: k => skills.isOwned(saving.save, k),
  canBuy: k => skills.canBuy(saving.save, k),
}; // prettier-ignore

/** Things to make happen. */
const doing = {
  begin, endRun, descend, roomCleared, boost, useAbility, setClass, setMode, commit, spawnBoss, takeRelic,
  over: runOut, hurt: hits.hurt, setWorld: stage.enterLevel, useArt: stage.dressAll, applyUps: applyUpgrades, choose: takeSkill, gain: gainGold,
  enterDen, leaveDen, denDone: backToFloor, denHole: setWayOut, nextWave, bonus: startDownhill, finish: () => finishRace(begin),
  take: takePowerup, addDrop: bringPowerup, flame: fires.light, rest: pause.rest, onTilt: steering.tilted, recenter: tilt.recenter,
  update: step, render: () => draw(60),
  closeLoop: () => fires.closeLoop(game),
  chip: (x, z, nx, nz, v) => stage.feel.chip({ x, y: marble.y, z }, { nx, nz }, v),
  spill: (x, y, z, n, v) => coins.spill({ x, y, z }, n, v),
  addChest: (room, gold) => chests.addChest(room, gold, marble),
}; // prettier-ignore

export const hook = Object.defineProperties(
  {
    ...drawn,
    ...data,
    ...facts,
    ...doing,
    hit: (e, much, ...[vx, vy, vz, gen]) => hit(e, much, { vx, vy, vz }, gen),
    newEnemy: (x, z, big, rm, ...[kind, plain]) => newEnemy({ x, z, big, rm, kind, plain }),
    autoPick() {
      const now = cards.forTests.cards;
      now[(Math.random() * now.length) | 0].go();
    },
  },
  Object.getOwnPropertyDescriptors(looking),
);
