/* ===== thermo: Терморегулация — модел, изглед, тест (надградена тема) =====
   Спецификация: design/topics/thermo/spec.json. Източници: Guyton & Hall гл. 74 (и 73), ASHRAE Fundamentals (hc, clo), Fanger.
   Модел: ядро + кожа (два капацитета), хипоталамусен термостат (Tset ← 37 + пироген), кожен кръвоток, треперене, несъкратителна термогенеза,
   радиация/конвекция/проводимост/изпарение (Ps по Magnus), пот с провал над 41,5 °C. 1 s = 2 min, подстъпки ≤0,05 min. */
(function () {
  "use strict";
  const ID = "thermo";
  // ---------- МОДЕЛ (чист JS; тест: node design/tools/spec-test.mjs thermo) ----------
  const M = {
  params0:()=>({ta:26,hum:40,wind:0.1,clo:0.6,pyro:0,anti:0,act:0,water:0,Tc0:37,set0:37,A:1.8,M0:85,shmax:350,nst:0.15,swmax:1.5}),
  init:p=>({Tc:p.Tc0,Ts:p.Tc0-3,Tset:p.set0}),
  ps:T=>0.611*Math.exp(17.27*T/(T+237.3)),
  derived(s,p){const cl=(x,a,b)=>Math.min(b,Math.max(a,x)),A=p.A;
      const err=(s.Tc-s.Tset)+0.05*(s.Ts-34);
      const reg=cl((s.Tc-29.5)/5,0,1);
      const fail=cl(42-s.Tc,0,1);
      const sbf=cl(0.19*Math.exp(3*reg*err),0.02,4);
      const K=9.5+64*sbf;
      const shiv=p.shmax*cl((-err-0.2)/1.0,0,1)*reg;
      const nst=p.nst*p.M0*cl(-err/1.0,0,1)*reg;
      const M=p.M0*Math.pow(1.1,s.Tc-37)+p.act+shiv+nst;
      const qcs=K*(s.Tc-s.Ts);
      const w=p.water?1:0,hc=w?200:Math.max(3.1,8.3*Math.pow(p.wind,0.6)),hr=w?0:4.7,Icl=w?0:0.155*p.clo;
      const tcl=p.ta+(s.Ts-p.ta)/(1+Icl*(hr+hc));
      const rad=A*hr*(tcl-p.ta),conv=A*hc*(tcl-p.ta),cond=w?0:0.4*(s.Ts-p.ta);
      const emax=w?0:Math.max(0,A*(this.ps(s.Ts)-p.hum/100*this.ps(p.ta))/(0.0276*p.clo+1/(16.5*hc)));
      const sweat=p.swmax*cl((err-0.1)/0.9,0,1)*fail;
      const ereq=sweat*675+20;
      const ev=w?0:Math.min(ereq,emax+5);
      const drip=w?0:Math.max(0,ereq-ev)/675;
      const loss=rad+conv+cond+ev,bal=M-loss;
      return {set:s.Tset,err,sbf,K,shiv,nst,M,qcs,hc,rad,conv,cond,dry:rad+conv+cond,emax,sweat,ereq,ev,drip,loss,bal,
       vaso:Math.log(sbf/0.02)/Math.log(200),tremor:shiv/p.shmax}},
  step(s,p,dt){const d=this.derived(s,p),tgt=37+p.pyro*(1-p.anti),hs=0.5*d.shiv;
      const Tc=Math.min(44,Math.max(20,s.Tc+60*(d.M-hs-d.qcs)/194000*dt));
      const Ts=Math.min(45,Math.max(-5,s.Ts+60*(d.qcs+hs-d.dry-d.ev)/48600*dt));
      return {Tc,Ts,Tset:s.Tset+(tgt-s.Tset)*dt/15}}};
  (window.__M = window.__M || {})[ID] = M;
  if (typeof zRegister !== "function") return;                           // в Node спираме тук
  const T_ = x => (window.T ? window.T(x) : x), EN = (window.__EN = window.__EN || {}), L = (bg, en) => { if (en) EN[bg] = en; return bg; };
  const f = (v, d) => (Number.isFinite(v) ? (typeof fmt === "function" ? fmt(v, d) : v.toFixed(d)) : "—").replace("-", "−");
  const C = () => { const z = window.ZCc || {}; return { red: z.red || "#e03131", blue: z.blue || "#1c7ed6", lblue: "#4dabf7", vio: z.vio || "#7950f2", grape: "#9c36b5", orange: "#e8590c", orange2: "#f76707", coral: "#ff8a65", grey: "#868e96" }; };

  // ---------- СЪСТОЯНИЕ: единственият източник за 3D и 2D ----------
  const S = (window.__S = window.__S || {})[ID] = { p: M.params0(), s: null, t: 0, anti: 0, water: 0 };
  S.s = M.init(S.p);
  const PRE = {
    comf: { n: L("Комфорт", "Comfort"), set: {}, info: L("Само кожният кръвоток; радиацията води.", "Skin blood flow alone; radiation leads.") },
    cold: { n: L("Студ", "Cold"), set: { ta: 0, clo: 1, wind: 2 }, info: L("Кожата изстива, ядрото остава ≈37 °C.", "Skin cools, core stays ≈37 °C.") },
    humid: { n: L("Горещ и влажен ден", "Hot humid day"), set: { ta: 35, hum: 85, clo: 0.3 }, info: L("Остава само изпарението; потта капе.", "Only evaporation remains; sweat drips.") },
    fever: { n: L("Треска", "Fever"), set: { pyro: 2.5 }, info: L("IL-1 → PGE₂: точка 39,5 °C; първо втрисане.", "IL-1 → PGE₂: set point 39.5 °C; chills first.") },
    stroke: { n: L("Топлинен удар", "Heat stroke"), set: { ta: 38, hum: 80, clo: 0.3, act: 200 }, info: L("Работа във влажна жега; >41 °C потенето спира.", "Work in humid heat; >41 °C sweating stops.") }
  };
  const full = p => {
    const o = Object.assign(M.params0(), (PRE[p.pre] || {}).set || {});
    ["ta", "hum", "wind", "clo", "pyro"].forEach(k => { if (p[k] != null) o[k] = p[k]; });
    o.anti = S.anti; o.water = S.water;
    return o;
  };

  // ---------- ИЗГЛЕД ----------
  const SL = [
    { k: "ta", label: L("Температура на въздуха", "Air temperature"), min: -10, max: 50, step: 1, value: 26, unit: "°C", hint: L("радиационна T = ta", "radiant T = ta") },
    { k: "hum", label: L("Влажност", "Humidity"), min: 5, max: 100, step: 5, value: 40, unit: "%", hint: L("G&H гл. 74", "G&H ch. 74") },
    { k: "wind", label: L("Вятър", "Wind"), min: 0, max: 10, step: 0.1, value: 0.1, d: 1, unit: "m/s", hint: L("hc = 8,3·v^0,6 (ASHRAE)", "hc = 8.3·v^0.6 (ASHRAE)") },
    { k: "clo", label: L("Облекло", "Clothing"), min: 0, max: 3, step: 0.1, value: 0.6, d: 1, unit: "clo", hint: L("1 clo = 0,155 m²K/W", "1 clo = 0.155 m²K/W") },
    { k: "pyro", label: L("Пироген (↑ зададена точка)", "Pyrogen (set-point rise)"), min: 0, max: 3, step: 0.1, value: 0, d: 1, unit: "°C", hint: L("IL-1 → PGE₂", "IL-1 → PGE₂") }
  ];
  const TX = {
    bal: L("Топлинен баланс, W", "Heat balance, W"), prod: L("Топлопродукция", "Production"), loss: L("Загуби", "Losses"),
    basal: L("базална", "basal"), shiv: L("треперене", "shivering"), nst: L("хим. (UCP1)", "chem. (UCP1)"), act: L("активност", "activity"), gain: L("приток", "gain"),
    rad: L("радиация", "radiation"), conv: L("конвекция", "convection"), cond: L("проводимост", "conduction"), ev: L("изпарение", "evaporation"),
    thermo: L("Термостат", "Thermostat"), core: L("ядро", "core"), skin: L("кожа", "skin"), set: L("точка", "set"),
    sbf: L("Кожен кръвоток", "Skin blood flow"), sweat: L("Пот", "Sweat"), tremor: L("Треперене", "Shivering"),
    drip: L("капе", "dripping"), net: L("Баланс", "Balance"), min: L("време, min", "time, min"), temp: L("°C", "°C"), w: L("W", "W")
  };
  function draw(g, p, R, t) {
    const P = S.p, s = S.s, d = M.derived(s, P), c = C(), F = "Commissioner, sans-serif";
    g.fillStyle = "#16181c"; g.fillRect(0, 0, 640, 300);
    g.textBaseline = "alphabetic"; g.textAlign = "left";
    // --- ляво: продукция срещу загуби ---
    g.font = "600 12px " + F; g.fillStyle = "rgba(255,255,255,.85)"; g.fillText(T_(TX.bal), 20, 20);
    const base0 = M.params0().M0 * Math.pow(1.1, s.Tc - 37);
    const prod = [[TX.basal, base0, c.grey], [TX.shiv, d.shiv, c.vio], [TX.nst, d.nst, c.orange2], [TX.act, P.act, c.grape]];
    const loss = [[TX.rad, d.rad, c.red], [TX.conv, d.conv, c.orange], [TX.cond, d.cond, c.lblue], [TX.ev, d.ev, c.blue]];
    let gain = 0; loss.forEach(r => { if (r[1] < 0) { gain -= r[1]; } });
    if (gain > 1) prod.push([TX.gain, gain, c.coral]);
    const sp = prod.reduce((a, r) => a + r[1], 0), sl = loss.reduce((a, r) => a + Math.max(0, r[1]), 0);
    const vmax = Math.max(300, sp * 1.08, sl * 1.08), yb = 272, H = 224;
    const col = (x, rows, title) => {
      let y = yb;
      rows.forEach(r => {
        const v = Math.max(0, r[1]); if (v < 0.5) return;
        const h = v / vmax * H; g.fillStyle = r[2]; g.fillRect(x, y - h, 58, h - 1);
        if (h >= 13) { g.font = "11px " + F; g.fillStyle = "rgba(255,255,255,.85)"; g.fillText(T_(r[0]) + " " + f(v, 0), x + 64, y - h / 2 + 4); }
        y -= h;
      });
      g.font = "600 11px " + F; g.fillStyle = "rgba(255,255,255,.7)"; g.fillText(T_(title), x, yb + 16);
    };
    col(20, prod, TX.prod); col(170, loss, TX.loss);
    g.font = "600 13px " + F; g.fillStyle = Math.abs(d.bal) < 5 ? "rgba(255,255,255,.9)" : d.bal > 0 ? c.red : c.lblue;
    g.fillText(T_(TX.net) + " " + (d.bal > 0 ? "+" : "") + f(d.bal, 0) + " " + T_(TX.w), 20, 40);
    // --- дясно: термостат ---
    const X = 335;
    g.font = "600 12px " + F; g.fillStyle = "rgba(255,255,255,.85)"; g.fillText(T_(TX.thermo), X, 20);
    const y0 = 270, y1 = 40, TY = T => y0 - (Math.min(42, Math.max(30, T)) - 30) / 12 * (y0 - y1);
    g.fillStyle = "rgba(255,255,255,.1)"; g.fillRect(X + 18, y1, 14, y0 - y1);
    g.fillStyle = s.Tc >= 40 ? c.red : s.Tc <= 35 ? c.blue : c.coral; g.fillRect(X + 18, TY(s.Tc), 14, y0 - TY(s.Tc));
    g.font = "10px " + F; g.fillStyle = "rgba(255,255,255,.5)";
    for (let T = 30; T <= 42; T += 2) { g.fillRect(X + 33, TY(T), 4, 1); g.fillText(String(T), X + 40, TY(T) + 3); }
    g.fillStyle = c.vio; g.fillRect(X + 10, TY(s.Tset) - 1, 30, 3);                     // зададена точка
    g.font = "600 11px " + F; g.fillStyle = c.vio; g.textAlign = "right"; g.fillText(T_(TX.set) + " " + f(s.Tset, 1), X + 8, TY(s.Tset) + 4);
    g.fillStyle = c.lblue; g.fillText(T_(TX.skin) + " " + f(s.Ts, 1), X + 1, TY(s.Ts) + 4); g.textAlign = "left";
    g.fillStyle = c.lblue; g.beginPath(); g.moveTo(X + 12, TY(s.Ts)); g.lineTo(X + 4, TY(s.Ts) - 4); g.lineTo(X + 4, TY(s.Ts) + 4); g.closePath(); g.fill();
    g.font = "600 13px " + F; g.fillStyle = c.red; g.fillText(T_(TX.core) + " " + f(s.Tc, 1) + " °C", X + 70, TY(s.Tc) + 4);
    // --- дясно: изходи ---
    const bars = [[TX.sbf, d.sbf, 4, f(d.sbf, 2) + " " + "L/min", c.red], [TX.sweat, d.sweat, 1.5, f(d.sweat, 2) + " " + "L/h", c.blue], [TX.tremor, d.shiv, 350, f(d.shiv, 0) + " W", c.vio]];
    bars.forEach((r, i) => { const y = 70 + i * 62, bx = 480, bw = 140;
      g.font = "12px " + F; g.fillStyle = "rgba(255,255,255,.7)"; g.fillText(T_(r[0]), bx, y);
      g.fillStyle = "rgba(255,255,255,.08)"; g.fillRect(bx, y + 8, bw, 12); g.fillStyle = r[4]; g.fillRect(bx, y + 8, Math.max(1, Math.min(1, r[1] / r[2]) * bw), 12);
      g.font = "600 13px " + F; g.fillStyle = "rgba(255,255,255,.92)"; g.fillText(r[3], bx, y + 38); });
    if (d.drip > 0.01) { g.font = "600 11px " + F; g.fillStyle = c.lblue; g.fillText(T_(TX.drip) + " " + f(d.drip, 2) + " L/h", 480, 262); }
  }
  function stats() {
    const P = S.p, s = S.s, d = M.derived(s, P);
    const a = [[L("Ядро", "Core"), f(s.Tc, 1) + " °C"], [L("Кожа", "Skin"), f(s.Ts, 1) + " °C"], [L("Зададена точка", "Set point"), f(s.Tset, 1) + " °C"],
      [L("Топлопродукция", "Heat production"), f(d.M, 0) + " W"], [L("Загуби общо", "Total loss"), f(d.loss, 0) + " W"], [L("Баланс", "Balance"), (d.bal > 0 ? "+" : "") + f(d.bal, 0) + " W"],
      [L("Кожен кръвоток", "Skin blood flow"), f(d.sbf, 2) + " L/min"], [L("Пот", "Sweat"), f(d.sweat, 2) + " L/h"], [L("Изпарение", "Evaporation"), f(d.ev, 0) + " W"], [L("Треперене", "Shivering"), f(d.shiv, 0) + " W"]];
    return a.map(x => [T_(x[0]), x[1]]);
  }
  function note() {
    const P = S.p, s = S.s, d = M.derived(s, P);
    if (s.Tc > 40) return T_(L("Топлинен удар: над ≈41,5 °C хипоталамусът отказва, потенето спира и температурата се качва още. Нужно е бързо охлаждане.", "Heat stroke: above ≈41.5 °C the hypothalamus fails, sweating stops and temperature climbs further. Rapid cooling is needed."));
    if (s.Tc < 35) return T_(L("Хипотермия: под ≈34 °C регулацията отслабва, под 29–30 °C спира. Треперенето не стига да покрие загубата.", "Hypothermia: below ≈34 °C regulation weakens, below 29–30 °C it stops. Shivering cannot cover the loss."));
    if (d.err < -0.3 && d.shiv > 5) return T_(L("Ядрото е под зададената точка: кожните съдове се свиват и тялото трепери (втрисане).", "The core is below the set point: skin vessels constrict and the body shivers (chills)."));
    if (d.sweat > 0.1) return T_(L("Ядрото е над зададената точка: кожните съдове се разширяват и тялото се поти. Колкото повече пот се изпарява, толкова по-добре — влажността и дрехите я ограничават.", "The core is above the set point: skin vessels dilate and the body sweats. The more sweat evaporates the better — humidity and clothing limit it."));
    if (S.s.Tset > 38) return T_(L("Зададената точка е повишена (треска): тялото пази по-висока температура и реагира на 37 °C като на студ.", "The set point is raised (fever): the body defends a higher temperature and treats 37 °C as cold."));
    return T_(L("Комфорт: ядрото е ≈37 °C и се пази само с кожния кръвоток; отдаването е главно радиация.", "Comfort: the core is ≈37 °C, held by skin blood flow alone; loss is mainly radiation."));
  }
  const plots = [
    { f: (p, R, h) => { const T = Math.max(60, Math.ceil((h.length ? h[h.length - 1][0] : 0) / 30) * 30), x = h.map(a => a[0]), all = h.flatMap(a => [a[1], a[2], a[3]]);
      return { xmin: Math.max(0, T - 240), xmax: T, ymin: Math.min(34, Math.floor(Math.min(36, ...all))), ymax: Math.max(40, Math.ceil(Math.max(39, ...all))), xlabel: T_(TX.min), ylabel: "°C",
        series: [{ x, y: h.map(a => a[2]), color: C().vio, width: 2, dash: [5, 4] }, { x, y: h.map(a => a[3]), color: C().lblue, width: 1.6 }, { x, y: h.map(a => a[1]), color: C().red, width: 2.4 }] }; } },
    { f: (p, R, h) => { const T = Math.max(60, Math.ceil((h.length ? h[h.length - 1][0] : 0) / 30) * 30), x = h.map(a => a[0]), all = h.flatMap(a => [a[4], a[5]]);
      return { xmin: Math.max(0, T - 240), xmax: T, ymin: Math.min(-100, Math.floor(Math.min(0, ...all) / 100) * 100), ymax: Math.max(300, Math.ceil(Math.max(0, ...all) / 100) * 100), xlabel: T_(TX.min), ylabel: "W",
        series: [{ x, y: h.map(a => a[4]), color: C().orange2, width: 2.4 }, { x, y: h.map(a => a[5]), color: C().blue, width: 2 }], hlines: [{ y: 0, color: C().grey, label: "0" }] }; } }
  ];
  /*GEN:BEGIN*/
const tests=[
 {q:L("Гол човек седи в стая с нормална температура. По кой път губи най-много топлина?","A naked person sits in a room at normal temperature. By which route is most heat lost?"),
  opts:[L("Проводимост към стола","Conduction to the chair"),L("Радиация","Radiation"),L("Изпарение","Evaporation"),L("Конвекция","Convection")],a:1,lvl:"R",stg:1,
  why:["≈3 %.",
   L("Вярно: ≈60 %.","Correct: ≈60 %."),
   "≈22 %.",
   "≈15 %."],
  expl:L("G&H гл. 74: радиация ≈60 %, изпарение ≈22 %, въздух ≈15 %, предмети ≈3 %.","G&H ch. 74: radiation ≈60 %, evaporation ≈22 %, air ≈15 %, objects ≈3 %.")},
 {q:L("Колко топлина отнема изпарението на 1 g вода от кожата?","How much heat does evaporation of 1 g of water from the skin remove?"),
  opts:[L("≈0,58 kcal","≈0.58 kcal"),L("≈0,058 kcal","≈0.058 kcal"),"≈58 kcal",L("≈5,8 kcal","≈5.8 kcal")],a:0,lvl:"R",stg:3,
  why:[L("Вярно.","Correct."),
   L("×10 по-малко.","10× too little."),
   L("×100 повече.","100× too much."),
   L("×10 повече.","10× too much.")],
  expl:L("Скритата топлина на изпарение е 0,58 kcal/g — затова изпарен литър пот отнема ≈580 kcal.","Latent heat of evaporation is 0.58 kcal/g — an evaporated litre of sweat removes ≈580 kcal.")},
 {q:L("Къде се намират топлочувствителните неврони на „термостата“?","Where are the warm-sensitive neurons of the 'thermostat'?"),
  opts:[L("В продълговатия мозък","In the medulla"),L("В моторната кора","In the motor cortex"),L("В малкия мозък","In the cerebellum"),L("В преоптичната област на предния хипоталамус","In the preoptic area of the anterior hypothalamus")],a:3,lvl:"R",stg:4,
  why:[L("Дишане и съдов тонус.","Breathing and vascular tone."),
   L("Волеви движения.","Voluntary movement."),
   L("Координация.","Coordination."),
   L("Вярно.","Correct.")],
  expl:L("Преоптичната/предна хипоталамусна област е основният температурен сензор и интегратор.","The preoptic/anterior hypothalamic area is the main temperature sensor and integrator.")},
 {q:L("Защо свиването на кожните съдове пести топлина?","Why does constriction of skin vessels conserve heat?"),
  opts:[L("Кръвта не носи топлина от ядрото до венозния плексус и кожата с подкожието изолира","Blood stops carrying core heat to the venous plexus and skin with subcutis insulates"),L("Кожата сама произвежда повече топлина","The skin itself produces more heat"),L("Свиването вдига основната обмяна","Constriction raises basal metabolism"),L("Потта става по-гъста","Sweat becomes thicker")],a:0,lvl:"U",stg:2,
  why:[L("Вярно.","Correct."),
   L("Кожата не е източник.","Skin is not a source."),
   L("ОО не зависи от това.","BMR is unrelated."),
   L("Не засяга потта.","Sweat is unaffected.")],
  expl:L("Кожният кръвоток е „радиаторът“: от почти нула до ≈30 % от СВ.","Skin blood flow is the 'radiator': from near zero to ≈30 % of cardiac output.")},
 {q:L("35 °C и 85 % влажност: човекът се поти обилно, но ядрото продължава да се затопля. Защо?","35 °C and 85 % humidity: the person sweats heavily, yet the core keeps warming. Why?"),
  opts:[L("Метаболизмът е паднал","Metabolism has fallen"),L("Потните жлези са спрели","Sweat glands have stopped"),L("Налягането на парите във въздуха е близко до това на кожата и потта не се изпарява","Air vapour pressure is close to the skin's, so sweat does not evaporate"),L("Радиацията внася много топлина","Radiation brings in a lot of heat")],a:2,lvl:"U",stg:3,
  why:[L("Метаболизмът леко расте.","Metabolism rises slightly."),
   L("Жлезите секретират.","Glands are secreting."),
   L("Вярно.","Correct."),
   L("Въздух ≈ кожа → радиация ≈0.","Air ≈ skin → radiation ≈0.")],
  expl:L("Изпарението зависи от разликата в налягането на водните пари. Капещата пот не отнема топлина.","Evaporation depends on the water-vapour pressure difference. Dripping sweat removes no heat.")},
 {q:L("Каква е ролята на химичната (нетреперна) термогенеза?","What is the role of chemical (non-shivering) thermogenesis?"),
  opts:[L("У възрастни ≈+10–15 %, у новородени до +100 % от топлопродукцията","Adults ≈+10–15 %, newborns up to +100 % of heat production"),L("Основен механизъм у възрастни (+100 %)","Main mechanism in adults (+100 %)"),L("Липсва у новородените","Absent in newborns"),L("Еднаква у всички възрастни и новородени","The same in adults and newborns")],a:0,lvl:"U",stg:5,
  why:[L("Вярно.","Correct."),
   L("У възрастни е малко.","Small in adults."),
   L("Обратното.","The opposite."),
   L("Новородените имат повече.","Newborns have more.")],
  expl:L("Норадреналин → β₃ → липолиза → UCP1 разпряга дишането от ATP и енергията става топлина.","Noradrenaline → β₃ → lipolysis → UCP1 uncouples respiration from ATP and the energy becomes heat.")},
 {q:L("В началото на треска пациентът трепери и му е студено при 38 °C. Защо?","At the onset of fever the patient shivers and feels cold at 38 °C. Why?"),
  opts:[L("Хипоталамусът е увреден","The hypothalamus is damaged"),L("Пирогените действат пряко върху мускулите","Pyrogens act directly on muscle"),L("Загубата на топлина е увеличена","Heat loss is increased"),L("Зададената точка е по-висока от действителната температура","The set point is above the actual temperature")],a:3,lvl:"U",stg:6,
  why:[L("Регулацията работи.","Regulation works."),
   L("Действат чрез PGE₂.","They act via PGE₂."),
   L("Загубата е намалена.","Loss is reduced."),
   L("Вярно.","Correct.")],
  expl:L("IL-1 → PGE₂ вдигат зададената точка; включват се реакциите срещу студ, докато ядрото я достигне.","IL-1 → PGE₂ raise the set point; cold responses run until the core reaches it.")},
 {q:L("Маратонец при 30 °C и висока влажност колабира. Ректално 41,8 °C, объркан, кожата е гореща и суха. Кое е вярно?","A marathon runner collapses at 30 °C and high humidity. Rectal 41.8 °C, confused, skin hot and dry. Which is right?"),
  opts:[L("Треска — дайте антипиретик","Fever — give an antipyretic"),L("Топлинен колапс — стига да пие вода","Heat exhaustion — just drink water"),L("Хипогликемия — дайте глюкоза","Hypoglycaemia — give glucose"),L("Топлинен удар — отказ на терморегулацията, спешно охлаждане","Heat stroke — thermoregulation failed, cool urgently")],a:3,lvl:"A",stg:7,
  why:[L("Точката не е вдигната.","Set point is not raised."),
   L("Там Tc е почти нормална.","Tc is near normal there."),
   L("Не обяснява 41,8 °C.","Does not explain 41.8 °C."),
   L("Вярно.","Correct.")],
  expl:L("Топлинен удар: >40,5 °C, нарушено съзнание, често суха кожа.","Heat stroke: >40.5 °C, altered consciousness, often dry skin.")},
 {q:L("Дете с 39,5 °C получава ибупрофен. След 30 min е зачервено и мокро от пот. Какво става?","A child at 39.5 °C gets ibuprofen. 30 min later the child is flushed and soaked in sweat. What is happening?"),
  opts:[L("Лекарството пряко стимулира потните жлези","The drug directly stimulates sweat glands"),L("Развива се топлинен удар","Heat stroke is developing"),L("Зададената точка пада под действителната температура и се включва отдаването на топлина","The set point falls below the actual temperature and heat loss switches on"),L("Треската се засилва","The fever is worsening")],a:2,lvl:"A",stg:6,
  why:[L("Не действа на жлезите.","No direct action on glands."),
   L("Регулацията работи.","Regulation works."),
   L("Вярно.","Correct."),
   L("Температурата пада.","Temperature is falling.")],
  expl:L("„Криза“ на треската: тялото е „прегрято“ спрямо новата нормална точка.","The 'crisis' of fever: the body is 'overheated' relative to the restored set point.")},
 {q:L("Защо антипиретиците не помагат при топлинен удар?","Why do antipyretics not help in heat stroke?"),
  opts:[L("Те повишават температурата","They raise temperature"),L("Блокират потенето","They block sweating"),L("Зададената точка е нормална; проблемът е, че топлината не може да излезе","The set point is normal; the problem is that heat cannot leave"),L("Действат само при деца","They only work in children")],a:2,lvl:"A",stg:7,
  why:[L("Не я вдигат.","They do not."),
   L("Не блокират потенето.","They do not block sweating."),
   L("Вярно.","Correct."),
   L("Действат при всички.","Work at all ages.")],
  expl:L("Сваля само вдигната от PGE₂ точка; при топлинен удар — физическо охлаждане.","It only lowers a PGE₂-raised set point; heat stroke needs physical cooling.")},
 {q:L("Рибар пада във вода с 2 °C. Трепери максимално, но ядрото пада. Защо?","A fisherman falls into 2 °C water. He shivers maximally but his core falls. Why?"),
  opts:[L("Водата вдига зададената точка","Water raises the set point"),L("Във водата треперенето спира","Shivering stops in water"),L("Изпарението е много голямо","Evaporation is very large"),L("Водата отнема топлина многократно по-бързо от въздуха и загубите надхвърлят топлопродукцията","Water removes heat many times faster than air and losses exceed heat production")],a:3,lvl:"A",stg:7,
  why:[L("Не действа на точката.","No effect on set point."),
   L("Продължава до ≈30 °C.","It goes on to ≈30 °C."),
   L("Във вода няма изпарение.","No evaporation in water."),
   L("Вярно.","Correct.")],
  expl:L("Под ≈34 °C регулацията отслабва, под ≈29 °C изчезва — затова хипотермията се самоусилва.","Below ≈34 °C regulation weakens and below ≈29 °C it is lost — so hypothermia is self-reinforcing.")},
 {q:L("Пациент под обща анестезия с мускулни релаксанти е в студена операционна. Кой механизъм срещу студа липсва напълно?","A patient under general anaesthesia with muscle relaxants lies in a cold theatre. Which defence against cold is completely absent?"),
  opts:[L("Неусетното изпарение","Insensible evaporation"),L("Вазоконстрикцията","Vasoconstriction"),L("Треперенето","Shivering"),L("Химичната термогенеза","Chemical thermogenesis")],a:2,lvl:"A",stg:5,
  why:[L("Това е загуба.","That is a loss."),
   L("Отслабена, не блокирана.","Weakened, not blocked."),
   L("Вярно.","Correct."),
   L("Не зависи от мускулите.","Independent of muscle.")],
  expl:L("Релаксантите блокират нервно-мускулния синапс, затова треперене няма; пациентът се затопля активно.","Relaxants block the neuromuscular junction, so there is no shivering; the patient is actively warmed.")},
];
const EXP=[
 {q:L("Пусни „Студ“. Кое се променя повече — ядрото или кожата?","Run 'Cold'. Which changes more — the core or the skin?"),
  opts:[L("Ядрото пада с ≈5 °C","The core falls by ≈5 °C"),L("Кожата изстива с ≈10 °C, ядрото остава ≈37 °C","The skin cools by ≈10 °C, the core stays ≈37 °C"),L("И двете остават еднакви","Both stay the same")],a:1,set:{"pre": "cold"},
  expl:L("Вазоконстрикцията жертва кожата, за да пази ядрото; треперенето покрива загубата.","Vasoconstriction sacrifices the skin to protect the core; shivering covers the loss.")},
 {q:L("„Горещ и влажен ден“, после вятър 3 m/s. Какво става с капещата пот?","'Hot humid day', then wind 3 m/s. What happens to dripping sweat?"),
  opts:[L("Почти изчезва — вятърът засилва изпарението","It almost disappears — wind boosts evaporation"),L("Увеличава се","It increases"),L("Не се променя","No change")],a:0,set:{"pre": "humid", "wind": 3},
  expl:L("Вятърът отнася наситения слой въздух до кожата; максималното изпарение расте.","Wind removes the saturated air layer by the skin; maximal evaporation rises.")},
 {q:L("Пусни „Треска“ и гледай първите 15 min. Какво прави тялото?","Run 'Fever' and watch the first 15 min. What does the body do?"),
  opts:[L("Поти се","It sweats"),L("Свива кожните съдове и трепери","It constricts skin vessels and shivers"),L("Нищо","Nothing")],a:1,set:{"pre": "fever"},
  expl:L("Ядрото е под новата зададена точка → реакции срещу студ (втрисане).","The core is below the new set point → cold responses (chills).")},
 {q:L("Треска 39,5 °C, натисни „Антипиретик“. Какво следва?","Fever at 39.5 °C, press 'Antipyretic'. What follows?"),
  opts:[L("Треперене","Shivering"),L("Вазодилатация и обилно потене","Vasodilation and heavy sweating"),L("Температурата остава","Temperature stays")],a:1,set:{"pre": "fever", "anti": 1, "Tc0": 39.5, "set0": 39.5},
  expl:L("Зададената точка пада към 37 °C; тялото е „прегрято“ спрямо нея.","The set point falls towards 37 °C; the body is 'overheated' relative to it.")},
 {q:L("Потопи тялото във вода с 2 °C. Какво прави ядрото за 2 h?","Immerse the body in 2 °C water. What does the core do over 2 h?"),
  opts:[L("Остава 37 °C","Stays at 37 °C"),L("Пада до ≈34 °C въпреки максималното треперене","Falls to ≈34 °C despite maximal shivering"),L("Покачва се","Rises")],a:1,set:{"ta": 2, "water": 1, "clo": 0},
  expl:L("Водата отнема топлина много по-бързо от въздуха; треперенето е до ×5 и не стига.","Water removes heat far faster than air; shivering is at most ×5 and is not enough.")},
];
const gl=[
 {t:L("Зададена точка","Set point"),re:"зададена[та]* точк[аи]",d:L("Температурата, която хипоталамусът поддържа (≈37 °C); пирогените я вдигат.","The temperature the hypothalamus defends (≈37 °C); pyrogens raise it.")},
 {t:L("Преоптична област","Preoptic area"),re:"преоптичн[а-я]* област[та]*",d:L("Част от предния хипоталамус с топлочувствителни неврони — сензорът на термостата.","Part of the anterior hypothalamus with warm-sensitive neurons — the thermostat's sensor.")},
 {t:L("AV анастомоза","AV anastomosis"),re:"AV анастомоз[аи][те]*|артериовенозн[а-я]* анастомоз[аи][те]*",d:L("Пряка връзка артериола → венозен плексус в кожата; отворена при топло, свита от симпатикуса при студ.","Direct arteriole → venous plexus shunt in the skin; open when warm, closed by sympathetic tone in the cold.")},
 {t:L("Еккринна потна жлеза","Eccrine sweat gland"),re:"еккринн[а-я]* (потн[а-я]* )?жлез[аи][те]*",d:L("Навита жлеза в дермата, инервирана от симпатикусови холинергични влакна; Na⁺ се реабсорбира в канала.","Coiled gland in the dermis supplied by sympathetic cholinergic fibres; Na⁺ is reabsorbed in the duct.")},
 {t:L("Неусетно изпарение","Insensible evaporation"),re:"неусетн[а-я]* изпарени[ея]",d:L("Дифузия на вода през кожата и от дихателните пътища: 600–700 mL/ден, ≈16–19 kcal/h.","Water diffusing through skin and airways: 600–700 mL/day, ≈16–19 kcal/h.")},
 {t:L("Треперене","Shivering"),re:"треперене[то]*",d:L("Ритмични неволеви мускулни съкращения; вдигат топлопродукцията до 4–5 пъти.","Rhythmic involuntary muscle contractions; raise heat production up to 4–5-fold.")},
 {t:L("Химична термогенеза","Chemical thermogenesis"),re:"химичн[а-я]* термогенез[аи]|нетреперн[а-я]* термогенез[аи]",d:L("Топлина без съкращения: норадреналин → β₃ → UCP1 в кафявата мазнина; важна у новородени.","Heat without contraction: noradrenaline → β₃ → UCP1 in brown fat; important in newborns.")},
 {t:L("Пироген","Pyrogen"),re:"пироген[и]?[ът]*",d:L("Вещество, което предизвиква треска; ендогенен — IL-1 → PGE₂ в хипоталамуса.","A substance that causes fever; endogenous — IL-1 → PGE₂ in the hypothalamus.")},
 {t:L("Антипиретик","Antipyretic"),re:"антипиретик[а-я]*",d:L("Лекарство срещу треска (аспирин, ибупрофен, парацетамол); блокира COX и връща зададената точка.","A fever-lowering drug (aspirin, ibuprofen, paracetamol); blocks COX and restores the set point.")},
 {t:L("Топлинен удар","Heat stroke"),re:"топлинен удар|топлинния удар",d:L("Провал на терморегулацията: >40,5 °C, нарушено съзнание, често суха кожа; спешно охлаждане.","Failure of thermoregulation: >40.5 °C, altered consciousness, often dry skin; urgent cooling.")},
 {t:L("Хипотермия","Hypothermia"),re:"хипотерми[яи]",d:L("Ядро <35 °C; под ≈34 °C регулацията отслабва, под ≈29 °C изчезва.","Core <35 °C; below ≈34 °C regulation weakens, below ≈29 °C it is lost.")},
];
/*GEN:END*/

  function view(main) {
    S.p = M.params0(); S.s = M.init(S.p); S.t = 0; S.anti = 0; S.water = 0;
    const c = C();
    const EXPV = EXP.map(e => { const o = e.set || {}, sl = Object.assign({}, o.sl), n = { pre: o.pre }; ["ta", "hum", "wind", "clo", "pyro"].forEach(k => { if (o[k] != null) sl[k] = o[k]; });
      n.sl = sl; if (o.water) n.ev = "water"; else if (o.anti) n.ev = "anti"; return Object.assign({}, e, { set: n }); });
    const cfg = {
      key: ID, h2: L("Терморегулация", "Thermoregulation"),
      lead: L("Хипоталамусът сравнява температурата на ядрото със зададената точка и включва кожния кръвоток, потенето или треперенето. Долу: топлинен баланс и термостат. 1 s = 2 min.", "The hypothalamus compares core temperature with the set point and switches skin blood flow, sweating or shivering. Below: heat balance and thermostat. 1 s = 2 min."),
      ch: 300, cw: 640, speed: 2, dtmax: 0.05, sl: SL.map(o => Object.assign({}, o, o.unit ? { unit: T_(o.unit) } : {})), pre: PRE, exp: EXPV, plots, recdt: 1,
      ev: {
        anti: { l: T_(L("Антипиретик", "Antipyretic")), f: () => { S.anti = S.anti ? 0 : 1; if (S.anti && S.t < 0.5 && S.p.pyro > 0.5) { S.s.Tc = S.s.Tset = 37 + S.p.pyro; S.s.Ts = S.s.Tc - 3; } } },
        water: { l: T_(L("Във вода", "In water")), f: () => { S.water = S.water ? 0 : 1; } }
      },
      init: p => { S.anti = 0; S.water = 0; S.p = full(p); S.s = M.init(S.p); S.t = 0; return S.s; },
      step(s, p, dt) { if (!(dt > 0)) return; S.p = full(p); S.s = M.step(S.s, S.p, dt); S.t += dt; },
      rec: (s, p, t) => { const d = M.derived(S.s, S.p); return [t, S.s.Tc, S.s.Tset, S.s.Ts, d.M, d.loss]; },
      calc: () => null, stats: () => stats(), note: () => note(), draw,
      legend: `<span><i style="background:${c.red}"></i>${T_(TX.core)} / ${T_(TX.rad)}</span><span><i style="background:${c.vio}"></i>${T_(TX.set)} / ${T_(TX.shiv)}</span><span><i style="background:${c.lblue}"></i>${T_(TX.skin)} / ${T_(TX.cond)}</span><span><i style="background:${c.grey}"></i>${T_(TX.basal)}</span><span><i style="background:${c.orange2}"></i>${T_(TX.nst)} / ${T_(TX.prod)}</span><span><i style="background:${c.orange}"></i>${T_(TX.conv)}</span><span><i style="background:${c.blue}"></i>${T_(TX.ev)} / ${T_(TX.sweat)}</span>`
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
  zRegister(ID, { name: L("Терморегулация", "Thermoregulation"), view, tests, exp: EXP, gl, en: EN });
})();
