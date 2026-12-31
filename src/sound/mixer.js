/**
 * Everything you hear. Sounds are looked up by asset id, like art; `play` says false when it couldn't, so the caller can beep instead.
 * Browsers only allow sound after a tap, so `start` must run inside one. The iPhone's silent switch mutes all of it, as in most games.
 */
const GAP = {
  'sfx.hit': 0.045,
  'sfx.bones': 0.045,
  'sfx.chatter': 1.2,
  'sfx.big': 0.09,
  'sfx.orb': 0.045,
  'sfx.wall': 0.09,
  'sfx.spit': 0.08,
  'sfx.shots': 0.15,
  'sfx.boom': 0.08,
  'sfx.pound': 0.12,
  'sfx.splat': 0.045,
  'sfx.offrail': 0.25,
  'sfx.mud': 0.4,
  'sfx.ice': 0.4,
  'sfx.wheelroll': 0.3,
}; // seconds before the same sound may start again
const ALWAYS = new Set([
  'sfx.hatch',
  'sfx.hatchshut',
  'sfx.gate',
  'sfx.crumble',
  'sfx.snap',
  'sfx.sizzle',
  'sfx.fall',
  'sfx.clear',
  'sfx.collapse',
  'sfx.chestland',
  'sfx.boostready',
  'sfx.recharged',
  'sfx.appear',
]); // these tell you what happened, with no words on screen, so a noisy crowd never crowds them out
const VOICES = 14,
  FADE = 0.9,
  PAD = 0.1; // PAD: every music file starts this long before its loop does (scripts/make-sounds.py)

export class Mixer {
  constructor(assets) {
    this.assets = assets;
    this.ac = null;
    this.fx = true;
    this.music = true;
    this.buf = new Map();
    this.last = new Map();
    this.live = new Set();
    this.want = null;
    this.now = null;
    this.low = false;
    document.addEventListener('visibilitychange', () => {
      if (!this.ac) return;
      if (document.hidden) this.ac.suspend().catch(() => {});
      else this.ac.resume().catch(() => {});
    });
  }

  start() {
    try {
      if (!this.ac) {
        if (navigator.audioSession) navigator.audioSession.type = 'ambient'; // obey the silent switch, and leave the player's own music playing
        const ac = (this.ac = new (window.AudioContext || window.webkitAudioContext)());
        const squash = ac.createDynamicsCompressor();
        squash.threshold.value = -14;
        squash.ratio.value = 6;
        squash.connect(ac.destination); // a whole crowd landing at once stays listenable
        this.fxOut = ac.createGain();
        this.fxOut.connect(squash);
        this.musicOut = ac.createGain();
        this.musicOut.connect(squash);
        this.set();
      }
      if (this.ac.state !== 'running' && !document.hidden) this.ac.resume().catch(() => {});
      this.prime();
      this.#tune();
    } catch (e) {
      console.warn('[sound]', e);
    }
  }
  get on() {
    return this.ac?.state === 'running';
  }

  /** Decode the effects ahead of time, so the first smash isn't silent. */
  prime() {
    if (this.ac) for (const id of this.assets.group('core')) if (id.startsWith('sfx.')) this.#decode(id);
  }

  #decode(id) {
    if (this.buf.has(id)) return this.buf.get(id);
    const raw = this.assets.sound(id);
    if (!raw || !this.ac) return Promise.resolve(null);
    const p = this.ac.decodeAudioData(raw.slice(0)).then(
      b => {
        p.ready = b;
        return b;
      },
      () => null,
    );
    this.buf.set(id, p);
    return p;
  }

  /** `wait`: seconds to hold it back, to let the sound that caused it go first. */
  play(id, vol = 0.6, rate = 1, wait = 0) {
    if (!this.on) return false;
    if (!this.fx) return true;
    const b = this.#decode(id).ready;
    if (!b) return false;
    const t = this.ac.currentTime;
    if (t - (this.last.get(id) ?? -9) < (GAP[id] || 0) || (this.live.size >= VOICES && !ALWAYS.has(id))) return true;
    this.last.set(id, t);
    const n = this.ac.createBufferSource(),
      g = this.ac.createGain();
    n.buffer = b;
    n.playbackRate.value = rate;
    g.gain.value = vol;
    n.connect(g).connect(this.fxOut);
    this.live.add(n);
    n.onended = () => {
      this.live.delete(n);
      g.disconnect();
    };
    n.start(t + wait);
    return true;
  }

  /** A falling beep. @param {number} pitch Hz @param {number} volume @param {number} seconds */
  beep(pitch, volume, seconds) {
    if (!this.on || !this.fx) return;
    const now = this.ac.currentTime;
    const tone = this.ac.createOscillator();
    const loud = this.ac.createGain();
    tone.type = 'triangle';
    tone.frequency.setValueAtTime(pitch, now);
    tone.frequency.exponentialRampToValueAtTime(pitch * 0.35, now + seconds);
    loud.gain.setValueAtTime(volume, now);
    loud.gain.exponentialRampToValueAtTime(0.001, now + seconds);
    tone.connect(loud).connect(this.fxOut);
    tone.start(now);
    tone.stop(now + seconds);
  }

  /** Say what should be playing, as often as you like. It loads the track if needed and fades across. Null means silence. */
  track(id) {
    if (id === this.want) return;
    this.want = id;
    this.#tune();
  }

  /** Quieter music, for menus on top of the game. */
  duck(low) {
    if (low !== this.low) {
      this.low = low;
      this.set();
    }
  }

  /** Apply the switches. */
  set() {
    if (!this.ac) return;
    const t = this.ac.currentTime;
    this.fxOut.gain.setTargetAtTime(this.fx ? 1 : 0, t, 0.02);
    this.musicOut.gain.setTargetAtTime(this.low ? 0.2 : 0.42, t, 0.12);
    this.#tune();
  }

  async #tune() {
    const id = this.music ? this.want : null;
    if (!this.ac || (this.now?.id ?? null) === id) return;
    if (id && !this.assets.sound(id)) {
      if (!this.assets.ready) return;
      const r = await this.assets.load(id);
      if (r && this.want === id) this.#tune();
      return;
    }
    const b = id ? await this.#decode(id) : null;
    if (id !== (this.music ? this.want : null) || (this.now?.id ?? null) === id || (id && !b)) return;
    const t = this.ac.currentTime,
      old = this.now;
    this.now = null;
    if (old) {
      old.g.gain.cancelScheduledValues(t);
      old.g.gain.setTargetAtTime(0, t, FADE / 3);
      old.n.stop(t + FADE * 2);
      this.buf.delete(old.id);
    } // decoded music is about 10 MB a track, so keep only the one playing
    if (!id) return;
    const n = this.ac.createBufferSource(),
      g = this.ac.createGain();
    n.buffer = b;
    n.loop = true;
    n.loopStart = PAD;
    n.loopEnd = PAD + (this.assets.manifest.assets[id].loop || b.duration - PAD * 2);
    g.gain.setValueAtTime(0, t);
    g.gain.linearRampToValueAtTime(1, t + (old ? FADE : 0.15));
    n.connect(g).connect(this.musicOut);
    n.start(t, PAD);
    this.now = { id, n, g };
  }
}
