/* ===== eeg: ЕЕГ, сън, висши функции — модел, изглед, тест (надградена тема) =====
   Спецификация: design/topics/eeg/spec.json. Източници: Guyton & Hall гл. 58–60.
   Модел: време в s, вътрешна стъпка 0,004 s. Нощта (8 h) върви с 5 min/s. */
(function () {
  "use strict";
  const ID = "eeg";
  // ---------- МОДЕЛ (чист JS; тест: node design/tools/spec-test.mjs eeg) ----------
// ЕЕГ, сън, абсанс — референтен модел (spec: design/topics/eeg/spec.json).
// Време: s. Вътрешна стъпка DT = 0,004 s (250 Hz; step натрупва dt → детерминирано при всеки dt на изгледа).
// Верига: ACh/NA от РАС → Vtc (затварят K⁺ канали на изтичане) → hT (деинактивация на T-тип Ca²⁺; h∞ по Huguenard & McCormick 1992)
//   → тоничен / пачков режим → синхронизация (syn) → доминираща честота (fdom) и амплитуда (amp) на ЕЕГ.
// Абсанс: прекомерен T-ток (gT, % от нормата; етосуксимид eth го блокира) → шип–вълна 3 Hz; релаксационен осцилатор sz/rf → епизоди ≈10 s.
// Нощ: M.night(s) пуска хипнограма (90-min цикли, 8 h) с ускорение p.nsp min/s; тогава ACh/NA следват таблицата TGT, а не плъзгачите.
// Сигнали за следите: eeg (µV), eye (°), emgv (µV) + кръгови буфери bE/bO/bM (6 s при 250 Hz), индекс k (следващата позиция).
// Пристъпът: sz (0–1) с бавна умора rf; видимата част zz = (sz−0,1)/0,8. nsz брои епизодите.
// Вътрешни (не са за 3D): rf, on, acc, k, pa, ps, pp, pw, tw, nz, ea, es, fj, fk, b1, b2, rs, sac, bE, bO, bM.
(window.__M=window.__M||{})["eeg"]=(function(){
const cl=(x,a,b)=>Math.max(a,Math.min(b,x)),sg=x=>1/(1+Math.exp(-x)),DT=0.004,N=1500,TP=2*Math.PI;
// хипнограма: [край, min; стадий 0 W, 1 N1, 2 N2, 3 N3, 4 REM] — 5 цикъла по 90 min; N3 в първата третина, REM се удължава към сутринта
const HYP=[[10,0],[15,1],[30,2],[75,3],[90,2],[100,4],[103,1],[125,2],[155,3],[175,2],[190,4],[193,1],[230,2],[240,3],[260,2],[280,4],
 [282,0],[285,1],[345,2],[370,4],[372,0],[375,1],[430,2],[460,4],[480,0]];
const TGT=[[100,100],[55,60],[30,40],[10,20],[110,5]];   // [ACh, NA] в % от будност за W, N1, N2, N3, REM
const M={
params0:()=>({ach:100,na:100,att:0,gT:100,eth:0,night0:0,tn0:0,nsp:5,
 Vs:-76,dV:16,wA:0.7,hV:-81,hk:4,tauM:0.5,tauV:0.2,tauH:0.1,
 fA:10,dfB:10,fS0:1,dfS:5.5,A0:12,As:140,
 zth:1.4,zatt:0.3,Vsz:8,fsw:3,Asw:250,tSz:0.3,tOn:14,tOff:45}),
hinf:(V,p)=>1/(1+Math.exp((V-p.hV)/p.hk)),
hyp:tn=>{if(tn<0)return -1;for(const h of HYP)if(tn<h[0])return h[1];return 0},
tgt(s,p){const h=M.hyp(s.tn);return h<0?[p.ach,p.na]:TGT[h]},
gTe:p=>p.gT*(1-cl(p.eth,0,100)/100),
Z:p=>M.gTe(p)/100-p.zth-p.zatt*p.att/100,                  // склонност към абсанс (>0 → пристъпи)
zz:s=>cl((s.sz-0.1)/0.8,0,1),                              // видима част на пристъпа (под 0,1 — без шип–вълна)
Vinf(s,p){const m=cl((p.wA*s.ACh+(1-p.wA)*s.NA)/100,0,1.2);return p.Vs+p.dV*m-p.Vsz*M.zz(s)},
q(s,p){const gTe=M.gTe(p),V=s.Vtc,z=M.zz(s),
  bT=gTe/100*s.hT/M.hinf(-75,p),brst=cl((bT-0.1)/0.4,0,1),
  w=sg(V+64.5),act=cl(p.att/100+(s.ACh-s.NA)/80,0,1),
  deep=cl((-V-68.5)/5.5,0,1)*Math.min(1,gTe/50),
  synT=0.27*(1-act),synS=0.25+0.7*deep*deep,syn0=w*synT+(1-w)*synS,
  fT=p.fA+p.dfB*act,fS=p.fS0+p.dfS*cl((V+74.5)/6.5,0,1),
  fdom=(1-z)*(w*fT+(1-w)*fS)+z*p.fsw,amp=(1-z)*(p.A0+p.As*syn0)+z*p.Asw,
  atn=sg((s.ACh-s.NA-60)/8),emg=(30+0.7*cl(s.NA,0,120))*(1-atn),
  spn=Math.exp(-Math.pow((V+70.5)/1.8,2))*Math.min(1,gTe/50)*(1-z);
 const stg=z>0.5?5:s.ACh-s.NA>60?4:V>-64.5?0:V>-68.5?1:V>-72.5?2:3;
 return {gTe,bT,brst,w,act,synT,synS,syn:(1-z)*syn0+z,fT,fS,fdom,amp,atn,emg,spn,rem:atn*(1-z),stg}},
rnd(s){s.rs=(Math.imul(s.rs,1664525)+1013904223)>>>0;return s.rs/4294967296},
wave(s,p){const d=M.q(s,p),z=M.zz(s);s.tw+=DT;
 const g=()=>(M.rnd(s)+M.rnd(s)+M.rnd(s)-1.5)*2,ou=(x,tau)=>x-x*DT/tau+Math.sqrt(2*DT/tau)*g(); // Орнщайн–Уленбек, σ = 1
 s.ea=ou(s.ea,0.45);s.es=ou(s.es,1.1);s.fj=ou(s.fj,0.7);s.fk=ou(s.fk,1.6);                 // обвивки и трептене на честотата
 s.pa+=TP*d.fT*(1+(0.035+0.07*d.act)*s.fj)*DT;                                              // α 10 ± 0,4 Hz; β е по-неправилен
 s.ps+=TP*d.fS*(1+0.14*s.fk)*DT;
 s.pw+=TP*p.fsw*DT;s.pp+=TP*13*DT;
 s.nz+=M.rnd(s)-0.5-0.15*s.nz;                                                              // фон < 7 Hz
 const nb=1.72*s.b1-0.8649*s.b2+g();s.b2=s.b1;s.b1=nb;                                      // фон ≈ 21 Hz (резонатор, r = 0,93)
 const ta=0.5*(p.A0+p.As*d.synT)*Math.max(0.18,Math.min(1.3,0.72+0.3*s.ea)),              // α идва на „вретена“ за 1–2 s
  sa=0.5*(p.A0+p.As*d.synS)*Math.max(0.4,Math.min(1.35,0.84+0.26*s.es));
 let v=(1-z)*(d.w*ta*Math.sin(s.pa)+(1-d.w)*sa*(Math.sin(s.ps)+0.25*Math.sin(2*s.ps+0.5))/1.1);
 v+=(1-z)*((2.2+0.1*(1-d.w)*sa)*s.nz+(0.2+0.2*d.act+0.18*d.rem)*nb);
 const u=s.tw%5.3;if(u<1)v+=d.spn*18*Math.sin(Math.PI*u)*Math.sin(s.pp);                  // сънно вретено 13 Hz, ≈1 s
 const kc=(s.tw+2.1)%9.7;if(kc<0.6)v+=d.spn*(kc<0.2?-70*Math.sin(Math.PI*kc/0.2):45*Math.sin(Math.PI*(kc-0.2)/0.4)); // K-комплекс
 if(z>0.01){const x=(s.pw/TP)%1;v+=z*0.5*p.Asw*(x<0.08?Math.sin(Math.PI*x/0.08):x>0.15?-Math.sin(Math.PI*(x-0.15)/0.85):0)} // шип–вълна
 s.eeg=v;
 const r1=M.rnd(s),r2=M.rnd(s);                                                             // очи: сакади (REM на пачки, будност с внимание)
 if(d.rem>0.3&&s.tw%4<2.2){if(r1<DT/0.3)s.sac=(r2-0.5)*30}else if(d.act>0.3&&d.rem<0.3){if(r1<DT/1.2)s.sac=(r2-0.5)*20}else s.sac*=1-DT/0.5;
 const slow=Math.exp(-Math.pow((s.Vtc+67)/1.5,2))*(1-d.rem)*12*Math.sin(TP*0.25*s.tw);       // N1: бавни търкалящи движения
 s.ey+=(s.sac-s.ey)*DT/0.02;s.eye=s.ey+slow;
 s.emgv=d.emg*0.4*(M.rnd(s)-0.5);
 s.bE[s.k]=s.eeg;s.bO[s.k]=s.eye;s.bM[s.k]=s.emgv;s.k=(s.k+1)%N},
sub(s,p){const t=M.tgt(s,p);
 s.ACh+=(t[0]-s.ACh)*DT/p.tauM;s.NA+=(t[1]-s.NA)*DT/p.tauM;
 s.Vtc+=(M.Vinf(s,p)-s.Vtc)*DT/p.tauV;
 s.hT+=(M.hinf(s.Vtc,p)-s.hT)*DT/p.tauH;
 s.sz+=(sg((M.Z(p)+0.5*s.sz-s.rf)/0.05)-s.sz)*DT/p.tSz;
 s.rf+=(s.sz*(1.5-s.rf)/p.tOn-(1-s.sz)*s.rf/p.tOff)*DT;
 if(s.sz>0.5&&!s.on){s.on=1;s.nsz++}else if(s.sz<0.3)s.on=0;
 if(s.tn>=0){s.tn+=p.nsp*DT;if(s.tn>=480)s.tn=-1}
 M.wave(s,p)},
night(s){s.tn=0;return s},                                   // събитие „Нощ“: хипнограмата тръгва от 0 min
init(p){const s={ACh:p.ach,NA:p.na,Vtc:-60,hT:0,sz:0,rf:0,nsz:0,on:0,tn:p.night0?p.tn0:-1,eeg:0,eye:0,emgv:0,
  acc:0,k:0,pa:0,ps:0,pp:0,pw:0,tw:0,nz:0,ea:0,es:0,fj:0,fk:0,b1:0,b2:0,rs:12345,sac:0,ey:0,bE:new Array(N).fill(0),bO:new Array(N).fill(0),bM:new Array(N).fill(0)};
 const t=M.tgt(s,p);s.ACh=t[0];s.NA=t[1];s.Vtc=M.Vinf(s,p);s.hT=M.hinf(s.Vtc,p);s.rf=cl(M.Z(p)-0.05,0,1.5);
 for(let i=0;i<N;i++)M.wave(s,p);                            // пълни 6 s следа без да мести състоянието
 return s},
step(s,p,dt){s.acc+=dt;let n=0;while(s.acc>=DT&&n<50000){M.sub(s,p);s.acc-=DT;n++}if(n>=50000)s.acc=0;return s},
derived(s,p){const d=M.q(s,p),h=M.hyp(s.tn);
 return {gTe:d.gTe,bT:d.bT,brst:d.brst,mode:d.brst>0.5?1:0,act:d.act,syn:d.syn,fdom:d.fdom,band:d.fdom<4?0:d.fdom<8?1:d.fdom<13?2:3,
  amp:d.amp,spn:d.spn,emg:d.emg,atn:d.atn,rem:d.rem,stg:d.stg,hyp:h,cyc:s.tn<10?0:Math.min(5,Math.floor((s.tn-10)/90)+1)}}};
return M})();

  const M = window.__M[ID];
  if (typeof zRegister !== "function") return;                           // в Node спираме тук
  const T_ = x => (window.T ? window.T(x) : x), EN = (window.__EN = window.__EN || {}), L = (bg, en) => { if (en) EN[bg] = en; return bg; };
  const f = (v, d) => (Number.isFinite(v) ? (typeof fmt === "function" ? fmt(v, d) : v.toFixed(d)) : "—").replace("-", "−");
  const C = { eeg: "#4dabf7", eog: "#9c36b5", emg: "#e8590c", grey: "#868e96", d: "#7950f2", th: "#9c36b5", a: "#4dabf7", b: "#e03131", sz: "#e03131" };

  const S = (window.__S = window.__S || {})[ID] = { p: M.params0(), s: null, t: 0 };
  S.s = M.init(S.p);
  const PRE = {
    alpha: { n: L("Будност, очи затворени", "Awake, eyes closed"), set: {}, info: L("α-ритъм: 10 Hz, ≈50 µV. TC невроните са на −60 mV, тоничен режим.", "α rhythm: 10 Hz, ≈50 µV. TC neurons at −60 mV, tonic mode.") },
    beta: { n: L("Бдителност", "Alert"), set: { att: 100 }, info: L("Очите са отворени, вниманието е високо: β 20 Hz, ≈12 µV — десинхронизация.", "Eyes open, attention high: β 20 Hz, ≈12 µV — desynchronisation.") },
    n3: { n: L("Дълбок сън N3", "Deep sleep N3"), set: { ach: 10, na: 20 }, info: L("ACh 10, NA 20 %: TC на −74 mV, пачки. δ ≈1,5 Hz, ≈140 µV; тонус 44 %.", "ACh 10, NA 20 %: TC at −74 mV, bursts. δ ≈1.5 Hz, ≈140 µV; tone 44 %.") },
    rem: { n: L("REM сън", "REM sleep"), set: { ach: 110, na: 5 }, info: L("ACh висок, NA ≈0: ЕЕГ 16,5 Hz, ≈21 µV, като будност; ЕМГ ≈0 %, бързи сакади.", "ACh high, NA ≈0: EEG 16.5 Hz, ≈21 µV, like waking; EMG ≈0 %, rapid saccades.") },
    abs: { n: L("Абсансен пристъп", "Absence seizure"), set: { gT: 200 }, info: L("T-ток 200 %: шип–вълна 3 Hz, ≈250 µV, ≈8 s на всеки ≈21 s; тонусът остава.", "T current 200 %: 3 Hz spike-wave, ≈250 µV, ≈8 s every ≈21 s; tone is kept.") }
  };
  const EV = { night: { l: L("Пусни нощта", "Run the night"), f: s => { M.night(s); } } };
  const KEYS = ["ach", "na", "att", "gT", "eth"];
  const full = p => { const o = M.params0(); KEYS.forEach(k => { if (p[k] != null) o[k] = p[k]; }); return o; };

  const SL = [
    { k: "ach", label: L("Ацетилхолин (РАС)", "Acetylcholine (RAS)"), min: 0, max: 120, step: 5, value: 100, unit: "%", hint: L("N3 ≈10, REM ≈110", "N3 ≈10, REM ≈110") },
    { k: "na", label: L("Норадреналин (синьо петно)", "Noradrenaline (locus coeruleus)"), min: 0, max: 120, step: 5, value: 100, unit: "%", hint: L("N3 ≈20, REM ≈5", "N3 ≈20, REM ≈5") },
    { k: "att", label: L("Внимание, отворени очи", "Attention, eyes open"), min: 0, max: 100, step: 10, value: 0, unit: "%", hint: L("100 % = β", "100 % = β") },
    { k: "gT", label: L("T-тип Ca²⁺ ток (CaV3)", "T-type Ca²⁺ current (CaV3)"), min: 20, max: 250, step: 10, value: 100, unit: "%", hint: L("≈200 % = абсанс", "≈200 % = absence") },
    { k: "eth", label: L("Етосуксимид (блок на T-тока)", "Ethosuximide (T-current block)"), min: 0, max: 80, step: 5, value: 0, unit: "%", hint: L("лекува абсанса", "treats absence") }
  ];
  const TX = {
    eeg: L("ЕЕГ, µV", "EEG, µV"), eog: L("ЕОГ (очи), °", "EOG (eyes), °"), emg: L("ЕМГ (тонус), µV", "EMG (tone), µV"), sec: L("s (последни 6 s)", "s (last 6 s)"),
    fd: L("Доминираща честота", "Dominant frequency"), hyp: L("Хипнограма (8 h)", "Hypnogram (8 h)"), h: L("часове", "hours"),
    st: [L("Будност", "Awake"), L("Сън N1", "Sleep N1"), L("Сън N2", "Sleep N2"), L("Сън N3", "Sleep N3"), L("REM сън", "REM sleep"), L("Абсанс", "Absence")],
    hl: [L("Будност", "Awake"), L("REM", "REM"), L("N1", "N1"), L("N2", "N2"), L("N3", "N3")],
    tonic: L("тоничен режим", "tonic mode"), burst: L("пачков режим", "burst mode")
  };
  const BN = ["δ", "θ", "α", "β"], BC = [C.d, C.th, C.a, C.b], BR = ["<4", "4–8", "8–13", ">13"];
  const HY = [0, 4, 1, 2, 3];                       // ред на редовете: W, REM, N1, N2, N3 (код стадий → ред)
  const ROW = { 0: 0, 4: 1, 1: 2, 2: 3, 3: 4 };

  function draw(g, p, R, t) {
    const P = S.p, s = S.s, d = M.derived(s, P), F = "Commissioner, sans-serif", W = 640, H = 450;
    g.fillStyle = "#16181c"; g.fillRect(0, 0, W, H); g.textBaseline = "alphabetic"; g.textAlign = "left";
    const txt = (str, x, y, sz, col, w, al) => { g.font = (w || 400) + " " + sz + "px " + F; g.fillStyle = col || "rgba(255,255,255,.85)"; g.textAlign = al || "left"; g.fillText(str, x, y); g.textAlign = "left"; };
    const night = s.tn >= 0;
    // --- шапка: честота, лента, стадий ---
    txt(T_(TX.fd), 14, 20, 11, "rgba(255,255,255,.6)");
    txt(f(d.fdom, 1) + " Hz", 14, 52, 30, "#fff", 700);
    for (let i = 0; i < 4; i++) {
      const x = 190 + i * 62, on = d.band === i && d.stg !== 5;
      g.fillStyle = on ? BC[i] : "rgba(255,255,255,.06)"; g.fillRect(x, 14, 56, 40); g.strokeStyle = BC[i]; g.lineWidth = 1; g.strokeRect(x, 14, 56, 40);
      txt(BN[i], x + 28, 36, 18, "#fff", 700, "center"); txt(BR[i] + " Hz", x + 28, 49, 9.5, on ? "#fff" : "rgba(255,255,255,.55)", 400, "center");
    }
    const sc = d.stg === 5 ? C.sz : d.stg === 4 ? C.eog : d.stg === 0 ? C.eeg : C.d;
    txt(T_(TX.st[d.stg]), 626, 34, 17, sc, 700, "right");
    txt(d.mode ? T_(TX.burst) : T_(TX.tonic), 626, 50, 11, "rgba(255,255,255,.65)", 400, "right");
    // --- следи ---
    const X0 = 56, XW = 570, N = s.bE.length, ST = 3, nP = Math.floor(N / ST);
    const tr = [[TX.eeg, s.bE, C.eeg, 150, [-100, 0, 100]], [TX.eog, s.bO, C.eog, 20, [-15, 0, 15]], [TX.emg, s.bM, C.emg, 30, [-15, 0, 15]]];
    const PY = 72, PH = night ? 74 : 98, PS = PH + 24;
    tr.forEach((q, i) => {
      const y = PY + i * PS, mid = y + PH / 2;
      let sc2 = q[3]; if (i === 0) sc2 = Math.max(150, Math.min(400, d.amp * 0.75 + 20));
      g.fillStyle = "rgba(255,255,255,.05)"; g.fillRect(X0, y, XW, PH); g.strokeStyle = "rgba(255,255,255,.2)"; g.lineWidth = 1; g.strokeRect(X0, y, XW, PH);
      txt(T_(q[0]), X0, y - 5, 11, q[2], 600);
      q[4].forEach(v => { const yy = mid - v / sc2 * PH / 2; if (yy > y && yy < y + PH) { g.fillStyle = "rgba(255,255,255,.1)"; g.fillRect(X0, yy, XW, 1); txt(f(i === 0 ? v * sc2 / 150 : v, 0), X0 - 4, yy + 3.5, 9.5, "rgba(255,255,255,.55)", 400, "right"); } });
      g.save(); g.beginPath(); g.rect(X0, y, XW, PH); g.clip(); g.strokeStyle = q[2]; g.lineWidth = 1.4; g.beginPath();
      for (let j = 0; j < nP; j++) { const v = q[1][(s.k + j * ST) % N], x = X0 + j / (nP - 1) * XW, yy = mid - v / sc2 * PH / 2; j ? g.lineTo(x, yy) : g.moveTo(x, yy); }
      g.stroke(); g.restore();
    });
    const yb = PY + 3 * PS - 12;
    for (let k = 0; k <= 6; k++) { const x = X0 + k / 6 * XW; txt(String(k - 6).replace("-", "−"), x, yb + 8, 9.5, "rgba(255,255,255,.55)", 400, "center"); }
    txt(T_(TX.sec), X0 + XW, yb + 20, 9.5, "rgba(255,255,255,.55)", 400, "right");
    // --- хипнограма ---
    if (night) {
      const hy = PY + 3 * PS + 12, hh = 5 * 13;
      txt(T_(TX.hyp) + " · " + f(s.tn / 60, 1) + " h", X0, hy - 4, 11, "rgba(255,255,255,.8)", 600);
      g.fillStyle = "rgba(255,255,255,.05)"; g.fillRect(X0, hy, XW, hh); g.strokeStyle = "rgba(255,255,255,.2)"; g.strokeRect(X0, hy, XW, hh);
      for (let r = 0; r < 5; r++) txt(T_(TX.hl[r]), X0 - 4, hy + r * 13 + 10, 9.5, "rgba(255,255,255,.55)", 400, "right");
      g.strokeStyle = C.eeg; g.lineWidth = 1.8; g.beginPath(); let st = false, lastY = 0;
      for (let m = 0; m <= Math.min(480, s.tn); m += 2) { const yy = hy + ROW[M.hyp(m)] * 13 + 6.5, x = X0 + m / 480 * XW; if (!st) { g.moveTo(x, yy); st = true; } else { g.lineTo(x, lastY); g.lineTo(x, yy); } lastY = yy; }
      g.stroke();
      const cx = X0 + Math.min(480, s.tn) / 480 * XW; g.strokeStyle = "#fff"; g.lineWidth = 1; g.beginPath(); g.moveTo(cx, hy); g.lineTo(cx, hy + hh); g.stroke();
      for (let h = 0; h <= 8; h += 2) txt(String(h), X0 + h / 8 * XW, hy + hh + 11, 9.5, "rgba(255,255,255,.55)", 400, "center");
      txt(T_(TX.h), X0 + XW, hy + hh + 11 + 0, 9.5, "rgba(255,255,255,.4)", 400, "right");
    }
  }
  function stats() {
    const s = S.s, P = S.p, d = M.derived(s, P), night = s.tn >= 0;
    return [[L("Доминираща честота", "Dominant frequency"), f(d.fdom, 1) + " Hz"], [L("Амплитуда връх–връх", "Peak-to-peak amplitude"), f(d.amp, 0) + " µV"],
      [L("Стадий", "Stage"), T_(TX.st[d.stg])], [L("Vm на TC невроните", "TC neuron Vm"), f(s.Vtc, 0) + " mV"], [L("Пачков режим на TC", "TC burst mode"), f(d.brst * 100, 0) + " %"],
      [L("Синхронизация", "Synchrony"), f(d.syn * 100, 0) + " %"], [L("ЕМГ тонус", "EMG tone"), f(d.emg, 0) + " %"], [L("Ефективен T-ток", "Effective T current"), f(d.gTe, 0) + " %"],
      [L("Абсанси от началото", "Absences so far"), f(s.nsz, 0)], [L("Час на нощта", "Night time"), night ? f(s.tn / 60, 1) + " h" : "—"]].map(x => [T_(x[0]), x[1]]);
  }
  function note() {
    const s = S.s, P = S.p, d = M.derived(s, P);
    if (d.stg === 5) return T_(L("Абсанс: прекомерен T-ток вкарва таламо-кортикалната верига в шип–вълна 3 Hz; тонусът се запазва, съзнанието «изключва» за секунди.", "Absence: excess T current locks the thalamocortical loop into 3 Hz spike-wave; tone is kept while awareness lapses for seconds."));
    if (P.gT >= 150 && P.eth > 0) return T_(L("Етосуксимидът блокира T-тока: ефективният ток пада и пристъпите отслабват.", "Ethosuximide blocks the T current: the effective current falls and seizures fade."));
    if (s.tn >= 0) return T_(L("Нощта върви: ACh и NA следват хипнограмата, плъзгачите им не действат. Всеки ≈90 min сменя NREM с REM.", "The night is running: ACh and NA follow the hypnogram, so their sliders have no effect. NREM and REM alternate every ≈90 min."));
    if (d.stg === 4) return T_(L("REM: ЕЕГ като при будност, но ЕМГ ≈0 (атония) и бързи сакади по ЕОГ.", "REM: waking-like EEG, but EMG ≈0 (atonia) and rapid saccades on the EOG."));
    if (d.stg === 3) return T_(L("N3: TC невроните са хиперполяризирани, T-каналите се деинактивират и пачките дават бавни δ-вълни.", "N3: TC neurons are hyperpolarised, T channels de-inactivate and bursts produce slow δ waves."));
    if (d.stg === 2) return T_(L("N2: на фона на θ се появяват сънни вретена (13 Hz) и K-комплекси.", "N2: on a θ background, sleep spindles (13 Hz) and K-complexes appear."));
    if (d.stg === 1) return T_(L("N1: α се разпада, TC започват да пачкат; очите се търкалят бавно.", "N1: α breaks up and TC cells start to burst; the eyes roll slowly."));
    if (P.att >= 60) return T_(L("Внимание: корта е активирана, невроните работят несинхронно — нисък β с малка амплитуда.", "Attention: the cortex is activated and neurons fire asynchronously — low-amplitude β."));
    return T_(L("Очи затворени: синхронни тонични TC неврони (−60 mV) дават α 10 Hz, ≈50 µV.", "Eyes closed: synchronous tonic TC neurons (−60 mV) give α at 10 Hz, ≈50 µV."));
  }
  /*GEN:BEGIN*/
const tests=[
 {q:L("Какво записва ЕЕГ от скалпа?","What does the scalp EEG record?"),
  opts:[L("Сумата от постсинаптичните потенциали на пирамидните клетки","The sum of postsynaptic potentials of pyramidal cells"),L("Активността на глията","Glial activity"),L("Акционните потенциали на аксоните","Axonal action potentials"),L("Потенциала на ликвора","The CSF potential")],a:0,lvl:"R",stg:2,
  why:[L("Вярно: бавните ПСП по успоредните апикални дендрити се сумират в дипол, който скалпът улавя.","Correct: slow PSPs on parallel apical dendrites sum into a dipole the scalp picks up."),
   L("Глията има бавни потенциали, но не тя създава ритмите на ЕЕГ.","Glia have slow potentials, but they do not create the EEG rhythms."),
   L("Акционните потенциали са кратки (≈1 ms) и несинхронни, затова се губят, преди да стигнат до скалпа.","Action potentials are brief (≈1 ms) and asynchronous, so they cancel before reaching the scalp."),
   L("Ликворът само провежда тока, той не е негов източник.","CSF only conducts the current; it is not its source.")],
  expl:L("G&H гл. 60: до ≈200 µV, само при синхронна работа.","G&H ch. 60: up to ≈200 µV, only with synchrony.")},
 {q:L("Защо δ-вълните в N3 са ≈3 пъти по-високи от α?","Why are N3 δ waves ≈3 times larger than α?"),
  opts:[L("Много повече клетки се деполяризират едновременно","Many more cells depolarise at the same time"),L("Черепът провежда по-добре в сън","The skull conducts better in sleep"),L("Акционните потенциали растат","Action potentials grow"),L("Кората е по-активна","The cortex is more active")],a:0,lvl:"U",stg:2,
  why:[L("Вярно: амплитудата расте със синхронизацията — в модела syn ≈0,93 срещу 0,27 при α.","Correct: amplitude grows with synchrony — in the model syn ≈0.93 versus 0.27 for α."),
   L("Проводимостта на тъканите не се мени със съня.","Tissue conductivity does not change with sleep."),
   L("Акционният потенциал е „всичко или нищо“ и не расте в сън.","The action potential is all-or-none and does not grow in sleep."),
   L("Активната кора е десинхронизирана и дава ниски бързи вълни.","An active cortex is desynchronised and gives small fast waves.")],
  expl:L("Модел: N3 ≈140, α ≈50, β ≈12 µV.","Model: N3 ≈140, α ≈50, β ≈12 µV.")},
 {q:L("Кога е най-изразен α-ритъмът?","When is the α rhythm most prominent?"),
  opts:[L("По време на абсанс","During an absence"),L("В дълбок сън","In deep sleep"),L("При умствена работа с отворени очи","During mental work with eyes open"),L("При спокойна будност със затворени очи, тилно","In relaxed wakefulness with eyes closed, occipitally")],a:3,lvl:"R",stg:1,
  why:[L("При абсанс се записва шип–вълна 3 Hz.","An absence shows 3 Hz spike-wave."),
   L("В дълбок сън преобладават δ-вълни под 4 Hz.","Deep sleep is dominated by δ waves below 4 Hz."),
   L("Умствената работа и отворените очи го блокират и го заменят с β.","Mental work and open eyes block it and replace it with β."),
   L("Вярно: ≈10 Hz, ≈50 µV над тилните дялове при отпускане със затворени очи.","Correct: ≈10 Hz, ≈50 µV over the occipital lobes when relaxed with eyes closed.")],
  expl:L("G&H гл. 60: α-блок при отваряне на очите.","G&H ch. 60: α block on eye opening.")},
 {q:L("Защо TC невронът дава пачки импулси само в сън?","Why does the TC neuron fire bursts only in sleep?"),
  opts:[L("K⁺ каналите се затварят","K⁺ channels close"),L("При −74 mV T-тип Ca²⁺ каналите се деинактивират","At −74 mV T-type Ca²⁺ channels de-inactivate"),L("Ацетилхолинът активира T-каналите","Acetylcholine activates T channels"),L("Тогава има повече Na⁺ канали","There are more Na⁺ channels then")],a:1,lvl:"U",stg:4,
  why:[L("Затварянето на K⁺ каналите деполяризира — това е будност, тоничен режим.","Closing K⁺ channels depolarises — that is waking, tonic mode."),
   L("Вярно: h∞ е ≈0,5 при −81 mV и ≈0,005 при −60 mV; готовите канали дават Ca²⁺ шип с пачка.","Correct: h∞ is ≈0.5 at −81 mV and ≈0.005 at −60 mV; ready channels give a Ca²⁺ spike with a burst."),
   L("Ацетилхолинът деполяризира неврона и така инактивира T-каналите.","Acetylcholine depolarises the neuron and so inactivates T channels."),
   L("Броят на Na⁺ каналите не се мени между будност и сън.","The number of Na⁺ channels does not change between waking and sleep.")],
  expl:"Huguenard & McCormick 1992."},
 {q:L("Коя структура синхронизира таламуса и създава сънните вретена?","Which structure synchronises the thalamus and creates sleep spindles?"),
  opts:[L("Синьото петно","The locus coeruleus"),L("Ретикуларното ядро на таламуса","The thalamic reticular nucleus"),L("Хипокампът","The hippocampus"),L("Малкият мозък","The cerebellum")],a:1,lvl:"U",stg:3,
  why:[L("Синьото петно е норадренергично и поддържа будността.","The locus coeruleus is noradrenergic and maintains wakefulness."),
   L("Вярно: GABA-ергичната обвивка ритмично задържа TC невроните и те отговарят с пачки 12–14 Hz.","Correct: this GABAergic shell inhibits TC neurons rhythmically and they answer with 12–14 Hz bursts."),
   L("Хипокампът участва в паметта, но не генерира вретената.","The hippocampus serves memory but does not generate spindles."),
   L("Малкият мозък не участва в таламокортикалните ритми.","The cerebellum takes no part in thalamocortical rhythms.")],
  expl:L("Steriade и сътр.: без ретикуларното ядро няма вретена.","Steriade et al.: no reticular nucleus, no spindles.")},
 {q:L("Двустранен инсулт в покрива на моста и средния мозък: пациентът не отваря очи на болка, ЕЕГ — дифузни δ-вълни. Какво е увредено?","Bilateral stroke of the pontine and midbrain tegmentum: the patient does not open his eyes to pain, EEG shows diffuse δ waves. What is damaged?"),
  opts:[L("Моторната кора","The motor cortex"),L("Възходящата ретикуларна активираща система","The ascending reticular activating system"),L("Гръбначният мозък","The spinal cord"),L("Малкият мозък","The cerebellum")],a:1,lvl:"A",stg:5,
  why:[L("Увредата на моторната кора дава парализа, не загуба на съзнание.","Motor cortex damage causes paralysis, not loss of consciousness."),
   L("Вярно: без ACh и NA таламусът се хиперполяризира и кората се синхронизира — кома (модел: ≈1 Hz).","Correct: without ACh and NA the thalamus hyperpolarises and the cortex synchronises — coma (model: ≈1 Hz)."),
   L("При увреда на гръбначния мозък съзнанието е запазено.","With spinal cord damage consciousness is preserved."),
   L("Малкият мозък не поддържа будността.","The cerebellum does not maintain wakefulness.")],
  expl:L("Пробвай ACh = 0, NA = 0.","Try ACh = 0, NA = 0.")},
 {q:L("Защо кофеинът държи човека буден?","Why does caffeine keep a person awake?"),
  opts:[L("Увеличава мелатонина","It raises melatonin"),L("Блокира орексиновите рецептори","It blocks orexin receptors"),L("Блокира аденозиновите рецептори","It blocks adenosine receptors"),L("Активира GABA_A рецепторите","It activates GABA_A receptors")],a:2,lvl:"U",stg:5,
  why:[L("Мелатонинът улеснява заспиването и кофеинът не го увеличава.","Melatonin eases sleep onset, and caffeine does not raise it."),
   L("Блокерите на орексина са сънотворни, а не стимуланти.","Orexin blockers are hypnotics, not stimulants."),
   L("Вярно: аденозинът се натрупва през деня и потиска будността, а кофеинът блокира рецепторите му.","Correct: adenosine accumulates during the day and suppresses arousal; caffeine blocks its receptors."),
   L("Активирането на GABA_A приспива — така действат бензодиазепините.","Activating GABA_A causes sleep — that is how benzodiazepines act.")],
  expl:L("Аденозинът идва от разграждането на АТФ.","Adenosine comes from ATP breakdown.")},
 {q:L("Полисомнография: ЕЕГ ниско и бързо, ЕМГ на брадичката плоско, ЕОГ — бързи сакади. Кой стадий?","Polysomnography: low fast EEG, flat chin EMG, rapid saccades on EOG. Which stage?"),
  opts:["N1","REM",L("Будност","Wake"),"N3"],a:1,lvl:"A",stg:6,
  why:[L("В N1 има θ-вълни и бавни движения на очите, а тонусът е запазен.","N1 has θ waves and slow eye movements, and tone is preserved."),
   L("Вярно: REM — ЕЕГ като будност, атония и бързи движения на очите (модел: 16,5 Hz, ЕМГ ≈0).","Correct: REM — waking-like EEG, atonia and rapid eye movements (model: 16.5 Hz, EMG ≈0)."),
   L("При будност ЕЕГ е подобно, но мускулният тонус е запазен.","Awake, the EEG is similar, but muscle tone is preserved."),
   L("В N3 ЕЕГ е от високи бавни δ-вълни.","In N3 the EEG consists of large slow δ waves.")],
  expl:L("Стадият се определя от трите записа заедно.","Stages are scored from all three recordings.")},
 {q:L("65-годишен мъж удря съпругата си насън, докато „се бие“ в съня. Какво липсва?","A 65-year-old man hits his wife while ‘fighting’ in a dream. What is missing?"),
  opts:[L("δ-сънят","δ sleep"),L("α-ритъмът","The α rhythm"),L("Атонията в REM","REM atonia"),L("Сънните вретена","Sleep spindles")],a:2,lvl:"A",stg:6,
  why:[L("Липсата на δ-сън дава неосвежаващ сън, но не и движения по сънища.","Lack of δ sleep makes sleep unrefreshing but does not cause dream enactment."),
   L("α-ритъмът е белег на будност, не на сънуване.","The α rhythm marks wakefulness, not dreaming."),
   L("Вярно: нарушение на поведението в REM — стволът не задържа мотоневроните; често предшества болест на Паркинсон.","Correct: REM sleep behaviour disorder — the brainstem fails to inhibit motor neurons; it often precedes Parkinson's disease."),
   L("Вретената са белег на N2, а сънищата с действие са в REM.","Spindles mark N2, while dreams with action occur in REM.")],
  expl:L("Модел: атонията следва ACh − NA.","Model: atonia follows ACh − NA.")},
 {q:L("Колко трае един цикъл на съня и кога преобладава N3?","How long is one sleep cycle and when does N3 dominate?"),
  opts:[L("≈4 h; в средата на нощта","≈4 h; mid-night"),L("≈20 min; към сутринта","≈20 min; towards morning"),L("≈90 min; към сутринта","≈90 min; towards morning"),L("≈90 min; в първата третина на нощта","≈90 min; in the first third of the night")],a:3,lvl:"R",stg:6,
  why:[L("Цикълът не е 4 h — за една нощ има 4–6 цикъла.","The cycle is not 4 h — a night has 4–6 cycles."),
   L("Цикълът е много по-дълъг от 20 min, а N3 намалява към сутринта.","The cycle is much longer than 20 min, and N3 declines towards morning."),
   L("Продължителността е вярна, но към сутринта преобладава REM, не N3.","The length is right, but REM, not N3, dominates towards morning."),
   L("Вярно: ≈5 цикъла по 90 min; δ-сънят е в първите цикли, а REM се удължава към сутринта.","Correct: ≈5 cycles of 90 min; δ sleep is in the early cycles and REM lengthens towards morning.")],
  expl:L("Модел: N2 ≈55, REM ≈22, N3 ≈19, N1 ≈4 % от съня.","Model: N2 ≈55, REM ≈22, N3 ≈19, N1 ≈4 % of sleep.")},
 {q:L("7-годишно момиче „замръзва“ за ≈10 s много пъти на ден; при хипервентилация — шип–вълна 3 Hz. Как действа етосуксимидът?","A 7-year-old girl ‘freezes’ for ≈10 s many times a day; hyperventilation brings out 3 Hz spike-wave. How does ethosuximide act?"),
  opts:[L("Усилва GABA_A рецепторите","It enhances GABA_A receptors"),L("Блокира NMDA рецепторите","It blocks NMDA receptors"),L("Блокира T-тип Ca²⁺ каналите в таламуса","It blocks thalamic T-type Ca²⁺ channels"),L("Блокира Na⁺ каналите","It blocks Na⁺ channels")],a:2,lvl:"A",stg:7,
  why:[L("Така действат бензодиазепините, не етосуксимидът.","That is how benzodiazepines act, not ethosuximide."),
   L("Блокът на NMDA не е механизмът на етосуксимида.","NMDA block is not ethosuximide's mechanism."),
   L("Вярно: по-малко T-ток → няма пачки 3 Hz (модел: блок 50 % → 0 пристъпа).","Correct: less T current → no 3 Hz bursts (model: 50 % block → 0 seizures)."),
   L("Блокерите на Na⁺ (карбамазепин) не помагат при абсанс и могат да го влошат.","Na⁺ blockers (carbamazepine) do not help absence and can worsen it.")],
  expl:"Coulter 1989."},
 {q:L("След двустранно отстраняване на хипокампите (пациентът H.M.) какво се губи?","After both hippocampi are removed (patient H.M.), what is lost?"),
  opts:[L("Спомените от детството","Childhood memories"),L("Двигателните умения","Motor skills"),L("Речта","Speech"),L("Създаването на нови трайни спомени за факти","Forming new lasting memories of facts")],a:3,lvl:"A",stg:6,
  why:[L("Старите спомени остават, защото вече са в кората.","Old memories remain because they are already stored in the cortex."),
   L("Двигателни умения се учат и без хипокамп (малък мозък, базални ганглии).","Motor skills can be learned without the hippocampus (cerebellum, basal ganglia)."),
   L("Речта зависи от полетата на Брока и Вернике, които са запазени.","Speech depends on Broca's and Wernicke's areas, which are intact."),
   L("Вярно: антероградна амнезия — новите факти не се закрепват в трайна памет.","Correct: anterograde amnesia — new facts are not consolidated into lasting memory.")],
  expl:L("G&H гл. 58; в NREM вретената помагат пренасянето на спомени в кората.","G&H ch. 58; NREM spindles help move memories to the cortex.")},
];
const EXP=[
 {q:L("Будност, очи затворени: отвори очите (внимание 100 %). Какво става?","Awake, eyes closed: open the eyes (attention 100 %). What happens?"),
  opts:[L("α остава","α stays"),"α → β: 20 Hz, ≈12 µV",L("Появяват се δ-вълни","δ waves appear")],a:1,set:{"pre": "alpha", "sl": {"att": 100}},
  expl:L("α-блок: десинхронизация, амплитудата пада ≈4 пъти.","α block: desynchronisation, amplitude falls ≈4-fold.")},
 {q:L("Пусни нощта. Кога има най-много N3?","Run the night. When is N3 most abundant?"),
  opts:[L("В началото на нощта","Early in the night"),L("В средата","In the middle"),L("Към сутринта","Towards morning")],a:0,set:{"pre": "alpha", "sl": {}, "ev": "night"},
  expl:L("N3: 45, 30, 10 min в първите 3 цикъла; REM расте от 10 до 30 min.","N3: 45, 30, 10 min in the first 3 cycles; REM grows from 10 to 30 min.")},
 {q:L("REM сън: кой запис го отличава от будност?","REM sleep: which recording tells it from waking?"),
  opts:[L("ЕЕГ","EEG"),L("ЕМГ на брадичката ≈0","Chin EMG ≈0"),L("Честотата на дишане","Breathing rate")],a:1,set:{"pre": "rem", "sl": {}},
  expl:L("ЕЕГ 16,5 Hz, ≈21 µV като будност; издават го ЕМГ ≈0 и сакадите.","EEG 16.5 Hz, ≈21 µV like waking; EMG ≈0 and saccades give it away.")},
 {q:L("Абсансен пристъп: каква е честотата и колко трае?","Absence seizure: what frequency and how long?"),
  opts:["3 Hz, ≈8 s","10 Hz, ≈1 min",L("1 Hz, часове","1 Hz, hours")],a:0,set:{"pre": "abs", "sl": {}},
  expl:L("3 Hz, ≈250 µV, ≈8 s на всеки ≈21 s; Vtc −68 mV, T-каналите дават пачки.","3 Hz, ≈250 µV, ≈8 s every ≈21 s; Vtc −68 mV, T channels burst.")},
 {q:L("Абсанс + етосуксимид (блок 50 %). Какво става?","Absence + ethosuximide (50 % block). What happens?"),
  opts:[L("Пристъпите зачестяват","Seizures become more frequent"),L("Пристъпите спират, остава α","Seizures stop, α remains"),L("Настъпва сън","Sleep sets in")],a:1,set:{"pre": "abs", "sl": {"eth": 50}},
  expl:L("T-токът пада от 200 на 100 %, под прага ≈140 %; остава α 10 Hz.","T current falls from 200 to 100 %, below the ≈140 % threshold; α 10 Hz remains.")},
];
const gl=[
 {t:L("ЕЕГ","EEG"),re:"ЕЕГ|електроенцефалограм[а-я]*",d:L("Запис от скалпа на сумарните постсинаптични потенциали на кората.","Scalp recording of the summed postsynaptic potentials of the cortex.")},
 {t:L("α-ритъм","α rhythm"),re:"α-ритъм[а-я]*|алфа[ -]ритъм[а-я]*",d:L("8–13 Hz, ≈50 µV, тилно; при спокойна будност със затворени очи.","8–13 Hz, ≈50 µV, occipital; relaxed wakefulness with eyes closed.")},
 {t:L("Десинхронизация","Desynchronisation"),re:"десинхрониз[а-я]*",d:L("Замяна на високите бавни вълни с ниски бързи при активиране на кората.","Replacement of large slow waves by small fast ones when the cortex is activated.")},
 {t:L("T-тип Ca²⁺ канал","T-type Ca²⁺ channel"),re:"T-тип[а-я]* Ca²⁺ канал[а-я]*|T-канал[а-я]*|T-ток[а-я]*",d:L("Нископрагов Ca²⁺ канал (CaV3); готов е само след хиперполяризация и дава Ca²⁺ шип с пачка.","Low-threshold Ca²⁺ channel (CaV3); ready only after hyperpolarisation, gives a Ca²⁺ spike with a burst.")},
 {t:L("Ретикуларно ядро на таламуса","Thalamic reticular nucleus"),re:"ретикуларн[а-я]* ядр[а-я]*",d:L("GABA-ергична обвивка на таламуса; ритмично задържа TC невроните и създава вретената.","GABAergic shell of the thalamus; inhibits TC neurons rhythmically and makes spindles.")},
 {t:L("Ретикуларна активираща система","Reticular activating system"),re:"ретикуларн[а-я]* активиращ[а-я]* систем[а-я]*",d:L("Ядра на моста и средния мозък (ACh, NA и др.), които поддържат будността.","Pontine and midbrain nuclei (ACh, NA and others) that sustain wakefulness.")},
 {t:L("Сънни вретена","Sleep spindles"),re:"сънн[а-я]* вретен[а-я]*|вретен[а-я]*",d:L("Залпове 12–14 Hz за ≈1 s в N2 от таламуса и ретикуларното ядро.","12–14 Hz bursts of ≈1 s in N2 from the thalamus and reticular nucleus.")},
 {t:L("REM сън","REM sleep"),re:"REM[ -]сън[а-я]*|REM",d:L("Сън с бързи движения на очите, атония и ярки сънища; ЕЕГ като будност.","Sleep with rapid eye movements, atonia and vivid dreams; waking-like EEG.")},
 {t:L("Абсанс","Absence seizure"),re:"абсанс[а-я]*",d:L("Генерализиран пристъп с прекъсване на съзнанието за 3–30 s и шип–вълна 3 Hz.","Generalised seizure with a 3–30 s lapse of consciousness and 3 Hz spike-wave.")},
 {t:L("Етосуксимид","Ethosuximide"),re:"етосуксимид[а-я]*",d:L("Антиепилептично средство при абсанс; блокира T-тип Ca²⁺ каналите.","Antiepileptic drug for absence; blocks T-type Ca²⁺ channels.")},
 {t:L("Хипокамп","Hippocampus"),re:"хипокамп[а-я]*",d:L("Структура в слепоочния дял, нужна за превръщането на нови факти в трайна памет.","Temporal-lobe structure needed to turn new facts into lasting memory.")},
];
/*GEN:END*/

  function view(main) {
    S.p = M.params0(); S.s = M.init(S.p); S.t = 0;
    const cfg = {
      key: ID, h2: L("ЕЕГ, сън, висши функции", "EEG, sleep, higher functions"),
      lead: L("Гледай три записа по 6 s: ЕЕГ, движение на очите (ЕОГ) и мускулен тонус (ЕМГ). Смени ACh и NA, за да преминеш от будност през N3 до REM, вдигни T-тока за абсанс или пусни цяла нощ (8 h за 96 s).", "Watch three 6 s recordings: EEG, eye movements (EOG) and muscle tone (EMG). Change ACh and NA to move from waking through N3 to REM, raise the T current for absence, or run a whole night (8 h in 96 s)."),
      ch: 450, cw: 640, speed: 1, dtmax: 0.05, hmax: 600, recdt: 0.5, sl: SL.map(o => Object.assign({}, o, o.unit ? { unit: T_(o.unit) } : {})), pre: PRE, exp: EXP,
      ev: Object.fromEntries(Object.entries(EV).map(([k, v]) => [k, { l: v.l, f: v.f }])),
      init: p => { S.p = full(p); S.s = M.init(S.p); S.t = 0; return S.s; },
      step(s, p, dt) { if (!(dt > 0)) return; const tn = s.tn; S.p = full(p); S.s = Object.assign(s, M.step(s, S.p, dt)); S.t += dt; },
      rec: () => [S.t, S.s.eeg],
      calc: () => null, stats: () => stats(), note: () => note(), draw, plots: [],
      legend: `<span><i style="background:${C.eeg}"></i>${T_(L("ЕЕГ", "EEG"))}</span><span><i style="background:${C.eog}"></i>${T_(L("ЕОГ, очи", "EOG, eyes"))}</span><span><i style="background:${C.emg}"></i>${T_(L("ЕМГ, тонус", "EMG, tone"))}</span><span><i style="background:${C.d}"></i>δ</span><span><i style="background:${C.b}"></i>β, ${T_(L("пристъп", "seizure"))}</span>`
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
  zRegister(ID, { name: L("ЕЕГ, сън, висши функции", "EEG, sleep, higher functions"), view, tests, exp: EXP, gl, en: EN });
})();
