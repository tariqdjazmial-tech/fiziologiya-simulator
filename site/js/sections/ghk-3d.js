/* ===== ghk: 3D „Потенциал на покой“ (Нернст, GHK) — design/topics/ghk/spec.json =====
   Само рендерира: чете getState() (Vm, E_K, E_Na, E_Cl, Vghk, Vpump, IpN, DF_K, chem_K/Na, el_K/Na, J_K/Na/Cl, w_K/Na/Cl, Q, Qfrac, Cli_eff,
   p.Ko/Ki/Nao/Nai/Clo/pNa/pCl/T/pump) и ги мапва по spec.visual_map. Не смята физиология и не пише в състоянието.
   Всичко е от общия комплект S1K (s1-kit.js): мембрана, йони, белтъци, стрелки, мащаб, водещи линии. 1 единица = 1 nm, отвън е +Y.
   Структури: K2P1/TWIK-1 (PDB 3UKM: k2p_a + k2p_b), Na⁺/K⁺-ATP-аза (2ZXE: nka_* или pump_all при LOWGPU).
   Na⁺ каналът на изтичане (NALCN) и ClC-1 са схематични (няма локален PDB).
   Опростения (пишат се и във въведението): йоните са уголемени ≈ ×4, броят им е ∝ концентрацията (не е истинската плътност);
   знаците „+“/„−“ са ∝ Q (реално ≈ 1–2 на този участък 40 × 6,4 nm); цикълът на помпата е забавен (реално ≈ 100/s) и без конформациите E1/E2;
   ClC-1 е с една пора (реално две, по една на субединица); етапите 1–4 „разказват“ установяването: зарядът и електричната сила растат до стойността от модела.
   SEC3D.ghk.mount(wrap, getState) → stop: заменя wrap с поетапен изглед (stageViewer). */
