// What you hear and see when your abilities and skills act (`game.effect`). Looks and sound only.
import { sfx, thump } from '../sound/play.js';

/** @param {import('../../types/looks').Looks} looks */
export function abilityFeel({ shakeTo }) {
  function shield() {
    shakeTo(0.4);
    sfx('wall', 0.8, 0.8) || thump(1000, 0.3, 0.12);
  }
  return {
    arrow: () => sfx('arrow', 0.6) || thump(900, 0.2, 0.12),
    fireball: () => sfx('fire', 0.6) || thump(260, 0.3, 0.4),
    boom: () => sfx('boom', 0.8) || thump(70, 0.6, 0.4),
    knockback: () => sfx('pound', 0.9) || thump(80, 0.6, 0.35),
    shieldUp: () => sfx('shield', 0.6) || thump(380, 0.3, 0.4),
    shield,
    shieldDown() {
      shield();
      sfx('shield', 0.7, 0.55) || thump(260, 0.3, 0.4); // as it came up, but falling
    },
    recharged: () => sfx('recharged', 0.35) || thump(660, 0.12, 0.12),
    /** Ring of fire: you closed the loop. */
    loop() {
      sfx('ringoffire', 0.8) || thump(200, 0.4, 0.5);
      shakeTo(0.6);
    },
  };
}
