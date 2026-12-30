// Draws the rival: black glass with fire in its cracks, eyes that watch you, and whatever it wears. Looks only.
import * as THREE from 'three';
import { CLS } from '../classes/table.js';
import { Ball } from '../marble/ball.js';
import { START_RADIUS } from '../marble/marble.js';
import { Outfit } from '../marble/outfit.js';
import { gearOf } from '../wardrobe/marble-stage.js';
import { rival } from './rival.js';

const CRACKS = 15;

/** Over the usual stripes: black, a band in the colour of its class, and cracks that glow. @param {THREE.CanvasTexture} skin @param {string} colour */
function paintGlass(skin, colour) {
  const canvas = /** @type {HTMLCanvasElement} */ (skin.image);
  const { width, height } = canvas;
  const x = canvas.getContext('2d');
  x.fillStyle = '#1b1324';
  x.fillRect(0, 0, width, height);
  x.fillStyle = colour;
  x.fillRect(0, height * 0.44, width, height * 0.12);
  x.lineJoin = 'round';
  for (let i = 0; i < CRACKS; i++) {
    let [a, b] = [Math.random() * width, Math.random() * height];
    x.beginPath();
    x.moveTo(a, b);
    for (let k = 0; k < 4; k++) x.lineTo((a += Math.random() * 34 - 17), (b += Math.random() * 30 - 15));
    x.strokeStyle = '#ff5a14';
    x.lineWidth = 3.5;
    x.stroke();
    x.strokeStyle = '#ffd27a';
    x.lineWidth = 1.2;
    x.stroke();
  }
  skin.needsUpdate = true;
}

/** Half a disc, cut off at a slant: an angry eye. @param {number} side */
function newEye(side) {
  const eye = new THREE.CircleGeometry(0.15, 18, Math.PI, Math.PI).scale(1, 1.35, 1).rotateZ(side * 0.42);
  const mesh = new THREE.Mesh(eye, new THREE.MeshBasicMaterial({ color: '#ffe08a', side: THREE.DoubleSide }));
  mesh.position.set(side * 0.21, 0.16, 0.6);
  mesh.rotation.x = -0.25;
  return mesh;
}

export class RivalArt {
  #ball;
  #outfit;
  #eyes = new THREE.Group();
  #bubble;
  #yaw = 0;
  #last = 0; // when it was drawn
  /** @type {Readonly<import('../../types/duel').Character> | null} */
  #who = null;

  /** @param {THREE.Scene} scene @param {any} closet */
  constructor(scene, closet) {
    this.#ball = new Ball(scene, START_RADIUS);
    this.#outfit = new Outfit(scene, this.#ball, closet);
    this.#eyes.add(newEye(-1), newEye(1));
    const glass = { color: '#7fa0ff', transparent: true, opacity: 0.32, depthWrite: false };
    this.#bubble = new THREE.Mesh(new THREE.SphereGeometry(1, 24, 16), new THREE.MeshBasicMaterial(glass));
    scene.add(this.#eyes, this.#bubble);
  }

  /** @param {boolean} isShown */
  #show(isShown) {
    const { head, middle } = this.#outfit.groups;
    for (const thing of [this.#ball.mesh, this.#eyes, head, middle]) thing.visible = isShown;
    this.#bubble.visible = isShown && rival.shield > 0;
  }

  /** @param {{x: number, z: number}} you whom it watches @param {number} time */
  draw(you, time) {
    const { who } = rival;
    this.#show(!!who && rival.hearts > 0);
    if (!who) return;
    if (this.#who !== who) paintGlass(this.#ball.skin, CLS[who.cls].col);
    this.#who = who;
    const size = rival.radius / START_RADIUS;
    this.#ball.resize(rival.radius);
    this.#ball.roll(rival, rival.radius, Math.min(0.05, Math.max(0, time - this.#last)));
    this.#last = time;
    this.#ball.moveTo(rival.x, rival.y, rival.z);
    this.#ball.glow = this.#glow(time);
    this.#watch(you, size);
    this.#bubble.position.set(rival.x, rival.y, rival.z);
    this.#bubble.scale.setScalar(rival.radius * 1.35);
    const look = { hat: who.hat, gear: gearOf({ back: who.back }), cls: who.cls, colour: CLS[who.cls].col };
    this.#outfit.draw(/** @type {any} */ ({ ...rival, air: false }), look, { time, size, glow: 0 });
  }

  /** White-hot when hit, throbbing while it takes aim, blinking while nothing can hurt it. @param {number} time */
  #glow(time) {
    if (rival.flash > 0) return 2.2;
    if (rival.mind.doing === 'aim') return 0.3 + 0.25 * Math.sin(time * 30);
    if (rival.safe > 0) return Math.floor(time * 10) % 2 ? 0.5 : 0;
    return rival.mind.doing === 'charge' ? 0.4 : 0.02;
  }

  /** @param {{x: number, z: number}} you @param {number} size */
  #watch(you, size) {
    const turn = Math.atan2(you.x - rival.x, you.z - rival.z) - this.#yaw;
    this.#yaw += Math.atan2(Math.sin(turn), Math.cos(turn)) * 0.2;
    this.#eyes.position.set(rival.x, rival.y, rival.z);
    this.#eyes.rotation.y = this.#yaw;
    this.#eyes.scale.setScalar(size * 1.02);
  }
}
