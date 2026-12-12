"""
Shared Blender helpers: PBR materials (Poly Haven CC0 textures in ./textures, tinted with a glTF-compatible
Multiply node) and a procedural furniture library modelled entirely in code with bevelled edges.

Convention for every furniture item: origin at the floor centre of its footprint, width along X,
depth along Y with the BACK at +Y (→ -Z in glTF / three.js), nominal sizes = client/src/utils/furnish.js ITEMS.
Each item is ONE mesh object with several material slots, so linked duplicates share data in the GLB.
"""
import math
import os

import bmesh
import bpy

HERE = os.path.dirname(os.path.abspath(__file__))
TEX = os.path.join(HERE, 'textures')
_images = {}
MAT = {}


def srgb(h):
    h = h.lstrip('#')
    c = [int(h[i:i + 2], 16) / 255 for i in (0, 2, 4)]
    return tuple(x / 12.92 if x <= 0.04045 else ((x + 0.055) / 1.055) ** 2.4 for x in c)


def _img(name):
    if name not in _images:
        _images[name] = bpy.data.images.load(os.path.join(TEX, name))
    return _images[name]


def material(name, color='#ffffff', rough=0.6, metal=0.0, tex=None, tile=1.0, alpha=1.0, emit=None, emit_strength=1.0,
             blend=False, extras=None):
    """Principled material. tex: image in ./textures, tinted by `color` (Multiply → glTF baseColorFactor)."""
    if name in MAT:
        return MAT[name]
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    nt = m.node_tree
    b = nt.nodes.get('Principled BSDF')
    b.inputs['Roughness'].default_value = rough
    b.inputs['Metallic'].default_value = metal
    col = (*srgb(color), 1)
    if tex:
        t = nt.nodes.new('ShaderNodeTexImage')
        t.image = _img(tex)
        if color.lower() in ('#ffffff', '#fff'):
            nt.links.new(t.outputs['Color'], b.inputs['Base Color'])
        else:
            mix = nt.nodes.new('ShaderNodeMix')
            mix.data_type = 'RGBA'
            mix.blend_type = 'MULTIPLY'
            mix.inputs['Factor'].default_value = 1.0
            nt.links.new(t.outputs['Color'], mix.inputs[6])
            mix.inputs[7].default_value = col
            nt.links.new(mix.outputs[2], b.inputs['Base Color'])
    else:
        b.inputs['Base Color'].default_value = col
    if alpha < 1:
        b.inputs['Alpha'].default_value = alpha
        blend = True
    if blend:
        for attr, val in (('blend_method', 'BLEND'), ('surface_render_method', 'BLENDED')):
            if hasattr(m, attr):
                try:
                    setattr(m, attr, val)
                except Exception:
                    pass
    if emit:
        b.inputs['Emission Color'].default_value = (*srgb(emit), 1)
        b.inputs['Emission Strength'].default_value = emit_strength
    m['tile'] = tile
    for k, v in (extras or {}).items():
        m[k] = v
    m.diffuse_color = col
    MAT[name] = m
    return m


