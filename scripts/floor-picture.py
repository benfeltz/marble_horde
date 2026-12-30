"""Turns a generated floor into one the game can colour: seamless, bright and nearly without colour of its own. Needs pillow and numpy.

    python3 scripts/floor-picture.py in.png assets/textures/floor-earth.webp [COLOUR] [cut | free]

COLOUR: how much of its own colour stays, 0 to 1 (0.25). The game multiplies the picture by the level's colours.
cut, free: see seamless.py.
"""
import subprocess
import sys
import tempfile
import numpy as np
from PIL import Image

src, out, colour = sys.argv[1], sys.argv[2], float((sys.argv[3:] or [0.25])[0])
MEAN = 212  # of 255, like the other floors
a = np.asarray(Image.open(src).convert('RGB')).astype(float)
grey = a.mean(2, keepdims=True)
tint = a / np.maximum(grey, 1); tint /= tint.mean((0, 1))
lo, hi = np.percentile(grey, [1, 99]); g = ((grey - lo) / (hi - lo)).clip(0, 1)
power = 1.0
for _ in range(30): power *= 1 + ((95 + 160 * g ** power).mean() - MEAN) / 300
b = (95 + 160 * g ** power) * (1 + (tint - 1) * colour)
with tempfile.NamedTemporaryFile(suffix='.png') as f:
    Image.fromarray(b.clip(0, 255).astype('uint8')).save(f.name)
    subprocess.run([sys.executable, 'scripts/seamless.py', f.name, out, '1024', *sys.argv[4:]], check=True)
