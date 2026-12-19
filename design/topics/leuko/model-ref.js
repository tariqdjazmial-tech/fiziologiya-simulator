/* leuko — референтен модел: левкоцити и имунен отговор при остра бактериална инфекция.
   Източници: Guyton & Hall 14 изд., гл. 34 (левкоцити, неутрофили, макрофаги, възпаление, гной) и гл. 35 (имунитет, антитела);
   Abbas, Cellular and Molecular Immunology 10 изд., гл. 3 (ролиране → адхезия → диапедеза), гл. 4 (вродени механизми);
   Boron & Boulpaep 3 изд. (треска: PGE2 и преместване на зададената точка в хипоталамуса);
   Dale et al., Blood 1975 (маргинален и циркулиращ пул, демаргинация при кортикостероид);
   Bone et al., Chest 1992 (SIRS); Singer et al., JAMA 2016 (сепсис-3).
   Време: часове. Бактериите са брой в огнището, неутрофилите в кръвта са ×10⁹/L, в тъканта — ×10⁶ клетки.
   Параметри: INO — начален инокулум (log₁₀ бактерии); VIR — вирулентност (капсула: по-бърз растеж, по-трудна фагоцитоза);
              NEU — функция и брой на неутрофилите, % от нормата (неутропения при химиотерапия); ADH — адхезионни молекули
              CD11/CD18, % (LAD-I); AB — антибиотик, % максимална скорост на убиване;
              скрити: IMM — 1 = имунизиран (готови специфични антитела), GC — кортикостероид (0–1). */
