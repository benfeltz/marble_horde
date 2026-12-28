// The spirit level, a tuning tool: the dot shows the raw tilt, rolling the way the marble is pushed. Edge: full power. Inner ring: dead zone.
import { isTilting, isByHand, lean } from './steering.js';

const REACH = 33; // pixels from the middle to the edge
const $ = id => document.getElementById(id);

/** @param {{dead: number, full: number}} settings degrees */
export function drawSpiritLevel({ dead, full }) {
  const { x, y } = lean();
  const far = Math.hypot(x, y);
  const inside = far > 1 ? 1 / far : 1;
  const nothing = isByHand() ? 0.02 : dead / full;
  $('dot').style.transform = `translate(${(x * inside * REACH).toFixed(1)}px,${(-y * inside * REACH).toFixed(1)}px)`;
  $('dot').className = far >= 0.99 ? 'full' : far <= nothing ? 'idle' : '';
  const ring = $('flat');
  ring.hidden = !isTilting();
  ring.style.width = ring.style.height = 28 + (2 * REACH * dead) / full + 'px';
}
