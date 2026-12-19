#!/usr/bin/env python3
"""Клетките на лимфната система за темата leuko: етап 7 (лимфен възел, увеличение на фоликула)
и лимфоцитът в кръвта (етапи 1, 6). Форми по сканираща и трансмисионна електронна микроскопия.

Мащаб: радиусът на малкия лимфоцит = 1 (≈ 3,5 µm). Всяка клетка е центрирана в началото.
Части (цветовете са по върхове, sRGB):
  ly_m           — лимфоцит (Т и В — една геометрия, цветът се задава в 3D): сфера с ~540 тънки, извити микровили
  pla_m          — плазматична клетка (яйцевидна, 14 × 10 µm): мембрана, отрязана отпред (z > ZC)
  pla_n          — ексцентрично ядро с хетерохроматин като „колело“, отрязано по същата равнина
  pla_er         — гранулярен ЕР: концентрични цистерни около ядрото (в среза — дъги като пръстов отпечатък),
                   с прозорци; рибозомите са тъмни точки по повърхността
  pla_go         — апарат на Голджи в светлото поле до ядрото („хоф“): 5 извити цистерни и везикули
  dc_m / dc_n    — дендритна клетка: малко тяло, 8 дълги извити дендрита (5 с разклонение) и набраздено було между тях
  dc_ag          — комплекси антиген–MHC II по повърхността (малки топчета)
Употреба:  python3 design/tools/sculpt/leuk_lymph.py <out_dir>   →  leuk_lymph.glb
"""
import sys, os
import numpy as np
from scipy import ndimage as ndi
from scipy.spatial import cKDTree
from skimage import measure
import trimesh, fast_simplification
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from glbw import write_glb_multi

out = sys.argv[1]; os.makedirs(out, exist_ok=True)
parts = []

class Grid:
    def __init__(s, B, step):
        s.B, s.step = B, step
        s.g = np.arange(-B, B + 1e-6, step, dtype=np.float32); s.n = len(s.g)
        s.X, s.Y, s.Z = np.meshgrid(s.g, s.g, s.g, indexing="ij")
        s.R = np.sqrt(s.X ** 2 + s.Y ** 2 + s.Z ** 2) + 1e-6
        print("решетка", s.X.shape, round(s.X.size / 1e6, 2), "M")
    def ell(s, c, a):
        return np.sqrt(((s.X - c[0]) / a[0]) ** 2 + ((s.Y - c[1]) / a[1]) ** 2 + ((s.Z - c[2]) / a[2]) ** 2) - 1
    def dist(s, c):
        return np.sqrt((s.X - c[0]) ** 2 + (s.Y - c[1]) ** 2 + (s.Z - c[2]) ** 2)
    def cone(s, p0, p1, r0, r1):
        """закръглен пресечен конус (приблизително): дендрит, който изтънява към върха"""
        a = np.array(p0, np.float32); b = np.array(p1, np.float32); ab = b - a
        t = np.clip(((s.X - a[0]) * ab[0] + (s.Y - a[1]) * ab[1] + (s.Z - a[2]) * ab[2]) / (ab @ ab), 0, 1)
        d = np.sqrt((s.X - a[0] - t * ab[0]) ** 2 + (s.Y - a[1] - t * ab[1]) ** 2 + (s.Z - a[2] - t * ab[2]) ** 2)
        return d - (r0 + (r1 - r0) * t)
    def ellrot(s, c, ax, rad):
        """елипсоид с оси ax (3 единични вектора) и полуоси rad"""
        P = np.stack([s.X - c[0], s.Y - c[1], s.Z - c[2]], -1)
        q = sum(((P @ np.array(ax[k], np.float32)) / rad[k]) ** 2 for k in range(3))
        return np.sqrt(q) - 1
    def warp(s, seed, cells, amp):
        """изкривява координатите с плавен шум: всичко построено след това е органично (не прави пръчки)"""
        s.X = s.X + s.noise(seed, cells, amp); s.Y = s.Y + s.noise(seed + 1, cells, amp); s.Z = s.Z + s.noise(seed + 2, cells, amp)
        s.R = np.sqrt(s.X ** 2 + s.Y ** 2 + s.Z ** 2) + 1e-6
    def noise(s, seed, cells, amp):
        r = np.random.default_rng(seed)
        v = r.normal(size=(cells, cells, cells)).astype(np.float32)
        v = ndi.zoom(v, (s.n / cells,) * 3, order=3)[:s.n, :s.n, :s.n]
        return v / (np.abs(v).max() + 1e-6) * amp
    def sample(s, F, P):
        """стойност на полето F във върховете P (за цвят по върхове)"""
        idx = ((P - s.g[0]) / s.step).T
        return ndi.map_coordinates(F, idx, order=1, mode="nearest")
    def mesh(s, F, tris, name, smooth=6, lo=None, keep=150, drop=40):
        v, f, _, _ = measure.marching_cubes(ndi.gaussian_filter(F, 0.55), 0.0, spacing=(s.step,) * 3)
        v = v + s.g[0]
        m = trimesh.Trimesh(v, f, process=True); cc = m.split(only_watertight=False)
        if len(cc) > 1: m = trimesh.util.concatenate([c for c in cc if len(c.faces) > keep])
        trimesh.smoothing.filter_taubin(m, lamb=0.5, nu=-0.53, iterations=smooth)
        res = []
        for tg in ([tris] + ([lo] if lo else [])):
            P, Fi = fast_simplification.simplify(np.asarray(m.vertices, "f4"), np.asarray(m.faces, "i4"),
                                                 target_reduction=max(0, 1 - tg / len(m.faces)))
            mm = trimesh.Trimesh(P, Fi, process=False)
            cc = mm.split(only_watertight=False)
            if len(cc) > 1:
                mm = trimesh.util.concatenate([c for c in cc if len(c.faces) >= drop]); P, Fi = np.asarray(mm.vertices, "f4"), np.asarray(mm.faces, "i4")
            res.append((P.astype(np.float32), np.asarray(mm.vertex_normals, np.float32), Fi.astype(np.uint32)))
        print(" ", name, " / ".join(str(len(r[2])) for r in res), "тр.")
        return res

