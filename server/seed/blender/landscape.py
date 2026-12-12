"""
Realistic site for the Cycles renders: golden-hour sky, PBR lawn / paving / road (with lane markings, kerbs,
footpaths), compound wall with railing and gate, Victorian street lamps, real photo-scanned trees and shrubs
(Poly Haven, CC0, instanced), and soft background city massing.

Sources come from `node server/seed/blender/fetch_landscape.js` (server/seed/data/polyhaven) and the Poly Haven
textures downloaded by the seed (client/public/assets/textures).
"""
import math
import os
import random

import bpy
import numpy as np
from mathutils import Vector

import lib

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.abspath(os.path.join(HERE, '..', '..', '..'))
PH = os.path.join(ROOT, 'server', 'seed', 'data', 'polyhaven')
TEX = os.path.join(ROOT, 'client', 'public', 'assets', 'textures')
SKY = 'industrial_sunset_02_puresky'
TREES = [t for t in os.environ.get('JK_TREES', 'island_tree_02,quiver_tree_02,shrub_04').split(',') if t]


# ------------------------------------------------------------------ materials
def pbr(name, diff, nor=None, rough=None, tile=4.0, tint='#ffffff', rough_value=0.9, bump=1.0):
    """Principled material with diffuse / normal / roughness maps on world-scaled box UVs (object coords / tile)."""
    if name in lib.MAT:
        return lib.MAT[name]
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    nt = m.node_tree
    b = nt.nodes['Principled BSDF']
    tc = nt.nodes.new('ShaderNodeTexCoord')
    mp = nt.nodes.new('ShaderNodeMapping')
    mp.inputs['Scale'].default_value = (1 / tile, 1 / tile, 1 / tile)
    nt.links.new(tc.outputs['Object'], mp.inputs['Vector'])

    def tex(path, colour=True):
        t = nt.nodes.new('ShaderNodeTexImage')
        t.image = bpy.data.images.load(path, check_existing=True)
        t.projection = 'BOX'
        t.projection_blend = 0.2
        if not colour:
            t.image.colorspace_settings.name = 'Non-Color'
        nt.links.new(mp.outputs['Vector'], t.inputs['Vector'])
        return t

    d = tex(diff)
    mix = nt.nodes.new('ShaderNodeMix')
    mix.data_type = 'RGBA'
    mix.blend_type = 'MULTIPLY'
    mix.inputs['Factor'].default_value = 1.0
    mix.inputs[7].default_value = (*lib.srgb(tint), 1)
    nt.links.new(d.outputs['Color'], mix.inputs[6])
    # large-scale colour variation breaks up tiling
    if name.startswith('grass'):
        n = nt.nodes.new('ShaderNodeTexNoise')
        n.inputs['Scale'].default_value = 0.04
        n.inputs['Detail'].default_value = 3
        ramp = nt.nodes.new('ShaderNodeMix')
        ramp.data_type = 'RGBA'
        ramp.blend_type = 'MULTIPLY'
        nt.links.new(tc.outputs['Object'], n.inputs['Vector'])
        nt.links.new(n.outputs['Fac'], ramp.inputs['Factor'])
        nt.links.new(mix.outputs[2], ramp.inputs[6])
        ramp.inputs[7].default_value = (0.72, 0.78, 0.55, 1)
        nt.links.new(ramp.outputs[2], b.inputs['Base Color'])
    else:
        nt.links.new(mix.outputs[2], b.inputs['Base Color'])
    if rough and os.path.exists(rough):
        nt.links.new(tex(rough, False).outputs['Color'], b.inputs['Roughness'])
    else:
        b.inputs['Roughness'].default_value = rough_value
    if nor and os.path.exists(nor):
        nm = nt.nodes.new('ShaderNodeNormalMap')
        nm.inputs['Strength'].default_value = bump
        nt.links.new(tex(nor, False).outputs['Color'], nm.inputs['Color'])
        nt.links.new(nm.outputs['Normal'], b.inputs['Normal'])
    lib.MAT[name] = m
    return m


