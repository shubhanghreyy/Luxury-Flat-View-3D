"""
JK Residency in Blender (headless): painted tower shell + furnished interiors + Cycles renders.

    Blender -b -P server/seed/jk/blender_build.py -- <assets_dir> [--render <out_dir>] [--preview <png>]

Inputs (assets_dir): geometry.json (frame), plans3d.json (walls / openings / railings / rooms from
analyze_plans.py), furniture.json (room finishes + furniture from furnish_jk.mjs), plan-*.png.
Outputs (assets_dir):
  jk-tower.glb              one node per storey L0…L7 (floor level at the node origin, slab below it):
                            painted walls (cream facade / warm-white interior), sills + lintels + framed glass
                            windows, glass sliding doors to balconies, glass railings with steel rails, wooden
                            balcony soffits, white slab bands, real floor finishes per room, roof + duplex top
  jk-interior-<plan>.glb    furniture for one floor type (placed at storey-local coordinates)
  renders/*.jpg (--render)  Cycles renders per flat layout: dollhouse + eye-level living room
"""
import json
import math
import os
import sys

import bmesh
import bpy
from mathutils import Vector

sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'blender'))
import lib  # noqa: E402

argv = sys.argv[sys.argv.index('--') + 1:]
ASSETS = argv[0]
RENDER = argv[argv.index('--render') + 1] if '--render' in argv else None
PREVIEW = argv[argv.index('--preview') + 1] if '--preview' in argv else None
G = json.load(open(os.path.join(ASSETS, 'geometry.json')))
P = json.load(open(os.path.join(ASSETS, 'plans3d.json')))['plans']
F = json.load(open(os.path.join(ASSETS, 'furniture.json')))
S = G['frame']['metersPerUnit']
LU, LV = G['frame']['width'], G['frame']['height']
H, T = 3.0, 0.2            # storey height, slab thickness (m)
WH = H - T                 # wall height above the finished floor
SILL, HEAD = 0.9, 2.1
LEVEL_PLAN = {0: 'ground', 1: 'f135', 2: 'f24', 3: 'f135', 4: 'f24', 5: 'f135', 6: 'f6'}


def X(u):
    return (u - LU / 2) * S


def Y(v):
    return -(v - LV / 2) * S


bpy.ops.wm.read_factory_settings(use_empty=True)
scene = bpy.context.scene
lib.make_materials()
M = lib.MAT
plan_mat = {}
for name, fl in G['floors'].items():
    plan_mat[name] = lib.material(f'plan_{name}', tex=None)
    m = plan_mat[name]
    nt = m.node_tree
    b = nt.nodes.get('Principled BSDF')
    t = nt.nodes.new('ShaderNodeTexImage')
    t.image = bpy.data.images.load(os.path.join(ASSETS, fl['image']))
    nt.links.new(t.outputs['Color'], b.inputs['Base Color'])
    nt.links.new(t.outputs['Alpha'], b.inputs['Alpha'])
    for attr, val in (('blend_method', 'CLIP'), ('surface_render_method', 'DITHERED')):
        if hasattr(m, attr):
            try:
                setattr(m, attr, val)
            except Exception:
                pass

lib_col = bpy.data.collections.new('library')
scene.collection.children.link(lib_col)
LIB = lib.build_items(lib_col)
for o in LIB.values():
    o.hide_render = True
    o.hide_set(True)


# ------------------------------------------------------------------ grids (exterior test for facade paint)
def grid_from_rects(rects):
    g = [[False] * int(LU) for _ in range(int(LV))]
    for x0, y0, x1, y1 in rects:
        for y in range(int(y0), int(math.ceil(y1))):
            row = g[min(int(LV) - 1, y)]
            for x in range(int(x0), int(math.ceil(x1))):
                row[min(int(LU) - 1, x)] = True
    return g


EXT = {p: grid_from_rects(d['exterior']) for p, d in P.items()}


def is_ext(plan, u, v):
    g = EXT[plan]
    xi, yi = int(u), int(v)
    if xi < 0 or yi < 0 or xi >= LU or yi >= LV:
        return True
    return g[yi][xi]


