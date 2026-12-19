#!/usr/bin/env python3
"""Чревна лигавица с въси — офлайн скулптура за тема absorb (етапи 1 и 7).

Обемно поле (SDF) → marching cubes → изглаждане → цвят по върхове (тъкан + изпечено засенчване) → GLB.
Единици: mm. Блок 1,7 × 1,0 mm, въси 0,45–0,8 mm високи и 0,11–0,16 mm дебели (Guyton & Hall, гл. 66:
въси 0,5–1 mm; крипти на Либеркюн между основите). Предният срез (z = ZC) минава през оста на
три въси и показва епител, lamina propria, централен лактеал и капиляри.

Срезовете (преден и двата странични) са отделни хистологични текстури: епител с ядрен ред и чашковидни
клетки, lamina propria с капиляри и лактеал, muscularis mucosae, подлигавица, мускулен слой.

Употреба:  python3 design/tools/sculpt/villi.py <out_dir>
Пише: villi.glb (мрежа с цвят по върхове), cut_f.webp / cut_l.webp / cut_r.webp (срезове с прозрачност),
villi.json (къде стоят срезовете, оси на лактеалите, капилярни примки — за частиците в 3D сцената).
"""
import sys, json, os
import numpy as np
from scipy import ndimage as ndi
from scipy.spatial import cKDTree
from skimage import measure
import trimesh, fast_simplification
from skimage.draw import line as sk_line, disk as sk_disk, ellipse as sk_ellipse
from PIL import Image

rng = np.random.default_rng(7)
H = 0.007                                    # стъпка на решетката, mm
X0, X1, Y0, Y1, Z0, Z1 = -0.95, 0.95, -0.47, 0.92, -0.56, 0.36
ZC = 0.30                                    # равнина на предния срез
xs = np.arange(X0, X1 + H, H); ys = np.arange(Y0, Y1 + H, H); zs = np.arange(Z0, Z1 + H, H)
X, Y, Z = np.meshgrid(xs, ys, zs, indexing="ij")
print("решетка", X.shape, X.size / 1e6, "M")

def smin(a, b, k):
    h = np.clip(0.5 + 0.5 * (b - a) / k, 0, 1)
    return b + (a - b) * h - k * h * (1 - h)

def noise(shape, sigma, seed):
    n = ndi.gaussian_filter(np.random.default_rng(seed).standard_normal(shape), sigma, mode="wrap")
    return n / n.std()

# ── въси: шахматно подредени, с разлики във височина, дебелина, наклон и форма (пръст / лист)
vil = []
row_z = [ZC, 0.07, -0.16, -0.39]
for r, z0 in enumerate(row_z):
    n = 6 if r % 2 == 0 else 7
    for i in range(n):
        x0 = (i - (n - 1) / 2) * 0.27 + rng.normal(0, 0.02)
        cut = (r == 0)
        vil.append(dict(x=x0, z=z0 + (0 if cut else rng.normal(0, 0.03)), h=rng.uniform(0.52, 0.8), r=rng.uniform(0.062, 0.084),
                        lx=rng.normal(0, 0.05), lz=(0 if cut else rng.normal(0, 0.05)), el=rng.uniform(1.0, 1.55), ph=rng.uniform(0, 6.28), cut=cut))

def villus_field(v):
    """SDF на една въса: огъната ос, леко сплескано сечение, заоблен и по-широк връх."""
    t = np.clip(Y / v["h"], 0, 1)
    ax = v["x"] + v["lx"] * t * t + 0.012 * np.sin(t * 5 + v["ph"])
    az = v["z"] + v["lz"] * t * t + (0 if v["cut"] else 0.012 * np.cos(t * 4 + v["ph"]))
    rad = v["r"] * (1.12 - 0.22 * t + 0.16 * np.exp(-((t - 0.86) / 0.16) ** 2))      # тясна шийка, бухалковиден връх
    dx = (X - ax) / v["el"]; dz = (Z - az)
    d = np.sqrt(dx * dx + dz * dz) - rad
    top = np.sqrt(dx * dx + dz * dz + (np.maximum(Y - (v["h"] - rad), 0) * 1.0) ** 2) - rad
    return np.where(Y > v["h"] - rad, top, d), ax, az

