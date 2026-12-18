/* exercise — референтен модел: кислородната транспортна верига при работа на велоергометър.
   Източници: Guyton & Hall 14 изд., гл. 85 (спортна физиология), гл. 21 (мускулен кръвоток и сърдечен дебит при работа), гл. 42 (дишане при работа);
   Wasserman et al., Principles of Exercise Testing; ACSM (уравнение за велоергометър); Åstrand & Rodahl; West, High Altitude Medicine.
   Време: секунди. Човек: 70 kg. VO₂ в L/min, потоци в L/min, налягания в mmHg, съдържание на O₂ в mL/dL.
   Параметри: W — мощност (W); sv — максимален ударен обем (mL); hb — хемоглобин (g/dL); alt — надморска височина (m);
              lt — лактатен праг (% от VO₂max; мярка за окислителния капацитет на мускула); age — възраст (години, само в пресетите). */
(function () {
  "use strict";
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
  (typeof window !== "undefined" ? window : globalThis).__M = Object.assign((typeof window !== "undefined" ? window : globalThis).__M || {}, { exercise: M });
})();
