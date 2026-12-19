#!/usr/bin/env python3
"""Фронтален срез на главата през таламуса и мозъчния ствол — рисувана текстура за тема cbf (етапи 4–6).

Срезът е 20 × 20 cm (1 пиксел ≈ 0,2 mm): скалп, слепоочен мускул, череп с диплое, твърда мозъчна обвивка със сърпа
и палатката, синуси, двете полукълба с кора и бразди, базални ядра, таламус, среден мозък, мост, продълговат мозък,
малък мозък с листчета, голям тилен отвор. Камерите, хематомът, изместването и свиването на ликворните пространства
НЕ са в текстурата — рисува ги шейдърът в cbf-3d.js според модела (vent, Vmass, shift), по маската от втория файл.

Изход:  cbf_head.webp   — цвят (sRGB)
        cbf_head_m.webp — маска: R = ликвор (бразди и субарахноидно пространство), G = вътре в твърдата обвивка,
                          B = разстояние до вътрешната повърхност на черепа (0…1 ↔ 0…5 cm)
        cbf_head_s.webp — опростен вариант (равни цветове) за режим „Опростен“
Употреба:  python3 design/tools/sculpt/headsec.py <out_dir>
"""
import sys, os
import numpy as np
from scipy import ndimage as ndi
from skimage import measure
from PIL import Image, ImageDraw

out = sys.argv[1]; os.makedirs(out, exist_ok=True)
rng = np.random.default_rng(7)
N = 1536; E = 10.0; PX = N / (2 * E)
jj, ii = np.mgrid[0:N, 0:N]; X = ((ii + 0.5) / PX - E).astype(np.float32); Y = (E - (jj + 0.5) / PX).astype(np.float32); AX = np.abs(X)
edt = lambda m: (ndi.distance_transform_edt(m) / PX).astype(np.float32)
sst = lambda a, b, x: (lambda t: t * t * (3 - 2 * t))(np.clip((x - a) / (b - a), 0, 1))
def noise(sig, seed):
    r = np.random.default_rng(seed).standard_normal((N, N)).astype(np.float32); g = ndi.gaussian_filter(r, sig); return g / (g.std() + 1e-9)
def px(x, y): return ((x + E) * PX, (E - y) * PX)

# ---------- очертания ----------
CY = 0.4; CUT = -7.4
head0 = np.where(Y >= CY, (AX / 8.0) ** 2.5 + (np.abs(Y - CY) / 8.5) ** 2.5, (AX / 8.0) ** 2.6 + (np.abs(Y - CY) / 9.6) ** 2.6) <= 1
dsk = edt(head0)
temp = np.exp(-((Y + 1.6) / 2.1) ** 2) * sst(4.3, 6.3, AX)                 # слепоочна област: мускул под скалпа и по-тънка кост
ts = 0.52 + 0.5 * temp; tb = 0.74 - 0.3 * temp
fl = -6.1 + 0.5 * (AX / 6.5) ** 2                                          # дъно на задната черепна ямка
cw = 1.18 - 0.22 * sst(0.0, 1.0, fl - Y)                                   # голям тилен отвор → гръбначен канал
deep = head0 & (dsk > ts)
canal = deep & (AX < cw) & (Y <= fl + 0.02)
cav = (deep & (dsk > ts + tb) & (Y > fl)) | canal
soft = deep & ~cav & (Y < fl - 0.95)
bone = deep & ~cav & ~soft
scalp = head0 & ~deep
head = head0 & (Y > CUT)

# ---------- твърда обвивка: сърп и палатка ----------
TX0, TY0 = 1.9, -2.3
yt = TY0 - 0.30 * (AX - TX0) - 0.22 * np.sin(np.pi * np.clip((AX - TX0) / 5.0, 0, 1))
tent = cav & (AX >= TX0) & (np.abs(Y - yt) < 0.05)
falx = cav & (AX < 0.045) & (Y > 1.8)
ytop = float(Y[cav & (AX < 0.05)].max())
sss = cav & (Y > ytop - 0.75) & (AX < (Y - (ytop - 0.75)) * 0.62)          # горен сагитален синус (триъгълен)
tsin = cav & (AX > 5.2) & (np.abs(Y - yt) < (AX - 5.2) * 0.42) & (edt(cav) < 0.75)   # напречен синус в ъгъла палатка–череп
dural = tent | falx
dd2 = edt(cav & ~dural & ~sss & ~tsin)
dd = edt(cav)

