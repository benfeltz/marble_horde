"""The mage's hat: a wide wavy brim, a crumpled cone that flops over to the side, a moon and stars, and a star hanging from the tip."""
import os, sys; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from kit import *

DEEP, CLOTH, LIGHT, LINING, GOLD, GOLD_LO, GEM, GEM_HI = map(rgb, ('#4a1b96', '#6d2ccb', '#9a55f0', '#38126f', '#ffdb5c', '#ffb02e', '#19b8e8', '#a5f3ff'))
m = Model()

# --- the brim: it droops, and waves up and down ---
def brim(a, u):
    r = lerp(.36, .77 + .03 * math.sin(2 * a + .6), u); return Vector((math.cos(a) * r, math.sin(a) * r, .035 - .10 * u ** 1.7 + u * u * (.07 * math.sin(2 * a + .4) + .045 * math.sin(3 * a + 1.9))))
top = lambda u, v: brim(u * TAU, v) + Vector((0, 0, .02))
m.grid(top, 54, 7, lambda u, v: mix(DEEP, CLOTH, smooth(.1, .8, v)), loop_u=True)
m.grid(lambda u, v: brim(u * TAU, v) - Vector((0, 0, .02)), 48, 4, LINING, loop_u=True, flip=True)
m.tube(lambda t: brim(t * TAU, 1), .034, lambda t, a: mix(GOLD_LO, GOLD, .5 + .5 * math.sin(a)), n=66, sides=6, loop=True)

# --- the cone. It bends in one upright plane, S along the ground, so it leans back and to one side ---
S, ACROSS = Vector((.80, .60, 0)), Vector((-.60, .80, 0)); LINE = [(0, .02), (-.03, .32), (-.10, .62), (-.09, .90), (.09, 1.08), (.33, 1.07), (.50, .88)]
def spine(t):
    x = max(0, min(.99999, t)) * (len(LINE) - 1); i = int(x); k = x - i; g = [Vector(LINE[max(0, min(len(LINE) - 1, j))]) for j in (i - 1, i, i + 1, i + 2)]; a, b, c, d = g
    p = .5 * (2 * b + (c - a) * k + (2 * a - 5 * b + 4 * c - d) * k * k + (3 * b - a - 3 * c + d) * k ** 3)
    return S * p.x + Vector((0, 0, p.y)) + (Vector((0, 0, 1)) * (t - max(0, min(1, t))))
def fat(t, a):
    fold = smooth(.28, .5, t) * smooth(.98, .7, t); return lerp(.425, .035, t ** .74) * (1 + .10 * fold * (.55 + .45 * math.cos(a)) * math.sin(t * TAU * 6.5 + 1.3 * math.sin(a + 1)) + .02 * math.sin(3 * a + t * 5))
def dye(t, a): fold = smooth(.28, .5, t) * smooth(.98, .7, t); return mix(mix(DEEP, CLOTH, smooth(0, .3, t)), LIGHT, smooth(.3, 1, t) * .5 + .25 * fold * math.sin(t * TAU * 6.5 + 1.3 * math.sin(a + 1)))
m.tube(spine, fat, dye, n=46, sides=22, up=ACROSS); m.ball((.04, .04, .04), LIGHT, at=Matrix.Translation(spine(1)), nu=8, nv=5)

# --- the band, with a blue gem in front ---
def band(u, v):
    a = u * TAU; r = .42 - .06 * v + .035 * math.sin(v * math.pi) ** .4; return Vector((math.cos(a) * r, math.sin(a) * r, lerp(.045, .215, v)))
m.grid(band, 40, 6, lambda u, v: mix(GOLD, GOLD_LO, abs(v - .5) * 1.6), loop_u=True)
for z, r in ((.05, .44), (.21, .378)): m.tube(lambda t: Vector((math.cos(t * TAU) * r, math.sin(t * TAU) * r, z)), .02, GOLD, n=40, sides=5, loop=True)
at = Matrix.Translation((0, -.445, .13)) @ Matrix.Rotation(-.3, 4, 'X'); m.ball((.125, .045, .135), GOLD, at=at, nu=16, nv=8); m.ball((.088, .06, .098), lambda u, v: mix(GEM, GEM_HI, smooth(.45, .95, v)), at=at @ Matrix.Translation((0, -.022, 0)), nu=14, nv=9)

# --- moon and stars: (which way it faces, how high, size, turn) ---
shine = lambda i, p: mix(GOLD_LO, GOLD, .85)
def pin(shape, a, z, size, turn): t = min(range(100), key=lambda i: abs(spine(i / 130).z - z)) / 130; c = spine(t); d = Vector((math.sin(a), -math.cos(a), 0)); m.stick(shape, shine, c + d * .9, -d, turn=turn, size=size)
pin(moon(), .0, .46, .155, .35)
for a, z, size, turn in ((1.15, .40, .115, .2), (2.3, .62, .10, -.3), (3.4, .38, .125, .4), (4.75, .55, .115, -.2), (5.5, .80, .075, .3), (1.0, .76, .07, -.2)): pin(star(), a, z, size, turn)
for a, r, size in ((.8, .62, .085), (2.3, .61, .075), (3.7, .63, .09), (5.3, .61, .08)): m.stick(star(), shine, (math.sin(a) * r, -math.cos(a) * r, .9), (0, 0, -1), up=(math.sin(a), -math.cos(a), 0), size=size)

# --- the star that hangs from the tip ---
end = spine(1); m.tube(lambda t: end + Vector((0, 0, -.13 * t)), .013, GOLD_LO, n=1, sides=5, up=(1, 0, 0))
m.add(*star(both=True, thick=.34), shine, Matrix.Translation(end + Vector((0, 0, -.25))) @ Matrix((S, Vector((0, 0, 1)), S.cross(Vector((0, 0, 1))))).transposed().to_4x4() @ Matrix.Rotation(.6, 4, 'Y') @ Matrix.Scale(.15, 4))

m.shade(dark=.5); m.save('mage', sharp=40)
