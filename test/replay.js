// Plays a run by itself, the same way every time, and writes down how it went. test/replay.py runs it in the page.
// Everything it decides comes from the game's state and the seeded random numbers.
let seed = 1;
const seededRandom = () => { seed = (seed * 16807) % 2147483647; return (seed - 1) / 2147483646; };

const steps = [[1, 0], [-1, 0], [0, 1], [0, -1]];
let staying = false; // in the arena behind the gates, whatever is open
const inPit = (x, z) => window.proto.PITS.some(p => {
  const wide = p.exit ? 2 : .5;
  return (!p.exit || (staying && window.proto.den)) && x > p.x0 - wide && x < p.x1 + wide && z > p.z0 - wide && z < p.z1 + wide;
});

// How many cells every cell is from the target, going round pits.
const distances = to => {
  const P = window.proto, N = P.N, h = N / 2, d = new Int16Array(N * N).fill(-1), queue = [Math.floor(to.z + h) * N + Math.floor(to.x + h)];
  d[queue[0]] = 0;
  for (let a = 0; a < queue.length; a++) {
    const x = queue[a] % N, z = Math.floor(queue[a] / N);
    for (const [dx, dz] of steps) {
      const k = (z + dz) * N + x + dx;
      if (x + dx < 0 || x + dx >= N || !P.F[k] || d[k] >= 0 || inPit(x + dx - h + .5, z + dz - h + .5)) continue;
      d[k] = d[queue[a]] + 1;
      queue.push(k);
    }
  }
  return d;
};

// The open hole, else the boss chest, else the nearest enemy, else the exit.
const target = () => {
  const P = window.proto, { M } = P;
  const hole = P.PITS.find(p => p.exit);
  if (hole && !hole.shut && !(staying && P.den)) return { x: (hole.x0 + hole.x1) / 2, z: (hole.z0 + hole.z1) / 2 };
  const chest = P.chests.find(c => c.gold && !c.open);
  if (chest) return chest;
  let best = null, near = 1e9;
  for (const e of P.E) {
    const l = Math.hypot(e.x - M.x, e.z - M.z) + (e.awake || !P.D ? 0 : 15);
    if (!e.mode && l < near) { near = l; best = e; }
  }
  return best || (P.D && P.D.exit ? { x: P.D.exit.cx, z: P.D.exit.cz } : { x: 0, z: 0 });
};

// Four cells further along the way to the target.
const ahead = d => {
  const P = window.proto, { M } = P, N = P.N, h = N / 2;
  let x = M.x, z = M.z;
  for (let n = 0; n < 4; n++) {
    const k = Math.floor(z + h) * N + Math.floor(x + h);
    let to = k, low = d[k] < 0 ? 1e9 : d[k];
    for (const a of [-1, 0, 1]) for (const b of [-1, 0, 1]) {
      const q = k + b * N + a;
      if (P.F[q] && d[q] >= 0 && d[q] < low) { low = d[q]; to = q; }
    }
    x = to % N - h + .5;
    z = Math.floor(to / N) - h + .5;
  }
  return { x, z };
};

const r = v => Math.round(v * 1000) / 1000;
const look = () => {
  const P = window.proto, { S, M } = P, place = P.race ? 'slope' : P.den ? 'den' : S.boss ? 'boss' : S.mode;
  let sum = 0;
  for (const e of P.E) sum += e.x + e.z * 3 + (e.hp || 0) * 7;
  return [r(S.time), S.floor, place, r(M.x), r(M.y), r(M.z), r(M.vx), r(M.vz), S.hp, S.ko, S.xp, S.level, S.gold, P.E.length, r(sum), P.shots.length + P.foe.length + P.booms.length, seed];
};

// Tilts toward the target. Stuck for four seconds: rolls off some other way for a moment.
const driver = () => {
  const { M, inp } = window.proto;
  let to = null, d = null, wiggle = 0, side = [0, 0], last = [1e9, 0];
  return i => {
    if (i % 20 === 1) { to = target(); d = distances(to); }
    let p = ahead(d);
    if (p.x === M.x && p.z === M.z) p = to;
    const gx = p.x - M.x, gz = p.z - M.z, l = Math.hypot(gx, gz) || 1;
    [inp.tx, inp.ty] = [(gx - gz) / l * .7071, (-gx - gz) / l * .7071];
    if (i % 240 === 0) {
      if (Math.hypot(M.x - last[0], M.z - last[1]) < 2) { wiggle = 50; const a = Math.random() * 7; side = [Math.cos(a), Math.sin(a)]; }
      last = [M.x, M.z];
    }
    if (wiggle > 0) { wiggle--; [inp.tx, inp.ty] = side; }
  };
};

// The game shuffles by sorting with random answers, and browsers change how they sort while they run. This one never does.
const fixedSort = function (compare = (a, b) => (String(a) < String(b) ? -1 : 1)) {
  for (let i = 1; i < this.length; i++) {
    const v = this[i];
    let j = i;
    while (j > 0 && compare(this[j - 1], v) > 0) { this[j] = this[j - 1]; j--; }
    this[j] = v;
  }
  return this;
};

const start = ({ mode, cls, seed: from, skills, floor = 1, den = false, stay = false }) => {
  const P = window.proto;
  seed = from;
  staying = stay;
  Math.random = seededRandom;
  Array.prototype.sort = fixedSort;
  P.ren.render = () => {}; // everything but the drawing itself
  P.setClass(cls);
  P.SAVE.own = skills ? Object.keys(P.UP).filter(k => P.UP[k].cost) : [];
  P.setMode(mode);
  P.begin();
  P.inp.tilt = true;
  while (P.S.floor < floor && mode === 'dungeon') P.descend();
  if (!den) return;
  while (!P.D.door) { P.S.floor--; P.descend(); } // you come back out of its gate
  P.enterDen();
};

window.replay = run => {
  const P = window.proto, { S, inp } = P, { seconds, god = true } = run;
  start(run);
  const log = [look()], drive = driver();
  for (let i = 1; i <= seconds * 60 && S.on; i++) {
    if (god) S.hp = Math.max(S.hp, 4);
    drive(i);
    if (i % 45 === 0) P.useAbility();
    if (i % 200 === 0) P.boost(inp.tx, inp.ty);
    P.update(1 / 60);
    if (i % 4 === 0) P.render();
    if (P.choice.open) P.autoPick();
    if (i % 120 === 0) log.push(look());
  }
  log.push(look());
  return log;
};
