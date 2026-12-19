"""Хемоглобин T (дезокси, PDB 2HHB) и R (окси, PDB 1HHO) за 3D: гаусова повърхност по вериги + хемите.

R тетрамерът се строи от асиметричната единица на 1HHO (α, β) с BIOMT (REMARK 350). R се наслагва върху T
по Cα на α1β1 (Kabsch), затова разликата T↔R е завъртането на α2β2 (≈15°) — както в учебниците.
Рамка (nm): начало = центърът на T; y = двукратната ос (α1β1 ↔ α2β2), x = от α1β1 към α2β2 (перпендикулярно на y).

  python3 -I design/tools/hbsurf.py 2HHB.pdb 1HHO.pdb site/m/mol/hb
  → hb{T,R}_{a1,b1,a2,b2}.txt (формат като pdbsurf.py: позиции uint16, индекси uint32, цветове на върхове)
  → hb_heme.json: {T:[{c:[Fe xyz], n:[нормала на порфирина]}…×4], R:[…]} в nm, ред a1,b1,a2,b2
"""
import sys, os, struct, base64, json
import numpy as np
from skimage import measure
import fast_simplification
from scipy.spatial import cKDTree

pT, pR, OUT = sys.argv[1:4]
TGT = int(os.environ.get("TGT", 1600)); SIG = .16; ISO = .55; Hh = .09
HYD = set("ALA VAL LEU ILE PHE MET TRP".split())
COL = {"a": "9c3644", "b": "7a3a63"}  # α — тъмно пурпурно-червено, β — виолетово-червено (3D може да ги пребоядиса)


def read(path):
    at, hem, bio = {}, {}, []
    for l in open(path):
        if l.startswith("ATOM"):
            at.setdefault(l[21], []).append((l[17:20], l[12:16].strip(), [float(l[30:38]), float(l[38:46]), float(l[46:54])]))
        elif l.startswith("HETATM") and l[17:20] == "HEM":
            hem.setdefault(l[21], []).append((l[12:16].strip(), [float(l[30:38]), float(l[38:46]), float(l[46:54])]))
        elif l.startswith("REMARK 350   BIOMT"):
            bio.append([float(x) for x in l.split()[4:8]])
    return at, hem, bio


def ca(chain):
    return np.array([a[2] for a in chain if a[1] == "CA"])


def kabsch(P, Q):  # R,t: R@P+t ≈ Q
    pc, qc = P.mean(0), Q.mean(0)
    U, _, Vt = np.linalg.svd((P - pc).T @ (Q - qc))
    d = np.sign(np.linalg.det(Vt.T @ U.T))
    Rm = Vt.T @ np.diag([1, 1, d]) @ U.T
    return Rm, qc - Rm @ pc


aT, hT, _ = read(pT)
aR, hR, bio = read(pR)
# R тетрамер: втората BIOMT операция върху A,B → C,D
ops = [np.array(bio[i:i + 3]) for i in range(0, len(bio), 3)]
M = ops[1]; Rm, t = M[:, :3], M[:, 3]
for src, dst in (("A", "C"), ("B", "D")):
    aR[dst] = [(r, n, list(Rm @ np.array(x) + t)) for r, n, x in aR[src]]
    hR[dst] = [(n, list(Rm @ np.array(x) + t)) for n, x in hR[src]]

# коя β е α1β1 партньорът на A в R (B или D)? — по-малкото RMSD срещу T(A,B)
def fit(pairs):
    P = np.vstack([ca(aR[c])[:min(len(ca(aR[c])), len(ca(aT[d])))] for c, d in pairs])
    Q = np.vstack([ca(aT[d])[:min(len(ca(aR[c])), len(ca(aT[d])))] for c, d in pairs])
    Rk, tk = kabsch(P, Q); rms = np.sqrt((((P @ Rk.T + tk) - Q) ** 2).sum(1).mean()); return Rk, tk, rms
cands = [({"A": "A", "B": "B", "C": "C", "D": "D"}), ({"A": "A", "D": "B", "C": "C", "B": "D"})]
best = None
for mp in cands:
    inv = {v: k for k, v in mp.items()}
    Rk, tk, rms = fit([(inv["A"], "A"), (inv["B"], "B")])
    print("α1β1 RMSD", round(rms, 2), "Å", mp)
    if best is None or rms < best[2]: best = (Rk, tk, rms, inv)
Rk, tk, rms, inv = best
R4 = {k: [(r, n, list(Rk @ np.array(x) + tk)) for r, n, x in aR[inv[k]]] for k in "ABCD"}
H4 = {k: [(n, list(Rk @ np.array(x) + tk)) for n, x in hR[inv[k]]] for k in "ABCD"}
# всичко α2β2 на R срещу T — колко е завъртането
Rq, _, rq = fit([(inv["C"], "C"), (inv["D"], "D")])
P2 = np.vstack([ca(R4["C"]), ca(R4["D"])]); Q2 = np.vstack([ca(aT["C"])[:len(ca(R4["C"]))], ca(aT["D"])[:len(ca(R4["D"]))]])
Rr, _ = kabsch(P2[:len(Q2)], Q2[:len(P2)]); ang = np.degrees(np.arccos(np.clip((np.trace(Rr) - 1) / 2, -1, 1)))
print("α2β2 T↔R завъртане ≈", round(ang, 1), "°")

