"""Шия за темата „Калций“ (етап 2, паращитовидни): части от „Thyroid in the neck, Hololens model“
(sophiewolfson, Sketchfab, CC BY 4.0, https://sketchfab.com/3d-models/1397c94d778848cbae862ac78811f925).
Моделът е без имена на частите (1 материал, цвят по върхове), затова частите се разпознават по средния цвят:
щитовидна (розово-червена), 4 паращитовидни (светло-розови, ≈1 cm), трахея, хранопровод, ларинкс + хиоидна кост,
артерии (червени), вени (сини), нерви (жълти → в сцената друг цвят). Мускулите, фаринксът и прешлените се пропускат.

Оси: GLB (x — вляво на пациента, y — нагоре, z — напред) = сцената. Мащаб: S единици на единица GLB така,
че външният диаметър на трахеята е 2,0 cm (1 ед. = 1 cm, като нивото `ptg` в calcium-3d.js).
Начало: оста на трахеята (x, z) и средата на щитовидната по височина (y).
Записва site/m/nk_<част>.txt (формат като bp_*.txt: брой върхове/триъгълници, min/size, uint16 позиции, uint32 индекси, base64)
и отпечатва центровете на паращитовидните (за кода).
Употреба: python3 neck_sketchfab.py <neck.glb> <site/>   (нужни: numpy, trimesh, fast_simplification)"""
import sys, os, json, struct, base64, numpy as np, trimesh, fast_simplification
GLB, OUT = sys.argv[1], sys.argv[2]
f = open(GLB, "rb"); f.read(12); l, _ = struct.unpack("<II", f.read(8)); J = json.loads(f.read(l)); l2, _ = struct.unpack("<II", f.read(8)); B = f.read(l2)
CT = {5126: ("f", 4), 5121: ("B", 1), 5123: ("H", 2), 5125: ("I", 4)}; NC = {"SCALAR": 1, "VEC2": 2, "VEC3": 3, "VEC4": 4}
def get(i):
    a = J["accessors"][i]; v = J["bufferViews"][a["bufferView"]]; dt, sz = CT[a["componentType"]]; n = NC[a["type"]]
    off = v.get("byteOffset", 0) + a.get("byteOffset", 0); st = v.get("byteStride", sz * n)
    r = np.ndarray((a["count"], n), dtype=np.dtype(dt), buffer=B, offset=off, strides=(st, sz)).astype(np.float64)
    if a.get("normalized"): r /= {5121: 255.0, 5123: 65535.0}.get(a["componentType"], 1)
    return r
Nd = J["nodes"]; par = {c: i for i, n in enumerate(Nd) for c in n.get("children", [])}
def local(n):
    if "matrix" in n: return np.array(n["matrix"], float).reshape(4, 4).T
    M = np.eye(4)
    if "scale" in n: M = np.diag(list(n["scale"]) + [1]) @ M
    if "rotation" in n:
        x, y, z, w = n["rotation"]; R = np.eye(4)
        R[:3, :3] = [[1 - 2 * (y * y + z * z), 2 * (x * y - z * w), 2 * (x * z + y * w)], [2 * (x * y + z * w), 1 - 2 * (x * x + z * z), 2 * (y * z - x * w)], [2 * (x * z - y * w), 2 * (y * z + x * w), 1 - 2 * (x * x + y * y)]]
        M = R @ M
    if "translation" in n: T = np.eye(4); T[:3, 3] = n["translation"]; M = T @ M
    return M
def world(i):
    M = local(Nd[i])
    while i in par: i = par[i]; M = local(Nd[i]) @ M
    return M
def cls(c):
    r, g, b = c * 255
    if r > 185 and g < 30: return "art"
    if b > 200 and r < 80: return "vein"
    if r > 220 and g > 210 and b < 40: return "nrv"
    if g > 125 and r > 195 and b > 110 and b < 160: return "ptg"
    if r > 200 and g > 200 and b > 200 and r > 220: return "lar"
    if r > 195 and g > 205 and b > 205: return "tra"   # хрущял: бяло-син, пред хранопровода
    if r > 200 and 90 < g < 105 and 90 < b < 105: return "eso"   # мускулна тръба зад трахеята
    if 170 < r < 195 and 78 < g < 95 and 84 < b < 102: return "thy"
    return None
