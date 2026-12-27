"""The cap: six stitched panels in the class colour, a curved yellow peak and a star badge."""
import os, sys; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from kit import *

WHITE, SEAM, PEAK, PEAK_LO, STITCH, GOLD, INK = map(rgb, ('#ffffff', '#b4b4c4', '#ffcb2e', '#e8940f', '#fff3c4', '#ffe066', '#2a2350')); m = Model()
m.paint = 'class'
puff = lambda p, a, v: Vector((p.x, p.y, p.z)) * (1 + .022 * abs(math.sin(3 * a + math.pi / 2)) ** .6 * math.sin(min(1, v * 1.05) * math.pi)) + Vector((0, -.02 * v, 0))
dome = m.lathe([(.48, -.07), (.49, .06), (.465, .22), (.36, .38), (.19, .47), (0, .495)], 48, 14, lambda u, v: mix(SEAM, WHITE, smooth(0, .25, v)), puff)
for i in range(6):
    a = i * TAU / 6
    for s in (-1, 1): m.stitches(lambda t: dome(a + s * .055 / (1.02 - .85 * t), lerp(.10, .9, t)) * 1.012, 13, .006, SEAM, up=(math.cos(a), math.sin(a), .5))
m.tube(ring(.487, -.06), .022, SEAM, n=48, sides=6, loop=True)
m.paint = ''
for i in range(6): p = dome((i + .5) * TAU / 6, .74); m.ball((.022, .022, .014), INK, at=Matrix.Translation(p * 1.01) @ p.to_track_quat('Z', 'Y').to_matrix().to_4x4(), nu=8, nv=4)
m.ball((.062, .062, .036), GOLD, at=Matrix.Translation((0, -.02, .50)), nu=12, nv=6)
# --- the peak: one bent slab ---
def peak(x, k): a = x * lerp(.98, .62, k); r = lerp(.45, .50 + .44 * (1 - abs(x) ** 3.2 * .72), k); p = facing(a, r); p.z = -.045 - .07 * k * k - .30 * p.x ** 2; return p
def slab(u, v): c, s = math.cos(v * TAU), math.sin(v * TAU); return peak(u * 2 - 1, .5 + .5 * math.copysign(abs(c) ** .7, c)) + Vector((0, 0, .026 * math.copysign(abs(s) ** .6, s)))
m.grid(slab, 30, 14, lambda u, v: mix(PEAK_LO, PEAK, smooth(-.4, .6, math.sin(v * TAU))), loop_v=True)
for k in (.42, .62, .82): m.stitches(lambda t: peak(lerp(-.86, .86, t) * (1.02 - .1 * (1 - k)), k) + Vector((0, 0, .028)), 22, .009, STITCH if k != .62 else PEAK_LO)
# --- the badge ---
face = facing(0, 1, .17); disc = ([(math.sin(i / 24 * TAU) * r, math.cos(i / 24 * TAU) * r, h) for r, h in ((1, -.1), (1, .12), (.86, .2), (.80, .12), (.4, .12)) for i in range(24)] + [(0, 0, .12)], [(j * 24 + i, j * 24 + 24 + i, j * 24 + 24 + (i + 1) % 24, j * 24 + (i + 1) % 24) for j in range(4) for i in range(24)] + [(120, 96 + (i + 1) % 24, 96 + i) for i in range(24)])
m.stick(disc, lambda i, p: GOLD if i < 72 else INK, face, (0, 1, 0), size=.145); m.stick(star(), GOLD, face, (0, 1, 0), size=.098, lift=.004)
m.shade(dark=.5); m.save('cap', sharp=60)