# ---------- мозъчна тъкан (преди браздите) ----------
sup = cav & (((AX >= TX0) & (Y > yt + 0.05)) | ((AX < TX0) & (Y > TY0)))
inf = cav & ~sup & ~tent
hw = np.interp(Y, [-9, -7.5, -6.2, -5.4, -4.7, -3.7, -2.7, -1.9, -1.3], [0.58, 0.6, 0.72, 0.9, 1.2, 1.72, 1.2, 1.38, 1.6]).astype(np.float32)
bstem = cav & (AX < hw) & (Y < -1.4)
supt = sup & (dd2 > 0.17)
cbl = inf & (dd2 > 0.15) & (AX > hw + 0.13) & (Y > fl + 0.1)
cbl |= inf & (np.abs(Y + 3.55) < 0.42) & (AX < 2.3) & (AX >= hw - 0.02)   # средно малкомозъчно краче
tissue0 = supt | bstem
# цепнатини, които се изрязват от тъканта (ликвор): Силвиева бразда с инсулата, околомезенцефална цистерна и хороидна цепка
cv = Image.new("L", (N, N), 0); dr = ImageDraw.Draw(cv)
def stroke(pts, w0, w1=None, d=dr):
    w1 = w0 if w1 is None else w1; P = np.array(pts, float); seg = np.linalg.norm(np.diff(P, axis=0), axis=1); L = np.r_[0, np.cumsum(seg)]
    for s in np.arange(0, L[-1], 0.012):
        k = min(np.searchsorted(L, s, side="right") - 1, len(P) - 2); u = (s - L[k]) / max(seg[k], 1e-9); p = P[k] + (P[k + 1] - P[k]) * u
        r = (w0 + (w1 - w0) * s / max(L[-1], 1e-9)) / 2 * PX; c = px(p[0], p[1]); d.ellipse([c[0] - r, c[1] - r, c[0] + r, c[1] + r], fill=255)
for sgn in (-1, 1):
    S = lambda pts: [(sgn * a, b) for a, b in pts]
    stroke(S([(6.9, -0.82), (5.3, -0.55), (4.2, -0.38), (3.78, -0.3)]), 0.3, 0.15)
    stroke(S([(3.78, -0.3), (3.62, 0.4), (3.74, 1.18)]), 0.14, 0.1); stroke(S([(3.78, -0.3), (3.66, -0.9), (3.82, -1.5)]), 0.14, 0.1)
    stroke(S([(1.6, -2.42), (1.52, -2.0), (1.6, -1.52), (2.05, -1.72), (2.75, -2.02)]), 0.15, 0.1)
fiss = np.asarray(cv) > 127
tissue0 &= ~fiss

