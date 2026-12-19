/* ===== bgroups: кръвни групи и хематологични показатели (надградена тема) =====
   Спецификация: design/topics/bgroups/spec.json. Източник: Guyton & Hall гл. 33 и 36.
   Антигените на донора/реципиента, сенсибилизацията, продуктът, RDW, ретикулоцитите, WBC и PLT са скрити параметри (HID):
   задават се с видимите бутони ev, с пресетите и експериментите. Време: минути след началото на трансфузията. */
(function () {
  "use strict";
  const ID = "bgroups";
// Кръвни групи и хематологични показатели — референтен модел (spec: design/topics/bgroups/spec.json).
// Време: МИНУТИ (остра трансфузионна реакция). Чист JS, без DOM.
// Две части: (1) хематологични показатели от измерените Hb, RBC, Hct (G&H гл. 33);
// (2) антиген–антитяло реакция при трансфузия/ХБН (G&H гл. 36): аглутинация, хемолиза, свободен Hb, билирубин.
// Показатели (G&H гл. 33): MCV = Hct·10/RBC (fL); MCH = Hb·10/RBC (pg); MCHC = Hb·100/Hct (g/dL).
//   Норма: Hb 15 g/dL, RBC 5,0·10¹²/L, Hct 45 % → MCV 90 fL, MCH 30 pg, MCHC 33 g/dL.
//   Класификация: MCV <80 микроцитна, 80–100 нормоцитна, >100 макроцитна.
// Съвместимост (G&H гл. 36): еритроцити — антиген на донора не бива да среща антитяло на реципиента;
//   естествени IgM анти-A/анти-B са налични, щом реципиентът няма съответния антиген. Анти-D (IgG) само след сенсибилизация (p.antiD).
//   Плазма (p.prod=1): антителата на донора срещу антигените на реципиента (AB е универсален донор на плазма; 0⁻ — на еритроцити).
// Реакция (учебна кинетика): mm = титър·(несъответстващи антигени). IgM → комплемент → вътресъдова хемолиза (свободен Hb, ОБН);
//   IgG → извънсъдова (слезка) хемолиза (билирубин, малко свободен Hb). Прогресът prog(0→1) дава хода на острата реакция.
//   Свободен Hb (mg/dL) = (хемолизиран Hb интраваскуларно − капацитет на хаптоглобина)/обем плазма. Билирубин ≈ base + 0,09·хемолизиран Hb (g).
// Учебни приближения: Kiv/Kev/Kag — насищане на хемолиза/аглутинация с титъра; kbili, Hp, Vbl — ориентировъчни (виж spec "uncertain").
(window.__M=window.__M||{})["bgroups"]=(function(){
const clamp=(x,a,b)=>Math.max(a,Math.min(b,x));
const sat=(x,K)=>x<=0?0:x/(x+K); // насищане на Michaelis
const M={
 params0:()=>({
  // хематологични показатели (измерени величини)
  Hb:15, RBC:5.0, Hct:45, RDW:13, retic:1.0, WBC:7, PLT:250,
  // трансфузия / реакция
  Vtx:0, titer:128, antiD:0, prod:0,
  dA:0, dB:0, dD:0,   // антигени на донора (0⁻ по подразбиране)
  rA:1, rB:0, rD:1,   // антигени на реципиента (A⁺ по подразбиране)
  // константи
  donorHb:15, Vbl:50, Hp:100,
  Kiv:16, Kev:32, Kag:8, Kaki:400, kbili:0.09, baseBili:0.6, kbase:0.08
 }),
 // натоварване с антитела (без prog)
 _mm(p){
  if(p.prod){ // плазма: анти-A/анти-B на донора срещу антигените на реципиента
   const mmA=(p.dA?0:1)*p.rA, mmB=(p.dB?0:1)*p.rB;
   return {igm:p.titer*(mmA+mmB), igg:0, mmA, mmB, mmRh:0};
  }
  const mmA=p.dA*(p.rA?0:1), mmB=p.dB*(p.rB?0:1), mmRh=p.dD*(p.rD?0:1);
  return {igm:p.titer*(mmA+mmB), igg:p.titer*mmRh*p.antiD, mmA, mmB, mmRh};
 },
 // степен на реакцията (не зависи от prog)
 ext(p){
  const mm=M._mm(p);
  const fIV=sat(mm.igm,p.Kiv), fEV=sat(mm.igg,p.Kev);
  const sum=fIV+fEV, hemoFrac=Math.min(1,sum), ivShare=sum>1e-9?fIV/sum:0;
  const mTx=p.Vtx*p.donorHb/100;            // g прелят/засегнат Hb
  const mHemo=mTx*hemoFrac, mIV=mHemo*ivShare;
  const Vp=p.Vbl*(1-p.Hct/100);             // dL плазма
  const HpCap=p.Hp*Vp;                       // mg Hb, свързан от хаптоглобина
  const fHbMax=Math.max(0,mIV*1000-HpCap)/Vp;
  const aggMax=sat(mm.igm+0.5*mm.igg,p.Kag);
  return {mm,fIV,fEV,hemoFrac,ivShare,mHemo,fHbMax,aggMax};
 },
 derived(s,p){
  const e=M.ext(p), g=clamp(s.prog,0,1);
  const MCV=p.RBC>0?p.Hct*10/p.RBC:0;
  const MCH=p.RBC>0?p.Hb*10/p.RBC:0;
  const MCHC=p.Hct>0?p.Hb*100/p.Hct:0;
  const compABO=(p.prod?((p.dA||!p.rA)&&(p.dB||!p.rB)):((!p.dA||p.rA)&&(!p.dB||p.rB)))?1:0;
  const compRh=(p.prod?true:(!p.dD||p.rD))?1:0;
  const comp=(compABO&&compRh)?1:0;
  const fHb=e.fHbMax*g, bili=p.baseBili+p.kbili*e.mHemo*g;
  return {
   MCV, MCH, MCHC,
   compABO, compRh, comp,
   agg:e.aggMax*g,
   hemoPct:100*e.hemoFrac*g,
   fHb, bili,
   aki:sat(fHb,p.Kaki),
   ivShare:e.ivShare,
   igm:e.mm.igm, igg:e.mm.igg,
   anemClass: MCV<80?-1:(MCV>100?1:0)
  };
 },
 init(p){ return {prog:0}; },
 step(s,p,dt){
  const e=M.ext(p);
  const kr=Math.max(0.1, p.kbase+0.5*e.fIV+0.08*e.fEV);
  return {prog:Math.min(1, s.prog+dt*kr*(1-s.prog))};
 }
};
return M;})();

  const M = window.__M[ID];
  if (typeof zRegister !== "function") return;                           // в Node спираме тук
  const T_ = x => (window.T ? window.T(x) : x), EN = (window.__EN = window.__EN || {}), L = (bg, en) => { if (en) EN[bg] = en; return bg; };
  const U = x => L(x, x);
  const f = (v, d) => (Number.isFinite(v) ? (typeof fmt === "function" ? fmt(v, d) : v.toFixed(d)) : "—").replace("-", "−");
  const cl = (x, a, b) => Math.max(a, Math.min(b, x));
  const C = { hemo: "#e03131", fhb: "#4dabf7", bili: "#e8590c", aA: "#4dabf7", aB: "#9c36b5", aD: "#ff8a65", rbc: "#e03131" };

  const HDEF = { dA: 0, dB: 0, dD: 0, rA: 1, rB: 0, rD: 1, antiD: 0, prod: 0, RDW: 13, retic: 1, WBC: 7, PLT: 250 };
  const HID0 = () => Object.assign({}, HDEF);
  let HID = HID0();
  const S = (window.__S = window.__S || {})[ID] = { p: M.params0(), s: null, t: 0, h: [] };
  const KEYS = ["Vtx", "titer", "Hb", "RBC", "Hct"];
  const full = p => { const o = M.params0(); KEYS.forEach(k => { if (p[k] != null) o[k] = p[k]; }); Object.assign(o, HID); return o; };
  const reset = p => { S.p = full(p); S.s = M.init(S.p); S.t = 0; S.h = []; return S.s; };
  const setHid = (h, s, p) => { HID = Object.assign(HID0(), h); S.p = full(p); Object.assign(s, M.init(S.p)); S.t = 0; S.h = []; };
  const hidEv = h => ({ l: "", f: (s, p) => setHid(h, s, p) });
  const tog = k => (s, p) => setHid(Object.assign({}, HID, { [k]: HID[k] ? 0 : 1 }), s, p);
  const HP = {
    compat: { dA: 0, dB: 0, dD: 0, rA: 1, rB: 0, rD: 1 },
    aboinc: { dA: 1, dB: 0, dD: 1, rA: 0, rB: 0, rD: 1, antiD: 0 },
    rhhdn: { dA: 0, dB: 0, dD: 1, rA: 1, rB: 0, rD: 0, antiD: 1, retic: 8, RDW: 16 },
    iron: { RDW: 18, retic: 1 },
    b12: { RDW: 17, retic: 0.5 }
  };
  const EV = {
    dA: { l: L("Донор: антиген A", "Donor: antigen A"), f: tog("dA") },
    dB: { l: L("Донор: антиген B", "Donor: antigen B"), f: tog("dB") },
    dD: { l: L("Донор: антиген D (Rh+)", "Donor: antigen D (Rh+)"), f: tog("dD") },
    rA: { l: L("Реципиент: антиген A", "Recipient: antigen A"), f: tog("rA") },
    rB: { l: L("Реципиент: антиген B", "Recipient: antigen B"), f: tog("rB") },
    rD: { l: L("Реципиент: антиген D (Rh+)", "Recipient: antigen D (Rh+)"), f: tog("rD") },
    sens: { l: L("Анти-D сенсибилизация (вкл./изкл.)", "Anti-D sensitisation (on/off)"), f: tog("antiD") },
    prod: { l: L("Плазма вместо еритроцити (вкл./изкл.)", "Plasma instead of red cells (on/off)"), f: tog("prod") },
    again: { l: L("Нова трансфузия", "New transfusion"), f: (s, p) => setHid(HID, s, p) }
  };
  Object.keys(HP).forEach(k => { EV["p_" + k] = hidEv(HP[k]); });
  const PRE = {
    compat: { n: L("Съвместима трансфузия (0⁻→A⁺)", "Compatible transfusion (0⁻→A⁺)"), set: { Vtx: 300, titer: 128, Hb: 15, RBC: 5, Hct: 45 }, ev: "p_compat", info: L("Универсален донор 0⁻ в A⁺: няма антиген за атакуване; хемолиза 0, нормални показатели.", "Universal donor 0⁻ into A⁺: nothing to attack; haemolysis 0, normal indices.") },
    aboinc: { n: L("ABO несъвместимост (A→0)", "ABO incompatibility (A→0)"), set: { Vtx: 300, titer: 128, Hb: 15, RBC: 5, Hct: 45 }, ev: "p_aboinc", info: L("Кръв A в реципиент 0 (анти-A): вътресъдова хемолиза ≈89 %, свободен Hb ≈1350 mg/dL, билирубин ≈4,2; риск ОБН.", "Group A into group 0 (anti-A): ≈89% intravascular haemolysis, free Hb ≈1350 mg/dL, bilirubin ≈4.2; AKI risk.") },
    rhhdn: { n: L("Rh сенсибилизация / ХБН", "Rh sensitisation / HDN"), set: { Vtx: 300, titer: 128, Hb: 10, RBC: 3, Hct: 30 }, ev: "p_rhhdn", info: L("Майчини анти-D IgG срещу D⁺ фетални клетки: извънсъдова хемолиза ≈80 %, билирубин ≈3,8, свободен Hb ≈0; анемия с ретикулоцитоза.", "Maternal anti-D IgG vs D⁺ fetal cells: ≈80% extravascular haemolysis, bilirubin ≈3.8, free Hb ≈0; anaemia with reticulocytosis.") },
    iron: { n: L("Желязодефицитна анемия", "Iron-deficiency anaemia"), set: { Vtx: 0, titer: 128, Hb: 9, RBC: 4.3, Hct: 29 }, ev: "p_iron", info: L("Hb 9, Hct 29, RBC 4,3 → MCV 67 fL, MCH 21 pg, MCHC 31, RDW 18 %: микроцитна хипохромна.", "Hb 9, Hct 29, RBC 4.3 → MCV 67 fL, MCH 21 pg, MCHC 31, RDW 18%: microcytic hypochromic.") },
    b12: { n: L("B12/фолатен дефицит", "B12/folate deficiency"), set: { Vtx: 0, titer: 128, Hb: 9, RBC: 2.3, Hct: 27 }, ev: "p_b12", info: L("Hb 9, RBC 2,3, Hct 27 → MCV 117 fL: макроцитна с ниски ретикулоцити.", "Hb 9, RBC 2.3, Hct 27 → MCV 117 fL: macrocytic with low reticulocytes.") }
  };
  const SL = [
    { k: "Vtx", label: L("Прелят / засегнат обем", "Transfused / affected volume"), min: 0, max: 500, step: 10, value: 300, d: 0, unit: U("mL"), hint: L("сак ≈300 mL", "unit ≈300 mL") },
    { k: "titer", label: L("Титър на анти-донорните антитела", "Anti-donor antibody titre"), min: 0, max: 256, step: 8, value: 128, d: 0, unit: U("1:n"), hint: L("учебна скала", "teaching scale") },
    { k: "Hb", label: L("Хемоглобин", "Haemoglobin"), min: 2, max: 20, step: 0.5, value: 15, d: 1, unit: U("g/dL"), hint: L("норма М 15, Ж 14", "normal M 15, F 14") },
    { k: "RBC", label: L("Брой еритроцити", "Red cell count"), min: 1.5, max: 7, step: 0.1, value: 5, d: 1, unit: U("×10¹²/L"), hint: L("норма 4,2–5,9", "normal 4.2–5.9") },
    { k: "Hct", label: L("Хематокрит", "Haematocrit"), min: 10, max: 60, step: 1, value: 45, d: 0, unit: U("%"), hint: L("норма 40–52", "normal 40–52") }
  ];
  const TX = {
    plate: L("Плочка: донорни клетки + анти-серум", "Slide: donor cells + antiserum"), pos: L("аглутинира", "agglutinates"), neg: L("не аглутинира", "no agglutination"),
    agg: L("Аглутинация в реципиента", "Agglutination in the recipient"), comp: L("Съвместимост донор → реципиент", "Compatibility donor → recipient"),
    don: L("донор", "donor"), rec: L("реципиент", "recipient"), yes: L("да", "yes"), no: L("не", "no"),
    plasma: L("(плазма)", "(plasma)"), cells: L("(еритроцити)", "(red cells)"),
    curve: L("Остра хемолиза във времето", "Acute haemolysis over time"), nrm: L("пълна скала: 100 %, Hb 1500, билирубин 8 mg/dL", "full scale: 100%, Hb 1500, bilirubin 8 mg/dL"),
    min: L("минути след началото", "minutes after start"), hm: L("хемолиза", "haemolysis"), fhb: L("свободен Hb", "free Hb"), bili: L("билирубин", "bilirubin"),
    aki: L("Риск от остра бъбречна увреда", "Acute kidney injury risk"), akiHi: L("висок", "high"), akiLo: L("нисък", "low"),
    eryth: L("Еритроцитограма (обем на клетките)", "Red-cell volume distribution"), vol: L("обем, fL", "volume, fL"), nrmR: L("норма 80–100 fL", "normal 80–100 fL"),
    cbc: L("Пълна кръвна картина", "Complete blood count"), ref: L("норма", "ref."), hc: L("цвят ∝ MCHC", "colour ∝ MCHC")
  };
  const CBC = [
    { k: "Hb", n: "Hb", u: "g/dL", lo: 13, hi: 17, d: 1, src: "p" }, { k: "RBC", n: "RBC", u: "×10¹²/L", lo: 4.2, hi: 5.9, d: 1, src: "p" },
    { k: "Hct", n: "Hct", u: "%", lo: 40, hi: 52, d: 0, src: "p" }, { k: "MCV", n: "MCV", u: "fL", lo: 80, hi: 100, d: 0 },
    { k: "MCH", n: "MCH", u: "pg", lo: 27, hi: 33, d: 0 }, { k: "MCHC", n: "MCHC", u: "g/dL", lo: 32, hi: 36, d: 1 },
    { k: "RDW", n: "RDW", u: "%", lo: 11.5, hi: 14.5, d: 1, src: "p" }, { k: "retic", n: L("Ретикулоцити", "Reticulocytes"), u: "%", lo: 0.5, hi: 1.5, d: 1, src: "p" },
    { k: "WBC", n: "WBC", u: "×10⁹/L", lo: 4, hi: 11, d: 0, src: "p" }, { k: "PLT", n: "PLT", u: "×10⁹/L", lo: 150, hi: 400, d: 0, src: "p" }
  ];
  const GN = ["0", "A", "B", "AB"], GA = [[0, 0], [1, 0], [0, 1], [1, 1]];
  const gname = (a, b, dd) => (a ? (b ? "AB" : "A") : (b ? "B" : "0")) + " Rh" + (dd ? "+" : "−");
  const okABO = (dA, dB, rA, rB, prod) => (prod ? ((dA || !rA) && (dB || !rB)) : ((!dA || rA) && (!dB || rB))) ? 1 : 0;
  // клетки в капка: разпръснати и струпани (детерминирано)
  let seed = 7; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const CELLS = []; for (let i = 0; i < 40; i++) { const a = rnd() * 6.283, r = Math.sqrt(rnd()) * 29, c = i % 4, ca = c * 1.57 + 0.6, cr = 15;
    CELLS.push({ x: Math.cos(a) * r, y: Math.sin(a) * r, cx: Math.cos(ca) * cr + (rnd() - 0.5) * 9, cy: Math.sin(ca) * cr + (rnd() - 0.5) * 9 }); }
  const AN = [0, 0, 0];
  const TMAX = 12;
  const sample = () => { const d = M.derived(S.s, S.p); return [d.hemoPct, d.fHb, d.bili]; };

  function draw(g, pp, R, t) {
    const P = S.p, s = S.s, d = M.derived(s, P), F = "Commissioner, sans-serif", W = 640, H = 591;
    g.fillStyle = "#16181c"; g.fillRect(0, 0, W, H); g.textBaseline = "alphabetic"; g.textAlign = "left";
    const txt = (str, x, y, sz, col, w, al) => { g.font = (w || 400) + " " + sz + "px " + F; g.fillStyle = col || "rgba(255,255,255,.85)"; g.textAlign = al || "left"; g.fillText(str, x, y); g.textAlign = "left"; };
    const dim = "rgba(255,255,255,.6)", ttl = "rgba(255,255,255,.85)", out = "#ff8a65";
    const e = M.ext(P);
    // 1. плочка за определяне
    txt(T_(TX.plate), 10, 18, 11, ttl, 600);
    const dr = [[C.aA, "анти-A", "A", P.dA], [C.aB, "анти-B", "B", P.dB], [C.aD, "анти-D", "D", P.dD]];
    dr.forEach((r, j) => { const cx = 60 + j * 103, cy = 78, tg = r[3] ? 1 : 0; AN[j] += (tg - AN[j]) * 0.06;
      g.beginPath(); g.arc(cx, cy, 38, 0, 6.283); g.fillStyle = "rgba(255,255,255,.05)"; g.fill(); g.strokeStyle = r[0]; g.lineWidth = 2.5; g.stroke();
      const a = AN[j]; g.fillStyle = "rgba(224,49,49,.92)";
      CELLS.forEach(c => { g.beginPath(); g.arc(cx + c.x + (c.cx - c.x) * a, cy + c.y + (c.cy - c.y) * a, 2.9, 0, 6.283); g.fill(); });
      txt(T_(L(r[1], r[1].replace("анти", "anti"))), cx, 132, 11, r[0], 700, "center");
      txt(T_(tg ? TX.pos : TX.neg), cx, 145, 9.5, dim, 400, "center"); });
    // степен на аглутинация в реципиента
    const bar = (x, y, w, h, v, col) => { g.fillStyle = "rgba(255,255,255,.1)"; g.fillRect(x, y, w, h); g.fillStyle = col; g.fillRect(x, y, w * cl(v, 0, 1), h); };
    txt(T_(TX.agg), 10, 166, 10.5, dim); txt(f(d.agg * 100, 0) + " %", 320, 166, 11, "#fff", 700, "right");
    bar(10, 170, 310, 9, d.agg, C.aB);
    txt("IgM " + f(d.igm, 0) + "  /  IgG " + f(d.igg, 0), 10, 194, 10.5, dim);
    // 2. съвместимост
    const TY = 214; txt(T_(TX.comp) + " " + T_(P.prod ? TX.plasma : TX.cells), 10, TY, 11, ttl, 600);
    txt(T_(TX.don) + ": " + gname(P.dA, P.dB, P.dD) + "  →  " + T_(TX.rec) + ": " + gname(P.rA, P.rB, P.rD), 10, TY + 15, 10.5, "#fff", 600);
    const cx0 = 54, cw = 66, ch = 18, cy0 = TY + 44;
    GN.forEach((n, j) => txt(n, cx0 + j * cw + cw / 2, cy0 - 5, 10.5, j === (P.rA ? (P.rB ? 3 : 1) : (P.rB ? 2 : 0)) ? "#fff" : dim, 700, "center"));
    txt(T_(TX.rec) + " →", cx0 + 2 * cw, cy0 - 17, 9.5, dim, 400, "center");
    const di = P.dA ? (P.dB ? 3 : 1) : (P.dB ? 2 : 0), ri = P.rA ? (P.rB ? 3 : 1) : (P.rB ? 2 : 0);
    GN.forEach((n, i) => { txt(n, cx0 - 8, cy0 + i * ch + 13, 10.5, i === di ? "#fff" : dim, 700, "right");
      GA.forEach((a, j) => { const ok = okABO(GA[i][0], GA[i][1], a[0], a[1], P.prod);
        g.fillStyle = ok ? "rgba(28,126,214,.5)" : "rgba(224,49,49,.55)"; g.fillRect(cx0 + j * cw + 1, cy0 + i * ch + 1, cw - 2, ch - 2);
        txt(ok ? "+" : "−", cx0 + j * cw + cw / 2, cy0 + i * ch + 13, 10, "rgba(255,255,255,.85)", 400, "center");
        if (i === di && j === ri) { g.strokeStyle = "#fff"; g.lineWidth = 2; g.strokeRect(cx0 + j * cw + 1, cy0 + i * ch + 1, cw - 2, ch - 2); } }); });
    txt(T_(TX.don) + " ↓", cx0 - 8, cy0 - 5, 9.5, dim, 400, "right");
    txt("ABO: " + (d.compABO ? "+" : "−") + "    Rh (D): " + (d.compRh ? "+" : "−"), 10, cy0 + 4 * ch + 15, 10.5, d.comp ? "#fff" : out, 700);
    // 3. крива на хемолизата
    const X0 = 372, XW = 250, Y0 = 36, PH = 170;
    txt(T_(TX.curve), X0 - 26, 18, 11, ttl, 600);
    g.fillStyle = "rgba(255,255,255,.05)"; g.fillRect(X0, Y0, XW, PH); g.strokeStyle = "rgba(255,255,255,.2)"; g.lineWidth = 1; g.strokeRect(X0, Y0, XW, PH);
    const Xv = v => X0 + cl(v, 0, TMAX) / TMAX * XW, Yp = v => Y0 + PH - cl(v, 0, 1) * PH;
    [0, 25, 50, 75, 100].forEach(v => { g.fillStyle = "rgba(255,255,255,.1)"; g.fillRect(X0, Yp(v / 100), XW, 1); txt(f(v, 0), X0 - 4, Yp(v / 100) + 3.5, 9.5, dim, 400, "right"); });
    [0, 3, 6, 9, 12].forEach(v => { g.fillStyle = "rgba(255,255,255,.1)"; g.fillRect(Xv(v), Y0, 1, PH); txt(f(v, 0), Xv(v), Y0 + PH + 12, 9.5, dim, 400, "center"); });
    txt(T_(TX.min), X0 + XW / 2, Y0 + PH + 25, 10, dim, 400, "center");
    const mx = [100, 1500, 8], mn = [0, 0, 0];
    const hs = S.h.concat([sample()]);
    g.save(); g.beginPath(); g.rect(X0, Y0, XW, PH); g.clip();
    [[1, C.fhb], [2, C.bili], [0, C.hemo]].forEach(a => { g.strokeStyle = a[1]; g.lineWidth = a[0] === 0 ? 2.6 : 1.8; g.beginPath();
      hs.forEach((r, i) => { const x = Xv(i * 0.1), y = Yp((r[a[0]] - mn[a[0]]) / Math.max(1e-9, mx[a[0]] - mn[a[0]])); i ? g.lineTo(x, y) : g.moveTo(x, y); }); g.stroke(); });
    g.fillStyle = "rgba(255,255,255,.35)"; g.fillRect(Xv(S.t), Y0, 1, PH);
    g.restore();
    txt(T_(TX.nrm), X0 + XW, Y0 + PH + 40, 9.5, dim, 400, "right");
    const lg = [[TX.hm, C.hemo, f(d.hemoPct, 0) + " %"], [TX.fhb, C.fhb, f(d.fHb, 0) + " mg/dL"], [TX.bili, C.bili, f(d.bili, 1) + " mg/dL"]];
    lg.forEach((r, i) => { const y = Y0 + PH + 58; const x = 346 + i * 98;
      g.fillStyle = r[1]; g.fillRect(x, y - 8, 12, 4); txt(T_(r[0]), x + 16, y - 3, 10, dim); txt(r[2], x + 16, y + 10, 10.5, "#fff", 700); });
    // ОБН
    txt(T_(TX.aki) + ": " + T_(d.aki > 0.5 ? TX.akiHi : TX.akiLo), 346, 288, 10.5, d.aki > 0.5 ? out : dim, 700); txt(f(d.aki * 100, 0) + " %", 626, 288, 11, "#fff", 700, "right");
    bar(346, 294, 280, 9, d.aki, C.hemo);
    // 4. еритроцитограма
    const HX = 40, HW = 290, HY = 386, HH = 150, vmin = 40, vmax = 140;
    txt(T_(TX.eryth), 10, 366, 11, ttl, 600); txt(T_(TX.hc), 330, 366, 9.5, dim, 400, "right");
    g.fillStyle = "rgba(255,255,255,.05)"; g.fillRect(HX, HY, HW, HH); g.strokeStyle = "rgba(255,255,255,.2)"; g.lineWidth = 1; g.strokeRect(HX, HY, HW, HH);
    const Vx = v => HX + (v - vmin) / (vmax - vmin) * HW;
    g.fillStyle = "rgba(28,126,214,.18)"; g.fillRect(Vx(80), HY, Vx(100) - Vx(80), HH);
    const gs = (v, m, sd) => Math.exp(-0.5 * ((v - m) / sd) ** 2) / (sd * 2.5066);
    const sdn = 90 * 0.13, sdc = Math.max(3, d.MCV * P.RDW / 100), top = Math.max(gs(90, 90, sdn), gs(d.MCV, d.MCV, sdc)) * 1.12;
    const Yh = v => HY + HH - cl(v / top, 0, 1) * HH;
    const k = cl((d.MCHC - 26) / 10, 0, 1), col = "rgb(" + Math.round(236 - 36 * k) + "," + Math.round(150 - 134 * k) + "," + Math.round(150 - 104 * k) + ")";
    g.beginPath(); g.moveTo(Vx(vmin), HY + HH); for (let v = vmin; v <= vmax; v += 1) g.lineTo(Vx(v), Yh(gs(v, d.MCV, sdc))); g.lineTo(Vx(vmax), HY + HH); g.closePath(); g.fillStyle = col; g.globalAlpha = 0.9; g.fill(); g.globalAlpha = 1;
    g.strokeStyle = "rgba(255,255,255,.55)"; g.lineWidth = 1.3; g.setLineDash([4, 3]); g.beginPath(); for (let v = vmin; v <= vmax; v += 1) { const x = Vx(v), y = Yh(gs(v, 90, sdn)); v === vmin ? g.moveTo(x, y) : g.lineTo(x, y); } g.stroke(); g.setLineDash([]);
    [40, 60, 80, 100, 120, 140].forEach(v => { txt(f(v, 0), Vx(v), HY + HH + 12, 9.5, dim, 400, "center"); });
    txt(T_(TX.vol), HX + HW / 2, HY + HH + 25, 10, dim, 400, "center");
    const xm = Vx(cl(d.MCV, vmin, vmax)); g.fillStyle = "#fff"; g.fillRect(xm - 1, HY, 2, HH);
    txt("MCV " + f(d.MCV, 0) + " fL", xm + (xm > HX + HW - 70 ? -5 : 5), HY + 13, 11, "#fff", 700, xm > HX + HW - 70 ? "right" : "left");
    txt(T_(TX.nrmR), Vx(90), HY + HH - 6, 9.5, "rgba(255,255,255,.75)", 400, "center");
    // 5. ПКК
    const RX = 346, RW = 280;
    txt(T_(TX.cbc), RX, 366, 11, ttl, 600);
    CBC.forEach((r, i) => { const y = 382 + i * 21, v = r.src ? (r.k in P ? P[r.k] : 0) : d[r.k], o = v < r.lo || v > r.hi;
      txt(T_(r.n), RX, y + 10, 10.5, "#fff", 600);
      txt(f(v, r.d) + (o ? (v > r.hi ? " ↑" : " ↓") : ""), RX + 118, y + 10, 11.5, o ? out : "#fff", 700, "right");
      txt(f(r.lo, r.d) + "–" + f(r.hi, r.d) + " " + T_(U(r.u)), RX + 128, y + 10, 9.5, dim); });
  }
  const anemTxt = (P, d) => { const anem = P.Hb < 13; return T_(anem ? [L("Микроцитна анемия", "Microcytic anaemia"), L("Нормоцитна анемия", "Normocytic anaemia"), L("Макроцитна анемия", "Macrocytic anaemia")][d.anemClass + 1] : (d.anemClass === 0 ? L("Няма анемия", "No anaemia") : [L("Микроцитоза без анемия", "Microcytosis without anaemia"), "", L("Макроцитоза без анемия", "Macrocytosis without anaemia")][d.anemClass + 1])); };
  function stats() {
    const P = S.p, d = M.derived(S.s, P);
    const ok = x => T_(x ? L("да", "yes") : L("не", "no"));
    return [[L("MCV (среден обем)", "MCV (mean cell volume)"), f(d.MCV, 0) + " fL"], [L("MCH (Hb в клетка)", "MCH (Hb per cell)"), f(d.MCH, 0) + " pg"],
      [L("MCHC (Hb концентрация)", "MCHC (Hb concentration)"), f(d.MCHC, 1) + " g/dL"], [L("Клас на анемията", "Anaemia class"), anemTxt(P, d)],
      [L("Съвместимост ABO / Rh", "Compatibility ABO / Rh"), ok(d.compABO) + " / " + ok(d.compRh)], [L("Хемолиза", "Haemolysis"), f(d.hemoPct, 0) + " %"],
      [L("Свободен Hb в плазмата", "Free plasma Hb"), f(d.fHb, 0) + " mg/dL"], [L("Билирубин", "Bilirubin"), f(d.bili, 1) + " mg/dL"],
      [L("IgM / IgG срещу донора", "IgM / IgG vs donor"), f(d.igm, 0) + " / " + f(d.igg, 0)], [L("Риск от ОБН", "AKI risk"), f(d.aki * 100, 0) + " %"]].map(x => [T_(x[0]), x[1]]);
  }
  function note() {
    const P = S.p, d = M.derived(S.s, P);
    if (P.Vtx > 0 && !d.comp) {
      if (!d.compABO) return T_(P.prod ? L("Плазмата на донора носи анти-A/анти-B срещу антигените на реципиента: при малък обем реакцията е по-слаба, но трансфузията не е безопасна.", "The donor plasma carries anti-A/anti-B against the recipient's antigens: with a small volume the reaction is milder, but the transfusion is not safe.") : L("ABO несъвместимост: естествените IgM анти-A/анти-B на реципиента аглутинират донорните клетки и активират комплемента. Хемолизата е вътресъдова: свободният Hb и билирубинът растат, а бъбреците са застрашени.", "ABO incompatibility: the recipient's natural IgM anti-A/anti-B agglutinate donor cells and activate complement. Haemolysis is intravascular: free Hb and bilirubin rise and the kidneys are at risk."));
      return T_(P.antiD ? L("Анти-D IgG на сенсибилизиран реципиент покрива D⁺ клетки: те се отстраняват от слезката (извънсъдова хемолиза). Билирубинът расте, а свободният Hb почти не.", "Anti-D IgG in a sensitised recipient coats D⁺ cells: the spleen removes them (extravascular haemolysis). Bilirubin rises, free Hb hardly does.") : L("Първа експозиция на D⁺ кръв при D⁻ реципиент: няма предварителни анти-D антитела, затова няма остра реакция, но се сенсибилизира (включи сенсибилизация).", "First exposure of a D⁻ recipient to D⁺ blood: no pre-formed anti-D, so no acute reaction, but sensitisation follows (turn sensitisation on)."));
    }
    if (P.Vtx > 0) return T_(L("Съвместима трансфузия: донорът няма антиген, срещу който реципиентът има антитела. Няма аглутинация, хемолиза и билирубин остава в нормата.", "Compatible transfusion: the donor has no antigen against which the recipient has antibodies. No agglutination, no haemolysis, and bilirubin stays normal."));
    if (d.MCV < 80) return T_(L("Микроцитни хипохромни еритроцити (MCV <80, MCHC ниско): желязодефицит. RDW е повишен — клетките са с различен размер.", "Microcytic hypochromic cells (MCV <80, low MCHC): iron deficiency. RDW is raised — cell sizes vary."));
    if (d.MCV > 100) return T_(L("Макроцитна анемия (MCV >100): недостиг на B12 или фолат — забавен синтез на ДНК, ретикулоцитите са ниски.", "Macrocytic anaemia (MCV >100): B12 or folate deficiency — slowed DNA synthesis, low reticulocytes."));
    return T_(L("Нормални показатели: MCV = Hct·10/RBC, MCH = Hb·10/RBC, MCHC = Hb·100/Hct. Избери антигени на донора и реципиента и обем за трансфузия.", "Normal indices: MCV = Hct·10/RBC, MCH = Hb·10/RBC, MCHC = Hb·100/Hct. Choose donor and recipient antigens and a transfusion volume."));
  }

  /*GEN:BEGIN*/
const tests=[
 {q:L("Кои антигени и антитела има кръвна група 0 (I)?","Which antigens and antibodies does group 0 (I) have?"),
  opts:[L("Антиген A; анти-A","Antigen A; anti-A"),L("Антигени A и B; никакви антитела","Antigens A and B; no antibodies"),L("Антиген B; анти-B","Antigen B; anti-B"),L("Нито A, нито B антиген; анти-A и анти-B в плазмата","Neither A nor B antigen; anti-A and anti-B in plasma")],a:3,lvl:"R",stg:2,
  why:[L("Група A носи антиген A и анти-B, а не анти-A.","Group A carries antigen A and anti-B, not anti-A."),
   L("Това описва групата AB — тя има двата антигена и няма ABO антитела.","That describes group AB — both antigens, no ABO antibodies."),
   L("Група B носи антиген B и анти-A, а не анти-B.","Group B carries antigen B and anti-A, not anti-B."),
   L("Вярно: 0 няма A/B антигени, но плазмата носи анти-A и анти-B.","Correct: 0 has no A/B antigens but its plasma carries anti-A and anti-B.")],
  expl:L("Клетките на 0 не се аглутинират от ABO серум; плазмата им аглутинира A и B клетки.","Group 0 cells are not agglutinated by ABO serum; their plasma agglutinates A and B cells.")},
 {q:L("Кой е универсалният донор на еритроцитна маса?","Who is the universal red-cell donor?"),
  opts:["0⁻","0⁺","A⁺","AB⁺"],a:0,lvl:"R",stg:7,
  why:[L("Вярно: 0⁻ няма A, B и D антигени, затова нищо не се атакува у реципиента.","Correct: 0⁻ has no A, B or D antigen, so nothing is attacked."),
   L("0⁺ е без A/B, но D⁺ може да сенсибилизира D⁻ реципиент.","0⁺ lacks A/B, but its D⁺ can sensitise a D⁻ recipient."),
   L("A⁺ носи A и D антигени и не е безопасен за всеки.","A⁺ carries A and D antigens and is not safe for everyone."),
   L("AB⁺ е универсалният реципиент, не донор — има всички антигени.","AB⁺ is the universal recipient, not donor — it carries every antigen.")],
  expl:L("0⁻ дава еритроцити на всеки; за плазма универсален донор е AB.","0⁻ gives red cells to anyone; for plasma the universal donor is AB.")},
 {q:L("Как се смята средният обем на еритроцита (MCV)?","How is mean cell volume (MCV) calculated?"),
  opts:["Hct·10/RBC","RBC/Hct","Hb·100/Hct","Hb·10/RBC"],a:0,lvl:"R",stg:6,
  why:[L("Вярно: MCV = Hct(%)·10/RBC; норма ≈90 fL.","Correct: MCV = Hct(%)·10/RBC; normal ≈90 fL."),
   L("Това съотношение не е индекс.","That ratio is not an index."),
   L("Това е MCHC (концентрация на Hb), в g/dL.","That is MCHC (Hb concentration), in g/dL."),
   L("Това е MCH (съдържание на Hb), в pg.","That is MCH (Hb content), in pg.")],
  expl:L("Hct 45 %, RBC 5,0 → MCV = 45·10/5 = 90 fL (нормоцит).","Hct 45%, RBC 5.0 → MCV = 45·10/5 = 90 fL (normocyte).")},
 {q:L("Защо естествените анти-A/анти-B (IgM) аглутинират, а анти-D (IgG) обикновено не в солена среда?","Why do natural anti-A/anti-B (IgM) agglutinate, while anti-D (IgG) usually does not in saline?"),
  opts:[L("IgG не свързва антиген","IgG does not bind antigen"),L("IgG е насочен само срещу левкоцити","IgG targets only leukocytes"),L("IgM е пентамер с 10 рамена и свързва много клетки в решетка, а IgG е малък мономер","IgM is a pentamer with 10 arms that bridges many cells into a lattice, while IgG is a small monomer"),L("IgM разтваря мембраната директно","IgM dissolves the membrane directly")],a:2,lvl:"U",stg:4,
  why:[L("IgG свързва D силно — проблемът е геометричен, не в афинитета.","IgG binds D strongly — the problem is geometric, not affinity."),
   L("Анти-D е насочен срещу D антигена, не срещу левкоцити.","Anti-D targets the D antigen, not leukocytes."),
   L("Вярно: пентамерът IgM лесно свързва две клетки, а мономерът IgG е твърде малък в солена среда.","Correct: the IgM pentamer bridges two cells easily, while the IgG monomer is too small in saline."),
   L("IgM не лизира пряко — разкъсването идва от комплемента.","IgM does not lyse directly — rupture comes from complement.")],
  expl:L("Затова анти-D се открива с Coombs тест, не с директна аглутинация.","Hence anti-D is detected with the Coombs test, not direct agglutination.")},
 {q:L("ABO-несъвместима трансфузия причинява предимно:","An ABO-incompatible transfusion mainly causes:"),
  opts:[L("Бавна извънсъдова хемолиза в слезката","Slow extravascular haemolysis in the spleen"),L("Образуване на тромби без хемолиза","Thrombus formation without haemolysis"),L("Само лека алергична реакция","Only a mild allergic reaction"),L("Остра вътресъдова хемолиза с комплемент, свободен Hb и риск от ОБН","Acute intravascular haemolysis with complement, free Hb and AKI risk")],a:3,lvl:"U",stg:5,
  why:[L("Извънсъдовата хемолиза е типична за IgG (анти-D), не за острата ABO реакция.","Extravascular haemolysis is typical of IgG (anti-D), not the acute ABO reaction."),
   L("Води хемолиза; може и ДИК, но не само тромби.","Haemolysis dominates; DIC may follow, but not thrombi alone."),
   L("Реакцията е животозастрашаваща, не само алергична.","The reaction is life-threatening, not merely allergic."),
   L("Вярно: IgM + комплемент → МАК → вътресъдова хемолиза, а свободният Hb уврежда бъбреците.","Correct: IgM + complement → MAC → intravascular haemolysis, and free Hb injures the kidneys.")],
  expl:L("Симптоми: треска, болки в кръста, тъмна урина, хипотония, ОБН.","Symptoms: fever, loin pain, dark urine, hypotension, AKI.")},
 {q:L("Защо анти-D антителата не са „естествени“ като анти-A/анти-B?","Why is anti-D not „natural“ like anti-A/anti-B?"),
  opts:[L("Анти-D (IgG) се образува едва след контакт на D⁻ човек с D⁺ еритроцити","Anti-D (IgG) forms only after a D⁻ person contacts D⁺ red cells"),L("D антигенът не е имуногенен","The D antigen is not immunogenic"),L("Анти-D е IgM и изчезва бързо","Anti-D is IgM and disappears quickly"),L("Всички хора имат анти-D по рождение","Everyone has anti-D from birth")],a:0,lvl:"U",stg:3,
  why:[L("Вярно: D⁻ човек няма анти-D без предишен контакт; появява се след трансфузия или бременност.","Correct: a D⁻ person has no anti-D without prior contact; it appears after transfusion or pregnancy."),
   L("D е силно имуногенен — точно затова сенсибилизира.","D is strongly immunogenic — that is exactly why it sensitises."),
   L("Анти-D е траен IgG, а не бързопреходен IgM.","Anti-D is a persistent IgG, not a short-lived IgM."),
   L("D⁻ прави анти-D само след експозиция, а D⁺ — не.","D⁻ people make anti-D only after exposure; D⁺ people do not.")],
  expl:L("Затова първата D⁺ кръв у D⁻ реципиент често минава, но го сенсибилизира за следващата.","Hence the first D⁺ blood in a D⁻ recipient often passes but sensitises them for the next.")},
 {q:L("Rh⁻ жена, втора бременност с Rh⁺ плод, без профилактика. Какво застрашава плода?","Rh⁻ woman, second pregnancy with an Rh⁺ fetus, no prophylaxis. What threatens the fetus?"),
  opts:[L("Майчините анти-D IgG преминават плацентата и разрушават феталните еритроцити → ХБН","Maternal anti-D IgG cross the placenta and destroy fetal red cells → HDN"),L("ABO несъвместимостта винаги е по-тежка","ABO incompatibility is always more severe"),L("Феталните клетки атакуват майката","The fetal cells attack the mother"),L("Нищо — Rh не минава през плацентата","Nothing — Rh does not cross the placenta")],a:0,lvl:"A",stg:5,
  why:[L("Вярно: сенсибилизирана отпреди, майката има анти-D IgG → фетална анемия, жълтеница, hydrops.","Correct: already sensitised, the mother has anti-D IgG → fetal anaemia, jaundice, hydrops."),
   L("ABO несъвместимостта при бременност обикновено е по-лека от Rh.","ABO incompatibility in pregnancy is usually milder than Rh."),
   L("Антителата са майчини и са насочени срещу плода, не обратно.","The antibodies are maternal, directed at the fetus, not the reverse."),
   L("IgG (но не IgM) преминава плацентата — затова анти-D е опасен.","IgG (but not IgM) crosses the placenta — that is why anti-D is dangerous.")],
  expl:L("Профилактика: анти-D (RhoGAM) ≈28 с.г. и до 72 h след раждането.","Prophylaxis: anti-D (RhoGAM) at ~28 weeks and within 72 h of delivery.")},
 {q:L("Жена с умора: Hb 9 g/dL, MCV 68 fL, MCH 20 pg, RDW 18 %. Най-вероятна анемия?","Tired woman: Hb 9 g/dL, MCV 68 fL, MCH 20 pg, RDW 18%. Most likely anaemia?"),
  opts:[L("Хемолитична","Haemolytic"),L("Нормоцитна от остра кръвозагуба","Normocytic from acute blood loss"),L("Микроцитна хипохромна — желязодефицитна","Microcytic hypochromic — iron deficiency"),L("Макроцитна (B12/фолат)","Macrocytic (B12/folate)")],a:2,lvl:"A",stg:6,
  why:[L("Хемолизата е нормоцитна с високи ретикулоцити и билирубин.","Haemolysis is normocytic with high reticulocytes and bilirubin."),
   L("Острата кръвозагуба е нормоцитна (нормален MCV).","Acute blood loss is normocytic (normal MCV)."),
   L("Вярно: нисък MCV и MCH = малки бледи клетки; желязодефицит, а високият RDW = анизоцитоза.","Correct: low MCV and MCH = small pale cells; iron deficiency, high RDW = anisocytosis."),
   L("B12/фолатният дефицит дава висок MCV (>100), не нисък.","B12/folate deficiency gives a high MCV (>100), not low.")],
  expl:L("Потвърждава се с нисък феритин.","Confirmed by low ferritin.")},
 {q:L("Пациент с MCV 118 fL, RBC 2,3·10¹²/L, ниски ретикулоцити. Коя причина пасва?","Patient with MCV 118 fL, RBC 2.3·10¹²/L, low reticulocytes. Which cause fits?"),
  opts:[L("Железен дефицит","Iron deficiency"),L("Таласемия","Thalassaemia"),L("Остра хеморагия","Acute haemorrhage"),L("Дефицит на витамин B12 или фолат","Vitamin B12 or folate deficiency")],a:3,lvl:"A",stg:6,
  why:[L("Железният дефицит дава микроцитоза (нисък MCV), не макроцитоза.","Iron deficiency gives microcytosis (low MCV), not macrocytosis."),
   L("Таласемията е изразено микроцитна.","Thalassaemia is markedly microcytic."),
   L("Острата хеморагия е нормоцитна с високи ретикулоцити.","Acute haemorrhage is normocytic with high reticulocytes."),
   L("Вярно: B12/фолат нарушава ДНК синтеза → големи клетки и неефективна еритропоеза (ниски ретикулоцити).","Correct: B12/folate impairs DNA synthesis → large cells and ineffective erythropoiesis (low reticulocytes).")],
  expl:L("Макроцитоза + ниски ретикулоцити = мегалобластна анемия.","Macrocytosis plus low reticulocytes = megaloblastic anaemia.")},
 {q:L("15 min след началото на трансфузия: треска, болка в кръста, тъмна урина, хипотония. Причина и находки?","15 min after a transfusion starts: fever, loin pain, dark urine, hypotension. Cause and findings?"),
  opts:[L("Алергия; еозинофили","Allergy; eosinophils"),L("Остра ABO-несъвместима реакция; свободен Hb ↑, хаптоглобин ↓, индиректен билирубин ↑","Acute ABO-incompatible reaction; free Hb ↑, haptoglobin ↓, indirect bilirubin ↑"),L("Претоварване с обем; оток","Volume overload; oedema"),L("Фебрилна негемолитична реакция; без хемолиза","Febrile non-haemolytic reaction; no haemolysis")],a:1,lvl:"A",stg:5,
  why:[L("Алергията дава уртикария/бронхоспазъм, не хемоглобинурия.","Allergy gives urticaria/bronchospasm, not haemoglobinuria."),
   L("Вярно: вътресъдовата хемолиза освобождава Hb, изчерпва хаптоглобина и вдига индиректния билирубин.","Correct: intravascular haemolysis releases Hb, depletes haptoglobin and raises indirect bilirubin."),
   L("Обемното претоварване дава задух и оток, не хемоглобинурия.","Volume overload gives dyspnoea and oedema, not haemoglobinuria."),
   L("Фебрилната негемолитична реакция е само температура, без хемолиза.","A febrile non-haemolytic reaction is fever only, without haemolysis.")],
  expl:L("Спри трансфузията, поддържай диурезата, провери за грешка в пробата.","Stop the transfusion, maintain urine output, check for a sample error.")},
 {q:L("Защо се прави кръстосана проба дори при еднаква ABO/Rh група?","Why cross-match even when ABO/Rh groups match?"),
  opts:[L("Задължително е само за плазма","It is required only for plasma"),L("За да се измери MCV","To measure MCV"),L("За да улови антитела срещу по-редки антигени и грешки в типизирането","To catch antibodies to rarer antigens and typing errors"),L("За да се провери Hb на донора","To check the donor's Hb")],a:2,lvl:"U",stg:4,
  why:[L("Прави се за еритроцитна маса, не само за плазма.","It is done for red cells, not only plasma."),
   L("MCV е показател от ПКК и няма връзка с пробата.","MCV is a CBC index, unrelated to the test."),
   L("Вярно: донорски клетки + серум на реципиента хваща анти-Kell, анти-Duffy и човешки грешки.","Correct: donor cells + recipient serum catch anti-Kell, anti-Duffy and human error."),
   L("Кръстосаната проба не измерва Hb, а търси аглутинация.","The cross-match does not measure Hb; it looks for agglutination.")],
  expl:L("Аглутинация = несъвместимост, дори при съвпадащи ABO/Rh.","Agglutination = incompatibility, even when ABO/Rh match.")},
 {q:L("Защо за плазма универсалният донор е AB, а не 0?","Why is the universal plasma donor AB, not 0?"),
  opts:[L("Плазмата няма антитела изобщо","Plasma has no antibodies at all"),L("AB плазмата има най-много антитела","AB plasma has the most antibodies"),L("AB плазмата няма анти-A и анти-B, затова не атакува антигените на реципиента","AB plasma has no anti-A or anti-B, so it does not attack the recipient's antigens"),L("0 плазмата е безопасна за всички","0 plasma is safe for everyone")],a:2,lvl:"U",stg:7,
  why:[L("Плазмата носи антителата (аглутинините) — те са рискът.","Plasma carries the antibodies (agglutinins) — these are the risk."),
   L("Обратното е вярно: AB плазмата няма ABO антитела.","The opposite is true: AB plasma has no ABO antibodies."),
   L("Вярно: при плазма атакуват антителата на донора; AB няма, значи е безопасна за всеки.","Correct: in plasma the donor's antibodies attack; AB has none, so it is safe for anyone."),
   L("0 плазмата носи анти-A и анти-B — атакува A, B и AB реципиенти.","0 plasma carries anti-A and anti-B — it attacks A, B and AB recipients.")],
  expl:L("За еритроцити е огледално: там универсален донор е 0⁻ (без антигени).","For red cells it is mirrored: there the universal donor is 0⁻ (no antigens).")},
];
const EXP=[
 {q:L("Пусни „ABO несъвместимост (A→0)“. Какъв е механизмът?","Run „ABO incompatibility (A→0)“. What is the mechanism?"),
  opts:[L("Извънсъдова хемолиза, нисък свободен Hb","Extravascular haemolysis, low free Hb"),L("Вътресъдова хемолиза: свободен Hb ↑↑, билирубин ↑, риск ОБН","Intravascular haemolysis: free Hb ↑↑, bilirubin ↑, AKI risk"),L("Без хемолиза","No haemolysis")],a:1,set:{"pre": "aboinc"},
  expl:L("IgM анти-A + комплемент: свободен Hb ≈1350 mg/dL, билирубин ≈4,2, аглутинация ≈94 %.","IgM anti-A + complement: free Hb ≈1350 mg/dL, bilirubin ≈4.2, agglutination ≈94%.")},
 {q:L("Пусни „Rh сенсибилизация / ХБН“. Сравни с ABO реакцията.","Run „Rh sensitisation / HDN“. Compare with the ABO reaction."),
  opts:[L("Висок свободен Hb като при ABO","High free Hb as in ABO"),L("Извънсъдова: билирубин ↑, но свободен Hb ≈0","Extravascular: bilirubin ↑, but free Hb ≈0"),L("Няма хемолиза","No haemolysis")],a:1,set:{"pre": "rhhdn"},
  expl:L("IgG анти-D → слезка: хемолиза ≈80 %, билирубин ≈3,8, но свободен Hb почти 0.","IgG anti-D → spleen: ≈80% haemolysis, bilirubin ≈3.8, but free Hb near 0.")},
 {q:L("Пусни „Желязодефицитна анемия“. Какви са индексите?","Run „Iron-deficiency anaemia“. What are the indices?"),
  opts:[L("MCV ≈67, MCH ≈21 — микроцитна хипохромна","MCV ≈67, MCH ≈21 — microcytic hypochromic"),L("MCV ≈118 — макроцитна","MCV ≈118 — macrocytic"),L("Нормални индекси","Normal indices")],a:0,set:{"pre": "iron"},
  expl:L("Hct 29, RBC 4,3 → MCV 67 fL; MCH 21 pg; MCHC 31 g/dL; RDW 18 %.","Hct 29, RBC 4.3 → MCV 67 fL; MCH 21 pg; MCHC 31 g/dL; RDW 18%.")},
 {q:L("Пусни „B12/фолатен дефицит“. Какъв е MCV?","Run „B12/folate deficiency“. What is the MCV?"),
  opts:[L("Нисък (<80)","Low (<80)"),L("Висок ≈117 fL — макроцитна","High ≈117 fL — macrocytic"),L("Нормален 90","Normal 90")],a:1,set:{"pre": "b12"},
  expl:L("RBC 2,3, Hct 27 → MCV 117 fL; ниски ретикулоцити (неефективна еритропоеза).","RBC 2.3, Hct 27 → MCV 117 fL; low reticulocytes (ineffective erythropoiesis).")},
];
const gl=[
 {t:L("Аглутинация","Agglutination"),re:"аглутинаци[а-я]*",d:L("Слепване на еритроцитите в решетка от антитяло, свързващо съседни клетки.","Red cells clumped into a lattice by antibody bridging neighbouring cells.")},
 {t:L("Аглутиноген (антиген A/B/D)","Agglutinogen (antigen A/B/D)"),re:"аглутиноген[а-я]*|антиген[а-я]*",d:L("Повърхностният антиген на еритроцита: A/B (захари) и D (Rh белтък).","The red-cell surface antigen: A/B (sugars) and D (Rh protein).")},
 {t:L("Аглутинин (анти-A/анти-B)","Agglutinin (anti-A/anti-B)"),re:"аглутинин[а-я]*",d:L("Плазмено антитяло срещу липсващ антиген; анти-A/анти-B са IgM.","Plasma antibody against a missing antigen; anti-A/anti-B are IgM.")},
 {t:L("Rh (D) фактор","Rh (D) factor"),re:"Rh|резус[а-я]*|фактор D|D антиген[а-я]*",d:L("Силно имуногенен белтъчен антиген; анти-D е IgG след сенсибилизация.","Strongly immunogenic protein; anti-D is IgG, after sensitisation.")},
 {t:L("Универсален донор","Universal donor"),re:"универсал[а-я]* донор[а-я]*|универсал[а-я]* реципиент[а-я]*",d:L("0⁻ за еритроцити (без антигени); AB за плазма (без антитела).","0⁻ for red cells (no antigens); AB for plasma (no antibodies).")},
 {t:L("Кръстосана проба (Coombs)","Cross-match (Coombs)"),re:"кръстосан[а-я]* проб[а-я]*|cross.?match|Coombs|антиглобулин[а-я]*",d:L("Донорски клетки + серум на реципиента; аглутинация = несъвместимост.","Donor cells + recipient serum; agglutination = incompatibility.")},
 {t:L("Хемолитична трансфузионна реакция","Haemolytic transfusion reaction"),re:"хемолитичн[а-я]* трансфузи[а-я]*|трансфузионн[а-я]* реакци[а-я]*",d:L("ABO: IgM + комплемент → вътресъдова хемолиза, свободен Hb, ОБН.","ABO: IgM + complement → intravascular haemolysis, free Hb, AKI.")},
 {t:L("Хемолитична болест на новороденото","Haemolytic disease of the newborn"),re:"хемолитичн[а-я]* болест[а-я]*|ХБН|еритробластоз[а-я]*",d:L("Майчини анти-D IgG разрушават D⁺ фетални еритроцити → анемия и жълтеница.","Maternal anti-D IgG destroy D⁺ fetal red cells → anaemia and jaundice.")},
 {t:L("Анти-D профилактика","Anti-D prophylaxis"),re:"анти-?D профилактик[а-я]*|RhoGAM|Rh имуноглобулин[а-я]*",d:L("Анти-D имуноглобулин на D⁻ майка предотвратява сенсибилизацията срещу D.","Anti-D immunoglobulin for a D⁻ mother prevents sensitisation to D.")},
 {t:"MCV / MCH / MCHC",re:"MCV|MCHC?|среден обем|средн[а-я]* .*хемоглобин",d:L("Еритроцитни индекси: обем (fL), съдържание (pg) и концентрация (g/dL) на Hb.","Red-cell indices: volume (fL), content (pg) and concentration (g/dL) of Hb.")},
 {t:L("Ретикулоцити","Reticulocytes"),re:"ретикулоцит[а-я]*",d:L("Млади еритроцити; високи при регенерация, ниски при дефицити.","Young red cells; high in regeneration, low in deficiencies.")},
];
/*GEN:END*/

  function view(main) {
    HID = HID0(); reset(Object.assign(M.params0(), { Vtx: 300 }));
    const cfg = {
      key: ID, h2: L("Кръвни групи и хематологични показатели", "Blood groups and haematological indices"),
      lead: L("Плочката определя донорната група; таблицата показва кой донор е съвместим с кой реципиент. При несъвместимост антителата на реципиента аглутинират и хемолизират донорните клетки, а еритроцитограмата и пълната кръвна картина дават MCV, MCH и MCHC.", "The slide types the donor group; the table shows which donor suits which recipient. If incompatible, the recipient's antibodies agglutinate and haemolyse the donor cells, while the red-cell histogram and blood count give MCV, MCH and MCHC."),
      ch: 591, cw: 640, speed: 0.6, dtmax: 0.2, hmax: TMAX, recdt: 0.1, sl: SL.map(o => Object.assign({}, o, o.unit ? { unit: T_(o.unit) } : {})), pre: PRE, exp: EXP,
      ev: Object.fromEntries(Object.entries(EV).map(([k, v]) => [k, { l: v.l ? T_(v.l) : "", f: v.f }])),
      init: p => reset(p),
      step(s, p, dt) { if (!(dt > 0)) return; S.p = full(p); S.s = Object.assign(s, M.step(s, S.p, dt)); S.t += dt; while (S.h.length <= S.t / 0.1 && S.h.length <= TMAX * 10) S.h.push(sample()); },
      rec: () => [S.t, M.derived(S.s, S.p).hemoPct],
      calc: () => null, stats: () => stats(), note: () => note(), draw, plots: [],
      legend: `<span><i style="background:${C.hemo}"></i>${T_(L("хемолиза, еритроцити", "haemolysis, red cells"))}</span><span><i style="background:${C.fhb}"></i>${T_(L("свободен Hb, анти-A", "free Hb, anti-A"))}</span><span><i style="background:${C.aB}"></i>${T_(L("анти-B, аглутинация", "anti-B, agglutination"))}</span><span><i style="background:${C.aD}"></i>${T_(L("анти-D", "anti-D"))}</span><span><i style="background:${C.bili}"></i>${T_(L("билирубин", "bilirubin"))}</span>`
    };
    mkSim(main, cfg);
    Object.keys(EV).forEach(k => { if (EV[k].l) return; const b = main.querySelector('[data-ev="' + k + '"]'); if (b) b.remove(); });   // скритите бутони (пресети)
    const card = main.querySelector(".card");
    if (!(window.SEC3D && SEC3D[ID]) || !card) return;
    const box = document.createElement("div");
    box.innerHTML = typeof wrap3D === "function" ? wrap3D("w3" + ID, innerWidth <= 700 ? Math.min(460, Math.round(innerHeight * 0.62)) : 460) : `<div id="w3${ID}" style="height:460px"></div>`;
    const w3 = box.firstElementChild; card.parentNode.insertBefore(w3, card);
    const get = () => Object.assign({}, S.s, M.derived(S.s, S.p), { p: S.p, t: S.t });
    try { const stop = SEC3D[ID].mount(w3, get); if (typeof stop === "function") (window.__cleanups = window.__cleanups || []).push(stop); } catch (e) { console.error(e); }
  }
  if (typeof STAGES !== "undefined") delete STAGES[ID];
  zRegister(ID, { name: L("Кръвни групи и хематологични показатели", "Blood groups and haematological indices"), view, tests, exp: EXP, gl, en: EN });
})();
