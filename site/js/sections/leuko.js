/* ===== leuko: Левкоцити и имунен отговор (нова тема) =====
   Спецификация: design/topics/leuko/spec.json. Източници: Guyton & Hall гл. 34 и 35; Abbas гл. 3–4; Boron & Boulpaep гл. 59; Dale 1975; Singer 2016.
   Модел: остра бактериална инфекция в подкожно огнище — растеж на бактериите, макрофаги и цитокини, излизане на неутрофилите от съда,
   фагоцитоза, треска и CRP, адаптивен отговор; изход оздравяване / абсцес / сепсис. Време в часове.
   Моделът е копие на model-ref.js. */
(function () {
  "use strict";
  const ID = "leuko";
  // ---------- МОДЕЛ (чист JS; тест: node design/tools/spec-test.mjs leuko) ----------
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
  (window.__M = window.__M || {})[ID] = M;
  if (typeof zRegister !== "function") return;                           // в Node спираме тук
  const T_ = x => (window.T ? window.T(x) : x), EN = (window.__EN = window.__EN || {}), L = (bg, en) => { if (en) EN[bg] = en; return bg; };
  const f = (v, d) => (Number.isFinite(v) ? (typeof fmt === "function" ? fmt(v, d) : v.toFixed(d)) : "—").replace("-", "−");
  const C = { bac: "#e8590c", neu: "#e0a0b4", lym: "#6f8fe8", mon: "#a98cd8", eos: "#ef7d7d", bas: "#8a7ae0", mac: "#c98bb0", ck: "#ff8787", pus: "#d9c7b8", vess: "#c8102e", warn: "#e8590c", ok: "#4dabf7" };

  // ---------- СЪСТОЯНИЕ: единственият източник за 3D и 2D ----------
  const S = (window.__S = window.__S || {})[ID] = { p: M.params0(), s: null, t: 0 };
  S.s = M.init(S.p);
  const PRE = {
    norm: { n: L("Локална инфекция (здрав)", "Local infection (healthy)"), set: {}, info: L("10⁵ стафилококи в подкожно огнище у здрав човек. Макрофагът вдига тревога, неутрофилите излизат за часове, бактериите стигат връх 10^6,7 на шестия час и огнището е изчистено за ≈ 19 h. Остава малко гной, CRP е на върха си на второто денонощие.", "10⁵ staphylococci in a subcutaneous focus in a healthy person. The macrophage raises the alarm, neutrophils arrive within hours, bacteria peak at 10^6.7 by hour six and the focus is cleared in ≈ 19 h. A little pus is left and CRP peaks on the second day.") },
    neutro: { n: L("Неутропения след химиотерапия", "Neutropenia after chemotherapy"), set: { NEU: 2 }, info: L("Неутрофилите са 2 % от нормата (ANC под 0,5·10⁹/L). Макрофагите сами не стигат: бактериите растат до 10^9,3, гной почти няма, а цитокините водят до сепсис. Затова при фебрилна неутропения антибиотикът се дава веднага.", "Neutrophils are 2 % of normal (ANC below 0.5·10⁹/L). Macrophages alone are not enough: bacteria grow to 10^9.3, there is almost no pus, and cytokines lead to sepsis. That is why febrile neutropenia is treated with antibiotics at once.") },
    lad: { n: L("Дефект в адхезията (LAD-I)", "Adhesion defect (LAD-I)"), set: { ADH: 4 }, info: L("β₂-интегрините CD11/CD18 са под 5 %. Клетките се търкалят по стената, но не спират и не излизат: в кръвта над 20·10⁹/L левкоцити, а в огнището — нито една клетка и никаква гной. Раните заздравяват бавно.", "The β₂-integrins CD11/CD18 are below 5 %. The cells roll along the wall but never stop or exit: over 20·10⁹/L leukocytes in the blood, not a single cell in the focus and no pus at all. Wounds heal slowly.") },
    sepsis: { n: L("Тежка инфекция и сепсис", "Severe infection and sepsis"), set: { INO: 7, VIR: 2.4 }, info: L("10⁷ капсулирани бактерии: фагоцитозата е затруднена, огнището се пълни и бактериите преливат в кръвта. Цитокините разширяват съдовете навсякъде — средното артериално налягане пада към 70 mmHg и трите критерия за SIRS са изпълнени.", "10⁷ encapsulated bacteria: phagocytosis is hindered, the focus fills up and bacteria spill into the blood. Cytokines dilate vessels everywhere — mean arterial pressure falls towards 70 mmHg and all three SIRS criteria are met.") },
    abx: { n: L("Тежка инфекция с антибиотик", "Severe infection with antibiotic"), set: { INO: 7, VIR: 2.4, AB: 70 }, info: L("Същата тежка инфекция, но с антибиотик на 70 % от максималната скорост на убиване. Той не зависи от фагоцитите: бактериите падат, цитокините спадат, налягането се връща към 92 mmHg и огнището е изчистено за ≈ 18 h.", "The same severe infection, but with an antibiotic at 70 % of maximal killing. It does not depend on phagocytes: bacteria fall, cytokines subside, pressure returns towards 92 mmHg and the focus is cleared in ≈ 18 h.") }
  };
  const KEYS = ["INO", "VIR", "NEU", "ADH", "AB", "IMM", "GC"];
  const full = p => { const o = Object.assign(M.params0(), (PRE[p.pre] || {}).set || {}); KEYS.forEach(k => { if (p[k] != null) o[k] = p[k]; }); return o; };

  // ---------- ИЗГЛЕД ----------
  const SL = [
    { k: "INO", label: L("Инокулум", "Inoculum"), min: 2, max: 8, step: 0.5, value: 5, unit: "log₁₀", hint: L("брой бактерии в началото", "number of bacteria at the start") },
    { k: "VIR", label: L("Вирулентност", "Virulence"), min: 0.5, max: 3, step: 0.1, value: 1, unit: "×", hint: L("капсула и токсини: по-трудна фагоцитоза", "capsule and toxins: harder phagocytosis") },
    { k: "NEU", label: L("Неутрофили", "Neutrophils"), min: 0, max: 150, step: 5, value: 100, unit: "%", hint: L("брой и функция спрямо нормата", "number and function relative to normal") },
    { k: "ADH", label: L("Адхезия CD11/CD18", "Adhesion CD11/CD18"), min: 0, max: 100, step: 2, value: 100, unit: "%", hint: L("при LAD-I под 5 %", "below 5 % in LAD-I") },
    { k: "AB", label: L("Антибиотик", "Antibiotic"), min: 0, max: 100, step: 5, value: 0, unit: "%", hint: L("дял от максималната скорост на убиване", "fraction of maximal killing rate") }
  ];
  const TX = {
    foc: L("Огнище в тъканта", "Focus in the tissue"), bl: L("Кръвна картина", "Blood count"),
    th: L("време, h", "time, h"), log: L("бактерии, log₁₀", "bacteria, log₁₀"), cells: L("×10⁹/L", "×10⁹/L"),
    bac: L("бактерии", "bacteria"), neu: L("неутрофили", "neutrophils"), lym: L("лимфоцити", "lymphocytes"), mon: L("моноцити", "monocytes"),
    pus: L("гной", "pus"), temp: L("Температура", "Temperature"), crp: "CRP", wbc: L("Левкоцити", "Leukocytes"), band: L("пръчкоядрени", "bands"),
    dx: [L("огнището е изчистено", "focus cleared"), L("инфекцията е в ход", "infection in progress"), L("абсцес", "abscess"), L("сепсис", "sepsis")],
    mac: L("макрофаг", "macrophage"), ck: L("цитокини", "cytokines"), nof: L("в огнището", "in the focus")
  };
  // ---------- информационна графика: огнището вляво, кръвта вдясно ----------
  function draw(g) {
    const s = S.s, P = S.p, d = M.derived(s, P), W0 = "rgba(255,255,255,";
    g.fillStyle = "#16181c"; g.fillRect(0, 0, 640, 300); g.textBaseline = "alphabetic"; g.textAlign = "left"; g.lineJoin = "round"; g.lineCap = "round";
    g.font = "600 12px Commissioner, sans-serif"; g.fillStyle = W0 + ".85)"; g.fillText(T_(TX.foc), 14, 18);
    g.fillText(T_(TX.bl), 362, 18);
    g.fillStyle = W0 + ".14)"; g.fillRect(346, 14, 1, 272);
    // --- огнището: съд отгоре, тъкан отдолу ---
    const x0 = 16, x1 = 330, yv = 56, hv = 34 + 10 * Math.min(1, s.CK);     // венулата се разширява с цитокините
    g.fillStyle = "rgba(200,16,46,.16)"; g.fillRect(x0, yv, x1 - x0, hv);
    g.strokeStyle = "rgba(200,16,46,.55)"; g.lineWidth = 2; g.beginPath(); g.moveTo(x0, yv); g.lineTo(x1, yv); g.moveTo(x0, yv + hv); g.lineTo(x1, yv + hv); g.stroke();
    g.font = "10.5px Commissioner, sans-serif"; g.fillStyle = W0 + ".5)"; g.fillText(T_(L("посткапилярна венула", "postcapillary venule")), x0 + 4, yv - 5);
    // неутрофили в съда: част се търкалят по долната стена (адхезия ∝ ADH)
    const nin = Math.max(2, Math.min(14, Math.round(s.Nb * 1.1))), roll = Math.round(nin * Math.min(1, P.ADH / 100) * Math.min(1, s.CK / 0.4));
    for (let i = 0; i < nin; i++) {
      const rolling = i < roll, x = x0 + 14 + ((i * 97 + (rolling ? 0 : 41)) % (x1 - x0 - 28));
      const y = rolling ? yv + hv - 6 : yv + 9 + ((i * 53) % Math.max(6, hv - 20));
      g.fillStyle = C.neu; g.beginPath(); g.arc(x, y, rolling ? 5.4 : 4.6, 0, 6.3); g.fill();
      if (rolling) { g.strokeStyle = "rgba(255,255,255,.5)"; g.lineWidth = 1; g.beginPath(); g.arc(x, y, 6.6, 0.2, 2.9); g.stroke(); }
    }
    // тъкан: бактерии, неутрофили, макрофаг, гной
    const ty = yv + hv + 8, th = 300 - ty - 26;
    g.fillStyle = "rgba(201,139,176,.07)"; g.fillRect(x0, ty, x1 - x0, th);
    const nb = Math.round(Math.max(0, Math.min(9, d.logB)) * 7), seed = (i, m) => ((i * 9301 + 49297) % m);
    g.fillStyle = C.bac;
    for (let i = 0; i < nb; i++) { const x = x0 + 12 + seed(i + 3, x1 - x0 - 24), y = ty + 10 + seed(i * 7 + 11, th - 20);
      g.save(); g.translate(x, y); g.rotate(((i * 37) % 180) / 57.3); g.fillRect(-3.4, -1.3, 6.8, 2.6); g.restore(); }
    const nt = Math.round(Math.min(26, s.Nt / 2.2));
    for (let i = 0; i < nt; i++) { const x = x0 + 18 + seed(i * 13 + 5, x1 - x0 - 36), y = ty + 12 + seed(i * 19 + 2, th - 24);
      g.fillStyle = C.neu; g.beginPath(); g.arc(x, y, 5, 0, 6.3); g.fill(); }
    // макрофаг: по-голям, активността му расте с Mt
    const mr = 8 + 3.2 * Math.min(2.6, s.Mt);
    g.fillStyle = C.mac; g.beginPath(); g.arc(x0 + 46, ty + th - 24, mr, 0, 6.3); g.fill();
    g.fillStyle = W0 + ".55)"; g.font = "10.5px Commissioner, sans-serif"; g.textAlign = "center"; g.fillText(T_(TX.mac), x0 + 46, ty + th - 24 + mr + 12); g.textAlign = "left";
    if (d.pus > 0.02) { const pr = Math.min(26, 7 * Math.sqrt(d.pus));
      g.fillStyle = "rgba(217,199,184,.55)"; g.beginPath(); g.arc(x1 - 52, ty + th - 30, pr, 0, 6.3); g.fill();
      g.fillStyle = W0 + ".6)"; g.font = "10.5px Commissioner, sans-serif"; g.textAlign = "center"; g.fillText(T_(TX.pus) + " " + f(d.pus, 2) + " mL", x1 - 52, ty + th - 30 + pr + 12); g.textAlign = "left"; }
    // --- кръвната картина вдясно: стълбчета по видове ---
    const bx = 366, bw = 240, by0 = 40, bh = 16;
    const rows = [[TX.neu, s.Nb, C.neu], [TX.lym, s.Ly, C.lym], [TX.mon, s.Mo, C.mon]];
    const mx = Math.max(12, s.Nb + s.Ly + s.Mo);
    rows.forEach(([lbl, v, col], i) => {
      const y = by0 + i * 30;
      g.font = "11px Commissioner, sans-serif"; g.fillStyle = W0 + ".62)"; g.fillText(T_(lbl), bx, y - 3);
      g.fillStyle = W0 + ".08)"; g.fillRect(bx, y, bw, bh);
      g.fillStyle = col; g.fillRect(bx, y, Math.max(2, bw * Math.min(1, v / mx)), bh);
      g.font = "600 11.5px Commissioner, sans-serif"; g.fillStyle = W0 + ".9)"; g.textAlign = "right"; g.fillText(f(v, 1), bx + bw, y - 3); g.textAlign = "left";
    });
    // изместване вляво
    const yb = by0 + 94;
    g.font = "11px Commissioner, sans-serif"; g.fillStyle = W0 + ".62)"; g.fillText(T_(TX.band), bx, yb - 3);
    g.fillStyle = W0 + ".08)"; g.fillRect(bx, yb, bw, 9);
    g.fillStyle = d.bandsP > 10 ? C.warn : C.neu; g.fillRect(bx, yb, Math.max(2, bw * Math.min(1, d.bandsP / 30)), 9);
    g.textAlign = "right"; g.font = "600 11.5px Commissioner, sans-serif"; g.fillStyle = W0 + ".9)"; g.fillText(f(d.bandsP, 0) + " %", bx + bw, yb - 3); g.textAlign = "left";
    // ключови стойности
    const kv = [[TX.wbc, f(d.WBC, 1) + " ×10⁹/L", d.WBC > 11 || d.WBC < 4 ? C.warn : null],
      [TX.temp, f(s.Tb, 1) + " °C", s.Tb > 38 ? C.warn : null],
      [TX.crp, f(s.CRP, 0) + " mg/L", s.CRP > 100 ? C.warn : null],
      ["MAP", f(d.MAP, 0) + " mmHg", d.MAP < 80 ? C.warn : null]];
    kv.forEach((r, i) => { const y = 170 + i * 23;
      g.font = "11.5px Commissioner, sans-serif"; g.fillStyle = W0 + ".6)"; g.fillText(T_(r[0]), bx, y);
      g.font = "600 13.5px Commissioner, sans-serif"; g.fillStyle = r[2] || W0 + ".92)"; g.textAlign = "right"; g.fillText(r[1], bx + bw, y); g.textAlign = "left"; });
    g.font = "600 12px Commissioner, sans-serif"; g.fillStyle = d.dx === 0 ? C.ok : d.dx === 1 ? W0 + ".8)" : C.warn;
    g.fillText(T_(TX.dx[d.dx]) + "  ·  " + f(s.t, 0) + " h", bx, 288);
    g.font = "11px Commissioner, sans-serif"; g.fillStyle = W0 + ".62)";
    g.fillText(T_(L("бактерии", "bacteria")) + " 10^" + f(d.logB, 1) + "  ·  " + T_(TX.neu) + " " + T_(TX.nof) + " " + f(s.Nt, 0) + "·10⁶", 16, 288);
  }
  function stats() {
    const s = S.s, P = S.p, d = M.derived(s, P);
    const a = [[L("Бактерии в огнището", "Bacteria in the focus"), "10^" + f(d.logB, 1)],
      [L("Левкоцити (WBC)", "Leukocytes (WBC)"), f(d.WBC, 1) + " ×10⁹/L"],
      [L("Неутрофили в кръвта (ANC)", "Blood neutrophils (ANC)"), f(d.ANC, 2) + " ×10⁹/L"],
      [L("Пръчкоядрени", "Band forms"), f(d.bandsP, 0) + " %"],
      [L("Лимфоцити", "Lymphocytes"), f(s.Ly, 1) + " ×10⁹/L"], [L("Моноцити", "Monocytes"), f(s.Mo, 2) + " ×10⁹/L"],
      [L("Неутрофили в огнището", "Neutrophils in the focus"), f(s.Nt, 0) + " ×10⁶"],
      [L("Гной", "Pus"), f(d.pus, 2) + " mL"],
      [L("Цитокини", "Cytokines"), f(s.CK, 2)], [L("Опсонизация", "Opsonisation"), "× " + f(d.op, 2)],
      [L("Температура", "Temperature"), f(s.Tb, 1) + " °C"], ["CRP", f(s.CRP, 0) + " mg/L"],
      [L("Антитела", "Antibodies"), f(s.Ab, 2)], ["MAP", f(d.MAP, 0) + " mmHg"],
      [L("Изчистено на", "Cleared at"), s.tClear > 0 ? f(s.tClear, 1) + " h" : "—"]];
    return a.map(x => [T_(x[0]), x[1]]);
  }
  function note() {
    const s = S.s, P = S.p, d = M.derived(s, P);
    if (d.dx === 3) return T_(L("Сепсис: бактериите са 10^" + f(d.logB, 1) + " и преливат в кръвта. Цитокините (" + f(s.CK, 1) + ") разширяват съдовете навсякъде и MAP е " + f(d.MAP, 0) + " mmHg. Нужни са антибиотик, течности и вазопресори — всеки час закъснение влошава изхода.", "Sepsis: bacteria are 10^" + f(d.logB, 1) + " and are spilling into the blood. Cytokines (" + f(s.CK, 1) + ") dilate vessels everywhere and MAP is " + f(d.MAP, 0) + " mmHg. Antibiotics, fluids and vasopressors are needed — every hour of delay worsens the outcome."));
    if (P.NEU < 20) return T_(L("Неутропения: ANC е " + f(d.ANC, 2) + "·10⁹/L. Макрофагите убиват бавно и сами не стигат; гной почти няма (" + f(d.pus, 2) + " mL), защото гнойта са загинали неутрофили. Треската може да е единственият знак.", "Neutropenia: ANC is " + f(d.ANC, 2) + "·10⁹/L. Macrophages kill slowly and are not enough on their own; there is almost no pus (" + f(d.pus, 2) + " mL), because pus is dead neutrophils. Fever may be the only sign."));
    if (P.ADH < 20) return T_(L("Дефект в адхезията: левкоцитите в кръвта са " + f(d.WBC, 1) + "·10⁹/L, а в огнището има " + f(s.Nt, 0) + "·10⁶ клетки. Без β₂-интегрини клетките се търкалят, но не спират по ендотела и не излизат — класическата картина на LAD-I.", "Adhesion defect: blood leukocytes are " + f(d.WBC, 1) + "·10⁹/L while the focus holds " + f(s.Nt, 0) + "·10⁶ cells. Without β₂-integrins the cells roll but never stop on the endothelium or exit — the classic picture of LAD-I."));
    if (P.GC > 0.5) return T_(L("Кортикостероид: температурата е само " + f(s.Tb, 1) + " °C, а левкоцитите в кръвта са " + f(d.WBC, 1) + "·10⁹/L (демаргинация). Цитокините и диапедезата са потиснати — инфекцията расте тихо.", "Corticosteroid: the temperature is only " + f(s.Tb, 1) + " °C while blood leukocytes are " + f(d.WBC, 1) + "·10⁹/L (demargination). Cytokines and diapedesis are suppressed — the infection grows silently."));
    if (d.dx === 0 && s.t > 1) return T_(L("Огнището е изчистено на " + f(s.tClear, 1) + " h. Върхът беше 10^" + f(d.Bpk, 1) + " бактерии. Остава " + f(d.pus, 2) + " mL гной, която се резорбира за дни; CRP пада с полуживот ≈ 19 h, а антителата (" + f(s.Ab, 2) + ") остават за следващата среща.", "The focus was cleared at " + f(s.tClear, 1) + " h. The peak was 10^" + f(d.Bpk, 1) + " bacteria. " + f(d.pus, 2) + " mL of pus remains and is resorbed over days; CRP falls with a half-life of ≈ 19 h, and the antibodies (" + f(s.Ab, 2) + ") stay for the next encounter."));
    if (s.CK > 0.5 && s.Nt > 5) return T_(L("Отговорът тече: " + f(s.Nt, 0) + "·10⁶ неутрофила са в огнището, бактериите са 10^" + f(d.logB, 1) + ". Костният мозък пуска резерва си — " + f(d.bandsP, 0) + " % пръчкоядрени в кръвта. Температурата е " + f(s.Tb, 1) + " °C.", "The response is under way: " + f(s.Nt, 0) + "·10⁶ neutrophils are in the focus and bacteria are 10^" + f(d.logB, 1) + ". The marrow releases its reserve — " + f(d.bandsP, 0) + " % bands in the blood. The temperature is " + f(s.Tb, 1) + " °C."));
    return T_(L("Първите часове: макрофагите разпознават бактериите и отделят цитокини (" + f(s.CK, 2) + "). Комплементът се отлага по бактериите и ги опсонизира (× " + f(d.op, 2) + "). Неутрофилите още пътуват — в огнището са " + f(s.Nt, 0) + "·10⁶.", "The first hours: macrophages recognise the bacteria and release cytokines (" + f(s.CK, 2) + "). Complement deposits on the bacteria and opsonises them (× " + f(d.op, 2) + "). The neutrophils are still on their way — " + f(s.Nt, 0) + "·10⁶ are in the focus."));
  }
  const tw = h => { const b = h.length ? h[h.length - 1][0] : 0; return [Math.max(0, b - 24), Math.max(24, b)]; };
  const plots = [
    { f: (p, R, h) => { const x = h.map(a => a[0]), tx = tw(h);
      return { xmin: tx[0], xmax: tx[1], ymin: 0, ymax: 10, xlabel: T_(TX.th), ylabel: T_(TX.log), series: [{ x, y: h.map(a => a[1]), color: C.bac, width: 2.4 }] }; } },
    { f: (p, R, h) => { const x = h.map(a => a[0]), tx = tw(h), hi = Math.max(14, ...h.map(a => a[2]));
      return { xmin: tx[0], xmax: tx[1], ymin: 0, ymax: hi * 1.15, xlabel: T_(TX.th), ylabel: T_(TX.cells), series: [{ x, y: h.map(a => a[2]), color: C.neu, width: 2.4 }, { x, y: h.map(a => a[3]), color: C.lym, width: 2 }] }; } }
  ];

  /*GEN:BEGIN*/
const tests=[
 {q:L("Кой левкоцит е най-многоброен в кръвта на възрастен?","Which leukocyte is the most numerous in adult blood?"),
  opts:[L("Моноцит","Monocyte"),L("Еозинофил","Eosinophil"),L("Неутрофил","Neutrophil"),L("Лимфоцит","Lymphocyte")],a:2,lvl:"R",stg:1,
  why:[L("Моноцитите са 2–8 %.","Monocytes are 2–8 %."),
   L("Еозинофилите са 1–4 %.","Eosinophils are 1–4 %."),
   L("Вярно: 50–70 % от левкоцитите.","Correct: 50–70 % of leukocytes."),
   L("Лимфоцитите са 20–40 % — втори по брой.","Lymphocytes are 20–40 % — second.")],
  expl:L("При дете до 4-годишна възраст лимфоцитите са повече от неутрофилите (физиологична лимфоцитоза).","In children up to about 4 years lymphocytes outnumber neutrophils (physiological lymphocytosis).")},
 {q:L("Какъв е редът на събитията при излизане на неутрофила от съда?","What is the order of events as a neutrophil leaves the vessel?"),
  opts:[L("Фагоцитоза → ролиране → адхезия","Phagocytosis → rolling → adhesion"),L("Адхезия → ролиране → диапедеза","Adhesion → rolling → diapedesis"),L("Диапедеза → хемотаксис → адхезия","Diapedesis → chemotaxis → adhesion"),L("Ролиране → активиране → здрава адхезия → диапедеза","Rolling → activation → firm adhesion → diapedesis")],a:3,lvl:"R",stg:3,
  why:[L("Фагоцитозата е в тъканта, накрая.","Phagocytosis happens in the tissue, at the end."),
   L("Здравата адхезия идва след ролирането.","Firm adhesion comes after rolling."),
   L("Диапедезата е след адхезията.","Diapedesis follows adhesion."),
   L("Вярно: селектини → хемокини → интегрини → PECAM-1.","Correct: selectins → chemokines → integrins → PECAM-1.")],
  expl:L("Селектините правят слабата, обратима връзка (ролиране); β₂-интегрините — здравата.","Selectins make the weak, reversible bond (rolling); β₂-integrins the firm one.")},
 {q:L("Кои молекули държат неутрофила по време на ролирането?","Which molecules hold the neutrophil during rolling?"),
  opts:["PECAM-1",L("Селектини","Selectins"),L("β₂-интегрини (CD11/CD18)","β₂-integrins (CD11/CD18)"),"MHC II"],a:1,lvl:"R",stg:3,
  why:[L("PECAM-1 е за провирането между клетките.","PECAM-1 is for squeezing between cells."),
   L("Вярно: P- и E-селектин на ендотела се свързват със захарни лиганди (sLeˣ).","Correct: endothelial P- and E-selectin bind carbohydrate ligands (sLeˣ)."),
   L("Интегрините правят здравата адхезия, след ролирането.","Integrins make the firm adhesion, after rolling."),
   L("MHC II показва антиген на Т-хелпера.","MHC II presents antigen to T helpers.")],
  expl:L("Връзките селектин–лиганд се късат и се правят отново бързо — затова клетката се търкаля, а не спира.","Selectin–ligand bonds break and re-form quickly — that is why the cell rolls instead of stopping.")},
 {q:L("Защо при LAD-I (дефект на CD18) левкоцитите в кръвта са много високи, а в раната няма гной?","Why are blood leukocytes very high in LAD-I (CD18 defect) while the wound has no pus?"),
  opts:[L("Бактериите убиват неутрофилите","Bacteria kill the neutrophils"),L("Няма комплемент","There is no complement"),L("Клетките не могат да се прикрепят и да излязат от съда","The cells cannot attach and leave the vessel"),L("Костният мозък спира","The bone marrow stops")],a:2,lvl:"A",stg:3,
  why:[L("Неутрофилите изобщо не стигат до бактериите.","The neutrophils never reach the bacteria."),
   L("Комплементът е в норма.","Complement is normal."),
   L("Вярно: без β₂-интегрини няма здрава адхезия и диапедеза; клетките остават в кръвта.","Correct: without β₂-integrins there is no firm adhesion or diapedesis; the cells stay in the blood."),
   L("Мозъкът работи и дори освобождава повече клетки.","The marrow works and even releases more cells.")],
  expl:L("В модела пресет „Дефект в адхезията“: WBC над 20·10⁹/L, неутрофили в огнището ≈ 0, гной почти няма, раната зараства бавно.","In the model, preset 'Adhesion defect': WBC above 20·10⁹/L, neutrophils in the focus ≈ 0, almost no pus, and wounds heal slowly.")},
 {q:L("Какво означава „изместване вляво“ в кръвната картина?","What does a 'left shift' in the blood count mean?"),
  opts:[L("Повече лимфоцити","More lymphocytes"),L("Повече еозинофили","More eosinophils"),L("Повече незрели (пръчкоядрени) неутрофили","More immature (band) neutrophils"),L("По-малко левкоцити","Fewer leukocytes")],a:2,lvl:"R",stg:4,
  why:[L("Лимфоцитозата е друго (вирусна инфекция).","Lymphocytosis is something else (viral infection)."),
   L("Еозинофилията е при паразити и алергия.","Eosinophilia occurs with parasites and allergy."),
   L("Вярно: костният мозък изпразва резерва си и пуска незрели форми.","Correct: the marrow empties its reserve and releases immature forms."),
   L("Това е левкопения.","That is leukopenia.")],
  expl:L("Над 10 % пръчкоядрени говори за силен бактериален стимул. Името идва от подреждането на клетките в старите таблици.","Over 10 % bands indicates a strong bacterial stimulus. The name comes from how cells were arranged in old tables.")},
 {q:L("Какво прави опсонизацията?","What does opsonisation do?"),
  opts:[L("Прави бактерията „видима“ за рецепторите на фагоцита","Makes the bacterium 'visible' to the phagocyte's receptors"),L("Вдига температурата","Raises the temperature"),L("Убива бактерията директно","Kills the bacterium directly"),L("Разширява съда","Dilates the vessel")],a:0,lvl:"R",stg:2,
  why:[L("Вярно: C3b и IgG се свързват с Fc- и C3b-рецепторите на неутрофила.","Correct: C3b and IgG bind the neutrophil's Fc and C3b receptors."),
   L("Това правят IL-1 и PGE2.","That is IL-1 and PGE2."),
   L("Комплексът C5b-9 убива директно, но C3b само маркира.","The C5b-9 complex kills directly, but C3b only marks."),
   L("Това правят хистаминът и NO.","That is histamine and NO.")],
  expl:L("Опсонизираната бактерия се поглъща десетки пъти по-бързо. Капсулата на пневмокока пречи — затова ваксината прави антитела срещу капсулата.","An opsonised bacterium is engulfed tens of times faster. The pneumococcal capsule prevents this — which is why the vaccine raises antibodies against the capsule.")},
 {q:L("Какво е респираторният взрив на неутрофила?","What is the neutrophil's respiratory burst?"),
  opts:[L("NADPH-оксидазата прави супероксид във фагозомата","NADPH oxidase making superoxide inside the phagosome"),L("Учестено дишане при треска","Faster breathing during fever"),L("Клетката се пука от налягане","The cell bursting from pressure"),L("Отделяне на CO₂ от митохондриите","CO₂ release from mitochondria")],a:0,lvl:"R",stg:5,
  why:[L("Вярно: рязък скок в потреблението на O₂ и образуване на O₂⁻, H₂O₂ и HOCl.","Correct: a sharp rise in O₂ consumption and production of O₂⁻, H₂O₂ and HOCl."),
   L("Това е системен отговор, не клетъчен.","That is a systemic response, not a cellular one."),
   L("Няма такова явление.","No such phenomenon."),
   L("Неутрофилът е предимно гликолитичен.","The neutrophil is mostly glycolytic.")],
  expl:L("При хронична грануломатозна болест NADPH-оксидазата не работи: клетките поглъщат бактериите, но не ги убиват.","In chronic granulomatous disease NADPH oxidase fails: the cells engulf bacteria but cannot kill them.")},
 {q:L("Какво представлява гнойта?","What is pus?"),
  opts:[L("Съсирена кръв","Clotted blood"),L("Загинали неутрофили, тъканен детрит и течност","Dead neutrophils, tissue debris and fluid"),L("Лимфа","Lymph"),L("Бактериални спори","Bacterial spores")],a:1,lvl:"R",stg:8,
  why:[L("Съсирекът е фибрин и еритроцити.","A clot is fibrin and red cells."),
   L("Вярно: неутрофилът умира след 5–20 бактерии; ензимите му разтапят тъканта.","Correct: the neutrophil dies after 5–20 bacteria; its enzymes liquefy the tissue."),
   L("Лимфата е бистра.","Lymph is clear."),
   L("Спорите са форма на оцеляване на бактерията.","Spores are a bacterial survival form.")],
  expl:L("Затова при неутропения и при LAD-I почти няма гной, въпреки тежката инфекция.","That is why neutropenia and LAD-I produce almost no pus despite a severe infection.")},
 {q:L("Колко е абсолютният брой неутрофили (ANC) при тежка неутропения?","What absolute neutrophil count (ANC) defines severe neutropenia?"),
  opts:[L("Над 11·10⁹/L","Above 11·10⁹/L"),L("Под 0,5·10⁹/L","Below 0.5·10⁹/L"),L("Под 10·10⁹/L","Below 10·10⁹/L"),L("Под 4·10⁹/L","Below 4·10⁹/L")],a:1,lvl:"R",stg:6,
  why:[L("Над 11 е левкоцитоза.","Above 11 is leukocytosis."),
   L("Вярно: под 0,5 рискът от тежка инфекция е голям, под 0,2 — критичен.","Correct: below 0.5 the risk of severe infection is high; below 0.2 it is critical."),
   L("10 е в нормата.","10 is normal."),
   L("4·10⁹/L е долната граница на нормата.","4·10⁹/L is the lower limit of normal.")],
  expl:L("При ANC под 0,5·10⁹/L и температура над 38,3 °C се започва антибиотик веднага (фебрилна неутропения).","With ANC below 0.5·10⁹/L and a temperature above 38.3 °C, antibiotics are started at once (febrile neutropenia).")},
 {q:L("Как цитокините вдигат температурата?","How do cytokines raise the temperature?"),
  opts:[L("PGE2 в преоптичната област мести зададената точка нагоре","PGE2 in the preoptic area shifts the set point upward"),L("Загряват кръвта директно","They heat the blood directly"),L("Блокират потните жлези","They block sweat glands"),L("Свиват мускулите","They contract muscles")],a:0,lvl:"A",stg:6,
  why:[L("Вярно: IL-1, TNF и IL-6 → PGE2 → по-висока зададена точка; втрисането и вазоконстрикцията я достигат.","Correct: IL-1, TNF and IL-6 → PGE2 → a higher set point; shivering and vasoconstriction reach it."),
   L("Количеството топлина от самите молекули е нищожно.","The heat from the molecules themselves is negligible."),
   L("Потенето спира, но причината е новата зададена точка.","Sweating stops, but the cause is the new set point."),
   L("Треперенето е следствие, не причина.","Shivering is a consequence, not the cause.")],
  expl:L("Антипиретиците (парацетамол, аспирин) блокират циклооксигеназата и свалят зададената точка, не самата топлина.","Antipyretics (paracetamol, aspirin) block cyclo-oxygenase and lower the set point, not the heat itself.")},
 {q:L("Защо CRP е полезен показател?","Why is CRP a useful marker?"),
  opts:[L("Расте само при вируси","It rises only with viruses"),L("Не се мени при инфекция","It does not change in infection"),L("Расте за 6–8 h, върхът е на 48 h и пада бързо след овладяване","It rises over 6–8 h, peaks at 48 h and falls quickly once the infection is controlled"),L("Расте за минути","It rises within minutes")],a:2,lvl:"R",stg:6,
  why:[L("При вируси се вдига слабо.","Viruses raise it only slightly."),
   L("Расте стотици пъти.","It rises hundreds of times."),
   L("Вярно: полуживотът му е ≈ 19 h, затова следва хода на инфекцията.","Correct: its half-life is ≈ 19 h, so it tracks the course of the infection."),
   L("Прокалцитонинът е по-бърз; CRP има закъснение.","Procalcitonin is faster; CRP lags.")],
  expl:L("В модела CRP е ≈ 150 mg/L на 24-ия час при обикновена инфекция и над 300 при сепсис.","In the model CRP is ≈ 150 mg/L at hour 24 in an ordinary infection and above 300 in sepsis.")},
 {q:L("С какво вторичният имунен отговор се различава от първичния?","How does the secondary immune response differ from the primary?"),
  opts:[L("По-бавен е","It is slower"),L("Дава само IgM","It gives only IgM"),L("Не прави антитела","It makes no antibodies"),L("По-бърз е (1–3 дни), по-силен и е предимно IgG","It is faster (1–3 days), stronger and mostly IgG")],a:3,lvl:"A",stg:7,
  why:[L("Обратното: клетките памет скъсяват времето.","The opposite: memory cells shorten the time."),
   L("IgM е характерен за първичния отговор.","IgM is typical of the primary response."),
   L("Прави десет пъти повече.","It makes ten times more."),
   L("Вярно: клетките памет вече са преминали превключване на класа и афинитетно съзряване.","Correct: memory cells have already undergone class switching and affinity maturation.")],
  expl:L("В модела пресетът с имунизация („преболедувал“) изчиства огнището за 1–2 h вместо за ≈ 12 h и температурата остава нормална.","In the model the immunised preset clears the focus in 1–2 h instead of ≈ 12 h and the temperature stays normal.")},
 {q:L("Защо кортикостероидът маскира инфекцията?","Why does a corticosteroid mask an infection?"),
  opts:[L("Понижава левкоцитите в кръвта","It lowers blood leukocytes"),L("Вдига температурата","It raises the temperature"),L("Потиска цитокините и диапедезата, а в кръвта левкоцитите дори растат","It suppresses cytokines and diapedesis, while blood leukocytes even rise"),L("Убива бактериите","It kills the bacteria")],a:2,lvl:"A",stg:6,
  why:[L("Обратното: броят в кръвта расте за сметка на маргиналния пул.","The opposite: the count rises at the expense of the marginal pool."),
   L("Температурата остава ниска.","The temperature stays low."),
   L("Вярно: няма треска и болка, гнойта е малко, но бактериите растат; в кръвта има демаргинация.","Correct: no fever or pain, little pus, but the bacteria grow; in blood there is demargination."),
   L("Той няма антибактериално действие.","It has no antibacterial action.")],
  expl:L("В модела с кортикостероид температурата е под 38 °C, а бактериите стигат максимума — класическата „тиха“ тежка инфекция.","In the model with a corticosteroid the temperature stays below 38 °C while bacteria reach their maximum — the classic 'silent' severe infection.")},
 {q:L("Какво отличава сепсиса от обикновената локална инфекция?","What distinguishes sepsis from an ordinary local infection?"),
  opts:[L("Левкоцитоза","Leukocytosis"),L("Системен отговор с органна дисфункция: цитокините разширяват съдовете навсякъде и налягането пада","A systemic response with organ dysfunction: cytokines dilate vessels everywhere and pressure falls"),L("Температура над 38 °C","A temperature above 38 °C"),L("Наличие на гной","The presence of pus")],a:1,lvl:"A",stg:8,
  why:[L("Левкоцитозата е честа и при локална инфекция.","Leukocytosis is common in local infection too."),
   L("Вярно: Сепсис-3 — животозастрашаваща органна дисфункция от нарушен отговор на инфекция.","Correct: Sepsis-3 — life-threatening organ dysfunction from a dysregulated response to infection."),
   L("Треската има и при локалната инфекция.","Fever also occurs with local infection."),
   L("Гнойта е знак за добър местен отговор.","Pus is a sign of a good local response.")],
  expl:L("В модела при сепсис MAP пада към 70 mmHg, бактериите са над 10⁸ и трите критерия за SIRS са изпълнени.","In the model, in sepsis MAP falls towards 70 mmHg, bacteria exceed 10⁸ and all three SIRS criteria are met.")},
];
const EXP=[
 {q:L("Избери „Локална инфекция (здрав)“ и гледай етап 4. Колко време минава, докато огнището се изчисти?","Choose 'Local infection (healthy)' and watch stage 4. How long does it take to clear the focus?"),
  opts:["2–3 h","≈ 12 h",L("≈ 7 дни","≈ 7 days")],a:1,set:{"pre": "norm"},
  expl:L("Неутрофилите стигат огнището за часове; върхът на бактериите е на ≈ 6 h (10^6,6), после кривата се обръща. Температурата пада към нормата на 24-ия час, CRP тогава е на върха си.","Neutrophils reach the focus within hours; bacteria peak at ≈ 6 h (10^6.6), then the curve turns. The temperature returns towards normal by hour 24, when CRP is at its peak.")},
 {q:L("Сложи неутрофилите на 2 % (пресет „Неутропения“). Какво става с гнойта и с бактериите?","Set neutrophils to 2 % (preset 'Neutropenia'). What happens to the pus and the bacteria?"),
  opts:[L("Повече гной","More pus"),L("Почти няма гной, но бактериите стигат максимума и настъпва сепсис","Almost no pus, but bacteria reach their maximum and sepsis follows"),L("Нищо не се мени","Nothing changes")],a:1,set:{"pre": "neutro"},
  expl:L("Гнойта е загинали неутрофили — без тях няма гной. Макрофагите сами не стигат: бактериите растат до 10^9,3. Затова при фебрилна неутропения антибиотикът се започва веднага, без да се чака огнище.","Pus is dead neutrophils — without them there is none. Macrophages alone are not enough: bacteria grow to 10^9.3. That is why in febrile neutropenia antibiotics are started at once, without waiting for a focus.")},
 {q:L("Пресет „Дефект в адхезията (LAD-I)“: сравни левкоцитите в кръвта и неутрофилите в огнището.","Preset 'Adhesion defect (LAD-I)': compare blood leukocytes with neutrophils in the focus."),
  opts:[L("И двете са ниски","Both are low"),L("Кръвта е над 20·10⁹/L, а в огнището няма клетки","Blood is above 20·10⁹/L while the focus has no cells"),L("И двете са високи","Both are high")],a:1,set:{"pre": "lad"},
  expl:L("Без CD11/CD18 клетките се търкалят, но не спират и не излизат. Те се трупат в кръвта (левкоцитоза), а раната остава без гной и зараства бавно — типична картина на LAD-I.","Without CD11/CD18 the cells roll but do not stop or exit. They pile up in the blood (leukocytosis) while the wound stays free of pus and heals slowly — the typical picture of LAD-I.")},
 {q:L("От „Тежка инфекция и сепсис“ вдигни антибиотика на 70 %. Как се мени средното артериално налягане?","From 'Severe infection and sepsis', raise the antibiotic to 70 %. How does mean arterial pressure change?"),
  opts:[L("Остава ≈ 70 mmHg","It stays ≈ 70 mmHg"),L("Връща се към ≈ 92 mmHg и огнището се изчиства","It returns towards ≈ 92 mmHg and the focus is cleared"),L("Пада още","It falls further")],a:1,set:{"pre": "abx"},
  expl:L("Антибиотикът убива бактериите независимо от фагоцитите; цитокините спадат и съдовете се стягат обратно. Колкото по-рано се даде, толкова по-малко органна дисфункция — всеки час закъснение има значение.","The antibiotic kills bacteria independently of phagocytes; cytokines fall and the vessels tighten again. The earlier it is given, the less organ dysfunction — every hour of delay counts.")},
 {q:L("Включи кортикостероид (скритият параметър GC = 1) при здрав човек. Какво е измамното?","Turn on a corticosteroid (hidden parameter GC = 1) in a healthy person. What is deceptive?"),
  opts:[L("Температурата е почти нормална, а бактериите растат","The temperature is almost normal while bacteria grow"),L("Температурата е 40 °C","The temperature is 40 °C"),L("Нищо не се мени","Nothing changes")],a:0,set:{"pre": "norm", "sl": {"GC": 1}},
  expl:L("Стероидът потиска цитокините: няма треска, няма болка, гнойта е малко. В кръвта левкоцитите дори растат (демаргинация), което подвежда. Междувременно огнището расте без спирачка.","The steroid suppresses cytokines: no fever, no pain, little pus. Blood leukocytes even rise (demargination), which misleads. Meanwhile the focus grows unchecked.")},
 {q:L("Включи имунизация (IMM = 1) и сравни с първичния отговор.","Turn on immunisation (IMM = 1) and compare with the primary response."),
  opts:[L("По-бавно изчистване","Slower clearance"),L("Бактериите падат от първия час, без треска и без гной","Bacteria fall from the first hour, with no fever and no pus"),L("Няма разлика","No difference")],a:1,set:{"pre": "norm", "sl": {"IMM": 1}},
  expl:L("Готовите антитела опсонизират бактериите от първия час: дори тъканните макрофаги ги изчистват за 1–2 h, преди неутрофилите да са нужни. Инфекцията изобщо не се захваща — това прави ваксината.","Ready antibodies opsonise the bacteria from the first hour: even the tissue macrophages clear them within 1–2 h, before neutrophils are needed. The infection never takes hold — that is what a vaccine does.")},
];
const gl=[
 {t:L("Неутрофил","Neutrophil"),re:"неутрофил[а-я]*",d:L("Най-многобройният левкоцит (50–70 %) със сегментирано ядро и гранули; първата клетка в огнището, фагоцитира и умира — гной.","The most numerous leukocyte (50–70 %), with a segmented nucleus and granules; the first cell at the focus, it phagocytoses and dies — pus.")},
 {t:L("Макрофаг","Macrophage"),re:"макрофаг[а-я]*",d:L("Тъканна клетка от моноцитен произход: разпознава PAMP, фагоцитира, отделя цитокини и показва антиген.","A tissue cell of monocyte origin: it recognises PAMPs, phagocytoses, releases cytokines and presents antigen.")},
 {t:L("Диапедеза","Diapedesis"),re:"диапедез[а-я]*",d:L("Провиране на левкоцита между две ендотелни клетки и през базалната мембрана към тъканта.","The passage of a leukocyte between two endothelial cells and through the basement membrane into the tissue.")},
 {t:L("Хемотаксис","Chemotaxis"),re:"хемотакс[а-я]*",d:L("Движение на клетката по градиент на химичен сигнал (C5a, IL-8, бактериални пептиди).","Movement of a cell along a gradient of a chemical signal (C5a, IL-8, bacterial peptides).")},
 {t:L("Опсонизация","Opsonisation"),re:"опсониз[а-я]*|опсонин[а-я]*",d:L("Покриване на микроба с C3b или IgG, които се свързват с рецепторите на фагоцита и ускоряват поглъщането.","Coating a microbe with C3b or IgG, which bind the phagocyte's receptors and speed up engulfment.")},
 {t:L("Селектини","Selectins"),re:"селектин[а-я]*",d:L("Адхезионни молекули на ендотела (P- и E-селектин), които държат слабо и позволяват ролиране.","Endothelial adhesion molecules (P- and E-selectin) that bind weakly and allow rolling.")},
 {t:L("Интегрини","Integrins"),re:"интегрин[а-я]*|CD11/CD18",d:L("β₂-интегрините на левкоцита се свързват с ICAM-1 и правят здравата адхезия; дефектът им е LAD-I.","The leukocyte's β₂-integrins bind ICAM-1 and make firm adhesion; their defect is LAD-I.")},
 {t:L("Респираторен взрив","Respiratory burst"),re:"респираторен взрив|NADPH-оксидаз[а-я]*",d:L("Рязко потребление на кислород от NADPH-оксидазата с образуване на O₂⁻, H₂O₂ и HOCl във фагозомата.","A sharp rise in oxygen use by NADPH oxidase, producing O₂⁻, H₂O₂ and HOCl inside the phagosome.")},
 {t:L("Гной","Pus"),re:"гной[а-я]*",d:L("Загинали неутрофили, разтопена тъкан и течност; липсва при неутропения и LAD-I.","Dead neutrophils, liquefied tissue and fluid; absent in neutropenia and LAD-I.")},
 {t:L("Левкоцитоза","Leukocytosis"),re:"левкоцитоз[а-я]*",d:L("Левкоцити над 11·10⁹/L; при бактериална инфекция с неутрофилия и изместване вляво.","Leukocytes above 11·10⁹/L; in bacterial infection with neutrophilia and a left shift.")},
 {t:L("Изместване вляво","Left shift"),re:"изместване вляво|пръчкоядрен[а-я]*",d:L("Дял на незрелите неутрофили над 10 %: костният мозък изпразва резерва си.","More than 10 % immature neutrophils: the marrow is emptying its reserve.")},
 {t:L("Неутропения","Neutropenia"),re:"неутропени[а-я]*",d:L("Абсолютен брой неутрофили под 1,5·10⁹/L; под 0,5 рискът от тежка инфекция е голям.","An absolute neutrophil count below 1.5·10⁹/L; below 0.5 the risk of severe infection is high.")},
 {t:L("Цитокини","Cytokines"),re:"цитокин[а-я]*|IL-1|TNF",d:L("Сигнални белтъци (IL-1, TNF-α, IL-6), които водят възпалението, треската и острофазовия отговор.","Signalling proteins (IL-1, TNF-α, IL-6) that drive inflammation, fever and the acute-phase response.")},
 {t:L("C-реактивен протеин","C-reactive protein"),re:"C-реактив[а-я]*|CRP",d:L("Острофазов белтък от черния дроб; расте за 6–8 h, връх на 48 h, полуживот ≈ 19 h.","An acute-phase protein from the liver; it rises over 6–8 h, peaks at 48 h, half-life ≈ 19 h.")},
 {t:L("Комплемент","Complement"),re:"комплемент[а-я]*|C3b|C5a",d:L("Каскада плазмени белтъци: C3b опсонизира, C5a привлича клетки, C5b-9 пробива мембраната.","A cascade of plasma proteins: C3b opsonises, C5a attracts cells, C5b-9 punches the membrane.")},
 {t:L("Сепсис","Sepsis"),re:"сепсис[а-я]*",d:L("Животозастрашаваща органна дисфункция, причинена от нарушен отговор на инфекция (Сепсис-3).","Life-threatening organ dysfunction caused by a dysregulated response to infection (Sepsis-3).")},
 {t:L("Абсцес","Abscess"),re:"абсцес[а-я]*",d:L("Ограден от фиброзна стена сбор от гной; антибиотикът прониква трудно, нужен е дренаж.","A collection of pus walled off by fibrous tissue; antibiotics penetrate poorly, so drainage is needed.")},
 {t:L("Т-хелпер","T helper"),re:"Т-хелпер[а-я]*|CD4",d:L("CD4⁺ лимфоцит, който разпознава антиген през MHC II и помага на В-клетките и макрофагите.","A CD4⁺ lymphocyte that recognises antigen through MHC II and helps B cells and macrophages.")},
];
/*GEN:END*/

  function view(main) {
    S.p = M.params0(); S.s = M.init(S.p); S.t = 0;
    const dot = (c, t) => `<span><i style="background:${c}"></i>${T_(t)}</span>`;
    const cfg = {
      key: ID, h2: L("Левкоцити и имунен отговор", "Leukocytes and the immune response"),
      lead: L("Подкожно огнище със стафилококи. Мести инокулума, вирулентността, неутрофилите, адхезията и антибиотика и виж кога огнището се изчиства, кога остава гной и кога инфекцията става сепсис.", "A subcutaneous focus with staphylococci. Move the inoculum, virulence, neutrophils, adhesion and antibiotic, and watch when the focus is cleared, when pus remains and when the infection becomes sepsis."),
      ch: 300, cw: 640, speed: 1.2, dtmax: 0.25, sl: SL.map(o => Object.assign({}, o, { unit: T_(o.unit) })), pre: PRE, exp: EXP, plots, recdt: 0.1, hmax: 400,
      init: p => { S.p = full(p); S.s = M.init(S.p); S.t = 0; return S.s; },
      step(s, p, dt) { S.p = full(p); if (!(dt > 0)) return; S.s = M.step(S.s, S.p, dt); S.t = S.s.t; },
      rec: () => { const d = M.derived(S.s, S.p); return [S.s.t, d.logB, d.WBC, S.s.Ly]; },
      calc: () => null, stats: () => stats(), note: () => note(), draw,
      legend: dot(C.bac, L("бактерии", "bacteria")) + dot(C.neu, L("неутрофили", "neutrophils")) + dot(C.lym, L("лимфоцити", "lymphocytes")) + dot(C.mon, L("моноцити", "monocytes")) + dot(C.mac, L("макрофаг", "macrophage")) + dot(C.pus, L("гной", "pus"))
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
    title: L("Левкоцити и имунен отговор", "Leukocytes and the immune response"),
    lead: L("Левкоцитите са единствените кръвни клетки, чиято работа е извън съда. Те разпознават микроба, излизат от кръвта на точното място, поглъщат го и го убиват, а после предават случая на лимфоцитите, които помнят.", "Leukocytes are the only blood cells whose work is outside the vessel. They recognise the microbe, leave the blood at exactly the right place, engulf and kill it, and then hand the case to lymphocytes, which remember."),
    adv: L("Guyton & Hall, 14 изд., гл. 34 и 35; Abbas, Cellular and Molecular Immunology, гл. 3–4; Singer, JAMA 2016", "Guyton & Hall, 14th ed., ch. 34 and 35; Abbas, Cellular and Molecular Immunology, ch. 3–4; Singer, JAMA 2016"),
    secs: [
      { h: L("Цел", "Goal"), html: "<p>" + L("Да познаваш петте вида левкоцити и дела им, да обясниш стъпките ролиране → адхезия → диапедеза → хемотаксис, фагоцитозата и респираторния взрив, кръвната картина при инфекция (левкоцитоза, изместване вляво, CRP, треска) и да разчетеш трите изхода: оздравяване, абсцес, сепсис.", "To know the five kinds of leukocyte and their proportions, to explain the steps rolling → adhesion → diapedesis → chemotaxis, phagocytosis and the respiratory burst, the blood picture in infection (leukocytosis, left shift, CRP, fever) and to read the three outcomes: healing, abscess, sepsis.") + "</p>" },
      { h: L("Норма", "Normal values"), html: li([
        L("Левкоцити 4–11·10⁹/L: неутрофили 50–70 % (2–7·10⁹/L), лимфоцити 20–40 %, моноцити 2–8 %, еозинофили 1–4 %, базофили < 1 %.", "Leukocytes 4–11·10⁹/L: neutrophils 50–70 % (2–7·10⁹/L), lymphocytes 20–40 %, monocytes 2–8 %, eosinophils 1–4 %, basophils < 1 %."),
        L("Пръчкоядрени (незрели) под 5 %; над 10 % е „изместване вляво“. Абсолютен брой неутрофили под 1,5·10⁹/L е неутропения, под 0,5 — тежка.", "Band (immature) forms below 5 %; over 10 % is a 'left shift'. An absolute neutrophil count below 1.5·10⁹/L is neutropenia, below 0.5 severe."),
        L("Неутрофилът живее в кръвта 6–10 h и в тъканта 1–2 дни; костният мозък прави ≈ 10¹¹ на ден и държи резерв за ≈ 5 дни.", "A neutrophil lives 6–10 h in the blood and 1–2 days in the tissue; the marrow makes ≈ 10¹¹ a day and holds a reserve for ≈ 5 days."),
        L("Циркулиращият и маргиналният пул са приблизително равни: клетките по стената не се броят в кръвната картина.", "The circulating and marginal pools are roughly equal: the cells along the wall do not appear in the blood count."),
        L("CRP: норма под 5 mg/L; при бактериална инфекция расте за 6–8 h до 100–300 mg/L с полуживот ≈ 19 h.", "CRP: normally below 5 mg/L; in bacterial infection it rises over 6–8 h to 100–300 mg/L with a half-life of ≈ 19 h.")]) },
      { h: L("Механизъм", "Mechanism"), html: li([
        L("<b>Разпознаване.</b> Тъканният макрофаг улавя PAMP (липополизахарид, пептидогликан) с TLR рецептори, фагоцитира и отделя IL-1, TNF-α и IL-6. Комплементът се активира по алтернативния път: C3b опсонизира, C5a привлича клетки.", "<b>Recognition.</b> The tissue macrophage catches PAMPs (lipopolysaccharide, peptidoglycan) with TLRs, phagocytoses and releases IL-1, TNF-α and IL-6. Complement is activated by the alternative pathway: C3b opsonises, C5a attracts cells."),
        L("<b>Излизане от съда.</b> Цитокините карат ендотела да изкара P- и E-селектин → ролиране; хемокините активират β₂-интегрините CD11/CD18 → здрава адхезия към ICAM-1; PECAM-1 позволява провирането между клетките (диапедеза); хемотаксисът по C5a и IL-8 води клетката до бактериите.", "<b>Leaving the vessel.</b> Cytokines make the endothelium display P- and E-selectin → rolling; chemokines activate the β₂-integrins CD11/CD18 → firm adhesion to ICAM-1; PECAM-1 allows squeezing between cells (diapedesis); chemotaxis along C5a and IL-8 leads the cell to the bacteria."),
        L("<b>Фагоцитоза.</b> Fc- и C3b-рецепторите хващат опсонизираната бактерия, псевдоподите я обграждат, фагозомата се слива с гранулите (лизозим, лактоферин, дефензини, миелопероксидаза).", "<b>Phagocytosis.</b> Fc and C3b receptors grasp the opsonised bacterium, pseudopods surround it, and the phagosome fuses with the granules (lysozyme, lactoferrin, defensins, myeloperoxidase)."),
        L("<b>Респираторен взрив.</b> NADPH-оксидазата прави O₂⁻, от него се получава H₂O₂, а миелопероксидазата го превръща в хипохлорит. Един неутрофил поглъща 5–20 бактерии и умира — гной.", "<b>Respiratory burst.</b> NADPH oxidase makes O₂⁻, from which H₂O₂ is formed, and myeloperoxidase turns it into hypochlorite. One neutrophil engulfs 5–20 bacteria and dies — pus."),
        L("<b>Системен отговор.</b> IL-1 и IL-6 вдигат зададената точка в преоптичната област през PGE2 (треска) и карат черния дроб да прави CRP, фибриноген и хепсидин. Костният мозък изпразва резерва си: левкоцитоза с изместване вляво.", "<b>Systemic response.</b> IL-1 and IL-6 raise the set point in the preoptic area through PGE2 (fever) and make the liver produce CRP, fibrinogen and hepcidin. The marrow empties its reserve: leukocytosis with a left shift."),
        L("<b>Адаптивен отговор.</b> Дендритната клетка носи антигена до лимфния възел и го показва на Т-хелпера (MHC II). Първичният отговор е 5–7 дни и дава IgM; вторичният е 1–3 дни, десет пъти по-силен и е IgG.", "<b>Adaptive response.</b> The dendritic cell carries the antigen to the lymph node and presents it to the T helper (MHC II). The primary response takes 5–7 days and gives IgM; the secondary takes 1–3 days, is ten times stronger and is IgG.")]) },
      { h: L("Регулация", "Regulation"), html: li([
        L("G-CSF и GM-CSF от макрофагите и ендотела увеличават производството в костния мозък; затова ги дават при неутропения след химиотерапия.", "G-CSF and GM-CSF from macrophages and endothelium increase marrow production; that is why they are given for neutropenia after chemotherapy."),
        L("Кортикостероидите потискат цитокините и диапедезата, но вдигат броя в кръвта (демаргинация и забавена апоптоза) — левкоцитозата при тях не значи инфекция.", "Corticosteroids suppress cytokines and diapedesis but raise the blood count (demargination and delayed apoptosis) — leukocytosis on steroids does not mean infection."),
        L("Адреналинът също вдига броя за минути (демаргинация при стрес, физическо усилие, гърч).", "Adrenaline also raises the count within minutes (demargination with stress, exercise or a seizure)."),
        L("Противовъзпалителните IL-10 и TGF-β и апоптозата на неутрофилите (последвана от поглъщане от макрофаги) спират възпалението и започват зарастването.", "The anti-inflammatory IL-10 and TGF-β and neutrophil apoptosis (followed by uptake by macrophages) stop the inflammation and start healing.")]) },
      { h: L("Клиника", "Clinical"), html: li([
        L("<b>Неутропения</b> (химиотерапия, апластична анемия, агранулоцитоза): инфекции без гной. При ANC < 0,5·10⁹/L и T > 38,3 °C — антибиотик веднага, без да се чака огнище.", "<b>Neutropenia</b> (chemotherapy, aplastic anaemia, agranulocytosis): infections without pus. With ANC < 0.5·10⁹/L and T > 38.3 °C — antibiotics at once, without waiting for a focus."),
        L("<b>LAD-I</b> (дефект на CD18): закъсняло отпадане на пъпната връв, тежки инфекции без гной, левкоцити над 20·10⁹/L.", "<b>LAD-I</b> (CD18 defect): delayed separation of the umbilical cord, severe infections without pus, leukocytes above 20·10⁹/L."),
        L("<b>Хронична грануломатозна болест</b>: NADPH-оксидазата не работи, клетките поглъщат, но не убиват — грануломи и абсцеси с каталаза-положителни бактерии.", "<b>Chronic granulomatous disease</b>: NADPH oxidase fails, cells engulf but do not kill — granulomas and abscesses with catalase-positive bacteria."),
        L("<b>Сепсис</b> (Сепсис-3): органна дисфункция от нарушен отговор. Почасово закъснение на антибиотика увеличава смъртността; лактатът и qSOFA помагат за ранното разпознаване.", "<b>Sepsis</b> (Sepsis-3): organ dysfunction from a dysregulated response. Each hour of antibiotic delay raises mortality; lactate and qSOFA help early recognition."),
        L("<b>Разчитане на кръвната картина:</b> неутрофилия с изместване вляво — бактериална инфекция; лимфоцитоза — вирусна; еозинофилия — паразити и алергия; моноцитоза — хронично възпаление и туберкулоза.", "<b>Reading the blood count:</b> neutrophilia with a left shift — bacterial infection; lymphocytosis — viral; eosinophilia — parasites and allergy; monocytosis — chronic inflammation and tuberculosis.")]) }
    ],
    key: [
      L("Неутрофилите са 50–70 % от левкоцитите и първи стигат огнището; гнойта са загинали неутрофили.", "Neutrophils are 50–70 % of leukocytes and reach the focus first; pus is dead neutrophils."),
      L("Ролиране (селектини) → активиране (хемокини) → здрава адхезия (CD11/CD18 – ICAM-1) → диапедеза (PECAM-1) → хемотаксис (C5a, IL-8).", "Rolling (selectins) → activation (chemokines) → firm adhesion (CD11/CD18 – ICAM-1) → diapedesis (PECAM-1) → chemotaxis (C5a, IL-8)."),
      L("Опсонизацията (C3b и IgG) ускорява фагоцитозата десетки пъти; убиването е чрез респираторния взрив (O₂⁻, H₂O₂, HOCl).", "Opsonisation (C3b and IgG) speeds up phagocytosis tens of times; killing is through the respiratory burst (O₂⁻, H₂O₂, HOCl)."),
      L("Левкоцитоза с изместване вляво, треска (IL-1 → PGE2) и CRP са системният отговор; при неутропения и LAD-I гной няма.", "Leukocytosis with a left shift, fever (IL-1 → PGE2) and CRP are the systemic response; in neutropenia and LAD-I there is no pus."),
      L("Сепсисът е органна дисфункция от нарушен отговор: цитокините разширяват съдовете навсякъде и налягането пада.", "Sepsis is organ dysfunction from a dysregulated response: cytokines dilate vessels everywhere and pressure falls.")
    ]
  };
  L("Левкоцити и имунен отговор — PhysioNova", "Leukocytes and the immune response — PhysioNova");
  if (typeof zSection === "function") zSection(ID, { sec: "IV", after: "hemost", t: L("Левкоцити и имунен отговор", "Leukocytes and the immune response") });
  zRegister(ID, { name: L("Левкоцити", "Leukocytes"), view, book, tests, exp: EXP, gl, en: EN });
})();
