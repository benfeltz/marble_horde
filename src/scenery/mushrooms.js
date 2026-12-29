// The dark dungeon's bouncy mushrooms, where other parts have vines: clumps along the walls and round the columns. Upright pictures, like everything that stands in a room.
import { SpriteSheet } from '../sprites.js';
import { columns, isDark, strips } from '../world/level.js';
import { spotOf, swing } from '../world/surfaces.js';
import { LOW } from '../world/walls.js';
import { inFront } from './torches.js';

/** One clump. `on`: the wall or column it belongs to, `along`: metres along that wall. @typedef {{x: number, y: number, z: number, size: number, kind: number, on: import('../../types/world').Strip | import('../../types/world').Column, along: number | null}} Clump */

const KINDS = 4; // pictures side by side
const MOST = 400;
const APART = 1.15; // metres between clumps in a row
/** Rows along a wall, back to front: metres into the room, metres up, size in metres. On a low wall they stand on top of it, or they would hide you. */
const BY_TALL = [[0.3, 0, 2], [0.7, 0, 1.35]]; // prettier-ignore
const BY_LOW = [[-0.45, LOW, 1.35], [-0.85, LOW, 1.1]]; // prettier-ignore
const ROUND = 7; // clumps round a column
const NEARER = 1.5; // metres towards the camera, so they don't sink into the wall they lean on

/** The same number from 0 to 1 every time: a level drawn again has to look the same, and `Math.random` belongs to the game. */
const mixed = n => Math.abs(Math.sin(n * 127.1 + 11.7) * 43758.5453) % 1;

/** @param {import('../../types/world').Strip} s @param {(x: number, z: number) => number} groundY @returns {Clump[]} */
function alongWall(s, groundY) {
  const count = Math.max(2, Math.round((s.to - s.from) / APART));
  return (s.in > 0 ? BY_TALL : BY_LOW).flatMap(([into, up, size], row) =>
    Array.from({ length: count + 1 - row }, (_, k) => {
      const seed = s.at * 3 + s.from + k * 7 + row * 31;
      const along = s.from + ((k + row / 2) / count) * (s.to - s.from) + (mixed(seed) - 0.5) * 0.35;
      const at = s.at + s.in * into;
      const [x, z] = s.a === 'x' ? [at, along] : [along, at];
      const inside = s.at + s.in * 0.2;
      const y = up + (s.a === 'x' ? groundY(inside, along) : groundY(along, inside));
      return { x, y, z, size: size * (0.8 + 0.4 * mixed(seed + 1)), kind: Math.floor(mixed(seed + 2) * KINDS), on: s, along };
    }),
  ); // prettier-ignore
}

/** @param {import('../../types/world').Column} c @returns {Clump[]} */
function roundColumn(c) {
  return Array.from({ length: ROUND }, (_, k) => {
    const seed = c.x * 5 + c.z + k * 13;
    const a = ((k + mixed(seed) * 0.5) / ROUND) * Math.PI * 2;
    const r = c.r + 0.1;
    return {
      x: c.x + Math.cos(a) * r,
      y: c.y,
      z: c.z + Math.sin(a) * r,
      size: 1.2 + 0.7 * mixed(seed + 1),
      kind: Math.floor(mixed(seed + 2) * KINDS),
      on: c,
      along: null,
    };
  });
}

/** Where they grow on this level: nowhere but in the dark dungeon. @param {(x: number, z: number) => number} groundY @returns {Clump[]} */
export function clumps(groundY) {
  if (!isDark()) return [];
  return [
    ...strips().filter(s => s.vine).flatMap(s => alongWall(s, groundY)),
    ...columns().filter(c => c.vine).flatMap(roundColumn),
  ]; // prettier-ignore
}

/** How far one is squashed now, about -1 to 1: most where you hit the wall. @param {Clump} clump @param {number} time */
export function squash({ on, along }, time) {
  const k = swing(on, time);
  if (!k || along === null) return k;
  const away = (along - spotOf(on)) / 1.5;
  return k * Math.exp(-away * away);
}

export class Mushrooms {
  #shown;
  /** Made for the first level with any. @type {SpriteSheet | null} */
  #sheet = null;
  /** @type {Clump[]} */
  #clumps = [];

  /** @param {{scene: import('three').Scene, assets: any, groundY: (x: number, z: number) => number}} shown */
  constructor(shown) {
    this.#shown = shown;
  }

  /** What it draws with, for tests. */
  get mesh() {
    return this.#sheet?.mesh ?? null;
  }

  /** Plant this level's. */
  plant() {
    const { scene, assets, groundY } = this.#shown;
    const picture = assets.texture('sprite.mushrooms');
    this.#clumps = picture ? clumps(groundY) : [];
    if (!this.#clumps.length || this.#sheet) return;
    this.#sheet = new SpriteSheet(picture, KINDS, 1, MOST);
    inFront(this.#sheet.mesh.material, NEARER);
    scene.add(this.#sheet.mesh);
  }

  /** @param {number} time @param {import('three').Quaternion} facing the camera */
  draw(time, facing) {
    if (!this.#sheet) return;
    this.#sheet.begin();
    for (const clump of this.#clumps) {
      const { x, y, z, size, kind } = clump;
      const k = squash(clump, time);
      this.#sheet.add(kind, 0, x, y, z, size * (1 + k * 0.35), size * (1 - k * 0.35), facing);
    }
    this.#sheet.end();
  }
}
