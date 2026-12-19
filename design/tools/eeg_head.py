"""Глава на пациента за темата eeg (вместо главата на манекена от m/patient_supine.txt).
Източник: „Male Head Textured“ — Daniel (danielpetrov), Sketchfab, CC BY 4.0,
https://sketchfab.com/3d-models/male-head-textured-57058a999dee423899cc712099e328de
Скриптът: 1) затваря очите (кръпка от клепач върху отвора + дорисувана кожа и линия на миглите в текстурата),
2) затваря ноздрите, устата и ушните канали с тъмни капачки и удължава шията надолу (влиза в ризата), 3) мащабира и мести главата в координатите на тялото
(m/patient_supine.txt: x настрани, y към темето, z напред; метри), така че темето, челото и тилът да съвпаднат,
4) записва GLB (JPEG текстури: цвят и нормали) като base64 в site/m/org_eeg_head.txt и отпечатва ориентирите.
Употреба: python3 -I eeg_head.py <head.glb> <patient_supine.txt> <out.txt> [папка за контролни снимки]
Нужни: numpy, scipy, opencv-python-headless."""
import sys, json, struct, base64, io
from collections import defaultdict
import numpy as np, cv2
from scipy.spatial import Delaunay
SRC, BODY, OUT = sys.argv[1], sys.argv[2], sys.argv[3]; DBG = sys.argv[4] if len(sys.argv) > 4 else None
f = open(SRC, "rb"); f.read(12); l, _ = struct.unpack("<II", f.read(8)); J = json.loads(f.read(l)); l2, _ = struct.unpack("<II", f.read(8)); B = f.read(l2)
CT = {5126: ("f", 4), 5123: ("H", 2), 5125: ("I", 4)}; NC = {"SCALAR": 1, "VEC2": 2, "VEC3": 3, "VEC4": 4}
def get(i):
    a = J["accessors"][i]; v = J["bufferViews"][a["bufferView"]]; dt, sz = CT[a["componentType"]]; n = NC[a["type"]]
    off = v.get("byteOffset", 0) + a.get("byteOffset", 0); st = v.get("byteStride", sz * n)
    return np.ndarray((a["count"], n), dtype="<" + dt, buffer=B, offset=off, strides=(st, sz)).astype(np.float64)
def img(k):
    v = J["bufferViews"][J["images"][k]["bufferView"]]; o = v.get("byteOffset", 0)
    return cv2.imdecode(np.frombuffer(B[o:o + v["byteLength"]], np.uint8), cv2.IMREAD_COLOR)
pr = J["meshes"][0]["primitives"][0]
V = get(pr["attributes"]["POSITION"]); UV = get(pr["attributes"]["TEXCOORD_0"]); F = get(pr["indices"]).astype(int).reshape(-1, 3)
V = np.c_[V[:, 0], V[:, 2], -V[:, 1]]                      # матрицата на възела: Z нагоре → Y нагоре, лицето към +z
sg = J["materials"][0]["extensions"]["KHR_materials_pbrSpecularGlossiness"]
COL = img(J["textures"][sg["diffuseTexture"]["index"]]["source"]); NRM = img(J["textures"][J["materials"][0]["normalTexture"]["index"]]["source"])
H, W = COL.shape[:2]; px = lambda uv: np.c_[uv[:, 0] * W, uv[:, 1] * H]

# ---- отвори (ръбове с едно лице) ----
key = np.round(V * 1e5).astype(np.int64); _, inv = np.unique(key, axis=0, return_inverse=True); inv = inv.ravel()
ec = defaultdict(list)
for t in F:
    for a, b in ((t[0], t[1]), (t[1], t[2]), (t[2], t[0])): ec[(min(inv[a], inv[b]), max(inv[a], inv[b]))].append((a, b))
nxt = {}
for e, lst in ec.items():
    if len(lst) == 1: a, b = lst[0]; nxt[inv[a]] = (inv[b], a, b)       # посоката на лицето
loops = []; seen = set()
for s in list(nxt):
    if s in seen: continue
    lp = []; x = s
    while x not in seen: seen.add(x); nb, a, b = nxt[x]; lp.append(a); x = nb
    loops.append(np.array(lp))
def kind(lp):
    P = np.array([V[i] for i in lp]); c = P.mean(0); s = np.ptp(P, 0)
    if s.max() > 0.15: return "neck"
    if abs(c[0]) > 0.03 and c[2] > 0.08 and s[0] > 0.025: return "eye"
    if abs(c[0]) < 0.004: return "mouth"
    if c[2] > 0.1: return "nostril"
    return "ear"
