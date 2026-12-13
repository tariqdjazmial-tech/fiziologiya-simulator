"""Пациент за темата shock: базовият човек на MakeHuman (CC0), изправена анатомична поза (в сцената се завърта по гръб),
ръцете леко отведени (лявата на 35° за венозен път), без подразделяне (≈13 хил. върха), оцветен: кожа, коса, тъмни шорти.
Мащаб: ръст 1,75 m. Изход: формат m/*.txt (base64 <II nv,nf><6f mn,sz> uint16 поз. + uint32 индекси + uint8 RGB).
Отпечатва ориентирите (m) — те влизат като константи в site/js/sections/shock-3d.js.
Употреба: python3 supine.py <папка с base.obj, default.mhskel, default_weights.mhw> <изход.txt>"""
import sys, json, struct, base64
import numpy as np
SRC, OUT = sys.argv[1], sys.argv[2]
sk = json.load(open(f"{SRC}/default.mhskel")); W = json.load(open(f"{SRC}/default_weights.mhw"))["weights"]
V, faces, grp, G = [], [], [], None
for l in open(f"{SRC}/base.obj"):
    if l.startswith("v "): V.append([float(x) for x in l.split()[1:4]])
    elif l.startswith("g "): G = l.split()[1]
    elif l.startswith("f "): faces.append([int(x.split("/")[0]) - 1 for x in l.split()[1:]]); grp.append(G)
V = np.array(V)
J = lambda n: V[sk["joints"][n]].mean(0)
bones = sk["bones"]
for bn in ("breast.L", "breast.R"):     # мъжки торс
    h_, t_ = J(bones[bn]["head"]), J(bones[bn]["tail"])
    for i, w in W[bn]: V[i] -= w * 0.42 * (t_ - h_) * np.array([0.3, 0.6, 1.0])
H = {b: J(bones[b]["head"]) for b in bones}; TL = {b: J(bones[b]["tail"]) for b in bones}
def rot(axis, deg):
    a = np.asarray(axis, float); a /= np.linalg.norm(a); t = np.radians(deg)
    K = np.array([[0, -a[2], a[1]], [a[2], 0, -a[0]], [-a[1], a[0], 0]]); return np.eye(3) + np.sin(t) * K + (1 - np.cos(t)) * K @ K
def rot_to(u, v):
    u = u / np.linalg.norm(u); v = v / np.linalg.norm(v); c = np.cross(u, v); s = np.linalg.norm(c); d = np.dot(u, v)
    if s < 1e-8: return np.eye(3)
    return rot(c / s, np.degrees(np.arctan2(s, d)))
X = [1, 0, 0]
POSE = {
    "upperleg01.L": ("dir", [-0.03, -1, 0.0]), "upperleg01.R": ("dir", [0.03, -1, 0.0]),
    "lowerleg01.L": ("dir", [0.0, -1, -0.03]), "lowerleg01.R": ("dir", [0.0, -1, -0.03]),
    "foot.L": ("rot", X, 12), "foot.R": ("rot", X, 12),
    "upperarm01.L": ("dir", [0.62, -1, -0.52]), "upperarm01.R": ("dir", [-0.3, -1, -0.5]),
    "lowerarm01.L": ("dir", [0.55, -1, -0.1]), "lowerarm01.R": ("dir", [-0.22, -1, -0.1]),
    "wrist.L": ("dir", [0.5, -1, 0.75]), "wrist.R": ("dir", [-0.2, -1, 0.75]),
}
for s in "LR":
    for f in range(1, 6):
        for k in (1, 2, 3): POSE[f"finger{f}-{k}.{s}"] = ("rot", X, 8 if f > 1 else 4)
order, seen = [], set()
def visit(b):
    if b in seen: return
    p = bones[b]["parent"]
    if p: visit(p)
    seen.add(b); order.append(b)
for b in bones: visit(b)
GR, GT = {}, {}
for b in order:
    p = bones[b]["parent"]; PR, PT = (GR[p], GT[p]) if p else (np.eye(3), np.zeros(3)); Rl = np.eye(3)
    if b in POSE:
        kind, a, *r = POSE[b]
        if kind == "rot": Rl = rot(a, r[0])
        else: Rl = rot_to(TL[b] - H[b], PR.T @ np.asarray(a, float))
    GR[b] = PR @ Rl; GT[b] = PR @ (H[b] - Rl @ H[b]) + PT
