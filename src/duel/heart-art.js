// Draws the Heart of the Mountain while it waits for you: the same stone you carry afterwards, on fire, in a pool of its own light. Looks only.
import * as THREE from 'three';
import { SpriteSheet } from '../sprites.js';
import { ITEMS } from '../wardrobe/packs.js';
import { ground } from '../world/level.js';
import { HEART, heart } from './heart.js';

const BLAZE = new THREE.Color('#ff5a1e'); // out here it lights up the dark; inside a marble the glass does that
const BIG = 3.9; // times as big as inside a marble
const [FACING, LEANS] = [Math.PI / 4, 0.6]; // radians, towards the camera, which never turns
const POOL = 9; // metres across
const [FRAMES, A_SECOND] = [4, 9]; // pictures of the flames, and how many it shows
/** The flames, behind the stone so it stays clear: metres to the right and up from its middle, wide and high, and which picture they start at. */
const FLAMES = [[0, -0.7, 4, 5, 0], [-1.25, -0.7, 2.3, 3.3, 1.7], [1.25, -0.7, 2.3, 3.4, 3.1]]; // prettier-ignore
const BEHIND = 0.7; // metres

const poolShader = {
  vertexShader:
    'varying vec2 at;void main(){at=uv*2.-1.;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
  fragmentShader:
    'varying vec2 at;uniform float bright;void main(){float d=max(0.,1.-length(at));gl_FragColor=vec4(1.,.36,.08,d*d*bright);}',
};

export class HeartArt {
  #closet;
  #assets;
  /** Once their picture is there. @type {SpriteSheet | null} */
  #flames = null;
  #group = new THREE.Group();
  #stone = new THREE.Group();
  #pool;
  #at = new THREE.Vector3();
  /** @type {THREE.MeshStandardMaterial[]} */
  #fires = [];

  /** @param {THREE.Object3D} group @param {{closet: any, assets: any}} from */
  constructor(group, { closet, assets }) {
    this.#closet = closet;
    this.#assets = assets;
    const look = { ...poolShader, uniforms: { bright: { value: 0 } }, transparent: true, depthWrite: false };
    this.#pool = new THREE.Mesh(
      new THREE.PlaneGeometry(POOL, POOL).rotateX(-Math.PI / 2),
      new THREE.ShaderMaterial(look),
    );
    this.#group.add(this.#stone, this.#pool);
    group.add(this.#group);
  }

  /** Its mesh and its fire, once they have loaded. Never while drawing. */
  async load() {
    await Promise.all([this.#loadStone(), this.#loadFlames()]);
  }

  async #loadFlames() {
    await this.#assets.preload(['sprite.flames']);
    const picture = this.#assets.texture('sprite.flames');
    if (!picture || this.#flames) return;
    this.#flames = new SpriteSheet(picture, FRAMES, 1, FLAMES.length);
    this.#group.add(this.#flames.mesh);
  }

  async #loadStone() {
    if (this.#stone.children.length) return;
    await this.#closet.load([HEART]);
    const item = ITEMS[HEART];
    const mesh = item && !this.#stone.children.length && this.#closet.model(item, item.mesh, '#ffffff');
    if (!mesh) return;
    mesh.traverse(part => {
      if (part.material?.name !== 'ember') return;
      part.material = part.material.clone();
      part.material.emissive.copy(BLAZE);
      this.#fires.push(part.material);
    });
    this.#stone.add(mesh);
  }

  /** @param {number} time @param {THREE.Quaternion} facing the camera */
  #burn(time, facing) {
    if (!this.#flames) return;
    const { x, y, z } = heart;
    const at = this.#at;
    this.#flames.begin();
    for (const [right, up, wide, high, from] of FLAMES) {
      const flicker = 1 + 0.06 * Math.sin(time * 7 + from * 2);
      at.set(right, up, -BEHIND).applyQuaternion(facing);
      const frame = Math.floor(time * A_SECOND + from) % FRAMES;
      this.#flames.add(frame, 0, x + at.x, y + at.y, z + at.z, wide, high * flicker, facing);
    }
    this.#flames.end();
  }

  /** @param {number} time seconds; the same every frame for people who want less motion @param {THREE.Quaternion} facing the camera */
  draw(time, facing) {
    this.#group.visible = heart.isOut;
    if (!heart.isOut) return;
    const { x, y, z } = heart;
    const beat = 0.5 + 0.5 * Math.sin(time * 5);
    this.#stone.position.set(x, y, z);
    this.#stone.rotation.set(-LEANS, FACING + Math.sin(time * 1.3) * 0.4, 0, 'YXZ');
    this.#stone.scale.setScalar(BIG * (1 + 0.06 * beat));
    for (const fire of this.#fires) fire.emissiveIntensity = 0.3 + 0.3 * beat;
    this.#burn(time, facing);
    this.#pool.position.set(x, ground(x, z).h + 0.06, z);
    this.#pool.material.uniforms.bright.value = 0.75 + 0.25 * beat;
  }
}
