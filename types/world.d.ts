// What a level is made of. For the type checker only (`just types`); nothing here is shipped.
export interface Box { x0: number; x1: number; z0: number; z1: number }

export interface Pit extends Box {
  y: number;
  /** the hole to the next floor */
  exit?: boolean;
  /** beside a platform whose rim has broken off: lava far below, and no walls */
  overLava?: boolean;
  /** a corridor without a floor, under a track. It is as high as the corridor would be, so it slopes, and enemies stop at its edge */
  gap?: boolean;
  /** of a gap: the corridor runs along x */
  flat?: boolean;
  /** where you are put back after falling in, downhill */
  out?: readonly number[];
  /** x and z of where you land when you fall through it, on the platform below: only in the depths */
  below?: readonly number[];
}

export interface LivePit extends Pit { shut?: boolean }

/** A room's layout never changes while you play. */
export interface Room {
  id: number; cx: number; cz: number; hx: number; hz: number; y: number;
  kind: string; depth: number; rot: number; gx?: number; gz?: number;
}
export interface LiveRoom extends Room { alive: number; awake: boolean; seen: boolean }

export interface Hall<R = Room> extends Box { flat: boolean; a: R; b: R }

/** A stretch of the downhill track. `ax`: does it run along x? */
export interface Stretch { kind: string; L: number; ax: boolean; x: number; y: number; z: number; i: number; end?: number; s?: number }
export interface Pad { x: number; z: number; ax: boolean; t?: number }

export interface Column { x: number; z: number; r: number; y?: number; rm?: number; vine?: boolean; web?: undefined }
/** A stretch of edge without a bank. `a`: the axis it faces, `in`: which way is into the room. */
export interface Strip { a: string; at: number; in: number; from: number; to: number; rm?: number; vine?: boolean; web?: boolean; r?: undefined }
export interface Patch { x: number; z: number; r: number; rm?: number }

/** A piece of the rim round a platform. `a`: the axis across it, `at`: where it stands on that axis, `in`: which way is onto the platform, `from`, `to`: along it. `holds`: nothing breaks it. `chain`: its place in the world's chains, if one holds it up. */
export interface Rim { a: string; at: number; in: number; from: number; to: number; rm: number; holds: boolean; cracked?: boolean; broken?: boolean; drop?: Box; chain?: number }
/** What a platform hangs from: a chain at `x`, `z` on its edge, going up and out along `ux`, `uz`. `strength`: boosts until it breaks. */
export interface Chain { rm: number; x: number; z: number; ux: number; uz: number; strength: number }
/** A fire bowl of the depths. `above`: x and z of where it can throw you, on the platform above. */
export interface Bowl { x: number; z: number; r: number; rm: number; above?: readonly number[] }

/** Running water in the sewers, from the first of its points to the last. The box is all of it, `reach` metres either side included. */
export interface Stream extends Track, Box {
  /** which of its ends lie in other water */
  meets?: { readonly start: boolean; readonly end: boolean };
  /** it ends in a drain */
  drains?: boolean;
}
/** Where water comes out of a pipe in a tall wall. `left`: the wall faces along x. */
export interface Source { x: number; z: number; left: boolean }
/** A corridor with a vault over it. `flat`: it runs along x. */
export interface Tunnel extends Box { flat: boolean }

/** A mine track, see src/rails/track.js. `points`: x and z, evenly spaced, `length`: metres. `reach`: how far off it catches you, metres. */
export interface Track { reach: number; points: readonly (readonly number[])[]; length: number; isLoop: boolean; breaks?: readonly Break[] }
/** A piece of track that is gone, from `s0` to `s1`, metres along it. `inX`, `inZ`: the way into the room from there, longer for a sharper throw. */
export interface Break { s0: number; s1: number; inX: number; inZ: number }
/** A minecart. `track`: which one it stands on, `s`: how far along, metres. */
export interface LaidCart { track: number; s: number }

export interface Door { x: number; z: number; left: boolean; id: number; look?: number }
export interface LiveDoor extends Door { used?: boolean }

export interface Dungeon {
  rooms: LiveRoom[]; halls: Hall<LiveRoom>[]; exit: LiveRoom;
  segs?: Stretch[]; pads?: Pad[]; den?: boolean; slope?: boolean; door?: LiveDoor | null;
}

export interface World {
  N: number; F: Uint8Array; H: Float32Array; RID: Int8Array;
  PITS: LivePit[]; PILLARS?: Column[]; strips?: Strip[]; muds?: Patch[]; ices?: Patch[]; tracks?: Track[]; carts?: LaidCart[]; bowls?: Bowl[]; rims?: Rim[]; chains?: Chain[]; streams?: Stream[]; sources?: Source[]; drains?: { x: number; z: number }[]; tunnels?: Tunnel[];
  pal: readonly string[]; tex: string; D: Dungeon | null; lab?: boolean;
  /** lit like the sewers; a mine has its own light all the same */
  dark?: boolean;
  /** The depths, whatever its floor is made of. */
  deep?: boolean;
  /** draws itself */
  bare?: boolean;
  ramp(x: number, z: number): boolean;
}