(function () {
  "use strict";
  const ID = "ghk";
  const EN = {}, L = (bg, en) => { EN[bg] = en; return bg; };
  const TT = s => (typeof window.T === "function" ? window.T(s) : s);
  const isEN = () => window.PHYS_LANG === "en";
  const fx = (x, d) => { let s = (isFinite(x) ? +x : 0).toFixed(d); if (+s === 0) s = s.replace("-", ""); return (isEN() ? s : s.replace(".", ",")).replace(/^-/, "−"); };
  const frac = q => { const N = 1 / Math.max(1e-9, num(q, 2e-5)), p10 = Math.pow(10, Math.floor(Math.log10(N)) - 1); return String(Math.round(N / p10) * p10).replace(/\B(?=(\d{3})+(?!\d))/g, "\u202f"); };   // 49 514 → 50 000
  const fs = (x, d) => (x > 0 ? "+" : "") + fx(x, d);
  const clamp = (x, a, b) => (x < a ? a : x > b ? b : x);
  const sm = x => (x <= 0 ? 0 : x >= 1 ? 1 : x * x * (3 - 2 * x));
  const num = (v, d) => (typeof v === "number" && isFinite(v) ? v : d);
  const fr = x => x - Math.floor(x);
  const hsh = (k, s) => fr(Math.sin(k * 127.1 + s * 311.7) * 43758.5453);
  const LOW = () => (typeof LOWGPU !== "undefined" && !!LOWGPU) || (typeof navigator !== "undefined" && navigator.maxTouchPoints > 1);
  const isReal = () => !(typeof MK !== "undefined" && MK.real === false);
  const lin = (T, h) => (typeof LIN === "function" ? LIN(T, h) : new T.Color(h).convertSRGBToLinear());
  const RNG = seed => { let s = seed >>> 0; return () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296); };

  // ---------- цветове (spec.colors, 3D_API.md; без зелено и жълто) ----------
  const C = { k: 0x7950f2, na: 0xf76707, cl: 0x4dabf7, clay: 0x9a92a6, atp: 0xff8787, chem: 0xc2566b, el: 0x1c7ed6, gr: 0x343a40, ax: 0xadb5bd, chip: 0xe6ebf3, ghost: 0x868e96 };
  const hx = h => "#" + ("000000" + h.toString(16)).slice(-6);

  // ---------- геометрия на сцената (nm) ----------
  const MW = 40, MD = 6.4, ZF = MD / 2, ZI = 4.6;            // ивица от мембраната 40 × 6,4 nm (срезът минава през белтъците); йоните са в |z| ≤ ZI
  const PX = { k2p: -12, na: -3.5, cl: 4.5, nka: 13 }, PZ = 1.6, NZ = 0.2;   // белтъците по X; каналите са изнесени напред (z = PZ), за да ги пресича срезът
  const MVN = 0.024;                                         // сили: 100 mV = 2,4 nm
  const SC = { y: -11.3, z: ZI + 0.6, x0: -17, x1: 17, v0: -130, v1: 80 };   // скала на Vm пред мембраната
  const sx = v => SC.x0 + (clamp(v, SC.v0, SC.v1) - SC.v0) / (SC.v1 - SC.v0) * (SC.x1 - SC.x0);
  const KION = 0.3;                                          // йони на mmol/L (Na⁺ 142 → 43, K⁺ 140 → 42, Cl⁻ 103 → 31)
  const NQ = 30;                                             // най-много знаци на лист
  // камера за всеки етап: [x, y, z, r, th, phi] и множител за тесен екран
  const FOC = [[-1.6, 0, 0, 41, 0.16, 1.4], [-11.4, 1.2, 0, 20, -0.34, 1.26], [-11.4, 1.2, 0, 20, -0.34, 1.26], [-13.6, 1.3, 0, 19, 0.06, 1.46],
    [-3.5, -1.6, 0, 26, 0, 1.5], [12, -3.4, 0, 33, 0.1, 1.46], [-1.4, -3.2, 0, 43.5, 0.1, 1.44]];
  const FNAR = [1.36, 1.1, 1.1, 1.25, 1.25, 1.2, 1.3];

  // ---------- текстове (BG → EN) ----------
  const TX = {
    title: L("Потенциал на покой в 3D: от градиента до −91 mV", "Resting potential in 3D: from the gradient to −91 mV"),
    intro: L("Истински структури в мащаб: K2P1 (PDB 3UKM) и Na⁺/K⁺-ATP-аза (2ZXE); Na⁺ каналът на изтичане и ClC-1 са схематични. Йоните са уголемени около 4 пъти, а броят им е пропорционален на концентрацията. Знаците „+“ и „−“ са пропорционални на Q: на такъв участък реално са само 1–2.",
      "Real structures to scale: K2P1 (PDB 3UKM) and the Na⁺/K⁺-ATPase (2ZXE); the Na⁺ leak channel and ClC-1 are schematic. Ions are enlarged about 4-fold and their number is proportional to concentration. The “+” and “−” signs are proportional to Q: a patch this size really carries only 1–2."),
    introS: L("Опростени форми на белтъците в мащаб; пората е в цвета на йона. Йоните са уголемени около 4 пъти, а броят им е пропорционален на концентрацията. Знаците „+“ и „−“ са пропорционални на Q: на такъв участък реално са само 1–2.",
      "Simplified protein shapes to scale; the pore has the colour of its ion. Ions are enlarged about 4-fold and their number is proportional to concentration. The “+” and “−” signs are proportional to Q: a patch this size really carries only 1–2."),
    out: L("Вън", "Outside"), cyt: L("Вътре", "Inside"),
    nka: L("Na⁺/K⁺-ATP-аза", "Na⁺/K⁺-ATPase"), nkaOff: L("помпата е спряна", "pump blocked"),
    k2p: L("K2P канал", "K2P channel"),
    naL: L("Na⁺ теч (схема)", "Na⁺ leak (schematic)"), clc: L("ClC-1 (схема)", "ClC-1 (schematic)"),
    chem: L("Химична сила", "Chemical force"), elec: L("Електрична сила", "Electrical force"), chemS: L("Химична", "Chemical"), elecS: L("Електрична", "Electrical"), mmol: L("mmol/L", "mmol/L"),
    kOut: L("K⁺ навън", "K⁺ outward"), kIn: L("K⁺ навътре", "K⁺ inward"), kEq: L("K⁺ в равновесие", "K⁺ at equilibrium"),
    aneg: L("A⁻ (белтъци)", "A⁻ (proteins)"), plus: L("„+“ отвън", "“+” outside"), minus: L("„−“ отвътре", "“−” inside"), plusI: L("„+“ отвътре", "“+” inside"), minusO: L("„−“ отвън", "“−” outside"),
    bal: L("везна", "balance"), balEq: L("везната е в равновесие", "balance is level"),
    inw: L("навътре", "inward"), outw: L("навън", "outward"),
    na3: L("3 Na⁺ навън", "3 Na⁺ out"), k2: L("2 K⁺ навътре", "2 K⁺ in"), pumpV: L("помпа", "pump"), noPump: L("без помпата", "without the pump"),
    hConc: L("mmol/L (вън / вътре)", "mmol/L (out / in)"), hPump: L("помпа", "pump"), hJ: L("отн. ед.", "rel. units"), hChem: L("химична сила", "chemical force"),
    hQ: L("йона/µm²", "ions/µm²"), hFrac: L("от K⁺ в клетката", "of the cell's K⁺"), hDF: L("движеща сила", "driving force"),
    hW: L("тегла", "weights"), cycles: L("цикли: 3 Na⁺ : 2 K⁺ : 1 ATP", "cycles: 3 Na⁺ : 2 K⁺ : 1 ATP"),
    sKo: L("K⁺ вън / вътре", "K⁺ out / in"), sNao: L("Na⁺ вън / вътре", "Na⁺ out / in"), sPump: L("Помпа", "Pump"), sJK: L("Поток K⁺ (J_K)", "K⁺ flux (J_K)"),
    sChemK: L("Химична сила (K⁺)", "Chemical force (K⁺)"), sElK: L("Електрична сила (K⁺)", "Electrical force (K⁺)"), sQ: L("Заряд Q", "Charge Q"), sFrac: L("Дял от K⁺", "Share of K⁺"),
    sDFK: L("Vm − E_K", "Vm − E_K"), sDFNa: L("Vm − E_Na", "Vm − E_Na"), sJNa: L("Поток Na⁺ (J_Na)", "Na⁺ flux (J_Na)"), sGhk: L("GHK (без помпа)", "GHK (no pump)"),
    sVp: L("Принос на помпата", "Pump contribution"), sIp: L("Скорост на помпата", "Pump rate"), sW: L("Тегла K⁺ / Cl⁻ / Na⁺", "Weights K⁺ / Cl⁻ / Na⁺"), xN: L("× нормата", "× normal")
  };
  const SD = [
    ["Помпата създава градиентите", "The pump builds the gradients", "Градиенти", "Gradients", "3 Na⁺ : 2 K⁺",
      "Na⁺/K⁺-ATP-азата изнася 3 Na⁺ и внася 2 K⁺ на цикъл с енергия от ATP. Така K⁺ вътре е 140 mmol/L (вън 4), а Na⁺ вън е 142 mmol/L (вътре 14). Градиентите са запасената енергия, „батерията“ на клетката.",
      "On each cycle the Na⁺/K⁺-ATPase moves 3 Na⁺ out and 2 K⁺ in, powered by ATP. That keeps K⁺ at 140 mmol/L inside (4 outside) and Na⁺ at 142 mmol/L outside (14 inside). The gradients are stored energy, the cell's “battery”."],
    ["K⁺ изтича през K2P каналите", "K⁺ leaks out through K2P channels", "K⁺ изтича", "K⁺ leak", "P_K ≈ 100·P_Na",
      "В покой са отворени главно K⁺ каналите на изтичане (K2P, Kir). Мембраната пропуска K⁺ около 100 пъти по-лесно от Na⁺. K⁺ дифундира навън по концентрационния си градиент: химичната сила го бута нагоре.",
      "At rest mainly the K⁺ leak channels (K2P, Kir) are open. The membrane lets K⁺ through about 100 times more easily than Na⁺. K⁺ diffuses out down its concentration gradient: the chemical force pushes it upward."],
    ["Вътре остава отрицателен заряд", "Negative charge is left inside", "Заряд", "Charge", "Q = C·V",
      "Всеки излязъл K⁺ оставя вътре анион без двойка: белтъците A⁻ не могат да излязат. Зарядите се трупат на тънък слой от двете страни; мембраната е кондензатор (1 µF/cm²). При −90 mV излизат ≈ 5 700 K⁺ на µm², около 1/50 000 от K⁺ в клетката.",
      "Each K⁺ that leaves strands an unpaired anion inside: the proteins A⁻ cannot follow. The charges pile up in a thin layer on either side; the membrane is a capacitor (1 µF/cm²). At −90 mV about 5,700 K⁺ per µm² have left, roughly 1/50,000 of the cell's K⁺."],
    ["Везната: E<sub>K</sub> ≈ −95 mV", "The balance: E<sub>K</sub> ≈ −95 mV", "Везна E_K", "Balance E_K", "−95 mV",
      "Електричната сила расте, докато уравновеси химичната. Тогава нетният поток на K⁺ е нула: това е E<sub>K</sub> по Нернст, 61,5·log(4/140) ≈ −95 mV (Guyton закръгля до −94). Тук V<sub>m</sub> е −91 mV, малко над E<sub>K</sub>, затова K⁺ още изтича бавно.",
      "The electrical force grows until it balances the chemical one. Net K⁺ flux is then zero: this is the Nernst E<sub>K</sub>, 61.5·log(4/140) ≈ −95 mV (Guyton rounds to −94). Here V<sub>m</sub> is −91 mV, slightly above E<sub>K</sub>, so K⁺ still leaks out slowly."],
    ["Na⁺ теч дърпа V<sub>m</sub> към E<sub>Na</sub>", "Na⁺ leak pulls V<sub>m</sub> toward E<sub>Na</sub>", "Na⁺ теч", "Na⁺ leak", "GHK −87 mV",
      "Мембраната пропуска и малко Na⁺ (P<sub>Na</sub>/P<sub>K</sub> ≈ 0,01). За Na⁺ и двете сили сочат навътре (≈ −150 mV), затова и малкият теч изтегля V<sub>m</sub> от E<sub>K</sub> към E<sub>Na</sub>. Дифузионният потенциал по GHK е ≈ −87 mV, а не −95 mV.",
      "The membrane also lets a little Na⁺ through (P<sub>Na</sub>/P<sub>K</sub> ≈ 0.01). For Na⁺ both forces point inward (≈ −150 mV), so even a small leak pulls V<sub>m</sub> from E<sub>K</sub> toward E<sub>Na</sub>. The GHK diffusion potential is ≈ −87 mV, not −95 mV."],
    ["Помпата добавя ≈ −4 mV", "The pump adds ≈ −4 mV", "Помпа −4 mV", "Pump −4 mV", "−4 mV",
      "На всеки цикъл помпата изнася един положителен заряд повече, отколкото внася. Този малък изходящ ток прави V<sub>m</sub> с ≈ 4 mV по-отрицателен: от −87 до ≈ −91 mV. Уабаинът го маха веднага, а градиентите се стопяват много по-бавно.",
      "On every cycle the pump exports one more positive charge than it imports. This small outward current makes V<sub>m</sub> about 4 mV more negative: from −87 to ≈ −91 mV. Ouabain removes it at once, while the gradients run down far more slowly."],
    ["Обобщение: батерии в паралел", "Summary: batteries in parallel", "Обобщение", "Summary", "−91 mV",
      "Всеки йон е батерия с напрежение E<sub>ion</sub>, свързана през своята проводимост. V<sub>m</sub> е претеглената им средна. В модела K⁺ тежи ≈ 70 %, Cl⁻ ≈ 25 %, Na⁺ ≈ 4 %, плюс помпата. Затова V<sub>m</sub> е близо до E<sub>K</sub>; на върха на АП тежестта минава към Na⁺.",
      "Each ion is a battery of voltage E<sub>ion</sub> connected through its own conductance. V<sub>m</sub> is their weighted mean. In the model K⁺ weighs ≈ 70 %, Cl⁻ ≈ 25 %, Na⁺ ≈ 4 %, plus the pump. That is why V<sub>m</sub> sits close to E<sub>K</sub>; at the peak of the AP the weight shifts to Na⁺."]
  ];
  const STG = SD.map((a, i) => { L(a[0], a[1]); L(a[2], a[3]); L(a[5], a[6]); EN["#. " + a[0]] = "#. " + a[1]; [a[4], String(i + 1)].forEach(n => { EN[n + ". " + a[0]] = n + ". " + a[1]; EN[n + ". " + a[2]] = n + ". " + a[3]; EN["<span>" + n + "</span>" + a[2]] = "<span>" + n + "</span>" + a[3]; }); return { t: a[0], short: a[2], badge: a[4], d: a[5] }; });
  L("P_K ≈ 100·P_Na", "P_K ≈ 100·P_Na"); L("GHK −87 mV", "GHK −87 mV"); L("Q = C·V", "Q = C·V"); L("3 Na⁺ : 2 K⁺", "3 Na⁺ : 2 K⁺");

  // ---------- легенда: само това, което е в сцената на етапа (≤ 7 реда) ----------
  const LIP = (window.S1K && S1K.C ? hx(S1K.C.head[0]) : "#f0a39b");
  const LR = {
    lipid: [LIP, L("липиди (мембрана)", "lipids (membrane)")],
    prot: [["#9486a8", "#7f8b9d", hx(C.clay)], L("канали; помпа; аниони A⁻", "channels; pump; anions A⁻"), "box"],
    q: [hx(C.el), L("заряди „+“ / „−“", "“+” / “−” charges"), "box"],
    ions: [[hx(C.na), hx(C.k), hx(C.cl)], L("Na⁺, K⁺, Cl⁻ (с пояс); стрелка = нетен поток", "Na⁺, K⁺, Cl⁻ (belted); arrow = net flux")],
    atp: [hx(C.atp), L("ATP", "ATP")],
    chem: [hx(C.chem), L("химична сила (1 nm ≈ 40 mV)", "chemical force (1 nm ≈ 40 mV)"), "box"],
    el: [hx(C.el), L("електрична сила и заряди „+“/„−“", "electrical force and “+”/“−” charges"), "box"],
    chg: [hx(C.el), L("заряд „+“, изнесен от помпата", "“+” charge exported by the pump"), "box"],
    vm: ["#7f8fc9", L("V_m: вътрешен лист и игла (−90 синьо-сиво → червено)", "V_m: inner leaflet and needle (−90 blue-grey → red)")]
  };
  const LEGS = [["lipid", "prot", "ions", "atp"], ["lipid", "prot", "ions", "chem"], ["lipid", "prot", "ions", "chem", "el", "vm"], ["lipid", "prot", "ions", "chem", "el", "vm"],
    ["lipid", "prot", "ions", "chem", "el", "vm"], ["lipid", "prot", "ions", "atp", "chg", "vm"], ["lipid", "prot", "ions", "atp", "q", "vm"]];
  const sw = (c, sh) => (Array.isArray(c) ? c : [c]).map(x => `<i class="${sh || "dot"}" style="background:${x}"></i>`).join("");
  Object.keys(LR).forEach(k => { const [c, bg, sh] = LR[k], i = sw(c, sh), i1 = sw(Array.isArray(c) ? c[0] : c, sh); EN[i + bg] = i + EN[bg]; EN[i1 + bg] = i1 + EN[bg]; });

  // ---------- MOCK (spec.json → mock) ----------
  const MOCKV = { t: 0, Vm: -90.93, RTF: 26.73, E_K: -95.02, E_Na: 61.92, E_Cl: -90.93, E_Ca: 125.5, Cli_eff: 3.43, Vghk: -86.93, Vpump: -4, Vss: -90.93, Ip: 2.652, IpN: 1,
    DF_K: 4.09, DF_Na: -152.8, DF_Cl: 0, chem_K: 95.02, el_K: -90.93, chem_Na: -61.92, el_Na: -90.93, chem_Cl: -90.93, el_Cl: 90.93, I_K: 2.33, I_Na: -4.98, I_Cl: 0, I_pass: -2.652,
    J_K: 2.33, J_Na: -4.98, J_Cl: 0, g_K: 0.569, g_Na: 0.0326, g_Cl: 0.203, w_K: 0.707, w_Na: 0.0405, w_Cl: 0.2525, V_MN: -89.36, Q: 5676, Qfrac: 2.02e-05 };
  const MOCKP = { Ko: 4, Ki: 140, Nao: 142, Nai: 14, Clo: 103, Cli: 4, Cao: 1.2, Cai: 0.0001, pNa: 0.01, pCl: 0.45, T: 37, pump: 1, clPas: 1, tau: 10, dcell: 20 };
  function MOCK() { return Object.assign({}, MOCKV, { p: Object.assign({}, MOCKP) }); }   // фиксирана снимка на нормата (spec.json → mock), без формули
  function defGet() {
    try { const S = window.__S && window.__S[ID], M = window.__M && window.__M[ID]; if (S && S.s && M && M.derived) return Object.assign({}, S.s, M.derived(S.s, S.p), { p: S.p }); } catch (e) { /* MOCK */ }
    return MOCK();
  }

  // Vm → цвят (същите опорни цветове като vcolor в index.html, но без заделяне на памет)
  let VC = null;
  function vcol(T, v, out) {
    if (!VC) VC = ["#7f8fc9", "#c98a84", "#ff6b6b", "#c8102e"].map(h => new T.Color(h));
    const t = clamp((v + 90) / 120, 0, 1);
    if (t < 0.25) out.copy(VC[0]).lerp(VC[1], t / 0.25); else if (t < 0.6) out.copy(VC[1]).lerp(VC[2], (t - 0.25) / 0.35); else out.copy(VC[2]).lerp(VC[3], (t - 0.6) / 0.4);
    return out;
  }
  const gateOf = P => (P > 0 ? clamp(0.4 + 0.22 * (Math.log10(P) + 2), 0.2, 1) : 0);   // отвореност на вратата ∝ log P

  // ================= изграждане =================
  function build(G, T, ctx, H) {
    const S1 = window.S1K; H.ctx = ctx; ctx.H = H; ctx.G = G; ctx.T = T; if (window.SEC3D && SEC3D[ID]) SEC3D[ID]._ctx = ctx;
    ctx.get = () => (H.get ? H.get() : defGet());
    (window.__cleanups = window.__cleanups || []).push(() => dispose(ctx));
    if (typeof MK !== "undefined") { try { MK.usedView = typeof curView !== "undefined" ? curView : location.hash; } catch (e) { /* */ } }
    const low = ctx.low = LOW(), REAL = ctx.real = isReal(), root = ctx.root = new T.Group(); G.scene.add(root);
    if (low && G.ren && G.ren.setPixelRatio) { const ph = Math.min(screen.width, screen.height) < 600; G.ren.setPixelRatio(Math.min(window.devicePixelRatio || 1, ph ? 1.25 : 1.5)); }
    S1.env(G, { dim: 0.72, exposure: 0.98 });
    { const rim = new T.DirectionalLight(0xcdd6ff, 0.6); rim.position.set(-7, 7, -12); const key = new T.DirectionalLight(0xfff1e6, 0.32); key.position.set(-9, 11, 14); root.add(rim, key); }   // контражур и мека ключова светлина: отделят белтъците от фона
    G.cam.near = 0.5; G.cam.far = 400; G.cam.updateProjectionMatrix();
    const V = (x, y, z) => new T.Vector3(x, y, z);
    Object.assign(ctx, { _a: V(0, 0, 0), _b: V(0, 0, 0), _c: V(0, 0, 0), _s: V(1, 1, 1), _m: new T.Matrix4(), _q: new T.Quaternion(), _q2: new T.Quaternion(), _qz: new T.Quaternion().setFromAxisAngle(V(0, 0, 1), Math.PI / 2), _col: new T.Color(), _cz: V(0, 0, 1) });
    ctx.si = -1; ctx.fr = 0; ctx.t = 0; ctx.ph = 0; ctx.sh = { k: 0, na: 0, cl: 0, el: 0, tilt: 0, need: -90.9, glow: 0 }; ctx.tint = { v: 1e9, a: -1 };

    // --- мембрана (отвори за белтъците) ---
    // тясна ивица без отвори: белтъците са непрозрачни и по-дълбоки от ивицата, затова срезът минава през тях (липидите ги обграждат)
    const holes = [[PX.k2p, 0, 2.3], [PX.na, 0, 2.6], [PX.cl, 0, 2.8], [PX.nka - 0.5, 0, 3.7]];   // само за разполагане на знаците
    const mem = ctx.mem = S1.membrane(T, { w: MW, d: MD, sp: low ? 0.95 : 0.86 }); root.add(mem);
    { // вътрешният лист: индекси и основни цветове (Vm → полупрозрачен оттенък върху естествения корал)
      const hm = mem.userData.heads, n = hm.count, ic = hm.instanceColor, idx = [], m = ctx._m;
      for (let i = 0; i < n; i++) { hm.getMatrixAt(i, m); if (m.elements[13] < 0) idx.push(i); }
      ctx.inner = { hm, idx: Uint16Array.from(idx), base: ic ? Float32Array.from(ic.array) : null };
    }

    // --- белтъци (S1K.protein: глина + оцветена пора) ---
    // фина повърхност на белтъците: зърнистост и „контактна сянка“ при липидите по върховете + шумов релеф (bump) с проекционни UV
    const ntex = (() => { const w = S1.wet(T, 0xffffff, { rep: 1 }), t = w.bumpMap; w.dispose(); return t; })();
    const enrich = g => { const U = g.userData, ms = (U.parts && U.parts.length ? U.parts : U.schema.children);
      ms.forEach(me => { const ge = me.geometry, P = ge.attributes.position, Cc = ge.attributes.color; if (!Cc || ge.userData.rich) return; ge.userData.rich = 1; const uv = new Float32Array(P.count * 2), oy = g.position.y;
        for (let i = 0; i < P.count; i++) { const x = P.getX(i), y = P.getY(i), z = P.getZ(i), ya = Math.abs(y + oy);
          const n = 0.5 + 0.5 * (0.6 * Math.sin(x * 2.3 + y * 1.1) * Math.cos(z * 2.1 - y * 1.7) + 0.4 * Math.sin(x * 5.1 - z * 4.3 + y * 3.7));
          const cs = 1 - 0.46 * Math.exp(-Math.pow((ya - 2.5) / 0.75, 2)), tm = ya < 2.1 ? 1 : 0, k = (0.82 + 0.3 * n) * cs;
          Cc.setXYZ(i, Cc.getX(i) * k * (1 - 0.03 * tm), Cc.getY(i) * k * (1 - 0.09 * tm), Cc.getZ(i) * k * (1 - 0.12 * tm)); uv[i * 2] = x * 0.42 + z * 0.23; uv[i * 2 + 1] = y * 0.42 + z * 0.17; }
        Cc.needsUpdate = true; ge.setAttribute("uv", new T.BufferAttribute(uv, 2));
        const m = me.material; if (!m.bumpMap) { m.bumpMap = ntex; m.bumpScale = low ? 0.045 : 0.06; m.roughnessMap = ntex; m.roughness = 1; m.clearcoat = low ? 0.1 : 0.16; m.clearcoatRoughness = 0.45; m.envMapIntensity = 0.5; if (U.tint) { m.color.copy(U.tint); if (g.userData.glowHex != null) { m.emissive = lin(T, g.userData.glowHex); m.emissiveIntensity = 0.1; } } m.needsUpdate = true; } }); };
    ctx.enrich = enrich;
    const k2p = ctx.k2p = S1.protein(T, ["m/mol/k2p_a.txt", "m/mol/k2p_b.txt"], { pore: { ion: "k", r: 0.62, y0: -2.3, y1: 2.3 }, open: 0, fallback: { r: 2.3, h: 7.4, n: 2, rad: 0.85, off: 0.6, a0: 0 }, onReady: enrich });
    k2p.position.set(PX.k2p, 0, PZ); root.add(k2p);
    { const lu = k2p.userData.lumen; if (lu) { lu.material.depthTest = false; lu.renderOrder = 16; lu.scale.x = lu.scale.z = 0.7; } }   // просветът на пората прозира през белтъка като полупрозрачен слой
    const fbx = REAL ? { seg: [low ? 30 : 40, low ? 22 : 28], lump: 0.15 } : {};   // схематичните канали: неравна „молекулна“ повърхност; цепнатината между субединиците гледа към камерата и показва просвета
    const nal = ctx.nal = S1.protein(T, null, { pore: { ion: "na", r: 0.75, y0: -2.9, y1: 3.0 }, open: 0, fallback: Object.assign({ r: 2.5, h: 7.6, n: 4, rad: 0.5, off: 0.86, a0: Math.PI / 4 }, fbx) }); nal.position.set(PX.na, 0, PZ); root.add(nal);
    const clc = ctx.clc = S1.protein(T, null, { pore: { ion: "cl", r: 0.75, y0: -2.8, y1: 2.9 }, open: 0, fallback: Object.assign({ r: 2.8, h: 7.2, n: 2, rad: 0.6, off: 0.68, a0: 0 }, fbx) }); clc.position.set(PX.cl, 0, PZ + 1.0); root.add(clc);
    ctx.gc = [lin(T, C.gr), lin(T, C.k), lin(T, C.na), lin(T, C.cl)];
    [nal, clc].forEach(g => { const U = g.userData; U.gate.visible = false; U.mouth.visible = false; g.children.forEach(c => { if (c.geometry && c.geometry.type === "CircleGeometry") c.visible = false; }); });   // в схемата вратата се чете от просвета в цепнатината
    const nkU = low ? "m/mol/pump_all.txt" : ["nka_tm", "nka_a", "nka_n", "nka_p", "nka_b", "nka_g"].map(n => "m/mol/" + n + ".txt");
    const nka = ctx.nka = S1.protein(T, nkU, { sites: [[-3.3, -6.3, 1.7, C.atp, 0.62]], fallback: { r: 3.3, h: 8.4, n: 3 }, onReady: enrich }); nka.position.set(PX.nka, 0, NZ); root.add(nka);
    // различими приглушени тонове: каналите лилаво-сиви (с лек нюанс), помпата студено сива; активният белтък леко свети
    // каналите в цвета на йона си (K⁺ виолетов, Na⁺ оранжев, Cl⁻ син), NKA розова; по-светъл множител върху „глината“ + слабо светене
    const tint = (g, hex) => { const m = g.userData.schema.children[0].material, c = lin(T, hex), k = 1.55 / Math.max(0.35, c.r, c.g, c.b); c.multiplyScalar(k).lerp(new T.Color(1, 1, 1), 0.18);
      g.userData.tint = c; m.color.copy(c); m.emissive = lin(T, hex); m.emissiveIntensity = 0.1; g.userData.glowHex = hex; return m; };
    ctx.pm = [tint(k2p, 0x7950f2), tint(nal, 0xf76707), tint(clc, 0x4dabf7), tint(nka, 0xc2566b)]; ctx.nkaT = nka.userData.tint;
    if (REAL) [k2p, nal, clc, nka].forEach(enrich);
    ctx.nkaM = [nka.userData.schema.children[0].material];
    if (!REAL) { const cy = ctx.nkaC = S1.protein(T, null, { fallback: { r: 3.0, h: 5.6, n: 3 } }); cy.position.set(PX.nka - 1.2, -6.2, NZ); root.add(cy); ctx.nkaM.push(cy.userData.schema.children[0].material); }   // цитозолните домейни A/N/P (опростено)

    // --- белтъчни аниони A⁻ (не минават през мембраната) ---
    const AN = ctx.AN = [[-17, -5.7, 1.2, 1.25], [-8.8, -6.4, -1.8, 1.4], [-6.6, -4.5, 2.6, 1.0], [0.6, -6.7, 0.8, 1.35], [4.2, -5.3, -2.4, 1.1], [5.9, -7.2, 2.6, 1.2], [-14.3, -7.5, -2.6, 1.3]];
    { const ge = new T.SphereGeometry(1, low ? 16 : 28, low ? 12 : 20), p = ge.attributes.position;
      for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i), k = 1 + 0.16 * Math.sin(x * 3.1 + y * 1.7) * Math.cos(z * 2.9 - x * 1.3) + 0.1 * Math.sin(y * 5.3 + z * 4.1) + 0.07 * Math.cos(x * 7.7 - y * 6.1 + z * 3.3); p.setXYZ(i, x * k, y * k, z * k); }
      ge.computeVertexNormals();
      const im = ctx.anI = new T.InstancedMesh(ge, S1.wet(T, C.clay, { rep: 1.6, roughness: 0.8, bumpScale: 0.05, clearcoat: low ? 0.05 : 0.14, envMapIntensity: 0.4 }), AN.length); im.frustumCulled = false; root.add(im); }

    // --- йони: бани (∝ концентрацията), преминаващи през каналите, йони на помпата ---
    const taken = AN.map(a => [a[0], a[1], a[2], a[3] + 0.5]);
    const PROT = [[PX.k2p, 3.5, 6.2, -3.6], [PX.na, 3.2, 3.9, -3.9], [PX.cl, 3.5, 3.9, -3.9], [PX.nka - 0.3, 5.6, 7.0, -9.8]];
    const homes = (n, side, seed) => { // side +1 отвън, −1 в цитозола; без застъпване с белтъците и с другите йони
      const R = RNG(seed), out = new Float32Array(n * 3);
      for (let i = 0; i < n; i++) { let x = 0, y = 0, z = 0;
        for (let tr = 0; tr < 60; tr++) { x = -MW / 2 + 0.8 + R() * (MW - 1.6); y = side * (3.7 + R() * 5.2); z = -ZI + R() * 2 * ZI; const md = tr < 40 ? 1.5 : 1.1;
          if (PROT.some(q => Math.abs(x - q[0]) < q[1] && (side > 0 ? y < q[2] : y > q[3]))) continue; if (taken.some(q => Math.hypot(x - q[0], y - q[1], z - q[2]) < (q[3] || md))) continue; break; }
        out[i * 3] = x; out[i * 3 + 1] = y; out[i * 3 + 2] = z; taken.push([x, y, z, 0]); }
      return out;
    };
    const mkPts = n => { const a = []; for (let i = 0; i < n; i++) a.push({ x: 0, y: 0, z: 0, s: 0 }); return a; };
    const MAXN = { naO: 52, naI: 12, kO: 5, kI: 48, clO: 40, clI: 12 }; ctx.MAXN = MAXN;
    ctx.hm = { naO: homes(MAXN.naO, 1, 11), kI: homes(MAXN.kI, -1, 23), clO: homes(MAXN.clO, 1, 37), naI: homes(MAXN.naI, -1, 41), kO: homes(MAXN.kO, 1, 53), clI: homes(MAXN.clI, -1, 67) };
    ctx.bs = {}; Object.keys(MAXN).forEach(k => (ctx.bs[k] = new Float32Array(MAXN[k])));
    const CAP = { na: MAXN.naO + MAXN.naI + 6, k: MAXN.kO + MAXN.kI + 5, cl: MAXN.clO + MAXN.clI + 4 };
    ctx.pool = {}; ctx.pts = {};
    ["na", "k", "cl"].forEach(k => { const im = S1.ions(T, k, CAP[k], { scale: 0.84 }); im.material.color.multiplyScalar(0.66); root.add(im); /* матови, без ореол и без отблясък */ ctx.pool[k] = im; ctx.pts[k] = mkPts(CAP[k]); });
    // „избран“ йон в пората (вижда се през белтъка, за да стъпят стрелките на силите върху него)
    const feat = k => { const im = S1.ions(T, k, 1, { scale: 0.9 }); im.material.color.multiplyScalar(0.7); im.material.depthTest = false; im.material.transparent = true; im.renderOrder = 17; im.visible = false; root.add(im); return im; };
    ctx.fK = feat("k"); ctx.fNa = feat("na"); ctx.fP = [{ x: 0, y: 0, z: 0, s: 1 }];
    ctx.chan = { k: { x: PX.k2p, z: PZ, ph: 0, cap: 1 }, na: { x: PX.na, z: PZ, ph: 0.3, cap: 0 }, cl: { x: PX.cl, z: PZ + 1.0, ph: 0.6, cap: 0 } };

    // --- ATP (матова молекула: аденин и рибоза сиви, фосфатите #ff8787) ---
    { const g = ctx.atp = new T.Group(), ma = S1.mat(T, 0x868e96, { roughness: 0.9 }), mp = S1.mat(T, C.atp, { roughness: 0.85 }), sg = new T.SphereGeometry(1, low ? 10 : 16, low ? 8 : 12);
      const add = (x, y, r, m) => { const me = new T.Mesh(sg, m); me.position.set(x, y, 0); me.scale.setScalar(r); g.add(me); return me; };
      add(-0.62, 0.14, 0.3, ma); add(-0.34, 0.42, 0.25, ma); add(-0.06, 0.08, 0.27, ma); add(0.36, 0, 0.23, mp); add(0.74, 0.1, 0.23, mp); ctx.atpG = add(1.12, 0, 0.23, mp);
      g.scale.setScalar(1.25); g.visible = false; root.add(g); }

    // --- заряди: чипове „+“ / „−“ по двата листа (∝ Q), „−“ на A⁻, един „+“ през помпата ---
    { const NCH = ctx.NCH = 2 * NQ + AN.length + 1;
      const chips = ctx.chips = new T.InstancedMesh(new T.CircleGeometry(0.3, low ? 14 : 22), new T.MeshBasicMaterial({ color: 0x0d0f13, toneMapped: false, transparent: true, opacity: 0.32, depthWrite: false }), NCH);
      const bars = ctx.bars = new T.InstancedMesh(new T.BoxGeometry(0.4, 0.105, 0.02), new T.MeshBasicMaterial({ color: lin(T, 0x3d8fe0), toneMapped: false }), NCH * 2);
      chips.frustumCulled = bars.frustumCulled = false; chips.renderOrder = 10; bars.renderOrder = 11; root.add(chips, bars);
      const P = ctx.chP = new Float32Array(NCH * 3); ctx.chS = new Float32Array(NCH); const X = [];   // два реда до K2P: местата се пълнят от канала навън
      for (let j = 0; X.length < NQ && j < 200; j++) { const x = PX.k2p + (j % 2 ? -1 : 1) * (3.5 + (j >> 1) * 0.9); if (Math.abs(x) > MW / 2 - 0.6 || holes.some(h => Math.abs(x - h[0]) < h[2] + 0.8)) continue; X.push(x); }
      for (let s = 0; s < 2 * NQ; s++) { const side = s < NQ ? 1 : -1; P[s * 3] = X[s % NQ] != null ? X[s % NQ] : 0; P[s * 3 + 1] = side * 2.9; P[s * 3 + 2] = ZF + 0.3; }   // пред среза, по ръба на всеки лист
    }

    // --- стрелки на силите и на нетния поток (S1K.arrow; приглушени, ≥ 4,5 px) ---
    const arr = (hex, w) => { const a = S1.arrow(T, hex, { w: w || 0.075, head: 0.46 }); a.setOpacity(0.78); a.visible = false; root.add(a); return a; };
    ctx.aCK = arr(C.chem); ctx.aEK = arr(C.el); ctx.aCN = arr(C.chem); ctx.aEN = arr(C.el); ctx.jK = arr(C.k, 0.065); ctx.jNa = arr(C.na, 0.065); ctx.aVp = arr(C.el, 0.07);
    ctx.ARR = [ctx.aCK, ctx.aEK, ctx.aCN, ctx.aEN, ctx.jK, ctx.jNa, ctx.aVp];

    // --- котва „везна на силите“ (до K2P): наклон ∝ DF_K, тежести ∝ |химична| и |електрична| ---
    { const g = ctx.bal = new T.Group(), mg = S1.mat(T, C.ax, { roughness: 0.75 }); g.position.set(PX.k2p - 6.6, 2.5, ZF - 0.6); g.scale.setScalar(0.8);
      const ful = new T.Mesh(new T.ConeGeometry(0.42, 1.7, low ? 10 : 18), mg); ful.position.y = 0.85; g.add(ful);
      const beam = ctx.beam = new T.Group(); beam.position.y = 1.72; g.add(beam);
      const bar = new T.Mesh(new T.BoxGeometry(3.7, 0.11, 0.42), mg); beam.add(bar); ctx.beamM = mg;
      const bg = new T.BoxGeometry(0.8, 1, 0.5); bg.translate(0, 0.5, 0);
      ctx.wC = new T.Mesh(bg, S1.wet(T, C.chem, { rep: 1.2, roughness: 0.85, clearcoat: 0.05, bumpScale: 0.03 })); ctx.wC.position.set(-1.35, 0.055, 0); beam.add(ctx.wC);
      ctx.wE = new T.Mesh(bg, S1.wet(T, C.el, { rep: 1.2, roughness: 0.85, clearcoat: 0.05, bumpScale: 0.03 })); ctx.wE.position.set(1.35, 0.055, 0); beam.add(ctx.wE);
      g.visible = false; root.add(g); }

    // --- котва „батерии в паралел“: скала на Vm (−130…+80 mV), резки E_X, игла Vm, батерии с ширина ∝ w_X ---
    { const g = ctx.vs = new T.Group(); g.position.set(0, SC.y, SC.z); g.visible = false; root.add(g);
      const bm = c => new T.MeshBasicMaterial({ color: lin(T, c), toneMapped: false, transparent: true, opacity: 0.92 });
      const am = bm(C.ax); const ax = new T.Mesh(new T.BoxGeometry(SC.x1 - SC.x0 + 0.6, 0.07, 0.07), am); g.add(ax);
      [-100, -50, 0, 50].forEach(v => { const tk = new T.Mesh(new T.BoxGeometry(0.05, 0.42, 0.05), am); tk.position.set(sx(v), -0.2, 0); g.add(tk); const tx = S1.text(T, (v > 0 ? "+" : v < 0 ? "−" : "") + Math.abs(v) + (v === 50 ? " mV" : ""), { size: 0.8, color: "#ced4da" }); tx.position.set(sx(v) + (v === 50 ? 0.6 : 0), -0.95, 0); g.add(tx); (ctx.tkL = ctx.tkL || []).push(tx); });
      const tg = new T.BoxGeometry(0.22, 1.7, 0.22); tg.translate(0, 0.55, 0);
      const cg = new T.CylinderGeometry(0.5, 0.5, 1, low ? 14 : 24); cg.rotateZ(Math.PI / 2);
      const ng = new T.CylinderGeometry(0.26, 0.26, 0.3, low ? 10 : 16); ng.rotateZ(Math.PI / 2);
      const sg = new T.BoxGeometry(0.05, 1, 0.05); sg.translate(0, 0.5, 0);
      ctx.E = {}; [["k", C.k, 5.6], ["cl", C.cl, 4.25], ["na", C.na, 2.9]].forEach(([k, c, row]) => {
        const tick = new T.Mesh(tg, bm(c)); g.add(tick);
        const bat = new T.Group(); bat.position.y = row; bat.visible = false; g.add(bat);
        const m = S1.mat(T, c, { roughness: 0.95, envMapIntensity: 0.08 }), body = new T.Mesh(cg, m), nub = new T.Mesh(ng, S1.mat(T, 0xadb5bd, { roughness: 0.9, envMapIntensity: 0.1 })), band = new T.Mesh(cg, S1.mat(T, C.gr, { roughness: 0.7 }));
        band.scale.set(0.16, 1.03, 1.03); m.color.multiplyScalar(0.72); bat.add(body, nub, band);
        const stem = new T.Mesh(sg, am); stem.position.y = 1.4; stem.scale.y = row - 1.4 - 0.5; stem.visible = false; g.add(stem);
        ctx.E[k] = { tick, bat, body, nub, band, stem, row };
      });
      const nd = ctx.need = new T.Group(); g.add(nd);
      const cone = new T.Mesh(new T.ConeGeometry(0.36, 0.9, low ? 12 : 20), new T.MeshBasicMaterial({ color: 0xffffff, toneMapped: false })); cone.rotation.x = Math.PI; cone.position.y = 0.55; nd.add(cone); ctx.needM = cone.material;
      const st = new T.Mesh(new T.BoxGeometry(0.09, 0.75, 0.09), cone.material); st.position.y = 1.3; nd.add(st);
      const gh = ctx.ghost = new T.Mesh(new T.ConeGeometry(0.26, 0.65, low ? 10 : 16), bm(C.ghost)); gh.rotation.x = Math.PI; gh.position.y = 0.42; gh.visible = false; g.add(gh);
    }

    // --- стълбове на концентрациите до левия ръб (височина ∝ log₁₀[C]) ---
    { const g = ctx.cb = new T.Group(); root.add(g); const bg = new T.BoxGeometry(0.6, 1, 0.6); bg.translate(0, 0.5, 0); ctx.cbar = {};
      [["naO", C.na, -MW / 2 - 1.3, 1], ["naI", C.na, -MW / 2 - 1.3, -1], ["kO", C.k, -MW / 2 - 2.5, 1], ["kI", C.k, -MW / 2 - 2.5, -1]].forEach(([k, c, x, side]) => {
        const me = new T.Mesh(bg, S1.mat(T, c, { roughness: 1, envMapIntensity: 0.05 })); me.material.color.multiplyScalar(0.66); me.position.set(x, side * 2.45, ZF - 0.9); me.userData.side = side; g.add(me); ctx.cbar[k] = me; });
      const base = new T.Mesh(new T.BoxGeometry(2.6, 0.08, 1.1), S1.mat(T, C.ax, { roughness: 0.8 })); base.position.set(-MW / 2 - 1.9, 2.45, ZF - 0.9); const b2 = base.clone(); b2.position.y = -2.45; g.add(base, b2); }

    // --- мащабни ленти (в света) и водещи линии ---
    ctx.sc5 = S1.scale(T, 5, "5 nm", { size: 0.9 }); ctx.sc2 = S1.scale(T, 2, "2 nm", { size: 0.5, th: 0.05 }); root.add(ctx.sc5, ctx.sc2);
    if (G.cv.clientWidth < 520) { // тесен екран: по-едри числа по скалата и по мащабните ленти (≥ 11 px)
      (ctx.tkL || []).forEach(tx => { tx.scale.multiplyScalar(2.1); tx.position.y -= 0.6; }); [ctx.sc5, ctx.sc2].forEach(g => { const l = g.userData.label; if (l) { l.scale.multiplyScalar(2.1); l.position.y *= 1.9; } }); }
    ctx.lead = S1.leaders(T, 8); root.add(ctx.lead.obj);
    ctx.LP = []; for (let k = 0; k < 8; k++) ctx.LP.push(["", V(0, 0, 0), V(0, 0, 0)]); ctx.LA = []; ctx.labOut = []; ctx.lk = []; ctx.sv = { k: 1, ox: 0, oy: SC.y };
    buildHud(ctx);
  }

  // ================= кадър =================
  // бани: първите n от предварително разположените места; плавна поява; топлинно трептене ∝ (T + 273)
  function bulk(P, k, hm, sArr, n, t, amp, dt, seed, exX) {
    const N = sArr.length, r = Math.min(1, dt * 3.5);
    for (let j = 0; j < N; j++) {
      const s = (sArr[j] += ((j < n && !(hm[j * 3] < exX) ? 1 : 0) - sArr[j]) * r), p = P[k++], f = 0.9 + 0.13 * ((j * 7 + seed) % 9), q = j * 1.713 + seed;
      p.x = hm[j * 3] + amp * (Math.sin(t * f + q) + 0.5 * Math.sin(t * f * 2.3 + q * 2.1));
      p.y = hm[j * 3 + 1] + amp * 0.8 * (Math.cos(t * f * 1.2 + q * 1.3) + 0.5 * Math.sin(t * f * 2.7 + q));
      p.z = hm[j * 3 + 2] + amp * (Math.sin(t * f * 0.8 + q * 0.7) + 0.5 * Math.cos(t * f * 1.9 + q * 1.9));
      p.s = s < 0.02 ? 0 : s;
    }
    return k;
  }
  // преминаване през пората: честота ∝ |J|, посока по знака (+ = навън); |J| < 0,05 → поравно в двете посоки. Пътят е по оста на пората.
  function transit(P, k, ch, J, open, dt, slots) {
    const both = Math.abs(J) < 0.05, rate = both ? 0.13 : clamp(Math.abs(J) * 0.11, 0.03, 1.1); ch.ph += dt * rate * (open > 0.15 ? 1 : 0);
    for (let j = 0; j < slots; j++) {
      const q = ch.ph + j / slots, c = Math.floor(q), u = q - c, dir = both ? ((j + c) % 2 ? 1 : -1) : (J > 0 ? 1 : -1), p = P[k++];
      const a0 = hsh(c * 3 + j, 1.3) * 6.283, a1 = hsh(c * 5 + j, 2.9) * 6.283, r0 = 1.6 + 1.6 * hsh(c, j + 7.1), r1 = 2.6 + 1.8 * hsh(c + 2, j + 3.3);
      const x0 = ch.x + r0 * Math.cos(a0), y0 = -dir * (4.6 + 1.2 * hsh(c, j)), z0 = ch.z + 0.6 * r0 * Math.sin(a0);
      const x3 = ch.x + r1 * Math.cos(a1), y3 = dir * (5.4 + 1.6 * hsh(c + 1, j)), z3 = ch.z + 1.6 + 0.5 * r1 * Math.abs(Math.sin(a1));
      const yi = -dir * 2.8, yo = dir * 2.5;
      if (u < 0.3) { const e = sm(u / 0.3); p.x = x0 + (ch.x - x0) * e; p.y = y0 + (yi - y0) * e; p.z = z0 + (ch.z - z0) * e; }
      else if (u < 0.68) { const e = (u - 0.3) / 0.38; p.x = ch.x; p.y = yi + (yo - yi) * e; p.z = ch.z; }
      else { // излизане: квадратична крива; при K2P (шапка над пората) йонът излиза странично под шапката
        const e = sm((u - 0.68) / 0.32), sd = ch.cap && dir > 0 ? ((j + c) % 2 ? 1 : -1) : 0, cx = ch.x + (sd ? 0 : (x3 - ch.x) * 0.2), cy = yo + dir * (sd ? 0.5 : 1.4), cz = ch.z + (sd ? sd * 3.0 : 0.5), ze = sd ? ch.z + sd * Math.abs(z3 - ch.z) : z3, a = (1 - e) * (1 - e), b = 2 * e * (1 - e), d = e * e;
        p.x = a * ch.x + b * cx + d * x3; p.y = a * yo + b * cy + d * y3; p.z = a * ch.z + b * cz + d * ze; }
      p.s = sm(Math.min(u / 0.08, (1 - u) / 0.1, 1)) * (open > 0.15 ? 1 : 0);
    }
    return k;
  }
  // цикъл на помпата (фаза 0..1): 3 Na⁺ от цитозола → навън, после 2 K⁺ отвън → в цитозола; пътят минава през трансмембранния домейн
  function pumpIons(ctx, Pn, kn, Pk, kk, f, on) {
    const X = PX.nka - 0.9, Z = NZ + 1.0;
    for (let j = 0; j < 3; j++) { const p = Pn[kn++], ax = X - 3.6 + (j - 1) * 1.2, ay = -3.9 - 0.5 * j, az = 4.2, sy = -0.7 + j * 0.6, ox = X - 2.2 + (j - 1) * 2.0, oy = 6.2 + 0.5 * (j % 2), oz = 3.4; let s = 1;
      if (f < 0.3) { const e = sm((f - j * 0.025) / 0.22); p.x = ax + (X - ax) * e; p.y = ay + (sy - ay) * e; p.z = az + (Z - az) * e; s = sm(f / 0.05); }
      else if (f < 0.37) { p.x = X; p.y = sy; p.z = Z; }
      else if (f < 0.62) { const e = sm((f - 0.37 - j * 0.02) / 0.15), a = (1 - e) * (1 - e), b = 2 * e * (1 - e), d = e * e; p.x = a * X + b * X + d * ox; p.y = a * sy + b * 4.6 + d * oy; p.z = a * Z + b * Z + d * oz; s = 1 - sm((f - 0.55) / 0.07); }
      else { p.x = ox; p.y = oy; p.z = oz; s = 0; }
      p.s = on ? s : 0; }
    for (let j = 0; j < 2; j++) { const p = Pk[kk++], bx = X + (j ? 0.4 : -2.6), by = 6.6 + 0.5 * j, bz = 3.4, sy = -0.3 + j * 0.7, ix = X - 4.4 + j * 1.3, iy = -4.2 - 0.6 * j, iz = 4.2; let s = 1;
      if (f < 0.5) { p.x = bx; p.y = by; p.z = bz; s = 0; }
      else if (f < 0.76) { const e = sm((f - 0.5 - j * 0.03) / 0.2), a = (1 - e) * (1 - e), b = 2 * e * (1 - e), d = e * e; p.x = a * bx + b * X + d * X; p.y = a * by + b * 4.6 + d * sy; p.z = a * bz + b * Z + d * Z; s = sm((f - 0.5) / 0.05); }
      else if (f < 0.81) { p.x = X; p.y = sy; p.z = Z; }
      else { const e = sm((f - 0.81 - j * 0.02) / 0.13); p.x = X + (ix - X) * e; p.y = sy + (iy - sy) * e; p.z = Z + (iz - Z) * e; s = 1 - sm((f - 0.94) / 0.06); }
      p.s = on ? s : 0; }
  }
  function chip(ctx, i, x, y, z, s, plus, nd) { // чип със знак, обърнат към камерата
    const m = ctx._m, a = ctx._a, sc = ctx._s, cz = ctx._cz, q = ctx._q;
    a.set(x, y, z); if (nd) sc.set(0, 0, 0); else sc.set(s, s, s); m.compose(a, q, sc); ctx.chips.setMatrixAt(i, m);
    a.addScaledVector(cz, 0.03); sc.set(s, s, s); m.compose(a, q, sc); ctx.bars.setMatrixAt(i * 2, m);
    if (!plus) sc.set(0, 0, 0); m.compose(a, ctx._q2, sc); ctx.bars.setMatrixAt(i * 2 + 1, m);
  }
  function vArrow(ctx, a, x, y, z, mv, on, sep) { // вертикална стрелка: дължина ∝ |mV|, посока по знака (+ = навън, горе); тръгва от ръба на йона
    if (!on || Math.abs(mv) < 1.5) { a.visible = false; return; }
    const d = mv > 0 ? 1 : -1, len = Math.abs(mv) * MVN; ctx._a.set(x, y + d * sep, z); ctx._b.set(x, y + d * (sep + len), z); a.set(ctx._a, ctx._b); a.visible = true; a.fit(ctx.G.cam, ctx.vh, 4.5);
  }

  function lumen(ctx, U, ci, a, sch) { U.lumen.material.color.copy(ctx.gc[0]).lerp(ctx.gc[ci], a); U.lumen.material.opacity = (sch ? 0.1 : 0.02) + (sch ? 0.34 : 0.12) * a; if (sch) U.plug.visible = false; }
  // „избраният“ йон минава през пората: фазата идва от потока (∝ |J|), посоката от знака
  function mover(im, q, x, ph, J, on, arr) { im.visible = on; if (!on) return; const u = fr(ph * 1.5), d = J < -0.05 ? -1 : 1; q.x = x; q.y = d * (-3.1 + 6.2 * u); q.z = PZ; q.s = sm(Math.min(u / 0.12, (1 - u) / 0.12, 1)); im.put(arr); }
  const SHOW = [[1, 0, 0, 1], [1, 0, 0, 0], [1, 0, 0, 0], [1, 0, 0, 0], [0, 1, 0, 0], [0, 0, 0, 1], [1, 1, 1, 1]];   // етап → K2P, Na⁺ теч, ClC-1, помпа
  const ACT = [3, 0, 0, 0, 1, 3, -1];                                                                                // активният белтък (леко свети)
  function update(ctx, i, u, dt) {
    const S = ctx.S = ctx.get() || {}, p = S.p || MOCKP, T = ctx.T, G = ctx.G; dt = clamp(dt, 0, 0.05); ctx.t += dt; ctx.fr++; const t = ctx.t, sh = ctx.sh;
    if (i !== ctx.si) { ctx.si = i; legend(ctx, i); ctx.lk.length = 0; }
    ctx.vh = G.cv.clientHeight || 460;
    const Vm = num(S.Vm, -90.9), EK = num(S.E_K, -95), ENa = num(S.E_Na, 61.9), ECl = num(S.E_Cl, -90.9), Vghk = num(S.Vghk, -86.9), IpN = clamp(num(S.IpN, 1), 0, 3);
    const chK = num(S.chem_K, -EK), elK = num(S.el_K, Vm), chNa = num(S.chem_Na, -ENa), elNa = num(S.el_Na, Vm), JK = num(S.J_K, 0), JNa = num(S.J_Na, 0), JCl = num(S.J_Cl, 0), Q = Math.max(0, num(S.Q, 0));
    const r4 = Math.min(1, dt * 3), V = SHOW[i];
    // видимост по етап: по един ясен обект; K2P е отворен винаги (канал на изтичане), Na⁺ течът и ClC-1 влизат в разказа в етапи 5 и 7
    ctx.k2p.visible = !!V[0]; ctx.nal.visible = !!V[1]; ctx.clc.visible = !!V[2]; ctx.nka.visible = !!V[3]; if (ctx.nkaC) ctx.nkaC.visible = !!V[3];
    for (let q = 0; q < 4; q++) { const m = ctx.pm[q], tg = ACT[i] === q ? 0.16 : 0; m.emissiveIntensity += (tg - m.emissiveIntensity) * r4; }
    sh.k += ((V[0] ? 1 : 0) - sh.k) * r4; sh.na += ((V[1] ? gateOf(num(p.pNa, 0.01)) : 0) - sh.na) * r4; sh.cl += ((V[2] ? gateOf(num(p.pCl, 0.45)) : 0) - sh.cl) * r4;
    // „разказ“: зарядът и електричната сила растат до стойността от модела (етапи 3–4)
    const elT = i < 2 ? 0 : i === 2 ? sm(u / 0.75) : i === 3 ? 0.5 + 0.5 * sm(u / 0.6) : 1; sh.el += (elT - sh.el) * Math.min(1, dt * 6); const el = sh.el;
    ctx.k2p.userData.setGate(sh.k); ctx.nal.userData.setGate(sh.na); ctx.clc.userData.setGate(sh.cl);
    lumen(ctx, ctx.k2p.userData, 1, sh.k, 0); lumen(ctx, ctx.nal.userData, 2, Math.min(1, sh.na * 1.6), 1); lumen(ctx, ctx.clc.userData, 3, Math.min(1, sh.cl * 1.6), 1);

    // камера → ориентация на знаците
    ctx._q.copy(G.cam.quaternion); ctx._q2.copy(ctx._q).multiply(ctx._qz); ctx._cz.set(0, 0, 1).applyQuaternion(ctx._q);

    // --- помпа: фаза ∝ IpN; при IpN = 0 спира и потъмнява ---
    ctx.ph += dt * 0.26 * IpN; const f = fr(ctx.ph), pOn = IpN > 0.02 && !!V[3], gk = 0.5 + 0.5 * Math.min(1, IpN);
    if (ctx.nkaG !== gk) { ctx.nkaG = gk; ctx.nkaM.forEach(m => m.color.copy(ctx.nkaT).multiplyScalar(gk)); }
    { const g = ctx.atp, X = PX.nka; let s = 0, e = 0, dk = 0;
      if (f < 0.2) { e = sm(f / 0.18); s = sm(f / 0.05); } else if (f < 0.42) { e = 1; s = 1; dk = 1; } else if (f < 0.58) { e = 1 - sm((f - 0.42) / 0.16); s = 1 - sm((f - 0.5) / 0.08); }
      g.visible = pOn && s > 0.02; g.position.set(X - 6.6 + 3.0 * e, -9.0 + 2.6 * e, 4.0 - 1.7 * e); g.scale.setScalar(1.25 * Math.max(0.01, s)); g.rotation.z = 0.5 + t * 0.4 * (1 - e); ctx.atpG.visible = f < 0.42;   // след хидролизата си тръгва ADP
      ctx.nka.userData.setSite(0, pOn ? dk : 0); }

    // --- йони: в близък план фоновите са наполовина (съотношенията се запазват) ---
    const amp = 0.36 * (num(p.T, 37) + 273.15) / 310.15, Pn = ctx.pts.na, Pk = ctx.pts.k, Pc = ctx.pts.cl, MX = ctx.MAXN, fI = (i === 0 || i === 6 ? 1 : 0.5) * KION, exX = i === 3 ? -14.6 : -1e9;
    let kn = bulk(Pn, 0, ctx.hm.naO, ctx.bs.naO, clamp(Math.round(num(p.Nao, 0) * fI), 1, MX.naO), t, amp, dt, 1, exX); kn = bulk(Pn, kn, ctx.hm.naI, ctx.bs.naI, clamp(Math.round(num(p.Nai, 0) * fI), 1, MX.naI), t, amp, dt, 2, -1e9);
    let kk = bulk(Pk, 0, ctx.hm.kO, ctx.bs.kO, clamp(Math.round(num(p.Ko, 0) * fI), 1, MX.kO), t, amp, dt, 3, exX); kk = bulk(Pk, kk, ctx.hm.kI, ctx.bs.kI, clamp(Math.round(num(p.Ki, 0) * fI), 1, MX.kI), t, amp, dt, 4, -1e9);
    let kc = bulk(Pc, 0, ctx.hm.clO, ctx.bs.clO, clamp(Math.round(num(p.Clo, 0) * fI), 1, MX.clO), t, amp, dt, 5, exX); kc = bulk(Pc, kc, ctx.hm.clI, ctx.bs.clI, clamp(Math.round(clamp(num(S.Cli_eff, 3.4), 2, 40) * fI), 1, MX.clI), t, amp, dt, 6, -1e9);
    kn = transit(Pn, kn, ctx.chan.na, JNa, sh.na, dt, 3); kk = transit(Pk, kk, ctx.chan.k, JK, sh.k, dt, 3); kc = transit(Pc, kc, ctx.chan.cl, JCl, sh.cl, dt, 4);
    pumpIons(ctx, Pn, kn, Pk, kk, f, pOn);
    ctx.pool.na.put(Pn); ctx.pool.k.put(Pk); ctx.pool.cl.put(Pc);

    // --- A⁻: бавно трептене ---
    { const im = ctx.anI, m = ctx._m, a = ctx._a, sc = ctx._s;
      for (let j = 0; j < ctx.AN.length; j++) { const A = ctx.AN[j]; a.set(A[0] + 0.12 * Math.sin(t * 0.5 + j), A[1] + 0.1 * Math.cos(t * 0.43 + j * 2), A[2]); sc.set(A[3] * 1.1, A[3] * 0.9, A[3]); m.makeRotationY(j * 1.9 + 0.08 * Math.sin(t * 0.3 + j)); m.scale(sc); m.setPosition(a); im.setMatrixAt(j, m); }
      im.instanceMatrix.needsUpdate = true; }

    // --- заряди: два къси реда до K2P, брой ∝ Q (× „разказа“); при Vm > 0 знаците си разменят страните ---
    { const n = clamp(Math.round(Q / 5676 * 14 * el), 0, NQ), P = ctx.chP, cs = ctx.chS, neg = Vm < 0, rr = Math.min(1, dt * 5);
      for (let s = 0; s < 2 * NQ; s++) { const on = (s < NQ ? s : s - NQ) < n; cs[s] += ((on ? 1 : 0) - cs[s]) * rr; chip(ctx, s, P[s * 3], P[s * 3 + 1], P[s * 3 + 2], cs[s] < 0.02 ? 0 : cs[s], (s < NQ) === neg); }
      for (let j = 0; j < ctx.AN.length; j++) { const A = ctx.AN[j]; chip(ctx, 2 * NQ + j, A[0] + 0.12 * Math.sin(t * 0.5 + j) + A[3] * 0.55, A[1] + A[3] * 0.62, A[2] + A[3] * 0.8, 1.25, false, true); }
      { const k = 2 * NQ + ctx.AN.length, on = i >= 5 && pOn, e = sm((f - 0.37) / 0.17), s = on && f > 0.3 && f < 0.66 ? sm((f - 0.3) / 0.05) * (1 - sm((f - 0.58) / 0.08)) : 0; chip(ctx, k, PX.nka - 5.6, -3.15 + 6.3 * e, ZF + 0.3, s * 1.3, true); }   // един „+“ на цикъл излиза през помпата
      ctx.chips.instanceMatrix.needsUpdate = true; ctx.bars.instanceMatrix.needsUpdate = true; }

    // --- вътрешният лист: оттенък по Vm (× „разказа“) ---
    { const vS = Vm * el, a = i >= 2 ? 0.42 : 0, tn = ctx.tint, I = ctx.inner;
      if (I.base && (Math.abs(vS - tn.v) > 0.6 || Math.abs(a - tn.a) > 0.01)) { tn.v = vS; tn.a = a; const c = vcol(T, vS, ctx._col).convertSRGBToLinear(), arr = I.hm.instanceColor.array, b = I.base, id = I.idx;
        for (let k = 0; k < id.length; k++) { const o = id[k] * 3; arr[o] = b[o] + (c.r - b[o]) * a; arr[o + 1] = b[o + 1] + (c.g - b[o + 1]) * a; arr[o + 2] = b[o + 2] + (c.b - b[o + 2]) * a; }
        I.hm.instanceColor.needsUpdate = true; } }

    // --- един йон ясно минава през пората; силите са стрелки до оста (дължина ∝ mV) ---
    const kF = i >= 1 && i <= 3, nF = i === 4, KY = 0.7, NY = 1.2;
    mover(ctx.fK, ctx.fP[0], PX.k2p, ctx.chan.k.ph, JK, kF, ctx.fP); mover(ctx.fNa, ctx.fP[0], PX.na, ctx.chan.na.ph, JNa, nF && sh.na > 0.15, ctx.fP);
    vArrow(ctx, ctx.aCK, PX.k2p - 0.95, KY, PZ, chK, kF, 0.05); vArrow(ctx, ctx.aEK, PX.k2p + 0.95, KY, PZ, elK * el, kF && i >= 2, 0.05);
    vArrow(ctx, ctx.aCN, PX.na - 1.0, NY, PZ, chNa, nF, 0.05); vArrow(ctx, ctx.aEN, PX.na + 1.0, NY, PZ, elNa, nF, 0.05);
    { const a = ctx.jK, on = i === 1 && Math.abs(JK) > 0.05; a.visible = on; if (on) { const L2 = clamp(Math.abs(JK) * 0.55, 0.5, 4), d = JK > 0 ? 1 : -1; ctx._a.set(PX.k2p + 3.8, -d * L2 / 2, ZF + 0.3); ctx._b.set(PX.k2p + 3.8, d * L2 / 2, ZF + 0.3); a.set(ctx._a, ctx._b); a.fit(G.cam, ctx.vh, 4.5); } }   // нетен поток: дължина ∝ |J|
    ctx.jNa.visible = false;

    // --- везна (етап 4): наклон ∝ (химична + електрична) = DF_K, ограничен до ±30°; под 1 mV е хоризонтална и пората светва ---
    { const on = i === 3; ctx.bal.visible = on; const df = chK + elK * el; ctx.dfS = df;
      const tg = clamp(df * 1.5, -30, 30) * Math.PI / 180 * (Math.abs(df) < 1 ? 0 : 1); sh.tilt += (tg - sh.tilt) * Math.min(1, dt * 5); ctx.beam.rotation.z = sh.tilt;
      ctx.wC.scale.y = Math.max(0.05, Math.abs(chK) * 0.014); ctx.wE.scale.y = Math.max(0.05, Math.abs(elK * el) * 0.014);
      const lv = on && Math.abs(df) < 1 ? 1 : 0; sh.glow += (lv - sh.glow) * Math.min(1, dt * 4); const mo = ctx.k2p.userData.mouth; if (mo) { mo.material.emissive.copy(mo.material.color); mo.material.emissiveIntensity = 0.9 * sh.glow; } ctx.level = lv; }

    // --- ос на Vm: етап 5 компактна под Na⁺ канала (E_K, GHK, E_Na); етап 6 увеличена ×3 под помпата (само GHK → Vm); етап 7 цяла с батериите ---
    { const on = i >= 4, sv = ctx.sv; ctx.vs.visible = on;
      if (on) { sv.k = i === 4 ? 0.62 : i === 5 ? 3 : 1; sv.ox = i === 4 ? PX.na - 0.62 * sx(-16) : i === 5 ? PX.nka + 3 - 3 * sx(-89) : 0; sv.oy = i === 4 ? -5.4 : i === 5 ? -9.8 : SC.y;
        ctx.vs.scale.set(sv.k, 1, 1); ctx.vs.position.set(sv.ox, sv.oy, SC.z); const nk = i === 6 ? 1.5 : 1.1; ctx.need.scale.set(nk / sv.k, nk, nk); ctx.ghost.scale.set(1.2 / sv.k, 1.2, 1.2); ctx.E.k.tick.scale.x = ctx.E.na.tick.scale.x = ctx.E.cl.tick.scale.x = 1 / sv.k;   // оста се разтяга само по X
        if (ctx.tkS !== (i === 6)) { ctx.tkS = i === 6; (ctx.tkL || []).forEach(x => (x.visible = i === 6)); }
        const nT = i === 4 ? EK + (Vghk - EK) * sm(u / 0.7) : i === 5 ? Vghk + (Vm - Vghk) * sm(u / 0.7) : Vm; sh.need += (nT - sh.need) * Math.min(1, dt * 8); ctx.need.position.x = sx(sh.need); vcol(T, sh.need, ctx.needM.color);
        const E = ctx.E, bt = i === 6;
        setE(E.k, sx(EK), i !== 5, bt, num(S.w_K, 0)); setE(E.cl, sx(ECl), bt, bt, num(S.w_Cl, 0)); setE(E.na, sx(ENa), i !== 5, bt, num(S.w_Na, 0));
        const gh = i === 5 && Math.abs(Vm - Vghk) > 0.3; ctx.ghost.visible = gh; ctx.ghost.position.x = sx(Vghk);
        const av = ctx.aVp; av.visible = gh; if (gh) { ctx._a.set(sv.ox + sv.k * sx(Vghk), sv.oy + 2.3, SC.z); ctx._b.set(sv.ox + sv.k * sx(sh.need), sv.oy + 2.3, SC.z); if (Math.abs(ctx._b.x - ctx._a.x) < 0.15) av.visible = false; else { av.set(ctx._a, ctx._b); av.fit(G.cam, ctx.vh, 4.5); } }
      } else ctx.aVp.visible = false; }

    // --- стълбове на концентрациите (етап 1): ЛИНЕЙНА скала, 0,04 nm на mmol/L ---
    { const on = i === 0; ctx.cb.visible = on;
      if (on) { const B = ctx.cbar; setBar(B.naO, p.Nao); setBar(B.naI, p.Nai); setBar(B.kO, p.Ko); setBar(B.kI, p.Ki); } }

    // --- мащабни ленти ---
    { const big = i === 0 || i >= 5; ctx.sc5.visible = big; ctx.sc2.visible = !big; const F = FOC[i];
      const nar = G.cv.clientWidth < 520, kx = nar ? 0.2 : big ? 0.42 : 0.33; if (i === 4 && !nar) ctx.sc2.position.set(PX.na + 10.2, 4.3, ZF + 0.4); else if (i === 5 && !nar) ctx.sc5.position.set(PX.nka + 10.6, -3.6, ZF + 0.4); else (big ? ctx.sc5 : ctx.sc2).position.set(F[0] + F[3] * kx, F[1] - F[3] * (nar ? 0.34 : big ? 0.275 : 0.2), ZF + 0.4); }

    labels(ctx, i, S, p, Vm, EK, ENa, ECl, Vghk, chK, elK * el, chNa, elNa, JK, IpN);
    hudUpd(ctx, S, p, i);
  }
  function setBar(me, c) { const h = Math.max(0.1, 0.04 * num(c, 0)); me.scale.y = h; me.position.y = me.userData.side > 0 ? 2.5 : -2.5 - h; me.userData.h = h; }
  function setE(e, x, show, bt, w) { w = clamp(w, 0, 1); bt = bt && w > 0.002; e.tick.position.x = x; e.tick.visible = show; e.bat.visible = bt; e.stem.visible = bt;
    if (bt) { const len = 0.8 + 5.4 * w; e.bat.position.x = x; e.stem.position.x = x; e.body.scale.x = len; e.nub.position.x = len / 2 + 0.14; e.band.position.x = -len / 2 + 0.3; } }

  // ---------- етикети с водещи линии (≤ 6; на тесен екран ≤ 4), подредени по важност ----------
  // Ключът на кеша е само етап + език + име; текстът с числата се опреснява на всеки 10 кадъра и се сменя само ако е различен.
  function labels(ctx, i, S, p, Vm, EK, ENa, ECl, Vghk, chK, elK, chNa, elNa, JK, IpN) {
    const LA = ctx.LA, LP = ctx.LP, nar = ctx.G.cv.clientWidth < 520, max = nar ? 4 : 6, tick = ctx.fr % 10 === 0, lang = window.PHYS_LANG || "", mV = " mV", sv = ctx.sv; let n = 0; LA.length = 0;
    const add = (name, mk, ax, ay, az, lx, ly, lz) => { if (n >= max) return; const e = LP[n], key = i + lang + name; if (ctx.lk[n] !== key || tick) { ctx.lk[n] = key; const tx = mk(); if (e[0] !== tx) e[0] = tx; } e[1].set(ax, ay, az); e[2].set(lx, ly, lz != null ? lz : az); LA.push(e); n++; };
    const X = v => sv.ox + sv.k * sx(v), Y = d => sv.oy + d, a0 = Math.abs;
    if (i === 0) {
      const B = ctx.cbar, off = IpN < 0.02;
      add("nka", () => TT(TX.nka) + (off ? " — " + TT(TX.nkaOff) : ""), PX.nka - 1, 5.6, 1, PX.nka - 5.5, 9.6, 0);
      add("na", () => "Na⁺ " + fx(num(p.Nao, 0), 0) + " / " + fx(num(p.Nai, 0), 0) + " " + TT(TX.mmol), B.naO.position.x, 2.5 + (B.naO.userData.h || 5), ZF - 0.9, -MW / 2 + 3.4, 9.6, 0);
      add("k", () => "K⁺ " + fx(num(p.Ko, 0), 1) + " / " + fx(num(p.Ki, 0), 0) + " " + TT(TX.mmol), B.kI.position.x, -2.5 - (B.kI.userData.h || 5), ZF - 0.9, -MW / 2 + 1.5, -9.6, 0);
      add("k2p", () => TT(TX.k2p), PX.k2p, 5.4, PZ, PX.k2p + 2.5, 8.6, 0);
      add("out", () => TT(TX.out), 2, 7.4, -ZF, 2, 7.4); add("cyt", () => TT(TX.cyt), 2, -8.6, -ZF, 2, -8.6);
    } else if (i === 1) {
      add("ch", () => TT(TX.chem) + " " + fx(a0(chK), 0) + mV, PX.k2p - 0.95, 0.7 + Math.sign(chK) * 1.5, PZ, PX.k2p - 6.2, 3.4, PZ);
      add("j", () => TT(JK > 0.05 ? TX.kOut : JK < -0.05 ? TX.kIn : TX.kEq), PX.k2p + 3.8, 0, ZF + 0.3, PX.k2p + 6.6, -1.4, ZF + 0.3);
      add("k2p", () => TT(TX.k2p), PX.k2p + 1.6, 4.6, PZ, PX.k2p + 5.4, 6.2, PZ);
      add("out", () => TT(TX.out), -4.6, 4.4, -ZF, -4.6, 4.4); add("cyt", () => TT(TX.cyt), -5.2, -4.2, -ZF, -5.2, -4.2);
    } else if (i === 2) {
      const A = ctx.AN[2];
      add("el", () => TT(TX.elec) + " " + fx(a0(elK), 0) + mV, PX.k2p + 0.95, 0.7 + Math.sign(elK || -1) * 1.2, PZ, PX.k2p + 7.2, -1.9, PZ);
      add("ch", () => TT(TX.chem) + " " + fx(a0(chK), 0) + mV, PX.k2p - 0.95, 0.7 + Math.sign(chK) * 1.5, PZ, PX.k2p - 6.2, 3.4, PZ);
      add("an", () => TT(TX.aneg), A[0], A[1], A[2] + A[3], A[0] + 3.2, A[1] + 0.4, A[2]);
      add("out", () => TT(TX.out), -4.6, 4.4, -ZF, -4.6, 4.4);
      add("k2p", () => TT(TX.k2p), PX.k2p + 1.6, 4.6, PZ, PX.k2p + 5.4, 6.2, PZ);
    } else if (i === 3) {
      const b = ctx.bal.position, bs = ctx.bal.scale.x, by = b.y + 1.72 * bs;
      add("wc", () => fx(a0(chK), 0) + mV, b.x - 1.35 * bs, by + 0.9, b.z, b.x - 1.9 * bs, by + 2.1, b.z);
      add("we", () => fx(a0(elK), 0) + mV, b.x + 1.35 * bs, by + 0.9, b.z, b.x + 1.9 * bs, by + 2.1, b.z);
      add("ch", () => TT(TX.chemS), PX.k2p - 0.95, 0.7 + Math.sign(chK) * 1.7, PZ, PX.k2p + 5.0, 4.4, PZ);
      add("el", () => TT(TX.elecS), PX.k2p + 0.95, 0.7 + Math.sign(elK || -1) * 1.5, PZ, PX.k2p + 5.0, -2.4, PZ);
      add("k2p", () => TT(TX.k2p), PX.k2p + 1.4, 4.9, PZ, PX.k2p + 4.2, 6.6, PZ);
    } else if (i === 4) {
      // сумата със знаците: еднопосочните сили се събират, срещуположните се изваждат; резултатът е |DF_Na| и посоката му
      const net = chNa + elNa, same = chNa * elNa >= 0, dn = net < 0;
      add("f", () => "Na⁺: " + fx(a0(chNa), 0) + (same ? " + " : " − ") + fx(a0(elNa), 0) + " = " + fx(a0(num(S.DF_Na, net)), 0) + mV + " " + TT(dn ? TX.inw : TX.outw), PX.na - 1.0, 0.4, PZ, PX.na - 7.4, 3.9, PZ);
      add("vm", () => "GHK " + fx(ctx.sh.need, 0) + mV, X(ctx.sh.need), Y(1.9), SC.z, X(ctx.sh.need) + 2.6, Y(1.9) + 1.5, SC.z);
      add("ena", () => "E<sub>Na</sub> " + fs(ENa, 0) + mV, X(ENa), Y(1.4), SC.z, X(ENa), Y(1.4) + 1.3, SC.z);
      add("ek", () => "E<sub>K</sub> " + fx(EK, 0) + mV, X(EK), Y(1.4), SC.z, X(EK) - 2.4, Y(1.4) + 1.3, SC.z);
      add("na", () => TT(TX.naL), PX.na + 1.4, 3.6, PZ, PX.na + 5.6, 4.6, PZ);
    } else if (i === 5) {
      const off = IpN < 0.02, xn = X(ctx.sh.need), xg = X(Vghk);
      if (!off) { add("na3", () => TT(TX.na3), PX.nka - 3.1, 6.2, 3.4, PX.nka - 8.6, 4.6, 3.4); add("k2", () => TT(TX.k2), PX.nka - 4.6, -4.6, 4.2, PX.nka - 9.4, -5.2, 4.2); }
      add("vp", () => TT(TX.pumpV) + " " + fx(num(S.Vpump, 0), 1) + mV, (xg + xn) / 2, sv.oy + 2.5, SC.z, (xg + xn) / 2, sv.oy + 4.4, SC.z);
      add("vm", () => fx(ctx.sh.need, 1) + mV, xn, sv.oy + 1.2, SC.z, xn - 4.2, sv.oy + 2.6, SC.z);
      if (Math.abs(Vm - Vghk) > 0.3) add("gh", () => fx(Vghk, 1) + mV, xg, sv.oy + 1.0, SC.z, xg + 4.2, sv.oy + 2.6, SC.z);
      add("nka", () => TT(TX.nka) + (off ? " — " + TT(TX.nkaOff) : ""), PX.nka + 2.6, 4.4, NZ + 2, PX.nka + 7.6, 4.4, NZ + 2);
    } else {
      const pc = x => fx(100 * num(x, 0), 0) + " %", E = ctx.E;
      add("vm", () => "V<sub>m</sub> " + fx(Vm, 1) + mV, X(Vm), Y(1.6), SC.z, X(Vm) + 5.6, Y(1.3), SC.z);
      add("wk", () => "K⁺ " + pc(S.w_K) + " · " + fx(EK, 0) + mV, X(EK) - 1.6, Y(E.k.row), SC.z, X(EK) - 6.8, Y(E.k.row) + 0.4, SC.z);
      add("wcl", () => "Cl⁻ " + pc(S.w_Cl) + " · " + fx(ECl, 0) + mV, X(ECl) + 0.9, Y(E.cl.row), SC.z, X(ECl) + 6.4, Y(E.cl.row) + 0.3, SC.z);
      add("wna", () => "Na⁺ " + pc(S.w_Na) + " · " + fs(ENa, 0) + mV, X(ENa), Y(E.na.row + 0.6), SC.z, X(ENa), Y(E.na.row) + 2.2, SC.z);
      add("clc", () => TT(TX.clc), PX.cl, 3.6, PZ, PX.cl + 2.4, 8.6, PZ);
      add("na", () => TT(TX.naL), PX.na, 3.8, PZ, PX.na - 2.4, 8.6, PZ);
    }
    ctx.labOut = ctx.lead.set(LA);
  }
  function legend(ctx, i) {
    const el = ctx.G.cv.closest(".stage-card"), lg = el && el.querySelector(".legend"); if (!lg) return;
    lg.innerHTML = LEGS[i].map(k => LR[k]).slice(0, 7).map(([c, l, s]) => `<span>${sw(c, s)}${TT(l)}</span>`).join("");
  }
  function stats(ctx, i) {
    const S = ctx.S, p = S.p || MOCKP, n = (v, d) => fx(num(v, 0), d), mV = " mV", u = " " + TT(TX.hJ), mm = " mmol/L";
    const vm = ["V<sub>m</sub>", n(S.Vm, 1) + mV];
    if (i === 0) return [[TT(TX.sNao), n(p.Nao, 0) + " / " + n(p.Nai, 0) + mm], [TT(TX.sKo), n(p.Ko, 1) + " / " + n(p.Ki, 0) + mm], [TT(TX.sPump), n(100 * num(p.pump, 1), 0) + " %"], [TT(TX.sIp), n(S.IpN, 2) + " " + TT(TX.xN)]];
    if (i === 1) return [[TT(TX.sJK), fs(num(S.J_K, 0), 2) + u], [TT(TX.sChemK), n(S.chem_K, 1) + mV], ["E<sub>K</sub>", n(S.E_K, 1) + mV]];
    if (i === 2) return [vm, [TT(TX.sQ), n(S.Q, 0) + " " + TT(TX.hQ)], [TT(TX.sFrac), "≈ 1/" + frac(S.Qfrac)], [TT(TX.sElK), n(S.el_K, 1) + mV]];
    if (i === 3) return [vm, ["E<sub>K</sub>", n(S.E_K, 1) + mV], [TT(TX.sChemK), n(S.chem_K, 1) + mV], [TT(TX.sElK), n(S.el_K, 1) + mV], [TT(TX.sDFK), fs(num(S.DF_K, 0), 1) + mV]];
    if (i === 4) return [vm, [TT(TX.sGhk), n(S.Vghk, 1) + mV], ["E<sub>Na</sub>", fs(num(S.E_Na, 0), 1) + mV], [TT(TX.sDFNa), n(S.DF_Na, 1) + mV], [TT(TX.sJNa), fs(num(S.J_Na, 0), 2) + u]];
    if (i === 5) return [vm, [TT(TX.sGhk), n(S.Vghk, 1) + mV], [TT(TX.sVp), n(S.Vpump, 1) + mV], [TT(TX.sIp), n(S.IpN, 2) + " " + TT(TX.xN)]];
    return [vm, ["E<sub>K</sub> / E<sub>Cl</sub> / E<sub>Na</sub>", n(S.E_K, 0) + " / " + n(S.E_Cl, 0) + " / " + fs(num(S.E_Na, 0), 0) + mV], [TT(TX.sW), n(100 * num(S.w_K, 0), 0) + " / " + n(100 * num(S.w_Cl, 0), 0) + " / " + n(100 * num(S.w_Na, 0), 0) + " %"], [TT(TX.sVp), n(S.Vpump, 1) + mV]];
  }
  // ---------- HUD долу вляво: „Vm = … mV“ + ред за етапа ----------
  function buildHud(ctx) {
    const w = ctx.G.cv.parentNode, d = document.createElement("div");
    d.style.cssText = "position:absolute;left:10px;bottom:10px;z-index:2;pointer-events:none;font-size:12.5px;font-weight:600;background:color-mix(in srgb,var(--panel) 88%,transparent);border:1px solid var(--line);border-radius:10px;padding:6px 9px;max-width:min(340px,66%);font-variant-numeric:tabular-nums";
    d.innerHTML = `<div data-k="t"></div><div data-k="s" style="font-weight:500;color:var(--muted);margin-top:2px"></div>`;
    w.appendChild(d); ctx.hud = { d, t: d.querySelector("[data-k=t]"), s: d.querySelector("[data-k=s]"), key: "" };
  }
  function hudUpd(ctx, S, p, i) {
    const H = ctx.hud; if (!H || ctx.fr % 6) return;
    const nar = ctx.G.cv.clientWidth < 520, n = (v, d) => fx(num(v, 0), d), mV = " mV"; let a = "V<sub>m</sub> = " + n(S.Vm, 1) + mV, b = "";
    if (i === 0) { a = "Na⁺ " + n(p.Nao, 0) + " / " + n(p.Nai, 0) + " · K⁺ " + n(p.Ko, 1) + " / " + n(p.Ki, 0); b = TT(TX.hConc) + " · " + TT(TX.hPump) + " " + n(100 * num(p.pump, 1), 0) + " %"; }
    else if (i === 1) { a = "J<sub>K</sub> = " + fs(num(S.J_K, 0), 2) + " " + TT(TX.hJ); b = TT(TX.hChem) + " " + n(S.chem_K, 0) + mV; }
    else if (i === 2) b = "Q ≈ " + n(S.Q, 0) + " " + TT(TX.hQ) + " · ≈ 1/" + frac(S.Qfrac) + " " + TT(TX.hFrac);
    else if (i === 3) { a += " · E<sub>K</sub> = " + n(S.E_K, 1); b = TT(TX.hDF) + " V<sub>m</sub> − E<sub>K</sub> = " + fs(num(S.DF_K, 0), 1) + mV; }
    else if (i === 4) { b = "GHK " + n(S.Vghk, 1) + mV + " · Na⁺: " + n(Math.abs(num(S.DF_Na, 0)), 0) + mV + " " + TT(num(S.DF_Na, -1) > 0 ? TX.outw : TX.inw); }
    else if (i === 5) b = "GHK " + n(S.Vghk, 1) + " → " + TT(TX.hPump) + " " + n(S.Vpump, 1) + mV + " · " + TT(TX.cycles);
    else b = TT(TX.hW) + ": K⁺ " + n(100 * num(S.w_K, 0), 0) + " % · Cl⁻ " + n(100 * num(S.w_Cl, 0), 0) + " % · Na⁺ " + n(100 * num(S.w_Na, 0), 0) + " %";
    const k = a + "|" + b + "|" + nar; if (k !== H.key) { H.key = k; H.t.innerHTML = a; H.s.innerHTML = b; H.d.style.fontSize = nar ? "11.5px" : "12.5px"; }
  }
  function dispose(ctx) {
    if (!ctx || ctx.dead) return; ctx.dead = true;
    try {
      const G = ctx.G; if (!G) return;
      [ctx.k2p, ctx.nal, ctx.clc, ctx.nka].forEach(g => { if (g && g.userData) g.userData.dead = true; });
      if (window.S1K) S1K.dispose(ctx.root); G.scene.remove(ctx.root);
      G.scene.traverse(o => { if (o.geometry) o.geometry.dispose(); if (o.material) (Array.isArray(o.material) ? o.material : [o.material]).forEach(m => { if (m.map) m.map.dispose(); m.dispose(); }); });
      if (ctx.hud && ctx.hud.d) ctx.hud.d.remove(); if (window.SEC3D && SEC3D[ID] && SEC3D[ID]._ctx === ctx) SEC3D[ID]._ctx = null;
    } catch (e) { /* вече изчистено */ }
  }

  function mkCfg(H, id, h, nar) {
    const foc = FOC.map((f, i) => { const q = f.slice(); if (nar) q[3] *= FNAR[i]; return q; });
    return {
      id, title: TX.title, intro: isReal() ? TX.intro : TX.introS, h: h || 460, dur: 8,
      cam: (f => ({ r: f[3], th: f[4], phi: f[5], target: [f[0], f[1], f[2]], min: 6, max: 140, fov: 38 }))(foc[0]),
      foc, legend: LEGS[0].map(k => { const r = LR[k]; return [Array.isArray(r[0]) ? r[0][0] : r[0], r[1], r[2]]; }), stages: STG,
      build(G, T, ctx) { build(G, T, ctx, H); legend(ctx, 0); },
      update(ctx, i, u, dt, tAbs) { if (ctx.dead || H.dead) return; try { update(ctx, i, u, dt, tAbs); } catch (e) { if (!ctx.errLogged) { ctx.errLogged = 1; console.error("ghk-3d update:", e); } } },
      labels(ctx) { return ctx.dead || !ctx.labOut ? [] : ctx.labOut; },
      stats(ctx, i) { try { return ctx.dead || !ctx.S ? [] : stats(ctx, i); } catch (e) { return []; } }
    };
  }

  // ---------- регистрация ----------
  Object.assign(window.__EN = window.__EN || {}, EN);
  (window.SEC3D = window.SEC3D || {})[ID] = {
    MOCK,
    mount(wrap, getState) {
      const H = { get: typeof getState === "function" ? getState : null, dead: false, ctx: null };
      if (!wrap || !wrap.parentNode || typeof stageViewer !== "function" || !window.S1K) return () => {};
      const par = wrap.parentNode, next = wrap.nextSibling, id = wrap.id || "w3" + ID, hpx = parseInt(wrap.style.height, 10) || 460, nar = (par.clientWidth || window.innerWidth) < 520;
      wrap.remove();
      const CL = (window.__cleanups = window.__cleanups || []), n0 = CL.length;
      let sv = null; try { sv = stageViewer(par, mkCfg(H, id, hpx, nar), next); } catch (e) { console.error(e); }
      const stop3 = CL.length > n0 ? CL[n0] : null;   // stop на mk3DView (rAF + WebGL), който stageViewer е записал
      return () => { if (H.dead) return; H.dead = true; dispose(H.ctx); try { if (stop3) stop3(); } catch (e) { /* */ } if (window.__stg) delete window.__stg[id]; if (sv && sv.card && sv.card.parentNode) sv.card.remove(); };
    },
    _ctx: null
  };
})();
