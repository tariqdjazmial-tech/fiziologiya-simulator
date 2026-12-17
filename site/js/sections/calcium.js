/* ===== calcium: Калциева и фосфатна хомеостаза — PTH, витамин D, калцитонин — модел, изглед, тест (надградена тема) =====
   Спецификация: design/topics/calcium/spec.json. Източници: Guyton & Hall гл. 80, KDIGO, Endocrine Society.
   Модел: общ Ca (tCa), фосфат, PTH, калцитриол, калцитонин, FGF23, остеокласти; време в ДНИ; 1 s = 0,5 ден. */
(function () {
  "use strict";
  const ID = "calcium";
  // ---------- МОДЕЛ (чист JS; тест: node design/tools/spec-test.mjs calcium) ----------
const cl=(x,a,b)=>Math.max(a,Math.min(b,x));
const M={
params0:()=>({pt:100,vd:100,intake:1000,kid:100,pH:7.4,
 Pin:1200,alb:40,thz:0,loop:0,eq:1,inf0:0,cit0:0,ivCa:4.65,
 PTH0:3.5,SP:1.10,w:0.04,smin:0.03,D0:100,c25n:75,Kc25:20,CT0:5,P0:1.02,
 Vca:28,Vp:20,GFR0:0.125,TmP0:0.11,abs0:8.75,sec0:6.25,B0:12.5,kf:0.5,
 adn:0.12,unc:0.15,Ke:1,wsA:0.5,Ka:25,tP:0.003,tD:0.5,tF:2,tOC:4,tA:1,tCT:0.01,tInf:0.02,tCit:0.03}),
base(p){return {tCa:2.4,P:p.P0,PTH:p.PTH0,D:p.D0,CT:p.CT0,FGF:1,OC:1,PTHa:1,Bc:0,inf:0,cit:0}},
init(p){let s=M.base(p);
 if(p.eq){const q=Object.assign({},p,{pH:7.4});for(let i=0;i<8000;i++)s=M.step(s,q,0.05);s.Bc=0}
 s.inf=p.inf0;s.cit=p.cit0;return s},
core(s,p){
 const P=Math.max(0.1,s.P),kid=cl(p.kid/100,0.03,1.5),Pr=P/p.P0,Dr=cl(s.D/p.D0,0,4),PTHr=cl(s.PTH/p.PTH0,0,30),eP=(1+p.Ke)*PTHr/(PTHr+p.Ke),FGFr=Math.max(0,s.FGF);
 // свързване с албумин ↑ при алкалоза (≈ −0,05 mmol/L йонизиран на +0,1 pH); комплекси с цитрат, HCO₃⁻, фосфат
 const fb=cl(0.4*(p.alb/40)*(1+0.52*(p.pH-7.4)),0.05,0.7),fc=0.08+0.02*Pr+s.cit,fion=Math.max(0.05,1-fb-fc);
 const Ca=Math.max(0.2,s.tCa*fion),UF=s.tCa*(1-fb);
 // околощитовидна жлеза: CaSR → стръмна обърната сигмоида; аденом (pt>100) мести зададената точка надясно
 const SP=p.SP+(p.pt>100?p.adn*Math.log(p.pt/100):0);
 const lA=p.pt>100?Math.log(p.pt/100):0,wA=p.w*(1+p.wsA*lA),sig=c=>p.smin+(1-p.smin)/(1+Math.exp((c-SP)/wA)),sig0=p.smin+(1-p.smin)/(1+Math.exp((1.2-p.SP)/p.w));
 const occ=1/(1+Math.exp(-(Ca-SP)/wA));
 const pthT=p.PTH0*(p.pt/100)*sig(Ca)/sig0*Math.pow(Pr,0.3)/(0.6+0.4*Math.min(Dr,3));
 // калцитонин (C-клетки): расте стръмно при висок Ca²⁺; слабо потиска остеокластите
 const CTt=p.CT0*Math.pow(Ca/1.2,8),fCT=1/(1+0.01*Math.max(0,s.CT/p.CT0-1));
 // витамин D: 25(OH)D → 1α-хидроксилаза (проксимален тубул) ⊕PTH, ⊕нисък фосфат, ⊖FGF23
 const c25=p.c25n*p.vd/100,sub=(c25/(c25+p.Kc25))/(p.c25n/(p.c25n+p.Kc25));
 const hyd=Math.pow(kid,0.8)*(0.35+0.65*eP)/Math.sqrt(Pr)/(0.8+0.2*FGFr);
 const Dt=p.D0*sub*hyd;
 const FGFt=Math.pow(Pr,1.5)*Math.sqrt(Math.max(0.05,Dr))/Math.sqrt(kid);
 // черво: активен трансцелуларен (TRPV6–калбиндин–PMCA1b ∝ калцитриол) + пасивен парацелуларен
 const I=p.intake/40,trpv6=Math.min(Dr,3);
 const absCa=p.abs0*(0.7*trpv6*(I/(I+p.Ka))/(25/(25+p.Ka))+0.3*I/25),secCa=p.sec0*(0.25+0.75*Ca/1.2);
 // кост: остеокласти (бавно, RANKL ∝ PTH, калцитриол) + бърз PTH-зависим обмен (затихва за ≈1 ден); минерализация ∝ остеобласти·√(Ca·P)
 const OCt=(0.3+0.7*Math.pow(eP,1.2))*(0.8+0.2*Math.min(Dr,3));
 const res=Math.max(0,p.B0*(s.OC+p.kf*(eP-s.PTHa))*fCT);
 const CaP=Ca*P,mn=Math.min(1,Math.sqrt(CaP/(1.2*p.P0))),dep=p.B0*Math.max(0,s.OC)*mn*(1-p.unc*Math.max(0,eP-1));
 // бъбрек: филтрира се ултрафилтруемият Ca (йонизиран + комплекси); FE ↓ от PTH (дистален тубул, TRPV5), ↑ от Ca²⁺ (CaSR в дебелия асцендентен клон)
 const gfr=p.GFR0*kid,filt=gfr*1440*UF,FE0=2.5/(180*1.44);
 const reab=(1+1.2*eP)/2.2,diu=(p.thz?0.6:1)*(p.loop?2.5:1);
 const FECa=Math.min(0.6,FE0/reab*Math.pow(Ca/1.2,3)*diu/Math.sqrt(kid)),uCa=filt*FECa;
 // фосфат: праг/Tm ≈0,1 mmol/min (G&H); PTH и FGF23 махат NaPi-IIa → Tm ↓
 const Pin=p.Pin/31,absP=Pin*(0.5+0.15*Math.min(Dr,3));
 const TmP=p.TmP0*kid/(0.25+0.75*eP)/(0.8+0.2*FGFr),xP=gfr*P-TmP,uP=1440*0.5*(xP+Math.sqrt(xP*xP+2.5e-5));
 const ivR=Math.max(0,s.inf)/p.tInf;
 const net=absCa-secCa+res-dep-uCa+ivR,netP=absP+0.6*(res-dep)-uP;
 return {Ca,fion,occ,eP,pthT,CTt,c25,hyd,Dt,FGFt,OCt,trpv6,absCa,secCa,fabs:100*absCa/Math.max(0.1,I),res,dep,bal:dep-res,
  reab,FECa:100*FECa,uCa,absP,TmP,uP,CaP,gfr:gfr*1000,ivR,net,netP,tCamg:s.tCa*4.008,
  exc:Math.pow(1.2/Ca,3)}},
// за getState: само имената от spec.derived (core държи и вътрешните цели)
derived(s,p){const d=M.core(s,p),o={};for(const k of M.OUT)o[k]=d[k];return o},
OUT:["Ca","fion","occ","eP","pthT","c25","hyd","trpv6","absCa","fabs","res","dep","bal","reab","FECa","uCa","absP","TmP","uP","CaP","gfr","net","exc"],
step(s,p,dt){const d=M.core(s,p),r=t=>1-Math.exp(-dt/t),dI=Math.max(0,s.inf)*r(p.tInf);
 return {tCa:cl(s.tCa+((d.net-d.ivR)*dt+dI)/p.Vca,0.8,5),P:cl(s.P+d.netP/p.Vp*dt,0.1,6),
  PTH:s.PTH+(d.pthT-s.PTH)*r(p.tP),D:s.D+(d.Dt-s.D)*r(p.tD),CT:s.CT+(d.CTt-s.CT)*r(p.tCT),
  FGF:s.FGF+(d.FGFt-s.FGF)*r(p.tF),OC:s.OC+(d.OCt-s.OC)*r(p.tOC),PTHa:s.PTHa+(d.eP-s.PTHa)*r(p.tA),
  Bc:s.Bc+0.04*d.bal*dt,inf:s.inf-dI,cit:s.cit*(1-r(p.tCit))}}};

  (window.__M = window.__M || {})[ID] = M;
  if (typeof zRegister !== "function") return;                           // в Node спираме тук
  const T_ = x => (window.T ? window.T(x) : x), EN = (window.__EN = window.__EN || {}), L = (bg, en) => { if (en) EN[bg] = en; return bg; };
  const f = (v, d) => (Number.isFinite(v) ? (typeof fmt === "function" ? fmt(v, d) : v.toFixed(d)) : "—").replace("-", "−");
  const C = { ca: "#74c0fc", pth: "#9c36b5", d3: "#4c6ef5", ph: "#f06595", ct: "#e8590c", red: "#e03131", grey: "#868e96", bone: "#b8aea6", org: "#c0705a" };

  // ---------- СЪСТОЯНИЕ ----------
  const S = (window.__S = window.__S || {})[ID] = { p: M.params0(), s: null, t: 0 };
  S.s = M.init(S.p);
  let START = {};                         // начални условия (eq) на избрания пресет; не са плъзгачи
  const mkPre = (n, set, info, init) => { const o = { n, info }; Object.defineProperty(o, "set", { enumerable: true, get() { START = init || {}; return set; } }); return o; };
  const PRE = {
    norm: mkPre(L("Здрав човек", "Healthy person"), {}, L("Ca²⁺ 1,20 (общ 2,40), PTH 3,5, калцитриол 100, фосфат 1,02. Натисни „Цитрат“.", "Ca²⁺ 1.20 (total 2.40), PTH 3.5, calcitriol 100, phosphate 1.02. Press 'Citrate'.")),
    hpt: mkPre(L("Първичен хиперпаратиреоидизъм", "Primary hyperparathyroidism"), { pt: 400 }, L("Аденом: Ca²⁺ 1,47 (общ 2,9), PTH 8,4, фосфат 0,84. Урина ≈180 mg Ca/ден — камъни; костта губи.", "Adenoma: Ca²⁺ 1.47 (total 2.9), PTH 8.4, phosphate 0.84. Urine ≈180 mg Ca/day — stones; bone is lost.")),
    hypo: mkPre(L("Хипопаратиреоидизъм (след операция)", "Hypoparathyroidism (after surgery)"), { pt: 2 }, L("Жлезите са махнати при t = 0. За 3 дни Ca²⁺ ≈0,99, фосфат ≈1,6. Хвостек и Трусо.", "Glands removed at t = 0. In 3 days Ca²⁺ ≈0.99, phosphate ≈1.6. Chvostek and Trousseau."), { eq: 0 }),
    vitd: mkPre(L("Дефицит на витамин D", "Vitamin D deficiency"), { vd: 10 }, L("25(OH)D 7,5 nmol/L, всмукване 23 %. PTH 8,0 държи Ca²⁺ 1,16 за сметка на костта (−86 mg/ден) — остеомалация.", "25(OH)D 7.5 nmol/L, absorption 23 %. PTH 8.0 keeps Ca²⁺ at 1.16 at the bone's expense (−86 mg/day) — osteomalacia.")),
    ckd: mkPre(L("Хронично бъбречно заболяване", "Chronic kidney disease"), { kid: 10 }, L("GFR 12,5 mL/min: фосфат 1,59, калцитриол 15, Ca²⁺ 1,04, PTH 47 — бъбречна остеодистрофия.", "GFR 12.5 mL/min: phosphate 1.59, calcitriol 15, Ca²⁺ 1.04, PTH 47 — renal osteodystrophy."))
  };
  const KEYS = ["pt", "vd", "intake", "kid", "pH"];
  const full = p => { const o = M.params0(); KEYS.forEach(k => { if (p[k] != null) o[k] = p[k]; }); return o; };
  const EV = {
    iv: { l: L("Калций венозно", "IV calcium"), f: (s, p) => { s.inf += full(p || {}).ivCa; } },
    cit: { l: L("Цитрат (свързва Ca²⁺)", "Citrate (binds Ca²⁺)"), f: (s) => { s.cit += 0.12; } }
  };

  // ---------- ИЗГЛЕД ----------
  const SL = [
    { k: "pt", label: L("Паращитовидни жлези", "Parathyroid glands"), min: 0, max: 400, step: 5, value: 100, unit: "%", hint: L(">100 % = аденом, ≈0 = операция", ">100 % = adenoma, ≈0 = surgery") },
    { k: "vd", label: L("Витамин D (слънце + храна)", "Vitamin D (sun + diet)"), min: 0, max: 200, step: 5, value: 100, unit: "%", hint: L("100 % = 25(OH)D 75 nmol/L", "100 % = 25(OH)D 75 nmol/L") },
    { k: "intake", label: L("Калций в храната", "Dietary calcium"), min: 200, max: 2000, step: 50, value: 1000, unit: "mg/ден", hint: L("препоръка ≈1000 mg/ден", "recommended ≈1000 mg/day") },
    { k: "kid", label: L("Бъбречна функция (GFR)", "Kidney function (GFR)"), min: 5, max: 100, step: 5, value: 100, unit: "%", hint: L("100 % = 125 mL/min", "100 % = 125 mL/min") },
    { k: "pH", label: L("pH на кръвта", "Blood pH"), min: 7.1, max: 7.7, step: 0.01, value: 7.4, unit: "", hint: L("алкалоза → повече свързан с албумина Ca → по-малко Ca²⁺", "alkalosis → more albumin-bound Ca → less Ca²⁺") }
  ];
  const TX = {
    gut: L("Черво", "Gut"), bone: L("Кост", "Bone"), kid: L("Бъбрек", "Kidney"), blood: L("Кръв", "Blood"), day: L("ден", "day"),
    abs: L("всмукване", "absorption"), res: L("резорбция", "resorption"), dep: L("отлагане", "deposition"), urine: L("урина", "urine"),
    reab: L("реабс.", "reabs."), ion: L("йонизиран", "ionized"), tot: L("общ", "total"), ph: L("фосфат", "phosphate"),
    pth: L("PTH", "PTH"), d3: L("калцитриол", "calcitriol"), fgf: L("FGF23", "FGF23"), ct: L("калцитонин", "calcitonin"), fphos: L("фосфатурия", "phosphaturia"),
    days: L("време, дни", "time, days"), cap: L("Ca²⁺, mmol/L · фосфат, mmol/L", "Ca²⁺, mmol/L · phosphate, mmol/L"), hor: L("PTH, pmol/L · калцитриол ÷20, pmol/L", "PTH, pmol/L · calcitriol ÷20, pmol/L"),
    flow: L("ширина ∝ поток, mmol/ден", "width ∝ flow, mmol/day"), norm: L("норма", "normal"), tet: L("тетания", "tetany")
  };
  const bandW = v => (v <= 0.05 ? 0 : Math.min(26, 1.5 + v * 1.4));
  function draw(g, p, R, t) {
    const P = S.p, s = S.s, d = M.derived(s, P), F = "Commissioner, sans-serif", Ca = d.Ca;
    g.fillStyle = "#16181c"; g.fillRect(0, 0, 640, 330);
    g.textBaseline = "alphabetic"; g.textAlign = "left";
    const txt = (str, x, y, sz, col, w, al) => { g.font = (w || 400) + " " + sz + "px " + F; g.fillStyle = col || "rgba(255,255,255,.85)"; g.textAlign = al || "left"; g.fillText(str, x, y); g.textAlign = "left"; };
    const W = "rgba(255,255,255,.8)";
    // --- скали вляво: Ca²⁺ и фосфат ---
    const scale = (x, lo, hi, nlo, nhi, v, col, name, val, sub) => {
      const y = a => 296 - (cl(a, lo, hi) - lo) / (hi - lo) * 250;
      g.fillStyle = "rgba(255,255,255,.1)"; g.fillRect(x, y(hi), 22, y(lo) - y(hi));
      g.fillStyle = col; g.globalAlpha = .28; g.fillRect(x, y(nhi), 22, y(nlo) - y(nhi)); g.globalAlpha = 1;
      g.fillStyle = col; g.fillRect(x + 7, y(v), 8, y(lo) - y(v)); g.beginPath(); g.arc(x + 11, y(lo) - 1, 8, 0, 7); g.fill();
      g.fillStyle = "#fff"; g.beginPath(); g.moveTo(x + 23, y(v)); g.lineTo(x + 31, y(v) - 5); g.lineTo(x + 31, y(v) + 5); g.closePath(); g.fill();
      [nlo, nhi].forEach(a => { g.fillStyle = "rgba(255,255,255,.55)"; g.fillRect(x + 22, y(a), 5, 1); txt(f(a, a < 1 ? 2 : 1), x + 33, y(a) + 4, 10, "rgba(255,255,255,.7)"); });
      txt(name, x, 22, 11.5, col, 700); txt(val, x, 36, 12, "rgba(255,255,255,.95)", 700); txt(sub, x, 311, 10, "rgba(255,255,255,.65)");
    };
    scale(10, 0.5, 1.7, 1.1, 1.3, Ca, C.ca, "Ca²⁺", f(Ca, 2) + " mmol/L", T_(TX.tot) + " " + f(s.tCa, 2));
    scale(88, 0.3, 2.3, 0.8, 1.45, s.P, C.ph, T_(TX.ph), f(s.P, 2) + " mmol/L", "Ca·P " + f(d.CaP, 2));
    if (Ca < 0.9) txt(T_(TX.tet), 10, 55, 10.5, C.red, 700);
    // --- кръв (централна шина) ---
    const BX = 300, BT = 40, BB = 292;
    g.fillStyle = C.ca; g.globalAlpha = .25; g.fillRect(BX - 8, BT, 16, BB - BT); g.globalAlpha = 1;
    g.fillRect(BX - 8, BT, 3, BB - BT); g.fillRect(BX + 5, BT, 3, BB - BT);
    txt(T_(TX.blood), BX, BT - 18, 12, "rgba(255,255,255,.9)", 600, "center"); txt("Ca²⁺ " + f(Ca, 2), BX, BT - 5, 11.5, C.ca, 700, "center");
    const n = Math.round(cl(Ca * 22, 4, 36)); g.fillStyle = C.ca; g.globalAlpha = .8;
    for (let i = 0; i < n; i++) { g.beginPath(); g.arc(BX - 4 + ((i * 37) % 9), BT + 4 + ((i * 53 + t * 0.6 * (1 + i % 3)) % (BB - BT - 8)), 1.7, 0, 7); g.fill(); } g.globalAlpha = 1;
    const band = (x1, x2, y, v, col) => { const w = bandW(v); if (w <= 0) return; g.globalAlpha = .85; g.fillStyle = col; const dir = x2 > x1 ? 1 : -1, ah = Math.min(14, 6 + w * .4), hw = Math.max(5, w * .9);
      g.beginPath(); g.moveTo(x1, y - w / 2); g.lineTo(x2 - dir * ah, y - w / 2); g.lineTo(x2 - dir * ah, y - hw / 2 - 3); g.lineTo(x2, y); g.lineTo(x2 - dir * ah, y + hw / 2 + 3); g.lineTo(x2 - dir * ah, y + w / 2); g.lineTo(x1, y + w / 2); g.closePath(); g.fill(); g.globalAlpha = 1; };
    const node = (x, y, w, h, name, sub, col) => { g.fillStyle = "rgba(255,255,255,.06)"; g.fillRect(x, y, w, h); g.strokeStyle = col; g.lineWidth = 1.5; g.strokeRect(x, y, w, h);
      txt(T_(name), x + 7, y + 16, 12, "rgba(255,255,255,.95)", 600); if (sub) txt(sub, x + 7, y + h - 7, 10.5, "rgba(255,255,255,.78)"); };
    const U = "", sg = v => (v >= 0.0125 ? "+" : v <= -0.0125 ? "−" : "") + f(Math.abs(v) * 40, 0);
    // черво → кръв
    node(150, 52, 84, 52, TX.gut, f(d.fabs, 0) + " % " + T_(TX.abs), C.org); band(234, BX - 8, 78, d.absCa, C.ca);
    txt(f(d.absCa, 1), 240, 64, 10, W);
    // кост ⇄ кръв
    node(150, 140, 84, 86, TX.bone, sg(d.bal) + " mg/" + T_(TX.day), C.bone);
    band(234, BX - 8, 166, d.res, C.ca); band(BX - 8, 234, 204, d.dep, C.ca);
    txt("↑ " + f(d.res, 1), 240, 153, 10, W); txt("↓ " + f(d.dep, 1), 240, 226, 10, W); txt(T_(TX.res) + " / " + T_(TX.dep), 192, 246, 10, "rgba(255,255,255,.55)", 400, "center");
    // кръв → бъбрек → урина
    node(336, 170, 100, 100, TX.kid, "", C.org);
    txt(T_(TX.reab) + " " + f(100 - d.FECa, 1) + " %", 343, 205, 10.5, W); txt("FECa " + f(d.FECa, 2) + " %", 343, 220, 10.5, W); txt(T_(TX.fphos) + " " + f(d.uP, 0), 343, 235, 10.5, C.ph); txt("GFR " + f(d.gfr, 0), 343, 250, 10.5, W);
    band(BX + 8, 336, 190, d.uCa * 3, C.ca);
    band(436, 468, 192, d.uCa * 3, C.ca); band(436, 468, 244, d.uP / 3, C.ph);
    txt(T_(TX.urine), 436, 164, 10.5, W); txt(f(d.uCa, 1), 436, 180, 10, C.ca); txt(f(d.uP, 0), 436, 264, 10, C.ph);
    txt(T_(TX.flow), 300, 326, 10, "rgba(255,255,255,.5)", 400, "center");
    // --- хормони (вдясно) ---
    const HX = 484, HW = 144;
    g.fillStyle = "rgba(255,255,255,.06)"; g.fillRect(HX - 8, 8, HW + 16, 314); g.strokeStyle = "rgba(255,255,255,.25)"; g.lineWidth = 1; g.strokeRect(HX - 8, 8, HW + 16, 314);
    const bar = (y, name, v, vmax, col, valtxt, lo, hi) => { txt(T_(name), HX, y, 11.5, "rgba(255,255,255,.85)");
      g.fillStyle = "rgba(255,255,255,.1)"; g.fillRect(HX, y + 5, HW, 12);
      g.fillStyle = "rgba(255,255,255,.22)"; g.fillRect(HX + lo / vmax * HW, y + 3, (hi - lo) / vmax * HW, 16);
      g.fillStyle = col; g.fillRect(HX, y + 5, Math.max(1, Math.min(1, v / vmax) * HW), 12);
      txt(valtxt, HX, y + 34, 12.5, "rgba(255,255,255,.95)", 700); };
    bar(30, TX.pth, s.PTH, 12, C.pth, f(s.PTH, 1) + " pmol/L", 1.6, 6.9);
    bar(100, TX.d3, s.D, 200, C.d3, f(s.D, 0) + " pmol/L", 48, 144);
    bar(170, TX.fgf, s.FGF, 4, C.ph, "× " + f(s.FGF, 2) + " " + T_(TX.norm), 0.5, 1.5);
    bar(240, TX.ct, s.CT, 20, C.ct, f(s.CT, 1) + " pg/mL", 0, 10);
  }
  function stats() {
    const P = S.p, s = S.s, d = M.derived(s, P), D = T_(L("ден", "day"));
    return [[L("Йонизиран Ca²⁺", "Ionized Ca²⁺"), f(d.Ca, 2) + " mmol/L"], [L("Общ калций", "Total calcium"), f(s.tCa, 2) + " mmol/L"], [L("Фосфат", "Phosphate"), f(s.P, 2) + " mmol/L"],
      [L("PTH", "PTH"), f(s.PTH, 1) + " pmol/L"], [L("Калцитриол", "Calcitriol"), f(s.D, 0) + " pmol/L"], [L("Костен баланс", "Bone balance"), (d.bal >= 0.0125 ? "+" : d.bal <= -0.0125 ? "−" : "") + f(Math.abs(d.bal) * 40, 0) + " mg/" + D],
      [L("Всмукване в червото", "Gut absorption"), f(d.fabs, 0) + " %"], [L("Ca в урината", "Urine Ca"), f(d.uCa * 40, 0) + " mg/" + D], [L("Ca²⁺ · фосфат", "Ca²⁺ · phosphate"), f(d.CaP, 2) + " mmol²/L²"]].map(x => [T_(x[0]), x[1]]);
  }
  function note() {
    const s = S.s, d = M.derived(s, S.p), Ca = d.Ca;
    if (Ca < 0.9) return T_(L("Хипокалциемия → тетания: ниският Ca²⁺ улеснява отварянето на Na⁺ каналите — изтръпване, спазъм на ръката (Трусо), ларингоспазъм, гърчове.", "Hypocalcaemia → tetany: low Ca²⁺ lets Na⁺ channels open easily — tingling, carpal spasm (Trousseau), laryngospasm, seizures."));
    if (Ca < 1.1) return T_(L("Ca²⁺ под 1,1: PTH расте, калцитриолът се активира, костта и червото помагат. При остра алкалоза Ca²⁺ пада и без загуба на калций.", "Ca²⁺ below 1.1: PTH rises, calcitriol is activated, bone and gut help. In acute alkalosis Ca²⁺ falls without any calcium loss."));
    if (Ca > 1.45) return T_(L("Хиперкалциемия: нервите са потиснати — слабост, запек, полиурия, камъни; калцитонинът расте.", "Hypercalcaemia: nerves are depressed — weakness, constipation, polyuria, stones; calcitonin rises."));
    if (Ca > 1.3) return T_(L("Ca²⁺ над 1,3: PTH е потиснат, бъбрекът изхвърля повече Ca, калцитонинът расте.", "Ca²⁺ above 1.3: PTH is suppressed, the kidney excretes more Ca, calcitonin rises."));
    if (d.bal < -3) return T_(L("Костта губи калций за сметка на постоянния PTH: Ca²⁺ е в нормата, но скелетът се изтощава.", "Bone loses calcium to keep PTH-driven Ca²⁺ normal: Ca²⁺ is fine but the skeleton is depleted."));
    return T_(L("Норма: червото всмуква, костта отдава и приема по ≈500 mg на ден, бъбрекът изхвърля колкото се всмуква. Ca²⁺ 1,1–1,3.", "Normal: the gut absorbs, bone releases and takes up ≈500 mg/day, the kidney excretes what is absorbed. Ca²⁺ 1.1–1.3."));
  }
  const win = h => { const T = Math.max(6, Math.ceil((h.length ? h[h.length - 1][0] : 0) / 2) * 2); return [Math.max(0, T - 12), T]; };
  const plots = [
    { f: (p, R, h) => { const w = win(h), x = h.map(a => a[0]); return { xmin: w[0], xmax: w[1], ymin: 0.4, ymax: 2.2, xlabel: T_(TX.days), ylabel: T_(TX.cap),
        series: [{ x, y: h.map(a => a[1]), color: C.ca, width: 2.4 }, { x, y: h.map(a => a[2]), color: C.ph, width: 2, dash: [5, 3] }], hlines: [{ y: 1.3, color: C.grey, label: "1,3" }, { y: 1.1, color: C.grey, label: "1,1" }, { y: 0.9, color: C.red, label: T_(TX.tet) }] }; } },
    { f: (p, R, h) => { const w = win(h), x = h.map(a => a[0]); return { xmin: w[0], xmax: w[1], ymin: 0, ymax: Math.max(10, Math.ceil(Math.max(8, ...h.map(a => a[3]), ...h.map(a => a[4])) / 5) * 5), xlabel: T_(TX.days), ylabel: T_(TX.hor),
        series: [{ x, y: h.map(a => a[3]), color: C.pth, width: 2.4 }, { x, y: h.map(a => a[4]), color: C.d3, width: 2, dash: [5, 3] }], hlines: [{ y: 3.5, color: C.grey, label: "3,5" }] }; } }
  ];
  /*GEN:BEGIN*/
const tests=[
 {q:L("Каква част от общия плазмен Ca е йонизирана?","What fraction of total plasma Ca is ionized?"),
  opts:["≈50 %","100 %","≈10 %","≈90 %"],a:0,lvl:"R",stg:1,
  why:[L("Вярно: около половината (≈1,2 от 2,4 mmol/L) е свободен Ca²⁺.","Correct: about half (≈1.2 of 2.4 mmol/L) is free Ca²⁺."),
   L("Част от калция винаги е свързана с белтъци и аниони.","Part of the calcium is always bound to proteins and anions."),
   L("10 % е делът на комплексите с цитрат и бикарбонат, не на йонизирания.","10 % is the share of complexes with citrate and bicarbonate, not of ionized Ca."),
   L("Около 40 % е свързан с албумина, затова 90 % е твърде много.","About 40 % is bound to albumin, so 90 % is too much.")],
  expl:L("G&H гл. 80: 50/40/10 %.","G&H ch. 80: 50/40/10 %.")},
 {q:L("Как главната клетка усеща Ca²⁺?","How does the chief cell sense Ca²⁺?"),
  opts:[L("Тирозин-киназен рецептор","Tyrosine-kinase receptor"),"CaSR (GPCR)",L("Ca²⁺ канал","Ca²⁺ channel"),L("VDR (ядрен рецептор)","VDR (nuclear receptor)")],a:1,lvl:"R",stg:3,
  why:[L("Тирозин-киназни са рецепторите на инсулина и растежните фактори.","Tyrosine-kinase receptors are those for insulin and growth factors."),
   L("Вярно: CaSR е димер от клас C на GPCR, който хваща Ca²⁺ в извънклетъчните си домени.","Correct: CaSR is a class C GPCR dimer that binds Ca²⁺ in its extracellular domains."),
   L("Ca²⁺ не влиза през канал, за да спре секрецията; сигналът минава през G-белтък.","Ca²⁺ does not enter through a channel to stop secretion; the signal goes through a G protein."),
   L("VDR е рецепторът на калцитриола; той потиска гена за PTH, но не мери Ca²⁺.","VDR is the calcitriol receptor; it represses the PTH gene but does not sense Ca²⁺.")],
  expl:L("CaSR → Gq → по-малко PTH.","CaSR → Gq → less PTH.")},
 {q:L("Какво стимулира 1α-хидроксилазата?","What stimulates 1α-hydroxylase?"),
  opts:[L("Висок фосфат","High phosphate"),L("Висок Ca²⁺ и калцитонин","High Ca²⁺ and calcitonin"),"FGF23",L("PTH и нисък фосфат","PTH and low phosphate")],a:3,lvl:"U",stg:5,
  why:[L("Високият фосфат (и FGF23) намаляват калцитриола — това е механизмът при ХБН.","High phosphate (and FGF23) lower calcitriol — the mechanism in CKD."),
   L("Високият Ca²⁺ потиска PTH и така намалява калцитриола.","High Ca²⁺ suppresses PTH and thus lowers calcitriol."),
   L("FGF23 потиска 1α-хидроксилазата и усилва 24-хидроксилазата.","FGF23 inhibits 1α-hydroxylase and enhances 24-hydroxylase."),
   L("Вярно: PTH и хипофосфатемията увеличават образуването на калцитриол.","Correct: PTH and hypophosphatemia increase calcitriol formation.")],
  expl:L("FGF23 и фосфатът го потискат.","FGF23 and phosphate inhibit it.")},
 {q:L("Остеокластът няма PTH1R. Как PTH вдига резорбцията?","The osteoclast lacks PTH1R. How does PTH raise resorption?"),
  opts:[L("PTH разтваря минерала","PTH dissolves mineral"),L("Остеобластът дава RANKL, OPG пада","The osteoblast gives RANKL, OPG falls"),L("Чрез калцитонин","Via calcitonin"),L("Остеокластите имат PTH1R","Osteoclasts do have PTH1R")],a:1,lvl:"U",stg:4,
  why:[L("Минералът се разтваря от киселината на остеокласта, не от PTH.","Mineral is dissolved by osteoclast acid, not by PTH."),
   L("Вярно: RANKL от остеобласта се свързва с RANK и активира остеокласта; OPG пада.","Correct: osteoblast RANKL binds RANK and activates the osteoclast; OPG falls."),
   L("Калцитонинът действа обратно — спира остеокластите.","Calcitonin acts the other way — it stops osteoclasts."),
   L("PTH1R е на остеобластите и остеоцитите, не на остеокластите.","PTH1R is on osteoblasts and osteocytes, not osteoclasts.")],
  expl:L("Остеобласт → RANKL → остеокласт.","Osteoblast → RANKL → osteoclast.")},
 {q:L("Как PTH променя фосфата в плазмата?","How does PTH change plasma phosphate?"),
  opts:[L("↓ — маха NaPi-IIa","↓ — removes NaPi-IIa"),L("↑ — спира отлагането","↑ — stops deposition"),L("↑ — повече реабсорбция","↑ — more reabsorption"),L("Не го променя","No change")],a:0,lvl:"U",stg:5,
  why:[L("Вярно: Tm за фосфат пада и фосфатът от костта отива в урината.","Correct: phosphate Tm falls and phosphate released from bone goes to urine."),
   L("Костта отдава фосфат, но бъбречният ефект надделява.","Bone releases phosphate, but the renal effect dominates."),
   L("PTH намалява, не увеличава, реабсорбцията на фосфат.","PTH reduces, not increases, phosphate reabsorption."),
   L("Ефектът е ясен: при аденом фосфатът пада до ≈0,84 mmol/L.","The effect is clear: with an adenoma phosphate falls to ≈0.84 mmol/L.")],
  expl:L("G&H гл. 30: PTH сваля Tm.","G&H ch. 30: PTH lowers Tm.")},
 {q:L("ЕКГ при хипокалциемия?","ECG in hypocalcemia?"),
  opts:[L("Удължен QT (по-дълъг ST сегмент)","Long QT (longer ST segment)"),L("Скъсен QT","Short QT"),L("Делта вълна","Delta wave"),L("Широк QRS","Wide QRS")],a:0,lvl:"U",stg:7,
  why:[L("Вярно: ниският Ca²⁺ удължава плато фазата и ST сегмента, затова QT се удължава.","Correct: low Ca²⁺ prolongs the plateau and the ST segment, so QT lengthens."),
   L("Скъсен QT има при хиперкалциемия.","A short QT occurs in hypercalcemia."),
   L("Делта вълната е при допълнителен път (WPW).","A delta wave reflects an accessory pathway (WPW)."),
   L("Широк QRS е типичен за хиперкалиемия, не за хипокалциемия.","A wide QRS is typical of hyperkalemia, not hypocalcemia.")],
  expl:L("Риск от torsades de pointes.","Risk of torsades de pointes.")},
 {q:L("Тиазид и бримков диуретик: Ca в урината?","Thiazide and loop diuretic: urinary Ca?"),
  opts:[L("Тиазид ↑, бримков ↓","Thiazide ↑, loop ↓"),L("Тиазид ↓, бримков ↑","Thiazide ↓, loop ↑"),L("И двата ↑","Both ↑"),L("И двата ↓","Both ↓")],a:1,lvl:"U",stg:5,
  why:[L("Ефектите са обратни на тези.","The effects are the reverse."),
   L("Вярно: тиазидът засилва дисталната реабсорбция, а фуроземидът спира парацелуларната в дебелия възходящ клон.","Correct: thiazides enhance distal reabsorption, while furosemide blocks paracellular reabsorption in the thick ascending limb."),
   L("Тиазидите намаляват, не увеличават калциурията.","Thiazides lower, not raise, urinary calcium."),
   L("Бримковите диуретици увеличават калциурията — ползват се при хиперкалциемия.","Loop diuretics raise urinary calcium — they are used in hypercalcemia.")],
  expl:L("Модел, 12 h: 2,5 → 1,6 и 5,5 mmol/ден.","Model, 12 h: 2.5 → 1.6 and 5.5 mmol/day.")},
 {q:L("Хипервентилация: изтръпване около устата, спазъм на пръстите. Общ Ca 2,4. Защо?","Hyperventilation: perioral tingling, finger spasm. Total Ca 2.4. Why?"),
  opts:[L("Фосфатът свързва Ca","Phosphate binds Ca"),L("Алкалоза: повече Ca върху албумина","Alkalosis: more Ca on albumin"),L("Ca се издишва","Ca is exhaled"),L("PTH спира","PTH stops")],a:1,lvl:"A",stg:7,
  why:[L("Фосфатът дори леко пада при дихателна алкалоза.","Phosphate even falls slightly in respiratory alkalosis."),
   L("Вярно: при pH 7,6 йонизираният пада от 1,20 на ≈1,10 mmol/L, а общият не се мени.","Correct: at pH 7.6 ionized Ca falls from 1.20 to ≈1.10 mmol/L while total is unchanged."),
   L("Калцият не се издишва; губи се CO₂.","Calcium is not exhaled; CO₂ is lost."),
   L("PTH всъщност расте, защото CaSR усеща спада.","PTH actually rises because CaSR senses the fall.")],
  expl:L("Модел: Ca²⁺ 1,10, PTH ≈17.","Model: Ca²⁺ 1.10, PTH ≈17.")},
 {q:L("2-ри ден след тиреоидектомия: изтръпване, знак на Хвостек. Ca 2,0, фосфат 1,6, PTH < 1. Причина?","Day 2 after thyroidectomy: tingling, Chvostek sign. Ca 2.0, phosphate 1.6, PTH < 1. Cause?"),
  opts:[L("Дефицит на витамин D","Vitamin D deficiency"),L("ХБН","CKD"),L("Първичен ХПТ","Primary HPT"),L("Хипопаратиреоидизъм","Hypoparathyroidism")],a:3,lvl:"A",stg:2,
  why:[L("При дефицит на витамин D PTH е висок, а фосфатът — нисък.","In vitamin D deficiency PTH is high and phosphate low."),
   L("При ХБН PTH е много висок, не нисък.","In CKD PTH is very high, not low."),
   L("При първичен ХПТ калцият е висок.","In primary HPT calcium is high."),
   L("Вярно: знак на Хвостек; нисък Ca, висок фосфат и неоткриваем PTH след отстраняване на жлезите.","Correct: Chvostek sign; low Ca, high phosphate and undetectable PTH after gland removal.")],
  expl:L("Калциев глюконат венозно.","IV calcium gluconate.")},
 {q:L("Жена, 58 г., камъни и болки в костите: Ca 2,9, фосфат 0,8, PTH 8,4. Диагноза?","Woman, 58, stones and bone pain: Ca 2.9, phosphate 0.8, PTH 8.4. Diagnosis?"),
  opts:[L("Интоксикация с витамин D","Vitamin D intoxication"),L("Тумор с PTHrP","Tumor with PTHrP"),L("Аденом на паращитовидна","Parathyroid adenoma"),L("Хипопаратиреоидизъм","Hypoparathyroidism")],a:2,lvl:"A",stg:2,
  why:[L("При интоксикация с витамин D PTH е нисък, а фосфатът — нормален или висок.","In vitamin D intoxication PTH is low and phosphate normal or high."),
   L("При PTHrP собственият PTH е потиснат от високия Ca.","With PTHrP the patient's own PTH is suppressed by the high Ca."),
   L("Вярно: висок Ca с непотиснат PTH и нисък фосфат е първичен хиперпаратиреоидизъм.","Correct: high Ca with unsuppressed PTH and low phosphate is primary hyperparathyroidism."),
   L("При хипопаратиреоидизъм калцият е нисък.","In hypoparathyroidism calcium is low.")],
  expl:L("PTH е „неподходящо“ висок.","PTH is inappropriately high.")},
 {q:L("Възрастен, не излиза: болки в костите, Ca 2,3, фосфат 0,87, PTH 8, 25(OH)D 8. Как се пази Ca?","Elderly, housebound: bone pain, Ca 2.3, phosphate 0.87, PTH 8, 25(OH)D 8. How is Ca kept?"),
  opts:[L("FGF23 задържа Ca","FGF23 retains Ca"),L("Калцитонин ↑","Calcitonin ↑"),L("Червото всмуква повече","The gut absorbs more"),L("Вторичен ХПТ: кост и бъбрек","Secondary HPT: bone and kidney")],a:3,lvl:"A",stg:6,
  why:[L("FGF23 действа върху фосфата и калцитриола, не задържа калций.","FGF23 acts on phosphate and calcitriol and does not retain calcium."),
   L("Калцитонинът понижава, а не пази калция.","Calcitonin lowers calcium; it does not defend it."),
   L("Без витамин D червото всмуква по-малко, не повече.","Without vitamin D the gut absorbs less, not more."),
   L("Вярно: високият PTH взима калций от костта и го задържа в бъбрека — остеомалация.","Correct: high PTH takes calcium from bone and retains it in the kidney — osteomalacia.")],
  expl:L("Модел: кост −86 mg/ден.","Model: bone −86 mg/day.")},
 {q:L("GFR 12 mL/min: фосфат 1,6, Ca 2,1, PTH 47, нисък калцитриол, болки в костите. Механизъм?","GFR 12 mL/min: phosphate 1.6, Ca 2.1, PTH 47, low calcitriol, bone pain. Mechanism?"),
  opts:[L("Алкалоза","Alkalosis"),L("Бъбрекът отделя PTH","The kidney secretes PTH"),L("Фосфат ↑, FGF23 ↑, калцитриол ↓ → Ca ↓ → PTH ↑","Phosphate ↑, FGF23 ↑, calcitriol ↓ → Ca ↓ → PTH ↑"),L("Хиперкалциемия","Hypercalcemia")],a:2,lvl:"A",stg:5,
  why:[L("При ХБН има ацидоза, не алкалоза.","CKD causes acidosis, not alkalosis."),
   L("PTH се отделя само от паращитовидните жлези.","PTH is secreted only by the parathyroid glands."),
   L("Вярно: вторичен хиперпаратиреоидизъм с висок костен обмен (фиброзен остеит).","Correct: secondary hyperparathyroidism with high bone turnover (osteitis fibrosa)."),
   L("Калцият е нисък, не висок.","Calcium is low, not high.")],
  expl:L("Свързващи фосфата, калцитриол, калцимиметик.","Phosphate binders, calcitriol, calcimimetic.")},
];
const EXP=[
 {q:L("„Цитрат“: колко бързо се връща Ca²⁺?","'Citrate': how fast does Ca²⁺ recover?"),
  opts:["≈1–2 h; PTH ×9",L("седмици","weeks"),L("не се връща","never")],a:0,set:{"pre": "norm", "sl": {}, "ev": "cit"},
  expl:L("Ca²⁺ ≈1,06, PTH ≈32 за минути; за ≈1 h Ca²⁺ ≈1,17.","Ca²⁺ ≈1.06, PTH ≈32 within minutes; in ≈1 h Ca²⁺ ≈1.17.")},
 {q:L("Жлезите са махнати. Какво става за 3 дни?","Glands removed. What happens in 3 days?"),
  opts:[L("Ca²⁺ ≈0,99, фосфат ≈1,6","Ca²⁺ ≈0.99, phosphate ≈1.6"),L("Ca²⁺ расте","Ca²⁺ rises"),L("нищо","nothing")],a:0,set:{"pre": "hypo", "sl": {}},
  expl:L("Без PTH: бъбрекът губи Ca, калцитриолът пада до ≈45, фосфатът се задържа.","Without PTH: the kidney loses Ca, calcitriol falls to ≈45, phosphate is retained.")},
 {q:L("pH 7,60: общ и йонизиран Ca?","pH 7.60: total and ionized Ca?"),
  opts:[L("общ същият, йонизиран ≈1,10","total same, ionized ≈1.10"),L("и двата ↓","both ↓"),L("и двата ↑","both ↑")],a:0,set:{"pre": "norm", "sl": {"pH": 7.6}},
  expl:L("Албуминът свързва повече Ca²⁺; PTH ≈17. За 3 дни общият Ca става ≈2,6.","Albumin binds more Ca²⁺; PTH ≈17. In 3 days total Ca reaches ≈2.6.")},
 {q:L("Аденом: кръв и урина?","Adenoma: blood and urine?"),
  opts:[L("Ca²⁺ ≈1,47, фосфат ≈0,84, урина ≈180 mg","Ca²⁺ ≈1.47, phosphate ≈0.84, urine ≈180 mg"),"Ca²⁺ ↓",L("фосфат ↑","phosphate ↑")],a:0,set:{"pre": "hpt", "sl": {}},
  expl:L("Слаб CaSR: PTH ≈8,4 не се потиска; калцитриол ≈143.","Weak CaSR: PTH ≈8.4 is not suppressed; calcitriol ≈143.")},
 {q:L("ХБН: витамин D 200 %. Пада ли PTH?","CKD: vitamin D 200 %. Does PTH fall?"),
  opts:[L("малко","slightly"),L("нормализира се","normalizes"),L("расте","rises")],a:0,set:{"pre": "ckd", "sl": {"vd": 200}},
  expl:L("PTH ≈44: липсва 1α-хидроксилаза и FGF23 я потиска. Дава се калцитриол.","PTH ≈44: 1α-hydroxylase is missing and FGF23 inhibits it. Calcitriol is given.")},
];
const gl=[
 {t:L("Паратхормон (PTH)","Parathyroid hormone (PTH)"),re:"паратхормон[а-я]*|PTH",d:L("Хормон на паращитовидните. Вдига Ca²⁺ (кост, бъбрек, калцитриол), изхвърля фосфат.","Parathyroid hormone. Raises Ca²⁺ (bone, kidney, calcitriol); dumps phosphate.")},
 {t:L("Калциев сензор (CaSR)","Calcium-sensing receptor (CaSR)"),re:"калциев[а-я]* сензор[а-я]*|CaSR",d:L("GPCR на главните клетки; зает от Ca²⁺ — потиска PTH.","GPCR on chief cells; occupied by Ca²⁺ it suppresses PTH.")},
 {t:L("Калцитриол","Calcitriol"),re:"калцитриол[а-я]*",d:L("1,25(OH)₂D от проксималния тубул; вдига всмукването на Ca и фосфат.","1,25(OH)₂D from the proximal tubule; raises Ca and phosphate absorption.")},
 {t:L("Калцитонин","Calcitonin"),re:"калцитонин[а-я]*",d:L("Хормон на C-клетките; потиска остеокластите, слабо.","C-cell hormone; weakly inhibits osteoclasts.")},
 {t:L("Остеокласт","Osteoclast"),re:"остеокласт[а-я]*",d:L("Многоядрена клетка; разтваря костта с H⁺ и катепсин K.","Multinucleated cell; dissolves bone with H⁺ and cathepsin K.")},
 {t:L("Калбиндин","Calbindin"),re:"калбиндин[а-я]*",d:L("Ca-свързващ белтък; пренася Ca²⁺ през ентероцита и дисталната клетка.","Ca-binding protein; carries Ca²⁺ across enterocytes and distal cells.")},
 {t:"FGF23",re:"FGF23|FGF-23",d:L("Хормон на остеоцитите; изхвърля фосфат, потиска калцитриола.","Osteocyte hormone; promotes phosphaturia, suppresses calcitriol.")},
 {t:L("Тетания","Tetany"),re:"тетани[а-я]*",d:L("Спазми при нисък йонизиран Ca²⁺; знаци на Хвостек и Трусо.","Spasms with low ionized Ca²⁺; Chvostek and Trousseau signs.")},
 {t:L("Вторичен хиперпаратиреоидизъм","Secondary hyperparathyroidism"),re:"вторичен[а-я]* хиперпаратиреоидизъм[а-я]*",d:L("Висок PTH като отговор на нисък Ca²⁺ (витамин D, ХБН).","High PTH in response to low Ca²⁺ (vitamin D, CKD).")},
 {t:L("Бъбречна остеодистрофия","Renal osteodystrophy"),re:"бъбречн[а-я]* остеодистрофи[а-я]*",d:L("Костна болест при ХБН: висок или нисък обмен, остеомалация.","Bone disease in CKD: high or low turnover, osteomalacia.")},
];
/*GEN:END*/

  function view(main) {
    S.p = M.params0(); S.s = M.init(S.p); S.t = 0; START = {};
    const cfg = {
      key: ID, h2: L("Калциева и фосфатна хомеостаза: PTH, витамин D, калцитонин", "Calcium and phosphate homeostasis: PTH, vitamin D, calcitonin"),
      lead: L("Йонизираният Ca²⁺ се пази в тесни граници от три органа — кост, бъбрек и черво — и три хормона. Махни жлезите, смени витамина, бъбрека или pH и виж как се пренасочват потоците. 1 s = 0,5 ден.", "Ionized Ca²⁺ is held within narrow limits by three organs — bone, kidney and gut — and three hormones. Remove the glands, change vitamin D, kidney or pH and watch the flows redirect. 1 s = 0.5 day."),
      ch: 330, cw: 640, speed: 0.5, dtmax: 0.01, hmax: 600, recdt: 0.02, sl: SL.map(o => Object.assign({}, o, o.unit ? { unit: T_(o.unit) } : {})), pre: PRE, exp: EXP, plots,
      ev: Object.fromEntries(Object.entries(EV).map(([k, v]) => [k, { l: v.l, f: v.f }])),
      init: p => { S.p = full(p); const st = START; START = {}; const q = Object.assign({}, S.p, st); S.s = M.init(q); S.t = 0; return S.s; },
      step(s, p, dt) { if (!(dt > 0)) return; S.p = full(p); S.s = Object.assign(s, M.step(s, S.p, dt)); S.t += dt; },
      rec: (s, p, t) => { const d = M.derived(S.s, S.p); return [t, d.Ca, S.s.P, S.s.PTH, S.s.D / 20]; },
      calc: () => null, stats: () => stats(), note: () => note(), draw,
      legend: `<span><i style="background:${C.ca}"></i>Ca²⁺</span><span><i style="background:${C.ph}"></i>${T_(TX.ph)}</span><span><i style="background:${C.pth}"></i>PTH</span><span><i style="background:${C.d3}"></i>${T_(TX.d3)}</span><span><i style="background:${C.ct}"></i>${T_(TX.ct)}</span>`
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
  zRegister(ID, { name: L("Калциева и фосфатна хомеостаза", "Calcium and phosphate homeostasis"), view, tests, exp: EXP, gl, en: EN });
})();
