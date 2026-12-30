// Collects flat coloured faces for the floor and the walls, and makes one mesh shape of them.
import * as THREE from 'three';

/** @typedef {[number, number, number]} Point */

const TEXTURE = 4; // metres one copy of the stone's picture covers

export class Triangles {
  #points = [];
  #colours = [];
  #uv = [];

  /** @param {Point} a @param {Point} b @param {Point} c @param {THREE.Color} colour */
  #add(a, b, c, colour) {
    this.#points.push(...a, ...b, ...c);
    const lies = Math.abs((b[0] - a[0]) * (c[2] - a[2]) - (b[2] - a[2]) * (c[0] - a[0])) > 0.01;
    for (const [x, y, z] of [a, b, c]) {
      this.#colours.push(colour.r, colour.g, colour.b);
      if (lies) this.#uv.push(x / TEXTURE, z / TEXTURE);
      else this.#uv.push((x + z) / TEXTURE, y / TEXTURE); // upright: the picture runs along the wall
    }
  }

  /** Corners so far. */
  get count() {
    return this.#points.length / 3;
  }

  /** Corners in order round the face. @param {Point} a @param {Point} b @param {Point} c @param {Point} d @param {THREE.Color} colour */
  quad(a, b, c, d, colour) {
    this.#add(a, b, c, colour);
    this.#add(a, c, d, colour);
  }

  geometry() {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.#points, 3));
    g.setAttribute('color', new THREE.Float32BufferAttribute(this.#colours, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(this.#uv, 2));
    g.computeVertexNormals();
    return g;
  }
}
