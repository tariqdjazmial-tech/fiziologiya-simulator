/* ===== ap: 3D „Акционен потенциал“ (Hodgkin–Huxley) — design/topics/ap/spec.json =====
   Само рендерира: чете getState() (t, Vm, m, h, n, m3h, n4, gNa, gK, INa, IK, Iext, dfNa, dfK, ENa, EK, hAvail, block, Vthr, ARP, RRP, spk2, peak2,
   p.mode/A1/A2/isi/gNa/Ko/Nao/Ca) и ги мапва по spec.visual_map. Не пише в състоянието. Времето го движи изгледът (ap.js) по етапа на 3D.
   Всичко е от общия комплект S1K (s1-kit.js). 1 единица = 1 nm, отвън е +Y. Сцената е РАЗРЕЗ през оста на порите (равнина z = 0).
   Структури: Nav — m/mol/cm_nav_x.txt (Nav1.5, PDB 6UZ3); Kv — m/mol/cm_kv4_x.txt (Kv4.2, PDB 7E83; закъсняващият изправител Kv1.2 2R9R не е наличен локално).
   Котви: S4 сензорите (сини спирали) се плъзгат нагоре ∝ m (Nav) и ∝ n (Kv) и отварят вътрешната врата; IFM „топката“ на линкера III–IV
   запушва отвътре ∝ (1 − h); пората се оцветява ∝ m³h и n⁴; Na⁺ навътре ∝ |INa| и K⁺ навън ∝ IK (1 йон ≈ 25 µA/cm² за секунда екранно време).
   Мини-графиката (Vm, m³h, n⁴, курсор, „батерии“ EK…ENa) и лампите m/h/n са HUD долу вдясно; кривата се взима от модела window.__M.ap (step), 3D не смята физиология.
   Опростения (пишат се и във въведението): един канал показва средното за хиляди канали (затова вратите са „частично“ отворени);
   S4, вратата и топката са схематични върху реалния разрез; ходът на S4 е ≈ 1,3 nm (реално ≈ 1 nm); йоните са уголемени ≈ ×3 и броят им е ∝ концентрацията;
   знаците „+“/„−“ са ∝ |Vm|; микроелектродът не е в мащаб.
   SEC3D.ap.mount(wrap, getState) → stop: заменя wrap с поетапен изглед (stageViewer, id = wrap.id → window.__stg["w3ap"]). */
