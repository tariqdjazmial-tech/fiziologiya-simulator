"""Мозък, дълбоки ядра и ръка за темата motor от анатомичния атлас Z-Anatomy
(„Neurology“, Sketchfab 3bfe9ac6efd84555a311f8ea50dd174d; производен на BodyParts3D © DBCLS, CC BY-SA 4.0).

Чете оригиналния OBJ (имената на обектите са запазени), взема само нужните части, изглажда ги и ги опростява.
Субталамичното ядро и черното вещество ги няма в атласа: изваяни са тук по стереотаксичните координати
(STN: 12 mm латерално, 3 mm назад и 4,5 mm под средата на линията AC–PC) и по повърхността на мозъчните дръжки (SN).

Изход (сантиметри; начало — средата между предната и задната комисура; y нагоре, z напред, x — лявата страна на тялото):
  motor_brain.glb — части cortex, m1, capsule, stem, cbl, caud, put, gp, thal, stn, sn
  motor_arm.glb   — части upper (раменна кост), fore (лакътна, лъчева кост и ръка) — начало в оста на лакътя
  motor_meta.json — оста на лакътя и центровете на ядрата

Употреба: python3 -I motor_zan.py <Z-Anatomy-Layer1-6.obj> <изходна папка>
"""
import sys, os, re, json
import numpy as np, trimesh, fast_simplification
from scipy import ndimage
from skimage import measure
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from glbw import write_glb_multi

SRC, OUT = sys.argv[1], sys.argv[2]
KEEP = re.compile(r'gyrus|gyri|lobule|occipital_lobe|insula|operculum|caudate|putamen|pallid|thalamus\.|midbrain|pons|medulla|cerebellum|internal_capsule|humerus|radius|ulna|scaphoid|lunate|triquetr|pisiform|trapez|capitate|hamate|metacarp|phalanx|anterior_commissure|posterior_commissure', re.I)

# ---------- разчитане на OBJ (глобални индекси) ----------
V = []; objs = {}; curF = None
with open(SRC, "r", errors="ignore") as fh:
    for ln in fh:
        c = ln[:2]
        if c == "v ": V.append(ln[2:])
        elif c == "f ":
            if curF is not None: curF.append(ln[2:])
        elif c == "o ":
            nm = ln[2:].strip()
            curF = objs.setdefault(nm, []) if (KEEP.search(nm) and "foot" not in nm and "Bezier" not in nm) else None
Va = np.array([l.split()[:3] for l in V], dtype=np.float64) * 1000.0      # mm
def get(pat):
    Ps, Fs, off = [], [], 0
    for nm, fl in objs.items():
        if not re.search(pat, nm): continue
        tri = []
        for l in fl:
            idx = [int(t.split("/")[0]) for t in l.split()]
            for k in range(1, len(idx) - 1): tri.append((idx[0], idx[k], idx[k + 1]))
        if not tri: continue
        T = np.array(tri, dtype=np.int64); T = np.where(T > 0, T - 1, len(Va) + T)
        u, inv = np.unique(T.ravel(), return_inverse=True)
        Ps.append(Va[u]); Fs.append(inv.reshape(-1, 3) + off); off += len(u)
    assert Ps, pat
    return np.vstack(Ps), np.vstack(Fs)

AC = get(r"^Anterior_commissure")[0].mean(0); PC = get(r"^Posterior_commissure")[0].mean(0)
MCP = (AC + PC) / 2; POST = (PC - AC) / np.linalg.norm(PC - AC); UP = np.cross(POST, [1, 0, 0]); UP /= np.linalg.norm(UP)
if UP[1] < 0: UP = -UP
print("AC–PC", round(float(np.linalg.norm(PC - AC)), 1), "mm; MCP", MCP.round(1))
cm = lambda P: (P - MCP) / 10.0

