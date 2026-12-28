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
  xp: number; lvl: number;
  /** smashed, and how many bosses */
  ko: number; bosses: number;
  /** the boss you are fighting */
  boss: Enemy | null;
  /** smashes in a row, the most this run, and the time left to add one */
  combo: number; best: number; comboT: number;
  /** gold this run, points it earned, and the class hat it won */
  gold: number; won: number; hat?: string;
  /** how full the boost is, 0 to 1, and when it was last used */
  boost: number; boosted: number;
  /** time left: can't be hurt, slow motion, double damage */
  safe: number; slow: number; dbl: number;
  /** until the next quake */
  quakeT: number;
  /** where you start on this floor */
  sx: number; sz: number;
  /** a moment of standstill after a big hit, and how much the view shakes */
  stop: number; shake: number;
  /** the arena's waves: how many are still to come, until the next one, and since the last fell */
  queue: number; spawnT: number; gap: number;
}

export interface Marble {
  x: number; y: number; z: number;
  /** metres a second */
  vx: number; vy: number; vz: number;
  air: boolean;
  /** seconds it has been falling into a hole, 0 if it isn't */
  fall: number;
  /** the hole it is falling into */
  pit?: { x0: number; x1: number; z0: number; z1: number; y: number; exit?: boolean; out?: readonly number[] };
}
