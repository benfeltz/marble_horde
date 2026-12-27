"""The archer's hat: a green forester's cap with a long peak, the back turned up, a leather band, a red feather and an arrow tucked in it."""
import os, sys; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from kit import *

DARK, GREEN, LIME, STITCH, BELT, BELT_HI, GOLD, WOOD, STEEL = map(rgb, ('#0f6b2c', '#23a044', '#5fd35f', '#d9f29a', '#6b3a1c', '#96582c', '#ffd24a', '#b9793c', '#dfe8f5'))
RED = tuple(map(rgb, ('#a3132c', '#ee2f45', '#ff7468'))); m = Model()

# --- the crown: creased along the top, leaning back a little ---
def pinch(p, a, v): k = smooth(.45, 1, v); return Vector((p.x * (1 - .38 * k), p.y * (1.05 + .22 * k) + .07 * v, p.z - .07 * k * smooth(.25, 0, abs(p.x)) * (1 - smooth(.25, .5, abs(p.y))) - .10 * v * p.y))
crown = m.lathe([(.425, -.02), (.425, .15), (.395, .36), (.29, .54), (.13, .61), (0, .61)], 32, 12, lambda u, v: mix(DARK, GREEN, smooth(0, .45, v)), pinch)
# --- the brim: long in front, turned up at the back and sides ---
def brim(a, u):
    c = -math.sin(a); f = smooth(.35, 1, c); q = bezier([(.41, .01, 0), (lerp(.66, .62, f), lerp(-.14, .04, f), 0), (lerp(.535, .82, f ** 1.5), lerp(.33 + .05 * smooth(0, -1, c), -.03, f ** .8), 0)], u); return Vector((math.cos(a) * q.x, math.sin(a) * q.x * 1.08, q.y))
def off(d):
    def fn(u, v): a = u * TAU; e = 1e-3; return brim(a, v) + (brim(a + e, v) - brim(a - e, v)).cross(brim(a, min(1, v + e)) - brim(a, max(0, v - e))).normalized() * d
    return fn
m.grid(off(.018), 60, 7, lambda u, v: mix(DARK, GREEN, v), loop_u=True)
m.grid(off(-.018), 60, 7, lambda u, v: mix(GREEN, LIME, smooth(.1, 1, v) * .75), loop_u=True, flip=True)
m.tube(lambda t: brim(t * TAU, 1), .027, DARK, n=72, sides=6, loop=True)
m.stitches(lambda t: off(-.024)(t, .84), 52, .009, STITCH)
# --- the leather band and its buckle ---
band = lambda u, v: (lambda p: Vector((p.x, p.y, 0)) * (1 + .055 * math.sin(v * math.pi) ** .4) + Vector((0, 0, p.z)))(crown(u * TAU, lerp(.17, .36, v)))
m.grid(band, 36, 5, lambda u, v: mix(BELT, BELT_HI, math.sin(v * math.pi)), loop_u=True)
for v in (.12, .88): m.stitches(lambda t: band(t, v) * 1.005, 40, .006, STITCH)
# --- an arrow through the band on the left, and the feather on the right ---
a, b = Vector((-.53, -.46, .20)), Vector((-.46, .50, .50)); d = (b - a).normalized(); m.tube(lambda t: a.lerp(b, t), .017, WOOD, n=2, sides=6)
q = d.to_track_quat('-Z', 'Y').to_matrix().to_4x4(); m.grid(lambda u, v: Vector((math.cos(u * TAU) * .055 * (1 - v), math.sin(u * TAU) * .022 * (1 - v), v * .15 - .02)), 6, 2, STEEL, loop_u=True, at=Matrix.Translation(a) @ q)
for k in range(3):
    w = Matrix.Rotation(k * TAU / 3, 3, d) @ d.cross(Vector((1, 0, 0))).normalized()
    for i in range(4): m.tuft(b - d * (.03 + i * .035), d * .8 + w, .085, RED[0], RED[1], up=d.cross(w), droop=0)
m.plume([(.41, -.08, .16), (.47, -.06, .60), (.58, .16, .96), (.62, .60, 1.02)], (.35, -.55, .6), lambda k: .19 * math.sin(lerp(.30, .84, k) * math.pi) ** .9, 22, RED, start=.22)
m.shade(dark=.5); m.save('archer')
