/* ===== gasx: 3D „Газообмен, V/Q и транспорт на O₂ и CO₂“ — макро → микро → молекула. САМО рендерира getState(). =====
   getState() = {...s, ...derived, p} от site/js/sections/gasx.js (без физиология тук; при липса — MOCK() от spec.json).
   Сцени (всички в началото на координатите, активна е само една; смяната е с кратко преливане):
     етапи 1 и 6 — макро (cm): белите дробове HuBMAP HRA (CC BY 4.0, hraLungRaw()), трахея/бронхи, белодробни артерии и вени
       от BodyParts3D (© DBCLS, CC BY-SA 2.1 JP), вписани по кутията на белите дробове на атласа (m/bp_lungs.txt);
     етап 2 — респираторна мембрана (µm): слоевете са увеличени EXM× (дебелина ∝ 1/D), еритроцитът 7,5 µm и капилярът 8 µm са в истински мащаб;
     етап 3 — алвеоларен капиляр 70 µm: еритроцити в редица, скорост ∝ 1/tt (забавено SLOW×), цвят по prof [[t, PO₂]], маркер tEq;
     етап 4 — хемоглобин HbA, истинските координати PDB 1GZX (HB_PDB от blood-3d.js; повърхност MK.blob само в „Реалистичен“);
     етап 5 — срязан еритроцит в капиляр: CO₂ + H₂O → HCO₃⁻ (карбоанхидраза), HCO₃⁻ / Cl⁻ 1:1 през лента 3, 70/23/7;
     етап 7 — системен капиляр между мускулни влакна, O₂ към митохондриите ∝ ext.
   Входни променливи: PIO2, PAO2, PACO2, PaO2, PvO2, PvCO2, Pend, tt, tEq, eqFrac, prof, SaO2, SvO2, p50, CaO2, CvO2, DO2, VO2, ext,
   AaG, apexO2, baseO2, vqR, fDis, fCarb, fHCO3, Hb, co, sh, D, ex, alt, fio2, VA, Patm, CO, p.pre.
   SEC3D.gasx.mount(wrap, getState) → stop: заменя wrap с поетапен изглед (stageViewer) на същото място. */
