#!/usr/bin/env python3
"""Капилярно легло между артериола и венула — офлайн скулптура за тема exercise, етап 4.

Обемно поле: 11 капиляра по същата формула, по която вървят частиците в exercise-3d.js
(y = dy·sin(πf)^0.55, z = 1,2·dz·sin(πf)^0.8), слети плавно при артериолата и венулата, с напречни връзки.
Цвят по върхове: артериална кръв → венозна по дължината. Едно легло се ползва за четирите органа (мащаб по y).

Употреба:  python3 design/tools/sculpt/capbed.py <out_dir>   →  capbed.glb + capbed.json (dy, dz на капилярите)
"""
import sys, os, json
import numpy as np
from scipy import ndimage as ndi
from skimage import measure
import trimesh, fast_simplification
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from glbw import write_glb

out = sys.argv[1]; os.makedirs(out, exist_ok=True)
rng = np.random.default_rng(23)
X1, X2, HB, NC = -3.4, 3.4, 1.9, 11
caps = []
for j in range(NC):
    f = (j / (NC - 1) * 2 - 1) * (0.86 + 0.14 * rng.random()); caps.append((f * HB, (rng.random() - 0.5) * 1.5 * (1 - abs(f) * 0.4)))
STEP = 0.022; B0 = np.array([-3.75, -2.25, -1.2]); B1 = np.array([3.75, 2.25, 1.2])
n = np.ceil((B1 - B0) / STEP).astype(int); print("решетка", n, n.prod() / 1e6, "M")
D = np.full(n, 9.0, np.float32)
def smin(a, b, k):
    h = np.clip(0.5 + 0.5 * (b - a) / k, 0, 1); return b + (a - b) * h - k * h * (1 - h)
def capsule(p0, p1, r0, r1, k=0.06):
    """Конусовидна капсула между две точки; слива се плавно с полето (само в местния прозорец)."""
    lo = np.floor((np.minimum(p0, p1) - max(r0, r1) - 0.2 - B0) / STEP).astype(int).clip(0); hi = np.ceil((np.maximum(p0, p1) + max(r0, r1) + 0.2 - B0) / STEP).astype(int).clip(None, n)
    if (hi <= lo).any(): return
    g = [B0[a] + (np.arange(lo[a], hi[a]) + 0.5) * STEP for a in range(3)]; Xg, Yg, Zg = np.meshgrid(*g, indexing="ij")
    d = p1 - p0; L2 = float(d @ d) + 1e-9
    t = np.clip(((Xg - p0[0]) * d[0] + (Yg - p0[1]) * d[1] + (Zg - p0[2]) * d[2]) / L2, 0, 1)
    dist = np.sqrt((Xg - p0[0] - t * d[0]) ** 2 + (Yg - p0[1] - t * d[1]) ** 2 + (Zg - p0[2] - t * d[2]) ** 2) - (r0 + (r1 - r0) * t)
    sl = tuple(slice(lo[a], hi[a]) for a in range(3)); D[sl] = smin(D[sl], dist.astype(np.float32), k)
def pt(dy, dz, f):
    b = np.sin(np.pi * f); return np.array([X1 + f * (X2 - X1), dy * b ** 0.55, 1.2 * dz * b ** 0.8])
def rad(f): return 0.062 + 0.10 * np.exp(-f / 0.05) + 0.2 * np.exp(-(1 - f) / 0.05)
fs = np.linspace(0.0, 1.0, 90)
for (dy, dz) in caps:
    wob = rng.uniform(0, 6.28)
    P = [pt(dy, dz, f) + np.array([0, 0.06 * np.sin(f * 19 + wob) + 0.03 * np.sin(f * 43 + wob * 2), 0.05 * np.cos(f * 15 + wob)]) * np.sin(np.pi * f) for f in fs]
    for a in range(len(fs) - 1): capsule(P[a], P[a + 1], rad(fs[a]), rad(fs[a + 1]))
for j in range(0, NC - 1):                                    # напречни връзки между съседни капиляри
    for q in range(2):
        f = rng.uniform(0.18, 0.82); a0 = pt(*caps[j], f); a1 = pt(*caps[j + 1], f + rng.uniform(-0.09, 0.09)); mid = (a0 + a1) / 2 + np.array([rng.uniform(-0.16, 0.16), 0, rng.uniform(-0.1, 0.1)])
        for u in np.linspace(0, 1, 9)[:-1]:
            q0 = (1 - u) ** 2 * a0 + 2 * u * (1 - u) * mid + u * u * a1; u2 = u + 0.125; q1 = (1 - u2) ** 2 * a0 + 2 * u2 * (1 - u2) * mid + u2 * u2 * a1; capsule(q0, q1, 0.05, 0.05, 0.05)
capsule(np.array([X1 - 0.3, 0, 0]), np.array([X1 + 0.12, 0, 0]), 0.17, 0.17); capsule(np.array([X2 - 0.12, 0, 0]), np.array([X2 + 0.3, 0, 0]), 0.28, 0.32)
g = [B0[a] + (np.arange(n[a]) + 0.5) * STEP for a in range(3)]
D += 0.006 * ndi.gaussian_filter(rng.standard_normal(n).astype(np.float32), 2.5) / 0.05
vol = ndi.gaussian_filter((D < 0).astype(np.float32), 0.7)
V, F, _, _ = measure.marching_cubes(vol, 0.5, spacing=(STEP,) * 3); V += B0 + STEP / 2
print("mc", len(V), len(F))
V2, F2 = fast_simplification.simplify(V.astype(np.float32), F.astype(np.int64), target_count=26000, agg=3)
m = trimesh.Trimesh(V2, F2, process=True); trimesh.smoothing.filter_taubin(m, lamb=0.5, nu=-0.53, iterations=4); m.fix_normals()
P = np.asarray(m.vertices); N = np.asarray(m.vertex_normals)
t = np.clip((P[:, 0] - X1) / (X2 - X1), 0, 1); t = t * t * (3 - 2 * t)
A, M, B = np.array([0.86, 0.20, 0.22]), np.array([0.80, 0.42, 0.62]), np.array([0.34, 0.45, 0.86])   # артериална → смесена → венозна (sRGB)
col = np.where(t[:, None] < 0.5, A + (M - A) * (t[:, None] * 2), M + (B - M) * (t[:, None] * 2 - 1))
occ = ndi.gaussian_filter((D < 0).astype(np.float32), 4.0)
ao = 1 - np.clip(ndi.map_coordinates(occ, ((P + N * 0.08 - B0) / STEP - 0.5).T, order=1, mode="nearest") / 0.5, 0, 1)
col = np.clip(col * (0.74 + 0.26 * ao)[:, None], 0, 1)
rgba = np.concatenate([np.round(col * 255), np.full((len(col), 1), 255)], 1).astype(np.uint8)
write_glb(os.path.join(out, "capbed.glb"), P, N, rgba, np.asarray(m.faces), "capbed")
json.dump({"hb": HB, "caps": [[round(a / HB, 4), round(b, 4)] for a, b in caps]}, open(os.path.join(out, "capbed.json"), "w"))
print("готово", len(P), len(m.faces), json.dumps([[round(a / HB, 3), round(b, 3)] for a, b in caps]))