def site_materials():
    t = lambda n: os.path.join(TEX, n)
    pbr('grass', t('grass_diff_1k.jpg'), t('grass_nor_1k.jpg'), t('grass_rough_1k.jpg'), tile=3.0, tint='#d2dcb4', bump=0.8)
    pbr('asphalt', t('asphalt_diff_1k.jpg'), t('asphalt_nor_1k.jpg'), t('asphalt_rough_1k.jpg'), tile=5.0, tint='#8d8f93')
    pbr('paving', t('paving_diff_1k.jpg'), t('paving_nor_1k.jpg'), t('paving_rough_1k.jpg'), tile=2.0, tint='#e8dccb')
    lib.material('kerb', '#c9c4bb', rough=0.85)
    lib.material('road_paint', '#f2efe6', rough=0.6)
    lib.material('road_paint_yellow', '#e2b43c', rough=0.6)
    lib.material('compound_wall', '#efe2c8', tex='plaster_neutral.jpg', rough=0.8, tile=2.5)
    lib.material('city_block', '#b7b1a9', rough=0.85)
    lib.material('city_glass', '#5d6f80', rough=0.15, metal=0.3)
    lib.material('lamp_glow', '#fff1d0', rough=0.3, emit='#ffcf8a', emit_strength=25)


# ------------------------------------------------------------------ sky
def sky_world(dark_stage=False, rotate_to_az=-135.0, strength=1.0, make_sun=True, name='sunset'):
    """Sunset HDRI for light (1k HDR) and the high-res tonemapped JPG for what the camera sees.
    Rotated so the sun sits at azimuth `rotate_to_az` (degrees, Blender XY). Returns (sun_dir, elevation)."""
    hdr = os.path.join(PH, f'{SKY}_1k.hdr')
    jpg = os.path.join(PH, f'{SKY}_4k.jpg')  # 4k copy of the 8k photo: same look, far less memory
    if not os.path.exists(jpg):
        jpg = os.path.join(PH, f'{SKY}.jpg')
    img = bpy.data.images.load(hdr, check_existing=True)
    w, h = img.size
    px = np.array(img.pixels[:], dtype=np.float32).reshape(h, w, 4)
    lum = px[..., 0] * 0.2126 + px[..., 1] * 0.7152 + px[..., 2] * 0.0722
    yy, xx = np.unravel_index(np.argmax(lum), lum.shape)
    u, v = (xx + 0.5) / w, (yy + 0.5) / h  # rows start at the bottom
    phi = (u - 0.5) * 2 * math.pi
    elev = (v - 0.5) * math.pi
    beta = math.atan2(math.sin(phi), -math.cos(phi))  # azimuth of the sun in the un-rotated world
    R = beta - math.radians(rotate_to_az)

    world = bpy.data.worlds.new(name)
    bpy.context.scene.world = world
    world.use_nodes = True
    nt = world.node_tree
    out = nt.nodes['World Output']
    bg = nt.nodes['Background']
    tc = nt.nodes.new('ShaderNodeTexCoord')
    mp = nt.nodes.new('ShaderNodeMapping')
    mp.inputs['Rotation'].default_value = (0, 0, R)
    nt.links.new(tc.outputs['Generated'], mp.inputs['Vector'])
    env = nt.nodes.new('ShaderNodeTexEnvironment')
    env.image = img
    nt.links.new(mp.outputs['Vector'], env.inputs['Vector'])
    nt.links.new(env.outputs['Color'], bg.inputs['Color'])
    bg.inputs['Strength'].default_value = strength
    # camera rays: crisp 8k photo of the sky (or a dark stage colour for cut-away renders)
    cam_bg = nt.nodes.new('ShaderNodeBackground')
    if dark_stage:
        cam_bg.inputs['Color'].default_value = (0.006, 0.009, 0.016, 1)
    else:
        env2 = nt.nodes.new('ShaderNodeTexEnvironment')
        env2.image = bpy.data.images.load(jpg, check_existing=True)
        nt.links.new(mp.outputs['Vector'], env2.inputs['Vector'])
        nt.links.new(env2.outputs['Color'], cam_bg.inputs['Color'])
        cam_bg.inputs['Strength'].default_value = 1.0
    lp = nt.nodes.new('ShaderNodeLightPath')
    mix = nt.nodes.new('ShaderNodeMixShader')
    nt.links.new(lp.outputs['Is Camera Ray'], mix.inputs['Fac'])
    nt.links.new(bg.outputs['Background'], mix.inputs[1])
    nt.links.new(cam_bg.outputs['Background'], mix.inputs[2])
    nt.links.new(mix.outputs['Shader'], out.inputs['Surface'])

    # crisp golden sun matching the HDRI's sun azimuth (a little higher so facades catch the light)
    az = math.radians(rotate_to_az)
    el = max(elev, math.radians(11))
    d = Vector((math.cos(az) * math.cos(el), math.sin(az) * math.cos(el), math.sin(el)))
    if not make_sun:
        return world, d, math.degrees(elev)
    sun = bpy.data.objects.new('sun', bpy.data.lights.new('sun', 'SUN'))
    sun.data.energy = 6.0
    sun.data.color = (1.0, 0.72, 0.46)
    sun.data.angle = math.radians(1.2)
    sun.rotation_euler = (-d).to_track_quat('-Z', 'Y').to_euler()
    bpy.context.scene.collection.objects.link(sun)
    return world, d, math.degrees(elev)