# ------------------------------------------------------------------ mesh helpers
class Mesh:
    """Accumulates boxes / polygons with per-face materials, world-space UVs from material['tile']."""

    def __init__(self, name):
        self.it = lib.Item(name)

    def box(self, x0, y0, z0, x1, y1, z1, mat, side_mat=None):
        before = set(self.it.bm.faces)
        self.it.box(min(x0, x1), min(y0, y1), z0, max(x0, x1), max(y0, y1), z1, mat)
        if side_mat:  # per-face material for vertical faces (e.g. facade vs interior paint)
            for f in self.it.bm.faces:
                if f not in before and abs(f.normal.z) < 0.5:
                    c = f.calc_center_median()
                    m = side_mat(c, f.normal)
                    if m:
                        f.material_index = self.it._mi(m)

    def poly(self, pts, z, mat, down=False):
        bm = self.it.bm
        before = set(bm.faces)
        clean = []
        for p in pts:
            if not clean or (abs(p[0] - clean[-1][0]) > 1e-6 or abs(p[1] - clean[-1][1]) > 1e-6):
                clean.append(p)
        if len(clean) > 2 and clean[0] == clean[-1]:
            clean.pop()
        if len(clean) < 3:
            return
        a = sum(clean[i][0] * clean[(i + 1) % len(clean)][1] - clean[(i + 1) % len(clean)][0] * clean[i][1] for i in range(len(clean)))
        if (a < 0) != down:
            clean.reverse()
        vs = [bm.verts.new((x, y, z)) for x, y in clean]
        try:
            bm.faces.new(vs)
        except ValueError:
            return
        self.it._tag(before, mat)

    def done(self, parent):
        ob = self.it.done()
        ob.parent = parent
        return ob


def storey_root(name, level):
    e = bpy.data.objects.new(name, None)
    scene.collection.objects.link(e)
    e.location = (0, 0, level * H)
    return e


def facade_side(plan):
    def f(c, n):
        u = (c.x / S) + LU / 2 + n.x * 1.2 / 1
        v = -(c.y / S) + LV / 2 - n.y * 1.2
        if not is_ext(plan, u, v):
            return None
        return 'pilaster' if abs(n.x) > 0.5 else 'facade_paint'
    return f


