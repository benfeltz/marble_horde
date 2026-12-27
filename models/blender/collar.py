"""The royal cape's collar: ermine over the shoulders, and a gold chain across the front with a ruby. 0 is the marble's centre."""
import os, sys; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from kit import *

FUR_LO, FUR, INK, GOLD_LO, GOLD, RED, RED_HI = map(rgb, ('#dbe1f0', '#ffffff', '#1c1730', '#ee9c1c', '#ffd95c', '#d3122f', '#ff8a8a')); m = Model()
HALF = [(.0, .34, .54), (.24, .27, .50), (.45, .10, .42), (.545, -.16, .27), (.47, -.42, .09)]; LINE = [Vector((-x, y, z)) for x, y, z in HALF[:0:-1]] + [Vector(p) for p in HALF]
def path(t):                                                                          # from one end to the other, over the back, always just off the marble
    k = max(0, min(1, t)); p = curve(LINE, k).normalized() * .635
    if k != t: p += (p - curve(LINE, .001 if t < 0 else .999).normalized() * .635).normalized() * abs(t - k)
    return p
m.fur(path, .088, 30, 4, .085, FUR_LO, FUR, seed=6, loop=False)
for s in (0, 1): m.pom(path(s), .092, 20, FUR_LO, FUR, seed=s + 3)
rnd = random.Random(8)
for i in range(15):                                                                   # the black tips
    t = (i + .5) / 15; p = path(t); e = 1e-3; d = (path(t + e) - path(t - e)).normalized(); o = p.normalized(); a = (-.75, .1, .85)[i % 3]; n = o * math.cos(a) + d.cross(o) * math.sin(a); m.lock(p + n * .125, d * .4 - Vector((0, 0, 1)), .036, .015, INK, INK)
A, B = path(.0), path(1.0)
def chain(t): x = lerp(A.x, B.x, t); q = Vector((x, -.6, lerp(A.z, B.z, t) - .13 * math.sin(t * math.pi))); return q.normalized() * .635
m.cord(chain, .024, GOLD_LO, GOLD, twists=13, n=44, sides=6, loop=False)
c = chain(.5); m.gem(c * 1.03, c, .075, .085, RED, RED_HI, GOLD)
for i in range(9): a = (i + .5) / 9 * TAU; u = Vector((1, 0, 0)); w = c.normalized().cross(u).normalized(); m.ball((.017,) * 3, FUR, at=Matrix.Translation(c * 1.03 + u * math.cos(a) * .108 - w * math.sin(a) * .12), nu=6, nv=4)
m.shade(dark=.6); m.save('collar')
