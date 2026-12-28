// What you hear, see and feel when your abilities and skills act (`game.effect`). Looks and sound only.
import { sfx, thump } from '../sound/play.js';

/** @param {import('../enemies/feel.js').View} view */
export function abilityFeel({ shakeTo, say }) {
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
      say('Shield down!');
    },
    recharged: () => thump(660, 0.12, 0.12),
    /** Ring of fire: you closed the loop. */
    loop() {
      say('Ring of fire!');
      shakeTo(0.6);
    },
  };
}
