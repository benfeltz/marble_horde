// Draws the treasure chests: painted, or built from boxes if the picture didn't load.
import * as THREE from 'three';
import { TINT } from '../enemies/tints.js';
import { SpriteSheet } from '../sprites.js';
import { views } from './chests.js';

const FALLBACKS = 2; // chests a floor can have

export class ChestArt {
  #shown;
  #models;
  #wood = new THREE.MeshLambertMaterial({ color: '#9a5b22' });
  #gold = new THREE.MeshLambertMaterial({ color: '#ffb800', emissive: '#a86f00', emissiveIntensity: 0.5 });
  /** @type {SpriteSheet | null} */
  sheet = null;

  /** @param {{scene: THREE.Scene, camera: THREE.Camera, assets: any, shadow: (x: number, z: number, r: number) => void}} shown */
  constructor(shown) {
    this.#shown = shown;
    const band = new THREE.MeshLambertMaterial({ color: '#1f1a45' });
    this.#models = Array.from({ length: FALLBACKS }, () => newModel(shown.scene, this.#wood, band));
  }

  /** Once the picture has loaded. */
  dress() {
    const texture = this.#shown.assets.texture('sprite.chests');
    if (!texture || this.sheet) return;
    this.sheet = new SpriteSheet(texture, 4, 1, 8);
    this.#shown.scene.add(this.sheet.mesh);
  }

  /** @param {number} time @param {boolean} isShown false on the title page */
  draw(time, isShown) {
    const chests = isShown ? views() : [];
    if (this.sheet) this.#paint(chests, time);
    else this.#models.forEach((model, i) => this.#pose(model, chests[i], time));
  }

  /** It breathes when you may open it, and wobbles as it opens. */
  #paint(chests, time) {
    const { camera, shadow } = this.#shown;
    this.sheet.begin();
    for (const c of chests) {
      const wobble = c.open
        ? 0.28 * Math.exp(-c.open * 6) * Math.sin(c.open * 22)
        : c.shut
          ? 0
          : 0.05 * Math.sin(time * 6);
      const k = (c.gold ? 3.1 : 2.6) * (1 + wobble);
      const picture = (c.gold ? 2 : 0) + (c.open ? 1 : 0);
      this.sheet.add(picture, 0, c.x, c.y, c.z, k, k, camera.quaternion, 0, TINT.turret, c.shut ? 0.45 : 0);
      shadow(c.x, c.z, k * 0.42);
    }
    this.sheet.end();
  }

  #pose({ whole, box, lid, top }, c, time) {
    whole.visible = !!c;
    if (!c) return;
    box.material = top.material = c.gold ? this.#gold : this.#wood;
    whole.position.set(c.x, c.y, c.z);
    whole.rotation.y = Math.PI / 4;
    whole.scale.setScalar((c.gold ? 1.25 : 1) * (c.shut || c.open ? 1 : 1 + 0.05 * Math.sin(time * 6)));
    lid.rotation.x = c.open ? -Math.min(1.9, c.open * 7) : 0;
  }
}

function newModel(scene, wood, band) {
  const whole = new THREE.Group();
  const lid = new THREE.Group();
  const box = new THREE.Mesh(new THREE.BoxGeometry(2, 1, 1.4).translate(0, 0.5, 0), wood);
  const half = new THREE.CylinderGeometry(0.7, 0.7, 2, 12, 1, false, 0, Math.PI);
  const top = new THREE.Mesh(half.rotateZ(Math.PI / 2).rotateX(-Math.PI / 2).translate(0, 0, 0.7), wood); // prettier-ignore
  for (const x of [-0.6, 0.6])
    box.add(new THREE.Mesh(new THREE.BoxGeometry(0.2, 1.04, 1.46).translate(x, 0.5, 0), band));
  box.add(new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.4, 0.12).translate(0, 0.85, 0.74), band));
  lid.position.set(0, 1, -0.7);
  lid.add(top);
  whole.add(box, lid);
  box.castShadow = top.castShadow = true;
  whole.visible = false;
  scene.add(whole);
  return { whole, box, lid, top };
}
