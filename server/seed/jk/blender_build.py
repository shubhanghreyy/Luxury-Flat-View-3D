"""
Build the JK Residency tower in Blender (headless) and export a GLB.

    /Applications/Blender.app/Contents/MacOS/Blender -b -P server/seed/jk/blender_build.py -- <assets_dir> <out.glb> [preview.png]

Scene: one empty per storey named L0 … L7 (L0 = ground, L1–L6 = floors, L7 = duplex upper + roof).
Each storey holds:  L{n}_slab (floor slab), L{n}_plan (brochure plan texture, alpha-cut),
                    L{n}_soffit (wood underside of balconies), L{n}_walls (walls extruded from the vector plan).
Coordinates: plan frame u (west→east) / v (north→south) in brochure units → metres, centred on the origin.
glTF is Y-up: Blender (x, y, z) → glTF (x, z, -y), so plan v maps to +z in three.js.
"""
import json, math, os, sys
import bpy, bmesh

argv = sys.argv[sys.argv.index('--') + 1:]
ASSETS, OUT = argv[0], argv[1]
PREVIEW = argv[2] if len(argv) > 2 else None
G = json.load(open(os.path.join(ASSETS, 'geometry.json')))
S = G['frame']['metersPerUnit']
LU, LV = G['frame']['width'], G['frame']['height']
H, T = 3.0, 0.2           # storey height, slab thickness (m)
WALL_H = H - T
PLAN_FOR_LEVEL = {0: 'ground', 1: 'f135', 2: 'f24', 3: 'f135', 4: 'f24', 5: 'f135', 6: 'f6'}


def P(u, v):
    return ((u - LU / 2) * S, -(v - LV / 2) * S)


# ---------------------------------------------------------------- scene
bpy.ops.wm.read_factory_settings(use_empty=True)
scene = bpy.context.scene
scene.unit_settings.system = 'METRIC'


def material(name, color, rough=0.7, metal=0.0, image=None, alpha_only=False):
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    nt = m.node_tree
    bsdf = nt.nodes.get('Principled BSDF')
    bsdf.inputs['Base Color'].default_value = (*color, 1)
    bsdf.inputs['Roughness'].default_value = rough
    bsdf.inputs['Metallic'].default_value = metal
    if image:
        tex = nt.nodes.new('ShaderNodeTexImage')
        tex.image = bpy.data.images.load(os.path.join(ASSETS, image))
        tex.interpolation = 'Linear'
        if not alpha_only:
            nt.links.new(tex.outputs['Color'], bsdf.inputs['Base Color'])
        nt.links.new(tex.outputs['Alpha'], bsdf.inputs['Alpha'])
        for attr, val in (('blend_method', 'CLIP'), ('surface_render_method', 'DITHERED')):
            if hasattr(m, attr):
                try:
                    setattr(m, attr, val)
                except Exception:
                    pass
    return m


def srgb(h):
    h = h.lstrip('#')
    c = [int(h[i:i + 2], 16) / 255 for i in (0, 2, 4)]
    return tuple(x / 12.92 if x <= 0.04045 else ((x + 0.055) / 1.055) ** 2.4 for x in c)


MAT = {
    'wall': material('wall', srgb('#efe5d3'), 0.85),
    'slab': material('slab', srgb('#d8cdbb'), 0.9),
    'soffit': None,  # per plan (needs alpha)
    'roof': material('roof', srgb('#c9bfae'), 0.95),
    'parapet': material('parapet', srgb('#e8dcc6'), 0.85),
    'floor_plain': material('floor_plain', srgb('#d9c7a7'), 0.6),
    'core': material('core', srgb('#bfa98a'), 0.8),
    'glass': material('glass', srgb('#7fa7c9'), 0.08, 0.35),
}
_g = MAT['glass'].node_tree.nodes.get('Principled BSDF')
_g.inputs['Alpha'].default_value = 0.42
for attr, val in (('blend_method', 'BLEND'), ('surface_render_method', 'BLENDED')):
    if hasattr(MAT['glass'], attr):
        try:
            setattr(MAT['glass'], attr, val)
        except Exception:
            pass
PLAN_MAT, SOFFIT_MAT = {}, {}
for name, fl in G['floors'].items():
    PLAN_MAT[name] = material(f'plan_{name}', (1, 1, 1), 0.65, image=fl['image'])
    SOFFIT_MAT[name] = material(f'soffit_{name}', srgb('#9a6a42'), 0.55, image=fl['image'], alpha_only=True)


def new_obj(name, bm, mat, parent):
    me = bpy.data.meshes.new(name)
    bm.to_mesh(me)
    bm.free()
    ob = bpy.data.objects.new(name, me)
    scene.collection.objects.link(ob)
    if mat:
        ob.data.materials.append(mat)
    ob.parent = parent
    return ob


