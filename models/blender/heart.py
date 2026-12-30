"""The Heart of the Mountain: a heart of lava in a broken crust of rock, so it glows through the cracks. It sits inside the marble, so nothing may reach past 0.5. 0 is the marble's centre."""
import os, sys; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from kit import *

DEEP, FIRE, GOLD, PALE, ROCK, ROCK_HI, RIM = map(rgb, ('#e02c08', '#ff6a10', '#ffb01f', '#fff0a0', '#1d1218', '#54383c', '#ff5a14')); m = Model()
AROUND, IN, SIZE, THICK = 60, 12, .0225, .23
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
OUTLINE = [(i / 360 * TAU, *edge(i / 360 * TAU)) for i in range(360)]
def onto(p, s):
    """The point of the lava under p, and the way out from there. s: which side of the heart."""
    flat = Vector((p.x, p.z)); t, far = max(((t, Vector((x, z)).normalized().dot(flat.normalized())) for t, x, z in OUTLINE), key=lambda o: o[1]); k = min(.97, flat.length / Vector(edge(t)).length); q = skin(t, k, s)
    n = (skin(t + .01, k, s) - skin(t - .01, k, s)).cross(skin(t, k + .01, s) - skin(t, k - .01, s)).normalized(); return q, n if n.y * s > 0 else -n
def above(p, s, h): q, n = onto(p, s); return q + n * h
def facet(ps, colour, out):
    """A flat piece that faces out."""
    m.add(ps if (ps[1] - ps[0]).cross(ps[2] - ps[0]).dot(out) > 0 else ps[::-1], [tuple(range(len(ps)))], colour)
m.paint = ''
SIDES = 9
for i, c in enumerate(seeds):
    s = 1 if c.y >= 0 else -1; _, out = onto(c, s); side = out.cross(Vector((.13, .2, 1))).normalized(); up = side.cross(out)
    if c.z > .17 and rnd.random() < .45: continue        # burst open towards the top, where the flames come out
    rim = []
    for k in range(SIDES):
        a = k / SIDES * TAU; way = side * math.cos(a) + up * math.sin(a); far = .015
        while far < .2 and crust(c + way * far)[1] == i and crust(c + way * far)[0] > CRACK * .5: far += .006
        rim.append(c + way * far * rnd.uniform(.88, 1))
    lift = rnd.uniform(.026, .038); tone = rnd.random() * .5; top = above(c, s, lift * 1.2)
    low, high, inner = [above(p, s, -.012) for p in rim], [above(c.lerp(p, .84), s, lift) for p in rim], [above(c.lerp(p, .45), s, lift * 1.15) for p in rim]
    for k in range(SIDES):
        j = (k + 1) % SIDES; shade = mix(ROCK, ROCK_HI, tone + .35 * (.5 + .5 * math.sin(k * 2.1 + i))); edgeways = (rim[k] + rim[j]) / 2 - c
        lit = {tuple(low[k]), tuple(low[j])}
        facet([low[k], low[j], high[j], high[k]], lambda q, p: RIM if tuple(p) in lit else mix(ROCK, ROCK_HI, tone), edgeways.normalized() + out * .3)
        _, there = onto((c.lerp(rim[k], .65) + c.lerp(rim[j], .65)) / 2, s)        # a plate may bend round the edge
        facet([high[k], high[j], inner[j]], shade, there); facet([high[k], inner[j], inner[k]], shade, there); facet([inner[k], inner[j], top], shade, out)
m.save('heart', sharp=24)
