/* ===== cardio: 3D — сърдечен цикъл във фронтален (4-кухинен) разрез. САМО рендерира getState(). =====
   Модел (и в двата режима): „Cardiac Anatomy: Other Half Apical 4 Chamber“ (eLearningUMCG, CC BY) — фотограметрия на истински
   човешки препарат (ORG.load("heart_a4c"), цветове по върхове). „Реалистичен“: ORG.env (RoomEnvironment, ACES) + clearcoat;
   „Опростен“: същият препарат, матов, само насочени светлини. Върхът е долу, ЛК вдясно от зрителя (фронтален анатомичен изглед).
   1 единица ≈ 3,7 cm (ЛК от върха до митралния пръстен ≈ 7,7 cm).
   Анимация (деформация във вершинния шейдър, по getState()):
     ЛК/ДК — радиално свиване към дългата ос (стената се удебелява: r'² = r² − rc²(1 − sR²)) и слизане на основата към върха (MAPSE);
     ЛП — мащаб по V_la; истинските митрални и трикуспидални платна (с хордите) се завъртат около пръстена по mv_open
     (пружина; при МС — ограничено отваряне и „opening snap“; при МР — непълно затваряне; при MVP — пролапс в ЛП, щом V_lv < Vmvp);
     S1/S2 — кратко трептене на платната в момента на затваряне (сила ∝ I_S1, I_A2).
   Кръв: 3D течност от частици (Position-Based Fluids, Macklin & Müller 2013) в кухините на препарата — плътностно ограничение,
     XSPH вискозитет, слабо vorticity confinement; стените на кухините (SDF от мрежата в покой) се свиват със същата деформация като
     миокарда (J = V/V_покой), клапите са подвижни платна с процеп по модела, вените са източници (Q_pv), изходните трактове — мивки (Q_av).
     Показване: screen-space течност (дълбочина на сферите → двустранно изглаждане → нормали → дебелина → Beer–Lambert + Френел от средата).
     Опростено: само половината кухина (препаратът е срязан), ефективен вискозитет > ν на кръвта, аортната клапа е пред среза.
   Движение: надлъжно скъсяване (MAPSE), радиално удебеляване, торзия ≈12°, ДК надлъжно, ЛП/ДП по V_la; нормали от деформацията в шейдъра.
   Вход: tc, T, V_lv, V_la, P_ao, P_lv, P_la, Q_mv, Q_av, Q_pv, e_lv, e_la, mv_open, av_open, phase, EDV, ESV, SW, AVgrad, RF,
   I_S1, I_A2, G_* и p:{HR, Ees, V0, A, k, Rav, Rmv, Rmr, Rar, Vmvp}.
   SEC3D.cardio.mount(wrap, getState) → stop: заменя wrap с поетапен изглед (stageViewer) на същото място. */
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

  // ---------- heart_a4c (UMCG): M = (свят GLB − c)·k (най-голям размер 3); сцена = s·Rz(θ)·(M − C0) ----------
  // В M: разрезът (фронтален, 4 кухини) гледа към +z при z ≈ 0,45; върхът е горе, ЛК вляво, ЛП долу-вляво (зад него — низходящата аорта).
  // θ = 200° → върхът долу (леко вдясно), ЛК вдясно от зрителя, ДК вляво — като фронтален анатомичен изглед. s = 1,7 → 1 ед. ≈ 3,7 cm
  // (в M 1 ед. ≈ 6,3 cm: ЛК от върха до митралния пръстен 1,23 ед. ≈ 7,7 cm).
  const PX = (() => {
    const c = [148.05095560546704, -154.82410894461248, 32.92100768913059], k = 0.7475013138014143, s = 1.7, th = 200 * Math.PI / 180, zc = 0.45, C0 = [-0.1, 0.0, zc];
    const ct = Math.cos(th), st = Math.sin(th), R = [s * ct, -s * st, 0, s * st, s * ct, 0, 0, 0, s];
    const d = (x, y, z) => [R[0] * x + R[1] * y, R[3] * x + R[4] * y, R[8] * z];
    return { c, k, s, R, C0, d, f: (x, y, dz) => d(x - C0[0], y - C0[1], dz || 0), u: (x, y) => { const v = d(x, y, 0), l = Math.hypot(v[0], v[1]); return [v[0] / l, v[1] / l, 0]; } };
  })();
  // ориентири на препарата (M: x, y по разреза, dz = дълбочина зад среза), прочетени от ортогонална снимка с решетка
  const LMA = (() => {
    const P = (x, y, dz) => PX.f(x, y, dz == null ? -0.2 : dz), Mc = [-0.33, -0.24], A = [-0.25, 0.98];
    return {
      apex: P(A[0], A[1], -0.25), base: P(Mc[0], Mc[1]), mv: P(Mc[0], Mc[1]), mvN: PX.u(A[0] - Mc[0], A[1] - Mc[1]),
      la: P(-0.35, -0.68, -0.25), laN: PX.u(-0.02, -1),
      rvApex: P(0.42, 0.95, -0.25), tv: P(0.45, -0.2), raN: PX.u(0.05, -1),
      hinge: [P(-0.63, -0.3, 0), P(-0.03, -0.32, 0), P(0.15, -0.22, 0), P(0.76, -0.15, 0)],          // МК: латерален, септален; ТК: септален, латерален
      lvot: P(-0.1, -0.12, -0.12),
      // аортата е пред среза (в отстранената предна половина): пътят на маркерите излиза от изходния тракт на ЛК към зрителя
      ao: [[-0.1, -0.12, -0.12], [-0.08, -0.22, 0.25], [-0.05, -0.3, 0.6], [-0.02, -0.36, 1.0], [0.0, -0.4, 1.4]].map(a => P(a[0], a[1], a[2])),
      pv: [[P(-0.7, -0.85, -0.55), P(-0.55, -0.75, -0.35)], [P(-0.1, -0.9, -0.55), P(-0.2, -0.8, -0.35)], [P(-0.75, -0.6, -0.5), P(-0.6, -0.6, -0.3)], [P(-0.05, -0.6, -0.5), P(-0.15, -0.62, -0.3)]],
      aoR: 0.12 * PX.s, dep: 0.28, cen: [0, 0, 0],
      rcU: [0, 0.08, 0.2, 0.35, 0.5, 0.7, 0.85, 1, 1.08, 1.15], rcR: [0, 0.14, 0.24, 0.31, 0.35, 0.37, 0.36, 0.3, 0.15, 0].map(r => r * PX.s * 1.3),   // ×1,3: ендокардът на среза (r ≈ 0,6–0,8 ед. от оста) е вътре → FAC ≈ 40 %
      laH: [0, 0.2, 0.5, 0.8, 1.1, 1.3, 1.45], laR: [0.3, 0.33, 0.36, 0.36, 0.3, 0.18, 0].map(r => r * PX.s)
    };
  })();
  const Rc = u => tab(LMA.rcU, LMA.rcR, u), RLa = h => tab(LMA.laH, LMA.laR, h);

  // ---------- текстове (BG → EN) ----------
  const TX = {
    title: L("Сърдечен цикъл в 3D: лявото сърце", "Cardiac cycle in 3D: the left heart"),
    intro: L("Фронтален (4-кухинен) разрез на истинско човешко сърце — фотограметрия на препарат, истински мащаб. Стените, митралната и трикуспидалната клапа се движат по модела. Аортната клапа е пред среза. Кръвта е 3D течност от частици: влиза от вените, пълни кухините и се изтласква.",
      "Frontal (four-chamber) cut through a real human heart — photogrammetry of a specimen, true scale. The walls and the mitral and tricuspid valves move according to the model. The aortic valve lies in front of the cut. Blood is a 3D particle fluid: it enters from the veins, fills the chambers and is ejected."),
    introS: L("Същият 4-кухинен препарат с по-проста светлина (без отражения от среда). Стените и клапите се движат по модела; кръвта е течност. Всяка фаза се пуска забавено от последния цикъл.",
      "The same four-chamber specimen with simpler lighting (no environment reflections). The walls and valves move according to the model; blood is shown as a fluid. Each phase is replayed in slow motion from the last cycle."),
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
    gr: L("градиент", "gradient"), prev: L("преди", "before"),
    tvl: L("Трикуспидална клапа", "Tricuspid valve"), aoF: L("към аортата (пред среза)", "to the aorta (in front of the cut)"), lvot: L("изходен тракт", "outflow tract"),
    reL: L("Re ≈ # · ламинарен", "Re ≈ # · laminar"), reT: L("Re ≈ # · турбулентен", "Re ≈ # · turbulent"), rv: L("ДК", "RV"),
    arj: L("АР струя", "AR jet"), msj: L("МС струя", "MS jet"), asj: L("АС струя", "AS jet")
  };
  const PH = ["", L("изоволумично съкращение", "isovolumic contraction"), L("бързо изтласкване", "rapid ejection"), L("бавно изтласкване", "reduced ejection"),
    L("изоволумична релаксация", "isovolumic relaxation"), L("бързо пълнене", "rapid filling"), L("диастаза", "diastasis"), L("предсърдна систола", "atrial systole")];
  // легенда: само цветовете, които са в сцената (по изглед; розовото — само при регургитация)
  const LGR = {
    blood: ["#6a1015", L("артериална кръв (ляво сърце)", "arterial blood (left heart)")], ven: ["#4a0c10", L("венозна кръв (дясно сърце)", "venous blood (right heart)")],
    fresh: ["#8a1a1e", L("току-що влязла кръв", "newly entered blood")],
    tis: ["#a86870", L("миокард (препарат)", "myocardium (specimen)"), "box"],
    valv: ["#b88488", L("клапи и хорди", "valves and chordae"), "box"], act: [C.red, L("съкращение (светене)", "contraction (glow)"), "box"]
  };
  const LG = {
    red: [C.red, L("кръв, P ЛК", "blood, LV P")], pink: [C.pink, L("регургитация", "regurgitation")], vio: [C.vio, L("ЛП, P ЛП", "LA, LA P"), "box"],
    gA: [C.g2, L("аорта, бел. вени", "aorta, pulm. veins"), "box"], gB: [C.g2, L("аорта, EDPVR", "aorta, EDPVR"), "box"], valA: [C.gray, L("клапи", "valves"), "box"], valB: [C.gray, L("клапи, ESPVR", "valves, ESPVR"), "box"],
    teal: [C.teal, L("обем ЛК (контур)", "LV volume (contour)")], tealB: [C.teal, L("V ЛК", "LV V")], blue: [C.blue, L("P аорта", "aortic P")]
  };
  const LGc = { red: [C.red, L("P ЛК, PV примка", "LV P, PV loop")], gB: [C.g2, "EDPVR", "box"] };
  const legFor = (mech, tb) => (mech === "curves" ? [LGc.red, LG.blue, LG.vio, LG.tealB, LG.valB, LGc.gB] : [LGR.blood, LGR.ven, LGR.fresh, LGR.tis, LGR.valv, LGR.act]);
  const isReal = () => !(typeof MK !== "undefined" && MK.real === false);
  const LEG = legFor("cyc", false);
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
  // 0 пълнене (МК/ЛК), 1 ЛП, 2 цялата ЛК, 3 изходният тракт и аортата, 4 ЛК/МК
  const FOC_R = [0, 1, 2, 3, 4].map(() => [0.05, 0.05, 0, 6.3, 0.04, 1.55]);   // камерата стои: без скокове между етапите
    // ---------- cfg за stageViewer ----------
  function mkCfg(H, id, h) {
    return {
      id, title: TX.title, intro: isReal() ? TX.intro : TX.introS, h: h || 460, dur: 5,
      cam: { r: 6.3, th: 0.04, phi: 1.55, target: [0.05, 0.05, 0], min: 2.5, max: 18, fov: 38 },
      foc: {
        // целият препарат (≈4 × 4 ед.) винаги в кадър; етапът само леко измества/завърта към структурата от текста
        cyc: FOC_R,
        curves: [0, 1, 2].map(() => [-3.2, 0.15, 0, 8.4, 0.06, 1.55])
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
  // рамки (ос на ЛК, митрален пръстен, ЛП, път към аортата)
  function frames(ctx, T) {
    const Lm = LMA, V3 = a => new T.Vector3(a[0], a[1], a[2]);
    ctx.L = Lm;
    const A = V3(Lm.apex), mv = V3(Lm.mv), la = V3(Lm.la), ez = new T.Vector3(0, 0, 1), base = V3(Lm.base);
    const ax = base.clone().sub(A), Lv = ax.length(); ax.normalize();
    const e1 = ez.clone().cross(ax).normalize(), q2 = new T.Vector3(0, 0, -1);
    const nM = V3(Lm.mvN).normalize(), e1M = ez.clone().cross(nM).normalize();
    const yL = V3(Lm.laN).normalize(), q2L = new T.Vector3(0, 0, -1), q1L = yL.clone().cross(q2L).normalize();
    const RA = V3(Lm.rvApex), rax = V3(Lm.tv).sub(RA), Lr = rax.length(); rax.normalize();
    Object.assign(ctx, { A, mv, la, ax, Lv, e1, q2, nM, e1M, yL, q1L, q2L, RA, rax, Lr, lvot: V3(Lm.lvot), dep: Lm.dep, aoRk: Lm.aoR * 0.62 });
    const aoC = new T.CatmullRomCurve3(Lm.ao.map(V3)), NA = 64, aoP = new Float32Array((NA + 1) * 3), aoN = new Float32Array((NA + 1) * 3), aoB = new Float32Array((NA + 1) * 3);
    const fr = aoC.computeFrenetFrames(NA, false);
    for (let i = 0; i <= NA; i++) { const p = aoC.getPointAt(i / NA); aoP.set([p.x, p.y, p.z], 3 * i); aoN.set([fr.normals[i].x, fr.normals[i].y, fr.normals[i].z], 3 * i); aoB.set([fr.binormals[i].x, fr.binormals[i].y, fr.binormals[i].z], 3 * i); }
    Object.assign(ctx, { aoC, aoP, aoN, aoB, NA });
    ctx.pvA = Lm.pv.map(v => V3(v[0])); ctx.pvB = Lm.pv.map(v => V3(v[1]));
  }
  function build(G, T, ctx, H) {
    H.ctx = ctx; ctx.H = H; ctx.G = G; if (window.SEC3D && SEC3D[ID]) SEC3D[ID]._ctx = ctx; ctx.get = () => (H.get ? H.get() : defGet());
    (window.__cleanups = window.__cleanups || []).push(() => dispose(ctx));
    if (typeof MK !== "undefined") { try { MK.usedView = typeof curView !== "undefined" ? curView : location.hash; } catch (e) { /* без превключвател */ } }
    const low = LOW(), sc = G.scene, REAL = isReal();
    ctx.low = low; ctx.rec = mkBuf(); ctx.play = mkBuf(); ctx.ghost = { V: new Float32Array(NB), P: new Float32Array(NB), ok: false }; ctx.lastTc = -1; ctx.sig = null;
    ctx.S = {}; ctx.frame = 0; ctx.tl = 0; ctx.hold = 0; ctx.stgKey = -1; ctx.om = 0; ctx.omV = 0; ctx.oa = 0; ctx.omax = 1; ctx.vib = 0; ctx.vibT = 9; ctx.vibA = 0; ctx.vibR = 0; ctx.vibRT = 9;
    ctx.dMV = new T.Vector3(); ctx.dAV = new T.Vector3(); ctx.mvD = new T.Vector3(); ctx.avD = new T.Vector3();
    ctx.tv = new T.Vector3(); ctx.tv2 = new T.Vector3(); ctx.tv3 = new T.Vector3(); ctx.tv4 = new T.Vector3(); ctx.tv5 = new T.Vector3(); ctx.sR = 1; ctx.sL = 1; ctx.sLa = 1; ctx.dl = 0;
    ctx.flow = { k: "", Re: 0, tu: 0, v: 0, A: 0 };
    frames(ctx, T);
    buildHUD(ctx, T, G);
    ctx.lp = []; for (let i = 0; i < 6; i++) ctx.lp.push(["", new T.Vector3()]); ctx.labOut = [];
    if (typeof ORG === "undefined") { console.warn("cardio-3d: няма ORG"); return; }
    // „Реалистичен“: осветление от среда (RoomEnvironment, ACES) и влажен clearcoat; „Опростен“: същият препарат, само насочени светлини, матов
    if (REAL) ORG.env(G).catch(() => null).then(() => { if (!ctx.dead) G.ren.toneMappingExposure = 1.0; });
    ORG.load("heart_a4c", REAL ? { deepen: -0.14, variation: 0.2, dark: 0.4, tint: [0.92, 0.8, 0.82], scale: 6.0 } : { clearcoat: 0, roughness: 0.82, variation: 0.06, deepen: -0.14 }).then(g => { if (!ctx.dead) loadA4(ctx, T, sc, g); else g.userData.dispose(); })
      .catch(e => { if (!ctx.dead) console.warn("cardio-3d: heart_a4c", e && e.message); });
    ORG.credit(G.cv.parentNode, ["heart_a4c"]);
  }

  // ---------- препаратът heart_a4c: изпичане в сцената, области, клапи ----------
  const sm2 = (a, b, x) => sm((x - a) / (b - a));
  function loadA4(ctx, T, sc, g) {
    g.updateMatrixWorld(true);
    const R = PX.R, C0 = PX.C0, k = PX.k, c = PX.c, V3 = a => new T.Vector3(a[0], a[1], a[2]);
    const toM = new T.Matrix4().makeScale(k, k, k).multiply(new T.Matrix4().makeTranslation(-c[0], -c[1], -c[2]));
    const toS = new T.Matrix4().set(R[0], R[1], R[2], 0, R[3], R[4], R[5], 0, R[6], R[7], R[8], 0, 0, 0, 0, 1).multiply(new T.Matrix4().makeTranslation(-C0[0], -C0[1], -C0[2]));
    const grp = new T.Group(); sc.add(grp); ctx.grpA = grp;
    ctx.uAct = { value: new T.Vector2() };
    const U = ctx.U = { uA: { value: ctx.A.clone() }, uAx: { value: ctx.ax.clone() }, uLv: { value: ctx.Lv }, uRA: { value: ctx.RA.clone() }, uRx: { value: ctx.rax.clone() }, uLr: { value: ctx.Lr },
      uSR: { value: 1 }, uSL: { value: 1 }, uLc: { value: ctx.la.clone() }, uRc: { value: V3(LMA.tv).addScaledVector(V3(LMA.raN), 0.6) }, uKla: { value: 0 }, uTw: { value: 0 }, uWv: { value: 0 },
      uH: { value: LMA.hinge.map(V3) }, uAng: { value: [0, 0, 0, 0] }, uRcU: { value: LMA.rcU.slice() }, uRcR: { value: LMA.rcR.slice() } };
    const meshes = []; g.traverse(o => { if (o.isMesh) meshes.push(o); });
    ctx.items = [];
    meshes.forEach(o => {
      const nm = o.name || "", src = o.geometry, n = src.attributes.position.count;
      if (n < 20) { o.material.dispose(); return; }
      // собствено копие с обикновени Float32 масиви (кешът на ORG не се пипа)
      const geo = new T.BufferGeometry();
      ["position", "normal", "color"].forEach(kk => { const at = src.attributes[kk]; if (!at) return; const is = at.itemSize, ar = new Float32Array(at.count * is);
        for (let i = 0; i < at.count; i++) { ar[i * is] = at.getX(i); if (is > 1) ar[i * is + 1] = at.getY(i); if (is > 2) ar[i * is + 2] = at.getZ(i); if (is > 3) ar[i * is + 3] = at.getW(i); }
        geo.setAttribute(kk, new T.BufferAttribute(ar, is)); });
      if (src.index) geo.setIndex(new T.BufferAttribute(Uint32Array.from(src.index.array), 1));
      if (!geo.attributes.normal) geo.computeVertexNormals();
      geo.applyMatrix4(toM.clone().multiply(o.matrixWorld));
      const P = geo.attributes.position.array;
      // по-светлите мрежи под пръстените са платната с хордите: Object_21 = митрална (ЛК), Object_23 = трикуспидална (ДК)
      let cx = 0, cy = 0; for (let i = 0; i < n; i++) { cx += P[3 * i]; cy += P[3 * i + 1]; } cx /= n; cy /= n;
      const isMV = /Object_21/.test(nm) || (n > 8000 && n < 11000 && cx < -0.1 && cx > -0.5 && cy < 0.1 && cy > -0.2);
      const isTV = /Object_23/.test(nm) || (n > 5000 && n < 7000 && cx > 0.25 && cx < 0.6 && cy > -0.1 && cy < 0.2);
      const DV = new Float32Array(n * 4), RG = new Float32Array(n * 2), WR = new Float32Array(n), LD = isMV || isTV ? new Float32Array(n).fill(-1) : null;
      for (let i = 0; i < n; i++) {
        const x = P[3 * i], y = P[3 * i + 1];
        let hid = 0, w = 0;
        if (isMV || isTV) {
          const ctr = isMV ? -0.33 : 0.45, left = x < ctr, hm = isMV ? (left ? [-0.63, -0.3] : [-0.03, -0.32]) : (left ? [0.15, -0.22] : [0.76, -0.15]);
          hid = (isMV ? 1 : 3) + (left ? 0 : 1);
          const yl = isMV ? -0.06 : -0.04;
          w = y < yl ? 0.3 + 0.7 * sm(Math.hypot(x - hm[0], y - hm[1]) / 0.15) : (1 - sm2(yl, yl + 0.3, y)) * 0.9;     // платно / хорди (към папиларния мускул тежестта пада)
          if (y < yl) LD[i] = Math.hypot(x - hm[0], y - hm[1]);
        }
        const wRV = sm2(0.04, 0.17, x), wLA = hid ? 0 : (1 - sm2(-0.42, -0.3, y)) * (1 - sm2(0.0, 0.12, x));
        DV[4 * i] = hid; DV[4 * i + 1] = w; DV[4 * i + 2] = wLA; DV[4 * i + 3] = wRV;
        // светене при съкращение: миокард на ЛК (вляво от преградата, над пръстена) и ЛП
        RG[2 * i] = hid ? 0 : (1 - wRV) * sm2(-0.42, -0.25, y); RG[2 * i + 1] = wLA;
        WR[i] = hid ? 0 : (1 - sm2(-0.4, -0.28, y)) * sm2(0.05, 0.17, x);          // ДП
      }
      geo.applyMatrix4(toS);
      if (LD) {   // свободният ръб на всяко платно (най-далечните от шарнира 15 %) → върхът в покой за течността
        const mx = [0, 0, 0, 0, 0]; for (let i = 0; i < n; i++) if (LD[i] > mx[DV[4 * i]]) mx[DV[4 * i]] = LD[i];
        const sx = [0, 0, 0, 0, 0], sy = [0, 0, 0, 0, 0], sn = [0, 0, 0, 0, 0];
        for (let i = 0; i < n; i++) { const hd = DV[4 * i]; if (hd && LD[i] >= 0.85 * mx[hd]) { sx[hd] += P[3 * i]; sy[hd] += P[3 * i + 1]; sn[hd]++; } }
        ctx.tipR = ctx.tipR || []; for (let hd = 1; hd <= 4; hd++) if (sn[hd]) ctx.tipR[hd - 1] = [sx[hd] / sn[hd], sy[hd] / sn[hd]];
      }
      geo.setAttribute("dv", new T.BufferAttribute(DV, 4)); geo.setAttribute("wra", new T.BufferAttribute(WR, 1)); geo.setAttribute("rgw", new T.BufferAttribute(RG, 2)); geo.computeBoundingSphere();
      const used = ctx.mUsed || (ctx.mUsed = new Set()); let m = o.material; if ((isMV || isTV) && used.has(m)) m = m.clone(); used.add(m); m.side = T.DoubleSide;
      const ob = m.onBeforeCompile;
      m.onBeforeCompile = (sh, r) => { if (ob) ob(sh, r); sh.uniforms.uAct = ctx.uAct; Object.assign(sh.uniforms, ctx.U);
        sh.vertexShader = sh.vertexShader.replace("#include <common>", "#include <common>\nattribute vec2 rgw; varying vec2 vRg;\n" + DEF_GLSL)
          .replace("#include <beginnormal_vertex>", "#include <beginnormal_vertex>\n gQ0 = defP(position);" + (ctx.low ? "" :
            "\n { vec3 n0 = normalize(objectNormal), t1 = normalize(cross(n0, abs(n0.x) < 0.9 ? vec3(1.0, 0.0, 0.0) : vec3(0.0, 1.0, 0.0))), t2 = cross(n0, t1);" +
            " vec3 nn = cross(defP(position + 0.012 * t1) - gQ0, defP(position + 0.012 * t2) - gQ0); if (length(nn) > 1e-9) { nn = normalize(nn); objectNormal = dot(nn, n0) < 0.0 ? -nn : nn; } }"))   // нормали от деформацията (крайни разлики)
          .replace("#include <begin_vertex>", "#include <begin_vertex>\nvRg = rgw; transformed = gQ0; vZd = gQ0.z;");
        sh.fragmentShader = sh.fragmentShader.replace("#include <common>", "#include <common>\nuniform vec2 uAct; varying vec2 vRg; varying float vZd;")
          .replace("#include <aomap_fragment>", "#include <aomap_fragment>\n reflectedLight.indirectDiffuse *= mix(1.0, 0.55, (1.0 - smoothstep(-0.9, 0.05, vZd))); reflectedLight.directDiffuse *= mix(1.0, 0.75, (1.0 - smoothstep(-0.9, 0.05, vZd)));")   // лека AO в дълбокото (трабекули)
          .replace("#include <emissivemap_fragment>", "#include <emissivemap_fragment>\n totalEmissiveRadiance += vec3(0.42, 0.035, 0.04) * (uAct.x * vRg.x + uAct.y * vRg.y);"); };
      m.customProgramCacheKey = () => "cardioA4";
      const mesh = new T.Mesh(geo, m); mesh.frustumCulled = false; mesh.userData.valve = isMV ? 1 : isTV ? 2 : 0; if (isMV || isTV) { m.transparent = true; m.opacity = 1; mesh.renderOrder = 11; if (m.color) m.color.multiply(new T.Color(0xc4868c)); }   // бледите платна — към розово-сивото на легендата (без кремаво)   // платната — над течността (след композицията)
      grp.add(mesh); ctx.items.push(mesh);
    });
    ctx.real = true;
    try { buildFluid(ctx, T); } catch (e) { console.warn("cardio-3d: fluid", e && e.message); }
  }
  // деформация във вершинния шейдър (GPU); defPt() е същото за една точка на CPU
  //  ЛК/ДК: радиално към дългата ос (кухината по-силно → стената се удебелява: r'² = r² − rc²(1 − sR²)) и основата към върха (MAPSE);
  //  ЛП: мащаб по V_la; платна: завъртане около пръстена (ъгъл по клапа), хордите се огъват към папиларния мускул
  const DEF_GLSL = `attribute vec4 dv; attribute float wra;
uniform vec3 uA, uAx, uRA, uRx, uLc, uRc; uniform float uLv, uLr, uSR, uSL, uKla, uTw, uWv; uniform vec3 uH[4]; uniform float uAng[4]; uniform float uRcU[10]; uniform float uRcR[10];
vec3 gQ0; varying float vZd;
float rcF(float u){ if (u <= uRcU[0]) return uRcR[0]; for (int i = 1; i < 10; i++) { if (u <= uRcU[i]) return mix(uRcR[i-1], uRcR[i], (u - uRcU[i-1]) / (uRcU[i] - uRcU[i-1])); } return uRcR[9]; }
float angOf(float id){ return id < 1.5 ? uAng[0] : id < 2.5 ? uAng[1] : id < 3.5 ? uAng[2] : uAng[3]; }
vec3 hingeOf(float id){ return id < 1.5 ? uH[0] : id < 2.5 ? uH[1] : id < 3.5 ? uH[2] : uH[3]; }
// камера: надлъжно скъсяване (основата към неподвижния връх), радиално стесняване на кухината с удебеляване на стената,
// торзия (основата и върхът в противоположни посоки, ∝ свиването)
vec3 vent(vec3 p, vec3 A, vec3 ax, float Lv, float ks, float tw){
  vec3 q = p - A; float a = dot(q, ax), u = a / Lv;
  if (u <= 0.0) return p;
  vec3 rv = q - ax * a; float r = length(rv), rc = rcF(min(u, 1.15)) * ks, kr = 1.0;
  if (rc > 0.0 && r > 1e-6) kr = r <= rc ? uSR : sqrt(max(r * r - rc * rc * (1.0 - uSR * uSR), 0.0)) / r;
  float g = u <= 1.0 ? u : 1.0 - smoothstep(0.0, 1.0, (u - 1.0) * Lv / 1.2);
  float al = tw * (0.45 - min(u, 1.0)) * (1.0 - smoothstep(1.0, 1.3, u));
  rv = rv * kr; rv = rv * cos(al) + cross(ax, rv) * sin(al);
  return A + ax * (a - Lv * (1.0 - uSL) * g) + rv; }
vec3 defP(vec3 p0){
  vec3 p = p0;
  if (dv.x > 0.5) { float w = dv.y, a = angOf(dv.x) * w + uWv * w * w * (1.0 - 0.5 * w); vec3 h = hingeOf(dv.x); vec2 d = p.xy - h.xy; p.xy = h.xy + mat2(cos(a), sin(a), -sin(a), cos(a)) * d; }
  p += (p0 - uLc) * uKla * dv.z + (p0 - uRc) * uKla * wra;
  return mix(vent(p, uA, uAx, uLv, 1.0, uTw), vent(p, uRA, uRx, uLr, 0.8, 0.0), dv.w); }`;
  function defPt(ctx, p, out) {
    const { A, ax, Lv, sR, sL } = ctx, px = p.x - A.x, py = p.y - A.y, pz = p.z - A.z, a = px * ax.x + py * ax.y + pz * ax.z, u = a / Lv;
    if (u <= 0) return out.copy(p);
    const rx = px - ax.x * a, ry = py - ax.y * a, rz = pz - ax.z * a, r = Math.hypot(rx, ry, rz), rc = Rc(Math.min(u, 1.15));
    const kr = rc <= 0 || r < 1e-6 ? 1 : r <= rc ? sR : Math.sqrt(Math.max(r * r - rc * rc * (1 - sR * sR), 0)) / r, g = u <= 1 ? u : 1 - sm((u - 1) * Lv / 1.2), aa = a - Lv * (1 - sL) * g;
    return out.set(A.x + ax.x * aa + rx * kr, A.y + ax.y * aa + ry * kr, A.z + ax.z * aa + rz * kr);
  }

  // ---------- кръв: 3D течност от частици — Position-Based Fluids (Macklin & Müller 2013) + screen-space рендериране ----------
  // Физика (CPU, Float32Array, без заемане на памет в кадъра) в ПОКОЙНОТО пространство на препарата: частиците живеят в кухините
  //   в покой, а свиването/разширяването на камерата е целевата плътност ρ0·J (J = V/V_покой на кухината — същото J, което дава
  //   деформацията в шейдъра: sR²·sL = V/120). Показват се с ТАЗИ деформация (defW = DEF_GLSL на CPU), затова стените „бутат“ кръвта.
  // Граници (2,5D SDF, изпечени веднъж от мрежата в покой): дъно на кухината = височинна карта отпред; стени = SDF на кухините
  //   (ЛК, ЛП, ДК, ДП) там, където има място за кръв; равнината на среза = прозрачна стена; клапи = подвижни платна (сегменти по
  //   ъгъла на платната в шейдъра) с процеп по модела (при МР/MVP — регургитантен процеп по Rmr/Vmvp).
  //   Аортна и белодробна клапа са пред среза → мивки по Q_av; белодробни вени → източник по Q_pv; кухи вени — огледално (дясно).
  //   Брой частици = κ·V по модела (κ = частици/mL), обем на частица = V/N.
  // Стъпка: прогноза (лека гравитация) → 2–3 итерации на плътностното ограничение (λ, s_corr, плътност от стената) → XSPH вискозитет
  //   → слабо vorticity confinement. Опростено: половината кухина (препаратът е срязан), ефективен (числен) вискозитет > ν на кръвта.
  // Рендериране: дълбочина на сферите → двустранно изглаждане → нормали → дебелина (адитивно) → Beer–Lambert (тъмночервено),
  //   Френел от средата (scene.environment), отблясък; закриване от препарата (дълбочина на деформираната мрежа).
  const NU = 3.5e-3 / 1060, CMU = 3.7;            // ν на кръвта, m²/s; cm в 1 единица на сцената
  // кухините в покой (сцена x, y), по ендокарда; ЛК/ЛП и ДК/ДП се допират по клапните пръстени (шарнирите от LMA.hinge)
  const CH = {
    LV: [[-0.3, 0.47], [0.0, 0.56], [0.3, 0.66], [0.67, 0.79], [0.88, 0.64], [1.06, 0.42], [1.18, 0.12], [1.24, -0.2], [1.25, -0.6], [1.18, -1.0], [1.05, -1.35], [0.85, -1.6], [0.6, -1.72], [0.38, -1.66], [0.18, -1.48], [0.05, -1.2], [-0.03, -0.8], [-0.08, -0.4], [-0.12, 0.0], [-0.2, 0.28]],
    LA: [[0.67, 0.79], [0.3, 0.66], [0.0, 0.56], [-0.3, 0.47], [-0.38, 0.62], [-0.44, 0.85], [-0.5, 1.15], [-0.52, 1.45], [-0.3, 1.56], [0.0, 1.55], [0.5, 1.42], [1.0, 1.2], [1.35, 1.03], [1.2, 0.92], [0.95, 0.86]],
    RV: [[-1.46, -0.26], [-1.0, -0.03], [-0.53, 0.21], [-0.45, 0.0], [-0.42, -0.4], [-0.38, -0.9], [-0.33, -1.35], [-0.32, -1.68], [-0.5, -1.72], [-0.75, -1.6], [-1.0, -1.4], [-1.22, -1.1], [-1.4, -0.75], [-1.5, -0.45]],
    RA: [[-0.53, 0.21], [-1.0, -0.03], [-1.46, -0.26], [-1.62, -0.05], [-1.75, 0.3], [-1.75, 0.7], [-1.6, 1.0], [-1.35, 1.18], [-1.05, 1.22], [-0.8, 1.15], [-0.62, 0.9], [-0.5, 0.6], [-0.45, 0.4]]
  };
  const CHK = ["", "LV", "LA", "RV", "RA"];     // етикет на клетка: 1 ЛК, 2 ЛП, 3 ДК, 4 ДП
  // входове/изходи (сцена, покой): бел. вени — устия в задната стена на ЛП; кухи вени — ДП; изходните трактове (аорта, бел. артерия) — пред среза
  const PORT = { pv: [[0.9, 1.08], [0.4, 1.3], [-0.3, 1.35], [-0.25, 0.92]], cv: [[-1.25, 0.38], [-1.15, 1.05]], lvot: [-0.03, 0.2], rvot: [-0.62, -0.3], rPV: 0.13, rCV: 0.16, rLVOT: 0.2, rRVOT: 0.18 };
  const KM = 160, KX = -2.3, KW = 4.6, KC = KW / KM, ZG = 0.0, ZL = -0.07;     // ZL — нивото на кръвта ≈2,6 mm под ръба на среза     // 2D карти: KM² клетки по KC ед.; ZG — равнината на среза (прозрачна стена)

  /*PBF{*/
  // ---- ядро на PBF (чист JS; тества се и в Node) ----
  // M: карти {n, x0, c, sd (SDF на мястото, ед.), gx, gy (градиент), zf (дъно), lab}
  function pbfNew(M, NP, NMAX, low, s0o) {
    let vol = 0; const n2 = M.n * M.n, cc = M.c * M.c;
    for (let i = 0; i < n2; i++) if (M.lab[i] && M.sd[i] > 0) vol += Math.max(0, M.zg - M.zf[i]) * cc;
    const s0 = s0o || Math.cbrt(vol / NP), h = 2.0 * s0, MN = low ? 40 : 48;
    const F = { M, NP, NMAX, n: 0, s0, h, rc: 0.5 * s0, MN, vol, zg: M.zg, iters: low ? 2 : 3, vort: low ? 0 : 1, grav: 0.05 * 9.81 / 0.037, gb: 0.5 * 9.81 / 0.037, kz: 4000, cap: 0.03,
      xsph: 0.03, ms: 0, msN: 0, sub: 1, vmax: 0, cnt: new Float32Array(5), tgt: new Float32Array(5), n0: new Float32Array(5), J: new Float32Array([1, 1, 1, 1, 1]), err: 0, cneg: 0.05 };
    const A = k => new Float32Array(NMAX * k);
    Object.assign(F, { px: A(1), py: A(1), pz: A(1), qx: A(1), qy: A(1), qz: A(1), vx: A(1), vy: A(1), vz: A(1), lam: A(1), dx: A(3), age: A(1), art: new Uint8Array(NMAX), lb: new Uint8Array(NMAX),
      wd: A(1), wn: A(3), nb: new Int32Array(NMAX * MN), nn: new Uint16Array(NMAX), cid: new Int32Array(NMAX), srt: new Int32Array(NMAX), om: A(3), gate: new Float32Array(8 * 5), ng: 0 });
    F.tmpI = new Int32Array(NMAX);
    // ядра: poly6 (плътност), spiky (градиент)
    F.K6 = 315 / (64 * Math.PI * Math.pow(h, 9)); F.KS = 45 / (Math.PI * Math.pow(h, 6)); F.W0 = F.K6 * Math.pow(h, 6);
    // ρ0 и типичният знаменател — от решетка със стъпка s0
    let rho = 0, d2 = 0; const R = Math.ceil(h / s0);
    for (let a = -R; a <= R; a++) for (let b = -R; b <= R; b++) for (let c = -R; c <= R; c++) {
      const r2 = (a * a + b * b + c * c) * s0 * s0; if (r2 >= h * h) continue; rho += F.K6 * Math.pow(h * h - r2, 3);
      if (r2 > 0) { const r = Math.sqrt(r2), g = F.KS * (h - r) * (h - r); d2 += g * g; } }
    F.rho0 = rho; F.eps = 0.05 * d2 / (rho * rho); F.Wdq = F.K6 * Math.pow(h * h - 0.04 * h * h, 3); F.kc = 0.02 * (rho * rho) / d2 * 0.05;
    // плътност от стена (полупространство на разстояние d) и производната ѝ: ρ_w(d) = c·∫_d^h (π/4)·K6·(h² − z²)⁴ dz / s0³
    const NT = 64, rw = new Float32Array(NT + 1), drw = new Float32Array(NT + 1), cal = rho * s0 * s0 * s0;
    for (let k = NT; k >= 0; k--) { const d = k / NT * h, f = z => Math.PI / 4 * F.K6 * Math.pow(Math.max(h * h - z * z, 0), 4) * cal / (s0 * s0 * s0);
      drw[k] = -f(d); if (k < NT) { const d1 = (k + 1) / NT * h, m = 0.5 * (d + d1); rw[k] = rw[k + 1] + (d1 - d) / 6 * (f(d) + 4 * f(m) + f(d1)); } }
    F.rw = rw; F.drw = drw; F.NT = NT;
    // решетка за съседите (клетка = h)
    let x0 = 1e9, x1 = -1e9, y0 = 1e9, y1 = -1e9, z0 = 1e9;
    for (let j = 0; j < M.n; j++) for (let i = 0; i < M.n; i++) { const k = j * M.n + i; if (!M.lab[k] || M.sd[k] <= 0) continue;
      const x = M.x0 + (i + 0.5) * M.c, y = M.x0 + (j + 0.5) * M.c; x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); z0 = Math.min(z0, M.zf[k]); }
    F.g0 = [x0 - 1.5 * h, y0 - 1.5 * h, z0 - 1.5 * h]; F.gn = [Math.ceil((x1 - x0) / h * 2) + 7, Math.ceil((y1 - y0) / h * 2) + 7, Math.ceil((M.zg - z0) / h * 2) + 7];
    const NC = F.gn[0] * F.gn[1] * F.gn[2]; F.gst = new Int32Array(NC + 1); F.gcur = new Int32Array(NC + 1);
    return F;
  }
  function bil(A, M, x, y) {
    const n = M.n; let fx = (x - M.x0) / M.c - 0.5, fy = (y - M.x0) / M.c - 0.5;
    fx = fx < 0 ? 0 : fx > n - 1.001 ? n - 1.001 : fx; fy = fy < 0 ? 0 : fy > n - 1.001 ? n - 1.001 : fy;
    const ix = fx | 0, iy = fy | 0, tx = fx - ix, ty = fy - iy, k = iy * n + ix;
    return (A[k] * (1 - tx) + A[k + 1] * tx) * (1 - ty) + (A[k + n] * (1 - tx) + A[k + n + 1] * tx) * ty;
  }
  function labAt(M, x, y) { const n = M.n; let i = Math.floor((x - M.x0) / M.c), j = Math.floor((y - M.x0) / M.c); i = i < 0 ? 0 : i >= n ? n - 1 : i; j = j < 0 ? 0 : j >= n ? n - 1 : j; return M.lab[j * n + i]; }
  // стени, платна, дъно, срез — проекция на прогнозната позиция (старата позиция px — за страната на платното)
  function pbfCollide(F, i) {
    const M = F.M, rc = F.rc; let x = F.qx[i], y = F.qy[i], z = F.qz[i];
    const s = bil(M.sd, M, x, y) - rc;
    if (s < 0) { const gx = bil(M.gx, M, x, y), gy = bil(M.gy, M, x, y), l = Math.sqrt(gx * gx + gy * gy); if (l > 1e-6) { x -= s * gx / l; y -= s * gy / l; } }
    const G = F.gate;
    for (let k = 0; k < F.ng; k++) {
      const o = 5 * k, ax = G[o], ay = G[o + 1], ex = G[o + 2] - ax, ey = G[o + 3] - ay, th = G[o + 4] + rc, L2 = ex * ex + ey * ey;
      let t = L2 > 1e-12 ? ((x - ax) * ex + (y - ay) * ey) / L2 : 0; t = t < 0 ? 0 : t > 1 ? 1 : t;
      const cx = ax + ex * t, cy = ay + ey * t, dx = x - cx, dy = y - cy, dd = dx * dx + dy * dy;
      if (dd >= th * th) continue;
      if (t > 0 && t < 1) { const L = Math.sqrt(L2), so = ex * (F.py[i] - ay) - ey * (F.px[i] - ax), sg = so >= 0 ? 1 : -1; x = cx - ey / L * th * sg; y = cy + ex / L * th * sg; }
      else { const d = Math.sqrt(dd) || 1e-6; x = cx + dx / d * th; y = cy + dy / d * th; }
    }
    const zf = bil(M.zf, M, x, y) + rc; if (z < zf) z = zf; const zg = F.zg + F.cap - rc; if (z > zg) z = zg;
    F.qx[i] = x; F.qy[i] = y; F.qz[i] = z;
  }
  function pbfGrid(F) {
    // клетка = h/2, търсене 5×5×5 (по 5 съседни клетки в ред по x — непрекъснати в паметта)
    const n = F.n, ih = 2 / F.h, g0 = F.g0, gn = F.gn, st = F.gst, cur = F.gcur, cid = F.cid, srt = F.srt, qx = F.qx, qy = F.qy, qz = F.qz;
    st.fill(0);
    for (let i = 0; i < n; i++) {
      let a = ((qx[i] - g0[0]) * ih) | 0, b = ((qy[i] - g0[1]) * ih) | 0, c = ((qz[i] - g0[2]) * ih) | 0;
      a = a < 2 ? 2 : a > gn[0] - 3 ? gn[0] - 3 : a; b = b < 2 ? 2 : b > gn[1] - 3 ? gn[1] - 3 : b; c = c < 2 ? 2 : c > gn[2] - 3 ? gn[2] - 3 : c;
      const k = (c * gn[1] + b) * gn[0] + a; cid[i] = k; st[k + 1]++;
    }
    for (let k = 1; k < st.length; k++) st[k] += st[k - 1];
    cur.set(st); for (let i = 0; i < n; i++) srt[cur[cid[i]]++] = i;
    const h2 = F.h * F.h, MN = F.MN, nb = F.nb, nn = F.nn, lb = F.lb, sx = gn[0], sxy = gn[0] * gn[1], sdA = F.tmpI;
    for (let i = 0; i < n; i++) sdA[i] = lb[i] > 2 ? 1 : 0;
    for (let i = 0; i < n; i++) {
      const k0 = cid[i], xi = qx[i], yi = qy[i], zi = qz[i], side = sdA[i], base = i * MN; let m = 0;
      for (let dz = -2; dz <= 2 && m < MN; dz++) for (let dy = -2; dy <= 2 && m < MN; dy++) {
        const r0 = k0 + dz * sxy + dy * sx;
        for (let k = st[r0 - 2], e = st[r0 + 3]; k < e; k++) {
          const j = srt[k], ex = xi - qx[j], ey = yi - qy[j], ez = zi - qz[j]; if (ex * ex + ey * ey + ez * ez >= h2 || j === i || sdA[j] !== side) continue;
          nb[base + m++] = j; if (m >= MN) break;
        }
      }
      nn[i] = m;
    }
  }
  // разстояние до стената (най-близката от страна/дъно) и до среза → F.wd, F.wn (нормала към течността); срезът — отделно (z)
  function pbfWall(F) {
    const M = F.M, n = F.n, h = F.h;
    for (let i = 0; i < n; i++) {
      const x = F.qx[i], y = F.qy[i], z = F.qz[i], ds = bil(M.sd, M, x, y), df = z - bil(M.zf, M, x, y);
      if (ds < df) { const gx = bil(M.gx, M, x, y), gy = bil(M.gy, M, x, y), l = Math.sqrt(gx * gx + gy * gy) || 1; F.wd[i] = ds; F.wn[3 * i] = gx / l; F.wn[3 * i + 1] = gy / l; F.wn[3 * i + 2] = 0; }
      else { F.wd[i] = df; F.wn[3 * i] = 0; F.wn[3 * i + 1] = 0; F.wn[3 * i + 2] = 1; }
      if (F.wd[i] > h) F.wd[i] = h;
    }
  }
  function rwAt(F, d, der) { const h = F.h; if (d >= h) return 0; let u = (d < 0 ? 0 : d) / h * F.NT; const k = u | 0, t = u - k, A = der ? F.drw : F.rw; return A[k] + (A[k + 1] - A[k]) * t; }
  function pbfStep(F, dt) {
    const n = F.n, px = F.px, py = F.py, pz = F.pz, qx = F.qx, qy = F.qy, qz = F.qz, vx = F.vx, vy = F.vy, vz = F.vz, lb = F.lb, M = F.M;
    // лека гравитация (y) и „към дъното“ (препаратът лежи по гръб: свободна повърхност в среза, мениск над него се връща с пружина kz)
    const gdt = F.grav * dt, gbd = F.gb * dt, kzd = F.kz * dt, zg0 = F.zg;
    for (let i = 0; i < n; i++) { lb[i] = labAt(M, px[i], py[i]); vy[i] -= gdt; vz[i] -= gbd + (pz[i] > zg0 ? kzd * (pz[i] - zg0) : 0); qx[i] = px[i] + vx[i] * dt; qy[i] = py[i] + vy[i] * dt; qz[i] = pz[i] + vz[i] * dt; pbfCollide(F, i); }
    pbfGrid(F); pbfWall(F);
    const h = F.h, h2 = h * h, K6 = F.K6, KS = F.KS, nb = F.nb, nn = F.nn, MN = F.MN, lam = F.lam, D = F.dx, J = F.J, wd = F.wd, wn = F.wn, eps = F.eps, kc = F.kc, iWdq = 1 / F.Wdq;
    let err = 0;
    for (let it = 0; it < F.iters; it++) {
      err = 0;
      for (let i = 0; i < n; i++) {
        const xi = qx[i], yi = qy[i], zi = qz[i], base = i * MN, m = nn[i], inv = 1 / (F.rho0 * J[lb[i]]);
        let rho = F.W0, gx = 0, gy = 0, gz = 0, s2 = 0;
        for (let k = 0; k < m; k++) { const j = nb[base + k], ex = xi - qx[j], ey = yi - qy[j], ez = zi - qz[j], r2 = ex * ex + ey * ey + ez * ez; if (r2 >= h2) continue;
          const d = h2 - r2; rho += K6 * d * d * d; const r = Math.sqrt(r2); if (r < 1e-9) continue; const t = h - r, c = -KS * t * t / r * inv; gx += c * ex; gy += c * ey; gz += c * ez; s2 += c * c * r2; }
        // стена и срез (виртуални частици в полупространството)
        const dw = wd[i];
        if (dw < h) { rho += rwAt(F, dw, 0); const c = rwAt(F, dw, 1) * inv; gx += c * wn[3 * i]; gy += c * wn[3 * i + 1]; gz += c * wn[3 * i + 2]; }
        let C = rho * inv - 1; if (C < -F.cneg) C = -F.cneg; err += C > 0 ? C : -C;
        lam[i] = -C / (s2 + gx * gx + gy * gy + gz * gz + eps);
      }
      for (let i = 0; i < n; i++) {
        const xi = qx[i], yi = qy[i], zi = qz[i], base = i * MN, m = nn[i], li = lam[i], inv = 1 / (F.rho0 * J[lb[i]]);
        let ax = 0, ay = 0, az = 0;
        for (let k = 0; k < m; k++) { const j = nb[base + k], ex = xi - qx[j], ey = yi - qy[j], ez = zi - qz[j], r2 = ex * ex + ey * ey + ez * ez; if (r2 >= h2) continue;
          const r = Math.sqrt(r2); if (r < 1e-9) continue; const d = h2 - r2, w = K6 * d * d * d * iWdq, w2 = w * w, sc = -kc * w2 * w2, t = h - r, c = (li + lam[j] + sc) * (-KS * t * t / r) * inv;
          ax += c * ex; ay += c * ey; az += c * ez; }
        const dw = wd[i];
        if (dw < h) { const c = li * rwAt(F, dw, 1) * inv; ax += c * wn[3 * i]; ay += c * wn[3 * i + 1]; az += c * wn[3 * i + 2]; }
        D[3 * i] = ax; D[3 * i + 1] = ay; D[3 * i + 2] = az;
      }
      const lim = 0.3 * F.s0;
      for (let i = 0; i < n; i++) { let ax = D[3 * i], ay = D[3 * i + 1], az = D[3 * i + 2]; const l = Math.sqrt(ax * ax + ay * ay + az * az); if (l > lim) { const k = lim / l; ax *= k; ay *= k; az *= k; }
        qx[i] += ax; qy[i] += ay; qz[i] += az; pbfCollide(F, i); }
    }
    F.err = err / Math.max(n, 1);
    // скорост от позициите, XSPH вискозитет, слабо vorticity confinement
    const idt = 1 / dt;
    for (let i = 0; i < n; i++) { vx[i] = (qx[i] - px[i]) * idt; vy[i] = (qy[i] - py[i]) * idt; vz[i] = (qz[i] - pz[i]) * idt; }
    const O = F.om, iR = 1 / F.rho0; let vmax = 0;
    for (let i = 0; i < n; i++) {
      const xi = qx[i], yi = qy[i], zi = qz[i], base = i * MN, m = nn[i], ux = vx[i], uy = vy[i], uz = vz[i]; let sx = 0, sy = 0, sz = 0, wx = 0, wy = 0, wz = 0;
      for (let k = 0; k < m; k++) { const j = nb[base + k], ex = xi - qx[j], ey = yi - qy[j], ez = zi - qz[j], r2 = ex * ex + ey * ey + ez * ez; if (r2 >= h2) continue;
        const d = h2 - r2, w = K6 * d * d * d * iR, dvx = vx[j] - ux, dvy = vy[j] - uy, dvz = vz[j] - uz; sx += dvx * w; sy += dvy * w; sz += dvz * w;
        if (F.vort) { const r = Math.sqrt(r2); if (r > 1e-9) { const t = h - r, c = -KS * t * t / r * iR, gx = c * ex, gy = c * ey, gz = c * ez; wx += dvy * gz - dvz * gy; wy += dvz * gx - dvx * gz; wz += dvx * gy - dvy * gx; } } }
      D[3 * i] = ux + F.xsph * sx; D[3 * i + 1] = uy + F.xsph * sy; D[3 * i + 2] = uz + F.xsph * sz; O[3 * i] = wx; O[3 * i + 1] = wy; O[3 * i + 2] = wz;
    }
    for (let i = 0; i < n; i++) {
      let ux = D[3 * i], uy = D[3 * i + 1], uz = D[3 * i + 2];
      if (F.vort) {   // η = ∇|ω|, N = η/|η|, f = ε·(N × ω)
        const xi = qx[i], yi = qy[i], zi = qz[i], base = i * MN, m = nn[i]; let ex_ = 0, ey_ = 0, ez_ = 0;
        for (let k = 0; k < m; k++) { const j = nb[base + k], ex = xi - qx[j], ey = yi - qy[j], ez = zi - qz[j], r2 = ex * ex + ey * ey + ez * ez; if (r2 >= h2 || r2 < 1e-18) continue;
          const r = Math.sqrt(r2), t = h - r, c = -KS * t * t / r * iR, wj = Math.sqrt(O[3 * j] * O[3 * j] + O[3 * j + 1] * O[3 * j + 1] + O[3 * j + 2] * O[3 * j + 2]); ex_ += c * ex * wj; ey_ += c * ey * wj; ez_ += c * ez * wj; }
        const l = Math.sqrt(ex_ * ex_ + ey_ * ey_ + ez_ * ez_);
        if (l > 1e-6) { const Nx = ex_ / l, Ny = ey_ / l, Nz = ez_ / l, wx = O[3 * i], wy = O[3 * i + 1], wz = O[3 * i + 2], e = 0.04 * F.s0 * dt * 60; ux += e * (Ny * wz - Nz * wy); uy += e * (Nz * wx - Nx * wz); uz += e * (Nx * wy - Ny * wx); }
      }
      vx[i] = ux; vy[i] = uy; vz[i] = uz; px[i] = qx[i]; py[i] = qy[i]; pz[i] = qz[i];
      const s = ux * ux + uy * uy + uz * uz; if (s > vmax) vmax = s;
    }
    F.vmax = Math.sqrt(vmax);
  }
  function pbfAdd(F, x, y, z, ux, uy, uz, art) {
    if (F.n >= F.NMAX) return -1; const i = F.n++;
    F.px[i] = x; F.py[i] = y; F.pz[i] = z; F.vx[i] = ux; F.vy[i] = uy; F.vz[i] = uz; F.age[i] = 0; F.art[i] = art; F.lb[i] = labAt(F.M, x, y); return i;
  }
  function pbfDel(F, i) {
    const l = --F.n; if (i === l) return;
    F.px[i] = F.px[l]; F.py[i] = F.py[l]; F.pz[i] = F.pz[l]; F.vx[i] = F.vx[l]; F.vy[i] = F.vy[l]; F.vz[i] = F.vz[l]; F.age[i] = F.age[l]; F.art[i] = F.art[l]; F.lb[i] = F.lb[l];
  }
  // начално пълнене: решетка със стъпка s0 (с малко разместване) в мястото за кръв
  function pbfSeed(F, rnd) {
    const M = F.M, s = F.s0, rc = F.rc; F.n = 0;
    for (let x = F.g0[0]; x < F.g0[0] + F.gn[0] * F.h / 2; x += s) for (let y = F.g0[1]; y < F.g0[1] + F.gn[1] * F.h / 2; y += s) {
      if (bil(M.sd, M, x, y) < rc) continue; const lab = labAt(M, x, y); if (!lab) continue; const zf = bil(M.zf, M, x, y);
      for (let z = F.zg - rc - 0.01 * s; z > zf + rc; z -= s) pbfAdd(F, x + (rnd() - 0.5) * 0.1 * s, y + (rnd() - 0.5) * 0.1 * s, z, 0, 0, 0, lab <= 2 ? 1 : 0);
    }
    F.cnt.fill(0); for (let i = 0; i < F.n; i++) F.cnt[F.lb[i]]++;
    for (let c = 1; c <= 4; c++) F.n0[c] = F.cnt[c];
  }
  /*}PBF*/

  // ---------- изпичане на картите от препарата (веднъж, в покой) ----------
  function bakeMaps(ctx, T) {
    const ren = ctx.G.ren, n = KM, zF = new Float32Array(n * n);
    const sc = new T.Scene(), mat = new T.ShaderMaterial({ side: T.DoubleSide,
      vertexShader: "varying float vZ; void main(){ vZ = position.z; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }",
      fragmentShader: "varying float vZ; void main(){ float v = clamp((vZ + 2.0) / 2.5, 0.0, 0.99999); vec4 e = fract(v * vec4(1.0, 255.0, 65025.0, 16581375.0)); e -= e.yzww * vec4(1.0 / 255.0, 1.0 / 255.0, 1.0 / 255.0, 0.0); gl_FragColor = e; }" });
    ctx.items.forEach(o => { if (o.userData.valve) return; const q = new T.Mesh(o.geometry, mat); q.frustumCulled = false; sc.add(q); });
    const cam = new T.OrthographicCamera(KX, KX + KW, KX + KW, KX, 0.1, 40); cam.position.set(0, 0, 10); cam.updateMatrixWorld(true);
    const rt = new T.WebGLRenderTarget(n, n, { type: T.UnsignedByteType, format: T.RGBAFormat, depthBuffer: true, minFilter: T.NearestFilter, magFilter: T.NearestFilter, generateMipmaps: false });
    const old = ren.getRenderTarget(), cc = ren.getClearColor(new T.Color()).getHex(), ca = ren.getClearAlpha(), px = new Uint8Array(n * n * 4);
    try { ren.setRenderTarget(rt); ren.setClearColor(0x000000, 0); ren.clear(true, true, false); ren.render(sc, cam); ren.readRenderTargetPixels(rt, 0, 0, n, n, px); }
    finally { ren.setRenderTarget(old); ren.setClearColor(cc, ca); rt.dispose(); mat.dispose(); }
    let any = 0;
    for (let i = 0; i < n * n; i++) { const v = px[4 * i] / 255 + px[4 * i + 1] / 65025 + px[4 * i + 2] / 16581375 + px[4 * i + 3] / 4228250625; zF[i] = v < 1e-4 ? ZG + 1 : v * 2.5 - 2.0; if (v >= 1e-4) any++; }
    return any > 100 ? zF : null;
  }
  // 1D разстояние (Felzenszwalb & Huttenlocher) за евклидовата трансформация
  function edt1(f, n, d, v, z) {
    let k = 0; v[0] = 0; z[0] = -1e20; z[1] = 1e20;
    for (let q = 1; q < n; q++) { let s = ((f[q] + q * q) - (f[v[k]] + v[k] * v[k])) / (2 * q - 2 * v[k]); while (s <= z[k]) { k--; s = ((f[q] + q * q) - (f[v[k]] + v[k] * v[k])) / (2 * q - 2 * v[k]); } k++; v[k] = q; z[k] = s; z[k + 1] = 1e20; }
    k = 0; for (let q = 0; q < n; q++) { while (z[k + 1] < q) k++; d[q] = (q - v[k]) * (q - v[k]) + f[v[k]]; }
  }
  function edt(mask, n, want) {     // квадрат на разстоянието (клетки) до най-близката клетка с mask === want
    const o = new Float32Array(n * n), f = new Float32Array(n), d = new Float32Array(n), v = new Int32Array(n), z = new Float32Array(n + 1);
    for (let i = 0; i < n * n; i++) o[i] = mask[i] === want ? 0 : 1e10;
    for (let x = 0; x < n; x++) { for (let y = 0; y < n; y++) f[y] = o[y * n + x]; edt1(f, n, d, v, z); for (let y = 0; y < n; y++) o[y * n + x] = d[y]; }
    for (let y = 0; y < n; y++) { for (let x = 0; x < n; x++) f[x] = o[y * n + x]; edt1(f, n, d, v, z); for (let x = 0; x < n; x++) o[y * n + x] = d[x]; }
    return o;
  }
  const pip = (P, x, y) => { let c = false; for (let i = 0, j = P.length - 1; i < P.length; j = i++) { const a = P[i], b = P[j]; if ((a[1] > y) !== (b[1] > y) && x < (b[0] - a[0]) * (y - a[1]) / (b[1] - a[1]) + a[0]) c = !c; } return c; };
  function buildMaps(zRaw, room) {
    const n = KM, zf = new Float32Array(n * n), lab = new Uint8Array(n * n), inm = new Uint8Array(n * n);
    // дъно: max-филтър 3×3 (трабекулите не са капани за частици), после изглаждане 3×3
    const zm = new Float32Array(n * n);
    for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) { let m = -1e9; for (let b = -1; b <= 1; b++) for (let a = -1; a <= 1; a++) { const x = Math.min(n - 1, Math.max(0, i + a)), y = Math.min(n - 1, Math.max(0, j + b)); m = Math.max(m, zRaw[y * n + x]); } zm[j * n + i] = m; }
    for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) { let s = 0; for (let b = -1; b <= 1; b++) for (let a = -1; a <= 1; a++) { const x = Math.min(n - 1, Math.max(0, i + a)), y = Math.min(n - 1, Math.max(0, j + b)); s += zm[y * n + x]; } zf[j * n + i] = Math.min(s / 9, ZG + 1); }
    for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) {
      const x = KX + (i + 0.5) * KC, y = KX + (j + 0.5) * KC, k = j * n + i;
      for (let c = 1; c <= 4; c++) if (pip(CH[CHK[c]], x, y)) { lab[k] = c; break; }
      inm[k] = lab[k] && ZL - zf[k] > room ? 1 : 0;
    }
    const dIn = edt(inm, n, 1), dOut = edt(inm, n, 0), sd = new Float32Array(n * n), gx = new Float32Array(n * n), gy = new Float32Array(n * n);
    for (let i = 0; i < n * n; i++) sd[i] = (inm[i] ? Math.sqrt(dOut[i]) - 0.5 : 0.5 - Math.sqrt(dIn[i])) * KC;
    for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) { const k = j * n + i, a = Math.max(0, i - 1), b = Math.min(n - 1, i + 1), c = Math.max(0, j - 1), d = Math.min(n - 1, j + 1);
      gx[k] = (sd[j * n + b] - sd[j * n + a]) / ((b - a) * KC); gy[k] = (sd[d * n + i] - sd[c * n + i]) / ((d - c) * KC); }
    // етикетът извън мястото — по най-близката кухина (за J на частица до стената)
    return { n, x0: KX, c: KC, sd, gx, gy, zf, lab, zg: ZL };
  }
  // най-близката точка в мястото за кръв в кухина c (за входовете/изходите), с поне r място
  function fitPort(M, xy, c, r) {
    if (labAt(M, xy[0], xy[1]) === c && bil(M.sd, M, xy[0], xy[1]) > r) return xy.slice();
    let best = null, bd = 1e9;
    for (let j = 0; j < M.n; j++) for (let i = 0; i < M.n; i++) { const k = j * M.n + i; if (M.lab[k] !== c || M.sd[k] < r) continue;
      const x = M.x0 + (i + 0.5) * M.c, y = M.x0 + (j + 0.5) * M.c, d = Math.hypot(x - xy[0], y - xy[1]); if (d < bd) { bd = d; best = [x, y]; } }
    return best || xy.slice();
  }

  // ---------- деформация на точка (покой → сцена) — същото като DEF_GLSL за тъкан без платна (dv.x = 0) ----------
  const DCT = Math.cos(200 * Math.PI / 180), DST = Math.sin(200 * Math.PI / 180);
  function ventW(U, x, y, z, A, ax, Lv, ks, tw, o) {
    const qx = x - A.x, qy = y - A.y, qz = z - A.z, a = qx * ax.x + qy * ax.y + qz * ax.z, u = a / Lv;
    if (u <= 0) { o[0] = x; o[1] = y; o[2] = z; return; }
    let rx = qx - ax.x * a, ry = qy - ax.y * a, rz = qz - ax.z * a; const r = Math.sqrt(rx * rx + ry * ry + rz * rz), rc = Rc(Math.min(u, 1.15)) * ks, sR = U.uSR.value;
    let kr = 1; if (rc > 0 && r > 1e-6) kr = r <= rc ? sR : Math.sqrt(Math.max(r * r - rc * rc * (1 - sR * sR), 0)) / r;
    const g = u <= 1 ? u : 1 - sm((u - 1) * Lv / 1.2), al = tw * (0.45 - Math.min(u, 1)) * (1 - sm((u - 1) / 0.3));
    rx *= kr; ry *= kr; rz *= kr;
    const ca = Math.cos(al), sa = Math.sin(al), cx = ax.y * rz - ax.z * ry, cy = ax.z * rx - ax.x * rz, cz = ax.x * ry - ax.y * rx;
    const aa = a - Lv * (1 - U.uSL.value) * g;
    o[0] = A.x + ax.x * aa + rx * ca + cx * sa; o[1] = A.y + ax.y * aa + ry * ca + cy * sa; o[2] = A.z + ax.z * aa + rz * ca + cz * sa;
  }
  function defW(ctx, x, y, z, out, k) {
    const U = ctx.U, s = PX.s, mx = (DCT * x + DST * y) / s + PX.C0[0], my = (-DST * x + DCT * y) / s + PX.C0[1];
    const wRV = sm2(0.04, 0.17, mx), wLA = (1 - sm2(-0.42, -0.3, my)) * (1 - sm2(0.0, 0.12, mx)), wRA = (1 - sm2(-0.4, -0.28, my)) * sm2(0.05, 0.17, mx);
    const K = U.uKla.value, Lc = U.uLc.value, Rr = U.uRc.value, t1 = ctx.dw1, t2 = ctx.dw2;
    const px = x + ((x - Lc.x) * wLA + (x - Rr.x) * wRA) * K, py = y + ((y - Lc.y) * wLA + (y - Rr.y) * wRA) * K, pz = z + ((z - Lc.z) * wLA + (z - Rr.z) * wRA) * K;
    ventW(U, px, py, pz, U.uA.value, U.uAx.value, U.uLv.value, 1.0, U.uTw.value, t1);
    if (wRV > 0) ventW(U, px, py, pz, U.uRA.value, U.uRx.value, U.uLr.value, 0.8, 0.0, t2); else { t2[0] = t1[0]; t2[1] = t1[1]; t2[2] = t1[2]; }
    out[k] = t1[0] + (t2[0] - t1[0]) * wRV; out[k + 1] = t1[1] + (t2[1] - t1[1]) * wRV; out[k + 2] = t1[2] + (t2[2] - t1[2]) * wRV;
  }

  // ---------- screen-space шейдъри ----------
  const SS_PT_VS = `attribute vec3 aC; uniform float uR, uPx; varying float vZ; varying vec3 vC;
void main(){ vec4 mv = modelViewMatrix * vec4(position, 1.0); vZ = mv.z; vC = aC; gl_Position = projectionMatrix * mv; gl_PointSize = max(2.0 * uR * uPx / -mv.z, 1.0); }`;
  // дълбочина на предната повърхност на сферата; зад препарата — отпада
  const SS_DEP_FS = `uniform sampler2D tO; uniform vec2 uRes; uniform float uR, uRz, uZ0, uP22, uP32; varying float vZ; varying vec3 vC;
void main(){ vec2 d = gl_PointCoord * 2.0 - 1.0; float r2 = dot(d, d); if (r2 > 1.0) discard;
  float z = vZ + uRz * (sqrt(1.0 - r2) + 1.1 * vC.z); vec4 o = texture2D(tO, gl_FragCoord.xy / uRes); if (o.a > 0.5 && z < o.r / o.a - uZ0) discard;   // бързите частици повдигат повърхността (струя = набъбване)
  gl_FragColor = vec4(z + uZ0, 0.0, 0.0, 1.0);
#ifdef FD
  gl_FragDepthEXT = 0.5 + 0.5 * (uP22 * z + uP32) / -z;
#endif
}`;
  // дебелина (адитивно): R — път през сферата, G — артериална (ляво сърце) част, B — „прясна“ (току-що влязла) част
  const SS_TH_FS = `uniform sampler2D tO; uniform vec2 uRes; uniform float uR, uRz, uZ0, uTk; varying float vZ; varying vec3 vC;
void main(){ vec2 d = gl_PointCoord * 2.0 - 1.0; float r2 = dot(d, d); if (r2 > 1.0) discard;
  float s = sqrt(1.0 - r2), z = vZ + uRz * s; vec4 o = texture2D(tO, gl_FragCoord.xy / uRes); if (o.a > 0.5 && z < o.r / o.a - uZ0) discard;
  float t = 2.0 * uRz * s * uTk; gl_FragColor = vec4(t, t * vC.x, t * vC.y, 1.0); }`;
  // закриване: дълбочината на деформирания препарат (същият DEF_GLSL)
  const SS_OCC_VS = DEF_GLSL + "\nuniform float uZ0; varying float vZo; void main(){ vec3 q = defP(position); vec4 mv = modelViewMatrix * vec4(q, 1.0); vZo = mv.z + uZ0; gl_Position = projectionMatrix * mv; }";
  const SS_OCC_FS = "varying float vZo; void main(){ gl_FragColor = vec4(vZo, 0.0, 0.0, 1.0); }";
  // двустранно (bilateral) изглаждане на дълбочината по посока uDir; радиус ∝ проекцията на частицата
  const SS_BLUR_FS = `uniform sampler2D tD; uniform vec2 uDR, uDir; uniform float uR, uPx, uZ0, uSr;
void main(){ vec2 uv = gl_FragCoord.xy / uDR; vec4 c = texture2D(tD, uv); if (c.a < 0.5) { gl_FragColor = vec4(0.0); return; }
  float z0 = c.r / c.a, rad = clamp(2.4 * uR * uPx / max(uZ0 - z0, 0.05), 1.0, float(MAXR)), sg = max(0.5 * rad, 0.7), s = z0, w = 1.0;
  for (int i = 1; i <= MAXR; i++) { float fi = float(i); if (fi > rad) break; float ws = exp(-fi * fi / (2.0 * sg * sg));
    vec4 a = texture2D(tD, uv + uDir * fi / uDR), b = texture2D(tD, uv - uDir * fi / uDR);
    // narrow-range (Truong & Yuksel 2018): далеч зад — пропуска се, иначе се приближава до ±uSr
    if (a.a > 0.5) { float dd = a.r / a.a - z0; if (dd > -3.0 * uSr) { s += (z0 + clamp(dd, -uSr, uSr)) * ws; w += ws; } }
    if (b.a > 0.5) { float dd = b.r / b.a - z0; if (dd > -3.0 * uSr) { s += (z0 + clamp(dd, -uSr, uSr)) * ws; w += ws; } } }
  gl_FragColor = vec4(s / w, 0.0, 0.0, 1.0); }`;
  // композиция: нормали от изгладената дълбочина, Beer–Lambert по дебелината, Френел с отражение от средата, отблясък
  const SS_COMP_FS = `uniform sampler2D tD, tT, tO; uniform vec2 uRes, uDR; uniform float uZ0, uP00, uP11, uEnv, uSa, uSc, uFk; uniform mat3 uVinv;
uniform vec3 uA0, uA1, uV0, uV1, uFr; uniform sampler2D envMap;
#include <cube_uv_reflection_fragment>
vec3 vpos(vec2 uv, float z){ vec2 q = uv * 2.0 - 1.0; return vec3(q.x * -z / uP00, q.y * -z / uP11, z); }
float dz(vec2 uv){ vec4 d = texture2D(tD, uv); return d.a > 0.5 ? d.r / d.a - uZ0 : 1e6; }
void main(){
  vec2 uv = gl_FragCoord.xy / uRes; vec4 c = texture2D(tD, uv); if (c.a < 0.5) discard;
  float z = c.r / c.a - uZ0; vec3 P = vpos(uv, z); vec2 e = 1.0 / uDR;
  float zr = dz(uv + vec2(e.x, 0.0)), zl = dz(uv - vec2(e.x, 0.0)), zu = dz(uv + vec2(0.0, e.y)), zd = dz(uv - vec2(0.0, e.y));
  vec3 ddx = abs(zr - z) < abs(z - zl) ? vpos(uv + vec2(e.x, 0.0), zr) - P : P - vpos(uv - vec2(e.x, 0.0), zl);
  vec3 ddy = abs(zu - z) < abs(z - zd) ? vpos(uv + vec2(0.0, e.y), zu) - P : P - vpos(uv - vec2(0.0, e.y), zd);
  if (zr > 1e5 && zl > 1e5) ddx = vec3(1.0, 0.0, 0.0); if (zu > 1e5 && zd > 1e5) ddy = vec3(0.0, 1.0, 0.0);
  vec3 N = normalize(cross(ddx, ddy)); if (N.z < 0.0) N = -N;
  vec4 th = texture2D(tT, uv); float t = th.r, ar = clamp(th.g / max(t, 1e-4), 0.0, 1.0), fr = clamp(th.b / max(t, 1e-4), 0.0, 1.0);
  vec4 o = texture2D(tO, uv); if (o.a > 0.5) t = min(t, max(z - (o.r / o.a - uZ0), 0.0) + 0.012);
  // Beer–Lambert: тънкият слой е по-светъл и пропуска, дебелият — тъмен и непрозрачен; артериална (ляво) / венозна (дясно)
  float Tc = exp(-uSc * t); vec3 body = mix(mix(uV1, uA1, ar), mix(uV0, uA0, ar), Tc); body = mix(body, uFr, uFk * fr);
  vec3 V = normalize(-P); float nv = clamp(dot(N, V), 0.0, 1.0), F = min(0.028 + 0.972 * pow(1.0 - nv, 5.0), 0.25);
  vec3 Nw = normalize(uVinv * N), Rw = normalize(uVinv * reflect(-V, N)), envS, envD;
#ifdef ENVMAP_TYPE_CUBE_UV
  if (uEnv > 0.5) { envS = textureCubeUV(envMap, Rw, 0.16).rgb; envD = textureCubeUV(envMap, Nw, 1.0).rgb; } else
#endif
  { envS = vec3(mix(0.06, 0.75, smoothstep(-0.3, 0.9, Rw.y))); envD = vec3(0.45 + 0.2 * Nw.y); }
  vec3 L = normalize(vec3(-0.35, 0.65, 0.68));
  float dif = 0.3 + 0.7 * max(dot(N, L), 0.0);
  // отражение от средата: тонирано тъмночервено (кръвта поглъща), без точкови отблясъци от директните светлини
  vec3 col = body * (0.5 * envD + 0.6 * dif) * (1.0 - F) + F * min(envS, vec3(1.2)) * vec3(0.75, 0.42, 0.42);
  gl_FragColor = vec4(col, 1.0 - exp(-uSa * t));
  #include <tonemapping_fragment>
  #include <encodings_fragment>
}`;
  // резервен вид (без float цели): сферични спрайтове, осветени, непрозрачни
  const SS_FB_FS = `uniform vec3 uA0, uV0; varying vec3 vC;
void main(){ vec2 d = gl_PointCoord * 2.0 - 1.0; float r2 = dot(d, d); if (r2 > 1.0) discard; vec3 n = vec3(d.x, -d.y, sqrt(1.0 - r2));
  vec3 b = mix(uV0, uA0, vC.x); float l = 0.35 + 0.65 * max(dot(n, normalize(vec3(-0.4, 0.6, 0.7))), 0.0); gl_FragColor = vec4(b * l + pow(max(n.z, 0.0), 40.0) * 0.15, 1.0);
  #include <tonemapping_fragment>
  #include <encodings_fragment>
}`;

  // ---------- изграждане на течността (след препарата) ----------
  function buildFluid(ctx, T) {
    const low = ctx.low, REAL = isReal(), zRaw = bakeMaps(ctx, T);
    if (!zRaw) { console.warn("cardio-3d: няма карта на кухините"); return; }
    const NP = Math.round((low ? 2500 : 6000) * (REAL ? 1 : 0.7));
    // мястото за кръв: поне 1,2·s0 между дъното и среза (s0 — от първа оценка на обема)
    let sd = 1; const rnd = () => { sd = (sd * 16807) % 2147483647; return (sd - 1) / 2147483646; };
    let M = buildMaps(zRaw, 0.05), F = pbfNew(M, NP, 1, low); M = buildMaps(zRaw, 1.2 * F.s0);
    // s0 така, че решетката в мястото за кръв да даде ≈ NP частици (стените отнемат половин слой)
    let s0 = F.s0; for (let k = 0; k < 5; k++) { F = pbfNew(M, NP, Math.round(NP * 1.9), low, s0); F.rnd = rnd; pbfSeed(F, rnd); if (Math.abs(F.n - NP) < 0.04 * NP) break; s0 *= Math.cbrt(F.n / NP); }
    if (!REAL) F.iters = 2;
    ctx.fl = F; F.ok = F.n > 50; F.frame = 0; F.acc = new Float32Array(8); F.reV = 0; F.ri = 0;
    // κ (частици на mL по модела): камерите в покой = 120 mL (V при недеформиран препарат); предсърдията следват със същото κ
    F.kap = [F.n0[1] / 120, F.n0[3] / 120];
    F.volML = F.vol * CMU * CMU * CMU; F.vpML = F.volML / F.n;    // обем на частица в препарата (половин кухина), mL
    // входове/изходи — в мястото за кръв на своята кухина
    F.pv = PORT.pv.map(p => fitPort(M, p, 2, 1.5 * F.rc)); F.cv = PORT.cv.map(p => fitPort(M, p, 4, 1.5 * F.rc));
    F.lvot = fitPort(M, PORT.lvot, 1, 1.5 * F.rc); F.rvot = fitPort(M, PORT.rvot, 3, 1.5 * F.rc);
    // върховете на платната в покой (от мрежата) → сегменти; при липса — точката на коаптация
    F.tip = [0, 1, 2, 3].map(k => ctx.tipR && ctx.tipR[k] ? ctx.tipR[k] : null);
    for (let v = 0; v < 2; v++) { const H0 = LMA.hinge[2 * v], H1 = LMA.hinge[2 * v + 1], ap = v ? ctx.RA : ctx.A, ax = H1[0] - H0[0], ay = H1[1] - H0[1], aw = Math.hypot(ax, ay);
      let nx = -ay / aw, ny = ax / aw; const mx = (H0[0] + H1[0]) / 2, my = (H0[1] + H1[1]) / 2; if (nx * (ap.x - mx) + ny * (ap.y - my) < 0) { nx = -nx; ny = -ny; }
      const c = [H0[0] + ax * 0.5 + nx * 0.18 * aw, H0[1] + ay * 0.5 + ny * 0.18 * aw];
      if (!F.tip[2 * v]) F.tip[2 * v] = c.slice(); if (!F.tip[2 * v + 1]) F.tip[2 * v + 1] = c.slice();
      (F.vn || (F.vn = []))[v] = [nx, ny]; }
    F.gs = new Float32Array(16);  // текущи върхове: [mvL, mvS, tvS, tvL] × (x, y)
    buildSSF(ctx, T, F);
  }
  function buildSSF(ctx, T, F) {
    const ren = ctx.G.ren, gl = ren.getContext(), X = ren.extensions, W2 = ren.capabilities.isWebGL2, low = ctx.low, REAL = isReal();
    if (W2) X.has("EXT_color_buffer_float") && X.get("EXT_color_buffer_float"); else ["OES_texture_half_float", "OES_texture_float", "EXT_color_buffer_half_float", "WEBGL_color_buffer_float", "OES_texture_half_float_linear", "OES_texture_float_linear"].forEach(e => X.has(e) && X.get(e));
    const opt = (ty, lin) => ({ type: ty, format: T.RGBAFormat, minFilter: lin ? T.LinearFilter : T.NearestFilter, magFilter: lin ? T.LinearFilter : T.NearestFilter, depthBuffer: false, stencilBuffer: false, generateMipmaps: false });
    const test = ty => { if (W2 ? !X.has("EXT_color_buffer_float") : ty === T.HalfFloatType ? !X.has("OES_texture_half_float") : !X.has("OES_texture_float")) return false;
      const rt = new T.WebGLRenderTarget(4, 4, opt(ty, false)), old = ren.getRenderTarget(); let ok = false;
      try { ren.setRenderTarget(rt); ok = gl.checkFramebufferStatus(gl.FRAMEBUFFER) === gl.FRAMEBUFFER_COMPLETE; } catch (e) { ok = false; }
      ren.setRenderTarget(old); rt.dispose(); return ok; };
    const fl32 = test(T.FloatType), hf = test(T.HalfFloatType), linF = W2 ? X.has("OES_texture_float_linear") : X.has("OES_texture_float_linear");
    const tyD = fl32 ? T.FloatType : hf ? T.HalfFloatType : 0, linD = tyD === T.HalfFloatType || linF, tyT = hf ? T.HalfFloatType : fl32 ? T.FloatType : 0;
    const NMAX = F.NMAX, pos = new Float32Array(NMAX * 3), col = new Float32Array(NMAX * 3), geo = new T.BufferGeometry();
    geo.setAttribute("position", new T.BufferAttribute(pos, 3).setUsage(T.DynamicDrawUsage)); geo.setAttribute("aC", new T.BufferAttribute(col, 3).setUsage(T.DynamicDrawUsage)); geo.setDrawRange(0, 0);
    const S = F.ss = { geo, pos, col, rR: 1.3 * F.s0, rZ: 0.5 * F.s0, ok: false, v2: new T.Vector2(), w: 0, h: 0 };
    ctx.dw1 = [0, 0, 0]; ctx.dw2 = [0, 0, 0];
    const cA0 = LIN(T, "#6a1015"), cA1 = LIN(T, "#3a070a"), cV0 = LIN(T, "#4a0c10"), cV1 = LIN(T, "#22050a"), cFr = LIN(T, "#8a1a1e");
    if (!tyD || !tyT) {    // резервен вид: сферични спрайтове направо в сцената
      const m = new T.ShaderMaterial({ vertexShader: SS_PT_VS, fragmentShader: SS_FB_FS, uniforms: { uR: { value: S.rR }, uPx: { value: 400 }, uA0: { value: cA0 }, uV0: { value: cV0 } } });
      const p = new T.Points(geo, m); p.frustumCulled = false; p.onBeforeRender = (r, sc, cam) => { m.uniforms.uPx.value = cam.projectionMatrix.elements[5] * r.getDrawingBufferSize(S.v2).y / 2; };
      ctx.G.scene.add(p); S.fb = p; S.ok = true; return;
    }
    const U = ctx.U, MAXR = low ? 12 : 22;
    S.occ = new T.WebGLRenderTarget(4, 4, Object.assign(opt(tyD, linD), { depthBuffer: true }));
    S.dA = new T.WebGLRenderTarget(4, 4, Object.assign(opt(tyD, linD), { depthBuffer: true })); S.dB = new T.WebGLRenderTarget(4, 4, opt(tyD, linD));
    S.th = new T.WebGLRenderTarget(4, 4, opt(tyT, true));
    const uZ0 = { value: 6 }, uR = { value: S.rR }, uRz = { value: S.rZ }, FD = W2 || X.has("EXT_frag_depth");
    S.uZ0 = uZ0;
    S.occM = new T.ShaderMaterial({ vertexShader: SS_OCC_VS, fragmentShader: SS_OCC_FS, side: T.DoubleSide, uniforms: Object.assign({}, U, { uZ0 }) });
    S.occSc = new T.Scene(); ctx.items.forEach(o => { if (o.userData.valve) return; const q = new T.Mesh(o.geometry, S.occM); q.frustumCulled = false; S.occSc.add(q); });
    S.depM = new T.ShaderMaterial({ vertexShader: SS_PT_VS, fragmentShader: SS_DEP_FS, defines: FD ? { FD: 1 } : {}, extensions: { fragDepth: !!FD },
      uniforms: { tO: { value: S.occ.texture }, uRes: { value: new T.Vector2() }, uR, uRz, uPx: { value: 1 }, uZ0, uP22: { value: 0 }, uP32: { value: 0 } } });
    S.thM = new T.ShaderMaterial({ vertexShader: SS_PT_VS, fragmentShader: SS_TH_FS, depthTest: false, depthWrite: false, blending: T.CustomBlending, blendEquation: T.AddEquation, blendSrc: T.OneFactor, blendDst: T.OneFactor,
      uniforms: { tO: { value: S.occ.texture }, uRes: { value: new T.Vector2() }, uR, uRz, uPx: { value: 1 }, uZ0, uTk: { value: Math.min(1, F.s0 * F.s0 * F.s0 / (4.19 * S.rR * S.rR * S.rZ)) } } });
    S.dP = new T.Points(geo, S.depM); S.dP.frustumCulled = false; S.ptSc = new T.Scene(); S.ptSc.add(S.dP);
    S.tP = new T.Points(geo, S.thM); S.tP.frustumCulled = false; S.thSc = new T.Scene(); S.thSc.add(S.tP);
    S.blM = new T.ShaderMaterial({ vertexShader: "void main(){ gl_Position = vec4(position.xy, 0.0, 1.0); }", fragmentShader: SS_BLUR_FS, defines: { MAXR }, depthTest: false, depthWrite: false,
      uniforms: { tD: { value: null }, uDR: { value: new T.Vector2() }, uDir: { value: new T.Vector2(1, 0) }, uR, uPx: { value: 1 }, uZ0, uSr: { value: 2.0 * F.s0 } } });
    S.qSc = new T.Scene(); S.quad = new T.Mesh(new T.PlaneGeometry(2, 2), S.blM); S.quad.frustumCulled = false; S.qSc.add(S.quad); S.qCam = new T.OrthographicCamera(-1, 1, 1, -1, 0, 1);
    S.blur = REAL ? (low ? 2 : 3) : 1;
    S.coM = new T.ShaderMaterial({ vertexShader: "void main(){ gl_Position = vec4(position.xy, 0.0, 1.0); }", fragmentShader: SS_COMP_FS, transparent: true, depthTest: false, depthWrite: false,
      defines: { ENVMAP_TYPE_CUBE_UV: 1, envMapTexelToLinear: "RGBEToLinear" },
      uniforms: { tD: { value: S.dA.texture }, tT: { value: S.th.texture }, tO: { value: S.occ.texture }, uRes: { value: new T.Vector2() }, uDR: { value: new T.Vector2() }, uZ0, uP00: { value: 1 }, uP11: { value: 1 },
        uEnv: { value: 0 }, uSa: { value: 16 }, uSc: { value: 6 }, uFk: { value: 0.25 }, uVinv: { value: new T.Matrix3() }, envMap: { value: null },
        uA0: { value: cA0 }, uA1: { value: cA1 }, uV0: { value: cV0 }, uV1: { value: cV1 }, uFr: { value: cFr } } });
    const cm = new T.Mesh(new T.PlaneGeometry(2, 2), S.coM); cm.frustumCulled = false; cm.renderOrder = 10; S.cm = cm;
    cm.onBeforeRender = (r, sc, cam) => { try { ssPasses(ctx, F, r, sc, cam); } catch (e) { if (!S.err) { S.err = 1; console.warn("cardio-3d: ssf", e && e.message); } } };
    ctx.G.scene.add(cm); S.ok = true;
  }
  // проходи преди композицията (вътре в render на сцената — като Reflector)
  function ssPasses(ctx, F, ren, sc, cam) {
    const S = F.ss, T = THREE; if (!F.n) { S.coM.visible = false; return; }
    const sz = ren.getDrawingBufferSize(S.v2), k = ctx.low ? 0.5 : 1, w = Math.max(4, Math.floor(sz.x * k)), h = Math.max(4, Math.floor(sz.y * k));
    if (w !== S.w || h !== S.h) { S.w = w; S.h = h; S.occ.setSize(w, h); S.dA.setSize(w, h); S.dB.setSize(w, h); S.th.setSize(Math.max(4, w >> 1), Math.max(4, h >> 1)); }
    const P = cam.projectionMatrix.elements, ze = cam.matrixWorldInverse.elements, z0 = -ze[14];      // дълбочина на началото на сцената
    S.uZ0.value = z0; const pxk = P[5] * h / 2;
    const old = ren.getRenderTarget(), cc = ren.getClearColor(ctx.ssc || (ctx.ssc = new T.Color())).getHex(), ca = ren.getClearAlpha(), ac = ren.autoClear;
    ren.autoClear = false; ren.setClearColor(0x000000, 0);
    // 1. препаратът (закриване)
    ren.setRenderTarget(S.occ); ren.clear(true, true, false); ren.render(S.occSc, cam);
    // 2. дълбочина на частиците
    const du = S.depM.uniforms; du.uRes.value.set(w, h); du.uPx.value = pxk; du.uP22.value = P[10]; du.uP32.value = P[14];
    ren.setRenderTarget(S.dA); ren.clear(true, true, false); ren.render(S.ptSc, cam);
    // 3. дебелина (половин резолюция)
    const tu = S.thM.uniforms; tu.uRes.value.set(S.th.width, S.th.height); tu.uPx.value = P[5] * S.th.height / 2;
    ren.setRenderTarget(S.th); ren.clear(true, false, false); ren.render(S.thSc, cam);
    // 4. изглаждане (H, V) × S.blur
    const bu = S.blM.uniforms; bu.uDR.value.set(w, h); bu.uPx.value = pxk;
    for (let i = 0; i < S.blur; i++) {
      bu.tD.value = S.dA.texture; bu.uDir.value.set(1, 0); ren.setRenderTarget(S.dB); ren.render(S.qSc, S.qCam);
      bu.tD.value = S.dB.texture; bu.uDir.value.set(0, 1); ren.setRenderTarget(S.dA); ren.render(S.qSc, S.qCam);
    }
    ren.setRenderTarget(old); ren.setClearColor(cc, ca); ren.autoClear = ac;
    // композиция
    const cu = S.coM.uniforms; cu.uRes.value.copy(ren.getDrawingBufferSize(S.v2)); cu.uDR.value.set(w, h); cu.uP00.value = P[0]; cu.uP11.value = P[5];
    cu.uVinv.value.setFromMatrix4(cam.matrixWorld);
    const env = isReal() && sc.environment && sc.environment.encoding === T.RGBEEncoding ? sc.environment : null; cu.envMap.value = env; cu.uEnv.value = env ? 1 : 0;
  }

  // ---------- платна (сегменти в покой) по ъглите от шейдъра; процеп по модела ----------
  function gates(ctx, F, S) {
    const U = ctx.U, a = U.uAng.value, wv = U.uWv.value * 0.5, G = F.gate, gs = F.gs, th = 0.035, p = S.p || {};
    let ng = 0; const seg = (ax, ay, bx, by, t) => { const o = 5 * ng++; G[o] = ax; G[o + 1] = ay; G[o + 2] = bx; G[o + 3] = by; G[o + 4] = t; };
    for (let v = 0; v < 2; v++) {
      for (let s = 0; s < 2; s++) { const id = 2 * v + s, H = LMA.hinge[id], tp = F.tip[id], ang = a[id] + wv, c = Math.cos(ang), sn = Math.sin(ang), dx = tp[0] - H[0], dy = tp[1] - H[1];
        gs[2 * id] = H[0] + c * dx - sn * dy; gs[2 * id + 1] = H[1] + sn * dx + c * dy; seg(H[0], H[1], gs[2 * id], gs[2 * id + 1], th); }
      // затворена клапа: уплътнение между върховете; при МР/MVP — с регургитантен процеп в средата
      const om = clamp(ctx.om, 0, 1.2), x0 = gs[4 * v], y0 = gs[4 * v + 1], x1 = gs[4 * v + 2], y1 = gs[4 * v + 3], L = Math.hypot(x1 - x0, y1 - y0) || 1e-6;
      if (om < 0.12) {
        let hw = 0; if (v === 0) { const leaky = num(p.Rmr, 1e9) < 1e3 || ctx.pro > 0.5; if (leaky) { const A = num(p.Rmr, 1e9) < 1e3 ? ctx.orf.mr : clamp(0.4 * Math.sqrt(0.4 / Math.max(num(p.Vmvp, 3), 0.05)), 0.05, 1);
          const dd = Math.max(0.15, ZG - bil(F.M.zf, F.M, (x0 + x1) / 2, (y0 + y1) / 2)); hw = clamp(A / 2 / (dd * CMU * CMU) / 2, 0.6 * F.s0, 0.45 * L); } }
        if (hw <= 0) seg(x0, y0, x1, y1, th);
        else { const mx = (x0 + x1) / 2, my = (y0 + y1) / 2, ux = (x1 - x0) / L, uy = (y1 - y0) / L; seg(x0, y0, mx - ux * hw, my - uy * hw, th); seg(mx + ux * hw, my + uy * hw, x1, y1, th); }
        (F.hole || (F.hole = [0, 0]))[v] = hw;
      } else (F.hole || (F.hole = [0, 0]))[v] = 0;
    }
    F.ng = ng;
  }
  // струя през отвор: частиците в отвора получават скорост v_t по нормалата n (v_t = поток / площ на процепа в препарата)
  function drive(F, cx, cy, nx, ny, rad, vt, k) {
    const n = F.n, r2 = rad * rad;
    for (let i = 0; i < n; i++) { const dx = F.px[i] - cx, dy = F.py[i] - cy; if (dx * dx + dy * dy > r2) continue;
      const vn = F.vx[i] * nx + F.vy[i] * ny; if (vn < vt) { const d = (vt - vn) * k; F.vx[i] += nx * d; F.vy[i] += ny * d; } }
  }
  function spawnAt(F, xy, r, art, vin, nz) {
    const M = F.M, rnd = F.rnd;
    for (let t = 0; t < 6; t++) { const a = rnd() * 6.2832, q = Math.sqrt(rnd()) * r, x = xy[0] + Math.cos(a) * q, y = xy[1] + Math.sin(a) * q;
      if (bil(M.sd, M, x, y) < F.rc) continue; const zf = bil(M.zf, M, x, y) + F.rc, z = zf + (F.zg - F.rc - zf) * (nz ? 0.1 * rnd() : rnd());
      return pbfAdd(F, x, y, z, (rnd() - 0.5) * vin * 0.3, (rnd() - 0.5) * vin * 0.3, nz ? vin : 0, art); }
    return -1;
  }
  function sinkAt(F, xy, r, lab, k) {
    let m = 0; const n = F.n, r2 = r * r, st = (F.ri = (F.ri + 7919) % Math.max(n, 1));
    for (let q = 0; q < n && m < k; q++) { const i = (st + q) % F.n; if (i >= F.n) continue; if (F.lb[i] !== lab) continue; const dx = F.px[i] - xy[0], dy = F.py[i] - xy[1]; if (dx * dx + dy * dy > r2) continue; pbfDel(F, i); m++; }
    return m;
  }
  // брой в кухините → поправка на дрейфа (при скок във времето — изцяло, иначе бавно)
  function recount(F) { F.cnt.fill(0); for (let i = 0; i < F.n; i++) { const l = F.lb[i] = labAt(F.M, F.px[i], F.py[i]); F.cnt[l]++; } }
  function fixCounts(F, frac) {
    recount(F);
    for (let c = 1; c <= 4; c++) {
      const d = Math.round((F.tgt[c] - F.cnt[c]) * frac); if (!d) continue;
      if (d < 0) { let m = -d; for (let q = 0; q < F.n && m > 0; q++) { const i = (F.ri = (F.ri + 104729) % F.n); if (F.lb[i] === c) { pbfDel(F, i); m--; } } }
      else for (let m = 0, t = 0; m < d && t < 20 * d; t++) { const i = Math.floor(F.rnd() * F.n); if (F.lb[i] !== c) continue; const s = F.s0 * 0.35;
        if (pbfAdd(F, F.px[i] + (F.rnd() - 0.5) * s, F.py[i] + (F.rnd() - 0.5) * s, F.pz[i] + (F.rnd() - 0.5) * s, F.vx[i], F.vy[i], F.vz[i], F.art[i]) >= 0) { F.age[F.n - 1] = F.age[i]; m++; } }
    }
    recount(F);
  }
  function stepFluid(ctx, S) {
    const F = ctx.fl; if (!F || !F.ok || !ctx.U) return;
    const t0 = performance.now(), p = S.p || {};
    orifices(ctx, S);
    // цели: брой = κ·V (камерите); предсърдията — n0 + κ·(V − 50); J = цел / брой в покой
    const kL = F.kap[0], kR = F.kap[1], Vl = clamp(num(S.V_lv, 120), 5, 400), Va = clamp(num(S.V_la, 50), 5, 400);
    F.tgt[1] = kL * Vl; F.tgt[2] = Math.max(0.3 * F.n0[2], F.n0[2] + kL * (Va - 50)); F.tgt[3] = kR * Vl; F.tgt[4] = Math.max(0.3 * F.n0[4], F.n0[4] + kR * (Va - 50));
    for (let c = 1; c <= 4; c++) F.J[c] = clamp(F.tgt[c] / Math.max(F.n0[c], 1), 0.25, 2.5);
    gates(ctx, F, S);
    if (ctx.snap || !F.frame) { fixCounts(F, 1); ctx.snap = false; }
    F.frame++;
    const dt = clamp(ctx.simDt || 0, 0, 0.012);
    if (dt > 0) {
      const A = F.acc, Qpv = Math.max(0, num(S.Q_pv, 0)), Qav = num(S.Q_av, 0), Qmv = num(S.Q_mv, 0), vin = 0.45 / 0.037 * clamp(Qpv / 90, 0.3, 2);
      // источници: бел. вени → ЛП (артериална), кухи вени → ДП (венозна; венозният връщане ≈ Q_pv)
      A[0] += kL * Qpv * dt; while (A[0] >= 1) { A[0] -= 1; spawnAt(F, F.pv[Math.floor(F.rnd() * F.pv.length)], PORT.rPV, 1, vin, 1); }
      A[1] += kR * Qpv * dt; while (A[1] >= 1) { A[1] -= 1; spawnAt(F, F.cv[Math.floor(F.rnd() * F.cv.length)], PORT.rCV, 0, vin, 1); }
      // аорта / бел. артерия (пред среза): мивки по Q_av; при АР — обратен поток в ЛК
      if (Qav > 0) { A[2] += kL * Qav * dt; const m = Math.floor(A[2]); if (m > 0) A[2] -= sinkAt(F, F.lvot, PORT.rLVOT * 1.4, 1, m); A[2] = Math.min(A[2], 30);
        A[3] += kR * Qav * dt; const m2 = Math.floor(A[3]); if (m2 > 0) A[3] -= sinkAt(F, F.rvot, PORT.rRVOT * 1.4, 3, m2); A[3] = Math.min(A[3], 30); }
      else if (Qav < -1) { A[2] += kL * -Qav * dt; while (A[2] >= 1) { A[2] -= 1; spawnAt(F, F.lvot, PORT.rLVOT, 1, 0.6 / 0.037, 0); } }
      // струи през отворите (скоростта от потока по модела и площта на процепа в препарата)
      const vS = F.s0 * F.s0 * F.s0, gs = F.gs, ax = ctx.ax;
      for (let v = 0; v < 2; v++) {
        const x0 = gs[4 * v], y0 = gs[4 * v + 1], x1 = gs[4 * v + 2], y1 = gs[4 * v + 3], cx = (x0 + x1) / 2, cy = (y0 + y1) / 2, gw = Math.hypot(x1 - x0, y1 - y0) - 0.07, dd = Math.max(0.12, ZG - bil(F.M.zf, F.M, cx, cy)), nn = F.vn[v];
        const k = v ? kR : kL;
        if (ctx.om > 0.2 && Qmv > 5 && gw > 0.02) drive(F, cx - nn[0] * 0.1, cy - nn[1] * 0.1, nn[0], nn[1], Math.max(0.5 * gw, 0.14) + 0.06, clamp(k * Qmv * vS / (gw * dd), 0, 60), 0.35);
        else if (v === 0 && Qmv < -5 && F.hole[0] > 0) drive(F, cx + nn[0] * 0.08, cy + nn[1] * 0.08, -nn[0], -nn[1], F.hole[0] + 0.1, clamp(k * -Qmv * vS / (2 * F.hole[0] * dd), 0, 80), 0.35);
      }
      if (Qav > 5) { const vt = clamp(kL * Qav * vS / (Math.PI * PORT.rLVOT * PORT.rLVOT), 0, 40);
        for (let i = 0; i < F.n; i++) { if (F.lb[i] !== 1) continue; const dx = F.lvot[0] - F.px[i], dy = F.lvot[1] - F.py[i], d = Math.hypot(dx, dy); if (d > 0.6 || d < 1e-4) continue; const w = 0.2 * (1 - d / 0.6);
          F.vx[i] += (dx / d * vt - F.vx[i]) * w; F.vy[i] += (dy / d * vt - F.vy[i]) * w; F.vz[i] += (0.4 * vt - F.vz[i]) * w * 0.5; } }
      void ax;
      // PBF: подстъпки по CFL (≤ 0,35·s0 на подстъпка)
      const ns = clamp(Math.ceil(Math.max(F.vmax, 4) * dt / (0.35 * F.s0)), 1, ctx.low ? 2 : 3), h = dt / ns; F.sub = ns;
      for (let s = 0; s < ns; s++) pbfStep(F, h);
      for (let i = 0; i < F.n; i++) F.age[i] += dt;
      if (F.frame % 10 === 0) fixCounts(F, 0.15); else recount(F);
    }
    // Re: скорост на частиците в активния отвор (90-и персентил ≈ 0,9·max), m/s
    const fk = ctx.flow.k; if (fk && F.frame % 4 === 0) {
      let c; if (fk === "mv" || fk === "mr") c = [(F.gs[0] + F.gs[2]) / 2, (F.gs[1] + F.gs[3]) / 2]; else c = F.lvot;
      const B = F.dx; let m = 0; for (let i = 0; i < F.n && m < B.length; i++) { const dx = F.px[i] - c[0], dy = F.py[i] - c[1]; if (dx * dx + dy * dy > 0.09) continue; B[m++] = Math.sqrt(F.vx[i] * F.vx[i] + F.vy[i] * F.vy[i] + F.vz[i] * F.vz[i]); }
      if (m > 4) { const q = B.subarray(0, m).sort(); F.reV = q[Math.floor((fk === "mr" || fk === "ar" ? 0.97 : 0.8) * (m - 1))] * CMU / 100; } else F.reV = 0;      // 80-и персентил на скоростта в отвора, m/s
    } else if (!fk) F.reV = 0;
    // буфери за рендериране: позиции в сцената (със същата деформация), цвят (артериална, прясна)
    const SS = F.ss; if (SS) { const P = SS.pos, Cc = SS.col;
      for (let i = 0; i < F.n; i++) { defW(ctx, F.px[i], F.py[i], F.pz[i], P, 3 * i); Cc[3 * i] = F.art[i]; Cc[3 * i + 1] = Math.exp(-F.age[i] / 0.3); Cc[3 * i + 2] = Math.min(1, Math.sqrt(F.vx[i] * F.vx[i] + F.vy[i] * F.vy[i] + F.vz[i] * F.vz[i]) * 0.037 / 0.9); }
      SS.geo.setDrawRange(0, F.n); SS.geo.attributes.position.needsUpdate = true; SS.geo.attributes.aC.needsUpdate = true;
      if (SS.cm) SS.cm.visible = F.n > 0; }
    const ms = performance.now() - t0; F.ms = F.msN ? 0.95 * F.ms + 0.05 * ms : ms; F.msN++;
  }
  // площи на отворите (cm²): норма аортна 3, митрална 5; при стеноза ∝ √(0,004/R) (R ∝ 1/A² по уравнението на отвора); регургитантни отвори по Rmr/Rar
  function orifices(ctx, S) {
    const p = S.p || {}, O = ctx.orf || (ctx.orf = {});
    O.av = 3 * Math.sqrt(0.004 / Math.max(num(p.Rav, 0.004), 0.004)); O.mv = 5 * Math.sqrt(0.004 / Math.max(num(p.Rmv, 0.004), 0.004));
    O.mr = clamp(0.4 * Math.sqrt(0.4 / Math.max(num(p.Rmr, 1e9), 0.05)), 0.05, 1); O.ar = clamp(0.3 * Math.sqrt(0.6 / Math.max(num(p.Rar, 1e9), 0.05)), 0.05, 1);
    return O;
  }
  // активният отвор (по модела) и Re от частиците: Re = v(отвор) · D / ν, D = 2√(A/π) на отвора
  function flowState(ctx, S) {
    const O = orifices(ctx, S), Qm = S.Q_mv, Qa = S.Q_av, F = ctx.flow;
    let k = "", A = 0;
    if (Qm < -15) { k = "mr"; A = O.mr; } else if (Qa < -15) { k = "ar"; A = O.ar; } else if (Qa > 15) { k = "av"; A = O.av; } else if (Qm > 15) { k = "mv"; A = O.mv; }
    F.k = k; F.A = A;
    const v = ctx.fl && ctx.fl.ok ? ctx.fl.reV : 0, D = 2 * Math.sqrt(A / Math.PI) / 100;
    F.v = v; F.Re = k ? v * D / NU : 0; F.tu = F.Re > 12000 ? 1 : 0;     // пулсираща струя през отвор: нормалната E-вълна (Re ≈ 5–10·10³) е ламинарна с вихров пръстен; прагът е условен
    return F;
  }
  // ---------- деформация и клапи по състоянието (униформи за шейдъра) ----------
  function applyGeom(ctx, S) {
    const s = Math.cbrt(clamp(S.V_lv, 8, 320) / 120), sR = Math.pow(s, 1.25), sL = Math.sqrt(s), sLa = clamp(Math.cbrt(clamp(S.V_la, 5, 400) / 50), 0.6, 1.8);
    // плавно (без стъпки): еластично доближаване ~8 ms симулационно време; при скок в записа — направо
    const ks = ctx.snapV || ctx.sRf == null ? 1 : 1 - Math.exp(-ctx.simDt / 0.008);
    ctx.sRf = ctx.sRf == null ? sR : ctx.sRf + (sR - ctx.sRf) * ks; ctx.sLf = ctx.sLf == null ? sL : ctx.sLf + (sL - ctx.sLf) * ks; ctx.sLaf = ctx.sLaf == null ? sLa : ctx.sLaf + (sLa - ctx.sLaf) * ks;
    ctx.sR = ctx.sRf; ctx.sL = ctx.sLf; ctx.sLa = ctx.sLaf;
    const p = S.p || {}, raw = S.raw || {}, sim = ctx.simDt, kf = 1 - Math.exp(-sim / 0.015), ms = num(p.Rmv, 0.004) > 0.02, tgt = S.mv_open > 0.5 ? 1 : 0;
    // митрална клапа: пружина (норма — критично затихване; МС — недозатихнала → „opening snap“ при отваряне)
    if (ctx.snapV) { ctx.om = tgt; ctx.omV = 0; ctx.oa = S.av_open > 0.5 ? 1 : 0; ctx.snapV = false; ctx.prevMo = tgt; ctx.prevAo = S.av_open > 0.5 ? 1 : 0; ctx.vibT = ctx.vibRT = 9; }
    else { const w = 2 * Math.PI * (ms ? 9 : 12), z = ms ? 0.28 : 0.55, n = Math.max(1, Math.ceil(sim / 0.002)), h = sim / n;
      for (let k = 0; k < n; k++) { ctx.omV += (w * w * (tgt - ctx.om) - 2 * z * w * ctx.omV) * h; ctx.om += ctx.omV * h; }
      ctx.oa += ((S.av_open > 0.5 ? 1 : 0) - ctx.oa) * kf; }
    ctx.omax = clamp(Math.sqrt(0.004 / Math.max(num(p.Rav, 0.004), 0.004)), 0.12, 1);
    // S1 (затваряне на МК/ТК) и S2 (затваряне на АК): кратко трептене на платната и пръстена, сила ∝ I_S1 / I_A2 от модела
    const mo = S.mv_open > 0.5 ? 1 : 0, ao = S.av_open > 0.5 ? 1 : 0;
    if (ctx.prevMo === 1 && mo === 0) { ctx.vibT = 0; ctx.vibA = 0.1 * clamp(num(raw.I_S1, 1), 0.3, 2); }
    if (ctx.prevAo === 1 && ao === 0) { ctx.vibRT = 0; ctx.vibR = 0.06 * clamp(num(raw.I_A2, 1), 0.2, 2); }
    ctx.prevMo = mo; ctx.prevAo = ao; ctx.vibT += sim; ctx.vibRT += sim;
    const vib = ctx.vibA * Math.sin(2 * Math.PI * 40 * ctx.vibT) * Math.exp(-ctx.vibT / 0.04) + ctx.vibR * Math.sin(2 * Math.PI * 55 * ctx.vibRT) * Math.exp(-ctx.vibRT / 0.03);
    // пролапс (MVP): в систолата, щом V_ЛК < Vmvp, платната пролабират в ЛП
    const pro = num(p.Vmvp, 0) > 0 && mo === 0 && S.V_lv < num(p.Vmvp, 0) ? 1 : 0; ctx.pro = (ctx.pro || 0) + (pro - (ctx.pro || 0)) * (1 - Math.exp(-sim / 0.03));
    const leaky = num(p.Rmr, 1e9) < 1e3, om = ctx.om, openMax = 0.78 * (ms ? clamp(Math.sqrt(0.004 / num(p.Rmv, 0.004)) * 1.8, 0.3, 1) : 1);
    const closed = (leaky ? 0.14 : -0.08) - 0.5 * ctx.pro;
    const aM = closed * (1 - clamp(om, 0, 1)) + openMax * om + vib, aT = -0.06 * (1 - clamp(om, 0, 1)) + 0.7 * clamp(om, 0, 1.1) + vib * 0.8;
    defPt(ctx, ctx.mv, ctx.mvD); ctx.dMV.copy(ctx.mvD).sub(ctx.mv); defPt(ctx, ctx.lvot, ctx.avD); ctx.dAV.copy(ctx.avD).sub(ctx.lvot);
    if (ctx.U) { const U = ctx.U; U.uSR.value = ctx.sR; U.uSL.value = ctx.sL; U.uKla.value = clamp(ctx.sLa, 0.75, 1.45) - 1;
      U.uTw.value = 0.21 * clamp((1 - ctx.sR) / 0.31, -0.2, 1.3);                    // торзия ≈12° общо при ESV, разусукване в ранна диастола
      U.uWv.value = clamp(-ctx.omV * 0.012, -0.25, 0.25);                            // „вълна“ по платното: свободният ръб изостава при движение
      const a = U.uAng.value; a[0] = aM; a[1] = -aM; a[2] = aT; a[3] = -aT; }
    // светене (emissive акцент върху естествената тъкан): ЛК ∝ e_lv, ЛП ∝ e_la
    if (ctx.uAct) ctx.uAct.value.set(0.3 * clamp(num(S.e_lv, 0), 0, 1), 0.22 * clamp(num(S.e_la, 0), 0, 1));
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
    if (stg < 5) { if (port) { const f = FOC_R[stg]; ctx.G.flyTo(f[0], f[1], f[2], f[3] * 0.9, f[4], f[5]); } return; }   // телефон: по-тесен кадър → малко по-близо, обектът пак е цял
    const r = port ? 9.6 : 8.4, rk = asp < 1.3 ? Math.pow(1.3 / asp, 0.8) : 1, hh = r * rk * Math.tan(19 * Math.PI / 180), hw = hh * asp;
    let x = 0.05, y = 0.15; if (port) y += 0.5 * hh; else x -= 0.5 * hw;
    ctx.G.flyTo(x, y, 0, r, 0.04, 1.55);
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
    stepFluid(ctx, S); flowState(ctx, S);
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
    const { A, ax, Lv, sL, e1, mvD, avD, yL } = ctx, t = ctx.tv2, F = ctx.flow;
    const LVt = () => { t.copy(A).addScaledVector(ax, Lv * sL * 0.45); put(TT(TX.lv), t.x, t.y, -0.1); };
    const LAt = () => { t.copy(ctx.mv).addScaledVector(yL, 0.75 * clamp(ctx.sLa, 0.8, 1.3)).add(ctx.dMV); put(TT(TX.la), t.x, t.y, -0.1); };
    const MVt = () => { t.copy(mvD).addScaledVector(e1, 0.55); put(TT(TX.mvl), t.x, t.y, 0); };
    const TVt = () => { const h = LMA.tv; put(TT(TX.tvl), h[0], h[1] - 0.3, 0); };
    const AOt = () => { put(TT(TX.aoF), avD.x, avD.y - 0.15, 0.3); };
    const VAL = s_ => put(s_, -2.55, 0.9, 0);          // число в празното място вляво от сърцето
    const RE = () => { if (!F.k) return; const at = F.k === "av" || F.k === "ar" ? avD : mvD; put(fill(TT(F.tu >= 0.25 ? TX.reT : TX.reL), fx(Math.round(F.Re / 100) * 100, 0)), at.x - 0.9, at.y + 0.35, 0); };
    if (stg === 0) { LAt(); MVt(); LVt(); if (F.k) RE(); else VAL(fill(TT(TX.qMV), fx(Math.max(0, S.Q_mv), 0))); }
    else if (stg === 1) { LAt(); MVt(); LVt(); VAL(fill(TT(TX.pLA), fx(S.P_la, 1))); }
    else if (stg === 2) { MVt(); TVt(); LVt(); VAL(fill(TT(TX.pLV), fx(S.P_lv, 0))); }
    else if (stg === 3) { AOt(); LVt(); VAL(fill(TT(TX.pAO), fx(S.P_ao, 0))); RE(); }
    else if (stg === 4) { MVt(); LVt(); VAL(fill(TT(TX.pLV), fx(S.P_lv, 0))); RE(); }
    else if (stg === 5) { LVt(); LAt(); }
    else if (stg === 6) LVt();
    else { MVt(); LAt(); LVt(); RE(); }
  }
  // легенда по изгледа: вихрите — само при патологична (турбулентна) струя
  function legend(ctx, S) {
    const p = S.p || {}, mech = (ctx.st && ctx.st.mech) || "cyc", tb = num(p.Rmr, 1e9) < 1e3 || num(p.Rar, 1e9) < 1e3 || num(p.Vmvp, 0) > 0 || num(p.Rav, 0.004) > 0.02 || num(p.Rmv, 0.004) > 0.02, key = mech + (tb ? 1 : 0);
    if (ctx.legKey === key) return; ctx.legKey = key;
    const el = ctx.G.cv.closest(".stage-card"), lg = el && el.querySelector(".legend"); if (!lg) return;
    lg.innerHTML = legFor(mech, tb).map(([c, l, sh]) => `<span><i class="${sh || "dot"}" style="background:${c}"></i>${TT(l)}</span>`).join("");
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
      const F = ctx.fl, S = F && F.ss; if (S) { [S.occ, S.dA, S.dB, S.th].forEach(r => r && r.dispose()); [S.occM, S.depM, S.thM, S.blM].forEach(m => m && m.dispose());
        S.geo.dispose(); if (S.quad) S.quad.geometry.dispose(); ctx.fl = null; }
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
    _ctx: null,
    // отладка/проверка (само при извикване): състояние на течността
    _fdbg() {
      const ctx = this._ctx, F = ctx && ctx.fl; if (!F) return null;
      const S = ctx.S || {}, tg = Array.from(F.tgt), ct = Array.from(F.cnt);
      return { n: F.n, NP: F.NP, s0: F.s0, h: F.h, iters: F.iters, sub: F.sub, ms: F.ms, err: F.err, vmax_ms: F.vmax * CMU / 100, kap: F.kap, n0: Array.from(F.n0), cnt: ct, tgt: tg,
        volML: F.volML, vpML: F.vpML, ss: !!(F.ss && F.ss.ok), fb: !!(F.ss && F.ss.fb), flow: ctx.flow, reV: F.reV, hole: F.hole, gates: Array.from(F.gate.slice(0, 5 * F.ng)), ng: F.ng,
        S: { tau: S.tau, phase: S.phase, V_lv: S.V_lv, V_la: S.V_la, Q_mv: S.Q_mv, Q_av: S.Q_av, Q_pv: S.Q_pv, om: ctx.om } };
    }
  };
})();
