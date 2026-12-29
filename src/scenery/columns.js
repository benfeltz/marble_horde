// The columns: a picture that fades when you are behind it, or plain stone without the picture.
import * as THREE from 'three';
import { columns, hasRooms, mood } from '../world/level.js';
import { STONES, isMine } from '../world/looks.js';
import { COLUMN_HEIGHT } from '../world/physics.js';
import { swing } from '../world/surfaces.js';

/** @typedef {import('../../types/world').Column} Column */
/** `seen`: 1 is solid. @typedef {{column: Column, mesh: THREE.Mesh<THREE.BufferGeometry, THREE.Material>, seen: number}} Post */

const SIZE = 5.6; // metres, the picture's width. How high a column stops you is COLUMN_HEIGHT in world/physics.js: change them together; it is as tall as it needs to be to look upright from above
const FOOT = 9 / 512; // how far above the picture's lower edge the column stands
const THROUGH = 0.45; // how solid it looks when you are behind it
const HIDES = 2.3; // metres to either side in which it hides you

/** Whether a column stands between the camera and the marble. */
export function isBehind(column, marble) {
  const x = column.x - marble.x;
  const z = column.z - marble.z;
  const back = (x + z) * Math.SQRT1_2;
  return back > -0.2 && back < COLUMN_HEIGHT + 2.2 && Math.abs(x - z) * Math.SQRT1_2 < HIDES;
}

/** An upright card at the column's front edge. `cell`: which picture of the sheet, or null for one that fills it. */
function painted(column, map, cell) {
  const g = new THREE.PlaneGeometry(SIZE, SIZE * Math.SQRT2).translate(0, SIZE * Math.SQRT2 * (0.5 - FOOT), 0);
  if (cell !== null) {
    const uv = g.attributes.uv; // four pictures side by side: one per stone, then the torch
    for (let i = 0; i < 4; i++) uv.setX(i, (uv.getX(i) + cell) / 4);
  }
  const color = new THREE.Color(cell === null ? '#dcdce8' : '#c9c2e2').multiplyScalar(mood().columns); // light doesn't reach pictures
  const mesh = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ map, color, transparent: true, alphaTest: 0.03 }));
  mesh.rotation.y = Math.PI / 4;
  mesh.position.set(column.x + column.r * 0.72, column.y, column.z + column.r * 0.72);
  return mesh;
}

function plain(column) {
  const { x, y, z, r, vine } = column;
  const mesh = new THREE.Mesh(
    new THREE.CylinderGeometry(r * 0.85, r, COLUMN_HEIGHT, 14).translate(0, COLUMN_HEIGHT / 2, 0),
    new THREE.MeshLambertMaterial({ color: vine ? '#6fc23a' : '#9a94b4', transparent: true }),
  );
  mesh.position.set(x, y, z);
  return mesh;
}

export class Columns {
  #shown;
  /** @type {Post[]} */
  #posts = [];

  /** @param {{scene: THREE.Scene, assets: any, shadow: (x: number, z: number, r: number) => void}} shown */
  constructor(shown) {
    this.#shown = shown;
  }

  get posts() {
    return this.#posts;
  }

  /** Put up this level's. @param {string} stone the floor's */
  build(stone) {
    const { scene, assets } = this.#shown;
    for (const p of this.#posts) scene.remove(p.mesh);
    const timber = isMine(stone) ? assets.texture('sprite.beamcolumn') : null;
    const picture = timber || assets.texture('sprite.decor');
    const style = timber ? null : hasRooms() ? Math.max(0, STONES.indexOf(stone)) : 0;
    this.#posts = columns().map(column => {
      const vines = column.vine && assets.texture('sprite.vinecolumn');
      const mesh = !picture ? plain(column) : vines ? painted(column, vines, null) : painted(column, picture, style);
      mesh.renderOrder = 2;
      scene.add(mesh);
      return { column, mesh, seen: 1 };
    });
  }

  /** @param {number} time @param {{x: number, z: number}} marble */
  draw(time, marble) {
    for (const post of this.#posts) {
      const { column, mesh } = post;
      post.seen += ((isBehind(column, marble) ? THROUGH : 1) - post.seen) * 0.18;
      mesh.material.opacity = post.seen;
      this.#shown.shadow(column.x, column.z, column.r * 1.45);
      if (!column.vine) continue;
      const k = swing(column, time);
      mesh.scale.set(1 + k * 0.35, 1 - k * 0.18, 1);
    }
  }
}