d = Y + 0.0 + 0.0 * X                                    # под на лигавицата (повърхност при y = 0)
core = np.full(X.shape, 9.0, dtype=np.float32)           # разстояние до оста на най-близката въса (за слоевете)
axes = []
for v in vil:
    f, ax, az = villus_field(v)
    d = smin(d, f, 0.035)
    core = np.minimum(core, f)
    axes.append((v, ax, az))
d = d.astype(np.float32)

# ── крипти на Либеркюн: тесни ямки между основите на въсите
cr = []
cv = sorted([v for v in vil if v["cut"]], key=lambda v: v["x"])
for a, b in zip(cv[:-1], cv[1:]):                        # крипти в равнината на среза, между срязаните въси
    gap = (b["x"] - b["r"] * b["el"]) - (a["x"] + a["r"] * a["el"]); mid = ((b["x"] - b["r"] * b["el"]) + (a["x"] + a["r"] * a["el"])) / 2
    cr += [(mid, ZC)] if gap < 0.11 else [(mid - gap * 0.24, ZC), (mid + gap * 0.24, ZC)]
for _ in range(400):
    x, z = rng.uniform(X0 + 0.05, X1 - 0.05), rng.uniform(Z0 + 0.05, ZC - 0.02)
    if all((x - v["x"]) ** 2 / v["el"] ** 2 + (z - v["z"]) ** 2 > (v["r"] + 0.04) ** 2 for v in vil) and all((x - c[0]) ** 2 + (z - c[1]) ** 2 > 0.075 ** 2 for c in cr):
        cr.append((x, z))
for (x, z) in cr[:66]:
    rr = np.sqrt((X - x) ** 2 + (Z - z) ** 2)
    pit = np.maximum(rr - 0.017 - 0.006 * np.clip(-Y / 0.2, 0, 1), -(Y + 0.2))             # цилиндър надолу до y = −0,2
    d = np.maximum(d, -smin(pit, pit, 0.01) + 0.0)
    d = np.where((rr < 0.05) & (Y > -0.02), smin(d, d, 0.01), d)

# ── повърхностен релеф: едри гънки + ситна „калдъръмена“ настилка от ентероцити
d += 0.010 * noise(X.shape, 6, 1).astype(np.float32) + 0.0035 * noise(X.shape, 2.2, 2).astype(np.float32)
d += 0.0022 * noise(X.shape, 1.0, 3).astype(np.float32) * (Y > -0.02)

# ── блок: дъно, страни, преден срез
lumen = d < 0                                             # тъкан без отрязването (за дълбочината под лумена)
XA, XB, ZA = X0 + 3 * H, X1 - 3 * H, Z0 + 3 * H
solid = lumen & (Y > Y0 + 2 * H) & (X > XA) & (X < XB) & (Z > ZA) & (Z < ZC)

# ── оси на срязаните въси: лактеал и капилярна примка (за текстурата на среза и за частиците в сцената)
paths = {"lacteal": [], "cap": []}; YVE, YLY = -0.298, -0.338        # височина на венулата и на лимфния съд в подлигавицата
def axis_x(v, y):
    t = np.clip(y / v["h"], 0, 1); return v["x"] + v["lx"] * t * t + 0.012 * np.sin(t * 5 + v["ph"])
for v in vil:
    if not v["cut"]: continue
    yy = np.linspace(v["h"] - v["r"] - 0.045, YLY, 22)
    paths["lacteal"].append([[float(axis_x(v, b)), float(b)] for b in yy])
    top = v["h"] - 0.05; off = v["r"] * v["el"] - 0.04
    rc = min(0.06, off)
    up = [[float(axis_x(v, b) - (off + 0.006 * np.sin(b * 60 + v["ph"])) * (1.0 if b < top - rc else np.sqrt(max(0, 1 - ((b - top + rc) / rc) ** 2)))), float(b)]
          for b in np.concatenate([np.linspace(YVE, top - rc, 26), top - rc + rc * np.sin(np.linspace(0, np.pi / 2, 9))[1:]])]
    dn = [[float(2 * axis_x(v, q[1]) - q[0]), q[1]] for q in up[::-1]]
    paths["cap"].append(up + dn)

