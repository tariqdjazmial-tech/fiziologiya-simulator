#!/usr/bin/env python3
"""Клетките и тъканите за темата male (мъжка полова ос). Форми по хистологичен препарат и електронна микроскопия.

Мащаб на клетъчните части: 1 единица = 10 µm (каналчето е ⌀ 200 µm → радиус 10).
Части:
  tub      — стената на семенното каналче в напречен разрез: базална мембрана и слой миоидни клетки отвън
  sert     — клетка на Сертоли: радиална колона от базалната мембрана до лумена, с ниши за зародишните клетки
  spz      — сперматозоид: сплесната глава с акрозома, средна част и дълга опашка (1 ед. = 10 µm)
  ley, leyn — клетка на Лайдиг с ексцентрично ядро (неправилна форма, както между каналчетата)
  tes, epi — тестис и епидидим (отделен мащаб: 1 ед. = 1 cm; нормират се в 3D)
Употреба:  python3 design/tools/sculpt/male_cells.py <out_dir>   →  male_cells.glb
"""
import sys, os
import numpy as np
from scipy import ndimage as ndi
from skimage import measure
import trimesh, fast_simplification
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from glbw import write_glb_multi

out = sys.argv[1]; os.makedirs(out, exist_ok=True)
parts = []

class Grid:
    def __init__(s, B, step, bz=None):
        s.B, s.step = B, step
        bz = bz if bz else B
        s.gx = np.arange(-B, B + 1e-6, step, dtype=np.float32)
        s.gz = np.arange(-bz, bz + 1e-6, step, dtype=np.float32)
        s.X, s.Y, s.Z = np.meshgrid(s.gx, s.gx, s.gz, indexing="ij")
        print("решетка", s.X.shape, round(s.X.size / 1e6, 2), "M")
    def ell(s, c, a):
        return np.sqrt(((s.X - c[0]) / a[0]) ** 2 + ((s.Y - c[1]) / a[1]) ** 2 + ((s.Z - c[2]) / a[2]) ** 2) - 1
    def dist(s, c):
        return np.sqrt((s.X - c[0]) ** 2 + (s.Y - c[1]) ** 2 + (s.Z - c[2]) ** 2)
    def cap(s, p0, p1, r):
        a = np.array(p0, np.float32); b = np.array(p1, np.float32); ab = b - a
        t = np.clip(((s.X - a[0]) * ab[0] + (s.Y - a[1]) * ab[1] + (s.Z - a[2]) * ab[2]) / (ab @ ab), 0, 1)
        return np.sqrt((s.X - a[0] - t * ab[0]) ** 2 + (s.Y - a[1] - t * ab[1]) ** 2 + (s.Z - a[2] - t * ab[2]) ** 2) - r
    def noise(s, seed, cells, amp):
        r = np.random.default_rng(seed)
        v = r.normal(size=(cells, cells, cells)).astype(np.float32)
        z = ndi.zoom(v, (s.X.shape[0] / cells, s.X.shape[1] / cells, s.X.shape[2] / cells), order=3)
        z = z[:s.X.shape[0], :s.X.shape[1], :s.X.shape[2]]
        return z / (np.abs(z).max() + 1e-6) * amp
    def mesh(s, F, tris, name, smooth=5, keep=120, drop=40):
        v, f, _, _ = measure.marching_cubes(ndi.gaussian_filter(F, 0.55), 0.0, spacing=(s.step,) * 3)
        v = v + np.array([s.gx[0], s.gx[0], s.gz[0]], np.float32)
        m = trimesh.Trimesh(v, f, process=True); cc = m.split(only_watertight=False)
        if len(cc) > 1: m = trimesh.util.concatenate([c for c in cc if len(c.faces) > keep])
        trimesh.smoothing.filter_taubin(m, lamb=0.5, nu=-0.53, iterations=smooth)
        P, Fi = fast_simplification.simplify(np.asarray(m.vertices, "f4"), np.asarray(m.faces, "i4"),
                                             target_reduction=max(0, 1 - tris / len(m.faces)))
        mm = trimesh.Trimesh(P, Fi, process=False)
        cc = mm.split(only_watertight=False)
        if len(cc) > 1:
            mm = trimesh.util.concatenate([c for c in cc if len(c.faces) >= drop]); P, Fi = np.asarray(mm.vertices, "f4"), np.asarray(mm.faces, "i4")
            mm = trimesh.Trimesh(P, Fi, process=False)
        print(" ", name, len(Fi), "тр.")
        return P.astype(np.float32), np.asarray(mm.vertex_normals, np.float32), Fi.astype(np.uint32)

