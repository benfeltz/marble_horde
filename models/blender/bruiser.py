"""The bruiser's helmet: a steel dome with brass straps, rivets, a nose guard and two big striped horns."""
import os, sys; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from kit import *

STEEL_LO, STEEL, STEEL_HI, BRASS_LO, BRASS, BRASS_HI, HORN, HORN_LO, TIP = map(rgb, ('#5d6d8c', '#8d9dbb', '#c3d0e6', '#a85a1c', '#e59a35', '#ffcf6b', '#fff0cf', '#d8ae74', '#6b4023')); m = Model()
PRO = [(.475, -.07), (.48, .08), (.445, .26), (.33, .43), (.17, .52), (0, .545)]
dent = lambda p, a, v: p * (1 + .012 * math.sin(9 * a + 14 * v) * math.sin(11 * v + 3 * a) * smooth(1, .8, v))                                   # hammered
dome = m.lathe(PRO, 40, 14, lambda u, v: mix(mix(STEEL_LO, STEEL, smooth(0, .4, v)), STEEL_HI, .35 * (.5 + .5 * math.sin(9 * u * TAU + 14 * v)) + .3 * smooth(.5, 1, v)), dent)
skin = lambda a, v, out: (lambda p: p + Vector((p.x, p.y, max(0, p.z) * 1.1)).normalized() * out)(dome(a, v))
def strap(path, wide, thick, n):                                                    # a flat strip that hugs the dome. path(t) gives (angle, v)
    def fn(u, w):
        e = .004; p = skin(*path(u), 0); d = (skin(*path(min(1, u + e)), 0) - skin(*path(max(0, u - e)), 0)).normalized(); n_ = Vector((p.x, p.y, max(0, p.z) * 1.1)).normalized(); s = n_.cross(d); x = w * 2 - 1
        return p + s * x * wide + n_ * thick * (1 - abs(x) ** 4 * 1.4)
    m.grid(fn, n, 6, lambda u, w: mix(BRASS_LO, mix(BRASS, BRASS_HI, .35), smooth(0, .3, min(w, 1 - w))))
for i in range(4): strap(lambda t, a=i * TAU / 4: (a, lerp(.24, .97, t)), .062, .034, 9)
m.grid(lambda u, v: Vector((math.cos(u * TAU), math.sin(u * TAU), 0)) * (.475 + .05 * math.sin(v * math.pi) ** .35) + Vector((0, 0, lerp(-.09, .10, v))), 44, 7, lambda u, v: mix(BRASS_LO, mix(BRASS, BRASS_HI, smooth(.5, .9, v) * .6), smooth(0, .25, min(v, 1 - v))), loop_u=True)
def rivet(p, out, r=.03): m.ball((r, r, r * .7), BRASS_HI, at=Matrix.Translation(p) @ Vector(out).to_track_quat('Z', 'Y').to_matrix().to_4x4(), nu=8, nv=4)
for i in range(16): a = (i + .5) / 16 * TAU; rivet((math.cos(a) * .525, math.sin(a) * .525, .005), (math.cos(a), math.sin(a), 0))
for i in range(4):
    for v in (.52, .74): p = skin(i * TAU / 4, v, .028); rivet(p, p, .024)
m.ball((.075, .075, .05), BRASS_HI, at=Matrix.Translation((0, 0, .565)), nu=12, nv=6); m.grid(lambda u, v: Vector((math.cos(u * TAU) * .045 * (1 - v), math.sin(u * TAU) * .045 * (1 - v), .59 + .13 * v)), 8, 3, STEEL_HI, loop_u=True)
# --- the nose guard ---
def nose(u, v): x = (u * 2 - 1); w = .05 + .05 * v; return Vector((x * w, -.53 - .02 * (1 - x * x) - .035 * smooth(.6, 0, v), lerp(-.25, .06, v)))
m.grid(nose, 6, 6, lambda u, v: mix(BRASS_LO, BRASS_HI, 1 - abs(u * 2 - 1) ** 2 * .9)); m.grid(lambda u, v: nose(u, v) + Vector((0, .03, 0)), 4, 4, BRASS_LO, flip=True)
# --- the horns ---
for s in (1, -1):
    line = [(s * .40, 0, .19), (s * .60, -.01, .19), (s * .76, -.03, .30), (s * .80, -.07, .52), (s * .70, -.12, .74)]; path = lambda t: curve(line, t) if 0 <= t <= 1 else curve(line, max(0, min(1, t))) + (curve(line, 1) - curve(line, .99)) * max(0, t - 1) * 100
    m.tube(path, lambda t, a: lerp(.125, .012, t ** 1.25) * (1 + .05 * math.sin(t * TAU * 9) * smooth(1, .5, t)), lambda t, a: mix(mix(HORN_LO, HORN, .55 + .45 * math.sin(t * TAU * 9)) if t < .72 else HORN, TIP, smooth(.68, .86, t)), n=36, sides=12, up=(0, 1, 0))
    c = Matrix.Translation((s * .475, 0, .19)) @ Matrix.Rotation(s * TAU / 4, 4, 'Y')
    m.lathe([(.165, -.05), (.18, 0), (.165, .05), (.12, .06)], 20, 5, lambda u, v: mix(BRASS_LO, BRASS_HI, smooth(0, .6, v)), at=c)
    for i in range(6): a = i * TAU / 6; rivet(c @ Vector((math.cos(a) * .172, math.sin(a) * .172, .012)), c.to_3x3() @ Vector((math.cos(a), math.sin(a), .6)), .02)
m.shade(dark=.5); m.save('bruiser')