V = list(map(tuple, V)); UVl = list(map(tuple, UV)); F = [tuple(t) for t in F]; eyes = []
def inside(poly, p):
    x, y = p; n = len(poly); c = False
    for i in range(n):
        x1, y1 = poly[i]; x2, y2 = poly[(i + 1) % n]
        if (y1 > y) != (y2 > y) and x < (x2 - x1) * (y - y1) / (y2 - y1) + x1: c = not c
    return c
def fill(lp, step, bulge):
    """Кръпка върху отвор: триангулация в UV, позиции — хармонична интерполация от ръба (+ издутина по нормалата)."""
    P = np.array([V[i] for i in lp]); U = np.array([UVl[i] for i in lp]); n = len(lp)
    mn, mx = U.min(0), U.max(0); pts = [tuple(u) for u in U]
    if step:
        gx = np.arange(mn[0] + step / 2, mx[0], step); gy = np.arange(mn[1] + step / 2, mx[1], step)
        for a in gx:
            for b in gy:
                if inside(U, (a, b)) and min(np.hypot(U[:, 0] - a, U[:, 1] - b)) > step * 0.45: pts.append((a, b))
    if len(pts) == n: pts.append(tuple(U.mean(0)))
    pts = np.array(pts); tri = [t for t in Delaunay(pts).simplices if inside(U, pts[t].mean(0))]
    m = len(pts); X = np.zeros((m, 3)); X[:n] = P; nb = defaultdict(set)
    for t in tri:
        for a in t:
            for b in t:
                if a != b: nb[a].add(b)
    X[n:] = P.mean(0)
    for _ in range(400):
        for i in range(n, m): X[i] = np.mean([X[j] for j in nb[i]], 0)
    c = P.mean(0); _, _, vt = np.linalg.svd(P - c); nrm = vt[2] * (1 if vt[2][2] > 0 else -1); ax = vt[0], vt[1]
    if bulge:
        a0 = np.abs((P - c) @ ax[0]).max(); a1 = np.abs((P - c) @ ax[1]).max()
        for i in range(n, m):
            d = X[i] - c; r2 = (d @ ax[0] / a0) ** 2 + (d @ ax[1] / a1) ** 2; X[i] = X[i] + nrm * bulge * max(0.0, 1 - r2) ** 0.8
    base = len(V); idx = list(lp) + list(range(base, base + m - n))
    for i in range(n, m): V.append(tuple(X[i])); UVl.append(tuple(pts[i]))
    for t in tri:
        a, b, c3 = (idx[k] for k in t); nn = np.cross(np.array(V[b]) - V[a], np.array(V[c3]) - V[a])
        F.append((a, b, c3) if nn @ nrm > 0 else (a, c3, b))
    return U, X[n:], nrm
