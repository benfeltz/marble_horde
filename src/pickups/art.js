// Draws gems, coins and power-ups. Painted ones share one sheet and one draw call; without the sheet there are simple shapes.
import * as THREE from 'three';
import { SpriteSheet } from '../sprites.js';
import { clamp } from '../util.js';
import { ground } from '../world/level.js';
import * as coins from './coins.js';
import * as gems from './gems.js';
import { asCss, drawnIcon, paintedIcon } from './icons.js';
import { LIFE } from './flight.js';
import * as powerups from './powerups.js';

const { POWERUPS } = powerups;
const KINDS = Object.keys(POWERUPS);
const PLACES = 6; // power-ups drawn at once
const ROW = { powerup: 0, gem: 1, coin: 2 }; // of the sheet
const COLD = new THREE.Color('#1f8dff'); // these two push the ice and the gems away from blue and purple stone
const GEM = new THREE.Color('#ff35e0');
const UP = new THREE.Vector3(0, 1, 0);
const at = new THREE.Object3D();
const spot = new THREE.Vector3();
const slope = new THREE.Vector3();
const colour = new THREE.Color();

/** How far a gem or coin has shrunk: it flickers in its last three seconds. */
const flicker = (b, low, high) => (!b.lie && b.t > LIFE - 3 && !b.go ? (Math.floor(b.t * 8) % 2 ? low : high) : 1);
const bob = (b, phase, height) => (b.go ? 0 : Math.sin(phase) * height);

export class PickupArt {
  #shown;
  #coins;
  #gems;
  #icons;
  #sprites;
  #hasCoins = false; // not if a browser still holds the sheet from before there were coins
  /** @type {SpriteSheet | null} */
  sheet = null;

  /** @param {{scene: THREE.Scene, camera: THREE.Camera, assets: any, shadow: (x: number, z: number, r: number) => void, markers: HTMLElement[]}} shown `markers`: pinned to the edge of the screen for what is off it */
  constructor(shown) {
    this.#shown = shown;
    const { scene } = shown;
    const disc = new THREE.CylinderGeometry(0.34, 0.34, 0.1, 18).rotateX(Math.PI / 2);
    this.#coins = many(scene, disc, { color: '#ffc531', emissive: '#b87400' }, coins.MAX_COINS);
    this.#gems = many(
      scene,
      new THREE.OctahedronGeometry(0.3),
      { color: '#7a2cf0', emissive: '#7a2cf0' },
      gems.MAX_GEMS,
    );
    this.#icons = Object.fromEntries(KINDS.map(k => [k, newIcon(k)]));
    this.glow = newGlow(scene);
    this.#sprites = Array.from({ length: PLACES }, () => {
      const sprite = new THREE.Sprite(this.#icons.rush.material);
      sprite.visible = false;
      sprite.renderOrder = 4;
      scene.add(sprite);
      return sprite;
    });
  }

  /** Once the painted sheet has loaded. */
  dress() {
    const { assets, scene } = this.#shown;
    const texture = assets.texture('sprite.pickups');
    if (!texture || this.sheet) return;
    const { image } = texture;
    const rows = Math.round((4 * image.height) / image.width);
    this.#hasCoins = rows > ROW.coin;
    this.sheet = new SpriteSheet(texture, 4, rows, gems.MAX_GEMS + coins.MAX_COINS + PLACES);
    scene.add(this.sheet.mesh);
    for (const k of KINDS) this.#icons[k].css = asCss(paintedIcon(k, image));
  }

  /** @param {number} time @param {boolean} isOn false once the run is over */
  draw(time, isOn) {
    this.sheet?.begin();
    this.#drawPowerups(isOn);
    this.#drawCoins(time);
    this.#drawGems();
    this.sheet?.end();
  }

  /* ---------- Power-ups ---------- */

  #drawPowerups(isOn) {
    const list = powerups.views();
    this.glow.count = 0;
    this.#sprites.forEach((sprite, i) => {
      const d = list[i];
      const marker = this.#shown.markers[i];
      sprite.visible = !!d && !(d.t > d.life - 3 && Math.floor(d.t * 7) % 2 === 1);
      if (!d || !isOn) {
        marker.hidden = true;
        return;
      }
      sprite.material = this.#icons[d.kind].material;
      sprite.scale.setScalar(2 * Math.min(1, d.t * 4 + 0.05));
      sprite.position.set(d.x, d.y + 1.4 + Math.sin(d.t * 4) * 0.18, d.z);
      if (this.sheet && sprite.visible) this.#paint(d, sprite.position);
      this.#mark(marker, d.kind, sprite);
      if (this.sheet) sprite.visible = false;
    });
    if (!this.glow.count) return;
    this.glow.instanceMatrix.needsUpdate = true;
    this.glow.instanceColor.needsUpdate = true;
  }

  /** Its picture, breathing and swaying, over a light on the floor. */
  #paint(d, position) {
    const { camera, shadow } = this.#shown;
    const size = 2.1 * Math.min(1, d.t * 4 + 0.05);
    const breath = 1 + 0.05 * Math.sin(d.t * 4 + 1);
    const cold = d.kind === 'freeze';
    const turn = Math.sin(d.t * 2.3) * 0.1;
    this.sheet.pin(KINDS.indexOf(d.kind), ROW.powerup, position, size / breath, size * breath, camera.quaternion, turn, cold ? COLD : null, cold ? 0.55 : 0); // prettier-ignore
    const g = ground(d.x, d.z);
    slope.set(-g.gx, 1, -g.gz).normalize();
    at.position.set(d.x, g.h, d.z).addScaledVector(slope, 0.12);
    at.quaternion.setFromUnitVectors(UP, slope);
    at.scale.setScalar(2.1 + 0.2 * Math.sin(d.t * 4));
    at.updateMatrix();
    this.glow.setMatrixAt(this.glow.count, at.matrix);
    this.glow.setColorAt(this.glow.count++, colour.set(POWERUPS[d.kind].glow));
    shadow(d.x, d.z, 0.5);
  }

  /** Off screen: its icon at the edge, with an arrow that way. */
  #mark(marker, kind, sprite) {
    const [w, h] = [innerWidth, innerHeight];
    spot.copy(sprite.position).project(this.#shown.camera);
    const x = ((spot.x + 1) / 2) * w;
    const y = ((1 - spot.y) / 2) * h;
    const isOff = x < 10 || x > w - 10 || y < 10 || y > h - 60;
    marker.hidden = !isOff || !sprite.visible;
    if (!isOff) return;
    const X = clamp(x, 42, w - 42);
    const Y = clamp(y, 190, h - 190);
    marker.style.backgroundImage = this.#icons[kind].css;
    marker.style.transform = `translate(${X}px,${Y}px)`;
    marker.style.setProperty('--a', Math.atan2(y - Y, x - X) + 'rad');
    marker.style.setProperty('--c', POWERUPS[kind].glow);
  }

  /* ---------- Coins and gems ---------- */

  #drawCoins(time) {
    const list = coins.views();
    if (this.sheet && this.#hasCoins) {
      this.#coins.count = 0;
      const { quaternion } = this.#shown.camera;
      list.forEach((c, i) => {
        const k = 1.05 * flicker(c, 0.5, 0.95);
        spot.set(c.x, c.y + bob(c, time * 4 + i * 0.6, 0.1), c.z);
        this.sheet.pin(Math.floor(time * 8 + i * 0.5) & 3, ROW.coin, spot, k, k, quaternion);
      });
      return;
    }
    fill(this.#coins, list, (c, i) => {
      at.position.set(c.x, c.y, c.z);
      at.rotation.set(0, time * 4 + i * 0.4, 0);
      at.scale.setScalar(flicker(c, 0.5, 0.95));
    });
  }

  #drawGems() {
    const list = gems.views();
    if (this.sheet) {
      this.#gems.count = 0;
      const { quaternion } = this.#shown.camera;
      list.forEach((b, i) => {
        const k = 1.02 * flicker(b, 0.5, 0.95);
        spot.set(b.x, b.y + bob(b, b.t * 5, 0.08), b.z);
        this.sheet.pin(Math.floor(b.t * 9 + i * 1.7) & 3, ROW.gem, spot, k, k, quaternion, 0, GEM, 0.6);
      });
      return;
    }
    fill(this.#gems, list, b => {
      at.position.set(b.x, b.y + bob(b, b.t * 5, 0.08), b.z);
      at.rotation.set(0, b.t * 3, 0);
      at.scale.setScalar(flicker(b, 0.45, 0.9));
    });
  }
}

