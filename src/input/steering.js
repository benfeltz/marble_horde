// Where you push, whatever you push with: keys first, then a drag, then the tilt. They all work in the same run.
import { readOnly } from '../util.js';
import * as finger from './finger.js';
import * as tilt from './tilt.js';

/** Right and up on screen, -1 to 1. @typedef {{readonly sx: number, readonly sy: number}} Stick */
/** `smooth`, `ease`: ms it takes to follow the tilt, and a drag. For the others see tilt.js and finger.js. @typedef {{dead: number, full: number, smooth: number, ease: number, reach: number, curve: number, flick: number}} Settings */

const KEYS = {
  ArrowUp: 'u', KeyW: 'u', ArrowDown: 'd', KeyS: 'd', ArrowLeft: 'l', KeyA: 'l', ArrowRight: 'r', KeyD: 'r',
}; // prettier-ignore

/** `sx`, `sy`: the push. `tx`, `ty`: what the tilt asks for. `rx`, `ry`: the tilt in degrees. `tilt`: there is a sensor. */
const input = {
  sx: 0, sy: 0, tx: 0, ty: 0, rx: 0, ry: 0, tilt: false, keys: {},
  get touch() { return finger.held(); },
}; // prettier-ignore
/** @type {Settings} */
let settings;

/** The push, always up to date. @type {Stick} */
export const stick = readOnly(input);

export const isTilting = () => !!input.tilt;
/** @param {boolean} isOn */
export function setTilting(isOn) {
  input.tilt = isOn;
}

/** A drag or a key has taken over from the tilt, or there is none. */
export function isByHand() {
  const { u, d, l, r } = input.keys;
  return !!(input.touch?.on || u || d || l || r || !input.tilt);
}

/** Where you want to go right now: the stick follows a tilt with a little delay. */
export const wanted = () => (isByHand() ? { x: input.sx, y: input.sy } : { x: input.tx, y: input.ty });

/** The lean as it is, without the dead zone: 1 is full power. */
export function lean() {
  if (isByHand()) return { x: input.sx, y: input.sy };
  return { x: input.rx / settings.full, y: input.ry / settings.full };
}

/** The sensor said something. @param {{beta: number, gamma: number}} e */
export function tilted(e) {
  const { side, away } = tilt.leanFrom(e);
  const push = tilt.pushOf({ side, away }, settings);
  Object.assign(input, { rx: side, ry: away, tx: push.x, ty: push.y });
}

function wish() {
  const { u = 0, d = 0, l = 0, r = 0 } = input.keys;
  const [x, y] = [r - l, u - d];
  const far = Math.hypot(x, y);
  if (far) return { x: x / far, y: y / far, delay: 0 };
  if (input.touch?.on) return { x: input.touch.dx, y: input.touch.dy, delay: settings.ease };
  if (input.tilt) return { x: input.tx, y: input.ty, delay: settings.smooth };
  return { x: 0, y: 0, delay: 0 };
}

/** @param {number} dt seconds */
export function stepSteering(dt) {
  const { x, y, delay } = wish();
  const part = delay ? 1 - Math.exp((-dt * 1000) / delay) : 1;
  input.sx += (x - input.sx) * part;
  input.sy += (y - input.sy) * part;
}

/** Let go of everything. */
export function letGo() {
  finger.drop();
  input.keys = {};
}

function connectKeys(flicked, isPlaying) {
  addEventListener('keydown', e => {
    if (e.key !== 'Shift' || e.repeat || !isPlaying()) return;
    const far = Math.hypot(input.sx, input.sy);
    if (far > 0.1) flicked(input.sx / far, input.sy / far);
  });
  addEventListener('keydown', e => {
    if (!KEYS[e.code] || /** @type {HTMLElement} */ (e.target).tagName === 'INPUT') return;
    input.keys[KEYS[e.code]] = 1;
    e.preventDefault();
  });
  addEventListener('keyup', e => {
    if (KEYS[e.code]) input.keys[KEYS[e.code]] = 0;
  });
  addEventListener('blur', () => {
    input.keys = {};
  });
}

/** You hold the phone differently after turning, folding or unfolding it. */
function connectTurning() {
  let wide = innerWidth;
  const again = () => setTimeout(tilt.recenter, 500);
  addEventListener('orientationchange', again);
  addEventListener('resize', () => {
    if (Math.abs(innerWidth - wide) <= 40) return;
    wide = innerWidth;
    again();
  });
}

/**
 * Once, at the start. `settings` may change while you play. `tapped`: fire. `flicked(x, y)`: a flick or Shift, right and up, length 1.
 * @param {HTMLElement} canvas @param {{settings: Settings, isPlaying: () => boolean, tapped: () => void, flicked: (x: number, y: number) => void}} doing
 */
export function connectSteering(canvas, doing) {
  settings = doing.settings;
  connectTurning();
  finger.connectFinger(canvas, doing);
  connectKeys(doing.flicked, doing.isPlaying);
}

export const forTests = { input };
