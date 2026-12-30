// How bright an enemy is drawn: pictures get no light of their own accord, so in a dark place they are dimmed by hand.

/** @typedef {import('./stone.js').Lamp} Lamp */

/** How bright a figure standing here is, up to 1: `dark` away from every lamp. The marble carries one too. @param {{x: number, z: number}} at @param {{lamps: Lamp[], marble: {x: number, z: number}, dark: number}} light */
export function brightnessAt({ x, z }, { lamps, marble, dark }) {
  let light = dark + shine(x - marble.x, z - marble.z, CARRIED);
  for (let i = 0; i < lamps.length && light < 1; i++) light += shine(x - lamps[i].x, z - lamps[i].z, lamps[i].r);
  return Math.min(1, light);
}
const CARRIED = 7; // metres the marble's own light reaches
const shine = (dx, dz, r) => {
  const near = 1 - (dx * dx + dz * dz) / (r * r);
  return near > 0 ? near : 0;
};
