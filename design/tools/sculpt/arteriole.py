#!/usr/bin/env python3
"""Мозъчна артериола в надлъжен разрез — офлайн скулптура за тема cbf (етапи 2–3).

Слоеве по хистология: ендотел с удължени ядра към лумена, вътрешна еластична мембрана, медия от вретеновидни
гладкомускулни клетки, навити напречно на оста, и адвентиция (ръкав само в левия край, за да се вижда мускулът).
Отпред е изрязан клин, за да се виждат луменът и слоевете на стената. Оста е x, луменът има радиус 1 при нормален тонус;
браузърът променя радиуса със запазване на площта на стената (ρ'² = ρ² + D) — затова моделът е центриран по оста.

Употреба:  python3 design/tools/sculpt/arteriole.py <out_dir>   →  arteriole.glb
"""
import sys, os
import numpy as np
from scipy import ndimage as ndi
from skimage import measure
import trimesh, fast_simplification
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from glbw import write_glb

out = sys.argv[1]; os.makedirs(out, exist_ok=True)
rng = np.random.default_rng(41)
STEP = 0.03; XL = 6.0; RM = 1.86
B0 = np.array([-XL - 0.09, -RM, -RM]); B1 = np.array([XL + 0.09, RM, RM]); n = np.ceil((B1 - B0) / STEP).astype(int); print("решетка", n, n.prod() / 1e6, "M")
gx = (B0[0] + (np.arange(n[0]) + 0.5) * STEP).astype(np.float32); gy = (B0[1] + (np.arange(n[1]) + 0.5) * STEP).astype(np.float32); gz = (B0[2] + (np.arange(n[2]) + 0.5) * STEP).astype(np.float32)
X, Y, Z = np.meshgrid(gx, gy, gz, indexing="ij"); RHO = np.sqrt(Y * Y + Z * Z); TH = np.arctan2(Y, Z)          # TH = 0 към камерата (+z), 90° нагоре

def wrap(a): return (a + np.pi) % (2 * np.pi) - np.pi
# --- ендотел: ядрата изпъкват към лумена, удължени по тока
def rin(x, th):
    b = np.zeros_like(x)
    for xi in np.arange(-XL, XL + 0.01, 0.62):
        for j in range(7):
            x0 = xi + rng.uniform(-0.18, 0.18) + (j % 2) * 0.31; t0 = j * 2 * np.pi / 7 + rng.uniform(-0.2, 0.2)
            b += np.exp(-((x - x0) / 0.3) ** 2 - (wrap(th - t0) / 0.2) ** 2)
    return 1.0 - 0.075 * np.clip(b, 0, 1.2)
# --- медия: гладкомускулни клетки като навити ленти; всяка е най-дебела при ядрото и изтънява към краищата
PITCH = 0.5; WOB = 0.09; NB = int(2 * XL / PITCH) + 3          # еднаква стъпка и общ наклон: браузърът чертае границите между клетките по същата формула
bands = [(-XL - PITCH + k * PITCH, rng.uniform(0, 6.28), rng.uniform(0.85, 1.15)) for k in range(NB)]
def rmedia(x, th):
    best = np.full(x.shape, -1.0, np.float32)
    for (x0, ph, hk) in bands:
        xc = x0 + WOB * np.sin(th + 0.6); u = (x - xc) / (PITCH * 0.53)
        prof = np.clip(1 - u * u, 0, 1) ** 0.42 * (0.15 + 0.06 * np.cos(th - ph)) * hk
        best = np.maximum(best, prof.astype(np.float32))
    return 1.36 + best
# --- адвентиция: ръкав в левия край с назъбен ръб и надлъжни влакна
def edge(th): return -2.6 + 0.42 * np.sin(th * 2 + 0.7) + 0.2 * np.sin(th * 5 + 2.1) + 0.12 * np.sin(th * 9 + 1.0) + 0.07 * np.sin(th * 17)
def fibres(x, th):                                           # надлъжни колагенови снопчета с различна ширина, леко вълнисти
    w = th + 0.12 * np.sin(x * 0.8 + th * 3) + 0.05 * np.sin(x * 2.3 + 1.0)
    return 0.5 * np.sin(w * 17 + 0.8 * np.sin(w * 5)) + 0.3 * np.sin(w * 29 + 2.0) + 0.2 * np.sin(w * 47 + x * 0.4)
