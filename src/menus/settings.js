// The settings: which side the ability button is on, and the Music and Effects switches wherever they appear.

/** `hand`: the side of the ability button. The switches are on unless they are false. @typedef {{hand?: string, music?: boolean, fx?: boolean}} Choices */

const $ = id => document.getElementById(id);
const SWITCHES = { music: 'Music', fx: 'Effects' };

export const isOn = (save, name) => save[name] !== false;

/** @type {HTMLElement} the button that opened the settings, which gets the focus back */
let openedBy = null;

export const isOpen = () => !$('set').hidden;

function open(by) {
  openedBy = by;
  $('set').hidden = false;
  $('setX').focus({ preventScroll: true });
}

export function close() {
  $('set').hidden = true;
  openedBy?.focus({ preventScroll: true });
}

/** @returns {NodeListOf<HTMLElement>} */
const buttons = selector => document.querySelectorAll(selector);

function showSide(save) {
  const right = save.hand === 'right';
  document.body.classList.toggle('right', right);
  for (const b of buttons('[data-hand]')) b.ariaPressed = String((b.dataset.hand === 'right') === right);
}

function showSwitches(save) {
  for (const b of buttons('[data-snd]')) {
    const name = b.dataset.snd;
    b.ariaPressed = String(isOn(save, name));
    const text = b.querySelector('span'); // those on the opening page are only a picture
    if (text) text.textContent = SWITCHES[name] + (isOn(save, name) ? ' on' : ' off');
  }
}

/** Show what the save says, and let the sound follow it. @param {Choices} save @param {(music: boolean, fx: boolean) => void} setSound */
export function showSettings(save, setSound) {
  showSide(save);
  showSwitches(save);
  setSound(isOn(save, 'music'), isOn(save, 'fx'));
}

/** Once, at the start. @param {Choices} save @param {{store: () => void, setSound: (music: boolean, fx: boolean) => void}} doing */
export function connectSettings(save, { store, setSound }) {
  const chosen = () => {
    store();
    showSettings(save, setSound);
  };
  for (const b of buttons('[data-hand]')) {
    b.onclick = () => {
      save.hand = b.dataset.hand;
      chosen();
    };
  }
  for (const b of buttons('[data-snd]')) {
    b.onclick = () => {
      save[b.dataset.snd] = !isOn(save, b.dataset.snd);
      chosen();
    };
  }
  for (const b of buttons('.setGo')) b.onclick = () => open(b);
  $('setX').onclick = close;
  showSettings(save, setSound);
}
