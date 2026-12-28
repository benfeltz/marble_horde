// What enemies throw and mark on the ground. For the type checker only (`just types`); nothing here is shipped.
export interface Point { x: number; z: number }

/**
 * One attack under way. `t` counts seconds from when it starts and is below 0 while it waits its turn.
 * mark: only a warning. lob: spit in the air, lands on `tx`,`tz` after `T`. bolt: flies flat.
 * zone: burns for `life` after a warning of `T`. ring: grows from a slam, open towards `gap`.
 */
export interface Attack extends Point {
  k: 'mark' | 'lob' | 'bolt' | 'zone' | 'ring';
  id?: number;
  t: number;
  dead?: boolean;
  /** seconds of warning */
  T?: number;
  r?: number;
  y?: number;
  x0?: number; y0?: number; z0?: number;
  tx?: number; tz?: number;
  vx?: number; vz?: number;
  /** who fired it, so a shield can send it back */
  by?: { x: number; z: number; mode?: number };
  /** your shield sent it back: it hurts enemies now */
  back?: boolean;
  life?: number;
  /** radians */
  gap?: number;
  /** metres a second */
  v?: number;
}

export interface Bomb extends Point { y: number; t: number; T: number; r: number; own?: boolean; dead?: boolean }

/** What attacks need to know about you, and what they do to you. */
export interface Target {
  marble: { x: number; y: number; z: number; air: unknown; fall: unknown };
  /** the marble's radius. Read it each time: the Heavy skill makes the marble bigger. */
  readonly radius: number;
  /** false while something protects you from everything, or you are falling */
  canHurt(): boolean;
  /** the comet relic: too fast for shots */
  isShotproof(): boolean;
  isShielded(): boolean;
  /** Returns false when that was your last heart. */
  hurt(): boolean;
}
export interface ShotTarget extends Target {
  groundY(x: number, z: number): number;
  /** Is the bottom of the marble less than `h` metres above the ground at x, z? */
  isLow(x: number, z: number, h: number): boolean;
  onSplash(): void;
  onReflect(): void;
  /** A shot you sent back: hit the enemy it touches. Returns whether there was one. */
  hitEnemy(shot: Readonly<Attack>): boolean;
}
export interface BombTarget extends Target {
  onExplode(bomb: Readonly<Bomb>): void;
}
