/* ===== nka: Na⁺/K⁺-ATP-аза — модел, изглед, урок, тест, речник (хибрид: старата 3D сцена STG_NKA и макро картата остават) =====
   Спецификация: design/topics/nka/spec.json. Източници: Guyton & Hall, 14 изд., гл. 4, 5, 22, 30; Boron & Boulpaep, гл. 5;
   Smith & Crampin 2004; Tosteson & Hoffman 1960; Rolfe & Brown 1997.
   Модел: window.__M.nka (дословно от design/topics/nka/model-ref.js; node design/tools/spec-test.mjs nka).
   Състояние: window.__S.nka = {p, s, t, view, fast, wash}. Време: min. Концентрации: mmol/L. Потоци: mmol/(L·min). Vm: mV. */
(function () {
/* Na⁺/K⁺-ATP-аза: референтен модел. Време в min, концентрации в mmol/L, Vm в mV.
   Кинетика: Post–Albers, 4 обобщени състояния (E1 → E1P(3Na) → E2P → E2(2K)), константи по Smith & Crampin 2004 (от стария изглед).
   Клетка: помпа + GHK течове на Na⁺, K⁺, Cl⁻ + непроникващи аниони; обемът следва осмотичното равновесие (Tosteson & Hoffman 1960). */
(window.__M=window.__M||{})["nka"]=(function(){
const K={k1f:755.4,k1b:123.8,k2f:346.0,k2b:28.78,k3f:1438.8,k3b:57050,k4f:230.2,k4b:28.78,KNai0:6,KNao0:60,KKi:18.5,KKo:0.4,KATP:0.6,D:-0.031,ADP:0.05,Pi:1,H:1e-4};
const S0={Nai:11.794,Ki:140.178,Cli:5.596,vol:1};
const rtf=T=>8.314*(273.15+T)/96.485;
/* стационарна скорост на един цикъл: c={Nai,Ki,Nao,Ko,ATP,V,T} → {v (цикъла/s), occ[4]} */
function pump(c){const p=K,T=c.T==null?37:c.T,q=Math.pow(3,(T-37)/10),u=(c.V==null?-80:c.V)/rtf(T)/3;
 const nai=Math.max(0,c.Nai)/(p.KNai0*Math.exp(p.D*u)),nao=Math.max(0,c.Nao==null?142:c.Nao)/(p.KNao0*Math.exp((1+p.D)*u)),ki=(c.Ki==null?140:c.Ki)/p.KKi,ko=Math.max(0,c.Ko)/p.KKo,atp=Math.max(0,c.ATP)/p.KATP;
 const Di=Math.pow(1+nai,3)+Math.pow(1+ki,2)-1,De=Math.pow(1+nao,3)+Math.pow(1+ko,2)-1;
 const f=[p.k1f*nai*nai*nai/Di,p.k2f,p.k3f*ko*ko/De,p.k4f*atp/(1+atp)].map(x=>x*q),b=[p.k1b*p.ADP,p.k2b*nao*nao*nao/De,p.k3b*p.Pi*p.H/(1+atp),p.k4b*ki*ki/Di].map(x=>x*q);
 const N=[0,1,2,3].map(i=>{let tot=0;for(let rem=0;rem<4;rem++){let pr=1;for(let j=0;j<4;j++){if(j===i)continue;let fw=false;for(let k=0;k<(i-j+4)%4;k++)if((j+k)%4===rem)fw=true;pr*=fw?b[(j+3)%4]:f[j]}tot+=pr}return tot});
 const S=N[0]+N[1]+N[2]+N[3];return {v:(f[0]*f[1]*f[2]*f[3]-b[0]*b[1]*b[2]*b[3])/S,occ:N.map(x=>x/S)}}
/* дял блокирани помпи: гликозидът и K⁺ отвън се конкурират за E2P */
function inh(p){const d=Math.max(0,p.dig),g=d>0?d/(d+p.Kdig*(1+Math.max(0,p.Ko)/p.KKdig)):0;return 1-(1-g)*(1-Math.min(1,Math.max(0,p.ouab)))}
/* GHK поток навън, mmol/(L·min) */
function ghk(P,z,Ci,Co,V,RTF){const u=z*V/RTF;if(Math.abs(u)<1e-6)return P*(Ci-Co);return P*u*(Ci-Co*Math.exp(-u))/(1-Math.exp(-u))}
function flows(s,p,V,act,RTF){const v=act>0?pump({Nai:s.Nai,Ki:s.Ki,Nao:p.Nao,Ko:p.Ko,ATP:p.ATP,V,T:p.T}).v:0,Jp=p.cp*act*v;
 const lNa=ghk(p.PNa0*p.PNa,1,s.Nai,p.Nao,V,RTF),lK=ghk(p.PK,1,s.Ki,p.Ko,V,RTF),lCl=ghk(p.PCl,-1,s.Cli,p.Clo,V,RTF);
 return {v,Jp,lNa,lK,lCl,I:lNa+lK-lCl+Jp}}
function solve(s,p,act,RTF){let a=-200,b=100,m=0;for(let k=0;k<40;k++){m=(a+b)/2;if(flows(s,p,m,act,RTF).I>0)b=m;else a=m}return m}
const M={
 params0:()=>({Ko:4,ATP:5,dig:0,PNa:1,T:37,ouab:0,Nao:142,Clo:110,Osm:290,PNa0:0.01,PK:0.3,PCl:0.15,cp:0.047,Kdig:1,KKdig:1,Jrest:2.956,dens:0.016}),
 init:p=>({t:0,Nai:S0.Nai,Ki:S0.Ki,Cli:S0.Cli,vol:S0.vol}),
 pump,inh,
 step(s,p,dt){const RTF=rtf(p.T),act=1-inh(p),n=Math.max(1,Math.ceil(dt/0.05)),h=dt/n;let Nai=s.Nai,Ki=s.Ki,Cli=s.Cli,vol=s.vol;
  const NX=p.Osm-(S0.Nai+S0.Ki+S0.Cli);
  for(let i=0;i<n;i++){const c={Nai,Ki,Cli},V=solve(c,p,act,RTF),F=flows(c,p,V,act,RTF);
   const a=[Math.max(0.05,Nai*vol+h*(-F.lNa-3*F.Jp)),Math.max(0.05,Ki*vol+h*(-F.lK+2*F.Jp)),Math.max(0.05,Cli*vol+h*(-F.lCl))];
   vol=(a[0]+a[1]+a[2]+NX)/p.Osm;Nai=a[0]/vol;Ki=a[1]/vol;Cli=a[2]/vol}
  return {t:s.t+dt,Nai,Ki,Cli,vol}},
 derived(s,p){const RTF=rtf(p.T),bl=inh(p),act=1-bl,Vm=solve(s,p,act,RTF),F=flows(s,p,Vm,act,RTF),V0=act>0?solve(s,p,0,RTF):Vm;
  const o=pump({Nai:s.Nai,Ki:s.Ki,Nao:p.Nao,Ko:p.Ko,ATP:p.ATP,V:Vm,T:p.T}).occ;
  return {Vm,EK:RTF*Math.log(p.Ko/s.Ki),ENa:RTF*Math.log(p.Nao/s.Nai),v:F.v,vEff:F.v*act,Jp:F.Jp,JNa:3*F.Jp,JK:2*F.Jp,Ip:F.v*act*p.dens,dVp:Vm-V0,
   block:bl*100,E1:o[0]*act*100,E1P:o[1]*act*100,E2P:o[2]*act*100,E2K:o[3]*act*100,volPct:s.vol*100,atpShare:100*F.Jp/(F.Jp+p.Jrest),leakNa:-F.lNa,leakK:F.lK}}
};
return M})();
  const M = window.__M["nka"];
  if (typeof document === "undefined" || typeof zRegister !== "function") return;   // Node: само моделът

  // ====================== БРАУЗЪР ======================
  const ID = "nka", XK = "nka2";   // XK: ключ за отговорите на експериментите (store "exp_nka2")
  const T_ = x => (window.T ? window.T(x) : x), EN = (window.__EN = window.__EN || {}), L = (bg, en) => { if (en) EN[bg] = en; return bg; };
  const f = (v, d) => (Number.isFinite(v) ? (typeof fmt === "function" ? fmt(v, d) : v.toFixed(d)) : "—").replace("-", "−");
  const cl = (v, a, b) => Math.max(a, Math.min(b, v));
  const COL = { na: "#f76707", k: "#7950f2", pump: "#c2566b", atp: "#e03131", vm: "#C8102E", blue: "#1c7ed6", sky: "#4dabf7", grey: "#868e96" };
  const FL = "mmol/(L·min)";
  // 3D етапите на STG_NKA: пореден номер 1–13 (spec.stages) → механизъм и етап вътре в него
  const MECH = [["norm", 8], ["ouab", 5]];
  const STGMAP = [].concat(...MECH.map(m => Array.from({ length: m[1] }, (_, i) => [m[0], i])));
  const REF = { Nai: 11.8, Ki: 140.2, Nao: 142, Ko: 4, ATP: 5, V: -79.6, T: 37 };   // нормата от spec (за пунктираната крива)
  const WIN = 60;                  // прозорец на графиките по време, min

  // ---------- СЪСТОЯНИЕ: единственият източник за изгледа ----------
  const S = (window.__S = window.__S || {})[ID] = { p: M.params0(), s: null, t: 0, view: "na", fast: false, wash: false };
  S.s = M.init(S.p);
  const PRE = {
    norm: { n: L("Норма", "Normal"), set: {  }, info: L("Помпата изнася точно колкото Na⁺ влиза по течовете: 31 цикъла/s, −3,9 mV електрогенен принос, ≈ 1/3 от ATP.", "The pump extrudes exactly as much Na⁺ as leaks in: 31 cycles/s, −3.9 mV electrogenic contribution, ≈ 1/3 of ATP.") },
    dighypo: { n: L("Дигоксин + хипокалиемия", "Digoxin + hypokalaemia"), set: { dig: 2, Ko: 2.5 }, info: L("Дигоксин 2 nmol/L блокира 29 % от помпите при K⁺ 4 mmol/L и 36 % при 2,5 mmol/L. [Na⁺]ᵢ расте от 12 към 28 mmol/L.", "Digoxin 2 nmol/L blocks 29 % of pumps at K⁺ 4 mmol/L and 36 % at 2.5 mmol/L. [Na⁺]ᵢ rises from 12 towards 28 mmol/L.") },
    isch: { n: L("Исхемия (↓ATP)", "Ischaemia (↓ATP)"), set: { ATP: 0.05 }, info: L("При ATP 0,05 mmol/L близо 90 % от помпите засядат в E2(2K⁺). Na⁺ се натрупва, клетката се деполяризира и набъбва (+6 % за час).", "At ATP 0.05 mmol/L almost 90 % of pumps are stuck in E2(2K⁺). Na⁺ accumulates, the cell depolarises and swells (+6 % in an hour).") },
    ouab: { n: L("Уабаин (пълен блок)", "Ouabain (full block)"), set: { ouab: 1 }, info: L("Потенциалът веднага губи 4 mV (тока на помпата), после градиентите се разсейват и клетката набъбва.", "The potential immediately loses 4 mV (the pump current), then the gradients run down and the cell swells.") },
    hyperK: { n: L("Хиперкалиемия", "Hyperkalaemia"), set: { Ko: 8 }, info: L("При K⁺ 8 mmol/L E<sub>K</sub> и потенциалът се деполяризират до −68 mV. Помпата вече е наситена с K⁺ отвън и не помага много.", "At K⁺ 8 mmol/L E<sub>K</sub> and the potential depolarise to −68 mV. The pump is already saturated with outside K⁺ and helps little.") }
  };
  const SLK = ["Ko", "ATP", "dig", "PNa", "T"];
  const SL = [
    { k: "Ko", label: L("[K⁺] отвън", "[K⁺] outside"), min: 1, max: 12, step: 0.1, value: 4, d: 1, unit: "mmol/L" },
    { k: "ATP", label: L("ATP", "ATP"), min: 0.02, max: 8, step: 0.02, value: 5, d: 2, unit: "mmol/L" },
    { k: "dig", label: L("Дигоксин", "Digoxin"), min: 0, max: 20, step: 0.1, value: 0, d: 1, unit: "nmol/L" },
    { k: "PNa", label: L("Теч на Na⁺", "Na⁺ leak"), min: 0.5, max: 5, step: 0.1, value: 1, d: 1, unit: "×" },
    { k: "T", label: L("Температура", "Temperature"), min: 20, max: 40, step: 0.5, value: 37, d: 1, unit: "°C" }
  ];
  const full = p => {
    const o = Object.assign(M.params0(), (PRE[p.pre] || {}).set || {});
    SLK.forEach(k => { if (p[k] != null) o[k] = p[k]; });
    if (S.wash) o.ouab = 0;
    return o;
  };
  const TX = {
    cyc: L("цикъла/s", "cycles/s"), st: ["E1·ATP", "E1P(3Na⁺)", "E2P", "E2(2K⁺)"], blk: L("E2P·гликозид", "E2P·glycoside"),
    tr: [L("3 Na⁺ отвътре · ATP → ADP", "3 Na⁺ from inside · ATP → ADP"), L("3 Na⁺ навън · +1 заряд", "3 Na⁺ out · +1 charge"), L("2 K⁺ отвън · Pᵢ излиза", "2 K⁺ from outside · Pᵢ leaves"), L("ATP · 2 K⁺ навътре", "ATP · 2 K⁺ in")],
    flux: L("Потоци през мембраната", "Fluxes across the membrane"),
    fl: [L("Na⁺: помпа, навън", "Na⁺: pump, out"), L("Na⁺: теч, навътре", "Na⁺: leak, in"), L("K⁺: помпа, навътре", "K⁺: pump, in"), L("K⁺: теч, навън", "K⁺: leak, out")],
    pot: L("Мембранен потенциал, mV", "Membrane potential, mV"), nopump: L("без тока на помпата", "without the pump current"),
    vol: L("Обем на клетката, % от началния", "Cell volume, % of initial"), share: L("Дял на помпата в разхода на ATP", "Pump share of ATP use"),
    time: L("време, min", "time, min"), xNa: L("[Na⁺] в клетката, mmol/L", "[Na⁺] in the cell, mmol/L"), xK: L("[K⁺] отвън, mmol/L", "[K⁺] outside, mmol/L"), xV: L("мембранен потенциал, mV", "membrane potential, mV"), xATP: L("ATP, mmol/L", "ATP, mmol/L"),
    max: L("максимум ≈", "maximum ≈"), pctv: L("% от началния", "% of initial"),
    lgNow: L("помпата при текущите условия", "the pump under current conditions"), lgRef: L("при нормални условия", "under normal conditions"), lgPt: L("сега", "now"),
    lgNa: L("[Na⁺] в клетката", "[Na⁺] in the cell"), lgK: L("[K⁺] в клетката", "[K⁺] in the cell"), lgVm: L("мембранен потенциал", "membrane potential"), lgEK: L("равновесен потенциал на K⁺", "K⁺ equilibrium potential"), lgVol: L("обем на клетката", "cell volume")
  };
  const VIEWS = [["na", L("Спрямо [Na⁺]ᵢ", "Versus [Na⁺]ᵢ")], ["k", L("Спрямо [K⁺]ₑ", "Versus [K⁺]ₑ")], ["iv", L("Спрямо потенциала (I–V)", "Versus voltage (I–V)")], ["atp", L("Спрямо ATP", "Versus ATP")]];

  // ---------- CANVAS: вляво кинетичният цикъл (площ на кръга = дял на помпите), вдясно потоци, потенциал, обем, ATP ----------
  function draw(g, p) {
    if (p) S.p = full(p);
    const P = S.p, s = S.s, d = M.derived(s, P), F = "Commissioner, sans-serif", W1 = "rgba(255,255,255,.92)", W2 = "rgba(255,255,255,.6)";
    g.fillStyle = "#16181c"; g.fillRect(0, 0, 640, 320);
    g.textBaseline = "alphabetic"; g.lineCap = "butt";
    // --- цикъл ---
    const cx = 165, cy = 142, R = 80, ang = [-Math.PI / 2, 0, Math.PI / 2, Math.PI], PT = ang.map(a => [cx + R * Math.cos(a), cy + R * Math.sin(a)]);
    const occ = [d.E1, d.E1P, d.E2P, d.E2K].map(v => cl(v / 100, 0, 1)), rad = occ.map(o => 10 + 22 * Math.sqrt(o)), mx = occ.indexOf(Math.max(...occ)), inh = cl(d.block / 100, 0, 1);
    g.strokeStyle = "rgba(255,255,255,.45)"; g.fillStyle = "rgba(255,255,255,.6)"; g.lineWidth = 2;
    for (let i = 0; i < 4; i++) {
      const a0 = ang[i], a1 = ang[i] + Math.PI / 2, d0 = (rad[i] + 5) / R, d1 = (rad[(i + 1) % 4] + 10) / R;
      if (a1 - d1 <= a0 + d0) continue;
      g.beginPath(); g.arc(cx, cy, R, a0 + d0, a1 - d1); g.stroke();
      const e = a1 - d1, ex = cx + R * Math.cos(e), ey = cy + R * Math.sin(e), tx = -Math.sin(e), ty = Math.cos(e);
      g.beginPath(); g.moveTo(ex + tx * 8, ey + ty * 8); g.lineTo(ex - ty * 5, ey + tx * 5); g.lineTo(ex + ty * 5, ey - tx * 5); g.closePath(); g.fill();
    }
    g.font = "10px " + F; g.fillStyle = W2;
    for (let i = 0; i < 4; i++) {
      const a = ang[i] + Math.PI / 4, x = cx + (R + 12) * Math.cos(a), y = cy + (R + 12) * Math.sin(a);
      g.textAlign = Math.cos(a) > 0 ? "left" : "right"; g.fillText(T_(TX.tr[i]), x, y + (Math.sin(a) > 0 ? 9 : 0));
    }
    if (inh > 0.004) {
      const bx = 286, by = 268, rr = 9 + 22 * Math.sqrt(inh);
      g.setLineDash([4, 3]); g.strokeStyle = "rgba(255,255,255,.4)"; g.lineWidth = 1.5; g.beginPath(); g.moveTo(PT[2][0] + rad[2] + 2, PT[2][1] + 6); g.lineTo(bx - rr - 2, by - 4); g.stroke(); g.setLineDash([]);
      g.beginPath(); g.arc(bx, by, rr, 0, 7); g.globalAlpha = 0.45; g.fillStyle = COL.grey; g.fill(); g.globalAlpha = 1; g.strokeStyle = COL.grey; g.lineWidth = 2; g.stroke();
      g.textAlign = "right"; g.font = "600 11px " + F; g.fillStyle = W1; g.fillText(T_(TX.blk) + " " + f(d.block, 0) + " %", bx - rr - 8, 306);
    }
    for (let i = 0; i < 4; i++) {
      const x = PT[i][0], y = PT[i][1], col = i < 2 ? COL.na : COL.k;
      g.beginPath(); g.arc(x, y, rad[i], 0, 7); g.globalAlpha = i === mx ? 0.6 : 0.3; g.fillStyle = col; g.fill(); g.globalAlpha = 1; g.strokeStyle = col; g.lineWidth = i === mx ? 3 : 1.5; g.stroke();
      g.textAlign = "center"; g.font = "600 11px " + F; g.fillStyle = W1;
      g.fillText(TX.st[i] + "  " + f(occ[i] * 100, 0) + " %", i === 1 ? Math.min(282, x + 8) : i === 3 ? Math.max(52, x - 8) : x, i === 0 ? y - rad[i] - 7 : y + rad[i] + 15);
    }
    g.textAlign = "center"; g.font = "700 24px " + F; g.fillStyle = "rgba(255,255,255,.96)"; g.fillText(f(d.vEff, 0), cx, cy + 4);
    g.font = "10px " + F; g.fillStyle = W2; g.fillText(T_(TX.cyc), cx, cy + 20);
    // --- разделител ---
    g.strokeStyle = "rgba(255,255,255,.12)"; g.lineWidth = 1; g.beginPath(); g.moveTo(336.5, 10); g.lineTo(336.5, 310); g.stroke();
    // --- потоци ---
    const x0 = 348, x1 = 630, bx0 = x0 + 112, bw = x1 - bx0 - 34;
    const head = (t, y) => { g.textAlign = "left"; g.font = "600 11px " + F; g.fillStyle = W1; g.fillText(t, x0, y); };
    head(T_(TX.flux) + ", " + FL, 20);
    const fl = [[d.JNa, COL.na], [d.leakNa, COL.na], [d.JK, COL.k], [d.leakK, COL.k]], fmax = Math.max(8, ...fl.map(a => Math.abs(a[0])));
    fl.forEach((a, i) => {
      const y = 30 + i * 19, w = cl(Math.abs(a[0]) / fmax, 0, 1) * bw;
      g.textAlign = "left"; g.font = "10px " + F; g.fillStyle = W2; g.fillText(T_(TX.fl[i]), x0, y + 10);
      g.fillStyle = "rgba(255,255,255,.08)"; g.fillRect(bx0, y, bw, 12);
      g.globalAlpha = i % 2 ? 0.55 : 1; g.fillStyle = a[1]; g.fillRect(bx0, y, Math.max(1, w), 12); g.globalAlpha = 1;
      g.textAlign = "right"; g.font = "600 11px " + F; g.fillStyle = W1; g.fillText(f(a[0], 2), x1, y + 10);
    });
    // --- потенциал: скала −110…0 mV ---
    head(T_(TX.pot), 128);
    const vx = v => x0 + (cl(v, -110, 0) + 110) / 110 * (x1 - x0), ya = 152, V0 = d.Vm - d.dVp;
    g.strokeStyle = "rgba(255,255,255,.35)"; g.lineWidth = 1; g.beginPath(); g.moveTo(x0, ya + 0.5); g.lineTo(x1, ya + 0.5); g.stroke();
    g.font = "9px " + F; g.fillStyle = "rgba(255,255,255,.5)"; g.textAlign = "center";
    for (let v = -100; v <= 0; v += 20) { g.fillRect(vx(v) - 0.5, ya, 1, 4); g.fillText(f(v, 0), cl(vx(v), x0 + 10, x1 - 6), ya + 14); }
    g.fillStyle = COL.k; g.fillRect(vx(d.EK) - 1.5, ya - 9, 3, 9);
    g.fillStyle = COL.grey; g.fillRect(vx(V0) - 1, ya - 9, 2, 9);
    g.fillStyle = "#ffffff"; g.fillRect(vx(d.Vm) - 1.5, ya - 14, 3, 14);
    const key = (c, t, x, y) => { g.fillStyle = c; g.fillRect(x, y - 8, 8, 8); g.textAlign = "left"; g.font = "10px " + F; g.fillStyle = W1; g.fillText(t, x + 12, y); };
    key("#ffffff", "Vm " + f(d.Vm, 1), x0, 184); key(COL.k, "E(K⁺) " + f(d.EK, 1), x0 + 84, 184); key(COL.grey, T_(TX.nopump) + " " + f(V0, 1), x0, 200);
    // --- обем ---
    head(T_(TX.vol), 228);
    const vw = x1 - x0 - 44, vv = cl((d.volPct - 90) / 50, 0, 1);
    g.fillStyle = "rgba(255,255,255,.08)"; g.fillRect(x0, 235, vw, 12); g.fillStyle = COL.sky; g.fillRect(x0, 235, Math.max(1, vv * vw), 12);
    g.fillStyle = "rgba(255,255,255,.7)"; g.fillRect(x0 + 0.2 * vw - 0.5, 232, 1, 18);
    g.textAlign = "right"; g.font = "600 11px " + F; g.fillStyle = W1; g.fillText(f(d.volPct, 1) + " %", x1, 245);
    // --- дял от ATP ---
    head(T_(TX.share), 274);
    g.fillStyle = "rgba(255,255,255,.08)"; g.fillRect(x0, 281, vw, 12); g.fillStyle = COL.atp; g.fillRect(x0, 281, Math.max(1, cl(d.atpShare / 100, 0, 1) * vw), 12);
    g.textAlign = "right"; g.font = "600 11px " + F; g.fillStyle = W1; g.fillText(f(d.atpShare, 0) + " %", x1, 291);
    g.textAlign = "left";
  }

  // ---------- СТАТИСТИКИ И БЕЛЕЖКА ----------
  const tm = t => (t < 90 ? f(t, 1) + " min" : f(Math.floor(t / 60), 0) + " h " + f(Math.floor(t % 60), 0) + " min");
  function stats() {
    const P = S.p, s = S.s, d = M.derived(s, P), U = " mmol/L";
    return [
      [L("Скорост на помпата", "Pump rate"), f(d.vEff, 1) + " " + T_(TX.cyc)],
      [L("Мембранен потенциал", "Membrane potential"), f(d.Vm, 1) + " mV"],
      [L("Електрогенен принос", "Electrogenic contribution"), f(d.dVp, 1) + " mV"],
      [L("E(K⁺) / E(Na⁺)", "E(K⁺) / E(Na⁺)"), f(d.EK, 0) + " / +" + f(d.ENa, 0) + " mV"],
      [L("[Na⁺] в клетката", "[Na⁺] in the cell"), f(s.Nai, 1) + U],
      [L("[K⁺] в клетката", "[K⁺] in the cell"), f(s.Ki, 0) + U],
      [L("Блокирани помпи", "Blocked pumps"), f(d.block, 0) + " %"],
      [L("Дял от разхода на ATP", "Share of ATP use"), f(d.atpShare, 0) + " %"],
      [L("Обем на клетката", "Cell volume"), f(d.volPct, 1) + " %"],
      [L("Време (1 s = " + (S.fast ? 5 : 1) + " min)", "Time (1 s = " + (S.fast ? 5 : 1) + " min)"), tm(S.t)]
    ].map(x => [T_(x[0]), x[1]]);
  }
  const NOTE = {
    ouab: L("<b>Уабаин, пълен блок:</b> токът на помпата изчезва и потенциалът веднага губи ≈ 4 mV. После Na⁺ влиза, K⁺ излиза, градиентите се разсейват и клетката набъбва, защото непроникващите аниони задържат вода.", "<b>Ouabain, full block:</b> the pump current disappears and the potential immediately loses ≈ 4 mV. Then Na⁺ enters, K⁺ leaves, the gradients run down and the cell swells, because the impermeant anions hold water."),
    wash: L("<b>Възстановяване:</b> клетката е натоварена с Na⁺, затова помпата тръгва почти с максимална скорост. Нейният ток хиперполяризира мембраната, докато [Na⁺]ᵢ се върне към нормата.", "<b>Recovery:</b> the cell is loaded with Na⁺, so the pump restarts at almost maximal rate. Its current hyperpolarises the membrane until [Na⁺]ᵢ returns to normal."),
    dig: L("<b>Сърдечен гликозид:</b> дигоксинът се свързва отвън с E2P и заключва помпата. K⁺ отвън се конкурира за същото място, затова хипокалиемията засилва блока. [Na⁺]ᵢ расте, Na⁺/Ca²⁺ обменникът изнася по-малко Ca²⁺ и съкращението се усилва.", "<b>Cardiac glycoside:</b> digoxin binds E2P from outside and locks the pump. Outside K⁺ competes for the same site, so hypokalaemia strengthens the block. [Na⁺]ᵢ rises, the Na⁺/Ca²⁺ exchanger extrudes less Ca²⁺ and contraction strengthens."),
    isch: L("<b>Липса на ATP:</b> ATP ускорява прехода E2(2K⁺) → E1 с нисък афинитет. Когато ATP падне, помпите засядат с оклудиран K⁺. Na⁺ се натрупва, клетката се деполяризира и набъбва, както при исхемия.", "<b>ATP shortage:</b> ATP speeds up the E2(2K⁺) → E1 transition with low affinity. When ATP falls, the pumps get stuck with occluded K⁺. Na⁺ accumulates, the cell depolarises and swells, as in ischaemia."),
    load: L("<b>Повече вход на Na⁺:</b> както при честа импулсация. [Na⁺]ᵢ расте и помпата ускорява стръмно (3 места за Na⁺), докато пак изравни входа. Цената е по-голям дял от ATP.", "<b>More Na⁺ entry:</b> as with frequent firing. [Na⁺]ᵢ rises and the pump speeds up steeply (3 Na⁺ sites) until it matches the entry again. The cost is a larger share of ATP."),
    hyper: L("<b>Хиперкалиемия:</b> E<sub>K</sub> и потенциалът на покой се деполяризират. Местата за K⁺ отвън вече са почти наситени (K₀,₅ ≈ 1–2 mmol/L), затова помпата ускорява малко и не връща потенциала.", "<b>Hyperkalaemia:</b> E<sub>K</sub> and the resting potential depolarise. The outside K⁺ sites are already almost saturated (K₀.₅ ≈ 1–2 mmol/L), so the pump speeds up only a little and does not restore the potential."),
    hypo: L("<b>Хипокалиемия:</b> E<sub>K</sub> става по-отрицателен и мембраната се хиперполяризира. Местата за K⁺ отвън се освобождават и помпата се забавя, докато [Na⁺]ᵢ се покачи и я ускори отново.", "<b>Hypokalaemia:</b> E<sub>K</sub> becomes more negative and the membrane hyperpolarises. The outside K⁺ sites empty and the pump slows until [Na⁺]ᵢ rises and speeds it up again."),
    cold: L("<b>Охлаждане:</b> всички стъпки на цикъла се забавят (Q₁₀ ≈ 3), а течовете почти не се променят. Na⁺ се натрупва, докато по-високият [Na⁺]ᵢ компенсира.", "<b>Cooling:</b> every step of the cycle slows (Q₁₀ ≈ 3), while the leaks hardly change. Na⁺ accumulates until the higher [Na⁺]ᵢ compensates."),
    norm: L("<b>Равновесие помпа–теч:</b> помпата изнася 3 Na⁺ и внася 2 K⁺ за един ATP, точно колкото минават по течовете. Нетно един заряд излиза на цикъл, затова потенциалът е с ≈ 4 mV по-отрицателен.", "<b>Pump–leak balance:</b> the pump moves 3 Na⁺ out and 2 K⁺ in per ATP, exactly as much as passes through the leaks. One net charge leaves per cycle, so the potential is ≈ 4 mV more negative.")
  };
  const DOM = [
    L(" Повечето помпи чакат Na⁺ отвътре (E1): скоростта се определя главно от [Na⁺]ᵢ.", " Most pumps wait for Na⁺ from inside (E1): the rate is set mainly by [Na⁺]ᵢ."),
    L(" Повечето помпи са в E1P(3Na⁺): Na⁺ отвън пречи на прехода към E2P.", " Most pumps are in E1P(3Na⁺): outside Na⁺ hinders the transition to E2P."),
    L(" Повечето помпи чакат K⁺ отвън (E2P).", " Most pumps wait for K⁺ from outside (E2P)."),
    L(" Повечето помпи стоят с оклудиран K⁺ в E2(2K⁺): чакат ATP.", " Most pumps sit with occluded K⁺ in E2(2K⁺): they wait for ATP.")
  ];
  function note() {
    const P = S.p, d = M.derived(S.s, P), o = [d.E1, d.E1P, d.E2P, d.E2K], mx = o.indexOf(Math.max(...o));
    const k = P.ouab >= 0.99 ? "ouab" : S.wash ? "wash" : d.block > 10 ? "dig" : P.ATP < 0.5 ? "isch" : P.PNa > 2 ? "load" : P.Ko > 6 ? "hyper" : P.Ko < 3 ? "hypo" : P.T < 33 ? "cold" : "norm";
    return T_(NOTE[k]) + (k === "ouab" ? "" : T_(DOM[mx]));
  }

  // ---------- ГРАФИКИ: скорост спрямо една променлива (с текущата точка) + концентрации, потенциал и обем по време ----------
  const curve = (x0, x1, n, fn) => { const x = [], y = []; for (let i = 0; i <= n; i++) { const v = x0 + (x1 - x0) * i / n; x.push(v); y.push(fn(v)); } return { x, y }; };
  const KV = { na: ["Nai", 0, 80, 80, "xNa"], k: ["Ko", 0, 12, 48, "xK"], iv: ["V", -150, 60, 70, "xV"], atp: ["ATP", 0.02, 8, 80, "xATP"] };
  const tbase = h => { const t1 = Math.max(WIN, h.length ? h[h.length - 1][0] : 0); return { xmin: t1 - WIN, xmax: t1, xlabel: T_(TX.time) }; };
  const col = (h, i) => h.map(a => a[i]);
  const plots = [
    { f: () => {
      const P = S.p, s = S.s, d = M.derived(s, P), ink = typeof css === "function" ? css("--ink") : "#1D1D1F", v = KV[S.view] || KV.na, iv = S.view === "iv", k = iv ? P.dens : 1;
      const c0 = { Nai: s.Nai, Ki: s.Ki, Nao: P.Nao, Ko: P.Ko, ATP: P.ATP, V: d.Vm, T: P.T };
      const now = x => { const c = Object.assign({}, c0, { [v[0]]: x }); return M.pump(c).v * (1 - M.inh(Object.assign({}, P, { Ko: c.Ko }))) * k; };
      const ref = x => M.pump(Object.assign({}, REF, { [v[0]]: x })).v * k;
      const a = curve(v[1], v[2], v[3], now), b = curve(v[1], v[2], v[3], ref), act = 1 - M.inh(P);
      const vmax = M.pump({ Nai: 150, Ki: s.Ki, Nao: P.Nao, Ko: 30, ATP: 10, V: 0, T: P.T }).v * act * k;
      const top = Math.max(vmax, ...a.y, ...b.y, iv ? 0.1 : 20), stp = iv ? 0.5 : 20;
      return { xmin: S.view === "atp" ? 0 : v[1], xmax: v[2], ymin: Math.min(0, ...a.y, ...b.y), ymax: Math.ceil(top * 1.12 / stp) * stp, xlabel: T_(TX[v[4]]), ylabel: iv ? "pA/pF" : T_(TX.cyc),
        series: [{ x: b.x, y: b.y, color: COL.grey, width: 1.6, dash: [5, 4] }, { x: a.x, y: a.y, color: COL.pump, width: 2.4 }],
        hlines: iv ? [] : [{ y: vmax, color: COL.grey, label: T_(TX.max) + " " + f(vmax, 0) }],
        marks: [{ x: c0[v[0]], y: iv ? d.Ip : d.vEff, color: ink }] };
    } },
    { f: (p, R, h) => Object.assign(tbase(h), { ymin: 0, ymax: 160, ylabel: "mmol/L", series: [{ x: col(h, 0), y: col(h, 1), color: COL.na, width: 2.4 }, { x: col(h, 0), y: col(h, 2), color: COL.k, width: 2.4 }] }) },
    { f: (p, R, h) => { const y = col(h, 3); return Object.assign(tbase(h), { ymin: -110, ymax: Math.max(0, Math.ceil(Math.max(-1, ...y.slice(-300)) / 10) * 10), ylabel: "mV", series: [{ x: col(h, 0), y: col(h, 4), color: COL.k, width: 1.5, dash: [5, 4] }, { x: col(h, 0), y, color: COL.vm, width: 2.4 }] }); } },
    { f: (p, R, h) => { const y = col(h, 5); return Object.assign(tbase(h), { ymin: 90, ymax: Math.max(120, Math.ceil((Math.max(100, ...y.slice(-300)) + 5) / 10) * 10), ylabel: T_(TX.pctv), series: [{ x: col(h, 0), y, color: COL.blue, width: 2.4 }], hlines: [{ y: 100, color: COL.grey }] }); } }
  ];
  const lg = (c, t, dash) => (dash ? `<span><i class="dash" style="border-color:${c}"></i>${T_(t)}</span>` : `<span><i style="background:${c}"></i>${T_(t)}</span>`);
  const legend = () => lg(COL.pump, TX.lgNow) + lg(COL.grey, TX.lgRef, 1) + lg(COL.na, TX.lgNa) + lg(COL.k, TX.lgK) + lg(COL.vm, TX.lgVm) + lg(COL.k, TX.lgEK, 1) + lg(COL.blue, TX.lgVol);

/*GEN:BEGIN*/
const tests=[
 {q:L("За една хидролизирана молекула ATP Na⁺/K⁺-ATP-азата пренася:","For each ATP molecule hydrolysed, the Na⁺/K⁺-ATPase moves:"),
  opts:[L("2 Na⁺ навън и 3 K⁺ навътре","2 Na⁺ out and 3 K⁺ in"),L("3 Na⁺ навън и 2 K⁺ навътре","3 Na⁺ out and 2 K⁺ in"),L("3 Na⁺ навътре и 2 K⁺ навън","3 Na⁺ in and 2 K⁺ out"),L("3 Na⁺ навън и 3 K⁺ навътре","3 Na⁺ out and 3 K⁺ in")],a:1,lvl:"R",stg:8,mech:"norm",mstg:8,
  why:[L("Числата са разменени: три са местата за Na⁺, а две от тях после приемат K⁺.","The numbers are swapped: there are three Na⁺ sites, and two of them later accept K⁺."),
   L("Три Na⁺ излизат, два K⁺ влизат и се разгражда един ATP.","Three Na⁺ leave, two K⁺ enter and one ATP is split."),
   L("Посоката е обърната: помпата работи срещу градиентите, а Na⁺ е повече отвън.","The direction is reversed: the pump works against the gradients, and Na⁺ is higher outside."),
   L("Място III приема само Na⁺, затова K⁺ са два, а не три.","Site III accepts only Na⁺, so there are two K⁺, not three.")],
  expl:L("3 Na⁺ : 2 K⁺ : 1 ATP. В модела при 1,48 mmol/(L·min) цикли излизат 4,43 Na⁺ и влизат 2,96 K⁺ (Guyton гл. 4).","3 Na⁺ : 2 K⁺ : 1 ATP. In the model, at 1.48 mmol/(L·min) cycles, 4.43 Na⁺ leave and 2.96 K⁺ enter (Guyton ch. 4).")},
 {q:L("Към коя конформация на помпата се свързват сърдечните гликозиди?","Which pump conformation do cardiac glycosides bind to?"),
  opts:[L("E1, отворена към цитозола","E1, open to the cytosol"),L("E1P с оклудирани 3 Na⁺","E1P with 3 occluded Na⁺"),L("E2P, отворена навън","E2P, open outward"),L("E2 с оклудирани 2 K⁺","E2 with 2 occluded K⁺")],a:2,lvl:"R",stg:11,mech:"ouab",mstg:3,
  why:[L("В E1 външният вход е затворен, а гликозидът идва отвън.","In E1 the outer gate is closed, and the glycoside arrives from outside."),
   L("При оклузия местата не са достъпни от нито една страна.","During occlusion the sites are accessible from neither side."),
   L("В E2P външният вход е отворен и джобът между M1–M6 приема гликозида.","In E2P the outer gate is open and the pocket between M1–M6 accepts the glycoside."),
   L("След свързването на K⁺ външният вход вече е затворен.","After K⁺ binding the outer gate is already closed.")],
  expl:L("Гликозидът заема външния вход в E2P, където иначе влизат K⁺. Затова двата се конкурират (Guyton гл. 22; Boron гл. 5).","The glycoside occupies the outer gate in E2P, where K⁺ would otherwise enter. That is why the two compete (Guyton ch. 22; Boron ch. 5).")},
 {q:L("Na⁺/K⁺-ATP-азата е ATP-аза от P-тип, защото по време на цикъла:","The Na⁺/K⁺-ATPase is a P-type ATPase because during its cycle:"),
  opts:[L("фосфатът на ATP отива върху неин аспартат","the ATP phosphate moves onto its own aspartate"),L("помпата пренася фосфат през мембраната заедно с Na⁺","the pump carries phosphate across the membrane with Na⁺"),L("ATP се синтезира от протонен градиент","ATP is synthesised from a proton gradient"),L("фосфорилира я протеин киназа А","it is phosphorylated by protein kinase A")],a:0,lvl:"R",stg:2,mech:"norm",mstg:2,
  why:[L("Образува се фосфоензим (E1P, E2P) върху Asp369; „P“ идва от това фосфорилиране.","A phosphoenzyme (E1P, E2P) forms on Asp369; the “P” comes from this phosphorylation."),
   L("Pᵢ се освобождава в цитозола и не преминава през мембраната.","Pᵢ is released into the cytosol and does not cross the membrane."),
   L("Това описва F-тип ATP-синтазата в митохондриите.","That describes the F-type ATP synthase of mitochondria."),
   L("Фосфатът идва направо от ATP в N-домена; киназите само регулират помпата.","The phosphate comes directly from ATP in the N domain; kinases only regulate the pump.")],
  expl:L("Фосфорилирането на аспартата превключва E1 → E2. Същото правят SERCA и H⁺/K⁺-ATP-азата (Boron гл. 5).","Phosphorylation of the aspartate switches E1 → E2. SERCA and the H⁺/K⁺-ATPase do the same (Boron ch. 5).")},
 {q:L("Помпата е електрогенна. Какъв е прекият ѝ принос към потенциала на покой?","The pump is electrogenic. What is its direct contribution to the resting potential?"),
  opts:[L("Създава целия потенциал от −80 mV","It creates the whole −80 mV potential"),L("Нулев, защото зарядите се уравновесяват","Zero, because the charges balance"),L("Около +4 mV (деполяризира)","About +4 mV (depolarising)"),L("Около −4 mV (хиперполяризира)","About −4 mV (hyperpolarising)")],a:3,lvl:"U",stg:4,mech:"norm",mstg:4,
  why:[L("Потенциалът идва главно от дифузията на K⁺ по градиента; помпата поддържа градиента.","The potential comes mainly from K⁺ diffusing down its gradient; the pump maintains the gradient."),
   L("Излизат 3 заряда, а влизат 2, така че един заряд излиза нетно.","Three charges leave and two enter, so one charge leaves net."),
   L("Нетният ток е навън, а изходящият ток прави клетката по-отрицателна.","The net current is outward, and an outward current makes the cell more negative."),
   L("Един положителен заряд на цикъл излиза и добавя няколко отрицателни миливолта.","One positive charge per cycle leaves and adds a few negative millivolts.")],
  expl:L("В модела Vm = −79,6 mV, а без тока на помпата при същите концентрации би бил −75,7 mV: принос −3,9 mV (Guyton гл. 5: ≈ −4 mV).","In the model Vm = −79.6 mV; without the pump current at the same concentrations it would be −75.7 mV: a −3.9 mV contribution (Guyton ch. 5: ≈ −4 mV).")},
 {q:L("След серия акционни потенциали [Na⁺]ᵢ се покачва от 12 на 30 mmol/L. Помпата:","After a train of action potentials [Na⁺]ᵢ rises from 12 to 30 mmol/L. The pump:"),
  opts:[L("ускорява над два пъти: местата за Na⁺ не са наситени","more than doubles: the Na⁺ sites are not saturated"),L("не се променя, защото вече работи с максимална скорост","does not change, because it already runs at maximal rate"),L("се забавя, защото Na⁺ я инхибира отвътре","slows down, because Na⁺ inhibits it from inside"),L("спира, докато [K⁺]ₑ не се повиши","stops until [K⁺]ₑ rises")],a:0,lvl:"U",stg:1,mech:"norm",mstg:1,
  why:[L("K₀,₅ за Na⁺ᵢ е ≈ 14 mmol/L, а трите места се заемат кооперативно, затова кривата е стръмна.","K₀.₅ for Na⁺ᵢ is ≈ 14 mmol/L and the three sites fill cooperatively, so the curve is steep."),
   L("В покой помпата прави 31 от възможни ≈ 103 цикъла/s.","At rest the pump makes 31 of a possible ≈ 103 cycles/s."),
   L("Na⁺ отвътре е субстратът на помпата, не инхибитор.","Inside Na⁺ is the pump's substrate, not an inhibitor."),
   L("При 4 mmol/L K⁺ отвън местата за K⁺ вече са почти наситени (K₀,₅ ≈ 1,3 mmol/L).","At 4 mmol/L outside K⁺ the K⁺ sites are already nearly saturated (K₀.₅ ≈ 1.3 mmol/L).")],
  expl:L("Скоростта расте от 32 на 68 цикъла/s. Така помпата сама следи колко Na⁺ е влязъл (Guyton гл. 4).","The rate rises from 32 to 68 cycles/s. This is how the pump itself tracks how much Na⁺ has entered (Guyton ch. 4).")},
 {q:L("При ATP 0,1 mmol/L в кое състояние се натрупват помпите и защо?","At ATP 0.1 mmol/L, in which state do pumps accumulate and why?"),
  opts:[L("E1: няма ATP за фосфорилиране на аспартата","E1: no ATP to phosphorylate the aspartate"),L("E2P: няма K⁺ отвън","E2P: no K⁺ outside"),L("E2(2K⁺): връщането към E1 иска ATP","E2(2K⁺): the return to E1 needs ATP"),L("E1P: ADP не може да напусне N-домена","E1P: ADP cannot leave the N domain")],a:2,lvl:"U",stg:7,mech:"norm",mstg:7,
  why:[L("Фосфорилирането ползва мястото с висок афинитет и се насища още при микромоларен ATP.","Phosphorylation uses the high-affinity site and saturates at micromolar ATP."),
   L("K⁺ отвън не е променен; E2P се пълни при хипокалиемия.","Outside K⁺ is unchanged; E2P fills in hypokalaemia."),
   L("ATP се свързва тук с нисък афинитет (K₀,₅ ≈ 0,1 mmol/L) и ускорява връщането, затова тази стъпка първа се забавя.","ATP binds here with low affinity (K₀.₅ ≈ 0.1 mmol/L) and speeds the return, so this step slows first."),
   L("Освобождаването на ADP не зависи от концентрацията на ATP.","ADP release does not depend on the ATP concentration.")],
  expl:L("В модела при ATP 0,1 mmol/L в E2(2K⁺) са 75–80 % от помпите срещу 20 % в норма. ATP тук не се хидролизира (Boron гл. 5).","In the model, at ATP 0.1 mmol/L 75–80 % of pumps are in E2(2K⁺) versus 20 % normally. ATP is not hydrolysed here (Boron ch. 5).")},
 {q:L("Защо клетка в пълен покой харчи около една трета от своя ATP за помпата?","Why does a cell fully at rest spend about one third of its ATP on the pump?"),
  opts:[L("Всеки цикъл струва три ATP","Each cycle costs three ATP"),L("Течовете на Na⁺ и K⁺ никога не спират","The Na⁺ and K⁺ leaks never stop"),L("Помпата сама създава потенциала на покой","The pump alone creates the resting potential"),L("Помпата синтезира ATP при обратен ход","The pump synthesises ATP when running backwards")],a:1,lvl:"U",stg:8,mech:"norm",mstg:8,
  why:[L("Цикълът струва един ATP за 3 Na⁺ и 2 K⁺.","A cycle costs one ATP for 3 Na⁺ and 2 K⁺."),
   L("В стационарно състояние изнесеният Na⁺ е равен на влезлия по течовете, а те не спират.","At steady state extruded Na⁺ equals the Na⁺ that leaked in, and the leaks never stop."),
   L("Потенциалът е главно дифузионен; прекият принос на помпата е ≈ −4 mV.","The potential is mainly diffusional; the pump's direct contribution is ≈ −4 mV."),
   L("Обратният ход е възможен само в опит с обърнати градиенти.","Reverse running is possible only experimentally with reversed gradients.")],
  expl:L("В модела течът на Na⁺ е 4,4 mmol/(L·min) и помпата харчи 1,48 mmol ATP/(L·min) = 33 %. В неврони делът е до 60–70 % (Guyton гл. 4; Rolfe & Brown 1997).","In the model the Na⁺ leak is 4.4 mmol/(L·min) and the pump spends 1.48 mmol ATP/(L·min) = 33 %. In neurons the share reaches 60–70 % (Guyton ch. 4; Rolfe & Brown 1997).")},
 {q:L("Блокираш всички помпи с уабаин. Какво прави потенциалът в първите секунди?","You block all pumps with ouabain. What does the potential do in the first seconds?"),
  opts:[L("Не се променя, докато градиентите не се разсеят","Nothing until the gradients have run down"),L("Пада веднага до 0 mV","It falls to 0 mV at once"),L("Хиперполяризира се с ≈ 4 mV","It hyperpolarises by ≈ 4 mV"),L("Деполяризира се с ≈ 4 mV, после бавно още","It depolarises by ≈ 4 mV, then slowly on")],a:3,lvl:"U",stg:12,mech:"ouab",mstg:4,
  why:[L("Токът на помпата изчезва веднага, преди концентрациите да се променят.","The pump current disappears at once, before concentrations change."),
   L("Градиентите на K⁺ и Na⁺ още са цели и държат потенциала.","The K⁺ and Na⁺ gradients are still intact and hold the potential."),
   L("Изчезва изходящ ток, а това прави клетката по-малко отрицателна.","An outward current is lost, which makes the cell less negative."),
   L("Първият скок е електрогенният принос; бавната част идва от загубата на K⁺ и входа на Na⁺.","The first jump is the electrogenic contribution; the slow part comes from K⁺ loss and Na⁺ entry.")],
  expl:L("В модела: −79,6 → −75,6 mV веднага, −48 mV след 30 min, а обемът расте с 8 % (Guyton гл. 4 и 5).","In the model: −79.6 → −75.6 mV immediately, −48 mV after 30 min, while volume grows by 8 % (Guyton ch. 4 and 5).")},
 {q:L("Жена на 74 г. приема дигоксин и фуроземид. K⁺ 2,9 mmol/L, гадене, камерни екстрасистоли. Защо хипокалиемията засилва токсичността?","A 74-year-old woman takes digoxin and furosemide. K⁺ 2.9 mmol/L, nausea, ventricular ectopics. Why does hypokalaemia increase toxicity?"),
  opts:[L("По-малко K⁺ се конкурира с дигоксина за E2P","Less K⁺ competes with digoxin for E2P"),L("Хипокалиемията забавя бъбречното отделяне на дигоксина","Hypokalaemia slows renal excretion of digoxin"),L("Ниският K⁺ блокира пряко Na⁺/Ca²⁺ обменника","Low K⁺ directly blocks the Na⁺/Ca²⁺ exchanger"),L("Дигоксинът изнася K⁺ от клетките през помпата","Digoxin drives K⁺ out of cells through the pump")],a:0,lvl:"A",stg:11,mech:"ouab",mstg:3,
  why:[L("K⁺ и гликозидът заемат един и същ външен вход; при по-малко K⁺ гликозидът печели по-често.","K⁺ and the glycoside use the same outer gate; with less K⁺ the glycoside wins more often."),
   L("Отделянето зависи главно от гломерулната филтрация, не от K⁺.","Excretion depends mainly on glomerular filtration, not on K⁺."),
   L("NCX обменя Na⁺ и Ca²⁺; върху него действа покаченият [Na⁺]ᵢ.","NCX exchanges Na⁺ and Ca²⁺; it is affected by the raised [Na⁺]ᵢ."),
   L("Блокираната помпа не пренася нищо; K⁺ излиза по каналите.","A blocked pump carries nothing; K⁺ leaves through channels.")],
  expl:L("В модела при дигоксин 2 nmol/L блокът е 29 % при K⁺ 4 и 36 % при 2,5 mmol/L, а [Na⁺]ᵢ стига 28 mmol/L. Затова K⁺ се коригира преди и по време на лечението (Guyton гл. 22).","In the model, with digoxin 2 nmol/L the block is 29 % at K⁺ 4 and 36 % at 2.5 mmol/L, and [Na⁺]ᵢ reaches 28 mmol/L. K⁺ is therefore corrected before and during treatment (Guyton ch. 22).")},
 {q:L("Мъж със сърдечна недостатъчност (фракция на изтласкване 30 %) започва дигоксин и съкращението се усилва. Коя е веригата?","A man with heart failure (ejection fraction 30 %) starts digoxin and contraction strengthens. What is the chain?"),
  opts:[L("Помпата ускорява → повече ATP за миозина","The pump speeds up → more ATP for myosin"),L("[K⁺]ᵢ расте → акционният потенциал се удължава","[K⁺]ᵢ rises → the action potential lengthens"),L("[Na⁺]ᵢ расте → NCX изнася по-малко Ca²⁺","[Na⁺]ᵢ rises → NCX extrudes less Ca²⁺"),L("Дигоксинът отваря L-тип Ca²⁺ каналите","Digoxin opens L-type Ca²⁺ channels")],a:2,lvl:"A",stg:13,mech:"ouab",mstg:5,
  why:[L("Дигоксинът блокира част от помпите, не ги ускорява.","Digoxin blocks a fraction of the pumps; it does not speed them up."),
   L("При блок [K⁺]ᵢ намалява, а не расте.","With block [K⁺]ᵢ falls rather than rises."),
   L("По-слабият градиент на Na⁺ намалява износа на Ca²⁺ през NCX (3 Na⁺ : 1 Ca²⁺) и SERCA складира повече.","A weaker Na⁺ gradient reduces Ca²⁺ extrusion via NCX (3 Na⁺ : 1 Ca²⁺) and SERCA stores more."),
   L("Така действат β-агонистите чрез cAMP, не гликозидите.","That is how β-agonists act via cAMP, not glycosides.")],
  expl:L("Положителен инотропен ефект. В модела 29 % блок вдига [Na⁺]ᵢ от 11,8 на 14,7 mmol/L; няколко mmol/L стигат за NCX (Guyton гл. 22; картата „В организма“).","Positive inotropic effect. In the model a 29 % block raises [Na⁺]ᵢ from 11.8 to 14.7 mmol/L; a few mmol/L are enough for NCX (Guyton ch. 22; the “In the body” card).")},
 {q:L("Час след запушване на средната мозъчна артерия образното изследване показва набъбнали неврони (цитотоксичен оток). Механизмът е:","One hour after occlusion of the middle cerebral artery, imaging shows swollen neurons (cytotoxic oedema). The mechanism is:"),
  opts:[L("Повишено хидростатично налягане в капилярите","Raised hydrostatic pressure in the capillaries"),L("Разкъсана кръвно-мозъчна бариера с изтичане на белтък","A broken blood–brain barrier leaking protein"),L("Помпата ускорява и внася излишен K⁺","The pump speeds up and imports excess K⁺"),L("Помпата спира, Na⁺ влиза, водата го следва","The pump stops, Na⁺ enters, water follows")],a:3,lvl:"A",stg:7,mech:"norm",mstg:7,
  why:[L("Това дава интерстициален оток, а тук набъбват самите клетки.","That gives interstitial oedema, whereas here the cells themselves swell."),
   L("Това е вазогенен оток и се развива по-късно.","That is vasogenic oedema and develops later."),
   L("При липса на ATP помпата се забавя; клетката губи K⁺.","Without ATP the pump slows; the cell loses K⁺."),
   L("Непроникващите аниони задържат вода, щом помпата спре да изнася 3 Na⁺ срещу 2 K⁺.","Impermeant anions hold water once the pump stops exporting 3 Na⁺ for 2 K⁺.")],
  expl:L("В модела при ATP 0,05 mmol/L [Na⁺]ᵢ стига 96 mmol/L за 60 min, потенциалът пада до −55 mV, а обемът расте с 6 % (към +15 %) (Guyton гл. 4).","In the model, at ATP 0.05 mmol/L [Na⁺]ᵢ reaches 96 mmol/L in 60 min, the potential falls to −55 mV and volume grows by 6 % (towards +15 %) (Guyton ch. 4).")},
 {q:L("Пациент с бъбречна недостатъчност: K⁺ 7,1 mmol/L и високи заострени T вълни. Дават инсулин с глюкоза. Защо K⁺ в плазмата спада?","A patient with renal failure: K⁺ 7.1 mmol/L and tall peaked T waves. Insulin with glucose is given. Why does plasma K⁺ fall?"),
  opts:[L("Инсулинът увеличава отделянето на K⁺ с урината","Insulin increases the excretion of K⁺ in urine"),L("Помпата се активира и K⁺ влиза в клетките","The pump is activated and K⁺ enters cells"),L("Глюкозата свързва K⁺ в плазмата","Glucose binds K⁺ in plasma"),L("Инсулинът затваря K⁺ каналите на сърцето","Insulin closes cardiac K⁺ channels")],a:1,lvl:"A",stg:5,mech:"norm",mstg:5,
  why:[L("Бъбрекът тук не работи, а ефектът идва за минути.","The kidney is not working here, and the effect comes within minutes."),
   L("Инсулинът стимулира помпата и тя внася K⁺ в мускула и черния дроб; същото правят β₂-агонистите.","Insulin stimulates the pump, which imports K⁺ into muscle and liver; β₂-agonists do the same."),
   L("Глюкозата не свързва K⁺; дава се, за да няма хипогликемия.","Glucose does not bind K⁺; it is given to prevent hypoglycaemia."),
   L("Инсулинът не пази сърцето пряко; за това се дава Ca²⁺.","Insulin does not protect the heart directly; Ca²⁺ is given for that.")],
  expl:L("K⁺ се преразпределя, но общото му количество не намалява. В модела сама по себе си хиперкалиемията (8 mmol/L) не ускорява помпата, защото местата за K⁺ са наситени (Guyton гл. 30).","K⁺ is redistributed, but its total amount does not fall. In the model hyperkalaemia alone (8 mmol/L) does not speed the pump, because the K⁺ sites are saturated (Guyton ch. 30).")},
 {q:L("След масивно преливане на кръв, съхранявана 4 седмици при 4 °C, K⁺ на пациента е 6,3 mmol/L. Откъде идва калият?","After massive transfusion of blood stored for 4 weeks at 4 °C, the patient's K⁺ is 6.3 mmol/L. Where does the potassium come from?"),
  opts:[L("Консервантът цитрат съдържа K⁺","The citrate preservative contains K⁺"),L("Студът отваря K⁺ каналите на еритроцитите","Cold opens the K⁺ channels of the red blood cells"),L("На студено помпата спира, а течът остава","In the cold the pump stops, the leak remains"),L("Еритроцитите синтезират K⁺ при съхранение","Red cells synthesise K⁺ during storage")],a:2,lvl:"A",stg:8,mech:"norm",mstg:8,
  why:[L("Цитратът свързва Ca²⁺ и не носи K⁺.","Citrate binds Ca²⁺ and carries no K⁺."),
   L("Течът съществува и при 37 °C; променя се не той, а помпата.","The leak exists at 37 °C too; it is the pump that changes."),
   L("Помпата има Q₁₀ ≈ 3, а пасивният теч зависи слабо от температурата.","The pump has a Q₁₀ ≈ 3, whereas the passive leak depends weakly on temperature."),
   L("Йоните не се синтезират; K⁺ само сменя компартмента.","Ions are not synthesised; K⁺ only changes compartment.")],
  expl:L("В модела охлаждане с 10 °C сваля скоростта от 31 на 11 цикъла/s; при 4 °C остават няколко процента. След затопляне помпите връщат част от K⁺ (Guyton гл. 4).","In the model cooling by 10 °C drops the rate from 31 to 11 cycles/s; at 4 °C a few per cent remain. After rewarming the pumps return part of the K⁺ (Guyton ch. 4).")},
];
const EXP=[
 {q:L("Дигоксин 2 nmol/L. Сваляш K⁺ отвън от 4 на 2,5 mmol/L. Какво става с дела на блокираните помпи?","Digoxin 2 nmol/L. You lower outside K⁺ from 4 to 2.5 mmol/L. What happens to the share of blocked pumps?"),
  opts:[L("Намалява","It falls"),L("Расте от 29 на 36 %","It rises from 29 to 36 %"),L("Не се променя","It does not change")],a:1,set:{"pre": "dighypo", "sl": {}},
  expl:L("K⁺ и дигоксинът се конкурират за E2P. С по-малко K⁺ блокът расте, а [Na⁺]ᵢ се качва към 28 mmol/L. Върни K⁺ на 4: блокът спада.","K⁺ and digoxin compete for E2P. With less K⁺ the block grows and [Na⁺]ᵢ climbs towards 28 mmol/L. Put K⁺ back to 4: the block falls.")},
 {q:L("Блокираш всички помпи с уабаин. Какво прави потенциалът веднага?","You block all pumps with ouabain. What does the potential do at once?"),
  opts:[L("Деполяризира се с ≈ 4 mV","It depolarises by ≈ 4 mV"),L("Нищо, докато градиентите не се разсеят","Nothing until the gradients run down"),L("Хиперполяризира се","It hyperpolarises")],a:0,set:{"pre": "ouab", "sl": {}},
  expl:L("Изчезва изходящият ток на помпата: −79,6 → −75,6 mV. После Na⁺ влиза, K⁺ излиза, потенциалът пада до −48 mV за 30 min и клетката набъбва с 8 %.","The outward pump current disappears: −79.6 → −75.6 mV. Then Na⁺ enters, K⁺ leaves, the potential falls to −48 mV in 30 min and the cell swells by 8 %.")},
 {q:L("ATP пада до 0,05 mmol/L. В кое състояние се натрупват помпите?","ATP falls to 0.05 mmol/L. In which state do the pumps accumulate?"),
  opts:[L("E1, чакат Na⁺","E1, waiting for Na⁺"),L("E1P, чакат ADP да излезе","E1P, waiting for ADP to leave"),L("E2(2K⁺), чакат ATP","E2(2K⁺), waiting for ATP")],a:2,set:{"pre": "isch", "sl": {}},
  expl:L("Близо 90 % от помпите стоят с оклудиран K⁺. Скоростта пада от 31 на 10 цикъла/s, Na⁺ се натрупва и обемът расте с 6 % за час.","Almost 90 % of pumps sit with occluded K⁺. The rate falls from 31 to 10 cycles/s, Na⁺ accumulates and volume grows by 6 % in an hour.")},
 {q:L("Увеличаваш теча на Na⁺ 5 пъти (честа импулсация). Какъв дял от ATP взема помпата?","You increase the Na⁺ leak 5-fold (frequent firing). What share of ATP does the pump take?"),
  opts:[L("Остава 33 %","It stays at 33 %"),L("Расте до ≈ 59 %","It rises to ≈ 59 %"),L("Пада до 20 %","It falls to 20 %")],a:1,set:{"pre": "norm", "sl": {"PNa": 5}},
  expl:L("[Na⁺]ᵢ расте до 66 mmol/L и помпата ускорява от 31 на 89 цикъла/s, близо до максимума си. Затова активните неврони харчат повечето си ATP за помпата.","[Na⁺]ᵢ rises to 66 mmol/L and the pump speeds up from 31 to 89 cycles/s, close to its maximum. That is why active neurons spend most of their ATP on the pump.")},
 {q:L("K⁺ отвън се покачва на 8 mmol/L. Ускорява ли се помпата достатъчно, за да върне потенциала?","Outside K⁺ rises to 8 mmol/L. Does the pump speed up enough to restore the potential?"),
  opts:[L("Да, потенциалът се връща на −80 mV","Yes, the potential returns to −80 mV"),L("Не: местата за K⁺ са наситени, потенциалът остава −68 mV","No: the K⁺ sites are saturated, the potential stays at −68 mV"),L("Помпата спира","The pump stops")],a:1,set:{"pre": "hyperK", "sl": {}},
  expl:L("K₀,₅ за K⁺ отвън е ≈ 1,3 mmol/L, затова над 4 mmol/L помпата почти не ускорява. E_K става −77 mV и мембраната се деполяризира.","K₀.₅ for outside K⁺ is ≈ 1.3 mmol/L, so above 4 mmol/L the pump barely speeds up. E_K becomes −77 mV and the membrane depolarises.")},
];
const gl=[
 {t:L("Na⁺/K⁺-ATP-аза","Na⁺/K⁺-ATPase"),re:"Na⁺/K⁺[- ]?(ATP-?аза[а-я]*|помп[а-я]*)|натриево-калиев[а-я]* помп[а-я]*",d:L("Мембранна помпа от P-тип: за един ATP изнася 3 Na⁺ и внася 2 K⁺ срещу градиентите им.","A P-type membrane pump: for one ATP it exports 3 Na⁺ and imports 2 K⁺ against their gradients.")},
 {t:L("Цикъл на Post–Albers","Post–Albers cycle"),re:"Post[–-]Albers|цикъл[а-я]* на помпата",d:L("Редуване на E1 (местата навътре, висок афинитет към Na⁺) и E2 (местата навън, висок афинитет към K⁺), превключвано от фосфорилиране.","Alternation of E1 (sites facing in, high Na⁺ affinity) and E2 (sites facing out, high K⁺ affinity), switched by phosphorylation.")},
 {t:L("Оклузия","Occlusion"),re:"оклузи[а-я]*|оклудиран[а-я]*",d:L("Състояние, в което йоните са затворени в белтъка и не са достъпни от нито една страна на мембраната.","A state in which the ions are trapped inside the protein and accessible from neither side of the membrane.")},
 {t:L("Фосфоензим","Phosphoenzyme"),re:"фосфоензим[а-я]*|E1P|E2P",d:L("Помпата с фосфат върху аспартат (Asp369). E1P държи 3 Na⁺, E2P е отворена навън.","The pump with phosphate on an aspartate (Asp369). E1P holds 3 Na⁺; E2P is open to the outside.")},
 {t:L("Електрогенна помпа","Electrogenic pump"),re:"електрогенн[а-я]*",d:L("Помпа, която пренася нетен заряд. Тук излиза един положителен заряд на цикъл и потенциалът става с ≈ 4 mV по-отрицателен.","A pump that moves net charge. Here one positive charge leaves per cycle, making the potential ≈ 4 mV more negative.")},
 {t:L("Сърдечни гликозиди","Cardiac glycosides"),re:"гликозид[а-я]*|дигоксин[а-я]*|уабаин[а-я]*|дигиталис[а-я]*",d:L("Дигоксин и уабаин: свързват се отвън с E2P и заключват помпата. K⁺ отвън се конкурира с тях.","Digoxin and ouabain: they bind E2P from outside and lock the pump. Outside K⁺ competes with them.")},
 {t:L("Na⁺/Ca²⁺ обменник (NCX)","Na⁺/Ca²⁺ exchanger (NCX)"),re:"NCX|Na⁺/Ca²⁺[- ]обменник[а-я]*",d:L("Изнася 1 Ca²⁺ срещу вход на 3 Na⁺ с енергията на Na⁺ градиента. При по-висок [Na⁺]ᵢ изнася по-малко Ca²⁺.","Exports 1 Ca²⁺ in exchange for 3 Na⁺ entering, powered by the Na⁺ gradient. With higher [Na⁺]ᵢ it exports less Ca²⁺.")},
 {t:L("Положителен инотропен ефект","Positive inotropic effect"),re:"инотроп[а-я]*",d:L("По-силно съкращение на миокарда при същата дължина на влакната; при дигоксин идва от повече Ca²⁺ в ретикулума.","Stronger myocardial contraction at the same fibre length; with digoxin it comes from more Ca²⁺ in the reticulum.")},
 {t:L("Модел „помпа–теч“","Pump–leak model"),re:"помпа[–-]теч|течов[а-я]*",d:L("В стационарно състояние помпата изнася толкова Na⁺ и внася толкова K⁺, колкото минават пасивно по каналите.","At steady state the pump exports as much Na⁺ and imports as much K⁺ as pass passively through channels.")},
 {t:L("Цитотоксичен оток","Cytotoxic oedema"),re:"цитотоксич[а-я]* оток[а-я]*|набъбва[а-я]*",d:L("Набъбване на клетките при спряла помпа: Na⁺ и Cl⁻ влизат, а непроникващите аниони задържат водата.","Cell swelling when the pump stops: Na⁺ and Cl⁻ enter and impermeant anions hold the water.")},
];
/*GEN:END*/

  // ---------- ИЗГЛЕД: (3D етапите STG_NKA идват от ядрото) → пресети → цикъл и потоци → статистики → бележка → графики → плъзгачи → експерименти ----------
  function view(main) {
    S.p = M.params0(); S.s = M.init(S.p); S.t = 0; S.view = "na"; S.fast = false; S.wash = false;
    const EXPV = EXP.map(e => { const o = e.set || {}, sl = Object.assign({}, o.sl); SLK.forEach(k => { if (o[k] != null) sl[k] = o[k]; });
      return Object.assign({}, e, { set: { pre: o.pre || "norm", sl, ev: o.ev } }); });
    let cfg = null, alive = true;
    const spdL = () => T_(S.fast ? L("Време: 5 min/s", "Time: 5 min/s") : L("Време: 1 min/s", "Time: 1 min/s"));
    const ev = {
      spd: { l: spdL(), f: () => { S.fast = !S.fast; if (cfg) cfg.speed = S.fast ? 5 : 1; const b = main.querySelector('[data-ev="spd"]'); if (b) b.textContent = spdL(); } },
      wash: { l: T_(L("Отмий уабаина", "Wash out ouabain")), f: () => { S.wash = true; } }
    };
    function setView(v) {
      if (!KV[v]) return;
      S.view = v;
      main.querySelectorAll("#nkaViews button").forEach(b => { const on = b.dataset.v === v; b.classList.toggle("on", on); b.setAttribute("aria-pressed", on ? "true" : "false"); });
    }
    cfg = {
      key: XK, h2: L("Na⁺/K⁺-ATP-аза: помпа и течове", "Na⁺/K⁺-ATPase: pump and leaks"),
      lead: L("Помпата изнася 3 Na⁺ и внася 2 K⁺ за един ATP. Горе е цикълът в 3D по етапи. Долу е клетка с помпи и течове на Na⁺, K⁺ и Cl⁻: вляво се вижда какъв дял от помпите е във всяко от четирите състояния, вдясно са потоците, потенциалът и обемът. Избери състояние или мести плъзгачите. Времето е ускорено: 1 секунда е 1 минута.", "The pump moves 3 Na⁺ out and 2 K⁺ in per ATP. The staged 3D cycle is above. Below is a cell with pumps and leaks of Na⁺, K⁺ and Cl⁻: the left shows what share of the pumps is in each of the four states, the right shows fluxes, potential and volume. Pick a condition or move the sliders. Time is accelerated: 1 second is 1 minute."),
      ch: 320, cw: 640, speed: 1, dtmax: 0.25, recdt: 0.2, hmax: 900,
      sl: SL.map(o => Object.assign({}, o, o.unit ? { unit: T_(o.unit) } : {})), pre: PRE, exp: EXPV, plots, ev,
      init: p => { S.wash = false; S.p = full(p); S.s = M.init(S.p); S.t = 0; return S.s; },
      step(s, p, dt) { if (!(dt > 0)) return; S.p = full(p); S.s = M.step(S.s, S.p, dt); S.t += dt; },
      rec: (s, p, t) => { const d = M.derived(S.s, S.p); return [t, S.s.Nai, S.s.Ki, d.Vm, d.EK, d.volPct]; },
      calc: () => null, stats: () => stats(), note: () => note(), draw, legend: legend()
    };
    mkSim(main, cfg);
    const card = main.querySelector(".card");
    main.querySelectorAll(".card .btns .b").forEach(b => { b.style.minHeight = "44px"; });
    const sel = main.querySelector("#zPre"); if (sel) { sel.style.minHeight = "44px"; sel.setAttribute("aria-label", T_(L("Състояние", "Condition"))); }
    const p0 = main.querySelector("#zP0"), grid = p0 && p0.parentElement;
    if (card && grid) {
      const tg = document.createElement("div");
      tg.className = "toggle"; tg.id = "nkaViews"; tg.setAttribute("role", "group"); tg.setAttribute("aria-label", T_(L("Графика на скоростта", "Rate plot"))); tg.style.cssText = "flex-wrap:wrap;margin:10px 0 8px;max-width:100%";
      tg.innerHTML = VIEWS.map(a => `<button data-v="${a[0]}" aria-pressed="false" style="min-height:44px">${T_(a[1])}</button>`).join("");
      grid.parentElement.insertBefore(tg, grid);
      tg.querySelectorAll("button").forEach(b => { b.onclick = () => setView(b.dataset.v); });
    }
    setView("na");
    // синхрон с 3D: STG_NKA няма onMech (сцената не чете модела). „Виж в 3D“ (qStgBtn) вика __stg.stgNKA.go(stg − 1) с пореден номер 1–13
    const hook = () => {
      if (!alive) return;
      const g = window.__stg && window.__stg.stgNKA;
      if (!g || g.__nka || !g.go || !g.mech) return;
      const go0 = g.go; g.__nka = 1;
      g.go = i => { const e = STGMAP[((i % STGMAP.length) + STGMAP.length) % STGMAP.length]; try { g.mech(e[0], true); } catch (x) { console.error(x); } go0(e[1]); };
    };
    [0, 200, 800].forEach(ms => setTimeout(hook, ms));
    (window.__cleanups = window.__cleanups || []).push(() => { alive = false; });
  }

  // ---------- ТЕОРИЯ: цел → норма → механизъм → регулация → клиника → запомни ----------
  const li = a => "<ul>" + a.map(x => `<li>${x}</li>`).join("") + "</ul>";
  const fig = n => { try { return typeof BF !== "undefined" && BF[n] ? BF[n]() : undefined; } catch (e) { return undefined; } };
  // от стария урок остава разделът за строежа (текстът и преводът му са в index.html и en.js)
  const OLD = (() => { try { return (BOOK[ID].secs || []).filter(s => s.h === "Устройство"); } catch (e) { return []; } })();
  const book = {
    title: L("Na⁺/K⁺-ATP-аза", "Na⁺/K⁺-ATPase"),
    lead: L("Na⁺/K⁺-ATP-азата изнася 3 Na⁺ и внася 2 K⁺ срещу градиентите им за един ATP. Тя поддържа йонните градиенти, добавя около −4 mV към потенциала на покой и пази обема на клетката.", "The Na⁺/K⁺-ATPase moves 3 Na⁺ out and 2 K⁺ in against their gradients per ATP. It maintains the ion gradients, adds about −4 mV to the resting potential and protects cell volume."),
    adv: L("3D цикъл по етапи, кинетика с 4 състояния и клетка с помпа и течове · Guyton & Hall, 14 изд., гл. 4, 5, 22 и 30; Boron & Boulpaep, 3 изд., гл. 5; Post и сътр. 1972; Smith & Crampin 2004; Tosteson & Hoffman 1960; Rolfe & Brown 1997", "staged 3D cycle, 4-state kinetics and a cell with pump and leaks · Guyton & Hall, 14th ed., ch. 4, 5, 22 and 30; Boron & Boulpaep, 3rd ed., ch. 5; Post et al. 1972; Smith & Crampin 2004; Tosteson & Hoffman 1960; Rolfe & Brown 1997"),
    secs: [
      { h: L("Цел", "Purpose"), html:
        "<p>" + L("Na⁺ непрекъснато влиза в клетката, а K⁺ излиза през каналите на течовете. Без противодействие градиентите биха изчезнали за минути до часове. Помпата връща йоните обратно срещу градиентите им и плаща за това с ATP: това е <b>първичен активен транспорт</b>.", "Na⁺ constantly enters the cell and K⁺ leaves through the leak channels. Without opposition the gradients would vanish within minutes to hours. The pump returns the ions against their gradients and pays for it with ATP: this is <b>primary active transport</b>.") + "</p>" +
        li([
          L("<b>Градиенти:</b> ниският [Na⁺]ᵢ и високият [K⁺]ᵢ са основата на потенциала на покой, акционния потенциал и вторичния активен транспорт (SGLT, Na⁺/Ca²⁺ обменник).", "<b>Gradients:</b> low [Na⁺]ᵢ and high [K⁺]ᵢ underlie the resting potential, the action potential and secondary active transport (SGLT, Na⁺/Ca²⁺ exchanger)."),
          L("<b>Потенциал:</b> помпата е електрогенна и пряко добавя около −4 mV.", "<b>Potential:</b> the pump is electrogenic and directly adds about −4 mV."),
          L("<b>Обем:</b> изнася осмотично активни частици и не позволява на клетката да набъбне.", "<b>Volume:</b> it extrudes osmotically active particles and keeps the cell from swelling.")
        ]) },
      { h: L("Норма", "Normal values"), html:
        li([
          L("Стехиометрия: <b>3 Na⁺ навън : 2 K⁺ навътре : 1 ATP</b>.", "Stoichiometry: <b>3 Na⁺ out : 2 K⁺ in : 1 ATP</b>."),
          L("[Na⁺]: 142 mmol/L отвън и ≈ 12 mmol/L вътре. [K⁺]: 4 mmol/L отвън и ≈ 140 mmol/L вътре.", "[Na⁺]: 142 mmol/L outside and ≈ 12 mmol/L inside. [K⁺]: 4 mmol/L outside and ≈ 140 mmol/L inside."),
          L("В покой една помпа прави ≈ 30 цикъла в секунда при максимум ≈ 100: има голям резерв.", "At rest one pump makes ≈ 30 cycles per second with a maximum of ≈ 100: there is a large reserve."),
          L("Електрогенен принос ≈ −4 mV; потенциалът на покой в модела е ≈ −80 mV.", "Electrogenic contribution ≈ −4 mV; the resting potential in the model is ≈ −80 mV."),
          L("Разход: 19–28 % от ATP на тялото в покой, а в невроните 60–70 %.", "Cost: 19–28 % of the body's ATP at rest, and 60–70 % in neurons.")
        ]) }
    ].concat(OLD, [
      { h: L("Механизъм: цикълът на Post–Albers", "Mechanism: the Post–Albers cycle"), fig: fig("post"), cap: L("Цикълът на Post–Albers, опростен до четири състояния.", "The Post–Albers cycle, simplified to four states."), html:
        "<p>" + L("Помпата редува две конформации и никога не е отворена от двете страни едновременно.", "The pump alternates between two conformations and is never open to both sides at once.") + "</p>" +
        li([
          L("<b>E1·ATP:</b> местата гледат навътре и предпочитат Na⁺. Свързват се 3 Na⁺.", "<b>E1·ATP:</b> the sites face inward and prefer Na⁺. Three Na⁺ bind."),
          L("<b>E1P(3Na⁺):</b> ATP фосфорилира аспартат (Asp369) и Na⁺ остават затворени (оклудирани). ADP излиза.", "<b>E1P(3Na⁺):</b> ATP phosphorylates an aspartate (Asp369) and the Na⁺ ions are occluded. ADP leaves."),
          L("<b>E2P:</b> местата се отварят навън, афинитетът към Na⁺ пада и 3 Na⁺ излизат. Свързват се 2 K⁺.", "<b>E2P:</b> the sites open outward, Na⁺ affinity falls and 3 Na⁺ leave. Two K⁺ bind."),
          L("<b>E2(2K⁺):</b> фосфатът се отделя и K⁺ се оклудират. ATP се свързва с нисък афинитет, ускорява връщането към E1 и 2 K⁺ влизат в клетката.", "<b>E2(2K⁺):</b> the phosphate is released and K⁺ is occluded. ATP binds with low affinity, speeds the return to E1 and 2 K⁺ enter the cell.")
        ]) +
        "<p>" + L("Етапите се виждат в 3D в частта „Симулация“.", "The stages are shown in 3D in the “Simulation” part.") + "</p>" },
      { h: L("Електрогенна помпа и обем на клетката", "Electrogenic pump and cell volume"), fig: fig("nkaStoich"), cap: L("Всеки цикъл изнася 3 Na⁺ и внася 2 K⁺: нетно един положителен заряд напуска клетката.", "Each cycle moves 3 Na⁺ out and 2 K⁺ in: one net positive charge leaves the cell."), html:
        "<p>" + L("На всеки цикъл излизат 3 положителни заряда, а влизат 2. Този изходящ ток прави потенциала с около 4 mV по-отрицателен. При блок с уабаин точно тези 4 mV изчезват веднага, а останалата деполяризация идва бавно, с разсейването на градиентите.", "On each cycle 3 positive charges leave and 2 enter. This outward current makes the potential about 4 mV more negative. With ouabain block exactly these 4 mV vanish at once, and the remaining depolarisation comes slowly as the gradients run down.") + "</p>" +
        "<p>" + L("В клетката има белтъци и фосфати с отрицателен заряд, които не могат да излязат. Те задържат катиони и привличат вода. Помпата изнася повече частици, отколкото внася, а мембраната е слабо пропусклива за Na⁺, затова Na⁺ се държи като „непроникващ“ отвън и уравновесява осмотичното привличане. Когато помпата спре, клетката набъбва.", "The cell contains negatively charged proteins and phosphates that cannot leave. They hold cations and attract water. The pump extrudes more particles than it brings in, and the membrane is poorly permeable to Na⁺, so Na⁺ behaves as “impermeant” outside and balances the osmotic pull. When the pump stops, the cell swells.") + "</p>" },
      { h: L("Регулация", "Regulation"), html:
        li([
          L("<b>[Na⁺]ᵢ</b> е главният регулатор: трите места за Na⁺ не са наситени в покой, затова скоростта расте стръмно, когато влезе повече Na⁺.", "<b>[Na⁺]ᵢ</b> is the main regulator: the three Na⁺ sites are not saturated at rest, so the rate rises steeply when more Na⁺ enters."),
          L("<b>[K⁺]ₑ</b>: местата отвън са почти наситени при 4 mmol/L, затова хиперкалиемията ускорява помпата малко, а хипокалиемията я забавя.", "<b>[K⁺]ₑ</b>: the outside sites are almost saturated at 4 mmol/L, so hyperkalaemia speeds the pump up only a little, while hypokalaemia slows it."),
          L("<b>ATP</b>: нормалните 5 mmol/L са много над нужното; помпата се забавя едва при тежка исхемия.", "<b>ATP</b>: the normal 5 mmol/L is far above what is needed; the pump slows only in severe ischaemia."),
          L("<b>Инсулин и β₂-агонисти</b> ускоряват помпата и вкарват K⁺ в клетките. <b>Тиреоидните хормони</b> и алдостеронът увеличават броя на помпите.", "<b>Insulin and β₂-agonists</b> speed the pump up and drive K⁺ into cells. <b>Thyroid hormones</b> and aldosterone increase the number of pumps."),
          L("<b>Температура</b>: Q₁₀ ≈ 3; при охлаждане помпата изостава от течовете.", "<b>Temperature</b>: Q₁₀ ≈ 3; on cooling the pump falls behind the leaks.")
        ]) },
      { h: L("Клиника", "Clinical"), html:
        li([
          L("<b>Дигоксин</b> (сърдечна недостатъчност): блокира част от помпите в E2P. [Na⁺]ᵢ расте, Na⁺/Ca²⁺ обменникът изнася по-малко Ca²⁺ и съкращението се усилва.", "<b>Digoxin</b> (heart failure): blocks a fraction of the pumps in E2P. [Na⁺]ᵢ rises, the Na⁺/Ca²⁺ exchanger extrudes less Ca²⁺ and contraction strengthens."),
          L("<b>Хипокалиемия + дигоксин</b>: K⁺ и гликозидът се конкурират за едно място, затова ниският K⁺ засилва блока и токсичността (аритмии). Диуретиците са честа причина.", "<b>Hypokalaemia + digoxin</b>: K⁺ and the glycoside compete for one site, so low K⁺ strengthens the block and the toxicity (arrhythmias). Diuretics are a common cause."),
          L("<b>Исхемия</b>: без ATP помпата спира, Na⁺ и вода влизат и клетката набъбва (цитотоксичен оток).", "<b>Ischaemia</b>: without ATP the pump stops, Na⁺ and water enter and the cell swells (cytotoxic oedema)."),
          L("<b>Хиперкалиемия</b>: лекува се и с инсулин + глюкоза и β₂-агонисти, които преместват K⁺ в клетките през помпата.", "<b>Hyperkalaemia</b>: it is also treated with insulin + glucose and β₂-agonists, which shift K⁺ into cells through the pump.")
        ]) }
    ]),
    key: [
      L("<b>3 Na⁺ навън, 2 K⁺ навътре, 1 ATP</b>: първичен активен транспорт.", "<b>3 Na⁺ out, 2 K⁺ in, 1 ATP</b>: primary active transport."),
      L("<b>E1</b> (местата навътре, Na⁺) ↔ <b>E2</b> (местата навън, K⁺); превключва се с фосфорилиране на аспартат.", "<b>E1</b> (sites inward, Na⁺) ↔ <b>E2</b> (sites outward, K⁺); switched by phosphorylation of an aspartate."),
      L("<b>Електрогенна:</b> около −4 mV към потенциала на покой.", "<b>Electrogenic:</b> about −4 mV to the resting potential."),
      L("<b>[Na⁺]ᵢ е главният регулатор;</b> помпата пази обема на клетката и взема ≈ 1/3 от ATP (в невроните до 2/3).", "<b>[Na⁺]ᵢ is the main regulator;</b> the pump protects cell volume and takes ≈ 1/3 of ATP (up to 2/3 in neurons)."),
      L("<b>Дигоксинът блокира E2P;</b> хипокалиемията засилва действието му.", "<b>Digoxin blocks E2P;</b> hypokalaemia strengthens its effect.")
    ]
  };

  // заглавието на раздела: i18n.js помни липсващия превод отпреди зареждането на този файл, затова тук се поправя пряко
  const TT = L("Na⁺/K⁺-ATP-аза: фазите на помпата — PhysioNova", "Na⁺/K⁺-ATPase: the pump cycle — PhysioNova");   // точното заглавие от SYLLABUS (route го сглобява)
  const fixTitle = () => { if (document.title === TT && T_(book.title) !== book.title) document.title = EN[TT]; };
  try { const te = document.querySelector("title"); if (te && window.MutationObserver) new MutationObserver(fixTitle).observe(te, { childList: true, characterData: true, subtree: true }); } catch (e) {}
  // старата 3D сцена по етапи STG_NKA (STAGES.nka) и макро картата „В организма“ остават: ядрото ги монтира след view()
  // експериментите се пазят под нов ключ (exp_nka2), за да не се смесват с отговорите на старите
  try { if (typeof EXPKEY !== "undefined") EXPKEY[ID] = XK; const X = (window.__EXTRA_EXP = window.__EXTRA_EXP || {}); X[XK] = EXP; X[ID] = []; } catch (e) {}
  // EN за текстовете на старите сцени (събрани с __HARVEST)
Object.assign(EN,{"<i class=\"box\" style=\"background:#adb5bd\"></i>β-субединица": "<i class=\"box\" style=\"background:#adb5bd\"></i>β subunit", "3. ADP излиза: E1P(3Na⁺)": "3. ADP leaves: E1P(3Na⁺)", "3. ADP се освобождава": "3. ADP is released", "Na⁺/K⁺-ATP-аза: фазите на помпата — PhysioNova": "Na⁺/K⁺-ATPase: the pump cycle — PhysioNova", "Цикли: <b>#</b> · навън # Na⁺ · навътре # K⁺ · ATP: # · нетен заряд навън: +#": "Cycles: <b>#</b> · out # Na⁺ · in # K⁺ · ATP: # · net charge out: +#", "Едва когато и трите места са заети, N-доменът се накланя към <b>P-домена</b> и γ-фосфатът на ATP се пренася върху аспартат 369 (мотив DKTGT). Фосфорилирането затваря вътрешния вход: трите Na⁺ са <b>оклудирани</b>, т.е. затворени в белтъка и недостъпни от двете страни. Получава се фосфоензимът E1P. По това помпата се нарежда сред ATP-азите от <b>P-тип</b> (като SERCA и H⁺/K⁺-ATP-азата).": "Only when all three sites are occupied does the N-domain tilt towards the <b>P-domain</b> and the γ-phosphate of ATP is transferred onto aspartate 369 (the DKTGT motif). Phosphorylation closes the inner gate: the three Na⁺ are <b>occluded</b>, i.e. shut inside the protein and inaccessible from either side. The phosphoenzyme E1P forms. This places the pump among the <b>P-type</b> ATPases (like SERCA and the H⁺/K⁺-ATPase)."});
zRegister(ID, { name: L("Na⁺/K⁺-ATP-аза", "Na⁺/K⁺-ATPase"), view, book, tests, gl, en: EN });
})();