# ------------------------------------------------------------------ assets
def import_asset(name):
    """Import a Poly Haven glTF into its own (excluded) collection, for instancing."""
    path = os.path.join(PH, name, f'{name}.gltf')
    if not os.path.exists(path):
        return None
    col = bpy.data.collections.new(f'asset_{name}')
    bpy.context.scene.collection.children.link(col)
    before = set(bpy.data.objects)
    bpy.ops.import_scene.gltf(filepath=path)
    new = [o for o in bpy.data.objects if o not in before]
    for o in new:
        for c in list(o.users_collection):
            c.objects.unlink(o)
        col.objects.link(o)
    # base at z = 0, centred in xy
    pts = [o.matrix_world @ Vector(c) for o in new if o.type == 'MESH' for c in o.bound_box]
    if pts:
        mn = Vector((min(p.x for p in pts), min(p.y for p in pts), min(p.z for p in pts)))
        mx = Vector((max(p.x for p in pts), max(p.y for p in pts), max(p.z for p in pts)))
        col.instance_offset = ((mn.x + mx.x) / 2, (mn.y + mx.y) / 2, mn.z)
        col['height'] = mx.z - mn.z
    bpy.context.view_layer.layer_collection.children[col.name].exclude = True
    return col


def instance(col, x, y, z=0.0, scale=1.0, rot=None, parent_col=None):
    e = bpy.data.objects.new(f'{col.name}_inst', None)
    e.instance_type = 'COLLECTION'
    e.instance_collection = col
    e.location = (x, y, z)
    e.scale = (scale, scale, scale)
    e.rotation_euler = (0, 0, rot if rot is not None else random.uniform(0, 2 * math.pi))
    (parent_col or bpy.context.scene.collection).objects.link(e)
    return e


# ------------------------------------------------------------------ site
def box(it, x0, y0, z0, x1, y1, z1, mat):
    it.box(min(x0, x1), min(y0, y1), z0, max(x0, x1), max(y0, y1), z1, mat)


