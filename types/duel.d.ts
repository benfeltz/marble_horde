// The duel of two marbles. For the type checker only (`just types`); nothing here is shipped.

/** Anything round that rolls on the platform: you or the rival. Metres, and metres a second. */
export interface Roller { x: number; y: number; z: number; vx: number; vy: number; vz: number; radius: number; mass: number }

/** Who you are up against. `cls`: its class, so its ability. `skills`: ids from the skills table. `hat`, `back`: ids of items, or null. */
export interface Character { name: string; called: string; cls: string; skills: readonly string[]; hat: string | null; back: string | null }

/** What the rival is busy with. `left`: seconds until it does something else. `side`: which way round it circles, 1 or -1. `ax`, `az`: where it charges, length 1. Tired, it still minds the edge; dazed, it doesn't. */
export interface Mind { doing: 'stalk' | 'aim' | 'charge' | 'tired' | 'dazed'; left: number; side: number; ax: number; az: number }

/** A stretch of the stone rim. `isCracked`: the next hard hit breaks it. `isGone`: there is a gap. `fell`: when it broke, on the duel's clock. */
export interface Piece { isCracked: boolean; isGone: boolean; fell: number }

/** One of the four chains. `angle`: where it holds the platform, radians. `strength`: boosts it still takes. `fell`: as above. */
export interface Chain { angle: number; strength: number; fell: number }