def clean(P, F, sub=0, smooth=8, tgt=None):
    t = trimesh.Trimesh(P, F, process=True)
    t.update_faces(t.nondegenerate_faces()); t.update_faces(t.unique_faces()); t.remove_unreferenced_vertices()
    cs = t.split(only_watertight=False)                          # дребните парчета (1–2 триъгълника) правят изглаждането нестабилно
    if len(cs) > 1: t = trimesh.util.concatenate([c for c in cs if len(c.faces) >= 50])
    for _ in range(sub):
        v, f = trimesh.remesh.subdivide_loop(t.vertices, t.faces, iterations=1); t = trimesh.Trimesh(v, f, process=True)
    if smooth: trimesh.smoothing.filter_taubin(t, lamb=0.5, nu=-0.53, iterations=smooth)
    P, F = t.vertices, t.faces
    if tgt and len(F) > tgt:
        P, F = fast_simplification.simplify(P.astype(np.float32), F.astype(np.int32), target_reduction=1 - tgt / len(F), agg=6)
        t = trimesh.Trimesh(P, F, process=True); trimesh.smoothing.filter_taubin(t, iterations=4); P, F = t.vertices, t.faces
    t = trimesh.Trimesh(P, F, process=True)
    comps = t.split(only_watertight=False)                       # без дребни парчета
    if len(comps) > 1: t = trimesh.util.concatenate([c for c in comps if len(c.faces) >= 0.01 * len(t.faces)])
    for _ in range(4):                                           # изпъкнали „шипове“ след опростяването → средата на съседите
        nb = t.vertex_neighbors; V = t.vertices.copy()
        mu = np.array([V[n].mean(0) if len(n) else V[i] for i, n in enumerate(nb)])
        el = np.median(t.edges_unique_length); bad = np.linalg.norm(V - mu, axis=1) > 4 * el
        if not bad.any(): break
        V[bad] = mu[bad]; t = trimesh.Trimesh(V, t.faces, process=False)
    return np.asarray(t.vertices, np.float64), np.asarray(t.faces, np.int64)

def part(name, P, F, rgb, var=0.06, seed=1):
    t = trimesh.Trimesh(P, F, process=False); N = t.vertex_normals
    rng = np.random.default_rng(seed); base = np.array([int(rgb[i:i + 2], 16) for i in (1, 3, 5)], float)
    # лека нискочестотна вариация (обектно пространство)
    ph = rng.uniform(0, 6.28, 3); q = P * 0.9
    n = (np.sin(q[:, 0] + ph[0]) * np.sin(q[:, 1] * 1.3 + ph[1]) * np.sin(q[:, 2] * 0.8 + ph[2]))
    C = np.clip(base[None] * (1 + var * n[:, None]), 0, 255)
    C = np.c_[C, np.full(len(P), 255)].astype(np.uint8)
    print(f"  {name:8s} {len(P):6d} върха {len(F):6d} триъгълника")
    return (name, P.astype(np.float32), N, C, F.astype(np.uint32))

# ---------- изваяни ядра: STN (елипсоид по стереотаксис) и SN (плоча по мозъчните дръжки) ----------
def sdf_mesh(fn, lo, hi, h=0.25):
    xs = [np.arange(lo[i], hi[i] + h, h) for i in range(3)]
    G = np.stack(np.meshgrid(*xs, indexing="ij"), -1); D = fn(G)
    v, f, _, _ = measure.marching_cubes(D, 0.0, spacing=(h, h, h)); v += np.array(lo)
    return v, f[:, ::-1]
LAT = np.array([1.0, 0, 0]); ANT = -POST
def stn(side):
    c = MCP + 12 * side * LAT + 3 * POST - 4.5 * UP
    d1 = 0.5 * side * LAT + 0.75 * ANT + 0.3 * UP; d1 /= np.linalg.norm(d1)
    d3 = UP - (UP @ d1) * d1; d3 /= np.linalg.norm(d3); d2 = np.cross(d1, d3)
    R = np.stack([d1, d2, d3]); ax = np.array([6.0, 3.2, 2.1])
    def fn(G):
        q = (G - c) @ R.T
        return np.sqrt(((q / ax) ** 2).sum(-1)) - 1.0
    return sdf_mesh(fn, c - 8, c + 8, 0.3)
