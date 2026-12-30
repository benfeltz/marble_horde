"""The Heart of the Mountain: a cut stone in the shape of a heart, burning from inside, held by splinters of dark rock. It sits inside the marble, so nothing may reach past 0.5. 0 is the marble's centre."""
import os, sys; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from kit import *

DEEP, RED, FIRE, GOLD, ROCK, ROCK_HI = map(rgb, ('#b3101c', '#ff2a1c', '#ff6a14', '#ffc531', '#2a1d2c', '#6b5268')); m = Model()
N, SIZE = 28, .0245
def edge(i, k=1):
    """Round the heart, from the notch at the top. k: how far out."""
    t = i / N * TAU; x = 16 * math.sin(t) ** 3; z = 13 * math.cos(t) - 5 * math.cos(2 * t) - 2 * math.cos(3 * t) - math.cos(4 * t) + 2.5; return x * SIZE * k, z * SIZE * k
# cut like a gem: a rim, a slope and a flat face, on both sides; every facet its own points, so its colour stays its own
def facet(ps, colour): m.add(ps, [tuple(range(len(ps)))], colour)
m.paint = 'ember'
for s in (-1, 1):
    ringed = [[(x, s * y, z) for x, z in (edge(i, k) for i in range(N))] for k, y in ((1, .05), (.74, .21), (.40, .29))]
    for i in range(N):
        j = (i + 1) % N
        for r in (0, 1):
            a, b, c, d = ringed[r][i], ringed[r][j], ringed[r + 1][j], ringed[r + 1][i]; lit = .5 + .5 * math.sin(i * 2.4 + r * 1.7); up = smooth(-.35, .35, a[2])
            facet([a, b, c, d] if s < 0 else [d, c, b, a], mix(mix(DEEP, RED, lit), mix(FIRE, GOLD, lit), (.05 + .42 * up) * (1 if r else .45)))
        a, b = ringed[2][i], ringed[2][j]; mid = (0, s * .315, .02); facet([a, b, mid] if s < 0 else [mid, b, a], mix(FIRE, GOLD, .5 + .5 * math.sin(i * 1.9)))
for i in range(N):
    j = (i + 1) % N; (ax, az), (bx, bz) = edge(i), edge(j); facet([(ax, .05, az), (bx, .05, bz), (bx, -.05, bz), (ax, -.05, az)], mix(DEEP, RED, .4))
# splinters of the mountain round its lower half
m.paint = ''
for i, (a, long, out) in enumerate(((-2.35, .30, .05), (-1.72, .20, .07), (1.72, .20, .07), (2.35, .30, .05), (3.14, .22, .05))):
    x, z = edge((a % TAU) / TAU * N); d = Vector((x, 0, z)).normalized(); p = Vector((x, 0, z)) + d * (out - .03); along = Vector((-d.z, 0, d.x)) * (1 if a > 0 else -1)
    m.tube(lambda t: p + along * (t - .5) * long + d * .03 * math.sin(t * math.pi), lambda t, _: .052 * math.sin(min(1, t * .9 + .1) * math.pi) ** .7 + .003, lambda t, v: mix(ROCK, ROCK_HI, .5 + .5 * math.sin(v + i)), n=4, sides=5, up=(0, 1, 0))
m.save('heart', sharp=12)
