// The bars: your speed with the boost under it, the boss's health, and the time left of Rush and Freeze.
import { bossHint, bossName } from '../enemies/boss/traits.js';
import { shareLeft } from '../pickups/powerups.js';
import { clamp } from '../util.js';

const HOT = '#f0364f';
const COOL = '#5b8cff';

const $ = id => document.getElementById(id);
const fill = (el, share) => void (el.style.transform = `scaleX(${share})`);

function speedWord(hasBoost, isHot) {
  if (hasBoost) return 'Flick!';
  return isHot ? 'Smashing' : 'Roll faster';
}

/** `top`: full speed. `smash`: from here you smash, marked on the bar. `boost`: how full it is, 0 to 1. @param {{speed: number, top: number, smash: number, boost: number, hasBoost: boolean}} now */
export function drawSpeedBar({ speed, top, smash, boost, hasBoost }) {
  const isHot = speed >= smash;
  $('bar').classList.toggle('full', hasBoost);
  fill($('boost').firstChild, boost);
  fill($('fill'), clamp(speed / top, 0, 1));
  $('fill').style.background = isHot ? HOT : COOL;
  $('mark').style.left = clamp((smash / top) * 100, 0, 99) + '%';
  const word = speedWord(hasBoost, isHot);
  if ($('spd').textContent !== word) $('spd').textContent = word;
}

/** Shown once the boss has seen you. @param {import('../../types/enemies').Enemy | null} boss */
export function drawBossBar(boss) {
  $('boss').hidden = !boss?.seen;
  if (!boss) return;
  $('bossN').textContent = bossName(boss.b);
  $('bossW').textContent = bossHint(boss.b);
  fill($('bossH'), clamp(boss.hp / boss.mhp, 0, 1));
}

export function drawPowerupBars() {
  for (const kind of /** @type {const} */ (['rush', 'freeze'])) {
    /** @type {HTMLElement} */
    const bar = $('fx').querySelector('.' + kind);
    const left = shareLeft(kind);
    bar.hidden = !(left > 0);
    if (left > 0) fill(bar.firstChild, left);
  }
}