mbP, mbF = get(r"^Midbrain\.")
mb = trimesh.Trimesh(mbP, mbF, process=True)
def sn(side):
    # повърхността на мозъчната дръжка: предна-долна, латерално 3–14 mm; навътре 3 mm
    P, N = mb.vertices, mb.vertex_normals
    rel = P - MCP; x = rel @ LAT * side
    face = (N @ ANT * 0.8 - N @ UP * 0.6) > 0.35
    sel = face & (x > 3) & (x < 13.5)
    hgt = rel @ UP; lo, hi = np.percentile(hgt[sel], [12, 85]); sel &= (hgt > lo) & (hgt < hi)
    S = P[sel] - N[sel] * 4.4
    lo3, hi3 = S.min(0) - 4, S.max(0) + 4; h = 0.3
    xs = [np.arange(lo3[i], hi3[i] + h, h) for i in range(3)]
    occ = np.zeros([len(a) for a in xs], bool)
    idx = np.round((S - lo3) / h).astype(int); occ[idx[:, 0], idx[:, 1], idx[:, 2]] = True
    dist = ndimage.distance_transform_edt(~occ) * h
    v, f, _, _ = measure.marching_cubes(ndimage.gaussian_filter(dist, 1.2), 1.55, spacing=(h, h, h)); v += lo3
    return v, f[:, ::-1]
def both(fn):
    a = fn(1); b = fn(-1); return np.vstack([a[0], b[0]]), np.vstack([a[1], b[1] + len(a[0])])

# ---------- мозък ----------
parts = []
CTX = r"^(Superior|Middle|Inferior)_frontal_gyrus|^Orbital_part|^Postcentral|^(Superior|Inferior)_parietal|^Supramarginal|^(Superior|Middle|Inferior)_temporal|^Occipital_lobe|^Occipitotemporal|^Parahippocampal|^Cingulate|^Insula|^Temporal_operculum"
print("кора")
P, F = get(CTX); P, F = clean(P, F, 0, 16, 30000); parts.append(part("cortex", cm(P), F, "#b39499"))
P, F = get(r"^Precentral_gyrus"); P, F = clean(P, F, 0, 16, 5000); parts.append(part("m1", cm(P), F, "#b39499"))
P, F = get(r"^Internal_capsule"); P, F = clean(P, F, 0, 10, 3600); parts.append(part("capsule", cm(P), F, "#d8ccd0", 0.03))
P, F = get(r"^(Midbrain|Pons|Medulla_oblongata)\."); P, F = clean(P, F, 0, 8, 9000); parts.append(part("stem", cm(P), F, "#bfa8ab", 0.04))
P, F = get(r"^Cerebellum\."); P, F = clean(P, F, 0, 4, 16000); parts.append(part("cbl", cm(P), F, "#a88990"))
print("ядра")
P, F = get(r"^Caudate_nucleus"); P, F = clean(P, F, 1, 12, 5000); parts.append(part("caud", cm(P), F, "#987880", 0.04))
P, F = get(r"^Putamen"); P, F = clean(P, F, 0, 12, 5000); parts.append(part("put", cm(P), F, "#987880", 0.04))
P, F = get(r"^Globus_pallidus"); P, F = clean(P, F, 0, 12, 4000); parts.append(part("gp", cm(P), F, "#c9b6bb", 0.03))
P, F = get(r"^Thalamus\."); P, F = clean(P, F, 2, 14, 5000); parts.append(part("thal", cm(P), F, "#a98d94", 0.04))
P, F = both(stn); P, F = clean(P, F, 0, 6, 1600); parts.append(part("stn", cm(P), F, "#a6747e", 0.03))
P, F = both(sn); P, F = clean(P, F, 0, 8, 2600); parts.append(part("sn", cm(P), F, "#3e2a31", 0.05))
# ---------- сенки в браздите: размита заетост на обема около всеки връх (без лъчи) ----------
def cavity(parts, names, h=0.08, sig=0.35, k=0.55):
    sel = [p for p in parts if p[0] in names]; allP = np.vstack([p[1] for p in sel])
    lo = allP.min(0) - 1.0; dims = np.ceil((allP.max(0) + 1.0 - lo) / h).astype(int) + 1
    occ = np.zeros(dims, bool)
    for p in sel:
        t = trimesh.Trimesh(p[1], p[4], process=False)
        pts, _ = trimesh.sample.sample_surface_even(t, int(t.area / (h * h * 0.25)) + 1000)
        ii = np.round((pts - lo) / h).astype(int); occ[ii[:, 0], ii[:, 1], ii[:, 2]] = True
    occ = ndimage.binary_closing(occ, iterations=1)
    lab, n = ndimage.label(~occ); outside = lab == lab[0, 0, 0]; solid = ~outside      # всичко, което не е външният въздух
    dens = ndimage.gaussian_filter(solid.astype(np.float32), sig / h)
    for p in sel:
        q = (p[1] + p[2] * 0.12 - lo) / h
        a = ndimage.map_coordinates(dens, q.T, order=1)
        a0, a1 = np.percentile(a, [45, 97]); d = np.clip((a - a0) / (a1 - a0), 0, 1) ** 1.3
        p[3][:, :3] = np.clip(p[3][:, :3].astype(float) * (1 - k * d[:, None]), 0, 255).astype(np.uint8)
        print(f"  сенки {p[0]:7s} {np.percentile(a, [5, 50, 95]).round(2)}")
