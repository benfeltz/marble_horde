// Collects flat coloured faces for the floor and the walls, and makes one mesh shape of them.
import * as THREE from 'three';

/** @typedef {[number, number, number]} Point */

const TEXTURE = 4; // metres one copy of the stone's picture covers

/** Numbers added one by one, in an array that doubles when it is full: a level has a hundred thousand of them. */
class Numbers {
  #kept = new Float32Array(3 * 2 ** 12);
  count = 0;

  /** @param {number} a @param {number} b */
  pair(a, b) {
    if (this.count + 2 > this.#kept.length) this.#grow();
    this.#kept[this.count++] = a;
    this.#kept[this.count++] = b;
  }

  /** @param {number} a @param {number} b @param {number} c */
  three(a, b, c) {
    if (this.count + 3 > this.#kept.length) this.#grow();
    this.#kept[this.count++] = a;
    this.#kept[this.count++] = b;
    this.#kept[this.count++] = c;
  }

  #grow() {
    const more = new Float32Array(this.#kept.length * 2);
    more.set(this.#kept);
    this.#kept = more;
  }

  /** @param {number} each how many numbers a corner has */
  attribute(each) {
    return new THREE.BufferAttribute(this.#kept.slice(0, this.count), each);
  }
}

export class Triangles {
  #points = new Numbers();
  #colours = new Numbers();
  #uv = new Numbers();

  /** @param {Point} at @param {THREE.Color} colour @param {boolean} lies */
  #corner([x, y, z], { r, g, b }, lies) {
    this.#points.three(x, y, z);
    this.#colours.three(r, g, b);
    if (lies) this.#uv.pair(x / TEXTURE, z / TEXTURE);
    else this.#uv.pair((x + z) / TEXTURE, y / TEXTURE); // upright: the picture runs along the wall
  }

  /** @param {Point} a @param {Point} b @param {Point} c @param {THREE.Color} colour */
  #add(a, b, c, colour) {
    const lies = Math.abs((b[0] - a[0]) * (c[2] - a[2]) - (b[2] - a[2]) * (c[0] - a[0])) > 0.01;
    this.#corner(a, colour, lies);
    this.#corner(b, colour, lies);
    this.#corner(c, colour, lies);
  }

  /** Corners so far. */
  get count() {
    return this.#points.count / 3;
  }

  /** Corners in order round the face. @param {Point} a @param {Point} b @param {Point} c @param {Point} d @param {THREE.Color} colour */
  quad(a, b, c, d, colour) {
    this.#add(a, b, c, colour);
    this.#add(a, c, d, colour);
  }

  geometry() {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', this.#points.attribute(3));
    g.setAttribute('color', this.#colours.attribute(3));
    g.setAttribute('uv', this.#uv.attribute(2));
    g.computeVertexNormals();
    return g;
  }
}
