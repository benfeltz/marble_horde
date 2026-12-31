// What you pick up while rolling, and what it does: XP gems, coins and power-ups.
import * as THREE from 'three';
import * as ability from '../classes/ability.js';
import * as daily from '../downhill/daily.js';
import * as attacks from '../enemies/attacks/attacks.js';
import { marble } from '../marble/marble.js';
import * as coins from '../pickups/coins.js';
import * as gems from '../pickups/gems.js';
import * as powerups from '../pickups/powerups.js';
import { relic } from '../pickups/relics.js';
import { addXp, heal, levelUp, run, xpNeed } from '../run/run.js';
import { keepDay, save } from '../save.js';
import { showXp } from '../screen/board.js';
import { say } from '../screen/message.js';
import { shakeAtLeast } from '../screen/shake.js';
import * as skillSteps from '../skills/step.js';
import { skill } from '../skills/levels.js';
import { sfx, thump } from '../sound/play.js';
import { burst, depth, game } from './game.js';
import { gainGold } from './gold.js';
import { refreshBoard } from './report.js';
import { bits } from './stage.js';
import { offerSkills, skillsLeft } from './upgrades.js';

/** Gems climb a five-note scale as the XP bar fills. */
const PLING = [1, 1.122, 1.26, 1.498, 1.682, 2, 2.245, 2.52, 2.997, 3.364].map(n => n * 0.7);
const CLEARS = 9; // metres round you that a power-up clears of shots

/** `chime`: how many came quickly after each other. @param {number} chime */
function coinCaught(chime) {
  if (run.mode !== 'daily' || daily.countCoin(save, keepDay)) gainGold(1);
  sfx('coin', 0.3, 0.85 + chime * 0.05) || thump(900 + chime * 60, 0.08, 0.09);
}

function gemCaught() {
  addXp(relic.greed ? 2 : 1);
  ability.hurry(0.12 * skill.recharge);
  if (skillSteps.countGem(marble)) {
    powerups.rushFor(1.6);
    shakeAtLeast(0.4);
    sfx('collapse', 0.8) || thump(90, 0.5, 0.5);
  }
  const share = run.xp / xpNeed();
  sfx('orb', 0.2, PLING[Math.min(9, (share * 10) | 0)]) || thump(500 + Math.min(share, 1) * 500, 0.1, 0.09);
}

/** @param {number} dt */
export function stepXp(dt) {
  coins.stepCoins(dt, game, coinCaught);
  gems.stepGems(dt, game, gemCaught);
  showXp(run.xp / xpNeed());
  if (!marble.fall) gainLevel();
}

/** Up one level, if you have the XP for it. False if you don't. @param {() => void} [then] follows your choice */
function gainLevel(then) {
  if (!levelUp()) return false;
  refreshBoard();
  sfx('level', 0.6) || thump(700, 0.3, 0.4);
  if (!skillsLeft().length) say('Level ' + run.level);
  offerSkills(then);
  return true;
}

/** Every level you have the XP for, one choice after another, and then on: so none opens its cards in a race. @param {() => void} then */
export function gainLevels(then) {
  if (!gainLevel(() => gainLevels(then))) then();
}

/** @param {string} [kind] any, if you don't say */
export function bringPowerup(kind) {
  if (powerups.appear(marble, { isLow: run.hp < 4, kind })) sfx('appear', 0.4) || thump(520, 0.12, 0.2);
}

/** @param {string} kind */
export function takePowerup(kind) {
  const { glow } = powerups.POWERUPS[kind];
  const { x, y, z } = marble;
  const flying = bits();
  if (flying) {
    const colour = new THREE.Color(glow);
    flying.power = 1;
    flying.sparks(12, x, y, z, 0, 0, 0, colour);
    flying.flash(x, y + 0.4, z, 2, colour);
  }
  sfx('pickup', 0.6) || thump(620, 0.3, 0.3);
  powerups.start(kind);
  if (kind === 'heart') {
    heal();
    refreshBoard();
  }
  if (kind === 'blast') burst(marble, { radius: 9, kill: 9, damage: 4 + 0.5 * depth(), colour: '#ff7a1a' });
  attacks.clearNear(x, z, CLEARS);
}

export const powerupDoes = { bringOne: () => bringPowerup(), take: takePowerup };
