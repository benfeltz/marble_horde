// The deep enemies, from floor 4 on: each kind asks for a different way of rolling. Numbers only; how they think is in deep.js.

/** `from`: the floor it starts on. `row`: in the picture sheet. `s`: size. `hp`, `sp`: health and speed against a grunt's 1. `h`: height of the picture. */
export const DEEP = {
  knight: { from: 4, row: 0, s: 1.3, hp: 1.5, sp: 0.72, h: 1.9 },
  ram: { from: 5, row: 1, s: 1.35, hp: 1.5, sp: 0.8, h: 1.5 },
  spider: { from: 6, row: 2, s: 1.05, hp: 1.1, sp: 0.95, h: 1.6 },
  mole: { from: 7, row: 3, s: 1.3, hp: 1.8, sp: 1.35, h: 1.6 },
  snake: { from: 7, row: 4, s: 1.25, hp: 1.3, sp: 1.55, h: 1.6 },
  caller: { from: 8, row: 5, s: 1.3, hp: 1.7, sp: 0.7, h: 1.85 },
};
for (const kind of Object.values(DEEP)) Object.freeze(kind);
Object.freeze(DEEP);

export const isDeep = e => e.kind in DEEP;

/** Which kinds a room gets: the newest one always turns up on its first floor, the rest are drawn at random. */
export function deepPack(floor) {
  const all = Object.keys(DEEP).filter(k => DEEP[k].from <= floor);
  const pack = all.filter(k => DEEP[k].from === floor);
  const others = all.filter(k => !pack.includes(k));
  const size = floor < 5 ? 1 : floor < 7 ? 2 : 3;
  while (pack.length < size && others.length) pack.push(...others.splice((Math.random() * others.length) | 0, 1));
  return pack;
}
