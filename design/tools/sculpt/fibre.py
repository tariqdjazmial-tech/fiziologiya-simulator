#!/usr/bin/env python3
"""Скелетно мускулно влакно — текстури за тема exercise (етапи 1, 5, 6).

1) exercise_fibre.webp — надлъжен срез в стил оцветена електронна микрография, безшевен по дължина:
   64 саркомера × 20 миофибрили = 160 × 48 µm. Саркомер 2,5 µm: Z-линия, I-ивица, A-ивица с H-зона и M-линия;
   миофибрилите са леко разместени (не са решетка); между тях — двойки митохондрии при Z-линиите, гликоген,
   липидни капки; под сарколемата — по-едри митохондрии и сплеснати ядра (Guyton & Hall, гл. 6; гл. 85).
   Разположението съвпада с инстансираните митохондрии в exercise-3d.js (ред = k·2,4 µm, Z-линия = k·2,5 µm).
2) exercise_fsurf.webp — повърхност на цяло влакно: набраздеността прозира през сарколемата; безшевна и в двете посоки.

Употреба:  python3 design/tools/sculpt/fibre.py <out_dir>
"""
import sys, os
import numpy as np
from scipy import ndimage as ndi
from PIL import Image

out = sys.argv[1]; os.makedirs(out, exist_ok=True)
c = lambda *v: np.array(v, np.float32)
def nz(shape, sig, seed, mode="wrap"):
    n = ndi.gaussian_filter(np.random.default_rng(seed).standard_normal(shape).astype(np.float32), sig, mode=mode); return n / n.std()

# ───────── 1) надлъжен срез ─────────
NS, NF, SAR, PIT = 64, 20, 2.5, 2.4                 # саркомери в плочката, миофибрили, дължина на саркомера и стъпка на фибрилите (µm)
LX, LY = NS * SAR, NF * PIT                          # 160 × 48 µm
W, H = 2048, 614; sx, sy = W / LX, H / LY            # px/µm
xs = (np.arange(W) + 0.5) / sx; ys = (np.arange(H) + 0.5) / sy
X, Y = np.meshgrid(xs, ys, indexing="ij")
rg = np.random.default_rng(17)
# вълнисти граници между фибрилите (периодично по x)
wav = 0.16 * np.sin(2 * np.pi * X / LX * 3 + Y * 0.21) + 0.10 * np.sin(2 * np.pi * X / LX * 7 + 1.3 + Y * 0.5) + 0.07 * nz((W, H), (60, 3), 1, mode=["wrap", "nearest"])
Yw = Y + wav
j = np.clip(np.floor(Yw / PIT), 0, NF - 1).astype(int); v = Yw / PIT - np.floor(Yw / PIT)
gap = np.minimum(v, 1 - v) * PIT                    # разстояние до границата между два фибрила (µm)
ph = rg.uniform(-0.22, 0.22, NF) + 0.1 * np.sin(np.arange(NF) * 1.7)   # разместване на саркомерите по фибрили
s = ((X + ph[j] + 0.05 * np.sin(2 * np.pi * X / LX * 5 + j)) / SAR) % 1.0
z = np.minimum(s, 1 - s)                             # 0 = Z-линия, 0,5 = M-линия
C_I, C_A, C_H, C_Z, C_M = c(0.91, 0.68, 0.70), c(0.66, 0.25, 0.35), c(0.75, 0.37, 0.45), c(0.40, 0.12, 0.22), c(0.52, 0.17, 0.28)
C_SP, C_MI, C_MID, C_LIP, C_NUC, C_NUD, C_SL = c(0.90, 0.66, 0.67), c(0.74, 0.20, 0.31), c(0.48, 0.10, 0.20), c(1.0, 0.60, 0.50), c(0.60, 0.55, 0.86), c(0.33, 0.27, 0.58), c(0.42, 0.16, 0.28)
def sm(a, e0, e1): return np.clip((a - e0) / (e1 - e0), 0, 1)
wA = sm(z, 0.155, 0.185); wH = sm(z, 0.40, 0.44); wM = sm(z, 0.482, 0.492); wZ = 1 - sm(z, 0.012, 0.022)
img = C_I[None, None] * (1 - wA)[..., None] + C_A * wA[..., None]
img = img * (1 - wH[..., None]) + C_H * wH[..., None]
img = img * (1 - wM[..., None]) + C_M * wM[..., None]
img = img * (1 - wZ[..., None]) + C_Z * wZ[..., None]
fil = nz((W, H), (40, 0.7), 2, mode=["wrap", "nearest"]); grain = nz((W, H), 0.8, 3, mode=["wrap", "nearest"])
img *= (1 + 0.06 * fil + 0.025 * grain)[..., None]                       # нишковиден строеж на миофиламентите
wg = 1 - sm(gap, 0.05, 0.13)                                              # саркоплазма между фибрилите
img = img * (1 - wg[..., None]) + (C_SP * (1 + 0.03 * grain)[..., None]) * wg[..., None]
# гликоген: тъмни зрънца в саркоплазмата и I-ивиците
gl = (nz((W, H), 0.75, 4, mode=["wrap", "nearest"]) > 2.0) & ((wg > 0.5) | (wA < 0.3)); img[gl] = img[gl] * 0.45 + c(0.45, 0.2, 0.36) * 0.55

