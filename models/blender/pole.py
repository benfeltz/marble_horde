"""The banner's pole: turned wood with gold rings where the cloth is tied, a spearhead on top, and a red cord with a tassel. 0 is the foot."""
import os, sys; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from kit import *

WOOD_LO, WOOD, LO, GOLD, HI, STEEL_LO, STEEL, RED_LO, RED, RED_HI = map(rgb, ('#6b3d1c', '#b9783c', '#e08e14', '#ffc42e', '#ffee9a', '#8794b0', '#eaf1fb', '#9c1029', '#ee2f45', '#ff8a8a')); m = Model()
m.tube(lambda t: Vector((0, 0, lerp(0, 1.74, t))), .034, lambda t, a: mix(WOOD_LO, WOOD, .5 + .5 * math.sin(a * 3 + t * 26)), n=22, sides=10, up=(0, 1, 0))
def knob(z, r, h): m.lathe([(.03, z - h), (r * .8, z - h * .8), (r, z), (r * .8, z + h * .8), (.03, z + h)], 14, 6, lambda u, v: mix(LO, HI, smooth(.1, .9, v)))
for z, r, h in ((.02, .058, .05), (.30, .046, .022), (.80, .056, .03), (1.70, .056, .03), (1.745, .078, .035)): knob(z, r, h)
m.gem((0, -.066, 1.745), (0, -1, 0), .026, .026, RED, RED_HI, HI)
blade = [(0, 1.76), (.052, 1.80), (.085, 1.875), (.045, 1.965), (0, 2.06)]                    # a flat leaf with a ridge down the middle
def spear(u, v): x, z = curve([(*p, 0) for p in blade], v).xy; a = u * TAU; return Vector((math.cos(a) * max(x, .002), math.sin(a) * max(x, .002) * .34, z))
m.grid(spear, 8, 10, lambda u, v: mix(STEEL_LO, STEEL, .5 + .5 * math.cos(u * TAU * 2 + .8)), loop_u=True)
for k in range(3): m.cord(ring(.045, 1.60 + k * .024), .014, RED_LO, RED, twists=6, n=18, sides=5)
hang = lambda t: Vector((-.045 - .05 * math.sin(t * math.pi * .6), -.02, 1.60 - .24 * t)); m.cord(hang, .012, RED_LO, RED, twists=7, n=14, sides=5, loop=False)
e = hang(1); m.ball((.026, .026, .026), HI, at=Matrix.Translation(e), nu=8, nv=5)
for i in range(9): a = i / 9 * TAU; m.tuft(e - Vector((0, 0, .01)), Vector((math.cos(a) * .22, math.sin(a) * .22, -1)), .13, RED_LO, RED, wide=.15, up=(math.sin(a), -math.cos(a), 0), droop=0)
m.shade(dark=.55, reach=.3); m.save('pole', sharp=35)
