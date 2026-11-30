# Recorta a ilustração do fundo branco e aplica a borda branca de adesivo (die-cut).
# Uso: uv run --with pillow --with numpy --with scipy python scripts/sticker.py entrada.png saida.webp [lado]
import sys
import numpy as np
from PIL import Image
from scipy import ndimage

src, out = sys.argv[1], sys.argv[2]
side = int(sys.argv[3]) if len(sys.argv) > 3 else 384
im = Image.open(src).convert('RGB')
a = np.asarray(im).astype(int)
white = (a.min(axis=2) > 236)
# Fundo = branco conectado às bordas; o branco de dentro (olhos, barriga) fica
lab, _ = ndimage.label(white)
edge = set(np.unique(np.concatenate([lab[0], lab[-1], lab[:, 0], lab[:, -1]]))) - {0}
bg = np.isin(lab, list(edge))
fg = ~bg
fg = ndimage.binary_opening(fg, iterations=2)
# Mantém só os blocos grandes (descarta poeira)
lab2, n = ndimage.label(fg)
sizes = ndimage.sum(fg, lab2, range(1, n + 1))
keep = np.isin(lab2, [i + 1 for i, s in enumerate(sizes) if s > fg.sum() * 0.002])
r = max(8, im.width // 45)
cut = ndimage.binary_dilation(ndimage.binary_closing(keep, iterations=r), iterations=r)
cut = ndimage.binary_fill_holes(cut)
rgba = np.dstack([a, np.zeros(a.shape[:2], int)]).astype(np.uint8)
rgba[..., :3][cut & ~keep] = 255
rgba[..., 3] = (ndimage.gaussian_filter(cut.astype(float), 1.2) * 255).clip(0, 255).astype(np.uint8)
img = Image.fromarray(rgba, 'RGBA')
img = img.crop(img.getbbox())
w, h = img.size
s = max(w, h) + 16
sq = Image.new('RGBA', (s, s), (0, 0, 0, 0))
sq.paste(img, ((s - w) // 2, (s - h) // 2))
sq.resize((side, side), Image.LANCZOS).save(out, quality=86, method=6)
print(out, sq.size)
