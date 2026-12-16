"""Заден крайник на жаба за макро-опитите в раздел I (нервно-мускулен препарат).
Източник: „Rana temporaria - diceCT frog“ — Alice Leavey / Laura Porro (UCL), Sketchfab, CC BY 4.0,
https://sketchfab.com/3d-models/rana-temporaria-dicect-frog-730338f8ce7545f7a9c56436d876e0bc (Leavey et al. 2024, J Anat).
Моделът е сегментиран: 40 мускула на таза и крайника + 9 части на скелета, координати в mm.
Скриптът обединява мрежите по име, олекотява ги и записва един GLB с именувани части:
  m_<име> — мускул, b_<n> — част от скелета (номерирани по реда във файла).
Употреба: python3 -I frogleg.py <rana.glb> <out.glb> [общо_триъгълници=90000]
Нужни: numpy, trimesh, fast_simplification."""
import sys, json, struct, numpy as np, trimesh, fast_simplification
SRC, OUT = sys.argv[1], sys.argv[2]; TOTAL = int(sys.argv[3]) if len(sys.argv) > 3 else 90000
f = open(SRC, "rb"); f.read(12); l, _ = struct.unpack("<II", f.read(8)); J = json.loads(f.read(l)); l2, _ = struct.unpack("<II", f.read(8)); B = f.read(l2)
CT = {5126: ("f", 4), 5121: ("B", 1), 5123: ("H", 2), 5125: ("I", 4)}; NC = {"SCALAR": 1, "VEC2": 2, "VEC3": 3, "VEC4": 4}
def get(i):
    a = J["accessors"][i]; v = J["bufferViews"][a["bufferView"]]; dt, sz = CT[a["componentType"]]; n = NC[a["type"]]
    off = v.get("byteOffset", 0) + a.get("byteOffset", 0); st = v.get("byteStride", sz * n)
    return np.ndarray((a["count"], n), dtype=np.dtype("<" + dt if dt != "B" else dt), buffer=B, offset=off, strides=(st, sz)).astype(np.float64)
N = J["nodes"]; par = {c: i for i, n in enumerate(N) for c in n.get("children", [])}
def local(n):
    if "matrix" in n: return np.array(n["matrix"], float).reshape(4, 4).T
    M = np.eye(4)
    if "scale" in n: M = np.diag(list(n["scale"]) + [1.0]) @ M
    if "rotation" in n:
        x, y, z, w = n["rotation"]; R = np.eye(4)
        R[:3, :3] = [[1 - 2 * (y * y + z * z), 2 * (x * y - z * w), 2 * (x * z + y * w)], [2 * (x * y + z * w), 1 - 2 * (x * x + z * z), 2 * (y * z - x * w)], [2 * (x * z - y * w), 2 * (y * z + x * w), 1 - 2 * (x * x + y * y)]]
        M = R @ M
    if "translation" in n: Tm = np.eye(4); Tm[:3, 3] = n["translation"]; M = Tm @ M
    return M
def world(i):
    M = local(N[i])
    while i in par: i = par[i]; M = local(N[i]) @ M
    return M
parts = {}; order = []; nb = 0
for i, n in enumerate(N):
    if "mesh" not in n: continue
    nm = N[par[i]].get("name", "x"); base = nm.rsplit("_", 1)[0]
    M = world(i)
    for p in J["meshes"][n["mesh"]]["primitives"]:
        V = get(p["attributes"]["POSITION"]); V = (np.c_[V, np.ones(len(V))] @ M.T)[:, :3]; F = get(p["indices"]).astype(np.int64).reshape(-1, 3)
        if base == "skeleton": key = "b_%d" % nb; nb += 1
        else: key = "m_" + base
        if key not in parts: parts[key] = []; order.append(key)
        parts[key].append((V, F))
merged = {}
for k in order:
    Vs, Fs, o = [], [], 0
    for V, F in parts[k]: Vs.append(V); Fs.append(F + o); o += len(V)
    merged[k] = (np.vstack(Vs), np.vstack(Fs))
tot = sum(len(F) for _, F in merged.values())
BIG = {"m_plantaris": 3.0}                      # „гастрокнемиусът“ на жабата (m. plantaris longus) — главният обект
out = trimesh.Scene(); rep = []
for k in order:
    V, F = merged[k]; w = BIG.get(k, 1.6 if k.startswith("b_") else 1.0)
    target = int(max(500, min(len(F), len(F) / tot * TOTAL * w)))
    m = trimesh.Trimesh(V, F, process=True); m.merge_vertices()
    if len(m.faces) > target:
        v2, f2 = fast_simplification.simplify(m.vertices.astype(np.float32), m.faces.astype(np.int32), target_count=target, agg=5)
        m = trimesh.Trimesh(v2, f2, process=True)
    m.visual = trimesh.visual.ColorVisuals(m)
    out.add_geometry(m, node_name=k, geom_name=k)
    b = m.bounds; rep.append((k, len(F), len(m.faces), np.round(b[0], 1).tolist(), np.round(b[1], 1).tolist(), np.round(m.centroid, 1).tolist()))
data = out.export(file_type="glb"); open(OUT, "wb").write(data)
for r in rep: print(*r)
print("части", len(rep), "триъгълници", sum(r[2] for r in rep), "размер", len(data))

# --- дребни индекси: uint32 → uint16 там, където върховете са под 65536 (спестява около една трета) ---
def shrink_indices(path):
    import json, struct, numpy as np
    f = open(path, "rb"); f.read(12)
    l, _ = struct.unpack("<II", f.read(8)); J = json.loads(f.read(l)); l2, _ = struct.unpack("<II", f.read(8)); B = f.read(l2)
    out = bytearray(); views = []; acc = J["accessors"]
    def put(raw, stride=None):
        while len(out) % 4: out.append(0)
        v = {"buffer": 0, "byteOffset": len(out), "byteLength": len(raw)}
        if stride: v["byteStride"] = stride
        out.extend(raw); views.append(v); return len(views) - 1
    idx_acc = {p["indices"] for m in J["meshes"] for p in m["primitives"]}
    for i, a in enumerate(acc):
        v = J["bufferViews"][a["bufferView"]]; off = v.get("byteOffset", 0) + a.get("byteOffset", 0)
        n = {"SCALAR": 1, "VEC2": 2, "VEC3": 3, "VEC4": 4}[a["type"]]
        dt = {5126: "<f4", 5121: "u1", 5123: "<u2", 5125: "<u4"}[a["componentType"]]
        arr = np.frombuffer(B, dtype=np.dtype(dt), count=a["count"] * n, offset=off)
        if i in idx_acc and a["componentType"] == 5125 and arr.max(initial=0) < 65536:
            arr = arr.astype("<u2"); a["componentType"] = 5123
        a["bufferView"] = put(arr.tobytes()); a["byteOffset"] = 0
    J["bufferViews"] = views; J["buffers"] = [{"byteLength": len(out)}]
    js = json.dumps(J, separators=(",", ":")).encode(); js += b" " * (-len(js) % 4); out.extend(b"\0" * (-len(out) % 4))
    glb = b"glTF" + struct.pack("<II", 2, 12 + 8 + len(js) + 8 + len(out)) + struct.pack("<II", len(js), 0x4E4F534A) + js + struct.pack("<II", len(out), 0x004E4942) + bytes(out)
    open(path, "wb").write(glb); return len(glb)

print("след свиване на индексите:", shrink_indices(OUT))
