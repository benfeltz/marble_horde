// Enemies, as far as the split-out files use them. For the type checker only (`just types`); nothing here is shipped.

export interface Enemy {
  kind: string;
  x: number; y: number; z: number;
  /** the room it belongs to, -1 in the arena mode */
  rm: number;
  /** size */
  s: number;
  hp: number; mhp: number;
  /** 0 alive, 1 thrown, 2 falling into a pit */
  mode: number;
  /** a push it is still sliding from, metres a second */
  kx: number; kz: number;
  /** radians, 0 = towards +z */
  face: number;
  /** its own random number, 0 to 6, so they don't move in step */
  ph: number;
  awake: boolean;
  /** seconds left */
  stun: number;
  big?: boolean;
  /** nothing can touch it: in the air, or underground */
  gone?: boolean;
  /** what it is doing, and for how many seconds more */
  st?: string | null; tm?: number;
  /** height off the floor */
  yo?: number;
  /** seconds until it charges or shoots, and along which way */
  wind?: number; ax?: number; az?: number;
  /** how long a ram's marked line is */
  len?: number;
  /** a jump: from, and to */
  x0?: number; z0?: number; x1?: number; z1?: number;
  /** the id of the mark it has put on the floor */
  mk?: number | null;
  /** hits a knight's shield still takes, and until when it is braced */
  guard?: number; guardT?: number;
  /** the caller who raised it */
  raised?: Enemy;
  /** walking, kept by `stride` */
  wk?: number; still?: number;
  /** seconds since it appeared, or since it was thrown */
  t?: number;
  /** seconds left of the white flash after a hit */
  flash?: number;
  /** which of the four pictures it showed last, and how far it has rolled, radians */
  vw?: number; roll?: number;
}

export interface Puddle { x: number; z: number; t: number; r: number }
export interface Grave { x: number; z: number; rm: number; big?: boolean; t: number }
/** A grave that is opening. `by`: the caller. */
export interface Rise extends Grave { T: number; by: Enemy; dead?: boolean }

/** Where the marble is, seen from an enemy. `dir` is where the enemy will walk, length 1; thinking may turn it. */
export interface Way { dx: number; dz: number; d: number; dir: number[]; speed: number }

/** `b`: its traits, `m`: its room. */
export interface Boss extends Enemy {
  b: { move: string; attack: string; weak: string; twist: string };
  m: import('./world').Room;
  /** which way it charges or rolls, length 1 */
  ux?: number; uz?: number;
  /** how long its jump takes */
  T?: number;
  /** how many times it has moved */
  cyc?: number;
  /** seconds until the next mine */
  mt?: number;
  /** hits its shield still takes, and seconds until a broken one is back */
  shieldHp?: number; shieldT?: number;
  /** one of the two that a splitting boss leaves */
  half?: boolean;
  /** you have met */
  seen?: boolean;
}

/** What enemies may ask about the game and do in it. */
export interface Game {
  marble: { x: number; z: number; vx: number; vz: number; fall: unknown };
  time(): number;
  isSlowed(): boolean;
  isFrozen(): boolean;
  /** how deep you are: the floor, or more in the arena behind a gate */
  depth(): number;
  enemies(): Enemy[];
  groundY(x: number, z: number): number;
  /** A sound, and a shake of the screen when it's a big one. */
  effect(name: 'charge' | 'leap' | 'dig' | 'raise' | 'call' | 'run' | 'crash' | 'bounce' | 'lob'): void;
  /** It lands with its weight on whatever is within `r` metres. */
  pound(e: Enemy, r: number): void;
  /** A charging ram runs into another enemy. */
  trample(e: Enemy, other: Enemy): void;

  /* Bosses only */
  meetBoss(e: Boss): void;
  /** A boss lands: like `pound`, but the whole room feels it. */
  slam(x: number, z: number, r: number): void;
  /** Drag the marble along, unless it is shielded or falling. Metres a second. */
  pull(vx: number, vz: number): void;
  addHelper(x: number, z: number, room: number): void;
}
