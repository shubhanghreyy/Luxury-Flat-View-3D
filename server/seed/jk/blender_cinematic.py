"""
JK Residency "residence experience" renders (Cycles), in the style of a premium real-estate microsite:

  hero.jpg                 golden-hour street view of the tower on its site (real trees, road, street lamps, sunset sky)
  floor-<plan>.webp        isometric cut-away of one floor, furnished and lit, on a transparent stage (alpha)
  flat-<tag>.webp          cut-away of a single residence (neighbours removed)
  room-<tag>-<n>.jpg       eye-level stills for the walk-in (living, kitchen, bedrooms, bath, balcony view)
  cinematic.json           manifest + hotspot polygons (normalised image coordinates) for storeys, flats and room labels

    Blender -b -P server/seed/jk/blender_cinematic.py -- <assets_dir> <out_dir> [--only hero,floors,flats,rooms]
            [--preview] [--samples N] [--tags f135-01,...]

--preview renders small EEVEE images (fast framing checks). Needs `node server/seed/blender/fetch_landscape.js`.
"""
import json
import math
import os
import runpy
import sys

import bmesh
import bpy
from bpy_extras.object_utils import world_to_camera_view
from mathutils import Vector

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, os.path.join(HERE, '..', 'blender'))
import landscape  # noqa: E402
import lib  # noqa: E402

argv = sys.argv[sys.argv.index('--') + 1:]
ASSETS, OUT = os.path.abspath(argv[0]), os.path.abspath(argv[1])
opt = lambda k, d=None: argv[argv.index(k) + 1] if k in argv else d
ONLY = set((opt('--only') or 'hero,floors,flats,rooms').split(','))
NO_RENDER = '--hotspots-only' in argv  # recompute the hero hotspots without rendering
PREVIEW = '--preview' in argv
SAMPLES = int(opt('--samples', '128'))
TAGS = set(opt('--tags').split(',')) if opt('--tags') else None
os.makedirs(OUT, exist_ok=True)

# ---------------------------------------------------------------- reuse the tower + interiors scene
os.environ['JK_NO_EXPORT'] = '1'
sys.argv = [sys.argv[0], '--', ASSETS]
B = runpy.run_path(os.path.join(HERE, 'blender_build.py'))
roots, place_items, P, F, G = B['roots'], B['place_items'], B['P'], B['F'], B['G']
X, Y, H, WH, S, LU, LV = B['X'], B['Y'], B['H'], B['WH'], B['S'], B['LU'], B['LV']
scene = bpy.context.scene
L_LEN, W_LEN = LU * S, LV * S

# furnished storeys we photograph (f24 shares f135's layouts, so floor 3 and 6 cover every layout)
SHOOT = {'f135': 3, 'f6': 6, 'ground': 0, 'f24': 2}
furniture = {lvl: place_items(plan, roots[lvl], prefix=f'R{lvl}_') for plan, lvl in SHOOT.items()}

NEEDS_SITE = bool(ONLY & {'hero', 'rooms'})  # cut-aways (floors / flats) sit on a dark stage: skip the heavy site
if NEEDS_SITE:
    site, info = landscape.build_site(L_LEN / 2, W_LEN / 2, lamps=True, trees=True)
else:
    site, info = bpy.data.collections.new('site_empty'), {}
world_ext, sun_dir, _ = landscape.sky_world(dark_stage=False, rotate_to_az=-118)  # also adds the sun lamp
world_stage, _, _ = landscape.sky_world(dark_stage=True, rotate_to_az=-118, make_sun=False, name='stage')

cam = bpy.data.objects.new('cam', bpy.data.cameras.new('cam'))
scene.collection.objects.link(cam)
scene.camera = cam


