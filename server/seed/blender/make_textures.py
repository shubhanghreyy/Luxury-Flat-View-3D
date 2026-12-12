"""Procedural tile textures matching the brochure specs (vitrified 600×600 living tiles, 300×300 anti-skid tiles).
    python make_textures.py   (needs numpy + pillow) → textures/vitrified_tile.jpg, textures/antiskid_tile.jpg
Each image covers 1.2 m × 1.2 m (material['tile'] = 1.2)."""
import os
import numpy as np
from PIL import Image, ImageFilter

OUT = os.path.join(os.path.dirname(os.path.abspath(__file__)), 'textures')
N = 1024
rng = np.random.default_rng(42)


def noise(octaves=5, base=4):
    acc = np.zeros((N, N))
    amp = 1.0
    for o in range(octaves):
        n = base * 2 ** o
        small = rng.random((n + 1, n + 1))
        small[-1], small[:, -1] = small[0], small[:, 0]  # tileable
        img = Image.fromarray((small * 255).astype(np.uint8)).resize((N + N // n, N + N // n), Image.BICUBIC)
        acc += amp * (np.asarray(img, float)[:N, :N] / 255)
        amp *= 0.5
    return (acc - acc.min()) / (acc.max() - acc.min())


def tiles(per_side, base_rgb, var, grout_rgb, grout_px, veins=False, speckle=0.0):
    img = np.zeros((N, N, 3))
    t = N // per_side
    yy, xx = np.mgrid[0:N, 0:N]
    for i in range(per_side):
        for j in range(per_side):
            shade = 1 + (rng.random() - 0.5) * var
            n = noise(4, 3)
            tile = np.array(base_rgb, float) * shade * (0.96 + 0.06 * n[..., None])
            if veins:
                v = noise(5, 2)
                w = np.abs(np.sin((xx * 0.004 + yy * 0.0025 + v * 6.0) * np.pi * (1 + rng.random())))
                vein = np.clip(1 - w / 0.035, 0, 1) * (0.5 + 0.5 * noise(3, 4))
                tile = tile * (1 - 0.18 * vein[..., None]) + np.array([150, 140, 128]) * 0.0
            if speckle:
                sp = rng.random((N, N)) < speckle
                tile[sp] *= 0.82
            sl = (slice(i * t, (i + 1) * t), slice(j * t, (j + 1) * t))
            img[sl] = tile[sl]
    g = np.zeros((N, N), bool)
    for k in range(per_side + 1):
        p = k * t
        g[max(0, p - grout_px // 2):p + grout_px - grout_px // 2, :] = True
        g[:, max(0, p - grout_px // 2):p + grout_px - grout_px // 2] = True
    img[g] = grout_rgb
    return Image.fromarray(np.clip(img, 0, 255).astype(np.uint8)).filter(ImageFilter.GaussianBlur(0.6))


tiles(2, (236, 230, 220), 0.03, (196, 188, 176), 4, veins=True).save(os.path.join(OUT, 'vitrified_tile.jpg'), quality=90)
tiles(4, (214, 210, 202), 0.05, (170, 165, 156), 4, speckle=0.06).save(os.path.join(OUT, 'antiskid_tile.jpg'), quality=90)
print('ok')
