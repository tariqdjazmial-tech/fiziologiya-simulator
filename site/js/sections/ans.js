/* ===== ans: Вегетативна нервна система — модел, изглед, тест (надградена тема) =====
   Спецификация: design/topics/ans/spec.json. Източници: Guyton & Hall гл. 61, Katzung (автономна фармакология).
   Модел: NE, ACh, Epi (nM), пулс, зеница, бронх, перисталтика, детрузор; време в секунди; 1 s = 4 s модел. */
(function () {
  "use strict";
  const ID = "ans";
  // ---------- МОДЕЛ (буквално от model-ref.js; тест: node design/tools/spec-test.mjs ans) ----------

const cl=(x,a,b)=>Math.max(a,Math.min(b,x));
const M={
params0:()=>({sym:15,vag:45,atr:0,prop:0,epiInf:0,neo:0,praz:0,hex:0,
 NEmax:100,AChmax:100,EpiAdr:45,kinf:0.6,kneo:3,kswn:1.5,
 Kb1:55,Kb2:60,Ka:45,Km:45,Sh:65,Vh:97,HR0:100,
 tNE:2,tACh:0.3,tEpi:120,tHR:3,tPup:2,tBr:4,tGi:6,tDet:4}),
core(s,p){
 const gg=1-0.95*(p.hex||0)/100,fS=(p.sym/100)*gg,fV=(p.vag/100)*gg;
 // освобождаване ∝ честота; при неостигмин равновесното ACh расте (по-бавно разграждане)
 const NEt=p.NEmax*fS,ACht=p.AChmax*fV*(1+p.kneo*(p.neo||0)/100),Epit=p.EpiAdr*fS+p.kinf*(p.epiInf||0);
 const NE=Math.max(0,s.NE),ACh=Math.max(0,s.ACh),Epi=Math.max(0,s.Epi);
 const bp=1-(p.prop||0)/100,ba=1-(p.atr||0)/100,bz=1-(p.praz||0)/100;
 // агонисти за всеки клас рецептори: NE върху α и β, адреналин върху β₂ силно
 const Ab1=NE+Epi,Ab2=0.3*NE+Epi,Aa=NE+0.5*Epi;
 const b1=Ab1/(Ab1+p.Kb1)*bp,b2=Ab2/(Ab2+p.Kb2)*bp,a1=Aa/(Aa+p.Ka)*bz,m=ACh/(ACh+p.Km)*ba;
 // SA възел: β₁→Gs→cAMP↑ (ускорява); M₂→Gi→cAMP↓ и GIRK K⁺↑ (забавя)
 const cAMP=(0.3+b1+0.3*b2)*(1-0.6*m);
 const HRt=cl(p.HR0+p.Sh*b1-p.Vh*m,35,210);
 // зеница: дилататор (α₁, симпатикус) разширява; сфинктер (M₃) свива; без тонус ≈ средна
 const pupt=cl(6.0-4.2*m+2.6*a1,1.5,9);
 // бронхи % диаметър: β₂ разширява, M₃ свива
 const brt=cl(100+40*b2-45*m,45,150);
 // перисталтика: M₃ усилва, симпатикусът потиска
 const git=cl(100*(0.3+1.4*m)*(1-0.6*fS),3,220);
 const dett=cl(0.1+0.9*m,0,1);
 const SV=70*(1+0.6*b1),CO=s.HR*SV/1000;
 const TPR=cl(1+1.3*a1-0.35*b2,0.3,3.5);
 const MAP=cl(93*Math.pow(CO/5.24,0.2)*Math.pow(TPR/1.196,0.8),40,200);
 const sal=cl(100*(0.15+1.7*m),0,220);
 // потта е симпатикова, но ХОЛИНЕРГИЧНА (мускаринова) → спира от атропин, расте при AChE инхибиция
 const sw=cl(130*fS*(1+p.kswn*(p.neo||0)/100)*ba,0,180);
 const glu=5+3*b2;
 return {NEt,ACht,Epit,HRt,pupt,brt,git,dett,
  b1:100*b1,b2:100*b2,a1:100*a1,M:100*m,cAMP,CO,SV,MAP,TPR,sal,sw,glu};
},
OUT:["b1","b2","a1","M","cAMP","CO","SV","MAP","TPR","sal","sw","glu"],
derived(s,p){const d=M.core(s,p),o={};for(const k of M.OUT)o[k]=d[k];return o},
init(p){const gg=1-0.95*(p.hex||0)/100,fS=(p.sym/100)*gg,fV=(p.vag/100)*gg;
 let s={NE:p.NEmax*fS,ACh:p.AChmax*fV*(1+p.kneo*(p.neo||0)/100),Epi:p.EpiAdr*fS+p.kinf*(p.epiInf||0),
  HR:70,pup:4,br:100,gi:100,det:0.5};
 const d=M.core(s,p);s.HR=d.HRt;s.pup=d.pupt;s.br=d.brt;s.gi=d.git;s.det=d.dett;return s},
step(s,p,dt){const d=M.core(s,p),r=t=>1-Math.exp(-dt/t),tAChE=p.tACh*(1+p.kneo*(p.neo||0)/100);
 return {NE:s.NE+(d.NEt-s.NE)*r(p.tNE),ACh:s.ACh+(d.ACht-s.ACh)*r(tAChE),Epi:s.Epi+(d.Epit-s.Epi)*r(p.tEpi),
  HR:s.HR+(d.HRt-s.HR)*r(p.tHR),pup:s.pup+(d.pupt-s.pup)*r(p.tPup),br:s.br+(d.brt-s.br)*r(p.tBr),
  gi:s.gi+(d.git-s.gi)*r(p.tGi),det:s.det+(d.dett-s.det)*r(p.tDet)}}};


  (window.__M = window.__M || {})[ID] = M;
  if (typeof zRegister !== "function") return;                           // в Node спираме тук
  const T_ = x => (window.T ? window.T(x) : x), EN = (window.__EN = window.__EN || {}), L = (bg, en) => { if (en) EN[bg] = en; return bg; };
  const f = (v, d) => (Number.isFinite(v) ? (typeof fmt === "function" ? fmt(v, d) : v.toFixed(d)) : "—").replace("-", "−");
  const C = { sym: "#e8590c", par: "#4c6ef5", red: "#e03131", lblue: "#4dabf7", vio: "#9c36b5", grey: "#868e96", tis: "#c0705a", brain: "#b8aead", blue: "#1c7ed6" };

  // ---------- СЪСТОЯНИЕ ----------
  const S = (window.__S = window.__S || {})[ID] = { p: M.params0(), s: null, t: 0 };
  let HID = {}, OV = {}, REF = {};          // HID: неостигмин/празозин/хексаметоний (само в пресети); OV: събитие „стрес“
  const XK = ["neo", "praz", "hex"], KEYS = ["sym", "vag", "atr", "prop", "epiInf"];
  const eff = p => { const o = M.params0(); KEYS.forEach(k => { if (p[k] != null) o[k] = p[k]; });
    Object.keys(OV).forEach(k => { if (p[k] === REF[k]) o[k] = OV[k]; });
    XK.forEach(k => { o[k] = HID[k] || 0; }); return o; };
  S.s = M.init(eff(S.p));
  const mkPre = (n, set, info, ev) => { const o = { n, info }; Object.defineProperty(o, "set", { enumerable: true, get() { HID = {}; const r = {}; Object.keys(set).forEach(k => { if (XK.indexOf(k) >= 0) HID[k] = set[k]; else r[k] = set[k]; }); return r; } }); if (ev) o.ev = ev; return o; };
  const PRE = {
    rest: mkPre(L("Покой", "Rest"), {}, L("Преобладава вагусът: пулс ≈70, зеница ≈4,5 mm, перисталтика и слюнка активни.", "Vagus dominates: HR ≈70, pupil ≈4.5 mm, gut and saliva active.")),
    fight: mkPre(L("„Бий се или бягай“", "Fight-or-flight"), { sym: 95, vag: 5 }, L("Симпатиков разряд + адреналин: пулс ≈137, зеница ≈7,5 mm, бронходилатация, глюкоза ↑, перисталтика ≈19%.", "Sympathetic discharge + adrenaline: HR ≈137, pupil ≈7.5 mm, bronchodilation, glucose ↑, peristalsis ≈19%."), "stress"),
    atr: mkPre(L("Атропин", "Atropine"), { atr: 100 }, L("Блок на M: пулс ≈118, зеници ≈6,8 mm, слюнка ≈15%, суха кожа, забавени черва.", "M block: HR ≈118, pupils ≈6.8 mm, saliva ≈15%, dry skin, slowed gut.")),
    astma: mkPre(L("β-блокер при астматик", "β-blocker in an asthmatic"), { sym: 15, vag: 60, prop: 100 }, L("Пропранолол маха β₂-дилатацията; M₃ остава неуравновесен → бронхоспазъм (≈74%), пулсът пада.", "Propranolol removes β₂ dilation; M₃ unopposed → bronchospasm (≈74%), HR falls.")),
    orgp: mkPre(L("Отравяне с органофосфати", "Organophosphate poisoning"), { neo: 100, vag: 70, sym: 30 }, L("Инхибирана AChE → ACh↑↑ (SLUDGE): слюнка↑, миоза, бронхоспазъм, перисталтика↑, пот, брадикардия. Лечение — атропин.", "AChE inhibited → ACh↑↑ (SLUDGE): salivation↑, miosis, bronchospasm, peristalsis↑, sweat, bradycardia. Treat with atropine."))
  };
  const EV = { stress: { l: L("Внезапен стрес", "Sudden stress"), f: (s, p) => { OV = { sym: 95, vag: 10 }; REF = { sym: p.sym, vag: p.vag }; } } };

  // ---------- ИЗГЛЕД ----------
  const SL = [
    { k: "sym", label: L("Симпатиков тонус", "Sympathetic tone"), min: 0, max: 100, step: 5, value: 15, unit: "%", hint: L("покой ≈15, „бий се“ ≈95", "rest ≈15, fight ≈95") },
    { k: "vag", label: L("Вагусов (парасимпатиков) тонус", "Vagal (parasympathetic) tone"), min: 0, max: 100, step: 5, value: 45, unit: "%", hint: L("в покой преобладава", "dominates at rest") },
    { k: "atr", label: L("Атропин (M-блок)", "Atropine (M block)"), min: 0, max: 100, step: 10, value: 0, unit: "%", hint: L("блок на мускариновите рецептори", "blocks muscarinic receptors") },
    { k: "prop", label: L("Пропранолол (β-блок)", "Propranolol (β block)"), min: 0, max: 100, step: 10, value: 0, unit: "%", hint: L("неселективен β₁/β₂ блокер", "non-selective β₁/β₂ blocker") },
    { k: "epiInf", label: L("Адреналин венозно", "IV adrenaline"), min: 0, max: 100, step: 10, value: 0, unit: "%", hint: L("100 % ≈ +60 nM адреналин в плазмата", "100 % ≈ +60 nM plasma adrenaline") }
  ];
  const TX = {
    sym: L("Симпатикус", "Sympathetic"), par: L("Парасимпатикус", "Parasympathetic"), segS: L("T1–L2", "T1–L2"), segP: L("ствол · S2–S4", "brainstem · S2–S4"),
    rec: L("Рецептори, заемане", "Receptors, occupancy"), med: L("Медиатори, nM", "Transmitters, nM"), blk: L("Блокери и ензими", "Blockers and enzymes"),
    pup: L("Зеница", "Pupil"), sal: L("Слюнка", "Saliva"), sweat: L("пот", "sweat"), heart: L("Сърце", "Heart"), br: L("Бронх", "Bronchus"), gi: L("Черва", "Gut"), bl: L("Мехур", "Bladder"), adr: L("Надбъбр. медула", "Adrenal medulla"),
    norm: L("норма", "normal"), det: L("детрузор", "detrusor"), diam: L("диаметър", "diameter"), time: L("време, s", "time, s"),
    hrmap: L("пулс, /min · MAP, mmHg", "HR, /min · MAP, mmHg"), nm: L("концентрация, nM", "concentration, nM"), none: L("няма", "none"), cAMP: L("cAMP в SA възела", "SA-node cAMP"),
    atr: L("атропин", "atropine"), prop: L("пропранолол", "propranolol"), praz: L("празозин", "prazosin"), hex: L("хексаметоний", "hexamethonium"), neo: L("неостигмин", "neostigmine"),
    tM: L("M", "M"), tB: L("β₁/β₂", "β₁/β₂"), tA: L("α₁", "α₁"), tN: L("N_N ганглий", "N_N ganglion"), tAChE: L("AChE", "AChE"), gang: L("ганглий", "ganglion"), bst: L("мозъчен ствол", "brainstem")
  };
  TX.sped = L("перисталтика", "peristalsis");
  const NORM = { b1: 28, b2: 16, a1: 29, M: 50, NE: 15, ACh: 45, Epi: 7 };
  function draw(g, p, R, t) {
    const P = S.p, s = S.s, d = M.derived(s, P), F = "Commissioner, sans-serif", cl = (x, a, b) => Math.max(a, Math.min(b, x));
    const gg = 1 - 0.95 * (P.hex || 0) / 100, fS = P.sym / 100 * gg, fV = P.vag / 100 * gg;
    g.fillStyle = "#16181c"; g.fillRect(0, 0, 640, 450);
    g.textBaseline = "alphabetic"; g.textAlign = "left";
    const txt = (str, x, y, sz, col, w, al) => { g.font = (w || 400) + " " + sz + "px " + F; g.fillStyle = col || "rgba(255,255,255,.85)"; g.textAlign = al || "left"; g.fillText(str, x, y); g.textAlign = "left"; };
    const bar = (x, y, w, name, v, vmax, col, valtxt, norm, blk) => {
      txt(T_(name), x, y, 11.5, "rgba(255,255,255,.85)"); txt(valtxt, x + w, y, 11.5, "#fff", 700, "right");
      g.fillStyle = "rgba(255,255,255,.1)"; g.fillRect(x, y + 5, w, 11);
      g.fillStyle = col; g.fillRect(x, y + 5, Math.max(1, cl(v / vmax, 0, 1) * w), 11);
      if (norm != null) { g.fillStyle = "rgba(255,255,255,.85)"; g.fillRect(x + cl(norm / vmax, 0, 1) * w - 1, y + 2, 2, 17); }
      if (blk > 0) { g.strokeStyle = C.red; g.lineWidth = 2; g.beginPath(); g.moveTo(x - 3, y + 2); g.lineTo(x + w + 3, y + 19); g.stroke(); } };
    // --- рецептори (вляво) ---
    txt(T_(TX.rec), 8, 20, 12, "rgba(255,255,255,.95)", 700);
    const bz = (P.praz || 0), bm = P.atr, bp = P.prop;
    bar(8, 48, 138, L("β₁ (сърце)", "β₁ (heart)"), d.b1, 100, C.sym, f(d.b1, 0) + " %", NORM.b1, bp);
    bar(8, 98, 138, L("β₂ (бронх, съд)", "β₂ (bronchus, vessel)"), d.b2, 100, C.sym, f(d.b2, 0) + " %", NORM.b2, bp);
    bar(8, 148, 138, L("α₁ (съд, зеница)", "α₁ (vessel, pupil)"), d.a1, 100, C.sym, f(d.a1, 0) + " %", NORM.a1, bz);
    bar(8, 198, 138, L("M₂/M₃ (ACh)", "M₂/M₃ (ACh)"), d.M, 100, C.par, f(d.M, 0) + " %", NORM.M, bm);
    bar(8, 248, 138, TX.cAMP, d.cAMP, 1.3, C.red, "×" + f(d.cAMP, 2), 0.44, 0);
    txt(T_(L("бяла черта = норма", "white tick = normal")), 8, 292, 10.5, "rgba(255,255,255,.55)");
    txt(T_(L("червено зачертаване = блокиран", "red slash = blocked")), 8, 306, 10.5, C.red);
    // --- медиатори и блокери (вдясно) ---
    const RX = 494, RW = 138;
    txt(T_(TX.med), RX, 20, 12, "rgba(255,255,255,.95)", 700);
    bar(RX, 48, RW, L("NE (симпатикус)", "NE (sympathetic)"), s.NE, 100, C.sym, f(s.NE, 0), NORM.NE, 0);
    bar(RX, 98, RW, L("ACh (вагус)", "ACh (vagus)"), s.ACh, 150, C.par, f(s.ACh, 0), NORM.ACh, 0);
    bar(RX, 148, RW, L("Адреналин (кръв)", "Adrenaline (blood)"), s.Epi, 120, C.red, f(s.Epi, 0), NORM.Epi, 0);
    txt(T_(TX.blk), RX, 208, 12, "rgba(255,255,255,.95)", 700);
    const B = [[TX.atr, TX.tM, P.atr], [TX.prop, TX.tB, P.prop], [TX.praz, TX.tA, P.praz || 0], [TX.hex, TX.tN, P.hex || 0], [TX.neo, TX.tAChE, P.neo || 0]];
    B.forEach((b, i) => { const y = 232 + i * 30, on = b[2] > 0; g.fillStyle = on ? C.red : "rgba(255,255,255,.18)"; g.beginPath(); g.arc(RX + 6, y - 4, 5, 0, 7); g.fill();
      txt(T_(b[0]), RX + 18, y, 11.5, on ? "#fff" : "rgba(255,255,255,.6)", on ? 700 : 400); txt(T_(b[1]) + (on ? " " + f(b[2], 0) + " %" : ""), RX + 18, y + 13, 10.5, on ? C.red : "rgba(255,255,255,.45)"); });
    // --- заглавия на колоните ---
    txt(T_(TX.sym), 170, 20, 12, C.sym, 700); txt(T_(TX.segS), 170, 34, 10.5, "rgba(255,255,255,.65)");
    txt(T_(TX.par), 470, 20, 12, C.par, 700, "right"); txt(T_(TX.segP), 470, 34, 10.5, "rgba(255,255,255,.65)", 400, "right");
    // --- стволове ---
    const XS = 178, XP = 444, Y0 = 46, Y1 = 436, wS = 0.8 + 8 * fS, wP = 0.8 + 8 * fV;
    g.fillStyle = C.brain; g.globalAlpha = .5; g.fillRect(XS - 2, Y0 - 6, 5, Y1 - Y0 + 12); g.fillRect(XP - 2, Y0 - 6, 5, Y1 - Y0 + 12); g.globalAlpha = 1;
    // --- органи ---
    const rows = 7, y0 = 64, pitch = 54, cx = 312;
    const items = [
      { n: TX.pup, v: f(s.pup, 1) + " mm", nm: "3–5 mm", par: 1, sym: 1 },
      { n: TX.sal, v: f(d.sal, 0) + " % · " + T_(TX.sweat) + " " + f(d.sw, 0) + " %", nm: "100 % · 19 %", par: 1, sym: 1 },
      { n: TX.heart, v: f(s.HR, 0) + " /min", nm: "≈70", par: 1, sym: 1 },
      { n: TX.br, v: f(s.br, 0) + " % " + T_(TX.diam), nm: "≈84 %", par: 1, sym: 1 },
      { n: TX.gi, v: f(s.gi, 0) + " % " + T_(TX.sped), nm: "≈91 %", par: 1, sym: 1 },
      { n: TX.bl, v: f(s.det * 100, 0) + " % " + T_(TX.det), nm: "≈55 %", par: 1, sym: 1, sac: 1 },
      { n: TX.adr, v: f(s.Epi, 0) + " nM", nm: "≈7 nM", par: 0, sym: 1 }];
    items.forEach((it, i) => {
      const y = y0 + i * pitch, ly = y + 10;
      // линии: ∝ тонус; точки по пътя
      const line = (x1, x2, w, col) => { g.strokeStyle = col; g.globalAlpha = .9; g.lineWidth = w; g.beginPath(); g.moveTo(x1, ly); g.lineTo(x2, ly); g.stroke(); g.globalAlpha = 1;
        const nd = w > 1.5 ? 3 : 0; g.fillStyle = "#fff"; for (let k = 0; k < nd; k++) { const u = ((t * (0.25 + w * 0.12) + k / nd) % 1), xx = x1 + (x2 - x1) * u; g.beginPath(); g.arc(xx, ly, 1.8, 0, 7); g.fill(); } };
      line(XS + 3, cx - 22, wS, C.sym);
      g.fillStyle = C.sym; g.beginPath(); g.arc(XS + 22, ly, 3.5, 0, 7); g.fill();
      if (it.par) { line(XP - 3, cx + 22, wP, C.par); g.fillStyle = C.par; g.beginPath(); g.arc(XP - 22, ly, 3.5, 0, 7); g.fill(); }
      else { g.strokeStyle = "rgba(255,255,255,.2)"; g.setLineDash([3, 4]); g.lineWidth = 1; g.beginPath(); g.moveTo(XP - 3, ly); g.lineTo(cx + 22, ly); g.stroke(); g.setLineDash([]); }
      if (P.hex > 0) { [XS + 22, XP - 22].forEach((xx, j) => { if (j && !it.par) return; g.strokeStyle = C.red; g.lineWidth = 2; g.beginPath(); g.moveTo(xx - 5, ly - 5); g.lineTo(xx + 5, ly + 5); g.moveTo(xx + 5, ly - 5); g.lineTo(xx - 5, ly + 5); g.stroke(); }); }
      txt(T_(it.n) + " · " + it.v, cx, y - 8, 11.5, "#fff", 700, "center");
      txt(T_(TX.norm) + " " + it.nm, cx, y + 36, 10.5, "rgba(255,255,255,.55)", 400, "center");
      if (it.sac) txt("S2–S4", XP - 40, ly - 8, 10.5, C.par, 400, "right");
      // иконка
      g.save(); g.translate(cx, ly); g.lineWidth = 1.5;
      if (i === 0) { g.fillStyle = "#3a3f47"; g.strokeStyle = C.brain; g.beginPath(); g.arc(0, 0, 13, 0, 7); g.fill(); g.stroke(); g.fillStyle = "#050607"; g.beginPath(); g.arc(0, 0, cl(s.pup / 9 * 13, 2, 12.5), 0, 7); g.fill(); }
      else if (i === 1) { g.strokeStyle = C.tis; g.beginPath(); g.arc(0, -2, 10, 0, 7); g.stroke(); const nd = Math.round(cl(d.sal / 45, 0, 4)); g.fillStyle = C.lblue; for (let k = 0; k < nd; k++) { g.beginPath(); g.arc(-9 + k * 6, 10 + ((t * 8 + k * 5) % 6), 2, 0, 7); g.fill(); } }
      else if (i === 2) { const ph = (t * s.HR / 60) % 1, b = Math.pow(Math.max(0, Math.sin(ph * 6.283)), 6), k = 1 + 0.18 * b; g.scale(k, k); g.fillStyle = C.red; g.beginPath(); g.moveTo(0, 12); g.bezierCurveTo(-20, -2, -11, -18, 0, -7); g.bezierCurveTo(11, -18, 20, -2, 0, 12); g.fill(); }
      else if (i === 3) { g.strokeStyle = C.tis; g.lineWidth = 4; g.beginPath(); g.arc(0, 0, 13, 0, 7); g.stroke(); g.fillStyle = "#050607"; g.beginPath(); g.arc(0, 0, cl(s.br / 150 * 11, 2.5, 11), 0, 7); g.fill(); g.strokeStyle = "rgba(255,255,255,.5)"; g.lineWidth = 1; g.stroke(); }
      else if (i === 4) { g.strokeStyle = C.tis; g.lineWidth = 3; g.beginPath(); const am = cl(s.gi / 220, 0.05, 1) * 8; for (let x = -22; x <= 22; x += 2) { const yy = Math.sin(x / 5 - t * (1 + s.gi / 40)) * am; x === -22 ? g.moveTo(x, yy) : g.lineTo(x, yy); } g.stroke(); }
      else if (i === 5) { g.strokeStyle = C.brain; g.fillStyle = C.vio; g.beginPath(); g.ellipse(0, 1, 15 - 5 * s.det, 12 + 2 * s.det, 0, 0, 7); g.globalAlpha = .25 + .6 * s.det; g.fill(); g.globalAlpha = 1; g.stroke(); }
      else { g.fillStyle = C.red; g.globalAlpha = cl(s.Epi / 90, 0.15, 1); g.beginPath(); g.arc(0, 0, 14, 0, 7); g.fill(); g.globalAlpha = 1; g.strokeStyle = C.red; g.beginPath(); g.moveTo(-12, 6); g.lineTo(0, -10); g.lineTo(12, 6); g.closePath(); g.stroke(); }
      g.restore();
    });
  }
  function stats() {
    const P = S.p, s = S.s, d = M.derived(s, P);
    return [[L("Сърдечна честота", "Heart rate"), f(s.HR, 0) + " /min"], [L("Средно налягане", "Mean pressure"), f(d.MAP, 0) + " mmHg"], [L("Сърдечен дебит", "Cardiac output"), f(d.CO, 1) + " L/min"],
      [L("Зеница", "Pupil"), f(s.pup, 1) + " mm"], [L("Бронхи (диаметър)", "Bronchi (diameter)"), f(s.br, 0) + " %"], [L("Перисталтика", "Peristalsis"), f(s.gi, 0) + " %"],
      [L("Слюнка", "Saliva"), f(d.sal, 0) + " %"], [L("Потене", "Sweating"), f(d.sw, 0) + " %"], [L("Глюкоза", "Glucose"), f(d.glu, 1) + " mmol/L"], [L("Адреналин", "Adrenaline"), f(s.Epi, 0) + " nM"]].map(x => [T_(x[0]), x[1]]);
  }
  function note() {
    const P = S.p, s = S.s, d = M.derived(s, P);
    if ((P.hex || 0) > 60) return T_(L("Хексаметоний блокира N_N в ганглиите: замлъкват и двата пътя и медулата. Органите остават без вегетативен тонус.", "Hexamethonium blocks N_N in the ganglia: both pathways and the medulla go silent. Organs lose autonomic tone."));
    if ((P.neo || 0) > 60) return T_(L("AChE е блокирана: ACh се трупа. Слюнка, потене, миоза, бронхоспазъм, диария, брадикардия. Антидот — атропин.", "AChE is blocked: ACh accumulates. Salivation, sweating, miosis, bronchospasm, diarrhoea, bradycardia. Antidote — atropine."));
    if (P.atr > 60) return T_(L("Атропинът блокира M-рецепторите: пулсът расте, зениците се разширяват, слюнката и перисталтиката падат; потната кожа е суха.", "Atropine blocks M receptors: HR rises, pupils dilate, saliva and peristalsis fall; the skin is dry."));
    if (P.prop > 60 && s.br < 90) return T_(L("β-блок: β₂-дилатацията отпада, M₃ дърпа бронха към стесняване — опасно при астма. Пулсът пада.", "β block: β₂ dilation is lost, M₃ narrows the bronchus — dangerous in asthma. HR falls."));
    if (fS_(P) > 0.6) return T_(L("Симпатикусът доминира: β₁ ускорява сърцето, α₁ разширява зениците и свива съдовете, β₂ разширява бронхите, храносмилането спира, адреналинът расте.", "Sympathetic dominates: β₁ speeds the heart, α₁ dilates pupils and constricts vessels, β₂ dilates bronchi, digestion stops, adrenaline rises."));
    if (P.epiInf > 50) return T_(L("Адреналинът венозно действа предимно върху β: пулс ↑, бронходилатация, глюкоза ↑.", "IV adrenaline acts mainly on β: HR ↑, bronchodilation, glucose ↑."));
    if (P.vag > 60) return T_(L("Вагусът доминира: M₂ забавя сърцето, M₃ свива зеницата и бронхите, усилва слюнката и перисталтиката.", "Vagus dominates: M₂ slows the heart, M₃ constricts pupil and bronchi and boosts saliva and peristalsis."));
    return T_(L("Покой: вагусът държи сърцето под собствените му ≈100/min; повечето органи получават и двата дяла.", "Rest: the vagus holds the heart below its intrinsic ≈100/min; most organs receive both divisions."));
  }
  const fS_ = p => p.sym / 100 * (1 - 0.95 * (p.hex || 0) / 100);
  const win = h => { const T = Math.max(60, Math.ceil((h.length ? h[h.length - 1][0] : 0) / 30) * 30); return [Math.max(0, T - 120), T]; };
  const plots = [
    { f: (p, R, h) => { const w = win(h), x = h.map(a => a[0]); return { xmin: w[0], xmax: w[1], ymin: 40, ymax: 200, xlabel: T_(TX.time), ylabel: T_(TX.hrmap),
        series: [{ x, y: h.map(a => a[1]), color: C.red, width: 2.4 }, { x, y: h.map(a => a[2]), color: C.blue, width: 2, dash: [5, 3] }], hlines: [{ y: 70, color: C.grey, label: "70" }] }; } },
    { f: (p, R, h) => { const w = win(h), x = h.map(a => a[0]); return { xmin: w[0], xmax: w[1], ymin: 0, ymax: Math.max(120, Math.ceil(Math.max(...h.map(a => a[4]), 100) / 40) * 40), xlabel: T_(TX.time), ylabel: T_(TX.nm),
        series: [{ x, y: h.map(a => a[3]), color: C.sym, width: 2.4 }, { x, y: h.map(a => a[4]), color: C.par, width: 2.4 }, { x, y: h.map(a => a[5]), color: C.red, width: 2, dash: [5, 3] }] }; } }
  ];
  /*GEN:BEGIN*/
const tests=[
 {q:L("Какъв медиатор отделят всички преганглионарни неврони?","What transmitter do all preganglionic neurons release?"),
  opts:[L("Адреналин","Adrenaline"),L("Норадреналин","Noradrenaline"),L("Допамин","Dopamine"),L("Ацетилхолин","Acetylcholine")],a:3,lvl:"R",stg:3,
  why:[L("Адреналинът е хормон от медулата, а не синаптичен медиатор в ганглия.","Adrenaline is a hormone from the medulla, not a synaptic transmitter in the ganglion."),
   L("Норадреналинът е медиаторът на повечето постганглионарни симпатикови неврони, не на преганглионарните.","Noradrenaline is the transmitter of most postganglionic sympathetic neurons, not the preganglionic ones."),
   L("Допаминът е медиатор в ЦНС, не в автономните ганглии.","Dopamine is a CNS transmitter, not used in autonomic ganglia."),
   L("Вярно: всички преганглионарни влакна са холинергични и действат на никотинови рецептори.","Correct: all preganglionic fibres are cholinergic and act on nicotinic receptors.")],
  expl:L("Всички преганглионарни неврони са холинергични.","All preganglionic neurons are cholinergic.")},
 {q:L("Откъде излиза парасимпатикусът?","Where does the parasympathetic division leave the CNS?"),
  opts:["T1–L2",L("Мозъчен ствол (III, VII, IX, X) и S2–S4","Brainstem (III, VII, IX, X) and S2–S4"),"C1–C8","L3–S1"],a:1,lvl:"R",stg:2,
  why:[L("T1–L2 е изходът на симпатикуса (тораколумбален), не на парасимпатикуса.","T1–L2 is the sympathetic (thoracolumbar) outflow, not the parasympathetic."),
   L("Вярно: парасимпатикусът е краниосакрален — нерви III, VII, IX, X и сакрални S2–S4.","Correct: the parasympathetic is craniosacral — nerves III, VII, IX, X and sacral S2–S4."),
   L("C1–C8 са шийните сегменти; нямат парасимпатиково ядро в страничния рог.","C1–C8 are cervical segments; they have no lateral-horn parasympathetic nucleus."),
   L("L3–S1 не е източник; сакралният дял е S2–S4.","L3–S1 is not a source; the sacral outflow is S2–S4.")],
  expl:L("Краниосакрален дял; ≈75% е вагусът.","Craniosacral; ≈75% is the vagus.")},
 {q:L("Собствената честота на синусовия възел без инервация е:","The intrinsic rate of the sinus node without innervation is:"),
  opts:["≈150/min","≈40/min","≈70/min","≈100/min"],a:3,lvl:"U",stg:1,
  why:[L("≈150/min се достига само при силна симпатикова стимулация.","≈150/min is reached only with strong sympathetic stimulation."),
   L("≈40/min е по-скоро честотата на камерен заместващ пейсмейкър.","≈40/min is closer to a ventricular escape pacemaker."),
   L("≈70/min е честотата в покой — резултат от вагусовото забавяне, не собствената.","≈70/min is the resting rate — a result of vagal slowing, not the intrinsic rate."),
   L("Вярно: денервираният SA възел бие ≈100/min; вагусът го сваля до ≈70.","Correct: the denervated SA node fires ≈100/min; the vagus lowers it to ≈70.")],
  expl:L("Денервирано сърце бие ≈100/min.","A denervated heart beats ≈100/min.")},
 {q:L("Кой рецептор разширява бронхите?","Which receptor widens the bronchi?"),
  opts:["β₂","M₃","α₁","β₁"],a:0,lvl:"U",stg:5,
  why:[L("Вярно: β₂ (Gs→cAMP) отпуска бронхиалния мускул → β₂-агонистите лекуват астма.","Correct: β₂ (Gs→cAMP) relaxes bronchial muscle → β₂-agonists treat asthma."),
   L("M₃ прави обратното — свива бронхите (вагусов ефект).","M₃ does the opposite — it constricts the bronchi (a vagal effect)."),
   L("α₁ свива съдовете и разширява зеницата, но не действа на бронхиалния мускул.","α₁ constricts vessels and dilates the pupil but not bronchial muscle."),
   L("β₁ е главно сърдечен рецептор; върху бронхите почти няма ефект.","β₁ is mainly cardiac; it has almost no bronchial effect.")],
  expl:L("β₂-агонистите лекуват астма.","β₂-agonists treat asthma.")},
 {q:L("Чрез кой рецептор вагусът забавя сърцето?","Through which receptor does the vagus slow the heart?"),
  opts:["M₂ (Gi)","β₁","N_N","M₃ (Gq)"],a:0,lvl:"U",stg:5,
  why:[L("Вярно: M₂→Gi сваля cAMP и отваря GIRK K⁺ канали → клетката се хиперполяризира и забавя.","Correct: M₂→Gi lowers cAMP and opens GIRK K⁺ channels → the cell hyperpolarises and slows."),
   L("β₁ е симпатиков рецептор, който ускорява сърцето.","β₁ is a sympathetic receptor that speeds the heart."),
   L("N_N е ганглиен никотинов рецептор, не е върху SA възела.","N_N is a ganglionic nicotinic receptor, not on the SA node."),
   L("M₃ е Gq и действа на жлези и гладки мускули, не забавя SA възела.","M₃ is Gq and acts on glands and smooth muscle; it does not slow the SA node.")],
  expl:L("M₂→Gi: cAMP↓ и GIRK K⁺↑ → брадикардия.","M₂→Gi: cAMP↓ and GIRK K⁺↑ → bradycardia.")},
 {q:L("Как главно се прекратява действието на норадреналина в синапса?","How is noradrenaline mainly terminated in the synapse?"),
  opts:[L("Филтрация в бъбрека","Renal filtration"),L("Свързване с албумин","Binding to albumin"),L("Обратно захващане в окончанието (NET)","Reuptake into the terminal (NET)"),L("Разграждане от ацетилхолинестераза","Breakdown by acetylcholinesterase")],a:2,lvl:"U",stg:4,
  why:[L("Бъбречната филтрация маха катехоламини от плазмата, но не прекратява синаптичния сигнал.","Renal filtration removes plasma catecholamines but does not terminate the synaptic signal."),
   L("Свързването с албумин засяга хормони в кръвта, не е синаптичен клирънс.","Albumin binding concerns blood-borne hormones, not synaptic clearance."),
   L("Вярно: 50–80% от NE се връщат през преносителя NET; остатъкът се разгражда от MAO/COMT.","Correct: 50–80% of NE returns via the NET transporter; the rest is degraded by MAO/COMT."),
   L("Ацетилхолинестеразата цепи ацетилхолина, не норадреналина.","Acetylcholinesterase cleaves acetylcholine, not noradrenaline.")],
  expl:L("Обратното захващане (NET) е главното.","Reuptake (NET) is the main route.")},
 {q:L("Земеделец с миоза, обилна слюнка и сълзи, свиркащо дишане, диария и пот. Причина и лечение?","A farmer with miosis, heavy salivation and tearing, wheeze, diarrhoea and sweating. Cause and treatment?"),
  opts:[L("Атропиново отравяне; физостигмин","Atropine poisoning; physostigmine"),L("Дефицит на ацетилхолин; неостигмин","Acetylcholine deficiency; neostigmine"),L("Отравяне с органофосфати (AChE инхибиция); атропин","Organophosphate poisoning (AChE inhibition); atropine"),L("Симпатиков разряд; β-блокер","Sympathetic discharge; β-blocker")],a:2,lvl:"A",stg:5,
  why:[L("Атропиновото отравяне дава суха кожа, мидриаза и тахикардия — точно обратното.","Atropine poisoning gives dry skin, mydriasis and tachycardia — the reverse."),
   L("Картината е от излишък, не дефицит на ACh; неостигминът би влошил състоянието.","The picture is from excess, not deficiency, of ACh; neostigmine would worsen it."),
   L("Вярно: SLUDGE е мускаринова свръхстимулация от инхибирана AChE; лекува се с атропин (± оксими).","Correct: SLUDGE is muscarinic overstimulation from inhibited AChE; treated with atropine (± oximes)."),
   L("Симпатиков разряд би дал мидриаза и суха кожа — обратното на описаното.","A sympathetic discharge would give mydriasis and dry skin — the opposite.")],
  expl:L("SLUDGE + миоза, бронхоспазъм, брадикардия.","SLUDGE + miosis, bronchospasm, bradycardia.")},
 {q:L("Защо неселективен β-блокер е опасен при астматик?","Why is a non-selective β-blocker dangerous in an asthmatic?"),
  opts:[L("Повишава адреналина","It raises adrenaline"),L("Разширява бронхите твърде много","It widens the bronchi too much"),L("Блокира β₁ и спира сърцето","It blocks β₁ and stops the heart"),L("Блокира β₂ → отпада бронходилатацията, M₃-констрикцията остава неуравновесена","It blocks β₂ → bronchodilation is lost and M₃ constriction is unopposed")],a:3,lvl:"A",stg:7,
  why:[L("β-блокерът не повишава адреналина; дори да има адреналин, β₂ е блокиран.","A β-blocker does not raise adrenaline; even if present, β₂ is blocked."),
   L("β-блокерът не разширява, а предразполага към стеснение на бронхите.","A β-blocker does not widen bronchi; it predisposes to their narrowing."),
   L("Брадикардията от β₁-блока е проблем, но не причината за бронхоспазъма.","The bradycardia from β₁ block is a concern but not the cause of bronchospasm."),
   L("Вярно: без β₂-дилатация бронхите остават под неуравновесен M₃ (вагусов) тонус → бронхоспазъм.","Correct: without β₂ dilation the bronchi are left under unopposed M₃ (vagal) tone → bronchospasm.")],
  expl:L("При астма — кардиоселективни β₁-блокери.","In asthma use cardioselective β₁-blockers.")},
 {q:L("Какъв е ефектът на атропина върху окото?","What is atropine's effect on the eye?"),
  opts:[L("Миоза","Miosis"),L("Мидриаза и парализа на акомодацията","Mydriasis and paralysis of accommodation"),L("Няма ефект","No effect"),L("Сълзене","Tearing")],a:1,lvl:"A",stg:5,
  why:[L("Миоза е парасимпатиков ефект; атропинът го премахва, не го предизвиква.","Miosis is a parasympathetic effect; atropine removes it, not causes it."),
   L("Вярно: атропинът блокира M₃ в сфинктера на зеницата и цилиарния мускул → широка зеница и загуба на акомодация.","Correct: atropine blocks M₃ in the pupillary sphincter and ciliary muscle → wide pupil and loss of accommodation."),
   L("Ефект има — мидриаза и циклоплегия, затова атропинът се ползва в офталмологията.","There is an effect — mydriasis and cycloplegia, used in ophthalmology."),
   L("Сълзенето е парасимпатиков секреторен ефект; атропинът го намалява.","Tearing is a parasympathetic secretory effect; atropine reduces it.")],
  expl:L("Блок на M₃ → мидриаза + циклоплегия.","M₃ block → mydriasis + cycloplegia.")},
 {q:L("Пациент с едностранна миоза, лек птоз и липса на изпотяване по половин лице. Какво е нарушено?","A patient with unilateral miosis, mild ptosis and no sweating over half the face. What is impaired?"),
  opts:[L("Зрителният нерв","The optic nerve"),L("Симпатиковата инервация към главата (синдром на Хорнер)","The sympathetic supply to the head (Horner syndrome)"),L("Вагусът от същата страна","The vagus on the same side"),L("Лицевият нерв","The facial nerve")],a:1,lvl:"A",stg:2,
  why:[L("Зрителният нерв носи зрение, не вегетативни влакна за зеница и потене.","The optic nerve carries vision, not autonomic fibres for pupil and sweating."),
   L("Вярно: синдромът на Хорнер е прекъсната симпатикова инервация → миоза, птоза и анхидроза от същата страна.","Correct: Horner syndrome is an interrupted sympathetic supply → ipsilateral miosis, ptosis and anhidrosis."),
   L("Вагусова лезия не дава миоза и птоз — вагусът не инервира зеницата и клепача.","A vagal lesion gives no miosis or ptosis — the vagus does not innervate pupil or lid."),
   L("Лицевият нерв движи мимиката и носи парасимпатикова секреция, не симпатикуса към окото.","The facial nerve moves the mimic muscles and carries parasympathetic secretion, not the sympathetic to the eye.")],
  expl:L("Хорнер: миоза + птоза + анхидроза.","Horner: miosis + ptosis + anhidrosis.")},
 {q:L("Пристъпна хипертония, сърцебиене, изпотяване и главоболие; катехоламините ↑↑. Диагноза?","Paroxysmal hypertension, palpitations, sweating and headache; catecholamines ↑↑. Diagnosis?"),
  opts:[L("Отравяне с атропин","Atropine poisoning"),L("Хипотиреоидизъм","Hypothyroidism"),L("Феохромоцитом (тумор на медулата)","Pheochromocytoma (medullary tumour)"),L("Вагусова хиперактивност","Vagal hyperactivity")],a:2,lvl:"A",stg:6,
  why:[L("Атропинът блокира M и не повишава катехоламините.","Atropine blocks M and does not raise catecholamines."),
   L("Хипотиреоидизмът дава забавяне и умора, не катехоламинови пристъпи.","Hypothyroidism causes slowing and fatigue, not catecholamine surges."),
   L("Вярно: феохромоцитомът на хромафинните клетки излива адреналин/норадреналин → пристъпна хипертония и тахикардия.","Correct: a pheochromocytoma of chromaffin cells pours out adrenaline/noradrenaline → paroxysmal hypertension and tachycardia."),
   L("Вагусовата активност забавя сърцето, не дава хипертония с тахикардия.","Vagal activity slows the heart; it does not cause hypertension with tachycardia.")],
  expl:L("Тумор на медулата; адреналинът ↑ пулс, налягане, глюкоза.","Medullary tumour; adrenaline raises pulse, pressure, glucose.")},
 {q:L("Хексаметоний блокира никотиновите N_N в ганглиите. Какъв ще е пулсът?","Hexamethonium blocks nicotinic N_N in the ganglia. What happens to heart rate?"),
  opts:[L("Силна брадикардия","Marked bradycardia"),L("Близо до собствената честота (≈100/min), защото отпадат и вагусът, и симпатикусът","Close to the intrinsic rate (≈100/min), because both vagus and sympathetic are lost"),L("Спиране на сърцето","Cardiac arrest"),L("Без промяна","No change")],a:1,lvl:"A",stg:3,
  why:[L("Брадикардия би имало само ако вагусът действа — но ганглийният блок маха и него.","Bradycardia would occur only if the vagus acted — but ganglionic block removes it too."),
   L("Вярно: блокът прекъсва и двата дяла → SA възелът бие със собствената си честота ≈100/min.","Correct: the block interrupts both divisions → the SA node beats at its intrinsic ≈100/min."),
   L("Сърцето не спира — SA възелът е автоматичен и не зависи от нервите.","The heart does not stop — the SA node is automatic and independent of nerves."),
   L("Има промяна — в покой вагусовият тонус отпада и пулсът се качва.","There is a change — at rest vagal tone is removed and the rate rises.")],
  expl:L("Ганглийният блок маха целия тонус → собствена честота.","Ganglionic block removes all tone → intrinsic rate.")},
];
const EXP=[
 {q:L("Денервирано (трансплантирано) сърце: честота в покой?","Denervated (transplanted) heart: resting rate?"),
  opts:["≈70/min","≈100/min","≈40/min"],a:1,set:{"pre": "rest", "sl": {"sym": 0, "vag": 0}},
  expl:L("Без вагус и симпатикус SA възелът бие ≈100/min.","Without autonomic input the SA node beats ≈100/min.")},
 {q:L("Атропин: зеница и пулс?","Atropine: pupil and pulse?"),
  opts:[L("Миоза и брадикардия","Miosis and bradycardia"),L("Мидриаза и тахикардия","Mydriasis and tachycardia"),L("Нищо","Nothing")],a:1,set:{"pre": "atr", "sl": {}},
  expl:L("Блок на M → пулс ≈118, зеница ≈6,8 mm, сухота.","M block → HR ≈118, pupil ≈6.8 mm, dryness.")},
 {q:L("Внезапен стрес: как се променя тялото?","Sudden stress: how does the body change?"),
  opts:[L("Пулс и зеница ↑, бронхи ↑, перисталтика ↓","HR and pupil ↑, bronchi ↑, peristalsis ↓"),L("Всичко се забавя","Everything slows"),L("Само слюнката намалява","Only saliva falls")],a:0,set:{"pre": "rest", "sl": {}, "ev": "stress"},
  expl:L("Симпатиков разряд + адреналин: пулс ≈137, зеница ≈7,5 mm, бронходилатация.","Sympathetic discharge + adrenaline: HR ≈137, pupil ≈7.5 mm, bronchodilation.")},
 {q:L("β-блокер при силен симпатикус и астма: бронхите?","β-blocker during strong sympathetic drive and asthma: the bronchi?"),
  opts:[L("Разширяват се","They widen"),L("Свиват се (бронхоспазъм)","They narrow (bronchospasm)"),L("Без промяна","No change")],a:1,set:{"pre": "fight", "sl": {"prop": 100}},
  expl:L("Пропранолол маха β₂-дилатацията → бронхоспазъм; M₃ остава неуравновесен.","Propranolol removes β₂ dilation → bronchospasm; M₃ unopposed.")},
 {q:L("Неостигмин (↑ ACh): пулс, зеница, слюнка?","Neostigmine (↑ ACh): pulse, pupil, saliva?"),
  opts:[L("Тахикардия, мидриаза, сухота","Tachycardia, mydriasis, dryness"),L("Брадикардия, миоза, обилна слюнка","Bradycardia, miosis, heavy salivation"),L("Без промяна","No change")],a:1,set:{"pre": "rest", "sl": {"neo": 100}},
  expl:L("AChE спряна → ACh ≈180 nM: пулс пада, зеница ≈3,4 mm, слюнка ≈150%.","AChE blocked → ACh ≈180 nM: HR falls, pupil ≈3.4 mm, saliva ≈150%.")},
];
const gl=[
 {t:L("Симпатикус","Sympathetic division"),re:"симпатик[а-я]*",d:L("Тораколумбален дял (T1–L2). NE върху α/β; „бий се или бягай“; къс преганглионарен, дълъг постганглионарен неврон.","Thoracolumbar (T1–L2). NE onto α/β; fight-or-flight; short preganglionic, long postganglionic neuron.")},
 {t:L("Парасимпатикус","Parasympathetic division"),re:"парасимпатик[а-я]*|вагус[а-я]*",d:L("Краниосакрален дял (III, VII, IX, X и S2–S4). ACh върху M; „почивай и смилай“; ≈75% е вагусът.","Craniosacral (III, VII, IX, X and S2–S4). ACh onto M; rest-and-digest; ≈75% is the vagus.")},
 {t:L("Преганглионарен неврон","Preganglionic neuron"),re:"преганглионар[а-я]*",d:L("Първи неврон ЦНС→ганглий; винаги холинергичен (ACh → N_N).","First neuron CNS→ganglion; always cholinergic (ACh → N_N).")},
 {t:L("Никотинов рецептор (N_N)","Nicotinic receptor (N_N)"),re:"никотинов[а-я]*|N_?N|nAChR",d:L("Йонен канал в ганглиите и медулата; ACh → Na⁺ → деполяризация. Блок: хексаметоний.","Ion channel in ganglia and medulla; ACh → Na⁺ → depolarisation. Block: hexamethonium.")},
 {t:L("Мускаринов рецептор (M)","Muscarinic receptor (M)"),re:"мускаринов[а-я]*|M₂|M₃",d:L("GPCR. M₂ (Gi) забавя сърцето; M₃ (Gq) — жлези и гладки мускули. Блок: атропин.","GPCR. M₂ (Gi) slows heart; M₃ (Gq) — glands and smooth muscle. Block: atropine.")},
 {t:L("Адренергични рецептори (α, β)","Adrenergic receptors (α, β)"),re:"адренергич[а-я]*|α₁|β₁|β₂|алфа|бета",d:L("За NE/адреналин. α₁ свива съдове; β₁ ускорява сърцето; β₂ разширява бронхи.","For NE/adrenaline. α₁ constricts vessels; β₁ speeds heart; β₂ widens bronchi.")},
 {t:L("Ацетилхолинестераза (AChE)","Acetylcholinesterase (AChE)"),re:"ацетилхолинестераз[а-я]*|AChE",d:L("Разгражда ACh в синапса. Инхибитори (неостигмин, органофосфати) ↑ ACh.","Breaks down synaptic ACh. Inhibitors (neostigmine, organophosphates) raise ACh.")},
 {t:L("Обратно захващане (NET)","Reuptake (NET)"),re:"обратно (захващане|поемане)|реуптейк|NET",d:L("Връща 50–80% от NE в окончанието — главното прекратяване на сигнала.","Returns 50–80% of NE to the terminal — the main signal termination.")},
 {t:L("Надбъбречна медула","Adrenal medulla"),re:"надбъбречн[а-я]* (медула|сърцевина)|хромафин[а-я]*",d:L("„Ганглий без аксони“: преганглионарните влакна карат хромафинните клетки да изливат ≈80% адреналин и 20% NE в кръвта.","A ganglion without axons: preganglionic fibres make chromaffin cells pour ≈80% adrenaline and 20% NE into blood.")},
 {t:L("Автономен тонус","Autonomic tone"),re:"тонус[а-я]*",d:L("Постоянната базова активност на всеки дял; затова един дял и усилва, и отслабва органа.","Steady baseline activity of each division; so one division both raises and lowers an organ.")},
 {t:L("Синдром на Хорнер","Horner syndrome"),re:"хорнер[а-я]*",d:L("Прекъснат симпатикус към главата → миоза, птоза и анхидроза от същата страна.","Interrupted sympathetic to the head → ipsilateral miosis, ptosis and anhidrosis.")},
];
/*GEN:END*/

  function view(main) {
    S.p = M.params0(); HID = {}; OV = {}; REF = {}; S.s = M.init(eff(S.p)); S.t = 0;
    // експерименти: скритите параметри (неостигмин и др.) се прилагат през getter на sl след пресета
    const EXPV = EXP.map(e => { const o = e.set || {}, sl = {}, hid = {}; Object.keys(o.sl || {}).forEach(k => { if (XK.indexOf(k) >= 0) hid[k] = o.sl[k]; else sl[k] = o.sl[k]; });
      Object.defineProperty(sl, "__h", { enumerable: true, get() { Object.assign(HID, hid); return undefined; } });
      return Object.assign({}, e, { set: { pre: o.pre, sl, ev: o.ev } }); });
    const cfg = {
      key: ID, h2: L("Симпатикус и парасимпатикус върху органите", "Sympathetic and parasympathetic control of organs"),
      lead: L("Двата дяла работят едновременно и повечето органи получават и двата. Променяй тонуса им, добавяй блокери и адреналин — виж как се променят рецепторите, медиаторите и органите. 1 s = 4 s модел.", "Both divisions work at once and most organs receive both. Change their tone, add blockers and adrenaline — watch receptors, transmitters and organs respond. 1 s = 4 s of model time."),
      ch: 450, cw: 640, speed: 4, dtmax: 0.1, hmax: 700, recdt: 1, sl: SL.map(o => Object.assign({}, o, o.unit ? { unit: T_(o.unit) } : {})), pre: PRE, exp: EXPV, plots,
      ev: Object.fromEntries(Object.entries(EV).map(([k, v]) => [k, { l: v.l, f: v.f }])),
      init: p => { OV = {}; REF = {}; S.p = eff(p); S.s = M.init(S.p); S.t = 0; return S.s; },
      step(s, p, dt) { if (!(dt > 0)) return; S.p = eff(p); S.s = Object.assign(s, M.step(s, S.p, dt)); S.t += dt; },
      rec: (s, p, t) => [t, S.s.HR, M.derived(S.s, S.p).MAP, S.s.NE, S.s.ACh, S.s.Epi],
      calc: () => null, stats: () => stats(), note: () => note(), draw,
      legend: `<span><i style="background:${C.sym}"></i>${T_(L("симпатикус, NE, α/β", "sympathetic, NE, α/β"))}</span><span><i style="background:${C.par}"></i>${T_(L("парасимпатикус, ACh, M", "parasympathetic, ACh, M"))}</span><span><i style="background:${C.red}"></i>${T_(L("адреналин, блок", "adrenaline, block"))}</span><span><i style="background:${C.tis}"></i>${T_(L("бронх, черва", "bronchus, gut"))}</span><span><i style="background:${C.vio}"></i>${T_(L("детрузор", "detrusor"))}</span>`
    };
    if (typeof STAGES !== "undefined") delete STAGES[ID];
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
  zRegister(ID, { name: L("Вегетативна нервна система", "Autonomic nervous system"), view, tests, exp: EXP, gl, en: EN });
})();
