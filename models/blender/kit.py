"""Shared parts for building models with Blender. A model script makes parts out of points and faces, paints every point, and calls `save`.

Units are the game's: the marble's radius is 0.6, and a hat's 0,0,0 is 0.4 above its centre. Here z is up and the front is -y (the .glb turns that round).
Nothing may be random without a seed: the same script must always make the same model."""
import bpy, math, random, sys
from mathutils import Matrix, Vector
from mathutils.bvhtree import BVHTree

TAU = math.tau
def lerp(a, b, t): return a + (b - a) * t
def mix(a, b, t): return tuple(lerp(x, y, t) for x, y in zip(a, b))
def smooth(a, b, x): t = max(0, min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t)
def rgb(h):
    """'#rrggbb' to the linear colours a .glb stores."""
    return tuple((c / 12.92 if c <= .04045 else ((c + .055) / 1.055) ** 2.4) for c in (int(h[i:i + 2], 16) / 255 for i in (1, 3, 5)))
def bezier(ps, t):
    ps = [Vector(p) for p in ps]
    while len(ps) > 1: ps = [a.lerp(b, t) for a, b in zip(ps, ps[1:])]
    return ps[0]

def curve(ps, t):
    """A smooth line through every point, t from 0 to 1."""
    n = len(ps) - 1; x = max(0, min(.999999, t)) * n; i = int(x); k = x - i; a, b, c, d = (Vector(ps[max(0, min(n, j))]) for j in (i - 1, i, i + 1, i + 2))
    return .5 * (2 * b + (c - a) * k + (2 * a - 5 * b + 4 * c - d) * k * k + (3 * b - a - 3 * c + d) * k ** 3)
def ring(r, z): return lambda t: Vector((math.cos(t * TAU) * r, math.sin(t * TAU) * r, z))
def facing(a, r=0, z=0): return Vector((math.sin(a) * r, -math.cos(a) * r, z))                    # a = 0 is the front, a quarter turn is your right as you face it
def star(points=5, inner=.5, thick=.3, both=False):
    """A puffy star, 1 across the middle to a tip. `both` gives it a back, for one that hangs free."""
    n = points * 2; ring = [(math.sin(i / n * TAU) * (inner if i % 2 else 1), math.cos(i / n * TAU) * (inner if i % 2 else 1)) for i in range(n)]
    v = [(x * .9, y * .9, thick * .55) for x, y in ring] + [(x, y, 0 if both else -.12) for x, y in ring] + [(0, 0, thick)]; f = []
    for i in range(n): j = (i + 1) % n; f += [(2 * n, j, i), (i, j, n + j, n + i)]
    if both:
        v += [(x * .9, y * .9, -thick * .55) for x, y in ring] + [(0, 0, -thick)]; k = 2 * n + 1
        for i in range(n): j = (i + 1) % n; f += [(k + n, k + i, k + j), (n + i, n + j, k + j, k + i)]
    return v, f
def moon(thick=.26, n=18):
    """A puffy crescent moon, 1 from the middle to the edge, open to the right."""
    v, f = [], []
    for i in range(n + 1):
        t = i / n; a = lerp(.13, .87, t) * TAU; o = Vector((math.cos(a), math.sin(a))); w = .62 * math.sin(t * math.pi) ** .8 + .015
        for k, h in ((0, -.12), (.06, .55), (.5, 1), (.94, .55), (1, -.12)): v.append((*(o * (1 - w * k)), thick * h * (1 if h < 0 else min(1, w * 2.4))))
    for i in range(n): f += [(i * 5 + k, i * 5 + k + 5, i * 5 + k + 6, i * 5 + k + 1) for k in range(4)]
    return v, f

