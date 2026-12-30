// The run in progress and the marble. For the type checker only (`just types`); nothing here is shipped.
import type { Enemy } from './enemies';

/** Times are in seconds. */
export interface Run {
  mode: string;
  /** a run is going on; `dead`: it has just ended */
  on: boolean; dead: boolean;
  time: number;
  floor: number; wave: number;
  hp: number; max: number;
  /** hearts, all through the run */
  lost: number;
  xp: number; level: number;
  /** smashed, and how many bosses */
  ko: number; bosses: number;
  /** the boss you are fighting */
  boss: Enemy | null;
  /** smashes in a row, the most this run, and the time left to add one */
  combo: number; best: number; comboLeft: number;
  /** gold this run, points it earned, and the class hat it won */
  gold: number; points: number; hat?: string;
  /** it started deeper down, to try something out, so it isn't counted */
  skipped: boolean;
  /** you beat your rival, in a duel or at the end of a run, and what new thing that won you */
  isWon: boolean; prize: string;
  /** time left: can't be hurt, slow motion, double damage */
  safe: number; slow: number; doubleLeft: number;
  /** until the next quake */
  quakeLeft: number;
  /** where you start on this floor */
  startX: number; startZ: number;
  /** a moment of standstill after a big hit */
  stillLeft: number;
  /** the arena's waves: how many are still to come, until the next one, and since the last fell */
  queue: number; toNext: number; quiet: number;
}

export interface Marble {
  x: number; y: number; z: number;
  /** metres a second */
  vx: number; vy: number; vz: number;
  air: boolean;
  /** seconds it has been falling into a hole, 0 if it isn't */
  fall: number;
  /** the hole it is falling into */
  pit?: { x0: number; x1: number; z0: number; z1: number; y: number; exit?: boolean; gap?: boolean; out?: readonly number[] };
}
