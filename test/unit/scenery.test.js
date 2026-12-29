// What a level looks like, as far as there are rules to it: walls, torches, the gate's place and the light on the stone. `just unit`.
import assert from 'node:assert/strict';
import { beforeEach, test } from 'node:test';
import * as THREE from 'three';
import { pictureFor } from '../../src/scenery/backdrop.js';
import { brazierSpots } from '../../src/scenery/braziers.js';
import { beamShape } from '../../src/scenery/beams.js';
import { fittingShape, fittingSpots } from '../../src/scenery/fittings.js';
import { isBehind, wearOf } from '../../src/scenery/columns.js';
import { TerrainArt } from '../../src/scenery/terrain-art.js';
import { clumps, squash } from '../../src/scenery/mushrooms.js';
import { strike } from '../../src/world/surfaces.js';
import { floorShape } from '../../src/scenery/floor.js';
import { Stone, lightOn } from '../../src/scenery/stone.js';
import { burning, torchSpots } from '../../src/scenery/torches.js';
import { wallShape } from '../../src/scenery/walls.js';
import { arenaWorld } from '../../src/world/arena.js';
import { dungeonWorld } from '../../src/world/dungeon.js';
import * as level from '../../src/world/level.js';
import { mineWorld } from '../../src/world/mine.js';
import { slopeWorld } from '../../src/world/slope.js';
import { MINES, SEWERS } from '../../src/world/looks.js';
import { TALL, gateSpots, neighbours, tallPieces, wallHeights } from '../../src/world/walls.js';

const near = (a, b, by = 1e-6) => assert.ok(Math.abs(a - b) < by, `${a} is not ${b}`);
const COLOURS = { slabs: ['#ff0000', '#00ff00'], ramps: ['#0000ff', '#ffffff'] };
const DUNGEONS = [1, 2, 4, 5, 7, 8, 10, 11];
const eachDungeon = check => {
  for (const floor of DUNGEONS) {
    level.enterWorld(dungeonWorld(floor));
    check(tallPieces(wallHeights()), floor);
  }
};

beforeEach(() => level.enterWorld(arenaWorld(false)));

/* ---------- Floor ---------- */

test('the floor covers every cell but the holes, and holes have a bottom', () => {
  level.enterWorld(dungeonWorld(3));
  const position = floorShape(COLOURS).attributes.position;
  let cells = 0;
  const HALF = level.size() / 2;
  for (let x = -HALF + 0.5; x < HALF; x++)
    for (let z = -HALF + 0.5; z < HALF; z++)
      if (level.isFloor(x, z) && !level.pits().some(p => x > p.x0 && x < p.x1 && z > p.z0 && z < p.z1)) cells++;
  assert.equal(position.count, 6 * (cells + 5 * level.pits().length));
  const lowest = Math.min(...level.pits().map(p => p.y)) - 6;
  let bottom = Infinity;
  for (let i = 0; i < position.count; i++) bottom = Math.min(bottom, position.getY(i));
  near(bottom, lowest, 1e-4);
});

test('slabs are two by two and take turns', () => {
  const { position, color } = floorShape(COLOURS).attributes;
  const slabs = new Map();
  for (let i = 0; i < position.count; i += 6) {
    const x = Math.floor((position.getX(i) + 0.5) / 2);
    const z = Math.floor((position.getZ(i) + 0.5) / 2);
    const shade = [color.getX(i), color.getY(i), color.getZ(i)].join();
    if (shade !== '1,0,0' && shade !== '0,1,0') continue; // a ramp, or a hole
    assert.equal(slabs.get(x + ',' + z) ?? shade, shade);
    slabs.set(x + ',' + z, shade);
    assert.equal(shade === '1,0,0', Math.abs(x + z) % 2 === 1);
  }
  assert.ok(slabs.size > 50);
});

/* ---------- Walls ---------- */

test('a wall stands round every edge, never on the floor, and never tall in front of it', () => {
  eachDungeon(() => {
    const HALF = level.size() / 2;
    const heights = wallHeights();
    const floor = (i, j) => level.isFloor(i - HALF + 0.5, j - HALF + 0.5);
    let edges = 0;
    for (let j = -1; j <= level.size(); j++) {
      for (let i = -1; i <= level.size(); i++) {
        const h = heights.get(i + ',' + j);
        const beside = floor(i + 1, j) || floor(i - 1, j) || floor(i, j + 1) || floor(i, j - 1);
        if (floor(i, j)) assert.equal(h, undefined);
        else if (beside) assert.ok(h > 0);
        if (h === TALL) assert.ok(!floor(i - 1, j) && !floor(i, j - 1) && !floor(i - 2, j) && !floor(i, j - 2));
        if (beside) edges++;
      }
    }
    assert.ok(edges > 100);
  });
});