def put(name, P, N, F, col):
    C = np.clip(np.asarray(col, np.float32), 0, 1)
    if C.ndim == 1: C = np.tile(C[None], (len(P), 1))
    parts.append((name, P, N, np.c_[C * 255, np.full(len(P), 255)].astype(np.uint8), F))

def smin(a, b, k):
    h = np.clip(0.5 + 0.5 * (b - a) / k, 0, 1); return b * (1 - h) + a * h - k * h * (1 - h)
def smax(a, b, k): return -smin(-a, -b, k)
def sstep(e0, e1, x):
    t = np.clip((x - e0) / (e1 - e0), 0, 1); return t * t * (3 - 2 * t)

# ============ стената на семенното каналче (напречен разрез, 1 ед. = 10 µm) ============
G = Grid(11.0, 0.075, bz=2.6)
rr = np.sqrt(G.X ** 2 + G.Y ** 2)
th = np.arctan2(G.Y, G.X)
# миоидни клетки: плоски вретена, навити около каналчето (набраздяване по външния ръб)
myo = 0.22 * np.sin(14 * th + 0.9 * G.Z) * sstep(9.0, 10.0, rr)
wall = np.maximum(rr - (10.0 + myo), 8.35 - rr)          # пръстен между 8,35 и 10
wall = np.maximum(wall, np.abs(G.Z) - 2.1)               # дебелина на среза
wall = wall + G.noise(1, 10, 0.07)
put("tub", *G.mesh(wall, 14000, "tub", 4), (0.82, 0.62, 0.66))
del wall, myo

# ============ клетка на Сертоли: радиална колона с ниши ============
# локално: база при x = 8,3 (базалната мембрана), връх при x = 1,9 (лумена); стволът изтънява нагоре
sert = None
SEG = [(8.30, 1.12), (7.40, 1.00), (6.40, 0.88), (5.40, 0.78), (4.40, 0.70), (3.40, 0.62), (2.60, 0.54), (1.90, 0.44)]
for i in range(len(SEG) - 1):
    (x0, r0), (x1, r1) = SEG[i], SEG[i + 1]
    seg = G.cap((x0, 0, 0), (x1, 0, 0), 0.5 * (r0 + r1))
    sert = seg if sert is None else smin(sert, seg, 0.3)
sert = smin(sert, G.ell((7.72, 0, 0), (0.95, 1.30, 1.15)), 0.45)              # разширена основа с ядрото
# ниши: зародишните клетки лежат в чашки, изгризани от стената — центровете са близо до ръба, за да са дълбоки
NICHE = [(6.75, 1.22, 0.32, 1.06), (6.55, -1.16, -0.42, 1.06), (5.25, 1.04, -0.55, 0.92),
         (5.05, -1.08, 0.50, 0.92), (3.75, 0.90, 0.48, 0.76), (3.55, -0.86, -0.46, 0.76),
         (2.60, 0.68, -0.38, 0.58), (2.45, -0.64, 0.42, 0.58)]
for (bx, by, bz, br) in NICHE:
    sert = smax(sert, -(G.dist((bx, by, bz)) - br), 0.13)
# надлъжни цитоплазмени гънки по ствола
ang = np.arctan2(G.Z, G.Y)
sert = sert - 0.055 * np.cos(7 * ang) * sstep(1.8, 3.2, G.X) * (1 - sstep(6.6, 7.6, G.X))
for (ax, ay, az, bx, by, bz, r) in [(2.9, 0.4, 0.2, 1.95, 1.35, 0.60, 0.19), (2.9, -0.4, -0.2, 1.95, -1.30, -0.65, 0.19),
                                    (2.5, 0.1, 0.4, 1.70, 0.40, 1.25, 0.16), (2.5, -0.1, -0.4, 1.70, -0.45, -1.20, 0.16),
                                    (4.3, 0.2, 0.5, 3.60, 0.30, 1.45, 0.15), (4.3, -0.2, -0.5, 3.60, -0.35, -1.40, 0.15)]:
    sert = smin(sert, G.cap((ax, ay, az), (bx, by, bz), r), 0.2)             # тънки израстъци към лумена
sert = smax(sert, np.abs(G.Z) - 2.2, 0.1)
sert = sert + G.noise(2, 14, 0.05)
put("sert", *G.mesh(sert, 9000, "sert", 3), (0.70, 0.60, 0.76))
del sert, rr, th, G

