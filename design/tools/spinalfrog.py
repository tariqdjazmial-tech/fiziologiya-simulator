#!/usr/bin/env python3
"""spinalfrog.py: сканирана жаба → site/m/org_spinalfrog.txt (base64 GLB с тегла за скелет).

Източник: „Leopard Frog - Undissected“, Bill Ryerson, Sketchfab 2df8a1af198d420baccc874271919051, CC BY 4.0
(фотограметрия на препарат: 7,6 млн. триъгълника, една текстура 1024²).
Предварително олекотяване (веднъж, извън този скрипт):
  npx @gltf-transform/cli join in.glb a.glb && … weld a.glb b.glb && … simplify b.glb c.glb --ratio 0.012 --error 0.004
  npx @gltf-transform/cli simplify c.glb w4.glb --ratio 0.3 --error 0.02          → ≈27 000 триъгълника
Този скрипт:
  1) прилага въртенето на възела (главата към +Y, гърбът към +Z) и мащабира до сантиметри (1 единица = 0,25 cm);
  2) маха оранжево-жълтия оттенък на корема (правило на проекта: без жълто) → сивкаво-розова кожа;
  3) слага скелет от 13 кости (труп; за всеки заден крайник бедро, подбедрица, tarsus, стъпало; за всеки преден — мишница, предмишница)
     и тегла (до 2 кости на връх): върхът отива към най-близката кост, край ставата теглата преливат плавно;
  4) пише GLB с POSITION, NORMAL, TEXCOORD_0, JOINTS_0, WEIGHTS_0; ставите и ориентирите са в extras на възела.
Употреба:  python3 -I spinalfrog.py <w4.glb> <out.txt> [dbgdir]
"""
import sys, json, struct, base64
import numpy as np, cv2

SMOOTH = 8
SRC, OUT = sys.argv[1], sys.argv[2]; DBG = sys.argv[3] if len(sys.argv) > 3 else None
f = open(SRC, "rb"); f.read(12); l, _ = struct.unpack("<II", f.read(8)); J = json.loads(f.read(l)); l2, _ = struct.unpack("<II", f.read(8)); B = f.read(l2)
CT = {5126: ("f", 4), 5123: ("H", 2), 5125: ("I", 4)}; NC = {"SCALAR": 1, "VEC2": 2, "VEC3": 3}
def get(i):
    a = J["accessors"][i]; v = J["bufferViews"][a["bufferView"]]; dt, sz = CT[a["componentType"]]; n = NC[a["type"]]
    off = v.get("byteOffset", 0) + a.get("byteOffset", 0); st = v.get("byteStride", sz * n)
    return np.ndarray((a["count"], n), dtype="<" + dt, buffer=B, offset=off, strides=(st, sz)).astype(np.float64)
pr = J["meshes"][0]["primitives"][0]
V = get(pr["attributes"]["POSITION"]); UV = get(pr["attributes"]["TEXCOORD_0"]); F = get(pr["indices"]).astype(int).reshape(-1, 3)
x, y, z, w = J["nodes"][0].get("rotation", [0, 0, 0, 1])
R = np.array([[1 - 2 * (y * y + z * z), 2 * (x * y - z * w), 2 * (x * z + y * w)], [2 * (x * y + z * w), 1 - 2 * (x * x + z * z), 2 * (y * z - x * w)], [2 * (x * z - y * w), 2 * (y * z + x * w), 1 - 2 * (x * x + y * y)]])
V = V @ R.T
v = J["bufferViews"][J["images"][0]["bufferView"]]; o = v.get("byteOffset", 0)
TEX = cv2.imdecode(np.frombuffer(B[o:o + v["byteLength"]], np.uint8), cv2.IMREAD_COLOR); TEXG = cv2.cvtColor(TEX, cv2.COLOR_BGR2GRAY)

# ---------- помощни: заваряване, гранични ръбове, махане на триъгълници със затваряне на новите дупки ----------
def weld(P):
    key = np.round(P * 1e4).astype(np.int64); _, iv = np.unique(key, axis=0, return_inverse=True); iv = iv.ravel(); return iv, iv.max() + 1
def bedges(Fq):
    e = np.r_[Fq[:, [0, 1]], Fq[:, [1, 2]], Fq[:, [2, 0]]]; S_ = set(map(tuple, e.tolist())); return {t for t in S_ if (t[1], t[0]) not in S_}
