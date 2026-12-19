// size 1600x760
// Gap junction: конексоните на двете клетки се съединяват в общ канал; процепът между мембраните е 2–4 nm
const Y = 4.1, PZ = 2.6, XS = [-13, 0, 13];
const m1 = S1.membrane(T, { w: 46, d: 4.4, sp: 0.86 }); m1.position.y = Y; R.add(m1);
const m2 = S1.membrane(T, { w: 46, d: 4.4, sp: 0.86 }); m2.position.y = -Y; R.add(m2);
const ring = (x, y, flip, hex) => { const grp = new T.Group(); grp.position.set(x, y, PZ); if (flip) grp.rotation.x = Math.PI; R.add(grp);
  for (let k = 0; k < 6; k++) { const piv = new T.Group(); piv.rotation.y = k * Math.PI / 3 + (flip ? Math.PI / 6 : 0); grp.add(piv); const p = prot("m/mol/cx26.txt", hex, {}); p.position.set(-1.75, 0, 0); piv.add(p); } return grp; };
XS.forEach(x => { ring(x, Y, false, 0x4c6ef5); ring(x, -Y, true, 0x1c7ed6); });
// малки молекули и йони минават през средния канал
{ const im = S1.ions(T, "k", 3, { scale: 1.3 }); im.put([{ x: 0, y: 2.6, z: PZ }, { x: 0, y: -1.2, z: PZ }, { x: 0, y: -4.8, z: PZ }]); im.material.depthTest = false; im.renderOrder = 18; R.add(im); }
arrow(0x7950f2, [3.9, 7.5, PZ + 3.2], [3.9, -7.5, PZ + 3.2], 0.22);
R.look([0, 0, 0], 41, 0.12, 1.32);
return { anchors: { c1: [-22, 8.6, 0], c2: [-22, -8.6, 0], cx: [XS[2], Y + 2.6, PZ + 2], gapL: [21, 1.85, 0], gapR: [21, -1.85, 0], ch: [0, 0, PZ + 3] } };