def put(name, P, N, F, C):
    C = np.clip(np.asarray(C, np.float32), 0, 1)
    parts.append((name, P, N, np.c_[C * 255, np.full(len(P), 255)].astype(np.uint8), F))

def soft(P, col, var, seed, k=4.0):
    """плавна вариация на цвета (сума от синусоиди по позицията)"""
    r = np.random.default_rng(seed + 5); v = np.zeros(len(P), np.float32)
    for _ in range(5):
        d = r.normal(size=3); v += np.sin(P @ (d * k) + r.random() * 6.28)
    return np.array(col, np.float32)[None] * (1 + var * (v / 5 * 1.6))[:, None]

def mix(a, b, t):
    t = np.clip(t, 0, 1)[:, None]; return np.array(a, np.float32)[None] * (1 - t) + np.array(b, np.float32)[None] * t

def sstep(e0, e1, x):
    t = np.clip((x - e0) / (e1 - e0), 0, 1); return t * t * (3 - 2 * t)

def smin(a, b, k):
    h = np.clip(0.5 + 0.5 * (b - a) / k, 0, 1); return b * (1 - h) + a * h - k * h * (1 - h)
def smax(a, b, k): return -smin(-a, -b, k)

def fib(n, seed, jit=0.3):
    i = np.arange(n) + 0.5; ph = np.arccos(1 - 2 * i / n); th = np.pi * (1 + 5 ** 0.5) * i
    D = np.c_[np.cos(th) * np.sin(ph), np.sin(th) * np.sin(ph), np.cos(ph)]
    D += np.random.default_rng(seed).normal(scale=jit * np.sqrt(4 / n), size=D.shape)
    return (D / np.linalg.norm(D, axis=1, keepdims=True)).astype(np.float32)

# ======================= лимфоцит =======================
# По SEM: сфера с много тънки микровили (Ø ≈ 0,1 µm, дължина 0,3–0,6 µm при радиус на клетката 3,5 µm),
# леко извити, със заоблени върхове. Една геометрия за Т и В клетката (цветът се задава в 3D).
G = Grid(1.2, 0.0068)
G.warp(1, 11, 0.02)
G.warp(41, 46, 0.0055)                                    # фино извиване: вилите не са прави пръчки

