// The boss as 3D shapes, for when its pictures didn't load: a gumdrop, plus one part for each trait.
import * as THREE from 'three';
import { clamp } from '../../util.js';
import { isMad } from './boss.js';
import { HIT } from '../tints.js';

/** @typedef {import('../../../types/enemies').Boss} Boss */

const COLOUR = { split: '#ff6fc4', summon: '#2f9e58', rage: '#c2122f', mines: '#e07b00' };
const DARK = '#1f1a45';
const BONE = '#fff4dc';
const GOLD = '#ffc531';
const { ConeGeometry: Cone, SphereGeometry: Sphere, BoxGeometry: Box, TorusGeometry: Torus } = THREE;
const BOTH = [-1, 1];

/** What each trait adds. `add(geometry, colour, more)` puts one shape on the body. */
const PARTS = {
  charge(add) {
    for (const x of BOTH) add(new Cone(0.09, 0.42, 8).rotateZ(-x * 0.9).translate(x * 0.42, 0.76, 0.12), BONE);
  },
  hop(add, { twist }) {
    for (const x of BOTH) add(new Sphere(0.24, 12, 8).scale(1, 0.55, 1.5).translate(x * 0.42, 0.1, 0.1), COLOUR[twist]);
  },
  roll(add) {
    for (let i = 0; i < 10; i++) {
      const spike = new Cone(0.07, 0.22, 6).rotateX(Math.PI / 2).translate(0, 0.28, 0.56);
      add(spike.rotateY((i / 10) * Math.PI * 2), BONE);
    }
  },
  blink(add) {
    add(new Cone(0.26, 0.62, 12).translate(0, 1.05, 0), '#5b2bd6');
  },
  throw(add) {
    for (const x of BOTH) add(new Sphere(0.13, 10, 8).translate(x * 0.55, 0.45, 0.1), BONE);
  },
  flow(add, { twist }) {
    add(new Sphere(0.62, 16, 8).scale(1, 0.25, 1).translate(0, 0.08, 0), COLOUR[twist]);
  },
  rings(add) {
    for (const x of BOTH) add(new Sphere(0.17, 12, 8).translate(x * 0.62, 0.3, 0.3), GOLD);
  },
  lobs(add, { move }) {
    const top = move === 'blink' ? 0.62 : 0.82;
    add(new THREE.CylinderGeometry(0.16, 0.13, 0.4, 12).rotateX(0.5).translate(0, top, -0.22), DARK);
  },
  fire(add) {
    const glow = { emissive: '#d6003c', emissiveIntensity: 0.6 };
    for (let i = 0; i < 5; i++)
      add(new Cone(0.07, 0.3, 6).translate(0, 0.95, 0.2).rotateY((i / 5) * 6.283), '#d6003c', glow);
  },
  pull(add) {
    add(new Torus(0.2, 0.07, 8, 14, Math.PI).rotateZ(Math.PI).translate(0, 1.12, 0), '#7a2cf0');
  },
  back(add) {
    const plate = new Sphere(0.56, 18, 10, 0, Math.PI, 0, Math.PI * 0.6).scale(1, 1.1, 1).translate(0, 0.3, 0.02);
    add(plate, '#aab4c8', { side: THREE.DoubleSide, transparent: true, opacity: 0.75 });
    const target = new Sphere(0.17, 12, 8).translate(0, 0.4, -0.38);
    add(target, '#ffe14d', { emissive: GOLD, emissiveIntensity: 0.9 });
  },
  dizzy() {}, // its stars say it
  thick(add) {
    for (const y of [0.2, 0.48])
      add(new Torus(0.49 - (y - 0.2) * 0.35, 0.045, 8, 24).rotateX(Math.PI / 2).translate(0, y, 0), DARK);
  },
  shield() {}, // the bubble, in `newBody`
  summon(add) {
    const horn = new Cone(0.1, 0.4, 10, 1, true).rotateX(Math.PI / 2).translate(0.3, 0.36, 0.55);
    add(horn, GOLD, { side: THREE.DoubleSide });
  },
  mines(add) {
    for (const x of [-0.2, 0.2]) add(new Sphere(0.13, 10, 8).translate(x, 0.22, -0.52), DARK);
  },
  rage() {}, // it glows
  split(add) {
    add(new Box(0.05, 0.92, 1.02).translate(0, 0.44, 0), '#ffffff');
  },
};

const PROFILE = [[0, 0], [0.46, 0], [0.5, 0.14], [0.46, 0.42], [0.32, 0.72], [0.14, 0.86], [0, 0.9]]; // prettier-ignore

