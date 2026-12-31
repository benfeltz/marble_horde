// What you hear and see when enemies do something or are hit. Looks and sound only; when it happens is up to them (`game.effect`).
import { sfx, thump } from '../sound/play.js';
import { rnd } from '../util.js';

/** @param {import('../../types/looks').Looks} looks */
export function enemyFeel({ shake, shakeTo, shakeAtLeast }) {
  const blocked = () => sfx('wall', 0.6, 1.5) || thump(1300, 0.2, 0.07);
  return {
    /* getting ready */
    bellow: () => sfx('bellow', 0.5) || thump(110, 0.35, 0.5),
    wheel: () => sfx('wheelroll', 0.45) || thump(240, 0.25, 0.2),
    chainWarn: () => sfx('chaintight', 0.3, 1.25) || thump(420, 0.2, 0.2),
    leap: () => sfx('spit', 0.3, 1.5) || thump(500, 0.12, 0.12),
    dig: () => sfx('pound', 0.25, 1.7) || thump(70, 0.4, 0.12),
    raise: () => sfx('bones', 0.5, 0.6) || thump(300, 0.6, 0.25),
    call: () => sfx('roar', 0.4, 1.5) || thump(740, 0.3, 0.5),
    run: () => sfx('roar', 0.5, 1.25) || thump(120, 0.4, 0.3),
    /* attacking; a random pitch here is a draw from the run's own random numbers */
    lob: () => sfx('spit', 0.7, 0.7) || thump(150, 0.4, 0.3),
    spit: () => sfx('spit', 0.4, rnd(0.92, 1.08)) || thump(180, 0.12, 0.2),
    bolts: () => sfx('shots', 0.35) || thump(420, 0.12, 0.1),
    gong() {
      shakeAtLeast(0.5);
      sfx('gong', 0.8) || thump(196, 0.6, 1.2);
    },
    whirl: () => sfx('whirl', 0.7) || thump(90, 0.4, 0.6),
    hook: () => sfx('hookthrow', 0.55) || thump(620, 0.2, 0.12),
    hooked: () => sfx('hookgrab', 0.6) || thump(300, 0.3, 0.2),
    caught() {
      shakeAtLeast(0.35);
      sfx('chaintight', 0.75) || thump(140, 0.4, 0.25);
    },
    chainSnap() {
      shakeAtLeast(0.5);
      sfx('snap', 0.8) || thump(500, 0.4, 0.2);
    },
    /* smashed, and off it rolls */
    rollsOff: () => sfx('wheelroll', 0.6, 1.2) || thump(160, 0.4, 0.4),
    bursts: () => sfx('leechpop', 0.7) || thump(180, 0.4, 0.2),
    /* running into things */
    crash() {
      shakeTo(0.7);
      sfx('pound', 0.7) || thump(60, 0.6, 0.3);
    },
    bounce() {
      shakeAtLeast(0.35);
      sfx('wall', 0.8, 0.6) || thump(80, 0.4, 0.2);
    },
    dazed() {
      shake(0.25, 0.6);
      sfx('wall', 0.6, 0.7) || thump(70, 0.4, 0.2);
    },
    /* you hit one, and it held */
    held: () => shake(0.12, 0.6),
    hit: () => sfx('hit', 0.25, 0.75) || thump(220, 0.16, 0.07),
    sore: () => sfx('bosshurt', 0.75) || thump(150, 0.4, 0.16), // a boss, where it hurts
    armor: () => sfx('wall', 0.4, 1.7) || thump(1300, 0.16, 0.07),
    blocked,
    broken() {
      blocked();
      sfx('guard', 0.8) || thump(700, 0.3, 0.2);
    },
  };
}