def drop(V, UV, F, bad, lab=None, pick=0.25):
    iv, nw = weld(V); Fw = iv[F]; B0 = bedges(Fw); F = F[~bad]; B1 = bedges(Fw[~bad]) - B0; nxt = {}
    for a_, b_ in B1: nxt.setdefault(a_, []).append(b_)
    w2o = np.zeros(nw, int); w2o[iv] = np.arange(len(V)); loops = []
    while nxt:
        a0 = next(iter(nxt)); lp = [a0]; cur = a0
        while True:
            bs = nxt.get(cur)
            if not bs: break
            b_ = bs.pop()
            if not bs: del nxt[cur]
            if b_ == a0: break
            lp.append(b_); cur = b_
        if len(lp) >= 3: loops.append(lp)
    aV, aUV, aL, aF = [], [], [], []
    for lp in loops:
        oi = w2o[lp]; n = len(lp); cen = V[oi].mean(0)
        ls = [None] if lab is None else np.unique(lab[oi]).tolist()
        for L_ in ls:                                           # дупка между две кости: всяка получава своя „клапа“ до центъра
            m = np.ones(n, bool) if L_ is None or len(ls) == 1 else lab[oi] == L_
            ed = [i for i in range(n) if m[i] and m[(i + 1) % n]]
            if not ed: continue
            # клапата е едноцветна: всичките ѝ върхове (копия на ръба + център) сочат към един тексел от ръба,
            # иначе UV интерполацията минава през чужди острови на атласа
            rim = oi[m]; br = TEXG[np.clip((UV[rim, 1] * TEXG.shape[0]).astype(int), 0, TEXG.shape[0] - 1), np.clip((UV[rim, 0] * TEXG.shape[1]).astype(int), 0, TEXG.shape[1] - 1)]
            uvc = UV[rim[np.argsort(br)[int(len(rim) * pick)]]]
            if lab is not None:                                 # тъмна кожа от гърба на същия сегмент (гънката е в сянка)
                mm_ = np.where((lab == L_) & (np.linalg.norm(V - V[rim].mean(0), axis=1) < 4.0))[0]
                if len(mm_):
                    bb = TEXG[np.clip((UV[mm_, 1] * TEXG.shape[0]).astype(int), 0, TEXG.shape[0] - 1), np.clip((UV[mm_, 0] * TEXG.shape[1]).astype(int), 0, TEXG.shape[1] - 1)]
                    uvc = UV[mm_[np.argsort(bb)[int(len(mm_) * 0.4)]]]
            def nv(P, L):
                aV.append(P); aUV.append(uvc)
                if lab is not None: aL.append(L)
                return len(V) + len(aV) - 1
            c = nv(V[rim].mean(0), L_); dup = {}
            for i in ed:
                q = []
                for j in ((i + 1) % n, i):
                    if j not in dup: dup[j] = nv(V[oi[j]], None if lab is None else lab[oi[j]])
                    q.append(dup[j])
                aF.append([q[0], q[1], c])
    if aV:
        V = np.r_[V, np.array(aV)]; UV = np.r_[UV, np.array(aUV)]; F = np.r_[F, np.array(aF)]
        if lab is not None: lab = np.r_[lab, np.array(aL)]
    return V, UV, F, lab, [len(l) for l in loops]

# ---------- езикът (изваден напред в препарата) се отрязва пред върха на муцуната ----------
YC = 58.4; up = V[:, 1] > YC; allup = up[F].all(1)
V[up, 1] = YC
V, UV, F, _, lp_t = drop(V, UV, F, allup, None, 0.5); print("tongue: removed", int(allup.sum()), "tris, loops", lp_t)
used = np.zeros(len(V), bool); used[F.ravel()] = True; remap = np.cumsum(used) - 1; V, UV, F = V[used], UV[used], remap[F]
# ---------- дъската: нищо не слиза под корема (пръстите лягат върху равнината) ----------
ZB = -5.25; lo = V[:, 2] < ZB + 0.5; V[lo, 2] = ZB + 0.5 * np.exp((V[lo, 2] - ZB - 0.5) / 0.9)

