// What you look through: the camera that follows the marble without ever turning, the lights, and drawing the picture.
import * as THREE from 'three';
import { clamp, rnd } from '../util.js';

const SLOPE = 0.7071;
/** How far ahead of the marble it looks, in seconds of rolling, how much further down the track, and how far away it stays. */
const ROLLING = { ahead: 0.22, down: 0, width: 15, farthest: 50 };
const RACING = { ahead: 0.38, down: 1, width: 17.5, farthest: 56 };
/** Further away, and looking between you and the rival. */
const DUELLING = { ahead: 0.12, down: 0, width: 19, farthest: 62 };
const BETWEEN = 0.35; // of the way to the rival
const NEAREST = 30;
const [SUN, SKY] = [0.8, 0.85]; // how bright, in the dungeon

/** Dim and cool. Warmth comes from the torches (stored in the stone, see scenery/stone.js) and from the small lamp on the marble. */
function makeSun() {
  const sun = new THREE.DirectionalLight('#b9bcff', SUN);
  sun.castShadow = true;
  sun.shadow.mapSize.set(1024, 1024);
  Object.assign(sun.shadow.camera, { left: -20, right: 20, top: 20, bottom: -20, near: 1, far: 80 });
  sun.shadow.normalBias = 0.06;
  return sun;
}

export class View {
  #sun;
  #lamp;
  #sky = new THREE.HemisphereLight('#a5a0ea', '#4a3468', SKY);
  #look = new THREE.Vector3(0, 2, 0);
  #want = new THREE.Vector3();
  #distance = 45;

  /** @param {HTMLCanvasElement} canvas */
  constructor(canvas) {
    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
    this.renderer.setPixelRatio(Math.min(devicePixelRatio || 1, 2));
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.scene = new THREE.Scene();
    this.camera = new THREE.PerspectiveCamera(35, 1, 1, 200);
    this.#lamp = new THREE.PointLight('#fff1d8', 30, 9, 1.6);
    this.#sun = makeSun();
    this.scene.add(this.#lamp, this.#sky, this.#sun, this.#sun.target);
    addEventListener('resize', () => this.#fit());
    this.#fit();
  }

  #fit() {
    this.renderer.setSize(innerWidth, innerHeight, false);
    this.camera.aspect = innerWidth / innerHeight;
    this.camera.updateProjectionMatrix();
  }

  /** The middle of the picture, and how far away the camera is: the view into the void moves with them. */
  get middle() {
    return this.#look;
  }
  get distance() {
    return this.#distance;
  }

  /** Look here at once, instead of gliding over. @param {number} x @param {number} y @param {number} z */
  jumpTo(x, y, z) {
    this.#look.set(x, y, z);
  }

  /** The light that is everywhere: 1 for the dungeon, less for somewhere darker. The marble's own lamp stays as it is. @param {number} share */
  dim(share) {
    this.#sun.intensity = SUN * share;
    this.#sky.intensity = SKY * share;
  }

  /** @param {{x: number, y: number, z: number}} marble */
  moveLamp({ x, y, z }) {
    this.#lamp.position.set(x + 0.8, y + 3, z + 0.8);
  }

  /** `ground`: height of the floor under the marble. `shake`: metres. The shaking draws from the run's own random numbers. @param {import('../../types/run').Marble} marble @param {{ground: number, speed: number, isRacing: boolean, shake: number, rival?: {x: number, z: number} | null}} now */
  follow(marble, { ground, speed, isRacing, shake, rival }) {
    const { ahead, down, width, farthest } = rival ? DUELLING : isRacing ? RACING : ROLLING;
    const height = ground + clamp(marble.y - ground, 0, 5) * 0.5;
    this.#want.set(marble.x + marble.vx * ahead + 2.6 * down, height - 1.2 * down, marble.z + marble.vz * ahead + 2.6 * down); // prettier-ignore
    if (rival) this.#want.lerp(new THREE.Vector3(rival.x, height, rival.z), BETWEEN);
    const look = this.#look.lerp(this.#want, 0.09);
    const back = clamp(width / (0.63 * this.camera.aspect), NEAREST, farthest) * (1 + Math.min(speed, 20) * 0.006);
    this.#distance += (back - this.#distance) * 0.05;
    const far = this.#distance;
    this.camera.position.set(look.x + far * 0.5 + rnd(-shake, shake), look.y + far * SLOPE + rnd(-shake, shake), look.z + far * 0.5); // prettier-ignore
    this.camera.lookAt(look);
    this.#sun.target.position.copy(look);
    this.#sun.position.set(look.x - 14, look.y + 30, look.z + 8);
  }

  draw() {
    this.renderer.render(this.scene, this.camera);
  }
}
