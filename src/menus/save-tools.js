// For trying things out, at the bottom of the Tune panel: free gold, and a fresh start.

/** @param {string} id @returns {any} */
const $ = id => document.getElementById(id);
const SURE_FOR = 3000; // milliseconds in which a second tap wipes

/** @param {number} gold what you have */
export const showTotal = gold => void ($('tuneGold').textContent = `${gold.toLocaleString()} gold`);

/** Once, at the start, and only with the debug flag. @param {{giveGold: () => void, wipe: () => void}} doing */
export function connectSaveTools({ giveGold, wipe }) {
  let timer;
  const button = $('wipe');
  $('moreGold').onclick = giveGold;
  button.onclick = () => {
    clearTimeout(timer);
    if (button.className === 'sure') return wipe();
    button.className = 'sure';
    button.textContent = 'Tap again to wipe';
    timer = setTimeout(() => {
      button.className = '';
      button.textContent = 'Wipe data';
    }, SURE_FOR);
  };
}