class Model:
    def __init__(self): self.v, self.f, self.c, self.k, self.paint = [], [], [], [], ''   # set `paint` to 'class' (takes the class colour: paint it white), 'glow' or 'ember' (burns, also in the dark) before adding parts
    def add(self, verts, faces, colour, at=None):
        """Add a part. `colour` is one colour, or a function of the point's number and place. `at` is a matrix that puts it where it belongs."""
        n = len(self.v)
        for i, p in enumerate(verts):
            p = Vector(p); self.c.append(colour(i, p) if callable(colour) else colour); self.v.append(at @ p if at else p)
        self.f += [tuple(n + i for i in f) for f in faces]; self.k += [self.paint] * len(faces)
    def grid(self, fn, nu, nv, colour, loop_u=False, loop_v=False, at=None, flip=False):
        """A sheet: fn(u, v) gives a point, u and v from 0 to 1. A loop joins its end to its start. colour(u, v) may be a function."""
        U, V = nu if loop_u else nu + 1, nv if loop_v else nv + 1; pts = [(i / nu, j / nv) for i in range(U) for j in range(V)]
        q = [(i * V + j, (i + 1) % U * V + j, (i + 1) % U * V + (j + 1) % V, i * V + (j + 1) % V) for i in range(nu) for j in range(nv)]
        self.add([fn(*p) for p in pts], [f[::-1] for f in q] if flip else q, (lambda i, p: colour(*pts[i])) if callable(colour) else colour, at)
    def ball(self, size, colour, at=None, nu=12, nv=8, shape=None):
        """A ball stretched to `size` (x, y, z). shape(p) can push its points about before that."""
        def fn(u, v):
            a, b = u * TAU, (v - .5) * math.pi; p = Vector((math.cos(a) * math.cos(b), math.sin(a) * math.cos(b), math.sin(b))); p = shape(p) if shape else p
            return Vector(x * s for x, s in zip(p, size))
        self.grid(fn, nu, nv, colour, loop_u=True, at=at)
    def tube(self, path, radius, colour, n=60, sides=7, loop=False, up=(0, 0, 1), flat=1, at=None):
        """A tube along path(t). radius is a number or a function of (t, angle); colour may be a function of (t, angle). flat < 1 squashes it along `up`."""
        up = Vector(up)
        def fn(u, v):
            e = 1e-3; d = (path(u + e) - path(u - e)).normalized(); side = d.cross(up).normalized(); top = side.cross(d); a = v * TAU
            r = radius(u, a) if callable(radius) else radius; return path(u) + side * math.cos(a) * r + top * math.sin(a) * r * flat
        self.grid(fn, n, sides, (lambda u, v: colour(u, v * TAU)) if callable(colour) else colour, loop_u=loop, loop_v=True, at=at)

    def lathe(self, profile, n, rows, colour, bend=None, at=None):
        """A turned shape. `profile` is (radius, height) points; go up the outside and in over the top, or it comes out inside out. bend(point, angle, v) can push it about. Returns its surface(angle, v)."""
        def fn(a, v): r, z = curve([(*p, 0) for p in profile], v).xy; p = Vector((math.cos(a) * r, math.sin(a) * r, z)); return bend(p, a, v) if bend else p
        self.grid(lambda u, v: fn(u * TAU, v), n, rows, colour, loop_u=True, at=at); return fn
    def cord(self, path, r, lo, hi, twists=30, n=120, sides=6, loop=True):
        """A twisted cord."""
        self.tube(path, lambda t, a: r * (1 + .13 * math.sin(a * 2 + t * TAU * twists)), lambda t, a: mix(lo, hi, .5 + .5 * math.sin(a * 2 + t * TAU * twists + .6)), n=n, sides=sides, loop=loop)
    def stitches(self, path, n, r, colour, up=(0, 0, 1)):
        for i in range(n):
            a, b = path((i + .15) / n), path((i + .75) / n); self.tube(lambda t: a.lerp(b, t), lambda t, _: r * (1 if .1 < t < .9 else .35), colour, n=2, sides=4, up=up)
    def tuft(self, base, go, size, lo, hi, wide=.2, up=(0, 0, 1), droop=.16, curl=None, flat=.36):
        """One soft pointed blade: a barb of a feather, or a lock of a crest."""
        base, go = Vector(base), Vector(go).normalized(); curl = Vector(curl) if curl else Vector((0, 0, 0))
        path = lambda k: base + go * size * k + curl * size * .38 * k * k - Vector((0, 0, 1)) * size * droop * k * k
        self.tube(path, lambda k, _: size * wide * (math.sin(min(1, k * .93 + .07) * math.pi) ** .8 + .02), lambda k, _: mix(lo, hi, smooth(-.1, .6, k)), n=4, sides=4, up=up, flat=flat)
    def lock(self, p, go, long, wide, lo, hi):
        """One soft rounded lump of fur, lying along `go`."""
        q = Matrix.Translation(p) @ Vector(go).to_track_quat('Z', 'Y').to_matrix().to_4x4(); self.ball((wide, wide, long), lambda u, v: mix(lo, hi, smooth(0, .6, v)), at=q, nu=6, nv=4)
    def fur(self, path, r, n, rows, size, lo, hi, middle=(0, 0, 0), seed=1, loop=True):
        """A thick roll of fur along path(t): soft lumps in rows, combed to one side. It bulges away from `middle`."""
        rnd = random.Random(seed); m = Vector(middle); self.tube(path, r * .85, lo, n=40, sides=8, loop=loop, up=(.01, .02, 1)); e = 1e-3
        for row in range(rows):
            for i in range(n):
                t = min(1, max(0, (i + row * .5 + rnd.uniform(-.25, .25)) / n)); p = path(t); d = (path(t + e) - path(t - e)).normalized(); out = p - m; out = (out - d * out.dot(d)).normalized(); side = d.cross(out)
                a = lerp(-1.25, 1.45, row / (rows - 1)) + rnd.uniform(-.12, .12); o = out * math.cos(a) - side * math.sin(a); k = rnd.uniform(.82, 1.2)
                self.lock(p + o * r * rnd.uniform(.78, .95), d * rnd.uniform(.7, 1.2) + side * rnd.uniform(-.2, .7) + o * .35, size * k, size * .56 * k, lo, hi)
    def pom(self, centre, size, n, lo, hi, seed=1):
        """A fluffy white pompom."""
        rnd = random.Random(seed); c = Vector(centre); self.ball((size * .8,) * 3, lo, at=Matrix.Translation(c), nu=8, nv=5)
        for i in range(n):
            z = 1 - (2 * i + 1) / n; a = i * 2.399963; d = Vector((math.cos(a) * math.sqrt(1 - z * z), math.sin(a) * math.sqrt(1 - z * z), z)); s = d.cross(Vector((.3, .5, .8))).normalized(); self.lock(c + d * size * .74, d + s * .8, size * .42 * rnd.uniform(.85, 1.15), size * .25, lo, hi)
    def spikes(self, centre, size, n, colours, light, seed=1):
        """A pompom of paper spikes; the colours take turns."""
        rnd = random.Random(seed); c = Vector(centre); self.ball((size * .42,) * 3, colours[0], at=Matrix.Translation(c), nu=8, nv=5)
        for i in range(n):
            z = 1 - (2 * i + 1) / n; a = i * 2.399963; d = Vector((math.cos(a) * math.sqrt(1 - z * z), math.sin(a) * math.sqrt(1 - z * z), z)); k = colours[i % len(colours)]
            self.tuft(c, d, size * rnd.uniform(.88, 1.1), k, mix(k, light, .5), wide=.2, up=d.cross(Vector((.3, .5, .8))), droop=0, flat=.8)
    def gem(self, p, out, w, h, lo, hi, rim, turn=0):
        """An oval stone in a setting, `w` wide and `h` high, on the point p and facing `out`."""
        q = Matrix.Translation(p) @ Vector(out).to_track_quat('Z', 'Y').to_matrix().to_4x4() @ Matrix.Rotation(turn, 4, 'Z')
        self.ball((w * 1.32, h * 1.32, .022), rim, at=q, nu=12, nv=4); self.ball((w, h, .046), lambda u, v: mix(lo, hi, smooth(.5, 1, v) * .75 + .25 * math.sin(u * math.pi) ** 6), at=q, nu=10, nv=5)
    def plume(self, line, across, size, n, colours, start=.2, seed=7, stem=.022):
        """A feather along the curve `line`. size(k) is how long the barbs are, k from 0 to 1. colours: dark, middle, light. `across` is the way the feather is wide."""
        rnd = random.Random(seed); across = Vector(across); quill = lambda t: bezier(line, t); lo, mid, hi = colours; self.tube(quill, lambda t, a: lerp(stem, .006, t), lo, n=14, sides=5, up=across)
        def barb(t, s, lift, size):
            e = 1e-3; d = (quill(t + e) - quill(t - e)).normalized(); w = (across - d * d.dot(across)).normalized(); n = w.cross(d); hue = rnd.random() * .25
            self.tuft(quill(t), d * .75 + w * s * .8 + n * lift, size, lo, mix(mid, hi, hue), up=n, curl=d)
        for i in range(n):
            k = i / (n - 1); z = size(k)
            for s in (1, -1): barb(lerp(start, .985, k), s, rnd.uniform(-.1, .5), z * rnd.uniform(.85, 1.15))
        barb(.985, .1, 0, size(1) * 1.05)

    def stick(self, shape, colour, start, way, up=(0, 0, 1), turn=0, size=1, lift=0):
        """Lay a badge on the model so far, bent to follow it. It goes where a line from `start` going `way` first lands.
        `shape` is (points, faces) from `star` or `moon`: x right, y up, and z how far it stands off."""
        tree = BVHTree.FromPolygons(self.v, self.f); way = Vector(way).normalized(); hit, n, *_ = tree.ray_cast(Vector(start), way)
        if n.dot(way) > 0: n = -n
        side = Vector(up).cross(n).normalized(); top = n.cross(side); c, s = math.cos(turn), math.sin(turn); out = []
        for x, y, z in shape[0]:
            x, y = x * size, y * size; p = hit + side * (x * c - y * s) + top * (x * s + y * c); h = tree.ray_cast(p + n * .15, -n, .4)[0]; out.append((h or p) + n * (z * size + lift))
        self.add(out, shape[1], colour)

    def shade(self, dark=.45, reach=.5, rays=64):
        """Paint soft shadows into the corners: each point looks round and sees how much of the sky is blocked."""
        me = bpy.data.meshes.new('t'); me.from_pydata(self.v, [], self.f); me.update(); tree = BVHTree.FromPolygons(self.v, self.f); out = []
        dirs = [Vector((math.cos(i * 2.399963) * math.sqrt(1 - z * z), math.sin(i * 2.399963) * math.sqrt(1 - z * z), z)) for i in range(rays) for z in [1 - (2 * i + 1) / rays]]
        for p, vt, c in zip(self.v, me.vertices, self.c):
            n = vt.normal; hit = tot = 0
            for d in dirs:
                w = d.dot(n)
                if w <= .05: continue
                tot += w; h = tree.ray_cast(p + n * .006, d, reach)
                if h[0]: hit += w * (1 - h[3] / reach) ** .5
            k = 1 - (1 - dark) * (hit / tot if tot else 0); out.append(tuple(x * k for x in c))
        self.c = out

    def save(self, name, sharp=50):
        """Write the model to the path after `--` on the command line."""
        bpy.ops.wm.read_factory_settings(use_empty=True); me = bpy.data.meshes.new(name); me.from_pydata(self.v, [], self.f); me.validate(); me.update()
        me.shade_smooth(); me.set_sharp_from_angle(angle=math.radians(sharp)); a = me.color_attributes.new('Color', 'FLOAT_COLOR', 'POINT')
        for d, c in zip(a.data, self.c): d.color = (*c, 1)
        me.color_attributes.active_color = a; o = bpy.data.objects.new(name, me); bpy.context.collection.objects.link(o); o.select_set(True)
        kinds = sorted(set(self.k))
        for kind in kinds:
            m = bpy.data.materials.new(kind or name); m.use_nodes = True; m.use_backface_culling = True; b = m.node_tree.nodes['Principled BSDF']; b.inputs['Roughness'].default_value = .8; b.inputs['Metallic'].default_value = 0
            if kind == 'glow': b.inputs['Emission Color'].default_value = (.30, .15, .01, 1); b.inputs['Emission Strength'].default_value = 1
            if kind == 'ember': b.inputs['Emission Color'].default_value = (.22, .02, .004, 1); b.inputs['Emission Strength'].default_value = 1
            n = m.node_tree.nodes.new('ShaderNodeVertexColor'); n.layer_name = 'Color'; m.node_tree.links.new(n.outputs[0], b.inputs['Base Color']); me.materials.append(m)
        for p, kind in zip(me.polygons, self.k): p.material_index = kinds.index(kind)
        out = sys.argv[sys.argv.index('--') + 1]
        bpy.ops.export_scene.gltf(filepath=out, export_format='GLB', use_selection=True, export_yup=True, export_vertex_color='MATERIAL', export_animations=False)
        print(f'{name}: {sum(len(f) - 2 for f in self.f)} triangles')