def oval(cx, cy, a, b, col, edge=None, rot=0.0, ew=0.07):
    """Елипса (µm) с периодично пренасяне по x; edge = по-тъмен контур."""
    r = max(a, b) + 0.3; i0, i1 = int((cx - r) * sx), int((cx + r) * sx) + 1; j0, j1 = max(0, int((cy - r) * sy)), min(H, int((cy + r) * sy) + 1)
    ii = np.arange(i0, i1); xx = (ii + 0.5) / sx - cx; yy = (np.arange(j0, j1) + 0.5) / sy - cy
    XX, YY = np.meshgrid(xx, yy, indexing="ij"); u = XX * np.cos(rot) + YY * np.sin(rot); w = -XX * np.sin(rot) + YY * np.cos(rot)
    d = (np.sqrt((u / a) ** 2 + (w / b) ** 2) - 1) * min(a, b)
    sl = (ii % W)[:, None], np.arange(j0, j1)[None, :]
    if edge is not None:
        wt = np.clip(0.5 - (d - ew) / 0.08, 0, 1)[..., None]; img[sl] = img[sl] * (1 - wt) + edge * wt
    wt = np.clip(0.5 - d / 0.08, 0, 1)[..., None]; img[sl] = img[sl] * (1 - wt) + col * wt

# митохондрии между фибрилите: двойки от двете страни на Z-линията
for row in range(1, NF):
    for k in range(NS):
        for side in (-1, 1):
            if rg.random() < 0.34: continue
            cx = k * SAR + side * (0.44 + rg.uniform(-0.05, 0.08)); cy = row * PIT - 0.16 * np.sin(2 * np.pi * cx / LX * 3 + row * PIT * 0.21) + rg.uniform(-0.06, 0.06)
            a = rg.uniform(0.3, 0.46); oval(cx, cy, a, rg.uniform(0.17, 0.23), C_MI * rg.uniform(0.92, 1.08), C_MID)
            if rg.random() < 0.5: oval(cx, cy, a * 0.55, 0.05, C_MID * 1.25)                     # криста
# липидни капки до митохондриите
for _ in range(34):
    row = rg.integers(1, NF); k = rg.integers(0, NS); oval(k * SAR + rg.choice([-1, 1]) * 1.05, row * PIT + rg.uniform(-0.1, 0.1), 0.3, 0.27, C_LIP, c(0.80, 0.42, 0.36), ew=0.045)
# под сарколемата: по-едри митохондрии на купчинки и сплеснати ядра
for edge_y, sg in ((0.75, 1), (LY - 0.75, -1)):
    for _ in range(46):
        cx = rg.uniform(0, LX); oval(cx, edge_y + rg.uniform(-0.3, 0.45) * sg, rg.uniform(0.5, 0.85), rg.uniform(0.2, 0.3), C_MI * rg.uniform(0.9, 1.06), C_MID, rot=rg.uniform(-0.15, 0.15))
    for k in range(2):
        cx = (k + 0.3 + 0.5 * (sg > 0)) * LX / 2 + rg.uniform(-8, 8); cy = edge_y + 0.95 * sg
        oval(cx, cy, 6.2, 1.35, C_NUC, C_SL, ew=0.1)
        for q in range(9): oval(cx + rg.uniform(-5, 5), cy + rg.choice([-1, 1]) * rg.uniform(0.75, 1.0), rg.uniform(0.5, 1.2), 0.22, C_NUD)   # хетерохроматин по ръба
        oval(cx + rg.uniform(-2, 2), cy, 0.5, 0.42, c(0.24, 0.18, 0.46))                              # ядърце
# сарколема
wsl = 1 - sm(np.minimum(Y, LY - Y), 0.10, 0.22); img = img * (1 - wsl[..., None]) + C_SL * wsl[..., None]
img = np.clip(ndi.gaussian_filter(img, (0.6, 0.6, 0), mode=["wrap", "nearest", "nearest"]), 0, 1)
Image.fromarray(np.round(img.transpose(1, 0, 2)[::-1] * 255).astype(np.uint8)).save(os.path.join(out, "exercise_fibre.webp"), quality=88, method=6)

# ───────── 2) повърхност на цяло влакно ─────────
N = 512; g = (np.arange(N) + 0.5) / N; U, V = np.meshgrid(g, g, indexing="ij")     # U около влакното, V по дължината (32 саркомера)
strip = np.floor(U * 21).astype(int) % 21; php = np.random.default_rng(5).uniform(-0.2, 0.2, 21)
bend = 0.18 * np.sin(2 * np.pi * U * 2 + 2 * np.pi * V) + 0.10 * np.sin(2 * np.pi * U * 5)
s2 = (V * 32 + php[strip] + bend) % 1.0; z2 = np.minimum(s2, 1 - s2)
a2 = sm(z2, 0.13, 0.22); zz = 1 - sm(z2, 0.0, 0.05)
B_I, B_A, B_Z = c(0.86, 0.50, 0.54), c(0.66, 0.25, 0.34), c(0.52, 0.17, 0.27)
im2 = B_I[None, None] * (1 - a2)[..., None] + B_A * a2[..., None]; im2 = im2 * (1 - 0.6 * zz[..., None]) + B_Z * 0.6 * zz[..., None]
edge = np.abs((U * 21) % 1 - 0.5) > 0.44; im2[edge] *= 0.9                                           # бразди между фибрилите
m1, m2 = nz((N, N), 14, 6), nz((N, N), (1.2, 30), 7)
im2 *= (1 + 0.07 * m1 + 0.05 * m2)[..., None]
haze = c(0.80, 0.42, 0.47); im2 = im2 * 0.72 + haze * 0.28                                          # сарколема и ендомизий отгоре: по-нисък контраст
im2 = np.clip(ndi.gaussian_filter(im2, (0.8, 0.8, 0), mode="wrap"), 0, 1)
Image.fromarray(np.round(im2.transpose(1, 0, 2)[::-1] * 255).astype(np.uint8)).save(os.path.join(out, "exercise_fsurf.webp"), quality=84, method=6)
print("готово", W, H, N)
