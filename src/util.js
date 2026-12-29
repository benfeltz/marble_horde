export const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
export const rnd = (a, b) => a + Math.random() * (b - a);

const locked = { set: () => false, deleteProperty: () => false, defineProperty: () => false }; // false makes writing an error
const views = new WeakMap();
/**
 * A live view that can be read but not written, always the same one for the same object. For things that change every frame, where a frozen copy would be stale.
 * @template {object} T
 * @param {T} o
 * @returns {Readonly<T>}
 */
export function readOnly(o) {
  let view = views.get(o);
  if (!view) views.set(o, (view = new Proxy(o, locked)));
  return view;
}

/** @type {WeakMap<object, any>} */
const deepViews = new WeakMap();
const lockedDeep = {
  ...locked,
  get(o, key) {
    const inside = Reflect.get(o, key);
    return inside && typeof inside === 'object' ? readOnlyDeep(inside) : inside;
  },
};

/** Like `readOnly`, and so is everything inside. For plain data. @template {object} T @param {T} o @returns {Readonly<T>} */
export function readOnlyDeep(o) {
  let view = deepViews.get(o);
  if (!view) {
    view = new Proxy(o, lockedDeep);
    deepViews.set(o, view).set(view, view); // a view of a view is itself, or they would pile up
  }
  return view;
}

/** Lends `Math.random` a seed while `fn` runs, then gives it back. The same seed always gives the same numbers. */
export function seeded(seed, fn) {
  const real = Math.random;
  let a = Math.imul(seed, 2654435761) >>> 0;
  Math.random = () => {
    a = (a + 1831565813) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  try {
    return fn();
  } finally {
    Math.random = real;
  }
}