def build_storey(level, plan, root):
    d = P[plan]
    fin = F['plans'][plan]['finishes']
    side = facade_side(plan)
    # slab (white band at the edge), soffit wood under balconies
    m = Mesh(f'L{level}_slab')
    for x0, y0, x1, y1 in d['body']:
        m.box(X(x0), Y(y0), -T, X(x1), Y(y1), 0, 'facade_accent')
    m.done(root)
    if level > 0:
        m = Mesh(f'L{level}_soffit')
        for f in fin:
            if f['kind'] in ('balcony', 'terrace'):
                m.poly([(x, -y) for x, y in f['poly']], -T - 0.003, 'soffit_wood', down=True)
                poly = [(x, -y) for x, y in f['poly']]
                xs, ys = [p[0] for p in poly], [p[1] for p in poly]
                gx = min(xs) + 0.8
                while gx < max(xs) - 0.5:
                    gy = min(ys) + 0.8
                    while gy < max(ys) - 0.5:
                        if point_in(poly, gx, gy):
                            m.box(gx - 0.06, gy - 0.06, -T - 0.012, gx + 0.06, gy + 0.06, -T - 0.004, 'downlight')
                        gy += 1.6
                    gx += 1.6
        m.done(root)
    # floor finishes (+ brochure drawing on the ground floor's parking)
    m = Mesh(f'L{level}_floor')
    for f in fin:
        m.poly([(x, -y) for x, y in f['poly']], 0.004, f['material'])
    m.done(root)
    if plan == 'ground':
        pl = Mesh(f'L{level}_parking')
        pl.poly([(X(0), Y(0)), (X(LU), Y(0)), (X(LU), Y(LV)), (X(0), Y(LV))], 0.002, f'plan_{plan}')
        ob = pl.done(root)
        # UVs: the plan image spans the frame
        me = ob.data
        uvl = me.uv_layers.active
        for loop in me.loops:
            co = me.vertices[loop.vertex_index].co
            uvl.data[loop.index].uv = ((co.x / S + LU / 2) / LU, 1 - (-co.y / S + LV / 2) / LV)
    # walls
    m = Mesh(f'L{level}_walls')
    for x0, y0, x1, y1 in d['walls']:
        m.box(X(x0), Y(y0), 0, X(x1), Y(y1), WH, 'wall_paint', side_mat=side)
    m.done(root)
    # openings: sills / lintels / frames / glass
    m = Mesh(f'L{level}_openings')
    for o in d['openings']:
        x0, y0, x1, y1 = o['rect']
        ax = o['axis']
        u, v = (x0 + x1) / 2, (y0 + y1) / 2
        balcony_side = is_ext(plan, u, v - 3) or is_ext(plan, u, v + 3) if ax == 'x' else is_ext(plan, u - 3, v) or is_ext(plan, u + 3, v)
        m.box(X(x0), Y(y0), HEAD, X(x1), Y(y1), WH, 'wall_paint', side_mat=side)
        if o['type'] == 'window':
            m.box(X(x0), Y(y0), 0, X(x1), Y(y1), SILL, 'wall_paint', side_mat=side)
            lo, hi = SILL, HEAD
        elif balcony_side:
            lo, hi = 0.0, HEAD     # glass sliding door to a balcony / terrace
        else:
            continue
        # frame + glass pane in the middle of the wall thickness
        fw = 0.05
        if ax == 'x':
            cy = (y0 + y1) / 2
            gx0, gx1 = X(x0), X(x1)
            gy0, gy1 = Y(cy) - 0.02, Y(cy) + 0.02
            m.box(gx0, gy0, lo, gx1, gy1, lo + fw, 'window_frame')
            m.box(gx0, gy0, hi - fw, gx1, gy1, hi, 'window_frame')
            m.box(gx0, gy0, lo, gx0 + fw, gy1, hi, 'window_frame')
            m.box(gx1 - fw, gy0, lo, gx1, gy1, hi, 'window_frame')
            mid = (gx0 + gx1) / 2
            m.box(mid - 0.02, gy0, lo, mid + 0.02, gy1, hi, 'window_frame')
            m.box(gx0, Y(cy) - 0.006, lo, gx1, Y(cy) + 0.006, hi, 'window_glass')
        else:
            cx = (x0 + x1) / 2
            gy0, gy1 = Y(y1), Y(y0)
            gx0, gx1 = X(cx) - 0.02, X(cx) + 0.02
            m.box(gx0, gy0, lo, gx1, gy1, lo + fw, 'window_frame')
            m.box(gx0, gy0, hi - fw, gx1, gy1, hi, 'window_frame')
            m.box(gx0, gy0, lo, gx1, gy0 + fw, hi, 'window_frame')
            m.box(gx0, gy1 - fw, lo, gx1, gy1, hi, 'window_frame')
            mid = (gy0 + gy1) / 2
            m.box(gx0, mid - 0.02, lo, gx1, mid + 0.02, hi, 'window_frame')
            m.box(X(cx) - 0.006, gy0, lo, X(cx) + 0.006, gy1, hi, 'window_glass')
    m.done(root)
    # railings on balcony / terrace edges facing outside
    if level > 0:
        m = Mesh(f'L{level}_railings')
        for (a, b) in d['railings']:
            ax, ay, bx, by = X(a[0]), Y(a[1]), X(b[0]), Y(b[1])
            if abs(ay - by) < 1e-6:   # runs along X
                out = 1 if a[1] < LV / 2 else -1          # +Y is north (towards v = 0)
                y = ay + out * 0.06
                seg = lambda lo, hi, z0, z1, w0, w1, mat: m.box(min(ax, bx) + lo, y + out * w0, z0, max(ax, bx) - hi, y + out * w1, z1, mat)
                length = abs(bx - ax)
                post = lambda t, z0, z1, r, mat: m.box(min(ax, bx) + t - r, y - r, z0, min(ax, bx) + t + r, y + r, z1, mat)
            else:                     # runs along Y
                out = -1 if a[0] < LU / 2 else 1
                x = ax + out * 0.06
                seg = lambda lo, hi, z0, z1, w0, w1, mat: m.box(x + out * w0, min(ay, by) + lo, z0, x + out * w1, max(ay, by) - hi, z1, mat)
                length = abs(by - ay)
                post = lambda t, z0, z1, r, mat: m.box(x - r, min(ay, by) + t - r, z0, x + r, min(ay, by) + t + r, z1, mat)
            # thick cream balcony edge with a cornice lip (brochure), wood soffit underneath
            seg(0, 0, -0.44, 0.1, -0.08, 0.1, 'facade_accent')
            seg(-0.04, -0.04, 0.1, 0.16, -0.1, 0.14, 'facade_accent')
            seg(-0.02, -0.02, -0.5, -0.44, -0.06, 0.12, 'facade_accent')
            # steel bar railing: top rail + 4 horizontal bars + posts
            seg(0, 0, 1.0, 1.06, -0.03, 0.03, 'railing_steel')
            for z in (0.3, 0.47, 0.64, 0.81):
                seg(0, 0, z, z + 0.025, -0.012, 0.012, 'railing_steel')
            n = max(1, int(length / 1.2))
            for i in range(n + 1):
                post(min(length - 0.02, max(0.02, length * i / n)), 0.16, 1.0, 0.022, 'railing_steel')
        m.done(root)