def villi(n, L, rad, seed):
    """микровили: всяка точка се сравнява с най-близката ос (KD-дърво по посоките)"""
    r = np.random.default_rng(seed); D = fib(n, seed, 0.45)
    Li = (L * (0.45 + 0.9 * r.random(n))).astype(np.float32); ri = (rad * (0.85 + 0.3 * r.random(n))).astype(np.float32)
    shell = (G.R > 0.9) & (G.R < 1 + 1.4 * L + 0.04)
    Rr = G.R[shell]; u = np.stack([G.X[shell], G.Y[shell], G.Z[shell]], -1) / Rr[:, None]
    dist, kk = cKDTree(D).query(u, k=3)                     # трите най-близки оси: без „срязване“ на извитата вила
    best = None
    for j in range(3):
        k = kk[:, j]; lat = Rr * dist[:, j].astype(np.float32); ax = np.maximum(0, Rr - (1 + Li[k]))
        d = np.sqrt(lat ** 2 + ax ** 2) - ri[k]; best = d if best is None else np.minimum(best, d)
    out = np.full(G.R.shape, 1.0, np.float32); out[shell] = best
    return out

body = G.R - 1 + G.noise(2, 6, 0.022) + G.noise(5, 16, 0.01)
F = smin(body, villi(540, 0.13, 0.0145, 3), 0.022)
hi, = G.mesh(F, 24000, "ly_m", 2)
put("ly_m", *hi, soft(hi[0], (0.92, 0.92, 0.97), 0.04, 3))
del G, body, F

# ======================= плазматична клетка =======================
G = Grid(1.06, 0.0105)
ZC = 0.05                                                  # равнина на среза: отпред се маха z > ZC
cutp = G.Z - ZC
cell = G.ell((0, 0, 0), (1.0, 0.72, 0.72)) * 0.72 + G.noise(11, 7, 0.018)
NC, NR = np.array([0.44, 0.03, -0.02], np.float32), np.array([0.36, 0.34, 0.35], np.float32)
GC = np.array([0.02, 0.06, -0.02], np.float32)
# мембрана: тънка обвивка
mem = smax(np.abs(cell) - 0.022, cutp, 0.02)
hi, = G.mesh(mem, 6500, "pla_m", 4)
put("pla_m", *hi, soft(hi[0], (0.45, 0.33, 0.86), 0.06, 12))

# ядро (отрязано): по равнината на среза се вижда „колелото“
nd = G.ell(NC, NR) * 0.35 + G.noise(13, 8, 0.008)
hi, = G.mesh(smax(nd, cutp, 0.015), 4200, "pla_n", 6)
P = hi[0]; q = P - NC
rn = np.linalg.norm(q[:, :2] / NR[:2], axis=1)            # радиус в равнината на среза (0 в центъра, 1 по ръба)
th = np.arctan2(q[:, 1], q[:, 0])
wob = 0.35 * np.sin(3 * th + 1.1) + 0.25 * G.sample(G.noise(14, 10, 1.0), P)
spokes = sstep(0.15, 0.6, np.cos(8 * th + wob)) * sstep(0.45, 0.72, rn)   # бучки по периферията като спици
center = sstep(0.32, 0.18, rn)                                             # бучка в центъра
rim = sstep(0.9, 1.0, rn) * 0.6                                            # тъмен ръб под ядрената обвивка
put("pla_n", *hi, mix((0.56, 0.42, 0.78), (0.22, 0.12, 0.40), np.maximum(np.maximum(spokes, center), rim)))

# Голджи: зона до ядрото, обърната към центъра на клетката
gdir = np.array([-1, 0.15, 0], np.float32); gdir /= np.linalg.norm(gdir)
gzone = G.ell(GC, (0.24, 0.36, 0.36))
gol = None
for k in range(5):
    cs = GC + gdir * 0.62                                   # общ център: цистерните са успоредни, изпъкнали към ядрото
    sh = np.abs(G.dist(cs) - (0.62 + (k - 2) * 0.052)) - 0.0135
    ext = 0.30 - 0.03 * abs(k - 2)
    sh = smax(sh, G.ell(GC, (0.2, ext, ext)) * 0.2, 0.01)
    gol = sh if gol is None else np.minimum(gol, sh)
