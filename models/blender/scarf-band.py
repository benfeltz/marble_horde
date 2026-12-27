"""The scarf's band: a thick knitted roll in red and cream round the middle of the marble, with a knot at the back. The tail is cloth, made by the game. 0 is the marble's centre."""
import os, sys; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from kit import *

RED_LO, RED, CREAM_LO, CREAM = map(rgb, ('#a3142a', '#ee3049', '#d9c49a', '#fff3da')); m = Model()
N = 10; path = lambda t: Vector((math.cos(t * TAU) * .675, math.sin(t * TAU) * .675, .03 * math.sin(t * TAU * 2 + .5))); two = lambda i: (RED_LO, RED) if i % 2 else (CREAM_LO, CREAM)
def knit(path, t0, t1, r, rows, across, colours, out, sides=9):                      # a plain roll, then rows of slanted stitches in pairs, like little Vs
    lo, hi = colours; at = lambda t: path(lerp(t0, t1, t)); e = 1e-3; m.tube(at, r * .93, lo, n=5, sides=sides, up=(0, .01, 1))
    for c in range(across):
        t = lerp(t0, t1, (c + .5) / across); p = path(t); d = (path(t + e) - path(t - e)).normalized(); o = (out(p) - d * out(p).dot(d)).normalized(); s = d.cross(o); step = (path(t0) - path(t1)).length / across
        for a in rows:
            n = o * math.cos(a) + s * math.sin(a); w = d.cross(n)
            for k in (1, -1): m.ball((.024, step * .60, .019), lambda u, v: mix(lo, hi, .35 + .65 * v), at=Matrix.Translation(p + n * r + w * k * .022) @ Matrix((d.cross(w).cross(d), d, n)).transposed().to_4x4() @ Matrix.Rotation(k * .55, 4, 'Z'), nu=4, nv=3)
flat = lambda p: Vector((p.x, p.y, 0))
for i in range(N): knit(path, i / N, (i + 1) / N, .092, (-.95, -.32, .32, .95), 4, two(i), flat)
# --- the knot, behind ---
c = Vector((0, .74, .01)); loop = lambda t: c + Vector((.075 * math.sin(t * TAU), .085 * math.cos(t * TAU) * .5, .125 * math.cos(t * TAU)))
for i in range(4): knit(loop, i / 4, (i + 1) / 4, .062, (-.6, 0, .6), 3, two(i), lambda p: p - c + Vector((0, .02, 0)), 7)
m.shade(dark=.5); m.save('scarf-band')
