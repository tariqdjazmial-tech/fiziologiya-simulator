#!/usr/bin/env python3
"""Петте вида левкоцити (+ бактерия) за темата leuko, етап 1 „Кръвна картина“.

Всяка клетка е с радиус 1 в модела; браузърът я мащабира по истинския диаметър (неутрофил 12 µm,
лимфоцит 8 µm, моноцит 16 µm, еозинофил 13 µm, базофил 11 µm). Части (всяка центрирана в началото):
  neu_m / neu_n  — неутрофил: мембрана с ресни и микровилуси, ядро от 3–4 дяла, свързани с тънки нишки;
  lym_m / lym_n  — лимфоцит: гладка мембрана, голямо кръгло ядро (тънък ръб цитоплазма);
  mon_m / mon_n  — моноцит: неравна мембрана с псевдоподи, бъбрековидно (подковообразно) ядро;
  eos_m / eos_n  — еозинофил: двуделно ядро („очила“);
  bas_m / bas_n  — базофил: S-образно ядро (в препарат се закрива от гранулите);
  rod            — бактерия-пръчица (1 единица = 1 µm, дължина 2 µm): за огнището и фагозомата.
Гранулите се рисуват в браузъра (InstancedMesh), за да могат да се движат към фагозомата.

Употреба:  python3 design/tools/sculpt/leuk_cells.py <out_dir>   →  leuk_cells.glb
"""
import sys, os
import numpy as np
from scipy import ndimage as ndi
from skimage import measure
import trimesh, fast_simplification
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from glbw import write_glb_multi

out = sys.argv[1]; os.makedirs(out, exist_ok=True)
rng = np.random.default_rng(11)
STEP = 0.022; B = 1.22
g = np.arange(-B, B + 1e-6, STEP, dtype=np.float32); n = len(g)
X, Y, Z = np.meshgrid(g, g, g, indexing="ij"); R = np.sqrt(X * X + Y * Y + Z * Z) + 1e-6
U = np.stack([X, Y, Z], -1) / R[..., None]
print("решетка", X.shape, round(X.size / 1e6, 2), "M")

def smin(a, b, k):
    h = np.clip(0.5 + 0.5 * (b - a) / k, 0, 1); return b * (1 - h) + a * h - k * h * (1 - h)
def smax(a, b, k): return -smin(-a, -b, k)
def noise3(seed, f, amp):
    r = np.random.default_rng(seed)
    v = r.normal(size=(8, 8, 8)).astype(np.float32)
    v = ndi.zoom(v, (n / 8, n / 8, n / 8), order=3)[:n, :n, :n]
    v /= (np.abs(v).max() + 1e-6)
    return v * amp
def ell(cx, cy, cz, ax, ay, az):
    return np.sqrt(((X - cx) / ax) ** 2 + ((Y - cy) / ay) ** 2 + ((Z - cz) / az) ** 2) - 1
def cap(p0, p1, r):      # капсула (отсечка с радиус)
    a = np.array(p0, np.float32); b = np.array(p1, np.float32); ab = b - a
    t = np.clip(((X - a[0]) * ab[0] + (Y - a[1]) * ab[1] + (Z - a[2]) * ab[2]) / (ab @ ab), 0, 1)
    return np.sqrt((X - a[0] - t * ab[0]) ** 2 + (Y - a[1] - t * ab[1]) ** 2 + (Z - a[2] - t * ab[2]) ** 2) - r

def surf2(F, tris, tlo, name, smooth=6):
    """връща (hi, lo): една решетка, две гъстоти — lo се ползва за instancing в кръвта и огнището"""
    v, f, nn, _ = measure.marching_cubes(F, 0.0, spacing=(STEP, STEP, STEP)); v = v - B
    m = trimesh.Trimesh(v, f, process=True); cc = m.split(only_watertight=False)
    m = trimesh.util.concatenate([c for c in cc if len(c.faces) > 120]) if len(cc) > 1 else m
    trimesh.smoothing.filter_taubin(m, lamb=0.5, nu=-0.53, iterations=smooth)
    out = []
    for tg in (tris, tlo):
        P, Fi = fast_simplification.simplify(np.asarray(m.vertices, "f4"), np.asarray(m.faces, "i4"), target_reduction=max(0, 1 - tg / len(m.faces)))
        mm = trimesh.Trimesh(P, Fi, process=False)
        out.append((P, np.asarray(mm.vertex_normals), Fi))
    print(" ", name, len(out[0][2]), "/", len(out[1][2]), "тр.")
    return out

def surf(F, tris, name, smooth=6):
    v, f, nn, _ = measure.marching_cubes(F, 0.0, spacing=(STEP, STEP, STEP)); v = v - B
    m = trimesh.Trimesh(v, f, process=True); cc = m.split(only_watertight=False)
    m = trimesh.util.concatenate([c for c in cc if len(c.faces) > 120]) if len(cc) > 1 else m
    trimesh.smoothing.filter_taubin(m, lamb=0.5, nu=-0.53, iterations=smooth)
    P, Fi = fast_simplification.simplify(np.asarray(m.vertices, "f4"), np.asarray(m.faces, "i4"), target_reduction=max(0, 1 - tris / len(m.faces)))
    mm = trimesh.Trimesh(P, Fi, process=False)
    print(" ", name, len(Fi), "тр.")
    return P, np.asarray(mm.vertex_normals), Fi

parts = []
def add(name, P, N, F, col, var=0.06, seed=0):
    r = np.random.default_rng(seed + 5)
    # плавна вариация (сума от синусоиди по позицията), не шум по върхове — иначе излизат „петна камуфлаж“
    v = np.zeros(len(P), np.float32)
    for _ in range(5):
        d = r.normal(size=3); v += np.sin(P @ (d * 4.0) + r.random() * 6.28)
    c = np.array(col, np.float32)[None] * (1 + var * (v / 5 * 1.6))[:, None]
    parts.append((name, P, N, np.c_[np.clip(c * 255, 0, 255), np.full(len(P), 255)].astype(np.uint8), F))