test('something can hang only on a straight piece of tall wall beside the floor, clear of vines and webs', () => {
  eachDungeon(pieces => {
    const heights = wallHeights();
    const HALF = level.size() / 2;
    assert.ok(pieces.length > 10);
    for (const { i, j, left } of pieces) {
      assert.equal(heights.get(i + ',' + j), TALL);
      const beside = (a, b) => level.isFloor(i + a - HALF + 0.5, j + b - HALF + 0.5);
      assert.deepEqual([beside(1, 0), beside(0, 1)], [left, !left]);
      const [at, along] = left ? [i + 1 - HALF, j - HALF + 0.5] : [j + 1 - HALF, i - HALF + 0.5];
      const axis = left ? 'x' : 'z';
      const s = level
        .strips()
        .find(o => o.a === axis && o.in > 0 && Math.abs(o.at - at) < 0.1 && along > o.from && along < o.to);
      assert.ok(!s?.vine && !s?.web);
    }
  });
});

test('neighbours are counted along the same wall only', () => {
  const pieces = [{ i: 4, j: 4, left: true }, { i: 4, j: 5, left: true }, { i: 5, j: 4, left: false }]; // prettier-ignore
  const has = neighbours(pieces);
  assert.equal(has(pieces[0], [1]), true);
  assert.equal(has(pieces[0], [-1]), false);
  assert.equal(has(pieces[2], [-1]), false, 'the piece beside it faces the other way');
});

test('walls reach down to the floor or into the void, and up to their height', () => {
  const position = wallShape(wallHeights(), { side: '#123456', slab: '#ffffff' }).attributes.position;
  let [low, high] = [Infinity, -Infinity];
  for (let i = 0; i < position.count; i++) {
    low = Math.min(low, position.getY(i));
    high = Math.max(high, position.getY(i));
  }
  let top = -Infinity;
  for (let i = 0; i <= level.size(); i++)
    for (let j = 0; j <= level.size(); j++) top = Math.max(top, level.corner(i, j));
  assert.ok(low <= -4 && high <= top + TALL + 1e-4 && high > TALL);
});

/* ---------- Torches, braziers and the gate ---------- */

test('torches hang eight metres apart on the wall, clear of the gate', () => {
  eachDungeon(pieces => {
    const before = torchSpots(pieces);
    assert.ok(before.length > 3);
    for (const { at, left } of before) {
      const [inX, inZ] = left ? [0.5, 0] : [0, 0.5];
      assert.ok(level.isFloor(at.x + inX, at.z + inZ) && !level.isFloor(at.x - inX, at.z - inZ), 'on its face');
      const along = left ? at.z : at.x;
      near((((along - 0.5) % 8) + 8) % 8, 4);
    }
    const [spot] = gateSpots(pieces);
    if (!spot) return;
    level.hangDoor(spot, 0);
    for (const { at } of torchSpots(pieces)) assert.ok(Math.hypot(at.x - spot.x, at.z - spot.z) > 3.5);
  });
});

test('the gate hangs in a side room, with wall to both sides and no hole in front', () => {
  let places = 0;
  eachDungeon(pieces => {
    for (const { x, z, left, id } of gateSpots(pieces)) {
      places++;
      assert.ok(id > 0 && id !== level.exitRoom().id);
      assert.equal(level.roomAt(x + (left ? 0.5 : 0), z + (left ? 0 : 0.5)), id);
      assert.ok(!level.nearPit(x + (left ? 3 : 0), z + (left ? 0 : 3), 1.5));
      for (const k of [-3, 3]) {
        const [a, b] = left ? [x + 0.5, z + k] : [x + k, z + 0.5];
        assert.ok(level.isFloor(a, b));
      }
    }
  });
  assert.ok(places > 0);
});

test('braziers stand off the floor: three a room, one a stretch downhill', () => {
  eachDungeon(() => {
    const spots = brazierSpots();
    assert.ok(spots.length > level.rooms().length && spots.length <= Math.min(40, 3 * level.rooms().length));
    assert.ok(spots.every(([x, , z]) => !level.isFloor(x, z)));
  });
  level.enterWorld(slopeWorld(3));
  assert.ok(brazierSpots().length <= level.rooms().length);
  level.enterWorld(arenaWorld(false));
  assert.equal(brazierSpots().length, 3);
  level.enterWorld({ ...dungeonWorld(4), ...MINES[0] });
  assert.equal(brazierSpots().length, 0, 'they would hang in the air');
});