(function () {
  "use strict";
  const K = {
    kg: 1.05,        // 1/h: растеж на бактериите (удвояване ≈ 40 min)
    Bmax: 2e9,       // капацитет на огнището
    Km: 2e5,         // бактерии за полумаксимално активиране на макрофагите
    VM: 1.6e5,         // бактерии/h: максимален капацитет на тъканните макрофаги (фиксиран брой клетки)
    KmM: 2e4,      // бактерии за полумаксимално убиване от макрофагите
    kN: 0.12,        // 1/h на 1e6 неутрофила в огнището
    Kd: 4e7,         // насищане на фагоцитозата (бактерии)
    kab: 1.9,        // 1/h: максимална скорост на убиване от антибиотик
    kc: 1.0,         // производство на цитокини (IL-1, TNF, IL-6) от активирани макрофаги
    lc: 0.33,        // 1/h: разпад на цитокините
    Kj: 0.45,        // цитокини за полумаксимална диапедеза
    kj: 0.12,        // 1/h: максимален дял от маргиналния пул, който излиза от съда
    conv: 7,        // ×10⁶ клетки в огнището на 1 (×10⁹/L на час) излезли от кръвта
    Nb0: 4.0,        // ×10⁹/L: неутрофили в кръвта в покой (циркулиращ пул)
    R0: 20,          // ×10⁹/L: резерв в костния мозък
    kr: 2.4, lrR: 0.25,   // освобождаване от мозъка ∝ цитокини; възстановяване на резерва
    lNb: 0.08,       // 1/h: връщане на кръвните неутрофили към изходното ниво
    tN: 9,           // h: живот на неутрофила в тъканта
    Mt0: 1.0,        // тъканни макрофаги в покой (относителни единици)
    Mo0: 0.4, Ly0: 2.0,    // ×10⁹/L: моноцити и лимфоцити в покой
    Tset0: 36.9, dTmax: 2.6, Kt: 0.9, tT: 1.1,   // треска: зададена точка и инерция (h)
    kcrp: 22, tcrp: 19, lagcrp: 7, Kcrp: 1.5,    // CRP: производство, полуживот, закъснение, насищане
    tTh: 64, tThm: 16,     // h: забавяне на Т-хелперите (наивни / памет)
    kA: 0.055, lA: 0.004,  // антитела: образуване и разпад (1/h)
    MAP0: 92, kmap: 26,    // mmHg: средно артериално налягане и спад при висок цитокинен товар
    pus: 0.004,            // mL гной на 1e6 загинали неутрофила
    sep: 2e8               // бактерии, над които има бактериемия
  };
  const cl = (x, a, b) => Math.min(b, Math.max(a, x));

  const M = {
    params0() { return { INO: 5, VIR: 1, NEU: 100, ADH: 100, AB: 0, IMM: 0, GC: 0 }; },

    init(p) {
      const s = {
        t: 0,
        B: Math.pow(10, p.INO),            // бактерии в огнището
        CK: 0,                              // цитокини (IL-1/TNF/IL-6), относителни единици
        Mt: K.Mt0,                          // активност на тъканните макрофаги
        Nb: K.Nb0 * (1 + 0.6 * p.GC),       // ×10⁹/L неутрофили в кръвта (кортикостероид: демаргинация)
        Nt: 0,                              // ×10⁶ неутрофили в огнището
        Nd: 0,                              // ×10⁶ загинали неутрофили (гной)
        R: K.R0,                            // резерв в костния мозък
        bands: 0.02,                        // дял незрели форми (лява позиция)
        Mo: K.Mo0, Ly: K.Ly0,
        Th: 0,                              // активирани Т-хелпери
        Ab: p.IMM ? 1 : 0,                  // специфични антитела (1 = защитно ниво)
        C: 0,                               // комплемент (C3b) по повърхността на бактериите
        Tb: 36.9, CRP: 1, crpDrive: 0,
        Bmaxs: Math.pow(10, p.INO), tClear: -1, tFev: -1, Bpk: Math.pow(10, p.INO), CKpk: 0
      };
      return s;
    },

    step(s, p, dt) {
      const h = Math.min(dt, 0.05), n = Math.max(1, Math.round(dt / h)), d = dt / n;
      for (let i = 0; i < n; i++) step1(s, p, d);
      return s;
    },

    derived(s, p) {
      const WBC = s.Nb + s.Mo + s.Ly;
      const ANC = s.Nb;
      const pus = K.pus * s.Nd;
      const bac = s.B > K.sep ? 1 : 0;
      const MAP = K.MAP0 - K.kmap * (s.CK / (s.CK + 1.6)) * (s.B > K.sep ? 1 : 0.25);
      const sirs = (s.Tb > 38 || s.Tb < 36 ? 1 : 0) + (WBC > 12 || WBC < 4 ? 1 : 0) + (s.CK > 0.8 ? 1 : 0);
      // изход: 0 излекувана, 1 в ход, 2 абсцес, 3 сепсис
      const dx = s.B < 100 ? 0 : (s.B > K.sep && s.CK > 1.2) ? 3 : (pus > 1.5 && s.t > 72) ? 2 : 1;
      const op = cl(0.18 + 0.55 * s.C + 0.95 * s.Ab, 0, 1.6);    // опсонизация (комплемент + антитела)
      return { WBC, ANC, pus, bac, MAP, sirs, dx, op, logB: s.B > 1 ? Math.log10(s.B) : 0,
        bandsP: 100 * s.bands, tClear: s.tClear, Bpk: s.Bpk > 1 ? Math.log10(s.Bpk) : 0, CKpk: s.CKpk };
    }
  };

  function step1(s, p, dt) {
    const vir = p.VIR, neu = p.NEU / 100, adh = p.ADH / 100, gc = p.GC;
    // опсонизация: комплементът се отлага за часове, антителата идват от адаптивния отговор
    const op = cl(0.18 + 0.55 * s.C + 0.95 * s.Ab, 0, 1.6);
    const phag = op / (0.35 + 0.65 * vir);           // капсулата пречи на фагоцитозата
    // --- бактерии ---
    const grow = K.kg * (0.75 + 0.25 * vir) * s.B * (1 - s.B / K.Bmax);
    const sat = s.B / (s.B + K.Kd);
    const killN = K.kN * s.Nt * neu * phag * sat * K.Kd;
    // макрофагите имат фиксиран капацитет: малък инокулум (под ≈ 10⁴) се изчиства без неутрофили, голям им убягва
    const killM = K.VM * s.Mt * phag * s.B / (s.B + K.KmM);
    const killA = K.kab * (p.AB / 100) * s.B;
    s.B = Math.max(0, s.B + dt * (grow - killN - killM - killA));
    if (s.B < 1) s.B = 0;
    if (s.B > s.Bpk) s.Bpk = s.B;
    // --- комплемент и макрофаги ---
    const A = s.B / (s.B + K.Km);                     // активиране от PAMP (TLR)
    s.C += dt * (0.22 * A * (1 - s.C) - 0.05 * s.C);
    s.Mt += dt * (1.1 * A * (2.6 - s.Mt) - 0.25 * (s.Mt - K.Mt0) + 0.09 * (s.Mo - K.Mo0));
    s.Mt = cl(s.Mt, 0.2, 4);
    // --- цитокини (кортикостероидът ги потиска) ---
    const prod = K.kc * A * s.Mt * (1 - 0.75 * gc);
    s.CK = Math.max(0, s.CK + dt * (prod - K.lc * s.CK));
    if (s.CK > s.CKpk) s.CKpk = s.CK;
    // --- костен мозък и кръвни неутрофили ---
    const rel = K.kr * (s.CK / (s.CK + 0.8)) * (s.R / K.R0) * neu;
    s.R += dt * (-rel + K.lrR * (K.R0 - s.R));
    const marg = s.Nb * (0.95 - 0.45 * gc);           // маргинален пул ≈ колкото циркулиращия; стероидът го връща в кръвта
    const trans = K.kj * (s.CK / (s.CK + K.Kj)) * adh * marg * neu * (1 - 0.5 * gc);
    const Nbset = K.Nb0 * neu * (1 + 0.6 * gc);
    s.Nb += dt * (rel - trans - K.lNb * (s.Nb - Nbset));
    s.Nb = Math.max(0.02, s.Nb);
    s.bands += dt * ((Math.min(0.3, 0.26 * rel / K.kr) - s.bands) / 6);
    // --- неутрофили в огнището ---
    const inflow = trans * K.conv;
    const death = s.Nt / K.tN + 0.45 * s.Nt * sat2(s.B);   // умират по-бързо, докато фагоцитират
    s.Nt += dt * (inflow - death);
    s.Nd += dt * death;
    s.Nd *= Math.exp(-dt / 220);                       // гнойта се резорбира за дни
    // --- моноцити и лимфоцити ---
    const cks = s.CK / (s.CK + 1.2);
    s.Mo += dt * ((K.Mo0 * (1 + 1.6 * cks) - s.Mo) / 8);
    s.Ly += dt * ((K.Ly0 * (1 - 0.45 * cks) + 0.45 * s.Th - s.Ly) / 6);
    s.Ly = Math.max(0.2, s.Ly);
    // --- адаптивен отговор (Т-хелпери и антитела) ---
    const tau = p.IMM ? K.tThm : K.tTh;
    s.Th += dt * ((A * 2.2 - s.Th) / tau);
    s.Ab += dt * (K.kA * s.Th * (p.IMM ? 2.4 : 1) - K.lA * s.Ab);
    s.Ab = cl(s.Ab, 0, 3.2);
    // --- треска и остра фаза ---
    const Tset = K.Tset0 + K.dTmax * (s.CK / (s.CK + K.Kt)) * (1 - 0.55 * gc);
    s.Tb += dt * (Tset - s.Tb) / K.tT;
    s.crpDrive += dt * ((s.CK / (s.CK + K.Kcrp) - s.crpDrive) / K.lagcrp);
    s.CRP += dt * (K.kcrp * s.crpDrive - s.CRP / K.tcrp);
    s.CRP = Math.max(0.5, s.CRP);
    // --- маркери на времето ---
    s.t += dt;
    if (s.tClear < 0 && s.B < 100 && s.t > 0.5) s.tClear = s.t;
    if (s.B >= 100) s.tClear = -1;
    if (s.tFev < 0 && s.Tb > 38) s.tFev = s.t;
  }
  function sat2(B) { return B / (B + 1e7); }

  (typeof window !== "undefined" ? window : globalThis).__M = (typeof window !== "undefined" ? window : globalThis).__M || {};
  (typeof window !== "undefined" ? window : globalThis).__M.leuko = M;
})();
