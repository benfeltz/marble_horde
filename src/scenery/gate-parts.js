// What the arena's gate is made of: a painted arch with real thickness and a swirl set back in it, or plain boxes without the pictures.
import * as THREE from 'three';
import { radial } from './gradients.js';

const SIZE = 5.6; // metres
const [FRONT, BACK, SLICES] = [0.6, -0.5, 28]; // of the stone
/** Per gate: half the opening, where its curve starts, how high the curve is. @type {[number, number, number][]} */
const ARCHES = [[1.3, 2.68, 1.28], [1.09, 1.85, 0.95], [1.09, 2.2, 0.89]]; // prettier-ignore
const ROWS = { stone: 0, gems: 1, usedStone: 2, heap: 3, outline: 4 }; // of the sheet, which has one column per gate

/** @typedef {THREE.Mesh<THREE.BufferGeometry, THREE.MeshBasicMaterial>} Picture */

const card = z => new THREE.PlaneGeometry(SIZE, SIZE).translate(0, SIZE / 2 - 0.2, z);

/** @returns {Picture} */
const picture = (map, z) =>
  new THREE.Mesh(card(z), new THREE.MeshBasicMaterial({ map, transparent: true, alphaTest: 0.03, color: '#f2ecff' }));

/** Slices of the outline, stacked: that is its thickness, with one joint halfway. */
function thickness(map) {
  const material = new THREE.MeshBasicMaterial({ map, alphaTest: 0.5 });
  material.onBeforeCompile = shader => {
    shader.fragmentShader = shader.fragmentShader.replace(
      '#include <map_fragment>',
      'diffuseColor.a*=texture2D(map,vMapUv).a;', // only the outline of the picture, in plain stone
    );
  };
  const mesh = new THREE.InstancedMesh(card(0), material, SLICES);
  const colour = new THREE.Color();
  for (let i = 0; i < SLICES; i++) {
    const k = i / (SLICES - 1);
    mesh.setMatrixAt(i, new THREE.Matrix4().makeTranslation(0, 0, FRONT - 0.03 - k * (FRONT - BACK)));
    colour.set(Math.abs(k - 0.5) < 0.03 ? '#3f3a57' : '#736c8d').multiplyScalar(1.08 - 0.4 * k);
    mesh.setColorAt(i, colour);
  }
  mesh.frustumCulled = false;
  return mesh;
}

/** The swirl, cut to fit one gate's opening. @param {THREE.Texture} map @param {[number, number, number]} arch @returns {Picture} */
function pool(map, [width, start, curve]) {
  const [w, r] = [width + 0.12, curve + 0.12];
  const arch = new THREE.Shape();
  arch.moveTo(-w, -0.3);
  arch.lineTo(w, -0.3);
  arch.lineTo(w, start);
  arch.absellipse(0, start, w, r, 0, Math.PI, false);
  const g = new THREE.ShapeGeometry(arch, 20).translate(0, 0, 0.1);
  const { position, uv } = g.attributes;
  const middle = (start + curve) / 2;
  const across = 2 * Math.hypot(width, middle) + 0.4;
  for (let i = 0; i < position.count; i++)
    uv.setXY(i, position.getX(i) / across + 0.5, (position.getY(i) - middle) / across + 0.5);
  return new THREE.Mesh(g, new THREE.MeshBasicMaterial({ map }));
}

/** @returns {Picture} */
function glow() {
  const map = radial(
    64,
    [32, 32, 2],
    [32, 32, 32],
    [
      [0, 'rgba(190,90,255,.45)'],
      [0.45, 'rgba(150,60,255,.28)'],
      [1, 'rgba(120,40,255,0)'],
    ],
  );
  const look = { map, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending };
  return new THREE.Mesh(
    new THREE.PlaneGeometry(7, 7).translate(0, 1.7, FRONT + 0.25),
    new THREE.MeshBasicMaterial(look),
  );
}

/** `pools`: one swirl per gate. `heap`: the rubble in a used one. */
export function paintedParts(map, swirl) {
  swirl.center.set(0.5, 0.5);
  return {
    stone: picture(map, FRONT),
    gems: picture(map, FRONT + 0.02),
    heap: picture(map, 0.12),
    thick: thickness(map),
    pools: ARCHES.map(arch => pool(swirl, arch)),
    halo: glow(),
  };
}

/** Show gate number `look` on every part. @param {ReturnType<typeof paintedParts>} parts */
export function turnTo({ stone, thick, gems, heap }, look, isUsed) {
  const show = (mesh, row) => {
    const uv = mesh.geometry.attributes.uv;
    [[0, 1], [1, 1], [0, 0], [1, 0]].forEach(([x, y], i) => uv.setXY(i, (look + x) / 3, (4 - row + y) / 5)); // prettier-ignore
    uv.needsUpdate = true;
  };
  show(stone, isUsed ? ROWS.usedStone : ROWS.stone);
  show(thick, ROWS.outline);
  show(gems, ROWS.gems);
  show(heap, ROWS.heap);
  heap.visible = isUsed;
}

export function plainParts() {
  const stone = new THREE.MeshLambertMaterial({ color: '#a59cc4' });
  const box = (w, h, d, x, y) => {
    const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), stone);
    m.position.set(x, y, 0);
    m.castShadow = true;
    return m;
  };
  const posts = [-1, 1].flatMap(k => [box(0.75, 3.5, 0.8, k * 1.65, 1.75), box(1, 0.4, 1, k * 1.65, 0.2)]);
  const top = box(4.5, 0.75, 0.95, 0, 3.8);
  const gem = new THREE.Mesh(new THREE.OctahedronGeometry(0.42), new THREE.MeshBasicMaterial({ color: '#c46bff' }));
  gem.position.set(0, 3.85, 0.45);
  const map = radial(
    128,
    [64, 70, 4],
    [64, 64, 86],
    [
      [0, '#fff0ff'],
      [0.25, '#e08bff'],
      [0.6, '#8b2df0'],
      [1, '#2a0d5c'],
    ],
  );
  const veil = new THREE.Mesh(new THREE.PlaneGeometry(2.6, 3.5), new THREE.MeshBasicMaterial({ map }));
  veil.position.set(0, 1.75, 0.1);
  return { posts, top, gem, veil };
}
