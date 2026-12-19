#!/usr/bin/env python3
"""Срез на алвеоларната стена за темата surfact (етап 3: пневмоцит II тип).

1 единица = 2 µm. Отгоре е въздухът на алвеолата, отдолу — съседната алвеола. В преградата има два капиляра (ос z);
над левия бариерата въздух–кръв е тънка (≈ 0,5 µm), вдясно стои кубична клетка II тип с микровилуси.
Предната страна (z = +3) е срезът: оцветен по тъкани (епител, интерстициум, ендотел).
Части: sept (преграда), t2 (тяло на клетката II тип — браузърът го прави полупрозрачно, вътре са ламеларните телца),
nuc (ядра), hypo (горната повърхност на течния слой).

Употреба:  python3 design/tools/sculpt/surf_wall.py <out_dir>   →  surf_wall.glb, surf_wall.json
"""
import sys, os, json
import numpy as np
from scipy import ndimage as ndi
from skimage import measure
import trimesh, fast_simplification
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from glbw import write_glb_multi

out = sys.argv[1]; os.makedirs(out, exist_ok=True)
rng = np.random.default_rng(3)
STEP = 0.05
B0 = np.array([-8.0, -3.6, -3.0]); B1 = np.array([8.0, 3.6, 3.0])
gx, gy, gz = [np.arange(B0[i] + STEP / 2, B1[i], STEP, dtype=np.float32) for i in range(3)]
X, Y, Z = np.meshgrid(gx, gy, gz, indexing="ij"); print("решетка", X.shape, X.size / 1e6, "M")
def smin(a, b, k):
    h = np.clip(0.5 + 0.5 * (b - a) / k, 0, 1); return b * (1 - h) + a * h - k * h * (1 - h)
def smax(a, b, k): return -smin(-a, -b, k)
CAP = [(-3.0, -1.35, 1.75), (5.6, -1.5, 1.6)]               # капиляри: x, y, радиус на лумена
T2 = np.array([1.7, 0.75, 0.2]); T2R = np.array([2.5, 1.65, 2.4])  # клетка II тип: център и полуоси
# повърхности на преградата: горна (към въздуха) и долна; издуват се над капилярите
top = np.full(X.shape, 0.0, np.float32); bot = np.full(X.shape, -2.7, np.float32)
und = 0.08 * np.sin(X * 0.9 + 0.5) * np.sin(Z * 0.7) + 0.05 * np.sin(X * 2.1 + Z * 1.3)
top = top + und; bot = bot + und * 0.8
sept = smax(Y - top, bot - Y, 0.15)                          # < 0 вътре в преградата
for (cx, cy, r) in CAP:
    d = np.sqrt((X - cx) ** 2 + (Y - cy) ** 2) - (r + 0.28)  # стена на капиляра (ендотел + бариера)
    sept = smin(sept, d, 0.6)
lumen = np.full(X.shape, 1e3, np.float32)
for (cx, cy, r) in CAP: lumen = np.minimum(lumen, np.sqrt((X - cx) ** 2 + (Y - cy) ** 2) - r)
sept = smax(sept, -lumen, 0.05)
# ядро на клетка I тип: плоска издутина над левия край; ядро на ендотела в стената на десния капиляр
n1 = np.sqrt(((X + 6.2) / 1.5) ** 2 + ((Y - 0.05) / 0.42) ** 2 + ((Z + 0.6) / 1.1) ** 2) - 1
sept = smin(sept, n1 * 0.4, 0.25)
# клетка II тип: кубично-заоблено тяло, стъпило върху преградата, микровилуси по върха
q = (np.stack([X, Y, Z], -1) - T2) / T2R
cell = (np.sqrt((q ** 4).sum(-1)) ** 0.5 - 1) * 1.6            # суперелипсоид (по-кубичен)
mv = np.full(X.shape, 1e3, np.float32)
for i in range(70):
    a = rng.uniform(0, 2 * np.pi); rr = np.sqrt(rng.uniform(0, 0.8))
    px, pz = T2[0] + rr * np.cos(a) * T2R[0] * 0.9, T2[2] + rr * np.sin(a) * T2R[2] * 0.9
    yb = T2[1] + T2R[1] * (1 - rr ** 4) ** 0.25 - 0.15; h = rng.uniform(0.28, 0.42)
    d = np.sqrt((X - px) ** 2 + (Z - pz) ** 2) - 0.07
    d = np.maximum(d, np.maximum(yb - Y, Y - (yb + h)))
    mv = np.minimum(mv, d)
