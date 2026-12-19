/* ===== exercise: Физиология на натоварването (нова тема) =====
   Спецификация: design/topics/exercise/spec.json. Източници: Guyton & Hall гл. 85, 21, 42; Wasserman (Principles of Exercise Testing); ACSM; West.
   Модел: човек от 70 kg на велоергометър. Кислородната верига (вентилация → Hb → сърдечен дебит → разпределение → екстракция) покрива потребността;
   над лактатния праг се троши анаеробен резерв до отказ. Време в секунди. Моделът е копие на model-ref.js. */
(function () {
  "use strict";
  const ID = "exercise";
  // ---------- МОДЕЛ (чист JS; тест: node design/tools/spec-test.mjs exercise) ----------
  const K = {
    M: 70,                        // kg
    vo2r: 0.0035,                 // L/(min·kg) в покой (1 MET)
    kW: 0.0108,                   // L O₂/min на 1 W (ACSM; ≈ 22 % механична ефективност)
    tau: 38, tauPcr: 30,          // s: кинетика на VO₂ и на креатинфосфата
    tauLaUp: 80, tauLaDn: 480,    // s: натрупване и изчистване на лактата
    AC: 1.5,                      // L O₂-еквивалент: анаеробен резерв до отказ
    kH: 0.08,                     // дял от VO₂ над прага, който троши резерва (тежка зона)
    ramp: 25 / 60,                // W/s: стъпаловиден тест, 25 W на минута
    P50: 26.8, nH: 2.7,           // крива на Hb
    kE: 0.12                      // 1/min: бавна съставка на EPOC на литър кислороден дълг
  };
  const cl = (x, a, b) => Math.min(b, Math.max(a, x));
  const sat = po2 => 1 / (1 + Math.pow(K.P50 / Math.max(1, po2), K.nH));
  // атмосфера и артериална кръв; xn = относителна интензивност 0..1
  function blood(p, xn, xl) {
    const PB = 760 * Math.exp(-p.alt / 7000), PiO2 = 0.2093 * (PB - 47);
    const PaCO2 = cl(40 - p.alt / 400, 26, 40) - 8 * Math.pow(xl, 1.5);          // хипоксична хипервентилация + дихателна компенсация над прага
    const PAO2 = PiO2 - PaCO2 / 0.85, AaD = (4 + 14 * xn * xn) * (p.alt > 1500 ? 0.6 : 1);
    const PaO2 = Math.max(20, PAO2 - AaD), SaO2 = sat(PaO2), CaO2 = 1.34 * p.hb * SaO2 + 0.003 * PaO2;
    return { PB, PiO2, PaCO2, PAO2, PaO2, SaO2, CaO2 };
  }
  function limits(p) {
    const HRmax = 208 - 0.7 * (p.age || 25), COmax = HRmax * p.sv / 1000;
    const Emax = cl(0.75 + 0.125 * (p.lt - 55) / 25, 0.6, 0.9);                  // максимална екстракция: капиляри и митохондрии
    const bm = blood(p, 1, 1), VO2max = COmax * bm.CaO2 * Emax / 100, VO2r = K.vo2r * K.M;
    const b0 = blood(p, 0, 0);
    const SVr = p.sv * (0.64 + 0.26 * cl((100 - p.sv) / 50, 0, 1));              // малко сърце: почти без резерв на ударния обем
    const COr = Math.min(0.8 * COmax, 5 * (0.6 + 0.4 * Math.min(1, p.sv / 100)) * Math.min(1.5, Math.sqrt(19.8 / b0.CaO2)));   // анемия и хипоксия: по-висок дебит в покой
    return { HRmax, COmax, Emax, VO2max, VO2r, COr, SVr, xLT: p.lt / 100 };
  }
  const demand = W => K.vo2r * K.M * (1 + Math.min(1, W / 25)) + K.kW * W;       // L/min; при въртене без товар ≈ 2 MET
  const power = (s, p) => (s.ex || s.rest ? 0 : s.ramp ? s.Wr : p.W);
  function laSS(x, xLT) { return 1 + Math.min(x, xLT) / xLT + (x > xLT ? 9 * Math.pow((x - xLT) / (1 - xLT), 2) : 0); }
  const M = {
    K,
    params0: () => ({ W: 0, sv: 110, hb: 15, alt: 0, lt: 55, age: 25 }),
    init(p) { p = p || M.params0(); const L = limits(p); return { vo2: L.VO2r, la: 1, pcr: 100, def: 0, sup: 0, ex: 0, rest: 0, ramp: p.ramp0 ? 1 : 0, Wr: 0, Wpk: 0, vpk: L.VO2r, tw: 0, t: 0 }; },
    step(s, p, dt) {
      const n = Math.max(1, Math.ceil(dt / 0.5)), h = dt / n, L = limits(p);
      for (let i = 0; i < n; i++) {
        if (s.ramp && !s.ex) s.Wr += K.ramp * h;
        const W = power(s, p), dem = demand(W), work = W > 0;
        const tgt = work ? Math.min(dem, L.VO2max) : Math.min(L.VO2max, dem + K.kE * s.def);
        const tau = cl(K.tau - 12 * (p.lt - 55) / 25, 22, 50);
        s.vo2 += (tgt - s.vo2) * h / tau;
        if (work) { if (dem > s.vo2) s.def += (dem - s.vo2) * h / 60; s.tw += h; } else s.def = Math.max(0, s.def - Math.max(0, s.vo2 - dem) * h / 60);
        const lt = L.xLT * L.VO2max, use = Math.max(0, dem - L.VO2max) + K.kH * Math.max(0, Math.min(dem, L.VO2max) - lt);
        if (use > 0) s.sup += use * h / 60; else s.sup = Math.max(0, s.sup - s.sup * h / 300);
        if (s.sup >= K.AC && !s.ex) { s.ex = 1; s.ramp = 0; }
        const x = s.vo2 / L.VO2max, lss = laSS(Math.min(1, x), L.xLT) + 6 * Math.min(1, s.sup / K.AC);
        s.la += (lss - s.la) * h / (lss > s.la ? K.tauLaUp : K.tauLaDn);
        const pss = 100 - 62 * cl(dem / L.VO2max, 0, 1.25) * (work ? 1 : 0);
        s.pcr += (pss - s.pcr) * h / K.tauPcr;
        if (W > s.Wpk) s.Wpk = W; if (s.vo2 > s.vpk) s.vpk = s.vo2;
        s.t += h;
      }
      return s;
    },
    derived(s, p) {
      const L = limits(p), W = power(s, p), dem = demand(W);
      const xn = cl((s.vo2 - L.VO2r) / (L.VO2max - L.VO2r), 0, 1), x = s.vo2 / L.VO2max;
      const xl = cl((x - L.xLT) / (1 - L.xLT), 0, 1), b = blood(p, xn, xl);
      const CO = L.COr + (L.COmax - L.COr) * xn;
      const SV = L.SVr + (p.sv - L.SVr) * Math.pow(Math.min(1, xn / 0.45), 0.7), HR = CO * 1000 / SV;
      const avd = s.vo2 * 100 / CO, CvO2 = Math.max(0, b.CaO2 - avd), SvO2 = 100 * CvO2 / (1.34 * p.hb), ext = 100 * avd / b.CaO2;
      const fr = L.COr / 5, Qbrain = 0.75 * fr, Qheart = (0.25 + 0.75 * xn) * fr, Qskin = (0.4 + 2.4 * xn * (1.15 - xn)) * fr, Qvisc = 2.6 * (1 - 0.7 * xn) * fr;
      const Qm = Math.max(0.2, CO - Qbrain - Qheart - Qskin - Qvisc);
      const hyp = 1 + 2 * Math.max(0, 0.97 - b.SaO2);
      const VE = (1.5 + 24 * s.vo2 + 24 * Math.max(0, s.vo2 - L.xLT * L.VO2max)) * hyp;
      const VT = 0.5 + 2.3 * (1 - Math.exp(-Math.max(0, VE - 7.4) / 40)), fb = VE / VT;
      const RER = cl(0.8 + 0.15 * x + 0.2 * xl + (W > 0 ? 0 : 0), 0.7, 1.2);
      const SBP = 120 + 80 * xn, DBP = 80 - 5 * xn, MAP = DBP + (SBP - DBP) / 3, TPR = (MAP - 2) / CO;
      return {
        W, dem, VO2max: L.VO2max, vo2kg: 1000 * s.vo2 / K.M, vo2maxkg: 1000 * L.VO2max / K.M, pct: 100 * x, xn,
        CO, COmax: L.COmax, HR, HRmax: L.HRmax, SV, avd, ext, CaO2: b.CaO2, CvO2, SaO2: 100 * b.SaO2, SvO2, PaO2: b.PaO2, PaCO2: b.PaCO2,
        Qm, Qvisc, Qskin, Qheart, Qbrain, pQm: 100 * Qm / CO,
        VE, VT, fb, RER, cho: 100 * cl((RER - 0.7) / 0.3, 0, 1), pH: 7.4 - 0.016 * (s.la - 1), SBP, DBP, MAP, TPR,
        kcal: s.vo2 * (3.815 + 1.232 * RER), met: s.vo2 / L.VO2r, LT: L.xLT * L.VO2max, WLT: Math.max(0, (L.xLT * L.VO2max - 2 * L.VO2r) / K.kW),
        Wmax: Math.max(0, (L.VO2max - 2 * L.VO2r) / K.kW), anaer: 100 * (1 - Math.min(1, s.sup / K.AC)), above: x > L.xLT ? 1 : 0
      };
    }
  };
  (typeof window !== "undefined" ? window : globalThis).__M = Object.assign((typeof window !== "undefined" ? window : globalThis).__M || {}, { [ID]: M });
  if (typeof zRegister !== "function") return;                           // в Node спираме тук
  const T_ = x => (window.T ? window.T(x) : x), EN = (window.__EN = window.__EN || {}), L = (bg, en) => { if (en) EN[bg] = en; return bg; };
  const f = (v, d) => (Number.isFinite(v) ? (typeof fmt === "function" ? fmt(v, d) : v.toFixed(d)) : "—").replace("-", "−");
  const C = { o2: "#ff6b6b", hr: "#f06595", sv: "#b197fc", av: "#4dabf7", la: "#da77f2", ve: "#74c0fc", grey: "#868e96", warn: "#e8590c" };

  // ---------- СЪСТОЯНИЕ: единственият източник за 3D и 2D ----------
  const S = (window.__S = window.__S || {})[ID] = { p: M.params0(), s: null, t: 0 };
  S.s = M.init(S.p);
  let lastW = 0;
  const PRE = {
    untr: { n: L("Нетрениран млад човек", "Untrained young adult"), set: {}, info: L("VO₂max ≈ 44 mL/(kg·min), максимален пулс 190, лактатен праг на 55 %. Задай мощност или пусни стъпаловидния тест.", "VO₂max ≈ 44 mL/(kg·min), maximal heart rate 190, lactate threshold at 55 %. Set a power or start the incremental test.") },
    athl: { n: L("Трениран за издръжливост", "Endurance-trained"), set: { sv: 150, lt: 78 }, info: L("Спортно сърце: ударен обем 150 mL и пулс 52 в покой. Повече митохондрии и капиляри в мускула: прагът е на 78 % от VO₂max.", "Athlete's heart: stroke volume 150 mL and a resting rate of 52. More mitochondria and capillaries in muscle: the threshold is at 78 % of VO₂max.") },
    hf: { n: L("Сърдечна недостатъчност", "Heart failure"), set: { sv: 55, lt: 45, age: 60 }, info: L("Ударният обем не може да расте, затова VO₂max е ≈ 18 mL/(kg·min). Дори 50 W са над прага: умора и задух при леко усилие.", "Stroke volume cannot rise, so VO₂max is ≈ 18 mL/(kg·min). Even 50 W is above the threshold: fatigue and breathlessness on mild effort.") },
    anem: { n: L("Анемия (Hb 8 g/dL)", "Anaemia (Hb 8 g/dL)"), set: { hb: 8 }, info: L("Всеки литър кръв носи наполовина кислород. Дебитът е по-висок още в покой, а VO₂max пада почти пропорционално на хемоглобина.", "Each litre of blood carries half the oxygen. Output is higher even at rest, and VO₂max falls almost in proportion to haemoglobin.") },
    alt: { n: L("Надморска височина 4000 m", "Altitude 4000 m"), set: { alt: 4000 }, info: L("PiO₂ е ≈ 80 mmHg вместо 150. Хипоксията усилва вентилацията (PaCO₂ 30 mmHg), но сатурацията е ≈ 77 % и VO₂max е с една пета по-ниска.", "PiO₂ is ≈ 80 mmHg instead of 150. Hypoxia drives ventilation (PaCO₂ 30 mmHg), but saturation is ≈ 77 % and VO₂max is one fifth lower.") }
  };
  const KEYS = ["W", "sv", "hb", "alt", "lt"];
  const full = p => { const o = Object.assign(M.params0(), (PRE[p.pre] || {}).set || {}); KEYS.forEach(k => { if (p[k] != null) o[k] = p[k]; }); return o; };

  // ---------- ИЗГЛЕД ----------
  const SL = [
    { k: "W", label: L("Мощност", "Power"), min: 0, max: 450, step: 5, value: 0, unit: "W", hint: L("товар на велоергометъра", "load on the cycle ergometer") },
    { k: "sv", label: L("Максимален ударен обем", "Maximal stroke volume"), min: 40, max: 180, step: 5, value: 110, unit: "mL", hint: L("големина на сърцето", "size of the heart") },
    { k: "hb", label: L("Хемоглобин", "Haemoglobin"), min: 6, max: 18, step: 0.5, value: 15, unit: "g/dL", hint: L("1 g свързва 1,34 mL O₂", "1 g binds 1.34 mL O₂") },
    { k: "alt", label: L("Надморска височина", "Altitude"), min: 0, max: 5500, step: 100, value: 0, unit: "m", hint: L("налягане на вдишвания O₂", "pressure of inspired O₂") },
    { k: "lt", label: L("Лактатен праг", "Lactate threshold"), min: 40, max: 85, step: 1, value: 55, unit: L("% от VO₂max", "% of VO₂max"), hint: L("окислителен капацитет на мускула", "oxidative capacity of muscle") }
  ];
  const TX = {
    fick: L("Уравнение на Фик: VO₂ = честота × ударен обем × (a−v) разлика", "Fick equation: VO₂ = rate × stroke volume × (a−v) difference"),
    vo2: L("VO₂", "VO₂"), ofmax: L("% от VO₂max", "% of VO₂max"), hr: L("Честота", "Heart rate"), sv: L("Ударен обем", "Stroke volume"), av: L("a−v разлика", "a−v difference"),
    max: L("макс.", "max"), ofart: L("в артерията", "in the artery"), need: L("потребност", "demand"), thr: L("праг", "threshold"),
    pow: L("Мощност", "Power"), co: L("Сърдечен дебит", "Cardiac output"), la: L("Лактат", "Lactate"), ve: L("Вентилация", "Ventilation"), res: L("Анаеробен резерв", "Anaerobic reserve"),
    time: L("Време", "Time"), min: L("мин", "min"), tmin: L("време, мин", "time, min"), vo2ax: L("VO₂ и потребност, L/min", "VO₂ and demand, L/min"), laax: L("лактат, mmol/L", "lactate, mmol/L"),
    veax: L("вентилация, L/min", "ventilation, L/min"), vo2x: L("VO₂, L/min", "VO₂, L/min"), vmax: L("VO₂max", "VO₂max"), l4: L("4 mmol/L", "4 mmol/L"),
    stRest: L("покой", "rest"), stOn: L("начало: кислороден дефицит", "onset: oxygen deficit"), stSteady: L("под прага: стабилно състояние", "below threshold: steady state"),
    stAbove: L("над лактатния праг", "above the lactate threshold"), stMax: L("на VO₂max", "at VO₂max"), stEx: L("отказ", "exhaustion"), stRec: L("възстановяване (EPOC)", "recovery (EPOC)"),
    ramp: L("стъпаловиден тест, +25 W/мин", "incremental test, +25 W/min")
  };
  const clock = t => Math.floor(t / 60) + ":" + ("0" + Math.floor(t % 60)).slice(-2) + " " + T_(TX.min);
  const state = (s, d) => s.ex ? TX.stEx : d.W === 0 ? (s.def > 0.05 || s.la > 1.6 ? TX.stRec : TX.stRest) : d.pct > 97 ? TX.stMax : d.above ? TX.stAbove : s.tw < 120 ? TX.stOn : TX.stSteady;
  function draw(g) {
    const s = S.s, P = S.p, d = M.derived(s, P);
    g.fillStyle = "#16181c"; g.fillRect(0, 0, 640, 300); g.textBaseline = "alphabetic"; g.textAlign = "left";
    g.font = "600 12px Commissioner, sans-serif"; g.fillStyle = "rgba(255,255,255,.85)"; g.fillText(T_(TX.fick), 20, 22);
    const X = 38, W = 314, mx = Math.max(d.VO2max, d.dem) * 1.02;
    const rows = [
      ["", TX.vo2, f(s.vo2, 2) + " L/min", f(d.pct, 0) + " " + T_(TX.ofmax), s.vo2 / mx, C.o2],
      ["=", TX.hr, f(d.HR, 0) + " /min", T_(TX.max) + " " + f(d.HRmax, 0), d.HR / d.HRmax, C.hr],
      ["×", TX.sv, f(d.SV, 0) + " mL", T_(TX.max) + " " + f(P.sv, 0), d.SV / P.sv, C.sv],
      ["×", TX.av, f(d.avd, 1) + " mL/dL", f(d.CaO2, 1) + " " + T_(TX.ofart), d.avd / d.CaO2, C.av]];
    rows.forEach((r, i) => {
      const y = 46 + i * 54;
      g.font = "600 17px Commissioner, sans-serif"; g.fillStyle = "rgba(255,255,255,.55)"; g.fillText(r[0], 14, y + 23);
      g.font = "12px Commissioner, sans-serif"; g.fillStyle = "rgba(255,255,255,.78)"; g.fillText(T_(r[1]) + " · " + r[2], X, y);
      g.textAlign = "right"; g.fillStyle = "rgba(255,255,255,.55)"; g.fillText(r[3], X + W, y); g.textAlign = "left";
      g.fillStyle = "rgba(255,255,255,.07)"; g.fillRect(X, y + 7, W, 20);
      g.fillStyle = r[5]; g.fillRect(X, y + 7, W * Math.min(1, Math.max(0, r[4])), 20);
      if (i === 0) {
        const tick = (v, col, dash, lab) => { const x = X + W * Math.min(1, v / mx); g.strokeStyle = col; g.lineWidth = 2; g.setLineDash(dash); g.beginPath(); g.moveTo(x, y + 3); g.lineTo(x, y + 31); g.stroke(); g.setLineDash([]);
          g.font = "10.5px Commissioner, sans-serif"; g.fillStyle = col; g.textAlign = "center"; g.fillText(T_(lab), Math.min(X + W - 16, Math.max(X + 16, x)), y + 42); g.textAlign = "left"; };
        tick(d.LT, "rgba(255,255,255,.75)", [3, 3], TX.thr);
        if (Math.abs(d.dem - d.LT) / mx > 0.09) tick(d.dem, C.warn, [], TX.need);
      }
    });
    const ty = 268; g.font = "12px Commissioner, sans-serif"; g.fillStyle = "rgba(255,255,255,.8)";
    g.fillText(T_(TX.time) + ": " + clock(s.t) + " · " + T_(s.ramp ? TX.ramp : state(s, d)), 14, ty + 14);
    const RX = 392, kv = [
      [TX.pow, f(d.W, 0) + " W", "rgba(255,255,255,.92)"],
      [TX.co, f(d.CO, 1) + " L/min", "rgba(255,255,255,.92)"],
      [TX.la, f(s.la, 1) + " mmol/L", s.la >= 4 ? C.warn : "rgba(255,255,255,.92)"],
      [TX.ve, f(d.VE, 0) + " L/min", "rgba(255,255,255,.92)"],
      [TX.res, f(d.anaer, 0) + " %", d.anaer < 30 ? C.warn : "rgba(255,255,255,.92)"]];
    g.fillStyle = "rgba(255,255,255,.14)"; g.fillRect(RX - 18, 14, 1, 272);
    kv.forEach((r, i) => { const y = 36 + i * 52;
      g.font = "12px Commissioner, sans-serif"; g.fillStyle = "rgba(255,255,255,.6)"; g.fillText(T_(r[0]), RX, y);
      g.font = "600 19px Commissioner, sans-serif"; g.fillStyle = r[2]; g.fillText(r[1], RX, y + 24); });
  }
  function stats() {
    const s = S.s, d = M.derived(s, S.p);
    const a = [[TX.pow, f(d.W, 0) + " W"], [TX.vo2, f(s.vo2, 2) + " L/min · " + f(d.vo2kg, 0) + " mL/kg"], [L("Дял от VO₂max", "Share of VO₂max"), f(d.pct, 0) + " %"], [TX.vmax, f(d.vo2maxkg, 0) + " mL/(kg·min)"],
      [TX.co, f(d.CO, 1) + " L/min"], [L("Пулс", "Heart rate"), f(d.HR, 0) + " /min"], [TX.sv, f(d.SV, 0) + " mL"], [TX.av, f(d.avd, 1) + " mL/dL"],
      [L("Венозна сатурация", "Venous saturation"), f(d.SvO2, 0) + " %"], [L("Артериална сатурация", "Arterial saturation"), f(d.SaO2, 0) + " %"], [TX.ve, f(d.VE, 0) + " L/min"], ["PaCO₂", f(d.PaCO2, 0) + " mmHg"],
      [TX.la, f(s.la, 1) + " mmol/L"], ["pH", f(d.pH, 2)], [L("Кръвоток през мускулите", "Muscle blood flow"), f(d.Qm, 1) + " L/min · " + f(d.pQm, 0) + " %"],
      [L("Артериално налягане", "Arterial pressure"), f(d.SBP, 0) + "/" + f(d.DBP, 0) + " mmHg"], [L("Креатинфосфат", "Phosphocreatine"), f(s.pcr, 0) + " %"], [L("Кислороден дефицит", "Oxygen deficit"), f(s.def, 2) + " L"],
      [L("Разход", "Expenditure"), f(d.kcal, 1) + " kcal/min · " + f(d.met, 1) + " MET"]];
    return a.map(x => [T_(x[0]), x[1]]);
  }
  function note() {
    const s = S.s, P = S.p, d = M.derived(s, P);
    if (s.ex) return T_(L("Отказ: анаеробният резерв е изчерпан и мощността пада до нула. VO₂ остава повишена (EPOC): връща креатинфосфата и окислява лактата. Натисни „Почивка / работа“ или намали мощността.", "Exhaustion: the anaerobic reserve is spent and power drops to zero. VO₂ stays raised (EPOC): it restores phosphocreatine and oxidises lactate. Press 'Rest / work' or lower the power."));
    if (s.ramp) return T_(L("Стъпаловиден тест: мощността расте с 25 W на минута. Следи кога лактатът и вентилацията се отделят от правата линия (прагът) и кога VO₂ стига плато (VO₂max).", "Incremental test: power rises by 25 W every minute. Watch where lactate and ventilation leave the straight line (the threshold) and where VO₂ reaches a plateau (VO₂max)."));
    if (d.W === 0 && (s.def > 0.05 || s.la > 1.6)) return T_(L("Възстановяване: VO₂ пада по-бавно от мощността. Кислородният дълг връща креатинфосфата за ≈ 2 минути, а лактатът се изчиства за десетки минути.", "Recovery: VO₂ falls more slowly than power. The oxygen debt restores phosphocreatine in ≈ 2 minutes, while lactate clears over tens of minutes."));
    if (d.W === 0) {
      if (P.alt >= 2500) return T_(L("Покой на височина: ниското PaO₂ дразни каротидните телца, вентилацията расте и PaCO₂ пада. Сатурацията е на стръмната част на кривата.", "Rest at altitude: low PaO₂ stimulates the carotid bodies, ventilation rises and PaCO₂ falls. Saturation sits on the steep part of the curve."));
      if (P.hb <= 10) return T_(L("Покой при анемия: сатурацията е нормална, но съдържанието на O₂ е ниско. Сърцето компенсира с по-висок дебит и пулс.", "Rest in anaemia: saturation is normal, but O₂ content is low. The heart compensates with a higher output and rate."));
      return T_(L("Покой: VO₂ ≈ 250 mL/min (1 MET). Мускулите получават едва една пета от дебита, а венозната кръв се връща наситена на 75 %.", "Rest: VO₂ ≈ 250 mL/min (1 MET). Muscles receive only one fifth of the output, and venous blood returns 75 % saturated."));
    }
    if (d.dem > d.VO2max * 1.005) return T_(L("Потребността е над VO₂max: сърцето вече дава максималния си дебит. Недостигът се покрива анаеробно и резервът стига за минути.", "Demand exceeds VO₂max: the heart is already delivering its maximal output. The shortfall is covered anaerobically and the reserve lasts minutes."));
    if (d.above) return T_(L("Над лактатния праг: лактатът расте, pH пада и вентилацията расте по-бързо от VO₂ (PaCO₂ пада). Работата не е устойчива: резервът се топи.", "Above the lactate threshold: lactate rises, pH falls and ventilation rises faster than VO₂ (PaCO₂ falls). The work is not sustainable: the reserve is melting."));
    if (s.tw < 120) return T_(L("Първите минути: VO₂ догонва потребността с времеконстанта ≈ 40 s. Разликата (кислородният дефицит) се покрива от креатинфосфата и гликолизата.", "The first minutes: VO₂ catches up with demand with a time constant of ≈ 40 s. The gap (the oxygen deficit) is covered by phosphocreatine and glycolysis."));
    return T_(L("Под прага: стабилно състояние. VO₂ покрива потребността, лактатът е под 2 mmol/L, а PaCO₂ остава 40 mmHg. Такава работа може да продължи с часове.", "Below the threshold: a steady state. VO₂ meets demand, lactate is below 2 mmol/L and PaCO₂ stays at 40 mmHg. Such work can go on for hours."));
  }
  const cut = h => { let i = h.length - 1; while (i > 0 && h[i - 1][0] <= h[i][0]) i--; return h.slice(i); };   // само след последното нулиране
  const tax = h => { const a = h.length ? h[0][0] / 60 : 0, b = h.length ? h[h.length - 1][0] / 60 : 0; return [a, Math.max(a + 6, Math.ceil(b))]; };
  const plots = [
    { f: (p, R, h0) => { const h = cut(h0), x = h.map(a => a[0] / 60), tx = tax(h), vm = M.derived(S.s, S.p).VO2max, m = Math.max(vm * 1.15, ...h.map(a => a[2]));
      return { xmin: tx[0], xmax: tx[1], ymin: 0, ymax: Math.ceil(m * 2) / 2, xlabel: T_(TX.tmin), ylabel: T_(TX.vo2ax), series: [{ x, y: h.map(a => a[2]), color: C.grey, width: 2 }, { x, y: h.map(a => a[1]), color: C.o2, width: 2.6 }], hlines: [{ y: vm, color: C.grey, label: T_(TX.vmax) }] }; } },
    { f: (p, R, h0) => { const h = cut(h0), x = h.map(a => a[0] / 60), tx = tax(h), m = Math.max(6, ...h.map(a => a[3]));
      return { xmin: tx[0], xmax: tx[1], ymin: 0, ymax: Math.ceil(m / 2) * 2, xlabel: T_(TX.tmin), ylabel: T_(TX.laax), series: [{ x, y: h.map(a => a[3]), color: C.la, width: 2.6 }], hlines: [{ y: 4, color: C.grey, label: T_(TX.l4) }] }; } },
    { f: (p, R, h0) => { const h = cut(h0), vm = M.derived(S.s, S.p).VO2max, m = Math.max(60, ...h.map(a => a[4]));
      return { xmin: 0, xmax: Math.ceil(vm * 2 + 0.2) / 2, ymin: 0, ymax: Math.ceil(m / 20) * 20, xlabel: T_(TX.vo2x), ylabel: T_(TX.veax), series: [{ x: h.map(a => a[1]), y: h.map(a => a[4]), color: C.ve, width: 2.6 }] }; } }
  ];

  /*GEN:BEGIN*/
const tests=[
 {q:L("Кое уравнение свързва VO₂ със сърдечния дебит?","Which equation links VO₂ to cardiac output?"),
  opts:[L("Лаплас","Laplace"),L("Поазьой","Poiseuille"),L("Хендерсон–Хаселбалх","Henderson–Hasselbalch"),L("Фик","Fick")],a:3,lvl:"R",stg:7,
  why:[L("Лаплас свързва напрежението в стената с налягането и радиуса.","Laplace links wall tension to pressure and radius."),
   L("Поазьой описва потока през тръба според радиуса и налягането.","Poiseuille describes flow through a tube from radius and pressure."),
   L("Това уравнение дава pH от бикарбоната и PCO₂.","That equation gives pH from bicarbonate and PCO₂."),
   L("Вярно: VO₂ = дебит × артерио-венозна разлика по O₂.","Correct: VO₂ = output × arteriovenous O₂ difference.")],
  expl:L("Принципът на Фик: кислородът, който тялото поема, е равен на кръвния поток по разликата в съдържанието между артериалната и венозната кръв.","The Fick principle: the oxygen the body takes up equals blood flow times the difference in content between arterial and venous blood.")},
 {q:L("Кой източник възстановява АТФ в първите секунди на работа?","Which source restores ATP in the first seconds of work?"),
  opts:[L("Окисление на мастни киселини","Fatty acid oxidation"),L("Глюконеогенеза","Gluconeogenesis"),L("Кетонни тела","Ketone bodies"),L("Креатинфосфат","Phosphocreatine")],a:3,lvl:"R",stg:1,
  why:[L("Мастното окисление е бавно и се включва след минути.","Fat oxidation is slow and joins after minutes."),
   L("Глюконеогенезата е чернодробен процес и не захранва директно мускула.","Gluconeogenesis is a hepatic process and does not feed muscle directly."),
   L("Кетонните тела имат значение при гладуване, не при старта.","Ketone bodies matter in fasting, not at the start."),
   L("Вярно: креатинкиназата прехвърля фосфат върху АДФ мигновено; запасът стига за 8–10 s максимална работа.","Correct: creatine kinase transfers phosphate to ADP instantly; the store lasts 8–10 s of maximal work.")],
  expl:L("Системата фосфаген (АТФ + креатинфосфат) е най-бърза, но най-малка: 8–10 секунди (G&H гл. 85).","The phosphagen system (ATP + phosphocreatine) is the fastest but the smallest: 8–10 seconds (G&H ch. 85).")},
 {q:L("Колко е сърдечният дебит на нетрениран млад мъж при максимална работа?","What is the cardiac output of an untrained young man at maximal work?"),
  opts:["≈ 8 L/min","≈ 12 L/min","≈ 20–22 L/min","≈ 40 L/min"],a:2,lvl:"R",stg:3,
  why:[L("Това е под двойно спрямо покой: лека работа.","That is less than double the resting value: light work."),
   L("Това съответства на умерена работа, около 100 W.","That corresponds to moderate work, about 100 W."),
   L("Вярно: 190 удара × 110 mL ≈ 21 L/min, четири пъти над покой.","Correct: 190 beats × 110 mL ≈ 21 L/min, four times rest."),
   L("Толкова достигат само елитни състезатели по издръжливост.","Only elite endurance athletes reach that much.")],
  expl:L("Guyton & Hall: нетрениран ≈ 23 L/min, маратонец ≈ 30 L/min и повече.","Guyton & Hall: untrained ≈ 23 L/min, marathon runner ≈ 30 L/min or more.")},
 {q:L("Какъв дял от сърдечния дебит получават скелетните мускули при максимална работа?","What share of cardiac output do skeletal muscles receive at maximal work?"),
  opts:["≈ 20 %","≈ 40 %","≈ 60 %","≈ 85 %"],a:3,lvl:"R",stg:4,
  why:[L("Толкова е в покой.","That is the resting share."),
   L("Това е лека работа.","That is light work."),
   L("Това е умерена работа.","That is moderate work."),
   L("Вярно: локалната вазодилатация и свиването на съдовете в коремните органи пренасочват почти целия прираст.","Correct: local vasodilation and constriction of the abdominal vessels redirect almost the whole increase.")],
  expl:L("В покой мускулите получават ≈ 1 L/min (20 %), при максимум ≈ 18 L/min (85 %).","At rest muscles receive ≈ 1 L/min (20 %), at maximum ≈ 18 L/min (85 %).")},
 {q:L("Защо ударният обем спира да расте над ≈ 45 % от VO₂max?","Why does stroke volume stop rising above ≈ 45 % of VO₂max?"),
  opts:[L("Венозното връщане спада","Venous return falls"),L("Аортната клапа се стеснява","The aortic valve narrows"),L("Симпатикусът се изключва","Sympathetic drive switches off"),L("Камерата вече се пълни и изпразва почти максимално, а диастолата се скъсява","The ventricle already fills and empties almost maximally, and diastole shortens")],a:3,lvl:"U",stg:3,
  why:[L("Мускулната помпа и венокон­стрикцията увеличават венозното връщане.","The muscle pump and venoconstriction increase venous return."),
   L("Клапата не се променя при работа.","The valve does not change during work."),
   L("Симпатиковият тонус расте до самия максимум.","Sympathetic tone rises right up to the maximum."),
   L("Вярно: теледиастолният обем е на плато, фракцията на изтласкване е висока, а при висока честота времето за пълнене намалява.","Correct: end-diastolic volume is at a plateau, ejection fraction is high, and at high rates filling time shrinks.")],
  expl:L("Затова от средна интензивност нагоре дебитът расте само чрез честотата; при трениран сърцето е по-голямо и платото е по-високо.","So from moderate intensity upwards output rises only through rate; in a trained person the heart is larger and the plateau is higher.")},
 {q:L("Защо средното артериално налягане расте малко, въпреки че дебитът се учетворява?","Why does mean arterial pressure rise only a little although output quadruples?"),
  opts:[L("Защото кръвният обем намалява","Because blood volume falls"),L("Защото вискозитетът на кръвта намалява","Because blood viscosity falls"),L("Защото общото периферно съпротивление пада около три пъти","Because total peripheral resistance falls about three-fold"),L("Защото барорефлексът се изключва","Because the baroreflex switches off")],a:2,lvl:"U",stg:4,
  why:[L("Плазменият обем намалява малко и това не обяснява ефекта.","Plasma volume falls slightly and that does not explain the effect."),
   L("Вискозитетът дори леко расте поради хемоконцентрацията.","Viscosity even rises slightly because of haemoconcentration."),
   L("Вярно: вазодилатацията в мускулите надделява над вазоконстрикцията другаде; MAP = CO × TPR.","Correct: vasodilation in muscle outweighs vasoconstriction elsewhere; MAP = CO × TPR."),
   L("Барорефлексът работи, но около по-висока зададена стойност.","The baroreflex works, but around a higher set point.")],
  expl:L("Систолното налягане расте до ≈ 200 mmHg, диастолното почти не се променя.","Systolic pressure rises to ≈ 200 mmHg, diastolic hardly changes.")},
 {q:L("Какво става с PaCO₂ при умерена работа под лактатния праг?","What happens to PaCO₂ during moderate work below the lactate threshold?"),
  opts:[L("Остава ≈ 40 mmHg","It stays ≈ 40 mmHg"),L("Пада до 25 mmHg","It falls to 25 mmHg"),L("Колебае се с всяко вдишване с 10 mmHg","It swings 10 mmHg with every breath"),L("Расте пропорционално на VCO₂","It rises in proportion to VCO₂")],a:0,lvl:"U",stg:2,
  why:[L("Вярно: вентилацията се нагажда точно към метаболизма; затова стимулът не може да е самото PaCO₂.","Correct: ventilation matches metabolism exactly; so the stimulus cannot be PaCO₂ itself."),
   L("Хипокапния има чак над прага, при дихателната компенсация.","Hypocapnia appears only above the threshold, with respiratory compensation."),
   L("Колебанията са малки, 2–3 mmHg.","The swings are small, 2–3 mmHg."),
   L("Вентилацията расте заедно с VCO₂, така че CO₂ не се натрупва.","Ventilation rises together with VCO₂, so CO₂ does not accumulate.")],
  expl:L("Изокапничната хиперпнея се обяснява с централна команда и аферентация от мускулите и ставите (G&H гл. 42).","Isocapnic hyperpnoea is explained by central command and afferents from muscles and joints (G&H ch. 42).")},
 {q:L("Защо вентилацията расте по-бързо от VO₂ над лактатния праг?","Why does ventilation rise faster than VO₂ above the lactate threshold?"),
  opts:[L("Защото PaO₂ пада","Because PaO₂ falls"),L("Защото мъртвото пространство се удвоява","Because dead space doubles"),L("Защото H⁺ от млечната киселина се буферира от HCO₃⁻ и се отделя допълнителен CO₂","Because H⁺ from lactic acid is buffered by HCO₃⁻ and extra CO₂ is released"),L("Защото дифузията в алвеолите спира","Because alveolar diffusion stops")],a:2,lvl:"U",stg:6,
  why:[L("При здрав човек PaO₂ остава почти нормално.","In a healthy person PaO₂ stays almost normal."),
   L("Мъртвото пространство спрямо дихателния обем дори намалява.","Dead space relative to tidal volume even decreases."),
   L("Вярно: допълнителният CO₂ и самият H⁺ стимулират хеморецепторите; това е вентилаторният праг.","Correct: the extra CO₂ and H⁺ itself stimulate the chemoreceptors; this is the ventilatory threshold."),
   L("Дифузията има голям резерв.","Diffusion has a large reserve.")],
  expl:L("По този излом (VE/VO₂ расте) прагът се определя неинвазивно при кардиопулмонален тест.","This break (VE/VO₂ rises) lets the threshold be found non-invasively in cardiopulmonary exercise testing.")},
 {q:L("Кое обяснява по-голямата екстракция на O₂ в работещия мускул?","What explains the greater O₂ extraction in working muscle?"),
  opts:[L("Ниско тъканно PO₂ и изместване на кривата надясно (H⁺, CO₂, температура)","Low tissue PO₂ and a rightward shift of the curve (H⁺, CO₂, temperature)"),L("Изместване на кривата на Hb наляво","A leftward shift of the Hb curve"),L("По-висок хематокрит в капилярите","A higher haematocrit in capillaries"),L("По-висок афинитет на миоглобина към CO₂","A higher affinity of myoglobin for CO₂")],a:0,lvl:"U",stg:5,
  why:[L("Вярно: стръмната част на кривата и ефектът на Бор разтоварват хемоглобина; помагат и повече отворени капиляри.","Correct: the steep part of the curve and the Bohr effect unload haemoglobin; more open capillaries help too."),
   L("Изместване наляво би задържало кислорода върху хемоглобина.","A leftward shift would keep oxygen on haemoglobin."),
   L("Хематокритът не се променя съществено.","Haematocrit does not change substantially."),
   L("Миоглобинът свързва O₂, не CO₂.","Myoglobin binds O₂, not CO₂.")],
  expl:L("Артерио-венозната разлика расте от ≈ 5 до ≈ 15 mL/dL; при тренирани стига 17.","The arteriovenous difference rises from ≈ 5 to ≈ 15 mL/dL; in trained people it reaches 17.")},
 {q:L("Какво е кислородният дефицит в началото на работата?","What is the oxygen deficit at the start of work?"),
  opts:[L("Кислородът, свързан с миоглобина","The oxygen bound to myoglobin"),L("Кислородът, който остава във венозната кръв","The oxygen that remains in venous blood"),L("Разликата между потребността и реално поетия O₂, докато VO₂ достигне стабилно ниво","The difference between demand and the O₂ actually taken up until VO₂ reaches a steady level"),L("Спадът на PaO₂ в първата минута","The fall in PaO₂ during the first minute")],a:2,lvl:"U",stg:1,
  why:[L("Той е само малка част от покритието на дефицита.","That is only a small part of what covers the deficit."),
   L("Това е венозният резерв, а не дефицитът.","That is the venous reserve, not the deficit."),
   L("Вярно: покрива се от креатинфосфата, гликолизата и запасите O₂; връща се след работата като EPOC.","Correct: it is covered by phosphocreatine, glycolysis and O₂ stores; it is repaid after work as EPOC."),
   L("PaO₂ не спада в началото.","PaO₂ does not fall at the start.")],
  expl:L("VO₂ расте експоненциално с времеконстанта ≈ 30–40 s; при тренирани е по-бързо.","VO₂ rises exponentially with a time constant of ≈ 30–40 s; faster in trained people.")},
 {q:L("Пациент с Hb 8 g/dL върти 100 W. Спрямо здрав човек при същата мощност:","A patient with Hb 8 g/dL cycles at 100 W. Compared with a healthy person at the same power:"),
  opts:[L("Вентилацията е по-ниска","Ventilation is lower"),L("Дебитът е по-висок, а артерио-венозната разлика е по-малка","Output is higher and the arteriovenous difference is smaller"),L("VO₂ е наполовина","VO₂ is halved"),L("Дебитът е същият, а SaO₂ е по-ниска","Output is the same and SaO₂ is lower")],a:1,lvl:"A",stg:7,
  why:[L("Вентилацията е по-висока, защото работата е над прага му.","Ventilation is higher because the work is above his threshold."),
   L("Вярно: всеки литър кръв носи по-малко O₂, затова за същата VO₂ трябва повече литри; резервът се изчерпва рано.","Correct: each litre of blood carries less O₂, so the same VO₂ needs more litres; the reserve runs out early."),
   L("Потребността от O₂ зависи от мощността, не от хемоглобина.","O₂ demand depends on power, not on haemoglobin."),
   L("Сатурацията е нормална; намалено е съдържанието.","Saturation is normal; content is reduced.")],
  expl:L("VO₂max пада почти пропорционално на хемоглобина; 100 W са ≈ 94 % от максимума му.","VO₂max falls almost in proportion to haemoglobin; 100 W is ≈ 94 % of his maximum.")},
 {q:L("Две лица имат еднаква VO₂max. Първото поддържа 80 % от нея цял час, второто едва 55 %. Каква е разликата?","Two people have the same VO₂max. The first sustains 80 % of it for an hour, the second barely 55 %. What differs?"),
  opts:[L("Първото има по-висок лактатен праг: повече митохондрии и капиляри в мускула","The first has a higher lactate threshold: more mitochondria and capillaries in muscle"),L("Първото има повече хемоглобин","The first has more haemoglobin"),L("Второто има по-ниска максимална честота","The second has a lower maximal heart rate"),L("Първото има по-голям жизнен капацитет","The first has a larger vital capacity")],a:0,lvl:"A",stg:6,
  why:[L("Вярно: устойчивата мощност се определя от прага, а той зависи от окислителния капацитет на мускула.","Correct: sustainable power is set by the threshold, which depends on the oxidative capacity of muscle."),
   L("Хемоглобинът определя VO₂max, а тя е еднаква.","Haemoglobin sets VO₂max, which is the same."),
   L("Максималната честота влияе върху VO₂max, която е еднаква.","Maximal rate affects VO₂max, which is the same."),
   L("Белите дробове не ограничават издръжливостта при здрави.","The lungs do not limit endurance in healthy people.")],
  expl:L("Тренировката за издръжливост вдига прага от 50–60 % до 75–85 % от VO₂max.","Endurance training raises the threshold from 50–60 % to 75–85 % of VO₂max.")},
 {q:L("Алпинист на 4000 m има SaO₂ 77 % в покой. Какво става с неговата VO₂max?","A climber at 4000 m has SaO₂ 77 % at rest. What happens to his VO₂max?"),
  opts:[L("Не се променя, защото дебитът компенсира","It does not change because output compensates"),L("Пада наполовина заради алкалозата","It halves because of alkalosis"),L("Пада с около 20 %, защото артериалната кръв носи по-малко O₂","It falls by about 20 % because arterial blood carries less O₂"),L("Расте, защото вентилацията е по-голяма","It rises because ventilation is greater")],a:2,lvl:"A",stg:7,
  why:[L("Максималният дебит не расте; той вече е на границата си.","Maximal output does not rise; it is already at its limit."),
   L("Алкалозата дори леко помага за насищането.","Alkalosis even helps saturation slightly."),
   L("Вярно: CaO₂ пада, а максималният дебит и екстракцията не могат да наваксат.","Correct: CaO₂ falls, and maximal output and extraction cannot make up for it."),
   L("По-голямата вентилация само частично повишава PAO₂.","Greater ventilation raises PAO₂ only partly.")],
  expl:L("Ориентир: над 1500 m VO₂max пада с ≈ 1 % на всеки 100 m.","Rule of thumb: above 1500 m VO₂max falls ≈ 1 % for every 100 m.")},
 {q:L("Спортист за издръжливост има пулс 50/min в покой. Защо?","An endurance athlete has a resting pulse of 50/min. Why?"),
  opts:[L("Има хипотиреоидизъм","He has hypothyroidism"),L("Дебитът му в покой е наполовина","His resting output is halved"),L("Синусовият възел е болен","The sinus node is diseased"),L("Ударният му обем е голям, така че нормалният дебит се постига с по-малко удари","His stroke volume is large, so normal output is reached with fewer beats")],a:3,lvl:"A",stg:3,
  why:[L("Няма данни за това; обяснението е сърдечната адаптация.","Nothing suggests that; the explanation is cardiac adaptation."),
   L("Дебитът в покой е същият, ≈ 5 L/min.","Resting output is the same, ≈ 5 L/min."),
   L("Това е физиологична, не патологична брадикардия.","This is physiological, not pathological bradycardia."),
   L("Вярно: 5 L/min ÷ 100 mL = 50 удара; повишен е и вагусовият тонус.","Correct: 5 L/min ÷ 100 mL = 50 beats; vagal tone is raised too.")],
  expl:L("„Спортно сърце“: ексцентрична хипертрофия, по-голям теледиастолен обем.","'Athlete's heart': eccentric hypertrophy, larger end-diastolic volume.")},
];
const EXP=[
 {q:L("Избери „Нетрениран млад човек“ и задай 100 W. След 3 минути пулсът е:","Choose 'Untrained young adult' and set 100 W. After 3 minutes the heart rate is:"),
  opts:["≈ 75/min","≈ 115/min","≈ 190/min"],a:1,set:{"pre": "untr", "sl": {"W": 100}},
  expl:L("100 W са около половината от максимума му: дебит ≈ 12 L/min, ударен обем на платото 110 mL, пулс ≈ 113.","100 W is about half of his maximum: output ≈ 12 L/min, stroke volume on the 110 mL plateau, heart rate ≈ 113.")},
 {q:L("Задай 200 W на нетренирания и изчакай 5 минути. Какво става с лактата?","Set 200 W for the untrained person and wait 5 minutes. What happens to lactate?"),
  opts:[L("Остава под 2 mmol/L","It stays below 2 mmol/L"),L("Расте над 6 mmol/L","It rises above 6 mmol/L"),L("Пада под нивото в покой","It falls below the resting level")],a:1,set:{"pre": "untr", "sl": {"W": 200}},
  expl:L("200 W са 86 % от VO₂max, а прагът му е на 55 %. Лактатът расте, pH и PaCO₂ падат, вентилацията минава 85 L/min.","200 W is 86 % of VO₂max, and his threshold is at 55 %. Lactate rises, pH and PaCO₂ fall, ventilation passes 85 L/min.")},
 {q:L("Избери „Трениран за издръжливост“ и задай същите 200 W. Лактатът е:","Choose 'Endurance-trained' and set the same 200 W. Lactate is:"),
  opts:[L("Над 6 mmol/L, както при нетренирания","Above 6 mmol/L, as in the untrained person"),L("Под 2 mmol/L: той е под прага си","Below 2 mmol/L: he is under his threshold"),L("Нула","Zero")],a:1,set:{"pre": "athl", "sl": {"W": 200}},
  expl:L("За него 200 W са 54 % от VO₂max при праг 78 %. Пулсът е ≈ 115 вместо 168.","For him 200 W is 54 % of VO₂max with a threshold at 78 %. Heart rate is ≈ 115 instead of 168.")},
 {q:L("Избери „Анемия“ и задай 100 W. Сравни сърдечния дебит със здравия при 100 W (≈ 12 L/min).","Choose 'Anaemia' and set 100 W. Compare cardiac output with the healthy person at 100 W (≈ 12 L/min)."),
  opts:[L("По-нисък","Lower"),L("Същият","The same"),L("Много по-висок, ≈ 20 L/min","Much higher, ≈ 20 L/min")],a:2,set:{"pre": "anem", "sl": {"W": 100}},
  expl:L("Всеки литър кръв носи наполовина кислород, затова за същата VO₂ трябват повече литри. 100 W са почти максимумът му.","Each litre of blood carries half the oxygen, so the same VO₂ needs more litres. 100 W is almost his maximum.")},
 {q:L("Избери „Надморска височина 4000 m“ и остави 0 W. Каква е артериалната сатурация в покой?","Choose 'Altitude 4000 m' and leave 0 W. What is arterial saturation at rest?"),
  opts:["≈ 97 %","≈ 77 %","≈ 50 %"],a:1,set:{"pre": "alt"},
  expl:L("PiO₂ е ≈ 80 mmHg вместо 150. Въпреки хипервентилацията PaO₂ е ≈ 42 mmHg, на стръмната част на кривата.","PiO₂ is ≈ 80 mmHg instead of 150. Despite hyperventilation PaO₂ is ≈ 42 mmHg, on the steep part of the curve.")},
];
const gl=[
 {t:"VO₂max",re:"VO₂max",d:L("Най-голямата кислородна консумация, която човек достига при работа с големи мускулни групи. Нетрениран млад мъж ≈ 45 mL/(kg·min), елитен състезател по издръжливост 70–85.","The highest oxygen uptake a person reaches during work with large muscle groups. Untrained young man ≈ 45 mL/(kg·min), elite endurance athlete 70–85.")},
 {t:L("Принцип на Фик","Fick principle"),re:"принцип[а-я]* на Фик|уравнение[а-я]* на Фик",d:L("VO₂ = сърдечен дебит × артерио-венозна разлика по O₂. Служи и за измерване на дебита.","VO₂ = cardiac output × arteriovenous O₂ difference. Also used to measure cardiac output.")},
 {t:L("Артерио-венозна разлика","Arteriovenous difference"),re:"артерио-венозна[а-я]* разлика",d:L("Разликата в съдържанието на O₂ между артериалната и смесената венозна кръв: ≈ 5 mL/dL в покой, ≈ 15 при максимална работа.","The difference in O₂ content between arterial and mixed venous blood: ≈ 5 mL/dL at rest, ≈ 15 at maximal work.")},
 {t:L("Лактатен праг","Lactate threshold"),re:"лактатни[а-я]* праг|лактатен праг",d:L("Интензивността, над която лактатът в кръвта започва да расте стръмно: 50–60 % от VO₂max при нетренирани, 75–85 % при тренирани.","The intensity above which blood lactate starts to rise steeply: 50–60 % of VO₂max in untrained, 75–85 % in trained people.")},
 {t:L("Вентилаторен праг","Ventilatory threshold"),re:"вентилаторни[а-я]* праг",d:L("Интензивността, над която вентилацията расте по-бързо от VO₂, защото буферирането на H⁺ отделя допълнителен CO₂. Съвпада приблизително с лактатния праг.","The intensity above which ventilation rises faster than VO₂ because buffering of H⁺ releases extra CO₂. It roughly coincides with the lactate threshold.")},
 {t:L("Кислороден дефицит","Oxygen deficit"),re:"кислород[а-я]* дефицит",d:L("Разликата между потребността от O₂ и реално поетия O₂ в началото на работата. Покрива се от креатинфосфата и гликолизата.","The difference between O₂ demand and the O₂ actually taken up at the start of work. It is covered by phosphocreatine and glycolysis.")},
 {t:"EPOC",re:"EPOC",d:L("Повишената кислородна консумация след работа (кислороден дълг): възстановява креатинфосфата, окислява лактата, покрива по-високата температура и катехоламините.","Excess post-exercise oxygen consumption (oxygen debt): it restores phosphocreatine, oxidises lactate and covers the higher temperature and catecholamines.")},
 {t:L("Креатинфосфат","Phosphocreatine"),re:"креатинфосфат[а-я]*",d:L("Макроергичен запас в мускула. Креатинкиназата пренася фосфата му върху АДФ за части от секундата; стига за 8–10 s максимална работа.","A high-energy store in muscle. Creatine kinase transfers its phosphate to ADP within fractions of a second; it lasts 8–10 s of maximal work.")},
 {t:L("Ударен обем","Stroke volume"),re:"ударни[а-я]* обем|ударен обем",d:L("Кръвта, изтласкана от камерата за един удар: ≈ 70 mL в покой, 110–120 при работа у нетрениран, до 200 у трениран.","The blood ejected by the ventricle in one beat: ≈ 70 mL at rest, 110–120 during work in the untrained, up to 200 in the trained.")},
 {t:L("Функционална хиперемия","Functional hyperaemia"),re:"функционална[а-я]* хиперемия",d:L("Увеличеният кръвоток в работещ орган под действие на местни метаболити (аденозин, K⁺, CO₂, H⁺, NO, ниско PO₂).","The increased blood flow in a working organ caused by local metabolites (adenosine, K⁺, CO₂, H⁺, NO, low PO₂).")},
 {t:L("Дихателно обменно отношение","Respiratory exchange ratio"),re:"дихателно[а-я]* обменно отношение|RER",d:L("VCO₂/VO₂, измерено в издишания въздух: 0,7 при мазнини, 1,0 при въглехидрати, над 1,0 при буфериране на млечна киселина.","VCO₂/VO₂ measured in expired air: 0.7 for fat, 1.0 for carbohydrate, above 1.0 when lactic acid is buffered.")},
 {t:"MET",re:"MET",d:L("Метаболитен еквивалент: 3,5 mL O₂/(kg·min), приблизително разходът в покой. Бързото ходене е ≈ 4 MET, бягането ≈ 10.","Metabolic equivalent: 3.5 mL O₂/(kg·min), roughly the resting expenditure. Brisk walking is ≈ 4 MET, running ≈ 10.")},
 {t:L("Ефект на Бор","Bohr effect"),re:"ефект[а-я]* на Бор",d:L("Намаленият афинитет на хемоглобина към O₂ при по-ниско pH и по-високо PCO₂; улеснява разтоварването в работещия мускул.","The reduced affinity of haemoglobin for O₂ at lower pH and higher PCO₂; it eases unloading in working muscle.")},
 {t:L("Спортно сърце","Athlete's heart"),re:"спортно[а-я]* сърце",d:L("Физиологично уголемено сърце на трениран за издръжливост: по-голям теледиастолен и ударен обем, брадикардия в покой.","The physiologically enlarged heart of an endurance-trained person: larger end-diastolic and stroke volume, bradycardia at rest.")},
];
/*GEN:END*/

  function view(main) {
    S.p = M.params0(); S.s = M.init(S.p); S.t = 0; lastW = 0;
    const dot = (c, t) => `<span><i style="background:${c}"></i>${T_(t)}</span>`;
    const cfg = {
      key: ID, h2: L("Физиология на натоварването", "Exercise physiology"),
      lead: L("Човек от 70 kg върти велоергометър. Задай мощността и виж как дишането, сърцето и мускулът покриват кислородната потребност и къде веригата стига границата си. 1 s на екрана = 10 s.", "A 70 kg person pedals a cycle ergometer. Set the power and see how breathing, the heart and muscle meet the oxygen demand, and where the chain reaches its limit. 1 s on screen = 10 s."),
      ch: 300, cw: 640, speed: 10, dtmax: 1, sl: SL.map(o => Object.assign({}, o, { unit: T_(o.unit) })), pre: PRE, exp: EXP, plots, recdt: 3, hmax: 600,
      ev: {
        ramp: { l: T_(L("Стъпаловиден тест", "Incremental test")), f: () => { S.s = M.init(S.p); S.s.ramp = 1; S.t = 0; } },
        rest: { l: T_(L("Почивка / работа", "Rest / work")), f: () => { const s = S.s; if (s.ex) s.ex = 0; else if (s.ramp) { s.ramp = 0; s.rest = 1; } else s.rest = s.rest ? 0 : 1; } }
      },
      init: p => { S.p = full(p); S.s = M.init(S.p); S.t = 0; lastW = S.p.W; return S.s; },
      step(s, p, dt) { S.p = full(p); if (S.p.W !== lastW) { lastW = S.p.W; S.s.ramp = 0; S.s.ex = 0; S.s.rest = 0; } if (!(dt > 0)) return; S.s = M.step(S.s, S.p, dt); S.t = S.s.t; },
      rec: () => { const d = M.derived(S.s, S.p); return [S.s.t, S.s.vo2, d.dem, S.s.la, d.VE, d.HR]; },
      calc: () => null, stats: () => stats(), note: () => note(), draw,
      legend: dot(C.o2, TX.vo2) + dot(C.grey, TX.need) + dot(C.hr, TX.hr) + dot(C.sv, TX.sv) + dot(C.av, TX.av) + dot(C.la, TX.la) + dot(C.ve, TX.ve)
    };
    mkSim(main, cfg);
    const card = main.querySelector(".card");
    if (!(window.SEC3D && SEC3D[ID]) || !card) return;
    const box = document.createElement("div");
    box.innerHTML = typeof wrap3D === "function" ? wrap3D("w3" + ID, innerWidth <= 700 ? Math.min(460, Math.round(innerHeight * 0.62)) : 460) : `<div id="w3${ID}" style="height:460px"></div>`;
    const w3 = box.firstElementChild; card.parentNode.insertBefore(w3, card);
    const get = () => Object.assign({}, S.s, M.derived(S.s, S.p), { p: S.p });
    try { const stop = SEC3D[ID].mount(w3, get); if (typeof stop === "function") (window.__cleanups = window.__cleanups || []).push(stop); } catch (e) { console.error(e); }
  }

  // ---------- ТЕОРИЯ: цел → норма → механизъм → регулация → клиника → запомни ----------
  const li = a => "<ul>" + a.map(x => `<li>${x}</li>`).join("") + "</ul>";
  const book = {
    title: L("Физиология на натоварването", "Exercise physiology"),
    lead: L("При работа мускулът иска до 20 пъти повече кислород. Дишането, сърцето, кръвта и съдовете работят като една верига, а най-слабото звено определя VO₂max.", "During work muscle needs up to 20 times more oxygen. Breathing, the heart, blood and vessels act as one chain, and the weakest link sets VO₂max."),
    adv: L("Guyton & Hall, 14 изд., гл. 85, 21 и 42; Wasserman, Principles of Exercise Testing", "Guyton & Hall, 14th ed., ch. 85, 21 and 42; Wasserman, Principles of Exercise Testing"),
    secs: [
      { h: L("Цел", "Goal"), html: "<p>" + L("Да обясниш как организмът покрива кислородната потребност при работа, какво ограничава VO₂max и защо над лактатния праг работата не е устойчива.", "To explain how the body meets the oxygen demand of work, what limits VO₂max and why work above the lactate threshold is not sustainable.") + "</p>" },
      { h: L("Норма", "Normal values"), html: li([
        L("Покой: VO₂ ≈ 250 mL/min (3,5 mL/(kg·min) = 1 MET), сърдечен дебит 5 L/min, пулс 70, ударен обем 70 mL, a−v разлика 5 mL/dL, вентилация 6–8 L/min.", "Rest: VO₂ ≈ 250 mL/min (3.5 mL/(kg·min) = 1 MET), cardiac output 5 L/min, heart rate 70, stroke volume 70 mL, a−v difference 5 mL/dL, ventilation 6–8 L/min."),
        L("Максимална работа при нетрениран млад мъж: VO₂max ≈ 3 L/min (40–45 mL/(kg·min)), дебит 20–23 L/min, пулс ≈ 190, a−v разлика ≈ 15 mL/dL, вентилация 100–120 L/min.", "Maximal work in an untrained young man: VO₂max ≈ 3 L/min (40–45 mL/(kg·min)), output 20–23 L/min, heart rate ≈ 190, a−v difference ≈ 15 mL/dL, ventilation 100–120 L/min."),
        L("Мускулен кръвоток: от 3–4 до 90 mL/100 g в минута; делът на мускулите от дебита расте от 20 % до 85 %.", "Muscle blood flow: from 3–4 to 90 mL/100 g per minute; the muscle share of output rises from 20 % to 85 %."),
        L("Лактат: ≈ 1 mmol/L в покой, ≈ 2 на прага, 10–15 при максимална работа.", "Lactate: ≈ 1 mmol/L at rest, ≈ 2 at the threshold, 10–15 at maximal work."),
        L("Енергийни системи: фосфагенна 8–10 s, гликолитична 1–2 min, аеробна — докато има гориво.", "Energy systems: phosphagen 8–10 s, glycolytic 1–2 min, aerobic — as long as fuel lasts.")]) },
      { h: L("Механизъм", "Mechanism"), html: li([
        L("<b>Енергия.</b> АТФ в мускула стига за 2–3 секунди. Възстановяват го креатинфосфатът (мигновено), гликолизата (бързо, с лактат) и окислителното фосфорилиране (бавно, но почти неограничено). В началото VO₂ изостава: това е кислородният дефицит.", "<b>Energy.</b> Muscle ATP lasts 2–3 seconds. It is restored by phosphocreatine (instantly), glycolysis (fast, with lactate) and oxidative phosphorylation (slow but almost unlimited). At the start VO₂ lags behind: this is the oxygen deficit."),
        L("<b>Сърце.</b> Сърдечният дебит расте линейно с VO₂, около 6 L/min на литър кислород. Ударният обем стига плато при ≈ 45 % от VO₂max (по-пълно пълнене и по-силно съкращение); нататък расте само честотата.", "<b>Heart.</b> Cardiac output rises linearly with VO₂, about 6 L/min per litre of oxygen. Stroke volume plateaus at ≈ 45 % of VO₂max (fuller filling and stronger contraction); beyond that only the rate rises."),
        L("<b>Кръвоток.</b> Аденозин, K⁺, CO₂, H⁺, NO и ниското PO₂ разширяват артериолите на работещия мускул (функционална хиперемия). Симпатикусът свива съдовете на червата, бъбреците и неработещите мускули. Общото съпротивление пада три пъти.", "<b>Blood flow.</b> Adenosine, K⁺, CO₂, H⁺, NO and low PO₂ dilate the arterioles of working muscle (functional hyperaemia). Sympathetic nerves constrict the vessels of the gut, kidneys and resting muscle. Total resistance falls three-fold."),
        L("<b>Екстракция.</b> Ниското PO₂ в мускула, топлината, CO₂ и H⁺ (ефект на Бор) разтоварват хемоглобина. A−v разликата расте от 5 до 15 mL/dL, а венозната сатурация пада под 30 %.", "<b>Extraction.</b> Low muscle PO₂, heat, CO₂ and H⁺ (the Bohr effect) unload haemoglobin. The a−v difference rises from 5 to 15 mL/dL and venous saturation falls below 30 %."),
        L("<b>Дишане.</b> До прага вентилацията расте пропорционално на VCO₂ и PaCO₂ остава 40 mmHg. Над прага буферирането на H⁺ отделя допълнителен CO₂ и вентилацията расте по-бързо (PaCO₂ пада).", "<b>Breathing.</b> Up to the threshold ventilation rises in proportion to VCO₂ and PaCO₂ stays at 40 mmHg. Above the threshold buffering of H⁺ releases extra CO₂ and ventilation rises faster (PaCO₂ falls)."),
        L("<b>Граница.</b> VO₂max = максимален дебит × максимална a−v разлика. При здрав човек на морско равнище ограничава сърцето, не белите дробове.", "<b>The limit.</b> VO₂max = maximal output × maximal a−v difference. In a healthy person at sea level the heart is the limit, not the lungs.")]) },
      { h: L("Регулация", "Regulation"), html: li([
        L("Централна команда: моторната кора активира едновременно мускулите, дихателния център и симпатикуса, още преди да има метаболитен сигнал.", "Central command: the motor cortex activates the muscles, the respiratory centre and sympathetic outflow together, before any metabolic signal exists."),
        L("Рефлекс от работещия мускул: механо- и метаборецепторите (аферентни влакна III и IV) повишават пулса, налягането и вентилацията.", "The exercise pressor reflex: muscle mechano- and metaboreceptors (group III and IV afferents) raise heart rate, pressure and ventilation."),
        L("Барорефлексът не се изключва, а се пренастройва към по-високо налягане.", "The baroreflex is not switched off; it is reset to a higher pressure."),
        L("В работещия мускул местните метаболити надделяват над симпатиковата вазоконстрикция.", "In working muscle local metabolites override sympathetic vasoconstriction."),
        L("Хормони: адреналинът, глюкагонът и кортизолът растат, инсулинът пада. Мускулът поема глюкоза чрез GLUT4 и без инсулин.", "Hormones: adrenaline, glucagon and cortisol rise, insulin falls. Muscle takes up glucose through GLUT4 even without insulin."),
        L("Топлина: кожният кръвоток и потенето растат. При обезводняване ударният обем пада и пулсът пълзи нагоре.", "Heat: skin blood flow and sweating rise. With dehydration stroke volume falls and heart rate drifts upward.")]) },
      { h: L("Клиника", "Clinical"), html: li([
        L("<b>Сърдечна недостатъчност:</b> ниска VO₂max и ранен праг. VO₂max под 14 mL/(kg·min) е лош прогностичен белег.", "<b>Heart failure:</b> low VO₂max and an early threshold. A VO₂max below 14 mL/(kg·min) is a poor prognostic sign."),
        L("<b>Анемия:</b> по-малко O₂ на литър кръв; по-висок дебит при всяка мощност и ранна умора.", "<b>Anaemia:</b> less O₂ per litre of blood; a higher output at every power and early fatigue."),
        L("<b>Надморска височина:</b> ниско PaO₂ и сатурация; VO₂max пада с ≈ 1 % на всеки 100 m над 1500 m. Аклиматизацията повишава хемоглобина.", "<b>Altitude:</b> low PaO₂ and saturation; VO₂max falls ≈ 1 % for every 100 m above 1500 m. Acclimatisation raises haemoglobin."),
        L("<b>ХОББ:</b> тук ограничава дишането: вентилаторният резерв се изчерпва преди сърдечния.", "<b>COPD:</b> here breathing is the limit: the ventilatory reserve runs out before the cardiac one."),
        L("<b>Кардиопулмонален тест:</b> стъпаловидно натоварване с газов анализ и ЕКГ; дава VO₂max, прага и причината за ограничението.", "<b>Cardiopulmonary exercise testing:</b> incremental loading with gas analysis and ECG; it gives VO₂max, the threshold and the cause of limitation."),
        L("<b>Тренировка за издръжливост:</b> по-голям ударен обем, повече митохондрии и капиляри, по-висок праг; VO₂max расте с 15–20 %.", "<b>Endurance training:</b> a larger stroke volume, more mitochondria and capillaries, a higher threshold; VO₂max rises by 15–20 %.")]) }
    ],
    key: [
      L("VO₂ = сърдечен дебит × a−v разлика (Фик). В покой 5 × 5, при максимум 21 × 15.", "VO₂ = cardiac output × a−v difference (Fick). At rest 5 × 5, at maximum 21 × 15."),
      L("Дебитът расте линейно с VO₂; ударният обем стига плато при ≈ 45 %, нататък расте само пулсът.", "Output rises linearly with VO₂; stroke volume plateaus at ≈ 45 %, beyond that only heart rate rises."),
      L("Мускулите получават до 85 % от дебита; общото съпротивление пада три пъти.", "Muscles receive up to 85 % of the output; total resistance falls three-fold."),
      L("До прага PaCO₂ е 40 mmHg; над прага лактатът и вентилацията растат стръмно.", "Up to the threshold PaCO₂ is 40 mmHg; above it lactate and ventilation rise steeply."),
      L("VO₂max при здрав човек се ограничава от сърцето; тренировката увеличава ударния обем.", "In a healthy person VO₂max is limited by the heart; training increases stroke volume.")
    ]
  };
  L("Физиология на натоварването — PhysioNova", "Exercise physiology — PhysioNova");
  L("Физиология на натоварването: VO₂max, сърдечен дебит, лактатен праг — PhysioNova", "Exercise physiology: VO₂max, cardiac output, lactate threshold — PhysioNova");
  L('3D бели дробове: <a href="https://humanatlas.io/3d-reference-library" target="_blank" rel="noopener">HuBMAP HRA</a>, CC BY 4.0', '3D lungs: <a href="https://humanatlas.io/3d-reference-library" target="_blank" rel="noopener">HuBMAP HRA</a>, CC BY 4.0');
  if (typeof zSection === "function") zSection(ID, { sec: "V", after: "respreg", t: L("Физиология на натоварването: VO₂max, сърдечен дебит, лактатен праг", "Exercise physiology: VO₂max, cardiac output, lactate threshold") });
  zRegister(ID, { name: L("Натоварване", "Exercise"), view, book, tests, exp: EXP, gl, en: EN });
})();