# ---------- бразди: тръгват от повърхността навътре, с лек криволик ход ----------
def sulci(mask, spacing, lmin, lmax, w, wig, skip=None, fork=0.0, seed=1, dmax=1.7):
    r = np.random.default_rng(seed); dt = edt(mask); gy, gx = np.gradient(ndi.gaussian_filter(dt, 2.0)); im = Image.new("L", (N, N), 0); d = ImageDraw.Draw(im)
    for c in measure.find_contours(mask.astype(np.float32), 0.5):
        if len(c) < 60: continue
        xy = np.c_[(c[:, 1] + 0.5) / PX - E, E - (c[:, 0] + 0.5) / PX]; s = np.r_[0, np.cumsum(np.linalg.norm(np.diff(xy, axis=0), axis=1))]
        pos = r.uniform(0, spacing)
        while pos < s[-1]:
            k = np.searchsorted(s, pos); p = xy[min(k, len(xy) - 1)].copy(); pos += spacing * r.uniform(0.7, 1.35)
            if skip is not None and skip(p[0], p[1]): continue
            L = r.uniform(lmin, lmax); ph = r.uniform(0, 6.28); f = r.uniform(2.0, 4.2); a0 = r.normal(0, 0.22); pts = [tuple(p)]; q = p.copy()
            jx, jy = int((q[0] + E) * PX), int((E - q[1]) * PX); g0 = np.array([gx[jy, jx], -gy[jy, jx]]); nrm = np.linalg.norm(g0)
            if nrm < 1e-6: continue
            dirv = g0 / nrm; q = q - dirv * 0.12; pts = [tuple(q)]
            for st in np.arange(0, L + 0.12, 0.04):
                a = a0 + wig * np.sin(st * f + ph); ca, sa = np.cos(a), np.sin(a); v = np.array([dirv[0] * ca - dirv[1] * sa, dirv[0] * sa + dirv[1] * ca]); q = q + v * 0.04
                jx, jy = int((q[0] + E) * PX), int((E - q[1]) * PX)
                if not (0 <= jx < N and 0 <= jy < N) or (st > 0.3 and not mask[jy, jx]) or dt[jy, jx] > dmax: break
                ax_, ay_ = int((q[0] + v[0] * 0.2 + E) * PX), int((E - q[1] - v[1] * 0.2) * PX)
                if st > 0.25 and 0 <= ax_ < N and 0 <= ay_ < N and im.getpixel((ax_, ay_)) > 0: break   # среща друга бразда
                pts.append(tuple(q))
            if len(pts) > 6:
                stroke(pts, w * 2.2, w, d)
                if r.random() < fork and len(pts) > 16:                                    # разклонение в дъното
                    e = np.array(pts[-1]); t = e - np.array(pts[-6]); t /= np.linalg.norm(t) + 1e-9; nn = np.array([-t[1], t[0]]) * r.choice([-1, 1])
                    stroke([tuple(e), tuple(e + (t * 0.3 + nn) * 0.3), tuple(e + (t * 0.5 + nn * 1.6) * 0.3)], w, w * 0.8, d)
    return np.asarray(im) > 127
hemi = supt & ~fiss
skipc = lambda x, y: (abs(x) < 2.1 and y < 1.1) or (abs(x) < 0.9 and y < 1.8) or (3.3 < abs(x) < 4.4 and -1.7 < y < 1.4)
sul = sulci(hemi, 0.78, 0.8, 1.9, 0.026, 0.28, skipc, fork=0.18, seed=11)
fol = sulci(cbl, 0.2, 0.3, 0.8, 0.016, 0.1, lambda x, y: abs(x) < 2.35 and abs(y + 3.55) < 0.55, seed=13, dmax=0.75)      # листчета на малкия мозък
tis = (tissue0 & ~sul) | (cbl & ~fol)
tis = ndi.gaussian_filter(tis.astype(np.float32), 0.9) > 0.5                 # заоблени гънки
tis &= cav & ~dural & ~sss & ~tsin
cblm = tis & inf & ~bstem
csf = cav & ~tis & ~dural & ~sss & ~tsin
dcsf = edt(~csf)                                                             # разстояние от тъканта до най-близкия ликвор
dtis = edt(tis)

# ---------- сиво и бяло вещество ----------
nocx = ((AX < 1.5) & (Y < 1.05)) | ((AX < 0.9) & (Y < 1.78)) | bstem
cx_th = 0.27 + 0.04 * noise(14, 21)
cortex = tis & ~cblm & ~nocx & (dcsf < cx_th)
cbcx = cblm & (dcsf < 0.085)
def blob(cx, cy, a, b, rot=0.0, soft=0.05):
    o = np.zeros((N, N), np.float32)
    for s in (-1, 1):
        dx = X - s * cx; dy = Y - cy; c, sn = np.cos(rot * s), np.sin(rot * s); u = (dx * c + dy * sn) / a; v = (-dx * sn + dy * c) / b
        o = np.maximum(o, 1 - sst(1 - soft, 1 + soft, np.sqrt(u * u + v * v)))
    return o