# ── мрежа
vol = ndi.gaussian_filter(solid.astype(np.float32), 0.85)
V, F, _, _ = measure.marching_cubes(vol, 0.5, spacing=(H, H, H))
V += np.array([X0, Y0, Z0])
print("mc", len(V), len(F))
V2, F2 = fast_simplification.simplify(V.astype(np.float32), F.astype(np.int64), target_count=52000, agg=3)
m = trimesh.Trimesh(V2, F2, process=True)
trimesh.smoothing.filter_taubin(m, lamb=0.5, nu=-0.53, iterations=5)
m.fix_normals()
V2 = np.asarray(m.vertices); N = np.asarray(m.vertex_normals)
print("опростена", len(V2), len(m.faces))

def sample(a, P):
    return ndi.map_coordinates(a, ((P - np.array([X0, Y0, Z0])) / H).T, order=1, mode="nearest")

C_EPI = np.array([0.80, 0.40, 0.46]); C_EPI_T = np.array([0.93, 0.60, 0.61])     # епител: розов, по-светъл по върховете
C_LP = np.array([0.94, 0.74, 0.73]); C_MM = np.array([0.60, 0.19, 0.26])        # lamina propria; muscularis mucosae
C_SUB = np.array([0.92, 0.79, 0.79]); C_MUS = np.array([0.70, 0.27, 0.31])      # подлигавица; мускулен слой
C_NUC = np.array([0.42, 0.24, 0.50]); C_GOB = np.array([0.80, 0.74, 0.92])      # ядра (виолетови); чашковидни клетки (светлолилави)
C_LAC = np.array([0.93, 0.92, 0.98]); C_CAP = np.array([0.74, 0.07, 0.13]); C_VEN = np.array([0.30, 0.34, 0.66])

# ── цвят по върхове (луменната страна): по-светли върхове, тъмни крипти, мозайка от клетки, чашковидни клетки
yv = V2[:, 1]; tip = np.clip(yv / 0.7, 0, 1)
L_EPI = np.array([0.90, 0.58, 0.61]); L_TIP = np.array([0.98, 0.76, 0.75])   # луменна повърхност (шейдърът я третира като sRGB → по-светли стойности)
col = L_EPI[None] * (0.86 + 0.14 * tip)[:, None] + (L_TIP - L_EPI)[None] * (tip ** 2.2)[:, None]
col[yv < 0.0] *= 0.9
mz = sample(noise(X.shape, 1.0, 12).astype(np.float32), V2)
col *= (1 + 0.085 * np.clip(mz, -2, 2))[:, None]
gn = sample(noise(X.shape, 1.25, 11).astype(np.float32), V2)
gob = (gn > 1.95) & (yv > 0.03)
col[gob] = col[gob] * 0.5 + np.array([0.90, 0.86, 0.98]) * 0.5
occ = ndi.gaussian_filter(lumen.astype(np.float32), 5.0)        # изпечено засенчване: колко е затворено пространството над върха
ao = 1 - np.clip((sample(occ, V2 + N * 0.035) - 0.16) / 0.6, 0, 1)
col = np.clip(col * (0.66 + 0.34 * ao ** 0.85)[:, None], 0, 1)
flat = (V2[:, 2] > ZC - 2.2 * H) | (V2[:, 0] < XA + 2.2 * H) | (V2[:, 0] > XB - 2.2 * H) | (V2[:, 2] < ZA + 2.2 * H) | (yv < Y0 + 4 * H)
col[flat] = C_LP * 0.8                                          # срезовете се покриват от текстурите
rgba = np.concatenate([np.round(col * 255), np.full((len(col), 1), 255)], 1).astype(np.uint8)
out = sys.argv[1]; os.makedirs(out, exist_ok=True)
def write_glb(path, P, Nn, C, Fi):
    import struct
    assert len(P) < 65536
    pos = P.astype("<f4").tobytes(); nor = np.concatenate([np.clip(np.round(Nn * 127), -127, 127), np.zeros((len(Nn), 1))], 1).astype("i1").tobytes()
    colb = C.astype("u1").tobytes(); ind = Fi.astype("<u2").tobytes(); ind += b"\0" * (-len(ind) % 4)
    bins = [pos, nor, colb, ind]; offs = np.cumsum([0] + [len(b) for b in bins])
    gl = {"asset": {"version": "2.0", "generator": "PhysioNova sculpt/villi.py"}, "extensionsUsed": ["KHR_mesh_quantization"], "extensionsRequired": ["KHR_mesh_quantization"],
          "scene": 0, "scenes": [{"nodes": [0]}], "nodes": [{"mesh": 0, "name": "villi"}], "materials": [{"name": "mucosa", "pbrMetallicRoughness": {"metallicFactor": 0, "roughnessFactor": 0.55}}],
          "meshes": [{"name": "villi", "primitives": [{"attributes": {"POSITION": 0, "NORMAL": 1, "COLOR_0": 2}, "indices": 3, "material": 0}]}],
          "buffers": [{"byteLength": int(offs[-1])}],
          "bufferViews": [{"buffer": 0, "byteOffset": int(offs[0]), "byteLength": len(pos), "byteStride": 12, "target": 34962}, {"buffer": 0, "byteOffset": int(offs[1]), "byteLength": len(nor), "byteStride": 4, "target": 34962},
                          {"buffer": 0, "byteOffset": int(offs[2]), "byteLength": len(colb), "byteStride": 4, "target": 34962}, {"buffer": 0, "byteOffset": int(offs[3]), "byteLength": Fi.size * 2, "target": 34963}],
          "accessors": [{"bufferView": 0, "componentType": 5126, "count": len(P), "type": "VEC3", "min": P.min(0).astype(float).tolist(), "max": P.max(0).astype(float).tolist()},
                        {"bufferView": 1, "componentType": 5120, "normalized": True, "count": len(P), "type": "VEC3"},
                        {"bufferView": 2, "componentType": 5121, "normalized": True, "count": len(P), "type": "VEC4"},
                        {"bufferView": 3, "componentType": 5123, "count": int(Fi.size), "type": "SCALAR"}]}
    js = json.dumps(gl, separators=(",", ":")).encode(); js += b" " * (-len(js) % 4); body = b"".join(bins)
    open(path, "wb").write(struct.pack("<III", 0x46546C67, 2, 28 + len(js) + len(body)) + struct.pack("<II", len(js), 0x4E4F534A) + js + struct.pack("<II", len(body), 0x004E4942) + body)
