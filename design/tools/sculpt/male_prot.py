#!/usr/bin/env python3
"""Истинските белтъци на темата male от PDB (RCSB, обществено достояние) → в GLB-а на клетките.

Артефактът е на лимита си от файлове, затова белтъците не стават отделни m/mol/*.txt, а се добавят
като части в org_male_cells.glb до изваяните клетки. Гаусовата повърхност се смята от проверения
design/tools/pdbsurf.py; тук само се декодира и се слива.

  7BW1  5α-редуктаза тип 2 с финастерид  → srd5    (етап 6)
  3EQM  ароматаза CYP19A1                → arom    (етап 6)
  7BR3  GnRH рецептор                    → gnrhr   (етап 2)
  7FII  LH/hCG рецептор + хорионгонадотропин → lhcgr, hcg (етапи 2 и 3; общата ориентация на PDB пази връзката)
  2AM9  андрогенен рецептор, LBD с тестостерон → ar (етап 6)
  3P0L  StAR                             → star    (етап 3)

Употреба:  python3 design/tools/sculpt/male_prot.py <work_dir> [site/m]
"""
import sys, os, base64, struct, subprocess, urllib.request
import numpy as np, trimesh
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from glbw import write_glb_multi

WORK = sys.argv[1]; MDIR = sys.argv[2] if len(sys.argv) > 2 else "site/m"
HERE = os.path.dirname(os.path.abspath(__file__)); PDBSURF = os.path.join(HERE, "..", "pdbsurf.py")
os.makedirs(WORK, exist_ok=True)

# име → (PDB, спецификация за pdbsurf, допълнителни променливи на средата)
JOBS = [
    ("srd5",  "7BW1", ["srd5:A:5-254:c2410c"],                      {"TGT": "5200"}),
    ("arom",  "3EQM", ["arom:A:45-496:e64980"],                     {"TGT": "5200"}),
    ("gnrhr", "7BR3", ["gnrhr:A:18-328:8e97ad"],                    {"TGT": "5200"}),
    ("lhcgr", "7FII", ["lhcgr:R:32-644:8e97ad", "hcg:XY::7048e8"],  {"TGT": "5200", "BELT": "R"}),
    ("ar",    "2AM9", ["ar:A:670-919:9aa0b4"],                      {"TGT": "4200", "CENTER": "1"}),
    ("star",  "3P0L", ["star:A:64-276:b48ad8"],                     {"TGT": "4200", "CENTER": "1"}),
]

def pdb(idc):
    f = os.path.join(WORK, idc + ".pdb")
    if not os.path.exists(f):
        urllib.request.urlretrieve("https://files.rcsb.org/download/%s.pdb" % idc, f)
    return f

def decode(path):
    """Форматът на pdbsurf: брой върхове и стени, кутия, uint16 позиции, uint32 индекси, uint8 цветове."""
    b = base64.b64decode(open(path).read())
    nv, nf = struct.unpack_from("<II", b, 0)
    mn = np.array(struct.unpack_from("<3f", b, 8)); sz = np.array(struct.unpack_from("<3f", b, 20))
    o = 32
    q = np.frombuffer(b, np.uint16, nv * 3, o).reshape(nv, 3).astype(np.float32); o += nv * 6
    o += (4 - o % 4) % 4
    F = np.frombuffer(b, np.uint32, nf * 3, o).reshape(nf, 3).copy(); o += nf * 12
    C = np.frombuffer(b, np.uint8, nv * 3, o).reshape(nv, 3)
    P = (mn + q / 65535.0 * sz).astype(np.float32)
    N = np.asarray(trimesh.Trimesh(P, F, process=False).vertex_normals, np.float32)
    return P, N, np.c_[C, np.full(nv, 255, np.uint8)].astype(np.uint8), F

parts = []
for name, idc, specs, env in JOBS:
    e = dict(os.environ); e.update(env)
    pre = os.path.join(WORK, "s_" + name)
    subprocess.run([sys.executable, PDBSURF, pdb(idc), pre] + specs, check=True, env=e,
                   stdout=subprocess.DEVNULL)
    for sp in specs:
        n = sp.split(":")[0]
        P, N, C, F = decode(pre + "_" + n + ".txt")
        print(" ", n, len(F), "тр.,", np.round(P.max(0) - P.min(0), 1), "nm")
        parts.append((n, P, N, C, F))

# изваяните клетки остават както са; белтъците се добавят до тях
CELLS = ["tub", "sert", "spz", "ley", "leyn", "tes", "epi"]
src = trimesh.load(os.path.join(MDIR, "male_cells_base.glb"), process=False)
geoms = src.geometry if hasattr(src, "geometry") else {"m": src}
keep = []
for nm in CELLS:
    g = geoms.get(nm)
    if g is None: raise SystemExit("липсва изваяната част " + nm)
    C = np.asarray(g.visual.vertex_colors, np.uint8) if g.visual.kind == "vertex" else np.full((len(g.vertices), 4), 220, np.uint8)
    keep.append((nm, np.asarray(g.vertices, np.float32), np.asarray(g.vertex_normals, np.float32), C, np.asarray(g.faces, np.uint32)))
out = os.path.join(MDIR, "male_cells.glb")
write_glb_multi(out, keep + parts)
print("готово", os.path.getsize(out) // 1024, "KB,", len(keep) + len(parts), "части")