def point_in(poly, x, y):
    ins = False
    for i in range(len(poly)):
        (a, b), (c, d) = poly[i], poly[(i + 1) % len(poly)]
        if (b > y) != (d > y) and x < (c - a) * (y - b) / (d - b + 1e-12) + a:
            ins = not ins
    return ins


def build_top(root):
    """Level 7: roof over floor 6, duplex upper storey over flat 601, parapet, stair/lift headroom, water tank."""
    d = P['f6']
    duplex = G['floors']['f6']['units']['01']
    m = Mesh('L7_roof')
    for x0, y0, x1, y1 in d['body']:
        m.box(X(x0), Y(y0), -T, X(x1), Y(y1), 0, 'roof')
    m.done(root)
    m = Mesh('L7_duplex')
    for x0, y0, x1, y1 in d['walls']:
        if point_in(duplex, (x0 + x1) / 2, (y0 + y1) / 2):
            m.box(X(x0), Y(y0), 0, X(x1), Y(y1), WH, 'wall_paint', side_mat=lambda c, n: 'facade_paint')
    xs = [p[0] for p in duplex]
    ys = [p[1] for p in duplex]
    m.box(X(min(xs)), Y(min(ys)), WH, X(max(xs)), Y(max(ys)), WH + 0.25, 'facade_accent')
    m.done(root)
    # parapet around the remaining roof edge
    m = Mesh('L7_parapet')
    bx = G['floors']['f6']['bodyRect']
    (u1, v1), (u2, v2) = bx
    ua, ub, va, vb = min(u1, u2), max(u1, u2), min(v1, v2), max(v1, v2)
    for (a0, b0, a1, b1) in ((ua, va, ub, va + 2.5), (ua, vb - 2.5, ub, vb), (ua, va, ua + 2.5, vb), (ub - 2.5, va, ub, vb)):
        m.box(X(a0), Y(b0), 0, X(a1), Y(b1), 1.05, 'facade_paint')
        m.box(X(a0) - 0.03, Y(b0) + 0.03, 1.05, X(a1) + 0.03, Y(b1) - 0.03, 1.12, 'facade_accent')
    # stair + lift headroom over the core, water tank on top
    core = G['floors']['f6']['cores'][1]
    cu = [p[0] for p in core]
    cv = [p[1] for p in core]
    m.box(X(min(cu)), Y(min(cv)), 0, X(max(cu)), Y(max(cv)), 3.1, 'facade_paint')
    m.box(X(min(cu)) - 0.1, Y(min(cv)) + 0.1, 3.1, X(max(cu)) + 0.1, Y(max(cv)) - 0.1, 3.3, 'facade_accent')
    tx, ty = X((min(cu) + max(cu)) / 2), Y((min(cv) + max(cv)) / 2)
    m.box(tx - 1.6, ty - 1.0, 3.3, tx + 1.6, ty + 1.0, 4.6, 'plinth')
    m.done(root)


def ground_plinth():
    """Grey plinth band + entrance steps around the ground floor."""
    m = Mesh('plinth')
    for x0, y0, x1, y1 in P['ground']['body']:
        m.box(X(x0) - 0.05, Y(y0) + 0.05, -0.45, X(x1) + 0.05, Y(y1) - 0.05, -T, 'plinth')
    return m.done(None)


