#!/usr/bin/env python3
"""Срез през три ентероцита — текстура за тема absorb, етап 6 („Хиломикрони“).

Рисунка в стил оцветена електронна микрография. Единици: µm (= единици на сцената; 5 µm = 5).
Клетки 8,2 × 22 µm (висок цилиндричен епител), микровъси 1,2 µm; ядро базално; над него Голджи; апикално гладък ЕР
(ресинтез на триглицериди); под базалната мембрана — капиляр с фенестри и лактеал с пролуки между ендотелните клетки
(Guyton & Hall, гл. 66). Положенията съвпадат с анимацията в absorb-3d.js (lv.er, lv.route, capY, lacY).

Употреба:  python3 design/tools/sculpt/enterocyte.py <out_dir>   →  absorb_cell.webp (с прозрачност извън тъканта)
"""
import sys, os
import numpy as np
from scipy import ndimage as ndi
from PIL import Image

S = 40                                            # px на µm
XA, XB, YA, YB = -13.3, 13.3, -24.2, 12.8
NX, NY = int((XB - XA) * S), int((YB - YA) * S)
xs = XA + (np.arange(NX) + 0.5) / S; ys = YA + (np.arange(NY) + 0.5) / S
X, Y = np.meshgrid(xs, ys, indexing="ij")
rng = np.random.default_rng(5)

def nz(sig, seed, shape=(NX, NY)):
    n = ndi.gaussian_filter(np.random.default_rng(seed).standard_normal(shape).astype(np.float32), sig); return n / n.std()
N1, N2, N3, N4 = nz(1.2, 1), nz(6, 2), nz(22, 3), nz(60, 4)
c = lambda *v: np.array(v, np.float32)
CYT = c(0.95, 0.80, 0.82); MEM = c(0.45, 0.20, 0.34); MITO = c(0.80, 0.33, 0.43); MITO_D = c(0.55, 0.16, 0.27)
SER = c(0.74, 0.52, 0.76); RER = c(0.60, 0.42, 0.70); GOL = c(0.56, 0.32, 0.66); NUC = c(0.62, 0.56, 0.86); NUC_D = c(0.33, 0.27, 0.58)
LIP = c(0.99, 0.62, 0.47); LP = c(0.96, 0.87, 0.87); BM = c(0.55, 0.36, 0.52); PLAS = c(0.98, 0.84, 0.84); LYM = c(0.93, 0.93, 0.99)
ENDO = c(0.72, 0.36, 0.46); MV = c(0.86, 0.56, 0.66); WEB = c(0.82, 0.60, 0.70); COLL = c(0.86, 0.70, 0.76)

img = np.zeros((NX, NY, 3), np.float32); alpha = np.zeros((NX, NY), np.float32)
def put(mask, col, a=1.0):
    m = mask if mask.dtype == bool else mask > 0
    img[m] = img[m] * (1 - a) + col * a
def soft(d, w): return np.clip(0.5 - d / w, 0, 1)                    # 1 вътре, 0 вън; w = ширина на прехода (µm)
def blend(wt, col):
    img[:] = img * (1 - wt[..., None]) + col * wt[..., None]

def win(cx, cy, r):
    i0, i1 = max(0, int((cx - r - XA) * S)), min(NX, int((cx + r - XA) * S)); j0, j1 = max(0, int((cy - r - YA) * S)), min(NY, int((cy + r - YA) * S))
    return (slice(i0, i1), slice(j0, j1))
def organelle(cx, cy, a, b, rot, wob=0.12, seed=0):
    """Локален прозорец + SDF на елипса с неравен ръб + координати по дългата и късата ос."""
    w = win(cx, cy, max(a, b) * 1.5 + 0.4); x, y = X[w] - cx, Y[w] - cy
    u = x * np.cos(rot) + y * np.sin(rot); v = -x * np.sin(rot) + y * np.cos(rot)
    k = np.sqrt((u / a) ** 2 + (v / b) ** 2) + 1e-6
    d = (k - 1) * min(a, b) + wob * min(a, b) * N3[w] * 0.5 + 0.03 * N2[w]
    return w, d, u, v
def paint(w, wt, col):
    img[w] = img[w] * (1 - wt[..., None]) + col * wt[..., None]

# ── фон: lamina propria с колагенови влакна
tissue_top = 11.0
img[:] = LP * (1 + 0.035 * N3[..., None] + 0.02 * N1[..., None])
fib = nz((14, 1.6), 9); put((fib > 1.25) & (Y < -11.9), COLL, 0.55)
fib2 = nz((3, 11), 10); put((fib2 > 1.7) & (Y < -11.9), COLL, 0.4)

