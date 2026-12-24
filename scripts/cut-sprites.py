"""Cuts green-screen character sheets into the game's sprite sheets. Needs pillow and numpy.

    python3 scripts/cut-sprites.py out.webp CELL sheet1.png [sheet2.png ...]

Each input is one row of the output: four evenly spaced figures (enemies: front, facing right, back, facing left) on flat green.
Use CELL 0 to cut out a single object at 512 pixels tall instead.
"""
import sys
import numpy as np
from PIL import Image

def key(path):
    a = np.asarray(Image.open(path).convert('RGB')).astype(float); r, g, b = a[..., 0], a[..., 1], a[..., 2]
    alpha = np.clip(1 - (g - np.maximum(r, b) - 12) / 190, 0, 1); k = np.maximum(alpha, .2)[..., None]
    a = (a - (1 - k) * np.array([0, 250, 0])) / k                       # take the green screen back out of half-covered edge pixels
    a[..., 1] = np.minimum(a[..., 1], np.maximum(a[..., 0], a[..., 2]) + 2); alpha = np.clip((alpha - .25) / .7, 0, 1)
    return Image.fromarray(np.dstack([a, alpha * 255]).clip(0, 255).astype('uint8'), 'RGBA'), alpha > .5

def runs(line, least):
    out, s = [], None
    for i, v in enumerate([*line, False]):
        if v and s is None: s = i
        if not v and s is not None:
            if i - s > least: out.append((s, i))
            s = None
    return out

def bleed(im):  # colour the see-through pixels like their neighbours, so edges stay clean when the game shrinks the sheet
    a = np.asarray(im).astype(float); k = a[..., 3] / 255; rgb = a[..., :3].copy(); have = k > .6
    def blur(x, r):  # box average
        for ax in (0, 1):
            pad = [(0, 0), (0, 0)]; pad[ax] = (r + 1, r); c = np.cumsum(np.pad(x, pad), ax); n = x.shape[ax]
            x = (np.take(c, range(2 * r + 1, 2 * r + 1 + n), ax) - np.take(c, range(n), ax)) / (2 * r + 1)
        return x
    for r in (2, 4, 10):
        w = blur(have.astype(float), r); near = ~have & (w > .001)
        for c in range(3): rgb[..., c][near] = blur(rgb[..., c] * have, r)[near] / w[near]
        have |= near
    rgb[~have] = 90
    return Image.fromarray(np.dstack([rgb, a[..., 3]]).clip(0, 255).astype('uint8'), 'RGBA')

out, cell, files = sys.argv[1], int(sys.argv[2]), sys.argv[3:]
if not cell:
    im, solid = key(files[0]); ys, xs = np.where(solid); im = im.crop((xs.min() - 6, ys.min() - 6, xs.max() + 7, ys.max() + 7)); sheet = im.resize((round(im.width * 512 / im.height), 512), Image.LANCZOS)
else:
    sheet = Image.new('RGBA', (cell * 4, cell * len(files)))
    for row, f in enumerate(files):
        im, solid = key(f); cols = runs(solid.sum(0) > 3, 60); ys = np.where(solid.sum(1) > 3)[0]; assert len(cols) == 4, (f, cols)
        q = int(max(ys[-1] + 1 - ys[0], max(b - a for a, b in cols)) * 1.05)
        for k, (a, b) in enumerate(cols):
            c = im.crop((a, ys[0], b, ys[-1] + 1)); box = Image.new('RGBA', (q, q)); box.paste(c, ((q - c.width) // 2, q - c.height - q // 60)); sheet.paste(box.resize((cell, cell), Image.LANCZOS), (k * cell, row * cell))
bleed(sheet).save(out, quality=86, method=6, exact=True); print(out, sheet.size)
