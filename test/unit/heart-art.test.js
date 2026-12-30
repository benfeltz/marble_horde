// How the Heart of the Mountain is drawn while it waits: hidden until it is there, then burning. `just unit`.
import assert from 'node:assert/strict';
import { beforeEach, test } from 'node:test';
import * as THREE from 'three';
import { HeartArt } from '../../src/duel/heart-art.js';
import { bringHeart, heart as heartAt, resetHeart } from '../../src/duel/heart.js';
import { denWorld } from '../../src/world/arena.js';
import * as level from '../../src/world/level.js';

const FACING = new THREE.Quaternion().setFromEuler(new THREE.Euler(-0.9, Math.PI / 4, 0, 'YXZ')); // about how the game looks down

/** @param {boolean} hasPicture */
async function made(hasPicture) {
  const group = new THREE.Group();
  const assets = { preload: async () => {}, texture: () => (hasPicture ? new THREE.Texture() : null) };
  const closet = { load: async () => {}, model: () => new THREE.Mesh() };
  const art = new HeartArt(group, { closet, assets });
  await art.load();
  await art.load(); // a second run must not add a second fire
  const [heart] = group.children;
  return { art, heart, fires: heart.children.filter(c => c instanceof THREE.InstancedMesh) };
}

beforeEach(() => {
  resetHeart();
  level.enterWorld(denWorld(3));
});

test('it shows only while it waits for you, with one fire behind it', async () => {
  const { art, heart, fires } = await made(true);
  art.draw(1, FACING);
  assert.equal(heart.visible, false);
  bringHeart();
  art.draw(1, FACING);
  assert.equal(heart.visible, true);
  assert.equal(fires.length, 1);
  assert.equal(fires[0].count, 3);
  const towardsYou = new THREE.Vector3(0, 0, 1).applyQuaternion(FACING);
  const at = new THREE.Matrix4();
  for (const time of [1, 7.3, 60]) {
    art.draw(time, FACING);
    for (let i = 0; i < 3; i++) {
      fires[0].getMatrixAt(i, at);
      const from = new THREE.Vector3().setFromMatrixPosition(at).sub(heartAt);
      assert.ok(from.dot(towardsYou) < -0.5, 'behind the stone, as the camera sees it');
      assert.ok(fires[0].geometry.attributes.cell.getX(i) < 4, 'one of the four pictures');
    }
  }
});

test('without the picture of the flames there is still a heart', async () => {
  const { art, heart, fires } = await made(false);
  bringHeart();
  art.draw(1, FACING);
  assert.ok(heart.visible && fires.length === 0);
});
