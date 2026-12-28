// Asks for the phone's tilt sensor and listens to it.
// iOS only allows asking straight from a tap, so nothing may be awaited before `requestPermission` unless there is a page around the game to ask first.
let page = null; // what the page around the game allows, if there is such a page
let pageSays = '';
let hasAsked = false;
let hasHeard = false;
let heard = null;

(async () => {
  try {
    const around = /** @type {any} */ (window).claude;
    page = around?.use ? await around.use('permissions') : null;
    if (page?.state) pageSays = await page.state('motion');
  } catch {
    // no such page around it
  }
})();

function listen(e) {
  if (e.beta == null || e.gamma == null) return; // a computer: the event, but no sensor behind it
  hasHeard = true;
  heard(e);
}

/** Asks the page around the game. @param {(text: string) => void} note */
async function isAllowedByPage(note) {
  note('Allow motion when asked.');
  await page.request(['motion']);
  pageSays = await page.state('motion');
  return pageSays !== 'unavailable' && pageSays !== 'denied';
}

/** Asks iOS. @returns {Promise<boolean | string>} */
async function isAllowedByPhone(Sensor) {
  if (!Sensor.requestPermission) return true;
  try {
    return (await Sensor.requestPermission()) === 'granted';
  } catch (e) {
    if (e?.name !== 'NotAllowedError' || hasAsked) return false;
    hasAsked = true;
    return 'Tap Play once more to turn on tilt.';
  }
}

/**
 * True: tilt works, and `said` hears every reading from now on. Text: something the player should do first.
 * @param {{said: (e: {beta: number, gamma: number}) => void, note: (text: string) => void}} doing
 */
export async function findTilt({ said, note }) {
  if (pageSays === 'unavailable') return false;
  if (page && pageSays !== 'granted' && !(await isAllowedByPage(note))) return false;
  const Sensor = /** @type {any} */ (window.DeviceOrientationEvent);
  if (!Sensor || !navigator.maxTouchPoints) return false;
  const allowed = await isAllowedByPhone(Sensor);
  if (allowed !== true) return allowed;
  hasHeard = false;
  heard = said;
  removeEventListener('deviceorientation', listen);
  addEventListener('deviceorientation', listen);
  note('Hold your phone at a comfortable angle…');
  await new Promise(done => setTimeout(done, 1000));
  return hasHeard;
}
