// The rival's name, its hearts and what it can do, at the top right, across from yours. It borrows the box of a boss's health bar.
import { CLS } from '../classes/table.js';
import { UP } from '../skills/table.js';

const $ = id => document.getElementById(id);
let shown = '';

/** @param {{who: Readonly<import('../../types/duel').Character>, hearts: number, most: number}} rival */
export function drawRivalBar({ who, hearts, most }) {
  $('boss').hidden = false;
  $('boss').classList.add('rival');
  const now = [who.name, hearts, most].join();
  if (now === shown && !$('bossL').hidden) return;
  shown = now;
  $('bossN').textContent = who.name;
  $('bossH').parentElement.hidden = true;
  $('bossL').hidden = false;
  $('bossL').innerHTML = Array.from({ length: most }, (_, i) => `<i class="${i < hearts ? '' : 'off'}"></i>`).join('');
  $('bossW').textContent = `${CLS[who.cls].name}: ${who.skills.map(id => UP[id].name).join(', ')}`;
}

/** Back to a boss's bar. */
export function hideRivalBar() {
  if ($('bossL').hidden) return;
  $('bossL').hidden = true;
  $('boss').classList.remove('rival');
  $('bossH').parentElement.hidden = false;
}
