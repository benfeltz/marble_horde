"""Shared parts for building models with Blender. A model script makes parts out of points and faces, paints every point, and calls `save`.

Units are the game's: the marble's radius is 0.6, and a hat's 0,0,0 is 0.4 above its centre. Here z is up and the front is -y (the .glb turns that round).
Nothing may be random without a seed: the same script must always make the same model."""
import bpy, math, sys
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
    def __init__(self): self.v, self.f, self.c = [], [], []
    def add(self, verts, faces, colour, at=None):
        """Add a part. `colour` is one colour, or a function of the point's number and place. `at` is a matrix that puts it where it belongs."""
        n = len(self.v)
        for i, p in enumerate(verts):
            p = Vector(p); self.c.append(colour(i, p) if callable(colour) else colour); self.v.append(at @ p if at else p)
        self.f += [tuple(n + i for i in f) for f in faces]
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
        self.grid(fn, n, sides, (lambda u, v: colour(u, v * TAU)) if callable(colour) else colour, loop_u=loop, loop_v=True, at=at, flip=True)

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
        m = bpy.data.materials.new(name); m.use_nodes = True; b = m.node_tree.nodes['Principled BSDF']; b.inputs['Roughness'].default_value = .8; b.inputs['Metallic'].default_value = 0
        n = m.node_tree.nodes.new('ShaderNodeVertexColor'); n.layer_name = 'Color'; m.node_tree.links.new(n.outputs[0], b.inputs['Base Color']); me.materials.append(m)
        out = sys.argv[sys.argv.index('--') + 1]
        bpy.ops.export_scene.gltf(filepath=out, export_format='GLB', use_selection=True, export_yup=True, export_vertex_color='MATERIAL', export_animations=False)
        print(f'{name}: {sum(len(f) - 2 for f in self.f)} triangles')
