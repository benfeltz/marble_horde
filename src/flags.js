// What the address, the build and your device ask for. It never changes while the page is open.

const asked = new URLSearchParams(location.search);

/** Tune panel, Recenter and spirit level. `?debug` in the address, or an app built with `npm run ios:debug`. */
export const DEBUG = asked.has('debug') || 'debug' in document.documentElement.dataset;
/** `?lesson` shows the first lesson every run, for trying it out. */
export const LESSON = asked.has('lesson');
/** `?duel` offers the duel without the debug tools, for trying it as a player would. */
export const DUEL = DEBUG || asked.has('duel');
/** `?art=off` plays without any pictures. */
export const HAS_ART = asked.get('art') !== 'off';
/** Less movement, as set on your device. */
export const CALM = matchMedia('(prefers-reduced-motion:reduce)').matches;
