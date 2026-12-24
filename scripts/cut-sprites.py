"""Cuts green-screen character sheets into the game's sprite sheets. Needs pillow and numpy.

    python3 scripts/cut-sprites.py out.webp CELL row1.png row2.png+row2-moves.png ...

Each argument is one row of the output: four evenly spaced figures (enemies: front, facing right, back, facing left) on flat green.
Add "+moves.png" for animation: a picture with the same four views in two rows, which become frames 2 and 3 (columns 5-8, 9-12).
Write "+~walk.png" for a walk: seen from the front and back, frame 3 is then frame 2 mirrored, which is the opposite step.
Moves are scaled to match the first picture and lined up by the head, so nothing jitters. The printed "zoom" list goes in the
manifest: it says how much bigger to draw each row, because room for wide strides makes the figure smaller in its cell.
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

def split(solid, parts, axis):  # cut lines through the emptiest place near each even division
    line = solid.sum(axis); n = len(line); w = n // (parts * 3); cuts = [0]
    for k in range(1, parts):
        c = n * k // parts; seg = line[c - w:c + w]; low = np.where(seg == seg.min())[0]; cuts.append(c - w + int(low[len(low) // 2]))
    return list(zip(cuts, [*cuts[1:], n]))

def figures(path, rows):  # -> rows of four trimmed (picture, x of the head)
    im, solid = key(path); out = []
    for y0, y1 in split(solid, rows, 1):
        line = []
        for x0, x1 in split(solid[y0:y1], 4, 0):
            s = solid[y0:y1, x0:x1]; parts = [q for q in runs(s.sum(0) > 2, 3) if s[:, q[0]:q[1]].sum() > .004 * s.sum()]; xs = [parts[0][0], parts[-1][1] - 1]; ys = np.where(s.sum(1) > 2)[0]; x, y, r, b = xs[0], ys[0], xs[-1] + 1, ys[-1] + 1
            top = s[y:y + max(1, int((b - y) * .45)), x:r]; line.append((im.crop((x0 + x, y0 + y, x0 + r, y0 + b)), float((top.sum(0) * np.arange(r - x)).sum() / top.sum()), s.sum()))
        out.append(line)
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
    data = []
    for f in files:
        base, *more = f.split('+'); frames = figures(base, 1); area = sum(x[2] for x in frames[0])
        for m in more:
            walk = m[0] == '~'; two = figures(m.lstrip('~'), 2)
            if walk:
                for v in (0, 2): c, h, n = two[0][v]; two[1][v] = (c.transpose(Image.FLIP_LEFT_RIGHT), c.width - h, n)
            for line in two:
                k = (area / sum(x[2] for x in line)) ** .5; frames.append([(c.resize((round(c.width * k), round(c.height * k)), Image.LANCZOS), h * k, 0) for c, h, _ in line])
        data.append(frames)
    sheet = Image.new('RGBA', (cell * 4 * max(map(len, data)), cell * len(files))); zoom = []
    for row, frames in enumerate(data):
        mid = [c.width / 2 - h for c, h, _ in frames[0]]                                 # head to middle, per view, as in the still picture
        size = lambda fs: max(max(c.height, 2 * max(c.width - h - mid[v], h + mid[v])) for line in fs for v, (c, h, _) in enumerate(line)) * 1.04
        q = int(size(frames)); zoom.append(round(q / size(frames[:1]), 3))
        for n, line in enumerate(frames):
            for v, (c, h, _) in enumerate(line):
                box = Image.new('RGBA', (q, q)); box.paste(c, (round(q / 2 - h - mid[v]), q - c.height - q // 60)); sheet.paste(box.resize((cell, cell), Image.LANCZOS), ((n * 4 + v) * cell, row * cell))
    print('zoom', zoom)
bleed(sheet).save(out, quality=86, method=6, exact=True); print(out, sheet.size)
