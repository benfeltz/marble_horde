// What the address, the build and your device ask for. It never changes while the page is open.

import { firstFloor } from './run/first-floor.js';

const asked = new URLSearchParams(location.search);

/** Tune panel, Recenter and spirit level. `?debug` in the address, or an app built with `npm run ios:debug`. */
export const DEBUG = asked.has('debug') || 'debug' in document.documentElement.dataset;
/** `?debug&floor=7` starts a dungeon run there. 1 without the debug flag, or for anything that isn't a floor. */
export const FIRST_FLOOR = DEBUG ? firstFloor(asked.get('floor')) : 1;
/** `?debug&mine` makes every floor a mine, until they have their place in a run. */
export const ONLY_MINES = DEBUG && asked.has('mine');
/** `?lesson` shows the first lesson every run, for trying it out. */
export const LESSON = asked.has('lesson');
/** `?art=off` plays without any pictures. */
export const HAS_ART = asked.get('art') !== 'off';
/** Less movement, as set on your device. */
export const CALM = matchMedia('(prefers-reduced-motion:reduce)').matches;
