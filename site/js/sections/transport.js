/* ===== transport: Мембранен транспорт — модел, изглед, урок, тест, речник (хибрид: старата 3D сцена STG_TR остава) =====
   Спецификация: design/topics/transport/spec.json. Източници: Guyton & Hall, 14 изд., гл. 4, 28, 41, 66, 79; Boron & Boulpaep, гл. 5, 36, 45;
   Wright и сътр. 2011; СЗО/УНИЦЕФ 2006.
   Модел: window.__M.transport (дословно от design/topics/transport/model-ref.js; node design/tools/spec-test.mjs transport).
   Състояние: window.__S.transport = {p, s, t, mode}. Учебна епителна клетка (апикално SGLT, базолатерално GLUT2 и Na⁺/K⁺-ATP-аза,
   O₂ през липидите) + съседна мускулна клетка с GLUT4 и хексокиназа. Време: s. Концентрации: mmol/L. Потоци: µmol/(L·s). O₂: mmHg. Vm: mV. */
(function () {
  var RTF = 26.7;                 // RT/F при 37 °C, mV
  var C = {
    Ko: 4, CAT: 154,              // [K⁺]ₑ; [Na⁺]ᵢ + [K⁺]ᵢ = 154 mmol/L (14 + 140, Guyton гл. 4)
    aNa: 0.05,                    // P_Na/P_K в покой (учебно)
    Nao0: 142, Nai0: 14,
    KO2: 1,                       // mmHg: над 1–3 mmHg потреблението не зависи от PO₂ (Guyton гл. 41)
    QO2: 17.74,                   // mmHg/s: калибрирано за PO₂ᵢ = 23 при PO₂ₑ = 40 mmHg
    aO2: 1.34,                    // µmol/(L·mmHg): разтворимост 0,003 mL O₂/dL/mmHg
    KmG4: 5, JgMax: 0.0004,       // GLUT4: Km, mmol/L; базален Jmax, mmol/(L·s)
    Vhk: 0.006, Khk: 0.1,         // хексокиназа
    KmG2: 17, Jg2Max: 0.28,       // GLUT2 (базолатерален изход)
    KG1: 0.5, KG2: 5,             // видима Km за глюкоза: SGLT1, SGLT2
    JsMax: 0.045,                 // SGLT, mmol/(L·s)
    kL: 0.0005,                   // пасивен теч на Na⁺, 1/s
    KNa: 10, JpMax: 0.06629       // помпа: K0,5 за Na⁺ᵢ (Хил, n = 3); Jmax в цикли, mmol/(L·s)
  };
  function vm(Nai, Nao) {
    var Ki = Math.max(0.5, C.CAT - Nai);
    return RTF * Math.log((C.Ko + C.aNa * Nao) / (Ki + C.aNa * Nai));
  }
  var U0 = vm(C.Nai0, C.Nao0) / RTF;
  function cl(x, a, b) { return x < a ? a : x > b ? b : x; }
  function params0() {
    return { Go: 5, PO2o: 40, ins: 0, inhS: 0, ouab: 0, Nao: 142, nNa: 2, Gb: 5, PA: 1, insFold: 15, Vcell: 2 };
  }
  function init(p) {
    return { t: 0, O2i: 23, Nai: 14, Gi: p.nNa >= 1.5 ? 10.1 : 7.5, Gm: 0.0034 };
  }
  function rates(s, p) {
    var n = p.nNa >= 1.5 ? 2 : 1, KG = n === 2 ? C.KG1 : C.KG2;
    var Nai = Math.max(0, s.Nai), Gi = Math.max(0, s.Gi), Gm = Math.max(0, s.Gm), O2i = Math.max(0, s.O2i);
    var Ki = Math.max(0.5, C.CAT - Nai), Vm = vm(Nai, p.Nao), u = Vm / RTF;
    // 1. проста дифузия (Фик) и потребление на O₂
    var JO2 = p.PA * (p.PO2o - O2i), mO2 = O2i / (C.KO2 + O2i), QO2 = C.QO2 * mO2;
    var atp = Math.min(1, mO2 / (23 / 24));
    // 2. улеснена дифузия (GLUT4) + хексокиназа
    var N4 = 1 + (p.insFold - 1) * cl(p.ins, 0, 1);
    var satG = p.Go / (C.KmG4 + p.Go);
    var Jglut = C.JgMax * N4 * (satG - Gm / (C.KmG4 + Gm));
    var Jhk = C.Vhk * Gm / (C.Khk + Gm);
    // 3. първичен активен (Na⁺/K⁺-ATP-аза), цикли
    var act = (1 - cl(p.ouab, 0, 1)) * atp, n3 = Nai * Nai * Nai;
    var Jpump = C.JpMax * act * n3 / (n3 + C.KNa * C.KNa * C.KNa);
    var Jleak = C.kL * (p.Nao - Nai);
    // 4. вторичен активен (SGLT): термодинамично съгласувана обратима кинетика
    var a = (p.Go / KG) * Math.pow(p.Nao / C.Nao0, n) * Math.exp(-n * (u - U0) / 2);
    var b = (Gi / KG) * Math.pow(Nai / C.Nao0, n) * Math.exp(n * (u + U0) / 2);
    var Jsglt = C.JsMax * (1 - cl(p.inhS, 0, 1)) * (a - b) / (1 + a + b);
    var Jg2 = C.Jg2Max * (Gi / (C.KmG2 + Gi) - p.Gb / (C.KmG2 + p.Gb));
    return { n: n, KG: KG, Ki: Ki, Vm: Vm, u: u, JO2: JO2, QO2: QO2, atp: atp, N4: N4, satG: satG, Jglut: Jglut, Jhk: Jhk,
      act: act, Jpump: Jpump, Jleak: Jleak, Jsglt: Jsglt, Jg2: Jg2, a: a };
  }
  function step(s, p, dt) {
    var k = Math.max(1, Math.ceil(dt / 0.02)), h = dt / k;
    for (var i = 0; i < k; i++) {
      var r = rates(s, p);
      s.O2i = s.O2i + h * (r.JO2 - r.QO2); if (!(s.O2i > 1e-9)) s.O2i = 0;
      s.Gm = s.Gm + h * (r.Jglut - r.Jhk); if (!(s.Gm > 1e-9)) s.Gm = 0;
      s.Nai = cl(s.Nai + h * (r.Jleak + r.n * r.Jsglt - 3 * r.Jpump), 0.1, 153);
      s.Gi = Math.max(0, s.Gi + h * (r.Jsglt - r.Jg2));
      s.t += h;
    }
    return s;
  }
  function derived(s, p) {
    var r = rates(s, p), Nai = Math.max(0.1, s.Nai);
    var ENa = RTF * Math.log(p.Nao / Nai);
    return {
      Vm: r.Vm, Ki: r.Ki, ENa: ENa, dfNa: ENa - r.Vm,
      JO2: r.JO2, O2c: C.aO2 * s.O2i, atp: 100 * r.atp,
      N4: r.N4, satGLUT: 100 * r.satG, Jglut: 1000 * r.Jglut, Jhk: 1000 * r.Jhk,
      pumpAct: 100 * r.act, Jpump: 1000 * r.Jpump, JNaP: 3000 * r.Jpump, JNaL: 1000 * r.Jleak,
      nNaS: r.n, KmS: r.KG, Jsglt: 1000 * r.Jsglt, JNaS: 1000 * r.n * r.Jsglt, satSGLT: 100 * r.a / (1 + r.a),
      Jg2: 1000 * r.Jg2, accum: p.Go > 0.01 ? s.Gi / p.Go : 0,
      accMax: Math.pow(p.Nao / Nai, r.n) * Math.exp(-r.n * r.u),
      nGlc: 1000 * r.Jsglt * p.Vcell
    };
  }
  var M = { C: C, params0: params0, init: init, step: step, derived: derived };
  (window.__M = window.__M || {})["transport"] = M;
  if (typeof document === "undefined" || typeof zRegister !== "function") return;   // Node: само моделът

  // ====================== БРАУЗЪР ======================
  const ID = "transport", XK = "transport2";   // XK: ключ за отговорите на експериментите (store "exp_transport2")
  const T_ = x => (window.T ? window.T(x) : x), EN = (window.__EN = window.__EN || {}), L = (bg, en) => { if (en) EN[bg] = en; return bg; };
  const f = (v, d) => (Number.isFinite(v) ? (typeof fmt === "function" ? fmt(v, d) : v.toFixed(d)) : "—").replace("-", "−");
  const COL = { o2: "#e03131", glc: "#4dabf7", na: "#f76707", k: "#7950f2", pump: "#c2566b", sglt: "#9c36b5", lip: "#ff8a65", grey: "#868e96", blue: "#1c7ed6" };
  const FL = "µmol/(L·s)";
  // 3D етапите на STG_TR: пореден номер 1–18 (spec.stages) → механизъм и етап вътре в него
  const MECH = [["simple", 3], ["facil", 4], ["pump", 6], ["sglt", 5]];
  const STGMAP = [].concat(...MECH.map(m => Array.from({ length: m[1] }, (_, i) => [m[0], i])));
  // скорост на времето, стъпка на записа и прозорец на графиката по режим (O₂ се изравнява за ≈ 1 s, Na⁺ за минути)
  const TIME = { simple: [1, 0.1, 20], facil: [5, 0.5, 120], pump: [20, 2, 600], sglt: [20, 2, 600] };

  // ---------- СЪСТОЯНИЕ: единственият източник за изгледа ----------
  const S = (window.__S = window.__S || {})[ID] = { p: M.params0(), s: null, t: 0, mode: "simple", nNa: null };
  S.s = M.init(S.p);
  const PRE = {
    norm: { n: L("Норма", "Normal"), set: {}, info: L("Ентероцит със SGLT1: Na⁺ᵢ 14 mmol/L, глюкоза вътре 2 пъти над външната.", "Enterocyte with SGLT1: Na⁺ᵢ 14 mmol/L, glucose inside 2-fold above the outside.") },
    sglt2i: { n: L("SGLT2 инхибитор (глюкозурия)", "SGLT2 inhibitor (glucosuria)"), set: { nNa: 1, inhS: 0.9 }, ev: "m_sglt", info: L("Проксимален тубул, SGLT2 1:1, блокиран 90 %: глюкозата остава в урината.", "Proximal tubule, SGLT2 1:1, 90 % blocked: glucose stays in the urine.") },
    ouabain: { n: L("Уабаин", "Ouabain"), set: { ouab: 1 }, ev: "m_pump", info: L("Помпата спира; Na⁺ градиентът се разсейва за минути.", "The pump stops; the Na⁺ gradient runs down within minutes.") },
    insulin: { n: L("Инсулин → GLUT4", "Insulin → GLUT4"), set: { ins: 1 }, ev: "m_facil", info: L("15 пъти повече GLUT4 в мембраната на мускулната клетка.", "15-fold more GLUT4 in the muscle cell membrane.") },
    ors: { n: L("Холера + ORS", "Cholera + ORS"), set: { Nao: 75, Go: 75 }, ev: "m_sglt", info: L("Лумен с разтвор на СЗО: Na⁺ 75 и глюкоза 75 mmol/L; SGLT1 работи.", "Lumen with the WHO solution: Na⁺ 75 and glucose 75 mmol/L; SGLT1 works.") }
  };
  const SLK = ["Go", "PO2o", "ins", "inhS", "ouab"];
  const pct = v => f(v * 100, 0) + " %";
  const SL = [
    { k: "Go", label: L("Глюкоза отвън", "Glucose outside"), min: 0, max: 80, step: 0.5, value: 5, d: 1, unit: "mmol/L", hint: L("на гладно ≈ 5 (Guyton, гл. 79)", "fasting ≈ 5 (Guyton, ch. 79)") },
    { k: "PO2o", label: L("PO₂ отвън", "PO₂ outside"), min: 0, max: 100, step: 1, value: 40, unit: "mmHg", hint: L("интерстициум 40, артериална кръв ≈ 95", "interstitium 40, arterial blood ≈ 95") },
    { k: "ins", label: L("Инсулин", "Insulin"), min: 0, max: 1, step: 0.05, value: 0, d: 2, show: pct, hint: L("0 % = базално; 100 % = GLUT4 × 15", "0 % = basal; 100 % = GLUT4 × 15") },
    { k: "inhS", label: L("Блок на SGLT", "SGLT block"), min: 0, max: 1, step: 0.05, value: 0, d: 2, show: pct, hint: L("флоризин, глифлозини", "phlorizin, gliflozins") },
    { k: "ouab", label: L("Уабаин (блок на помпата)", "Ouabain (pump block)"), min: 0, max: 1, step: 0.05, value: 0, d: 2, show: pct, hint: L("Guyton, гл. 4", "Guyton, ch. 4") }
  ];
  const full = p => {
    const o = Object.assign(M.params0(), (PRE[p.pre] || {}).set || {});
    SLK.forEach(k => { if (p[k] != null) o[k] = p[k]; });
    if (S.nNa != null) o.nNa = S.nNa;
    return o;
  };
  const TX = {
    simple: L("Проста дифузия", "Simple diffusion"), facil: L("Улеснена дифузия", "Facilitated diffusion"), pump: L("Na⁺/K⁺ помпа", "Na⁺/K⁺ pump"), sglt: L("Вторичен активен", "Secondary active"),
    out: L("отвън", "outside"), in: L("вътре", "inside"), glc: L("глюкоза, mmol/L", "glucose, mmol/L"), flow: L("поток навътре", "inward flux"), cyc: L("цикли (= ATP)", "cycles (= ATP)"),
    atp: L("ATP", "ATP"), occ: L("заетост", "occupancy"), act: L("работещи помпи", "working pumps"), lipid: L("през липидите", "through the lipids"), musc: L("мускулна клетка", "muscle cell"),
    time: L("време, s", "time, s"), xGo: L("глюкоза отвън, mmol/L", "glucose outside, mmol/L"), xPO2: L("PO₂ отвън, mmHg", "PO₂ outside, mmHg"), xNai: L("[Na⁺] в клетката, mmol/L", "[Na⁺] in the cell, mmol/L"),
    use: L("потребление", "consumption"), jmax: L("Jmax", "Jmax"), outl: L("отвън", "outside"),
    lgFick: L("поток по Фик (права)", "Fick flux (straight line)"), lgSat: L("поток през преносителя (насищане)", "carrier flux (saturation)"), lgLin: L("ако нямаше насищане", "if there were no saturation"),
    lgNow: L("сега", "now"), lgO2: L("PO₂ в клетката", "cell PO₂"), lgGm: L("глюкоза в мускулната клетка, µmol/L", "glucose in the muscle cell, µmol/L"), lgNa: L("[Na⁺] в клетката", "[Na⁺] in the cell"), lgK: L("[K⁺] в клетката", "[K⁺] in the cell"),
    lgGi: L("глюкоза в епителната клетка", "glucose in the epithelial cell"), lgPump: L("помпа спрямо [Na⁺]ᵢ (сигмоида, 3 места)", "pump versus [Na⁺]ᵢ (sigmoid, 3 sites)")
  };
  const MODES = [["simple", L("Проста дифузия (O₂)", "Simple diffusion (O₂)")], ["facil", L("Улеснена дифузия (GLUT4)", "Facilitated diffusion (GLUT4)")], ["pump", L("Първичен активен (Na⁺/K⁺ помпа)", "Primary active (Na⁺/K⁺ pump)")], ["sglt", L("Вторичен активен (SGLT)", "Secondary active (SGLT)")]];

  // ---------- CANVAS: четири механизма един до друг; стълбове отвън/вътре, поток, заетост ----------
  function draw(g) {
    const P = S.p, s = S.s, d = M.derived(s, P), F = "Commissioner, sans-serif";
    g.fillStyle = "#16181c"; g.fillRect(0, 0, 640, 300);
    g.textBaseline = "alphabetic";
    const gmax = Math.max(20, P.Go, s.Gi);
    const PN = [
      { k: "simple", sub: "O₂ · " + T_(TX.lipid), pairs: [["PO₂, mmHg", COL.o2, P.PO2o, s.O2i, 100, 0, 1]], flow: [TX.flow, f(d.JO2, 1) + " mmHg/s"], meter: [TX.atp, d.atp, COL.sglt] },
      { k: "facil", sub: "GLUT4 × " + f(d.N4, 1) + " · " + T_(TX.musc), pairs: [[T_(TX.glc), COL.glc, P.Go, s.Gm, gmax, 1, 3]], flow: [TX.flow, f(d.Jglut, 2) + " " + FL], meter: [TX.occ, d.satGLUT, COL.glc] },
      { k: "pump", sub: "3 Na⁺ : 2 K⁺ : 1 ATP", pairs: [["Na⁺, mmol/L", COL.na, P.Nao, s.Nai, 160, 0, 0], ["K⁺, mmol/L", COL.k, M.C.Ko, d.Ki, 160, 0, 0]], flow: [TX.cyc, f(d.Jpump, 1) + " " + FL], meter: [TX.act, d.pumpAct, COL.pump] },
      { k: "sglt", sub: (d.nNaS === 2 ? "SGLT1 · 2 Na⁺ : 1" : "SGLT2 · 1 Na⁺ : 1"), pairs: [[T_(TX.glc), COL.glc, P.Go, s.Gi, gmax, 1, 1]], flow: [TX.flow, f(d.Jsglt, 1) + " " + FL], meter: [TX.occ, d.satSGLT, COL.sglt] }
    ];
    PN.forEach((pn, i) => {
      const x0 = 8 + i * 158, on = pn.k === S.mode, yb = 188, H = 104;
      g.globalAlpha = 1;
      g.fillStyle = on ? "rgba(255,255,255,.08)" : "rgba(255,255,255,.03)"; g.fillRect(x0, 6, 150, 288);
      g.strokeStyle = on ? "rgba(255,255,255,.6)" : "rgba(255,255,255,.12)"; g.lineWidth = on ? 1.5 : 1; g.strokeRect(x0 + 0.5, 6.5, 149, 287);
      g.globalAlpha = on ? 1 : 0.62;
      g.textAlign = "left"; g.font = "600 12px " + F; g.fillStyle = "rgba(255,255,255,.92)"; g.fillText(T_(TX[pn.k]), x0 + 8, 24);
      g.font = "10px " + F; g.fillStyle = "rgba(255,255,255,.62)"; g.fillText(pn.sub, x0 + 8, 39);
      const two = pn.pairs.length > 1, w = two ? 24 : 34;
      pn.pairs.forEach((pr, j) => {
        const xo = two ? x0 + 9 + j * 72 : x0 + 26, xi = xo + w + (two ? 12 : 30), xm = (xo + w + xi) / 2;
        [[xo, pr[2], pr[5]], [xi, pr[3], pr[6]]].forEach(b => {
          const h = Math.max(1, Math.min(1, Math.max(0, b[1]) / pr[4]) * H);
          g.fillStyle = "rgba(255,255,255,.07)"; g.fillRect(b[0], yb - H, w, H);
          g.fillStyle = pr[1]; g.fillRect(b[0], yb - h, w, h);
          g.textAlign = "center"; g.font = "600 11px " + F; g.fillStyle = "rgba(255,255,255,.92)"; g.fillText(f(b[1], b[2]), b[0] + w / 2, Math.min(yb - h - 4, yb - 4 - 0));
        });
        g.strokeStyle = COL.lip; g.lineWidth = 2; g.setLineDash([3, 3]); g.beginPath(); g.moveTo(xm, yb - H - 6); g.lineTo(xm, yb + 2); g.stroke(); g.setLineDash([]);
        g.font = "10px " + F; g.fillStyle = "rgba(255,255,255,.55)"; g.textAlign = "center";
        g.fillText(T_(TX.out), xo + w / 2, yb + 13); g.fillText(T_(TX.in), xi + w / 2, yb + 13);
        g.fillStyle = pr[1]; g.fillText(pr[0], xm, yb + 26);
      });
      g.textAlign = "left"; g.font = "10px " + F; g.fillStyle = "rgba(255,255,255,.6)"; g.fillText(T_(pn.flow[0]), x0 + 8, 232);
      g.font = "600 12px " + F; g.fillStyle = "rgba(255,255,255,.95)"; g.fillText(pn.flow[1], x0 + 8, 247);
      const mv = Math.max(0, Math.min(100, pn.meter[1]));
      g.font = "10px " + F; g.fillStyle = "rgba(255,255,255,.6)"; g.fillText(T_(pn.meter[0]) + " " + f(mv, 0) + " %", x0 + 8, 266);
      g.fillStyle = "rgba(255,255,255,.1)"; g.fillRect(x0 + 8, 272, 134, 8); g.fillStyle = pn.meter[2]; g.fillRect(x0 + 8, 272, Math.max(1, mv / 100 * 134), 8);
    });
    g.globalAlpha = 1; g.textAlign = "left";
  }

  // ---------- СТАТИСТИКИ И БЕЛЕЖКА по режим ----------
  const tm = t => (t < 120 ? f(t, 0) + " s" : f(t / 60, 1) + " min");
  function stats() {
    const P = S.p, s = S.s, d = M.derived(s, P), m = S.mode, U = " mmol/L", X = " " + FL;
    let a;
    if (m === "simple") a = [[L("PO₂ отвън", "PO₂ outside"), f(P.PO2o, 0) + " mmHg"], [L("PO₂ в клетката", "Cell PO₂"), f(s.O2i, 1) + " mmHg"], [L("Разлика ΔP", "Difference ΔP"), f(P.PO2o - s.O2i, 1) + " mmHg"],
      [L("Поток на O₂ навътре", "O₂ flux inward"), f(d.JO2, 1) + " mmHg/s"], [L("Разтворен O₂ в клетката", "Dissolved O₂ in the cell"), f(d.O2c, 1) + " µmol/L"], [L("Наличен ATP", "Available ATP"), f(d.atp, 0) + " %"]];
    else if (m === "facil") a = [[L("Глюкоза отвън", "Glucose outside"), f(P.Go, 1) + U], [L("Заетост на GLUT4", "GLUT4 occupancy"), f(d.satGLUT, 0) + " %"], [L("GLUT4 в мембраната", "GLUT4 in the membrane"), "× " + f(d.N4, 1)],
      [L("Поток през GLUT4", "Flux through GLUT4"), f(d.Jglut, 2) + X], [L("Хексокиназа", "Hexokinase"), f(d.Jhk, 2) + X], [L("Глюкоза в мускулната клетка", "Glucose in the muscle cell"), f(s.Gm * 1000, 1) + " µmol/L"]];
    else if (m === "pump") a = [[L("[Na⁺] в клетката", "[Na⁺] in the cell"), f(s.Nai, 1) + U], [L("[K⁺] в клетката", "[K⁺] in the cell"), f(d.Ki, 0) + U], [L("Мембранен потенциал", "Membrane potential"), f(d.Vm, 1) + " mV"],
      [L("Работещи помпи", "Working pumps"), f(d.pumpAct, 0) + " %"], [L("Цикли на помпата (= ATP)", "Pump cycles (= ATP)"), f(d.Jpump, 1) + X], [L("Na⁺, изнесен от помпата", "Na⁺ pumped out"), f(d.JNaP, 1) + X],
      [L("Вход на Na⁺: теч + SGLT", "Na⁺ entry: leak + SGLT"), f(d.JNaL, 0) + " + " + f(d.JNaS, 0) + X], [L("Движеща сила за Na⁺", "Driving force for Na⁺"), f(d.dfNa, 0) + " mV"]];
    else a = [[L("Преносител", "Carrier"), d.nNaS === 2 ? "SGLT1 · 2 Na⁺ : 1" : "SGLT2 · 1 Na⁺ : 1"], [L("Km за глюкоза", "Km for glucose"), f(d.KmS, 1) + U], [L("Заетост на SGLT", "SGLT occupancy"), f(d.satSGLT, 0) + " %"],
      [L("Глюкоза през SGLT", "Glucose through SGLT"), f(d.Jsglt, 1) + X], [L("Na⁺ през SGLT", "Na⁺ through SGLT"), f(d.JNaS, 1) + X], [L("Глюкоза в клетката", "Glucose in the cell"), f(s.Gi, 1) + U],
      [L("Вътре / отвън", "Inside / outside"), "× " + f(d.accum, 2)], [L("Граница на натрупване", "Accumulation limit"), "× " + f(d.accMax, d.accMax < 100 ? 1 : 0)], [L("Изход през GLUT2", "Exit through GLUT2"), f(d.Jg2, 1) + X]];
    a.push([L("Време", "Time"), tm(S.t)]);
    return a.map(x => [T_(x[0]), x[1]]);
  }
  function note() {
    const P = S.p, s = S.s, d = M.derived(s, P), m = S.mode;
    if (m === "simple") {
      if (d.atp < 90) return T_(L("<b>Хипоксия:</b> PO₂ в клетката е под 1–3 mmHg. Потреблението на O₂ и синтезата на ATP падат, а с тях спира и Na⁺/K⁺ помпата.", "<b>Hypoxia:</b> cell PO₂ is below 1–3 mmHg. O₂ consumption and ATP synthesis fall, and the Na⁺/K⁺ pump stops with them."));
      if (Math.abs(d.JO2 - 17) > 3) return T_(L("<b>Проста дифузия, преходен период:</b> потокът следва разликата ΔP веднага и линейно (закон на Фик). После PO₂ в клетката се мести, докато потокът пак се изравни с потреблението (≈ 17 mmHg/s).", "<b>Simple diffusion, transient:</b> the flux follows the difference ΔP at once and linearly (Fick's law). Then cell PO₂ shifts until the flux again equals consumption (≈ 17 mmHg/s)."));
      return T_(L("<b>Проста дифузия:</b> O₂ минава направо през липидния двоен слой, без белтък. Потокът е пропорционален на разликата в PO₂ (закон на Фик) и не се насища. В стационарно състояние потокът е равен на потреблението.", "<b>Simple diffusion:</b> O₂ passes straight through the lipid bilayer without a protein. The flux is proportional to the PO₂ difference (Fick's law) and does not saturate. At steady state the flux equals consumption."));
    }
    if (m === "facil") {
      if (P.ins > 0.5) return T_(L("<b>Инсулин:</b> везикулите с GLUT4 се сливат с мембраната и преносителите стават до 15 пъти повече. Jmax расте, а Km и заетостта не се променят. Хексокиназата веднага фосфорилира глюкозата, затова градиентът остава.", "<b>Insulin:</b> the GLUT4 vesicles fuse with the membrane and the carriers become up to 15-fold more numerous. Jmax rises, while Km and occupancy do not change. Hexokinase phosphorylates glucose at once, so the gradient persists."));
      if (d.satGLUT > 75) return T_(L("<b>Насищане:</b> повечето преносители са заети. Още глюкоза отвън почти не увеличава потока, защото той клони към Jmax. Простата дифузия би растяла линейно.", "<b>Saturation:</b> most carriers are occupied. More glucose outside hardly increases the flux, because it approaches Jmax. Simple diffusion would grow linearly."));
      return T_(L("<b>Улеснена дифузия:</b> GLUT4 свързва глюкозата, сменя конформацията си и я освобождава вътре. Транспортът е пасивен, по градиента, но се насища: при Km = 5 mmol/L половината преносители са заети.", "<b>Facilitated diffusion:</b> GLUT4 binds glucose, changes conformation and releases it inside. Transport is passive, down the gradient, but it saturates: at Km = 5 mmol/L half of the carriers are occupied."));
    }
    if (m === "pump") {
      if (P.ouab >= 0.9) return T_(L("<b>Уабаин:</b> помпата е блокирана. Na⁺ продължава да влиза през теча и SGLT, [Na⁺]ᵢ расте, [K⁺]ᵢ пада и клетката се деполяризира. За минути градиентът, който движи вторичния активен транспорт, изчезва.", "<b>Ouabain:</b> the pump is blocked. Na⁺ keeps entering through the leak and SGLT, [Na⁺]ᵢ rises, [K⁺]ᵢ falls and the cell depolarises. Within minutes the gradient that drives secondary active transport is gone."));
      if (d.atp < 90) return T_(L("<b>Без ATP помпата спира:</b> при хипоксия ефектът е като при уабаин. [Na⁺]ᵢ расте и градиентът се разсейва.", "<b>Without ATP the pump stops:</b> in hypoxia the effect is the same as with ouabain. [Na⁺]ᵢ rises and the gradient runs down."));
      if (P.ouab > 0) return T_(L("<b>Частичен блок:</b> останалите помпи работят по-бързо, защото [Na⁺]ᵢ се покачва (сигмоидна зависимост, 3 места за Na⁺). Новото равновесие е при по-висок [Na⁺]ᵢ.", "<b>Partial block:</b> the remaining pumps work faster because [Na⁺]ᵢ rises (sigmoid dependence, 3 Na⁺ sites). The new balance is at a higher [Na⁺]ᵢ."));
      return T_(L("<b>Първичен активен транспорт:</b> помпата изнася 3 Na⁺ и внася 2 K⁺ за един ATP срещу градиентите им. В стационарно състояние изнесеният Na⁺ е равен на целия вход: теч + SGLT.", "<b>Primary active transport:</b> the pump moves 3 Na⁺ out and 2 K⁺ in per ATP against their gradients. At steady state the Na⁺ pumped out equals the whole entry: leak + SGLT."));
    }
    if (d.pumpAct < 10) return T_(L("<b>Без помпа няма вторичен активен транспорт:</b> [Na⁺]ᵢ расте, границата на натрупване пада към 1 и глюкозата вътре се изравнява с външната. SGLT не ползва ATP пряко, но зависи от градиента на Na⁺.", "<b>No pump, no secondary active transport:</b> [Na⁺]ᵢ rises, the accumulation limit falls towards 1 and glucose inside equals the outside. SGLT does not use ATP directly, but depends on the Na⁺ gradient."));
    if (P.inhS >= 0.5) return T_(L("<b>Блок на SGLT:</b> реабсорбцията на глюкоза пада и глюкозата остава в лумена. В бъбрека това е глюкозурия: така действат глифлозините при диабет тип 2.", "<b>SGLT block:</b> glucose reabsorption falls and glucose stays in the lumen. In the kidney this is glucosuria: this is how gliflozins act in type 2 diabetes."));
    if (P.Go < 0.5) return T_(L("<b>Без глюкоза няма котранспорт:</b> Na⁺ влиза само през теча. Затова солен разтвор без глюкоза не рехидратира при холера.", "<b>No glucose, no cotransport:</b> Na⁺ enters through the leak only. That is why saline without glucose does not rehydrate in cholera."));
    if (P.Nao < 100) return T_(L("<b>Орална рехидратация:</b> Na⁺ и глюкозата влизат заедно през SGLT1, който холерният токсин не засяга. Водата ги следва по осмоза.", "<b>Oral rehydration:</b> Na⁺ and glucose enter together through SGLT1, which cholera toxin does not affect. Water follows by osmosis."));
    if (d.nNaS === 1) return T_(L("<b>SGLT2 (проксимален тубул, S1):</b> 1 Na⁺ на глюкоза, Km ≈ 5 mmol/L, голям капацитет. Границата на натрупване е ≈ 200 пъти: реабсорбира ≈ 90 % от глюкозата.", "<b>SGLT2 (proximal tubule, S1):</b> 1 Na⁺ per glucose, Km ≈ 5 mmol/L, high capacity. The accumulation limit is ≈ 200-fold: it reabsorbs ≈ 90 % of the glucose."));
    return T_(L("<b>Вторичен активен транспорт:</b> SGLT1 пренася 2 Na⁺ и 1 глюкоза заедно. Na⁺ тече по градиента си, създаден от помпата, и внася глюкозата срещу нейния. Двата Na⁺ позволяват натрупване до ≈ 16 500 пъти; глюкозата излиза към кръвта през GLUT2.", "<b>Secondary active transport:</b> SGLT1 carries 2 Na⁺ and 1 glucose together. Na⁺ flows down its gradient, created by the pump, and brings glucose in against its own. The two Na⁺ allow accumulation up to ≈ 16 500-fold; glucose leaves to the blood through GLUT2."));
  }

  // ---------- ГРАФИКИ: поток спрямо концентрация (с текущата точка) и концентрация по време ----------
  const curve = (x0, x1, n, fn) => { const x = [], y = []; for (let i = 0; i <= n; i++) { const v = x0 + (x1 - x0) * i / n; x.push(v); y.push(fn(v)); } return { x, y }; };
  const tangent = (c, ymax) => { const k = (c.y[1] - c.y[0]) / (c.x[1] - c.x[0]), x1 = k > 0 ? Math.min(c.x[c.x.length - 1], (ymax - c.y[0]) / k) : c.x[c.x.length - 1]; return { x: [c.x[0], x1], y: [c.y[0], c.y[0] + k * x1], color: COL.grey, width: 1.6, dash: [5, 4] }; };
  const plots = [
    { f: () => {
      const P = S.p, s = S.s, d = M.derived(s, P), m = S.mode, ink = typeof css === "function" ? css("--ink") : "#1D1D1F";
      if (m === "simple") { const c = curve(0, 100, 20, x => P.PA * (x - s.O2i)), q = M.C.QO2 * s.O2i / (M.C.KO2 + s.O2i);
        return { xmin: 0, xmax: 100, ymin: -40, ymax: 100, xlabel: T_(TX.xPO2), ylabel: "mmHg/s", series: [{ x: c.x, y: c.y, color: COL.o2, width: 2.4 }], hlines: [{ y: q, color: COL.grey, label: T_(TX.use) }], marks: [{ x: P.PO2o, y: d.JO2, color: ink }] }; }
      if (m === "pump") { const c = curve(0, 60, 40, x => M.derived(Object.assign({}, s, { Nai: x }), P).Jpump), jm = 1000 * M.C.JpMax * d.pumpAct / 100;
        return { xmin: 0, xmax: 60, ymin: 0, ymax: 70, xlabel: T_(TX.xNai), ylabel: FL, series: [{ x: c.x, y: c.y, color: COL.pump, width: 2.4 }], hlines: [{ y: jm, color: COL.pump, label: T_(TX.jmax) }], marks: [{ x: s.Nai, y: d.Jpump, color: ink }] }; }
      const key = m === "facil" ? "Jglut" : "Jsglt", col = m === "facil" ? COL.glc : COL.sglt;
      const c = curve(0, 80, 80, x => M.derived(s, Object.assign({}, P, { Go: x }))[key]);
      const jm = m === "facil" ? 1000 * M.C.JgMax * d.N4 : 1000 * M.C.JsMax * (1 - P.inhS), ymax = Math.max(jm * 1.1, 0.01);
      return { xmin: 0, xmax: 80, ymin: Math.min(0, c.y[0]), ymax, xlabel: T_(TX.xGo), ylabel: FL, series: [tangent(c, ymax), { x: c.x, y: c.y, color: col, width: 2.4 }], hlines: [{ y: jm, color: col, label: T_(TX.jmax) }], marks: [{ x: P.Go, y: d[key], color: ink }] };
    } },
    { f: (p, R, h) => {
      const m = S.mode, W = TIME[m][2], t1 = Math.max(W, h.length ? h[h.length - 1][0] : 0), x = h.map(a => a[0]), col = i => h.map(a => a[i]), base = { xmin: t1 - W, xmax: t1, xlabel: T_(TX.time) };
      const top = (i, lo) => { let v = lo; for (let j = Math.max(0, h.length - 300); j < h.length; j++) if (h[j][i] > v) v = h[j][i]; return v * 1.15; };
      if (m === "simple") return Object.assign(base, { ymin: 0, ymax: 100, ylabel: "mmHg", series: [{ x, y: col(1), color: COL.o2, width: 2.4 }], hlines: [{ y: S.p.PO2o, color: COL.grey, label: T_(TX.outl) }] });
      if (m === "facil") return Object.assign(base, { ymin: 0, ymax: top(4, 5), ylabel: "µmol/L", series: [{ x, y: col(4), color: COL.glc, width: 2.4 }] });
      if (m === "pump") return Object.assign(base, { ymin: 0, ymax: 160, ylabel: "mmol/L", series: [{ x, y: col(2), color: COL.na, width: 2.4 }, { x, y: col(5), color: COL.k, width: 2.4 }], hlines: [{ y: S.p.Nao, color: COL.na, label: "[Na⁺]ₑ" }, { y: M.C.Ko, color: COL.k, label: "[K⁺]ₑ" }] });
      return Object.assign(base, { ymin: 0, ymax: Math.max(top(3, 12), top(2, 12), S.p.Go * 1.15), ylabel: "mmol/L", series: [{ x, y: col(2), color: COL.na, width: 1.8 }, { x, y: col(3), color: COL.glc, width: 2.4 }], hlines: [{ y: S.p.Go, color: COL.grey, label: T_(TX.outl) }] });
    } }
  ];
  const lg = (c, t) => `<span><i style="background:${c}"></i>${T_(t)}</span>`;
  const legend = m => (m === "simple" ? lg(COL.o2, TX.lgFick) + lg(COL.grey, TX.use) + lg(COL.o2, TX.lgO2)
    : m === "facil" ? lg(COL.glc, TX.lgSat) + lg(COL.grey, TX.lgLin) + lg(COL.glc, TX.lgGm)
    : m === "pump" ? lg(COL.pump, TX.lgPump) + lg(COL.na, TX.lgNa) + lg(COL.k, TX.lgK)
    : lg(COL.sglt, TX.lgSat) + lg(COL.grey, TX.lgLin) + lg(COL.glc, TX.lgGi) + lg(COL.na, TX.lgNa));

/*GEN:BEGIN*/
const tests=[
 {q:L("Константата K<sub>m</sub> на един преносител е концентрацията на субстрата, при която потокът е:","The K<sub>m</sub> of a carrier is the substrate concentration at which the flux is:"),
  opts:[L("нула","zero"),L("половината от J<sub>max</sub>","half of J<sub>max</sub>"),L("равен на J<sub>max</sub>","equal to J<sub>max</sub>"),L("двойно по-голям от J<sub>max</sub>","twice J<sub>max</sub>")],a:1,lvl:"R",stg:7,mech:"facil",mstg:4,
  why:[L("Потокът е нула само без субстрат или без градиент.","Flux is zero only without substrate or without a gradient."),
   L("По определение при C = K<sub>m</sub> половината преносители са заети и потокът е J<sub>max</sub>/2.","By definition, at C = K<sub>m</sub> half of the carriers are occupied and the flux is J<sub>max</sub>/2."),
   L("J<sub>max</sub> се доближава чак при C много над K<sub>m</sub>.","J<sub>max</sub> is approached only when C is far above K<sub>m</sub>."),
   L("Потокът не може да надхвърли J<sub>max</sub>, защото броят на преносителите е ограничен.","Flux cannot exceed J<sub>max</sub> because the number of carriers is limited.")],
  expl:L("J = J<sub>max</sub>·C/(K<sub>m</sub> + C). В модела GLUT4 има K<sub>m</sub> = 5 mmol/L, затова при 5 mmol/L глюкоза заетостта е 50 % (Guyton гл. 4; Boron гл. 5).","J = J<sub>max</sub>·C/(K<sub>m</sub> + C). In the model GLUT4 has K<sub>m</sub> = 5 mmol/L, so at 5 mmol/L glucose occupancy is 50 % (Guyton ch. 4; Boron ch. 5).")},
 {q:L("Кое вещество преминава през липидния двоен слой с проста дифузия, без белтък?","Which substance crosses the lipid bilayer by simple diffusion, without a protein?"),
  opts:[L("Глюкоза","Glucose"),"Na⁺",L("Аминокиселина","An amino acid"),"O₂"],a:3,lvl:"R",stg:1,mech:"simple",mstg:1,
  why:[L("Глюкозата е полярна и голяма; минава с преносител (GLUT или SGLT).","Glucose is polar and large; it needs a carrier (GLUT or SGLT)."),
   L("Na⁺ е зареден и хидратиран; минава през канали и преносители.","Na⁺ is charged and hydrated; it uses channels and carriers."),
   L("Аминокиселините са полярни и ползват преносители, повечето с Na⁺.","Amino acids are polar and use carriers, mostly with Na⁺."),
   L("O₂ е малка неполярна молекула и се разтваря в липидите.","O₂ is a small non-polar molecule that dissolves in lipids.")],
  expl:L("През липидите минават малки неполярни молекули: O₂, CO₂, N₂, алкохоли, стероиди (Guyton гл. 4).","Small non-polar molecules cross the lipids: O₂, CO₂, N₂, alcohols, steroids (Guyton ch. 4).")},
 {q:L("Коя двойка „преносител – стехиометрия Na⁺ : глюкоза“ е вярна?","Which pair “carrier – Na⁺ : glucose stoichiometry” is correct?"),
  opts:["SGLT1 – 2 : 1","SGLT2 – 2 : 1","GLUT2 – 1 : 1","GLUT4 – 2 : 1"],a:0,lvl:"R",stg:14,mech:"sglt",mstg:1,
  why:[L("SGLT1 (черво, късен проксимален тубул) пренася 2 Na⁺ с 1 глюкоза.","SGLT1 (intestine, late proximal tubule) carries 2 Na⁺ with 1 glucose."),
   L("SGLT2 пренася 1 Na⁺ с 1 глюкоза.","SGLT2 carries 1 Na⁺ with 1 glucose."),
   L("GLUT2 е унипортер и не пренася Na⁺.","GLUT2 is a uniporter and carries no Na⁺."),
   L("GLUT4 е унипортер; инсулинът сменя броя му, не стехиометрията.","GLUT4 is a uniporter; insulin changes its number, not its stoichiometry.")],
  expl:L("SGLT1 2 : 1, SGLT2 1 : 1 (Boron гл. 5 и 36). GLUT са унипортери за улеснена дифузия.","SGLT1 2 : 1, SGLT2 1 : 1 (Boron ch. 5 and 36). GLUTs are uniporters for facilitated diffusion.")},
 {q:L("Вдигаш глюкозата отвън от 20 на 80 mmol/L, а потокът през GLUT4 расте само от 0,32 на 0,38 µmol/(L·s). Защо?","You raise outside glucose from 20 to 80 mmol/L, yet GLUT4 flux rises only from 0.32 to 0.38 µmol/(L·s). Why?"),
  opts:[L("ATP в клетката е изчерпан","Cell ATP is exhausted"),L("Градиентът на глюкозата се е обърнал","The glucose gradient has reversed"),L("Преносителите са почти наситени","The carriers are almost saturated"),L("Глюкозата започва да минава през липидния слой","Glucose starts crossing the lipid layer")],a:2,lvl:"U",stg:7,mech:"facil",mstg:4,
  why:[L("GLUT не ползва ATP, затова липсата му не ограничава потока.","GLUT uses no ATP, so lack of ATP does not limit the flux."),
   L("Отвън глюкозата е много повече, градиентът е навътре.","There is far more glucose outside; the gradient is inward."),
   L("При 20 mmol/L са заети 80 % от преносителите, при 80 mmol/L 94 %; няма свободни.","At 20 mmol/L 80 % of carriers are occupied, at 80 mmol/L 94 %; none are free."),
   L("Глюкозата е полярна и практически не минава през липидния слой.","Glucose is polar and practically does not cross the lipid layer.")],
  expl:L("Улеснената дифузия се насища: J = J<sub>max</sub>·C/(K<sub>m</sub> + C). Простата дифузия би нараснала 4 пъти (Guyton гл. 4).","Facilitated diffusion saturates: J = J<sub>max</sub>·C/(K<sub>m</sub> + C). Simple diffusion would have risen 4-fold (Guyton ch. 4).")},
 {q:L("Инсулинът увеличава притока на глюкоза в мускула около 15 пъти. Как се променя кинетиката на GLUT4?","Insulin raises glucose entry into muscle about 15-fold. How does GLUT4 kinetics change?"),
  opts:[L("Расте само J<sub>max</sub>","Only J<sub>max</sub> rises"),L("K<sub>m</sub> пада 15 пъти","K<sub>m</sub> falls 15-fold"),L("GLUT4 започва да ползва ATP","GLUT4 starts using ATP"),L("Насищането изчезва","Saturation disappears")],a:0,lvl:"U",stg:4,mech:"facil",mstg:1,
  why:[L("В мембраната се вграждат повече GLUT4 от везикули; всеки работи както преди.","More GLUT4 are inserted from vesicles; each works as before."),
   L("Афинитетът на отделния преносител не се променя от инсулина.","Insulin does not change the affinity of the individual carrier."),
   L("GLUT4 остава пасивен унипортер по градиента.","GLUT4 remains a passive uniporter working down the gradient."),
   L("Повече преносители вдигат платото, но крива с плато остава.","More carriers raise the plateau, but the curve still has a plateau.")],
  expl:L("Транслокация на GLUT4: в модела N4 = 15, заетостта остава 50 %, а потокът расте от 0,2 на 2,9 µmol/(L·s) (Guyton гл. 4 и 79: 10–20 пъти).","GLUT4 translocation: in the model N4 = 15, occupancy stays 50 % and flux rises from 0.2 to 2.9 µmol/(L·s) (Guyton ch. 4 and 79: 10–20-fold).")},
 {q:L("Защо SGLT1 може да натрупа глюкоза много по-силно срещу градиента от SGLT2?","Why can SGLT1 concentrate glucose against its gradient far more than SGLT2?"),
  opts:[L("Има по-висока K<sub>m</sub> за глюкоза","It has a higher K<sub>m</sub> for glucose"),L("Хидролизира ATP при всеки цикъл","It hydrolyses ATP in every cycle"),L("Работи само в червото","It works only in the intestine"),L("Сдвоява 2 Na⁺ с една глюкоза","It couples 2 Na⁺ to one glucose")],a:3,lvl:"U",stg:17,mech:"sglt",mstg:4,
  why:[L("K<sub>m</sub> на SGLT1 е по-ниска (0,5 срещу 5 mmol/L), а и K<sub>m</sub> не определя границата.","The K<sub>m</sub> of SGLT1 is lower (0.5 vs 5 mmol/L), and K<sub>m</sub> does not set the limit anyway."),
   L("Нито един SGLT не хидролизира ATP; енергията е от Na⁺ градиента.","No SGLT hydrolyses ATP; the energy comes from the Na⁺ gradient."),
   L("SGLT1 има и в късния проксимален тубул; мястото не дава енергия.","SGLT1 is also in the late proximal tubule; location gives no energy."),
   L("Енергията на два Na⁺ се събира, затова границата е квадратът на тази при един Na⁺.","The energy of two Na⁺ adds up, so the limit is the square of that with one Na⁺.")],
  expl:L("Граница Gi/Go = ([Na⁺]ₑ/[Na⁺]ᵢ)ⁿ·e^(−nFVm/RT): ≈ 100 при n = 1 и ≈ 10 000 при n = 2 (Boron гл. 5). В модела 200 и 16 500.","Limit Gi/Go = ([Na⁺]ₒ/[Na⁺]ᵢ)ⁿ·e^(−nFVm/RT): ≈ 100 for n = 1 and ≈ 10 000 for n = 2 (Boron ch. 5). In the model 200 and 16 500.")},
 {q:L("SGLT не хидролизира ATP. Защо тогава уабаинът спира натрупването на глюкоза в клетката?","SGLT does not hydrolyse ATP. Why then does ouabain stop glucose accumulation in the cell?"),
  opts:[L("Уабаинът се свързва и със самия SGLT","Ouabain also binds SGLT itself"),L("Без помпата Na⁺ градиентът изчезва","The Na⁺ gradient runs down"),L("Уабаинът затваря GLUT2","Ouabain closes GLUT2"),L("Глюкозата се изнася от помпата","Glucose is exported by the pump")],a:1,lvl:"U",stg:18,mech:"sglt",mstg:5,
  why:[L("Уабаинът се свързва само с Na⁺/K⁺-ATP-азата, отвън.","Ouabain binds only the Na⁺/K⁺-ATPase, from outside."),
   L("[Na⁺]ᵢ се качва към външната стойност и Vm пада, така че няма движеща сила.","[Na⁺]ᵢ climbs towards the outside value and Vm falls, so no driving force is left."),
   L("GLUT2 не е мишена на уабаина и остава отворен път по градиента.","GLUT2 is not a target of ouabain and stays an open downhill path."),
   L("Помпата пренася само Na⁺ и K⁺.","The pump carries only Na⁺ and K⁺.")],
  expl:L("Вторичният активен транспорт живее от градиента, създаден от първичния. В модела за 5 min Na⁺ᵢ става ≈ 54 mmol/L, а накрая границата на натрупване пада от 16 500 на ≈ 1 (Guyton гл. 4).","Secondary active transport lives off the gradient built by primary transport. In the model Na⁺ᵢ reaches ≈ 54 mmol/L in 5 min, and finally the accumulation limit falls from 16 500 to ≈ 1 (Guyton ch. 4).")},
 {q:L("Кое свойство е общо за улеснената дифузия и вторичния активен транспорт, но липсва при простата дифузия?","Which property is shared by facilitated diffusion and secondary active transport but absent in simple diffusion?"),
  opts:[L("Пренос срещу градиента","Transport against the gradient"),L("Пряк разход на ATP","Direct use of ATP"),L("Насищане и специфичност","Saturation and specificity"),L("Линейна зависимост от концентрацията","Linear dependence on concentration")],a:2,lvl:"U",stg:5,mech:"facil",mstg:2,
  why:[L("Срещу градиента пренася само активният транспорт; GLUT работи по градиента.","Only active transport moves against the gradient; GLUT works downhill."),
   L("ATP ползва пряко само първичният активен транспорт.","Only primary active transport uses ATP directly."),
   L("И двата ползват белтък с място за свързване: ограничен брой, избира субстрата, има конкуренция.","Both use a protein with a binding site: limited number, selects the substrate, shows competition."),
   L("Линейна е простата дифузия; преносителите дават хипербола.","Simple diffusion is linear; carriers give a hyperbola.")],
  expl:L("Преносител означава J<sub>max</sub>, специфичност и конкуренция (Guyton гл. 4). Разликата между двата е в източника на енергия: няма (GLUT) или Na⁺ градиент (SGLT).","A carrier means J<sub>max</sub>, specificity and competition (Guyton ch. 4). The two differ in the energy source: none (GLUT) or the Na⁺ gradient (SGLT).")},
 {q:L("Дете на 3 години с холера губи 8 воднисти изхождания дневно. Дава му се разтвор с Na⁺ 75 и глюкоза 75 mmol/L. Защо глюкозата е задължителна?","A 3-year-old with cholera passes 8 watery stools a day. He is given a solution with Na⁺ 75 and glucose 75 mmol/L. Why is glucose essential?"),
  opts:[L("Затваря Cl⁻ каналите в криптите","It closes Cl⁻ channels in the crypts"),L("SGLT1 внася Na⁺ с глюкозата, а водата ги следва","SGLT1 takes up Na⁺ with glucose, and water follows"),L("Дава енергия на Na⁺/K⁺ помпата в ентероцита","It fuels the Na⁺/K⁺ pump of the enterocyte"),L("Повишава осмоларитета на лумена и задържа вода там","It raises luminal osmolarity and retains water there")],a:1,lvl:"A",stg:14,mech:"sglt",mstg:1,
  why:[L("Токсинът държи CFTR отворен чрез cAMP; глюкозата не го затваря.","The toxin keeps CFTR open via cAMP; glucose does not close it."),
   L("SGLT1 не е засегнат от токсина; 2 Na⁺ влизат с всяка глюкоза и водата се всмуква осмотично.","SGLT1 is spared by the toxin; 2 Na⁺ enter with each glucose and water is absorbed osmotically."),
   L("Ентероцитът има достатъчно ATP; пречката е секрецията, не енергията.","The enterocyte has enough ATP; the problem is secretion, not energy."),
   L("По-висок осмоларитет в лумена би засилил диарията, затова формулата е нискоосмоларна.","Higher luminal osmolarity would worsen diarrhoea, which is why the formula is low-osmolarity.")],
  expl:L("В модела същият разтвор без глюкоза намалява входа на Na⁺ в клетката от 120 на 35 µmol/(L·s). Всмукване на глюкоза с Na⁺: Guyton гл. 66; състав по СЗО.","In the model the same solution without glucose lowers Na⁺ entry into the cell from 120 to 35 µmol/(L·s). Na⁺-coupled glucose absorption: Guyton ch. 66; composition per WHO.")},
 {q:L("Мъж на 58 г. с диабет тип 2 започва дапаглифлозин. Кръвната захар е 7 mmol/L (под бъбречния праг), но урината е силно положителна за глюкоза. Какъв е механизмът?","A 58-year-old man with type 2 diabetes starts dapagliflozin. Blood glucose is 7 mmol/L (below the renal threshold), yet urine is strongly positive for glucose. What is the mechanism?"),
  opts:[L("Блокиран е SGLT2 в ранния проксимален тубул","SGLT2 in the early proximal tubule is blocked"),L("Филтрираната глюкоза надхвърля транспортния максимум","Filtered glucose exceeds the transport maximum"),L("Блокиран е GLUT2 на базолатералната мембрана","GLUT2 in the basolateral membrane is blocked"),L("Гломерулната мембрана пропуска повече глюкоза","The glomerular membrane lets more glucose through")],a:0,lvl:"A",stg:18,mech:"sglt",mstg:5,
  why:[L("SGLT2 реабсорбира около 90 % от глюкозата; без него тя остава в урината.","SGLT2 reabsorbs about 90 % of glucose; without it glucose stays in the urine."),
   L("При 7 mmol/L филтрираното количество е далеч под T<sub>m</sub>; това обяснява глюкозурията при нелекуван диабет.","At 7 mmol/L the filtered load is far below T<sub>m</sub>; that explains glucosuria in untreated diabetes."),
   L("Глифлозините действат отвън върху апикалния SGLT2, а не върху GLUT2.","Gliflozins act from outside on apical SGLT2, not on GLUT2."),
   L("Глюкозата се филтрира свободно и в норма; проблемът е реабсорбцията.","Glucose is freely filtered normally too; the problem is reabsorption.")],
  expl:L("В модела 90 % блок сваля потока през SGLT2 от 22 на 2,3 µmol/(L·s). Guyton гл. 28: SGLT2 ≈ 90 %, SGLT1 ≈ 10 %, праг ≈ 200 mg/dL (11 mmol/L).","In the model a 90 % block lowers SGLT2 flux from 22 to 2.3 µmol/(L·s). Guyton ch. 28: SGLT2 ≈ 90 %, SGLT1 ≈ 10 %, threshold ≈ 200 mg/dL (11 mmol/L).")},
 {q:L("Жена на 24 г. с новооткрит диабет тип 1 има кръвна захар 22 mmol/L и глюкозурия, без лекарства. Защо глюкозата се появява в урината?","A 24-year-old woman with newly diagnosed type 1 diabetes has blood glucose 22 mmol/L and glucosuria, on no drugs. Why does glucose appear in the urine?"),
  opts:[L("SGLT преносителите са разрушени от хипергликемията","SGLT carriers are destroyed by hyperglycaemia"),L("Na⁺ градиентът в тубулните клетки е изчезнал","The Na⁺ gradient in tubular cells has vanished"),L("Липсата на инсулин спира SGLT2","Lack of insulin stops SGLT2"),L("Преносителите са наситени","The carriers are saturated")],a:3,lvl:"A",stg:16,mech:"sglt",mstg:3,
  why:[L("Преносителите са здрави и работят с максимална скорост.","The carriers are intact and working at maximal rate."),
   L("Помпата работи; Na⁺ градиентът е нормален.","The pump works; the Na⁺ gradient is normal."),
   L("SGLT не зависи от инсулин; от него зависи GLUT4.","SGLT does not depend on insulin; GLUT4 does."),
   L("Броят на SGLT е ограничен; всичко над J<sub>max</sub> остава в тубула.","The number of SGLTs is limited; everything above J<sub>max</sub> stays in the tubule.")],
  expl:L("Транспортният максимум е J<sub>max</sub> на целия бъбрек: T<sub>m</sub> ≈ 375 mg/min, праг ≈ 200 mg/dL (11 mmol/L) (Guyton гл. 28). В модела при Go = 80 SGLT е 99 % зает и потокът вече не расте.","The transport maximum is the J<sub>max</sub> of the whole kidney: T<sub>m</sub> ≈ 375 mg/min, threshold ≈ 200 mg/dL (11 mmol/L) (Guyton ch. 28). In the model at Go = 80 SGLT is 99 % occupied and flux no longer rises.")},
 {q:L("Новородено получава тежка водниста диария при кърмене. Тя спира при храна с фруктоза вместо глюкоза и галактоза. Открита е мутация на SGLT1. Защо фруктозата се всмуква?","A newborn develops severe watery diarrhoea on breast milk. It stops on a formula with fructose instead of glucose and galactose. An SGLT1 mutation is found. Why is fructose absorbed?"),
  opts:[L("Минава свободно през липидите на ентероцита","It freely crosses the enterocyte's lipid layer"),L("Ползва SGLT2 в червото","It uses SGLT2 in the gut"),L("Улеснена дифузия през друг преносител","Facilitated diffusion via another carrier"),L("Всмуква се с ендоцитоза","It is absorbed by endocytosis")],a:2,lvl:"A",stg:15,mech:"sglt",mstg:2,
  why:[L("Фруктозата е полярна хексоза и не минава през липидите.","Fructose is a polar hexose and does not cross lipids."),
   L("SGLT2 е в бъбрека и не пренася фруктоза.","SGLT2 is in the kidney and does not carry fructose."),
   L("GLUT5 пренася фруктозата по градиента ѝ и не зависи от SGLT1.","GLUT5 carries fructose down its gradient and does not depend on SGLT1."),
   L("Монозахаридите се всмукват с преносители, не с везикули.","Monosaccharides are absorbed by carriers, not vesicles.")],
  expl:L("Глюкозо-галактозна малабсорбция: невсмуканите захари задържат вода в лумена. Глюкозата и галактозата делят SGLT1, фруктозата ползва улеснена дифузия (Guyton гл. 66; Boron гл. 45).","Glucose–galactose malabsorption: unabsorbed sugars hold water in the lumen. Glucose and galactose share SGLT1; fructose uses facilitated diffusion (Guyton ch. 66; Boron ch. 45).")},
];
const EXP=[
 {q:L("Вдигни глюкозата отвън от 5 на 20 mmol/L. Колко пъти расте потокът през GLUT4?","Raise outside glucose from 5 to 20 mmol/L. By how much does GLUT4 flux grow?"),
  opts:[L("4 пъти, както концентрацията","4-fold, like the concentration"),L("Около 1,6 пъти: преносителите се насищат","About 1.6-fold: the carriers saturate"),L("Не се променя","It does not change")],a:1,set:{"pre": "norm", "sl": {"Go": 20}},
  expl:L("Заетостта расте от 50 на 80 %, а потокът от 0,20 на 0,32 µmol/(L·s). Простата дифузия би нараснала 4 пъти.","Occupancy rises from 50 to 80 % and flux from 0.20 to 0.32 µmol/(L·s). Simple diffusion would have risen 4-fold.")},
 {q:L("Блокирай помпата с уабаин и изчакай няколко минути. Какво става с глюкозата в епителната клетка?","Block the pump with ouabain and wait a few minutes. What happens to glucose in the epithelial cell?"),
  opts:[L("Продължава да е 2 пъти над външната","It stays 2-fold above the outside"),L("Расте още, защото Na⁺ остава в клетката","It rises further because Na⁺ stays in the cell"),L("Пада до външната: SGLT губи движещата си сила","It falls to the outside level: SGLT loses its driving force")],a:2,set:{"pre": "ouabain"},
  expl:L("Na⁺ᵢ се качва от 14 на ≈ 54 mmol/L за 5 min и накрая се изравнява с външния. Границата на натрупване пада от 16 500 на ≈ 1, а глюкозата вътре от 10 на ≈ 5 mmol/L.","Na⁺ᵢ climbs from 14 to ≈ 54 mmol/L in 5 min and finally equals the outside. The accumulation limit falls from 16 500 to ≈ 1 and glucose inside from 10 to ≈ 5 mmol/L.")},
 {q:L("Пресет „SGLT2 инхибитор“. Премести блока от 0,9 на 0 и обратно. Какво става с реабсорбцията на глюкоза?","Preset “SGLT2 inhibitor”. Move the block from 0.9 to 0 and back. What happens to glucose reabsorption?"),
  opts:[L("При блок пада около 10 пъти","With the block it falls about 10-fold"),L("Не се променя: SGLT1 поема всичко","No change: SGLT1 takes over everything"),L("При блок расте, защото Na⁺ᵢ пада","With the block it rises because Na⁺ᵢ falls")],a:0,set:{"pre": "sglt2i"},
  expl:L("Без блок SGLT2 пренася 22 µmol/(L·s), с 90 % блок 2,3. Неабсорбираната глюкоза остава в тубула и излиза с урината (глюкозурия).","Unblocked SGLT2 carries 22 µmol/(L·s); with a 90 % block 2.3. The unabsorbed glucose stays in the tubule and leaves in the urine (glucosuria).")},
 {q:L("Пресет „Холера + ORS“. Махни глюкозата от разтвора (0 mmol/L). Какво става с входа на Na⁺ в ентероцита?","Preset “Cholera + ORS”. Remove glucose from the solution (0 mmol/L). What happens to Na⁺ entry into the enterocyte?"),
  opts:[L("Не се променя: Na⁺ влиза сам","No change: Na⁺ enters by itself"),L("Пада около 3,5 пъти","It falls about 3.5-fold"),L("Расте, защото няма конкуренция","It rises because competition is gone")],a:1,set:{"pre": "ors", "sl": {"Go": 0}},
  expl:L("С глюкоза през SGLT1 влизат 89 µmol/(L·s) Na⁺ и общият вход е 120. Без глюкоза остава само течът: 35. Затова солен разтвор без глюкоза не рехидратира при холера.","With glucose, 89 µmol/(L·s) of Na⁺ enter through SGLT1 and total entry is 120. Without glucose only the leak remains: 35. That is why saline without glucose does not rehydrate in cholera.")},
 {q:L("Вдигни PO₂ отвън от 40 на 80 mmHg и изчакай. Какво става с потока на O₂ и с PO₂ в клетката?","Raise outside PO₂ from 40 to 80 mmHg and wait. What happens to the O₂ flux and to cell PO₂?"),
  opts:[L("Потокът трайно се удвоява, PO₂ᵢ остава 23","Flux doubles permanently, PO₂ᵢ stays 23"),L("Нищо не се променя","Nothing changes"),L("Потокът скача и се връща към ≈ 17; PO₂ᵢ се качва до ≈ 62","Flux jumps and returns to ≈ 17; PO₂ᵢ rises to ≈ 62")],a:2,set:{"pre": "norm", "sl": {"PO2o": 80}},
  expl:L("В първия миг потокът следва Фик: ΔP расте от 17 на 57 mmHg и потокът с него (линейно, без насищане). После клетката се пълни, докато потокът пак се изравни с потреблението.","At first the flux follows Fick: ΔP rises from 17 to 57 mmHg and flux with it (linear, no saturation). Then the cell fills until flux again equals consumption.")},
];
const gl=[
 {t:L("Проста дифузия","Simple diffusion"),re:"прост[а-я]* дифузи[а-я]*",d:L("Пасивно преминаване през липидния слой по градиента, без белтък. Потокът е линеен спрямо разликата в концентрациите и не се насища.","Passive passage through the lipid layer down the gradient, without a protein. Flux is linear with the concentration difference and does not saturate.")},
 {t:L("Закон на Фик","Fick's law"),re:"закон[а-я]* на Фик",d:L("J = P·A·ΔC: потокът е пропорционален на пропускливостта, площта и концентрационната разлика.","J = P·A·ΔC: flux is proportional to permeability, area and the concentration difference.")},
 {t:L("Улеснена дифузия","Facilitated diffusion"),re:"улеснен[а-я]* дифузи[а-я]*",d:L("Пасивен пренос по градиента с белтък преносител (напр. GLUT). Специфична е и се насища при J<sub>max</sub>.","Passive, downhill transport by a carrier protein (e.g. GLUT). It is specific and saturates at J<sub>max</sub>.")},
 {t:L("Насищане (J<sub>max</sub>)","Saturation (J<sub>max</sub>)"),re:"насищан[а-я]*|наситен[а-я]*",d:L("Максималният поток, когато всички преносители са заети. Зависи от броя им и от скоростта на един цикъл.","The maximal flux when all carriers are occupied. It depends on their number and on the rate of one cycle.")},
 {t:"K<sub>m</sub>",re:"константа[а-я]* на Михаелис",d:L("Концентрацията, при която потокът е половината от J<sub>max</sub>. По-ниска K<sub>m</sub> означава по-висок афинитет. GLUT4 ≈ 5, SGLT1 ≈ 0,5, SGLT2 ≈ 5 mmol/L.","The concentration at which flux is half of J<sub>max</sub>. A lower K<sub>m</sub> means higher affinity. GLUT4 ≈ 5, SGLT1 ≈ 0.5, SGLT2 ≈ 5 mmol/L.")},
 {t:"GLUT",re:"GLUT\\d?",d:L("Семейство унипортери за улеснена дифузия на хексози. GLUT4 (мускул, мастна тъкан) се вгражда в мембраната под действие на инсулин; GLUT2 извежда глюкозата от епитела; GLUT5 пренася фруктоза.","A family of uniporters for facilitated diffusion of hexoses. GLUT4 (muscle, fat) is inserted into the membrane by insulin; GLUT2 lets glucose out of epithelia; GLUT5 carries fructose.")},
 {t:L("Променлив достъп","Alternating access"),re:"променлив[а-я]* достъп",d:L("Преносителят е отворен ту навън, ту навътре, с оклудирано състояние между тях. Никога не е отворен от двете страни, за разлика от канала.","The carrier opens now outward, now inward, with an occluded state in between. It is never open to both sides, unlike a channel.")},
 {t:L("Първичен активен транспорт","Primary active transport"),re:"първич[а-я]* актив[а-я]* транспорт[а-я]*",d:L("Пренос срещу градиента с енергия направо от ATP (Na⁺/K⁺-, Ca²⁺- и H⁺-ATP-ази).","Uphill transport powered directly by ATP (Na⁺/K⁺-, Ca²⁺- and H⁺-ATPases).")},
 {t:L("Вторичен активен транспорт","Secondary active transport"),re:"вторич[а-я]* актив[а-я]* транспорт[а-я]*",d:L("Пренос срещу градиента с енергията на Na⁺ градиента, създаден от помпата. Спира, когато помпата спре.","Uphill transport powered by the Na⁺ gradient built by the pump. It stops when the pump stops.")},
 {t:L("Симпорт (котранспорт)","Symport (cotransport)"),re:"симпорт[а-я]*|котранспорт[а-я]*",d:L("Две вещества се пренасят в една посока от един белтък, напр. Na⁺ и глюкоза през SGLT.","Two substances move in the same direction on one protein, e.g. Na⁺ and glucose via SGLT.")},
 {t:"SGLT",re:"SGLT\\d?",d:L("Na⁺–глюкозни симпортери. SGLT1: 2 Na⁺ : 1 глюкоза, черво и късен проксимален тубул. SGLT2: 1 : 1, ранен проксимален тубул, ≈ 90 % от реабсорбцията; блокира се от глифлозините.","Na⁺–glucose symporters. SGLT1: 2 Na⁺ : 1 glucose, intestine and late proximal tubule. SGLT2: 1 : 1, early proximal tubule, ≈ 90 % of reabsorption; blocked by gliflozins.")},
 {t:L("Орална рехидратираща сол (ORS)","Oral rehydration salts (ORS)"),re:"рехидратиращ[а-я]* (сол|разтвор)[а-я]*|ORS",d:L("Разтвор с Na⁺ 75 и глюкоза 75 mmol/L (СЗО). Глюкозата кара SGLT1 да всмуква Na⁺, а водата ги следва, дори при холера.","A solution with Na⁺ 75 and glucose 75 mmol/L (WHO). Glucose makes SGLT1 absorb Na⁺, and water follows, even in cholera.")},
];
/*GEN:END*/

  // ---------- ИЗГЛЕД: (3D етапите STG_TR идват от ядрото) → режим → пресети → схема → статистики → бележка → графики → плъзгачи → експерименти ----------
  function view(main) {
    S.p = M.params0(); S.s = M.init(S.p); S.t = 0; S.mode = "simple"; S.nNa = null;
    const EXM = ["m_facil", "m_sglt", "m_sglt", "m_sglt", "m_simple"];   // режимът, в който се вижда отговорът на всеки експеримент
    const EXPV = EXP.map((e, i) => { const o = e.set || {}, sl = Object.assign({}, o.sl); SLK.forEach(k => { if (o[k] != null) sl[k] = o[k]; });
      return Object.assign({}, e, { set: { pre: o.pre || "norm", sl, ev: o.ev || EXM[i] } }); });
    let cfg = null, alive = true;
    function setMode(m, fromStg) {
      if (!TIME[m]) return;
      S.mode = m;
      if (cfg) { cfg.speed = TIME[m][0]; cfg.recdt = TIME[m][1]; }
      main.querySelectorAll("#trModes button").forEach(b => { const on = b.dataset.m === m; b.classList.toggle("on", on); b.setAttribute("aria-pressed", on ? "true" : "false"); });
      const le = main.querySelector(".card .legend"); if (le) le.innerHTML = legend(m);
      const g = window.__stg && window.__stg.stgTR;
      if (!fromStg && g && g.mech) try { g.mech(m, true); } catch (e) { console.error(e); }
    }
    const ev = { iso: { l: T_(L("SGLT1 ↔ SGLT2", "SGLT1 ↔ SGLT2")), f: () => { S.nNa = S.p.nNa >= 1.5 ? 1 : 2; setMode("sglt"); } } };
    MECH.forEach(a => { ev["m_" + a[0]] = { l: a[0], f: () => setMode(a[0]) }; });
    cfg = {
      key: XK, h2: L("Мембранен транспорт", "Membrane transport"),
      lead: L("Четири механизма в една клетка: проста дифузия на O₂, улеснена дифузия през GLUT4, Na⁺/K⁺ помпа и котранспорт Na⁺–глюкоза (SGLT). Горе са етапите в 3D. Долу избери механизъм, мести плъзгачите и следи потока, заетостта и концентрациите. Времето тече ускорено: 1× при O₂, 5× при GLUT4, 20× при помпата и SGLT.", "Four mechanisms in one cell: simple diffusion of O₂, facilitated diffusion through GLUT4, the Na⁺/K⁺ pump and Na⁺–glucose cotransport (SGLT). The 3D stages are above. Below, pick a mechanism, move the sliders and follow flux, occupancy and concentrations. Time runs accelerated: 1× for O₂, 5× for GLUT4, 20× for the pump and SGLT."),
      ch: 300, cw: 640, speed: 1, dtmax: 0.5, recdt: 0.1, hmax: 700,
      sl: SL.map(o => Object.assign({}, o, o.unit ? { unit: T_(o.unit) } : {})), pre: PRE, exp: EXPV, plots, ev,
      init: p => { S.nNa = null; S.p = full(p); S.s = M.init(S.p); S.t = 0; return S.s; },
      step(s, p, dt) { if (!(dt > 0)) return; S.p = full(p); S.s = M.step(S.s, S.p, dt); S.t += dt; },
      rec: (s, p, t) => { const d = M.derived(S.s, S.p); return [t, S.s.O2i, S.s.Nai, S.s.Gi, S.s.Gm * 1000, d.Ki]; },
      calc: () => null, stats: () => stats(), note: () => note(), draw, legend: legend("simple")
    };
    mkSim(main, cfg);
    const card = main.querySelector(".card");
    main.querySelectorAll('[data-ev^="m_"]').forEach(b => b.remove());           // режимите са в .toggle, не като бутони за събития
    main.querySelectorAll(".card .btns .b").forEach(b => { b.style.minHeight = "44px"; });
    const sel = main.querySelector("#zPre"); if (sel) { sel.style.minHeight = "44px"; sel.setAttribute("aria-label", T_(L("Състояние", "Condition"))); }
    if (card) {
      const tg = document.createElement("div");
      tg.className = "toggle"; tg.id = "trModes"; tg.setAttribute("role", "group"); tg.setAttribute("aria-label", T_(L("Механизъм", "Mechanism"))); tg.style.cssText = "flex-wrap:wrap;margin-bottom:8px;max-width:100%";
      tg.innerHTML = MODES.map(a => `<button data-m="${a[0]}" aria-pressed="false" style="min-height:44px">${T_(a[1])}</button>`).join("");
      card.insertBefore(tg, card.firstChild);
      tg.querySelectorAll("button").forEach(b => { b.onclick = () => setMode(b.dataset.m); });
    }
    setMode("simple", true);
    // синхрон с 3D: STG_TR.onMech вика window.__trSetMode(k); „Виж в 3D“ (qStgBtn) вика __stg.stgTR.go(stg − 1) с пореден номер 1–18
    const sync = k => setMode(k, true);
    window.__trSetMode = sync;
    const hook = () => {
      if (!alive) return;
      const g = window.__stg && window.__stg.stgTR;
      if (!g || g.__tr || !g.go || !g.mech) return;
      const go0 = g.go; g.__tr = 1;
      g.go = i => { const e = STGMAP[((i % STGMAP.length) + STGMAP.length) % STGMAP.length]; g.mech(e[0], true); if (window.__trSetMode) window.__trSetMode(e[0]); go0(e[1]); };
    };
    [0, 200, 800].forEach(ms => setTimeout(hook, ms));
    (window.__cleanups = window.__cleanups || []).push(() => { alive = false; if (window.__trSetMode === sync) delete window.__trSetMode; });
  }

  // ---------- ТЕОРИЯ: цел → норма → механизъм → регулация → клиника → запомни ----------
  const li = a => "<ul>" + a.map(x => `<li>${x}</li>`).join("") + "</ul>";
  const fig = n => { try { return typeof BF !== "undefined" && BF[n] ? BF[n]() : undefined; } catch (e) { return undefined; } };
  // от стария урок остава разделът за осмозата (текстът и преводът му са в index.html и en.js)
  const OLD = (() => { try { return (BOOK[ID].secs || []).filter(s => s.h === "Осмоза"); } catch (e) { return []; } })();
  const book = {
    title: L("Транспорт през клетъчната мембрана", "Transport across the cell membrane"),
    lead: L("Мембраната пропуска веществата по два начина: по градиента, без пряк разход на енергия (дифузия), и срещу градиента, с енергия (активен транспорт). Четирите механизма се различават по три въпроса: има ли белтък, насища ли се и откъде идва енергията.", "The membrane lets substances through in two ways: down the gradient with no direct energy cost (diffusion), and against the gradient with energy (active transport). The four mechanisms differ in three questions: is there a protein, does it saturate, and where does the energy come from."),
    adv: L("3D по етапи за четирите механизма, потоци и концентрации с плъзгачи · Guyton & Hall, 14 изд., гл. 4, 28, 41, 66 и 79; Boron & Boulpaep, 3 изд., гл. 5, 36 и 45; Wright и сътр., Physiol Rev 2011; СЗО/УНИЦЕФ 2006 (ORS)", "staged 3D for the four mechanisms, fluxes and concentrations with sliders · Guyton & Hall, 14th ed., ch. 4, 28, 41, 66 and 79; Boron & Boulpaep, 3rd ed., ch. 5, 36 and 45; Wright et al., Physiol Rev 2011; WHO/UNICEF 2006 (ORS)"),
    secs: [
      { h: L("Цел", "Goal"), html: "<p>" + L("Да различаваш проста дифузия, улеснена дифузия, първичен и вторичен активен транспорт. Да предвиждаш как се променя потокът при по-висока концентрация, при инсулин, при блок на помпата с уабаин и при инхибитор на SGLT2.", "To distinguish simple diffusion, facilitated diffusion, primary and secondary active transport. To predict how flux changes with a higher concentration, with insulin, with pump block by ouabain and with an SGLT2 inhibitor.") + "</p>" },
      { h: L("Норма", "Normal values"), fig: fig("mech"), cap: L("Отляво надясно: проста дифузия, канал, преносител, помпа с ATP и симпорт с Na⁺.", "Left to right: simple diffusion, channel, carrier, ATP-driven pump and Na⁺ symport."), html: li([
        L("<b>Na⁺</b> 142 mmol/L отвън и 14 вътре; <b>K⁺</b> 4 отвън и 140 вътре (Guyton, гл. 4).", "<b>Na⁺</b> 142 mmol/L outside and 14 inside; <b>K⁺</b> 4 outside and 140 inside (Guyton, ch. 4)."),
        L("<b>PO₂</b> 40 mmHg в интерстициума и средно 23 mmHg в клетката; за метаболизма стигат 1–3 mmHg (Guyton, гл. 41).", "<b>PO₂</b> 40 mmHg in the interstitium and on average 23 mmHg in the cell; 1–3 mmHg are enough for metabolism (Guyton, ch. 41)."),
        L("<b>Глюкоза</b> на гладно ≈ 5 mmol/L. Km на GLUT4 ≈ 5 mmol/L, на SGLT1 ≈ 0,5 и на SGLT2 ≈ 5 mmol/L.", "<b>Glucose</b> fasting ≈ 5 mmol/L. Km of GLUT4 ≈ 5 mmol/L, of SGLT1 ≈ 0.5 and of SGLT2 ≈ 5 mmol/L."),
        L("<b>Стехиометрия:</b> помпата 3 Na⁺ : 2 K⁺ : 1 ATP; SGLT1 2 Na⁺ : 1 глюкоза; SGLT2 1 Na⁺ : 1 глюкоза.", "<b>Stoichiometry:</b> the pump 3 Na⁺ : 2 K⁺ : 1 ATP; SGLT1 2 Na⁺ : 1 glucose; SGLT2 1 Na⁺ : 1 glucose."),
        L("<b>Бъбрек:</b> SGLT2 реабсорбира ≈ 90 % от глюкозата, SGLT1 ≈ 10 %; праг ≈ 200 mg/dL, Tm ≈ 375 mg/min (Guyton, гл. 28).", "<b>Kidney:</b> SGLT2 reabsorbs ≈ 90 % of the glucose, SGLT1 ≈ 10 %; threshold ≈ 200 mg/dL, Tm ≈ 375 mg/min (Guyton, ch. 28).")]) },
      { h: L("Механизъм", "Mechanism"), fig: fig("sat"), cap: L("Простата дифузия расте линейно; улеснената се насища при V_max.", "Simple diffusion rises linearly; facilitated diffusion saturates at V_max."), html:
        "<p>" + L("<b>Проста дифузия.</b> Малките неполярни молекули (O₂, CO₂, N₂, стероиди, етанол) минават направо през липидния двоен слой. Потокът е пропорционален на разликата в концентрациите, на пропускливостта и на площта (закон на Фик) и не се насища.", "<b>Simple diffusion.</b> Small non-polar molecules (O₂, CO₂, N₂, steroids, ethanol) pass straight through the lipid bilayer. Flux is proportional to the concentration difference, permeability and area (Fick's law) and does not saturate.") + "</p>" +
        "<p>" + L("<b>Улеснена дифузия.</b> Преносителят (GLUT) свързва глюкозата, сменя конформацията си и я освобождава от другата страна: променлив достъп, никога отворен от двете страни едновременно. Транспортът е по градиента, без ATP, но преносителите са ограничен брой, затова потокът клони към Jmax. При концентрация, равна на Km, потокът е половината от Jmax.", "<b>Facilitated diffusion.</b> The carrier (GLUT) binds glucose, changes conformation and releases it on the other side: alternating access, never open to both sides at once. Transport is down the gradient, without ATP, but the carriers are limited in number, so the flux approaches Jmax. At a concentration equal to Km the flux is half of Jmax.") + "</p>" +
        "<p>" + L("<b>Първичен активен транспорт.</b> Na⁺/K⁺-ATP-азата хидролизира ATP, изнася 3 Na⁺ и внася 2 K⁺ срещу градиентите им. Други примери са Ca²⁺-ATP-азите (SERCA) и H⁺/K⁺-ATP-азата в стомаха.", "<b>Primary active transport.</b> The Na⁺/K⁺-ATPase hydrolyses ATP, moves 3 Na⁺ out and 2 K⁺ in against their gradients. Other examples are the Ca²⁺-ATPases (SERCA) and the gastric H⁺/K⁺-ATPase.") + "</p>" +
        "<p>" + L("<b>Вторичен активен транспорт.</b> Енергията идва от градиента на Na⁺, създаден от помпата. При симпорта (SGLT) Na⁺ и глюкозата влизат заедно; при антипорта (Na⁺/Ca²⁺, Na⁺/H⁺) Na⁺ влиза, а другото вещество излиза. С един Na⁺ глюкозата може да се натрупа ≈ 100 пъти, с два ≈ 10 000 пъти (Boron, гл. 5).", "<b>Secondary active transport.</b> The energy comes from the Na⁺ gradient created by the pump. In symport (SGLT) Na⁺ and glucose enter together; in antiport (Na⁺/Ca²⁺, Na⁺/H⁺) Na⁺ enters and the other substance leaves. With one Na⁺ glucose can be accumulated ≈ 100-fold, with two ≈ 10 000-fold (Boron, ch. 5).") + "</p>" },
      { h: L("Регулация", "Regulation"), fig: fig("secondary"), cap: L("Градиентът на Na⁺ (поддържан от Na⁺/K⁺-ATP-азата) движи глюкозата навътре заедно с Na⁺ (симпорт) и изнася Ca²⁺ в замяна (антипорт).", "The Na⁺ gradient (maintained by the Na⁺/K⁺-ATPase) drives glucose inward together with Na⁺ (symport) and extrudes Ca²⁺ in exchange (antiport)."), html: li([
        L("<b>Инсулин:</b> вгражда GLUT4 в мембраната на мускулните и мастните клетки и ускорява входа на глюкоза 10–20 пъти. Променя се броят на преносителите (Jmax), не афинитетът (Km).", "<b>Insulin:</b> inserts GLUT4 into the membrane of muscle and fat cells and speeds glucose entry 10–20-fold. The number of carriers (Jmax) changes, not the affinity (Km)."),
        L("<b>Хексокиназа:</b> фосфорилира глюкозата веднага след входа и така поддържа градиента за улеснената дифузия.", "<b>Hexokinase:</b> phosphorylates glucose right after entry and thus keeps the gradient for facilitated diffusion."),
        L("<b>[Na⁺]ᵢ и помпата:</b> когато Na⁺ в клетката расте, помпата се ускорява стръмно (три места за Na⁺). Така изнесеният Na⁺ следва входа.", "<b>[Na⁺]ᵢ and the pump:</b> when cell Na⁺ rises, the pump speeds up steeply (three Na⁺ sites). In this way Na⁺ extrusion follows entry."),
        L("<b>ATP:</b> помпата спира при хипоксия. Тогава спира и вторичният активен транспорт, макар че той не ползва ATP пряко.", "<b>ATP:</b> the pump stops in hypoxia. Then secondary active transport stops as well, although it does not use ATP directly.")]) },
      { h: L("Клиника", "Clinical"), html: li([
        L("<b>Глифлозини</b> (инхибитори на SGLT2): глюкозата остава в тубула и излиза с урината. Използват се при диабет тип 2 и сърдечна недостатъчност.", "<b>Gliflozins</b> (SGLT2 inhibitors): glucose stays in the tubule and leaves in the urine. They are used in type 2 diabetes and heart failure."),
        L("<b>Орална рехидратация при холера:</b> разтворът на СЗО съдържа Na⁺ 75 и глюкоза 75 mmol/L. SGLT1 внася двете заедно и водата ги следва. Солен разтвор без глюкоза не действа.", "<b>Oral rehydration in cholera:</b> the WHO solution contains Na⁺ 75 and glucose 75 mmol/L. SGLT1 brings both in together and water follows. Saline without glucose does not work."),
        L("<b>Глюкозо-галактозна малабсорбция:</b> вроден дефект на SGLT1 с осмотична диария; фруктозата се усвоява, защото влиза през GLUT5.", "<b>Glucose–galactose malabsorption:</b> an inborn SGLT1 defect with osmotic diarrhoea; fructose is absorbed because it enters through GLUT5."),
        L("<b>Уабаин и дигоксин</b> блокират Na⁺/K⁺-ATP-азата: [Na⁺]ᵢ расте и градиентът за вторичния транспорт намалява.", "<b>Ouabain and digoxin</b> block the Na⁺/K⁺-ATPase: [Na⁺]ᵢ rises and the gradient for secondary transport decreases."),
        L("<b>Захарен диабет:</b> над бъбречния праг (≈ 200 mg/dL) преносителите в тубула се насищат и се появява глюкозурия.", "<b>Diabetes mellitus:</b> above the renal threshold (≈ 200 mg/dL) the tubular carriers saturate and glucosuria appears."),
        L("<b>Честа грешка:</b> „улеснената дифузия изисква енергия“. Тя е пасивна; общото ѝ с активния транспорт е само насищането.", "<b>A common mistake:</b> “facilitated diffusion needs energy”. It is passive; all it shares with active transport is saturation.")]) }
    ].concat(OLD),
    key: [
      L("<b>Проста дифузия:</b> без белтък, по градиента, линейна (Фик), без насищане. Пример: O₂ и CO₂.", "<b>Simple diffusion:</b> no protein, down the gradient, linear (Fick), no saturation. Example: O₂ and CO₂."),
      L("<b>Улеснена дифузия:</b> преносител, по градиента, без ATP, насища се (Km, Jmax). Инсулинът увеличава GLUT4 10–20 пъти.", "<b>Facilitated diffusion:</b> a carrier, down the gradient, no ATP, saturates (Km, Jmax). Insulin increases GLUT4 10–20-fold."),
      L("<b>Първичен активен:</b> енергия от ATP. Na⁺/K⁺ помпата изнася 3 Na⁺ и внася 2 K⁺.", "<b>Primary active:</b> energy from ATP. The Na⁺/K⁺ pump moves 3 Na⁺ out and 2 K⁺ in."),
      L("<b>Вторичен активен:</b> енергия от градиента на Na⁺. SGLT1 2 Na⁺ : 1 глюкоза (черво), SGLT2 1 : 1 (бъбрек, ≈ 90 %).", "<b>Secondary active:</b> energy from the Na⁺ gradient. SGLT1 2 Na⁺ : 1 glucose (gut), SGLT2 1 : 1 (kidney, ≈ 90 %)."),
      L("<b>Без помпа няма градиент:</b> уабаинът и хипоксията спират и котранспорта. Глифлозините блокират SGLT2 и водят до глюкозурия.", "<b>No pump, no gradient:</b> ouabain and hypoxia stop cotransport as well. Gliflozins block SGLT2 and cause glucosuria.")
    ]
  };

  // заглавието на раздела: i18n.js помни липсващия превод отпреди зареждането на този файл, затова тук се поправя пряко
  const TT = L("Мембранен транспорт: дифузия, преносители, помпи — PhysioNova", "Membrane transport: diffusion, carriers and pumps — PhysioNova");   // заглавието идва от SYLLABUS
  const fixTitle = () => { if (document.title === TT && T_(book.title) !== book.title) document.title = EN[TT]; };
  try { const te = document.querySelector("title"); if (te && window.MutationObserver) new MutationObserver(fixTitle).observe(te, { childList: true, characterData: true, subtree: true }); } catch (e) {}
  // старата 3D сцена по етапи STG_TR (STAGES.transport) остава: ядрото я монтира над картата след view()
  // експериментите се пазят под нов ключ (exp_transport2), за да не се смесват с отговорите на старите
  try { if (typeof EXPKEY !== "undefined") EXPKEY[ID] = XK; const X = (window.__EXTRA_EXP = window.__EXTRA_EXP || {}); X[XK] = EXP; X[ID] = []; } catch (e) {}
  // EN за текстовете на старите сцени (събрани с __HARVEST)
Object.assign(EN,{"<i class=\"dot\" style=\"background:#ff8787\"></i>фосфат (Pᵢ)": "<i class=\"dot\" style=\"background:#ff8787\"></i>phosphate (Pᵢ)", "<i class=\"box\" style=\"background:#c2566b\"></i>Na⁺/K⁺-ATPаза (α); домени A, N, P": "<i class=\"box\" style=\"background:#c2566b\"></i>Na⁺/K⁺-ATPase (α); A, N and P domains", "<i class=\"box\" style=\"background:#1c7ed6\"></i>β-субединица": "<i class=\"box\" style=\"background:#1c7ed6\"></i>β subunit", "2. Преминаване през хидрофобната сърцевина": "2. Crossing the hydrophobic core", "2. Път през сърцевината": "2. Path through the core", "3. Нетен поток по градиента": "3. Net flux down the gradient", "Молекулите преминават и в двете посоки, но отвън са повече, затова <b>нетният</b> поток е навътре (голямата стрелка минус малката). Той е пропорционален на концентрационната разлика, площта и пропускливостта (закон на Фик) и <b>не се насища</b>. Спира, когато концентрациите се изравнят. Така O₂ влиза в клетките, а CO₂ излиза.": "Molecules cross in both directions, but there are more outside, so the <b>net</b> flux is inward (the large arrow minus the small one). It is proportional to the concentration difference, the area and the permeability (Fick’s law) and <b>does not saturate</b>. It stops when the concentrations equalise. This is how O₂ enters cells and CO₂ leaves them.", "3. Нетен поток навътре": "3. Net inward flux", "O₂ навън ≈ # · вътре ≈ # → нетен поток <b>навътре</b>": "O₂ outside ≈ # · inside ≈ # → net flux <b>inward</b>"});
zRegister(ID, { name: L("Мембранен транспорт", "Membrane transport"), view, book, tests, gl, en: EN });
})();
