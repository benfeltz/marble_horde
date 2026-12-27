"""The halo: a smooth glowing ring with eight stars set round it. It floats, so 0 is the middle of the ring."""
import os, sys; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from kit import *

GOLD, HI, LO = map(rgb, ('#ffc420', '#ffe070', '#ff9f1c')); m = Model(); m.paint = 'glow'
m.tube(ring(.41, 0), .062, lambda t, a: mix(GOLD, HI, .5 + .5 * math.sin(a)), n=64, sides=10, loop=True)
for r, z in ((.41, .052), (.41, -.052)): m.tube(ring(r, z), .014, HI, n=64, sides=4, loop=True)
for i in range(8):
    a = i / 8 * TAU; big = i % 2 == 0; m.add(*star(both=True, thick=.36, inner=.46), HI, Matrix.Translation(facing(a, .465, 0)) @ Matrix.Rotation(a, 4, 'Z') @ Matrix.Rotation(TAU / 4, 4, 'X') @ Matrix.Scale(.115 if big else .075, 4))
m.shade(dark=.8, reach=.2); m.save('halo', sharp=40)
