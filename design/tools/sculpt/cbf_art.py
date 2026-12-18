# Мозъчни артерии за темата cbf: истинско артериално дърво („Arteriae Cerebri“, mp.reaviz.info, CC BY 4.0, Sketchfab
# 543ff831897146de88d35577df141a3f), подрязано до вътречерепните артерии + вътрешните каротиди и вертебралните артерии
# и поставено в световите координати на site/m/org_brain.txt (двата модела се слагат в една група без допълнително напасване).
#   python3 -I design/tools/sculpt/cbf_art.py <art.glb> <out_dir> [scale] [dx,dy,dz cm]
import sys, io, os, base64, json, warnings, numpy as np, trimesh
from scipy.spatial import Delaunay, cKDTree
from scipy.sparse import coo_matrix
from scipy.sparse.csgraph import dijkstra, connected_components
warnings.simplefilter('ignore')
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import glbw, fast_simplification
ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__)))))
src, out = sys.argv[1], sys.argv[2]
S = float(sys.argv[3]) if len(sys.argv) > 3 else 0.01
OFF = np.array([float(x) for x in sys.argv[4].split(',')]) / 100 if len(sys.argv) > 4 else np.zeros(3)
SC3 = np.array([float(x) for x in sys.argv[5].split(',')]) if len(sys.argv) > 5 else np.ones(3)
TARGET = int(os.environ.get('TRIS', 42000))

def load(p):
    if p.endswith('.txt'): sc = trimesh.load(io.BytesIO(base64.b64decode(open(p).read().strip())), file_type='glb')
    else: sc = trimesh.load(p)
    return sc.dump(concatenate=True)

b = load(os.path.join(ROOT, 'site/m/org_brain.txt')); B = np.asarray(b.vertices)
# рамка на мозъка: y нагоре, z напред (дългата ос на полукълбата; стволът и малкият мозък са отзад)
ymid = (B[:, 1].min() + B[:, 1].max()) / 2; top = B[B[:, 1] > ymid]; c0 = top[:, [0, 2]].mean(0)
w, v = np.linalg.eigh(np.cov((top[:, [0, 2]] - c0).T)); ax = v[:, np.argmax(w)]
low = B[B[:, 1] < B[:, 1].min() + 0.35 * (B[:, 1].max() - B[:, 1].min())]
if np.dot(low[:, [0, 2]].mean(0) - c0, ax) > 0: ax = -ax
f = np.array([ax[0], 0, ax[1]]); u = np.array([0., 1, 0]); r = np.cross(u, f); R = np.stack([r, u, f])
Bf = B @ R.T; bc = np.array([(Bf[:, 0].min() + Bf[:, 0].max()) / 2, Bf[:, 1].max(), (Bf[:, 2].min() + Bf[:, 2].max()) / 2])

a = load(src); a.merge_vertices()
A = np.asarray(a.vertices); ac = np.array([(A[:, 0].min() + A[:, 0].max()) / 2, A[:, 1].max(), (A[:, 2].min() + A[:, 2].max()) / 2])
Af = (A - ac) * S * SC3 + bc + OFF
lab = trimesh.graph.connected_component_labels(a.face_adjacency, node_count=len(a.faces))
main = np.argmax(np.bincount(lab)); F = a.faces[lab == main]            # без хороидеята на окото и дребните отделни части
used = np.unique(F); n = len(Af)

# 1) вътречерепно: вътре в изпъкналата обвивка на главния и малкия мозък (без долния ствол), леко раздута
cb = Bf[Bf[:, 1] > -0.045]; cen = cb.mean(0); hull = Delaunay((cb[::2] - cen) * 1.05 + cen)
inside = np.zeros(n, bool); inside[used] = hull.find_simplex(Af[used]) >= 0

