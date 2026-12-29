/**
 * Impact bits: bones, horns, armour, stone chips, dust, sparks and the flash of a hit. Looks only.
 * One pool, one draw call (`sprite.bits`). Has its own random numbers, so turning it off never changes how a run plays out.
 */
import * as THREE from 'three';
import { SpriteSheet } from './sprites.js';

export const BONE = 0, SKULL = 1, HORN = 2, SHARD = 3, PUFF = 4, STONE = 5, STAR = 6, SPARK = 7;
const MAX = 170, G = 26, at = new THREE.Vector3(), right = new THREE.Vector3(), up = new THREE.Vector3(), front = new THREE.Vector3();
let seed = 1; const rnd = (a, b) => (seed = seed * 16807 % 2147483647, a + (b - a) * seed / 2147483647);

export class Bits {
  constructor(texture, scene, floor) { this.sheet = new SpriteSheet(texture, 4, 2, MAX); scene.add(this.sheet.mesh); this.floor = floor; this.all = []; this.power = 1; }
  clear() { this.all.length = 0; }
  #add(b) { if (this.all.length >= MAX) this.all.shift(); this.all.push(b); }
  #many(n) { return Math.round(n * this.power * (this.all.length > MAX * .6 ? .5 : 1)); }       // thins out when the screen is already full
  /** Solid pieces that tumble, bounce once or twice and shrink away. dx,dz is the way the hit was going. */
  chunks(kinds, n, x, y, z, dx, dz, force, size, tint) {
    for (let i = this.#many(n); i--;) this.#add({ c: kinds[Math.floor(rnd(0, kinds.length))], x, y, z, vx: dx * rnd(.3, 1) * force + rnd(-3.5, 3.5), vy: rnd(4, 9), vz: dz * rnd(.3, 1) * force + rnd(-3.5, 3.5), t: 0, T: rnd(.55, .95), s: size * rnd(.75, 1.2), a: rnd(0, 6), w: rnd(-14, 14), solid: true, tint });
  }
  dust(n, x, y, z, spread, size, tint, amount = .8, out = 0) {
    const k = this.#many(n); for (let i = k; i--;) { const a = out ? i / k * 6.283 : rnd(0, 6.283), v = out || rnd(.5, spread); this.#add({ c: PUFF, x: x + Math.cos(a) * .3, y, z: z + Math.sin(a) * .3, vx: Math.cos(a) * v, vy: rnd(.6, 2), vz: Math.sin(a) * v, t: 0, T: rnd(.3, .5), s: size * rnd(.7, 1.15), a: rnd(0, 6), w: rnd(-2, 2), drag: 5, tint, amount }); }
  }
  sparks(n, x, y, z, dx, dz, force, tint) {
    for (let i = this.#many(n); i--;) this.#add({ c: SPARK, x, y, z, vx: dx * force * rnd(.3, 1) + rnd(-6, 6), vy: rnd(2, 9), vz: dz * force * rnd(.3, 1) + rnd(-6, 6), t: 0, T: rnd(.22, .45), s: rnd(.8, 1.4), aim: true, tint });
  }
  flash(x, y, z, size, tint) { if (this.power) this.#add({ c: STAR, x, y, z, vx: 0, vy: 0, vz: 0, t: 0, T: .13, s: size * (.6 + .4 * this.power), a: rnd(0, 6), w: 0, flash: true, tint }); }

  step(dt) {
    for (const b of this.all) {
      b.t += dt; if (b.solid) { b.vy -= G * dt; b.a += b.w * dt; } else if (b.aim) b.vy -= G * .6 * dt;
      if (b.drag) { const k = Math.exp(-b.drag * dt); b.vx *= k; b.vz *= k; }
      b.x += b.vx * dt; b.y += b.vy * dt; b.z += b.vz * dt;
      if (b.solid) { const g = this.floor(b.x, b.z); if (g !== null && b.y < g + .18 && b.y > g - 1) { b.y = g + .18; b.vy = Math.abs(b.vy) * .4; b.vx *= .6; b.vz *= .6; b.w *= .5; } }
    }
    for (let i = this.all.length; i--;) if (this.all[i].t >= this.all[i].T) this.all.splice(i, 1);
  }
  draw(facing) {
    right.set(1, 0, 0).applyQuaternion(facing); up.set(0, 1, 0).applyQuaternion(facing); front.set(0, 0, 1).applyQuaternion(facing); this.sheet.begin();
    for (const b of this.all) {
      const u = b.t / b.T; at.set(b.x, b.y, b.z); let k = b.s * 1.25, turn = b.a;
      if (b.flash) { k *= u < .35 ? .6 + u * 1.2 : 1.02 - (u - .35) * .9; at.addScaledVector(front, 1.6); }
      else if (b.aim) { const x = b.vx * right.x + b.vy * right.y + b.vz * right.z, y = b.vx * up.x + b.vy * up.y + b.vz * up.z; turn = Math.atan2(-x, y); k *= 1 - u * .7; at.addScaledVector(front, .6); }
      else if (b.solid) k *= u > .65 ? (1 - u) / .35 : 1; else k *= u < .3 ? .5 + u * 1.9 : 1.07 * (1 - (u - .3) / .7);
      if (k > .02) this.sheet.pin(b.c & 3, b.c >> 2, at, k, k, facing, turn, b.tint || null, b.tint ? b.amount ?? .7 : 0);
    }
    this.sheet.end();
  }
}
