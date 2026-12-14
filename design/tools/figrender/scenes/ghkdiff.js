// size 1600x700
// Дифузионен потенциал: K⁺ изтича през K2P по концентрационния си градиент; белтъчните аниони A⁻ остават вътре
const PZ = 1.9; R.add(S1.membrane(T, { w: 46, d: 4.4, sp: 0.86 }));
const ch = seat(prot(["m/mol/k2p_a.txt", "m/mol/k2p_b.txt"], 0x7950f2, { pore: { ion: "k", r: 0.62, y0: -2.3, y1: 2.3 }, open: 1, onReady: g => { const lu = g.userData.lumen; if (lu) { lu.material.depthTest = false; lu.renderOrder = 16; lu.scale.x = lu.scale.z = 0.7; } } }), 0, 0, PZ);
const rnd = (() => { let s = 7; return () => (s = (s * 16807) % 2147483647) / 2147483647; })();
const inK = [], AN = [[-16, -7.4, 0.6, 1.4], [-9.5, -9.6, -0.8, 1.25], [7.5, -8.8, 1.2, 1.35], [15.5, -6.8, -0.6, 1.2], [-3.5, -11.2, 0.4, 1.1], [12, -11.6, 0.2, 1.15]];
while (inK.length < 22) { const x = -21 + rnd() * 42, y = -4.4 - rnd() * 8, z = -1.5 + rnd() * 4; if (Math.abs(x) < 4.4 && y > -7.5) continue; if (AN.some(a => Math.hypot(x - a[0], y - a[1]) < a[3] + 0.9)) continue; if (inK.some(p => Math.hypot(x - p[0], y - p[1], z - p[2]) < 1.6)) continue; inK.push([x, y, z]); }
ionsAt("k", inK.concat([[-14, 6.2, 0.6], [11.5, 7.8, -0.4], [0.6, 5.0, PZ + 2.2]]));
{ const ge = new T.SphereGeometry(1, 28, 20), p = ge.attributes.position; for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i), k = 1 + 0.16 * Math.sin(x * 3.1 + y * 1.7) * Math.cos(z * 2.9 - x * 1.3) + 0.1 * Math.sin(y * 5.3 + z * 4.1) + 0.07 * Math.cos(x * 7.7 - y * 6.1 + z * 3.3); p.setXYZ(i, x * k, y * k, z * k); } ge.computeVertexNormals();
  const im = new T.InstancedMesh(ge, S1.wet(T, 0x9a92a6, { rep: 1.6, roughness: 0.8, bumpScale: 0.05, clearcoat: 0.14, envMapIntensity: 0.4 }), AN.length), m = new T.Matrix4();
  AN.forEach((a, i) => { m.makeScale(a[3], a[3], a[3]); m.setPosition(a[0], a[1], a[2]); im.setMatrixAt(i, m); }); R.add(im); }
arrow(0x7950f2, [5.4, -5.5, PZ + 1], [5.4, 6.2, PZ + 1], 0.24);
R.look([0, -2.4, 0], 47, 0, 1.3);
return { anchors: { ch: [0, 4.6, PZ], an: [AN[0][0], AN[0][1], AN[0][2]], kin: [-19, -5, 0], out: [-22, 5, 0], memL: [-23, 2.4, 2.2], memLb: [-23, -2.4, 2.2], memR: [23, 2.4, 2.2], arrow: [5.4, 0, PZ + 1] } };
