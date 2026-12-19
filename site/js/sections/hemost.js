/* ===== hemost: хемостаза и коагулационна каскада (надградена тема) =====
   Спецификация: design/topics/hemost/spec.json. Източник: Guyton & Hall гл. 37; Hoffman & Monroe (клетъчен модел).
   Скритите параметри без плъзгач (фактори II, V, VII, IX–XII, AT, PC, TFPI, хепарин, Leiden, vWF, тромбоцитна функция) се държат в HID;
   пресетите, експериментите и бутоните ev ги задават и рестартират раната. */
(function () {
  "use strict";
  const ID = "hemost";
// Хемостаза и коагулационна каскада — референтен модел (spec: design/topics/hemost/spec.json).
// Време: СЕКУНДИ след нараняване. Чист JS, без DOM. Клетъчен модел на коагулацията (Hoffman & Monroe; G&H гл. 37).
// Активностите на факторите са в % от нормата (норма 100). Тромбинът (IIa) се интегрира безразмерно (Th)
// и се докладва в nM чрез TU; фибринът — като дял от наличния фибриноген (fb = fbg/3 г/л) → % и g/L.
// Автокаталитичен (праг) взрив: малко тромбин от TF–VIIa → активира V, VIII, XI и тромбоцитите → теназа (IXa·VIIIa)
// и протромбиназа (Xa·Va) на тромбоцитната PS-мембрана (S) → тромбинов изблик; AT(+хепарин), APC и TFPI го спират.
// Лаборатория (PT/INR, aPTT, TT) се смята чрез вътрешни симулации с реагент (mode) и норма за референт.
// Числа и съотношения: G&H 14 изд. гл. 37 (PT 12 s, aPTT 30 s, TT ~16 s, BT ~2–9 min, фибриноген 2–4 g/L,
// тромбоцити 150–400×10⁹/L; тромбинов пик ~300–400 nM в тест за генерация на тромбин). Кинетиката е учебна (качествена).
(window.__M=window.__M||{})["hemost"]=(function(){
const TU=46;          // nM на единица безразмерен тромбин (нормален пик ≈350 nM)
const SUB=0.05;       // вътрешна стъпка (s) за стабилна интеграция
const clot=(s,p)=>{const fb=Math.max(0.01,p.fbg/3),plt=p.plt;
  return Math.min(1, 0.35*Math.min(1,s.plug)/Math.min(1,Math.max(0.05,plt/250))*Math.min(1,plt/150)*(p.pf/100)
    + 0.65*Math.min(1,s.Ffrac/Math.max(0.3,Math.min(1,fb)))*Math.min(1,fb*1.6));};
const M={
params0:()=>({tf:1,plt:250,pf:100,vwf:100,fbg:3,tpa:100,
  f2:100,f5:100,f7:100,f8:100,f9:100,f10:100,f11:100,f12:100,
  at:100,pc:100,tfpi:100,hep:0,leiden:0}),
init:(p)=>({t:0,IXa:0,Xa:0,Th:0,Ffrac:0,Pls:0,APC:0,plug:0,X13:0,spasm:0,loss:0,Thpk:0,tc:-1}),
// производни (nM/s за IXa,Xa,Th; дял/s за останалите); mode: null=рана, "pt","aptt","tt"=лаб. реагент
der(s,p,mode){const a=k=>p[k]/100;
  const at=a("at")*(1+p.hep*9);                               // хепарин ×10 антитромбин
  const plt=Math.min(1.3,p.plt/250), fb=p.fbg/3;
  const S=mode?1:0.12+0.88*s.plug;                            // PS-мембрана за теназа/протромбиназа
  const tfpi=1/(1+(p.tfpi/100)*1.2*s.Xa);                     // TFPI гаси TF–VIIa–Xa
  const ext=(mode==="aptt"||mode==="tt")?0:(mode==="pt"?6:p.tf)*a("f7")*Math.exp(-s.t/(mode?400:60))*tfpi;
  const contact=mode==="aptt"?0.004*a("f12"):(mode?0:0.0004*a("f12"));
  const apc=1/(1+4*s.APC);
  const V8=a("f8")*(0.3+0.7*Math.min(1,a("vwf")))*(0.04+s.Th/(s.Th+0.04))*apc; // VIIIa (тромбин-активиран, ↓ от APC); vWF носи и пази VIII в плазмата
  const V5=a("f5")*s.Th/(s.Th+0.02)*(p.leiden?1/(1+0.4*s.APC):apc); // Va (Лайден: резистентен на APC)
  const dir=mode==="pt"?0.25:0.02;                            // PT: TF–VIIa активира X директно (не зависи от VIII/IX)
  const d={};
  d.IXa=a("f9")*(0.012*ext+(contact+0.06*s.Th)*a("f11"))-0.06*at*s.IXa;
  d.Xa =a("f10")*(dir*ext+2.2*s.IXa*V8*S)-0.12*at*s.Xa;       // теназа IXa·VIIIa (+ директно от TF–VIIa в PT)
  d.Th =a("f2")*(0.9*s.Xa*(0.04+V5)*S)-0.07*at*s.Th;          // протромбиназа Xa·Va → тромбин
  d.Ffrac=0.6*s.Th*s.Th/(s.Th*s.Th+1)*(fb>0?(fb-s.Ffrac):0)-0.05*s.Pls*s.Ffrac*(1-0.95*s.X13);
  d.X13=0.04*s.Th*(1-s.X13);                                  // XIIIa омрежва (пази от лизис)
  d.Pls=0.0007*a("tpa")*s.Ffrac*(1+2*Math.max(0,a("tpa")-1))-0.004*s.Pls;
  d.APC=0.03*a("pc")*s.Th-0.003*s.APC;                        // тромбин–тромбомодулин → протеин C
  d.plug=mode?0:(0.012*a("vwf")*p.tf+0.25*s.Th)*plt*a("pf")*(Math.min(1,plt*1.1)-s.plug);
  d.spasm=mode?0:(0.5*p.tf*(0.4+0.6*s.Th/(s.Th+0.3)))*(1-s.spasm)-0.03*s.spasm; // ендотелин/TXA₂
  return d;},
step(s,p,dt,mode){const n=Math.max(1,Math.ceil(dt/SUB)),h=dt/n;
  for(let i=0;i<n;i++){const d=M.der(s,p,mode);for(const k in d)s[k]=Math.max(0,s[k]+d[k]*h);
    s.t+=h; if(s.Th>s.Thpk)s.Thpk=s.Th;
    const c=clot(s,p); if(s.tc<0&&c>0.5)s.tc=s.t;
    if(!mode)s.loss+=p.tf*(1-c)*(1-c)*(1-0.5*s.spasm)*h*0.6;}
  return s;},
// вътрешна симулация за лабораторен тест: връща времето (s) до поява на фибрин
raw(p,mode){let s=M.init(p);const N=Math.ceil(240/0.1),thr=0.15*Math.min(1,p.fbg/3)+0.02;
  for(let i=0;i<N;i++){M.step(s,p,0.1,mode);if(s.Ffrac>thr)return s.t;}return 240;},
_ref:null,_lab:{},
labs(p){const key=[p.f2,p.f5,p.f7,p.f8,p.f9,p.f10,p.f11,p.f12,p.fbg,p.at,p.hep,p.vwf,p.plt,p.pf,p.leiden,p.tfpi].join(",");
  if(M._lab[key])return M._lab[key];
  if(!M._ref){const n=M.params0();M._ref={pt:M.raw(n,"pt"),aptt:M.raw(n,"aptt"),tt:M.raw(n,"tt")};}
  // aPTT: реагентът и уредът компресират закъснението (тежка хемофилия ≈ 3× контролата; уредът спира на 180 s)
  const pt=12*M.raw(p,"pt")/M._ref.pt, aptt=Math.min(180,30*Math.pow(M.raw(p,"aptt")/M._ref.aptt,0.55));
  // TT: под ≈1,8 g/L фибриноген съсирекът в епруветката закъснява (хипо-/афибриногенемия)
  const tt=16*M.raw(p,"tt")/M._ref.tt*(1+p.hep*5)*Math.pow(Math.max(1,1.8/Math.max(0.1,p.fbg)),0.9);
  const pltf=Math.min(1,p.plt/200), vw=Math.min(1,p.vwf/100*0.9+0.1);
  const bt=Math.min(30, 2.5/Math.pow(Math.max(0.03,pltf*(p.pf/100)*vw),0.9)); // min (норма ≈2–9)
  const r={pt,inr:Math.pow(pt/12,1.15),aptt,tt,bt};
  return M._lab[key]=r;},
derived(s,p){const L=M.labs(p),fb=p.fbg/3;
  return {
    IIa:s.Th*TU, Tpeak:s.Thpk*TU, Xa:s.Xa, IXa:s.IXa, APCa:s.APC,
    fibPct:Math.min(100,100*s.Ffrac/Math.max(1e-6,fb)), fibGL:s.Ffrac*3,
    plugPct:100*Math.min(1,s.plug), spasmPct:100*s.spasm, X13Pct:100*s.X13,
    plsPct:100*Math.min(1,s.Pls), ddimer:100*Math.min(1,s.Pls*(0.4+0.6*s.X13)),
    clotStr:100*clot(s,p), clotTime:(s.tc<0?NaN:s.tc), loss:s.loss,
    PT:L.pt, INR:L.inr, aPTT:L.aptt, TT:L.tt, BT:L.bt,
    ATact:p.at*(1+p.hep*9)};}
};
return M;})();

  const M = window.__M[ID];
  if (typeof zRegister !== "function") return;                           // в Node спираме тук
  const T_ = x => (window.T ? window.T(x) : x), EN = (window.__EN = window.__EN || {}), L = (bg, en) => { if (en) EN[bg] = en; return bg; };
  const U = x => L(x, x);
  const f = (v, d) => (Number.isFinite(v) ? (typeof fmt === "function" ? fmt(v, d) : v.toFixed(d)) : "—").replace("-", "−");
  const cl = (x, a, b) => Math.max(a, Math.min(b, x));
  const C = { th: "#e03131", fb: "#4dabf7", pg: "#e8590c", sp: "#9c36b5", pl: "#868e96" };

  const HID0 = () => ({});
  let HID = HID0();
  const S = (window.__S = window.__S || {})[ID] = { p: M.params0(), s: null, t: 0, h: [] };
  const KEYS = ["tf", "plt", "f8", "fbg", "tpa"];
  const full = p => { const o = M.params0(); KEYS.forEach(k => { if (p[k] != null) o[k] = p[k]; }); Object.assign(o, HID); return o; };
  const reset = p => { S.p = full(p); S.s = M.init(S.p); S.t = 0; S.h = []; return S.s; };
  // скрити параметри: задаваме ги и рестартираме раната
  const setHid = (h, s, p) => { HID = Object.assign(HID0(), h); S.p = full(p); Object.assign(s, M.init(S.p)); S.t = 0; S.h = []; };
  const hidEv = h => ({ l: "", f: (s, p) => setHid(h, s, p) });
  const HP = { norm: {}, hemA: {}, warf: { f2: 40, f7: 30, f9: 40, f10: 40, pc: 40 }, hep: { hep: 1 }, thr: {} };
  const EV = {
    wound: { l: L("Нова рана", "New wound"), f: (s, p) => setHid(HID, s, p) },
    leiden: { l: L("Фактор V Leiden (вкл./изкл.)", "Factor V Leiden (on/off)"), f: (s, p) => setHid(Object.assign({}, HID, { leiden: HID.leiden ? 0 : 1 }), s, p) }
  };
  Object.keys(HP).forEach(k => { EV["p_" + k] = hidEv(HP[k]); });
  const PRE = {
    norm: { n: L("Норма", "Normal"), set: {}, ev: "p_norm", info: L("Пик на тромбина ≈357 nM, съсирек ≈19 s; PT 12, INR 1,0, aPTT 30, TT 16 s, BT 2,5 min; спазъм 87 %, тапа 100 %, фибрин 79 %.", "Thrombin peak ≈357 nM, clot ≈19 s; PT 12, INR 1.0, aPTT 30, TT 16 s, BT 2.5 min; spasm 87%, plug 100%, fibrin 79%.") },
    hemA: { n: L("Хемофилия A (VIII 2 %)", "Haemophilia A (VIII 2%)"), set: { f8: 2 }, ev: "p_hemA", info: L("Без VIIIa теназата спира: изблик почти няма (пик ≈34 nM). aPTT ≈99 s; PT и време на кървене са нормални.", "Without VIIIa the tenase stalls: almost no burst (peak ≈34 nM). aPTT ≈99 s; PT and bleeding time are normal.") },
    warf: { n: L("Варфарин (витамин K ↓)", "Warfarin (vitamin K ↓)"), set: {}, ev: "p_warf", info: L("↓ II, VII, IX, X (и протеин C): PT/INR расте пръв (PT ≈38 s, INR ≈3,8); aPTT също. Контрол по INR.", "↓ II, VII, IX, X (and protein C): PT/INR rises first (PT ≈38 s, INR ≈3.8); aPTT too. Monitored by INR.") },
    hep: { n: L("Хепарин", "Heparin"), set: {}, ev: "p_hep", info: L("Антитромбин ×10: тромбинът и Xa се инактивират, съсирек не се образува. aPTT ≈130 s, TT ≈96 s.", "Antithrombin ×10: thrombin and Xa are inactivated, no clot forms. aPTT ≈130 s, TT ≈96 s.") },
    thr: { n: L("Тромбоцитопения (25×10⁹/L)", "Thrombocytopenia (25×10⁹/L)"), set: { plt: 25 }, ev: "p_thr", info: L("Малка тапа (≈10 %), слаба PS-мембрана → по-малко тромбин. Време на кървене ≈16 min, голяма кръвозагуба; PT и aPTT са нормални.", "Small plug (≈10%), poor PS membrane → less thrombin. Bleeding time ≈16 min, large loss; PT and aPTT are normal.") }
  };
  const SL = [
    { k: "tf", label: L("Размер на раната", "Wound size"), min: 0.3, max: 3, step: 0.1, value: 1, d: 1, unit: U("×"), hint: L("експозиция на тъканен фактор и колаген", "tissue factor and collagen exposure") },
    { k: "plt", label: L("Тромбоцити", "Platelets"), min: 5, max: 450, step: 5, value: 250, unit: U("×10⁹/L"), hint: L("норма 150–400", "normal 150–400") },
    { k: "f8", label: L("Фактор VIII", "Factor VIII"), min: 0, max: 150, step: 2, value: 100, unit: U("%"), hint: L("хемофилия A: <5 %", "haemophilia A: <5%") },
    { k: "fbg", label: L("Фибриноген", "Fibrinogen"), min: 0.3, max: 6, step: 0.1, value: 3, d: 1, unit: U("g/L"), hint: L("норма 2–4", "normal 2–4") },
    { k: "tpa", label: L("Фибринолиза (tPA)", "Fibrinolysis (tPA)"), min: 20, max: 500, step: 10, value: 100, unit: U("%"), hint: L("тъканен плазминогенов активатор", "tissue plasminogen activator") }
  ];
  const TX = {
    ttl: L("Тромбин IIa (nM) във времето", "Thrombin IIa (nM) over time"), nor: L("норма", "normal"),
    fb: L("фибрин", "fibrin"), pg: L("тапа", "plug"), sp: L("спазъм", "spasm"), pl: L("плазмин", "plasmin"), th: L("тромбин", "thrombin"),
    pct: L("тънки линии: % от максимума", "thin lines: % of maximum"), s: L("време след раната, s", "time after injury, s"),
    ph1: L("иницииране", "initiation"), ph2: L("изблик", "burst"), ph3: L("спад", "decline"),
    lab: L("Лабораторен лист", "Lab sheet"), ref: L("норма", "ref."),
    cs: L("Сила на съсирека", "Clot strength"), dd: L("D-димери (лизис)", "D-dimers (lysis)"), ls: L("Кръвозагуба", "Blood loss"),
    ct: L("време до съсирек", "time to clot"), none: L("няма съсирек", "no clot"), wait: L("още няма", "not yet")
  };
  const LAB = [
    { k: "PT", n: L("PT (протромбиново време)", "PT (prothrombin time)"), u: "s", lo: 11, hi: 13.5, d: 1 },
    { k: "INR", n: L("INR", "INR"), u: "", lo: 0.9, hi: 1.2, d: 1 },
    { k: "aPTT", n: L("aPTT", "aPTT"), u: "s", lo: 25, hi: 35, d: 0 },
    { k: "TT", n: L("TT (тромбиново време)", "TT (thrombin time)"), u: "s", lo: 14, hi: 19, d: 0 },
    { k: "BT", n: L("Време на кървене", "Bleeding time"), u: "min", lo: 2, hi: 9, d: 1 }
  ];
  const P0 = M.params0();
  let REF = null;
  const refCurve = () => { if (REF) return REF; const s = M.init(P0), a = []; for (let i = 0; i <= 240; i++) { a.push(s.Th * 46); M.step(s, P0, 1); } return REF = a; };
  const sample = () => { const d = M.derived(S.s, S.p); return [d.IIa, d.fibPct, d.plugPct, d.spasmPct, d.plsPct]; };
  const TMAX = 240;

  function draw(g, pp, R, t) {
    const P = S.p, s = S.s, d = M.derived(s, P), F = "Commissioner, sans-serif", W = 640, H = 450;
    g.fillStyle = "#16181c"; g.fillRect(0, 0, W, H); g.textBaseline = "alphabetic"; g.textAlign = "left";
    const txt = (str, x, y, sz, col, w, al) => { g.font = (w || 400) + " " + sz + "px " + F; g.fillStyle = col || "rgba(255,255,255,.85)"; g.textAlign = al || "left"; g.fillText(str, x, y); g.textAlign = "left"; };
    const dim = "rgba(255,255,255,.6)", ttl = "rgba(255,255,255,.85)";
    const X0 = 44, XW = 360, Y0 = 34, PH = 236;
    const hist = S.h, cur = sample();
    const hs = hist.concat([cur]);
    const ymax = Math.max(400, Math.ceil(Math.max(d.Tpeak, 1) / 100) * 100);
    const Xv = v => X0 + cl(v, 0, TMAX) / TMAX * XW, Yn = v => Y0 + PH - cl(v, 0, ymax) / ymax * PH, Yp = v => Y0 + PH - cl(v, 0, 100) / 100 * PH;
    g.fillStyle = "rgba(255,255,255,.05)"; g.fillRect(X0, Y0, XW, PH); g.strokeStyle = "rgba(255,255,255,.2)"; g.lineWidth = 1; g.strokeRect(X0, Y0, XW, PH);
    txt(T_(TX.ttl), X0, Y0 - 12, 11, ttl, 600);
    for (let i = 0; i <= 4; i++) { const v = ymax * i / 4; g.fillStyle = "rgba(255,255,255,.1)"; g.fillRect(X0, Yn(v), XW, 1); txt(f(v, 0), X0 - 4, Yn(v) + 3.5, 9.5, dim, 400, "right"); }
    [0, 60, 120, 180, 240].forEach(v => { g.fillStyle = "rgba(255,255,255,.1)"; g.fillRect(Xv(v), Y0, 1, PH); txt(f(v, 0), Xv(v), Y0 + PH + 12, 9.5, dim, 400, "center"); });
    txt(T_(TX.s), X0 + XW / 2, Y0 + PH + 25, 10, dim, 400, "center");
    const line = (arr, idx, ys, col, lw, dash) => { g.strokeStyle = col; g.lineWidth = lw; g.setLineDash(dash || []); g.beginPath();
      arr.forEach((r, i) => { const v = idx < 0 ? r : r[idx]; i ? g.lineTo(Xv(i), ys(v)) : g.moveTo(Xv(i), ys(v)); }); g.stroke(); g.setLineDash([]); };
    g.save(); g.beginPath(); g.rect(X0, Y0, XW, PH); g.clip();
    line(refCurve(), -1, Yn, "rgba(255,255,255,.4)", 1.4, [4, 3]);
    if (hs.length > 1) { [[3, C.sp], [2, C.pg], [1, C.fb], [4, C.pl]].forEach(a => line(hs, a[0], Yp, a[1], 1.1)); line(hs, 0, Yn, C.th, 2.8); }
    g.restore();
    if (hist.length) { const x = Xv(S.t); g.fillStyle = "rgba(255,255,255,.35)"; g.fillRect(x, Y0, 1, PH); }
    // фази: иницииране → изблик → спад (по текущия ход)
    let t1 = hist.findIndex(r => r[0] > 8), tp = 0, mx = 0; hist.forEach((r, i) => { if (r[0] > mx) { mx = r[0]; tp = i; } });
    if (t1 >= 0 && mx > 30) {
      g.fillStyle = "rgba(255,255,255,.35)"; [[0, t1, TX.ph1], [t1, tp + 1, TX.ph2], [tp + 1, hist.length, TX.ph3]].forEach(r => {
        if ((r[1] - r[0]) * XW / TMAX < 56) return; txt(T_(r[2]), Xv((r[0] + r[1]) / 2), Y0 + 12, 10, dim, 600, "center"); g.fillRect(Xv(r[0]), Y0 + 17, 1, 5); });
    } else if (hist.length > 3) txt(T_(TX.ph1), Xv(Math.min(hist.length, 200) / 2), Y0 + 12, 10, dim, 600, "center");
    txt(T_(TX.pct), X0 + XW, Y0 - 12, 9.5, dim, 400, "right");
    // легенда
    const lg = [[TX.th, C.th, 0], [TX.nor, "rgba(255,255,255,.6)", 1], [TX.fb, C.fb, 0], [TX.pg, C.pg, 0], [TX.sp, C.sp, 0], [TX.pl, C.pl, 0]];
    lg.forEach((r, i) => { const x = X0 + (i % 3) * 122, y = Y0 + PH + 42 + Math.floor(i / 3) * 14;
      g.strokeStyle = r[1]; g.lineWidth = 2; g.setLineDash(r[2] ? [3, 3] : []); g.beginPath(); g.moveTo(x, y - 3.5); g.lineTo(x + 16, y - 3.5); g.stroke(); g.setLineDash([]); txt(T_(r[0]), x + 21, y, 10, dim); });
    // сила на съсирека и D-димери
    const bar = (y, lab, v, col, val) => { txt(T_(lab), X0, y - 4, 10.5, dim); txt(val, X0 + XW, y - 4, 11, "#fff", 700, "right");
      g.fillStyle = "rgba(255,255,255,.1)"; g.fillRect(X0, y, XW, 12); g.fillStyle = col; g.fillRect(X0, y, XW * cl(v / 100, 0, 1), 12); };
    bar(Y0 + PH + 82, TX.cs, d.clotStr, C.fb, f(d.clotStr, 0) + " %");
    bar(Y0 + PH + 112, TX.dd, d.ddimer, C.pl, f(d.ddimer, 0) + " " + T_(L("отн.", "a.u.")));
    const ctv = Number.isFinite(d.clotTime) ? f(d.clotTime, 0) + " s" : (S.t >= 60 ? T_(TX.none) : T_(TX.wait));
    txt(T_(TX.ct) + ": " + ctv, X0, 442, 11, Number.isFinite(d.clotTime) || S.t < 60 ? "#fff" : C.th, 700);
    // лабораторен лист
    const RX = 428, RW = 200;
    txt(T_(TX.lab), RX, Y0 - 12, 11, ttl, 600);
    LAB.forEach((r, i) => { const y = Y0 + 4 + i * 50, v = d[r.k], out = v < r.lo || v > r.hi, col = out ? C.th : "#fff", mx2 = r.hi * 3;
      txt(T_(r.n), RX, y + 8, 10.5, dim);
      txt(f(v, r.d) + (r.u ? " " + r.u : "") + (out ? (v > r.hi ? " ↑" : " ↓") : ""), RX + RW, y + 24, 12, col, 700, "right");
      g.fillStyle = "rgba(255,255,255,.1)"; g.fillRect(RX, y + 28, RW, 7);
      g.fillStyle = "rgba(77,171,247,.45)"; g.fillRect(RX + RW * r.lo / mx2, y + 28, RW * (r.hi - r.lo) / mx2, 7);
      g.fillStyle = col; g.fillRect(RX + RW * cl(v / mx2, 0, 1) - 1.5, y + 25, 3, 13);
      txt(T_(TX.ref) + " " + f(r.lo, r.d) + "–" + f(r.hi, r.d) + (r.u ? " " + r.u : ""), RX, y + 24, 9.5, dim); });
    const ly = Y0 + 4 + 5 * 50 + 8;
    txt(T_(TX.ls), RX, ly + 4, 10.5, dim); txt(f(d.loss, 0), RX + RW, ly + 4, 11, "#fff", 700, "right");
    g.fillStyle = "rgba(255,255,255,.1)"; g.fillRect(RX, ly + 10, RW, 10); g.fillStyle = C.th; g.fillRect(RX, ly + 10, RW * cl(d.loss / 60, 0, 1), 10);
  }
  function stats() {
    const P = S.p, d = M.derived(S.s, P), au = T_(L("отн.", "a.u."));
    return [[L("Пик на тромбина", "Thrombin peak"), f(d.Tpeak, 0) + " nM"],
      [L("Време до съсирек", "Time to clot"), Number.isFinite(d.clotTime) ? f(d.clotTime, 0) + " s" : (S.t >= 60 ? T_(TX.none) : T_(TX.wait))],
      [L("PT / INR", "PT / INR"), f(d.PT, 1) + " s / " + f(d.INR, 1)], [L("aPTT", "aPTT"), f(d.aPTT, 0) + " s"], [L("Тромбиново време TT", "Thrombin time TT"), f(d.TT, 0) + " s"],
      [L("Време на кървене", "Bleeding time"), f(d.BT, 1) + " min"], [L("Фибриноген", "Fibrinogen"), f(P.fbg, 1) + " g/L"],
      [L("Тромбоцити", "Platelets"), f(P.plt, 0) + " ×10⁹/L"], [L("D-димери", "D-dimers"), f(d.ddimer, 0) + " " + au], [L("Активност на антитромбина", "Antithrombin activity"), f(d.ATact, 0) + " %"]].map(x => [T_(x[0]), x[1]]);
  }
  function note() {
    const P = S.p, d = M.derived(S.s, P);
    if (P.hep) return T_(L("Хепарин усилва антитромбина ×10: тромбинът и Xa се гасят преди изблика, съсирек не се образува. aPTT и TT са рязко удължени, PT — умерено.", "Heparin boosts antithrombin ×10: thrombin and Xa are quenched before the burst and no clot forms. aPTT and TT are markedly prolonged, PT moderately."));
    if (P.f8 < 20) return T_(L("Без фактор VIII теназата (IXa·VIIIa) не работи: изблик на тромбин почти няма, aPTT е удължено, а PT и време на кървене са нормални — тапата има, но стабилен фибрин няма.", "Without factor VIII the tenase (IXa·VIIIa) fails: there is almost no thrombin burst, aPTT is prolonged while PT and bleeding time are normal — a plug forms but stable fibrin does not."));
    if (P.f7 < 60) return T_(L("Варфарин намалява II, VII, IX и X: първо се удължава PT/INR (фактор VII има най-къс живот), после и aPTT. Тромбинът е нисък и закъснял.", "Warfarin lowers II, VII, IX and X: PT/INR is prolonged first (factor VII has the shortest half-life), then aPTT. Thrombin is low and late."));
    if (P.plt < 80) return T_(L("Малко тромбоцити: тапата е малка и PS-мембраната е слаба, затова тромбинът е по-нисък, времето на кървене е дълго, а PT и aPTT са нормални.", "Few platelets: the plug is small and the PS membrane is poor, so thrombin is lower and bleeding time long, while PT and aPTT are normal."));
    if (P.leiden) return T_(L("Фактор V Leiden е резистентен на активиран протеин C: Va не се разгражда, тромбинът остава по-дълго — склонност към тромбоза.", "Factor V Leiden resists activated protein C: Va is not degraded, thrombin stays elevated longer — a tendency to thrombosis."));
    if (P.tpa > 250) return T_(L("Висок tPA: плазминът разгражда фибрина по-бързо, D-димерите растат и съсирекът отслабва.", "High tPA: plasmin breaks fibrin down faster, D-dimers rise and the clot weakens."));
    if (P.fbg < 1) return T_(L("Малко фибриноген: мрежата е рядка, съсирекът е слаб въпреки нормалния тромбин; TT се удължава.", "Low fibrinogen: the mesh is sparse and the clot weak despite normal thrombin; TT is prolonged."));
    return T_(L("Иницииране: TF–VIIa дава малко тромбин; той активира V, VIII, XI и тромбоцитите, теназата и протромбиназата на PS-мембраната взривяват тромбина (пик ≈350 nM). Фибринът и тапата затварят раната, ATIII, TFPI и протеин C гасят процеса.", "Initiation: TF–VIIa yields a little thrombin; it activates V, VIII, XI and platelets, and tenase and prothrombinase on the PS membrane burst thrombin (peak ≈350 nM). Fibrin and the plug seal the wound; ATIII, TFPI and protein C switch it off."));
  }

  /*GEN:BEGIN*/
const tests=[
 {q:L("Кои са трите стъпки на тромбоцитната тапа по ред?","The three steps of the platelet plug, in order?"),
  opts:[L("Адхезия → агрегация → лизис","Adhesion → aggregation → lysis"),L("Агрегация → адхезия → секреция","Aggregation → adhesion → secretion"),L("Секреция → агрегация → адхезия","Secretion → aggregation → adhesion"),L("Адхезия → активиране (секреция) → агрегация","Adhesion → activation (secretion) → aggregation")],a:3,lvl:"R",stg:3,
  why:[L("Лизисът е по-късен етап, не част от тапата.","Lysis is a later stage, not part of the plug."),
   L("Агрегацията не е първа — първо адхезия към колагена.","Aggregation is not first — adhesion to collagen comes first."),
   L("Секрецията идва след адхезията.","Secretion follows adhesion."),
   L("Вярно: адхезия (vWF–GPIb) → секреция (ADP, TXA₂) → агрегация (GPIIb/IIIa).","Correct: adhesion (vWF–GPIb) → secretion (ADP, TXA₂) → aggregation (GPIIb/IIIa).")],
  expl:L("Полепване по колагена, секреция, после свързване чрез GPIIb/IIIa.","Stick to collagen, secrete, then bind via GPIIb/IIIa.")},
 {q:L("Кой е крайният ензим, който реже фибриногена до фибрин?","Which final enzyme cleaves fibrinogen to fibrin?"),
  opts:[L("Фактор XIIa","Factor XIIa"),L("Плазмин","Plasmin"),L("Тромбин (IIa)","Thrombin (IIa)"),L("Фактор Xa","Factor Xa")],a:2,lvl:"R",stg:6,
  why:[L("XIIa е в началото на контактния път.","XIIa is at the start of the contact path."),
   L("Плазминът разгражда фибрина, не го образува.","Plasmin degrades fibrin, not forms it."),
   L("Вярно: тромбинът (IIa) превръща фибриногена във фибрин и активира XIII.","Correct: thrombin (IIa) converts fibrinogen to fibrin and activates XIII."),
   L("Xa прави тромбин, но не реже фибриногена.","Xa makes thrombin but does not cleave fibrinogen.")],
  expl:L("Тромбинът е централен: фибрин + активира V, VIII, XI, XIII, тромбоцити.","Thrombin is central: fibrin plus V, VIII, XI, XIII and platelets.")},
 {q:L("Кой йон е задължителен за теназата и протромбиназата на мембраната?","Which ion is required for membrane tenase and prothrombinase?"),
  opts:["Na⁺","K⁺","Cl⁻","Ca²⁺"],a:3,lvl:"R",stg:5,
  why:[L("Na⁺ не е кофактор в каскадата.","Na⁺ is not a cofactor."),
   L("K⁺ не участва в комплексите.","K⁺ has no role in the complexes."),
   L("Cl⁻ не е нужен за комплексите.","Cl⁻ is not required."),
   L("Вярно: Ca²⁺ свързва факторите за фосфолипидната PS-мембрана.","Correct: Ca²⁺ binds the factors to the phospholipid PS membrane.")],
  expl:L("Затова цитратът (хелатор на Ca²⁺) спира съсирването в епруветката.","So citrate (Ca²⁺ chelator) stops clotting in the tube.")},
 {q:L("Защо хемофилия A удължава aPTT, но не PT и не времето на кървене?","Why does haemophilia A prolong aPTT but not PT or bleeding time?"),
  opts:[L("VIII е във външния път","VIII is in the extrinsic pathway"),L("VIII е във вътрешния път; тромбоцитите са нормални","VIII is in the intrinsic pathway; platelets are normal"),L("VIII засяга само фибриногена","VIII affects only fibrinogen"),L("VIII е нужен за адхезията","VIII is needed for adhesion")],a:1,lvl:"U",stg:5,
  why:[L("VIII не е във външния път — PT остава нормален.","VIII is not extrinsic — PT stays normal."),
   L("Вярно: VIII е кофактор на теназата (вътрешен път) → aPTT ↑; тапата е нормална.","Correct: VIII is the tenase cofactor (intrinsic) → aPTT ↑; the plug is normal."),
   L("VIII действа върху теназата, не върху фибриногена.","VIII acts on tenase, not fibrinogen."),
   L("Адхезията зависи от vWF и GPIb.","Adhesion depends on vWF and GPIb.")],
  expl:L("aPTT мери вътрешния път; PT — външния; BT — тромбоцитите.","aPTT tests intrinsic; PT extrinsic; BT platelets.")},
 {q:L("Пациент на варфарин. Кой тест контролира дозата и защо се променя пръв?","A patient on warfarin. Which test monitors the dose and changes first?"),
  opts:[L("aPTT, защото VIII е най-кратък","aPTT, because VIII is shortest"),L("PT/INR, защото фактор VII има най-кратък полуживот","PT/INR, because factor VII has the shortest half-life"),L("Броят тромбоцити","Platelet count"),L("Времето на кървене","Bleeding time")],a:1,lvl:"U",stg:4,
  why:[L("aPTT не е основен за варфарин.","aPTT is not the primary warfarin test."),
   L("Вярно: варфарин ↓ II, VII, IX, X; VII (най-кратък t½) пада пръв → PT/INR.","Correct: warfarin ↓ II, VII, IX, X; VII (shortest t½) falls first → PT/INR."),
   L("Варфаринът не променя броя тромбоцити.","Warfarin does not change the platelet count."),
   L("BT отразява тромбоцитите, не тези фактори.","BT reflects platelets, not these factors.")],
  expl:L("VII (най-кратък t½) пада пръв; INR нормализира PT между лаборатории (2–3).","VII (shortest t½) falls first; INR standardises PT (2–3).")},
 {q:L("Защо дефицитът на фактор XII удължава aPTT, но пациентът не кърви?","Why does factor XII deficiency prolong aPTT yet not cause bleeding?"),
  opts:[L("aPTT е грешен тест","aPTT is the wrong test"),L("XII не участва в коагулацията","XII has no role in coagulation"),L("XII е заменен от тромбоцитите","XII is replaced by platelets"),L("In vivo каскадата тръгва от тъканния фактор, а XI се активира и от тромбина","In vivo the cascade starts from tissue factor, and XI is also activated by thrombin")],a:3,lvl:"U",stg:4,
  why:[L("aPTT е коректен, но контактният път не е критичен in vivo.","aPTT is correct, but the contact path is not critical in vivo."),
   L("XII участва in vitro, затова aPTT ↑.","XII acts in vitro, so aPTT ↑."),
   L("Тромбоцитите не заместват XII.","Platelets do not replace XII."),
   L("Вярно: in vivo стартът е TF–VIIa, а тромбинът активира XI → XII не е нужен.","Correct: in vivo the start is TF–VIIa and thrombin activates XI → XII is not needed.")],
  expl:L("Лабораторният тест не винаги отразява риска от кървене.","A lab test does not always reflect bleeding risk.")},
 {q:L("Защо при болест на фон Вилебранд са удължени и BT, и (често) aPTT?","Why does von Willebrand disease prolong both BT and (often) aPTT?"),
  opts:[L("vWF носи тромбоцитите към колагена И пренася/пази фактор VIII","vWF carries platelets to collagen AND transports/protects factor VIII"),L("vWF засяга само тромбоцитите","vWF affects only platelets"),L("vWF разгражда фибрина","vWF degrades fibrin"),L("vWF е същото като фактор VIII","vWF is the same as factor VIII")],a:0,lvl:"A",stg:3,
  why:[L("Вярно: без vWF адхезията страда (BT ↑) и VIII пада → aPTT леко ↑.","Correct: without vWF adhesion fails (BT ↑) and VIII falls → aPTT mildly ↑."),
   L("vWF има двойна роля, не само тромбоцитна.","vWF has a dual role, not only platelet."),
   L("Фибрина разгражда плазминът.","Plasmin degrades fibrin."),
   L("vWF и VIII са различни молекули.","vWF and VIII are different molecules.")],
  expl:L("vWD прилича хем на тромбоцитен, хем на лек коагулационен дефект.","vWD looks both platelet-like and mildly coagulation-like.")},
 {q:L("Пациент с petechiae и BT 16 min, но нормални PT и aPTT. Най-вероятна причина?","A patient with petechiae and BT 16 min but normal PT and aPTT. Most likely cause?"),
  opts:[L("Варфарин","Warfarin"),L("Хемофилия A","Haemophilia A"),L("Дефицит на фактор XII","Factor XII deficiency"),L("Тромбоцитопения","Thrombocytopenia")],a:3,lvl:"A",stg:3,
  why:[L("Варфаринът удължава PT/INR, което тук е нормално.","Warfarin prolongs PT/INR, normal here."),
   L("Хемофилия A дава ↑ aPTT, не петехии с нормален aPTT.","Haemophilia A gives ↑ aPTT, not petechiae with a normal aPTT."),
   L("Дефицитът на XII удължава aPTT без кървене.","Factor XII deficiency prolongs aPTT without bleeding."),
   L("Вярно: ниските тромбоцити удължават BT и дават петехии; коаг. тестове норма.","Correct: low platelets prolong BT and cause petechiae; coagulation tests normal.")],
  expl:L("Петехии + ↑ BT при нормални PT/aPTT = тромбоцитен проблем.","Petechiae + long BT with normal PT/aPTT = a platelet problem.")},
 {q:L("Защо фактор V Лайден повишава риска от тромбоза?","Why does factor V Leiden raise thrombosis risk?"),
  opts:[L("Мутиралият Va не се разгражда от активирания протеин C → тромбинът продължава","Mutant Va resists activated protein C → thrombin keeps going"),L("Блокира антитромбина","It blocks antithrombin"),L("Усилва фибринолизата","It boosts fibrinolysis"),L("Прави повече фактор V","It makes more factor V")],a:0,lvl:"A",stg:5,
  why:[L("Вярно: Va е резистентен на APC → по-висок и продължителен тромбинов пик.","Correct: Va resists APC → a higher, sustained thrombin peak."),
   L("Лайден не действа върху антитромбина.","Leiden does not act on antithrombin."),
   L("Фибринолизата не е усилена — рискът е протромботичен.","Fibrinolysis is not boosted — the risk is prothrombotic."),
   L("Лайден не увеличава количеството V.","Leiden does not raise the amount of V.")],
  expl:L("APC-резистентност: загубена е естествена спирачка на тромбина.","APC resistance: a natural brake on thrombin is lost.")},
 {q:L("При ДИК (сепсис) защо едновременно има микротромби и кървене?","In DIC (sepsis) why are there both microthrombi and bleeding?"),
  opts:[L("Разпиляно съсирване изчерпва факторите, фибриногена и тромбоцитите; плазминът е повишен (↑ D-димери)","Widespread clotting consumes factors, fibrinogen and platelets; plasmin is raised (↑ D-dimers)"),L("Само липса на тромбоцити","Only lack of platelets"),L("Само излишък на витамин K","Only excess vitamin K"),L("Чист дефект на тромбоцитната функция","Pure platelet-function defect")],a:0,lvl:"A",stg:7,
  why:[L("Вярно: системното съсирване консумира факторите/тромбоцитите → кървене; D-димери ↑.","Correct: systemic clotting consumes factors/platelets → bleeding; D-dimers ↑."),
   L("Не е само тромбоцитите — консумират се и факторите.","Not only platelets — factors are consumed too."),
   L("Излишък на витамин K не причинява ДИК.","Excess vitamin K does not cause DIC."),
   L("ДИК не е изолиран тромбоцитен дефект.","DIC is not an isolated platelet defect.")],
  expl:L("Консумативна коагулопатия: ↓ фибриноген/тромбоцити, ↑ PT/aPTT, ↑ D-димери.","Consumptive coagulopathy: ↓ fibrinogen/platelets, ↑ PT/aPTT, ↑ D-dimers.")},
 {q:L("С какво се разтваря съсирекът след заздравяване и какъв маркер остава?","What dissolves the clot after healing, and which marker remains?"),
  opts:[L("Тромбин; фибриноген","Thrombin; fibrinogen"),L("Фактор XIII; Ca²⁺","Factor XIII; Ca²⁺"),L("Плазмин (от tPA); D-димери","Plasmin (from tPA); D-dimers"),L("Антитромбин; протамин","Antithrombin; protamine")],a:2,lvl:"A",stg:7,
  why:[L("Тромбинът образува съсирека, не го разтваря.","Thrombin forms the clot, not dissolves it."),
   L("XIII омрежва фибрина, не го разгражда.","XIII cross-links fibrin, not degrades it."),
   L("Вярно: tPA прави плазмин, който реже омрежения фибрин до D-димери.","Correct: tPA makes plasmin, which cuts cross-linked fibrin to D-dimers."),
   L("Антитромбинът спира тромбина, не лизира фибрина.","Antithrombin stops thrombin, not lyses fibrin.")],
  expl:L("D-димерите растат при ДВТ/белодробна емболия и при ДИК.","D-dimers rise in DVT/PE and in DIC.")},
 {q:L("Защо съдовият спазъм е първата и най-бърза реакция при малък съд?","Why is vascular spasm the first and fastest response in a small vessel?"),
  opts:[L("Защото разтваря тромбоцитите","Because it dissolves platelets"),L("Защото активира фактор XII","Because it activates factor XII"),L("Намалява потока и загубата и сближава стените за тапата — за секунди","It cuts flow and loss and brings the walls close for the plug — within seconds"),L("Защото прави фибрин","Because it makes fibrin")],a:2,lvl:"U",stg:2,
  why:[L("Спазъмът не разтваря тромбоцитите, а им помага.","Spasm does not dissolve platelets, it helps them."),
   L("Активирането на XII не е цел на спазъма.","Activating XII is not the aim of spasm."),
   L("Вярно: вазоконстрикцията свива съда мигом и помага на тапата.","Correct: vasoconstriction narrows the vessel at once and aids the plug."),
   L("Спазъмът не образува фибрин — това е по-късен етап.","Spasm does not form fibrin — that is later.")],
  expl:L("В малките съдове спазъмът сам почти спира кървенето за секунди.","In small vessels spasm alone nearly stops bleeding within seconds.")},
];
const EXP=[
 {q:L("Избери хемофилия A. Кой лабораторен тест е удължен?","Select haemophilia A. Which lab test is prolonged?"),
  opts:["PT/INR","aPTT",L("Времето на кървене","Bleeding time"),L("Нито един","None")],a:1,set:{"pre": "hemA"},
  expl:L("VIII е вътрешен → aPTT ↑; тромбоцитите норма (BT), PT норма.","VIII is intrinsic → aPTT ↑; platelets normal (BT), PT normal.")},
 {q:L("Пациент на варфарин. Кой тест контролира дозата?","A patient on warfarin. Which test controls the dose?"),
  opts:["aPTT","PT/INR",L("Броят на тромбоцитите","Platelet count"),L("Времето на кървене","Bleeding time")],a:1,set:{"pre": "warf"},
  expl:L("↓ витамин K-зависими фактори; VII пада пръв → PT/INR.","↓ vitamin-K factors; VII falls first → PT/INR.")},
 {q:L("Задай функция на тромбоцитите 25 % (аспирин). Какво се променя?","Set platelet function to 25% (aspirin). What changes?"),
  opts:[L("PT се удължава","PT prolongs"),L("aPTT се удължава","aPTT prolongs"),L("Удължава се BT; PT/aPTT са нормални","BT prolongs; PT/aPTT normal"),L("Нищо","Nothing")],a:2,set:{"pre": "norm", "sl": {"pf": 25}},
  expl:L("Аспиринът блокира TXA₂ → BT ↑; факторите не са засегнати.","Aspirin blocks TXA₂ → BT ↑; factors unaffected.")},
 {q:L("Включи хепарин. Кои тестове се удължават най-много?","Turn on heparin. Which tests prolong the most?"),
  opts:[L("Само PT","Only PT"),L("aPTT и TT (тромбиново време)","aPTT and TT (thrombin time)"),L("Само времето на кървене","Only bleeding time"),L("Нито един","None")],a:1,set:{"pre": "hep"},
  expl:L("Антитромбин ↑ инактивира тромбина и Xa; aPTT и TT силно ↑.","Antithrombin ↑ inactivates thrombin and Xa; aPTT and TT ↑↑.")},
 {q:L("Качи tPA на 500 % (тромболиза). Какво става с фибрина?","Raise tPA to 500% (thrombolysis). What happens to fibrin?"),
  opts:[L("Фибринът расте","Fibrin grows"),L("Фибринът се лизира, D-димерите скачат","Fibrin is lysed, D-dimers jump"),L("Нищо не се променя","Nothing changes"),L("Тромбинът изчезва","Thrombin disappears")],a:1,set:{"pre": "norm", "sl": {"tpa": 500}},
  expl:L("Плазминът реже фибрина до D-димери; съсирекът се разтваря.","Plasmin cuts fibrin to D-dimers; the clot dissolves.")},
];
const gl=[
 {t:L("Хемостаза","Haemostasis"),re:"хемостаз[а-я]*",d:L("Спиране на кръвоизлив: спазъм, тапа, коагулация, ретракция, фибринолиза.","Stopping bleeding: spasm, plug, coagulation, retraction, fibrinolysis.")},
 {t:L("Фактор на фон Вилебранд (vWF)","Von Willebrand factor (vWF)"),re:"фон ?вилебранд|vwf",d:L("Мост между GPIb и колагена; пренася и пази фактор VIII.","Bridge between GPIb and collagen; carries and protects factor VIII.")},
 {t:"GPIIb/IIIa",re:"gpiib|gp ?iib|iib/iiia",d:L("Тромбоцитен рецептор, свързващ фибриноген между тромбоцитите (агрегация).","Platelet receptor binding fibrinogen between platelets (aggregation).")},
 {t:L("Тъканен фактор (TF)","Tissue factor (TF)"),re:"тъканен фактор|тъканния фактор",d:L("Белтък извън съда; с VIIa стартира коагулацията (външен път).","Protein outside the vessel; with VIIa starts coagulation (extrinsic).")},
 {t:L("Теназа","Tenase"),re:"теназ[а-я]*",d:L("Комплекс IXa–VIIIa на мембрана с Ca²⁺; активира фактор X.","IXa–VIIIa complex on a Ca²⁺ membrane; activates factor X.")},
 {t:L("Протромбиназа","Prothrombinase"),re:"протромбиназ[а-я]*",d:L("Комплекс Xa–Va на мембрана с Ca²⁺; прави тромбин от протромбина.","Xa–Va complex on a Ca²⁺ membrane; makes thrombin from prothrombin.")},
 {t:L("Тромбин (IIa)","Thrombin (IIa)"),re:"тромбин[а-я]*",d:L("Централният ензим: прави фибрин, активира V, VIII, XI, XIII, тромбоцити.","Central enzyme: makes fibrin, activates V, VIII, XI, XIII, platelets.")},
 {t:L("Фибрин и фактор XIII","Fibrin and factor XIII"),re:"фибрин[а-я]*|фактор ?xiii",d:L("Тромбинът реже фибриногена до фибрин; XIIIa го омрежва.","Thrombin cleaves fibrinogen to fibrin; XIIIa cross-links it.")},
 {t:L("Антитромбин","Antithrombin"),re:"антитромбин[а-я]*",d:L("Инхибитор на тромбина и Xa; хепаринът го усилва ~1000 пъти.","Inhibitor of thrombin and Xa; heparin enhances it ~1000-fold.")},
 {t:L("Протеин C и S","Protein C and S"),re:"протеин ?c|протеин ?s",d:L("APC (от тромбин-тромбомодулин) разгражда Va и VIIIa — спирачка.","APC (from thrombin–thrombomodulin) degrades Va and VIIIa — a brake.")},
 {t:L("Фибринолиза (плазмин, tPA)","Fibrinolysis (plasmin, tPA)"),re:"фибринолиз[а-я]*|плазмин[а-я]*|tpa",d:L("tPA прави плазмин, който разгражда фибрина до D-димери.","tPA makes plasmin, which breaks fibrin into D-dimers.")},
 {t:L("PT/INR и aPTT","PT/INR and aPTT"),re:"pt/inr|протромбиново|aptt|парциално тромбопластиново",d:L("PT/INR мери външния път (варфарин), aPTT — вътрешния (хепарин).","PT/INR tests the extrinsic path (warfarin); aPTT the intrinsic (heparin).")},
];
/*GEN:END*/

  // експериментите: скритите параметри (pf и др.) отиват в ev, видимите — в sl
  const EXPV = EXP.map((e, i) => { const sl = {}, hid = {}; Object.entries(e.set.sl || {}).forEach(([k, v]) => (KEYS.includes(k) ? sl : hid)[k] = v);
    const o = { pre: e.set.pre, sl }; if (Object.keys(hid).length) { EV["x" + i] = hidEv(hid); o.ev = "x" + i; } return Object.assign({}, e, { set: o }); });

  function view(main) {
    HID = HID0(); reset(M.params0());
    const cfg = {
      key: ID, h2: L("Хемостаза и коагулационна каскада", "Haemostasis and the coagulation cascade"),
      lead: L("Рана в малък съд: съдов спазъм, тромбоцитна тапа, после каскада на факторите. Малко тромбин от TF–VIIa се усилва до изблик на PS-мембраната, фибринът укрепва тапата, а ATIII, протеин C и плазминът я ограничават.", "A wound in a small vessel: vascular spasm, platelet plug, then the factor cascade. A little thrombin from TF–VIIa is amplified into a burst on the PS membrane, fibrin strengthens the plug, and ATIII, protein C and plasmin limit it."),
      ch: 450, cw: 640, speed: 6, dtmax: 0.5, hmax: 240, recdt: 1, sl: SL.map(o => Object.assign({}, o, o.unit ? { unit: T_(o.unit) } : {})), pre: PRE, exp: EXPV,
      ev: Object.fromEntries(Object.entries(EV).map(([k, v]) => [k, { l: v.l ? T_(v.l) : "", f: v.f }])),
      init: p => reset(p),
      step(s, p, dt) { if (!(dt > 0)) return; S.p = full(p); S.s = M.step(s, S.p, dt); S.t = S.s.t; while (S.h.length <= S.t && S.h.length <= TMAX) S.h.push(sample()); },
      rec: () => [S.t, M.derived(S.s, S.p).IIa],
      calc: () => null, stats: () => stats(), note: () => note(), draw, plots: [],
      legend: `<span><i style="background:${C.th}"></i>${T_(L("тромбин IIa", "thrombin IIa"))}</span><span><i style="background:${C.fb}"></i>${T_(L("фибрин", "fibrin"))}</span><span><i style="background:${C.pg}"></i>${T_(L("тромбоцитна тапа", "platelet plug"))}</span><span><i style="background:${C.sp}"></i>${T_(L("съдов спазъм", "vascular spasm"))}</span><span><i style="background:${C.pl}"></i>${T_(L("плазмин, D-димери", "plasmin, D-dimers"))}</span>`
    };
    mkSim(main, cfg);
    Object.keys(EV).forEach(k => { if (EV[k].l) return; const b = main.querySelector('[data-ev="' + k + '"]'); if (b) b.remove(); });   // скритите бутони (пресети/експерименти) — само за mkSim
    const card = main.querySelector(".card");
    if (!(window.SEC3D && SEC3D[ID]) || !card) return;
    const box = document.createElement("div");
    box.innerHTML = typeof wrap3D === "function" ? wrap3D("w3" + ID, innerWidth <= 700 ? Math.min(460, Math.round(innerHeight * 0.62)) : 460) : `<div id="w3${ID}" style="height:460px"></div>`;
    const w3 = box.firstElementChild; card.parentNode.insertBefore(w3, card);
    const get = () => Object.assign({}, S.s, M.derived(S.s, S.p), { p: S.p, t: S.t });
    try { const stop = SEC3D[ID].mount(w3, get); if (typeof stop === "function") (window.__cleanups = window.__cleanups || []).push(stop); } catch (e) { console.error(e); }
  }
  if (typeof STAGES !== "undefined") delete STAGES[ID];
  zRegister(ID, { name: L("Хемостаза и коагулационна каскада", "Haemostasis and the coagulation cascade"), view, tests, exp: EXPV, gl, en: EN });
})();
