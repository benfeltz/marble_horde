"""Turns raw clips into game sounds. Needs numpy and ffmpeg.

    python3 scripts/make-sounds.py effect in.mp3 assets/sounds/hit.m4a
    python3 scripts/make-sounds.py music in.mp3 assets/sounds/music-crystal.m4a BPM

Effects start on their first loud moment (so they feel instant), fade out and share one loudness.
Music becomes a loop of whole phrases of four bars whose end fades into its beginning. BPM is what you asked for: it measures the real one,
up to a tenth off. A loop has 24 bars at most. It prints the loop length for the manifest: the file has a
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
    a = load(2); x = int(.35 * SR); on = np.where(np.abs(a).max(1) > .03)[0]; a = a[on[0]:on[-1]]; hop = 256; fps = SR / hop
    frames = np.lib.stride_tricks.sliding_window_view(a.mean(1), 2048)[::hop] * np.hanning(2048); spec = np.log1p(50 * np.abs(np.fft.rfft(frames, axis=1)))
    beats = np.maximum(0, np.diff(spec, axis=0)).sum(1); beats -= np.convolve(beats, np.ones(60) / 60, 'same')
    def fits(bpm): return sum(np.corrcoef(beats[:-lag], beats[lag:])[0, 1] for lag in (round(240 / bpm / 4 * fps * k) for k in (1, 2, 4, 8, 16)))
    asked = float(sys.argv[4]); bpm = max(np.arange(asked * .9, asked * 1.1, .05), key=fits)
    bands = np.stack([spec[:, p:q].mean(1) for p, q in ((1, 6), (6, 14), (14, 30), (30, 70), (70, 160), (160, 400))], 1); bands -= bands.mean(0); found = []
    for bars in (4, 8, 12, 16, 20, 24):  # where it sounds most like its start, a longer loop if that is nearly as good
        for nudge in range(-9, 10):
            k = round(bars * 240 / bpm * fps) + nudge; m = min(int(6 * fps), len(bands) - k)
            if m > fps: found.append((np.corrcoef(bands[:m].ravel(), bands[k:k + m].ravel())[0, 1], k * hop, bars))
    if not found: sys.exit(f'{src} is too short: it needs four bars and a second more')
    found = [f for f in found if f[2] > 8] or found  # short loops only if there is nothing longer
    top = max(found)[0]; best = max((f for f in found if f[0] > top - .12), key=lambda f: (f[2], f[0]))
    c, L, bars = best; x = min(x, len(a) - L); t = np.linspace(0, np.pi / 2, x)[:, None]; loop = a[:L].copy(); loop[:x] = a[:x] * np.sin(t) + a[L:L + x] * np.cos(t)
    p = int(.1 * SR); full = np.concatenate([loop[-p:], loop, loop[:int(.4 * SR)]]); full *= .13 / np.sqrt((full ** 2).mean()); full = np.tanh(full)
    save(full, '96k'); print(out, 'loop', round(L / SR, 4), 'bars', bars, 'bpm', round(bpm, 2), 'match', round(c, 2))