def make_materials():
    M = material
    # furniture
    M('walnut', '#e0b48a', tex='american_walnut_veneer.jpg', rough=0.45, tile=1.2)
    M('oak', '#e8c9a0', tex='american_walnut_veneer.jpg', rough=0.5, tile=1.2)
    M('fabric_grey', '#8d8f94', tex='fabric_weave.jpg', rough=0.95, tile=0.35)
    M('fabric_beige', '#cdbca3', tex='fabric_weave.jpg', rough=0.95, tile=0.35)
    M('fabric_teal', '#3f6f78', tex='fabric_weave.jpg', rough=0.95, tile=0.35)
    M('fabric_navy', '#2c3a57', tex='fabric_weave.jpg', rough=0.95, tile=0.35)
    M('mustard', '#c9962e', tex='fabric_weave.jpg', rough=0.9, tile=0.3)
    M('linen', '#f4f1ea', tex='fabric_weave.jpg', rough=0.9, tile=0.3)
    M('leather', tex='brown_leather.jpg', rough=0.55, tile=0.6)
    M('rug', '#d8c7ad', tex='fabric_weave.jpg', rough=1.0, tile=0.25)
    M('ceramic', '#f7f7f5', rough=0.12)
    M('steel', '#c9ccd1', rough=0.25, metal=1.0)
    M('black_metal', '#1d1f22', rough=0.4, metal=0.8)
    M('black_glass', '#0b0d10', rough=0.05, metal=0.2)
    M('tv_screen', '#0d1a2a', rough=0.08, emit='#24476e', emit_strength=0.35)
    M('lampshade', '#f6e7c8', rough=0.9, emit='#ffd9a0', emit_strength=1.2)
    M('glass', '#cfe6ee', rough=0.03, alpha=0.22)
    M('mirror', '#e9eef2', rough=0.02, metal=1.0)
    M('foliage', '#3f7a35', rough=0.7)
    M('foliage_dark', '#2b5a2a', rough=0.7)
    M('terracotta', '#b5643c', rough=0.8)
    M('pot_white', '#eeeae2', rough=0.5)
    M('cabinet', '#f2efe9', rough=0.25)
    M('cabinet_dark', '#3b3f45', rough=0.35)
    M('granite', '#4a4a4a', tex='granite_tile_03.jpg', rough=0.2, tile=0.8)
    M('books', '#8a4b3a', rough=0.8)
    # floors (swatches; client reads material.userData.tile for world-space UVs)
    M('finish_wood', tex='laminate_floor_02.jpg', rough=0.45, tile=2.0)
    M('finish_marble', tex='vitrified_tile.jpg', rough=0.12, tile=1.2)
    M('finish_tile', tex='antiskid_tile.jpg', rough=0.5, tile=1.2)
    M('finish_outdoor', tex='floor_tiles_08.jpg', rough=0.7, tile=1.2)
    # building
    M('wall_paint', '#f3eee6', tex='plaster_neutral.jpg', rough=0.9, tile=2.0)
    M('facade_paint', '#efe2c8', tex='plaster_neutral.jpg', rough=0.8, tile=2.5)      # ivory (brochure)
    M('facade_accent', '#f6eedf', rough=0.6)                                          # cream fascia / cornice
    M('facade_band', '#8a6446', rough=0.7)
    M('soffit_wood', tex='american_walnut_veneer.jpg', rough=0.55, tile=1.5)
    M('slab', '#d6d0c4', rough=0.9)
    M('window_frame', '#4b3324', tex='american_walnut_veneer.jpg', rough=0.5, tile=1.0)  # dark wood frames
    M('window_glass', '#9cc3d8', rough=0.02, metal=0.1, alpha=0.35)
    M('railing_glass', '#bfe0ea', rough=0.03, alpha=0.28)
    M('railing_steel', '#9a9ea4', rough=0.3, metal=0.9)                                # brushed steel bars
    M('roof', '#bdb4a5', rough=0.95)
    M('plinth', '#77736c', rough=0.9)
    M('pilaster', '#dcc49d', tex='plaster_neutral.jpg', rough=0.75, tile=2.5)          # beige fins (brochure)
    M('downlight', '#fff3d6', rough=0.4, emit='#ffd9a3', emit_strength=12)
    return MAT


