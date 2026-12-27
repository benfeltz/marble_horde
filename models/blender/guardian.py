"""The guardian's helmet: a knight's great helm with a gold cross over the eye slit, breathing holes, side bolts and a red crest."""
import os, sys; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from kit import *

LO, STEEL, HI, GOLD_LO, GOLD, DARK = map(rgb, ('#6f7f9f', '#a9b8d2', '#e3ebf8', '#d98a1c', '#ffd24a', '#121026')); RED_LO, RED, RED_HI = map(rgb, ('#9c1029', '#f0304a', '#ff7a6b')); m = Model()
PRO = [(.485, -.06), (.485, .16), (.475, .38), (.41, .57), (.24, .70), (0, .735)]
long = lambda p, a, v: Vector((p.x, p.y * 1.05 - .02 * smooth(.2, .5, v) * max(0, -math.sin(a)) ** 4, p.z))
helm = m.lathe(PRO, 40, 14, lambda u, v: mix(LO, mix(STEEL, HI, smooth(.4, 1, v)), smooth(0, .35, v)), long)
def at(a, z, out=0):                                                                 # a place on the helmet: angle from the front, height
    lo, hi = 0, 1
    for _ in range(18): v = (lo + hi) / 2; lo, hi = (v, hi) if helm(0, v).z < z else (lo, v)
    p = helm(a - TAU / 4, lo); n = Vector((p.x, p.y, max(0, z - .25) * .8)).normalized(); return p + n * out
def plate(a0, a1, z0, z1, out, colour, nu, nv, edge=.12):                              # a raised plate with soft edges
    def fn(u, v): k = min(1, min(u, 1 - u) / edge, min(v, 1 - v) / edge); return at(lerp(a0, a1, u), lerp(z0, z1, v), out * math.sqrt(max(0, 1 - (1 - k) ** 2)) - .004)
    m.grid(fn, nu, nv, colour)
plate(-1.25, 1.25, .02, .50, .035, lambda u, v: mix(LO, HI, smooth(0, .8, v) * .8 + .1), 32, 14, .08)            # the visor
for s in (1, -1): plate(*sorted((s * .10, s * .86)), .315, .395, .043, DARK, 12, 5, .2)                          # eyes
for s in (1, -1):
    for z in (.295, .415): m.tube(lambda t: at(s * lerp(.05, .92, t), z, .04), .019, lambda t, a: GOLD, n=10, sides=6, up=(0, 1, .2))
    p = at(s * .92, .355, .04); m.ball((.026, .026, .075), GOLD, at=Matrix.Translation(p), nu=8, nv=6)
plate(-.115, .115, .0, .62, .062, lambda u, v: mix(GOLD_LO, GOLD, smooth(0, .3, min(u, 1 - u)) * .8 + .2 * v), 8, 18, .16)      # the upright of the cross
for s in (1, -1):
    for i, z in enumerate((.225, .155, .085)):
        for k in range(4 if i != 1 else 3): p = at(s * (.27 + (k + (.5 if i == 1 else 0)) * .15), z, .032); m.ball((.021, .021, .021), DARK, at=Matrix.Translation(p), nu=7, nv=4)
    p = at(s * 1.42, .33, .01); q = Matrix.Translation(p) @ Vector((p.x, p.y, 0)).to_track_quat('Z', 'Y').to_matrix().to_4x4(); m.lathe([(.085, -.02), (.085, .025), (.06, .045), (0, .05)], 16, 5, lambda u, v: mix(GOLD_LO, GOLD, v + .3), at=q); m.ball((.03, .03, .02), HI, at=q @ Matrix.Translation((0, 0, .05)), nu=8, nv=4)
m.grid(lambda u, v: Vector((math.cos(u * TAU), math.sin(u * TAU) * 1.05, 0)) * (.485 + .06 * math.sin(v * math.pi) ** .4) + Vector((0, 0, lerp(-.10, .02, v))), 44, 6, lambda u, v: mix(GOLD_LO, GOLD, smooth(0, .5, v)), loop_u=True)
for i in range(18): a = i / 18 * TAU; m.ball((.022, .022, .022), HI, at=Matrix.Translation((math.cos(a) * .54, math.sin(a) * .565, -.04)), nu=6, nv=4)
# --- the crest: a gold comb, and three rows of soft red locks swept back ---
ridge = lambda t: curve([(0, -.40, .60), (0, -.24, .735), (0, 0, .775), (0, .26, .735), (0, .46, .56), (0, .53, .34)], t)
m.tube(ridge, .04, GOLD, n=16, sides=6, up=(1, 0, 0)); rnd = random.Random(3)
for i in range(19):
    t = i / 18; e = 1e-3; d = (ridge(min(1, t + e)) - ridge(max(0, t - e))).normalized(); n = Vector((1, 0, 0)).cross(d)
    if n.z < 0 and t < .5: n = -n
    for s in (-1, 0, 1): m.tuft(ridge(t) + Vector((s * .02, 0, 0)), n + d * .55 + Vector((s * .34, 0, 0)), (.30 + .10 * math.sin(t * math.pi)) * rnd.uniform(.88, 1.1), RED_LO, mix(RED, RED_HI, rnd.random() * .4), wide=.19, up=(1, 0, 0), curl=d, droop=.1, flat=.6)
m.shade(dark=.5); m.save('guardian')
