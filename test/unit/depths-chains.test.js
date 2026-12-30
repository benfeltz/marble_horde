// The chains the platforms of the depths hang from, and how level those platforms are. `just unit`.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import * as THREE from 'three';
import { ChainArt, lengthSeen } from '../../src/depths/chain-art.js';
import { OUT, STRENGTH, UP } from '../../src/depths/chains.js';
import { depthsWorld } from '../../src/depths/platforms.js';
import { STEP } from '../../src/depths/staircase.js';
import { hasBoss } from '../../src/enemies/placing.js';
import { seeded } from '../../src/util.js';
import { dungeonWorld } from '../../src/world/dungeon.js';
import * as level from '../../src/world/level.js';

const SEEDS = Array.from({ length: 40 }, (_, i) => i);
const enter = (seed = 1, floor = 10) => seeded(seed * 100 + floor, () => level.enterWorld(depthsWorld(floor)));
const heldBy = k => level.rims().flatMap((rim, i) => (rim.chain === k ? [i] : []));
const ofRoom = id => level.chains().flatMap((chain, k) => (chain.rm === id ? [k] : []));

test('every platform hangs from chains at its edge, nearly always two or more, and none goes through a platform', () => {
  let single = 0;
  for (const seed of SEEDS) {
    enter(seed);
    for (const { id, cx, cz, hx, hz } of level.rooms()) {
      assert.ok(ofRoom(id).length, `seed ${seed}, platform ${id}`);
      if (ofRoom(id).length === 1) single++;
      for (const { x, z, ux, uz } of ofRoom(id).map(k => level.chains()[k])) {
        assert.ok(Math.abs(x - cx) === hx || Math.abs(z - cz) === hz);
        assert.ok(Math.abs(Math.hypot(ux, uz) - 1) < 1e-9);
        const isNearest = x === cx + hx && z === cz + hz;
        assert.ok(!isNearest || (ux > 0.5 && uz > 0.5), 'none crosses the screen in front of you');
        for (let by = 1; by < OUT; by++) {
          const over = level.roomAt(x + ux * by, z + uz * by);
          assert.ok(over < 0 || over > id, 'no higher platform in its way');
        }
      }
    }
  }
  assert.ok(single < SEEDS.length / 10);
});

test('two boosts break a chain, and all the rim it held goes with it; rolling into it does nothing', () => {
  enter();
  const [k] = ofRoom(0).filter(c => heldBy(c).length === 2);
  const [i, j] = heldBy(k);
  for (let n = 0; n < 5; n++) assert.equal(level.strikeRim(i, false), 'held');
  assert.equal(level.strikeRim(i, true), 'cracked');
  assert.equal(level.chains()[k].strength, STRENGTH - 1);
  assert.ok(!level.rims()[i].broken);
  assert.equal(level.strikeRim(j, true), 'broke', 'whichever piece you hit');
  assert.ok(level.rims()[i].broken && level.rims()[j].broken);
  assert.equal(level.strikeRim(i, true), 'held', 'it is gone');
  const before = level.bookmark();
  enter(2);
  assert.ok(level.chains().every(({ strength }) => strength === STRENGTH));
  level.enterWorld(/** @type {any} */ (before));
  assert.equal(level.chains()[k].strength, 0, 'as you left it');
});

test('the last chain of a platform always holds, and shows it', () => {
  enter();
  const mine = ofRoom(0);
  const hit = k => level.strikeRim(heldBy(k)[0], true);
  const last = mine.at(-1);
  assert.equal(hit(last), 'cracked');
  const ends = mine.slice(0, -1).map(k => [hit(k), hit(k)][1]);
  assert.ok(ends.every(end => end === 'broke'));
  assert.equal(level.chains()[last].strength, STRENGTH, 'and no longer looks as if it will break');
  assert.deepEqual([hit(last), hit(last)], ['held', 'held']);
});

test('platforms have no hills, ramps or bowls: level from edge to edge', () => {
  for (const seed of SEEDS) {
    enter(seed, 10 + (seed % 3));
    for (const { cx, cz, hx, hz, y } of level.rooms())
      for (let x = cx - hx + 0.5; x < cx + hx; x += 2)
        for (let z = cz - hz + 0.5; z < cz + hz; z += 2) assert.ok(Math.abs(level.ground(x, z).h - y) < 1e-6);
    assert.ok(level.pits().filter(pit => pit.below).length >= 4, 'but there are holes');
    assert.ok(level.exitPit());
  }
});

test('the depths have no boss, the rest of the dungeon does', () => {
  enter(1, 12);
  assert.equal(hasBoss(12), false);
  seeded(1, () => level.enterWorld(dungeonWorld(12)));
  assert.equal(hasBoss(12), true);
  assert.equal(level.chains().length, 0);
});

test('a chain below you ends at your height, and is whole once you are there', () => {
  assert.ok(lengthSeen(0.6) >= UP && lengthSeen(-STEP) >= UP);
  assert.equal(lengthSeen(STEP), STEP);
  assert.ok(lengthSeen(STEP / 2) > STEP && lengthSeen(STEP / 2) < UP);
});

test('chains are drawn, fall when they break, and are gone when the level is drawn again', () => {
  enter();
  const scene = new THREE.Scene();
  const art = new ChainArt(scene);
  art.build();
  assert.equal(art.meshes.anchors.count, level.chains().length);
  const [k] = ofRoom(0).filter(c => heldBy(c).length);
  const at = new THREE.Matrix4();
  const look = () => {
    art.meshes.anchors.getMatrixAt(k, at);
    return [at.elements[13], at.elements[0]]; // how high, how big
  };
  const [high] = look();
  for (let n = 0; n < 2; n++) level.strikeRim(heldBy(k)[0], true);
  art.drop(k, 5);
  art.draw(5.5, 0.6);
  assert.ok(look()[0] < high - 2);
  art.draw(9, 0.6);
  assert.equal(look()[1], 0);
  art.build();
  assert.equal(look()[1], 0);
  level.enterWorld(dungeonWorld(1));
  art.build();
  assert.deepEqual([art.meshes.links, scene.children.length], [null, 0]);
});
