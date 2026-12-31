// The bosses' pictures. Each boss has a file of its own for every way it can be dressed, and only those you are about to meet are in memory: all of them together would take some 100 MB.
import { SpriteSheet } from '../../sprites.js';

/** @typedef {import('./traits.js').Traits} Traits */
/** @typedef {Pick<Traits, 'move' | 'weak'>} Dressed */
/** `none`: there is no such picture, or it failed to load. @typedef {{sheet: SpriteSheet | null, none: boolean}} Entry */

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
    const entry = { sheet: null, none: !this.#assets.manifest.assets[id] };
    this.#kept.set(id, entry);
    if (entry.none) return entry;
    this.#assets.load(id).then(() => {
      if (this.#kept.get(id) !== entry) return this.#kept.has(id) || this.#assets.release([id]); // cleared while it was loading
      entry.none = !this.#assets.has(id);
    });
    return entry;
  }

  /** Null while it is still loading, undefined if there is none. @param {Dressed} traits @returns {SpriteSheet | null | undefined} */
  sheetOf(traits) {
    const entry = this.expect(traits);
    if (entry.none) return undefined;
    const picture = this.#assets.texture(pictureOf(traits));
    if (!entry.sheet && picture) {
      entry.sheet = new SpriteSheet(picture, COLUMNS, 1, MOST);
      this.#scene.add(entry.sheet.mesh);
    }
    return entry.sheet;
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
    const ids = [...this.#kept.keys()];
    for (const { mesh } of this.sheets()) {
      this.#scene.remove(mesh);
      mesh.geometry.dispose();
      mesh.material.dispose();
      mesh.dispose();
    }
    this.#kept.clear();
    this.#assets.release(ids.filter(id => this.#assets.has(id)));
  }
}