for lp in loops:
    k = kind(lp); P = np.array([V[i] for i in lp])
    if k == "neck":          # „пола“ под ръба на шията: шията влиза в ризата без пролука при тила
        c = P.mean(0); base = len(V)
        for i in lp: q = np.array(V[i]); q = c + (q - c) * [0.93, 1, 0.93]; V.append((q[0], q[1] - 0.1, q[2])); UVl.append(UVl[i])
        for j in range(len(lp)): a, b_ = lp[j], lp[(j + 1) % len(lp)]; a2, b2 = base + j, base + (j + 1) % len(lp); F.append((b_, a, a2)); F.append((b_, a2, b2))
        continue
    if k == "eye":
        U, Xi, nrm = fill(lp, 0.0035, 0.0045); c = P.mean(0) + nrm * 0.0045; eyes.append(c)
        # текстура: кожа върху отвора и върху тъмния контур на горния клепач; линия на миглите долу
        up = U[np.argmax(P[:, 1])] - U.mean(0); up = up / np.hypot(*up); poly = px(U); upx = up * [W, H]; upx = upx / np.hypot(*upx)
        mask = np.zeros((H, W), np.uint8)
        for sft in (0, 4, 8, 12): cv2.fillPoly(mask, [np.round(poly + upx * sft).astype(np.int32)], 255)
        mask = cv2.dilate(mask, np.ones((7, 7), np.uint8))
        COL[:] = cv2.inpaint(COL, mask, 9, cv2.INPAINT_TELEA); NRM[:] = cv2.inpaint(NRM, mask, 9, cv2.INPAINT_TELEA)
        sm = cv2.GaussianBlur(COL, (0, 0), 3); mk = cv2.GaussianBlur(mask, (0, 0), 2)[..., None] / 255.0; COL[:] = (COL * (1 - mk) + sm * mk).astype(np.uint8)
        # оста между ъглите на окото; за всяка колона — точка на 82 % към долния ръб
        ctr = poly.mean(0); d = poly - ctr; _, _, vt = np.linalg.svd(d); a0 = vt[0]; a1 = -upx if (-upx) @ vt[1] > 0 else -upx
        a1 = -upx; s = d @ a0; lo, hi = s.min(), s.max(); line = []
        for t in np.linspace(0.02, 0.98, 40):
            x = lo + (hi - lo) * t; col = [];
            for i in range(len(poly)):
                p1, p2 = d[i], d[(i + 1) % len(poly)]; s1, s2 = p1 @ a0, p2 @ a0
                if (s1 - x) * (s2 - x) <= 0 and s1 != s2: col.append((p1 + (p2 - p1) * (x - s1) / (s2 - s1)) @ a1)
            if len(col) >= 2: line.append(ctr + a0 * x + a1 * (min(col) + (max(col) - min(col)) * 0.8))
        line = np.array(line); ov = np.zeros((H, W), np.float32)
        cv2.polylines(ov, [np.round(line * 8).astype(np.int32)], False, 1.0, 3, cv2.LINE_AA, 3)
        for i in range(2, len(line) - 2, 2):       # мигли: къси чертички надолу
            p = line[i]; q = p + a1 * 4.5 + a0 * (i / len(line) - 0.5) * 3; cv2.line(ov, tuple(np.round(p * 8).astype(int)), tuple(np.round(q * 8).astype(int)), 0.7, 1, cv2.LINE_AA, 3)
        ov = cv2.GaussianBlur(ov, (0, 0), 0.8)[..., None]; dark = np.array([38, 34, 48], np.float32)   # BGR
        COL[:] = (COL * (1 - 0.8 * ov) + dark * 0.8 * ov).astype(np.uint8)
    else:
        U, _, _ = fill(lp, 0, 0); m2 = np.zeros((H, W), np.uint8); cv2.fillPoly(m2, [np.round(px(U)).astype(np.int32)], 255)
        m2 = cv2.GaussianBlur(cv2.dilate(m2, np.ones((3, 3), np.uint8)), (0, 0), 1.2)[..., None] / 255.0
        dark = np.array({"mouth": [52, 44, 82], "nostril": [30, 26, 44], "ear": [34, 30, 50]}[k], np.float32)
        COL[:] = (COL * (1 - m2) + dark * m2).astype(np.uint8)
V = np.array(V); UV = np.array(UVl); F = np.array(F)

# ---- напасване към тялото ----
b = base64.b64decode(open(BODY).read()); nv, nf = struct.unpack("<II", b[:8]); mn = np.array(struct.unpack("<3f", b[8:20])); sz = np.array(struct.unpack("<3f", b[20:32]))
Pb = mn + np.frombuffer(b[32:32 + nv * 6], dtype="<u2").reshape(nv, 3) / 65535 * sz
def span(P, lo, hi):
    top = P[:, 1].max(); L = P[:, 1].max() - 0; m = (np.abs(P[:, 0]) < 0.03 * (1 if P is Pb else 1.5)) & (P[:, 1] > top - hi) & (P[:, 1] < top - lo); return top, P[m, 2].min(), P[m, 2].max()
