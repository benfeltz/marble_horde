// What the tests put on the page, and what the game puts there for them.
interface Window {
  /** set before the page loads: the tests step and draw the frames themselves */
  __manual?: boolean;
  /** set by tests before the page loads: no pictures */
  __noArt?: boolean;
  /** src/test-hook.js */
  proto: any;
}
