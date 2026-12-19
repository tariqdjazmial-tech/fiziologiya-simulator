// size 1600x700
// Вратите на волтажно-зависимия Na⁺ канал: покой (m затворена) · активиран (Na⁺ навлиза) · инактивиран (h запушва отвътре)
// Каналът е 4 домейна (I–IV) около пората, както в 3D сцената: цепнатината между два домейна гледа към нас и показва просвета.
const X = [-15, 0, 15], PZ = 2.5; R.add(S1.membrane(T, { w: 48, d: 4.4, sp: 0.86 }));
const fb = { r: 2.5, h: 7.6, n: 4, rad: 0.5, off: 0.86, a0: Math.PI / 4, seg: [40, 28], lump: 0.15 };
const ch = X.map((x, i) => { const g = seat(prot(null, 0xf76707, { pore: { ion: "na", r: 0.75, y0: -2.9, y1: 3.0 }, open: i === 0 ? 0 : 1, fallback: fb }), x, 0, PZ); g.userData.mouth.visible = false; const U = g.userData; [U.lumen, U.gate, U.plug].forEach((o, k) => { if (!o) return; o.material.depthTest = false; o.renderOrder = 16 + k; }); U.lumen.scale.x = U.lumen.scale.z = 0.8; U.lumen.material.opacity = i ? 0.42 : 0.12; return g; });
const NA = []; const R0 = (() => { let s = 5; return () => (s = (s * 16807) % 2147483647) / 2147483647; })();
while (NA.length < 13) { const x = -22 + R0() * 44, y = 5.0 + R0() * 3.0, z = -1.5 + R0() * 4; if (X.some(c => Math.abs(x - c) < 3.6) && y < 6.6) continue; if (NA.some(p => Math.hypot(x - p[0], y - p[1], z - p[2]) < 1.6)) continue; NA.push([x, y, z]); }
ionsAt("na", NA.concat([[-21, -6.8, 1], [21.5, -7.4, 0.4], [6.6, -7.8, 0.8], [0.3, -5.0, PZ + 1.0]]), { scale: 1.6 });
{ const im = S1.ions(T, "na", 3, { scale: 1.3 }); im.put([{ x: 0, y: 1.6, z: PZ }, { x: 0, y: -1.0, z: PZ }, { x: X[2], y: 0.6, z: PZ }]); im.material.depthTest = false; im.renderOrder = 19; R.add(im); }
arrow(0xf76707, [4.3, 6.0, PZ + 2], [4.3, -6.2, PZ + 2], 0.2);
// h-врата (инактивационна частица на линкера III–IV) запушва вътрешния отвор на третия канал
{ const x = X[2], ball = new T.Mesh(new T.SphereGeometry(0.95, 28, 20), S1.wet(T, 0x343a40, { rep: 1.4, roughness: 0.6, clearcoat: 0.3 })); ball.position.set(x, -4.1, PZ + 0.6); R.add(ball);
  const crv = new T.CatmullRomCurve3([new T.Vector3(x + 2.6, -3.4, PZ + 1.4), new T.Vector3(x + 2.9, -5.6, PZ + 1.6), new T.Vector3(x + 1.4, -5.6, PZ + 1.2), ball.position.clone()]);
  R.add(new T.Mesh(new T.TubeGeometry(crv, 40, 0.2, 10, false), S1.wet(T, 0x495057, { rep: 1.4, roughness: 0.6 }))); }
R.look([0, -0.6, 0], 40, 0, 1.33);
return { anchors: { c0: [X[0], -7.6, 0], c1: [X[1], -7.6, 0], c2: [X[2], -7.6, 0], m0: [X[0], -2.1, PZ + 1], h2: [X[2], -4.1, PZ + 0.6], out: [-22, 8, 0], inn: [-22, -6, 0] } };