# ---------- стави (единици на скана; x, y от гръбния изглед; z = средата на крайника на това място) ----------
XY = {
    "hipL": (2.6, 29.6), "kneeL": (-10.6, 25.6), "ankL": (2.2, 18.2), "tmtL": (-2.6, 8.4), "tipL": (-0.2, -1.0),
    "hipR": (6.4, 29.6), "kneeR": (12.6, 20.6), "ankR": (3.0, 8.4), "tmtR": (10.6, 2.8), "tipR": (17.0, 0.2),
    "shL": (-1.2, 45.4), "elbL": (-5.8, 43.0), "wrL": (-5.2, 49.2),
    "shR": (10.2, 45.4), "elbR": (13.4, 43.4), "wrR": (14.4, 49.2),
}
def zmid(p, r=1.3):
    m = (V[:, 0] - p[0]) ** 2 + (V[:, 1] - p[1]) ** 2 < r * r
    if m.sum() < 4: return 0.0
    zz = V[m, 2]; return float((np.percentile(zz, 5) + np.percentile(zz, 95)) / 2)
JP = {k: np.array([p[0], p[1], zmid(p)]) for k, p in XY.items()}
SP0, SP1 = np.array([4.5, 31.0, 0.0]), np.array([4.5, 56.0, 0.0])     # „кост“ на трупа: гръбнакът
# кости: (име, начало, край, родител, радиус за нормиране на разстоянието)
BONES = [("trunk", SP0, SP1, -1, 7.0)]
for s in "LR":
    i0 = len(BONES)
    BONES += [("thigh" + s, JP["hip" + s], JP["knee" + s], 0, 3.2), ("shank" + s, JP["knee" + s], JP["ank" + s], i0, 2.2),
              ("tarsus" + s, JP["ank" + s], JP["tmt" + s], i0 + 1, 1.5), ("foot" + s, JP["tmt" + s], JP["tip" + s], i0 + 2, 1.8)]
for s in "LR":
    i0 = len(BONES)
    BONES += [("arm" + s, JP["sh" + s], JP["elb" + s], 0, 1.8), ("fore" + s, JP["elb" + s], JP["wr" + s], i0, 1.8)]
NB = len(BONES)

def segdist(P, a, b):
    d = b - a; L2 = d @ d; t = np.clip(((P - a) @ d) / L2, 0, 1); return np.linalg.norm(P - (a + t[:, None] * d), axis=1), t
D = np.stack([segdist(V, a, b)[0] / r for (_, a, b, _, r) in BONES], 1)
# стъпалото и дланта продължават отвъд края на костта (пръсти): удължаваме последните сегменти
for k, (n, a, b, _, r) in enumerate(BONES):
    if n.startswith("foot") or n.startswith("fore"):
        D[:, k] = segdist(V, a, b + (b - a) * 0.9)[0] / r
# бедрото е само под таза (иначе хълбокът тръгва с крака); мишницата — само встрани от тялото
for s_ in "LR":
    k = [q[0] for q in BONES].index("thigh" + s_); D[V[:, 1] > JP["hip" + s_][1] + 2.2, k] = 9
lab = D.argmin(1)

# ---------- свързаност: всяка кост държи само най-големия си свързан остров; останалото отива при съседите ----------
key = np.round(V * 1e4).astype(np.int64); _, inv = np.unique(key, axis=0, return_inverse=True); inv = inv.ravel(); NW = inv.max() + 1
Fw = inv[F]; E = np.unique(np.sort(np.r_[Fw[:, [0, 1]], Fw[:, [1, 2]], Fw[:, [2, 0]]], axis=1), axis=0)
labw = np.zeros(NW, int); labw[inv] = lab
from scipy.sparse import coo_matrix
from scipy.sparse.csgraph import connected_components
for it in range(4):
    same = labw[E[:, 0]] == labw[E[:, 1]]; e = E[same]
    g = coo_matrix((np.ones(len(e)), (e[:, 0], e[:, 1])), shape=(NW, NW)); nc, comp = connected_components(g, directed=False)
    size = np.bincount(comp, minlength=nc); best = {}
    for c in range(nc):
        k = labw[np.argmax(comp == c)] if False else None
    cl = np.zeros(nc, int); first = np.full(nc, -1)
    idx = np.arange(NW); first[comp[::-1]] = idx[::-1]; cl = labw[first]
    keep = np.zeros(nc, bool)
    for k in range(NB):
        cs = np.where(cl == k)[0]
        if len(cs): keep[cs[np.argmax(size[cs])]] = True
    bad = ~keep[comp]
    if not bad.any(): break
    # лошите върхове взимат етикета на най-близкия добър съсед (разпространение по ръбовете)
    for _ in range(200):
        if not bad.any(): break
        a, b = E[:, 0], E[:, 1]
        m = bad[a] & ~bad[b]; labw[a[m]] = labw[b[m]]; nb = bad.copy(); nb[a[m]] = False
        m = bad[b] & ~bad[a]; labw[b[m]] = labw[a[m]]; nb[b[m]] = False
        if (nb == bad).all(): break
        bad = nb