# 2) шийните стволове: най-късият път по стената от отворените долни краища до Вилизиевия кръг
e = np.vstack([F[:, [0, 1]], F[:, [1, 2]], F[:, [2, 0]]]); wl = np.linalg.norm(Af[e[:, 0]] - Af[e[:, 1]], axis=1)
G = coo_matrix((np.r_[wl, wl], (np.r_[e[:, 0], e[:, 1]], np.r_[e[:, 1], e[:, 0]])), shape=(n, n)).tocsr()
tgt = used[np.argmin(np.linalg.norm(Af[used] - np.array([bc[0], 0.0, -0.019]), axis=1))]
dist, pred = dijkstra(G, indices=tgt, return_predecessors=True)
es = np.sort(e, 1); ue, cnt = np.unique(es, axis=0, return_counts=True); be = ue[cnt == 1]
bl = connected_components(coo_matrix((np.ones(len(be)), (be[:, 0], be[:, 1])), shape=(n, n)), directed=False)[1]
path = []
for l in np.unique(bl[be[:, 0]]):
    vi = np.unique(be[bl[be[:, 0]] == l]); c = Af[vi].mean(0); rr = np.linalg.norm(Af[vi] - c, axis=1).mean()
    if c[1] < -0.09 and rr > 0.002:
        k = vi[0]; pl = []
        while k != tgt and k >= 0: pl.append(k); k = pred[k]
        path += pl; print('ствол от', (c * 100).round(1), 'r мм', round(rr * 1000, 1), 'дължина см', round(dist[vi[0]] * 100, 1))
path = np.unique(path); VN = np.asarray(a.vertex_normals); kall = cKDTree(Af[used])
# ос на съда: от точката на пътя по обратната нормала до срещуположната стена → център и радиус
cen_, rad_ = [], []
for k in path:
    p0, n0 = Af[k], VN[k]; ii = used[kall.query_ball_point(p0, 0.018)]; dv = Af[ii] - p0; dl = np.linalg.norm(dv, axis=1) + 1e-9
    ok = ((dv @ -n0) / dl > 0.9) & ((VN[ii] @ n0) < -0.5) & (dl > 0.0008)
    if ok.any(): dm = dl[ok].min(); cen_.append(p0 - n0 * dm / 2); rad_.append(dm / 2)
cen_ = np.array(cen_); rad_ = np.array(rad_); ck = cKDTree(cen_); d, j = ck.query(Af)
YCUT = -0.088                                                             # равен срез над каротидната бифуркация (остава вътрешната каротида)
neck = (d < rad_[j] * 1.3 + 0.0006) & (Af[:, 1] < cb[:, 1].min() + 0.02) & (Af[:, 1] > YCUT)
print('радиус на стволовете, мм: медиана', round(float(np.median(rad_)) * 1000, 2), 'макс', round(float(rad_.max()) * 1000, 2))

keepv = inside | neck; kf = keepv[F].all(1); F2 = F[kf]
# само свързаното с Вилизиевия кръг (скалповите клонки, попаднали в обвивката, отпадат)
m = trimesh.Trimesh(Af, F2, process=False); l2 = trimesh.graph.connected_component_labels(m.face_adjacency, node_count=len(F2))
tl = l2[np.where((F2 == tgt).any(1))[0][0]]; F3 = F2[l2 == tl]
m = trimesh.Trimesh(Af, F3, process=False); m.remove_unreferenced_vertices()
# затваряне на отворените краища с ветрило (иначе се вижда тъмната вътрешност на тръбата)
V = np.asarray(m.vertices).copy(); Fm = np.asarray(m.faces); he = np.vstack([Fm[:, [0, 1]], Fm[:, [1, 2]], Fm[:, [2, 0]]])
key = np.sort(he, 1); uq, inv, cnt = np.unique(key, axis=0, return_inverse=True, return_counts=True); bh = he[cnt[inv.ravel()] == 1]
lb = connected_components(coo_matrix((np.ones(len(bh)), (bh[:, 0], bh[:, 1])), shape=(len(V), len(V))), directed=False)[1]
extra_v, extra_f, nc = [], [], 0
for l in np.unique(lb[bh[:, 0]]):
    ed = bh[lb[bh[:, 0]] == l]; vi = np.unique(ed)
    if len(vi) < 3: continue
    if V[vi, 1].min() < YCUT + 0.006 and np.ptp(V[vi, 1]) < 0.012: V[vi, 1] = YCUT      # срезът на каротидата: равен
    ci = len(V) + len(extra_v); extra_v.append(V[vi].mean(0)); nc += 1
    extra_f += [[e1, e0, ci] for e0, e1 in ed]