# ── съдове (по дължина): капиляр вляво, лактеал вдясно
def vessel(x0, x1, yc, r, lum, wall, seed, gaps):
    wav = 0.16 * np.sin(X * 1.3 + seed) + 0.12 * N4
    d = np.hypot(np.maximum(np.maximum(x0 + r - X, X - (x1 - r)), 0), Y - yc - wav) - r     # капсула: заоблен (сляп / излизащ от среза) край
    inx = np.ones_like(X)
    blend(soft(d - wall, 0.08) * inx, ENDO)                                    # ендотел
    lumw = soft(d, 0.08) * inx; blend(lumw, lum * (1 + 0.03 * N3[..., None]).mean())
    # ендотелни ядра: изпъкват в лумена
    for k in range(int((min(x1, XB) - max(x0, XA)) / 5.5)):
        cx = max(x0, XA) + 2.2 + k * 5.5 + rng.uniform(-0.8, 0.8); top = k % 2 == 0; cy = yc + (r - 0.25) * (1 if top else -1) + 0.16 * np.sin(cx * 1.3 + seed)
        w, dd, u, v = organelle(cx, cy, 1.5, 0.42, 0.0, 0.1); paint(w, soft(dd, 0.06), ENDO * 0.96); paint(w, soft(dd + 0.14, 0.06), NUC_D * 1.15)
    # фенестри / пролуки: светли прекъсвания в стената
    if gaps:
        g = (np.sin(X * gaps + seed * 3) > 0.93) & (np.abs(d - wall / 2) < wall / 2 + 0.03) & (inx > 0.5)
        put(g, lum, 0.9)
vessel(-30, -2.2, -15.6, 2.45, PLAS, 0.26, 1.0, 7.0)         # капиляр с фенестри
vessel(0.2, 30, -18.9, 4.2, LYM, 0.2, 2.2, 1.9)              # лактеал: тънка стена с пролуки между клетките
# фибробласт в стромата
w, dd, u, v = organelle(-6.5, -21.6, 3.2, 0.5, 0.15, 0.2); paint(w, soft(dd, 0.08), c(0.84, 0.62, 0.72)); w, dd, u, v = organelle(-6.3, -21.55, 1.1, 0.34, 0.15, 0.1); paint(w, soft(dd, 0.06), NUC_D * 1.2)

# ── епител: три клетки
W, HH = 4.1, 11.0
centres = [-8.45, 0.0, 8.45]
ep = (Y > -HH - 0.05) & (Y < HH) & (np.abs(X) < 12.75)
cyt = CYT[None, None] * (1 + 0.04 * N3 + 0.025 * N1 + 0.02 * N2)[..., None]
img[ep] = cyt[ep]
# рибозоми / гликогенови зрънца
put(ep & (nz(0.9, 12) > 2.05), c(0.62, 0.40, 0.58), 0.55)
# терминална мрежа и апикална цитоплазма
blend(soft(np.abs(Y - 10.45) - 0.42, 0.25) * ep, WEB)
fl = nz((5, 0.8), 13); put(ep & (Y > 9.9) & (fl > 1.2), c(0.66, 0.42, 0.58), 0.45)