lab = labw[inv]

# ---------- сраснали места (крак до крак, длан до тяло): триъгълниците между несъседни кости се махат, дупките се затварят ----------
PAR = [q[3] for q in BONES]; NAME = [q[0] for q in BONES]
def adjacent(i, j):
    if i == j or PAR[i] == j or PAR[j] == i: return True
    return {NAME[i], NAME[j]} == {"thighL", "thighR"}
lf = labw[Fw]; bad_t = np.array([not (adjacent(a_, b_) and adjacent(b_, c_) and adjacent(a_, c_)) for a_, b_, c_ in lf.tolist()])
# сгъвка на силно свита става (ляво коляно): кожата на бедрото и подбедрицата е слята далеч от ставата → също се разделя
cen = V[F].mean(1)
for k, (n, a, b, par, r) in enumerate(BONES):
    if par <= 0: continue
    span = ((lf == k).any(1)) & ((lf == par).any(1))
    bad_t |= span & (np.linalg.norm(cen - a, axis=1) > 1.55 * max(r, BONES[par][4] * 0.8))
V, UV, F, lab, lps = drop(V, UV, F, bad_t, lab)
key = np.round(V * 1e4).astype(np.int64); _, inv = np.unique(key, axis=0, return_inverse=True); inv = inv.ravel(); NW = inv.max() + 1
D = np.stack([segdist(V, a, b)[0] / r for (_, a, b, _, r) in BONES], 1)
print("bridges removed", int(bad_t.sum()), "loops closed", lps)

# ---------- тегла: плавен преход през ъглополовящата равнина на всяка става ----------
W = np.zeros((len(V), NB)); W[np.arange(len(V)), lab] = 1.0
def unit(v): return v / np.linalg.norm(v)
for k, (n, a, b, par, r) in enumerate(BONES):
    if par < 0: continue
    dc = unit(b - a)
    if par == 0: nrm, bw = dc, r * 0.9                         # към трупа: по оста на крайника, широк преход
    else: nrm, bw = unit(unit(BONES[par][2] - BONES[par][1]) + dc), r * 0.75
    sd = (V - a) @ nrm; t = np.clip((sd + bw) / (2 * bw), 0, 1); t = t * t * (3 - 2 * t)
    m = (lab == k) | (lab == par)
    # само върхове близо до ставата (не целият родител)
    near = np.linalg.norm(V - a, axis=1) < r * 2.6
    mm = m & near
    if par == 0:                                               # върховете на трупа участват само в тясна ивица до границата
        t = np.where(lab == 0, t * np.clip((1.3 - D[:, k] / np.maximum(D[:, 0], 1e-6)) / 0.3, 0, 1), t)
    W[mm, k] = t[mm]; W[mm, par] = 1 - t[mm]
    far_child = (lab == k) & ~near; W[far_child, k] = 1.0