def setup_render(w, h, samples, transparent=False, exposure=0.0):
    scene.render.resolution_x, scene.render.resolution_y = (w // 3, h // 3) if PREVIEW else (w, h)
    scene.render.resolution_percentage = 100
    scene.render.film_transparent = transparent
    scene.view_settings.view_transform = 'AgX'
    try:
        scene.view_settings.look = 'AgX - Medium High Contrast'
    except Exception:
        pass
    scene.view_settings.exposure = exposure
    scene.render.engine = 'CYCLES'
    try:
        prefs = bpy.context.preferences.addons['cycles'].preferences
        prefs.compute_device_type = 'METAL'
        prefs.get_devices()
        for dv in prefs.devices:
            dv.use = True
        scene.cycles.device = 'GPU'
    except Exception as e:  # noqa: BLE001
        print('GPU not available:', e)
    scene.cycles.samples = 12 if PREVIEW else samples
    scene.cycles.use_denoising = True
    scene.cycles.max_bounces = 5
    scene.cycles.diffuse_bounces = 3
    scene.cycles.glossy_bounces = 2
    scene.cycles.use_adaptive_sampling = True
    scene.cycles.adaptive_threshold = 0.03
    scene.cycles.denoiser = 'OPENIMAGEDENOISE'
    scene.cycles.denoising_use_gpu = True
    scene.cycles.glossy_bounces = 3
    scene.cycles.transparent_max_bounces = 16
    scene.cycles.caustics_reflective = scene.cycles.caustics_refractive = False
    scene.cycles.blur_glossy = 1.0


def save(path, fmt='JPEG'):
    s = scene.render.image_settings
    s.file_format = fmt
    if fmt == 'JPEG':
        s.color_mode, s.quality = 'RGB', 86
    else:
        s.color_mode, s.quality = 'RGBA', 88
    scene.render.filepath = path
    bpy.ops.render.render(write_still=True)
    print('rendered', os.path.basename(path), flush=True)


def look_at(eye, target, lens=24, shift_y=0.0):
    cam.location = eye
    d = Vector(target) - Vector(eye)
    cam.rotation_euler = d.to_track_quat('-Z', 'Y').to_euler()
    cam.data.lens = lens
    cam.data.shift_y = shift_y
    cam.data.clip_start = 0.05
    cam.data.clip_end = 2000


def proj(p):
    v = world_to_camera_view(scene, cam, Vector(p))
    return [round(v.x, 4), round(1 - v.y, 4)]  # top-left origin


def hull(pts):
    pts = sorted(set(map(tuple, pts)))
    if len(pts) < 3:
        return [list(p) for p in pts]
    cross = lambda o, a, b: (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0])
    lo, hi = [], []
    for p in pts:
        while len(lo) >= 2 and cross(lo[-2], lo[-1], p) <= 0:
            lo.pop()
        lo.append(p)
    for p in reversed(pts):
        while len(hi) >= 2 and cross(hi[-2], hi[-1], p) <= 0:
            hi.pop()
        hi.append(p)
    return [list(p) for p in lo[:-1] + hi[:-1]]


