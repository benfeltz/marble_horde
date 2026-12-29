// The bats round a bridge: where they circle, what wakes them and which way they fly.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { batAt, isOnto, swarmsAt } from '../../src/scenery/bats.js';

const gap = { x0: 0, x1: 16, z0: -4, z1: 4, y: 0, gap: true, flat: true };
const bats = [0, 1, 2, 3, 4];

test('a swarm circles on either side of a bridge, below it', () => {
  const swarms = swarmsAt([gap]);
  assert.deepEqual(swarms.map(swarm => Math.sign(swarm.z)), [1, -1]); // prettier-ignore
  for (const swarm of swarms)
    for (const k of bats)
      for (let time = 0; time < 20; time += 0.5) {
        const { y, z, size } = batAt(swarm, k, time);
        assert.ok(y < -2 && size === 1 && z * swarm.side > 1, `${y} ${z}`);
      }
});

test('they wake when you come onto the bridge, not from the room', () => {
  assert.ok(isOnto(gap, { x: -2, z: 0 }) && isOnto(gap, { x: 8, z: 1 }));
  assert.ok(!isOnto(gap, { x: -5, z: 0 }) && !isOnto(gap, { x: 8, z: 9 }));
});

test('woken, they fly up and away from the bridge, never over it, and come back later', () => {
  for (const swarm of swarmsAt([gap])) {
    swarm.burst = 10;
    for (const k of bats) {
      for (let time = 10; time < 13; time += 0.1) assert.ok(batAt(swarm, k, time).z * swarm.side > 1);
      const [start, away] = [batAt(swarm, k, 10), batAt(swarm, k, 12)];
      assert.ok(away.y > start.y + 4 && Math.abs(away.z) > 10);
      assert.equal(batAt(swarm, k, 15).size, 0);
      assert.equal(batAt(swarm, k, 25).size, 1);
    }
  }
});
