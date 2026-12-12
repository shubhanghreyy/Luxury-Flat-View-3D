"""
Turn the brochure plan images (assets/plan-*.png, 4 px per plan unit) into 3D-ready data:
walls, window / door openings, balcony railings, and named rooms for every flat.

    python analyze_plans.py [--debug out.png]      → assets/plans3d.json

* Walls  = dark, unsaturated pixels that survive a 7×7 morphological opening (thin text, furniture
           symbols and window lines are removed; the thick wall poché stays). Stored as rectangles.
* Gaps   = short breaks in a wall line (directional closing). A gap with thin dark lines across it is
           a window (the brochure draws windows as parallel lines); an empty gap is a door.
* Rooms  = free space split at doorways (distance-transform seeds + region growing), assigned to the
           flat whose outline covers it, then named by matching sizes to the brochure room list.
* Railings = sides of balcony / terrace rooms (tan hatch in the brochure) that face the outside.
"""
import json, os, re, sys
import numpy as np
from PIL import Image, ImageDraw
from scipy import ndimage
from scipy.optimize import linear_sum_assignment
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from room_seeds import SEEDS, COMMON, K

HERE = os.path.dirname(os.path.abspath(__file__))
A = os.path.join(HERE, 'assets')
G = json.load(open(os.path.join(A, 'geometry.json')))
INV = json.load(open(os.path.join(A, 'room_inventory.json')))
SRC = 4                      # px per unit in plan PNGs
LU, LV = int(G['frame']['width']), int(G['frame']['height'])
FT = G['frame']['metersPerUnit'] / 0.3048   # feet per unit
PLANS = ['ground', 'f135', 'f24', 'f6']


def load(plan):
    im = np.array(Image.open(os.path.join(A, G['floors'][plan]['image'])).convert('RGBA')).astype(np.int16)
    rgb, a = im[..., :3], im[..., 3]
    lum = rgb[..., 0] * 0.3 + rgb[..., 1] * 0.59 + rgb[..., 2] * 0.11
    sat = rgb.max(-1) - rgb.min(-1)
    dark = (lum < 90) & (sat < 40) & (a > 128)
    walls = ndimage.binary_opening(dark, structure=np.ones((7, 7)))
    thin = dark & ~ndimage.binary_dilation(walls, iterations=2)
    tan = (sat > 18) & (sat < 90) & (lum > 120) & (lum < 225) & (rgb[..., 0] > rgb[..., 2] + 15) & (a > 128)
    outside = a < 128
    return walls, thin, tan, outside


