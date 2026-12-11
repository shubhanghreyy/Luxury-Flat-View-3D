"""
Extract JK Residency data from the GenX brochure PDF into committed assets.

    python extract_brochure.py "/path/Genx JK Residency_24-4-2025.pdf"

Needs: poppler (pdftocairo, pdftoppm, pdfimages) and Python packages pillow + numpy.
Outputs to ./assets:
  plan-<type>.png    landscape plan images (North up, East right), transparent outside the building
  geometry.json      walls, flat outlines and cores per floor type in a shared coordinate frame
  render.jpg, photo-*.jpg   building render + interior photos from the brochure
All floor types are aligned on the passage wall (west body edge) and the top edge of the plan, so floors stack.
"""
import json, os, subprocess, sys, tempfile
from collections import deque
import numpy as np
from PIL import Image
sys.path.insert(0, os.path.dirname(__file__))
from svgpaths import dark_polygons, area

PDF = sys.argv[1]
OUT = os.path.join(os.path.dirname(os.path.abspath(__file__)), 'assets')
os.makedirs(OUT, exist_ok=True)
TMP = tempfile.mkdtemp()

# Frame: u (left→right) = West→East along the building, v (top→bottom) = North→South across it
LU, LV, MARGIN, X_MIN = 740.0, 230.0, 10.0, -25.0
Y_TOP = 102.0          # top edge of every plan on its page (pt)
BODY_W = 156.0         # passage wall → east body wall, common width
R = 4                  # px per unit in output images
M_PER_UNIT = 0.075     # 1 unit ≈ 7.5 cm (calibrated from flat areas in the brochure)

# page, plan window (for wall filtering), passage (west body) wall x, east body wall x
PAGES = {
    'basement': dict(page=4, win=(235, 95, 390, 830), left=243, right=381),
    'ground':   dict(page=5, win=(125, 95, 300, 830), left=133, right=289),
    'f135':     dict(page=6, win=(280, 90, 475, 845), left=293, right=443),
    'f24':      dict(page=7, win=(95, 90, 330, 845), left=137, right=293),
    'f6':       dict(page=8, win=(280, 90, 475, 845), left=288, right=444),
}

# Flat / shop / core outlines traced on the brochure pages (page pt coordinates)
REGIONS = {
    'ground': {
        'units': {
            'S1': [(133, 585), (190, 585), (190, 820), (133, 820)],
            'S2': [(190, 585), (290, 585), (290, 718), (190, 718)],
        },
        'cores': [[(150, 200), (200, 200), (200, 235), (150, 235)], [(150, 405), (205, 405), (205, 480), (150, 480)]],
    },
    'f135': {
        'units': {
            '05': [(282, 102), (474, 102), (474, 262), (305, 262), (305, 250), (282, 250)],
            '04': [(305, 290), (474, 290), (474, 376), (305, 376)],
            '03': [(305, 376), (474, 376), (474, 482), (305, 482)],
            '02': [(375, 482), (474, 482), (474, 655), (305, 655), (305, 575), (375, 575)],
            '01': [(282, 655), (474, 655), (474, 821), (282, 821)],
        },
        'cores': [[(305, 262), (375, 262), (375, 290), (305, 290)], [(305, 482), (375, 482), (375, 575), (305, 575)]],
    },
    'f24': {
        'units': {
            '05': [(111, 102), (325, 102), (325, 258), (137, 258), (137, 250), (111, 250)],
            '04': [(137, 292), (325, 292), (325, 377), (137, 377)],
            '03': [(137, 377), (325, 377), (325, 484), (137, 484)],
            '02': [(222, 484), (325, 484), (325, 655), (137, 655), (137, 585), (222, 585)],
            '01': [(111, 655), (325, 655), (325, 821), (111, 821)],
        },
        'cores': [[(137, 258), (215, 258), (215, 292), (137, 292)], [(137, 484), (222, 484), (222, 585), (137, 585)]],
    },
    'f6': {
        'units': {
            '04': [(287, 102), (463, 102), (463, 262), (302, 262), (302, 250), (287, 250)],
            '03': [(302, 292), (463, 292), (463, 377), (302, 377)],
            '02': [(302, 377), (463, 377), (463, 482), (302, 482)],
            '01': [(375, 482), (463, 482), (463, 821), (287, 821), (287, 590), (302, 590), (302, 575), (375, 575)],
        },
        'cores': [[(302, 262), (375, 262), (375, 292), (302, 292)], [(302, 482), (375, 482), (375, 575), (302, 575)]],
    },
    'basement': {'units': {}, 'cores': [[(262, 400), (292, 400), (292, 440), (262, 440)]]},
}