thal = blob(1.0, -0.2, 0.86, 0.72, 0.3); caud = blob(1.52, 0.86, 0.3, 0.36, 0.5); put = blob(2.72, 0.08, 0.42, 0.95, -0.2); gp = blob(2.18, -0.06, 0.26, 0.55, -0.22)
hip = blob(2.38, -1.98, 0.42, 0.2, -0.3) * tis; sn = blob(0.78, -2.2, 0.5, 0.11, -0.6); rn = blob(0.42, -1.9, 0.23, 0.23); oliv = blob(0.42, -5.25, 0.22, 0.33, 0.2); dent = blob(2.6, -4.35, 0.75, 0.3, 0.35)

# ---------- цвят ----------
C = lambda *a: np.array(a, np.float32)
EPI, SKIN, GALEA, MUS = C(0.64, 0.45, 0.45), C(0.84, 0.66, 0.66), C(0.72, 0.58, 0.63), C(0.58, 0.25, 0.30)
BONE, BEDGE, MARROW, DURA = C(0.88, 0.88, 0.91), C(0.70, 0.70, 0.77), C(0.60, 0.40, 0.46), C(0.47, 0.35, 0.45)
CSFC, GM, WM, NUC, BST = C(0.50, 0.76, 0.97), C(0.63, 0.49, 0.53), C(0.93, 0.89, 0.89), C(0.72, 0.58, 0.62), C(0.88, 0.83, 0.85)
ART, VEN = C(0.86, 0.20, 0.20), C(0.13, 0.47, 0.82)
img = np.zeros((N, N, 3), np.float32)
def put_(mask, col): img[mask] = col
def mixin(w, col): img[:] = img + (col - img) * w[..., None]
# скалп
img[:] = SKIN; mixin(sst(0.09, 0.03, dsk), EPI); mixin(sst(0.1, 0.0, np.abs(dsk - 0.46)) * 0.8, GALEA)
musz = scalp & (dsk > 0.5); strv = 0.5 + 0.5 * np.sin(Y * 26 + 0.6 * noise(12, 3)) * (0.7 + 0.3 * noise(2, 31))
img[musz] = (MUS[None] * (0.82 + 0.3 * strv[musz][:, None]))
img[scalp] *= (1 + 0.035 * noise(3, 4)[scalp])[:, None]
# кост: две компактни пластинки и диплое
dbi = edt(bone); mar = sst(0.2, 0.34, dbi) * sst(-0.2, 0.5, noise(2.6, 5) + 0.5 * noise(7, 6))
img[bone] = BONE; mixin(bone * sst(0.07, 0.0, dbi) * 0.75, BEDGE); mixin(bone * mar * 0.9, MARROW)
img[bone] *= (1 + 0.03 * noise(1.5, 7)[bone])[:, None]
# меки тъкани под черепната основа (шийни мускули)
st2 = 0.5 + 0.5 * np.sin((X * 0.4 + Y) * 24 + 0.6 * noise(12, 8)) * (0.7 + 0.3 * noise(2, 32)); img[soft] = MUS[None] * (0.8 + 0.32 * st2[soft][:, None])
# вътречерепно: ликвор, тъкан
img[cav] = CSFC; img[cav] *= (1 - 0.1 * sst(0.25, 0.0, dd)[cav])[:, None]
ecsf = edt(csf); thin = csf & (ecsf < 0.05)
img[thin] = (CSFC * 0.55 + C(0.30, 0.22, 0.34) * 0.45)
img[tis] = WM
wmn = 1 + 0.03 * noise(5, 9) + 0.015 * noise(1.2, 10)
nt = 1 + 0.05 * noise(2.5, 33)
mixin(tis * thal * 0.95, C(0.76, 0.64, 0.67) * nt[..., None]); mixin(tis * caud, NUC * nt[..., None]); mixin(tis * put, NUC * 0.96 * nt[..., None]); mixin(tis * gp * 0.85, C(0.83, 0.73, 0.76))
mixin(tis * hip, GM); mixin(bstem * sn * 0.85, C(0.42, 0.33, 0.40)); mixin(bstem * rn * 0.7, C(0.83, 0.62, 0.64)); mixin(bstem * oliv * 0.6, NUC); mixin(cblm * dent * 0.55 * (0.5 + 0.5 * np.sin(X * 40 + Y * 25)), NUC)
pons = bstem & (Y < -2.75) & (Y > -4.6); mixin(pons * (0.16 * (0.5 + 0.5 * np.sin(Y * 30 + 2 * noise(8, 12)))), C(0.70, 0.60, 0.66))   # напречни влакна на моста
img[bstem & ~pons] = img[bstem & ~pons] * 0.4 + BST * 0.6
soft_cx = ndi.gaussian_filter(cortex.astype(np.float32), 0.9); mixin(soft_cx, GM)
soft_cb = ndi.gaussian_filter(cbcx.astype(np.float32), 0.8); mixin(soft_cb, C(0.68, 0.53, 0.59))
img[tis] *= wmn[tis][:, None]
mixin(tis * sst(0.035, 0.0, dcsf) * 0.4, C(0.48, 0.34, 0.42))                # пиа: тънък по-тъмен ръб на тъканта
# обвивки и синуси
edge_d = cav & (dd < 0.055); put_(edge_d, DURA); put_(dural, DURA); put_(sss | tsin, VEN * 0.9)
mixin((sss | tsin) * sst(0.08, 0.0, edt(sss | tsin)) * 0.8, DURA)
# съдове в ликворните пространства
vv = Image.fromarray((np.clip(img, 0, 1) * 255).astype(np.uint8)); dv = ImageDraw.Draw(vv)
def dot(x, y, r, col, ring=True):
    c = px(x, y); R = r * PX
    if ring: dv.ellipse([c[0] - R - 1.5, c[1] - R - 1.5, c[0] + R + 1.5, c[1] + R + 1.5], fill=tuple(int(v * 255 * 0.62) for v in col))
    dv.ellipse([c[0] - R, c[1] - R, c[0] + R, c[1] + R], fill=tuple(int(v * 255) for v in col))
    dv.ellipse([c[0] - R * 0.55, c[1] - R * 0.65, c[0] + R * 0.05, c[1] - R * 0.05], fill=tuple(int(min(1, v * 1.25 + 0.08) * 255) for v in col))
