"""Клетка на Пуркиние (тема motor, етап 7) от „Purkinje Cel V01“ — forestman, Sketchfab, CC BY 4.0.
Употреба:  python3 -I motor_purk.py <вход.glb> <изход.glb>
Рамка: сомата в началото, дендритното ветрило в равнината XY (оста z = посоката на паралелните влакна),
дендритите нагоре (+y), аксонът надолу. Единица = 10 µm (сомата ≈ 25 µm в диаметър).
"""
import sys, os, json
import numpy as np, trimesh, fast_simplification
from scipy import ndimage
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from glbw import write_glb_multi

src, out = sys.argv[1], sys.argv[2]
sc = trimesh.load(src)
m = trimesh.util.concatenate(list(sc.dump())) if isinstance(sc, trimesh.Scene) else sc
m = trimesh.Trimesh(m.vertices, m.faces, process=True)
m.update_faces(m.nondegenerate_faces()); m.remove_unreferenced_vertices()
P = m.vertices.copy()

# сома = най-дебелото място: най-голямото вписано кълбо в запълнения обем
pitch = float((P.max(0) - P.min(0)).max() / 260)
vg = m.voxelized(pitch).fill()
mat = vg.matrix; edt = ndimage.distance_transform_edt(mat)
i = np.unravel_index(np.argmax(edt), edt.shape)
soma = vg.indices_to_points(np.array([i]))[0]; r_soma = float(edt[i] * pitch)
print("сома", soma.round(3), "r", round(r_soma, 3))

# равнина на дендритите: най-малката главна ос на върховете над сомата
d = P - soma; up0 = d.mean(0); up0 /= np.linalg.norm(up0)
den = d[(d @ up0) > r_soma * 1.5]
w, V = np.linalg.eigh(np.cov(den.T)); nz = V[:, 0]
y = up0 - nz * (up0 @ nz); y /= np.linalg.norm(y); x = np.cross(y, nz)
R = np.stack([x, y, nz])
s = 1.25 / r_soma                                     # r = 12,5 µm → 1,25 единици (по 10 µm)
Q = (d @ R.T) * s
print("обхват (×10 µm)", Q.min(0).round(1), Q.max(0).round(1))

# опростяване; тънките клонки остават свързани при умерено намаляване
F = m.faces
tgt = 30000
if len(F) > tgt:
    Q, F = fast_simplification.simplify(Q.astype(np.float32), F.astype(np.int32), target_reduction=1 - tgt / len(F), agg=5)
t = trimesh.Trimesh(Q, F, process=True)
cs = t.split(only_watertight=False)
t = trimesh.util.concatenate([c for c in cs if len(c.faces) >= 12])
trimesh.smoothing.filter_taubin(t, iterations=2)
N = t.vertex_normals
# цвят: бледа тъкан; сомата и стволът малко по-плътни
r = np.linalg.norm(t.vertices, axis=1)
base = np.array([0xd6, 0xc4, 0xc9], float); core = np.array([0xc4, 0xa9, 0xb0], float)
k = np.clip(1.0 - (r - 1.2) / 2.5, 0, 1)[:, None]
C = np.c_[base * (1 - k) + core * k, np.full(len(r), 255)].astype(np.uint8)
write_glb_multi(out, [("purk", t.vertices.astype(np.float32), N, C, t.faces.astype(np.uint32))])
print("purk", len(t.vertices), "върха", len(t.faces), "триъгълника →", out, os.path.getsize(out) // 1024, "KB")
json.dump({"bbox": [t.vertices.min(0).round(2).tolist(), t.vertices.max(0).round(2).tolist()]}, open(out + ".json", "w"))
