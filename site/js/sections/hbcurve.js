/* ===== hbcurve: хемоглобин и кислородна дисоциационна крива (надградена тема) =====
   Спецификация: design/topics/hbcurve/spec.json. Източник: Guyton & Hall гл. 41; Severinghaus 1979.
   Скрити параметри без плъзгач (COHb, MetHb, HbF, PaCO2, Qc, VO2, RQ) се държат в HID; пресетите и бутоните ev ги задават. */
(function () {
  "use strict";
  const ID = "hbcurve";
// Хемоглобин и O2 дисоциационна крива — референтен модел (spec: design/topics/hbcurve/spec.json).
// Време: СЕКУНДИ; PO2/PCO2 mmHg; съдържание mL O2/dL; Qc L/min; VO2 mL/min. Чист JS, без DOM.
// Крива: MWC (T↔R) с L 3e8, c 0,0018, KR(P50=26,8) — параметрите са подбрани да следват Severinghaus 1979 (P50 26,8; nH ≈2,7).
// Изместване = мащаб на PO2 (виртуално PO2, Severinghaus 1979): log P50 += 0,024(T−37) + 0,40(7,40−pH) + 0,06·log(PCO2/40);
// 2,3-BPG (учебно): ×(BPG/5)^0,3 само за HbA; HbF: P50 19 при стандартни условия, без BPG-ефект.
// CO и MetHb: заети хеми (биномно по тетрамерите) държат тетрамера към R → ↓ капацитет и крива наляво (Roughton–Darling, качествено).
// Съдържание (G&H гл. 41): C = 1,34·Hb·FO2Hb + 0,003·PO2. Фик: Vv·dCv/dt = Qc·(Ca − Cv) − VO2 (Vv 3,2 L венозна кръв, τ = Vv/Qc).
// Венозна страна (G&H гл. 41, учебно линейно): avCO2 = RQ·avO2; PvCO2 = PaCO2 + 1,25·avCO2 (40→45); pHv = pH − 0,01·avCO2 (7,40→7,36).
// Haldane (учебно): ≈0,4 mL CO2 на mL O2, отдаден от Hb → ≈½ от CO2 обмена в покой (G&H фиг. 41-13).
(window.__M=window.__M||{})["hbcurve"]=(function(){
const P50s=26.8;
function KR(L,c){let lo=1e-4,hi=100;for(let i=0;i<70;i++){const m=Math.sqrt(lo*hi);mwc0(P50s/m,L,c)>0.5?lo=m:hi=m}return Math.sqrt(lo*hi)}
function mwc0(a,L,c){const A=Math.pow(1+a,3),B=Math.pow(1+c*a,3);return (a*A+L*c*a*B)/((1+a)*A+L*(1+c*a)*B)}
const BIN=(f)=>{const g=1-f;return [g*g*g*g,4*f*g*g*g,6*f*f*g*g,4*f*f*f*g,f*f*f*f]};
const M={
params0:()=>({PaO2:95,pH:7.40,T:37,BPG:5,Hb:15,
 COHb:0,MetHb:0,HbF:0,PaCO2:40,Qc:5,VO2:250,RQ:0.8,
 L:3e8,c:0.0018,kT:0.024,kpH:0.40,kCO2:0.06,kB:0.3,P50F:19,
 huf:1.34,sol:0.003,Vv:3.2,kpHv:0.01,kPv:1.25,kHald:0.4}),
// фактор на изместване (P50/26,8) за HbA и HbF при дадени pH, PCO2
F(p,pH,pco2){const e=p.kT*(p.T-37)+p.kpH*(7.40-pH)+p.kCO2*Math.log10(Math.max(1,pco2)/40);
 const f=Math.pow(10,e);return [f*Math.pow(Math.max(0.2,p.BPG/5),p.kB),f*p.P50F/P50s]},
_K:{},
Kr(p){const k=p.L+"|"+p.c;return M._K[k]||(M._K[k]=KR(p.L,p.c))},
// дял на хемите с O2 (от всички) и дял R-тетрамери при PO2 P и фактор f
bind(P,p,f){const fl=Math.min(0.999,(p.COHb+p.MetHb)/100),B=BIN(fl),a=Math.max(0,P)/(M.Kr(p)*f),L=p.L,c=p.c;
 let y=0,r=0;for(let k=0;k<5;k++){if(!B[k])continue;const n=4-k,Lk=L*Math.pow(c,k);
  const zr=Math.pow(1+a,n),zt=Lk*Math.pow(1+c*a,n),Z=zr+zt;r+=B[k]*zr/Z;
  if(n>0)y+=B[k]*(n/4)*(a*Math.pow(1+a,n-1)+Lk*c*a*Math.pow(1+c*a,n-1))/Z}
 return [y,r]},
// фракционна сатурация O2Hb (0–1) на сместа HbA/HbF; side: [pH, PCO2]
fo2(P,p,pH,pco2){const [fA,fF]=M.F(p,pH,pco2),x=p.HbF/100;
 const yA=x<1?M.bind(P,p,fA)[0]:0,yF=x>0?M.bind(P,p,fF)[0]:0;return (1-x)*yA+x*yF},
rfr(P,p,pH,pco2){const [fA,fF]=M.F(p,pH,pco2),x=p.HbF/100;return (1-x)*M.bind(P,p,fA)[1]+x*M.bind(P,p,fF)[1]},
cont(P,p,pH,pco2){return p.huf*p.Hb*M.fo2(P,p,pH,pco2)+p.sol*P},
p50(p,pH,pco2){const fl=(p.COHb+p.MetHb)/100,h=0.5*(1-fl);let lo=0.1,hi=300;
 for(let i=0;i<50;i++){const m=Math.sqrt(lo*hi);M.fo2(m,p,pH,pco2)>h?hi=m:lo=m}return Math.sqrt(lo*hi)},
nH(p,pH,pco2,P50){const fl=(p.COHb+p.MetHb)/100,u=1-fl,e=0.01;
 const lg=P=>{const y=M.fo2(P,p,pH,pco2)/u;return Math.log(y/(1-y))};
 return (lg(P50*(1+e))-lg(P50*(1-e)))/(Math.log(1+e)-Math.log(1-e))},
// венозна страна от a-v разликата
ven(p,av){const avCO2=p.RQ*Math.max(0,av);return {avCO2,PvCO2:p.PaCO2+p.kPv*avCO2,pHv:p.pH-p.kpHv*avCO2}},
pinv(C,p,pH,pco2){if(C<=0)return 0;let lo=0,hi=800;for(let i=0;i<50;i++){const m=0.5*(lo+hi);M.cont(m,p,pH,pco2)>C?hi=m:lo=m}return 0.5*(lo+hi)},
// крива за графиката/3D: SO2 % при PO2 P (side "a" или "v")
sat(P,p,s,side){if(side==="v"&&s){const v=M.ven(p,M.cont(p.PaO2,p,p.pH,p.PaCO2)-s.CvO2);return 100*M.fo2(P,p,v.pHv,v.PvCO2)}
 return 100*M.fo2(P,p,p.pH,p.PaCO2)},
Ca(p){return M.cont(p.PaO2,p,p.pH,p.PaCO2)},
derived(s,p){
 const fa=M.fo2(p.PaO2,p,p.pH,p.PaCO2),CaO2=p.huf*p.Hb*fa+p.sol*p.PaO2,CvO2=s.CvO2;
 const avO2=CaO2-CvO2,v=M.ven(p,avO2),PvO2=M.pinv(CvO2,p,v.pHv,v.PvCO2),fv=M.fo2(PvO2,p,v.pHv,v.PvCO2);
 const fl=(p.COHb+p.MetHb)/100,P50=M.p50(p,p.pH,p.PaCO2),P50v=M.p50(p,v.pHv,v.PvCO2);
 const Hald=p.kHald*p.huf*p.Hb*Math.max(0,fa-fv);
 return {PaO2:p.PaO2,SaO2:100*fa,SvO2:100*fv,PvO2,
  SpO2:Math.min(100,100*(fa+p.COHb/100)/Math.max(0.01,1-p.MetHb/100)),
  P50,P50v,nH:M.nH(p,p.pH,p.PaCO2,P50),
  CaO2,avO2,ER:100*avO2/Math.max(0.01,CaO2),cap:p.huf*p.Hb*(1-fl),dO2:p.sol*p.PaO2,
  DO2:10*p.Qc*CaO2,VO2:10*p.Qc*avO2,
  nO2a:4*fa,nO2v:4*fv,Ra:M.rfr(p.PaO2,p,p.pH,p.PaCO2),Rv:M.rfr(PvO2,p,v.pHv,v.PvCO2),
  pHv:v.pHv,PvCO2:v.PvCO2,avCO2:v.avCO2,Hald,HaldP:v.avCO2>0?100*Hald/v.avCO2:0}},
init(p){const Ca=M.Ca(p);return {CvO2:Math.max(0,Ca-p.VO2/(10*p.Qc))}},
step(s,p,dt){const n=Math.max(1,Math.ceil(dt/0.5)),h=dt/n,Ca=M.Ca(p);let Cv=s.CvO2;
 for(let i=0;i<n;i++){Cv+=h*(10*p.Qc*(Ca-Cv)-p.VO2)/(10*p.Vv)/60;Cv=Math.min(Ca,Math.max(0,Cv))}
 return {CvO2:Cv}}};
return M})();

  const M = window.__M[ID];
  if (typeof zRegister !== "function") return;                           // в Node спираме тук
  const T_ = x => (window.T ? window.T(x) : x), EN = (window.__EN = window.__EN || {}), L = (bg, en) => { if (en) EN[bg] = en; return bg; };
  const U = x => L(x, x);
  const f = (v, d) => (Number.isFinite(v) ? (typeof fmt === "function" ? fmt(v, d) : v.toFixed(d)) : "—").replace("-", "−");
  const cl = (x, a, b) => Math.max(a, Math.min(b, x));
  const C = { ox: "#e03131", de: "#9c36b5", bl: "#4dabf7", or: "#e8590c", g: "#868e96" };

  const HID0 = () => ({ COHb: 0, MetHb: 0, HbF: 0, PaCO2: 40, Qc: 5, VO2: 250, RQ: 0.8 });
  let HID = HID0();
  const S = (window.__S = window.__S || {})[ID] = { p: M.params0(), s: null, t: 0 };
  const KEYS = ["PaO2", "pH", "T", "BPG", "Hb"];
  const full = p => { const o = M.params0(); KEYS.forEach(k => { if (p[k] != null) o[k] = p[k]; }); Object.assign(o, HID); return o; };
  const reset = p => { S.p = full(p); S.s = M.init(S.p); S.t = 0; return S.s; };
  // задава скритите параметри и веднага връща венозната страна в равновесие (иначе τ = Vv/Qc ≈ 40 s)
  const setHid = (h, s, p) => { HID = Object.assign(HID0(), h); S.p = full(p); if (s) Object.assign(s, M.init(S.p)); };
  const hidEv = h => ({ l: "", f: (s, p) => setHid(h, s, p) });
  const HP = { norm: {}, ex: { Qc: 20, VO2: 3000 }, alt: { PaCO2: 25 }, anem: { Qc: 6 }, co: { COHb: 30 } };
  const EV = {
    fetal: { l: L("Фетален Hb (вкл./изкл.)", "Fetal Hb (on/off)"), f: (s, p) => setHid(Object.assign({}, HID, { HbF: HID.HbF > 50 ? 0 : 100 }), s, p) },
    co: { l: L("Отравяне с CO (вкл./изкл.)", "CO poisoning (on/off)"), f: (s, p) => setHid(Object.assign({}, HID, { COHb: HID.COHb > 5 ? 0 : 30 }), s, p) }
  };
  Object.keys(HP).forEach(k => { EV["p_" + k] = hidEv(HP[k]); });
  const PRE = {
    norm: { n: L("Норма", "Normal"), set: {}, ev: "p_norm", info: L("SaO₂ 97 %, CaO₂ 19,8 mL/dL; PvO₂ 40, SvO₂ 73 %; a–v 5, ER 25 %; DO₂ ≈990 mL/min.", "SaO₂ 97%, CaO₂ 19.8 mL/dL; PvO₂ 40, SvO₂ 73%; a–v 5, ER 25%; DO₂ ≈990 mL/min.") },
    ex: { n: L("Физическо усилие", "Exercise"), set: { pH: 7.3, T: 39 }, ev: "p_ex", info: L("Qc 20 L/min, VO₂ 3 L/min, pH 7,30, 39 °C → P₅₀ 33 (в тъканта 37); PvO₂ 22, SvO₂ 21 %; ER 77 %.", "Qc 20 L/min, VO₂ 3 L/min, pH 7.30, 39 °C → P50 33 (tissue 37); PvO₂ 22, SvO₂ 21%; ER 77%.") },
    alt: { n: L("Надморска височина", "High altitude"), set: { PaO2: 50, pH: 7.45, BPG: 7.5, Hb: 18 }, ev: "p_alt", info: L("Аклиматизация: PaO₂ 50, PaCO₂ 25, BPG 7,5 mM, Hb 18 → SaO₂ 84 %, но CaO₂ 20,3; PvO₂ 36.", "Acclimatised: PaO₂ 50, PaCO₂ 25, BPG 7.5 mM, Hb 18 → SaO₂ 84%, yet CaO₂ 20.3; PvO₂ 36.") },
    anem: { n: L("Анемия", "Anaemia"), set: { Hb: 8, BPG: 6.5 }, ev: "p_anem", info: L("Hb 8 g/dL, BPG 6,5, Qc 6 → SaO₂ 96 %, CaO₂ 10,6; P₅₀ 29; ER 39 %, PvO₂ 34.", "Hb 8 g/dL, BPG 6.5, Qc 6 → SaO₂ 96%, CaO₂ 10.6; P50 29; ER 39%, PvO₂ 34.") },
    co: { n: L("Отравяне с CO", "CO poisoning"), set: {}, ev: "p_co", info: L("COHb 30 % → SaO₂ 69 %, а SpO₂ 99 %; CaO₂ 14,1; P₅₀ 16, nH 1,75; PvO₂ 23.", "COHb 30% → SaO₂ 69% while SpO₂ 99%; CaO₂ 14.1; P50 16, nH 1.75; PvO₂ 23.") }
  };
  const SL = [
    { k: "PaO2", label: L("Артериално PO₂", "Arterial PO₂"), min: 20, max: 150, step: 1, value: 95, unit: U("mmHg"), hint: L("въздух ≈95; височина ≈50", "air ≈95; altitude ≈50") },
    { k: "pH", label: L("pH (артериално)", "pH (arterial)"), min: 6.9, max: 7.7, step: 0.01, value: 7.4, d: 2, hint: L("↓ pH → крива надясно (Бор)", "↓ pH → curve shifts right (Bohr)") },
    { k: "T", label: L("Температура", "Temperature"), min: 32, max: 42, step: 0.5, value: 37, d: 1, unit: U("°C"), hint: L("↑ T → надясно", "↑ T → right") },
    { k: "BPG", label: L("2,3-BPG", "2,3-BPG"), min: 1, max: 9, step: 0.1, value: 5, d: 1, unit: U("mmol/L"), hint: L("↑ BPG → надясно", "↑ BPG → right") },
    { k: "Hb", label: L("Хемоглобин", "Haemoglobin"), min: 4, max: 22, step: 0.5, value: 15, d: 1, unit: U("g/dL"), hint: L("капацитет 1,34·Hb", "capacity 1.34·Hb") }
  ];
  const TX = {
    ttl: L("Сатурация SO₂ (%) срещу PO₂ (mmHg)", "Saturation SO₂ (%) vs PO₂ (mmHg)"),
    art: L("артериална", "arterial"), ven: L("венозна (тъкан)", "venous (tissue)"), nor: L("нормална", "normal"), cnt: L("съдържание, % от норма", "content, % of normal"),
    cont: L("O₂ съдържание, mL/dL", "O₂ content, mL/dL"), CaO2: L("CaO₂ артериално", "CaO₂ arterial"), CvO2: L("CvO₂ венозно", "CvO₂ venous"), av: L("a–v разлика", "a–v difference"),
    er: L("Утилизация ER, %", "Utilisation ER, %"), dv: L("Доставка DO₂ и поглъщане VO₂, mL/min", "Delivery DO₂ and uptake VO₂, mL/min"),
    sp: L("Пулсоксиметър и истинска сатурация", "Pulse oximeter and true saturation"), sa: L("SaO₂ (истинска)", "SaO₂ (true)"), so: L("SpO₂ (оксиметър)", "SpO₂ (oximeter)"),
    hal: L("Haldane: CO₂ от Hb", "Haldane: CO₂ from Hb"), hv: L("от Haldane", "from Haldane"), rest: L("останалото", "the rest"),
    pv: L("венозно", "venous"), bnd: L("свързан", "bound"), dis: L("разтворен", "dissolved")
  };
  const P0 = M.params0();

  function draw(g, pp, R, t) {
    const P = S.p, s = S.s, d = M.derived(s, P), F = "Commissioner, sans-serif", W = 640, H = 450;
    g.fillStyle = "#16181c"; g.fillRect(0, 0, W, H); g.textBaseline = "alphabetic"; g.textAlign = "left";
    const txt = (str, x, y, sz, col, w, al) => { g.font = (w || 400) + " " + sz + "px " + F; g.fillStyle = col || "rgba(255,255,255,.85)"; g.textAlign = al || "left"; g.fillText(str, x, y); g.textAlign = "left"; };
    const dim = "rgba(255,255,255,.6)", ttl = "rgba(255,255,255,.85)";
    const box = (x, y, w, h) => { g.fillStyle = "rgba(255,255,255,.05)"; g.fillRect(x, y, w, h); g.strokeStyle = "rgba(255,255,255,.2)"; g.lineWidth = 1; g.strokeRect(x, y, w, h); };
    const fl = (P.COHb + P.MetHb) / 100;
    // 1) крива
    const X0 = 44, XW = 340, Y0 = 30, PH = 236;
    const Xv = v => X0 + cl(v, 0, 100) / 100 * XW, Yv = v => Y0 + PH - cl(v, 0, 100) / 100 * PH;
    box(X0, Y0, XW, PH); txt(T_(TX.ttl), X0, Y0 - 8, 11, ttl, 600);
    [0, 25, 50, 75, 100].forEach(v => { g.fillStyle = "rgba(255,255,255,.1)"; g.fillRect(X0, Yv(v), XW, 1); txt(f(v, 0), X0 - 4, Yv(v) + 3.5, 9.5, dim, 400, "right"); });
    [0, 20, 40, 60, 80, 100].forEach(v => { g.fillStyle = "rgba(255,255,255,.1)"; g.fillRect(Xv(v), Y0, 1, PH); txt(f(v, 0), Xv(v), Y0 + PH + 12, 9.5, dim, 400, "center"); });
    const curve = (fn, col, lw, dash) => { g.strokeStyle = col; g.lineWidth = lw; g.setLineDash(dash || []); g.beginPath();
      for (let x = 0; x <= 100.01; x += 1.25) { const y = fn(x); x ? g.lineTo(Xv(x), Yv(y)) : g.moveTo(Xv(x), Yv(y)); } g.stroke(); g.setLineDash([]); };
    g.save(); g.beginPath(); g.rect(X0, Y0, XW, PH); g.clip();
    curve(x => M.sat(x, P0, null, "a"), "rgba(255,255,255,.4)", 1.4, [4, 3]);                      // бледа норма
    const cap0 = P0.huf * P0.Hb, showC = Math.abs(d.cap - cap0) > 0.4;
    if (showC) curve(x => 100 * M.cont(x, P, P.pH, P.PaCO2) / cap0, C.bl, 1.6, [2, 3]);             // съдържание спрямо нормалния капацитет
    // P50 пунктир (на нивото 50·(1−фракция CO/MetHb))
    const y50 = 50 * (1 - fl);
    g.strokeStyle = "rgba(255,255,255,.5)"; g.lineWidth = 1; g.setLineDash([4, 3]); g.beginPath(); g.moveTo(X0, Yv(y50)); g.lineTo(Xv(d.P50), Yv(y50)); g.lineTo(Xv(d.P50), Yv(0)); g.stroke(); g.setLineDash([]);
    curve(x => M.sat(x, P, s, "v"), C.de, 2.6); curve(x => M.sat(x, P, s, "a"), C.ox, 2.8);
    g.restore();
    txt("P₅₀ " + f(d.P50, 1), Xv(d.P50) + 5, Yv(0) - 6, 10.5, "#fff", 700);
    const pt = (x, y, col, lab, dy) => { g.fillStyle = col; g.strokeStyle = "#16181c"; g.lineWidth = 2; g.beginPath(); g.arc(Xv(x), Yv(y), 5.5, 0, 6.3); g.fill(); g.stroke(); txt(lab, Xv(x) + 9, Yv(y) + dy, 11, "#fff", 700); };
    pt(d.PvO2, d.SvO2, C.de, "v", 14); pt(P.PaO2, d.SaO2, C.ox, "a", -7);
    [[TX.art, C.ox, 0], [TX.ven, C.de, 0], [TX.nor, "rgba(255,255,255,.6)", 1], [TX.cnt, C.bl, 2]].forEach((r, i) => {
      if (i === 3 && !showC) return; const y = Y0 + PH - 10 - (showC ? 3 - i : 2 - i) * 13, x = X0 + XW - 8;
      g.strokeStyle = r[1]; g.lineWidth = 2; g.setLineDash(r[2] ? [3, 3] : []); g.beginPath(); g.moveTo(x - 128, y - 3.5); g.lineTo(x - 112, y - 3.5); g.stroke(); g.setLineDash([]);
      txt(T_(r[0]), x, y, 10, dim, 400, "right"); });
    txt("PO₂, mmHg", X0 + XW / 2, Y0 + PH + 26, 10, dim, 400, "center");
    // текстове под графиката
    txt("a  PO₂ " + f(P.PaO2, 0) + " mmHg · SO₂ " + f(d.SaO2, 1) + " % · pH " + f(P.pH, 2) + " · PCO₂ " + f(P.PaCO2, 0), X0, 310, 10.5, C.ox, 700);
    txt("v  PO₂ " + f(d.PvO2, 0) + " mmHg · SO₂ " + f(d.SvO2, 1) + " % · pH " + f(d.pHv, 2) + " · PCO₂ " + f(d.PvCO2, 0), X0, 324, 10.5, "#c77dff", 700);
    txt("P₅₀ " + f(d.P50, 1) + " → " + f(d.P50v, 1) + " mmHg · nH " + f(d.nH, 2) + " · O₂/Hb " + f(d.nO2a, 1) + " → " + f(d.nO2v, 1), X0, 338, 10.5, dim);
    // SpO2 vs SaO2
    txt(T_(TX.sp), X0, 366, 11, ttl, 600);
    const bar = (x, y, w, h, v, mx, col, label, val) => { g.fillStyle = "rgba(255,255,255,.1)"; g.fillRect(x, y, w, h); g.fillStyle = col; g.fillRect(x, y, w * cl(v / mx, 0, 1), h);
      txt(label, x, y - 3, 10, dim); txt(val, x + w, y - 3, 10.5, "#fff", 700, "right"); };
    bar(X0, 386, XW, 12, d.SaO2, 100, C.ox, T_(TX.sa), f(d.SaO2, 1) + " %");
    bar(X0, 414, XW, 12, d.SpO2, 100, C.g, T_(TX.so), f(d.SpO2, 1) + " %");
    if (d.SpO2 - d.SaO2 > 3) txt(T_(L("оксиметърът чете COHb като O₂Hb", "the oximeter reads COHb as O₂Hb")), X0, 440, 10, C.or, 700);
    // 2) стълбове
    const RX = 412, RW = 218;
    txt(T_(TX.cont), RX, Y0 - 8, 11, ttl, 600);
    const mx = 25;
    const cb = (y, lab, v, bnd, col) => { g.fillStyle = "rgba(255,255,255,.1)"; g.fillRect(RX, y, RW, 14); g.fillStyle = col; g.fillRect(RX, y, RW * cl(bnd / mx, 0, 1), 14);
      if (v > bnd) { g.fillStyle = "#fff"; g.fillRect(RX + RW * cl(bnd / mx, 0, 1), y, Math.max(1.5, RW * (v - bnd) / mx), 14); }
      txt(T_(lab), RX, y - 3, 10.5, dim); txt(f(v, 1), RX + RW, y - 3, 11, "#fff", 700, "right"); };
    const bCa = P.huf * P.Hb * d.SaO2 / 100, bCv = P.huf * P.Hb * d.SvO2 / 100;
    cb(Y0 + 14, TX.CaO2, d.CaO2, bCa, C.ox); cb(Y0 + 52, TX.CvO2, s.CvO2, bCv, C.de);
    cb(Y0 + 90, TX.av, d.avO2, d.avO2, C.or);
    txt(T_(TX.bnd) + " / " + T_(TX.dis) + " (" + f(d.dO2, 2) + ")", RX, Y0 + 124, 9.5, dim);
    txt(T_(TX.er), RX, 178, 11, ttl, 600);
    g.fillStyle = "rgba(255,255,255,.1)"; g.fillRect(RX, 188, RW, 14); g.fillStyle = C.de; g.fillRect(RX, 188, RW * cl(d.ER / 100, 0, 1), 14); txt(f(d.ER, 0) + " %", RX + RW, 185, 11, "#fff", 700, "right");
    txt(T_(TX.dv), RX, 226, 11, ttl, 600);
    bar(RX, 250, RW, 12, d.DO2, 5000, C.ox, "DO₂", f(d.DO2, 0)); bar(RX, 280, RW, 12, d.VO2, 5000, C.or, "VO₂", f(d.VO2, 0));
    // 3) Haldane
    txt(T_(TX.hal), RX, 326, 11, ttl, 600);
    const tot = Math.max(0.01, d.avCO2), hmx = 12, hw = RW * cl(tot / hmx, 0, 1), hh = hw * cl(d.Hald / tot, 0, 1);
    g.fillStyle = "rgba(255,255,255,.1)"; g.fillRect(RX, 342, RW, 16); g.fillStyle = C.g; g.fillRect(RX, 342, hw, 16); g.fillStyle = C.or; g.fillRect(RX, 342, hh, 16);
    txt(f(d.Hald, 1) + " / " + f(d.avCO2, 1) + " mL/dL · " + f(d.HaldP, 0) + " %", RX, 378, 10.5, "#fff", 700);
    txt(T_(TX.hv), RX, 392, 10, C.or, 700); txt(T_(TX.rest), RX + 70, 392, 10, dim);
    txt("pH " + f(P.pH, 2) + " → " + f(d.pHv, 2) + " · PCO₂ " + f(P.PaCO2, 0) + " → " + f(d.PvCO2, 0), RX, 410, 10, dim);
  }
  function stats() {
    const s = S.s, P = S.p, d = M.derived(s, P);
    return [[L("Артериална сатурация SaO₂", "Arterial saturation SaO₂"), f(d.SaO2, 1) + " %"], [L("Венозна сатурация SvO₂", "Venous saturation SvO₂"), f(d.SvO2, 1) + " %"],
      [L("P₅₀ (арт. → тъкан)", "P50 (art. → tissue)"), f(d.P50, 1) + " → " + f(d.P50v, 1) + " mmHg"], [L("Артериално съдържание CaO₂", "Arterial content CaO₂"), f(d.CaO2, 1) + " mL/dL"],
      [L("Венозно съдържание CvO₂", "Venous content CvO₂"), f(s.CvO2, 1) + " mL/dL"], [L("a–v разлика на O₂", "a–v O₂ difference"), f(d.avO2, 1) + " mL/dL"],
      [L("Утилизация ER", "Utilisation ER"), f(d.ER, 0) + " %"], [L("Доставка DO₂", "Delivery DO₂"), f(d.DO2, 0) + " mL/min"],
      [L("Поглъщане VO₂ (Фик)", "Uptake VO₂ (Fick)"), f(d.VO2, 0) + " mL/min"], [L("Пулсоксиметър SpO₂", "Pulse oximeter SpO₂"), f(d.SpO2, 1) + " %"]].map(x => [T_(x[0]), x[1]]);
  }
  function note() {
    const P = S.p, d = M.derived(S.s, P);
    if (P.COHb + P.MetHb > 5) return T_(L("SpO₂ лъже: оксиметърът чете COHb като O₂Hb и показва ≈99 %, а истинската SaO₂ и съдържанието са ниски. CO още и измества кривата наляво — Hb не отдава O₂ на тъканите.", "SpO₂ lies: the oximeter reads COHb as O₂Hb and shows ≈99%, while true SaO₂ and content are low. CO also shifts the curve left, so Hb does not release O₂ to the tissues."));
    if (P.HbF > 40) return T_(L("Фетален Hb (P₅₀ ≈19) е наляво от майчиния: взема O₂ от плацентата, но го отдава на тъканите при по-ниско PO₂.", "Fetal Hb (P50 ≈19) lies left of maternal Hb: it takes O₂ from the placenta but releases it to tissues at a lower PO₂."));
    if (P.Hb < 10) return T_(L("Анемия: SaO₂ е нормална, но CaO₂ е ниско (капацитет 1,34·Hb). Компенсация: по-висок BPG, Qc и ER.", "Anaemia: SaO₂ is normal but CaO₂ is low (capacity 1.34·Hb). Compensation: higher BPG, Qc and ER."));
    if (P.PaO2 < 65) return T_(L("Под ≈60 mmHg кривата става стръмна: малък спад на PaO₂ сваля SaO₂ рязко. Висок BPG и Hb пазят CaO₂.", "Below ≈60 mmHg the curve is steep: a small fall in PaO₂ drops SaO₂ sharply. High BPG and Hb protect CaO₂."));
    if (d.P50v - d.P50 > 1.5 || d.P50 > 29) return T_(L("Кривата е надясно (↑ PCO₂, ↓ pH, ↑ T, ↑ BPG): P₅₀ расте, Hb отдава повече O₂ в тъканта — ефект на Бор. Венозната крива е вдясно от артериалната.", "The curve is shifted right (↑ PCO₂, ↓ pH, ↑ T, ↑ BPG): P50 rises and Hb unloads more O₂ in tissue — the Bohr effect. The venous curve lies right of the arterial one."));
    if (d.P50 < 24) return T_(L("Кривата е наляво (↓ T, ↑ pH, ↓ BPG): P₅₀ пада, Hb държи O₂ по-здраво и отдава по-малко.", "The curve is shifted left (↓ T, ↑ pH, ↓ BPG): P50 falls and Hb holds O₂ more tightly and releases less."));
    return T_(L("Плато при белия дроб (PaO₂ 95: SaO₂ ≈97 %) и стръмен участък в тъканта (PvO₂ 40: SvO₂ ≈73 %): така малък спад на PO₂ отдава много O₂. Венозната крива е леко вдясно (Бор).", "Plateau in the lung (PaO₂ 95: SaO₂ ≈97%) and a steep part in the tissue (PvO₂ 40: SvO₂ ≈73%): a small fall in PO₂ releases a lot of O₂. The venous curve is slightly right (Bohr)."));
  }

  /*GEN:BEGIN*/
const tests=[
 {q:L("Колко O₂ свързва 1 g хемоглобин?","How much O₂ does 1 g of haemoglobin bind?"),
  opts:[L("0,003 mL","0.003 mL"),L("1,34 mL","1.34 mL"),"20 mL","4 mL"],a:1,lvl:"R",stg:3,
  why:[L("0,003 mL/dL на mmHg е разтворимостта на O₂ в плазмата.","0.003 mL/dL per mmHg is the plasma solubility of O₂."),
   L("Вярно: 1 g Hb свързва ≈1,34 mL O₂ (G&H).","Correct: 1 g Hb binds ≈1.34 mL O₂ (G&H)."),
   L("20 mL/dL е капацитетът на кръв с 15 g Hb, не на 1 g.","20 mL/dL is the capacity of blood with 15 g Hb, not of 1 g."),
   L("4 е броят O₂ на една молекула Hb, не mL на грам.","4 is the number of O₂ per Hb molecule, not mL per gram.")],
  expl:L("При Hb 15: 1,34·15 ≈ 20 mL/dL; CaO₂ = 20·0,97 + 0,29 ≈ 19,8.","With Hb 15: 1.34·15 ≈ 20 mL/dL; CaO₂ = 20·0.97 + 0.29 ≈ 19.8.")},
 {q:L("Нормални SaO₂ и SvO₂ в покой?","Normal SaO₂ and SvO₂ at rest?"),
  opts:[L("100 % и 40 %","100% and 40%"),L("90 % и 60 %","90% and 60%"),L("≈97 % и ≈75 %","≈97% and ≈75%"),L("75 % и 25 %","75% and 25%")],a:2,lvl:"R",stg:2,
  why:[L("40 е PvO₂ в mmHg, а не сатурация.","40 is PvO₂ in mmHg, not a saturation."),
   L("90 % е SaO₂ при PaO₂ ≈60 mmHg — граница на хипоксемия.","90% is the SaO₂ at PaO₂ ≈60 mmHg, the threshold of hypoxaemia."),
   L("Вярно: при 95 и 40 mmHg Hb е ≈97 % и ≈75 % наситен.","Correct: at 95 and 40 mmHg Hb is ≈97% and ≈75% saturated."),
   L("Толкова ниска SvO₂ има само в работещ мускул.","Saturation this low occurs only in working muscle.")],
  expl:L("В модела 96,9 % и 72,9 %: в покой Hb отдава ≈1 от 4-те си O₂.","Model: 96.9% and 72.9%; at rest Hb gives up ≈1 of its 4 O₂.")},
 {q:L("Доставка и консумация на O₂ в покой?","O₂ delivery and consumption at rest?"),
  opts:[L("≈1000 и ≈250 mL/min","≈1000 and ≈250 mL/min"),L("≈250 и ≈250 mL/min","≈250 and ≈250 mL/min"),L("≈5000 и ≈1000 mL/min","≈5000 and ≈1000 mL/min"),L("≈100 и ≈50 mL/min","≈100 and ≈50 mL/min")],a:0,lvl:"R",stg:1,
  why:[L("Вярно: 5 L/min × 200 mL/L ≈ 1000 mL/min доставка, а тъканите ползват ≈250.","Correct: 5 L/min × 200 mL/L ≈ 1000 mL/min delivered, tissues use ≈250."),
   L("Ако се ползваше всичко, венозната кръв щеше да е без O₂.","If all were used, venous blood would carry no O₂."),
   L("5000 mL/min е сърдечният дебит, не O₂.","5000 mL/min is the cardiac output, not O₂."),
   L("Толкова малка доставка би била смъртоносна.","Delivery this low would be fatal.")],
  expl:L("ER = 250/1000 ≈ 25 % — коефициентът на утилизация.","ER = 250/1000 ≈ 25% — the utilisation coefficient.")},
 {q:L("Защо кривата е S-образна?","Why is the curve sigmoid?"),
  opts:[L("Всеки хем свързва O₂ независимо","Each haem binds O₂ independently"),L("2,3-BPG блокира хемите","2,3-BPG blocks the haems"),L("PO₂ в еритроцита е по-ниско","PO₂ inside the red cell is lower"),L("Свързаният O₂ вдига афинитета на другите хеми (T → R)","Bound O₂ raises the affinity of the other haems (T → R)")],a:3,lvl:"U",stg:4,
  why:[L("Независими места дават хипербола (като миоглобина).","Independent sites give a hyperbola (like myoglobin)."),
   L("BPG не сяда на хема, а в кухината между β-веригите.","BPG binds not to haem but in the cavity between the β chains."),
   L("PO₂ в еритроцита и плазмата се изравнява бързо.","PO₂ in the red cell equilibrates quickly with plasma."),
   L("Вярно: кооперативност — тетрамерът минава от T в R и nH ≈2,7.","Correct: cooperativity — the tetramer switches from T to R and nH ≈2.7.")],
  expl:L("В модела R-тетрамерите са 94 % в артерията и 63 % във вената.","In the model R tetramers are 94% in the artery and 63% in the vein.")},
 {q:L("pH пада от 7,40 на 7,20. Какво става?","pH falls from 7.40 to 7.20. What happens?"),
  opts:[L("P50 ↓, Hb задържа O₂","P50 ↓, Hb holds on to O₂"),L("P50 ↑ до ≈32; при същото VO₂ PvO₂ ≈46 mmHg","P50 ↑ to ≈32; at the same VO₂ PvO₂ ≈46 mmHg"),L("SaO₂ пада под 80 %","SaO₂ falls below 80%"),L("Нищо: pH влияе само на CO₂","Nothing: pH affects only CO₂")],a:1,lvl:"U",stg:5,
  why:[L("Ацидозата намалява афинитета, не го вдига.","Acidosis lowers affinity; it does not raise it."),
   L("Вярно: ефект на Бор — O₂ се отдава при по-високо PO₂ в тъканта.","Correct: Bohr effect — O₂ is released at a higher tissue PO₂."),
   L("На платото SaO₂ пада само до ≈95 %.","On the plateau SaO₂ falls only to ≈95%."),
   L("H⁺ се свързва с Hb и стабилизира T, затова мести кривата.","H⁺ binds to Hb and stabilises T, so it shifts the curve.")],
  expl:L("Моделът: P50 26,8 → 32,2; SaO₂ 97 → 95 %; PvO₂ 40 → 46.","Model: P50 26.8 → 32.2; SaO₂ 97 → 95%; PvO₂ 40 → 46.")},
 {q:L("Какво е ефектът на Haldane?","What is the Haldane effect?"),
  opts:[L("Оксигенирането на Hb изтласква CO₂ и H⁺ от кръвта","Oxygenation of Hb drives CO₂ and H⁺ out of blood"),L("CO₂ намалява афинитета на Hb към O₂","CO₂ lowers Hb affinity for O₂"),L("CO₂ се свързва с хема","CO₂ binds to haem"),L("Обмен Cl⁻/HCO₃⁻ в бъбрека","Cl⁻/HCO₃⁻ exchange in the kidney")],a:0,lvl:"U",stg:6,
  why:[L("Вярно: оксиHb е по-силна киселина; Haldane дава ≈½ от CO₂ обмена.","Correct: oxyHb is a stronger acid; Haldane gives ≈½ of CO₂ exchange."),
   L("Това е ефектът на Бор — обратната страна на същата връзка.","That is the Bohr effect — the other side of the same linkage."),
   L("CO₂ се свързва с аминогрупите на глобина (карбамино), не с хема.","CO₂ binds to globin amino groups (carbamino), not to haem."),
   L("Хлоридното изместване е в еритроцита, не в бъбрека.","The chloride shift happens in the red cell, not the kidney.")],
  expl:L("Моделът: ≈1,9 от 4 mL/dL CO₂ се дължат на Haldane.","Model: ≈1.9 of 4 mL/dL CO₂ is due to Haldane.")},
 {q:L("PaO₂ пада от 95 на 60 mmHg. Колко пада SaO₂?","PaO₂ falls from 95 to 60 mmHg. How much does SaO₂ fall?"),
  opts:[L("До ≈60 %","To ≈60%"),L("До ≈75 %","To ≈75%"),L("До ≈91 %","To ≈91%"),L("Не се променя","It does not change")],a:2,lvl:"U",stg:2,
  why:[L("Сатурацията не следва PO₂ линейно.","Saturation does not follow PO₂ linearly."),
   L("75 % е при ≈40 mmHg — венозната точка.","75% is at ≈40 mmHg — the venous point."),
   L("Вярно: на платото CaO₂ пада само 19,8 → 18,4 mL/dL.","Correct: on the plateau CaO₂ falls only 19.8 → 18.4 mL/dL."),
   L("Малко пада: платото не е съвсем хоризонтално.","It falls a little: the plateau is not quite flat.")],
  expl:L("Затова SaO₂ под 90 % (PaO₂ < 60) е праг за кислородна терапия.","Hence SaO₂ below 90% (PaO₂ < 60) is the threshold for oxygen therapy.")},
 {q:L("Бегач: Qc 20 L/min, VO₂ 3 L/min, pH 7,30, 39 °C. Коефициентът на утилизация?","Runner: Qc 20 L/min, VO₂ 3 L/min, pH 7.30, 39 °C. Utilisation coefficient?"),
  opts:[L("≈25 %","≈25%"),L("≈50 %","≈50%"),L("≈100 %","≈100%"),L("≈77 %","≈77%")],a:3,lvl:"A",stg:5,
  why:[L("25 % е в покой.","25% is the resting value."),
   L("50 % би бил при VO₂ ≈2 L/min при същия дебит.","50% would apply at VO₂ ≈2 L/min with the same output."),
   L("Венозната кръв никога не се изпразва напълно.","Venous blood is never completely emptied."),
   L("Вярно: avO₂ 15 mL/dL; Бор и топлината вдигат P50 до ≈37 в тъканта.","Correct: avO₂ 15 mL/dL; Bohr and heat raise tissue P50 to ≈37.")],
  expl:L("G&H: 75–85 % при тежко усилие. PvO₂ ≈22 mmHg, SvO₂ ≈21 %.","G&H: 75–85% in heavy exercise. PvO₂ ≈22 mmHg, SvO₂ ≈21%.")},
 {q:L("Мъж от затворен гараж: главоболие, SpO₂ 99 %, PaO₂ 95, COHb 30 %. Вярно е:","Man from a closed garage: headache, SpO₂ 99%, PaO₂ 95, COHb 30%. True:"),
  opts:[L("Оксиметърът чете COHb като O₂Hb; реалната SaO₂ ≈69 %","The oximeter reads COHb as O₂Hb; true SaO₂ ≈69%"),L("SaO₂ е нормална, щом PaO₂ е 95","SaO₂ is normal because PaO₂ is 95"),L("Хипоксията е от ниско PaO₂","The hypoxia is due to low PaO₂"),L("CO мести кривата надясно","CO shifts the curve right")],a:0,lvl:"A",stg:7,
  why:[L("Вярно: CaO₂ ≈14 mL/dL и PvO₂ ≈23 mmHg; нужен е CO-оксиметър.","Correct: CaO₂ ≈14 mL/dL and PvO₂ ≈23 mmHg; a CO-oximeter is needed."),
   L("PaO₂ мери разтворения O₂, не заетите от CO хеми.","PaO₂ measures dissolved O₂, not haems occupied by CO."),
   L("PaO₂ е нормално: проблемът е в Hb.","PaO₂ is normal: the problem lies in Hb."),
   L("CO мести остатъка наляво (P50 ≈16) и пречи на отдаването.","CO shifts the rest to the left (P50 ≈16) and hinders unloading.")],
  expl:L("Лечение: 100 % O₂ (или хипербарен) — гони CO и вдига разтворения O₂.","Treatment: 100% O₂ (or hyperbaric) — displaces CO and raises dissolved O₂.")},
 {q:L("Еднакъв капацитет ≈14 mL/dL: анемия (Hb 10,5) или COHb 30 %. Къде PvO₂ е по-ниско?","Same capacity ≈14 mL/dL: anaemia (Hb 10.5) or COHb 30%. Where is PvO₂ lower?"),
  opts:[L("При анемията","In anaemia"),L("При CO (≈23 срещу ≈34 mmHg)","With CO (≈23 vs ≈34 mmHg)"),L("Еднакво","Equal"),L("При CO, защото PaO₂ пада","With CO, because PaO₂ falls")],a:1,lvl:"A",stg:7,
  why:[L("При анемията кривата е нормална и O₂ се отдава лесно.","In anaemia the curve is normal and O₂ unloads easily."),
   L("Вярно: останалият Hb при CO е с по-висок афинитет (крива наляво).","Correct: with CO the remaining Hb has higher affinity (left shift)."),
   L("Капацитетът е същият, но формата на кривата не е.","Capacity is equal, but the curve shape is not."),
   L("PaO₂ е 95 и в двата случая.","PaO₂ is 95 in both cases.")],
  expl:L("Затова CO е по-опасен от анемия със същото съдържание на O₂.","That is why CO is more dangerous than anaemia with the same O₂ content.")},
 {q:L("Алпинист: PaO₂ 50, BPG 7,5 mM. Какво печели от високия BPG?","Climber: PaO₂ 50, BPG 7.5 mM. What does the high BPG gain?"),
  opts:[L("SaO₂ расте до 97 %","SaO₂ rises to 97%"),L("P50 пада и Hb хваща повече O₂","P50 falls and Hb loads more O₂"),L("SaO₂ пада 88 → 84 %, но PvO₂ расте 34 → 36 mmHg","SaO₂ falls 88 → 84% but PvO₂ rises 34 → 36 mmHg"),L("Нищо: BPG действа само в плода","Nothing: BPG acts only in the fetus")],a:2,lvl:"A",stg:3,
  why:[L("При PaO₂ 50 SaO₂ остава ≈84–88 %.","At PaO₂ 50 SaO₂ stays ≈84–88%."),
   L("BPG вдига P50, не го сваля.","BPG raises P50; it does not lower it."),
   L("Вярно: O₂ се отдава при по-високо PO₂; Hb 18 компенсира капацитета.","Correct: O₂ unloads at a higher PO₂; Hb 18 makes up the capacity."),
   L("HbF всъщност слабо свързва BPG; при възрастния той действа.","HbF in fact binds BPG weakly; in adults BPG is active.")],
  expl:L("Над ≈5000 m алкалозата от хипервентилация мести кривата обратно наляво.","Above ≈5000 m the alkalosis of hyperventilation shifts the curve back left.")},
 {q:L("Плод: PO₂ в пъпната вена ≈30 mmHg. Как помага HbF?","Fetus: umbilical vein PO₂ ≈30 mmHg. How does HbF help?"),
  opts:[L("P50 ≈19: при 30 mmHg е ≈78 % наситен срещу ≈58 % за HbA","P50 ≈19: at 30 mmHg it is ≈78% saturated vs ≈58% for HbA"),L("Има по-висок P50","It has a higher P50"),L("Свързва BPG по-силно","It binds BPG more strongly"),L("Не е кооперативен","It is not cooperative")],a:0,lvl:"A",stg:7,
  why:[L("Вярно: γ-веригите слабо свързват BPG и кривата е вляво.","Correct: γ chains bind BPG weakly, so the curve lies to the left."),
   L("По-висок P50 би влошил натоварването в плацентата.","A higher P50 would impair loading in the placenta."),
   L("Обратно: HbF свързва BPG по-слабо от HbA.","The reverse: HbF binds BPG less than HbA."),
   L("HbF е тетрамер α₂γ₂ и е кооперативен.","HbF is an α₂γ₂ tetramer and is cooperative.")],
  expl:L("В модела CaO₂ 15,9 срещу 11,7 mL/dL при същото PO₂.","In the model CaO₂ is 15.9 vs 11.7 mL/dL at the same PO₂.")},
 {q:L("Жена с Hb 8 g/dL, Qc 6 L/min, SpO₂ 96 %. Кое е вярно?","Woman with Hb 8 g/dL, Qc 6 L/min, SpO₂ 96%. Which is true?"),
  opts:[L("SaO₂ е ниска","SaO₂ is low"),L("CaO₂ е нормално, щом SaO₂ е нормална","CaO₂ is normal because SaO₂ is normal"),L("PaO₂ е ≈50 mmHg","PaO₂ is ≈50 mmHg"),L("CaO₂ ≈10,6; ER ≈39 %; PvO₂ ≈34 mmHg","CaO₂ ≈10.6; ER ≈39%; PvO₂ ≈34 mmHg")],a:3,lvl:"A",stg:5,
  why:[L("При анемия SaO₂ и PaO₂ са нормални.","In anaemia SaO₂ and PaO₂ are normal."),
   L("Съдържанието зависи от Hb: 1,34·8·0,96 ≈ 10,3 + 0,3.","Content depends on Hb: 1.34·8·0.96 ≈ 10.3 + 0.3."),
   L("Белият дроб е здрав, PaO₂ е 95.","The lung is healthy; PaO₂ is 95."),
   L("Вярно: тъканите вадят по-голям дял, BPG вдига P50 до ≈29.","Correct: tissues extract a larger share, BPG raises P50 to ≈29.")],
  expl:L("Компенсации: ↑ дебит, ↑ BPG, ↑ утилизация.","Compensation: ↑ output, ↑ BPG, ↑ extraction.")},
];
const EXP=[
 {q:L("Намали pH на 7,20. Какво става с P50 и PvO₂?","Lower pH to 7.20. What happens to P50 and PvO₂?"),
  opts:["P50 ≈32, PvO₂ ≈46 mmHg","P50 ≈22, PvO₂ ≈34",L("Без промяна","No change")],a:0,set:{"pre": "norm", "sl": {"pH": 7.2}},
  expl:L("Бор: O₂ се отдава при по-високо PO₂, а SaO₂ пада само до 95 %.","Bohr: O₂ is released at a higher PO₂, while SaO₂ falls only to 95%.")},
 {q:L("Пусни „Физическо усилие“. Колко е коефициентът на утилизация?","Run “Exercise”. What is the utilisation coefficient?"),
  opts:[L("≈25 %","≈25%"),L("≈77 %","≈77%"),L("≈50 %","≈50%")],a:1,set:{"pre": "ex"},
  expl:L("avO₂ 15 mL/dL от CaO₂ 19,4; PvO₂ 22; без Бор и топлина би било ≈19.","avO₂ 15 mL/dL of CaO₂ 19.4; PvO₂ 22; without Bohr and heat ≈19.")},
 {q:L("При „Надморска височина“ върни BPG на 5 mM. Какво става?","In “High altitude” set BPG back to 5 mM. What happens?"),
  opts:[L("SaO₂ 84 → 88 %, PvO₂ 36 → 34 mmHg","SaO₂ 84 → 88%, PvO₂ 36 → 34 mmHg"),L("SaO₂ пада до 70 %","SaO₂ falls to 70%"),L("Нищо","Nothing")],a:0,set:{"pre": "alt", "sl": {"BPG": 5}},
  expl:L("BPG жертва малко натоварване за по-добро отдаване.","BPG trades a little loading for better unloading.")},
 {q:L("„Отравяне с CO“: какво показват оксиметърът и реалната SaO₂?","“CO poisoning”: what do the oximeter and the true SaO₂ show?"),
  opts:[L("SpO₂ ≈69 %, SaO₂ ≈69 %","SpO₂ ≈69%, SaO₂ ≈69%"),L("SpO₂ ≈99 %, SaO₂ ≈97 %","SpO₂ ≈99%, SaO₂ ≈97%"),L("SpO₂ ≈99 %, SaO₂ ≈69 %","SpO₂ ≈99%, SaO₂ ≈69%")],a:2,set:{"pre": "co"},
  expl:L("Капацитет 14 mL/dL, P50 ≈16, PvO₂ ≈23 mmHg.","Capacity 14 mL/dL, P50 ≈16, PvO₂ ≈23 mmHg.")},
 {q:L("PaO₂ 30 (пъпна вена) и HbF 100 %. Колко е SaO₂? Сравни с HbF 0.","PaO₂ 30 (umbilical vein) and HbF 100%. What is SaO₂? Compare with HbF 0."),
  opts:[L("≈78 % (HbA ≈58 %)","≈78% (HbA ≈58%)"),L("≈58 %","≈58%"),L("≈97 %","≈97%")],a:0,set:{"pre": "norm", "sl": {"PaO2": 30, "HbF": 100}},
  expl:L("P50 19 срещу 26,8: HbF товари O₂ при ниско PO₂.","P50 19 vs 26.8: HbF loads O₂ at low PO₂.")},
];
const gl=[
 {t:L("Кислородна дисоциационна крива","Oxygen dissociation curve"),re:"дисоциационн[а-я]* крив[а-я]*",d:L("SO₂ спрямо PO₂; S-образна заради кооперативността.","SO₂ versus PO₂; sigmoid because of cooperativity.")},
 {t:"P50",re:"P50|P₅₀",d:L("PO₂ при 50 % сатурация; норма 26,8 mmHg.","PO₂ at 50% saturation; normal 26.8 mmHg.")},
 {t:L("Кооперативност","Cooperativity"),re:"кооперативн[а-я]*",d:L("Свързаният O₂ вдига афинитета на другите хеми (T → R).","Bound O₂ raises the affinity of the other haems (T → R).")},
 {t:L("T и R състояние","T and R states"),re:"[TR] състояни[а-я]*|напрегнат[а-я]* състояни[а-я]*|отпуснат[а-я]* състояни[а-я]*",d:L("T — нисък афинитет (дезокси); R — висок (окси).","T — low affinity (deoxy); R — high (oxy).")},
 {t:L("Ефект на Бор","Bohr effect"),re:"ефект[а-я]* на Бор",d:L("↑H⁺ и CO₂ мести кривата надясно и улеснява отдаването.","↑H⁺ and CO₂ shift the curve right and ease unloading.")},
 {t:L("Ефект на Haldane","Haldane effect"),re:"ефект[а-я]* на Haldane|ефект[а-я]* на Холдейн",d:L("Оксигенирането на Hb изтласква CO₂ от кръвта.","Oxygenation of Hb drives CO₂ out of blood.")},
 {t:"2,3-BPG",re:"2,3-BPG|2,3-бисфосфоглицерат[а-я]*",d:L("Свързва се с дезоксиHb и вдига P50; ↑ при хипоксия.","Binds deoxyHb and raises P50; ↑ in hypoxia.")},
 {t:L("Фетален хемоглобин","Fetal haemoglobin"),re:"фетал[а-я]* хемоглобин[а-я]*|HbF",d:L("α₂γ₂; слабо свързва BPG; P50 ≈19 mmHg.","α₂γ₂; binds BPG weakly; P50 ≈19 mmHg.")},
 {t:L("Карбоксихемоглобин","Carboxyhaemoglobin"),re:"карбоксихемоглобин[а-я]*|COHb",d:L("Hb с CO (250× афинитет): ↓ капацитет, крива наляво.","Hb with CO (250× affinity): ↓ capacity, left shift.")},
 {t:L("Метхемоглобин","Methaemoglobin"),re:"метхемоглобин[а-я]*|MetHb",d:L("Fe³⁺ не свързва O₂ и мести кривата наляво.","Fe³⁺ does not bind O₂ and shifts the curve left.")},
 {t:L("Коефициент на утилизация","Utilisation coefficient"),re:"коефициент[а-я]* на утилизация",d:L("avO₂/CaO₂: 25 % в покой, до 75–85 % при усилие.","avO₂/CaO₂: 25% at rest, up to 75–85% in exercise.")},
 {t:L("Съдържание на O₂","O₂ content"),re:"съдържание[то]* на O₂|кислородн[а-я]* съдържание",d:L("C = 1,34·Hb·SO₂ + 0,003·PO₂; норма ≈20 mL/dL.","C = 1.34·Hb·SO₂ + 0.003·PO₂; normal ≈20 mL/dL.")},
];
/*GEN:END*/

  // експериментите: скритите параметри (HbF и др.) отиват в ev, видимите — в sl
  const EXPV = EXP.map((e, i) => { const sl = {}, hid = {}; Object.entries(e.set.sl || {}).forEach(([k, v]) => (KEYS.includes(k) ? sl : hid)[k] = v);
    const o = { pre: e.set.pre, sl }; if (Object.keys(hid).length) { EV["x" + i] = hidEv(hid); o.ev = "x" + i; } return Object.assign({}, e, { set: o }); });

  function view(main) {
    HID = HID0(); reset(M.params0());
    const cfg = {
      key: ID, h2: L("Хемоглобин и кислородна дисоциационна крива", "Haemoglobin and the oxygen dissociation curve"),
      lead: L("Сигмоидната крива показва колко от хемоглобина носи O₂ при дадено PO₂: плато в белия дроб, стръмен участък в тъканта. Топлина, ниско pH, високо PCO₂ и BPG я местят надясно (ефект на Бор) — Hb отдава повече O₂.", "The sigmoid curve shows how much haemoglobin carries O₂ at a given PO₂: a plateau in the lung, a steep part in the tissue. Heat, low pH, high PCO₂ and BPG shift it right (Bohr effect), so Hb releases more O₂."),
      ch: 450, cw: 640, speed: 4, dtmax: 0.1, hmax: 120, recdt: 0.5, sl: SL.map(o => Object.assign({}, o, o.unit ? { unit: T_(o.unit) } : {})), pre: PRE, exp: EXPV,
      ev: Object.fromEntries(Object.entries(EV).map(([k, v]) => [k, { l: T_(v.l), f: v.f }])),
      init: p => reset(p),
      step(s, p, dt) { if (!(dt > 0)) return; S.p = full(p); S.s = Object.assign(s, M.step(s, S.p, dt)); S.t += dt; },
      rec: () => [S.t, M.derived(S.s, S.p).SvO2],
      calc: () => null, stats: () => stats(), note: () => note(), draw, plots: [],
      legend: `<span><i style="background:${C.ox}"></i>${T_(L("артериална крива / O₂Hb", "arterial curve / O₂Hb"))}</span><span><i style="background:${C.de}"></i>${T_(L("венозна крива (Бор)", "venous curve (Bohr)"))}</span><span><i style="background:${C.bl}"></i>${T_(L("съдържание на O₂", "O₂ content"))}</span><span><i style="background:${C.or}"></i>${T_(L("a–v разлика, Haldane", "a–v difference, Haldane"))}</span>`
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
  zRegister(ID, { name: L("Хемоглобин и кислородна дисоциационна крива", "Haemoglobin and the oxygen dissociation curve"), view, tests, exp: EXPV, gl, en: EN });
})();
