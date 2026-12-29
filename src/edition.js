// Which edition of the game this is. The website has two: /play for everyone, and /next with the newest work, which keeps its own save.

/** The experimental one at /next. `scripts/web.mjs` marks its page. */
export const IS_NEXT = 'next' in (globalThis.document?.documentElement?.dataset ?? {});

/** What to call something in the browser's storage. Both editions share one, and trying new things must not touch a real save. @param {string} name */
export const keyFor = name => (IS_NEXT ? `${name}-next` : name);
