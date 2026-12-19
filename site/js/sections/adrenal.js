/* ===== adrenal: Надбъбречна кора: кортизол и алдостерон — модел, изглед, тест (надградена тема) =====
   Спецификация: design/topics/adrenal/spec.json. Източници: Guyton & Hall гл. 78, 76, 30; Nieman 2008; Speiser 2018.
   Модел: време в ЧАСОВЕ (старт 23:00); init уравновесява 28 денонощия; 1 s = 1 h. */
(function () {
  "use strict";
  const ID = "adrenal";
  // ---------- МОДЕЛ (чист JS; тест: node design/tools/spec-test.mjs adrenal) ----------
const M=(function(){
const cl=(x,a,b)=>Math.max(a,Math.min(b,x));
const M={
params0:()=>({str:0,dex:0,kin:100,res:100,e21:100,pit:0,aden:0,conn:0,h0:23,eq:1,syn0:0,
 b:0.05,ph:6.5,sr:2,sd:7,Kh:12,cr:2.5,kS:5,Khs:40,aA:92,Kp:12,pa:60,Kpa:120,Amax:1500,
 EC:90,nE:1.5,Pmax:40,kF:0.6,dexK:30,tC:0.1,tA:0.25,tDx:1,tAx:0.5,synA:5000,
 E0:0.128,tM:96,Mlo:0.25,Mhi:2,Paut:15,Ald0:6,Ks:3,kK:0.6,conA:30,tAld:0.4,
 K0:4.2,kin0:100,nK:4,aK:0.5,VK:48,vA:0.05,tV:24,tAng:0.5,kL:0.05,kA:0.05,tO:6,tAn:12,Vd:135,KGR:10}),
base(p){return {clk:p.h0,CRH:0.05,ACTH:10,Ax:0,Dx:0,Cort:4,Ald:p.Ald0,K:p.K0,AngII:1,Vol:1,OHP:1,And:1,Mass:1}},
init(p){let s=M.base(p);
 if(p.eq){const q=Object.assign({},p,{str:0,dex:0});for(let i=0;i<28*24*50;i++)s=M.step(s,q,0.02);s.clk=p.h0}
 s.Ax=(p.syn0||0)*p.synA;return s},
circ(h,p){const dh=((h-p.ph+32)%24)-8,w=dh<0?p.sr:p.sd;return p.b+(1-p.b)*Math.exp(-(dh/w)*(dh/w))},
core(s,p){
 const hod=((s.clk%24)+24)%24,circ=M.circ(hod,p),str=p.str/100,res=cl(p.res/100,0,1),e21=cl(p.e21/100,0,1);
 const dexEq=p.dexK*Math.max(0,s.Dx),FB=Math.max(0,s.Cort)+dexEq;           // дексаметазон ≈30× глюкокортикоидна активност (G&H табл. 78-1)
 // хипоталамус (PVN): денонощен ритъм + стрес; кортизолът (и дексаметазонът) потискат CRH, стресът надвива обратната връзка
 const CRHt=p.cr*(circ/(1+(FB/p.Kh)**2)+p.kS*str/(1+(FB/p.Khs)**2));
 // кортикотрофи: CRH → POMC/ACTH, потиснати от GR; аденом (болест на Кушинг): автономен ACTH с висок праг на потискане, без ритъм
 const ACTHt=Math.min(p.Amax,p.aA*s.CRH/(1+(FB/p.Kp)**2)+p.pit*p.pa*(0.85+0.15*circ)/(1+FB/p.Kpa));
 const Aeff=Math.max(0,s.ACTH)+Math.max(0,s.Ax),x=Math.pow(Aeff/p.EC,p.nE),eA=x/(1+x);   // MC2R → cAMP → StAR (насищане)
 const st=eA*s.Mass,stero=st*res/p.E0;                                       // стероидогенен поток през StAR/CYP11A1, × норма
 const PF=p.Pmax*st*res*e21+p.aden*p.Paut;                                   // секреция на кортизол, µg/dL·h⁻¹ (CYP21 линейно)
 const Mt=cl(p.Mlo+(1-p.Mlo)*eA/p.E0,p.Mlo,p.Mhi);                           // трофика на фасцикулата/ретикуларис от ACTH
 const shunt=(1+p.kL)/(e21+p.kL);                                            // натрупване на 17-OHP при блок на CYP21
 const OHPt=stero*shunt,AndT=Math.sqrt(st/p.E0)*res*(1+p.kA*(shunt-1));
 // гломерулоза: Ang II × K⁺ (деполяризация → Ca²⁺ → CYP11B2), насищане; Кон — автономен алдостерон
 const S=Math.max(0,s.AngII)*Math.exp((s.K-p.K0)/p.kK),AldT=p.Ald0*res*e21*(1+p.Ks)*S/(S+p.Ks)+p.conn*p.conA;
 const eAld=Math.pow(Math.max(0.2,s.Ald)/p.Ald0,p.aK);                        // ENaC/ROMK/NKA в главните клетки, × норма
 const UK=p.kin0*Math.pow(Math.max(0.5,s.K)/p.K0,p.nK)*eAld;                  // бъбречна екскреция на K⁺, mmol/ден
 const VolT=cl(1+p.vA*(Math.log2(Math.max(0.2,s.Ald)/p.Ald0)-0.5*Math.log2(Math.max(5,p.kin)/p.kin0)),0.8,1.12); // „бягство“: ECF ≤ +12 %; K⁺ натриуретичен (NCC)
 const gc=0.877+0.2*FB/(FB+5),MAP=93*gc*(1+(s.Vol-1));                      // пермисивен ефект на кортизола върху съдовия тонус
 const AngT=cl(Math.exp(-(s.Vol-1)*15)*Math.pow(93/MAP,2),0.03,8);
 return {hod,circ,dexEq,FB,CRHt,ACTHt,Aeff,eA,stero,PF,Mt,OHPt,AndT,AldT,eAld,UK,VolT,MAP,AngT,
  GR:FB/(FB+p.KGR),CortN:27.59*s.Cort,secF:PF*p.Vd*24/1000,MR:s.Ald/(s.Ald+p.Ald0),ENaC:eAld}},
derived(s,p){const d=M.core(s,p),o={};for(const k of M.OUT)o[k]=d[k];return o},
OUT:["hod","circ","Aeff","eA","stero","FB","GR","CortN","secF","MR","ENaC","UK","MAP"],
step(s,p,dt){const d=M.core(s,p),r=t=>1-Math.exp(-dt/t),kF=p.kF,Fss=d.PF/kF;
 return {clk:s.clk+dt,CRH:s.CRH+(d.CRHt-s.CRH)*r(p.tC),ACTH:s.ACTH+(d.ACTHt-s.ACTH)*r(p.tA),
  Ax:s.Ax*(1-r(p.tAx)),Dx:s.Dx+(p.dex-s.Dx)*r(p.tDx),Cort:Fss+(s.Cort-Fss)*Math.exp(-kF*dt),
  Ald:s.Ald+(d.AldT-s.Ald)*r(p.tAld),K:cl(s.K+(p.kin-d.UK)/(24*p.VK)*dt,1.5,9),
  AngII:s.AngII+(d.AngT-s.AngII)*r(p.tAng),Vol:s.Vol+(d.VolT-s.Vol)*r(p.tV),
  OHP:s.OHP+(d.OHPt-s.OHP)*r(p.tO),And:s.And+(d.AndT-s.And)*r(p.tAn),Mass:s.Mass+(d.Mt-s.Mass)*r(p.tM)}}};
return M})();
  (window.__M = window.__M || {})[ID] = M;
  if (typeof zRegister !== "function") return;                           // в Node спираме тук
  const T_ = x => (window.T ? window.T(x) : x), EN = (window.__EN = window.__EN || {}), L = (bg, en) => { if (en) EN[bg] = en; return bg; };
  const f = (v, d) => (Number.isFinite(v) ? (typeof fmt === "function" ? fmt(v, d) : v.toFixed(d)) : "—").replace("-", "−");
  const C = { crh: "#7048e8", acth: "#4c6ef5", cort: "#d9480f", ald: "#1c7ed6", ang: "#e64980", K: "#7950f2", and: "#9c36b5", dex: "#f06595", gland: "#c0705a", red: "#e03131", grey: "#868e96" };

  // ---------- СЪСТОЯНИЕ ----------
  const S = (window.__S = window.__S || {})[ID] = { p: M.params0(), s: null, t: 0 };
  let EXTRA = {};                         // pit / aden / conn на избрания пресет (не са плъзгачи)
  const mkPre = (n, set, info, extra) => { const o = { n, info }; Object.defineProperty(o, "set", { enumerable: true, get() { EXTRA = extra || {}; return set; } }); return o; };
  const PRE = {
    norm: mkPre(L("Здрав човек", "Healthy person"), {}, L("8:00: кортизол ≈14, ACTH ≈38; 23:00: ≈3 и ≈10. Алдостерон ≈6, K⁺ 4,2.", "08:00: cortisol ≈14, ACTH ≈38; 23:00: ≈3 and ≈10. Aldosterone ≈6, K⁺ 4.2.")),
    stress: mkPre(L("Остър стрес", "Acute stress"), { str: 80 }, L("За 1–2 h ACTH ≈80–200, кортизол ≈30, по всяко време.", "Within 1–2 h ACTH ≈80–200, cortisol ≈30, at any hour.")),
    addison: mkPre(L("Болест на Адисон", "Addison's disease"), { res: 3 }, L("8:00: кортизол ≈1,9, ACTH ≈210, алдостерон ≈0,7, K⁺ ≈5,5, MAP ≈73.", "08:00: cortisol ≈1.9, ACTH ≈210, aldosterone ≈0.7, K⁺ ≈5.5, MAP ≈73.")),
    cushD: mkPre(L("Болест на Кушинг", "Cushing's disease"), {}, L("Кортизол ≈34 (8:00) и ≈28 (23:00), ACTH ≈42–50, кора ×1,8. Опитай 1 и 8 mg дексаметазон.", "Cortisol ≈34 (08:00) and ≈28 (23:00), ACTH ≈42–50, cortex ×1.8. Try 1 and 8 mg dexamethasone."), { pit: 1 }),
    cah: mkPre(L("ВНХ (дефицит на 21-хидроксилаза)", "CAH (21-hydroxylase deficiency)"), { e21: 2 }, L("Кортизол ≈1,3, ACTH ≈220, 17-OHP ×60, андрогени ×3, алдостерон ≈0,5, K⁺ ≈5,8.", "Cortisol ≈1.3, ACTH ≈220, 17-OHP ×60, androgens ×3, aldosterone ≈0.5, K⁺ ≈5.8.")),
    conn: mkPre(L("Синдром на Кон", "Conn's syndrome"), {}, L("Алдостерон ≈30, Ang II ×0,13, K⁺ ≈3,4, MAP ≈100–106.", "Aldosterone ≈30, Ang II ×0.13, K⁺ ≈3.4, MAP ≈100–106."), { conn: 1 })
  };
  const KEYS = ["str", "dex", "kin", "res", "e21"];
  const full = p => { const o = Object.assign(M.params0(), EXTRA); KEYS.forEach(k => { if (p[k] != null) o[k] = p[k]; }); return o; };
  const EV = { syn: { l: L("ACTH тест (синактен 250 µg)", "ACTH test (Synacthen 250 µg)"), f: (s, p) => { s.Ax += full(p || {}).synA; } } };

  // равновесие: кеш по хронични параметри (28 денонощия се смятат веднъж); пръстен на кортизола по час от денонощието (48 × 30 min)
  const CACHE = {}, ring = new Array(48).fill(NaN);
  let REF = null;
  function ringFill(s0, q) { let s = Object.assign({}, s0); const o = Object.assign({}, q, { str: 0, dex: 0 }); for (let i = 0; i < 480; i++) { s = M.step(s, o, 0.05); ring[Math.floor((((s.clk % 24) + 24) % 24) * 2)] = s.Cort; } }
  function initState(q) {
    const key = [q.res, q.e21, q.kin, q.pit, q.aden, q.conn, q.h0].join("|");
    if (!CACHE[key]) CACHE[key] = M.init(Object.assign({}, q, { str: 0, dex: 0, syn0: 0 }));
    const s = Object.assign({}, CACHE[key]); ringFill(s, q); return s;
  }

  // ---------- ИЗГЛЕД ----------
  const SL = [
    { k: "str", label: L("Стрес (физически, психичен)", "Stress (physical, psychological)"), min: 0, max: 100, step: 5, value: 0, unit: "%", hint: L("усилва CRH; надвива ритъма и обратната връзка", "amplifies CRH; overrides the rhythm and feedback") },
    { k: "dex", label: L("Дексаметазон", "Dexamethasone"), min: 0, max: 8, step: 0.5, value: 0, unit: "mg", d: 1, hint: L("1 mg = нискодозов тест; 8 mg = високодозов", "1 mg = low-dose test; 8 mg = high-dose") },
    { k: "kin", label: L("Прием на K⁺", "K⁺ intake"), min: 20, max: 300, step: 10, value: 100, unit: "mmol/ден", hint: L("повече K⁺ вдига алдостерона", "more K⁺ raises aldosterone") },
    { k: "res", label: L("Запазена кора", "Remaining cortex"), min: 0, max: 100, step: 1, value: 100, unit: "%", hint: L("под ≈10 % — болест на Адисон", "below ≈10 % — Addison's disease") },
    { k: "e21", label: L("21-хидроксилаза (CYP21)", "21-hydroxylase (CYP21)"), min: 1, max: 100, step: 1, value: 100, unit: "%", hint: L("ниска — вродена надбъбречна хиперплазия", "low — congenital adrenal hyperplasia") }
  ];
  const TX = {
    hyp: L("Хипоталамус", "Hypothalamus"), pit: L("Хипофиза", "Pituitary"), cx: L("Надбъбречна кора", "Adrenal cortex"), zg: L("Гломерулоза", "Glomerulosa"), zf: L("Фасцикулата", "Fasciculata"), zr: L("Ретикуларис", "Reticularis"),
    ald: L("алдостерон", "aldosterone"), cor: L("кортизол", "cortisol"), anD: L("андрогени", "androgens"), fb: L("обратна връзка", "feedback"), dexl: L("дексаметазон", "dexamethasone"),
    day: L("ден", "day"), norm: L("норма", "normal"), mk: L("маса на кората", "cortex mass"), shunt: L("отклоняване към андрогените", "shunt to androgens"),
    hours: L("време, h", "time, h"), pl1: L("ACTH, pg/mL · кортизол ×4, µg/dL", "ACTH, pg/mL · cortisol ×4, µg/dL"), pl2: L("алдостерон, ng/dL · K⁺ ×4, mmol/L", "aldosterone, ng/dL · K⁺ ×4, mmol/L"),
    eff: L("ефекти", "effects"), tm: L("Час", "Time"), crh: L("CRH, × сутрешна норма", "CRH, × morning norm"), acth: "ACTH, pg/mL", dial: L("пунктир = норма", "dashed = normal")
  };
  const hhmm = h => { const x = ((h % 24) + 24) % 24, hh = Math.floor(x), mm = Math.floor((x - hh) * 60); return String(hh).padStart(2, "0") + ":" + String(mm).padStart(2, "0"); };
  function draw(g, pp, R, t) {
    const P = S.p, s = S.s, d = M.derived(s, P), F = "Commissioner, sans-serif";
    g.fillStyle = "#16181c"; g.fillRect(0, 0, 640, 340);
    g.textBaseline = "alphabetic"; g.textAlign = "left";
    const txt = (str, x, y, sz, col, w, al) => { g.font = (w || 400) + " " + sz + "px " + F; g.fillStyle = col || "rgba(255,255,255,.85)"; g.textAlign = al || "left"; g.fillText(str, x, y); g.textAlign = "left"; };
    const WH = "rgba(255,255,255,.9)", DIM = "rgba(255,255,255,.6)";
    // --- часовник: кортизол по часове ---
    const cx = 80, cy = 104, R0 = 24, R1 = 58, rv = v => R0 + Math.min(1.12, Math.max(0, v) / 30) * (R1 - R0), ang = h => h / 24 * Math.PI * 2 - Math.PI / 2;
    g.strokeStyle = "rgba(255,255,255,.18)"; g.lineWidth = 1; [R0, R1].forEach(r => { g.beginPath(); g.arc(cx, cy, r, 0, 7); g.stroke(); });
    for (let h = 0; h < 24; h += 3) { const a = ang(h), l = h % 6 ? 4 : 8; g.beginPath(); g.moveTo(cx + Math.cos(a) * (R1 + 2), cy + Math.sin(a) * (R1 + 2)); g.lineTo(cx + Math.cos(a) * (R1 + 2 + l), cy + Math.sin(a) * (R1 + 2 + l)); g.stroke(); }
    [[0, "0"], [6, "6"], [12, "12"], [18, "18"]].forEach(q => { const a = ang(q[0]); txt(q[1], cx + Math.cos(a) * (R1 + 17), cy + Math.sin(a) * (R1 + 17) + 4, 10.5, DIM, 400, "center"); });
    const poly = (arr, col, w, dash) => { g.beginPath(); let st = false; for (let i = 0; i <= 48; i++) { const v = arr[i % 48]; if (!Number.isFinite(v)) { st = false; continue; } const a = ang((i % 48 + 0.5) / 2), r = rv(v), x = cx + Math.cos(a) * r, y = cy + Math.sin(a) * r; if (st) g.lineTo(x, y); else { g.moveTo(x, y); st = true; } }
      g.strokeStyle = col; g.lineWidth = w; g.setLineDash(dash || []); g.stroke(); g.setLineDash([]); };
    if (REF) poly(REF, "rgba(255,255,255,.55)", 1.3, [3, 3]);
    poly(ring, C.cort, 2.6);
    const ha = ang(d.hod); g.strokeStyle = "#fff"; g.lineWidth = 2; g.beginPath(); g.moveTo(cx, cy); g.lineTo(cx + Math.cos(ha) * (R1 + 2), cy + Math.sin(ha) * (R1 + 2)); g.stroke();
    g.fillStyle = "#fff"; g.beginPath(); g.arc(cx, cy, 3, 0, 7); g.fill();
    g.fillStyle = C.cort; const hr = rv(s.Cort); g.beginPath(); g.arc(cx + Math.cos(ha) * hr, cy + Math.sin(ha) * hr, 4.5, 0, 7); g.fill();
    txt(hhmm(s.clk), cx, 214, 20, "#fff", 700, "center");
    txt(T_(TX.cor) + " " + f(s.Cort, 1) + " µg/dL", cx, 234, 12, C.cort, 700, "center");
    txt(f(d.CortN, 0) + " nmol/L", cx, 250, 11, DIM, 400, "center");
    txt(T_(TX.dial), cx, 270, 10, DIM, 400, "center");
    // --- ос: 3 етажа ---
    const NX = 176, NW = 196, MX = NX + NW / 2;
    const node = (y, h, name, sub, col) => { g.fillStyle = "rgba(255,255,255,.06)"; g.fillRect(NX, y, NW, h); g.strokeStyle = col; g.lineWidth = 1.6; g.strokeRect(NX, y, NW, h);
      txt(T_(name), NX + 8, y + 16, 12, WH, 600); if (sub) txt(sub, NX + NW - 8, y + 16, 12, col, 700, "right"); };
    const down = (x, y1, y2, w, col) => { w = Math.max(2, Math.min(22, w)); g.globalAlpha = .85; g.fillStyle = col; g.fillRect(x - w / 2, y1, w, y2 - y1 - 7); g.beginPath(); g.moveTo(x - w / 2 - 4, y2 - 8); g.lineTo(x + w / 2 + 4, y2 - 8); g.lineTo(x, y2); g.closePath(); g.fill(); g.globalAlpha = 1; };
    node(24, 52, TX.hyp, "CRH ×" + f(s.CRH / 0.05 * 0.0 + s.CRH / 1.0, 2), C.crh); txt("CRH", NX + 8, 62, 10.5, DIM);
    g.fillStyle = C.crh; g.globalAlpha = .8; g.fillRect(NX + 50, 50, 5 + Math.min(1.4, s.CRH) * 120 / 1.4, 14); g.globalAlpha = 1;
    down(MX, 76, 104, 3 + s.CRH * 8, C.crh);
    node(104, 52, TX.pit, f(s.ACTH, 0) + " pg/mL", C.acth);
    g.fillStyle = C.acth; g.globalAlpha = .8; g.fillRect(NX + 50, 130, 4 + Math.min(1, Math.max(0, s.ACTH) / 250) * 136, 14); g.globalAlpha = 1; txt("ACTH", NX + 8, 142, 10.5, DIM);
    if (s.Ax > 20) txt("+ " + f(s.Ax, 0), NX + NW - 8, 142, 10.5, C.dex, 600, "right");
    down(MX, 156, 184, 3 + Math.min(1, s.eA) * 22, C.acth);
    // кора
    g.fillStyle = "rgba(192,112,90,.10)"; g.fillRect(NX, 184, 236, 144); g.strokeStyle = C.gland; g.lineWidth = 1.6; g.strokeRect(NX, 184, 236, 144);
    txt(T_(TX.cx) + " · " + T_(TX.mk) + " ×" + f(s.Mass, 1), NX + 8, 200, 11.5, WH, 600);
    const th = (v, k) => Math.max(2, Math.min(28, v * k)), rows = [
      { y: 226, n: TX.zg, w: th(s.Ald / 6, 10), c: C.ald, lab: T_(TX.ald) + " " + f(s.Ald, 1) + " ng/dL" },
      { y: 270, n: TX.zf, w: th(d.secF / 16, 9), c: C.cort, lab: T_(TX.cor) + " " + f(d.secF, 0) + " mg/" + T_(TX.day) },
      { y: 312, n: TX.zr, w: th(s.And, 8), c: C.and, lab: T_(TX.anD) + " ×" + f(s.And, 1) }];
    rows.forEach(r => { txt(T_(r.n), NX + 8, r.y + 4, 11, DIM); const x1 = NX + 78, x2 = NX + 258, ah = 12, w = r.w;
      g.globalAlpha = .88; g.fillStyle = r.c; g.beginPath(); g.moveTo(x1, r.y - w / 2); g.lineTo(x2 - ah, r.y - w / 2); g.lineTo(x2 - ah, r.y - w / 2 - 4); g.lineTo(x2, r.y); g.lineTo(x2 - ah, r.y + w / 2 + 4); g.lineTo(x2 - ah, r.y + w / 2); g.lineTo(x1, r.y + w / 2); g.closePath(); g.fill(); g.globalAlpha = 1;
      txt(r.lab, x1 + 4, r.y - w / 2 - 4, 10.5, WH, 600); });
    // отклоняване към андрогените при блок на CYP21
    if (P.e21 < 60) { const w = Math.min(14, 2 + Math.log10(Math.max(1, s.OHP)) * 5); g.strokeStyle = C.grey; g.lineWidth = w; g.globalAlpha = .9; g.beginPath(); g.moveTo(NX + 130, 276); g.bezierCurveTo(NX + 150, 290, NX + 150, 296, NX + 130, 306); g.stroke(); g.globalAlpha = 1;
      txt(T_(TX.shunt) + " · 17-OHP ×" + f(s.OHP, 0), NX + 8, 324, 10, C.grey, 600); }
    // обратни връзки (пунктир)
    const fbl = (x, col, w, yy) => { g.strokeStyle = col; g.lineWidth = w; g.setLineDash([5, 4]); g.beginPath(); g.moveTo(NX + 262 + 6, 270); g.lineTo(NX + 262 + 6, 336 - 0); g.stroke(); g.setLineDash([]); };
    const fbx = 158, sh = d.FB > 0 ? s.Cort / d.FB : 1, dsh = 1 - sh, gr = d.GR;
    g.strokeStyle = C.cort; g.lineWidth = 1 + 4 * gr * sh; g.setLineDash([5, 4]);
    g.beginPath(); g.moveTo(NX, 270); g.lineTo(fbx, 270); g.lineTo(fbx, 50); g.lineTo(NX - 2, 50); g.moveTo(fbx, 130); g.lineTo(NX - 2, 130); g.stroke(); g.setLineDash([]);
    if (dsh > 0.02) { const fx = 164; g.strokeStyle = C.dex; g.lineWidth = 1 + 4 * gr * dsh; g.setLineDash([5, 4]); g.beginPath(); g.moveTo(fx, 150); g.lineTo(fx, 50); g.moveTo(fx, 130); g.lineTo(NX - 2, 130); g.moveTo(fx, 50); g.lineTo(NX - 2, 50); g.stroke(); g.setLineDash([]);
      txt(T_(TX.dexl) + " " + f(s.Dx, 1) + " mg", NX + NW - 8, 66, 10, C.dex, 600, "right"); }
    [50, 130].forEach(y => { g.fillStyle = C.cort; g.fillRect(NX - 5, y - 6, 3, 12); });
    txt("⊣ " + T_(TX.fb), 8, 292, 10, C.cort, 600);
    // --- ефекти (вдясно) ---
    const EX = 456, EW = 168;
    g.fillStyle = "rgba(255,255,255,.05)"; g.fillRect(EX - 10, 14, EW + 20, 314); g.strokeStyle = "rgba(255,255,255,.2)"; g.lineWidth = 1; g.strokeRect(EX - 10, 14, EW + 20, 314);
    txt(T_(TX.eff), EX, 34, 13, WH, 700);
    const bar = (y, name, v, lo, hi, nlo, nhi, col, valtxt, nrm, log) => { const sc = x => { const u = log ? (Math.log10(Math.max(0.1, x)) + 1) / 3 : (x - lo) / (hi - lo); return Math.max(0, Math.min(1, u)); };
      txt(name, EX, y, 11.5, DIM); g.fillStyle = "rgba(255,255,255,.1)"; g.fillRect(EX, y + 6, EW, 14);
      g.fillStyle = "rgba(255,255,255,.22)"; g.fillRect(EX + sc(nlo) * EW, y + 3, (sc(nhi) - sc(nlo)) * EW, 20);
      g.fillStyle = col; g.fillRect(EX, y + 8, Math.max(2, sc(v) * EW), 10);
      txt(valtxt, EX, y + 42, 13, WH, 700); txt(T_(TX.norm) + " " + nrm, EX + EW, y + 42, 10.5, DIM, 400, "right"); };
    bar(56, "K⁺", s.K, 2, 8, 3.5, 5.0, C.K, f(s.K, 1) + " mmol/L", "3,5–5,0");
    bar(120, "MAP", d.MAP, 50, 140, 70, 105, C.cort, f(d.MAP, 0) + " mmHg", "70–105");
    bar(184, "Ang II", s.AngII, 0, 4, 0.5, 1.5, C.ang, "×" + f(s.AngII, 2), "×0,5–1,5");
    bar(248, "17-OHP", s.OHP, 0, 0, 0.3, 3, C.grey, "×" + f(s.OHP, 1), "×0,3–3", true);
  }
  function stats() {
    const P = S.p, s = S.s, d = M.derived(s, P);
    return [[L("Час", "Time"), hhmm(s.clk)], ["ACTH", f(s.ACTH, 0) + " pg/mL"], [L("Кортизол", "Cortisol"), f(s.Cort, 1) + " µg/dL (" + f(d.CortN, 0) + " nmol/L)"], [L("Алдостерон", "Aldosterone"), f(s.Ald, 1) + " ng/dL"],
      ["K⁺", f(s.K, 1) + " mmol/L"], ["MAP", f(d.MAP, 0) + " mmHg"], ["Ang II", "×" + f(s.AngII, 2)], ["17-OHP", "×" + f(s.OHP, 1)], [L("Андрогени", "Androgens"), "×" + f(s.And, 1)],
      [L("Маса на кората", "Cortex mass"), "×" + f(s.Mass, 2)]].map(x => [T_(x[0]), x[1]]);
  }
  function note() {
    const P = S.p, s = S.s, d = M.derived(s, P);
    if (P.e21 < 40) return T_(L("Блок на CYP21: кортизолът и алдостеронът са ниски, ACTH е висок, а предшествениците (17-OHP) се отклоняват към андрогените — вирилизация и загуба на сол.", "CYP21 block: cortisol and aldosterone are low, ACTH is high, and precursors (17-OHP) are shunted to androgens — virilisation and salt wasting."));
    if (P.res < 20) return T_(L("Болест на Адисон: кортизолът и алдостеронът падат, ACTH и ренинът растат, K⁺ се задържа, налягането пада.", "Addison's disease: cortisol and aldosterone fall, ACTH and renin rise, K⁺ is retained, pressure falls."));
    if (P.conn) return T_(L("Автономен алдостерон: задържане на Na⁺ и вода, ренинът и Ang II са потиснати, K⁺ пада, налягането расте.", "Autonomous aldosterone: Na⁺ and water retention, renin and Ang II are suppressed, K⁺ falls, pressure rises."));
    if (P.dex > 0.1 && s.Dx > 0.1) return T_(L("Дексаметазонът (≈30× по-силен от кортизола) потиска CRH и ACTH; кортизолът пада. При аденом на хипофизата потискането е непълно.", "Dexamethasone (≈30× stronger than cortisol) suppresses CRH and ACTH; cortisol falls. With a pituitary adenoma suppression is incomplete."));
    if (P.pit) return T_(L("Автономен ACTH без нощен минимум: кортизолът е висок и през нощта, кората е хиперплазирала.", "Autonomous ACTH without a night trough: cortisol is high at night too, the cortex is hyperplastic."));
    if (P.str > 20) return T_(L("Стресът усилва CRH и ACTH независимо от часа и надвива обратната връзка на кортизола.", "Stress boosts CRH and ACTH at any hour and overrides cortisol feedback."));
    if (s.Ax > 200) return T_(L("Синактенът заема MC2R: кората отговаря със скок на кортизола (при здрава кора >18 µg/dL), при Адисон отговорът липсва.", "Synacthen occupies MC2R: the cortex answers with a cortisol surge (>18 µg/dL when healthy); in Addison's there is none."));
    return T_(L("Кортизолът има пик сутрин и минимум около полунощ; той потиска CRH и ACTH. Алдостеронът зависи от Ang II и K⁺, не от ACTH.", "Cortisol peaks in the morning and is lowest around midnight; it suppresses CRH and ACTH. Aldosterone depends on Ang II and K⁺, not on ACTH."));
  }
  const win = h => { const T = Math.max(48, Math.ceil((h.length ? h[h.length - 1][0] : 0) / 6) * 6); return [T - 48, T]; };
  const mx = (h, i, k) => Math.max(...h.map(a => a[i] * k));
  const plots = [
    { f: (p, R, h) => { const w = win(h), x = h.map(a => a[0]); return { xmin: w[0], xmax: w[1], ymin: 0, ymax: Math.max(60, Math.ceil(Math.max(mx(h, 1, 1), mx(h, 2, 4)) / 20) * 20), xlabel: T_(TX.hours), ylabel: T_(TX.pl1),
        series: [{ x, y: h.map(a => a[1]), color: C.acth, width: 2.2 }, { x, y: h.map(a => a[2] * 4), color: C.cort, width: 2.4 }] }; } },
    { f: (p, R, h) => { const w = win(h), x = h.map(a => a[0]); return { xmin: w[0], xmax: w[1], ymin: 0, ymax: Math.max(24, Math.ceil(Math.max(mx(h, 3, 1), mx(h, 4, 4)) / 6) * 6), xlabel: T_(TX.hours), ylabel: T_(TX.pl2),
        series: [{ x, y: h.map(a => a[3]), color: C.ald, width: 2.4 }, { x, y: h.map(a => a[4] * 4), color: C.K, width: 2, dash: [5, 3] }], hlines: [{ y: 14, color: C.grey, label: "3,5" }, { y: 20, color: C.grey, label: "5,0" }] }; } }
  ];
  /*GEN:BEGIN*/
const tests=[
 {q:L("Кога кортизолът е най-висок при нормален ритъм?","When is cortisol highest in a normal rhythm?"),
  opts:[L("Следобед","Afternoon"),L("Рано сутрин (≈6–8 h)","Early morning (≈6–8 h)"),L("Еднакво през деня","The same all day"),L("Около полунощ","Around midnight")],a:1,lvl:"R",stg:1,
  why:[L("Следобед кортизолът вече спада.","In the afternoon cortisol is already falling."),
   L("Вярно: ACTH расте преди събуждане и кортизолът е ≈14 µg/dL в 8:00.","Correct: ACTH rises before waking and cortisol is ≈14 µg/dL at 08:00."),
   L("Секрецията има денонощен ритъм, не е постоянна.","Secretion has a circadian rhythm; it is not constant."),
   L("Около полунощ е минимумът (≈3 µg/dL).","Around midnight is the nadir (≈3 µg/dL).")],
  expl:L("G&H гл. 78.","G&H ch. 78.")},
 {q:L("Коя зона на кората прави алдостерон?","Which cortical zone makes aldosterone?"),
  opts:[L("Ретикуларис","Reticularis"),L("Медула","Medulla"),L("Гломерулоза","Glomerulosa"),L("Фасцикулата","Fasciculata")],a:2,lvl:"R",stg:3,
  why:[L("Ретикуларис прави главно андрогени.","The reticularis makes mainly androgens."),
   L("Медулата прави катехоламини, не стероиди.","The medulla makes catecholamines, not steroids."),
   L("Вярно: само тя има CYP11B2 (алдостерон синтаза).","Correct: only it has CYP11B2 (aldosterone synthase)."),
   L("Фасцикулата прави кортизол и няма CYP11B2.","The fasciculata makes cortisol and lacks CYP11B2.")],
  expl:L("CYP11B2 — само в гломерулозата.","CYP11B2 — only in the glomerulosa.")},
 {q:L("Кой етап ограничава скоростта на стероидната синтеза и се ускорява от ACTH?","Which step limits the rate of steroid synthesis and is accelerated by ACTH?"),
  opts:["CYP21","CYP11B1",L("Сулфатиране на DHEA","DHEA sulfation"),L("StAR + CYP11A1 (холестерол → прегненолон)","StAR + CYP11A1 (cholesterol → pregnenolone)")],a:3,lvl:"U",stg:4,
  why:[L("CYP21 е по-късна стъпка; дефицитът ѝ трупа предшественици.","CYP21 is a later step; its deficiency piles up precursors."),
   L("CYP11B1 е последната стъпка, не ограничаващата.","CYP11B1 is the last step, not the limiting one."),
   L("Сулфатирането засяга само андрогените.","Sulfation concerns only the androgens."),
   L("Вярно: cAMP → PKA засилва StAR, който внася холестерол до CYP11A1.","Correct: cAMP → PKA boosts StAR, which brings cholesterol to CYP11A1.")],
  expl:L("Модел: stero = eA·Маса.","Model: stero = eA·Mass.")},
 {q:L("Защо при хипофизна недостатъчност няма хиперкалиемия?","Why is there no hyperkalaemia in pituitary insufficiency?"),
  opts:[L("Алдостеронът зависи главно от Ang II и K⁺","Aldosterone depends mainly on Ang II and K⁺"),L("ACTH изхвърля K⁺","ACTH excretes K⁺"),L("Кортизолът задържа K⁺","Cortisol retains K⁺"),L("Медулата компенсира","The medulla compensates")],a:0,lvl:"U",stg:6,
  why:[L("Вярно: гломерулозата следва Ang II и K⁺, затова алдостеронът е почти нормален.","Correct: the glomerulosa follows Ang II and K⁺, so aldosterone is nearly normal."),
   L("ACTH няма пряк ефект върху екскрецията на K⁺.","ACTH has no direct effect on K⁺ excretion."),
   L("Кортизолът не задържа K⁺.","Cortisol does not retain K⁺."),
   L("Катехоламините не заместват алдостерона.","Catecholamines do not replace aldosterone.")],
  expl:L("G&H гл. 78.","G&H ch. 78.")},
 {q:L("Здрав пие 1 mg дексаметазон в 23:00. Защо кортизолът в 8:00 е <1,8 µg/dL?","A healthy person takes 1 mg dexamethasone at 23:00. Why is 08:00 cortisol <1.8 µg/dL?"),
  opts:[L("През GR потиска CRH и ACTH","Via GR it suppresses CRH and ACTH"),L("Мери се като кортизол","It is measured as cortisol"),L("Блокира CYP11A1","It blocks CYP11A1"),L("Ускорява разграждането на кортизола","It speeds cortisol breakdown")],a:0,lvl:"U",stg:2,
  why:[L("Вярно: ≈30× по-силен е и спира сутрешния ACTH (модел: кортизол ≈0,5).","Correct: it is ≈30× stronger and stops the morning ACTH (model: cortisol ≈0.5)."),
   L("Тестът почти не го засича, затова работи.","The assay barely detects it, which is why the test works."),
   L("Не е ензимен инхибитор.","It is not an enzyme inhibitor."),
   L("Падането идва от липсата на ACTH.","The fall comes from the lack of ACTH.")],
  expl:"Nieman 2008."},
 {q:L("Как кортизолът променя работата на хепатоцита?","How does cortisol change the work of a hepatocyte?"),
  opts:[L("Свързва GR, който влиза в ядрото и пуска гени","It binds GR, which enters the nucleus and switches on genes"),L("Отваря Ca²⁺ канали","It opens Ca²⁺ channels"),L("Действа за секунди","It acts within seconds"),L("Мембранен рецептор → cAMP","Membrane receptor → cAMP")],a:0,lvl:"U",stg:5,
  why:[L("Вярно: минава мембраната, GR отделя HSP90 и сяда на GRE в ДНК.","Correct: it crosses the membrane, GR releases HSP90 and binds GREs in DNA."),
   L("Ca²⁺ каналите не са пътят на глюкокортикоидите.","Ca²⁺ channels are not the glucocorticoid pathway."),
   L("Транскрипцията отнема часове, не секунди.","Transcription takes hours, not seconds."),
   L("Мембранен рецептор с cAMP е пътят на ACTH.","A membrane receptor with cAMP is the ACTH pathway.")],
  expl:L("Геномен ефект.","Genomic effect.")},
 {q:L("Пациент взима преднизолон месеци и спира рязко. Какво е най-вероятно?","A patient took prednisolone for months and stops abruptly. What is most likely?"),
  opts:[L("Тежка хиперкалиемия","Severe hyperkalaemia"),L("Хиперкортицизъм","Hypercortisolism"),L("Вторична недостатъчност с атрофирала фасцикулата","Secondary insufficiency with an atrophied fasciculata"),L("Синдром на Кон","Conn's syndrome")],a:2,lvl:"U",stg:3,
  why:[L("Гломерулозата не зависи от ACTH, K⁺ е нормален.","The glomerulosa does not depend on ACTH; K⁺ is normal."),
   L("Без лекарството глюкокортикоидите падат.","Without the drug glucocorticoids fall."),
   L("Вярно: потиснатият ACTH е атрофирал фасцикулата и тя не отговаря веднага.","Correct: suppressed ACTH has atrophied the fasciculata, which cannot respond at once."),
   L("Алдостеронът не става автономен.","Aldosterone does not become autonomous.")],
  expl:L("Модел: Маса ↓ при дексаметазон.","Model: Mass ↓ on dexamethasone.")},
 {q:L("Жена на 35 г.: умора, RR 90/60, тъмни гънки на дланите и венците, Na⁺ 128, K⁺ 5,8. Какво очакваш?","Woman, 35: fatigue, BP 90/60, dark palmar creases and gums, Na⁺ 128, K⁺ 5.8. What do you expect?"),
  opts:[L("Нормален кортизол, нисък ACTH","Normal cortisol, low ACTH"),L("Висок алдостерон, нисък ренин","High aldosterone, low renin"),L("Висок кортизол, нисък ACTH","High cortisol, low ACTH"),L("Нисък кортизол, висок ACTH","Low cortisol, high ACTH")],a:3,lvl:"A",stg:7,
  why:[L("При нисък ACTH кожата не тъмнее.","With low ACTH the skin does not darken."),
   L("При Адисон алдостеронът е нисък.","In Addison's aldosterone is low."),
   L("Това е аденом на кората, без хиперпигментация.","That is a cortical adenoma, without hyperpigmentation."),
   L("Вярно: Адисон — POMC расте, α-MSH/ACTH тъмнят кожата (модел: ACTH ≈210).","Correct: Addison's — POMC rises, α-MSH/ACTH darken the skin (model: ACTH ≈210).")],
  expl:"POMC → ACTH + α-MSH."},
 {q:L("Мъж с Адисон на хидрокортизон има гастроентерит, повръща, RR 70/40. Какво е най-важно?","A man with Addison's on hydrocortisone has gastroenteritis, vomits, BP 70/40. What matters most?"),
  opts:[L("Само антиеметик","An antiemetic only"),L("Повече флудрокортизон утре","More fludrocortisone tomorrow"),L("Дексаметазонов тест","A dexamethasone test"),L("Хидрокортизон венозно и физиологичен разтвор веднага","IV hydrocortisone and saline immediately")],a:3,lvl:"A",stg:7,
  why:[L("Причината е липсата на кортизол.","The cause is the lack of cortisol."),
   L("Минералкортикоидът е бавен и не заменя кортизола.","A mineralocorticoid is slow and does not replace cortisol."),
   L("Тестът забавя спешното лечение.","A test delays urgent treatment."),
   L("Вярно: адренална криза — кората не отговаря на стреса (модел: кортизол ≈2, ACTH ≈900).","Correct: adrenal crisis — the cortex cannot answer stress (model: cortisol ≈2, ACTH ≈900).")],
  expl:L("Адренална криза.","Adrenal crisis.")},
 {q:L("Лунообразно лице, стрии: кортизол в 8:00 след 1 mg дексаметазон 26 µg/dL, ACTH 50 pg/mL; след 8 mg — 10. Причината?","Moon face, striae: 08:00 cortisol after 1 mg dexamethasone 26 µg/dL, ACTH 50 pg/mL; after 8 mg — 10. The cause?"),
  opts:[L("Аденом на хипофизата","Pituitary adenoma"),L("Аденом на кората","Cortical adenoma"),L("Ектопичен ACTH","Ectopic ACTH"),L("Екзогенен глюкокортикоид","Exogenous glucocorticoid")],a:0,lvl:"A",stg:2,
  why:[L("Вярно: ACTH не е потиснат и 8 mg сваля кортизола с >50 % (модел: 34 → 27 → 10).","Correct: ACTH is not suppressed and 8 mg lowers cortisol by >50 % (model: 34 → 27 → 10)."),
   L("При аденом на кората ACTH е <10.","In a cortical adenoma ACTH is <10."),
   L("Ектопичният ACTH обикновено не се потиска от 8 mg.","Ectopic ACTH is usually not suppressed by 8 mg."),
   L("Екзогенният глюкокортикоид потиска ACTH.","An exogenous glucocorticoid suppresses ACTH.")],
  expl:L("Нисък тест — дали; висок тест — откъде.","Low-dose test — whether; high-dose — where from.")},
 {q:L("Новородено момиче с вирилизация повръща на 10-ия ден; Na⁺ 125, K⁺ 7. Кое е повишено?","A virilized newborn girl vomits on day 10; Na⁺ 125, K⁺ 7. What is raised?"),
  opts:[L("Кортизолът","Cortisol"),L("17-OH-прогестеронът","17-OH-progesterone"),L("Алдостеронът","Aldosterone"),L("Нищо; ренинът е потиснат","Nothing; renin is suppressed")],a:1,lvl:"A",stg:4,
  why:[L("Кортизолът е нисък, защото е нужна CYP21.","Cortisol is low because CYP21 is needed."),
   L("Вярно: блокът на CYP21 трупа 17-OHP (модел ×60), ACTH ≈220 води към андрогените.","Correct: the CYP21 block piles up 17-OHP (model ×60); ACTH ≈220 drives androgens."),
   L("Алдостеронът също иска CYP21 — солта се губи.","Aldosterone also needs CYP21 — salt is lost."),
   L("При загуба на сол ренинът е висок.","With salt loss renin is high.")],
  expl:"Speiser 2018."},
 {q:L("Мъж, 45 г.: резистентна хипертония, слабост, K⁺ 3,1, алдостерон 30 ng/dL, нисък ренин. Защо K⁺ е нисък?","Man, 45: resistant hypertension, weakness, K⁺ 3.1, aldosterone 30 ng/dL, low renin. Why is K⁺ low?"),
  opts:[L("Ренинът изхвърля K⁺","Renin excretes K⁺"),L("Ниският ACTH задържа K⁺","Low ACTH retains K⁺"),L("Алдостеронът през MR засилва ENaC и ROMK","Via MR aldosterone boosts ENaC and ROMK"),L("Кортизолът вкарва K⁺ в клетките","Cortisol shifts K⁺ into cells")],a:2,lvl:"A",stg:6,
  why:[L("Ренинът е потиснат и не действа на K⁺.","Renin is suppressed and does not act on K⁺."),
   L("ACTH не регулира екскрецията на K⁺.","ACTH does not regulate K⁺ excretion."),
   L("Вярно: Na⁺ влиза през ENaC, K⁺ излиза през ROMK (модел: K⁺ ≈3,4).","Correct: Na⁺ enters via ENaC, K⁺ leaves via ROMK (model: K⁺ ≈3.4)."),
   L("Кортизолът е нормален при Кон.","Cortisol is normal in Conn's.")],
  expl:"Funder 2016."},
];
const EXP=[
 {q:L("1 mg дексаметазон: кортизолът в 8:00?","1 mg dexamethasone: cortisol at 08:00?"),
  opts:[L("<1,8 — потиснат","<1.8 — suppressed"),L("≈14 — без промяна","≈14 — unchanged"),L("≈30 — повишен","≈30 — raised")],a:0,set:{"pre": "norm", "sl": {"dex": 1}},
  expl:L("ACTH ≈4 pg/mL, кортизол в 8:00 ≈0,5.","ACTH ≈4 pg/mL, cortisol at 08:00 ≈0.5.")},
 {q:L("Кушинг: 8 mg дексаметазон до 8:00?","Cushing's: 8 mg dexamethasone by 08:00?"),
  opts:[L("нищо","nothing"),L("сваля кортизола с >50 % (≈34 → ≈10)","lowers cortisol by >50 % (≈34 → ≈10)"),L("вдига ACTH","raises ACTH")],a:1,set:{"pre": "cushD", "sl": {"dex": 8}},
  expl:L("1 mg оставя ≈27, 8 mg сваля ACTH до ≈19 и кортизола до ≈10.","1 mg leaves ≈27; 8 mg lowers ACTH to ≈19 and cortisol to ≈10.")},
 {q:L("Адисон: расте ли кортизолът при ACTH тест?","Addison's: does cortisol rise in the ACTH test?"),
  opts:[L("да, над 18 µg/dL","yes, above 18 µg/dL"),L("почти не (≈1–2 µg/dL)","hardly (≈1–2 µg/dL)"),L("пада","it falls")],a:1,set:{"pre": "addison", "sl": {}, "ev": "syn"},
  expl:L("Без кора синактенът няма ефект. При здрав: ≈19 на 30 min, ≈31 на 60 min.","Without cortex Synacthen has no effect. Healthy: ≈19 at 30 min, ≈31 at 60 min.")},
 {q:L("ВНХ: кое е най-високо спрямо нормата?","CAH: which is highest relative to normal?"),
  opts:[L("кортизолът","cortisol"),L("17-OH-прогестеронът","17-OH-progesterone"),L("алдостеронът","aldosterone")],a:1,set:{"pre": "cah", "sl": {}},
  expl:L("17-OHP ×60, андрогени ×3; кортизол ≈1,3, K⁺ ≈5,8.","17-OHP ×60, androgens ×3; cortisol ≈1.3, K⁺ ≈5.8.")},
 {q:L("Синдром на Кон: какво става с K⁺ и ренина (Ang II)?","Conn's syndrome: what happens to K⁺ and renin (Ang II)?"),
  opts:[L("K⁺ ↑, ренин ↑","K⁺ ↑, renin ↑"),L("K⁺ ↓ (≈3,4), ренин ↓ (×0,13)","K⁺ ↓ (≈3.4), renin ↓ (×0.13)"),L("без промяна","no change")],a:1,set:{"pre": "conn", "sl": {}},
  expl:L("Алдостерон ≈30 разширява обема и потиска ренина; K⁺ се губи през ROMK.","Aldosterone ≈30 expands volume and suppresses renin; K⁺ is lost via ROMK.")},
];
const gl=[
 {t:L("Кортизол","Cortisol"),re:"кортизол[а-я]*|хидрокортизон[а-я]*",d:L("Главният глюкокортикоид (фасцикулата). Вдига глюкозата, потиска възпалението и ACTH.","Main glucocorticoid (fasciculata). Raises glucose, suppresses inflammation and ACTH.")},
 {t:L("ACTH (кортикотропин)","ACTH (corticotropin)"),re:"ACTH|АКТХ|кортикотропин[а-я]*",d:L("Хормон на кортикотрофите от POMC; през MC2R стимулира кортизола и кората.","Corticotroph hormone from POMC; via MC2R it stimulates cortisol and the cortex.")},
 {t:L("Алдостерон","Aldosterone"),re:"алдостерон[а-я]*",d:L("Минералкортикоид на гломерулозата; задържа Na⁺, изхвърля K⁺.","Glomerulosa mineralocorticoid; retains Na⁺, excretes K⁺.")},
 {t:"StAR",re:"StAR",d:L("Внася холестерол до CYP11A1 в митохондрията; скоростоопределящ етап.","Brings cholesterol to CYP11A1 in the mitochondrion; rate-limiting step.")},
 {t:L("21-хидроксилаза (CYP21)","21-hydroxylase (CYP21)"),re:"21-хидроксилаз[а-я]*|CYP21[A-Z0-9]*|ВНХ",d:L("Ензим на ЕР за кортизол и алдостерон; дефицитът му е най-честата ВНХ.","ER enzyme for cortisol and aldosterone; its deficiency is the commonest CAH.")},
 {t:L("Глюкокортикоиден рецептор (GR)","Glucocorticoid receptor (GR)"),re:"глюкокортикоидн[а-я]* рецептор[а-я]*|\\bGR\\b",d:L("С кортизол влиза в ядрото и променя транскрипцията.","With cortisol it enters the nucleus and changes transcription.")},
 {t:L("Минералкортикоиден рецептор (MR)","Mineralocorticoid receptor (MR)"),re:"минералкортикоидн[а-я]* рецептор[а-я]*|\\bMR\\b",d:L("Рецептор за алдостерона; увеличава ENaC, ROMK и NKA.","Aldosterone receptor; increases ENaC, ROMK and NKA.")},
 {t:L("Болест на Адисон","Addison's disease"),re:"Адисон[а-я]*",d:L("Първична недостатъчност: кортизол ↓, алдостерон ↓, ACTH ↑, хиперпигментация.","Primary insufficiency: cortisol ↓, aldosterone ↓, ACTH ↑, hyperpigmentation.")},
 {t:L("Синдром на Кушинг","Cushing's syndrome"),re:"Кушинг[а-я]*",d:L("Хиперкортицизъм; болестта на Кушинг е от аденом на хипофизата.","Hypercortisolism; Cushing's disease is due to a pituitary adenoma.")},
 {t:L("Синдром на Кон","Conn's syndrome"),re:"синдром[а-я]* на Кон|първичен алдостеронизъм|алдостером[а-я]*",d:L("Първичен алдостеронизъм: алдостерон ↑, ренин ↓, K⁺ ↓, хипертония.","Primary aldosteronism: aldosterone ↑, renin ↓, K⁺ ↓, hypertension.")},
];
/*GEN:END*/

  function view(main) {
    EXTRA = {}; S.p = full({}); S.s = initState(S.p); S.t = 0; ring.fill(NaN); ringFill(S.s, S.p); REF = ring.slice();
    const cfg = {
      key: ID, h2: L("Надбъбречна кора: кортизол и алдостерон", "Adrenal cortex: cortisol and aldosterone"),
      lead: L("Оста CRH–ACTH–кортизол, денонощният ритъм и регулацията на алдостерона. Стартът е в 23:00; 1 s = 1 час. Опростено: средни нива вместо пулсове; промяната на масата на кората е ускорена.", "The CRH–ACTH–cortisol axis, the circadian rhythm and aldosterone regulation. Start at 23:00; 1 s = 1 hour. Simplified: mean levels instead of pulses; the change of cortex mass is accelerated."),
      ch: 340, cw: 640, speed: 1, dtmax: 0.02, hmax: 600, recdt: 0.1, sl: SL.map(o => Object.assign({}, o, o.unit ? { unit: T_(o.unit) } : {})), pre: PRE, exp: EXP, plots,
      ev: Object.fromEntries(Object.entries(EV).map(([k, v]) => [k, { l: v.l, f: v.f }])),
      init: p => { S.p = full(p); S.s = initState(S.p); S.t = 0; return S.s; },
      step(s, p, dt) { if (!(dt > 0)) return; S.p = full(p); S.s = Object.assign(s, M.step(s, S.p, dt)); S.t += dt; ring[Math.floor((((S.s.clk % 24) + 24) % 24) * 2)] = S.s.Cort; },
      rec: (s, p, t) => [t, S.s.ACTH, S.s.Cort, S.s.Ald, S.s.K],
      calc: () => null, stats: () => stats(), note: () => note(), draw,
      legend: `<span><i style="background:${C.crh}"></i>CRH</span><span><i style="background:${C.acth}"></i>ACTH</span><span><i style="background:${C.cort}"></i>${T_(TX.cor)}</span><span><i style="background:${C.ald}"></i>${T_(TX.ald)}</span><span><i style="background:${C.ang}"></i>Ang II</span><span><i style="background:${C.K}"></i>K⁺</span><span><i style="background:${C.and}"></i>${T_(TX.anD)}</span><span><i style="background:${C.dex}"></i>${T_(TX.dexl)}</span>`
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
  zRegister(ID, { name: L("Надбъбречна кора: кортизол и алдостерон", "Adrenal cortex: cortisol and aldosterone"), view, tests, exp: EXP, gl, en: EN });
})();
