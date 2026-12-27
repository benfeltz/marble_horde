"""The ribbons' band: a gold belt with roped edges, rubies, sapphires and little stars, and a big ruby clasp at the back where the ribbons are tied. 0 is the marble's centre."""
import os, sys; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from kit import *

LO, GOLD, HI, RED, RED_HI, BLUE, BLUE_HI, PEARL = map(rgb, ('#e08e14', '#ffc42e', '#ffee9a', '#d3122f', '#ff8a8a', '#1a62e0', '#9ad4ff', '#fff6e6')); m = Model()
m.lathe([(.60, -.105), (.645, -.112), (.672, -.07), (.678, 0), (.672, .07), (.645, .112), (.60, .105)], 64, 10, lambda u, v: mix(LO, GOLD, smooth(0, .3, min(v, 1 - v)) * (.75 + .25 * v)))
for z in (-.098, .098): m.cord(ring(.655, z), .024, LO, HI, twists=44, n=110, sides=5)
for i in range(8):
    if i == 4: continue                                                              # the clasp goes here
    p = facing(i / 8 * TAU, .682); m.gem(p, p, .058, .052, *(((RED, RED_HI), (BLUE, BLUE_HI))[i % 2]), HI)
for i in range(8): a = (i + .5) / 8 * TAU; d = facing(a, 1); m.stick(star(), HI, d, -d, size=.052)
for i in range(16): a = (i + .5) / 16 * TAU; m.ball((.017,) * 3, PEARL, at=Matrix.Translation(facing(a + .0, .684, .052 if i % 2 else -.052)), nu=6, nv=4)
c = Vector((0, .70, 0)); m.gem(c, (0, 1, 0), .098, .098, RED, RED_HI, HI)
for i in range(12): a = i / 12 * TAU; m.ball((.02,) * 3, PEARL, at=Matrix.Translation(c + Vector((math.cos(a) * .137, -.01, math.sin(a) * .137))), nu=6, nv=4)
m.shade(dark=.55); m.save('gold-band')