def build_site(half_l, half_w, seed=7, lamps=True, trees=True, z0=-0.45):
    """Site around a building occupying [-half_l, half_l] × [-half_w, half_w] (metres, ground at z0).
    Main road runs along the south (−Y) side, a side road along the east (+X)."""
    random.seed(seed)
    site_materials()
    col = bpy.data.collections.new('site')
    bpy.context.scene.collection.children.link(col)
    link = lambda ob: (bpy.context.scene.collection.objects.unlink(ob), col.objects.link(ob))

    px, py = half_l + 7, half_w + 7          # plot (compound wall line)
    road_y0, road_y1 = -py - 3.2 - 9, -py - 3.2  # south road (9 m), footpath 3.2 m
    road_x0, road_x1 = px + 3.2, px + 3.2 + 8    # east road (8 m)

    g = lib.Item('lawn')
    box(g, -400, -400, z0 - 0.3, 400, 400, z0 - 0.02, 'grass')
    link(g.done())
    p = lib.Item('paving')
    box(p, -px, -py, z0 - 0.02, px, py, z0 + 0.03, 'paving')
    # footpaths outside the wall
    box(p, -400, road_y1, z0 - 0.02, road_x0, -py, z0 + 0.12, 'paving')
    box(p, px, road_y1, z0 - 0.02, road_x0, 400, z0 + 0.12, 'paving')
    link(p.done())
    r = lib.Item('roads')
    box(r, -400, road_y0, z0 - 0.04, 400, road_y1, z0 + 0.0, 'asphalt')
    box(r, road_x0, road_y0, z0 - 0.04, road_x1, 400, z0 + 0.0, 'asphalt')
    # kerbs
    box(r, -400, road_y1 - 0.2, z0 - 0.02, road_x0, road_y1, z0 + 0.14, 'kerb')
    box(r, road_x0, road_y1 - 0.2, z0 - 0.02, road_x0 + 0.2, 400, z0 + 0.14, 'kerb')
    box(r, -400, road_y0, z0 - 0.02, road_x0 - 0.0, road_y0 + 0.2, z0 + 0.14, 'kerb')
    link(r.done())
    m = lib.Item('markings')
    cy = (road_y0 + road_y1) / 2
    x = -400
    while x < road_x0 - 6:  # dashed centre line
        box(m, x, cy - 0.06, z0 + 0.001, x + 3, cy + 0.06, z0 + 0.006, 'road_paint')
        x += 7.5
    box(m, -400, road_y1 - 0.5, z0 + 0.001, road_x0 - 1, road_y1 - 0.38, z0 + 0.006, 'road_paint')
    box(m, -400, road_y0 + 0.38, z0 + 0.001, road_x0 + 9, road_y0 + 0.5, z0 + 0.006, 'road_paint')
    cx = (road_x0 + road_x1) / 2
    y = road_y1 + 6
    while y < 400:
        box(m, cx - 0.06, y, z0 + 0.001, cx + 0.06, y + 3, z0 + 0.006, 'road_paint')
        y += 7.5
    # zebra crossing in front of the gate
    for i in range(8):
        xx = -2.6 + i * 0.75
        box(m, xx, road_y0 + 0.8, z0 + 0.001, xx + 0.45, road_y1 - 0.8, z0 + 0.006, 'road_paint')
    link(m.done())

    # compound wall: plinth + cream wall + steel railing + pillars, gate gap in the south wall
    w = lib.Item('compound')
    gate = (-3.0, 3.0)

    def wall_run(a, b, horizontal, fixed):
        lo, hi = min(a, b), max(a, b)
        segs = [(lo, hi)]
        if horizontal and fixed < 0:
            segs = [(lo, gate[0]), (gate[1], hi)]
        for s0, s1 in segs:
            if s1 - s0 < 0.3:
                continue
            if horizontal:
                box(w, s0, fixed - 0.12, z0, s1, fixed + 0.12, z0 + 0.9, 'compound_wall')
                box(w, s0, fixed - 0.16, z0 + 0.9, s1, fixed + 0.16, z0 + 0.98, 'facade_accent')
                box(w, s0, fixed - 0.02, z0 + 1.7, s1, fixed + 0.02, z0 + 1.74, 'railing_steel')
                box(w, s0, fixed - 0.015, z0 + 1.3, s1, fixed + 0.015, z0 + 1.33, 'railing_steel')
                n = int((s1 - s0) / 3.0) + 1
                for i in range(n + 1):
                    q = s0 + (s1 - s0) * i / n
                    box(w, q - 0.25, fixed - 0.25, z0, q + 0.25, fixed + 0.25, z0 + 1.9, 'pilaster')
                    box(w, q - 0.3, fixed - 0.3, z0 + 1.9, q + 0.3, fixed + 0.3, z0 + 2.0, 'facade_accent')
                for k in range(int((s1 - s0) / 0.14)):
                    q = s0 + 0.1 + k * 0.14
                    box(w, q - 0.012, fixed - 0.012, z0 + 0.98, q + 0.012, fixed + 0.012, z0 + 1.7, 'railing_steel')
            else:
                box(w, fixed - 0.12, s0, z0, fixed + 0.12, s1, z0 + 0.9, 'compound_wall')
                box(w, fixed - 0.16, s0, z0 + 0.9, fixed + 0.16, s1, z0 + 0.98, 'facade_accent')
                box(w, fixed - 0.02, s0, z0 + 1.7, fixed + 0.02, s1, z0 + 1.74, 'railing_steel')
                n = int((s1 - s0) / 3.0) + 1
                for i in range(n + 1):
                    q = s0 + (s1 - s0) * i / n
                    box(w, fixed - 0.25, q - 0.25, z0, fixed + 0.25, q + 0.25, z0 + 1.9, 'pilaster')
                    box(w, fixed - 0.3, q - 0.3, z0 + 1.9, fixed + 0.3, q + 0.3, z0 + 2.0, 'facade_accent')
                for k in range(int((s1 - s0) / 0.14)):
                    q = s0 + 0.1 + k * 0.14
                    box(w, fixed - 0.012, q - 0.012, z0 + 0.98, fixed + 0.012, q + 0.012, z0 + 1.7, 'railing_steel')

    wall_run(-px, px, True, -py)
    wall_run(-px, px, True, py)
    wall_run(-py, py, False, -px)
    wall_run(-py, py, False, px)
    # gate: sliding steel gate (half open)
    box(w, gate[0], -py - 0.05, z0 + 0.1, gate[0] + 3.2, -py + 0.05, z0 + 1.8, 'black_metal')
    link(w.done())

    # background city massing (soft, beyond the trees)
    c = lib.Item('city')
    for i in range(26):
        a = random.uniform(0, 2 * math.pi)
        d = random.uniform(140, 240)
        cx, cy2 = math.cos(a) * d, math.sin(a) * d
        if cy2 < road_y0 - 4 and abs(cx) < 60:
            continue  # keep the view down the main road open
        bw, bd, bh = random.uniform(14, 30), random.uniform(12, 22), random.choice([12, 15, 18, 21, 24, 30, 36])
        box(c, cx - bw / 2, cy2 - bd / 2, z0, cx + bw / 2, cy2 + bd / 2, z0 + bh, 'city_block')
        for k in range(1, int(bh / 3)):
            zz = z0 + k * 3
            box(c, cx - bw / 2 - 0.05, cy2 - bd / 2 - 0.05, zz - 1.6, cx + bw / 2 + 0.05, cy2 + bd / 2 + 0.05, zz - 0.4, 'city_glass')
    link(c.done())

    assets = {}
    if trees:
        # jacaranda_tree / tree_small_02 are 100–200 MB scans: too heavy for an 8 GB machine, so use the lighter ones
        for n in TREES:
            assets[n] = import_asset(n)
    if lamps:
        assets['street_lamp_01'] = import_asset('street_lamp_01')

    def fit(name, height):
        a = assets.get(name)
        return (height / a['height']) if a and a.get('height') else 1.0

    # street lamps along the footpaths, with a warm point light each
    if lamps and assets.get('street_lamp_01'):
        lamp = assets['street_lamp_01']
        k = fit('street_lamp_01', 4.2)
        for x in range(int(-px - 40), int(road_x0), 16):
            instance(lamp, x, road_y1 + 0.6, z0 + 0.12, k, rot=0, parent_col=col)
            pl = bpy.data.objects.new('lamp_light', bpy.data.lights.new('lamp_light', 'POINT'))
            pl.data.energy = 180
            pl.data.color = (1.0, 0.75, 0.45)
            pl.data.shadow_soft_size = 0.25
            pl.location = (x, road_y1 + 0.6, z0 + 4.0)
            col.objects.link(pl)
        for y in range(int(road_y1 + 10), int(py + 50), 16):
            instance(lamp, road_x0 - 0.6, y, z0 + 0.12, k, rot=math.pi / 2, parent_col=col)

    if trees:
        big = [n for n in ('jacaranda_tree', 'island_tree_02', 'tree_small_02') if assets.get(n)] or ['quiver_tree_02']
        heights = {'jacaranda_tree': 8.5, 'island_tree_02': 7.5, 'tree_small_02': 7.0, 'quiver_tree_02': 4.2, 'shrub_04': 1.2}
        # avenue trees on the footpaths, between the lamps
        for x in range(int(-px - 36), int(road_x0) - 4, 16):
            n = random.choice(big)
            instance(assets[n], x + 8 + random.uniform(-1, 1), road_y1 + 1.4, z0 + 0.12, fit(n, heights[n] * random.uniform(0.85, 1.15)), parent_col=col)
        for y in range(int(road_y1 + 18), int(py + 50), 16):
            n = random.choice(big)
            instance(assets[n], road_x0 - 1.4, y, z0 + 0.12, fit(n, heights[n] * random.uniform(0.85, 1.15)), parent_col=col)
        # palms either side of the gate, garden trees inside the north / west walls
        if assets.get('quiver_tree_02'):
            for gx in (-4.6, 4.6):
                instance(assets['quiver_tree_02'], gx, -py + 1.4, z0, fit('quiver_tree_02', heights['quiver_tree_02']), parent_col=col)
        for i in range(10):
            n = random.choice(big)
            x = random.uniform(-px + 2, px - 2)
            instance(assets[n], x, py - 2.2, z0, fit(n, heights[n] * random.uniform(0.8, 1.1)), parent_col=col)
        # hedge of shrubs inside the compound wall (south + east)
        if assets.get('shrub_04'):
            sh = assets['shrub_04']
            for x in np.arange(-px + 0.8, px - 0.8, 0.9):
                if gate[0] - 1.5 < x < gate[1] + 1.5:
                    continue
                instance(sh, x, -py + 0.7, z0, fit('shrub_04', random.uniform(0.9, 1.4)), parent_col=col)
            for y in np.arange(-py + 0.8, py - 0.8, 0.9):
                instance(sh, px - 0.7, y, z0, fit('shrub_04', random.uniform(0.9, 1.4)), parent_col=col)
        # outer woodland ring for depth
        for i in range(70):
            a = random.uniform(0, 2 * math.pi)
            d = random.uniform(55, 120)
            x, y = math.cos(a) * d, math.sin(a) * d
            if road_y0 - 2 < y < road_y1 + 4 or road_x0 - 4 < x < road_x1 + 2:
                continue
            n = random.choice(big)
            instance(assets[n], x, y, z0, fit(n, heights[n] * random.uniform(0.9, 1.4)), parent_col=col)
    return col, {'plot': (px, py), 'road_south': (road_y0, road_y1), 'road_east': (road_x0, road_x1)}
