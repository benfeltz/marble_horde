// The finger on the screen. A quick tap fires; once it has moved DRAG pixels it steers until it lifts; still moving fast as it lifts, it was a flick. A second finger fires at once.
// Taps are timed by the finger (`timeStamp`), not by when we get to them, so a stutter can't turn a tap into a hold.
import { clamp, readOnly } from '../util.js';

/** Where it was: ms, and pixels across and down. @typedef {[number, number, number]} Dot */
/** `x`, `y`: where it came down. `dx`, `dy`: the push, right and up, -1 to 1. `on`: it steers. `way`: where it has been lately.
 * @typedef {{id: number, x: number, y: number, dx: number, dy: number, t: number, on: boolean, way: Dot[]}} Touch */
/** `reach`: pixels for a full push. `curve`: how soft the middle is. `flick`: pixels a second that make a flick. @typedef {{reach: number, curve: number, flick: number}} Settings */

const DRAG = 12; // pixels
const TAP = 300; // ms
const LOOK_BACK = 90; // ms before it lifts that count for a flick; how fast one must be is `flick` in the settings
const LEAST_FLICK = 24; // pixels

const $ = id => document.getElementById(id);
/** @type {Touch | null} */
let touch = null;

/** @param {{timeStamp: number, clientX: number, clientY: number}} e @returns {Dot} */
const dotOf = e => [e.timeStamp, e.clientX, e.clientY];

/** A finger travels far more easily than a phone leans, so a drag is gentler: nothing at DRAG pixels, everything at `reach`, and `curve` keeps the middle slow. @param {number} far pixels @param {Settings} settings */
export const powerOf = (far, { reach, curve }) => clamp((far - DRAG) / (reach - DRAG), 0, 1) ** curve;

/**
 * Which way it was flicked, right and up, length 1; or null. A steering drag ends at rest or slowly, however quickly it began, so the two don't get mixed up:
 * this takes the fastest stretch that ends with the finger lifting.
 * @param {Dot[]} way @param {Dot} lift @param {number} fast pixels a second
 */
export function flickOf(way, [t, x, y], fast) {
  const from = t - LOOK_BACK;
  const older = way.filter(dot => dot[0] <= from);
  const before = older[older.length - 1] ?? way[0];
  let best = null;
  for (const [when, wasX, wasY] of [before, ...way.filter(dot => dot[0] > from)]) {
    const [dx, dy] = [x - wasX, y - wasY];
    const far = Math.hypot(dx, dy);
    const speed = (far / Math.max(25, t - Math.max(from, when))) * 1000;
    if (far <= LEAST_FLICK || speed < fast) continue;
    fast = speed;
    best = { x: dx / far, y: -dy / far };
  }
  return best;
}

/** The ring that shows how far you push. @param {Touch} at @param {number} reach pixels @param {boolean} isShown */
function showRing({ x, y }, reach, isShown) {
  const ring = $('knob');
  Object.assign(ring.style, { left: x + 'px', top: y + 'px', width: 2 * reach + 'px', height: 2 * reach + 'px', margin: -reach + 'px' }); // prettier-ignore
  ring.hidden = !isShown;
}

/** @param {PointerEvent} e @param {Settings} settings @param {() => boolean} isPlaying */
function move(e, settings, isPlaying) {
  touch.way.push(dotOf(e));
  if (touch.way.length > 40) touch.way.shift();
  const [x, y] = [e.clientX - touch.x, e.clientY - touch.y];
  const far = Math.hypot(x, y);
  if (!touch.on) {
    if (far < DRAG) return;
    touch.on = true;
    showRing(touch, settings.reach, isPlaying());
  }
  const power = powerOf(far, settings);
  touch.dx = far ? (x / far) * power : 0;
  touch.dy = far ? (-y / far) * power : 0;
  const inside = far > settings.reach ? settings.reach / far : 1;
  /** @type {HTMLElement} */ ($('knob').firstChild).style.transform = `translate(${x * inside}px,${y * inside}px)`;
}

/** The finger that steers, if any. */
export const held = () => touch && readOnly(touch);

/** Forget it: it steers no more, and lifting it does nothing. */
export function drop() {
  touch = null;
  $('knob').hidden = true;
}

/** @param {HTMLElement} canvas @param {{settings: Settings, isPlaying: () => boolean, tapped: () => void, flicked: (x: number, y: number) => void}} doing */
export function connectFinger(canvas, { settings, isPlaying, tapped, flicked }) {
  canvas.addEventListener('pointerdown', e => {
    if (touch) return tapped();
    touch = { id: e.pointerId, x: e.clientX, y: e.clientY, dx: 0, dy: 0, t: e.timeStamp, on: false, way: [dotOf(e)] };
    try {
      canvas.setPointerCapture(e.pointerId);
    } catch {
      // it has lifted already
    }
  });
  const isMine = e => touch?.id === e.pointerId;
  canvas.addEventListener('pointermove', e => isMine(e) && move(e, settings, isPlaying));
  canvas.addEventListener('pointercancel', e => isMine(e) && drop());
  canvas.addEventListener('pointerup', e => {
    if (!isMine(e)) return;
    const { on, t, way } = touch;
    drop();
    if (!on) return void (e.timeStamp - t < TAP && tapped());
    const flick = flickOf(way, dotOf(e), settings.flick);
    if (flick) flicked(flick.x, flick.y);
  });
}
