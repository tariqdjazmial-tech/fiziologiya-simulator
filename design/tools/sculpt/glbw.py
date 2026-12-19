"""Минимален GLB: позиции float32, нормали int8 (KHR_mesh_quantization), цвят uint8 по върхове, индекси uint16."""
import json, struct
import numpy as np
def write_glb(path, P, Nn, C, Fi, name="mesh"):
    assert len(P) < 65536
    pos = P.astype("<f4").tobytes(); nor = np.concatenate([np.clip(np.round(Nn * 127), -127, 127), np.zeros((len(Nn), 1))], 1).astype("i1").tobytes()
    colb = C.astype("u1").tobytes(); ind = Fi.astype("<u2").tobytes(); n_ind = Fi.size * 2; ind += b"\0" * (-len(ind) % 4)
    bins = [pos, nor, colb, ind]; offs = np.cumsum([0] + [len(b) for b in bins])
    gl = {"asset": {"version": "2.0", "generator": "PhysioNova sculpt"}, "extensionsUsed": ["KHR_mesh_quantization"], "extensionsRequired": ["KHR_mesh_quantization"],
          "scene": 0, "scenes": [{"nodes": [0]}], "nodes": [{"mesh": 0, "name": name}], "materials": [{"name": name, "pbrMetallicRoughness": {"metallicFactor": 0, "roughnessFactor": 0.5}}],
          "meshes": [{"name": name, "primitives": [{"attributes": {"POSITION": 0, "NORMAL": 1, "COLOR_0": 2}, "indices": 3, "material": 0}]}],
          "buffers": [{"byteLength": int(offs[-1])}],
          "bufferViews": [{"buffer": 0, "byteOffset": int(offs[0]), "byteLength": len(pos), "byteStride": 12, "target": 34962}, {"buffer": 0, "byteOffset": int(offs[1]), "byteLength": len(nor), "byteStride": 4, "target": 34962},
                          {"buffer": 0, "byteOffset": int(offs[2]), "byteLength": len(colb), "byteStride": 4, "target": 34962}, {"buffer": 0, "byteOffset": int(offs[3]), "byteLength": n_ind, "target": 34963}],
          "accessors": [{"bufferView": 0, "componentType": 5126, "count": len(P), "type": "VEC3", "min": P.min(0).astype(float).tolist(), "max": P.max(0).astype(float).tolist()},
                        {"bufferView": 1, "componentType": 5120, "normalized": True, "count": len(P), "type": "VEC3"},
                        {"bufferView": 2, "componentType": 5121, "normalized": True, "count": len(P), "type": "VEC4"},
                        {"bufferView": 3, "componentType": 5123, "count": int(Fi.size), "type": "SCALAR"}]}
    js = json.dumps(gl, separators=(",", ":")).encode(); js += b" " * (-len(js) % 4); body = b"".join(bins)
    open(path, "wb").write(struct.pack("<III", 0x46546C67, 2, 28 + len(js) + len(body)) + struct.pack("<II", len(js), 0x4E4F534A) + js + struct.pack("<II", len(body), 0x004E4942) + body)

def write_glb_multi(path, parts):
    """Няколко именувани части в един GLB: parts = [(име, P, N, C, F), …]; всяка част < 65536 върха."""
    bins, views, accs, meshes, nodes = [], [], [], [], []
    off = 0
    def add(b, stride=None, target=None):
        nonlocal off
        b += b"\0" * (-len(b) % 4)
        v = {"buffer": 0, "byteOffset": off, "byteLength": len(b)}
        if stride: v["byteStride"] = stride
        if target: v["target"] = target
        views.append(v); bins.append(b); off += len(b); return len(views) - 1
    for name, P, Nn, C, Fi in parts:
        assert len(P) < 65536, name
        pos = P.astype("<f4").tobytes()
        nor = np.concatenate([np.clip(np.round(Nn * 127), -127, 127), np.zeros((len(Nn), 1))], 1).astype("i1").tobytes()
        colb = C.astype("u1").tobytes(); ind = Fi.astype("<u2").tobytes()
        a0 = len(accs)
        accs += [{"bufferView": add(pos, 12, 34962), "componentType": 5126, "count": len(P), "type": "VEC3", "min": P.min(0).astype(float).tolist(), "max": P.max(0).astype(float).tolist()},
                 {"bufferView": add(nor, 4, 34962), "componentType": 5120, "normalized": True, "count": len(P), "type": "VEC3"},
                 {"bufferView": add(colb, 4, 34962), "componentType": 5121, "normalized": True, "count": len(P), "type": "VEC4"},
                 {"bufferView": add(ind, None, 34963), "componentType": 5123, "count": int(Fi.size), "type": "SCALAR"}]
        meshes.append({"name": name, "primitives": [{"attributes": {"POSITION": a0, "NORMAL": a0 + 1, "COLOR_0": a0 + 2}, "indices": a0 + 3, "material": 0}]})
        nodes.append({"mesh": len(meshes) - 1, "name": name})
    gl = {"asset": {"version": "2.0", "generator": "PhysioNova sculpt"}, "extensionsUsed": ["KHR_mesh_quantization"], "extensionsRequired": ["KHR_mesh_quantization"],
          "scene": 0, "scenes": [{"nodes": list(range(len(nodes)))}], "nodes": nodes, "materials": [{"name": "tissue", "pbrMetallicRoughness": {"metallicFactor": 0, "roughnessFactor": 0.5}}],
          "meshes": meshes, "buffers": [{"byteLength": off}], "bufferViews": views, "accessors": accs}
    js = json.dumps(gl, separators=(",", ":")).encode(); js += b" " * (-len(js) % 4); body = b"".join(bins)
    open(path, "wb").write(struct.pack("<III", 0x46546C67, 2, 28 + len(js) + len(body)) + struct.pack("<II", len(js), 0x4E4F534A) + js + struct.pack("<II", len(body), 0x004E4942) + body)
