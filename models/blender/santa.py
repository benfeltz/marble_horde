"""The santa hat: a floppy red cone with soft folds, thick white fur, a pompom and a sprig of holly."""
import os, sys; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from kit import *

DEEP, RED, LIGHT, FUR_LO, FUR, LEAF_LO, LEAF, BERRY = map(rgb, ('#93061d', '#df1b33', '#ff5a5c', '#dde4f3', '#ffffff', '#0d6b2f', '#2fb552', '#ff3048')); m = Model()
S, ACROSS = Vector((.80, .60, 0)), Vector((-.60, .80, 0)); LINE = [(0, -.02), (-.04, .24), (-.05, .48), (.08, .70), (.32, .75), (.54, .60), (.64, .36)]
def spine(t): p = curve([(*q, 0) for q in LINE], t); return S * p.x + Vector((0, 0, p.y)) + Vector((0, 0, 1)) * (t - max(0, min(1, t))) * (1 if t < .5 else -1)
fold = lambda t, a: smooth(.3, .5, t) * smooth(.95, .75, t) * (.5 + .5 * math.cos(a)) * math.sin(t * TAU * 6 + 1.2 * math.sin(a + .6))
m.tube(spine, lambda t, a: lerp(.50, .06, t ** .95) * (1 + .075 * fold(t, a) + .018 * math.sin(3 * a + 6 * t)), lambda t, a: mix(mix(DEEP, RED, smooth(0, .3, t)), LIGHT, .28 * smooth(.4, .9, t) + .22 * fold(t, a)), n=44, sides=24, up=ACROSS)
m.fur(ring(.485, .025), .10, 26, 4, .092, FUR_LO, FUR, middle=(0, 0, .025), seed=4)
m.pom(spine(1) + Vector((0, 0, -.07)), .145, 44, FUR_LO, FUR, seed=2)
# --- holly, pinned to the fur ---
for s in (1, -1):
    base, go = facing(.55, .60, .10), Matrix.Rotation(.55, 3, 'Z') @ Vector((s * .92, -.05, .38 if s > 0 else .15)); n = facing(.55, 1, .25).normalized(); side = go.cross(n).normalized()
    def leaf(u, v, h=0): t = v; w = .088 * math.sin(min(1, t * .96 + .04) * math.pi) ** .6 * (1 + .30 * math.cos(t * TAU * 3.5)); x = u * 2 - 1; return base + go * .27 * t + side * x * w + n * (.022 + .03 * x * x - .05 * t * t + h)
    m.grid(leaf, 4, 14, lambda u, v: mix(LEAF_LO, LEAF, abs(u * 2 - 1) * .8 + .2)); m.grid(lambda u, v: leaf(u, v, -.014), 4, 14, LEAF_LO, flip=True)
for x, z in ((-.035, .085), (.04, .09), (0, .15)): m.ball((.042,) * 3, lambda u, v: mix(DEEP, BERRY, smooth(0, .6, v)), at=Matrix.Translation(facing(.55, .645, z) + Matrix.Rotation(.55, 3, 'Z') @ Vector((x, 0, 0))), nu=9, nv=6)
m.shade(dark=.62); m.save('santa')
