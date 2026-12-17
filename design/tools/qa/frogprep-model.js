global.window = {}; require(require("path").join(__dirname, "../../../site/js/sections/frogprep.js"));
const M = window.__M.frogprep, f = (x, d = 1) => (+x).toFixed(d);
const run = (o, T = 2, slowMin = 0, s0) => { const p = Object.assign(M.params0(), o); let s = s0 || M.init(p); if (slowMin) { for (let k = 0; k < slowMin * 2; k++) { M.step(s, p, 0.3); M.slow(s, p, 0.5); } } for (let k = 0; k < T / 0.01; k++) M.step(s, p, 0.01); const d = M.derived(s, p); return { s, d, p }; };
console.log("REF", f(M.REF.Vm), f(M.REF.h, 3), f(M.REF.ENa), f(M.REF.EK));
for (const Ko of [0.5, 1, 2.5, 5, 8, 10, 12, 15, 20, 30, 40]) { const { s, d } = run({ Ko }); console.log("Ko", Ko, "Vm", f(d.Vm), "h%", f(d.h_pct, 0), "avail", f(d.avail, 2), "thrF", f(d.thrF, 2), "pk%", f(d.pk_pct, 0), "Fc%", f(d.Fc_pct, 0), "mode", d.mode, "block", s.block); }
// контрактура във времето при K 40
{ const p = Object.assign(M.params0(), { Ko: 40 }); const s = M.init(p); let out = []; for (let k = 0; k < 120; k++) { M.step(s, p, 0.1); if (k % 10 === 0) out.push(f(s.Fc, 2)); } console.log("K40 Fc(t) all 1s:", out.join(" ")); }
for (const Na of [100, 60, 30, 20, 10]) { const { s, d } = run({ Na }); console.log("Na%", Na, "Vm", f(d.Vm), "ENa", f(d.ENa), "cv", f(d.cv), "pk%", f(d.pk_pct, 0), "block", s.block); }
for (const osm of [50, 70, 100, 150, 200, 250, 300]) { const { s, d } = run({ osm }); console.log("osm", osm, "vol%", f(d.vol_pct, 0), "Vm", f(d.Vm), "pk%", f(d.pk_pct, 0), "block", s.block); }
for (const [nm, o] of [["ctrl 2Hz", { f: 2 }], ["ouab 2Hz", { f: 2, drug: 8 }], ["ctrl 10Hz", { f: 10 }], ["ouab 10Hz", { f: 10, drug: 8 }], ["ouab rest", { f: 0.5, drug: 8 }], ["cold2 1Hz", { f: 1, T: 2 }], ["K0 1Hz", { f: 1, Ko: 0 }]])
  for (const m of [0, 10, 30, 60, 120]) { const { s, d } = run(o, 2, m); console.log(nm, "t", m, "Nai", f(s.Nai), "Ki", f(d.Ki_c, 0), "Vm", f(d.Vm), "pump%", f(d.pump_pct, 0), "pk%", f(d.pk_pct, 0), "block", s.block); }
for (const [nm, o] of [["two ringer", { two: 1 }], ["two weak", { two: 1, V: 0.4 }], ["two curare direct", { two: 1, drug: 2, site: 2, V: 4 }], ["two lowca", { two: 1, drug: 5 }]]) { const { s, d } = run(o); console.log(nm, "pk%", f(d.pk_pct, 0), "pk2%", f(d.pk2_pct, 0), "sec", f(s.sec, 2), "b", s.block, "b2", s.block2, "lat2", f(d.lat2_ms)); }
const a = run({}), b = run({ f: 20 }), c = run({ f: 60 }); console.log("old behaviour: 1Hz pk", f(a.d.pk_pct, 0), "mode", a.d.mode, "lat", f(a.d.lat_ms), "| 20Hz", f(b.d.pk_pct, 0), b.d.mode, "| 60Hz", f(c.d.pk_pct, 0), c.d.mode);