def radv(x, th): return 1.6 + 0.022 * fibres(x, th) + 0.035 * np.sin(x * 0.9 + th * 2) + 0.02 * np.sin(x * 2.1 - th * 3)
RI = rin(X, TH); RMD = rmedia(X, TH); EDG = edge(TH)
adv = np.clip((EDG - X) / 0.12, 0, 1)                        # 1 вътре в ръкава
RO = RMD + (radv(X, TH) - RMD) * adv
solid = np.minimum(RHO - RI, RO - RHO)                       # > 0 вътре в стената
solid = np.minimum(solid, XL - np.abs(X))
# клин отпред: лумен и стена на показ (надясно от x = -0.7)
A0, A1 = np.radians(-18), np.radians(104)
inw = np.minimum(TH - A0, A1 - TH)                           # > 0 вътре в клина (в радиани)
cut = np.minimum(inw * RHO, X + 0.7)
solid = np.minimum(solid, -cut)
vol = ndi.gaussian_filter((solid > 0).astype(np.float32), 0.75)
V, F, _, _ = measure.marching_cubes(vol, 0.5, spacing=(STEP,) * 3); V += B0 + STEP / 2; print("mc", len(V), len(F))
TARGET = int(os.environ.get("TRIS", 40000))
V2, F2 = fast_simplification.simplify(V.astype(np.float32), F.astype(np.int64), target_count=TARGET, agg=5)
m = trimesh.Trimesh(V2, F2, process=True); trimesh.smoothing.filter_taubin(m, lamb=0.5, nu=-0.53, iterations=5); m.fix_normals()
P = np.asarray(m.vertices); N = np.asarray(m.vertex_normals); print("краен", len(P), len(m.faces))

# --- цвят по слой (sRGB): ендотел, еластична мембрана, мускул, адвентиция
x, y, z = P[:, 0], P[:, 1], P[:, 2]; rho = np.sqrt(y * y + z * z); th = np.arctan2(y, z)
ri = rin(x, th); rmd = rmedia(x, th); ed = edge(th)
ENDO = np.array([0.80, 0.60, 0.65]); NUC = np.array([0.70, 0.46, 0.57]); IEL = np.array([0.88, 0.78, 0.83]); MUS = np.array([0.66, 0.27, 0.36]); MUSD = np.array([0.36, 0.12, 0.20]); ADV = np.array([0.62, 0.53, 0.62])
col = np.tile(MUS, (len(P), 1))
# мускулни клетки на среза: граници между клетките (по x) и лека разлика между съседни
k = np.floor((x - WOB * np.sin(th + 0.6)) / PITCH + 0.5); par = (k % 2)[:, None]
col = col * (0.93 + 0.12 * par)
groove = np.clip((rmd - 1.36) / 0.12, 0, 1)[:, None]          # дъното на браздата между две клетки е по-тъмно
col = MUSD + (col - MUSD) * (0.35 + 0.65 * groove)
w_iel = np.clip(1 - np.abs(rho - 1.115) / 0.03, 0, 1)[:, None]; col = col + (IEL - col) * w_iel
w_endo = np.clip((1.085 - rho) / 0.03, 0, 1)[:, None]; bump = np.clip((1.0 - ri) / 0.06, 0, 1)[:, None]
col = col + ((ENDO + (NUC - ENDO) * bump) - col) * w_endo
w_adv = (np.clip((ed - x) / 0.1, 0, 1) * np.clip((rho - 1.52) / 0.03, 0, 1))[:, None]
fib = (0.9 + 0.13 * fibres(x, th))[:, None]
col = col + (ADV * fib - col) * w_adv
# засенчване от вдлъбнатините (слабо)
occ = ndi.gaussian_filter((solid > 0).astype(np.float32), 3.0)
ao = 1 - np.clip(ndi.map_coordinates(occ, ((P + N * 0.07 - B0) / STEP - 0.5).T, order=1, mode="nearest") / 0.55, 0, 1)
col = np.clip(col * (0.72 + 0.28 * ao)[:, None], 0, 1)
rgba = np.concatenate([np.round(col * 255), np.full((len(col), 1), 255)], 1).astype(np.uint8)
write_glb(os.path.join(out, "arteriole.glb"), P, N, rgba, np.asarray(m.faces), "arteriole")
print("готово")
