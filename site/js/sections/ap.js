/* ===== ap: Акционен потенциал (Hodgkin–Huxley) — модел, изглед, урок, тест, речник =====
   Спецификация: design/topics/ap/spec.json. Източници: Guyton & Hall, 14 изд., гл. 5; Hodgkin & Huxley 1952; Hille 1977.
   Модел: window.__M.ap (чист JS, тества се с node design/tools/spec-test.mjs ap). Състояние: window.__S.ap = {p, s}.
   3D: js/sections/ap-3d.js (SEC3D.ap.mount(wrap, getState)) — само рендерира състоянието.
   Едно парче мембрана (1 cm²), без провеждане. Време в ms, Vm в mV, ток в µA/cm² (+ = навън; стимулът + деполяризира),
   проводимост в mS/cm², капацитет в µF/cm², концентрации в mmol/L, qNa в pmol/cm².
   Скоростите на вратите, E_K, E_Na, E_L, g̅ и изместването от Ca²⁺ са дословно от стария runHH (index.html). Добавено:
   Cm и температура (φ = 3^((T − 6,3)/10)), лидокаин (блок, зависим от употребата; учебни константи), броячи на АП,
   qNa и probe(): прагов ток (Ithr), прагов Vm (Vthr), абсолютен (ARP) и относителен (RRP) рефрактерен период. */
