// The page after you win a run: your marble to spin, its name and title, and what you did.
import { CLS } from '../classes/table.js';
import { HEART } from '../duel/heart.js';
import { relicIcon, skillIcon } from '../menus/icons.js';
import { RELIC } from '../pickups/relics.js';
import { UP } from '../skills/table.js';
import { LONGEST, rename, winnerNow } from './winner.js';

/** @typedef {import('../save.js').Win} Win */

const FROM = { far: 5.2, aim: 0.16 };
const BACK = { far: 6.3, aim: 0.3 }; // with a cape or a banner
const HOLD = 700; // milliseconds in which taps left over from the run do nothing

/** @param {string} id @returns {any} */
const $ = id => document.getElementById(id);
/** @type {import('../wardrobe/marble-stage.js').MarbleStage} */
let stage;
/** @type {() => void} */
let next;

const clock = seconds => `${Math.floor(seconds / 60)}:${String(Math.floor(seconds % 60)).padStart(2, '0')}`;

/** @param {Win} win @returns {[string, string][]} */
export const factsOf = win => [
  ['Time', clock(win.seconds)],
  ['Smashed', win.ko.toLocaleString()],
  ['Best combo', win.best.toLocaleString()],
  ['Hearts lost', win.lost.toLocaleString()],
  ['Level', String(win.level)],
  ['Gold', win.gold.toLocaleString()],
];

/** Pictures only, there can be many; the name is read out. @param {Win} win */
const foundIn = ({ skills, relics }) =>
  [
    ...relics.map(id => ({ name: RELIC[id].name, picture: relicIcon(id), level: 1 })),
    ...Object.entries(skills).map(([id, level]) => ({ name: UP[id].name, picture: skillIcon(id), level })),
  ]
    .map(({ name, picture, level }) => {
      const many = level > 1;
      return `<li><span role="img" aria-label="${name}${many ? ` ${level}` : ''}">${picture}${many ? `<b>${level}</b>` : ''}</span></li>`;
    })
    .join('');

function spin(win) {
  const look = { ...win.wear, inside: HEART };
  const from = look.back || look.wrap ? BACK : FROM;
  const who = { cls: win.cls, colour: CLS[win.cls].col };
  const turn = now => {
    if ($('win').hidden) return;
    stage.draw(now, look, who, from);
    requestAnimationFrame(turn);
  };
  requestAnimationFrame(turn);
}

/** @param {() => void} then where the button leads */
export function openWinPage(then) {
  const win = winnerNow();
  next = then;
  $('winN').value = win.name;
  $('winT').textContent = win.title;
  $('winS').innerHTML = factsOf(win)
    .map(([what, much]) => `<div><b>${much}</b>${what}</div>`)
    .join('');
  $('winK').innerHTML = foundIn(win);
  $('win').hidden = false;
  $('win').classList.add('wait');
  setTimeout(() => $('win').classList.remove('wait'), HOLD);
  stage.open($('winV'));
  stage.face();
  spin(win);
}

/** Also when a new run starts, whether it is open or not. */
export function closeWinPage() {
  if ($('win').hidden) return;
  $('win').hidden = true;
  stage.close();
}

/** Once, at the start. @param {import('../wardrobe/marble-stage.js').MarbleStage} marbleStage */
export function connectWinPage(marbleStage) {
  stage = marbleStage;
  stage.listen($('winV'));
  const name = $('winN');
  name.maxLength = LONGEST;
  name.onchange = () => (name.value = rename(name.value));
  name.onkeydown = e => {
    if (e.key === 'Enter' && !e.isComposing) name.blur();
  };
  $('winGo').onclick = () => {
    name.value = rename(name.value);
    closeWinPage();
    next();
  };
}