parts = {}
for i, n in enumerate(Nd):
    if "mesh" not in n: continue
    W = world(i)
    for p in J["meshes"][n["mesh"]]["primitives"]:
        P = get(p["attributes"]["POSITION"]); P = (np.c_[P, np.ones(len(P))] @ W.T)[:, :3]
        k = cls(get(p["attributes"]["COLOR_0"])[:, :3].mean(0))
        if not k: continue
        F = get(p["indices"]).astype(np.int64).reshape(-1, 3) if "indices" in p else np.arange(len(P)).reshape(-1, 3)
        if k == "ptg" and np.ptp(P, 0).max() > 13: continue
        if k == "lar" and str(i) not in os.environ.get("LAR", "65,139,148,149,150").split(","): continue   # хиоидна кост, епиглотис, щитовиден хрущял (3 къса); прешлените са със същия цвят   # по-големите светли късчета (≈2 cm встрани и отпред) не са паращитовидни
        parts.setdefault(k, []).append((P, F, i))
def merged(k):
    m = trimesh.util.concatenate([trimesh.Trimesh(P, F, process=False) for P, F, _ in parts[k]]); m.merge_vertices(); return m
tra = merged("tra"); c = tra.vertices.mean(0); X = tra.vertices - c
ax = np.linalg.svd(X, full_matrices=False)[2][0]; rad = np.linalg.norm(X - np.outer(X @ ax, ax), axis=1)
D = 2 * np.percentile(rad, 95); S = 2.0 / D
thy = merged("thy"); y0 = (thy.vertices[:, 1].min() + thy.vertices[:, 1].max()) / 2
O = np.array([c[0], y0, c[2]])
print("trachea Ø (GLB)", round(D, 2), "S", round(S, 5), "thyroid h cm", round(np.ptp(thy.vertices[:, 1]) * S, 2), "w cm", round(np.ptp(thy.vertices[:, 0]) * S, 2))
def write(name, m, tgt):
    v, fc = np.asarray(m.vertices, np.float32), np.asarray(m.faces)
    if len(fc) > tgt: v, fc = fast_simplification.simplify(v, fc, target_reduction=1 - tgt / len(fc))
    P = ((v - O) * S).astype(np.float32)
    mn = P.min(0); sz = np.maximum(P.max(0) - mn, 1e-6); q = np.round((P - mn) / sz * 65535).astype(np.uint16)
    buf = struct.pack("<II", len(P), len(fc)) + struct.pack("<6f", *mn, *sz) + q.tobytes()
    buf += b"\0" * ((4 - len(buf) % 4) % 4) + np.asarray(fc, np.uint32).tobytes()
    open(f"{OUT}/m/nk_{name}.txt", "w").write(base64.b64encode(buf).decode())
    print(name, "tris", len(fc), "bytes", len(buf), "min", np.round(mn, 2), "max", np.round(mn + sz, 2))
import os
TG = {k: int(v) for k, v in (x.split("=") for x in os.environ.get("TG", "").split(",") if x)}
for k, t in [("thy", 30000), ("tra", 3000), ("eso", 2400), ("lar", 8000), ("art", 4000), ("vein", 4000), ("nrv", 2400)]:
    t = TG.get(k, t)
    if k in parts: write(k, thy if k == "thy" else tra if k == "tra" else merged(k), t)
pm = trimesh.util.concatenate([trimesh.Trimesh(P, F, process=False) for P, F, _ in parts["ptg"]]); pm.merge_vertices(); write("ptg", pm, 1600)
for P, F, i in parts["ptg"]: print("ptg центр (cm)", np.round((P.mean(0) - O) * S, 2), "размер", np.round(np.ptp(P, 0) * S, 2))