(function () {
  "use strict";
  const ID = "gasx";
  const EN = {}, L = (bg, en) => { EN[bg] = en; return bg; };
  const TT = s => (typeof window.T === "function" ? window.T(s) : s);
  const isEN = () => window.PHYS_LANG === "en";
  const fx = (x, d) => { const s = (isFinite(x) ? +x : 0).toFixed(d); return (isEN() ? s : s.replace(".", ",")).replace(/^-/, "−"); };
  const clamp = (x, a, b) => (x < a ? a : x > b ? b : x);
  const sm = x => (x <= 0 ? 0 : x >= 1 ? 1 : x * x * (3 - 2 * x));
  const num = (v, d) => (typeof v === "number" && isFinite(v) ? v : d);
  const LOW = () => (typeof LOWGPU !== "undefined" && !!LOWGPU) || (typeof navigator !== "undefined" && navigator.maxTouchPoints > 1);
  const isReal = () => !(typeof MK !== "undefined" && MK.real === false);
  const SP = x => ({ x, v: 0 });
  function spr(s, g, w, dt) { const y = s.x - g, c = s.v + w * y, e = Math.exp(-w * dt); s.x = g + (y + c * dt) * e; s.v = (s.v - w * c * dt) * e; return s.x; }
  const RNG = seed => { let s = seed >>> 0; return () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296); };
  const lin = (T, h) => (typeof LIN === "function" ? LIN(T, h) : new T.Color(h).convertSRGBToLinear());
  const now = () => performance.now() / 1000;
  const SLOW = 4;   // капилярният транзит е забавен 4× (за окото)
  const EXM = 4;    // слоевете на мембраната са увеличени 4×; еритроцитът и капилярът са в истински мащаб
  const PREF = 270; // mmHg на „видима“ частица в макро (гъстота ∝ парциално налягане)

  // ---------- цветове (ZC / 3D_API.md; без зелено, жълто, златисто, кремаво) ----------
  const C = {
    lung: "#c4566a", aw: "#a27c86", art: "#6b2a40", vein: "#a3303c",
    o2: "#e03131", o2f: "#ff6b6b", co2: "#adb5bd", h2o: "#99e9f2", hco3: "#1c7ed6", cl: "#4dabf7",
    surf: "#e9a29a", epi: "#c47685", inter: "#86586c", endo: "#a8495c", nuc: "#5a2a48", alv: "#bf7c86", tisD: "#3b1820",
    deox: "#2e0810", ven: "#4e0d19", ox: "#c22a30", eq: "#9c36b5",
    hA: "#e8590c", hA2: "#d9480f", hB: "#4263eb", hB2: "#5c7cfa", heme: "#7a1f1f", fe: "#d9480f", coG: "#868e96",
    prot: "#9c36b5", cyto: "#6e1220", hbG: "#8a1a22", rbc: "#9a1b24",
    mus: "#94404a", mito: "#5a2238", back: "#2a1519", backH: "#22121a",
    // етап 2 (срез на преградата): естествени, неутрални тонове; въздухът е тъмен синьо-сив
    air0: "#141920", air1: "#37414e", airW: "#5f5560", fog: "#2f3845", ep2: "#b8918e", ep2b: "#9c7a7e", lum: "#6f4f5a", int2: "#6b5b7d", bm2: "#4c3d5e", en2: "#d4bfc4", en2b: "#b39ca5",
    nuc2: "#4a3a63", film: "#e6e0ee", lam: "#efe7f0", col: "#bdb2cc",
    // етап 6: консолидация, венозна кръв, вложка
    cons: "#4f2440", vv: "#5a1238", alvI: "#d08a96", o2h: "#ffc9c9", plate: "#15171c", plateL: "#5c636e"
  };

  // ---------- текстове ----------
  const TX = {
    title: L("Газообмен в 3D: от въздуха до митохондриите", "Gas exchange in 3D: from the air to the mitochondria"),
    intro: L("Белите дробове (≈ 23 cm) и дихателните пътища са в истински мащаб; в микросцените еритроцитът (7,5 µm) и капилярът (8 µm) също, а хемоглобинът е истинската структура PDB 1GZX. Молекулите O₂ и CO₂ са увеличени, за да се виждат.",
      "The lungs (≈ 23 cm) and airways are at true scale; in the micro scenes so are the red cell (7.5 µm) and the capillary (8 µm), and haemoglobin is the real PDB 1GZX structure. O₂ and CO₂ molecules are enlarged so that they can be seen."),
    introS: L("Опростен изглед: същите сцени без отражения от среда; хемоглобинът е показан само с веригите, без повърхност.", "Simplified view: the same scenes without environment reflections; haemoglobin is shown as chains only, without a surface."),
    load: L("Зареждане на белите дробове…", "Loading the lungs…"),
    credit: L("3D: бели дробове — HuBMAP HRA (CC BY 4.0); бронхи и белодробни съдове — BodyParts3D © DBCLS (CC BY-SA 2.1 JP)", "3D: lungs — HuBMAP HRA (CC BY 4.0); bronchi and pulmonary vessels — BodyParts3D © DBCLS (CC BY-SA 2.1 JP)"),
    creditHb: L("Хемоглобин: PDB 1GZX (Paoli et al., 1996)", "Haemoglobin: PDB 1GZX (Paoli et al., 1996)"),
    trach: L("Трахея", "Trachea"), bron: L("Бронхи", "Bronchi"),
    alv: L("Алвеола", "Alveolus"), surf: L("Сурфактант", "Surfactant"), epi: L("Пневмоцит I", "Type I cell"), inter: L("Интерстиций", "Interstitium"), endo: L("Ендотел", "Endothelium"), rbc: L("Еритроцит", "Red cell"),
    inlet: L("Вход", "Inlet"), outlet: L("Изход", "Outlet"), noEq: L("Без изравняване", "No equilibration"),
    heme: L("хем + Fe²⁺", "haem + Fe²⁺"),
    ca: L("Карбоанхидраза", "Carbonic anhydrase"), band3: L("Лента 3", "Band 3"), plasma: L("Плазма", "Plasma"), cyto: L("Цитоплазма с Hb", "Cytoplasm with Hb"),
    fromTis: L("CO₂ от тъканта", "CO₂ from tissue"), toAlv: L("CO₂ към алвеолата", "CO₂ to alveolus"),
    apex: L("Връх", "Apex"), base: L("Основа", "Base"), shunt: L("Шънт", "Shunt"), dead: L("Мъртво пр.", "Dead space"), norm: L("Норма", "Normal"), cons: L("Консолидация", "Consolidation"), pa: L("Белодробна артерия", "Pulmonary artery"), pv: L("Белодробни вени", "Pulmonary veins"),
    mito: L("Митохондрии", "Mitochondria"), mus: L("Мускулно влакно", "Muscle fibre"), artEnd: L("Артериален край", "Arterial end"), venEnd: L("Венозен край", "Venous end"),
    // HUD
    hAir: L("сух въздух → трахея → алвеола", "dry air → trachea → alveolus"),
    hLung: L("В белия дроб", "In the lung"), hTis: L("В тъканта", "In the tissue"), hR: L("R (висок афинитет)", "R (high affinity)"), hT: L("T (нисък афинитет)", "T (low affinity)"),
    h5T: L("Тъкан: CO₂ влиза, HCO₃⁻ излиза срещу Cl⁻", "Tissue: CO₂ enters, HCO₃⁻ leaves in exchange for Cl⁻"),
    h5L: L("Бял дроб: обратно — HCO₃⁻ влиза, CO₂ излиза", "Lung: reversed — HCO₃⁻ enters, CO₂ leaves"),
    hExt: L("екстракция", "extraction"), hShunt: L("шънт", "shunt"), hMem: L("мембрана", "membrane"),
    // статистики
    sPdry: L("PO₂ на сух въздух", "PO₂ of dry air"), sPIO2: L("PIO₂ (трахея)", "PIO₂ (trachea)"), sPAO2: L("PAO₂ (алвеола)", "PAO₂ (alveolus)"), sPACO2: L("PACO₂", "PACO₂"), sPatm: L("Атмосферно налягане", "Barometric pressure"),
    sGO2: L("Градиент O₂", "O₂ gradient"), sGCO2: L("Градиент CO₂", "CO₂ gradient"), sD: L("Дифузионен капацитет", "Diffusing capacity"), sPv: L("PvO₂ (вход)", "PvO₂ (inlet)"),
    sTt: L("Транзит tt", "Transit tt"), sTeq: L("Изравняване tEq", "Equilibration tEq"), sPend: L("PO₂ в края", "End-capillary PO₂"),
    sSa: L("SaO₂", "SaO₂"), sSv: L("SvO₂", "SvO₂"), sP50: L("P50", "P50"), sCa: L("CaO₂", "CaO₂"), sCO: L("COHb", "COHb"),
    sHCO3: L("като HCO₃⁻", "as HCO₃⁻"), sCarb: L("карбамино-Hb", "carbamino-Hb"), sDis: L("разтворен", "dissolved"), sPCO2: L("PvCO₂ → PaCO₂", "PvCO₂ → PaCO₂"),
    sApex: L("PO₂ връх (V/Q 3,3)", "PO₂ apex (V/Q 3.3)"), sBase: L("PO₂ основа (V/Q 0,63)", "PO₂ base (V/Q 0.63)"), sSh: L("Шънт", "Shunt"), sPa: L("PaO₂", "PaO₂"), sAaG: L("A–a градиент", "A–a gradient"),
    sDO2: L("Доставка DO₂", "Delivery DO₂"), sVO2: L("Консумация VO₂", "Consumption VO₂"), sExt: L("Екстракция", "Extraction"), sHb: L("Хемоглобин", "Haemoglobin")
  };

  // ---------- етапи (spec.json → t, short, badge, d) + английски ----------
  const SD = [
    ["Пътят на O₂: въздух → алвеола", "The path of O₂: air → alveolus", "Въздух", "Air", "1",
      "Сухият въздух има PO₂ 160 mmHg. В трахеята водната пара (47 mmHg) го сваля до 150, а в алвеолата CO₂ го разрежда до ≈104 mmHg (алвеоларно газово уравнение).",
      "Dry air has a PO₂ of 160 mmHg. In the trachea water vapour (47 mmHg) lowers it to 150, and in the alveolus CO₂ dilutes it to ≈104 mmHg (alveolar gas equation)."],
    ["Дифузия през респираторната мембрана", "Diffusion across the respiratory membrane", "Мембрана", "Membrane", "2",
      "Мембраната е 0,2–0,6 µm: сурфактант, алвеоларен епител, интерстиций, ендотел. O₂ дифундира по градиент ≈64 mmHg (104 → 40), CO₂ — по ≈5 mmHg, но 20 пъти по-лесно (Фик).",
      "The membrane is 0.2–0.6 µm: surfactant, alveolar epithelium, interstitium, endothelium. O₂ diffuses down a ≈64 mmHg gradient (104 → 40); CO₂ down only ≈5 mmHg, but 20 times more easily (Fick)."],
    ["Изравняване по капиляра", "Equilibration along the capillary", "Капиляр", "Capillary", "3",
      "Еритроцитът минава покрай алвеолата за ≈0,75 s, но PO₂ се изравнява с алвеоларното още за ≈0,25 s — има голям резерв. При натоварване транзитът е ≈0,3 s, а при удебелена мембрана резервът се губи.",
      "A red cell passes the alveolus in ≈0.75 s, but its PO₂ reaches the alveolar value after only ≈0.25 s — a large reserve. In exercise the transit is ≈0.3 s, and with a thickened membrane the reserve is lost."],
    ["Хемоглобин и кривата на дисоциация", "Haemoglobin and the dissociation curve", "Hb", "Hb", "4",
      "Всеки Hb свързва 4 O₂ кооперативно (S-крива). При PO₂ 100 Hb е наситен 97 %, при 40 — 75 %. Ацидоза, топлина и 2,3-BPG изместват кривата надясно (P50 ↑) и O₂ се отдава по-лесно.",
      "Each Hb binds 4 O₂ cooperatively (S-shaped curve). At PO₂ 100 Hb is 97 % saturated, at 40 — 75 %. Acidosis, heat and 2,3-BPG shift the curve to the right (P50 ↑), so O₂ is released more easily."],
    ["Транспорт на CO₂ и хлоридно изместване", "CO₂ transport and the chloride shift", "CO₂", "CO₂", "5",
      "≈70 % от CO₂ се носи като HCO₃⁻: карбоанхидразата в еритроцита образува H₂CO₃, HCO₃⁻ излиза срещу Cl⁻ (лента 3). 23 % е карбамино-Hb, 7 % е разтворен. В белия дроб процесът тече обратно (ефект на Холдейн).",
      "≈70 % of CO₂ is carried as HCO₃⁻: carbonic anhydrase in the red cell forms H₂CO₃, and HCO₃⁻ leaves in exchange for Cl⁻ (band 3). 23 % is carbamino-Hb, 7 % is dissolved. In the lung the process runs in reverse (Haldane effect)."],
    ["V/Q: връх и основа, шънт", "V/Q: apex and base, shunt", "V/Q", "V/Q", "6",
      "На върха V/Q ≈ 3 (PAO₂ ≈ 130), в основата ≈ 0,6 (PAO₂ ≈ 89). Шънтът (V/Q = 0) пропуска венозна кръв и PaO₂ пада; 100 % O₂ почти не помага, защото кръвта не стига до вентилирана алвеола.",
      "At the apex V/Q ≈ 3 (PAO₂ ≈ 130), at the base ≈ 0.6 (PAO₂ ≈ 89). A shunt (V/Q = 0) lets venous blood through and PaO₂ falls; 100 % O₂ hardly helps, because that blood never reaches a ventilated alveolus."],
    ["Доставка към тъканите", "Delivery to the tissues", "Тъкан", "Tissue", "7",
      "DO₂ = CO·CaO₂ ≈ 1000 mL/min; тъканите извличат ≈25 % (VO₂ 250 mL/min), затова SvO₂ е ≈75 %. При анемия или CO доставката пада и екстракцията расте.",
      "DO₂ = CO·CaO₂ ≈ 1000 mL/min; the tissues extract ≈25 % (VO₂ 250 mL/min), so SvO₂ is ≈75 %. In anaemia or CO poisoning delivery falls and extraction rises."]
  ];
  const STG = SD.map(a => { L(a[0], a[1]); L(a[2], a[3]); L(a[5], a[6]); EN["#. " + a[0]] = "#. " + a[1]; EN[a[4] + ". " + a[0]] = a[4] + ". " + a[1]; EN[a[4] + ". " + a[2]] = a[4] + ". " + a[3]; EN["<span>" + a[4] + "</span>" + a[2]] = "<span>" + a[4] + "</span>" + a[3]; return { t: a[0], short: a[2], badge: a[4], d: a[5] }; });

  // „В 3D:“ — какво се движи и кое е опростено (над легендата)
  const MZD = [
    L("В 3D: молекулите O₂ влизат по трахеята; гъстотата им ∝ PO₂ (сух въздух → трахея → алвеола). В трахеята се добавят водни пари, в алвеолите — CO₂. N₂ не е показан; молекулите не са в мащаб; скоростта ∝ VA.",
      "In 3D: O₂ molecules enter along the trachea; their density ∝ PO₂ (dry air → trachea → alveolus). Water vapour joins in the trachea, CO₂ in the alveoli. N₂ is not shown; molecules are not to scale; speed ∝ VA."),
    L("В 3D: срез през алвеоларната преграда (като на ТЕМ): алвеола отгоре и отдолу, капиляр с еритроцит между тях. Тънката страна (≈0,3 µm: пневмоцит I, слята базална мембрана, ендотел) е увеличена 3×; дебелата има колаген. При D↓ интерстициумът се удебелява, а O₂ минава по-бавно и по-рядко (поток ∝ D·ΔP). Молекулите не са в мащаб.",
      "In 3D: a section through the alveolar septum (as in TEM): an alveolus above and below, a capillary with a red cell between them. The thin side (≈0.3 µm: type I cell, fused basement membrane, endothelium) is magnified 3×; the thick side has collagen. When D falls the interstitium thickens and O₂ crosses more slowly and less often (flux ∝ D·ΔP). Molecules are not to scale."),
    L("В 3D: еритроцитите вървят в редица (транзитът е забавен 4×, броят им ∝ Hb); цветът им следва PO₂ по дължината на капиляра. O₂ навлиза там, където градиентът още е голям; маркерът е мястото на изравняване (tEq).",
      "In 3D: red cells move in single file (transit slowed 4×, their number ∝ Hb); their colour follows PO₂ along the capillary. O₂ enters where the gradient is still large; the ring marks the equilibration point (tEq)."),
    L("В 3D: истинската структура на HbA (PDB 1GZX). Цикъл бял дроб ↔ тъкан: свързаните O₂ = SaO₂ или SvO₂ (по 25 % на хем), свободните O₂ ∝ PO₂; CO заема хема (сиво); при насищане α₂β₂ се завърта спрямо α₁β₁ (T → R).",
      "In 3D: the real structure of HbA (PDB 1GZX). Lung ↔ tissue cycle: bound O₂ = SaO₂ or SvO₂ (25 % per haem), free O₂ ∝ PO₂; CO occupies haem (grey); on saturation α₂β₂ rotates relative to α₁β₁ (T → R)."),
    L("В 3D: срязан еритроцит в капиляр; молекулите са силно увеличени. Цикъл: в тъканта CO₂ влиза и излиза като HCO₃⁻ срещу Cl⁻ (1:1), в белия дроб — обратно. Потоците са в пропорция HCO₃⁻ / карбамино / разтворен; броят ∝ PvCO₂.",
      "In 3D: a cut-open red cell in a capillary; molecules are greatly enlarged. Cycle: in the tissue CO₂ enters and leaves as HCO₃⁻ in exchange for Cl⁻ (1:1), in the lung the reverse. Fluxes are in the ratio HCO₃⁻ / carbamino / dissolved; their number ∝ PvCO₂."),
    L("В 3D: белият дроб е по-светъл там, където PO₂ на звеното е по-висок (върхът). При шънт основата на десния дроб е консолидирана (без въздух, V/Q = 0): кръвта ѝ остава венозна и влиза тъмна в белодробните вени. Вложката: мъртво пространство, норма, шънт; при 100 % O₂ вентилираните алвеоли се пълнят с O₂, а шънтът остава тъмен.",
      "In 3D: the lung is lighter where the unit PO₂ is higher (the apex). With a shunt the base of the right lung is consolidated (airless, V/Q = 0): its blood stays venous and enters the pulmonary veins dark. Inset: dead space, normal, shunt; on 100 % O₂ the ventilated alveoli fill with O₂, but the shunt stays dark."),
    L("В 3D: системен капиляр между мускулни влакна (набраздени саркомери). Еритроцитите отдават O₂ към митохондриите (брой ∝ екстракцията) и потъмняват към венозния край (SvO₂).",
      "In 3D: a systemic capillary between muscle fibres (striated sarcomeres). Red cells give O₂ to the mitochondria (number ∝ extraction) and darken towards the venous end (SvO₂).")
  ];

  // ---------- легенда по етап (3–7 реда; само цветове, които са в сцената) ----------
  const LR = {
    lungT: [C.lung, L("бели дробове (полупрозрачни)", "lungs (see-through)"), "box"],
    aw: [C.aw, L("трахея и бронхи", "trachea and bronchi"), "box"],
    o2g: [C.o2f, L("O₂: гъстота ∝ PO₂", "O₂: density ∝ PO₂")],
    h2o: [C.h2o, L("водни пари (47 mmHg)", "water vapour (47 mmHg)")],
    co2a: [C.co2, L("CO₂ в алвеолите ∝ PACO₂", "CO₂ in the alveoli ∝ PACO₂")],
    surf: [C.surf, L("сурфактант и течност", "surfactant and fluid"), "box"],
    epi: [C.epi, L("пневмоцит тип I", "type I pneumocyte"), "box"],
    inter: [C.inter, L("интерстиций: ∝ 1/D", "interstitium: ∝ 1/D"), "box"],
    endo: [C.endo, L("ендотел на капиляра", "capillary endothelium"), "box"],
    rbcO: [C.ox, L("еритроцит: яркочервен = богат на O₂", "red cell: bright = O₂-rich")],
    rbcD: [C.ven, L("тъмночервен = беден на O₂", "dark red = O₂-poor")],
    o2in: [C.o2f, L("O₂ → кръвта ∝ PAO₂", "O₂ → blood ∝ PAO₂")],
    co2out: [C.co2, L("CO₂ → алвеолата", "CO₂ → alveolus")],
    alv: [C.alv, L("стена на алвеолите", "alveolar wall"), "box"],
    eq: [C.eq, L("място на изравняване (tEq)", "equilibration point (tEq)")],
    hA: [C.hA, L("α-вериги (α₁, α₂)", "α chains (α₁, α₂)"), "box"],
    hB: [C.hB, L("β-вериги (β₁, β₂)", "β chains (β₁, β₂)"), "box"],
    heme: [C.heme, L("хем с Fe²⁺", "haem with Fe²⁺"), "box"],
    o2b: [C.o2, L("O₂: свързан и свободен ∝ PO₂", "O₂: bound and free ∝ PO₂")],
    co: [C.coG, L("CO: заема хема (COHb)", "CO: occupies haem (COHb)")],
    co2: [C.co2, L("CO₂ (3 атома в линия)", "CO₂ (3 atoms in a line)")],
    h2o5: [C.h2o, L("H₂O", "H₂O")],
    hco3: [C.hco3, L("HCO₃⁻ (4 атома)", "HCO₃⁻ (4 atoms)")],
    cl: [C.cl, L("Cl⁻ (едра сфера)", "Cl⁻ (large sphere)")],
    prot: [C.prot, L("карбоанхидраза; лента 3", "carbonic anhydrase; band 3"), "box"],
    rbc5: [C.hbG, L("еритроцит: цитоплазма с Hb", "red cell: cytoplasm with Hb"), "box"],
    lungVQ: [C.alvI, L("бял дроб и алвеоли: по-светли ∝ PO₂", "lung and alveoli: lighter ∝ PO₂"), "box"],
    cons: [C.cons, L("консолидация: без въздух (V/Q = 0)", "consolidation: airless (V/Q = 0)"), "box"],
    rbcV: [C.vv, L("венозна кръв, и в шънта (PvO₂)", "venous blood, also in the shunt (PvO₂)")],
    rbcA6: [C.ox, L("кръв след вентилирана алвеола", "blood after a ventilated alveolus")],
    o2v: [C.o2f, L("O₂ в алвеолата: брой ∝ PO₂ (mmHg)", "O₂ in the alveolus: number ∝ PO₂ (mmHg)")],
    surf2: [C.film, L("сурфактант (тънък филм)", "surfactant (thin film)"), "box"],
    epi2: [C.ep2, L("пневмоцити I и II", "type I and II cells"), "box"],
    inter2: [C.int2, L("интерстиций и колаген: ∝ 1/D", "interstitium and collagen: ∝ 1/D"), "box"],
    endo2: [C.en2, L("ендотел на капиляра", "capillary endothelium"), "box"],
    art: [C.art, L("белодробни артерии", "pulmonary arteries"), "box"],
    vein: [C.vein, L("белодробни вени", "pulmonary veins"), "box"],
    rbcA: [C.ox, L("кръв след алвеолите (∝ PO₂)", "blood after the alveoli (∝ PO₂)")],
    rbcS: [C.ven, L("шънт: заобикаля алвеолите", "shunt: bypasses the alveoli")],
    o2t: [C.o2f, L("O₂ → митохондриите ∝ екстракция", "O₂ → mitochondria ∝ extraction")],
    mus: [C.mus, L("мускулно влакно (саркомери)", "muscle fibre (sarcomeres)"), "box"],
    mito: [C.mito, L("митохондрии", "mitochondria"), "box"]
  };
  const LEGS = [["lungT", "aw", "o2g", "h2o", "co2a"], ["surf2", "epi2", "inter2", "endo2", "rbcO", "o2in", "co2out"], ["rbcO", "rbcD", "o2in", "endo", "alv", "eq"],
    ["hA", "hB", "heme", "o2b", "co"], ["co2", "h2o5", "hco3", "cl", "prot", "rbc5", "endo"], ["lungVQ", "cons", "art", "vein", "rbcA6", "rbcV", "o2v"], ["rbcO", "rbcD", "o2t", "endo", "mus", "mito"]];
  Object.keys(LR).forEach(k => { const [c, bg, sh] = LR[k], i = `<i class="${sh || "dot"}" style="background:${c}"></i>`; EN[i + bg] = i + EN[bg]; });
  const PN = { normal: L("Норма в покой", "Normal at rest"), exer: L("Тежко натоварване", "Heavy exercise"), alt: L("Височина 4500 m", "Altitude 4500 m"), ever: L("Еверест без кислород", "Everest without oxygen"),
    hypo: L("Хиповентилация", "Hypoventilation"), fib: L("Удебелена мембрана", "Thickened membrane"), shunt: L("Шънт 30 %", "Shunt 30 %"), shuntO2: L("Шънт + 100 % O₂", "Shunt + 100 % O₂"), anem: L("Анемия", "Anaemia"), "": L("Собствени стойности", "Custom values") };

  // ---------- MOCK: само докато моделът липсва (spec.json → mock) + бавна вариация ----------
  const MOCKV = { PIO2: 150, PAO2: 101, PACO2: 41, PaO2: 95, PaCO2: 41, PvO2: 39, PvCO2: 47, Pend: 101, tt: 0.75, tEq: 0.23, eqFrac: 0.31, SaO2: 97, SvO2: 73, p50: 26.8, CaO2: 197, CvO2: 148, DO2: 987, VO2: 250, ext: 25, AaG: 5,
    apexO2: 135, baseO2: 85, unitO2: 101, vqR: 0.8, fDis: 7, fCarb: 23, fHCO3: 70, Hb: 15, co: 0, sh: 2, D: 100, ex: 0, alt: 0, fio2: 21, VA: 4.2, Patm: 760, CO: 5,
    prof: [[0, 40], [0.1, 80], [0.25, 100], [0.75, 101]] };
  function MOCK() {
    const t = now(), o = Object.assign({}, MOCKV), w = Math.sin(t * 0.25);
    o.PAO2 = 101 + 2 * w; o.PaO2 = 95 + 2 * w; o.t = t;
    o.p = { alt: 0, fio2: 21, VA: 4.2, ex: 0, D: 100, sh: 2, Hb: 15, pH: 7.4, temp: 37, dpg: 100, co: 0, pre: "normal" };
    return o;
  }
  function defGet() {
    try { const S = window.__S && window.__S[ID], M = window.__M && window.__M[ID]; if (S && S.s && M && M.derived) return Object.assign({}, S.s, M.derived(S.s, S.p), { p: S.p }); } catch (e) { /* MOCK */ }
    return MOCK();
  }
  const oxF = P => clamp((P - 20) / 80, 0, 1);   // цветова скала: PO₂ 20 → 100 mmHg (само визуално)
  function profAt(pr, t, d) {
    if (!pr || !pr.length) return d; if (t <= pr[0][0]) return pr[0][1];
    for (let i = 1; i < pr.length; i++) if (pr[i][0] >= t) { const a = pr[i - 1], b = pr[i], f = (t - a[0]) / Math.max(1e-9, b[0] - a[0]); return a[1] + (b[1] - a[1]) * f; }
    return pr[pr.length - 1][1];
  }

  // ---------- шейдъри ----------
  const NOISE = `float e3h(vec3 p){p=fract(p*.3183099+.1);p*=17.;return fract(p.x*p.y*p.z*(p.x+p.y+p.z));}
float e3n(vec3 x){vec3 i=floor(x),f=fract(x);f=f*f*(3.-2.*f);return mix(mix(mix(e3h(i),e3h(i+vec3(1,0,0)),f.x),mix(e3h(i+vec3(0,1,0)),e3h(i+vec3(1,1,0)),f.x),f.y),mix(mix(e3h(i+vec3(0,0,1)),e3h(i+vec3(1,0,1)),f.x),mix(e3h(i+vec3(0,1,1)),e3h(i+vec3(1,1,1)),f.x),f.y),f.z);}
float e3f(vec3 p){float a=.5,s=0.;for(int i=0;i<4;i++){s+=a*e3n(p);p*=2.07;a*=.5;}return s;}`;
  const VOR = `vec3 h33(vec3 p){p=vec3(dot(p,vec3(127.1,311.7,74.7)),dot(p,vec3(269.5,183.3,246.1)),dot(p,vec3(113.5,271.9,124.6)));return fract(sin(p)*43758.5453);}
vec3 vor(vec3 p){vec3 i=floor(p),f=fract(p);float d1=8.,d2=8.;for(int z=-1;z<=1;z++)for(int y=-1;y<=1;y++)for(int x=-1;x<=1;x++){vec3 b=vec3(float(x),float(y),float(z)),r=b+h33(i+b)*.85-f;float d=dot(r,r);if(d<d1){d2=d1;d1=d;}else if(d<d2){d2=d;}}return vec3(sqrt(d2)-sqrt(d1),0.,sqrt(d1));}`;
  const OUTF = "gl_FragColor = vec4( outgoingLight, diffuseColor.a );";   // r128

  // ================= КОНФИГУРАЦИЯ =================
  // камера по етап: [x, y, z, r, th, phi]; всички сцени са около началото (макро в cm, микро в µm, Hb в nm)
  const FOC = [[0, 2.5, 0, 50, 0.3, 1.45], [0, 0.2, -3, 36, 0.3, 1.16], [0, 3, 0, 64, 0.22, 1.34], [0, 0, 0, 11.5, 0.45, 1.32], [0, 0.9, 0, 12.5, 0.18, 1.27], [0, 0, 0, 48, -0.35, 1.5], [0, 0, 0, 50, 0.3, 1.38]];
  const SCN = [0, 1, 2, 3, 4, 0, 5];   // етап → сцена (0 = макро)
  function mkCfg(H, id, h) {
    return {
      id, title: TX.title, intro: isReal() ? TX.intro : TX.introS, h: h || 460, dur: 9,
      cam: (f => ({ r: f[3], th: f[4], phi: f[5], target: [f[0], f[1], f[2]], min: 3, max: 200, fov: 38 }))(FOC[0]),
      foc: FOC, legend: LEGS[0].map(k => LR[k]), stages: STG,
      build(G, T, ctx) { build(G, T, ctx, H); },
      update(ctx, i, u, dt, tAbs) { if (ctx.dead || H.dead) return; try { update(ctx, i, u, dt, tAbs); } catch (e) { if (!ctx.errLogged) { ctx.errLogged = 1; console.error("gasx-3d update:", e); } } },
      labels(ctx) { return ctx.dead || !ctx.labOut ? [] : ctx.labOut; },
      stats(ctx, i) { try { return ctx.dead || !ctx.S ? [] : stats(ctx, i); } catch (e) { return []; } }
    };
  }

  function build(G, T, ctx, H) {
    H.ctx = ctx; ctx.H = H; ctx.G = G; ctx.T = T; if (window.SEC3D && SEC3D[ID]) SEC3D[ID]._ctx = ctx;
    ctx.get = () => (H.get ? H.get() : defGet());
    (window.__cleanups = window.__cleanups || []).push(() => dispose(ctx));
    if (typeof MK !== "undefined") { try { MK.usedView = typeof curView !== "undefined" ? curView : location.hash; } catch (e) { /* без превключвател */ } }
    const low = ctx.low = LOW(), REAL = ctx.real = isReal(), sc = G.scene;
    if (low && G.ren && G.ren.setPixelRatio) { const ph = Math.min(screen.width, screen.height) < 600; G.ren.setPixelRatio(Math.min(window.devicePixelRatio || 1, ph ? 1.25 : 1.5)); }
    G.ren.toneMappingExposure = 1.0; G.cam.near = 0.15; G.cam.far = 700; G.cam.updateProjectionMatrix();
    G.ren.localClippingEnabled = true;
    const V = (x, y, z) => new T.Vector3(x, y, z);
    Object.assign(ctx, { _a: V(0, 0, 0), _b: V(0, 0, 0), _c: V(0, 0, 0), _d: V(0, 0, 0), _e: V(0, 0, 0), _v: V(0, 0, 0), _s: V(1, 1, 1), _m: new T.Matrix4(), _q: new T.Quaternion(), _q2: new T.Quaternion(), tc: new T.Color(), X: V(1, 0, 0), Y: V(0, 1, 0), Z: V(0, 0, 1) });
    ctx.cDe = lin(T, C.deox); ctx.cVe = lin(T, C.ven); ctx.cOx = lin(T, C.ox); ctx.cVv = lin(T, C.vv); ctx.cO2 = lin(T, C.o2f); ctx.cO2h = lin(T, C.o2h);
    ctx.si = -1; ctx.cur = -1; ctx.fr = 0; ctx.tS = 0; ctx.sc = {}; ctx.op = { vq: SP(0) };
    ctx.labP = []; for (let k = 0; k < 8; k++) ctx.labP.push(["", V(0, 0, 0)]); ctx.labOut = [];
    ctx.gM = new T.Group(); sc.add(ctx.gM); ctx.sc[0] = { g: ctx.gM, upd: (c, S, dt, t, i) => macroUpd(c, S, dt, i), lab: (c, S, i) => macroLab(c, S, i) };
    if (REAL && window.ORG && ORG.env) ORG.env(G).catch(() => {});
    else { const k = new T.DirectionalLight(0xffffff, 0.6); k.position.set(3, 5, 4); sc.add(k); }
    buildHud(ctx); buildChip(ctx);
    const wrapEl = G.cv.parentNode;
    { const c = document.createElement("div"); c.className = "credit3d gxc"; c.style.cssText = "max-width:62%;font-size:9.5px;line-height:1.3;text-align:right"; c.textContent = TT(TX.credit); wrapEl.appendChild(c); ctx.credit = c; }
    const msg = document.createElement("div"); msg.style.cssText = "position:absolute;inset:0;display:flex;align-items:center;justify-content:center;color:var(--muted);pointer-events:none;z-index:1"; msg.textContent = TT(TX.load); wrapEl.appendChild(msg); ctx.msg = msg;
    const done = () => { ctx.okL = true; if (ctx.msg) { ctx.msg.remove(); ctx.msg = null; } };
    const fail = e => { if (!ctx.dead) { console.warn("gasx-3d: lungs", e && e.message); done(); } };
    const src = typeof hraLungRaw === "function" ? hraLungRaw().catch(() => typeof lungRaw === "function" ? lungRaw() : Promise.reject(new Error("no lungs"))) : typeof lungRaw === "function" ? lungRaw() : null;
    if (src) src.then(raw => { if (ctx.dead) return; try { onLungs(ctx, T, raw); } catch (e) { console.error(e); } done(); }).catch(fail);
    else fail(new Error("no lungRaw"));
  }

  // ---------- процедурни материали: шум, релеф, клетъчни граници / пяна / капиляри / набраздяване, мек ореол ----------
  // pat: 1 клетки (граници + ядро), 2 пяна (алвеоларна тъкан), 3 капилярна мрежа, 4 набраздяване по x, 5 пръстени по y
  function pMat(ctx, hex, o) {
    o = o || {}; const T = ctx.T, REAL = ctx.real, low = ctx.low, bump = o.bump == null ? 0.2 : o.bump;
    const m = new T.MeshPhysicalMaterial({ color: lin(T, hex), roughness: o.ro != null ? o.ro : 0.55, metalness: 0, clearcoat: REAL && !low ? (o.cc != null ? o.cc : 0.35) : 0, clearcoatRoughness: 0.28,
      envMapIntensity: REAL ? (o.env != null ? o.env : 0.6) : 0.15, transparent: !!o.tr, opacity: o.op != null ? o.op : 1, depthWrite: o.dw != null ? o.dw : !o.tr, side: o.side || T.FrontSide });
    if (o.clip) m.clippingPlanes = o.clip;
    if (o.vc) m.vertexColors = true;
    const U = m.userData.U = { uNs: { value: o.ns || 0.5 }, uNa: { value: o.na != null ? o.na : 0.2 }, uSss: { value: (o.sss != null ? o.sss : 0.12) * 0.45 }, uPs: { value: o.ps || 0.5 }, uC2: { value: lin(T, o.c2 || hex) }, uK: { value: o.k != null ? o.k : 1 },
      uCr: { value: o.crumple || 0 }, uCf: { value: o.cf || 3 }, uMs: { value: o.ms || 1 }, uWv: { value: o.wave || 0 }, uSy: { value: 1 } };
    const PAT = o.pat || 0, CR = o.crumple ? 1 : 0, WV = o.wave ? 1 : 0;
    m.onBeforeCompile = sh => {
      Object.assign(sh.uniforms, U);
      sh.vertexShader = sh.vertexShader.replace("#include <common>", "#include <common>\nvarying vec3 vMP;uniform float uCr,uCf,uMs,uWv,uSy;" + (CR || WV ? NOISE : ""))
        .replace("#include <begin_vertex>", "#include <begin_vertex>\n" + (CR ? "transformed+=normal*uCr*(e3n(position*uCf)-.5)+normal*uCr*.35*(e3n(position*uCf*2.8)-.5);" : "") +
          (WV ? "transformed.y+=uWv*(e3n(vec3(position.x*.13,1.7,position.z*.13))-.5)/max(uSy,1e-3);" : "") + "\n#ifdef USE_INSTANCING\nvMP=(instanceMatrix*vec4(position,1.)).xyz*uMs;\n#else\nvMP=position*uMs;\n#endif");
      let f = sh.fragmentShader.replace("#include <common>", "#include <common>\nuniform float uNs,uNa,uSss,uPs,uK;uniform vec3 uC2;varying vec3 vMP;\n" + NOISE + (PAT && PAT < 4 ? VOR : ""))
        .replace("#include <color_fragment>", `#include <color_fragment>
{float n=e3f(vMP*uNs),n2=e3f(vMP*uNs*.27+7.1);diffuseColor.rgb*=1.-uNa*.5+uNa*n;diffuseColor.rgb=mix(diffuseColor.rgb,diffuseColor.rgb*vec3(.66,.4,.46),smoothstep(.45,.85,n2)*.35);
${PAT === 1 ? "vec3 v=vor(vMP*uPs);float e=1.-smoothstep(0.,.09,v.x);diffuseColor.rgb*=1.-.3*e*uK;float nu=1.-smoothstep(.0,.2,v.z);diffuseColor.rgb=mix(diffuseColor.rgb,uC2,nu*.55*uK);" : ""}
${PAT === 2 ? "vec3 q=vMP*uPs+.3*e3n(vMP*uPs*.6);vec3 v=vor(q);float w=max(1.-smoothstep(.025,.075,v.x),smoothstep(.5,.62,v.z));vec3 wc=diffuseColor.rgb*(.85+.3*n);vec3 sp=uC2*(.55+.9*smoothstep(.0,.55,v.z))*(.85+.3*n);diffuseColor.rgb=mix(sp,wc,max(w,1.-uK));" : ""}
${PAT === 3 ? "vec3 v=vor(vMP*uPs);float c=1.-smoothstep(.03,.1,v.x);diffuseColor.rgb=mix(diffuseColor.rgb,uC2,c*.85*uK);" : ""}
${PAT === 4 ? "float s=sin(vMP.x*uPs*6.283+1.2*e3n(vMP*.08));diffuseColor.rgb*=.8+.2*smoothstep(-.4,.6,s);diffuseColor.rgb*=.92+.08*e3n(vec3(vMP.x*.05,vMP.y*1.3,vMP.z*1.3));" : ""}
${PAT === 5 ? "float s=fract(vMP.y*uPs+.25*e3n(vMP*.7));diffuseColor.rgb*=.86+.18*smoothstep(.15,.3,s)*(1.-smoothstep(.62,.8,s));" : ""}
}`);
      f = f.replace("#include <roughnessmap_fragment>", "#include <roughnessmap_fragment>\nroughnessFactor=clamp(roughnessFactor*(.7+.6*e3f(vMP*uNs*1.7+3.3)),.06,1.);");
      if (bump > 0) f = f.replace("#include <normal_fragment_maps>", `#include <normal_fragment_maps>
{vec3 p=vMP*uNs*3.;float c=e3n(p),dx=e3n(p+vec3(.4,0.,0.))-c,dy=e3n(p+vec3(0.,.4,0.))-c;normal=normalize(normal-vec3(dx,dy,0.)*${bump.toFixed(2)});}`);
      f = f.replace(OUTF, "{float fr=1.-abs(dot(normal,normalize(vViewPosition)));outgoingLight+=diffuseColor.rgb*uSss*(.3+.7*fr*fr);}\n" + OUTF);
      sh.fragmentShader = f;
    };
    m.customProgramCacheKey = () => "gxM" + (REAL ? 1 : 0) + (low ? 1 : 0) + PAT + CR + WV + (o.clip ? 1 : 0) + (o.vc ? 1 : 0) + bump.toFixed(2);
    return m;
  }
  function mBack(ctx, g, hex, r) {   // размит фон от тъкан (извън фокус)
    const T = ctx.T, m = new T.MeshBasicMaterial({ color: lin(T, hex), side: T.BackSide, depthWrite: false });
    m.onBeforeCompile = sh => {
      sh.vertexShader = sh.vertexShader.replace("#include <common>", "#include <common>\nvarying vec3 vMP;").replace("#include <begin_vertex>", "#include <begin_vertex>\nvMP=position/" + r.toFixed(1) + ";");
      sh.fragmentShader = sh.fragmentShader.replace("#include <common>", "#include <common>\nvarying vec3 vMP;\n" + NOISE).replace("#include <color_fragment>", "#include <color_fragment>\ndiffuseColor.rgb*=.35+1.1*e3f(vMP*2.6);");
    };
    m.customProgramCacheKey = () => "gxBk";
    const s = new T.Mesh(new T.SphereGeometry(r, 24, 16), m); s.renderOrder = -1; g.add(s); return s;
  }
  function rbox(T, w, h, d, r, sx, sy, sz) {   // кутия със заоблени ръбове
    const g = new T.BoxGeometry(w, h, d, sx || 10, sy || 4, sz || 8), p = g.attributes.position, n = g.attributes.normal, v = new T.Vector3(), c = new T.Vector3();
    const hw = w / 2 - r, hh = h / 2 - r, hd = d / 2 - r;
    for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i); c.set(clamp(v.x, -hw, hw), clamp(v.y, -hh, hh), clamp(v.z, -hd, hd)); v.sub(c); if (v.lengthSq() > 1e-10) { v.normalize(); n.setXYZ(i, v.x, v.y, v.z); v.multiplyScalar(r); } v.add(c); p.setXYZ(i, v.x, v.y, v.z); }
    return g;
  }
  // col: цвят по инстанция. Буферът се заделя за всички N преди count = 0 (setColorAt в r128 го заделя по текущия count).
  function mInst(ctx, geo, mat, N, g, col) { const T = ctx.T, m = new T.InstancedMesh(geo, mat, N); m.instanceMatrix.setUsage(T.DynamicDrawUsage);
    if (col) { const a = new Float32Array(N * 3); for (let k = 0; k < N; k++) col.toArray(a, 3 * k); m.instanceColor = new T.InstancedBufferAttribute(a, 3); m.instanceColor.setUsage(T.DynamicDrawUsage); }
    m.count = 0; m.frustumCulled = false; g.add(m); return m; }
  // малки молекули: сфери, слети в една геометрия (един цвят на вид, различна форма)
  const MOLS = {
    o2: [[0.5, -0.42, 0, 0], [0.5, 0.42, 0, 0]],
    co2: [[0.4, 0, 0, 0], [0.44, -0.78, 0, 0], [0.44, 0.78, 0, 0]],
    h2o: [[0.5, 0, 0, 0], [0.3, 0.48, 0.36, 0], [0.3, -0.48, 0.36, 0]],
    hco3: [[0.36, 0, 0, 0], [0.42, 0.66, 0, 0], [0.42, -0.33, 0.57, 0], [0.42, -0.33, -0.57, 0]],
    cl: [[0.72, 0, 0, 0]],
    co: [[0.46, -0.38, 0, 0], [0.44, 0.38, 0, 0]]
  };
  function molGeo(T, kind, size, seg) {
    const P = [], N = [];
    MOLS[kind].forEach(([r, x, y, z]) => { const g = new T.SphereGeometry(r * size, seg, Math.max(5, Math.round(seg * 0.7))).toNonIndexed(), p = g.attributes.position.array, n = g.attributes.normal.array;
      for (let i = 0; i < p.length; i += 3) { P.push(p[i] + x * size, p[i + 1] + y * size, p[i + 2] + z * size); N.push(n[i], n[i + 1], n[i + 2]); } g.dispose(); });
    const g = new T.BufferGeometry(); g.setAttribute("position", new T.Float32BufferAttribute(P, 3)); g.setAttribute("normal", new T.Float32BufferAttribute(N, 3)); return g;
  }
  function molMesh(ctx, kind, hex, N, size, g) {
    const T = ctx.T, m = new T.MeshPhysicalMaterial({ color: lin(T, hex), roughness: 0.38, metalness: 0, clearcoat: ctx.real && !ctx.low ? 0.45 : 0, clearcoatRoughness: 0.3, envMapIntensity: ctx.real ? 0.7 : 0.2 });
    return mInst(ctx, molGeo(T, kind, size, ctx.low ? 8 : 12), m, N, g);
  }
  function rbcGeo(T, D, seg) {
    if (typeof b3RbcGeo === "function") return b3RbcGeo(T, D, seg);
    const r = D / 2, pts = []; for (let i = 0; i <= 12; i++) { const q = i / 12, x = q * r, h = r * 0.42 * (0.35 + 1.3 * q * q - 1.1 * q * q * q * q) * Math.sqrt(Math.max(0, 1 - q * q)) + 0.004 * r; pts.push(new T.Vector2(x, h)); }
    for (let i = 12; i >= 0; i--) pts.push(new T.Vector2(pts[i].x, -pts[i].y)); return new T.LatheGeometry(pts, seg);
  }
  function rbcMat(ctx, hex, o) {
    const T = ctx.T; o = o || {};
    const m = typeof b3RbcMat === "function" ? b3RbcMat(T, { c: hex }) : new T.MeshPhysicalMaterial({ color: lin(T, hex), roughness: 0.5, vertexColors: true });
    if (!ctx.real) { m.clearcoat = 0; m.sheen = null; }
    m.emissiveIntensity = 0.12; m.envMapIntensity = ctx.real ? 0.5 : 0.15;
    if (o.clip) m.clippingPlanes = o.clip;
    return m;
  }
  function oxCol(ctx, f, out) { return f < 0.25 ? out.copy(ctx.cDe).lerp(ctx.cVe, f / 0.25) : out.copy(ctx.cVe).lerp(ctx.cOx, (f - 0.25) / 0.75); }
  // половин тръба (задната половина, z ≤ 0) по оста x; стена с дебелина t и видими срязани ръбове при z = 0
  function halfTube(ctx, R, t, Ln, mIn, mOut, seg) {
    const T = ctx.T, g = new T.Group(), sl = Math.max(2, Math.round(Ln / 3));
    const mk = (r, m) => { const geo = new T.CylinderGeometry(r, r, Ln, seg, sl, true, Math.PI / 2, Math.PI); geo.rotateZ(-Math.PI / 2); const me = new T.Mesh(geo, m); g.add(me); return me; };
    mk(R, mIn); mk(R + t, mOut);
    [1, -1].forEach(s => { const e = new T.Mesh(new T.PlaneGeometry(Ln, t, sl, 1), mOut); e.position.set(0, s * (R + t / 2), 0); g.add(e); });
    return g;
  }
  // полилинии на частиците в предварително заделени масиви (без заемане на памет в кадъра)
  function PL(n, M) { return { P: new Float32Array(n * M * 3), cum: new Float32Array(n * M), np: new Uint8Array(n), len: new Float32Array(n), M }; }
  function plPut(pl, k, j, x, y, z) { const o = (k * pl.M + j) * 3; pl.P[o] = x; pl.P[o + 1] = y; pl.P[o + 2] = z; }
  function plFin(pl, k, np) { pl.np[k] = np; const b = k * pl.M, P = pl.P; let c = 0; pl.cum[b] = 0; for (let j = 1; j < np; j++) { const o = (b + j) * 3, q = o - 3; c += Math.hypot(P[o] - P[q], P[o + 1] - P[q + 1], P[o + 2] - P[q + 2]); pl.cum[b + j] = c; } pl.len[k] = Math.max(1e-6, c); }
  function plAt(pl, k, s, out) {
    const b = k * pl.M, np = pl.np[k], d = clamp(s, 0, 1) * pl.len[k], P = pl.P; let j = 0; while (j < np - 2 && pl.cum[b + j + 1] < d) j++;
    const a = pl.cum[b + j], e = pl.cum[b + j + 1], f = e > a ? (d - a) / (e - a) : 0, o = (b + j) * 3;
    out.set(P[o] + (P[o + 3] - P[o]) * f, P[o + 1] + (P[o + 4] - P[o + 1]) * f, P[o + 2] + (P[o + 5] - P[o + 2]) * f); return j;
  }
  function plSegLen(pl, k, j) { const b = k * pl.M; return Math.max(1e-6, pl.cum[b + j + 1] - pl.cum[b + j]); }
  // частица по полилиния: позиция, въртене около собствена ос, мащаб
  function putMol(ctx, im, n, p, k, t, ax, sc) {
    ctx._v.set(ax[3 * k], ax[3 * k + 1], ax[3 * k + 2]); ctx._q.setFromAxisAngle(ctx._v, ax[3 * k] * 9 + t * 1.6);
    ctx._s.set(sc, sc, sc); ctx._m.compose(p, ctx._q, ctx._s); im.setMatrixAt(n, ctx._m);
  }
  function randAxes(R, n) { const a = new Float32Array(n * 3); for (let k = 0; k < n; k++) { const x = R() - 0.5, y = R() - 0.5, z = R() - 0.5, l = Math.hypot(x, y, z) || 1; a[3 * k] = x / l; a[3 * k + 1] = y / l; a[3 * k + 2] = z / l; } return a; }

  // ================= МАКРО: бели дробове, дихателни пътища, белодробни съдове =================
  function lungMat(ctx, T, Hh, lb, code) {
    let m;
    if (typeof lungMaterial === "function") m = lungMaterial(T, { sc: 7 / Hh, y0: lb.min.y, y1: lb.max.y });
    else m = new T.MeshPhysicalMaterial({ color: lin(T, C.lung), roughness: 0.6, clearcoat: 0.5 });
    m.side = T.FrontSide; m.transparent = true; m.depthWrite = false; m.opacity = 1;
    if (!ctx.real) { m.clearcoat = 0; m.envMapIntensity = 0.3; }
    const U = ctx.LG || (ctx.LG = { uA0: { value: 0.22 }, uVQ: { value: 0 }, uFA: { value: 1 }, uFB: { value: 0.8 }, uY0g: { value: lb.min.y }, uY1g: { value: lb.max.y }, uCd: { value: lin(T, C.ven) }, uCo: { value: lin(T, C.ox) },
      uCs: { value: 0 }, uHc: { value: 0.3 }, uCc: { value: lin(T, C.cons) } });
    const Um = Object.assign({ uRL: { value: code === "RL" ? 1 : 0 } }, U), HN = typeof lungMaterial === "function";
    const f0 = m.onBeforeCompile;
    m.onBeforeCompile = (sh, r) => {
      if (f0) f0.call(m, sh, r); Object.assign(sh.uniforms, Um);
      sh.vertexShader = sh.vertexShader.replace("#include <common>", "#include <common>\nvarying float vGxY;").replace("#include <begin_vertex>", "#include <begin_vertex>\nvGxY=position.y;");
      sh.fragmentShader = sh.fragmentShader.replace("#include <common>", "#include <common>\nvarying float vGxY;uniform float uA0,uVQ,uFA,uFB,uY0g,uY1g,uRL,uCs,uHc;uniform vec3 uCd,uCo,uCc;float gxCm=0.;")
        // V/Q: полупрозрачен слой ∝ PO₂ на звеното (връх ↔ основа) върху естествената тъкан
        .replace("#include <emissivemap_fragment>", "#include <emissivemap_fragment>\n{float h=clamp((vGxY-uY0g)/(uY1g-uY0g),0.,1.);float f=mix(uFB,uFA,smoothstep(.12,.88,h));vec3 tc=mix(uCd,uCo,f);diffuseColor.rgb=mix(diffuseColor.rgb,diffuseColor.rgb*(.45+1.4*f)*mix(vec3(1.),normalize(tc+1e-3)*1.6,.35),uVQ*.6);totalEmissiveRadiance+=tc*uVQ*.12*f;}\n" +
          // консолидация (шънт): плътна, тъмна червено-виолетова, без въздух — долната част на десния долен дял
          (HN ? "{float h=clamp((vGxY-uY0g)/(uY1g-uY0g),0.,1.);float nz=lfbm(vRest*uSc*1.3);gxCm=uRL*uCs*(1.-smoothstep(uHc-.05,uHc+.05,h+.18*(nz-.5)));vec3 cc=uCc*(.3+.4*lfbm(vRest*uSc*4.5));diffuseColor.rgb=mix(diffuseColor.rgb,cc,gxCm);totalEmissiveRadiance*=1.-gxCm;}"
              : "{float h=clamp((vGxY-uY0g)/(uY1g-uY0g),0.,1.);gxCm=uRL*uCs*(1.-smoothstep(uHc-.04,uHc+.04,h));diffuseColor.rgb=mix(diffuseColor.rgb,uCc,gxCm*.92);}"))
        .replace(OUTF, "{float fr=1.-abs(dot(normal,normalize(vViewPosition)));diffuseColor.a=mix(mix(uA0,1.,pow(fr,1.7)),.96,gxCm);}\n" + OUTF);
    };
    m.customProgramCacheKey = () => "gxL" + (ctx.real ? 1 : 0) + (HN ? 1 : 0);
    return m;
  }
  function onLungs(ctx, T, raw0) {
    const raw = raw0.map(r => Object.assign({}, r, { P: r.P.slice() }));
    const isLung = r => r.lb !== "AW" && r.lb !== "CA";
    const bb = new T.Box3(), v = new T.Vector3();
    // единици на модела → cm (HRA е в метри)
    { const b0 = new T.Box3(); raw.forEach(r => { if (isLung(r)) for (let i = 0; i < r.P.length; i += 3) b0.expandByPoint(v.set(r.P[i], r.P[i + 1], r.P[i + 2])); });
      const h0 = Math.max(1e-6, b0.max.y - b0.min.y), k = h0 * 100 >= 15 && h0 * 100 <= 40 ? 100 : 24 / h0;
      raw.forEach(r => { for (let i = 0; i < r.P.length; i++) r.P[i] *= k; if (isLung(r)) for (let i = 0; i < r.P.length; i += 3) bb.expandByPoint(v.set(r.P[i], r.P[i + 1], r.P[i + 2])); }); }
    const c0 = bb.getCenter(new T.Vector3());
    raw.forEach(r => { for (let i = 0; i < r.P.length; i += 3) { r.P[i] -= c0.x; r.P[i + 1] -= c0.y; r.P[i + 2] -= c0.z; } });
    const lb = ctx.lb = bb.clone().translate(c0.clone().negate()), Hh = lb.max.y - lb.min.y;
    const sideOf = r => r.lb[0] === "L" ? "L" : "R";
    // хилус: медиалната повърхност (вътрешните 18 % по x, средната трета) или отделните мрежи на хилусите в HRA
    const hil = { L: new T.Vector3(3.5, -1, 0), R: new T.Vector3(-3.5, -1, 0) };
    ["L", "R"].forEach(s => { const rs = raw.filter(q => isLung(q) && sideOf(q) === s); if (!rs.length) return; let x0 = 1e9, x1 = -1e9, y0 = 1e9, y1 = -1e9;
      rs.forEach(r => { const P = r.P; for (let i = 0; i < P.length; i += 3) { x0 = Math.min(x0, P[i]); x1 = Math.max(x1, P[i]); y0 = Math.min(y0, P[i + 1]); y1 = Math.max(y1, P[i + 1]); } });
      const m = [0, 0, 0, 0]; rs.forEach(r => { const P = r.P; for (let i = 0; i < P.length; i += 3) { const q = s === "L" ? (P[i] - x0) / (x1 - x0) : (x1 - P[i]) / (x1 - x0), h = (P[i + 1] - y0) / (y1 - y0); if (q < 0.18 && h > 0.33 && h < 0.66) { m[0] += P[i]; m[1] += P[i + 1]; m[2] += P[i + 2]; m[3]++; } } });
      if (m[3]) hil[s].set(m[0] / m[3], m[1] / m[3], m[2] / m[3]); });
    ["L", "R"].forEach(s => { const m = [0, 0, 0, 0]; raw.forEach(r => { if (!/hilum/i.test(r.nm || "") || sideOf(r) !== s) return; for (let i = 0; i < r.P.length; i += 3) { m[0] += r.P[i]; m[1] += r.P[i + 1]; m[2] += r.P[i + 2]; m[3]++; } }); if (m[3] > 20) hil[s].set(m[0] / m[3], m[1] / m[3], m[2] / m[3]); });
    ctx.hil = hil; ctx.mx = (hil.L.x + hil.R.x) / 2;
    ctx.lungs = []; ctx.lungBy = { L: [], R: [] }; ctx.lungPts = { L: [], R: [] }; ctx.awM = []; const awV = [];
    ctx.awMat = pMat(ctx, C.aw, { pat: 5, ps: 1.6, ns: 0.9, na: 0.2, bump: 0.22, ro: 0.5, cc: 0.4, sss: 0.15, tr: 1, op: 0.5 });
    raw.forEach(r => {
      const g = new T.BufferGeometry(); g.setAttribute("position", new T.BufferAttribute(r.P, 3)); if (r.idx) g.setIndex(new T.BufferAttribute(r.idx, 1)); g.computeVertexNormals();
      if (isLung(r)) { g.setAttribute("rest", new T.BufferAttribute(r.P.slice(), 3)); if (!/hilum/i.test(r.nm || "")) { const L0 = ctx.lungPts[sideOf(r)]; for (let i = 0; i < r.P.length; i += 21) L0.push(r.P[i], r.P[i + 1], r.P[i + 2]); } const me = new T.Mesh(g, lungMat(ctx, T, Hh, lb, r.lb)); me.renderOrder = 6; ctx.gM.add(me); ctx.lungs.push(me); ctx.lungBy[sideOf(r)].push(me); }
      else { const me = new T.Mesh(g, ctx.awMat); me.renderOrder = 1; ctx.gM.add(me); ctx.awM.push(me); for (let i = 0; i < r.P.length; i += 9) awV.push(r.P[i], r.P[i + 1], r.P[i + 2]); }
    });
    // трахея: централна линия от мрежата на дихателните пътища (резерва, докато дойде BodyParts3D)
    const bins = new Map(), u7 = Hh / 7;
    for (let i = 0; i < awV.length; i += 3) { const y = awV[i + 1]; if (y < hil.R.y + 0.66 * u7 || Math.abs(awV[i] - ctx.mx) > 3.5) continue; const k = Math.round(y * 2); let b = bins.get(k); if (!b) bins.set(k, b = [0, 0, 0, 0]); b[0] += awV[i]; b[1] += y; b[2] += awV[i + 2]; b[3]++; }
    const tr = [...bins.values()].filter(b => b[3] > 3).map(b => new T.Vector3(b[0] / b[3], b[1] / b[3], b[2] / b[3])).sort((a, b) => b.y - a.y);
    ctx.trach = tr.length > 2 ? tr : [new T.Vector3(ctx.mx, lb.max.y + 5, -1), new T.Vector3(ctx.mx, hil.R.y + 2, -1)];
    { const A = ctx.lungPts.R, m = [0, 0, 0, 0]; for (let i = 0; i < A.length; i += 3) if (A[i + 1] < lb.min.y + 0.16 * Hh) { m[0] += A[i]; m[1] += A[i + 1]; m[2] += A[i + 2]; m[3]++; }   // център на консолидацията (етикет)
      ctx.consC = m[3] ? new T.Vector3(m[0] / m[3], m[1] / m[3], m[2] / m[3]) : new T.Vector3(hil.R.x - 2, lb.min.y + 3, 0); }
    buildGasPaths(ctx, T); buildGas(ctx, T); vesselAnchors(ctx, T, null, null); buildBloodPaths(ctx, T); buildBlood(ctx, T);
    // BodyParts3D: трахея и бронхи, белодробни артерии и вени (общата им рамка е тази на m/bp_lungs.txt)
    if (typeof MK !== "undefined" && MK.loadMesh) {
      const ld = u => MK.loadMesh(T, u).catch(() => null);
      Promise.all(["m/bp_lungs.txt", "m/bp_airway.txt", "m/bp_bronch.txt", "m/bp_partery.txt", "m/bp_pvein.txt"].map(ld)).then(a => { if (!ctx.dead) try { onBP(ctx, T, a); } catch (e) { console.warn("gasx-3d: BodyParts3D", e && e.message); } });
    }
  }
  function onBP(ctx, T, [gL0, gA0, gB0, gPA0, gPV0]) {
    if (!gL0) return;
    const lb = ctx.lb, hil = ctx.hil, mx = ctx.mx, gL = gL0.clone(); gL.computeBoundingBox(); const bl = gL.boundingBox, bc = bl.getCenter(new T.Vector3()), lc = lb.getCenter(new T.Vector3()); gL.dispose();
    const kx = (lb.max.x - lb.min.x) / (bl.max.x - bl.min.x), ky = (lb.max.y - lb.min.y) / (bl.max.y - bl.min.y), kz = (lb.max.z - lb.min.z) / (bl.max.z - bl.min.z), v = new T.Vector3();
    let sxT = kx, cxA = bc.x;
    if (gA0) {   // ширина на трахеята в атласа (средната трета) → ⌀ ≈ 1,8 cm
      const PA = gA0.attributes.position; let y0 = 1e9, y1 = -1e9; for (let i = 0; i < PA.count; i++) { const y = PA.getY(i); y0 = Math.min(y0, y); y1 = Math.max(y1, y); }
      let x0 = 1e9, x1 = -1e9; for (let i = 0; i < PA.count; i++) { const y = PA.getY(i); if (y > y0 + 0.35 * (y1 - y0) && y < y0 + 0.65 * (y1 - y0)) { x0 = Math.min(x0, PA.getX(i)); x1 = Math.max(x1, PA.getX(i)); } }
      sxT = 1.8 / Math.max(1e-3, x1 - x0); cxA = (x0 + x1) / 2;
    }
    const fit = (g0, mode) => { const g = g0.clone(), P = g.attributes.position;
      for (let i = 0; i < P.count; i++) { v.fromBufferAttribute(P, i);
        if (mode === 0) { const dx = (v.x - cxA) * 100, sx = sxT + (kx - sxT) * sm((Math.abs(dx) - 1.6) / 2.9); v.set(mx + (v.x - cxA) * sx, lc.y + (v.y - bc.y) * ky, lc.z + (v.z - bc.z) * kz); }
        else v.set(lc.x + (v.x - bc.x) * kx, lc.y + (v.y - bc.y) * ky, lc.z + (v.z - bc.z) * kz);
        if (mode > 0 && Math.abs(v.x - mx) > 2.2) { const h = v.x > mx ? hil.L : hil.R, d = v.distanceTo(h), f = 1 - 0.3 * clamp((d - 2.5) / 6.5, 0, 1); v.sub(h).multiplyScalar(f).add(h); }   // периферните клонове остават в паренхима
        P.setXYZ(i, v.x, v.y, v.z); }
      g.computeVertexNormals(); g.computeBoundingSphere(); return g; };
    if (gA0 && gB0) {
      ctx.awM.forEach(o => { ctx.gM.remove(o); o.geometry.dispose(); }); ctx.awM = [];
      const gA = fit(gA0, 0), gB = fit(gB0, 1);
      [gA, gB].forEach(g => { const me = new T.Mesh(g, ctx.awMat); me.renderOrder = 1; ctx.gM.add(me); ctx.awM.push(me); });
      const bins = new Map(), P = gA.attributes.position; for (let i = 0; i < P.count; i++) { const k = Math.round(P.getY(i) * 2); let b = bins.get(k); if (!b) bins.set(k, b = [0, 0, 0, 0]); b[0] += P.getX(i); b[1] += P.getY(i); b[2] += P.getZ(i); b[3]++; }
      const tr = [...bins.values()].filter(b => b[3] > 3).map(b => new T.Vector3(b[0] / b[3], b[1] / b[3], b[2] / b[3])).sort((a, b) => b.y - a.y);
      if (tr.length > 3) { tr.pop(); ctx.trach = tr; buildGasPaths(ctx, T); }
    }
    let gPA = null, gPV = null;
    if (gPA0) gPA = fit(gPA0, 2); if (gPV0) gPV = fit(gPV0, 2);
    const vm = (g, hex) => { const m = pMat(ctx, hex, { ns: 1.1, na: 0.25, bump: 0.2, ro: 0.42, cc: 0.55, sss: 0.1, tr: 1, op: 0.4 }), me = new T.Mesh(g, m); me.renderOrder = 4; me.visible = false; ctx.gM.add(me); return me; };
    ctx.ves = []; if (gPA) ctx.ves.push(vm(gPA, C.art)); if (gPV) ctx.ves.push(vm(gPV, C.vein));
    vesselAnchors(ctx, T, gPA, gPV); buildBloodPaths(ctx, T);
  }
  // общ ствол, хилусни клонове на артериите и вените, ляво предсърдие (от геометрията; резерва — от хилусите)
  function vesselAnchors(ctx, T, gPA, gPV) {
    const mx = ctx.mx, hil = ctx.hil, V = (x, y, z) => new T.Vector3(x, y, z);
    const cen = (g, test) => { if (!g) return null; const P = g.attributes.position, m = [0, 0, 0, 0]; for (let i = 0; i < P.count; i += 2) { const x = P.getX(i), y = P.getY(i), z = P.getZ(i); if (test(x, y, z)) { m[0] += x; m[1] += y; m[2] += z; m[3]++; } } return m[3] > 12 ? V(m[0] / m[3], m[1] / m[3], m[2] / m[3]) : null; };
    const A = {};
    A.trunk = cen(gPA, (x) => Math.abs(x - mx) < 2.2) || V(mx + 0.8, hil.R.y + 2.5, hil.R.z + 3);
    A.aH = { L: cen(gPA, x => x - mx > 3 && x - mx < 6.5) || hil.L.clone().add(V(0, 1.2, 0.6)), R: cen(gPA, x => mx - x > 3 && mx - x < 6.5) || hil.R.clone().add(V(0, 1.2, 0.6)) };
    A.vH = { L: cen(gPV, x => x - mx > 3 && x - mx < 6.5) || hil.L.clone().add(V(0, -1.6, -0.6)), R: cen(gPV, x => mx - x > 3 && mx - x < 6.5) || hil.R.clone().add(V(0, -1.6, -0.6)) };
    A.la = cen(gPV, x => Math.abs(x - mx) < 3) || V(mx + 0.8, hil.R.y - 2, hil.R.z - 2);
    A.rv = A.trunk.clone().add(V(-1.4, -5.5, 2.5)); A.out = A.la.clone().add(V(1.5, -2.5, 1.5));
    ctx.va = A;
  }
  function spaced(T, pts, step) {
    const crv = new T.CatmullRomCurve3(pts, false, "centripetal"), Lc = crv.getLength(), N = Math.max(20, Math.round(Lc / step)), sp = crv.getSpacedPoints(N), A = new Float32Array((N + 1) * 3);
    sp.forEach((q, j) => { A[3 * j] = q.x; A[3 * j + 1] = q.y; A[3 * j + 2] = q.z; });
    const near = p => { let b = 0, bd = 1e9; sp.forEach((q, j) => { const d = q.distanceToSquared(p); if (d < bd) { bd = d; b = j; } }); return b / N; };
    return { P: A, N, L: Lc, near };
  }
  function pathAt(pa, u, out) { const f0 = clamp(u, 0, 1) * pa.N, i = Math.min(pa.N - 1, Math.floor(f0)), f = f0 - i, P = pa.P, k = 3 * i; return out.set(P[k] + (P[k + 3] - P[k]) * f, P[k + 1] + (P[k + 4] - P[k + 1]) * f, P[k + 2] + (P[k + 5] - P[k + 2]) * f); }
  function lobeTarget(ctx, T, R, s, up, k0) {   // точка в паренхима на лоба (връх на мрежата, свита към хилуса)
    const h = ctx.hil[s], A = ctx.lungPts[s].length ? ctx.lungPts[s] : ctx.lungBy[s][0].geometry.attributes.rest.array; let P = A, bi = 0;
    for (let t = 0; t < 200; t++) { const i = Math.floor(R() * A.length / 3) * 3, y = A[i + 1]; if ((up ? y > h.y + 4 : y < h.y - 3) || t === 199) { bi = i; break; } }
    return new T.Vector3(P[bi], P[bi + 1], P[bi + 2]).sub(h).multiplyScalar(k0 || 0.62).add(h);
  }
  // пътища на въздуха: горни дихателни пътища → трахея → карина → хилус → ацинуси (връх и основа)
  function buildGasPaths(ctx, T) {
    const tr = ctx.trach, car = tr[tr.length - 1], top = tr[0], R = RNG(7); ctx.gp = [];
    ["R", "L"].forEach(s => {
      const h = ctx.hil[s]; if (!ctx.lungBy[s].length) return;
      for (let k = 0; k < 6; k++) {
        const up = k < 3, tg = lobeTarget(ctx, T, R, s, up), alvP = h.clone().lerp(tg, 0.5);
        const pts = [top.clone().add(new T.Vector3(0, 6, 1.2))].concat(tr.filter((p, j) => j % 2 === 0 || j === tr.length - 1).map(p => p.clone()), [car.clone().lerp(h, 0.5).add(new T.Vector3(0, -0.6, 0)), h.clone(), alvP, tg]);
        const pa = spaced(T, pts, 0.5); pa.up = up; pa.sT = pa.near(top); pa.sA = pa.near(alvP); delete pa.near; ctx.gp.push(pa);
      }
    });
  }
  function buildGas(ctx, T) {
    const NP = ctx.low ? 150 : 240, R = RNG(11), sz = 0.32;
    const G = ctx.gas = { NP, pi: new Uint8Array(NP), s: new Float32Array(NP), r: new Float32Array(NP), ax: randAxes(R, NP), n: [0, 0, 0] };
    for (let k = 0; k < NP; k++) { G.pi[k] = k % 12; G.s[k] = R(); G.r[k] = R(); }
    G.im = [molMesh(ctx, "o2", C.o2f, NP, sz, ctx.gM), molMesh(ctx, "h2o", C.h2o, NP, sz, ctx.gM), molMesh(ctx, "co2", C.co2, NP, sz, ctx.gM)];
    G.im.forEach(im => { im.renderOrder = 3; });
  }
  function gasUpd(ctx, S, dt, mode) {
    const G = ctx.gas, gp = ctx.gp; if (!G || !gp || !gp.length) return;
    const Patm = num(S.Patm, 760), Pdry = num(S.fio2, 21) / 100 * Patm, PIO2 = num(S.PIO2, 150), PAO2 = num(S.PAO2, 101), PACO2 = num(S.PACO2, 40), apex = num(S.apexO2, PAO2), base = num(S.baseO2, PAO2);
    const v = 9 * clamp(num(S.VA, 4.2) / 4.2, 0.35, 3), p = ctx._a, d = ctx._b, cnt = G.n; cnt[0] = cnt[1] = cnt[2] = 0;
    for (let k = 0; k < G.NP; k++) {
      if (mode === 1 && (k & 1)) continue;
      const pa = gp[G.pi[k] % gp.length]; G.s[k] += v * dt / pa.L; if (G.s[k] > 1) { G.s[k] -= 1; G.r[k] = (G.r[k] + 0.618034) % 1; }
      const s = G.s[k]; let pO = Pdry, pH = 0, pC = 0;
      if (s >= pa.sA) { pO = mode === 1 ? (pa.up ? apex : base) : PAO2; pH = 47; pC = PACO2; } else if (s >= pa.sT) { pO = PIO2; pH = 47; }
      if (mode === 1) { pH = 0; pC = 0; }
      const r = G.r[k] * PREF, sp = r < pH ? 1 : r < pH + pC ? 2 : r < pH + pC + pO ? 0 : -1; if (sp < 0) continue;
      pathAt(pa, s, p); pathAt(pa, Math.min(1, s + 0.01), d); d.sub(p); if (d.lengthSq() < 1e-8) d.set(0, -1, 0); d.normalize();
      ctx._q.setFromUnitVectors(ctx.X, d); ctx._v.set(1, 0, 0); ctx._q2.setFromAxisAngle(ctx._v, G.ax[3 * k] * 9 + ctx.tS * 2); ctx._q.multiply(ctx._q2);
      const e = sm(Math.min(s, 1 - s) * 12); ctx._s.set(e, e, e); ctx._m.compose(p, ctx._q, ctx._s); G.im[sp].setMatrixAt(cnt[sp]++, ctx._m);
    }
    G.im.forEach((im, j) => { im.count = cnt[j]; im.instanceMatrix.needsUpdate = true; im.visible = true; });
  }
  // кръв (етап 6): дясна камера → ствол → хилус → алвеоли → вени → ляво предсърдие; шънтът минава покрай алвеолите
  function buildBloodPaths(ctx, T) {
    const A = ctx.va, R = RNG(5); ctx.bp = []; if (!A) return;
    ["R", "L"].forEach(s => {
      if (!ctx.lungBy[s].length) return;
      const aH = A.aH[s], vH = A.vH[s];
      for (let k = 0; k < 4; k++) {
        const up = k < 2, tg = lobeTarget(ctx, T, R, s, up, 0.82);
        const pts = [A.rv, A.trunk, aH, aH.clone().lerp(tg, 0.5), tg, vH.clone().lerp(tg, 0.5).add(new T.Vector3(0, -0.4, -0.4)), vH, A.la, A.out].map(p => p.clone());
        const pa = spaced(T, pts, 0.4); pa.up = up; pa.sA = pa.near(tg); pa.sh = false; delete pa.near; ctx.bp.push(pa);
      }
    });
    // шънт: кръвта минава през консолидираната основа на десния дроб (алвеолите са без въздух) и се връща венозна
    if (ctx.lungBy.R.length) { const h = ctx.hil.R, P = ctx.lungPts.R, y0 = ctx.lb.min.y, Hh = ctx.lb.max.y - y0;
      for (let k = 0; k < 3; k++) { let bi = -1; for (let t = 0; t < 300 && P.length; t++) { const i = Math.floor(R() * P.length / 3) * 3; if (P[i + 1] < y0 + 0.22 * Hh) { bi = i; break; } }
        const tg = bi >= 0 ? new T.Vector3(P[bi], P[bi + 1], P[bi + 2]).sub(h).multiplyScalar(0.82).add(h) : ctx.consC.clone();
        const pts = [A.rv, A.trunk, A.aH.R, A.aH.R.clone().lerp(tg, 0.5), tg, A.vH.R.clone().lerp(tg, 0.5).add(new T.Vector3(0, -0.4, -0.4)), A.vH.R, A.la, A.out].map(p => p.clone());
        const ps = spaced(T, pts, 0.4); ps.up = false; ps.sA = 2; ps.sh = true; delete ps.near; ctx.bp.push(ps); } }
    ctx.bpR = ctx.bp.filter(p => !p.sh); ctx.bpS = ctx.bp.filter(p => p.sh);
  }
  function buildBlood(ctx, T) {
    const NB = ctx.low ? 80 : 130, R = RNG(9), geo = rbcGeo(T, 1.8, ctx.low ? 14 : 20), m = ctx.bMat || (ctx.bMat = bloodMat(ctx));
    const B = ctx.blood = { NB, s: new Float32Array(NB), h: new Float32Array(NB), ax: randAxes(R, NB), im: mInst(ctx, geo, m, NB, ctx.gM, ctx.cVv) };
    for (let k = 0; k < NB; k++) { B.s[k] = R(); B.h[k] = (k * 0.6180339 + 0.13) % 1; }
    B.im.renderOrder = 3; B.im.visible = false;
  }
  function bloodUpd(ctx, S, dt, on) {
    const B = ctx.blood, bp = ctx.bp; if (!B) return; B.im.visible = on; if (!on || !bp || !bp.length) return;
    const sh = clamp(num(S.sh, 2), 0, 60) / 100, v = 6 * clamp(num(S.CO, 5) / 5, 0.6, 3), n = Math.round(B.NB * clamp(num(S.Hb, 15) / 18, 0.3, 1));
    const reg = ctx.bpR, shp = ctx.bpS, Pv = num(S.PvO2, 40), Pa = num(S.apexO2, 130), Pb = num(S.baseO2, 89), p = ctx._a, c = ctx.tc;
    if (!reg.length) return;
    let cnt = 0;
    for (let k = 0; k < n; k++) {
      const isSh = B.h[k] < sh && shp.length, pa = isSh ? shp[k % shp.length] : reg[k % reg.length];
      B.s[k] += v * dt / pa.L; if (B.s[k] > 1) B.s[k] -= 1; const s = B.s[k];
      pathAt(pa, s, p); ctx._v.set(B.ax[3 * k], B.ax[3 * k + 1], B.ax[3 * k + 2]); ctx._q.setFromAxisAngle(ctx._v, k + ctx.tS * 1.3);
      const e = sm(Math.min(s, 1 - s) * 14); ctx._s.set(e, e, e); ctx._m.compose(p, ctx._q, ctx._s); B.im.setMatrixAt(cnt, ctx._m);
      vcol(ctx, !isSh && s > pa.sA ? (pa.up ? Pa : Pb) : Pv, c); B.im.setColorAt(cnt, c); cnt++;   // всяка клетка пази своя цвят: тъмните шънтови се смесват с червените във вените
    }
    B.im.count = cnt; B.im.instanceMatrix.needsUpdate = true; B.im.instanceColor.needsUpdate = true;
  }
  function macroUpd(ctx, S, dt, i) {
    if (!ctx.lungs) return;
    const st6 = i === 5, U = ctx.LG, f = U.uVQ.value = spr(ctx.op.vq, st6 ? 1 : 0, 4, dt); U.uA0.value = st6 ? 0.14 : 0.28;
    U.uFA.value = clamp((num(S.apexO2, 130) - 40) / 110, 0, 1); U.uFB.value = clamp((num(S.baseO2, 89) - 40) / 110, 0, 1);   // оттенък: PO₂ 40 → 150 mmHg
    const sh = clamp(num(S.sh, 2), 0, 60) / 100; U.uCs.value = st6 ? sm((sh - 0.04) / 0.08) : 0; U.uHc.value = Math.min(0.5, 0.12 + 0.9 * sh);   // консолидация: видима при шънт > 4 %, обем ∝ sh
    if (ctx.ves) ctx.ves.forEach(m => { m.visible = st6; }); ctx.awM.forEach(m => { m.visible = !st6; });
    if (st6) { if (ctx.gas) ctx.gas.im.forEach(im => { im.visible = false; }); } else gasUpd(ctx, S, dt, 0);
    bloodUpd(ctx, S, dt, st6);
    // етап 6: белият дроб се отмества встрани от вложката (на телефон — нагоре и по-малък)
    { const cam = ctx.G.cam, asp = cam.aspect || 1, dl = Math.max(1, cam.position.length()), Hl = 2 * dl * Math.tan(cam.fov * Math.PI / 360), Wl = Hl * asp, LH = ctx.lb.max.y - ctx.lb.min.y, e = cam.matrixWorld.elements;
      let ox = 0, oy = 0, sc = 1;
      if (asp > 1.25) { ox = -0.17 * Wl; sc = Math.min(0.92, 0.78 * Hl / LH); }
      else { const fb = 0.19 + Math.min(0.94 * asp * IPH / IPW, 0.34), fz = 0.9; oy = ((fb + fz) / 2 - 0.5) * Hl; sc = Math.min(1, (fz - fb) * Hl * 0.95 / LH); }
      ctx.gM.position.set((e[0] * ox + e[4] * oy) * f, (e[1] * ox + e[5] * oy) * f, (e[2] * ox + e[6] * oy) * f); ctx.gM.scale.setScalar(1 + (sc - 1) * f); ctx.gM.updateMatrixWorld(true); }
    insetUpd(ctx, S, dt, st6);
  }
  function macroLab(ctx, S, i) {
    if (!ctx.lb) return;
    const lb = ctx.lb, p = ctx._d, Hh = lb.max.y - lb.min.y, tr = ctx.trach, W = q => ctx.gM.localToWorld(q);
    if (i === 0) {
      const t = tr[Math.floor(tr.length * 0.35)];
      label(ctx, "PIO₂ " + fx(num(S.PIO2, 150), 0) + " mmHg", W(p.set(t.x - 3.5, t.y + 1, t.z)));
      label(ctx, "PAO₂ " + fx(num(S.PAO2, 101), 0) + " mmHg", W(p.set(lb.min.x * 0.55, lb.min.y + 0.32 * Hh, lb.max.z * 0.4)));
      label(ctx, "PACO₂ " + fx(num(S.PACO2, 40), 0) + " mmHg", W(p.set(lb.max.x * 0.55, lb.min.y + 0.36 * Hh, lb.max.z * 0.4)));
      label(ctx, TT(TX.trach), W(p.set(t.x + 2.2, t.y - 1.2, t.z)));
      label(ctx, TT(TX.bron), W(p.copy(ctx.hil.L).add(ctx._c.set(2.5, -1.5, 2))));
    } else {
      insetLab(ctx, S);
      if (ctx.LG.uCs.value > 0.3 && ctx.consC) label(ctx, TT(TX.cons), W(p.copy(ctx.consC).add(ctx._c.set(0, 0, 3))));
      label(ctx, TT(TX.apex) + " PO₂ " + fx(num(S.apexO2, 130), 0), W(p.set(lb.max.x * 0.42, lb.max.y - 3, lb.max.z * 0.3)));
      label(ctx, TT(TX.base) + " PO₂ " + fx(num(S.baseO2, 89), 0), W(p.set(lb.max.x * 0.5, lb.min.y + 3.5, lb.max.z * 0.5)));
    }
  }

  // ================= 2 · Респираторна мембрана (µm) =================
  const LAY = [0.05, 0.15, 0.12, 0.13], LT = new Float32Array(4);   // сурфактант, пневмоцит I, интерстиций, ендотел (µm; сбор 0,45)
  // дебелини на слоевете (× EXM): при D↓ се удебелява главно интерстициумът; общо ≈ ∝ 1/D (визуално съответствие, не модел)
  function layT(D) { const k = 100 / clamp(D, 5, 100) - 1; LT[0] = LAY[0] * EXM; LT[1] = LAY[1] * (1 + 0.2 * k) * EXM; LT[2] = LAY[2] * (1 + 2.4 * k) * EXM; LT[3] = LAY[3] * (1 + 0.2 * k) * EXM; return LT; }
  // ---- полета на височини и ленти за среза (позициите и нормалите се пишат на място, без нови масиви) ----
  function hGrid(T, nx, nz, down) {
    const g = new T.BufferGeometry(), I = [];
    for (let i = 0; i < nx - 1; i++) for (let j = 0; j < nz - 1; j++) { const a = i * nz + j, b = a + nz, c = b + 1, d = a + 1; if (down) I.push(a, b, d, b, c, d); else I.push(a, d, b, b, d, c); }
    g.setAttribute("position", new T.BufferAttribute(new Float32Array(nx * nz * 3), 3).setUsage(T.DynamicDrawUsage)); g.setAttribute("normal", new T.BufferAttribute(new Float32Array(nx * nz * 3), 3).setUsage(T.DynamicDrawUsage)); g.setIndex(I);
    g.userData = { nx, nz, Y: new Float32Array(nx * nz), sg: down ? -1 : 1 }; return g;
  }
  function hFill(g, X, Z, fy) {   // y = fy(x, z); нормали от централни разлики
    const u = g.userData, nx = u.nx, nz = u.nz, Y = u.Y, P = g.attributes.position.array, N = g.attributes.normal.array, sg = u.sg;
    for (let i = 0; i < nx; i++) for (let j = 0; j < nz; j++) Y[i * nz + j] = fy(X[i], Z[j]);
    for (let i = 0; i < nx; i++) for (let j = 0; j < nz; j++) { const q = i * nz + j, o = 3 * q, i0 = Math.max(0, i - 1), i1 = Math.min(nx - 1, i + 1), j0 = Math.max(0, j - 1), j1 = Math.min(nz - 1, j + 1);
      const gx = (Y[i1 * nz + j] - Y[i0 * nz + j]) / Math.max(1e-5, X[i1] - X[i0]), gz = (Y[i * nz + j1] - Y[i * nz + j0]) / Math.max(1e-5, Z[j1] - Z[j0]), l = Math.hypot(gx, 1, gz);
      P[o] = X[i]; P[o + 1] = Y[q]; P[o + 2] = Z[j]; N[o] = -gx * sg / l; N[o + 1] = sg / l; N[o + 2] = -gz * sg / l; }
    g.attributes.position.needsUpdate = true; g.attributes.normal.needsUpdate = true; g.computeBoundingSphere();
  }
  function stripGeo(T, nx, z, back) {   // лента между две криви в равнината z (лицето на среза)
    const g = new T.BufferGeometry(), I = [], N = new Float32Array(nx * 6);
    for (let i = 0; i < nx - 1; i++) { const a = 2 * i, b = a + 1, c = a + 2, d = a + 3; if (back) I.push(a, b, c, b, d, c); else I.push(a, c, b, b, c, d); }
    for (let i = 0; i < 2 * nx; i++) N[3 * i + 2] = back ? -1 : 1;
    g.setAttribute("position", new T.BufferAttribute(new Float32Array(nx * 6), 3).setUsage(T.DynamicDrawUsage)); g.setAttribute("normal", new T.BufferAttribute(N, 3)); g.setIndex(I); g.userData = { nx, z }; return g;
  }
  function stripFill(g, X, lo, hi) {
    const P = g.attributes.position.array, z = g.userData.z;
    for (let i = 0; i < g.userData.nx; i++) { const o = 6 * i, a = lo(X[i]), b = Math.max(a, hi(X[i])); P[o] = X[i]; P[o + 1] = a; P[o + 2] = z; P[o + 3] = X[i]; P[o + 4] = b; P[o + 5] = z; }
    g.attributes.position.needsUpdate = true; g.computeBoundingSphere();
  }
  function ellGeo(T, a, b, n) { const s = new T.Shape(); s.absellipse(0, 0, a, b, 0, Math.PI * 2, false, 0); return new T.ShapeGeometry(s, n || 24); }
  const smax = (a, b, k) => { const h = clamp(0.5 + 0.5 * (b - a) / k, 0, 1); return a + (b - a) * h + k * h * (1 - h); };

  // ================= 2 · Алвеоларна преграда (µm): срез като на ТЕМ =================
  // Две съседни алвеоли (отгоре A, отдолу B) и преградата между тях; капилярът (лумен 7,6 µm) върви по оста z и е срязан напречно.
  // Тънка страна (към A): пневмоцит I + слята базална мембрана + ендотел (≈0,3 µm, показани 3×). Дебела страна (към B): интерстиций с колаген.
  // D↓ → интерстициумът се удебелява (най-вече на тънката страна) — визуално съответствие с D, не модел.
  const M2 = { RC: 3.8, TE: 0.36, TB: 0.25, TA: 0.45, W: 46, ZB: -26, RA: 55, YA0: 1.4, XN: -8.6, ZN: -3, X2: 11.6, Z2: -3.4 };
  function sMem(ctx) {
    const T = ctx.T, g = new T.Group(), low = ctx.low, R = RNG(21), K = M2, RB = K.RC + K.TE + K.TB;
    // въздух: тъмен синьо-сив, с мъгла и размити съседни прегради (мрежа от алвеоли извън фокус)
    { const m = new T.MeshBasicMaterial({ color: 0xffffff, side: T.BackSide, depthWrite: false, fog: false }), U = { uA: { value: lin(T, C.air0) }, uB: { value: lin(T, C.air1) }, uW: { value: lin(T, C.airW) } };
      m.onBeforeCompile = sh => { Object.assign(sh.uniforms, U);
        sh.vertexShader = sh.vertexShader.replace("#include <common>", "#include <common>\nvarying vec3 vMP;").replace("#include <begin_vertex>", "#include <begin_vertex>\nvMP=normalize(position);");
        sh.fragmentShader = sh.fragmentShader.replace("#include <common>", "#include <common>\nvarying vec3 vMP;uniform vec3 uA,uB,uW;\n" + NOISE + VOR).replace("#include <color_fragment>",
          "#include <color_fragment>\n{vec3 q=vMP*4.2+.5*e3n(vMP*2.5);vec3 v=vor(q);float e=1.-smoothstep(.0,.32,v.x),e2=1.-smoothstep(.0,.2,vor(q*2.1+3.).x);float hz=exp(-abs(vMP.y)*2.2);vec3 c=mix(uA,uB,hz*.75+.25*e3f(vMP*4.));c=mix(c,uW,e*(.4+.25*hz)+e2*.1);diffuseColor.rgb=c;}"); };
      m.customProgramCacheKey = () => "gxAir"; const s = new T.Mesh(new T.SphereGeometry(320, 32, 20), m); s.renderOrder = -1; g.add(s); }
    ctx.fog2 = new T.Fog(new T.Color(C.fog), 40, 165);
    // профил на преградата
    const L = { k: 0, gT: 0, gK: 2, RO: 0, RK: 0 };
    const yAf = (x, z) => K.YA0 + 0.35 * L.k + (x * x + (z + 6) * (z + 6)) / (2 * K.RA);
    const yBf = (x, z) => 2.0 + 0.55 * L.k + (x * x + (z + 6) * (z + 6)) / (2 * K.RA);
    const capT = x => (Math.abs(x) < L.RO ? Math.sqrt(L.RO * L.RO - x * x) : -99), capB = x => (Math.abs(x) < L.RK ? Math.sqrt(L.RK * L.RK - x * x) : -99);
    const bN = (x, z) => 1.25 * Math.exp(-(((x - K.XN) / 2.4) ** 2) - (((z - K.ZN) / 4.2) ** 2));   // ядро на пневмоцит I (издутина)
    const b2 = (x, z) => { const u = (x - K.X2) / 3.8, w = (z - K.Z2) / 5.2, r2 = u * u + w * w; return r2 < 1 ? 4.4 * Math.sqrt(sm(1 - r2)) : 0; };   // пневмоцит II
    const top0 = (x, z) => smax(yAf(x, z), capT(x), 1.4);                 // повърхност към алвеола A (без клетъчните издутини)
    const top = (x, z) => top0(x, z) + bN(x, z) + b2(x, z);
    const bot = (x, z) => -smax(yBf(x, z), capB(x), 1.6);                 // повърхност към алвеола B
    const cT = x => (Math.abs(x) < RB ? Math.sqrt(RB * RB - x * x) : 0);
    // x: равномерно извън капиляра, по ъгъл над него (точно ±RB)
    const no = low ? 22 : 34, ni = low ? 26 : 44, X = new Float32Array(2 * no + ni + 1); { let q = 0; const xe = K.W / 2;
      for (let i = 0; i < no; i++) X[q++] = -xe + (xe - RB) * i / no; for (let i = 0; i <= ni; i++) X[q++] = -RB * Math.cos(Math.PI * i / ni); for (let i = 1; i <= no; i++) X[q++] = RB + (xe - RB) * i / no; }
    const nx = X.length, nz = low ? 26 : 40, Z = new Float32Array(nz); for (let j = 0; j < nz; j++) Z[j] = K.ZB + (0 - K.ZB) * j / (nz - 1);
    const Zb = new Float32Array(6); for (let j = 0; j < 6; j++) Zb[j] = K.ZB * (1 - j / 5);
    // материали: естествени тонове на тъканта (без зелено и жълто); срезът е по-матов
    const mEpi = pMat(ctx, C.ep2, { pat: 1, ps: 0.16, c2: C.ep2b, k: 0.5, ns: 0.35, na: 0.22, bump: 0.3, ro: 0.5, cc: 0.35, sss: 0.12, env: 0.45 });
    const mEpiC = pMat(ctx, C.ep2, { ns: 0.9, na: 0.3, bump: 0.08, ro: 0.8, cc: 0.05, env: 0.3, sss: 0.05 });
    const mInt = pMat(ctx, C.int2, { ns: 0.8, na: 0.45, bump: 0.1, ro: 0.85, cc: 0.05, env: 0.3, sss: 0.05 });
    const mBM = pMat(ctx, C.bm2, { ns: 1.4, na: 0.2, bump: 0, ro: 0.8, cc: 0, env: 0.3, sss: 0.05 });
    const mEnd = pMat(ctx, C.en2, { ns: 1.1, na: 0.25, bump: 0.05, ro: 0.8, cc: 0.05, env: 0.3, sss: 0.05 });
    const mNuc = pMat(ctx, C.nuc2, { ns: 2.2, na: 0.45, bump: 0, ro: 0.85, cc: 0, env: 0.3, sss: 0.05 });
    const mFilm = new T.MeshPhysicalMaterial({ color: lin(T, C.film), roughness: 0.08, metalness: 0, clearcoat: ctx.real && !low ? 1 : 0, clearcoatRoughness: 0.05, transparent: true, opacity: 0.32, depthWrite: false, envMapIntensity: ctx.real ? 1.3 : 0.3 });
    const mk = (geo, m, ro) => { const me = new T.Mesh(geo, m); if (ro != null) me.renderOrder = ro; g.add(me); return me; };
    const gTop = hGrid(T, nx, nz, false), gFilm = hGrid(T, nx, nz, false), gBot = hGrid(T, nx, 6, true);
    mk(gTop, mEpi); mk(gFilm, mFilm, 5); mk(gBot, mEpi);
    const sEA = stripGeo(T, nx, 0), sFi = stripGeo(T, nx, 0.012), sEB = stripGeo(T, nx, 0), sIU = stripGeo(T, nx, 0), sIL = stripGeo(T, nx, 0), sBA = stripGeo(T, nx, 0.008), sBB = stripGeo(T, nx, 0.008), sBk = stripGeo(T, nx, K.ZB, true);
    mk(sEA, mEpiC); mk(sFi, mFilm, 5); mk(sEB, mEpiC); mk(sIU, mInt); mk(sIL, mInt); mk(sBA, mBM); mk(sBB, mBM); mk(sBk, mInt);
    // торцови стени (x = ±W/2): ленти в равнината yz
    const eW = [0, 1].map(s => { const geo = new T.BufferGeometry(), I = []; for (let j = 0; j < nz - 1; j++) { const a = 2 * j; if (s) I.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); else I.push(a, a + 2, a + 1, a + 1, a + 2, a + 3); }
      const N = new Float32Array(nz * 6); for (let i = 0; i < 2 * nz; i++) N[3 * i] = s ? 1 : -1; geo.setAttribute("position", new T.BufferAttribute(new Float32Array(nz * 6), 3)); geo.setAttribute("normal", new T.BufferAttribute(N, 3)); geo.setIndex(I); mk(geo, mInt); return geo; });
    // капиляр: ендотел и базална мембрана (пръстени в среза), лумен навътре по z; ядро на ендотелна клетка изпъква в лумена
    mk(new T.RingGeometry(K.RC, K.RC + K.TE, 72, 1), mEnd); mk(new T.RingGeometry(K.RC + K.TE, RB, 72, 1), mBM);
    const thN = -2.25, zEn = -1.2;
    { const cg = new T.CylinderGeometry(K.RC, K.RC, -K.ZB, low ? 40 : 64, low ? 16 : 26, true); cg.rotateX(Math.PI / 2); cg.translate(0, 0, K.ZB / 2); const P = cg.attributes.position;
      for (let i = 0; i < P.count; i++) { const x = P.getX(i), y = P.getY(i), z = P.getZ(i), a = Math.atan2(y, x), da = Math.atan2(Math.sin(a - thN), Math.cos(a - thN)), b = 0.8 * Math.exp(-((da / 0.32) ** 2) - (((z - zEn) / 3.4) ** 2)), r = K.RC - b; P.setXYZ(i, Math.cos(a) * r, Math.sin(a) * r, z); }
      cg.computeVertexNormals(); mk(cg, pMat(ctx, C.lum, { pat: 1, ps: 0.12, c2: C.en2b, k: 0.4, ns: 0.4, na: 0.3, bump: 0.2, side: T.BackSide, ro: 0.5, cc: 0.3, env: 0.25, sss: 0.04 })); }
    { const r0 = K.RC - 0.3, x = Math.cos(thN) * r0, y = Math.sin(thN) * r0;
      const lens = mk(ellGeo(T, 1.9, 0.62), mEnd); lens.position.set(x, y, 0.004); lens.rotation.z = thN + Math.PI / 2;
      const nu = mk(ellGeo(T, 1.35, 0.33), mNuc); nu.position.set(x, y, 0.009); nu.rotation.z = thN + Math.PI / 2; }
    // ядра и ламеларни телца на лицето на среза (позициите следват профила)
    const nucI = mk(ellGeo(T, 1.85, 0.36), mNuc), nucII = mk(ellGeo(T, 1.45, 0.95), mNuc), fibN = mk(ellGeo(T, 2.4, 0.32), mNuc);
    const lbM = pMat(ctx, C.lam, { ns: 3, na: 0.15, bump: 0, ro: 0.6, cc: 0 }), lbR = mBM, lbs = [[-1.4, 1.95, 0.42], [0.25, 2.45, 0.38], [1.4, 1.85, 0.4]].map(([dx, dy, r]) => {
      const o = new T.Group(), a = new T.Mesh(new T.CircleGeometry(r, 20), lbM), b = new T.Mesh(new T.RingGeometry(r, r + 0.11, 20, 1), lbR); b.position.z = 0.001; o.add(a, b); o.userData = [dx, dy]; g.add(o); return o; });
    // колагенови снопчета: срязани краища (точки в среза, както на ТЕМ) + няколко надлъжни влакна; брой ∝ удебеляването
    const NF = low ? 70 : 110, fib = new T.InstancedMesh(new T.CylinderGeometry(1, 1, 1, 7, 1), pMat(ctx, C.col, { ns: 2, na: 0.2, bump: 0, ro: 0.6, cc: 0.1 }), NF); fib.frustumCulled = false; g.add(fib);
    const fq = new Float32Array(NF * 4); for (let k = 0; k < NF; k++) { fq[4 * k] = R(); fq[4 * k + 1] = R(); fq[4 * k + 2] = R(); fq[4 * k + 3] = R(); }
    // еритроцити (7,5 µm, притиснати в лумена 7,6 µm): вървят навътре по z
    const NR = 3, rb = mInst(ctx, rbcGeo(T, 7.5, low ? 28 : 44), rbcMat(ctx, "#ffffff"), NR, g, ctx.cVe);
    // молекули: O₂ (80 % през тънката страна) и CO₂ (обратно); пътищата се смятат от профила
    const NO = low ? 34 : 50, NC = low ? 18 : 26;
    const o2 = molMesh(ctx, "o2", C.o2f, NO, 0.44, g), co2 = molMesh(ctx, "co2", C.co2, NC, 0.44, g);
    const po = PL(NO, 5), pc = PL(NC, 5), so = new Float32Array(NO), sc = new Float32Array(NC), axo = randAxes(R, NO), axc = randAxes(R, NC), qo = new Float32Array(NO * 5), qc = new Float32Array(NC * 5);
    for (let k = 0; k < NO; k++) { so[k] = R(); qo.set([k % 5 === 4 ? 1 : 0, R() - 0.5, -1 - 6 * R(), 3 + 5 * R(), R() - 0.5], 5 * k); }
    for (let k = 0; k < NC; k++) { sc[k] = R(); qc.set([k % 4 === 3 ? 1 : 0, R() - 0.5, -1 - 6 * R(), 3 + 5 * R(), R() - 0.5], 5 * k); }
    const PT = (pl, k, j, rev, x, y, z) => plPut(pl, k, rev ? 4 - j : j, x, y, z);
    const path = (pl, q, k, rev) => {   // въздух → повърхност → базална мембрана → ендотел → лумен
      const o = 5 * k, side = q[o], z0 = q[o + 2], h = q[o + 3];
      if (!side) { const x1 = q[o + 1] * 1.5 * L.RO, xa = x1 * 1.5 + q[o + 4] * 4, a = Math.atan2(top(x1, 0), x1);
        PT(pl, k, 0, rev, xa, top(xa, z0) + h, z0); PT(pl, k, 1, rev, x1, top(x1, 0) + 0.3, 0.3); PT(pl, k, 2, rev, Math.cos(a) * (RB + 0.05), Math.sin(a) * (RB + 0.05), 0.3);
        PT(pl, k, 3, rev, Math.cos(a) * (K.RC - 0.35), Math.sin(a) * (K.RC - 0.35), 0.3); PT(pl, k, 4, rev, Math.cos(a) * 1.8, Math.sin(a) * 1.8 + 0.2, -2.6); }
      else { const x1 = q[o + 1] * 1.3 * L.RK, xa = x1 * 1.3 + q[o + 4] * 4, a = Math.atan2(bot(x1, 0), x1);
        PT(pl, k, 0, rev, xa, bot(xa, z0) - h, z0); PT(pl, k, 1, rev, x1, bot(x1, 0) - 0.3, 0.3); PT(pl, k, 2, rev, Math.cos(a) * (RB + 0.05), Math.sin(a) * (RB + 0.05), 0.3);
        PT(pl, k, 3, rev, Math.cos(a) * (K.RC - 0.35), Math.sin(a) * (K.RC - 0.35), 0.3); PT(pl, k, 4, rev, Math.cos(a) * 1.8, Math.sin(a) * 1.8 + 0.2, -2.6); }
      plFin(pl, k, 5);
    };
    const st = { key: "", gT: SP(0), gK: SP(2), rz: 0 };
    const relayout = (gT, gK) => {
      L.gT = gT; L.gK = gK; L.k = clamp((gK - 2) / 0.9, 0, 4); L.RO = RB + gT + K.TA; L.RK = RB + gK + K.TA;
      hFill(gTop, X, Z, top); hFill(gFilm, X, Z, (x, z) => top(x, z) + 0.12); hFill(gBot, X, Zb, bot);
      stripFill(sEA, X, x => top0(x, 0) - K.TA, x => top(x, 0)); stripFill(sFi, X, x => top(x, 0), x => top(x, 0) + 0.12);
      stripFill(sEB, X, x => bot(x, 0), x => bot(x, 0) + K.TA);
      stripFill(sIU, X, cT, x => top0(x, 0) - K.TA); stripFill(sIL, X, x => bot(x, 0) + K.TA, x => -cT(x));
      stripFill(sBA, X, x => top0(x, 0) - K.TA - 0.16, x => top0(x, 0) - K.TA); stripFill(sBB, X, x => bot(x, 0) + K.TA, x => bot(x, 0) + K.TA + 0.16);
      stripFill(sBk, X, x => bot(x, K.ZB), x => top(x, K.ZB));
      eW.forEach((geo, s) => { const xe = s ? K.W / 2 : -K.W / 2, P = geo.attributes.position.array; for (let j = 0; j < nz; j++) { const o = 6 * j; P[o] = xe; P[o + 1] = bot(xe, Z[j]); P[o + 2] = Z[j]; P[o + 3] = xe; P[o + 4] = top0(xe, Z[j]); P[o + 5] = Z[j]; } geo.attributes.position.needsUpdate = true; geo.computeBoundingSphere(); });
      // ядрата и ламеларните телца — по профила на лицето
      { const y0 = top0(K.XN, 0), sl = Math.atan(K.XN / K.RA); nucI.position.set(K.XN, y0 - K.TA / 2 + 0.38, 0.006); nucI.rotation.z = sl; }
      { const yb = top0(K.X2, 0) - K.TA; nucII.position.set(K.X2 + 0.2, yb + 1.05, 0.006); lbs.forEach(o => o.position.set(K.X2 + o.userData[0], yb + K.TA + o.userData[1] - 0.45, 0.011)); }
      { const x = -6.2, yl = bot(x, 0) + K.TA, yu = top0(x, 0) - K.TA; fibN.position.set(x, yl + (yu - yl) * 0.32, 0.006); fibN.rotation.z = 0.08; }
      // колаген: брой ∝ 1/D; на дебелата страна винаги има, на тънката — само при удебеляване
      const nF = Math.round(clamp(42 + 26 * L.k, 0, NF)); let n = 0;
      for (let k = 0; k < nF; k++) { const a = fq[4 * k], b = fq[4 * k + 1], c = fq[4 * k + 2], thin = k % 3 === 0 && gT > 0.6;
        let x, y; if (thin) { const ang = Math.PI * (0.18 + 0.64 * a), r = RB + 0.15 + (gT - 0.3) * b; x = Math.cos(ang) * r; y = Math.sin(ang) * r; if (y > top0(x, 0) - K.TA - 0.2) continue; }
        else { x = -K.W / 2 + 1.5 + (K.W - 3) * a; const yl = bot(x, 0) + K.TA + 0.25, yu = Math.abs(x) < RB + 0.5 ? -cT(x) - 0.3 : top0(x, 0) - K.TA - 0.25; if (yu - yl < 0.3) continue; y = yl + (yu - yl) * b; if (x * x + y * y < (RB + 0.25) ** 2) continue; }
        const r = 0.15 + 0.16 * c, lon = !thin && c > 0.85;
        if (lon) { ctx._q.setFromAxisAngle(ctx.Z, Math.PI / 2 + (b - 0.5) * 0.5); ctx._s.set(0.09, 2 + 3 * a, 0.09); ctx._a.set(x, y, 0.06); }
        else { ctx._q.setFromAxisAngle(ctx.X, Math.PI / 2); ctx._s.set(r, 0.5, r); ctx._a.set(x, y, -0.18); }
        ctx._m.compose(ctx._a, ctx._q, ctx._s); fib.setMatrixAt(n++, ctx._m); }
      fib.count = n; fib.instanceMatrix.needsUpdate = true;
      for (let k = 0; k < NO; k++) path(po, qo, k, false);
      for (let k = 0; k < NC; k++) path(pc, qc, k, true);
    };
    const fadeO = (pl, k, s, j, jl) => { if (j !== jl) return 1; const b = k * pl.M, c0 = pl.cum[b + jl] / pl.len[k]; return 1 - sm((s - c0) / Math.max(0.02, 1 - c0)); };
    return { g, st,
      upd(ctx, S, dt, t) {
        // мащаб по ширината на екрана (на телефон се вижда цялата преграда)
        { const a = ctx.G.cam.aspect || 1, s = clamp(a / 1.25, 0.7, 1); if (g.scale.x !== s) g.scale.setScalar(s); }
        const Dv = clamp(num(S.D, 100), 5, 100), k = clamp(100 / Dv - 1, 0, 4), gT = spr(st.gT, Math.min(3.2, 0.95 * k), 3, dt), gK = spr(st.gK, 2 + 0.9 * k, 3, dt);
        const key = gT.toFixed(3) + "|" + gK.toFixed(3); if (key !== st.key) { st.key = key; relayout(gT, gK); }
        // еритроцити: навътре по капиляра; цветът следва prof по време на транзита (забавен SLOW×)
        const tt = Math.max(0.05, num(S.tt, 0.75)), pr = S.prof, P0 = num(S.PvO2, 40), c = ctx.tc, p = ctx._a, Lz = 21, z0 = -3.0, v = Lz / (tt * SLOW);
        st.rz = (st.rz + v * dt) % Lz;
        for (let j = 0; j < NR; j++) { const d = (st.rz + j * Lz / NR) % Lz, z = z0 - d, e = sm(d / 1.6) * (1 - sm((d - Lz + 3) / 3));
          ctx._q.setFromAxisAngle(ctx.X, Math.PI / 2); ctx._q2.setFromAxisAngle(ctx.Z, 0.5 * j + 0.08 * Math.sin(t * 0.8 + j)); ctx._q.premultiply(ctx._q2);
          ctx._s.set(0.98 * e, 1.04 * e, 0.92 * e); ctx._m.compose(p.set(0, 0.16, z), ctx._q, ctx._s); rb.setMatrixAt(j, ctx._m);
          oxCol(ctx, oxF(profAt(pr, d / Lz * tt, P0)), c); rb.setColorAt(j, c); }
        rb.count = NR; rb.instanceMatrix.needsUpdate = true; rb.instanceColor.needsUpdate = true;
        // O₂: брой ∝ PAO₂ и D (поток ∝ D·ΔP), скорост ∝ √ΔP; в мембраната е по-бавно при D↓
        const PA = num(S.PAO2, 101), dO = Math.max(0, PA - P0), nO = Math.round(NO * clamp(PA / 150, 0.06, 1) * (0.25 + 0.75 * Dv / 100)), vO = 2.4 * Math.sqrt(clamp(dO / 64, 0.05, 9)), fM = 0.1 + 0.9 * Dv / 100;
        let n = 0; for (let q = 0; q < nO; q++) { const j0 = plAt(po, q, so[q], p), f = j0 === 1 || j0 === 2 ? fM * (qo[5 * q] ? 0.6 : 1) : 1; so[q] += vO * f * dt / po.len[q]; if (so[q] > 1) so[q] -= 1;
          const j = plAt(po, q, so[q], p); putMol(ctx, o2, n++, p, q, t, axo, sm(so[q] * 10) * fadeO(po, q, so[q], j, 3)); }
        o2.count = n; o2.instanceMatrix.needsUpdate = true;
        const Pv = num(S.PvCO2, 46), PAc = num(S.PACO2, 40), nC = Math.round(NC * clamp(Pv / 46 * 0.75, 0.15, 1) * (0.4 + 0.6 * Dv / 100)), vC = 2.4 * Math.sqrt(clamp((Pv - PAc) / 5, 0.05, 9));
        n = 0; for (let q = 0; q < nC; q++) { const j0 = plAt(pc, q, sc[q], p), f = j0 === 1 || j0 === 2 ? 0.35 + 0.65 * Dv / 100 : 1; sc[q] += vC * f * dt / pc.len[q]; if (sc[q] > 1) sc[q] -= 1;
          plAt(pc, q, sc[q], p); putMol(ctx, co2, n++, p, q, t, axc, sm(sc[q] * 6) * sm((1 - sc[q]) * 10)); }
        co2.count = n; co2.instanceMatrix.needsUpdate = true;
      },
      lab(ctx) {
        mLab(ctx, TT(TX.alv), g, -3.5, top(-3.5, -3) + 6.5, -3); mLab(ctx, TT(TX.epi), g, K.XN, top(K.XN, 0) + 0.9, 0.3); mLab(ctx, TT(TX.inter), g, -13, (bot(-13, 0) + top0(-13, 0)) / 2, 0.3);
        mLab(ctx, TT(TX.rbc), g, 0, -1.2, 0.3); mLab(ctx, TT(TX.endo), g, 2.83, -2.83, 0.3); mLab(ctx, TT(TX.surf), g, 7.2, top(7.2, 0) + 0.7, 0.3);
      }
    };
  }

  // ================= 3 · Изравняване по капиляра (µm) =================
  function sCap(ctx) {
    const T = ctx.T, g = new T.Group(), low = ctx.low, R = RNG(31), Ln = 70, RC = 4, TW = 0.4, DZ = 12;
    mBack(ctx, g, C.back, 400);
    const mIn = pMat(ctx, C.endo, { pat: 1, ps: 0.12, c2: C.nuc, k: 0.45, ns: 0.3, na: 0.2, bump: 0.2, side: T.BackSide, ro: 0.4, cc: 0.6 }), mOut = pMat(ctx, C.endo, { ns: 0.3, na: 0.25, bump: 0.2 });
    g.add(halfTube(ctx, RC, TW, Ln + 6, mIn, mOut, low ? 28 : 44));
    // стена на алвеолата над капиляра (епител + интерстиций; дебелина ∝ 1/D) и алвеоларна тъкан отзад
    const wallM = pMat(ctx, C.alv, { pat: 1, ps: 0.1, c2: C.nuc, k: 0.45, ns: 0.25, na: 0.25, bump: 0.25, cc: 0.6, wave: 1.2 });
    const wall = new T.Mesh(new T.BoxGeometry(Ln + 10, 1, DZ, low ? 60 : 110, 1, low ? 12 : 20), wallM); g.add(wall);
    const film = new T.Mesh(new T.BoxGeometry(Ln + 10, 1, DZ, low ? 60 : 110, 1, low ? 12 : 20), pMat(ctx, C.surf, { tr: 1, op: 0.5, ro: 0.12, cc: 0.9, env: 1, ns: 0.25, na: 0.3, bump: 0.1, sss: 0.35, wave: 1.2 })); film.renderOrder = 4; g.add(film);
    const back = new T.Mesh(rbox(T, Ln + 60, 60, 10, 2, 16, 10, 2), pMat(ctx, "#8a5462", { pat: 2, ps: 0.16, c2: C.tisD, k: 0.6, ns: 0.06, na: 0.3, bump: 0.18, cc: 0.25, sss: 0.03 })); back.position.set(0, 6, -DZ / 2 - 12); g.add(back);
    // маркер на изравняването
    const ring = new T.Mesh(new T.TorusGeometry(RC + TW + 0.35, 0.22, 10, 56), pMat(ctx, C.eq, { ns: 1, na: 0.1, bump: 0, ro: 0.35, cc: 0.6, tr: 1, op: 0.9 })); ring.rotation.y = Math.PI / 2; g.add(ring);
    // еритроцити в редица
    const NR = 16, rb = mInst(ctx, rbcGeo(T, 7.5, low ? 24 : 40), rbcMat(ctx, "#ffffff"), NR, g, ctx.cVe);
    // O₂ от алвеолата там, където градиентът е голям
    const NO = low ? 34 : 54, o2 = molMesh(ctx, "o2", C.o2f, NO, 0.7, g), po = PL(NO, 4), so = new Float32Array(NO), ax = randAxes(R, NO), wt = new Float32Array(NO);
    for (let k = 0; k < NO; k++) { so[k] = 2; wt[k] = R() * 1.5; }
    const st = { th: SP(1.4), ph: 0, top: RC + TW + 1.4, eq: SP(0.3) };
    const spawn = (k, S) => {
      const tt = Math.max(0.05, num(S.tt, 0.75)), pr = S.prof, PA = num(S.PAO2, 101), P0 = pr && pr.length ? pr[0][1] : num(S.PvO2, 40), den = Math.max(1, PA - P0);
      let x = 0, ok = false; for (let a = 0; a < 6 && !ok; a++) { x = (R() - 0.5) * Ln; const gr = clamp((PA - profAt(pr, (x + Ln / 2) / Ln * tt, PA)) / den, 0, 1); ok = R() < Math.pow(gr, 0.7) * 1.1; }
      if (!ok) { so[k] = 2; wt[k] = 0.15 + 0.3 * R(); return; }
      const z = (R() - 0.5) * (DZ - 3), top = st.top;
      plPut(po, k, 0, x, top + 2 + 7 * R(), z); plPut(po, k, 1, x + (R() - 0.5), top + 0.05, z * 0.8); plPut(po, k, 2, x + (R() - 0.5) * 1.5, RC + TW - 0.05, z * 0.25); plPut(po, k, 3, x + (R() - 0.5) * 3, (R() - 0.5) * 3, clamp(z * 0.1, -2, 0.6)); plFin(po, k, 4); so[k] = 0;
    };
    return { g, st,
      upd(ctx, S, dt, t) {
        const Dv = clamp(num(S.D, 100), 5, 100), lt = layT(Dv), th = spr(st.th, lt[0] + lt[1] + lt[2], 4, dt), y0 = RC + TW;
        wall.scale.y = th - lt[0] * 0.6; wall.position.y = y0 + wall.scale.y / 2; wallM.userData.U.uSy.value = wall.scale.y; film.scale.y = lt[0] * 1.5; film.position.y = y0 + wall.scale.y + film.scale.y / 2 - 0.05; film.material.userData.U.uSy.value = film.scale.y; st.top = y0 + wall.scale.y + film.scale.y;
        const tt = Math.max(0.05, num(S.tt, 0.75)), pr = S.prof, P0 = pr && pr.length ? pr[0][1] : num(S.PvO2, 40), eqF = clamp(num(S.eqFrac, num(S.tEq, 0.25) / tt), 0, 1);
        ring.position.x = -Ln / 2 + Ln * spr(st.eq, eqF, 5, dt); ring.material.opacity = eqF >= 0.999 ? 0.35 : 0.9;
        // еритроцити: скорост = L/(tt·SLOW), разстояние ∝ 15/Hb (анемия → по-рядко)
        const spc = 10.5 * 15 / clamp(num(S.Hb, 15), 4, 22), per = Ln + 12, vR = Ln / (tt * SLOW), c = ctx.tc, p = ctx._a;
        st.ph = (st.ph + vR * dt) % (spc * 1000); const n = Math.min(NR, Math.ceil(per / spc));
        let m = 0; for (let k = 0; k < n; k++) { const x = -Ln / 2 - 6 + ((st.ph + k * spc) % (n * spc)); if (x > Ln / 2 + 6) continue; const fr = clamp((x + Ln / 2) / Ln, 0, 1);
          ctx._q.setFromAxisAngle(ctx.Z, Math.PI / 2 + 0.1 * Math.sin(t * 0.9 + k * 1.7)); ctx._q2.setFromAxisAngle(ctx.X, 0.25 * Math.sin(k * 2.3)); ctx._q.multiply(ctx._q2);
          const e = sm((Math.min(x + Ln / 2 + 6, Ln / 2 + 6 - x)) / 4); ctx._s.set(e, e, e); ctx._m.compose(p.set(x, 0.3 * Math.sin(k * 1.3), 0), ctx._q, ctx._s); rb.setMatrixAt(m, ctx._m);
          oxCol(ctx, oxF(profAt(pr, fr * tt, P0)), c); rb.setColorAt(m, c); m++; }
        rb.count = m; rb.instanceMatrix.needsUpdate = true; rb.instanceColor.needsUpdate = true;
        // O₂: брой ∝ PAO₂; спуска се към кръвта; в мембраната — ∝ D
        const PA = num(S.PAO2, 101), nO = Math.round(NO * clamp(PA / 150, 0.08, 1)), fM = 0.15 + 0.6 * Dv / 100;
        let q = 0; for (let k = 0; k < nO; k++) {
          if (so[k] > 1) { wt[k] -= dt; if (wt[k] <= 0) spawn(k, S); if (so[k] > 1) continue; }
          const j0 = plAt(po, k, so[k], p); so[k] += 5 * (j0 === 1 ? fM : 1) * dt / po.len[k]; if (so[k] >= 1) { so[k] = 2; wt[k] = 0.05; continue; }
          const j = plAt(po, k, so[k], p), e = sm(so[k] * 10) * (j === 3 ? 0.6 : 1); putMol(ctx, o2, q++, p, k, t, ax, e); }
        o2.count = q; o2.instanceMatrix.needsUpdate = true;
      },
      lab(ctx, S) {
        const tt = num(S.tt, 0.75), tEq = num(S.tEq, 0.25), eqF = num(S.eqFrac, tEq / tt);
        mLab(ctx, eqF >= 0.999 ? TT(TX.noEq) : "tEq " + fx(tEq, 2) + " s", g, ring.position.x, RC + 2.2, 2.5);
        mLab(ctx, TT(TX.inlet) + " PO₂ " + fx(num(S.PvO2, 40), 0), g, -Ln / 2 + 7, st.top + 3, 1);
        mLab(ctx, TT(TX.outlet) + " PO₂ " + fx(num(S.Pend, 100), 0), g, Ln / 2 - 7, -RC - 2.4, 1);
        mLab(ctx, TT(TX.alv) + " PAO₂ " + fx(num(S.PAO2, 101), 0), g, 6, st.top + 9, 0);
        mLab(ctx, TT(TX.rbc), g, Ln / 4, -RC - 2.4, 1);
      }
    };
  }

  // ================= 4 · Хемоглобин (nm; PDB 1GZX) =================
  function sHb(ctx) {
    const T = ctx.T, g = new T.Group(), low = ctx.low, REAL = ctx.real, K = 0.1, Dd = typeof HB_PDB !== "undefined" ? HB_PDB : window.HB_PDB, V = (x, y, z) => new T.Vector3(x, y, z);
    mBack(ctx, g, C.backH, 120);
    const st = { rot: 0, sites: {}, lab: {}, nO: 0, nCO: 0, phase: 0 };
    if (!Dd || !Dd.ch) { const s = new T.Mesh(new T.SphereGeometry(3, 32, 24), pMat(ctx, C.hA, { crumple: 0.6, cf: 1.2 })); g.add(s); return { g, st, upd() {}, lab() {} }; }
    // центроид на Cα → начало; α₁β₁ неподвижни, α₂β₂ се завъртат при T → R
    const cen = V(0, 0, 0); let nc = 0; for (const c of "ABCD") { const a = Dd.ca[c]; for (let i = 0; i < a.length; i += 3) { cen.x += a[i]; cen.y += a[i + 1]; cen.z += a[i + 2]; nc++; } } cen.multiplyScalar(K / nc);
    const P3 = (a, i) => V(a[i] * K - cen.x, a[i + 1] * K - cen.y, a[i + 2] * K - cen.z);
    const dim1 = new T.Group(), dim2 = new T.Group(); g.add(dim1, dim2); st.dim2 = dim2;
    const COL = { A: C.hA, B: C.hB, C: C.hA2, D: C.hB2 }, MC = REAL && typeof THREE !== "undefined" && typeof THREE.MarchingCubes === "function" && typeof MK !== "undefined" && MK.blob;
    const sg = new T.SphereGeometry(1, low ? 10 : 14, low ? 8 : 10), cg = new T.CylinderGeometry(1, 1, 1, 6);
    const atomM = { C: new T.MeshPhysicalMaterial({ color: lin(T, C.heme), roughness: 0.35, clearcoat: REAL ? 0.6 : 0 }), N: new T.MeshPhysicalMaterial({ color: lin(T, "#364fc7"), roughness: 0.35 }), O: new T.MeshPhysicalMaterial({ color: lin(T, C.o2), roughness: 0.35 }), F: new T.MeshPhysicalMaterial({ color: lin(T, C.fe), roughness: 0.25, metalness: 0.4, emissive: lin(T, "#5c1a00"), emissiveIntensity: 0.35 }) };
    const bondM = new T.MeshPhysicalMaterial({ color: lin(T, "#9c3636"), roughness: 0.4 });
    [[dim1, "AB"], [dim2, "CD"]].forEach(([grp, cs]) => {
      const atoms = { C: [], N: [], O: [], F: [] }, bonds = [];
      for (const c of cs) {
        const ctr = V(0, 0, 0), ca = Dd.ca[c], pts = []; for (let i = 0; i < ca.length; i += 3) { const p = P3(ca, i); pts.push(p); ctr.add(p); } ctr.multiplyScalar(1 / pts.length); st.lab[c] = ctr.multiplyScalar(1.3);
        if (MC) { const ch = Dd.ch[c], balls = []; for (let i = 0; i < ch.length; i += 3) balls.push([ch[i] * K - cen.x, ch[i + 1] * K - cen.y, ch[i + 2] * K - cen.z, 0.21]);
          const sm0 = new T.MeshPhysicalMaterial({ color: lin(T, COL[c]), roughness: 0.42, clearcoat: low ? 0 : 0.4, clearcoatRoughness: 0.3, transparent: true, opacity: 0.4, depthWrite: false, side: T.DoubleSide, envMapIntensity: 0.6 });
          const bl = MK.blob(T, balls, { res: low ? 40 : 56, mat: sm0 }); bl.renderOrder = 5; grp.add(bl); }
        const rm = new T.MeshPhysicalMaterial({ color: lin(T, COL[c]), roughness: 0.35, clearcoat: REAL && !low ? 0.6 : 0, envMapIntensity: REAL ? 0.7 : 0.2 });
        grp.add(new T.Mesh(new T.TubeGeometry(new T.CatmullRomCurve3(pts), pts.length * (low ? 3 : 4), MC ? 0.075 : 0.14, low ? 6 : 8, false), rm));
        // хем: топки и пръчици (InstancedMesh по елемент), Fe в центъра
        const hp = Dd.hem[c].p, he = Dd.hem[c].e, at = []; for (let i = 0; i < hp.length; i += 3) at.push(P3(hp, i));
        at.forEach((a, i) => { const e = he[i] === "F" ? "F" : he[i] === "N" ? "N" : he[i] === "O" ? "O" : "C"; atoms[e].push(a); if (e === "F") st.lab["fe" + c] = a; });
        for (let i = 0; i < at.length; i++) for (let j = i + 1; j < at.length; j++) { const lim = he[i] === "F" || he[j] === "F" ? 0.23 : 0.17; if (at[i].distanceTo(at[j]) <= lim) bonds.push([at[i], at[j]]); }
        // място за O₂/CO (шестото координационно място на Fe)
        const ox = Dd.oxy[c], oA = V(ox[0] * K - cen.x, ox[1] * K - cen.y, ox[2] * K - cen.z), oB = V(ox[3] * K - cen.x, ox[4] * K - cen.y, ox[5] * K - cen.z), mid = oA.clone().add(oB).multiplyScalar(0.5);
        const dir = oB.clone().sub(oA).normalize(), out = mid.clone().normalize();
        const mo = new T.Mesh(molGeo(T, "o2", 0.2, 12), new T.MeshPhysicalMaterial({ color: lin(T, C.o2), roughness: 0.3, clearcoat: REAL ? 0.6 : 0, envMapIntensity: REAL ? 0.8 : 0.2 }));
        const mc = new T.Mesh(molGeo(T, "co", 0.2, 12), new T.MeshPhysicalMaterial({ color: lin(T, C.coG), roughness: 0.4, envMapIntensity: REAL ? 0.6 : 0.2 }));
        [mo, mc].forEach(m => { m.quaternion.setFromUnitVectors(V(1, 0, 0), dir); m.visible = false; grp.add(m); });
        st.sites[c] = { mo, mc, mid, out, s: 0, ty: 0 };
      }
      const r = { C: 0.055, N: 0.055, O: 0.055, F: 0.11 };
      Object.keys(atoms).forEach(e => { const L0 = atoms[e]; if (!L0.length) return; const im = new T.InstancedMesh(sg, atomM[e], L0.length); L0.forEach((a, i) => { ctx._m.compose(a, ctx._q.identity(), ctx._s.set(r[e], r[e], r[e])); im.setMatrixAt(i, ctx._m); }); grp.add(im); });
      const bi = new T.InstancedMesh(cg, bondM, Math.max(1, bonds.length)); bonds.forEach(([a, b], i) => { ctx._v.copy(b).sub(a); const l = ctx._v.length(); ctx._q.setFromUnitVectors(ctx.Y, ctx._v.normalize()); ctx._m.compose(ctx._a.copy(a).add(b).multiplyScalar(0.5), ctx._q, ctx._s.set(0.022, l, 0.022)); bi.setMatrixAt(i, ctx._m); }); bi.count = bonds.length; grp.add(bi);
    });
    // свободни O₂ около тетрамера (гъстота ∝ PO₂ на фазата)
    const NF = low ? 30 : 44, R = RNG(4), fm = molMesh(ctx, "o2", C.o2, NF, 0.17, g), fp = new Float32Array(NF * 3), fv = new Float32Array(NF * 3), ax = randAxes(R, NF);
    for (let k = 0; k < NF; k++) { let x, y, z; do { x = (R() - 0.5) * 13; y = (R() - 0.5) * 9; z = (R() - 0.5) * 9; } while (Math.hypot(x, y, z) < 3.8); fp.set([x, y, z], 3 * k); fv.set([(R() - 0.5) * 0.9, (R() - 0.5) * 0.9, (R() - 0.5) * 0.9], 3 * k); }
    const ORD = ["A", "C", "B", "D"];
    return { g, st,
      upd(ctx, S, dt, t) {
        const lung = ((t - (ctx.tE || 0)) % 9) < 4.5; st.phase = lung ? 0 : 1;
        const Sx = clamp(num(lung ? S.SaO2 : S.SvO2, lung ? 97 : 75), 0, 100) / 100, P = num(lung ? S.PaO2 : S.PvO2, lung ? 95 : 40), nCO = clamp(Math.round(num(S.co, 0) / 25), 0, 4), nO = clamp(Math.round(Sx * 4), 0, 4 - nCO);
        st.nO = nO; st.nCO = nCO; st.Sx = Sx; st.P = P;
        // T → R: α₂β₂ се завърта спрямо α₁β₁ (~15°) с насищането
        const tg = 0.26 * clamp((Sx + nCO / 4 - 0.15) / 0.7, 0, 1); st.rot += (tg - st.rot) * Math.min(1, dt * 2.5); dim2.rotation.set(0, st.rot, st.rot * 0.25);
        ORD.forEach((c, i) => { const s = st.sites[c], want = i < nCO ? 2 : i < nCO + nO ? 1 : 0;
          if (s.ty !== want) { s.s -= dt * 1.8; if (s.s <= 0) { s.s = 0; s.ty = want; } } else if (want) s.s = Math.min(1, s.s + dt * 1.4);
          const k = sm(s.s), pos = ctx._a.copy(s.out).multiplyScalar((1 - k) * 2.6).add(s.mid);
          s.mo.visible = s.ty === 1 && s.s > 0.01; s.mc.visible = s.ty === 2 && s.s > 0.01; const m = s.ty === 2 ? s.mc : s.mo; m.position.copy(pos); });
        const n = Math.round(NF * clamp(P / 100, 0.05, 1)), p = ctx._a;
        for (let k = 0; k < n; k++) { for (let j = 0; j < 3; j++) { fp[3 * k + j] += fv[3 * k + j] * dt; const Lm = [6.5, 4.5, 4.5][j]; if (Math.abs(fp[3 * k + j]) > Lm) fv[3 * k + j] *= -1; }
          p.set(fp[3 * k], fp[3 * k + 1], fp[3 * k + 2]); if (p.length() < 3.6) { p.setLength(3.6); fp[3 * k] = p.x; fp[3 * k + 1] = p.y; fp[3 * k + 2] = p.z; } putMol(ctx, fm, k, p, k, t, ax, 1); }
        fm.count = n; fm.instanceMatrix.needsUpdate = true;
      },
      lab(ctx) {
        if (st.lab.feA) mLab(ctx, TT(TX.heme), g, st.lab.feA.x, st.lab.feA.y + 0.35, st.lab.feA.z);
        const nm = { A: "α₁", B: "β₁", C: "α₂", D: "β₂" };
        ["A", "B", "C", "D"].forEach(c => { const q = st.lab[c]; if (!q) return; const w = (c === "C" || c === "D") ? ctx._e.copy(q).applyEuler(dim2.rotation) : q; label(ctx, nm[c], ctx._d.copy(w)); });
      }
    };
  }

  // ================= 5 · CO₂ в еритроцита (µm): срязан еритроцит в капиляр =================
  const RB = 3.75, hEF = r => { const D = 7.5, q = Math.min(Math.abs(r), RB * 0.9995) / D; return Math.max(0.03, D * Math.sqrt(Math.max(0, 1 - 4 * q * q)) * (0.0518 + 2.0026 * q * q - 4.491 * q * q * q * q)); };   // Evans–Fung, половин дебелина
  function sCO2(ctx) {
    const T = ctx.T, g = new T.Group(), low = ctx.low, REAL = ctx.real, R = RNG(51), RC = 4.3, TW = 0.45, Ln = 28, ZP = 0.24;
    mBack(ctx, g, C.back, 160);
    const clip = [new T.Plane(new T.Vector3(0, 0, -1), 0)];   // пази z ≤ 0
    const mIn = pMat(ctx, C.endo, { pat: 1, ps: 0.3, c2: C.nuc, k: 0.45, ns: 0.8, na: 0.2, bump: 0.2, side: T.BackSide, ro: 0.4, cc: 0.6 }), mOut = pMat(ctx, C.endo, { ns: 0.8, na: 0.25, bump: 0.2 });
    g.add(halfTube(ctx, RC, TW, Ln, mIn, mOut, low ? 32 : 48));
    // еритроцит (Evans–Fung, 7,5 µm), срязан по z = 0, с капачка от цитоплазма
    const rbc = new T.Mesh(rbcGeo(T, 7.5, low ? 40 : 64), rbcMat(ctx, C.rbc, { clip })); g.add(rbc);
    const sh = new T.Shape(), NS = 64; for (let i = 0; i <= NS; i++) { const x = -RB + 2 * RB * i / NS; i ? sh.lineTo(x, hEF(x)) : sh.moveTo(x, hEF(x)); } for (let i = NS; i >= 0; i--) { const x = -RB + 2 * RB * i / NS; sh.lineTo(x, -hEF(x)); }
    const capM = pMat(ctx, C.cyto, { ns: 4, na: 0.45, bump: 0.3, ro: 0.55, cc: 0.4, sss: 0.12 }), cap = new T.Mesh(new T.ShapeGeometry(sh, 1), capM); cap.position.z = 0.002; g.add(cap);
    // Hb (гранули), карбоанхидраза (в цитоплазмата), лента 3 (в мембраната)
    const NH = low ? 90 : 150, hbI = new T.InstancedMesh(new T.SphereGeometry(0.075, 8, 6), pMat(ctx, C.hbG, { ns: 6, na: 0.3, bump: 0, ro: 0.6, cc: 0.1, sss: 0.05 }), NH), hbP = [];
    for (let k = 0; k < NH; k++) { let x, y; do { x = (R() * 2 - 1) * (RB - 0.25); y = (R() * 2 - 1) * hEF(x); } while (Math.abs(y) > hEF(x) - 0.15); hbP.push([x, y]); ctx._m.compose(ctx._a.set(x, y, 0.02), ctx._q.identity(), ctx._s.set(1, 1, 0.6)); hbI.setMatrixAt(k, ctx._m); }
    g.add(hbI);
    const protM = pMat(ctx, C.prot, { ns: 6, na: 0.35, bump: 0.35, ro: 0.62, cc: 0.15, sss: 0.08, crumple: 0.16, cf: 9 });
    const CA = [[-2.4, -0.2], [-3.05, 0.35], [2.4, -0.2], [3.05, 0.35]];
    CA.forEach(([x, y]) => { const m = new T.Mesh(new T.SphereGeometry(0.3, 18, 14), protM); m.position.set(x, y, 0.08); m.scale.set(1, 0.85, 0.7); g.add(m); });
    const B3 = [-3.25, -2.2, 2.2, 3.25].map(x => { const y = hEF(x), y2 = hEF(x + 0.05), n = ctx._v.set(-(y2 - y) / 0.05, 1, 0).normalize().clone(); return { x, y, n }; });
    B3.forEach(b => { const m = new T.Mesh(new T.CylinderGeometry(0.17, 0.2, 0.62, 14, 2), protM); m.position.set(b.x, b.y, 0.05); m.quaternion.setFromUnitVectors(ctx.Y, b.n); g.add(m); });
    // частици (молекулите са силно увеличени)
    const NP = low ? 28 : 40, SZ = 0.16, MX = 9;
    const ims = [molMesh(ctx, "co2", C.co2, NP + 4, SZ, g), molMesh(ctx, "hco3", C.hco3, NP, SZ, g), molMesh(ctx, "cl", C.cl, 24, SZ, g), molMesh(ctx, "h2o", C.h2o, 16, SZ, g)];
    const pl = PL(NP, MX), sp = new Uint8Array(NP * MX), ty = new Uint8Array(NP), s = new Float32Array(NP), ax = randAxes(R, NP + 40);
    const NCl = 24, plc = PL(NCl, 4), sCl = new Float32Array(NCl).fill(-1), dCl = new Int8Array(NCl); let iCl = 0;
    const NW = 16, plw = PL(NW, 2), sW = new Float32Array(NW);
    const lobe = x => (x < 0 ? -1 : 1);
    // пътища за Cl⁻ (по един на всяка лента 3 + отклонения) и за H₂O (към карбоанхидразата)
    for (let k = 0; k < NCl; k++) { const b = B3[k % 4], j = (R() - 0.5) * 0.3; plPut(plc, k, 0, b.x + lobe(b.x) * 1.2 + j, b.y + 1.6, ZP); plPut(plc, k, 1, b.x + b.n.x * 0.45, b.y + b.n.y * 0.45, ZP); plPut(plc, k, 2, b.x - b.n.x * 0.35, b.y - b.n.y * 0.35, ZP); plPut(plc, k, 3, b.x * 0.82 + j, (b.y - 0.6) * 0.5, ZP); plFin(plc, k, 4); }
    for (let k = 0; k < NW; k++) { const c = CA[k % 4], a = R() * 6.283; plPut(plw, k, 0, c[0] + Math.cos(a) * 0.8, clamp(c[1] + Math.sin(a) * 0.6, -hEF(c[0]) + 0.2, hEF(c[0]) - 0.2), ZP); plPut(plw, k, 1, c[0], c[1], ZP); plFin(plw, k, 2); sW[k] = R(); }
    const st = { key: "", dir: 1, n: 0, fr: [70, 23, 7] };
    const layout = (n, fH, fC) => {   // типове по дял: HCO₃⁻ / карбамино / разтворен
      for (let k = 0; k < NP; k++) {
        const f = (k + 0.5) / Math.max(1, n), t0 = f < fH / 100 ? 0 : f < (fH + fC) / 100 ? 1 : 2, side = k % 2 ? 1 : -1; ty[k] = t0;
        const x0 = side * (0.8 + 2.6 * R()), z = ZP + (R() - 0.5) * 0.1; let j = 0; const P = (x, y, spc) => { plPut(pl, k, j, x, y, z); sp[k * MX + j] = spc; j++; };
        if (t0 === 2) { P(x0 - 4, RC + 1.4, 0); P(x0 - 3.2, RC - 0.4, 0); P(x0, 3.0 + 0.5 * R(), 0); P(x0 + 4, 2.6 + 0.8 * R(), 0); P(x0 + 8, 2.8, 0); }
        else {
          const xm = side * (1.9 + 1.4 * R()), ym = hEF(xm);
          P(x0, RC + 1.4, 0); P(x0 + (R() - 0.5), RC - 0.5, 0); P(xm, ym + 0.15, 0); P(xm * 0.97, ym - 0.35, 0);
          if (t0 === 0) { const c = CA[(side > 0 ? 2 : 0) + (k % 4 < 2 ? 0 : 1)], b = B3[(side > 0 ? 2 : 0) + (R() < 0.5 ? 0 : 1)];
            P(c[0] + (R() - 0.5) * 0.15, c[1] + (R() - 0.5) * 0.15, 1); P(b.x - b.n.x * 0.35, b.y - b.n.y * 0.35, 1); P(b.x + b.n.x * 0.45, b.y + b.n.y * 0.45, 1); P(b.x + side * 1.6, b.y + 1.4, 1); P(b.x + side * 4.5, 3.4, 1); }
          else { const h = hbP[(k * 7) % NH]; P(h[0], h[1], 0); }
        }
        // вид на отсечката q = вида на началната ѝ точка: 0 CO₂, 1 HCO₃⁻ (от карбоанхидразата нататък)
        plFin(pl, k, j); s[k] = R();
      }
    };
    const spawnCl = (b, dir) => { for (let a = 0; a < NCl; a++) { const k = (iCl + a) % NCl; if (sCl[k] < 0 && k % 4 === b) { sCl[k] = dir > 0 ? 0 : 1; dCl[k] = dir; iCl = (k + 1) % NCl; return; } } };
    const b3of = k => { const o = (k * MX + 6) * 3, x = pl.P[o]; let bi = 0, bd = 1e9; B3.forEach((b, i) => { const d = Math.abs(b.x - x); if (d < bd) { bd = d; bi = i; } }); return bi; };
    return { g, st,
      upd(ctx, S, dt, t) {
        const Pv = num(S.PvCO2, 46), n = Math.round(NP * clamp(Pv / 46 * 0.75, 0.3, 1)), fH = num(S.fHCO3, 70), fC = num(S.fCarb, 23), key = n + "|" + fH + "|" + fC;
        if (key !== st.key) { st.key = key; st.n = n; layout(n, fH, fC); }
        const cyc = (t - (ctx.tE || 0)) % 12, dir = cyc < 7 ? 1 : -1; st.dir = dir;
        const v = 1.5, p = ctx._a, cnt = [0, 0, 0, 0];
        for (let k = 0; k < n; k++) {
          const j0 = plAt(pl, k, s[k], p); s[k] += dir * v * dt / pl.len[k];
          if (s[k] > 1 || s[k] < 0) { s[k] = dir > 0 ? 0 : 1; continue; }
          const j = plAt(pl, k, s[k], p);
          if (ty[k] === 0 && ((dir > 0 && j0 < 6 && j >= 6) || (dir < 0 && j0 >= 6 && j < 6))) spawnCl(b3of(k), dir);   // 1 HCO₃⁻ ↔ 1 Cl⁻ (лента 3)
          const spc = sp[k * MX + j], e = sm(Math.min(s[k], 1 - s[k]) * 12) * (ty[k] === 1 && s[k] > 0.9 ? 0.7 : 1);
          putMol(ctx, ims[spc], cnt[spc]++, p, k, t, ax, e);
        }
        for (let k = 0; k < NCl; k++) { if (sCl[k] < 0) continue; sCl[k] += dCl[k] * 1.4 * dt / plc.len[k]; if (sCl[k] > 1 || sCl[k] < 0) { sCl[k] = -1; continue; } plAt(plc, k, sCl[k], p); putMol(ctx, ims[2], cnt[2]++, p, k + 10, t, ax, sm(Math.min(sCl[k], 1 - sCl[k]) * 8)); }
        for (let k = 0; k < NW; k++) { sW[k] += dir * 0.35 * dt; if (sW[k] > 1) sW[k] -= 1; if (sW[k] < 0) sW[k] += 1; plAt(plw, k, sW[k], p); putMol(ctx, ims[3], cnt[3]++, p, k + 30, t, ax, sm(Math.min(sW[k], 1 - sW[k]) * 5) * 0.9); }
        ims.forEach((im, q) => { im.count = cnt[q]; im.instanceMatrix.needsUpdate = true; });
      },
      lab(ctx) {
        mLab(ctx, TT(TX.ca), g, CA[2][0] + 0.2, CA[2][1] - 0.55, 0.3); mLab(ctx, TT(TX.band3), g, B3[3].x + 0.3, B3[3].y + 0.75, 0.3);
        mLab(ctx, TT(st.dir > 0 ? TX.fromTis : TX.toAlv), g, -1.2, RC + 1.3, 0.3); mLab(ctx, TT(TX.plasma), g, -5.6, 2.2, 0.3);
        mLab(ctx, TT(TX.cyto), g, -2.6, -1.6, 0.3);
      }
    };
  }

  // ================= 7 · Доставка към тъканите (µm): системен капиляр между мускулни влакна =================
  function sTis(ctx) {
    const T = ctx.T, g = new T.Group(), low = ctx.low, R = RNG(71), Ln = 60, RC = 4, TW = 0.5, RF = 16, ZC = 0.4, ZF = -2.2;
    mBack(ctx, g, C.back, 400);
    const mIn = pMat(ctx, C.endo, { pat: 1, ps: 0.12, c2: C.nuc, k: 0.45, ns: 0.3, na: 0.2, bump: 0.2, side: T.BackSide, ro: 0.4, cc: 0.6 }), mOut = pMat(ctx, C.endo, { ns: 0.3, na: 0.25, bump: 0.2 });
    g.add(halfTube(ctx, RC, TW, Ln + 6, mIn, mOut, low ? 28 : 44));
    // мускулни влакна над и под капиляра (срез при z = ZC с капачка: миофибрили, набраздяване 2,5 µm)
    const clip = [new T.Plane(new T.Vector3(0, 0, -1), ZC)];
    const fibM = pMat(ctx, C.mus, { pat: 4, ps: 0.4, ns: 0.15, na: 0.25, bump: 0.3, cc: 0.45, sss: 0.08, clip, side: T.DoubleSide }), capM = pMat(ctx, C.mus, { pat: 4, ps: 0.4, ns: 0.6, na: 0.35, bump: 0.25, cc: 0.3, sss: 0.08 });
    const yF = RC + TW + 1.4 + RF, ch = 2 * Math.sqrt(RF * RF - (ZC - ZF) * (ZC - ZF));
    const mito = [], NM = low ? 40 : 70;
    [1, -1].forEach(sg => {
      const fg = new T.CylinderGeometry(RF, RF, Ln + 30, low ? 40 : 64, 4, true); fg.rotateZ(Math.PI / 2); const f = new T.Mesh(fg, fibM); f.position.set(0, sg * yF, ZF); g.add(f);
      const cp = new T.Mesh(new T.PlaneGeometry(Ln + 30, ch, 40, 10), capM); cp.position.set(0, sg * yF, ZC + 0.01); g.add(cp);
    });
    const mitM = pMat(ctx, C.mito, { ns: 2, na: 0.3, bump: 0.35, ro: 0.45, cc: 0.4, crumple: 0.15, cf: 4 }), mi = new T.InstancedMesh(new T.SphereGeometry(1, 14, 10), mitM, NM);
    for (let k = 0; k < NM; k++) { const sg = k % 2 ? 1 : -1, x = -Ln / 2 - 10 + Math.round(R() * (Ln + 20) / 2.5) * 2.5 + 1.25, d = 1.2 + Math.pow(R(), 1.6) * 12, y = sg * (yF - RF + d);
      mito.push([x, y]); ctx._m.compose(ctx._a.set(x, y, ZC + 0.05), ctx._q.setFromAxisAngle(ctx.Z, (R() - 0.5) * 0.3), ctx._s.set(0.75 + 0.4 * R(), 0.32, 0.3)); mi.setMatrixAt(k, ctx._m); }
    g.add(mi);
    const back = new T.Mesh(rbox(T, Ln + 40, 14, 6, 1.5, 16, 6, 2), pMat(ctx, C.endo, { pat: 4, ps: 0.2, ns: 0.2, na: 0.3, bump: 0.2 })); back.position.set(0, 0, -RC - TW - 3.2); g.add(back);
    // еритроцити
    const NR = 14, rb = mInst(ctx, rbcGeo(T, 7.5, low ? 24 : 40), rbcMat(ctx, "#ffffff"), NR, g, ctx.cOx);
    const xs = new Float32Array(NR);
    // O₂ → митохондриите (пътят се пише при всяко ново излъчване)
    const NO = low ? 36 : 56, o2 = molMesh(ctx, "o2", C.o2f, NO, 0.6, g), po = PL(NO, 5), so = new Float32Array(NO).fill(2), wt = new Float32Array(NO), ax = randAxes(R, NO);
    for (let k = 0; k < NO; k++) wt[k] = R();
    const st = { ph: 0, n: 0 };
    const spawn = (k, x0) => { const sg = R() < 0.5 ? 1 : -1, z = (R() - 0.5) * 2; let best = 0, bd = 1e9; for (let a = 0; a < 6; a++) { const q = Math.floor(R() * NM); if ((q % 2 ? 1 : -1) !== sg) continue; const d = Math.abs(mito[q][0] - x0); if (d < bd) { bd = d; best = q; } }
      const m = mito[best]; plPut(po, k, 0, x0, sg * 1.5, z * 0.5); plPut(po, k, 1, x0 + (R() - 0.5) * 2, sg * (RC + TW * 0.5), clamp(z, -1, 0.6)); plPut(po, k, 2, x0 + (m[0] - x0) * 0.3, sg * (RC + TW + 0.8), ZC * 0.6); plPut(po, k, 3, m[0] + (R() - 0.5), sg * (yF - RF + 0.4), ZC + 0.25); plPut(po, k, 4, m[0], m[1], ZC + 0.3); plFin(po, k, 5); so[k] = 0; };
    return { g, st,
      upd(ctx, S, dt, t) {
        const tt = Math.max(0.05, num(S.tt, 0.75)), spc = 10.5 * 15 / clamp(num(S.Hb, 15), 4, 22), per = Ln + 12, vR = Ln / (tt * SLOW * 1.6), c = ctx.tc, p = ctx._a;
        const Pa = num(S.PaO2, 95), Pv = num(S.PvO2, 40);
        st.ph = (st.ph + vR * dt) % (spc * 1000); const n = Math.min(NR, Math.ceil(per / spc));
        let m = 0; for (let k = 0; k < n; k++) { const x = -Ln / 2 - 6 + ((st.ph + k * spc) % (n * spc)); if (x > Ln / 2 + 6) continue; const fr = clamp((x + Ln / 2) / Ln, 0, 1);
          ctx._q.setFromAxisAngle(ctx.Z, Math.PI / 2 + 0.1 * Math.sin(t * 0.9 + k * 1.7)); ctx._q2.setFromAxisAngle(ctx.X, 0.25 * Math.sin(k * 2.3)); ctx._q.multiply(ctx._q2);
          const e = sm((Math.min(x + Ln / 2 + 6, Ln / 2 + 6 - x)) / 4); ctx._s.set(e, e, e); ctx._m.compose(p.set(x, 0.3 * Math.sin(k * 1.3), 0), ctx._q, ctx._s); rb.setMatrixAt(m, ctx._m);
          oxCol(ctx, oxF(Pa + (Pv - Pa) * (1 - Math.pow(1 - fr, 1.7))), c); rb.setColorAt(m, c); xs[m] = x; m++; }
        rb.count = m; rb.instanceMatrix.needsUpdate = true; rb.instanceColor.needsUpdate = true; st.n = m;
        // O₂: брой ∝ екстракцията; излиза повече в артериалния край
        const ext = num(S.ext, 25), nO = Math.round(NO * clamp(ext / 55, 0.08, 1));
        let q = 0; for (let k = 0; k < nO; k++) {
          if (so[k] > 1) { wt[k] -= dt; if (wt[k] > 0 || !m) continue; let a = xs[Math.floor(R() * m)]; const b = xs[Math.floor(R() * m)]; if (b < a) a = b; if (a < -Ln / 2 || a > Ln / 2) { wt[k] = 0.1; continue; } spawn(k, a); }
          so[k] += 4 * dt / po.len[k]; if (so[k] >= 1) { so[k] = 2; wt[k] = 0.1 + 0.4 * R(); continue; }
          plAt(po, k, so[k], p); putMol(ctx, o2, q++, p, k, t, ax, sm(so[k] * 10) * (1 - sm((so[k] - 0.85) / 0.15) * 0.8)); }
        o2.count = q; o2.instanceMatrix.needsUpdate = true;
      },
      lab(ctx, S) {
        mLab(ctx, TT(TX.artEnd) + " PaO₂ " + fx(num(S.PaO2, 95), 0), g, -Ln / 2 + 6, -RC - 2.6, 1);
        mLab(ctx, TT(TX.venEnd) + " SvO₂ " + fx(num(S.SvO2, 75), 0) + " %", g, Ln / 2 - 6, -RC - 2.6, 1);
        { let b = 1, bd = 1e9; for (let q = 1; q < mito.length; q += 2) { const d = Math.abs(mito[q][0] - 8) + Math.abs(mito[q][1] - (yF - RF + 3)); if (d < bd) { bd = d; b = q; } } mLab(ctx, TT(TX.mito), g, mito[b][0], mito[b][1], ZC + 0.6); } mLab(ctx, TT(TX.mus), g, -Ln / 4, yF - RF + 9, ZC + 0.2);
      }
    };
  }
  // ---- етап 6: вложка с три алвеоли една до друга (мъртво пространство · норма · шънт), закрепена към камерата ----
  const IW = 1.2, IPW = 3.75, IPH = 1.78, IPY = -1.0, NAI = 36, NRI = 7;
  function vcol(ctx, P, out) { return out.copy(ctx.cVv).lerp(ctx.cOx, clamp((P - 40) / 60, 0, 1)); }   // само визуално: PO₂ 40 → 100 mmHg
  function bloodMat(ctx) {   // еритроцити с лек emissive акцент ∝ червеното (оксигенираните „светят“, венозните — не)
    const m = rbcMat(ctx, "#ffffff"), f0 = m.onBeforeCompile, k0 = m.customProgramCacheKey;
    m.onBeforeCompile = (sh, r) => { if (f0) f0.call(m, sh, r); sh.fragmentShader = sh.fragmentShader.replace("#include <emissivemap_fragment>", "#include <emissivemap_fragment>\n#ifdef USE_COLOR\ntotalEmissiveRadiance+=vColor*.55*smoothstep(.06,.4,vColor.r-vColor.b);\n#endif"); };
    m.customProgramCacheKey = () => (k0 ? k0.call(m) : "") + "gxEm"; return m;
  }
  function buildInset(ctx) {
    const T = ctx.T, G = ctx.G, low = ctx.low, R = RNG(61), g = new T.Group(); g.visible = false;
    if (!G.cam.parent) G.scene.add(G.cam); G.cam.add(g);
    const sh = new T.Shape(), r = 0.14, x0 = -IPW / 2, y0 = IPY, w = IPW, h = IPH;
    sh.moveTo(x0 + r, y0); sh.lineTo(x0 + w - r, y0); sh.quadraticCurveTo(x0 + w, y0, x0 + w, y0 + r); sh.lineTo(x0 + w, y0 + h - r); sh.quadraticCurveTo(x0 + w, y0 + h, x0 + w - r, y0 + h);
    sh.lineTo(x0 + r, y0 + h); sh.quadraticCurveTo(x0, y0 + h, x0, y0 + h - r); sh.lineTo(x0, y0 + r); sh.quadraticCurveTo(x0, y0, x0 + r, y0);
    const plate = new T.Mesh(new T.ShapeGeometry(sh, 6), new T.MeshBasicMaterial({ color: lin(T, C.plate), transparent: true, opacity: 0.9, depthWrite: false, fog: false })); plate.position.z = -0.6; plate.renderOrder = 9; g.add(plate);
    const bl = new T.LineLoop(new T.BufferGeometry().setFromPoints(sh.getPoints(6)), new T.LineBasicMaterial({ color: lin(T, C.plateL), transparent: true, opacity: 0.8, fog: false })); bl.position.z = -0.59; bl.renderOrder = 9; g.add(bl);
    const xs = [-IW, 0, IW], yc = 0.12;
    const mCup = pMat(ctx, C.alvI, { pat: 1, ps: 9, c2: C.ep2b, k: 0.35, ns: 8, na: 0.25, bump: 0.25, ro: 0.5, cc: 0.4, sss: 0.2, side: T.DoubleSide });
    const cupG = new T.SphereGeometry(0.4, low ? 22 : 32, low ? 14 : 20, Math.PI, Math.PI), rimG = new T.TorusGeometry(0.4, 0.028, 8, low ? 36 : 56);
    xs.forEach(x => { const c = new T.Mesh(cupG, mCup); c.position.set(x, yc, 0); g.add(c); const rm = new T.Mesh(rimG, mCup); rm.position.set(x, yc, 0); g.add(rm); });
    // шънт: алвеолата е колабирала/запълнена (консолидация) — няма въздух
    const fill = new T.Mesh(new T.SphereGeometry(0.37, low ? 20 : 28, low ? 14 : 18), pMat(ctx, C.cons, { ns: 9, na: 0.35, bump: 0.35, ro: 0.72, cc: 0.12, crumple: 0.05, cf: 9 }));
    fill.position.set(IW, yc, -0.03); fill.scale.set(1, 0.97, 0.72); g.add(fill);
    // капиляри под алвеолите (при мъртвото пространство — спаднал, без кръв)
    const cp = [[-0.6, -0.02], [-0.5, -0.3], [-0.28, -0.5], [0, -0.56], [0.28, -0.5], [0.5, -0.3], [0.6, -0.02]];
    const mV = pMat(ctx, C.vein, { ns: 8, na: 0.2, bump: 0.15, ro: 0.4, cc: 0.5, tr: 1, op: 0.26 });
    const pa = xs.map((x, j) => { const pts = cp.map(([a, b]) => new T.Vector3(x + a, yc + b, 0.1)), crv = new T.CatmullRomCurve3(pts); const tb = new T.Mesh(new T.TubeGeometry(crv, 40, j === 0 ? 0.024 : 0.078, 10, false), mV); tb.renderOrder = 10; g.add(tb); return spaced(T, pts, 0.02); });
    const rb = mInst(ctx, rbcGeo(T, 0.17, low ? 12 : 16), ctx.bMat || (ctx.bMat = bloodMat(ctx)), 2 * NRI, g, ctx.cVv);
    const om = new T.MeshPhysicalMaterial({ color: 0xffffff, roughness: 0.5, metalness: 0, clearcoat: ctx.real && !low ? 0.25 : 0, envMapIntensity: ctx.real ? 0.35 : 0.15 });
    const o2 = mInst(ctx, molGeo(T, "o2", 0.055, low ? 8 : 10), om, 2 * NAI, g, ctx.cO2);
    const B = new Float32Array(2 * NAI * 3), Ph = new Float32Array(2 * NAI * 3);
    for (let k = 0; k < 2 * NAI; k++) { let x, y, z; do { x = (R() - 0.5) * 0.64; y = (R() - 0.5) * 0.64; z = -R() * 0.32 + 0.05; } while (x * x + y * y + z * z > 0.3 * 0.3);
      B[3 * k] = x + xs[k < NAI ? 0 : 1]; B[3 * k + 1] = y + yc; B[3 * k + 2] = z; Ph[3 * k] = R() * 6.28; Ph[3 * k + 1] = R() * 6.28; Ph[3 * k + 2] = R(); }
    ctx.ins = { g, pa, rb, o2, B, Ph, xs, yc, f: SP(0), t: 0 };
  }
  function insetUpd(ctx, S, dt, on) {
    if (!ctx.ins) { if (!on) return; buildInset(ctx); }
    const I = ctx.ins, G = ctx.G, cam = G.cam, f = spr(I.f, on ? 1 : 0, 5, dt); I.g.visible = f > 0.02; if (!I.g.visible) return;
    const asp = cam.aspect || 1, d = 10, Hv = 2 * d * Math.tan(cam.fov * Math.PI / 360), Wv = Hv * asp, wide = asp > 1.25;
    let s, cx, cy;
    if (wide) { s = Math.min(0.4 * Wv / IPW, 0.46 * Hv / IPH); cx = Wv / 2 - 0.025 * Wv - IPW / 2 * s; cy = -0.04 * Hv - (IPY + IPH / 2) * s; }
    else { s = Math.min(0.94 * Wv / IPW, 0.34 * Hv / IPH); cx = 0; cy = -Hv / 2 + 0.17 * Hv - IPY * s; }
    I.g.position.set(cx, cy, -d); I.g.scale.setScalar(s * (0.85 + 0.15 * f)); I.wide = wide; I.top = (cy + (IPY + IPH) * s) / Hv + 0.5; I.left = (cx - IPW / 2 * s) / Wv + 0.5;
    I.t += dt;
    const Pv = num(S.PvO2, 40), PA = num(S.PAO2, 101), PI = num(S.PIO2, 150), c = ctx.tc, p = ctx._a, v = 0.2 * clamp(num(S.CO, 5) / 5, 0.6, 2.5);
    // еритроцити: в нормалната алвеола почервеняват за първата ≈1/3 от пътя; в шънта остават венозни
    let n = 0; for (let j = 1; j <= 2; j++) for (let k = 0; k < NRI; k++) { const u = (I.t * v + k / NRI) % 1, e = sm(Math.min(u, 1 - u) * 12);
      pathAt(I.pa[j], u, p); ctx._v.set(0.3, 1, 0.2).normalize(); ctx._q.setFromAxisAngle(ctx._v, k * 1.7 + I.t * 1.2); ctx._s.set(e, e, e); ctx._m.compose(p, ctx._q, ctx._s); I.rb.setMatrixAt(n, ctx._m);
      vcol(ctx, j === 1 ? Pv + (Math.max(PA, Pv) - Pv) * sm(u / 0.35) : Pv, c); I.rb.setColorAt(n, c); n++; }
    I.rb.count = n; I.rb.instanceMatrix.needsUpdate = true; I.rb.instanceColor.needsUpdate = true;
    // O₂ в алвеолите: брой ∝ PO₂ (мъртво пространство = PIO₂, норма = PAO₂), по-светли при висок PO₂; в шънта няма въздух
    n = 0; const B = I.B, Ph = I.Ph, t = I.t;
    for (let cI = 0; cI < 2; cI++) { const P = cI ? PA : PI, nv = Math.round(NAI * clamp(Math.pow(P / 680, 0.75), 0.06, 1)); c.copy(ctx.cO2).lerp(ctx.cO2h, 0.6 * clamp((P - 120) / 450, 0, 1));
      for (let k = 0; k < nv; k++) { const q = cI * NAI + k, o = 3 * q; let x = B[o] + 0.035 * Math.sin(t * 1.3 + Ph[o]), y = B[o + 1] + 0.035 * Math.sin(t * 1.1 + Ph[o + 1]), z = B[o + 2], e = 1;
        if (cI === 1 && k % 4 === 0) { const u = (t * 0.3 + Ph[o + 2]) % 1, w = sm((u - 0.55) / 0.45); x += (I.xs[1] + (B[o] - I.xs[1]) * 0.4 - x) * w; y += (I.yc - 0.5 - y) * w; z += (0.1 - z) * w; e = 1 - sm((u - 0.85) / 0.15); }
        ctx._v.set(Ph[o], Ph[o + 1], 1).normalize(); ctx._q.setFromAxisAngle(ctx._v, t * 1.5 + Ph[o]); ctx._s.set(e, e, e); ctx._m.compose(p.set(x, y, z), ctx._q, ctx._s); I.o2.setMatrixAt(n, ctx._m); I.o2.setColorAt(n, c); n++; } }
    I.o2.count = n; I.o2.instanceMatrix.needsUpdate = true; I.o2.instanceColor.needsUpdate = true;
  }
  function insetLab(ctx, S) {
    const I = ctx.ins; if (!I || !I.g.visible || I.f.x < 0.6) return; I.g.updateMatrixWorld(true);
    mLab(ctx, TT(TX.dead) + " · " + fx(num(S.PIO2, 150), 0), I.g, I.xs[0], IPY + IPH - 0.12, 0.1);
    mLab(ctx, TT(TX.norm) + " · " + fx(num(S.PAO2, 101), 0), I.g, I.xs[1], IPY + IPH - 0.12, 0.1);
    mLab(ctx, TT(TX.shunt) + " · " + fx(num(S.PvO2, 40), 0), I.g, I.xs[2], IPY + IPH - 0.12, 0.1);
  }
  const MB = [null, sMem, sCap, sHb, sCO2, sTis];

  // ================= КАДЪР =================
  function label(ctx, txt, pos) { if (ctx.nl >= ctx.maxL) return; const L0 = ctx.labP[ctx.nl++]; L0[0] = txt; L0[1].copy(pos); ctx.labOut.push(L0); }
  const mLab = (ctx, txt, obj, x, y, z) => label(ctx, txt, obj.localToWorld(ctx._d.set(x, y, z)));
  function sceneOf(ctx, k) {
    let m = ctx.sc[k]; if (m) return m;
    m = MB[k](ctx); ctx.sc[k] = m; m.g.visible = false; ctx.G.scene.add(m.g); return m;
  }
  function swapTo(ctx, i) {
    const k = SCN[i]; sceneOf(ctx, k); ctx.cur = i;
    Object.keys(ctx.sc).forEach(q => { ctx.sc[q].g.visible = +q === k; });
    if (ctx.msg) ctx.msg.style.display = k === 0 ? "flex" : "none";
    // следващата сцена се строи предварително, докато този етап тече
    clearTimeout(ctx.preT); const nk = SCN[(i + 1) % SCN.length]; if (!ctx.sc[nk]) ctx.preT = setTimeout(() => { if (!ctx.dead) try { sceneOf(ctx, nk); } catch (e) { console.warn("gasx-3d prebuild", e); } }, 1800);
  }
  function cvOp(ctx, o) { if (ctx.cvO === o) return; ctx.cvO = o; ctx.G.cv.style.opacity = o >= 1 ? "" : o.toFixed(3); }
  function update(ctx, i, u, dt, tAbs) {
    const S = ctx.S = ctx.get() || {}; dt = Math.min(0.05, Math.max(0, dt)); ctx.fr++; ctx.tS += dt;
    if (i !== ctx.si) { ctx.si = i; ctx.sw = { t0: now(), t1: 0 }; ctx.tE = ctx.tS; legend(ctx, i); }
    // преливане при смяна на сцената (≈0,2 s навън, ≈0,45 s навътре)
    const sw = ctx.sw;
    if (sw) {
      const k = SCN[i], same = ctx.cur >= 0 && SCN[ctx.cur] === k;
      if (ctx.cur !== i && (same || ctx.cur < 0 || now() - sw.t0 >= 0.2)) { swapTo(ctx, i); sw.t1 = now() - (same ? 1 : 0); }
      if (ctx.cur !== i) cvOp(ctx, 1 - clamp((now() - sw.t0) / 0.2, 0, 1));
      else { const t2 = now() - sw.t1; cvOp(ctx, clamp(t2 / 0.45, 0, 1)); if (t2 > 0.45) ctx.sw = null; }
    }
    const pk = S.p && S.p.pre != null ? String(S.p.pre) : ""; if (pk !== ctx.preL) { if (ctx.preL != null && ctx.chip) ctx.chip.t = 6; ctx.preL = pk; }
    const cur = ctx.cur >= 0 ? ctx.sc[SCN[ctx.cur]] : null;
    { const k = ctx.cur >= 0 ? SCN[ctx.cur] : 0, ex = k === 0 ? 0.92 : k === 3 ? 0.85 : k === 1 ? 0.5 : 0.66; if (ctx.G.ren.toneMappingExposure !== ex) ctx.G.ren.toneMappingExposure = ex;
      const fg = k === 1 ? ctx.fog2 || null : null; if (ctx.G.scene.fog !== fg) ctx.G.scene.fog = fg; }
    if (ctx.ins && (ctx.cur < 0 || SCN[ctx.cur] !== 0)) { ctx.ins.g.visible = false; ctx.ins.f.x = 0; ctx.ins.f.v = 0; }   // вложката е само в макро (етап 6)
    if (cur) cur.upd(ctx, S, dt, ctx.tS, ctx.cur);
    if (ctx.credit) { const k = SCN[i], on = k === 0 || k === 3, nar = ctx.G.cv.clientWidth < 520, key = k + "|" + nar + "|" + (window.PHYS_LANG || "");
      if (ctx.crK !== key) { ctx.crK = key; ctx.credit.style.display = on ? "" : "none"; ctx.credit.textContent = TT(k === 3 ? TX.creditHb : TX.credit); if (nar) { ctx.credit.style.setProperty("top", "48px", "important"); ctx.credit.style.setProperty("bottom", "auto", "important"); ctx.credit.style.setProperty("max-width", "60%", "important"); } } }   // на телефон — горе вдясно, за да не застъпва HUD
    hudUpd(ctx, S, i); chipUpd(ctx, S, i, dt);
    ctx.labOut.length = 0; ctx.nl = 0; ctx.maxL = ctx.G.cv.clientWidth < 520 ? 4 : 6;
    if (cur && ctx.cur === i && (ctx.cvO == null || ctx.cvO > 0.6)) cur.lab(ctx, S, i);
  }
  function legend(ctx, i) {
    const el = ctx.G.cv.closest(".stage-card"), lg = el && el.querySelector(".legend"); if (!lg) return;
    lg.innerHTML = `<div style="flex-basis:100%;width:100%;margin-bottom:4px;font-size:14px;line-height:1.4;color:var(--ink)">${TT(MZD[i])}</div>` + LEGS[i].map(k => LR[k]).slice(0, 7).map(([c, l, sh]) => `<span><i class="${sh || "dot"}" style="background:${c}"></i>${TT(l)}</span>`).join("");
  }
  function stats(ctx, i) {
    const S = ctx.S, f0 = v => fx(num(v, 0), 0), mm = " mmHg";
    if (i === 0) return [[TT(TX.sPdry), f0(num(S.fio2, 21) / 100 * num(S.Patm, 760)) + mm], [TT(TX.sPIO2), f0(S.PIO2) + mm], [TT(TX.sPAO2), f0(S.PAO2) + mm], [TT(TX.sPACO2), f0(S.PACO2) + mm], [TT(TX.sPatm), f0(S.Patm) + mm]];
    if (i === 1) return [[TT(TX.sGO2), f0(num(S.PAO2, 0) - num(S.PvO2, 0)) + mm], [TT(TX.sGCO2), f0(num(S.PvCO2, 0) - num(S.PACO2, 0)) + mm], [TT(TX.sD), f0(S.D) + " %"], [TT(TX.sPAO2), f0(S.PAO2) + mm]];
    if (i === 2) return [[TT(TX.sTt), fx(num(S.tt, 0), 2) + " s"], [TT(TX.sTeq), fx(num(S.tEq, 0), 2) + " s"], [TT(TX.sPv), f0(S.PvO2) + mm], [TT(TX.sPend), f0(S.Pend) + mm], [TT(TX.sPAO2), f0(S.PAO2) + mm]];
    if (i === 3) return [[TT(TX.sSa), f0(S.SaO2) + " %"], [TT(TX.sSv), f0(S.SvO2) + " %"], [TT(TX.sP50), fx(num(S.p50, 26.8), 1) + mm], [TT(TX.sCa), f0(S.CaO2) + " mL/L"], [TT(TX.sCO), f0(S.co) + " %"]];
    if (i === 4) return [[TT(TX.sHCO3), f0(S.fHCO3) + " %"], [TT(TX.sCarb), f0(S.fCarb) + " %"], [TT(TX.sDis), f0(S.fDis) + " %"], [TT(TX.sPCO2), f0(S.PvCO2) + " → " + f0(S.PaCO2) + mm]];
    if (i === 5) return [[TT(TX.sApex), f0(S.apexO2) + mm], [TT(TX.sBase), f0(S.baseO2) + mm], [TT(TX.sSh), f0(S.sh) + " %"], [TT(TX.sPa), f0(S.PaO2) + mm], [TT(TX.sAaG), f0(S.AaG) + mm]];
    return [[TT(TX.sDO2), f0(S.DO2) + " mL/min"], [TT(TX.sVO2), f0(S.VO2) + " mL/min"], [TT(TX.sExt), f0(S.ext) + " %"], [TT(TX.sSv), f0(S.SvO2) + " %"], [TT(TX.sHb), fx(num(S.Hb, 15), 1) + " g/dL"]];
  }
  // ---------- HUD (долу вляво): ключовото съотношение на етапа; на етап 3 — профилът PO₂(t) по капиляра ----------
  function buildHud(ctx) {
    const w = ctx.G.cv.parentNode, d = document.createElement("div");
    d.style.cssText = "position:absolute;left:10px;bottom:10px;z-index:2;pointer-events:none;font-size:12.5px;font-weight:600;background:color-mix(in srgb,var(--panel) 88%,transparent);border:1px solid var(--line);border-radius:10px;padding:6px 9px;max-width:min(340px,64%);font-variant-numeric:tabular-nums";
    d.innerHTML = `<div data-k="t"></div><div data-k="s" style="font-weight:500;color:var(--muted);margin-top:2px"></div><canvas data-k="c" style="display:none;margin-top:4px"></canvas>`;
    w.appendChild(d); ctx.hud = { d, t: d.querySelector("[data-k=t]"), s: d.querySelector("[data-k=s]"), c: d.querySelector("[data-k=c]"), key: "", ck: "" };
  }
  function hudUpd(ctx, S, i) {
    const H = ctx.hud; if (!H || ctx.fr % 6) return;
    const nar = ctx.G.cv.clientWidth < 520, f0 = v => fx(num(v, 0), 0); let a = "", b = "";
    if (i === 0) { a = "PO₂ " + f0(num(S.fio2, 21) / 100 * num(S.Patm, 760)) + " → " + f0(S.PIO2) + " → " + f0(S.PAO2) + " mmHg"; b = TT(TX.hAir); }
    else if (i === 1) { a = "ΔPO₂ " + f0(num(S.PAO2, 0) - num(S.PvO2, 0)) + " · ΔPCO₂ " + f0(num(S.PvCO2, 0) - num(S.PACO2, 0)) + " mmHg"; b = "D " + f0(S.D) + " % · " + TT(TX.hMem) + " ∝ 1/D"; }
    else if (i === 2) { a = "tt " + fx(num(S.tt, 0.75), 2) + " s · tEq " + fx(num(S.tEq, 0.25), 2) + " s"; b = "Pend " + f0(S.Pend) + " / PAO₂ " + f0(S.PAO2) + " mmHg"; }
    else if (i === 3) { const m = ctx.sc[3], st = m && m.st, lung = !st || st.phase === 0; a = TT(lung ? TX.hLung : TX.hTis) + ": PO₂ " + f0(lung ? S.PaO2 : S.PvO2) + " → " + f0(lung ? S.SaO2 : S.SvO2) + " %"; b = (st ? st.nO : 0) + " O₂" + (st && st.nCO ? " + " + st.nCO + " CO" : "") + " · " + TT(st && st.rot > 0.13 ? TX.hR : TX.hT) + " · P50 " + fx(num(S.p50, 26.8), 1); }
    else if (i === 4) { const m = ctx.sc[4], st = m && m.st; a = TT(!st || st.dir > 0 ? TX.h5T : TX.h5L); b = "HCO₃⁻ " + f0(S.fHCO3) + " % · Hb-CO₂ " + f0(S.fCarb) + " % · CO₂ " + f0(S.fDis) + " %"; }
    else if (i === 5) { a = "PO₂ " + TT(TX.apex) + " " + f0(S.apexO2) + " · " + TT(TX.base) + " " + f0(S.baseO2) + " mmHg"; b = TT(TX.hShunt) + " " + f0(S.sh) + " % → PaO₂ " + f0(S.PaO2) + " mmHg"; }
    else { a = "DO₂ " + f0(S.DO2) + " · VO₂ " + f0(S.VO2) + " mL/min"; b = TT(TX.hExt) + " " + f0(S.ext) + " % · SvO₂ " + f0(S.SvO2) + " %"; }
    const k = a + "|" + b + "|" + nar; if (k !== H.key) { H.key = k; H.t.textContent = a; H.s.textContent = b; H.d.style.fontSize = nar ? "11.5px" : "12.5px"; H.d.style.bottom = nar ? "8px" : "10px"; }
    const showC = i === 2; if (H.cOn !== showC) { H.cOn = showC; H.c.style.display = showC ? "block" : "none"; H.ck = ""; }
    if (showC) chart(ctx, S, nar);
  }
  function chart(ctx, S, nar) {
    const H = ctx.hud, cv = H.c, w = nar ? 170 : 220, h = nar ? 62 : 78, pr = S.prof, tt = num(S.tt, 0.75), PA = num(S.PAO2, 101), tEq = num(S.tEq, 0.25);
    const key = w + "|" + fx(tt, 3) + fx(PA, 1) + fx(tEq, 3) + fx(num(S.Pend, 0), 1) + (pr ? pr.length : 0); if (key === H.ck) return; H.ck = key;
    const dpr = Math.min(2, window.devicePixelRatio || 1); cv.width = w * dpr; cv.height = h * dpr; cv.style.width = w + "px"; cv.style.height = h + "px";
    const c = cv.getContext("2d"), css = v => getComputedStyle(document.documentElement).getPropertyValue(v).trim() || "#888"; c.setTransform(dpr, 0, 0, dpr, 0, 0); c.clearRect(0, 0, w, h);
    const x0 = 26, y0 = h - 13, x1 = w - 4, y1 = 4, Pm = Math.max(110, PA * 1.08), Tm = Math.max(tt, 0.3), X = t => x0 + (x1 - x0) * t / Tm, Y = P => y0 - (y0 - y1) * clamp(P / Pm, 0, 1);
    c.strokeStyle = css("--muted"); c.lineWidth = 1; c.beginPath(); c.moveTo(x0, y1); c.lineTo(x0, y0); c.lineTo(x1, y0); c.stroke();
    c.fillStyle = css("--muted"); c.font = "10px sans-serif"; c.textAlign = "right"; c.fillText("PO₂", x0 - 3, y1 + 8); c.fillText(fx(Pm, 0), x0 - 3, y1 + 18); c.textAlign = "left"; c.fillText("t, s", x0 + 2, h - 2); c.textAlign = "center"; c.fillText(fx(tt, 2), X(tt), h - 2);
    c.setLineDash([3, 3]); c.strokeStyle = C.o2f; c.beginPath(); c.moveTo(x0, Y(PA)); c.lineTo(x1, Y(PA)); c.stroke(); c.setLineDash([]);
    if (pr && pr.length) { c.strokeStyle = C.ox; c.lineWidth = 2; c.beginPath(); pr.forEach(([t, P], j) => { j ? c.lineTo(X(t), Y(P)) : c.moveTo(X(t), Y(P)); }); c.stroke(); }
    if (tEq < tt - 1e-3) { c.strokeStyle = C.eq; c.lineWidth = 1.5; c.beginPath(); c.moveTo(X(tEq), y0); c.lineTo(X(tEq), y1); c.stroke(); }
  }
  // ---- лента при смяна на пресета (≈6 s) ----
  function buildChip(ctx) {
    const w = ctx.G.cv.parentNode, d = document.createElement("div");
    d.style.cssText = "position:absolute;left:10px;top:54px;z-index:2;pointer-events:none;font-size:12.5px;font-weight:600;background:color-mix(in srgb,var(--panel) 88%,transparent);border:1px solid var(--line);border-radius:10px;padding:5px 9px;max-width:min(330px,70%);font-variant-numeric:tabular-nums;display:none";
    w.appendChild(d); ctx.chip = { d, t: 0, key: "", on: false };
  }
  function chipUpd(ctx, S, i, dt) {
    const c = ctx.chip; if (!c) return; c.t = Math.max(0, c.t - dt); const on = c.t > 0;
    if (on !== c.on) { c.on = on; c.d.style.display = on ? "" : "none"; c.d.style.top = ctx.G.cv.clientWidth < 520 ? "96px" : "54px"; }
    if (!on) return;
    const key = (ctx.preL || "") + "|" + Math.round(num(S.PaO2, 0)) + "|" + Math.round(num(S.SaO2, 0)) + "|" + (window.PHYS_LANG || "");
    if (key !== c.key) { c.key = key; c.d.textContent = TT(PN[ctx.preL] || PN[""]) + " · PaO₂ " + fx(num(S.PaO2, 0), 0) + " mmHg · SaO₂ " + fx(num(S.SaO2, 0), 0) + " %"; }
  }
  function dispose(ctx) {
    if (!ctx || ctx.dead) return; ctx.dead = true; clearTimeout(ctx.preT);
    try {
      const G = ctx.G; if (!G) return;
      G.scene.traverse(o => { if (o.geometry) o.geometry.dispose(); if (o.material) (Array.isArray(o.material) ? o.material : [o.material]).forEach(m => { ["map", "normalMap", "roughnessMap", "metalnessMap", "aoMap"].forEach(k => { if (m[k]) m[k].dispose(); }); m.dispose(); }); });
      if (G.scene.environment) { G.scene.environment.dispose(); G.scene.environment = null; }
      [ctx.msg, ctx.credit, ctx.hud && ctx.hud.d, ctx.chip && ctx.chip.d].forEach(el => { if (el) el.remove(); });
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