W /= W.sum(1, keepdims=True)
# изглаждане на теглата по повърхността (без остри граници → без „трески“ при сгъване); до 4 кости на връх
Fw = inv[F]; E = np.unique(np.sort(np.r_[Fw[:, [0, 1]], Fw[:, [1, 2]], Fw[:, [2, 0]]], axis=1), axis=0)
A = coo_matrix((np.ones(len(E) * 2), (np.r_[E[:, 0], E[:, 1]], np.r_[E[:, 1], E[:, 0]])), shape=(NW, NW)).tocsr(); deg = np.maximum(np.asarray(A.sum(1)).ravel(), 1)
Ww = np.zeros((NW, NB)); cnt = np.zeros(NW); np.add.at(Ww, inv, W); np.add.at(cnt, inv, 1); Ww /= cnt[:, None]
for _ in range(SMOOTH): Ww = 0.5 * Ww + 0.5 * (A @ Ww) / deg[:, None]
W = Ww[inv]; W[W < 0.02] = 0; z0 = W.sum(1) == 0; W[z0, lab[z0]] = 1; W /= W.sum(1, keepdims=True)
o4 = np.argsort(-W, 1)[:, :4]; JI = o4.astype(np.uint8); JW = np.take_along_axis(W, o4, 1).astype(np.float32); JW /= JW.sum(1, keepdims=True); JI[JW == 0] = 0

# ---------- мащаб и център: 1 единица = 0,25 cm, началото е в средата между тазобедрените стави ----------
S = 0.25; ORG = (JP["hipL"] + JP["hipR"]) / 2; ORG[2] = 0
tr = lambda P: (np.asarray(P) - ORG) * S
V = tr(V)
# гладки нормали по заварени върхове
fn = np.cross(V[F[:, 1]] - V[F[:, 0]], V[F[:, 2]] - V[F[:, 0]]); Nw = np.zeros((NW, 3))
for k in range(3): np.add.at(Nw, inv[F[:, k]], fn)
N = Nw[inv]; N /= np.maximum(np.linalg.norm(N, axis=1, keepdims=True), 1e-12)

# ---------- текстура: без оранжево-жълто; коремът става сивкаво-розов, гърбът остава кафяв ----------
hsv = cv2.cvtColor(TEX, cv2.COLOR_BGR2HSV).astype(np.float32)          # H 0..180
h, s, vv = hsv[..., 0], hsv[..., 1], hsv[..., 2]
warm = np.clip((h - 5) / 6, 0, 1) * np.clip((40 - h) / 8, 0, 1)        # оранжево–жълт диапазон
lum = np.clip((vv - 105) / 80, 0, 1)                                    # по-светлите пиксели (корем, пръсти) се пипат най-много
k = warm * (0.12 + 0.88 * lum)
hsv[..., 0] = h + (4.0 - h) * 0.82 * k                                 # оттенъкът към червено-розово
hsv[..., 1] = s * (1 - 0.62 * k)                                       # и много по-малко наситено
hsv[..., 2] = np.clip(vv * (1 - 0.10 * k * lum), 0, 255)
TEX2 = cv2.cvtColor(np.clip(hsv, 0, 255).astype(np.uint8), cv2.COLOR_HSV2BGR)
TEX2 = np.clip(TEX2.astype(np.float32) * [1.03, 0.985, 0.97], 0, 255).astype(np.uint8)   # BGR: малко по-хладно
jc = cv2.imencode(".jpg", TEX2, [cv2.IMWRITE_JPEG_QUALITY, 86])[1].tobytes()

LM = {"S": S, "floor": round(float((ZB - ORG[2]) * S), 3), "bones": [{"n": n, "a": np.round(tr(a), 3).tolist(), "b": np.round(tr(b), 3).tolist(), "p": par} for (n, a, b, par, r) in BONES]}
m = V[:, 1] > V[:, 1].max() - 0.3; LM["snout"] = np.round(V[m].mean(0), 3).tolist()
for s_ in "LR":
    k = [b[0] for b in BONES].index("foot" + s_); m = lab == k
    P = V[m]; LM["toe" + s_] = np.round(P[np.argmin(P[:, 1])], 3).tolist()

# ---------- GLB ----------
chunks = []; views = []
def add(data, target=None):
    off = sum(len(c) for c in chunks); pad = (4 - len(data) % 4) % 4; chunks.append(data + b"\0" * pad); vw = {"buffer": 0, "byteOffset": off, "byteLength": len(data)}
    if target: vw["target"] = target
    views.append(vw); return len(views) - 1
