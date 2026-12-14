// общи помощници за сцените (вмъква се в началото на всяка сцена от render.js)
const { T, S1, MK } = R;
const lin = h => (typeof LIN === "function" ? LIN(T, h) : new T.Color(h).convertSRGBToLinear());
const ntex = (() => { const w = S1.wet(T, 0xffffff, { rep: 1 }), t = w.bumpMap; w.dispose(); return t; })();
// белтък в тон на функцията си (като в ghk-3d): по-светла „глина“ с нюанс + фин релеф + контактна сянка при липидите
function prot(url, hex, o) {
  o = Object.assign({}, o || {}); const on = o.onReady;
  const g = S1.protein(T, url, Object.assign(o, { onReady: gg => { rich(gg); if (on) on(gg); } }));
  const U = g.userData, m = U.schema.children[0].material, c = lin(hex), k = 1.5 / Math.max(0.35, c.r, c.g, c.b);
  c.multiplyScalar(k).lerp(new T.Color(1, 1, 1), 0.22); m.color.copy(c); m.emissive = lin(hex); m.emissiveIntensity = 0.06; U.tint = c;
  m.bumpMap = ntex; m.bumpScale = 0.06; m.roughnessMap = ntex; m.roughness = 1; m.clearcoat = 0.18; m.clearcoatRoughness = 0.45; m.envMapIntensity = 0.55;
  return g;
}
function rich(g) {
  const U = g.userData; (U.parts || []).forEach(me => { const ge = me.geometry, P = ge.attributes.position, Cc = ge.attributes.color; if (!Cc || ge.userData.rich) return; ge.userData.rich = 1;
    const uv = new Float32Array(P.count * 2), oy = g.position.y;
    for (let i = 0; i < P.count; i++) { const x = P.getX(i), y = P.getY(i), z = P.getZ(i), ya = Math.abs(y + oy);
      const n = 0.5 + 0.5 * (0.6 * Math.sin(x * 2.3 + y * 1.1) * Math.cos(z * 2.1 - y * 1.7) + 0.4 * Math.sin(x * 5.1 - z * 4.3 + y * 3.7));
      const cs = 1 - 0.4 * Math.exp(-Math.pow((ya - 2.5) / 0.75, 2)), k = (0.84 + 0.28 * n) * cs; Cc.setXYZ(i, Cc.getX(i) * k, Cc.getY(i) * k, Cc.getZ(i) * k);
      uv[i * 2] = x * 0.42 + z * 0.23; uv[i * 2 + 1] = y * 0.42 + z * 0.17; }
    Cc.needsUpdate = true; ge.setAttribute("uv", new T.BufferAttribute(uv, 2)); });
}
// центрира белтъка по x/z и (по избор) по y спрямо трансмембранната част
function seat(g, x, y, z) { g.position.set(x, y || 0, z || 0); R.add(g); return g; }
function ionsAt(kind, pts, o) { const im = S1.ions(T, kind, pts.length, Object.assign({ scale: 1.55 }, o || {})); im.put(pts.map(p => ({ x: p[0], y: p[1], z: p[2] || 0, s: p[3] || 1 }))); R.add(im); return im; }
function mol(kind, x, y, z, s, rx, ry) { let g;
  if (kind === "co2") { g = new T.Group(); [[0, 0.17, 0x495057], [-0.25, 0.155, 0xe03131], [0.25, 0.155, 0xe03131]].forEach(a => { const me = new T.Mesh(new T.SphereGeometry(a[1], 18, 12), MK.mat(T, a[2], { roughness: 0.3, clearcoat: 0.6 })); me.position.x = a[0]; g.add(me); }); }
  else { g = MK.mol(T, kind); if (kind === "glc") g.children.forEach(me => { if (me.material && me.material.color.getHex() > 0xe0e0e0) me.material = MK.mat(T, 0x868e96, { roughness: 0.35, clearcoat: 0.5 }); }); } g.position.set(x, y, z || 0); g.scale.setScalar(s || 1); g.rotation.set(rx || 0, ry || 0, 0); R.add(g); return g; }
function arrow(hex, a, b, w) { const ar = S1.arrow(T, hex, { w: w || 0.2, head: 1.1, hw: (w || 0.2) * 3 }); ar.set(new T.Vector3(a[0], a[1], a[2] || 0), new T.Vector3(b[0], b[1], b[2] || 0)); R.add(ar); return ar; }
// мембрана на парчета между белтъците (за разрези): xs = [[x0,x1],…], задният ръб при z0−d/2
function memSegs(xs, o) { o = o || {}; return xs.map(([a, b]) => { const m = S1.membrane(T, { w: b - a, d: o.d || 4.4, z0: o.z0 || 0, sp: 0.86 }); m.position.x = (a + b) / 2; if (o.y) m.position.y = o.y; R.add(m); return m; }); }
// разрез през оста на белтъка: всичко с z > z0 се маха
function cutProt(g, z0) { const cut = [new T.Plane(new T.Vector3(0, 0, -1), z0 || 0)]; R.ren.localClippingEnabled = true;
  const ap = () => { (g.userData.parts || []).concat(g.userData.schema ? g.userData.schema.children : []).forEach(m => { if (m.material.userData && m.material.userData.cut) return; m.material = m.material.clone(); m.material.userData = { cut: 1 }; m.material.clippingPlanes = cut; m.material.side = T.DoubleSide; m.material.needsUpdate = true; }); };
  ap(); const U = g.userData, t0 = performance.now(); const iv = setInterval(() => { if (U.ready || performance.now() - t0 > 60000) { ap(); clearInterval(iv); } }, 200); return g; }
