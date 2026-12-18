# -*- coding: utf-8 -*-
"""leuk_node — лимфен възел в срез (1 единица ≈ 0,6 mm; възелът е ≈ 12 × 8 mm).
   Части: cap (капсула с хилус, предната половина е отрязана), cortex (кора под синуса),
          foll (фоликули с герминативни центрове), med (медуларни синуси и връзки), vas (артерия и вена на хилуса),
          aff (аферентни лимфни съдове отгоре).
   Употреба:  python3 design/tools/sculpt/leuk_node.py <out_dir>   →  leuk_node.glb
"""
import os, sys
import numpy as np
from scipy import ndimage as ndi
from skimage import measure
import trimesh, fast_simplification
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from glbw import write_glb_multi

out = sys.argv[1]; os.makedirs(out, exist_ok=True)
STEP = 0.055
gx = np.arange(-5.6, 5.6 + 1e-6, STEP, dtype=np.float32)
gy = np.arange(-3.8, 3.8 + 1e-6, STEP, dtype=np.float32)
gz = np.arange(-3.4, 3.4 + 1e-6, STEP, dtype=np.float32)
X, Y, Z = np.meshgrid(gx, gy, gz, indexing="ij")
print("решетка", X.shape, round(X.size / 1e6, 2), "M")

def smin(a, b, k):
    h = np.clip(0.5 + 0.5 * (b - a) / k, 0, 1); return b * (1 - h) + a * h - k * h * (1 - h)
def smax(a, b, k): return -smin(-a, -b, k)
def noise3(seed, cells, amp):
    r = np.random.default_rng(seed)
    v = r.normal(size=(cells, cells, cells)).astype(np.float32)
    v = ndi.zoom(v, (X.shape[0] / cells, X.shape[1] / cells, X.shape[2] / cells), order=3)[:X.shape[0], :X.shape[1], :X.shape[2]]
    return v / (np.abs(v).max() + 1e-6) * amp
def ell(cx, cy, cz, ax, ay, az):
    return np.sqrt(((X - cx) / ax) ** 2 + ((Y - cy) / ay) ** 2 + ((Z - cz) / az) ** 2) - 1
def cap_(p0, p1, r):
    a = np.array(p0, np.float32); b = np.array(p1, np.float32); ab = b - a
    t = np.clip(((X - a[0]) * ab[0] + (Y - a[1]) * ab[1] + (Z - a[2]) * ab[2]) / (ab @ ab), 0, 1)
    return np.sqrt((X - a[0] - t * ab[0]) ** 2 + (Y - a[1] - t * ab[1]) ** 2 + (Z - a[2] - t * ab[2]) ** 2) - r

def surf(F, tris, name, smooth=6):
    v, f, _, _ = measure.marching_cubes(F, 0.0, spacing=(STEP, STEP, STEP))
    v = v + np.array([gx[0], gy[0], gz[0]], np.float32)
    m = trimesh.Trimesh(v, f, process=True); cc = m.split(only_watertight=False)
    if len(cc) > 1: m = trimesh.util.concatenate([c for c in cc if len(c.faces) > 120])
    trimesh.smoothing.filter_taubin(m, lamb=0.5, nu=-0.53, iterations=smooth)
    P, Fi = fast_simplification.simplify(np.asarray(m.vertices, "f4"), np.asarray(m.faces, "i4"),
                                         target_reduction=max(0, 1 - tris / max(1, len(m.faces))))
    mm = trimesh.Trimesh(P, Fi, process=False)
    print(" ", name, len(Fi), "тр.")
    return P, np.asarray(mm.vertex_normals), Fi

parts = []
def add(name, P, N, F, col, var=0.05, seed=0):
    r = np.random.default_rng(seed + 5)
    v = np.zeros(len(P), np.float32)
    for _ in range(5):
        d = r.normal(size=3); v += np.sin(P @ (d * 1.6) + r.random() * 6.28)
    c = np.array(col, np.float32)[None] * (1 + var * (v / 5 * 1.6))[:, None]
    parts.append((name, P, N, np.c_[np.clip(c * 255, 0, 255), np.full(len(P), 255)].astype(np.uint8), F))