big = len(V) > 65535
Q8 = np.round(JW * 255).astype(int); Q8[np.arange(len(Q8)), Q8.argmax(1)] += 255 - Q8.sum(1); Q8 = Q8.astype(np.uint8)      # тегла като нормиран байт, сбор точно 255
U16 = np.round(np.clip(UV, 0, 1) * 65535).astype("<u2")
vp = add(V.astype("<f4").tobytes(), 34962); vn = add(N.astype("<f4").tobytes(), 34962); vu = add(U16.tobytes(), 34962)
vj = add(JI.tobytes(), 34962); vw_ = add(Q8.tobytes(), 34962); vi = add(F.astype("<u4" if big else "<u2").tobytes(), 34963); ic = add(jc)
G = {"asset": {"version": "2.0", "generator": "spinalfrog.py"}, "scene": 0, "scenes": [{"nodes": [0]}], "nodes": [{"mesh": 0, "name": "frog", "extras": LM}],
     "meshes": [{"name": "frog", "primitives": [{"attributes": {"POSITION": 0, "NORMAL": 1, "TEXCOORD_0": 2, "JOINTS_0": 3, "WEIGHTS_0": 4}, "indices": 5, "material": 0}]}],
     "materials": [{"name": "skin", "pbrMetallicRoughness": {"baseColorTexture": {"index": 0}, "metallicFactor": 0, "roughnessFactor": 0.5}, "doubleSided": True}],
     "textures": [{"sampler": 0, "source": 0}], "samplers": [{"magFilter": 9729, "minFilter": 9987, "wrapS": 33071, "wrapT": 33071}],
     "images": [{"bufferView": ic, "mimeType": "image/jpeg"}],
     "accessors": [{"bufferView": vp, "componentType": 5126, "count": len(V), "type": "VEC3", "min": V.min(0).tolist(), "max": V.max(0).tolist()},
                   {"bufferView": vn, "componentType": 5126, "count": len(V), "type": "VEC3"}, {"bufferView": vu, "componentType": 5123, "normalized": True, "count": len(V), "type": "VEC2"},
                   {"bufferView": vj, "componentType": 5121, "count": len(V), "type": "VEC4"}, {"bufferView": vw_, "componentType": 5121, "normalized": True, "count": len(V), "type": "VEC4"},
                   {"bufferView": vi, "componentType": 5125 if big else 5123, "count": F.size, "type": "SCALAR"}],
     "bufferViews": views, "buffers": [{"byteLength": sum(len(c) for c in chunks)}]}
js = json.dumps(G, separators=(",", ":")).encode(); js += b" " * ((4 - len(js) % 4) % 4); bin_ = b"".join(chunks)
glb = struct.pack("<III", 0x46546C67, 2, 12 + 8 + len(js) + 8 + len(bin_)) + struct.pack("<II", len(js), 0x4E4F534A) + js + struct.pack("<II", len(bin_), 0x004E4942) + bin_
open(OUT, "w").write(base64.b64encode(glb).decode())
print("verts", len(V), "tris", len(F), "glb", len(glb), "jpg", len(jc), "labels", np.bincount(lab, minlength=NB).tolist())
print(json.dumps(LM)[:900])
if DBG:
    open(DBG + "/frog_rig.glb", "wb").write(glb); cv2.imwrite(DBG + "/tex2.jpg", TEX2)
    Sx = 60; mn = V.min(0) - 0.4; Wd = int((V[:, 0].max() - mn[0] + 0.4) * Sx); Hd = int((V[:, 1].max() - mn[1] + 0.4) * Sx); im = np.full((Hd, Wd, 3), 30, np.uint8)
    pal = cv2.cvtColor(np.array([[[int(180 * ((k * 5) % NB) / NB), 200, 255] for k in range(NB)]], np.uint8), cv2.COLOR_HSV2BGR)[0].astype(float); pal[0] = 150
    for i in np.argsort(V[:, 2]):
        c = (pal[JI[i, 0]] * JW[i, 0] + pal[JI[i, 1]] * JW[i, 1]); cv2.circle(im, (int((V[i, 0] - mn[0]) * Sx), Hd - 1 - int((V[i, 1] - mn[1]) * Sx)), 2, tuple(int(q) for q in c), -1)
    for b in LM["bones"]:
        a, e = np.array(b["a"]), np.array(b["b"]); P = lambda q: (int((q[0] - mn[0]) * Sx), Hd - 1 - int((q[1] - mn[1]) * Sx))
        cv2.line(im, P(a), P(e), (255, 255, 255), 2); cv2.circle(im, P(a), 5, (0, 0, 255), -1)
    cv2.imwrite(DBG + "/labels.png", im)
