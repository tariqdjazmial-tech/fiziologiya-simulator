/* ===== channels: Йонни канали отблизо (врати и градиенти) — модел, изглед, урок, тест, речник =====
   Спецификация: design/topics/channels/spec.json. Източници: Guyton & Hall, 14 изд., гл. 4–5; Hille 2001; Hodgkin & Huxley 1952;
   Neher & Sakmann 1976; Doyle 1998; Zhou 2001; Long 2007; Cannon 2006.
   Модел: window.__M.channels (чист JS, тества се с node design/tools/spec-test.mjs channels). Състояние: window.__S.channels = {p, s}.
   3D: js/sections/channels-3d.js (SEC3D.channels.mount(wrap, getState)) — само рендерира състоянието; времето го движи изгледът тук.
   Участък мембрана под идеален voltage clamp. Време в ms, напрежение в mV, ток в pA (+ = навън), проводимост в pS, концентрации в mmol/L.
   Ядрото е дословно от стария viewChannels (index.html): vtrap, rates(V), E() = 26,7·ln(Cₒ/Cᵢ), стъпката на вратите m/h/n,
   идеалният clamp V += (Vc − V)·min(1, 20·dt) и LCG rnd() (seed·16807 mod 2³¹−1).
   Ново (spec.equations): единичен канал i = γ(Vm − E), макроскопичен ток I = N·Po·i, GHK реверсия на K⁺ канала със селективност
   P_Na/P_K, блок от лидокаин, зависим от употребата (модулиран рецептор), дефектна инактивация (HyperPP) и телеграфен
   (двустанен) запис на един канал с моментна вероятност Po. */
