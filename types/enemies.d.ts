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
  /** It does nothing by itself, awake or not. */
  stays?: boolean;
  /** seconds since it appeared, or since it was thrown */
  t: number;
  /** how fast it is thrown, metres a second */
  vx: number; vy: number; vz: number;
  /** how fast it tumbles, radians a second */
  spin: number;
  /** how the hit that threw it came about, see `ALONE` in damage.js */
  gen: number;
  /** taken off every hit */
  arm: number;
  /** speed against a grunt's 1 */
  sp: number;
  /** a boss you have come close to: its card shows */
  seen?: boolean;
  /** the trick an elite one has */
  el: string | null;
  /** its colour */
  c: import('three').Color;
  /** you can't hit it again before this time */
  hitT: number;
  /** seconds left of the white flash after a hit */
  flash: number;
  /** seconds until it shoots again */
  atk: number;
  /** seconds left */
  stun: number;
  big?: boolean;
  /** it moves and draws itself: the rival's stand-in, so that your abilities find it */
  self?: boolean;
  /** nothing can touch it: in the air, or underground */
  gone?: boolean;
  /** what it is doing, and for how many seconds more */
  st?: string | null; tm?: number;
  /** height off the floor */
  yo?: number;
  /** seconds until it charges or shoots, and along which way */
  wind?: number; ax?: number; az?: number;
  /** how long its marked line is, for one that charges or throws a hook */
  len?: number;
  /** how far a hookhand's hook is out, metres */
  out?: number;
  /** smashed: seconds it still rolls */
  rolls?: number;
  /** a jump: from, and to */
  x0?: number; z0?: number; x1?: number; z1?: number;
  /** the id of the mark it has put on the floor */
  mk?: number | null;
  /** hits a knight's shield still takes, and until when it is braced */
  guard?: number; guardT?: number;
  /** the caller who raised it */
  raised?: Enemy | boolean;
  /** walking, kept by `stride` */
  wk?: number; still?: number;
  /** when a turret last fired, or the arrow that last went through it */
  shot?: any;
  /** what one of the crowd is made of, looks only */
  body?: import('../src/enemies/homes.js').Body;
  /** a straw figure that does no harm, and which one downhill */
  dummy?: boolean; look?: number;
  /** one of your small marbles can't hit it again before this time */
  mT?: number;
  /** a boss's traits, see `Boss` */
  b?: Boss['b']; shieldHp?: number;
  /** thrown: stuck on a web, faded away, or walked into a pit by itself */
  hung?: boolean; dead?: boolean; fell?: boolean;
  /** the body that last bowled into it */
  by?: Enemy;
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
  /** the one a skeleton threw, while it is out. `ux`, `uz`: which way, length 1. `isStruck`: you sent it back */
  skull?: { x: number; y: number; z: number; ux: number; uz: number; bounces: number; isBack: boolean; isStruck: boolean } | null;
  /** one of the two that a splitting boss leaves */
  half?: boolean;
  /** you have met */
  seen?: boolean;
  /** how many it has dropped */
  hearts?: number;
}

/** Sizes and skills of the marble. They change during a run, so read them when you need them. */
export interface You {
  readonly radius: number;
  /** metres a second it takes to smash a grunt */
  readonly smashSpeed: number;
  /** what a full tilt gets you to on the flat, metres a second */
  readonly topSpeed: number;
  /** levels of the skills Heavy and Power */
  readonly heavy: number;
  readonly power: number;
}

export type Effect =
  | 'leap' | 'dig' | 'raise' | 'call' | 'run' | 'crash' | 'bounce' | 'lob' | 'spit' | 'bolts' | 'dazed'
  /* it took the hit: armor, a knight's shield, or a boss's */
  | 'hit' | 'armor' | 'sore' | 'blocked' | 'broken' | 'shield' | 'shieldDown' | 'held'
  /* the monsters that only live in one part of a run */
  | 'gong' | 'whirl' | 'hook' | 'hooked' | 'chainWarn' | 'caught' | 'chainSnap'
  | 'bellow' | 'wheel' | 'rollsOff' | 'bursts'
  /* a ring of fire closed */
  | 'loop'
  /* your ability */
  | 'arrow' | 'fireball' | 'boom' | 'knockback' | 'shieldUp' | 'recharged'
  /* a speed pad, downhill */
  | 'pad';

/** What enemies, skills and your ability may ask about the game and do in it. */
export interface Game {
  marble: { x: number; y: number; z: number; vx: number; vz: number; fall: unknown; air?: boolean };
  you: You;
  /** false once you are dead */
  isOn(): boolean;
  time(): number;
  isSlowed(): boolean;
  isFrozen(): boolean;
  isShielded(): boolean;
  isRushing(): boolean;
  /** you were hurt a moment ago */
  isSafe(): boolean;
  /** nothing can hurt you, for any reason */
  isImmune(): boolean;
  /** downhill */
  isRacing(): boolean;
  /** the marble's, metres a second */
  speed(): number;
  /** near top speed */
  isFast(): boolean;
  /** what your level multiplies your damage by */
  power(): number;
  /** a grunt's on the first floor, metres a second */
  enemySpeed(): number;
  /** the floor, or the wave in the arena mode */
  floorOrWave(): number;
  /** the part of the run you are in; null without parts */
  home(): import('../src/enemies/homes.js').Home | null;
  /** the arena's, behind a gate */
  isWayOutOpen(): boolean;
  /** how deep you are: the floor, or more in the arena behind a gate */
  depth(): number;
  enemies(): readonly Enemy[];
  groundY(x: number, z: number): number;
  /** A sound, and a shake of the screen when it's a big one. */
  effect(name: Effect): void;
  hurt(): void;
  /** Which way you tilt, drag or press, in the level's own directions. 0 to 1 long, about. */
  push(): { x: number; z: number };
  /** Throws everyone in a circle and hits those within `kill` metres, with a ring to show it. */
  burst(at: { x: number; y: number; z: number }, how: { radius: number; kill: number; damage: number; colour: string }): void;
  /** What your next hit is multiplied by. Asking uses it up. */
  useDoubles(): number;

  /* An enemy was hit */
  /** It took the hit: sparks. */
  clang(e: Enemy, push: { vx: number; vz: number }, isBoss: boolean): void;
  /** It didn't: it comes apart. */
  breakUp(e: Enemy, push: { vx: number; vz: number }, gen: number): void;
  /** What your skills and relics do with it, and the gems and gold it drops. */
  reward(e: Enemy, gen: number): void;
  /** The combo, the sound and the shake. */
  score(e: Enemy): void;
  roomEmpty(room: number): void;
  /** It lands with its weight on whatever is within `r` metres. */
  pound(e: Enemy, r: number): void;
  /** One that charges, whirls or throws a hook hits another enemy. `way`: which way that goes, length 1; else along `ax`, `az`. */
  trample(e: Enemy, other: Enemy, way?: { x: number; z: number }): void;

  /* Bosses only */
  bossDown(e: Boss): void;
  dropHeart(x: number, z: number): void;
  meetBoss(e: Boss): void;
  /** A boss lands: like `pound`, but the whole room feels it. */
  slam(x: number, z: number, r: number): void;
  /** Drag the marble along, unless it is shielded or falling. Metres a second. */
  pull(vx: number, vz: number): void;
  addHelper(x: number, z: number, room: number): void;
}