def storey_points(lvl, band=False):
    """World-space sample of a storey's geometry; band=True keeps only its own wall band (no fascia / slab
    hanging below the floor line), so neighbouring storey hotspots don't overlap."""
    pts = []
    z0, z1 = lvl * H + 0.15, lvl * H + (8.0 if lvl == 7 else WH - 0.05)
    for o in roots[lvl].children_recursive:
        if o.type == 'MESH' and not o.name.startswith('R'):
            mw = o.matrix_world
            me = o.data
            step = max(1, len(me.vertices) // 4000)
            pts += [mw @ me.vertices[i].co for i in range(0, len(me.vertices), step)]
    if band:
        pts = [p for p in pts if z0 <= p.z <= z1]
    return pts


def show_storeys(levels, site_visible):
    for lvl, r in roots.items():
        vis = lvl in levels
        for o in [r, *r.children_recursive]:
            o.hide_render = not vis
    for lvl, objs in furniture.items():
        for o in objs:
            o.hide_render = lvl not in levels
    site.hide_render = not site_visible  # collection-level: also hides the tree / lamp instances
    for o in site.all_objects:
        o.hide_render = not site_visible


def fit_camera(points, direction, target, lens, margin=0.06):
    """Move the camera along `direction` (from target) until every point projects inside the frame."""
    lo, hi = 2.0, 400.0
    for _ in range(26):
        mid = (lo + hi) / 2
        look_at(Vector(target) + direction.normalized() * mid, target, lens)
        bpy.context.view_layer.update()
        ok = True
        for p in points:
            v = world_to_camera_view(scene, cam, p)
            if not (margin < v.x < 1 - margin and margin < v.y < 1 - margin and v.z > 0):
                ok = False
                break
        lo, hi = (lo, mid) if ok else (mid, hi)
    look_at(Vector(target) + direction.normalized() * hi, target, lens)


ROOM_LIGHTS = []


def room_lights(plan, lvl, keys=None, power=10.0, clear=True):
    """Warm ceiling panels per room (3000 K-ish), like a real interior photo shoot."""
    if clear:
        for o in ROOM_LIGHTS:
            bpy.data.objects.remove(o)
        ROOM_LIGHTS.clear()
    for f in F['plans'][plan]['finishes']:
        if f['kind'] in ('balcony', 'terrace') or (keys and f['flat'] not in keys):
            continue
        xs = [p[0] for p in f['poly']]
        ys = [-p[1] for p in f['poly']]
        w, d = max(xs) - min(xs), max(ys) - min(ys)
        if w * d < 1.5:
            continue
        li = bpy.data.lights.new('room', 'AREA')
        li.shape = 'RECTANGLE'
        li.size, li.size_y = max(0.4, w * 0.45), max(0.4, d * 0.45)
        li.energy = power * w * d
        li.color = (1.0, 0.8, 0.6)
        ob = bpy.data.objects.new('room_light', li)
        ob.location = ((min(xs) + max(xs)) / 2, (min(ys) + max(ys)) / 2, lvl * H + WH - 0.06)
        scene.collection.objects.link(ob)
        ROOM_LIGHTS.append(ob)


def stage_catcher(lvl):
    it = lib.Item('catcher')
    it.box(-L_LEN, -W_LEN * 2, lvl * H - 0.62, L_LEN, W_LEN * 2, lvl * H - 0.6, 'slab')
    ob = it.done()
    ob.is_shadow_catcher = True
    return ob


manifest_path = os.path.join(OUT, 'cinematic.json')
manifest = json.load(open(manifest_path)) if os.path.exists(manifest_path) else {}
manifest.setdefault('credit', 'Rendered in Blender (Cycles) from the GenX brochure plans · furniture and site are illustrative')

# ---------------------------------------------------------------- 1. hero
if 'hero' in ONLY:
    bpy.context.scene.world = world_ext
    show_storeys(set(roots), True)
    for o in ROOM_LIGHTS:
        o.hide_render = True
    setup_render(1920, 1080, max(SAMPLES, 40), exposure=0.15)
    road_y1 = info['road_south'][1]
    eye = (L_LEN * 0.74, info['road_south'][0] - 9, 4.2)
    look_at(eye, (-L_LEN * 0.12, 0, 4.2), lens=24, shift_y=0.13)  # level camera + shift: straight verticals
    # warm interior glow behind the windows (evening): light every room of every storey
    for lvl in range(1, 7):
        room_lights(B['LEVEL_PLAN'][lvl], lvl, power=9.0, clear=lvl == 1)
    bpy.context.view_layer.update()
    storeys = {}
    for lvl in range(0, 7):
        pts = storey_points(lvl, band=True) + (storey_points(7, band=True) if lvl == 6 else [])
        storeys[lvl] = hull([proj(p) for p in pts])
    if not NO_RENDER:
        save(os.path.join(OUT, 'hero.jpg'))
    manifest['hero'] = {'image': 'hero.jpg', 'size': [2560, 1440], 'storeys': storeys}
    json.dump(manifest, open(manifest_path, 'w'), indent=1)


# ---------------------------------------------------------------- 2. floor cut-aways
def flat_poly(plan, key):
    return [(X(u), Y(v)) for u, v in G['floors'][plan]['units'][key]]


def floor_view(lvl):
    pts = [p for p in storey_points(lvl)]
    centre = Vector((0, 0, lvl * H + 1.0))
    direction = Vector((0.55, -1.0, 1.25))
    fit_camera(pts, direction, centre, 45, margin=0.03)


if 'floors' in ONLY:
    bpy.context.scene.world = world_stage
    manifest.setdefault('floors', {})
    for plan, lvl in SHOOT.items():
        show_storeys({lvl}, False)
        room_lights(plan, lvl)
        catcher = stage_catcher(lvl)
        setup_render(1920, 1080, SAMPLES, transparent=True, exposure=-0.35)
        floor_view(lvl)
        bpy.context.view_layer.update()
        flats = {}
        for key in G['floors'][plan]['units']:
            flats[key] = [proj((x, y, lvl * H + 1.4)) for x, y in flat_poly(plan, key)]
        save(os.path.join(OUT, f'floor-{plan}.webp'), 'WEBP')
        manifest['floors'][plan] = {'image': f'floor-{plan}.webp', 'size': [2400, 1350], 'flats': flats}
        bpy.data.objects.remove(catcher)
        json.dump(manifest, open(manifest_path, 'w'), indent=1)


# ---------------------------------------------------------------- 3. single-residence cut-aways
def point_in(poly, x, y):
    ins = False
    for i in range(len(poly)):
        (a, b), (c, d) = poly[i], poly[(i + 1) % len(poly)]
        if (b > y) != (d > y) and x < (c - a) * (y - b) / (d - b + 1e-12) + a:
            ins = not ins
    return ins


def near_poly(poly, x, y, tol):
    if point_in(poly, x, y):
        return True
    for i in range(len(poly)):
        (a, b), (c, d) = poly[i], poly[(i + 1) % len(poly)]
        dx, dy = c - a, d - b
        t = max(0, min(1, ((x - a) * dx + (y - b) * dy) / (dx * dx + dy * dy + 1e-12)))
        if math.hypot(a + t * dx - x, b + t * dy - y) < tol:
            return True
    return False


def cull_storey(lvl, poly, tol=0.32):
    """Swap each storey mesh for a copy that keeps only the mesh islands (walls, frames, floors…) of one flat."""
    swaps = []
    for o in roots[lvl].children_recursive:
        if o.type != 'MESH' or o.name.startswith('R'):
            continue
        bm = bmesh.new()
        bm.from_mesh(o.data)
        bm.faces.ensure_lookup_table()
        seen, kill = set(), []
        for f in bm.faces:
            if f.index in seen:
                continue
            stack, island = [f], []
            seen.add(f.index)
            while stack:
                g = stack.pop()
                island.append(g)
                for e in g.edges:
                    for h in e.link_faces:
                        if h.index not in seen:
                            seen.add(h.index)
                            stack.append(h)
            vs = {v for g in island for v in g.verts}
            c = sum((v.co for v in vs), Vector()) / len(vs)
            if not near_poly(poly, c.x, c.y, tol):
                kill += island
        bmesh.ops.delete(bm, geom=list(set(kill)), context='FACES')
        me = bpy.data.meshes.new(o.data.name + '_flat')
        bm.to_mesh(me)
        bm.free()
        for m in o.data.materials:
            me.materials.append(m)
        swaps.append((o, o.data))
        o.data = me
    return swaps


def flat_slab(lvl, poly):
    it = lib.Item('flat_slab')
    bm = it.bm
    before = set(bm.faces)
    vs = [bm.verts.new((x, y, lvl * H)) for x, y in poly]
    f = bm.faces.new(vs)
    if f.normal.z < 0:
        f.normal_flip()
    r = bmesh.ops.extrude_face_region(bm, geom=[f])
    for v in [g for g in r['geom'] if isinstance(g, bmesh.types.BMVert)]:
        v.co.z -= 0.22
    it._tag(before, 'facade_accent')
    return it.done()


LAYOUTS = [('f135', k) for k in ('01', '02', '03', '04', '05')] + [('f6', '01')]
if 'flats' in ONLY:
    bpy.context.scene.world = world_stage
    manifest.setdefault('flats', {})
    for plan, key in LAYOUTS:
        tag = f'{plan}-{key}'
        if TAGS and tag not in TAGS:
            continue
        lvl = SHOOT[plan]
        poly = flat_poly(plan, key)
        show_storeys({lvl}, False)
        for o in furniture[lvl]:
            o.hide_render = not o.name.startswith(f'R{lvl}_{plan}_{key}_')
        swaps = cull_storey(lvl, poly)
        slab = flat_slab(lvl, poly)
        room_lights(plan, lvl, keys={key})
        catcher = stage_catcher(lvl)
        setup_render(1600, 1000, SAMPLES, transparent=True, exposure=-0.35)
        xs, ys = [p[0] for p in poly], [p[1] for p in poly]
        pts = [Vector((x, y, z)) for x in (min(xs), max(xs)) for y in (min(ys), max(ys)) for z in (lvl * H - 0.2, lvl * H + WH)]
        centre = Vector(((min(xs) + max(xs)) / 2, (min(ys) + max(ys)) / 2, lvl * H + 0.8))
        fit_camera(pts, Vector((0.5, -0.9, 1.2)), centre, 45, margin=0.04)
        bpy.context.view_layer.update()
        labels = []
        for r in P[plan]['flats'][key]['rooms']:
            x0, y0, x1, y1 = r['rect']
            p2 = proj(((X(x0) + X(x1)) / 2, (Y(y0) + Y(y1)) / 2, lvl * H + 0.3))
            dims = f"{int(r['w_ft'])}'×{int(r['h_ft'])}'" if r.get('w_ft') else ''
            labels.append({'name': r['name'].strip(), 'kind': r['kind'], 'at': p2, 'dims': dims})
        save(os.path.join(OUT, f'flat-{tag}.webp'), 'WEBP')
        manifest['flats'][tag] = {'image': f'flat-{tag}.webp', 'size': [2000, 1250], 'rooms': labels}
        for o, me in swaps:
            tmp = o.data
            o.data = me
            bpy.data.meshes.remove(tmp)
        for o in (slab, catcher):
            bpy.data.objects.remove(o)
        json.dump(manifest, open(manifest_path, 'w'), indent=1)


# ---------------------------------------------------------------- 4. walk-in stills
def rect_m(r):
    x0, y0, x1, y1 = r['rect']
    return X(x0), Y(y1), X(x1), Y(y0)  # Blender: minx, miny, maxx, maxy (v grows south → −Y)


def side_score(r, s):
    q = (r.get('rsides') or {}).get(s) or {}
    return q.get('window', 0) * 2 + q.get('outside', 0)


def shot_for(r, lvl):
    """Real-estate camera: from a corner of the wall opposite the windows, looking across the room."""
    bx0, by0, bx1, by1 = rect_m(r)
    side = max('nsew', key=lambda s: side_score(r, s))  # plan sides: n = top (+Y in Blender)
    w, d = bx1 - bx0, by1 - by0
    ins = 0.28
    if r['kind'] in ('balcony', 'terrace'):
        mid = ((bx0 + bx1) / 2, (by0 + by1) / 2)
        eye = {'n': (mid[0], by0 + ins), 's': (mid[0], by1 - ins), 'e': (bx0 + ins, mid[1]), 'w': (bx1 - ins, mid[1])}[side]
        tgt = {'n': (mid[0], by1 + 6), 's': (mid[0], by0 - 6), 'e': (bx1 + 6, mid[1]), 'w': (bx0 - 6, mid[1])}[side]
        return (eye[0], eye[1], lvl * H + 1.6), (tgt[0], tgt[1], lvl * H + 1.2), 18
    off = 0.22
    eye, tgt = {
        'n': ((bx0 + ins + w * 0.08, by0 + ins), ((bx0 + bx1) / 2 + w * off * 0.5, by1)),
        's': ((bx1 - ins - w * 0.08, by1 - ins), ((bx0 + bx1) / 2 - w * off * 0.5, by0)),
        'e': ((bx0 + ins, by1 - ins - d * 0.08), (bx1, (by0 + by1) / 2 - d * off * 0.5)),
        'w': ((bx1 - ins, by0 + ins + d * 0.08), (bx0, (by0 + by1) / 2 + d * off * 0.5)),
    }[side]
    lens = 14 if min(w, d) < 2.6 else 16
    h = 1.55 if r['kind'] == 'toilet' else 1.45
    return (eye[0], eye[1], lvl * H + h), (tgt[0], tgt[1], lvl * H + 1.15), lens


TITLES = {'living': 'Living & Dining', 'lounge': 'Family Lounge', 'kitchen': 'Kitchen', 'bedroom': 'Bedroom',
          'toilet': 'Bathroom', 'balcony': 'Balcony View', 'terrace': 'Terrace View', 'dress': 'Dressing'}


def pick_rooms(plan, key):
    rooms = [r for r in P[plan]['flats'][key]['rooms'] if r.get('rect')]
    big = lambda k: sorted([r for r in rooms if r['kind'] in k], key=lambda r: -(r.get('area_ft2') or 0))
    out = []
    for kinds, n in ((('living', 'lounge'), 1), (('kitchen',), 1), (('bedroom',), 2), (('balcony', 'terrace'), 1)):
        out += big(kinds)[:n]
    return out


if 'rooms' in ONLY:
    bpy.context.scene.world = world_ext
    manifest.setdefault('walkins', {})
    for plan, key in LAYOUTS:
        tag = f'{plan}-{key}'
        if TAGS and tag not in TAGS:
            continue
        lvl = SHOOT[plan]
        show_storeys({lvl, lvl + 1}, True)
        room_lights(plan, lvl, keys={key}, power=14.0)
        shots = []
        bedrooms = 0
        for i, r in enumerate(pick_rooms(plan, key)):
            eye, tgt, lens = shot_for(r, lvl)
            setup_render(1600, 900, SAMPLES, exposure=-0.1 if r['kind'] not in ('balcony', 'terrace') else -0.25)
            look_at(eye, tgt, lens)
            title = TITLES.get(r['kind'], r['name'].strip())
            if r['kind'] == 'bedroom':
                bedrooms += 1
                title = 'Primary Bedroom' if bedrooms == 1 else 'Bedroom'
            f = f'room-{tag}-{i}.jpg'
            save(os.path.join(OUT, f))
            dims = f"{int(r['w_ft'])}'×{int(r['h_ft'])}'" if r.get('w_ft') else ''
            shots.append({'image': f, 'title': title, 'name': r['name'].strip(), 'kind': r['kind'], 'dims': dims})
        manifest['walkins'][tag] = shots
        json.dump(manifest, open(manifest_path, 'w'), indent=1)

json.dump(manifest, open(manifest_path, 'w'), indent=1)
print('done', flush=True)
