// What the page, the address and your device ask for. It never changes while the page is open. What you want to try out is set in Tune (src/tuning.js), not here.
import { IS_NEXT } from './edition.js';

/** Tune panel, Recenter, spirit level, test rooms and the unfinished biomes. Always in the experimental edition, else `?debug` in the address or an app built with `npm run ios:debug`. */
export const DEBUG = IS_NEXT || new URLSearchParams(location.search).has('debug') || 'debug' in document.documentElement.dataset; // prettier-ignore
/** A run has an end. Not for players yet, and the experimental edition, which anyone can open, would give it away: there it takes `?ending` in the address. */
export const HAS_ENDING = IS_NEXT ? new URLSearchParams(location.search).has('ending') : DEBUG;
/** Tests set `window.__noArt` before the page loads to play without any pictures. */
export const HAS_ART = !window.__noArt;
/** Less movement, as set on your device. */
export const CALM = matchMedia('(prefers-reduced-motion:reduce)').matches;