tb, zBb, zFb = span(Pb, 0.06, 0.12); th, zBh, zFh = span(V, 0.09, 0.18); S = (zFb - zBb) / (zFh - zBh)
tr = lambda P: np.c_[P[:, 0] * S, tb + (P[:, 1] - th) * S, (zBb + zFb) / 2 + (P[:, 2] - (zBh + zFh) / 2) * S]
V = tr(V); eyes = tr(np.array(eyes)); eyes = eyes[np.argsort(-eyes[:, 0])]
top = V[:, 1].max(); m = (np.abs(V[:, 0]) < 0.012) & (V[:, 1] > top - 0.25) & (V[:, 1] < top - 0.2); chin = V[m][np.argmax(V[m][:, 2])]
m = (np.abs(V[:, 0]) < 0.03) & (V[:, 1] > top - 0.12) & (V[:, 1] < top - 0.06); zB, zF = V[m, 2].min(), V[m, 2].max()
# гладки нормали (по заварени върхове)
key = np.round(V * 2e5).astype(np.int64); _, inv = np.unique(key, axis=0, return_inverse=True); inv = inv.ravel()
fn = np.cross(V[F[:, 1]] - V[F[:, 0]], V[F[:, 2]] - V[F[:, 0]]); Nw = np.zeros((inv.max() + 1, 3))
for k in range(3): np.add.at(Nw, inv[F[:, k]], fn)
N = Nw[inv]; N /= np.maximum(np.linalg.norm(N, axis=1, keepdims=True), 1e-12)
LM = {"top": round(float(top), 4), "zB": round(float(zB), 4), "zF": round(float(zF), 4), "eyes": np.round(eyes, 4).tolist(), "chin": np.round(chin, 4).tolist(), "S": round(float(S), 4)}
# малко по-топла кожа (към розово, не към жълто)
hsv = cv2.cvtColor(COL, cv2.COLOR_BGR2HSV).astype(np.float32); lum = hsv[..., 2] / 255.0; hsv[..., 1] = np.clip(hsv[..., 1] * (1.0 + 0.22 * np.clip((lum - 0.35) / 0.25, 0, 1)), 0, 255); COL = cv2.cvtColor(hsv.astype(np.uint8), cv2.COLOR_HSV2BGR)
COL = np.clip(COL.astype(np.float32) * [0.99, 0.992, 1.02], 0, 255).astype(np.uint8)
if DBG: cv2.imwrite(DBG + "/tex_col.png", COL); cv2.imwrite(DBG + "/tex_nrm.png", NRM)
jc = cv2.imencode(".jpg", COL, [cv2.IMWRITE_JPEG_QUALITY, 88])[1].tobytes(); jn = cv2.imencode(".jpg", NRM, [cv2.IMWRITE_JPEG_QUALITY, 84])[1].tobytes()
# ---- GLB ----
chunks = []; views = []
def add(data, target=None):
    off = sum(len(c) for c in chunks); pad = (4 - len(data) % 4) % 4; chunks.append(data + b"\0" * pad); v = {"buffer": 0, "byteOffset": off, "byteLength": len(data)}
    if target: v["target"] = target
    views.append(v); return len(views) - 1
vp = add(V.astype("<f4").tobytes(), 34962); vn = add(N.astype("<f4").tobytes(), 34962); vu = add(UV.astype("<f4").tobytes(), 34962); vi = add(F.astype("<u2").tobytes(), 34963); ic = add(jc); in_ = add(jn)
G = {"asset": {"version": "2.0", "generator": "eeg_head.py"}, "scene": 0, "scenes": [{"nodes": [0]}], "nodes": [{"mesh": 0, "name": "head", "extras": LM}],
     "meshes": [{"name": "head", "primitives": [{"attributes": {"POSITION": 0, "NORMAL": 1, "TEXCOORD_0": 2}, "indices": 3, "material": 0}]}],
     "materials": [{"name": "skin", "pbrMetallicRoughness": {"baseColorTexture": {"index": 0}, "metallicFactor": 0, "roughnessFactor": 0.62}, "normalTexture": {"index": 1, "scale": 0.7}, "doubleSided": False}],
     "textures": [{"sampler": 0, "source": 0}, {"sampler": 0, "source": 1}], "samplers": [{"magFilter": 9729, "minFilter": 9987, "wrapS": 33071, "wrapT": 33071}],
     "images": [{"bufferView": ic, "mimeType": "image/jpeg"}, {"bufferView": in_, "mimeType": "image/jpeg"}],
     "accessors": [{"bufferView": vp, "componentType": 5126, "count": len(V), "type": "VEC3", "min": V.min(0).tolist(), "max": V.max(0).tolist()},
                   {"bufferView": vn, "componentType": 5126, "count": len(V), "type": "VEC3"}, {"bufferView": vu, "componentType": 5126, "count": len(V), "type": "VEC2"},
                   {"bufferView": vi, "componentType": 5123, "count": F.size, "type": "SCALAR"}],
     "bufferViews": views, "buffers": [{"byteLength": sum(len(c) for c in chunks)}]}
js = json.dumps(G, separators=(",", ":")).encode(); js += b" " * ((4 - len(js) % 4) % 4); bin_ = b"".join(chunks)
glb = struct.pack("<III", 0x46546C67, 2, 12 + 8 + len(js) + 8 + len(bin_)) + struct.pack("<II", len(js), 0x4E4F534A) + js + struct.pack("<II", len(bin_), 0x004E4942) + bin_
open(OUT, "w").write(base64.b64encode(glb).decode())
if DBG: open(DBG + "/head_fit.glb", "wb").write(glb)
print(json.dumps(LM)); print("verts", len(V), "tris", len(F), "glb", len(glb), "jpg", len(jc), len(jn), "loops", [kind(l) for l in loops] if False else len(loops))
