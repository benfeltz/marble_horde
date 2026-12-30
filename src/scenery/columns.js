// The columns: a picture that fades when you are behind it, or plain stone without the picture.
import * as THREE from 'three';
import { columns, hasRooms, isDark, mood } from '../world/level.js';
import { DEPTHS, SEWERS, STONES, isMine } from '../world/looks.js';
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

/** What a column wears. `cell`: which of four pictures side by side, or null for one that fills the sheet. `color`: what the picture is multiplied by. @typedef {{map: THREE.Texture, cell: number | null, color: THREE.Color}} Wear */

const WHOLE = '#dcdce8';
const OF_FOUR = '#c9c2e2';

/** Light doesn't reach pictures, so they are painted as dark as the level. */
const dimmed = colour => new THREE.Color(colour).multiplyScalar(mood().columns);

/** Null without the picture. @param {Column} column @param {string} stone the floor's @param {any} assets @returns {Wear | null} */
export function wearOf(column, stone, assets) {
  const sewer = isDark() && assets.texture('sprite.sewercolumns');
  if (sewer && !(column.vine && !assets.texture('sprite.mushrooms')))
    return {
      map: sewer,
      cell: Math.max(
        0,
        SEWERS.findIndex(look => look.tex === stone),
      ),
      color: dimmed(OF_FOUR),
    }; // mushrooms grow round the bouncy ones
  const spires = stone === DEPTHS.tex && assets.texture('sprite.spires');
  if (spires) return { map: spires, cell: Math.abs(Math.round(column.x + column.z)) % 4, color: dimmed(WHOLE) };
  const vines = column.vine && assets.texture('sprite.vinecolumn');
  const whole = vines || (isMine(stone) && assets.texture('sprite.beamcolumn'));
  if (whole) return { map: whole, cell: null, color: dimmed(WHOLE) };
  const map = assets.texture('sprite.decor'); // one per stone, then the torch
  return map && { map, cell: hasRooms() ? Math.max(0, STONES.indexOf(stone)) : 0, color: dimmed(OF_FOUR) };
}

/** An upright card at the column's front edge. @param {Column} column @param {Wear} wear */
function painted(column, { map, cell, color }) {
  const g = new THREE.PlaneGeometry(SIZE, SIZE * Math.SQRT2).translate(0, SIZE * Math.SQRT2 * (0.5 - FOOT), 0);
  if (cell !== null) {
    const uv = g.attributes.uv;
    for (let i = 0; i < 4; i++) uv.setX(i, (uv.getX(i) + cell) / 4);
  }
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
    this.#posts = columns().map(column => {
      const wear = wearOf(column, stone, assets);
      const mesh = wear ? painted(column, wear) : plain(column);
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