write_glb(os.path.join(out, "villi.glb"), V2, N, rgba, np.asarray(m.faces))
print("мрежа", len(m.vertices), len(m.faces))

# ── хистологичен срез: 2D рисунка върху разрез на полето (K пъти по-ситна от решетката)
K = 4; PX = H / K
def section(mask, lum2, u0, name, cut_paths, seed):
    """mask[nu, ny] — тъкан в равнината; u0 — начало по хоризонталата (mm). Връща размери за сцената."""
    rg = np.random.default_rng(seed)
    f = ndi.zoom(ndi.gaussian_filter(mask.astype(np.float32), 0.7), K, order=1)
    M = f > 0.5; nu, ny = M.shape
    U = u0 + (np.arange(nu) + 0.5) * PX; Yc = Y0 + (np.arange(ny) + 0.5) * PX
    UU, YY = np.meshgrid(U, Yc, indexing="ij")
    L2 = ndi.zoom(ndi.gaussian_filter(lum2.astype(np.float32), 0.7), K, order=1) > 0.5   # тъкан без отрязването: страните и дъното не са лумен
    dl = ndi.distance_transform_edt(np.pad(L2, ((0, 0), (8, 0)), constant_values=True))[:, 8:] * PX
    gx, gy = np.gradient(ndi.gaussian_filter(dl, 2.0))
    img = np.zeros((nu, ny, 3), np.float32)
    EP = 0.027
    wav = 0.008 * np.sin(UU * 21) + 0.004 * np.sin(UU * 57 + 1)
    yb = YY + wav
    # слоеве
    img[:] = C_LP
    img[yb < -0.225] = C_MM; img[yb < -0.262] = C_SUB; img[yb < -0.365] = C_MUS
    fib = ndi.gaussian_filter(rg.standard_normal((nu, ny)).astype(np.float32), (9, 1.2)); fib /= fib.std()
    grain = ndi.gaussian_filter(rg.standard_normal((nu, ny)).astype(np.float32), 0.8); grain /= grain.std()
    img *= (1 + 0.05 * fib + 0.03 * grain)[..., None]
    mm = (yb < -0.225) & (yb >= -0.262); img[mm] *= (1 + 0.12 * np.sin(UU[mm] * 150 + 4 * fib[mm]))[:, None]
    mu = yb < -0.365
    img[mu & (yb > -0.418)] *= 0.93                                         # циркулярен слой (срязан напречно): по-тъмен, на точки
    img[mu] *= (1 + 0.13 * np.sin(UU[mu] * 120 + 5 * fib[mu]) * (yb[mu] < -0.418) + 0.10 * grain[mu] * (yb[mu] >= -0.418))[:, None]
    # клетки в lamina propria и подлигавицата: редки виолетови ядра
    lp = M & (dl > EP + 0.004) & (yb > -0.365)
    nn = int(lp.sum() * PX * PX * 5200)
    idx = np.argwhere(lp); pick = idx[rg.choice(len(idx), nn, replace=False)]
    for (i, j) in pick:
        rr, cc = sk_ellipse(i, j, rg.uniform(1.2, 2.1), rg.uniform(1.0, 1.7), shape=(nu, ny)); img[rr, cc] = img[rr, cc] * 0.35 + C_NUC * 0.65
    def stroke(P, w, c, a=1.0):
        P = np.array(P); ii = (P[:, 0] - u0) / PX; jj = (P[:, 1] - Y0) / PX
        t = np.linspace(0, len(P) - 1, int(len(P) * 60)); xi = np.interp(t, np.arange(len(P)), ii); yj = np.interp(t, np.arange(len(P)), jj)
        lay = np.zeros((nu, ny), bool); lay[np.clip(xi.astype(int), 0, nu - 1), np.clip(yj.astype(int), 0, ny - 1)] = True
        lay = ndi.binary_dilation(lay, iterations=max(1, int(w / PX / 2))) & M & (dl > EP * 0.9)
        img[lay] = img[lay] * (1 - a) + np.array(c) * a
        return lay
    # лактеал (млечен съд) и капилярна примка в срязаните въси
    for P in cut_paths.get("lacteal", []):
        wall = stroke(P, 0.034, C_NUC * 0.5 + C_LP * 0.5, 0.8); lum = stroke(P, 0.024, C_LAC)
    for P in cut_paths.get("cap", []):
        stroke(P, 0.0105, C_CAP * 0.7); stroke(P, 0.0055, C_CAP * 1.12)
    # съдове в подлигавицата: артериола, венула, лимфен съд (напречно срязани)
    if cut_paths:                                                             # надлъжно срязани: венула (към порталната вена) и лимфен съд
        for yv_, w_, c_, cw_ in ((YLY, 0.03, C_LAC, C_NUC * 0.55 + C_LP * 0.45), (YVE, 0.024, C_CAP * 0.8, C_MM)):
            line = [[u0 + i * 0.02, yv_ + 0.004 * np.sin(i * 0.7)] for i in range(int(nu * PX / 0.02) + 2)]
            stroke(line, w_ + 0.009, cw_, 0.9); stroke(line, w_, c_)
    for P in cut_paths.get("lacteal", []): stroke(P[-6:], 0.024, C_LAC)
    for k in range(0 if cut_paths else int(nu * PX / 0.2)):
        cu = int(rg.uniform(40, nu - 40)); cj = int((-0.315 + rg.uniform(-0.012, 0.012) - Y0) / PX); kind = k % 3
        ra = rg.uniform(9, 14); rb = ra * rg.uniform(0.55, 0.85)
        rr, cc = sk_ellipse(cu, cj, ra + 2.5, rb + 2.5, shape=(nu, ny)); img[rr, cc] = [C_MM, C_VEN * 0.7, C_NUC * 0.6 + C_LP * 0.4][kind]
        rr, cc = sk_ellipse(cu, cj, ra, rb, shape=(nu, ny)); img[rr, cc] = [C_CAP, C_VEN, C_LAC][kind]
    # епител: основен цвят, клетъчни граници, базален ред ядра, чашковидни клетки, четковидна ивица
    ep = M & (dl <= EP)
    img[ep] = C_EPI * 1.02 * (1 + 0.04 * grain[ep])[:, None] + (C_EPI_T - C_EPI) * np.clip(1 - dl[ep] / EP, 0, 1)[:, None] * 0.55
    for cs in measure.find_contours(dl * M, EP * 0.64):
        if len(cs) < 30: continue
        seg = np.sqrt((np.diff(cs, axis=0) ** 2).sum(1)); arc = np.concatenate([[0], np.cumsum(seg)])
        step = 0.0068 / PX; t = np.arange(0, arc[-1], step); pi = np.interp(t, arc, cs[:, 0]); pj = np.interp(t, arc, cs[:, 1])
        for q, (a, b) in enumerate(zip(pi, pj)):
            i, j = int(a), int(b)
            if not (2 < i < nu - 2 and 2 < j < ny - 2) or not M[i, j]: continue
            g = np.array([gx[i, j], gy[i, j]]); g /= (np.hypot(*g) + 1e-6)
            # граница между две клетки: тънка по-тъмна линия по нормалата
            p0 = np.array([a, b]) - g * (EP * 0.62 / PX) + np.array([-g[1], g[0]]) * step * 0.5; p1 = p0 + g * (EP * 0.95 / PX)
            rr, cc = sk_line(int(p0[0]), int(p0[1]), int(p1[0]), int(p1[1])); ok = (rr >= 0) & (rr < nu) & (cc >= 0) & (cc < ny); rr, cc = rr[ok], cc[ok]; ok = ep[rr, cc]
            img[rr[ok], cc[ok]] *= 0.86
            if rg.random() < 0.085:                                           # чашковидна клетка: светла капка в апикалната половина
                c = np.array([a, b]) - g * (EP * 0.34 / PX)
                rr, cc = sk_ellipse(c[0], c[1], 3.2, 4.6, shape=(nu, ny), rotation=np.arctan2(g[0], g[1])); ok = ep[rr, cc]; img[rr[ok], cc[ok]] = C_GOB
            else:                                                             # ядро: продълговато, в базалната третина
                c = np.array([a, b]) + g * (rg.uniform(-0.6, 1.3))
                rr, cc = sk_ellipse(c[0], c[1], 1.5, 2.9, shape=(nu, ny), rotation=np.arctan2(g[0], g[1])); ok = ep[rr, cc]; img[rr[ok], cc[ok]] = C_NUC
    bb = M & (dl <= 0.0042); img[bb] = C_EPI_T * 0.97                         # четковидна ивица
    bm = M & (np.abs(dl - EP) < 0.0013); img[bm] *= 0.8                       # базална мембрана
    img = np.clip(ndi.gaussian_filter(img, (0.55, 0.55, 0)), 0, 1)
    al = ndi.gaussian_filter(ndi.binary_erosion(M, iterations=1).astype(np.float32), 0.6)
    rgba = np.concatenate([img, al[..., None]], 2)
    im = Image.fromarray(np.round(rgba.transpose(1, 0, 2)[::-1] * 255).astype(np.uint8), "RGBA")
    im.save(os.path.join(out, name + ".webp"), quality=86, method=6)
    return dict(u0=round(float(u0), 4), u1=round(float(u0 + nu * PX), 4), y0=Y0, y1=round(float(Y0 + ny * PX), 4), w=nu, h=ny)

