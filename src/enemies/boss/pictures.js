// The bosses' pictures. Each boss has a file of its own for every way it can be dressed, and only those you are about to meet are in memory: all of them together would take some 100 MB.
import { SpriteSheet } from '../../sprites.js';

/** @typedef {import('./traits.js').Traits} Traits */
/** @typedef {Pick<Traits, 'move' | 'weak'>} Dressed */
/** `isSettled`: it has loaded, or failed to. @typedef {{sheet: SpriteSheet | null, isSettled: boolean}} Entry */

const COLUMNS = 12; // four views of three frames
const MOST = 30; // drawn at once: up to five for each boss, with its golden edge
/** The weaknesses that are armour, painted into the picture. */
const ARMOUR = ['back', 'thick'];

/** @param {Dressed} traits */
export const pictureOf = ({ move, weak }) => `boss.${move}${ARMOUR.includes(weak) ? '.' + weak : ''}`;

export class BossPictures {
  #scene;
  #assets;
  /** By id. @type {Map<string, Entry>} */
  #kept = new Map();

  constructor(scene, assets) {
    this.#scene = scene;
    this.#assets = assets;
  }

  /** This one is coming: load its picture. Ask as often as you like. @param {Dressed} traits @returns {Entry} */
  expect(traits) {
    const id = pictureOf(traits);
    const known = this.#kept.get(id);
    if (known) return known;
    const entry = { sheet: null, isSettled: false };
    this.#kept.set(id, entry);
    if (this.#assets.has(id)) this.#arrived(id, entry);
    else if (this.#assets.manifest.assets[id]) this.#assets.load(id).then(() => this.#arrived(id, entry));
    return entry;
  }

  /** @param {string} id @param {Entry} entry */
  #arrived(id, entry) {
    entry.isSettled = true;
    if (!this.#kept.has(id)) return this.#assets.release([id]); // cleared while it was loading
    const picture = this.#assets.texture(id);
    if (this.#kept.get(id) !== entry || !picture) return;
    entry.sheet = new SpriteSheet(picture, COLUMNS, 1, MOST);
    this.#scene.add(entry.sheet.mesh);
  }

  /** Null as long as there is none: still loading, failed, or not made. @param {Dressed} traits */
  sheetOf(traits) {
    return this.expect(traits).sheet;
  }

  /** Of the picture, so that every pose stands as tall as the boss. @param {Dressed} traits */
  zoomOf(traits) {
    return this.#assets.manifest.assets[pictureOf(traits)]?.zoom ?? 1;
  }

  /** Those in use. */
  sheets() {
    return [...this.#kept.values()].flatMap(({ sheet }) => sheet ?? []);
  }

  /** You are past them: out of memory. */
  clear() {
    const settled = [...this.#kept].filter(([, { isSettled }]) => isSettled).map(([id]) => id);
    for (const { mesh } of this.sheets()) {
      this.#scene.remove(mesh);
      mesh.geometry.dispose();
      mesh.material.dispose();
      mesh.dispose();
    }
    this.#kept.clear();
    this.#assets.release(settled); // those that failed too, so they get another chance
  }
}