rv = np.random.default_rng(15)
for k in range(16):                                         # везикули по ръба на купчината
    a = rv.random() * 6.28; b = (rv.random() - 0.5) * 1.6
    c = GC + gdir * (0.06 + 0.1 * rv.random()) + np.array([0, 0.28 * np.cos(a), 0.28 * np.sin(a)], np.float32) * (0.7 + 0.3 * rv.random())
    gol = np.minimum(gol, G.dist(c) - 0.022 - 0.008 * rv.random())
gol = smax(gol, cutp, 0.01)
hi, = G.mesh(gol, 4200, "pla_go", 3, keep=20)
put("pla_go", *hi, soft(hi[0], (0.94, 0.56, 0.72), 0.05, 16))

# гранулярен ЕР: концентрични цистерни около ядрото, с прозорци; в цитоплазмата, без Голджи и ядрото
Dn = np.sqrt(((G.X - NC[0]) / 1.0) ** 2 + ((G.Y - NC[1]) / 0.95) ** 2 + ((G.Z - NC[2]) / 0.95) ** 2)
s0, r0 = 0.068, 0.44
ph = (Dn - r0) / s0 + 0.22 * np.sin(4.0 * G.X + 2.0 * G.Y) * np.cos(3.0 * G.Z) + G.noise(17, 9, 0.35)
fr = ph - np.floor(ph)
er = np.minimum(fr, 1 - fr) * s0 - 0.0105
er = smax(er, -(G.noise(18, 18, 1.0) + 0.25) * 0.04, 0.006)   # прозорци (фенестрации)
er = smax(er, cell + 0.045, 0.02)                              # остава в клетката
er = smax(er, -(Dn - (r0 - 0.03)), 0.02)                       # не влиза в ядрото
er = smax(er, -gzone * 0.2, 0.02)                              # празното поле на Голджи
er = smax(er, cutp, 0.01)
hi, = G.mesh(er, 20000, "pla_er", 2, keep=30)
P = hi[0]
dots = np.cos(95 * P[:, 0]) * np.cos(95 * P[:, 1] + 0.7) * np.cos(95 * P[:, 2] + 1.9)  # рибозоми: тъмни точки
put("pla_er", *hi, mix((0.62, 0.66, 0.98), (0.26, 0.20, 0.58), sstep(0.35, 0.75, dots) * 0.85))
del G, cell, mem, nd, gol, Dn, ph, fr, er, gzone, cutp

# ======================= дендритна клетка =======================
# По SEM: малко тяло, 8 дълги извити дендрита (някои с разклонение) и набраздено було (ламелиподии) между тях.
G = Grid(1.36, 0.0105)
G.warp(20, 6, 0.05)
dc = G.ell((0, 0, 0), (0.34, 0.28, 0.27)) * 0.28 + G.noise(21, 7, 0.018)
rd = np.random.default_rng(22)
DIRS = [(1, 0.12, 0.18), (0.62, 0.8, 0.05), (-0.2, 1, -0.12), (-0.85, 0.55, 0.15), (-1, -0.25, -0.1), (-0.45, -0.9, 0.2), (0.45, -0.88, -0.12), (0.15, 0.1, 1.0)]
def perp(d):
    a = np.cross(d, [0, 0, 1] if abs(d[2]) < 0.8 else [1, 0, 0]).astype(np.float32); return a / np.linalg.norm(a)