if extra_v: V = np.r_[V, np.array(extra_v)]; Fm = np.r_[Fm, np.array(extra_f)]
m = trimesh.Trimesh(V, Fm, process=False); print('затворени краища', nc)
P, Fi = np.asarray(m.vertices, np.float32), np.asarray(m.faces, np.uint32)
if len(Fi) > TARGET:
    P, Fi = fast_simplification.simplify(P, Fi, target_count=TARGET, agg=5); Fi = Fi.reshape(-1, 3) if Fi.ndim == 1 else Fi
m = trimesh.Trimesh(P, Fi, process=False); m.remove_unreferenced_vertices()
P = np.asarray(m.vertices); Fi = np.asarray(m.faces); Nn = np.asarray(m.vertex_normals)
print('краен', len(Fi), 'триъгълника,', len(P), 'върха')
# цвят: артериално червено, по-дълбоко към дебелите стволове (разстояние до срещуположната стена ~ калибър)
kd = cKDTree(P); dd, ii = kd.query(P - Nn * 0.004, k=1); cal = np.clip(np.linalg.norm(P[ii] - P, axis=1) / 0.006, 0, 1)
base = np.array([0xe0, 0x31, 0x31]) / 255.0; deep = np.array([0xb3, 0x1f, 0x2a]) / 255.0
C = base[None] * (1 - cal[:, None] * 0.55) + deep[None] * cal[:, None] * 0.55
C = np.c_[np.clip(C, 0, 1), np.ones(len(P))]
Pw = P @ R; Nw = Nn @ R                                                    # обратно в световите координати на org_brain
os.makedirs(out, exist_ok=True)
glbw.write_glb(os.path.join(out, 'cbf_arteries.glb'), Pw.astype(np.float32), Nw, (C * 255).astype(np.uint8), Fi.astype(np.uint16), 'cbf_arteries')
json.dump({'R': R.tolist(), 'bc': bc.tolist(), 'tris': int(len(Fi))}, open(os.path.join(out, 'cbf_arteries.json'), 'w'))
# контролен модел (мозък + артерии в рамката на мозъка) само за преглед
bn = np.asarray(trimesh.Trimesh(Bf, b.faces, process=False).vertex_normals)
PP = np.r_[Bf, P]; NN = np.r_[bn, Nn]; CC = np.r_[np.tile([200, 176, 184, 255], (len(Bf), 1)), (C * 255).astype(np.uint8)]; FF = np.r_[np.asarray(b.faces), Fi + len(Bf)]
glbw.write_glb(os.path.join(out, 'cbf_check.glb'), PP.astype(np.float32), NN, CC.astype(np.uint8), FF.astype(np.uint16), 'cbf_check')

# ---------- оси на главните артерии за частиците (в cm, рамка на мозъка, център = центъра на мозъка) ----------
from scipy.sparse.csgraph import dijkstra as dij
CEN = (Bf.min(0) + Bf.max(0)) / 2
Q = np.asarray(m.vertices); QN = np.asarray(m.vertex_normals); FQ = np.asarray(m.faces)
eq = np.vstack([FQ[:, [0, 1]], FQ[:, [1, 2]], FQ[:, [2, 0]]]); wq = np.linalg.norm(Q[eq[:, 0]] - Q[eq[:, 1]], axis=1)
GQ = coo_matrix((np.r_[wq, wq], (np.r_[eq[:, 0], eq[:, 1]], np.r_[eq[:, 1], eq[:, 0]])), shape=(len(Q), len(Q))).tocsr()
kq = cKDTree(Q)
def axis_pt(i):
    p0, n0 = Q[i], QN[i]; ii = np.array(kq.query_ball_point(p0, 0.012)); dv = Q[ii] - p0; dl = np.linalg.norm(dv, axis=1) + 1e-9
    ok = ((dv @ -n0) / dl > 0.85) & ((QN[ii] @ n0) < -0.3) & (dl > 0.0005)
    return p0 - n0 * (dl[ok].min() / 2 if ok.any() else 0.0008)
