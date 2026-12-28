// Draws the speed pads: chevrons painted on the slope.
import * as THREE from 'three';
import { ground, isSlope, pads } from '../world/level.js';

/** Three arrows per pad, two triangles each half. */
function chevrons() {
  const points = [];
  for (const p of pads()) {
    const at = (along, side) => {
      const x = p.x + (p.ax ? along : side);
      const z = p.z + (p.ax ? side : along);
      return [x, ground(x, z).h + 0.06, z];
    };
    for (const c of [-1.5, -0.3, 0.9]) {
      for (const s of [-1, 1]) {
        const [tip, wing, tail, notch] = [at(c + 0.9, 0), at(c, 1.5 * s), at(c - 0.6, 1.5 * s), at(c + 0.3, 0)];
        points.push(...tip, ...wing, ...tail, ...tip, ...tail, ...notch);
      }
    }
  }
  return new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(points, 3));
}

export class PadArt {
  #mesh = new THREE.Mesh(
    new THREE.BufferGeometry(),
    new THREE.MeshBasicMaterial({
      color: '#ffd35c', transparent: true, depthWrite: false, side: THREE.DoubleSide,
      polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4,
    }), // prettier-ignore
  );

  /** @param {THREE.Scene} scene */
  constructor(scene) {
    this.#mesh.frustumCulled = false;
    this.#mesh.visible = false;
    scene.add(this.#mesh);
  }

  /** Paint this level's. */
  place() {
    this.#mesh.geometry.dispose();
    this.#mesh.geometry = chevrons();
  }

  draw(time) {
    this.#mesh.visible = isSlope();
    this.#mesh.material.opacity = 0.6 + 0.3 * Math.sin(time * 9);
  }
}