test('the sewers has a third of the torches, no fire that burns by itself, less light and dim enemies', () => {
  const worlds = [...DUNGEONS.map(floor => dungeonWorld(floor)), arenaWorld(false)];
  for (const world of worlds) {
    level.enterWorld(world);
    const bright = level.mood();
    const torches = torchSpots(tallPieces(wallHeights())).length;
    assert.equal(bright.figures, 1, 'enemies are dim in the sewers only');
    level.enterWorld({ ...world, dark: true });
    assert.ok(level.mood().air < bright.air && level.mood().below < bright.below && level.mood().columns < 1);
    assert.equal(torchSpots(tallPieces(wallHeights())).length, Math.ceil(torches / 3));
    assert.equal(brazierSpots().length, 0);
    assert.ok(level.mood().figures < 1);
  }
});

/* ---------- Light ---------- */

test('torchlight fades with distance, reaches no further than it should, and is less on stone turned away', () => {
  const lamp = { x: 0, y: 2, z: 0, r: 8 };
  const up = { x: 0, y: 1, z: 0 };
  const at = x => lightOn({ x, y: 0, z: 0 }, up, lamp);
  assert.ok(at(0) > at(2) && at(2) > at(5) && at(5) > 0);
  assert.deepEqual([at(8), at(-9), at(7.9)], [0, 0, 0]);
  near(at(0), (1 - 4 / 64) ** 2);
  near(lightOn({ x: 0, y: 0, z: 0 }, { x: 1, y: 0, z: 0 }, lamp), at(0) * 0.45);
});

test('neighbouring lamps light the stone apart, so they can flicker apart', () => {
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(2, 2).rotateX(-Math.PI / 2));
  const lamp = x => ({ x, y: 1, z: 0, r: 5, fire: new THREE.Vector3() });
  const stone = new Stone();
  stone.light(mesh, [lamp(0)]);
  const glow = () => [...mesh.geometry.attributes.glow.array];
  assert.ok(glow().every((v, i) => v > 0 === (i % 2 === 0)));
  stone.light(mesh, [lamp(0), lamp(0)]);
  for (let i = 0; i < 8; i += 2) assert.equal(glow()[i], glow()[i + 1]);
});

test('fires flicker a little round full strength', () => {
  for (let t = 0; t < 20; t += 0.1) assert.ok(Math.abs(burning(t, 1) - 1) <= 0.12);
  assert.notEqual(burning(1, 0), burning(1, 1));
});

test('a column fades only when it stands between you and the camera', () => {
  const you = { x: 0, z: 0 };
  assert.equal(isBehind({ x: 1.5, z: 1.5 }, you), true);
  assert.equal(isBehind({ x: -1.5, z: -1.5 }, you), false);
  assert.equal(isBehind({ x: 4, z: -4 }, you), false);
  assert.equal(isBehind({ x: 5, z: 5 }, you), false, 'too far to hide you');
});

test('each stone has its own view below', () => {
  assert.deepEqual(['floor.flagstone', 'floor.mossy', 'floor.cracked', 'floor.tile', 'floor.crypt'].map(pictureFor), [
    'back.forge', 'back.ruins', 'back.crystal', 'back.crystal', 'back.sewers',
  ]); // prettier-ignore
});

test('beams cover the tall walls from the floor up, with a post every four metres and room for the gate', () => {
  level.enterWorld(mineWorld(4));
  const pieces = tallPieces(wallHeights());
  const { position, uv } = beamShape(pieces).attributes;
  assert.equal(position.count, pieces.length * 6);
  const half = level.size() / 2;
  for (let i = 0; i < position.count; i++) {
    const up =
      position.getY(i) - level.corner(Math.floor(position.getX(i) + half), Math.floor(position.getZ(i) + half));
    assert.ok(Math.abs(up) < 0.01 || Math.abs(up - TALL) < 0.01, 'at the foot or the top of the wall');
  }
  const steps = new Set(Array.from(uv.array).filter((_, i) => i % 2 === 0).map(u => u * 4 === Math.round(u * 4))); // prettier-ignore
  assert.deepEqual([...steps], [true]);
});

