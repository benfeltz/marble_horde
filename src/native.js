// The few things a native build does better. In a browser every call quietly does nothing.
const cap = () => globalThis.Capacitor?.isNativePlatform?.() ? globalThis.Capacitor.Plugins : null;
let last = 0;
/** A thump you can feel: 'LIGHT', 'MEDIUM' or 'HEAVY'. Light ones are rate-limited, so a big crowd doesn't buzz. */
export function haptic(style = 'LIGHT') {
  const now = performance.now(); if (style === 'LIGHT' && now - last < 45) return; last = now;
  const h = cap()?.Haptics; if (h) h.impact({ style }).catch(() => {}); else if (navigator.vibrate) navigator.vibrate(style === 'HEAVY' ? 40 : 12);
}
/** iOS may clear a web view's localStorage when space is low, so saves are mirrored to native preferences. */
export function mirrorSave(key, value) { cap()?.Preferences?.set({ key, value }).catch(() => {}); }
export async function restoreSave(key) { try { return (await cap()?.Preferences?.get({ key }))?.value ?? null; } catch { return null; } }
/** Forgets the mirrored copy too, or the next start would bring the save back. */
export async function dropSave(key) { try { await cap()?.Preferences?.remove({ key }); } catch { /* nothing to forget */ } }
