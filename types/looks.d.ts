// What the sounds and shaking of the game may do to the screen. For the type checker only (`just types`); nothing here is shipped.

export interface Looks {
  /** adds to the shaking, but never beyond `most` */
  shake(by: number, most: number): void;
  shakeTo(much: number): void;
  /** never less than it already is */
  shakeAtLeast(much: number): void;
  /** big words in the middle of the screen */
  say(text: string): void;
}
