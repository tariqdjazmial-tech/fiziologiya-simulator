/* ===== cardio: 3D — сърдечен цикъл във фронтален (4-кухинен) разрез. САМО рендерира getState(). =====
   Модел (и в двата режима): „Cardiac Anatomy: Other Half Apical 4 Chamber“ (eLearningUMCG, CC BY) — фотограметрия на истински
   човешки препарат (ORG.load("heart_a4c"), цветове по върхове). „Реалистичен“: ORG.env (RoomEnvironment, ACES) + clearcoat;
   „Опростен“: същият препарат, матов, само насочени светлини. Върхът е долу, ЛК вдясно от зрителя (фронтален анатомичен изглед).
   1 единица ≈ 3,7 cm (ЛК от върха до митралния пръстен ≈ 7,7 cm).
   Анимация (деформация във вершинния шейдър, по getState()):
     ЛК — кухината се свива около централната си линия (измерена от препарата), ендокардът се мести повече от епикарда (стената се удебелява);
     ЛП — мащаб по V_la; истинските митрални и трикуспидални платна (с хордите) се завъртат около пръстена по mv_open
     (пружина; при МС — ограничено отваряне и „opening snap“; при МР — непълно затваряне; при MVP — пролапс в ЛП, щом V_lv < Vmvp).
   Кръвта не е показана (кухините — тъмен, влажен ендокард, както на срязан препарат). Деформацията е във вершинния шейдър
   (нормалите — от деформацията), всички входове минават през Catmull–Rom между биновете и критично затихнали пружини (C¹).
   Движение: надлъжно скъсяване (MAPSE ≈ 1,2 cm, върхът неподвижен), радиално удебеляване, торзия ≈12°, ДК по-надлъжно (TAPSE),
   ЛП/ДП по V_la, по-сферична ЛК при ИВК (същия обем).
   Големи съдове (VES, процедурни тръби със стена, в тона на препарата): ГКВ/ДКВ → ДП, 4 белодробни вени → ЛП (отзад), аорта и белодробен
   ствол (→ дясна/лява бел. артерия) — предни: виждат се зад равнината на среза, над предсърдията, срязани наполовина. Следват същата
   деформация (defP); аортата пулсира по P_ao (spec.visual_map), стволът — по изтласкването на ДК, вените — леко.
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
  const LOW = () => (typeof LOWGPU !== "undefined" && !!LOWGPU) || (typeof navigator !== "undefined" && navigator.maxTouchPoints > 1 && /Mac|iPad/.test(navigator.platform || navigator.userAgent));   // iPadOS се представя като Mac

  // ---------- цветове (ZC / 3D_API.md; без зелено и жълто) ----------
  const C = { red: "#e03131", dark: "#7a1a1a", blue: "#1c7ed6", vio: "#9c36b5", teal: "#0c8599", pink: "#c2566b", org: "#e8590c", gray: "#868e96", g2: "#495057" };
  // пътища на потока (4D flow): 0 ляво сърце (оксигенирана), 1 дясно (дезоксигенирана), 2/3 регургитантни струи (МР / АР; розово — като в легендата)
  const FL_COL = [["#e5484d", "#ff8a8f"], ["#2f5fb3", "#4c7fd6"], [C.pink, "#e48a9c"], ["#e8849a", "#dc6a87"]];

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
    title: L("Сърдечен цикъл в 3D: фазите и клапите", "Cardiac cycle in 3D: phases and valves"),
    intro: L("Клапите нямат собствени мускули: отваря ги и ги затваря само разликата в налягането от двете им страни. Атриовентрикуларните — митрална (МК) и трикуспидална (ТК) — са отворени, докато налягането в предсърдието е над камерното, тоест през пълненето. Полулунните — аортна (АК) и белодробна (БК) — са отворени, докато камерното налягане е над артериалното, тоест през изтласкването. В двете изоволумични фази и четирите са затворени. Затварянето на МК и ТК дава I тон (S1), а на АК и БК — II тон (S2). В сцената виждаш разрез през четирите кухини на истинско човешко сърце. Лентите показват пътя на кръвта: червено — ляво сърце, синьо — дясно, розово — връщане назад при регургитация; по-широка лента значи по-голям дебит. Панелът вляво показва всяка клапа и неравенството, което я държи отворена или затворена. Опростено: дясното сърце следва нормален профил по времето на лявото.", "Valves have no muscles of their own: only the pressure difference across them opens and closes them. The atrioventricular valves — mitral (MV) and tricuspid (TV) — are open while atrial pressure exceeds ventricular pressure, that is, during filling. The semilunar valves — aortic (AV) and pulmonary (PV) — are open while ventricular pressure exceeds arterial pressure, that is, during ejection. In the two isovolumic phases all four are closed. Closure of the MV and TV gives the first sound (S1); closure of the AV and PV gives the second (S2). The scene is a four-chamber cut through a real human heart. The ribbons trace the blood path: red — left heart, blue — right heart, pink — backflow in regurgitation; a wider ribbon means a higher flow. The panel on the left shows each valve and the inequality that keeps it open or closed. Simplified: the right heart follows a normal profile on the left heart's timing."),
    introS: L("Същият 4-кухинен препарат с по-проста светлина (без отражения от среда). Всяка фаза е отделен етап; клапите (МК, ТК и трите полулунни платна на АК и БК) се отварят и затварят по модела, а панелът вляво показва кои са отворени. Пътят на кръвта е показан с ленти (4D flow) — от кухите и белодробните вени до аортата и белодробния ствол. Всяка фаза се пуска забавено от последния цикъл.",
      "The same four-chamber specimen with simpler lighting (no environment reflections). Each phase is a separate stage; the valves (MV, TV and the three semilunar cusps of the AV and PV) open and close according to the model, and the panel on the left shows which are open. The path of blood is shown with ribbons (4D flow) — from the venae cavae and pulmonary veins to the aorta and pulmonary trunk. Each phase is replayed in slow motion from the last cycle."),
    mA: L("Фазите", "The phases"), mB: L("Криви и клапи", "Curves and valves"), cA: L("Един удар", "One beat"), cB: L("Wiggers, PV, патология", "Wiggers, PV, pathology"),
    lv: L("ЛК", "LV"), la: L("ЛП", "LA"), ao: L("Аорта", "Aorta"), mvl: L("Митрална клапа", "Mitral valve"), avl: L("Аортна клапа", "Aortic valve"), pvl: L("Бел. вени", "Pulm. veins"),
    pLV: L("P ЛК # mmHg", "LV P # mmHg"), pAO: L("P ао # mmHg", "Aortic P # mmHg"), pLA: L("P ЛП # mmHg", "LA P # mmHg"), qMV: L("Q митр. # mL/s", "Q mitral # mL/s"), qAV: L("Q аорт. # mL/s", "Q aortic # mL/s"),
    grad: L("градиент # mmHg", "gradient # mmHg"), rf: L("регург. # %", "regurg. # %"), back: L("обратна струя", "backflow jet"),
    slow: L("забавено ×# (етапът ×#) · t = # s", "slowed ×# (stage ×#) · t = # s"), live: L("на живо · t = # s", "live · t = # s"), rec: L("запис на цикъла…", "recording the cycle…"),
    hint: L("избери пресет „Аортна стеноза“ или „Митрална регургитация“", "choose the “Aortic stenosis” or “Mitral regurgitation” preset"),
    phase: L("Фаза #", "Phase #"), sPh: L("Фаза", "Phase"), sV: L("Обем ЛК", "LV volume"), sP: L("P ЛК / аорта", "LV / aortic P"), sPla: L("P ЛП", "LA P"), sQ: L("Q митр. / аорт.", "Q mitral / aortic"),
    sSV: L("Ударен обем", "Stroke volume"), sSW: L("Ударна работа", "Stroke work"), sEF: L("EF", "EF"), sGr: L("Градиент ЛК–аорта", "LV–aorta gradient"), sRF: L("Регургитантна фракция", "Regurgitant fraction"),
    wT: L("Wiggers: ЛК, аорта, ЛП", "Wiggers: LV, aorta, LA"), pvT: L("PV примка на ЛК", "LV PV loop"), Vlv: L("V ЛК", "LV V"), Plv: L("P ЛК", "LV P"), Pao: L("P ао", "Aortic P"), Pla: L("P ЛП", "LA P"),
    vax: L("обем ЛК, mL", "LV volume, mL"), pax: L("P ЛК, mmHg", "LV P, mmHg"), sv: L("SV = # mL", "SV = # mL"), sw: L("SW = # J", "SW = # J"), vw: L("v-вълна", "v wave"), aw: L("a-вълна", "a wave"),
    gr: L("градиент", "gradient"), prev: L("преди", "before"),
    tvl: L("Трикуспидална клапа", "Tricuspid valve"), pvv: L("Белодробна клапа", "Pulmonary valve"), lvot: L("изходен тракт", "outflow tract"),
    rv: L("ДК", "RV"), pt: L("Бел. ствол", "Pulm. trunk"), svc: L("ГКВ", "SVC"), ivc: L("ДКВ", "IVC"),
    arj: L("АР струя", "AR jet"), msj: L("МС струя", "MS jet"), asj: L("АС струя", "AS jet")
  };
  const PH = ["", L("изоволумично съкращение", "isovolumic contraction"), L("бързо изтласкване", "rapid ejection"), L("бавно изтласкване", "reduced ejection"),
    L("изоволумична релаксация", "isovolumic relaxation"), L("бързо пълнене", "rapid filling"), L("диастаза", "diastasis"), L("предсърдна систола", "atrial systole")];
  // легенда: само цветовете, които са в сцената (по изглед; розовото — само при регургитация)
  const LGR = {
    endo: ["#5e1a22", L("ендокард, кухини (без кръв)", "endocardium, chambers (no blood)"), "box"],
    tis: ["#6e2a28", L("миокард, стени на съдовете (срез)", "myocardium, vessel walls (cut)"), "box"],
    valv: ["#b88488", L("клапи и хорди", "valves and chordae"), "box"], act: [C.red, L("съкращение (светене)", "contraction (glow)"), "box"],
    art: [FL_COL[0][0], L("оксигенирана кръв (ляво сърце)", "oxygenated blood (left heart)")], ven: [FL_COL[1][0], L("дезоксигенирана кръв (дясно сърце)", "deoxygenated blood (right heart)")],
    rg: ["#e8849a", L("регургитация (струя)", "regurgitant jet")]
  };
  const LG = {
    red: [C.red, L("кръв, P ЛК", "blood, LV P")], pink: [C.pink, L("регургитация", "regurgitation")], vio: [C.vio, L("ЛП, P ЛП", "LA, LA P"), "box"],
    gA: [C.g2, L("аорта, бел. вени", "aorta, pulm. veins"), "box"], gB: [C.g2, L("аорта, EDPVR", "aorta, EDPVR"), "box"], valA: [C.gray, L("клапи", "valves"), "box"], valB: [C.gray, L("клапи, ESPVR", "valves, ESPVR"), "box"],
    teal: [C.teal, L("обем ЛК (контур)", "LV volume (contour)")], tealB: [C.teal, L("V ЛК", "LV V")], blue: [C.blue, L("P аорта", "aortic P")]
  };
  const LGc = { red: [C.red, L("P ЛК, PV примка", "LV P, PV loop")], gB: [C.g2, "EDPVR", "box"] };
  const legFor = (mech, tb, rg) => (mech === "curves" ? [LGc.red, LG.blue, LG.vio, LG.tealB, LG.valB, LGc.gB] : [LGR.tis, LGR.endo, LGR.valv, LGR.act, LGR.art, LGR.ven].concat(rg ? [LGR.rg] : []));
  const isReal = () => !(typeof MK !== "undefined" && MK.real === false);
  const LEG = legFor("cyc", false);
  [LGR, LGc].forEach(G_ => Object.keys(G_).forEach(k => { const [c, bg, sh] = G_[k], i = `<i class="${sh || "dot"}" style="background:${c}"></i>`; if (EN[bg]) EN[i + bg] = i + EN[bg]; }));
  Object.keys(LG).forEach(k => { const [c, bg, sh] = LG[k], i = `<i class="${sh || "dot"}" style="background:${c}"></i>`; EN[i + bg] = i + EN[bg]; });   // i18n превежда целия <span>
  // етапите — от spec.json (t, short, badge, d)
  const SD = [
    ["Изоволумично съкращение", "Isovolumic contraction", "Изоволумно", "Isovolumic", "1",
      "Камерите се съкращават и P<sub>ЛК</sub> надминава P<sub>ЛП</sub>: <b>митралната и трикуспидалната клапа се затварят</b> (S1). Аортната и белодробната още са затворени — обемът (≈120 mL) не се мени, а P<sub>ЛК</sub> расте бързо от ≈8 до ≈80 mmHg.",
      "The ventricles contract and P<sub>LV</sub> exceeds P<sub>LA</sub>: <b>the mitral and tricuspid valves close</b> (S1). The aortic and pulmonary valves are still closed — the volume (≈120 mL) stays the same while P<sub>LV</sub> rises rapidly from ≈8 to ≈80 mmHg."],
    ["Бързо изтласкване", "Rapid ejection", "Бързо изтл.", "Rapid eject.", "2",
      "Щом P<sub>ЛК</sub> надмине аортното (≈80 mmHg), <b>аортната и белодробната клапа се отварят</b> (дясната — при ≈10 mmHg). Митралната и трикуспидалната са затворени. За първата трета от изтласкването излизат ≈70% от ударния обем; P<sub>ЛК</sub> и P<sub>ао</sub> стигат ≈120 mmHg.",
      "Once P<sub>LV</sub> exceeds aortic pressure (≈80 mmHg), <b>the aortic and pulmonary valves open</b> (the right one at ≈10 mmHg). The mitral and tricuspid valves are closed. About 70% of the stroke volume leaves in the first third of ejection; P<sub>LV</sub> and P<sub>ao</sub> reach ≈120 mmHg."],
    ["Бавно изтласкване", "Reduced ejection", "Бавно изтл.", "Slow eject.", "3",
      "<b>Аортната и белодробната клапа остават отворени</b>, митралната и трикуспидалната — затворени. През последните две трети от изтласкването излизат другите ≈30%: потокът отслабва, P<sub>ЛК</sub> пада малко под P<sub>ао</sub> (инерция на кръвта), а ЛК стига ≈50 mL (ESV).",
      "<b>The aortic and pulmonary valves stay open</b>, the mitral and tricuspid closed. The remaining ≈30% leaves during the last two thirds of ejection: flow weakens, P<sub>LV</sub> falls slightly below P<sub>ao</sub> (blood momentum), and the LV reaches ≈50 mL (ESV)."],
    ["Изоволумична релаксация", "Isovolumic relaxation", "Релаксация", "Relaxation", "4",
      "Камерите се отпускат и P<sub>ЛК</sub> пада под P<sub>ао</sub>: <b>аортната, после белодробната клапа се затварят</b> (S2, инцизура). Митралната и трикуспидалната още са затворени — обемът остава ≈50 mL, а P<sub>ЛК</sub> пада бързо от ≈100 до ≈5 mmHg.",
      "The ventricles relax and P<sub>LV</sub> falls below P<sub>ao</sub>: <b>the aortic, then the pulmonary valve close</b> (S2, incisura). The mitral and tricuspid valves are still closed — the volume stays ≈50 mL while P<sub>LV</sub> falls rapidly from ≈100 to ≈5 mmHg."],
    ["Бързо пълнене", "Rapid filling", "Бързо пълнене", "Rapid filling", "5",
      "Щом P<sub>ЛК</sub> падне под P<sub>ЛП</sub>, <b>митралната и трикуспидалната клапа се отварят</b>; аортната и белодробната са затворени. Кръвта, събрана в предсърдията през систолата, нахлува в камерите: в първата трета на диастолата става основната част от пълненето.",
      "Once P<sub>LV</sub> falls below P<sub>LA</sub>, <b>the mitral and tricuspid valves open</b>; the aortic and pulmonary valves are closed. Blood stored in the atria during systole rushes into the ventricles: most of the filling occurs in the first third of diastole."],
    ["Диастаза (бавно пълнене)", "Diastasis (slow filling)", "Диастаза", "Diastasis", "6",
      "Средната трета на диастолата: P<sub>ЛП</sub> и P<sub>ЛК</sub> почти се изравняват и притокът е малък — само кръвта, която тече от вените направо през предсърдията. <b>Митралната и трикуспидалната клапа са отворени</b> (платната се притварят), аортната и белодробната — затворени.",
      "The middle third of diastole: P<sub>LA</sub> and P<sub>LV</sub> nearly equalize and inflow is small — only the blood flowing from the veins straight through the atria. <b>The mitral and tricuspid valves are open</b> (the leaflets drift partly closed), the aortic and pulmonary closed."],
    ["Предсърдна систола", "Atrial systole", "Предсърдие", "Atrium", "7",
      "След P-вълната предсърдията се съкращават (a-вълна: ЛП ≈7–8, ДП ≈4–6 mmHg) и добавят ≈20% от пълненето. <b>Митралната и трикуспидалната клапа са отворени</b>, аортната и белодробната — затворени. ЛК стига крайния диастолен обем ≈120 mL.",
      "After the P wave the atria contract (a wave: LA ≈7–8, RA ≈4–6 mmHg) and add ≈20% of the filling. <b>The mitral and tricuspid valves are open</b>, the aortic and pulmonary closed. The LV reaches its end-diastolic volume of ≈120 mL."],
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
  // етап → фаза за забавения прозорец (spec: phase 1–7; по една фаза на етап)
  const NC = 7, WIN = [[1], [2], [3], [4], [5], [6], [7], null, null, null];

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

  // камера по етап (x, y, z цел, r, θ, φ): началната показва целия препарат с дъгата; всеки фазов етап плавно приближава (flyTo)
  // клапите, за които говори: МК и ТК (AV пръстените — платната и хордите) или АК и БК (корените над предсърдията), с малко контекст.
  // Телефон (портрет): по-далече (FOC_P), за да се виждат двете клапи в тесния кадър.
  const CAM0 = [0.0, 0.55, 0, 8.1, 0.04, 1.55], F_AV = [-0.36, 0.3, 0, 4.5, 0.04, 1.55], F_SL = [-0.2, 1.6, 0, 4.5, 0.04, 1.52];
  const FOC_R = [F_AV, F_SL, [-0.15, 1.65, 0, 5.0, 0.04, 1.52], F_SL, F_AV, [-0.36, 0.3, 0, 4.9, 0.04, 1.55], [-0.36, 0.5, 0, 5.2, 0.04, 1.55]];
  const FOC_P = [1.4, 1.05, 1.05, 1.05, 1.4, 1.4, 1.4];
    // ---------- cfg за stageViewer ----------
  function mkCfg(H, id, h) {
    return {
      id, title: TX.title, intro: isReal() ? TX.intro : TX.introS, h: h || 460, dur: 5,
      cam: { r: CAM0[3], th: CAM0[4], phi: CAM0[5], target: CAM0.slice(0, 3), min: 2.5, max: 18, fov: 38 },
      foc: {
        // целият препарат (≈4 × 4 ед.) винаги в кадър; етапът само леко измества/завърта към структурата от текста
        cyc: FOC_R,
        curves: [0, 1, 2].map(() => [-3.2, 0.15, 0, 8.4, 0.06, 1.55])
      },
      legend: LEG,
      mechs: [{ key: "cyc", label: TX.mA, center: TX.cA, stages: STG.slice(0, NC) }, { key: "curves", label: TX.mB, center: TX.cB, stages: STG.slice(NC) }],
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
    const e3 = ax.clone().cross(e1).normalize(); for (let i = 0; i < PFU.length; i++) DCZ[i] = (PFZ[i] - A.z - ax.z * PFU[i] * Lv) / e3.z;
    ctx.raC = V3(Lm.tv).addScaledVector(V3(Lm.raN), 0.6);
    Object.assign(ctx, { A, mv, la, ax, Lv, e1, e3, q2, nM, e1M, yL, q1L, q2L, RA, rax, Lr, lvot: V3(Lm.lvot), dep: Lm.dep, aoRk: Lm.aoR * 0.62 });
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
    if (low && G.ren && G.ren.setPixelRatio) { const ph = Math.min(screen.width, screen.height) < 600; G.ren.setPixelRatio(Math.min(window.devicePixelRatio || 1, ph ? 1.25 : 1.5)); }   // iPad ≤1,5, телефон ≤1,25
    ctx.low = low; ctx.rec = mkBuf(); ctx.play = mkBuf(); ctx.ghost = { V: new Float32Array(NB), P: new Float32Array(NB), ok: false }; ctx.lastTc = -1; ctx.sig = null;
    ctx.S = {}; ctx.frame = 0; ctx.tl = 0; ctx.hold = 0; ctx.stgKey = -1; ctx.om = 0; ctx.omV = 0; ctx.oa = 0; ctx.omax = 1; ctx.vib = 0; ctx.vibT = 9; ctx.vibA = 0; ctx.vibR = 0; ctx.vibRT = 9;
    ctx.dMV = new T.Vector3(); ctx.dAV = new T.Vector3(); ctx.mvD = new T.Vector3(); ctx.avD = new T.Vector3();
    ctx.tv = new T.Vector3(); ctx.tv2 = new T.Vector3(); ctx.tv3 = new T.Vector3(); ctx.tv4 = new T.Vector3(); ctx.tv5 = new T.Vector3(); ctx.sR = 1; ctx.sL = 1; ctx.sLa = 1; ctx.dl = 0;
    ctx.RT = { rt: { ver: -1, T: 0.833, t1: 0, t2: 0.05, t4: 0.36, t5: 0.44, t7: 0.74, ia: 0.08 }, tl: new Float64Array(8).fill(-1), lph: 0 };
    ctx.RQ = { qtv: 0, qpa: 0, qvc: 0, tvO: 0, pvO: 0 };
    ctx.VS = { st: [0, 0, 0, 0], o: [0, 0, 0, 0], fl: [-9, -9, -9, -9], snd: "", sndT: -9, K: [{}, {}, {}, {}], init: false };   // клапи МК, ТК, АК, БК: състояние, отвореност, момент на затваряне
    frames(ctx, T);
    buildHUD(ctx, T, G);
    ctx.lp = []; for (let i = 0; i < 6; i++) ctx.lp.push(["", new T.Vector3()]); ctx.labOut = [];
    if (typeof ORG === "undefined") { console.warn("cardio-3d: няма ORG"); return; }
    // „Реалистичен“: осветление от среда (RoomEnvironment, ACES) и влажен clearcoat; „Опростен“: същият препарат, само насочени светлини, матов
    if (REAL) ORG.env(G).catch(() => null).then(() => { if (!ctx.dead) G.ren.toneMappingExposure = 1.0; });
    ctx.orgOpt = REAL ? { deepen: -0.24, variation: 0.3, dark: 0.5, tint: [0.8, 0.62, 0.65], scale: 9.0, clearcoat: 0.25, env: 0.5, roughness: 0.8 } : { clearcoat: 0, roughness: 0.82, variation: 0.06, deepen: -0.14 };
    ORG.load("heart_a4c", ctx.orgOpt).then(g => { if (!ctx.dead) loadA4(ctx, T, sc, g); else g.userData.dispose(); })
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
    const U = ctx.U = { uA: { value: ctx.A.clone() }, uAx: { value: ctx.ax.clone() }, uE1: { value: ctx.e1.clone() }, uE3: { value: ctx.e3.clone() }, uLv: { value: ctx.Lv },
      uRA: { value: ctx.RA.clone() }, uRx: { value: ctx.rax.clone() }, uLr: { value: ctx.Lr }, uSR: { value: 1 }, uSL: { value: 1 }, uSRr: { value: 1 }, uSLr: { value: 1 },
      uLc: { value: ctx.la.clone() }, uRc: { value: ctx.raC.clone() }, uKla: { value: 0 }, uTw: { value: 0 }, uWv: { value: 0 },
      uH: { value: LMA.hinge.map(V3) }, uAng: { value: new T.Vector4() }, uBl: { value: new T.Vector4() }, uPu: { value: PFU.slice() },
      uPf: { value: PFU.map((_, i) => new T.Vector4(PFO[i], PFA[i], DCZ[i], PFB[i])) }, uRcR: { value: RVR.slice() } };
    const meshes = []; g.traverse(o => { if (o.isMesh) meshes.push(o); });
    ctx.items = [];
    meshes.forEach(o => {
      const nm = o.name || (o.parent && o.parent.name) || "", src = o.geometry, n = src.attributes.position.count;
      if (n < 20) { o.material.dispose(); return; }
      if (/^Object_11$/.test(nm)) return;   // собственото пънче на аортата в препарата стърчи хоризонтално назад → махнато; дъгата продължава в процедурна низходяща аорта (VES ao)
      // собствено копие с обикновени Float32 масиви (кешът на ORG не се пипа)
      const geo = new T.BufferGeometry();
      ["position", "normal", "color"].forEach(kk => { const at = src.attributes[kk]; if (!at) return; const is = at.itemSize, ar = new Float32Array(at.count * is), A = at.array,
          q = at.normalized ? (A instanceof Uint8Array ? 1 / 255 : A instanceof Int8Array ? 1 / 127 : A instanceof Uint16Array ? 1 / 65535 : A instanceof Int16Array ? 1 / 32767 : 1) : 1;   // квантован GLB → float
        for (let i = 0; i < at.count; i++) { ar[i * is] = at.getX(i) * q; if (is > 1) ar[i * is + 1] = at.getY(i) * q; if (is > 2) ar[i * is + 2] = at.getZ(i) * q; if (is > 3) ar[i * is + 3] = at.getW(i) * q; }
        if (q !== 1 && kk === "normal") for (let i = 0; i < at.count; i++) { const x = ar[3 * i], y = ar[3 * i + 1], z = ar[3 * i + 2], l = Math.hypot(x, y, z) || 1; ar[3 * i] = x / l; ar[3 * i + 1] = y / l; ar[3 * i + 2] = z / l; }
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
      const LF = new Float32Array(n);
      if (LD) {   // нормирано разстояние от шарнира по платното (0 → 1 свободен ръб); хордите — 0
        const mx = [0, 0, 0, 0, 0]; for (let i = 0; i < n; i++) if (LD[i] > mx[DV[4 * i]]) mx[DV[4 * i]] = LD[i];
        for (let i = 0; i < n; i++) LF[i] = LD[i] > 0 && mx[DV[4 * i]] > 0 ? LD[i] / mx[DV[4 * i]] : 0;
      }
      geo.setAttribute("dv", new T.BufferAttribute(DV, 4)); geo.setAttribute("wra", new T.BufferAttribute(WR, 1)); geo.setAttribute("rgw", new T.BufferAttribute(RG, 2));
      geo.setAttribute("lf", new T.BufferAttribute(LF, 1)); geo.computeBoundingSphere();
      const used = ctx.mUsed || (ctx.mUsed = new Set()); let m = o.material; if ((isMV || isTV) && used.has(m)) m = m.clone(); used.add(m); m.side = T.DoubleSide;
      const ob = m.onBeforeCompile;
      m.onBeforeCompile = (sh, r) => { if (ob) ob(sh, r); sh.uniforms.uAct = ctx.uAct; Object.assign(sh.uniforms, ctx.U);
        // vOP (покойна позиция) идва от ORG.material (organs.js: „varying vec3 vOP“ + „vOP=position“ в двата шейдъра); ако го няма — добавя се тук (без двойна декларация)
        if (!/varying vec3 vOP/.test(sh.vertexShader)) { sh.vertexShader = sh.vertexShader.replace("#include <common>", "#include <common>\nvarying vec3 vOP;").replace("#include <begin_vertex>", "#include <begin_vertex>\nvOP = position;"); }
        if (!/varying vec3 vOP/.test(sh.fragmentShader)) sh.fragmentShader = sh.fragmentShader.replace("#include <common>", "#include <common>\nvarying vec3 vOP;");
        sh.vertexShader = sh.vertexShader.replace("#include <common>", "#include <common>\nattribute vec2 rgw; attribute float cav, cut; varying vec2 vRg; varying float vCv, vCt, vAt, vVl;\n" + DEF_GLSL)
          .replace("#include <beginnormal_vertex>", "#include <beginnormal_vertex>\n gQ0 = defP(position);" +
            "\n { vec3 n0 = normalize(objectNormal), t1 = normalize(cross(n0, abs(n0.x) < 0.9 ? vec3(1.0, 0.0, 0.0) : vec3(0.0, 1.0, 0.0))), t2 = cross(n0, t1);" +
            " vec3 nn = cross(defP(position + 0.01 * t1) - gQ0, defP(position + 0.01 * t2) - gQ0); if (length(nn) > 1e-9) { nn = normalize(nn); objectNormal = dot(nn, n0) < 0.0 ? -nn : nn; } }")   // нормали от деформацията (крайни разлики) — и на iPad
          .replace("#include <begin_vertex>", "#include <begin_vertex>\nvRg = rgw; vCv = cav; vCt = cut; vVl = dv.x > 0.5 ? 1.0 : 0.0; vAt = clamp(rgw.y + wra, 0.0, 1.0) * (1.0 - vVl); transformed = gQ0;");
        sh.fragmentShader = sh.fragmentShader.replace("#include <common>", "#include <common>\nuniform vec2 uAct; varying vec2 vRg; varying float vCv, vCt, vAt, vVl;\n" + CAP_GLSL(ctx.low))
          // тъкан: по-малко наситена, към тъмно червено-кафяво (препарат); запечените в цветовете отблясъци (светло и сиво) → тъкан;
          // срез: процедурен миокард (CAP_GLSL); кухини: тъмен ендокард, матов; предсърдия: без лъскави петна
          .replace("#include <roughnessmap_fragment>", "#include <roughnessmap_fragment>\n float capW = 0.0; vec2 capN = vec2(0.0); capTissue(vOP, diffuseColor.rgb, roughnessFactor, capW, capN);" +
            "\n roughnessFactor = mix(roughnessFactor, 0.62, vCv * (1.0 - capW)); roughnessFactor = mix(roughnessFactor, 0.9, vAt * (1.0 - capW)); diffuseColor.rgb *= mix(vec3(1.0), vec3(0.42, 0.24, 0.25), vCv * (1.0 - capW));")
          .replace("#include <normal_fragment_maps>", "#include <normal_fragment_maps>\n if (capW > 0.001) normal = normalize(normal + capW * (viewMatrix * vec4(capN, 0.0, 0.0)).xyz);")   // релеф на снопчетата
          .replace("#include <lights_physical_fragment>", "#include <lights_physical_fragment>\n#ifdef CLEARCOAT\n material.clearcoat = mix(material.clearcoat, 0.12, vCv) * (1.0 - 0.9 * vAt * (1.0 - capW)); material.clearcoat = mix(material.clearcoat, 0.3, capW); material.clearcoatRoughness = mix(material.clearcoatRoughness, 0.4, max(vCv, capW));\n#endif")
          .replace("#include <aomap_fragment>", "#include <aomap_fragment>\n reflectedLight.indirectDiffuse *= mix(1.0, 0.45, vCv * (1.0 - capW)); reflectedLight.directDiffuse *= mix(1.0, 0.75, vCv * (1.0 - capW));" +
            " reflectedLight.indirectSpecular *= mix(mix(0.5, 0.12, vCv), 0.35, capW) * (1.0 - 0.7 * vAt * (1.0 - capW)); reflectedLight.directSpecular *= 1.0 - 0.6 * max(vAt, vCv) * (1.0 - capW);")
          .replace("#include <emissivemap_fragment>", "#include <emissivemap_fragment>\n totalEmissiveRadiance += vec3(0.42, 0.035, 0.04) * (uAct.x * vRg.x + uAct.y * vRg.y);"); };
      m.customProgramCacheKey = () => "cardioA4";
      const mesh = new T.Mesh(geo, m); mesh.frustumCulled = false; mesh.userData.valve = isMV ? 1 : isTV ? 2 : 0;
      if (isMV || isTV) {   // платната: тънка влажна съединителна тъкан, леко прозрачна (розово-сиво, без кремаво)
        m.transparent = true; m.opacity = 0.84; m.depthWrite = true; mesh.renderOrder = 2; if (m.color) m.color.multiply(new T.Color(0x8e5a63));
        m.roughness = 0.6; if (m.clearcoat != null && m.clearcoat > 0) m.clearcoat = 0.25; }
      grp.add(mesh); ctx.items.push(mesh);
    });
    cavity(ctx, T);
    try { vessels(ctx, T, grp); raWall(ctx, T, grp); semilunar(ctx, T, grp); } catch (e) { console.warn("cardio-3d: vessels", e && e.message); }
    try { buildFlow(ctx, T, sc); } catch (e) { console.warn("cardio-3d: flow", e && e.message); }
    ctx.real = true;
  }
  // кухини (ендокард): дълбочина под местния ръб на среза — решетка от max z (покой), разширена с max-филтър ≈0,35 ед.
  function cavity(ctx, T) {
    const G = 0.05, X0 = -2.8, N = 112, R = 7, zm = new Float32Array(N * N).fill(-9), tmp = new Float32Array(N * N);
    const cell = (x, y) => { const a = Math.floor((x - X0) / G), b = Math.floor((y - X0) / G); return a < 0 || b < 0 || a >= N || b >= N ? -1 : b * N + a; };
    ctx.items.forEach(m => { if (m.userData.valve) return; const P = m.geometry.attributes.position.array; for (let i = 0; i < P.length; i += 3) { const k = cell(P[i], P[i + 1]); if (k >= 0 && P[i + 2] > zm[k]) zm[k] = P[i + 2]; } });
    ctx.zg = { fl: zm.slice(), rim: zm, cell };      // дъно (без разширяване) и ръб на среза — за пътищата на потока
    for (let b = 0; b < N; b++) for (let a = 0; a < N; a++) { let v = -9; for (let d = -R; d <= R; d++) { const q = a + d; if (q >= 0 && q < N && zm[b * N + q] > v) v = zm[b * N + q]; } tmp[b * N + a] = v; }
    for (let b = 0; b < N; b++) for (let a = 0; a < N; a++) { let v = -9; for (let d = -R; d <= R; d++) { const q = b + d; if (q >= 0 && q < N && tmp[q * N + a] > v) v = tmp[q * N + a]; } zm[b * N + a] = v; }
    ctx.items.forEach(m => { const P = m.geometry.attributes.position.array, n = P.length / 3, C = new Float32Array(n);
      if (!m.userData.valve) for (let i = 0; i < n; i++) { const k = cell(P[3 * i], P[3 * i + 1]); C[i] = k < 0 ? 0 : sm2(0.05, 0.3, zm[k] - P[3 * i + 2]); }
      m.geometry.setAttribute("cav", new T.BufferAttribute(C, 1)); });
    capField(ctx, T, ctx.zg.fl, N, X0, G);
  }
  // ---------- големите съдове: една мрежа (VES), същата деформация като препарата (defP) + радиално пулсиране по съд ----------
  // Върхове по пръстени: външна стена (адвентиция), вътрешна (интима), срез на стената (равнината на препарата и крайните срези).
  // vq = (номер на съда, вид: 0 външна, 1 лумен, 2…3 срез — от лумена към адвентицията); vr = радиален вектор от оста (пулсиране).
  // Цветове по върхове в пространството на цветовете на препарата (минават през същия ORG.material и същото тониране).
  const VCOL = [[[0.23, 0.05, 0.058], [0.19, 0.042, 0.05], [0.34, 0.12, 0.11]], [[0.32, 0.085, 0.085], [0.32, 0.11, 0.11], [0.5, 0.23, 0.21]]];   // [вена, артерия] × [външна, лумен, срез]
  const WCUT = [[0.17, 0.04, 0.045], [0.24, 0.07, 0.07]];   // ръб на прозореца в корена: тонът на стената, малко по-тъмен (без светли ивици)
  function vessels(ctx, T, grp, ghost) {
    const low = ctx.low, K = low ? 18 : 30, s = PX.s;
    const P = [], NR = [], VR = [], VQ = [], CL = [], DV = [], WR = [], IDX = [];
    const push = (p, n, r, vid, ty, col) => {
      P.push(p.x, p.y, p.z); NR.push(n.x, n.y, n.z); VR.push(r.x, r.y, r.z); VQ.push(vid, ty); CL.push(col[0], col[1], col[2]);
      const mx = (DCT * p.x + DST * p.y) / s + PX.C0[0], my = (-DST * p.x + DCT * p.y) / s + PX.C0[1];          // тежести на деформацията (както в loadA4)
      DV.push(0, 0, (1 - sm2(-0.42, -0.3, my)) * (1 - sm2(0.0, 0.12, mx)), sm2(0.04, 0.17, mx)); WR.push((1 - sm2(-0.4, -0.28, my)) * sm2(0.05, 0.17, mx));
      return P.length / 3 - 1;
    };
    const tri = (a, b, c) => {   // ориентация по нормалите (DoubleSide → правилна светлина и от двете страни)
      const ax = P[3 * a], ay = P[3 * a + 1], az = P[3 * a + 2], ux = P[3 * b] - ax, uy = P[3 * b + 1] - ay, uz = P[3 * b + 2] - az, vx = P[3 * c] - ax, vy = P[3 * c + 1] - ay, vz = P[3 * c + 2] - az;
      const cx = uy * vz - uz * vy, cy = uz * vx - ux * vz, cz = ux * vy - uy * vx, nx = NR[3 * a] + NR[3 * b] + NR[3 * c], ny = NR[3 * a + 1] + NR[3 * b + 1] + NR[3 * c + 1], nz = NR[3 * a + 2] + NR[3 * b + 2] + NR[3 * c + 2];
      if (cx * nx + cy * ny + cz * nz < 0) IDX.push(a, c, b); else IDX.push(a, b, c);
    };
    const V3 = a => new T.Vector3(a[0], a[1], a[2]), q = new T.Vector3(), rr = new T.Vector3(), nn = new T.Vector3(), zN = new T.Vector3(0, 0, 1);
    VES.forEach((V, vid) => {
      if (!V.gh !== !ghost) return;   // полупрозрачните (предни) съдове — отделна мрежа
      const cu = new T.CatmullRomCurve3(V.p.map(V3), false, "centripetal"), len = cu.getLength(), nS0 = Math.max(8, Math.round(len * (low ? 9 : 16))), SUB = V.zs != null || V.win ? 4 : 1, nS = nS0 * SUB, fr = cu.computeFrenetFrames(nS, false);   // при среза: 4× по-гъсти пръстени в зоната на пресичане (гладък контур)
      const col = VCOL[V.a], tE = cu.getTangentAt(1), pE = cu.getPointAt(1);
      let nE = null; if (V.e1) { let lam = 1; do { nE = tE.clone().addScaledVector(V3(V.e1), lam).normalize(); lam *= 0.7; } while (nE.dot(tE) < 0.55 && lam > 0.05); }   // наклонът не бива да е почти успореден на оста
      // пръстени; при равнина на среза (zs) — само дъгата зад нея (z ≤ zs), отделно за външния и вътрешния радиус
      const R = [];
      const ring = (u, n, b) => { const c = cu.getPointAt(u), t = cu.getTangentAt(u), f = (1 + (V.fl || 0) * (1 - sm(u / 0.22))) * (V.rs ? tab(V.rs.map(a => a[0]), V.rs.map(a => a[1]), u) : 1); return { u, c, t, n, b, ro: V.ro * f, ri: V.ri * f }; };
      const arc = (g, Rr) => {     // [θ0, θ1] на запазената дъга; null — няма
        if (V.win) {   // „прозорец“ в предната стена (корен): дъгата z − c.z > q·r е отстранена, с мек U-образен ръб по височината
          const W = V.win, y = g.c.y, w = g.u > W[4] ? 0 : sm((y - W[0]) / W[3]) * (1 - sm((y - W[1]) / W[3])), ph = Math.atan2(g.b.z, g.n.z);
          const al = w < 1e-3 || Math.hypot(g.n.z, g.b.z) < 1e-4 ? 0 : Math.acos(clamp(1 + (W[2] - 1) * w, -1, 1));
          return [ph + al, ph + 2 * Math.PI - al];
        }
        if (V.zs == null) return [0, 2 * Math.PI];
        const A = Rr * Math.hypot(g.n.z, g.b.z), ph = Math.atan2(g.b.z, g.n.z), qq = A > 1e-6 ? (V.zs - g.c.z) / A : 9;
        if (qq >= 1) return [ph, ph + 2 * Math.PI]; if (qq <= -1) return null; const al = Math.acos(qq); return [ph + al, ph + 2 * Math.PI - al];
      };
      for (let i = 0; i <= nS; i++) {
        const g = ring(i / nS, fr.normals[i], fr.binormals[i]); g.ao = arc(g, g.ro); g.ai = arc(g, g.ri);
        if (!g.ao) { R.length = 0; R.pre = g; continue; }
        const full = g.ao[1] - g.ao[0] > 6.28 && g.ai && g.ai[1] - g.ai[0] > 6.28;
        if (SUB > 1 && full && i % SUB && i !== nS && R.length) continue;
        if (R.pre && !R.length) {   // начало зад равнината: пръстен в точката, където външната стена я пресича (линейно по u)
          const a = R.pre, fa = a.c.z - a.ro * Math.hypot(a.n.z, a.b.z) - V.zs, fb = g.c.z - g.ro * Math.hypot(g.n.z, g.b.z) - V.zs, lam = fa / Math.max(fa - fb, 1e-6);
          const u0 = (i - 1 + lam) / nS, g0 = ring(u0, a.n.clone().lerp(g.n, lam).normalize(), a.b.clone().lerp(g.b, lam).normalize()), ph = Math.atan2(g0.b.z, g0.n.z) + Math.PI;
          g0.ao = [ph, ph]; g0.ai = [ph, ph]; g0.pt = true; R.push(g0);
        }
        R.push(g);
      }
      if (R.length < 2) return;
      const ids = [];
      R.forEach(g => {
        const o = [], inn = [], cut = [];
        for (const [surf, Rr, ar] of [[0, g.ro, g.ao], [1, g.ri, g.ai]]) {
          let a0, a1, Ru = Rr;
          if (ar) { a0 = ar[0]; a1 = ar[1]; } else {   // вътрешната стена е изцяло пред равнината: точка в стената, на равнината
            const h = Math.hypot(g.n.z, g.b.z); a0 = a1 = Math.atan2(g.b.z, g.n.z) + Math.PI; Ru = clamp((g.c.z - V.zs) / Math.max(h, 1e-6), g.ri, g.ro); }
          if (g.pt) Ru = surf ? g.ri : g.ro;
          for (let j = 0; j <= K; j++) {
            const th = a0 + (a1 - a0) * j / K, cs = Math.cos(th), sn = Math.sin(th), el = V.el || 1;
            // сечение: вените — сплеснати (елипса, el), леко неравна стена (бучки по обиколката, бавно по дължината) — не „тръба от каталог“
            const lump = 1;
            nn.copy(g.n).multiplyScalar(cs * el).addScaledVector(g.b, sn).normalize(); rr.copy(g.n).multiplyScalar(cs * Ru * lump).addScaledVector(g.b, sn * Ru * el * lump); q.copy(g.c).add(rr);
            if (nE && (1 - g.u) * len < 2.5 * V.ro) { const d = q.clone().sub(pE).dot(nE); if (d > 0) q.addScaledVector(g.t, -d / Math.max(g.t.dot(nE), 0.2)); }   // косият, леко неравен срез в края (само близо до края)
            (surf ? inn : o).push(push(q, surf ? nn.clone().negate() : nn, rr, vid, surf, col[surf]));
          }
          if (V.zs != null || V.win) { const e0 = (surf ? inn : o)[0], e1 = (surf ? inn : o)[K];   // ръбове на среза (отделни върхове; нормала към зрителя, при прозореца — и встрани)
            cut.push([e0, e1].map((e, ei) => { let nc = zN; if (V.win) { const th = ei ? a1 : a0, sg = ei ? 1 : -1; nc = g.n.clone().multiplyScalar(-Math.sin(th) * sg).addScaledVector(g.b, Math.cos(th) * sg).addScaledVector(zN, 0.6).normalize(); }
              return push(new T.Vector3(P[3 * e], P[3 * e + 1], P[3 * e + 2]), nc, new T.Vector3(VR[3 * e], VR[3 * e + 1], VR[3 * e + 2]), vid, surf ? 2 : 3, V.win ? WCUT[V.a] : col[2]); })); }
        }
        ids.push({ o, inn, cut });
      });
      for (let i = 0; i < ids.length - 1; i++) {
        const A = ids[i], B = ids[i + 1];
        for (let j = 0; j < K; j++) { tri(A.o[j], B.o[j], A.o[j + 1]); tri(A.o[j + 1], B.o[j], B.o[j + 1]); tri(A.inn[j], B.inn[j], A.inn[j + 1]); tri(A.inn[j + 1], B.inn[j], B.inn[j + 1]); }
        if (A.cut.length) for (let e = 0; e < 2; e++) { const a0 = A.cut[0][e], a1 = A.cut[1][e], b0 = B.cut[0][e], b1 = B.cut[1][e]; tri(a0, b0, a1); tri(a1, b0, b1); }   // срез на стената в равнината
      }
      if (nE) {   // крайният срез: пръстен от стена (адвентиция → интима)
        const L_ = ids[ids.length - 1], cap = (e, ty) => push(new T.Vector3(P[3 * e], P[3 * e + 1], P[3 * e + 2]), nE, new T.Vector3(VR[3 * e], VR[3 * e + 1], VR[3 * e + 2]), vid, ty, col[2]);
        const co = L_.o.map(e => cap(e, 3)), ci = L_.inn.map(e => cap(e, 2));
        for (let j = 0; j < K; j++) { tri(co[j], ci[j], co[j + 1]); tri(co[j + 1], ci[j], ci[j + 1]); }
      }
    });
    const geo = new T.BufferGeometry(), F = (a, k) => new T.BufferAttribute(new Float32Array(a), k);
    geo.setAttribute("position", F(P, 3)); geo.setAttribute("normal", F(NR, 3)); geo.setAttribute("color", F(CL, 3)); geo.setAttribute("vr", F(VR, 3)); geo.setAttribute("vq", F(VQ, 2));
    geo.setAttribute("dv", F(DV, 4)); geo.setAttribute("wra", F(WR, 1)); geo.setAttribute("lf", new T.BufferAttribute(new Float32Array(WR.length), 1));
    geo.setIndex(new T.BufferAttribute(P.length / 3 > 65535 ? new Uint32Array(IDX) : new Uint16Array(IDX), 1)); geo.computeBoundingSphere();
    const m = ORG.material({ color: new T.Color(1, 1, 1) }, Object.assign({ vc: true }, ctx.orgOpt || {}, { variation: 0.07, dark: 0.12 })); m.vertexColors = true; m.side = T.DoubleSide; m.roughness = Math.max(m.roughness, 0.8); if (m.clearcoat > 0) m.clearcoat = 0.07;
    if (ghost) { m.transparent = true; m.opacity = 0.4; m.depthWrite = false; m.side = T.FrontSide; }
    const NV = VES.length, uK = ctx.vesK || (ctx.vesK = { value: new Float32Array(NV) }), ob = m.onBeforeCompile;
    m.onBeforeCompile = (sh, r) => { if (ob) ob(sh, r); Object.assign(sh.uniforms, ctx.U); sh.uniforms.uVK = uK;
      sh.vertexShader = sh.vertexShader.replace("#include <common>", `#include <common>\nattribute vec3 vr; attribute vec2 vq; uniform float uVK[${NV}]; varying float vTy;\n` + DEF_GLSL)
        .replace("#include <begin_vertex>", "#include <begin_vertex>\n{ int k = int(vq.x + 0.5); transformed = defP(position) + vr * uVK[k]; } vTy = vq.y;");
      sh.fragmentShader = sh.fragmentShader.replace("#include <common>", "#include <common>\nvarying float vTy;")
        // тонът на препарата (както capTissue: по-малко наситено, червено-кафяво); лумен — по-гладка, влажна интима; срез — ламели на медията
        .replace("#include <roughnessmap_fragment>", "#include <roughnessmap_fragment>\n float vLu = step(0.5, vTy) * (1.0 - step(1.5, vTy)), vCt = step(1.75, vTy), vWf = clamp(vTy - 2.0, 0.0, 1.0);" +
          "\n { float lum = dot(diffuseColor.rgb, vec3(0.2126, 0.7152, 0.0722)); diffuseColor.rgb = mix(vec3(lum), diffuseColor.rgb, 0.8) * vec3(0.74, 0.56, 0.54); }" +
          "\n if (vCt > 0.5) { float la = 0.5 + 0.5 * sin(vWf * 24.0 + on(vOP * 38.0) * 2.4); diffuseColor.rgb *= 0.88 + 0.18 * la; }" +
          // адвентиция: петна (неравномерно кръвонапълване), бледорозова мастна тъкан на петна, тънки тъмни vasa vasorum
          "\n if (vTy < 0.5) { float vv = 1.0 - abs(2.0 * on(vOP * 5.0 + vec3(3.1)) - 1.0), vv2 = 1.0 - abs(2.0 * on(vOP * 11.0) - 1.0);" +
          "   diffuseColor.rgb *= (0.95 + 0.08 * on(vOP * 1.3)) * (1.0 - 0.11 * smoothstep(0.93, 0.99, vv) - 0.06 * smoothstep(0.95, 0.995, vv2)); }" +   // мек тон + тънки vasa vasorum (не петна)
          "\n roughnessFactor = mix(roughnessFactor, 0.66, vLu); roughnessFactor = mix(roughnessFactor, 0.85, vCt);")
        .replace("#include <lights_physical_fragment>", "#include <lights_physical_fragment>\n#ifdef CLEARCOAT\n material.clearcoat *= (1.0 - vCt) * (1.0 - 0.7 * vLu);\n#endif")
        .replace("#include <normal_fragment_maps>", "#include <normal_fragment_maps>\n" + (low ? "" :
          " { vec3 qp = vOP * mix(16.0, 30.0, vCt); float e = 0.3, n0 = on(qp); vec3 gr = vec3(on(qp + vec3(e, 0.0, 0.0)) - n0, on(qp + vec3(0.0, e, 0.0)) - n0, on(qp + vec3(0.0, 0.0, e)) - n0) / e;" +
          " vec3 gv = (viewMatrix * vec4(gr, 0.0)).xyz; normal = normalize(normal - mix(0.085, 0.03, vLu) * (gv - dot(gv, normal) * normal)); }"))   // фин релеф (адвентиция), по-гладка интима
        .replace("#include <aomap_fragment>", "#include <aomap_fragment>\n reflectedLight.indirectDiffuse *= mix(1.0, 0.5, vLu); reflectedLight.indirectSpecular *= mix(mix(0.22, 0.15, vLu), 0.1, vCt); reflectedLight.directSpecular *= mix(mix(0.4, 0.35, vLu), 0.2, vCt);"); };
    const ck = "cardioVes" + (low ? 1 : 0) + (isReal() ? "r" : "s") + (ghost ? "g" : ""); m.customProgramCacheKey = () => ck;
    const mesh = new T.Mesh(geo, m); mesh.frustumCulled = false; mesh.renderOrder = ghost ? 3 : 1; grp.add(mesh);
    if (ghost) ctx.vesG = mesh; else ctx.ves = { mesh, K: uK.value, sp: {} };
  }
  // кадър: радиално пулсиране (само рендериране): аорта — по spec.visual_map, r·(1 + 0,08·(P_ao − 80)/40); белодробният ствол и клоновете —
  // по изтласкването на ДК (видимостта на дясната лента, пружина); кухите вени — леко при предсърдната систола (e_la, a-вълна);
  // белодробните вени — леко по P_ЛП (v-вълна). Без заемане на памет.
  // задната стена на ДП между устията на кухите вени: в препарата там има дупка (фон) → тъмна, влажна стена (като ендокарда)

  // задна стена на ДП: в препарата между застъпените части на стената има процеп (отпред през него се вижда фонът)
  function raWall(ctx, T, grp) {
    const g = new T.SphereGeometry(0.3, ctx.low ? 16 : 28, ctx.low ? 10 : 16, 0, Math.PI * 2, 0, Math.PI * 0.42);
    g.rotateX(-Math.PI / 2); g.scale(1, 0.95, 0.35);   // плитка купа, отворена към зрителя
    const n = g.attributes.position.count, cl = new Float32Array(n * 3); for (let i = 0; i < n; i++) cl.set(VCOL[0][1], 3 * i);   // цветът на лумена на вените
    g.setAttribute("color", new T.BufferAttribute(cl, 3));
    const m = ORG.material({ color: new T.Color(1, 1, 1) }, Object.assign({ vc: true }, ctx.orgOpt || {})); m.vertexColors = true; m.side = T.BackSide; if (m.clearcoat > 0) m.clearcoat = 0.1;   // само вътрешната (вдлъбнатата) страна: отпред затваря процепа в задната стена на ДП, отзад е невидима (не стърчи)
    const w = new T.Mesh(g, m); w.position.set(-1.16, 0.47, -0.52);   // в дебелината на стената (вътрешна повърхност z ≈ −0,45, външна ≈ −0,6); процепът е ≈ 0,35 ед.
     w.lookAt(w.position.x + 0.17, w.position.y, w.position.z + 0.985); grp.add(w);
  }  // ---------- полулунни клапи (аортна, белодробна): по 3 платна в корена, видими през прозореца ----------
  // Платно k: шарнир (прикрепване) — U-образна линия по стената (най-ниско в средата, комисурите горе), свободен ръб:
  // затворена — от комисурата до оста (три ръба = „Y“, коаптация), тялото провиснало към камерата (под налягане отгоре);
  // отворена — ръбът е до стената (синусите), отворът е заоблен триъгълник. o = 0…1 (пружина по av_open / дясното време).
  // Платната се режат от същата равнина като прозореца (както платната на МК/ТК — от среза на препарата).
  const SLV = [{ id: "ao", y: 2.06, H: 0.3 }, { id: "pt", y: 1.8, H: 0.26 }];
  function semilunar(ctx, T, grp) {
    const low = ctx.low, NA = low ? 10 : 16, NS = low ? 5 : 8, V3 = a => new T.Vector3(a[0], a[1], a[2]);
    ctx.slv = [];
    SLV.forEach(D => {
      const V = VES[VI[D.id]], cu = new T.CatmullRomCurve3(V.p.map(V3), false, "centripetal");
      let u = 0; for (let k = 0; k <= 400; k++) { const uu = k / 400 * 0.5; if (cu.getPointAt(uu).y >= D.y) { u = uu; break; } }
      const O = cu.getPointAt(u), t = cu.getTangentAt(u).normalize();
      const ea = new T.Vector3(0, 0, 1).addScaledVector(t, -t.z).normalize(), eb = new T.Vector3().crossVectors(t, ea).normalize();
      const R = V.ri * (V.rs ? tab(V.rs.map(a => a[0]), V.rs.map(a => a[1]), u) : 1) * (1 + (V.fl || 0) * (1 - sm(u / 0.22))) * 0.985;
      const n = 3 * (NA + 1) * (NS + 1), pos = new Float32Array(n * 3), cl = new Float32Array(n * 3), idx = [];
      const cA = [0.52, 0.35, 0.36], cF = [0.7, 0.52, 0.52];     // ≈ #b88488 (клапи), по-светъл, по-тънък свободен ръб
      for (let c = 0; c < 3; c++) for (let ia = 0; ia <= NA; ia++) for (let is = 0; is <= NS; is++) {
        const i = (c * (NA + 1) + ia) * (NS + 1) + is, f = Math.pow(is / NS, 1.5);
        for (let j = 0; j < 3; j++) cl[3 * i + j] = cA[j] + (cF[j] - cA[j]) * f;
        if (ia < NA && is < NS) { const a = i, b = i + NS + 1; idx.push(a, b, a + 1, a + 1, b, b + 1); }
      }
      const geo = new T.BufferGeometry(); geo.setAttribute("position", new T.BufferAttribute(pos, 3)); geo.setAttribute("color", new T.BufferAttribute(cl, 3));
      geo.setAttribute("normal", new T.BufferAttribute(new Float32Array(n * 3), 3)); geo.setIndex(idx);
      const m = ORG.material({ color: new T.Color(1, 1, 1) }, Object.assign({ vc: true }, ctx.orgOpt || {}, { variation: 0.05, roughness: 0.55 }));
      m.vertexColors = true; m.side = T.DoubleSide; m.transparent = true; m.opacity = 0.88; if (m.clearcoat > 0) m.clearcoat = 0.3;
      const uZc = { value: 9 }, h = Math.sqrt(Math.max(0, 1 - t.z * t.z)), zc0 = O.z + V.win[2] * V.ri * h, ob = m.onBeforeCompile;
      m.onBeforeCompile = (sh, r) => { if (ob) ob(sh, r); sh.uniforms.uZc = uZc;
        sh.vertexShader = sh.vertexShader.replace("#include <common>", "#include <common>\nvarying float vWz;").replace("#include <begin_vertex>", "#include <begin_vertex>\nvWz = (modelMatrix * vec4(transformed, 1.0)).z;");
        sh.fragmentShader = sh.fragmentShader.replace("#include <common>", "#include <common>\nuniform float uZc; varying float vWz;").replace("void main() {", "void main() {\n if (vWz > uZc) discard;"); };
      m.customProgramCacheKey = () => "cardioSlv" + (low ? 1 : 0) + (isReal() ? "r" : "s");
      const mesh = new T.Mesh(geo, m); mesh.frustumCulled = false; mesh.renderOrder = 2; grp.add(mesh);
      ctx.slv.push({ D, V, O, t, ea, eb, R, H: D.H, NA, NS, geo, pos, m, uZc, zc0, vid: VI[D.id], key: -1, d: new T.Vector3(), fl: 0 });
    });
  }
  // кадър: форма на платната по отвореността o (0 затворена … 1 отворена), gap — непълна коаптация (АР), пулсиране на корена (k)
  function slvUpd(ctx, Q, o, gap, flash) {
    if (!Q) return; const k = ctx.ves ? ctx.ves.K[Q.vid] : 0, R = Q.R * (1 + k), H = Q.H, key = Math.round(o * 400) + 1e3 * Math.round(k * 400) + 1e6 * Math.round(gap * 50);
    defPt(ctx, Q.O, Q.d); Q.d.sub(Q.O); Q.uZc.value = Q.zc0 + Q.d.z;
    const fe = flash * 0.5; Q.m.emissive.setRGB(0.42 * fe, 0.05 * fe, 0.06 * fe);
    if (key === Q.key && Math.abs(Q.d.x - (Q.dx || 0)) < 1e-4 && Math.abs(Q.d.y - (Q.dy || 0)) < 1e-4) return; Q.key = key; Q.dx = Q.d.x; Q.dy = Q.d.y;
    const P = Q.pos, O = Q.O, t = Q.t, ea = Q.ea, eb = Q.eb, NA = Q.NA, NS = Q.NS, d = Q.d, oc = clamp(o, 0, 1), TH = Math.PI / 3;
    for (let c = 0; c < 3; c++) {
      const phc = c * 2 * TH;
      for (let ia = 0; ia <= NA; ia++) {
        const al = -1 + 2 * ia / NA, q = 1 - al * al, thA = phc + TH * al, ca = Math.cos(thA), sa = Math.sin(thA), hA = -H * Math.pow(q, 0.7);
        // свободен ръб: затворена — по радиуса към комисурата (с празнина при АР), отворена — дъга до стената
        const thC = phc + TH * (al >= 0 ? 1 : -1), rC = R * clamp(gap + (1 - gap) * Math.abs(al), 0, 1), hC = -H * (0.12 + 0.14 * (1 - Math.abs(al)));
        const thO = phc + TH * al * 0.94, rO = R * (0.8 + 0.17 * al * al), hO = -0.03 * H;
        const fcx = rC * Math.cos(thC), fcy = rC * Math.sin(thC), fox = rO * Math.cos(thO), foy = rO * Math.sin(thO);
        const fx_ = fcx + (fox - fcx) * oc, fy_ = fcy + (foy - fcy) * oc, fh = hC + (hO - hC) * oc;
        for (let is = 0; is <= NS; is++) {
          const s = is / NS, b = Math.sin(Math.PI * s) * q;
          let x = R * ca + (fx_ - R * ca) * s, y = R * sa + (fy_ - R * sa) * s, hh = hA + (fh - hA) * s;
          hh -= 0.32 * H * b * (1 - oc);                                       // затворена: тялото провисва към камерата (купа)
          const rr = Math.hypot(x, y), rm = R * (0.985 - 0.06 * (1 - s) * (1 - oc)); if (rr > rm) { x *= rm / rr; y *= rm / rr; }
          if (oc > 0) { const w = 0.05 * R * b * oc / Math.max(rr, 1e-4); x += x * w; y += y * w; }   // отворена: тялото към синуса
          const i = 3 * ((c * (NA + 1) + ia) * (NS + 1) + is);
          P[i] = O.x + d.x + t.x * hh + ea.x * x + eb.x * y; P[i + 1] = O.y + d.y + t.y * hh + ea.y * x + eb.y * y; P[i + 2] = O.z + d.z + t.z * hh + ea.z * x + eb.z * y;
        }
      }
    }
    Q.geo.attributes.position.needsUpdate = true; Q.geo.computeVertexNormals();
  }
  function vesUpd(ctx, S) {
    const V = ctx.ves; if (!V) return; const k = V.K, I = ctx.flow ? ctx.flow.U.uI.value : null;
    const ao = clamp(0.08 * (num(S.P_ao, 80) - 80) / 40, -0.05, 0.1), pa = 0.055 * clamp(I ? I[1].z : 0, 0, 1.2);
    const vc = 0.03 * clamp(num(S.e_la, 0), 0, 1), pv = 0.02 * clamp((num(S.P_la, 8) - 8) / 6, -1, 1.5);
    for (let i = 0; i < VES.length; i++) { const id = VES[i].id; k[i] = id === "ao" || id === "bct" || id === "lcca" || id === "lsa" ? ao : id === "pt" || id === "rpa" ? pa : id === "svc" || id === "ivc" ? vc : pv; }
  }
  // ---------- срез на миокарда („капачка“) ----------
  // Плоскостта на разреза е част от препарата (фотограметрия), но без структура. Веднъж при зареждане:
  //  cut — тежест по върховете (нормалата към зрителя и на нивото на местния ръб на среза);
  //  карта 224² (0,025 ед. ≈ 0,9 mm): R = разстояние до кухината (ендокард), G = до външната страна (епикард), BA = посока на стената (двоен ъгъл).
  // Шейдърът я чете по покойната позиция (position) → текстурата се движи с GPU деформацията (удебеляването в систола се вижда).
  function capField(ctx, T, fl, N, X0, G) {
    const fl2 = new Float32Array(N * N), R2 = 2;
    for (let b = 0; b < N; b++) for (let a = 0; a < N; a++) { let v = -9; for (let j = -R2; j <= R2; j++) for (let i = -R2; i <= R2; i++) { const p = a + i, q = b + j; if (p >= 0 && q >= 0 && p < N && q < N && fl[q * N + p] > v) v = fl[q * N + p]; } fl2[b * N + a] = v; }
    const M = 224, g = 5.6 / M, occ = new Uint8Array(M * M), sol = new Uint8Array(M * M), vlv = new Uint8Array(M * M);
    const ras = (P, i0, i1, i2, out) => {   // клетки, чиито центрове са в триъгълника (проекция xy)
      const x0 = (P[3 * i0] - X0) / g - 0.5, y0 = (P[3 * i0 + 1] - X0) / g - 0.5, x1 = (P[3 * i1] - X0) / g - 0.5, y1 = (P[3 * i1 + 1] - X0) / g - 0.5, x2 = (P[3 * i2] - X0) / g - 0.5, y2 = (P[3 * i2 + 1] - X0) / g - 0.5;
      const A = (x1 - x0) * (y2 - y0) - (x2 - x0) * (y1 - y0); if (Math.abs(A) < 1e-9) { const a = Math.round(x0), b = Math.round(y0); if (a >= 0 && b >= 0 && a < M && b < M) out[b * M + a] = 1; return; }
      const a0 = Math.max(0, Math.ceil(Math.min(x0, x1, x2))), a1 = Math.min(M - 1, Math.floor(Math.max(x0, x1, x2))), b0 = Math.max(0, Math.ceil(Math.min(y0, y1, y2))), b1 = Math.min(M - 1, Math.floor(Math.max(y0, y1, y2)));
      if (a0 > a1 || b0 > b1) { const a = Math.round((x0 + x1 + x2) / 3), b = Math.round((y0 + y1 + y2) / 3); if (a >= 0 && b >= 0 && a < M && b < M) out[b * M + a] = 1; return; }
      for (let b = b0; b <= b1; b++) for (let a = a0; a <= a1; a++) {
        const w0 = ((x1 - a) * (y2 - b) - (x2 - a) * (y1 - b)) / A, w1 = ((x2 - a) * (y0 - b) - (x0 - a) * (y2 - b)) / A;
        if (w0 >= -1e-6 && w1 >= -1e-6 && w0 + w1 <= 1 + 1e-6) out[b * M + a] = 1; }
    };
    ctx.items.forEach(m => {
      const geo = m.geometry, P = geo.attributes.position.array, Nr = geo.attributes.normal.array, n = P.length / 3, CT = new Float32Array(n);
      if (!m.userData.valve) for (let i = 0; i < n; i++) {
        const a = Math.floor((P[3 * i] - X0) / G), b = Math.floor((P[3 * i + 1] - X0) / G), k = a < 0 || b < 0 || a >= N || b >= N ? -1 : b * N + a;
        CT[i] = k < 0 ? 0 : sm2(0.12, 0.45, Nr[3 * i + 2]) * (1 - sm2(0.05, 0.13, fl2[k] - P[3 * i + 2])); }
      geo.setAttribute("cut", new T.BufferAttribute(CT, 1));
      const I = geo.index ? geo.index.array : null, nt = I ? I.length / 3 : n / 3;
      for (let t = 0; t < nt; t++) { const i0 = I ? I[3 * t] : 3 * t, i1 = I ? I[3 * t + 1] : 3 * t + 1, i2 = I ? I[3 * t + 2] : 3 * t + 2;
        if (m.userData.valve) { ras(P, i0, i1, i2, vlv); continue; }
        ras(P, i0, i1, i2, occ); if (CT[i0] + CT[i1] + CT[i2] > 1.5) ras(P, i0, i1, i2, sol); }
    });
    const morph = (src, r, mx) => { const o = new Uint8Array(M * M); for (let b = 0; b < M; b++) for (let a = 0; a < M; a++) { let v = mx ? 0 : 1;
      for (let j = -r; j <= r && v !== (mx ? 1 : 0); j++) for (let i = -r; i <= r; i++) { const p = a + i, q = b + j, s = p < 0 || q < 0 || p >= M || q >= M ? 0 : src[q * M + p]; if (mx ? s : !s) { v = mx ? 1 : 0; break; } } o[b * M + a] = v; } return o; };
    const S = morph(morph(sol, 1, true), 1, false);                          // затваряне: без дупки между върховете
    const bar = morph(S.map((v, i) => v | vlv[i]), 3, true);                  // преграда за наводняването (затваря процепи ≤ 0,15 ед.)
    // външност = достижимо от ръба на картата, без да се минава през среза; кухини = затвореното (ЛК, ДК, ЛП, ДП)
    const ext = new Uint8Array(M * M), st = new Int32Array(M * M); let sp = 0;
    for (let i = 0; i < M; i++) [i, (M - 1) * M + i, i * M, i * M + M - 1].forEach(k => { if (!bar[k] && !ext[k]) { ext[k] = 1; st[sp++] = k; } });
    while (sp) { const k = st[--sp], a = k % M, b = (k - a) / M; [[1, 0], [-1, 0], [0, 1], [0, -1]].forEach(([i, j]) => { const p = a + i, q = b + j; if (p < 0 || q < 0 || p >= M || q >= M) return; const kk = q * M + p; if (!bar[kk] && !ext[kk]) { ext[kk] = 1; st[sp++] = kk; } }); }
    const extG = morph(ext, 3, true).map((v, i) => v & !S[i]);
    const cham = src => { const d = new Float32Array(M * M), r2 = Math.SQRT2; for (let i = 0; i < M * M; i++) d[i] = src(i) ? 0 : 1e6;
      for (let b = 0; b < M; b++) for (let a = 0; a < M; a++) { const k = b * M + a; let v = d[k]; if (a > 0) v = Math.min(v, d[k - 1] + 1); if (b > 0) { v = Math.min(v, d[k - M] + 1); if (a > 0) v = Math.min(v, d[k - M - 1] + r2); if (a < M - 1) v = Math.min(v, d[k - M + 1] + r2); } d[k] = v; }
      for (let b = M - 1; b >= 0; b--) for (let a = M - 1; a >= 0; a--) { const k = b * M + a; let v = d[k]; if (a < M - 1) v = Math.min(v, d[k + 1] + 1); if (b < M - 1) { v = Math.min(v, d[k + M] + 1); if (a < M - 1) v = Math.min(v, d[k + M + 1] + r2); if (a > 0) v = Math.min(v, d[k + M - 1] + r2); } d[k] = v; }
      for (let i = 0; i < M * M; i++) d[i] = (d[i] - 0.5) * g; return d; };
    const dE = cham(i => !S[i] && !extG[i]), dX = cham(i => !!extG[i]);
    // посока на стената: градиент на (dE − dX), изгладен в представяне с двоен ъгъл
    let cx = new Float32Array(M * M), cy = new Float32Array(M * M);
    for (let b = 1; b < M - 1; b++) for (let a = 1; a < M - 1; a++) { const k = b * M + a, gx = (dE[k + 1] - dX[k + 1]) - (dE[k - 1] - dX[k - 1]), gy = (dE[k + M] - dX[k + M]) - (dE[k - M] - dX[k - M]), l = Math.hypot(gx, gy);
      if (l > 1e-9) { const c = (gx * gx - gy * gy) / (l * l), s = 2 * gx * gy / (l * l); cx[k] = c; cy[k] = s; } }
    for (let it = 0; it < 4; it++) { const nx = new Float32Array(M * M), ny = new Float32Array(M * M);
      for (let b = 1; b < M - 1; b++) for (let a = 1; a < M - 1; a++) { let sx = 0, sy = 0; for (let j = -1; j <= 1; j++) for (let i = -1; i <= 1; i++) { const kk = (b + j) * M + a + i; sx += cx[kk]; sy += cy[kk]; } nx[b * M + a] = sx / 9; ny[b * M + a] = sy / 9; }
      cx = nx; cy = ny; }
    const D = new Uint8Array(M * M * 4);
    for (let i = 0; i < M * M; i++) { const l = Math.hypot(cx[i], cy[i]) || 1;
      D[4 * i] = S[i] ? Math.round(clamp(Math.max(dE[i], 0.004) / 0.3, 0, 1) * 255) : 0; D[4 * i + 1] = Math.round(clamp(dX[i] / 0.3, 0, 1) * 255);
      D[4 * i + 2] = Math.round((cx[i] / l * 0.5 + 0.5) * 255); D[4 * i + 3] = Math.round((cy[i] / l * 0.5 + 0.5) * 255); }
    const tex = new T.DataTexture(D, M, M, T.RGBAFormat); tex.magFilter = T.LinearFilter; tex.minFilter = T.LinearFilter; tex.needsUpdate = true;
    // епикардна мазнина: главно в AV браздите (латерално на МК и ТК), в предната интервентрикуларна бразда до върха и над ДК (x, y, радиус, дебелина)
    const fp = (x, y, r, t) => { const q = PX.f(x, y, 0); return new T.Vector4(q[0], q[1], r, t); };
    ctx.U.uFat = { value: [fp(-0.68, -0.3, 0.55, 0.06), fp(0.82, -0.15, 0.6, 0.07), fp(0.1, 1.05, 0.5, 0.05), fp(0.85, 0.45, 0.6, 0.04)] };
    ctx.capTex = tex; ctx.U.uCapT = { value: tex }; ctx.U.uCapO = { value: new T.Vector2(X0, X0) }; ctx.U.uCapS = { value: 1 / (M * g) };
  }
  // срез (миокард): снопчета по стената (подендокардно и подепикардно — по дължина, в средния слой — напречно срязани, зърнисто),
  // по-светъл тънък ендокард, тънък бледорозов подепикарден слой (мастна тъкан — без жълто); цялата тъкан: по-малко наситена, червено-кафява
  const CAP_GLSL = low => `uniform sampler2D uCapT; uniform vec2 uCapO; uniform float uCapS; uniform vec4 uFat[4];
float cH(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float cN(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(cH(i), cH(i + vec2(1.0, 0.0)), f.x), mix(cH(i + vec2(0.0, 1.0)), cH(i + vec2(1.0, 1.0)), f.x), f.y); }
void capTissue(vec3 p, inout vec3 col, inout float rough, out float w, out vec2 nb){
  float mx = max(col.r, max(col.g, col.b)), mn = min(col.r, min(col.g, col.b)), lum = dot(col, vec3(0.2126, 0.7152, 0.0722));
  float gl = (1.0 - smoothstep(0.3, 0.55, (mx - mn) / max(mx, 1e-4))) * smoothstep(0.02, 0.1, lum) * (1.0 - vVl);   // запечени отблясъци (сиво-бели петна)
  col = mix(col, vec3(1.0, 0.3, 0.27) * lum * 1.2, gl * 0.85);
  lum = dot(col, vec3(0.2126, 0.7152, 0.0722)); col = mix(vec3(lum), col, 0.8) * vec3(0.74, 0.56, 0.54);
  w = 0.0; nb = vec2(0.0);
  if (vCt < 0.01) return;
  vec4 f = texture2D(uCapT, (p.xy - uCapO) * uCapS);
  w = vCt * smoothstep(0.008, 0.03, f.r);
  if (w < 0.001) return;
  float dE = f.r * 0.3, dX = f.g * 0.3, a2 = atan(f.a * 2.0 - 1.0, f.b * 2.0 - 1.0) * 0.5;
  vec2 n = vec2(cos(a2), sin(a2)), t = vec2(-n.y, n.x);
  float al = dot(p.xy, t), mid = smoothstep(0.025, 0.1, min(dE, dX));
  float f1 = cN(vec2(al * 5.0, dE * 110.0)), f2 = ${low ? "f1" : "cN(vec2(al * 12.0 + 7.3, dE * 220.0))"};
  float gr = cN(p.xy * 110.0);
  float fib = mix(0.6 * f1 + 0.4 * f2, gr, 0.5 * mid);
  float cl = (1.0 - smoothstep(0.0, 0.06, abs(f1 - 0.5))) * (1.0 - 0.6 * mid);
  vec3 myo = vec3(0.07, 0.013, 0.011) * (0.55 + 0.9 * fib) * (1.0 - 0.55 * cl);
  float e = 1.0 - smoothstep(0.005, 0.018, dE);
  myo = mix(myo, vec3(0.15, 0.055, 0.058), 0.65 * e);
  float fw = 0.006 + 0.012 * cN(p.xy * 5.0); for (int i = 0; i < 4; i++) { vec2 q = p.xy - uFat[i].xy; fw += uFat[i].w * exp(-dot(q, q) / (uFat[i].z * uFat[i].z)); } fw *= 0.8 + 0.4 * cN(p.xy * 9.0); float fa = (1.0 - smoothstep(fw * 0.5, fw, dX)) * (0.65 + 0.35 * cN(p.xy * 80.0));
  myo = mix(myo, vec3(0.26, 0.11, 0.105), 0.85 * fa);
  col = mix(col, myo, 0.9 * w);${window.__capDbg ? " col = vec3(w, f.r, f.g);" : ""}
  rough = mix(rough, 0.62 - 0.12 * fa, w);
  nb = n * ((fib - 0.5) * 0.45 - 0.3 * cl) * (1.0 - fa); }
`;
  // ---------- големи съдове (процедурни тръби със стена: адвентиция, интима, срез) ----------
  // Сцена: +y основа (горе), +x лява страна на пациента (ЛК), +z напред (към зрителя), −z назад; 1 ед. ≈ 3,7 cm.
  // Аорта: коренът (синусите на Валсалва) стъпва върху покрива на предсърдията, предната му стена е изрязана („прозорец“ — win:
  // [y0, y1, q, мекота]: дъгата z > q·r по пръстена е отстранена) и вътре се виждат трите платна на аортната клапа. Възходящата аорта
  // върви нагоре и вдясно (за пациента), дъгата минава отпред-назад и наляво и слиза зад ЛП като низходяща аорта
  // (собственото пънче на препарата е махнато). От дъгата — късо отрязани брахиоцефален ствол, лява обща каротидна и лява
  // подключична артерия. Белодробният ствол е пред и вляво от аортата, по-тесен; с прозорец и трите платна на белодробната клапа;
  // минава назад под дъгата и се дели на дясна (зад възходящата аорта и ГКВ) и лява бел. артерия.
  // Опростено: корените са показани малко над истинското им ниво (истинските са пред среза, в отстранената половина).
  // Диаметри (лумен): аорта ≈ 2,5 cm, бел. ствол ≈ 2,2 cm, кухи вени ≈ 2 cm, бел. артерии ≈ 1,5–1,7 cm, бел. вени ≈ 1,2 cm.
  // a = 1 артерия (по-дебела, по-светла стена и интима); fl — разширение при устието; e1 — наклон на крайния срез; rs — радиус по дължината.
  const VZS = 0.17;
  const VES = [
    { id: "svc", a: 0, ri: 0.27, ro: 0.31, fl: 0.18, el: 0.82, e1: [0, 0, 0.75], p: [[-1.22, 0.72, -1.3], [-1.32, 1.35, -1.2], [-1.46, 1.95, -1.02], [-1.52, 2.2, -0.92]] },
    { id: "ivc", a: 0, ri: 0.28, ro: 0.32, fl: 0.18, el: 0.8, e1: [-0.2, 0, 0.8], p: [[-1.38, 0.3, -1.22], [-1.55, -0.25, -1.16], [-1.68, -0.75, -1.08], [-1.74, -0.98, -1.03]] },
    { id: "rspv", a: 0, ri: 0.165, ro: 0.2, fl: 0.25, e1: [0, 0, 1.1], el: 0.75, p: [[-0.4, 1.25, -0.52], [-0.6, 1.3, -1.1], [-0.95, 1.36, -1.68], [-1.4, 1.41, -1.92]] },
    { id: "ripv", a: 0, ri: 0.165, ro: 0.2, fl: 0.25, e1: [0, 0, 1.1], el: 0.75, p: [[-0.4, 0.92, -0.55], [-0.6, 0.9, -1.2], [-0.92, 0.88, -1.9], [-1.4, 0.86, -2.1]] },
    { id: "lspv", a: 0, ri: 0.165, ro: 0.2, fl: 0.25, e1: [0, 0, 1.1], el: 0.75, p: [[0.45, 1.2, -0.52], [0.85, 1.25, -0.82], [1.3, 1.29, -1.03], [1.72, 1.31, -1.16]] },
    { id: "lipv", a: 0, ri: 0.165, ro: 0.2, fl: 0.25, e1: [0, 0, 1.1], el: 0.75, p: [[0.4, 0.85, -0.55], [0.85, 0.8, -0.85], [1.3, 0.76, -1.08], [1.72, 0.73, -1.2]] },
    { id: "ao", a: 1, ri: 0.285, ro: 0.335, fl: 0.08, win: [1.2, 2.16, 0.15, 0.08, 0.4], rs: [[0, 1.06], [0.045, 1.14], [0.09, 1.1], [0.13, 1.0], [0.55, 1.0], [1, 0.9]],
      p: [[-0.5, 1.3, -0.1], [-0.52, 1.75, -0.05], [-0.55, 2.1, 0.02], [-0.45, 2.4, 0.05], [-0.18, 2.62, 0.0], [0.15, 2.7, -0.3], [0.42, 2.66, -0.72], [0.55, 2.42, -1.18], [0.52, 2.0, -1.6], [0.46, 1.45, -1.85], [0.42, 0.85, -1.92], [0.4, 0.3, -1.92]] },   // дъгата отива назад и наляво → низходяща аорта зад ЛП
    { id: "bct", a: 1, ri: 0.14, ro: 0.17, fl: 0.4, e1: [-0.25, 1, 0.3], p: [[-0.3, 2.55, 0.03], [-0.42, 2.9, 0.05], [-0.5, 3.08, 0.06]] },
    { id: "lcca", a: 1, ri: 0.095, ro: 0.12, fl: 0.45, e1: [0, 1, 0.3], p: [[0.0, 2.68, -0.15], [0.03, 2.98, -0.17], [0.05, 3.12, -0.18]] },
    { id: "lsa", a: 1, ri: 0.11, ro: 0.14, fl: 0.45, e1: [0.3, 1, 0.2], p: [[0.3, 2.69, -0.52], [0.38, 2.98, -0.6], [0.44, 3.13, -0.64]] },
    // белодробният ствол продължава в лявата бел. артерия (rs: радиус по дължината); дясната излиза от него (fl < 0: устие, конус от оста)
    { id: "pt", a: 1, ri: 0.28, ro: 0.32, fl: 0.06, win: [1.1, 1.92, 0.15, 0.07, 0.45], e1: [0.3, 0, 1.2], rs: [[0, 1.04], [0.1, 1.1], [0.2, 1.0], [0.4, 1.0], [0.5, 0.82], [1, 0.78]],
      p: [[0.14, 1.15, 0.04], [0.14, 1.5, 0.08], [0.16, 1.84, 0.02], [0.22, 1.98, -0.25], [0.32, 2.02, -0.58], [0.6, 2.04, -0.92], [0.98, 1.98, -1.12], [1.25, 1.95, -1.22]] },
    { id: "rpa", a: 1, ri: 0.2, ro: 0.235, fl: -0.3, e1: [-0.3, 0, 1.2], p: [[0.42, 2.03, -0.72], [-0.3, 2.02, -1.02], [-0.9, 2.0, -1.38], [-1.25, 1.98, -1.62]] }
  ];
  const VI = {}; VES.forEach((v, i) => { VI[v.id] = i; });
  // сцена → M (за пътищата на потока): обратното на PX.f
  const toM = (a, g) => [(Math.cos(200 * Math.PI / 180) * a[0] + Math.sin(200 * Math.PI / 180) * a[1]) / PX.s + PX.C0[0], (-Math.sin(200 * Math.PI / 180) * a[0] + Math.cos(200 * Math.PI / 180) * a[1]) / PX.s + PX.C0[1], a[2] / PX.s, g, 1];   // 5-ти елемент: в съд
  const vesM = (id, g, rev, from, to) => { const p = VES[VI[id]].p.slice(from || 0, to == null ? undefined : to); return (rev ? p.reverse() : p).map(a => toM(a, g)); };

  // ---------- пътища на кръвта в стил „4D flow MRI pathlines“ (без течност и частици) ----------
  // Контролни точки в M (x, y по среза; dz = явна дълбочина за входове/изходи, null → в кухината: дъно + 60 % до ръба на среза);
  // g = сегмент по пътя: 0 вход от вените (Q_pv), 1 през AV клапата към върха (Q_mv), 2 по преградата към изходния тракт (Q_av).
  // Канали: 0 ляво сърце, 1 дясно сърце (моделът няма отделни десни потоци → същите Q_pv/Q_mv/Q_av: в стационарно състояние
  // ударните обеми на двете камери са равни; закъснението между тях (≈20–40 ms) не е показано), 2 митрална, 3 аортна регургитация.
  const FLP = (() => {
    // изход: от изходния тракт (пред среза) по оста на аортата / белодробния ствол и неговите клонове; вход: от свободния край на вените
    // изходните трактове (ЛВОТ, РВОТ) и корените са пред среза: лентата от камерата излиза напред от равнината и угасва (dz > 0),
    // а в корена на аортата/ствола (прозорецът с платната) започва отделна лента нагоре по съда — без диагонали през кухините
    const AO = [[-0.1, -0.12, -0.02, 2], [-0.11, -0.17, 0.13, 2]], PT = [[0.19, -0.06, 0.02, 2], [0.2, -0.11, 0.15, 2]];   // кратък изход (≈0,25 сцена) — не стърчи във въздуха при страничен изглед
    const AO2 = AO.map(a => [a[0] + 0.04, a[1] + 0.02, a[2], 2]), PA2 = PT.map(a => [a[0] + 0.03, a[1] + 0.02, a[2], 2]);
    const L = [], fan = [-1, 0, 1];
    L.push({ k: 0, a: 1, b: 1, p: vesM("lspv", 0, true).concat([[-0.56, -0.62, null, 0], [-0.5, -0.5, null, 0.55], [-0.44, -0.34, null, 1], [-0.45, -0.08, null, 1], [-0.47, 0.22, null, 1], [-0.42, 0.55, null, 1], [-0.33, 0.78, null, 1.25], [-0.22, 0.8, null, 1.6], [-0.14, 0.6, null, 2], [-0.1, 0.3, null, 2], [-0.09, 0.04, null, 2]]).concat(AO) });
    L.push({ k: 0, a: 1, b: 1, p: vesM("rspv", 0, true).concat([[-0.16, -0.62, null, 0], [-0.25, -0.5, null, 0.55], [-0.29, -0.32, null, 1], [-0.31, -0.04, null, 1], [-0.32, 0.3, null, 1], [-0.27, 0.58, null, 1.3], [-0.19, 0.6, null, 1.7], [-0.16, 0.38, null, 2], [-0.13, 0.12, null, 2]]).concat(AO2) });
    L.push({ k: 1, a: 1, b: 1, p: vesM("svc", 0, true).concat([[0.42, -0.78, null, 0], [0.55, -0.56, null, 0.55], [0.56, -0.3, null, 1], [0.58, 0.0, null, 1], [0.58, 0.36, null, 1], [0.5, 0.7, null, 1.25], [0.38, 0.76, null, 1.6], [0.29, 0.5, null, 2], [0.23, 0.2, null, 2], [0.2, 0.0, null, 2]]).concat(PT) });
    L.push({ k: 1, a: 1, b: 1, p: vesM("ivc", 0, true).concat([[0.56, -0.38, null, 0.6], [0.42, -0.3, null, 1], [0.38, -0.04, null, 1], [0.4, 0.3, null, 1], [0.37, 0.56, null, 1.3], [0.3, 0.46, null, 1.7], [0.25, 0.22, null, 2], [0.22, 0.02, null, 2]]).concat(PA2) });
    // по оста на съда от корена до свободния край (стената ги скрива; виждат се в прозореца на корена, над платната)
    L.push({ k: 0, a: 1, b: 1, p: vesM("ao", 2) });                                       // корен → възходяща аорта → дъга → низходяща аорта
    L.push({ k: 1, a: 1, b: 1, p: vesM("pt", 2) });                                       // корен → ствол → лява бел. артерия
    L.push({ k: 1, a: 1, b: 1, hq: true, p: vesM("pt", 2, false, 0, 4).concat(vesM("rpa", 2, false, 1)) });   // → дясна бел. артерия
    fan.forEach(o => L.push({ k: 2, a: 0, b: 1, p: [[-0.32, -0.04, null, 0], [-0.33, -0.3, null, 0], [-0.34 + 0.05 * o, -0.5, null, 0], [-0.35 + 0.13 * o, -0.72, null, 0], [-0.36 + 0.2 * o, -0.88, null, 0]] }));
    // АР: от аортата (пред среза) през изходния тракт, между преградата и предното митрално платно към върха; ветрило:
    // septal (s = +1) — по преградата към върха; s = −1 — по платното, среща митралния приток (лентите 0/1) в средата на ЛК.
    // 5 ленти (iPad/телефон: 3 — hq се пропуска при LOW)
    [-1, -0.5, 0, 0.5, 1].forEach(o => L.push({ k: 3, a: 0, b: 1, hq: o === -0.5 || o === 0.5, p: [[-0.06, -0.28, 0.36, 0], [-0.08, -0.18, 0.1, 0], [-0.1, -0.07, null, 0],
      [-0.12 + 0.03 * o, 0.12, null, 0], [-0.15 + 0.07 * o, 0.3, null, 0], [-0.2 + 0.11 * o, 0.46 + 0.04 * o, null, 0], [-0.27 + 0.14 * o, 0.58 + 0.08 * o, null, 0]] }));
    return L;
  })();
  const FL_VS = () => `attribute vec3 tg; attribute vec4 fa; attribute float sd, zb;
uniform vec3 uPh[4]; uniform vec3 uI[4]; uniform float uHw[4]; uniform vec3 uCa[4], uCb[4]; uniform vec2 uJl[4];
varying float vS, vV, vI, vU, vJ, vG, vZb; varying vec3 vCa, vCb, vPh; varying vec2 vJl;
${DEF_GLSL}
void main(){
  int k = int(fa.z + 0.5); float g = fa.y, u = fa.w; vec3 I3 = uI[k];
  float I = k < 2 ? mix(mix(I3.x, I3.y, smoothstep(0.7, 1.0, g)), I3.z, smoothstep(1.7, 2.0, g)) : I3.x;
  vec3 c = defP(position), c2 = defP(position + tg * 0.02), T = normalize(c2 - c), V = normalize(cameraPosition - c);
  vec3 sv = cross(T, V); sv = length(sv) > 1e-4 ? normalize(sv) : vec3(1.0, 0.0, 0.0);
  float jet = k >= 2 ? 1.0 : 0.0;
  float hw = uHw[k] * (0.3 + 0.7 * min(I, 1.3)) * mix(0.55 + 0.45 * smoothstep(0.0, 0.08, u) * (1.0 - 0.6 * smoothstep(0.85, 1.0, u)), 0.45 + 1.9 * pow(min(u / uJl[k].x, 1.0), 2.0), jet);   // струя: разширение по видимата ѝ дължина
  hw *= 1.0 - 0.2 * zb; vZb = zb;   // в големите съдове: по-тясна и по-прозрачна (стената се вижда през нея)
  vS = fa.x; vV = sd; vI = I; vU = u; vPh = uPh[k]; vG = k < 2 ? g : 0.0; vJ = jet; vCa = uCa[k]; vCb = uCb[k]; vJl = uJl[k];
  gl_Position = projectionMatrix * viewMatrix * vec4(c + sv * sd * hw, 1.0); gl_Position.z -= 0.0015 * gl_Position.w * (1.0 - zb); }`;   // малко отместване в дълбочина (над хордите/трабекулите)
  const FL_FS = `uniform float uK; varying float vS, vV, vI, vU, vJ, vG, vZb; varying vec3 vCa, vCb, vPh; varying vec2 vJl;
float pulse(float ph, float av){ float f = fract(vS * uK * (1.0 + vJ) - ph + 0.32 * av); return smoothstep(0.5, 0.95, f) * (1.0 - smoothstep(0.95, 1.0, f)); }
void main(){
  float av = abs(vV), e = 1.0 - smoothstep(0.6, 1.0, av), core = 1.0 - smoothstep(0.38, 0.62, av), vis = smoothstep(0.02, 0.2, vI);
  float pl = mix(mix(pulse(vPh.x, av), pulse(vPh.y, av), smoothstep(0.7, 1.0, vG)), pulse(vPh.z, av), smoothstep(1.7, 2.0, vG));   // своя фаза за всеки сегмент
  float fade = mix(smoothstep(0.0, 0.12, vU) * (1.0 - smoothstep(0.8, 1.0, vU)), smoothstep(0.0, 0.06, vU) * (1.0 - smoothstep(vJl.y * vJl.x, vJl.x, vU)), vJ);   // струи: дължина vJl.x (∝ v), затихване от vJl.y·vJl.x
  vec3 col = mix(vCa, vCb, vU); col = mix(col * 1.1, col + 0.45 * (vec3(1.0) - col), pl);   // импулсът — по-мек (без „неонов“ ефект)
  col = mix(vec3(0.05, 0.015, 0.02), col, core);                                                  // мек тъмен кант (сянка) — отделя лентата от тъканта
  float a = vis * e * fade * mix(0.48, 0.56 + 0.3 * pl, core) * (1.0 + 0.25 * vJ);
  a *= 1.0 - 0.3 * vZb;
  if (a < 0.004) discard;
  gl_FragColor = vec4(col, a); }`;
  function buildFlow(ctx, T, sc) {
    if (!ctx.U || !ctx.zg) return;
    const low = ctx.low, Z = ctx.zg, s = PX.s;
    const zIn = (x, y) => { const c = Z.cell(x, y); if (c < 0) return 0; const f = Z.fl[c], r = Z.rim[c]; return Math.max(f + 0.03, r - 0.03); };
    const P = [], TG = [], FA = [], SD = [], DV = [], WR = [], ZB = [], IDX = [];
    FLP.forEach(L => {
      if (L.hq && low) return;
      const pts = L.p.map(a => { const q = PX.f(a[0], a[1], a[2] == null ? 0 : a[2]); return new T.Vector3(q[0], q[1], a[2] == null ? zIn(q[0], q[1]) : q[2]); });
      const cu = new T.CatmullRomCurve3(pts, false, "centripetal"), len = cu.getLength(), N = Math.max(16, Math.round(len * (low ? 14 : 30))), n = pts.length - 1, base = P.length / 3;
      for (let i = 0; i <= N; i++) {
        const u = i / N, p = cu.getPointAt(u), t = cu.getTangentAt(u), tt = cu.getUtoTmapping(u) * n, j = Math.min(n - 1, Math.floor(tt)), g = L.p[j][3] + (L.p[j + 1][3] - L.p[j][3]) * (tt - j);
        const zb = (L.p[j][4] || 0) + ((L.p[j + 1][4] || 0) - (L.p[j][4] || 0)) * (tt - j);   // в съд: без отместването в дълбочина (иначе лентата прозира през стената)
        const mx = (DCT * p.x + DST * p.y) / s + PX.C0[0], my = (-DST * p.x + DCT * p.y) / s + PX.C0[1];
        const wRV = sm2(0.04, 0.17, mx), wLA = (1 - sm2(-0.42, -0.3, my)) * (1 - sm2(0.0, 0.12, mx)), wRA = (1 - sm2(-0.4, -0.28, my)) * sm2(0.05, 0.17, mx);
        for (const sd of [-1, 1]) { P.push(p.x, p.y, p.z); TG.push(t.x, t.y, t.z); FA.push(u * len, g, L.k, u); SD.push(sd); DV.push(0, 0, wLA, wRV); WR.push(wRA); ZB.push(zb); }
        if (i < N) { const a = base + 2 * i; IDX.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); }
      }
    });
    const geo = new T.BufferGeometry(), A = (a, k) => new T.BufferAttribute(new Float32Array(a), k);
    geo.setAttribute("position", A(P, 3)); geo.setAttribute("tg", A(TG, 3)); geo.setAttribute("fa", A(FA, 4)); geo.setAttribute("sd", A(SD, 1));
    geo.setAttribute("dv", A(DV, 4)); geo.setAttribute("wra", A(WR, 1)); geo.setAttribute("lf", A(new Array(SD.length).fill(0), 1)); geo.setAttribute("zb", A(ZB, 1)); geo.setIndex(IDX);
    const lin = h => { const c = new T.Color(h); return new T.Vector3(c.r, c.g, c.b); };
    const uni = Object.assign({}, ctx.U, { uPh: { value: [0, 1, 2, 3].map(() => new T.Vector3()) }, uI: { value: [0, 1, 2, 3].map(() => new T.Vector3()) }, uHw: { value: [0.14, 0.11, 0.055, 0.055] },
      uCa: { value: FL_COL.map(c => lin(c[0])) }, uCb: { value: FL_COL.map(c => lin(c[1])) }, uK: { value: 1.7 },
      uJl: { value: [0, 1, 2, 3].map(() => new T.Vector2(1, 0.45)) } });
    const mat = new T.ShaderMaterial({ uniforms: uni, vertexShader: FL_VS(), fragmentShader: FL_FS, transparent: true, depthWrite: false, depthTest: true, side: T.DoubleSide, blending: T.NormalBlending });
    const mesh = new T.Mesh(geo, mat); mesh.frustumCulled = false; mesh.renderOrder = 4; sc.add(mesh);
    ctx.flow = { mesh, U: uni, K: [], ph: new Float64Array(12) };
  }
  // кадър: видимост/ширина ∝ Q (пружина, без скокове), скорост на импулсите ∝ Q/площ на отвора (с горна граница срещу трептене)
  // асиметрична пружина: плавно нарастване, бързо угасване (в ИВК/ИВР, когато Q ≤ 0, лентата изгасва)
  function sprA(o, g, wUp, wDn, dt) { if (o.x == null) { o.x = g; o.v = 0; return g; } if (g <= 0.001 && o.x < 0.02) { o.x = 0; o.v = 0; return 0; } return Math.max(0, spr(o, g, g < o.x ? wDn : wUp, 1, dt)); }
  const fIa = (o, q, ref, wU, wD, dt) => sprA(o, q > 0 ? clamp(q / ref, 0, 1.3) : 0, wU, wD, dt);
  const fv = (q, A) => Math.max(0, q) / A / 3.7;                                                       // ед./s (1 ед. ≈ 3,7 cm)
  const advPh = (ph, j, kk, sdt, cap, vel) => { ph[j] = (ph[j] + cap * Math.tanh(kk * vel * sdt / cap)) % 1000; };
  // стойност от записания цикъл с отместване по време (s); без запис — текущата
  function qAt(ctx, S, k, off) { const P = ctx.play; if (!P.ok || !S.ok) return num(S[k], 0); const tau = ((S.tau + off) % P.T + P.T) % P.T, f = tau / P.T * NB, b0 = Math.floor(f) % NB; return crI(P.f[k], b0, f - Math.floor(f)); }
  // дясно сърце: моделът няма десни потоци → собствен НОРМАЛЕН профил (без левите лезии), подреден по времето на цикъла от състоянието:
  // начало на изтласкването (фаза 2), край (фаза 4), отваряне на МК (фаза 5), предсърдна систола (e_la). Границите — от записания цикъл
  // (веднъж на версия); без запис — от последните смени на фазата и p.Tas. Само подреждане във времето, не физиология.
  function rTim(ctx, S, F) {
    const P = ctx.play, R = F.rt, ph = Math.round(num(S.phase, 0)), tau = num(S.tau, 0);
    if (ph !== F.lph) { if (ph >= 1 && ph <= 7) F.tl[ph] = tau; F.lph = ph; }
    if (P.ok) {
      if (R.ver === P.ver) return R;
      const f = P.f.phase, ea = P.f.e_la, dtb = P.T / NB; let t1 = -1, t2 = -1, t4 = -1, t5 = -1, t7 = -1, ia = 0;
      for (let b = 0; b < NB; b++) { const c = Math.round(f[b]), pr = Math.round(f[(b + NB - 1) % NB]); if (c >= 5) ia += Math.max(0, ea[b]) * dtb;
        if (c === pr) continue; const t = b * dtb; if (c === 1) t1 = t; else if (c === 2) t2 = t; else if (c === 4) t4 = t; else if (c === 5) t5 = t; else if (c === 7) t7 = t; }
      R.ver = P.ver; R.T = P.T; R.ia = ia;
      if (t1 >= 0) R.t1 = t1; if (t2 >= 0) R.t2 = t2; if (t4 >= 0) R.t4 = t4; R.t5 = t5 >= 0 ? t5 : (R.t4 + 0.08) % P.T; if (t7 >= 0) R.t7 = t7;
      return R;
    }
    const T = num(S.T, 0.833), p = S.p || {}, tl = F.tl; R.ver = -1; R.T = T; R.ia = 0.75 * Math.min(num(p.Tas, 0.08), 0.13 * T);
    if (tl[1] >= 0) R.t1 = tl[1]; if (tl[2] >= 0) R.t2 = tl[2]; if (tl[4] >= 0) R.t4 = tl[4]; if (tl[5] >= 0) R.t5 = tl[5]; if (tl[7] >= 0) R.t7 = tl[7];
    return R;
  }
  // дясно сърце: моделът няма десни потоци → собствен НОРМАЛЕН профил (без левите лезии), подреден по времето на цикъла от състоянието.
  // Оттук — и отворени/затворени ТК и БК (за платната, лентите и HUD): ТК се затваря ≈25 ms след МК (T1 след M1) и се отваря с МК;
  // БК се отваря ≈10 ms преди АК и се затваря ≈30 ms след нея (P2 след A2). Само подреждане във времето, не физиология.
  function rValves(ctx, S) {
    const raw = S.raw || {}, RQ = ctx.RQ;
    // ---- дясно сърце (своя нормална форма; синьо): ТК — E, после A (e_la); РВОТ — систола; кухи вени — S > D, спад при a-вълната.
    // Големина: ударният обем НАПРЕД (SVf; дебит SVf·HR), т.е. ∫Q dt за цикъл = SVf. Никакви MR/AR/AS/MS струи и скорости отляво.
    const R = rTim(ctx, S, ctx.RT), Tc = R.T, el = t0 => ((num(S.tau, 0) - t0) % Tc + Tc) % Tc;
    const SVf = Math.max(0, num(raw.SVf, num(raw.SV, num(raw.EDV, 0) - num(raw.ESV, 0)) * (1 - clamp(num(raw.RF, 0), 0, 0.9))));
    const d57 = ((R.t7 - R.t5) % Tc + Tc) % Tc, dE = clamp(0.75 * d57, 0.08, 0.26), dP = clamp(((R.t4 - R.t2) % Tc + Tc) % Tc + 0.04, 0.1, 0.6);
    const xE = el(R.t5) / dE, xP = el(R.t2 - 0.01) / dP, inD = el(R.t5) < d57 ? 1 : 0;
    const ph0 = Math.round(num(S.phase, 0)), eA = clamp(num(S.e_la, 0), 0, 1) * (ph0 >= 5 ? 1 : ph0 === 1 ? 1 - sm(el(R.t1) / 0.025) : 0);   // ТК се затваря ≈20 ms след МК (T1 след M1)
    const fE = xE < 1 ? Math.sin(Math.PI * xE) : 0, fP = xP < 1 ? Math.sin(Math.PI * xP) : 0;
    const iE = 1.45 * 2 * dE / Math.PI + 0.15 * Math.max(0, d57 - dE) + R.ia;                       // ∫ формата (E:A по пик ≈ 1,45 — нормален трикуспидален приток)
    const qtv = SVf / iE * (Math.max(1.45 * fE, 0.15 * inD) + eA), qpa = SVf * Math.PI / (2 * dP) * fP;
    const nV = 0.7 + (0.5 * 2 * dP / Math.PI + 0.35 * 2 * dE / Math.PI - 0.5 * R.ia) / Tc, qvc = Math.max(0, SVf / Tc * (0.7 + 0.5 * fP + 0.35 * fE - 0.5 * eA) / Math.max(nV, 0.3));
    const dTV = ((R.t1 + 0.025 - R.t5) % Tc + Tc) % Tc;
    RQ.qtv = qtv; RQ.qpa = qpa; RQ.qvc = qvc; RQ.tvO = el(R.t5) < dTV ? 1 : 0; RQ.pvO = xP < 1 ? 1 : 0;
  }
  // кадър: видимост/ширина ∝ Q, скорост на импулсите ∝ Q/площ на отвора (горна граница срещу трептене)
  function flowUpd(ctx, S, mech) {
    const F = ctx.flow; if (!F) return;
    F.mesh.visible = mech === "cyc"; if (!F.mesh.visible) return;
    // пружините на видимостта: ≤12–14 rad/s в реално време (≥0,25 s), иначе при бързото пускане лентите „светват/гаснат“ за 2–3 кадъра
    const p = S.p || {}, raw = S.raw || {}, slow = Math.max(1, ctx.slowK || 1), wU = Math.min(30 / slow, 12), wD = Math.min(140 / slow, 14), dt = ctx.rdt, K = F.K, U = F.U, sdt = clamp(num(ctx.simDt, 0), 0, 0.05);
    for (let j = K.length; j < 8; j++) K.push({});
    const qpv = num(S.Q_pv, 0), qmv = num(S.Q_mv, 0), qav = num(S.Q_av, 0);
    const RQ = ctx.RQ, qtv = RQ.qtv, qpa = RQ.qpa, qvc = RQ.qvc;
    const iPV = fIa(K[0], qpv, 160, wU, wD, dt), iMV = fIa(K[1], qmv, 380, wU, wD, dt), iAV = fIa(K[2], qav, 420, wU, wD, dt), iVC = fIa(K[5], qvc, 160, wU, wD, dt), iTV = fIa(K[6], qtv, 380, wU, wD, dt), iPA = fIa(K[7], qpa, 420, wU, wD, dt);
    // ---- регургитантни струи (само отляво): MР — както досега; АР — холодиастолна, декресчендо: v = √(max(0, P_ao − P_lv)/4) m/s (опростен Бернули),
    // EOA = |Q_av|/(v·100) cm² (0,3–4) → ширина; дължина ∝ v; само при Q_av < −5 mL/s
    const qar = qav < -5 ? -qav : 0, vAR = Math.sqrt(Math.max(0, num(S.P_ao, 0) - num(S.P_lv, 0)) / 4), eoAR = qar > 0 && vAR > 0.05 ? clamp(qar / (vAR * 100), 0.3, 4) : 0.3;
    const iMR = fIa(K[3], -qmv, 110, wU, wD, dt), iAR = fIa(K[4], qar, 70, wU, wD, dt);
    const jl = F.jl || (F.jl = {}); spr(jl, clamp(vAR / 5, 0.35, 1.05), 9, 1, Math.max(dt, 1e-4));
    U.uJl.value[3].set(jl.x, 0.62); U.uHw.value[3] = 0.12 * clamp(eoAR / 0.4, 0.75, 2.2);
    const Amv = 4.5 * clamp(Math.sqrt(0.004 / num(p.Rmv, 0.004)), 0.2, 1), Aav = 3.2 * clamp(Math.sqrt(0.004 / num(p.Rav, 0.004)), 0.2, 1);   // cm² (ляво)
    const Rm = Math.min(num(p.Rmr, 1e9), num(p.Vmvp, 0) > 0 ? num(p.Rmvp, 1e9) : 1e9), Amr = clamp(0.5 * Math.sqrt(0.4 / Rm), 0.05, 1.5);   // площ на МР отвора, cm²
    // ЕДНА непрекъсната фаза на канал; скоростта ѝ = средната на сегментите, претеглена по видимостта им; меко ограничение (tanh)
    const kk = U.uK.value, ph = F.ph;
    advPh(ph, 0, kk, sdt, 0.12, (iPV * fv(qpv, 4.5) + iMV * fv(qmv, Amv) + iAV * fv(qav, Aav)) / (iPV + iMV + iAV + 1e-3));
    advPh(ph, 1, kk, sdt, 0.12, (iVC * fv(qvc, 4.5) + iTV * fv(qtv, 7) + iPA * fv(qpa, 4.5)) / (iVC + iTV + iPA + 1e-3));   // ТК ≈ 7 cm², бел. клапа ≈ 4,5 cm² (норма)
    advPh(ph, 2, kk, sdt, 0.2, fv(-qmv, Amr)); advPh(ph, 3, kk, sdt, 0.2, qar > 0 ? vAR * 100 / 3.7 : 0);
    const I = U.uI.value; I[0].set(iPV, iMV, iAV); I[1].set(iVC, iTV, iPA); I[2].set(iMR, 0, 0); I[3].set(iAR, 0, 0);
    for (let j = 0; j < 4; j++) U.uPh.value[j].set(ph[j], ph[j], ph[j]);   // шейдърът е същият (смесва три еднакви фази → един и същ импулс)
    if (ctx.fdbg) ctx.fdbg.push(ph[0], ph[1], iMV, iAV);
    if (ctx.fdbgR) { const d = ctx.fdbgR; d.qtv = qtv; d.qpa = qpa; d.qvc = qvc; d.vAR = vAR; d.eoAR = eoAR; d.jl = jl.x; d.R = R; }
  }

  // ---------- деформация във вершинния шейдър (GPU); defJS() е същото на CPU (етикети, измервания) ----------
  // ЛК: локални координати около централната линия на кухината в среза — t (в равнината на среза, ⟂ на оста), d (дълбочина).
  //   Профилите o(u), a(u) (център и полуширина на кухината), dc(u) (нивото на среза), b(u) (дълбочина на половин кухина) са
  //   измерени от препарата (u = 0 връх … 1 митрален пръстен). В нормирани координати (ξ, ζ) = ((t−o)/a, (d−dc)/b), r = |ξ, ζ|:
  //   кухина r ≤ 1 → r·sR; стена 1 < r ≤ 1+WN → ендокардът се мести с кухината, епикардът — само κ от това (стената се удебелява);
  //   извън стената отместването затихва. Надлъжно: основата (AV равнината) слиза към неподвижния връх с (1 − sL)·Lv·u;
  //   над пръстена това затихва (предсърдията се разтягат). Торзия: върхът и основата в противоположни посоки.
  // ДК: същото надлъжно (по-голямо, TAPSE), радиално по-слабо, около оста на ДК. ЛП/ДП: мащаб по V_la около центъра на кухината.
  // Платна: завъртане около пръстена (ъгъл по mv_open, пружина), огъване към свободния ръб, „балон“ към предсърдието при затворена клапа.
  const PFU = [0, 0.1, 0.2, 0.35, 0.5, 0.65, 0.8, 0.95, 1.05, 1.2];
  const PFO = [0.05, 0.08, 0.10, 0.15, 0.18, 0.15, 0.08, 0.06, 0.06, 0.06];       // център на кухината спрямо оста (към преградата +)
  const PFA = [0.06, 0.2, 0.35, 0.42, 0.48, 0.47, 0.5, 0.52, 0.5, 0.5];             // полуширина на кухината в среза
  const PFZ = [-0.36, -0.33, -0.3, -0.26, -0.19, -0.13, -0.07, -0.01, 0.02, 0.04];  // ниво на среза (z на сцената)
  const PFB = [0.08, 0.25, 0.43, 0.52, 0.7, 0.7, 0.7, 0.62, 0.55, 0.5];             // дълбочина на кухината зад среза
  const WN = 1.0, KAP = 0.2;                                                       // дебелина на стената (нормирана), дял на епикарда
  const DEF_GLSL = `attribute vec4 dv; attribute float wra, lf;
uniform vec3 uA, uAx, uE1, uE3, uRA, uRx, uLc, uRc; uniform float uLv, uLr, uSR, uSL, uSRr, uSLr, uKla, uTw, uWv;
uniform vec3 uH[4]; uniform vec4 uAng, uBl; uniform float uPu[10]; uniform vec4 uPf[10]; uniform float uRcR[10];
vec3 gQ0;
vec4 pfF(float u){ if (u <= uPu[0]) return uPf[0]; for (int i = 1; i < 10; i++) { if (u <= uPu[i]) return mix(uPf[i-1], uPf[i], (u - uPu[i-1]) / (uPu[i] - uPu[i-1])); } return uPf[9]; }
float rcF(float u){ if (u <= uPu[0]) return uRcR[0]; for (int i = 1; i < 10; i++) { if (u <= uPu[i]) return mix(uRcR[i-1], uRcR[i], (u - uPu[i-1]) / (uPu[i] - uPu[i-1])); } return uRcR[9]; }
float selF(vec4 v, float id){ return id < 1.5 ? v.x : id < 2.5 ? v.y : id < 3.5 ? v.z : v.w; }
vec3 hingeOf(float id){ return id < 1.5 ? uH[0] : id < 2.5 ? uH[1] : id < 3.5 ? uH[2] : uH[3]; }
vec3 ventL(vec3 p){
  vec3 q = p - uA; float al = dot(q, uAx), u = al / uLv;
  if (u <= 0.0) return p;
  vec4 f = pfF(min(u, 1.2)); float t = dot(q, uE1), d = dot(q, uE3);
  float xi = (t - f.x) / f.y, ze = (d - f.z) / f.w, r = length(vec2(xi, ze)), D = uSR - 1.0, dn;
  if (r <= 1.0) dn = r * D; else if (r <= 1.0 + ${WN.toFixed(2)}) dn = D * (1.0 + (${KAP.toFixed(2)} - 1.0) * (r - 1.0) / ${WN.toFixed(2)});
  else dn = ${KAP.toFixed(2)} * D * (1.0 - smoothstep(0.0, 0.8, r - 1.0 - ${WN.toFixed(2)}));
  dn *= 1.0 - smoothstep(1.0, 1.2, u);
  float k = r > 1e-5 ? (r + dn) / r : uSR; t = f.x + xi * k * f.y; d = f.z + ze * k * f.w;
  float an = uTw * (0.4 - min(u, 1.0)) * (1.0 - smoothstep(1.0, 1.3, u)), ca = cos(an), sa = sin(an);
  float t2 = t * ca - d * sa; d = t * sa + d * ca;
  float g = u <= 1.0 ? u : 1.0 - smoothstep(0.0, 1.0, (u - 1.0) * uLv / 1.2);
  return uA + uAx * (al - uLv * (1.0 - uSL) * g) + uE1 * t2 + uE3 * d; }
vec3 ventR(vec3 p){
  vec3 q = p - uRA; float a = dot(q, uRx), u = a / uLr;
  if (u <= 0.0) return p;
  vec3 rv = q - uRx * a; float r = length(rv), rc = rcF(min(u, 1.15)), kr = 1.0;
  if (rc > 0.0 && r > 1e-6) kr = r <= rc ? uSRr : sqrt(max(r * r - rc * rc * (1.0 - uSRr * uSRr), 0.0)) / r;
  float g = u <= 1.0 ? u : 1.0 - smoothstep(0.0, 1.0, (u - 1.0) * uLr / 1.2);
  return uRA + uRx * (a - uLr * (1.0 - uSLr) * g) + rv * kr; }
vec3 defP(vec3 p0){
  vec3 p = p0;
  if (dv.x > 0.5) { float w = dv.y, b = lf > 0.0 ? sin(3.14159 * lf) : 0.0;
    float a = selF(uAng, dv.x) * w + uWv * w * w * (1.0 - 0.5 * w) + selF(uBl, dv.x) * b;
    vec3 h = hingeOf(dv.x); vec2 dd = p.xy - h.xy; p.xy = h.xy + mat2(cos(a), sin(a), -sin(a), cos(a)) * dd; p.z -= 0.07 * b * (0.6 + 0.4 * w); }   // платното — извито (корито), не плоско
  p += (p0 - uLc) * uKla * dv.z + (p0 - uRc) * uKla * wra;
  return dv.w < 0.001 ? ventL(p) : dv.w > 0.999 ? ventR(p) : mix(ventL(p), ventR(p), dv.w); }`;
  const DCT = Math.cos(200 * Math.PI / 180), DST = Math.sin(200 * Math.PI / 180);
  const tab4 = (u, o) => { const X = PFU; let i = 1; if (u <= X[0]) i = 1; else { while (i < 9 && X[i] < u) i++; } const f = clamp((u - X[i - 1]) / (X[i] - X[i - 1]), 0, 1);
    o[0] = PFO[i - 1] + (PFO[i] - PFO[i - 1]) * f; o[1] = PFA[i - 1] + (PFA[i] - PFA[i - 1]) * f; o[2] = DCZ[i - 1] + (DCZ[i] - DCZ[i - 1]) * f; o[3] = PFB[i - 1] + (PFB[i] - PFB[i - 1]) * f; return o; };
  const DCZ = PFZ.slice();     // dc(u) — нивото на среза в координатата d (пресмята се във frames())
  const RVR = [0, 0.14, 0.24, 0.31, 0.35, 0.37, 0.36, 0.3, 0.15, 0].map(r => r * PX.s * 1.04);   // профил на кухината на ДК (ос → ендокард)
  const _f4 = [0, 0, 0, 0];
  // CPU копие на DEF_GLSL за тъкан без платна (dv.x = 0); M-тежестите — както в loadA4
  function defJS(ctx, x, y, z, out) {
    const U = ctx.G0, s = PX.s, mx = (DCT * x + DST * y) / s + PX.C0[0], my = (-DST * x + DCT * y) / s + PX.C0[1];
    const wRV = sm2(0.04, 0.17, mx), wLA = (1 - sm2(-0.42, -0.3, my)) * (1 - sm2(0.0, 0.12, mx)), wRA = (1 - sm2(-0.4, -0.28, my)) * sm2(0.05, 0.17, mx);
    const K = U.Kla, Lc = ctx.la, Rr = ctx.raC;
    const px = x + ((x - Lc.x) * wLA + (x - Rr.x) * wRA) * K, py = y + ((y - Lc.y) * wLA + (y - Rr.y) * wRA) * K, pz = z + ((z - Lc.z) * wLA + (z - Rr.z) * wRA) * K;
    let lx = px, ly = py, lz = pz, rx_ = px, ry_ = py, rz_ = pz;
    { const A = ctx.A, ax = ctx.ax, e1 = ctx.e1, e3 = ctx.e3, Lv = ctx.Lv, qx = px - A.x, qy = py - A.y, qz = pz - A.z, al = qx * ax.x + qy * ax.y + qz * ax.z, u = al / Lv;
      if (u > 0) {
        const f = tab4(Math.min(u, 1.2), _f4); let t = qx * e1.x + qy * e1.y + qz * e1.z, d = qx * e3.x + qy * e3.y + qz * e3.z;
        const xi = (t - f[0]) / f[1], ze = (d - f[2]) / f[3], r = Math.hypot(xi, ze), D = U.sR - 1;
        let dn = r <= 1 ? r * D : r <= 1 + WN ? D * (1 + (KAP - 1) * (r - 1) / WN) : KAP * D * (1 - sm((r - 1 - WN) / 0.8));
        dn *= 1 - sm((u - 1) / 0.2);
        const k = r > 1e-5 ? (r + dn) / r : U.sR; t = f[0] + xi * k * f[1]; d = f[2] + ze * k * f[3];
        const an = U.tw * (0.4 - Math.min(u, 1)) * (1 - sm((u - 1) / 0.3)), ca = Math.cos(an), sa = Math.sin(an), t2 = t * ca - d * sa; d = t * sa + d * ca;
        const g = u <= 1 ? u : 1 - sm((u - 1) * Lv / 1.2), aa = al - Lv * (1 - U.sL) * g;
        lx = A.x + ax.x * aa + e1.x * t2 + e3.x * d; ly = A.y + ax.y * aa + e1.y * t2 + e3.y * d; lz = A.z + ax.z * aa + e1.z * t2 + e3.z * d; } }
    if (wRV > 0) { const A = ctx.RA, ax = ctx.rax, Lr = ctx.Lr, qx = px - A.x, qy = py - A.y, qz = pz - A.z, a = qx * ax.x + qy * ax.y + qz * ax.z, u = a / Lr;
      if (u > 0) { const vx = qx - ax.x * a, vy = qy - ax.y * a, vz = qz - ax.z * a, r = Math.hypot(vx, vy, vz), rc = tab(PFU, RVR, Math.min(u, 1.15)), sR = U.sRr;
        const kr = rc > 0 && r > 1e-6 ? (r <= rc ? sR : Math.sqrt(Math.max(r * r - rc * rc * (1 - sR * sR), 0)) / r) : 1, g = u <= 1 ? u : 1 - sm((u - 1) * Lr / 1.2), aa = a - Lr * (1 - U.sLr) * g;
        rx_ = A.x + ax.x * aa + vx * kr; ry_ = A.y + ax.y * aa + vy * kr; rz_ = A.z + ax.z * aa + vz * kr; } }
    out[0] = lx + (rx_ - lx) * wRV; out[1] = ly + (ry_ - ly) * wRV; out[2] = lz + (rz_ - lz) * wRV; return out;
  }
  const _d3 = [0, 0, 0];
  function defPt(ctx, p, out) { defJS(ctx, p.x, p.y, p.z, _d3); return out.set(_d3[0], _d3[1], _d3[2]); }

  // ---------- кинематика по състоянието: гладко (C¹) и без скокове ----------
  // Критично затихнала пружина 2-ри ред (полуимплицитно, на подстъпки); ω е в симулационно време, затова при забавяне се мащабира.
  function spr(o, g, w, z, dt) { if (o.x == null) { o.x = g; o.v = 0; return o.x; } const n = Math.max(1, Math.ceil(dt * w * 4)), h = dt / n;
    for (let k = 0; k < n; k++) { o.v += (w * w * (g - o.x) - 2 * z * w * o.v) * h; o.x += o.v * h; } return o.x; }
  // ЛК: x = V/120 (препаратът в покой ≈ края на диастолата). sL = x^0,22 (MAPSE ≈ 1,2 cm при EF ≈ 58 %), sR = x^0,4 (FAC ≈ 40 %);
  //   sL·sR² ≈ x — обемът следва модела. Изоволумичните фази: активацията e_lv скъсява дългата ос с ≤3,5 % и разширява напречно
  //   (σ) при същия обем → по-сферична ЛК при ИВК, обратно при ИВР. ДК: по-надлъжно (TAPSE ≈ 2 cm), по-слабо радиално.
  function applyGeom(ctx, S) {
    const p = S.p || {}, rdt = ctx.rdt, slow = Math.max(1, ctx.slowK || 1), K = ctx.K || (ctx.K = { V: {}, E: {}, La: {}, Om: {}, Pr: {}, Pl: {}, Ot: {}, Oa: {}, Op: {} });
    if (ctx.blend > 0) ctx.blend -= rdt;
    let wG = 160 / slow, wV = Math.min(70 / slow, 26); if (!S.ok) { wG = Math.min(wG, 40); wV = Math.min(wV, 26); }   // на живо: моделът стъпва на порции → по-меко; клапите ≥0,12 s
    if (ctx.blend > 0) { const b = sm(ctx.blend / 0.6); wG = wG + (Math.min(wG, 9) - wG) * b; wV = wV + (Math.min(wV, 9) - wV) * b; }   // при прескачане — плавно връщане, твърдостта се връща постепенно
    if (ctx.fixF != null) { ["V", "E", "La", "Om", "Pr", "Pl", "Ot", "Oa", "Op"].forEach(k => { K[k].x = null; }); }
    const V = spr(K.V, clamp(num(S.V_lv, 120), 8, 320), wG, 1, rdt), e = spr(K.E, clamp(num(S.e_lv, 0), 0, 1.2), wG, 1, rdt), Vla = spr(K.La, clamp(num(S.V_la, 50), 5, 400), wG, 1, rdt);
    const x = V / 120, sg = 1 - 0.035 * clamp(e, 0, 1), xr = clamp(V, 8, 320) / 120;
    const sL = Math.pow(xr, 0.22) * sg, sR = Math.pow(xr, 0.4) / Math.sqrt(sg), sLa = clamp(Math.cbrt(Vla / 50), 0.6, 1.8);
    const G0 = ctx.G0 || (ctx.G0 = {}); G0.sR = sR; G0.sL = sL; G0.sRr = Math.pow(xr, 0.12); G0.sLr = Math.pow(xr, 0.385); G0.Kla = clamp(sLa, 0.75, 1.45) - 1;
    G0.tw = 0.21 * clamp((1 - Math.pow(xr, 0.4)) / 0.285, -0.2, 1.3);                   // торзия ≈12° при ESV, разусукване в ранна диастола
    ctx.sR = sR; ctx.sL = sL; ctx.sLa = sLa; ctx.x = x;
    // клапи: цел = отворена ∝ √(Q_mv) (средно-диастолно притваряне в диастазата, повторно отваряне при a-вълната)
    const ms = num(p.Rmv, 0.004) > 0.02, mo = S.mv_open > 0.5 ? 1 : 0, Qm = Math.max(0, num(S.Q_mv, 0));
    const tgt = mo ? clamp(0.32 + 0.68 * Math.sqrt(Qm / 380), 0, 1) : 0;
    const om = ms ? spr(K.Om, mo, 2 * Math.PI * 9 / slow, 0.3, rdt) : spr(K.Om, tgt, wV, 1, rdt);      // МС: недозатихнало („opening snap“)
    ctx.om = om;
    // пролапс (MVP): щом V_ЛК < Vmvp при затворена клапа — платната пролабират в ЛП (гладко по обема)
    const Vm = num(p.Vmvp, 0), pro = spr(K.Pr, Vm > 0 && !mo ? sm((Vm - V) / 12 + 0.5) : 0, wV, 1, rdt); ctx.pro = pro;
    const Pl = spr(K.Pl, clamp(num(S.P_lv, 0) / 120, 0, 1.6), wV, 1, rdt);
    const leaky = num(p.Rmr, 1e9) < 1e3, openMax = 0.78 * (ms ? clamp(Math.sqrt(0.004 / num(p.Rmv, 0.004)) * 1.8, 0.3, 1) : 1);
    const oc = clamp(om, 0, 1.15), closed = (leaky ? 0.14 : -0.06) - 0.32 * pro;
    // ТК — по своето (дясно) време от rValves(): отваря се с МК, затваря се ≈25 ms след нея; отвореност ∝ √Q_ТК
    const RQ = ctx.RQ, tvT = RQ.tvO ? clamp(0.32 + 0.68 * Math.sqrt(Math.max(0, RQ.qtv) / 380), 0, 1) : 0, ot = clamp(spr(K.Ot, tvT, wV, 1, rdt), -0.05, 1.1), otc = clamp(ot, 0, 1);
    const aM = closed * (1 - clamp(oc, 0, 1)) + openMax * oc, aT = -0.05 * (1 - otc) + 0.7 * ot;
    const bil = (1 - clamp(oc, 0, 1)) * (0.07 * Pl + 0.32 * pro), bilT = (1 - otc) * 0.042 * Pl;   // „балон“ на тялото на платното към предсърдието
    // аортна и белодробна клапа (3 полулунни платна): отвореност ∝ √Q; АС — ограничено отваряне (∝ √(Rav норма / Rav)); АР — непълна коаптация
    const oaMax = clamp(Math.sqrt(0.004 / Math.max(num(p.Rav, 0.004), 1e-4)) * 1.8, 0.22, 1), Qa = Math.max(0, num(S.Q_av, 0));
    const oa = spr(K.Oa, S.av_open > 0.5 ? oaMax * clamp(0.4 + 0.6 * Math.sqrt(Qa / 420), 0, 1) : 0, wV, 1, rdt);
    const op = spr(K.Op, RQ.pvO ? clamp(0.4 + 0.6 * Math.sqrt(Math.max(0, RQ.qpa) / 420), 0, 1) : 0, wV, 1, rdt);
    if (ctx.slv) { slvUpd(ctx, ctx.slv[0], oa, num(p.Rar, 1e9) < 1e6 ? 0.16 : 0, 0); slvUpd(ctx, ctx.slv[1], op, 0, 0); }
    // състояние на 4-те клапи (HUD): МК, ТК, АК, БК; затваряне → кратко подчертаване (S1: МК/ТК, S2: АК/БК), в реално време
    const VS = ctx.VS, now = performance.now() / 1000, st = VS.st;
    const nst0 = S.mv_open > 0.5 ? 1 : 0, nst1 = RQ.tvO, nst2 = S.av_open > 0.5 ? 1 : 0, nst3 = RQ.pvO;
    for (let j = 0; j < 4; j++) { const ns = j === 0 ? nst0 : j === 1 ? nst1 : j === 2 ? nst2 : nst3;
      if (VS.init && st[j] === 1 && ns === 0 && !(ctx.blend > 0)) { VS.fl[j] = now; VS.snd = j < 2 ? "S1" : "S2"; VS.sndT = now; } st[j] = ns; }
    VS.init = true; VS.o[0] = clamp(om, 0, 1); VS.o[1] = otc; VS.o[2] = clamp(oa, 0, 1); VS.o[3] = clamp(op, 0, 1);
    defPt(ctx, ctx.mv, ctx.mvD); ctx.dMV.copy(ctx.mvD).sub(ctx.mv); defPt(ctx, ctx.lvot, ctx.avD); ctx.dAV.copy(ctx.avD).sub(ctx.lvot);
    if (ctx.U) { const U = ctx.U; U.uSR.value = sR; U.uSL.value = sL; U.uSRr.value = G0.sRr; U.uSLr.value = G0.sLr; U.uKla.value = G0.Kla; U.uTw.value = G0.tw;
      U.uWv.value = clamp(-(K.Om.v || 0) * slow * 0.01, -0.22, 0.22);                    // свободният ръб изостава при движение
      U.uAng.value.set(aM, -aM, aT, -aT); U.uBl.value.set(-bil, bil, -bilT, bilT); }
    // светене (emissive акцент върху естествената тъкан): ЛК ∝ e_lv, ЛП ∝ e_la
    if (ctx.uAct) ctx.uAct.value.set(0.26 * clamp(e, 0, 1), 0.2 * clamp(num(S.e_la, 0), 0, 1));
    const tr = ctx.trace; if (tr) { const o = 5 * (ctx.frame % 240); tr[o] = rdt; tr[o + 1] = sR; tr[o + 2] = sL; tr[o + 3] = om; tr[o + 4] = G0.Kla; }
  }

  // ---------- забавено пускане на записания цикъл (Catmull–Rom между биновете → C¹) ----------
  const crI = (a, b0, u) => { const p0 = a[(b0 + NB - 1) % NB], p1 = a[b0], p2 = a[(b0 + 1) % NB], p3 = a[(b0 + 2) % NB], u2 = u * u, u3 = u2 * u;
    return 0.5 * (2 * p1 + (p2 - p0) * u + (2 * p0 - 5 * p1 + 4 * p2 - p3) * u2 + (3 * p1 - p0 - 3 * p2 + p3) * u3); };
  function sample(ctx, stg, dt, raw) {
    const S = ctx.S, P = ctx.play;
    S.p = raw.p || MO.p; S.raw = raw;
    if (!P.ok) {
      for (let j = 0; j < RF.length; j++) S[RF[j]] = num(raw[RF[j]], 0);
      const T = num(raw.T, 0.833), tc = num(raw.tc, 0); let d = tc - num(ctx.liveTc, tc); if (d < 0) d += T;
      ctx.simDt = d > 0.1 ? 0 : d; ctx.liveTc = tc; S.tau = tc; S.T = T; S.slow = 0; S.ok = false; ctx.slowK = 1;
    } else {
      // непрекъснато пускане с „изкривено“ време: прозорецът на етапа — забавено (Dl s), останалото от цикъла — по-бързо (≈0,8× реално);
      // скоростта се сменя плавно (smoothstep по τ) → положението е C¹, без замръзване и без връщане назад (по-рано: пауза 0,45 s + скок към началото)
      const w = P.win[stg] || [0, P.T], Dl = stg < NC ? Math.min(2.6, 12 * w[1]) : 3.6, spS = w[1] / Dl, full = w[1] >= P.T * 0.98;
      // смяна на етапа: без нулиране — цикълът продължава и плавно „влиза“ в новия прозорец (без скок на формата)
      if (ctx.ptau == null) { ctx.ptau = w[0]; ctx.spS = { x: null }; }
      ctx.stgKey = stg; ctx.ver = P.ver;
      let sp = spS;
      if (!full) { const T = P.T, rl = Math.min(0.1, 0.4 * w[1]); let d = ((ctx.ptau - w[0]) % T + T) % T; if (d > (T + w[1]) / 2) d -= T;     // d < 0: точно преди прозореца
        const wg = sm((d + rl) / rl) * (1 - sm((d - w[1]) / rl)); sp = Math.max(spS, 0.8) + (spS - Math.max(spS, 0.8)) * wg; }   // извън прозореца ≈0,8× реално → повечето време е в фазата на етапа
      sp = Math.max(0.02, spr(ctx.spS, sp, 7, 1, Math.min(dt, 0.1)));                // скоростта на пускане — пружина в реално време (≈0,4 s), без стъпки
      const adv = Math.min(dt, 0.05) * sp; ctx.ptau = ((ctx.ptau + adv) % P.T + P.T) % P.T;
      ctx.simDt = adv;
      let tau = ctx.ptau;
      if (ctx.fixF != null) tau = ((ctx.fixF % 1) + 1) % 1 * P.T;      // отладка: замразен момент от цикъла
      const f = tau / P.T * NB, b0 = Math.floor(f) % NB, u = f - Math.floor(f), br = Math.round(f) % NB;
      for (let j = 0; j < RF.length; j++) { const a = P.f[RF[j]]; S[RF[j]] = DISC[RF[j]] ? a[br] : crI(a, b0, u); }
      S.tau = tau; S.T = P.T; S.slow = 1 / sp; S.slowW = 1 / spS; S.ok = true; ctx.slowK = 1 / sp;
    }
    // прескачане (нов прозорец/цикъл): пружините връщат формата плавно, без скок
    if (ctx.prevV != null && (Math.abs(S.V_lv - ctx.prevV) > 8 || Math.abs(S.V_la - ctx.prevVla) > 8)) ctx.blend = 0.6;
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
  // mode "c": Wiggers/PV (голямо платно); "v": малък панел с 4-те клапи (етапите на цикъла) — вляво долу (iPad), лента долу (телефон)
  function hudLayout(ctx, mode) {
    const H = ctx.hud, cv = ctx.G.cv, w = cv.clientWidth || 1, h = cv.clientHeight || 1, asp = w / h, port = asp < 1.15;
    const r = mode === "v" ? (port ? [-0.97, 0.97, -0.8, -0.54] : [-0.975, -0.43, -0.78, -0.14]) : port ? [-0.96, 0.96, 0.0, 0.78] : [-0.975, -0.03, -0.8, 0.79];
    if (H.mode !== mode) { H.mode = mode; H.w = 0; }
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
    if (stg < NC && !ctx.real) { H.m.visible = false; return; }
    const mode = stg < NC ? "v" : "c", port = hudLayout(ctx, mode); H.m.visible = true;
    if (ctx.frame % (ctx.low ? 3 : 2)) return;
    const g = H.g, W = H.w, Hh = H.h, k = H.k;
    g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, W, Hh);
    g.fillStyle = mode === "v" ? "rgba(16,17,19,0.74)" : "rgba(16,17,19,0.86)"; rr(g, 1, 1, W - 2, Hh - 2, 10 * k); g.fill(); g.strokeStyle = "rgba(255,255,255,0.14)"; g.lineWidth = 1; g.stroke();
    if (mode === "v") { drawValves(ctx, g, W, Hh, k, port); H.tex.needsUpdate = true; return; }
    if (!ctx.play.ok) { g.fillStyle = "#ced4da"; g.font = `600 ${13 * k}px Commissioner, sans-serif`; g.textAlign = "center"; g.fillText(TT(TX.rec), W / 2, Hh / 2); H.tex.needsUpdate = true; return; }
    if (stg === NC + 1) drawPV(ctx, g, W, Hh, k, S); else drawW(ctx, g, W, Hh, k, S, stg === NC + 2);
    H.tex.needsUpdate = true;
  }
  function rr(g, x, y, w, h, r) { g.beginPath(); g.moveTo(x + r, y); g.arcTo(x + w, y, x + w, y + h, r); g.arcTo(x + w, y + h, x, y + h, r); g.arcTo(x, y + h, x, y, r); g.arcTo(x, y, x + w, y, r); g.closePath(); }
  const FONT = (k, s, w) => `${w || 500} ${(s * k).toFixed(1)}px Commissioner, sans-serif`;
  // 4 клапи: АК, БК (горе — както в сцената: аортата вляво, стволът вдясно), ТК, МК (долу); схема на отвора по отвореността (пружината
  // на 3D платната), надпис „отворена/затворена“ по състоянието; при затваряне — червен пръстен и S1 (МК/ТК) или S2 (АК/БК) за ≈0,8 s
  const VN = [L("МК", "MV"), L("ТК", "TV"), L("АК", "AV"), L("БК", "PV")], VOPEN = L("отворена", "open"), VCLOSED = L("затворена", "closed");
  // пълни имена и причината за състоянието (градиентът на налягането през клапата): [име, по-високото при отворена, другата страна]
  const VFULL = [L("Митрална", "Mitral"), L("Трикуспидална", "Tricuspid"), L("Аортна", "Aortic"), L("Белодробна", "Pulmonary")];
  const VSIDE = [[L("P ЛП", "P LA"), L("P ЛК", "P LV")], [L("P ДП", "P RA"), L("P ДК", "P RV")], [L("P ЛК", "P LV"), L("P аорта", "P aorta")], [L("P ДК", "P RV"), L("P бел. ствол", "P pulm. trunk")]];
  function valveIcon(g, cx, cy, R, o, n, k) {
    g.fillStyle = "#b88488"; g.beginPath(); g.arc(cx, cy, R, 0, 2 * Math.PI); g.fill();
    g.strokeStyle = "rgba(255,255,255,0.4)"; g.lineWidth = 1.2 * k; g.stroke();
    g.fillStyle = "#141517"; g.strokeStyle = "#3a2326"; g.lineWidth = 1.4 * k;
    if (n === 2) {   // митрална: две платна — „усмивка“ при затворена, елипсовиден отвор при отворена
      if (o > 0.04) { g.beginPath(); g.ellipse(cx, cy, R * 0.78, R * 0.62 * o, 0, 0, 2 * Math.PI); g.fill(); }
      else { g.beginPath(); g.moveTo(cx - R * 0.8, cy - R * 0.1); g.quadraticCurveTo(cx, cy + R * 0.45, cx + R * 0.8, cy - R * 0.1); g.stroke(); }
      return;
    }
    if (o > 0.04) {   // три платна: заоблен триъгълен отвор, върховете — към комисурите
      const r3 = R * 0.86 * o; g.beginPath();
      for (let j = 0; j < 3; j++) { const a = -Math.PI / 6 + j * 2 * Math.PI / 3, a2 = a + 2 * Math.PI / 3, am = a + Math.PI / 3;
        if (!j) g.moveTo(cx + r3 * Math.cos(a), cy + r3 * Math.sin(a));
        g.quadraticCurveTo(cx + r3 * 0.78 * Math.cos(am), cy + r3 * 0.78 * Math.sin(am), cx + r3 * Math.cos(a2), cy + r3 * Math.sin(a2)); }
      g.closePath(); g.fill();
    }
    if (o < 0.5) { g.globalAlpha = 1 - 2 * o; g.beginPath(); for (let j = 0; j < 3; j++) { const a = -Math.PI / 6 + j * 2 * Math.PI / 3; g.moveTo(cx, cy); g.lineTo(cx + R * 0.96 * Math.cos(a), cy + R * 0.96 * Math.sin(a)); } g.stroke(); g.globalAlpha = 1; }
  }
  function drawValves(ctx, g, W, H, k, port) {
    const VS = ctx.VS, now = performance.now() / 1000, ord = [2, 3, 1, 0], nc = port ? 2 : 1, nr = port ? 2 : 4, cw = W / nc, ch = (H - 6 * k) / nr;
    for (let q = 0; q < 4; q++) {
      const j = ord[q], c = q % nc, r_ = Math.floor(q / nc), x0 = c * cw, y0 = 3 * k + r_ * ch, R = Math.min(ch * 0.34, 12 * k), cx = x0 + 9 * k + R, cy = y0 + ch / 2;
      const on = VS.st[j] === 1, fl = clamp(1 - (now - VS.fl[j]) / 0.8, 0, 1);
      valveIcon(g, cx, cy, R, VS.o[j], j === 0 ? 2 : 3, k);
      if (fl > 0) { g.strokeStyle = `rgba(224,49,49,${(0.35 + 0.65 * fl).toFixed(3)})`; g.lineWidth = 2.5 * k; g.beginPath(); g.arc(cx, cy, R + 3 * k, 0, 2 * Math.PI); g.stroke(); }
      if (!port) {   // iPad: пълно име + състояние, отдолу — неравенството, което държи клапата така
        const tx0 = cx + R + 8 * k, y1 = cy - 2 * k, y2 = cy + 13 * k; g.textAlign = "left"; g.textBaseline = "alphabetic";
        g.fillStyle = "#f1f3f5"; g.font = FONT(k, 12.5, 700); g.fillText(TT(VFULL[j]), tx0, y1); let x2 = tx0 + g.measureText(TT(VFULL[j])).width + 5 * k;
        g.fillStyle = on ? "#e9ecef" : "#adb5bd"; g.font = FONT(k, 11.5, on ? 600 : 500); g.fillText(TT(on ? VOPEN : VCLOSED), x2, y1);
        const rs = TT(VSIDE[j][0]) + (on ? " > " : " < ") + TT(VSIDE[j][1]); g.fillStyle = "#ced4da"; g.font = FONT(k, 11, 500); g.fillText(rs, tx0, y2);
        if (fl > 0) { g.fillStyle = `rgba(255,135,135,${(0.4 + 0.6 * fl).toFixed(3)})`; g.font = FONT(k, 11.5, 700); g.fillText(j < 2 ? "S1" : "S2", tx0 + g.measureText(rs).width * (11 / 11.5) + 8 * k, y2); }
        continue;
      }
      let tx = cx + R + 7 * k; const ty = cy + 4.5 * k; g.textAlign = "left"; g.textBaseline = "alphabetic";
      g.fillStyle = "#f1f3f5"; g.font = FONT(k, 13, 700); g.fillText(TT(VN[j]), tx, ty); tx += g.measureText(TT(VN[j])).width + 6 * k;
      g.fillStyle = on ? "#e9ecef" : "#adb5bd"; g.font = FONT(k, 12, on ? 600 : 500); g.fillText(TT(on ? VOPEN : VCLOSED), tx, ty); tx += g.measureText(TT(on ? VOPEN : VCLOSED)).width + 5 * k;
      if (fl > 0) { g.fillStyle = `rgba(255,135,135,${(0.4 + 0.6 * fl).toFixed(3)})`; g.font = FONT(k, 12, 700); g.fillText(j < 2 ? "S1" : "S2", tx, ty); }
    }
  }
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
    if (stg < NC) { if (port) { const f = FOC_R[stg]; ctx.G.flyTo(f[0], f[1] - 0.12 * f[3] * 0.344, f[2], f[3] * FOC_P[stg], f[4], f[5]); } return; }   // телефон: по-далече (тесен кадър), леко нагоре над HUD лентата
    const r = port ? 9.6 : 8.4, rk = asp < 1.3 ? Math.pow(1.3 / asp, 0.8) : 1, hh = r * rk * Math.tan(19 * Math.PI / 180), hw = hh * asp;
    let x = 0.05, y = 0.15; if (port) y += 0.5 * hh; else x -= 0.5 * hw;
    ctx.G.flyTo(x, y, 0, r, 0.04, 1.55);
  }

  // ---------- кадър ----------
  function update(ctx, i, u, dt) {
    ctx.frame++; if (ctx.fixDt) dt = ctx.fixDt; const t0 = ctx.prof ? performance.now() : 0;      // отладка: фиксиран кадър (измерване на плавността при 60 fps)
    const mech = (ctx.st && ctx.st.mech) || "cyc", stg = mech === "curves" ? NC + i : i;
    let raw = null; try { raw = ctx.get(); } catch (e) { raw = null; }
    if (!raw || !isFinite(raw.V_lv) || !isFinite(raw.tc)) raw = MOCK();
    record(ctx, raw);
    ctx.rdt = clamp(num(dt, 0.016), 0, 0.1);
    const S = sample(ctx, stg, dt, raw);
    rValves(ctx, S);
    applyGeom(ctx, S);
    flowUpd(ctx, S, mech);
    vesUpd(ctx, S);
    hud(ctx, stg, S);
    camFix(ctx, stg);
    if (ctx.prof) ctx.prof.push(performance.now() - t0);
    labels(ctx, stg, S);
    legend(ctx, S);
    if (ctx.vm && ctx.frame % 6 === 0) {
      ctx.vm.style.display = "block";
      const t = S.ok ? fill(TT(TX.slow), fx(S.slow, S.slow < 10 ? 1 : 0), fx(S.slowW, S.slowW < 10 ? 1 : 0), fx(S.tau, 2)) : ctx.play.ok ? fill(TT(TX.live), fx(S.tau, 2)) : TT(TX.rec);
      if (ctx.vm.textContent !== t) ctx.vm.textContent = t;
    }
  }
  // ≤6 етикета на етап, 12,5 px, поставени в празното място до структурата (без застъпване)
  const LBL = s => `<span style="font-size:12.5px">${s}</span>`;
  function labels(ctx, stg, S) {
    const out = ctx.labOut, lp = ctx.lp; out.length = 0; let n = 0;
    const put = (t, x, y, z) => { if (n >= 6) return; const q = lp[n++]; q[0] = LBL(t); q[1].set(x, y, z); out.push(q); };
    const { A, ax, Lv, sL, e1, mvD, yL } = ctx, t = ctx.tv2;
    const LVt = () => { t.copy(A).addScaledVector(ax, Lv * sL * 0.45); put(TT(TX.lv), t.x, t.y, -0.1); };
    const LAt = () => { t.copy(ctx.mv).addScaledVector(yL, 0.75 * clamp(ctx.sLa, 0.8, 1.3)).add(ctx.dMV); put(TT(TX.la), t.x, t.y, -0.1); };
    const MVt = () => { t.copy(mvD).addScaledVector(e1, num((S.p || {}).Rar, 1e9) < 1e6 ? -0.75 : 0.55); put(TT(TX.mvl), t.x, t.y, 0); }; // при АР етикетът минава от другата страна, за да не закрива струята
    const TVt = () => { const h = LMA.tv; put(TT(TX.tvl), h[0], h[1] - 0.3, 0); };
    // големите съдове: етикетът е до свободния край на съда (в празното място), не върху лумена
    const AOt = () => { if (!port) put(TT(TX.ao), 0.62, 3.0, 0.4); };   // телефон: горе е числото P ао → без етикет „Аорта“
    const cv = ctx.G.cv, port = (cv.clientWidth || 1) / (cv.clientHeight || 1) < 1.15;
    // телефон: етикетите на АК/БК са един под друг (тесният кадър не побира двата на един ред)
    const AVt = () => port ? put(TT(TX.avl), -0.62, 1.68, 0.5) : put(TT(TX.avl), -0.78, 1.58, 0.5);
    const PVVt = () => port ? put(TT(TX.pvv), 0.36, 1.18, 0.5) : put(TT(TX.pvv), 0.34, 1.42, 0.5);
    const PVt = () => port ? put(TT(TX.pvl), 1.45, 0.95, -1.2) : put(TT(TX.pvl), 2.15, 1.02, -1.2);
    const SVt = () => put(TT(TX.svc), -1.95, 2.0, -0.9);
    const IVt = () => put(TT(TX.ivc), -2.2, -1.0, -1.0);
    // число в празното място на кадъра на етапа: вляво горе (iPad) / горе в средата (телефон)
    const F = stg < NC ? FOC_R[stg] : CAM0, asp = (cv.clientWidth || 1) / (cv.clientHeight || 1), rr_ = F[3] * (port && stg < NC ? FOC_P[stg] : 1), hh = rr_ * 0.344, hw = hh * asp;
    const VAL = s_ => (port ? put(s_, F[0], F[1] + 0.72 * hh, 0.3) : put(s_, F[0] - 0.74 * hw, F[1] + 0.5 * hh, 0.3));
    if (stg === 0) { MVt(); TVt(); LVt(); VAL(fill(TT(TX.pLV), fx(S.P_lv, 0))); }
    else if (stg === 1) { AVt(); PVVt(); VAL(fill(TT(TX.qAV), fx(Math.max(0, S.Q_av), 0))); }
    else if (stg === 2) { AVt(); PVVt(); AOt(); VAL(fill(TT(TX.pAO), fx(S.P_ao, 0))); }
    else if (stg === 3) { AVt(); PVVt(); VAL(fill(TT(TX.pLV), fx(S.P_lv, 0))); }
    else if (stg === 4) { MVt(); TVt(); LAt(); LVt(); VAL(fill(TT(TX.qMV), fx(Math.max(0, S.Q_mv), 0))); }
    else if (stg === 5) { MVt(); TVt(); PVt(); VAL(fill(TT(TX.qMV), fx(Math.max(0, S.Q_mv), 0))); }
    else if (stg === 6) { LAt(); MVt(); TVt(); SVt(); IVt(); VAL(fill(TT(TX.pLA), fx(S.P_la, 1))); }
    else if (stg === NC) { LVt(); LAt(); }
    else if (stg === NC + 1) LVt();
    else { MVt(); LAt(); LVt(); }
  }
  // легенда по изгледа: вихрите — само при патологична (турбулентна) струя
  function legend(ctx, S) {
    const p = S.p || {}, mech = (ctx.st && ctx.st.mech) || "cyc", tb = num(p.Rmr, 1e9) < 1e3 || num(p.Rar, 1e9) < 1e3 || num(p.Vmvp, 0) > 0 || num(p.Rav, 0.004) > 0.02 || num(p.Rmv, 0.004) > 0.02, rg = num(p.Rmr, 1e9) < 1e6 || num(p.Rar, 1e9) < 1e6 || num(p.Vmvp, 0) > 0, key = mech + (tb ? 1 : 0) + (rg ? 2 : 0);
    if (ctx.legKey === key) return; ctx.legKey = key;
    const el = ctx.G.cv.closest(".stage-card"), lg = el && el.querySelector(".legend"); if (!lg) return;
    lg.innerHTML = legFor(mech, tb, rg).map(([c, l, sh]) => `<span><i class="${sh || "dot"}" style="background:${c}"></i>${TT(l)}</span>`).join("");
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
      if (ctx.capTex) ctx.capTex.dispose();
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
    // отладка/проверка (само при извикване): замразяване на момент от цикъла и измервания на кинематиката (cm; 1 ед. ≈ 3,7 cm)
    _pose(f) { const c = this._ctx; if (c) c.fixF = f == null ? null : f; },
    _ftr() { const c = this._ctx; if (!c) return null; const r = c.fdbg || []; c.fdbg = []; return r; },
    _prof(on) { const c = this._ctx; if (!c) return null; const r = c.prof || []; c.prof = on ? [] : null; return r; },
    _fixDt(d) { const c = this._ctx; if (c) c.fixDt = d || 0; },
    _dbg() {
      const c = this._ctx; if (!c || !c.G0 || !c.U) return null;
      const T = THREE, CM = 3.7, S = c.S || {}, o = [0, 0, 0], o2 = [0, 0, 0];
      const at = (u, t, dz) => { const al = u * c.Lv, f = tab4(u, _f4), d = dz == null ? f[2] : dz; return [c.A.x + c.ax.x * al + c.e1.x * t + c.e3.x * d, c.A.y + c.ax.y * al + c.e1.y * t + c.e3.y * d, c.A.z + c.ax.z * al + c.e1.z * t + c.e3.z * d]; };
      const D = p => defJS(c, p[0], p[1], p[2], [0, 0, 0]);
      const dist = (p, q) => { const a = D(p), b = D(q); return Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]) * CM; };
      const along = (p, ax) => { const a = D(p); return ((a[0] - p[0]) * ax.x + (a[1] - p[1]) * ax.y + (a[2] - p[2]) * ax.z) * CM; };
      const h = LMA.hinge, base = (along(h[0], c.ax) + along(h[1], c.ax)) / 2, tv = along(h[3], c.rax);
      const f5 = tab4(0.5, [0, 0, 0, 0]), latW = dist(at(0.5, f5[0] - f5[1]), at(0.5, -1.05)), sepW = dist(at(0.5, f5[0] + f5[1]), at(0.5, 1.1));
      // площ на кухината на ЛК в среза: контурът на ендокарда (o ± a по u) + митралният пръстен, деформиран
      const poly = []; for (let k = 0; k <= 20; k++) { const u = k / 20, f = tab4(u, [0, 0, 0, 0]); poly.push(D(at(u, f[0] - f[1]))); }
      for (let k = 20; k >= 0; k--) { const u = k / 20, f = tab4(u, [0, 0, 0, 0]); poly.push(D(at(u, f[0] + f[1]))); }
      let A2 = 0; for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) A2 += poly[j][0] * poly[i][1] - poly[i][0] * poly[j][1];
      const apex = Math.hypot(...D(at(0.08, 0)).map((v, i) => v - at(0.08, 0)[i])) * CM;
      return { tau: S.tau, phase: S.phase, V_lv: S.V_lv, V_la: S.V_la, mv_open: S.mv_open, sR: c.G0.sR, sL: c.G0.sL, om: c.om, pro: c.pro, twistDeg: c.G0.tw * 180 / Math.PI,
        baseCm: base, tapseCm: tv, apexCm: apex, latWallCm: latW, septCm: sepW, areaCm2: Math.abs(A2) / 2 * CM * CM };
    },
    _m2s(x, y, dz) { return PX.f(x, y, dz || 0); },
    _trace() { const c = this._ctx; if (!c) return null; if (!c.trace) { c.trace = new Float32Array(5 * 240); return []; } return Array.from(c.trace); }
  };
})();