(function () {
  "use strict";
  const ID = "ap", XK = "ap2";   // XK: ключ за отговорите на експериментите (store "exp_ap2")
  // ====================== МОДЕЛ (без DOM) ======================
  const vtrap = (x, y) => (Math.abs(x / y) < 1e-6 ? y * (1 - x / y / 2) : x / (Math.exp(x / y) - 1));
  const GNA = 120, GK = 36, GL = 0.3, EL = -54.387, T1 = 5; // mS/cm², mV, ms (момент на S1)
  const KO = 0.25, KR = 0.001, KOFF = 0.01; // лидокаин при lido = 1: свързване към отворени (m³h) и в покой; освобождаване τ = 100 ms (илюстративни, виж spec)

  function params0() {
    return { mode: "single", A1: 10, d1: 1, isi: 15, A2: 10, gNa: 1, gK: 1, Ko: 4, Nao: 145, Ca: 2.4, T: 6.3, Cm: 1, lido: 0, tmax: 50 };
  }
  const consts = p => ({
    EK: -77 + 26.7 * Math.log(p.Ko / 4), ENa: 50 + 26.7 * Math.log(p.Nao / 145),
    sh: 6 * (p.Ca - 2.4), phi: Math.pow(3, (p.T - 6.3) / 10)
  });
  function rates(V, c) {
    const u = V - c.sh, f = c.phi;
    return {
      am: f * 0.1 * vtrap(-(u + 40), 10), bm: f * 4 * Math.exp(-(u + 65) / 18),
      ah: f * 0.07 * Math.exp(-(u + 65) / 20), bh: f / (1 + Math.exp(-(u + 35) / 10)),
      an: f * 0.01 * vtrap(-(u + 55), 10), bn: f * 0.125 * Math.exp(-(u + 65) / 80)
    };
  }
  const RL = (x, a, b, dt) => { const s = a + b, xi = a / s; return xi + (x - xi) * Math.exp(-s * dt); };
  function Istim(p, t) {
    if (p.mode === "dc") return t >= T1 && t < p.tmax - 5 ? p.A1 : 0;
    if (t >= T1 && t < T1 + p.d1) return p.A1;
    if (p.mode === "pair" && t >= T1 + p.isi && t < T1 + p.isi + p.d1) return p.A2;
    return 0;
  }
  // едно ядро: интегрира gates + V; I = външен ток
  function core(s, p, c, I, dt) {
    const r = rates(s.V, c);
    s.m = RL(s.m, r.am, r.bm, dt); s.h = RL(s.h, r.ah, r.bh, dt); s.n = RL(s.n, r.an, r.bn, dt);
    if (p.lido > 0) { const on = p.lido * (KO * s.m * s.m * s.m * s.h + KR); s.b = RL(s.b, on, KOFF, dt); } else s.b = 0;
    const gNa = GNA * p.gNa * (1 - s.b) * s.m * s.m * s.m * s.h, gK = GK * p.gK * Math.pow(s.n, 4);
    const Iion = gNa * (s.V - c.ENa) + gK * (s.V - c.EK) + GL * (s.V - EL);
    const dV = (I - Iion) / p.Cm;
    s.V += dt * dV; s.dVdt = dV; s.naDom = gNa > gK;
    // вход на Na⁺ над покойния теч, pmol/cm²: µA·ms/cm² = nC/cm²; 1 nC / F = 0,01036 pmol
    s.qNa = (s.qNa || 0) + Math.max(0, -gNa * (s.V - c.ENa) - (s.INa0 || 0)) * dt * 0.01036;
  }
  function rest(p, c) { // уравновесяване 60 ms без стимул (както в стария runHH)
    const s = { V: -65, m: 0.05, h: 0.6, n: 0.32, b: p.lido > 0 ? p.lido * KR / (p.lido * KR + KOFF) : 0, dVdt: 0 };
    for (let t = 0; t < 60; t += 0.01) core(s, p, c, 0, 0.01);
    return s;
  }
  // кратка симулация на протокол от равновесие → брой АП след момента tFrom (пресичане на 0 mV нагоре)
  function trial(p, c, s0, prot, tEnd, tFrom) {
    const s = Object.assign({}, s0); let prev = s.V, n = 0;
    for (let t = 0; t < tEnd; t += 0.01) {
      core(s, p, c, prot(t), 0.01);
      if (prev < 0 && s.V >= 0 && s.naDom && t >= tFrom) n++; prev = s.V;
    }
    return n;
  }
  function probe(p, c, s0) {
    const d = p.d1;
    const one = A => trial(p, c, s0, t => (t >= T1 && t < T1 + d ? A : 0), T1 + d + 15, 0) > 0;
    let lo = 0, hi = 100, Ithr = NaN, Vthr = NaN, ARP = NaN, RRP = NaN;
    if (!one(hi)) return { Ithr, Vthr, ARP, RRP };
    if (one(0)) return { Ithr: 0, Vthr, ARP, RRP }; // спонтанни разряди
    for (let i = 0; i < 22; i++) { const mid = (lo + hi) / 2; one(mid) ? (hi = mid) : (lo = mid); }
    Ithr = hi;
    // Vthr: Vm в края на прагов импулс (0,999·Ithr), т.е. най-високата подпрагова деполяризация
    { const s = Object.assign({}, s0); for (let t = 0; t < T1 + d; t += 0.01) core(s, p, c, t >= T1 ? 0.999 * Ithr : 0, 0.01); Vthr = s.V; }
    // S2 след ISI: ARP = най-краткият ISI, при който S2 = 10·Ithr дава АП; RRP край = ISI, при който S2 = 1,1·Ithr дава АП
    const pair = (isi, A2) => trial(p, c, s0, t => (t >= T1 && t < T1 + d ? 1.5 * Ithr : t >= T1 + isi && t < T1 + isi + d ? A2 : 0), T1 + isi + d + 15, 0) >= 2;
    const edge = A2 => { let a = 0.5, b = 60; if (!pair(b, A2)) return NaN; for (let i = 0; i < 18; i++) { const m = (a + b) / 2; pair(m, A2) ? (b = m) : (a = m); } return b; };
    ARP = edge(10 * Ithr); RRP = edge(1.1 * Ithr);
    return { Ithr, Vthr, ARP, RRP };
  }

  // lite = true: без probe() (изгледът го смята отложено и го кешира); spec-test вика init(p) → с probe
  function init(p, lite) {
    const c = consts(p), s = rest(p, c);
    s.INa0 = Math.max(0, -GNA * p.gNa * (1 - s.b) * s.m * s.m * s.m * s.h * (s.V - c.ENa)); // покоен Na⁺ теч, µA/cm²
    const pr = lite ? { Ithr: NaN, Vthr: NaN, ARP: NaN, RRP: NaN } : probe(p, c, s);
    Object.assign(s, {
      t: 0, Vrest: s.V, spikes: 0, spk2: 0, peak: s.V, peak2: s.V, tPeak: NaN, Vahp: s.V, dVmax: 0,
      tUp: NaN, tDn: NaN, apd0: NaN, prevV: s.V, qNa: 0
    }, pr);
    return s;
  }
  function step(s, p, dt) {
    const c = consts(p);
    const n = Math.max(1, Math.ceil(dt / 0.01 - 1e-9)), h = dt / n;
    for (let k = 0; k < n; k++) {
      core(s, p, c, Istim(p, s.t), h); s.t += h;
      if (s.prevV < 0 && s.V >= 0 && s.naDom) { s.spikes++; if (p.mode === "pair" && s.spikes >= 2) s.spk2 = s.spikes - 1; if (isNaN(s.tUp)) s.tUp = s.t; }
      if (s.prevV >= 0 && s.V < 0 && !isNaN(s.tUp) && isNaN(s.tDn)) { s.tDn = s.t; s.apd0 = s.tDn - s.tUp; }
      if (s.V > s.peak) { s.peak = s.V; s.tPeak = s.t; }
      if (p.mode === "pair" && !isNaN(s.tDn) && s.t >= T1 + p.isi && s.V > s.peak2) s.peak2 = s.V; // връх след S2 (след края на първия АП)
      if (s.spikes > 0 && s.V < s.Vahp) s.Vahp = s.V;
      if (s.dVdt > s.dVmax) s.dVmax = s.dVdt;
      s.prevV = s.V;
    }
    return s;
  }
  function derived(s, p) {
    const c = consts(p);
    const m3h = s.m * s.m * s.m * s.h, n4 = Math.pow(s.n, 4);
    const gNa = GNA * p.gNa * (1 - (s.b || 0)) * m3h, gK = GK * p.gK * n4;
    const INa = gNa * (s.V - c.ENa), IK = gK * (s.V - c.EK), IL = GL * (s.V - EL);
    return {
      Vm: s.V, EK: c.EK, ENa: c.ENa, EL, phi: c.phi, m3h, n4, gNa, gK, INa, IK, IL, Iion: INa + IK + IL,
      Iext: Istim(p, s.t), dfNa: s.V - c.ENa, dfK: s.V - c.EK, block: s.b || 0, amp: s.peak - s.Vrest,
      AHP: s.Vahp - s.Vrest, hAvail: s.h * (1 - (s.b || 0)), gRatio: gNa / Math.max(1e-9, gK), spont: s.Ithr === 0 ? 1 : 0
    };
  }
  const M = { params0, init, step, derived, probe, Istim, rates, consts };
  (window.__M = window.__M || {})[ID] = M;
  if (typeof document === "undefined" || typeof zRegister !== "function") return;   // Node: само моделът

// ====================== БРАУЗЪР ======================
const T_=x=>(window.T?window.T(x):x),EN=(window.__EN=window.__EN||{}),L=(bg,en)=>{if(en)EN[bg]=en;return bg};
const f=(v,d)=>(Number.isFinite(v)?(typeof fmt==="function"?fmt(v,d):v.toFixed(d)):"—").replace("-","−");
const sg=(v,d)=>(v>0&&+v.toFixed(d)!==0?"+":"")+f(v,d);                 // със знак: +39, −77
const cl=(v,a,b)=>Math.max(a,Math.min(b,v));
const COL={na:"#f76707",k:"#7950f2",h:"#c2566b",stim:"#e03131"};        // както в 3D (spec.colors): Na⁺, K⁺, IFM топка, „+“ заряд
const TW=[[0,5],[5,7],[7,7.5],[7.5,8.4],[8.4,9.7],[9.7,22],[0,30]];     // времеви прозорец на всеки 3D етап, ms (spec.stages[].tw)
const PASS=[{isi:4,A2:60},{isi:10,A2:40},{isi:18,A2:10}];               // етап 7: три прохода на протокола „двойка“

// ---------- СЪСТОЯНИЕ: единственият източник за 3D и 2D ----------
// S.p = параметрите, които се симулират; S.s = състоянието в момента на курсора (една и съща кутия, презаписва се всеки кадър).
const S=(window.__S=window.__S||{})[ID]={p:M.params0(),s:null,pre:"norm"};
S.s=M.init(S.p,true);
const D_=()=>M.derived(S.s,S.p);
// R = целият протокол 0…tmax, сметнат веднъж при смяна на параметър (стъпка на записа DS); курсорът само чете от него.
const FL=["V","m","h","n","b","qNa","dVdt","spikes","spk2","peak","peak2","tPeak","Vahp","dVmax","tUp","tDn","apd0"],NC=7,NF=FL.length,DS=0.02;
const NOPR={Ithr:NaN,Vthr:NaN,ARP:NaN,RRP:NaN},PRC=new Map();
const R={buf:null,n:2,end:S.s,s0:S.s,pr:NOPR,prOK:0,t:0,xmax:25,gmax:30,pass:-1,ver:0,tm:0,scrubT:0,scrubUntil:0,dirty:1};
const PK=p=>[p.d1,p.gNa,p.gK,p.Ko,p.Nao,p.Ca,p.T,p.Cm,p.lido].join("|");   // probe зависи само от мембраната и d1
function doProbe(key,p){
  const pr=M.probe(p,M.consts(p),R.s0);
  if(PRC.size>60)PRC.clear();
  PRC.set(key,pr);R.pr=pr;R.prOK=1;R.dirty=1;R.ver++;
}
// sync = true: прагът и рефрактерните периоди се смятат веднага (пресет, зареждане); иначе 160 ms след последното движение на плъзгача
function build(sync){
  const p=S.p,s=M.init(p,true),n=Math.max(2,Math.round(p.tmax/DS)+1);
  R.s0=Object.assign({},s);
  if(!R.buf||R.buf.length<n*NF)R.buf=new Float32Array(n*NF);
  const B=R.buf;let gm=0;
  for(let i=0;i<n;i++){
    if(i)M.step(s,p,DS);
    const o=i*NF;for(let k=0;k<NF;k++)B[o+k]=s[FL[k]];
    const a=120*p.gNa*(1-(s.b||0))*s.m*s.m*s.m*s.h,b=36*p.gK*Math.pow(s.n,4);if(a>gm)gm=a;if(b>gm)gm=b;
  }
  R.n=n;R.end=Object.assign({},s);R.gmax=gm;
  const train=p.mode==="dc"||s.spikes>(p.mode==="pair"?2:1);
  R.xmax=train?p.tmax:Math.min(p.tmax,p.mode==="pair"?Math.max(30,5+p.isi+p.d1+14):25);
  if(R.t>R.xmax)R.t=0;
  const key=PK(p);clearTimeout(R.tm);
  if(PRC.has(key)){R.pr=PRC.get(key);R.prOK=1}
  else if(sync)doProbe(key,p);
  else{R.prOK=0;R.pr=NOPR;R.tm=setTimeout(()=>{if(PK(S.p)===key&&S.p===p)doProbe(key,p)},160)}
  R.dirty=1;R.ver++;
}
// състоянието в момент t (линейна интерполация на V, вратите и qNa; броячите са от по-ранната точка)
function sample(t){
  const s=S.s,B=R.buf,x=cl(t,0,(R.n-1)*DS)/DS,i=Math.min(R.n-2,Math.floor(x)),fr=x-i,o=i*NF;
  for(let k=0;k<NC;k++)s[FL[k]]=B[o+k]+(B[o+NF+k]-B[o+k])*fr;
  for(let k=NC;k<NF;k++)s[FL[k]]=B[o+k];
  s.t=t;s.Vrest=R.s0.V;s.INa0=R.s0.INa0;s.prevV=s.V;
  s.Ithr=R.pr.Ithr;s.Vthr=R.pr.Vthr;s.ARP=R.pr.ARP;s.RRP=R.pr.RRP;
}

const PRE={
 norm:{n:L("Норма","Normal"),set:{},info:L("Един импулс 10 µA/cm² за 1 ms (прагът е ≈ 6,9). Вратата m отваря Na⁺ канала за части от милисекундата и Vm скача до ≈ +39 mV. После h запушва Na⁺ канала, n отваря K⁺ канала и Vm пада до ≈ −76 mV, близо до E<sub>K</sub>. Числата са на модела (аксон на калмар, 6,3 °C); при човека покоят е −90, а върхът +35 mV.","One 10 µA/cm² pulse for 1 ms (threshold ≈ 6.9). The m gate opens the Na⁺ channel within fractions of a millisecond and Vm jumps to ≈ +39 mV. Then h plugs the Na⁺ channel, n opens the K⁺ channel and Vm falls to ≈ −76 mV, close to E<sub>K</sub>. The numbers are those of the model (squid axon, 6.3 °C); in humans rest is −90 and the peak +35 mV.")},
 hypoCa:{n:L("Хипокалциемия","Hypocalcaemia"),set:{A1:0,Ca:1.2,tmax:100},info:L("Ca²⁺ 1,2 mmol/L, стимулът е изключен. Без Ca²⁺ по повърхността вратите „виждат“ по-деполяризиран потенциал. Прагът стига покоя и мембраната стреля сама ≈ 50 пъти в секунда: тетания.","Ca²⁺ 1.2 mmol/L, the stimulus is off. Without Ca²⁺ on the surface the gates “see” a more depolarised potential. The threshold reaches rest and the membrane fires by itself ≈ 50 times per second: tetany.")},
 hyperK:{n:L("Хиперкалиемия","Hyperkalaemia"),set:{Ko:11},info:L("[K⁺] 11 mmol/L. E<sub>K</sub> се вдига до ≈ −50 mV, а покоят до ≈ −42 mV. Трайната деполяризация затваря h (≈ 0,06): Na⁺ каналите са инактивирани и няма АП дори при силен стимул (деполяризационен блок).","[K⁺] 11 mmol/L. E<sub>K</sub> rises to ≈ −50 mV and rest to ≈ −42 mV. The sustained depolarisation closes h (≈ 0.06): the Na⁺ channels are inactivated and there is no AP even with a strong stimulus (depolarisation block).")},
 ttx:{n:L("Тетродотоксин","Tetrodotoxin"),set:{gNa:0},info:L("Тетродотоксинът запушва Na⁺ канала отвън (Na⁺ канали 0 %). Вратата m се отваря, но Na⁺ не минава. Vm се вдига пасивно до ≈ −59 mV, докато тече стимулът, и пада обратно.","Tetrodotoxin plugs the Na⁺ channel from outside (Na⁺ channels 0 %). The m gate opens but Na⁺ does not pass. Vm rises passively to ≈ −59 mV while the stimulus flows and falls back.")},
 lido:{n:L("Лидокаин","Lidocaine"),set:{mode:"dc",A1:15,lido:1,tmax:150},info:L("Лидокаин и постоянен ток 15 µA/cm². Лекарството влиза в отворените канали отвътре и излиза бавно. Първият АП е почти нормален, блокът расте от ≈ 9 до ≈ 17 % и серията спира след ≈ 6 АП (без лидокаин: 11).","Lidocaine and a constant current of 15 µA/cm². The drug enters the open channels from inside and leaves slowly. The first AP is almost normal, the block grows from ≈ 9 to ≈ 17 % and the train stops after ≈ 6 APs (without lidocaine: 11).")}
};
const INFO={
 ok:L("Над прага: един АП „всичко или нищо“. По-силният стимул не прави върха по-висок.","Above threshold: one “all-or-none” AP. A stronger stimulus does not make the peak higher."),
 sub:L("Под прага: Vm се вдига малко и се връща (локален отговор). Няма положителна обратна връзка, затова няма АП.","Below threshold: Vm rises a little and returns (local response). There is no positive feedback, so there is no AP."),
 off:L("Стимулът е изключен и мембраната е в покой.","The stimulus is off and the membrane is at rest."),
 spont:L("Мембраната стреля сама, без стимул: прагът е стигнал покоя.","The membrane fires by itself, without a stimulus: the threshold has reached rest."),
 inex:L("Мембраната е невъзбудима: дори 100 µA/cm² не дава АП. Na⁺ каналите са блокирани или инактивирани.","The membrane is inexcitable: even 100 µA/cm² gives no AP. The Na⁺ channels are blocked or inactivated."),
 arp:L("S2 попада в абсолютния рефрактерен период: h още е затворена и никакъв стимул не дава втори АП.","S2 falls in the absolute refractory period: h is still closed and no stimulus gives a second AP."),
 rrpNo:L("S2 е в относителния рефрактерен период и е твърде слаб: прагът още е по-висок от нормалния.","S2 is in the relative refractory period and is too weak: the threshold is still higher than normal."),
 rrpYes:L("S2 е в относителния рефрактерен период: вторият АП е по-нисък, защото част от h още са затворени, а n са отворени.","S2 is in the relative refractory period: the second AP is lower because some h gates are still closed and the n gates are open."),
 pairOk:L("S2 идва след рефрактерния период и дава втори АП като първия.","S2 comes after the refractory period and gives a second AP like the first."),
 pairSub:L("S2 е под прага и не дава АП.","S2 is below threshold and gives no AP."),
 dc:L("Постоянен ток: силата на стимула се кодира с честотата на АП, не с амплитудата им.","Constant current: stimulus strength is coded by the frequency of the APs, not by their amplitude."),
 dc1:L("При този постоянен ток мембраната дава най-много един АП и после остава деполяризирана.","With this constant current the membrane gives at most one AP and then stays depolarised."),
 lido:L("Лидокаин: блокът расте с всеки АП (зависим от употребата) и серията се скъсява.","Lidocaine: the block grows with every AP (use-dependent) and the train shortens."),
 gK:L("По-малко K⁺ канали: реполяризацията е по-бавна, АП е по-широк и мембраната може да стреля повторно.","Fewer K⁺ channels: repolarisation is slower, the AP is wider and the membrane may fire repetitively."),
 gNa:L("Част от Na⁺ каналите са блокирани: прагът е по-висок, а върхът по-нисък.","Some Na⁺ channels are blocked: the threshold is higher and the peak lower."),
 hiK:L("Високо [K⁺]: покоят е деполяризиран и част от h са затворени.","High [K⁺]: rest is depolarised and some h gates are closed."),
 loK:L("Ниско [K⁺]: мембраната е хиперполяризирана и прагът е по-висок.","Low [K⁺]: the membrane is hyperpolarised and the threshold is higher."),
 loCa:L("Ниско Ca²⁺: прагът е по-близо до покоя и възбудимостта е повишена.","Low Ca²⁺: the threshold is closer to rest and excitability is raised."),
 hiCa:L("Високо Ca²⁺: прагът се отдалечава от покоя и възбудимостта намалява.","High Ca²⁺: the threshold moves away from rest and excitability falls."),
 warm:L("По-висока температура: вратите са по-бързи (Q10 = 3), АП е по-кратък и по-нисък.","Higher temperature: the gates are faster (Q10 = 3) and the AP is shorter and lower.")
};
const TX={
 thr:L("праг","threshold"),arp:L("АРП","ARP"),rrp:L("ОРП","RRP"),cur:L("ток","current"),
 m:L("m · отваря Na⁺ · бърза","m · opens Na⁺ · fast"),h:L("h · запушва Na⁺ · бавна","h · plugs Na⁺ · slow"),n:L("n · отваря K⁺ · бавна","n · opens K⁺ · slow"),
 spontS:L("спонтанно","spontaneous"),none:L("няма","none")
};

// ---------- 2D: голяма крива Vm(t) с g_Na и g_K; под нея таймлайн на вратите m, h, n ----------
const LANE=[["m",1,COL.na],["h",2,COL.h],["n",3,COL.k]];
function lay(W){
  const nar=W<520,ml=40,mr=nar?36:46,yT=nar?48:32,hV=nar?200:240,yB=yT+hV,yS=yB+7,hl=nar?26:32,yL=yS+38,ph=15+hl+9;
  return {nar,ml,mr,x0:ml,w:W-ml-mr,yT,hV,yB,yS,hl,yL,ph,yX:yL+3*ph-3,H:yL+3*ph+19};
}
// неподвижната част (криви, оси, ленти): рисува се само при нов протокол, смяна на ширината или темата
function drawStatic(g,W,G){
  const p=S.p,B=R.buf,ink=css("--ink"),mu=css("--muted"),ln=css("--line"),chip=css("--chip");
  const xm=R.xmax,X=t=>G.x0+t/xm*G.w,c=M.consts(p),lo=Math.min(-90,Math.floor((c.EK-6)/10)*10),hi=60;
  const Y=v=>G.yT+(hi-cl(v,lo,hi))/(hi-lo)*G.hV,xr=G.x0+G.w;
  const iMax=Math.min(R.n-1,Math.round(xm/DS)),sd=Math.max(1,Math.floor(iMax/(G.w*1.5)));
  // път по записа; mm = пази минимума и максимума във всяка колона (за да не се губят върховете при серии)
  const path=(fn,Yf,mm)=>{g.beginPath();let first=1;const pt=(x,v)=>{const y=Yf(v);if(first){g.moveTo(x,y);first=0}else g.lineTo(x,y)};
    for(let i=0;i<=iMax;i+=sd){const x=X(i*DS);let a=fn(i);
      if(sd>1){let b=a,ia=i,ib=i;for(let j=i+1,e=Math.min(iMax+1,i+sd);j<e;j++){const u=fn(j);if(u<a){a=u;ia=j}if(u>b){b=u;ib=j}}
        if(mm){if(ia<ib){pt(x,a);pt(x,b)}else{pt(x,b);pt(x,a)}}else pt(x,b)}
      else pt(x,a)}};
  const area=(fn,Yf,y0,col,al)=>{path(fn,Yf,false);g.strokeStyle=col;g.lineWidth=1.8;g.lineJoin="round";g.stroke();g.lineTo(X(iMax*DS),y0);g.lineTo(G.x0,y0);g.closePath();g.globalAlpha=al;g.fillStyle=col;g.fill();g.globalAlpha=1};
  // рамка и мрежа на Vm
  Z.T(g,G.ml-6,G.yT-6,"mV",{a:"right",fs:11,c:mu});Z.T(g,W-2,G.yT-6,"mS/cm²",{a:"right",fs:11,c:mu});
  for(let v=Math.ceil(lo/40)*40;v<=40;v+=40){g.strokeStyle=ln;g.lineWidth=v===0?1.6:1;g.beginPath();g.moveTo(G.x0,Y(v));g.lineTo(xr,Y(v));g.stroke();
    Z.T(g,G.ml-6,Y(v)+4,(v>0?"+":"")+String(v).replace("-","−"),{a:"right",fs:11,c:mu})}
  // рефрактерни периоди от началото на S1 (t = 5 ms): графит = абсолютен, сиво = относителен
  const pr=R.pr;
  if(R.prOK&&p.mode!=="dc"&&pr.Ithr>0&&Number.isFinite(pr.ARP)){
    const a=X(5),b=Math.min(xr,X(5+pr.ARP)),e=Math.min(xr,X(5+(Number.isFinite(pr.RRP)?pr.RRP:pr.ARP)));
    g.fillStyle=ink;g.globalAlpha=0.16;g.fillRect(a,G.yT,b-a,G.hV);g.globalAlpha=0.07;if(e>b)g.fillRect(b,G.yT,e-b,G.hV);g.globalAlpha=1;
    if(b-a>30)Z.T(g,(a+b)/2,G.yB-6,T_(TX.arp),{fs:11,w:700,c:mu});if(e-b>30)Z.T(g,(b+e)/2,G.yB-6,T_(TX.rrp),{fs:11,w:700,c:mu});
  }
  // равновесните потенциали и прагът
  const hl=(v,col,dash,lab,right,dy)=>{g.strokeStyle=col;g.lineWidth=1.3;g.setLineDash(dash);g.beginPath();g.moveTo(G.x0,Y(v));g.lineTo(xr,Y(v));g.stroke();g.setLineDash([]);
    Z.T(g,right?xr-4:G.x0+4,Y(v)+(dy||-4),lab,{a:right?"right":"left",fs:11,w:700,c:col})};
  hl(c.ENa,COL.na,[6,4],"ENa "+sg(c.ENa,0),false);hl(c.EK,COL.k,[6,4],"EK "+sg(c.EK,0),false);
  if(R.prOK&&pr.Ithr>0&&Number.isFinite(pr.Vthr))hl(pr.Vthr,ink,[2,3],T_(TX.thr)+" "+sg(pr.Vthr,0),true);
  // проводимости (дясна ос)
  const gAx=Math.max(10,Math.ceil(R.gmax/10)*10),Yg=v=>G.yB-v/gAx*G.hV*0.92,kNa=120*p.gNa,kK=36*p.gK;
  [0,gAx/2,gAx].forEach(v=>Z.T(g,xr+5,Yg(v)+4,f(v,0),{a:"left",fs:11,c:mu}));
  area(i=>{const o=i*NF,m=B[o+1];return kNa*(1-B[o+4])*m*m*m*B[o+2]},Yg,G.yB,COL.na,0.13);
  area(i=>{const n=B[i*NF+3];return kK*n*n*n*n},Yg,G.yB,COL.k,0.13);
  // Vm
  path(i=>B[i*NF],Y,true);g.strokeStyle=ink;g.lineWidth=2.6;g.lineJoin="round";g.lineCap="round";g.stroke();
  // стимул
  const yb=G.yS+20,bar=(t0,t1,A,dc)=>{if(!(A>0))return 0;const h=3+cl(A/60,0,1)*(dc?6:15),a=X(t0),b=Math.min(xr,X(t1));g.fillStyle=COL.stim;g.fillRect(a,yb-h,Math.max(2.5,b-a),h);return Math.max(a+2.5,b)};
  g.strokeStyle=ln;g.lineWidth=1;g.beginPath();g.moveTo(G.x0,yb);g.lineTo(xr,yb);g.stroke();
  Z.T(g,G.ml-6,yb-3,"I",{a:"right",fs:11,w:700,c:mu});
  let xe=0,lab="";
  if(p.mode==="dc"){xe=bar(5,p.tmax-5,p.A1,1);lab=p.A1>0?T_(TX.cur)+" "+f(p.A1,1)+" µA/cm²":""}
  else{xe=bar(5,5+p.d1,p.A1);lab=p.A1>0?"S1 "+f(p.A1,1):"";
    if(p.mode==="pair"){const x2=bar(5+p.isi,5+p.isi+p.d1,p.A2);if(x2)xe=x2;lab+=(lab?" · ":"")+"S2 "+f(p.A2,1)}
    if(lab)lab+=" µA/cm²"}
  if(lab){if(p.mode==="dc")Z.T(g,X(5)+2,yb-13,lab,{a:"left",fs:11,c:mu});else if(xe+8+g.measureText(lab).width<xr)Z.T(g,xe+8,yb-4,lab,{a:"left",fs:11,c:mu});else Z.T(g,xr,yb+13,lab,{a:"right",fs:11,c:mu})}
  // врати
  LANE.forEach((q,k)=>{const y=G.yL+k*G.ph,y1=y+15,y0=y1+G.hl,Yl=v=>y0-cl(v,0,1)*G.hl;
    Z.T(g,G.x0,y+11,T_(TX[q[0]]),{a:"left",fs:12,w:700,c:q[2]});
    g.fillStyle=chip;g.fillRect(G.x0,y1,G.w,G.hl);
    Z.T(g,G.ml-6,y1+9,"1",{a:"right",fs:11,c:mu});Z.T(g,G.ml-6,y0,"0",{a:"right",fs:11,c:mu});
    area(i=>B[i*NF+q[1]],Yl,y0,q[2],0.3)});
  // ос на времето
  const dtk=xm<=30?5:xm<=60?10:25;
  for(let t=0;t<=xm+1e-6;t+=dtk){g.strokeStyle=ln;g.lineWidth=1;g.beginPath();g.moveTo(X(t),G.yX);g.lineTo(X(t),G.yX+4);g.stroke();Z.T(g,X(t),G.yX+16,String(t),{fs:11,c:mu})}
  Z.T(g,W-2,G.yX+16,"ms",{a:"right",fs:11,c:mu});
  return {X,Y,Yg};
}
// подвижната част: курсор, стойности в момента и трите „врати“
function drawLive(g,W,G,A){
  const s=S.s,p=S.p,ink=css("--ink"),mu=css("--muted"),pan=css("--panel"),x=A.X(Math.min(s.t,R.xmax)),xr=G.x0+G.w;
  const gNa=120*p.gNa*(1-(s.b||0))*s.m*s.m*s.m*s.h,gK=36*p.gK*Math.pow(s.n,4);
  // ред със стойности (на телефон на два реда)
  const seg=[["t "+f(s.t,2)+" ms",mu],["Vm "+sg(s.V,0)+" mV",ink],["gNa "+f(gNa,gNa<10?2:1),COL.na],["gK "+f(gK,gK<10?2:1),COL.k]];
  let cx=G.x0,cy=14;
  seg.forEach((q,i)=>{g.font=RFONT(13,700);const wd=g.measureText(q[0]).width;if(G.nar&&i===2){cx=G.x0;cy=31}Z.T(g,cx,cy,q[0],{a:"left",fs:13,w:700,c:q[1]});cx+=wd+14});
  g.strokeStyle=ink;g.globalAlpha=0.5;g.lineWidth=1;g.beginPath();g.moveTo(x,G.yT);g.lineTo(x,G.yX);g.stroke();g.globalAlpha=1;
  const dot=(y,c)=>{g.beginPath();g.arc(x,y,4.5,0,7);g.fillStyle=c;g.fill();g.strokeStyle=pan;g.lineWidth=1.5;g.stroke()};
  dot(A.Yg(gNa),COL.na);dot(A.Yg(gK),COL.k);dot(A.Y(s.V),ink);
  LANE.forEach((q,k)=>{const y=G.yL+k*G.ph,y1=y+15,y0=y1+G.hl,v=cl(s[q[0]],0,1);
    dot(y0-v*G.hl,q[2]);
    Z.T(g,xr,y+11,f(v,2),{a:"right",fs:12,w:700,c:q[2]});
    // врата: хоризонтална = затворена (запушва пролуката), изправена = отворена
    const gx=xr+8,gy=y1+G.hl*0.62,gw=G.mr-18,a=v*1.45;
    g.strokeStyle=mu;g.lineWidth=2;g.lineCap="round";g.beginPath();g.moveTo(gx,gy-9);g.lineTo(gx,gy+9);g.moveTo(gx+gw,gy-9);g.lineTo(gx+gw,gy+9);g.stroke();
    g.strokeStyle=q[2];g.lineWidth=3.2;g.beginPath();g.moveTo(gx,gy);g.lineTo(gx+gw*Math.cos(a),gy-gw*Math.sin(a));g.stroke()});
}

function statsHT(){
  const e=R.end,pr=R.pr,p=S.p,ok=R.prOK,w=v=>ok?v:"…",any=e.spikes>0,sp=ok&&pr.Ithr===0;   // при спонтанни разряди няма покой и покоен Na⁺ теч
  const a=[[T_(L("Покой, mV","Rest, mV")),sp?"—":f(e.Vrest,1)],
    [T_(L("Праг, µA/cm²","Threshold, µA/cm²")),w(pr.Ithr===0?T_(TX.spontS):Number.isFinite(pr.Ithr)?f(pr.Ithr,1):T_(TX.none))],
    [T_(L("Праг, mV","Threshold, mV")),w(pr.Ithr>0?f(pr.Vthr,1):"—")],
    [T_(L("Връх, mV","Peak, mV")),sg(e.peak,1)]];
  if(p.mode==="pair")a.push([T_(L("Връх след S2, mV","Peak after S2, mV")),e.spk2>0?sg(e.peak2,1):"—"]);
  a.push([T_(L("Под покоя, mV","Undershoot, mV")),any?f(e.Vahp,1):"—"],
    [T_(L("Абс. рефрактерен, ms","Absolute refractory, ms")),w(pr.Ithr>0?f(pr.ARP,1):"—")],
    [T_(L("Отн. рефрактерен до, ms","Relative refractory until, ms")),w(pr.Ithr>0?f(pr.RRP,1):"—")],
    [T_(L("Брой АП","Number of APs")),f(e.spikes,0)],
    [T_(L("Вход на Na⁺, pmol/cm²","Na⁺ entry, pmol/cm²")),sp?"—":f(e.qNa,1)]);
  if(p.lido>0)a.push([T_(L("Блок от лидокаин, %","Lidocaine block, %")),f((e.b||0)*100,0)]);
  return statsHTML(a);
}
function noteHT(){
  const p=S.p,e=R.end,pr=R.pr;
  if(S.pre==="norm"&&R.pass>=0)return T_([INFO.arp,INFO.rrpYes,INFO.pairOk][R.pass]);
  if(S.pre&&PRE[S.pre])return T_(PRE[S.pre].info);
  const a=[];
  if(R.prOK&&pr.Ithr===0)a.push(INFO.spont);
  else if(R.prOK&&!Number.isFinite(pr.Ithr))a.push(INFO.inex);
  else if(p.mode==="dc")a.push(e.spikes>1?INFO.dc:p.A1>0?INFO.dc1:INFO.off);
  else if(p.mode==="pair"&&e.spikes>0){const rf=R.prOK&&Number.isFinite(pr.RRP);
    a.push(e.spk2>0?(rf&&p.isi<pr.RRP?INFO.rrpYes:INFO.pairOk):(rf&&p.isi<pr.ARP?INFO.arp:rf&&p.isi<pr.RRP?INFO.rrpNo:INFO.pairSub))}
  else a.push(e.spikes>0?INFO.ok:p.A1>0?INFO.sub:INFO.off);
  if(p.lido>0)a.push(INFO.lido);else if(p.gNa<0.9)a.push(INFO.gNa);else if(p.gK<0.7)a.push(INFO.gK);
  else if(p.Ca<2.1)a.push(INFO.loCa);else if(p.Ca>2.7)a.push(INFO.hiCa);
  else if(p.Ko>5.5)a.push(INFO.hiK);else if(p.Ko<3.5)a.push(INFO.loK);else if(p.T>10)a.push(INFO.warm);
  return a.slice(0,2).map(x=>T_(x)).join(" ");
}

/*GEN:BEGIN*/
const tests=[
 {q:L("С колко се увеличава пропускливостта за Na⁺ при отварянето на волтаж-зависимите канали (по Guyton)?","By how much does the Na⁺ permeability increase when the voltage-gated channels open (Guyton)?"),
  opts:[L("≈ 2–3 пъти","≈ 2–3-fold"),L("≈ 30 пъти","≈ 30-fold"),L("≈ 500–5000 пъти","≈ 500–5000-fold"),L("≈ 1 000 000 пъти","≈ 1 000 000-fold")],a:2,lvl:"R",stg:3,
  why:[L("Толкова малко увеличение не би дало положителна обратна връзка и АП.","So small an increase would not give positive feedback and an AP."),
   L("Толкова расте проводимостта за K⁺ (в модела ≈ 34 пъти), не за Na⁺.","That is how much the K⁺ conductance rises (≈ 34-fold in the model), not the Na⁺ conductance."),
   L("Активираните Na⁺ канали увеличават пропускливостта 500–5000 пъти. В модела g<sub>Na</sub> расте от 0,01 до ≈ 29 mS/cm².","The activated Na⁺ channels raise the permeability 500–5000-fold. In the model g<sub>Na</sub> rises from 0.01 to ≈ 29 mS/cm²."),
   L("Толкова голямо увеличение не се измерва; g<sub>Na</sub> има горна граница (всички канали отворени).","No such increase is measured; g<sub>Na</sub> has an upper limit (all channels open).")],
  expl:L("Guyton гл. 5: активацията на Na⁺ каналите увеличава пропускливостта 500–5000 пъти, а на K⁺ каналите около 30 пъти и по-бавно.","Guyton ch. 5: activation of the Na⁺ channels raises the permeability 500–5000-fold; activation of the K⁺ channels raises it about 30-fold and more slowly.")},
 {q:L("Коя част на Na⁺ канала запушва пората при бързата инактивация (вратата h)?","Which part of the Na⁺ channel plugs the pore during fast inactivation (the h gate)?"),
  opts:[L("Мотивът IFM на линкера III–IV","The IFM motif of the III–IV linker"),L("S4 сегментът на домен I (волтажният сензор)","The S4 segment of domain I (the voltage sensor)"),L("Селективният филтър във външната част на пората","The selectivity filter in the outer part of the pore"),L("β1 субединицата от външната страна","The β1 subunit on the outer side")],a:0,lvl:"R",stg:4,
  why:[L("Трите хидрофобни остатъка Ile-Phe-Met на вътреклетъчния линкер III–IV влизат в отвора отвътре като „топка на верига“.","The three hydrophobic residues Ile-Phe-Met of the intracellular III–IV linker enter the opening from inside like a “ball on a chain”."),
   L("S4 сегментите са волтажните сензори (вратата m). Те отварят канала, не го запушват.","The S4 segments are the voltage sensors (the m gate). They open the channel; they do not plug it."),
   L("Филтърът определя кой йон минава. Той не се затваря при инактивацията.","The filter decides which ion passes. It does not close during inactivation."),
   L("β субединиците модулират канала, но не запушват пората.","The β subunits modulate the channel but do not plug the pore.")],
  expl:L("West et al. 1992 (PNAS): мутацията на IFM премахва бързата инактивация. В 3D топката влиза в отвора отвътре в етап 4.","West et al. 1992 (PNAS): mutating IFM abolishes fast inactivation. In 3D the ball enters the opening from inside in stage 4.")},
 {q:L("Колко е абсолютният рефрактерен период на голямо миелинизирано влакно при човека (Guyton)?","How long is the absolute refractory period of a large myelinated fibre in humans (Guyton)?"),
  opts:["≈ 0,04 ms","≈ 0,4 ms","≈ 4 ms","≈ 40 ms"],a:1,lvl:"R",stg:7,
  why:[L("Това е по-кратко от самия АП.","That is shorter than the AP itself."),
   L("1/2500 s ≈ 0,4 ms. Затова такова влакно може да провежда до ≈ 2500 импулса в секунда.","1/2500 s ≈ 0.4 ms. That is why such a fibre can conduct up to ≈ 2500 impulses per second."),
   L("Това е порядъкът в модела на калмара при 6,3 °C (≈ 7,6 ms), не при човек при 37 °C.","That is the order of magnitude in the squid model at 6.3 °C (≈ 7.6 ms), not in humans at 37 °C."),
   L("Толкова дълга рефрактерност няма в нервите. Дълга (≈ 250 ms) е при камерния миокард заради платото.","Nerves have no such long refractoriness. A long one (≈ 250 ms) is found in ventricular myocardium because of the plateau.")],
  expl:L("Guyton гл. 5: абсолютният рефрактерен период при големите миелинизирани влакна е ≈ 1/2500 s. Моделът е при 6,3 °C: кинетиката е ≈ 30 пъти по-бавна от тази при 37 °C (Q10 = 3).","Guyton ch. 5: the absolute refractory period of large myelinated fibres is ≈ 1/2500 s. The model runs at 6.3 °C: its kinetics are ≈ 30 times slower than at 37 °C (Q10 = 3).")},
 {q:L("Защо втори стимул веднага след АП (в модела 4 ms след първия, 9 пъти над прага) не предизвиква нов АП?","Why does a second stimulus right after an AP (in the model 4 ms after the first, 9 times threshold) fail to trigger a new AP?"),
  opts:[L("Na⁺ градиентът е изчерпан от първия АП","The Na⁺ gradient has been used up by the first AP"),L("K⁺ каналите още са затворени","The K⁺ channels are still closed"),L("Помпата още не е върнала йоните","The pump has not yet returned the ions"),L("Вратите h още са затворени","The h gates are still closed")],a:3,lvl:"U",stg:7,
  why:[L("Един АП мести нищожна част от йоните. Голямо влакно провежда 100 000 до 50 млн импулса дори без помпата.","One AP moves a negligible fraction of the ions. A large fibre conducts 100 000 to 50 million impulses even without the pump."),
   L("Напротив: в този момент n ≈ 0,77 и K⁺ каналите са отворени.","On the contrary: at this moment n ≈ 0.77 and the K⁺ channels are open."),
   L("Помпата не е нужна за следващия АП. Градиентите практически не се променят от един АП.","The pump is not needed for the next AP. One AP practically does not change the gradients."),
   L("Инактивираните канали не могат да се отворят, докато h не се върне при отрицателен потенциал. В модела h е ≈ 0,09 в този момент.","Inactivated channels cannot open until h recovers at a negative potential. In the model h is ≈ 0.09 at this moment.")],
  expl:L("Абсолютният рефрактерен период се дължи на инактивацията на Na⁺ каналите (h). В етап 7 S4 греблата се вдигат, но топката запушва пората и Na⁺ не минава.","The absolute refractory period is due to inactivation of the Na⁺ channels (h). In stage 7 the S4 paddles rise, but the ball plugs the pore and Na⁺ does not pass.")},
 {q:L("Защо върхът на АП (≈ +39 mV в модела) не достига E<sub>Na</sub> (+50 mV)?","Why does the AP peak (≈ +39 mV in the model) not reach E<sub>Na</sub> (+50 mV)?"),
  opts:[L("Na⁺ градиентът се изравнява по време на възходящата фаза","The Na⁺ gradient runs down during the upstroke"),L("h инактивира Na⁺, а n отваря K⁺, преди Vm да стигне E<sub>Na</sub>","h inactivates Na⁺ and n opens K⁺ before Vm reaches E<sub>Na</sub>"),L("Помпата изнася Na⁺ по време на възходящата фаза","The pump exports Na⁺ during the upstroke"),L("Капацитетът на мембраната спира деполяризацията при 0 mV","The membrane capacitance stops the depolarisation at 0 mV")],a:1,lvl:"U",stg:4,
  why:[L("Концентрациите почти не се променят. Влизат ≈ 14 pmol/cm², нищожно спрямо запаса.","The concentrations hardly change. About 14 pmol/cm² enter, negligible compared with the store."),
   L("Инактивацията намалява g<sub>Na</sub>, а растящата g<sub>K</sub> дърпа към E<sub>K</sub>. Vm е претеглено средно и остава под E<sub>Na</sub>.","Inactivation lowers g<sub>Na</sub> and the rising g<sub>K</sub> pulls towards E<sub>K</sub>. Vm is a weighted mean and stays below E<sub>Na</sub>."),
   L("Помпата е твърде бавна, за да влияе на 0,5 ms фаза.","The pump is far too slow to affect a 0.5 ms phase."),
   L("Капацитетът забавя промяната на Vm, но не я спира. Vm минава над 0 mV (овършут).","Capacitance slows the change in Vm but does not stop it. Vm goes above 0 mV (overshoot).")],
  expl:L("Guyton гл. 5 и HH 1952: Vm е претеглено средно на E<sub>Na</sub>, E<sub>K</sub> и E<sub>L</sub> според проводимостите. Котвата „батерии в паралел“ в етап 4.","Guyton ch. 5 and HH 1952: Vm is the mean of E<sub>Na</sub>, E<sub>K</sub> and E<sub>L</sub> weighted by the conductances. See the “batteries in parallel” anchor in stage 4.")},
 {q:L("0,5 ms след върха (Vm ≈ +21 mV) моделът дава I<sub>Na</sub> ≈ −707 и I<sub>K</sub> ≈ +719 µA/cm². Какво следва от това?","0.5 ms after the peak (Vm ≈ +21 mV) the model gives I<sub>Na</sub> ≈ −707 and I<sub>K</sub> ≈ +719 µA/cm². What follows from this?"),
  opts:[L("Na⁺ вече не влиза, защото Vm е над 0 mV","Na⁺ no longer enters because Vm is above 0 mV"),L("Нетният ток е голям и навътре, затова Vm продължава да расте","The net current is large and inward, so Vm keeps rising"),L("Нетният ток е малък и навън, затова Vm започва да пада","The net current is small and outward, so Vm starts to fall"),L("Двата тока се неутрализират и Vm остава на върха","The two currents cancel and Vm stays at the peak")],a:2,lvl:"U",stg:5,
  why:[L("Na⁺ влиза, докато Vm < E<sub>Na</sub> (+50 mV) и каналите са отворени. Тук движещата сила е ≈ −29 mV.","Na⁺ enters as long as Vm < E<sub>Na</sub> (+50 mV) and the channels are open. Here the driving force is ≈ −29 mV."),
   L("Знакът е обратен: изходящият K⁺ ток е по-голям.","The sign is reversed: the outward K⁺ current is the larger one."),
   L("Изходящият ток (I<sub>K</sub> + I<sub>L</sub>) превишава входящия с ≈ 35 µA/cm², затова Vm пада, макар Na⁺ още да влиза.","The outward current (I<sub>K</sub> + I<sub>L</sub>) exceeds the inward current by ≈ 35 µA/cm², so Vm falls although Na⁺ is still entering."),
   L("Двата тока почти се изравняват, но не съвсем. Нетният изходящ ток прави dV/dt отрицателна.","The two currents are almost equal, but not quite. The net outward current makes dV/dt negative.")],
  expl:L("dV/dt = −(I<sub>Na</sub> + I<sub>K</sub> + I<sub>L</sub>)/C<sub>m</sub>. При калмара Na⁺ и K⁺ токът силно се застъпват. Затова за един АП влизат ≈ 14 pmol/cm² Na⁺, много повече от минимума C·ΔV/F ≈ 1 pmol/cm².","dV/dt = −(I<sub>Na</sub> + I<sub>K</sub> + I<sub>L</sub>)/C<sub>m</sub>. In the squid axon the Na⁺ and K⁺ currents overlap strongly. That is why ≈ 14 pmol/cm² of Na⁺ enter per AP, far more than the minimum C·ΔV/F ≈ 1 pmol/cm².")},
 {q:L("Стимул 6 µA/cm² вдига Vm само до ≈ −60 mV, а 7,5 µA/cm² дава АП с връх ≈ +37 mV. Какво ще даде стимул 60 µA/cm²?","A 6 µA/cm² stimulus raises Vm only to ≈ −60 mV, while 7.5 µA/cm² gives an AP with a peak of ≈ +37 mV. What will a 60 µA/cm² stimulus give?"),
  opts:[L("Един АП с връх ≈ +44 mV, почти същият","One AP with a peak of ≈ +44 mV, almost the same"),L("Един АП с връх ≈ +100 mV, по-голям според стимула","One AP with a peak of ≈ +100 mV, larger in line with the stimulus"),L("Два АП един след друг","Two APs one after the other"),L("Няма АП, защото силният стимул инактивира каналите","No AP, because the strong stimulus inactivates the channels")],a:0,lvl:"U",stg:2,
  why:[L("„Всичко или нищо“: над прага амплитудата се определя от E<sub>Na</sub> и вратите, не от стимула.","“All or none”: above threshold the amplitude is set by E<sub>Na</sub> and the gates, not by the stimulus."),
   L("Амплитудата не е пропорционална на стимула. Тя не може да надмине E<sub>Na</sub>.","The amplitude is not proportional to the stimulus. It cannot exceed E<sub>Na</sub>."),
   L("Импулсът е 1 ms. Вторият АП не може да започне, докато h са затворени.","The pulse lasts 1 ms. A second AP cannot start while the h gates are closed."),
   L("Кратък силен стимул отваря m много преди h да затвори. Блок има само при трайна деполяризация.","A brief strong stimulus opens m long before h closes. Block occurs only with sustained depolarisation.")],
  expl:L("В модела връхът е +37,4 при 7,5 µA/cm² и +43,6 при 60 µA/cm²: осем пъти по-силен стимул дава 6 mV разлика. Силата на стимула се кодира с честотата на АП (режим „постоянен ток“).","In the model the peak is +37.4 at 7.5 µA/cm² and +43.6 at 60 µA/cm²: an eight times stronger stimulus gives a 6 mV difference. Stimulus strength is coded by AP frequency (“constant current” mode).")},
 {q:L("Защо след АП Vm за кратко пада под покоя (≈ −76 mV при покой −65 mV)?","Why does Vm briefly fall below rest after an AP (≈ −76 mV with rest at −65 mV)?"),
  opts:[L("Na⁺/K⁺ помпата изнася повече положителен заряд след АП","The Na⁺/K⁺ pump exports more positive charge after the AP"),L("Cl⁻ влиза в клетката след АП","Cl⁻ enters the cell after the AP"),L("n се затваря бавно и Vm се доближава до E<sub>K</sub>","n closes slowly and Vm approaches E<sub>K</sub>"),L("Вратите h се отварят повече от нормалното","The h gates open more than normal")],a:2,lvl:"U",stg:6,
  why:[L("В модела няма помпа, а следхиперполяризацията пак е −76 mV. Приносът на помпата е бавен и малък.","The model has no pump, yet the afterhyperpolarisation is still −76 mV. The pump's contribution is slow and small."),
   L("E<sub>L</sub> (≈ −54 mV) е над покоя. Токът на теча дърпа Vm нагоре, не надолу.","E<sub>L</sub> (≈ −54 mV) is above rest. The leak current pulls Vm up, not down."),
   L("n⁴ остава ≈ 0,2 при −76 mV, т.е. 20 пъти над покоя. Vm се доближава до E<sub>K</sub> = −77 mV.","n⁴ stays ≈ 0.2 at −76 mV, i.e. 20 times above rest. Vm approaches E<sub>K</sub> = −77 mV."),
   L("h влияе само на Na⁺ тока. Повече отворени h би деполяризирало, не хиперполяризирало.","h affects only the Na⁺ current. More open h gates would depolarise, not hyperpolarise.")],
  expl:L("Guyton гл. 5: бавните K⁺ канали остават отворени и след реполяризацията. В етап 6 везната на K⁺ почти се изравнява, защото V − E<sub>K</sub> ≈ 1 mV.","Guyton ch. 5: the slow K⁺ channels stay open after repolarisation. In stage 6 the K⁺ balance is almost level because V − E<sub>K</sub> ≈ 1 mV.")},
 {q:L("10 ms след първия АП втори стимул дава АП само ако е ≈ 4–5 пъти над праговия, и то по-нисък (+33 срещу +39 mV). Защо?","10 ms after the first AP a second stimulus gives an AP only if it is ≈ 4–5 times threshold, and a lower one (+33 versus +39 mV). Why?"),
  opts:[L("Мембраната е хиперполяризирана, а помпата не е възстановила Na⁺","The membrane is hyperpolarised and the pump has not restored Na⁺"),L("Na⁺ градиентът е спаднал наполовина след първия АП","The Na⁺ gradient has halved after the first AP"),L("Прагът временно е по-нисък, затова АП е по-слаб","The threshold is temporarily lower, so the AP is weaker"),L("Част от h още са затворени, а част от n са отворени","Some h gates are still closed and some n gates are open")],a:3,lvl:"U",stg:7,
  why:[L("Хиперполяризацията допринася малко, но помпата не играе роля в рамките на 10 ms.","The hyperpolarisation contributes a little, but the pump plays no role within 10 ms."),
   L("Един АП почти не променя концентрациите.","One AP hardly changes the concentrations."),
   L("Прагът е по-висок, не по-нисък. Затова е нужен по-силен стимул.","The threshold is higher, not lower. That is why a stronger stimulus is needed."),
   L("По-малко налични Na⁺ канали (h ≈ 0,47 срещу 0,6 в покой) и по-голяма g<sub>K</sub> (n ≈ 0,41 срещу 0,32) вдигат прага и свалят върха: относителен рефрактерен период.","Fewer available Na⁺ channels (h ≈ 0.47 versus 0.6 at rest) and a larger g<sub>K</sub> (n ≈ 0.41 versus 0.32) raise the threshold and lower the peak: the relative refractory period.")],
  expl:L("Guyton гл. 5: в относителния рефрактерен период е нужен по-силен стимул, защото част от Na⁺ каналите още са инактивирани, а K⁺ каналите са отворени. Виж етап 7, втория проход.","Guyton ch. 5: in the relative refractory period a stronger stimulus is needed because some Na⁺ channels are still inactivated and the K⁺ channels are open. See stage 7, the second pass.")},
 {q:L("Мъж яде риба фугу. След 30 min има изтръпване на устните и нарастваща слабост. Какво прави тетродотоксинът с АП?","A man eats fugu (puffer fish). After 30 min his lips are numb and he is growing weaker. What does tetrodotoxin do to the AP?"),
  opts:[L("Блокира K⁺ каналите и удължава реполяризацията на АП","It blocks the K⁺ channels and prolongs AP repolarisation"),L("Запушва Na⁺ канала отвън; m се отваря, но Na⁺ не минава","It plugs the Na⁺ channel from outside; m opens but Na⁺ does not pass"),L("Затваря трайно вратата h от вътрешната страна на Na⁺ канала","It permanently closes the h gate on the inner side of the Na⁺ channel"),L("Деполяризира мембраната трайно до E<sub>Na</sub>","It permanently depolarises the membrane to E<sub>Na</sub>")],a:1,lvl:"A",stg:3,
  why:[L("Това е ефектът на TEA или 4-аминопиридин, не на TTX.","That is the effect of TEA or 4-aminopyridine, not of TTX."),
   L("TTX се свързва във външния вестибюл над филтъра. В модела при g<sub>Na</sub> = 0 Vm следва само стимула и пада обратно, без АП.","TTX binds in the outer vestibule above the filter. In the model with g<sub>Na</sub> = 0 Vm only follows the stimulus and falls back, with no AP."),
   L("Отвътре действат локалните анестетици, не TTX. TTX не засяга вратите.","Local anaesthetics act from inside, not TTX. TTX does not affect the gates."),
   L("Без Na⁺ ток няма деполяризация. Покоят дори е малко по-отрицателен (−65,9 mV).","Without a Na⁺ current there is no depolarisation. Rest is even slightly more negative (−65.9 mV).")],
  expl:L("TTX блокира невронните Na⁺ канали (Nav1.7 в 6J8J е с TTX). Без регенеративния Na⁺ ток няма АП, а смъртта настъпва от парализа на дихателната мускулатура. Сърдечният Nav1.5 е относително резистентен към TTX.","TTX blocks neuronal Na⁺ channels (the Nav1.7 structure 6J8J contains TTX). Without the regenerative Na⁺ current there is no AP, and death results from paralysis of the respiratory muscles. Cardiac Nav1.5 is relatively TTX-resistant.")},
 {q:L("Пациент с камерна тахикардия след инфаркт получава лидокаин i.v. Аритмията спира, а синусовият ритъм почти не се променя. Защо?","A patient with ventricular tachycardia after an infarction is given i.v. lidocaine. The arrhythmia stops while sinus rhythm hardly changes. Why?"),
  opts:[L("Лидокаинът блокира K⁺ каналите, но само в исхемичната зона","Lidocaine blocks K⁺ channels, but only in the ischaemic zone"),L("Лидокаинът хиперполяризира мембраната и така спира всички АП","Lidocaine hyperpolarises the membrane and so stops all APs"),L("Влиза в отворени Na⁺ канали; при чести АП блокът расте","It enters open Na⁺ channels; with frequent APs the block grows"),L("Действа отвън като TTX, но по-слабо","It acts from outside like TTX, only more weakly")],a:2,lvl:"A",stg:3,
  why:[L("Лидокаинът е блокер на Na⁺ каналите (клас Ib), не на K⁺.","Lidocaine is a Na⁺ channel blocker (class Ib), not a K⁺ channel blocker."),
   L("Не променя покоя. Ако спираше всички АП, щеше да спре и синусовия ритъм.","It does not change the resting potential. If it stopped all APs it would stop sinus rhythm too."),
   L("Блок, зависим от употребата. В модела при серия първият АП е почти нормален (+40 mV), блокът расте до ≈ 17 % и серията спира след ≈ 6 АП (без лидокаин: 11).","Use-dependent block. In the model, in a train the first AP is almost normal (+40 mV), the block grows to ≈ 17 % and the train stops after ≈ 6 APs (without lidocaine: 11)."),
   L("Лидокаинът стига мястото си отвътре през отворената пора, а TTX запушва отвън. Блокът от TTX не зависи от честотата.","Lidocaine reaches its site from inside through the open pore, whereas TTX plugs from outside. TTX block does not depend on frequency.")],
  expl:L("Модулиран рецептор (Hille 1977): лидокаинът се свързва главно с отворени и инактивирани канали и се освобождава бавно. Бързите и деполяризираните (исхемични) клетки се блокират повече.","Modulated receptor (Hille 1977): lidocaine binds mainly to open and inactivated channels and dissociates slowly. Fast-firing and depolarised (ischaemic) cells are blocked more.")},
 {q:L("Жена, 3 дни след тиреоидектомия: изтръпване около устата и карпопедален спазъм. Общият Ca²⁺ е 1,6 mmol/L. Какъв е механизмът?","A woman, 3 days after thyroidectomy: tingling around the mouth and carpopedal spasm. Total Ca²⁺ is 1.6 mmol/L. What is the mechanism?"),
  opts:[L("Активацията на Na⁺ каналите се измества към покоя и прагът пада","Na⁺ channel activation shifts towards rest and the threshold falls"),L("Ca²⁺ носи деполяризиращия ток на нервния АП, затова АП са по-силни","Ca²⁺ carries the depolarising current of the nerve AP, so the APs are stronger"),L("Мембраната се хиперполяризира и мускулите се съкращават рефлексно","The membrane hyperpolarises and the muscles contract reflexly"),L("Инактивацията на Na⁺ каналите се ускорява и АП изчезват","Na⁺ channel inactivation speeds up and the APs disappear")],a:0,lvl:"A",stg:2,
  why:[L("Ca²⁺ екранира отрицателния повърхностен заряд. Без него вратите „виждат“ по-деполяризиран потенциал. В модела при 1,6 mmol/L прагът пада почти наполовина (6,9 → 3,7 µA/cm²), а при 1,2 има спонтанни АП.","Ca²⁺ screens the negative surface charge. Without it the gates “see” a more depolarised potential. In the model at 1.6 mmol/L the threshold falls by almost half (6.9 → 3.7 µA/cm²), and at 1.2 there are spontaneous APs."),
   L("Нервният АП е Na⁺/K⁺. При хипокалциемия Ca²⁺ токът дори е по-малък.","The nerve AP is carried by Na⁺ and K⁺. In hypocalcaemia the Ca²⁺ current is even smaller."),
   L("Обратно: Vm е почти същият, но прагът е по-близо. Спазмът идва от спонтанни разряди в нервите.","The opposite: Vm is almost the same but the threshold is closer. The spasm comes from spontaneous firing in the nerves."),
   L("Тогава възбудимостта би спаднала, а не би се появила тетания.","Then excitability would fall and tetany would not appear.")],
  expl:L("Guyton гл. 5: при Ca²⁺ ≈ 50 % под нормата нервите разреждат спонтанно (тетания, знаци на Хвостек и Трусо). Хипопаратиреоидизмът след тиреоидектомия е класическа причина.","Guyton ch. 5: with Ca²⁺ ≈ 50 % below normal the nerves fire spontaneously (tetany, Chvostek and Trousseau signs). Hypoparathyroidism after thyroidectomy is a classic cause.")},
 {q:L("Пациент с бъбречна недостатъчност, K⁺ 8,5 mmol/L, мускулна слабост. Мембраната е по-близо до прага, а възбудимостта е по-ниска. Защо?","A patient with renal failure, K⁺ 8.5 mmol/L, muscle weakness. The membrane is closer to threshold, yet excitability is lower. Why?"),
  opts:[L("E<sub>K</sub> става по-отрицателен и мембраната се хиперполяризира","E<sub>K</sub> becomes more negative and the membrane hyperpolarises"),L("Деполяризацията затваря h и Na⁺ каналите са инактивирани","Depolarisation closes h and the Na⁺ channels are inactivated"),L("K⁺ влиза в пората на Na⁺ канала отвътре и я запушва механично","K⁺ enters the Na⁺ channel pore from inside and plugs it mechanically"),L("Помпата спира и Na⁺ градиентът постепенно изчезва","The pump stops and the Na⁺ gradient gradually disappears")],a:1,lvl:"A",stg:1,
  why:[L("Обратен знак: при ↑[K⁺]ₒ E<sub>K</sub> става по-положителен (в модела −77 → −50 mV при 11 mmol/L).","Wrong sign: with ↑[K⁺]ₒ E<sub>K</sub> becomes more positive (in the model −77 → −50 mV at 11 mmol/L)."),
   L("В модела при [K⁺] 11 mmol/L Vm е ≈ −42 mV, h ≈ 0,06 и няма АП дори при силен стимул (деполяризационен блок).","In the model at [K⁺] 11 mmol/L Vm is ≈ −42 mV, h ≈ 0.06 and there is no AP even with a strong stimulus (depolarisation block)."),
   L("K⁺ не блокира Na⁺ каналите.","K⁺ does not block Na⁺ channels."),
   L("Помпата се стимулира от ↑K⁺, а градиентът на Na⁺ не се променя.","The pump is stimulated by ↑K⁺, and the Na⁺ gradient does not change.")],
  expl:L("Умерената хиперкалиемия първо повишава възбудимостта, а силната я понижава чрез инактивация на Na⁺ каналите. Същото в сърцето води до широк QRS, брадиаритмии и асистолия. В модела при [K⁺] 6–8 mmol/L има и спонтанни разряди (особеност на HH), при 9–14 мембраната е невъзбудима.","Moderate hyperkalaemia first raises excitability, while severe hyperkalaemia lowers it by inactivating Na⁺ channels. In the heart the same leads to a wide QRS, bradyarrhythmias and asystole. In the model at [K⁺] 6–8 mmol/L there is also spontaneous firing (a feature of HH); at 9–14 the membrane is inexcitable.")},
 {q:L("Далфампридин (4-аминопиридин) блокира K⁺ каналите и подобрява ходенето при множествена склероза. В модела при g<sub>K</sub> = 40 % какво става с АП?","Dalfampridine (4-aminopyridine) blocks K⁺ channels and improves walking in multiple sclerosis. In the model at g<sub>K</sub> = 40 %, what happens to the AP?"),
  opts:[L("АП се скъсява, а прагът на мембраната се вдига","The AP shortens and the membrane threshold rises"),L("АП изчезва като при TTX","The AP disappears as with TTX"),L("Мембраната се хиперполяризира и се доближава до E<sub>K</sub>","The membrane hyperpolarises and approaches E<sub>K</sub>"),L("АП е по-широк и мембраната стреля повторно","The AP is wider and the membrane fires repetitively")],a:3,lvl:"A",stg:5,
  why:[L("Обратно: без K⁺ тока реполяризацията е по-бавна.","The opposite: without the K⁺ current repolarisation is slower."),
   L("Na⁺ каналите са непокътнати и АП се запазва.","The Na⁺ channels are intact and the AP is preserved."),
   L("По-малко K⁺ ток означава по-малко дърпане към E<sub>K</sub>, т.е. деполяризация.","Less K⁺ current means less pull towards E<sub>K</sub>, i.e. depolarisation."),
   L("В модела времето над 0 mV расте от 1,1 до 1,5 ms, а мембраната стреля спонтанно. При предозиране това води до гърчове.","In the model the time above 0 mV rises from 1.1 to 1.5 ms and the membrane fires spontaneously. In overdose this leads to seizures.")],
  expl:L("При демиелинизация се откриват Kv1 канали под миелина. 4-AP ги блокира, удължава АП и така подпомага провеждането. Затова дозата е ограничена (риск от гърчове).","Demyelination exposes Kv1 channels under the myelin. 4-AP blocks them, prolongs the AP and so helps conduction. That is why the dose is limited (risk of seizures).")},
];
const EXP=[
 {q:L("Намали стимула до 6 µA/cm², после го вдигни на 7,5 и на 60. Какво става с върха?","Lower the stimulus to 6 µA/cm², then raise it to 7.5 and to 60. What happens to the peak?"),
  opts:[L("Расте пропорционално на стимула","It grows in proportion to the stimulus"),L("При 6 няма АП, а при 7,5 и 60 върхът е почти еднакъв","At 6 there is no AP; at 7.5 and 60 the peak is almost the same"),L("При 6 има малък АП с половин амплитуда","At 6 there is a small AP of half the amplitude")],a:1,set:{"pre": "norm", "A1": 6},
  expl:L("При 6 µA/cm² Vm стига само ≈ −60 mV и се връща (локален отговор). При 7,5 върхът е +37, а при 60 е +44 mV. Това е „всичко или нищо“: прагът (≈ 6,9 µA/cm² за 1 ms) решава дали ще има АП, но не и колко голям.","At 6 µA/cm² Vm reaches only ≈ −60 mV and returns (local response). At 7.5 the peak is +37 and at 60 it is +44 mV. This is “all or none”: the threshold (≈ 6.9 µA/cm² for 1 ms) decides whether there will be an AP, not how large it is.")},
 {q:L("Добави тетродотоксин (Na⁺ канали 0 %). Какво ще видиш при същия стимул?","Add tetrodotoxin (Na⁺ channels 0 %). What will you see with the same stimulus?"),
  opts:[L("АП с по-бавна реполяризация","An AP with slower repolarisation"),L("АП с по-висок връх","An AP with a higher peak"),L("Няма АП: Vm се вдига само докато тече стимулът","No AP: Vm rises only while the stimulus flows")],a:2,set:{"pre": "ttx"},
  expl:L("Без Na⁺ ток няма положителна обратна връзка. Мембраната се зарежда пасивно до ≈ −59 mV и пада обратно с времевата константа Cm/g. В 3D греблата се вдигат, но пората е запушена отвън от TTX.","Without a Na⁺ current there is no positive feedback. The membrane charges passively to ≈ −59 mV and falls back with the time constant Cm/g. In 3D the paddles rise, but the pore is plugged from outside by TTX.")},
 {q:L("Включи лидокаин и постоянен ток 15 µA/cm². Какво става със серията АП?","Switch on lidocaine and a constant current of 15 µA/cm². What happens to the AP train?"),
  opts:[L("Първият АП е почти нормален, следващите намаляват и серията спира","The first AP is almost normal, the next ones shrink and the train stops"),L("Всички АП изчезват веднага, както при TTX","All APs disappear at once, as with TTX"),L("АП стават по-чести","The APs become more frequent")],a:0,set:{"pre": "lido"},
  expl:L("Блокът се натрупва с всеки АП, защото лидокаинът влиза в отворените канали отвътре и се освобождава бавно. Той расте от ≈ 9 % в покой до ≈ 17 %, а серията спира след ≈ 6 АП (без лидокаин: 11 за същото време). Затова лидокаинът потиска честите разряди (тахикардия, болка) повече от редките.","The block builds up with every AP because lidocaine enters the open channels from inside and dissociates slowly. It grows from ≈ 9 % at rest to ≈ 17 %, and the train stops after ≈ 6 APs (without lidocaine: 11 in the same time). That is why lidocaine suppresses frequent firing (tachycardia, pain) more than infrequent firing.")},
 {q:L("Двойка стимули: S2 = 60 µA/cm² само 4 ms след S1. После опитай 10 ms и 40 µA/cm².","A pair of stimuli: S2 = 60 µA/cm² only 4 ms after S1. Then try 10 ms and 40 µA/cm²."),
  opts:[L("При 4 ms вторият АП е като първия","At 4 ms the second AP is like the first"),L("При 4 ms няма АП, а при 10 ms има по-нисък АП","At 4 ms there is no AP; at 10 ms there is a lower AP"),L("И в двата случая няма АП","In both cases there is no AP")],a:1,set:{"pre": "norm", "mode": "pair", "isi": 4, "A2": 60},
  expl:L("При 4 ms h е ≈ 0,09 и никакъв стимул до 100 µA/cm² не дава АП (абсолютен период, в модела ≈ 7,6 ms). При 10 ms h е ≈ 0,47, а n ≈ 0,41: прагът е ≈ 30 µA/cm² и силният стимул дава АП с връх +33 вместо +39 mV (относителен период, до ≈ 16 ms). При 37 °C тези времена са 20–30 пъти по-къси.","At 4 ms h is ≈ 0.09 and no stimulus up to 100 µA/cm² gives an AP (absolute period, ≈ 7.6 ms in the model). At 10 ms h is ≈ 0.47 and n ≈ 0.41: the threshold is ≈ 30 µA/cm² and the strong stimulus gives an AP with a peak of +33 instead of +39 mV (relative period, up to ≈ 16 ms). At 37 °C these times are 20–30 times shorter.")},
 {q:L("Хипокалциемия: Ca²⁺ 1,2 mmol/L, стимулът е изключен. Какво ще видиш?","Hypocalcaemia: Ca²⁺ 1.2 mmol/L, the stimulus is off. What will you see?"),
  opts:[L("Нищо: без стимул няма АП","Nothing: without a stimulus there is no AP"),L("Хиперполяризация","Hyperpolarisation"),L("Спонтанни АП ≈ 50 в секунда","Spontaneous APs, ≈ 50 per second")],a:2,set:{"pre": "hypoCa"},
  expl:L("Изместването на вратите с ≈ 7 mV доближава прага до покоя и мембраната стреля сама: тетания. При 1,6 mmol/L още няма спонтанни АП, но прагът пада от 6,9 на 3,7 µA/cm².","Shifting the gates by ≈ 7 mV brings the threshold close to rest and the membrane fires by itself: tetany. At 1.6 mmol/L there are still no spontaneous APs, but the threshold falls from 6.9 to 3.7 µA/cm².")},
 {q:L("Хиперкалиемия: [K⁺] 11 mmol/L. Как се променя възбудимостта?","Hyperkalaemia: [K⁺] 11 mmol/L. How does excitability change?"),
  opts:[L("Покоят е ≈ −42 mV, h е затворена и няма АП","Rest is ≈ −42 mV, h is closed and there is no AP"),L("Повишава се трайно: АП е по-висок","It rises permanently: the AP is higher"),L("Не се променя, защото K⁺ не влиза в Na⁺ канала","It does not change, because K⁺ does not enter the Na⁺ channel")],a:0,set:{"pre": "hyperK"},
  expl:L("E<sub>K</sub> се вдига до ≈ −50 mV и мембраната се деполяризира. Трайната деполяризация затваря h (≈ 0,06) и Na⁺ каналите остават инактивирани: деполяризационен блок. Опитай [K⁺] 7 mmol/L: там HH моделът е свръхвъзбудим и стреля сам.","E<sub>K</sub> rises to ≈ −50 mV and the membrane depolarises. The sustained depolarisation closes h (≈ 0.06) and the Na⁺ channels stay inactivated: depolarisation block. Try [K⁺] 7 mmol/L: there the HH model is hyperexcitable and fires by itself.")},
];
const gl=[
 {t:L("Акционен потенциал","Action potential"),re:"акционн[а-я]* потенциал[а-я]*",d:L("Бърза, самоусилваща се промяна на Vm от покой (−65 mV в модела, −90 mV при голямо влакно) до ≈ +40 mV и обратно. Подчинява се на закона „всичко или нищо“.","A fast, self-reinforcing change in Vm from rest (−65 mV in the model, −90 mV in a large fibre) to ≈ +40 mV and back. It obeys the “all-or-none” law.")},
 {t:L("Праг","Threshold"),re:"праг[а-я]*",d:L("Vm (или ток), при който входът на Na⁺ надвишава изхода на K⁺ и деполяризацията се самоусилва. В модела ≈ −59 mV (≈ 6,9 µA/cm² за 1 ms). При голямо влакно по Guyton ≈ −65 mV.","The Vm (or current) at which Na⁺ entry exceeds K⁺ exit and depolarisation becomes self-reinforcing. In the model ≈ −59 mV (≈ 6.9 µA/cm² for 1 ms). In a large fibre ≈ −65 mV (Guyton).")},
 {t:L("Активационна врата (m, n)","Activation gate (m, n)"),re:"активационн[а-я]* врат[а-я]*",d:L("Волтажните сензори S4 (с положителни аргинини) се изместват навън при деполяризация и отварят канала. m (Na⁺) е бърза, n (K⁺) е бавна.","The S4 voltage sensors (with positive arginines) move outward on depolarisation and open the channel. m (Na⁺) is fast, n (K⁺) is slow.")},
 {t:L("Инактивация","Inactivation"),re:"инактивац[а-я]*|инактивира[а-я]*",d:L("Затваряне на отворения Na⁺ канал от вратата h. Мотивът IFM на линкера III–IV запушва пората отвътре няколко десетохилядни от секундата след отварянето (Guyton). Каналът се възстановява само при отрицателен Vm.","Closure of the open Na⁺ channel by the h gate. The IFM motif of the III–IV linker plugs the pore from inside a few ten-thousandths of a second after opening (Guyton). The channel recovers only at a negative Vm.")},
 {t:L("Абсолютен рефрактерен период","Absolute refractory period"),re:"абсолютн[а-я]* рефрактерн[а-я]* период[а-я]*",d:L("Време, в което никакъв стимул не дава нов АП, защото h са затворени. При голямо влакно ≈ 0,4 ms (Guyton), в модела при 6,3 °C ≈ 7,6 ms.","The time during which no stimulus gives a new AP because the h gates are closed. In a large fibre ≈ 0.4 ms (Guyton); in the model at 6.3 °C ≈ 7.6 ms.")},
 {t:L("Относителен рефрактерен период","Relative refractory period"),re:"относителн[а-я]* рефрактерн[а-я]* период[а-я]*",d:L("Следва абсолютния. АП е възможен само при по-силен стимул и е по-нисък, защото част от h още са затворени, а n са отворени.","Follows the absolute period. An AP is possible only with a stronger stimulus and is lower, because some h gates are still closed and the n gates are open.")},
 {t:L("Следхиперполяризация","Afterhyperpolarisation"),re:"следхиперполяризац[а-я]*",d:L("Кратко понижение на Vm под покоя след АП (до ≈ −76 mV в модела), защото бавните K⁺ канали още са отворени и Vm се доближава до E<sub>K</sub>.","A brief fall of Vm below rest after the AP (to ≈ −76 mV in the model), because the slow K⁺ channels are still open and Vm approaches E<sub>K</sub>.")},
 {t:L("Модел на Hodgkin–Huxley","Hodgkin–Huxley model"),re:"Hodgkin[–-]Huxley|Ходжкин[–-]Хъксли",d:L("Математичен модел от 1952 г. по волтаж-кламп на гигантския аксон на калмара: C·dV/dt = I − g<sub>Na</sub>m³h(V−E<sub>Na</sub>) − g<sub>K</sub>n⁴(V−E<sub>K</sub>) − g<sub>L</sub>(V−E<sub>L</sub>). Нобелова награда 1963 г.","A mathematical model from 1952 based on voltage clamp of the squid giant axon: C·dV/dt = I − g<sub>Na</sub>m³h(V−E<sub>Na</sub>) − g<sub>K</sub>n⁴(V−E<sub>K</sub>) − g<sub>L</sub>(V−E<sub>L</sub>). Nobel Prize 1963.")},
 {t:L("Тетродотоксин","Tetrodotoxin"),re:"тетродотоксин[а-я]*|TTX",d:L("Отрова от рибата фугу. Запушва външния вход на невронните Na⁺ канали (рецепторно място 1). Спира АП и води до парализа. Сърдечният Nav1.5 е относително резистентен.","A poison from the fugu fish. It plugs the outer mouth of neuronal Na⁺ channels (receptor site 1). It stops APs and causes paralysis. Cardiac Nav1.5 is relatively resistant.")},
 {t:L("Блок, зависим от употребата","Use-dependent block"),re:"зависим[а-я]* от употребата|use-dependen[a-z]*",d:L("Блок на Na⁺ каналите (лидокаин, клас I антиаритмици), който се натрупва при чести АП. Лекарството влиза в отворените канали отвътре и се освобождава бавно.","Block of Na⁺ channels (lidocaine, class I antiarrhythmics) that builds up with frequent APs. The drug enters the open channels from inside and dissociates slowly.")},
];
/*GEN:END*/

// ---------- ИЗГЛЕД: 3D по етапи → пресети и плъзгачи → статистики → стимулатор и Vm(t) с вратите → бележка → експерименти ----------
function view(main){
  S.p=M.params0();S.pre="norm";R.pass=-1;R.t=0;R.scrubUntil=0;build(true);sample(0);
  const B44=' style="min-height:44px"',GRID="grid-template-columns:repeat(auto-fit,minmax(230px,1fr));gap:0 18px";
  const MODES=[["single",L("Единичен импулс","Single pulse")],["pair",L("Двоен импулс (S1 + S2)","Paired pulse (S1 + S2)")],["dc",L("Постоянен ток","Constant current")]];
  main.innerHTML=`<h2>${T_(book.title)}</h2><p class="lead">${T_(L("Седем етапа в 3D показват един акционен потенциал врата по врата. Отдолу стимулирай мембраната, блокирай канали и следи кривата Vm(t) и трите врати m, h и n.","Seven 3D stages show one action potential gate by gate. Below, stimulate the membrane, block channels and follow the Vm(t) curve and the three gates m, h and n."))}</p>
  <div class="card" style="padding:12px">
   <div class="btns" id="apPre" role="group" aria-label="${T_(L("Състояния","Conditions"))}">${Object.entries(PRE).map(([k,v])=>`<button class="b" data-pre="${k}" aria-pressed="false"${B44}>${T_(v.n)}</button>`).join("")}</div>
   <div id="apSl" style="display:grid;${GRID}"></div>
   <div class="btns"><button class="b" id="apMore" aria-expanded="false" aria-controls="apX"${B44}>${T_(L("Още параметри","More parameters"))}</button></div>
   <div id="apX" hidden style="${GRID}"></div>
   <div class="stats" id="apS" style="margin-top:8px"></div>
   <div class="ctrl" style="margin-top:6px"><label><span>${T_(L("Стимулатор","Stimulator"))}</span></label><div class="toggle" id="apMode" role="group" aria-label="${T_(L("Стимулатор","Stimulator"))}">${MODES.map(m=>`<button data-v="${m[0]}"${B44}>${T_(m[1])}</button>`).join("")}</div></div>
   <canvas id="apC" role="img" aria-label="${T_(L("Vm във времето с проводимостите за Na⁺ и K⁺ и вратите m, h, n","Vm over time with the Na⁺ and K⁺ conductances and the gates m, h, n"))}" style="width:100%;height:500px;display:block;touch-action:pan-y;cursor:ew-resize"></canvas>
   <div class="legend"><span><i class="box" style="background:var(--ink)"></i>Vm, mV</span><span><i class="box" style="background:${COL.na}"></i>g<sub>Na</sub> ${T_(L("и врата m","and gate m"))}</span><span><i class="box" style="background:${COL.k}"></i>g<sub>K</sub> ${T_(L("и врата n","and gate n"))}</span><span><i class="box" style="background:${COL.h}"></i>${T_(L("врата h (топката)","gate h (the ball)"))}</span><span><i class="box" style="background:${COL.stim}"></i>${T_(L("стимул, µA/cm²","stimulus, µA/cm²"))}</span><span><i class="box" style="background:var(--ink);opacity:.3"></i>${T_(L("рефрактерен период: абсолютен (АРП) и относителен (ОРП)","refractory period: absolute (ARP) and relative (RRP)"))}</span></div>
   <p style="font-size:14px;color:var(--muted);margin:2px 2px 10px">${T_(L("Трите ленти са вратите. m скача първа и отваря Na⁺ канала. h пада бавно и го запушва. n расте бавно и отваря K⁺ канала. Формата на АП идва от тази разлика в скоростите. Плъзни по графиката, за да спреш времето.","The three strips are the gates. m jumps first and opens the Na⁺ channel. h falls slowly and plugs it. n rises slowly and opens the K⁺ channel. The shape of the AP comes from this difference in speed. Drag across the chart to stop time."))}</p>
   <div class="note" id="apN" style="min-height:4.2em"></div>
   <div class="note">C<sub>m</sub>·dV/dt = I − g<sub>Na</sub>·m³h·(V − E<sub>Na</sub>) − g<sub>K</sub>·n⁴·(V − E<sub>K</sub>) − g<sub>L</sub>·(V − E<sub>L</sub>). ${T_(L("Моделът е едно парче мембрана от гигантския аксон на калмар при 6,3 °C (Hodgkin и Huxley, 1952). При 37 °C всичко е 20–30 пъти по-бързо. Блокът от лидокаин е учебно приближение.","The model is one patch of membrane from the squid giant axon at 6.3 °C (Hodgkin and Huxley, 1952). At 37 °C everything is 20–30 times faster. The lidocaine block is a teaching approximation."))}</div>
  </div>
  <h3>${T_(L("Експерименти","Experiments"))}</h3><div id="ex"></div>`;
  const $q=s=>main.querySelector(s),cv=$q("#apC"),c1=$q("#apSl"),c2=$q("#apX"),tg=$q("#apMode"),SL={},CT={};
  const touch=()=>{S.pre="";R.pass=-1;build(false);sync(false)};
  // плъзгач за параметър k; sc = множител между показаната стойност и модела (напр. % ↔ дял)
  const mk=(par,k,o,sc)=>{sc=sc||1;o.value=S.p[k]*sc;const r=slider(par,o,()=>{S.p[k]=r.get()/sc;touch()});CT[k]=par.lastElementChild;SL[k]={set:v=>r.set(+(v*sc).toFixed(4))}};
  mk(c1,"A1",{label:T_(L("Сила на стимула","Stimulus strength")),min:0,max:60,step:0.5,d:1,unit:"µA/cm²",hint:T_(L("прагът за импулс 1 ms е ≈ 6,9 µA/cm²","the threshold for a 1 ms pulse is ≈ 6.9 µA/cm²"))});
  mk(c1,"A2",{label:T_(L("Сила на S2","S2 strength")),min:0,max:80,step:0.5,d:1,unit:"µA/cm²",hint:T_(L("S1 остава със силата на единичния импулс","S1 keeps the strength of the single pulse"))});
  mk(c1,"isi",{label:T_(L("Интервал S1 → S2","Interval S1 → S2")),min:1,max:30,step:0.5,d:1,unit:"ms",hint:T_(L("търси най-късия интервал, при който има втори АП","find the shortest interval that still gives a second AP"))});
  mk(c1,"gNa",{label:T_(L("Na⁺ канали (TTX)","Na⁺ channels (TTX)")),min:0,max:100,step:1,unit:"%",hint:T_(L("0 % = пълен блок с тетродотоксин","0 % = complete block by tetrodotoxin"))},100);
  mk(c1,"Ko",{label:T_(L("[K⁺] извън клетката","[K⁺] outside the cell")),min:1.5,max:14,step:0.1,d:1,unit:"mmol/L",hint:T_(L("норма 3,5–5,0 mmol/L","normal 3.5–5.0 mmol/L"))});
  mk(c1,"Ca",{label:T_(L("Ca²⁺ в плазмата (общ)","Plasma Ca²⁺ (total)")),min:0.8,max:4,step:0.05,d:2,unit:"mmol/L",hint:T_(L("норма 2,2–2,6 mmol/L","normal 2.2–2.6 mmol/L"))});
  mk(c2,"d1",{label:T_(L("Продължителност на импулса","Pulse duration")),min:0.1,max:5,step:0.1,d:1,unit:"ms",hint:T_(L("по-кратък импулс иска по-голяма сила","a shorter pulse needs more strength"))});
  mk(c2,"gK",{label:T_(L("K⁺ канали (TEA, 4-AP)","K⁺ channels (TEA, 4-AP)")),min:0,max:150,step:1,unit:"%",hint:T_(L("40 % ≈ 4-аминопиридин","40 % ≈ 4-aminopyridine"))},100);
  mk(c2,"Nao",{label:T_(L("[Na⁺] извън клетката","[Na⁺] outside the cell")),min:100,max:170,step:1,unit:"mmol/L",hint:T_(L("мести само E<sub>Na</sub> и върха","moves only E<sub>Na</sub> and the peak"))});
  mk(c2,"lido",{label:T_(L("Лидокаин","Lidocaine")),min:0,max:2,step:0.1,d:1,unit:T_(L("отн. доза","rel. dose")),hint:T_(L("блокът расте при чести АП","the block grows with frequent APs"))});
  mk(c2,"T",{label:T_(L("Температура","Temperature")),min:6.3,max:26.3,step:0.5,d:1,unit:"°C",hint:T_(L("моделът е за 6,3 °C; Q10 = 3","the model is for 6.3 °C; Q10 = 3"))});
  mk(c2,"Cm",{label:T_(L("Мембранен капацитет","Membrane capacitance")),min:0.5,max:2,step:0.1,d:1,unit:"µF/cm²",hint:T_(L("≈ 1 µF/cm² за всички клетки","≈ 1 µF/cm² for all cells"))});
  mk(c2,"tmax",{label:T_(L("Времеви прозорец","Time window")),min:20,max:150,step:5,unit:"ms"});
  tg.querySelectorAll("button").forEach(b=>b.onclick=()=>{S.p.mode=b.dataset.v;touch()});
  // sync(all): плъзгачите от S.p (след пресет); винаги: активният пресет, режимът и кои плъзгачи на стимула се виждат
  function sync(all){
    if(all)Object.keys(SL).forEach(k=>SL[k].set(S.p[k]));
    main.querySelectorAll("[data-pre]").forEach(b=>{const on=b.dataset.pre===S.pre;b.classList.toggle("primary",on);b.setAttribute("aria-pressed",on?"true":"false")});
    tg.querySelectorAll("button").forEach(b=>{const on=b.dataset.v===S.p.mode;b.classList.toggle("on",on);b.setAttribute("aria-pressed",on?"true":"false")});
    const pair=S.p.mode==="pair";CT.A1.style.display=pair?"none":"";CT.A2.style.display=CT.isi.style.display=pair?"":"none";
  }
  // пресетът първо връща нормата, после прилага своите стойности
  const setP=(k,extra)=>{S.p=Object.assign(M.params0(),(PRE[k]||PRE.norm).set,extra||{});S.pre=extra&&Object.keys(extra).length?"":k;R.pass=-1;R.t=0;R.scrubUntil=0;build(true);sync(true)};
  main.querySelectorAll("[data-pre]").forEach(b=>b.onclick=()=>setP(b.dataset.pre));
  const more=$q("#apMore");more.onclick=()=>{const open=c2.hidden;c2.hidden=!open;c2.style.display=open?"grid":"";more.setAttribute("aria-expanded",open?"true":"false");more.classList.toggle("primary",open)};
  sync(true);
  experiments($q("#ex"),EXP,XK,e=>{const o=Object.assign({},e||{}),k=o.pre||"norm";delete o.pre;setP(k,o);cv.scrollIntoView({behavior:"smooth",block:"center"})});
  // плъзгане по графиката: спира времето на избрания момент за 4 s
  let drag=0,geo=null;
  const scrub=e=>{if(!geo)return;const r=cv.getBoundingClientRect();R.scrubT=cl((e.clientX-r.left-geo.x0)/geo.w,0,1)*R.xmax;R.t=R.scrubT;R.scrubUntil=performance.now()+4000};
  cv.addEventListener("pointerdown",e=>{drag=1;scrub(e);try{cv.setPointerCapture(e.pointerId)}catch(_){}});
  cv.addEventListener("pointermove",e=>{if(drag)scrub(e)});
  ["pointerup","pointercancel"].forEach(n=>cv.addEventListener(n,()=>{drag=0}));
  // етапът на 3D изгледа (stageViewer го пази в window.__stg под id-то на контейнера)
  let has3d=false;
  const stage=()=>{if(!has3d)return null;const g=window.__stg||{},k=g["w3"+ID]&&document.getElementById("w3"+ID)?"w3"+ID:Object.keys(g).find(x=>x!==ID&&/ap/i.test(x)&&document.getElementById(x));
    if(!k)return null;if(g[ID]!==g[k])g[ID]=g[k];return g[k].st||null};   // g.ap: за бутона „Виж в 3D“ в теста
  const off=document.createElement("canvas");let offKey="",A=null;
  const texts=()=>{$q("#apS").innerHTML=statsHT();const n=$q("#apN"),h=noteHT();if(n.__h!==h){n.__h=h;n.innerHTML=h;if(typeof linkTerms==="function")linkTerms(n)}};
  let lastT=-1,lastW=0;
  rLoop(cv,dt=>{
    const st=stage(),now=performance.now();
    // етап 7 при „Норма“: три прохода с втори стимул (4, 10 и 18 ms след първия); извън етап 7 се връща единичният импулс
    if(st&&S.pre==="norm"){const want=st.i===6?Math.min(2,Math.floor(st.u*3)):-1;
      if(want!==R.pass){S.p=Object.assign(M.params0(),want<0?{}:Object.assign({mode:"pair"},PASS[want]));build(true);R.pass=want;sync(true)}}
    // момент на курсора: плъзгане → етап на 3D (един АП, 1 ms ≈ секунди) → иначе целият протокол в кръг
    let t;const auto=S.pre==="norm"&&R.pass>=0;
    if(now<R.scrubUntil)t=R.scrubT;
    else if(st&&(auto||(S.p.mode==="single"&&R.end.spikes<=1))){
      if(auto){const u3=st.u*3;t=(u3-R.pass)*30}else{const w=TW[st.i]||[0,R.xmax];t=w[0]+st.u*(w[1]-w[0])}
      t=cl(t,0,R.xmax);R.t=t}
    else{const rate=Math.max(2,R.xmax/25);R.t+=dt*rate;if(R.t>R.xmax+rate*1.2)R.t=0;t=Math.min(R.t,R.xmax)}
    sample(t);
    const W=cv.clientWidth;if(!W)return;
    if(!R.dirty&&t===lastT&&W===lastW)return;
    const G=lay(W);if(cv.__h!==G.H){cv.__h=G.H;cv.style.height=G.H+"px"}
    const r=rcv(cv);if(!r)return;
    const key=[R.ver,r.W,cv.width,css("--ink"),css("--chip"),window.PHYS_LANG].join("|");
    if(key!==offKey||!A){offKey=key;off.width=cv.width;off.height=cv.height;const og=off.getContext("2d"),k=cv.width/r.W;og.setTransform(k,0,0,k,0,0);og.clearRect(0,0,r.W,r.H);A=drawStatic(og,r.W,G)}
    r.g.drawImage(off,0,0,r.W,r.H);drawLive(r.g,r.W,G,A);
    geo=G;lastT=t;lastW=W;
    if(R.dirty){texts();R.dirty=0}
  });
  // 3D: поетапният изглед стои над контролите; чете състоянието във всеки кадър
  const card=main.querySelector(".card");
  if(!(window.SEC3D&&SEC3D[ID])||!card)return;
  const box=document.createElement("div"),h=innerWidth<=700?Math.min(460,Math.round(innerHeight*0.62)):460;
  box.innerHTML=typeof wrap3D==="function"?wrap3D("w3"+ID,h):`<div id="w3${ID}" style="height:${h}px"></div>`;
  const w3=box.firstElementChild;card.parentNode.insertBefore(w3,card);
  const get=()=>Object.assign({},S.s,D_(),{p:S.p});
  try{const stop=SEC3D[ID].mount(w3,get);if(typeof stop==="function")(window.__cleanups=window.__cleanups||[]).push(stop);has3d=true}catch(e){console.error(e)}
}

// ---------- ТЕОРИЯ: цел → норма → механизъм → регулация → клиника → запомни ----------
const li=a=>"<ul>"+a.map(x=>`<li>${x}</li>`).join("")+"</ul>";
const fig=n=>{try{return typeof BF!=="undefined"&&BF[n]?BF[n]():undefined}catch(e){return undefined}};
// от стария урок остават разделите, които новият не покрива (текстовете и преводите им са в index.html и en.js)
const OLD=(()=>{try{const o=BOOK[ID].secs||[],keep=["Локален отговор и акционен потенциал","Сила и продължителност на дразнението","Фази на възбудимостта","Различни акционни потенциали"];return keep.map(h=>o.find(s=>s.h===h)).filter(Boolean)}catch(e){return []}})();
const book={
 title:L("Акционен потенциал (Hodgkin–Huxley)","Action potential (Hodgkin–Huxley)"),
 lead:L("Нервните и мускулните клетки предават сигнали с акционни потенциали: за около 1 ms Vm скача от отрицателен към положителен и се връща. Цялата форма идва от три врати с различна скорост: m, h и n.","Nerve and muscle cells signal with action potentials: within about 1 ms Vm jumps from negative to positive and returns. The whole shape comes from three gates with different speeds: m, h and n."),
 adv:L("3D по етапи, крива Vm(t) с вратите m, h, n и стимулатор · Guyton & Hall, гл. 5; Hodgkin и Huxley, 1952","staged 3D, Vm(t) curve with the gates m, h, n and a stimulator · Guyton & Hall, ch. 5; Hodgkin and Huxley, 1952"),
 secs:[
  {h:L("Цел","Goal"),html:"<p>"+L("Да обясниш формата на акционния потенциал с вратите m, h и n. Да предвиждаш какво става при подпрагов и надпрагов стимул, при втори стимул в рефрактерния период и при тетродотоксин, лидокаин, хипокалциемия и хиперкалиемия.","To explain the shape of the action potential with the gates m, h and n. To predict what happens with a subthreshold and a suprathreshold stimulus, with a second stimulus in the refractory period, and with tetrodotoxin, lidocaine, hypocalcaemia and hyperkalaemia.")+"</p>"},
  {h:L("Норма","Normal values"),fig:fig("apc"),cap:L("Акционен потенциал на голямо нервно влакно (Guyton, гл. 5).","Action potential of a large nerve fibre (Guyton, ch. 5)."),html:li([
   L("Голямо нервно влакно при човека (Guyton): покой ≈ −90 mV, праг ≈ −65 mV, връх ≈ +35 mV. АП трае под 1 ms.","Large nerve fibre in humans (Guyton): rest ≈ −90 mV, threshold ≈ −65 mV, peak ≈ +35 mV. The AP lasts less than 1 ms."),
   L("Моделът на Hodgkin–Huxley (гигантски аксон на калмар, 6,3 °C): покой −65 mV, праг ≈ −59 mV (≈ 6,9 µA/cm² за 1 ms), връх ≈ +39 mV, следхиперполяризация ≈ −76 mV. E<sub>Na</sub> = +50 mV, E<sub>K</sub> = −77 mV.","The Hodgkin–Huxley model (squid giant axon, 6.3 °C): rest −65 mV, threshold ≈ −59 mV (≈ 6.9 µA/cm² for 1 ms), peak ≈ +39 mV, afterhyperpolarisation ≈ −76 mV. E<sub>Na</sub> = +50 mV, E<sub>K</sub> = −77 mV."),
   L("Врати в покой: m ≈ 0,05 (затворена), h ≈ 0,6 (отворена), n ≈ 0,32 (n⁴ ≈ 0,01).","Gates at rest: m ≈ 0.05 (closed), h ≈ 0.6 (open), n ≈ 0.32 (n⁴ ≈ 0.01)."),
   L("Проводимости: g<sub>Na</sub> расте от 0,01 до ≈ 29 mS/cm² (≈ 3000 пъти; Guyton: 500–5000). g<sub>K</sub> расте от 0,37 до ≈ 12,5 mS/cm² (≈ 30 пъти) и по-бавно.","Conductances: g<sub>Na</sub> rises from 0.01 to ≈ 29 mS/cm² (≈ 3000-fold; Guyton: 500–5000). g<sub>K</sub> rises from 0.37 to ≈ 12.5 mS/cm² (≈ 30-fold) and more slowly."),
   L("Рефрактерност: абсолютният период е ≈ 0,4 ms при голямо миелинизирано влакно (до ≈ 2500 импулса в секунда). В модела при 6,3 °C той е ≈ 7,6 ms, а относителният трае до ≈ 16 ms.","Refractoriness: the absolute period is ≈ 0.4 ms in a large myelinated fibre (up to ≈ 2500 impulses per second). In the model at 6.3 °C it is ≈ 7.6 ms, and the relative period lasts until ≈ 16 ms."),
   L("За един АП в модела влизат ≈ 14 pmol/cm² Na⁺. Концентрациите практически не се променят.","In the model ≈ 14 pmol/cm² of Na⁺ enter per AP. The concentrations practically do not change.")])},
  {h:L("Механизъм","Mechanism"),fig:fig("nach"),cap:L("m е активационната врата, h е инактивационната врата (отвътре).","m is the activation gate; h is the inactivation gate (on the inside)."),html:li([
   L("<b>Покой.</b> Na⁺ каналът е затворен от m, а h е отворена. K⁺ каналът (n) е почти затворен. Vm е близо до E<sub>K</sub>, защото в покой g<sub>K</sub> е ≈ 30 пъти по-голяма от g<sub>Na</sub>.","<b>Rest.</b> The Na⁺ channel is closed by m, and h is open. The K⁺ channel (n) is almost closed. Vm is close to E<sub>K</sub> because at rest g<sub>K</sub> is ≈ 30 times larger than g<sub>Na</sub>."),
   L("<b>Стимул до прага.</b> Деполяризацията вдига волтажните сензори S4 и отваря първите m врати. Под прага изходът на K⁺ и течът връщат Vm: това е локален отговор.","<b>Stimulus to threshold.</b> Depolarisation lifts the S4 voltage sensors and opens the first m gates. Below threshold K⁺ exit and the leak bring Vm back: this is a local response."),
   L("<b>Na⁺ лавина.</b> Над прага влизащият Na⁺ деполяризира още и отваря още m врати: положителна обратна връзка. За ≈ 0,5 ms Vm стига близо до E<sub>Na</sub>.","<b>Na⁺ avalanche.</b> Above threshold the entering Na⁺ depolarises further and opens more m gates: positive feedback. Within ≈ 0.5 ms Vm comes close to E<sub>Na</sub>."),
   L("<b>Връх.</b> Бавната врата h (мотивът IFM, „топка на верига“) запушва Na⁺ канала отвътре, а бавната n отваря K⁺ канала. Затова върхът остава под E<sub>Na</sub>.","<b>Peak.</b> The slow h gate (the IFM motif, a “ball on a chain”) plugs the Na⁺ channel from inside, and the slow n gate opens the K⁺ channel. That is why the peak stays below E<sub>Na</sub>."),
   L("<b>Реполяризация.</b> K⁺ излиза по градиента си и връща Vm под нулата за ≈ 1 ms. Помпата не участва, защото е твърде бавна.","<b>Repolarisation.</b> K⁺ leaves down its gradient and brings Vm below zero within ≈ 1 ms. The pump takes no part because it is far too slow."),
   L("<b>Следхиперполяризация.</b> n се затваря бавно и Vm за кратко е до E<sub>K</sub>. После n пада, h се отваря и мембраната е готова за нов АП.","<b>Afterhyperpolarisation.</b> n closes slowly and Vm is briefly next to E<sub>K</sub>. Then n falls, h opens and the membrane is ready for a new AP."),
   L("<b>Батерии в паралел.</b> Във всеки момент Vm е средната на E<sub>Na</sub>, E<sub>K</sub> и E<sub>L</sub>, претеглена с проводимостите: C·dV/dt = I − g<sub>Na</sub>m³h(V − E<sub>Na</sub>) − g<sub>K</sub>n⁴(V − E<sub>K</sub>) − g<sub>L</sub>(V − E<sub>L</sub>).","<b>Batteries in parallel.</b> At every moment Vm is the mean of E<sub>Na</sub>, E<sub>K</sub> and E<sub>L</sub> weighted by the conductances: C·dV/dt = I − g<sub>Na</sub>m³h(V − E<sub>Na</sub>) − g<sub>K</sub>n⁴(V − E<sub>K</sub>) − g<sub>L</sub>(V − E<sub>L</sub>).")])},
  {h:L("Регулация","Regulation"),fig:fig("hodg"),cap:L("Положителната обратна връзка над прага: деполяризация → отворени Na⁺ канали → вход на Na⁺ → още деполяризация.","Positive feedback above threshold: depolarisation → open Na⁺ channels → Na⁺ entry → more depolarisation."),html:li([
   L("<b>Праг и „всичко или нищо“.</b> Прагът е там, където входът на Na⁺ надвиши изхода на K⁺. Над него АП е винаги пълен. Силата на стимула се кодира с честотата на АП.","<b>Threshold and “all or none”.</b> The threshold is where Na⁺ entry exceeds K⁺ exit. Above it the AP is always complete. Stimulus strength is coded by AP frequency."),
   L("<b>Рефрактерност.</b> Абсолютна: h са затворени и никакъв стимул не дава АП. Относителна: част от h още са затворени, а n са отворени, затова е нужен по-силен стимул и АП е по-нисък. Рефрактерността ограничава честотата и прави провеждането еднопосочно.","<b>Refractoriness.</b> Absolute: the h gates are closed and no stimulus gives an AP. Relative: some h gates are still closed and the n gates are open, so a stronger stimulus is needed and the AP is lower. Refractoriness limits the frequency and makes conduction one-way."),
   L("<b>Ca²⁺ стабилизира мембраната.</b> Той екранира отрицателния повърхностен заряд. При ниско Ca²⁺ вратите се отварят при по-малка деполяризация и прагът пада.","<b>Ca²⁺ stabilises the membrane.</b> It screens the negative surface charge. With low Ca²⁺ the gates open at a smaller depolarisation and the threshold falls."),
   L("<b>[K⁺] извън клетката</b> мести E<sub>K</sub> и покоя. Малко повишение доближава Vm до прага. Силното затваря h и възбудимостта изчезва.","<b>[K⁺] outside the cell</b> moves E<sub>K</sub> and the resting potential. A small rise brings Vm closer to threshold. A large one closes h and excitability disappears."),
   L("<b>Температура.</b> Скоростите на вратите растат ≈ 3 пъти на 10 °C (Q10 = 3): АП и рефрактерният период стават по-кратки.","<b>Temperature.</b> The gate rates rise ≈ 3-fold per 10 °C (Q10 = 3): the AP and the refractory period become shorter."),
   L("<b>Акомодация.</b> При бавна деполяризация h успява да се затвори, а n да се отвори, и АП може да не възникне.","<b>Accommodation.</b> With slow depolarisation h has time to close and n to open, and an AP may not arise.")])},
  ...OLD,
  {h:L("Клиника","Clinical"),html:li([
   L("<b>Тетродотоксин</b> (риба фугу) и сакситоксин запушват Na⁺ канала отвън. АП изчезва, а смъртта настъпва от парализа на дихателните мускули.","<b>Tetrodotoxin</b> (fugu fish) and saxitoxin plug the Na⁺ channel from outside. The AP disappears and death results from paralysis of the respiratory muscles."),
   L("<b>Локални анестетици и антиаритмици от клас I</b> (лидокаин) влизат в отворения канал отвътре и излизат бавно: блок, зависим от употребата. Честите разряди (болка, тахикардия) се потискат повече от редките.","<b>Local anaesthetics and class I antiarrhythmics</b> (lidocaine) enter the open channel from inside and leave slowly: use-dependent block. Frequent firing (pain, tachycardia) is suppressed more than infrequent firing."),
   L("<b>Хипокалциемия</b> (хипопаратиреоидизъм, алкалоза): прагът пада и нервите разреждат спонтанно. Тетания, знаци на Хвостек и Трусо, ларингоспазъм.","<b>Hypocalcaemia</b> (hypoparathyroidism, alkalosis): the threshold falls and the nerves fire spontaneously. Tetany, Chvostek and Trousseau signs, laryngospasm."),
   L("<b>Хиперкалиемия.</b> Леката повишава възбудимостта. Тежката деполяризира трайно, затваря h и води до мускулна слабост, широк QRS и асистолия.","<b>Hyperkalaemia.</b> Mild hyperkalaemia raises excitability. Severe hyperkalaemia depolarises permanently, closes h and leads to muscle weakness, a wide QRS and asystole."),
   L("<b>4-аминопиридин</b> (далфампридин) блокира K⁺ каналите, удължава АП и подобрява провеждането при множествена склероза. При предозиране има гърчове.","<b>4-Aminopyridine</b> (dalfampridine) blocks K⁺ channels, prolongs the AP and improves conduction in multiple sclerosis. Overdose causes seizures."),
   L("<b>Честа грешка:</b> „реполяризацията се дължи на помпата“. Дължи се на h и на изхода на K⁺. Един АП мести нищожна част от йоните.","<b>A common mistake:</b> “repolarisation is due to the pump”. It is due to h and to K⁺ exit. One AP moves a negligible fraction of the ions.")])}
 ],
 key:[
  L("<b>Батерии:</b> Vm е между E<sub>K</sub> (−77) и E<sub>Na</sub> (+50 mV) и се доближава до този йон, чиято проводимост е по-голяма: в покой K⁺, на върха Na⁺.","<b>Batteries:</b> Vm lies between E<sub>K</sub> (−77) and E<sub>Na</sub> (+50 mV) and approaches the ion with the larger conductance: K⁺ at rest, Na⁺ at the peak."),
  L("<b>Врати:</b> m е бърза и отваря Na⁺. h е бавна и го затваря (IFM топка). n е бавна и отваря K⁺. Цялата форма на АП идва от разликата в скоростите.","<b>Gates:</b> m is fast and opens Na⁺. h is slow and closes it (the IFM ball). n is slow and opens K⁺. The whole shape of the AP comes from the difference in speed."),
  L("<b>Праг:</b> над прага входът на Na⁺ се самоусилва. АП е „всичко или нищо“, а силата на стимула се кодира с честотата.","<b>Threshold:</b> above threshold Na⁺ entry reinforces itself. The AP is “all or none”, and stimulus strength is coded by frequency."),
  L("<b>Катинар:</b> при абсолютната рефрактерност h са затворени. При относителната част от h още са затворени, а n са отворени, затова е нужен по-силен стимул.","<b>Padlock:</b> in absolute refractoriness the h gates are closed. In relative refractoriness some h gates are still closed and the n gates are open, so a stronger stimulus is needed."),
  L("<b>Клиника:</b> TTX запушва отвън, лидокаинът отвътре и по-силно при чести АП. Ниското Ca²⁺ сваля прага (тетания), а силно повишеният K⁺ инактивира Na⁺ каналите (слабост).","<b>Clinical:</b> TTX plugs from outside, lidocaine from inside and more strongly with frequent APs. Low Ca²⁺ lowers the threshold (tetany), and markedly raised K⁺ inactivates the Na⁺ channels (weakness).")
 ]
};

// заглавието на раздела: i18n.js помни липсващия превод отпреди зареждането на този файл, затова тук се поправя пряко
const TT=L(book.title+" — PhysioNova","Action potential (Hodgkin–Huxley) — PhysioNova");
const fixTitle=()=>{if(document.title===TT&&T_(book.title)!==book.title)document.title=EN[TT]};
try{const te=document.querySelector("title");if(te&&window.MutationObserver)new MutationObserver(fixTitle).observe(te,{childList:true,characterData:true,subtree:true})}catch(e){}
// новият 3D изглед по етапи идва от SEC3D.ap; старият STG_AP остава само ако 3D файлът липсва
if(window.SEC3D&&SEC3D[ID]&&typeof STAGES!=="undefined")delete STAGES[ID];
// експериментите се пазят под нов ключ (exp_ap2), за да не се смесват с отговорите на старите шест
try{if(typeof EXPKEY!=="undefined")EXPKEY[ID]=XK;const X=(window.__EXTRA_EXP=window.__EXTRA_EXP||{});X[XK]=EXP;X[ID]=[]}catch(e){}
zRegister(ID,{name:L("Акционен потенциал","Action potential"),view,book,tests,gl,en:EN});
fixTitle();
})();