test('cells hang flat on the tall walls, clear of torches and the gate', () => {
  for (const floor of DUNGEONS) {
    level.enterWorld({ ...dungeonWorld(floor), dark: true });
    const pieces = tallPieces(wallHeights());
    const spots = fittingSpots(pieces);
    assert.ok(spots.length > 3, `floor ${floor} has ${spots.length}`);
    const half = level.size() / 2;
    const middle = ({ i, j, left }) => (left ? [i + 1 - half, j + 0.5 - half] : [i + 0.5 - half, j + 1 - half]);
    const torches = torchSpots(pieces).map(torch => torch.at);
    for (const { i, j, left } of spots) {
      const [x, z] = middle({ i, j, left });
      assert.ok(torches.every(at => Math.hypot(at.x - x, at.z - z) > 1.5));
    }
    const { position } = fittingShape(spots).attributes;
    assert.equal(position.count, spots.length * 6);
    for (let k = 0; k < position.count; k += 6) near(position.getY(k + 5) - position.getY(k), TALL, 1e-4);
    level.hangDoor({ x: 0, z: 0, left: true, id: 1 }, 0);
    assert.ok(fittingSpots(pieces).every(spot => Math.hypot(...middle(spot)) >= 4));
  }
});

test('the sewers have a column for each of its floors', () => {
  const assets = { texture: id => id };
  const wear = (world, vine) => {
    level.enterWorld(world);
    const { map, cell } = wearOf(/** @type {any} */ ({ vine }), world.tex, assets);
    return [map, cell];
  };
  const sewers = SEWERS.map(look => ({ ...dungeonWorld(4), ...look }));
  assert.deepEqual(sewers.map(world => wear(world, false)[1]), [0, 1, 2]); // prettier-ignore
  assert.deepEqual(wear(sewers[1], true), ['sprite.sewercolumns', 1], 'mushrooms stand round it');
  assert.deepEqual(wear(dungeonWorld(4), true), ['sprite.vinecolumn', null]);
  assert.deepEqual(wear(dungeonWorld(4), false), ['sprite.decor', 1]);
  assert.deepEqual(wear({ ...dungeonWorld(4), ...MINES[0] }, false), ['sprite.beamcolumn', null]);
});

test('mushrooms take the place of vines in the sewers: along the walls, on top of the low ones, and round columns', () => {
  const strip = way => ({ a: 'x', at: way * -5, in: way, from: -3, to: 3, vine: true });
  const column = { x: 0, y: 0, z: 0, r: 1, vine: true };
  const enter = look => level.enterWorld({ ...dungeonWorld(4), ...look, strips: [strip(1), strip(-1)], PILLARS: [column, { ...column, x: 9, vine: false }] }); // prettier-ignore
  const hung = missing => {
    const assets = { texture: id => (id === missing ? null : id) };
    const art = new TerrainArt({ scene: new THREE.Scene(), assets, groundY: () => 0 });
    art.dress();
    return art.hangings.map(({ mesh }) => mesh.material.map);
  };
  enter({});
  assert.deepEqual([clumps(() => 0).length, hung('')], [0, ['sprite.vinewall', 'sprite.vinewall']]);
  enter(SEWERS[0]);
  assert.deepEqual([hung(''), hung('sprite.mushrooms')], [[], ['sprite.vinewall', 'sprite.vinewall']]);
  const all = clumps(() => 0);
  assert.deepEqual(
    clumps(() => 0),
    all,
    'the same each time it is drawn again',
  );
  const [tall, low, round] = [-5, 5, 0].map(at => all.filter(c => Math.abs(c.x - at) < 1.6));
  assert.ok(tall.length > 8 && low.length > 8 && round.length > 5);
  assert.equal(tall.length + low.length + round.length, all.length);
  assert.ok(tall.every(c => c.x > -5 && c.y === 0) && low.every(c => c.x > 5 && c.y > 0.5));
  assert.ok(round.every(c => Math.hypot(c.x, c.z) >= 1));
});

test('mushrooms are squashed where you hit the wall, and settle', () => {
  enterSewers();
  const wall = level.strips()[0];
  const at = along => squash({ x: 0, y: 0, z: 0, size: 1, kind: 0, on: wall, along }, 10.04);
  strike(wall, 10, wall.from);
  assert.ok(at(wall.from) > 0.5 && Math.abs(at(wall.from + 5)) < 0.01);
  assert.equal(squash({ x: 0, y: 0, z: 0, size: 1, kind: 0, on: wall, along: wall.from }, 11), 0);
});
const enterSewers = () => level.enterWorld({ ...dungeonWorld(4), ...SEWERS[0], strips: [{ a: 'x', at: -5, in: 1, from: -3, to: 3, vine: true }] }); // prettier-ignore