def down(m, f):
    h, w = m.shape
    return m[: h - h % f, : w - w % f].reshape(h // f, f, w // f, f).mean(axis=(1, 3))


def rects(mask, px):
    """Greedy decomposition of a boolean grid into rectangles (plan units)."""
    out, open_ = [], {}
    H, W = mask.shape
    for y in range(H + 1):
        runs = set()
        if y < H:
            row = mask[y]
            x = 0
            while x < W:
                if row[x]:
                    x0 = x
                    while x < W and row[x]:
                        x += 1
                    runs.add((x0, x))
                else:
                    x += 1
        nxt = {}
        for r, y0 in open_.items():
            if r in runs:
                nxt[r] = y0
            else:
                out.append([r[0] / px, y0 / px, r[1] / px, y / px])
        for r in runs:
            nxt.setdefault(r, y)
        open_ = nxt
    return [[round(v, 2) for v in q] for q in out]


def gaps(walls2, thin2, outside2, px, maxgap_units=27):
    k = int(maxgap_units * px)
    closed = ndimage.binary_closing(walls2, structure=np.ones((1, k))) | ndimage.binary_closing(walls2, structure=np.ones((k, 1)))
    g = closed & ~walls2 & ~outside2
    lab, n = ndimage.label(g)
    res = []
    for i, sl in enumerate(ndimage.find_objects(lab), 1):
        m = lab[sl] == i
        h, w = m.shape
        if m.sum() < 3 * px * px or max(h, w) < 4 * px or min(h, w) > 6 * px:
            continue
        y0, x0 = sl[0].start / px, sl[1].start / px
        y1, x1 = sl[0].stop / px, sl[1].stop / px
        frac = thin2[sl][m].mean()
        horiz = w >= h  # opening spans along x (in a horizontal wall)
        res.append({'rect': [round(x0, 2), round(y0, 2), round(x1, 2), round(y1, 2)], 'type': 'window' if frac > 0.12 else 'door',
                    'axis': 'x' if horiz else 'y', 'thin': round(float(frac), 2)})
    return res


def segment(free, r_door=6.5):
    dist = ndimage.distance_transform_edt(free)
    lab, n = ndimage.label(dist > r_door)
    sizes = ndimage.sum(np.ones_like(lab), lab, range(1, n + 1))
    for i, s in enumerate(sizes, 1):
        if s < 40:
            lab[lab == i] = 0
    lab = grow(lab, free, int(r_door) + 2)
    left = free & (lab == 0)
    lab2, n2 = ndimage.label(ndimage.distance_transform_edt(left) > 1.6)
    base = lab.max()
    for i in range(1, n2 + 1):
        m = lab2 == i
        if m.sum() > 20:
            lab[m] = base + i
    return grow(lab, free, 300)


def grow(lab, free, iters):
    lab = lab.copy()
    for _ in range(iters):
        todo = free & (lab == 0)
        if not todo.any():
            break
        d = ndimage.grey_dilation(lab, size=(3, 3))
        upd = todo & (d > 0)
        if not upd.any():
            break
        lab[upd] = d[upd]
    return lab


def parse_size(s):
    vals = [int(a) + int(b or 0) / 12 for a, b in re.findall(r"(\d+)'(?:(\d+)\")?", s)]
    if 'wide' in s:
        return vals[0], None
    return (vals[0], vals[1]) if len(vals) >= 2 else (None, None)


def kind_of(name):
    n = name.lower()
    for k, v in (('drawing / dining', 'living'), ('drawing', 'living'), ('family lounge', 'lounge'), ('dining', 'dining'), ('hall', 'passage'), ('lounge', 'living'), ('bedroom', 'bedroom'),
                 ('kitchen', 'kitchen'), ('toilet', 'toilet'), ('balcony', 'balcony'), ('terrace', 'terrace'), ('dress', 'dress'), ('shop', 'shop')):
        if k in n:
            return v
    return 'other'


def match(regs, rooms):
    slots = []
    for r in rooms:
        a, b = parse_size(r['size'])
        if a is None:
            continue
        mult = int(m.group(1)) if (m := re.search(r'×(\d)\)', r['size'])) else 1
        slots += [{'name': r['name'], 'kind': kind_of(r['name']), 'a': a, 'b': b}] * mult
    out = [None] * len(regs)
    if not slots or not regs:
        return out
    C = np.full((len(regs), len(slots)), 99.0)
    for i, g in enumerate(regs):
        d0, d1 = sorted([g['w_ft'], g['h_ft']])
        for j, s in enumerate(slots):
            outdoor = s['kind'] in ('balcony', 'terrace')
            if outdoor != g['tan']:
                continue
            if s['b'] is None:
                C[i, j] = abs(g['thick_ft'] - s['a']) * 1.5 + (0 if d1 > 1.5 * d0 else 4)
            else:
                w0, w1 = sorted([s['a'], s['b']])
                C[i, j] = abs(d0 - w0) + abs(d1 - w1)
    ri, cj = linear_sum_assignment(C)
    for i, j in zip(ri, cj):
        if C[i, j] < 12:
            out[i] = {**slots[j], 'cost': round(float(C[i, j]), 1)}
    return out


def guess(g):
    if g['tan']:
        return 'terrace' if g['thick_ft'] > 5.5 else 'balcony'
    if g['area_ft2'] < 50:
        return 'toilet'
    return 'passage'


def side_info(bbox, wallsU, outsideU, gapsU):
    """For each side of a room: fraction of solid wall just outside it, outside-facing fraction, has window."""
    x0, y0, x1, y1 = [int(round(v)) for v in bbox]
    H, W = wallsU.shape
    res = {}
    for side, (xs, ys) in {
        'n': (range(x0 + 1, x1 - 1), [max(0, y0 - d) for d in (1, 2, 3)]),
        's': (range(x0 + 1, x1 - 1), [min(H - 1, y1 + d - 1) for d in (1, 2, 3)]),
        'w': ([max(0, x0 - d) for d in (1, 2, 3)], range(y0 + 1, y1 - 1)),
        'e': ([min(W - 1, x1 + d - 1) for d in (1, 2, 3)], range(y0 + 1, y1 - 1)),
    }.items():
        if side in 'ns':
            pts = [(x, ys) for x in xs]
            solid = [any(wallsU[y, x] for y in ys) for x, ys in pts]
            out_ = [any(outsideU[min(H - 1, y + (2 if side == 's' else -2)), x] for y in ys) for x, ys in pts]
            win = [any(gapsU[y, x] == 2 for y in ys) for x, ys in pts]
        else:
            pts = [(xs, y) for y in ys]
            solid = [any(wallsU[y, x] for x in xs) for xs, y in pts]
            out_ = [any(outsideU[y, min(W - 1, x + (2 if side == 'e' else -2))] for x in xs) for xs, y in pts]
            win = [any(gapsU[y, x] == 2 for x in xs) for xs, y in pts]
        n = max(1, len(solid))
        res[side] = {'solid': round(sum(solid) / n, 2), 'outside': round(sum(out_) / n, 2), 'window': round(sum(win) / n, 2)}
    return res


def max_rect(m):
    """Largest axis-aligned rectangle of True cells (histogram method) → [x0, y0, x1, y1]."""
    H, W = m.shape
    h = np.zeros(W, int)
    best, out = 0, None
    for y in range(H):
        h = np.where(m[y], h + 1, 0)
        st = []
        for x in range(W + 1):
            cur = h[x] if x < W else 0
            start = x
            while st and st[-1][1] >= cur:
                sx, sh = st.pop()
                if sh * (x - sx) > best:
                    best, out = sh * (x - sx), [int(sx), int(y - sh + 1), int(x), int(y + 1)]
                start = sx
            st.append((start, cur))
    return out


def outline(m):
    lab, n = ndimage.label(m)
    if n > 1:
        m = lab == 1 + int(np.argmax(ndimage.sum(m, lab, range(1, n + 1))))
    m = ndimage.binary_fill_holes(m)
    edges = {}
    H, W = m.shape
    p = np.pad(m, 1)
    ys, xs = np.nonzero(m)
    for y, x in zip(ys, xs):
        if not p[y, x + 1]: edges[(x, y)] = (x + 1, y)
        if not p[y + 1, x + 2]: edges[(x + 1, y)] = (x + 1, y + 1)
        if not p[y + 2, x + 1]: edges[(x + 1, y + 1)] = (x, y + 1)
        if not p[y + 1, x]: edges[(x, y + 1)] = (x, y)
    start = min(edges)
    pts, q, guard = [start], edges[start], 0
    while q != start and q in edges and guard < 50000:
        pts.append(q); q = edges[q]; guard += 1
    out = []
    for i, c in enumerate(pts):
        a, b = pts[i - 1], pts[(i + 1) % len(pts)]
        if (c[0] - a[0]) * (b[1] - c[1]) - (c[1] - a[1]) * (b[0] - c[0]) != 0:
            out.append([int(c[0]), int(c[1])])
    return out


def point_in(poly, x, y):
    ins = False
    for i in range(len(poly)):
        (a, b), (c, d) = poly[i], poly[(i + 1) % len(poly)]
        if (b > y) != (d > y) and x < (c - a) * (y - b) / (d - b + 1e-9) + a:
            ins = not ins
    return ins


def analyse(plan):
    walls4, thin4, tan4, out4 = load(plan)
    walls2, thin2, out2 = down(walls4, 2) > 0.45, down(thin4, 2) > 0.1, down(out4, 2) > 0.5
    wallsU, tanU, outU = down(walls4, SRC) > 0.4, down(tan4, SRC), down(out4, SRC) > 0.5
    gp = gaps(walls2, thin2, out2, 2)
    gapsU = np.zeros_like(wallsU, np.int8)
    for g in gp:
        x0, y0, x1, y1 = [int(round(v)) for v in g['rect']]
        gapsU[y0:y1 + 1, x0:x1 + 1] = 2 if g['type'] == 'window' else 1
    # free space: inside the building, not wall; all openings closed so rooms stop at doors and windows
    base_free = ~outU & ~ndimage.binary_dilation(wallsU)
    free = base_free & (gapsU == 0)
    fl = G['floors'][plan]
    flats = {k: {'rooms': []} for k in fl['units'] if k in INV.get(plan, {})}
    common = []
    if plan in SEEDS:
        rooms, lab = [], np.zeros(wallsU.shape, np.int32)
        for owner, lst in [*SEEDS[plan].items(), ('common', COMMON)]:
            for name, pts in lst:
                rooms.append((owner, name))
                for (px, py) in pts:
                    x, y = int(px * K), int(py * K)
                    # snap the seed to the nearest free pixel
                    ys, xs = np.nonzero(free[max(0, y - 6):y + 7, max(0, x - 6):x + 7])
                    if len(xs):
                        j = np.argmin((xs - min(6, x)) ** 2 + (ys - min(6, y)) ** 2)
                        lab[max(0, y - 6) + ys[j], max(0, x - 6) + xs[j]] = len(rooms)
        lab = grow(lab, free, 400)
        lab = grow(lab, base_free, 6)  # finish across wide arches the gap detector closed
        for i, (owner, name) in enumerate(rooms, 1):
            m = lab == i
            if m.sum() < 6:
                continue
            ys, xs = np.nonzero(m)
            bbox = [int(xs.min()), int(ys.min()), int(xs.max()) + 1, int(ys.max()) + 1]
            sub = m[bbox[1]:bbox[3], bbox[0]:bbox[2]]
            r = max_rect(sub)
            rect = [r[0] + bbox[0], r[1] + bbox[1], r[2] + bbox[0], r[3] + bbox[1]]
            info = {'rect': rect, 'rsides': side_info(rect, wallsU, outU, gapsU),'kind': kind_of(name) if kind_of(name) != 'other' else name.lower().split()[0], 'name': name, 'bbox': bbox,
                    'poly': outline(m), 'w_ft': round((bbox[2] - bbox[0]) * FT, 1), 'h_ft': round((bbox[3] - bbox[1]) * FT, 1),
                    'area_ft2': round(float(m.sum()) * FT * FT), 'sides': side_info(bbox, wallsU, outU, gapsU), '_m': m}
            if owner == 'common':
                common.append({k: v for k, v in info.items() if k != '_m'})
            else:
                flats[owner]['rooms'].append(info)
    else:  # ground: shops = unit outlines
        for k in flats:
            m = np.zeros(wallsU.shape, bool)
            im = Image.new('L', (LU, LV), 0)
            ImageDraw.Draw(im).polygon([tuple(p) for p in fl['units'][k]], fill=1)
            m = np.array(im, bool) & base_free
            ys, xs = np.nonzero(m)
            bbox = [int(xs.min()), int(ys.min()), int(xs.max()) + 1, int(ys.max()) + 1]
            sub = m[bbox[1]:bbox[3], bbox[0]:bbox[2]]
            r = max_rect(sub)
            rect = [r[0] + bbox[0], r[1] + bbox[1], r[2] + bbox[0], r[3] + bbox[1]]
            flats[k]['rooms'].append({'kind': 'shop', 'name': 'Shop', 'bbox': bbox, 'rect': rect, 'rsides': side_info(rect, wallsU, outU, gapsU), 'poly': outline(m), 'w_ft': round((bbox[2] - bbox[0]) * FT, 1),
                                      'h_ft': round((bbox[3] - bbox[1]) * FT, 1), 'area_ft2': round(float(m.sum()) * FT * FT),
                                      'sides': side_info(bbox, wallsU, outU, gapsU), '_m': m})
        lab = None
    # railings: balcony/terrace sides facing outside
    railings = []
    for k, f in flats.items():
        for r in f['rooms']:
            if r['kind'] in ('balcony', 'terrace'):
                x0, y0, x1, y1 = r['bbox']
                for side, s in r['sides'].items():
                    if s['outside'] > 0.5 and s['solid'] < 0.5:
                        seg = {'n': [[x0, y0], [x1, y0]], 's': [[x0, y1], [x1, y1]], 'w': [[x0, y0], [x0, y1]], 'e': [[x1, y0], [x1, y1]]}[side]
                        railings.append(seg)
    ext = outU.copy()
    for f in flats.values():
        for r in f['rooms']:
            if r['kind'] in ('balcony', 'terrace'):
                ext |= r['_m']
    return {'walls': rects(walls2, 2), 'openings': gp, 'railings': railings, 'flats': flats, 'common': common,
            'body': rects(~outU, 1), 'exterior': rects(ext, 1)}, (walls4, lab)


def main():
    debug = sys.argv[sys.argv.index('--debug') + 1] if '--debug' in sys.argv else None
    res, dbg = {'unitsPerMetre': 1 / G['frame']['metersPerUnit'], 'plans': {}}, []
    COL = {'living': (250, 214, 165), 'dining': (250, 190, 120), 'bedroom': (160, 200, 240), 'kitchen': (240, 160, 160), 'toilet': (170, 225, 195),
           'balcony': (215, 240, 140), 'terrace': (150, 215, 110), 'dress': (215, 185, 240), 'passage': (225, 225, 225), 'shop': (240, 220, 140)}
    for plan in PLANS:
        data, (walls4, lab) = analyse(plan)
        if debug:
            im = Image.new('RGB', (LU * 2, LV * 2), 'white')
            px = im.load()
            canvas = np.full((LV, LU, 3), 255, np.uint8)
            for f in data['flats'].values():
                for r in f['rooms']:
                    canvas[r['_m']] = COL.get(r['kind'], (200, 200, 200))
            canvas = np.kron(canvas, np.ones((2, 2, 1), np.uint8))
            w2 = down(walls4, 2) > 0.45
            canvas[w2] = (30, 30, 30)
            im = Image.fromarray(canvas)
            d = ImageDraw.Draw(im)
            for g in data['openings']:
                x0, y0, x1, y1 = [v * 2 for v in g['rect']]
                d.rectangle([x0, y0, x1, y1], outline=(0, 120, 255) if g['type'] == 'window' else (255, 0, 0), width=2)
            for a, b in data['railings']:
                d.line([a[0] * 2, a[1] * 2, b[0] * 2, b[1] * 2], fill=(0, 160, 0), width=3)
            for k, f in data['flats'].items():
                for r in f['rooms']:
                    x0, y0, x1, y1 = r['bbox']
                    d.text(((x0 + x1) - 28, (y0 + y1) - 6), f"{r['name'][:9]}", fill=(0, 0, 0))
            dbg.append(im)
        for f in data['flats'].values():
            for r in f['rooms']:
                r.pop('_m')
        res['plans'][plan] = data
        print(plan, {k: [r['name'][:8] for r in f['rooms']] for k, f in data['flats'].items()}, 'walls', len(data['walls']), 'openings', len(data['openings']))
    json.dump(res, open(os.path.join(A, 'plans3d.json'), 'w'), separators=(',', ':'))
    if debug:
        out = Image.new('RGB', (dbg[0].width, sum(i.height for i in dbg)), 'white')
        y = 0
        for i in dbg:
            out.paste(i, (0, y)); y += i.height
        out.save(debug)


if __name__ == '__main__':
    main()