# ---------- мембрани ----------
def bumps(seed, N, amp, pw):
    """гладки издутини: Σ amp·max(0, U·dᵢ)^pw — органична повърхност без шипове"""
    r = np.random.default_rng(seed); D = r.normal(size=(N, 3)); D /= np.linalg.norm(D, axis=1, keepdims=True)
    out = np.zeros(R.shape, np.float32)
    for k, d in enumerate(D):
        c = np.clip(U @ d.astype(np.float32), 0, None)
        out += amp * (0.7 + 0.6 * r.random()) * c ** pw
    return out - out.mean()
MEM = {   # (издутини: брой, височина, острота), цвят на цитоплазмата
    "neu": dict(seed=1, b=[(44, 0.05, 12), (14, 0.03, 5)], tris=5200, col=(0.88, 0.64, 0.73)),
    "lym": dict(seed=2, b=[(16, 0.022, 10)], tris=3600, col=(0.55, 0.65, 0.92)),
    "mon": dict(seed=3, b=[(6, 0.19, 3), (26, 0.045, 11)], tris=5600, col=(0.74, 0.60, 0.86)),
    "eos": dict(seed=4, b=[(24, 0.035, 11), (8, 0.045, 4)], tris=4600, col=(0.93, 0.55, 0.55)),
    "bas": dict(seed=5, b=[(26, 0.04, 11)], tris=4600, col=(0.60, 0.50, 0.88)),
}
for key, o in MEM.items():
    bump = np.zeros(R.shape, np.float32)
    for (N0, a0, p0) in o["b"]: bump = bump + bumps(o["seed"] * 17 + N0, N0, a0, p0)
    d = R - (1.0 + bump) + noise3(o["seed"], 2.2, 0.012)
    hi, lo = surf2(ndi.gaussian_filter(d, 0.6), o["tris"], 1000, key + "_m")
    add(key + "_m", hi[0], hi[1], hi[2], o["col"], 0.045, o["seed"])
    add(key + "_ml", lo[0], lo[1], lo[2], o["col"], 0.045, o["seed"])

# ---------- ядра ----------
NUC = (0.34, 0.22, 0.56)
def lobes(spec, k=0.11):
    d = None
    for s in spec:
        e = ell(*s)
        d = e if d is None else smin(d, e, k)
    return d
nuc = {}
# неутрофил: 3–4 дяла по пръстен, свързани с тънки нишки
seg = [(-0.46, 0.28, 0.06, 0.30, 0.26, 0.26), (0.10, 0.44, -0.10, 0.27, 0.23, 0.24),
       (0.48, -0.06, 0.12, 0.28, 0.25, 0.25), (0.02, -0.40, -0.04, 0.26, 0.24, 0.23)]
d = lobes(seg)
for a, b in [(0, 1), (1, 2), (2, 3)]:
    d = smin(d, cap(seg[a][:3], seg[b][:3], 0.075), 0.07)
nuc["neu"] = d
# лимфоцит: голямо кръгло ядро с лека вдлъбнатина
nuc["lym"] = smax(ell(0, 0, 0, 0.80, 0.78, 0.79), -ell(0.62, 0.42, 0.30, 0.34, 0.30, 0.32), 0.12)
# моноцит: бъбрек (голям елипсоид минус вдлъбнатина отстрани)
nuc["mon"] = smax(smin(ell(-0.12, 0.05, 0, 0.62, 0.52, 0.50), ell(0.30, -0.22, 0.02, 0.45, 0.40, 0.42), 0.18),
                  -ell(0.42, 0.40, 0.04, 0.44, 0.40, 0.46), 0.1)
# еозинофил: два дяла („очила“)
nuc["eos"] = smin(ell(-0.44, 0.10, 0, 0.36, 0.33, 0.33), ell(0.44, -0.08, 0.02, 0.36, 0.33, 0.33), 0.06)
nuc["eos"] = smin(nuc["eos"], cap((-0.44, 0.10, 0), (0.44, -0.08, 0.02), 0.07), 0.07)
# базофил: S-образно ядро
nuc["bas"] = lobes([(-0.40, 0.26, 0.05, 0.30, 0.26, 0.26), (0.08, 0.02, -0.06, 0.32, 0.30, 0.28),
                    (0.46, -0.28, 0.08, 0.28, 0.25, 0.25)], 0.18)
for key, d in nuc.items():
    hi, lo = surf2(ndi.gaussian_filter(d, 0.5), 3000, 700, key + "_n", 8)
    add(key + "_n", hi[0], hi[1], hi[2], NUC, 0.07, 9)
    add(key + "_nl", lo[0], lo[1], lo[2], NUC, 0.07, 9)

# ---------- бактерия-пръчица (1 единица = 1 µm; дължина 2, диаметър 0,7) ----------
rod = cap((-0.62, 0, 0), (0.62, 0, 0), 0.34) + noise3(21, 4.5, 0.022)
hi, lo = surf2(ndi.gaussian_filter(rod, 0.5), 1400, 320, "rod", 6)
add("rod", hi[0], hi[1], hi[2], (0.78, 0.62, 0.72), 0.05, 13)
add("rod_l", lo[0], lo[1], lo[2], (0.78, 0.62, 0.72), 0.05, 13)

write_glb_multi(os.path.join(out, "leuk_cells.glb"), parts)
print("готово", os.path.getsize(os.path.join(out, "leuk_cells.glb")) // 1024, "KB,", len(parts), "части")
