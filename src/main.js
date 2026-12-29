// Starts the game: connects its parts to each other and to the page, then steps and draws it every frame.
import { stepCrowd } from './enemies/crowd.js';
import { DEBUG } from './flags.js';
import * as steering from './input/steering.js';
import { bossDown, meetBoss, slam } from './game/bosses.js';
import { draw } from './game/draw.js';
import { roomEmpty } from './game/floors.js';
import { connectGame, game } from './game/game.js';
import { loadMusic } from './game/loading.js';
import { connectMenus } from './game/menus.js';
import { refreshBoard } from './game/report.js';
import { boost, useAbility } from './game/rolling.js';
import { hits } from './game/smashing.js';
import { assets, canvas } from './game/stage.js';
import { step } from './game/step.js';
import { setTitle } from './game/title.js';
import { passTime, run } from './run/run.js';
import { connectSound } from './sound/play.js';
import { hook } from './test-hook.js';
import { connectTuning, tuning } from './tuning.js';

const LONGEST = 0.033; // seconds in one step: after a hitch the game slows down instead of jumping
const SLOW_MOTION = 0.25; // when you've just lost

let last = 0; // milliseconds
let fps = 60;

/** @param {number} dt seconds */
function advance(dt) {
  if (run.on && !run.dead) return step(dt);
  passTime(run.dead ? dt * SLOW_MOTION : dt);
  if (run.dead) stepCrowd(dt * SLOW_MOTION, game);
}

/** @param {number} now milliseconds */
function frame(now) {
  const dt = Math.min(LONGEST, (now - last) / 1000 || 0);
  if (now > last) fps += (1000 / (now - last) - fps) * 0.03;
  last = now;
  if (!window.__manual) {
    advance(dt);
    draw(fps);
  }
  requestAnimationFrame(frame);
}

connectTuning(DEBUG);
connectSound(assets);
connectGame({ ...hits, meetBoss, slam, bossDown, roomEmpty });
steering.connectSteering(canvas, {
  settings: tuning,
  isPlaying: () => run.on,
  tapped: () => void useAbility(),
  flicked: (x, y) => void boost(x, y),
});
setTitle();
window.proto = hook;
connectMenus();
refreshBoard();
loadMusic();
requestAnimationFrame(frame);
