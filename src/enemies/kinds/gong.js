// The gong warden: plods at you behind his gong. Ring it: everyone near him is thrown, and you roll on faster.

/** @typedef {import('../../../types/enemies').Enemy} Enemy */
/** @typedef {import('../../../types/enemies').Game} Game */
/** @typedef {import('./shared.js').Look} Look */

/** See `Stats` in index.js. */
export const stats = Object.freeze({ from: Infinity, sheet: 'locals', row: 0, s: 1.4, hp: 0.7, sp: 0.6, h: 1.85 });
const RING = { reach: 5, damage: 2, faster: 0.2, most: 1.25 }; // metres, against a hit at smashing speed, of your speed, of your top speed

/** @param {Enemy} e @param {Look} look */
export function think(e, { at, speed }) {
  e.face = at;
  return speed;
}

/** Only a body rings it, yours or one you threw: a blast doesn't, or one would set off the next. @param {Enemy} e @param {{isHitByBody: boolean, isHitByYou: boolean, game: Game}} how */
export function onSmashed(e, { isHitByBody, isHitByYou, game }) {
  if (!isHitByBody) return;
  game.effect('gong');
  game.burst(
    { x: e.x, y: e.y + 0.4, z: e.z },
    { radius: RING.reach, kill: RING.reach, damage: RING.damage, colour: '#ffd166' },
  );
  if (!isHitByYou) return;
  const { marble: M, you } = game;
  const speed = Math.hypot(M.vx, M.vz) || 1;
  const more = Math.min(RING.faster, Math.max(0, (you.topSpeed * RING.most) / speed - 1));
  game.pull(M.vx * more, M.vz * more);
}
