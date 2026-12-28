// What lies about to be picked up. For the type checker only (`just types`); nothing here is shipped.

export interface Spot { x: number; y: number; z: number }

/** A gem or a coin. */
export interface Loose extends Spot {
  /** metres a second */
  vx: number; vy: number; vz: number;
  /** its age, seconds */
  t: number;
  /** for how many seconds it has been flying to you, 0 if it isn't */
  go: number;
  /** laid down: it doesn't move or fade */
  lie?: boolean;
}

export interface PowerUp extends Spot {
  kind: string;
  /** its age, and the age it goes at, seconds */
  t: number; life: number;
}

export interface Chest extends Spot {
  /** its room */
  m: import('./world').Room;
  /** a boss's, with relics */
  gold: boolean;
  /** the room isn't clear yet */
  shut: boolean;
  /** seconds since it opened, 0 if it hasn't */
  open: number;
}

export interface Kept { gems: Loose[]; coins: Loose[]; powerups: PowerUp[]; chests: Chest[] }