# ------------------------------------------------------------------ build shell
roots = {}
for lvl, plan in LEVEL_PLAN.items():
    roots[lvl] = storey_root(f'L{lvl}', lvl)
    build_storey(lvl, plan, roots[lvl])
roots[7] = storey_root('L7', 7)
build_top(roots[7])
pl = ground_plinth()
pl.parent = roots[0]
shell = [o for o in scene.objects if o.name not in LIB]


def export(path, objs):
    bpy.ops.object.select_all(action='DESELECT')
    for o in objs:
        o.hide_set(False)
        o.select_set(True)
    bpy.ops.export_scene.gltf(filepath=path, export_format='GLB', export_yup=True, export_apply=True, export_extras=True,
                              use_selection=True, export_cameras=False, export_lights=False, export_image_format='AUTO')
    print('wrote', os.path.basename(path), round(os.path.getsize(path) / 1e6, 2), 'MB')


NO_EXPORT = bool(os.environ.get('JK_NO_EXPORT'))  # set by blender_cinematic.py, which reuses this scene
if not NO_EXPORT:
    export(os.path.join(ASSETS, 'jk-tower.glb'), shell)


# ------------------------------------------------------------------ furnished interiors
def place_items(plan, parent=None, prefix=''):
    out = []
    for key, items in F['plans'][plan]['flats'].items():
        for it in items:
            src = LIB.get(it['item'])
            if not src:
                continue
            nw, nd = lib_nominal[it['item']]
            ob = bpy.data.objects.new(f"{prefix}{plan}_{key}_{it['item']}", src.data)
            scene.collection.objects.link(ob)
            ob.location = (it['x'], -it['y'], 0)
            ob.rotation_euler = (0, 0, math.radians(it['rot']))
            ob.scale = (max(0.4, min(1.8, it['w'] / nw)), max(0.4, min(1.8, it['d'] / nd)), 1)
            ob.parent = parent
            out.append(ob)
    return out


lib_nominal = {'bed': (1.8, 2.1), 'nightstand': (0.45, 0.4), 'wardrobe': (1.8, 0.6), 'tv_unit': (1.8, 0.42), 'sofa': (2.2, 0.92),
               'armchair': (0.85, 0.85), 'coffee_table': (1.1, 0.6), 'rug': (2.4, 1.7), 'dining4': (1.6, 1.6), 'dining6': (2.4, 1.6),
               'counter': (1.0, 0.6), 'upper_cabinet': (1.0, 0.35), 'fridge': (0.7, 0.7), 'hob': (0.6, 0.5), 'sink': (0.7, 0.48),
               'wc': (0.4, 0.65), 'basin': (0.6, 0.45), 'shower': (0.9, 0.9), 'plant_big': (0.6, 0.6), 'plant_small': (0.4, 0.4),
               'bistro': (1.1, 0.7), 'lounger': (0.7, 1.9), 'shop_counter': (2.0, 0.6), 'shelf': (1.0, 0.4), 'washer': (0.6, 0.6),
               'console': (1.2, 0.35), 'desk': (1.2, 0.6)}

for plan in () if NO_EXPORT else ('ground', 'f135', 'f24', 'f6'):
    objs = place_items(plan)
    export(os.path.join(ASSETS, f'jk-interior-{plan}.glb'), objs)
    for o in objs:
        bpy.data.objects.remove(o)


# ------------------------------------------------------------------ renders
def setup_world(strength=1.0):
    world = bpy.data.worlds.new('sky')
    scene.world = world
    world.use_nodes = True
    nt = world.node_tree
    bg = nt.nodes['Background']
    sky = os.path.join(ASSETS, '..', '..', '..', '..', 'client', 'public', 'assets', 'hdri', 'sky_2k.hdr')
    if os.path.exists(sky):
        env = nt.nodes.new('ShaderNodeTexEnvironment')
        env.image = bpy.data.images.load(sky)
        nt.links.new(env.outputs['Color'], bg.inputs['Color'])
    else:
        bg.inputs['Color'].default_value = (0.55, 0.7, 0.9, 1)
    bg.inputs['Strength'].default_value = strength
    sun = bpy.data.objects.new('sun', bpy.data.lights.new('sun', 'SUN'))
    sun.data.energy = 4.0
    sun.data.angle = math.radians(2)
    sun.rotation_euler = (math.radians(48), math.radians(8), math.radians(205))
    scene.collection.objects.link(sun)
    ground = Mesh('ground')
    ground.box(-150, -150, -0.5, 150, 150, -0.45, 'finish_outdoor')
    ground.done(None)


