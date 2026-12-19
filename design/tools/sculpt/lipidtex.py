#!/usr/bin/env python3
"""Повърхност на мастна капка — безшевна текстура за тема absorb, етап 5.

Плътно наредени молекули (клетки на Вороной върху тор): всяка клетка е леко изпъкнала и с малко различен
коралов оттенък. Ползва се и за цвят, и за релеф (bumpMap). Без зелено и жълто: само корал.

Употреба:  python3 design/tools/sculpt/lipidtex.py <out_dir>   →  absorb_fat.webp (512 × 512)
"""
import sys, os
import numpy as np
from scipy.spatial import cKDTree
from scipy import ndimage as ndi
from PIL import Image
N, R = 512, np.random.default_rng(3)
pts = R.random((1100, 2)); tone = R.uniform(0, 1, len(pts))
g = (np.arange(N) + 0.5) / N; X, Y = np.meshgrid(g, g, indexing="ij")
d, i = cKDTree(pts, boxsize=1.0).query(np.stack([X.ravel(), Y.ravel()], 1), k=2)
f1, f2 = d[:, 0].reshape(N, N), d[:, 1].reshape(N, N); cell = i[:, 0].reshape(N, N)
edge = np.clip((f2 - f1) / 0.012, 0, 1)                     # 0 на границата между две молекули
dome = np.clip(1 - (f1 / 0.022) ** 2, 0, 1)                 # изпъкналост на всяка молекула
h = edge * (0.55 + 0.45 * dome)
A, B, C = np.array([1.0, 0.66, 0.52]), np.array([0.97, 0.52, 0.43]), np.array([0.84, 0.40, 0.34])
t = tone[cell][..., None]
img = (A * (1 - t) + B * t) * (0.80 + 0.20 * h[..., None]) * edge[..., None] + C * (1 - edge[..., None])
img = np.clip(ndi.gaussian_filter(img, (0.7, 0.7, 0), mode="wrap"), 0, 1)
out = sys.argv[1]; os.makedirs(out, exist_ok=True)
Image.fromarray(np.round(img * 255).astype(np.uint8)).save(os.path.join(out, "absorb_fat.webp"), quality=84, method=6)
print("готово", N)
