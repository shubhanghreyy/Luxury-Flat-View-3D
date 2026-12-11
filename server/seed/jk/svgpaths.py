"""Minimal parser for pdftocairo SVG output: returns filled straight-edged polygons (walls)."""
import re

NUM = r'-?\d*\.?\d+(?:[eE][-+]?\d+)?'


def parse_matrix(t):
    if not t:
        return (1, 0, 0, 1, 0, 0)
    m = re.search(r'matrix\(([^)]+)\)', t)
    if not m:
        return (1, 0, 0, 1, 0, 0)
    return tuple(float(v) for v in re.split(r'[ ,]+', m.group(1).strip()))


def apply(mx, x, y):
    a, b, c, d, e, f = mx
    return (a * x + c * y + e, b * x + d * y + f)


def subpaths(d):
    """Split a path 'd' into subpaths. Returns list of (points, has_curve)."""
    toks = re.findall(r'[MLCZHVmlczhv]|' + NUM, d)
    out, cur, curve, i, cmd = [], [], False, 0, None
    x = y = 0.0
    while i < len(toks):
        t = toks[i]
        if re.match(r'[A-Za-z]', t):
            cmd = t
            i += 1
            if cmd in 'Zz':
                if cur:
                    out.append((cur, curve))
                cur, curve = [], False
            continue
        if cmd == 'M':
            if cur:
                out.append((cur, curve))
            x, y = float(toks[i]), float(toks[i + 1]); i += 2
            cur, curve = [(x, y)], False
            cmd = 'L'
        elif cmd == 'L':
            x, y = float(toks[i]), float(toks[i + 1]); i += 2
            cur.append((x, y))
        elif cmd == 'H':
            x = float(toks[i]); i += 1; cur.append((x, y))
        elif cmd == 'V':
            y = float(toks[i]); i += 1; cur.append((x, y))
        elif cmd == 'C':
            x, y = float(toks[i + 4]), float(toks[i + 5]); i += 6
            cur.append((x, y)); curve = True
        else:
            i += 1
    if cur:
        out.append((cur, curve))
    return out


def area(pts):
    s = 0.0
    for i in range(len(pts)):
        x1, y1 = pts[i]; x2, y2 = pts[(i + 1) % len(pts)]
        s += x1 * y2 - x2 * y1
    return abs(s) / 2


def dark_polygons(svg_text, fill_prefix='rgb(16.862488%'):
    body = svg_text[svg_text.index('</defs>'):] if '</defs>' in svg_text else svg_text
    polys = []
    for m in re.finditer(r'<path([^>]*?)\sd="([^"]+)"([^>]*)/?>', body):
        attrs = m.group(1) + m.group(3)
        fm = re.search(r'fill="([^"]+)"', attrs)
        if not fm or not fm.group(1).startswith(fill_prefix):
            continue
        mx = parse_matrix((re.search(r'transform="([^"]+)"', attrs) or [None, None])[1])
        for pts, curve in subpaths(m.group(2)):
            if curve or len(pts) < 3:
                continue
            polys.append([apply(mx, x, y) for x, y in pts])
    return polys
