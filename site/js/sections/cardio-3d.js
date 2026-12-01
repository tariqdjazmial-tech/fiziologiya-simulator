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
   Кръв: маркери; ламинарен поток = подредени гладки пътища, турбулентен = разширяваща се струя с вихри и по-светли петна,
     интензитет от Re = ρvD/μ (v = Q/A, ρ = 1060 kg/m³, μ = 3,5 mPa·s) и степента на шума G_as/G_mr/G_ar/G_ms от модела.
     Аортната клапа е пред среза (не се вижда в 4-кухинния изглед): изтласкването/АР са маркери към/от изходния тракт.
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
      rvApex: P(0.42, 0.95, -0.25), tv: P(0.45, -0.2),
      hinge: [P(-0.63, -0.3, 0), P(-0.03, -0.32, 0), P(0.15, -0.22, 0), P(0.76, -0.15, 0)],          // МК: латерален, септален; ТК: септален, латерален
      lvot: P(-0.1, -0.12, -0.12),
      // аортата е пред среза (в отстранената предна половина): пътят на маркерите излиза от изходния тракт на ЛК към зрителя
      ao: [[-0.1, -0.12, -0.12], [-0.08, -0.22, 0.25], [-0.05, -0.3, 0.6], [-0.02, -0.36, 1.0], [0.0, -0.4, 1.4]].map(a => P(a[0], a[1], a[2])),
      pv: [[P(-0.7, -0.85, -0.55), P(-0.55, -0.75, -0.35)], [P(-0.1, -0.9, -0.55), P(-0.2, -0.8, -0.35)], [P(-0.75, -0.6, -0.5), P(-0.6, -0.6, -0.3)], [P(-0.05, -0.6, -0.5), P(-0.15, -0.62, -0.3)]],
      aoR: 0.12 * PX.s, dep: 0.28, cen: [0, 0, 0],
      rcU: [0, 0.08, 0.2, 0.35, 0.5, 0.7, 0.85, 1, 1.08, 1.15], rcR: [0, 0.14, 0.24, 0.31, 0.35, 0.37, 0.36, 0.3, 0.15, 0].map(r => r * PX.s),
      laH: [0, 0.2, 0.5, 0.8, 1.1, 1.3, 1.45], laR: [0.3, 0.33, 0.36, 0.36, 0.3, 0.18, 0].map(r => r * PX.s)
    };
  })();
  const Rc = u => tab(LMA.rcU, LMA.rcR, u), RLa = h => tab(LMA.laH, LMA.laR, h);

  // ---------- текстове (BG → EN) ----------
  const TX = {
    title: L("Сърдечен цикъл в 3D: лявото сърце", "Cardiac cycle in 3D: the left heart"),
    intro: L("Фронтален (4-кухинен) разрез на истинско човешко сърце — фотограметрия на препарат, истински мащаб. Стените, митралната и трикуспидалната клапа се движат по модела. Аортната клапа е пред среза: потокът към аортата е показан с маркери. Кръвта е в маркери (≈3 mL), не еритроцити.",
      "Frontal (four-chamber) cut through a real human heart — photogrammetry of a specimen, true scale. The walls and the mitral and tricuspid valves move according to the model. The aortic valve lies in front of the cut: flow to the aorta is shown with markers. Blood is shown as markers (≈3 mL), not red cells."),
    introS: L("Същият 4-кухинен препарат с по-проста светлина (без отражения от среда). Стените и клапите се движат по модела; кръвта е в маркери (≈3 mL). Всяка фаза се пуска забавено от последния цикъл.",
      "The same four-chamber specimen with simpler lighting (no environment reflections). The walls and valves move according to the model; blood is shown as markers (≈3 mL). Each phase is replayed in slow motion from the last cycle."),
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
    blood: ["#8f1d22", L("кръв, ламинарен поток (маркер ≈3 mL)", "blood, laminar flow (marker ≈3 mL)")], turb: ["#ff8787", L("турбулентен поток (вихри)", "turbulent flow (eddies)")],
    tis: ["#a86870", L("миокард (препарат)", "myocardium (specimen)"), "box"], valv: ["#e4d3d3", L("клапи и хорди", "valves and chordae"), "box"],
    act: [C.red, L("съкращение (светене)", "contraction (glow)"), "box"], jet: [C.pink, L("регургитация (обратна струя)", "regurgitation (backflow jet)")]
  };
  const LG = {
    red: [C.red, L("кръв, P ЛК", "blood, LV P")], pink: [C.pink, L("регургитация", "regurgitation")], vio: [C.vio, L("ЛП, P ЛП", "LA, LA P"), "box"],
    gA: [C.g2, L("аорта, бел. вени", "aorta, pulm. veins"), "box"], gB: [C.g2, L("аорта, EDPVR", "aorta, EDPVR"), "box"], valA: [C.gray, L("клапи", "valves"), "box"], valB: [C.gray, L("клапи, ESPVR", "valves, ESPVR"), "box"],
    teal: [C.teal, L("обем ЛК (контур)", "LV volume (contour)")], tealB: [C.teal, L("V ЛК", "LV V")], blue: [C.blue, L("P аорта", "aortic P")]
  };
  const LGc = { red: [C.red, L("P ЛК, PV примка", "LV P, PV loop")], gB: [C.g2, "EDPVR", "box"] };
  const legFor = (mech, rg) => (mech === "curves" ? [LGc.red, LG.blue, LG.vio, LG.tealB, LG.valB, LGc.gB] : [LGR.blood, LGR.turb, LGR.tis, LGR.valv, LGR.act]).concat(rg ? [LGR.jet] : []);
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
  const FOC_R = [[0.1, 0.15, 0, 7.4, 0.04, 1.55], [0.15, 0.25, 0, 7.4, 0.1, 1.55], [0.25, 0.1, 0, 7.4, -0.04, 1.57], [0.0, 0.15, 0, 7.4, 0.1, 1.53], [0.1, 0.15, 0, 7.4, 0.02, 1.56]];
    // ---------- cfg за stageViewer ----------
  function mkCfg(H, id, h) {
    return {
      id, title: TX.title, intro: isReal() ? TX.intro : TX.introS, h: h || 460, dur: 5,
      cam: { r: 7.4, th: 0.04, phi: 1.55, target: [0.05, 0.15, 0], min: 2.5, max: 18, fov: 38 },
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
    H.ctx = ctx; ctx.H = H; if (window.SEC3D && SEC3D[ID]) SEC3D[ID]._ctx = ctx; ctx.get = () => (H.get ? H.get() : defGet());
    (window.__cleanups = window.__cleanups || []).push(() => dispose(ctx));
    if (typeof MK !== "undefined") { try { MK.usedView = typeof curView !== "undefined" ? curView : location.hash; } catch (e) { /* без превключвател */ } }
    const low = LOW(), sc = G.scene, REAL = isReal();
    ctx.low = low; ctx.rec = mkBuf(); ctx.play = mkBuf(); ctx.ghost = { V: new Float32Array(NB), P: new Float32Array(NB), ok: false }; ctx.lastTc = -1; ctx.sig = null;
    ctx.S = {}; ctx.frame = 0; ctx.tl = 0; ctx.hold = 0; ctx.stgKey = -1; ctx.om = 0; ctx.omV = 0; ctx.oa = 0; ctx.omax = 1; ctx.vib = 0; ctx.vibT = 9; ctx.vibA = 0; ctx.vibR = 0; ctx.vibRT = 9;
    ctx.dMV = new T.Vector3(); ctx.dAV = new T.Vector3(); ctx.mvD = new T.Vector3(); ctx.avD = new T.Vector3();
    ctx.tv = new T.Vector3(); ctx.tv2 = new T.Vector3(); ctx.tv3 = new T.Vector3(); ctx.tv4 = new T.Vector3(); ctx.tv5 = new T.Vector3(); ctx.sR = 1; ctx.sL = 1; ctx.sLa = 1; ctx.dl = 0;
    ctx.tu = { A: 0, M: 0, R: 0, AR: 0 }; ctx.flow = { k: "", Re: 0, tu: 0, v: 0 };
    frames(ctx, T);
    // маркери на кръвта: матови тъмночервени дискове, без светене
    const M = ctx.M = {};
    M.part = new T.MeshStandardMaterial({ color: new T.Color(0.8, 0.8, 0.8), roughness: 0.55, metalness: 0, envMapIntensity: 0.45 });
    ctx.col = { b0: LIN(T, "#7a1414"), b1: LIN(T, "#b3262e"), pink: LIN(T, C.pink), turb: LIN(T, "#ff8787"), c: new T.Color(), lv: new T.Color(), la: new T.Color(), ao: new T.Color() };
    buildParticles(ctx, T, sc);
    buildHUD(ctx, T, G);
    ctx.lp = []; for (let i = 0; i < 6; i++) ctx.lp.push(["", new T.Vector3()]); ctx.labOut = [];
    ctx.im.visible = false;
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
      uSR: { value: 1 }, uSL: { value: 1 }, uLc: { value: ctx.la.clone() }, uKla: { value: 0 },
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
      const DV = new Float32Array(n * 4), RG = new Float32Array(n * 2);
      for (let i = 0; i < n; i++) {
        const x = P[3 * i], y = P[3 * i + 1];
        let hid = 0, w = 0;
        if (isMV || isTV) {
          const ctr = isMV ? -0.33 : 0.45, left = x < ctr, hm = isMV ? (left ? [-0.63, -0.3] : [-0.03, -0.32]) : (left ? [0.15, -0.22] : [0.76, -0.15]);
          hid = (isMV ? 1 : 3) + (left ? 0 : 1);
          const yl = isMV ? -0.06 : -0.04;
          w = y < yl ? 0.3 + 0.7 * sm(Math.hypot(x - hm[0], y - hm[1]) / 0.15) : (1 - sm2(yl, yl + 0.3, y)) * 0.9;     // платно / хорди (към папиларния мускул тежестта пада)
        }
        const wRV = sm2(0.04, 0.17, x), wLA = hid ? 0 : (1 - sm2(-0.42, -0.3, y)) * (1 - sm2(0.0, 0.12, x));
        DV[4 * i] = hid; DV[4 * i + 1] = w; DV[4 * i + 2] = wLA; DV[4 * i + 3] = wRV;
        // светене при съкращение: миокард на ЛК (вляво от преградата, над пръстена) и ЛП
        RG[2 * i] = hid ? 0 : (1 - wRV) * sm2(-0.42, -0.25, y); RG[2 * i + 1] = wLA;
      }
      geo.applyMatrix4(toS);
      geo.setAttribute("dv", new T.BufferAttribute(DV, 4)); geo.setAttribute("rgw", new T.BufferAttribute(RG, 2)); geo.computeBoundingSphere();
      const m = o.material; m.side = T.DoubleSide;
      const ob = m.onBeforeCompile;
      m.onBeforeCompile = (sh, r) => { if (ob) ob(sh, r); sh.uniforms.uAct = ctx.uAct; Object.assign(sh.uniforms, ctx.U);
        sh.vertexShader = sh.vertexShader.replace("#include <common>", "#include <common>\nattribute vec2 rgw; varying vec2 vRg;\n" + DEF_GLSL)
          .replace("#include <beginnormal_vertex>", "#include <beginnormal_vertex>\n if (dv.x > 0.5) { float aN = angOf(dv.x) * dv.y; objectNormal.xy = mat2(cos(aN), sin(aN), -sin(aN), cos(aN)) * objectNormal.xy; }")
          .replace("#include <begin_vertex>", "#include <begin_vertex>\nvRg = rgw; transformed = defP(position);");
        sh.fragmentShader = sh.fragmentShader.replace("#include <common>", "#include <common>\nuniform vec2 uAct; varying vec2 vRg;")
          .replace("#include <emissivemap_fragment>", "#include <emissivemap_fragment>\n totalEmissiveRadiance += vec3(0.42, 0.035, 0.04) * (uAct.x * vRg.x + uAct.y * vRg.y);"); };
      m.customProgramCacheKey = () => "cardioA4";
      const mesh = new T.Mesh(geo, m); mesh.frustumCulled = false; grp.add(mesh); ctx.items.push(mesh);
    });
    ctx.real = true; ctx.im.visible = true; ctx.snap = true;
  }
  // деформация във вершинния шейдър (GPU); defPt() е същото за една точка на CPU
  //  ЛК/ДК: радиално към дългата ос (кухината по-силно → стената се удебелява: r'² = r² − rc²(1 − sR²)) и основата към върха (MAPSE);
  //  ЛП: мащаб по V_la; платна: завъртане около пръстена (ъгъл по клапа), хордите се огъват към папиларния мускул
  const DEF_GLSL = `attribute vec4 dv;
uniform vec3 uA, uAx, uRA, uRx, uLc; uniform float uLv, uLr, uSR, uSL, uKla; uniform vec3 uH[4]; uniform float uAng[4]; uniform float uRcU[10]; uniform float uRcR[10];
float rcF(float u){ if (u <= uRcU[0]) return uRcR[0]; for (int i = 1; i < 10; i++) { if (u <= uRcU[i]) return mix(uRcR[i-1], uRcR[i], (u - uRcU[i-1]) / (uRcU[i] - uRcU[i-1])); } return uRcR[9]; }
float angOf(float id){ return id < 1.5 ? uAng[0] : id < 2.5 ? uAng[1] : id < 3.5 ? uAng[2] : uAng[3]; }
vec3 hingeOf(float id){ return id < 1.5 ? uH[0] : id < 2.5 ? uH[1] : id < 3.5 ? uH[2] : uH[3]; }
vec3 vent(vec3 p, vec3 A, vec3 ax, float Lv, float ks){
  vec3 q = p - A; float a = dot(q, ax), u = a / Lv;
  if (u <= 0.0) return p;
  vec3 rv = q - ax * a; float r = length(rv), rc = rcF(min(u, 1.15)) * ks, kr = 1.0;
  if (rc > 0.0 && r > 1e-6) kr = r <= rc ? uSR : sqrt(max(r * r - rc * rc * (1.0 - uSR * uSR), 0.0)) / r;
  float g = u <= 1.0 ? u : 1.0 - smoothstep(0.0, 1.0, (u - 1.0) * Lv / 1.2);
  return A + ax * (a - Lv * (1.0 - uSL) * g) + rv * kr; }
vec3 defP(vec3 p0){
  vec3 p = p0;
  if (dv.x > 0.5) { float a = angOf(dv.x) * dv.y; vec3 h = hingeOf(dv.x); vec2 d = p.xy - h.xy; p.xy = h.xy + mat2(cos(a), sin(a), -sin(a), cos(a)) * d; }
  p += (p0 - uLc) * uKla * dv.z;
  return mix(vent(p, uA, uAx, uLv, 1.0), vent(p, uRA, uRx, uLr, 0.8), dv.w); }`;
  function defPt(ctx, p, out) {
    const { A, ax, Lv, sR, sL } = ctx, px = p.x - A.x, py = p.y - A.y, pz = p.z - A.z, a = px * ax.x + py * ax.y + pz * ax.z, u = a / Lv;
    if (u <= 0) return out.copy(p);
    const rx = px - ax.x * a, ry = py - ax.y * a, rz = pz - ax.z * a, r = Math.hypot(rx, ry, rz), rc = Rc(Math.min(u, 1.15));
    const kr = rc <= 0 || r < 1e-6 ? 1 : r <= rc ? sR : Math.sqrt(Math.max(r * r - rc * rc * (1 - sR * sR), 0)) / r, g = u <= 1 ? u : 1 - sm((u - 1) * Lv / 1.2), aa = a - Lv * (1 - sL) * g;
    return out.set(A.x + ax.x * aa + rx * kr, A.y + ax.y * aa + ry * kr, A.z + ax.z * aa + rz * kr);
  }

  // ---------- частици: маркери на кръвта; брой в камера ∝ обем, път и скорост ∝ поток ----------
  // ламинарен поток: подредени гладки пътища (Безие през отвора); турбулентен: разширяваща се струя, вихри след отвора,
  // хаотично отклонение ∝ интензитета (Re и степента на шума G_* от модела), по-светли петна
  const K = { FREE: 0, LA: 1, LV: 2, AO: 3, MVJ: 4, AVJ: 5, MRJ: 6, PVI: 7, AOX: 8, ARJ: 9 }, OWN = [0, 1, 2, 3, 2, 3, 1, 1, 0, 2];
  function buildParticles(ctx, T, sc) {
    const n = ctx.low ? 190 : 260, P = ctx.P = { n, k: new Int8Array(n), a: new Float32Array(n), b: new Float32Array(n), c: new Float32Array(n), t: new Float32Array(n), sx: new Float32Array(n), sy: new Float32Array(n), sz: new Float32Array(n),
      da: new Float32Array(n), db: new Float32Array(n), dc: new Float32Array(n), oo: new Float32Array(n), vi: new Int8Array(n), pk: new Float32Array(n), tk: new Float32Array(n), sc: new Float32Array(n), out: new Int8Array(n), ph: new Float32Array(n) };
    ctx.vPer = ctx.low ? 2.4 : 1.8; ctx.seed = 12345;
    for (let i = 0; i < n; i++) P.ph[i] = (i * 2.399) % 6.283;
    const dg = new T.SphereGeometry(0.04, ctx.low ? 9 : 12, ctx.low ? 5 : 7); dg.scale(1, 0.4, 1);                       // сплескан диск, не топче
    const im = new T.InstancedMesh(dg, ctx.M.part, n); im.frustumCulled = false; ctx.eul = new T.Euler(); ctx.sv = new T.Vector3();
    im.instanceMatrix.setUsage(T.DynamicDrawUsage);
    im.count = n; const c0 = new T.Color(1, 1, 1); for (let i = 0; i < n; i++) im.setColorAt(i, c0); im.count = 0;   // setColorAt заделя по count
    sc.add(im); ctx.im = im; ctx.mtx = new T.Matrix4();
  }
  const ZB = 0.26;   // маркерите стоят в равнината на среза (кухините са пълни с трабекули, кръвта е и в отстранената половина)
  function rnd(ctx) { ctx.seed = (ctx.seed * 16807) % 2147483647; return ctx.seed / 2147483647; }
  function posLV(ctx, u, r, f, o) { const a = u * ctx.Lv * ctx.sL, R = Rc(u) * ctx.sR * r * 0.8, c = Math.cos(f), s = Math.sin(f) * ctx.dep, { A, ax, e1, q2 } = ctx;
    o.set(A.x + ax.x * a + (e1.x * c + q2.x * s) * R, A.y + ax.y * a + (e1.y * c + q2.y * s) * R, A.z + ax.z * a + (e1.z * c + q2.z * s) * R); o.z = clamp(o.z + ZB, 0, 0.27); return o; }
  function posLA(ctx, h, r, f, o) { const H0 = 0.12 + h * 1.12, R = RLa(H0) * r * 0.72, c = Math.cos(f), s = Math.sin(f) * ctx.dep, { mv, yL, q1L, q2L, dMV } = ctx, k = 1 + (ctx.sLa - 1) * sm(H0 / 0.55), w = 1 - sm(H0 / 1.5);
    o.set(mv.x + (yL.x * H0 + (q1L.x * c + q2L.x * s) * R) * k + dMV.x * w, mv.y + (yL.y * H0 + (q1L.y * c + q2L.y * s) * R) * k + dMV.y * w, mv.z + (yL.z * H0 + (q1L.z * c + q2L.z * s) * R) * k + dMV.z * w); o.z = clamp(o.z + ZB, 0, 0.27); return o; }
  // аортата е пред среза: без ограничение по z, маркерите излизат към зрителя и избледняват
  function posAO(ctx, s, r, f, o) { const NA = ctx.NA, x = clamp(s, 0, 1) * NA, i = Math.min(NA - 1, Math.floor(x)), w = x - i, P = ctx.aoP, N = ctx.aoN, B = ctx.aoB, c = Math.cos(f) * r * ctx.aoRk, sn = Math.sin(f) * r * ctx.aoRk, ww = 1 - sm(s / 0.25);
    for (let k = 0; k < 3; k++) { const p = P[3 * i + k] + (P[3 * i + 3 + k] - P[3 * i + k]) * w, nn = N[3 * i + k], bb = B[3 * i + k]; ctx.tv4.setComponent(k, p + nn * c + bb * sn + ctx.dAV.getComponent(k) * ww); }
    return o.copy(ctx.tv4); }
  function spawnPool(ctx, i, kind) { const P = ctx.P; P.k[i] = kind; P.out[i] = 0; P.pk[i] = 0; P.tk[i] = 0;
    if (kind === K.LV) { P.a[i] = 0.08 + 0.85 * rnd(ctx); P.b[i] = Math.sqrt(rnd(ctx)); P.c[i] = 0.15 + 2.84 * rnd(ctx); }
    else if (kind === K.LA) { P.a[i] = 0.05 + 0.85 * rnd(ctx); P.b[i] = Math.sqrt(rnd(ctx)); P.c[i] = 0.15 + 2.84 * rnd(ctx); }
    else { P.a[i] = 0.04 + 0.4 * rnd(ctx); P.b[i] = Math.sqrt(rnd(ctx)); P.c[i] = 6.283 * rnd(ctx); } }
  function freeSlot(ctx) { const P = ctx.P; for (let i = 0; i < P.n; i++) if (P.k[i] === K.FREE) return i; return -1; }
  function snapParticles(ctx, S) {
    const P = ctx.P; P.k.fill(0);
    const nLV = Math.round(S.V_lv / ctx.vPer), nLA = Math.round(S.V_la / ctx.vPer), nAO = aoTarget(S);
    let i = 0; for (let k = 0; k < nLV && i < P.n; k++, i++) { spawnPool(ctx, i, K.LV); P.sc[i] = 1; }
    for (let k = 0; k < nLA && i < P.n; k++, i++) { spawnPool(ctx, i, K.LA); P.sc[i] = 1; }
    for (let k = 0; k < nAO && i < P.n; k++, i++) { spawnPool(ctx, i, K.AO); P.sc[i] = 1; }
  }
  const aoTarget = S => Math.round(clamp((S.P_ao - 20) / 6, 0, 22));   // Windkessel: запасът в аортата ∝ налягането
  function launch(ctx, i, kind) {
    const P = ctx.P, o = ctx.tv; let p;
    if (P.k[i] === K.LV) p = posLV(ctx, P.a[i], P.b[i], P.c[i], o); else if (P.k[i] === K.LA) p = posLA(ctx, P.a[i], P.b[i], P.c[i], o); else p = posAO(ctx, P.a[i], P.b[i], P.c[i], o);
    P.sx[i] = p.x; P.sy[i] = p.y; P.sz[i] = p.z; P.t[i] = 0; P.k[i] = kind; P.oo[i] = rnd(ctx) * 2 - 1;
    if (kind === K.MVJ) { P.da[i] = 0.3 + 0.55 * rnd(ctx); P.db[i] = Math.sqrt(rnd(ctx)); P.dc[i] = 0.2 + 2.7 * rnd(ctx); }
    else if (kind === K.AVJ) { P.da[i] = 0.25 + 0.35 * rnd(ctx); P.db[i] = Math.sqrt(rnd(ctx)); P.dc[i] = 6.283 * rnd(ctx); }
    else if (kind === K.MRJ) { P.da[i] = 0.35 + 0.5 * rnd(ctx); P.db[i] = 0.4 + 0.6 * rnd(ctx); P.dc[i] = 0.3 + 2.4 * rnd(ctx); P.pk[i] = 1; }
    else if (kind === K.ARJ) { P.da[i] = 0.35 + 0.4 * rnd(ctx); P.db[i] = 0.3 + 0.6 * rnd(ctx); P.dc[i] = 2.2 + 0.8 * rnd(ctx); P.pk[i] = 1; }   // по преградата към върха
  }
  function pick(ctx, kind, hi) { const P = ctx.P; let best = -1, bv = hi ? -1e9 : 1e9; for (let i = 0; i < P.n; i++) if (P.k[i] === kind && !P.out[i]) { const v = P.a[i] + 0.15 * P.b[i]; if (hi ? v > bv : v < bv) { bv = v; best = i; } } return best; }
  // площи на отворите (cm²): норма аортна 3, митрална 5; при стеноза ∝ √(0,004/R) (R ∝ 1/A² по уравнението на отвора); регургитантни отвори по Rmr/Rar
  function orifices(ctx, S) {
    const p = S.p || {}, O = ctx.orf || (ctx.orf = {});
    O.av = 3 * Math.sqrt(0.004 / Math.max(num(p.Rav, 0.004), 0.004)); O.mv = 5 * Math.sqrt(0.004 / Math.max(num(p.Rmv, 0.004), 0.004));
    O.mr = clamp(0.4 * Math.sqrt(0.4 / Math.max(num(p.Rmr, 1e9), 0.05)), 0.05, 1); O.ar = clamp(0.3 * Math.sqrt(0.6 / Math.max(num(p.Rar, 1e9), 0.05)), 0.05, 1);
    return O;
  }
  // Re = ρ·v·D/μ (ρ = 1060 kg/m³, μ = 3,5 mPa·s); v = Q/A, D = 2√(A/π)
  const Reyn = (Q, A) => { const v = Math.abs(Q) / A / 100, D = 2 * Math.sqrt(A / Math.PI) / 100; return 1060 * v * D / 0.0035; };
  function flowState(ctx, S) {
    const O = orifices(ctx, S), raw = S.raw || {}, Qm = S.Q_mv, Qa = S.Q_av;
    const aM = O.mv, aA = O.av;            // площта на отворената клапа по модела (не по анимацията на платната)
    const reM = Qm > 1 ? Reyn(Qm, aM) : 0, reA = Qa > 1 ? Reyn(Qa, aA) : 0, reR = Qm < -1 ? Reyn(Qm, O.mr) : 0, reAR = Qa < -1 ? Reyn(Qa, O.ar) : 0;
    const tRe = re => clamp((re - 2000) / 14000, 0, 0.4), G = k => clamp(num(raw[k], 0) / 4, 0, 1);
    const tu = ctx.tu; tu.M = Math.max(tRe(reM), G("G_ms")); tu.A = Math.max(tRe(reA), num(S.p && S.p.Rav, 0.004) > 0.02 ? G("G_as") : 0); tu.R = Math.max(0.55, tRe(reR), G("G_mr")); tu.AR = Math.max(0.55, tRe(reAR), G("G_ar"));
    const F = ctx.flow; let best = 0; F.k = "";
    [["mv", reM, tu.M, Qm, aM], ["av", reA, tu.A, Qa, aA], ["mr", reR, tu.R, Qm, O.mr], ["ar", reAR, tu.AR, Qa, O.ar]].forEach(([k, re, t, Q, A]) => { if (re > best && Math.abs(Q) > 15) { best = re; F.k = k; F.Re = re; F.tu = t; F.v = Math.abs(Q) / A / 100; } });
    return { vMV: clamp(Qm / aM / 3.7, 3, 45), vAV: clamp(Qa / aA / 3.7, 3, 70), vMR: clamp(-Qm / O.mr / 3.7, 8, 70), vAR: clamp(-Qa / O.ar / 3.7, 8, 70), wM: Math.sqrt(aM / 5) * clamp(ctx.om, 0.2, 1), wA: Math.sqrt(aA / 3) };
  }
  function updParticles(ctx, S, dt) {
    const P = ctx.P, sim = ctx.simDt, vPer = ctx.vPer;
    if (ctx.snap) { snapParticles(ctx, S); ctx.snap = false; }
    let cLV = 0, cLA = 0, cAO = 0; for (let i = 0; i < P.n; i++) { if (P.out[i]) continue; const w = OWN[P.k[i]]; if (w === 2) cLV++; else if (w === 1) cLA++; else if (w === 3) cAO++; }
    const nLV = Math.round(S.V_lv / vPer), nLA = Math.round(S.V_la / vPer), nAO = aoTarget(S), Qm = S.Q_mv, Qa = S.Q_av;
    let d = nLV - cLV;
    if (d > 0) {
      const fM = Qm > 1 ? Qm : 0, fR = Qa < -1 ? -Qa : 0;
      if (fM + fR > 0) { const inn = Math.min(d, 4), nR = Math.round(inn * fR / (fM + fR)); for (let k = 0; k < inn; k++) {
        if (k < nR) { let i = pick(ctx, K.AO, false); if (i < 0) { i = freeSlot(ctx); if (i < 0) break; spawnPool(ctx, i, K.AO); P.a[i] = 0.05; P.sc[i] = 0; } launch(ctx, i, K.ARJ); }
        else { let i = pick(ctx, K.LA, false); if (i < 0) { i = freeSlot(ctx); if (i < 0) break; spawnPool(ctx, i, K.LA); P.a[i] = 0.02; P.sc[i] = 0; } launch(ctx, i, K.MVJ); } } }
    } else if (d < 0) {
      const fA = Qa > 1 ? Qa : 0, fR = Qm < -1 ? -Qm : 0;
      if (fA + fR > 0) { const out = Math.min(-d, 4), nR = Math.round(out * fR / (fA + fR)); for (let k = 0; k < out; k++) { const i = pick(ctx, K.LV, true); if (i < 0) break; launch(ctx, i, k < nR ? K.MRJ : K.AVJ); } }
      else if (d < -2) for (let k = 0; k < Math.min(-d - 2, 2); k++) { const i = pick(ctx, K.LV, true); if (i >= 0) P.out[i] = 1; }
    }
    d = nLA - cLA;
    if (d > 0) for (let k = 0; k < Math.min(d, 3); k++) { const i = freeSlot(ctx); if (i < 0) break; P.k[i] = K.PVI; P.vi[i] = (ctx.frame + k) & 3; /* вените зад разреза */ P.t[i] = 0; P.sc[i] = 0; P.out[i] = 0; P.pk[i] = 0; P.tk[i] = 0; P.da[i] = 0.4 + 0.55 * rnd(ctx); P.db[i] = Math.sqrt(rnd(ctx)); P.dc[i] = 0.2 + 2.7 * rnd(ctx); }
    else if (d < -2) { const i = pick(ctx, K.LA, false); if (i >= 0) P.out[i] = 1; }
    d = nAO - cAO;
    if (d < 0) for (let k = 0; k < Math.min(-d, 3); k++) { const i = pick(ctx, K.AO, true); if (i < 0) break; P.k[i] = K.AOX; }
    // скорости (ед./s в симулационно време; 1 ед. ≈ 3,7 cm): v = Q / площ на отвора
    const F = flowState(ctx, S), tu = ctx.tu, vPV = clamp(num(S.Q_pv, 90) / 6 / 3.7, 2, 20);
    const o = ctx.tv, m = ctx.tv2, e = ctx.tv3, { mvD, avD, e1M, e1 } = ctx;
    const im = ctx.im, M4 = ctx.mtx, col = ctx.col; let j = 0;
    const still = S.mv_open < 0.5 && S.av_open < 0.5 && Math.abs(Qm) < 1 && Math.abs(Qa) < 1;   // изоволумични фази: кръвта в ЛК стои
    const pLV = clamp(S.P_lv / 120, 0, 1), pAO = clamp(S.P_ao / 120, 0, 1);
    // кръв: тъмночервено #7a1414 (≈0 mmHg) → #b3262e (≥120 mmHg), ниска наситеност, без светене
    col.lv.copy(col.b0).lerp(col.b1, pLV); col.la.copy(col.b0).lerp(col.b1, 0.15); col.ao.copy(col.b0).lerp(col.b1, pAO);
    for (let i = 0; i < P.n; i++) {
      const k = P.k[i]; if (k === K.FREE) continue;
      P.ph[i] += sim * 1.3; let tj = 0;
      if (k === K.LV && still) posLV(ctx, P.a[i], P.b[i], P.c[i], o);
      else if (k === K.LV) { P.a[i] = clamp(P.a[i] + Math.sin(P.ph[i] * 1.7) * sim * 0.12, 0.05, 0.95); P.c[i] = clamp(P.c[i] + Math.cos(P.ph[i]) * sim * (0.4 + 3 * P.tk[i]), 0.1, 3.04); posLV(ctx, P.a[i], P.b[i], P.c[i], o); }
      else if (k === K.LA) { P.a[i] = clamp(P.a[i] + Math.sin(P.ph[i] * 1.3) * sim * 0.1, 0.03, 0.95); P.c[i] = clamp(P.c[i] + Math.cos(P.ph[i]) * sim * (0.4 + 3 * P.tk[i]), 0.1, 3.04); posLA(ctx, P.a[i], P.b[i], P.c[i], o); }
      else if (k === K.AO || k === K.AOX) {
        P.a[i] += sim * (0.12 + Math.max(0, Qa) / 900) * (k === K.AOX ? 3 : 1);
        if (k === K.AO && P.a[i] > 0.45) P.a[i] = 0.45;
        if (k === K.AOX && P.a[i] >= 0.8) P.out[i] = 1;
        posAO(ctx, P.a[i], P.b[i], P.c[i], o);
      } else {
        // струя: квадратична Безие S → (през отвора M) → D; турбулентност: вихри и разширяване след отвора
        let v, len;
        if (k === K.MVJ) { m.copy(mvD).addScaledVector(e1M, P.oo[i] * 0.3 * F.wM); m.z = Math.min(m.z, -0.06); posLV(ctx, P.da[i], P.db[i], P.dc[i], e); v = F.vMV; tj = tu.M; }
        else if (k === K.AVJ) { m.copy(avD).addScaledVector(e1, P.oo[i] * 0.16 * F.wA); posAO(ctx, P.da[i], P.db[i], P.dc[i], e); v = F.vAV; tj = tu.A; }
        else if (k === K.MRJ) { m.copy(mvD).addScaledVector(e1M, 0.05 + P.oo[i] * 0.03); m.z = Math.min(m.z, -0.06); posLA(ctx, P.da[i], P.db[i], P.dc[i], e); v = F.vMR; tj = tu.R; }
        else if (k === K.ARJ) { m.copy(avD).addScaledVector(e1, P.oo[i] * 0.04); m.z = Math.min(m.z, -0.06); posLV(ctx, P.da[i], P.db[i], P.dc[i], e); v = F.vAR; tj = tu.AR; }
        else { const vi = P.vi[i]; P.sx[i] = ctx.pvA[vi].x; P.sy[i] = ctx.pvA[vi].y; P.sz[i] = ctx.pvA[vi].z; m.copy(ctx.pvB[vi]); posLA(ctx, P.da[i], P.db[i], P.dc[i], e); v = vPV; }
        len = Math.hypot(m.x - P.sx[i], m.y - P.sy[i], m.z - P.sz[i]) + m.distanceTo(e) + 0.05;
        P.t[i] += v * sim / len;
        const t = Math.min(1, P.t[i]), a = (1 - t) * (1 - t), b = 2 * t * (1 - t), c = t * t;
        const cx = 2 * m.x - (P.sx[i] + e.x) / 2, cy = 2 * m.y - (P.sy[i] + e.y) / 2, cz = 2 * m.z - (P.sz[i] + e.z) / 2;
        o.set(a * P.sx[i] + b * cx + c * e.x, a * P.sy[i] + b * cy + c * e.y, a * P.sz[i] + b * cz + c * e.z);
        if (tj > 0.02) { const amp = tj * 0.42 * sm((t - 0.42) / 0.35), w = P.ph[i] * 9 + i * 1.7 + t * 14;       // вихри след отвора
          o.x += (Math.cos(w) * 0.8 + Math.sin(w * 0.37 + i)) * amp * 0.5; o.y += (Math.sin(w) * 0.8 + Math.cos(w * 0.53 + i * 0.7)) * amp * 0.5; o.z += Math.sin(w * 0.71) * amp * 0.2; }
        if (k !== K.AVJ) o.z = clamp(o.z, 0, 0.27);
        if (P.t[i] >= 1) { const dst = k === K.MVJ || k === K.ARJ ? K.LV : k === K.AVJ ? K.AO : K.LA; P.k[i] = dst; P.a[i] = P.da[i]; P.b[i] = P.db[i]; P.c[i] = P.dc[i]; P.tk[i] = Math.max(P.tk[i], tj); }
      }
      if ((k === K.LV || k === K.LA) && P.tk[i] > 0.01) { const w = P.ph[i] * 7 + i, a2 = P.tk[i] * 0.14; o.x += Math.sin(w) * a2; o.y += Math.cos(w * 1.3) * a2; P.tk[i] = Math.max(0, P.tk[i] - sim / 0.35); }
      // поява / изчезване
      if (P.out[i]) { P.sc[i] -= dt * 3; if (P.sc[i] <= 0) { P.k[i] = K.FREE; P.out[i] = 0; continue; } } else if (P.sc[i] < 1) P.sc[i] = Math.min(1, P.sc[i] + dt * 4);
      if (P.pk[i] > 0 && (k === K.LA || k === K.LV)) P.pk[i] = Math.max(0, P.pk[i] - sim / 1.5);
      const own = OWN[P.k[i]], base = own === 2 ? col.lv : own === 3 || k === K.AOX ? col.ao : col.la;
      col.c.copy(base); if (P.pk[i] > 0) col.c.lerp(col.pink, P.pk[i]);
      const tt = Math.max(tj, P.tk[i]); if (tt > 0.02) col.c.lerp(col.turb, tt * (0.35 + 0.45 * (0.5 + 0.5 * Math.sin(P.ph[i] * 5 + i))));
      const s = (0.4 + 0.6 * P.sc[i]) * (k === K.AOX ? 1 - 0.6 * clamp(P.a[i] - 0.45, 0, 0.35) / 0.35 : 1);
      ctx.eul.set(P.ph[i] * 0.35 + i * 0.91, i * 1.7, P.ph[i] * 0.21 + i * 0.37); M4.makeRotationFromEuler(ctx.eul); M4.scale(ctx.sv.set(s, s, s)); M4.setPosition(o.x, o.y, o.z);
      im.setMatrixAt(j, M4); col.c.multiplyScalar(0.9 + 0.2 * ((i * 0.618) % 1)); im.setColorAt(j, col.c); j++;
    }
    im.count = j; im.instanceMatrix.needsUpdate = true; if (im.instanceColor) im.instanceColor.needsUpdate = true;
  }

  // ---------- деформация и клапи по състоянието (униформи за шейдъра) ----------
  function applyGeom(ctx, S) {
    const s = Math.cbrt(clamp(S.V_lv, 8, 320) / 120), sR = Math.pow(s, 1.25), sL = Math.sqrt(s), sLa = clamp(Math.cbrt(clamp(S.V_la, 5, 400) / 50), 0.6, 1.8);
    ctx.sR = sR; ctx.sL = sL; ctx.sLa = sLa;
    const p = S.p || {}, raw = S.raw || {}, sim = ctx.simDt, kf = 1 - Math.exp(-sim / 0.015), ms = num(p.Rmv, 0.004) > 0.02, tgt = S.mv_open > 0.5 ? 1 : 0;
    // митрална клапа: пружина (норма — критично затихване; МС — недозатихнала → „opening snap“ при отваряне)
    if (ctx.snapV) { ctx.om = tgt; ctx.omV = 0; ctx.oa = S.av_open > 0.5 ? 1 : 0; ctx.snapV = false; ctx.prevMo = tgt; ctx.prevAo = S.av_open > 0.5 ? 1 : 0; ctx.vibT = ctx.vibRT = 9; }
    else { const w = 2 * Math.PI * (ms ? 9 : 12), z = ms ? 0.28 : 1, n = Math.max(1, Math.ceil(sim / 0.002)), h = sim / n;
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
    if (ctx.U) { const U = ctx.U; U.uSR.value = sR; U.uSL.value = sL; U.uKla.value = clamp(sLa, 0.75, 1.45) - 1; const a = U.uAng.value; a[0] = aM; a[1] = -aM; a[2] = aT; a[3] = -aT; }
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
    updParticles(ctx, S, dt);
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
  // легенда по изгледа: розово само при регургитация (Rmr, Rar, пролапс)
  function legend(ctx, S) {
    const p = S.p || {}, mech = (ctx.st && ctx.st.mech) || "cyc", rg = num(p.Rmr, 1e9) < 1e3 || num(p.Rar, 1e9) < 1e3 || num(p.Vmvp, 0) > 0, key = mech + (rg ? 1 : 0);
    if (ctx.legKey === key) return; ctx.legKey = key;
    const el = ctx.G.cv.closest(".stage-card"), lg = el && el.querySelector(".legend"); if (!lg) return;
    lg.innerHTML = legFor(mech, rg).map(([c, l, sh]) => `<span><i class="${sh || "dot"}" style="background:${c}"></i>${TT(l)}</span>`).join("");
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
