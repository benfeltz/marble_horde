// The brick vaults over the tunnels. You see them from outside; they fade as soon as you are near, or when something that hunts you is inside, so they never hide either.
import * as THREE from 'three';
import * as roster from '../enemies/roster.js';
import { tunnels } from '../world/level.js';

const [FOOT, RISE] = [1.3, 2.9]; // metres above the water where the vault starts, and from there to its top
const OUT = 0.15; // metres it stands outside the corridor's edge
const THICK = 0.5;
const STEPS = 12; // flat faces round the arch
const RIBS = 4; // metres from one to the next
const NEAR = 5; // metres from the tunnel where it starts to open
const FADED = 0.05; // how solid it is when you are in it
const QUICK = 13; // how fast it opens and closes, a second
const PICTURE = 3.6; // metres one copy of the bricks covers
const STEPS_A_PICTURE = 3; // and round the arch, in steps
const [BRICK, RIB, INSIDE] = ['#a9b8dc', '#dfe8ff', '#2a3350'].map(c => new THREE.Color(c));

/** @typedef {import('../../types/world').Tunnel} Tunnel */
/** @typedef {{tunnel: Readonly<Tunnel>, mesh: THREE.Mesh<THREE.BufferGeometry, THREE.MeshLambertMaterial>, seen: number}} Vault */

/** How far outside the tunnel something is, metres; 0 inside. @param {Readonly<Tunnel>} t @param {{x: number, z: number}} at */
export const distanceTo = ({ x0, x1, z0, z1 }, { x, z }) =>
  Math.hypot(Math.max(x0 - x, 0, x - x1), Math.max(z0 - z, 0, z - z1));

/** @param {Readonly<Tunnel>} t @param {(x: number, z: number) => number} groundY */
export function vaultShape({ x0, x1, z0, z1, flat }, groundY) {
  const [from, to] = flat ? [x0, x1] : [z0, z1];
  const across = flat ? (z0 + z1) / 2 : (x0 + x1) / 2;
  const wide = (flat ? z1 - z0 : x1 - x0) / 2 + OUT;
  const [points, uv, colours] = [[], [], []];
  /** `out`: metres outside the inner face. */
  const at = (along, k, out) => {
    const a = (k / STEPS) * Math.PI;
    const side = across - Math.cos(a) * (wide + out);
    const near = Math.min(Math.max(along, from + 0.1), to - 0.1);
    const y = (flat ? groundY(near, across) : groundY(across, near)) + FOOT + Math.sin(a) * (RISE + out);
    return flat ? [along, y, side] : [side, y, along];
  };
  const quad = (corners, colour, wrap) => {
    for (const k of [0, 1, 2, 0, 2, 3]) {
      points.push(...corners[k]);
      uv.push(wrap[k][0] / PICTURE, wrap[k][1] / STEPS_A_PICTURE);
      colours.push(colour.r, colour.g, colour.b);
    }
  };
  /** A band of the arch. */
  const band = (a, b, out, colour) => {
    for (let k = 0; k < STEPS; k++)
      quad([at(a, k, out), at(b, k, out), at(b, k + 1, out), at(a, k + 1, out)], colour, [[a, k], [b, k], [b, k + 1], [a, k + 1]]); // prettier-ignore
  };
  /** The cut end of a band, towards the rooms. */
  const face = (along, inner, outer, colour) => {
    for (let k = 0; k < STEPS; k++)
      quad([at(along, k, inner), at(along, k, outer), at(along, k + 1, outer), at(along, k + 1, inner)], colour, [[0, k], [1, k], [1, k + 1], [0, k + 1]]); // prettier-ignore
  };
  band(from, to, 0, INSIDE);
  band(from, to, THICK, BRICK);
  const count = Math.max(1, Math.round((to - from) / RIBS));
  for (let i = 0; i <= count; i++) {
    const middle = from + 0.35 + ((to - from - 0.7) * i) / count;
    band(middle - 0.35, middle + 0.35, THICK + 0.2, RIB);
    for (const end of [middle - 0.35, middle + 0.35]) face(end, 0, THICK + 0.2, RIB);
  }
  const shape = new THREE.BufferGeometry();
  shape.setAttribute('position', new THREE.Float32BufferAttribute(points, 3));
  shape.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  shape.setAttribute('color', new THREE.Float32BufferAttribute(colours, 3));
  shape.computeVertexNormals();
  return shape;
}

export class Vaults {
  #shown;
  /** @type {Vault[]} */
  #vaults = [];
  #drawnAt = 0; // seconds

  /** @param {{scene: THREE.Scene, assets: any, groundY: (x: number, z: number) => number}} shown */
  constructor(shown) {
    this.#shown = shown;
  }

  /** How solid each is, 0 to 1. For tests. */
  get seen() {
    return this.#vaults.map(vault => vault.seen);
  }

  /** Put up this level's, or take the last level's down. Again when pictures arrive: those that stand stay as open as they are. */
  build() {
    const { scene, assets, groundY } = this.#shown;
    const old = this.#vaults;
    for (const { mesh } of old) {
      scene.remove(mesh);
      mesh.geometry.dispose();
      mesh.material.dispose();
    }
    this.#vaults = tunnels().map((tunnel, k) => {
      const map = assets.texture('sprite.bricks');
      if (map) map.wrapS = map.wrapT = THREE.RepeatWrapping;
      const look = { map, emissive: '#1a2238', vertexColors: true, transparent: true, side: THREE.DoubleSide, forceSinglePass: true }; // prettier-ignore
      const mesh = new THREE.Mesh(vaultShape(tunnel, groundY), new THREE.MeshLambertMaterial(look));
      mesh.renderOrder = 3;
      scene.add(mesh);
      return { tunnel, mesh, seen: old[k]?.tunnel === tunnel ? old[k].seen : 1 };
    });
  }

  /** @param {number} time @param {{x: number, z: number}} marble */
  draw(time, marble) {
    const dt = Math.min(0.1, Math.max(0, time - this.#drawnAt));
    this.#drawnAt = time;
    if (!this.#vaults.length) return;
    const awake = roster.all().filter(e => e.awake && !e.gone);
    for (const vault of this.#vaults) {
      const isOpen = distanceTo(vault.tunnel, marble) < NEAR || awake.some(e => distanceTo(vault.tunnel, e) === 0);
      vault.seen += ((isOpen ? FADED : 1) - vault.seen) * (1 - Math.exp(-QUICK * dt));
      const { material } = vault.mesh;
      material.opacity = vault.seen;
      material.depthWrite = vault.seen > 0.95; // or it would cut off what is inside
    }
  }
}
