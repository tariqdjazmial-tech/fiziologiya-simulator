/* ===== glucose: Глюкозна хомеостаза — инсулин и глюкагон — модел, изглед, тест (надградена тема) =====
   Спецификация: design/topics/glucose/spec.json. Източници: Guyton & Hall гл. 79, ADA Standards of Care, UKPDS.
   Модел: G, инсулин (плазма/интерстициум), глюкагон, гликоген, кетотела; време в минути; 1 s = 10 min. */
(function () {
  "use strict";
  const ID = "glucose";
  // ---------- МОДЕЛ (чист JS; тест: node design/tools/spec-test.mjs glucose) ----------
const hill=(x,K,n)=>{const a=Math.pow(Math.max(0,x),n);return a/(a+Math.pow(K,n))};
const M={
params0:()=>({beta:100,sens:100,meal:75,ex:0,insU:8,
 gut0:0,iv0:0,sc0:0,G0:5,K0:0.17,Gly0:70,
 Vg:14,Ib:7,tI:8,tIi:20,Gcg0:75,tGc:8,
 Vbr:0.648,Kbr:2,Vii:0.4,Kii:5,Vg4:14.27,EC4:80,Kg4:10,fex:0.45,
 GL0:0.42,GNG0:0.42,Kgly:40,Glymax:120,Vgs:9.5,Igs:30,IH:20,
 Km:8,nH:5,incM:1.5,Rinc:0.2,Rmax:0.7,Kgut:20,
 tsc:40,Fsc:0.7,MCR:1.5,GFR:0.125,Tm:2.08,Gth:10,
 Kmax:8,Ik:1.75,tK:720}),
init(p){const I0=p.Ib*p.beta/100*hill(p.G0,p.Km,p.nH)/hill(5,p.Km,p.nH);
 return {G:p.G0,I:I0,Ii:I0,Gcg:p.Gcg0,gut:p.gut0,iv:p.iv0,sc:p.sc0,scm:0,Gly:p.Gly0,K:p.K0}},
derived(s,p){
 const G=Math.max(0.5,s.G),sn=p.sens/100,ex=p.ex/100,Ii=Math.max(0,s.Ii),S=hill(G,p.Km,p.nH);
 // контрарегулация (адреналин, × базал): праг ≈3,6 mmol/L; + симпатикус при работа
 const adr=1+4/(1+Math.exp((G-3.3)/0.2))+1.5*ex;
 // черво / венозна инфузия (g/min) и инкретини (GLP-1, GIP)
 const Rg=p.Rmax*s.gut/(s.gut+p.Kgut),Rv=p.Rmax*s.iv/(s.iv+p.Kgut);
 const inc=1+p.incM*Rg/(Rg+p.Rinc);
 // β-клетка: глюкокиназа → ATP → K_ATP затваря → деполяризация → Ca²⁺ → екзоцитоза
 const katp=1-S,Vb=-70+25*S;
 const sr=p.beta/100*S/hill(5,p.Km,p.nH)*inc*(1-0.5*ex)/(1+0.3*(adr-1));
 // GLUT4 (мускул, мазнини): инсулин × чувствителност; работа — без инсулин
 const fins=Math.min(1,sn*hill(Ii,p.EC4,1.5)),glut4=fins+p.fex*ex*(1-fins);
 const Ug4=p.Vg4*glut4*G/(G+p.Kg4)/(1+0.15*(adr-1)-0.15*1.5*ex),Ubr=p.Vbr*G/(G+p.Kbr),Uii=p.Vii*G/(G+p.Kii);
 // черен дроб
 const si=sn*Ii,hI=1/(1+Math.pow(si/p.IH,2)),hI0=1/(1+Math.pow(p.Ib/p.IH,2));
 const gnR=Math.max(0,s.Gcg)/p.Gcg0,fg=(s.Gly/(s.Gly+p.Kgly))/(p.Gly0/(p.Gly0+p.Kgly));
 const GL=p.GL0*gnR*(hI/hI0)*Math.max(0,fg)*(1+0.25*(adr-1))*(1+ex);
 const dI=1/(1+Math.pow(si/3,2)),dI0=1/(1+Math.pow(p.Ib/3,2));
 const GNG=p.GNG0*Math.sqrt(gnR)*(1+4*dI)/(1+4*dI0);
 const GS=p.Vgs*hill(si,p.Igs,2)*G/(G+10)*Math.max(0,1-s.Gly/p.Glymax);
 const HGP=GL+GNG;
 // бъбрек: праг 10 mmol/L, Tm 375 mg/min, плавно „splay“
 const x=Math.max(0,G-p.Gth),ren=p.GFR*x*x/(x+p.Tm/p.GFR-p.Gth);
 // подкожен инсулин: хексамери (sc) → мономери (scm) → плазма
 const Iabs=1000*p.Fsc*s.scm/p.tsc;
 // α-клетка: потиска се от глюкозата и от инсулина в островчето
 const fG=x0=>0.7+1.6/(1+Math.pow(x0/3.6,6));
 const Gcgt=p.Gcg0*fG(G)/fG(5)*(0.45+1.1/(1+sr))*(1+ex);
 // кетотела: липолиза + кетогенеза при нисък инсулин (мастната тъкан остава чувствителна)
 const Kt=(0.05+p.Kmax/(1+Math.pow(Ii/p.Ik,3)))*Math.sqrt(gnR)*(1+0.3*(adr-1));
 return {mgdl:G*18,sr,inc,katp,Vb,glut4,Ra:Rg/0.18,Riv:Rv/0.18,Iabs,HGP,GL,GNG,GS,netL:HGP-GS,
  gngf:HGP>0?100*GNG/HGP:0,Ubr,Uii,Ug4,ren,uglu:ren*0.18*1440,adr,Gcgt,Kt}},
step(s,p,dt){const d=M.derived(s,p),r=t=>1-Math.exp(-dt/t);
 const dG=(d.Ra+d.Riv+d.HGP-d.Ubr-d.Uii-d.Ug4-d.GS-d.ren)/p.Vg;
 const It=p.Ib*d.sr+d.Iabs/p.MCR,a=s.sc*r(p.tsc),b=s.scm*r(p.tsc);
 return {G:Math.max(0.5,s.G+dG*dt),I:s.I+(It-s.I)*r(p.tI),Ii:s.Ii+(s.I-s.Ii)*r(p.tIi),
  Gcg:s.Gcg+(d.Gcgt-s.Gcg)*r(p.tGc),gut:Math.max(0,s.gut-0.18*d.Ra*dt),iv:Math.max(0,s.iv-0.18*d.Riv*dt),
  sc:s.sc-a,scm:s.scm+a-b,Gly:Math.min(p.Glymax,Math.max(0,s.Gly+0.18*(d.GS-d.GL)*dt)),
  K:s.K+(d.Kt-s.K)*r(p.tK)}}};

  (window.__M = window.__M || {})[ID] = M;
  if (typeof zRegister !== "function") return;                           // в Node спираме тук
  const T_ = x => (window.T ? window.T(x) : x), EN = (window.__EN = window.__EN || {}), L = (bg, en) => { if (en) EN[bg] = en; return bg; };
  const f = (v, d) => (Number.isFinite(v) ? (typeof fmt === "function" ? fmt(v, d) : v.toFixed(d)) : "—").replace("-", "−");
  const C = { gl: "#f06595", ins: "#4c6ef5", gcg: "#e8590c", fat: "#ff8a65", red: "#e03131", lblue: "#4dabf7", grey: "#868e96" };

  // ---------- СЪСТОЯНИЕ ----------
  const S = (window.__S = window.__S || {})[ID] = { p: M.params0(), s: null, t: 0 };
  S.s = M.init(S.p);
  let START = {};                         // начални условия (G0, K0) на избрания пресет; не са плъзгачи
  const mkPre = (n, set, info, init, ev) => { const o = { n, info }; Object.defineProperty(o, "set", { enumerable: true, get() { START = init || {}; return set; } }); if (ev) o.ev = ev; return o; };
  const PRE = {
    norm: mkPre(L("Здрав човек на гладно", "Healthy person, fasting"), {}, L("Глюкоза ≈5,0, инсулин ≈7 mU/L, глюкагон ≈75 pg/mL. Натисни „Хранене“.", "Glucose ≈5.0, insulin ≈7 mU/L, glucagon ≈75 pg/mL. Press 'Meal'.")),
    t1: mkPre(L("Диабет тип 1", "Type 1 diabetes"), { beta: 2 }, L("Без инсулин: за 6 h глюкоза ≈18, за 24 h кетотела > 4 mmol/L и глюкозурия.", "No insulin: glucose ≈18 in 6 h; by 24 h ketones > 4 mmol/L and glucosuria."), { G0: 12, K0: 0.5 }),
    t2: mkPre(L("Диабет тип 2", "Type 2 diabetes"), { sens: 25, beta: 45 }, L("Гладно ≈7,1 mmol/L при инсулин ≈13 mU/L; 2 h след 75 g ≈15.", "Fasting ≈7.1 mmol/L with insulin ≈13 mU/L; ≈15 at 2 h after 75 g."), { G0: 8 }),
    ex: mkPre(L("Продължителна работа", "Prolonged exercise"), { ex: 70 }, L("Глюкоза ≈5,2: GLUT4 ×13, инсулин ≈4, глюкагон ≈140, черният дроб ×2,7.", "Glucose ≈5.2: GLUT4 ×13, insulin ≈4, glucagon ≈140, liver ×2.7.")),
    hypo: mkPre(L("Хипогликемия от инсулин", "Insulin-induced hypoglycaemia"), { insU: 8 }, L("8 E без храна: глюкоза ≈2,8 за 75 min; глюкагон ×3 и адреналин я връщат до ≈4,7.", "8 U without food: glucose ≈2.8 in 75 min; glucagon ×3 and adrenaline restore ≈4.7."), null, "ins")
  };
  const KEYS = ["beta", "sens", "meal", "ex", "insU"];
  const full = p => { const o = M.params0(); KEYS.forEach(k => { if (p[k] != null) o[k] = p[k]; }); return o; };
  const EV = {
    meal: { l: L("Хранене", "Meal"), f: (s, p) => { s.gut += p.meal; } },
    ins: { l: L("Инсулин подкожно", "Subcutaneous insulin"), f: (s, p) => { s.sc += p.insU; } },
    iv: { l: L("Глюкоза венозно", "IV glucose"), f: (s, p) => { s.iv += p.meal; } }
  };

  // ---------- ИЗГЛЕД ----------
  const SL = [
    { k: "beta", label: L("Работещи β-клетки", "Functioning β-cells"), min: 0, max: 150, step: 5, value: 100, unit: "%", hint: L("тип 1 ≈0–5 %, тип 2 ≈50 %", "type 1 ≈0–5 %, type 2 ≈50 %") },
    { k: "sens", label: L("Чувствителност към инсулин", "Insulin sensitivity"), min: 10, max: 150, step: 5, value: 100, unit: "%", hint: L("мускул, мазнини, черен дроб", "muscle, fat, liver") },
    { k: "meal", label: L("Въглехидрати в едно хранене", "Carbohydrate per meal"), min: 10, max: 150, step: 5, value: 75, unit: "g", hint: L("ОГТТ = 75 g", "OGTT = 75 g") },
    { k: "ex", label: L("Мускулна работа", "Muscle exercise"), min: 0, max: 100, step: 5, value: 0, unit: "%", hint: L("70 % ≈ продължителна умерена работа", "70 % ≈ prolonged moderate work") },
    { k: "insU", label: L("Доза инсулин подкожно", "Subcutaneous insulin dose"), min: 0, max: 20, step: 1, value: 8, unit: "U", hint: L("бърз аналог, пик ≈40–60 min", "rapid analogue, peak ≈40–60 min") }
  ];
  const TX = {
    glu: L("Глюкоза", "Glucose"), gut: L("Черво", "Gut"), liv: L("Черен дроб", "Liver"), brain: L("Мозък", "Brain"), mus: L("Мускул, мазнини", "Muscle, fat"), kid: L("Бъбрек", "Kidney"),
    panc: L("Панкреас", "Pancreas"), ib: L("β: инсулин", "β: insulin"), ag: L("α: глюкагон", "α: glucagon"), ket: L("Кетотела", "Ketones"), thr: L("бъбречен праг", "renal threshold"),
    gly: L("гликоген", "glycogen"), hgp: L("отделя", "releases"), store: L("складира", "stores"), uria: L("глюкозурия", "glucosuria"), none: L("няма", "none"),
    blood: L("Кръв", "Blood"), hours: L("време, h", "time, h"), gml: L("глюкоза, mmol/L", "glucose, mmol/L"), ig: L("инсулин, mU/L · глюкагон ÷5, pg/mL", "insulin, mU/L · glucagon ÷5, pg/mL"),
    glut: L("GLUT4 в мембраната", "GLUT4 in membrane"), flow: L("ширина ∝ поток, g/h", "width ∝ flow, g/h"), hypo: L("хипо", "hypo"), norm: L("норма", "normal")
  };
  const GH = 10.8;                                                    // mmol/min → g/h
  const bandW = gh => (gh <= 0.05 ? 0 : Math.min(24, 1.5 + gh * 0.55));
  function draw(g, p, R, t) {
    const P = S.p, s = S.s, d = M.derived(s, P), F = "Commissioner, sans-serif", G = s.G;
    g.fillStyle = "#16181c"; g.fillRect(0, 0, 640, 330);
    g.textBaseline = "alphabetic"; g.textAlign = "left";
    const txt = (str, x, y, sz, col, w, al) => { g.font = (w || 400) + " " + sz + "px " + F; g.fillStyle = col || "rgba(255,255,255,.85)"; g.textAlign = al || "left"; g.fillText(str, x, y); g.textAlign = "left"; };
    // --- скала на глюкозата (вляво) ---
    const gy = v => 305 - (Math.min(20, Math.max(2, v)) - 2) / 18 * 270, TX0 = 14, TW = 22;
    const bands = [[2, 3.9, C.red, .45], [3.9, 5.6, C.lblue, .5], [5.6, 7.8, C.grey, .35], [7.8, 10, C.gcg, .4], [10, 20, C.red, .35]];
    bands.forEach(b => { g.globalAlpha = b[3]; g.fillStyle = b[2]; g.fillRect(TX0, gy(b[1]), TW, gy(b[0]) - gy(b[1])); });
    g.globalAlpha = 1; g.fillStyle = "rgba(255,255,255,.12)"; g.fillRect(TX0 + 6, gy(Math.min(G, 20)), 10, gy(2) - gy(Math.min(G, 20)));
    g.fillStyle = C.gl; g.fillRect(TX0 + 7, gy(Math.min(G, 20)), 8, gy(2) - gy(Math.min(G, 20)));
    g.beginPath(); g.arc(TX0 + 11, gy(2) + 4, 9, 0, 7); g.fill();
    [3.9, 5.6, 7.8, 10].forEach(v => { g.fillStyle = "rgba(255,255,255,.6)"; g.fillRect(TX0 + TW, gy(v), 6, 1);
      txt(f(v, 1) + " · " + (v * 18).toFixed(0), TX0 + TW + 9, gy(v) + 4, 10.5, "rgba(255,255,255,.75)"); });
    txt("mmol/L · mg/dL", 8, 20, 10.5, "rgba(255,255,255,.55)");
    txt(T_(TX.thr), TX0 + TW + 9, gy(10) - 17, 10, C.red);
    g.fillStyle = "#fff"; g.beginPath(); g.moveTo(TX0 + TW + 1, gy(G)); g.lineTo(TX0 + TW + 8, gy(G) - 5); g.lineTo(TX0 + TW + 8, gy(G) + 5); g.closePath(); g.fill();
    // --- централна шина (кръв) ---
    const BX = 290, BT = 36, BB = 300;
    g.fillStyle = C.gl; g.globalAlpha = .28; g.fillRect(BX - 9, BT, 18, BB - BT); g.globalAlpha = 1;
    g.fillStyle = C.gl; g.fillRect(BX - 9, BT, 3, BB - BT); g.fillRect(BX + 6, BT, 3, BB - BT);
    txt(T_(TX.blood), BX, BT - 18, 12, "rgba(255,255,255,.9)", 600, "center");
    txt(f(G, 1) + " mmol/L", BX, BT - 5, 12, C.gl, 700, "center");
    const n = Math.round(Math.min(40, G * 2)); g.fillStyle = "#fff"; g.globalAlpha = .75;
    for (let i = 0; i < n; i++) { g.beginPath(); g.arc(BX - 5 + ((i * 37) % 10), BT + 4 + ((i * 53 + t * 0.9 * (1 + i % 3)) % (BB - BT - 8)), 1.6, 0, 7); g.fill(); } g.globalAlpha = 1;
    // лента с върх (x1,y1 → x2,y2)
    const band = (x1, y1, x2, y2, gh, col) => { const w = bandW(gh); if (w <= 0) return; g.globalAlpha = .85; g.fillStyle = col;
      const hw = Math.max(5, w * .9), ah = Math.min(16, 6 + w * .4), dir = x2 > x1 ? 1 : -1;
      g.beginPath(); g.moveTo(x1, y1 - w / 2); g.lineTo(x2 - dir * ah, y2 - w / 2); g.lineTo(x2 - dir * ah, y2 - hw / 2 - 3); g.lineTo(x2, y2); g.lineTo(x2 - dir * ah, y2 + hw / 2 + 3); g.lineTo(x2 - dir * ah, y2 + w / 2); g.lineTo(x1, y1 + w / 2); g.closePath(); g.fill(); g.globalAlpha = 1; };
    const node = (x, y, w, h, name, sub, col, gh) => { g.fillStyle = "rgba(255,255,255,.06)"; g.fillRect(x, y, w, h); g.strokeStyle = col; g.lineWidth = 1.5; g.strokeRect(x, y, w, h);
      txt(T_(name), x + 8, y + 17, 12, "rgba(255,255,255,.95)", 600); txt(sub, x + 8, y + h - 8, 11, "rgba(255,255,255,.75)"); };
    // черво → кръв
    const ra = (d.Ra + d.Riv) * GH;
    node(72 + 50, 44, 94, 54, TX.gut, f(s.gut + s.iv, 0) + " g", C.gl); band(216, 71, BX - 9, 71, ra, C.gl);
    txt(f(ra, 0) + " g/h", 232, 62 - bandW(ra) / 2, 10.5, "rgba(255,255,255,.8)");
    // черен дроб ⇄ кръв
    const hgp = d.HGP * GH, gs = d.GS * GH;
    node(122, 130, 94, 74, TX.liv, T_(TX.gly) + " " + f(s.Gly, 0) + " g", C.gcg);
    band(216, 152, BX - 9, 152, hgp, C.gl); band(BX - 9, 188, 216, 188, gs, C.gl);
    txt("↑ " + f(hgp, 1) + " g/h", 224, 140 - bandW(hgp) / 2 + 1, 10.5, "rgba(255,255,255,.85)");
    txt("↓ " + f(gs, 1) + " g/h", 224, 207, 10.5, "rgba(255,255,255,.85)");
    txt((d.netL > 0 ? T_(TX.hgp) : T_(TX.store)), 130, 168, 10.5, d.netL > 0 ? C.gcg : C.lblue, 600);
    // кръв → мозък, мускули/мазнини, бъбрек
    const brain = d.Ubr * GH, mus = (d.Ug4 + d.Uii) * GH, ren = d.ren * GH;
    node(366, 44, 104, 54, TX.brain, f(brain, 1) + " g/h", C.lblue); band(BX + 9, 71, 366, 71, brain, C.gl);
    node(366, 124, 104, 74, TX.mus, f(mus, 1) + " g/h", C.fat); band(BX + 9, 150, 366, 150, mus, C.gl);
    txt("GLUT4 " + f(d.glut4 * 100, 0) + " %", 374, 162, 10.5, C.fat, 600);
    node(366, 224, 104, 54, TX.kid, ren > 0.02 ? f(d.uglu, 0) + " g/" + T_(L("ден", "day")) : T_(TX.none), ren > 0.02 ? C.red : C.grey); band(BX + 9, 251, 366, 251, ren, C.gl);
    txt(T_(TX.flow), BX, 322, 10, "rgba(255,255,255,.5)", 400, "center");
    // --- панкреас (вдясно) ---
    const PX = 486, PW = 140;
    g.fillStyle = "rgba(255,255,255,.06)"; g.fillRect(PX - 8, 26, PW + 16, 290); g.strokeStyle = "rgba(255,255,255,.25)"; g.lineWidth = 1; g.strokeRect(PX - 8, 26, PW + 16, 290);
    txt(T_(TX.panc), PX, 46, 13, "rgba(255,255,255,.95)", 700);
    const bar = (y, name, v, vmax, col, valtxt, lo, hi) => { txt(T_(name), PX, y, 11.5, "rgba(255,255,255,.8)");
      g.fillStyle = "rgba(255,255,255,.1)"; g.fillRect(PX, y + 6, PW, 14);
      if (lo != null) { g.fillStyle = "rgba(255,255,255,.2)"; g.fillRect(PX + lo / vmax * PW, y + 3, (hi - lo) / vmax * PW, 20); }
      g.fillStyle = col; g.fillRect(PX, y + 6, Math.max(1, Math.min(1, v / vmax) * PW), 14);
      txt(valtxt, PX, y + 40, 13, "rgba(255,255,255,.95)", 700); };
    bar(72, TX.ib, s.I, 80, C.ins, f(s.I, 0) + " mU/L", 3, 20);
    bar(142, TX.ag, s.Gcg, 250, C.gcg, f(s.Gcg, 0) + " pg/mL", 50, 100);
    bar(212, TX.ket, s.K, 6, C.fat, f(s.K, 2) + " mmol/L", 0, 0.6);
  }
  function stats() {
    const P = S.p, s = S.s, d = M.derived(s, P);
    return [[L("Глюкоза", "Glucose"), f(s.G, 1) + " mmol/L"], [L("Глюкоза", "Glucose"), f(d.mgdl, 0) + " mg/dL"], [L("Инсулин (плазма)", "Insulin (plasma)"), f(s.I, 0) + " mU/L"],
      [L("Глюкагон", "Glucagon"), f(s.Gcg, 0) + " pg/mL"], [L("Черният дроб отделя", "Liver output"), f(d.HGP * GH, 1) + " g/h"], [L("Чернодробен гликоген", "Liver glycogen"), f(s.Gly, 0) + " g"],
      [L("GLUT4 в мембраната", "GLUT4 in membrane"), f(d.glut4 * 100, 0) + " %"], [L("Кетотела", "Ketones"), f(s.K, 2) + " mmol/L"],
      [L("Глюкоза в урината", "Urine glucose"), f(d.uglu, 0) + " g/" + T_(L("ден", "day"))]].map(x => [T_(x[0]), x[1].replace("g/ден", "g/" + T_(L("ден", "day")))]);
  }
  function note() {
    const s = S.s, G = s.G;
    if (G < 2.8) return T_(L("Тежка хипогликемия: мозъкът не получава достатъчно глюкоза — объркване, гърчове, кома. Нужна е глюкоза веднага.", "Severe hypoglycaemia: the brain is short of glucose — confusion, seizures, coma. Glucose is needed at once."));
    if (G < 3.9) return T_(L("Хипогликемия: глюкагонът и адреналинът растат — треперене, изпотяване, сърцебиене, глад.", "Hypoglycaemia: glucagon and adrenaline rise — tremor, sweating, palpitations, hunger."));
    if (s.K >= 3) return T_(L("Кетотела ≥3 mmol/L при липса на инсулин: кетоацидоза. Мастната тъкан се разгражда, а черният дроб прави кетотела.", "Ketones ≥3 mmol/L without insulin: ketoacidosis. Fat is broken down and the liver makes ketones."));
    if (G > 10) return T_(L("Над бъбречния праг (≈10 mmol/L): глюкозата се появява в урината и дърпа вода — полиурия и жажда.", "Above the renal threshold (≈10 mmol/L): glucose appears in urine and drags water — polyuria and thirst."));
    if (G > 7.8) return T_(L("Над 7,8 mmol/L: глюкозата е повишена; при 2 h след 75 g ≥11,1 диагнозата е диабет.", "Above 7.8 mmol/L: glucose is raised; ≥11.1 at 2 h after 75 g means diabetes."));
    if (s.gut > 5 || s.iv > 5) return T_(L("Храненето повишава глюкозата: инсулинът расте, потиска чернодробната продукция и отваря GLUT4 в мускулите и мазнините.", "Eating raises glucose: insulin rises, suppresses hepatic output and opens GLUT4 in muscle and fat."));
    return T_(L("Норма на гладно: черният дроб отделя точно толкова глюкоза, колкото харчат мозъкът и останалите тъкани.", "Normal fasting: the liver releases just as much glucose as the brain and other tissues use."));
  }
  const win = h => { const T = Math.max(6, Math.ceil((h.length ? h[h.length - 1][0] : 0) / 2) * 2); return [Math.max(0, T - 12), T]; };
  const plots = [
    { f: (p, R, h) => { const w = win(h), x = h.map(a => a[0]); return { xmin: w[0], xmax: w[1], ymin: 0, ymax: Math.max(12, Math.ceil(Math.max(10, ...h.map(a => a[1])) / 4) * 4), xlabel: T_(TX.hours), ylabel: T_(TX.gml),
        series: [{ x, y: h.map(a => a[1]), color: C.gl, width: 2.4 }], hlines: [{ y: 10, color: C.red, label: "10" }, { y: 7.8, color: C.grey, label: "7,8" }, { y: 3.9, color: C.grey, label: "3,9" }] }; } },
    { f: (p, R, h) => { const w = win(h), x = h.map(a => a[0]); return { xmin: w[0], xmax: w[1], ymin: 0, ymax: Math.max(60, Math.ceil(Math.max(40, ...h.map(a => a[2]), ...h.map(a => a[3])) / 20) * 20), xlabel: T_(TX.hours), ylabel: T_(TX.ig),
        series: [{ x, y: h.map(a => a[2]), color: C.ins, width: 2.4 }, { x, y: h.map(a => a[3]), color: C.gcg, width: 2, dash: [5, 3] }] }; } }
  ];
  /*GEN:BEGIN*/
const tests=[
 {q:L("Кои клетки на островчето отделят глюкагон?","Which islet cells secrete glucagon?"),
  opts:["β","δ",L("ацинарните","acinar"),"α"],a:3,lvl:"R",stg:2,
  why:[L("β-клетките отделят инсулин.","β-cells secrete insulin."),
   L("δ-клетките отделят соматостатин.","δ-cells secrete somatostatin."),
   L("Ацинарните клетки отделят ензими.","Acinar cells secrete enzymes."),
   L("Вярно: α-клетките (≈25 %) отделят глюкагон.","Correct: α-cells (≈25 %) secrete glucagon.")],
  expl:L("G&H гл. 79.","G&H ch. 79.")},
 {q:L("Коя стойност на 2-рия час при ОГТТ (75 g) означава диабет?","Which 2-h value in a 75 g OGTT means diabetes?"),
  opts:[L("≥ 6,5","≥ 6.5"),L("≥ 7,8","≥ 7.8"),L("≥ 11,1 mmol/L","≥ 11.1 mmol/L"),L("≥ 7,0","≥ 7.0")],a:2,lvl:"R",stg:1,
  why:[L("6,5 е прагът на HbA1c в %.","6.5 is the HbA1c threshold in %."),
   L("7,8–11,0 е нарушен толеранс.","7.8–11.0 is impaired tolerance."),
   L("Вярно: ≥ 11,1 mmol/L (200 mg/dL).","Correct: ≥ 11.1 mmol/L (200 mg/dL)."),
   L("7,0 е прагът на гладно.","7.0 is the fasting threshold.")],
  expl:L("ADA. Модел: здрав ≈6,2, тип 2 ≈15.","ADA. Model: healthy ≈6.2, type 2 ≈15.")},
 {q:L("Какво пряко затваря K_ATP каналите на β-клетката при висока глюкоза?","What directly closes β-cell K_ATP channels at high glucose?"),
  opts:["Ca²⁺",L("инсулинът","insulin"),"cAMP","ATP/ADP ↑"],a:3,lvl:"U",stg:3,
  why:[L("Ca²⁺ влиза след деполяризацията.","Ca²⁺ enters after depolarisation."),
   L("Инсулинът не затваря канала.","Insulin does not close the channel."),
   L("cAMP усилва екзоцитозата, но не затваря канала.","cAMP amplifies exocytosis but does not close the channel."),
   L("Вярно: глюкокиназата и митохондрията вдигат ATP, който затваря Kir6.2/SUR1.","Correct: glucokinase and the mitochondrion raise ATP, which closes Kir6.2/SUR1.")],
  expl:L("Модел: G 5 → 9, отворени K_ATP ≈91 → 40 %.","Model: G 5 → 9, open K_ATP ≈91 → 40 %.")},
 {q:L("75 g глюкоза през устата вдигат инсулина повече от 75 g венозно. Защо?","75 g glucose by mouth raise insulin more than 75 g IV. Why?"),
  opts:[L("GLP-1 и GIP от червото","GLP-1 and GIP from the gut"),L("пероралната се всмуква по-бързо","oral glucose is absorbed faster"),L("венозната не стига до панкреаса","IV glucose misses the pancreas"),L("черният дроб разгражда венозния инсулин","the liver degrades IV insulin")],a:0,lvl:"U",stg:2,
  why:[L("Вярно: инкретините усилват глюкозо-зависимата секреция.","Correct: incretins amplify glucose-dependent secretion."),
   L("В модела скоростта е еднаква.","In the model the rate is the same."),
   L("Венозната глюкоза стига до островчето.","IV glucose reaches the islet."),
   L("Чернодробното извличане е еднакво.","Hepatic extraction is the same.")],
  expl:L("Модел, 45 min: перорално I ≈70, венозно ≈55 mU/L.","Model, 45 min: oral I ≈70, IV ≈55 mU/L.")},
 {q:L("При работа инсулинът пада, а мускулът поема повече глюкоза. Как?","During exercise insulin falls, yet muscle takes up more glucose. How?"),
  opts:[L("мускулът минава на GLUT2","muscle switches to GLUT2"),L("мускулът гори само мазнини","muscle burns only fat"),L("контракцията вкарва GLUT4","contraction inserts GLUT4"),L("рецепторите се удвояват","receptors double")],a:2,lvl:"U",stg:4,
  why:[L("Мускулът няма GLUT2.","Muscle has no GLUT2."),
   L("Работещият мускул гори и глюкоза.","Working muscle burns glucose too."),
   L("Вярно: Ca²⁺ и AMPK преместват GLUT4 без инсулин.","Correct: Ca²⁺ and AMPK move GLUT4 without insulin."),
   L("Рецепторите не се удвояват за минути.","Receptors do not double within minutes.")],
  expl:L("Модел, 70 %: GLUT4 ×13, глюкоза ≈5,2.","Model, 70 %: GLUT4 ×13, glucose ≈5.2.")},
 {q:L("Над каква глюкоза се появява глюкозурия при здрав бъбрек?","Above what glucose does glucosuria appear with healthy kidneys?"),
  opts:["≈20 mmol/L","≈10",L("никога","never"),"≈5"],a:1,lvl:"U",stg:6,
  why:[L("Глюкозурията започва по-рано.","Glucosuria starts earlier."),
   L("Вярно: над ≈10 mmol/L SGLT2/SGLT1 се насищат.","Correct: above ≈10 mmol/L SGLT2/SGLT1 saturate."),
   L("Реабсорбцията има максимум (Tm).","Reabsorption has a maximum (Tm)."),
   L("При 5 mmol/L всичко се връща.","At 5 mmol/L all is reabsorbed.")],
  expl:L("G&H гл. 28: Tm ≈375 mg/min.","G&H ch. 28: Tm ≈375 mg/min.")},
 {q:L("Кой е първият отговор, когато глюкозата пада?","What is the first response when glucose falls?"),
  opts:[L("инсулинът спира (≈4,5)","insulin stops (≈4.5)"),L("растежен хормон ↑","growth hormone ↑"),L("симптоми (≈3,0)","symptoms (≈3.0)"),L("кортизол ↑","cortisol ↑")],a:0,lvl:"U",stg:7,
  why:[L("Вярно: β-клетките намаляват инсулина при ≈4,4–4,6 mmol/L.","Correct: β-cells cut insulin at ≈4.4–4.6 mmol/L."),
   L("Растежният хормон е бавен.","Growth hormone is slow."),
   L("Симптомите идват след хормоните.","Symptoms come after the hormones."),
   L("Кортизолът е късна защита.","Cortisol is a late defence.")],
  expl:L("Cryer: глюкагон и адреналин ↑ при ≈3,6–3,9.","Cryer: glucagon and adrenaline ↑ at ≈3.6–3.9.")},
 {q:L("След 24 h гладуване гликогенът е почти изчерпан, а глюкозата е ≈4,6 mmol/L. Какво я пази?","After a 24-h fast glycogen is nearly gone, yet glucose is ≈4.6 mmol/L. What keeps it?"),
  opts:[L("мозъкът спира глюкозата","the brain stops glucose"),L("глюконеогенезата","gluconeogenesis"),L("мускулният гликоген","muscle glycogen"),L("бъбрекът","the kidney")],a:1,lvl:"A",stg:5,
  why:[L("Мозъкът продължава да гори глюкоза.","The brain keeps burning glucose."),
   L("Вярно: черният дроб прави глюкоза от лактат, аминокиселини и глицерол.","Correct: the liver makes glucose from lactate, amino acids and glycerol."),
   L("Мускулът няма глюкозо-6-фосфатаза.","Muscle lacks glucose-6-phosphatase."),
   L("Бъбрекът и без това връща всичко.","The kidney already returns everything.")],
  expl:L("Модел, 24 h: гликоген ≈9 g, глюконеогенеза ≈79 %.","Model, 24 h: glycogen ≈9 g, gluconeogenesis ≈79 %.")},
 {q:L("Мъж, 52 г., ИТМ 34: гладно 7,4 mmol/L (два пъти), инсулин 22 mU/L, висок C-пептид, без кетотела. Диагноза?","Man, 52, BMI 34: fasting 7.4 mmol/L (twice), insulin 22 mU/L, high C-peptide, no ketones. Diagnosis?"),
  opts:[L("тип 1","type 1"),L("норма","normal"),L("тип 2","type 2"),L("инсулином","insulinoma")],a:2,lvl:"A",stg:4,
  why:[L("При тип 1 C-пептидът е нисък.","In type 1 C-peptide is low."),
   L("Две стойности ≥ 7,0 са диабет.","Two values ≥ 7.0 mean diabetes."),
   L("Вярно: хипергликемия при висок собствен инсулин е резистентност.","Correct: hyperglycaemia with high own insulin means resistance."),
   L("Инсулиномът дава хипогликемия.","Insulinoma causes hypoglycaemia.")],
  expl:L("Пресет „Тип 2“: ≈7,1 при инсулин ≈13.","'Type 2' preset: ≈7.1 with insulin ≈13.")},
 {q:L("19 г.: жажда, полиурия, отслабване, дъх на ацетон; глюкоза 24, β-OHB 4,5 mmol/L, pH 7,2. Механизъм?","Age 19: thirst, polyuria, weight loss, acetone breath; glucose 24, β-OHB 4.5 mmol/L, pH 7.2. Mechanism?"),
  opts:[L("липса на инсулин → кетогенеза","insulin lack → ketogenesis"),L("лактатна ацидоза","lactic acidosis"),L("дихателна ацидоза","respiratory acidosis"),L("излишък на инсулин","insulin excess")],a:0,lvl:"A",stg:7,
  why:[L("Вярно: без инсулин мазнините се разграждат, а черният дроб прави кетотела.","Correct: without insulin fat is broken down and the liver makes ketones."),
   L("Лактатът не обяснява високия β-OHB.","Lactate does not explain the high β-OHB."),
   L("Дишането тук е усилено (Кусмаул).","Breathing is increased here (Kussmaul)."),
   L("Излишъкът на инсулин дава хипогликемия.","Insulin excess causes hypoglycaemia.")],
  expl:L("Консенсус 2024: β-OHB ≥ 3,0, pH < 7,3.","2024 consensus: β-OHB ≥ 3.0, pH < 7.3.")},
 {q:L("Медицинска сестра без диабет: глюкоза 2,4 mmol/L, висок инсулин, нисък C-пептид. Причина?","A nurse without diabetes: glucose 2.4 mmol/L, high insulin, low C-peptide. Cause?"),
  opts:[L("инсулином","insulinoma"),L("гладуване","fasting"),L("сулфанилурейно","sulfonylurea"),L("инжектиран инсулин","injected insulin")],a:3,lvl:"A",stg:7,
  why:[L("При инсулином C-пептидът е висок.","In insulinoma C-peptide is high."),
   L("При гладуване инсулинът е нисък.","In fasting insulin is low."),
   L("Сулфанилурейното вдига и C-пептида.","A sulfonylurea raises C-peptide too."),
   L("Вярно: инжекционният инсулин няма C-пептид, а собственият е потиснат.","Correct: injected insulin has no C-peptide and own secretion is suppressed.")],
  expl:L("C-пептидът се отделя 1:1 със собствения инсулин.","C-peptide is released 1:1 with own insulin.")},
 {q:L("Пациент на емпаглифлозин (SGLT2 инхибитор) има глюкоза 7 mmol/L и глюкозурия. Защо?","A patient on empagliflozin (SGLT2 inhibitor) has glucose 7 mmol/L and glucosuria. Why?"),
  opts:[L("филтрацията се е удвоила","filtration has doubled"),L("грешка в анализа","lab error"),L("прагът пада под 10","the threshold falls below 10"),L("бъбречна недостатъчност","renal failure")],a:2,lvl:"A",stg:6,
  why:[L("GFR и глюкозата не са се променили.","GFR and glucose have not changed."),
   L("Прагът зависи от работещите преносители.","The threshold depends on working transporters."),
   L("Вярно: с блокиран SGLT2 глюкозата изтича и при нормална концентрация.","Correct: with SGLT2 blocked glucose leaks even at normal levels."),
   L("Глюкозурията е очакван ефект на лекарството.","Glucosuria is the expected drug effect.")],
  expl:L("SGLT2 инхибиторите губят глюкоза с урината.","SGLT2 inhibitors lose glucose in urine.")},
];
const EXP=[
 {q:L("Здрав: натисни „Хранене“ (75 g). Пик и 2-ри час?","Healthy: press 'Meal' (75 g). Peak and 2-h value?"),
  opts:[L("> 11 и остава висока","> 11 and stays high"),L("пик ≈8,3; 2-ри час ≈6,2","peak ≈8.3; 2 h ≈6.2"),L("не се променя","no change")],a:1,set:{"pre": "norm", "ev": "meal"},
  expl:L("Инсулинът (до ≈90 mU/L) вкарва глюкозата в мускулите и черния дроб (гликоген +14 g); глюкагонът пада наполовина.","Insulin (up to ≈90 mU/L) drives glucose into muscle and liver (glycogen +14 g); glucagon halves.")},
 {q:L("Здрав: „Глюкоза венозно“ (същите 75 g). Сравни с храненето.","Healthy: 'IV glucose' (same 75 g). Compare with the meal."),
  opts:[L("глюкоза ≈9,6, инсулин по-нисък","glucose ≈9.6, insulin lower"),L("същото","the same"),L("инсулинът не расте","insulin does not rise")],a:0,set:{"pre": "norm", "ev": "iv"},
  expl:L("Без GLP-1 и GIP β-клетките отговарят само на глюкозата: инсулин ≈55 срещу ≈70 mU/L на 45 min.","Without GLP-1 and GIP β-cells respond to glucose alone: insulin ≈55 vs ≈70 mU/L at 45 min.")},
 {q:L("„Диабет тип 1“, 24 h. Кетотелата?","'Type 1 diabetes', 24 h. Ketones?"),
  opts:[L("< 0,6 mmol/L","< 0.6 mmol/L"),L("> 3 mmol/L — кетоацидоза","> 3 mmol/L — ketoacidosis"),L("падат до нула","fall to zero")],a:1,set:{"pre": "t1"},
  expl:L("Без инсулин липолизата не спира: кетотела ≈2 за 6 h и > 4 за 24 h; глюкоза ≈15–18 и глюкозурия.","Without insulin lipolysis continues: ketones ≈2 in 6 h and > 4 in 24 h; glucose ≈15–18 and glucosuria.")},
 {q:L("„Диабет тип 2“ + „Хранене“. Инсулинът на 2-рия час (здрав ≈32 mU/L)?","'Type 2 diabetes' + 'Meal'. Insulin at 2 h (healthy ≈32 mU/L)?"),
  opts:[L("почти нула","almost zero"),L("≈70 mU/L, глюкоза ≈15","≈70 mU/L, glucose ≈15"),L("като при здрав","as in health")],a:1,set:{"pre": "t2", "ev": "meal"},
  expl:L("Резистентност плюс недостатъчна β-компенсация: висок инсулин и хипергликемия едновременно.","Resistance plus insufficient β-compensation: high insulin and hyperglycaemia together.")},
 {q:L("„Хипогликемия от инсулин“ (8 E). Кой хормон расте най-много?","'Insulin-induced hypoglycaemia' (8 U). Which hormone rises most?"),
  opts:[L("инсулинът","insulin"),L("глюкагон ×3 и адреналин ×4–5","glucagon ×3 and adrenaline ×4–5"),L("нищо","nothing")],a:1,set:{"pre": "hypo"},
  expl:L("Под ≈3,6 mmol/L реагират α-клетките и надбъбрекът; глюкозата се връща от ≈2,8 до ≈4,7 за 4 h.","Below ≈3.6 mmol/L α-cells and the adrenal respond; glucose returns from ≈2.8 to ≈4.7 in 4 h.")},
];
const gl=[
 {t:L("Инсулин","Insulin"),re:"инсулин(?!ом)[а-я]*",d:L("Хормон на β-клетките. Понижава глюкозата: GLUT4 в мускула и мазнините, гликоген в черния дроб, спира липолизата.","β-cell hormone. Lowers glucose: GLUT4 in muscle and fat, glycogen in the liver, stops lipolysis.")},
 {t:L("Глюкагон","Glucagon"),re:"глюкагон[а-я]*",d:L("Хормон на α-клетките. Повишава глюкозата чрез cAMP: гликогенолиза и глюконеогенеза в черния дроб.","α-cell hormone. Raises glucose via cAMP: hepatic glycogenolysis and gluconeogenesis.")},
 {t:L("Островче на Лангерханс","Islet of Langerhans"),re:"островч[а-я]*( на Лангерханс)?|Лангерханс",d:L("Ендокринна единица на панкреаса: β (≈60 %), α (≈25 %), δ (≈10 %) клетки.","Endocrine unit of the pancreas: β (≈60 %), α (≈25 %), δ (≈10 %) cells.")},
 {t:L("K_ATP канал","K_ATP channel"),re:"K_?ATP|ATP-чувствител[а-я]* (K⁺ )?канал[а-я]*",d:L("K⁺ канал (Kir6.2 + SUR1), който ATP затваря.","K⁺ channel (Kir6.2 + SUR1) closed by ATP.")},
 {t:"GLUT4",re:"GLUT4",d:L("Инсулин-зависим преносител на глюкоза в мускула и мазнините.","Insulin-dependent glucose transporter in muscle and fat.")},
 {t:L("Инкретини","Incretins"),re:"инкретин[а-я]*|GLP-1|GIP",d:L("Чревни хормони (GLP-1, GIP), които усилват глюкозо-зависимата секреция на инсулин при хранене.","Gut hormones (GLP-1, GIP) that amplify glucose-dependent insulin secretion after a meal.")},
 {t:L("Глюконеогенеза","Gluconeogenesis"),re:"глюконеогенез[а-я]*",d:L("Нова глюкоза от лактат, аминокиселини и глицерол, главно в черния дроб.","New glucose from lactate, amino acids and glycerol, mainly in the liver.")},
 {t:L("Кетотела","Ketone bodies"),re:"кетотел[а-я]*|кетоацидоз[а-я]*",d:L("Ацетоацетат, β-хидроксибутират и ацетон от мастни киселини при липса на инсулин.","Acetoacetate, β-hydroxybutyrate and acetone made from fatty acids when insulin is lacking.")},
 {t:L("Бъбречен праг за глюкозата","Renal glucose threshold"),re:"бъбреч[а-я]* праг|глюкозури[а-я]*",d:L("Глюкоза в плазмата (≈10 mmol/L), над която SGLT2/SGLT1 не връщат цялата филтрирана глюкоза.","Plasma glucose (≈10 mmol/L) above which SGLT2/SGLT1 cannot return all filtered glucose.")},
 {t:L("C-пептид","C-peptide"),re:"C-пептид[а-я]*",d:L("Отцепва се от проинсулина и се отделя 1:1 с ендогенния инсулин.","Cleaved from proinsulin and released 1:1 with endogenous insulin.")},
];
/*GEN:END*/

  function view(main) {
    S.p = M.params0(); S.s = M.init(S.p); S.t = 0; START = {};
    const cfg = {
      key: ID, h2: L("Глюкозна хомеостаза: инсулин и глюкагон", "Glucose homeostasis: insulin and glucagon"),
      lead: L("Кръвната захар се пази в тесни граници от два хормона с противоположно действие. Нахрани модела, инжектирай инсулин или промени чувствителността на тъканите. 1 s = 10 min.", "Blood glucose is held within narrow limits by two hormones with opposite actions. Feed the model, inject insulin or change tissue sensitivity. 1 s = 10 min."),
      ch: 330, cw: 640, speed: 10, dtmax: 0.5, hmax: 720, recdt: 2, sl: SL.map(o => Object.assign({}, o, o.unit ? { unit: T_(o.unit) } : {})), pre: PRE, exp: EXP, plots,
      ev: Object.fromEntries(Object.entries(EV).map(([k, v]) => [k, { l: v.l, f: v.f }])),
      init: p => { S.p = full(p); const st = START; START = {}; const q = Object.assign({}, S.p, st); S.s = M.init(q); S.t = 0; return S.s; },
      step(s, p, dt) { if (!(dt > 0)) return; S.p = full(p); S.s = Object.assign(s, M.step(s, S.p, dt)); S.t += dt; },
      rec: (s, p, t) => [t / 60, S.s.G, S.s.I, S.s.Gcg / 5],
      calc: () => null, stats: () => stats(), note: () => note(), draw,
      legend: `<span><i style="background:${C.gl}"></i>${T_(TX.glu)}</span><span><i style="background:${C.ins}"></i>${T_(L("инсулин", "insulin"))}</span><span><i style="background:${C.gcg}"></i>${T_(L("глюкагон", "glucagon"))}</span><span><i style="background:${C.fat}"></i>${T_(L("мазнини, кетотела", "fat, ketones"))}</span><span><i style="background:${C.red}"></i>${T_(TX.thr)}</span>`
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
  zRegister(ID, { name: L("Глюкозна хомеостаза: инсулин и глюкагон", "Glucose homeostasis: insulin and glucagon"), view, tests, exp: EXP, gl, en: EN });
})();