/** One draw call for up to `max` of the same shape. */
function many(scene, geometry, look, max) {
  const mesh = new THREE.InstancedMesh(
    geometry,
    new THREE.MeshLambertMaterial({ ...look, emissiveIntensity: 0.5 }),
    max,
  );
  mesh.frustumCulled = false;
  mesh.count = 0;
  scene.add(mesh);
  return mesh;
}

/** `place` sets `at` for each. */
function fill(mesh, list, place) {
  mesh.count = Math.min(list.length, mesh.instanceMatrix.count);
  for (let i = 0; i < mesh.count; i++) {
    place(list[i], i);
    at.updateMatrix();
    mesh.setMatrixAt(i, at.matrix);
  }
  mesh.instanceMatrix.needsUpdate = true;
}

function newIcon(kind) {
  const canvas = drawnIcon(kind);
  const map = new THREE.CanvasTexture(canvas);
  map.colorSpace = THREE.SRGBColorSpace;
  return { material: new THREE.SpriteMaterial({ map }), css: asCss(canvas) };
}

/** The coloured light on the floor under a power-up. */
function newGlow(scene) {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 64;
  const x = canvas.getContext('2d');
  const fade = x.createRadialGradient(32, 32, 2, 32, 32, 32);
  fade.addColorStop(0, '#fff');
  fade.addColorStop(0.5, '#777');
  fade.addColorStop(1, '#000');
  x.fillStyle = fade;
  x.fillRect(0, 0, 64, 64);
  const map = new THREE.CanvasTexture(canvas);
  map.colorSpace = THREE.SRGBColorSpace;
  const overFloor = { polygonOffset: true, polygonOffsetFactor: -6, polygonOffsetUnits: -6 };
  const light = { opacity: 0.75, blending: THREE.AdditiveBlending, transparent: true, depthWrite: false };
  const flat = new THREE.PlaneGeometry(2, 2).rotateX(-Math.PI / 2);
  const mesh = new THREE.InstancedMesh(flat, new THREE.MeshBasicMaterial({ map, ...light, ...overFloor }), PLACES);
  mesh.frustumCulled = false;
  mesh.count = 0;
  mesh.renderOrder = 2;
  scene.add(mesh);
  return mesh;
}
