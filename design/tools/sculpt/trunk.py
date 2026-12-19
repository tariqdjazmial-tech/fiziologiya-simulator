#!/usr/bin/env python3
"""Аорта и празна вена с плавно отделящи се клонове — офлайн скулптура за тема exercise, етап 4.

Стволът се стеснява нагоре и завършва като най-горния клон (без сляп край); всеки клон се отделя с плавен преход.
Динамичните части (артериолите, които се разширяват и стесняват) остават в браузъра и започват вътре в клона.
Координати = тези на сцената (AX=−8, VX=8, редове на y 5,4 / 2,1 / −1,3 / −5,1).

Употреба:  python3 design/tools/sculpt/trunk.py <out_dir>   →  trunk.glb
"""
import sys, os
import numpy as np
from scipy import ndimage as ndi
from skimage import measure
import trimesh, fast_simplification
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from glbw import write_glb

out = sys.argv[1]; os.makedirs(out, exist_ok=True)
AX, YB, ROWS = -8.0, -8.2, [5.4, 2.1, -1.3, -5.1]
STEP = 0.032

def smin(a, b, k):
    h = np.clip(0.5 + 0.5 * (b - a) / k, 0, 1); return b + (a - b) * h - k * h * (1 - h)
def catmull(P, n):
    P = np.array(P, float); Q = np.vstack([2 * P[0] - P[1], P, 2 * P[-1] - P[-2]]); o = []
    for i in range(len(P) - 1):
        p0, p1, p2, p3 = Q[i:i + 4]
        for t in np.linspace(0, 1, n, endpoint=False): o.append(0.5 * ((2 * p1) + (-p0 + p2) * t + (2 * p0 - 5 * p1 + 4 * p2 - p3) * t * t + (-p0 + 3 * p1 - 3 * p2 + p3) * t ** 3))
    o.append(P[-1]); return np.array(o)

