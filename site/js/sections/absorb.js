/* ===== absorb: Смилане и всмукване — ентероцитът (нова тема) =====
   Спецификация: design/topics/absorb/spec.json. Източници: Guyton & Hall гл. 66; Boron & Boulpaep гл. 45; DiMagno 1973; Bond & Levitt 1976.
   Модел: стандартно смесено хранене (80 g нишесте, 20 g лактоза, 30 g белтък, 30 g мазнини) минава през стомаха, лумена на тънкото черво,
   ентероцита и стига до порталната кръв, лимфата или колона. Време в минути; количества в грамове. Моделът е копие на model-ref.js. */
(function () {
  "use strict";
  const ID = "absorb";
  // ---------- МОДЕЛ (чист JS; тест: node design/tools/spec-test.mjs absorb) ----------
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
  (window.__M = window.__M || {})[ID] = M;
  if (typeof zRegister !== "function") return;                           // в Node спираме тук
  const T_ = x => (window.T ? window.T(x) : x), EN = (window.__EN = window.__EN || {}), L = (bg, en) => { if (en) EN[bg] = en; return bg; };
  const f = (v, d) => (Number.isFinite(v) ? (typeof fmt === "function" ? fmt(v, d) : v.toFixed(d)) : "—").replace("-", "−");
  const C = { carb: "#f06595", prot: "#b197fc", fat: "#ff8a65", loss: "#e8590c", grey: "#868e96", blue: "#4dabf7", red: "#e03131" };
  const TEND = 480;

  // ---------- СЪСТОЯНИЕ: единственият източник за 3D и 2D ----------
  const S = (window.__S = window.__S || {})[ID] = { p: M.params0(), s: null, t: 0 };
  S.s = M.init(S.p);
  const PRE = {
    norm: { n: L("Здрав човек", "Healthy person"), set: {}, info: L("Почти всичко се всмуква: въглехидратите и белтъкът отиват в порталната кръв, мазнините — в лимфата. До колона стигат 2–3 %.", "Almost everything is absorbed: carbohydrate and protein go to the portal blood, fat to the lymph. Only 2–3 % reaches the colon.") },
    panc: { n: L("Панкреасна недостатъчност", "Pancreatic insufficiency"), set: { panc: 5 }, info: L("Ензимите са 5 % от нормата. Най-много страдат мазнините (стеаторея); нишестето се спасява от слюнчената амилаза и ензимите на четковидната граница.", "Enzymes are at 5 % of normal. Fat suffers most (steatorrhoea); starch is rescued by salivary amylase and the brush-border enzymes.") },
    chol: { n: L("Холестаза (без жлъчка)", "Cholestasis (no bile)"), set: { bile: 0 }, info: L("Без жлъчни соли няма мицели: липазата работи, но продуктите трудно стигат до мембраната. Всмукват се 40–50 % от мазнините.", "Without bile salts there are no micelles: lipase works, but the products hardly reach the membrane. Only 40–50 % of fat is absorbed.") },
    lact: { n: L("Лактазна недостатъчност", "Lactase deficiency"), set: { lact: 5 }, info: L("Лактозата остава цяла, стига до колона след 2–4 часа и бактериите я ферментират: H₂ в издишания въздух расте, а водата се задържа осмотично.", "Lactose stays intact, reaches the colon after 2–4 hours and bacteria ferment it: breath H₂ rises and water is held back osmotically.") },
    celiac: { n: L("Целиакия (атрофия на въсите)", "Coeliac disease (villous atrophy)"), set: { area: 20 }, info: L("Повърхността е 20 % от нормата. Страда всмукването на всичко, а лактазата на върха на въсите изчезва първа.", "The surface is 20 % of normal. Absorption of everything suffers, and lactase at the villus tips is the first to go.") }
  };
  const KEYS = ["panc", "bile", "lact", "area", "sglt"];
  const full = p => { const o = Object.assign(M.params0(), (PRE[p.pre] || {}).set || {}); KEYS.forEach(k => { if (p[k] != null) o[k] = p[k]; }); return o; };

  // ---------- ИЗГЛЕД ----------
  const pct = L("% от нормата", "% of normal");
  const SL = [
    { k: "panc", label: L("Панкреасни ензими", "Pancreatic enzymes"), min: 0, max: 100, step: 5, value: 100, unit: pct, hint: L("амилаза, протеази, липаза", "amylase, proteases, lipase") },
    { k: "bile", label: L("Жлъчни соли", "Bile salts"), min: 0, max: 100, step: 5, value: 100, unit: pct, hint: L("емулгиране и мицели", "emulsification and micelles") },
    { k: "lact", label: L("Лактаза", "Lactase"), min: 0, max: 100, step: 5, value: 100, unit: pct, hint: L("ензим на четковидната граница", "brush-border enzyme") },
    { k: "area", label: L("Всмукателна повърхност", "Absorptive surface"), min: 10, max: 100, step: 5, value: 100, unit: pct, hint: L("височина на въсите", "height of the villi") },
    { k: "sglt", label: L("Активност на SGLT1", "SGLT1 activity"), min: 0, max: 100, step: 5, value: 100, unit: pct, hint: L("0 % = флоризин или вродена липса", "0 % = phlorizin or congenital absence") }
  ];
  const TX = {
    where: L("Къде е храната сега, g", "Where the meal is now, g"), carb: L("Въглехидрати", "Carbohydrate"), prot: L("Белтък", "Protein"), fat: L("Мазнини", "Fat"),
    stom: L("стомах", "stomach"), lum: L("лумен", "lumen"), abs: L("всмукано", "absorbed"), lost: L("към колона", "to the colon"), cell: L("в ентероцита", "in the enterocyte"),
    portal: L("Към порталната кръв", "To the portal blood"), lymph: L("Към лимфата", "To the lymph"), h2: L("H₂ в издишания въздух", "Breath H₂"), water: L("Вода в колона", "Water held in the colon"),
    fecfat: L("Фекални мазнини", "Faecal fat"), time: L("Време след хранене", "Time after the meal"), h: L("ч", "h"), min: L("мин", "min"), hours: L("часове след хранене", "hours after the meal"),
    kcalmin: L("всмукване, kcal/мин", "absorption, kcal/min"), ppm: L("H₂, ppm", "H₂, ppm"), thr: L("праг +20", "threshold +20"), sug: L("захари", "sugars"), aa: L("аминокиселини", "amino acids"), chy: L("хиломикрони", "chylomicrons")
  };
  const clock = t => Math.floor(t / 60) + " " + T_(TX.h) + " " + ("0" + Math.floor(t % 60)).slice(-2) + " " + T_(TX.min);
  function draw(g) {
    const s = S.s, d = M.derived(s, S.p), K = M.K;
    g.fillStyle = "#16181c"; g.fillRect(0, 0, 640, 300); g.textBaseline = "alphabetic"; g.textAlign = "left";
    g.font = "600 12px Commissioner, sans-serif"; g.fillStyle = "rgba(255,255,255,.85)"; g.fillText(T_(TX.where), 20, 22);
    const X = 20, W = 330, rows = [
      [TX.carb, K.S0 + K.L0, s.gS + s.gL, d.lumC, 0, s.Gabs, s.Cc, C.carb, d.carbAbs],
      [TX.prot, K.P0, s.gP, d.lumP, 0, s.Aabs, s.Pc, C.prot, d.protAbs],
      [TX.fat, K.F0, s.gF, d.lumF, s.E, s.Ly, s.Fc, C.fat, d.fatAbs]];
    rows.forEach((r, i) => {
      const y = 46 + i * 62, k = W / r[1]; let x = X;
      g.font = "12px Commissioner, sans-serif"; g.fillStyle = "rgba(255,255,255,.78)"; g.fillText(T_(r[0]) + " · " + f(r[1], 0) + " g", X, y);
      g.textAlign = "right"; g.font = "600 13px Commissioner, sans-serif"; g.fillStyle = r[7]; g.fillText(f(r[8], 0) + " % " + T_(TX.abs), X + W, y); g.textAlign = "left";
      g.fillStyle = "rgba(255,255,255,.07)"; g.fillRect(X, y + 7, W, 20);
      const seg = (v, col, a) => { const w = Math.max(0, v * k); if (w < 0.4) return; g.globalAlpha = a; g.fillStyle = col; g.fillRect(x, y + 7, w, 20); g.globalAlpha = 1; x += w; };
      seg(r[2], C.grey, 0.55); seg(r[3], r[7], 0.35); seg(r[4], r[7], 0.65); seg(r[5], r[7], 1); seg(r[6], C.loss, 1);
      g.font = "11px Commissioner, sans-serif"; g.fillStyle = "rgba(255,255,255,.55)";
      g.fillText(T_(TX.stom) + " " + f(r[2], 0) + " · " + T_(TX.lum) + " " + f(r[3], 0) + (i === 2 ? " · " + T_(TX.cell) + " " + f(r[4], 0) : "") + " · " + T_(TX.lost) + " " + f(r[6], 1), X, y + 42);
    });
    // часовник
    const ty = 262; g.fillStyle = "rgba(255,255,255,.08)"; g.fillRect(X, ty, W, 5); g.fillStyle = "rgba(255,255,255,.6)"; g.fillRect(X, ty, W * Math.min(1, s.t / TEND), 5);
    g.font = "12px Commissioner, sans-serif"; g.fillStyle = "rgba(255,255,255,.8)"; g.fillText(T_(TX.time) + ": " + clock(s.t), X, ty + 22);
    // дясно: потоци и колон
    const RX = 392, kv = [
      [TX.portal, f(4 * (d.Ra + d.Raa), 1) + " kcal/" + T_(TX.min), C.carb],
      [TX.lymph, f(9 * d.Jly, 1) + " kcal/" + T_(TX.min), C.fat],
      [TX.h2, f(d.h2, 0) + " ppm", d.dH2 >= 20 ? C.loss : "rgba(255,255,255,.92)"],
      [TX.water, f(d.osmW, 0) + " mL", d.osmW >= 100 ? C.loss : "rgba(255,255,255,.92)"],
      [TX.fecfat, f(d.fecFat, 1) + " %", d.fecFat > 7 ? C.loss : "rgba(255,255,255,.92)"]];
    g.fillStyle = "rgba(255,255,255,.14)"; g.fillRect(RX - 18, 14, 1, 272);
    kv.forEach((r, i) => { const y = 36 + i * 52;
      g.font = "12px Commissioner, sans-serif"; g.fillStyle = "rgba(255,255,255,.6)"; g.fillText(T_(r[0]), RX, y);
      g.font = "600 19px Commissioner, sans-serif"; g.fillStyle = r[2]; g.fillText(r[1], RX, y + 24); });
  }
  function stats() {
    const s = S.s, d = M.derived(s, S.p);
    const a = [[TX.time, clock(s.t)], [L("Изпразване на стомаха", "Gastric emptying"), f(d.emp, 0) + " %"],
      [L("Всмукани въглехидрати", "Carbohydrate absorbed"), f(d.carbAbs, 0) + " %"], [L("Всмукан белтък", "Protein absorbed"), f(d.protAbs, 0) + " %"], [L("Всмукани мазнини", "Fat absorbed"), f(d.fatAbs, 0) + " %"],
      [L("Всмукана енергия", "Energy absorbed"), f(d.kcal, 0) + " kcal"], [TX.fecfat, f(d.fecFat, 1) + " %"],
      [L("H₂: покачване", "H₂ rise"), "+" + f(d.dH2, 0) + " ppm"], [TX.water, f(d.osmW, 0) + " mL"]];
    return a.map(x => [T_(x[0]), x[1]]);
  }
  function note() {
    const P = S.p, d = M.derived(S.s, P);
    if (P.sglt <= 20) return T_(L("SGLT1 не работи: глюкозата и галактозата остават в лумена, задържат вода и дават тежка осмотична диария. Фруктозата би минала през GLUT5.", "SGLT1 is not working: glucose and galactose stay in the lumen, hold water and cause severe osmotic diarrhoea. Fructose would still cross via GLUT5."));
    if (P.bile <= 30) return T_(L("Малко жлъчни соли: мицели почти няма и продуктите на липазата не стигат до микровъсите. Стеаторея и недостиг на витамините A, D, E и K.", "Few bile salts: there are almost no micelles and the lipase products do not reach the microvilli. Steatorrhoea and a lack of vitamins A, D, E and K."));
    if (P.panc <= 10) return T_(L("Липазата е под 10 % от нормата: триглицеридите остават неразградени и излизат с изпражненията (стеаторея). Въглехидратите са почти незасегнати.", "Lipase is below 10 % of normal: triglycerides stay undigested and leave in the stool (steatorrhoea). Carbohydrate is almost unaffected."));
    if (P.area <= 40) return T_(L("Атрофия на въсите: по-малко ензими и преносители на четковидната граница. Страдат и захарите, и мазнините; лактозата — най-много.", "Villous atrophy: fewer brush-border enzymes and transporters. Both sugars and fat suffer; lactose the most."));
    if (P.lact <= 30) return T_(d.dH2 >= 20 ? L("Лактозата стигна до колона: бактериите я ферментират (H₂ над прага), а неферментиралата част задържа вода — осмотична диария.", "Lactose has reached the colon: bacteria ferment it (H₂ above the threshold) and the unfermented part holds water — osmotic diarrhoea.") : L("Лактазата е слаба: лактозата не се разцепва и пътува към колона. H₂ ще се покачи след 2–4 часа.", "Lactase is weak: lactose is not split and travels to the colon. H₂ will rise after 2–4 hours."));
    if (S.s.t >= TEND) return T_(L("8 часа след хранене: стомахът е празен, а почти всичко е всмукано. Натисни „Ново хранене“ или смени състоянието.", "8 hours after the meal: the stomach is empty and almost everything has been absorbed. Press 'New meal' or change the condition."));
    return T_(L("Захарите се всмукват първи (връх след ≈15 минути), мазнините най-късно: хиломикроните стигат лимфата чак след 1–3 часа.", "Sugars are absorbed first (peak after ≈15 minutes), fat last: chylomicrons reach the lymph only after 1–3 hours."));
  }
  const cut = h => { let i = h.length - 1; while (i > 0 && h[i - 1][0] <= h[i][0]) i--; return h.slice(i); };   // само последното хранене
  const plots = [
    { f: (p, R, h0) => { const h = cut(h0), x = h.map(a => a[0] / 60), m = Math.max(4.5, ...h.map(a => a[1]));
      return { xmin: 0, xmax: 8, ymin: 0, ymax: Math.ceil(m), xlabel: T_(TX.hours), ylabel: T_(TX.kcalmin), series: [{ x, y: h.map(a => a[1]), color: C.carb, width: 2.4 }, { x, y: h.map(a => a[2]), color: C.prot, width: 2.4 }, { x, y: h.map(a => a[3]), color: C.fat, width: 2.4 }] }; } },
    { f: (p, R, h0) => { const h = cut(h0), x = h.map(a => a[0] / 60), m = Math.max(40, ...h.map(a => a[4]));
      return { xmin: 0, xmax: 8, ymin: 0, ymax: Math.ceil(m / 10) * 10, xlabel: T_(TX.hours), ylabel: T_(TX.ppm), series: [{ x, y: h.map(a => a[4]), color: C.blue, width: 2.4 }], hlines: [{ y: 25, color: C.grey, label: T_(TX.thr) }] }; } }
  ];

  /*GEN:BEGIN*/
const tests=[
 {q:L("Коя структура увеличава най-много всмукателната повърхност на тънкото черво?","Which structure enlarges the absorptive surface of the small intestine the most?"),
  opts:[L("Гънките на Керкринг","The folds of Kerckring"),L("Въсите","The villi"),L("Микровъсите","The microvilli"),L("Хаустрите","The haustra")],a:2,lvl:"R",stg:1,
  why:[L("Гънките увеличават повърхността около 3 пъти.","The folds enlarge the surface about 3-fold."),
   L("Въсите я увеличават около 10 пъти.","The villi enlarge it about 10-fold."),
   L("Вярно: микровъсите дават още около 20 пъти; общо ≈1000 пъти, ≈250 m².","Correct: the microvilli add about 20-fold more; in total ≈1000-fold, ≈250 m²."),
   L("Хаустрите са в колона и не служат за всмукване на хранителни вещества.","Haustra belong to the colon and do not serve nutrient absorption.")],
  expl:L("Гънки ×3, въси ×10, микровъси ×20: общо около 1000 пъти спрямо гладка тръба (G&H гл. 66).","Folds ×3, villi ×10, microvilli ×20: about 1000-fold compared with a smooth tube (G&H ch. 66).")},
 {q:L("Какви са крайните продукти на панкреасната α-амилаза върху нишестето?","What are the end products of pancreatic α-amylase acting on starch?"),
  opts:[L("Свободна глюкоза","Free glucose"),L("Фруктоза и глюкоза","Fructose and glucose"),L("Лактоза","Lactose"),L("Малтоза, малтотриоза и α-гранични декстрини","Maltose, maltotriose and α-limit dextrins")],a:3,lvl:"R",stg:2,
  why:[L("Амилазата не отцепва единични глюкозни звена; това правят ензимите на четковидната граница.","Amylase does not release single glucose units; the brush-border enzymes do."),
   L("Това са продуктите на захаразата върху захарозата.","These are the products of sucrase acting on sucrose."),
   L("Лактозата е млечната захар и не е продукт на нишестето.","Lactose is milk sugar and is not a product of starch."),
   L("Вярно: амилазата реже само вътрешни α-1,4 връзки.","Correct: amylase cuts only internal α-1,4 bonds.")],
  expl:L("α-Амилазата е ендоензим за α-1,4 връзки: не реже крайните връзки и α-1,6 разклоненията. Глюкозата се получава чак на четковидната граница.","α-Amylase is an endoenzyme for α-1,4 bonds: it does not cut terminal bonds or α-1,6 branch points. Glucose appears only at the brush border.")},
 {q:L("Защо оралните рехидратиращи разтвори съдържат едновременно глюкоза и Na⁺?","Why do oral rehydration solutions contain both glucose and Na⁺?"),
  opts:[L("Na⁺ се всмуква само в колона","Na⁺ is absorbed only in the colon"),L("Глюкозата подобрява вкуса","Glucose improves the taste"),L("Глюкозата блокира холерния токсин","Glucose blocks cholera toxin"),L("SGLT1 внася Na⁺ и глюкоза заедно, а водата ги следва","SGLT1 carries Na⁺ and glucose in together and water follows")],a:3,lvl:"U",stg:3,
  why:[L("Na⁺ се всмуква главно в тънкото черво.","Na⁺ is absorbed mainly in the small intestine."),
   L("Вкусът няма отношение към механизма.","Taste has nothing to do with the mechanism."),
   L("Токсинът продължава да действа; разтворът го заобикаля, не го блокира.","The toxin keeps acting; the solution bypasses it, it does not block it."),
   L("Вярно: котранспортът работи и при секреторна диария и тегли вода осмотично.","Correct: cotransport still works in secretory diarrhoea and draws water osmotically.")],
  expl:L("При холера секрецията на Cl⁻ е усилена, но SGLT1 е запазен. Всеки цикъл внася 2 Na⁺ и глюкоза, а водата следва осмотичния градиент.","In cholera Cl⁻ secretion is increased, but SGLT1 is intact. Each cycle brings in 2 Na⁺ and one glucose, and water follows the osmotic gradient.")},
 {q:L("Дете с вродена липса на SGLT1 получава тежка диария от мляко и от глюкоза. Коя захар понася?","A child born without SGLT1 gets severe diarrhoea from milk and from glucose. Which sugar is tolerated?"),
  opts:[L("Фруктоза","Fructose"),L("Лактоза","Lactose"),L("Малтоза","Maltose"),L("Галактоза","Galactose")],a:0,lvl:"A",stg:3,
  why:[L("Вярно: фруктозата влиза с GLUT5, без Na⁺.","Correct: fructose enters via GLUT5, without Na⁺."),
   L("Лактозата се разцепва до глюкоза и галактоза, които не се всмукват.","Lactose is split into glucose and galactose, neither of which is absorbed."),
   L("Малтозата дава две глюкози, които също искат SGLT1.","Maltose yields two glucoses, which also need SGLT1."),
   L("Галактозата ползва същия SGLT1.","Galactose uses the same SGLT1.")],
  expl:L("Глюкозо-галактозна малабсорбция: глюкозата и галактозата остават в лумена и дават осмотична диария. Фруктозата минава с улеснена дифузия през GLUT5.","Glucose–galactose malabsorption: glucose and galactose stay in the lumen and cause osmotic diarrhoea. Fructose crosses by facilitated diffusion through GLUT5.")},
 {q:L("Как глюкозата напуска ентероцита към кръвта?","How does glucose leave the enterocyte for the blood?"),
  opts:[L("С екзоцитоза","By exocytosis"),L("С Na⁺/K⁺-ATP-азата","Via the Na⁺/K⁺-ATPase"),L("С улеснена дифузия през GLUT2","By facilitated diffusion through GLUT2"),L("С SGLT1","Via SGLT1")],a:2,lvl:"R",stg:4,
  why:[L("С екзоцитоза излизат хиломикроните, не глюкозата.","Chylomicrons leave by exocytosis, not glucose."),
   L("Помпата пренася Na⁺ и K⁺, не глюкоза.","The pump carries Na⁺ and K⁺, not glucose."),
   L("Вярно: GLUT2 е на базолатералната мембрана и пренася по градиента.","Correct: GLUT2 sits in the basolateral membrane and carries it down the gradient."),
   L("SGLT1 е на апикалната мембрана и внася глюкозата.","SGLT1 sits in the apical membrane and brings glucose in.")],
  expl:L("Вътре концентрацията на глюкозата е по-висока, отколкото в интерстициума, затова тя излиза по градиента си през GLUT2 и отива в порталната вена.","Glucose is more concentrated inside than in the interstitium, so it leaves down its gradient through GLUT2 and goes to the portal vein.")},
 {q:L("Отровиш ли Na⁺/K⁺-ATP-азата с уабаин, всмукването на глюкоза постепенно спира. Защо?","If you poison the Na⁺/K⁺-ATPase with ouabain, glucose absorption gradually stops. Why?"),
  opts:[L("GLUT2 се затваря","GLUT2 closes"),L("Вътреклетъчният Na⁺ расте и градиентът, който движи SGLT1, изчезва","Intracellular Na⁺ rises and the gradient that drives SGLT1 disappears"),L("Мембраната става непропусклива за вода","The membrane becomes impermeable to water"),L("Глюкозата се разгражда в лумена","Glucose is broken down in the lumen")],a:1,lvl:"U",stg:4,
  why:[L("GLUT2 не зависи пряко от помпата.","GLUT2 does not depend directly on the pump."),
   L("Вярно: SGLT1 е вторично-активен транспорт и живее от градиента на Na⁺.","Correct: SGLT1 is secondary active transport and lives on the Na⁺ gradient."),
   L("Пропускливостта за вода не е причината.","Water permeability is not the reason."),
   L("Уабаинът не действа върху глюкозата в лумена.","Ouabain does not act on glucose in the lumen.")],
  expl:L("Енергията за SGLT1 идва от ниския вътреклетъчен Na⁺, поддържан от базолатералната помпа (3 Na⁺ навън, 2 K⁺ навътре, 1 ATP).","The energy for SGLT1 comes from the low intracellular Na⁺ kept by the basolateral pump (3 Na⁺ out, 2 K⁺ in, 1 ATP).")},
 {q:L("В какъв вид се всмуква по-голямата част от белтъка?","In what form is most protein absorbed?"),
  opts:[L("Като полипептиди през GLUT5","As polypeptides via GLUT5"),L("Като ди- и трипептиди през PepT1 (с H⁺) и като свободни аминокиселини (с Na⁺)","As di- and tripeptides via PepT1 (with H⁺) and as free amino acids (with Na⁺)"),L("Като цели белтъци с ендоцитоза","As whole proteins by endocytosis"),L("Само като свободни аминокиселини","Only as free amino acids")],a:1,lvl:"R",stg:3,
  why:[L("GLUT5 пренася фруктоза.","GLUT5 carries fructose."),
   L("Вярно: PepT1 е с голям капацитет; пептидите се доразграждат в цитозола.","Correct: PepT1 has a large capacity; peptides are split further in the cytosol."),
   L("Цели белтъци минават в значимо количество само при новороденото.","Whole proteins cross in significant amounts only in the newborn."),
   L("Малките пептиди се всмукват дори по-бързо от свободните аминокиселини.","Small peptides are absorbed even faster than free amino acids.")],
  expl:L("PepT1 е H⁺-зависим котранспортер с широка специфичност. Вътре цитозолните пептидази дават аминокиселини, които излизат базолатерално към порталната кръв.","PepT1 is an H⁺-dependent cotransporter with broad specificity. Inside, cytosolic peptidases yield amino acids, which leave basolaterally for the portal blood.")},
 {q:L("Кой ензим пуска каскадата на панкреасните протеази в дуоденума?","Which enzyme starts the cascade of pancreatic proteases in the duodenum?"),
  opts:[L("Секретинът","Secretin"),L("Ентерокиназата (ентеропептидазата) на четковидната граница","Enterokinase (enteropeptidase) of the brush border"),L("Липазата","Lipase"),L("Пепсинът","Pepsin")],a:1,lvl:"U",stg:2,
  why:[L("Секретинът е хормон, който стимулира секрецията на бикарбонат.","Secretin is a hormone that stimulates bicarbonate secretion."),
   L("Вярно: тя превръща трипсиногена в трипсин, а трипсинът активира останалите.","Correct: it converts trypsinogen to trypsin, and trypsin activates the rest."),
   L("Липазата разгражда триглицериди.","Lipase breaks down triglycerides."),
   L("Пепсинът работи в стомаха и се инактивира при неутрално pH.","Pepsin works in the stomach and is inactivated at neutral pH.")],
  expl:L("Протеазите се отделят като неактивни зимогени. Ентерокиназата активира трипсиногена, а трипсинът активира химотрипсиногена, проеластазата и прокарбоксипептидазите.","The proteases are secreted as inactive zymogens. Enterokinase activates trypsinogen, and trypsin activates chymotrypsinogen, proelastase and the procarboxypeptidases.")},
 {q:L("Каква е ролята на мицелите при всмукването на мазнини?","What is the role of micelles in fat absorption?"),
  opts:[L("Разграждат триглицеридите","They break down triglycerides"),L("Пренасят мазнините в порталната кръв","They carry fat into the portal blood"),L("Влизат цели в ентероцита","They enter the enterocyte whole"),L("Пренасят мастните киселини и моноглицеридите през неподвижния воден слой до мембраната","They ferry fatty acids and monoglycerides across the unstirred water layer to the membrane")],a:3,lvl:"U",stg:5,
  why:[L("Разграждането е работа на липазата.","Breakdown is the job of lipase."),
   L("Към кръвта и лимфата мазнините отиват като хиломикрони.","Fat travels to lymph and blood as chylomicrons."),
   L("Мицелата остава в лумена; жлъчните соли се връщат за нов товар.","The micelle stays in the lumen; the bile salts return for a new load."),
   L("Вярно: така концентрацията на липидите до мембраната расте стотици пъти.","Correct: this raises the lipid concentration at the membrane hundreds of times.")],
  expl:L("Липолизните продукти са почти неразтворими във вода. Мицелите ги доставят до микровъсите, където дифундират през мембраната; с мицели се всмукват ≈97 %, без тях 40–50 %.","Lipolysis products are almost insoluble in water. Micelles deliver them to the microvilli, where they diffuse across the membrane; with micelles ≈97 % is absorbed, without them 40–50 %.")},
 {q:L("Мъж с хроничен панкреатит има обемни мазни изпражнения, фекални мазнини 25 g/ден и нормален D-ксилозен тест. Кое е вярно?","A man with chronic pancreatitis has bulky fatty stools, faecal fat 25 g/day and a normal D-xylose test. Which is true?"),
  opts:[L("Липазата е под ≈10 % от нормата, а лигавицата е здрава","Lipase is below ≈10 % of normal and the mucosa is healthy"),L("Има лактазна недостатъчност","He has lactase deficiency"),L("Лигавицата е увредена","The mucosa is damaged"),L("Липсват жлъчни соли","Bile salts are missing")],a:0,lvl:"A",stg:5,
  why:[L("Вярно: панкреасът има голям резерв; стеаторея се появява чак под ≈10 %.","Correct: the pancreas has a large reserve; steatorrhoea appears only below ≈10 %."),
   L("Лактазната недостатъчност не дава стеаторея.","Lactase deficiency does not cause steatorrhoea."),
   L("При увредена лигавица D-ксилозата не би се всмукала.","With a damaged mucosa D-xylose would not be absorbed."),
   L("Нищо в казуса не сочи холестаза (няма жълтеница, ахолични изпражнения).","Nothing in the case points to cholestasis (no jaundice, no pale stools).")],
  expl:L("D-ксилозата се всмуква без смилане: нормален тест значи здрава лигавица, т.е. проблемът е в смилането. Лечението е с ензими с храната.","D-xylose is absorbed without digestion: a normal test means a healthy mucosa, so the problem lies in digestion. Treatment is enzymes taken with food.")},
 {q:L("Жена на 22 г. има подуване и водниста диария 2–3 часа след мляко. H₂ в издишания въздух се покачва с 35 ppm. Какъв е механизмът?","A 22-year-old woman has bloating and watery diarrhoea 2–3 hours after milk. Breath H₂ rises by 35 ppm. What is the mechanism?"),
  opts:[L("Неразцепената лактоза задържа вода осмотично, а бактериите в колона я ферментират","Undigested lactose holds water osmotically and colonic bacteria ferment it"),L("Алергия към млечния белтък","Allergy to milk protein"),L("Секреторна диария от токсин","Secretory diarrhoea from a toxin"),L("Липса на жлъчни соли","Lack of bile salts")],a:0,lvl:"A",stg:7,
  why:[L("Вярно: осмотична диария плюс газ от ферментацията.","Correct: osmotic diarrhoea plus gas from fermentation."),
   L("Алергията е имунна реакция към казеин или суроватъчни белтъци, не към лактозата.","Allergy is an immune reaction to casein or whey proteins, not to lactose."),
   L("Секреторната диария не зависи от храната и не дава H₂.","Secretory diarrhoea does not depend on food and produces no H₂."),
   L("Това би дало стеаторея, не положителен водороден тест.","That would cause steatorrhoea, not a positive hydrogen test.")],
  expl:L("Покачване ≥ 20 ppm означава, че въглехидратът е стигнал до бактериите. Диарията спира на гладно и при диета без лактоза (осмотична).","A rise ≥ 20 ppm means the carbohydrate has reached the bacteria. The diarrhoea stops on fasting and on a lactose-free diet (osmotic).")},
 {q:L("При абеталипопротеинемия липсва ApoB. Какво се вижда в ентероцитите след мазно хранене?","In abetalipoproteinaemia ApoB is missing. What do enterocytes show after a fatty meal?"),
  opts:[L("Липсват микровъси","Microvilli are missing"),L("Мазнините отиват в порталната кръв","Fat goes to the portal blood"),L("Нищо: мазнините не влизат в клетката","Nothing: fat does not enter the cell"),L("Клетките са пълни с мастни капки, защото хиломикрони не се образуват","Cells packed with fat droplets, because chylomicrons cannot be formed")],a:3,lvl:"A",stg:6,
  why:[L("Четковидната граница е нормална.","The brush border is normal."),
   L("Дълговерижните мазнини не могат да излязат по този път.","Long-chain fat cannot leave by that route."),
   L("Влизането (дифузия от мицелите) е запазено.","Entry (diffusion from micelles) is intact."),
   L("Вярно: реестерификацията работи, но без ApoB-48 няма опаковане и износ.","Correct: re-esterification works, but without ApoB-48 there is no packing and no export.")],
  expl:L("Без ApoB-48 триглицеридите се трупат в ентероцита. Следва стеаторея и недостиг на мастноразтворими витамини (особено E).","Without ApoB-48 triglycerides pile up in the enterocyte. Steatorrhoea and a lack of fat-soluble vitamins (especially E) follow.")},
 {q:L("Болен с камък в общия жлъчен проток е с удължено протромбиново време. Защо?","A patient with a stone in the common bile duct has a prolonged prothrombin time. Why?"),
  opts:[L("Недостиг на витамин B12","Vitamin B12 deficiency"),L("Недостиг на желязо","Iron deficiency"),L("Без жлъчни соли не се всмуква мастноразтворимият витамин K","Without bile salts the fat-soluble vitamin K is not absorbed"),L("Излишък на витамин C","Excess vitamin C")],a:2,lvl:"A",stg:5,
  why:[L("B12 се всмуква в илеума с вътрешния фактор, без мицели.","B12 is absorbed in the ileum with intrinsic factor, without micelles."),
   L("Желязото се всмуква в дуоденума без жлъчка и не влияе на протромбиновото време.","Iron is absorbed in the duodenum without bile and does not affect the prothrombin time."),
   L("Вярно: витамините A, D, E и K се всмукват с мицелите.","Correct: vitamins A, D, E and K are absorbed with the micelles."),
   L("Витамин C е водоразтворим и не участва в коагулацията.","Vitamin C is water-soluble and takes no part in coagulation.")],
  expl:L("Витамин K е нужен за факторите II, VII, IX и X. При холестаза протромбиновото време се коригира с парентерален витамин K.","Vitamin K is needed for factors II, VII, IX and X. In cholestasis the prothrombin time is corrected with parenteral vitamin K.")},
 {q:L("Защо при нелекувана целиакия често има и непоносимост към мляко?","Why does untreated coeliac disease often come with milk intolerance?"),
  opts:[L("Панкреасът спира да отделя лактаза","The pancreas stops secreting lactase"),L("Глутенът инхибира лактазата пряко","Gluten inhibits lactase directly"),L("Жлъчните соли се изчерпват","Bile salts run out"),L("Атрофията на въсите премахва зрелите ентероцити, които носят лактазата","Villous atrophy removes the mature enterocytes that carry lactase")],a:3,lvl:"U",stg:1,
  why:[L("Лактазата е ензим на четковидната граница, не на панкреаса.","Lactase is a brush-border enzyme, not a pancreatic one."),
   L("Няма такова пряко действие.","There is no such direct action."),
   L("Жлъчните соли не разграждат лактоза.","Bile salts do not break down lactose."),
   L("Вярно: вторичен лактазен дефицит; минава при диета без глутен.","Correct: secondary lactase deficiency; it resolves on a gluten-free diet.")],
  expl:L("Лактазата е на върха на въсите и е с най-малък резерв от дизахаридазите, затова страда първа при увреждане на лигавицата.","Lactase sits at the villus tip and has the smallest reserve of the disaccharidases, so it is the first to suffer when the mucosa is damaged.")},
];
const EXP=[
 {q:L("Избери „Панкреасна недостатъчност“ и изчакай 8 часа. Кое страда най-много?","Choose 'Pancreatic insufficiency' and wait 8 hours. What suffers most?"),
  opts:[L("Въглехидратите","Carbohydrate"),L("Мазнините","Fat"),L("И трите еднакво","All three equally")],a:1,set:{"pre": "panc"},
  expl:L("Мазнините зависят почти изцяло от панкреасната липаза. За нишестето помагат слюнчената амилаза и ензимите на четковидната граница, за белтъка — пепсинът.","Fat depends almost entirely on pancreatic lipase. Starch is helped by salivary amylase and the brush-border enzymes, protein by pepsin.")},
 {q:L("Намали панкреасните ензими до 20 %. Има ли стеаторея (фекални мазнини над 7 %)?","Lower pancreatic enzymes to 20 %. Is there steatorrhoea (faecal fat above 7 %)?"),
  opts:[L("Да, тежка","Yes, severe"),L("Не: резервът е голям","No: the reserve is large"),L("Мазнините изобщо не се всмукват","Fat is not absorbed at all")],a:1,set:{"pre": "norm", "sl": {"panc": 20}},
  expl:L("Панкреасът отделя ензими с голям излишък. Стеаторея се появява чак когато липазата падне под около 10 % от нормата.","The pancreas secretes enzymes in large excess. Steatorrhoea appears only when lipase falls below about 10 % of normal.")},
 {q:L("Избери „Холестаза“. Каква част от мазнините се всмуква без жлъчни соли?","Choose 'Cholestasis'. What share of fat is absorbed without bile salts?"),
  opts:["≈97 %","≈40 %","0 %"],a:1,set:{"pre": "chol"},
  expl:L("Липазата още работи, но без мицели продуктите трудно стигат до мембраната: всмукват се 40–50 %, останалото излиза с изпражненията.","Lipase still works, but without micelles the products hardly reach the membrane: 40–50 % is absorbed and the rest leaves in the stool.")},
 {q:L("Избери „Лактазна недостатъчност“. Кога се покачва H₂ в издишания въздух?","Choose 'Lactase deficiency'. When does breath H₂ rise?"),
  opts:[L("Веднага след млякото","Right after the milk"),L("След 2–4 часа, когато лактозата стигне колона","After 2–4 hours, when lactose reaches the colon"),L("Не се покачва","It does not rise")],a:1,set:{"pre": "lact"},
  expl:L("H₂ се образува само от бактериите в колона. Закъснението е времето за пасаж през тънкото черво.","H₂ is made only by colonic bacteria. The delay is the transit time through the small intestine.")},
 {q:L("Блокирай SGLT1 (0 %). Какво става с водата в колона?","Block SGLT1 (0 %). What happens to the water in the colon?"),
  opts:[L("Намалява","It falls"),L("Рязко расте: осмотична диария","It rises sharply: osmotic diarrhoea"),L("Не се променя","It does not change")],a:1,set:{"pre": "norm", "sl": {"sglt": 0}},
  expl:L("Глюкозата и галактозата остават в лумена и задържат вода. Мазнините и белтъкът се всмукват нормално, защото ползват други пътища.","Glucose and galactose stay in the lumen and hold water. Fat and protein are absorbed normally because they use other routes.")},
];
const gl=[
 {t:L("Ентероцит","Enterocyte"),re:"ентероцит[а-я]*",d:L("Всмукателната клетка на тънкото черво: цилиндрична, с четковидна граница към лумена; живее 3–5 дни.","The absorptive cell of the small intestine: columnar, with a brush border facing the lumen; it lives 3–5 days.")},
 {t:L("Четковидна граница","Brush border"),re:"четковидн[а-я]* границ[а-я]*",d:L("Плътно наредените микровъси на ентероцита; в мембраната им са дизахаридазите, пептидазите и преносителите.","The densely packed microvilli of the enterocyte; their membrane carries the disaccharidases, peptidases and transporters.")},
 {t:L("α-Амилаза","α-Amylase"),re:"амилаз[а-я]*",d:L("Ензим на слюнката и панкреаса, който реже вътрешните α-1,4 връзки на нишестето до малтоза, малтотриоза и декстрини.","Enzyme of saliva and pancreas that cuts the internal α-1,4 bonds of starch into maltose, maltotriose and dextrins.")},
 {t:L("Лактаза","Lactase"),re:"лактаз[а-я]*",d:L("Дизахаридаза на четковидната граница, която разцепва лактозата до глюкоза и галактоза; при повечето възрастни активността ѝ спада.","Brush-border disaccharidase that splits lactose into glucose and galactose; its activity declines in most adults.")},
 {t:"SGLT1",re:"\\bSGLT1\\b",d:L("Na⁺-глюкозен котранспортер на апикалната мембрана: 2 Na⁺ и 1 глюкоза или галактоза на цикъл (вторично-активен транспорт).","Na⁺–glucose cotransporter of the apical membrane: 2 Na⁺ and 1 glucose or galactose per cycle (secondary active transport).")},
 {t:"GLUT2",re:"\\bGLUT2\\b",d:L("Преносител за улеснена дифузия на глюкоза, галактоза и фруктоза през базолатералната мембрана към кръвта.","Carrier for facilitated diffusion of glucose, galactose and fructose across the basolateral membrane to the blood.")},
 {t:"PepT1",re:"\\bPepT1\\b",d:L("H⁺-зависим котранспортер за ди- и трипептиди на апикалната мембрана; пренася и β-лактамни антибиотици.","H⁺-dependent cotransporter for di- and tripeptides in the apical membrane; it also carries β-lactam antibiotics.")},
 {t:L("Ентерокиназа","Enterokinase"),re:"ентерокиназ[а-я]*|ентеропептидаз[а-я]*",d:L("Ензим на четковидната граница в дуоденума, който превръща трипсиногена в трипсин и така пуска панкреасните протеази.","Brush-border enzyme of the duodenum that converts trypsinogen to trypsin and so starts the pancreatic proteases.")},
 {t:L("Мицела","Micelle"),re:"мицел[а-я]*",d:L("Агрегат от жлъчни соли с мастни киселини, моноглицериди и холестерол (4–6 nm), който пренася липидите през водния слой до микровъсите.","Aggregate of bile salts with fatty acids, monoglycerides and cholesterol (4–6 nm) that ferries lipids across the water layer to the microvilli.")},
 {t:L("Хиломикрон","Chylomicron"),re:"хиломикрон[а-я]*",d:L("Липопротеин (0,1–1 µm) с триглицеридно ядро и ApoB-48, който изнася всмуканите мазнини от ентероцита в лимфата.","Lipoprotein (0.1–1 µm) with a triglyceride core and ApoB-48 that exports absorbed fat from the enterocyte into the lymph.")},
 {t:L("Лактеал","Lacteal"),re:"лактеал[а-я]*",d:L("Централният лимфен капиляр на въста; поема хиломикроните и ги отвежда през гръдния проток към венозната кръв.","The central lymph capillary of the villus; it takes up chylomicrons and drains them via the thoracic duct into venous blood.")},
 {t:L("Стеаторея","Steatorrhoea"),re:"стеатореята|стеаторея",d:L("Фекални мазнини над 7 g/ден (над 7 % от приетите): обемни, мазни, зловонни изпражнения.","Faecal fat above 7 g/day (above 7 % of intake): bulky, greasy, foul-smelling stools.")},
 {t:L("Осмотична диария","Osmotic diarrhoea"),re:"осмотичн[а-я]* диари[а-я]*",d:L("Диария от невсмукани разтворени вещества, които задържат вода в лумена; спира на гладно.","Diarrhoea caused by unabsorbed solutes that hold water in the lumen; it stops on fasting.")},
 {t:L("Водороден дихателен тест","Hydrogen breath test"),re:"водороден[а-я ]* тест",d:L("Измерване на H₂ в издишания въздух след въглехидрат; покачване ≥ 20 ppm значи, че той е стигнал до бактериите в колона.","Measurement of breath H₂ after a carbohydrate load; a rise ≥ 20 ppm means it has reached the colonic bacteria.")},
];
/*GEN:END*/

  function view(main) {
    S.p = M.params0(); S.s = M.init(S.p); S.t = 0;
    const dot = (c, t) => `<span><i style="background:${c}"></i>${T_(t)}</span>`;
    const cfg = {
      key: ID, h2: L("Смилане и всмукване: ентероцитът", "Digestion and absorption: the enterocyte"),
      lead: L("Едно смесено хранене: 80 g нишесте, 20 g лактоза, 30 g белтък и 30 g мазнини. Лентите показват къде е всяко вещество: в стомаха, в лумена, всмукано или изгубено към колона. 1 s = 10 минути.", "One mixed meal: 80 g starch, 20 g lactose, 30 g protein and 30 g fat. The bars show where each nutrient is: in the stomach, in the lumen, absorbed or lost to the colon. 1 s = 10 minutes."),
      ch: 300, cw: 640, speed: 10, dtmax: 1, sl: SL.map(o => Object.assign({}, o, o.unit ? { unit: T_(o.unit) } : {})), pre: PRE, exp: EXP, plots, recdt: 4, hmax: 400,
      ev: { meal: { l: T_(L("Ново хранене", "New meal")), f: () => { S.s = M.init(S.p); S.t = 0; } } },
      init: p => { S.p = full(p); S.s = M.init(S.p); S.t = 0; return S.s; },
      step(s, p, dt) { S.p = full(p); if (!(dt > 0) || S.s.t >= TEND) return; S.s = M.step(S.s, S.p, Math.min(dt, TEND - S.s.t)); S.t = S.s.t; },
      rec: () => { const d = M.derived(S.s, S.p); return [S.s.t, 4 * d.Ra, 4 * d.Raa, 9 * d.Jly, d.h2]; },
      calc: () => null, stats: () => stats(), note: () => note(), draw,
      legend: dot(C.carb, TX.carb) + dot(C.prot, TX.prot) + dot(C.fat, TX.fat) + dot(C.grey, TX.stom) + dot(C.loss, TX.lost) + dot(C.blue, TX.h2)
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
    title: L("Смилане и всмукване: ентероцитът", "Digestion and absorption: the enterocyte"),
    lead: L("Храната се всмуква чак когато е разградена до малки молекули. Захарите и аминокиселините минават през ентероцита към порталната кръв, а мазнините — към лимфата.", "Food is absorbed only once it has been broken down into small molecules. Sugars and amino acids cross the enterocyte to the portal blood, and fat goes to the lymph."),
    adv: L("Guyton & Hall, 14 изд., гл. 66; Boron & Boulpaep, гл. 45", "Guyton & Hall, 14th ed., ch. 66; Boron & Boulpaep, ch. 45"),
    secs: [
      { h: L("Цел", "Goal"), html: "<p>" + L("Да проследиш пътя на въглехидратите, белтъците и мазнините от лумена до кръвта и лимфата и да обясниш защо различните болести нарушават различни стъпки.", "To follow carbohydrate, protein and fat from the lumen to blood and lymph, and to explain why different diseases disturb different steps.") + "</p>" },
      { h: L("Норма", "Normal values"), html: li([
        L("Всмукателна повърхност ≈ 250 m²: гънки ×3, въси ×10, микровъси ×20.", "Absorptive surface ≈ 250 m²: folds ×3, villi ×10, microvilli ×20."),
        L("На ден в червото влизат ≈ 9 L течност (2 L с храната, 7 L секрети); тънкото черво всмуква ≈ 7,5 L, колонът ≈ 1,4 L, с изпражненията излизат 100–200 mL.", "About 9 L of fluid enters the gut each day (2 L ingested, 7 L secretions); the small intestine absorbs ≈ 7.5 L, the colon ≈ 1.4 L, and 100–200 mL leaves in the stool."),
        L("Всмукват се ≈ 98 % от въглехидратите, 95–98 % от белтъка и ≈ 97 % от мазнините. Фекални мазнини под 7 g/ден.", "About 98 % of carbohydrate, 95–98 % of protein and ≈ 97 % of fat is absorbed. Faecal fat is below 7 g/day."),
        L("Водороден дихателен тест: покачване под 20 ppm над изходното.", "Hydrogen breath test: a rise of less than 20 ppm above baseline.")]) },
      { h: L("Механизъм", "Mechanism"), html: li([
        L("<b>Въглехидрати.</b> α-Амилазата (слюнка, панкреас) реже нишестето до малтоза, малтотриоза и α-гранични декстрини. Ензимите на четковидната граница (малтаза-гликоамилаза, захараза-изомалтаза, лактаза) дават монозахариди. Глюкозата и галактозата влизат със SGLT1 (2 Na⁺ : 1 захар), фруктозата — с GLUT5. Всички излизат през GLUT2.", "<b>Carbohydrate.</b> α-Amylase (saliva, pancreas) cuts starch into maltose, maltotriose and α-limit dextrins. The brush-border enzymes (maltase-glucoamylase, sucrase-isomaltase, lactase) yield monosaccharides. Glucose and galactose enter via SGLT1 (2 Na⁺ : 1 sugar), fructose via GLUT5. All leave through GLUT2."),
        L("<b>Белтък.</b> Пепсинът започва в стомаха (10–20 %). В дуоденума ентерокиназата активира трипсиногена, а трипсинът — останалите протеази. Ди- и трипептидите влизат с PepT1 (с H⁺), аминокиселините — с Na⁺-зависими преносители. Цитозолните пептидази довършват разграждането.", "<b>Protein.</b> Pepsin starts in the stomach (10–20 %). In the duodenum enterokinase activates trypsinogen, and trypsin activates the other proteases. Di- and tripeptides enter via PepT1 (with H⁺), amino acids via Na⁺-dependent carriers. Cytosolic peptidases finish the breakdown."),
        L("<b>Мазнини.</b> Жлъчните соли и лецитинът емулгират капките. Липазата с колипаза отцепва две мастни киселини и остава 2-моноглицерид. Мицелите ги пренасят до микровъсите. В гладкия ЕР те отново стават триглицериди и с ApoB-48 излизат като хиломикрони в лактеала.", "<b>Fat.</b> Bile salts and lecithin emulsify the droplets. Lipase with colipase splits off two fatty acids, leaving a 2-monoglyceride. Micelles ferry them to the microvilli. In the smooth ER they become triglycerides again and, with ApoB-48, leave as chylomicrons into the lacteal."),
        L("<b>Вода.</b> Водата следва осмотично всмуканите Na⁺, глюкоза и аминокиселини. Енергията идва от базолатералната Na⁺/K⁺-ATP-аза.", "<b>Water.</b> Water follows the absorbed Na⁺, glucose and amino acids osmotically. The energy comes from the basolateral Na⁺/K⁺-ATPase.")]) },
      { h: L("Регулация", "Regulation"), html: li([
        L("Скоростта се определя главно от изпразването на стомаха: мазнините и киселината в дуоденума го забавят (CCK, секретин, ентерогастрален рефлекс).", "The rate is set mainly by gastric emptying: fat and acid in the duodenum slow it (CCK, secretin, the enterogastric reflex)."),
        L("CCK отделя панкреасните ензими и жлъчката, секретинът — бикарбоната, който неутрализира киселината за ензимите.", "CCK releases the pancreatic enzymes and bile; secretin releases the bicarbonate that neutralises acid for the enzymes."),
        L("Резервът е голям: стеаторея се появява чак при липаза под ≈ 10 %, а половината от лигавицата стига за почти нормално всмукване.", "The reserve is large: steatorrhoea appears only when lipase is below ≈ 10 %, and half of the mucosa is enough for almost normal absorption."),
        L("Жлъчните соли се всмукват обратно в крайния илеум и се връщат в черния дроб (ентерохепатален кръговрат, 6–10 пъти на ден).", "Bile salts are reabsorbed in the terminal ileum and returned to the liver (enterohepatic circulation, 6–10 times a day).")]) },
      { h: L("Клиника", "Clinical"), html: li([
        L("<b>Панкреасна недостатъчност</b> (хроничен панкреатит, муковисцидоза): стеаторея, загуба на тегло; D-ксилозният тест е нормален. Лечение: ензими с храната.", "<b>Pancreatic insufficiency</b> (chronic pancreatitis, cystic fibrosis): steatorrhoea, weight loss; the D-xylose test is normal. Treatment: enzymes with meals."),
        L("<b>Холестаза или резекция на илеума:</b> без жлъчни соли няма мицели — стеаторея и недостиг на витамините A, D, E и K (удължено протромбиново време).", "<b>Cholestasis or ileal resection:</b> without bile salts there are no micelles — steatorrhoea and a lack of vitamins A, D, E and K (prolonged prothrombin time)."),
        L("<b>Лактазна недостатъчност:</b> подуване, газове и осмотична диария след мляко; положителен водороден тест.", "<b>Lactase deficiency:</b> bloating, gas and osmotic diarrhoea after milk; a positive hydrogen breath test."),
        L("<b>Целиакия:</b> атрофия на въсите от глутен; малабсорбция на почти всичко, желязодефицитна анемия, вторичен лактазен дефицит.", "<b>Coeliac disease:</b> gluten-induced villous atrophy; malabsorption of almost everything, iron-deficiency anaemia, secondary lactase deficiency."),
        L("<b>Холера:</b> секреторна диария, но SGLT1 работи — затова оралната рехидратация с глюкоза и Na⁺ спасява живот.", "<b>Cholera:</b> secretory diarrhoea, but SGLT1 still works — which is why oral rehydration with glucose and Na⁺ saves lives.")]) }
    ],
    key: [
      L("Захари и аминокиселини → портална кръв; дълговерижни мазнини → хиломикрони → лимфа.", "Sugars and amino acids → portal blood; long-chain fat → chylomicrons → lymph."),
      L("SGLT1: 2 Na⁺ + глюкоза или галактоза; GLUT5: фруктоза; GLUT2: изход към кръвта.", "SGLT1: 2 Na⁺ + glucose or galactose; GLUT5: fructose; GLUT2: exit to the blood."),
      L("Ди- и трипептидите влизат с PepT1 и H⁺; ентерокиназата пуска трипсина.", "Di- and tripeptides enter via PepT1 with H⁺; enterokinase starts trypsin."),
      L("Без жлъчни соли няма мицели: всмукват се само 40–50 % от мазнините.", "Without bile salts there are no micelles: only 40–50 % of fat is absorbed."),
      L("Невсмукан въглехидрат в колона = вода (осмотична диария) + H₂ (ферментация).", "Unabsorbed carbohydrate in the colon = water (osmotic diarrhoea) + H₂ (fermentation).")
    ]
  };
  L("Смилане и всмукване: ентероцитът — PhysioNova", "Digestion and absorption: the enterocyte — PhysioNova");
  if (typeof zSection === "function") zSection(ID, { sec: "VIII", after: "gisec", t: L("Смилане и всмукване: ентероцитът", "Digestion and absorption: the enterocyte") });
  zRegister(ID, { name: L("Смилане и всмукване", "Digestion and absorption"), view, book, tests, exp: EXP, gl, en: EN });
})();
