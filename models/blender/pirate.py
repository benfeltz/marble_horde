"""The pirate hat: a three-cornered hat with a braided gold edge, a red sash, a big skull and a plume that sweeps back over the side."""
import os, random, sys; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from kit import *

FELT, FELT_HI, LINING, GOLD, GOLD_LO, SASH, SASH_LO = map(rgb, ('#1c2860', '#2d3e8e', '#161e48', '#ffe066', '#ffb52b', '#e0263c', '#96122a'))
BONE, BONE_LO, SOCKET, PLUME, PLUME_LO, PLUME_HI = map(rgb, ('#fff6e0', '#dccdb0', '#1a1430', '#ee2f45', '#a3132c', '#ff7468'))
m = Model()

# --- the brim: folded up on three sides, so it has three corners. The front one is a flat wall for the skull ---
def phi(a): return math.asin(.955 * math.sin(1.5 * ((a + TAU / 4 + TAU / 6) % (TAU / 3) - TAU / 6))) / 1.5     # how far round from the middle of the nearest side: about -50 to 50 degrees, easing off so the corners are round
def rim(a):
    p = phi(a); r = .56 / math.cos(p) ** .95
    front = max(0, -math.sin(a)) ** 6; return r, .13 + (.37 + .05 * front) * math.cos(1.5 * p) ** 1.25
def brim(a, u):
    r, z = rim(a); up = math.cos(1.5 * phi(a)) ** 1.25; q = bezier([(.40, .03, 0), (lerp(.60, .67, up), lerp(.0, -.10, up), 0), (r, z, 0)], u)
    return Vector((math.cos(a) * q.x, math.sin(a) * q.x, q.y))
def brimmed(off):
    def fn(u, v):
        a = u * TAU; p = brim(a, v); e = 1e-3; n = (brim(a + e, v) - brim(a - e, v)).cross(brim(a, min(1, v + e)) - brim(a, max(0, v - e))).normalized(); return p + n * off
    return fn
m.grid(brimmed(.016), 66, 8, lambda u, v: mix(FELT, FELT_HI, smooth(.35, 1, v) * .8), loop_u=True)
m.grid(brimmed(-.016), 60, 5, lambda u, v: mix(LINING, FELT, v), loop_u=True, flip=True)

# --- the gold edge: a twisted cord ---
edge = lambda t: brim(t * TAU, 1)
m.tube(edge, lambda t, a: .043 * (1 + .13 * math.sin(a * 2 + t * TAU * 33)), lambda t, a: mix(GOLD_LO, GOLD, .5 + .5 * math.sin(a * 2 + t * TAU * 33 + .6)), n=132, sides=6, loop=True)

# --- the crown, a little dented on top, and the sash round it ---
CROWN = [(.43, -.02), (.435, .16), (.43, .33), (.36, .45), (.18, .475), (0, .45)]
def crown(u, v):
    i = min(int(v * 5), 4); k = v * 5 - i; g = [CROWN[max(0, min(5, j))] for j in (i - 1, i, i + 1, i + 2)]
    c = [.5 * (2 * b + (c - a) * k + (2 * a - 5 * b + 4 * c - d) * k * k + (3 * b - a - 3 * c + d) * k ** 3) for a, b, c, d in zip(*g)]
    a = u * TAU; return Vector((math.cos(a) * c[0], math.sin(a) * c[0] * 1.02, c[1]))
m.grid(crown, 32, 12, lambda u, v: mix(FELT, FELT_HI, smooth(.3, .6, v) * .55), loop_u=True)
m.grid(lambda u, v: Vector((math.cos(u * TAU), math.sin(u * TAU) * 1.02, 0)) * (.438 + .034 * math.sin(v * math.pi) ** .5) + Vector((0, 0, lerp(.10, .25, v) + .008 * math.sin(u * TAU * 5))), 32, 5, lambda u, v: mix(SASH_LO, SASH, math.sin(v * math.pi)), loop_u=True)