def to_frame(cfg, x, y):
    f = BODY_W / (cfg['right'] - cfg['left'])
    X = (x - cfg['left']) * f
    Y = y - Y_TOP
    u = LU - MARGIN - Y
    v = X - X_MIN
    return round(u, 2), round(v, 2)


def frame_to_page(cfg, u, v):
    f = BODY_W / (cfg['right'] - cfg['left'])
    X = v + X_MIN
    Y = LU - MARGIN - u
    return cfg['left'] + X / f, Y_TOP + Y


def bbox(p):
    xs = [a for a, _ in p]; ys = [b for _, b in p]
    return min(xs), min(ys), max(xs), max(ys)


def thicken(poly, minimum=2.6):
    """Axis-aligned thin wall rectangles are drawn at ~1.5pt; give them a real wall thickness."""
    a, b, c, d = bbox(poly)
    w, h = c - a, d - b
    if len(poly) in (4, 5) and min(w, h) < minimum and max(w, h) > 3 * min(w, h):
        if w < h:
            cx = (a + c) / 2; a, c = cx - minimum / 2, cx + minimum / 2
        else:
            cy = (b + d) / 2; b, d = cy - minimum / 2, cy + minimum / 2
        return [(a, b), (c, b), (c, d), (a, d)]
    return poly


def walls_for(name, cfg):
    svg = os.path.join(TMP, f'{name}.svg')
    subprocess.run(['pdftocairo', '-svg', '-f', str(cfg['page']), '-l', str(cfg['page']), PDF, svg], check=True, stderr=subprocess.DEVNULL)
    x0, y0, x1, y1 = cfg['win']
    out = []
    for p in dark_polygons(open(svg).read()):
        if area(p) < 1.2 or not all(x0 <= a <= x1 and y0 <= b <= y1 for a, b in p):
            continue
        a, b, c, d = bbox(p)
        if max(c - a, d - b) < 6:  # digits / small glyph pieces
            continue
        fp = [to_frame(cfg, x, y) for x, y in p]
        out.append([[round(u, 2), round(v, 2)] for u, v in thicken(fp)])
    return out


def plan_image(name, cfg):
    dpi = 300; k = dpi / 72
    base = os.path.join(TMP, f'{name}-page')
    subprocess.run(['pdftoppm', '-r', str(dpi), '-f', str(cfg['page']), '-l', str(cfg['page']), '-png', '-singlefile', PDF, base], check=True, stderr=subprocess.DEVNULL)
    page = Image.open(base + '.png').convert('RGB')
    # white out everything outside the plan window so logos / tables do not leak in
    x0, y0, x1, y1 = cfg['win']
    mask = Image.new('L', page.size, 0)
    mask.paste(255, (int(x0 * k), int(y0 * k), int(x1 * k), int(y1 * k)))
    page = Image.composite(page, Image.new('RGB', page.size, 'white'), mask)
    f = BODY_W / (cfg['right'] - cfg['left'])
    W, H = int(LU * R), int(LV * R)
    # output (U,V) px → u=U/R, v=V/R → page pt → page px
    a, b, c = 0, k / (R * f), k * (cfg['left'] + X_MIN / f)
    d, e, g = -k / R, 0, k * (Y_TOP + LU - MARGIN)
    img = page.transform((W, H), Image.AFFINE, (a, b, c, d, e, g), resample=Image.BICUBIC, fillcolor='white')
    # transparent background: flood-fill near-white pixels connected to the border
    arr = np.asarray(img).astype(np.int16)
    white = (arr.min(axis=2) > 236)
    seen = np.zeros(white.shape, bool)
    q = deque()
    for x in range(W):
        for y in (0, H - 1):
            if white[y, x] and not seen[y, x]: seen[y, x] = True; q.append((y, x))
    for y in range(H):
        for x in (0, W - 1):
            if white[y, x] and not seen[y, x]: seen[y, x] = True; q.append((y, x))
    while q:
        y, x = q.popleft()
        for ny, nx in ((y + 1, x), (y - 1, x), (y, x + 1), (y, x - 1)):
            if 0 <= ny < H and 0 <= nx < W and white[ny, nx] and not seen[ny, nx]:
                seen[ny, nx] = True; q.append((ny, nx))
    rgba = np.dstack([np.asarray(img), np.where(seen, 0, 255).astype(np.uint8)])
    Image.fromarray(rgba, 'RGBA').save(os.path.join(OUT, f'plan-{name}.png'), optimize=True)
    return f'plan-{name}.png'