def cell(cx, seed, hero):
    r = np.random.default_rng(seed)
    # ── ядро (базално): двойна обвивка с пори, хетерохроматин по ръба, ядърце
    nx, ny = cx - 0.2 + (0 if hero else r.uniform(-0.4, 0.4)), -5.6 + (0 if hero else r.uniform(-0.8, 0.8))
    w, d, u, v = organelle(nx, ny, 2.3, 2.7, 0.1, 0.14)
    paint(w, soft(d - 0.1, 0.05), MEM); paint(w, soft(d, 0.05), NUC * (1 + 0.05 * N2[w]).mean())
    het = soft(d + 0.34 + 0.22 * N3[w], 0.12) * (1 - soft(d + 0.5 + 0.22 * N3[w], 0.2)); paint(w, het * (N2[w] > -0.9), NUC_D)
    paint(w, soft(d + 1.0, 0.3) * (N2[w] > 0.9) * 0.8, NUC_D * 1.1)
    pores = (np.sin(np.arctan2(v, u) * 13) > 0.9) & (np.abs(d - 0.05) < 0.08); img[w][pores] = NUC * 1.02
    w2, d2, _, _ = organelle(nx + 0.5, ny + 0.5, 0.62, 0.56, 0, 0.3); paint(w2, soft(d2, 0.1), c(0.24, 0.18, 0.46))
    # ── зърнест ЕР: успоредни цистерни с рибозоми, от двете страни на ядрото и под него
    for (ox, oy, rot) in ((-2.7, -1.2, 1.45), (2.75, -2.6, 1.7)):
        w, d, u, v = organelle(cx + ox + r.uniform(-0.2, 0.2), ny + oy + 5.6 * 0 + (0 if hero else r.uniform(-0.3, 0.3)), 1.9, 0.75, rot, 0.25)
        band = soft(d, 0.2); st = np.sin((v + 0.05 * N2[w]) * 15.5)
        paint(w, band * (st > 0.35), RER); paint(w, band * (np.abs(st - 0.2) < 0.22) * (N1[w] > 0.6), MEM)
    # ── Голджи (над ядрото): 5 извити цистерни + мехурчета с хиломикрони
    gx, gy = cx - 0.2, -3.2 + 0.9
    w = win(gx, gy, 3.6); x, y = X[w] - gx, Y[w] - (gy - 3.4); rr_ = np.hypot(x, y * 1.25); ang = np.arctan2(x, y)
    for k in range(5):
        rad = 3.15 + k * 0.33; dd = np.abs(rr_ - rad - 0.04 * N2[w]) - (0.085 + 0.07 * np.clip(np.abs(ang) / 0.75, 0, 1) ** 3)
        paint(w, soft(dd, 0.05) * (np.abs(ang) < 0.78 - 0.04 * k), GOL * (1.0 + 0.06 * k))
    for k in range(9):
        a_ = r.uniform(-0.8, 0.8); rad = r.uniform(4.75, 5.4); vx, vy = gx + rad * np.sin(a_), gy - 3.4 + rad * np.cos(a_) / 1.25
        wv, dv, _, _ = organelle(vx, vy, 0.25, 0.25, 0, 0.1); paint(wv, soft(dv - 0.05, 0.04), GOL); paint(wv, soft(dv, 0.04), LIP if k % 2 == 0 else CYT)
    # ── гладък ЕР (апикално): мрежа от тръбички и мехурчета; в някои — триглицеридни капки
    for k in range(5):
        yk = 8.6 - k * 1.25
        w = win(cx, yk, 4.0); x = X[w] - cx; y = Y[w] - yk
        j = (x + 3.1) / 1.03; line = y - 0.42 * np.sin(j * 1.6 + k * 1.1) - 0.05 * N2[w]
        th = 0.13 + 0.08 * (np.sin(j * 5.2 + k) > 0.3) + 0.05 * N3[w]
        inside = np.abs(x) < 3.35
        paint(w, soft(np.abs(line) - th - 0.045, 0.04) * inside, SER * 0.82); paint(w, soft(np.abs(line) - th, 0.04) * inside, c(0.93, 0.82, 0.92))
        if not hero:
            for q in range(3):
                dx_ = r.uniform(-2.6, 2.6); wv, dv, _, _ = organelle(cx + dx_, yk + 0.42 * np.sin(((dx_ + 3.1) / 1.03) * 1.6 + k * 1.1), 0.24, 0.24, 0, 0.05)
                if r.random() < 0.45: paint(wv, soft(dv, 0.05), LIP)
    for q in range(26):                                                         # мехурчета на гладкия ЕР между тръбичките
        vx, vy = cx + r.uniform(-3.3, 3.3), r.uniform(2.9, 9.4); wv, dv, _, _ = organelle(vx, vy, r.uniform(0.12, 0.22), r.uniform(0.12, 0.2), 0, 0.1)
        paint(wv, soft(dv - 0.04, 0.04), SER * 0.85); paint(wv, soft(dv, 0.04), c(0.94, 0.84, 0.93))
    # ── митохондрии: двойна мембрана и кристи
    mit = [(-2.6, 2.3, 0.5), (2.7, 1.3, -0.4), (-2.4, -9.6, 0.25), (2.5, -0.2, 1.2), (1.4, 9.75, 0.05), (-2.1, 9.7, -0.08), (2.6, -8.2, 1.0)]
    for (ox, oy, rot) in mit:
        mx, my = cx + ox + (0 if hero else r.uniform(-0.35, 0.35)), oy + (0 if hero else r.uniform(-0.4, 0.4))
        w, d, u, v = organelle(mx, my, 1.05, 0.4, rot, 0.16)
        paint(w, soft(d - 0.06, 0.04), MITO_D); paint(w, soft(d, 0.04), MITO)
        cr = (np.sin(u * 14 + 1.5 * N3[w]) > 0.35) & (np.abs(v) < 0.33); paint(w, soft(d + 0.07, 0.04) * cr, MITO_D * 1.08)
    # ── лизозоми / пероксизоми
    for q in range(3):
        wv, dv, _, _ = organelle(cx + r.uniform(-3, 3), r.uniform(-1.5, 2.2), 0.3, 0.28, 0, 0.1); paint(wv, soft(dv, 0.05), c(0.50, 0.30, 0.52))
