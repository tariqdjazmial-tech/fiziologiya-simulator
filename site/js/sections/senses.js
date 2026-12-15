/* ===== senses: зрение, слух и равновесие — модел, изглед, тест (надградена тема) =====
   Спецификация: design/topics/senses/spec.json. Източници: Guyton & Hall гл. 50–52, 53–55, 55 (вестибуларен апарат); Pugh & Lamb 2000; Greenwood 1990.
   Скрити параметри без плъзгач (fHz, rot, bl0, xs) се държат в HID и се задават от бутоните/пресетите (ev). */
(function () {
  "use strict";
  const ID = "senses";
// Зрение, слух и равновесие — референтен модел (spec: design/topics/senses/spec.json).
// Време: s. Вътрешна стъпка DT = 0,002 s; step натрупва dt → детерминирано при всеки dt на изгледа.
// Интеграция: експоненциален Ойлер (x → x∞ + (x − x∞)·e^(−DT/τ)) — стабилен и при силна светлина (cGMP τ ≪ DT).
// 1) Оптика (редуцирано око по G&H гл. 50 + Gullstrand): n' = 1,336; главна равнина H = 1,356 mm зад роговицата →
//    нужна сила Preq = 1336/(AL − H) D; око = роговица Pc + леща (Pl0 + A) + очила G (тънка леща до роговицата).
//    A (акомодация) гони целта с τA; Amax по Hofstetter (минимален) 15 − 0,25·възраст, 0…14 D.
//    Зеница pup гони учебна сигмоида от светлината (1,5–8 mm по G&H гл. 52); размазване = pup·|def| (mrad).
// 2) Фототрансдукция в пръчица (форма по Pugh & Lamb 2000; числа — порядък за бозайник):
//    J = 10^lgI·(1 − Bl) → R* (τR) → PDE* (ν, τE) → cGMP (α(Ca) от гуанилатциклаза/GCAP, β = βd + βs·PDE*)
//    → CNG (Хил n = 3, K = 20 µM) → Vm = E0/(1 + r·f) (Ec = 0) → тъмнинен ток I = −Idk·f·Vm/Vd → глутамат (сигмоида).
//    Ca²⁺ влиза през CNG и се изнася от NCKX: Ca → Cmin + (Ca0 − Cmin)·|I|/Idk с τCa.
//    Избелване: dBl/dt = xs·(J0·(1 − Bl)/Nrh − Bl/τreg); xs = ускорение (време-лупа) само за пигмента; tad = ускорено време, min.
// 3) Ухо: Greenwood 1990 (човек): място xBM (mm от основата) за fHz; движеща сила за K⁺ = EP − Vhc.
//    Полукръгъл канал: купула = високочестотен филтър на ъгловата скорост (τ ≈ 6 s); vor = −cup (бавна фаза, усилване ≈1).
// Вътрешни (не са за 3D): acc, om.
(window.__M=window.__M||{})["senses"]=(function(){
const cl=(x,a,b)=>Math.max(a,Math.min(b,x)),DT=0.002,H=1.356,NR=1336;
const M={
params0:()=>({dist:6,AL:24,age:20,G:0,lgI:2,
 Pc:43,Pl0:16,tauA:0.3,tauP:1,btol:1,
 tR:0.08,tE:0.2,nu:200,bD:1,bS:0.004,cG0:4,Kc:20,nH:3,Ca0:400,Cmin:20,Kgc:150,mGC:2,tCa:0.1,
 Idk:35,E0:-70,Vd:-40,Vh:-45,kV:5,Nrh:1e8,tReg:400,bl0:0,xs:1,
 fHz:1000,Lc:35,EP:80,Vhc:-70,rot:0,tCup:6,f0v:90,gV:0.5}),
// --- оптика ---
Preq:p=>NR/(p.AL-H),
Amax:p=>cl(15-0.25*p.age,0,14),
Awant:p=>NR/(p.AL-H)+1/p.dist-p.Pc-p.Pl0-p.G,
pupT:p=>1.5+6.5/(1+Math.exp(p.lgI-2.5)),
// --- фототрансдукция ---
hc:(c,p)=>Math.pow(c,p.nH)/(Math.pow(c,p.nH)+Math.pow(p.Kc,p.nH)),
amax:p=>p.bD*p.cG0*(1+Math.pow(p.Ca0/p.Kgc,p.mGC)),
elec(s,p){const f=M.hc(s.cG,p)/M.hc(p.cG0,p),r=p.E0/p.Vd-1,V=p.E0/(1+r*f);return {f,V,I:-p.Idk*f*V/p.Vd}},
casc(s,p,dt){const J=Math.pow(10,p.lgI)*(1-s.Bl/100);
 let x=J*p.tR;s.Rh=x+(s.Rh-x)*Math.exp(-dt/p.tR);
 x=p.nu*s.Rh*p.tE;s.PDE=x+(s.PDE-x)*Math.exp(-dt/p.tE);
 const al=M.amax(p)/(1+Math.pow(s.Ca/p.Kgc,p.mGC)),be=p.bD+p.bS*s.PDE;x=al/be;s.cG=x+(s.cG-x)*Math.exp(-be*dt);
 const e=M.elec(s,p);x=p.Cmin+(p.Ca0-p.Cmin)*Math.abs(e.I)/p.Idk;s.Ca=x+(s.Ca-x)*Math.exp(-dt/p.tCa)},
sub(s,p){const dt=DT;
 let x=cl(M.Awant(p),0,M.Amax(p));s.A=x+(s.A-x)*Math.exp(-dt/p.tauA);
 x=M.pupT(p);s.pup=x+(s.pup-x)*Math.exp(-dt/p.tauP);
 M.casc(s,p,dt);
 const kOn=Math.pow(10,p.lgI)/p.Nrh,kOff=1/p.tReg,k=(kOn+kOff)*p.xs;x=100*kOn/(kOn+kOff);
 s.Bl=x+(s.Bl-x)*Math.exp(-k*dt);s.tad+=dt*p.xs/60;
 s.cup+=p.rot-s.om;s.om=p.rot;s.cup*=Math.exp(-dt/p.tCup)},
init(p){const kOn=Math.pow(10,p.lgI)/p.Nrh,kOff=1/p.tReg;
 const s={A:cl(M.Awant(p),0,M.Amax(p)),pup:M.pupT(p),Bl:Math.max(100*kOn/(kOn+kOff),p.bl0),tad:0,
  Rh:0,PDE:0,cG:p.cG0,Ca:p.Ca0,cup:0,om:0,acc:0};
 for(let i=0;i<5000;i++)M.casc(s,p,DT);                       // 10 s: каскадата и Ca²⁺ стигат стационар при тази светлина
 return s},
step(s,p,dt){s.acc+=dt;let n=0;while(s.acc>=DT&&n<50000){M.sub(s,p);s.acc-=DT;n++}if(n>=50000)s.acc=0;return s},
derived(s,p){const need=M.Preq(p),Am=M.Amax(p),aw=M.Awant(p),Pl=p.Pl0+s.A,Peye=p.Pc+Pl,V=1/p.dist,
  def=Peye+p.G-need-V,dz=NR/(Peye+p.G-V)-(p.AL-H),vFar=p.Pc+p.Pl0+p.G-need,vNear=vFar+Am,
  e=M.elec(s,p),glu=100*(1/(1+Math.exp(-(e.V-p.Vh)/p.kV)))*(1+Math.exp(-(p.Vd-p.Vh)/p.kV)),
  J=Math.pow(10,p.lgI)*(1-s.Bl/100),cup=s.cup;
 return {Amax:Am,Pl,Peye,Preq:need,Rx:need-p.Pc-p.Pl0,def,dz,
  blur:s.pup*Math.abs(def)*3.438,dof:2*p.btol/s.pup,
  farP:vFar>0.01?Math.min(999,1/vFar):999,nearP:vNear>0.01?Math.min(999,1/vNear):999,
  cil:Am>0.05?100*cl(aw/Am,0,1):(aw>0.1?100:0),
  Jeff:J,Icng:e.I,Vm:e.V,opn:100*M.hc(s.cG,p),glu,onB:100-glu,
  sens:100*(1-s.Bl/100)*(Math.abs(e.I)/p.Idk)*p.bD/(p.bD+p.bS*s.PDE),
  xBM:p.Lc*(1-Math.log10(p.fHz/165.4+0.88)/2.1),drvK:p.EP-p.Vhc,
  vor:-cup,fVest:cl(p.f0v+p.gV*cup,0,400)}}};
return M})();

  const M = window.__M[ID];
  if (typeof zRegister !== "function") return;                           // в Node спираме тук
  const T_ = x => (window.T ? window.T(x) : x), EN = (window.__EN = window.__EN || {}), L = (bg, en) => { if (en) EN[bg] = en; return bg; };
  const f = (v, d) => (Number.isFinite(v) ? (typeof fmt === "function" ? fmt(v, d) : v.toFixed(d)) : "—").replace("-", "−");
  const C = { ray: "#4dabf7", ret: "#e03131", icng: "#e03131", vm: "#9c36b5", ear: "#e8590c", grey: "#868e96", cone: "#f783ac", glass: "#74c0fc" };

  const HID0 = () => ({ fHz: 1000, rot: 0, bl0: 0, xs: 1 });
  let HID = HID0();
  const S = (window.__S = window.__S || {})[ID] = { p: M.params0(), s: null, t: 0, hI: [], hV: [], ha: 0 };
  const KEYS = ["dist", "AL", "age", "G", "lgI"];
  const full = p => { const o = M.params0(); KEYS.forEach(k => { if (p[k] != null) o[k] = p[k]; }); Object.assign(o, HID); return o; };
  const reset = p => { HID = HID0(); S.p = full(p); S.s = M.init(S.p); S.t = 0; S.hI = []; S.hV = []; S.ha = 0; return S.s; };
  const TONES = [250, 1000, 4000, 16000];
  const EV = {
    spin: { l: L("Завърти", "Spin"), f: () => { HID.rot = 100; S.p.rot = 100; } },
    stop: { l: L("Спри", "Stop"), f: () => { HID.rot = 0; S.p.rot = 0; } },
    tone: { l: L("Тон", "Tone"), f: () => { const i = TONES.indexOf(HID.fHz); HID.fHz = TONES[(i + 1) % TONES.length]; S.p.fHz = HID.fHz; } },
    tone4k: { l: "", f: () => { HID.fHz = 4000; S.p.fHz = 4000; } },
    dark: { l: "", f: (s) => { HID.bl0 = 90; HID.xs = 60; S.p = full(S.p); Object.assign(s, M.init(S.p)); S.s = s; } }
  };
  const HIDDEN = ["tone4k", "dark"];
  const PRE = {
    emm: { n: L("Еметропия", "Emmetropia"), set: {}, info: L("20 г., око 24 mm = 59 D. На 6 m фокусът е на ретината; близка точка 10 cm. Здрач: пръчицата е на −50 mV.", "Age 20, eye 24 mm = 59 D. At 6 m the focus is on the retina; near point 10 cm. Dim light: the rod sits at −50 mV.") },
    myo: { n: L("Миопия", "Myopia"), set: { AL: 25.2 }, info: L("Око 25,2 mm: −3 D. Далечното се фокусира 1,1 mm пред ретината; далечна точка 34 cm. Опитай −3 D.", "Eye 25.2 mm: −3 D. Distant objects focus 1.1 mm in front of the retina; far point 34 cm. Try −3 D.") },
    hyp: { n: L("Хиперметропия", "Hyperopia"), set: { AL: 22.9 }, info: L("Око 22,9 mm: +3 D. На 20 г. акомодация 3,2 D компенсира и за далеч, но близката точка е 14 cm.", "Eye 22.9 mm: +3 D. At 20, 3.2 D of accommodation compensates even for distance, but the near point is 14 cm.") },
    pres: { n: L("Пресбиопия", "Presbyopia"), set: { age: 60, dist: 0.33 }, info: L("60 г., книга на 33 cm: акомодацията е ≈0, фокусът е 1,2 mm зад ретината. Нужни са +3 D.", "Age 60, book at 33 cm: accommodation ≈0, focus 1.2 mm behind the retina. +3 D is needed.") },
    dark: { n: L("Тъмна адаптация", "Dark adaptation"), set: { lgI: -1 }, ev: "dark", info: L("От слънцето в тъмното: 90 % от родопсина е избелен. Време-лупа ×60 (1 s = 1 min).", "From sunlight into the dark: 90 % of rhodopsin is bleached. Time-lapse ×60 (1 s = 1 min).") }
  };
  const SL = [
    { k: "dist", label: L("Разстояние до предмета", "Object distance"), min: 0.1, max: 6, step: 0.05, value: 6, unit: "m", hint: L("6 m = клинична ∞", "6 m = clinical ∞") },
    { k: "AL", label: L("Дължина на окото", "Axial length"), min: 21, max: 27, step: 0.1, value: 24, unit: "mm", hint: L("1 mm ≈ 2,6 D", "1 mm ≈ 2.6 D") },
    { k: "age", label: L("Възраст", "Age"), min: 10, max: 75, step: 1, value: 20, unit: L("г.", "yr"), hint: L("Hofstetter: Amax = 15 − 0,25·възраст", "Hofstetter: Amax = 15 − 0.25·age") },
    { k: "G", label: L("Очила", "Glasses"), min: -8, max: 8, step: 0.25, value: 0, unit: "D", hint: L("тънка леща до роговицата", "thin lens at the cornea") },
    { k: "lgI", label: L("Светлина", "Light"), min: -2, max: 6, step: 0.5, value: 2, unit: "log R*/s", hint: L("10² здрач; ≥10⁴ насищане", "10² dusk; ≥10⁴ saturation") }
  ];
  const TX = {
    eye: L("Око: лъчи от далечен предмет", "Eye: rays from the object"), cor: L("роговица", "cornea"), len: L("леща", "lens"), ret: L("ретина", "retina"),
    blur: L("кръг на разсейване", "blur circle"), gl: L("очила", "glasses"), onR: L("фокус върху ретината", "focus on the retina"),
    front: L("фокус пред ретината", "focus in front of the retina"), back: L("фокус зад ретината", "focus behind the retina"),
    ph: L("Фототок на пръчицата, pA", "Rod photocurrent, pA"), vm: L("Мембранен потенциал, mV", "Membrane potential, mV"), sec: L("s (последни 14 s)", "s (last 14 s)"),
    rod: L("пръчици", "rods"), cone: L("M-колбички", "M cones"),
    bm: L("Базиларна мембрана: място на максимума при тон", "Basilar membrane: peak position for the tone"), base: L("основа", "base"), apex: L("връх", "apex"),
    cup: L("Купула, °/s", "Cupula, °/s"), pup: L("зеница", "pupil")
  };
  const NX = 280;

  function draw(g, p, R, t) {
    const P = S.p, s = S.s, d = M.derived(s, P), F = "Commissioner, sans-serif", W = 640, H = 450;
    g.fillStyle = "#16181c"; g.fillRect(0, 0, W, H); g.textBaseline = "alphabetic"; g.textAlign = "left";
    const txt = (str, x, y, sz, col, w, al) => { g.font = (w || 400) + " " + sz + "px " + F; g.fillStyle = col || "rgba(255,255,255,.85)"; g.textAlign = al || "left"; g.fillText(str, x, y); g.textAlign = "left"; };
    const dim = "rgba(255,255,255,.55)";
    // --- око ---
    txt(T_(TX.eye), 12, 18, 12, "rgba(255,255,255,.8)", 600);
    const sc = 8.2, x0 = 56, x1 = x0 + P.AL * sc, cy = 120, hh = 62, xl = x0 + 3.6 * sc + 6;
    g.strokeStyle = "rgba(255,255,255,.5)"; g.lineWidth = 1.5; g.beginPath();
    g.moveTo(x0, cy - 20); g.quadraticCurveTo(x0 - 6, cy, x0, cy + 20);                       // роговица (изпъкнала напред)
    g.moveTo(x0, cy - 20); g.bezierCurveTo(x0 + 30, cy - hh - 10, x1 - 10, cy - hh - 4, x1, cy - 20);
    g.moveTo(x0, cy + 20); g.bezierCurveTo(x0 + 30, cy + hh + 10, x1 - 10, cy + hh + 4, x1, cy + 20);
    g.stroke();
    g.strokeStyle = C.ret; g.lineWidth = 3; g.beginPath(); g.moveTo(x1 + 1, cy - 22); g.quadraticCurveTo(x1 + 7, cy, x1 + 1, cy + 22); g.stroke();   // ретина
    const lw = 5 + d.Pl * 0 + s.A * 0.6;                                                       // лещата се издува с акомодацията
    g.fillStyle = "rgba(77,171,247,.22)"; g.strokeStyle = C.ray; g.lineWidth = 1.5; g.beginPath();
    g.moveTo(xl, cy - 30); g.quadraticCurveTo(xl + lw + 3, cy, xl, cy + 30); g.quadraticCurveTo(xl - lw - 3, cy, xl, cy - 30); g.fill(); g.stroke();
    const pr = Math.min(28, s.pup * 3.6);                                                      // зеница: ирисът затваря около лещата
    g.strokeStyle = "#868e96"; g.lineWidth = 3; g.beginPath(); g.moveTo(xl - 9, cy - pr); g.lineTo(xl - 9, cy - 46); g.moveTo(xl - 9, cy + pr); g.lineTo(xl - 9, cy + 46); g.stroke();
    // очила
    const xg = 30;
    if (Math.abs(P.G) > 0.1) {
      const k = Math.min(10, Math.abs(P.G) * 1.6) * (P.G > 0 ? 1 : -1);
      g.strokeStyle = C.glass; g.lineWidth = 2; g.beginPath(); g.moveTo(xg, cy - 50); g.quadraticCurveTo(xg + k, cy, xg, cy + 50); g.quadraticCurveTo(xg - k, cy, xg, cy - 50); g.stroke();
      txt(T_(TX.gl) + " " + f(P.G, 2) + " D", xg - 14, cy + 68, 10.5, C.glass, 600);
    }
    // лъчи
    const xf0 = x1 + d.dz * sc, xf = Math.max(xl + 40, Math.min(x1 + 75, xf0));
    g.lineWidth = 1.3; g.strokeStyle = C.ray;
    [-34, -17, 0, 17, 34].forEach(h => {
      g.beginPath(); g.moveTo(6, cy + h); g.lineTo(xl, cy + h);
      const slope = h / (xf - xl);
      const xe = x1; g.lineTo(xe, cy + h - slope * (xe - xl));
      g.stroke();
    });
    const yb = cy + 34 - 34 / (xf - xl) * (x1 - xl);
    const blurPx = Math.abs(yb - cy);
    if (blurPx > 1.5) { g.strokeStyle = "#fff"; g.lineWidth = 2; g.beginPath(); g.moveTo(x1 + 6, cy - blurPx); g.lineTo(x1 + 6, cy + blurPx); g.stroke(); }
    g.fillStyle = "#fff"; g.beginPath(); g.arc(xf, cy, 3, 0, 6.3); g.fill();
    const cl2 = d.dz < -0.15 ? TX.front : d.dz > 0.15 ? TX.back : TX.onR;
    txt(T_(cl2) + (Math.abs(d.dz) > 0.05 ? ": " + f(Math.abs(d.dz), 1) + " mm" : ""), 12, 222, 11, Math.abs(d.dz) > 0.15 ? "#fff" : C.ray, 600);
    txt(T_(TX.blur) + ": " + f(d.blur, 1) + " ′", 12, 238, 11, dim);
    txt(T_(TX.cor), x0 - 10, 28 + 22, 9.5, dim); txt(T_(TX.len), xl - 8, 76 - 6, 9.5, dim); txt(T_(TX.ret), x1 - 24, cy + 52, 9.5, C.ret, 600);
    // рецептори (малка лента)
    const ry = 266;
    g.strokeStyle = "rgba(255,255,255,.2)"; g.beginPath(); g.moveTo(12, ry + 16); g.lineTo(326, ry + 16); g.stroke();
    for (let i = 0; i < 16; i++) {
      const x = 16 + i * 17.5, cone = i % 5 === 2;
      g.fillStyle = cone ? C.cone : "#adb5bd"; g.fillRect(x, ry + (cone ? 0 : 3), cone ? 8 : 5, cone ? 16 : 13);
    }
    txt(T_(TX.rod), 12, ry + 30, 10, "#adb5bd"); txt(T_(TX.cone), 96, ry + 30, 10, C.cone, 600);
    // --- следи ---
    const X0 = 372, XW = 250, N = S.hI.length;
    const trace = (arr, y, h, lo, hi, col, title, tks) => {
      g.fillStyle = "rgba(255,255,255,.05)"; g.fillRect(X0, y, XW, h); g.strokeStyle = "rgba(255,255,255,.2)"; g.lineWidth = 1; g.strokeRect(X0, y, XW, h);
      txt(T_(title), X0, y - 6, 11, col, 600);
      tks.forEach(v => { const yy = y + h - (v - lo) / (hi - lo) * h; g.fillStyle = "rgba(255,255,255,.1)"; g.fillRect(X0, yy, XW, 1); txt(f(v, 0), X0 - 4, yy + 3.5, 9.5, dim, 400, "right"); });
      g.save(); g.beginPath(); g.rect(X0, y, XW, h); g.clip(); g.strokeStyle = col; g.lineWidth = 1.8; g.beginPath();
      arr.forEach((v, i) => { const x = X0 + XW - (arr.length - 1 - i) / NX * XW, yy = y + h - (v - lo) / (hi - lo) * h; i ? g.lineTo(x, yy) : g.moveTo(x, yy); });
      g.stroke(); g.restore();
    };
    trace(S.hI, 42, 92, -40, 0, C.icng, TX.ph, [-40, -30, -20, -10, 0]);
    trace(S.hV, 164, 92, -75, -35, C.vm, TX.vm, [-70, -60, -50, -40]);
    txt(T_(TX.sec), X0 + XW, 270, 9.5, dim, 400, "right");
    // --- ухо ---
    const ey = 360, EX0 = 30, EW = 580;
    txt(T_(TX.bm), 12, 316, 12, "rgba(255,255,255,.8)", 600);
    g.fillStyle = "rgba(232,89,12,.16)"; g.beginPath(); g.moveTo(EX0, ey - 14); g.lineTo(EX0 + EW, ey - 4); g.lineTo(EX0 + EW, ey + 4); g.lineTo(EX0, ey + 14); g.closePath(); g.fill();
    g.strokeStyle = "rgba(255,255,255,.35)"; g.stroke();
    for (let mm = 0; mm <= 35; mm += 5) { const x = EX0 + mm / 35 * EW; g.fillStyle = "rgba(255,255,255,.3)"; g.fillRect(x, ey + 18, 1, 5); txt(String(mm), x, ey + 34, 9.5, dim, 400, "center"); }
    const fl = [20000, 4000, 1000, 250, 20]; fl.forEach(fq => { const mm = Math.max(0, Math.min(35, M.params0().Lc * (1 - Math.log10(fq / 165.4 + 0.88) / 2.1))), x = EX0 + mm / 35 * EW; txt(fq >= 1000 ? fq / 1000 + "k" : String(fq), x, ey - 22, 9.5, dim, 400, "center"); });
    txt(T_(TX.base), EX0, ey + 48, 10, dim); txt(T_(TX.apex), EX0 + EW, ey + 48, 10, dim, 400, "right");
    const mx = EX0 + Math.max(0, Math.min(35, d.xBM)) / 35 * EW;
    g.fillStyle = C.ear; g.beginPath(); g.moveTo(mx, ey - 8); g.lineTo(mx - 7, ey - 20); g.lineTo(mx + 7, ey - 20); g.closePath(); g.fill();
    g.beginPath(); g.arc(mx, ey, 5, 0, 6.3); g.fill();
    txt(f(P.fHz, 0) + " Hz · " + f(d.xBM, 1) + " mm", Math.min(mx, 560), ey + 66 - 4, 12, C.ear, 700, mx > 520 ? "right" : "left");
    // купула
    txt(T_(TX.cup) + ": " + f(s.cup, 0), 12, 438, 11, "rgba(255,255,255,.75)", 600);
    const bx = 190, bw = 400, cv = Math.max(-100, Math.min(100, s.cup));
    g.fillStyle = "rgba(255,255,255,.08)"; g.fillRect(bx, 428, bw, 8); g.fillStyle = C.vm; g.fillRect(bx + bw / 2, 428, cv / 100 * bw / 2, 8);
    g.fillStyle = "#fff"; g.fillRect(bx + bw / 2 - 1, 424, 2, 16);
  }
  function stats() {
    const s = S.s, P = S.p, d = M.derived(s, P), far = d.farP >= 999 ? "∞" : f(d.farP * 100, 0) + " cm", near = d.nearP >= 999 ? T_(L("няма", "none")) : f(d.nearP * 100, 0) + " cm";
    return [[L("Акомодация", "Accommodation"), f(s.A, 1) + " / " + f(d.Amax, 1) + " D"], [L("Рефракция", "Refraction"), f(d.Rx, 1) + " D"],
      [L("Фокус спрямо ретината", "Focus vs. retina"), f(d.dz, 1) + " mm"], [L("Кръг на разсейване", "Blur circle"), f(d.blur, 1) + " ′"],
      [L("Далечна / близка точка", "Far / near point"), far + " / " + near], [L("Зеница", "Pupil"), f(s.pup, 1) + " mm"],
      [L("Фототок CNG", "CNG photocurrent"), f(d.Icng, 1) + " pA"], [L("Vm на пръчицата", "Rod Vm"), f(d.Vm, 0) + " mV"],
      [L("Избелен родопсин", "Bleached rhodopsin"), f(s.Bl, 1) + " %"], [L("Пик на БМ", "BM peak"), f(d.xBM, 1) + " mm"]].map(x => [T_(x[0]), x[1]]);
  }
  function note() {
    const s = S.s, P = S.p, d = M.derived(s, P);
    if (HID.xs > 1 && s.Bl > 5) return T_(L("Тъмна адаптация: родопсинът се регенерира, чувствителността на пръчицата расте стотици пъти за минути (време-лупа).", "Dark adaptation: rhodopsin regenerates and rod sensitivity rises hundreds of times over minutes (time-lapse)."));
    if (Math.abs(s.cup) > 20) return T_(L("Въртене: купулата се огъва, ВОР върти очите в обратна посока. След спиране купулата отскача на обратната страна.", "Rotation: the cupula bends and the VOR turns the eyes the opposite way. After stopping, the cupula swings to the other side."));
    if (d.dz < -0.15) return T_(L("Миопия: фокусът е пред ретината. Разсейваща (минусова) леща го връща назад.", "Myopia: the focus lies in front of the retina. A diverging (minus) lens moves it back."));
    if (d.dz > 0.15) return T_(L("Фокусът е зад ретината: недостатъчна акомодация (хиперметропия или пресбиопия). Събирателна (плюсова) леща помага.", "The focus lies behind the retina: not enough accommodation (hyperopia or presbyopia). A converging (plus) lens helps."));
    if (P.lgI >= 4) return T_(L("Силна светлина: пръчицата е наситена — токът е ≈0, Vm ≈ −70 mV; зеницата е малка.", "Bright light: the rod is saturated — current ≈0, Vm ≈ −70 mV; the pupil is small."));
    return T_(L("Фокусът е върху ретината. Пръчицата в мрак е деполяризирана (CNG отворени), а светлината я хиперполяризира.", "The image is focused on the retina. In the dark the rod is depolarised (CNG open); light hyperpolarises it."));
  }
  /*GEN:BEGIN*/
const tests=[
 {q:L("Коя структура дава най-голямата част от пречупващата сила на окото?","Which structure provides most of the eye's refractive power?"),
  opts:[L("Лещата","The lens"),L("Стъкловидното тяло","The vitreous body"),L("Ретината","The retina"),L("Предната повърхност на роговицата","The anterior corneal surface")],a:3,lvl:"R",stg:2,
  why:[L("Лещата дава ≈16 от 59 D, но само нейната сила се променя.","The lens gives ≈16 of 59 D, but only its power can change."),
   L("Стъкловидното тяло има почти показателя на лещата и пречупва слабо.","The vitreous has nearly the lens's index and bends light little."),
   L("Ретината приема образа, а не пречупва лъчите.","The retina receives the image; it does not refract rays."),
   L("Вярно: скокът на показателя въздух–роговица е най-голям — ≈2/3 от силата.","Correct: the index step at air–cornea is the largest — ≈2/3 of the power.")],
  expl:L("G&H гл. 50: окото ≈59 D.","G&H ch. 50: the eye ≈59 D.")},
 {q:L("Какво става в окото, когато погледът мине от дъската към книга на 33 cm?","What happens in the eye when gaze shifts from the board to a book at 33 cm?"),
  opts:[L("Цилиарният мускул се отпуска, лещата се сплесква","The ciliary muscle relaxes, the lens flattens"),L("Зеницата се разширява","The pupil dilates"),L("Цилиарният мускул се съкращава, зонулите се отпускат, лещата изпъква","The ciliary muscle contracts, the zonules slacken, the lens bulges"),L("Очната ябълка се удължава","The eyeball lengthens")],a:2,lvl:"U",stg:3,
  why:[L("Това е състоянието за далеч, при което лещата е най-слаба.","That is the distance state, when the lens is weakest."),
   L("При близко гледане зеницата се свива (близка триада).","For near vision the pupil constricts (near triad)."),
   L("Вярно: парасимпатикусът (n. III) свива мускула и лещата добавя ≈3 D.","Correct: parasympathetic drive (CN III) contracts the muscle and the lens adds ≈3 D."),
   L("Дължината на окото не се променя при акомодация.","Axial length does not change during accommodation.")],
  expl:L("33 cm = 3 D; на 20 г. резервът е 10 D.","33 cm = 3 D; at 20 the reserve is 10 D.")},
 {q:L("Студент на 20 г. чете добре, но дъската е размазана. Окото му е 25,2 mm. Какво има?","A 20-year-old student reads well, but the board is blurred. His eye is 25.2 mm. What does he have?"),
  opts:[L("Миопия; фокусът е пред ретината, −3 D","Myopia; focus in front of the retina, −3 D"),L("Хиперметропия; +3 D","Hyperopia; +3 D"),L("Пресбиопия; +3 D","Presbyopia; +3 D"),L("Астигматизъм; цилиндрична леща","Astigmatism; cylindrical lens")],a:0,lvl:"A",stg:2,
  why:[L("Вярно: окото иска 56 D, а има 59 D — фокусът е 1,1 mm пред ретината.","Correct: the eye needs 56 D but has 59 D — the focus is 1.1 mm in front of the retina."),
   L("При хиперметропия окото е късо и младият вижда далеч с акомодация.","In hyperopia the eye is short and a young person sees far by accommodating."),
   L("Пресбиопията засяга близкото гледане и идва след 45 г.","Presbyopia affects near vision and appears after 45."),
   L("Астигматизмът размазва на всички разстояния и не идва от дължината.","Astigmatism blurs at all distances and does not come from length.")],
  expl:L("Далечна точка 34 cm; акомодацията не помага.","Far point 34 cm; accommodation does not help.")},
 {q:L("Кой ензим разгражда cGMP във фоторецептора?","Which enzyme breaks down cGMP in the photoreceptor?"),
  opts:[L("Гуанилатциклаза","Guanylate cyclase"),L("Трансдуцин","Transducin"),L("Аденилатциклаза","Adenylate cyclase"),L("Фосфодиестераза (PDE6)","Phosphodiesterase (PDE6)")],a:3,lvl:"R",stg:5,
  why:[L("Гуанилатциклазата прави cGMP и възстановява тока.","Guanylate cyclase makes cGMP and restores the current."),
   L("Трансдуцинът активира PDE, но сам не разгражда cGMP.","Transducin activates PDE but does not break down cGMP itself."),
   L("Аденилатциклазата прави cAMP и не участва тук.","Adenylate cyclase makes cAMP and is not involved here."),
   L("Вярно: PDE6, включена от трансдуцина, хидролизира cGMP до GMP.","Correct: PDE6, switched on by transducin, hydrolyses cGMP to GMP.")],
  expl:L("Една R* активира десетки трансдуцини.","One R* activates dozens of transducins.")},
 {q:L("Какво става с пръчицата при силна светлина?","What happens to a rod in bright light?"),
  opts:[L("Деполяризира се и отделя повече глутамат","It depolarises and releases more glutamate"),L("Хиперполяризира се (−40 → −70 mV), глутаматът пада","It hyperpolarises (−40 → −70 mV), glutamate falls"),L("Генерира акционен потенциал","It fires an action potential"),L("Не се променя; на светло работят само колбичките","Nothing; only cones work in light")],a:1,lvl:"U",stg:6,
  why:[L("Така реагират повечето рецептори, но фоторецепторът е изключение.","Most receptors respond that way, but the photoreceptor is the exception."),
   L("Вярно: CNG се затварят, Vm отива към −70 mV, глутаматът пада до ≈1 %.","Correct: CNG channels close, Vm goes to −70 mV, glutamate falls to ≈1 %."),
   L("Пръчиците дават степенувани, а не акционни потенциали.","Rods give graded potentials, not action potentials."),
   L("Пръчицата реагира и наситена остава хиперполяризирана.","The rod does respond and stays hyperpolarised when saturated.")],
  expl:L("G&H гл. 51.","G&H ch. 51.")},
 {q:L("Какво прави спадът на Ca²⁺ във външния сегмент при постоянна светлина?","What does the fall of outer-segment Ca²⁺ do in steady light?"),
  opts:[L("Активира PDE и засилва отговора","It activates PDE and enlarges the response"),L("Блокира родопсина","It blocks rhodopsin"),L("Активира гуанилатциклазата (GCAP) и връща част от cGMP","It activates guanylate cyclase (GCAP) and restores some cGMP"),L("Отключва освобождаването на глутамат","It triggers glutamate release")],a:2,lvl:"U",stg:5,
  why:[L("Обратно: адаптацията намалява чувствителността.","The opposite: adaptation lowers sensitivity."),
   L("Родопсинът се изключва от киназа и арестин, не от Ca²⁺.","Rhodopsin is shut off by kinase and arrestin, not by Ca²⁺."),
   L("Вярно: при 100 R*/s Ca²⁺ пада от 400 на ≈280 nM и cGMP остава 3,3 µM.","Correct: at 100 R*/s Ca²⁺ falls from 400 to ≈280 nM and cGMP stays at 3.3 µM."),
   L("Глутаматът се отделя в терминала, не във външния сегмент.","Glutamate is released at the terminal, not in the outer segment.")],
  expl:L("Светлинна адаптация: по-широк работен обхват.","Light adaptation: a wider working range.")},
 {q:L("След бариатрична операция пациент не вижда на здрач, а денем вижда добре. Недостиг на кой витамин?","After bariatric surgery a patient cannot see at dusk but sees well by day. Which vitamin is lacking?"),
  opts:["K","D","A","B₁₂"],a:2,lvl:"A",stg:5,
  why:[L("Витамин K е за коагулацията, не за зрението.","Vitamin K is for clotting, not vision."),
   L("Витамин D не е част от зрителния пигмент.","Vitamin D is not part of the visual pigment."),
   L("Вярно: без витамин A няма 11-цис-ретинал и първо страдат пръчиците.","Correct: without vitamin A there is no 11-cis-retinal and rods fail first."),
   L("B₁₂ уврежда зрителния нерв и дава централен скотом.","B₁₂ damages the optic nerve and gives a central scotoma.")],
  expl:L("Родопсин = опсин + 11-цис-ретинал; малабсорбция на мазнини.","Rhodopsin = opsin + 11-cis-retinal; fat malabsorption.")},
 {q:L("Хипофизен аденом притиска хиазмата отдолу по средата. Какъв дефект на зрителното поле очакваш?","A pituitary adenoma presses on the middle of the chiasm from below. Which field defect do you expect?"),
  opts:[L("Слепота на едното око","Blindness of one eye"),L("Биназална хемианопсия","Binasal hemianopia"),L("Битемпорална хемианопсия","Bitemporal hemianopia"),L("Хомонимна хемианопсия","Homonymous hemianopia")],a:2,lvl:"A",stg:4,
  why:[L("Едното око ослепява при увреждане на нерва пред хиазмата.","One eye goes blind when the nerve is damaged in front of the chiasm."),
   L("Биназален дефект иска натиск отстрани и е рядък.","A binasal defect needs lateral pressure and is rare."),
   L("Вярно: в средата се кръстосват носните влакна, които виждат слепоочните полета.","Correct: the nasal fibres, which see the temporal fields, cross in the middle."),
   L("Хомонимен дефект идва от увреждане зад хиазмата.","A homonymous defect comes from damage behind the chiasm.")],
  expl:L("G&H гл. 52.","G&H ch. 52.")},
 {q:L("Защо е нужно средното ухо?","Why is the middle ear needed?"),
  opts:[L("Изравнява импеданса въздух–течност: натискът расте ≈22 пъти","It matches air–fluid impedance: pressure rises ≈22-fold"),L("Пази от инфекции","It protects against infection"),L("Повишава честотата","It raises the frequency"),L("Разделя честотите","It separates frequencies")],a:0,lvl:"R",stg:1,
  why:[L("Вярно: тъпанчето е ≈17 пъти по-голямо от овалното прозорче, а костиците са лост.","Correct: the eardrum is ≈17 times the oval window, and the ossicles act as a lever."),
   L("Защитата от инфекции не е тяхна функция.","Protection from infection is not their role."),
   L("Костиците предават същото трептене, без да сменят честотата.","The ossicles pass on the same vibration without changing frequency."),
   L("Честотите се разделят в охлюва.","Frequencies are separated in the cochlea.")],
  expl:L("Без костиците слухът пада с 15–20 dB (G&H гл. 53).","Without the ossicles hearing drops by 15–20 dB (G&H ch. 53).")},
 {q:L("Мъж на 70 г. не чува тонове 4–8 kHz. Къде по базиларната мембрана са загубени космени клетки?","A 70-year-old man cannot hear 4–8 kHz tones. Where along the basilar membrane are hair cells lost?"),
  opts:[L("При върха","At the apex"),L("Равномерно по цялата дължина","Evenly along the whole length"),L("В полукръглите канали","In the semicircular canals"),L("При основата, до овалното прозорче","At the base, near the oval window")],a:3,lvl:"U",stg:7,
  why:[L("При върха мембраната е широка и отпусната — там са ниските тонове.","At the apex the membrane is wide and floppy — that is where low tones are."),
   L("Тогава загубата щеше да е за всички честоти.","Then all frequencies would be lost."),
   L("Каналите отчитат въртене, не звук.","The canals sense rotation, not sound."),
   L("Вярно: тясната твърда основа носи високите честоти; 4 kHz е на ≈12 mm.","Correct: the narrow, stiff base carries high frequencies; 4 kHz lies at ≈12 mm.")],
  expl:L("Greenwood: 1 kHz ≈21 mm от основата.","Greenwood: 1 kHz ≈21 mm from the base.")},
 {q:L("Защо K⁺, а не Na⁺, деполяризира космената клетка?","Why does K⁺, not Na⁺, depolarise the hair cell?"),
  opts:[L("K⁺ каналите са по-бързи","K⁺ channels are faster"),L("Клетката няма K⁺ канали","The cell has no K⁺ channels"),L("Отолитите блокират Na⁺","Otoliths block Na⁺"),L("Ендолимфата е богата на K⁺ и е +80 mV: движещата сила е ≈150 mV","Endolymph is rich in K⁺ and at +80 mV: the driving force is ≈150 mV")],a:3,lvl:"U",stg:7,
  why:[L("Скоростта на канала не определя кой йон тече.","Channel speed does not decide which ion flows."),
   L("Механочувствителните канали на стереоцилиите пропускат K⁺.","The mechanosensitive stereocilia channels do pass K⁺."),
   L("Отолитите са в макулите и не блокират йони.","Otoliths sit on the maculae and do not block ions."),
   L("Вярно: +80 mV отвън и −70 mV вътре дават 150 mV за K⁺ навътре.","Correct: +80 mV outside and −70 mV inside give 150 mV for K⁺ inward.")],
  expl:L("Stria vascularis поддържа +80 mV.","The stria vascularis maintains +80 mV.")},
 {q:L("Пациент се върти на стол 30 s и рязко спира. Какво усеща?","A patient spins on a chair for 30 s and stops abruptly. What does he feel?"),
  opts:[L("Шум в ушите","Ringing in the ears"),L("Въртене в обратна посока, с нистагъм","Rotation the other way, with nystagmus"),L("Наклон напред","Forward tilt"),L("Нищо, въртенето е спряло","Nothing, rotation has stopped")],a:1,lvl:"A",stg:7,
  why:[L("Охлювът не реагира на въртене.","The cochlea does not respond to rotation."),
   L("Вярно: ендолимфата продължава и огъва купулата наобратно.","Correct: the endolymph keeps moving and bends the cupula backwards."),
   L("Наклонът се отчита от макулите, не от каналите.","Tilt is sensed by the maculae, not the canals."),
   L("Каналите отчитат промяната на скоростта, а спирането е рязка промяна.","The canals sense changes in velocity, and stopping is an abrupt change.")],
  expl:L("Пробвай „Завърти“, после „Спри“.","Try “Spin”, then “Stop”.")},
];
const EXP=[
 {q:L("Миопия −3 D: каква леща връща фокуса върху ретината?","Myopia −3 D: which lens puts the focus back on the retina?"),
  opts:["+3 D","−3 D",L("Никаква — помага акомодацията","None — accommodation helps")],a:1,set:{"pre": "myo", "sl": {"G": -3}},
  expl:L("Разсейващата леща мести фокуса назад: def ≈0.","The diverging lens moves the focus back: def ≈0.")},
 {q:L("На 60 г. книгата на 33 cm е размазана. С +3 D какво става?","At 60 the book at 33 cm is blurred. With +3 D what happens?"),
  opts:[L("Остава размазана","It stays blurred"),L("Става рязка, но далечното се размазва","It becomes sharp, but distance blurs"),L("Всичко става рязко","Everything becomes sharp")],a:1,set:{"pre": "pres", "sl": {"G": 3}},
  expl:L("Очилата за четене слагат и близката, и далечната точка на 33 cm.","Reading glasses put both the near and far point at 33 cm.")},
 {q:L("Ярка светлина (10⁵ R*/s): какво става с пръчицата и зеницата?","Bright light (10⁵ R*/s): what happens to the rod and the pupil?"),
  opts:[L("Пръчицата се деполяризира, зеницата се разширява","The rod depolarises, the pupil dilates"),L("Пръчицата е на −70 mV, глутаматът ≈1 %, зеницата 2 mm","The rod is at −70 mV, glutamate ≈1 %, pupil 2 mm"),L("Нищо","Nothing")],a:1,set:{"pre": "emm", "sl": {"lgI": 5}},
  expl:L("Пръчиците са наситени; денем виждат колбичките.","Rods are saturated; in daylight cones do the seeing.")},
 {q:L("Тъмна адаптация (×60): кога е възстановена половината от родопсина?","Dark adaptation (×60): when is half of the rhodopsin restored?"),
  opts:["≈30 s","≈5 min","≈2 h"],a:1,set:{"pre": "dark"},
  expl:L("τ ≈400 s: половината за ≈4,6 min; пълната адаптация е 20–40 min.","τ ≈400 s: half in ≈4.6 min; full adaptation takes 20–40 min.")},
 {q:L("Тон 4000 Hz: къде трепти базиларната мембрана най-силно?","A 4000 Hz tone: where does the basilar membrane vibrate most?"),
  opts:[L("≈12 mm от основата","≈12 mm from the base"),L("При върха (35 mm)","At the apex (35 mm)"),L("Еднакво навсякъде","Equally everywhere")],a:0,set:{"pre": "emm", "sl": {"fHz": 4000}},
  expl:L("Greenwood: 4 kHz → 11,7 mm; 1 kHz → 21 mm.","Greenwood: 4 kHz → 11.7 mm; 1 kHz → 21 mm.")},
];
const gl=[
 {t:L("Акомодация","Accommodation"),re:"акомодаци[а-я]*",d:L("Засилване на лещата за близо чрез съкращение на цилиарния мускул.","Strengthening of the lens for near vision by ciliary muscle contraction.")},
 {t:L("Миопия","Myopia"),re:"миопи[а-я]*|късоглед[а-я]*",d:L("Късогледство: далечното се фокусира пред ретината; минус леща.","Short-sightedness: distant objects focus in front of the retina; minus lens.")},
 {t:L("Хиперметропия","Hyperopia"),re:"хиперметропи[а-я]*|далекоглед[а-я]*",d:L("Далекогледство: без акомодация фокусът е зад ретината; плюс леща.","Long-sightedness: without accommodation the focus is behind the retina; plus lens.")},
 {t:L("Пресбиопия","Presbyopia"),re:"пресбиопи[а-я]*",d:L("Възрастова загуба на акомодацията при втвърдяване на лещата.","Age-related loss of accommodation as the lens stiffens.")},
 {t:L("Родопсин","Rhodopsin"),re:"родопсин[а-я]*",d:L("Пигментът на пръчиците: опсин + 11-цис-ретинал (GPCR).","The rod pigment: opsin + 11-cis-retinal (a GPCR).")},
 {t:L("Трансдуцин","Transducin"),re:"трансдуцин[а-я]*",d:L("G-белтъкът на фоторецепторите; включва PDE, която разгражда cGMP.","The photoreceptor G protein; it switches on PDE, which breaks down cGMP.")},
 {t:L("Тъмнинен ток","Dark current"),re:"тъмнин[а-я]* ток[а-я]*",d:L("Входящ ток (≈−35 pA) през отворените от cGMP канали на пръчицата на тъмно.","Inward current (≈−35 pA) through the cGMP-gated rod channels in the dark.")},
 {t:L("Фовея","Fovea"),re:"фове[а-я]*",d:L("Централната ямка на жълтото петно — само колбички, най-остро зрение.","The central pit of the macula — cones only, sharpest vision.")},
 {t:L("Базиларна мембрана","Basilar membrane"),re:"базиларн[а-я]* мембран[а-я]*",d:L("Мембраната под Кортиевия орган; всяка честота я люлее на свое място.","The membrane under the organ of Corti; each frequency shakes it at its own place.")},
 {t:L("Ендолимфа","Endolymph"),re:"ендолимф[а-я]*",d:L("Течност на вътрешното ухо: ≈150 mM K⁺, +80 mV (stria vascularis).","Inner-ear fluid: ≈150 mM K⁺, +80 mV (stria vascularis).")},
 {t:L("Отолити","Otoliths"),re:"отолит[а-я]*",d:L("Кристалчета CaCO₃ върху макулите; отчитат наклон и линейно ускорение.","CaCO₃ crystals on the maculae; they sense tilt and linear acceleration.")},
 {t:L("Нистагъм","Nystagmus"),re:"нистагм[а-я]*|нистагъм",d:L("Ритмично движение на очите: бавна фаза (ВОР) и бърз връщащ скок.","Rhythmic eye movement: a slow phase (VOR) and a fast reset.")},
];
/*GEN:END*/
  const EXPV = EXP.map(e => { const o = Object.assign({}, e.set), sl = Object.assign({}, o.sl || {}); if (sl.fHz != null) { delete sl.fHz; o.ev = "tone4k"; } o.sl = sl; return Object.assign({}, e, { set: o }); });

  function view(main) {
    reset(M.params0());
    const cfg = {
      key: ID, h2: L("Зрение, слух и равновесие", "Vision, hearing and balance"),
      lead: L("Лъчева диаграма на окото, фототокът на пръчицата и мястото на тона по базиларната мембрана. Смени дължината на окото, възрастта и очилата, за да видиш къде пада фокусът; завърти купулата или смени тона.", "Ray diagram of the eye, the rod photocurrent and the tone's place on the basilar membrane. Change eye length, age and glasses to see where the focus falls; spin the cupula or change the tone."),
      ch: 450, cw: 640, speed: 1, dtmax: 0.05, hmax: 600, recdt: 0.5, sl: SL.map(o => Object.assign({}, o, o.unit ? { unit: T_(o.unit) } : {})), pre: PRE, exp: EXPV,
      ev: Object.fromEntries(Object.entries(EV).map(([k, v]) => [k, { l: T_(v.l), f: v.f }])),
      init: p => reset(p),
      step(s, p, dt) {
        if (!(dt > 0)) return; S.p = full(p); S.s = Object.assign(s, M.step(s, S.p, dt)); S.t += dt;
        S.ha += dt; if (S.ha >= 0.05) { S.ha = 0; const d = M.derived(S.s, S.p); S.hI.push(d.Icng); S.hV.push(d.Vm); if (S.hI.length > NX) { S.hI.shift(); S.hV.shift(); } }
      },
      rec: () => [S.t, S.s.A],
      calc: () => null, stats: () => stats(), note: () => note(), draw, plots: [],
      legend: `<span><i style="background:${C.ray}"></i>${T_(L("лъчи, леща", "rays, lens"))}</span><span><i style="background:${C.ret}"></i>${T_(L("ретина, фототок", "retina, photocurrent"))}</span><span><i style="background:${C.vm}"></i>${T_(L("Vm, купула", "Vm, cupula"))}</span><span><i style="background:${C.cone}"></i>${T_(L("M-колбички", "M cones"))}</span><span><i style="background:${C.ear}"></i>${T_(L("място на тона", "tone place"))}</span>`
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
  zRegister(ID, { name: L("Зрение, слух и равновесие", "Vision, hearing and balance"), view, tests, exp: EXPV, gl, en: EN });
})();
