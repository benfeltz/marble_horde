// Tells the board and the menus what you have now.
import * as den from '../den/visit.js';
import * as daily from '../downhill/daily.js';
import * as race from '../downhill/race.js';
import { describe } from '../duel/character.js';
import { DEBUG } from '../flags.js';
import * as opening from '../menus/opening.js';
import { run } from '../run/run.js';
import { save } from '../save.js';
import { showBoard } from '../screen/board.js';
import { canSpend } from '../skills/levels.js';
import { championNow } from './you.js';

export function refreshBoard() {
  const raced = race.isRacing() ? race.smashedOf(run.ko) : null;
  const champion = championNow();
  const place = {
    hasFloors: run.mode === 'dungeon',
    floor: run.floor,
    level: run.level,
    champion: champion ? { name: champion.name, does: describe(champion) } : undefined,
    wave: run.wave,
    medal: race.nextMedal(run.ko) ?? undefined,
    race: race.isTimed() ? { time: race.timeNow() } : undefined,
    arenaWave: den.isInside() ? den.waveNow() : undefined,
  };
  const smashed = raced ? `${raced.smashed} of ${raced.count}` : run.ko;
  showBoard(place, { hp: run.hp, max: run.max, smashed });
}

export const showPoints = () => opening.showPoints(save.pts, canSpend(save));
export const showPurse = () => opening.showGold(save.gold, DEBUG);
export const showMode = () => opening.showMode(run.mode, run.mode === 'daily' ? daily.bookOf(save).best[save.cls] : 0);
