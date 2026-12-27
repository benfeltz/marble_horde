"""The champion's crown: jewelled gold with eight points, a velvet cushion and an ermine edge."""
import os, sys; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from kit import *

GOLD_LO, GOLD, GOLD_HI, RED, RED_HI, BLUE, BLUE_HI, GREEN, GREEN_HI, VELVET_LO, VELVET, FUR_LO, FUR, INK, PEARL = map(rgb, ('#f09a18', '#ffcb38', '#fff0a0', '#d3122f', '#ff8a8a', '#1a62e0', '#9ad4ff', '#0fa35a', '#a4ffc8', '#7d0f3a', '#d42a5e', '#d8dff0', '#ffffff', '#1c1730', '#fff6e6')); m = Model()
N = 8; peak = lambda a: (1 - abs(((a / TAU * N + .5) % 1) * 2 - 1)) ** 1.0                                        # 1 at a point, 0 in the dips. One point faces front
top = lambda a: lerp(.235, .53, peak(a - TAU / 4) ** 1.35); wall = lambda a, z, out=0: Vector((math.cos(a), math.sin(a), 0)) * (.455 + .17 * max(0, z) ** 1.25 + out) + Vector((0, 0, z))
def shell(u, v):                                                                         # up the outside, over the edge, down the inside
    a = u * TAU; h = top(a); return wall(a, lerp(.02, h, v / .55), .018) if v < .55 else wall(a, h + .012) if v < .65 else wall(a, lerp(h, .10, (v - .65) / .35), -.018)
m.grid(shell, 80, 9, lambda u, v: mix(GOLD_LO, mix(GOLD, GOLD_HI, smooth(.25, .55, v) * .6), smooth(0, .35, v)) if v < .66 else mix(GOLD, GOLD_LO, (v - .65) * 2), loop_u=True)
m.tube(lambda t: wall(t * TAU, top(t * TAU) + .008), .017, GOLD_HI, n=80, sides=4, loop=True)
m.cord(lambda t: wall(t * TAU, .195, .026), .019, GOLD_LO, GOLD_HI, twists=28, n=80, sides=4)
def gem(a, z, w, h, lo, hi):
    n = Vector((math.cos(a), math.sin(a), 0)); q = Matrix.Translation(wall(a, z, .022)) @ n.to_track_quat('Z', 'Y').to_matrix().to_4x4()
    m.ball((w * 1.32, h * 1.32, .022), GOLD_HI, at=q, nu=12, nv=4); m.ball((w, h, .046), lambda u, v: mix(lo, hi, smooth(.5, 1, v) * .75 + .25 * math.sin(u * math.pi) ** 6), at=q, nu=10, nv=5)
for i in range(N):
    a = i / N * TAU + TAU / 4; b = a + TAU / N / 2; kind = ((RED, RED_HI), (BLUE, BLUE_HI))[i % 2]
    gem(a, .115, .05, .058, *kind); gem(a, .335, .026, .04, GREEN, GREEN_HI); m.ball((.026,) * 3, PEARL, at=Matrix.Translation(wall(b, .115, .03)), nu=6, nv=4)
    m.ball((.047,) * 3, lambda u, v: mix(GOLD, GOLD_HI, v), at=Matrix.Translation(wall(a, .57)), nu=9, nv=6); m.ball((.02,) * 3, PEARL, at=Matrix.Translation(wall(a, .622)), nu=6, nv=4)
    m.ball((.028,) * 3, PEARL, at=Matrix.Translation(wall(b, .265)), nu=6, nv=4)
m.lathe([(.44, .10), (.445, .26), (.36, .40), (.18, .46), (0, .435)], 40, 8, lambda u, v: mix(VELVET_LO, VELVET, smooth(.1, .7, v) * (.55 + .45 * abs(math.sin(u * TAU * 4)))), lambda p, a, v: p * (1 + .05 * (abs(math.sin(4 * a)) ** .7 - .5) * math.sin(v * math.pi)))
m.ball((.05, .05, .032), GOLD_HI, at=Matrix.Translation((0, 0, .445)), nu=10, nv=5)
m.lathe([(.44, -.08), (.51, -.085), (.555, -.03), (.54, .035), (.46, .05)], 44, 6, lambda u, v: mix(FUR_LO, FUR, smooth(0, .5, v)), lambda p, a, v: p * (1 + .014 * math.sin(15 * a + 5 * v)))
for i in range(16): a = (i + .5) / 16 * TAU; r, z = ((.556, -.015), (.545, -.05))[i % 2]; m.ball((.017, .012, .034), INK, at=Matrix.Translation((math.cos(a) * r, math.sin(a) * r, z)) @ Matrix.Rotation(a + TAU / 4, 4, 'Z'), nu=5, nv=4)
m.shade(dark=.55); m.save('crown')
