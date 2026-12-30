// What a fire bowl means for the game: lit at speed, it flares up over whoever stands near, and lights its part of the room.
// On a platform you have cleared a burning one blasts you up to the platform above, to fetch what you left there.
import { isRoomLit, launch, strike } from '../bowls/bowls.js';
import { throwUp } from '../bowls/flight.js';
import { groundY, marble, radiusNow, speed } from '../marble/marble.js';
import { haptic } from '../native.js';
import * as coins from '../pickups/coins.js';
import { keepSafe, run } from '../run/run.js';
import { shakeTo } from '../screen/shake.js';
import * as fires from '../skills/fires.js';
import { sfx, thump } from '../sound/play.js';
import { tuning } from '../tuning.js';
import { burst } from './game.js';
import { bits, scenery } from './stage.js';

const FLARE = { radius: 6, kill: 4.5, damage: 3, colour: '#ff9d00' };
const [EMBERS, OUT, LAST] = [9, 2.7, 2.2]; // flames thrown on the floor round it: how many, metres out, seconds
const LANDED = 0.5; // seconds you stay safe after a blast up
const COINS = 4; // for a room with every bowl lit

/** @param {import('../bowls/bowls.js').Bowl} bowl */
function blastUp({ x, z, above }) {
  const y = groundY(x, z);
  keepSafe(throwUp(marble, above, radiusNow()) + LANDED);
  bits()?.flash(x, y + 1, z, 5, FLARE.colour);
  bits()?.sparks(26, x, y + 0.8, z, 0, 0, 16);
  sfx('flare', 1, 0.75) || thump(110, 0.6, 0.5);
  shakeTo(0.4);
  haptic('HEAVY');
}

export function stepBowls() {
  const now = { isFast: speed() >= tuning.smash, time: run.time };
  const up = launch(marble, now);
  if (up) return blastUp(up);
  const bowl = strike(marble, now);
  if (!bowl) return;
  const { x, z } = bowl;
  const y = groundY(x, z);
  scenery.lightBowl(bowl);
  burst({ x, y, z }, FLARE);
  for (let i = 0; i < EMBERS; i++) {
    const a = (i / EMBERS) * Math.PI * 2;
    fires.light(x + Math.cos(a) * OUT, z + Math.sin(a) * OUT, LAST);
  }
  bits()?.sparks(14, x, y + 0.8, z, 0, 0, 9);
  sfx('flare', 0.8) || thump(140, 0.5, 0.35);
  haptic('MEDIUM');
  if (!isRoomLit(bowl.rm)) return;
  coins.spill({ x, y: y + 1, z }, COINS, 6);
  sfx('alllit', 0.6) || thump(560, 0.3, 0.3);
}
