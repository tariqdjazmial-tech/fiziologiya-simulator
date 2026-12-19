/* ===== ghk: Мембранен потенциал на покой (Нернст, GHK) — модел, изглед, урок, тест, речник =====
   Спецификация: design/topics/ghk/spec.json. Източници: Guyton & Hall, 14 изд., гл. 4–5; Boron & Boulpaep, гл. 6.
   Модел: window.__M.ghk (чист JS, тества се с node design/tools/spec-test.mjs ghk). Състояние: window.__S.ghk = {p, s}.
   3D: js/sections/ghk-3d.js (SEC3D.ghk.mount(wrap, getState)) — само рендерира състоянието.
   Време в ms. Концентрации в mmol/L. Пропускливостите са относителни (P_K = 1). Токовете I_X и потоците J_X са в
   относителни единици (P_K·mmol/L); + = изходящ ток / йонът излиза. */
(function () {
  "use strict";
  const ID = "ghk";
  // ====================== МОДЕЛ (без DOM) ======================
  function params0() {
    return { Ko: 4, Ki: 140, Nao: 142, Nai: 14, Clo: 103, Cli: 4, Cao: 1.2, Cai: 0.0001,
      pNa: 0.01, pCl: 0.45, T: 37, pump: 1, clPas: 1, tau: 10, dcell: 20 };
  }
  // ---- ядро: дословно от viewGHK draw() (index.html:480–482) ----
  function core(v) {
    const RTF = 8.314 * (v.T + 273.15) / 96485 * 1000;
    const EK = RTF * Math.log(v.Ko / v.Ki), ENa = RTF * Math.log(v.Nao / v.Nai), ECl = -RTF * Math.log(v.Clo / v.Cli);
    const Vm = RTF * Math.log((v.Ko + v.pNa * v.Nao + v.pCl * v.Cli) / (v.Ki + v.pNa * v.Nai + v.pCl * v.Clo));
    return { RTF, EK, ENa, ECl, Vm };
  }
  // ---- обвивка ----
  // GHK уравнение за тока: I = P·z²·(V/RTF)·(Ci − Co·e^(−zV/RTF)) / (1 − e^(−zV/RTF)); + = изходящ ток
  function ighk(P, z, Ci, Co, V, RTF) {
    const u = z * V / RTF;
    if (Math.abs(u) < 1e-6) return P * z * (Ci - Co);
    const e = Math.exp(-u);
    return P * z * u * (Ci - Co * e) / (1 - e);
  }
  // токовете при V; при clPas = 1 Cl⁻ е пасивно разпределен (E_Cl = V, I_Cl = 0)
  function currents(p, V, RTF) {
    return {
      K: ighk(1, 1, p.Ki, p.Ko, V, RTF),
      Na: ighk(p.pNa, 1, p.Nai, p.Nao, V, RTF),
      Cl: p.clPas ? 0 : ighk(p.pCl, -1, p.Cli, p.Clo, V, RTF)
    };
  }
  const sumI = (p, V, RTF) => { const c = currents(p, V, RTF); return c.K + c.Na + c.Cl; };
  // ΣI(V) расте монотонно с V → бисекция за ΣI(V) + Ip = 0
  function solveV(p, RTF, Ip) {
    let lo = -250, hi = 250;
    for (let i = 0; i < 60; i++) { const m = (lo + hi) / 2; if (sumI(p, m, RTF) + Ip > 0) hi = m; else lo = m; }
    return (lo + hi) / 2;
  }
  // дифузионен потенциал: дословната GHK формула; при пасивен Cl⁻ членът на Cl⁻ отпада (Guyton гл. 5: само K⁺ и Na⁺)
  const diffusion = p => core(p.clPas ? Object.assign({}, p, { pCl: 0 }) : p);
  // калибриране: при нормата помпата добавя точно −4 mV (Guyton гл. 5)
  const P0 = params0(), C0 = diffusion(P0), Ip0 = -sumI(P0, C0.Vm - 4, C0.RTF);
  // vss и derived се викат във всеки кадър (2D + 3D): резултатът се пази, докато параметрите (и Vm) не се променят
  const PK = ["Ko", "Ki", "Nao", "Nai", "Clo", "Cli", "Cao", "Cai", "pNa", "pCl", "T", "pump", "clPas", "tau", "dcell"];
  const cV = new Float64Array(PK.length); let cO = null, dO = null, dVm = NaN, dR = null;
  function vss(p) {
    let same = cO !== null;
    if (same) for (let i = 0; i < PK.length; i++) if (cV[i] !== p[PK[i]]) { same = false; break; }
    if (same) return cO;
    for (let i = 0; i < PK.length; i++) cV[i] = p[PK[i]];
    const c = diffusion(p), Ip = p.pump * Ip0, V = solveV(p, c.RTF, Ip);
    return (cO = { c, Ip, Vss: V, Vpump: V - c.Vm });
  }
  function init(p) { return { t: 0, Vm: vss(p).Vss }; }
  function step(s, p, dt) {
    const V = vss(p).Vss;
    // dVm/dt = (Vss − Vm)/τ; τ е обобщена времеконстанта за плавен преход, а не отделен модел на RC веригата и на Cl⁻
    s.Vm += (V - s.Vm) * dt / p.tau;
    s.t += dt;
    return s;
  }
  function derived(s, p) {
    const o = vss(p), c = o.c, RTF = c.RTF, Vm = s.Vm;
    if (o === dO && Vm === dVm) return dR;                           // същите параметри и Vm → същият обект (само за четене)
    // пасивен Cl⁻ следва текущия Vm (E_Cl = Vm, I_Cl = 0 и в преходния режим); теглата се смятат при Vss
    const Cli = p.clPas ? p.Clo * Math.exp(Vm / RTF) : p.Cli, CliS = p.clPas ? p.Clo * Math.exp(o.Vss / RTF) : p.Cli;
    const EClS = -RTF * Math.log(p.Clo / CliS);
    const ECl = -RTF * Math.log(p.Clo / Cli);
    const ECa = RTF / 2 * Math.log(p.Cao / p.Cai);
    const pp = Object.assign({}, p, { clPas: 0, Cli });
    const I = currents(pp, Vm, RTF);
    // хордови проводимости при Vss (за „батерии в паралел“): g = I/(V − E); при V ≈ E — наклонът
    const gch = (P, z, Ci, Co, E) => Math.abs(o.Vss - E) < 0.05 ? (ighk(P, z, Ci, Co, o.Vss + 0.01, RTF) - ighk(P, z, Ci, Co, o.Vss - 0.01, RTF)) / 0.02 : ighk(P, z, Ci, Co, o.Vss, RTF) / (o.Vss - E);
    const gK = gch(1, 1, p.Ki, p.Ko, c.EK), gNa = gch(p.pNa, 1, p.Nai, p.Nao, c.ENa), gCl = gch(p.pCl, -1, CliS, p.Clo, EClS), gs = gK + gNa + gCl;
    const Q = Math.abs(Vm) * 1e-14 * 1e-3 / 1.602e-19;              // йона/µm² (Cm = 1 µF/cm²)
    const Kum2 = p.Ki * 1e-3 * 6.022e23 * (p.dcell / 6) * 1e-15;      // K⁺ в клетката на 1 µm² мембрана (сфера: V/A = d/6)
    dO = o; dVm = Vm;
    return dR = {
      RTF, E_K: c.EK, E_Na: c.ENa, E_Cl: ECl, E_Ca: ECa, Cli_eff: Cli,
      Vghk: c.Vm, Vpump: o.Vpump, Vss: o.Vss, Ip: o.Ip, IpN: o.Ip / Ip0,
      DF_K: Vm - c.EK, DF_Na: Vm - c.ENa, DF_Cl: Vm - ECl,
      chem_K: -c.EK, el_K: Vm, chem_Na: -c.ENa, el_Na: Vm, chem_Cl: ECl, el_Cl: -Vm,
      I_K: I.K, I_Na: I.Na, I_Cl: I.Cl, I_pass: I.K + I.Na + I.Cl,
      J_K: I.K, J_Na: I.Na, J_Cl: -I.Cl,
      g_K: gK, g_Na: gNa, g_Cl: gCl, w_K: gK / gs, w_Na: gNa / gs, w_Cl: gCl / gs,
      // Mullins–Noda (1963), r = 3/2, Cl⁻ пасивен: алтернатива за проверка, не се ползва за Vm
      V_MN: RTF * Math.log((1.5 * p.Ko + p.pNa * p.Nao) / (1.5 * p.Ki + p.pNa * p.Nai)),
      Q, Qfrac: Q / Kum2
    };
  }
  const M = { params0, init, step, derived, core, ighk, vss };
  (window.__M = window.__M || {})[ID] = M;
  if (typeof document === "undefined" || typeof zRegister !== "function") return;   // Node: само моделът

// ====================== БРАУЗЪР ======================
const T_=x=>(window.T?window.T(x):x),EN=(window.__EN=window.__EN||{}),L=(bg,en)=>{if(en)EN[bg]=en;return bg};
const f=(v,d)=>(Number.isFinite(v)?(typeof fmt==="function"?fmt(v,d):v.toFixed(d)):"—").replace("-","−");
const sg=(v,d)=>(v>0&&+v.toFixed(d)!==0?"+":"")+f(v,d);                 // със знак: +62, −95
const cl=(v,a,b)=>Math.max(a,Math.min(b,v));
const COL={k:"#7950f2",na:"#f76707",cl:"#4dabf7",chem:"#c2566b",el:"#1c7ed6"};   // както в 3D (spec.colors)

// ---------- СЪСТОЯНИЕ: единственият източник за 3D и 2D ----------
const S=(window.__S=window.__S||{})[ID]={p:M.params0(),s:null,pre:"norm"};
S.s=M.init(S.p);
const D_=()=>M.derived(S.s,S.p),N0=M.params0();   // derived връща кеширан обект: само за четене

const PRE={
 norm:{n:L("Нормално","Normal"),set:{},info:L("Голямо нервно или мускулно влакно. K⁺ тежи най-много, затова V<sub>m</sub> ≈ −91 mV е близо до E<sub>K</sub> ≈ −95 mV. Na⁺ течът го вдига с ≈ 8 mV, а помпата го връща с ≈ 4 mV. Cl⁻ е пасивно разпределен: E<sub>Cl</sub> = V<sub>m</sub>.","A large nerve or muscle fibre. K⁺ weighs the most, so V<sub>m</sub> ≈ −91 mV is close to E<sub>K</sub> ≈ −95 mV. The Na⁺ leak raises it by ≈ 8 mV and the pump brings it back by ≈ 4 mV. Cl⁻ is passively distributed: E<sub>Cl</sub> = V<sub>m</sub>.")},
 hyperK:{n:L("Хиперкалиемия","Hyperkalaemia"),set:{Ko:8},info:L("[K⁺]ₑ = 8 mmol/L. Химичната сила за K⁺ е по-малка: E<sub>K</sub> ≈ −76 mV и V<sub>m</sub> го следва до ≈ −75 mV. Трайната деполяризация инактивира Na⁺ каналите, провеждането се забавя и QRS се разширява.","[K⁺]ₑ = 8 mmol/L. The chemical force on K⁺ is smaller: E<sub>K</sub> ≈ −76 mV and V<sub>m</sub> follows it to ≈ −75 mV. The sustained depolarisation inactivates Na⁺ channels, conduction slows and the QRS widens.")},
 hypoK:{n:L("Хипокалиемия","Hypokalaemia"),set:{Ko:2.5},info:L("[K⁺]ₑ = 2,5 mmol/L. E<sub>K</sub> ≈ −108 mV и V<sub>m</sub> ≈ −101 mV. Клетката е по-далеч от прага, затова мускулите отслабват.","[K⁺]ₑ = 2.5 mmol/L. E<sub>K</sub> ≈ −108 mV and V<sub>m</sub> ≈ −101 mV. The cell is further from threshold, so the muscles weaken.")},
 ouab:{n:L("Уабаин","Ouabain"),set:{pump:0},info:L("Помпата е блокирана. Веднага изчезва само електрогенният ѝ принос: V<sub>m</sub> се връща от ≈ −91 към ≈ −87 mV. Градиентите се стопяват за минути до часове; това моделът не показва.","The pump is blocked. Only its electrogenic contribution disappears at once: V<sub>m</sub> returns from ≈ −91 to ≈ −87 mV. The gradients run down over minutes to hours; the model does not show that.")},
 cns:{n:L("Неврон в ЦНС","CNS neuron"),set:{pNa:0.05,Cli:7,clPas:0},info:L("P<sub>Na</sub>/P<sub>K</sub> = 0,05 и [Cl⁻]ᵢ = 7 mmol/L, задържан нисък от KCC2. По-тежката батерия на Na⁺ изтегля V<sub>m</sub> до ≈ −71 mV. E<sub>Cl</sub> ≈ −72 mV е малко под V<sub>m</sub>, затова отварянето на Cl⁻ канали хиперполяризира (IPSP).","P<sub>Na</sub>/P<sub>K</sub> = 0.05 and [Cl⁻]ᵢ = 7 mmol/L, kept low by KCC2. The heavier Na⁺ battery pulls V<sub>m</sub> to ≈ −71 mV. E<sub>Cl</sub> ≈ −72 mV is slightly below V<sub>m</sub>, so opening Cl⁻ channels hyperpolarises (IPSP).")}
};
const INFO={
 ok:L("Стойности близо до нормата: V<sub>m</sub> стои до E<sub>K</sub>, защото мембраната пропуска най-лесно K⁺.","Values close to normal: V<sub>m</sub> stays near E<sub>K</sub> because the membrane is most permeable to K⁺."),
 hiK:L("Хиперкалиемия: E<sub>K</sub> и V<sub>m</sub> са по-малко отрицателни. Na⁺ каналите се инактивират и провеждането се забавя.","Hyperkalaemia: E<sub>K</sub> and V<sub>m</sub> are less negative. Na⁺ channels inactivate and conduction slows."),
 loK:L("Хипокалиемия: E<sub>K</sub> и V<sub>m</sub> са по-отрицателни и клетката е по-далеч от прага.","Hypokalaemia: E<sub>K</sub> and V<sub>m</sub> are more negative and the cell is further from threshold."),
 peak:L("P<sub>Na</sub> надвишава P<sub>K</sub>, както на върха на акционния потенциал: батерията на Na⁺ тежи най-много и V<sub>m</sub> отива към E<sub>Na</sub>.","P<sub>Na</sub> exceeds P<sub>K</sub>, as at the peak of the action potential: the Na⁺ battery weighs the most and V<sub>m</sub> moves towards E<sub>Na</sub>."),
 leak:L("По-голям Na⁺ теч: V<sub>m</sub> се отдалечава от E<sub>K</sub> към E<sub>Na</sub>.","A larger Na⁺ leak: V<sub>m</sub> moves away from E<sub>K</sub> towards E<sub>Na</sub>."),
 tight:L("Почти без Na⁺ теч: V<sub>m</sub> стига до E<sub>K</sub> и K⁺ е в равновесие.","Almost no Na⁺ leak: V<sub>m</sub> reaches E<sub>K</sub> and K⁺ is at equilibrium."),
 low:L("Много малък Na⁺ теч: V<sub>m</sub> е почти до E<sub>K</sub>.","A very small Na⁺ leak: V<sub>m</sub> is almost at E<sub>K</sub>."),
 noClF:L("Без Cl⁻ проводимост и при фиксиран [Cl⁻]ᵢ батерията на Cl⁻ вече не участва във V<sub>m</sub>. Липсва и шунтът, който го стабилизира.","Without Cl⁻ conductance and with fixed [Cl⁻]ᵢ the Cl⁻ battery no longer contributes to V<sub>m</sub>. The shunt that stabilises it is missing too."),
 pump0:L("Помпата е спряна: липсва електрогенният принос от ≈ −4 mV. Градиентите в модела остават.","The pump is stopped: the electrogenic contribution of ≈ −4 mV is missing. The gradients stay fixed in the model."),
 pumpP:L("Помпата работи частично, затова приносът ѝ към V<sub>m</sub> е по-малък.","The pump works partially, so its contribution to V<sub>m</sub> is smaller."),
 noCl:L("Cl⁻ е пасивно разпределен, затова без Cl⁻ проводимост V<sub>m</sub> остава същият. Липсва обаче шунтът, който го стабилизира (миотония).","Cl⁻ is passively distributed, so without Cl⁻ conductance V<sub>m</sub> stays the same. But the shunt that stabilises it is missing (myotonia)."),
 clFix:L("[Cl⁻]ᵢ е фиксиран: E<sub>Cl</sub> вече не следва V<sub>m</sub> и Cl⁻ носи нетен ток.","[Cl⁻]ᵢ is fixed: E<sub>Cl</sub> no longer follows V<sub>m</sub> and Cl⁻ carries a net current."),
 cold:L("По-ниска температура: RT/F намалява и всички равновесни потенциали се свиват към нулата.","Lower temperature: RT/F falls and every equilibrium potential shrinks towards zero."),
 grad:L("Променен е градиентът на Na⁺ или K⁺ вътре в клетката: равновесният потенциал се мести с ≈ 61,5 mV на 10-кратна промяна.","The Na⁺ or K⁺ gradient inside the cell has been changed: the equilibrium potential shifts by ≈ 61.5 mV per 10-fold change.")
};
const TX={
 bat:L("Батерии в паралел","Batteries in parallel"),bal:L("Везна на силите","Balance of forces"),
 inw:L("навътре","inward"),out:L("навън","outward"),net:L("нето","net"),eq:L("равновесие","equilibrium"),
 nop:L("без помпата","without the pump"),pmp:L("помпа","pump")
};

// ---------- 2D: „батерии в паралел“ (везна с опора във Vm) и везна на силите за всеки йон ----------
const ION=[["k","K⁺"],["cl","Cl⁻"],["na","Na⁺"]];
function beam(g,A,d){
  const ink=css("--ink"),mu=css("--muted"),ln=css("--line");
  const E={k:d.E_K,cl:d.E_Cl,na:d.E_Na},w={k:d.w_K,cl:d.w_Cl,na:d.w_Na};
  Z.T(g,A.x,A.y+16,T_(TX.bat),{a:"left",fs:13,w:700});
  Z.T(g,A.x,A.y+33,T_(TX.nop)+" "+f(d.Vghk,1)+" mV · "+T_(TX.pmp)+" "+sg(d.Vpump,1)+" mV",{a:"left",fs:11.5,c:mu});
  const cw=A.w/3;
  ION.forEach((q,i)=>{const x=A.x+i*cw;g.fillStyle=COL[q[0]];g.fillRect(x,A.y+45,10,10);
    Z.T(g,x+15,A.y+54,q[1]+" "+f(w[q[0]]*100,0)+" %",{a:"left",fs:12,w:700});Z.T(g,x+15,A.y+69,"E "+sg(E[q[0]],0)+" mV",{a:"left",fs:11.5,c:mu})});
  const lo=-130,hi=80,px=16,X=v=>A.x+px+(cl(v,lo,hi)-lo)/(hi-lo)*(A.w-2*px);
  const yb=A.y+A.h-76,ya=yb+46,top=A.y+82,sc=Math.min(120,yb-top-6);
  // ос в mV
  g.strokeStyle=ln;g.lineWidth=1;g.beginPath();g.moveTo(X(lo),ya);g.lineTo(X(hi),ya);g.stroke();
  for(let v=-100;v<=50;v+=50){g.beginPath();g.moveTo(X(v),ya);g.lineTo(X(v),ya+4);g.stroke();Z.T(g,X(v),ya+17,(v>0?"+":"")+String(v).replace("-","−"),{fs:11,c:mu})}
  Z.T(g,X(hi)+px-2,ya+17,"mV",{a:"right",fs:11,c:mu});
  // дифузионният потенциал (без помпата): празна опора; истинският Vm: плътна опора
  const xg=X(d.Vghk),xv=X(S.s.Vm),tri=(x,fill)=>{g.beginPath();g.moveTo(x,yb+3);g.lineTo(x-11,yb+22);g.lineTo(x+11,yb+22);g.closePath();if(fill){g.fillStyle=ink;g.fill()}else{g.strokeStyle=mu;g.lineWidth=1.5;g.setLineDash([3,3]);g.stroke();g.setLineDash([])}};
  if(Math.abs(xg-xv)>1.5)tri(xg,false);
  tri(xv,true);
  Z.T(g,cl(xv,A.x+52,A.x+A.w-52),yb+38,"Vm "+f(S.s.Vm,1)+" mV",{fs:12.5,w:700});
  // гредата се накланя, докато Vm още не е стигнал равновесието, и се изравнява при Vm = Vss
  g.save();g.translate(xv,yb);g.rotate(cl((d.Vss-S.s.Vm)/40,-1,1)*0.1);
  g.strokeStyle=ink;g.lineWidth=4;g.lineCap="round";g.beginPath();g.moveTo(X(lo)-xv-4,0);g.lineTo(X(hi)-xv+4,0);g.stroke();
  const bw=24,put=[];
  ION.map(q=>({k:q[0],n:q[1],x:X(E[q[0]])-xv,h:w[q[0]]>0.004?3+sc*w[q[0]]:0})).sort((a,b)=>a.x-b.x).forEach(b=>{
    if(!b.h)return;let base=3;put.forEach(p=>{if(Math.abs(p.x-b.x)<bw+1)base=Math.max(base,p.top)});b.top=base+b.h;put.push(b);
    Z.box(g,b.x-bw/2,-b.top,bw,b.h,COL[b.k],null,3,0,0.92);
    if(b.h>=15)Z.T(g,b.x,-b.top+b.h/2+4,b.n,{fs:11,w:700,c:"#ffffff"});
    else Z.T(g,b.x+(b.x+xv>A.x+A.w-60?-bw/2-4:bw/2+4),-b.top+b.h/2+4,b.n,{a:b.x+xv>A.x+A.w-60?"right":"left",fs:11,w:700,c:COL[b.k]})});
  g.restore();
}
function forces(g,B,d){
  const mu=css("--muted"),ln=css("--line");
  Z.T(g,B.x,B.y+16,T_(TX.bal),{a:"left",fs:13,w:700});
  Z.T(g,B.x,B.y+33,"← "+T_(TX.inw),{a:"left",fs:11.5,c:mu});Z.T(g,B.x+B.w,B.y+33,T_(TX.out)+" →",{a:"right",fs:11.5,c:mu});
  const cx=B.x+B.w/2,half=B.w/2-28,sc=half/170,rp=Math.min(66,(B.h-46)/3),y0=B.y+44;
  g.strokeStyle=ln;g.lineWidth=1.5;g.setLineDash([4,4]);g.beginPath();g.moveTo(cx,y0+16);g.lineTo(cx,y0+3*rp-8);g.stroke();g.setLineDash([]);
  [["k","K⁺",d.chem_K,d.el_K],["na","Na⁺",d.chem_Na,d.el_Na],["cl","Cl⁻",d.chem_Cl,d.el_Cl]].forEach((r,i)=>{
    const y=y0+i*rp,net=r[2]+r[3],eq=Math.abs(net)<1;
    Z.T(g,B.x,y+12,r[1],{a:"left",fs:13,w:700,c:COL[r[0]]});
    Z.T(g,B.x+B.w,y+12,eq?T_(TX.eq):T_(TX.net)+" "+f(Math.abs(net),Math.abs(net)<10?1:0)+" mV "+(net>0?T_(TX.out)+" →":"← "+T_(TX.inw)),{a:"right",fs:12,w:eq?700:600,c:eq?COL[r[0]]:css("--ink")});
    const ar=(v,yy,c)=>{if(Math.abs(v)<0.5)return;const x2=cx+cl(v*sc,-half,half);rArrow(g,cx,yy,x2,yy,c,3.2);Z.T(g,x2+(v>0?14:-14),yy+4,f(Math.abs(v),0),{a:v>0?"left":"right",fs:11,w:600,c})};
    ar(r[2],y+28,COL.chem);ar(r[3],y+43,COL.el);
    if(eq){g.strokeStyle=COL[r[0]];g.lineWidth=2;g.beginPath();g.arc(cx,y+35.5,5,0,7);g.stroke()}
  });
}
function draw(g,W,H,wide){
  const d=D_();
  if(wide){const a=Math.round(W*0.55);beam(g,{x:6,y:0,w:a-22,h:H},d);forces(g,{x:a+10,y:0,w:W-a-16,h:H},d);
    g.strokeStyle=css("--line");g.lineWidth=1;g.beginPath();g.moveTo(a-3,8);g.lineTo(a-3,H-8);g.stroke()}
  else{beam(g,{x:4,y:0,w:W-8,h:236},d);forces(g,{x:4,y:250,w:W-8,h:H-250},d)}
}

function statsHT(){
  const d=D_(),v=S.s.Vm;
  return statsHTML([["V<sub>m</sub>, mV",f(v,1)],["E<sub>K</sub>, mV",f(d.E_K,1)],["E<sub>Na</sub>, mV",sg(d.E_Na,1)],["E<sub>Cl</sub>, mV",f(d.E_Cl,1)],["E<sub>Ca</sub>, mV",sg(d.E_Ca,0)],
    [T_(L("Дифузионен (GHK), mV","Diffusion (GHK), mV")),f(d.Vghk,1)],[T_(L("Принос на помпата, mV","Pump contribution, mV")),sg(d.Vpump,1)],
    ["V<sub>m</sub> − E<sub>K</sub>, mV",sg(d.DF_K,1)],["V<sub>m</sub> − E<sub>Na</sub>, mV",sg(d.DF_Na,0)],["V<sub>m</sub> − E<sub>Cl</sub>, mV",sg(d.DF_Cl,1)],
    ["RT/F, mV",f(d.RTF,1)],[T_(L("Заряд, йона/µm²","Charge, ions/µm²")),f(Math.round(d.Q/10)*10,0)]]);
}
function tableHT(){
  const d=D_(),p=S.p,dir=j=>Math.abs(j)<0.03?T_(TX.eq):j>0?T_(TX.out):T_(TX.inw),pn=x=>x<0.1?f(x,3):x<1?f(x,2):f(x,1);
  const row=(k,n,E,df,j,P,w)=>`<tr><td><b style="color:${COL[k]}">${n}</b></td><td>${sg(E,1)}</td><td>${sg(df,1)}</td><td>${dir(j)}</td><td>${P}</td><td>${f(w*100,0)} %</td></tr>`;
  return `<tr><th>${T_(L("Йон","Ion"))}</th><th>E, mV</th><th>V<sub>m</sub> − E, mV</th><th>${T_(L("Нетен поток","Net flux"))}</th><th>P / P<sub>K</sub></th><th>${T_(L("Тежест","Weight"))}</th></tr>`+
    row("k","K⁺",d.E_K,d.DF_K,d.J_K,"1",d.w_K)+row("na","Na⁺",d.E_Na,d.DF_Na,d.J_Na,pn(p.pNa),d.w_Na)+row("cl","Cl⁻",d.E_Cl,d.DF_Cl,d.J_Cl,f(p.pCl,2),d.w_Cl);
}
function noteHT(){
  if(S.pre&&PRE[S.pre])return T_(PRE[S.pre].info);
  const p=S.p,n=N0,a=[],d=D_();
  if(p.pNa>=1)a.push(INFO.peak);else if(p.pNa>=0.02)a.push(INFO.leak);else if(p.pNa<=0.006)a.push(Math.abs(d.J_K)<0.1&&Math.abs(d.DF_K)<0.5?INFO.tight:INFO.low);
  if(p.Ko>5)a.push(INFO.hiK);else if(p.Ko<3.5)a.push(INFO.loK);
  if(p.pump<0.03)a.push(INFO.pump0);else if(p.pump<0.97)a.push(INFO.pumpP);
  if(p.pCl<0.02)a.push(p.clPas?INFO.noCl:INFO.noClF);else if(!p.clPas)a.push(INFO.clFix);
  if(p.T<34)a.push(INFO.cold);
  if(p.Ki!==n.Ki||p.Nai!==n.Nai||p.Nao!==n.Nao)a.push(INFO.grad);
  if(!a.length)a.push(INFO.ok);
  return a.slice(0,2).map(x=>T_(x)).join(" ");
}

/*GEN:BEGIN*/
const tests=[
 {q:L("[K⁺]ₑ = 4 и [K⁺]ᵢ = 140 mmol/L, 37 °C. Равновесният потенциал на K⁺ е около:","[K⁺]ₑ = 4 and [K⁺]ᵢ = 140 mmol/L, 37 °C. The equilibrium potential of K⁺ is about:"),
  opts:["−132 mV","−95 mV","−86 mV","−61 mV"],a:1,lvl:"R",stg:4,
  why:[L("Това е E<sub>K</sub> при [K⁺]ₑ = 1 mmol/L: 61,5·log(1/140).","This is E<sub>K</sub> at [K⁺]ₑ = 1 mmol/L: 61.5·log(1/140)."),
   L("61,5·log(4/140) = 61,5·(−1,54) ≈ −95 mV.","61.5·log(4/140) = 61.5·(−1.54) ≈ −95 mV."),
   L("Това е дифузионният потенциал по GHK (K⁺ и Na⁺ заедно), а не E<sub>K</sub>.","This is the GHK diffusion potential (K⁺ and Na⁺ together), not E<sub>K</sub>."),
   L("61 mV е наклонът за 10-кратна промяна, а не самият E<sub>K</sub>.","61 mV is the slope for a 10-fold change, not E<sub>K</sub> itself.")],
  expl:L("E<sub>K</sub> = (RT/zF)·ln([K⁺]ₑ/[K⁺]ᵢ) = 61,5·log(4/140) ≈ −95 mV. Guyton закръгля наклона до 61 mV и дава −94 mV (гл. 5).","E<sub>K</sub> = (RT/zF)·ln([K⁺]ₑ/[K⁺]ᵢ) = 61.5·log(4/140) ≈ −95 mV. Guyton rounds the slope to 61 mV and gives −94 mV (ch. 5).")},
 {q:L("С колко се променя равновесният потенциал на едновалентен катион при 10-кратна промяна на съотношението [X]ₑ/[X]ᵢ при 37 °C?","By how much does the equilibrium potential of a monovalent cation change for a 10-fold change in the ratio [X]ₑ/[X]ᵢ at 37 °C?"),
  opts:["≈ 10 mV",L("≈ 26,7 mV","≈ 26.7 mV"),"≈ 58 mV",L("≈ 61,5 mV","≈ 61.5 mV")],a:3,lvl:"R",stg:4,
  why:[L("Няма такава константа; 10 mV е далеч под RT/F.","There is no such constant; 10 mV is far below RT/F."),
   L("26,7 mV е RT/F — промяната при e-кратно (≈ 2,7 пъти), а не 10-кратно съотношение.","26.7 mV is RT/F — the change for an e-fold (≈ 2.7-fold) ratio, not a 10-fold one."),
   L("58 mV е стойността при ≈ 20 °C, не при 37 °C.","58 mV is the value at ≈ 20 °C, not at 37 °C."),
   L("2,303·RT/F = 2,303·26,7 ≈ 61,5 mV.","2.303·RT/F = 2.303·26.7 ≈ 61.5 mV.")],
  expl:L("E = (2,303·RT/zF)·log₁₀([X]ₑ/[X]ᵢ). При 37 °C 2,303·RT/F ≈ 61,5 mV (Guyton: 61 mV, гл. 5). За Ca²⁺ (z = 2) наклонът е наполовина.","E = (2.303·RT/zF)·log₁₀([X]ₑ/[X]ᵢ). At 37 °C 2.303·RT/F ≈ 61.5 mV (Guyton: 61 mV, ch. 5). For Ca²⁺ (z = 2) the slope is half as large.")},
 {q:L("Колко добавя пряко Na⁺/K⁺-ATP-азата към потенциала на покой на голямо нервно влакно (Guyton)?","How much does the Na⁺/K⁺-ATPase add directly to the resting potential of a large nerve fibre (Guyton)?"),
  opts:["≈ −40 mV","≈ −4 mV","0 mV","≈ +4 mV"],a:1,lvl:"R",stg:6,
  why:[L("Толкова би било, ако помпата „правеше“ потенциала. Тя го прави само непряко, чрез градиентите.","That would be the case if the pump “made” the potential. It does so only indirectly, through the gradients."),
   L("Изнася 3 Na⁺ и внася 2 K⁺: нетно 1 заряд навън на цикъл → ≈ −4 mV.","It exports 3 Na⁺ and imports 2 K⁺: a net 1 charge out per cycle → ≈ −4 mV."),
   L("Помпата е електрогенна, затова приносът не е нула.","The pump is electrogenic, so its contribution is not zero."),
   L("Знакът е обърнат: изнася се положителен заряд, вътрешността става по-отрицателна.","The sign is reversed: positive charge is exported, so the inside becomes more negative.")],
  expl:L("Дифузионният потенциал е ≈ −86 mV; електрогенната помпа добавя ≈ −4 mV и така се стига до ≈ −90 mV (Guyton гл. 5). Основната ѝ роля е да поддържа градиентите.","The diffusion potential is ≈ −86 mV; the electrogenic pump adds ≈ −4 mV, giving ≈ −90 mV (Guyton ch. 5). Its main role is to maintain the gradients.")},
 {q:L("Защо потенциалът на покой (≈ −90 mV) е по-положителен от E<sub>K</sub> (≈ −95 mV)?","Why is the resting potential (≈ −90 mV) more positive than E<sub>K</sub> (≈ −95 mV)?"),
  opts:[L("Малкият Na⁺ теч дърпа V<sub>m</sub> към E<sub>Na</sub>","The small Na⁺ leak pulls V<sub>m</sub> towards E<sub>Na</sub>"),L("Помпата изнася Na⁺ и прави V<sub>m</sub> по-положителен","The pump exports Na⁺ and makes V<sub>m</sub> more positive"),L("Cl⁻ навлиза в клетката и я деполяризира","Cl⁻ enters the cell and depolarises it"),L("K⁺ изтича и [K⁺]ᵢ спада, затова E<sub>K</sub> се мени","K⁺ leaks out and [K⁺]ᵢ falls, so E<sub>K</sub> changes")],a:0,lvl:"U",stg:5,
  why:[L("P<sub>Na</sub>/P<sub>K</sub> ≈ 0,01, но движещата сила за Na⁺ е ≈ −150 mV; GHK дава ≈ −87 mV.","P<sub>Na</sub>/P<sub>K</sub> ≈ 0.01, but the driving force for Na⁺ is ≈ −150 mV; GHK gives ≈ −87 mV."),
   L("Помпата действа обратно: прави V<sub>m</sub> с ≈ 4 mV по-отрицателен.","The pump acts the other way: it makes V<sub>m</sub> ≈ 4 mV more negative."),
   L("Cl⁻ е почти в равновесие (E<sub>Cl</sub> ≈ V<sub>m</sub>); нетно навлизане на анион би хиперполяризирало.","Cl⁻ is almost at equilibrium (E<sub>Cl</sub> ≈ V<sub>m</sub>); net entry of an anion would hyperpolarise."),
   L("За потенциала излизат ≈ 1/50 000 от K⁺; концентрацията практически не се мени.","Only ≈ 1/50 000 of the K⁺ leaves to set the potential; the concentration practically does not change.")],
  expl:L("GHK претегля концентрациите с пропускливостите и взема логаритъм от отношението им; при една преобладаваща пропускливост V<sub>m</sub> клони към нейния E. Малкият дял на Na⁺ измества V<sub>m</sub> от −95 към ≈ −87 mV; помпата връща ≈ 4 mV назад (Guyton гл. 5).","GHK weights the concentrations by the permeabilities and takes the logarithm of their ratio; when one permeability dominates, V<sub>m</sub> tends to that ion's E. The small share of Na⁺ shifts V<sub>m</sub> from −95 to ≈ −87 mV; the pump brings it back by ≈ 4 mV (Guyton ch. 5).")},
 {q:L("V<sub>m</sub> = −90 mV, E<sub>K</sub> = −95 mV. Нетният ток на K⁺ през каналите на изтичане е:","V<sub>m</sub> = −90 mV, E<sub>K</sub> = −95 mV. The net K⁺ current through the leak channels is:"),
  opts:[L("нулев","zero"),L("голям, навътре","large, inward"),L("малък, навън","small, outward"),L("малък, навътре","small, inward")],a:2,lvl:"U",stg:2,
  why:[L("Нулев е само при V<sub>m</sub> = E<sub>K</sub>.","It is zero only when V<sub>m</sub> = E<sub>K</sub>."),
   L("Навътре би текъл само ако V<sub>m</sub> < E<sub>K</sub>.","It would flow inward only if V<sub>m</sub> < E<sub>K</sub>."),
   L("V<sub>m</sub> − E<sub>K</sub> = +5 mV: малка движеща сила, насочена навън.","V<sub>m</sub> − E<sub>K</sub> = +5 mV: a small driving force, directed outward."),
   L("Знакът е обърнат: при V<sub>m</sub> по-положителен от E<sub>K</sub> катионът излиза.","The sign is reversed: when V<sub>m</sub> is more positive than E<sub>K</sub> the cation leaves.")],
  expl:L("I<sub>K</sub> = g<sub>K</sub>·(V<sub>m</sub> − E<sub>K</sub>). Движещата сила е малка, но g<sub>K</sub> е голяма, затова K⁺ постоянно изтича. Помпата го връща (Guyton гл. 5).","I<sub>K</sub> = g<sub>K</sub>·(V<sub>m</sub> − E<sub>K</sub>). The driving force is small but g<sub>K</sub> is large, so K⁺ leaks out continuously. The pump brings it back (Guyton ch. 5).")},
 {q:L("Колко от K⁺ в една клетка (диаметър 20 µm) трябва да излезе, за да се зареди мембраната до −90 mV (C = 1 µF/cm²)?","How much of the K⁺ in a cell (diameter 20 µm) must leave to charge the membrane to −90 mV (C = 1 µF/cm²)?"),
  opts:[L("0 % — зарядът идва от помпата","0 % — the charge comes from the pump"),L("≈ 0,002 % (5 700/µm²)","≈ 0.002 % (5 700/µm²)"),"≈ 1 %","≈ 50 %"],a:1,lvl:"U",stg:3,
  why:[L("Помпата пряко дава само ≈ −4 mV; останалото е от изтеклия K⁺.","The pump directly provides only ≈ −4 mV; the rest comes from the K⁺ that leaked out."),
   L("Q = C·V = 10⁻¹⁴ F/µm² × 0,09 V ≈ 9·10⁻¹⁶ C ≈ 5 700 заряда/µm², ≈ 1/50 000 от K⁺.","Q = C·V = 10⁻¹⁴ F/µm² × 0.09 V ≈ 9·10⁻¹⁶ C ≈ 5 700 charges/µm², ≈ 1/50 000 of the K⁺."),
   L("Толкова голям дял би променил [K⁺]ᵢ и E<sub>K</sub>; не се случва.","So large a fraction would change [K⁺]ᵢ and E<sub>K</sub>; it does not happen."),
   L("Тогава клетката би загубила градиента си; зарядът е само тънък слой по мембраната.","The cell would then lose its gradient; the charge is only a thin layer at the membrane.")],
  expl:L("Мембраната е кондензатор. Зарядът Q = C·V се разполага в тънък слой до двете ѝ страни, а обемът остава електронеутрален. Затова концентрациите практически не се променят (Guyton гл. 5; Boron гл. 6).","The membrane is a capacitor. The charge Q = C·V sits in a thin layer on either side of it, while the bulk stays electroneutral. So the concentrations practically do not change (Guyton ch. 5; Boron ch. 6).")},
 {q:L("При [Cl⁻]ₑ = 103 и [Cl⁻]ᵢ = 4 mmol/L равновесният потенциал на Cl⁻ е около:","With [Cl⁻]ₑ = 103 and [Cl⁻]ᵢ = 4 mmol/L, the equilibrium potential of Cl⁻ is about:"),
  opts:["−87 mV","−61 mV","0 mV","+87 mV"],a:0,lvl:"U",stg:7,
  why:[L("E<sub>Cl</sub> = (61,5/−1)·log(103/4) ≈ −87 mV.","E<sub>Cl</sub> = (61.5/−1)·log(103/4) ≈ −87 mV."),
   L("61 mV е само наклонът на декада, а съотношението е ≈ 26 пъти.","61 mV is only the slope per decade, and the ratio is ≈ 26-fold."),
   L("Нула е само при равни концентрации.","It is zero only with equal concentrations."),
   L("Знакът е за катион; за анион z = −1 и знакът се обръща.","That is the sign for a cation; for an anion z = −1 and the sign is reversed.")],
  expl:L("За анион E = −61,5·log([Cl⁻]ₑ/[Cl⁻]ᵢ). Повече Cl⁻ вън означава отрицателна вътрешност в равновесие. В мускула Cl⁻ се разпределя пасивно: [Cl⁻]ᵢ се нагласява до ≈ 3,4 mmol/L и E<sub>Cl</sub> = V<sub>m</sub> ≈ −91 mV (както в симулацията).","For an anion E = −61.5·log([Cl⁻]ₑ/[Cl⁻]ᵢ). More Cl⁻ outside means a negative inside at equilibrium. In muscle Cl⁻ is passively distributed: [Cl⁻]ᵢ settles at ≈ 3.4 mmol/L and E<sub>Cl</sub> = V<sub>m</sub> ≈ −91 mV (as in the simulation).")},
 {q:L("Ако P<sub>Na</sub>/P<sub>K</sub> стане 20 (както на върха на АП), към коя стойност отива V<sub>m</sub>?","If P<sub>Na</sub>/P<sub>K</sub> becomes 20 (as at the peak of the AP), which value does V<sub>m</sub> approach?"),
  opts:["E<sub>K</sub> ≈ −95 mV","E<sub>Cl</sub> ≈ −87 mV",L("0 mV (средата между K⁺ и Na⁺)","0 mV (midway between K⁺ and Na⁺)"),L("≈ +48 mV, близо до E<sub>Na</sub> (+62 mV)","≈ +48 mV, close to E<sub>Na</sub> (+62 mV)")],a:3,lvl:"U",stg:7,
  why:[L("Така е при доминираща P<sub>K</sub>, тоест в покой.","That holds when P<sub>K</sub> dominates, i.e. at rest."),
   L("Cl⁻ няма доминираща пропускливост тук.","Cl⁻ does not have the dominant permeability here."),
   L("V<sub>m</sub> не е средата между E<sub>K</sub> и E<sub>Na</sub>; определя го йонът с по-голяма пропускливост.","V<sub>m</sub> is not the midpoint between E<sub>K</sub> and E<sub>Na</sub>; the ion with the greater permeability sets it."),
   L("Na⁺ вече тежи ≈ 90 %: V<sub>m</sub> ≈ +48 mV, под E<sub>Na</sub> ≈ +62 mV.","Na⁺ now weighs ≈ 90 %: V<sub>m</sub> ≈ +48 mV, below E<sub>Na</sub> ≈ +62 mV.")],
  expl:L("GHK претегля концентрациите с пропускливостите и взема логаритъм от отношението им; при една преобладаваща пропускливост V<sub>m</sub> клони към нейния E. В симулацията P<sub>Na</sub>/P<sub>K</sub> = 20 дава ≈ +48 mV (Guyton гл. 5).","GHK weights the concentrations by the permeabilities and takes the logarithm of their ratio; when one permeability dominates, V<sub>m</sub> tends to that ion's E. In the simulation P<sub>Na</sub>/P<sub>K</sub> = 20 gives ≈ +48 mV (Guyton ch. 5).")},
 {q:L("Неврон в ЦНС има P<sub>Na</sub>/P<sub>K</sub> ≈ 0,05 (5 пъти повече от голямото влакно). Потенциалът му на покой е около:","A CNS neuron has P<sub>Na</sub>/P<sub>K</sub> ≈ 0.05 (5 times that of the large fibre). Its resting potential is about:"),
  opts:["−95 mV","−90 mV","−70 mV","−40 mV"],a:2,lvl:"U",stg:5,
  why:[L("Това е E<sub>K</sub>; V<sub>m</sub> е винаги по-положителен при Na⁺ теч.","This is E<sub>K</sub>; with a Na⁺ leak V<sub>m</sub> is always more positive."),
   L("Това е потенциалът при P<sub>Na</sub>/P<sub>K</sub> ≈ 0,01 (големи влакна).","This is the potential at P<sub>Na</sub>/P<sub>K</sub> ≈ 0.01 (large fibres)."),
   L("По-голямата тежест на Na⁺ го изтегля до ≈ −70 mV.","The greater weight of Na⁺ pulls it to ≈ −70 mV."),
   L("Толкова голяма деполяризация изисква P<sub>Na</sub>/P<sub>K</sub> ≈ 0,2–0,3.","So large a depolarisation needs P<sub>Na</sub>/P<sub>K</sub> ≈ 0.2–0.3.")],
  expl:L("При P<sub>Na</sub>/P<sub>K</sub> = 0,05 GHK дава ≈ −69 mV, а с помпата ≈ −71 mV (пресет „Неврон в ЦНС“). Guyton дава ≈ −65 mV за сомата на гръбначномозъчния мотоневрон (гл. 46).","With P<sub>Na</sub>/P<sub>K</sub> = 0.05 GHK gives ≈ −69 mV, and ≈ −71 mV with the pump (preset “CNS neuron”). Guyton gives ≈ −65 mV for the soma of the spinal motor neuron (ch. 46).")},
 {q:L("Мъж с бъбречна недостатъчност: K⁺ 8 mmol/L, на ЕКГ широк QRS. Какъв е механизмът на забавеното провеждане?","A man with renal failure: K⁺ 8 mmol/L, wide QRS on the ECG. What is the mechanism of the slowed conduction?"),
  opts:[L("V<sub>m</sub> ≈ −75 mV и част от Na⁺ каналите се инактивират","V<sub>m</sub> ≈ −75 mV and some Na⁺ channels inactivate"),L("V<sub>m</sub> се хиперполяризира и клетките се отдалечават от прага","V<sub>m</sub> hyperpolarises and the cells move away from threshold"),L("Повече K⁺ изтича, защото градиентът за K⁺ е по-голям","More K⁺ leaks out because the K⁺ gradient is larger"),L("Помпата спира и Na⁺ се натрупва вътре","The pump stops and Na⁺ accumulates inside")],a:0,lvl:"A",stg:4,
  why:[L("V<sub>m</sub> ≈ −75 mV: по-малко налични Na⁺ канали, по-бавен ъп-строук, широк QRS.","V<sub>m</sub> ≈ −75 mV: fewer available Na⁺ channels, a slower upstroke, a wide QRS."),
   L("Това е хипокалиемия.","That is hypokalaemia."),
   L("Градиентът е по-малък (8 срещу 140), а не по-голям.","The gradient is smaller (8 versus 140), not larger."),
   L("Помпата работи; при висок K⁺ навън тя дори не е ограничена.","The pump is working; with high K⁺ outside it is not even limited.")],
  expl:L("E<sub>K</sub> = 61,5·log(8/140) ≈ −76 mV, V<sub>m</sub> ≈ −75 mV. Продължителната деполяризация инактивира Na⁺ каналите и забавя провеждането (Guyton гл. 5). Острите T вълни идват от по-бързата реполяризация.","E<sub>K</sub> = 61.5·log(8/140) ≈ −76 mV, V<sub>m</sub> ≈ −75 mV. The sustained depolarisation inactivates Na⁺ channels and slows conduction (Guyton ch. 5). The peaked T waves come from faster repolarisation.")},
 {q:L("Жена на тиазиден диуретик: K⁺ 2,5 mmol/L, мускулна слабост. Какъв е най-прекият механизъм?","A woman on a thiazide diuretic: K⁺ 2.5 mmol/L, muscle weakness. What is the most direct mechanism?"),
  opts:[L("V<sub>m</sub> се деполяризира и Na⁺ каналите се инактивират","V<sub>m</sub> depolarises and Na⁺ channels inactivate"),L("Помпата спира, защото отвън няма K⁺","The pump stops because there is no K⁺ outside"),L("Cl⁻ навлиза масивно и деполяризира мускула","Cl⁻ enters massively and depolarises the muscle"),L("E<sub>K</sub> и V<sub>m</sub> стават по-отрицателни","E<sub>K</sub> and V<sub>m</sub> become more negative")],a:3,lvl:"A",stg:4,
  why:[L("Това е хиперкалиемия.","That is hyperkalaemia."),
   L("При 2,5 mmol/L помпата работи; афинитетът ѝ за външен K⁺ е висок.","At 2.5 mmol/L the pump works; its affinity for external K⁺ is high."),
   L("Cl⁻ следва V<sub>m</sub> и не е причината.","Cl⁻ follows V<sub>m</sub> and is not the cause."),
   L("E<sub>K</sub> ≈ −108 mV, V<sub>m</sub> ≈ −101 mV: нужна е по-голяма деполяризация до прага.","E<sub>K</sub> ≈ −108 mV, V<sub>m</sub> ≈ −101 mV: a larger depolarisation is needed to reach threshold.")],
  expl:L("По-големият градиент прави E<sub>K</sub> по-отрицателен и мембраната се хиперполяризира, затова възбудимостта пада (Guyton гл. 5). При много тежка хипокалиемия някои мускулни влакна парадоксално се деполяризират; това е извън модела.","The larger gradient makes E<sub>K</sub> more negative and the membrane hyperpolarises, so excitability falls (Guyton ch. 5). In very severe hypokalaemia some muscle fibres paradoxically depolarise; that is outside the model.")},
 {q:L("Към изолирано нервно влакно добавяш уабаин (пълен блок на Na⁺/K⁺-ATP-азата). Какво става с V<sub>m</sub> в първите секунди?","You add ouabain (complete block of the Na⁺/K⁺-ATPase) to an isolated nerve fibre. What happens to V<sub>m</sub> in the first seconds?"),
  opts:[L("Става с ≈ 4 mV по-малко отрицателен","It becomes ≈ 4 mV less negative"),L("Пада до 0 mV, защото помпата създава потенциала","It falls to 0 mV because the pump creates the potential"),L("Хиперполяризира се, защото Na⁺ спира да излиза","It hyperpolarises because Na⁺ stops leaving"),L("Не се променя изобщо","It does not change at all")],a:0,lvl:"A",stg:6,
  why:[L("Изчезва само електрогенният ток на помпата: от ≈ −91 до ≈ −87 mV.","Only the pump's electrogenic current disappears: from ≈ −91 to ≈ −87 mV."),
   L("Типична грешка: потенциалът е от градиентите и теча на K⁺, а те се стопяват бавно.","A typical mistake: the potential comes from the gradients and the K⁺ leak, and they run down slowly."),
   L("Посоката е обратна: изчезва изходящ ток, значи V<sub>m</sub> става по-положителен.","The direction is the opposite: an outward current disappears, so V<sub>m</sub> becomes more positive."),
   L("Електрогенният принос (−4 mV) изчезва веднага.","The electrogenic contribution (−4 mV) disappears at once.")],
  expl:L("Веднага изчезва само ≈ −4 mV (Guyton гл. 5). После Na⁺ се трупа вътре, K⁺ намалява и E<sub>K</sub> бавно се приближава към нулата, затова клетката постепенно се деполяризира.","Only ≈ −4 mV disappears at once (Guyton ch. 5). Then Na⁺ accumulates inside, K⁺ falls and E<sub>K</sub> slowly approaches zero, so the cell gradually depolarises.")},
 {q:L("Пациент с хипонатриемия ([Na⁺] 120 mmol/L). Какво става с потенциала на покой и с върха на АП?","A patient with hyponatraemia ([Na⁺] 120 mmol/L). What happens to the resting potential and to the AP peak?"),
  opts:[L("V<sub>m</sub> се деполяризира с ≈ 20 mV; върхът е по-висок","V<sub>m</sub> depolarises by ≈ 20 mV; the peak is higher"),L("V<sub>m</sub> се хиперполяризира с ≈ 20 mV; върхът не се мени","V<sub>m</sub> hyperpolarises by ≈ 20 mV; the peak does not change"),L("V<sub>m</sub> почти не се мени, а върхът на АП е по-нисък","V<sub>m</sub> hardly changes, but the AP peak is lower"),L("V<sub>m</sub> и върхът не се менят, защото E<sub>Na</sub> не зависи от [Na⁺]ₑ","V<sub>m</sub> and the peak do not change because E<sub>Na</sub> does not depend on [Na⁺]ₑ")],a:2,lvl:"A",stg:5,
  why:[L("При P<sub>Na</sub>/P<sub>K</sub> ≈ 0,01 Na⁺ тежи само ≈ 4 % в покой; промяната е ≈ 1 mV.","With P<sub>Na</sub>/P<sub>K</sub> ≈ 0.01 Na⁺ weighs only ≈ 4 % at rest; the change is ≈ 1 mV."),
   L("Посоката е вярна, но V<sub>m</sub> се мени само с ≈ 1 mV, а върхът на АП пада с ≈ 5 mV (E<sub>Na</sub> +62 → +57).","The direction is right, but V<sub>m</sub> changes by only ≈ 1 mV, and the AP peak falls by ≈ 5 mV (E<sub>Na</sub> +62 → +57)."),
   L("E<sub>Na</sub> = 61,5·log(120/14) ≈ +57 mV; върхът на АП (тежест към Na⁺) пада.","E<sub>Na</sub> = 61.5·log(120/14) ≈ +57 mV; the AP peak (weight shifted to Na⁺) falls."),
   L("E<sub>Na</sub> зависи от [Na⁺]ₑ: пада от +62 на +57 mV.","E<sub>Na</sub> depends on [Na⁺]ₑ: it falls from +62 to +57 mV.")],
  expl:L("В покой тежестта на Na⁺ в GHK е малка, затова V<sub>m</sub> се мени с ≈ 1 mV. На върха на АП Na⁺ доминира и по-ниският E<sub>Na</sub> намалява амплитудата (Guyton гл. 5).","At rest the weight of Na⁺ in GHK is small, so V<sub>m</sub> changes by ≈ 1 mV. At the AP peak Na⁺ dominates and the lower E<sub>Na</sub> reduces the amplitude (Guyton ch. 5).")},
 {q:L("При вродена миотония мутация в ClC-1 почти премахва Cl⁻ проводимостта на скелетния мускул. Какво става с потенциала на покой?","In myotonia congenita a ClC-1 mutation almost abolishes the Cl⁻ conductance of skeletal muscle. What happens to the resting potential?"),
  opts:[L("Деполяризира се с ≈ 20 mV","It depolarises by ≈ 20 mV"),L("Почти не се мени","It hardly changes"),L("Деполяризира се до 0 mV","It depolarises to 0 mV"),L("Става равен на E<sub>K</sub>","It becomes equal to E<sub>K</sub>")],a:1,lvl:"A",stg:7,
  why:[L("Cl⁻ не носи нетен ток в покой, затова премахването му не мести V<sub>m</sub>.","Cl⁻ carries no net current at rest, so removing it does not shift V<sub>m</sub>."),
   L("Cl⁻ е пасивно разпределен и няма нетна движеща сила; V<sub>m</sub> остава ≈ −91 mV.","Cl⁻ is passively distributed and has no net driving force; V<sub>m</sub> stays ≈ −91 mV."),
   L("K⁺ теча и градиентите остават; V<sub>m</sub> не отива до 0.","The K⁺ leak and the gradients remain; V<sub>m</sub> does not go to 0."),
   L("Na⁺ течът остава, затова V<sub>m</sub> е над E<sub>K</sub>.","The Na⁺ leak remains, so V<sub>m</sub> is above E<sub>K</sub>.")],
  expl:L("В симулацията P<sub>Cl</sub> = 0 оставя V<sub>m</sub> ≈ −91 mV. Проблемът е друг: без шунтиращата Cl⁻ проводимост малък ток деполяризира мускула повече и той дава серии от АП (миотония).","In the simulation P<sub>Cl</sub> = 0 leaves V<sub>m</sub> ≈ −91 mV. The problem lies elsewhere: without the shunting Cl⁻ conductance a small current depolarises the muscle more and it fires trains of APs (myotonia).")},
];
const EXP=[
 {q:L("Предскажи: [K⁺]ₑ = 8 mmol/L (хиперкалиемия). Какво става с V<sub>m</sub>?","Predict: [K⁺]ₑ = 8 mmol/L (hyperkalaemia). What happens to V<sub>m</sub>?"),
  opts:[L("Хиперполяризира се (по-отрицателен)","It hyperpolarises (more negative)"),L("Деполяризира се до ≈ −75 mV","It depolarises to ≈ −75 mV"),L("Не се променя: K⁺ е в равновесие","No change: K⁺ is at equilibrium")],a:1,set:{"pre": "hyperK"},
  why:[L("Това става при хипокалиемия.","That happens in hypokalaemia."),
   L("E<sub>K</sub> пада по абсолютна стойност до ≈ −76 mV и V<sub>m</sub> го следва.","E<sub>K</sub> falls in absolute value to ≈ −76 mV and V<sub>m</sub> follows it."),
   L("V<sub>m</sub> следва E<sub>K</sub>, защото K⁺ има най-голяма тежест.","V<sub>m</sub> follows E<sub>K</sub> because K⁺ has the greatest weight.")],
  expl:L("Везната на K⁺ се накланя: химичната сила е по-малка и електричната я уравновесява при по-малко отрицателен V<sub>m</sub>. Клинично: инактивация на Na⁺ каналите и риск от аритмии.","The K⁺ balance tips: the chemical force is smaller and the electrical force balances it at a less negative V<sub>m</sub>. Clinically: Na⁺ channel inactivation and a risk of arrhythmias.")},
 {q:L("Вдигни P<sub>Na</sub>/P<sub>K</sub> до 20 (връх на АП; Cl⁻ не успява да се преразпредели). Къде отива V<sub>m</sub>?","Raise P<sub>Na</sub>/P<sub>K</sub> to 20 (AP peak; Cl⁻ has no time to redistribute). Where does V<sub>m</sub> go?"),
  opts:[L("Към E<sub>K</sub>, както в покой","Towards E<sub>K</sub>, as at rest"),L("Около 0 mV, между E<sub>K</sub> и E<sub>Na</sub>","About 0 mV, between E<sub>K</sub> and E<sub>Na</sub>"),L("Близо до E<sub>Na</sub> (≈ +48 mV)","Close to E<sub>Na</sub> (≈ +48 mV)")],a:2,set:{"pre": "norm", "pNa": 20, "clPas": 0},
  why:[L("Това е при доминираща P<sub>K</sub>.","That is when P<sub>K</sub> dominates."),
   L("V<sub>m</sub> не е средата между E<sub>K</sub> и E<sub>Na</sub>; определя го йонът с по-голяма пропускливост.","V<sub>m</sub> is not the midpoint between E<sub>K</sub> and E<sub>Na</sub>; the ion with the greater permeability sets it."),
   L("Батерията на Na⁺ вече тежи ≈ 90 %.","The Na⁺ battery now weighs ≈ 90 %.")],
  expl:L("На скалата „батерии в паралел“ тежестта минава към Na⁺ и иглата отива близо до E<sub>Na</sub>. Помпата тук пряко почти не влияе, защото проводимостта е огромна.","On the “batteries in parallel” scale the weight shifts to Na⁺ and the needle moves close to E<sub>Na</sub>. Here the pump has almost no direct effect because the conductance is huge.")},
 {q:L("Блокирай помпата (уабаин). С колко се променя V<sub>m</sub> веднага?","Block the pump (ouabain). By how much does V<sub>m</sub> change at once?"),
  opts:[L("С ≈ 4 mV, до ≈ −87 mV","By ≈ 4 mV, to ≈ −87 mV"),L("До 0 mV: потенциалът изчезва","To 0 mV: the potential disappears"),L("С ≈ 40 mV, до ≈ −50 mV","By ≈ 40 mV, to ≈ −50 mV")],a:0,set:{"pre": "ouab"},
  why:[L("Изчезва само електрогенният принос.","Only the electrogenic contribution disappears."),
   L("Градиентите още са на място; те се стопяват бавно.","The gradients are still in place; they run down slowly."),
   L("Помпата пряко дава само ≈ −4 mV.","The pump directly provides only ≈ −4 mV.")],
  expl:L("Пръстенът „3 : 2 : 1“ спира и иглата се връща от V<sub>ss</sub> към дифузионния потенциал по GHK (≈ −87 mV). Моделът показва само острия ефект; бавното изчерпване на градиентите не е моделирано.","The “3 : 2 : 1” ring stops and the needle returns from V<sub>ss</sub> to the GHK diffusion potential (≈ −87 mV). The model shows only the acute effect; the slow run-down of the gradients is not modelled.")},
 {q:L("Намали [Na⁺]ₑ на 120 mmol/L. Колко се мени V<sub>m</sub>?","Lower [Na⁺]ₑ to 120 mmol/L. How much does V<sub>m</sub> change?"),
  opts:[L("≈ 20 mV деполяризация","≈ 20 mV depolarisation"),L("≈ 1 mV — почти нищо","≈ 1 mV — almost nothing"),L("≈ 20 mV хиперполяризация","≈ 20 mV hyperpolarisation")],a:1,set:{"pre": "norm", "Nao": 120},
  why:[L("Na⁺ тежи само ≈ 4 % в покой.","Na⁺ weighs only ≈ 4 % at rest."),
   L("E<sub>Na</sub> пада от +62 на +57 mV, но тежестта му е малка.","E<sub>Na</sub> falls from +62 to +57 mV, but its weight is small."),
   L("Посоката е вярна (V<sub>m</sub> става малко по-отрицателен), но промяната е ≈ 1 mV, не 20.","The direction is right (V<sub>m</sub> becomes slightly more negative), but the change is ≈ 1 mV, not 20.")],
  expl:L("Резката E<sub>Na</sub> се мести, но батерията на Na⁺ е тясна и иглата на V<sub>m</sub> почти стои. При P<sub>Na</sub> ≫ P<sub>K</sub> (АП) същата промяна би имала голям ефект.","The E<sub>Na</sub> mark moves, but the Na⁺ battery is narrow and the V<sub>m</sub> needle hardly moves. With P<sub>Na</sub> ≫ P<sub>K</sub> (AP) the same change would have a large effect.")},
 {q:L("Махни Cl⁻ проводимостта (P<sub>Cl</sub> = 0, блок на ClC-1). Какво става с V<sub>m</sub>?","Remove the Cl⁻ conductance (P<sub>Cl</sub> = 0, ClC-1 block). What happens to V<sub>m</sub>?"),
  opts:[L("Скача към E<sub>K</sub> (≈ −95 mV)","It jumps to E<sub>K</sub> (≈ −95 mV)"),L("Деполяризира се с ≈ 20 mV","It depolarises by ≈ 20 mV"),L("Почти не се променя","It hardly changes")],a:2,set:{"pre": "norm", "pCl": 0},
  why:[L("Na⁺ течът остава, затова V<sub>m</sub> е над E<sub>K</sub>.","The Na⁺ leak remains, so V<sub>m</sub> is above E<sub>K</sub>."),
   L("Cl⁻ не носи нетен ток, значи няма какво да се загуби.","Cl⁻ carries no net current, so there is nothing to lose."),
   L("E<sub>Cl</sub> ≈ V<sub>m</sub>, затова Cl⁻ няма движеща сила.","E<sub>Cl</sub> ≈ V<sub>m</sub>, so Cl⁻ has no driving force.")],
  expl:L("Батерията на Cl⁻ изчезва, но тя е била на същото място като иглата. Губи се шунтът, който стабилизира V<sub>m</sub> срещу малки токове, а не самият потенциал.","The Cl⁻ battery disappears, but it was at the same place as the needle. What is lost is the shunt that stabilises V<sub>m</sub> against small currents, not the potential itself.")},
 {q:L("Охлади до 20 °C (концентрациите са същите). Какво става с E<sub>K</sub> и V<sub>m</sub>?","Cool to 20 °C (same concentrations). What happens to E<sub>K</sub> and V<sub>m</sub>?"),
  opts:[L("По-малко отрицателни (E<sub>K</sub> ≈ −90 mV)","Less negative (E<sub>K</sub> ≈ −90 mV)"),L("По-отрицателни (E<sub>K</sub> ≈ −100 mV)","More negative (E<sub>K</sub> ≈ −100 mV)"),L("Не се променят: T не влиза в Нернст","No change: T is not in the Nernst equation")],a:0,set:{"pre": "norm", "T": 20},
  why:[L("RT/F пада от 26,7 на 25,3 mV, затова всички E и V<sub>m</sub> се свиват с ≈ 5 %.","RT/F falls from 26.7 to 25.3 mV, so every E and V<sub>m</sub> shrink by ≈ 5 %."),
   L("Посоката е обратна: по-ниска T дава по-малко RT/F.","The direction is the opposite: a lower T gives a smaller RT/F."),
   L("Уравнението на Нернст съдържа T.","The Nernst equation contains T.")],
  expl:L("E = (RT/zF)·ln(Cₑ/Cᵢ): ефектът на температурата е линеен по абсолютната T (310 → 293 K). В организма охлаждането забавя и помпата, а това моделът не включва.","E = (RT/zF)·ln(Cₑ/Cᵢ): the temperature effect is linear in absolute T (310 → 293 K). In the body cooling also slows the pump, which the model does not include.")},
];
const gl=[
 {t:L("Равновесен (Нернстов) потенциал","Equilibrium (Nernst) potential"),re:"равновес[а-я]* потенциал[а-я]*|[Нн]ернстов[а-я]* потенциал[а-я]*",d:L("Напрежението, при което електричната сила точно уравновесява химичната за даден йон и нетният му поток е нула. E = (61,5/z)·log([X]ₑ/[X]ᵢ) mV при 37 °C. E<sub>K</sub> ≈ −95, E<sub>Na</sub> ≈ +62, E<sub>Cl</sub> ≈ −87 mV.","The voltage at which the electrical force exactly balances the chemical force for a given ion and its net flux is zero. E = (61.5/z)·log([X]ₑ/[X]ᵢ) mV at 37 °C. E<sub>K</sub> ≈ −95, E<sub>Na</sub> ≈ +62, E<sub>Cl</sub> ≈ −87 mV.")},
 {t:L("Уравнение на Goldman–Hodgkin–Katz","Goldman–Hodgkin–Katz equation"),re:"Goldman|GHK|[Гг]олдман[а-я]*",d:L("Дава мембранния потенциал при няколко пропускливи йона: претегля концентрациите им с пропускливостите и взема логаритъм от отношението. При една преобладаваща пропускливост V<sub>m</sub> клони към равновесния потенциал на този йон.","Gives the membrane potential with several permeant ions: it weights their concentrations by the permeabilities and takes the logarithm of the ratio. When one permeability dominates, V<sub>m</sub> tends to the equilibrium potential of that ion.")},
 {t:L("Потенциал на покой","Resting potential"),re:"потенциал[а-я]* на покой",d:L("Мембранният потенциал на невъзбудена клетка: ≈ −90 mV в големи нервни влакна и скелетен мускул, ≈ −65…−70 mV в невроните на ЦНС. Създава се от K⁺ теча, малкия Na⁺ теч и електрогенната помпа.","The membrane potential of an unexcited cell: ≈ −90 mV in large nerve fibres and skeletal muscle, ≈ −65…−70 mV in CNS neurons. It is created by the K⁺ leak, the small Na⁺ leak and the electrogenic pump.")},
 {t:L("Движеща сила","Driving force"),re:"движещ[а-я]* сил[а-я]*",d:L("Разликата V<sub>m</sub> − E<sub>X</sub>. Определя посоката и големината на нетния поток на йона: I<sub>X</sub> = g<sub>X</sub>·(V<sub>m</sub> − E<sub>X</sub>). За Na⁺ в покой е ≈ −150 mV, за K⁺ само ≈ +4 mV.","The difference V<sub>m</sub> − E<sub>X</sub>. It sets the direction and size of the net flux of the ion: I<sub>X</sub> = g<sub>X</sub>·(V<sub>m</sub> − E<sub>X</sub>). For Na⁺ at rest it is ≈ −150 mV, for K⁺ only ≈ +4 mV.")},
 {t:L("Пропускливост","Permeability"),re:"пропускливост[а-я]*",d:L("Колко лесно даден йон минава през мембраната (P, cm/s); зависи от броя на отворените канали. В покой P<sub>K</sub> ≈ 100 × P<sub>Na</sub>; на върха на АП съотношението се обръща.","How easily an ion crosses the membrane (P, cm/s); it depends on the number of open channels. At rest P<sub>K</sub> ≈ 100 × P<sub>Na</sub>; at the AP peak the ratio is reversed.")},
 {t:L("K⁺ канали на изтичане (K2P)","K⁺ leak channels (K2P)"),re:"канал[а-я]* на изтичане|K2P|двупор[а-я]*",d:L("K⁺ канали, отворени в покой и независими от напрежението (двупорни K2P, напр. TWIK-1; във влакната и Kir). Те правят мембраната най-пропусклива за K⁺ и държат V<sub>m</sub> близо до E<sub>K</sub>.","K⁺ channels that are open at rest and voltage-independent (two-pore K2P, e.g. TWIK-1; in the fibres also Kir). They make the membrane most permeable to K⁺ and keep V<sub>m</sub> close to E<sub>K</sub>.")},
 {t:L("Електрогенна помпа","Electrogenic pump"),re:"електрогенн[а-я]*",d:L("Помпа, която мести нетно заряд. Na⁺/K⁺-ATP-азата изнася 3 Na⁺ и внася 2 K⁺ (1 заряд навън на цикъл) и добавя пряко ≈ −4 mV към потенциала на покой (Guyton).","A pump that moves net charge. The Na⁺/K⁺-ATPase exports 3 Na⁺ and imports 2 K⁺ (1 charge out per cycle) and directly adds ≈ −4 mV to the resting potential (Guyton).")},
 {t:L("Мембранен капацитет","Membrane capacitance"),re:"капацитет[а-я]*|кондензатор[а-я]*",d:L("Мембраната е кондензатор с ≈ 1 µF/cm². Q = C·V: при −90 mV по нея има ≈ 5 700 некомпенсирани заряда на µm², нищожна част от йоните в клетката.","The membrane is a capacitor of ≈ 1 µF/cm². Q = C·V: at −90 mV it carries ≈ 5 700 uncompensated charges per µm², a negligible fraction of the ions in the cell.")},
 {t:L("Хиперкалиемия","Hyperkalaemia"),re:"хиперкалиеми[а-я]*",d:L("[K⁺] в плазмата > 5,0 mmol/L. E<sub>K</sub> и V<sub>m</sub> стават по-малко отрицателни, Na⁺ каналите се инактивират, провеждането се забавя (широк QRS) и има риск от аритмии.","Plasma [K⁺] > 5.0 mmol/L. E<sub>K</sub> and V<sub>m</sub> become less negative, Na⁺ channels inactivate, conduction slows (wide QRS) and there is a risk of arrhythmias.")},
 {t:L("Хипокалиемия","Hypokalaemia"),re:"хипокалиеми[а-я]*",d:L("[K⁺] в плазмата < 3,5 mmol/L. E<sub>K</sub> и V<sub>m</sub> стават по-отрицателни, клетката е по-далеч от прага и мускулите отслабват.","Plasma [K⁺] < 3.5 mmol/L. E<sub>K</sub> and V<sub>m</sub> become more negative, the cell is further from threshold and the muscles weaken.")},
];
/*GEN:END*/

// ---------- ИЗГЛЕД: 3D по етапи → пресети и плъзгачи → статистики → везни → бележка → експерименти ----------
function view(main){
  S.p=M.params0();S.s=M.init(S.p);S.pre="norm";
  const B44=' style="min-height:44px"';
  main.innerHTML=`<h2>${T_(book.title)}</h2><p class="lead">${T_(L("Седем етапа в 3D показват откъде идва потенциалът на покой. Отдолу променяй концентрациите и пропускливостите и гледай двете везни: силите върху всеки йон и батериите в паралел.","Seven 3D stages show where the resting potential comes from. Below, change the concentrations and permeabilities and watch the two balances: the forces on each ion and the batteries in parallel."))}</p>
  <div class="card" style="padding:12px">
   <div class="btns" id="ghkPre" role="group" aria-label="${T_(L("Състояния","Conditions"))}">${Object.entries(PRE).map(([k,v])=>`<button class="b" data-pre="${k}" aria-pressed="false"${B44}>${T_(v.n)}</button>`).join("")}</div>
   <div id="ghkSl" style="display:grid;grid-template-columns:repeat(auto-fit,minmax(230px,1fr));gap:0 18px"></div>
   <div class="btns"><button class="b" id="ghkMore" aria-expanded="false" aria-controls="ghkX"${B44}>${T_(L("Още концентрации","More concentrations"))}</button></div>
   <div id="ghkX" hidden style="grid-template-columns:repeat(auto-fit,minmax(230px,1fr));gap:0 18px"></div>
   <div class="stats" id="ghkS" style="margin-top:8px"></div>
   <canvas id="ghkC" style="width:100%;height:300px;display:block;margin-top:6px"></canvas>
   <div class="legend"><span><i class="dot" style="background:${COL.k}"></i>K⁺</span><span><i class="dot" style="background:${COL.na}"></i>Na⁺</span><span><i class="dot" style="background:${COL.cl}"></i>Cl⁻</span><span><i class="box" style="background:${COL.chem}"></i>${T_(L("химична сила (градиент), mV","chemical force (gradient), mV"))}</span><span><i class="box" style="background:${COL.el}"></i>${T_(L("електрична сила (заряд), mV","electrical force (charge), mV"))}</span><span><i class="box" style="background:var(--ink)"></i>${T_(L("опората е мембранният потенциал","the fulcrum is the membrane potential"))}</span></div>
   <p style="font-size:14px;color:var(--muted);margin:2px 2px 10px">${T_(L("Височината на всяко блокче е тежестта на йона (делът му в общата проводимост). Везната стои хоризонтално, когато опората е под центъра на тежестта: това е V<sub>m</sub>. Помпата я измества с още няколко mV наляво.","The height of each block is the weight of the ion (its share of the total conductance). The beam is level when the fulcrum is under the centre of mass: that is V<sub>m</sub>. The pump shifts it a few more mV to the left."))}</p>
   <div style="overflow-x:auto;-webkit-overflow-scrolling:touch"><table class="t" id="ghkT" style="min-width:430px"></table></div>
   <div class="note" id="ghkN" style="min-height:4.2em"></div>
   <div class="note">V<sub>m</sub> = (RT/F)·ln[(P<sub>K</sub>[K⁺]ₑ + P<sub>Na</sub>[Na⁺]ₑ + P<sub>Cl</sub>[Cl⁻]ᵢ) / (P<sub>K</sub>[K⁺]ᵢ + P<sub>Na</sub>[Na⁺]ᵢ + P<sub>Cl</sub>[Cl⁻]ₑ)]. ${T_(L("Моделът показва острия ефект: концентрациите не се променят сами. Помпата е постоянен изходящ ток, който при нормата дава −4 mV (Guyton, гл. 5).","The model shows the acute effect: the concentrations do not change by themselves. The pump is a constant outward current that gives −4 mV under normal conditions (Guyton, ch. 5)."))}</div>
  </div>
  <h3>${T_(L("Експерименти","Experiments"))}</h3><div id="ex"></div>`;
  const $q=s=>main.querySelector(s),cv=$q("#ghkC"),c1=$q("#ghkSl"),c2=$q("#ghkX"),SL={};
  let dirty=1,lastW=0;
  const touch=()=>{S.pre="";dirty=1;sync(false)};
  const mk=(par,k,o)=>{SL[k]=slider(par,o,()=>{S.p[k]=SL[k].get();touch()});SL[k].inp=par.lastElementChild.querySelector("input")};
  mk(c1,"Ko",{label:T_(L("[K⁺]ₑ извън клетката","[K⁺]ₑ outside the cell")),min:1,max:12,step:0.1,value:S.p.Ko,d:1,unit:"mmol/L",hint:T_(L("норма 3,5–5,0 mmol/L","normal 3.5–5.0 mmol/L"))});
  {// P_Na/P_K: логаритмичен плъзгач 0,005 … 20
    const sh=x=>x<0.1?f(x,3):x<1?f(x,2):f(x,1),lg=v=>Math.log10(cl(v,0.005,20));
    const r=slider(c1,{label:"P<sub>Na</sub> / P<sub>K</sub>",min:-2.3,max:1.3,step:0.01,value:lg(S.p.pNa),hint:T_(L("логаритмична скала; покой ≈ 0,01, връх на АП ≈ 20","logarithmic scale; rest ≈ 0.01, AP peak ≈ 20")),show:v=>sh(+Math.pow(10,v).toPrecision(2))},()=>{S.p.pNa=cl(+Math.pow(10,r.get()).toPrecision(2),0.005,20);touch()});
    SL.pNa={get:()=>S.p.pNa,set:v=>r.set(lg(v))}}
  mk(c1,"pCl",{label:"P<sub>Cl</sub> / P<sub>K</sub>",min:0,max:3,step:0.01,value:S.p.pCl,d:2,hint:T_(L("0 = блок на ClC-1 (миотония)","0 = ClC-1 block (myotonia)"))});
  mk(c1,"T",{label:T_(L("Температура","Temperature")),min:20,max:42,step:0.5,value:S.p.T,d:1,unit:"°C",hint:"RT/F = 26,7 mV (37 °C)"});
  {const r=slider(c1,{label:T_(L("Na⁺/K⁺ помпа","Na⁺/K⁺ pump")),min:0,max:100,step:1,value:S.p.pump*100,unit:"%",hint:T_(L("0 % = уабаин (пълен блок)","0 % = ouabain (complete block)"))},()=>{S.p.pump=r.get()/100;touch()});
    SL.pump={get:()=>S.p.pump,set:v=>r.set(Math.round(v*100))}}
  mk(c2,"Ki",{label:T_(L("[K⁺]ᵢ в клетката","[K⁺]ᵢ inside the cell")),min:80,max:160,step:1,value:S.p.Ki,unit:"mmol/L"});
  mk(c2,"Nao",{label:T_(L("[Na⁺]ₑ извън клетката","[Na⁺]ₑ outside the cell")),min:100,max:170,step:1,value:S.p.Nao,unit:"mmol/L",hint:T_(L("норма 135–145 mmol/L","normal 135–145 mmol/L"))});
  mk(c2,"Nai",{label:T_(L("[Na⁺]ᵢ в клетката","[Na⁺]ᵢ inside the cell")),min:5,max:40,step:1,value:S.p.Nai,unit:"mmol/L"});
  mk(c2,"Clo",{label:T_(L("[Cl⁻]ₑ извън клетката","[Cl⁻]ₑ outside the cell")),min:80,max:130,step:1,value:S.p.Clo,unit:"mmol/L"});
  mk(c2,"Cli",{label:T_(L("[Cl⁻]ᵢ в клетката","[Cl⁻]ᵢ inside the cell")),min:2,max:40,step:1,value:S.p.Cli,unit:"mmol/L",hint:T_(L("действа само при фиксиран [Cl⁻]ᵢ","acts only with fixed [Cl⁻]ᵢ"))});
  mk(c2,"Cao",{label:T_(L("[Ca²⁺]ₑ извън клетката","[Ca²⁺]ₑ outside the cell")),min:0.5,max:3,step:0.1,value:S.p.Cao,d:1,unit:"mmol/L",hint:T_(L("променя само E<sub>Ca</sub>","changes only E<sub>Ca</sub>"))});
  {const r=slider(c2,{label:T_(L("[Ca²⁺]ᵢ в клетката","[Ca²⁺]ᵢ inside the cell")),min:50,max:1000,step:10,value:S.p.Cai*1e6,unit:"nmol/L"},()=>{S.p.Cai=r.get()*1e-6;touch()});
    SL.Cai={get:()=>S.p.Cai,set:v=>r.set(Math.round(v*1e6))}}
  const tg=document.createElement("div");tg.className="ctrl";
  tg.innerHTML=`<label><span>${T_(L("Разпределение на Cl⁻","Cl⁻ distribution"))}</span></label><div class="toggle" id="ghkCl" role="group"><button data-v="1"${B44}>${T_(L("Пасивно (мускул)","Passive (muscle)"))}</button><button data-v="0"${B44}>${T_(L("Фиксиран [Cl⁻]ᵢ (неврон)","Fixed [Cl⁻]ᵢ (neuron)"))}</button></div><div class="hint">${T_(L("Пасивно: Cl⁻ се нагажда, докато E<sub>Cl</sub> = V<sub>m</sub>. Фиксиран: [Cl⁻]ᵢ се задава от плъзгача.","Passive: Cl⁻ adjusts until E<sub>Cl</sub> = V<sub>m</sub>. Fixed: [Cl⁻]ᵢ is set by the slider."))}</div>`;
  c2.appendChild(tg);
  tg.querySelectorAll("button").forEach(b=>b.onclick=()=>{S.p.clPas=+b.dataset.v;touch()});
  // sync(all): плъзгачите от S.p (след пресет); винаги: активният пресет, превключвателят и достъпността на [Cl⁻]ᵢ
  function sync(all){
    if(all)Object.keys(SL).forEach(k=>SL[k].set(S.p[k]));
    main.querySelectorAll("[data-pre]").forEach(b=>{const on=b.dataset.pre===S.pre;b.classList.toggle("primary",on);b.setAttribute("aria-pressed",on?"true":"false")});
    tg.querySelectorAll("button").forEach(b=>{const on=+b.dataset.v===S.p.clPas;b.classList.toggle("on",on);b.setAttribute("aria-pressed",on?"true":"false")});
    if(SL.Cli.inp){SL.Cli.inp.disabled=!!S.p.clPas;SL.Cli.inp.style.opacity=S.p.clPas?"0.45":""}
  }
  // пресетът първо връща нормата, после прилага своите стойности; Vm се плъзга към новото равновесие
  const setP=(k,extra)=>{S.p=Object.assign(M.params0(),(PRE[k]||PRE.norm).set,extra||{});S.pre=extra&&Object.keys(extra).length?"":k;dirty=1;sync(true)};
  main.querySelectorAll("[data-pre]").forEach(b=>b.onclick=()=>setP(b.dataset.pre));
  const more=$q("#ghkMore");more.onclick=()=>{const open=c2.hidden;c2.hidden=!open;c2.style.display=open?"grid":"";more.setAttribute("aria-expanded",open?"true":"false");more.classList.toggle("primary",open)};
  sync(true);
  experiments($q("#ex"),EXP,ID,e=>{const o=Object.assign({},e||{}),k=o.pre||"norm";delete o.pre;setP(k,o);cv.scrollIntoView({behavior:"smooth",block:"center"})});
  const paint=()=>{const wide=cv.clientWidth>=620,h=wide?300:470;if(cv.__h!==h){cv.__h=h;cv.style.height=h+"px"}
    const r=rcv(cv);if(!r)return false;lastW=r.W;draw(r.g,r.W,r.H,wide);return true};
  const texts=()=>{$q("#ghkS").innerHTML=statsHT();$q("#ghkT").innerHTML=tableHT();const n=$q("#ghkN"),h=noteHT();if(n.__h!==h){n.__h=h;n.innerHTML=h;if(typeof linkTerms==="function")linkTerms(n)}};
  let fr=0;
  rLoop(cv,dt=>{
    // τm = 10 ms е твърде бързо за окото: моделното време тече 30 пъти по-бавно от реалното (≈ 0,3 s до новото равновесие)
    const v0=S.s.Vm,tg_=M.vss(S.p).Vss;
    if(Math.abs(tg_-v0)<0.02){S.s.Vm=tg_;S.s.t+=dt*30}else M.step(S.s,S.p,dt*30);
    const mov=Math.abs(S.s.Vm-v0)>1e-4;
    if(!dirty&&!mov&&cv.clientWidth===lastW)return;
    if(paint()&&(dirty||++fr%4===0||!(Math.abs(S.s.Vm-tg_)>0.02))){texts();dirty=0}
  });
  // 3D: поетапният изглед стои над контролите; чете състоянието във всеки кадър
  const card=main.querySelector(".card");
  if(!(window.SEC3D&&SEC3D[ID])||!card)return;
  const box=document.createElement("div"),h=innerWidth<=700?Math.min(460,Math.round(innerHeight*0.62)):460;
  box.innerHTML=typeof wrap3D==="function"?wrap3D("w3"+ID,h):`<div id="w3${ID}" style="height:${h}px"></div>`;
  const w3=box.firstElementChild;card.parentNode.insertBefore(w3,card);
  const GS={},get=()=>{Object.assign(GS,S.s,D_());GS.p=S.p;return GS};   // един и същ обект във всеки кадър, без нови заделяния
  try{const stop=SEC3D[ID].mount(w3,get);if(typeof stop==="function")(window.__cleanups=window.__cleanups||[]).push(stop)}catch(e){console.error(e)}
}

// ---------- ТЕОРИЯ: цел → норма → механизъм → регулация → клиника → запомни ----------
const li=a=>"<ul>"+a.map(x=>`<li>${x}</li>`).join("")+"</ul>";
const fig=n=>{try{return typeof BF!=="undefined"&&BF[n]?BF[n]():undefined}catch(e){return undefined}};
const book={
 title:L("Мембранен потенциал на покой (Нернст, GHK)","Resting membrane potential (Nernst, GHK)"),
 lead:L("Вътрешността на всяка клетка е отрицателна спрямо външността. Потенциалът на покой идва от три неща: градиентите, които прави помпата, K⁺ теча и малкия Na⁺ теч.","The inside of every cell is negative relative to the outside. The resting potential comes from three things: the gradients built by the pump, the K⁺ leak and the small Na⁺ leak."),
 adv:L("3D по етапи, везна на силите и батерии в паралел · Guyton & Hall, гл. 5","staged 3D, balance of forces and batteries in parallel · Guyton & Hall, ch. 5"),
 secs:[
  {h:L("Цел","Goal"),html:"<p>"+L("Да разбереш защо клетката в покой е на ≈ −90 mV, а не на E<sub>K</sub> или на 0 mV. Да смяташ равновесния потенциал по Нернст и да предвиждаш как V<sub>m</sub> се мени при хипер- и хипокалиемия, при блок на помпата и при промяна на пропускливостите.","To understand why a resting cell sits at ≈ −90 mV and not at E<sub>K</sub> or at 0 mV. To calculate the equilibrium potential with the Nernst equation and to predict how V<sub>m</sub> changes in hyper- and hypokalaemia, with pump block and when the permeabilities change.")+"</p>"},
  {h:L("Норма","Normal values"),fig:fig("ions"),cap:L("Концентрации от двете страни на мембраната в mmol/L (Guyton, гл. 4; Na⁺ вътре 14 mmol/L е по гл. 5).","Concentrations on the two sides of the membrane in mmol/L (Guyton, ch. 4; intracellular Na⁺ 14 mmol/L is from ch. 5)."),html:li([
   L("Концентрации вън / вътре (mmol/L): Na⁺ 142 / 14, K⁺ 4 / 140, Cl⁻ 103 / 4, Ca²⁺ 1,2 / 0,0001.","Concentrations outside / inside (mmol/L): Na⁺ 142 / 14, K⁺ 4 / 140, Cl⁻ 103 / 4, Ca²⁺ 1.2 / 0.0001."),
   L("Равновесни потенциали при 37 °C: E<sub>K</sub> ≈ −95 mV, E<sub>Na</sub> ≈ +62 mV, E<sub>Cl</sub> ≈ −87 mV, E<sub>Ca</sub> ≈ +125 mV. Guyton закръгля до −94 и +61 mV.","Equilibrium potentials at 37 °C: E<sub>K</sub> ≈ −95 mV, E<sub>Na</sub> ≈ +62 mV, E<sub>Cl</sub> ≈ −87 mV, E<sub>Ca</sub> ≈ +125 mV. Guyton rounds to −94 and +61 mV."),
   L("E<sub>Cl</sub> ≈ −87 mV е за [Cl⁻]ᵢ = 4 mmol/L. При пасивно разпределение [Cl⁻]ᵢ се нагласява до ≈ 3,4 mmol/L и E<sub>Cl</sub> = V<sub>m</sub> ≈ −91 mV (както в симулацията).","E<sub>Cl</sub> ≈ −87 mV is for [Cl⁻]ᵢ = 4 mmol/L. With passive distribution [Cl⁻]ᵢ settles at ≈ 3.4 mmol/L and E<sub>Cl</sub> = V<sub>m</sub> ≈ −91 mV (as in the simulation)."),
   L("Потенциал на покой: ≈ −90 mV в големите нервни влакна и скелетния мускул, ≈ −65…−70 mV в невроните на ЦНС, ≈ −55 mV в гладкия мускул.","Resting potential: ≈ −90 mV in large nerve fibres and skeletal muscle, ≈ −65…−70 mV in CNS neurons, ≈ −55 mV in smooth muscle."),
   L("Пропускливост в покой: P<sub>K</sub> ≈ 100 × P<sub>Na</sub>.","Permeability at rest: P<sub>K</sub> ≈ 100 × P<sub>Na</sub>."),
   L("RT/F = 26,7 mV при 37 °C; 2,303·RT/F = 61,5 mV на 10-кратна промяна на концентрацията. Мембранен капацитет ≈ 1 µF/cm².","RT/F = 26.7 mV at 37 °C; 2.303·RT/F = 61.5 mV per 10-fold change in concentration. Membrane capacitance ≈ 1 µF/cm².")])},
  {h:L("Механизъм","Mechanism"),fig:fig("nernst"),cap:L("K⁺ излиза по градиента си, докато електричната сила уравновеси химичната.","K⁺ leaves down its gradient until the electrical force balances the chemical force."),html:li([
   L("<b>Помпата прави градиентите.</b> Na⁺/K⁺-ATP-азата изнася 3 Na⁺ и внася 2 K⁺ на цикъл с енергия от ATP. Градиентите са запасената енергия на клетката.","<b>The pump builds the gradients.</b> The Na⁺/K⁺-ATPase exports 3 Na⁺ and imports 2 K⁺ per cycle using ATP. The gradients are the cell's stored energy."),
   L("<b>K⁺ изтича.</b> В покой са отворени главно K⁺ каналите на изтичане (K2P, Kir). K⁺ излиза по градиента си и оставя вътре аниони без двойка.","<b>K⁺ leaks out.</b> At rest mainly the K⁺ leak channels (K2P, Kir) are open. K⁺ leaves down its gradient and leaves unpaired anions inside."),
   L("<b>Везна на силите.</b> Химичната сила бута K⁺ навън, електричната го дърпа навътре. Двете се изравняват при равновесния потенциал: E = (61,5 / z)·log(Cₑ / Cᵢ) mV. За анион (z = −1) знакът се обръща.","<b>Balance of forces.</b> The chemical force pushes K⁺ out and the electrical force pulls it in. They balance at the equilibrium potential: E = (61.5 / z)·log(Cₑ / Cᵢ) mV. For an anion (z = −1) the sign is reversed."),
   L("<b>Малко йони, голям ефект.</b> Мембраната е кондензатор: Q = C·V. За −90 mV излизат ≈ 5 700 K⁺ на µm², около 1/50 000 от K⁺ в клетка с диаметър 20 µm. Концентрациите не се променят.","<b>Few ions, large effect.</b> The membrane is a capacitor: Q = C·V. For −90 mV ≈ 5 700 K⁺ per µm² leave, about 1/50 000 of the K⁺ in a cell 20 µm across. The concentrations do not change."),
   L("<b>Na⁺ теч.</b> За Na⁺ и двете сили сочат навътре (движеща сила ≈ −150 mV). Затова и при P<sub>Na</sub>/P<sub>K</sub> ≈ 0,01 той изтегля V<sub>m</sub> от −95 до ≈ −87 mV. Уравнението на GHK претегля концентрациите с пропускливостите и взема логаритъм от отношението им; при една преобладаваща пропускливост V<sub>m</sub> клони към нейния E.","<b>Na⁺ leak.</b> For Na⁺ both forces point inward (driving force ≈ −150 mV). So even at P<sub>Na</sub>/P<sub>K</sub> ≈ 0.01 it pulls V<sub>m</sub> from −95 to ≈ −87 mV. The GHK equation weights the concentrations by the permeabilities and takes the logarithm of their ratio; when one permeability dominates, V<sub>m</sub> tends to that ion's E."),
   L("<b>Батерии в паралел.</b> Всеки йон е батерия с напрежение E. По хордовото уравнение V<sub>m</sub> е средната им, претеглена с проводимостите. В модела (P<sub>Cl</sub>/P<sub>K</sub> = 0,45, аксон на калмар): K⁺ ≈ 70 %, Cl⁻ ≈ 25 %, Na⁺ ≈ 4 %. В скелетния мускул Cl⁻ носи ≈ 70–80 % от проводимостта в покой (Boron, гл. 6).","<b>Batteries in parallel.</b> Each ion is a battery with voltage E. By the chord conductance equation V<sub>m</sub> is their mean weighted by the conductances. In the model (P<sub>Cl</sub>/P<sub>K</sub> = 0.45, squid axon): K⁺ ≈ 70 %, Cl⁻ ≈ 25 %, Na⁺ ≈ 4 %. In skeletal muscle Cl⁻ carries ≈ 70–80 % of the resting conductance (Boron, ch. 6)."),
   L("<b>Помпата добавя ≈ −4 mV.</b> На всеки цикъл излиза един положителен заряд повече: от −87 до ≈ −91 mV. Стойността −4 mV е по Guyton; при строг баланс на потоците е ≈ −2…−3 mV.","<b>The pump adds ≈ −4 mV.</b> Each cycle exports one more positive charge than it imports: from −87 to ≈ −91 mV. The value −4 mV is from Guyton; with a strict flux balance it is ≈ −2…−3 mV."),
   L("<b>Cl⁻ следва.</b> В скелетния мускул Cl⁻ се разпределя пасивно: E<sub>Cl</sub> = V<sub>m</sub> и нетен ток няма. Cl⁻ не задава V<sub>m</sub>, а го стабилизира.","<b>Cl⁻ follows.</b> In skeletal muscle Cl⁻ is passively distributed: E<sub>Cl</sub> = V<sub>m</sub> and there is no net current. Cl⁻ does not set V<sub>m</sub>; it stabilises it.")])},
  {h:L("Регулация","Regulation"),fig:fig("rest"),cap:L("Три стъпки до потенциала на покой. Guyton закръгля: −94 → −86 → −90 mV; моделът дава −95 → −87 → −91 mV.","Three steps to the resting potential. Guyton rounds: −94 → −86 → −90 mV; the model gives −95 → −87 → −91 mV."),html:li([
   L("<b>[K⁺]ₑ</b> е най-силният фактор: V<sub>m</sub> следва E<sub>K</sub>. Затова плазменият K⁺ се държи в тесни граници (3,5–5,0 mmol/L).","<b>[K⁺]ₑ</b> is the strongest factor: V<sub>m</sub> follows E<sub>K</sub>. That is why plasma K⁺ is kept within narrow limits (3.5–5.0 mmol/L)."),
   L("<b>Пропускливостите.</b> Повече отворени K⁺ канали приближават V<sub>m</sub> към E<sub>K</sub>; повече Na⁺ канали го деполяризират. На върха на АП P<sub>Na</sub>/P<sub>K</sub> ≈ 20 и V<sub>m</sub> ≈ +48 mV.","<b>The permeabilities.</b> More open K⁺ channels bring V<sub>m</sub> closer to E<sub>K</sub>; more Na⁺ channels depolarise it. At the AP peak P<sub>Na</sub>/P<sub>K</sub> ≈ 20 and V<sub>m</sub> ≈ +48 mV."),
   L("<b>[Na⁺]ₑ</b> почти не мести потенциала на покой (тежест ≈ 4 %), но определя височината на АП.","<b>[Na⁺]ₑ</b> hardly moves the resting potential (weight ≈ 4 %), but it sets the height of the AP."),
   L("<b>Помпата.</b> Пряко дава ≈ −4 mV. Непряко поддържа градиентите с часове. Инсулинът и β₂-агонистите я стимулират и свалят [K⁺]ₑ.","<b>The pump.</b> Directly it gives ≈ −4 mV. Indirectly it maintains the gradients for hours. Insulin and β₂-agonists stimulate it and lower [K⁺]ₑ."),
   L("<b>Температурата</b> влиза чрез RT/F: при 20 °C всички равновесни потенциали са с ≈ 5 % по-малки.","<b>Temperature</b> enters through RT/F: at 20 °C every equilibrium potential is ≈ 5 % smaller.")])},
  {h:L("Клиника","Clinical"),html:li([
   L("<b>Хиперкалиемия</b> (над 5,0 mmol/L; бъбречна недостатъчност, ацидоза, K⁺-съхраняващи диуретици). При 8 mmol/L V<sub>m</sub> ≈ −75 mV: Na⁺ каналите се инактивират, провеждането се забавя, QRS се разширява и има риск от камерно мъждене.","<b>Hyperkalaemia</b> (above 5.0 mmol/L; renal failure, acidosis, K⁺-sparing diuretics). At 8 mmol/L V<sub>m</sub> ≈ −75 mV: Na⁺ channels inactivate, conduction slows, the QRS widens and there is a risk of ventricular fibrillation."),
   L("<b>Хипокалиемия</b> (под 3,5 mmol/L; диуретици, повръщане, диария). При 2,5 mmol/L V<sub>m</sub> ≈ −101 mV: мускулна слабост, запек, U вълни на ЕКГ.","<b>Hypokalaemia</b> (below 3.5 mmol/L; diuretics, vomiting, diarrhoea). At 2.5 mmol/L V<sub>m</sub> ≈ −101 mV: muscle weakness, constipation, U waves on the ECG."),
   L("<b>Уабаин и дигоксин</b> блокират помпата. Веднага изчезват само ≈ 4 mV. После градиентите бавно се стопяват и клетката се деполяризира. Същото става при исхемия, когато липсва ATP.","<b>Ouabain and digoxin</b> block the pump. Only ≈ 4 mV disappears at once. Then the gradients slowly run down and the cell depolarises. The same happens in ischaemia, when ATP is lacking."),
   L("<b>Вродена миотония</b> (мутация в ClC-1). Без Cl⁻ проводимост потенциалът на покой е същият, но липсва шунтът: мускулът дава серии от АП и се отпуска бавно.","<b>Myotonia congenita</b> (ClC-1 mutation). Without Cl⁻ conductance the resting potential is the same, but the shunt is missing: the muscle fires trains of APs and relaxes slowly."),
   L("<b>Честа грешка:</b> „помпата създава потенциала“. Пряко тя дава само ≈ −4 mV. Останалото е K⁺ течът по градиента, който тя поддържа.","<b>A common mistake:</b> “the pump creates the potential”. Directly it gives only ≈ −4 mV. The rest is the K⁺ leak down the gradient that the pump maintains.")])}
 ],
 key:[
  L("<b>Везна на силите:</b> химична срещу електрична. Изравняват се при E = (61,5 / z)·log(Cₑ / Cᵢ).","<b>Balance of forces:</b> chemical versus electrical. They balance at E = (61.5 / z)·log(Cₑ / Cᵢ)."),
  L("<b>Числа:</b> E<sub>K</sub> ≈ −95, E<sub>Na</sub> ≈ +62, E<sub>Cl</sub> ≈ −87 mV; покой ≈ −90 mV. При пасивен Cl⁻ E<sub>Cl</sub> = V<sub>m</sub>.","<b>Numbers:</b> E<sub>K</sub> ≈ −95, E<sub>Na</sub> ≈ +62, E<sub>Cl</sub> ≈ −87 mV; rest ≈ −90 mV. With passive Cl⁻ E<sub>Cl</sub> = V<sub>m</sub>."),
  L("<b>Батерии в паралел:</b> V<sub>m</sub> е средна на E, претеглена с проводимостите. В модела K⁺ тежи ≈ 70 %, затова V<sub>m</sub> е до E<sub>K</sub>.","<b>Batteries in parallel:</b> V<sub>m</sub> is a mean of the E values weighted by the conductances. In the model K⁺ weighs ≈ 70 %, so V<sub>m</sub> sits next to E<sub>K</sub>."),
  L("<b>−95 → −87 → −91 mV:</b> само K⁺ → с Na⁺ теч → с помпата (−4 mV).","<b>−95 → −87 → −91 mV:</b> K⁺ alone → with the Na⁺ leak → with the pump (−4 mV)."),
  L("<b>Q = C·V:</b> местят се ≈ 1/50 000 от йоните; концентрациите остават същите.","<b>Q = C·V:</b> ≈ 1/50 000 of the ions move; the concentrations stay the same.")
 ]
};

// заглавието на раздела: i18n.js помни липсващия превод отпреди зареждането на този файл, затова тук се поправя пряко
const TT=L(book.title+" — PhysioNova","Resting membrane potential (Nernst, GHK) — PhysioNova");
const fixTitle=()=>{if(document.title===TT&&T_(book.title)!==book.title)document.title=EN[TT]};
try{const te=document.querySelector("title");if(te&&window.MutationObserver)new MutationObserver(fixTitle).observe(te,{childList:true,characterData:true,subtree:true})}catch(e){}
// новият 3D изглед по етапи идва от SEC3D.ghk; старият STG_GHK остава само ако 3D файлът липсва
if(window.SEC3D&&SEC3D[ID]&&typeof STAGES!=="undefined")delete STAGES[ID];
zRegister(ID,{name:L("Мембранен потенциал","Membrane potential"),view,book,tests,exp:EXP,gl,en:EN});
fixTitle();
})();
