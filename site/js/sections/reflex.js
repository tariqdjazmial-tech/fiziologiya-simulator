/* ===== reflex: Рефлекси и мускулно вретено — модел, изглед, тест (надградена тема) =====
   Спецификация: design/topics/reflex/spec.json. Източници: Guyton & Hall гл. 54–55.
   Модел: време в ms, вътрешна стъпка 0,05 ms; изгледът върви 1 s = 40 ms. */
(function () {
  "use strict";
  const ID = "reflex";
  // ---------- МОДЕЛ (чист JS; тест: node design/tools/spec-test.mjs reflex) ----------
// Рефлекс на разтягане (коленен) — референтен модел (spec: design/topics/reflex/spec.json).
// Време: ms. Вътрешна стъпка DT = 0,05 ms (фиксирана: step натрупва dt → детерминирано при всеки dt на изгледа).
// Път: удар → разтягане на четириглавия → Ia (вретено) → задни корени → синапс върху α-МН (+ Ia интерневрон → IPSP на антагониста)
//      → α-аксон → НМС → Ca²⁺/сила → подбедрица (махало със затихване). Закъсненията по нервите са кръгови буфери bI/bA.
// Събитие „Удар с чукчето“: M.tap(s) (нулира следенето; синаптичната депресия w остава). При p.tap0 = 1 init удря в t = 0 (за теста).
// Вътрешни (не са за 3D): k, acc, on, cI, cA, tI0, tA0, bI, bA. Махало: I·θ'' = F·r − m·g·rc·sinθ − b·θ' − kp·θ (SI вътре; θ в ° навън).
const M=(function(){
const cl=(x,a,b)=>Math.max(a,Math.min(b,x)),DT=0.05,N=2400,D2R=Math.PI/180,E2=Math.exp(2);
const M={
params0:()=>({hit:60,gam:50,sup:100,cv:100,blk:0,ia:100,tap0:0,
 L:0.55,vIa0:70,vA0:60,dsyn:0.7,dnmj:0.8,tauT:4,Atap:0.02,r:0.045,
 Ia0:8,Gs:4,Gd:0.4,Vr:-67,Vth:-55,wR:20,Ke:0.38,Kd:5,Kpre:0.6,Ki:0.03,kIb:0.2,Kib:0.02,
 t1:1,t2:4,kdep:4e-4,IaB:20,trec:1000,ti:3,Kahp:1,tAHP:60,          // AHP: mV/ms на единица R; τ 60 ms
 EPP0:60,SFlo:2,SFhi:4,kc:0.6,tc:25,tF:30,Fmax:1500,
 Ii:0.35,mgr:11,bd:0.9,kp:2}),
gF:p=>0.75+0.5*p.gam/100,
R:(V,p)=>cl((V-p.Vth)/p.wR,0,1),               // набиране на α-пула: прагове −55…−35 mV (среден ≈ −45) (принцип на размера)
vI:p=>p.vIa0*p.cv/100, vA:p=>p.vA0*p.cv/100,
dI:p=>p.L/M.vI(p)*1000+p.dsyn, dA:p=>p.L/M.vA(p)*1000+p.dnmj,
nmt:p=>{const b=cl(p.blk/100,0,1),need=b>=1?1e9:1/(1-b);return cl((p.SFhi-need)/(p.SFhi-p.SFlo),0,1)},
// разтягане на вретеното (mm, mm/s): удар (импулс с форма u²e^{2(1−u)}, връх при tauT) + ъгъл на коляното (рамо r)
stretch(s,p){const A=p.Atap*p.hit,u=s.tt/p.tauT,on=s.tt>=0&&s.tt<300;
 const xt=on?A*u*u*Math.exp(2*(1-u)):0,vt=on?A*E2*(2*u/p.tauT)*Math.exp(-2*u)*(1-u)*1000:0;
 return [xt-p.r*1000*s.th*D2R, vt-p.r*1000*s.om*D2R]},
Ia(s,p){const x=M.stretch(s,p);return cl(M.gF(p)*(p.Ia0+p.Gs*x[0]+p.Gd*x[1]),0,500)},
V(s,p){return Math.min(-30,p.Vr+p.Kd*(1-p.sup/100)+s.epsp-s.ahp-p.Kib*p.kIb*s.F)},   // средният Vm на пула не надхвърля −30 mV
tap(s){s.tt=0;s.pk=0;s.lat=-1;s.nb=0;s.on=0;s.IaPk=0;s.faPk=0;s.Vpk=-90;s.EPPpk=0;s.ipPk=0;s.tI0=-1e9;s.tA0=-1e9;s.cI=0;s.cA=0;return s},
init(p){const s={tt:1e6,th:0,om:0,zI:0,w:1,epsp:0,ipsp:0,ahp:0,ca:0,F:0,IaC:0,aM:0,k:0,acc:0,
  pk:0,lat:-1,nb:0,on:0,IaPk:0,faPk:0,Vpk:-90,EPPpk:0,ipPk:0,tI0:-1e9,tA0:-1e9,cI:0,cA:0,bI:new Array(N).fill(0),bA:new Array(N).fill(0)};
 for(let i=0;i<6000;i++)M.sub(s,p);              // 300 ms покой: тонус, буфери
 M.tap(s);s.tt=1e6;if(p.tap0)s.tt=0;return s},
sub(s,p){const k=s.k,Ia=M.Ia(s,p);s.bI[k]=Ia;
 const nI=Math.min(N-1,Math.round(M.dI(p)/DT)),nA=Math.min(N-1,Math.round(M.dA(p)/DT));
 s.IaC=s.bI[(k-nI+N)%N]*cl(p.ia/100,0,1);
 const tdis=2*(100/Math.max(5,p.cv)-1);                 // временна дисперсия на залпа при демиелинизация
 s.zI+=(s.IaC-s.zI)*DT/(p.t1+tdis);
 // постактивационна депресия на Ia→α синапса (фазови залпове > IaB; възстановяване τ = trec); по-слаба при загубено низходящо влияние
 s.w+=((1-s.w)/p.trec-p.kdep*(0.25+0.75*p.sup/100)*s.w*Math.max(0,s.IaC-p.IaB))*DT;
 s.epsp+=(p.Ke*(1+p.Kpre*(1-p.sup/100))*s.w*s.zI-s.epsp)*DT/p.t2;
 s.ipsp+=(p.Ki*s.zI-s.ipsp)*DT/p.ti;
 const V=M.V(s,p),R=M.R(V,p);
 s.ahp+=(p.Kahp*R-s.ahp/p.tAHP)*DT;
 s.bA[k]=R;s.aM=s.bA[(k-nA+N)%N];
 const u=s.aM*M.nmt(p);
 s.ca+=(p.kc*u*(1-s.ca)-s.ca/p.tc)*DT;
 s.F+=(p.Fmax*s.ca-s.F)*DT/p.tF;
 const th=s.th*D2R,w=s.om*D2R,h=DT/1000,tq=s.F*p.r-p.mgr*Math.sin(th)-p.bd*w-p.kp*th;
 let w2=w+tq/p.Ii*h,th2=th+w2*h;
 if(th2>90*D2R){th2=90*D2R;w2=Math.min(0,w2)}if(th2<-40*D2R){th2=-40*D2R;w2=Math.max(0,w2)}
 s.th=th2/D2R;s.om=w2/D2R;s.k=(k+1)%N;s.tt+=DT;
 // следене след удара
 if(s.tt<5000){const thrI=M.gF(p)*p.Ia0+40;
  if(Ia>thrI&&!s.cI){s.cI=1;s.tI0=s.tt}else if(Ia<thrI-10)s.cI=0;
  if(R>0.05&&!s.cA){s.cA=1;s.tA0=s.tt}else if(R<0.02)s.cA=0;
  if(u>0.05&&!s.on){s.on=1;s.nb++;if(s.lat<0)s.lat=s.tt}else if(u<0.01)s.on=0;
  s.pk=Math.max(s.pk,s.th);s.IaPk=Math.max(s.IaPk,Ia);s.faPk=Math.max(s.faPk,100*R);s.Vpk=Math.max(s.Vpk,V);s.ipPk=Math.max(s.ipPk,s.ipsp);
  s.EPPpk=Math.max(s.EPPpk,p.EPP0*(1-cl(p.blk/100,0,1))*cl(s.aM*4,0,1))}},
step(s,p,dt){s.acc+=dt;let n=0;while(s.acc>=DT&&n<60000){M.sub(s,p);s.acc-=DT;n++}if(n>=60000)s.acc=0;return s},
derived(s,p){const x=M.stretch(s,p),V=M.V(s,p),R=M.R(V,p),nm=M.nmt(p),b=cl(p.blk/100,0,1),
  dI=M.dI(p),dA=M.dA(p),fI=(s.tt-s.tI0)/dI,fA=(s.tt-s.tA0)/dA;
 return {Ia:M.Ia(s,p),xs:x[0],vs:x[1],V,fa:100*R,Vh:-65-s.ipsp,In:cl(s.zI/150,0,1),
  EPP:p.EPP0*(1-b)*cl(s.aM*4,0,1),nmt:100*nm,emg:s.aM*nm,Ib:p.kIb*s.F,T:s.F*p.r,
  vIa:M.vI(p),vA:M.vA(p),dIa:dI,dA,pIa:fI>=0&&fI<=1?fI:-1,pA:fA>=0&&fA<=1?fA:-1,
  gHz:40*p.gam/100,ham:s.tt>=0&&s.tt<3*p.tauT?1-s.tt/(3*p.tauT):0}}};
return M})();

  (window.__M = window.__M || {})[ID] = M;
  if (typeof zRegister !== "function") return;                           // в Node спираме тук
  const T_ = x => (window.T ? window.T(x) : x), EN = (window.__EN = window.__EN || {}), L = (bg, en) => { if (en) EN[bg] = en; return bg; };
  const f = (v, d) => (Number.isFinite(v) ? (typeof fmt === "function" ? fmt(v, d) : v.toFixed(d)) : "—").replace("-", "−");
  const C = { ia: "#1c7ed6", al: "#e03131", gam: "#7048e8", inh: "#e64980", glu: "#9c36b5", mus: "#b5523b", spi: "#c0705a", bone: "#b8aea6", grey: "#868e96", na: "#f76707" };

  // ---------- СЪСТОЯНИЕ ----------
  const S = (window.__S = window.__S || {})[ID] = { p: M.params0(), s: null, t: 0 };
  S.s = M.init(S.p);
  let HID = {};                                  // скрити параметри на избрания пресет (ia)
  const mkPre = (n, set, info, hid) => { const o = { n, info, ev: "tap" }; Object.defineProperty(o, "set", { enumerable: true, get() { HID = hid || {}; return set; } }); return o; };
  const PRE = {
    norm: mkPre(L("Здрав човек", "Healthy person"), {}, L("Латентност ≈20 ms, Ia ≈210 Hz, EPSP до ≈ −42 mV, ≈26°. Натисни „Удар с чукчето“.", "Latency ≈20 ms, Ia ≈210 Hz, EPSP up to ≈ −42 mV, ≈26°. Press 'Hammer tap'.")),
    jen: mkPre(L("Маневра на Ендрасик", "Jendrassik manoeuvre"), { gam: 100, sup: 90 }, L("γ 100 %, по-малко низходящо инхибиране: Ia ≈270 Hz, EPSP ≈ −34 mV, ≈32°.", "γ 100 %, less descending inhibition: Ia ≈270 Hz, EPSP ≈ −34 mV, ≈32°.")),
    neuro: mkPre(L("Периферна невропатия", "Peripheral neuropathy"), { cv: 60 }, L("Ia 42, α 36 m/s, 30 % от Ia загубени, залпът се разсейва: ≈33 ms, ≈8°.", "Ia 42, α 36 m/s, 30 % of Ia lost, the volley disperses: ≈33 ms, ≈8°."), { ia: 70 }),
    umn: mkPre(L("Увреда на горен мотоневрон (спастичност)", "Upper motor neuron lesion (spasticity)"), { sup: 0 }, L("Без низходящо инхибиране α-МН е на −57 mV: ≈41°, 4 съкращения за 2 s — клонус.", "Without descending inhibition the α-MN sits at −57 mV: ≈41°, 4 contractions in 2 s — clonus.")),
    cur: mkPre(L("Кураре", "Curare"), { blk: 90 }, L("90 % от nAChR заети: Ia и α провеждат, EPP ≈6 mV < праг ≈20 mV, кракът не мърда.", "90 % of nAChR occupied: Ia and α conduct, EPP ≈6 mV < threshold ≈20 mV, the leg stays still."))
  };
  const KEYS = ["hit", "gam", "sup", "cv", "blk"];
  const full = p => { const o = M.params0(); KEYS.forEach(k => { if (p[k] != null) o[k] = p[k]; }); return Object.assign(o, HID); };
  const EV = { tap: { l: L("Удар с чукчето", "Hammer tap"), f: s => { M.tap(s); resetB(); } } };

  // ---------- БУФЕРИ ЗА СЛЕДИТЕ И ИМПУЛСИТЕ ----------
  const REC = ["xs", "Ia", "V", "fa", "emg", "th"], WIN = 170;
  let B = null, EI = [], EA = [], phI = 0, phA = 0, lastR = -1;
  function resetB() { B = { t: [] }; REC.forEach(k => B[k] = []); lastR = -1; }
  function resetP() { EI = []; EA = []; phI = 0; phA = 0; resetB(); }
  resetP();
  function push(s, dt) {
    const d = M.derived(s, S.p);
    phI += d.Ia * dt / 1000; phA += d.fa * dt / 1000;
    for (let n = 0; phI >= 1 && n < 6; n++, phI--) EI.push(S.t);
    for (let n = 0; phA >= 1 && n < 6; n++, phA--) EA.push(S.t);
    while (EI.length && S.t - EI[0] > 60) EI.shift();
    while (EA.length && S.t - EA[0] > 60) EA.shift();
    if (s.tt >= 0 && s.tt <= 3000 && (lastR < 0 || s.tt - lastR >= 0.5)) {
      lastR = s.tt; B.t.push(s.tt); REC.forEach(k => B[k].push(k === "th" ? s.th : k === "emg" ? d.emg : k === "V" ? d.V : d[k]));
      while (B.t.length && B.t[0] < s.tt - WIN - 10) { B.t.shift(); REC.forEach(k => B[k].shift()); }
    }
  }

  // ---------- ИЗГЛЕД ----------
  const SL = [
    { k: "hit", label: L("Сила на удара", "Tap strength"), min: 5, max: 100, step: 5, value: 60, unit: "%", hint: L("60 % ≈ 1,2 mm разтягане", "60 % ≈ 1.2 mm stretch") },
    { k: "gam", label: L("γ-тонус (Ендрасик)", "γ tone (Jendrassik)"), min: 0, max: 100, step: 5, value: 50, unit: "%", hint: L("50 % ≈ 20 Hz γ", "50 % ≈ 20 Hz γ") },
    { k: "sup", label: L("Низходящо инхибиране", "Descending inhibition"), min: 0, max: 100, step: 5, value: 100, unit: "%", hint: L("0 = увреда на горен МН", "0 = upper motor neuron lesion") },
    { k: "cv", label: L("Проводимост (миелин)", "Conduction (myelin)"), min: 10, max: 100, step: 5, value: 100, unit: "%", hint: L("100 % = Ia 70, α 60 m/s", "100 % = Ia 70, α 60 m/s") },
    { k: "blk", label: L("Блок на НМС (nAChR)", "NMJ block (nAChR)"), min: 0, max: 100, step: 5, value: 0, unit: "%", hint: L("кураре", "curare") }
  ];
  const TX = {
    brain: L("Горен мотоневрон", "Upper motor neuron"), cord: L("Гръбначен мозък L3–L4", "Spinal cord L3–L4"), quad: L("Квадрицепс", "Quadriceps"), spin: L("вретено", "spindle"),
    ia: L("Ia влакно", "Ia fibre"), al: L("α-аксон", "α axon"), gam: L("γ-влакно", "γ fibre"), inter: L("интерневрон", "interneuron"), flex: L("Сгъвачи", "Flexors"),
    desc: L("низходящо инхибиране", "descending inhibition"), tap: L("удар", "tap"), tapHint: L("Натисни „Удар с чукчето“", "Press 'Hammer tap'"),
    stretch: L("дължина, mm", "length, mm"), iaHz: L("Ia, Hz", "Ia, Hz"), epsp: L("α-МН Vm, mV", "α-MN Vm, mV"), alHz: L("α, Hz", "α, Hz"), emg: L("ЕМГ, отн.", "EMG, rel."), ang: L("изпъване на коляното, °", "knee extension, °"),
    thr: L("праг", "threshold"), ms: L("време от удара, ms", "time from tap, ms"), lat: L("латентност", "latency"), knee: L("колянна става", "knee joint")
  };
  function draw(g, p, R, t) {
    const P = S.p, s = S.s, d = M.derived(s, P), F = "Commissioner, sans-serif", W = 640, H = 450;
    g.fillStyle = "#16181c"; g.fillRect(0, 0, W, H); g.textBaseline = "alphabetic"; g.textAlign = "left";
    const txt = (str, x, y, sz, col, w, al) => { g.font = (w || 400) + " " + sz + "px " + F; g.fillStyle = col || "rgba(255,255,255,.85)"; g.textAlign = al || "left"; g.fillText(str, x, y); g.textAlign = "left"; };
    const poly = (a, col, w, dash) => { g.strokeStyle = col; g.lineWidth = w; g.setLineDash(dash || []); g.beginPath(); a.forEach((q, i) => i ? g.lineTo(q[0], q[1]) : g.moveTo(q[0], q[1])); g.stroke(); g.setLineDash([]); };
    const at = (a, fr) => { let tot = 0; const ls = []; for (let i = 1; i < a.length; i++) { const l = Math.hypot(a[i][0] - a[i - 1][0], a[i][1] - a[i - 1][1]); ls.push(l); tot += l; }
      let r = fr * tot; for (let i = 0; i < ls.length; i++) { if (r <= ls[i]) { const u = r / ls[i]; return [a[i][0] + (a[i + 1][0] - a[i][0]) * u, a[i][1] + (a[i + 1][1] - a[i][1]) * u]; } r -= ls[i]; } return a[a.length - 1]; };
    const dot = (x, y, r, col) => { g.fillStyle = col; g.beginPath(); g.arc(x, y, r, 0, 7); g.fill(); };
    // --- схема на дъгата ---
    const IA = [[32, 268], [32, 110], [180, 110], [206, 142]], AL = [[212, 158], [212, 215], [75, 215], [65, 262]], GA = [[190, 172], [190, 200], [46, 200], [44, 262]];
    g.fillStyle = "rgba(255,255,255,.06)"; g.fillRect(150, 82, 152, 122); g.strokeStyle = "rgba(255,255,255,.3)"; g.lineWidth = 1; g.strokeRect(150, 82, 152, 122);
    txt(T_(TX.cord), 156, 96, 10.5, "rgba(255,255,255,.7)");
    // низходящ път
    g.fillStyle = "rgba(255,255,255,.06)"; g.fillRect(200, 10, 104, 26); g.strokeStyle = C.grey; g.strokeRect(200, 10, 104, 26); txt(T_(TX.brain), 252, 27, 11, "rgba(255,255,255,.9)", 600, "center");
    poly([[252, 36], [252, 100], [226, 146]], C.grey, 1 + 5 * P.sup / 100);
    txt(T_(TX.desc) + " " + f(P.sup, 0) + " %", 244, 58, 10.5, "rgba(255,255,255,.75)", 400, "right");
    // влакна
    const dim = P.ia / 100; g.globalAlpha = .35 + .65 * dim; poly(IA, C.ia, 2.4); g.globalAlpha = 1;
    poly(AL, C.al, 2.4); poly(GA, C.gam, 1.6, [4, 3]);
    poly([[200, 110], [262, 110], [262, 140]], C.ia, 1.4, [3, 3]);
    poly([[262, 160], [262, 252]], C.inh, 2); g.fillStyle = C.inh; g.fillRect(254, 250, 16, 3);
    dot(212, 150, 8, C.al); dot(262, 150, 7, C.inh); dot(190, 174, 5, C.gam); dot(206, 140, 3, C.glu);
    txt(T_(TX.inter), 268, 176, 10.5, C.inh); txt(T_(TX.ia), 76, 104, 11, C.ia, 600); txt(T_(TX.al), 86, 232, 11, C.al, 600); txt("γ", 118, 196, 11, C.gam, 600);
    g.fillStyle = "rgba(255,255,255,.06)"; g.fillRect(206, 256, 96, 28); g.strokeStyle = C.inh; g.lineWidth = 1.2; g.strokeRect(206, 256, 96, 28); txt(T_(TX.flex) + " ⊖", 254, 274, 11, "rgba(255,255,255,.9)", 600, "center");
    // квадрицепс и вретено
    g.fillStyle = C.mus; g.globalAlpha = .45 + .5 * Math.min(1, d.emg * 2); g.fillRect(14, 262, 100, 34); g.globalAlpha = 1; g.strokeStyle = C.mus; g.lineWidth = 1.5; g.strokeRect(14, 262, 100, 34);
    txt(T_(TX.quad), 70, 288, 11.5, "#fff", 600, "left");
    g.fillStyle = C.spi; g.beginPath(); g.ellipse(34, 276, 16, 5, 0, 0, 7); g.fill(); g.strokeStyle = C.ia; g.lineWidth = 1.6; g.beginPath(); g.ellipse(34, 276, 9, 3, 0, 0, 7); g.stroke();
    txt(T_(TX.spin), 18, 311, 10.5, C.spi);
    // импулси
    g.save(); { EI.forEach(te => { const fr = (S.t - te) / d.dIa; if (fr >= 0 && fr <= 1) { const q = at(IA, fr); dot(q[0], q[1], 3.8, "#fff"); dot(q[0], q[1], 2.6, C.ia); } });
      EA.forEach(te => { const fr = (S.t - te) / d.dA; if (fr >= 0 && fr <= 1) { const q = at(AL, fr); dot(q[0], q[1], 3.8, "#fff"); dot(q[0], q[1], 2.6, C.al); } }); } g.restore();
    txt(f(d.Ia, 0) + " Hz", 36, 124, 11, C.ia, 700); txt(f(d.fa, 0) + " Hz", 218, 232, 11, C.al, 700);
    // ъгломер на коляното
    const cx = 90, cy = 358, Lg = 74, a = s.th * Math.PI / 180;
    txt(T_(TX.knee), 8, 336, 10.5, "rgba(255,255,255,.55)");
    for (let k = 0; k <= 50; k += 10) { const q = k * Math.PI / 180; g.strokeStyle = "rgba(255,255,255,.35)"; g.lineWidth = 1; g.beginPath(); g.moveTo(cx + 60 * Math.sin(q), cy + 60 * Math.cos(q)); g.lineTo(cx + 66 * Math.sin(q), cy + 66 * Math.cos(q)); g.stroke(); if (k % 20 === 0) txt(k + "°", cx + 76 * Math.sin(q), cy + 76 * Math.cos(q) + 4, 9.5, "rgba(255,255,255,.55)"); }
    g.strokeStyle = "rgba(255,255,255,.25)"; g.beginPath(); g.arc(cx, cy, 63, Math.PI / 2 - 50 * Math.PI / 180, Math.PI / 2); g.stroke();
    g.strokeStyle = C.bone; g.lineCap = "round"; g.lineWidth = 9; g.beginPath(); g.moveTo(cx - 80, cy); g.lineTo(cx, cy); g.stroke();
    g.lineWidth = 7; g.beginPath(); g.moveTo(cx, cy); g.lineTo(cx + Lg * Math.sin(a), cy + Lg * Math.cos(a)); g.stroke(); g.lineCap = "butt";
    g.strokeStyle = C.mus; g.lineWidth = 3; g.beginPath(); g.moveTo(cx - 70, cy - 8); g.lineTo(cx + 8, cy - 8); g.lineTo(cx + 12 * Math.cos(a) + 3, cy + 22); g.stroke();
    dot(cx, cy, 6, "#16181c"); g.strokeStyle = "#fff"; g.lineWidth = 1.5; g.beginPath(); g.arc(cx, cy, 6, 0, 7); g.stroke();
    if (s.tt >= 0 && s.tt < 8) { dot(cx + 14, cy + 22, 9, C.na); txt(T_(TX.tap), cx + 28, cy + 26, 11, C.na, 700); }
    txt(f(s.th, 0) + "°", 190, 392, 34, "#fff", 700);
    txt(T_(L("пик", "peak")) + " " + f(s.pk, 0) + "°", 190, 414, 12.5, "rgba(255,255,255,.7)");
    // --- следи ---
    const X0 = 352, XW = 270, lo = Math.max(-5, Math.min(s.tt, 3000) - WIN + 5), hi = lo + WIN, X = tt => X0 + (tt - lo) / WIN * XW;
    const tr = [
      [TX.stretch, "xs", C.spi, -34, 6, [-30, -15, 0], null], [TX.iaHz, "Ia", C.ia, 0, 320, [0, 100, 200, 300], null],
      [TX.epsp, "V", C.glu, -75, -25, [-70, -55, -40], P.Vth], [TX.alHz, "fa", C.al, 0, 100, [0, 50, 100], null], [TX.emg, "emg", C.mus, 0, 1, [0, 1], null], [TX.ang, "th", C.bone, -5, 50, [0, 25, 50], null]];
    const PH = 50, PS = 68, PY = 20;
    tr.forEach((q, i) => {
      const y = PY + i * PS, yy = v => y + PH - (Math.min(q[4], Math.max(q[3], v)) - q[3]) / (q[4] - q[3]) * PH;
      g.fillStyle = "rgba(255,255,255,.05)"; g.fillRect(X0, y, XW, PH); g.strokeStyle = "rgba(255,255,255,.2)"; g.lineWidth = 1; g.strokeRect(X0, y, XW, PH);
      txt(T_(q[0]), X0, y - 5, 11, q[2], 600);
      q[5].forEach(v => { g.fillStyle = "rgba(255,255,255,.1)"; g.fillRect(X0, yy(v), XW, 1); txt(f(v, v > -1 && v < 1 && v !== 0 ? 0 : 0), X0 - 4, yy(v) + 3.5, 9.5, "rgba(255,255,255,.55)", 400, "right"); });
      if (q[6] != null) { g.strokeStyle = C.na; g.setLineDash([5, 3]); g.beginPath(); g.moveTo(X0, yy(q[6])); g.lineTo(X0 + XW, yy(q[6])); g.stroke(); g.setLineDash([]); txt(T_(TX.thr) + " " + f(q[6], 0), X0 + XW - 3, yy(q[6]) - 3, 9.5, C.na, 600, "right"); }
      g.save(); g.beginPath(); g.rect(X0, y, XW, PH); g.clip(); g.strokeStyle = q[2]; g.lineWidth = 1.9; g.beginPath(); let st = false;
      for (let j = 0; j < B.t.length; j++) { const x = X(B.t[j]), v = yy(B[q[1]][j]); if (!st) { g.moveTo(x, v); st = true; } else g.lineTo(x, v); } g.stroke(); g.restore();
    });
    // маркери: удар, Ia, α, ЕМГ
    const mk = [[0, T_(TX.tap), C.na], [s.tI0, "Ia", C.ia], [s.tA0, "α", C.al], [s.lat, "ЕМГ", C.mus]];
    mk.forEach(m => { if (m[0] < 0 && m[1] !== T_(TX.tap)) return; if (m[0] < lo || m[0] > hi || s.tt > 1e5) return; const x = X(m[0]); g.strokeStyle = m[2]; g.lineWidth = 1; g.setLineDash([3, 3]); g.beginPath(); g.moveTo(x, PY - 2); g.lineTo(x, PY + 5 * PS + PH); g.stroke(); g.setLineDash([]); txt(m[1], x + 2, PY + 5 * PS + PH + 11, 9.5, m[2], 700); });
    if (s.tt < 1e5 && s.lat >= 0 && s.lat >= lo) txt(T_(TX.lat) + " " + f(s.lat, 1) + " ms", X0 + XW, PY + 5 * PS + PH + 24, 11.5, "#fff", 700, "right");
    else if (s.tt > 1e5) txt(T_(TX.tapHint), X0 + XW / 2, PY + 5 * PS + PH + 22, 11.5, "rgba(255,255,255,.7)", 600, "center");
    txt(T_(TX.ms) + " " + f(lo, 0) + " … " + f(hi, 0), X0, PY + 5 * PS + PH + 24, 10.5, "rgba(255,255,255,.55)");
  }
  function stats() {
    const s = S.s, P = S.p, d = M.derived(s, P), un = s.tt > 1e5;
    return [[L("Латентност (удар → ЕМГ)", "Latency (tap → EMG)"), s.lat >= 0 ? f(s.lat, 1) + " ms" : "—"], [L("Амплитуда (макс. изпъване)", "Amplitude (max extension)"), f(s.pk, 0) + "°"],
      [L("Пик Ia", "Peak Ia"), un ? "—" : f(s.IaPk, 0) + " Hz"], [L("Пик EPSP (Vm на α-МН)", "Peak EPSP (α-MN Vm)"), un ? "—" : f(s.Vpk, 0) + " mV"],
      [L("Съкращения (≥3 = клонус)", "Contractions (≥3 = clonus)"), f(s.nb, 0)], [L("Проводимост Ia / α", "Conduction Ia / α"), f(d.vIa, 0) + " / " + f(d.vA, 0) + " m/s"],
      [L("Път до гръбнака / обратно", "Delay to cord / back"), f(d.dIa, 1) + " / " + f(d.dA, 1) + " ms"], [L("Предадени през НМС", "Transmitted at NMJ"), f(d.nmt, 0) + " %"],
      [L("Синаптичен резерв (депресия)", "Synaptic reserve (depression)"), f(s.w * 100, 0) + " %"]].map(x => [T_(x[0]), x[1]]);
  }
  function note() {
    const s = S.s, P = S.p, d = M.derived(s, P);
    if (s.tt > 1e5) return T_(L("Покой: вретената пускат тонус ≈8 Hz. Удари сухожилието, за да се разтегне мускулът.", "Rest: spindles fire a tone of ≈8 Hz. Tap the tendon to stretch the muscle."));
    if (P.blk >= 50 && s.tt > 40 && s.pk < 3) return T_(L("Блок на НМС: Ia и α провеждат, но потенциалът на плочката е под прага — няма съкращение.", "NMJ block: Ia and α conduct, but the end-plate potential is below threshold — no contraction."));
    if (P.ia < 100 && P.cv < 100 && s.tt > 40) return T_(L("Невропатия: бавна проводимост и разсейване на залпа — латентността расте, рефлексът е слаб.", "Neuropathy: slow conduction and volley dispersion — latency rises, the reflex is weak."));
    if (s.nb >= 3) return T_(L("Клонус: без низходящо инхибиране α-МН е близо до прага и разтягането от съкращението го възбужда отново.", "Clonus: without descending inhibition the α-MN sits near threshold and stretch from the contraction re-excites it."));
    if (P.sup < 50) return T_(L("Хиперрефлексия: пада низходящото инхибиране, EPSP стига по-лесно прага.", "Hyperreflexia: descending inhibition falls and the EPSP reaches threshold more easily."));
    if (P.gam >= 90) return T_(L("Висок γ-тонус: вретената са по-чувствителни, Ia честотата е по-висока (маневра на Ендрасик).", "High γ tone: spindles are more sensitive, so the Ia rate is higher (Jendrassik manoeuvre)."));
    if (s.w < 0.7) return T_(L("Синаптична депресия: чести удари изчерпват Ia синапса и рефлексът отслабва.", "Synaptic depression: frequent taps deplete the Ia synapse and the reflex weakens."));
    return T_(L("Един синапс: вретено → Ia → α-МН → мускул ≈20 ms. Интерневрон инхибира сгъвачите (реципрочно инхибиране).", "One synapse: spindle → Ia → α-MN → muscle ≈20 ms. An interneuron inhibits the flexors (reciprocal inhibition)."));
  }
  /*GEN:BEGIN*/
const tests=[
 {q:L("Как е разположено мускулното вретено спрямо работните влакна?","How is the muscle spindle arranged relative to the working fibres?"),
  opts:[L("Само в краищата на мускула","Only at the muscle ends"),L("Последователно, в сухожилието","In series, in the tendon"),L("В ставната капсула","In the joint capsule"),L("Успоредно на тях","In parallel with them")],a:3,lvl:"R",stg:2,
  why:[L("Вретената са из целия мускул, не само в краищата.","Spindles lie throughout the muscle, not only at its ends."),
   L("Последователно е органът на Голджи, който мери напрежение.","The Golgi organ lies in series and senses tension."),
   L("В капсулата има ставни рецептори, а вретената са в мускула.","The capsule holds joint receptors; spindles are in the muscle."),
   L("Вярно: успоредно, затова се разтяга с мускула и мери дължина и скорост.","Correct: in parallel, so it stretches with the muscle and senses length and velocity.")],
  expl:L("G&H гл. 55: 3–10 mm, 3–12 интрафузални влакна.","G&H ch. 55: 3–10 mm, 3–12 intrafusal fibres.")},
 {q:L("Какво мери органът на Голджи и как действа на собствения мускул?","What does the Golgi organ sense and how does it act on its own muscle?"),
  opts:[L("Напрежение; инхибира чрез Ib интерневрон","Tension; inhibits via an Ib interneuron"),L("Скорост; възбужда","Velocity; excites"),L("Дължина; възбужда","Length; excites"),L("Болка; инхибира","Pain; inhibits")],a:0,lvl:"R",stg:2,
  why:[L("Вярно: Ib през инхибиторен интерневрон потиска α-МН на същия мускул.","Correct: Ib inhibits the α-MNs of the same muscle via an inhibitory interneuron."),
   L("Скоростта е динамичният отговор на Ia.","Velocity is the dynamic Ia response."),
   L("Дължината се мери от вретеното.","Length is sensed by the spindle."),
   L("Болката се провежда от свободни окончания (Aδ, C).","Pain travels in free endings (Aδ, C).")],
  expl:L("Обратният рефлекс пази сухожилието.","The inverse reflex protects the tendon.")},
 {q:L("Кое влакно усилва главно динамичния отговор на Ia?","Which fibre mainly enhances the dynamic Ia response?"),
  opts:[L("Статичното γ","Static γ"),L("α-мотоневронът","The α-motoneuron"),L("Динамичното γ (към ядрената торба)","Dynamic γ (to the nuclear bag)"),"Ib"],a:2,lvl:"U",stg:3,
  why:[L("Статичното γ усилва отговора на дължина чрез ядрените вериги.","Static γ enhances the length response via nuclear chain fibres."),
   L("α свива работните влакна и по-скоро разтоварва вретеното.","α contracts working fibres and rather unloads the spindle."),
   L("Вярно: то свива влакната с ядрена торба и усилва отговора на скорост.","Correct: it contracts nuclear bag fibres and boosts the velocity response."),
   L("Ib е сетивно влакно от Голджи и не инервира вретеното.","Ib is a Golgi sensory fibre and does not supply the spindle.")],
  expl:L("G&H гл. 55.","G&H ch. 55.")},
 {q:L("Път 0,55 m натам и 0,55 m обратно; Ia 70 m/s, α 60 m/s, синапс и НМС ≈1,5 ms. Кое латентно време е най-близо?","Path 0.55 m there and 0.55 m back; Ia 70 m/s, α 60 m/s, synapse and NMJ ≈1.5 ms. Which latency is closest?"),
  opts:["≈20 ms","≈100 ms","≈2 ms","≈10 ms"],a:0,lvl:"A",stg:4,
  why:[L("Вярно: 7,9 + 0,7 + ≈1 (EPSP) + 9,2 + 0,8 ≈ 20 ms.","Correct: 7.9 + 0.7 + ≈1 (EPSP) + 9.2 + 0.8 ≈ 20 ms."),
   L("100 ms е за полисинаптични и волеви отговори.","100 ms fits polysynaptic and voluntary responses."),
   L("2 ms стигат само за синапсите, без провеждането.","2 ms covers only the synapses, not conduction."),
   L("10 ms е само едната посока.","10 ms is one direction only.")],
  expl:L("Латентността расте с ръста.","Latency increases with height.")},
 {q:L("Херния L3–L4: изтръпване отпред на бедрото, слаб коленен рефлекс, ахилесовият е запазен. Къде е прекъсната дъгата?","L3–L4 disc herniation: numb front of the thigh, weak knee jerk, ankle jerk intact. Where is the arc interrupted?"),
  opts:[L("Корените L3–L4","The L3–L4 roots"),L("α-МН на S1","S1 α-MNs"),L("Пирамидният път","The pyramidal tract"),L("НМС","The NMJ")],a:0,lvl:"A",stg:4,
  why:[L("Вярно: коленният рефлекс минава през L2–L4 и притиснатият корен го прекъсва.","Correct: the knee jerk runs through L2–L4 and the compressed root interrupts it."),
   L("S1 затваря ахилесовия рефлекс, а той е запазен.","S1 closes the ankle jerk, which is preserved."),
   L("Увреда на пирамидния път усилва рефлексите.","A pyramidal lesion increases reflexes."),
   L("Блок на НМС би засегнал всички мускули.","An NMJ block would affect all muscles.")],
  expl:L("Радикулопатия: сегментна хипорефлексия и дефицит в дерматома.","Radiculopathy: segmental hyporeflexia and dermatomal loss.")},
 {q:L("Диабет от 15 години: изтръпване „тип чорап“, забавена проводимост, слаб коленен рефлекс. Защо е слаб, а не само закъснял?","Diabetes for 15 years: stocking numbness, slowed conduction, weak knee jerk. Why weak and not just late?"),
  opts:[L("γ са свръхактивни","γ is overactive"),L("Инсулинът хиперполяризира МН","Insulin hyperpolarizes MNs"),L("Залпът се разсейва и част от Ia са загубени","The volley disperses and some Ia are lost"),L("НМС е блокирана","The NMJ is blocked")],a:2,lvl:"A",stg:4,
  why:[L("Свръхактивни γ биха усилили рефлекса.","Overactive γ would enhance the reflex."),
   L("Инсулинът не спира мотоневроните.","Insulin does not silence motoneurons."),
   L("Вярно: импулсите идват несинхронно и от по-малко влакна, EPSP не стига прага (≈8° вместо 26°).","Correct: impulses arrive out of sync and from fewer fibres, so the EPSP misses threshold (≈8° instead of 26°)."),
   L("При невропатия НМС предава нормално.","In neuropathy the NMJ transmits normally.")],
  expl:L("Модел: Ia 42 m/s, 30 % загубени → ≈33 ms, ≈8°.","Model: Ia 42 m/s, 30 % lost → ≈33 ms, ≈8°.")},
 {q:L("Колко синапса в гръбначния мозък има дъгата към четириглавия мускул?","How many spinal synapses does the arc to the quadriceps have?"),
  opts:[L("Поне три","At least three"),L("Два","Two"),L("Нито един","None"),L("Един","One")],a:3,lvl:"R",stg:5,
  why:[L("Три и повече имат полисинаптичните рефлекси.","Polysynaptic reflexes have three or more."),
   L("Два синапса има реципрочното инхибиране на сгъвачите.","Reciprocal inhibition of the flexors has two."),
   L("Без синапс сигналът не минава към двигателния неврон.","Without a synapse the signal cannot reach the motor neuron."),
   L("Вярно: Ia завършва направо върху α-мотоневрона.","Correct: Ia ends directly on the α-motoneuron.")],
  expl:L("Рефлексът на разтягане е единственият моносинаптичен.","The stretch reflex is the only monosynaptic one.")},
 {q:L("Какво става с мотоневроните на сгъвачите на коляното при рефлекса?","What happens to the knee flexor motoneurons during the reflex?"),
  opts:[L("Деполяризират се","They depolarize"),L("Получават IPSP през Ia интерневрон","They get an IPSP via an Ia interneuron"),L("Не се променят","They do not change"),L("Получават EPSP от Ia","They get an EPSP from Ia")],a:1,lvl:"U",stg:5,
  why:[L("Деполяризацията им би пречила на изпъването.","Depolarizing them would oppose the extension."),
   L("Вярно: реципрочното инхибиране ги хиперполяризира с ≈3 mV.","Correct: reciprocal inhibition hyperpolarizes them by ≈3 mV."),
   L("Те получават инхибиторен сигнал.","They receive an inhibitory signal."),
   L("Ia от четириглавия не възбужда сгъвачите.","Quadriceps Ia does not excite the flexors.")],
  expl:L("Глицин; стрихнинът го блокира.","Glycine; strychnine blocks it.")},
 {q:L("По време на операция е дадено кураре. Какво ще се регистрира при удар?","Curare was given during surgery. What is recorded on a tap?"),
  opts:[L("Само IPSP","Only IPSPs"),L("ПД в Ia и α, без съкращение","APs in Ia and α, no contraction"),L("Усилен рефлекс","An enhanced reflex"),L("Нищо в Ia и α","Nothing in Ia and α")],a:1,lvl:"A",stg:6,
  why:[L("IPSP има, но и α разряжда; спира само плочката.","IPSPs occur and α fires too; only the end plate fails."),
   L("Вярно: nAChR са заети и EPP ≈6 mV остава под прага ≈20 mV.","Correct: nAChR are occupied and the EPP of ≈6 mV stays below the ≈20 mV threshold."),
   L("Блок на НМС не може да усили движението.","An NMJ block cannot enhance movement."),
   L("Кураре не действа на нервите и ПД остават.","Curare does not act on nerves, so APs remain.")],
  expl:L("Модел, 90 % блок: Ia ≈214 Hz, α ≈67 Hz, 0°.","Model, 90 % block: Ia ≈214 Hz, α ≈67 Hz, 0°.")},
 {q:L("Защо при миастения гравис единичният рефлекс обикновено е нормален?","Why is a single reflex usually normal in myasthenia gravis?"),
  opts:[L("Рефлексът не минава през НМС","The reflex bypasses the NMJ"),L("EPP е ≈3× над прага и стига въпреки загубата на nAChR","The EPP is ≈3× threshold and suffices despite nAChR loss"),L("Засегнати са сетивните влакна","Sensory fibres are affected"),L("Естеразата е увеличена","Esterase is increased")],a:1,lvl:"U",stg:6,
  why:[L("Всяко съкращение на скелетен мускул минава през НМС.","Every skeletal muscle contraction passes the NMJ."),
   L("Вярно: запасът на сигурност покрива частична загуба (в модела блок 50 % пак дава ≈26°).","Correct: the safety factor covers a partial loss (a 50 % block still gives ≈26° in the model)."),
   L("Миастенията е автоимунна болест на nAChR.","Myasthenia is an autoimmune disease of nAChR."),
   L("Повече естераза би отслабила предаването.","More esterase would weaken transmission.")],
  expl:L("Умората идва при повторни съкращения.","Fatigue appears with repeated contractions.")},
 {q:L("2 месеца след инсулт в лявата вътрешна капсула десният коленен рефлекс ритва няколко пъти. Механизъм?","2 months after a left internal capsule stroke the right knee jerk kicks several times. Mechanism?"),
  opts:[L("Отпаднало низходящо инхибиране","Lost descending inhibition"),L("Загуба на Ia","Loss of Ia"),L("Повече естераза","More esterase"),L("Блок на НМС","NMJ block")],a:0,lvl:"A",stg:7,
  why:[L("Вярно: α-МН е на ≈ −57 mV и всяко връщане на крака пак задейства рефлекса — клонус.","Correct: the α-MN sits at ≈ −57 mV and each return swing re-triggers the reflex — clonus."),
   L("Загубата на Ia отслабва рефлекса.","Loss of Ia weakens the reflex."),
   L("Повече естераза отслабва предаването.","More esterase weakens transmission."),
   L("Блокът на НМС премахва движението.","An NMJ block abolishes movement.")],
  expl:L("Горен МН: спастичност, хиперрефлексия, клонус, Бабински.","Upper MN: spasticity, hyperreflexia, clonus, Babinski.")},
 {q:L("Поглаждане на ходилото вдига палеца и разтваря пръстите. Какво показва?","Stroking the sole lifts the big toe and fans the toes. What does it show?"),
  opts:[L("Увреда на долния МН","Lower MN lesion"),L("Норма при възрастен","Normal in adults"),L("Невропатия","Neuropathy"),L("Увреда на кортикоспиналния път","Corticospinal lesion")],a:3,lvl:"U",stg:7,
  why:[L("Долният МН дава отпуснат паралич без Бабински.","A lower MN lesion gives flaccid paralysis without Babinski."),
   L("При възрастен пръстите нормално се свиват; разгъване е норма само при кърмачета.","Adults normally flex the toes; extension is normal only in infants."),
   L("Невропатията не дава Бабински.","Neuropathy does not cause a Babinski sign."),
   L("Вярно: положителен Бабински е белег за кортикоспинална увреда.","Correct: a positive Babinski marks a corticospinal lesion.")],
  expl:L("G&H гл. 56.","G&H ch. 56.")},
];
const EXP=[
 {q:L("Здрав човек: колко е латентното време?","Healthy person: what is the latency?"),
  opts:["≈2 ms","≈20 ms","≈200 ms"],a:1,set:{"pre": "norm", "sl": {}, "ev": "tap"},
  expl:L("≈20 ms: 8 по Ia, 0,7 синапс, 10 по α и НМС.","≈20 ms: 8 along Ia, 0.7 synapse, 10 along α and NMJ.")},
 {q:L("Намали проводимостта до 40 %. Какво става?","Lower conduction to 40 %. What happens?"),
  opts:[L("закъснява и отслабва","it is delayed and weaker"),L("само отслабва","only weaker"),L("нищо","nothing")],a:0,set:{"pre": "norm", "sl": {"cv": 40}, "ev": "tap"},
  expl:L("≈47 ms и ≈14°: залпът се забавя и разсейва.","≈47 ms and ≈14°: the volley slows and disperses.")},
 {q:L("Кураре: има ли ПД в Ia и α?","Curare: are there APs in Ia and α?"),
  opts:[L("да, но кракът не мърда","yes, but the leg does not move"),L("не, нищо не провежда","no, nothing conducts"),L("има слабо ритване","a weak kick remains")],a:0,set:{"pre": "cur", "sl": {}, "ev": "tap"},
  expl:L("Ia ≈214 Hz, α ≈67 Hz, но EPP ≈6 mV под прага.","Ia ≈214 Hz, α ≈67 Hz, but EPP ≈6 mV below threshold.")},
 {q:L("Спри γ-тонуса (0 %). Какво става с рефлекса?","Switch γ tone off (0 %). What happens to the reflex?"),
  opts:[L("отслабва","it weakens"),L("изчезва","it disappears"),L("усилва се","it increases")],a:0,set:{"pre": "norm", "sl": {"gam": 0}, "ev": "tap"},
  expl:L("Ia ≈160 вместо 214 Hz; ≈17° вместо 26°.","Ia ≈160 instead of 214 Hz; ≈17° instead of 26°.")},
 {q:L("Увреда на горен мотоневрон: колко пъти ритва кракът?","Upper motor neuron lesion: how many times does the leg kick?"),
  opts:[L("веднъж, силно","once, strongly"),L("няколко пъти (клонус)","several times (clonus)"),L("нито веднъж","not at all")],a:1,set:{"pre": "umn", "sl": {}, "ev": "tap"},
  expl:L("≈41°, 4 съкращения за 2 s: всяко връщане пак разтяга вретеното.","≈41°, 4 contractions in 2 s: each return swing restretches the spindle.")},
];
const gl=[
 {t:L("Мускулно вретено","Muscle spindle"),re:"мускулн[а-я]* вретен[а-я]*|вретен[а-я]*",d:L("Рецептор за разтягане, успоредно на влакната; мери дължина и скорост.","Stretch receptor in parallel with the fibres; senses length and velocity.")},
 {t:L("Ia влакно","Ia fibre"),re:"Ia влакн[а-я]*|Ia окончани[а-я]*",d:L("Дебело миелинизирано аферентно влакно от вретеното.","Thick myelinated afferent from the spindle.")},
 {t:L("α-мотоневрон","α-motoneuron"),re:"α-мотоневрон[а-я]*|α-МН",d:L("Неврон в предния рог за работните мускулни влакна.","Anterior horn neuron for the working muscle fibres.")},
 {t:L("γ-мотоневрон","γ-motoneuron"),re:"γ-мотоневрон[а-я]*|γ-влакн[а-я]*",d:L("Свива полюсите на интрафузалните влакна и настройва вретеното.","Contracts intrafusal poles and tunes the spindle.")},
 {t:L("Реципрочно инхибиране","Reciprocal inhibition"),re:"реципрочн[а-я]* инхибиран[а-я]*",d:L("Инхибиране на антагониста през Ia интерневрон (глицин).","Inhibition of the antagonist via an Ia interneuron (glycine).")},
 {t:L("Сухожилен орган на Голджи","Golgi tendon organ"),re:"орган[а-я]* на Голджи",d:L("Рецептор в сухожилието; мери напрежението (Ib).","Tendon receptor; senses tension (Ib).")},
 {t:L("Латентно време","Latency"),re:"латентн[а-я]* врем[а-я]*|латентност[а-я]*",d:L("От удара до ЕМГ; за коленния рефлекс ≈20 ms.","From tap to EMG; ≈20 ms for the knee jerk.")},
 {t:L("Маневра на Ендрасик","Jendrassik manoeuvre"),re:"Ендрасик[а-я]*|Йендрасик[а-я]*",d:L("Дърпане на сключените ръце; улеснява рефлексите на краката.","Pulling on clasped hands; facilitates leg reflexes.")},
 {t:L("Клонус","Clonus"),re:"клонус[а-я]*",d:L("Ритмични повторни съкращения при разтягане; горен мотоневрон.","Rhythmic repeated contractions on stretch; upper motor neuron.")},
 {t:L("Знак на Бабински","Babinski sign"),re:"Бабински",d:L("Палецът се разгъва при поглаждане на ходилото; кортикоспинална увреда.","Big toe extends on stroking the sole; corticospinal lesion.")},
];
/*GEN:END*/

  function view(main) {
    HID = {}; S.p = M.params0(); S.s = M.init(S.p); S.t = 0; resetP();
    const cfg = {
      key: ID, h2: L("Рефлекси и мускулно вретено", "Reflexes and the muscle spindle"),
      lead: L("Удари сухожилието и проследи сигнала: вретено → Ia → α-мотоневрон → квадрицепс. Времето е забавено ≈25 пъти (1 s = 40 ms), за да се види латентността ≈20 ms. Нов удар — след като коляното се успокои, иначе синапсът е изтощен.", "Tap the tendon and follow the signal: spindle → Ia → α-motoneuron → quadriceps. Time is slowed ≈25× (1 s = 40 ms) so the ≈20 ms latency is visible. Tap again once the knee settles, otherwise the synapse is depleted."),
      ch: 450, cw: 640, speed: 40, dtmax: 0.05, hmax: 600, recdt: 1, sl: SL.map(o => Object.assign({}, o, o.unit ? { unit: T_(o.unit) } : {})), pre: PRE, exp: EXP,
      ev: Object.fromEntries(Object.entries(EV).map(([k, v]) => [k, { l: v.l, f: v.f }])),
      init: p => { S.p = full(p); S.s = M.init(S.p); S.t = 0; resetP(); return S.s; },
      step(s, p, dt) { if (!(dt > 0)) return; S.p = full(p); S.s = Object.assign(s, M.step(s, S.p, dt)); push(S.s, dt); S.t += dt; },
      rec: () => [S.s.tt > 1e5 ? 0 : S.s.tt, S.s.th],
      calc: () => null, stats: () => stats(), note: () => note(), draw, plots: [],
      legend: `<span><i style="background:${C.ia}"></i>${T_(L("Ia влакно", "Ia fibre"))}</span><span><i style="background:${C.al}"></i>${T_(L("α-мотоневрон", "α-motoneuron"))}</span><span><i style="background:${C.gam}"></i>${T_(L("γ-влакно", "γ fibre"))}</span><span><i style="background:${C.inh}"></i>${T_(L("Ia интерневрон (инхибиране)", "Ia interneuron (inhibition)"))}</span><span><i style="background:${C.glu}"></i>${T_(L("EPSP (глутамат)", "EPSP (glutamate)"))}</span><span><i style="background:${C.mus}"></i>${T_(L("мускул, ЕМГ", "muscle, EMG"))}</span><span><i style="background:${C.na}"></i>${T_(L("удар, праг", "tap, threshold"))}</span>`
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
  zRegister(ID, { name: L("Рефлекси и мускулно вретено", "Reflexes and the muscle spindle"), view, tests, exp: EXP, gl, en: EN });
})();