# ============ сперматозоид (1 ед. = 10 µm: глава 0,5; цялата клетка ≈ 6) ============
G = Grid(3.4, 0.028, bz=0.9)
head = G.ell((2.55, 0, 0), (0.26, 0.16, 0.10))                          # сплесната глава 5 × 3 × 2 µm
acr = G.ell((2.68, 0, 0), (0.16, 0.13, 0.085))                          # акрозомата покрива предните 2/3
neck = G.cap((2.30, 0, 0), (2.12, 0, 0), 0.045)
mid = G.cap((2.12, 0, 0), (1.62, 0, 0), 0.062)                          # средна част с митохондриалната спирала
tx = np.linspace(1.62, -3.1, 60)
tail = None
for i in range(len(tx) - 1):
    u = i / (len(tx) - 2)
    y0 = 0.17 * np.sin(5.2 * (tx[i] - 1.62)) * (0.3 + 0.7 * u)          # вълна по опашката
    y1 = 0.17 * np.sin(5.2 * (tx[i + 1] - 1.62)) * (0.3 + 0.7 * u)
    r = 0.037 * (1 - 0.55 * u)
    seg = G.cap((tx[i], y0, 0), (tx[i + 1], y1, 0), r)
    tail = seg if tail is None else np.minimum(tail, seg)
sp = smin(smin(smin(head, neck, 0.03), mid, 0.03), tail, 0.03)
P, N, F = G.mesh(sp, 5200, "spz", 3)
col = np.tile(np.array([[0.80, 0.74, 0.86]], np.float32), (len(P), 1))
col[P[:, 0] > 2.55] = (0.88, 0.70, 0.78)                                # акрозомата е по-розова
col[(P[:, 0] > 1.60) & (P[:, 0] < 2.15)] = (0.72, 0.60, 0.80)           # средната част е по-тъмна
put("spz", P, N, F, col)
del sp, head, acr, neck, mid, tail, G

# ============ клетка на Лайдиг (1 ед. = 10 µm; клетката е ≈ 20 µm) ============
G = Grid(1.6, 0.016)
ley = G.ell((0, 0, 0), (1.05, 0.86, 0.80)) + G.noise(5, 7, 0.08) + G.noise(6, 15, 0.03)
for (a, b, c) in [(0.95, 0.45, 0.2), (-0.8, -0.5, 0.35), (0.2, 0.85, -0.3)]:
    ley = smin(ley, G.ell((a, b, c), (0.34, 0.3, 0.28)) * 0.3, 0.25)    # неправилни издутини
put("ley", *G.mesh(ley, 6000, "ley", 5), (0.78, 0.50, 0.56))
nuc = G.ell((0.26, -0.1, 0.1), (0.46, 0.44, 0.43)) + G.noise(7, 9, 0.025)
put("leyn", *G.mesh(nuc, 2600, "leyn", 6), (0.40, 0.26, 0.48))
del ley, nuc, G

# ============ тестис и епидидим (1 ед. = 1 cm) ============
G = Grid(3.2, 0.028)
tes = G.ell((0, 0, 0), (2.25, 1.5, 1.45)) + G.noise(9, 6, 0.035)        # 4,5 × 3 × 3 cm
put("tes", *G.mesh(tes, 9000, "tes", 5), (0.86, 0.66, 0.70))
# епидидим: гребен по горния заден ръб, който слиза надолу и преминава в семепровода
pts = [(-1.95, 1.30, -0.95), (-0.9, 1.68, -1.15), (0.35, 1.68, -1.20), (1.42, 1.30, -1.15), (1.95, 0.55, -1.05),
       (2.08, -0.35, -0.95), (1.95, -1.05, -0.80)]
epi = None
for i in range(len(pts) - 1):
    r = 0.50 - 0.045 * i                                                    # глава → тяло → опашка
    seg = G.cap(pts[i], pts[i + 1], r)
    epi = seg if epi is None else smin(epi, seg, 0.22)
epi = smin(epi, G.ell((-1.95, 1.25, -0.9), (0.62, 0.58, 0.55)), 0.3)        # главата на епидидима е по-едра
epi = epi + G.noise(10, 16, 0.045)
put("epi", *G.mesh(epi, 4200, "epi", 5), (0.74, 0.54, 0.60))

write_glb_multi(os.path.join(out, "male_cells.glb"), parts)
print("готово", os.path.getsize(os.path.join(out, "male_cells.glb")) // 1024, "KB,", len(parts), "части")
