// The marble you see: striped, so you can see it roll. Where it goes is decided elsewhere.
import * as THREE from 'three';

const [WIDE, HIGH] = [256, 128]; // pixels of its skin

function newSkin() {
  const canvas = document.createElement('canvas');
  Object.assign(canvas, { width: WIDE, height: HIGH });
  const skin = new THREE.CanvasTexture(canvas);
  skin.colorSpace = THREE.SRGBColorSpace;
  return skin;
}

/** How brightly it glows: flickering in a rush, blinking while it can't be hurt, warm when fast enough to smash. @param {{time: number, isRushing: boolean, isBlinking: boolean, isFast: boolean}} now */
export function glowOf({ time, isRushing, isBlinking, isFast }) {
  if (isRushing) return 0.8 + 0.3 * Math.sin(time * 25);
  if (isBlinking) return 1.2;
  return isFast ? 0.45 : 0;
}

export class Ball {
  #skin = newSkin();
  #material;
  #mesh;
  #radius;
  #axis = new THREE.Vector3();
  #turn = new THREE.Quaternion();

  /** @param {THREE.Scene} scene @param {number} radius metres, without upgrades */
  constructor(scene, radius) {
    this.#radius = radius;
    this.paint('#2447e0');
    const look = { map: this.#skin, roughness: 0.25, metalness: 0.1, emissive: '#f0364f', emissiveIntensity: 0 };
    this.#material = new THREE.MeshStandardMaterial(look);
    this.#mesh = new THREE.Mesh(new THREE.SphereGeometry(radius, 32, 20), this.#material);
    this.#mesh.castShadow = true;
    this.#mesh.renderOrder = 3;
    scene.add(this.#mesh);
  }

  /** What it wears hangs on this. */
  get mesh() {
    return this.#mesh;
  }
  /** Its picture, for others that look like it. */
  get skin() {
    return this.#skin;
  }
  get glow() {
    return this.#material.emissiveIntensity;
  }
  set glow(amount) {
    this.#material.emissiveIntensity = amount;
  }

  /** In a class's colour, with a white band and golden stripes. @param {string} colour */
  paint(colour) {
    const x = this.#skin.image.getContext('2d');
    x.fillStyle = colour;
    x.fillRect(0, 0, WIDE, HIGH);
    x.fillStyle = '#fff';
    x.fillRect(0, 52, WIDE, 24);
    x.fillStyle = '#ffc531';
    for (let i = 0; i < 4; i++) x.fillRect(i * 64 + 8, 0, 16, HIGH);
    this.#skin.needsUpdate = true;
  }

  /** @param {number} radius metres now */
  resize(radius) {
    this.#mesh.scale.setScalar(radius / this.#radius);
  }

  /** Turn as far as it went. @param {{vx: number, vz: number}} marble @param {number} radius @param {number} dt seconds */
  roll({ vx, vz }, radius, dt) {
    const v = Math.hypot(vx, vz);
    if (v <= 0.01) return;
    this.#axis.set(vz / v, 0, -vx / v);
    this.#mesh.quaternion.premultiply(this.#turn.setFromAxisAngle(this.#axis, (v * dt) / radius));
  }

  moveTo(x, y, z) {
    this.#mesh.position.set(x, y, z);
  }
  /** Only how it looks: pulled aside by a web, sunk in mud. */
  shift(x, y, z) {
    this.#mesh.position.x += x;
    this.#mesh.position.y += y;
    this.#mesh.position.z += z;
  }
}