def cycles(samples=96):
    scene.render.engine = 'CYCLES'
    try:
        prefs = bpy.context.preferences.addons['cycles'].preferences
        prefs.compute_device_type = 'METAL'
        prefs.get_devices()
        for dv in prefs.devices:
            dv.use = True
        scene.cycles.device = 'GPU'
    except Exception as e:
        print('GPU not available, using CPU:', e)
    scene.cycles.samples = samples
    scene.cycles.use_denoising = True
    scene.cycles.max_bounces = 6
    scene.view_settings.view_transform = 'AgX'
    try:
        scene.view_settings.look = 'AgX - Medium High Contrast'
    except Exception:
        pass
    scene.render.image_settings.file_format = 'JPEG'
    scene.render.image_settings.quality = 88


def look_at(cam, eye, target):
    cam.location = eye
    d = Vector(target) - Vector(eye)
    cam.rotation_euler = d.to_track_quat('-Z', 'Y').to_euler()


if PREVIEW or RENDER:
    setup_world()
    cam = bpy.data.objects.new('cam', bpy.data.cameras.new('cam'))
    scene.collection.objects.link(cam)
    scene.camera = cam

if PREVIEW:
    scene.render.engine = 'BLENDER_EEVEE'
    scene.render.resolution_x, scene.render.resolution_y = 1600, 900
    cam.data.lens = 30
    look_at(cam, (40, -48, 26), (0, 0, 9))
    scene.render.filepath = PREVIEW
    bpy.ops.render.render(write_still=True)

if RENDER:
    os.makedirs(RENDER, exist_ok=True)
    cycles(int(os.environ.get('JK_SAMPLES', '96')))
    scene.render.resolution_x, scene.render.resolution_y = 1280, 800
    V = F['views']
    only = os.environ.get('JK_ONLY')
    # furnish the storeys we photograph: floor 3 (layout f135) and floor 6 (f6)
    for lvl, plan in ((3, 'f135'), (6, 'f6')):
        place_items(plan, roots[lvl], prefix=f'R{lvl}_')
    jobs = [(3, 'f135', k) for k in ('01', '02', '03', '04', '05')] + [(6, 'f6', '01')]
    for lvl, plan, key in jobs:
        tag = f'{plan}-{key}'
        if only and only not in tag:
            continue
        v = V[plan][key]
        z0 = lvl * H
        cx, cy = v['centre'][0], -v['centre'][1]
        # 1) dollhouse: hide everything above this storey
        for l, r in roots.items():
            for o in [r, *r.children_recursive]:
                o.hide_render = l > lvl
        span = max(v['size'])
        cam.data.lens = 26
        side = 1 if cy < 0 else -1  # look from the open (south/north) side of the building
        look_at(cam, (cx + span * 0.25, cy - side * span * 0.95, z0 + span * 1.05), (cx, cy, z0 + 0.3))
        scene.render.filepath = os.path.join(RENDER, f'{tag}-dollhouse.jpg')
        if not os.environ.get('JK_LIVING_ONLY'):
            bpy.ops.render.render(write_still=True)
        # 2) eye level in the living room, looking to the windows / balcony (storeys above visible = ceiling)
        for l, r in roots.items():
            for o in [r, *r.children_recursive]:
                o.hide_render = l > lvl + 1
        ex, ey = v['eye'][0], -v['eye'][1]
        tx, ty = v['look'][0], -v['look'][1]
        cam.data.lens = 15
        look_at(cam, (ex, ey, z0 + 1.6), (tx, ty, z0 + 1.15))
        lamp = bpy.data.objects.new('fill', bpy.data.lights.new('fill', 'POINT'))
        lamp.data.energy = 250
        lamp.data.color = (1.0, 0.9, 0.78)
        lamp.data.shadow_soft_size = 0.6
        lamp.location = (ex, ey, z0 + 2.5)
        scene.collection.objects.link(lamp)
        scene.render.filepath = os.path.join(RENDER, f'{tag}-living.jpg')
        bpy.ops.render.render(write_still=True)
        bpy.data.objects.remove(lamp)
        print('rendered', tag)