# --- the skull and bones, standing on the front wall ---
F = -TAU / 4; here = brim(F, .7); out = (brim(F + .01, .7) - brim(F - .01, .7)).cross(brim(F, .74) - brim(F, .66)).normalized()
if out.y > 0: out = -out
side = Vector((1, 0, 0)); face = Matrix((side, -out, side.cross(-out))).transposed().to_4x4(); face.translation = here + out * .01     # in here: x right, z up, -y towards you
put = lambda x, y, z, turn=0: face @ Matrix.Translation((x, y, z)) @ Matrix.Rotation(turn, 4, 'Y')
wall = BVHTree.FromPolygons(m.v, m.f)
def lay(x, z):                                                                    # a point on the felt: the wall is curved, so the bones bend with it
    p = face @ Vector((x, -.4, z)); return wall.ray_cast(p, -out)[0] + out * .012
for s in (1, -1):
    c, d = math.cos(.5) * s, math.sin(.5); m.tube(lambda t: lay(lerp(-.23, .23, t) * c, lerp(-.23, .23, t) * d - .03), .026, BONE_LO, n=5, sides=6, up=out)
    for e in (1, -1):
        for k in (1, -1): m.ball((.04, .032, .04), BONE, at=Matrix.Translation(lay(e * .24 * c - k * .03 * d * s, e * .24 * d - .03 + k * .03 * abs(c))), nu=7, nv=5)
def head(p):                                                                      # wide at the top, narrower at the cheeks
    k = smooth(.15, -.8, p.z); return Vector((p.x * (1 - .28 * k), p.y * (1 - .1 * k) * (.15 if p.y > 0 else 1), p.z))   # flat behind, or it would come out inside the hat
m.ball((.135, .075, .125), lambda u, v: mix(BONE_LO, BONE, smooth(.1, .5, v)), at=put(0, -.03, .055), nu=18, nv=12, shape=head)
m.ball((.078, .058, .055), BONE, at=put(0, -.034, -.055), nu=12, nv=7, shape=lambda p: Vector((*(math.copysign(abs(x) ** .65, x) * (.15 if i and x > 0 else 1) for i, x in enumerate(p[:2])), math.copysign(abs(p.z) ** .65, p.z))))
for s in (1, -1): m.ball((.04, .022, .046), SOCKET, at=put(s * .053, -.095, .045, s * -.25), nu=10, nv=6)
m.ball((.014, .014, .024), SOCKET, at=put(0, -.103, -.012), nu=6, nv=4)
for x in (-.026, 0, .026): m.ball((.0065, .012, .034), SOCKET, at=put(x, -.088, -.062), nu=6, nv=4)

# --- the plume: a curved quill with soft barbs down both sides ---
rnd = random.Random(7); SPINE, ACROSS = [(.40, -.16, .16), (.46, -.20, .66), (.70, .06, 1.10), (1.04, .52, .78), (.92, .70, .36)], Vector((.55, -.75, .1))
quill = lambda t: bezier(SPINE, t)
m.tube(quill, lambda t, a: lerp(.022, .006, t), PLUME_LO, n=14, sides=5, up=ACROSS)
def barb(t, s, lift, size):
    e = 1e-3; d = (quill(t + e) - quill(t - e)).normalized(); w = (ACROSS - d * d.dot(ACROSS)).normalized(); n = w.cross(d); go = (d * .75 + w * s * .8 + n * lift).normalized()
    a = quill(t); path = lambda k: a + go * size * k + d * size * .38 * k * k - Vector((0, 0, 1)) * size * .16 * k * k; hue = rnd.random() * .25
    m.tube(path, lambda k, _: size * .2 * (math.sin(min(1, k * .93 + .07) * math.pi) ** .8 + .02), lambda k, _: mix(PLUME_LO, mix(PLUME, PLUME_HI, hue), smooth(-.1, .6, k)), n=4, sides=4, up=n, flat=.36)
N = 27
for i in range(N):
    t = lerp(.2, .985, i / (N - 1)); size = .275 * math.sin(lerp(.32, .80, i / (N - 1)) * math.pi) ** .9
    for s in (1, -1): barb(t, s, rnd.uniform(-.1, .5), size * rnd.uniform(.85, 1.15))
barb(.985, .1, 0, .17)

m.shade(); m.save('pirate')
