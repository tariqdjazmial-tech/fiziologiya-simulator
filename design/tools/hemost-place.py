# Подрежда коагулационните комплекси изправени върху мембраната (y нагоре, дъното на котвата при y = 0), в Å.
import sys, numpy as np
D = sys.argv[1]; O = sys.argv[2]
def load(f):
    A = []
    for l in open(f'{D}/{f}.pdb'):
        if l.startswith('ENDMDL'): break
        if l.startswith('ATOM'): A.append([l, l[21], int(l[22:26]), np.array([float(l[30:38]), float(l[38:46]), float(l[46:54])])])
    return A
def sel(A, ch, lo=-9999, hi=9999): return np.array([i for i, a in enumerate(A) if a[1] in ch and lo <= a[2] <= hi])
def X(A): return np.array([a[3] for a in A])
def rot_to(u, v):
    u = u / np.linalg.norm(u); v = v / np.linalg.norm(v); c = float(u @ v); w = np.cross(u, v); s = np.linalg.norm(w)
    if s < 1e-9: return np.eye(3)
    w /= s; K = np.array([[0, -w[2], w[1]], [w[2], 0, -w[0]], [-w[1], w[0], 0]]); return np.eye(3) + s * K + (1 - c) * K @ K
def roty(a): c, s = np.cos(a), np.sin(a); return np.array([[c, 0, s], [0, 1, 0], [-s, 0, c]])
def upright(P, anc):
    rest = np.setdiff1d(np.arange(len(P)), anc); R = rot_to(P[rest].mean(0) - P[anc].mean(0), np.array([0, 1.0, 0])); Q = (P - P[anc].mean(0)) @ R.T
    Q[:, 1] -= np.percentile(Q[anc, 1], 3); return Q
def yaw(Q, a, b):   # хоризонталната посока a→b става +x
    d = Q[b].mean(0) - Q[a].mean(0); return Q @ roty(np.arctan2(d[2], d[0])).T
def hdir(Q, a, b): d = Q[b].mean(0) - Q[a].mean(0); return np.arctan2(d[2], d[0]), np.hypot(d[0], d[2])
def save(A, Q, name, idx=None):
    with open(f'{O}/{name}.pdb', 'w') as f:
        for i, a in enumerate(A):
            if idx is not None and i not in idx: continue
            f.write(a[0][:30] + '%8.3f%8.3f%8.3f' % tuple(Q[i]) + a[0][54:])
def rep(n, Q): print(n, 'x %.0f..%.0f y %.0f..%.0f z %.0f..%.0f' % (Q[:, 0].min(), Q[:, 0].max(), Q[:, 1].min(), Q[:, 1].max(), Q[:, 2].min(), Q[:, 2].max()))
# A. TF·VIIa (1DAN): котва Gla на VIIa (L 1–45)
A = load('1DAN'); P = X(A); g = sel(A, 'L', 1, 45); Q = upright(P, g); Q = yaw(Q, sel(A, 'HL'), sel(A, 'TU')); c = Q[sel(A, 'HLTU')].mean(0); Q[:, 0] -= c[0]; Q[:, 2] -= c[2]
save(A, Q, 'tfv'); rep('tfv', Q); print('  gla', Q[g].mean(0).round(1), 'TF bottom y', Q[sel(A, 'U')][:, 1].min().round(1), 'TF', Q[sel(A, 'TU')].mean(0).round(1))
# B. протромбиназа (7TPQ): котва Gla на Xa + C1/C2 на Va
B = load('7TPQ'); P = X(B); g = sel(B, 'A', 1, 45); c1 = sel(B, 'D', 1878, 2036); c2 = sel(B, 'D', 2037, 2196); cc = np.concatenate([c1, c2])
Q = upright(P, np.concatenate([g, cc])); Q = yaw(Q, c1, c2); o = Q[cc].mean(0); Q[:, 0] -= o[0]; Q[:, 2] -= o[2]
save(B, Q, 'pro'); rep('pro', Q); gX = Q[g].mean(0); aX, rX = hdir(Q, g, sel(B, 'B')); print('  XaGla', gX.round(1), 'yawXa %.2f r %.1f' % (aX, rX), 'Xa heavy', Q[sel(B, 'B')].mean(0).round(1))
QB = Q
# C. Xa сам (вериги A, B от 7TPQ)
ix = sel(B, 'AB'); S = [B[i] for i in ix]; P = X(S); g2 = sel(S, 'A', 1, 45); Q = upright(P, g2); Q = yaw(Q, g2, sel(S, 'B')); save(S, Q, 'xa'); rep('xa', Q)
# D. теназа: VIII (2R7E) като Va, IXa (1PFX) поставен като Xa спрямо Va
F = load('2R7E'); P = X(F); c1 = sel(F, 'B', 2020, 2172); c2 = sel(F, 'B', 2173, 2332); cc = np.concatenate([c1, c2]); Q8 = upright(P, cc); Q8 = yaw(Q8, c1, c2); o = Q8[cc].mean(0); Q8[:, 0] -= o[0]; Q8[:, 2] -= o[2]; rep('f8', Q8)
N = load('1PFX'); P = X(N); g9 = sel(N, 'L', 1, 45); Q9 = upright(P, g9); a9, r9 = hdir(Q9, g9, sel(N, 'C')); Q9 = Q9 @ roty(a9 - aX).T   # същата посока Gla→протеаза като при Xa
Q9[:, 0] += gX[0] - Q9[g9].mean(0)[0]; Q9[:, 2] += gX[2] - Q9[g9].mean(0)[2]
from scipy.spatial import cKDTree
t8 = cKDTree(Q8); out = np.array([gX[0], 0, gX[2]]); out /= np.linalg.norm(out)
for k in range(60):
    n = sum(1 for d in t8.query(Q9, k=1)[0] if d < 3.0)
    if n < 25: break
    Q9 += out * 1.0
print('  IXa сблъсъци', n, 'избутване Å', k, 'IXa Gla', Q9[g9].mean(0).round(1)); rep('f9', Q9)
save(F, Q8, 'ten8'); save(N, Q9, 'ten9')
