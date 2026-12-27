"""The flowers' band: a twisted green vine with leaves, daisies and buds, the same daisies as on its tail. 0 is the marble's centre."""
import os, sys; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from kit import *

VINE_LO, VINE, LEAF_LO, LEAF, PINK, CREAM, ORANGE, EYE, EYE_LO = map(rgb, ('#2f7a2e', '#5cb84a', '#2c8a38', '#7ad660', '#ff7fb8', '#fff3d8', '#ffae35', '#ffd23f', '#f08c1a')); m = Model(); rnd = random.Random(9)
line = lambda t: Vector((math.cos(t * TAU) * .645, math.sin(t * TAU) * .645, .022 * math.sin(t * TAU * 6))); m.cord(line, .058, VINE_LO, VINE, twists=20, n=66, sides=5)
def place(a, z, out, tip): n = facing(a, 1, tip).normalized(); return Matrix.Translation(facing(a, out, z)) @ n.to_track_quat('Z', 'Y').to_matrix().to_4x4()
N = 10
for i in range(N * 2):                                                                # leaves, up and down by turns
    a = (i + .5) / (N * 2) * TAU; s = 1 if i % 2 else -1; q = place(a, s * .045, .672, .25 * s) @ Matrix.Rotation(s * .62 + rnd.uniform(-.25, .25) + (TAU / 2 if i % 4 > 1 else 0), 4, 'Z')
    def leaf(u, v, h=0): w = .088 * math.sin(min(1, v * .95 + .05) * math.pi) ** .75; x = u * 2 - 1; return Vector((.02 + .22 * v, x * w, .012 + .022 * x * x + .05 * v * (1 - v) + h))
    m.grid(leaf, 2, 6, lambda u, v: mix(LEAF_LO, LEAF, .25 + .75 * abs(u * 2 - 1)), at=q, flip=True); m.grid(lambda u, v: leaf(u, v, -.01), 2, 6, LEAF_LO, at=q)
for i in range(N):
    c = (PINK, CREAM, ORANGE)[i % 3] if i < N - 1 else CREAM; big = 1.6 if i % 2 == 0 else 1.36; q = place(i / N * TAU, .012 * (-1) ** i, .70, .28) @ Matrix.Rotation(rnd.random(), 4, 'Z') @ Matrix.Scale(big, 4)
    for k in range(6): m.ball((.056, .038, .019), lambda u, v: mix(tuple(x * .8 for x in c), c, smooth(0, .3, math.cos(u * TAU) * .5 + .5)), at=q @ Matrix.Rotation(k / 6 * TAU, 4, 'Z') @ Matrix.Translation((.068, 0, .008)) @ Matrix.Rotation(-.22, 4, 'Y'), nu=5, nv=4)
    m.ball((.038, .038, .026), lambda u, v: mix(EYE_LO, EYE, smooth(.4, .8, v)), at=q @ Matrix.Translation((0, 0, .02)), nu=8, nv=4)
for i in range(N): c = (ORANGE, PINK, CREAM)[i % 3]; m.ball((.036, .036, .044), c, at=place((i + .5) / N * TAU, .062 * (-1) ** i, .69, .4 * (-1) ** i), nu=6, nv=4)
m.shade(dark=.55); m.save('wreath')
