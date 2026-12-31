// Loads the pictures behind the loading bar. The game works without them, and puts them on when they arrive.
import { CLS } from '../classes/table.js';
import { HAS_ART } from '../flags.js';
import { START_RADIUS } from '../marble/marble.js';
import * as opening from '../menus/opening.js';
import { drawPortraits } from '../menus/portraits.js';
import { save } from '../save.js';
import { readySound } from '../sound/play.js';
import { assets, ball, closet, dressAll, wearing } from './stage.js';

const PATIENCE = 6000; // milliseconds: never hold the game hostage to a slow download

export const paintBall = () => ball.paint((CLS[save.cls] ?? CLS.archer).col);

/** Class portraits, drawn from the real marble and hats. The icons stay if this fails. */
function portraits() {
  const paint = colour => ball.paint(colour);
  try {
    drawPortraits({ closet, skin: ball.skin, radius: START_RADIUS, paint, show: opening.showPortrait });
  } catch (e) {}
  paintBall();
}

/** @param {number} share */
function showProgress(share) {
  const bar = document.getElementById('load');
  if (bar) bar.style.transform = `scaleX(${share})`;
}

async function loadArt() {
  await null; // the rest of the game is set up first
  if (HAS_ART) {
    await assets.init();
    await assets.preload(assets.group('core'), showProgress);
    await closet.open();
    await closet.load([...Object.keys(CLS), ...wearing()]);
  }
  closet.opened = true;
  assets.ready = true; // from here on the scenery asks for what a level still misses
  dressAll();
  portraits();
  document.getElementById('loading').hidden = true;
}

export const artReady = loadArt();

/** Null if there is nothing to wait for. */
export const artOrTimeout = () =>
  assets.ready ? null : Promise.race([artReady, new Promise(done => setTimeout(done, PATIENCE))]);

/** After the art, so music never holds up the game. */
export async function loadMusic() {
  await artReady;
  readySound();
  await assets.load('music.menu');
  await assets.preload(['music.dungeon', 'music.dungeon2']);
}
