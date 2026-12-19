/* cbf — референтен модел: мозъчен кръвоток, ауторегулация и вътречерепно налягане (доктрина на Monro–Kellie).
   Източници: Guyton & Hall 14 изд., гл. 62 (мозъчен кръвоток, ликвор, мозъчна обмяна) и гл. 18 (исхемична реакция на ЦНС, реакция на Cushing);
   Marmarou A. et al., J Neurosurg 1978 (крива налягане–обем, PVI); Ursino & Lodi, J Appl Physiol 1997 (прост модел на ВЧН и ауторегулацията);
   Lassen N.A., Physiol Rev 1959 (ауторегулация); Grubb R.L. et al., Stroke 1974 (CO₂ и мозъчен кръвен обем); Astrup, Siesjö, Symon 1981 (прагове на исхемия).
   Време: минути. Налягания в mmHg, обеми в mL, кръвоток в mL/(100 g·min).
   Параметри: MAP — средно артериално налягане без рефлекса на Cushing; PaCO2, PaO2 — газове в артериалната кръв;
              Vm — обем на обемния процес (хематом, тумор, оток), към който расте лезията; Rout — съпротивление за оттичане на ликвора;
              auto — 1: ауторегулацията работи, 0: съдовете са пасивни (тежка травма); eq — 1: започни от установено състояние (за пресетите). */