def ix(a, v0): return int(round((a - v0) / H))
meta = {"cuts": {}, "box": [XA, XB, Y0 + 2 * H, ZA, ZC], "yve": YVE, "yly": YLY}
kz = ix(ZC, Z0) - 2; meta["cuts"]["f"] = dict(section(vol[:, :, kz] > 0.5, lumen[:, :, kz], X0, "absorb_cut_f", paths, 21), plane=round(ZC - H * 0.5, 4))
kx = ix(XA, X0) + 2; meta["cuts"]["l"] = dict(section(vol[kx, :, :].T > 0.5, lumen[kx, :, :].T, Z0, "absorb_cut_l", {}, 22), plane=round(XA + H * 0.5, 4))
kx = ix(XB, X0) - 2; meta["cuts"]["r"] = dict(section(vol[kx, :, :].T > 0.5, lumen[kx, :, :].T, Z0, "absorb_cut_r", {}, 23), plane=round(XB - H * 0.5, 4))
rnd = lambda o: [[round(c, 4) for c in p] for p in o]
meta["lacteal"] = [rnd(p) for p in paths["lacteal"]]; meta["cap"] = [rnd(p) for p in paths["cap"]]
meta["villi"] = [dict(x=round(v["x"], 4), z=round(v["z"], 4), h=round(v["h"], 4), r=round(v["r"], 4), cut=bool(v["cut"])) for v in vil]
json.dump(meta, open(os.path.join(out, "villi.json"), "w"))
print("готово", {k: (c["w"], c["h"]) for k, c in meta["cuts"].items()})
