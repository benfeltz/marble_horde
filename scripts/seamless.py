"""Makes a picture tile by fading each edge into the opposite one. Needs pillow and numpy.

    python3 scripts/seamless.py in.png out.webp [SIZE]
"""
import sys
import numpy as np
from PIL import Image

src, out, size = sys.argv[1], sys.argv[2], int((sys.argv[3:] or [1024])[0])
a = np.asarray(Image.open(src).convert('RGB')).astype(float)
for ax in (0, 1):
    a = np.moveaxis(a, ax, 0); n = len(a); b = n // 6
    t = np.linspace(0, 1, b)[:, None, None]; t = t * t * (3 - 2 * t)
    a = np.concatenate([a[n - b:] * (1 - t) + a[:b] * t, a[b:n - b]]); a = np.moveaxis(a, 0, ax)
Image.fromarray(a.clip(0, 255).astype('uint8')).resize((size, size), Image.LANCZOS).save(out, quality=80, method=6); print(out, size)