CUT = (Z - 0.1)                     # отрязана предна половина: вижда се вътрешността
# --- тяло на възела: боб с вдлъбнат хилус отдясно ---
body = ell(0, 0, 0, 4.5, 2.7, 2.5)
body = smax(body, -ell(4.9, -0.2, 0, 1.5, 1.2, 1.3), 0.6)     # хилус
body = body + noise3(1, 7, 0.09)
capsule = smax(np.abs(body) - 0.085, CUT, 0.08)                # тънка капсула
P, N, F = surf(capsule, 7000, "cap")
add("cap", P, N, F, (0.78, 0.62, 0.68), 0.06, 1)

# --- кора и паракортекс: обемът под капсулата, с подкапсуларен синус (празнина) ---
cortex = smax(body + 0.26, CUT, 0.08)
P, N, F = surf(cortex, 8000, "cortex")
add("cortex", P, N, F, (0.72, 0.60, 0.80), 0.08, 2)            # лимфоцитна тъкан — приглушено лилаво

# --- фоликули с герминативни центрове: редица сфери по периферията на кората ---
rng = np.random.default_rng(5)
foll = None
cent = []
for k in range(10):
    a = 0.45 + k * 0.57                                  # по периферията на кората, под капсулата
    cx, cy = 0.64 * 4.5 * np.cos(a), 0.64 * 2.7 * np.sin(a)
    if cx > 2.6: continue
    cz = -0.18 + rng.normal() * 0.05
    rr = 0.50 + rng.random() * 0.18
    cent.append((cx, cy, cz, rr))
    e = ell(cx, cy, cz, rr, rr * 0.95, rr * 1.15)
    foll = e if foll is None else smin(foll, e, 0.08)
foll = smax(foll, (Z - 0.17), 0.05)                     # стърчат малко над среза: виждат се като кръгове
foll = smax(foll, body + 0.28, 0.08)
P, N, F = surf(foll, 6000, "foll")
add("foll", P, N, F, (0.52, 0.42, 0.80), 0.07, 3)              # фоликул: по-наситено

# --- медула: връзки и синуси към хилуса ---
med = None
for k in range(7):
    y0 = -1.5 + k * 0.5
    c = cap_((1.0 + rng.random() * 0.4, y0, -0.3 + rng.random() * 0.6), (4.1, -0.15 + y0 * 0.25, 0.0), 0.20 + 0.06 * rng.random())
    med = c if med is None else smin(med, c, 0.25)
med = smax(smax(med, (Z - 0.15), 0.05), body + 0.22, 0.1)
P, N, F = surf(med, 4500, "med")
add("med", P, N, F, (0.86, 0.70, 0.74), 0.06, 4)               # медуларни връзки

# --- съдове на хилуса: артерия и вена ---
art = cap_((4.0, 0.45, 0.0), (6.0, 1.15, 0.1), 0.26)
vein = cap_((4.0, -0.5, 0.0), (6.1, -1.25, 0.1), 0.34)
vas = smax(smin(art, vein, 0.2), CUT, 0.06)
P, N, F = surf(vas, 2600, "vas")
add("vas", P, N, F, (0.80, 0.34, 0.40), 0.05, 6)               # съдове — кардио-червено

# --- аферентни лимфни съдове отгоре ---
aff = None
for (x0, s) in [(-2.6, 1), (-0.6, -1), (1.6, 1)]:
    c = cap_((x0, 2.3, 0.0), (x0 + 0.5 * s, 3.5, 0.15), 0.22)
    aff = c if aff is None else smin(aff, c, 0.2)
aff = smax(smax(aff, CUT, 0.06), -(body + 0.05), 0.08)
P, N, F = surf(aff, 2600, "aff")
add("aff", P, N, F, (0.66, 0.72, 0.90), 0.05, 7)               # лимфа — студено синьо

write_glb_multi(os.path.join(out, "leuk_node.glb"), parts)
print("готово", os.path.getsize(os.path.join(out, "leuk_node.glb")) // 1024, "KB,", len(parts), "части")
print("фоликули:", [(round(c[0], 2), round(c[1], 2), round(c[2], 2), round(c[3], 2)) for c in cent])