cand = np.argwhere(csf & (dd > 0.12) & (ecsf > 0.07)); rng.shuffle(cand); placed = []
for (jy, jx) in cand[:9000]:
    x, y = (jx + 0.5) / PX - E, E - (jy + 0.5) / PX
    if y < -6.4 or any((x - a) ** 2 + (y - b) ** 2 < 0.5 for a, b in placed): continue
    placed.append((x, y)); dot(x, y, rng.uniform(0.03, 0.05), ART if rng.random() < 0.55 else VEN)
    if len(placed) > 26: break
for sgn in (-1, 1):
    for (a, b, r) in [(4.25, -0.4, 0.1), (4.9, -0.5, 0.085), (5.6, -0.6, 0.075), (3.72, 0.35, 0.06)]: dot(sgn * a, b, r, ART)   # клонове на средната мозъчна артерия
    dot(sgn * 0.13, 1.74, 0.075, ART); dot(sgn * 0.98, -6.05, 0.1, ART)                                                 # предна мозъчна и вертебрална артерия
img = np.asarray(vv).astype(np.float32) / 255
# релеф: костта стои по-високо от тъканта, ликворните пространства са вдлъбнати (светлина горе вляво)
hgt = np.zeros((N, N), np.float32); hgt[head0] = 0.55; hgt[bone] = 1.0; hgt[cav] = 0.25; hgt[tis] = 0.62; hgt[dural | sss | tsin] = 0.5
hgt = ndi.gaussian_filter(hgt, 1.6); gy, gx = np.gradient(hgt); emb = np.clip(1 + (-gx - gy) * 2.6, 0.72, 1.22); img *= emb[..., None]
# извън главата: продължение на цвета на кожата (без тъмен ръб при филтриране)
outm = ~head; img[outm] = EPI * 0.9
img = np.clip(img, 0, 1)
small = lambda a, n=1024: np.asarray(Image.fromarray((np.clip(a, 0, 1) * 255).astype(np.uint8)).resize((n, n), Image.LANCZOS))
# камерна система (в равнината на среза): тела на страничните камери, трета камера, слепоочни рога, четвърта камера
vimg = Image.new("L", (N, N), 0); dv2 = ImageDraw.Draw(vimg)
def poly(pts):
    dv2.polygon([px(a, b) for a, b in pts], fill=255)
