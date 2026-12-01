/* ===== cardio: 3D — ляво сърце в разрез по дългата ос (парастернален изглед). САМО рендерира getState(). =====
   Реалистичен режим: „Cardiac Anatomy: Parasternal Long Axis“ (eLearningUMCG, CC BY-SA 4.0) — фотограметрия на истински
   човешки препарат (ORG.load("heart_plax"), цветове по върхове, ORG.env). Разрезът е към камерата, върхът долу-вляво,
   клапите и коренът на аортата горе-вдясно. 1 единица ≈ 3,7 cm (ЛК от върха до основата ≈ 7,4 cm).
   Анимация (само деформация на върховете на модела, по getState()):
     ЛК — радиално свиване към дългата ос (стената се удебелява: r'² = r² − rc²(1 − sR²)) и слизане на основата към върха (MAPSE ≈ 1 cm);
     ЛП — мащаб по V_la; възходяща аорта — радиус по P_ao; предното митрално платно (истинското, с хордите) се завърта около
     пръстена по mv_open; аортните платна (истинските) се разтварят към стената по av_open (ограничено при стеноза).
   Режим „Опростен“ (MK.real=false): процедурни ЛК/ЛП/аорта с процедурни платна (старата схема).
   Вход всеки кадър (spec.json state/derived): tc, T, V_lv, V_la, P_ao, P_lv, P_la, Q_mv, Q_av, Q_pv, e_lv, e_la,
   mv_open, av_open, phase, EDV, ESV, SW, LVSP, AVgrad, RF и p:{HR, Ees, V0, A, k, Rav, Rmr}.
   3D само записва последния завършен цикъл от getState() и го пуска забавено за всеки етап (прозорец по phase).
   SEC3D.cardio.mount(wrap, getState) → stop: заменя wrap с поетапен изглед (stageViewer) на същото място.
   Без getState (само за тест): чете window.__S.cardio / __M.cardio, иначе MOCK(). */
