"""Turns raw clips into game sounds. Needs numpy and ffmpeg.

    python3 scripts/make-sounds.py effect in.mp3 assets/sounds/hit.m4a
    python3 scripts/make-sounds.py music in.mp3 assets/sounds/music-crystal.m4a BPM

Effects start on their first loud moment (so they feel instant), fade out and share one loudness.
Music becomes a loop of whole bars whose end fades into its beginning. It prints the loop length for the manifest: the file has a
little extra at both ends because players add silence around .m4a audio, so the game loops from 0.1 s to 0.1 s + length.
"""
import subprocess
import sys
import numpy as np

kind, src, out = sys.argv[1:4]; SR = 44100
def load(ch): return np.frombuffer(subprocess.run(['ffmpeg', '-v', 'error', '-nostdin', '-i', src, '-ac', str(ch), '-ar', str(SR), '-f', 'f32le', '-'], capture_output=True, check=True).stdout, 'f4').reshape(-1, ch).astype(float)
def save(a, rate): subprocess.run(['ffmpeg', '-y', '-v', 'error', '-f', 'f32le', '-ar', str(SR), '-ac', str(a.shape[1]), '-i', '-', '-c:a', 'aac', '-b:a', rate, '-movflags', '+faststart', out], input=a.astype('f4').tobytes(), check=True)

if kind == 'effect':
    a = load(1); e = np.abs(a[:, 0]); on = np.where(e > e.max() * .08)[0]; a = a[max(0, on[0] - 90):min(len(a), on[-1] + 2000)]
    a[:60] *= np.linspace(0, 1, 60)[:, None]; n = min(len(a) // 4, 4000); a[-n:] *= np.linspace(1, 0, n)[:, None] ** 2
    w = 2205; loud = max(np.sqrt((a[i:i + w] ** 2).mean()) for i in range(0, max(1, len(a) - w), w // 2)); a = np.tanh(a * .3 / loud * 1.1) * .85
    save(a, '80k'); print(out, round(len(a) / SR, 2), 's')
else:
    a = load(2); bar = 240 / float(sys.argv[4]) * SR; x = int(.35 * SR); e = np.abs(a).max(1); on = np.where(e > .03)[0]; a = a[on[0]:on[-1]]
    env = np.sqrt(np.convolve((a ** 2).mean(1), np.ones(441) / 441, 'same'))[::441]; env = np.maximum(0, np.diff(env)); best = None
    for bars in range(int((len(a) - x) / bar), int(len(a) / bar * .7), -1):  # the whole number of bars after which it sounds most like its start
        for nudge in range(-6, 7):
            k = int(bars * bar / 441) + nudge; m = min(len(env) - k, 400)
            if m < 30: continue
            c = np.corrcoef(env[:m], env[k:k + m])[0, 1]
            if best is None or c > best[0]: best = (c, k * 441, bars)
    c, L, bars = best; x = min(x, len(a) - L); t = np.linspace(0, np.pi / 2, x)[:, None]; loop = a[:L].copy(); loop[:x] = a[:x] * np.sin(t) + a[L:L + x] * np.cos(t)
    p = int(.1 * SR); full = np.concatenate([loop[-p:], loop, loop[:int(.4 * SR)]]); full *= .13 / np.sqrt((full ** 2).mean()); full = np.tanh(full)
    save(full, '96k'); print(out, 'loop', round(L / SR, 4), 'bars', bars, 'match', round(c, 2))