for sgn in (-1, 1):
    poly([(sgn * a, b) for a, b in [(0.07, 1.32), (0.55, 1.36), (1.05, 1.22), (1.42, 0.98), (1.55, 0.82), (1.2, 0.78), (0.8, 0.66), (0.4, 0.6), (0.07, 0.62)]])
    poly([(sgn * a, b) for a, b in [(2.18, -1.42), (2.55, -1.36), (2.82, -1.55), (2.7, -1.62), (2.4, -1.55), (2.2, -1.55)]])
poly([(-0.09, 0.42), (0.09, 0.42), (0.1, -0.95), (0.03, -1.12), (-0.03, -1.12), (-0.1, -0.95)])
poly([(-0.06, -2.85), (0.06, -2.85), (0.62, -3.85), (0.75, -4.15), (0.0, -4.45), (-0.75, -4.15), (-0.62, -3.85)])
vm = np.asarray(vimg) > 127; vm &= ~((np.abs(X) < 0.035) & (Y > 0.55))                  # прозрачна преграда между двете странични камери
vsd = edt(vm) - edt(~vm)                                                                     # > 0 вътре
VS = np.clip(0.5 + vsd / 0.8, 0, 1) * (cav & ~dural)
# стени на камерите: тънък ependymal ръб в текстурата при нормален размер (шейдърът го мести с прага)
headm = head.astype(np.float32)
rgba = np.dstack([img, headm]); Image.fromarray((np.clip(np.asarray(Image.fromarray((rgba * 255).astype(np.uint8), "RGBA").resize((1024, 1024), Image.LANCZOS)), 0, 255)).astype(np.uint8), "RGBA").save(os.path.join(out, "cbf_head.webp"), quality=90, method=6)
mask = np.stack([ndi.gaussian_filter(csf.astype(np.float32), 0.7), VS, np.clip(dd / 5.0, 0, 1) * cav], -1)
Image.fromarray(small(mask)).save(os.path.join(out, "cbf_head_m.webp"), lossless=True, method=6)
sim = np.zeros((N, N, 3), np.float32); sim[:] = EPI * 0.9; sim[head0] = SKIN; sim[bone] = BONE; sim[soft] = MUS; sim[cav] = CSFC; sim[tis] = WM
sim[ndi.gaussian_filter((cortex | cbcx).astype(np.float32), 1.0) > 0.5] = GM; sim[(thal > 0.5) & tis] = NUC; sim[(put > 0.5) & tis] = NUC; sim[bstem] = BST; sim[dural | edge_d] = DURA; sim[sss | tsin] = VEN
rgba = np.dstack([sim, headm]); Image.fromarray((rgba * 255).astype(np.uint8), "RGBA").resize((512, 512), Image.LANCZOS).save(os.path.join(out, "cbf_head_s.webp"), quality=88, method=6)
prev = img.copy(); prev[vm] = CSFC; Image.fromarray(small(prev)).save(os.path.join(out, "cbf_head_preview.png"))
print("готово; връх на кухината y =", round(ytop, 2), "ликвор", round(float(csf.sum()) / PX ** 2, 1), "cm², тъкан", round(float(tis.sum()) / PX ** 2, 1), "cm², камери", round(float(vm.sum()) / PX ** 2, 2), "cm²")
# контур на главата (cm) за плътната пластина зад среза
import json
cs = max(measure.find_contours(head.astype(np.float32), 0.5), key=len); xy = np.c_[(cs[:, 1] + 0.5) / PX - E, E - (cs[:, 0] + 0.5) / PX]
sl = np.r_[0, np.cumsum(np.linalg.norm(np.diff(xy, axis=0), axis=1))]; ss = np.linspace(0, sl[-1], 140, endpoint=False)
ol = [[round(float(np.interp(t, sl, xy[:, 0])), 2), round(float(np.interp(t, sl, xy[:, 1])), 2)] for t in ss]
json.dump({"outline": ol, "E": E, "CY": CY, "ytop": round(ytop, 3)}, open(os.path.join(out, "cbf_head.json"), "w"), separators=(",", ":"))
print("контур", len(ol))