# ------------------------------------------------------------------ item builder
class Item:
    def __init__(self, name):
        self.name = name
        self.bm = bmesh.new()
        self.mats = []

    def _mi(self, mat):
        m = MAT[mat]
        if m not in self.mats:
            self.mats.append(m)
        return self.mats.index(m)

    def _tag(self, before, mat):
        idx = self._mi(mat)
        for f in self.bm.faces:
            if f not in before:
                f.material_index = idx

    def box(self, x0, y0, z0, x1, y1, z1, mat, bevel=0.0, seg=2):
        before = set(self.bm.faces)
        r = bmesh.ops.create_cube(self.bm, size=1.0)
        vs = r['verts']
        for v in vs:
            v.co.x = (x0 + x1) / 2 + v.co.x * (x1 - x0)
            v.co.y = (y0 + y1) / 2 + v.co.y * (y1 - y0)
            v.co.z = (z0 + z1) / 2 + v.co.z * (z1 - z0)
        if bevel > 0:
            edges = list({e for v in vs for e in v.link_edges})
            bmesh.ops.bevel(self.bm, geom=edges, offset=min(bevel, 0.45 * min(x1 - x0, y1 - y0, z1 - z0)),
                            segments=seg, profile=0.5, affect='EDGES', clamp_overlap=True)
        self._tag(before, mat)

    def cyl(self, x, y, z0, z1, r, mat, r2=None, seg=20):
        before = set(self.bm.faces)
        res = bmesh.ops.create_cone(self.bm, cap_ends=True, cap_tris=False, segments=seg, radius1=r,
                                    radius2=r if r2 is None else r2, depth=z1 - z0)
        for v in res['verts']:
            v.co.x += x
            v.co.y += y
            v.co.z += (z0 + z1) / 2
        self._tag(before, mat)

    def cyl_y(self, x, y0, y1, z, r, mat, seg=24):
        """Cylinder lying along Y (e.g. a washing-machine door)."""
        before = set(self.bm.faces)
        res = bmesh.ops.create_cone(self.bm, cap_ends=True, cap_tris=False, segments=seg, radius1=r, radius2=r, depth=y1 - y0)
        for v in res['verts']:
            vx, vy, vz = v.co.x, v.co.y, v.co.z
            v.co.x, v.co.y, v.co.z = x + vx, (y0 + y1) / 2 + vz, z + vy
        self._tag(before, mat)

    def sphere(self, x, y, z, r, mat, sx=1, sy=1, sz=1, sub=2):
        before = set(self.bm.faces)
        res = bmesh.ops.create_icosphere(self.bm, subdivisions=sub, radius=r)
        for v in res['verts']:
            v.co.x = x + v.co.x * sx
            v.co.y = y + v.co.y * sy
            v.co.z = z + v.co.z * sz
        self._tag(before, mat)

    def done(self, collection=None):
        bm = self.bm
        uv = bm.loops.layers.uv.new('UVMap')
        for f in bm.faces:
            tile = float(self.mats[f.material_index].get('tile', 1.0)) if self.mats else 1.0
            n = f.normal
            ax = max(range(3), key=lambda i: abs(n[i]))
            for loop in f.loops:
                c = loop.vert.co
                u, v = ((c.y, c.z), (c.x, c.z), (c.x, c.y))[ax]
                loop[uv].uv = (u / tile, v / tile)
        me = bpy.data.meshes.new(self.name)
        bm.normal_update()
        bm.to_mesh(me)
        bm.free()
        for m in self.mats:
            me.materials.append(m)
        for p in me.polygons:
            p.use_smooth = False
        ob = bpy.data.objects.new(self.name, me)
        (collection or bpy.context.scene.collection).objects.link(ob)
        return ob


# ------------------------------------------------------------------ furniture
def chair(it, x, y, facing, seat='fabric_beige', frame='walnut'):
    """Dining chair at (x, y) facing direction 'n'|'s'|'e'|'w' (the way a seated person looks)."""
    w = 0.44
    it.box(x - w / 2, y - w / 2, 0.44, x + w / 2, y + w / 2, 0.5, seat, bevel=0.025)
    for dx in (-1, 1):
        for dy in (-1, 1):
            it.box(x + dx * (w / 2 - 0.03) - 0.018, y + dy * (w / 2 - 0.03) - 0.018, 0, x + dx * (w / 2 - 0.03) + 0.018,
                   y + dy * (w / 2 - 0.03) + 0.018, 0.44, frame)
    back = {'n': (0, -1), 's': (0, 1), 'e': (-1, 0), 'w': (1, 0)}[facing]
    bx, by = x + back[0] * (w / 2 - 0.02), y + back[1] * (w / 2 - 0.02)
    if back[0] == 0:
        it.box(x - w / 2, by - 0.025, 0.5, x + w / 2, by + 0.025, 0.92, frame, bevel=0.015)
    else:
        it.box(bx - 0.025, y - w / 2, 0.5, bx + 0.025, y + w / 2, 0.92, frame, bevel=0.015)


