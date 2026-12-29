// What you hear, see and feel on the downhill track (`game.effect`). Looks and sound only.
import { haptic } from '../native.js';
import { sfx, thump } from '../sound/play.js';

/** @param {import('../../types/looks').Looks} looks */
export const trackFeel = ({ shakeAtLeast }) => ({
  pad() {
    shakeAtLeast(0.25);
    haptic('MEDIUM');
    sfx('arrow', 0.6, 0.7) || thump(420, 0.3, 0.25);
  },
});
