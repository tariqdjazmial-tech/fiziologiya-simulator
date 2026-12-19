/* ===== starling: микроциркулация — сили на Starling, лимфа, оток (надградена тема) =====
   Спецификация: design/topics/starling/spec.json. Източник: Guyton & Hall гл. 16.
   Скрити параметри без плъзгач (MAP, tone) се държат в HID; „Възпаление“ задава tone чрез ev. */
(function () {
  "use strict";
  const ID = "starling";
// Микроциркулация — сили на Starling, лимфа, оток. Референтен модел (spec: design/topics/starling/spec.json).
// Време: ЧАСОВЕ (h); потоците — mL/min за цялото тяло (G&H гл. 16), обемите — L. Вътрешни подстъпки ≤ 0,02 h.
// Хемодинамика: МАН → артериола (Rpre·tone) → капиляр (Rcap) → венула (Rpost) → вена (Pv); 63:20:2 дава
// Pc 30 → 10 mmHg и средно функционално Pc = 0,365·PcA + 0,635·PcV = 17,3 (G&H гл. 16).
// Капилярът е на 3 сегмента (A, M, V) с линеен спад на Pc и дял от Kf 14,75 / 30 / 55,25 % (венозният край е по-пропусклив
// и с по-голяма площ) — така Σ дял·Pc(сегмент) е точно 17,3. Jv = Kf·[(Pc − Pif) − σ(πc − πif)].
// πif от белтъка в интерстициума по Landis–Pappenheimer (π = 2,1C + 0,16C² + 0,009C³, C g/dL: 7,3 → 27,4; 3 → 8,0).
// Комплайанс (учебно по G&H фиг. 25-8): 0,35 L/mmHg при Pif < 0; 8 L/mmHg при 0…+2 (свободна течност = оток); над +2 — 1 L/mmHg.
// Лимфа: Lmax·сигмоида(Pif) — 2 mL/min при −3, ≈0 при −6, ≈20× при 0, плато Lmax = 50 (≈25×; G&H: 10–50×). Белтък: дифузия
// PS·(Cp − Cif), PS ∝ Kf·(1 + 20(1 − σ)) (учебно: големите пори) + конвекция (1 − σ)·Jv·C по сегменти (навън Cp, навътре Cif); излиза само с лимфата. Чист JS, без DOM. getState = state + derived (OUT).
(window.__M=window.__M||{})["starling"]=(function(){
const sg=x=>1/(1+Math.exp(-x)),LP=c=>2.1*c+0.16*c*c+0.009*c*c*c;
const iLP=pi=>{let lo=0,hi=15;for(let i=0;i<40;i++){const m=(lo+hi)/2;if(LP(m)<pi)lo=m;else hi=m}return (lo+hi)/2};
const M={
params0:()=>({Pv:8,pic:28,Kf:6.67,sig:1,Lmax:50,
 MAP:93,tone:100,Rpre:63,Rcap:20,Rpost:2,fA:0.1475,fM:0.30,fV:0.5525,
 QLn:2,La:-0.911,Lb:0.657,Vn:11,Pifn:-3,piifn:8,Cneg:0.35,Cpos:8,Pst:2,Cst:1,PS0:0.0819,Kf0:6.67,kPS:20}),
pif(V,p){const V0=p.Vn-p.Pifn*p.Cneg,V1=V0+p.Pst*p.Cpos;
 return V<=V0?(V-V0)/p.Cneg:V<=V1?(V-V0)/p.Cpos:p.Pst+(V-V1)/p.Cst},
core(s,p){
 const Rpre=p.Rpre*p.tone/100,Q=Math.max(0,(p.MAP-p.Pv)/(Rpre+p.Rcap+p.Rpost));
 const PcA=p.MAP-Q*Rpre,PcV=p.Pv+Q*p.Rpost,Pcm=0.365*PcA+0.635*PcV;
 const Pif=M.pif(s.Vif,p),Cif=s.Mp/s.Vif/10,piif=LP(Cif),Cp=iLP(p.pic),dpi=p.sig*(p.pic-piif);
 const Pseg=x=>PcA+(PcV-PcA)*x;
 const JvA=p.fA*p.Kf*(Pseg(1/6)-Pif-dpi),JvM=p.fM*p.Kf*(Pseg(0.5)-Pif-dpi),JvV=p.fV*p.Kf*(Pseg(5/6)-Pif-dpi);
 const Jv=JvA+JvM+JvV,cv=j=>j>0?j*Cp:j*Cif;                                  // конвекция: навън с Cp, навътре с Cif
 const QL=p.Lmax*sg((Pif-p.La)/p.Lb);
 const Jp=p.PS0*p.Kf/p.Kf0*(1+p.kPS*(1-p.sig))*(Cp-Cif)*10+(1-p.sig)*(cv(JvA)+cv(JvM)+cv(JvV))*0.6; // g/h
 const V0=p.Vn-p.Pifn*p.Cneg;
 const sfC=Pif-p.Pifn,sfL=(QL-p.QLn)/p.Kf,sfW=p.sig*(p.piifn-piif);
 return {PcA,PcV,Pcm,Qc:100*Q,Pif,piif,Cif,Cp,NFPa:PcA-Pif-dpi,NFPm:Pcm-Pif-dpi,NFPv:PcV-Pif-dpi,
  JvA,JvM,JvV,Jv,QL,Lrel:QL/p.QLn,Jp,edema:Math.max(0,s.Vif-V0),sfC,sfL,sfW,sfT:sfC+sfL+sfW};
},
OUT:["PcA","PcV","Pcm","Qc","Pif","piif","Cif","Cp","NFPa","NFPm","NFPv","JvA","JvM","JvV","Jv","QL","Lrel","Jp","edema","sfC","sfL","sfW","sfT"],
derived(s,p){const d=M.core(s,p),o={};for(const k of M.OUT)o[k]=d[k];return o},
init(p){return {Vif:p.Vn,Mp:p.Vn*10*iLP(p.piifn)}},
step(s,p,dt){const n=Math.max(1,Math.ceil(dt/0.02)),h=dt/n;let Vif=s.Vif,Mp=s.Mp;
 for(let i=0;i<n;i++){const d=M.core({Vif,Mp},p);
  Vif=Math.min(45,Math.max(6,Vif+h*0.06*(d.Jv-d.QL)));                       // (mL/min → L/h)
  Mp=Math.max(1,Mp+h*(d.Jp-d.QL*0.06*d.Cif*10))}                                // g
 return {Vif,Mp}}};
return M})();

  const M = window.__M[ID];
  if (typeof zRegister !== "function") return;                           // в Node спираме тук
  const T_ = x => (window.T ? window.T(x) : x), EN = (window.__EN = window.__EN || {}), L = (bg, en) => { if (en) EN[bg] = en; return bg; };
  const f = (v, d) => (Number.isFinite(v) ? (typeof fmt === "function" ? fmt(v, d) : v.toFixed(d)) : "—").replace("-", "−");
  const cl = (x, a, b) => Math.max(a, Math.min(b, x));
  const C = { pc: "#e03131", pic: "#9c36b5", pif: "#868e96", piif: "#4dabf7", out: "#e8590c", inn: "#1c7ed6", lym: "#7950f2" };

  const HID0 = () => ({ MAP: 93, tone: 100, ts: 1.5 });
  let HID = HID0();
  const S = (window.__S = window.__S || {})[ID] = { p: M.params0(), s: null, t: 0, h: [], ha: 0 };
  const KEYS = ["Pv", "pic", "Kf", "sig", "Lmax"];
  const full = p => { const o = M.params0(); KEYS.forEach(k => { if (p[k] != null) o[k] = p[k]; }); o.MAP = HID.MAP; o.tone = HID.tone; return o; };
  const reset = p => { const ts = HID.ts; HID = HID0(); HID.ts = ts; S.p = full(p); S.s = M.init(S.p); S.t = 0; S.h = []; S.ha = 0; return S.s; };
  const EV = {
    infl: { l: "", f: () => { HID.tone = 70; S.p.tone = 70; } },
    fast: { l: L("Ускори времето (седмици)", "Speed up time (weeks)"), f: () => { HID.ts = HID.ts > 2 ? 1.5 : 60; } }
  };
  const HIDDEN = ["infl"];
  const PRE = {
    norm: { n: L("Норма", "Normal"), set: {}, info: L("Pc 30 → 10 (средно 17,3); +13 / −7 mmHg; 2 mL/min = лимфата; Pif −3, πif 8.", "Pc 30 → 10 (mean 17.3); +13 / −7 mmHg; 2 mL/min = lymph; Pif −3, πif 8.") },
    hf: { n: L("Сърдечна недостатъчност", "Heart failure"), set: { Pv: 28 }, info: L("Pv 28: Pc 45 → 30; реабсорбцията изчезва; лимфа ×23, πif 0,5; изразходвани ≈17,8 mmHg; оток ≈5,5 L.", "Pv 28: Pc 45 → 30; reabsorption vanishes; lymph ×23, πif 0.5; ≈17.8 mmHg used; oedema ≈5.5 L.") },
    neph: { n: L("Хипоалбуминемия (нефротичен синдром, цироза)", "Hypoalbuminaemia (nephrotic syndrome, cirrhosis)"), set: { pic: 10 }, info: L("πc 10 (белтък ≈3,6 g/dL): венозният край −7 → −0,4 mmHg; лимфа ×23; оток ≈5,2 L.", "πc 10 (protein ≈3.6 g/dL): venous end −7 → −0.4 mmHg; lymph ×23; oedema ≈5.2 L.") },
    infl: { n: L("Възпаление (хистамин)", "Inflammation (histamine)"), set: { Kf: 13.3, sig: 0.8 }, ev: "infl", info: L("Артериолите се разширяват (Pc 36, кръвоток +29 %), Kf ×2, σ 0,8; πif остава ≈8; оток ≈4,8 L с ≈3 g/dL белтък.", "Arterioles dilate (Pc 36, flow +29%), Kf ×2, σ 0.8; πif stays ≈8; oedema ≈4.8 L with ≈3 g/dL protein.") },
    lymph: { n: L("Лимфедем", "Lymphoedema"), set: { Lmax: 1.2 }, info: L("Лимфа най-много 1,2 mL/min: πif 8 → 11,8; ≈2,3 L на 10-ия ден, накрая ≈7 L. Бутонът „Ускори времето“ показва седмиците.", "Lymph at most 1.2 mL/min: πif 8 → 11.8; ≈2.3 L by day 10, finally ≈7 L. “Speed up time” shows the weeks.") }
  };
  const SL = [
    { k: "Pv", label: L("Венозно налягане Pv", "Venous pressure Pv"), min: 0, max: 40, step: 1, value: 8, unit: "mmHg", hint: L("↑ при сърдечна недостатъчност", "↑ in heart failure") },
    { k: "pic", label: L("Онкотично налягане на плазмата πc", "Plasma oncotic pressure πc"), min: 8, max: 35, step: 1, value: 28, unit: "mmHg", hint: L("↓ при ниски белтъци", "↓ with low protein") },
    { k: "Kf", label: L("Коефициент на филтрация Kf", "Filtration coefficient Kf"), min: 2, max: 30, step: 0.1, value: 6.67, unit: "mL/min/mmHg", hint: L("пропускливост на стената", "wall permeability") },
    { k: "sig", label: L("Коефициент на отражение σ", "Reflection coefficient σ"), min: 0.5, max: 1, step: 0.05, value: 1, unit: "", hint: L("1 = белтъкът не преминава", "1 = protein cannot pass") },
    { k: "Lmax", label: L("Лимфен капацитет (макс. поток)", "Lymph capacity (max flow)"), min: 0, max: 60, step: 0.1, value: 50, unit: "mL/min", hint: L("нормално ≈25× от 2 mL/min", "normally ≈25× of 2 mL/min") }
  ];
  const TX = {
    prof: L("Сили по дължината на капиляра, mmHg", "Forces along the capillary, mmHg"), art: L("артериален", "arterial"), ven: L("венозен", "venous"),
    pc: "Pc", pic: "πc", pif: "Pif", piif: "πif", fil: L("филтрация", "filtration"), reab: L("реабсорбция", "reabsorption"),
    seg: L("Поток през стената, mL/min", "Flow across the wall, mL/min"), net: L("нетно", "net"), mid: L("средна", "middle"), lym: L("лимфа", "lymph"),
    comp: L("Комплайанс на интерстициума", "Interstitial compliance"), edz: L("оток", "oedema"), vol: L("Vif, L", "Vif, L"),
    tr: L("Vif във времето, L", "Vif over time, L"), days: L("дни", "days"), sf: L("Факторите на безопасност, mmHg", "Safety factors, mmHg"),
    sc: L("гел", "gel"), sl: L("лимфа", "lymph"), sw: L("отмит белтък", "protein washout")
  };
  const NX = 240;

  function draw(g, p, R, t) {
    const P = S.p, s = S.s, d = M.derived(s, P), F = "Commissioner, sans-serif", W = 640, H = 450;
    g.fillStyle = "#16181c"; g.fillRect(0, 0, W, H); g.textBaseline = "alphabetic"; g.textAlign = "left";
    const txt = (str, x, y, sz, col, w, al) => { g.font = (w || 400) + " " + sz + "px " + F; g.fillStyle = col || "rgba(255,255,255,.85)"; g.textAlign = al || "left"; g.fillText(str, x, y); g.textAlign = "left"; };
    const dim = "rgba(255,255,255,.55)";
    const box = (x, y, w, h) => { g.fillStyle = "rgba(255,255,255,.05)"; g.fillRect(x, y, w, h); g.strokeStyle = "rgba(255,255,255,.2)"; g.lineWidth = 1; g.strokeRect(x, y, w, h); };
    // 1) профил на силите
    const X0 = 40, XW = 370, Y0 = 28, PH = 190, lo = -10, hi = 50;
    const Yv = v => Y0 + PH - (cl(v, lo, hi) - lo) / (hi - lo) * PH, Xv = x => X0 + x * XW;
    box(X0, Y0, XW, PH); txt(T_(TX.prof), X0, Y0 - 6, 11, "rgba(255,255,255,.8)", 600);
    [0, 20, 40].forEach(v => { g.fillStyle = v === 0 ? "rgba(255,255,255,.3)" : "rgba(255,255,255,.1)"; g.fillRect(X0, Yv(v), XW, 1); txt(f(v, 0), X0 - 4, Yv(v) + 3.5, 9.5, dim, 400, "right"); });
    const Pc = x => d.PcA + (d.PcV - d.PcA) * x, dpi = P.sig * (P.pic - d.piif), back = d.Pif + dpi;
    // засенчване: Pc над „обратното налягане“ = филтрация, под = реабсорбция
    g.save(); g.beginPath(); g.rect(X0, Y0, XW, PH); g.clip();
    const N = 60;
    for (let i = 0; i < N; i++) {
      const xa = i / N, xb = (i + 1) / N, m = Pc((xa + xb) / 2) - back;
      g.fillStyle = m >= 0 ? "rgba(232,89,12,.38)" : "rgba(28,126,214,.4)";
      g.beginPath(); g.moveTo(Xv(xa), Yv(Pc(xa))); g.lineTo(Xv(xb), Yv(Pc(xb))); g.lineTo(Xv(xb), Yv(back)); g.lineTo(Xv(xa), Yv(back)); g.closePath(); g.fill();
    }
    const hl = (v, col, lw, dash) => { g.strokeStyle = col; g.lineWidth = lw; g.setLineDash(dash || []); g.beginPath(); g.moveTo(X0, Yv(v)); g.lineTo(X0 + XW, Yv(v)); g.stroke(); g.setLineDash([]); };
    hl(P.pic, C.pic, 1.8); hl(d.piif, C.piif, 1.4, [5, 3]); hl(d.Pif, C.pif, 1.6, [2, 3]); hl(back, "rgba(255,255,255,.55)", 1, [6, 3]);
    g.strokeStyle = C.pc; g.lineWidth = 2.6; g.beginPath(); g.moveTo(Xv(0), Yv(d.PcA)); g.lineTo(Xv(1), Yv(d.PcV)); g.stroke();
    g.restore();
    txt(T_(TX.art), X0 + 2, Y0 + PH + 12, 10, dim); txt(T_(TX.ven), X0 + XW, Y0 + PH + 12, 10, dim, 400, "right");
    txt(T_(TX.pc) + " " + f(d.PcA, 0) + " → " + f(d.PcV, 0), Xv(0.02), Yv(d.PcA) - 6, 10.5, C.pc, 700);
    txt(T_(TX.pic) + " " + f(P.pic, 0), X0 + XW - 4, Yv(P.pic) - 4, 10.5, C.pic, 700, "right");
    txt(T_(TX.piif) + " " + f(d.piif, 1), X0 + XW - 4, Yv(d.piif) + 12, 10.5, C.piif, 700, "right");
    txt(T_(TX.pif) + " " + f(d.Pif, 1), X0 + 4, Yv(d.Pif) + 12, 10.5, "#adb5bd", 700);
    txt(T_(TX.fil) + " " + f(d.NFPa, 0) + " mmHg", X0 + 8, Y0 + 14, 10.5, C.out, 700);
    txt(T_(TX.reab) + " " + f(d.NFPv, 0) + " mmHg", X0 + XW - 8, Y0 + 14, 10.5, "#74c0fc", 700, "right");
    // 2) лента Jv по сегменти + лимфа
    const by = 266, bh = 80; box(X0, by, XW, bh); txt(T_(TX.seg), X0, by - 6, 11, "rgba(255,255,255,.8)", 600);
    const mid = by + bh / 2, sc = 1.15, bw = XW / 5;
    g.fillStyle = "rgba(255,255,255,.25)"; g.fillRect(X0, mid, XW, 1);
    [["JvA", d.JvA], ["JvM", d.JvM], ["JvV", d.JvV], ["Jv", d.Jv], ["QL", d.QL]].forEach(([k, v], i) => {
      const x = X0 + i * bw + 14, w = bw - 28, h = cl(Math.abs(v) * sc, 0, 31), up = v >= 0;
      g.fillStyle = k === "QL" ? C.lym : up ? C.out : C.inn; g.fillRect(x, up ? mid - h : mid, w, Math.max(1, h));
      txt(f(v, 1), x + w / 2, up ? mid - h - 3 : mid + h + 11, 10.5, "#fff", 700, "center");
      const nm = k === "Jv" ? T_(TX.net) : k === "QL" ? T_(TX.lym) : k === "JvA" ? T_(TX.art) : k === "JvV" ? T_(TX.ven) : T_(TX.mid);
      txt(nm, x + w / 2, by + bh - 3, 9.5, dim, 400, "center");
    });
    // 3) Vif във времето
    const ty = 372, th = 56, h = S.h, n = h.length; box(X0, ty, XW, th); txt(T_(TX.tr), X0, ty - 6, 11, "rgba(255,255,255,.8)", 600);
    const vlo = 6, vhi = 30, Yt = v => ty + th - (cl(v, vlo, vhi) - vlo) / (vhi - vlo) * th;
    g.fillStyle = "rgba(255,255,255,.1)"; g.fillRect(X0, Yt(11), XW, 1); txt("11", X0 - 4, Yt(11) + 3.5, 9.5, dim, 400, "right");
    if (n > 1) { g.strokeStyle = C.out; g.lineWidth = 2; g.beginPath(); h.forEach((r, i) => { const x = X0 + XW - (n - 1 - i) / NX * XW; i ? g.lineTo(x, Yt(r.Vif)) : g.moveTo(x, Yt(r.Vif)); }); g.stroke(); }
    txt(f(s.Vif, 1) + " L  ·  " + f(S.t / 24, 1) + " " + T_(TX.days), X0 + XW - 4, ty + 13, 11, "#fff", 700, "right");
    // 4) комплайанс на интерстициума
    const cx = 450, cw = 170, cy = 28, ch = 190, pxlo = -8, pxhi = 10, vlo2 = 6, vhi2 = 45;
    const CX = v => cx + (cl(v, pxlo, pxhi) - pxlo) / (pxhi - pxlo) * cw, CY = v => cy + ch - (cl(v, vlo2, vhi2) - vlo2) / (vhi2 - vlo2) * ch;
    box(cx, cy, cw, ch); txt(T_(TX.comp), cx, cy - 6, 11, "rgba(255,255,255,.8)", 600);
    g.fillStyle = "rgba(232,89,12,.16)"; g.fillRect(CX(0), cy, cx + cw - CX(0), ch); txt(T_(TX.edz), cx + cw - 4, cy + 13, 10.5, C.out, 700, "right");
    g.fillStyle = "rgba(255,255,255,.3)"; g.fillRect(CX(0), cy, 1, ch);
    g.strokeStyle = "#e5e7eb"; g.lineWidth = 2; g.beginPath();
    for (let v = vlo2, i = 0; v <= vhi2; v += 0.25, i++) { const x = CX(M.pif(v, P)), y = CY(v); i ? g.lineTo(x, y) : g.moveTo(x, y); } g.stroke();
    [-5, 0, 5, 10].forEach(v => txt(f(v, 0), CX(v), cy + ch + 12, 9.5, dim, 400, "center"));
    txt("Pif, mmHg", cx + cw, cy + ch + 25, 9.5, dim, 400, "right"); txt(T_(TX.vol), cx - 2, cy - 17, 9.5, dim);
    [11, 20, 30, 40].forEach(v => txt(f(v, 0), cx + 3, CY(v) + 3.5, 9.5, dim));
    g.fillStyle = d.Pif > 0 ? C.out : "#fff"; g.strokeStyle = "#16181c"; g.lineWidth = 2; g.beginPath(); g.arc(CX(d.Pif), CY(s.Vif), 6, 0, 6.3); g.fill(); g.stroke();
    // 5) факторите на безопасност
    const sy = 268; box(cx, sy, cw, 160); txt(T_(TX.sf), cx, sy - 6, 11, "rgba(255,255,255,.8)", 600);
    [[d.sfC, 3, TX.sc, C.out], [d.sfL, 7, TX.sl, C.lym], [d.sfW, 7, TX.sw, C.piif]].forEach(([v, mx, nm, col], i) => {
      const y = sy + 26 + i * 44;
      txt(T_(nm), cx + 8, y - 8, 10.5, dim); g.fillStyle = "rgba(255,255,255,.1)"; g.fillRect(cx + 8, y, cw - 16, 12);
      g.fillStyle = col; g.fillRect(cx + 8, y, (cw - 16) * cl(v / mx, 0, 1), 12); txt(f(v, 1) + " / " + f(mx, 0), cx + cw - 8, y - 8, 10.5, "#fff", 700, "right");
    });
    txt("Σ " + f(d.sfT, 1) + " / 17", cx + cw / 2, sy + 154, 11, "#fff", 700, "center");
  }
  function stats() {
    const s = S.s, P = S.p, d = M.derived(s, P);
    return [[L("Интерстициален обем Vif", "Interstitial volume Vif"), f(s.Vif, 1) + " L"], [L("Pif", "Pif"), f(d.Pif, 1) + " mmHg"],
      [L("πif", "πif"), f(d.piif, 1) + " mmHg"], [L("Нетно налягане (арт. / вен. край)", "Net pressure (arterial / venous end)"), f(d.NFPa, 1) + " / " + f(d.NFPv, 1) + " mmHg"],
      [L("Нетна филтрация Jv", "Net filtration Jv"), f(d.Jv, 1) + " mL/min"], [L("Лимфен поток QL", "Lymph flow QL"), f(d.QL, 1) + " mL/min"],
      [L("Оток (свободна течност)", "Oedema (free fluid)"), f(d.edema, 1) + " L"], [L("Гел / лимфа / отмит белтък", "Gel / lymph / protein washout"), f(d.sfC, 1) + " / " + f(d.sfL, 1) + " / " + f(d.sfW, 1) + " mmHg"],
      [L("Средно Pc", "Mean Pc"), f(d.Pcm, 1) + " mmHg"], [L("Белтък в интерстициума", "Interstitial protein"), f(d.Cif, 1) + " g/dL"]].map(x => [T_(x[0]), x[1]]);
  }
  function note() {
    const s = S.s, P = S.p, d = M.derived(s, P);
    if (d.edema > 0.5) return T_(L("Оток: Pif мина над 0 — комплайнсът скача ×20 и течността се събира свободно; факторите на безопасност са изчерпани.", "Oedema: Pif rose above 0 — compliance jumps ×20 and fluid collects freely; the safety factors are used up."));
    if (P.Lmax < 5) return T_(L("Лимфният дренаж е блокиран: белтъкът и течността се трупат, πif расте и оттокът се развива бавно (дни до седмици).", "Lymph drainage is blocked: protein and fluid accumulate, πif rises and the oedema develops slowly (days to weeks)."));
    if (P.Pv > 14) return T_(L("Високо Pv вдига Pc по цялата дължина: реабсорбцията отслабва и лимфата, гелът и отмитият белтък поемат излишъка.", "High Pv raises Pc along the whole length: reabsorption weakens and lymph, gel and protein washout take up the excess."));
    if (P.pic < 20) return T_(L("Ниският πc свива обратното налягане: венозният край не реабсорбира, течността остава навън.", "A low πc lowers the back-pressure: the venous end no longer reabsorbs and fluid stays outside."));
    if (P.Kf > 9 || P.sig < 1) return T_(L("Пропускливата стена увеличава филтрацията и пропуска белтък — πif не пази срещу отока.", "A leaky wall increases filtration and lets protein through — πif no longer protects against oedema."));
    return T_(L("Норма: +13 mmHg навън в артериалния край, −7 навътре във венозния; малкият излишък (2 mL/min) се връща с лимфата.", "Normal: +13 mmHg outward at the arterial end, −7 inward at the venous end; the small surplus (2 mL/min) returns with the lymph."));
  }
  /*GEN:BEGIN*/
const tests=[
 {q:L("Колко е Pc на артериалния и на венозния край (G&H)?","What is Pc at the arterial and venous ends (G&H)?"),
  opts:[L("≈93 и ≈8 mmHg","≈93 and ≈8 mmHg"),L("≈30 и ≈10 mmHg","≈30 and ≈10 mmHg"),L("≈17 и ≈17 mmHg","≈17 and ≈17 mmHg"),L("≈45 и ≈30 mmHg","≈45 and ≈30 mmHg")],a:1,lvl:"R",stg:2,
  why:[L("Това са средното артериално и венозното налягане, не капилярното.","These are the mean arterial and venous pressures, not capillary pressure."),
   L("Вярно: артериолата сваля налягането до ≈30, а към венулата то пада до ≈10 mmHg.","Correct: the arteriole lowers pressure to ≈30, and it falls to ≈10 mmHg towards the venule."),
   L("17,3 mmHg е само средното функционално Pc.","17.3 mmHg is only the mean functional Pc."),
   L("Така е при венозно 28 mmHg (сърдечна недостатъчност), не в норма.","This occurs at a venous pressure of 28 mmHg (heart failure), not normally.")],
  expl:L("Най-голямото съпротивление е артериолата.","The arteriole is the largest resistance.")},
 {q:L("Какво създава онкотичното налягане на плазмата (≈28 mmHg)?","What creates plasma oncotic pressure (≈28 mmHg)?"),
  opts:[L("Na⁺ и Cl⁻","Na⁺ and Cl⁻"),L("Глюкозата и уреята","Glucose and urea"),L("Белтъците, главно албуминът, + ефектът на Донан","Proteins, mainly albumin, + the Donnan effect"),L("Еритроцитите","Red cells")],a:2,lvl:"R",stg:3,
  why:[L("Na⁺ и Cl⁻ минават свободно през цепките и не създават ефективно налягане.","Na⁺ and Cl⁻ pass freely through the clefts and exert no effective pressure."),
   L("Малките молекули минават свободно и са еднакви от двете страни.","Small molecules pass freely and are equal on both sides."),
   L("Вярно: белтъците дават ≈19 mmHg, а задържаните катиони (Донан) — още ≈9.","Correct: proteins give ≈19 mmHg and the retained cations (Donnan) add ≈9."),
   L("Еритроцитите са суспендирани клетки, а не разтворени молекули.","Red cells are suspended cells, not dissolved molecules.")],
  expl:L("Албуминът дава ≈80 % от πc.","Albumin provides ≈80% of πc.")},
 {q:L("Pc 30, Pif −3, πc 28, πif 8 mmHg, σ = 1. Колко е нетното налягане?","Pc 30, Pif −3, πc 28, πif 8 mmHg, σ = 1. What is the net pressure?"),
  opts:[L("+41 mmHg навън","+41 mmHg outward"),L("+0,3 mmHg навън","+0.3 mmHg outward"),L("−7 mmHg навътре","−7 mmHg inward"),L("+13 mmHg навън","+13 mmHg outward")],a:3,lvl:"U",stg:4,
  why:[L("41 е сборът само на силите навън; не е извадено πc 28.","41 is only the sum of the outward forces; πc 28 has not been subtracted."),
   L("+0,3 mmHg е при средното Pc 17,3, не при 30.","+0.3 mmHg is at the mean Pc of 17.3, not at 30."),
   L("−7 mmHg е на венозния край, където Pc ≈10.","−7 mmHg applies at the venous end, where Pc ≈10."),
   L("Вярно: (30 + 3) − (28 − 8) = +13 mmHg → филтрация.","Correct: (30 + 3) − (28 − 8) = +13 mmHg → filtration.")],
  expl:L("Нетно = (Pc − Pif) − σ(πc − πif).","Net = (Pc − Pif) − σ(πc − πif).")},
 {q:L("Защо Pif в рехавата подкожна тъкан е ≈ −3 mmHg?","Why is Pif in loose subcutaneous tissue ≈ −3 mmHg?"),
  opts:[L("Атмосферното налягане притиска кожата","Atmospheric pressure compresses the skin"),L("Лимфните съдове непрекъснато изпомпват течност","Lymphatics continuously pump fluid away"),L("Клетките изсмукват вода осмотично","Cells draw water osmotically"),L("Капилярите нетно реабсорбират","Capillaries reabsorb on balance")],a:1,lvl:"U",stg:5,
  why:[L("Атмосферното налягане е нулата и не създава отрицателно налягане.","Atmospheric pressure is the zero and creates no negative pressure."),
   L("Вярно: лимфната помпа отвежда течността и поддържа леко засмукване в гела.","Correct: the lymphatic pump removes fluid and keeps a slight suction in the gel."),
   L("Обмяната с клетките е осмотично балансирана.","Exchange with cells is osmotically balanced."),
   L("Нетно капилярите филтрират (+0,3 mmHg), иначе нямаше да има лимфа.","On balance capillaries filter (+0.3 mmHg), otherwise there would be no lymph.")],
  expl:L("При Pif ≈ −6 mmHg лимфата почти спира.","At Pif ≈ −6 mmHg lymph flow almost stops.")},
 {q:L("Мъж на 68 г. с дясна сърдечна недостатъчност: издути шийни вени, отоци на глезените с ямка. Коя сила е променена първично?","A 68-year-old man with right heart failure: distended neck veins, pitting ankle oedema. Which force changed first?"),
  opts:[L("Pc ↑ — венозното налягане се предава назад","Pc ↑ — venous pressure is transmitted back"),"πc ↓","Kf ↑","Pif ↓"],a:0,lvl:"A",stg:7,
  why:[L("Вярно: посткапилярното съпротивление е малко; в модела Pv 28 → средно Pc 35.","Correct: post-capillary resistance is small; in the model Pv 28 → mean Pc 35."),
   L("πc може да спадне по-късно, но не е първичната причина.","πc may fall later, but it is not the primary cause."),
   L("Венозният застой не мени пропускливостта на стената.","Venous congestion does not change wall permeability."),
   L("Pif се покачва над 0 — това е следствие, не причина.","Pif rises above 0 — a consequence, not a cause.")],
  expl:L("Pv 28 изчерпва ≈17,8 mmHg безопасност → ≈5,5 L оток.","Pv 28 exhausts ≈17.8 mmHg of safety → ≈5.5 L of oedema.")},
 {q:L("Дете с нефротичен синдром: албумин 15 g/L, подпухнали клепачи, генерализирани отоци. Какво става в капиляра?","A child with nephrotic syndrome: albumin 15 g/L, puffy eyelids, generalised oedema. What happens in the capillary?"),
  opts:[L("Pc се покачва","Pc rises"),L("Лимфата спира","Lymph flow stops"),L("Венозният край почти спира да реабсорбира","The venous end almost stops reabsorbing"),L("σ за албумина пада до 0","σ for albumin falls to 0")],a:2,lvl:"A",stg:4,
  why:[L("Pc е нормално; променена е силата, която задържа водата.","Pc is normal; the force that holds water in has changed."),
   L("Лимфата расте ≈23 пъти, но не стига.","Lymph flow rises ≈23-fold, but it is not enough."),
   L("Вярно: при πc 10 нетното на венозния край е ≈ −0,4 вместо −7 mmHg.","Correct: at πc 10 the venous-end net pressure is ≈ −0.4 instead of −7 mmHg."),
   L("Белтъкът се губи през гломерулите; в системните капиляри σ остава висок.","Protein is lost through the glomeruli; in systemic capillaries σ stays high.")],
  expl:L("Ниско πc + задръжка на Na⁺ → генерализиран оток.","Low πc + Na⁺ retention → generalised oedema.")},
 {q:L("Ужилване от пчела: за минути зачервяване и плътен оток на ръката. Кой механизъм е водещ?","Bee sting: within minutes redness and firm swelling of the hand. What is the main mechanism?"),
  opts:[L("Венозна обструкция","Venous obstruction"),L("Хистамин: артериолите се разширяват, Kf ↑, σ ↓","Histamine: arterioles dilate, Kf ↑, σ ↓"),L("Загуба на албумин с урината","Albumin loss in urine"),L("Блок на лимфните съдове","Lymphatic block")],a:1,lvl:"A",stg:3,
  why:[L("Ужилването не запушва вените.","A sting does not obstruct the veins."),
   L("Вярно: Pc се покачва (≈36 mmHg), белтъкът излиза и πif не пада.","Correct: Pc rises (≈36 mmHg), protein escapes and πif does not fall."),
   L("Протеинурията дава бавен, генерализиран оток.","Proteinuria causes slow, generalised oedema."),
   L("Лимфата расте; лимфедемът се развива за седмици.","Lymph flow rises; lymphoedema develops over weeks.")],
  expl:L("Възпалителният оток губи „измиването на белтъка“.","Inflammatory oedema loses protein washdown.")},
 {q:L("Жена 8 месеца след мастектомия с аксиларна дисекция: ръката е подута, кожата задебелява. Какво се очаква?","A woman 8 months after mastectomy with axillary dissection: the arm is swollen and the skin thickens. What is expected?"),
  opts:[L("πif ↑ — белтъкът се натрупва","πif ↑ — protein accumulates"),L("πif ↓ — белтъкът се измива","πif ↓ — protein is washed out"),L("Pif остава −3 mmHg","Pif stays at −3 mmHg"),L("Течността е без белтък","The fluid is protein-free")],a:0,lvl:"A",stg:6,
  why:[L("Вярно: лимфата е единственият път на белтъка обратно; в модела πif 8 → ≈12 mmHg.","Correct: lymph is the only route for protein back; in the model πif 8 → ≈12 mmHg."),
   L("Измиването иска повече лимфа, а тук тя е намалена.","Washdown needs more lymph, which here is reduced."),
   L("При оток Pif става положително (≈ +0,9 mmHg).","With oedema Pif turns positive (≈ +0.9 mmHg)."),
   L("Отокът е богат на белтък, затова тъканта фиброзира.","The oedema is protein-rich, so the tissue becomes fibrotic.")],
  expl:L("Лимфедемът е бавен и богат на белтък.","Lymphoedema is slow and protein-rich.")},
 {q:L("Кое НЕ е фактор на безопасност срещу оток (общо ≈17 mmHg)?","Which is NOT a safety factor against oedema (≈17 mmHg in total)?"),
  opts:[L("Нисък комплайанс при Pif < 0","Low compliance at Pif < 0"),L("Засилване на лимфния поток","Increased lymph flow"),L("Измиване на белтъка от интерстициума","Washdown of interstitial protein"),L("Покачване на πc от бъбреците","A rise in πc driven by the kidneys")],a:3,lvl:"R",stg:7,
  why:[L("Фактор е (≈3 mmHg): малко течност бързо вдига Pif.","It is a factor (≈3 mmHg): a little fluid quickly raises Pif."),
   L("Фактор е (≈7 mmHg): лимфата расте 10–50 пъти.","It is a factor (≈7 mmHg): lymph flow rises 10–50-fold."),
   L("Фактор е (≈7 mmHg): повече лимфа сваля πif.","It is a factor (≈7 mmHg): more lymph lowers πif."),
   L("Вярно: бъбреците не покачват πc; при задръжка на вода то по-скоро пада.","Correct: the kidneys do not raise πc; with water retention it tends to fall.")],
  expl:L("3 + 7 + 7 ≈ 17 mmHg (G&H гл. 25).","3 + 7 + 7 ≈ 17 mmHg (G&H ch. 25).")},
 {q:L("Какво става, когато Pif мине над 0 mmHg?","What happens when Pif rises above 0 mmHg?"),
  opts:[L("Комплайансът рязко расте и се трупа свободна течност","Compliance rises sharply and free fluid accumulates"),L("Лимфата спира","Lymph flow stops"),L("Филтрацията спира напълно","Filtration stops completely"),L("Гелът става по-твърд","The gel becomes stiffer")],a:0,lvl:"U",stg:5,
  why:[L("Вярно: гелът не задържа течността; в модела комплайансът скача от 0,35 на 8 L/mmHg.","Correct: the gel no longer holds the fluid; in the model compliance jumps from 0.35 to 8 L/mmHg."),
   L("Лимфата е почти максимална (≈20×), а не спира.","Lymph flow is near maximal (≈20×); it does not stop."),
   L("Филтрацията продължава, докато лимфата я изравни.","Filtration continues until lymph flow matches it."),
   L("Обратно: тъканта става по-разтеглива.","The opposite: the tissue becomes more distensible.")],
  expl:L("Pif ≈ 0 е прагът на отока (G&H фиг. 25-8).","Pif ≈ 0 is the oedema threshold (G&H fig. 25-8).")},
 {q:L("Кръвоизлив: артериолите се свиват, венозното налягане пада. Накъде тече течността в капилярите?","Haemorrhage: arterioles constrict, venous pressure falls. Which way does capillary fluid move?"),
  opts:[L("Навън — повече филтрация","Outward — more filtration"),L("Само към лимфата","Only into lymph"),L("Не тече","It does not move"),L("Навътре — автотрансфузия","Inward — autotransfusion")],a:3,lvl:"A",stg:4,
  why:[L("Pc пада, затова филтрацията намалява.","Pc falls, so filtration decreases."),
   L("Лимфата намалява, защото Pif пада.","Lymph flow falls because Pif falls."),
   L("Балансът се измества, но потокът не спира.","The balance shifts, but flow does not stop."),
   L("Вярно: при Pv 0 нетното Jv е ≈ −42 mL/min в първите минути.","Correct: at Pv 0 net Jv is ≈ −42 mL/min in the first minutes.")],
  expl:L("Ниско Pc при същото πc → реабсорбция.","Low Pc with the same πc → reabsorption.")},
 {q:L("Kf расте 4,5 пъти, σ = 1, наляганията са нормални. Какво следва?","Kf rises 4.5-fold, σ = 1, pressures are normal. What follows?"),
  opts:[L("Тежък оток","Severe oedema"),L("Обезводняване на тъканта","Tissue dehydration"),L("Почти нищо — Kf усилва малък дисбаланс (+0,3 mmHg)","Almost nothing — Kf amplifies a small imbalance (+0.3 mmHg)"),L("Лимфата спира","Lymph flow stops")],a:2,lvl:"U",stg:3,
  why:[L("Kf не създава сила; без промяна в наляганията или в σ отокът не тръгва.","Kf creates no force; without a change in pressures or σ oedema does not start."),
   L("Посоката остава филтрация.","The direction remains filtration."),
   L("Вярно: в модела Vif расте само 11 → 11,3 L и Pif остава отрицателно.","Correct: in the model Vif rises only 11 → 11.3 L and Pif stays negative."),
   L("Лимфата расте ×3,9, за да отведе малко повече течност.","Lymph flow rises ×3.9 to carry a little more fluid.")],
  expl:L("Kf определя колко, наляганията — накъде.","Kf sets how much; the pressures set which way.")},
];
const EXP=[
 {q:L("Венозното налягане става 20 mmHg. Има ли оток след стабилизиране?","Venous pressure becomes 20 mmHg. Is there oedema once it settles?"),
  opts:[L("Да — масивен оток","Yes — massive oedema"),L("Не: Pif ≈ −1,3, лимфата ×8,5, πif ≈1,2 mmHg","No: Pif ≈ −1.3, lymph ×8.5, πif ≈1.2 mmHg"),L("Интерстициумът се обезводнява","The interstitium dehydrates")],a:1,set:{"pre": "norm", "sl": {"Pv": 20}},
  expl:L("Изразходвани ≈10,7 от 17 mmHg: измиване 6,8 + лимфа 2,2 + комплайанс 1,7.","≈10.7 of 17 mmHg used: washdown 6.8 + lymph 2.2 + compliance 1.7.")},
 {q:L("Сърдечна недостатъчност (Pv 28). Какво става с реабсорбцията на венозния край?","Heart failure (Pv 28). What happens to reabsorption at the venous end?"),
  opts:[L("Изчезва: нетното става ≈ +1,3 mmHg и целият капиляр филтрира","It disappears: the net pressure becomes ≈ +1.3 mmHg and the whole capillary filters"),L("Засилва се","It increases"),L("Не се променя","It does not change")],a:0,set:{"pre": "hf"},
  expl:L("Средно Pc ≈35; изразходвани ≈17,8 mmHg, Pif +0,7, оток ≈5,5 L (≈2 L още в първия час).","Mean Pc ≈35; ≈17.8 mmHg used, Pif +0.7, oedema ≈5.5 L (≈2 L in the first hour).")},
 {q:L("Хипоалбуминемия (πc 10). Колко е нетното налягане на венозния край?","Hypoalbuminaemia (πc 10). What is the net pressure at the venous end?"),
  opts:[L("−7 mmHg, както в норма","−7 mmHg, as normal"),"+13 mmHg",L("≈ −0,4 mmHg: реабсорбцията почти изчезва","≈ −0.4 mmHg: reabsorption almost disappears")],a:2,set:{"pre": "neph"},
  expl:L("Лимфа ×23, πif ≈0,2 — не стига: оток ≈5,2 L.","Lymph ×23, πif ≈0.2 — not enough: oedema ≈5.2 L.")},
 {q:L("Възпаление. Колко белтък има в отока в сравнение със сърдечната недостатъчност?","Inflammation. How much protein is in the oedema compared with heart failure?"),
  opts:[L("≈15 пъти повече (≈3 g/dL, πif ≈8)","≈15 times more (≈3 g/dL, πif ≈8)"),L("Почти толкова (≈0,2 g/dL)","About the same (≈0.2 g/dL)"),L("Няма белтък","No protein")],a:0,set:{"pre": "infl"},
  expl:L("Белтъкът изтича ×23 (≈83 g/h) и измиването не работи; при недостатъчност — ≈0,2 g/dL.","Protein leaks ×23 (≈83 g/h) and washdown fails; in heart failure ≈0.2 g/dL.")},
 {q:L("Лимфедем (Lmax 1,2 mL/min). Как се развива отокът?","Lymphoedema (Lmax 1.2 mL/min). How does the oedema develop?"),
  opts:[L("За минути, беден на белтък","Within minutes, protein-poor"),L("Няма оток","No oedema"),L("Бавно (седмици), богат на белтък: πif ≈12","Slowly (weeks), protein-rich: πif ≈12")],a:2,set:{"pre": "lymph"},
  expl:L("10-и ден ≈2,3 L, накрая ≈7 L; πif 8 → 11,8.","Day 10 ≈2.3 L, finally ≈7 L; πif 8 → 11.8.")},
];
const gl=[
 {t:L("Сили на Starling","Starling forces"),re:"сил[а-я]* на (?:Starling|Старлинг)",d:L("Pc и πif изтласкват, πc (и Pif > 0) задържат: нетно = (Pc − Pif) − σ(πc − πif).","Pc and πif push out, πc (and Pif > 0) hold in: net = (Pc − Pif) − σ(πc − πif).")},
 {t:L("Капилярно налягане","Capillary pressure"),re:"капилярн[а-я]* (?:хидростатичн[а-я]* )?налягане",d:L("Pc ≈30 → ≈10 mmHg по дължината; средно функционално 17,3.","Pc ≈30 → ≈10 mmHg along the vessel; mean functional 17.3.")},
 {t:L("Онкотично налягане","Oncotic pressure"),re:"онкотичн[а-я]*|колоидно-осмотичн[а-я]*",d:L("Налягане на белтъците, които не минават стената: πc ≈28, πif ≈8 mmHg.","Pressure of proteins that cannot cross the wall: πc ≈28, πif ≈8 mmHg.")},
 {t:L("Интерстициално налягане","Interstitial pressure"),re:"интерстициалн[а-я]* (?:хидростатичн[а-я]* )?налягане",d:L("Pif ≈ −3 mmHg в рехавата тъкан (лимфата го поддържа); над 0 — оток.","Pif ≈ −3 mmHg in loose tissue (kept by lymph); above 0 — oedema.")},
 {t:L("Коефициент на филтрация","Filtration coefficient"),re:"коефициент[а-я]* на филтрация",d:L("Kf = площ × хидравлична пропускливост; ≈6,67 mL/min/mmHg за тялото.","Kf = area × hydraulic conductivity; ≈6.67 mL/min/mmHg for the body.")},
 {t:L("Коефициент на отражение","Reflection coefficient"),re:"коефициент[а-я]* на отражение",d:L("σ: 1 — белтъкът се отразява, 0 — минава; пада при възпаление.","σ: 1 — protein is reflected, 0 — it passes; falls in inflammation.")},
 {t:L("Гликокаликс","Glycocalyx"),re:"гликокаликс[а-я]*",d:L("Протеогликанов слой по лумена на ендотела; спира албумина пред цепките.","Proteoglycan layer on the endothelial lumen; holds albumin back from the clefts.")},
 {t:L("Междуклетъчна цепка","Intercellular cleft"),re:"междуклетъчн[а-я]* цепк[а-я]*",d:L("Процеп ≈6–7 nm между ендотелните клетки; пътят на водата.","A ≈6–7 nm gap between endothelial cells; the route for water.")},
 {t:L("Лимфен капиляр","Lymphatic capillary"),re:"лимфн[а-я]* капиляр[а-я]*",d:L("Сляп съд със застъпени клапи и закотвящи нишки; колекторите с клапи помпат.","Blind vessel with overlapping flap valves and anchoring filaments; valved collectors pump.")},
 {t:L("Фактори на безопасност","Safety factors"),re:"фактор[а-я]* на безопасност",d:L("≈17 mmHg: комплайанс (≈3), ↑ лимфа (≈7), измиване на белтъка (≈7).","≈17 mmHg: compliance (≈3), ↑ lymph (≈7), protein washdown (≈7).")},
 {t:L("Оток с ямка","Pitting oedema"),re:"оток[а-я]* с ямка|ямкообразуващ[а-я]* оток[а-я]*",d:L("Свободна течност при Pif > 0; натискът оставя ямка. Без ямка — при клетъчен оток или фиброза.","Free fluid at Pif > 0; pressure leaves a pit. Non-pitting with cell swelling or fibrosis.")},
 {t:L("Лимфедем","Lymphoedema"),re:"лимфедем[а-я]*",d:L("Оток при недостатъчен лимфен отток; белтъкът се трупа и тъканта фиброзира.","Oedema from poor lymph drainage; protein accumulates and the tissue becomes fibrotic.")},
];
/*GEN:END*/
  const EXPV = EXP;

  function view(main) {
    HID = HID0(); reset(M.params0());
    const cfg = {
      key: ID, h2: L("Микроциркулация — сили на Starling", "Microcirculation — Starling forces"),
      lead: L("Налягането в капиляра избутва течност навън, онкотичното я връща; лимфата отвежда излишъка. Вдигни Pv, свали πc, отвори стената или блокирай лимфата и гледай как факторите на безопасност свършват и се появява оток.", "Capillary pressure pushes fluid out, oncotic pressure pulls it back; the lymph carries off the surplus. Raise Pv, lower πc, open the wall or block the lymph and watch the safety factors run out and oedema appear."),
      ch: 450, cw: 640, speed: 1, dtmax: 0.1, hmax: 600, recdt: 1, sl: SL.map(o => Object.assign({}, o, o.unit ? { unit: T_(o.unit) } : {})), pre: PRE, exp: EXPV,
      ev: Object.fromEntries(Object.entries(EV).map(([k, v]) => [k, { l: T_(v.l), f: v.f }])),
      init: p => reset(p),
      step(s, p, dt) {
        if (!(dt > 0)) return; S.p = full(p); const dh = dt * HID.ts; S.s = Object.assign(s, M.step(s, S.p, dh)); S.t += dh;
        S.ha += dh; if (S.ha >= 0.3 * HID.ts) { S.ha = 0; const d = M.derived(S.s, S.p); S.h.push({ Vif: S.s.Vif, Pif: d.Pif }); if (S.h.length > NX) S.h.shift(); }
      },
      rec: () => [S.t, S.s.Vif],
      calc: () => null, stats: () => stats(), note: () => note(), draw, plots: [],
      legend: `<span><i style="background:${C.pc}"></i>${T_(L("Pc (капилярно)", "Pc (capillary)"))}</span><span><i style="background:${C.pic}"></i>πc</span><span><i style="background:${C.piif}"></i>πif</span><span><i style="background:${C.pif}"></i>Pif</span><span><i style="background:${C.out}"></i>${T_(L("филтрация навън", "filtration outward"))}</span><span><i style="background:${C.inn}"></i>${T_(L("реабсорбция навътре", "reabsorption inward"))}</span><span><i style="background:${C.lym}"></i>${T_(L("лимфа", "lymph"))}</span>`
    };
    mkSim(main, cfg);
    HIDDEN.forEach(k => { const b = main.querySelector('[data-ev="' + k + '"]'); if (b) b.remove(); });
    const card = main.querySelector(".card");
    if (!(window.SEC3D && SEC3D[ID]) || !card) return;
    const box = document.createElement("div");
    box.innerHTML = typeof wrap3D === "function" ? wrap3D("w3" + ID, innerWidth <= 700 ? Math.min(460, Math.round(innerHeight * 0.62)) : 460) : `<div id="w3${ID}" style="height:460px"></div>`;
    const w3 = box.firstElementChild; card.parentNode.insertBefore(w3, card);
    const get = () => Object.assign({}, S.s, M.derived(S.s, S.p), { p: S.p, t: S.t });
    try { const stop = SEC3D[ID].mount(w3, get); if (typeof stop === "function") (window.__cleanups = window.__cleanups || []).push(stop); } catch (e) { console.error(e); }
  }
  if (typeof STAGES !== "undefined") delete STAGES[ID];
  zRegister(ID, { name: L("Микроциркулация — сили на Starling", "Microcirculation — Starling forces"), view, tests, exp: EXPV, gl, en: EN });
})();
