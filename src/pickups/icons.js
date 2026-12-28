// The round icons of the power-ups: drawn by code until the painted sheet is there, then cut from it. Also used at the edge of the screen.
import { POWERUPS } from './powerups.js';

const INK = '#1f1a45';
const SIZE = 128;

/** What stands on the disc. @type {Record<string, (x: CanvasRenderingContext2D) => void>} */
const DRAW = {
  rush(x) {
    x.fillStyle = '#ffc531';
    x.beginPath();
    for (const [a, b] of [[74, 18], [36, 72], [60, 72], [52, 110], [92, 54], [67, 54]]) x.lineTo(a, b); // prettier-ignore
    x.fill();
  },
  freeze(x) {
    x.lineWidth = 9;
    for (let i = 0; i < 3; i++) {
      const a = (i * Math.PI) / 3;
      const u = Math.cos(a) * 36;
      const v = Math.sin(a) * 36;
      x.beginPath();
      x.moveTo(64 - u, 64 - v);
      x.lineTo(64 + u, 64 + v);
      x.stroke();
    }
  },
  blast(x) {
    x.beginPath();
    for (let i = 0; i < 16; i++) {
      const a = (i * Math.PI) / 8;
      const l = i % 2 ? 18 : 42;
      x.lineTo(64 + Math.cos(a) * l, 64 + Math.sin(a) * l);
    }
    x.fill();
  },
  heart(x) {
    x.fillStyle = '#f0364f';
    x.beginPath();
    x.moveTo(64, 98);
    x.bezierCurveTo(8, 62, 30, 22, 64, 46);
    x.bezierCurveTo(98, 22, 120, 62, 64, 98);
    x.fill();
  },
};

/** @param {{r: number, fill: string, line: number, rim: string}} look */
function disc({ r, fill, line, rim }) {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = SIZE;
  const x = canvas.getContext('2d');
  x.lineJoin = x.lineCap = 'round';
  x.beginPath();
  x.arc(64, 64, r, 0, 7);
  x.fillStyle = fill;
  x.fill();
  x.lineWidth = line;
  x.strokeStyle = rim;
  x.stroke();
  return { canvas, x };
}

/** @param {string} kind */
export function drawnIcon(kind) {
  const { canvas, x } = disc({ r: 56, fill: POWERUPS[kind].bg, line: 8, rim: INK });
  x.fillStyle = x.strokeStyle = '#fff';
  DRAW[kind](x);
  return canvas;
}

/** From the painted sheet, whose first row has them in order. @param {string} kind @param {any} image */
export function paintedIcon(kind, image) {
  const { canvas, x } = disc({ r: 58, fill: INK, line: 7, rim: POWERUPS[kind].glow });
  const cell = image.width / 4;
  x.drawImage(image, Object.keys(POWERUPS).indexOf(kind) * cell, 0, cell, cell, 18, 18, 92, 92);
  return canvas;
}

export const asCss = canvas => `url(${canvas.toDataURL()})`;