wpos = lambda b: GR[b] @ H[b] + GT[b]
wtail = lambda b: GR[b] @ TL[b] + GT[b]
n = len(V); acc = np.zeros((n, 3)); ws = np.zeros(n); dom = {}; best = np.zeros(n)
for b, lst in W.items():
    if b not in GR: continue
    idx = np.array([i for i, _ in lst]); w = np.array([x for _, x in lst])
    acc[idx] += w[:, None] * (V[idx] @ GR[b].T + GT[b]); ws[idx] += w
    m = w > best[idx]; best[idx[m]] = w[m]
    for i in idx[m]: dom[i] = b
P = np.where(ws[:, None] > 0, acc / np.maximum(ws, 1e-9)[:, None], V)
body = [f for f, g in zip(faces, grp) if g == "body"]
used = sorted(set(i for f in body for i in f)); remap = {o: k for k, o in enumerate(used)}
quads = np.array([[remap[i] for i in f] for f in body], np.int64)
tris = np.concatenate([quads[:, [0, 1, 2]], quads[:, [0, 2, 3]]]).astype(np.uint32); Pu = P[used].copy()
# мащаб → ръст 1,75 m (от петите до темето), подметките на y = 0 → после началото е между тазобедрените стави
ymin, ymax = Pu[:, 1].min(), Pu[:, 1].max(); S = 1.75 / (ymax - ymin)
hipC = (wpos("upperleg01.L") + wpos("upperleg01.R")) / 2
O = np.array([0.0, hipC[1], hipC[2]])
tr = lambda p: (np.asarray(p) - O) * S
Pu = tr(Pu)
SKIN, HAIR, SHORT = (196, 138, 112), (40, 29, 22), (44, 48, 58)
hv = GR["head"] @ (TL["head"] - H["head"]); up = hv / np.linalg.norm(hv); fwd = np.array([0, 0, 1.0])
eyes = tr((wpos("eye.L") + wpos("eye.R")) / 2); side = np.array([1.0, 0, 0])
col = np.zeros((len(used), 3), np.uint8); hair = np.zeros(len(used), bool)
for k, o in enumerate(used):
    b = dom.get(o, "spine03"); p = Pu[k]; c = SKIN
    if b.startswith(("head", "jaw", "eye", "levator", "oculi", "orbic", "oris", "risor", "tempor", "special", "tongue")):
        rel = (p - eyes) / S * 1.0; h_up = np.dot(rel, up); h_f = np.dot(rel, fwd); lat = abs(np.dot(rel, side))
        if h_up > 0.32 or (h_f < -0.62 and h_up > -0.45 and lat < 0.62) or (h_f < -0.2 and h_up > 0.05 and lat < 0.78): c = HAIR; hair[k] = True
    elif b.startswith(("pelvis", "root")) or (b.startswith("upperleg") and V[o][1] > 0.15 and False): c = SHORT
    col[k] = c
# шортите се рисуват в шейдъра (по позиция → гладка граница), не по върхове
rng = np.random.default_rng(7); var = rng.normal(0, 1, len(used)); cf = col.astype(float)
cf[hair] *= (1 + 0.2 * var[hair])[:, None]; cf[~hair] *= (1 + 0.02 * var[~hair])[:, None]; col = np.clip(cf, 0, 255).astype(np.uint8)
mn = Pu.min(0); sz = np.maximum(Pu.max(0) - mn, 1e-6)
q = np.round((Pu - mn) / sz * 65535).astype(np.uint16)
buf = struct.pack("<II", len(Pu), len(tris)) + struct.pack("<6f", *mn, *sz) + q.tobytes()
buf += b"\0" * ((4 - len(buf) % 4) % 4) + tris.tobytes() + col.tobytes()
open(OUT, "w").write(base64.b64encode(buf).decode())
LM = {}
for b in ["root", "pelvis.L", "pelvis.R", "spine05", "spine04", "spine03", "spine02", "spine01", "neck01", "neck02", "neck03", "head",
          "clavicle.L", "clavicle.R", "shoulder01.L", "upperarm01.L", "upperarm01.R", "lowerarm01.L", "lowerarm01.R", "wrist.L", "wrist.R",
          "upperleg01.L", "upperleg01.R", "lowerleg01.L", "lowerleg01.R", "foot.L", "foot.R", "breast.L"]:
    if b in bones: LM[b] = [round(float(x) * 100, 1) for x in tr(wpos(b))]
LM["headtop"] = [round(float(x) * 100, 1) for x in tr(wtail("head"))]
LM["eyes"] = [round(float(x) * 100, 1) for x in eyes]
print(json.dumps(LM))
print("verts", len(Pu), "tris", len(tris), "bytes", len(buf), "b64", len(base64.b64encode(buf)), "S", S, "min", np.round(mn, 3), "size", np.round(sz, 3))