cavity(parts, {"cortex", "m1", "cbl", "stem"})
write_glb_multi(os.path.join(OUT, "motor_brain.glb"), parts)
meta = {"mcp_mm": MCP.tolist(), "acpc_mm": float(np.linalg.norm(PC - AC)), "centres_cm": {p[0]: np.asarray(p[1]).mean(0).round(3).tolist() for p in parts},
        "bbox_cm": {p[0]: [np.asarray(p[1]).min(0).round(2).tolist(), np.asarray(p[1]).max(0).round(2).tolist()] for p in parts}}

# ---------- ръка (лява, анатомично положение) ----------
print("ръка")
hP, hF = get(r"^Humerus\.l"); lowy = hP[:, 1].min()
dist = hP[hP[:, 1] < lowy + 22]
x0, x1 = np.percentile(dist[:, 0], [8, 92])
ring = dist[dist[:, 1] < lowy + 12]
E = np.array([(x0 + x1) / 2, lowy + 9.5, np.median(ring[:, 2])])                      # център на ставата (капитулум + трохлея)
AXIS = np.array([x1 - x0, 0.0, 0.0]); AXIS /= np.linalg.norm(AXIS)
arm = lambda P: (P - E) / 10.0
P, F = clean(hP, hF, 0, 3, 7000); armp = [part("upper", arm(P), F, "#ddd3d6", 0.05)]
FORE = r"^(Ulna|Radius|Scaphoid|Lunate|Triquetrum|Pisiform|Trapezium|Trapezoid|Capitate|Hamate)_bone\.l|^(Ulna|Radius)\.l|metacarpal_bone\.l|phalanx.*finger\.l"
P, F = get(FORE); P, F = clean(P, F, 0, 3, 16000); armp.append(part("fore", arm(P), F, "#ddd3d6", 0.05))
write_glb_multi(os.path.join(OUT, "motor_arm.glb"), armp)
meta["elbow_mm"] = E.tolist(); meta["elbow_axis"] = AXIS.tolist()
meta["arm_bbox_cm"] = {p[0]: [np.asarray(p[1]).min(0).round(2).tolist(), np.asarray(p[1]).max(0).round(2).tolist()] for p in armp}
json.dump(meta, open(os.path.join(OUT, "motor_meta.json"), "w"), indent=1)
print(json.dumps(meta)[:1500])