def build_items(col):
    I = {}

    it = Item('bed')
    it.box(-0.9, -1.05, 0.08, 0.9, 1.0, 0.32, 'walnut', bevel=0.02)
    for sx in (-1, 1):
        for sy in (-1, 1):
            it.box(sx * 0.84 - 0.03, sy * 0.98 - 0.03, 0, sx * 0.84 + 0.03, sy * 0.98 + 0.03, 0.08, 'black_metal')
    it.box(-0.86, -1.0, 0.32, 0.86, 0.97, 0.54, 'linen', bevel=0.06, seg=3)
    it.box(-0.89, -1.04, 0.42, 0.89, 0.42, 0.575, 'fabric_teal', bevel=0.05, seg=3)
    it.box(-0.895, -1.045, 0.47, 0.895, -0.62, 0.585, 'mustard', bevel=0.04, seg=3)
    for x in (-0.44, 0.44):
        it.box(x - 0.36, 0.5, 0.54, x + 0.36, 0.92, 0.7, 'linen', bevel=0.07, seg=3)
    it.box(-0.25, 0.32, 0.56, 0.25, 0.5, 0.78, 'mustard', bevel=0.07, seg=3)
    it.box(-0.96, 0.98, 0.0, 0.96, 1.08, 1.18, 'fabric_grey', bevel=0.04, seg=3)
    I['bed'] = it.done(col)

    it = Item('nightstand')
    it.box(-0.225, -0.2, 0.06, 0.225, 0.2, 0.52, 'walnut', bevel=0.012)
    it.box(-0.2, -0.205, 0.3, 0.2, -0.2, 0.31, 'black_metal')
    it.box(-0.04, -0.215, 0.38, 0.04, -0.2, 0.395, 'steel')
    it.cyl(0.0, 0.03, 0.52, 0.82, 0.03, 'steel')
    it.cyl(0.0, 0.03, 0.74, 0.96, 0.15, 'lampshade', r2=0.11)
    I['nightstand'] = it.done(col)

    it = Item('wardrobe')
    it.box(-0.9, -0.3, 0.0, 0.9, 0.3, 2.15, 'oak', bevel=0.01)
    for x in (-0.45, 0.0, 0.45):
        it.box(x - 0.004, -0.305, 0.05, x + 0.004, -0.29, 2.1, 'black_metal')
    for x in (-0.49, -0.41, 0.41, 0.49, -0.04, 0.04):
        it.box(x - 0.008, -0.33, 0.85, x + 0.008, -0.3, 1.35, 'steel')
    it.box(-0.9, -0.305, 0.0, 0.9, -0.29, 0.08, 'cabinet_dark')
    I['wardrobe'] = it.done(col)

    it = Item('tv_unit')
    it.box(-0.9, -0.21, 0.1, 0.9, 0.21, 0.5, 'cabinet', bevel=0.01)
    it.box(-0.9, -0.21, 0.5, 0.9, 0.21, 0.53, 'walnut', bevel=0.008)
    for x in (-0.3, 0.3):
        it.box(x - 0.004, -0.215, 0.12, x + 0.004, -0.2, 0.48, 'black_metal')
    for sx in (-0.85, 0.85):
        it.box(sx - 0.02, -0.17, 0, sx + 0.02, 0.17, 0.1, 'black_metal')
    it.box(-0.72, 0.12, 0.88, 0.72, 0.17, 1.7, 'black_glass', bevel=0.008)
    it.box(-0.69, 0.115, 0.91, 0.69, 0.121, 1.67, 'tv_screen')
    it.box(-0.45, -0.05, 0.53, 0.45, 0.06, 0.6, 'black_metal', bevel=0.02)
    it.sphere(-0.7, 0.0, 0.62, 0.09, 'pot_white', sz=1.2)
    it.sphere(-0.7, 0.0, 0.78, 0.11, 'foliage')
    it.box(0.55, -0.1, 0.53, 0.75, 0.12, 0.6, 'books')
    I['tv_unit'] = it.done(col)

    def sofa_body(it, w, mat='fabric_grey', seats=3):
        hw = w / 2
        it.box(-hw, -0.46, 0.12, hw, 0.46, 0.42, mat, bevel=0.04)
        it.box(-hw, 0.2, 0.12, hw, 0.46, 0.86, mat, bevel=0.05, seg=3)
        for s in (-1, 1):
            it.box(s * hw - (0.17 if s > 0 else 0), -0.46, 0.12, s * hw + (0.17 if s < 0 else 0), 0.46, 0.64, mat, bevel=0.05, seg=3)
        inner = w - 0.34
        cw = inner / seats
        for i in range(seats):
            x0 = -hw + 0.17 + i * cw
            it.box(x0 + 0.01, -0.44, 0.42, x0 + cw - 0.01, 0.2, 0.56, mat, bevel=0.06, seg=3)
            it.box(x0 + 0.02, 0.04, 0.5, x0 + cw - 0.02, 0.22, 0.84, mat, bevel=0.07, seg=3)
        for sx in (-hw + 0.08, hw - 0.08):
            for sy in (-0.38, 0.38):
                it.cyl(sx, sy, 0, 0.12, 0.025, 'walnut')

    it = Item('sofa')
    sofa_body(it, 2.2)
    it.box(-0.85, 0.0, 0.56, -0.45, 0.16, 0.92, 'mustard', bevel=0.07, seg=3)
    it.box(0.45, 0.0, 0.56, 0.85, 0.16, 0.92, 'fabric_teal', bevel=0.07, seg=3)
    I['sofa'] = it.done(col)

    it = Item('armchair')
    sofa_body(it, 0.85, 'fabric_beige', seats=1)
    I['armchair'] = it.done(col)

    it = Item('coffee_table')
    it.box(-0.55, -0.3, 0.36, 0.55, 0.3, 0.41, 'walnut', bevel=0.015)
    it.box(-0.5, -0.25, 0.12, 0.5, 0.25, 0.14, 'black_metal')
    for sx in (-0.5, 0.5):
        for sy in (-0.25, 0.25):
            it.box(sx - 0.015, sy - 0.015, 0, sx + 0.015, sy + 0.015, 0.36, 'black_metal')
    it.box(-0.2, -0.1, 0.41, 0.1, 0.1, 0.45, 'books')
    it.sphere(0.3, 0.0, 0.5, 0.07, 'ceramic', sz=1.4)
    I['coffee_table'] = it.done(col)

    it = Item('rug')
    it.box(-1.2, -0.85, 0, 1.2, 0.85, 0.012, 'rug', bevel=0.004, seg=1)
    it.box(-1.05, -0.7, 0.012, 1.05, 0.7, 0.014, 'fabric_beige')
    I['rug'] = it.done(col)

    def dining(name, six):
        it = Item(name)
        tw, td = (1.8, 0.9) if six else (1.2, 0.8)
        it.box(-tw / 2, -td / 2, 0.72, tw / 2, td / 2, 0.76, 'walnut', bevel=0.012)
        for sx in (-tw / 2 + 0.07, tw / 2 - 0.07):
            for sy in (-td / 2 + 0.07, td / 2 - 0.07):
                it.box(sx - 0.03, sy - 0.03, 0, sx + 0.03, sy + 0.03, 0.72, 'walnut')
        xs = (-0.6, 0.0, 0.6) if six else (-0.3, 0.3)
        for x in xs:
            chair(it, x, -td / 2 - 0.2, 'n')
            chair(it, x, td / 2 + 0.2, 's')
        it.cyl(0, 0, 0.76, 0.95, 0.06, 'ceramic', r2=0.04)
        it.sphere(0, 0, 1.0, 0.09, 'foliage')
        return it.done(col)

    I['dining6'] = dining('dining6', True)
    I['dining4'] = dining('dining4', False)

    it = Item('counter')
    it.box(-0.5, -0.27, 0, 0.5, 0.27, 0.1, 'cabinet_dark')
    it.box(-0.5, -0.3, 0.1, 0.5, 0.29, 0.87, 'cabinet', bevel=0.006)
    it.box(-0.5, -0.31, 0.87, 0.5, 0.3, 0.9, 'granite', bevel=0.006)
    for x in (-0.25, 0.25):
        it.box(x - 0.1, -0.315, 0.75, x + 0.1, -0.3, 0.765, 'steel')
    it.box(-0.5, 0.29, 0.9, 0.5, 0.3, 1.45, 'ceramic')
    I['counter'] = it.done(col)

    it = Item('upper_cabinet')
    it.box(-0.5, -0.175, 1.5, 0.5, 0.175, 2.2, 'cabinet', bevel=0.006)
    it.box(-0.004, -0.18, 1.52, 0.004, -0.17, 2.18, 'black_metal')
    I['upper_cabinet'] = it.done(col)

    it = Item('fridge')
    it.box(-0.35, -0.35, 0, 0.35, 0.35, 1.85, 'steel', bevel=0.02)
    it.box(-0.34, -0.355, 1.2, 0.34, -0.345, 1.21, 'black_metal')
    it.box(0.25, -0.39, 0.6, 0.27, -0.35, 1.1, 'black_metal')
    it.box(0.25, -0.39, 1.3, 0.27, -0.35, 1.6, 'black_metal')
    I['fridge'] = it.done(col)

    it = Item('hob')
    it.box(-0.3, -0.25, 0.9, 0.3, 0.25, 0.912, 'black_glass')
    for x, y, r in ((-0.15, -0.1, 0.08), (0.15, -0.1, 0.07), (-0.15, 0.12, 0.06), (0.15, 0.12, 0.08)):
        it.cyl(x, y, 0.912, 0.93, r, 'black_metal')
    I['hob'] = it.done(col)

    it = Item('sink')
    it.box(-0.35, -0.24, 0.9, 0.35, 0.24, 0.906, 'steel')
    it.box(-0.3, -0.19, 0.75, 0.3, 0.19, 0.905, 'black_metal')
    it.cyl(0, 0.2, 0.906, 1.2, 0.015, 'steel')
    it.box(-0.015, 0.05, 1.18, 0.015, 0.21, 1.2, 'steel')
    I['sink'] = it.done(col)

    it = Item('wc')
    it.box(-0.18, -0.33, 0.0, 0.18, 0.12, 0.4, 'ceramic', bevel=0.09, seg=3)
    it.box(-0.19, -0.34, 0.4, 0.19, 0.12, 0.43, 'ceramic', bevel=0.02)
    it.box(-0.2, 0.15, 0.3, 0.2, 0.32, 0.78, 'ceramic', bevel=0.03)
    it.box(-0.05, 0.2, 0.78, 0.05, 0.27, 0.8, 'steel')
    I['wc'] = it.done(col)

    it = Item('basin')
    it.box(-0.3, -0.21, 0.12, 0.3, 0.21, 0.78, 'walnut', bevel=0.008)
    it.box(-0.29, -0.22, 0.78, 0.29, 0.2, 0.86, 'ceramic', bevel=0.03)
    it.cyl(0, 0.14, 0.86, 1.0, 0.014, 'steel')
    it.box(-0.012, 0.03, 0.98, 0.012, 0.15, 1.0, 'steel')
    it.box(-0.28, 0.2, 1.1, 0.28, 0.225, 1.8, 'mirror', bevel=0.005, seg=1)
    I['basin'] = it.done(col)

    it = Item('shower')
    it.box(-0.45, -0.45, 0, 0.45, 0.45, 0.05, 'ceramic', bevel=0.01)
    it.box(-0.45, -0.46, 0.05, 0.45, -0.44, 2.0, 'glass')
    it.box(-0.46, -0.45, 0.05, -0.44, 0.45, 2.0, 'glass')
    it.box(-0.45, -0.47, 1.98, 0.45, -0.44, 2.0, 'steel')
    it.cyl(0.2, 0.4, 1.0, 2.05, 0.012, 'steel')
    it.box(0.19, 0.2, 2.03, 0.21, 0.42, 2.05, 'steel')
    it.cyl(0.2, 0.2, 1.98, 2.02, 0.11, 'steel')
    I['shower'] = it.done(col)

    def plant(name, r, h):
        it = Item(name)
        it.cyl(0, 0, 0, h * 0.42, r * 0.7, 'pot_white' if name == 'plant_big' else 'terracotta', r2=r * 0.85)
        it.cyl(0, 0, h * 0.4, h * 0.75, 0.02, 'walnut')
        import random
        rnd = random.Random(7 if name == 'plant_big' else 3)
        for i in range(7 if name == 'plant_big' else 4):
            a = i * 2.39
            rr = r * (0.2 + 0.6 * rnd.random())
            it.sphere(math.cos(a) * rr, math.sin(a) * rr, h * (0.62 + 0.38 * rnd.random()), r * (0.55 + 0.3 * rnd.random()),
                      'foliage' if i % 2 else 'foliage_dark', sz=1.25, sub=1)
        return it.done(col)

    I['plant_big'] = plant('plant_big', 0.3, 1.5)
    I['plant_small'] = plant('plant_small', 0.2, 0.8)

    it = Item('bistro')
    it.cyl(0, 0, 0.0, 0.03, 0.2, 'black_metal')
    it.cyl(0, 0, 0.03, 0.7, 0.025, 'black_metal')
    it.cyl(0, 0, 0.7, 0.73, 0.3, 'walnut')
    chair(it, -0.45, 0.0, 'e', seat='fabric_teal', frame='black_metal')
    chair(it, 0.45, 0.0, 'w', seat='fabric_teal', frame='black_metal')
    I['bistro'] = it.done(col)

    it = Item('lounger')
    it.box(-0.35, -0.95, 0.1, 0.35, 0.95, 0.22, 'walnut', bevel=0.015)
    it.box(-0.32, -0.92, 0.22, 0.32, 0.4, 0.32, 'linen', bevel=0.05, seg=3)
    for sx in (-0.3, 0.3):
        for sy in (-0.85, 0.85):
            it.box(sx - 0.025, sy - 0.025, 0, sx + 0.025, sy + 0.025, 0.1, 'walnut')
    # raised back (towards +Y): a tilted cushion approximated by stepped boxes
    for i in range(5):
        y0 = 0.4 + i * 0.1
        it.box(-0.32, y0, 0.22, 0.32, y0 + 0.11, 0.36 + i * 0.1, 'linen', bevel=0.03)
    I['lounger'] = it.done(col)

    it = Item('shop_counter')
    it.box(-1.0, -0.3, 0, 1.0, 0.3, 0.95, 'walnut', bevel=0.01)
    it.box(-1.0, -0.31, 0.95, 1.0, 0.31, 1.0, 'granite')
    it.box(-0.9, -0.32, 0.3, 0.9, -0.3, 0.85, 'glass')
    it.box(0.5, -0.1, 1.0, 0.8, 0.15, 1.25, 'black_glass')
    I['shop_counter'] = it.done(col)

    it = Item('shelf')
    for sx in (-0.48, 0.48):
        it.box(sx - 0.02, -0.2, 0, sx + 0.02, 0.2, 2.0, 'black_metal')
    import random
    rnd = random.Random(11)
    for z in (0.1, 0.55, 1.0, 1.45, 1.9):
        it.box(-0.48, -0.2, z, 0.48, 0.2, z + 0.03, 'oak')
        if z < 1.8:
            x = -0.44
            while x < 0.4:
                w = 0.1 + 0.15 * rnd.random()
                it.box(x, -0.15, z + 0.03, x + w - 0.02, 0.15, z + 0.03 + 0.15 + 0.2 * rnd.random(),
                       ('books', 'fabric_teal', 'mustard', 'cabinet', 'fabric_navy')[int(rnd.random() * 5)])
                x += w
    I['shelf'] = it.done(col)

    it = Item('washer')
    it.box(-0.3, -0.3, 0, 0.3, 0.3, 0.85, 'cabinet', bevel=0.02)
    it.cyl_y(0, -0.32, -0.29, 0.45, 0.2, 'black_glass')
    it.cyl_y(0, -0.33, -0.31, 0.45, 0.16, 'glass')
    I['washer'] = it.done(col)

    it = Item('console')
    it.box(-0.6, -0.175, 0.75, 0.6, 0.175, 0.79, 'walnut', bevel=0.01)
    for sx in (-0.55, 0.55):
        it.box(sx - 0.015, -0.15, 0, sx + 0.015, 0.15, 0.75, 'black_metal')
    it.cyl(-0.3, 0, 0.79, 1.1, 0.07, 'pot_white', r2=0.04)
    it.sphere(-0.3, 0, 1.18, 0.12, 'foliage')
    it.box(0.15, -0.08, 0.79, 0.45, 0.1, 0.85, 'books')
    I['console'] = it.done(col)

    it = Item('desk')
    it.box(-0.6, -0.3, 0.72, 0.6, 0.3, 0.75, 'walnut', bevel=0.01)
    for sx in (-0.56, 0.56):
        it.box(sx - 0.02, -0.26, 0, sx + 0.02, 0.26, 0.72, 'black_metal')
    chair(it, 0, -0.55, 'n')
    I['desk'] = it.done(col)
    return I


def build_swatches(col):
    """One small plane per finish / building material so the client can reuse the exact materials."""
    out = {}
    for name in ('finish_wood', 'finish_marble', 'finish_tile', 'finish_outdoor', 'wall_paint', 'facade_paint', 'soffit_wood',
                 'railing_glass', 'railing_steel', 'window_glass', 'window_frame', 'facade_accent', 'facade_band', 'roof'):
        it = Item(f'swatch_{name}')
        it.box(0, 0, 0, 0.5, 0.5, 0.01, name)
        out[name] = it.done(col)
    return out
