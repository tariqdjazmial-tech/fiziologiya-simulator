# -*- coding: utf-8 -*-
"""leuk_focus — огнище на възпаление: посткапилярна венула в срез + околна тъкан + макрофаг.
   Решетката е правоъгълна (съдът е по X). 1 единица = 2 µm; съдът е с диаметър ≈ 20 µm (вътрешен радиус 5 единици).
   Части: vwall (ендотел + базална мембрана, срязан отпред), endo (изпъкнали ендотелни клетки отвътре),
          tiss (тъканен под с колагенови нишки), mac (макрофаг с псевдоподи), fib (фибробласт).
   Употреба:  python3 design/tools/sculpt/leuk_focus.py <out_dir>   →  leuk_focus.glb
"""
import os, sys
import numpy as np
from scipy import ndimage as ndi
from skimage import measure
import trimesh, fast_simplification
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from glbw import write_glb_multi

out = sys.argv[1]; os.makedirs(out, exist_ok=True)
STEP = 0.07
gx = np.arange(-9.0, 9.0 + 1e-6, STEP, dtype=np.float32)     # по дължината на съда
gy = np.arange(-4.2, 5.0 + 1e-6, STEP, dtype=np.float32)
gz = np.arange(-4.2, 4.2 + 1e-6, STEP, dtype=np.float32)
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
def cap(p0, p1, r):
    a = np.array(p0, np.float32); b = np.array(p1, np.float32); ab = b - a
    t = np.clip(((X - a[0]) * ab[0] + (Y - a[1]) * ab[1] + (Z - a[2]) * ab[2]) / (ab @ ab), 0, 1)
    return np.sqrt((X - a[0] - t * ab[0]) ** 2 + (Y - a[1] - t * ab[1]) ** 2 + (Z - a[2] - t * ab[2]) ** 2) - r
def box(cx, cy, cz, hx, hy, hz):
    return np.maximum(np.maximum(np.abs(X - cx) - hx, np.abs(Y - cy) - hy), np.abs(Z - cz) - hz)

def surf(F, tris, name, smooth=6):
    v, f, _, _ = measure.marching_cubes(F, 0.0, spacing=(STEP, STEP, STEP))
    v = v + np.array([gx[0], gy[0], gz[0]], np.float32)
    m = trimesh.Trimesh(v, f, process=True); cc = m.split(only_watertight=False)
    if len(cc) > 1: m = trimesh.util.concatenate([c for c in cc if len(c.faces) > 150])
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
        d = r.normal(size=3); v += np.sin(P @ (d * 1.2) + r.random() * 6.28)
    c = np.array(col, np.float32)[None] * (1 + var * (v / 5 * 1.6))[:, None]
    parts.append((name, P, N, np.c_[np.clip(c * 255, 0, 255), np.full(len(P), 255)].astype(np.uint8), F))

# --- съдът: кухина по X, с ендотелни клетки, изпъкнали навътре ---
CY = 1.7                                  # оста на съда е над тъканта
RY = RZ = 2.35                            # вътрешен радиус ≈ 4,7 µm
rad = np.sqrt(((Y - CY) / RY) ** 2 + (Z / RZ) ** 2)
ang = np.arctan2(Z, Y - CY)
# ендотелните клетки са издължени по оста: вълна по x и по ъгъл
cellw = (0.5 + 0.5 * np.cos(2.1 * X + 2.6 * ang)) * (0.5 + 0.5 * np.cos(3.1 * ang - 0.7 * X))
lumen = (rad - 1.0) * RY + 0.26 * cellw + noise3(3, 7, 0.07)      # <0 вътре в кухината
wall_out = (rad - 1.0) * RY - 0.62 + noise3(4, 6, 0.07)           # външната страна на стената
wall = smax(wall_out, -lumen, 0.1)
cut = (Z - 0.15)                      # маха се половината към камерата (+z): кухината се вижда отпред
wall = smax(wall, cut, 0.12)
P, N, F = surf(wall, 9000, "vwall")
add("vwall", P, N, F, (0.86, 0.46, 0.52), 0.07, 1)       # ендотел/стена — приглушено кардио-червено

# --- базална мембрана: тънка обвивка около стената ---
bm = smax(np.abs(wall_out - 0.11) - 0.065, cut, 0.08)
P, N, F = surf(bm, 4200, "bm")
add("bm", P, N, F, (0.62, 0.52, 0.62), 0.05, 2)

# --- тъкан: неравен под с колагенови нишки и две фибробластни клетки ---
floor = (Y + 1.35) + 0.30 * np.sin(1.3 * X) * np.cos(1.1 * Z) + noise3(5, 9, 0.26)
fibres = None
rng = np.random.default_rng(7)
for i in range(9):
    x0, x1 = -8.4 + rng.random() * 2, 5.0 + rng.random() * 3.5
    y0 = -1.30 + rng.random() * 0.55; z0 = -2.6 + rng.random() * 3.0
    c = cap((x0, y0, z0), (x1, y0 + rng.normal() * 0.5, z0 + rng.normal() * 1.1), 0.10 + 0.05 * rng.random())
    fibres = c if fibres is None else smin(fibres, c, 0.2)
tiss = smin(floor, fibres, 0.22)
tiss = smax(tiss, box(0, -1.6, -1.25, 8.6, 1.5, 1.6), 0.1)   # тънка плоча, срязана по същата равнина като съда
tiss = smax(tiss, -(wall_out - 0.16), 0.12)   # тъканта не влиза в съда
P, N, F = surf(tiss, 9000, "tiss")
add("tiss", P, N, F, (0.74, 0.58, 0.62), 0.09, 3)        # съединителна тъкан

# --- макрофаг: голяма клетка с няколко дебели псевдопода ---
mc = (-3.3, -0.45, 0.45)
mac = ell(*mc, 1.12, 0.92, 1.05)
for (dx, dy, dz) in [(1.35, 0.3, 0.35), (-1.15, 0.2, 0.5), (0.35, 0.75, -0.95), (0.25, -0.35, 1.1)]:
    tip = (mc[0] + dx, mc[1] + dy, mc[2] + dz)
    mac = smin(mac, cap(mc, tip, 0.30), 0.42)
mac = mac + noise3(8, 10, 0.05)
P, N, F = surf(mac, 4800, "mac")
add("mac", P, N, F, (0.80, 0.56, 0.70), 0.06, 4)

# --- ядро на макрофага (бъбрековидно) ---
macn = smax(ell(mc[0] - 0.1, mc[1] + 0.05, mc[2], 0.56, 0.46, 0.5), -ell(mc[0] + 0.45, mc[1] + 0.4, mc[2] + 0.2, 0.42, 0.38, 0.42), 0.1)
P, N, F = surf(macn, 2200, "macn", 8)
add("macn", P, N, F, (0.34, 0.22, 0.56), 0.07, 5)

write_glb_multi(os.path.join(out, "leuk_focus.glb"), parts)
print("готово", os.path.getsize(os.path.join(out, "leuk_focus.glb")) // 1024, "KB,", len(parts), "части")
