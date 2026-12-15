/* ===== hemo: хемодинамика — поток, налягане, съпротивление; криви на Guyton (надградена тема) =====
   Спецификация: design/topics/hemo/spec.json. Източник: Guyton & Hall гл. 14–15, 20.
   Скрити параметри без плъзгач (Rven, Ppl) се държат в HID; бутоните ev ги променят. Моделът няма барорефлекс: MAP е отчет. */
(function () {
  "use strict";
  const ID = "hemo";
// Хемодинамика — поток, налягане, съпротивление; криви на Guyton. Референтен модел (spec: design/topics/hemo/spec.json).
// Време: СЕКУНДИ; потоци L/min; налягания mmHg; обеми L. Вътрешни подстъпки ≤ 0,02 s.
// Ом: Q = ΔP/R. Поазьой: R ∝ 8ηL/(πr⁴) → артериоли Rarl = (100/ra)⁴. Вискозитет η(Hct) = 1,5 + 1,5·(Hct/42)^3,4 (×вода; учебно по G&H фиг. 14-14: 1,5 плазма, ≈3 норма, ≈10 при Hct 70).
// ОПС = TPR0·(η/η0)·(0,05 артерии + 0,62·Rarl артериоли + 0,23 капиляри + 0,10 вени) (учебно разпределение, ≈2/3 в артериолите).
// Guyton (G&H гл. 20): VR = (Psf − Pra)/RVR, плато при Pra < −2; Psf = (Vb − V0(sym))·7 (1 L напрегнат обем = 7 mmHg; V0 4 L);
// симпатикус: Psf 4 / 7 / 17 mmHg при 5 L (0 / 100 / 200 %); RVR = 1,4·(η/η0)·(2/3·Rven + 1/3·артериоли).
// Франк–Старлинг: CO = COmax·x^3,5/(x^3,5 + x50^3,5), x = Pra − Ppl; COmax = 13·contr·kH(sym) (25 L/min при макс. симпатикус).
// Състояние: Pra (C 0,1 L/mmHg — само скорост на прехода), MAP (Ca = C/25: вените 24× по-разтегливи). Чист JS, без DOM.
(window.__M=window.__M||{})["hemo"]=(function(){
const ETA=h=>1.5+1.5*Math.pow(Math.max(0,h)/42,3.4),ETA0=ETA(42);
const M={
params0:()=>({ra:100,Hct:42,Vb:5.0,contr:100,sym:100,Rven:100,Ppl:-4,
 TPR0:18.6,RVR0:1.4,V0:4.0,Cs:1/7,COm0:13,nH:3.5,x50:4*Math.pow(1.6,1/3.5),Pplat:-2,
 fArt:0.05,fArl:0.62,fCap:0.23,fVen:0.10,Aao:2.5,Aarl:40,Acap:2500,rho:1.05,
 Cra:0.1,Ca:1/7/25,VuA:0.65-93/7/25,Vcen:1.15}),
V0s(p){const s=p.sym/100;return s>=1?p.V0-(10*p.Cs)*(s-1):p.V0+(3*p.Cs)*(1-s)},  // 17 / 4 mmHg при 5 L
kH(p){const s=p.sym/100;return s>=1?1+(25/13-1)*(s-1):1-0.25*(1-s)},
Psf(p){return Math.max(0,(p.Vb-M.V0s(p))/p.Cs)},
eta(p){return ETA(p.Hct)},
Rarl(p){return Math.pow(100/p.ra,4)},
RVR(p){const e=ETA(p.Hct)/ETA0,Ra=(p.fArt+p.fArl*M.Rarl(p))/(p.fArt+p.fArl);
 return p.RVR0*e*(2/3*p.Rven/100+1/3*Ra)},
TPRm(p){const e=ETA(p.Hct)/ETA0;return p.TPR0*e*(p.fArt+p.fArl*M.Rarl(p)+p.fCap+p.fVen)},   // mmHg·min/L
COmax(p){return p.COm0*p.contr/100*M.kH(p)},
vr(P,p){return Math.max(0,(M.Psf(p)-Math.max(P,p.Pplat))/M.RVR(p))},
co(P,p){const x=P-p.Ppl;if(x<=0)return 0;const xn=Math.pow(x,p.nH);return M.COmax(p)*xn/(xn+Math.pow(p.x50,p.nH))},
derived(s,p){
 const CO=M.co(s.Pra,p),VR=M.vr(s.Pra,p),eta=ETA(p.Hct),Rarl=M.Rarl(p),TPRm=M.TPRm(p);
 const fs=p.fArt+p.fArl*Rarl+p.fCap+p.fVen,dP=s.MAP-s.Pra;
 const Parl=s.MAP-dP*p.fArt/fs,PcA=s.MAP-dP*(p.fArt+p.fArl*Rarl)/fs,PcV=PcA-dP*p.fCap/fs;
 const qs=CO*1000/60,D=2*Math.sqrt(p.Aao/Math.PI),vAo=qs/p.Aao,Re=p.rho*vAo*D/(eta*0.01);
 const Vven=Math.max(0,p.Vb-p.Vcen-(p.VuA+p.Ca*s.MAP));
 return {CO,VR,Psf:M.Psf(p),RVR:M.RVR(p),TPR:TPRm*0.06,eta,Rarl,Farl:1/Rarl,
  vAo,vArl:qs/(p.Aarl*Math.pow(p.ra/100,2))*10,vCap:qs/p.Acap*10,Re,turb:Math.min(1,Math.max(0,(Re-2000)/2000)),
  Parl,PcA,PcV,Vven,fVen:100*Vven/p.Vb,COmax:M.COmax(p)}},
init(p){return {Pra:0,MAP:93}},
step(s,p,dt){const n=Math.max(1,Math.ceil(dt/0.02)),h=dt/n,TPRm=M.TPRm(p);let Pra=s.Pra,MAP=s.MAP;
 for(let i=0;i<n;i++){const CO=M.co(Pra,p),VR=M.vr(Pra,p);
  Pra=Math.min(30,Math.max(-10,Pra+h*(VR-CO)/(60*p.Cra)));
  MAP=Math.min(300,Math.max(0,MAP+h*(CO-(MAP-Pra)/TPRm)/(60*p.Ca)))}
 return {Pra,MAP}}};
return M})();

  const M = window.__M[ID];
  if (typeof zRegister !== "function") return;                           // в Node спираме тук
  const T_ = x => (window.T ? window.T(x) : x), EN = (window.__EN = window.__EN || {}), L = (bg, en) => { if (en) EN[bg] = en; return bg; };
  const f = (v, d) => (Number.isFinite(v) ? (typeof fmt === "function" ? fmt(v, d) : v.toFixed(d)) : "—").replace("-", "−");
  const cl = (x, a, b) => Math.max(a, Math.min(b, x));
  const C = { vr: "#4dabf7", co: "#e03131", eq: "#ffffff", p: "#e8590c", v: "#1c7ed6", c: "#9c36b5", g: "#868e96" };

  const HID0 = () => ({ Rven: 100, Ppl: -4 });
  let HID = HID0();
  const S = (window.__S = window.__S || {})[ID] = { p: M.params0(), s: null, t: 0, h: [], ha: 0 };
  const KEYS = ["ra", "Hct", "Vb", "contr", "sym"];
  const full = p => { const o = M.params0(); KEYS.forEach(k => { if (p[k] != null) o[k] = p[k]; }); o.Rven = HID.Rven; o.Ppl = HID.Ppl; return o; };
  const reset = p => { HID = HID0(); S.p = full(p); S.s = M.init(S.p); S.t = 0; S.h = []; S.ha = 0; return S.s; };
  const EV = {
    breath: { l: L("Дълбоко вдишване (Ppl −8)", "Deep inspiration (Ppl −8)"), f: () => { HID.Ppl = HID.Ppl > -6 ? -8 : -4; S.p.Ppl = HID.Ppl; } },
    venoc: { l: L("Венозно съпротивление ×2", "Venous resistance ×2"), f: () => { HID.Rven = HID.Rven > 150 ? 100 : 200; S.p.Rven = HID.Rven; } }
  };
  const PRE = {
    norm: { n: L("Норма", "Normal"), set: {}, info: L("Pra 0, CO 5, MAP 93; Psf 7, RVR 1,4; ОПС 1,12 PRU; Re ≈2080.", "Pra 0, CO 5, MAP 93; Psf 7, RVR 1.4; TPR 1.12 PRU; Re ≈2080.") },
    hem: { n: L("Кръвозагуба", "Haemorrhage"), set: { Vb: 4.0, sym: 150, ra: 95 }, info: L("−1 L с рефлекс: Psf 5, Pra −0,9, CO 3,9, MAP 82 (без рефлекс CO 1,2).", "−1 L with reflex: Psf 5, Pra −0.9, CO 3.9, MAP 82 (no reflex CO 1.2).") },
    trans: { n: L("Трансфузия (хиперволемия)", "Transfusion (hypervolaemia)"), set: { Vb: 6.0, sym: 70, ra: 110 }, info: L("+1 L, симпатикус 70 %: Psf 13,1, Pra +2,1, CO 8,7, MAP 133; шум.", "+1 L, sympathetic 70 %: Psf 13.1, Pra +2.1, CO 8.7, MAP 133; murmur.") },
    ex: { n: L("Физическо усилие", "Exercise"), set: { sym: 200, ra: 140 }, info: L("Psf 17, плато 25, ОПС 0,60 PRU: CO 14,7 (≈3×), MAP 150.", "Psf 17, plateau 25, TPR 0.60 PRU: CO 14.7 (≈3×), MAP 150.") },
    hf: { n: L("Сърдечна недостатъчност", "Heart failure"), set: { contr: 35, Vb: 5.5, sym: 120 }, info: L("Плато 5,4; +0,5 L: Psf 12,5, Pra +5,5, CO 5,0 — застой.", "Plateau 5.4; +0.5 L: Psf 12.5, Pra +5.5, CO 5.0 — congestion.") }
  };
  const SL = [
    { k: "ra", label: L("Радиус на артериолите", "Arteriolar radius"), min: 50, max: 150, step: 1, value: 100, unit: "%", hint: L("R ∝ 1/r⁴", "R ∝ 1/r⁴") },
    { k: "Hct", label: L("Хематокрит", "Haematocrit"), min: 20, max: 65, step: 1, value: 42, unit: "%", hint: L("↑ вискозитет", "↑ viscosity") },
    { k: "Vb", label: L("Обем на кръвта", "Blood volume"), min: 3.5, max: 7, step: 0.1, value: 5, unit: "L", hint: L("4 L ненапрегнат", "4 L unstressed") },
    { k: "contr", label: L("Контрактилитет", "Contractility"), min: 20, max: 200, step: 5, value: 100, unit: "%", hint: L("плато на кривата на CO", "plateau of the CO curve") },
    { k: "sym", label: L("Симпатикусов тонус", "Sympathetic tone"), min: 0, max: 200, step: 5, value: 100, unit: "%", hint: L("Psf 4 / 7 / 17 mmHg", "Psf 4 / 7 / 17 mmHg") }
  ];
  const TX = {
    gy: L("Криви на Guyton: L/min срещу Pra, mmHg", "Guyton curves: L/min vs Pra, mmHg"), vr: L("венозно връщане", "venous return"), co: L("сърдечен дебит", "cardiac output"),
    norm: L("норма", "normal"), eq: L("равновесие", "equilibrium"), pl: L("плато", "plateau"),
    prof: L("Налягане по сегментите, mmHg", "Pressure by segment, mmHg"),
    s1: L("Аорта", "Aorta"), s2: L("Артерии", "Arteries"), s3: L("Артериоли", "Arterioles"), s4: L("Капиляри", "Capillaries"), s5: L("Венули", "Venules"), s6: L("Вени", "Veins"), s7: L("ДП", "RA"),
    re: L("Число на Рейнолдс в аортата", "Reynolds number in the aorta"), lam: L("ламинарно", "laminar"), tr: L("преходно", "transitional"), tu: L("турбулентно", "turbulent"),
    r4: L("Артериола: поток при същото ΔP", "Arteriole: flow at the same ΔP"), rad: L("радиус", "radius"), flo: L("поток", "flow"),
    vol: L("Дял на кръвния обем", "Share of blood volume"), ven: L("вени", "veins"), cen: L("сърце, бели дробове", "heart, lungs"), art: L("артерии и капиляри", "arteries and capillaries"),
    vel: L("Скорост, mm/s (логаритмична скала)", "Velocity, mm/s (logarithmic scale)"), ao: L("аорта", "aorta"), arl: L("артериола", "arteriole"), cap: L("капиляр", "capillary")
  };
  const NH = 120;

  function draw(g, p, R, t) {
    const P = S.p, s = S.s, d = M.derived(s, P), F = "Commissioner, sans-serif", W = 640, H = 450, P0 = M.params0();
    g.fillStyle = "#16181c"; g.fillRect(0, 0, W, H); g.textBaseline = "alphabetic"; g.textAlign = "left";
    const txt = (str, x, y, sz, col, w, al) => { g.font = (w || 400) + " " + sz + "px " + F; g.fillStyle = col || "rgba(255,255,255,.85)"; g.textAlign = al || "left"; g.fillText(str, x, y); g.textAlign = "left"; };
    const dim = "rgba(255,255,255,.6)", ttl = "rgba(255,255,255,.85)";
    const box = (x, y, w, h) => { g.fillStyle = "rgba(255,255,255,.05)"; g.fillRect(x, y, w, h); g.strokeStyle = "rgba(255,255,255,.2)"; g.lineWidth = 1; g.strokeRect(x, y, w, h); };
    // 1) криви на Guyton
    const X0 = 44, XW = 290, Y0 = 28, PH = 200, xlo = -6, xhi = 20, ylo = 0, yhi = 26;
    const Xv = v => X0 + (cl(v, xlo, xhi) - xlo) / (xhi - xlo) * XW, Yv = v => Y0 + PH - (cl(v, ylo, yhi) - ylo) / (yhi - ylo) * PH;
    box(X0, Y0, XW, PH); txt(T_(TX.gy), X0, Y0 - 7, 11, ttl, 600);
    [0, 5, 10, 15, 20, 25].forEach(v => { g.fillStyle = "rgba(255,255,255,.1)"; g.fillRect(X0, Yv(v), XW, 1); txt(f(v, 0), X0 - 4, Yv(v) + 3.5, 9.5, dim, 400, "right"); });
    [-5, 0, 5, 10, 15, 20].forEach(v => { g.fillStyle = v === 0 ? "rgba(255,255,255,.3)" : "rgba(255,255,255,.1)"; g.fillRect(Xv(v), Y0, 1, PH); txt(f(v, 0), Xv(v), Y0 + PH + 12, 9.5, dim, 400, "center"); });
    const curve = (fn, pp, col, lw, dash) => { g.strokeStyle = col; g.lineWidth = lw; g.setLineDash(dash || []); g.beginPath(); let first = true;
      for (let x = xlo; x <= xhi + 1e-6; x += 0.25) { const y = fn(x, pp); if (y > yhi + 0.5) { first = true; continue; } first ? g.moveTo(Xv(x), Yv(y)) : g.lineTo(Xv(x), Yv(y)); first = false; } g.stroke(); g.setLineDash([]); };
    g.save(); g.beginPath(); g.rect(X0, Y0, XW, PH); g.clip();
    curve(M.vr, P0, "rgba(77,171,247,.3)", 1.4, [4, 3]); curve(M.co, P0, "rgba(224,49,49,.3)", 1.4, [4, 3]);   // бледа следа: нормата
    curve(M.vr, P, C.vr, 2.6); curve(M.co, P, C.co, 2.6);
    S.h.forEach((r, i) => { g.fillStyle = "rgba(255,255,255," + (0.08 + 0.3 * i / NH) + ")"; g.beginPath(); g.arc(Xv(r[0]), Yv(r[1]), 1.8, 0, 6.3); g.fill(); });
    g.restore();
    g.setLineDash([2, 3]); g.strokeStyle = "rgba(255,255,255,.4)"; g.beginPath(); g.moveTo(Xv(s.Pra), Yv(0)); g.lineTo(Xv(s.Pra), Yv(d.CO)); g.stroke(); g.setLineDash([]);
    g.fillStyle = C.eq; g.strokeStyle = "#16181c"; g.lineWidth = 2; g.beginPath(); g.arc(Xv(s.Pra), Yv(d.CO), 6, 0, 6.3); g.fill(); g.stroke();
    // Psf на оста
    g.fillStyle = C.vr; g.beginPath(); g.moveTo(Xv(d.Psf), Yv(0)); g.lineTo(Xv(d.Psf) - 5, Yv(0) - 9); g.lineTo(Xv(d.Psf) + 5, Yv(0) - 9); g.fill();
    txt("Psf " + f(d.Psf, 1), Xv(d.Psf) + (d.Psf > 14 ? -8 : 8), Yv(0) - 12, 10.5, C.vr, 700, d.Psf > 14 ? "right" : "left");
    const lx = s.Pra > 9 ? Xv(s.Pra) - 10 : Xv(s.Pra) + 10, la = s.Pra > 9 ? "right" : "left";
    txt(T_(TX.eq) + ": " + f(d.CO, 1) + " L/min, Pra " + f(s.Pra, 1), lx, Yv(d.CO) - 10, 10.5, "#fff", 700, la);
    txt(T_(TX.pl) + " " + f(d.COmax, 1), X0 + XW - 6, Yv(d.COmax) + (d.COmax > 22 ? 13 : -5), 10, C.co, 700, "right");
    txt(T_(TX.co), X0 + 6, Y0 + 14, 10.5, C.co, 700); txt(T_(TX.vr), X0 + 6, Y0 + 27, 10.5, C.vr, 700);
    txt("- - " + T_(TX.norm), X0 + XW - 6, Y0 + 14, 10, dim, 400, "right");
    // 2) профил на налягането
    const RX = 372, RW = 258, top = Math.max(120, Math.ceil((s.MAP + 12) / 20) * 20);
    const Yp = v => Y0 + PH - cl(v, 0, top) / top * PH;
    box(RX, Y0, RW, PH); txt(T_(TX.prof), RX, Y0 - 7, 11, ttl, 600);
    for (let v = 0; v <= top; v += top > 140 ? 50 : 40) { g.fillStyle = "rgba(255,255,255,.1)"; g.fillRect(RX, Yp(v), RW, 1); txt(f(v, 0), RX - 4, Yp(v) + 3.5, 9.5, dim, 400, "right"); }
    const Pv1 = s.Pra + (d.PcV - s.Pra) * 0.55, Pv2 = s.Pra + (d.PcV - s.Pra) * 0.15;
    const seg = [[TX.s1, s.MAP, C.p], [TX.s2, d.Parl, C.p], [TX.s3, d.PcA, C.p], [TX.s4, d.PcV, C.c], [TX.s5, Pv1, C.v], [TX.s6, Pv2, C.v], [TX.s7, s.Pra, C.v]];
    const bw = RW / 7;
    g.strokeStyle = "rgba(255,255,255,.35)"; g.lineWidth = 1.2; g.beginPath();
    seg.forEach((r, i) => { const x = RX + i * bw + bw / 2, y = Yp(r[1]); i ? g.lineTo(x, y) : g.moveTo(x, y); }); g.stroke();
    seg.forEach((r, i) => { const x = RX + i * bw + 5, w = bw - 10, y = Yp(r[1]), y0 = Yp(0), hh = Math.max(1.5, Math.abs(y0 - y));
      g.fillStyle = r[2]; g.globalAlpha = 0.85; g.fillRect(x, Math.min(y, y0), w, hh); g.globalAlpha = 1;
      txt(f(r[1], 0), x + w / 2, Math.min(y, y0) - 4, 10.5, "#fff", 700, "center"); txt(T_(r[0]), x + w / 2, Y0 + PH + 12 + (i % 2) * 11, 9.5, dim, 400, "center"); });
    // 3) Re и r⁴
    const by = 270, bx = X0, bwid = XW, tyb = 262;
    txt(T_(TX.re), bx, tyb, 11, ttl, 600);
    const Xr = v => bx + cl(v, 0, 4000) / 4000 * bwid;
    g.fillStyle = "rgba(77,171,247,.35)"; g.fillRect(bx, by, Xr(2000) - bx, 14); g.fillStyle = "rgba(232,89,12,.35)"; g.fillRect(Xr(2000), by, Xr(3000) - Xr(2000), 14); g.fillStyle = "rgba(224,49,49,.5)"; g.fillRect(Xr(3000), by, bx + bwid - Xr(3000), 14);
    g.fillStyle = "#fff"; g.beginPath(); g.moveTo(Xr(d.Re), by + 16); g.lineTo(Xr(d.Re) - 5, by + 25); g.lineTo(Xr(d.Re) + 5, by + 25); g.fill();
    txt(T_(TX.lam), bx + 4, by + 11, 9.5, "#fff"); txt(T_(TX.tr), Xr(2000) + 4, by + 11, 9.5, "#fff"); txt(T_(TX.tu), bx + bwid - 4, by + 11, 9.5, "#fff", 400, "right");
    txt("Re " + f(d.Re, 0) + " · " + (d.Re < 2000 ? T_(TX.lam) : d.Re < 3000 ? T_(TX.tr) : T_(TX.tu)), bx + bwid, by + 38, 10.5, "#fff", 700, "right");
    txt("2000", Xr(2000), by + 38, 9.5, dim, 400, "center"); txt("0", bx, by + 38, 9.5, dim); 
    const ry = 340; txt(T_(TX.r4), bx, ry, 11, ttl, 600);
    const row = (lab, val, mx, col, y, tick, txtv) => { txt(lab, bx, y + 11, 10.5, dim); const x0 = bx + 62, w = bwid - 62 - 76; g.fillStyle = "rgba(255,255,255,.1)"; g.fillRect(x0, y, w, 14);
      g.fillStyle = col; g.fillRect(x0, y, w * cl(val / mx, 0, 1), 14); if (tick != null) { g.fillStyle = "rgba(255,255,255,.7)"; g.fillRect(x0 + w * tick / mx, y - 2, 1.5, 18); }
      txt(txtv, bx + bwid, y + 11, 10.5, "#fff", 700, "right"); };
    row(T_(TX.rad), P.ra, 150, C.g, ry + 10, 100, "r " + f(P.ra, 0) + " %");
    row(T_(TX.flo), d.Farl, 5, C.p, ry + 34, 1, "×" + f(d.Farl, 2));
    txt("Q ∝ r⁴", bx, ry + 72, 10.5, dim); txt("η " + f(d.eta, 1) + " ×" + T_(L("вода", "water")), bx + bwid, ry + 72, 10.5, dim, 400, "right");
    // 4) обем и скорост
    const vy = 270; txt(T_(TX.vol), RX, tyb, 11, ttl, 600);
    const Va = Math.max(0, P.Vb - d.Vven - P.Vcen), parts = [[d.Vven, C.v, TX.ven], [P.Vcen, C.c, TX.cen], [Va, C.p, TX.art]]; let xx = RX;
    parts.forEach(r => { const w = r[0] / P.Vb * RW; g.fillStyle = r[1]; g.globalAlpha = 0.85; g.fillRect(xx, vy, w, 18); g.globalAlpha = 1; xx += w; });
    txt(T_(TX.ven) + " " + f(d.fVen, 0) + " %", RX, vy + 32, 10.5, C.v, 700); txt(f(d.Vven, 1) + " L", RX, vy + 44, 10, dim);
    txt(T_(TX.cen) + " " + f(100 * P.Vcen / P.Vb, 0) + " % · " + f(P.Vcen, 2) + " L", RX + RW / 2, vy + 44, 10.5, C.c, 700, "center"); 
    txt(T_(TX.art) + " " + f(100 * Va / P.Vb, 0) + " %", RX + RW, vy + 32, 10.5, C.p, 700, "right"); txt(f(Va, 1) + " L", RX + RW, vy + 44, 10, dim, 400, "right");
    const vl = 332; txt(T_(TX.vel), RX, vl, 11, ttl, 600);
    const lg = v => cl((Math.log10(Math.max(v, 0.01)) + 1) / 4, 0, 1);
    [[TX.ao, d.vAo * 10, f(d.vAo, 0) + " cm/s", C.p], [TX.arl, d.vArl, f(d.vArl, 0) + " mm/s", C.p], [TX.cap, d.vCap, f(d.vCap, 2) + " mm/s", C.c]].forEach((r, i) => {
      const y = vl + 10 + i * 28, x0 = RX + 64, w = RW - 64 - 64; txt(T_(r[0]), RX, y + 11, 10.5, dim);
      g.fillStyle = "rgba(255,255,255,.1)"; g.fillRect(x0, y, w, 14); g.fillStyle = r[3]; g.fillRect(x0, y, w * lg(r[1]), 14); txt(r[2], RX + RW, y + 11, 10.5, "#fff", 700, "right"); });
    txt("0,1", RX + 64, vl + 98, 9.5, dim, 400, "center"); txt("1", RX + 64 + (RW - 128) / 4, vl + 98, 9.5, dim, 400, "center"); txt("10", RX + 64 + (RW - 128) / 2, vl + 98, 9.5, dim, 400, "center");
    txt("100", RX + 64 + (RW - 128) * 0.75, vl + 98, 9.5, dim, 400, "center"); txt("1000", RX + RW - 64, vl + 98, 9.5, dim, 400, "center");
  }
  function stats() {
    const s = S.s, P = S.p, d = M.derived(s, P), tpr = d.TPR;
    return [[L("Средно артериално налягане MAP (отчет)", "Mean arterial pressure MAP (readout)"), f(s.MAP, 0) + " mmHg"], [L("Сърдечен дебит CO", "Cardiac output CO"), f(d.CO, 1) + " L/min"],
      [L("Налягане в ДП Pra", "Right atrial pressure Pra"), f(s.Pra, 1) + " mmHg"], [L("Системно налягане на пълнене Psf", "Mean systemic filling pressure Psf"), f(d.Psf, 1) + " mmHg"],
      [L("Съпротивление на венозното връщане RVR", "Resistance to venous return RVR"), f(d.RVR, 2) + " mmHg·min/L"], [L("Обща периферна съпротива ОПС", "Total peripheral resistance TPR"), f(tpr, 2) + " PRU"],
      [L("Вискозитет η", "Viscosity η"), f(d.eta, 1) + " ×" + T_(L("вода", "water"))], [L("Число на Рейнолдс (аорта)", "Reynolds number (aorta)"), f(d.Re, 0)],
      [L("Скорост аорта / капиляри", "Velocity aorta / capillaries"), f(d.vAo, 0) + " cm/s / " + f(d.vCap, 2) + " mm/s"], [L("Обем във вените", "Volume in veins"), f(d.fVen, 0) + " %"]].map(x => [T_(x[0]), x[1]]);
  }
  function note() {
    const s = S.s, P = S.p, d = M.derived(s, P), n = T_(L(" MAP е отчет: моделът няма барорефлекс.", " MAP is a readout: the model has no baroreflex."));
    if (d.CO < 3 || s.Pra < -2.5) return T_(L("Малък обем или Psf: кривата на връщането се свлича надолу, Pra пада и CO следва връщането.", "Low volume or Psf: the venous return curve sags, Pra falls and CO follows the return.")) + n;
    if (s.Pra > 4) return T_(L("Високо Pra: сърцето е на платото си, а Psf е вдигнат от обема — застой във вените.", "High Pra: the heart is on its plateau while volume lifts Psf — venous congestion.")) + n;
    if (d.Re > 3000) return T_(L("Re над 3000: потокът в аортата е турбулентен — шум.", "Re above 3000: aortic flow is turbulent — a murmur.")) + n;
    if (P.ra < 80 || P.ra > 120) return T_(L("Радиусът на артериолите е на 4-та степен: малка промяна на r променя силно съпротивлението и потока.", "Arteriolar radius acts to the 4th power: a small change in r changes resistance and flow strongly.")) + n;
    if (P.Hct > 50) return T_(L("Висок хематокрит: вискозитетът расте нелинейно и ОПС и Re се променят.", "High haematocrit: viscosity rises non-linearly and TPR and Re change.")) + n;
    return T_(L("Равновесието е пресечната точка на двете криви: CO = венозно връщане. Мести се с Psf (обем, симпатикус), RVR и контрактилитета.", "Equilibrium is where the two curves cross: CO = venous return. It moves with Psf (volume, sympathetic), RVR and contractility.")) + n;
  }
  /*GEN:BEGIN*/
const tests=[
 {q:L("Колко е общото периферно съпротивление в покой (G&H)?","What is total peripheral resistance at rest (G&H)?"),
  opts:["≈4 PRU",L("≈0,01 PRU","≈0.01 PRU"),"≈1 PRU (mmHg·s/mL)",L("≈0,14 PRU","≈0.14 PRU")],a:2,lvl:"R",stg:1,
  why:[L("До ≈4 PRU ОПС се вдига само при силна констрикция на всички съдове.","TPR rises to ≈4 PRU only with strong constriction of all vessels."),
   L("Толкова ниско съпротивление няма; при максимална вазодилатация ОПС пада до ≈0,2 PRU.","No such low resistance exists; with maximal vasodilation TPR falls to ≈0.2 PRU."),
   L("Вярно: ≈100 mmHg / ≈100 mL/s ≈ 1 PRU; в модела 93 mmHg / 83 mL/s = 1,1 PRU.","Correct: ≈100 mmHg / ≈100 mL/s ≈ 1 PRU; in the model 93 mmHg / 83 mL/s = 1.1 PRU."),
   L("0,14 PRU е белодробното съпротивление: спад 14 mmHg при същия поток.","0.14 PRU is the pulmonary resistance: a 14 mmHg drop at the same flow.")],
  expl:L("PRU = mmHg·s/mL ≈ 0,0167 mmHg·min/mL.","PRU = mmHg·s/mL ≈ 0.0167 mmHg·min/mL.")},
 {q:L("Радиусът на артериола се увеличава с 19% при същото ΔP. Как се променя потокът през нея?","An arteriole's radius increases by 19% at the same ΔP. How does flow through it change?"),
  opts:[L("↑ с 19%","↑ by 19%"),L("≈ удвоява се","≈ doubles"),L("↑ с ≈42%","↑ by ≈42%"),L("↑ ≈4 пъти","↑ ≈4-fold")],a:1,lvl:"U",stg:3,
  why:[L("Потокът не е пропорционален на радиуса, а на r⁴ (Поазьой).","Flow is proportional not to the radius but to r⁴ (Poiseuille)."),
   L("Вярно: 1,19⁴ ≈ 2,0, защото R = 8ηL/πr⁴.","Correct: 1.19⁴ ≈ 2.0, because R = 8ηL/πr⁴."),
   L("+42% е промяната на площта (r²), но съпротивлението зависи от r⁴.","+42% is the change in area (r²), but resistance depends on r⁴."),
   L("Четирикратен поток изисква радиус ×1,41 (1,41⁴ ≈ 4).","A fourfold flow requires radius ×1.41 (1.41⁴ ≈ 4).")],
  expl:L("Малък тонус → голяма промяна на ОПС; Farl = (ra/100)⁴.","Small tone change → big TPR change; Farl = (ra/100)⁴.")},
 {q:L("Средната скорост в аортата е ≈33 cm/s. Колко е в капилярите?","Mean aortic velocity is ≈33 cm/s. What is it in the capillaries?"),
  opts:[L("≈33 cm/s — потокът е същият","≈33 cm/s — flow is the same"),"≈3 cm/s",L("Кръвта спира в капилярите","Blood stops in the capillaries"),L("≈0,3 mm/s","≈0.3 mm/s")],a:3,lvl:"R",stg:4,
  why:[L("Обемният поток е същият, но скоростта v = Q/A зависи от общото сечение.","Volume flow is the same, but velocity v = Q/A depends on total cross-section."),
   L("Това е ≈10× по-бавно; реалното забавяне е ≈1000×.","That is ≈10× slower; the real slowing is ≈1000×."),
   L("Кръвта не спира: минава през капиляра за 1–3 s и тогава става обменът.","Blood does not stop: it crosses a capillary in 1–3 s, and exchange happens then."),
   L("Вярно: общото сечение на капилярите ≈2500 cm² е ≈1000× аортното (2,5 cm²).","Correct: the total capillary cross-section ≈2500 cm² is ≈1000× the aorta (2.5 cm²).")],
  expl:"v = Q/A: 83 cm³/s ÷ 2500 cm²."},
 {q:L("Жена с Hct 22% (кървене от миома) има систолен шум над аортата без клапно заболяване; след лечението шумът изчезва. Защо?","A woman with Hct 22% (bleeding fibroid) has a systolic murmur over the aorta without valve disease; it disappears after treatment. Why?"),
  opts:[L("Аортна стеноза","Aortic stenosis"),L("Ламинарният поток винаги се чува","Laminar flow is always audible"),L("↑ вискозитет забавя кръвта","↑ viscosity slows the blood"),L("↓ вискозитет и ↑ CO вдигат Re над ≈2000 → турбулентност","↓ viscosity and ↑ CO raise Re above ≈2000 → turbulence")],a:3,lvl:"A",stg:2,
  why:[L("При стеноза шумът не би изчезнал след корекция на анемията.","A stenotic murmur would not disappear after correcting the anaemia."),
   L("Ламинарният поток е безшумен; шумът идва от вихрите.","Laminar flow is silent; the murmur comes from eddies."),
   L("При анемия вискозитетът пада, а не расте.","In anaemia viscosity falls, it does not rise."),
   L("Вярно: в модела Hct 25% дава η 1,8, CO 7,4 L/min и Re ≈5200 — потокът е турбулентен.","Correct: in the model Hct 25% gives η 1.8, CO 7.4 L/min and Re ≈5200 — the flow is turbulent.")],
  expl:L("Функционален шум: анемия, бременност, треска.","Flow murmur: anaemia, pregnancy, fever.")},
 {q:L("Защо вените държат ≈64% от кръвта?","Why do the veins hold ≈64% of the blood?"),
  opts:[L("В тях налягането е най-високо","Their pressure is the highest"),L("Клапите задържат кръвта","Valves trap the blood"),L("8× по-разтегливи и 3× по-голям обем → комплайанс 24× на артериите","8× more distensible and 3× larger volume → compliance 24× that of arteries"),L("Имат най-дебелата стена","They have the thickest wall")],a:2,lvl:"U",stg:5,
  why:[L("Налягането във вените е най-ниското в голямото кръвообращение.","Venous pressure is the lowest in the systemic circulation."),
   L("Клапите само насочват потока към сърцето и не определят обема.","Valves only direct flow towards the heart and do not set the volume."),
   L("Вярно: комплайанс = разтегливост × обем = 8 × 3 ≈ 24× на артериите (G&H).","Correct: compliance = distensibility × volume = 8 × 3 ≈ 24× that of arteries (G&H)."),
   L("Стената на вените е по-тънка от артериалната — затова се разтягат.","The venous wall is thinner than the arterial wall — that is why veins stretch.")],
  expl:L("Вените са резервоар: стотици mL при малка промяна.","Veins are a reservoir: hundreds of mL for a small change.")},
 {q:L("Колко е средното системно налягане на пълнене (Psf) и кога венозното връщане спира?","What is the mean systemic filling pressure (Psf), and when does venous return stop?"),
  opts:[L("≈7 mmHg; когато Pra стане ≈7 mmHg","≈7 mmHg; when Pra reaches ≈7 mmHg"),L("≈93 mmHg; когато Pra падне до 0","≈93 mmHg; when Pra falls to 0"),L("≈0 mmHg; когато Pra е −4 mmHg","≈0 mmHg; when Pra is −4 mmHg"),L("≈17 mmHg; при всяко Pra над 0","≈17 mmHg; at any Pra above 0")],a:0,lvl:"R",stg:6,
  why:[L("Вярно: VR = (Psf − Pra)/RVR става 0 при Pra = Psf ≈7 mmHg.","Correct: VR = (Psf − Pra)/RVR becomes 0 when Pra = Psf ≈7 mmHg."),
   L("93 mmHg е средното артериално налягане; при Pra 0 връщането е нормално, 5 L/min.","93 mmHg is mean arterial pressure; at Pra 0 return is normal, 5 L/min."),
   L("При нормален обем Psf е положително; при Pra −4 връщането е на платото.","With normal volume Psf is positive; at Pra −4 return is on the plateau."),
   L("17 mmHg е Psf при максимална симпатикова стимулация, не в норма.","17 mmHg is Psf with maximal sympathetic stimulation, not normal.")],
  expl:L("Psf: налягането при спряло сърце.","Psf: pressure with the heart stopped.")},
 {q:L("Защо кривата на венозното връщане има плато при Pra под ≈ −2 mmHg?","Why does the venous return curve plateau when Pra is below ≈ −2 mmHg?"),
  opts:[L("Psf пада до нула","Psf falls to zero"),L("Големите вени колабират на входа на гръдния кош","The large veins collapse where they enter the chest"),L("Сърцето не може да изпомпва повече","The heart cannot pump more"),L("Венозните клапи се затварят","Venous valves close")],a:1,lvl:"U",stg:6,
  why:[L("Psf зависи от обема и тонуса, а не от Pra.","Psf depends on volume and tone, not on Pra."),
   L("Вярно: отрицателното налягане сплесква вените при влизането им в гръдния кош и ограничава потока.","Correct: negative pressure collapses the veins as they enter the chest and limits flow."),
   L("Платото е свойство на връщането, а не на помпата; кривата на CO е отделна.","The plateau belongs to return, not to the pump; the CO curve is separate."),
   L("Клапите не се затварят от ниско налягане в предсърдието; те спират само обратния поток.","Valves are not closed by low atrial pressure; they only stop backflow.")],
  expl:L("Платото в норма е ≈6,4 L/min.","The plateau is ≈6.4 L/min normally.")},
 {q:L("Бързо вливане на 1 L (без рефлекси). Какво става по Guyton?","Rapid infusion of 1 L (no reflexes). What happens in Guyton's analysis?"),
  opts:[L("Кривата на CO се вдига, Psf не се променя","The CO curve rises, Psf is unchanged"),L("CO остава 5 L/min — сърцето не реагира на обем","CO stays 5 L/min — the heart ignores volume"),L("Променя се само наклонът на VR","Only the VR slope changes"),L("Psf 7 → 14 mmHg, VR отива надясно; равновесие: Pra ≈ +1,7, CO ≈8,8 L/min","Psf 7 → 14 mmHg, VR shifts right; equilibrium: Pra ≈ +1.7, CO ≈8.8 L/min")],a:3,lvl:"A",stg:6,
  why:[L("Обемът променя Psf, а не контрактилитета на сърцето.","Volume changes Psf, not cardiac contractility."),
   L("По Франк–Старлинг по-голямото пълнене повишава ударния обем.","By Frank–Starling, greater filling raises stroke volume."),
   L("Наклонът зависи от RVR; трансфузията мести пресечната точка с оста (Psf).","The slope depends on RVR; transfusion moves the axis intercept (Psf)."),
   L("Вярно: 1 L напрегнат обем вдига Psf със 7 mmHg и равновесието се качва по кривата на Франк–Старлинг.","Correct: 1 L of stressed volume raises Psf by 7 mmHg, and equilibrium climbs the Frank–Starling curve.")],
  expl:L("G&H: CO 2,5–3×, защото пада и RVR; моделът държи RVR постоянно.","G&H: CO 2.5–3× as RVR also falls; the model keeps RVR fixed.")},
 {q:L("Пациент губи 1 L (20%). Моделът без рефлекси дава CO ≈1,2 L/min, а с барорефлекс (симпатикус 150%) — ≈3,9 L/min. Кое помага най-много на връщането?","A patient loses 1 L (20%). The model gives CO ≈1.2 L/min without reflexes and ≈3.9 L/min with the baroreflex (sympathetic 150%). What helps venous return most?"),
  opts:[L("Повишеният вискозитет","Increased viscosity"),L("Свиването на вените превръща ненапрегнат обем в напрегнат: Psf 0 → 5 mmHg","Venoconstriction turns unstressed into stressed volume: Psf 0 → 5 mmHg"),L("Разширяване на артериолите","Arteriolar dilation"),L("Самата тахикардия","Tachycardia itself")],a:1,lvl:"A",stg:5,
  why:[L("При кръвозагуба Hct и вискозитетът по-скоро намаляват (хемодилуция).","After haemorrhage Hct and viscosity tend to fall (haemodilution)."),
   L("Вярно: VR зависи от Psf, а свиването на вените го връща от 0 на 5 mmHg.","Correct: VR depends on Psf, and venoconstriction restores it from 0 to 5 mmHg."),
   L("Рефлексът свива артериолите (тук до 95%), а не ги разширява.","The reflex constricts arterioles (here to 95%), it does not dilate them."),
   L("По-бързото сърце не помага, ако няма какво да се върне: CO е ограничен от VR.","A faster heart cannot help if nothing returns: CO is limited by VR.")],
  expl:L("G&H: смъртоносни 15–20 % без рефлекси, 30–40 % с тях.","G&H: 15–20% is fatal without reflexes, 30–40% with them.")},
 {q:L("Хронична сърдечна недостатъчност: контрактилитет 35%, обем 5,5 L, симпатикус 120% → CO 5,0, Pra +5,5 mmHg. Какво прави диуретик до 5,0 L?","Chronic heart failure: contractility 35%, volume 5.5 L, sympathetic 120% → CO 5.0, Pra +5.5 mmHg. What does a diuretic to 5.0 L do?"),
  opts:[L("Pra пада до ≈ +2,9, CO до ≈4,4 L/min — по-малко застой","Pra falls to ≈ +2.9, CO to ≈4.4 L/min — less congestion"),L("Pra се покачва","Pra rises"),L("CO се удвоява","CO doubles"),L("Нищо не се променя","Nothing changes")],a:0,lvl:"A",stg:7,
  why:[L("Вярно: по-малкият обем сваля Psf (12,5 → 9) и равновесието слиза по плоската крива на CO.","Correct: less volume lowers Psf (12.5 → 9) and equilibrium slides down the flat CO curve."),
   L("По-малкият обем намалява, а не повишава налягането на пълнене.","Less volume lowers, not raises, filling pressure."),
   L("Слабото сърце е близо до платото си (5,4 L/min) и не може да удвои CO.","The weak heart is near its plateau (5.4 L/min) and cannot double CO."),
   L("Psf зависи пряко от обема, затова равновесието се мести.","Psf depends directly on volume, so equilibrium moves.")],
  expl:L("Задържането поддържа CO с цената на застой.","Retention keeps CO at the cost of congestion.")},
 {q:L("Вазодилататор разширява артериолите с 19%: ОПС пада с ≈31%. Защо CO расте само с ≈14%?","A vasodilator widens arterioles by 19%: TPR falls by ≈31%. Why does CO rise by only ≈14%?"),
  opts:[L("Артериолите са само ≈1/3 от RVR, а Psf не се променя","Arterioles are only ≈1/3 of RVR, and Psf is unchanged"),L("CO не зависи от периферията","CO does not depend on the periphery"),L("Сърцето е на платото си","The heart is on its plateau"),L("Вискозитетът расте","Viscosity rises")],a:0,lvl:"A",stg:3,
  why:[L("Вярно: RVR пада само от 1,40 на 1,18, затова VR и CO растат малко, а MAP пада до ≈73.","Correct: RVR falls only from 1.40 to 1.18, so VR and CO rise a little while MAP falls to ≈73."),
   L("CO = VR и зависи от Psf и RVR, които периферията определя.","CO = VR and depends on Psf and RVR, which the periphery sets."),
   L("В норма сърцето е далеч от платото (5 от 13 L/min).","Normally the heart is far from its plateau (5 of 13 L/min)."),
   L("Вазодилататорът не променя хематокрита и вискозитета.","A vasodilator does not change haematocrit or viscosity.")],
  expl:L("⅔ от RVR са във вените (G&H гл. 20).","⅔ of RVR is venous (G&H ch. 20).")},
 {q:L("Капилярите са най-тесните съдове. Защо общото им съпротивление е по-малко от артериоларното?","Capillaries are the narrowest vessels. Why is their total resistance lower than that of arterioles?"),
  opts:[L("Свързани са последователно","They are connected in series"),L("Вискозитетът в тях е нула","Their viscosity is zero"),L("Милиарди паралелни капиляри: 1/R = Σ1/Rᵢ","Billions of parallel capillaries: 1/R = Σ1/Rᵢ"),L("Нямат ендотел","They lack endothelium")],a:2,lvl:"U",stg:4,
  why:[L("Последователното свързване сумира съпротивленията и би ги увеличило.","A series connection adds resistances and would increase them."),
   L("Ефектът на Fåhræus–Lindqvist намалява привидния вискозитет, но не до нула.","The Fåhræus–Lindqvist effect lowers apparent viscosity, but not to zero."),
   L("Вярно: при паралелно свързване общото съпротивление е по-малко от всяко отделно.","Correct: in parallel the total resistance is lower than any single one."),
   L("Стената на капилярите е изградена точно от ендотел.","The capillary wall is made precisely of endothelium.")],
  expl:L("Капиляри ≈23 % от ОПС, артериоли ≈62 %.","Capillaries ≈23% of TPR, arterioles ≈62%.")},
];
const EXP=[
 {q:L("Увеличи радиуса на артериолите с 19% (ra 119). Какво става?","Widen the arterioles by 19% (ra 119). What happens?"),
  opts:[L("Поток през една артериола ×2,0; ОПС −31%, MAP 93 → ≈73, CO ≈5,7","Flow through one arteriole ×2.0; TPR −31%, MAP 93 → ≈73, CO ≈5.7"),L("Поток ×1,19; MAP не се променя","Flow ×1.19; MAP unchanged"),"CO ×4, MAP ×4"],a:0,set:{"pre": "norm", "sl": {"ra": 119}},
  expl:L("Farl = 1,19⁴ ≈ 2,0; RVR пада само с артериоларната си третина — CO расте малко, MAP пада.","Farl = 1.19⁴ ≈ 2.0; RVR falls only by its arteriolar third — CO rises a little, MAP falls.")},
 {q:L("Анемия: хематокрит 25%. Какво става с CO и потока в аортата?","Anaemia: haematocrit 25%. What happens to CO and aortic flow?"),
  opts:[L("η 3,0 → 1,8; CO ≈7,4 L/min; Re ≈5200 → турбулентност (шум)","η 3.0 → 1.8; CO ≈7.4 L/min; Re ≈5200 → turbulence (murmur)"),L("CO пада, потокът остава ламинарен","CO falls, flow stays laminar"),L("Нищо — вискозитетът не зависи от Hct","Nothing — viscosity does not depend on Hct")],a:0,set:{"pre": "norm", "sl": {"Hct": 25}},
  expl:L("По-ниският η сваля ОПС и RVR (G&H гл. 20).","Lower η lowers TPR and RVR (G&H ch. 20).")},
 {q:L("Пълна симпатикова блокада (спинална анестезия): симпатикус 0%. Какво става?","Total sympathetic blockade (spinal anaesthesia): sympathetic 0%. What happens?"),
  opts:[L("Psf 7 → 4 mmHg; CO ≈3,1 L/min; MAP ≈57","Psf 7 → 4 mmHg; CO ≈3.1 L/min; MAP ≈57"),L("Psf се покачва и CO расте","Psf rises and CO increases"),L("Нищо не се променя","Nothing changes")],a:0,set:{"pre": "norm", "sl": {"sym": 0}},
  expl:L("Вените се отпускат и Psf пада (G&H фиг. 20-10).","Veins relax and Psf falls (G&H fig. 20-10).")},
 {q:L("При сърдечна недостатъчност дай диуретик: обем 5,5 → 5,0 L. Какво става?","In heart failure give a diuretic: volume 5.5 → 5.0 L. What happens?"),
  opts:[L("Pra 5,5 → ≈2,9 mmHg; CO 5,0 → ≈4,4 L/min","Pra 5.5 → ≈2.9 mmHg; CO 5.0 → ≈4.4 L/min"),L("CO се удвоява","CO doubles"),L("Pra се покачва","Pra rises")],a:0,set:{"pre": "hf", "sl": {"Vb": 5.0}},
  expl:L("Psf 12,5 → 9 mmHg: по-малко застой с цената на малко по-нисък CO.","Psf 12.5 → 9 mmHg: less congestion at the cost of slightly lower CO.")},
 {q:L("Влей 1 L без рефлекси (обем 6,0 L). Какво става с кривите?","Infuse 1 L without reflexes (volume 6.0 L). What happens to the curves?"),
  opts:[L("Psf 7 → 14; Pra ≈ +1,7; CO ≈8,8 L/min; MAP ≈166","Psf 7 → 14; Pra ≈ +1.7; CO ≈8.8 L/min; MAP ≈166"),L("Кривата на CO се вдига, Psf не се променя","The CO curve rises, Psf unchanged"),L("CO не се променя","CO does not change")],a:0,set:{"pre": "norm", "sl": {"Vb": 6.0}},
  expl:L("Без барорефлекс MAP расте с CO; G&H дава CO 2,5–3×, защото пада и RVR.","Without baroreflex MAP rises with CO; G&H gives CO 2.5–3× because RVR also falls.")},
];
const gl=[
 {t:L("Закон на Ом за кръвообращението","Ohm's law of the circulation"),re:"закон[а-я]* на Ом",d:"Q = ΔP/R."},
 {t:L("Закон на Поазьой","Poiseuille's law"),re:"Поазьой",d:L("R = 8ηL/(πr⁴): съпротивлението пада с r⁴.","R = 8ηL/(πr⁴): resistance falls with r⁴.")},
 {t:L("Вискозитет","Viscosity"),re:"вискозитет[а-я]*",d:L("Вътрешно триене; кръвта ≈3× водата, ≈10× при Hct 70 %.","Internal friction; blood ≈3× water, ≈10× at Hct 70%.")},
 {t:L("Общо периферно съпротивление","Total peripheral resistance"),re:"общ[а-я]* периферн[а-я]* съпротивлени[а-я]*|ОПС",d:"(MAP − Pra)/CO ≈ 1 PRU."},
 {t:L("Число на Рейнолдс","Reynolds number"),re:"(?:числ[а-я]* на )?Рейнолдс",d:L("Re = ρvD/η; над ≈2000 — турбулентност.","Re = ρvD/η; above ≈2000 — turbulence.")},
 {t:L("Ламинарен и турбулентен поток","Laminar and turbulent flow"),re:"ламинарн[а-я]*|турбулент[а-я]*",d:L("Ламинарен: слоеве с параболичен профил (в оста 2× средната скорост). Турбулентен: вихри, повече налягане за същия поток, шум.","Laminar: layers with a parabolic profile (2× mean velocity at the axis). Turbulent: eddies, more pressure for the same flow, a murmur.")},
 {t:L("Комплайанс","Compliance (capacitance)"),re:"комплайанс[а-я]*",d:L("ΔV/ΔP; на вените ≈24× артериалния.","ΔV/ΔP; venous ≈24× arterial.")},
 {t:L("Разтегливост на съдовете","Vascular distensibility"),re:"разтегливост[а-я]*",d:L("ΔV/(ΔP·V); вените ≈8× артериите.","ΔV/(ΔP·V); veins ≈8× arteries.")},
 {t:L("Средно системно налягане на пълнене","Mean systemic filling pressure"),re:"средн[а-я]* системн[а-я]* налягане на пълнене|Psf",d:L("Налягането при спряло сърце (≈7 mmHg); зависи от напрегнатия обем и тонуса.","Pressure with the heart stopped (≈7 mmHg); set by stressed volume and tone.")},
 {t:L("Венозно връщане","Venous return"),re:"венозн[а-я]* връщане",d:L("(Psf − Pra)/RVR; в равновесие = CO.","(Psf − Pra)/RVR; equals CO at equilibrium.")},
 {t:L("Съпротивление на венозното връщане","Resistance to venous return"),re:"съпротивлени[а-я]* на венозното връщане|RVR",d:L("≈1,4 mmHg·min/L; ⅔ във вените.","≈1.4 mmHg·min/L; ⅔ in the veins.")},
 {t:L("Ефект на Fåhræus–Lindqvist","Fåhræus–Lindqvist effect"),re:"Fåhræus|Фореус",d:L("В съдове под ≈0,3 mm привидният вискозитет пада.","In vessels below ≈0.3 mm apparent viscosity falls.")},
];
/*GEN:END*/

  const EXPV = EXP;

  function view(main) {
    HID = HID0(); reset(M.params0());
    const cfg = {
      key: ID, h2: L("Хемодинамика — поток, налягане, съпротивление", "Haemodynamics — flow, pressure, resistance"),
      lead: L("Q = ΔP/R: радиусът на артериолите (на 4-та степен), вискозитетът и обемът определят потока. Кривите на Guyton показват как сърцето и венозното връщане се уравновесяват; премести ги с обем, симпатикус и контрактилитет.", "Q = ΔP/R: arteriolar radius (to the 4th power), viscosity and volume set the flow. Guyton curves show how the heart and venous return balance; shift them with volume, sympathetic tone and contractility."),
      ch: 450, cw: 640, speed: 1, dtmax: 0.1, hmax: 120, recdt: 0.5, sl: SL.map(o => Object.assign({}, o, o.unit ? { unit: T_(o.unit) } : {})), pre: PRE, exp: EXPV,
      ev: Object.fromEntries(Object.entries(EV).map(([k, v]) => [k, { l: T_(v.l), f: v.f }])),
      init: p => reset(p),
      step(s, p, dt) {
        if (!(dt > 0)) return; S.p = full(p); S.s = Object.assign(s, M.step(s, S.p, dt)); S.t += dt;
        S.ha += dt; if (S.ha >= 0.5) { S.ha = 0; const d = M.derived(S.s, S.p); S.h.push([S.s.Pra, d.CO]); if (S.h.length > NH) S.h.shift(); }
      },
      rec: () => [S.t, S.s.Pra],
      calc: () => null, stats: () => stats(), note: () => note(), draw, plots: [],
      legend: `<span><i style="background:${C.co}"></i>${T_(L("сърдечен дебит", "cardiac output"))}</span><span><i style="background:${C.vr}"></i>${T_(L("венозно връщане / вени", "venous return / veins"))}</span><span><i style="background:#fff"></i>${T_(L("равновесна точка", "equilibrium point"))}</span><span><i style="background:${C.p}"></i>${T_(L("артериална страна", "arterial side"))}</span><span><i style="background:${C.c}"></i>${T_(L("капиляри", "capillaries"))}</span>`
    };
    mkSim(main, cfg);
    const card = main.querySelector(".card");
    if (!(window.SEC3D && SEC3D[ID]) || !card) return;
    const box = document.createElement("div");
    box.innerHTML = typeof wrap3D === "function" ? wrap3D("w3" + ID, innerWidth <= 700 ? Math.min(460, Math.round(innerHeight * 0.62)) : 460) : `<div id="w3${ID}" style="height:460px"></div>`;
    const w3 = box.firstElementChild; card.parentNode.insertBefore(w3, card);
    const get = () => Object.assign({}, S.s, M.derived(S.s, S.p), { p: S.p, t: S.t });
    try { const stop = SEC3D[ID].mount(w3, get); if (typeof stop === "function") (window.__cleanups = window.__cleanups || []).push(stop); } catch (e) { console.error(e); }
  }
  if (typeof STAGES !== "undefined") delete STAGES[ID];
  zRegister(ID, { name: L("Хемодинамика — поток, налягане, съпротивление", "Haemodynamics — flow, pressure, resistance"), view, tests, exp: EXPV, gl, en: EN });
})();
