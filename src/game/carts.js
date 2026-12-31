// What minecarts mean for the game: you ram them, they bowl over enemies.
import * as roster from '../enemies/roster.js';
import { groundY, marble, radiusNow } from '../marble/marble.js';
import { haptic } from '../native.js';
import { stepCarts } from '../rails/carts.js';
import { run } from '../run/run.js';
import { shake } from '../screen/shake.js';
import { sfx, thump } from '../sound/play.js';
import { tuning } from '../tuning.js';
import { hit } from './game.js';
import { bits } from './stage.js';

const DAMAGE = 3;
const DUST = '#b9a58c';

/** @type {import('../rails/carts.js').Around} */
const around = {
  marble,
  get radius() {
    return radiusNow();
  },
  get topSpeed() {
    return tuning.top;
  },
  enemies: roster.all,
  groundY,
  bowl: (e, push) => void hit(e, DAMAGE, push, 1),
  ram({ x, z }, v) {
    sfx('cart', Math.min(0.8, 0.3 + v * 0.03)) || thump(90, 0.5, 0.3);
    bits()?.sparks(10, x, groundY(x, z) + 1, z, 0, 0, 8);
    haptic('HEAVY');
    shake(0.25, 0.6);
  },
  toss({ x, z }, v) {
    sfx('cart', Math.min(0.9, 0.4 + v * 0.03), 0.8) || thump(70, 0.5, 0.3);
    bits()?.sparks(12, x, groundY(x, z) + 1, z, 0, 0, 9);
    bits()?.dust(8, marble.x, marble.y - 0.3, marble.z, 4, 1, DUST, 0.8);
    haptic('HEAVY');
    shake(0.35, 0.6);
  },
  stopped: (_, v) => void (v > 3 && (sfx('cart', Math.min(0.4, v * 0.03), 1.2) || thump(110, 0.3, 0.2))),
};

/** @param {number} dt */
export const stepMinecarts = dt => stepCarts(dt, run.time, around);