def box(bm, x0, y0, x1, y1, z0, z1):
    vs = [bm.verts.new((x, y, z)) for z in (z0, z1) for (x, y) in ((x0, y0), (x1, y0), (x1, y1), (x0, y1))]
    for f in ((0, 3, 2, 1), (4, 5, 6, 7), (0, 1, 5, 4), (1, 2, 6, 5), (2, 3, 7, 6), (3, 0, 4, 7)):
        bm.faces.new([vs[i] for i in f])


def prism(bm, pts, z0, z1):
    """Extrude a 2D polygon (metres) between z0 and z1."""
    clean = []
    for p in pts:
        if not clean or (abs(p[0] - clean[-1][0]) > 1e-4 or abs(p[1] - clean[-1][1]) > 1e-4):
            clean.append(p)
    if len(clean) > 2 and abs(clean[0][0] - clean[-1][0]) < 1e-4 and abs(clean[0][1] - clean[-1][1]) < 1e-4:
        clean.pop()
    if len(clean) < 3:
        return
    # make counter-clockwise
    a = sum(clean[i][0] * clean[(i + 1) % len(clean)][1] - clean[(i + 1) % len(clean)][0] * clean[i][1] for i in range(len(clean)))
    if a < 0:
        clean.reverse()
    bot = [bm.verts.new((x, y, z0)) for x, y in clean]
    top = [bm.verts.new((x, y, z1)) for x, y in clean]
    try:
        bm.faces.new(list(reversed(bot)))
        bm.faces.new(top)
    except ValueError:
        pass
    n = len(clean)
    for i in range(n):
        j = (i + 1) % n
        try:
            bm.faces.new((bot[i], bot[j], top[j], top[i]))
        except ValueError:
            pass


def plane(name, mat, z, parent):
    bm = bmesh.new()
    uv = bm.loops.layers.uv.new()
    corners = [(0, 0), (LU, 0), (LU, LV), (0, LV)]
    vs = [bm.verts.new((*P(u, v), z)) for u, v in corners]
    f = bm.faces.new(list(reversed(vs)))  # face up (+z)
    for loop in f.loops:
        x, y, _ = loop.vert.co
        u = x / S + LU / 2
        v = -y / S + LV / 2
        loop[uv].uv = (u / LU, 1 - v / LV)
    return new_obj(name, bm, mat, parent)


def body_rect(fl):
    (u1, v1), (u2, v2) = fl['bodyRect']
    x0, y0 = P(min(u1, u2), min(v1, v2))
    x1, y1 = P(max(u1, u2), max(v1, v2))
    return min(x0, x1), min(y0, y1), max(x0, x1), max(y0, y1)


def storey(level, plan):
    fl = G['floors'][plan]
    root = bpy.data.objects.new(f'L{level}', None)
    scene.collection.objects.link(root)
    root.location = (0, 0, level * H)
    bm = bmesh.new()
    x0, y0, x1, y1 = body_rect(fl)
    box(bm, x0, y0, x1, y1, 0, T)
    new_obj(f'L{level}_slab', bm, MAT['slab'], root)
    plane(f'L{level}_plan', PLAN_MAT[plan], T + 0.004, root)
    plane(f'L{level}_soffit', SOFFIT_MAT[plan], -0.004, root).rotation_euler = (math.pi, 0, 0)
    bm = bmesh.new()
    for w in fl['walls']:
        prism(bm, [P(u, v) for u, v in w], T, T + WALL_H)
    walls = new_obj(f'L{level}_walls', bm, MAT['wall'], root)
    if level > 0:  # glass skin around the body (hidden in the app when the storey is opened)
        bm = bmesh.new()
        g = 0.03
        z0, z1 = T + 0.25, T + WALL_H - 0.15
        for (ax0, ay0, ax1, ay1) in ((x0, y0 - g, x1, y0), (x0, y1, x1, y1 + g), (x0 - g, y0, x0, y1), (x1, y0, x1 + g, y1)):
            box(bm, ax0, ay0, ax1, ay1, z0, z1)
        new_obj(f'L{level}_glass', bm, MAT['glass'], root)
    return root


def point_in(poly, u, v):
    inside = False
    for i in range(len(poly)):
        (a, b), (c, d) = poly[i], poly[(i + 1) % len(poly)]
        if (b > v) != (d > v) and u < (c - a) * (v - b) / (d - b + 1e-12) + a:
            inside = not inside
    return inside


