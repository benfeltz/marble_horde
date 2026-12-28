// Soft lights painted on a small canvas: a round glow, or a fade from top to bottom.
import * as THREE from 'three';

/** @typedef {[number, string]} Stop how far along, 0 to 1, and the colour there */

/** @param {number} width @param {number} height pixels @param {(x: CanvasRenderingContext2D) => CanvasGradient} make @param {Stop[]} stops */
function paint(width, height, make, stops) {
  const canvas = document.createElement('canvas');
  Object.assign(canvas, { width, height });
  const x = canvas.getContext('2d');
  const gradient = make(x);
  for (const [at, colour] of stops) gradient.addColorStop(at, colour);
  x.fillStyle = gradient;
  x.fillRect(0, 0, width, height);
  return new THREE.CanvasTexture(canvas);
}

/** From an inner circle to an outer one, both `[x, y, radius]` in pixels. @param {number} size @param {[number, number, number]} inner @param {[number, number, number]} outer @param {Stop[]} stops */
export const radial = (size, inner, outer, stops) =>
  paint(size, size, x => x.createRadialGradient(...inner, ...outer), stops);

/** From top to bottom. @param {number} height pixels @param {Stop[]} stops */
export const fade = (height, stops) => paint(1, height, x => x.createLinearGradient(0, 0, 0, height), stops);