def extract_photos():
    pre = os.path.join(TMP, 'img')
    subprocess.run(['pdfimages', '-j', '-f', '3', '-l', '3', PDF, pre + '-p3'], check=True, stderr=subprocess.DEVNULL)
    subprocess.run(['pdfimages', '-j', '-f', '14', '-l', '14', PDF, pre + '-p14'], check=True, stderr=subprocess.DEVNULL)
    files = sorted(f for f in os.listdir(TMP) if f.startswith('img-'))
    big = max((f for f in files if f.startswith('img-p3')), key=lambda f: os.path.getsize(os.path.join(TMP, f)))
    Image.open(os.path.join(TMP, big)).convert('RGB').save(os.path.join(OUT, 'render.jpg'), quality=86)
    names = ['photo-living.jpg', 'photo-bath.jpg', 'photo-kitchen.jpg', 'photo-lounge.jpg']
    p14 = [f for f in files if f.startswith('img-p14') and f.endswith('.jpg')][:4]
    for src, dst in zip(p14, names):
        Image.open(os.path.join(TMP, src)).convert('RGB').save(os.path.join(OUT, dst), quality=88)
    # cover page (logo + tagline) for the society card
    cover = os.path.join(TMP, 'cover')
    subprocess.run(['pdftoppm', '-r', '110', '-f', '1', '-l', '1', '-jpeg', '-singlefile', PDF, cover], check=True, stderr=subprocess.DEVNULL)
    Image.open(cover + '.jpg').save(os.path.join(OUT, 'cover.jpg'), quality=85)
    return ['render.jpg', 'cover.jpg'] + names[:len(p14)]


geometry = {'frame': {'width': LU, 'height': LV, 'metersPerUnit': M_PER_UNIT, 'north': 'up', 'east': 'right',
                      'source': 'GenX JK Residency brochure (24-4-2025), pages 4-8'}, 'floors': {}}
for name, cfg in PAGES.items():
    print('•', name)
    reg = REGIONS[name]
    units = {k: [list(to_frame(cfg, x, y)) for x, y in poly] for k, poly in reg['units'].items()}
    cores = [[list(to_frame(cfg, x, y)) for x, y in poly] for poly in reg['cores']]
    geometry['floors'][name] = {
        'image': plan_image(name, cfg),
        'walls': walls_for(name, cfg),
        'units': units,
        'cores': cores,
        'bodyRect': [list(to_frame(cfg, cfg['left'], Y_TOP)), list(to_frame(cfg, cfg['right'], 821))],
    }
    print(f"  {len(geometry['floors'][name]['walls'])} walls, {len(units)} units")
geometry['photos'] = extract_photos()
json.dump(geometry, open(os.path.join(OUT, 'geometry.json'), 'w'), indent=1)
print('✔ assets written to', OUT)