function face(add) {
  for (const x of BOTH) {
    add(new Sphere(0.085, 10, 8).translate(x * 0.15, 0.55, 0.36), '#ffffff');
    add(new Sphere(0.045, 8, 6).translate(x * 0.15, 0.55, 0.435), DARK);
    add(new Box(0.17, 0.035, 0.04).rotateZ(x * 0.45).translate(x * 0.15, 0.66, 0.38), DARK);
  }
}

function newBubble() {
  const look = { color: '#2447e0', transparent: true, opacity: 0.32, depthWrite: false };
  return new THREE.Mesh(new Sphere(0.78, 20, 14).translate(0, 0.42, 0), new THREE.MeshBasicMaterial(look));
}

function newStars() {
  const stars = new THREE.Group();
  for (let i = 0; i < 4; i++) {
    const look = new THREE.MeshBasicMaterial({ color: '#ffe14d' });
    const star = new THREE.Mesh(new THREE.OctahedronGeometry(0.09), look);
    star.position.set(Math.cos(i * 1.571) * 0.42, 0, Math.sin(i * 1.571) * 0.42);
    stars.add(star);
  }
  stars.position.y = 1.25;
  return stars;
}

/** @param {Boss['b']} b */
function newBody(b) {
  const group = new THREE.Group();
  const add = (geometry, color, more = {}) => {
    const mesh = new THREE.Mesh(geometry, new THREE.MeshLambertMaterial({ color, ...more }));
    mesh.castShadow = true;
    group.add(mesh);
    return mesh;
  };
  const drop = new THREE.LatheGeometry(PROFILE.map(([x, y]) => new THREE.Vector2(x, y)), 22); // prettier-ignore
  const body = add(drop, b.weak === 'thick' ? '#7d879c' : COLOUR[b.twist], { side: THREE.DoubleSide });
  face(add);
  for (const trait of [b.move, b.attack, b.weak, b.twist]) PARTS[trait](add, b);
  const bubble = b.weak === 'shield' ? newBubble() : null;
  if (bubble) group.add(bubble);
  const stars = newStars();
  group.add(stars);
  return { group, body, bubble, stars, colour: body.material.color.clone() };
}

export class BossBodies {
  #scene;
  #bodies = new Map(); // by boss

  constructor(scene) {
    this.#scene = scene;
  }

  /** Draws these, and clears away any it drew before that aren't among them. @param {Boss[]} bosses */
  draw(bosses, time) {
    for (const [e, { group }] of this.#bodies) {
      if (bosses.includes(e)) continue;
      this.#scene.remove(group);
      group.traverse(part => {
        part.geometry?.dispose();
        part.material?.dispose();
      });
      this.#bodies.delete(e);
    }
    for (const e of bosses) {
      if (!this.#bodies.has(e)) {
        const made = newBody(e.b);
        this.#scene.add(made.group);
        this.#bodies.set(e, made);
      }
      pose(e, this.#bodies.get(e), time);
    }
  }
}

function squashOf(e, time) {
  if (e.st === 'wind' || e.st === 'aim') return 1 - 0.12 * Math.abs(Math.sin(time * 16));
  return e.st === 'leap' ? 1.12 : 1 + 0.03 * Math.sin(time * 4);
}

/** @param {Boss} e */
function pose(e, { group, body, bubble, stars, colour }, time) {
  const dizzy = e.st === 'dizzy';
  const squash = squashOf(e, time);
  const size = e.s * (e.mode ? clamp((1.3 - e.t) * 2, 0.001, 1) : Math.min(1, e.t / 0.3));
  const wide = size / Math.sqrt(squash);
  const lean = e.st === 'run' && e.b.move === 'charge' ? 0.25 : 0;
  group.visible = e.st !== 'gone' || e.mode > 0; // three.js only hides for exactly false
  group.position.set(e.x, e.y, e.z);
  group.scale.set(wide, size * squash, wide);
  group.rotation.set(e.mode ? e.t * 6 : lean, e.face, dizzy ? Math.sin(time * 7) * 0.14 : 0);
  stars.visible = dizzy;
  stars.rotation.y = time * 5;
  if (bubble) {
    bubble.visible = e.shieldHp > 0;
    bubble.material.opacity = 0.14 + 0.1 * Math.max(0, e.shieldHp);
  }
  const mad = isMad(e);
  body.material.color.copy(e.flash > 0 ? HIT : colour);
  body.material.emissive.set(mad ? '#ff2a00' : '#000000');
  body.material.emissiveIntensity = mad ? 0.35 + 0.3 * Math.sin(time * 12) : 0;
}
