// Draws the Heart of the Mountain while it waits for you: the same stone you carry afterwards, turning in a pool of its own light. Looks only.
import * as THREE from 'three';
import { ITEMS } from '../wardrobe/packs.js';
import { ground } from '../world/level.js';
import { heart } from './heart.js';

export const HEART = 'heart'; // the item's id
const BIG = 2.4; // times as big as inside a marble
const POOL = 4.5; // metres across

const poolShader = {
  vertexShader:
    'varying vec2 at;void main(){at=uv*2.-1.;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
  fragmentShader:
    'varying vec2 at;uniform float bright;void main(){float d=max(0.,1.-length(at));gl_FragColor=vec4(1.,.36,.08,d*d*bright);}',
};

export class HeartArt {
  #closet;
  #group = new THREE.Group();
  #stone = new THREE.Group();
  #pool;

  /** @param {THREE.Object3D} group @param {any} closet */
  constructor(group, closet) {
    this.#closet = closet;
    const look = { ...poolShader, uniforms: { bright: { value: 0 } }, transparent: true, depthWrite: false };
    this.#pool = new THREE.Mesh(
      new THREE.PlaneGeometry(POOL, POOL).rotateX(-Math.PI / 2),
      new THREE.ShaderMaterial(look),
    );
    this.#group.add(this.#stone, this.#pool);
    group.add(this.#group);
  }

  /** Its mesh, once it has loaded. Before you play, never while drawing. */
  async load() {
    if (this.#stone.children.length) return;
    await this.#closet.load([HEART]);
    const item = ITEMS[HEART];
    const mesh = item && !this.#stone.children.length && this.#closet.model(item, item.mesh, '#ffffff');
    if (mesh) this.#stone.add(mesh);
  }

  /** @param {number} time seconds; the same every frame for people who want less motion */
  draw(time) {
    this.#group.visible = heart.isOut;
    if (!heart.isOut) return;
    const { x, y, z } = heart;
    const beat = 0.5 + 0.5 * Math.sin(time * 5);
    this.#stone.position.set(x, y, z);
    this.#stone.rotation.y = Math.PI / 4 + Math.sin(time * 1.3) * 0.7; // always more or less facing you
    this.#stone.scale.setScalar(BIG * (1 + 0.06 * beat));
    this.#pool.position.set(x, ground(x, z).h + 0.06, z);
    this.#pool.material.uniforms.bright.value = 0.6 + 0.3 * beat;
  }
}
