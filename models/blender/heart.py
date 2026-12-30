"""The Heart of the Mountain: a heart of lava in a broken crust of rock, so it glows through the cracks. It sits inside the marble, so nothing may reach past 0.5. 0 is the marble's centre."""
import os, sys; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from kit import *

DEEP, FIRE, GOLD, PALE, ROCK, ROCK_HI, RIM = map(rgb, ('#e02c08', '#ff6a10', '#ffb01f', '#fff0a0', '#1d1218', '#54383c', '#ff5a14')); m = Model()
AROUND, IN, SIZE, THICK = 60, 12, .0245, .25
PLATES, CRACK = 40, .028          # pieces of crust on both sides together, and how wide the lava between them is
rnd = random.Random(11)
def edge(t, k=1):
    """Round the heart, from the notch at the top. k: how far out."""
    x = 16 * math.sin(t) ** 3; z = 13 * math.cos(t) - 5 * math.cos(2 * t) - 2 * math.cos(3 * t) - math.cos(4 * t) + 2.5; return x * SIZE * k, z * SIZE * k
def skin(t, k, s):
    """A point of the lava: round like a cushion, with a fold down from the notch."""
    x, z = edge(t, k); fold = .07 * math.exp(-(x / .07) ** 2) * smooth(-.05, .25, z); return Vector((x, s * (THICK * (1 - k ** 2.6) ** .5 - fold * (1 - k)), z))
seeds = []
while len(seeds) < PLATES:       # well apart, so the plates are of a size
    p = max((skin(rnd.random() * TAU, rnd.random() ** .5, rnd.choice((-1, 1))) for _ in range(12)), key=lambda p: min([(p - q).length for q in seeds] or [1])); seeds.append(p)
def crust(p):
    """How far a point is from the nearest crack, 0 in it, and which plate it is on."""
    near = sorted(((p - q).length, i) for i, q in enumerate(seeds))[:2]; return (near[1][0] - near[0][0]) / 2, near[0][1]
for s in (-1, 1):
    pts = [[skin(i / AROUND * TAU, 1 - j / IN, s) for j in range(IN + 1)] for i in range(AROUND)]
    for i in range(AROUND):
        for j in range(IN):
            q = [pts[i][j], pts[(i + 1) % AROUND][j], pts[(i + 1) % AROUND][j + 1], pts[i][j + 1]]
            if j == IN - 1: q = q[:3]
            mid = sum(q, Vector()) / len(q); away, _ = crust(mid); hot = smooth(0, CRACK, away)
            m.paint = 'ember'; m.add(q if s > 0 else q[::-1], [tuple(range(len(q)))], lambda n, p: mix(mix(PALE, GOLD, smooth(0, .012, crust(p)[0])), mix(FIRE, DEEP, hot), smooth(.004, CRACK, crust(p)[0])))
# the plates: every one its own piece of rock, lifted off the lava, its edges lit by it
m.paint = ''
for i, c in enumerate(seeds):
    out = Vector((c.x * .35, c.y * 1.6, c.z * .35)).normalized(); side = out.cross(Vector((.13, .2, 1))).normalized(); up = side.cross(out); s = 1 if c.y >= 0 else -1
    if c.z > .17 and rnd.random() < .45: continue        # burst open towards the top, where the flames come out
    rim, n = [], 9
    for k in range(n):
        a = k / n * TAU; way = side * math.cos(a) + up * math.sin(a); far = .015
        while far < .2 and crust(c + way * far)[1] == i and crust(c + way * far)[0] > CRACK * .5: far += .006
        rim.append((c + way * far * rnd.uniform(.88, 1)))
    lift = rnd.uniform(.022, .036)
    def on(p, h):
        """Down on the lava, then h above it."""
        t = min((abs((Vector(edge(u / 90 * TAU)).normalized() - Vector((p.x, p.z)).normalized()).length), u) for u in range(90))[1] / 90 * TAU; e = Vector(edge(t)).length; k = min(.97, Vector((p.x, p.z)).length / e); return skin(t, k, s) + out * h
    low, high = [on(p, -.012) for p in rim], [on(c.lerp(p, .84), lift) for p in rim]; tone = rnd.random() * .5
    a, b, d = high[0], high[1], on(c, lift * 1.25); turn = 1 if (b - a).cross(d - a).dot(out) > 0 else -1
    for k in range(n):
        j = (k + 1) % n; quad = [low[k], low[j], high[j], high[k]]; m.add(quad, [(0, 1, 2, 3)[::turn]], lambda q, p: RIM if q < 2 else mix(ROCK, ROCK_HI, tone))
        m.add([high[k], high[j], on(c, lift * 1.25)], [(0, 1, 2)[::turn]], mix(ROCK, ROCK_HI, tone + .35 * (.5 + .5 * math.sin(k * 2.1 + i))))
m.save('heart', sharp=24)