(function () {
  "use strict";
  const ID = "ap";
  const EN = {}, L = (bg, en) => { EN[bg] = en; return bg; };
  const TT = s => (typeof window.T === "function" ? window.T(s) : s);
  const isEN = () => window.PHYS_LANG === "en";
  const fx = (x, d) => { let s = (isFinite(x) ? +x : 0).toFixed(d); if (+s === 0) s = s.replace("-", ""); return (isEN() ? s : s.replace(".", ",")).replace(/^-/, "−"); };
  const fs = (x, d) => (x > 0 && +(+x).toFixed(d) !== 0 ? "+" : "") + fx(x, d);
  const clamp = (x, a, b) => (x < a ? a : x > b ? b : x);
  const sm = x => (x <= 0 ? 0 : x >= 1 ? 1 : x * x * (3 - 2 * x));
  const num = (v, d) => (typeof v === "number" && isFinite(v) ? v : d);
  const fr = x => x - Math.floor(x);
  const hsh = (k, s) => fr(Math.sin(k * 127.1 + s * 311.7) * 43758.5453);
  const LOW = () => (typeof LOWGPU !== "undefined" && !!LOWGPU) || (typeof navigator !== "undefined" && navigator.maxTouchPoints > 1);
  const isReal = () => !(typeof MK !== "undefined" && MK.real === false);
  const lin = (T, h) => (typeof LIN === "function" ? LIN(T, h) : new T.Color(h).convertSRGBToLinear());
  const RNG = seed => { let s = seed >>> 0; return () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296); };
  const hx = h => "#" + ("000000" + h.toString(16)).slice(-6);

  // ---------- цветове (spec.colors, 3D_API.md; без зелено и жълто) ----------
  const C = { na: 0xf76707, k: 0x7950f2, ca: 0x74c0fc, s4: 0x1c7ed6, ball: 0xc2566b, clay: 0x9a92a6, gr: 0x343a40, ttx: 0x0c8599, lido: 0xae3ec9, plus: 0xe03131, minus: 0x1c7ed6 };

  // ---------- геометрия на сцената (nm) ----------
  const MW = 42, MD = 7, PS = 0.82;                          // ивица 42 × 7 nm зад равнината на разреза z = 0; мащаб на PDB мрежите
  const NAV = { x: -8.5, dy: 0.3, gap: 3.3, yT: 3.1, yB: -2.65, yG: -1.65, sx: 2.62, sy: -0.75, ion: "na", url: "m/mol/cm_nav_x.txt", tint: [1.07, 0.97, 0.93], cap: 0x7d7078, fb: { r: 4.7, h: 8.2 } };
  const KV = { x: 8.7, dy: 0.45, gap: 4.8, yT: 2.3, yB: -2.3, yG: -1.35, sx: 3.6, sy: -0.55, ion: "k", url: "m/mol/cm_kv4_x.txt", tint: [0.93, 0.95, 1.08], cap: 0x6c6c84, fb: { r: 5.4, h: 5.8 } };
  const TRAV = 1.3;                                           // ход на S4 при m (n) = 1
  const YQ = 2.95, NQ = 26;                                   // знаци „+“/„−“: височина над листа; брой при |Vm| = 90 mV
  const KI = 25, TTR = 0.95, NTR = 36;                        // µA/cm² на 1 йон/s; време за преминаване (s); най-много видими
  const EL = { x: NAV.x - 5.4, y: -3.35, z: 1.2, rot: -0.5, len: 11 };   // връх на микроелектрода (в цитозола, до Nav)
  // камера за всеки етап: [x, y, z, r, th, phi]; FNAR = множител за тесен екран
  const FOC = [[0, -0.6, 0, 40, 0.24, 1.36], [NAV.x - 0.6, -1.3, 0, 25, -0.3, 1.5], [NAV.x, -0.2, 0, 20, 0.22, 1.27], [0.2, -1.4, 0, 33, 0.14, 1.62],
    [KV.x - 5.6, 0, 0, 31, -0.16, 1.4], [0, -1.6, 0, 38, 0.16, 1.64], [0, -0.6, 0, 44, 0.2, 1.4]];
  const FNAR = [0.86, 0.8, 0.84, 0.82, 0.8, 0.84, 0.86];
  const TW = [[0, 5], [5, 7], [7, 7.5], [7.5, 8.4], [8.4, 9.7], [9.7, 22], [0, 30]];   // spec.stages[].tw (за засенчване на прозореца в мини-графиката)

  // ---------- текстове (BG → EN) ----------
  const TX = {
    title: L("Акционният потенциал в 3D: вратите m, h и n", "The action potential in 3D: the m, h and n gates"),
    intro: L("Разрез през Na⁺ канала (Nav1.5, PDB 6UZ3) и K⁺ канала (Kv4.2, PDB 7E83) в истински мащаб. S4 сензорите, вратата и IFM топката са схематични. Един канал показва средното за хиляди, затова вратите са „частично“ отворени. Йоните са уголемени ≈ 3 пъти.",
      "A section through the Na⁺ channel (Nav1.5, PDB 6UZ3) and the K⁺ channel (Kv4.2, PDB 7E83), to scale. The S4 sensors, the gate and the IFM ball are schematic. One channel stands for the average of thousands, so its gates look “partly” open. Ions are enlarged about 3-fold."),
    introS: L("Разрез през Na⁺ и K⁺ канала с опростени форми в мащаб. S4 сензорите, вратата и IFM топката са схематични. Един канал показва средното за хиляди, затова вратите са „частично“ отворени. Йоните са уголемени ≈ 3 пъти.",
      "A section through the Na⁺ and K⁺ channels with simplified shapes, to scale. The S4 sensors, the gate and the IFM ball are schematic. One channel stands for the average of thousands, so its gates look “partly” open. Ions are enlarged about 3-fold."),
    out: L("Извън клетката", "Outside the cell"), cyt: L("Цитозол", "Cytosol"),
    nav: L("Na⁺ канал (Nav)", "Na⁺ channel (Nav)"), kv: L("K⁺ канал (Kv)", "K⁺ channel (Kv)"),
    s4m: L("S4 сензори: m", "S4 sensors: m"), s4n: L("S4 сензори: n", "S4 sensors: n"),
    ball: L("топка h (IFM)", "h ball (IFM)"), ballIn: L("h запушва пората", "h plugs the pore"), ballOut: L("h излиза от отвора", "h leaves the pore"),
    gateC: L("врата: затворена", "gate: closed"), gateO: L("врата: отворена", "gate: open"),
    elec: L("микроелектрод", "microelectrode"), s2: L("втори стимул (S2)", "second stimulus (S2)"),
    naIn: L("Na⁺ навътре", "Na⁺ inward"), kOut: L("K⁺ навън", "K⁺ outward"),
    df: L("движеща сила", "driving force"), refr: L("рефрактерен", "refractory"), refrRel: L("относително рефрактерен", "relatively refractory"),
    ttx: L("тетродотоксин", "tetrodotoxin"), lido: L("лидокаин", "lidocaine"),
    rest: L("покой", "rest"), stim: L("стимул", "stimulus"), thr: L("праг", "threshold"), noAP: L("няма АП", "no AP"), ap2: L("втори АП", "second AP"),
    after: L("след", "after"), open: L("отворени", "open"), ms: L("ms", "ms"),
    sVm: L("V_m", "V_m"), sGates: L("Врати m / h / n", "Gates m / h / n"), sOpen: L("Отворени Na⁺ / K⁺ канали", "Open Na⁺ / K⁺ channels"), sI: L("I_Na / I_K", "I_Na / I_K"),
    sG: L("g_Na / g_K", "g_Na / g_K"), sDFNa: L("V_m − E_Na", "V_m − E_Na"), sDFK: L("V_m − E_K", "V_m − E_K"), sStim: L("Стимул", "Stimulus"), sThr: L("Праг (V_m)", "Threshold (V_m)"),
    sAvail: L("Налични Na⁺ канали", "Available Na⁺ channels"), sRef: L("Рефрактерност (абс. / отн.)", "Refractory period (abs. / rel.)"), sS2: L("Отговор на S2", "Response to S2"), uI: L("µA/cm²", "µA/cm²"), uG: L("mS/cm²", "mS/cm²")
  };
  const SD = [
    ["Покой: m затворена, h отворена", "Rest: m closed, h open", "Покой", "Rest", "−65 mV",
      "Vm ≈ −65 mV (при човека −90 mV). S4 греблата на Na⁺ канала са долу: вратата <b>m</b> е затворена (0,05). Топката <b>h</b> виси настрани (0,6). K⁺ вратата <b>n</b> е почти затворена (n⁴ ≈ 0,01). Мембраната е заредена: „+“ отвън, „−“ отвътре.",
      "Vm ≈ −65 mV (−90 mV in humans). The S4 paddles of the Na⁺ channel are down: the <b>m</b> gate is closed (0.05). The <b>h</b> ball hangs aside (0.6). The K⁺ gate <b>n</b> is almost closed (n⁴ ≈ 0.01). The membrane is charged: “+” outside, “−” inside.", 1],
    ["Стимул: зарядът стига прага", "Stimulus: charge reaches threshold", "Праг", "Threshold", "≈ −59 mV",
      "Електрод внася ток 10 µA/cm² за 1 ms. Положителният заряд отвътре вдига Vm към прага (≈ −59 mV в модела). Първите S4 гребла тръгват нагоре и m расте. При 6 µA/cm² Vm само се връща: под прага няма АП.",
      "An electrode injects 10 µA/cm² for 1 ms. The positive charge inside lifts Vm toward threshold (≈ −59 mV in the model). The first S4 paddles start to rise and m grows. With 6 µA/cm² Vm merely decays back: below threshold there is no AP.", 1],
    ["Na⁺ лавина: m се отваря", "Na⁺ avalanche: m opens", "Na⁺ влиза", "Na⁺ enters", "+39 mV",
      "Над прага влизащият Na⁺ деполяризира още и отваря още m врати: <b>положителна обратна връзка</b>. За ≈ 0,5 ms Vm скача от −40 до ≈ +39 mV, а g<sub>Na</sub> расте ≈ 3000 пъти (Guyton: 500–5000).",
      "Above threshold the entering Na⁺ depolarises further and opens more m gates: <b>positive feedback</b>. Within ≈ 0.5 ms Vm jumps from −40 to ≈ +39 mV and g<sub>Na</sub> rises ≈ 3000-fold (Guyton: 500–5000).", 1],
    ["Връх: h запушва, n се отваря", "Peak: h plugs, n opens", "Връх", "Peak", "h ↓ n ↑",
      "Vm е близо до E<sub>Na</sub> (+50 mV) и движещата сила за Na⁺ е малка. Бавната топка <b>h</b> (мотив IFM) запушва пората отвътре, а бавните гребла на K⁺ канала отварят <b>n</b>. Na⁺ още влиза, но K⁺ вече излиза повече.",
      "Vm is close to E<sub>Na</sub> (+50 mV), so the driving force on Na⁺ is small. The slow <b>h</b> ball (IFM motif) plugs the pore from inside, while the slow paddles of the K⁺ channel open <b>n</b>. Na⁺ still enters, but more K⁺ now leaves.", 1],
    ["Реполяризация: K⁺ излиза", "Repolarisation: K⁺ leaves", "K⁺ излиза", "K⁺ leaves", "g_K 12,5",
      "g<sub>K</sub> стига ≈ 12,5 mS/cm², а h пада до ≈ 0,1. K⁺ излиза по своя градиент и връща Vm под нулата за ≈ 1 ms. Докато h е затворена, никакъв стимул не дава нов АП: <b>абсолютен рефрактерен период</b>.",
      "g<sub>K</sub> reaches ≈ 12.5 mS/cm² and h falls to ≈ 0.1. K⁺ leaves down its gradient and brings Vm below zero within ≈ 1 ms. While h is closed no stimulus can trigger a new AP: the <b>absolute refractory period</b>.", 1],
    ["Следхиперполяризация", "After-hyperpolarisation", "Под покоя", "Below rest", "−76 mV",
      "K⁺ вратите n се затварят бавно, затова Vm стига ≈ −76 mV, близо до E<sub>K</sub> (−77 mV). После n пада, топката h излиза от отвора и за ≈ 12 ms Vm се връща към −65 mV.",
      "The K⁺ gates n close slowly, so Vm reaches ≈ −76 mV, close to E<sub>K</sub> (−77 mV). Then n falls, the h ball leaves the pore and within ≈ 12 ms Vm returns to −65 mV.", 1.2],
    ["Рефрактерност: втори стимул", "Refractoriness: a second stimulus", "Рефрактерност", "Refractory", "≈ 7,6 ms",
      "Втори стимул 4 ms след първия не дава АП дори 9 пъти над прага: h още е затворена. След 10 ms силен стимул дава по-нисък АП (<b>относителен период</b>), а след ≈ 16 ms и почти праговият дава АП.",
      "A second stimulus 4 ms after the first gives no AP even at 9 times threshold: h is still closed. After 10 ms a strong stimulus gives a smaller AP (the <b>relative period</b>), and after ≈ 16 ms even a near-threshold one fires.", 2.4]
  ];
  const STG = SD.map((a, i) => { L(a[0], a[1]); L(a[2], a[3]); L(a[5], a[6]); EN["#. " + a[0]] = "#. " + a[1]; [a[4], String(i + 1)].forEach(n => { EN[n + ". " + a[0]] = n + ". " + a[1]; EN[n + ". " + a[2]] = n + ". " + a[3]; EN["<span>" + n + "</span>" + a[2]] = "<span>" + n + "</span>" + a[3]; }); return { t: a[0], short: a[2], badge: a[4], d: a[5], dm: a[7] }; });
  L("−65 mV", "−65 mV"); L("≈ −59 mV", "≈ −59 mV"); L("+39 mV", "+39 mV"); L("h ↓ n ↑", "h ↓ n ↑"); L("g_K 12,5", "g_K 12.5"); L("−76 mV", "−76 mV"); L("≈ 7,6 ms", "≈ 7.6 ms");

  // ---------- легенда: само това, което е в сцената на етапа (≤ 7 реда) ----------
  const LIP = (window.S1K && S1K.C ? hx(S1K.C.head[0]) : "#f0a39b");
  const LR = {
    lipid: [LIP, L("липиди (мембрана)", "lipids (membrane)")],
    prot: [hx(C.clay), L("белтък (разрез)", "protein (section)"), "box"],
    gr: [hx(C.gr), L("затворена врата, катинар", "closed gate, padlock"), "box"],
    s4: [hx(C.s4), L("S4 сензор (m, n)", "S4 sensor (m, n)"), "box"],
    ball: [hx(C.ball), L("IFM топка (h)", "IFM ball (h)")],
    ions: [[hx(C.na), hx(C.k), hx(C.ca)], L("Na⁺, K⁺, Ca²⁺ (с пръстен)", "Na⁺, K⁺, Ca²⁺ (ringed)")],
    nak: [[hx(C.na), hx(C.k)], L("Na⁺, K⁺; стрелка = ток", "Na⁺, K⁺; arrow = current")],
    naca: [[hx(C.na), hx(C.ca)], L("Na⁺, Ca²⁺ (с пръстен)", "Na⁺, Ca²⁺ (ringed)")],
    nadf: [hx(C.na), L("Na⁺; стрелка = движеща сила", "Na⁺; arrow = driving force")],
    kdf: [hx(C.k), L("K⁺; стрелка = движеща сила", "K⁺; arrow = driving force")],
    chg: [[hx(C.plus), hx(C.minus)], L("заряди „+“ / „−“ (∝ V_m)", "“+” / “−” charges (∝ V_m)")],
    ttx: [hx(C.ttx), L("тетродотоксин (TTX)", "tetrodotoxin (TTX)")],
    lido: [hx(C.lido), L("лидокаин", "lidocaine")]
  };
  const LEGS = [["lipid", "prot", "gr", "s4", "ball", "ions", "chg"], ["lipid", "prot", "gr", "s4", "naca", "chg"], ["lipid", "prot", "s4", "ball", "nadf", "chg"], ["lipid", "prot", "gr", "s4", "ball", "nak", "chg"],
    ["lipid", "prot", "gr", "s4", "ball", "nak", "chg"], ["lipid", "prot", "gr", "s4", "ball", "kdf", "chg"], ["lipid", "prot", "gr", "s4", "ball", "ions", "chg"]];
  const sw = (c, sh) => (Array.isArray(c) ? c : [c]).map(x => `<i class="${sh || "dot"}" style="background:${x}"></i>`).join("");
  Object.keys(LR).forEach(k => { const [c, bg, sh] = LR[k], i = sw(c, sh), i1 = sw(Array.isArray(c) ? c[0] : c, sh); EN[i + bg] = i + EN[bg]; EN[i1 + bg] = i1 + EN[bg]; });

  // ---------- MOCK (spec.json → mock.rest + trace_norm, линейна интерполация по t) ----------
  const MOCKP = { mode: "single", A1: 10, d1: 1, isi: 15, A2: 10, gNa: 1, gK: 1, Ko: 4, Nao: 145, Ca: 2.4, T: 6.3, Cm: 1, lido: 0, tmax: 50 };
  const MOCKV = { t: 0, V: -65, m: 0.053, h: 0.596, n: 0.318, b: 0, qNa: 0, Vm: -65, ENa: 50, EK: -77, EL: -54.39, phi: 1, m3h: 8.85e-5, n4: 0.0102, gNa: 0.0106, gK: 0.367, INa: -1.22, IK: 4.4, IL: -3.18, Iion: 0, Iext: 0,
    dfNa: -115, dfK: 12, block: 0, hAvail: 0.596, gRatio: 0.029, spikes: 0, spk2: 0, peak: -65, peak2: -65, Vahp: -65, Vrest: -65, Ithr: 6.9, Vthr: -59.1, ARP: 7.65, RRP: 15.96, spont: 0 };
  const MK_ = ["t", "Vm", "m", "h", "n", "m3h", "n4", "gNa", "gK", "INa", "IK", "Iext"];
  const MTR = [[0, -65, 0.053, 0.596, 0.318, 0.0001, 0.0102, 0.01, 0.37, -1, 4, 0], [5.5, -60.6, 0.07, 0.591, 0.321, 0.0002, 0.0106, 0.02, 0.38, -3, 6, 10], [6.5, -53.3, 0.148, 0.552, 0.345, 0.0018, 0.0141, 0.22, 0.51, -22, 12, 0],
    [7, -40.7, 0.251, 0.505, 0.37, 0.0079, 0.0187, 0.95, 0.67, -86, 24, 0], [7.2, -17.5, 0.409, 0.452, 0.395, 0.031, 0.0244, 3.72, 0.88, -251, 52, 0], [7.5, 39.3, 0.893, 0.338, 0.509, 0.241, 0.0669, 28.9, 2.41, -310, 280, 0],
    [8, 20.7, 0.993, 0.205, 0.672, 0.201, 0.204, 24.2, 7.36, -707, 719, 0], [8.5, -4.8, 0.98, 0.126, 0.745, 0.119, 0.309, 14.3, 11.1, -782, 803, 0], [9, -27.8, 0.905, 0.085, 0.767, 0.063, 0.347, 7.55, 12.5, -587, 615, 0],
    [10.3, -76.2, 0.019, 0.146, 0.688, 0, 0.224, 0, 8.05, 0, 7, 0], [13, -74.6, 0.016, 0.369, 0.497, 0, 0.061, 0, 2.19, 0, 5, 0], [16, -71.5, 0.023, 0.514, 0.378, 0, 0.0205, 0, 0.74, 0, 4, 0], [22, -65.9, 0.047, 0.606, 0.311, 0.0001, 0.0093, 0.01, 0.34, -1, 4, 0]];
  function mockAt(t, o) {
    let k = 0; while (k < MTR.length - 2 && MTR[k + 1][0] <= t) k++;
    const a = MTR[k], b = MTR[k + 1], f = clamp((t - a[0]) / (b[0] - a[0]), 0, 1);
    for (let j = 1; j < MK_.length; j++) o[MK_[j]] = a[j] + (b[j] - a[j]) * f;
    o.t = t; o.V = o.Vm; o.Iext = t >= 5 && t < 6 ? 10 : 0; o.dfNa = o.Vm - o.ENa; o.dfK = o.Vm - o.EK; o.hAvail = o.h; o.gRatio = o.gNa / Math.max(1e-6, o.gK); o.spikes = t > 7.2 ? 1 : 0; o.peak = t > 7.5 ? 39.3 : o.Vm; o.Vahp = t > 10.3 ? -76.2 : o.Vm; return o;
  }
  function MOCK() {   // един АП на всеки 14 s: 0…22 ms със скорост 2 ms/s, после покой
    const o = Object.assign({}, MOCKV); mockAt(Math.min(22, (performance.now() / 500) % 28), o); o.p = Object.assign({}, MOCKP); return o;
  }
  function defGet() {
    try { const S = window.__S && window.__S[ID], M = window.__M && window.__M[ID]; if (S && S.s && M && M.derived) return Object.assign({}, S.s, M.derived(S.s, S.p), { p: S.p }); } catch (e) { /* MOCK */ }
    return MOCK();
  }

  // Vm → цвят (същите опорни цветове като vcolor в index.html, без заделяне на памет)
  let VC = null;
  function vcol(T, v, out) {
    if (!VC) VC = ["#7f8fc9", "#c98a84", "#ff6b6b", "#c8102e"].map(h => new T.Color(h).convertSRGBToLinear());
    const t = clamp((v + 90) / 120, 0, 1);
    if (t < 0.25) out.copy(VC[0]).lerp(VC[1], t / 0.25); else if (t < 0.6) out.copy(VC[1]).lerp(VC[2], (t - 0.25) / 0.35); else out.copy(VC[2]).lerp(VC[3], (t - 0.6) / 0.4);
    return out;
  }

  // ---------- крива на целия протокол за мини-графиката: от модела (window.__M.ap), иначе от макета ----------
  const NTRC = 3001;
  function mkTrace() { return { key: "", n: 0, dt: 0.05, xmax: 25, V: new Float32Array(NTRC), a: new Float32Array(NTRC), b: new Float32Array(NTRC), at: 0, ver: 0 }; }
  const pKey = p => [p.mode, p.A1, p.d1, p.isi, p.A2, p.gNa, p.gK, p.Ko, p.Nao, p.Ca, p.T, p.Cm, p.lido, p.tmax].join("|");
  function trace(TR, p, now) {
    const key = pKey(p); if (key === TR.key || now - TR.at < 140) return; TR.key = key; TR.at = now; TR.ver++;
    const M = window.__M && window.__M[ID];
    try {
      if (M && M.init && M.step) {
        const tmax = clamp(num(p.tmax, 50), 20, 150), s = M.init(p, true), n = Math.min(NTRC, Math.round(tmax / TR.dt) + 1), sub = 2, h = TR.dt / sub;
        for (let i = 0; i < n; i++) { if (i) for (let k = 0; k < sub; k++) M.step(s, p, h); TR.V[i] = s.V; TR.a[i] = s.m * s.m * s.m * s.h * (1 - (s.b || 0)); TR.b[i] = s.n * s.n * s.n * s.n; }
        const train = p.mode === "dc" || s.spikes > (p.mode === "pair" ? 2 : 1);
        TR.xmax = train ? tmax : Math.min(tmax, p.mode === "pair" ? Math.max(30, 5 + num(p.isi, 15) + num(p.d1, 1) + 14) : 25); TR.n = Math.min(n, Math.round(TR.xmax / TR.dt) + 1); return;
      }
    } catch (e) { /* макет */ }
    const o = {}; TR.xmax = 25; TR.n = Math.round(25 / TR.dt) + 1;
    for (let i = 0; i < TR.n; i++) { mockAt(Math.min(22, i * TR.dt), o); TR.V[i] = o.Vm; TR.a[i] = o.m3h; TR.b[i] = o.n4; }
  }

  // ---------- помощни геометрии ----------
  function roundRect(T, w, h, r) { const s = new T.Shape(), x = -w / 2, y = -h / 2; s.moveTo(x + r, y); s.lineTo(x + w - r, y); s.quadraticCurveTo(x + w, y, x + w, y + r); s.lineTo(x + w, y + h - r); s.quadraticCurveTo(x + w, y + h, x + w - r, y + h); s.lineTo(x + r, y + h); s.quadraticCurveTo(x, y + h, x, y + h - r); s.lineTo(x, y + r); s.quadraticCurveTo(x, y, x + r, y); return new T.ShapeGeometry(s, 6); }
  function poreShape(T, c) {   // силует на пората в разреза: външно преддверие → селективен филтър → кухина → вътрешна врата → вътрешно преддверие
    const s = new T.Shape(), H = c.yT - c.yB, yF1 = c.yT - 0.2 * H, yF0 = c.yT - 0.42 * H, yC = (yF0 + c.yG) / 2 + 0.25, pts = [[1.1, c.yT], [0.3, yF1], [0.3, yF0], [0.84, yC], [0.9, c.yG + 0.1], [0.94, c.yB]];
    s.moveTo(-pts[0][0], pts[0][1]); s.lineTo(pts[0][0], pts[0][1]);
    s.quadraticCurveTo(pts[1][0], pts[0][1] - 0.35, pts[1][0], pts[1][1]); s.lineTo(pts[2][0], pts[2][1]); s.quadraticCurveTo(pts[3][0] + 0.1, pts[2][1] - 0.25, pts[3][0], pts[3][1]);
    s.lineTo(pts[4][0], pts[4][1]); s.lineTo(pts[5][0], pts[5][1]); s.lineTo(-pts[5][0], pts[5][1]); s.lineTo(-pts[4][0], pts[4][1]); s.lineTo(-pts[3][0], pts[3][1]);
    s.quadraticCurveTo(-pts[3][0] - 0.1, pts[2][1] - 0.25, -pts[2][0], pts[2][1]); s.lineTo(-pts[1][0], pts[1][1]); s.quadraticCurveTo(-pts[1][0], pts[0][1] - 0.35, -pts[0][0], pts[0][1]);
    return new T.ShapeGeometry(s, 8);
  }
  function helixGeo(T, low) {   // S4: α-спирала (тръба по винтова линия), височина 3 nm
    const pts = [], N = 44, Hh = 3.0, R = 0.33, turns = 5.2;
    for (let i = 0; i <= N; i++) { const f = i / N, a = f * turns * Math.PI * 2; pts.push(new T.Vector3(R * Math.cos(a), (f - 0.5) * Hh, R * Math.sin(a))); }
    return new T.TubeGeometry(new T.CatmullRomCurve3(pts), low ? 70 : 120, 0.155, low ? 5 : 7, false);
  }
  function chipTex(T, sign, hex) {
    const c = document.createElement("canvas"); c.width = c.height = 64; const g = c.getContext("2d");
    g.fillStyle = hx(hex); g.beginPath(); g.arc(32, 32, 27, 0, 7); g.fill(); g.strokeStyle = "rgba(15,17,21,.55)"; g.lineWidth = 3; g.stroke();
    g.strokeStyle = "#f8f9fa"; g.lineWidth = 7; g.lineCap = "round"; g.beginPath(); g.moveTo(18, 32); g.lineTo(46, 32); if (sign > 0) { g.moveTo(32, 18); g.lineTo(32, 46); } g.stroke();
    const t = new T.CanvasTexture(c); t.encoding = T.sRGBEncoding; return t;
  }
  // капачка на разреза: задните стени на затворената мрежа, оцветени като плътен срез с процедурен шум (без кухи черупки)
  function capMat(T, hex, plane) {
    return new T.ShaderMaterial({
      side: T.BackSide, clipping: true, clippingPlanes: [plane], uniforms: { uC: { value: lin(T, hex) } },
      vertexShader: "#include <clipping_planes_pars_vertex>\nvarying vec3 vW;\nvoid main(){vec4 w=modelMatrix*vec4(position,1.0);vW=w.xyz;vec4 mvPosition=viewMatrix*w;gl_Position=projectionMatrix*mvPosition;\n#include <clipping_planes_vertex>\n}",
      fragmentShader: "#include <clipping_planes_pars_fragment>\nvarying vec3 vW;uniform vec3 uC;\nfloat hh(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}\nfloat nn(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.0-2.0*f);return mix(mix(hh(i),hh(i+vec2(1.0,0.0)),f.x),mix(hh(i+vec2(0.0,1.0)),hh(i+vec2(1.0,1.0)),f.x),f.y);}\n" +
        "void main(){\n#include <clipping_planes_fragment>\nfloat v=0.5*nn(vW.xy*1.7)+0.32*nn(vW.xy*4.3+7.0)+0.18*nn(vW.xy*11.0);float s=0.5+0.5*sin(vW.y*5.2+3.0*nn(vW.xy*0.9));\nvec3 c=uC*(0.74+0.42*v)*(0.93+0.07*s);gl_FragColor=vec4(c,1.0);\n#include <tonemapping_fragment>\n#include <encodings_fragment>\n}"
    });
  }

  // ================= канал: разрез + S4 + врата (+ топка) =================
  function mkChan(ctx, c, S1) {
    const T = ctx.T, low = ctx.low, root = ctx.root, o = { c }, ic = lin(T, S1.ION[c.ion].hex);
    const g = o.g = S1.protein(T, c.url, { s: PS, fallback: Object.assign({ n: 4, rad: 0.6, off: 0.76, a0: Math.PI / 4, lump: 0.16, seg: [low ? 26 : 36, low ? 18 : 26] }, c.fb),
      onReady: gg => { (gg.userData.parts || []).forEach(me => { const cp = new T.Mesh(me.geometry, o.cap); cp.userData.capOf = 1; me.add(cp); }); } });
    g.position.set(c.x, c.dy, 0); root.add(g);
    const bm = g.userData.schema.children[0].material; bm.color.setRGB(c.tint[0], c.tint[1], c.tint[2]); bm.clippingPlanes = [ctx.plane]; bm.needsUpdate = true;
    o.cap = capMat(T, c.cap, ctx.plane); g.userData.schema.children.forEach(me => me.add(new T.Mesh(me.geometry, o.cap)));
    // пора (силует върху разреза): графит → цвят на йона ∝ дела отворени канали
    o.poreC0 = lin(T, 0x121418); o.poreC1 = ic.clone().multiplyScalar(0.2).lerp(o.poreC0, 0.25);
    const pm = o.poreM = new T.MeshStandardMaterial({ color: o.poreC0.clone(), roughness: 0.9, metalness: 0, emissive: ic.clone(), emissiveIntensity: 0, envMapIntensity: 0.15 });
    const pore = new T.Mesh(poreShape(T, c), pm); pore.position.set(c.x, 0, 0.04); root.add(pore);
    // вътрешна врата: две крила на S6, шарнирни в стената; графит (затворена) → цвят на йона (отворена)
    o.gateC0 = lin(T, 0x5d646e); o.gateM = S1.mat(T, C.gr, { roughness: 0.5 }); o.flap = [];
    const fg = new T.CylinderGeometry(0.25, 0.2, 0.96, low ? 8 : 12); fg.rotateZ(Math.PI / 2); fg.translate(0.48, 0, 0); o.fg = fg;
    for (const sd of [-1, 1]) { const f = new T.Mesh(fg, o.gateM); f.position.set(c.x + sd * 0.93, c.yG, 0.3); f.userData.sd = sd; root.add(f); o.flap.push(f); const hn = new T.Mesh(new T.SphereGeometry(0.29, 10, 8), o.gateM); hn.position.copy(f.position); root.add(hn); }
    // S4 сензори: жлеб (ход) + спирала, която се плъзга нагоре
    const slotG = roundRect(T, 1.3, 3.0 + TRAV + 0.36, 0.5), slotM = new T.MeshBasicMaterial({ color: 0x101216, transparent: true, opacity: 0.62, depthWrite: false });
    const hg = helixGeo(T, low), hm = S1.mat(T, C.s4, { roughness: 0.45, envMapIntensity: 0.7 }), cg = new T.CylinderGeometry(0.2, 0.2, 2.9, 8), cm = S1.mat(T, 0x154c8a, { roughness: 0.7 });
    o.s4 = [];
    for (const sd of [-1, 1]) {
      const sl = new T.Mesh(slotG, slotM); sl.position.set(c.x + sd * c.sx, c.sy + TRAV / 2, 0.03); sl.rotation.z = -sd * 0.1; sl.renderOrder = 1; root.add(sl);
      const pg = new T.Group(); pg.add(new T.Mesh(hg, hm), new T.Mesh(cg, cm)); pg.rotation.z = -sd * 0.1; pg.userData = { sd, x0: c.x + sd * c.sx, y0: c.sy }; pg.position.set(pg.userData.x0, c.sy, 0.42); root.add(pg); o.s4.push(pg);
    }
    return o;
  }
  function chanUpd(ctx, o, sense, openK, dt) {
    const c = o.c, e = clamp(sense, 0, 1), fl = sm(clamp((e - 0.12) / 0.6, 0, 1));
    for (const pg of o.s4) { const U = pg.userData, d = TRAV * e; pg.position.x = U.x0 + U.sd * 0.1 * d; pg.position.y = U.y0 + d; pg.rotation.y = e * 1.9 * U.sd; }
    for (const f of o.flap) { const sd = f.userData.sd; f.rotation.z = sd < 0 ? -1.2 * fl : Math.PI + 1.2 * fl; }
    o.gateM.color.copy(o.gateC0).lerp(ctx.ionC[c.ion], fl);
    const k = clamp(openK, 0, 1); o.poreM.color.copy(o.poreC0).lerp(o.poreC1, sm(k)); 
  }

  // ================= изграждане =================
  function build(G, T, ctx, H) {
    const S1 = window.S1K; H.ctx = ctx; ctx.H = H; ctx.G = G; ctx.T = T; if (window.SEC3D && SEC3D[ID]) SEC3D[ID]._ctx = ctx;
    ctx.get = () => (H.get ? H.get() : defGet());
    (window.__cleanups = window.__cleanups || []).push(() => dispose(ctx));
    if (typeof MK !== "undefined") { try { MK.usedView = typeof curView !== "undefined" ? curView : location.hash; } catch (e) { /* */ } }
    const low = ctx.low = LOW(), REAL = ctx.real = isReal(), root = ctx.root = new T.Group(); G.scene.add(root);
    if (low && G.ren && G.ren.setPixelRatio) { const ph = Math.min(screen.width, screen.height) < 600; G.ren.setPixelRatio(Math.min(window.devicePixelRatio || 1, ph ? 1.25 : 1.5)); }
    S1.env(G, { dim: 0.72, exposure: 1.0 }); S1.clip(G, true);
    { const rim = new T.DirectionalLight(0xcdd6ff, 0.55); rim.position.set(-8, 8, -12); const key = new T.DirectionalLight(0xfff1e6, 0.5); key.position.set(-10, 12, 16); root.add(rim, key); }
    G.cam.near = 0.5; G.cam.far = 400; G.cam.updateProjectionMatrix();
    const V = (x, y, z) => new T.Vector3(x, y, z);
    Object.assign(ctx, { _a: V(0, 0, 0), _b: V(0, 0, 0), _s: V(1, 1, 1), _m: new T.Matrix4(), _q: new T.Quaternion(), _col: new T.Color(), plane: new T.Plane(V(0, 0, -1), 0.002) });
    ctx.si = -1; ctx.fr = 0; ctx.t = 0; ctx.vmT = 1e9; ctx.sh = { el: 0, lock: 0, na: 1, k: 1, ca: 1, ttx: 0, df: 0, fl: 0 };
    ctx.ionC = { na: lin(T, C.na), k: lin(T, C.k) };

    // --- мембрана: три отсечки, между тях са разрезите на каналите ---
    const segs = [[-MW / 2, NAV.x - NAV.gap], [NAV.x + NAV.gap, KV.x - KV.gap], [KV.x + KV.gap, MW / 2]];
    ctx.mems = segs.map(([a, b]) => {
      const mem = S1.membrane(T, { w: b - a, d: MD, z0: -MD / 2, sp: low ? 0.95 : 0.86 }); mem.position.x = (a + b) / 2; root.add(mem);
      const hm = mem.userData.heads, n = hm.count, icol = hm.instanceColor, idx = [], m = ctx._m, x0 = mem.position.x;
      for (let i = 0; i < n; i++) { hm.getMatrixAt(i, m); const e = m.elements; if (e[13] < 0) idx.push(i);
        if (icol) { let k = 1; for (const c of [NAV, KV]) { const d = Math.abs(e[12] + x0 - c.x) - c.gap; k = Math.min(k, 0.52 + 0.48 * clamp(d / 1.6, 0, 1)); } if (k < 1) { icol.array[i * 3] *= k; icol.array[i * 3 + 1] *= k; icol.array[i * 3 + 2] *= k; } } }   // „контактна сянка“ по липидите до белтъка
      if (icol) icol.needsUpdate = true;
      return { hm, idx: Uint16Array.from(idx), base: icol ? Float32Array.from(icol.array) : null };
    });

    // --- каналите ---
    ctx.nav = mkChan(ctx, NAV, S1); ctx.kv = mkChan(ctx, KV, S1);

    // --- IFM топка на верига (линкер III–IV) под Nav ---
    { const B = ctx.ball = { A: V(NAV.x + 2.5, NAV.yB + 0.15, 0.55), R: V(NAV.x + 4.1, NAV.yB - 2.7, 0.7), P: V(NAV.x, NAV.yG - 1.0, 0.45), Cc: V(NAV.x + 1.5, NAV.yB - 2.9, 0.6), pos: V(0, 0, 0), NB: 11 };
      B.me = new T.Mesh(new T.SphereGeometry(0.66, low ? 18 : 28, low ? 12 : 20), new T.MeshPhysicalMaterial({ color: lin(T, C.ball), roughness: 0.5, metalness: 0, clearcoat: 0.35, clearcoatRoughness: 0.4, envMapIntensity: 0.6 })); root.add(B.me);
      B.ch = new T.InstancedMesh(new T.SphereGeometry(0.15, 8, 6), S1.mat(T, 0x8c3f52, { roughness: 0.6 }), B.NB); B.ch.frustumCulled = false; root.add(B.ch); }

    // --- катинар над Nav (рефрактерност) ---
    { const lm = ctx.lockM = new T.MeshStandardMaterial({ color: lin(T, 0x4a5058), roughness: 0.42, metalness: 0.35, envMapIntensity: 0.9, transparent: true, opacity: 0 });
      const lk = ctx.lock = new T.Group(), body = new T.Mesh(roundBox(T, 1.25, 0.98, 0.46), lm), sh = new T.Mesh(new T.TorusGeometry(0.37, 0.095, 8, low ? 14 : 22, Math.PI), lm); sh.position.y = 0.47; lk.add(body, sh);
      lk.position.set(NAV.x, NAV.yT + 1.9, 0.5); lk.visible = false; root.add(lk); }

    // --- блокери: TTX във външния вход, лидокаин във вътрешната кухина на Nav ---
    { const tg = S1.mat(T, C.ttx, { roughness: 0.55 }), t = ctx.ttx = new T.Group();
      [[0, 0, 0, 0.44], [0.36, 0.22, 0.1, 0.3], [-0.33, 0.2, 0.05, 0.31], [0.05, 0.42, 0.12, 0.27]].forEach(q => { const me = new T.Mesh(new T.SphereGeometry(q[3], 14, 10), tg); me.position.set(q[0], q[1], q[2]); t.add(me); });
      t.position.set(NAV.x, NAV.yT - 0.55, 0.42); t.visible = false; root.add(t);
      const lgm = S1.mat(T, C.lido, { roughness: 0.55 }), lgeo = new T.SphereGeometry(0.24, 12, 8); lgeo.scale(1.5, 0.9, 0.9); ctx.lido = [];
      const yc = (NAV.yT - 0.42 * (NAV.yT - NAV.yB) + NAV.yG) / 2;
      [[-0.28, 0.5, 0.5], [0.3, 0.2, -0.6], [-0.22, -0.15, 1.1], [0.26, -0.5, 0.3]].forEach(q => { const me = new T.Mesh(lgeo, lgm); me.position.set(NAV.x + q[0], yc + q[1] + 0.1, 0.42); me.rotation.z = q[2]; me.visible = false; root.add(me); ctx.lido.push(me); }); }

    // --- микроелектрод (стъклена пипета от цитозола) ---
    { const e = ctx.elec = new T.Group(), gg = new T.CylinderGeometry(0.07, 0.8, EL.len, low ? 14 : 22, 1, true); gg.translate(0, -EL.len / 2, 0);
      ctx.elM = new T.MeshPhysicalMaterial({ color: lin(T, 0xd5dde8), roughness: 0.12, metalness: 0, clearcoat: 1, clearcoatRoughness: 0.1, envMapIntensity: 1.3, transparent: true, opacity: 0, side: T.DoubleSide, depthWrite: false });
      const fg = new T.CylinderGeometry(0.035, 0.52, EL.len * 0.96, 12, 1, false); fg.translate(0, -EL.len / 2 - 0.2, 0);
      ctx.elF = new T.MeshStandardMaterial({ color: lin(T, 0x8d99ae), roughness: 0.4, transparent: true, opacity: 0, depthWrite: false });
      const a = new T.Mesh(gg, ctx.elM), b = new T.Mesh(fg, ctx.elF); a.renderOrder = 4; b.renderOrder = 3; e.add(b, a); e.position.set(EL.x, EL.y, EL.z); e.rotation.z = EL.rot; e.visible = false; root.add(e); }

    // --- знаци „+“ и „−“ по двата листа (брой ∝ |Vm|) и „+“ от електрода ---
    { const qg = new T.PlaneGeometry(0.78, 0.78), mk = (sg, hexc, n) => { const im = new T.InstancedMesh(qg, new T.MeshBasicMaterial({ map: chipTex(T, sg, hexc), transparent: true, opacity: 0.94, depthWrite: false }), n); im.count = 0; im.frustumCulled = false; im.renderOrder = 6; root.add(im); return im; };
      const xs = []; for (let x = -MW / 2 + 1.2; x <= MW / 2 - 1.2; x += 1.62) if (Math.abs(x - NAV.x) > NAV.gap + 1.3 && Math.abs(x - KV.x) > KV.gap + 1.7) xs.push(x);
      const sl = []; xs.forEach((x, k) => { sl.push([x, -0.7 - 0.5 * (k % 2)], [x + 0.8, -3.6 - 0.5 * (k % 2)]); });
      const rnd = RNG(77); for (let i = sl.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)), t = sl[i]; sl[i] = sl[j]; sl[j] = t; }
      ctx.slots = sl.slice(0, NQ); ctx.nq = ctx.slots.length;
      ctx.plus = mk(1, C.plus, ctx.nq + 26); ctx.minus = mk(-1, C.minus, ctx.nq);
      ctx.ep = { s: new Float32Array(26).fill(-1), sd: new Float32Array(26), acc: 0, nx: 0, n: 26 }; }

    // --- йони в двата разтвора (брой ∝ концентрация) и йони в порите ---
    { const rnd = RNG(4242), mkPts = n => Array.from({ length: n }, () => ({ x: 0, y: 0, z: 0, s: 1, x0: 0, y0: 0, z0: 0, ph: 0, io: 1 }));
      const place = (q, out, ylo, yhi) => { for (let k = 0; k < 30; k++) { q.x0 = (rnd() - 0.5) * (MW - 3); q.y0 = out * (ylo + rnd() * (yhi - ylo)); q.z0 = -0.5 - rnd() * (MD - 1.2);
        const nearN = Math.abs(q.x0 - NAV.x) < 5.2, nearK = Math.abs(q.x0 - KV.x) < 6.2; if (out > 0 ? !((nearN && q.y0 < 5.2) || (nearK && q.y0 < 4)) : !((nearN && q.y0 > -6) || (nearK && q.y0 > -4.2))) break; } q.ph = rnd() * 6.28; q.io = out; };
      const NAo = 40, NAi = 3, Ki = 28, KoN = 5, CaN = 10;
      ctx.naP = mkPts(NAo + NAi); ctx.naP.forEach((q, k) => place(q, k < NAo ? 1 : -1, 3.9, 10.5)); ctx.naO = NAo;
      ctx.kP = mkPts(Ki + KoN); ctx.kP.forEach((q, k) => place(q, k < Ki ? -1 : 1, 3.9, 10.5)); ctx.kI = Ki;
      ctx.caP = mkPts(CaN); ctx.caP.forEach(q => { place(q, 1, 3.3, 4.3); });
      ctx.naB = S1.ions(T, "na", NAo + NAi); ctx.kB = S1.ions(T, "k", Ki + KoN); ctx.caB = S1.ions(T, "ca", CaN); root.add(ctx.naB, ctx.kB, ctx.caB);
      ctx.naL = []; ctx.kL = []; ctx.caL = [];
      const mkTr = kind => { const o = { im: S1.ions(T, kind, NTR), s: new Float32Array(NTR).fill(-1), sd: new Float32Array(NTR), acc: 0, nx: 0, cnt: 0, pts: mkPts(NTR), live: [] }; root.add(o.im); return o; };
      ctx.naT = mkTr("na"); ctx.kT = mkTr("k"); }

    // --- стрелки (ток или движеща сила) до порите ---
    ctx.arNa = S1.arrow(T, C.na, { w: 0.12, head: 0.62 }); ctx.arK = S1.arrow(T, C.k, { w: 0.12, head: 0.62 }); root.add(ctx.arNa, ctx.arK); ctx.arNa.visible = ctx.arK.visible = false;

    // --- мащаб и етикети ---
    const sc = ctx.scaleBar = S1.scale(T, 5, "5 nm", { size: 0.95 }); sc.position.set(-MW / 2 + 3.6, -9.6, 0.6); root.add(sc);
    ctx.lead = S1.leaders(T, 6); root.add(ctx.lead.obj);
    ctx.LV = Array.from({ length: 12 }, () => V(0, 0, 0)); ctx.LA = []; ctx.labOut = []; ctx.labKey = "";
    ctx.TR = mkTrace(); buildHud(ctx);
  }
  function roundBox(T, w, h, d) { const g = roundRect(T, w, h, 0.16), e = new T.ExtrudeGeometry(g.parameters.shapes, { depth: d, bevelEnabled: true, bevelThickness: 0.05, bevelSize: 0.05, bevelSegments: 2, curveSegments: 5 }); g.dispose(); e.translate(0, 0, -d / 2); return e; }

  // ---------- йони през пората: излъчване ∝ |I| (без заделяне на памет в кадъра) ----------
  function transit(o, c, rate, dir, dt, t) {
    o.acc += Math.min(rate, NTR / TTR) * dt;
    while (o.acc >= 1) { o.acc -= 1; for (let k = 0; k < NTR; k++) { const j = (o.nx + k) % NTR; if (o.s[j] < 0) { o.s[j] = 0; o.sd[j] = ++o.cnt; o.nx = j + 1; break; } } }
    const L = o.live; let n = 0;
    for (let j = 0; j < NTR; j++) {
      let s = o.s[j]; if (s < 0) continue; s += dt / TTR; if (s >= 1) { o.s[j] = -1; continue; } o.s[j] = s;
      const sd = o.sd[j], ox = hsh(sd, 1) * 2 - 1, oz = hsh(sd, 2), oy = hsh(sd, 3) * 1.6, ox2 = hsh(sd, 4) * 2 - 1, oz2 = hsh(sd, 5);
      const yA = dir < 0 ? c.yT : c.yB, yZ = dir < 0 ? c.yB : c.yT, sg = dir < 0 ? 1 : -1, q = o.pts[n];
      if (s < 0.3) { const e = sm(s / 0.3); q.x = c.x + ox * 3.4 * (1 - e); q.y = yA + sg * (0.2 + (4.4 + oy) * (1 - e)); q.z = 0.36 + oz * 1.4 * (1 - e); }
      else if (s < 0.7) { const e = (s - 0.3) / 0.4; q.x = c.x + 0.1 * Math.sin(sd * 2.1 + e * 9); q.y = yA + sg * 0.2 + (yZ - yA - sg * 0.4) * e; q.z = 0.36; }
      else { const e = sm((s - 0.7) / 0.3); q.x = c.x + ox2 * 3.6 * e; q.y = yZ - sg * (0.2 + (4.2 + oy) * e); q.z = 0.36 + oz2 * 1.4 * e; }
      q.s = Math.min(1, s / 0.07, (1 - s) / 0.1); L[n++] = q;
    }
    L.length = n; o.im.put(L);
  }

  // ================= кадър =================
  function update(ctx, i, u, dt) {
    const S = ctx.S = ctx.get() || {}, p = S.p || MOCKP, T = ctx.T, G = ctx.G; dt = clamp(dt, 0, 0.05); ctx.t += dt; ctx.fr++; const t = ctx.t, sh = ctx.sh;
    if (i !== ctx.si) { ctx.si = i; ctx.labKey = ""; ctx.legKey = ""; }
    ctx.vh = G.cv.clientHeight || 460;
    const Vm = num(S.Vm, num(S.V, -65)), m = clamp(num(S.m, 0.05), 0, 1), h = clamp(num(S.h, 0.6), 0, 1), n = clamp(num(S.n, 0.32), 0, 1), m3h = num(S.m3h, 0), n4 = num(S.n4, 0);
    const INa = num(S.INa, 0), IK = num(S.IK, 0), Iext = num(S.Iext, 0), hA = num(S.hAvail, h), blk = clamp(num(S.block, num(S.b, 0)), 0, 1), gNaP = clamp(num(p.gNa, 1), 0, 1);
    const r4 = Math.min(1, dt * 4);

    // --- вратите: S4 ∝ m и n; пора ∝ m³h/0,25 и n⁴/0,35 ---
    chanUpd(ctx, ctx.nav, m, m3h * gNaP * (1 - blk) / 0.25, dt); chanUpd(ctx, ctx.kv, n, n4 / 0.35, dt);

    // --- IFM топката ∝ (1 − h): встрани (h ≈ 0,6) → в отвора (h → 0) ---
    { const B = ctx.ball, k = sm(clamp((0.62 - h) / 0.56, 0, 1)), a = ctx._a, b = ctx._b, w = 1 - k;
      a.copy(B.R).multiplyScalar(w * w).addScaledVector(B.Cc, 2 * w * k).addScaledVector(B.P, k * k);
      a.x += 0.12 * Math.sin(t * 1.3) * w; a.y += 0.1 * Math.sin(t * 1.7 + 1) * w; B.pos.copy(a); B.me.position.copy(a);
      // веригата: квадратична крива от котвата до топката с провисване
      b.copy(B.A).add(a).multiplyScalar(0.5); b.y -= 0.9 * w + 0.25; b.x += 0.5 * w;
      const M4 = ctx._m; for (let j = 0; j < B.NB; j++) { const f = (j + 0.5) / B.NB, g = 1 - f; M4.makeTranslation(g * g * B.A.x + 2 * g * f * b.x + f * f * a.x, g * g * B.A.y + 2 * g * f * b.y + f * f * a.y, g * g * B.A.z + 2 * g * f * b.z + f * f * a.z); B.ch.setMatrixAt(j, M4); }
      B.ch.instanceMatrix.needsUpdate = true; ctx.plug = k; }

    // --- катинар: hAvail < 0,35 плътен (абсолютна), 0,35–0,58 полупрозрачен (относителна) ---
    { const tg = i < 3 ? 0 : hA < 0.35 ? 1 : hA < 0.58 ? 0.42 : 0; sh.lock += (tg - sh.lock) * Math.min(1, dt * 5); ctx.lockM.opacity = sh.lock; ctx.lock.visible = sh.lock > 0.03; ctx.lockAbs = hA < 0.35; }

    // --- блокери ---
    { const tk = gNaP < 0.98 ? 1 : 0; sh.ttx += (tk - sh.ttx) * r4; ctx.ttx.visible = sh.ttx > 0.03; const s = sh.ttx * (0.7 + 0.5 * (1 - gNaP)); ctx.ttx.scale.set(s, s, s);
      const nl = blk > 0.02 || num(p.lido, 0) > 0 ? Math.max(1, Math.round(blk * 4)) : 0; for (let k = 0; k < 4; k++) ctx.lido[k].visible = k < nl; ctx.nLido = nl; }

    // --- микроелектрод и „+“ от върха му ∝ Iext ---
    { const on = Iext > 0.01 && i > 0, tg = on ? 1 : (i === 1 || i === 6) ? 0.5 : 0; sh.el += (tg - sh.el) * Math.min(1, dt * 5); ctx.elec.visible = sh.el > 0.02; ctx.elM.opacity = 0.42 * sh.el; ctx.elF.opacity = 0.3 * sh.el;
      const E = ctx.ep; E.acc += (on ? clamp(Iext / 10, 0.2, 4) * 5 : 0) * dt;
      while (E.acc >= 1) { E.acc -= 1; for (let k = 0; k < E.n; k++) { const j = (E.nx + k) % E.n; if (E.s[j] < 0) { E.s[j] = 0; E.sd[j] = j * 7.13 + t; E.nx = j + 1; break; } } }
      for (let j = 0; j < E.n; j++) if (E.s[j] >= 0) { E.s[j] += dt / 1.5; if (E.s[j] >= 1) E.s[j] = -1; } }

    // --- знаци „+“/„−“: брой ∝ |Vm|; при Vm > 0 полярността се обръща ---
    { const N = Math.min(ctx.nq, Math.round(ctx.nq * Math.abs(Vm) / 90)), neg = Vm < 0, M4 = ctx._m, q = G.cam.quaternion, a = ctx._a, s = ctx._s, sl = ctx.slots; let np = 0, nm = 0;
      s.set(1, 1, 1);
      for (let k = 0; k < N; k++) { const w = 0.06 * Math.sin(t * 1.1 + k * 1.9);
        a.set(sl[k][0] + w, (neg ? 1 : -1) * YQ, sl[k][1]); M4.compose(a, q, s); ctx.plus.setMatrixAt(np++, M4);
        a.set(sl[k][0] - w + 0.3, (neg ? -1 : 1) * YQ, sl[k][1]); M4.compose(a, q, s); ctx.minus.setMatrixAt(nm++, M4); }
      const E = ctx.ep; for (let j = 0; j < E.n; j++) { const e = E.s[j]; if (e < 0) continue; const d = hsh(E.sd[j], 1) < 0.62 ? 1 : -1, f = sm(e), sc = Math.min(1, e / 0.1, (1 - e) / 0.25);
        a.set(EL.x + d * f * (2.2 + 4.5 * hsh(E.sd[j], 2)), EL.y + 0.1 + (0.35) * Math.min(1, f * 3) - 0.15, EL.z - 0.2 - f * 2.4 * hsh(E.sd[j], 3)); s.set(sc, sc, sc); M4.compose(a, q, s); ctx.plus.setMatrixAt(np++, M4); }
      ctx.plus.count = np; ctx.minus.count = nm; ctx.plus.instanceMatrix.needsUpdate = true; ctx.minus.instanceMatrix.needsUpdate = true; ctx.nChg = N; }

    // --- вътрешният лист: Vm → полупрозрачен оттенък върху естествения корал ---
    if (Math.abs(Vm - ctx.vmT) > 0.6) { ctx.vmT = Vm; const c = vcol(T, Vm, ctx._col), al = 0.5;
      for (const Mb of ctx.mems) { if (!Mb.base) continue; const ar = Mb.hm.instanceColor.array, bs = Mb.base, ix = Mb.idx;
        for (let k = 0; k < ix.length; k++) { const o = ix[k] * 3, l = (bs[o] + bs[o + 1] + bs[o + 2]) / 1.9; ar[o] = bs[o] + (c.r * l - bs[o]) * al; ar[o + 1] = bs[o + 1] + (c.g * l - bs[o + 1]) * al; ar[o + 2] = bs[o + 2] + (c.b * l - bs[o + 2]) * al; }
        Mb.hm.instanceColor.needsUpdate = true; } }

    // --- йони в разтворите: показват се само тези, за които говори етапът ---
    { const WN = [1, 1, 1, 1, 0.45, 0.45, 1], WK = [1, 0.45, 0.45, 1, 1, 1, 1], WC = [1, 1, 0, 0, 0, 0, 1]; sh.na += (WN[i] - sh.na) * r4; sh.k += (WK[i] - sh.k) * r4; sh.ca += (WC[i] - sh.ca) * r4;
      const nNaO = Math.min(ctx.naO, Math.round(num(p.Nao, 145) * 0.2)), nKo = clamp(Math.round(num(p.Ko, 4) * 0.3), 1, ctx.kP.length - ctx.kI), nCa = clamp(Math.round(num(p.Ca, 2.4) * 2.5), 0, ctx.caP.length);
      const fill = (P, Lst, im, s0, vis) => { let c = 0; for (let k = 0; k < P.length; k++) { if (!vis(k)) continue; const q = P[k]; q.x = q.x0 + 0.45 * Math.sin(t * 0.5 + q.ph); q.y = q.y0 + 0.4 * Math.sin(t * 0.43 + q.ph * 2.3); q.z = q.z0 + 0.25 * Math.sin(t * 0.37 + q.ph * 1.7); q.s = s0; Lst[c++] = q; } Lst.length = c; im.put(Lst); };
      fill(ctx.naP, ctx.naL, ctx.naB, sh.na, k => (k < ctx.naO ? k < nNaO : true)); fill(ctx.kP, ctx.kL, ctx.kB, sh.k, k => (k < ctx.kI ? true : k - ctx.kI < nKo)); fill(ctx.caP, ctx.caL, ctx.caB, sh.ca, k => k < nCa && sh.ca > 0.03); }

    // --- поток през порите: Na⁺ навътре ∝ |INa|, K⁺ навън ∝ IK (еднакъв мащаб) ---
    transit(ctx.naT, NAV, Math.abs(INa) / KI, INa <= 0 ? -1 : 1, dt, t); transit(ctx.kT, KV, Math.abs(IK) / KI, IK >= 0 ? 1 : -1, dt, t);

    // --- стрелки: етап 3 → движеща сила за Na⁺; етапи 4–5 → токове; етап 6 → движеща сила за K⁺ ---
    { const a = ctx._a, b = ctx._b, xN = NAV.x - 1.55, xK = KV.x + 2.05; let LN = 0, LK = 0;
      if (i === 2) LN = clamp(Math.abs(num(S.dfNa, Vm - num(S.ENa, 50))) * 0.04, 0, 5);
      else if (i === 3 || i === 4) { LN = clamp(Math.abs(INa) / 800 * 4.6, 0, 5); LK = clamp(Math.abs(IK) / 800 * 4.6, 0, 5); }
      else if (i === 5) LK = clamp(Math.abs(num(S.dfK, Vm - num(S.EK, -77))) * 0.22, 0, 5);
      const dn = (i === 2 ? num(S.dfNa, -1) : INa) <= 0 ? -1 : 1, dk = (i === 5 ? num(S.dfK, 1) : IK) >= 0 ? 1 : -1;
      ctx.arNa.visible = LN > 0.28; if (ctx.arNa.visible) { a.set(xN, -dn * LN / 2 + 0.3, 0.6); b.set(xN, dn * LN / 2 + 0.3, 0.6); ctx.arNa.set(a, b).fit(G.cam, ctx.vh, 3.5); }
      ctx.arK.visible = LK > 0.28; if (ctx.arK.visible) { a.set(xK, -dk * LK / 2 + 0.2, 0.6); b.set(xK, dk * LK / 2 + 0.2, 0.6); ctx.arK.set(a, b).fit(G.cam, ctx.vh, 3.5); }
      ctx.LN = LN; ctx.LK = LK; }

    ctx.scaleBar.visible = i === 0;
    if (ctx.fr % 6 === 1) { trace(ctx.TR, p, performance.now()); labels(ctx, i, S, p, { Vm, m, h, n, hA, Iext, gNaP }); legend(ctx, i, gNaP, ctx.nLido); hudText(ctx, S, p, i, { Vm, m, h, n, INa, IK, Iext, hA }); }
    if (ctx.fr % 2 === 0) hudDraw(ctx, S, p, i, { Vm, m, h, n });
  }

  // ---------- етикети (≤ 5 на етап; водеща линия от обекта) ----------
  function labels(ctx, i, S, p, v) {
    const open = v.m > 0.5, plug = ctx.plug > 0.5, arN = ctx.arNa.visible, arK = ctx.arK.visible, el = ctx.elec.visible, lock = ctx.lock.visible ? (ctx.lockAbs ? 2 : 1) : 0;
    const dfN = Math.round(Math.abs(num(S.dfNa, 0))), dfK = Math.round(num(S.dfK, 0));
    const key = [i, open, plug, arN, arK, el, lock, i === 2 ? dfN : 0, i === 5 ? dfK : 0, ctx.ttx.visible, ctx.nLido > 0, v.n > 0.5, window.PHYS_LANG].join("|");
    if (key === ctx.labKey) return; ctx.labKey = key;
    const LA = ctx.LA, LV = ctx.LV; let c = 0, nv = 0; LA.length = 0;
    const add = (html, ax, ay, az, lx, ly, lz) => { if (c >= 5) return; const A = LV[nv++].set(ax, ay, az), B = LV[nv++].set(lx, ly, lz); LA[c++] = [html, A, B]; };
    const mV = " mV", N = NAV, K = KV, B = ctx.ball.pos;
    if (i === 0) {
      add(TT(TX.nav), N.x - 2.6, N.yT + 0.2, 0, N.x - 3.4, 7.6, 0); add(TT(TX.kv), K.x + 2.6, K.yT + 0.3, 0, K.x + 3, 7.0, 0);
      add(TT(TX.s4m), N.x - N.sx, N.sy + 1.7, 0.5, N.x - 7.4, 5.2, 0.5); add(TT(TX.ball), B.x + 0.5, B.y - 0.4, 0.6, B.x + 3.2, B.y - 2.2, 0.6); add(TT(TX.s4n), K.x - K.sx, K.sy + 1.7, 0.5, K.x - 5.6, 6.0, 0.5);
    } else if (i === 1) {
      if (el) add(TT(TX.elec), EL.x - 1.6, EL.y - 3.2, EL.z, EL.x - 3.2, EL.y - 6.6, EL.z);
      add(TT(TX.s4m), N.x - N.sx, N.sy + 1.6 + TRAV * v.m, 0.5, N.x - 5.8, 4.6, 0.5); add(TT(open ? TX.gateO : TX.gateC), N.x - 0.3, N.yG - 0.2, 0.4, N.x - 1.4, -6.8, 0.4);
    } else if (i === 2) {
      add(TT(TX.s4m), N.x + N.sx, N.sy + 1.5 + TRAV * v.m, 0.5, N.x + 6.4, 4.6, 0.5); add(TT(TX.naIn), N.x + 0.3, N.yT + 1.4, 0.4, N.x + 4.6, N.yT + 2.4, 0.4);
      if (arN) add(TT(TX.df) + " " + fx(dfN, 0) + mV, N.x - 1.55, 0.6, 0.6, N.x - 6.4, 4.4, 0.6);
      add(TT(open ? TX.gateO : TX.gateC), N.x - 0.7, N.yG - 0.3, 0.4, N.x - 4.6, -5.6, 0.4);
    } else if (i === 3) {
      add(TT(plug ? TX.ballIn : TX.ball), B.x + 0.4, B.y - 0.5, 0.6, N.x + 4.6, -8.2, 0.6); add(TT(TX.s4n), K.x - K.sx, K.sy - 1.3, 0.5, K.x - 7, -5.6, 0.5);
      if (arK) add(TT(TX.kOut), K.x + 2.05, 1.6, 0.6, K.x + 5.2, 6.2, 0.6); if (arN) add(TT(TX.naIn), N.x - 1.55, 1.2, 0.6, N.x - 5.6, 6.2, 0.6);
    } else if (i === 4) {
      add(TT(TX.kOut), K.x + 0.3, K.yT + 2.4, 0.4, K.x + 4.6, K.yT + 4.6, 0.4); add(TT(TX.s4n), K.x - K.sx, K.sy + 1.5 + TRAV * v.n, 0.5, K.x - 5.6, 5.6, 0.5);
      if (lock) add(TT(lock > 1 ? TX.refr : TX.refrRel), N.x + 0.7, N.yT + 1.9, 0.5, N.x + 3.6, N.yT + 5.2, 0.5);
      add(TT(plug ? TX.ballIn : TX.ball), B.x + 0.5, B.y - 0.4, 0.6, N.x + 5.6, -5.4, 0.6);
    } else if (i === 5) {
      if (arK) add(TT(TX.df) + " " + fs(dfK, 0) + mV, K.x + 2.05, 0.4, 0.6, K.x + 6.2, 5.4, 0.6); else add("V<sub>m</sub> ≈ E<sub>K</sub>", K.x + 0.4, K.yT + 0.2, 0.4, K.x + 5.2, 5.4, 0.4);
      add(TT(plug ? TX.ballOut : TX.ball), B.x + 0.4, B.y - 0.5, 0.6, N.x + 5.2, -8.4, 0.6); add(TT(TX.s4n), K.x - K.sx, K.sy - 1.3, 0.5, K.x - 6.6, -6, 0.5);
      if (lock) add(TT(lock > 1 ? TX.refr : TX.refrRel), N.x - 0.7, N.yT + 1.9, 0.5, N.x - 4.2, N.yT + 5, 0.5);
    } else {
      if (el) add(TT(p.mode === "pair" ? TX.s2 : TX.elec), EL.x - 1.6, EL.y - 3.2, EL.z, EL.x - 2.6, EL.y - 7, EL.z);
      if (lock) add(TT(lock > 1 ? TX.refr : TX.refrRel), N.x + 0.7, N.yT + 1.9, 0.5, N.x + 4.2, N.yT + 5.2, 0.5); else add(TT(TX.nav), N.x - 2.6, N.yT + 0.2, 0, N.x - 3.4, 7.6, 0);
      add(TT(plug ? TX.ballIn : TX.ball), B.x + 0.4, B.y - 0.5, 0.6, N.x + 5, -8.6, 0.6); add(TT(TX.kv), K.x + 2.6, K.yT + 0.3, 0, K.x + 3, 7.0, 0);
    }
    if (ctx.ttx.visible && c < 5 && i !== 4) add(TT(TX.ttx), N.x + 0.4, N.yT - 0.3, 0.5, N.x + 4.8, N.yT + 3.2, 0.5);
    if (ctx.nLido > 0 && c < 5 && i !== 4) add(TT(TX.lido), N.x + 0.5, (N.yT + N.yG) / 2 - 1.2, 0.5, N.x + 6.2, 0.6, 0.6);
    ctx.labOut = ctx.lead.set(LA);
  }
  function legend(ctx, i, gNaP, nLido) {
    const key = i + "|" + (gNaP < 0.98) + "|" + (nLido > 0) + "|" + window.PHYS_LANG; if (key === ctx.legKey) return; ctx.legKey = key;
    const el = ctx.G.cv.closest(".stage-card"), lg = el && el.querySelector(".legend"); if (!lg) return;
    let ks = LEGS[i].slice(); const ex = []; if (gNaP < 0.98) ex.push("ttx"); if (nLido > 0) ex.push("lido");
    if (ks.length + ex.length > 7) ks = ks.filter(k => k !== "lipid"); ks = ks.concat(ex).slice(0, 7);
    lg.innerHTML = ks.map(k => LR[k]).map(([c, l, s]) => `<span>${sw(c, s)}${TT(l)}</span>`).join("");
  }
  function stats(ctx, i) {
    const S = ctx.S, p = S.p || MOCKP, f = (v, d) => fx(num(v, 0), d), mV = " mV", uI = " " + TT(TX.uI), uG = " " + TT(TX.uG);
    const vm = ["V<sub>m</sub>", f(S.Vm, 1) + mV], gt = [TT(TX.sGates), f(S.m, 2) + " / " + f(S.h, 2) + " / " + f(S.n, 2)];
    const op = [TT(TX.sOpen), f(100 * num(S.m3h, 0), 1) + " / " + f(100 * num(S.n4, 0), 1) + " %"], cur = ["I<sub>Na</sub> / I<sub>K</sub>", f(S.INa, 0) + " / " + fs(num(S.IK, 0), 0) + uI];
    if (i === 0) return [vm, gt, op];
    if (i === 1) return [vm, [TT(TX.sStim), f(S.Iext, 0) + uI], [TT(TX.sThr), f(S.Vthr, 1) + mV], gt];
    if (i === 2) return [vm, ["g<sub>Na</sub>", f(S.gNa, 1) + uG], ["V<sub>m</sub> − E<sub>Na</sub>", f(S.dfNa, 0) + mV], cur];
    if (i === 3) return [vm, gt, cur, op];
    if (i === 4) return [vm, ["g<sub>K</sub>", f(S.gK, 1) + uG], cur, [TT(TX.sAvail), f(100 * num(S.hAvail, 0), 0) + " %"]];
    if (i === 5) return [vm, ["V<sub>m</sub> − E<sub>K</sub>", fs(num(S.dfK, 0), 1) + mV], gt, [TT(TX.sAvail), f(100 * num(S.hAvail, 0), 0) + " %"]];
    return [vm, [TT(TX.sAvail), f(100 * num(S.hAvail, 0), 0) + " %"], [TT(TX.sRef), f(S.ARP, 1) + " / " + f(S.RRP, 1) + " ms"], gt];
  }

  // ---------- HUD: „Vm = … mV“ долу вляво; мини-графика + лампи m/h/n долу вдясно ----------
  function buildHud(ctx) {
    const w = ctx.G.cv.parentNode, d = document.createElement("div"), box = "position:absolute;z-index:2;pointer-events:none;background:color-mix(in srgb,var(--panel) 90%,transparent);border:1px solid var(--line);border-radius:10px;";
    d.style.cssText = box + "left:10px;bottom:10px;font-size:12.5px;font-weight:600;padding:6px 9px;font-variant-numeric:tabular-nums";
    d.innerHTML = `<div data-k="t"></div><div data-k="s" style="font-weight:500;color:var(--muted);margin-top:2px"></div>`; w.appendChild(d);
    const pn = document.createElement("div"); pn.style.cssText = box + "right:10px;bottom:10px;padding:5px 6px 4px;line-height:0";
    const cv = document.createElement("canvas"); cv.style.display = "block"; pn.appendChild(cv); w.appendChild(pn);
    ctx.hud = { d, t: d.querySelector("[data-k=t]"), s: d.querySelector("[data-k=s]"), key: "", pn, cv, g: cv.getContext("2d"), off: document.createElement("canvas"), offKey: "", W: 0, H: 0, ink: "#1d1d1f", muted: "#5e5e63", cssAt: -1e9 };
  }
  function hudText(ctx, S, p, i, v) {
    const H = ctx.hud; if (!H) return;
    const nar = ctx.G.cv.clientWidth < 520, f = (x, d) => fx(num(x, 0), d), mV = " mV", uI = " " + TT(TX.uI); let a = "V<sub>m</sub> = " + f(v.Vm, 1) + mV, b = "";
    if (i === 0) b = TT(TX.rest) + " · m " + f(v.m, 2) + " · h " + f(v.h, 2) + " · n " + f(v.n, 2);
    else if (i === 1) b = TT(TX.stim) + " " + f(v.Iext, 0) + uI + " · " + TT(TX.thr) + " " + f(S.Vthr, 0) + mV;
    else if (i === 2) b = "I<sub>Na</sub> " + f(v.INa, 0) + uI + " · V<sub>m</sub> − E<sub>Na</sub> = " + f(S.dfNa, 0) + mV;
    else if (i === 3) b = "I<sub>Na</sub> " + f(v.INa, 0) + " · I<sub>K</sub> " + fs(num(v.IK, 0), 0) + uI;
    else if (i === 4) b = "g<sub>K</sub> " + f(S.gK, 1) + " " + TT(TX.uG) + " · h " + f(v.h, 2);
    else if (i === 5) b = "E<sub>K</sub> " + f(S.EK, 0) + mV + " · V<sub>m</sub> − E<sub>K</sub> = " + fs(num(S.dfK, 0), 1) + mV;
    else if (p.mode === "pair") { const t2 = 5 + num(p.isi, 15), t = num(S.t, 0); b = "S2 " + TT(TX.after) + " " + f(p.isi, 0) + " ms · " + f(p.A2, 0) + uI + (t > t2 + 2.2 ? " → " + (num(S.spk2, 0) > 0 ? TT(TX.ap2) + " " + fs(num(S.peak2, 0), 0) + mV : TT(TX.noAP)) : ""); }
    else b = "h " + f(v.h, 2) + " · " + TT(TX.sAvail).toLowerCase() + " " + f(100 * v.hA, 0) + " %";
    const k = a + "|" + b + "|" + nar; if (k !== H.key) { H.key = k; H.t.innerHTML = a; H.s.innerHTML = b; H.d.style.fontSize = nar ? "11.5px" : "12.5px"; H.d.style.maxWidth = nar ? "46%" : "min(330px,52%)"; }
  }
  function hudDraw(ctx, S, p, i, v) {
    const H = ctx.hud, TR = ctx.TR; if (!H || !TR.n) return;
    const cw = ctx.G.cv.clientWidth || 700, nar = cw < 520, W = nar ? 164 : 236, PH = nar ? 76 : 104, LH = nar ? 40 : 44, HT = PH + LH, dpr = Math.min(2, window.devicePixelRatio || 1), now = performance.now();
    if (now - H.cssAt > 1500) { H.cssAt = now; try { const cs = getComputedStyle(H.pn); H.ink = cs.getPropertyValue("--ink").trim() || H.ink; H.muted = cs.getPropertyValue("--muted").trim() || H.muted; } catch (e) { /* */ } }
    if (H.W !== W || H.H !== HT || H.dpr !== dpr) { H.W = W; H.H = HT; H.dpr = dpr; H.cv.width = W * dpr; H.cv.height = HT * dpr; H.cv.style.width = W + "px"; H.cv.style.height = HT + "px"; H.off.width = W * dpr; H.off.height = HT * dpr; H.offKey = ""; }
    const x0 = 3, x1 = W - 40, y0 = 5, y1 = PH - 13, X = t => x0 + clamp(t / TR.xmax, 0, 1) * (x1 - x0), Y = mv => y1 - (clamp(mv, -95, 62) + 95) / 157 * (y1 - y0);
    const ENa = num(S.ENa, 50), EK = num(S.EK, -77), Vthr = num(S.Vthr, NaN), ARP = num(S.ARP, NaN), RRP = num(S.RRP, NaN), cNa = hx(C.na), cK = hx(C.k), FONT = "600 11px Commissioner, system-ui, sans-serif";
    const key = [TR.ver, W, dpr, H.ink, i, Math.round(ENa), Math.round(EK), Math.round(Vthr), i === 6 ? Math.round(ARP * 4) + "/" + Math.round(RRP * 4) : "", window.PHYS_LANG].join("|");
    if (key !== H.offKey) {   // статичната част: оси, прозорец на етапа, криви
      H.offKey = key; const g = H.off.getContext("2d"); g.setTransform(dpr, 0, 0, dpr, 0, 0); g.clearRect(0, 0, W, HT);
      const tw = TW[i] || [0, TR.xmax]; if (i > 0 && i < 6) { g.fillStyle = H.ink; g.globalAlpha = 0.09; g.fillRect(X(tw[0]), y0, Math.max(2, X(tw[1]) - X(tw[0])), y1 - y0); g.globalAlpha = 1; }
      if (i === 6 && isFinite(ARP)) { g.globalAlpha = 0.5; g.fillStyle = hx(C.gr); g.fillRect(X(5), y1 - 5, X(5 + ARP) - X(5), 5); if (isFinite(RRP)) { g.globalAlpha = 0.3; g.fillStyle = "#868e96"; g.fillRect(X(5 + ARP), y1 - 5, X(5 + RRP) - X(5 + ARP), 5); } g.globalAlpha = 1; }
      g.lineWidth = 1; g.setLineDash([3, 3]); g.globalAlpha = 0.55;
      g.strokeStyle = cNa; g.beginPath(); g.moveTo(x0, Y(ENa)); g.lineTo(x1 + 6, Y(ENa)); g.stroke(); g.strokeStyle = cK; g.beginPath(); g.moveTo(x0, Y(EK)); g.lineTo(x1 + 6, Y(EK)); g.stroke();
      if (isFinite(Vthr)) { g.setLineDash([1.5, 3]); g.strokeStyle = H.muted; g.beginPath(); g.moveTo(x0, Y(Vthr)); g.lineTo(x1, Y(Vthr)); g.stroke(); }
      g.setLineDash([]); g.globalAlpha = 1;
      const line = (arr, col, lw, fy) => { g.strokeStyle = col; g.lineWidth = lw; g.lineJoin = "round"; g.beginPath(); const st = Math.max(1, Math.floor(TR.n / ((x1 - x0) * 2))); for (let k = 0; k < TR.n; k += st) { const x = X(k * TR.dt), y = fy(arr[k]); if (k) g.lineTo(x, y); else g.moveTo(x, y); } g.stroke(); };
      const yg = q => y1 - clamp(q / 0.4, 0, 1) * (y1 - y0) * 0.46;
      line(TR.a, cNa, 1.3, yg); line(TR.b, cK, 1.3, yg); line(TR.V, H.ink, 1.9, Y);
      g.font = FONT; g.textBaseline = "middle"; g.textAlign = "left"; g.fillStyle = cNa; g.fillText("E", x1 + 17, Y(ENa) + 1); g.font = "600 9px Commissioner, system-ui, sans-serif"; g.fillText("Na", x1 + 24, Y(ENa) + 4);
      g.font = FONT; g.fillStyle = cK; g.fillText("E", x1 + 17, Y(EK) - 1); g.font = "600 9px Commissioner, system-ui, sans-serif"; g.fillText("K", x1 + 24, Y(EK) + 2);
      g.font = FONT; g.fillStyle = H.muted; g.textAlign = "left"; g.textBaseline = "alphabetic"; g.fillText("0", x0, PH - 2); g.textAlign = "right"; g.fillText(fx(TR.xmax, 0) + " ms", x1, PH - 2);
    }
    const g = H.g; g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, H.cv.width, H.cv.height); g.drawImage(H.off, 0, 0); g.setTransform(dpr, 0, 0, dpr, 0, 0);
    // курсор и „батерии в паралел“: Vm между EK и ENa, дебелината на връзката ∝ дела на проводимостта
    const t = num(S.t, 0), cx = X(t), cy = Y(v.Vm), gx = x1 + 9, gN = Math.max(0, num(S.gNa, 0)), gK = Math.max(0, num(S.gK, 0)), wN = gN / Math.max(1e-6, gN + gK);
    g.strokeStyle = H.ink; g.globalAlpha = 0.45; g.lineWidth = 1; g.beginPath(); g.moveTo(cx, y0); g.lineTo(cx, y1); g.stroke(); g.globalAlpha = 1;
    g.lineCap = "round"; g.strokeStyle = cNa; g.lineWidth = 1 + 6 * wN; g.beginPath(); g.moveTo(gx, cy); g.lineTo(gx, Y(ENa)); g.stroke(); g.strokeStyle = cK; g.lineWidth = 1 + 6 * (1 - wN); g.beginPath(); g.moveTo(gx, cy); g.lineTo(gx, Y(EK)); g.stroke(); g.lineCap = "butt";
    g.fillStyle = H.ink; g.beginPath(); g.arc(cx, cy, 3.2, 0, 7); g.fill(); g.beginPath(); g.arc(gx, cy, 4.2, 0, 7); g.fill();
    // лампи m / h / n: яркостта е стойността на вратата
    const lamps = [["m", v.m, hx(C.s4)], ["h", v.h, hx(C.ball)], ["n", v.n, hx(C.s4)]], lw = W / 3, ly = PH + LH / 2 + 1, r = nar ? 9.5 : 11;
    for (let k = 0; k < 3; k++) { const [nm, val, col] = lamps[k], x = lw * k + r + 5;
      g.globalAlpha = 0.14 + 0.86 * clamp(val, 0, 1); g.fillStyle = col; g.beginPath(); g.arc(x, ly, r, 0, 7); g.fill(); g.globalAlpha = 1; g.strokeStyle = col; g.lineWidth = 1.6; g.beginPath(); g.arc(x, ly, r, 0, 7); g.stroke();
      g.fillStyle = val > 0.55 ? "#fff" : H.ink; g.font = "700 12px Commissioner, system-ui, sans-serif"; g.textAlign = "center"; g.textBaseline = "middle"; g.fillText(nm, x, ly + 0.5);
      g.fillStyle = H.ink; g.font = "600 " + (nar ? 11 : 12) + "px Commissioner, system-ui, sans-serif"; g.textAlign = "left"; g.fillText(fx(val, 2), x + r + 4, ly + 0.5); }
  }

  function dispose(ctx) {
    if (!ctx || ctx.dead) return; ctx.dead = true;
    try {
      const G = ctx.G; if (!G) return;
      [ctx.nav, ctx.kv].forEach(o => { if (o && o.g && o.g.userData) o.g.userData.dead = true; });
      if (window.S1K) S1K.dispose(ctx.root); G.scene.remove(ctx.root);
      if (ctx.hud) { ctx.hud.d.remove(); ctx.hud.pn.remove(); ctx.hud.off.width = ctx.hud.off.height = 0; }
      if (G.ren) G.ren.localClippingEnabled = false;
      if (window.SEC3D && SEC3D[ID] && SEC3D[ID]._ctx === ctx) SEC3D[ID]._ctx = null;
    } catch (e) { /* вече изчистено */ }
  }

  function mkCfg(H, id, h, nar) {
    const foc = FOC.map((f, i) => { const q = f.slice(); if (nar) q[3] *= FNAR[i]; return q; });
    return {
      id, title: TX.title, intro: isReal() ? TX.intro : TX.introS, h: h || 460, dur: 8,
      cam: (f => ({ r: f[3], th: f[4], phi: f[5], target: [f[0], f[1], f[2]], min: 6, max: 150, fov: 38 }))(foc[0]),
      foc, legend: LEGS[0].map(k => { const r = LR[k]; return [Array.isArray(r[0]) ? r[0][0] : r[0], r[1], r[2]]; }), stages: STG,
      build(G, T, ctx) { build(G, T, ctx, H); legend(ctx, 0, 1, 0); },
      update(ctx, i, u, dt, tAbs) { if (ctx.dead || H.dead) return; try { update(ctx, i, u, dt, tAbs); } catch (e) { if (!ctx.errLogged) { ctx.errLogged = 1; console.error("ap-3d update:", e); } } },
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
      let sv = null; try { sv = stageViewer(par, mkCfg(H, id, hpx, nar), next); } catch (e) { console.error(e); }
      return () => { H.dead = true; dispose(H.ctx); if (sv && sv.card && sv.card.parentNode) sv.card.remove(); };
    },
    _ctx: null
  };
})();