(function () {
  "use strict";
  const ID = "channels", XK = "channels2";   // XK: ключ за отговорите на експериментите (store "exp_channels2")
  // ====================== МОДЕЛ (без DOM) ======================
  const vtrap = (x, y) => (Math.abs(x / y) < 1e-6 ? y * (1 - x / y / 2) : x / (Math.exp(x / y) - 1));
  const rates = V => ({ am: 0.1 * vtrap(-(V + 40), 10), bm: 4 * Math.exp(-(V + 65) / 18), ah: 0.07 * Math.exp(-(V + 65) / 20),
    bh: 1 / (1 + Math.exp(-(V + 35) / 10)), an: 0.01 * vtrap(-(V + 55), 10), bn: 0.125 * Math.exp(-(V + 65) / 80) });
  const RTF = 26.7; // mV при 37 °C (RT/F)
  const QE = 1.602e-19;

  function params0() {
    return { kind: "K", Vc: 0, Vh: -90, f: 0, tP: 5,
      Nao: 142, Nai: 14, Ko: 4, Ki: 140,
      gamK: 10, gamNa: 15, NK: 1000, NNa: 1000,
      rNaK: 0.001, lido: 0, kon: 0.02, koff: 1 / 300, ni: 0,
      tauOK: 3, tauONa: 0.7 };
  }
  function cmd(s, p) { // команден потенциал на протокола
    if (!(p.f > 0)) return p.Vc;
    const T = 1000 / p.f; const ph = s.t - Math.floor(s.t / T) * T;
    return ph < p.tP ? p.Vc : p.Vh;
  }
  function inf(V) { const r = rates(V); return { m: r.am / (r.am + r.bm), h: r.ah / (r.ah + r.bh), n: r.an / (r.an + r.bn) }; }
  function init(p) {
    const V0 = p.f > 0 ? p.Vh : p.Vc;
    const g = inf(V0);
    const s = { t: 0, Vm: V0, m: g.m, h: g.h, n: g.n, B: 0, o1: 0, fo: 0, seed: 11, Bpre: 0, INaPk: 0, inPulse: 0, pkRun: 0 };
    // равновесие на блока при задържащия потенциал (тоничен блок)
    if (p.lido > 0) { const a = g.m ** 3 * g.h + (1 - g.h), kb = p.kon * p.lido * a; s.B = kb / (kb + p.koff); }
    const d = derived(s, p); s.fo = d.Po; s.o1 = d.Po > 0.5 ? 1 : 0; s.Bpre = s.B;
    return s;
  }
  function chan(s, p) {
    const EK = RTF * Math.log(p.Ko / p.Ki), ENa = RTF * Math.log(p.Nao / p.Nai);
    const ErevK = RTF * Math.log((p.Ko + p.rNaK * p.Nao) / (p.Ki + p.rNaK * p.Nai));
    const PoK = s.n ** 4;
    const PoNa = (1 - s.B) * ((1 - p.ni) * s.m ** 3 * s.h + p.ni * s.m ** 3);
    const iK = p.gamK * (s.Vm - ErevK) / 1000, iNa = p.gamNa * (s.Vm - ENa) / 1000; // pS·mV = fA → pA
    return { EK, ENa, ErevK, PoK, PoNa, iK, iNa, IK: p.NK * PoK * iK, INa: p.NNa * PoNa * iNa };
  }
  function rnd(s) { s.seed = (s.seed * 16807) % 2147483647; return s.seed / 2147483647; }
  function step(s, p, dt) {
    const Vcmd = cmd(s, p);
    const r = rates(s.Vm);
    s.m += dt * (r.am * (1 - s.m) - r.bm * s.m); s.h += dt * (r.ah * (1 - s.h) - r.bh * s.h); s.n += dt * (r.an * (1 - s.n) - r.bn * s.n);
    s.Vm += (Vcmd - s.Vm) * Math.min(1, dt * 20);
    // лидокаин: свързва се с отворени и инактивирани канали (отвътре), отделя се с τ = 1/koff
    const a = s.m ** 3 * s.h + (1 - s.h);
    s.B += dt * (p.kon * p.lido * a * (1 - s.B) - p.koff * s.B);
    s.B = Math.min(1, Math.max(0, s.B));
    // пикова Na⁺ стойност в текущия импулс и блок точно преди импулса
    const pulse = p.f > 0 && Vcmd === p.Vc;
    const c = chan(s, p);
    if (pulse && !s.inPulse) { s.Bpre = s.B; s.pkRun = 0; }
    if (pulse) s.pkRun = Math.min(s.pkRun, c.INa);
    if (!pulse && s.inPulse) s.INaPk = s.pkRun;
    s.inPulse = pulse ? 1 : 0;
    // един канал (телеграфен сигнал): затваря се с 1/τo, отваря се така, че равновесната заетост = Po
    const Po = Math.min(0.999, Math.max(0, p.kind === "Na" ? c.PoNa : c.PoK));
    const tauO = p.kind === "Na" ? p.tauONa : p.tauOK, kc = 1 / tauO, ko = kc * Po / (1 - Po);
    const u = rnd(s);
    if (s.o1) { if (u < kc * dt) s.o1 = 0; } else if (u < ko * dt) s.o1 = 1;
    s.fo += (s.o1 - s.fo) * dt / 500; // плъзгаща се средна (τ = 500 ms)
    s.t += dt;
    return s;
  }
  function derived(s, p) {
    const c = chan(s, p), K = p.kind !== "Na";
    const i = K ? c.iK : c.iNa, Po = K ? c.PoK : c.PoNa, N = K ? p.NK : p.NNa;
    return Object.assign(c, {
      i, Po, N, I: N * Po * i, Erev: K ? c.ErevK : c.ENa, DF: s.Vm - (K ? c.ErevK : c.ENa),
      i1: s.o1 * i, ionsPerS: Math.abs(i) * 1e-12 / QE, Nopen: N * Po,
      m3: s.m ** 3, mh: s.m ** 3 * s.h, n4: s.n ** 4, s4: K ? s.n : s.m, ball: 1 - s.h,
      block: s.B, avail: s.h * (1 - s.B), availPre: inf(p.Vh).h * (1 - s.Bpre), selKNa: 1 / p.rNaK
    });
  }
  const M = { params0, init, step, derived, inf, cmd, chan };
  (window.__M = window.__M || {})[ID] = M;
  if (typeof document === "undefined" || typeof zRegister !== "function") return;   // Node: само моделът

// ====================== БРАУЗЪР ======================
const T_=x=>(window.T?window.T(x):x),EN=(window.__EN=window.__EN||{}),L=(bg,en)=>{if(en)EN[bg]=en;return bg};
const f=(v,d)=>(Number.isFinite(v)?(typeof fmt==="function"?fmt(v,d):v.toFixed(d)):"—").replace("-","−");
const sg=(v,d)=>(v>0&&+v.toFixed(d)!==0?"+":"")+f(v,d);                 // със знак: +0,94, −94
const cl=(v,a,b)=>Math.max(a,Math.min(b,v));
const COL={na:"#f76707",k:"#7950f2"};                                   // както в 3D (spec.colors): Na⁺, K⁺
const DT=0.01,NB=1024,FF=3000;                                          // стъпка на модела (ms), дължина на записа, бързи стъпки на кадър
// протоколи, които изгледът пуска сам според етапа на 3D, докато е избран пресетът „Норма“ (индекс на етапа → параметри)
const KP={f:10,tP:30},NAVP={kind:"Na",Vc:-20,f:1,tP:5},AUTO={1:KP,5:KP,6:NAVP,7:KP};

// ---------- СЪСТОЯНИЕ: единственият източник за 3D и 2D ----------
// S.p = параметрите; S.s = състоянието на модела в момента. Времето го движи advance() по-долу; 3D само чете getState().
const S=(window.__S=window.__S||{})[ID]={p:M.params0(),s:null,pre:"norm"};
S.s=M.init(S.p);
const mkBuf=()=>({x:new Float32Array(NB),v:new Float32Array(NB),i:new Float32Array(NB),I:new Float32Array(NB),n:0,lo:0,hi:0});
// R = записът на осцилоскопа: текущото преминаване (cur) и предишното (prev), пиковете по импулси и I–V кривата
const R={auto:-1,w:null,d:null,cur:mkBuf(),prev:mkBuf(),inw:1,acc:0,t0:0,cnt:0,ds:1,x:0,pk:[],iv:null,ivKey:"",est:0,dirty:1};
function fixP(p){if(p.f>0)p.tP=Math.min(p.tP,Math.max(1,Math.floor(1000/p.f-5)))}
// прозорец на записа: при импулси — от 2 ms преди импулса до няколко ms след него (забавено); между импулсите времето се превърта
function win(p){
  if(p.f>0){const T=1000/p.f,pre=2,post=cl(T-p.tP-pre-1,1,p.kind==="Na"?8:12);return {T,pre,len:pre+p.tP+post,real:p.f>=5?1.1:3.2}}
  return {T:0,pre:0,len:p.kind==="Na"?40:100,real:4};
}
function sweep0(){const w=R.w=win(S.p);R.cur.n=R.prev.n=0;R.cur.lo=R.cur.hi=R.prev.lo=R.prev.hi=0;R.t0=S.s.t;R.inw=1;R.acc=0;R.cnt=0;R.x=0;R.pk.length=0;
  R.ds=Math.max(1,Math.ceil(w.len/DT/900));R.dirty=1}
// ново начало (пресет): равновесие при задържащия потенциал; записът тръгва от началото на прозореца
function reset(){fixP(S.p);S.s=M.init(S.p);const w=win(S.p);if(w.T)S.s.t=w.T-w.pre;sweep0();live()}
function newSweep(){const b=R.prev;R.prev=R.cur;R.cur=b;b.n=0;b.lo=b.hi=0}
function live(){const s=S.s,p=S.p,d=R.d=M.derived(s,p),w=R.w;
  d.Vcmd=M.cmd(s,p);d.ph=w.T?R.x-w.pre:NaN;d.slow=w.len/w.real;d.auto=R.auto;return d}   // допълнения за 3D: команда, ms от началото на импулса, скорост
function rec(x){const b=R.cur,k=b.n;if(k>=NB)return;const d=M.derived(S.s,S.p);b.x[k]=x;b.v[k]=S.s.Vm;b.i[k]=d.i1;b.I[k]=d.I;if(d.I<b.lo)b.lo=d.I;if(d.I>b.hi)b.hi=d.I;b.n=k+1}
// dtr = реални секунди. В прозореца моделът върви забавено (w.len ms за w.real s); извън него — до FF стъпки на кадър.
function advance(dtr){
  const p=S.p,s=S.s,w=R.w;let bud=R.acc+dtr*w.len/w.real,ff=FF,x=0;
  for(;;){
    let inw=true;
    if(w.T){x=s.t+w.pre;x-=Math.floor(x/w.T)*w.T;inw=x<w.len;if(inw&&!R.inw)newSweep()}
    else{x=s.t-R.t0;if(x>=w.len){R.t0=s.t;x=0;newSweep()}}
    R.inw=inw?1:0;
    if(inw){if(bud<DT)break;bud-=DT}else if(ff--<=0)break;
    const was=s.inPulse;
    M.step(s,p,DT);
    if(was&&!s.inPulse){R.pk.push(s.INaPk,s.Bpre);if(R.pk.length>40)R.pk.splice(0,2)}
    if(inw&&++R.cnt%R.ds===0)rec(x+DT);
  }
  R.acc=R.inw?Math.min(bud,DT):0;R.x=x;live();
}
// I–V: K⁺ и Na⁺ без импулси — в равновесие; Na⁺ с импулси — пикът след скок от задържащия потенциал
function ivCalc(){
  const p=S.p,Na=p.kind==="Na",pk=Na&&p.f>0,key=[p.kind,pk?p.Vh:"",p.Ko,p.Ki,p.Nao,p.Nai,p.rNaK,p.gamK,p.gamNa,p.NK,p.NNa,p.lido,p.ni].join("|");
  if(key!==R.ivKey){
    const c=M.chan({Vm:0,m:0,h:0,n:0,B:0},p),E=Na?c.ENa:c.ErevK,gam=Na?p.gamNa:p.gamK,N=Na?p.NNa:p.NK,V=[],I=[];let lo=0,hi=0;
    for(let v=-110;v<=80;v+=5){let Po;
      if(!Na)Po=Math.pow(M.inf(v).n,4);
      else if(!pk){const g=M.inf(v),m3=g.m*g.m*g.m,a=m3*g.h+(1-g.h),kb=p.kon*p.lido*a,B=p.lido>0?kb/(kb+p.koff):0;Po=(1-B)*((1-p.ni)*m3*g.h+p.ni*m3)}
      else{const q=Object.assign({},p,{Vc:v,f:1,tP:8}),s=M.init(q);Po=0;for(let k=0;k<400;k++){M.step(s,q,0.02);const m3=s.m*s.m*s.m,po=(1-s.B)*((1-q.ni)*m3*s.h+q.ni*m3);if(po>Po)Po=po}}
      const y=N*Po*gam*(v-E)/1000;V.push(v);I.push(y);if(y<lo)lo=y;if(y>hi)hi=y}
    R.iv={V,I,lo,hi,E,gam,N,Na,pk};R.ivKey=key;R.dirty=1;
  }
  const iv=R.iv,u=cl((p.Vc+110)/5,0,iv.V.length-1),k=Math.min(iv.V.length-2,Math.floor(u));R.est=iv.I[k]+(iv.I[k+1]-iv.I[k])*(u-k);
  return iv;
}

const PRE={
 norm:{n:L("Нормален K⁺ канал","Normal K⁺ channel"),set:{},info:L("Един K⁺ канал (Kv) при постоянни 0 mV. Записът е на стъпала: 0 pA, когато каналът е затворен, и i = γ(Vm − E) ≈ +0,94 pA, когато е отворен. Отворен е ≈ 68 % от времето (Po = n⁴). Хиляда такива канала дават плавния ток I = N·Po·i ≈ 640 pA.","One K⁺ channel (Kv) at a constant 0 mV. The record is made of steps: 0 pA when the channel is closed and i = γ(Vm − E) ≈ +0.94 pA when it is open. It is open ≈ 68 % of the time (Po = n⁴). A thousand such channels give the smooth current I = N·Po·i ≈ 640 pA.")},
 nav:{n:L("Na⁺ импулс","Na⁺ pulse"),set:NAVP,info:L("Na⁺ канал, импулс от −90 до −20 mV за 5 ms. Каналите се отварят за ≈ 1 ms (Po ≈ 0,24, i ≈ −1,2 pA навътре) и се инактивират сами, въпреки че деполяризацията продължава. Единичният канал се отваря за кратко в началото на импулса, а в някои записи изобщо не се отваря.","Na⁺ channel, a pulse from −90 to −20 mV for 5 ms. The channels open within ≈ 1 ms (Po ≈ 0.24, i ≈ −1.2 pA inward) and inactivate by themselves although the depolarisation continues. The single channel opens briefly at the start of the pulse, and in some sweeps it does not open at all.")},
 nonsel:{n:L("Филтър без селективност","Non-selective filter"),set:{rNaK:1},info:L("Филтърът пропуска Na⁺ колкото K⁺ (P<sub>Na</sub> = P<sub>K</sub>). Реверсионният потенциал се измества от −94 до ≈ −1 mV. При 0 mV каналът е отворен както преди (Po ≈ 0,68), но движеща сила няма и токът изчезва. Премести командния потенциал, за да видиш тока в двете посоки.","The filter passes Na⁺ as easily as K⁺ (P<sub>Na</sub> = P<sub>K</sub>). The reversal potential shifts from −94 to ≈ −1 mV. At 0 mV the channel is open as before (Po ≈ 0.68), but there is no driving force and the current disappears. Move the command potential to see the current in both directions.")},
 lido:{n:L("Лидокаин при 10 Hz","Lidocaine at 10 Hz"),set:{kind:"Na",Vc:0,f:10,tP:5,lido:1},info:L("Лидокаин и импулси до 0 mV с честота 10 Hz. Лекарството се свързва отвътре с отворените и инактивираните канали и се отделя с τ ≈ 300 ms. За 100 ms между импулсите излиза само част от него. Блокът расте от ≈ 9 до ≈ 33 %, а пикът пада до ≈ −240 pA (без лидокаин: ≈ −360 pA). При 1 Hz блокът остава ≈ 9 %.","Lidocaine and pulses to 0 mV at 10 Hz. The drug binds from inside to open and inactivated channels and dissociates with τ ≈ 300 ms. In the 100 ms between pulses only part of it leaves. The block grows from ≈ 9 to ≈ 33 % and the peak falls to ≈ −240 pA (without lidocaine: ≈ −360 pA). At 1 Hz the block stays ≈ 9 %.")},
 hyperpp:{n:L("Дефектна инактивация (HyperPP)","Defective inactivation (HyperPP)"),set:{kind:"Na",Vc:-30,ni:0.05,Ko:7},info:L("Хиперкалиемична периодична парализа: 5 % от Na⁺ каналите са без бърза инактивация, [K⁺] е 7 mmol/L, Vm е −30 mV. Нормално тук тече малък „прозоречен“ ток (≈ −10 pA, Po ≈ 0,008). Дефектните канали го вдигат до ≈ −37 pA (Po ≈ 0,027). В мускула този постоянен ток държи мембраната деполяризирана, здравите канали остават инактивирани и настъпва парализа.","Hyperkalaemic periodic paralysis: 5 % of the Na⁺ channels lack fast inactivation, [K⁺] is 7 mmol/L and Vm is −30 mV. Normally a small “window” current flows here (≈ −10 pA, Po ≈ 0.008). The defective channels raise it to ≈ −37 pA (Po ≈ 0.027). In muscle this steady current keeps the membrane depolarised, the healthy channels stay inactivated and paralysis follows.")}
};
const INFO={
 kp:L("Импулс от −90 до 0 mV за 30 ms. Na⁺ каналът се отваря за ≈ 0,7 ms и се инактивира. K⁺ каналът се отваря бавно (n⁴ ≈ 0,5 след 4 ms), защото трябва да се вдигнат и четирите S4 сензора, и се затваря след края на импулса.","A pulse from −90 to 0 mV for 30 ms. The Na⁺ channel opens within ≈ 0.7 ms and inactivates. The K⁺ channel opens slowly (n⁴ ≈ 0.5 after 4 ms) because all four S4 sensors must move up, and it closes after the end of the pulse."),
 kClosed:L("При този потенциал K⁺ каналът е почти винаги затворен: S4 сензорите са долу и Po ≈ 0.","At this potential the K⁺ channel is almost always closed: the S4 sensors are down and Po ≈ 0."),
 kOpen:L("Деполяризацията увеличава Po (по-често отворен) и движещата сила (по-високо стъпало), но не и проводимостта γ на отворената пора.","Depolarisation raises Po (open more often) and the driving force (a higher step), but not the conductance γ of the open pore."),
 kPulse:L("K⁺ каналът се отваря със закъснение след началото на импулса и се затваря след края му: n е бавна врата.","The K⁺ channel opens with a delay after the start of the pulse and closes after its end: n is a slow gate."),
 naInact:L("Na⁺ каналите са инактивирани: при трайна деполяризация капачето h стои затворено. Дай импулси (честота над 0), за да ги видиш да се отварят.","The Na⁺ channels are inactivated: with sustained depolarisation the h lid stays closed. Give pulses (frequency above 0) to see them open."),
 naRest:L("Na⁺ каналите са затворени, но готови: m е долу, а h е отворена. Дай импулси, за да ги отвориш.","The Na⁺ channels are closed but available: m is down and h is open. Give pulses to open them."),
 naPulse:L("Всеки импулс отваря Na⁺ каналите за ≈ 1 ms, после h ги инактивира. Между импулсите h се възстановява.","Each pulse opens the Na⁺ channels for ≈ 1 ms, then h inactivates them. Between pulses h recovers."),
 rev:L("Vm е до реверсионния потенциал: каналите се отварят, но нетният ток е ≈ 0, защото химичната и електричната сила се уравновесяват.","Vm is at the reversal potential: the channels open, but the net current is ≈ 0 because the chemical and the electrical force balance."),
 nonsel:L("Филтърът е загубил селективност: Na⁺ минава през K⁺ канала и реверсионният потенциал се измества към 0 mV.","The filter has lost its selectivity: Na⁺ passes through the K⁺ channel and the reversal potential shifts towards 0 mV."),
 lidoUse:L("Лидокаин при висока честота: блокът се натрупва от импулс на импулс (зависим от употребата).","Lidocaine at a high rate: the block accumulates from pulse to pulse (use-dependent)."),
 lidoLow:L("Лидокаин при редки импулси: между тях лекарството се отделя и блокът остава малък.","Lidocaine with infrequent pulses: the drug dissociates between them and the block stays small."),
 lidoK:L("Лидокаинът действа на Na⁺ канала. Избери Na⁺ канала, за да видиш блока.","Lidocaine acts on the Na⁺ channel. Select the Na⁺ channel to see the block."),
 ni:L("Част от Na⁺ каналите не се инактивират и дават постоянен (персистиращ) ток.","Some Na⁺ channels do not inactivate and give a steady (persistent) current."),
 hiK:L("Високо [K⁺] отвън: E<sub>K</sub> е по-малко отрицателен и движещата сила за K⁺ намалява.","High [K⁺] outside: E<sub>K</sub> is less negative and the driving force for K⁺ falls."),
 loK:L("Ниско [K⁺] отвън: E<sub>K</sub> е по-отрицателен и движещата сила за K⁺ расте.","Low [K⁺] outside: E<sub>K</sub> is more negative and the driving force for K⁺ rises.")
};
const TX={
 cmd:L("Команда (voltage clamp)","Command (voltage clamp)"),one:L("Един канал","One channel"),open:L("отворен","open"),shut:L("затворен","closed"),
 all:L("Всички канали, pA","All channels, pA"),pk:L("Пик на INa във всеки импулс, pA","INa peak in each pulse, pA"),blk:L("блок преди импулса","block before the pulse"),
 iv1:L("Един отворен канал: i, pA","One open channel: i, pA"),ivSS:L("Всички канали в равновесие: I, pA","All channels at steady state: I, pA"),ivPk:L("Всички канали, пик след импулса: I, pA","All channels, peak after the pulse: I, pA"),
 now:L("сега","now")
};

// ---------- 2D № 1: запис под voltage clamp — команда, един канал (стъпала), всички канали (I = N·Po·i), пикове по импулси ----------
const showPk=p=>p.f>0&&p.kind==="Na";
function lay(W,p){
  const nar=W<520,ml=nar?40:48,o={nar,ml,x0:ml,w:W-ml-10};let y=4;
  o.yV=y+18;o.hV=30;y=o.yV+o.hV+12;
  o.y1=y+18;o.h1=nar?72:86;y=o.y1+o.h1+10;
  o.yE=y+17;y=o.yE+12;
  o.y2=y+18;o.h2=nar?100:120;y=o.y2+o.h2;
  o.yX=y;y+=24;
  if(showPk(p)){o.y3=y+22;o.h3=46;y=o.y3+o.h3+18}
  o.H=y+2;return o;
}
const nice=v=>{const a=Math.abs(v);return a>=100?f(v,0):a>=10?f(v,0):a>=1?f(v,1):f(v,2)};
function drawRec(g,W,G){
  const p=S.p,s=S.s,d=R.d,w=R.w,ink=css("--ink"),mu=css("--muted"),ln=css("--line"),chip=css("--chip");
  const Na=p.kind==="Na",col=Na?COL.na:COL.k,xr=G.x0+G.w,X=x=>G.x0+x/w.len*G.w;
  const row=(y,h)=>{g.fillStyle=chip;g.fillRect(G.x0,y,G.w,h)};
  const xc=R.cur.n?R.cur.x[R.cur.n-1]+w.len*0.02:-1;   // предишният запис се вижда само вдясно от курсора (като на осцилоскоп)
  const trace=(b,arr,Y,stp,xmin)=>{g.beginPath();let py=0,on=0;for(let k=0;k<b.n;k++){if(b.x[k]<xmin)continue;const x=X(b.x[k]),y=Y(arr[k]);if(!on){g.moveTo(x,y);on=1}else{if(stp)g.lineTo(x,py);g.lineTo(x,y)}py=y}};
  const clip=(y,h,fn)=>{g.save();g.beginPath();g.rect(G.x0,y-1,G.w,h+2);g.clip();fn();g.restore()};
  const zero=y=>{g.strokeStyle=mu;g.globalAlpha=0.55;g.lineWidth=1;g.setLineDash([3,3]);g.beginPath();g.moveTo(G.x0,y);g.lineTo(xr,y);g.stroke();g.setLineDash([]);g.globalAlpha=1};
  row(G.yV,G.hV);row(G.y1,G.h1);row(G.y2,G.h2);
  // импулсът като лента през трите записа
  if(w.T){g.fillStyle=ink;g.globalAlpha=0.06;const a=X(w.pre),b=X(w.pre+p.tP);[[G.yV,G.hV],[G.y1,G.h1],[G.y2,G.h2]].forEach(q=>g.fillRect(a,q[0],b-a,q[1]));g.globalAlpha=1}
  // 1) команда
  const Yv=v=>G.yV+3+(80-cl(v,-110,80))/190*(G.hV-6);
  Z.T(g,G.x0,G.yV-6,T_(TX.cmd)+": Vm "+sg(s.Vm,0)+" mV",{a:"left",fs:12,w:700,c:ink});
  Z.T(g,G.ml-6,G.yV+10,"mV",{a:"right",fs:11,c:mu});
  clip(G.yV,G.hV,()=>{g.lineJoin="round";g.lineWidth=1.4;g.strokeStyle=ink;g.globalAlpha=0.22;trace(R.prev,R.prev.v,Yv,true,xc);g.stroke();g.globalAlpha=1;g.lineWidth=2.2;trace(R.cur,R.cur.v,Yv,true,-1);g.stroke()});
  // 2) един канал: стъпала между 0 и i
  const c=M.chan({Vm:p.Vc,m:0,h:0,n:0,B:0},p),iRef=Na?c.iNa:c.iK,a1=Math.max(0.2,Math.abs(iRef))*1.3,lo1=iRef<0?-a1:-a1*0.12,hi1=iRef<0?a1*0.12:a1;
  const Y1=v=>G.y1+(hi1-cl(v,lo1*3,hi1*3))/(hi1-lo1)*G.h1;
  Z.T(g,G.x0,G.y1-6,T_(TX.one)+(G.nar?"":" (patch clamp)")+": 0 / i = "+sg(iRef,2)+" pA",{a:"left",fs:12,w:700,c:col});
  Z.T(g,xr,G.y1-6,T_(s.o1?TX.open:TX.shut),{a:"right",fs:12,w:700,c:s.o1?col:mu});
  Z.T(g,G.ml-6,Y1(0)+4,"0",{a:"right",fs:11,c:mu});if(Math.abs(iRef)>0.12)Z.T(g,G.ml-6,Y1(iRef)+4,f(iRef,2),{a:"right",fs:11,c:mu});
  zero(Y1(0));if(Math.abs(iRef)>0.12){g.strokeStyle=col;g.globalAlpha=0.35;g.lineWidth=1;g.setLineDash([2,4]);g.beginPath();g.moveTo(G.x0,Y1(iRef));g.lineTo(xr,Y1(iRef));g.stroke();g.setLineDash([]);g.globalAlpha=1}
  clip(G.y1,G.h1,()=>{g.lineJoin="miter";g.strokeStyle=col;g.lineWidth=1.2;g.globalAlpha=0.22;trace(R.prev,R.prev.i,Y1,true,xc);g.stroke();g.globalAlpha=1;g.lineWidth=2;trace(R.cur,R.cur.i,Y1,true,-1);g.stroke()});
  // котва: I = N · Po · i с живите числа
  let eq="I = N · Po · i = "+f(d.N,0)+" × "+f(d.Po,d.Po<0.1?3:2)+" × "+(G.nar?f(d.i,2):"("+sg(d.i,2)+" pA)")+" = "+sg(d.I,Math.abs(d.I)<10?1:0)+" pA",fs=G.nar?12.5:14;
  g.font=RFONT(fs,700);if(g.measureText(eq).width>W-10)fs=11;
  Z.T(g,W/2,G.yE,eq,{fs,w:700,c:ink});
  // 3) всички канали
  let lo=Math.min(0,R.est,R.cur.lo,R.prev.lo),hi=Math.max(0,R.est,R.cur.hi,R.prev.hi);const sp=Math.max(hi-lo,0.5);lo-=lo<0?sp*0.1:sp*0.04;hi+=hi>0?sp*0.1:sp*0.04;
  const Y2=v=>G.y2+(hi-cl(v,lo,hi))/(hi-lo)*G.h2;
  Z.T(g,G.x0,G.y2-6,T_(TX.all)+": I = "+sg(d.I,Math.abs(d.I)<10?1:0),{a:"left",fs:12,w:700,c:col});
  Z.T(g,G.ml-6,Y2(0)+4,"0",{a:"right",fs:11,c:mu});
  const ext=Math.abs(lo)>Math.abs(hi)?Math.min(R.est,R.cur.lo,R.prev.lo):Math.max(R.est,R.cur.hi,R.prev.hi);
  if(Math.abs(Y2(ext)-Y2(0))>16)Z.T(g,G.ml-6,Y2(ext)+4,nice(ext),{a:"right",fs:11,c:mu});
  zero(Y2(0));
  clip(G.y2,G.h2,()=>{g.lineJoin="round";g.strokeStyle=col;g.lineWidth=1.3;g.globalAlpha=0.22;trace(R.prev,R.prev.I,Y2,false,xc);g.stroke();g.globalAlpha=1;
    const b=R.cur;if(b.n>1){trace(b,b.I,Y2,false,-1);g.lineWidth=2.4;g.stroke();g.lineTo(X(b.x[b.n-1]),Y2(0));g.lineTo(X(b.x[0]),Y2(0));g.closePath();g.globalAlpha=0.14;g.fillStyle=col;g.fill();g.globalAlpha=1}});
  // курсор
  const b=R.cur;if(b.n){const cx=X(b.x[b.n-1]);g.strokeStyle=ink;g.globalAlpha=0.4;g.lineWidth=1;g.beginPath();g.moveTo(cx,G.yV);g.lineTo(cx,G.yX);g.stroke();g.globalAlpha=1;
    g.beginPath();g.arc(cx,Y2(b.I[b.n-1]),4.5,0,7);g.fillStyle=col;g.fill();g.strokeStyle=css("--panel");g.lineWidth=1.5;g.stroke()}
  // ос на времето (при импулси 0 = началото на импулса)
  const stp=[1,2,5,10,20,25,50].find(q=>w.len/q<=(G.nar?6:9))||50,t0=-w.pre;
  for(let t=Math.ceil(t0/stp)*stp;t<=w.len-w.pre+1e-6;t+=stp){const x=X(t+w.pre);g.strokeStyle=ln;g.lineWidth=1;g.beginPath();g.moveTo(x,G.yX);g.lineTo(x,G.yX+4);g.stroke();if(x<xr-26)Z.T(g,x,G.yX+16,String(t).replace("-","−"),{fs:11,c:mu})}
  Z.T(g,W-2,G.yX+16,"ms",{a:"right",fs:11,c:mu});
  // 4) пикове по импулси (Na⁺ канал с импулси): тук се вижда блокът, зависим от употребата
  if(G.y3){const n=R.pk.length/2,slot=G.w/20,ref=Math.max(1,Math.abs(R.est),...R.pk.filter((_,k)=>!(k&1)).map(Math.abs)),yb=G.y3+G.h3;
    Z.T(g,G.x0,G.y3-8,T_(TX.pk),{a:"left",fs:12,w:700,c:col});
    if(p.lido>0)Z.T(g,xr,G.y3-8,T_(TX.blk)+" "+f(s.Bpre*100,0)+" %",{a:"right",fs:12,w:700,c:mu});
    g.strokeStyle=ln;g.lineWidth=1;g.beginPath();g.moveTo(G.x0,yb);g.lineTo(xr,yb);g.stroke();
    for(let k=0;k<n;k++){const v=R.pk[2*k],h=Math.abs(v)/ref*G.h3,x=G.x0+k*slot+2;g.fillStyle=col;g.globalAlpha=k===n-1?1:0.55;g.fillRect(x,yb-h,Math.max(3,slot-4),h);g.globalAlpha=1;
      if(k===0||k===n-1)Z.T(g,cl(x+slot/2-2,G.x0+14,xr-14),yb+13,f(v,0),{fs:11,c:mu})}
  }
}
// ---------- 2D № 2: I–V крива — един отворен канал (права през E_rev) и всички канали (N·Po·i) ----------
function drawIV(g,W,H){
  const p=S.p,d=R.d,iv=R.iv,ink=css("--ink"),mu=css("--muted"),ln=css("--line"),chip=css("--chip"),pan=css("--panel"),col=iv.Na?COL.na:COL.k;
  const nar=W<520,ml=nar?40:48,gap=nar?0:28,pw=nar?W-ml-10:(W-gap)/2-ml-6,ph=nar?150:H-58;
  const panel=(x0,y0,title,lo,hi,curve,yNow,lab)=>{
    const sp=Math.max(hi-lo,1e-3);lo-=sp*0.08;hi+=sp*0.08;
    const X=v=>x0+(v+110)/190*pw,Y=v=>y0+(hi-cl(v,lo,hi))/(hi-lo)*ph;
    Z.T(g,x0,y0-7,title,{a:"left",fs:12,w:700,c:col});
    g.fillStyle=chip;g.fillRect(x0,y0,pw,ph);
    g.strokeStyle=mu;g.globalAlpha=0.55;g.lineWidth=1;g.beginPath();g.moveTo(x0,Y(0));g.lineTo(x0+pw,Y(0));g.moveTo(X(0),y0);g.lineTo(X(0),y0+ph);g.stroke();g.globalAlpha=1;
    [-100,-50,0,50].forEach(v=>{g.strokeStyle=ln;g.beginPath();g.moveTo(X(v),y0+ph);g.lineTo(X(v),y0+ph+4);g.stroke();Z.T(g,X(v),y0+ph+16,(v>0?"+":"")+String(v).replace("-","−"),{fs:11,c:mu})});
    Z.T(g,x0+pw,y0+ph+30,"Vm, mV",{a:"right",fs:11,c:mu});
    Z.T(g,x0-6,Y(0)+4,"0",{a:"right",fs:11,c:mu});
    const e=Math.abs(lab[0])>Math.abs(lab[1])?lab[0]:lab[1];if(Math.abs(Y(e)-Y(0))>16)Z.T(g,x0-6,Y(e)+4,nice(e),{a:"right",fs:11,c:mu});
    g.save();g.beginPath();g.rect(x0,y0,pw,ph);g.clip();
    g.beginPath();curve.forEach((q,k)=>{if(k)g.lineTo(X(q[0]),Y(q[1]));else g.moveTo(X(q[0]),Y(q[1]))});g.strokeStyle=col;g.lineWidth=2.4;g.lineJoin="round";g.stroke();
    // реверсионният потенциал: там токът сменя посоката
    g.strokeStyle=ink;g.globalAlpha=0.5;g.setLineDash([3,3]);g.beginPath();g.moveTo(X(iv.E),y0);g.lineTo(X(iv.E),y0+ph);g.stroke();g.setLineDash([]);g.globalAlpha=1;
    g.restore();
    const ex=X(cl(iv.E,-110,80)),right=ex<x0+pw*0.6;
    Z.T(g,ex+(right?5:-5),Y(0)<y0+ph/2?y0+ph-6:y0+13,(iv.Na?"ENa ":"Erev ")+sg(iv.E,0),{a:right?"left":"right",fs:11,w:700,c:ink});
    const x=X(cl(S.s.Vm,-110,80)),y=Y(yNow);g.beginPath();g.arc(x,y,5.5,0,7);g.fillStyle=col;g.fill();g.strokeStyle=pan;g.lineWidth=2;g.stroke();
  };
  const i0=iv.gam*(-110-iv.E)/1000,i1=iv.gam*(80-iv.E)/1000;
  panel(ml,22,T_(TX.iv1),Math.min(0,i0),Math.max(0,i1),[[-110,i0],[80,i1]],d.i,[i0,i1]);
  panel(nar?ml:(W+gap)/2+ml,nar?22+ph+46:22,T_(iv.pk?TX.ivPk:TX.ivSS),iv.lo,iv.hi,iv.V.map((v,k)=>[v,iv.I[k]]),d.I,[iv.lo,iv.hi]);
}

function statsHT(){
  const p=S.p,s=S.s,d=R.d,Na=p.kind==="Na";
  const a=[["Vm, mV",sg(s.Vm,0)],
    [Na?"E<sub>Na</sub>, mV":T_("E<sub>rev</sub>, mV"),sg(d.Erev,0)],
    [T_(L("Движеща сила, mV","Driving force, mV")),sg(d.DF,0)],
    [T_(L("Po (дял отворени)","Po (fraction open)")),f(d.Po,d.Po<0.1?3:2)],
    [T_(L("Един канал i, pA","One channel i, pA")),sg(d.i,2)],
    [T_(L("Отворени N·Po","Open N·Po")),f(d.Nopen,d.Nopen<10?1:0)],
    [T_(L("Общ ток I, pA","Total current I, pA")),sg(d.I,Math.abs(d.I)<10?1:0)],
    [T_(L("Йони/s през канал","Ions/s per channel")),f(d.ionsPerS/1e6,1)+" "+T_(L("млн","M"))]];
  if(!Na)a.push([T_(L("K⁺ : Na⁺ (филтър)","K⁺ : Na⁺ (filter)")),f(d.selKNa,d.selKNa<10?1:0)+" : 1"]);
  if(!(p.f>0))a.push([T_(L("Време отворен, %","Time open, %")),f(s.fo*100,0)]);
  if(Na)a.push([T_(L("Готови канали, %","Available, %")),f(d.avail*100,0)]);
  if(Na&&p.f>0)a.push([T_(L("Пик на I<sub>Na</sub>, pA","I<sub>Na</sub> peak, pA")),R.pk.length?f(R.pk[R.pk.length-2],0):"—"]);
  if(p.lido>0)a.push([T_(L("Блок (лидокаин), %","Block (lidocaine), %")),f(s.B*100,0)]);
  return statsHTML(a);
}
function noteHT(){
  const p=S.p,Na=p.kind==="Na";
  if(S.pre==="norm"&&AUTO[R.auto])return T_(AUTO[R.auto]===KP?INFO.kp:PRE.nav.info);
  if(S.pre&&PRE[S.pre])return T_(PRE[S.pre].info);
  const a=[],c=M.chan({Vm:p.Vc,m:0,h:0,n:0,B:0},p),g=M.inf(p.Vc),ns=!Na&&p.rNaK>0.1;
  if(Na)a.push(p.f>0?(Math.abs(p.Vc-c.ENa)<5?INFO.rev:INFO.naPulse):g.h<0.3?INFO.naInact:INFO.naRest);
  else a.push(Math.abs(p.Vc-c.ErevK)<5?INFO.rev:ns?INFO.nonsel:p.f>0?INFO.kPulse:Math.pow(g.n,4)<0.01?INFO.kClosed:INFO.kOpen);
  if(p.lido>0)a.push(!Na?INFO.lidoK:p.f>=5?INFO.lidoUse:INFO.lidoLow);
  else if(Na&&p.ni>0)a.push(INFO.ni);
  else if(ns&&a[0]!==INFO.nonsel)a.push(INFO.nonsel);
  else if(!Na&&p.Ko>5.5)a.push(INFO.hiK);else if(!Na&&p.Ko<3.5)a.push(INFO.loK);
  return a.slice(0,2).map(x=>T_(x)).join(" ");
}

/*GEN:BEGIN*/
const tests=[
 {q:L("В K⁺ канала кое определя <b>какъв</b> йон минава и кое — <b>кога</b> пората е отворена?","In a K⁺ channel, what decides <b>which</b> ion passes and what decides <b>when</b> the pore is open?"),
  opts:[L("Вратата определя йона, а филтърът — момента на отваряне","The gate decides the ion, and the filter the moment of opening"),L("Филтърът — йона; вратата долу — кога","The filter decides the ion; the gate below decides when"),L("Само S4 сензорът определя и йона, и момента","The S4 sensor alone decides both the ion and the moment"),L("Липидите около пората определят кой йон минава","The lipids around the pore decide which ion passes")],a:1,lvl:"R",stg:2,
  why:[L("Обратно е: филтърът е горе и не се движи при отваряне; вратата е на долния край на S6.","It is the other way round: the filter is at the top and does not move on opening; the gate is at the lower end of S6."),
   L("Филтърът TVGYG избира K⁺; кръстосаните S6 долу се отварят и затварят.","The TVGYG filter selects K⁺; the crossed S6 helices below open and close."),
   L("S4 само задвижва вратата; KcsA изобщо няма S4, а пак е селективен.","S4 only drives the gate; KcsA has no S4 at all and is still selective."),
   L("Липидите не облицоват пората; йонът минава през белтъка.","The lipids do not line the pore; the ion passes through the protein.")],
  expl:L("Филтърът и вратата са две отделни части: филтърът е тесен и неподвижен, а вратата (кръстосаните S6) се огъва при глицинова става (Doyle 1998; Guyton гл. 4).","The filter and the gate are two separate parts: the filter is narrow and fixed, while the gate (the crossed S6 helices) bends at a glycine hinge (Doyle 1998; Guyton ch. 4).")},
 {q:L("Кое е волтаж-сензорът на Kv и Nav каналите?","Which part is the voltage sensor of Kv and Nav channels?"),
  opts:[L("Селективният филтър TVGYG в горната част на пората","The TVGYG selectivity filter in the upper part of the pore"),L("S6 спиралата с глициновата „става“ на вратата","The S6 helix with the glycine “hinge” of the gate"),L("Спомагателната β-субединица на канала","The auxiliary β subunit of the channel"),L("S4 с положителни аргинини","S4 with its positive arginines")],a:3,lvl:"R",stg:6,
  why:[L("Филтърът избира йона; не носи заряд, който да се движи в полето.","The filter selects the ion; it carries no charge that could move in the field."),
   L("S6 е вратата — тя се отваря, но не усеща напрежението.","S6 is the gate: it opens, but it does not sense the voltage."),
   L("β-субединиците модулират, но каналът работи и без тях.","The β subunits modulate, but the channel works without them too."),
   L("Аргинините/лизините на всяка трета позиция на S4 се изместват в електричното поле.","The arginines/lysines at every third position of S4 move in the electric field.")],
  expl:L("S4 носи 4–7 положителни заряда. При деполяризация те се изместват навън и чрез линкера S4–S5 дърпат S6 (Guyton гл. 4; Long 2007).","S4 carries 4–7 positive charges. On depolarisation they move outward and pull S6 through the S4–S5 linker (Guyton ch. 4; Long 2007).")},
 {q:L("Кое съчетание „канал → стимул за отваряне“ е вярно?","Which pairing “channel → stimulus for opening” is correct?"),
  opts:[L("Kv → деполяризация; nAChR → ацетилхолин; PIEZO → разтягане","Kv → depolarisation; nAChR → acetylcholine; PIEZO → stretch"),L("Kv → ацетилхолин; nAChR → деполяризация; PIEZO → разтягане","Kv → acetylcholine; nAChR → depolarisation; PIEZO → stretch"),L("Kv → разтягане; nAChR → ацетилхолин; PIEZO → деполяризация","Kv → stretch; nAChR → acetylcholine; PIEZO → depolarisation"),L("Kv → деполяризация; nAChR → разтягане; PIEZO → ацетилхолин","Kv → depolarisation; nAChR → stretch; PIEZO → acetylcholine")],a:0,lvl:"R",stg:1,
  why:[L("Волтаж-, лиганд- и механочувствителна врата — по една за всеки тип.","A voltage-gated, a ligand-gated and a mechanosensitive gate: one for each type."),
   L("nAChR е лиганд-зависим; Kv няма място за ACh.","nAChR is ligand-gated; Kv has no binding site for ACh."),
   L("PIEZO се отваря от напрежение в мембраната (механично), не от Vm.","PIEZO is opened by tension in the membrane (mechanical), not by Vm."),
   L("nAChR се отваря от ACh, а PIEZO от разтягане.","nAChR is opened by ACh, and PIEZO by stretch.")],
  expl:L("По вида на вратата каналите са волтаж-зависими (S4), лиганд-зависими (място за свързване) и механочувствителни (PIEZO1/2, Coste 2010). Филтърът може да е еднакъв, различно е само „кога“ (Guyton гл. 4).","By the type of gate, channels are voltage-gated (S4), ligand-gated (a binding site) and mechanosensitive (PIEZO1/2, Coste 2010). The filter may be the same; only the “when” differs (Guyton ch. 4).")},
 {q:L("K⁺ (0,133 nm) минава през K⁺ канала, а по-малкият Na⁺ (0,095 nm) почти не. Защо?","K⁺ (0.133 nm) passes through the K⁺ channel, while the smaller Na⁺ (0.095 nm) hardly does. Why?"),
  opts:[L("Хидратираният Na⁺ е по-голям от отвора на пората","Hydrated Na⁺ is larger than the opening of the pore"),L("Филтърът е положително зареден и отблъсква Na⁺","The filter is positively charged and repels Na⁺"),L("Карбонилите не заместват водата на Na⁺","The carbonyls do not replace the water of Na⁺"),L("Вратата се затваря, щом Na⁺ влезе в кухината","The gate closes as soon as Na⁺ enters the cavity")],a:2,lvl:"U",stg:3,
  why:[L("И хидратираният K⁺ е по-голям от филтъра — двата йона трябва да оставят водата.","Hydrated K⁺ is also larger than the filter: both ions must leave their water behind."),
   L("Филтърът е облицован с отрицателни (кислородни) диполи; положителен заряд би спрял и K⁺.","The filter is lined with negative (oxygen) dipoles; a positive charge would stop K⁺ too."),
   L("Карбонилите са разположени точно за K⁺; Na⁺ не ги докосва едновременно и дехидратацията не се изплаща.","The carbonyls are spaced exactly for K⁺; Na⁺ cannot touch them all at once and dehydration does not pay off."),
   L("Вратата не разпознава йоните; тя се движи от S4 или лиганд.","The gate does not recognise ions; it is moved by S4 or a ligand.")],
  expl:L("Селективността е енергетична: загубата на вода трябва да се компенсира от 8-те карбонилни кислорода. За K⁺ компенсацията е пълна, за Na⁺ — не (Guyton гл. 4; Zhou 2001). Резултат: K⁺:Na⁺ > 1000:1.","Selectivity is energetic: the loss of water must be compensated by the 8 carbonyl oxygens. For K⁺ the compensation is complete, for Na⁺ it is not (Guyton ch. 4; Zhou 2001). Result: K⁺:Na⁺ > 1000:1.")},
 {q:L("K⁺ каналът свързва K⁺ здраво във филтъра, а провежда до ≈ 10⁸ йона/s. Как?","The K⁺ channel binds K⁺ tightly in the filter, yet conducts up to ≈ 10⁸ ions/s. How?"),
  opts:[L("Съседните K⁺ се отблъскват и се избутват","Neighbouring K⁺ ions repel and push each other along"),L("Филтърът е широк и K⁺ минава заедно с водната си обвивка","The filter is wide and K⁺ passes together with its water shell"),L("Вратата се отваря и затваря 10⁸ пъти в секунда","The gate opens and closes 10⁸ times per second"),L("Йоните минават през пората в двете посоки едновременно","Ions pass through the pore in both directions at once")],a:0,lvl:"U",stg:4,
  why:[L("Отблъскването между съседните K⁺ в местата S1–S4 намалява свързването и ускорява изхода.","Repulsion between neighbouring K⁺ ions in sites S1–S4 weakens binding and speeds up exit."),
   L("Филтърът е ≈ 0,3 nm — K⁺ минава без вода, в редица с водни молекули.","The filter is ≈ 0.3 nm wide: K⁺ passes without water, in single file with water molecules."),
   L("Вратата стои отворена милисекунди; за това време минават хиляди йони.","The gate stays open for milliseconds; thousands of ions pass in that time."),
   L("В една тясна пора йоните не могат да се разминават — затова е „един след друг“.","In a narrow pore ions cannot pass one another, hence “one after another”.")],
  expl:L("Във филтъра има 4 места, но заети са две (K⁺–вода–K⁺–вода). Влизането на трети K⁺ отдолу изтласква горния навън (Morais-Cabral/Zhou 2001). Затова скоростта е близо до свободната дифузия.","The filter has 4 sites, but two are occupied (K⁺–water–K⁺–water). Entry of a third K⁺ from below pushes the top one out (Morais-Cabral/Zhou 2001). That is why the rate is close to free diffusion.")},
 {q:L("Записваш с patch clamp ЕДИН Kv канал при 0 mV. Как изглежда токът?","You record ONE Kv channel with patch clamp at 0 mV. What does the current look like?"),
  opts:[L("Плавно нарастване на тока, пропорционално на Vm","A smooth rise in current, proportional to Vm"),L("Непрекъснат шум без ясни нива на тока","Continuous noise with no clear current levels"),L("Стъпала, чиято височина расте с времето на записа","Steps whose height grows with recording time"),L("Стъпала ≈ 1 pA с различна продължителност","Steps of ≈ 1 pA with varying duration")],a:3,lvl:"U",stg:4,
  why:[L("Плавният ток е сборът от хиляди канали (макроскопичният ток), не един канал.","The smooth current is the sum of thousands of channels (the macroscopic current), not one channel."),
   L("Записът на един канал има две ясни нива: 0 и i.","A single-channel record has two clear levels: 0 and i."),
   L("Височината i = γ(Vm − E) е постоянна при постоянно Vm; с времето се мени само колко често е отворен.","The height i = γ(Vm − E) is constant at constant Vm; over time only how often it is open changes."),
   L("Каналът е или отворен, или затворен; продължителността е случайна.","The channel is either open or closed; the duration is random.")],
  expl:L("Единичният канал работи „всичко или нищо“ (Neher & Sakmann 1976; Guyton гл. 4). В модела i ≈ 0,94 pA при 0 mV и каналът е отворен ≈ 68 % от времето (Po = n⁴).","A single channel works “all or none” (Neher & Sakmann 1976; Guyton ch. 4). In the model i ≈ 0.94 pA at 0 mV and the channel is open ≈ 68 % of the time (Po = n⁴).")},
 {q:L("Деполяризираш от −40 до 0 mV и I<sub>K</sub> = N·Po·i расте. Кое НЕ се променя?","You depolarise from −40 to 0 mV and I<sub>K</sub> = N·Po·i rises. Which quantity does NOT change?"),
  opts:[L("Po — вероятността каналът да е отворен","Po, the probability that the channel is open"),L("Единичният ток i през отворения канал","The single-channel current i through the open channel"),L("Проводимостта γ","The conductance γ"),L("Макроскопичният ток I от всички канали","The macroscopic current I of all channels")],a:2,lvl:"U",stg:4,
  why:[L("Po расте (≈ 0,21 → 0,68): повече S4 са горе.","Po rises (≈ 0.21 → 0.68): more S4 sensors are up."),
   L("i расте, защото расте движещата сила Vm − E<sub>K</sub> (54 → 94 mV).","i rises because the driving force Vm − E<sub>K</sub> rises (54 → 94 mV)."),
   L("γ е свойство на пората (≈ 10 pS) и не зависи от напрежението в това приближение.","γ is a property of the pore (≈ 10 pS) and does not depend on voltage in this approximation."),
   L("I е произведението и расте най-много (≈ 5×).","I is the product and rises the most (≈ 5-fold).")],
  expl:L("Деполяризацията действа по два пътя: увеличава Po (вратата) и движещата сила (i = γ·(Vm − E)). Проводимостта на отворената пора остава същата.","Depolarisation acts in two ways: it raises Po (the gate) and the driving force (i = γ·(Vm − E)). The conductance of the open pore stays the same.")},
 {q:L("Voltage clamp от −90 до 0 mV. В какъв ред реагират вратите?","Voltage clamp from −90 to 0 mV. In what order do the gates respond?"),
  opts:["n (Kv) → m (Nav) → h (Nav)","m (Nav) → h (Nav) → n (Kv)","h (Nav) → m (Nav) → n (Kv)",L("Трите врати се променят едновременно","The three gates change simultaneously")],a:1,lvl:"U",stg:6,
  why:[L("n е най-бавната активация: Kv се отваря последен.","n is the slowest activation: Kv opens last."),
   L("m (≈ 0,5 ms) е най-бърза, h затваря за ≈ 1–2 ms, а n⁴ расте за няколко ms.","m (≈ 0.5 ms) is the fastest, h closes within ≈ 1–2 ms, and n⁴ rises over several ms."),
   L("h не може да затвори канал, който още не се е отворил — инактивацията следва активирането.","h cannot close a channel that has not opened yet: inactivation follows activation."),
   L("Времевите константи им се различават около 10 пъти.","Their time constants differ about 10-fold.")],
  expl:L("В модела след 0,5 ms m³ ≈ 0,54, h ≈ 0,64, n⁴ ≈ 0,004; след 4 ms m³ ≈ 0,92, h ≈ 0,02, n⁴ ≈ 0,48 (Hodgkin–Huxley; Guyton гл. 5).","In the model after 0.5 ms m³ ≈ 0.54, h ≈ 0.64, n⁴ ≈ 0.004; after 4 ms m³ ≈ 0.92, h ≈ 0.02, n⁴ ≈ 0.48 (Hodgkin–Huxley; Guyton ch. 5).")},
 {q:L("Мутация разрушава формата на K⁺ филтъра и P<sub>Na</sub> става равно на P<sub>K</sub>. Към колко се измества реверсионният потенциал на канала?","A mutation destroys the shape of the K⁺ filter and P<sub>Na</sub> becomes equal to P<sub>K</sub>. Where does the reversal potential of the channel shift?"),
  opts:["≈ −120 mV",L("≈ −94 mV (без промяна)","≈ −94 mV (no change)"),"≈ 0 mV","≈ +61 mV"],a:2,lvl:"U",stg:5,
  why:[L("По-отрицателен от E<sub>K</sub> би бил само при по-голям K⁺ градиент.","It would be more negative than E<sub>K</sub> only with a larger K⁺ gradient."),
   L("E<sub>K</sub> се запазва само при висока селективност (P<sub>Na</sub>/P<sub>K</sub> ≤ 0,01).","E<sub>K</sub> is kept only with high selectivity (P<sub>Na</sub>/P<sub>K</sub> ≤ 0.01)."),
   L("По GHK: ln((4 + 142)/(140 + 14)) ≈ 0 — като неселективен катионен канал.","By GHK: ln((4 + 142)/(140 + 14)) ≈ 0, like a non-selective cation channel."),
   L("+61 mV е E<sub>Na</sub>; би се получил само ако каналът пропуска единствено Na⁺.","+61 mV is E<sub>Na</sub>; it would result only if the channel passed Na⁺ alone.")],
  expl:L("E<sub>rev</sub> = 26,7·ln((K⁺ₒ + r·Na⁺ₒ)/(K⁺ᵢ + r·Na⁺ᵢ)). При r = 1 сумите от двете страни са почти равни и E<sub>rev</sub> ≈ −1 mV. Такъв канал деполяризира клетката вместо да я държи близо до E<sub>K</sub> (Hille).","E<sub>rev</sub> = 26.7·ln((K⁺ₒ + r·Na⁺ₒ)/(K⁺ᵢ + r·Na⁺ᵢ)). At r = 1 the sums on the two sides are almost equal and E<sub>rev</sub> ≈ −1 mV. Such a channel depolarises the cell instead of holding it close to E<sub>K</sub> (Hille).")},
 {q:L("Лидокаинът блокира по-силно бързо стрелящите (напр. болкови) неврони. Защо?","Lidocaine blocks rapidly firing (e.g. pain) neurons more strongly. Why?"),
  opts:[L("Свързва се отвътре с отворени и инактивирани канали","It binds from inside to open and inactivated channels"),L("Блокира K⁺ каналите и така удължава акционния потенциал","It blocks K⁺ channels and so prolongs the action potential"),L("Хиперполяризира мембраната и така отдалечава прага на АП","It hyperpolarises the membrane and so moves the AP threshold away"),L("Запушва филтъра отвън, независимо от честотата на импулсите","It plugs the filter from outside, regardless of impulse frequency")],a:0,lvl:"A",stg:7,
  why:[L("Колкото по-често се отваря каналът, толкова повече лекарство влиза и не успява да излезе.","The more often the channel opens, the more drug enters and fails to leave."),
   L("Мишената е Nav, не Kv.","The target is Nav, not Kv."),
   L("Лидокаинът не променя покоя; той намалява броя на готовите Na⁺ канали.","Lidocaine does not change the resting potential; it lowers the number of available Na⁺ channels."),
   L("Мястото му е в кухината от вътрешната страна; блок без връзка с честотата не е use-dependent.","Its site is in the cavity on the inner side; a block unrelated to frequency is not use-dependent.")],
  expl:L("Модел на модулирания рецептор (Hille): афинитетът е висок към отворени и инактивирани канали. В модела блокът преди импулса е ≈ 9 % при 1 Hz и ≈ 33 % при 10 Hz (Guyton гл. 5; Hille).","Modulated receptor model (Hille): affinity is high for open and inactivated channels. In the model the block before the pulse is ≈ 9 % at 1 Hz and ≈ 33 % at 10 Hz (Guyton ch. 5; Hille).")},
 {q:L("Пациент с камерна тахикардия 200/min след инфаркт получава лидокаин. Синусовият ритъм 70/min почти не се засяга. Механизъм?","A patient with ventricular tachycardia at 200/min after an infarction is given lidocaine. Sinus rhythm at 70/min is hardly affected. Mechanism?"),
  opts:[L("При тахикардия черният дроб разгражда лидокаина по-бавно","In tachycardia the liver breaks lidocaine down more slowly"),L("Интервалът е кратък и лидокаинът не успява да се отдели","The interval is short and lidocaine has no time to dissociate"),L("Лидокаинът удължава АП само на здравите миокардни клетки","Lidocaine prolongs the AP only in healthy myocardial cells"),L("Тахикардията отваря K⁺ канали, към които се свързва лидокаинът","Tachycardia opens K⁺ channels to which lidocaine binds")],a:1,lvl:"A",stg:7,
  why:[L("Метаболизмът е в черния дроб и не зависи от сърдечната честота.","Metabolism is in the liver and does not depend on heart rate."),
   L("При 200/min интервалът е 0,3 s ≈ τ на отделяне (≈ 0,3 s) — блокът се натрупва; при 70/min (0,86 s) почти изчезва.","At 200/min the interval is 0.3 s ≈ the dissociation τ (≈ 0.3 s), so the block accumulates; at 70/min (0.86 s) it almost disappears."),
   L("Клас Ib скъсява или не променя АП; удължаването е при клас III.","Class Ib shortens the AP or leaves it unchanged; prolongation is a class III effect."),
   L("Мишената са Na⁺ каналите, не K⁺.","The target is the Na⁺ channels, not K⁺.")],
  expl:L("Клас Ib (лидокаин, мексилетин) се свързва и отделя бързо (τ < 0,5 s). Затова блокира предимно при висока честота и в деполяризирана (исхемична) тъкан, където повече канали са инактивирани.","Class Ib drugs (lidocaine, mexiletine) bind and dissociate quickly (τ < 0.5 s). That is why they block mainly at high rates and in depolarised (ischaemic) tissue, where more channels are inactivated.")},
 {q:L("25-годишен мъж получава пристъпи на слабост в покой след усилие; K⁺ при пристъп е 6,0 mmol/L. Мутация в SCN4A нарушава бързата инактивация на Na⁺ канала. Защо мускулът става <b>невъзбудим</b>?","A 25-year-old man has attacks of weakness at rest after exercise; K⁺ during an attack is 6.0 mmol/L. A mutation in SCN4A impairs fast inactivation of the Na⁺ channel. Why does the muscle become <b>inexcitable</b>?"),
  opts:[L("Мутантните Na⁺ канали изобщо не се отварят при деполяризация","The mutant Na⁺ channels do not open at all on depolarisation"),L("Хиперкалиемията хиперполяризира мембраната на мускула","Hyperkalaemia hyperpolarises the muscle membrane"),L("K⁺ каналите се блокират и мембраната не може да реполяризира","The K⁺ channels are blocked and the membrane cannot repolarise"),L("Персистиращ Na⁺ ток → трайна деполяризация → инактивация","Persistent Na⁺ current → sustained depolarisation → inactivation")],a:3,lvl:"A",stg:7,
  why:[L("Обратното: те се отварят и не се затварят напълно (усилване на функцията).","The opposite: they open and do not close completely (gain of function)."),
   L("Повишеният K⁺ₑ деполяризира (E<sub>K</sub> става по-малко отрицателен) — грешен знак.","Raised extracellular K⁺ depolarises (E<sub>K</sub> becomes less negative): wrong sign."),
   L("Kv каналите са нормални; проблемът е в Nav.","The Kv channels are normal; the problem is in Nav."),
   L("Трайната деполяризация затваря h вратите на здравите Na⁺ канали — няма АП, настъпва парализа.","Sustained depolarisation closes the h gates of the healthy Na⁺ channels: no AP, and paralysis follows.")],
  expl:L("Хиперкалиемична периодична парализа: няколко % неинактивиращи се канали дават постоянен Na⁺ ток. Повишеният K⁺ₑ деполяризира още повече. В модела при −30 mV персистиращият ток расте ≈ 3,5 пъти (Cannon 2006).","Hyperkalaemic periodic paralysis: a few per cent of non-inactivating channels give a steady Na⁺ current. Raised extracellular K⁺ depolarises even more. In the model at −30 mV the persistent current rises ≈ 3.5-fold (Cannon 2006).")},
 {q:L("Жена с вроден удължен QT (QTc 520 ms) има мутация в SCN5A (LQT3), която пречи на инактивацията. Защо QT е удължен?","A woman with congenital long QT (QTc 520 ms) has a mutation in SCN5A (LQT3) that impairs inactivation. Why is QT prolonged?"),
  opts:[L("Късен Na⁺ ток в платото забавя реполяризацията","A late Na⁺ current in the plateau slows repolarisation"),L("Na⁺ каналите не се отварят и провеждането е бавно","The Na⁺ channels do not open and conduction is slow"),L("K⁺ каналите провеждат повече ток и така удължават АП","The K⁺ channels conduct more current and so prolong the AP"),L("Миокардът се хиперполяризира по време на диастола","The myocardium hyperpolarises during diastole")],a:0,lvl:"A",stg:7,
  why:[L("Неинактивираните канали внасят Na⁺ през платото — АП и QT се удължават.","The non-inactivated channels bring in Na⁺ during the plateau, so the AP and QT lengthen."),
   L("Бавното провеждане разширява QRS, не QT; тук каналите се отварят нормално.","Slow conduction widens QRS, not QT; here the channels open normally."),
   L("Повече K⁺ ток би скъсил АП.","More K⁺ current would shorten the AP."),
   L("Диастолният потенциал не определя продължителността на QT.","The diastolic potential does not set the duration of QT.")],
  expl:L("LQT3 (напр. ΔKPQ, Bennett 1995) е усилване на функцията на Nav1.5: малък персистиращ ток през платото. Мексилетинът (клас Ib, като лидокаина) блокира късния ток и скъсява QT при тези пациенти.","LQT3 (e.g. ΔKPQ, Bennett 1995) is a gain of function of Nav1.5: a small persistent current during the plateau. Mexiletine (class Ib, like lidocaine) blocks the late current and shortens QT in these patients.")},
 {q:L("При множествена склероза далфампридин (4-аминопиридин) подобрява ходенето. Той блокира Kv каналите. Защо това помага?","In multiple sclerosis dalfampridine (4-aminopyridine) improves walking. It blocks Kv channels. Why does this help?"),
  opts:[L("Отваря Na⁺ каналите в демиелинизираните участъци на аксона","It opens the Na⁺ channels in the demyelinated segments of the axon"),L("Възстановява миелиновата обвивка около увредения участък на аксона","It restores the myelin sheath around the damaged segment of the axon"),L("По-малко K⁺ изтича през оголените Kv и АП стига до възела","Less K⁺ leaks through the exposed Kv channels and the AP reaches the node"),L("Хиперполяризира аксона и така снижава прага за възбуждане на АП","It hyperpolarises the axon and so lowers the threshold for an AP")],a:2,lvl:"A",stg:6,
  why:[L("Той не действа на Nav.","It does not act on Nav."),
   L("Лекарството не ремиелинизира.","The drug does not remyelinate."),
   L("Под миелина има Kv1 канали; при демиелинизация те „източват“ тока, а блокът им удължава АП и провеждането се възстановява.","There are Kv1 channels under the myelin; with demyelination they “drain” the current, and blocking them prolongs the AP and restores conduction."),
   L("Блокът на K⁺ каналите деполяризира леко, не хиперполяризира.","Blocking K⁺ channels depolarises slightly; it does not hyperpolarise.")],
  expl:L("Ефектът е чрез канала: по-малко K⁺ ток → по-дълъг и по-голям АП → по-голям надпрагов ток към следващия възел (Goodman 2009). Механизмът на провеждането е в темата neuron3d.","The effect is through the channel: less K⁺ current → a longer and larger AP → more suprathreshold current to the next node (Goodman 2009). The mechanism of conduction is in the topic neuron3d.")},
];
const EXP=[
 {q:L("Записваш един Kv канал при 0 mV. Какво показва записът?","You record one Kv channel at 0 mV. What does the record show?"),
  opts:[L("Плавен ток ≈ 640 pA","A smooth current of ≈ 640 pA"),L("Стъпала ≈ 0,9 pA; каналът е отворен ≈ 2/3 от времето","Steps of ≈ 0.9 pA; the channel is open ≈ 2/3 of the time"),L("Стъпала, които растат с времето","Steps that grow with time")],a:1,set:{"pre": "norm"},
  expl:L("Един канал дава стъпала с височина i = γ(Vm − E<sub>K</sub>) ≈ 10 pS × 94 mV ≈ 0,94 pA. Дялът отворено време клони към Po = n⁴ ≈ 0,68. Плавните 640 pA са I = N·Po·i за 1000 канала.","One channel gives steps of height i = γ(Vm − E<sub>K</sub>) ≈ 10 pS × 94 mV ≈ 0.94 pA. The fraction of open time tends to Po = n⁴ ≈ 0.68. The smooth 640 pA is I = N·Po·i for 1000 channels.")},
 {q:L("Деполяризираш Na⁺ канала до −20 mV и задържаш 5 ms. Какво прави токът?","You depolarise the Na⁺ channel to −20 mV and hold for 5 ms. What does the current do?"),
  opts:[L("Остава постоянен, докато трае деполяризацията","It stays constant as long as the depolarisation lasts"),L("Расте бавно 5 ms","It rises slowly for 5 ms"),L("Отваря се за ≈ 1 ms и сам спира, въпреки деполяризацията","It opens for ≈ 1 ms and stops by itself, despite the depolarisation")],a:2,set:{"pre": "nav"},
  expl:L("m се отваря за част от милисекундата (пик при ≈ 1 ms, Po ≈ 0,24), после IFM капачето (h) затваря пората. На 5-ата ms Po < 0,02. Това е инактивацията (Guyton гл. 5).","m opens within a fraction of a millisecond (peak at ≈ 1 ms, Po ≈ 0.24), then the IFM lid (h) closes the pore. By the 5th ms Po < 0.02. This is inactivation (Guyton ch. 5).")},
 {q:L("Задаваш Vc = +62 mV (= E<sub>Na</sub>) и даваш импулс. Каналите се отварят. Какъв е токът?","You set Vc = +62 mV (= E<sub>Na</sub>) and give a pulse. The channels open. What is the current?"),
  opts:[L("Силно навътре","Strongly inward"),L("≈ 0 — химичната и електричната сила се уравновесяват","≈ 0: the chemical and the electrical force balance"),L("Силно навън","Strongly outward")],a:1,set:{"pre": "nav", "Vc": 62},
  expl:L("При E<sub>Na</sub> движещата сила Vm − E<sub>Na</sub> = 0, затова i = γ·0 = 0. Po е висока, но нетен поток няма: виж движещата сила и I–V кривата.","At E<sub>Na</sub> the driving force Vm − E<sub>Na</sub> = 0, so i = γ·0 = 0. Po is high, but there is no net flow: look at the driving force and the I–V curve.")},
 {q:L("Филтърът губи селективност (P<sub>Na</sub> = P<sub>K</sub>). Какво става с реверсионния потенциал на канала?","The filter loses its selectivity (P<sub>Na</sub> = P<sub>K</sub>). What happens to the reversal potential of the channel?"),
  opts:[L("Остава ≈ −94 mV","It stays ≈ −94 mV"),L("Става ≈ +61 mV","It becomes ≈ +61 mV"),L("Пада към ≈ 0 mV","It falls towards ≈ 0 mV")],a:2,set:{"pre": "nonsel"},
  expl:L("По GHK: (4 + 142)/(140 + 14) ≈ 1, ln ≈ 0, E<sub>rev</sub> ≈ −1 mV. Каналът вече не държи клетката към E<sub>K</sub>; Na⁺ минава (вижда се през филтъра).","By GHK: (4 + 142)/(140 + 14) ≈ 1, ln ≈ 0, E<sub>rev</sub> ≈ −1 mV. The channel no longer holds the cell towards E<sub>K</sub>; Na⁺ passes (you can see it through the filter).")},
 {q:L("Лидокаин при 10 Hz. Как се променят пиковете на Na⁺ тока импулс след импулс?","Lidocaine at 10 Hz. How do the peaks of the Na⁺ current change pulse after pulse?"),
  opts:[L("Намаляват до ≈ 2/3 и се задържат","They fall to ≈ 2/3 and stay there"),L("Не се променят","They do not change"),L("Изчезват още от първия импулс","They disappear from the very first pulse")],a:0,set:{"pre": "lido"},
  expl:L("Всеки импулс отваря и инактивира каналите и лидокаинът влиза; за 100 ms между импулсите излиза само част от него (τ ≈ 300 ms). Блокът се натрупва до ≈ 33 % и пикът пада от ≈ −360 на ≈ −240 pA. При 1 Hz блокът е ≈ 9 %.","Every pulse opens and inactivates the channels and lidocaine enters; in the 100 ms between pulses only part of it leaves (τ ≈ 300 ms). The block accumulates to ≈ 33 % and the peak falls from ≈ −360 to ≈ −240 pA. At 1 Hz the block is ≈ 9 %.")},
 {q:L("Дефектна инактивация (5 % канали без h) при −30 mV. Какво става с постоянния Na⁺ ток?","Defective inactivation (5 % of channels without h) at −30 mV. What happens to the steady Na⁺ current?"),
  opts:[L("Изчезва","It disappears"),L("Не се променя","It does not change"),L("Расте ≈ 3,5 пъти","It rises ≈ 3.5-fold")],a:2,set:{"pre": "hyperpp"},
  expl:L("Нормално при −30 mV тече малък „прозоречен“ ток (Po ≈ 0,008). Неинактивиращите се канали добавят ≈ 0,05 × m³ и Po става ≈ 0,027 — ток ≈ −37 вместо ≈ −10 pA. Трайната деполяризация инактивира нормалните канали (парализа).","Normally a small “window” current flows at −30 mV (Po ≈ 0.008). The non-inactivating channels add ≈ 0.05 × m³ and Po becomes ≈ 0.027: a current of ≈ −37 instead of ≈ −10 pA. The sustained depolarisation inactivates the normal channels (paralysis).")},
];
const gl=[
 {t:L("Селективен филтър","Selectivity filter"),re:"селективн[а-я]* филт[ъ]?р[а-я]*",d:L("Най-тясната част на пората (при K⁺ каналите — TVGYG, ≈ 0,3 nm). Карбонилните кислороди заменят водната обвивка на K⁺ и така каналът избира йона.","The narrowest part of the pore (in K⁺ channels TVGYG, ≈ 0.3 nm). The carbonyl oxygens replace the water shell of K⁺, and this is how the channel selects the ion.")},
 {t:L("Дехидратация","Dehydration"),re:"дехидратаци[яи]",d:L("Загуба на водната обвивка на йона при влизане във филтъра. При K⁺ енергията се връща от карбонилите, при Na⁺ — не.","Loss of the ion's water shell on entering the filter. For K⁺ the energy is returned by the carbonyls; for Na⁺ it is not.")},
 {t:L("Вероятност за отваряне (Po)","Open probability (Po)"),re:"вероятност[та]* за отваряне|\\bPo\\b",d:L("Делът от времето, в който единичният канал е отворен. Напрежението, лигандът или разтягането мени Po, не височината на единичния ток.","The fraction of time a single channel is open. Voltage, a ligand or stretch changes Po, not the height of the single-channel current.")},
 {t:L("Единичен ток","Single-channel current"),re:"единичн[а-я]* ток[а-я]*|единичн[а-я]* канал[а-я]*",d:L("Токът през един отворен канал: i = γ(Vm − E), от порядъка на 1 pA (≈ 6·10⁶ йона/s). Макроскопичният ток е I = N·Po·i.","The current through one open channel: i = γ(Vm − E), of the order of 1 pA (≈ 6·10⁶ ions/s). The macroscopic current is I = N·Po·i.")},
 {t:"Patch clamp",re:"пач[- ]?кламп[а-я]*|patch[- ]clamp",d:L("Метод (Neher и Sakmann, 1976), при който стъклена пипета изолира малко парче мембрана и записва тока през един канал — „стъпала“ от 0 до i.","A method (Neher and Sakmann, 1976) in which a glass pipette isolates a small patch of membrane and records the current through one channel: “steps” from 0 to i.")},
 {t:L("Волтаж-сензор (S4)","Voltage sensor (S4)"),re:"волтаж-сензор[а-я]*|сензор[а-я]* за напрежение|\\bS4\\b",d:L("Спиралата S4 с положителни аргинини/лизини. При деполяризация се измества навън и през линкера S4–S5 отваря вратата S6.","The S4 helix with positive arginines/lysines. On depolarisation it moves outward and opens the S6 gate through the S4–S5 linker.")},
 {t:L("Инактивация","Inactivation"),re:"инактиваци[яи][а-я]*|инактивира[а-я]*",d:L("Затваряне на Na⁺ (и някои K⁺) канали въпреки продължаващата деполяризация. При Nav — капачето IFM (врата h); при Shaker Kv — „топка и верига“ (N-тип).","Closure of Na⁺ (and some K⁺) channels despite continuing depolarisation. In Nav it is the IFM lid (the h gate); in Shaker Kv a “ball and chain” (N-type).")},
 {t:L("Реверсионен потенциал","Reversal potential"),re:"реверсионн[а-я]* потенциал[а-я]*",d:L("Потенциалът, при който токът през канала сменя посоката си (нулев нетен ток). За селективен канал е равен на Нернстовия потенциал на йона.","The potential at which the current through the channel changes direction (zero net current). For a selective channel it equals the Nernst potential of the ion.")},
 {t:L("Use-dependent блок","Use-dependent block"),re:"use-dependent|зависим[а-я]* от употребата|употребо-зависим[а-я]*",d:L("Блок, който се засилва с честотата на отваряне — лекарството (напр. лидокаин) се свързва с отворени и инактивирани канали и не успява да се отдели между импулсите.","A block that grows with the frequency of opening: the drug (e.g. lidocaine) binds to open and inactivated channels and has no time to dissociate between pulses.")},
 {t:L("Каналопатия","Channelopathy"),re:"каналопати[яи][а-я]*",d:L("Болест от мутация в йонен канал: напр. хиперкалиемична периодична парализа (SCN4A) и LQT3 (SCN5A) — и двете с нарушена инактивация на Na⁺ канала.","A disease caused by a mutation in an ion channel: e.g. hyperkalaemic periodic paralysis (SCN4A) and LQT3 (SCN5A), both with impaired inactivation of the Na⁺ channel.")},
];
/*GEN:END*/

// ---------- ИЗГЛЕД: 3D по етапи → пресети и плъзгачи → статистики → запис на един канал и на всички → I–V крива → бележка → експерименти ----------
function view(main){
  S.p=M.params0();S.pre="norm";R.auto=-1;reset();ivCalc();
  const B44=' style="min-height:44px"',GRID="grid-template-columns:repeat(auto-fit,minmax(230px,1fr));gap:0 18px";
  const KINDS=[["K",L("K⁺ канал (Kv)","K⁺ channel (Kv)")],["Na",L("Na⁺ канал (Nav)","Na⁺ channel (Nav)")]];
  main.innerHTML=`<h2>${T_(book.title)}</h2><p class="lead">${T_(L("Осем етапа в 3D показват канала отвътре: филтър, врата, сензор и блок. Отдолу записвай един канал под voltage clamp и го сравни с тока на всички канали.","Eight 3D stages show the channel from inside: filter, gate, sensor and block. Below, record one channel under voltage clamp and compare it with the current of all channels."))}</p>
  <div class="card" style="padding:12px">
   <div class="btns" id="chPre" role="group" aria-label="${T_(L("Състояния","Conditions"))}">${Object.entries(PRE).map(([k,v])=>`<button class="b" data-pre="${k}" aria-pressed="false"${B44}>${T_(v.n)}</button>`).join("")}</div>
   <div class="ctrl" style="margin-top:6px"><label><span>${T_(L("Канал в записа","Channel in the record"))}</span></label><div class="toggle" id="chKind" role="group" aria-label="${T_(L("Канал в записа","Channel in the record"))}">${KINDS.map(m=>`<button data-v="${m[0]}"${B44}>${T_(m[1])}</button>`).join("")}</div></div>
   <div id="chSl" style="display:grid;${GRID}"></div>
   <div class="btns"><button class="b" id="chMore" aria-expanded="false" aria-controls="chX"${B44}>${T_(L("Още параметри","More parameters"))}</button></div>
   <div id="chX" hidden style="${GRID}"></div>
   <div class="stats" id="chS" style="margin-top:8px"></div>
   <canvas id="chC" role="img" aria-label="${T_(L("Запис под voltage clamp: команден потенциал, ток на един канал на стъпала и ток на всички канали","Voltage-clamp record: command potential, stepwise current of one channel and current of all channels"))}" style="width:100%;height:380px;display:block;margin-top:8px"></canvas>
   <div class="legend"><span><i class="box" style="background:var(--ink)"></i>${T_(L("команден потенциал","command potential"))}</span><span><i class="box" style="background:${COL.k}"></i>${T_(L("K⁺ канал","K⁺ channel"))}</span><span><i class="box" style="background:${COL.na}"></i>${T_(L("Na⁺ канал","Na⁺ channel"))}</span><span><i class="box" style="background:var(--ink);opacity:.25"></i>${T_(L("предишен запис","previous sweep"))}</span></div>
   <p style="font-size:14px;color:var(--muted);margin:2px 2px 10px">${T_(L("Горният запис е един канал: той е или затворен (0), или отворен (i). Долният е сборът от всички канали. Запомни го така: I = N · Po · i. Напрежението мени колко често каналът е отворен (Po) и колко висока е стъпката (i), но не и проводимостта на пората.","The upper record is one channel: it is either closed (0) or open (i). The lower one is the sum of all channels. Remember it as I = N · Po · i. Voltage changes how often the channel is open (Po) and how high the step is (i), but not the conductance of the pore."))}</p>
   <canvas id="chIV" role="img" aria-label="${T_(L("I–V крива: ток на един отворен канал и на всички канали според мембранния потенциал","I–V curve: current of one open channel and of all channels against membrane potential"))}" style="width:100%;height:230px;display:block"></canvas>
   <p style="font-size:14px;color:var(--muted);margin:2px 2px 10px">${T_(L("I–V крива. Вляво е един отворен канал: права с наклон γ, която пресича нулата при реверсионния потенциал. Вдясно са всички канали: правата, умножена по N·Po. Точката е състоянието в момента.","I–V curve. On the left is one open channel: a straight line with slope γ that crosses zero at the reversal potential. On the right are all channels: the line multiplied by N·Po. The dot is the state at this moment."))}</p>
   <div class="note" id="chN" style="min-height:4.2em"></div>
   <div class="note">i = γ·(Vm − E<sub>rev</sub>) · I = N·Po·i · Po<sub>K</sub> = n⁴ · Po<sub>Na</sub> = m³h. ${T_(L("Моделът е участък мембрана под идеален voltage clamp. Вратите са по Hodgkin и Huxley (аксон на калмар, 6,3 °C), а равновесните потенциали са за 37 °C. Записът на единичния канал е опростен до две състояния, а блокът от лидокаин е учебно приближение.","The model is a patch of membrane under an ideal voltage clamp. The gates follow Hodgkin and Huxley (squid axon, 6.3 °C), and the equilibrium potentials are for 37 °C. The single-channel record is simplified to two states, and the lidocaine block is a teaching approximation."))}</div>
  </div>
  <h3>${T_(L("Експерименти","Experiments"))}</h3><div id="ex"></div>`;
  const $q=s=>main.querySelector(s),cv=$q("#chC"),cv2=$q("#chIV"),c1=$q("#chSl"),c2=$q("#chX"),tg=$q("#chKind"),SL={};
  // ръчна промяна: състоянието на модела не се нулира (вратите се наместват сами), само записът започва отначало
  const touch=()=>{S.pre="";R.auto=-1;fixP(S.p);sweep0();ivCalc();sync(false)};
  // плъзгач: o.from(p) → стойност на плъзгача, o.to(p, v) записва в параметрите (по подразбиране p[k] ↔ v)
  const mk=(par,k,o)=>{const from=o.from||(p=>p[k]),to=o.to||((p,v)=>{p[k]=v});o.value=from(S.p);const r=slider(par,o,()=>{to(S.p,r.get());touch()});SL[k]={set:()=>r.set(+from(S.p).toFixed(4))}};
  const p10=v=>Math.pow(10,v),lg=v=>Math.log(v)/Math.LN10;
  mk(c1,"Vc",{label:T_(L("Команден потенциал","Command potential")),min:-110,max:80,step:1,unit:"mV",hint:T_(L("напрежението, което clamp-ът задава на мембраната","the voltage the clamp imposes on the membrane"))});
  mk(c1,"f",{label:T_(L("Честота на импулсите","Pulse frequency")),min:0,max:20,step:1,unit:"Hz",hint:T_(L("0 = постоянен потенциал; над 0 = импулси от задържащия потенциал","0 = constant potential; above 0 = pulses from the holding potential"))});
  mk(c1,"lido",{label:T_(L("Лидокаин","Lidocaine")),min:0,max:1,step:0.05,d:2,unit:T_(L("отн. доза","rel. dose")),hint:T_(L("действа на Na⁺ канала; блокът расте с честотата","acts on the Na⁺ channel; the block grows with frequency"))});
  mk(c1,"Ko",{label:T_(L("[K⁺] извън клетката","[K⁺] outside the cell")),min:1.5,max:14,step:0.1,d:1,unit:"mmol/L",hint:T_(L("норма 3,5–5,0 mmol/L; мести E<sub>K</sub>","normal 3.5–5.0 mmol/L; moves E<sub>K</sub>"))});
  mk(c1,"N",{label:T_(L("Брой канали N","Number of channels N")),min:0,max:4,step:0.1,show:v=>f(Math.round(p10(v)),0),from:p=>lg(p.NK),to:(p,v)=>{p.NK=p.NNa=Math.round(p10(v))},hint:T_(L("при N = 1 долният запис е средният ток на един канал","at N = 1 the lower record is the mean current of one channel"))});
  mk(c2,"rNaK",{label:T_(L("Селективност K⁺ : Na⁺ на K⁺ филтъра","K⁺ : Na⁺ selectivity of the K⁺ filter")),min:0,max:4,step:0.1,show:v=>f(p10(v),v<1?1:0)+" : 1",from:p=>lg(1/p.rNaK),to:(p,v)=>{p.rNaK=1/p10(v)},hint:T_(L("норма над 1000 : 1; при 1 : 1 филтърът не различава йоните","normally above 1000 : 1; at 1 : 1 the filter cannot tell the ions apart"))});
  mk(c2,"Vh",{label:T_(L("Задържащ потенциал","Holding potential")),min:-110,max:-60,step:1,unit:"mV",hint:T_(L("между импулсите; при −60 mV част от Na⁺ каналите са инактивирани","between pulses; at −60 mV some Na⁺ channels are inactivated"))});
  mk(c2,"tP",{label:T_(L("Продължителност на импулса","Pulse duration")),min:1,max:50,step:1,unit:"ms"});
  mk(c2,"gamK",{label:T_(L("Проводимост γ на K⁺ канала","Conductance γ of the K⁺ channel")),min:2,max:20,step:1,unit:"pS",hint:T_(L("наклонът на правата i–V","the slope of the i–V line"))});
  mk(c2,"gamNa",{label:T_(L("Проводимост γ на Na⁺ канала","Conductance γ of the Na⁺ channel")),min:5,max:25,step:1,unit:"pS"});
  mk(c2,"ni",{label:T_(L("Na⁺ канали без инактивация","Na⁺ channels without inactivation")),min:0,max:10,step:0.5,d:1,unit:"%",from:p=>p.ni*100,to:(p,v)=>{p.ni=v/100},hint:T_(L("няколко % при хиперкалиемична парализа и LQT3","a few % in hyperkalaemic paralysis and LQT3"))});
  tg.querySelectorAll("button").forEach(b=>b.onclick=()=>{S.p.kind=b.dataset.v;touch()});
  // sync(all): плъзгачите от S.p (след пресет); винаги: активният пресет и избраният канал
  function sync(all){
    if(all)Object.keys(SL).forEach(k=>SL[k].set());else SL.tP.set();
    main.querySelectorAll("[data-pre]").forEach(b=>{const on=b.dataset.pre===S.pre;b.classList.toggle("primary",on);b.setAttribute("aria-pressed",on?"true":"false")});
    tg.querySelectorAll("button").forEach(b=>{const on=b.dataset.v===S.p.kind;b.classList.toggle("on",on);b.setAttribute("aria-pressed",on?"true":"false")});
  }
  // пресетът първо връща нормата, после прилага своите стойности
  const setP=(k,extra)=>{S.p=Object.assign(M.params0(),(PRE[k]||PRE.norm).set,extra||{});S.pre=extra&&Object.keys(extra).length?"":k;R.auto=-1;reset();ivCalc();sync(true)};
  main.querySelectorAll("[data-pre]").forEach(b=>b.onclick=()=>setP(b.dataset.pre));
  const more=$q("#chMore");more.onclick=()=>{const open=c2.hidden;c2.hidden=!open;c2.style.display=open?"grid":"";more.setAttribute("aria-expanded",open?"true":"false");more.classList.toggle("primary",open)};
  sync(true);
  experiments($q("#ex"),EXP,XK,e=>{const o=Object.assign({},e||{}),k=o.pre||"norm";delete o.pre;setP(k,o);cv.scrollIntoView({behavior:"smooth",block:"center"})});
  // етапът на 3D изгледа (stageViewer го пази в window.__stg под id-то на контейнера)
  let has3d=false;
  const stage=()=>{const g=window.__stg||{},k=g["w3"+ID]&&document.getElementById("w3"+ID)?"w3"+ID:Object.keys(g).find(x=>x!==ID&&/channels/i.test(x)&&document.getElementById(x));
    if(!k)return null;if(g[ID]!==g[k])g[ID]=g[k];return has3d?g[k].st||null:null};   // g.channels: за бутона „Виж в 3D“ в теста
  let tTxt=0,lastW=0,lastW2=0;
  const texts=()=>{$q("#chS").innerHTML=statsHT();const n=$q("#chN"),h=noteHT();if(n.__h!==h){n.__h=h;n.innerHTML=h;if(typeof linkTerms==="function")linkTerms(n)}};
  rLoop(cv,dt=>{
    const st=stage(),now=performance.now();
    // при „Норма“ изгледът пуска протокола, който етапът показва: импулс за K⁺ вратата (етапи 2, 6, 8) или за Na⁺ канала (етап 7)
    if(st&&S.pre==="norm"){const want=AUTO[st.i]?st.i:-1;
      if(want!==R.auto&&AUTO[want]!==AUTO[R.auto]){S.p=Object.assign(M.params0(),AUTO[want]||{});R.auto=want;reset();ivCalc();sync(true)}else R.auto=want}
    advance(dt);
    const W=cv.clientWidth;if(!W)return;
    const G=lay(W,S.p);if(cv.__h!==G.H){cv.__h=G.H;cv.style.height=G.H+"px"}
    const r=rcv(cv);if(r)drawRec(r.g,r.W,G);
    const W2=cv2.clientWidth,H2=W2<520?404:230;if(cv2.__h!==H2){cv2.__h=H2;cv2.style.height=H2+"px"}
    const r2=rcv(cv2);if(r2)drawIV(r2.g,r2.W,r2.H);
    if(R.dirty||now-tTxt>250||W!==lastW||W2!==lastW2){texts();R.dirty=0;tTxt=now;lastW=W;lastW2=W2}
  });
  // 3D: поетапният изглед стои над контролите; чете състоянието във всеки кадър
  const card=main.querySelector(".card");
  if(!(window.SEC3D&&SEC3D[ID])||!card)return;
  const box=document.createElement("div"),h=innerWidth<=700?Math.min(460,Math.round(innerHeight*0.62)):460;
  box.innerHTML=typeof wrap3D==="function"?wrap3D("w3"+ID,h):`<div id="w3${ID}" style="height:${h}px"></div>`;
  const w3=box.firstElementChild;card.parentNode.insertBefore(w3,card);
  const get=()=>Object.assign({},S.s,R.d,{p:S.p});
  try{const stop=SEC3D[ID].mount(w3,get);if(typeof stop==="function")(window.__cleanups=window.__cleanups||[]).push(stop);has3d=true}catch(e){console.error(e)}
}

// ---------- ТЕОРИЯ: цел → норма → механизъм → регулация → клиника → запомни ----------
const li=a=>"<ul>"+a.map(x=>`<li>${x}</li>`).join("")+"</ul>";
const fig=n=>{try{return typeof BF!=="undefined"&&BF[n]?BF[n]():undefined}catch(e){return undefined}};
const book={
 title:L("Йонни канали отблизо: врати и градиенти","Ion channels up close: gates and gradients"),
 lead:L("Йонният канал е белтък с пора през мембраната. Филтърът избира йона, вратата решава кога да мине, а градиентът определя накъде и с каква сила. Токът на всички канали е I = N·Po·i.","An ion channel is a protein with a pore through the membrane. The filter selects the ion, the gate decides when it passes, and the gradient sets the direction and the force. The current of all channels is I = N·Po·i."),
 adv:L("3D по етапи, запис на един канал (patch clamp) и I–V крива · Guyton & Hall, гл. 4–5; Hille, 2001","staged 3D, single-channel record (patch clamp) and I–V curve · Guyton & Hall, ch. 4–5; Hille, 2001"),
 secs:[
  {h:L("Цел","Goal"),html:"<p>"+L("Да обясниш как каналът избира йона (филтър), кога се отваря (врата) и колко ток пропуска (I = N·Po·i). Да разпознаваш записа на един канал и да предвиждаш какво става при деполяризация, при лидокаин и при мутации на инактивацията.","To explain how the channel selects the ion (the filter), when it opens (the gate) and how much current it passes (I = N·Po·i). To recognise a single-channel record and to predict what happens with depolarisation, with lidocaine and with mutations of inactivation.")+"</p>"},
  {h:L("Норма","Normal values"),fig:fig("kch"),cap:L("K⁺ каналът: йонът оставя водната си обвивка и минава през филтър от кислородни атоми.","The K⁺ channel: the ion leaves its water shell and passes through a filter of oxygen atoms."),html:li([
   L("Един отворен канал: проводимост γ ≈ 10–20 pS и ток i ≈ 1 pA, т.е. ≈ 6 милиона йона в секунда. Най-бързите K⁺ канали стигат ≈ 10⁸ йона/s.","One open channel: conductance γ ≈ 10–20 pS and current i ≈ 1 pA, i.e. ≈ 6 million ions per second. The fastest K⁺ channels reach ≈ 10⁸ ions/s."),
   L("Селективност на K⁺ канала: K⁺ : Na⁺ над 1000 : 1, макар че Na⁺ е по-малкият йон (0,095 срещу 0,133 nm).","Selectivity of the K⁺ channel: K⁺ : Na⁺ above 1000 : 1, although Na⁺ is the smaller ion (0.095 versus 0.133 nm)."),
   L("Филтърът на K⁺ канала (TVGYG) е дълъг ≈ 1,2 nm и широк ≈ 0,3 nm. Има 4 места за K⁺ и във всеки момент са заети две.","The filter of the K⁺ channel (TVGYG) is ≈ 1.2 nm long and ≈ 0.3 nm wide. It has 4 sites for K⁺, and two are occupied at any moment."),
   L("Равновесни потенциали при 37 °C (Guyton): E<sub>K</sub> ≈ −94 mV, E<sub>Na</sub> ≈ +61 mV. Токът през канала сменя посоката си при реверсионния потенциал.","Equilibrium potentials at 37 °C (Guyton): E<sub>K</sub> ≈ −94 mV, E<sub>Na</sub> ≈ +61 mV. The current through the channel changes direction at the reversal potential."),
   L("В модела K⁺ каналът при 0 mV има Po ≈ 0,68 и i ≈ +0,94 pA. Хиляда канала дават I ≈ 640 pA.","In the model the K⁺ channel at 0 mV has Po ≈ 0.68 and i ≈ +0.94 pA. A thousand channels give I ≈ 640 pA."),
   L("В модела Na⁺ каналът при импулс до −20 mV стига Po ≈ 0,24 след ≈ 1 ms при i ≈ −1,2 pA. След 5 ms Po е под 0,02.","In the model the Na⁺ channel during a pulse to −20 mV reaches Po ≈ 0.24 after ≈ 1 ms with i ≈ −1.2 pA. After 5 ms Po is below 0.02.")])},
  {h:L("Механизъм","Mechanism"),fig:fig("patch"),cap:L("Запис с пач-кламп от участък мембрана с един канал.","A patch-clamp record from a patch of membrane with one channel."),html:li([
   L("<b>Пора, филтър, врата.</b> Четири субединици (или четири домена) обграждат пората. Филтърът е в горната част и не се движи. Вратата е долу, където спиралите S6 се кръстосват. Филтърът решава какво минава, вратата решава кога.","<b>Pore, filter, gate.</b> Four subunits (or four domains) surround the pore. The filter is in the upper part and does not move. The gate is below, where the S6 helices cross. The filter decides what passes; the gate decides when."),
   L("<b>Дехидратация.</b> K⁺ влиза в кухината с 8 водни молекули. Във филтъра ги заменят 8 карбонилни кислорода на същото разстояние, затова енергията за свалянето на водата се връща.","<b>Dehydration.</b> K⁺ enters the cavity with 8 water molecules. In the filter they are replaced by 8 carbonyl oxygens at the same distance, so the energy spent on removing the water is returned."),
   L("<b>Защо не Na⁺.</b> Na⁺ е по-малък и не докосва едновременно осемте кислорода. Загубената вода не се компенсира и Na⁺ се връща. Селективността е енергетична: каналът не е сито.","<b>Why not Na⁺.</b> Na⁺ is smaller and cannot touch all eight oxygens at once. The lost water is not compensated and Na⁺ turns back. Selectivity is energetic: the channel is not a sieve."),
   L("<b>Един след друг.</b> K⁺ и вода се редуват в четирите места на филтъра. Нов K⁺ отдолу избутва редицата, а отблъскването между съседните K⁺ прави потока бърз.","<b>One after another.</b> K⁺ and water alternate in the four sites of the filter. A new K⁺ from below pushes the row along, and repulsion between neighbouring K⁺ ions makes the flow fast."),
   L("<b>Един канал дава стъпала.</b> Каналът е или отворен, или затворен. Токът му е i = γ·(Vm − E) и зависи от движещата сила. Напрежението мени колко често каналът е отворен, т.е. вероятността Po.","<b>One channel gives steps.</b> The channel is either open or closed. Its current is i = γ·(Vm − E) and depends on the driving force. Voltage changes how often the channel is open, i.e. the probability Po."),
   L("<b>Много канали: I = N·Po·i.</b> Плавният ток на клетката е сборът от хиляди стъпала. N е броят на каналите, Po е делът отворени, i е токът на един канал.","<b>Many channels: I = N·Po·i.</b> The smooth current of the cell is the sum of thousands of steps. N is the number of channels, Po the fraction open, i the current of one channel."),
   L("<b>Волтаж-сензор.</b> Спиралата S4 носи положителни аргинини. При деполяризация тя се измества навън и през линкера S4–S5 отваря S6. При K⁺ канала трябват и четирите сензора: Po = n⁴.","<b>Voltage sensor.</b> The S4 helix carries positive arginines. On depolarisation it moves outward and opens S6 through the S4–S5 linker. The K⁺ channel needs all four sensors: Po = n⁴."),
   L("<b>Инактивация.</b> Na⁺ каналът се отваря бързо (m) и след ≈ 1 ms капачето IFM го затваря отвътре (h), макар че деполяризацията продължава. Каналът се възстановява едва при отрицателен Vm.","<b>Inactivation.</b> The Na⁺ channel opens quickly (m) and after ≈ 1 ms the IFM lid closes it from inside (h) although the depolarisation continues. The channel recovers only at a negative Vm.")])},
  {h:L("Регулация","Regulation"),fig:fig("nach"),cap:L("m е активационната врата, h е инактивационната врата (отвътре).","m is the activation gate; h is the inactivation gate (on the inside)."),html:li([
   L("<b>Напрежение.</b> При волтаж-зависимите канали (Nav, Kv, Cav) сензорът S4 мени Po според Vm.","<b>Voltage.</b> In voltage-gated channels (Nav, Kv, Cav) the S4 sensor changes Po according to Vm."),
   L("<b>Лиганд.</b> Никотиновият рецептор се отваря от ацетилхолин, GABA<sub>A</sub> рецепторът от GABA, а K<sub>ATP</sub> каналът се затваря от ATP отвътре.","<b>Ligand.</b> The nicotinic receptor is opened by acetylcholine, the GABA<sub>A</sub> receptor by GABA, and the K<sub>ATP</sub> channel is closed by ATP from inside."),
   L("<b>Разтягане.</b> Каналите PIEZO1 и PIEZO2 се отварят от напрежение в мембраната: допир, проприоцепция, барорецептори.","<b>Stretch.</b> The PIEZO1 and PIEZO2 channels are opened by tension in the membrane: touch, proprioception, baroreceptors."),
   L("<b>Градиент.</b> [K⁺] отвън мести E<sub>K</sub>, а с него и единичния ток. При 14 mmol/L E<sub>K</sub> е ≈ −61 mV и i при 0 mV пада от 0,94 на ≈ 0,6 pA.","<b>Gradient.</b> [K⁺] outside moves E<sub>K</sub> and with it the single-channel current. At 14 mmol/L E<sub>K</sub> is ≈ −61 mV and i at 0 mV falls from 0.94 to ≈ 0.6 pA."),
   L("<b>Брой канали.</b> Клетката мени тока и чрез N: синтезира, вгражда или прибира канали от мембраната.","<b>Number of channels.</b> The cell also changes the current through N: it synthesises, inserts or retrieves channels from the membrane."),
   L("<b>Фосфорилиране и β-субединици</b> изместват зависимостта на Po от напрежението, без да променят филтъра.","<b>Phosphorylation and β subunits</b> shift the voltage dependence of Po without changing the filter.")])},
  {h:L("Клиника","Clinical"),html:li([
   L("<b>Лидокаин</b> (локален анестетик, антиаритмик от клас Ib) влиза отвътре през отворената врата и се свързва в кухината на Na⁺ канала. Блокът е зависим от употребата: в модела е ≈ 9 % при 1 Hz и ≈ 33 % при 10 Hz. Затова потиска болковите влакна и тахикардията повече от нормалния ритъм.","<b>Lidocaine</b> (a local anaesthetic and class Ib antiarrhythmic) enters from inside through the open gate and binds in the cavity of the Na⁺ channel. The block is use-dependent: in the model it is ≈ 9 % at 1 Hz and ≈ 33 % at 10 Hz. That is why it suppresses pain fibres and tachycardia more than normal rhythm."),
   L("<b>Тетродотоксин</b> запушва Na⁺ канала отвън, над филтъра. Блокът му не зависи от честотата.","<b>Tetrodotoxin</b> plugs the Na⁺ channel from outside, above the filter. Its block does not depend on frequency."),
   L("<b>Хиперкалиемична периодична парализа</b> (SCN4A). Няколко процента от Na⁺ каналите на мускула не се инактивират. Постоянният Na⁺ ток деполяризира трайно, здравите канали остават инактивирани и мускулът не отговаря.","<b>Hyperkalaemic periodic paralysis</b> (SCN4A). A few per cent of the muscle Na⁺ channels do not inactivate. The steady Na⁺ current depolarises permanently, the healthy channels stay inactivated and the muscle does not respond."),
   L("<b>Синдром на удължен QT тип 3</b> (SCN5A). Късен Na⁺ ток през платото забавя реполяризацията. Мексилетинът (клас Ib) го блокира и скъсява QT.","<b>Long QT syndrome type 3</b> (SCN5A). A late Na⁺ current during the plateau slows repolarisation. Mexiletine (class Ib) blocks it and shortens QT."),
   L("<b>4-аминопиридин</b> (далфампридин) блокира K⁺ каналите, оголени при демиелинизация, и подобрява провеждането при множествена склероза.","<b>4-Aminopyridine</b> (dalfampridine) blocks the K⁺ channels exposed by demyelination and improves conduction in multiple sclerosis."),
   L("<b>Честа грешка:</b> „при деполяризация каналът се отваря по-широко“. Каналът е или отворен, или затворен. Растат вероятността Po и движещата сила, а проводимостта на пората остава същата.","<b>A common mistake:</b> “on depolarisation the channel opens wider”. The channel is either open or closed. The probability Po and the driving force rise, while the conductance of the pore stays the same.")])}
 ],
 key:[
  L("<b>Какво:</b> филтърът. Осем карбонилни кислорода заменят водата на K⁺, но не и на по-малкия Na⁺.","<b>What:</b> the filter. Eight carbonyl oxygens replace the water of K⁺, but not that of the smaller Na⁺."),
  L("<b>Кога:</b> вратата. S4 я отваря при деполяризация. При други канали това прави лиганд или разтягане.","<b>When:</b> the gate. S4 opens it on depolarisation. In other channels a ligand or stretch does this."),
  L("<b>Колко:</b> I = N·Po·i, а i = γ·(Vm − E). Един канал дава стъпала от ≈ 1 pA, хиляди канали дават плавен ток.","<b>How much:</b> I = N·Po·i, and i = γ·(Vm − E). One channel gives steps of ≈ 1 pA; thousands of channels give a smooth current."),
  L("<b>Инактивация:</b> Na⁺ каналът се затваря сам за ≈ 1 ms (h, капачето IFM). Ако не се затваря: периодична парализа, удължен QT.","<b>Inactivation:</b> the Na⁺ channel closes by itself within ≈ 1 ms (h, the IFM lid). If it does not close: periodic paralysis, long QT."),
  L("<b>Лидокаин:</b> отвътре, в отворени и инактивирани канали, по-силно при висока честота. Тетродотоксин: отвън, независимо от честотата.","<b>Lidocaine:</b> from inside, in open and inactivated channels, more strongly at a high rate. Tetrodotoxin: from outside, regardless of frequency.")
 ]
};

// заглавието на раздела: i18n.js помни липсващия превод отпреди зареждането на този файл, затова тук се поправя пряко
const TT=L(book.title+" — PhysioNova","Ion channels up close: gates and gradients — PhysioNova");
const fixTitle=()=>{if(document.title===TT&&T_(book.title)!==book.title)document.title=EN[TT]};
try{const te=document.querySelector("title");if(te&&window.MutationObserver)new MutationObserver(fixTitle).observe(te,{childList:true,characterData:true,subtree:true})}catch(e){}
// новият 3D изглед по етапи идва от SEC3D.channels; старият STG_CH остава само ако 3D файлът липсва
if(window.SEC3D&&SEC3D[ID]&&typeof STAGES!=="undefined")delete STAGES[ID];
// докато channels-3d.js липсва, остава старият STG_CH: надписът и легендата му нямат превод в en.js
if(!(window.SEC3D&&SEC3D[ID])){
 L("Разрез през K⁺ канал (истинската структура на KcsA, PDB 1BL8, мащаб в nm). Показани са две срещуположни субединици, другите две са прозрачни. Червените сфери са карбонилните кислороди на селективния филтър (последователност TVGYG).","Section through a K⁺ channel (the real structure of KcsA, PDB 1BL8, scale in nm). Two opposite subunits are shown; the other two are transparent. The red spheres are the carbonyl oxygens of the selectivity filter (sequence TVGYG).");
 [["#748ffc","външна спирала (M1)","outer helix (M1)"],["#4dabf7","вътрешна спирала (M2, врата)","inner helix (M2, gate)"],["#e599f7","порна спирала","pore helix"],["#ff8787","селективен филтър (TVGYG)","selectivity filter (TVGYG)"]]
  .forEach(q=>{const b=`<i class="box" style="background:${q[0]}"></i>`;L(b+q[1],b+q[2])});
}
// експериментите се пазят под нов ключ (exp_channels2), за да не се смесват с отговорите на старите
try{if(typeof EXPKEY!=="undefined")EXPKEY[ID]=XK;const X=(window.__EXTRA_EXP=window.__EXTRA_EXP||{});X[XK]=EXP;X[ID]=[]}catch(e){}
zRegister(ID,{name:L("Йонни канали","Ion channels"),view,book,tests,gl,en:EN});
fixTitle();
})();
