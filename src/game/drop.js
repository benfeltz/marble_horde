// Falling through a pit of the depths: you drop onto the platform below, and hit it hard.
import { marble, radiusNow } from '../marble/marble.js';
import { makeSafe } from '../run/run.js';
import { shakeTo } from '../screen/shake.js';
import * as minis from '../skills/minis.js';
import { ground, roomAt, rooms } from '../world/level.js';
import { burst } from './game.js';
import { hotStone, outfit, view } from './stage.js';

const HIGH = 9; // metres above the platform
const DOWN = 8; // metres a second
const DRIFT = 3; // metres a second across, on the way down
const ONWARDS = 10; // metres a second as you land, at least, whatever slope you land on: fast enough to smash
const THUD = { radius: 7, kill: 4, colour: '#ff7a1a' };

/** Which way you roll on if you don't steer, while you are falling. @type {{x: number, z: number} | null} */
let onwards = null;

/** For a new level. */
export const resetDrop = () => void (onwards = null);

/** @param {readonly number[]} below x and z of where you land */
export function dropTo([x, z]) {
  const { cx, cz } = rooms()[roomAt(x, z)];
  const far = Math.hypot(cx - x, cz - z) || 1;
  const { h } = ground(x, z);
  onwards = { x: (cx - x) / far, z: (cz - z) / far };
  const [vx, vz] = [onwards.x * DRIFT, onwards.z * DRIFT];
  Object.assign(marble, { x, z, y: h + radiusNow() + HIGH, vx, vz, vy: -DOWN, fall: 0, air: true });
  outfit.moved();
  minis.moveTo(x, z);
  hotStone.clear();
  makeSafe('placed');
  view.jumpTo(x, h, z);
}

/** The marble has landed hard. Whoever stood there is thrown, and you roll on the way you steered or boosted. @param {{vx: number, vz: number}} before how it moved until then */
export function landFromDrop({ vx, vz }) {
  if (!onwards) return;
  const v = Math.hypot(vx, vz);
  const way = v > 1 ? { x: vx / v, z: vz / v } : onwards;
  const fast = Math.max(v, ONWARDS);
  Object.assign(marble, { vx: way.x * fast, vz: way.z * fast });
  onwards = null;
  burst(marble, THUD);
  shakeTo(0.5);
}
