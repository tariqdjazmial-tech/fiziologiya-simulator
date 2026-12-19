/* ===== baro: барорефлекс и регулация на АН — модел, изглед, тест (надградена тема) =====
   Спецификация: design/topics/baro/spec.json. Източник: Guyton & Hall гл. 18, 20, 24.
   Скрити параметри без плъзгач (Rb, lapse) се държат в HID и се задават от пресета „Хипертония“ (ev). */
(function () {
  "use strict";
  const ID = "baro";
// Барорефлекс — референтен модел (spec: design/topics/baro/spec.json). Време: СЕКУНДИ (dt ≤ 0,1).
// Затворен контур: MAP = CVP + CO·TPR (Windkessel, τ = Ca·TPR ≈ 1,8 s); CO = HR·SV, където CVP е
// пресечната точка на кривата на венозното връщане (Pmsf − CVP)/RVR и кривата на Франк–Старлинг (G&H гл. 20).
// Барорецептори: каротиден синус (над сърцето с hCS cm → по-ниско налягане при изправяне; масажът добавя
// външно разтягане) и аортна дъга (сигмоида, отместена с +30 mmHg, G&H гл. 18); каротидните имат и
// чувствителност към скоростта (Pe − Pf). Пренастройка: P0 → Pf с τ ≈ 36 h; „lapse“ е времева лупа само за нея.
// NTS → CVLM ⊣ RVLM (симпатикус, τ 5 s) и NTS → n. ambiguus (вагус, τ 0,5 s). Ефектори: HR, съкратимост,
// TPR (артериоли), ненапрегнат венозен обем Vu (вени → Pmsf → преднатоварване).
// Изправяне: Vpool (кръв в краката) с τ 8 s. Кръвоизлив: loss % от Vb. G — усилване на рефлекса (0 = денервация:
// централните неврони остават на нормалния си тонус, отворен контур). Чист JS, без DOM. getState = state + derived (OUT).
(window.__M=window.__M||{})["baro"]=(function(){
const cl=(x,a,b)=>Math.max(a,Math.min(b,x)),sg=x=>1/(1+Math.exp(-x)),lg=y=>Math.log(y/(100-y));
const M={
params0:()=>({tilt:0,loss:0,mass:0,G:100,atr:0,Rb:1,lapse:1,
 Vb:5000,Csys:200,Vu0:3600,kVu:15,kVd:33,RVR:1.2,Ca:1.75,TPR0:18.4,SVmax:143,Ks:5,
 HRi:100,aS:80,aV:93.3,Fmax:100,kP:14,dAo:30,wC:0.6,kd:1.5,tF:2,
 Gs:0.032,Gv:0.045,kCh:3,dCh:40,s0:15,v0:45,tS:5,tV:0.5,Vpm:500,tPool:8,hCS:20,tRes:129600,P0n:93}),
core(s,p){
 const g=p.G/100,st=Math.sin(p.tilt*Math.PI/180);
 // барорецептори
 const Pcs=s.MAP-0.77*p.hCS*st,Pe=Pcs+p.mass;
 const fCS=Math.max(0,p.Fmax*sg((Pe-s.P0)/p.kP)+p.kd*(Pe-s.Pf));
 const fAo=p.Fmax*sg((s.MAP-s.P0-p.dAo)/p.kP);
 const fb=p.wC*fCS+(1-p.wC)*fAo,fbRef=p.wC*p.Fmax*0.5+(1-p.wC)*p.Fmax*sg(-p.dAo/p.kP);
 const e=g*(fb-fbRef);
 // хеморецептори (< 80 mmHg; аферентите им са в същите нерви → × G) и ЦНС исхемична реакция (< 60 mmHg, централна)
 const chemo=100*cl((80-s.MAP)/p.dCh,0,1),isch=100*cl((60-s.MAP)/p.dCh,0,1),xl=p.kCh*(Math.min(g,1)*chemo+isch)/100;
 // продълговат мозък (сигмоидни, наситени отговори)
 const symT=100*sg(lg(p.s0)-p.Gs*e+xl),vagT=100*sg(lg(p.v0)+p.Gv*e-xl/2),cvlm=100*sg(p.Gs*e);
 // ефектори
 const S=s.sym,v=s.vag/100*(1-p.atr/100);
 const HR=cl(p.HRi+p.aS*S/100-p.aV*v,30,200);
 const contr=(0.8+1.2*S/100)/(0.8+1.2*p.s0/100);
 const ft=S<=p.s0?0.6+0.4*S/p.s0:1+1.5*(S-p.s0)/(100-p.s0);
 const TPR=p.TPR0*p.Rb*ft;
 const Vu=S<=p.s0?p.Vu0+p.kVd*(p.s0-S):p.Vu0-p.kVu*(S-p.s0);
 const Pmsf=(p.Vb*(1-p.loss/100)-s.Vpool-Vu)/p.Csys;
 // пресечна точка: венозно връщане = помпа (Франк–Старлинг)
 const k=HR*p.SVmax*contr*cl(1-0.004*(HR-70),0.55,1.1)*cl(1-0.004*(s.MAP-93),0.6,1.2)/1000;
 const COh=c=>{const x=Math.max(0,c+4);return k*x*x/(x*x+p.Ks*p.Ks)},VR=c=>Math.max(0,(Pmsf-Math.max(c,-2))/p.RVR);
 let lo=-4,hi=40;for(let i=0;i<40;i++){const m=(lo+hi)/2;if(VR(m)>COh(m))lo=m;else hi=m}
 const CVP=(lo+hi)/2,CO=COh(CVP),SV=CO*1000/HR,PP=SV/p.Ca;
 return {Pcs,Pe,fCS,fAo,fb,symT,vagT,cvlm,HR,contr,TPR,Pmsf,CVP,CO,SV,PP,
  SBP:s.MAP+2*PP/3,DBP:s.MAP-PP/3,piezo:100*sg((Pe-s.P0)/p.kP),dPdt:(Pe-s.Pf)/p.tF,
  nts:100*fb/p.Fmax,chemo,isch,rvlm:symT,amb:vagT,MAPt:CVP+CO*TPR,tauA:p.Ca/1000*TPR*60};
},
OUT:["HR","SV","CO","TPR","CVP","Pmsf","contr","SBP","DBP","PP","Pcs","dPdt","piezo","fCS","fAo","fb","nts","cvlm","rvlm","amb","chemo","isch"],
derived(s,p){const d=M.core(s,p),o={};for(const k of M.OUT)o[k]=d[k];return o},
init(p){return {MAP:p.P0n,Pf:p.P0n,P0:p.P0n,sym:p.s0,vag:p.v0,Vpool:0}},
step(s,p,dt){const d=M.core(s,p),r=t=>1-Math.exp(-dt/t),st=Math.sin(p.tilt*Math.PI/180);
 return {MAP:s.MAP+(d.MAPt-s.MAP)*r(d.tauA),Pf:s.Pf+(d.Pe-s.Pf)*r(p.tF),
  P0:s.P0+(s.Pf-s.P0)*r(p.tRes/Math.max(1,p.lapse)),
  sym:s.sym+(d.symT-s.sym)*r(p.tS),vag:s.vag+(d.vagT-s.vag)*r(p.tV),
  Vpool:s.Vpool+(p.Vpm*st-s.Vpool)*r(p.tPool)}}};
return M})();

  const M = window.__M[ID];
  if (typeof zRegister !== "function") return;                           // в Node спираме тук
  const T_ = x => (window.T ? window.T(x) : x), EN = (window.__EN = window.__EN || {}), L = (bg, en) => { if (en) EN[bg] = en; return bg; };
  const f = (v, d) => (Number.isFinite(v) ? (typeof fmt === "function" ? fmt(v, d) : v.toFixed(d)) : "—").replace("-", "−");
  const C = { map: "#e03131", hr: "#e8590c", sym: "#e03131", vag: "#9c36b5", aff: "#4dabf7", grey: "#868e96" };

  const HID0 = () => ({ Rb: 1, lapse: 1 });
  let HID = HID0();
  const S = (window.__S = window.__S || {})[ID] = { p: M.params0(), s: null, t: 0, h: [], ha: 0 };
  const KEYS = ["tilt", "loss", "mass", "G", "atr"];
  const full = p => { const o = M.params0(); KEYS.forEach(k => { if (p[k] != null) o[k] = p[k]; }); Object.assign(o, HID); return o; };
  const reset = p => { HID = HID0(); S.p = full(p); S.s = M.init(S.p); S.t = 0; S.h = []; S.ha = 0; return S.s; };
  const EV = {
    htn: { l: "", f: () => { HID.Rb = 1.45; HID.lapse = 7200; S.p.Rb = 1.45; S.p.lapse = 7200; } }
  };
  const HIDDEN = ["htn"];
  const PRE = {
    norm: { n: L("Норма (легнал)", "Normal (supine)"), set: {}, info: L("MAP 93 (120/79), пулс 70, УО 71 mL, CO 5,0 L/min.", "MAP 93 (120/79), HR 70, SV 71 mL, CO 5.0 L/min.") },
    stand: { n: L("Изправяне (ортостаза)", "Standing up (orthostasis)"), set: { tilt: 90 }, info: L("≈500 mL в краката, синусът вижда ≈78 mmHg; пулс 70 → 90, ОПС +13 %, MAP ≈93.", "≈500 mL pools in the legs, the sinus sees ≈78 mmHg; HR 70 → 90, TPR +13%, MAP ≈93.") },
    bleed: { n: L("Кръвоизлив 20 %", "Haemorrhage 20%"), set: { loss: 20 }, info: L("−1 L: MAP ≈71 за 3 s, после ≈77; пулс ≈99, 91/71 mmHg.", "−1 L: MAP ≈71 within 3 s, then ≈77; HR ≈99, 91/71 mmHg.") },
    mass: { n: L("Масаж на каротидния синус", "Carotid sinus massage"), set: { mass: 30 }, info: L("Натискът разтяга синуса: вагус ↑, симпатикус ↓ → пулс ≈57, MAP ≈78.", "Pressure stretches the sinus: vagus ↑, sympathetic ↓ → HR ≈57, MAP ≈78.") },
    htn: { n: L("Хипертония — пренастройка", "Hypertension — resetting"), set: {}, ev: "htn", info: L("ОПС ×1,45: първо пулс ≈54; после (1 s = 2 h) P0 следва налягането → MAP ≈126, пулс 70.", "TPR ×1.45: first HR ≈54; then (1 s = 2 h) P0 follows pressure → MAP ≈126, HR 70.") }
  };
  const SL = [
    { k: "tilt", label: L("Наклон (изправяне)", "Tilt (standing up)"), min: 0, max: 90, step: 5, value: 0, unit: "°", hint: L("90° = изправен; ≈500 mL в краката", "90° = upright; ≈500 mL in the legs") },
    { k: "loss", label: L("Кръвозагуба", "Blood loss"), min: 0, max: 35, step: 5, value: 0, unit: "%", hint: L("% от 5 L кръв", "% of 5 L of blood") },
    { k: "mass", label: L("Масаж на каротидния синус", "Carotid sinus massage"), min: 0, max: 60, step: 5, value: 0, unit: "mmHg", hint: L("външен натиск върху синуса", "external pressure on the sinus") },
    { k: "G", label: L("Барорефлекс (усилване)", "Baroreflex gain"), min: 0, max: 200, step: 10, value: 100, unit: "%", hint: L("0 = денервация (отворен контур)", "0 = denervation (open loop)") },
    { k: "atr", label: L("Атропин (M₂-блок)", "Atropine (M₂ block)"), min: 0, max: 100, step: 10, value: 0, unit: "%", hint: L("блок на вагуса върху SA възела", "blocks the vagus on the SA node") }
  ];
  const TX = {
    map: L("MAP със SBP/DBP, mmHg", "MAP with SBP/DBP, mmHg"), hr: L("Пулс, /min", "Heart rate, /min"),
    tone: L("Симпатикус / вагус, %", "Sympathetic / vagal tone, %"), fr: L("Барорецептори, imp/s", "Baroreceptors, imp/s"),
    sec: L("s (последни 60 s)", "s (last 60 s)"), sy: L("симпатикус", "sympathetic"), va: L("вагус", "vagus"),
    loop: L("Контур на рефлекса", "Reflex loop"), cs: L("Синус + дъга", "Sinus + arch"), nts: "NTS", rv: "RVLM", am: L("n. ambiguus", "n. ambiguus"),
    ht: L("Сърце", "Heart"), ve: L("Съдове", "Vessels"), cv: "CVLM ⊣"
  };
  const NX = 300;

  function draw(g, p, R, t) {
    const P = S.p, s = S.s, d = M.derived(s, P), F = "Commissioner, sans-serif", W = 640, H = 450;
    g.fillStyle = "#16181c"; g.fillRect(0, 0, W, H); g.textBaseline = "alphabetic"; g.textAlign = "left";
    const txt = (str, x, y, sz, col, w, al) => { g.font = (w || 400) + " " + sz + "px " + F; g.fillStyle = col || "rgba(255,255,255,.85)"; g.textAlign = al || "left"; g.fillText(str, x, y); g.textAlign = "left"; };
    const dim = "rgba(255,255,255,.55)";
    const X0 = 40, XW = 370, h = S.h, n = h.length;
    const xo = i => X0 + XW - (n - 1 - i) / NX * XW;
    const panel = (y, ph, lo, hi, title, col, tks) => {
      g.fillStyle = "rgba(255,255,255,.05)"; g.fillRect(X0, y, XW, ph); g.strokeStyle = "rgba(255,255,255,.2)"; g.lineWidth = 1; g.strokeRect(X0, y, XW, ph);
      txt(title, X0, y - 5, 11, col, 600);
      tks.forEach(v => { const yy = y + ph - (v - lo) / (hi - lo) * ph; g.fillStyle = "rgba(255,255,255,.1)"; g.fillRect(X0, yy, XW, 1); txt(f(v, 0), X0 - 4, yy + 3.5, 9.5, dim, 400, "right"); });
    };
    const line = (k, y, ph, lo, hi, col, lw) => {
      g.save(); g.beginPath(); g.rect(X0, y, XW, ph); g.clip(); g.strokeStyle = col; g.lineWidth = lw || 1.8; g.beginPath();
      h.forEach((r, i) => { const yy = y + ph - (cl(r[k], lo, hi) - lo) / (hi - lo) * ph; i ? g.lineTo(xo(i), yy) : g.moveTo(xo(i), yy); });
      g.stroke(); g.restore();
    };
    const cl = (x, a, b) => Math.max(a, Math.min(b, x));
    // MAP + лента SBP/DBP
    let y = 28, ph = 96;
    panel(y, ph, 40, 160, T_(TX.map), C.map, [60, 90, 120, 150]);
    if (n > 1) {
      g.save(); g.beginPath(); g.rect(X0, y, XW, ph); g.clip(); g.fillStyle = "rgba(224,49,49,.2)"; g.beginPath();
      const Y = v => y + ph - (cl(v, 40, 160) - 40) / 120 * ph;
      h.forEach((r, i) => { i ? g.lineTo(xo(i), Y(r.SBP)) : g.moveTo(xo(i), Y(r.SBP)); });
      for (let i = n - 1; i >= 0; i--) g.lineTo(xo(i), Y(h[i].DBP));
      g.closePath(); g.fill(); g.restore();
    }
    line("MAP", y, ph, 40, 160, C.map, 2);
    txt(f(d.SBP, 0) + "/" + f(d.DBP, 0) + "  MAP " + f(s.MAP, 0), X0 + XW - 4, y + 13, 11.5, "#fff", 700, "right");
    y = 150; ph = 70;
    panel(y, ph, 40, 160, T_(TX.hr), C.hr, [60, 100, 140]); line("HR", y, ph, 40, 160, C.hr);
    txt(f(d.HR, 0), X0 + XW - 4, y + 13, 11.5, "#fff", 700, "right");
    y = 246; ph = 70;
    panel(y, ph, 0, 100, T_(TX.tone), "rgba(255,255,255,.8)", [0, 50, 100]); line("sym", y, ph, 0, 100, C.sym); line("vag", y, ph, 0, 100, C.vag);
    txt(T_(TX.sy) + " " + f(s.sym, 0), X0 + XW - 4, y + 13, 10.5, C.sym, 700, "right"); txt(T_(TX.va) + " " + f(s.vag, 0), X0 + XW - 4, y + 26, 10.5, C.vag, 700, "right");
    y = 342; ph = 70;
    panel(y, ph, 0, 100, T_(TX.fr), C.aff, [0, 50, 100]); line("fCS", y, ph, 0, 100, C.aff);
    txt(f(d.fCS, 0) + " imp/s", X0 + XW - 4, y + 13, 11.5, "#fff", 700, "right");
    txt(T_(TX.sec), X0 + XW, 434, 9.5, dim, 400, "right");
    // схема на контура
    const nd = { cs: [530, 70], nts: [530, 128], rv: [488, 218], am: [588, 218], ve: [488, 330], ht: [560, 330] };
    const act = { cs: d.fCS, nts: d.nts, rv: d.rvlm, am: d.amb, ve: s.sym, ht: Math.max(s.sym, s.vag) };
    const arrow = (a, b, col, v, bar) => {
      const [x1, y1] = nd[a], [x2, y2] = nd[b], dx = x2 - x1, dy = y2 - y1, L2 = Math.hypot(dx, dy), ux = dx / L2, uy = dy / L2;
      const sx = x1 + ux * 20, sy = y1 + uy * 20, ex = x2 - ux * 22, ey = y2 - uy * 22;
      g.globalAlpha = 0.25 + 0.75 * cl(v / 100, 0, 1); g.strokeStyle = col; g.fillStyle = col; g.lineWidth = 1.5 + 3 * cl(v / 100, 0, 1);
      g.beginPath(); g.moveTo(sx, sy); g.lineTo(ex, ey); g.stroke();
      if (bar) { g.beginPath(); g.moveTo(ex - uy * 8, ey + ux * 8); g.lineTo(ex + uy * 8, ey - ux * 8); g.stroke(); }
      else { g.beginPath(); g.moveTo(ex + ux * 6, ey + uy * 6); g.lineTo(ex - ux * 4 - uy * 5, ey - uy * 4 + ux * 5); g.lineTo(ex - ux * 4 + uy * 5, ey - uy * 4 - ux * 5); g.closePath(); g.fill(); }
      g.globalAlpha = 1;
    };
    txt(T_(TX.loop), 430, 14, 12, "rgba(255,255,255,.8)", 600);
    arrow("cs", "nts", C.aff, d.fCS);
    arrow("nts", "rv", C.sym, d.rvlm, true); arrow("nts", "am", C.vag, d.amb);
    arrow("rv", "ve", C.sym, s.sym); arrow("rv", "ht", C.sym, s.sym); arrow("am", "ht", C.vag, s.vag);
    const col = { cs: C.aff, nts: C.aff, rv: C.sym, am: C.vag, ve: C.sym, ht: C.hr }, lab = { cs: TX.cs, nts: TX.nts, rv: TX.rv, am: TX.am, ve: TX.ve, ht: TX.ht };
    Object.keys(nd).forEach(k => {
      const [x, yy] = nd[k], a = cl(act[k] / 100, 0, 1);
      g.fillStyle = "#22252b"; g.strokeStyle = col[k]; g.lineWidth = 1 + 2 * a; g.globalAlpha = 0.5 + 0.5 * a;
      g.beginPath(); g.arc(x, yy, 18, 0, 6.3); g.fill(); g.stroke(); g.globalAlpha = 1;
      txt(f(act[k], 0), x, yy + 4, 11, "#fff", 700, "center");
      txt(T_(lab[k]), x, yy + (k === "cs" ? -24 : 32), 10.5, k === "cs" || k === "nts" ? dim : col[k], 600, "center");
    });
    txt(T_(TX.cv), 538, 186, 9.5, dim, 400, "center");
  }
  function stats() {
    const s = S.s, P = S.p, d = M.derived(s, P);
    return [[L("MAP (средно)", "MAP (mean)"), f(s.MAP, 0) + " mmHg"], [L("SBP / DBP", "SBP / DBP"), f(d.SBP, 0) + " / " + f(d.DBP, 0) + " mmHg"],
      [L("Пулс", "Heart rate"), f(d.HR, 0) + " /min"], [L("Ударен обем / дебит", "Stroke volume / output"), f(d.SV, 0) + " mL / " + f(d.CO, 1) + " L/min"],
      [L("ОПС", "TPR"), f(d.TPR, 1) + " mmHg·min/L"], [L("ЦВН", "CVP"), f(d.CVP, 1) + " mmHg"],
      [L("Налягане в синуса", "Sinus pressure"), f(d.Pcs, 0) + " mmHg"], [L("Импулси от синуса", "Sinus impulses"), f(d.fCS, 0) + " imp/s"],
      [L("Симпатикус / вагус", "Sympathetic / vagal"), f(s.sym, 0) + " / " + f(s.vag, 0) + " %"], [L("Работна точка P0", "Set point P0"), f(s.P0, 0) + " mmHg"]].map(x => [T_(x[0]), x[1]]);
  }
  function note() {
    const s = S.s, P = S.p, d = M.derived(s, P);
    if (P.G < 5) return T_(L("Денервация: контурът е отворен — няма корекция, налягането се люлее при всяко въздействие.", "Denervation: the loop is open — no correction, pressure swings with every challenge."));
    if (P.lapse > 1) return T_(L("Пренастройка (време-лупа): работната точка P0 следва новото налягане и рефлексът го приема за норма.", "Resetting (time-lapse): the set point P0 follows the new pressure and the reflex accepts it as normal."));
    if (P.mass > 0) return T_(L("Масаж на синуса: мозъкът „мисли“, че налягането е високо — вагус ↑, симпатикус ↓, пулсът и MAP падат.", "Sinus massage: the brain “thinks” pressure is high — vagus ↑, sympathetic ↓, HR and MAP fall."));
    if (P.loss > 0) return T_(L("Кръвоизлив: налягането пада, синусът мълчи — симпатикусът расте, пулсът се ускорява, съдовете се свиват.", "Haemorrhage: pressure falls and the sinus goes quiet — sympathetic rises, HR speeds up, vessels constrict."));
    if (P.tilt > 0) return T_(L("Изправяне: кръвта слиза в краката, синусът над сърцето вижда по-ниско налягане → симпатикусът връща MAP.", "Standing: blood pools in the legs, the sinus above the heart sees lower pressure → the sympathetic system restores MAP."));
    if (P.atr > 0) return T_(L("Атропин блокира вагуса: пулсът не може да се забави, остава само симпатиковият контрол.", "Atropine blocks the vagus: HR cannot slow, only sympathetic control remains."));
    return T_(L("Покой: импулсите от синуса поддържат тонус — вагусът преобладава, MAP ≈93 mmHg.", "Rest: sinus impulses hold the tone — the vagus dominates, MAP ≈93 mmHg."));
  }
  /*GEN:BEGIN*/
const tests=[
 {q:L("Къде са артериалните барорецептори на рефлекса?","Where are the arterial baroreceptors of the reflex?"),
  opts:[L("В белодробните вени","In the pulmonary veins"),L("В камерите на сърцето","In the cardiac ventricles"),L("В бъбречните артериоли","In the renal arterioles"),L("В каротидния синус и аортната дъга","In the carotid sinus and aortic arch")],a:3,lvl:"R",stg:2,
  why:[L("В белодробните вени и предсърдията има рецептори за ниско налягане (обем), не артериални.","Pulmonary veins and atria hold low-pressure (volume) receptors, not arterial ones."),
   L("Камерите имат механорецептори, но те не са артериалните барорецептори на този рефлекс.","The ventricles have mechanoreceptors, but they are not the arterial baroreceptors of this reflex."),
   L("Юкстагломерулните клетки усещат налягане за ренина, но не са част от барорефлекса.","Juxtaglomerular cells sense pressure for renin release but are not part of the baroreflex."),
   L("Вярно: окончанията са в стената на каротидния синус и на аортната дъга.","Correct: the endings lie in the wall of the carotid sinus and the aortic arch.")],
  expl:L("Синус → Hering → IX; дъга → X; и двата → NTS.","Sinus → Hering → IX; arch → X; both → NTS.")},
 {q:L("Кое ядро поддържа тоничния симпатиков тонус към съдовете?","Which nucleus maintains tonic sympathetic tone to the vessels?"),
  opts:["RVLM","CVLM","Nucleus ambiguus","NTS"],a:0,lvl:"R",stg:4,
  why:[L("Вярно: RVLM (зона C-1) има тонично активни пресимпатикови неврони към IML.","Correct: the RVLM (C-1 area) has tonically active presympathetic neurons projecting to the IML."),
   L("CVLM е инхибиторна (GABA) и потиска RVLM.","The CVLM is inhibitory (GABA) and suppresses the RVLM."),
   L("Nucleus ambiguus съдържа вагусовите мотоневрони за сърцето.","The nucleus ambiguus holds the vagal motor neurons to the heart."),
   L("NTS получава аферентите и разпределя сигнала, но не е пресимпатиковото ядро.","The NTS receives the afferents and distributes the signal, but it is not the presympathetic nucleus.")],
  expl:L("RVLM е вазоконстрикторната зона.","The RVLM is the vasoconstrictor area.")},
 {q:L("Как разтягането на стената се превръща в импулси?","How is wall stretch converted into impulses?"),
  opts:[L("Активира GPCR, който затваря HCN","It activates a GPCR that closes HCN"),L("Отваря K⁺ канали и хиперполяризира окончанието","It opens K⁺ channels and hyperpolarises the ending"),L("Отделя NO, който дразни нерва","It releases NO, which excites the nerve"),L("Отваря катионните канали Piezo → рецепторен потенциал → АП","It opens Piezo cation channels → receptor potential → APs")],a:3,lvl:"U",stg:3,
  why:[L("Механотрансдукцията тук е йонотропна и бърза, а не през GPCR.","Transduction here is ionotropic and fast, not via a GPCR."),
   L("Хиперполяризацията би намалила импулсите, а разтягането ги увеличава.","Hyperpolarisation would reduce firing, yet stretch increases it."),
   L("NO е паракринен вазодилататор, а не преобразувател в барорецептора.","NO is a paracrine vasodilator, not the baroreceptor transducer."),
   L("Вярно: Piezo1/2 пропускат Na⁺ и Ca²⁺, деполяризират окончанието и то стреля с честота ∝ разтягането.","Correct: Piezo1/2 pass Na⁺ and Ca²⁺, depolarise the ending and it fires in proportion to stretch.")],
  expl:L("Piezo1/2 — механотрансдукторите на барорецепторите.","Piezo1/2 are the baroreceptor mechanotransducers.")},
 {q:L("Налягането расте бързо от 90 на 110 mmHg. Импулсацията спрямо същото налягане, достигнато бавно, е:","Pressure rises quickly from 90 to 110 mmHg. Compared with the same pressure reached slowly, firing is:"),
  opts:[L("По-ниска","Lower"),L("По-висока — рецепторите усещат и dP/dt","Higher — receptors also sense dP/dt"),L("Нулева поради адаптация","Zero due to adaptation"),L("Еднаква","The same")],a:1,lvl:"U",stg:3,
  why:[L("Бавното покачване не дава повече импулси; вярно е обратното.","A slow rise does not give more impulses; the opposite is true."),
   L("Вярно: при бързо покачване честотата е значително по-висока, отколкото при същото постоянно налягане.","Correct: during a fast rise firing is clearly higher than at the same steady pressure."),
   L("Адаптацията е частична и бавна, импулсите не спират.","Adaptation is partial and slow; firing does not stop."),
   L("Барорецепторите не са само статични, а реагират и на скоростта.","Baroreceptors are not purely static; they also respond to the rate of change.")],
  expl:L("Затова рефлексът е най-силен при бързи промени.","So the reflex is strongest against fast changes.")},
 {q:L("Налягането се покачва. Кой път намалява симпатиковия тонус?","Pressure rises. Which pathway lowers sympathetic tone?"),
  opts:[L("NTS → RVLM (възбуда)","NTS → RVLM (excitation)"),L("NTS → CVLM (глутамат) → GABA потиска RVLM","NTS → CVLM (glutamate) → GABA inhibits RVLM"),"CVLM → NTS → IML",L("RVLM → n. ambiguus","RVLM → nucleus ambiguus")],a:1,lvl:"U",stg:4,
  why:[L("Пряка възбуда на RVLM би усилила симпатикуса.","Direct excitation of the RVLM would increase sympathetic output."),
   L("Вярно: CVLM е инхибиторното звено — GABA-ергично потиска RVLM.","Correct: the CVLM is the inhibitory relay — it suppresses the RVLM with GABA."),
   L("Посоката е грешна: аферентите влизат в NTS, а не в CVLM.","Wrong direction: afferents enter the NTS, not the CVLM."),
   L("RVLM не управлява вагусовите неврони; тях ги възбужда NTS.","The RVLM does not drive vagal neurons; the NTS excites them.")],
  expl:L("NTS ↑ → CVLM ↑ → RVLM ↓; NTS → n. ambiguus ↑.","NTS ↑ → CVLM ↑ → RVLM ↓; NTS → nucleus ambiguus ↑.")},
 {q:L("Защо при масаж на синуса пулсът пада за под 1 s, а съпротивлението — за 5–10 s?","Why does carotid massage slow the heart within 1 s but change resistance over 5–10 s?"),
  opts:[L("Вагусът е по-дебел нерв","The vagus is a thicker nerve"),L("Симпатиковите влакна са миелинизирани","Sympathetic fibres are myelinated"),L("Атропинът забавя симпатикуса","Atropine slows the sympathetic system"),L("ACh → M₂ → Gβγ отваря GIRK пряко; NE → α₁/β₁ минава през по-бавни каскади","ACh → M₂ → Gβγ opens GIRK directly; NE → α₁/β₁ uses slower cascades")],a:3,lvl:"U",stg:5,
  why:[L("Скоростта не зависи от дебелината на нерва, а от синапса и ефектора.","Speed depends on the synapse and effector, not nerve thickness."),
   L("Постганглионарните симпатикови влакна са немиелинизирани (тип C).","Postganglionic sympathetic fibres are unmyelinated (type C)."),
   L("Атропинът блокира M рецептори и не засяга симпатиковия път.","Atropine blocks M receptors and does not affect the sympathetic path."),
   L("Вярно: M₂/GIRK действа за стотици ms, а свиването на гладката мускулатура — за секунди.","Correct: M₂/GIRK acts within hundreds of ms, smooth-muscle contraction takes seconds.")],
  expl:L("В модела τ: вагус 0,5 s, симпатикус 5 s.","In the model τ: vagus 0.5 s, sympathetic 5 s.")},
 {q:L("Защо при хронична хипертония барорефлексът не връща налягането към нормата?","Why does the baroreflex not return pressure to normal in chronic hypertension?"),
  opts:[L("За 1–2 дни се пренастройват към новото ниво","They reset to the new level within 1–2 days"),L("RVLM атрофира","The RVLM atrophies"),L("Барорецепторите се разрушават","Baroreceptors are destroyed"),L("Вагусът спира","The vagus stops")],a:0,lvl:"U",stg:7,
  why:[L("Вярно: работната точка следва средното налягане; дългосрочното ниво определят бъбреците (гл. 19).","Correct: the set point follows mean pressure; the long-term level is set by the kidneys (ch. 19)."),
   L("Вазомоторният център е непокътнат и защитава новото ниво.","The vasomotor centre is intact and now defends the new level."),
   L("Рецепторите остават функционални; мести се само работната им точка.","The receptors stay functional; only their set point moves."),
   L("Вагусовият тонус се връща към нормата, а не спира.","Vagal tone returns to normal rather than stopping.")],
  expl:L("Модел (лупа): P0 → 126 mmHg, пулс 70.","Model (time-lapse): P0 → 126 mmHg, HR 70.")},
 {q:L("Изправяш се от легнало. Какво показва моделът след ≈30 s?","You stand up from lying. What does the model show after ≈30 s?"),
  opts:[L("Пулс 70 → 90, УО ↓ ≈30 %, ОПС ↑, MAP ≈93","HR 70 → 90, SV ↓ ≈30%, TPR ↑, MAP ≈93"),L("Пулс ↓, ОПС ↓, MAP ↑","HR ↓, TPR ↓, MAP ↑"),L("Пулс и УО растат","HR and SV both rise"),L("MAP пада до ≈72 и остава","MAP falls to ≈72 and stays")],a:0,lvl:"A",stg:1,
  why:[L("Вярно: по-малкото преднатоварване се компенсира с тахикардия и вазоконстрикция и MAP се запазва.","Correct: the lower preload is offset by tachycardia and vasoconstriction, so MAP is kept."),
   L("Това е отговорът при повишено налягане, а синусът вижда по-ниско.","That is the response to raised pressure, but the sinus sees a lower one."),
   L("Ударният обем пада, защото ≈500 mL кръв остават в краката.","Stroke volume falls because ≈500 mL of blood stays in the legs."),
   L("Така е само без барорефлекс (денервация).","That happens only without the baroreflex (denervation).")],
  expl:L("Синусът вижда ≈78 mmHg → вагус ↓, симпатикус ↑.","The sinus sees ≈78 mmHg → vagus ↓, sympathetic ↑.")},
 {q:L("Мъж с дългогодишен диабет се замайва при ставане: 130/80 легнал, 100/65 след 2 min прав, пулсът не се мени. Най-вероятно?","A man with long-standing diabetes feels dizzy on rising: 130/80 lying, 100/65 after 2 min standing, HR unchanged. Most likely?"),
  opts:[L("Ортостатична хипотония от автономна невропатия","Orthostatic hypotension from autonomic neuropathy"),L("Хипервентилация","Hyperventilation"),L("Вазовагален синкоп","Vasovagal syncope"),L("Хипертрофична кардиомиопатия","Hypertrophic cardiomyopathy")],a:0,lvl:"A",stg:7,
  why:[L("Вярно: спад ≥20/10 mmHg без компенсаторна тахикардия означава нарушена рефлексна дъга.","Correct: a fall of ≥20/10 mmHg without compensatory tachycardia means an impaired reflex arc."),
   L("Хипервентилацията не причинява такъв спад на налягането.","Hyperventilation does not cause such a fall in pressure."),
   L("Вазовагалният синкоп протича с брадикардия и внезапен колапс, а не с постоянен спад без промяна на пулса.","Vasovagal syncope brings bradycardia and sudden collapse, not a steady fall with unchanged HR."),
   L("Кардиомиопатията не обяснява липсата на тахикардия при ставане.","Cardiomyopathy does not explain the absent tachycardia on standing.")],
  expl:L("Модел, G 0 %: MAP 93 → 72, пулс 70.","Model, G 0%: MAP 93 → 72, HR 70.")},
 {q:L("Жена на 78 г. припада при обръщане на главата с тясна яка. Масаж на синуса: пауза 4 s и спад на систолното с 55 mmHg. Механизъм?","A 78-year-old woman faints when turning her head in a tight collar. Carotid massage: 4 s pause and a 55 mmHg fall in systolic pressure. Mechanism?"),
  opts:[L("Хеморецепторен рефлекс","Chemoreceptor reflex"),L("Свръхчувствителен каротиден синус","Carotid sinus hypersensitivity"),L("Рефлекс на Bainbridge","Bainbridge reflex"),L("Аортна стеноза","Aortic stenosis")],a:1,lvl:"A",stg:2,
  why:[L("Хеморецепторите реагират на хипоксия и хиперкапния, а не на натиск по шията.","Chemoreceptors respond to hypoxia and hypercapnia, not to neck pressure."),
   L("Вярно: натискът върху синуса дава прекомерен вагусов и вазодепресорен отговор (пауза ≥3 s и/или спад ≥50 mmHg).","Correct: pressure on the sinus triggers an excessive vagal and vasodepressor response (pause ≥3 s and/or fall ≥50 mmHg)."),
   L("Рефлексът на Bainbridge ускорява сърцето при разтягане на предсърдията.","The Bainbridge reflex speeds the heart when the atria are stretched."),
   L("Аортната стеноза дава синкоп при усилие, не при натиск по шията.","Aortic stenosis causes exertional syncope, not syncope from neck pressure.")],
  expl:L("Модел, G 200 % + масаж: пулс ≈30, MAP ≈75.","Model, G 200% + massage: HR ≈30, MAP ≈75.")},
 {q:L("Кръвозагуба ≈1 L (20 %). Кое съчетание очакваш в първите минути?","Blood loss ≈1 L (20%). Which combination do you expect in the first minutes?"),
  opts:[L("Пулс 60, 140/90 mmHg","HR 60, 140/90 mmHg"),L("Пулс 100, 160/50 mmHg","HR 100, 160/50 mmHg"),L("Пулс 70, 120/80 mmHg","HR 70, 120/80 mmHg"),L("Пулс ≈100, 91/71 mmHg","HR ≈100, 91/71 mmHg")],a:3,lvl:"A",stg:6,
  why:[L("Брадикардия и хипертония са обратното на компенсацията.","Bradycardia and hypertension are the opposite of compensation."),
   L("Широко пулсово налягане има при аортна регургитация, не при кръвоизлив.","A wide pulse pressure occurs in aortic regurgitation, not in haemorrhage."),
   L("Без промяна е само при загуба под ≈10 %.","No change occurs only with a loss below ≈10%."),
   L("Вярно: малкият ударен обем стеснява пулсовото налягане, а вазоконстрикцията задържа диастолното.","Correct: the small stroke volume narrows pulse pressure while vasoconstriction holds diastolic pressure.")],
  expl:L("Модел: MAP ≈71 за 3 s, после ≈77; без рефлекс ≈56.","Model: MAP ≈71 within 3 s, then ≈77; without reflex ≈56.")},
 {q:L("Масаж на синуса след атропин. Какво се променя спрямо масаж без атропин?","Carotid massage after atropine. What changes compared with massage without atropine?"),
  opts:[L("MAP се повишава","MAP rises"),L("Брадикардията изчезва, но MAP пак пада","Bradycardia disappears, but MAP still falls"),L("И пулсът, и MAP падат повече","Both HR and MAP fall more"),L("Нищо не се променя","Nothing changes")],a:1,lvl:"A",stg:5,
  why:[L("Симпатикусът пак намалява, затова MAP не расте.","Sympathetic tone still falls, so MAP does not rise."),
   L("Вярно: атропинът блокира M₂ на SA възела, а по-слабият симпатиков тонус към съдовете остава (MAP ≈81).","Correct: atropine blocks M₂ at the SA node, while the reduced sympathetic tone to vessels remains (MAP ≈81)."),
   L("Без вагусово действие брадикардията не може да е по-силна.","Without vagal action the bradycardia cannot be stronger."),
   L("Атропинът премахва вагусовия компонент, така че разлика има.","Atropine removes the vagal component, so there is a difference.")],
  expl:L("Кардиоинхибиторен (вагус) и вазодепресорен компонент.","Cardioinhibitory (vagal) and vasodepressor components.")},
];
const EXP=[
 {q:L("Изправяне: как се мени пулсът след ≈30 s?","Standing up: how does HR change after ≈30 s?"),
  opts:[L("Пада до ≈60/min","Falls to ≈60/min"),L("Расте до ≈90/min","Rises to ≈90/min"),L("Не се мени","Does not change")],a:1,set:{"pre": "stand"},
  expl:L("Вагус ↓, симпатикус ↑: 70 → 90/min, MAP ≈93.","Vagus ↓, sympathetic ↑: 70 → 90/min, MAP ≈93.")},
 {q:L("Същото изправяне без барорефлекс (G 0 %). MAP?","The same standing without the baroreflex (G 0%). MAP?"),
  opts:[L("≈93, както преди","≈93, as before"),L("≈72 — ортостатична хипотония","≈72 — orthostatic hypotension"),"≈110"],a:1,set:{"pre": "stand", "sl": {"G": 0}},
  expl:L("Няма тахикардия и вазоконстрикция: MAP пада с ≈21 mmHg.","No tachycardia or vasoconstriction: MAP falls by ≈21 mmHg.")},
 {q:L("Кръвоизлив 20 % без рефлекс: MAP спрямо ≈77 при рефлекс?","20% haemorrhage without the reflex: MAP versus ≈77 with it?"),
  opts:[L("Същото","The same"),L("≈56 — много по-ниско","≈56 — much lower"),L("По-високо","Higher")],a:1,set:{"pre": "bleed", "sl": {"G": 0}},
  expl:L("Рефлексът буферира спада почти наполовина.","The reflex buffers the fall by about half.")},
 {q:L("Масаж на синуса след атропин: пулс?","Carotid massage after atropine: HR?"),
  opts:[L("≈57, както без атропин","≈57, as without atropine"),L("≈108 — брадикардията изчезва","≈108 — bradycardia disappears"),"≈30"],a:1,set:{"pre": "mass", "sl": {"atr": 100}},
  expl:L("M₂ са блокирани; вазодепресорният компонент остава — MAP ≈81.","M₂ is blocked; the vasodepressor component remains — MAP ≈81.")},
 {q:L("ОПС ×1,45. Какъв е пулсът след „часове“ (лупа)?","TPR ×1.45. What is HR after “hours” (time-lapse)?"),
  opts:[L("Остава ≈54","Stays ≈54"),L("Връща се ≈70 при MAP ≈126","Returns to ≈70 with MAP ≈126"),L("Расте до ≈120","Rises to ≈120")],a:1,set:{"pre": "htn"},
  expl:L("P0 следва налягането; рефлексът защитава новото ниво.","P0 follows pressure; the reflex defends the new level.")},
];
const gl=[
 {t:L("Барорецептори","Baroreceptors"),re:"барорецептор[а-я]*",d:L("Окончания в стената на каротидния синус и аортната дъга; импулсите растат с разтягането (≈60–180 mmHg) и скоростта му.","Endings in the carotid sinus and aortic arch wall; firing rises with stretch (≈60–180 mmHg) and its rate.")},
 {t:L("Каротиден синус","Carotid sinus"),re:"каротид[а-я]* синус[а-я]*",d:L("Разширението в началото на a. carotis interna с барорецептори; масажът му забавя сърцето.","Dilation at the origin of the internal carotid artery with baroreceptors; massage slows the heart.")},
 {t:L("Нерв на Hering","Hering's nerve"),re:"Hering|Херинг[а-я]*",d:L("Клон на n. glossopharyngeus (IX), който води импулсите от каротидния синус и телце към NTS.","Branch of the glossopharyngeal nerve (IX) carrying impulses from the carotid sinus and body to the NTS.")},
 {t:L("Ядро на солитарния тракт (NTS)","Nucleus of the solitary tract (NTS)"),re:"NTS|солитарн[а-я]* тракт[а-я]*",d:L("Ядро в дорзалната медула, където завършват барорецепторните аференти (глутамат); възбужда CVLM и n. ambiguus.","Dorsal medullary nucleus receiving baroreceptor afferents (glutamate); excites the CVLM and nucleus ambiguus.")},
 {t:L("Вазомоторен център (RVLM, CVLM)","Vasomotor centre (RVLM, CVLM)"),re:"RVLM|CVLM|вазомоторн[а-я]* цент[а-я]*",d:L("RVLM — тонично активни пресимпатикови неврони към IML; CVLM — GABA-ергични неврони, които потискат RVLM при високо налягане.","RVLM — tonically active presympathetic neurons to the IML; CVLM — GABAergic neurons that inhibit the RVLM when pressure is high.")},
 {t:L("Piezo канали","Piezo channels"),re:"Piezo[12]?|пиезо[а-я]*",d:L("Механочувствителни катионни канали (Piezo1, Piezo2); разтягането ги отваря и деполяризира окончанието.","Mechanosensitive cation channels (Piezo1, Piezo2); stretch opens them and depolarises the ending.")},
 {t:L("Пренастройка на барорецепторите","Baroreceptor resetting"),re:"пренастро[а-я]*|resetting",d:L("Изместване на работната точка към трайно промененото налягане за 1–2 дни; затова рефлексът не определя дългосрочното ниво.","Shift of the set point to a sustained new pressure within 1–2 days; hence the reflex does not set the long-term level.")},
 {t:L("Ортостатична хипотония","Orthostatic hypotension"),re:"ортостати[а-я]*|ортостаз[а-я]*",d:L("Спад на налягането с ≥20/10 mmHg до 3 min след изправяне; при автономна невропатия, хиповолемия, лекарства.","A fall of ≥20/10 mmHg within 3 min of standing; in autonomic neuropathy, hypovolaemia, drugs.")},
 {t:L("Средно системно напълващо налягане","Mean systemic filling pressure"),re:"напълващ[а-я]* налягане|Pmsf",d:L("Налягането в съдовете при спряло сърце (≈7 mmHg); движи венозното връщане.","Vascular pressure with the heart stopped (≈7 mmHg); it drives venous return.")},
 {t:L("ЦНС исхемична реакция","CNS ischaemic response"),re:"ЦНС исхеми[а-я]*|Cushing|Кушинг[а-я]*",d:L("Мощна симпатикова активация при исхемия на ствола (MAP под ≈60 mmHg или висок вътречерепен натиск).","Powerful sympathetic activation with brainstem ischaemia (MAP below ≈60 mmHg or high intracranial pressure).")},
];
/*GEN:END*/
  const EXPV = EXP;

  function view(main) {
    reset(M.params0());
    const cfg = {
      key: ID, h2: L("Барорефлекс и регулация на АН", "Baroreflex and blood pressure control"),
      lead: L("Живи следи на налягането, пулса, симпатикуса и вагуса и контурът на рефлекса. Изправи се, загуби кръв, натисни синуса или изключи рефлекса — и гледай как мозъкът връща MAP.", "Live traces of pressure, heart rate, sympathetic and vagal tone, plus the reflex loop. Stand up, bleed, press the sinus or switch the reflex off — and watch the brain restore MAP."),
      ch: 450, cw: 640, speed: 1, dtmax: 0.05, hmax: 600, recdt: 0.5, sl: SL.map(o => Object.assign({}, o, o.unit ? { unit: T_(o.unit) } : {})), pre: PRE, exp: EXPV,
      ev: Object.fromEntries(Object.entries(EV).map(([k, v]) => [k, { l: T_(v.l), f: v.f }])),
      init: p => reset(p),
      step(s, p, dt) {
        if (!(dt > 0)) return; S.p = full(p); S.s = Object.assign(s, M.step(s, S.p, dt)); S.t += dt;
        S.ha += dt; if (S.ha >= 0.2) { S.ha = 0; const d = M.derived(S.s, S.p); S.h.push({ MAP: S.s.MAP, SBP: d.SBP, DBP: d.DBP, HR: d.HR, sym: S.s.sym, vag: S.s.vag, fCS: d.fCS }); if (S.h.length > NX) S.h.shift(); }
      },
      rec: () => [S.t, S.s.MAP],
      calc: () => null, stats: () => stats(), note: () => note(), draw, plots: [],
      legend: `<span><i style="background:${C.map}"></i>${T_(L("MAP, симпатикус", "MAP, sympathetic"))}</span><span><i style="background:${C.hr}"></i>${T_(L("пулс, сърце", "heart rate, heart"))}</span><span><i style="background:${C.vag}"></i>${T_(L("вагус", "vagus"))}</span><span><i style="background:${C.aff}"></i>${T_(L("барорецептори (аферентно)", "baroreceptors (afferent)"))}</span>`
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
  zRegister(ID, { name: L("Барорефлекс и регулация на АН", "Baroreflex and blood pressure control"), view, tests, exp: EXPV, gl, en: EN });
})();
