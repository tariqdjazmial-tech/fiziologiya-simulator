#!/usr/bin/env python3
"""Единична алвеола за темата surfact (етапи 2 и 5: опитът с двата мехура).

Тънка стена (междуалвеоларна преграда) с капилярна мрежа отвън, устие отдолу към алвеоларния ход,
изрязан прозорец отпред (+z), за да се вижда вътрешната повърхност и филмът сърфактант.
Радиусът на кухината е 1; браузърът мащабира модела по r от модела (µm).

Употреба:  python3 design/tools/sculpt/surf_alv1.py <out_dir>   →  surf_alv.glb
"""
import sys, os
import numpy as np
from scipy import ndimage as ndi
from skimage import measure
import trimesh, fast_simplification
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from glbw import write_glb_multi

out = sys.argv[1]; os.makedirs(out, exist_ok=True)
rng = np.random.default_rng(7)
STEP = 0.016; B = 1.32
g = np.arange(-B, B + 1e-6, STEP, dtype=np.float32); n = len(g); print("решетка", n, n ** 3 / 1e6, "M")
X, Y, Z = np.meshgrid(g, g, g, indexing="ij"); R = np.sqrt(X * X + Y * Y + Z * Z) + 1e-6
# стена: леко неравна сфера (съседните алвеоли я притискат на плоски фасети)
U = np.stack([X, Y, Z], -1) / R[..., None]
fac = rng.normal(size=(14, 3)); fac /= np.linalg.norm(fac, axis=1, keepdims=True)
press = np.zeros_like(R)
for d in fac:
    c = U @ d.astype(np.float32); press += np.clip(c - 0.86, 0, None) * 0.55          # плоски фасети към съседите
rin = 1.0 - press
th = 0.07
wall = np.abs(R - (rin + th / 2)) - th / 2
# капиляри: ребра на сферична диаграма на Вороной (точки на Фибоначи) → тръбички по външната повърхност
N = 120; k = np.arange(N) + 0.5; phi = np.arccos(1 - 2 * k / N); tt = np.pi * (1 + 5 ** 0.5) * k
P = np.c_[np.cos(tt) * np.sin(phi), np.sin(tt) * np.sin(phi), np.cos(phi)] + rng.normal(0, 0.06, (N, 3)); P /= np.linalg.norm(P, axis=1, keepdims=True)
cs = (U.reshape(-1, 3) @ P.T.astype(np.float32))
s2 = np.sort(cs, axis=1); edge = (s2[:, -1] - s2[:, -2]).reshape(R.shape)           # близо до 0 по ръба между две клетки
rc = rin + th + 0.022
cap = np.sqrt((R - rc) ** 2 + (edge * 2.0) ** 2) - 0.03
# кръвоносна мрежа + стена; устие отдолу (кръг към хода) и прозорец отпред
sm = 0.025
h = np.clip(0.5 + 0.5 * (cap - wall) / sm, 0, 1); body = cap * (1 - h) + wall * h - sm * h * (1 - h)
mouth = 0.34 - np.sqrt(X * X + Z * Z)                     # отвор надолу: цилиндър по -y
body = np.maximum(body, np.where(Y < 0, mouth, -1))
neck = np.maximum(np.abs(np.sqrt(X * X + Z * Z) - 0.39) - 0.05, np.maximum(Y + 1.32, -Y - 0.86))  # къс ход надолу
body = np.minimum(body, neck)
win = np.maximum(0.5 - (Z / R), -R + 0.2)                  # прозорец отпред: махаме капачето с z/R > 0,5
win = (Z / R - 0.52 + 0.04 * np.sin(np.arctan2(Y, X) * 5)) * 0.6
body = np.maximum(body, win)
body = ndi.gaussian_filter(body, 0.7)
v, f, nn, _ = measure.marching_cubes(body, 0.0, spacing=(STEP, STEP, STEP))
v = v - B
m = trimesh.Trimesh(v, f, process=True)
cc = m.split(only_watertight=False); m = max(cc, key=lambda q: len(q.faces))
trimesh.smoothing.filter_taubin(m, lamb=0.5, nu=-0.53, iterations=8)
print("тр.", len(m.faces))
P2, F2 = fast_simplification.simplify(np.asarray(m.vertices, "f4"), np.asarray(m.faces, "i4"), target_reduction=1 - 26000 / len(m.faces))
mm = trimesh.Trimesh(P2, F2, process=False); NN = np.asarray(mm.vertex_normals)
# цветове: капиляр (по-далеч от центъра от стената) — червено; стена — розово; срезът на прозореца — по-светло
Rv = np.linalg.norm(P2, axis=1); U2 = P2 / Rv[:, None]
pv = np.zeros(len(P2))
for d in fac: pv += np.clip(U2 @ d - 0.86, 0, None) * 0.55
rin2 = 1.0 - pv
tcap = np.clip((Rv - (rin2 + th - 0.004)) / 0.03, 0, 1)[:, None]
cut = np.abs(P2[:, 2] / Rv - 0.52) < 0.05
wallc = np.array([0.90, 0.62, 0.66]); capc = np.array([0.74, 0.16, 0.22]); cutc = np.array([0.96, 0.78, 0.80])
noise = 0.92 + 0.08 * np.sin(P2[:, 0] * 23) * np.sin(P2[:, 1] * 19 + 1) * np.sin(P2[:, 2] * 17)
col = (tcap * capc + (1 - tcap) * wallc) * noise[:, None]
col[cut & (tcap[:, 0] < 0.5)] = cutc
A = mm.vertex_adjacency_graph; nb = [list(A.neighbors(i)) for i in range(len(P2))]
for _ in range(3): col = np.array([0.5 * col[i] + 0.5 * col[q].mean(0) if q else col[i] for i, q in enumerate(nb)])
col = np.c_[np.clip(col * 255, 0, 255), np.full(len(P2), 255)]
write_glb_multi(os.path.join(out, "surf_alv.glb"), [("alv", P2, NN, col, F2)])
print("готово", os.path.getsize(os.path.join(out, "surf_alv.glb")) // 1024, "KB")