def vessel(sign, r_trunk, r_br, seed):
    """sign=+1 аорта (клоновете тръгват надясно), −1 вена (огледално). Връща (V, F, N, ao) в координатите на сцената."""
    rng = np.random.default_rng(seed)
    B0 = np.array([-1.3, YB - 2.0, -1.0]); B1 = np.array([3.6, 6.4, 1.0]); n = np.ceil((B1 - B0) / STEP).astype(int)
    D = np.full(n, 9.0, np.float32)
    def capsule(p0, p1, r0, r1, k):
        lo = np.floor((np.minimum(p0, p1) - max(r0, r1) - k - 0.1 - B0) / STEP).astype(int).clip(0); hi = np.ceil((np.maximum(p0, p1) + max(r0, r1) + k + 0.1 - B0) / STEP).astype(int).clip(None, n)
        if (hi <= lo).any(): return
        g = [B0[a] + (np.arange(lo[a], hi[a]) + 0.5) * STEP for a in range(3)]; Xg, Yg, Zg = np.meshgrid(*g, indexing="ij")
        d = p1 - p0; L2 = float(d @ d) + 1e-9
        t = np.clip(((Xg - p0[0]) * d[0] + (Yg - p0[1]) * d[1] + (Zg - p0[2]) * d[2]) / L2, 0, 1)
        dist = np.sqrt((Xg - p0[0] - t * d[0]) ** 2 + (Yg - p0[1] - t * d[1]) ** 2 + (Zg - p0[2] - t * d[2]) ** 2) - (r0 + (r1 - r0) * t)
        sl = tuple(slice(lo[a], hi[a]) for a in range(3)); D[sl] = smin(D[sl], dist.astype(np.float32), k)
    def chain(P, R, k):
        for a in range(len(P) - 1): capsule(P[a], P[a + 1], R[a], R[a + 1], k)
    # ствол (x спрямо оста на съда): влиза отдолу отстрани, върви нагоре с лека извивка и завива в най-горния клон
    ctl = [[3.6, YB - 1.25, 0], [1.9, YB - 1.05, 0], [0.55, YB - 0.2, 0.02], [0.02, YB + 1.5, 0.05], [-0.08, -5.1, 0.0], [0.07, -3.2, -0.06], [-0.05, -1.3, 0.03], [0.06, 0.5, 0.06], [-0.04, 2.1, 0.0], [0.03, 3.7, -0.04], [0.3, 4.85, 0.0], [0.8, 5.3, 0.0], [1.3, 5.4, 0.0]]
    P = catmull(ctl, 14); s = np.linspace(0, 1, len(P)); R = r_trunk * (1.08 - 0.34 * s ** 1.3); R[-20:] = np.linspace(R[-20], r_br, 20)
    chain(P, R, 0.05)
    for y in ROWS[1:]:                                           # клонове: плавен преход от ствола
        i = int(np.argmin(np.abs(P[:, 1] - y))); p0 = P[i].copy()
        Q = catmull([p0 + [0.0, -0.1, 0], p0 + [0.5, -0.02, 0], [0.9, y, 0], [1.3, y, 0]], 8); chain(Q, np.linspace(r_br * 1.5, r_br, len(Q)), 0.3)
    D += 0.012 * ndi.gaussian_filter(rng.standard_normal(n).astype(np.float32), 5) / 0.02 * 0.5
    vol = ndi.gaussian_filter((D < 0).astype(np.float32), 0.8)
    vol[-1] = 0; vol[:, 0] = 0                                    # отворените краища (десният край на клоновете и долният вход) се затварят плоско; скрити са
    V, F, _, _ = measure.marching_cubes(vol, 0.5, spacing=(STEP,) * 3); V += B0 + STEP / 2
    V2, F2 = fast_simplification.simplify(V.astype(np.float32), F.astype(np.int64), target_count=7000, agg=7); print("mc", len(F), "→", len(F2))
    m = trimesh.Trimesh(V2, F2, process=True); trimesh.smoothing.filter_taubin(m, lamb=0.5, nu=-0.53, iterations=6); m.fix_normals()
    Pv = np.asarray(m.vertices).copy(); N = np.asarray(m.vertex_normals).copy()
    occ = ndi.gaussian_filter((D < 0).astype(np.float32), 5.0)
    ao = 1 - np.clip((ndi.map_coordinates(occ, ((Pv + N * 0.15 - B0) / STEP - 0.5).T, order=1, mode="nearest") - 0.18) / 0.5, 0, 1)
    lon = ndi.map_coordinates(ndi.gaussian_filter(rng.standard_normal(n).astype(np.float32), (2, 9, 2)), ((Pv - B0) / STEP - 0.5).T, order=1, mode="nearest"); lon = lon / (np.abs(lon).max() + 1e-9)
    Fc = np.asarray(m.faces).copy()
    if sign < 0: Pv[:, 0] *= -1; N[:, 0] *= -1; Fc = Fc[:, ::-1]
    Pv[:, 0] += sign * AX * 1.0 if sign > 0 else 8.0
    return Pv, Fc, N, ao, lon

Pa, Fa, Na, aoa, la = vessel(+1, 0.60, 0.30, 5)
Pv, Fv, Nv, aov, lv = vessel(-1, 0.70, 0.36, 9)
CA, CV = np.array([0.74, 0.17, 0.19]), np.array([0.19, 0.40, 0.76])
ca = CA[None] * (0.80 + 0.20 * aoa)[:, None] * (1 + 0.06 * la)[:, None]; cv = CV[None] * (0.80 + 0.20 * aov)[:, None] * (1 + 0.06 * lv)[:, None]
P = np.vstack([Pa, Pv]); N = np.vstack([Na, Nv]); F = np.vstack([Fa, Fv + len(Pa)]); col = np.clip(np.vstack([ca, cv]), 0, 1)
rgba = np.concatenate([np.round(col * 255), np.full((len(col), 1), 255)], 1).astype(np.uint8)
write_glb(os.path.join(out, "trunk.glb"), P, N, rgba, F, "trunk")
print("готово", len(P), len(F), P.min(0).round(2), P.max(0).round(2))
