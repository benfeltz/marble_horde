// Coming down on the platform below, in the depths: through a pit, or off a ledge. You hit it hard.
import { marble, radiusNow } from '../marble/marble.js';
import { makeSafe } from '../run/run.js';
import { shakeTo } from '../screen/shake.js';
import * as minis from '../skills/minis.js';
import { ground, isOverLava, roomAt, rooms } from '../world/level.js';
import { burst } from './game.js';
import { hotStone, outfit, view } from './stage.js';

const HIGH = 9; // metres above the platform
const DOWN = 8; // metres a second
const DRIFT = 3; // metres a second across, on the way down
const ONWARDS = 10; // metres a second as you land, at least, whatever slope you land on: fast enough to smash
const HARD = 14; // metres a second: down a storey, and no jump on level ground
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

function thud() {
  burst(marble, THUD);
  shakeTo(0.5);
}

/** The marble has landed hard. Whoever stood there is thrown, and you roll on the way you steered or boosted. @param {{vx: number, vy: number, vz: number}} before how it moved until then */
export function landFromDrop({ vx, vy, vz }) {
  if (!onwards) return vy < -HARD && isOverLava() ? thud() : undefined;
  const v = Math.hypot(vx, vz);
  const way = v > 1 ? { x: vx / v, z: vz / v } : onwards;
  const fast = Math.max(v, ONWARDS);
  Object.assign(marble, { vx: way.x * fast, vz: way.z * fast });
  onwards = null;
  thud();
}