for i, cx in enumerate(centres): cell(cx, 30 + i, i == 1)

# ── странични мембрани: вълнисти, с плътна връзка и дезмозоми апикално; базално междуклетъчното пространство е по-широко
for bx in (-12.67, -4.225, 4.225, 12.67):
    wv = 0.10 * np.sin(Y * 2.1 + bx) + 0.07 * np.sin(Y * 5.3 + 2 * bx) * (Y < 7) + 0.03 * N2
    d = np.abs(X - bx - wv)
    gap = 0.035 + 0.11 * np.clip((-Y - 5) / 6, 0, 1) ** 1.5            # разширение към базалната мембрана
    lane = (Y > -HH) & (Y < HH)
    blend(soft(d - gap - 0.055, 0.035) * lane, MEM); blend(soft(d - gap, 0.03) * lane * (gap > 0.05), LP)
    put((d < 0.16) & (np.abs(Y - 10.55) < 0.22), c(0.25, 0.10, 0.25))    # плътна връзка (zonula occludens)
    for yd in (9.2, 6.4, 2.2): put((d < 0.2) & (np.abs(Y - yd) < 0.13), c(0.32, 0.14, 0.30))   # дезмозоми
# базална мембрана
blend(soft(np.abs(Y + HH + 0.25 + 0.05 * N4) - 0.13, 0.06) * (np.abs(X) < 13.2), BM)
blend(soft(np.abs(Y + HH + 0.02) - 0.045, 0.03) * ep, MEM)

# ── микровъси: гребен над апикалната мембрана + гликокаликс
per = 0.235; ph = (X + 0.04 * N4) / per; f = ph - np.floor(ph)
mvh = 1.15 + 0.12 * np.sin(np.floor(ph) * 12.9898) + 0.05 * N3
col_ok = np.abs(((X + 12.675) % 8.45) - 0) > 0.16                      # без микровъс точно над клетъчната граница
inmv = (Y >= HH - 0.02) & (Y < HH + mvh) & (np.abs(X) < 12.6)
core = np.abs(f - 0.5) < 0.30
tipr = np.hypot((f - 0.5) * per, np.maximum(Y - (HH + mvh - 0.07), 0)) < 0.072
m_mem = inmv & (np.abs(f - 0.5) < 0.36) & col_ok & ((Y < HH + mvh - 0.07) | tipr)
m_in = inmv & (np.abs(f - 0.5) < 0.2) & col_ok & (Y < HH + mvh - 0.1)
put(m_mem, MEM * 1.25); put(m_in, MV)
put(m_in & (np.abs(f - 0.5) < 0.045), c(0.62, 0.36, 0.50), 0.7)       # актинова ос
blend(soft(np.abs(Y - HH) - 0.04, 0.03) * (np.abs(X) < 12.7), MEM * 1.1)
gly = (Y >= HH + mvh - 0.05) & (Y < HH + mvh + 0.32) & (np.abs(X) < 12.6) & (N1 > 0.15)

# ── прозрачност: тъкан = под върха на микровъсите (между тях е лумен)
alpha[:] = 0
alpha[(Y < HH) & (np.abs(X) < 13.25) & (Y > YA + 0.15)] = 1
alpha[m_mem] = 1
alpha[gly] = np.maximum(alpha[gly], 0.55); img[gly] = c(0.90, 0.70, 0.80)
img = np.clip(ndi.gaussian_filter(img, (0.6, 0.6, 0)), 0, 1); alpha = np.clip(ndi.gaussian_filter(alpha, 0.5), 0, 1)
out = sys.argv[1]; os.makedirs(out, exist_ok=True)
rgba = np.concatenate([img, alpha[..., None]], 2)
Image.fromarray(np.round(rgba.transpose(1, 0, 2)[::-1] * 255).astype(np.uint8), "RGBA").save(os.path.join(out, "absorb_cell.webp"), quality=86, method=6)
print("готово", NX, NY, "рамка", XA, XB, YA, YB)
