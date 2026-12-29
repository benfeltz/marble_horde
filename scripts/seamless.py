"""Makes a picture tile by fading each edge into the opposite one. Needs pillow and numpy.

    python3 scripts/seamless.py in.png out.webp [SIZE] [cut | free]

cut: join the edges along the line where they differ least instead. Better for bricks and slabs, which show double in a fade.
Their rows run from left to right, so top and bottom are joined along a straight joint.
free: the same for slabs that don't lie in rows: that join may wander too.
"""
import sys
import numpy as np
from PIL import Image

src, out, size = sys.argv[1], sys.argv[2], int((sys.argv[3:] or [1024])[0])
def cut(a, b, step):
    """Joins the last b rows to the first b along the cheapest path across, which may move `step` rows a pixel."""
    end, start = a[len(a) - b:], a[:b]; cost = ((end - start) ** 2).sum(2); best = cost.copy()
    for x in range(1, best.shape[1]):
        p = np.pad(best[:, x - 1], step, constant_values=np.inf); best[:, x] += np.min([p[k:k + b] for k in range(2 * step + 1)], 0)
    y = int(best[:, -1].argmin()); mask = np.zeros(cost.shape)
    for x in range(best.shape[1] - 1, -1, -1):
        mask[:, x] = np.clip((np.arange(b) - y) / 3 + .5, 0, 1)
        lo = max(0, y - step); y = lo + int(best[lo:y + step + 1, x - 1].argmin()) if x else y
    m = mask[..., None]; return np.concatenate([end * (1 - m) + start * m, a[b:len(a) - b]]), best[:, -1].min()

a = np.asarray(Image.open(src).convert('RGB')).astype(float)
for ax in (0, 1):
    a = np.moveaxis(a, ax, 0); n = len(a); b = n // 6
    if 'cut' in sys.argv or 'free' in sys.argv: a = np.moveaxis(min((cut(a[:n - k], b, 2 if 'free' in sys.argv else 2 * ax) for k in range(0, 72, 3)), key=lambda r: r[1])[0], 0, ax); continue
    t = np.linspace(0, 1, b)[:, None, None]; t = t * t * (3 - 2 * t)
    a = np.concatenate([a[n - b:] * (1 - t) + a[:b] * t, a[b:n - b]]); a = np.moveaxis(a, 0, ax)
Image.fromarray(a.clip(0, 255).astype('uint8')).resize((size, size), Image.LANCZOS).save(out, quality=80, method=6); print(out, size)
