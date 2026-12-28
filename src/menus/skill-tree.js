// The skill tree: where points from your runs unlock skills. After a run it is also the page that says how it went.
import { buy, canAfford, canBuy, inBranch, isOwned } from '../skills/levels.js';
import { BR, UP } from '../skills/table.js';
import { skillIcon } from './icons.js';

/** @typedef {{own: string[], pts: number}} Save */
/** How a run went. `reached`: 'Floor 4'. `hat`: the class hat you earned, or ''. @typedef {{reached: string, points: number, gold: number, hat: string}} Run */
/** `closed`: back to where you came from. @typedef {{store: () => void, bought: () => void, play: () => void, closed: () => void}} Doing */

/** @param {string} id @returns {any} */
const $ = id => document.getElementById(id);
const HOLD = 500; // milliseconds in which taps left over from the run do nothing

const badge = (label, colour, sign) =>
  `<i class="bdg"><svg viewBox="0 0 24 24" role="img" aria-label="${label}"><circle cx="12" cy="12" r="11" fill="${colour}" stroke="#14102f" stroke-width="2"/>${sign}</svg></i>`;
const TICK = badge(
  'yours',
  '#17a35f',
  '<path d="M7 12.500l3.500 3.500L17 9" fill="none" stroke="#fff" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/>',
);
const LOCK = badge(
  'locked',
  '#3a3168',
  '<path d="M9 11V9a3 3 0 0 1 6 0v2" fill="none" stroke="#d9d4ee" stroke-width="2"/><rect x="7" y="11" width="10" height="7" rx="1.500" fill="#d9d4ee"/>',
);

/* ---------- What it says ---------- */

/** @param {Run} run */
export function runSummary({ points, gold, hat }) {
  const earned = `+${points} point${points === 1 ? '' : 's'}${gold ? `   +${gold.toLocaleString()} gold` : ''}`;
  return hat ? `${earned}\n${hat} hat is yours!` : earned;
}

/** The first one you can pay for, else the first you could save up for. @param {Save} save */
export function firstChoice(save) {
  const all = Object.keys(UP);
  return all.find(k => canAfford(save, k)) || all.find(k => canBuy(save, k)) || 'heavy';
}

/** What the button under a skill says. @param {Save} save @param {string} k */
export function priceTag(save, k) {
  if (!canBuy(save, k)) return 'Unlock a skill before it first';
  return `${canAfford(save, k) ? 'Unlock for' : 'Costs'} ${UP[k].cost} points`;
}

/* ---------- The page ---------- */

/** @type {Save} */
let save;
/** @type {Doing} */
let doing;
let selected = 'tough';
let justBought = '';

/** The button on the opening page says when there is something to spend on. */
export function showPoints() {
  const canSpend = Object.keys(UP).some(k => canAfford(save, k));
  $('treeA').textContent = canSpend ? `Skill tree: ${save.pts} to spend` : 'Skill tree';
}

function skillButton(k) {
  const owned = isOwned(save, k);
  const open = canBuy(save, k);
  const look = (owned ? 'own' : open ? 'buy' : 'no') + (canAfford(save, k) ? ' can' : '');
  const mark = owned ? TICK : open ? '' : LOCK;
  return `<button data-k="${k}" class="${look}" aria-pressed="${k === selected}">${skillIcon(k, !owned)}${mark}<span>${UP[k].name}</span></button>`;
}

function drawBranches() {
  $('branches').innerHTML = Object.entries(BR)
    .map(([b, [name, colour]]) => {
      const skills = inBranch(b).map(skillButton).join('');
      return `<div class="br"><h3 style="background:${colour}">${name}</h3><div>${skills}</div></div>`;
    })
    .join('');
  for (const e of $('branches').querySelectorAll('button')) {
    e.onclick = () => {
      selected = e.dataset.k;
      draw();
    };
  }
}

function drawSelected() {
  const { name, say, max } = UP[selected];
  const owned = isOwned(save, selected);
  $('selT').textContent = name;
  $('selS').textContent = say[0] + (max > 1 ? ` Up to level ${max}.` : '');
  $('buy').hidden = owned;
  $('buy').disabled = !canAfford(save, selected);
  $('buy').textContent = priceTag(save, selected);
  $('selO').hidden = !owned;
  $('selO').textContent = justBought === selected ? 'Unlocked! Now in your runs' : 'In your runs';
}

function draw() {
  $('pts').textContent = `${save.pts} to spend`;
  drawBranches();
  drawSelected();
  showPoints();
}

/** `run`: the one that just ended, if you come from there: then its result is the headline, and the next run starts from here. @param {Run} [run] */
export function openTree(run) {
  justBought = '';
  selected = firstChoice(save);
  $('treeT').textContent = run ? run.reached : 'Skill tree';
  $('treeSay').classList.toggle('won', !!run);
  $('treeSay').textContent = run ? runSummary(run) : 'Unlocked skills can turn up when you level up.';
  $('treeGo').hidden = !run;
  $('treeX').textContent = run ? 'Menu' : 'Done';
  $('tree').hidden = false;
  $('branches').scrollTop = 0;
  draw();
  if (!run) return;
  $('tree').classList.add('wait');
  setTimeout(() => $('tree').classList.remove('wait'), HOLD);
}

export function closeTree() {
  $('tree').hidden = true;
}

/** Once, at the start. @param {Save} yours @param {Doing} game */
export function connectTree(yours, game) {
  save = yours;
  doing = game;
  $('buy').onclick = () => {
    if (!buy(save, selected)) return;
    justBought = selected;
    doing.store();
    doing.bought();
    draw();
  };
  $('treeA').onclick = () => openTree();
  $('treeGo').onclick = () => {
    closeTree();
    doing.play();
  };
  $('treeX').onclick = () => {
    closeTree();
    doing.closed();
  };
}