cell = smin(cell, mv, 0.05)
cell = smax(cell, -(Y - (top - 0.25)), 0.05)                   # основата влиза леко в преградата
nuc2 = np.sqrt(((X - T2[0] + 0.4) / 0.95) ** 2 + ((Y - T2[1] + 0.35) / 0.8) ** 2 + ((Z - T2[2]) / 0.95) ** 2) - 1
# течен слой (хипофаза): горната му повърхност е на ≈ 0,1–0,2 µm над епитела; над клетката II тип е по-тънък
env = smin(sept, cell, 0.3)
hypo = env - 0.22
hypo = np.maximum(hypo, -(Y + 0.6))                            # само откъм въздуха
def surf(F, tris, name):
    v, f, nn, _ = measure.marching_cubes(F, 0.0, spacing=(STEP, STEP, STEP)); v = v + B0 + STEP / 2
    m = trimesh.Trimesh(v, f, process=True); cc = m.split(only_watertight=False)
    m = trimesh.util.concatenate([c for c in cc if len(c.faces) > 200])
    trimesh.smoothing.filter_taubin(m, lamb=0.5, nu=-0.53, iterations=6)
    P, Fi = fast_simplification.simplify(np.asarray(m.vertices, "f4"), np.asarray(m.faces, "i4"), target_reduction=max(0, 1 - tris / len(m.faces)))
    mm = trimesh.Trimesh(P, Fi, process=False); print(name, len(Fi)); return P, np.asarray(mm.vertex_normals), Fi, mm
# преградата — без обема на клетката II тип (тя е отделна част); затворена с кутия, за да има срез отпред и отстрани
BOX = np.maximum(np.abs(X) - 7.85, np.abs(Z) - 2.9)
sept_only = np.maximum(smax(sept, -cell, 0.02), BOX)
P, N, F, mm = surf(sept_only, 30000, "sept")
# цветове на преградата: срез (z ≈ +3) по тъкани; горната повърхност — епител
yy, xx, zz = P[:, 1], P[:, 0], P[:, 2]
dl = np.min([np.sqrt((xx - c[0]) ** 2 + (yy - c[1]) ** 2) - c[2] for c in CAP], axis=0)
epi = np.array([0.93, 0.70, 0.74]); inter = np.array([0.78, 0.46, 0.52]); endo = np.array([0.80, 0.30, 0.36]); cutc = np.array([0.86, 0.56, 0.62])
col = np.tile(inter, (len(P), 1))
ttop = np.clip(1 - (np.interp(xx, gx, np.zeros_like(gx)) - yy) / 0.35, 0, 1)
col = col * (1 - ttop[:, None]) + epi * ttop[:, None]
tb = np.clip(1 - (yy - (-2.7)) / 0.35, 0, 1); col = col * (1 - tb[:, None]) + epi * tb[:, None]
te = np.clip(1 - dl / 0.3, 0, 1); col = col * (1 - te[:, None]) + endo * te[:, None]
front = zz > 2.8
col[front] = col[front] * 0.75 + cutc * 0.25
noise = 0.93 + 0.07 * np.sin(xx * 3.1) * np.sin(zz * 2.7 + 1) * np.sin(yy * 4.3)
col = col * noise[:, None]
A = mm.vertex_adjacency_graph; nb = [list(A.neighbors(i)) for i in range(len(P))]
for _ in range(2): col = np.array([0.5 * col[i] + 0.5 * col[q].mean(0) if q else col[i] for i, q in enumerate(nb)])
parts = [("sept", P, N, np.c_[np.clip(col * 255, 0, 255), np.full(len(P), 255)], F)]
P, N, F, mm = surf(cell, 14000, "t2")
c2 = np.array([0.95, 0.74, 0.78]) * (0.92 + 0.08 * np.sin(P[:, 0] * 5) * np.sin(P[:, 2] * 4))[:, None]
parts.append(("t2", P, N, np.c_[np.clip(c2 * 255, 0, 255), np.full(len(P), 255)], F))
nucs = np.minimum(nuc2, n1)
for (cx, cy, r) in CAP[1:]:
    nucs = np.minimum(nucs, np.sqrt(((X - cx - 0.4) / 0.9) ** 2 + ((Y - (cy - r - 0.14)) / 0.22) ** 2 + ((Z + 1.0) / 1.2) ** 2) - 1)
P, N, F, mm = surf(nucs * 0.5, 5000, "nuc")
cn = np.array([0.42, 0.33, 0.62])
parts.append(("nuc", P, N, np.c_[np.tile(cn * 255, (len(P), 1)), np.full(len(P), 255)], F))
P, N, F, mm = surf(np.maximum(smax(hypo, -(hypo + 0.06), 0.01), BOX), 14000, "hypo")
ch = np.array([0.75, 0.86, 0.98])
parts.append(("hypo", P, N, np.c_[np.tile(ch * 255, (len(P), 1)), np.full(len(P), 255)], F))
write_glb_multi(os.path.join(out, "surf_wall.glb"), parts)
json.dump({"unit_um": 2, "cap": CAP, "t2": T2.tolist(), "t2r": T2R.tolist(), "bbox": [B0.tolist(), B1.tolist()]}, open(os.path.join(out, "surf_wall.json"), "w"))
print("готово", os.path.getsize(os.path.join(out, "surf_wall.glb")) // 1024, "KB")
