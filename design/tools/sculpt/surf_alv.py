# Ацинус за темата surfact: „Alveoli Model“ (odesypt, Sketchfab bb1526fdcd204973ba5128b948eefc26, CC BY 4.0).
# Текстурата се пече във вершинни цветове, мрежата се олекотява, кремавото става розово (правило: без кремаво/жълто),
# частите се делят по цвят: tissue (бронхиола и алвеоли), art (артериоли и капиляри), vein (венули).
#   python3 -I design/tools/sculpt/surf_alv.py <alv.glb> <out_dir>
import sys, os, json, warnings, numpy as np, trimesh, colorsys
from scipy.spatial import cKDTree
warnings.simplefilter('ignore')
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import glbw, fast_simplification
src, out = sys.argv[1], sys.argv[2]
TARGET = int(os.environ.get('TRIS', 72000))
sc = trimesh.load(src)
Vs, Fs, Cs, off = [], [], [], 0
for n, g in sc.geometry.items():
    T = sc.graph.get(sc.graph.geometry_nodes[n][0])[0]
    v = trimesh.transform_points(g.vertices, T); c = g.visual.to_color().vertex_colors[:, :3].astype(float)
    Vs.append(v); Fs.append(g.faces + off); Cs.append(c); off += len(v)
V = np.vstack(Vs); F = np.vstack(Fs); C = np.vstack(Cs)
m = trimesh.Trimesh(V, F, process=False); m.merge_vertices(); m.remove_unreferenced_vertices()
kd0 = cKDTree(V)
print('изходни триъгълници', len(m.faces))
P, Fi = fast_simplification.simplify(np.asarray(m.vertices, 'f4'), np.asarray(m.faces, 'i4'), target_reduction=1 - TARGET / len(m.faces))
d, ix = kd0.query(P, k=4); w = 1 / (d + 1e-6); col = (C[ix] * w[..., None]).sum(1) / w.sum(1)[:, None]
mm = trimesh.Trimesh(P, Fi, process=False)
# изглаждане на цвета по съседи (текстурата има шум и шевове)
A = mm.vertex_adjacency_graph
nb = [list(A.neighbors(i)) for i in range(len(P))]
for _ in range(2): col = np.array([0.5 * col[i] + 0.5 * col[n].mean(0) if n else col[i] for i, n in enumerate(nb)])
hsv = np.array([colorsys.rgb_to_hsv(*(c / 255)) for c in col])
h, s, vv = hsv[:, 0], hsv[:, 1], hsv[:, 2]
blue = (h > 0.5) & (h < 0.75) & (s > 0.18)
red = (~blue) & ((h < 0.04) | (h > 0.93)) & (s > 0.5) & (vv < 0.8)
# клас по лице (мнозинство), после свързани компоненти без смесване
cls = np.zeros(len(P), int); cls[red] = 1; cls[blue] = 2
fc = np.array([np.bincount(cls[f], minlength=3).argmax() for f in Fi])
lum = vv
newc = np.zeros((len(P), 3))
# тъкан: розова стена; по-наситените петна в текстурата са капилярите → по-червено
t = np.clip((s - 0.12) / 0.35, 0, 1)[:, None]
wall = np.array([0.88, 0.60, 0.64]); capc = np.array([0.80, 0.30, 0.34])
newc[:] = (0.50 + 0.50 * lum[:, None]) * ((1 - t) * wall + t * capc) * 255
art = np.array([0.78, 0.16, 0.20]); vein = np.array([0.32, 0.44, 0.80])
newc[cls == 1] = ((0.55 + 0.45 * lum[cls == 1, None]) * art * 255)
newc[cls == 2] = ((0.55 + 0.45 * lum[cls == 2, None]) * vein * 255)
# рамка: център в средата, най-дългата ос по y; 1 единица = 0,1 mm
c0 = (P.max(0) + P.min(0)) / 2; P = P - c0
ext = P.max(0) - P.min(0); print('размер', ext.round(3))
S = 10 / ext.max(); P = P * S
# торбичките (центрове от k-means на тъканта): алфа = номер·64 + тегло·63 → браузърът ги свива поотделно (ателектаза)
SAC = np.array([[2.08, 2.99, -0.21], [3.43, 0.14, -0.29], [1.84, -3.03, 0.31]])
dd = np.linalg.norm(P[:, None, :] - SAC[None], axis=2); kk = dd.argmin(1); dm = dd.min(1)
x = np.clip((dm - 1.3) / (2.4 - 1.3), 0, 1); wgt = 1 - x * x * (3 - 2 * x)
alpha = np.where(wgt > 0.02, (kk + 1) * 64 + np.round(wgt * 63), 0).astype(int)
parts = []
for k, name in enumerate(['tissue', 'art', 'vein']):
    sel = np.where(fc == k)[0]
    if not len(sel): continue
    ff = Fi[sel]; u, inv = np.unique(ff, return_inverse=True); sub = trimesh.Trimesh(P[u], inv.reshape(-1, 3), process=False)
    NN = np.asarray(sub.vertex_normals); cc = np.c_[np.clip(newc[u], 0, 255), alpha[u]]
    # части над 65535 върха се режат по x
    if len(u) < 65536: parts.append((name, P[u], NN, cc, inv.reshape(-1, 3))); print(name, len(sel), 'триъгълника'); continue
    xs = P[u][inv.reshape(-1, 3)].mean(1)[:, 0]; cut = np.median(xs)
    for j, mk in enumerate([xs < cut, xs >= cut]):
        f2 = inv.reshape(-1, 3)[mk]; u2, i2 = np.unique(f2, return_inverse=True)
        parts.append((f'{name}{j}', P[u][u2], NN[u2], cc[u2], i2.reshape(-1, 3))); print(f'{name}{j}', mk.sum(), 'триъгълника')
os.makedirs(out, exist_ok=True)
glbw.write_glb_multi(os.path.join(out, 'surf_acinus.glb'), parts)
json.dump({'scale_units_per_model': float(S), 'bbox': [P.min(0).tolist(), P.max(0).tolist()]}, open(os.path.join(out, 'surf_acinus.json'), 'w'))
print('готово', os.path.getsize(os.path.join(out, 'surf_acinus.glb')) // 1024, 'KB')
