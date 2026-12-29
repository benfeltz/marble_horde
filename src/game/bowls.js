// What a fire bowl means for the game: lit at speed, it flares up over whoever stands near, and lights its part of the room.
import { isRoomLit, strike } from '../bowls/bowls.js';
import { groundY, marble, speed } from '../marble/marble.js';
import { haptic } from '../native.js';
import * as coins from '../pickups/coins.js';
import { run } from '../run/run.js';
import * as fires from '../skills/fires.js';
import { sfx, thump } from '../sound/play.js';
import { tuning } from '../tuning.js';
import { burst } from './game.js';
import { bits, scenery } from './stage.js';

const FLARE = { radius: 6, kill: 4.5, damage: 3, colour: '#ff9d00' };
const [EMBERS, OUT, LAST] = [9, 2.7, 2.2]; // flames thrown on the floor round it: how many, metres out, seconds
const COINS = 8; // for a room with every bowl lit

export function stepBowls() {
  const bowl = strike(marble, { isFast: speed() >= tuning.smash, time: run.time });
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
  sfx('fire', 0.8, 0.8) || thump(140, 0.5, 0.35);
  haptic('MEDIUM');
  if (!isRoomLit(bowl.rm)) return;
  coins.spill({ x, y: y + 1, z }, COINS, 6);
  sfx('chest', 0.45, 1.25) || thump(560, 0.3, 0.3);
}