for k, d in enumerate(DIRS):
    d = np.array(d, np.float32); d /= np.linalg.norm(d)
    Lt = (1.05 + 0.2 * rd.random()) if k < 7 else 0.62
    p = d * 0.2; dr = d.copy(); r0 = 0.07
    for sgi in range(4):
        dr = dr + 0.3 * perp(dr) * rd.normal() + 0.2 * np.cross(dr, perp(dr)) * rd.normal(); dr /= np.linalg.norm(dr)
        p1 = p + dr * (Lt / 4); r1 = [0.05, 0.04, 0.032, 0.024][sgi]
        dc = smin(dc, G.cone(p, p1, r0, r1), 0.06 if sgi == 0 else 0.03)
        if sgi == 1 and k in (0, 2, 4, 5, 6):                # одно разклонение от средата
            bd = dr + perp(dr) * (0.95 if k % 2 else -0.95); bd /= np.linalg.norm(bd)
            pb = p1 + bd * (0.26 + 0.14 * rd.random()); pm = (p1 + pb) / 2 + perp(bd) * 0.03
            dc = smin(dc, G.cone(p1, pm, 0.034, 0.027), 0.03); dc = smin(dc, G.cone(pm, pb, 0.027, 0.02), 0.02)
        p, r0 = p1, r1
P3 = (G.X, G.Y, G.Z)
for k in range(7):                                          # було: вълнисти ламели между съседни дендрити до тялото
    a = np.array(DIRS[k], np.float32); b = np.array(DIRS[(k + 1) % 7], np.float32)
    a /= np.linalg.norm(a); b /= np.linalg.norm(b)
    m = a + b; m /= np.linalg.norm(m); t = a - b; t /= np.linalg.norm(t); nrm = np.cross(m, t)
    u = sum(P3[i] * m[i] for i in range(3)) - 0.36; v = sum(P3[i] * t[i] for i in range(3)); w = sum(P3[i] * nrm[i] for i in range(3))
    ph = rd.random() * 6.28
    w = w - (0.008 + 0.04 * sstep(-0.2, 0.4, u)) * (np.sin(10 * u + 6 * v + ph) + 0.4 * np.sin(15 * v - 5 * u + 2 * ph))   # набраздяване, по-силно към ръба
    ex = 0.4 + 0.08 * rd.random()
    veil = (np.sqrt((u / ex) ** 2 + (v / 0.31) ** 2 + (w / 0.032) ** 2) - 1) * 0.032 + G.noise(30 + k, 14, 0.006)
    dc = smin(dc, veil, 0.03)
hi, = G.mesh(dc, 18000, "dc_m", 3)
put("dc_m", *hi, soft(hi[0], (0.86, 0.64, 0.92), 0.05, 23))
P_dc, N_dc = hi[0], hi[1]
dn = smax(G.ell((0.02, 0, 0), (0.21, 0.17, 0.18)), -G.ell((0.18, 0.1, 0.06), (0.1, 0.09, 0.1)), 0.05) + G.noise(24, 8, 0.01)
hi, = G.mesh(dn, 1800, "dc_n", 6)
put("dc_n", *hi, mix((0.50, 0.36, 0.72), (0.26, 0.15, 0.44), sstep(-0.1, 0.3, G.sample(G.noise(25, 12, 1.0), hi[0]))))
# антиген–MHC II: топчета по повърхността, повече по дендритите (далеч от центъра)
ra = np.random.default_rng(26); w = np.linalg.norm(P_dc, axis=1); w = (w / w.max()) ** 1.5; w /= w.sum()
pick = ra.choice(len(P_dc), 64, replace=False, p=w)
ico = trimesh.creation.icosphere(subdivisions=1, radius=0.02)
V, Fs = [], []
for j, i in enumerate(pick):
    V.append(ico.vertices + P_dc[i] + N_dc[i] * 0.012); Fs.append(ico.faces + j * len(ico.vertices))
V = np.concatenate(V).astype(np.float32); Fs = np.concatenate(Fs).astype(np.uint32)
mm = trimesh.Trimesh(V, Fs, process=False)
put("dc_ag", V, np.asarray(mm.vertex_normals, np.float32), Fs, np.tile([[0.91, 0.35, 0.05]], (len(V), 1)))
print("  dc_ag", len(Fs), "тр.")

write_glb_multi(os.path.join(out, "leuk_lymph.glb"), parts)
print("готово", os.path.getsize(os.path.join(out, "leuk_lymph.glb")) // 1024, "KB,", len(parts), "части")
