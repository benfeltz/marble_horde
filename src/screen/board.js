// The board in the corner: where you are, your hearts, how many you smashed, XP and the gold you are collecting.
import { clock } from '../downhill/medals.js';

const GOLD_STAYS = 2.5; // seconds after the last coin
const CHANGE_STAYS = 1.4; // seconds

const $ = id => document.getElementById(id);
let goldLeft = 0;
let changeLeft = 0;

/**
 * What the board needs to know. `race`: only while racing the clock. `medal`: the next one downhill, and how many to smash for it. `champion`: only in a duel. `arenaWave`: only in the arena behind a gate, 0 before the first wave.
 * @typedef {{hasFloors: boolean, floor: number, level: number, wave: number, champion?: {name: string, does: string}, race?: {time: number}, medal?: {name: string, at: number}, arenaWave?: number}} Place
 */

/** Where you are, in words. @param {Place} place */
export function placeName({ hasFloors, floor, level, wave, race, medal, arenaWave, champion }) {
  if (champion) return champion.name;
  if (race) return clock(race.time);
  if (medal) return `${medal.name} at ${medal.at}`;
  if (arenaWave !== undefined) return arenaWave ? 'Wave ' + arenaWave : 'Arena';
  return hasFloors ? `Floor ${floor}, level ${level}` : 'Wave ' + wave;
}

/** @param {Place} place @param {{hp: number, max: number, smashed: number | string}} you */
export function showBoard(place, { hp, max, smashed }) {
  $('info').classList.toggle('run', !!place.race);
  $('ko').textContent = String(smashed);
  $('wave').textContent = placeName(place);
  $('mine').hidden = !place.champion;
  $('mine').textContent = place.champion?.does ?? '';
  $('hp').innerHTML = Array.from({ length: max }, (_, i) => `<i class="${i < hp ? '' : 'off'}"></i>`).join('');
}

/** The clock of a race, every frame. @param {number} time seconds */
export function showClock(time) {
  $('wave').textContent = clock(time);
}

/** What a pit adds to the clock, or a combo takes off, right beside it. @param {number} seconds */
export function showClockChange(seconds) {
  const box = $('late');
  box.textContent = seconds > 0 ? `+${seconds}` : `\u2212${-seconds}`;
  box.className = `on ${seconds > 0 ? 'worse' : 'better'}`;
  changeLeft = CHANGE_STAYS;
}

export function hideClockChange() {
  changeLeft = 0;
  $('late').classList.remove('on');
}

/** @param {number} dt */
export function drawClockChange(dt) {
  if (changeLeft > 0 && (changeLeft -= dt) <= 0) hideClockChange();
}

/** How far to the next level. @param {number} share 0 to 1 */
export function showXp(share) {
  /** @type {HTMLElement} */ ($('xp').firstChild).style.transform = `scaleX(${Math.min(1, share)})`;
}

/** The gold of this run. It comes up when you get some and goes again. @param {number} gold */
export function showRunGold(gold) {
  $('goldN').textContent = String(gold);
  goldLeft = GOLD_STAYS;
}

export function hideRunGold() {
  goldLeft = 0;
  $('gold').classList.remove('on');
}

/** @param {number} dt */
export function drawRunGold(dt) {
  if (goldLeft <= 0) return;
  goldLeft -= dt;
  $('gold').classList.toggle('on', goldLeft > 0);
}

/** The board at the start of a run: in the arena mode there is no map and no XP. @param {boolean} hasMap */
export function dressBoard(hasMap) {
  $('map').hidden = !hasMap;
  $('xp').hidden = !hasMap;
}

export const showGame = () => void ($('hud').hidden = false);
export const hideGame = () => void ($('hud').hidden = true);
