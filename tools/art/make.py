# Draws the three paper textures the pages use.   python tools/art/make.py     (numpy, scipy, Pillow)
import os
import numpy as np
from PIL import Image, ImageDraw
from scipy.ndimage import gaussian_filter as blur, zoom

OUT = os.path.join(os.path.dirname(__file__), "..", "..", "public", "art")
r = np.random.default_rng(2)

def grain(n=256):
    g = blur(r.normal(0, 1, (n, n)), .6, mode="wrap"); g /= g.std()
    a = np.dstack([np.where(g > 0, 255, 0)] * 3 + [np.clip(np.round(abs(g) * 4) * 2.2, 0, 34)])
    Image.fromarray(a.astype("uint8")).save(f"{OUT}/grain.webp", lossless=True, quality=100, method=6)
def specks(n=640):
    im = Image.new("RGBA", (n, n), (0, 0, 0, 0)); d = ImageDraw.Draw(im)
    for _ in range(130):
        x, y = r.uniform(8, n - 8, 2); s = r.exponential(.55) + .45; k = r.random()
        if k < .82: d.ellipse([x - s, y - s * .8, x + s, y + s * .8], fill=(70, 50, 30, int(r.uniform(20, 70))) if k < .75 else (255, 255, 255, 150))
        else:
            a = r.uniform(0, 6.28); L = r.uniform(4, 10); d.line([(x, y), (x + np.cos(a) * L, y + np.sin(a) * L)], fill=(90, 66, 40, 60), width=1)
    im.quantize(48).save(f"{OUT}/specks.png", optimize=True)
def folds(w=700, h=900):
    """Creases of a large sheet: planes that meet at soft edges."""
    q = np.random.default_rng(12); y, x = np.mgrid[0:h, 0:w]; a = np.zeros((h, w))
    for _ in range(9):
        t = q.uniform(0, 3.14); c = q.uniform(-.1, 1.1) * 800; dist = x * np.cos(t) + y * np.sin(t) - c
        a += np.where(dist > 0, np.exp(-dist / q.uniform(90, 230)), 0) * q.uniform(-.5, .9)
    a = blur(a, 1.2); a = (a - a.min()) / (a.max() - a.min())
    rgba = np.dstack([np.zeros((h, w, 3)), a * .5]); Image.fromarray((rgba * 255).astype("uint8")).save(f"{OUT}/folds.webp", quality=82, method=6)
grain(); specks(); folds()
