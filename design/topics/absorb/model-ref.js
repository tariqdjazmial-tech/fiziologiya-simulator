/* absorb — референтен модел: смилане и всмукване на стандартно смесено хранене в тънкото черво.
   Източници: Guyton & Hall 14 изд., гл. 66; Boron & Boulpaep 3 изд., гл. 45; DiMagno 1973 (липаза < 10 % → стеаторея).
   Време: минути след хранене. Количества: грамове (въглехидратите са в глюкозни еквиваленти).
   Хранене: нишесте 80 g, лактоза 20 g, белтък 30 g, мазнини 30 g (≈790 kcal).
   Параметри (% от нормата, 0..100): panc — панкреасни ензими, bile — жлъчни соли, lact — лактаза,
   area — всмукателна повърхност (въси), sglt — активност на SGLT1. */
(function () {
  "use strict";
  const K = {
    S0: 80, L0: 20, P0: 30, F0: 30,          // g в храненето
    ke: 0.0116, kef: 0.0087,                 // изпразване на стомаха, 1/min (t½ 60 min; мазнини 80 min)
    ktr: 0.003,                              // пасаж към колона, 1/min (≈5,5 h среден престой)
    kam: 0.40, kbb: 0.40,                    // α-амилаза; олигозахаридази на четковидната граница, 1/min
    Vl: 0.50, Kl: 1.5,                         // лактаза: g/min, g (най-ниският капацитет от дизахаридазите)
    Vg: 2.5, Kg: 1.2,                          // SGLT1: g/min, g
    kpr: 0.15, kaa: 0.25,                    // протеази; PepT1 + аминокиселинни преносители, 1/min
    klip: 0.25, kup: 0.20, m0: 0.0125,       // липолиза; мицеларно поемане (без жлъчка остава m0), 1/min
    kchy: 0.012,                             // хиломикрони: ентероцит → лимфа, 1/min
    kil: 0.012,                              // дистален илеум → колон, 1/min (закъснение ≈80 min)
    Vf: 0.08, Kf: 2,                         // ферментация в колона: g/min, g (≈40 g за 8 h)
    cH2: 800, wOsm: 17                       // ppm H₂ на g/min ферментация; mL вода на g неферментирал въглехидрат
  };
  const cl = (x, a, b) => Math.min(b, Math.max(a, x));
  const M = {
    K,
    params0: () => ({ panc: 100, bile: 100, lact: 100, area: 100, sglt: 100 }),
    init: () => ({ gS: K.S0, gL: K.L0, gP: K.P0, gF: K.F0, S: 0, M: 0, G: 0, Lc: 0, Gabs: 0, P: 0, A: 0, Aabs: 0, T: 0, Fm: 0, E: 0, Ly: 0, Il: 0, Cf: 0, Cc: 0, Pc: 0, Fc: 0, h2pk: 5, t: 0 }),
    rates(s, p) {
      const panc = cl(p.panc / 100, 0, 1), bile = cl(p.bile / 100, 0, 1), lact = cl(p.lact / 100, 0, 1), area = cl(p.area / 100, 0.05, 1), sglt = cl(p.sglt / 100, 0, 1);
      const amy = 0.3 + 0.7 * panc;                         // слюнчена амилаза + гликоамилаза покриват ≈30 %
      const prot = 0.05 + 0.95 * panc;                      // пепсинът сам дава едри полипептиди
      const lipf = 0.012 + 0.988 * panc;                    // стомашната липаза остава; стеаторея чак при липаза < 10 %
      const emul = 0.5 + 0.5 * bile, mic = K.m0 + (1 - K.m0) * bile;
      return {
        vS: K.kam * amy * s.S, vM: K.kbb * area * s.M,
        vL: K.Vl * lact * area * s.Lc / (K.Kl + s.Lc),
        Jg: K.Vg * area * sglt * s.G / (K.Kg + s.G),
        vP: K.kpr * prot * s.P, Ja: K.kaa * area * s.A,
        vT: K.klip * lipf * emul * s.T, Jf: K.kup * area * mic * s.Fm,
        Jly: K.kchy * s.E, ferm: K.Vf * s.Cf / (K.Kf + s.Cf)
      };
    },
    step(s, p, dt) {
      const n = Math.max(1, Math.ceil(dt / 0.25)), h = dt / n; let x = Object.assign({}, s);
      for (let i = 0; i < n; i++) {
        const r = M.rates(x, p), e1 = K.ke * x.gS, e2 = K.ke * x.gL, e3 = K.ke * x.gP, e4 = K.kef * x.gF;
        const loss = K.ktr * (x.S + x.M + x.G + x.Lc);
        x = {
          gS: x.gS - h * e1, gL: x.gL - h * e2, gP: x.gP - h * e3, gF: x.gF - h * e4,
          S: Math.max(0, x.S + h * (e1 - r.vS - K.ktr * x.S)),
          M: Math.max(0, x.M + h * (r.vS - r.vM - K.ktr * x.M)),
          Lc: Math.max(0, x.Lc + h * (e2 - r.vL - K.ktr * x.Lc)),
          G: Math.max(0, x.G + h * (r.vM + r.vL - r.Jg - K.ktr * x.G)),
          Gabs: x.Gabs + h * r.Jg,
          P: Math.max(0, x.P + h * (e3 - r.vP - K.ktr * x.P)),
          A: Math.max(0, x.A + h * (r.vP - r.Ja - K.ktr * x.A)),
          Aabs: x.Aabs + h * r.Ja,
          T: Math.max(0, x.T + h * (e4 - r.vT - K.ktr * x.T)),
          Fm: Math.max(0, x.Fm + h * (r.vT - r.Jf - K.ktr * x.Fm)),
          E: Math.max(0, x.E + h * (r.Jf - r.Jly)),
          Ly: x.Ly + h * r.Jly,
          Il: Math.max(0, x.Il + h * (loss - K.kil * x.Il)),
          Cf: Math.max(0, x.Cf + h * (K.kil * x.Il - r.ferm)),
          Cc: x.Cc + h * K.kil * x.Il, Pc: x.Pc + h * K.ktr * (x.P + x.A), Fc: x.Fc + h * K.ktr * (x.T + x.Fm),
          h2pk: Math.max(x.h2pk, 5 + K.cH2 * r.ferm), t: x.t + h
        };
      }
      return x;
    },
    derived(s, p) {
      const r = M.rates(s, p), C0 = K.S0 + K.L0;
      return {
        carbAbs: 100 * s.Gabs / C0, protAbs: 100 * s.Aabs / K.P0, fatAbs: 100 * (s.E + s.Ly) / K.F0,
        Ra: r.Jg, Raa: r.Ja, Jf: r.Jf, Jly: r.Jly,
        h2: 5 + K.cH2 * r.ferm,                              // ppm H₂ в издишания въздух
        dH2: s.h2pk - 5,                                     // най-голямото покачване на H₂ над изходното, ppm
        osmW: K.wOsm * s.Cf,                                   // mL вода, задържана осмотично в колона
        fecFat: 100 * s.Fc / K.F0,                           // % от приетите мазнини в изпражненията
        carbLost: 100 * (s.Cc + s.Il) / C0, protLost: 100 * s.Pc / K.P0,
        kcal: 4 * (s.Gabs + s.Aabs) + 9 * (s.E + s.Ly),
        emp: 100 * (1 - (s.gS + s.gL + s.gP + s.gF) / (K.S0 + K.L0 + K.P0 + K.F0)),
        lumC: s.S + s.M + s.G + s.Lc + s.Il, lumP: s.P + s.A, lumF: s.T + s.Fm
      };
    }
  };
  (typeof window !== "undefined" ? window : globalThis).__M = Object.assign((typeof window !== "undefined" ? window : globalThis).__M || {}, { absorb: M });
})();