(function () {
  "use strict";
  const ID = "cardio";
  const EN = {}, L = (bg, en) => { EN[bg] = en; return bg; };
  const TT = s => (typeof window.T === "function" ? window.T(s) : s);
  const isEN = () => window.PHYS_LANG === "en";
  const fx = (x, d) => { const s = (isFinite(x) ? +x : 0).toFixed(d); return isEN() ? s : s.replace(".", ","); };
  const fill = (tpl, a, b, c) => { let i = 0; const v = [a, b, c]; return tpl.replace(/#/g, () => (i < 3 && v[i] != null ? v[i++] : "#")); };
  const clamp = (x, a, b) => (x < a ? a : x > b ? b : x);
  const sm = x => (x <= 0 ? 0 : x >= 1 ? 1 : x * x * (3 - 2 * x));
  const tab = (X, Y, x) => { const n = X.length - 1; if (x <= X[0]) return Y[0]; if (x >= X[n]) return Y[n]; let i = 1; while (X[i] < x) i++; return Y[i - 1] + (Y[i] - Y[i - 1]) * (x - X[i - 1]) / (X[i] - X[i - 1]); };
  const LOW = () => (typeof LOWGPU !== "undefined" && !!LOWGPU);

  // ---------- цветове (ZC / 3D_API.md; без зелено и жълто) ----------
  const C = { red: "#e03131", dark: "#7a1a1a", blue: "#1c7ed6", vio: "#9c36b5", teal: "#0c8599", pink: "#c2566b", org: "#e8590c", gray: "#868e96", g2: "#495057" };

  // ---------- ориентири в света на сцената (изчислени от HRA: разрез през върха, митралния и аортния пръстен; z = към зрителя) ----------
  const LM = {
    apex: [1.295, -1.243, 0], mv: [-0.73, 0.159, 0.036], mvN: [0.869, -0.495, -0.017], av: [-0.466, 0.918, -0.013], avN: [-0.12, 0.985, -0.13], la: [-1.073, 0.812, -0.16],
    ao: [[-0.466, 0.918, -0.013], [-0.485, 1.247, -0.046], [-0.57, 1.555, -0.099], [-0.55, 1.839, -0.254], [-0.624, 1.973, -0.531], [-0.709, 2.179, -0.802], [-0.878, 2.086, -1.092],
      [-1.144, 1.995, -1.273], [-1.374, 1.761, -1.18], [-1.635, 1.65, -1.06], [-1.825, 1.403, -0.88], [-1.935, 1.188, -0.657], [-2.027, 0.955, -0.458], [-1.968, 0.683, -0.28], [-1.997, 0.439, -0.071]],
    br: [[[-0.66, 2.15, -0.8], [-0.69, 2.95, -1.05]], [[-0.8, 2.12, -1.1], [-0.74, 2.85, -1.55]], [[-1.05, 2.05, -1.25], [-1.08, 2.7, -1.75]]],
    pv: [[[-1.743, 1.304, 0.847], [-1.619, 1.009, 0.423]], [[-1.414, 1.505, 0.977], [-1.186, 1.557, 0.456]], [[-1.47, 0.088, -0.734], [-1.526, 0.556, -0.347]], [[-0.911, 1.046, -1.328], [-0.969, 0.778, -0.945]]],
    pap: [[[0.017, -0.285, -0.25], [-0.19, -0.07, -0.23]], [[-0.004, -0.493, -0.1], [-0.19, -0.36, -0.1]]],
    // HRA → сцена: w = [ex,ey,ez]·(s·(p − cen) − c0)
    XF: { cen: [0.018727120012044907, 0.4760887771844864, 0.03758065542206168], s: 26.79917479490788, c0: [0.39905324143668014, -0.1531730641921361, 0.10140831458071867],
      ex: [0.17400707797449144, 0, 0.9847444017686922], ey: [-0.6325464925010678, 0.7664148957326489, 0.11177272665417833], ez: [-0.7547227780048618, -0.6423458629111836, 0.13336161652256276] }
  };
  const RC_U = [0, 0.05, 0.15, 0.3, 0.5, 0.7, 0.9, 1, 1.15], RC_R = [0, 0.15, 0.3, 0.41, 0.48, 0.52, 0.52, 0.48, 0.42];       // кухина на ЛК (HRA, ED)
  const RE_U = [-0.05, 0, 0.1, 0.25, 0.45, 0.65, 0.85, 1, 1.04], RE_R = [0, 0.25, 0.5, 0.66, 0.76, 0.8, 0.8, 0.72, 0.6];      // епикард (опростен)
  const LA_H = [0, 0.2, 0.5, 0.8, 1.1, 1.3, 1.45], LA_R = [0.44, 0.58, 0.72, 0.74, 0.62, 0.38, 0];                           // ЛП от пръстена нагоре
  // таблиците на кухините: опростен режим — горните; реалистичен — от heart_plax (TB, задава се в frames())
  let TB = null;
  const Rc = u => (TB ? tab(TB.rcU, TB.rcR, u) : tab(RC_U, RC_R, u)), RLa = h => (TB ? tab(TB.laH, TB.laR, h) : tab(LA_H, LA_R, h));

  // ---------- heart_plax (UMCG): M = (свят GLB − c)·k (най-голям размер 3); сцена = s·Rz(θ)·R1·(M − C0) ----------
  // Равнината на разреза в M: z = 0,153x + 0,148y + 0,083 (напасната по ръба на среза); R1 я обръща към +z (z = 0 в сцената),
  // θ = 35° завърта върха долу-вляво, s = 1,9 → 1 ед. ≈ 3,7 cm (в M: ЛК 1,05 ед. ≈ 7,4 cm; аортен пръстен 0,36 ед. ≈ 2,5 cm).
  const PX = (() => {
    const c = [-663.4750786038426, -546.7156400590195, 308.84044562400516], k = 2.5565941897026097, s = 1.9, th = 35 * Math.PI / 180;
    const zp = (x, y) => 0.153 * x + 0.148 * y + 0.083, C0 = [-0.03, 0.1, zp(-0.03, 0.1)];
    const nl = Math.hypot(0.153, 0.148, 1), n = [-0.153 / nl, -0.148 / nl, 1 / nl], sa = Math.hypot(n[0], n[1]), ca = n[2], kx = n[1] / sa, ky = -n[0] / sa;
    // Rodrigues (ос k = n × z, ъгъл: sin = sa, cos = ca)
    const R1 = [ca + kx * kx * (1 - ca), kx * ky * (1 - ca), ky * sa, kx * ky * (1 - ca), ca + ky * ky * (1 - ca), -kx * sa, -ky * sa, kx * sa, ca];
    const ct = Math.cos(th), st = Math.sin(th), R = [];
    for (let j = 0; j < 3; j++) { R[j] = s * (ct * R1[j] - st * R1[3 + j]); R[3 + j] = s * (st * R1[j] + ct * R1[3 + j]); R[6 + j] = s * R1[6 + j]; }
    const d = (x, y, z) => [R[0] * x + R[1] * y + R[2] * z, R[3] * x + R[4] * y + R[5] * z, R[6] * x + R[7] * y + R[8] * z];
    return { c, k, s, R, C0, zp, d, f: (x, y, dz) => d(x - C0[0], y - C0[1], zp(x, y) + (dz || 0) - C0[2]), u: (x, y) => { const v = d(x, y, 0), l = Math.hypot(v[0], v[1], v[2]); return [v[0] / l, v[1] / l, v[2] / l]; } };
  })();
  // ориентири на препарата (M: x, y по разреза, dz = дълбочина зад среза), прочетени от ортогонални снимки с решетка
  const LMR = (() => {
    const P = (x, y, dz) => PX.f(x, y, dz == null ? -0.06 : dz);
    return {
      apex: P(-1.0, 0.08), base: P(0.03, -0.15), mv: P(-0.03, -0.31, -0.1), ma: P(0.05, -0.1, -0.15), mvN: PX.u(-0.942, 0.336),
      av: P(0.1, 0.16, -0.06), avN: PX.u(0.975, 0.22), la: P(0.36, -0.3, -0.2), laN: PX.u(0.942, -0.336),
      ao: [[0.1, 0.16], [0.3, 0.22], [0.55, 0.3], [0.8, 0.35], [1.05, 0.38]].map(a => P(a[0], a[1], -0.08)),
      pv: [[P(0.62, -0.42, -0.42), P(0.5, -0.36, -0.26)], [P(0.66, -0.18, -0.4), P(0.52, -0.22, -0.25)], [P(0.45, -0.48, -0.4), P(0.38, -0.4, -0.25)], [P(0.7, -0.3, -0.36), P(0.56, -0.3, -0.22)]],
      pap: [[P(-0.62, -0.25, -0.2), P(-0.52, -0.1, -0.15)], [P(-0.62, -0.25, -0.2), P(-0.52, -0.1, -0.15)]],
      Ra: 0.18 * PX.s, aoR: 0.2 * PX.s, dep: 0.55, cen: [0, 0, 0],
      // кухина на ЛК: радиус по оста (u = 0 връх … 1 основа), ЛП: радиус по височината от митралния пръстен (в ед. на сцената)
      rcU: [0, 0.05, 0.15, 0.3, 0.5, 0.7, 0.9, 1, 1.06, 1.12], rcR: [0, 0.08, 0.17, 0.24, 0.28, 0.29, 0.27, 0.24, 0.12, 0].map(r => r * PX.s),
      laH: [0, 0.2, 0.5, 0.8, 1.1, 1.3, 1.45], laR: [0.2, 0.22, 0.24, 0.24, 0.2, 0.12, 0].map(r => r * PX.s)
    };
  })();

  // ---------- текстове (BG → EN) ----------
  const TX = {
    title: L("Сърдечен цикъл в 3D: лявото сърце", "Cardiac cycle in 3D: the left heart"),
    intro: L("Парастернален разрез по дългата ос на истинско човешко сърце (фотограметрия на препарат, истински мащаб). Стените и клапите се движат по модела; кръвта е показана с маркери (≈3 mL всеки), не с еритроцити. Всяка фаза се пуска забавено от последния цикъл на модела.",
      "Parasternal long-axis cut through a real human heart (photogrammetry of a specimen, true scale). The walls and valves move according to the model; blood is shown as markers (≈3 mL each), not red cells. Each phase is replayed in slow motion from the model's last cycle."),
    introS: L("Разрез по дългата ос на ЛК (опростен процедурен модел: ЛК, ЛП и аорта като гладки тела). Частиците са маркери на кръвта (≈3 mL всяка), не еритроцити. Всяка фаза се пуска забавено от последния цикъл на модела.",
      "Long-axis cut through the LV (simplified procedural model: LV, LA and aorta as smooth bodies). The particles are blood markers (≈3 mL each), not red cells. Each phase is replayed in slow motion from the model's last cycle."),
    mA: L("Фазите", "The phases"), mB: L("Криви и клапи", "Curves and valves"), cA: L("Един удар", "One beat"), cB: L("Wiggers, PV, патология", "Wiggers, PV, pathology"),
    lv: L("ЛК", "LV"), la: L("ЛП", "LA"), ao: L("Аорта", "Aorta"), mvl: L("Митрална клапа", "Mitral valve"), avl: L("Аортна клапа", "Aortic valve"), pvl: L("Бел. вени", "Pulm. veins"),
    pLV: L("P ЛК # mmHg", "LV P # mmHg"), pAO: L("P ао # mmHg", "Aortic P # mmHg"), pLA: L("P ЛП # mmHg", "LA P # mmHg"), qMV: L("Q митр. # mL/s", "Q mitral # mL/s"), qAV: L("Q аорт. # mL/s", "Q aortic # mL/s"),
    grad: L("градиент # mmHg", "gradient # mmHg"), rf: L("регург. # %", "regurg. # %"), back: L("обратна струя", "backflow jet"),
    slow: L("забавено ×# · t = # s", "slowed ×# · t = # s"), live: L("на живо · t = # s", "live · t = # s"), rec: L("запис на цикъла…", "recording the cycle…"),
    hint: L("избери пресет „Аортна стеноза“ или „Митрална регургитация“", "choose the “Aortic stenosis” or “Mitral regurgitation” preset"),
    phase: L("Фаза #", "Phase #"), sPh: L("Фаза", "Phase"), sV: L("Обем ЛК", "LV volume"), sP: L("P ЛК / аорта", "LV / aortic P"), sPla: L("P ЛП", "LA P"), sQ: L("Q митр. / аорт.", "Q mitral / aortic"),
    sSV: L("Ударен обем", "Stroke volume"), sSW: L("Ударна работа", "Stroke work"), sEF: L("EF", "EF"), sGr: L("Градиент ЛК–аорта", "LV–aorta gradient"), sRF: L("Регургитантна фракция", "Regurgitant fraction"),
    wT: L("Wiggers: ЛК, аорта, ЛП", "Wiggers: LV, aorta, LA"), pvT: L("PV примка на ЛК", "LV PV loop"), Vlv: L("V ЛК", "LV V"), Plv: L("P ЛК", "LV P"), Pao: L("P ао", "Aortic P"), Pla: L("P ЛП", "LA P"),
    vax: L("обем ЛК, mL", "LV volume, mL"), pax: L("P ЛК, mmHg", "LV P, mmHg"), sv: L("SV = # mL", "SV = # mL"), sw: L("SW = # J", "SW = # J"), vw: L("v-вълна", "v wave"), aw: L("a-вълна", "a wave"),
    gr: L("градиент", "gradient"), prev: L("преди", "before")
  };
  const PH = ["", L("изоволумично съкращение", "isovolumic contraction"), L("бързо изтласкване", "rapid ejection"), L("бавно изтласкване", "reduced ejection"),
    L("изоволумична релаксация", "isovolumic relaxation"), L("бързо пълнене", "rapid filling"), L("диастаза", "diastasis"), L("предсърдна систола", "atrial systole")];
  // легенда: само цветовете, които са в сцената (по изглед; розовото — само при регургитация)
  const LGR = {
    blood: ["#9e1f24", L("кръв (маркер ≈3 mL)", "blood (marker ≈3 mL)")], tis: ["#a86870", L("миокард (препарат)", "myocardium (specimen)"), "box"],
    valv: ["#e4d3d3", L("клапи и хорди", "valves and chordae"), "box"], act: [C.red, L("съкращение (светене)", "contraction (glow)"), "box"],
    jet: [C.pink, L("обратна струя (МР)", "backflow jet (MR)")]
  };
  const LG = {
    red: [C.red, L("кръв, P ЛК", "blood, LV P")], pink: [C.pink, L("регургитация", "regurgitation")], vio: [C.vio, L("ЛП, P ЛП", "LA, LA P"), "box"],
    gA: [C.g2, L("аорта, бел. вени", "aorta, pulm. veins"), "box"], gB: [C.g2, L("аорта, EDPVR", "aorta, EDPVR"), "box"], valA: [C.gray, L("клапи", "valves"), "box"], valB: [C.gray, L("клапи, ESPVR", "valves, ESPVR"), "box"],
    teal: [C.teal, L("обем ЛК (контур)", "LV volume (contour)")], tealB: [C.teal, L("V ЛК", "LV V")], blue: [C.blue, L("P аорта", "aortic P")]
  };
  const LGc = { red: [C.red, L("P ЛК, PV примка", "LV P, PV loop")], gB: [C.g2, "EDPVR", "box"] };
  const legFor = (mech, mr, real) => real
    ? (mech === "curves" ? [LGc.red, LG.blue, LG.vio, LG.tealB, LG.valB, LGc.gB, LGR.blood] : [LGR.blood, LGR.tis, LGR.valv, LGR.act]).concat(mr ? [LGR.jet] : [])
    : (mech === "curves" ? [LG.red, LG.blue, LG.vio, LG.tealB, LG.valB, LG.gB] : [LG.red, LG.vio, LG.gA, LG.valA, LG.teal]).concat(mr ? [LG.pink] : []);
  const isReal = () => !(typeof MK !== "undefined" && MK.real === false);
  const LEG = legFor("cyc", false, isReal());
  [LGR, LGc].forEach(G_ => Object.keys(G_).forEach(k => { const [c, bg, sh] = G_[k], i = `<i class="${sh || "dot"}" style="background:${c}"></i>`; if (EN[bg]) EN[i + bg] = i + EN[bg]; }));
  Object.keys(LG).forEach(k => { const [c, bg, sh] = LG[k], i = `<i class="${sh || "dot"}" style="background:${c}"></i>`; EN[i + bg] = i + EN[bg]; });   // i18n превежда целия <span>
  // етапите — от spec.json (t, short, badge, d)
  const SD = [
    ["Бързо и бавно пълнене", "Rapid and slow filling", "Пълнене", "Filling", "1",
      "Налягането в ЛК пада под това в ЛП и <b>митралната клапа се отваря</b>. През първата трета на диастолата кръвта нахлува бързо, после притокът почти спира (диастаза). Аортната клапа е затворена, а аортата се свива и поддържа налягането.",
      "LV pressure falls below LA pressure and <b>the mitral valve opens</b>. In the first third of diastole blood rushes in, then inflow almost stops (diastasis). The aortic valve is closed, and the aorta recoils and maintains the pressure."],
    ["Предсърдна систола", "Atrial systole", "Предсърдие", "Atrium", "2",
      "В края на диастолата ЛП се съкращава (a-вълна, 7–8 mmHg) и довършва пълненето. Добавя около 20% от пълненето на камерата — ЛК достига крайния диастолен обем (≈120 mL).",
      "At the end of diastole the LA contracts (a wave, 7–8 mmHg) and completes filling. It adds about 20% of ventricular filling — the LV reaches its end-diastolic volume (≈120 mL)."],
    ["Изоволумично съкращение", "Isovolumic contraction", "Изоволумно", "Isovolumic", "3",
      "Камерата започва да се съкращава и <b>митралната клапа се затваря</b> (първи тон). И двете клапи са затворени: обемът не се променя, а налягането в ЛК бързо расте до ≈80 mmHg.",
      "The ventricle begins to contract and <b>the mitral valve closes</b> (first heart sound). Both valves are closed: the volume does not change, while LV pressure rises rapidly to ≈80 mmHg."],
    ["Бързо и бавно изтласкване", "Rapid and reduced ejection", "Изтласкване", "Ejection", "4",
      "Когато P<sub>ЛК</sub> надмине аортното (≈80 mmHg), <b>аортната клапа се отваря</b>. Около 70% от кръвта излиза в първата трета на изтласкването (бързо), останалото — по-бавно. Налягането в аортата стига ≈120 mmHg и стената ѝ се разтяга.",
      "When P<sub>LV</sub> exceeds aortic pressure (≈80 mmHg), <b>the aortic valve opens</b>. About 70% of the blood leaves in the first third of ejection (rapid), the rest more slowly. Aortic pressure reaches ≈120 mmHg and its wall stretches."],
    ["Изоволумична релаксация", "Isovolumic relaxation", "Релаксация", "Relaxation", "5",
      "Камерата се отпуска, налягането пада и <b>аортната клапа се затваря</b> (втори тон, инцизура). И двете клапи са затворени, обемът остава ≈50 mL (ESV), а P<sub>ЛК</sub> спада до под налягането в ЛП.",
      "The ventricle relaxes, pressure falls and <b>the aortic valve closes</b> (second heart sound, incisura). Both valves are closed, the volume stays ≈50 mL (ESV), and P<sub>LV</sub> drops below LA pressure."],
    ["Wiggers диаграма", "Wiggers diagram", "Wiggers", "Wiggers", "t",
      "Наляганията в ЛК, аортата и ЛП и обемът на ЛК през един цикъл. Клапите се отварят и затварят там, където кривите се пресичат. Маркерът показва текущия момент и фазата.",
      "Pressures in the LV, aorta and LA and the LV volume over one cycle. The valves open and close where the curves cross. The marker shows the current moment and phase."],
    ["PV примка: ESPVR и EDPVR", "PV loop: ESPVR and EDPVR", "PV примка", "PV loop", "PV",
      "Налягането спрямо обема на ЛК описва примка: ширината ѝ е ударният обем, площта — ударната работа. Горният ляв ъгъл лежи на ESPVR (наклон E<sub>es</sub>, контрактилитет), долният ръб — на EDPVR (скованост).",
      "LV pressure plotted against volume traces a loop: its width is the stroke volume, its area the stroke work. The upper-left corner lies on the ESPVR (slope E<sub>es</sub>, contractility), the lower edge on the EDPVR (stiffness)."],
    ["Патология: стеноза и регургитация", "Pathology: stenosis and regurgitation", "Клапи", "Valves", "!",
      "При аортна стеноза ЛК развива много по-високо налягане от аортата (градиент). При митрална регургитация част от кръвта се връща в ЛП по време на систолата: ЛП се раздува (v-вълна), а дебитът напред пада.",
      "In aortic stenosis the LV develops a much higher pressure than the aorta (gradient). In mitral regurgitation part of the blood returns to the LA during systole: the LA distends (v wave) and forward output falls."]
  ];
  const STG = SD.map(a => { L(a[0], a[1]); L(a[2], a[3]); L(a[5], a[6]); EN["#. " + a[0]] = "#. " + a[1]; EN["#. " + a[2]] = "#. " + a[3]; return { t: a[0], short: a[2], badge: a[4], d: a[5] }; });
  // етап → фази за забавения прозорец (spec: phase 1–7)
  const WIN = [[5, 6], [7], [1], [2, 3], [4], null, null, null];

  // ---------- MOCK: само докато моделът липсва; нормата от spec.json (EDV 123, ESV 52, 118/76, HR 72) ----------
  const MO = { p: { HR: 72, Pv: 9.5, Ees: 2.8, R: 1.1, C: 1.2, V0: 10, A: 0.6, k: 0.024, Rav: 0.004, Rmv: 0.004, Rmr: 1e9 } };
  function MOCK() {
    const T = 60 / 72, tc = (performance.now() / 1000 * 0.5) % T, x = tc / T, b = [0, 0.06, 0.17, 0.36, 0.45, 0.6, 0.81, 1];
    let ph = 1; while (ph < 7 && x >= b[ph]) ph++;
    const t = (x - b[ph - 1]) / (b[ph] - b[ph - 1]), E = 123, S = 52, o = MO;
    let V, P, Pao, Pla, Qm = 0, Qa = 0, Vla;
    if (ph === 1) { V = E; P = 8 + 72 * t * t; Pao = 77 - t; }
    else if (ph === 2) { V = E - 50 * (1 - Math.pow(1 - t, 1.5)); P = 80 + 40 * Math.sin(t * Math.PI / 2); Pao = P - 3; Qa = 520 * Math.sin(Math.PI * (0.2 + 0.8 * t) / 1.2); }
    else if (ph === 3) { V = E - 50 - 21 * (1 - Math.pow(1 - t, 1.5)); P = 120 - 22 * t; Pao = P - 2; Qa = 380 * Math.pow(1 - t, 1.2); }
    else if (ph === 4) { V = S; P = 98 * Math.pow(1 - t, 2) + 4 * t; Pao = 96 - 5 * Math.sin(Math.PI * t) + 2 * t; }
    else { const td = (x - 0.45) / 0.55; Pao = 76 + 22 * Math.exp(-2.2 * td); if (ph === 5) { V = S + 48 * (1 - Math.pow(1 - t, 2)); P = 4 - t; Qm = 450 * Math.sin(Math.PI * t); } else if (ph === 6) { V = 100 + 4 * t; P = 3 + 1.5 * t; Qm = 25; } else { V = 104 + 19 * Math.pow(Math.sin(Math.PI * t / 2), 2); P = 4.5 + 3.5 * Math.sin(Math.PI * t / 2); Qm = 220 * Math.sin(Math.PI * t); } }
    if (x < 0.45) { Pla = 6 + 4 * x / 0.45; Vla = 40 + 22 * x / 0.45; } else if (x < 0.81) { const q = (x - 0.45) / 0.36; Pla = 10 - 5 * Math.min(1, q * 2); Vla = 62 - 20 * Math.min(1, q * 1.6); } else { Pla = 5 + 3 * Math.sin(Math.PI * t); Vla = 42 - 4 * Math.sin(Math.PI * t / 2); }
    Object.assign(o, { tc, T, V_lv: V, V_la: Vla, P_lv: P, P_ao: Pao, P_la: Pla, Q_mv: Qm, Q_av: Qa, Q_pv: 70 + 50 * Math.sin(2 * Math.PI * x), phase: ph, mv_open: ph >= 5 ? 1 : 0, av_open: ph === 2 || ph === 3 ? 1 : 0,
      e_lv: x < 0.45 ? Math.pow(Math.sin(Math.PI * x / 0.45), 2) : 0, e_la: ph === 7 ? Math.sin(Math.PI * t) : 0, EDV: E, ESV: S, SV: E - S, SW: 7100, LVSP: 120, SBP: 118, DBP: 76, AVgrad: 2, RF: 0, Pla_max: 10 });
    return o;
  }
  function defGet() {
    try {
      const S = window.__S && window.__S[ID], M = window.__M && window.__M[ID];
      if (S && S.s && M && M.derived) { const P = S.full || S.p; return Object.assign({}, S.s, M.derived(S.s, P), { p: P }); }
    } catch (e) { /* пада на MOCK */ }
    return MOCK();
  }

  // ---------- запис на последния цикъл (само копие на getState по бинове на tc) ----------
  const RF = ["V_lv", "V_la", "P_lv", "P_ao", "P_la", "Q_mv", "Q_av", "Q_pv", "e_lv", "e_la", "mv_open", "av_open", "phase"], DISC = { mv_open: 1, av_open: 1, phase: 1 };
  const NB = 180;
  function mkBuf() { const f = {}; RF.forEach(k => { f[k] = new Float32Array(NB); }); return { f, hit: new Uint8Array(NB), n: 0, T: 0.833, ok: false, ver: 0, win: [] }; }
  const num = (v, d) => (typeof v === "number" && isFinite(v) ? v : d);
  function sig(p) { if (!p) return 0; return num(p.HR, 72) * 1.31 + num(p.Pv, 9) * 7.1 + num(p.Ees, 2.8) * 13.7 + num(p.R, 1.1) * 31.3 + num(p.C, 1.2) * 17.9 + num(p.Rav, 0.004) * 1009 + Math.min(num(p.Rmr, 1e9), 1e4) * 0.37 + num(p.A, 0.6) * 3.3 + num(p.k, 0.024) * 977 + num(p.V0, 10) * 0.71; }
  function record(ctx, r) {
    const R = ctx.rec, T = num(r.T, 60 / num(r.p && r.p.HR, 72)), tc = num(r.tc, 0), sg = sig(r.p);
    if (sg !== ctx.sig) { if (ctx.sig != null && ctx.play.ok) { ctx.ghost.V.set(ctx.play.f.V_lv); ctx.ghost.P.set(ctx.play.f.P_lv); ctx.ghost.ok = true; } ctx.sig = sg; R.dirty = true; }
    if (tc < ctx.lastTc - 1e-6) finalize(ctx, R);
    if (tc === ctx.lastTc) return;
    ctx.lastTc = tc; R.T = T;
    const b = clamp(Math.floor(tc / T * NB), 0, NB - 1);
    for (let j = 0; j < RF.length; j++) { const k = RF[j]; R.f[k][b] = num(r[k], 0); }
    if (!R.hit[b]) { R.hit[b] = 1; R.n++; }
  }
  function finalize(ctx, R) {
    let first = -1, last = -1; for (let b = 0; b < NB; b++) if (R.hit[b]) { if (first < 0) first = b; last = b; }
    if (!R.dirty && R.n >= 14 && first <= NB * 0.12 && last >= NB * 0.88) {
      // празните бинове: линейно между съседните записани (дискретните — предишната стойност)
      for (let j = 0; j < RF.length; j++) {
        const a = R.f[RF[j]], disc = DISC[RF[j]]; let prev = last;
        for (let b = 0; b < NB; b++) {
          if (R.hit[b]) { prev = b; continue; }
          let nx = b; while (!R.hit[nx % NB] && nx < b + NB) nx++; nx %= NB;
          const span = ((nx - prev) + NB) % NB || NB, w = (((b - prev) + NB) % NB) / span;
          a[b] = disc ? a[prev] : a[prev] + (a[nx] - a[prev]) * w;
        }
      }
      const P = ctx.play; ctx.play = R; ctx.rec = P;
      R.ok = true; R.ver = (P.ver || 0) + 1; R.win = WIN.map(set => winFor(R, set));
      P.ok = false; P.dirty = false; P.hit.fill(0); P.n = 0; return;
    }
    R.hit.fill(0); R.n = 0; R.dirty = false;
  }
  function winFor(B, set) {
    const T = B.T, dtb = T / NB; if (!set) return [0, T];
    const ph = B.f.phase, inS = b => set.indexOf(Math.round(ph[(b + NB) % NB])) >= 0;
    let s0 = -1; for (let b = 0; b < NB; b++) if (!inS(b)) { s0 = b; break; }
    if (s0 < 0) return [0, T];
    let best = 0, bs = 0;
    for (let k = 0; k < NB; k++) { const b = (s0 + k) % NB; if (inS(b) && !inS(b - 1)) { let n = 0; while (n < NB && inS(b + n)) n++; if (n > best) { best = n; bs = b; } } }
    if (!best) return [0, T];
    const len = best * dtb, m = clamp(0.25 * len, 0.025, 0.06);
    return [((bs * dtb - m) % T + T) % T, len + 2 * m];
  }

  // реалистичен режим: 0 пълнене (МК/ЛК), 1 ЛП, 2 цялата ЛК, 3 АК и аорта, 4 АК/ЛК
  const FOC_R = [[-0.05, 0.35, 0, 6.3, 0.2, 1.47], [0.15, 0.35, 0, 6.3, 0.3, 1.46], [-0.25, 0.4, 0, 6.3, 0.1, 1.47], [0.05, 0.6, 0, 6.3, 0.22, 1.45], [-0.1, 0.5, 0, 6.3, 0.16, 1.46]];
  const FOC_CYC = [[-0.5, 0.65, 0, 8.2, 0.2, 1.42], [-0.6, 0.85, 0, 8.2, -0.1, 1.4], [-0.3, 0.6, 0, 8.2, 0.22, 1.46], [-0.45, 0.9, 0, 8.2, 0.1, 1.4], [-0.3, 0.65, 0, 8.2, 0.25, 1.46]];
  // ---------- cfg за stageViewer ----------
  function mkCfg(H, id, h) {
    return {
      id, title: TX.title, intro: isReal() ? TX.intro : TX.introS, h: h || 460, dur: 5,
      cam: isReal() ? { r: 6.4, th: 0.16, phi: 1.46, target: [-0.1, 0.5, 0], min: 2.5, max: 18, fov: 38 } : { r: 8.4, th: 0.12, phi: 1.42, target: [-0.42, 0.75, 0], min: 2.5, max: 22, fov: 38 },
      foc: {
        // целият препарат (≈4 × 3,4 ед.) винаги в кадър; етапът само леко измества/завърта към структурата от текста
        cyc: isReal() ? FOC_R : FOC_CYC,
        curves: isReal() ? [0, 1, 2].map(() => [-2.9, 0.5, 0, 6.6, 0.14, 1.46]) : [[-3.3, 0.72, 0, 8.0, 0.1, 1.45], [-3.3, 0.72, 0, 8.0, 0.1, 1.45], [-3.3, 0.72, 0, 8.0, 0.1, 1.45]]
      },
      legend: LEG,
      mechs: [{ key: "cyc", label: TX.mA, center: TX.cA, stages: STG.slice(0, 5) }, { key: "curves", label: TX.mB, center: TX.cB, stages: STG.slice(5) }],
      build(G, T, ctx) { build(G, T, ctx, H); },
      update(ctx, i, u, dt) { if (!ctx.dead && !H.dead) update(ctx, i, u, dt); },
      labels(ctx, i) { return ctx.dead || !ctx.labOut ? [] : ctx.labOut; },
      stats(ctx, i) { return ctx.dead ? [] : stats(ctx, i); }
    };
  }

  // ---------- изграждане ----------
  // рамки (ос на ЛК, пръстени, ЛП, аорта) от набор ориентири: LMR (препарат) или LM (опростен)
  function frames(ctx, T, Lm) {
    const V3 = a => new T.Vector3(a[0], a[1], a[2]);
    TB = Lm === LMR ? LMR : null; ctx.L = Lm;
    const A = V3(Lm.apex), mv = V3(Lm.mv), av = V3(Lm.av), la = V3(Lm.la), ez = new T.Vector3(0, 0, 1), base = V3(Lm.base || Lm.mv);
    const ax = base.clone().sub(A), Lv = ax.length(); ax.normalize();
    const e1 = ez.clone().cross(ax).normalize(), q2 = ez.clone().negate().addScaledVector(ax, ax.z).normalize();          // q2: назад (зад разреза)
    const nM = V3(Lm.mvN).normalize(), e1M = av.clone().sub(mv); e1M.addScaledVector(nM, -e1M.dot(nM)).normalize(); const e2M = nM.clone().cross(e1M).normalize();
    const nA = V3(Lm.avN).normalize(), f1 = ez.clone().addScaledVector(nA, -nA.z).normalize(), f2 = nA.clone().cross(f1).normalize();
    const yL = Lm.laN ? V3(Lm.laN).normalize() : la.clone().sub(mv).normalize(), q2L = ez.clone().negate().addScaledVector(yL, yL.z).normalize(), q1L = yL.clone().cross(q2L).normalize();
    Object.assign(ctx, { A, mv, av, la, ax, Lv, e1, q2, nM, e1M, e2M, nA, f1, f2, yL, q1L, q2L, dep: Lm.dep || 1, aoRk: Lm.aoR ? Lm.aoR * 0.62 : 0.16 });
    // крива на аортата (таблица от точки и рамки — без заемане на памет в кадъра)
    const aoC = new T.CatmullRomCurve3(Lm.ao.map(V3)), NA = 64, aoP = new Float32Array((NA + 1) * 3), aoN = new Float32Array((NA + 1) * 3), aoB = new Float32Array((NA + 1) * 3);
    const fr = aoC.computeFrenetFrames(NA, false);
    for (let i = 0; i <= NA; i++) { const p = aoC.getPointAt(i / NA); aoP.set([p.x, p.y, p.z], 3 * i); aoN.set([fr.normals[i].x, fr.normals[i].y, fr.normals[i].z], 3 * i); aoB.set([fr.binormals[i].x, fr.binormals[i].y, fr.binormals[i].z], 3 * i); }
    Object.assign(ctx, { aoC, aoP, aoN, aoB, NA });
    ctx.pvA = Lm.pv.map(v => new T.Vector3(v[0][0], v[0][1], Math.min(v[0][2], -0.05))); ctx.pvB = Lm.pv.map(v => new T.Vector3(v[1][0], v[1][1], Math.min(v[1][2], -0.05)));
  }
  function build(G, T, ctx, H) {
    H.ctx = ctx; ctx.H = H; if (window.SEC3D && SEC3D[ID]) SEC3D[ID]._ctx = ctx; ctx.get = () => (H.get ? H.get() : defGet());
    (window.__cleanups = window.__cleanups || []).push(() => dispose(ctx));
    if (typeof MK !== "undefined") { try { MK.usedView = typeof curView !== "undefined" ? curView : location.hash; } catch (e) { /* без превключвател */ } }
    const low = LOW(), sc = G.scene, REAL = isReal();
    G.ren.localClippingEnabled = true; G.ren.toneMappingExposure = 1.08;
    ctx.low = low; ctx.rec = mkBuf(); ctx.play = mkBuf(); ctx.ghost = { V: new Float32Array(NB), P: new Float32Array(NB), ok: false }; ctx.lastTc = -1; ctx.sig = null;
    ctx.S = {}; ctx.frame = 0; ctx.tl = 0; ctx.hold = 0; ctx.stgKey = -1; ctx.om = 0; ctx.oa = 0; ctx.defKey = -1; ctx.defN = 0;
    ctx.dMV = new T.Vector3(); ctx.dAV = new T.Vector3(); ctx.avD = new T.Vector3(); ctx.mvD = new T.Vector3(); ctx.maD = new T.Vector3();
    ctx.tv = new T.Vector3(); ctx.tv2 = new T.Vector3(); ctx.tv3 = new T.Vector3(); ctx.tv4 = new T.Vector3(); ctx.sR = 1; ctx.sL = 1; ctx.sLa = 1; ctx.dl = 0;
    frames(ctx, T, REAL ? LMR : LM);
    ctx.clip = new T.Plane(new T.Vector3(0, 0, -1), 0);       // остава z ≤ 0 (разрезът е към зрителя)
    // материали
    const M = ctx.M = {};
    const tissue = (hex, o) => { const m = new T.MeshPhysicalMaterial(Object.assign({ color: LIN(T, hex), roughness: 0.52, metalness: 0, clearcoat: 0.35, clearcoatRoughness: 0.4, side: T.DoubleSide, clippingPlanes: [ctx.clip] }, o || {}));
      m.onBeforeCompile = s => { s.fragmentShader = s.fragmentShader.replace("#include <dithering_fragment>", "#include <dithering_fragment>\n if(!gl_FrontFacing) gl_FragColor.rgb *= 0.5;"); }; return m; };
    M.lv = tissue(C.red); M.lv.color.multiplyScalar(0.62); M.lv.emissive = LIN(T, C.red); M.lv.emissiveIntensity = 0.04;
    M.la = tissue(C.vio); M.la.color.multiplyScalar(0.78); M.la.emissive = LIN(T, C.vio); M.la.emissiveIntensity = 0.03;
    M.ao = tissue(C.g2, { roughness: 0.45 }); M.ao.color.multiplyScalar(1.5); M.pv = M.ao;
    M.valve = new T.MeshPhysicalMaterial({ color: LIN(T, C.gray), roughness: 0.6, clearcoat: 0.2, side: T.DoubleSide, clippingPlanes: [ctx.clip], transparent: true, opacity: 0.96 });
    M.valve.color.multiplyScalar(1.7); M.valve.emissive = LIN(T, C.gray); M.valve.emissiveIntensity = 0.25;
    M.chord = new T.LineBasicMaterial({ color: LIN(T, C.gray), clippingPlanes: [ctx.clip] });
    M.blood = new T.MeshStandardMaterial({ color: LIN(T, C.dark), roughness: 0.4, transparent: true, opacity: 0.3, depthWrite: false, side: T.DoubleSide, clippingPlanes: [ctx.clip] });
    M.cont = new T.MeshBasicMaterial({ color: LIN(T, C.teal) });
    // маркери на кръвта: матови тъмночервени дискове, без светене
    M.part = new T.MeshStandardMaterial({ color: new T.Color(0.62, 0.62, 0.62), roughness: 0.5, metalness: 0, envMapIntensity: 0.5 });
    ctx.col = { gry: LIN(T, C.gray), red: LIN(T, C.red), dark: LIN(T, C.dark), pink: LIN(T, C.pink), vio: LIN(T, C.vio), b0: LIN(T, "#7a1414"), b1: LIN(T, "#b3262e"), c: new T.Color(), lv: new T.Color(), la: new T.Color(), ao: new T.Color() };
    ctx.grp = { lv: [], la: [], ao: [] }; ctx.simple = []; ctx.leaf = [];
    if (!REAL) buildSimpleAll(ctx, T, sc);
    buildParticles(ctx, T, sc);
    buildHUD(ctx, T, G);
    // етикети (предварително заделени двойки)
    ctx.lp = []; for (let i = 0; i < 6; i++) ctx.lp.push(["", new T.Vector3()]); ctx.labOut = [];
    if (REAL) {
      ctx.im.visible = false;
      buildJets(ctx, T, sc);
      if (typeof ORG === "undefined") { realFail(ctx, T, sc, new Error("ORG")); return; }
      ORG.env(G).catch(() => null).then(() => { if (!ctx.dead) G.ren.toneMappingExposure = 1.0; });
      ORG.load("heart_plax").then(g => { if (!ctx.dead) loadPlax(ctx, T, sc, g); else g.userData.dispose(); })
        .catch(e => { if (!ctx.dead) realFail(ctx, T, sc, e); });
      ORG.credit(G.cv.parentNode, ["heart_plax"]);
    }
  }
  function buildSimpleAll(ctx, T, sc) { buildSimple(ctx, T, sc); buildValves(ctx, T, sc); buildCavity(ctx, T, sc); }
  // моделът не се зареди → опростената сцена на старите ориентири
  function realFail(ctx, T, sc, e) {
    console.warn("cardio-3d: heart_plax — остава опростеният модел", e && e.message);
    if (ctx.jets) ctx.jets.forEach(j => j.m.visible = false);
    frames(ctx, T, LM); buildSimpleAll(ctx, T, sc); ctx.im.visible = true; ctx.snap = true; ctx.defKey = -1; ctx.legKey = null; ctx.camKey = null;
  }

  // ---------- препаратът heart_plax: изпичане в сцената, области, клапи ----------
  const sm2 = (a, b, x) => sm((x - a) / (b - a));
  function loadPlax(ctx, T, sc, g) {
    g.updateMatrixWorld(true);
    const R = PX.R, C0 = PX.C0, k = PX.k, c = PX.c;
    const toM = new T.Matrix4().makeScale(k, k, k).multiply(new T.Matrix4().makeTranslation(-c[0], -c[1], -c[2]));                     // свят → M
    const toS = new T.Matrix4().set(R[0], R[1], R[2], 0, R[3], R[4], R[5], 0, R[6], R[7], R[8], 0, 0, 0, 0, 1).multiply(new T.Matrix4().makeTranslation(-C0[0], -C0[1], -C0[2]));   // M → сцена
    const grp = new T.Group(); sc.add(grp); ctx.plaxG = grp;
    const L_ = ctx.L, V3 = a => new T.Vector3(a[0], a[1], a[2]), Ma = V3(L_.ma), Ac = V3(L_.av), dA = ctx.nA, Lc = V3(L_.la);
    const items = [], meshes = []; g.traverse(o => { if (o.isMesh) meshes.push(o); });
    ctx.uAct = { value: new T.Vector2() };
    meshes.forEach(o => {
      const nm = o.name || "", cnt = o.geometry.attributes.position.count;
      if (/13ja2_/.test(nm) || cnt < 3000) { o.material.dispose(); return; }        // низходящата аорта (отделно парче под ЛП) — не се показва
      const isValv = /13ja10/.test(nm), isMisc = /13ja12_01/.test(nm);
      // собствено копие с обикновени Float32 масиви (GLTF може да е преплетен/квантован; кешът на ORG не се пипа)
      const src = o.geometry, geo = new T.BufferGeometry();
      ["position", "normal", "color"].forEach(kk => { const at = src.attributes[kk]; if (!at) return; const is = at.itemSize, ar = new Float32Array(at.count * is);
        for (let i = 0; i < at.count; i++) { ar[i * is] = at.getX(i); if (is > 1) ar[i * is + 1] = at.getY(i); if (is > 2) ar[i * is + 2] = at.getZ(i); if (is > 3) ar[i * is + 3] = at.getW(i); }
        geo.setAttribute(kk, new T.BufferAttribute(ar, is)); });
      if (src.index) geo.setIndex(new T.BufferAttribute(Uint32Array.from(src.index.array), 1));
      if (!geo.attributes.normal) geo.computeVertexNormals();
      geo.applyMatrix4(toM.clone().multiply(o.matrixWorld));
      const pos = geo.attributes.position, n = pos.count, P = pos.array;
      // клапи: свързани компоненти (по индекси) → предно митрално платно + хорди, аортни платна
      const VK = new Uint8Array(n), VW = new Float32Array(n);
      if ((isValv || isMisc) && geo.index) {
        const I = geo.index.array, par = new Int32Array(n); for (let i = 0; i < n; i++) par[i] = i;
        const f = x => { while (par[x] !== x) { par[x] = par[par[x]]; x = par[x]; } return x; };
        for (let t = 0; t < I.length; t += 3) { const a = f(I[t]), b = f(I[t + 1]), d = f(I[t + 2]); par[a] = b; par[f(d)] = f(b); }
        const st = new Map(); for (let i = 0; i < n; i++) { const r = f(i); let q = st.get(r); if (!q) st.set(r, q = { n: 0, x: 0, y: 0, mn: [1e9, 1e9, 1e9], mx: [-1e9, -1e9, -1e9], cls: 0 }); q.n++; q.x += P[3 * i]; q.y += P[3 * i + 1];
          for (let j = 0; j < 3; j++) { const v = P[3 * i + j]; if (v < q.mn[j]) q.mn[j] = v; if (v > q.mx[j]) q.mx[j] = v; } }
        st.forEach(q => { q.x /= q.n; q.y /= q.n; const sz = Math.max(q.mx[0] - q.mn[0], q.mx[1] - q.mn[1], q.mx[2] - q.mn[2]);
          if (q.n >= 100 && sz < 0.6 && q.x > -0.08 && q.x < 0.3 && q.y > 0.08 && q.y < 0.36) q.cls = 2;                         // аортно платно
          else if (isValv && q.x > -0.65 && q.x < 0.2 && q.y > -0.6 && q.y < 0.06) q.cls = q.x > -0.17 && q.n > 200 ? 1 : 3; });   // 1 платно, 3 хорди
        for (let i = 0; i < n; i++) { const q = st.get(f(i)), x = P[3 * i], y = P[3 * i + 1];
          if (q.cls === 1) { VK[i] = 1; VW[i] = 0.25 + 0.75 * sm(Math.hypot(x - 0.05, y + 0.1) / 0.14); }
          else if (q.cls === 3) { const ex = -0.1 + 0.55, ey = -0.2 + 0.05, t = clamp(((x + 0.55) * ex + (y + 0.05) * ey) / (ex * ex + ey * ey), 0, 1); VK[i] = 1; VW[i] = sm(t) * 0.9; }
          else if (q.cls === 2) VK[i] = 2; }
      }
      // ЛП: зад митралната равнина и под покрива (стената към корена на аортата)
      const WLA = new Float32Array(n);
      for (let i = 0; i < n; i++) { const x = P[3 * i], y = P[3 * i + 1], d = (x + 0.03) * 0.942 - (y + 0.31) * 0.336;
        WLA[i] = sm2(0.05, 0.17, d) * (1 - sm2(-0.13, -0.03, y)) * (1 - sm2(0.85, 0.98, x)); }
      geo.applyMatrix4(toS);
      const B = new Float32Array(geo.attributes.position.array), N = new Float32Array(geo.attributes.normal.array);
      // аорта (по оста от аортния пръстен), ЛК (ос връх → основа; тегло за светенето)
      const WAO = new Float32Array(n), AOR = new Float32Array(n * 3), RG = new Float32Array(n * 2), { A, ax, Lv } = ctx;
      for (let i = 0; i < n; i++) { const x = B[3 * i] - Ac.x, y = B[3 * i + 1] - Ac.y, z = B[3 * i + 2] - Ac.z, h = x * dA.x + y * dA.y + z * dA.z, rx = x - dA.x * h, ry = y - dA.y * h, rz = z - dA.z * h, r = Math.hypot(rx, ry, rz);
        WAO[i] = sm2(0.1, 0.4, h) * (1 - sm2(0.62, 0.85, r)) * (1 - WLA[i]); AOR[3 * i] = rx; AOR[3 * i + 1] = ry; AOR[3 * i + 2] = rz;
        const px = B[3 * i] - A.x, py = B[3 * i + 1] - A.y, pz = B[3 * i + 2] - A.z, a = px * ax.x + py * ax.y + pz * ax.z, qr = Math.hypot(px - ax.x * a, py - ax.y * a, pz - ax.z * a), u = a / Lv;
        RG[2 * i] = VK[i] ? 0 : (1 - sm2(0.95, 1.05, u)) * (1 - sm2(Rc(clamp(u, 0, 1)) + 0.3, Rc(clamp(u, 0, 1)) + 0.55, qr)) * (1 - WLA[i]);
        RG[2 * i + 1] = VK[i] ? 0 : WLA[i]; }
      geo.setAttribute("rgw", new T.BufferAttribute(RG, 2));
      geo.attributes.position.setUsage(T.DynamicDrawUsage); geo.attributes.normal.setUsage(T.DynamicDrawUsage);
      geo.computeBoundingSphere();
      const m = o.material; m.side = T.DoubleSide;
      const ob = m.onBeforeCompile;
      m.onBeforeCompile = (sh, r) => { if (ob) ob(sh, r); sh.uniforms.uAct = ctx.uAct;
        sh.vertexShader = sh.vertexShader.replace("#include <common>", "#include <common>\nattribute vec2 rgw; varying vec2 vRg;").replace("#include <begin_vertex>", "#include <begin_vertex>\nvRg = rgw;");
        sh.fragmentShader = sh.fragmentShader.replace("#include <common>", "#include <common>\nuniform vec2 uAct; varying vec2 vRg;")
          .replace("#include <emissivemap_fragment>", "#include <emissivemap_fragment>\n totalEmissiveRadiance += vec3(0.42, 0.035, 0.04) * (uAct.x * vRg.x + uAct.y * vRg.y);"); };
      m.customProgramCacheKey = () => "cardioPlax";
      const mesh = new T.Mesh(geo, m); mesh.frustumCulled = false; grp.add(mesh);
      const vix = []; for (let i = 0; i < n; i++) if (VK[i]) vix.push(i);
      items.push({ mesh, geo, B, N, VK, VW, WLA, WAO, AOR, vix: Int32Array.from(vix), n });
    });
    g.traverse(o => { if (o.isMesh && o.parent) { /* оригиналните мрежи остават в кеша на ORG */ } });
    ctx.plax = items; ctx.MaS = Ma; ctx.AcS = Ac; ctx.LcS = Lc; ctx.defKey = -1; ctx.real = true; ctx.im.visible = true; ctx.snap = true;
  }
  // деформация на препарата по състоянието (само когато се промени)
  function deformPlax(ctx, S) {
    const { A, ax, Lv, sR, sL, sLa, dl, MaS: Ma, AcS: Ac, LcS: Lc, nA: dA } = ctx, leaky = num(S.p && S.p.Rmr, 1e9) < 1e3;
    // митрално платно: затворено = природната поза; отворено = завъртяно към върха (≈55°); при МР не се затваря докрай
    const phi = -(0.96 * ctx.om + (leaky ? 0.22 * (1 - ctx.om) : 0)), cph = Math.cos(phi), sph = Math.sin(phi);
    const oaE = ctx.oa * ctx.omax, Ra = ctx.L.Ra, sh = Lv * (1 - sL), kLa = clamp(sLa, 0.75, 1.4) - 1;
    for (const it of ctx.plax) {
      const B = it.B, N = it.N, p = it.geo.attributes.position.array, nr = it.geo.attributes.normal.array, VK = it.VK, VW = it.VW, WLA = it.WLA, WAO = it.WAO, AOR = it.AOR;
      for (let i = 0, n = it.n; i < n; i++) {
        let x = B[3 * i], y = B[3 * i + 1], z = B[3 * i + 2];
        const vk = VK[i];
        if (vk === 1) { const w = VW[i], c = 1 + (cph - 1) * w, s_ = sph * w, dx = x - Ma.x, dy = y - Ma.y; x = Ma.x + dx * c - dy * s_; y = Ma.y + dx * s_ + dy * c;
          const n0 = N[3 * i], n1 = N[3 * i + 1]; nr[3 * i] = n0 * c - n1 * s_; nr[3 * i + 1] = n0 * s_ + n1 * c; }
        else if (vk === 2 && oaE > 0.001) {
          const rx0 = x - Ac.x, ry0 = y - Ac.y, rz0 = z - Ac.z, h = rx0 * dA.x + ry0 * dA.y + rz0 * dA.z;
          let rx = rx0 - dA.x * h, ry = ry0 - dA.y * h, rz = Math.min(rz0 - dA.z * h, 0) - 0.01; const r = Math.hypot(rx0 - dA.x * h, ry0 - dA.y * h, rz0 - dA.z * h), rl = Math.hypot(rx, ry, rz) || 1;
          const xr = Math.min(r / Ra, 1), r2 = Ra * (xr + (0.8 + 0.15 * xr - xr) * oaE), h2 = h + oaE * (1 - xr) * 0.5 * Ra;
          rx /= rl; ry /= rl; rz /= rl; x = Ac.x + dA.x * h2 + rx * r2; y = Ac.y + dA.y * h2 + ry * r2; z = Ac.z + dA.z * h2 + rz * r2; }
        // ЛП: мащаб около центъра; аорта: радиус по P_ao
        const wl = WLA[i]; if (wl > 0) { x += (B[3 * i] - Lc.x) * kLa * wl; y += (B[3 * i + 1] - Lc.y) * kLa * wl; z += (B[3 * i + 2] - Lc.z) * kLa * wl; }
        const wa = WAO[i]; if (wa > 0) { x += AOR[3 * i] * dl * wa; y += AOR[3 * i + 1] * dl * wa; z += AOR[3 * i + 2] * dl * wa; }
        // ЛК: радиално към оста (кухината по-силно → стената се удебелява) и основата към върха
        const px = x - A.x, py = y - A.y, pz = z - A.z, a = px * ax.x + py * ax.y + pz * ax.z, u = a / Lv;
        let ox = x, oy = y, oz = z;
        if (u > 0) {
          const rx = px - ax.x * a, ry = py - ax.y * a, rz = pz - ax.z * a, r = Math.hypot(rx, ry, rz), rc = Rc(Math.min(u, 1.12));
          const kr = rc <= 0 || r < 1e-6 ? 1 : r <= rc ? sR : Math.sqrt(r * r - rc * rc * (1 - sR * sR)) / r;
          const g = u <= 1 ? u : 1 - sm((u - 1) * Lv / 1.1), aa = a - sh * g;
          ox = A.x + ax.x * aa + rx * kr; oy = A.y + ax.y * aa + ry * kr; oz = A.z + ax.z * aa + rz * kr;
        }
        p[3 * i] = ox; p[3 * i + 1] = oy; p[3 * i + 2] = oz;
      }
      it.geo.attributes.position.needsUpdate = true; if (it.vix.length) it.geo.attributes.normal.needsUpdate = true;
    }
  }
  // същата деформация за една точка (етикети, частици, струи)
  function defPt(ctx, p, out) {
    if (!ctx.plax) return out.copy(p);
    const { A, ax, Lv, sR, sL } = ctx, px = p.x - A.x, py = p.y - A.y, pz = p.z - A.z, a = px * ax.x + py * ax.y + pz * ax.z, u = a / Lv;
    if (u <= 0) return out.copy(p);
    const rx = px - ax.x * a, ry = py - ax.y * a, rz = pz - ax.z * a, r = Math.hypot(rx, ry, rz), rc = Rc(Math.min(u, 1.12));
    const kr = rc <= 0 || r < 1e-6 ? 1 : r <= rc ? sR : Math.sqrt(r * r - rc * rc * (1 - sR * sR)) / r, g = u <= 1 ? u : 1 - sm((u - 1) * Lv / 1.1), aa = a - Lv * (1 - sL) * g;
    return out.set(A.x + ax.x * aa + rx * kr, A.y + ax.y * aa + ry * kr, A.z + ax.z * aa + rz * kr);
  }

  // ---------- струи: полупрозрачни полу-конуси зад среза (МК ЛП→ЛК, АК ЛК→аорта, МР ЛК→ЛП) ----------
  function buildJets(ctx, T, sc) {
    ctx.jets = [];
    const mk = (hex, rt, rb, len) => {
      const g = new T.CylinderGeometry(rt, rb, len, ctx.low ? 14 : 22, 6, true, -Math.PI / 2, Math.PI); g.translate(0, -len / 2, 0); g.rotateX(Math.PI);   // локално +Y = посоката на струята, начало в 0
      const m = new T.ShaderMaterial({ transparent: true, depthWrite: false, side: T.DoubleSide,
        uniforms: { uC: { value: new T.Color(hex) }, uA: { value: 0 }, uT: { value: 0 } },
        vertexShader: "varying vec2 vUv; varying float vF; void main(){ vUv = uv; vec3 n = normalize(normalMatrix * normal); vF = abs(n.z); gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }",
        fragmentShader: "uniform vec3 uC; uniform float uA, uT; varying vec2 vUv; varying float vF; void main(){ float v = vUv.y; float a = uA * pow(v, 1.3) * (0.7 + 0.3 * sin(26.0 * v + uT)) * pow(vF, 1.6); gl_FragColor = vec4(uC, a); }" });
      const mesh = new T.Mesh(g, m); mesh.frustumCulled = false; mesh.renderOrder = 3; mesh.visible = false; sc.add(mesh);
      const j = { m: mesh, mat: m, len }; ctx.jets.push(j); return j;
    };
    ctx.jMV = mk("#7d1c20", 0.34, 0.46, 1.25); ctx.jAV = mk("#8a1e24", 0.3, 0.34, 1.5); ctx.jMR = mk("#b0505f", 0.07, 0.3, 1.05);
    ctx.jB = new T.Matrix4(); ctx.jX = new T.Vector3(); ctx.jY = new T.Vector3(); ctx.jZ = new T.Vector3(); ctx.jt = 0;
  }
  function jetPose(ctx, j, o, dir, wr) {
    const Y = ctx.jY.copy(dir).normalize(), Z = ctx.jZ.set(0, 0, 1).addScaledVector(Y, -Y.z).normalize(), X = ctx.jX.copy(Y).cross(Z).normalize();   // локалното −z (полу-конусът) е зад среза
    j.m.matrixAutoUpdate = false; ctx.jB.makeBasis(X.multiplyScalar(wr), Y, Z.multiplyScalar(wr)); ctx.jB.setPosition(o.x, o.y, Math.min(o.z, -0.02)); j.m.matrix.copy(ctx.jB); j.m.matrixWorldNeedsUpdate = true;
  }
  function updJets(ctx, S) {
    if (!ctx.jets || !ctx.plax) return;
    ctx.jt += ctx.simDt * 30;
    const Qm = S.Q_mv, Qa = S.Q_av, om = ctx.om, oa = ctx.oa * ctx.omax, mid = ctx.tv3;
    // МК: от средата на отвора (между пръстена и върха на отвореното платно) към върха на ЛК
    const aM = clamp(Qm / 450, 0, 1) * om * 0.34;
    ctx.jMV.m.visible = aM > 0.004; if (ctx.jMV.m.visible) { mid.copy(ctx.mvD).addScaledVector(ctx.nM, 0.12); jetPose(ctx, ctx.jMV, mid, ctx.nM, 0.8 + 0.25 * om); ctx.jMV.mat.uniforms.uA.value = aM; ctx.jMV.mat.uniforms.uT.value = ctx.jt; }
    const aA = clamp(Qa / 450, 0, 1) * Math.min(1, oa * 2.5) * 0.4;
    ctx.jAV.m.visible = aA > 0.004; if (ctx.jAV.m.visible) { mid.copy(ctx.avD).addScaledVector(ctx.nA, 0.05); jetPose(ctx, ctx.jAV, mid, ctx.nA, Math.max(0.3, ctx.omax)); ctx.jAV.mat.uniforms.uA.value = aA * (1.2 - 0.2 * ctx.omax); ctx.jAV.mat.uniforms.uT.value = ctx.jt * (1.6 - 0.6 * ctx.omax); }
    const aR = clamp(-Qm / 250, 0, 1) * 0.5;
    ctx.jMR.m.visible = aR > 0.004; if (ctx.jMR.m.visible) { mid.copy(ctx.mvD).addScaledVector(ctx.nM, 0.05); ctx.tv4.copy(ctx.yL); jetPose(ctx, ctx.jMR, mid, ctx.tv4, 1); ctx.jMR.mat.uniforms.uA.value = aR; ctx.jMR.mat.uniforms.uT.value = ctx.jt * 1.5; }
  }

  // деформируеми мрежи: база + помощни данни за всеки връх
  function addDef(ctx, T, sc, kind, geo, mat, simple) {
    const pos = geo.attributes.position, n = pos.count, B = new Float32Array(pos.array), X = new Float32Array(n * 4);
    if (!geo.attributes.normal) geo.computeVertexNormals();
    const N = new Float32Array(geo.attributes.normal.array);
    const { A, ax, mv, yL, av, nA } = ctx;
    for (let i = 0; i < n; i++) {
      const x = B[3 * i], y = B[3 * i + 1], z = B[3 * i + 2];
      if (kind === "lv") { const dx = x - A.x, dy = y - A.y, dz = z - A.z, a = dx * ax.x + dy * ax.y + dz * ax.z; X[4 * i] = a; X[4 * i + 1] = dx - ax.x * a; X[4 * i + 2] = dy - ax.y * a; X[4 * i + 3] = dz - ax.z * a; }
      else if (kind === "la") { X[4 * i] = (x - mv.x) * yL.x + (y - mv.y) * yL.y + (z - mv.z) * yL.z; }
      else { X[4 * i] = (x - av.x) * nA.x + (y - av.y) * nA.y + (z - av.z) * nA.z; }
    }
    pos.setUsage && pos.setUsage(T.DynamicDrawUsage);
    const mesh = new T.Mesh(geo, mat); mesh.frustumCulled = false; sc.add(mesh);
    const it = { mesh, geo, B, X, N, kind }; ctx.grp[kind].push(it); if (simple) ctx.simple.push(it); return it;
  }
  // базисна матрица за процедурни части (локален Y = ос)
  function bake(T, geo, o, bx, by, bz) { const m = new T.Matrix4().makeBasis(bx, by, bz); m.setPosition(o); geo.applyMatrix4(m); return geo; }
  function tubeAlong(T, pts, r, seg, rs) { return new T.TubeGeometry(new T.CatmullRomCurve3(pts), seg, r, rs, false); }
  function buildSimple(ctx, T, sc) {
    const low = ctx.low, { A, ax, Lv, e1, mv, yL, q1L, q2L, av, nA, M } = ctx, V3 = a => new T.Vector3(a[0], a[1], a[2]);
    const bz = e1.clone().cross(ax).normalize();
    // ЛК: затворен профил (епикард → ръб → ендокард), въртян около дългата ос
    const prof = []; RE_U.forEach((u, i) => prof.push(new T.Vector2(RE_R[i], u * Lv)));
    for (let k = 0; k <= 16; k++) { const u = 1 - k / 16; prof.push(new T.Vector2(Rc(u) * (u > 0 ? 1 : 0), u * Lv + 0.02 * (1 - u))); }
    addDef(ctx, T, sc, "lv", bake(T, new T.LatheGeometry(prof, low ? 36 : 56), A, e1, ax, bz), M.lv, true);
    // изходен тракт на ЛК → аортна клапа
    const p1 = A.clone().addScaledVector(ax, 2.2).addScaledVector(e1, -0.3), p2 = av.clone().addScaledVector(nA, -0.04), pm = p1.clone().lerp(p2, 0.5).addScaledVector(e1, -0.08);
    addDef(ctx, T, sc, "lv", tubeAlong(T, [p1, pm, p2], 0.24, 10, low ? 12 : 18), M.lv, true);
    // папиларни мускули (антеролатерален, постеромедиален)
    LM.pap.forEach(([b, t]) => { const p0 = V3(b), p1_ = V3(t), d = p1_.clone().sub(p0), h = d.length(); d.normalize();
      const g = new T.CylinderGeometry(0.05, 0.12, h, low ? 8 : 12, 1); g.translate(0, h / 2, 0); const q = new T.Quaternion().setFromUnitVectors(new T.Vector3(0, 1, 0), d); g.applyMatrix4(new T.Matrix4().compose(p0, q, new T.Vector3(1, 1, 1)));
      addDef(ctx, T, sc, "lv", g, M.lv, true); });
    // ЛП: тънка стена от митралния пръстен нагоре
    const lp = []; for (let k = 0; k <= 14; k++) { const hh = LA_H[LA_H.length - 1] * k / 14; lp.push(new T.Vector2(RLa(hh), hh)); }
    addDef(ctx, T, sc, "la", bake(T, new T.LatheGeometry(lp, low ? 28 : 44), mv, q1L, yL, q2L), M.la, true);
    // белодробни вени (влизат в ЛП)
    LM.pv.forEach(([f, n]) => { const a = V3(f), b = V3(n), c = b.clone().addScaledVector(b.clone().sub(a).normalize(), 0.12); addDef(ctx, T, sc, "la", tubeAlong(T, [a, b, c], 0.09, 8, 10), M.pv, true); });
    // аорта: възходяща, дъга, низходяща + 3 клона на дъгата
    addDef(ctx, T, sc, "ao", new T.TubeGeometry(ctx.aoC, low ? 60 : 90, 0.25, low ? 14 : 20, false), M.ao, true);
    LM.br.forEach(([a, b]) => addDef(ctx, T, sc, "ao", tubeAlong(T, [V3(a), V3(a).lerp(V3(b), 0.5), V3(b)], 0.085, 8, 10), M.ao, true));
  }

  // ---------- клапи (процедурни платна) и хорди ----------
  function grid(T, nu, nv) { const g = new T.BufferGeometry(), pos = new Float32Array((nu + 1) * (nv + 1) * 3), idx = [];
    for (let i = 0; i < nu; i++) for (let j = 0; j < nv; j++) { const a = i * (nv + 1) + j, b = a + nv + 1; idx.push(a, b, a + 1, b, b + 1, a + 1); }
    g.setAttribute("position", new T.BufferAttribute(pos, 3).setUsage(T.DynamicDrawUsage)); g.setIndex(idx); return g; }
  function buildValves(ctx, T, sc) {
    const low = ctx.low, ns = low ? 5 : 7;
    ctx.leaf = [];
    // митрална: предно (≈130°) и задно платно (≈230°)
    [[-1.13, 1.13, low ? 10 : 14], [1.13, 2 * Math.PI - 1.13, low ? 16 : 22]].forEach(([a0, a1, nu]) => { const g = grid(T, nu, ns), m = new T.Mesh(g, ctx.M.valve); m.frustumCulled = false; sc.add(m); ctx.leaf.push({ v: "m", a0, a1, nu, ns, g, m }); });
    // аортна: 3 полулунни платна
    for (let k = 0; k < 3; k++) { const c = Math.PI / 2 + k * 2 * Math.PI / 3, nu = low ? 10 : 14, g = grid(T, nu, ns), m = new T.Mesh(g, ctx.M.valve); m.frustumCulled = false; sc.add(m); ctx.leaf.push({ v: "a", c, a0: c - Math.PI / 3, a1: c + Math.PI / 3, nu, ns, g, m }); }
    // хорди: от свободния ръб към върховете на папиларните мускули
    ctx.chA = [-0.8, -0.3, 0.3, 0.8, 1.7, 2.3, Math.PI, 3.95, 4.6];
    const cg = new T.BufferGeometry(); cg.setAttribute("position", new T.BufferAttribute(new Float32Array(ctx.chA.length * 6), 3).setUsage(T.DynamicDrawUsage));
    ctx.chord = new T.LineSegments(cg, ctx.M.chord); ctx.chord.frustumCulled = false; sc.add(ctx.chord);
    ctx.papT = LM.pap.map(p => new T.Vector3(p[1][0], p[1][1], p[1][2])); ctx.papD = [new T.Vector3(), new T.Vector3()];
  }
  // деформация на точка от ЛК (същата като за стената): кухината се свива радиално (стената се удебелява), основата слиза
  function defLV(ctx, p, out) {
    const { A, ax, Lv, sR, sL } = ctx, dx = p.x - A.x, dy = p.y - A.y, dz = p.z - A.z, a = dx * ax.x + dy * ax.y + dz * ax.z;
    const rx = dx - ax.x * a, ry = dy - ax.y * a, rz = dz - ax.z * a, r = Math.hypot(rx, ry, rz), rc = Rc(clamp(a / Lv, 0, 1.15));
    const r2 = Math.sqrt(Math.max(r * r - rc * rc * (1 - sR * sR), 0.09 * r * r)), k = r > 1e-6 ? r2 / r : 0, aa = a * sL;
    return out.set(A.x + ax.x * aa + rx * k, A.y + ax.y * aa + ry * k, A.z + ax.z * aa + rz * k);
  }
  function updValves(ctx, S) {
    const { mvD, avD, nM, e1M, e2M, nA, f1, f2 } = ctx, p = S.p || {}, leaky = num(p.Rmr, 1e9) < 1e3;
    const omax = ctx.omax;
    const om = ctx.om, oa = ctx.oa * omax, R1 = 0.4, R2 = 0.47, xc = -0.05, Ra = 0.25;
    for (const L_ of ctx.leaf) {
      const arr = L_.g.attributes.position.array; let q = 0;
      for (let i = 0; i <= L_.nu; i++) {
        const ph = L_.a0 + (L_.a1 - L_.a0) * i / L_.nu, c = Math.cos(ph), s = Math.sin(ph);
        let Ax, Ay, Az, dcx, dcy, dcz, dox, doy, doz, bx, by, bz, ob, cb;
        if (L_.v === "m") {
          Ax = mvD.x + e1M.x * R1 * c + e2M.x * R2 * s; Ay = mvD.y + e1M.y * R1 * c + e2M.y * R2 * s; Az = mvD.z + e1M.z * R1 * c + e2M.z * R2 * s;
          let Ex = mvD.x + e1M.x * xc + e2M.x * R2 * 0.9 * s - nM.x * 0.05, Ey = mvD.y + e1M.y * xc + e2M.y * R2 * 0.9 * s - nM.y * 0.05, Ez = mvD.z + e1M.z * xc + e2M.z * R2 * 0.9 * s - nM.z * 0.05;
          dcx = Ex - Ax; dcy = Ey - Ay; dcz = Ez - Az; if (leaky) { dcx *= 0.8; dcy *= 0.8; dcz *= 0.8; }
          const Lc = Math.hypot(dcx, dcy, dcz), ix = -(e1M.x * R1 * c + e2M.x * R2 * s), iy = -(e1M.y * R1 * c + e2M.y * R2 * s), iz = -(e1M.z * R1 * c + e2M.z * R2 * s), il = Math.hypot(ix, iy, iz) || 1;
          dox = nM.x * Lc * 0.92 + ix / il * Lc * 0.28; doy = nM.y * Lc * 0.92 + iy / il * Lc * 0.28; doz = nM.z * Lc * 0.92 + iz / il * Lc * 0.28;
          bx = -nM.x * 0.07 * (1 - om) - ix / il * 0.05 * om; by = -nM.y * 0.07 * (1 - om) - iy / il * 0.05 * om; bz = -nM.z * 0.07 * (1 - om) - iz / il * 0.05 * om; ob = om; cb = 1;
        } else {
          const t = Math.abs(ph - L_.c) / (Math.PI / 3), pc = L_.c + (ph >= L_.c ? 1 : -1) * Math.PI / 3, cc = Math.cos(pc), cs = Math.sin(pc), hA = 0.55 * Ra * t * t;
          Ax = avD.x + Ra * (f1.x * c + f2.x * s) + nA.x * hA; Ay = avD.y + Ra * (f1.y * c + f2.y * s) + nA.y * hA; Az = avD.z + Ra * (f1.z * c + f2.z * s) + nA.z * hA;
          const Ex = avD.x + (f1.x * cc + f2.x * cs) * Ra * t * 0.98 + nA.x * (hA * 0.9 + 0.02), Ey = avD.y + (f1.y * cc + f2.y * cs) * Ra * t * 0.98 + nA.y * (hA * 0.9 + 0.02), Ez = avD.z + (f1.z * cc + f2.z * cs) * Ra * t * 0.98 + nA.z * (hA * 0.9 + 0.02);
          dcx = Ex - Ax; dcy = Ey - Ay; dcz = Ez - Az; const Lc = Math.max(0.06, Math.hypot(dcx, dcy, dcz));
          dox = nA.x * Lc * 0.95 + (f1.x * c + f2.x * s) * 0.03; doy = nA.y * Lc * 0.95 + (f1.y * c + f2.y * s) * 0.03; doz = nA.z * Lc * 0.95 + (f1.z * c + f2.z * s) * 0.03;
          const sg = 0.35 * Ra * (1 - t * t) * (1 - oa); bx = -nA.x * sg; by = -nA.y * sg; bz = -nA.z * sg; ob = oa; cb = 1;
        }
        const dx = dcx + (dox - dcx) * ob, dy = dcy + (doy - dcy) * ob, dz = dcz + (doz - dcz) * ob;
        for (let j = 0; j <= L_.ns; j++) { const u = j / L_.ns, w = Math.sin(Math.PI * u) * cb; arr[q++] = Ax + dx * u + bx * w; arr[q++] = Ay + dy * u + by * w; arr[q++] = Az + dz * u + bz * w; }
      }
      L_.g.attributes.position.needsUpdate = true; L_.g.computeVertexNormals(); L_.g.computeBoundingSphere();
    }
    // хорди: свободният ръб на митралните платна → най-близкият папиларен мускул
    const ca = ctx.chord.geometry.attributes.position.array, mA = ctx.leaf[0], mP = ctx.leaf[1];
    ctx.papT.forEach((t, k) => defLV(ctx, t, ctx.papD[k]));
    ctx.chA.forEach((ph, k) => {
      const Lf = ph > -1.13 && ph < 1.13 ? mA : mP, a = Lf.g.attributes.position.array; let f = (ph - Lf.a0) / (Lf.a1 - Lf.a0); f = clamp(Math.round(f * Lf.nu), 0, Lf.nu);
      const o = (f * (Lf.ns + 1) + Lf.ns) * 3, x = a[o], y = a[o + 1], z = a[o + 2];
      const s = Math.sin(ph), d0 = ctx.papD[0], d1 = ctx.papD[1], pick = ((d0.x - mvD.x) * e2M.x + (d0.y - mvD.y) * e2M.y + (d0.z - mvD.z) * e2M.z) * s >= ((d1.x - mvD.x) * e2M.x + (d1.y - mvD.y) * e2M.y + (d1.z - mvD.z) * e2M.z) * s ? d0 : d1;
      const q = k * 6; ca[q] = x; ca[q + 1] = y; ca[q + 2] = z; ca[q + 3] = pick.x; ca[q + 4] = pick.y; ca[q + 5] = pick.z;
    });
    ctx.chord.geometry.attributes.position.needsUpdate = true;
  }

  // ---------- кръв в кухината на ЛК + ендокарден контур (като ехо трасиране за обем) ----------
  function buildCavity(ctx, T, sc) {
    const { A, ax, e1, Lv } = ctx, g = new T.Group(), bz = e1.clone().cross(ax).normalize(), m = new T.Matrix4().makeBasis(e1, ax, bz);
    g.position.copy(A); g.quaternion.setFromRotationMatrix(m); sc.add(g); ctx.cav = g;
    const prof = []; for (let k = 0; k <= 18; k++) { const u = k / 18; prof.push(new T.Vector2(Rc(u) * 0.97 * (u > 0 && u < 1 ? 1 : u >= 1 ? 0.97 : 0), u * Lv)); }
    prof.push(new T.Vector2(0, Lv));
    const bl = new T.Mesh(new T.LatheGeometry(prof, ctx.low ? 28 : 44), ctx.M.blood); bl.renderOrder = 2; g.add(bl); ctx.bloodM = bl;
    const cp = []; for (let k = 0; k <= 20; k++) { const u = 1 - k / 20; cp.push(new T.Vector3(Rc(u), u * Lv, 0)); } for (let k = 1; k <= 20; k++) { const u = k / 20; cp.push(new T.Vector3(-Rc(u), u * Lv, 0)); }
    cp.forEach(p => { p.z = bz.z > 0 ? -0.03 : 0.03; });
    const ct = new T.Mesh(new T.TubeGeometry(new T.CatmullRomCurve3(cp, true), 90, 0.016, 5, true), ctx.M.cont); ct.renderOrder = 3; g.add(ct);
  }

  // ---------- частици: маркери на кръвта; брой в камера ∝ обем, път и скорост ∝ поток ----------
  const K = { FREE: 0, LA: 1, LV: 2, AO: 3, MVJ: 4, AVJ: 5, MRJ: 6, PVI: 7, AOX: 8 }, OWN = [0, 1, 2, 3, 2, 3, 1, 1, 0];
  function buildParticles(ctx, T, sc) {
    const n = ctx.low ? 170 : 240, P = ctx.P = { n, k: new Int8Array(n), a: new Float32Array(n), b: new Float32Array(n), c: new Float32Array(n), t: new Float32Array(n), sx: new Float32Array(n), sy: new Float32Array(n), sz: new Float32Array(n),
      da: new Float32Array(n), db: new Float32Array(n), dc: new Float32Array(n), oo: new Float32Array(n), vi: new Int8Array(n), pk: new Float32Array(n), sc: new Float32Array(n), out: new Int8Array(n), ph: new Float32Array(n) };
    ctx.vPer = ctx.low ? 3.4 : 2.8; ctx.seed = 12345;
    for (let i = 0; i < n; i++) P.ph[i] = (i * 2.399) % 6.283;
    const dg = new T.SphereGeometry(0.034, ctx.low ? 9 : 12, ctx.low ? 5 : 7); dg.scale(1, 0.4, 1);                       // сплескан диск, не топче
    const im = new T.InstancedMesh(dg, ctx.M.part, n); im.frustumCulled = false; ctx.eul = new T.Euler(); ctx.sv = new T.Vector3();
    im.instanceMatrix.setUsage(T.DynamicDrawUsage);
    im.count = n; const c0 = new T.Color(1, 1, 1); for (let i = 0; i < n; i++) im.setColorAt(i, c0); im.count = 0;   // setColorAt заделя по count
    sc.add(im); ctx.im = im; ctx.mtx = new T.Matrix4();
  }
  function rnd(ctx) { ctx.seed = (ctx.seed * 16807) % 2147483647; return ctx.seed / 2147483647; }
  function posLV(ctx, u, r, f, o) { const a = u * ctx.Lv * ctx.sL, R = Rc(u) * ctx.sR * r * 0.8, c = Math.cos(f), s = Math.sin(f) * ctx.dep, { A, ax, e1, q2 } = ctx;
    o.set(A.x + ax.x * a + (e1.x * c + q2.x * s) * R, A.y + ax.y * a + (e1.y * c + q2.y * s) * R, A.z + ax.z * a + (e1.z * c + q2.z * s) * R); if (o.z > -0.03) o.z = -0.03; return o; }
  function posLA(ctx, h, r, f, o) { const H0 = 0.12 + h * 1.12, R = RLa(H0) * r * 0.72, c = Math.cos(f), s = Math.sin(f), { mv, yL, q1L, q2L, dMV } = ctx, k = 1 + (ctx.sLa - 1) * sm(H0 / 0.55), w = 1 - sm(H0 / 1.5);
    o.set(mv.x + (yL.x * H0 + (q1L.x * c + q2L.x * s) * R) * k + dMV.x * w, mv.y + (yL.y * H0 + (q1L.y * c + q2L.y * s) * R) * k + dMV.y * w, mv.z + (yL.z * H0 + (q1L.z * c + q2L.z * s) * R) * k + dMV.z * w); if (o.z > -0.03) o.z = -0.03; return o; }
  function posAO(ctx, s, r, f, o) { const NA = ctx.NA, x = clamp(s, 0, 1) * NA, i = Math.min(NA - 1, Math.floor(x)), w = x - i, P = ctx.aoP, N = ctx.aoN, B = ctx.aoB, c = Math.cos(f) * r * ctx.aoRk, sn = Math.sin(f) * r * ctx.aoRk, ww = 1 - sm(s / 0.25);
    for (let k = 0; k < 3; k++) { const p = P[3 * i + k] + (P[3 * i + 3 + k] - P[3 * i + k]) * w, nn = N[3 * i + k], bb = B[3 * i + k]; ctx.tv4.setComponent(k, p + nn * c + bb * sn + ctx.dAV.getComponent(k) * ww); }
    o.copy(ctx.tv4); if (o.z > -0.03) o.z = -0.03; return o; }
  function spawnPool(ctx, i, kind) { const P = ctx.P; P.k[i] = kind; P.out[i] = 0; P.pk[i] = 0;
    if (kind === K.LV) { P.a[i] = 0.08 + 0.85 * rnd(ctx); P.b[i] = Math.sqrt(rnd(ctx)); P.c[i] = 0.15 + 2.84 * rnd(ctx); }
    else if (kind === K.LA) { P.a[i] = 0.05 + 0.85 * rnd(ctx); P.b[i] = Math.sqrt(rnd(ctx)); P.c[i] = 0.15 + 2.84 * rnd(ctx); }
    else { P.a[i] = 0.04 + 0.5 * rnd(ctx); P.b[i] = Math.sqrt(rnd(ctx)); P.c[i] = 6.283 * rnd(ctx); } }
  function freeSlot(ctx) { const P = ctx.P; for (let i = 0; i < P.n; i++) if (P.k[i] === K.FREE) return i; return -1; }
  function snapParticles(ctx, S) {
    const P = ctx.P; P.k.fill(0);
    const nLV = Math.round(S.V_lv / ctx.vPer), nLA = Math.round(S.V_la / ctx.vPer), nAO = aoTarget(S);
    let i = 0; for (let k = 0; k < nLV && i < P.n; k++, i++) { spawnPool(ctx, i, K.LV); P.sc[i] = 1; }
    for (let k = 0; k < nLA && i < P.n; k++, i++) { spawnPool(ctx, i, K.LA); P.sc[i] = 1; }
    for (let k = 0; k < nAO && i < P.n; k++, i++) { spawnPool(ctx, i, K.AO); P.sc[i] = 1; }
  }
  const aoTarget = S => Math.round(clamp((S.P_ao - 20) / 4, 0, 40));   // Windkessel: запасът в аортата ∝ налягането
  function launch(ctx, i, kind, S) {
    const P = ctx.P, o = ctx.tv; let p;
    if (P.k[i] === K.LV) p = posLV(ctx, P.a[i], P.b[i], P.c[i], o); else if (P.k[i] === K.LA) p = posLA(ctx, P.a[i], P.b[i], P.c[i], o); else p = posAO(ctx, P.a[i], P.b[i], P.c[i], o);
    P.sx[i] = p.x; P.sy[i] = p.y; P.sz[i] = p.z; P.t[i] = 0; P.k[i] = kind; P.oo[i] = rnd(ctx) * 2 - 1;
    if (kind === K.MVJ) { P.da[i] = 0.3 + 0.55 * rnd(ctx); P.db[i] = Math.sqrt(rnd(ctx)); P.dc[i] = 0.2 + 2.7 * rnd(ctx); }
    else if (kind === K.AVJ) { P.da[i] = 0.08 + 0.35 * rnd(ctx); P.db[i] = Math.sqrt(rnd(ctx)); P.dc[i] = 6.283 * rnd(ctx); }
    else if (kind === K.MRJ) { P.da[i] = 0.35 + 0.5 * rnd(ctx); P.db[i] = 0.4 + 0.6 * rnd(ctx); P.dc[i] = 0.3 + 1.2 * rnd(ctx); P.pk[i] = 1; }
  }
  function pick(ctx, kind, hi) { const P = ctx.P; let best = -1, bv = hi ? -1e9 : 1e9; for (let i = 0; i < P.n; i++) if (P.k[i] === kind && !P.out[i]) { const v = P.a[i] + 0.15 * P.b[i]; if (hi ? v > bv : v < bv) { bv = v; best = i; } } return best; }
  function updParticles(ctx, S, dt) {
    const P = ctx.P, sim = ctx.simDt, vPer = ctx.vPer;
    if (ctx.snap) { snapParticles(ctx, S); ctx.snap = false; }
    // броене по „собственик“ (камерата, в която частицата е или към която пътува)
    let cLV = 0, cLA = 0, cAO = 0; for (let i = 0; i < P.n; i++) { if (P.out[i]) continue; const w = OWN[P.k[i]]; if (w === 2) cLV++; else if (w === 1) cLA++; else if (w === 3) cAO++; }
    const nLV = Math.round(S.V_lv / vPer), nLA = Math.round(S.V_la / vPer), nAO = aoTarget(S), Qm = S.Q_mv, Qa = S.Q_av;
    let d = nLV - cLV;
    if (d > 0 && Qm > 1) for (let k = 0; k < Math.min(d, 4); k++) { let i = pick(ctx, K.LA, false); if (i < 0) { i = freeSlot(ctx); if (i < 0) break; spawnPool(ctx, i, K.LA); P.a[i] = 0.02; P.sc[i] = 0; } launch(ctx, i, K.MVJ, S); }
    else if (d < 0) {
      const fA = Qa > 1 ? Qa : 0, fR = Qm < -1 ? -Qm : 0;
      if (fA + fR > 0) { const out = Math.min(-d, 4), nR = Math.round(out * fR / (fA + fR)); for (let k = 0; k < out; k++) { const i = pick(ctx, K.LV, true); if (i < 0) break; launch(ctx, i, k < nR ? K.MRJ : K.AVJ, S); } }
      else if (d < -2) for (let k = 0; k < Math.min(-d - 2, 2); k++) { const i = pick(ctx, K.LV, true); if (i >= 0) P.out[i] = 1; }
    }
    d = nLA - cLA;
    if (d > 0) for (let k = 0; k < Math.min(d, 3); k++) { const i = freeSlot(ctx); if (i < 0) break; P.k[i] = K.PVI; P.vi[i] = 2 + ((ctx.frame + k) & 1); /* вените зад разреза */ P.t[i] = 0; P.sc[i] = 0; P.out[i] = 0; P.pk[i] = 0; P.da[i] = 0.4 + 0.55 * rnd(ctx); P.db[i] = Math.sqrt(rnd(ctx)); P.dc[i] = 0.2 + 2.7 * rnd(ctx); }
    else if (d < -2) { const i = pick(ctx, K.LA, false); if (i >= 0) P.out[i] = 1; }
    d = nAO - cAO;
    if (d < 0) for (let k = 0; k < Math.min(-d, 3); k++) { const i = pick(ctx, K.AO, true); if (i < 0) break; P.k[i] = K.AOX; }
    // скорости (единици/s в симулационно време; 1 ед. ≈ 3,7 cm): v = Q / площ на отвора
    const om = Math.max(ctx.om, 0.15), oa = Math.max(ctx.oa * ctx.omax, 0.05);
    const vMV = clamp(Math.abs(Qm) / (4 * om) / 3.7, 3, 40), vAV = clamp(Qa / (3 * oa) / 3.7, 3, 60), vMR = clamp(Math.abs(Qm) / 0.4 / 3.7, 6, 60), vPV = clamp(num(S.Q_pv, 90) / 6 / 3.7, 2, 20);
    const o = ctx.tv, m = ctx.tv2, e = ctx.tv3, { mvD, avD, e1M, nA, f1 } = ctx;
    const im = ctx.im, M4 = ctx.mtx, col = ctx.col; let j = 0;
    const still = S.mv_open < 0.5 && S.av_open < 0.5 && Math.abs(Qm) < 1;   // изоволумични фази: кръвта в ЛК стои
    const pLV = 0.45 + 0.55 * clamp(S.P_lv / 120, 0, 1), pLA = 0.5, pAO = 0.45 + 0.55 * clamp(S.P_ao / 120, 0, 1);
    // кръв: тъмночервено #7a1414 (≈0 mmHg) → #b3262e (≥120 mmHg), ниска наситеност, без светене
    col.lv.copy(col.b0).lerp(col.b1, pLV); col.la.copy(col.b0).lerp(col.b1, pLA); col.ao.copy(col.b0).lerp(col.b1, pAO);
    for (let i = 0; i < P.n; i++) {
      const k = P.k[i]; if (k === K.FREE) continue;
      P.ph[i] += sim * 1.3;
      if (k === K.LV && still) posLV(ctx, P.a[i], P.b[i], P.c[i], o);
      else if (k === K.LV) { P.a[i] = clamp(P.a[i] + Math.sin(P.ph[i] * 1.7) * sim * 0.12, 0.05, 0.95); P.c[i] = clamp(P.c[i] + Math.cos(P.ph[i]) * sim * 0.4, 0.1, 3.04); posLV(ctx, P.a[i], P.b[i], P.c[i], o); }
      else if (k === K.LA) { P.a[i] = clamp(P.a[i] + Math.sin(P.ph[i] * 1.3) * sim * 0.1, 0.03, 0.95); P.c[i] = clamp(P.c[i] + Math.cos(P.ph[i]) * sim * 0.4, 0.1, 3.04); posLA(ctx, P.a[i], P.b[i], P.c[i], o); }
      else if (k === K.AO || k === K.AOX) {
        P.a[i] += sim * (0.12 + Math.max(0, Qa) / 900) * (k === K.AOX ? 3 : 1);
        if (k === K.AO && P.a[i] > 0.55) P.a[i] = 0.55;
        if (k === K.AOX && P.a[i] >= 0.72) P.out[i] = 1;
        posAO(ctx, P.a[i], P.b[i], P.c[i], o);
      } else {
        // струя: квадратична Безие S → (през отвора M) → D
        let v, len;
        if (k === K.MVJ) { m.copy(mvD).addScaledVector(e1M, P.oo[i] * 0.18 * om); m.z = Math.min(m.z, -0.04); posLV(ctx, P.da[i], P.db[i], P.dc[i], e); v = vMV; }
        else if (k === K.AVJ) { m.copy(avD).addScaledVector(f1, P.oo[i] * 0.12 * oa); m.z = Math.min(m.z, -0.04); posAO(ctx, P.da[i], P.db[i], P.dc[i], e); v = vAV; }
        else if (k === K.MRJ) { m.copy(mvD).addScaledVector(e1M, -0.08 + P.oo[i] * 0.03); m.z = Math.min(m.z, -0.04); posLA(ctx, P.da[i], P.db[i], P.dc[i], e); v = vMR; }
        else { const vi = P.vi[i]; P.sx[i] = ctx.pvA[vi].x; P.sy[i] = ctx.pvA[vi].y; P.sz[i] = ctx.pvA[vi].z; m.copy(ctx.pvB[vi]); posLA(ctx, P.da[i], P.db[i], P.dc[i], e); v = vPV; }
        len = Math.hypot(m.x - P.sx[i], m.y - P.sy[i], m.z - P.sz[i]) + m.distanceTo(e) + 0.05;
        P.t[i] += v * sim / len;
        const t = Math.min(1, P.t[i]), a = (1 - t) * (1 - t), b = 2 * t * (1 - t), c = t * t;
        const cx = 2 * m.x - (P.sx[i] + e.x) / 2, cy = 2 * m.y - (P.sy[i] + e.y) / 2, cz = 2 * m.z - (P.sz[i] + e.z) / 2;
        o.set(a * P.sx[i] + b * cx + c * e.x, a * P.sy[i] + b * cy + c * e.y, Math.min(-0.03, a * P.sz[i] + b * cz + c * e.z));
        if (P.t[i] >= 1) { const dst = k === K.MVJ ? K.LV : k === K.AVJ ? K.AO : K.LA; P.k[i] = dst; P.a[i] = P.da[i]; P.b[i] = P.db[i]; P.c[i] = P.dc[i]; }
      }
      // поява / изчезване
      if (P.out[i]) { P.sc[i] -= dt * 3; if (P.sc[i] <= 0) { P.k[i] = K.FREE; P.out[i] = 0; continue; } } else if (P.sc[i] < 1) P.sc[i] = Math.min(1, P.sc[i] + dt * 4);
      if (P.pk[i] > 0 && (k === K.LA || k === K.MVJ || k === K.LV)) P.pk[i] = Math.max(0, P.pk[i] - sim / 1.5);
      const own = OWN[P.k[i]], base = k === K.MRJ ? col.pink : own === 2 ? col.lv : own === 3 || k === K.AOX ? col.ao : col.la;
      col.c.copy(base); if (P.pk[i] > 0) col.c.lerp(col.pink, P.pk[i]);
      const s = 0.4 + 0.6 * P.sc[i]; ctx.eul.set(P.ph[i] * 0.35 + i * 0.91, i * 1.7, P.ph[i] * 0.21 + i * 0.37); M4.makeRotationFromEuler(ctx.eul); M4.scale(ctx.sv.set(s, s, s)); M4.setPosition(o.x, o.y, o.z);
      im.setMatrixAt(j, M4); col.c.multiplyScalar(0.9 + 0.2 * ((i * 0.618) % 1)); im.setColorAt(j, col.c); j++;
    }
    im.count = j; im.instanceMatrix.needsUpdate = true; if (im.instanceColor) im.instanceColor.needsUpdate = true;
  }

  // ---------- деформация на стените по обемите и налягането ----------
  function applyGeom(ctx, S) {
    const s = Math.cbrt(clamp(S.V_lv, 8, 320) / 120), sR = Math.pow(s, 1.25), sL = Math.sqrt(s), sLa = clamp(Math.cbrt(clamp(S.V_la, 5, 400) / 50), 0.6, 1.8);
    const dl = clamp(0.25 * 0.08 * (S.P_ao - 80) / 40, -0.05, 0.06);              // spec: радиус ∝ 1 + 0,08·(P_ao − 80)/40
    ctx.sR = sR; ctx.sL = sL; ctx.sLa = sLa; ctx.dl = ctx.plax ? clamp(0.08 * (S.P_ao - 80) / 40, -0.1, 0.12) : dl;
    // клапи: плавен преход (~15 ms симулационно време); стеноза → по-малко отваряне (spec: ∝ 1/√(Rav/0,004))
    const kf = 1 - Math.exp(-ctx.simDt / 0.015), p = S.p || {};
    ctx.om += ((S.mv_open > 0.5 ? 1 : 0) - ctx.om) * kf; ctx.oa += ((S.av_open > 0.5 ? 1 : 0) - ctx.oa) * kf;
    if (ctx.snapV) { ctx.om = S.mv_open > 0.5 ? 1 : 0; ctx.oa = S.av_open > 0.5 ? 1 : 0; ctx.snapV = false; }
    ctx.omax = clamp(1 / Math.sqrt(Math.max(num(p.Rav, 0.004), 0.004) / 0.004), 0.22, 1);
    if (ctx.plax) {
      defPt(ctx, ctx.mv, ctx.mvD); ctx.dMV.copy(ctx.mvD).sub(ctx.mv); defPt(ctx, ctx.av, ctx.avD); ctx.dAV.copy(ctx.avD).sub(ctx.av);
      const key = [Math.round(sR * 1500), Math.round(sL * 1500), Math.round(sLa * 600), Math.round(ctx.dl * 600), Math.round(ctx.om * 60), Math.round(ctx.oa * ctx.omax * 60), num(p.Rmr, 1e9) < 1e3 ? 1 : 0].join();
      if (key !== ctx.defKey) { ctx.defKey = key; deformPlax(ctx, S); }
      // светене (emissive акцент върху естествената тъкан): ЛК ∝ e_lv, ЛП ∝ e_la
      ctx.uAct.value.set(0.55 * clamp(num(S.e_lv, 0), 0, 1), 0.5 * clamp(num(S.e_la, 0), 0, 1));
      return;
    }
    const { A, ax, Lv } = ctx;
    ctx.dMV.copy(ax).multiplyScalar(-Lv * (1 - sL)); ctx.mvD.copy(ctx.mv).add(ctx.dMV);
    defLV(ctx, ctx.av, ctx.avD); ctx.dAV.copy(ctx.avD).sub(ctx.av);
    if (ctx.real === true || !ctx.cav) return;          // препаратът още се зарежда
    const key = Math.round(sR * 2000) + Math.round(sL * 2000) * 3 + Math.round(sLa * 1000) * 7 + Math.round(dl * 4000) * 11 + (ctx.grp.lv.length + ctx.grp.la.length * 31) * 13;
    if (key !== ctx.defKey) {
      ctx.defKey = key; ctx.defN++;
      const nrm = ctx.defN % (ctx.low ? 5 : 3) === 0, dMV = ctx.dMV, dAV = ctx.dAV, mv = ctx.mv;
      for (const it of ctx.grp.lv) { const X = it.X, p = it.geo.attributes.position.array, n = it.B.length / 3;
        for (let i = 0; i < n; i++) { const a = X[4 * i], rx = X[4 * i + 1], ry = X[4 * i + 2], rz = X[4 * i + 3], r = Math.hypot(rx, ry, rz), rc = Rc(clamp(a / Lv, 0, 1.15));
          const k = r > 1e-6 ? Math.sqrt(Math.max(r * r - rc * rc * (1 - sR * sR), 0.09 * r * r)) / r : 0, aa = a * sL;
          p[3 * i] = A.x + ax.x * aa + rx * k; p[3 * i + 1] = A.y + ax.y * aa + ry * k; p[3 * i + 2] = A.z + ax.z * aa + rz * k; }
        it.geo.attributes.position.needsUpdate = true; if (nrm) it.geo.computeVertexNormals(); }
      for (const it of ctx.grp.la) { const B = it.B, X = it.X, p = it.geo.attributes.position.array, n = B.length / 3;
        for (let i = 0; i < n; i++) { const h = X[4 * i], k = 1 + (sLa - 1) * sm(h / 0.55), w = 1 - sm(h / 1.5);
          p[3 * i] = mv.x + (B[3 * i] - mv.x) * k + dMV.x * w; p[3 * i + 1] = mv.y + (B[3 * i + 1] - mv.y) * k + dMV.y * w; p[3 * i + 2] = mv.z + (B[3 * i + 2] - mv.z) * k + dMV.z * w; }
        it.geo.attributes.position.needsUpdate = true; if (nrm) it.geo.computeVertexNormals(); }
      for (const it of ctx.grp.ao) { const B = it.B, X = it.X, N = it.N, p = it.geo.attributes.position.array, n = B.length / 3;
        for (let i = 0; i < n; i++) { const h = X[4 * i], w = h <= 0 ? 1 : 1 - sm(h / 1.3);
          p[3 * i] = B[3 * i] + N[3 * i] * dl + dAV.x * w; p[3 * i + 1] = B[3 * i + 1] + N[3 * i + 1] * dl + dAV.y * w; p[3 * i + 2] = B[3 * i + 2] + N[3 * i + 2] * dl + dAV.z * w; }
        it.geo.attributes.position.needsUpdate = true; }
    }
    // кръв в кухината: мащаб по оста и радиално (= същият закон като стената), цвят ∝ P_ЛК
    ctx.cav.scale.set(sR, sL, sR);
    ctx.M.blood.color.copy(ctx.col.dark).lerp(ctx.col.red, clamp(S.P_lv / 120, 0, 1));
    ctx.M.blood.opacity = 0.3 + 0.2 * clamp(S.P_lv / 120, 0, 1);
    // светене: миокард ∝ e_lv, ЛП ∝ e_la
    ctx.M.lv.emissiveIntensity = 0.04 + 0.5 * clamp(num(S.e_lv, 0), 0, 1);
    ctx.M.la.emissiveIntensity = 0.03 + 0.55 * clamp(num(S.e_la, 0), 0, 1);
    updValves(ctx, S);
  }

  // ---------- забавено пускане на записания цикъл ----------
  function sample(ctx, stg, dt, raw) {
    const S = ctx.S, P = ctx.play;
    S.p = raw.p || MO.p; S.raw = raw;
    if (!P.ok) {
      for (let j = 0; j < RF.length; j++) S[RF[j]] = num(raw[RF[j]], 0);
      const T = num(raw.T, 0.833), tc = num(raw.tc, 0); let d = tc - num(ctx.liveTc, tc); if (d < 0) d += T;
      ctx.simDt = d > 0.1 ? 0 : d; ctx.liveTc = tc; S.tau = tc; S.T = T; S.slow = 0; S.ok = false;
    } else {
      const w = P.win[stg] || [0, P.T], Dl = stg <= 4 ? 2.6 : 3.6, sp = w[1] / Dl;
      if (ctx.stgKey !== stg || ctx.ver !== P.ver) { if (ctx.stgKey !== stg) { ctx.tl = 0; ctx.hold = 0; } ctx.stgKey = stg; ctx.ver = P.ver; ctx.tl = Math.min(ctx.tl, w[1]); }
      let adv = dt * sp;
      if (ctx.tl >= w[1]) { adv = 0; ctx.hold += dt; if (ctx.hold > (stg <= 4 ? 0.45 : 0)) { ctx.tl = 0; ctx.hold = 0; } }
      else ctx.tl = Math.min(w[1], ctx.tl + adv);
      ctx.simDt = adv;
      const tau = ((w[0] + ctx.tl) % P.T + P.T) % P.T, f = tau / P.T * NB, b0 = Math.floor(f) % NB, b1 = (b0 + 1) % NB, u = f - Math.floor(f), br = Math.round(f) % NB;
      for (let j = 0; j < RF.length; j++) { const a = P.f[RF[j]]; S[RF[j]] = DISC[RF[j]] ? a[br] : a[b0] + (a[b1] - a[b0]) * u; }
      S.tau = tau; S.T = P.T; S.slow = 1 / sp; S.ok = true;
    }
    // скок в обема (нов прозорец/цикъл) → частиците и клапите се подреждат наново
    if (ctx.prevV == null || Math.abs(S.V_lv - ctx.prevV) > 8 || Math.abs(S.V_la - ctx.prevVla) > 8) { ctx.snap = true; ctx.snapV = true; }
    ctx.prevV = S.V_lv; ctx.prevVla = S.V_la;
    return S;
  }

  // ---------- HUD: Wiggers и PV като платно в сцената (дете на камерата) ----------
  function buildHUD(ctx, T, G) {
    G.scene.add(G.cam);
    const cv = document.createElement("canvas"); cv.width = 16; cv.height = 16;
    const tex = new T.CanvasTexture(cv); tex.encoding = T.sRGBEncoding; tex.minFilter = T.LinearFilter; tex.generateMipmaps = false;
    const m = new T.Mesh(new T.PlaneGeometry(1, 1), new T.MeshBasicMaterial({ map: tex, transparent: true, depthTest: false, depthWrite: false, toneMapped: false }));
    m.renderOrder = 20; m.frustumCulled = false; m.visible = false; G.cam.add(m);
    ctx.hud = { cv, g: cv.getContext("2d"), tex, m, w: 0, h: 0, asp: 0, k: 1 };
  }
  function hudLayout(ctx) {
    const H = ctx.hud, cv = ctx.G.cv, w = cv.clientWidth || 1, h = cv.clientHeight || 1, asp = w / h, port = asp < 1.15;
    const r = port ? [-0.96, 0.96, 0.0, 0.78] : [-0.975, -0.03, -0.8, 0.79];
    const pw = (r[1] - r[0]) / 2 * w, ph = (r[3] - r[2]) / 2 * h, k = Math.min(ctx.low ? 1.3 : 1.7, (window.devicePixelRatio || 1) * 1.05), W = Math.round(Math.min(1100, pw * k)), Hh = Math.round(Math.min(900, ph * k));
    if (Math.abs(W - H.w) > 8 || Math.abs(Hh - H.h) > 8 || Math.abs(asp - H.asp) > 0.01) {
      H.w = W; H.h = Hh; H.asp = asp; H.k = W / pw; H.cv.width = W; H.cv.height = Hh; H.tex.dispose(); H.tex.needsUpdate = true;
      const hh = Math.tan((ctx.G.cam.fov / 2) * Math.PI / 180), hw = hh * asp;
      H.m.position.set((r[0] + r[1]) / 2 * hw, (r[2] + r[3]) / 2 * hh, -1); H.m.scale.set((r[1] - r[0]) * hw, (r[3] - r[2]) * hh, 1);
    }
    return port;
  }
  function hud(ctx, stg, S) {
    const H = ctx.hud;
    if (stg < 5) { H.m.visible = false; return; }
    hudLayout(ctx); H.m.visible = true;
    if (ctx.frame % (ctx.low ? 3 : 2)) return;
    const g = H.g, W = H.w, Hh = H.h, k = H.k;
    g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, W, Hh);
    g.fillStyle = "rgba(16,17,19,0.86)"; rr(g, 1, 1, W - 2, Hh - 2, 10 * k); g.fill(); g.strokeStyle = "rgba(255,255,255,0.14)"; g.lineWidth = 1; g.stroke();
    if (!ctx.play.ok) { g.fillStyle = "#ced4da"; g.font = `600 ${13 * k}px Commissioner, sans-serif`; g.textAlign = "center"; g.fillText(TT(TX.rec), W / 2, Hh / 2); H.tex.needsUpdate = true; return; }
    if (stg === 6) drawPV(ctx, g, W, Hh, k, S); else drawW(ctx, g, W, Hh, k, S, stg === 7);
    H.tex.needsUpdate = true;
  }
  function rr(g, x, y, w, h, r) { g.beginPath(); g.moveTo(x + r, y); g.arcTo(x + w, y, x + w, y + h, r); g.arcTo(x + w, y + h, x, y + h, r); g.arcTo(x, y + h, x, y, r); g.arcTo(x, y, x + w, y, r); g.closePath(); }
  const FONT = (k, s, w) => `${w || 500} ${(s * k).toFixed(1)}px Commissioner, sans-serif`;
  function drawW(ctx, g, W, H, k, S, patho) {
    const P = ctx.play, f = P.f, raw = S.raw || {}, x0 = 44 * k, x1 = W - 46 * k, yTop = 34 * k, yP1 = yTop + 16 * k, yP0 = H * 0.64, yV1 = H * 0.71, yV0 = H - 18 * k;
    let pmx = 0, vmn = 1e9, vmx = 0; for (let b = 0; b < NB; b++) { pmx = Math.max(pmx, f.P_lv[b], f.P_ao[b]); vmn = Math.min(vmn, f.V_lv[b]); vmx = Math.max(vmx, f.V_lv[b]); }
    const pmax = Math.ceil(Math.max(140, pmx * 1.08) / 20) * 20, vlo = Math.max(0, Math.floor(vmn / 20) * 20 - 10), vhi = Math.ceil(vmx / 20) * 20 + 10;
    const X = b => x0 + b / NB * (x1 - x0), YP = p => yP0 - p / pmax * (yP0 - yP1), YV = v => yV0 - (v - vlo) / (vhi - vlo) * (yV0 - yV1);
    g.fillStyle = "#e9ecef"; g.font = FONT(k, 12.5, 600); g.textAlign = "left"; g.textBaseline = "alphabetic"; if (W / k > 520) g.fillText(TT(TX.wT), 12 * k, 20 * k);
    // фазови ленти (сиви тонове) с номерата 1–7
    let b0 = 0, alt = 0;
    for (let b = 1; b <= NB; b++) { const ph = Math.round(f.phase[b0]); if (b === NB || Math.round(f.phase[b]) !== ph) { g.fillStyle = alt ? "rgba(73,80,87,0.30)" : "rgba(134,142,150,0.13)"; g.fillRect(X(b0), yTop, X(b) - X(b0), yV0 - yTop);
      if (X(b) - X(b0) > 11 * k) { g.fillStyle = "#adb5bd"; g.font = FONT(k, 10, 600); g.textAlign = "center"; g.fillText(String(ph), (X(b0) + X(b)) / 2, yTop + 11 * k); } alt ^= 1; b0 = b; } }
    // решетка и оси
    g.strokeStyle = "rgba(255,255,255,0.09)"; g.lineWidth = 1; g.fillStyle = "#adb5bd"; g.font = FONT(k, 10); g.textAlign = "right";
    for (let p = 0; p <= pmax; p += 40) { const y = YP(p); g.beginPath(); g.moveTo(x0, y); g.lineTo(x1, y); g.stroke(); g.fillText(String(p), x0 - 5 * k, y + 3.5 * k); }
    g.fillText("mmHg", x0 - 5 * k, yP1 - 4 * k);
    [vlo + 10, vhi - 10].forEach(v => { const y = YV(v); g.beginPath(); g.moveTo(x0, y); g.lineTo(x1, y); g.stroke(); g.fillText(String(v), x0 - 5 * k, y + 3.5 * k); }); g.fillText("mL", x0 - 5 * k, yV1 - 4 * k);
    // градиент при стеноза: площ между P_ЛК и P_ао в изтласкването
    if (patho && num(raw.AVgrad, 0) > 15) { g.fillStyle = "rgba(224,49,49,0.28)"; g.beginPath(); let on = false;
      for (let b = 0; b < NB; b++) { if (f.av_open[b] > 0.5) { const x = X(b); if (!on) { g.moveTo(x, YP(f.P_ao[b])); on = true; } g.lineTo(x, YP(f.P_lv[b])); } }
      for (let b = NB - 1; b >= 0; b--) if (f.av_open[b] > 0.5) g.lineTo(X(b), YP(f.P_ao[b])); g.closePath(); g.fill(); }
    const line = (arr, Y, col, w) => { g.strokeStyle = col; g.lineWidth = w * k; g.lineJoin = "round"; g.beginPath(); for (let b = 0; b < NB; b++) { const x = X(b), y = Y(arr[b]); b ? g.lineTo(x, y) : g.moveTo(x, y); } g.stroke(); };
    line(f.P_la, YP, C.vio, 2); line(f.P_ao, YP, C.blue, 2.2); line(f.P_lv, YP, C.red, 2.4); line(f.V_lv, YV, C.teal, 2.2);
    // клапни събития: MC, AO, AC, MO
    g.font = FONT(k, 9.5, 700); g.textAlign = "center"; let done = "";
    for (let b = 0; b < NB; b++) { const pb = (b + NB - 1) % NB, mo = f.mv_open[b] > 0.5, mo0 = f.mv_open[pb] > 0.5, ao = f.av_open[b] > 0.5, ao0 = f.av_open[pb] > 0.5;
      let ev = mo && !mo0 ? "MO" : !mo && mo0 ? "MC" : ao && !ao0 ? "AO" : !ao && ao0 ? "AC" : null; if (!ev) continue;
      const fld = ev[0] === "M" ? f.mv_open : f.av_open, nv = ev[1] === "O" ? 1 : 0; for (let q = 1; q <= 4; q++) if ((fld[(b + q) % NB] > 0.5 ? 1 : 0) !== nv) { ev = null; break; } if (!ev || done.indexOf(ev) >= 0) continue; done += ev;   // по едно събитие на цикъл, без трептене около прехода
      const x = X(b), y = YP(ev[0] === "M" ? f.P_la[b] : f.P_ao[b]); g.fillStyle = "#f1f3f5"; g.beginPath(); g.arc(x, y, 3.2 * k, 0, 7); g.fill(); g.fillText(ev, x, y - 7 * k); }
    // надписи на кривите
    const lab = (t, y, col) => { g.fillStyle = col; g.font = FONT(k, 10.5, 700); g.textAlign = "left"; g.fillText(t, x1 + 4 * k, y); };
    const ye = [YP(f.P_lv[NB - 1]), YP(f.P_ao[NB - 1]), YP(f.P_la[NB - 1])]; ye[1] = Math.min(ye[1], ye[0] - 12 * k); ye[2] = Math.max(ye[2], ye[0] + 12 * k);
    lab(TT(TX.Pao), ye[1], C.blue); lab(TT(TX.Plv), ye[0], C.red); lab(TT(TX.Pla), ye[2], "#cc5de8"); lab(TT(TX.Vlv), YV(f.V_lv[NB - 1]) - 6 * k, "#3bc9db");
    if (patho && num(raw.RF, 0) > 0.1) { let bm = 0; for (let b = 0; b < NB; b++) if (f.P_la[b] > f.P_la[bm]) bm = b; g.fillStyle = "#cc5de8"; g.font = FONT(k, 10, 700); g.textAlign = "center"; g.fillText(TT(TX.vw), X(bm), YP(f.P_la[bm]) - 7 * k); }
    // маркер на текущия момент
    const xc = x0 + S.tau / S.T * (x1 - x0); g.strokeStyle = "#ffffff"; g.lineWidth = 1.5 * k; g.beginPath(); g.moveTo(xc, yTop); g.lineTo(xc, yV0); g.stroke();
    [[S.P_lv, YP, C.red], [S.P_ao, YP, C.blue], [S.P_la, YP, C.vio], [S.V_lv, YV, C.teal]].forEach(([v, Y, c]) => { g.fillStyle = c; g.strokeStyle = "#fff"; g.lineWidth = 1.2 * k; g.beginPath(); g.arc(xc, Y(v), 4 * k, 0, 7); g.fill(); g.stroke(); });
    const ph = Math.round(S.phase); g.fillStyle = "#f8f9fa"; g.font = FONT(k, 11.5, 600); g.textAlign = "right";
    g.fillText(fill(TT(TX.phase), ph) + (PH[ph] ? " · " + TT(PH[ph]) : ""), W - 12 * k, 20 * k);
    if (patho) { g.textAlign = "left"; g.font = FONT(k, 10.5, 600); g.fillStyle = "#ffc9c9"; const p = S.p || {};
      const t = num(raw.AVgrad, 0) > 15 ? fill(TT(TX.grad), fx(raw.AVgrad, 0)) : num(p.Rmr, 1e9) < 1e3 ? fill(TT(TX.rf), fx(num(raw.RF, 0) * 100, 0)) : TT(TX.hint);
      g.fillText(t, x0, yV1 - 8 * k); }
  }
  function drawPV(ctx, g, W, H, k, S) {
    const P = ctx.play, f = P.f, raw = S.raw || {}, p = S.p || {}, x0 = 46 * k, x1 = W - 16 * k, y0 = H - 34 * k, y1 = 38 * k;
    let vmn = 1e9, vmx = 0, pmx = 0; for (let b = 0; b < NB; b++) { vmn = Math.min(vmn, f.V_lv[b]); vmx = Math.max(vmx, f.V_lv[b]); pmx = Math.max(pmx, f.P_lv[b]); }
    const vmax = Math.ceil(Math.max(170, vmx * 1.3) / 20) * 20, pmax = Math.ceil(Math.max(140, pmx * 1.12) / 20) * 20;
    const X = v => x0 + v / vmax * (x1 - x0), Y = q => y0 - q / pmax * (y0 - y1);
    g.fillStyle = "#e9ecef"; g.font = FONT(k, 12.5, 600); g.textAlign = "left"; g.fillText(TT(TX.pvT), 12 * k, 20 * k);
    g.strokeStyle = "rgba(255,255,255,0.09)"; g.lineWidth = 1; g.fillStyle = "#adb5bd"; g.font = FONT(k, 10);
    g.textAlign = "right"; for (let q = 0; q <= pmax; q += 40) { const y = Y(q); g.beginPath(); g.moveTo(x0, y); g.lineTo(x1, y); g.stroke(); g.fillText(String(q), x0 - 5 * k, y + 3.5 * k); }
    g.textAlign = "center"; for (let v = 0; v <= vmax; v += 40) { const x = X(v); g.beginPath(); g.moveTo(x, y1); g.lineTo(x, y0); g.stroke(); g.fillText(String(v), x, y0 + 13 * k); }
    g.fillText(TT(TX.vax), (x0 + x1) / 2, y0 + 27 * k); g.save(); g.translate(12 * k, (y0 + y1) / 2); g.rotate(-Math.PI / 2); g.fillText(TT(TX.pax), 0, 0); g.restore();
    g.save(); g.beginPath(); g.rect(x0, y1, x1 - x0, y0 - y1); g.clip();
    const Ees = num(p.Ees, 2.8), V0 = num(p.V0, 10), Ap = num(p.A, 0.6), kk = num(p.k, 0.024);
    // EDPVR (#e8590c) и ESPVR (#868e96), пунктир
    g.setLineDash([6 * k, 4 * k]); g.lineWidth = 1.8 * k;
    g.strokeStyle = C.g2; g.lineWidth = 2.4 * k; g.beginPath(); for (let v = V0, n = 0; v <= vmax; v += 2, n++) { const q = Ap * (Math.exp(kk * (v - V0)) - 1); n ? g.lineTo(X(v), Y(q)) : g.moveTo(X(v), Y(q)); if (q > pmax) break; } g.stroke();
    g.strokeStyle = "#adb5bd"; g.beginPath(); g.moveTo(X(V0), Y(0)); g.lineTo(X(V0 + pmax / Ees), Y(pmax)); g.stroke(); g.setLineDash([]);
    // предишната примка (сиво), за сравнение след смяна на параметрите
    if (ctx.ghost.ok) { g.strokeStyle = "rgba(173,181,189,0.55)"; g.lineWidth = 1.6 * k; g.beginPath(); for (let b = 0; b <= NB; b++) { const i = b % NB, x = X(ctx.ghost.V[i]), y = Y(ctx.ghost.P[i]); b ? g.lineTo(x, y) : g.moveTo(x, y); } g.stroke(); }
    // примката: площ = ударна работа
    g.beginPath(); for (let b = 0; b <= NB; b++) { const i = b % NB, x = X(f.V_lv[i]), y = Y(f.P_lv[i]); b ? g.lineTo(x, y) : g.moveTo(x, y); }
    g.fillStyle = "rgba(224,49,49,0.2)"; g.fill(); g.strokeStyle = C.red; g.lineWidth = 2.6 * k; g.lineJoin = "round"; g.stroke();
    // Ea: (ESV, LVSP) → (EDV, 0)
    g.strokeStyle = C.blue; g.lineWidth = 1.6 * k; g.beginPath(); g.moveTo(X(vmn), Y(pmx)); g.lineTo(X(vmx), Y(0)); g.stroke();
    g.restore();
    // текуща точка
    g.fillStyle = "#fff"; g.beginPath(); g.arc(X(S.V_lv), Y(S.P_lv), 5 * k, 0, 7); g.fill(); g.strokeStyle = C.red; g.lineWidth = 2 * k; g.stroke();
    // надписи
    g.font = FONT(k, 10.5, 700); g.textAlign = "left";
    const vE = Math.min(vmax * 0.92, V0 + pmax * 0.82 / Ees); g.fillStyle = "#ced4da"; g.fillText("ESPVR", X(vE) + 5 * k, Y(Ees * (vE - V0)) + 4 * k);
    let vD = V0; while (vD < vmax * 0.95 && Ap * (Math.exp(kk * (vD - V0)) - 1) < pmax * 0.3) vD += 2; g.fillStyle = "#adb5bd"; g.textAlign = "right"; g.fillText("EDPVR", X(vD) - 4 * k, Y(Ap * (Math.exp(kk * (vD - V0)) - 1)) - 4 * k);
    g.fillStyle = "#74c0fc"; g.textAlign = "left"; g.fillText("Ea", X(vmx) + 4 * k, Y(10) );
    if (ctx.ghost.ok) { g.fillStyle = "#adb5bd"; g.font = FONT(k, 10, 600); let gm = 0; for (let b = 1; b < NB; b++) if (ctx.ghost.P[b] > ctx.ghost.P[gm]) gm = b; g.textAlign = "center"; g.fillText(TT(TX.prev), X(ctx.ghost.V[gm]), Y(ctx.ghost.P[gm]) - 8 * k); }
    // SV (ширина) и SW (площ)
    const yb = Y(0) - 10 * k; g.strokeStyle = "#f1f3f5"; g.lineWidth = 1.2 * k; g.beginPath(); g.moveTo(X(vmn), yb); g.lineTo(X(vmx), yb); g.moveTo(X(vmn), yb - 4 * k); g.lineTo(X(vmn), yb + 4 * k); g.moveTo(X(vmx), yb - 4 * k); g.lineTo(X(vmx), yb + 4 * k); g.stroke();
    g.fillStyle = "#f1f3f5"; g.textAlign = "center"; g.font = FONT(k, 10.5, 700); g.fillText(fill(TT(TX.sv), fx(vmx - vmn, 0)), (X(vmn) + X(vmx)) / 2, yb - 7 * k);
    g.textAlign = "right"; g.font = FONT(k, 11.5, 600); g.fillText(fill(TT(TX.sw), fx(num(raw.SW, 0) * 1.333e-4, 2)), W - 12 * k, 20 * k);
  }

  // ---------- камера за етапите с HUD (сърцето в свободната половина) ----------
  function camFix(ctx, stg) {
    const cv = ctx.G.cv, asp = (cv.clientWidth || 1) / (cv.clientHeight || 1), port = asp < 1.15, key = stg + (port ? "p" : "l");
    if (ctx.camKey === key || ctx.camKey === "lock") return; ctx.camKey = key;
    const real = ctx.L === LMR;
    if (stg < 5) { if (port) { const f = (real ? FOC_R : FOC_CYC)[stg]; ctx.G.flyTo(f[0], f[1], f[2], f[3] * (real ? 0.8 : 0.74), f[4], f[5]); } return; }   // телефон: по-тесен кадър → по-близо, обектът пак е цял
    const r = real ? (port ? 8.0 : 6.8) : (port ? 9.4 : 8.0), rk = asp < 1.3 ? Math.pow(1.3 / asp, 0.8) : 1, hh = r * rk * Math.tan(19 * Math.PI / 180), hw = hh * asp;
    let x = real ? -0.1 : -0.42, y = real ? 0.5 : 0.75; if (port) y += 0.5 * hh; else x -= 0.5 * hw;
    ctx.G.flyTo(x, y, 0, r, real ? 0.14 : 0.12, real ? 1.46 : 1.44);
  }

  // ---------- кадър ----------
  function update(ctx, i, u, dt) {
    ctx.frame++;
    const mech = (ctx.st && ctx.st.mech) || "cyc", stg = mech === "curves" ? 5 + i : i;
    let raw = null; try { raw = ctx.get(); } catch (e) { raw = null; }
    if (!raw || !isFinite(raw.V_lv) || !isFinite(raw.tc)) raw = MOCK();
    record(ctx, raw);
    const S = sample(ctx, stg, dt, raw);
    applyGeom(ctx, S);
    updParticles(ctx, S, dt);
    updJets(ctx, S);
    hud(ctx, stg, S);
    camFix(ctx, stg);
    labels(ctx, stg, S);
    legend(ctx, S);
    if (ctx.vm && ctx.frame % 6 === 0) {
      ctx.vm.style.display = "block";
      const t = S.ok ? fill(TT(TX.slow), fx(S.slow, S.slow < 10 ? 1 : 0), fx(S.tau, 2)) : ctx.play.ok ? fill(TT(TX.live), fx(S.tau, 2)) : TT(TX.rec);
      if (ctx.vm.textContent !== t) ctx.vm.textContent = t;
    }
  }
  // ≤4 етикета на етап, 12,5 px, поставени в празното място до структурата (без застъпване)
  const LBL = s => `<span style="font-size:12.5px">${s}</span>`;
  function labels(ctx, stg, S) {
    const out = ctx.labOut, lp = ctx.lp; out.length = 0; let n = 0;
    const put = (t, x, y, z) => { if (n >= 4) return; const q = lp[n++]; q[0] = LBL(t); q[1].set(x, y, z); out.push(q); };
    if (ctx.L === LMR) { labelsR(ctx, stg, S, put); return; }
    const { A, ax, Lv, sL } = ctx, lx = A.x + ax.x * Lv * sL * 0.3 + 0.35, ly = A.y + ax.y * Lv * sL * 0.3 + 0.25;
    const LVt = () => put(TT(TX.lv), lx, ly, -0.3), LAt = () => put(TT(TX.la), -1.15, 1.15, -0.25), AOt = () => put(TT(TX.ao), 0.15, 2.35, -0.2);
    const MVt = () => put(TT(TX.mvl), -1.45, -0.25, 0), AVt = () => put(TT(TX.avl), 0.45, 1.25, 0), VAL = (t) => put(t, -0.25, -1.35, 0);
    if (stg === 0) { LAt(); MVt(); LVt(); VAL(fill(TT(TX.qMV), fx(Math.max(0, S.Q_mv), 0))); }
    else if (stg === 1) { LAt(); put(TT(TX.pvl), -1.25, 1.75, -1.0); LVt(); put(fill(TT(TX.pLA), fx(S.P_la, 1)), -1.45, -0.25, 0); }
    else if (stg === 2) { MVt(); AVt(); LVt(); VAL(fill(TT(TX.pLV), fx(S.P_lv, 0))); }
    else if (stg === 3) { AVt(); AOt(); LVt(); put(fill(TT(TX.pAO), fx(S.P_ao, 0)), 0.3, 1.8, -0.1); }
    else if (stg === 4) { AVt(); MVt(); LVt(); VAL(fill(TT(TX.pLV), fx(S.P_lv, 0))); }
    else if (stg === 5) { LVt(); LAt(); AOt(); }
    else if (stg === 6) LVt();
    else { AVt(); MVt(); LAt(); if (S.Q_mv < -1) put(TT(TX.back), -1.6, 0.45, 0); else LVt(); }
  }
  // препарат: етикетите стоят върху истинските структури (деформирани заедно с модела)
  function labelsR(ctx, stg, S, put) {
    const { A, ax, Lv, sL, e1, mvD, avD, nM, nA, yL } = ctx, t = ctx.tv2, q = ctx.tv3;
    const LVt = () => { t.copy(A).addScaledVector(ax, Lv * sL * 0.42).addScaledVector(e1, -0.12); put(TT(TX.lv), t.x, t.y, -0.1); };
    const LAt = () => { t.copy(ctx.mv).addScaledVector(yL, 0.72 * clamp(ctx.sLa, 0.8, 1.3)).add(ctx.dMV); put(TT(TX.la), t.x, t.y, -0.1); };
    const AOt = () => { const i = Math.round(ctx.NA * 0.72) * 3; put(TT(TX.ao), ctx.aoP[i], ctx.aoP[i + 1] + 0.05, -0.1); };
    const MVt = () => { t.copy(mvD).addScaledVector(nM, 0.42).addScaledVector(e1, -0.28); put(TT(TX.mvl), t.x, t.y, -0.1); };
    const AVt = () => { t.copy(avD).addScaledVector(nA, 0.5).addScaledVector(e1, 0.12); put(TT(TX.avl), t.x, t.y, -0.1); };
    q.copy(A).addScaledVector(ax, Lv * 0.6).addScaledVector(e1, -1.05); const VAL = s_ => put(s_, q.x, q.y, 0);
    if (stg === 0) { LAt(); MVt(); LVt(); VAL(fill(TT(TX.qMV), fx(Math.max(0, S.Q_mv), 0))); }
    else if (stg === 1) { LAt(); MVt(); LVt(); VAL(fill(TT(TX.pLA), fx(S.P_la, 1))); }
    else if (stg === 2) { MVt(); AVt(); LVt(); VAL(fill(TT(TX.pLV), fx(S.P_lv, 0))); }
    else if (stg === 3) { AVt(); AOt(); LVt(); VAL(fill(TT(TX.pAO), fx(S.P_ao, 0))); }
    else if (stg === 4) { AVt(); MVt(); LVt(); VAL(fill(TT(TX.pLV), fx(S.P_lv, 0))); }
    else if (stg === 5) { LVt(); LAt(); AOt(); }
    else if (stg === 6) LVt();
    else { AVt(); MVt(); LAt(); if (S.Q_mv < -1) { t.copy(mvD).addScaledVector(yL, 0.35); put(TT(TX.back), t.x, t.y - 0.25, -0.1); } else LVt(); }
  }
  // легенда по изгледа: розово само при регургитация (p.Rmr < 1e3)
  function legend(ctx, S) {
    const mech = (ctx.st && ctx.st.mech) || "cyc", mr = num(S.p && S.p.Rmr, 1e9) < 1e3, real = ctx.L === LMR, key = mech + (mr ? 1 : 0) + (real ? "r" : "s");
    if (ctx.legKey === key) return; ctx.legKey = key;
    const el = ctx.G.cv.closest(".stage-card"), lg = el && el.querySelector(".legend"); if (!lg) return;
    lg.innerHTML = legFor(mech, mr, real).map(([c, l, sh]) => `<span><i class="${sh || "dot"}" style="background:${c}"></i>${TT(l)}</span>`).join("");
  }
  function stats(ctx, i) {
    const S = ctx.S; if (!S || S.V_lv == null) return [];
    const raw = S.raw || {}, ph = Math.round(S.phase), mech = (ctx.st && ctx.st.mech) || "cyc";
    const a = [[TT(TX.sPh), (ph ? ph + " · " : "") + TT(PH[ph] || "")], [TT(TX.sV), fx(S.V_lv, 0) + " mL"], [TT(TX.sP), fx(S.P_lv, 0) + " / " + fx(S.P_ao, 0) + " mmHg"]];
    if (mech === "curves") {
      a.push([TT(TX.sSV), fx(num(raw.SV, num(raw.EDV, 0) - num(raw.ESV, 0)), 0) + " mL"], [TT(TX.sSW), fx(num(raw.SW, 0) * 1.333e-4, 2) + " J"]);
      if (num(raw.AVgrad, 0) > 15) a.push([TT(TX.sGr), fx(raw.AVgrad, 0) + " mmHg"]);
      if (num(raw.RF, 0) > 0.05) a.push([TT(TX.sRF), fx(raw.RF * 100, 0) + " %"]);
    } else a.push([TT(TX.sPla), fx(S.P_la, 1) + " mmHg"], [TT(TX.sQ), fx(Math.max(0, S.Q_mv), 0) + " / " + fx(Math.max(0, S.Q_av), 0) + " mL/s"]);
    return a;
  }

  function dispose(ctx) {
    if (!ctx || ctx.dead) return; ctx.dead = true;
    try {
      const G = ctx.G; if (!G) return;
      G.scene.traverse(o => { if (o.geometry) o.geometry.dispose(); if (o.material) (Array.isArray(o.material) ? o.material : [o.material]).forEach(m => { if (m.map) m.map.dispose(); m.dispose(); }); });
      if (ctx.hud) ctx.hud.tex.dispose();
      if (G.scene.environment) { G.scene.environment.dispose(); G.scene.environment = null; }
    } catch (e) { /* вече изчистено */ }
  }

  // ---------- регистрация ----------
  Object.assign(window.__EN = window.__EN || {}, EN);
  (window.SEC3D = window.SEC3D || {})[ID] = {
    MOCK,
    mount(wrap, getState) {
      const H = { get: typeof getState === "function" ? getState : null, dead: false, ctx: null };
      if (!wrap || !wrap.parentNode || typeof stageViewer !== "function") return () => {};
      const par = wrap.parentNode, next = wrap.nextSibling, id = wrap.id || "w3" + ID, hpx = parseInt(wrap.style.height, 10) || 460;
      wrap.remove();
      let sv = null; try { sv = stageViewer(par, mkCfg(H, id, hpx), next); } catch (e) { console.error(e); }
      return () => { H.dead = true; dispose(H.ctx); if (sv && sv.card && sv.card.parentNode) sv.card.remove(); };
    },
    _ctx: null
  };
})();
