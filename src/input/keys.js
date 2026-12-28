// The keyboard, for playing on a computer: arrows or WASD steer, Shift boosts. Space fires, but that is not steering, so it isn't here.

/** Up, down, left, right. @typedef {'u' | 'd' | 'l' | 'r'} Way */
/** @type {Record<string, Way>} */
const KEYS = {
  ArrowUp: 'u', KeyW: 'u', ArrowDown: 'd', KeyS: 'd', ArrowLeft: 'l', KeyA: 'l', ArrowRight: 'r', KeyD: 'r',
}; // prettier-ignore

/** Those held down now: 1 while they are. @type {Partial<Record<Way, number>>} */
let held = {};

export const isAnyHeld = () => Object.values(held).some(Boolean);

/** Right and up, length 1; or null when nothing is held or it cancels out. */
export function pushOfKeys() {
  const { u = 0, d = 0, l = 0, r = 0 } = held;
  const [x, y] = [r - l, u - d];
  const far = Math.hypot(x, y);
  return far ? { x: x / far, y: y / far } : null;
}

export function letGoOfKeys() {
  held = {};
}

/** @param {{shifted: () => void}} doing */
export function connectKeys({ shifted }) {
  addEventListener('keydown', e => {
    if (e.key === 'Shift' && !e.repeat) shifted();
    const way = KEYS[e.code];
    if (!way || /** @type {HTMLElement} */ (e.target).tagName === 'INPUT') return;
    held[way] = 1;
    e.preventDefault();
  });
  addEventListener('keyup', e => {
    if (KEYS[e.code]) held[KEYS[e.code]] = 0;
  });
  addEventListener('blur', letGoOfKeys);
}

export const forTests = {
  get held() {
    return held;
  },
  set held(keys) {
    held = keys;
  },
};
