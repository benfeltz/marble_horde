// Your marble with what it wears, on a small stage of its own, for the pages that show it. Drag to spin it.
import * as THREE from 'three';
import { CALM } from '../flags.js';
import { Gear, Rack, frame } from './gear.js';
import { SLOTS } from './packs.js';

/** What is on, by slot. @typedef {Record<string, string | null | undefined>} Look */
/** Whose marble it is. @typedef {{cls: string, colour: string}} Who */
/** `yaw`: how far it is turned, radians. `far`, `aim`: how far away you look from, and how high above its middle, metres. @typedef {{yaw: number, far: number, aim: number}} View */

const IDLE = CALM ? 0 : 0.5; // radians a second, by itself
const PER_PIXEL = 0.012; // radians
const REST = 2; // seconds after you let go before it turns by itself again
const SLOWS = 1.6; // how soon a spin dies down, per second
const START = 0.45;
const LEAN = 0.1;
const SETTLE = 70; // steps for cloth to hang still, for a picture
const AIR = { v: 0.3, k: 1, floor: () => -9, wind: 26, trim: 0.55 };

/** The things worn besides the hat, for Gear. @param {Look} look */
export const gearOf = look => Object.keys(SLOTS).filter(s => s !== 'hat' && look[s]).map(s => look[s]); // prettier-ignore

function newStage(skin, closet) {
  const scene = new THREE.Scene();
  const sun = new THREE.DirectionalLight('#fff3d6', 2.6);
  sun.position.set(-2, 4, 4);
  const ball = new THREE.Mesh(
    new THREE.SphereGeometry(0.6, 40, 28),
    new THREE.MeshStandardMaterial({ map: skin, roughness: 0.25, metalness: 0.1 }),
  );
  const up = new THREE.Group();
  const top = new THREE.Group();
  top.position.y = 0.4;
  up.add(top);
  scene.add(sun, new THREE.HemisphereLight('#ffffff', '#a58be0', 2), ball, up);
  const camera = new THREE.PerspectiveCamera(26, 1, 0.1, 20);
  return { scene, camera, ball, up, hats: new Rack(top, closet), gear: new Gear(up, scene, ball, closet) };
}

export class MarbleStage {
  #closet;
  #skin;
  /** @type {ReturnType<typeof newStage> | null} */
  #set = null;
  /** @type {THREE.WebGLRenderer | null} */
  #renderer = null;
  #yaw = START;
  #spin = IDLE; // radians a second
  #rest = 0; // seconds left of standing still
  #isHeld = false;
  #last = 0;
  #tall = 0;

  /** `skin`: the marble's own striped picture. @param {{closet: import('./packs.js').Closet, skin: THREE.Texture}} what */
  constructor({ closet, skin }) {
    this.#closet = closet;
    this.#skin = skin;
  }

  get isOpen() {
    return !!this.#renderer;
  }

  /** Without a second drawing surface there is no marble, and the page works without it. @param {HTMLElement} holder */
  open(holder) {
    if (this.#renderer) return;
    try {
      this.#renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, preserveDrawingBuffer: true });
    } catch {
      return;
    }
    this.#renderer.domElement.setAttribute('aria-hidden', 'true');
    holder.prepend(this.#renderer.domElement);
    this.#set ??= newStage(this.#skin, this.#closet);
  }

  /** A phone only allows a few of these at once. */
  close() {
    const renderer = this.#renderer;
    this.#renderer = null;
    if (!renderer) return;
    renderer.dispose();
    renderer.forceContextLoss();
    renderer.domElement.remove();
  }

  /** Once: drag here to spin it. @param {HTMLElement} holder */
  listen(holder) {
    let from = 0;
    let when = 0;
    holder.addEventListener('pointerdown', e => {
      if (/** @type {HTMLElement} */ (e.target).closest('button, input')) return;
      [from, when] = [e.clientX, e.timeStamp];
      this.#isHeld = true;
      this.#spin = 0;
      holder.setPointerCapture(e.pointerId);
    });
    holder.addEventListener('pointermove', e => {
      if (!this.#isHeld) return;
      const turned = (e.clientX - from) * PER_PIXEL;
      const seconds = Math.max(0.004, (e.timeStamp - when) / 1000);
      this.#yaw += turned;
      this.#spin += (turned / seconds - this.#spin) * 0.4;
      [from, when] = [e.clientX, e.timeStamp];
    });
    const letGo = e => {
      if (!this.#isHeld) return;
      this.#isHeld = false;
      this.#rest = REST;
      if (e.timeStamp - when > 80) this.#spin = 0; // it was held still first
    };
    for (const n of ['pointerup', 'pointercancel']) holder.addEventListener(n, letGo);
  }

  /** Turn it to show a side. @param {number} [yaw] */
  face(yaw = START) {
    this.#yaw = yaw;
    this.#spin = 0;
    this.#rest = 1.5;
  }

  /** The next picture, as large as its holder. @param {number} now milliseconds @param {Look} look @param {Who} who @param {{far: number, aim: number}} from */
  draw(now, look, who, { far, aim }) {
    const canvas = this.#renderer?.domElement;
    const { clientWidth: w = 0, clientHeight: h = 0 } = canvas?.parentElement ?? {};
    const dt = Math.min(0.05, (now - (this.#last || now)) / 1000);
    this.#last = now;
    if (!this.#renderer || !h) return;
    this.#turn(dt);
    this.#renderer.setPixelRatio(Math.min(2, devicePixelRatio || 1));
    this.#renderer.setSize(w, h, false);
    this.#dress(look, who, this.#yaw);
    this.#set.gear.tick({ ...AIR, t: now / 1000, dt });
    this.#tall += (this.#set.hats.top - this.#tall) * Math.min(1, dt * 8);
    this.#shoot(frame(this.#tall, far, aim, 1), this.#yaw, w / h);
  }

  /** A square picture of it standing still, or '' if it can't be made. @param {number} size pixels @param {Look} look @param {Who} who @param {View} view */
  picture(size, look, who, { yaw, far, aim }) {
    if (!this.#renderer) return '';
    this.#renderer.setPixelRatio(1);
    this.#renderer.setSize(size, size, false);
    this.#dress(look, who, yaw);
    for (let i = 0; i < SETTLE; i++) this.#set.gear.tick({ ...AIR, t: i / 60, dt: 1 / 60 });
    this.#shoot(frame(this.#set.hats.top, far, aim), yaw, 1);
    return this.#renderer.domElement.toDataURL();
  }

  #turn(dt) {
    if (this.#isHeld) return;
    this.#rest = Math.max(0, this.#rest - dt);
    this.#yaw += this.#spin * dt;
    this.#spin += ((this.#rest ? 0 : IDLE) - this.#spin) * Math.min(1, dt * SLOWS);
  }

  /** @param {Look} look @param {Who} who @param {number} yaw */
  #dress(look, { cls, colour }, yaw) {
    const { gear, hats, up } = this.#set;
    gear.set(gearOf(look), cls, colour);
    up.rotation.set(LEAN, yaw, 0, 'YXZ');
    hats.set(look.hat, cls, colour);
  }

  /** @param {number[]} from how far away and how high @param {number} yaw @param {number} wide */
  #shoot([far, aim], yaw, wide) {
    const { scene, camera, ball } = this.#set;
    ball.rotation.set(0.25, 0.5 + yaw, 0.2);
    camera.aspect = wide;
    camera.updateProjectionMatrix();
    camera.position.set(0, 1.5, far);
    camera.lookAt(0, aim, 0);
    this.#renderer.render(scene, camera);
  }
}