(function () {
  "use strict";
  const K = {
    P0: 10,                       // mmHg: нормално ВЧН (легнал човек)
    PVI: 25,                      // mL: обем, който вдига ВЧН десет пъти (Marmarou)
    If: 0.35,                     // mL/min: образуване на ликвор (≈ 500 mL/ден)
    Rn: 8,                        // mmHg·min/mL: нормално съпротивление за оттичане
    Pss: 7.2,                     // mmHg: налягане в горния сагитален синус (P0 − If·Rn)
    Vcsf0: 150, Vcmin: 80,        // mL: ликвор в норма и остатъкът, който не може да се измести
    Va0: 25, Vv0: 70, Vvmin: 45,  // mL: артериален (реактивен) и венозен кръвен обем; венозният се притиска до Vvmin
    CPPn: 83, CBFn: 50,           // норма: 93 − 10 mmHg; 50 mL/(100 g·min)
    gmin: 0.55, gmax: 1.75,       // граници на проводимостта на съдовете (спрямо нормата): максимално свиване и разширение
    gpas: 1.15,                   // проводимост при отпаднала ауторегулация (съдова парализа)
    tg: 0.25,                     // min: бързина на ауторегулацията (≈ 15 s)
    rate: 1, evac: 20,            // mL/min: нарастване на лезията и евакуация
    Gc: 3, tc: 0.5, cmax: 70,     // рефлекс на Cushing: усилване, време, таван на покачването (mmHg)
    hb: 15, P50: 26.8, nH: 2.7,   // кислород
    CMR: 3.3, Emax: 0.8           // mL O₂/(100 g·min): мозъчна консумация; максимална екстракция
  };
  const cl = (x, a, b) => Math.min(b, Math.max(a, x));
  const fCO2 = c => cl(1 + 0.03 * (c - 40), 0.45, 2.2);                           // ≈ 3 % на 1 mmHg (20–80 mmHg)
  const fO2 = o => 1 + Math.pow(Math.max(0, 50 - o) / 20, 1.3);                   // хипоксията разширява под ≈ 50 mmHg
  const sat = o => 1 / (1 + Math.pow(K.P50 / Math.max(1, o), K.nH));
  const Vv = icp => (icp >= K.P0 ? K.Vvmin + (K.Vv0 - K.Vvmin) * Math.exp(-(icp - K.P0) / 15) : K.Vv0 + 0.4 * (K.P0 - icp));
  // ВЧН от обемите (Monro–Kellie): P = P0·10^(ΔV/PVI). Кръвният обем сам зависи от ВЧН (вените се притискат), затова се решава с бисекция.
  function icpOf(s, p) {
    const map = p.MAP + s.dMAP, base = (s.Vcsf - K.Vcsf0) + s.Vmass - K.Va0 - K.Vv0;
    const f = x => K.P0 * Math.pow(10, (base + Vv(x) + K.Va0 * Math.sqrt(s.g) * cl((map - x) / 20, 0, 1)) / K.PVI) - x;
    let lo = 0, hi = 400; for (let i = 0; i < 40; i++) { const m = (lo + hi) / 2; if (f(m) > 0) lo = m; else hi = m; }
    return (lo + hi) / 2;
  }
  const M = {
    K,
    params0: () => ({ MAP: 93, PaCO2: 40, PaO2: 95, Vm: 0, Rout: 8, auto: 1 }),
    // eq: 1 → пресетът започва в установено състояние (лезията вече е с обем Vm, ликворът се е преразпределил)
    init(p) { p = p || M.params0(); const s = { Vcsf: K.Vcsf0, Vmass: 0, g: 1, dMAP: 0, t: 0 };
      if (p.eq) { s.Vmass = p.Vm; s.Vcsf = Math.max(K.Vcmin, K.Vcsf0 - p.Vm); M.step(s, p, 240); s.t = 0; }
      return s; },
    step(s, p, dt) {
      const n = Math.max(1, Math.ceil(dt / 0.01)), h = dt / n;
      for (let i = 0; i < n; i++) {
        const icp = icpOf(s, p), cpp = Math.max(0, p.MAP + s.dMAP - icp);
        const dv = p.Vm - s.Vmass; s.Vmass += cl(dv, -K.evac * h, K.rate * h);
        const out = Math.max(0, icp - K.Pss) / p.Rout; let dc = K.If - out;
        if (s.Vcsf <= K.Vcmin && dc < 0) dc = 0;                                  // няма повече ликвор за изместване
        s.Vcsf = Math.max(K.Vcmin, s.Vcsf + dc * h);
        const gt = p.auto ? cl(fCO2(p.PaCO2) * fO2(p.PaO2) * K.CPPn / Math.max(1, cpp), K.gmin, K.gmax) : K.gpas;
        s.g += (gt - s.g) * (1 - Math.exp(-h / K.tg));
        const ct = Math.min(K.cmax, K.Gc * Math.max(0, 50 - cpp) * cl((icp - 15) / 15, 0, 1));                  // исхемия на ствола при високо ВЧН
        s.dMAP += (ct - s.dMAP) * (1 - Math.exp(-h / K.tc));
        s.t += h;
      }
      return s;
    },
    derived(s, p) {
      const ICP = icpOf(s, p), MAPa = p.MAP + s.dMAP, CPP = Math.max(0, MAPa - ICP);
      const fc = fCO2(p.PaCO2), fo = fO2(p.PaO2);
      const brk = 0.012 * Math.max(0, CPP - 160);                                 // пробив: налягането разтяга съдовете насила
      const CBF = K.CBFn * (s.g + brk) * CPP / K.CPPn;
      const Va = K.Va0 * Math.sqrt(s.g) * cl(CPP / 20, 0, 1), Vven = Vv(ICP);
      const SaO2 = sat(p.PaO2), CaO2 = 1.34 * K.hb * SaO2 + 0.003 * p.PaO2, DO2 = CBF * CaO2 / 100;
      const CMRO2 = Math.min(K.CMR, K.Emax * DO2), OEF = DO2 > 0 ? CMRO2 / DO2 : K.Emax;
      const C = K.PVI / (Math.LN10 * ICP), qa = s.Vcsf <= K.Vcmin + 1e-6 ? Math.min(K.If, Math.max(0, ICP - K.Pss) / p.Rout) : Math.max(0, ICP - K.Pss) / p.Rout;
      const st = CPP < 15 ? 4 : ICP > 40 ? 3 : ICP > 20 ? 2 : s.Vmass > 5 || p.Rout > 12 ? 1 : 0;
      const isch = CBF < 10 ? 3 : CBF < 20 ? 2 : CBF < 35 ? 1 : 0;
      return {
        ICP, MAPa, CPP, CBF, r: Math.pow(s.g + brk, 0.25), CVR: CBF > 0.5 ? CPP / CBF : 99,
        Vblood: Va + Vven, Va, Vven, dV: (s.Vcsf - K.Vcsf0) + s.Vmass + Va + Vven - K.Va0 - K.Vv0,
        C, amp: 1 / C, qf: K.If, qa, vent: s.Vcsf / K.Vcsf0, vfill: (s.Vcsf - K.Vcmin) / (K.Vcsf0 - K.Vcmin), shift: cl(0.11 * s.Vmass, 0, 16),
        SaO2: 100 * SaO2, CaO2, DO2, CMRO2, OEF: 100 * OEF, SjvO2: 100 * SaO2 * (1 - OEF),
        HR: cl(72 + 0.8 * Math.max(0, 93 - p.MAP) - 0.5 * s.dMAP, 36, 150),
        fCO2: fc, fO2: fo, lla: ICP + K.CPPn * fc * fo / K.gmax, ula: ICP + K.CPPn * fc * fo / K.gmin,
        st, isch, cush: s.dMAP > 5 ? 1 : 0
      };
    }
  };
  if (typeof window !== "undefined") (window.__M = window.__M || {}).cbf = M;
  if (typeof module !== "undefined") module.exports = M;
})();
