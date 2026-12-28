// The big words in the middle of the screen: "Floor 3", "Mind the pit". One at a time; a new one takes the place of the last.

const box = () => document.getElementById('pop');
let left = 0; // seconds

/** `isBad`: in red, for the end of a run. @param {string} text @param {number} [seconds] @param {boolean} [isBad] */
export function say(text, seconds = 0.9, isBad = false) {
  box().textContent = text;
  box().classList.toggle('lost', isBad);
  box().style.opacity = '1';
  left = seconds;
}

export function hideMessage() {
  box().style.opacity = '0';
  left = 0;
}

/** @param {number} dt */
export function stepMessage(dt) {
  if (left > 0 && (left -= dt) <= 0) hideMessage();
}
