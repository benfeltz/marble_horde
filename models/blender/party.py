"""The party hat: a striped cone with a paper ruffle, gold stars and a big pompom."""
import os, sys; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from kit import *

PINK, YELLOW, BLUE, WHITE, GOLD, GOLD_LO, CREAM = map(rgb, ('#ff4f9a', '#ffd43b', '#2fb8f0', '#fff7ea', '#ffe066', '#ffb52b', '#f3d9e6')); m = Model()
H, R, Z = .92, .40, .05; cone = lambda a, v, out=0: Vector((math.cos(a) * (lerp(R, .02, v) + out), math.sin(a) * (lerp(R, .02, v) + out), Z + v * H))
STRIPES = [PINK, WHITE, YELLOW, WHITE, BLUE, WHITE] * 2; n = len(STRIPES)
for i, c in enumerate(STRIPES):                                                        # each stripe is its own strip, so the edges stay crisp
    wide = 1.36 if c != WHITE else .64; start = (i + (0 if c != WHITE else .36)) / n
    m.grid(lambda u, v: cone((start + u * wide / n) * TAU + v * 3.4, v), 4, 14, lambda u, v: mix(c, tuple(x * .82 for x in c), smooth(.25, 0, v)))
for k, (r, z, lift) in enumerate(((.555, .0, .035), (.50, .075, .03))):                 # two layers of ruffle
    fold = lambda u, v: Vector((math.cos(u * TAU), math.sin(u * TAU), 0)) * lerp(.36, r + .018 * math.sin(u * TAU * 18 + k), v) + Vector((0, 0, z + lift + v * .024 * math.sin(u * TAU * 18 + k * 2)))
    m.grid(fold, 108, 3, lambda u, v: mix(PINK if k else CREAM, WHITE, smooth(0, .9, v)), loop_u=True, flip=True); m.grid(lambda u, v: fold(u, v) - Vector((0, 0, .02)), 108, 2, CREAM, loop_u=True)
m.cord(ring(.405, .105), .022, GOLD_LO, GOLD, twists=22, n=66, sides=5)
for a, z, size, turn in ((0, .40, .105, .1), (2.1, .36, .09, -.3), (4.2, .42, .095, .4), (1.05, .60, .07, 0), (3.2, .62, .07, .2), (5.3, .64, .065, -.2)): d = facing(a, 1); m.stick(star(), GOLD, d + Vector((0, 0, z)), -d, turn=turn, size=size)
m.spikes((0, 0, Z + H + .04), .17, 46, (PINK, YELLOW, BLUE), WHITE, seed=5)
m.shade(dark=.62); m.save('party')