# рамка от T
allT = np.vstack([np.array([a[2] for a in aT[c]]) for c in "ABCD"]); ctr = allT.mean(0)
Rd, _ = kabsch(np.vstack([ca(aT["A"]), ca(aT["B"])]), np.vstack([ca(aT["C"])[:len(ca(aT["A"]))], ca(aT["D"])[:len(ca(aT["B"]))]]))
w, V = np.linalg.eig(Rd); ey = np.real(V[:, np.argmin(np.abs(w - 1))]); ey /= np.linalg.norm(ey)
c12 = np.vstack([ca(aT["C"]), ca(aT["D"])]).mean(0) - np.vstack([ca(aT["A"]), ca(aT["B"])]).mean(0)
ex = c12 - (c12 @ ey) * ey; ex /= np.linalg.norm(ex); ez = np.cross(ex, ey)
def tf(p): q = np.asarray(p) - ctr; return np.c_[q @ ex, q @ ey, q @ ez] * .1 if q.ndim > 1 else np.array([q @ ex, q @ ey, q @ ez]) * .1


def surf(A, col, name):
    Y = tf(np.array([a[2] for a in A]))
    lo = Y.min(0) - .5; hi = Y.max(0) + .5
    dims = np.ceil((hi - lo) / Hh).astype(int) + 1; grid = np.zeros(dims, np.float32)
    R = int(np.ceil(3 * SIG / Hh)); ax = np.arange(-R, R + 1) * Hh
    kern = np.exp(-(ax[:, None, None] ** 2 + ax[None, :, None] ** 2 + ax[None, None, :] ** 2) / (2 * SIG * SIG))
    for p in Y:
        i = np.round((p - lo) / Hh).astype(int)
        s = [slice(max(0, i[k] - R), min(dims[k], i[k] + R + 1)) for k in range(3)]
        ks = [slice(s[k].start - (i[k] - R), s[k].stop - (i[k] - R)) for k in range(3)]
        grid[s[0], s[1], s[2]] += kern[ks[0], ks[1], ks[2]]
    v, f, _, _ = measure.marching_cubes(grid, ISO); v = v * Hh + lo
    if len(f) > TGT: v, f = fast_simplification.simplify(v.astype(np.float32), f.astype(np.int64), target_reduction=1 - TGT / len(f))
    base = np.array([int(col[i:i + 2], 16) for i in (0, 2, 4)], float)
    _, ia = cKDTree(Y).query(v)
    hyd = np.array([A[k][0] in HYD for k in ia]); chg = np.array([A[k][0] in ("LYS", "ARG", "ASP", "GLU") for k in ia])
    C = np.tile(base, (len(v), 1)); C[hyd] *= .9; C[chg] *= 1.1; C = np.clip(C, 0, 255).astype(np.uint8)
    mn = v.min(0); sz = np.maximum(v.max(0) - mn, 1e-6); q = np.round((v - mn) / sz * 65535).astype(np.uint16)
    buf = struct.pack("<II", len(v), len(f)) + struct.pack("<6f", *mn, *sz) + q.tobytes()
    buf += b"\0" * ((4 - len(buf) % 4) % 4) + np.asarray(f, np.uint32).tobytes() + C.tobytes()
    open(f"{OUT}{name}.txt", "w").write(base64.b64encode(buf).decode())
    print(name, "tris", len(f), "bounds", np.round(v.min(0), 2), np.round(v.max(0), 2), "bytes", len(buf))


def heme(H):
    P = np.array([x for n, x in H]); fe = [x for n, x in H if n == "FE"][0]
    Q = tf(P); c = tf(np.array(fe)); _, _, Vt = np.linalg.svd(Q - Q.mean(0)); n = Vt[2]
    return {"c": [round(float(x), 3) for x in c], "n": [round(float(x), 3) for x in n]}


names = {"A": "a1", "B": "b1", "C": "a2", "D": "b2"}
js = {"T": [], "R": [], "note": "nm; ред a1,b1,a2,b2; T=2HHB (дезокси), R=1HHO (окси) наслоен върху T по α1β1; y = двукратната ос"}
for st, AT, HT in (("T", aT, hT), ("R", R4, H4)):
    for k in "ABCD":
        surf(AT[k], COL[names[k][0]], f"{st}_{names[k]}")
        js[st].append(heme(HT[k]))
json.dump(js, open(f"{OUT}_heme.json", "w"))
print("heme →", f"{OUT}_heme.json")