cx = CEN[0]; lowv = np.where(Q[:, 1] < YCUT + 0.004)[0]
ends = {}
for side, sel in (('L', Q[lowv, 0] < cx), ('R', Q[lowv, 0] >= cx)):
    v = lowv[sel]; zs = Q[v, 2]; zm = np.median(zs)
    ends['ica' + side] = v[np.argmin(np.abs(Q[v, 0] - Q[v, 0].mean()) + np.abs(Q[v, 2] - Q[v, 2].mean()))]
post = np.where((np.abs(Q[:, 0] - cx) < 0.02) & (Q[:, 1] > YCUT + 0.01) & (Q[:, 1] < CEN[1] - 0.03))[0]
pz = post[Q[post, 2] < np.median(Q[post, 2])]
ends['vaL'] = ends['vaR'] = pz[np.argmin(Q[pz, 1])]; print('начало на базиларната/гръбначните', ((Q[ends['vaL']] - CEN) * 100).round(1))
band = np.where(np.abs(Q[:, 1] - (CEN[1] - 0.005)) < 0.015)[0]
tg = {}
tg['mcaL'] = band[np.argmin(Q[band, 0])]; tg['mcaR'] = band[np.argmax(Q[band, 0])]
mid = np.where(np.abs(Q[:, 0] - cx) < 0.012)[0]; front = mid[Q[mid, 2] > CEN[2]]
tg['aca'] = front[np.argmax(Q[front, 1] + 0.5 * Q[front, 2])]
for side, sel in (('L', Q[:, 0] < cx - 0.01), ('R', Q[:, 0] > cx + 0.01)):
    v = np.where(sel & (Q[:, 1] < CEN[1] + 0.03))[0]; tg['pca' + side] = v[np.argmin(Q[v, 2])]
routes = [('icaL', 'mcaL'), ('icaR', 'mcaR'), ('icaL', 'aca'), ('icaR', 'aca'), ('vaL', 'pcaL'), ('vaR', 'pcaR')]
paths = []
for a_, b_ in routes:
    d_, pr = dij(GQ, indices=ends[a_], return_predecessors=True); k = tg[b_]; pl = []
    if not np.isfinite(d_[k]): print('няма път', a_, b_); continue
    while k >= 0 and k != ends[a_]: pl.append(k); k = pr[k]
    pl.append(ends[a_]); pl = pl[::-1]
    A_ = np.array([axis_pt(i) for i in pl]); A_ = ndi_s(A_) if False else A_
    for _ in range(6): A_[1:-1] = (A_[:-2] + A_[1:-1] * 2 + A_[2:]) / 4
    sl = np.r_[0, np.cumsum(np.linalg.norm(np.diff(A_, axis=0), axis=1))]; ss = np.arange(0, sl[-1], 0.003)
    R_ = np.stack([np.interp(ss, sl, A_[:, j]) for j in range(3)], 1)
    paths.append([[round(float(x), 2) for x in (p - CEN) * 100] for p in R_])
    print(a_, '→', b_, 'дължина см', round(sl[-1] * 100, 1), 'точки', len(R_))
json.dump({'R': R.tolist(), 'cen': (CEN * 100).round(3).tolist(), 'size': ((Bf.max(0) - Bf.min(0)) * 100).round(2).tolist(), 'paths': paths}, open(os.path.join(out, 'cbf_paths.json'), 'w'), separators=(',', ':'))
