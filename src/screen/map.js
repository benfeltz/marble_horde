// The map: the rooms you have seen and those next to them, turned 45 degrees to match the camera.
import * as chests from '../pickups/chests.js';
import * as level from '../world/level.js';

const SIZE = 224; // pixels, both ways
const ROOM_FOR_TRACK = 192;
const EVERY = 5; // frames
const TURN = 0.7071;
const FITS = 114; // metres, the widest level that fits as it is
const COLOURS = {
  unseen: '#ffffff33',
  clear: '#8d8aa6',
  enemies: '#f0364f',
  track: '#ffc531',
  trackAhead: '#a9a4d0',
  exit: '#ff7a1a',
  exitShut: '#1f1a45',
  chest: '#ffb800',
  door: '#c46bff',
  you: '#2447e0',
  line: '#1f1a45',
};
const BEATS = 60; // times it is drawn, some five seconds
const FULL = 7; // radians, more than a whole circle

/** @type {CanvasRenderingContext2D | null} */
let pen = null;
let frame = 0;
let beats = 0; // until the exit that has just opened stops beating

function rect({ x0, x1, z0, z1 }, colour) {
  pen.fillStyle = colour;
  pen.fillRect(x0, z0, x1 - x0, z1 - z0);
}

function dot(x, z, radius, colour) {
  pen.fillStyle = colour;
  pen.beginPath();
  pen.arc(x, z, radius, 0, FULL);
  pen.fill();
}

/** Scale and middle that make a level which runs down the screen as big as fits. */
function fitLong() {
  let [left, right, top, bottom] = [1e9, -1e9, 1e9, -1e9];
  for (const m of level.rooms()) {
    for (const u of [-m.hx, m.hx]) {
      for (const v of [-m.hz, m.hz]) {
        const x = m.cx + u - m.cz - v;
        const y = m.cx + u + m.cz + v;
        [left, right, top, bottom] = [Math.min(left, x), Math.max(right, x), Math.min(top, y), Math.max(bottom, y)];
      }
    }
  }
  const scale = Math.min(ROOM_FOR_TRACK / (right - left), ROOM_FOR_TRACK / (bottom - top));
  return { scale, x: SIZE / 2 - (scale * (left + right)) / 2, y: SIZE / 2 - (scale * (top + bottom)) / 2 };
}

/** Next to a room you have seen. */
const isKnown = room =>
  level.halls().some(h => (h.a === room && level.isSeen(h.b.id)) || (h.b === room && level.isSeen(h.a.id)));

/** Its colour, or null when it isn't on the map yet. */
function roomColour(room) {
  const isSeen = level.isSeen(room.id);
  if (level.isSlope()) return isSeen ? COLOURS.track : COLOURS.trackAhead;
  if (isSeen) return level.isClear(room.id) ? COLOURS.clear : COLOURS.enemies;
  return isKnown(room) ? COLOURS.unseen : null;
}

function drawRooms(dotSize) {
  for (const h of level.halls()) if (level.isSeen(h.a.id) || level.isSeen(h.b.id)) rect(h, COLOURS.unseen);
  for (const m of level.rooms()) {
    const colour = roomColour(m);
    if (!colour) continue;
    rect({ x0: m.cx - m.hx, x1: m.cx + m.hx, z0: m.cz - m.hz, z1: m.cz + m.hz }, colour);
    if (m !== level.exitRoom() || !level.isSeen(m.id)) continue;
    const hole = level.exitPit();
    const isOpen = level.isExitOpen();
    beats = isOpen ? Math.max(0, beats - 1) : BEATS;
    const isBig = isOpen && beats % 10 > 4; // it may have opened where you can't see it
    dot(
      (hole.x0 + hole.x1) / 2,
      (hole.z0 + hole.z1) / 2,
      (isBig ? 13 : 7) * dotSize,
      isOpen ? COLOURS.exit : COLOURS.exitShut,
    );
  }
}

function drawChests() {
  for (const { m, x, z, open } of chests.views()) {
    if (open || !level.isSeen(m.id)) continue;
    rect({ x0: x - 4, x1: x + 4, z0: z - 4, z1: z + 4 }, COLOURS.chest);
    pen.strokeStyle = COLOURS.line;
    pen.lineWidth = 1.5;
    pen.strokeRect(x - 4, z - 4, 8, 8);
  }
}

function drawDoor() {
  const door = level.door();
  if (door && !level.isDoorUsed() && level.isSeen(door.id)) dot(door.x, door.z, 5, COLOURS.door);
}

/** Every frame; it draws every few. @param {{x: number, z: number}} marble */
export function drawMap(marble) {
  if (!level.hasRooms() || frame++ % EVERY) return;
  pen ??= /** @type {HTMLCanvasElement} */ (document.getElementById('map')).getContext('2d');
  pen.setTransform(1, 0, 0, 1, 0, 0);
  pen.clearRect(0, 0, SIZE, SIZE);
  const { scale, x, y } =
    level.isSlope() || level.isOverLava()
      ? fitLong()
      : { scale: 1.3 * TURN * Math.min(1, FITS / level.size()), x: SIZE / 2, y: SIZE / 2 };
  pen.setTransform(scale, scale, -scale, scale, x, y);
  const dotSize = 0.92 / scale; // the same on every map
  drawRooms(dotSize);
  drawChests();
  drawDoor();
  dot(marble.x, marble.z, 5 * dotSize, COLOURS.you);
  pen.strokeStyle = '#fff';
  pen.lineWidth = 2.5 * dotSize;
  pen.stroke();
}

export const forTests = { roomColour, fitLong, COLOURS };