# ---------------------------------------------------------------- build
for lvl, plan in PLAN_FOR_LEVEL.items():
    storey(lvl, plan)
    # the soffit plane was flipped in place: move it back under the slab (flip happened around its own origin = level origin)

# Level 7: duplex upper (over flat 601) + roof terrace + parapet + lift machine room
f6 = G['floors']['f6']
root = bpy.data.objects.new('L7', None)
scene.collection.objects.link(root)
root.location = (0, 0, 7 * H)
x0, y0, x1, y1 = body_rect(f6)
bm = bmesh.new(); box(bm, x0, y0, x1, y1, 0, T); new_obj('L7_slab', bm, MAT['roof'], root)
duplex = f6['units']['01']
bm = bmesh.new()
for w in f6['walls']:
    cu = sum(p[0] for p in w) / len(w); cv = sum(p[1] for p in w) / len(w)
    if point_in(duplex, cu, cv):
        prism(bm, [P(u, v) for u, v in w], T, T + WALL_H)
new_obj('L7_walls', bm, MAT['wall'], root)
du = [p[0] for p in duplex]; dv = [p[1] for p in duplex]
dx0, dy0 = P(min(du), min(dv)); dx1, dy1 = P(max(du), max(dv))
bm = bmesh.new(); box(bm, min(dx0, dx1), min(dy0, dy1), max(dx0, dx1), max(dy0, dy1), H, H + T); new_obj('L7_roof', bm, MAT['roof'], root)
bm = bmesh.new()
pt = 0.18
for (ax0, ay0, ax1, ay1) in ((x0, y0, x1, y0 + pt), (x0, y1 - pt, x1, y1), (x0, y0, x0 + pt, y1), (x1 - pt, y0, x1, y1)):
    box(bm, ax0, ay0, ax1, ay1, T, T + 1.0)
new_obj('L7_parapet', bm, MAT['parapet'], root)
core = f6['cores'][1]
cu = [p[0] for p in core]; cv = [p[1] for p in core]
cx0, cy0 = P(min(cu), min(cv)); cx1, cy1 = P(max(cu), max(cv))
bm = bmesh.new(); box(bm, min(cx0, cx1), min(cy0, cy1), max(cx0, cx1), max(cy0, cy1), T, T + 3.2); new_obj('L7_machine_room', bm, MAT['core'], root)

# soffits: rotation by pi around X mirrors y; undo by scaling y=-1 instead (keeps UVs aligned)
for ob in bpy.data.objects:
    if ob.name.endswith('_soffit'):
        ob.rotation_euler = (0, 0, 0)
        ob.scale = (1, 1, 1)
        # flip normals so the face points down
        me = ob.data
        bm = bmesh.new(); bm.from_mesh(me)
        for f in bm.faces:
            f.normal_flip()
        bm.to_mesh(me); bm.free()

# ---------------------------------------------------------------- export
bpy.ops.export_scene.gltf(
    filepath=OUT,
    export_format='GLB',
    export_yup=True,
    export_apply=True,
    export_extras=False,
    export_cameras=False,
    export_lights=False,
)
print('GLB written:', OUT, round(os.path.getsize(OUT) / 1e6, 2), 'MB')

# ---------------------------------------------------------------- optional preview render
if PREVIEW:
    world = bpy.data.worlds.new('World'); scene.world = world
    world.use_nodes = True
    world.node_tree.nodes['Background'].inputs['Color'].default_value = (0.55, 0.68, 0.85, 1)
    world.node_tree.nodes['Background'].inputs['Strength'].default_value = 1.0
    sun = bpy.data.objects.new('Sun', bpy.data.lights.new('Sun', 'SUN'))
    sun.data.energy = 4; sun.rotation_euler = (math.radians(50), math.radians(10), math.radians(140))
    scene.collection.objects.link(sun)
    bm = bmesh.new(); box(bm, -60, -40, 60, 40, -0.05, 0); new_obj('ground', bm, material('grass', srgb('#5d7a4a'), 1), None)
    cam = bpy.data.objects.new('Cam', bpy.data.cameras.new('Cam'))
    scene.collection.objects.link(cam)
    cam.location = (44, -40, 22)
    cam.rotation_euler = (math.radians(68), 0, math.radians(48))
    cam.data.lens = 30
    scene.camera = cam
    for eng in ('BLENDER_EEVEE', 'BLENDER_EEVEE_NEXT', 'BLENDER_WORKBENCH'):
        try:
            scene.render.engine = eng
            break
        except TypeError:
            continue
    scene.render.resolution_x, scene.render.resolution_y = 1400, 900
    scene.render.filepath = PREVIEW
    bpy.ops.render.render(write_still=True)
    print('Preview rendered with', scene.render.engine)
