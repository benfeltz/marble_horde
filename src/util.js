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
