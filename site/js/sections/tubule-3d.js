/* ===== tubule-3d: Тубулен транспорт и противотоков механизъм — поетапна 3D сцена (макро → мезо → клетка) =====
   Етапи: 1 бъбрек в разрез + един нефрон (cm) · 2 проксимален тубул (µm) · 3 бримката на Хенле (мезо) · 4 дебел възходящ сегмент (µm)
          · 5 противоток + vasa recta + урея (мезо) · 6 главна клетка на СК: ADH, V2, AQP2 (µm) · 7 диуретици и нарушения (мезо).
   Само рендерира: чете getState() (Uosm, V, Mp, Otal, Odct, Occd, aqp2, nkcc2, ncc, enac, utA, vr, fTip, fPct, fPctOut, fCcd, naP, naL, grad, UK, FENa, p.pre) по spec.visual_map.
   Модели: бъбрек — „Medicine: Organ - The human kidney“ (thepersonS, CC BY 4.0) вписан в BodyParts3D (© DBCLS, CC BY-SA 2.1 JP); съдове и уретер — BodyParts3D.
   Белтъци (Реалистичен режим): Na⁺/K⁺-ATP-аза (cm_nka_x), SGLT (sglt_c/sglt_n), Kir/ROMK (cm_kir_x), GLUT (glut1_c/n като модел на GLUT2), V2-подобен GPCR + Gs (gpcr_r, gpcr_ga);
   NKCC2, ENaC и аквапорините нямат локален PDB — процедурни форми по крио-ЕМ топологията (NKCC: 12 TM димер + C-край; ENaC: тример с голям извънклетъчен домен; AQP: тетрамер).
   SEC3D.tubule.mount(wrap, getState) → stop: заменя wrap с поетапен изглед (stageViewer). */
(function () {
  "use strict";
  const ID = "tubule";
  const EN = {}, L = (bg, en) => { EN[bg] = en; return bg; };
  const TT = s => (typeof window.T === "function" ? window.T(s) : s);
  const isEN = () => window.PHYS_LANG === "en";
  const fx = (x, d) => { const s = (isFinite(x) ? +x : 0).toFixed(d); return (isEN() ? s : s.replace(".", ",")).replace(/^-/, "−"); };
  const clamp = (x, a, b) => (x < a ? a : x > b ? b : x);
  const sm = x => (x <= 0 ? 0 : x >= 1 ? 1 : x * x * (3 - 2 * x));
  const num = (v, d) => (typeof v === "number" && isFinite(v) ? v : d);
  const LOW = () => (typeof LOWGPU !== "undefined" && !!LOWGPU) || (typeof navigator !== "undefined" && navigator.maxTouchPoints > 1);
  const isReal = () => !(typeof MK !== "undefined" && MK.real === false);
  const RNG = seed => { let s = seed >>> 0; return () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296); };
  const lin = (T, h) => (typeof LIN === "function" ? LIN(T, h) : new T.Color(h).convertSRGBToLinear());
  const now = () => performance.now() / 1000;

  // ---------- цветове (3D_API.md; без зелено, жълто, златисто, кремаво) ----------
  const C = {
    h2o: "#99e9f2", na: "#f76707", k: "#7950f2", cl: "#4dabf7", ca: "#74c0fc", mg: "#c2566b", glc: "#f06595", urea: "#9c36b5", camp: "#ff8787", adh: "#364fc7", rbc: "#9a1b24",
    art: "#b02a37", ven: "#4c5a9a", ctx: "#a5524c", pyr: "#7a2f3a", pel: "#e2c9cf", ure: "#d2aca4",
    // осмолалитет: разредено → изоосмотично → концентрирано
    oLo: "#74c0fc", oIso: "#f3e6ec", oHi: "#5f3dc4",
    // клетки
    pctC: "#dc8e9d", talC: "#cf7f93", cdC: "#d29dad", mito: "#8e2f4a", nuc: "#5b4b8a", bb: "#f2c6cf", bm: "#c99ab4", isti: "#efe2e6", endo: "#e7c2c8",
    // белтъци
    nka: "#4263eb", sglt: "#c2255c", glut: "#ae3ec9", aqp: "#1098ad", nkcc: "#d6336c", romk: "#7048e8", clc: "#1971c2", enac: "#a61e4d", v2r: "#3b5bdb", gs: "#748ffc", blk: "#e03131",
    // мезо
    tub: "#c98a98", tal: "#a9627a", cd: "#b98aa2", dvr: "#c92a2a", avr: "#6b2b45", glom: "#b8606c"
  };

  // ---------- текстове ----------
  const TX = {
    title: L("Тубулен транспорт в 3D: от бъбрека до транспортерите", "Tubular transport in 3D: from the kidney to the transporters"),
    intro: L("Бъбрекът е реален модел в разрез. Нефронът е увеличен; клетките са в µm, а белтъците в тях са увеличени ≈ 160× (относителните им размери са верни). Движението е забавено.",
      "The kidney is a real model cut open. The nephron is enlarged; the cells are in µm and their proteins are enlarged ≈ 160× (their relative sizes are true). Motion is slowed."),
    introS: L("Опростен изглед: същите сцени, белтъците са опростени форми.", "Simplified view: the same scenes, proteins are simplified shapes."),
    load: L("Зареждане на модела…", "Loading the model…"),
    credit: L("3D: бъбрек — thepersonS (CC BY 4.0); съдове и уретер — BodyParts3D © DBCLS (CC BY-SA 2.1 JP)", "3D: kidney — thepersonS (CC BY 4.0); vessels and ureter — BodyParts3D © DBCLS (CC BY-SA 2.1 JP)"),
    creditS: L("3D: BodyParts3D © DBCLS (CC BY-SA 2.1 JP)", "3D: BodyParts3D © DBCLS (CC BY-SA 2.1 JP)"),
    creditP: L("Белтъци: PDB (RCSB) — Na⁺/K⁺-ATP-аза, SGLT, Kir, GLUT, GPCR–Gs", "Proteins: PDB (RCSB) — Na⁺/K⁺-ATPase, SGLT, Kir, GLUT, GPCR–Gs"),
    cortex: L("Кора", "Cortex"), pyr: L("Пирамида", "Pyramid"), pelvis: L("Легенче", "Pelvis"), ureter: L("Уретер", "Ureter"), nephron: L("Нефрон", "Nephron"), cdL: L("Събирателен канал", "Collecting duct"),
    lumen: L("Лумен", "Lumen"), bb: L("Четков ръб", "Brush border"), nuc: L("Ядро", "Nucleus"), mito: L("Митохондрии", "Mitochondria"), cap: L("Капиляр", "Capillary"), isti: L("Интерстициум", "Interstitium"),
    sglt: L("SGLT2", "SGLT2"), nka: L("Na⁺/K⁺-ATP-аза", "Na⁺/K⁺-ATPase"), glut: L("GLUT2", "GLUT2"), aqp1: L("AQP1", "AQP1"),
    nkcc: L("NKCC2", "NKCC2"), romk: L("ROMK", "ROMK"), clc: L("ClC-Kb", "ClC-Kb"), tj: L("Плътна връзка", "Tight junction"), lpos: L("лумен +", "lumen +"),
    v2: L("V2 рецептор", "V2 receptor"), aqp2: L("AQP2", "AQP2"), ves: L("Везикули AQP2", "AQP2 vesicles"), enac: L("ENaC", "ENaC"), cil: L("Ресничка", "Cilium"),
    dtl: L("Низходящо", "Descending"), atl: L("Тънко възходящо", "Thin ascending"), tal: L("Дебело възходящо", "Thick ascending"), pct: L("Проксимален", "Proximal"), dct: L("Дистален", "Distal"),
    glom: L("Гломерул", "Glomerulus"), pap: L("Папила", "Papilla"), vr: L("Vasa recta", "Vasa recta"), uro: L("Урея", "Urea"),
    blk: L("блок", "block"), noAqp: L("без AQP2", "no AQP2"),
    // HUD
    hDay: L("L/ден", "L/day"), hUrine: L("урина", "urine"), hPap: L("папила", "papilla"), hTip: L("върха на бримката", "loop tip"), hTal: L("след ДВС", "after TAL"),
    // статистики
    sV: L("Урина", "Urine"), sU: L("Осмолалитет на урината", "Urine osmolality"), sMp: L("Осмолалитет на папилата", "Papillary osmolality"), sNaP: L("Na⁺ в проксималния", "Na⁺ in the proximal tubule"),
    sFp: L("Поток: начало → край", "Flow: start → end"), sTip: L("Поток във върха", "Flow at the tip"), sOtal: L("Течност след ДВС", "Fluid after the TAL"), sNk: L("NKCC2", "NKCC2"), sNaL: L("Na⁺ в бримката", "Na⁺ in the loop"),
    sGrad: L("Градиент кора → папила", "Cortex → papilla gradient"), sUt: L("Рециклиране на урея", "Urea recycling"), sVr: L("Кръвоток във vasa recta", "Vasa recta blood flow"),
    sAqp: L("AQP2 в мембраната", "AQP2 in the membrane"), sEn: L("ENaC", "ENaC"), sUK: L("K⁺ в урината", "Urine K⁺"), sFENa: L("FENa", "FENa"), sOccd: L("Течност в кортикалния СК", "Fluid in the cortical CD"),
    sReab: L("Реабсорбирани", "Reabsorbed"), sGlcR: L("Глюкоза обратно", "Glucose reabsorbed")
  };

  // ---------- етапи (spec.json → t, short, badge, d) + английски ----------
  const SD = [
    ["Нефронът в бъбрека", "The nephron in the kidney", "Нефрон", "Nephron", "1",
      "≈ 1 млн. нефрона във всеки бъбрек. Гломерулът и извитите тубули са в кората, бримката на Хенле и събирателният канал слизат в медулата до папилата. От 180 L филтрат на ден остават ≈ 1,5 L урина.",
      "≈ 1 million nephrons in each kidney. The glomerulus and the convoluted tubules lie in the cortex; the loop of Henle and the collecting duct descend through the medulla to the papilla. Of 180 L of filtrate a day ≈ 1.5 L of urine remains."],
    ["Проксимален тубул: 65 % обратно", "Proximal tubule: 65 % returned", "Проксимален", "Proximal", "65 %",
      "Клетки с четков ръб и много митохондрии. Na⁺/K⁺-ATP-азата отстрани създава градиента; SGLT връща глюкоза с Na⁺, NHE3 — HCO₃⁻ (чрез H⁺), аквапорин-1 — вода. Реабсорбцията е изоосмотична: течността остава 300 mOsm/kg.",
      "Cells with a brush border and many mitochondria. The basolateral Na⁺/K⁺-ATPase creates the gradient; SGLT returns glucose with Na⁺, NHE3 returns HCO₃⁻ (via H⁺), aquaporin-1 returns water. Reabsorption is iso-osmotic: the fluid stays at 300 mOsm/kg."],
    ["Бримката на Хенле", "The loop of Henle", "Бримка", "Loop", "U",
      "Тънкото низходящо коляно пропуска вода (аквапорин-1) и течността се концентрира до осмолалитета на върха. Възходящото коляно е непропускливо за вода; NaCl излиза — течността се разрежда до ≈ 100 mOsm/kg.",
      "The thin descending limb lets water through (aquaporin-1) and the fluid concentrates to the osmolality at the tip. The ascending limb is impermeable to water; NaCl leaves and the fluid is diluted to ≈ 100 mOsm/kg."],
    ["Дебел възходящ сегмент: NKCC2", "Thick ascending limb: NKCC2", "NKCC2", "NKCC2", "25 %",
      "NKCC2 внася 1 Na⁺, 1 K⁺ и 2 Cl⁻. K⁺ се връща през ROMK → луменът е положителен и тласка Ca²⁺ и Mg²⁺ между клетките. Без аквапорини — „разреждащ сегмент“. Блокира се от фуроземид.",
      "NKCC2 brings in 1 Na⁺, 1 K⁺ and 2 Cl⁻. K⁺ returns through ROMK → the lumen is positive and drives Ca²⁺ and Mg²⁺ between the cells. No aquaporins — the “diluting segment”. Blocked by furosemide."],
    ["Противотоков умножител и vasa recta", "Countercurrent multiplier and vasa recta", "Противоток", "Countercurrent", "1200",
      "Всяко ниво добавя ≈ 200 mOsm/kg разлика; противотокът я умножава до ≈ 1200 mOsm/kg на папилата. Уреята рециклира (UT-A) и дава половината от осмолалитета. Vasa recta са противотоков обменник — бърз кръвоток промива градиента.",
      "Each level adds a ≈ 200 mOsm/kg difference; countercurrent flow multiplies it to ≈ 1200 mOsm/kg at the papilla. Urea recycles (UT-A) and provides half of the osmolality. The vasa recta are a countercurrent exchanger — fast blood flow washes out the gradient."],
    ["Събирателен канал: ADH и аквапорин-2", "Collecting duct: ADH and aquaporin-2", "ADH", "ADH", "AQP2",
      "ADH се свързва с V2 рецептора → cAMP → везикули с аквапорин-2 се вграждат в апикалната мембрана. Водата излиза към хипертоничната медула и урината се концентрира. Алдостеронът засилва ENaC и секрецията на K⁺ (ROMK).",
      "ADH binds the V2 receptor → cAMP → vesicles with aquaporin-2 fuse with the apical membrane. Water leaves toward the hypertonic medulla and the urine is concentrated. Aldosterone strengthens ENaC and K⁺ secretion (ROMK)."],
    ["Диуретици и нарушения", "Diuretics and disorders", "Клиника", "Clinic", "Rx",
      "Фуроземид блокира NKCC2 → градиентът изчезва, изостенурия. Тиазидите блокират NCC → нарушено разреждане. Амилорид блокира ENaC → K⁺ се задържа. Безвкусен диабет: без ADH или без отговор → много разредена урина.",
      "Furosemide blocks NKCC2 → the gradient disappears, isosthenuria. Thiazides block NCC → impaired dilution. Amiloride blocks ENaC → K⁺ is retained. Diabetes insipidus: no ADH or no response → very dilute urine."]
  ];
  const STG = SD.map((a, i) => { L(a[0], a[1]); L(a[2], a[3]); L(a[5], a[6]); EN["#. " + a[0]] = "#. " + a[1]; [a[4], String(i + 1)].forEach(n => { EN[n + ". " + a[0]] = n + ". " + a[1]; EN[n + ". " + a[2]] = n + ". " + a[3]; EN["<span>" + n + "</span>" + a[2]] = "<span>" + n + "</span>" + a[3]; }); return { t: a[0], short: a[2], badge: a[4], d: a[5] }; });

  // „В 3D:“ — какво се движи и кое е опростено
  const MZD = [
    L("В 3D: реален бъбрек, разрязан фронтално. Един юкстамедуларен нефрон е начертан в пирамидата (≈ 25× по-дебел от истинския). Цветът на течността в него и на медулата показва осмолалитета: синьо — разредено, светло — 300, виолетово — до Mp на папилата.",
      "In 3D: a real kidney cut in the frontal plane. One juxtamedullary nephron is drawn in a pyramid (≈ 25× thicker than real). The colour of its fluid and of the medulla shows osmolality: blue — dilute, pale — 300, violet — up to Mp at the papilla."),
    L("В 3D: срез през стената на проксималния тубул (клетки ≈ 16 µm). Na⁺ влиза със SGLT2 заедно с глюкоза и излиза през Na⁺/K⁺-ATP-азата; глюкозата излиза през GLUT2; водата минава през AQP1 и между клетките към капиляра. Броят Na⁺ ∝ naP.",
      "In 3D: a section through the proximal tubule wall (cells ≈ 16 µm). Na⁺ enters with glucose via SGLT2 and leaves through the Na⁺/K⁺-ATPase; glucose leaves through GLUT2; water passes through AQP1 and between the cells to the capillary. The number of Na⁺ ∝ naP."),
    L("В 3D: блок тъкан от кората и пирамидата, срязан фронтално (дължините са скъсени, диаметрите ×6). Тубулите са отворени наполовина: стената е епител, в лумена течността е оцветена ∝ осмолалитета. Тъканта потъмнява към папилата ∝ Mp; скалата отстрани е 300 → Mp. Вода излиза от низходящото коляно, Na⁺ и Cl⁻ — от възходящото.",
      "In 3D: a tissue block from the cortex and a pyramid, cut frontally (lengths shortened, diameters ×6). The tubules are opened in half: the wall is epithelium and the luminal fluid is coloured ∝ osmolality. The tissue darkens toward the papilla ∝ Mp; the side scale runs 300 → Mp. Water leaves the descending limb, Na⁺ and Cl⁻ the ascending limb."),
    L("В 3D: клетка на дебелия възходящ сегмент. NKCC2 (димер, 12 TM) внася Na⁺ + K⁺ + 2 Cl⁻ със скорост ∝ nkcc2; K⁺ се връща през ROMK, Cl⁻ излиза през ClC-Kb, Na⁺ — през Na⁺/K⁺-ATP-азата. Ca²⁺ и Mg²⁺ минават между клетките, тласкани от положителния лумен. При блок NKCC2 потъмнява.",
      "In 3D: a thick ascending limb cell. NKCC2 (dimer, 12 TM) brings in Na⁺ + K⁺ + 2 Cl⁻ at a rate ∝ nkcc2; K⁺ returns through ROMK, Cl⁻ leaves through ClC-Kb, Na⁺ through the Na⁺/K⁺-ATPase. Ca²⁺ and Mg²⁺ pass between the cells, driven by the positive lumen. When blocked, NKCC2 darkens."),
    L("В 3D: медулата с vasa recta (U-образни капиляри до бримката). Кръвта в тях тече ∝ vr; уреята (лилава) излиза от вътрешния СК ∝ utA и се връща в тънкото възходящо коляно. Градиентът на фона ∝ Mp.",
      "In 3D: the medulla with the vasa recta (U-shaped capillaries beside the loop). Blood flows in them ∝ vr; urea (purple) leaves the inner CD ∝ utA and re-enters the thin ascending limb. The background gradient ∝ Mp."),
    L("В 3D: главна клетка на събирателния канал. ADH се свързва с V2 рецептора (базолатерално) → Gs → cAMP; везикули с AQP2 се вграждат в апикалната мембрана (дял ∝ aqp2) и водата минава ∝ aqp2. ENaC внася Na⁺, ROMK изнася K⁺ ∝ enac.",
      "In 3D: a principal cell of the collecting duct. ADH binds the V2 receptor (basolateral) → Gs → cAMP; vesicles with AQP2 fuse with the apical membrane (fraction ∝ aqp2) and water passes ∝ aqp2. ENaC brings in Na⁺, ROMK exports K⁺ ∝ enac."),
    L("В 3D: целият нефрон. Блокираният транспортер е отбелязан с червен кръст (фуроземид — ДВС, тиазид — дистален тубул, амилорид — СК, безвкусен диабет — СК без AQP2). Градиентът (Mp), цветът на урината (Uosm) и потокът ѝ (V) се променят.",
      "In 3D: the whole nephron. The blocked transporter is marked with a red cross (furosemide — TAL, thiazide — distal tubule, amiloride — CD, diabetes insipidus — CD without AQP2). The gradient (Mp), the urine colour (Uosm) and its flow (V) change.")
  ];

  // ---------- легенда по етап (3–7 реда; само цветове, които са в сцената) ----------
  const LR = {
    kTis: [[C.ctx, C.pyr], L("кора и пирамиди (медула)", "cortex and pyramids (medulla)"), "box"],
    kPel: [C.pel, L("чашки, легенче, уретер", "calyces, pelvis, ureter"), "box"],
    kVes: [[C.art, C.ven], L("бъбречна артерия и вена", "renal artery and vein")],
    osm: [[C.oLo, C.oIso, C.oHi], L("осмолалитет: 100 → 300 → 1200 mOsm/kg", "osmolality: 100 → 300 → 1200 mOsm/kg"), "box"],
    glomK: [C.glom, L("гломерул; нефронът е ≈ 25× по-дебел", "glomerulus; the nephron is ≈ 25× thicker"), "box"],
    naKG: [[C.na, C.k, C.glc], L("Na⁺, K⁺, глюкоза", "Na⁺, K⁺, glucose")], h2o: [C.h2o, L("вода", "water")],
    naKCl: [[C.na, C.k, C.cl], L("Na⁺, K⁺, Cl⁻", "Na⁺, K⁺, Cl⁻")], naCl: [[C.na, C.cl], L("NaCl (Na⁺, Cl⁻)", "NaCl (Na⁺, Cl⁻)")], caMg: [[C.ca, C.mg], L("Ca²⁺, Mg²⁺ (между клетките)", "Ca²⁺, Mg²⁺ (between cells)")],
    h2oNK: [[C.h2o, C.na, C.k], L("вода, Na⁺, K⁺", "water, Na⁺, K⁺")],
    cellP: [[C.pctC, C.bb, C.mito, C.nuc], L("клетка: четков ръб, митохондрии, ядро", "cell: brush border, mitochondria, nucleus"), "box"],
    cap: [[C.endo, C.rbc, C.bm], L("капиляр, еритроцит, базална мембрана", "capillary, red cell, basement membrane"), "box"],
    cellT: [[C.talC, C.mito, C.nuc, C.bm, C.endo], L("клетка (митохондрии, ядро), БМ, капиляр", "cell (mitochondria, nucleus), BM, capillary"), "box"],
    cellC: [[C.cdC, C.nuc, C.bm, C.endo], L("главна клетка, ресничка, БМ, капиляр", "principal cell, cilium, BM, capillary"), "box"],
    lpos: ["#495057", L("лумен + (≈ +8 mV)", "lumen + (≈ +8 mV)")],
    sglt: [C.sglt, L("SGLT2 (Na⁺ + глюкоза)", "SGLT2 (Na⁺ + glucose)"), "box"], nka: [C.nka, L("Na⁺/K⁺-ATP-аза (3 Na⁺ ↔ 2 K⁺)", "Na⁺/K⁺-ATPase (3 Na⁺ ↔ 2 K⁺)"), "box"],
    glut: [[C.glut, C.aqp], L("GLUT2; аквапорин-1", "GLUT2; aquaporin-1"), "box"],
    nkcc: [[C.nkcc, C.blk], L("NKCC2 (Na⁺ K⁺ 2Cl⁻); червено — блок", "NKCC2 (Na⁺ K⁺ 2Cl⁻); red — block"), "box"], chan: [[C.romk, C.clc], L("ROMK (K⁺), ClC-Kb (Cl⁻)", "ROMK (K⁺), ClC-Kb (Cl⁻)"), "box"],
    aqp2: [[C.aqp, "#bfe6ec"], L("AQP2 (везикули → апикално), AQP3/4", "AQP2 (vesicles → apical), AQP3/4"), "box"], v2: [[C.v2r, C.gs], L("V2 рецептор, Gs", "V2 receptor, Gs"), "box"], adh: [[C.adh, C.camp], L("ADH, cAMP", "ADH, cAMP")],
    enac: [[C.enac, C.romk, C.blk], L("ENaC (Na⁺), ROMK (K⁺); червено — блок", "ENaC (Na⁺), ROMK (K⁺); red — block"), "box"],
    tubs: [["#c48fa6", "#c86a7e", "#cf8a9c", "#9a4560", "#c48a9f"], L("гломерул; стена: проксимален, тънки колена, ДВС, СК", "glomerulus; wall: proximal, thin limbs, TAL, CD"), "box"],
    isti: ["#9c6b80", L("интерстициални клетки", "interstitial cells"), "box"], arc: [[C.art, C.avr], L("дъговидни и интерлобуларни съдове", "arcuate and interlobular vessels")],
    wNaCl: [["#c5eef4", C.na, C.cl], L("вода, Na⁺, Cl⁻", "water, Na⁺, Cl⁻")], vrU: [[C.dvr, C.avr, C.rbc, C.urea], L("vasa recta, еритроцити; урея", "vasa recta, red cells; urea")], vr: [[C.dvr, C.avr, C.rbc], L("vasa recta, еритроцити (∝ vr)", "vasa recta, red cells (∝ vr)")],
    urea: [C.urea, L("урея (рециклира)", "urea (recycles)")], blkM: [C.blk, L("блокиран транспортер", "blocked transporter"), "box"]
  };
  const LEGS = [["kTis", "kPel", "kVes", "osm", "glomK"], ["naKG", "h2o", "sglt", "nka", "glut", "cellP", "cap"], ["osm", "tubs", "isti", "arc", "wNaCl"],
    ["naKCl", "caMg", "lpos", "nkcc", "chan", "nka", "cellT"], ["osm", "tubs", "isti", "arc", "vr", "urea", "wNaCl"], ["h2oNK", "aqp2", "v2", "adh", "enac", "nka", "cellC"], ["osm", "tubs", "blkM", "isti", "arc", "wNaCl", "vrU"]];
  const sw = (c, sh) => (Array.isArray(c) ? c : [c]).map(x => `<i class="${sh || "dot"}" style="background:${x}"></i>`).join("");
  Object.keys(LR).forEach(k => { const [c, bg, sh] = LR[k], i = sw(c, sh); EN[i + bg] = i + EN[bg]; });
  const PN = { normal: L("Норма", "Normal"), water: L("Изпити 1,5 L вода", "1.5 L of water drunk"), dehyd: L("Дехидратация (висок ADH)", "Dehydration (high ADH)"), furo: L("Фуроземид", "Furosemide"),
    thz: L("Тиазиден диуретик", "Thiazide diuretic"), amil: L("Амилорид / спиронолактон", "Amiloride / spironolactone"), mann: L("Манитол (осмотична диуреза)", "Mannitol (osmotic diuresis)"),
    cdi: L("Централен безвкусен диабет", "Central diabetes insipidus"), ndi: L("Нефрогенен безвкусен диабет", "Nephrogenic diabetes insipidus"), siadh: L("SIADH", "SIADH"),
    lowp: L("Нискобелтъчна диета", "Low-protein diet"), conn: L("Първичен хипералдостеронизъм", "Primary hyperaldosteronism"), "": L("Собствени стойности", "Custom values") };
  // блокираният транспортер по пресет (етап 7)
  const BLK = { furo: "tal", thz: "dct", amil: "cd", water: "aqp", cdi: "aqp", ndi: "aqp" };

  // ---------- MOCK (spec.json → mock) + бавна вариация ----------
  const MOCKV = { Uosm: 590, V: 0.85, Vday: 1.2, Mp: 1166, Otal: 100, Odct: 60, Occd: 300, Pos: 290, Cosm: 1.7, CH2O: -0.88, UNa: 144, UK: 86, FENa: 0.57, fPct: 125, fPctOut: 44, fTip: 23, fCcd: 5,
    aqp2: 0.42, utA: 0.83, nkcc2: 1, ncc: 1, enac: 1, aldo: 1, vr: 1, urea: 1, load: 1, naP: 65, naL: 25, naD: 5, naC: 4, grad: 866, conc: 1 };
  function MOCK() { const o = Object.assign({}, MOCKV), w = Math.sin(now() * 0.3); o.Mp = 1166 + 20 * w; o.Uosm = 590 + 15 * w; o.p = { pre: "normal" }; return o; }
  function defGet() {
    try { const S = window.__S && window.__S[ID], M = window.__M && window.__M[ID]; if (S && S.s && M && M.derived) return Object.assign({}, S.s, M.derived(S.s, S.p), { p: S.p }); } catch (e) { /* MOCK */ }
    return MOCK();
  }
  // осмолалитет → цвят (линейно пространство): 100 синьо, 300 светло, 1200 виолетово
  const OSM = { lo: null, iso: null, hi: null };
  function osmCol(T, o, out) {
    if (!OSM.lo) { OSM.lo = lin(T, C.oLo); OSM.iso = lin(T, C.oIso); OSM.hi = lin(T, C.oHi); }
    if (o < 300) return out.copy(OSM.iso).lerp(OSM.lo, clamp((300 - o) / 220, 0, 1));
    return out.copy(OSM.iso).lerp(OSM.hi, clamp((o - 300) / 900, 0, 1));
  }
  // ---------- шейдъри ----------
  const NOISE = `float e3h(vec3 p){p=fract(p*.3183099+.1);p*=17.;return fract(p.x*p.y*p.z*(p.x+p.y+p.z));}
float e3n(vec3 x){vec3 i=floor(x),f=fract(x);f=f*f*(3.-2.*f);return mix(mix(mix(e3h(i),e3h(i+vec3(1,0,0)),f.x),mix(e3h(i+vec3(0,1,0)),e3h(i+vec3(1,1,0)),f.x),f.y),mix(mix(e3h(i+vec3(0,0,1)),e3h(i+vec3(1,0,1)),f.x),mix(e3h(i+vec3(0,1,1)),e3h(i+vec3(1,1,1)),f.x),f.y),f.z);}
float e3f(vec3 p){float a=.5,s=0.;for(int i=0;i<4;i++){s+=a*e3n(p);p*=2.07;a*=.5;}return s;}`;
  const VOR = `vec3 h33(vec3 p){p=vec3(dot(p,vec3(127.1,311.7,74.7)),dot(p,vec3(269.5,183.3,246.1)),dot(p,vec3(113.5,271.9,124.6)));return fract(sin(p)*43758.5453);}
vec3 vor(vec3 p){vec3 i=floor(p),f=fract(p);float d1=8.,d2=8.;for(int z=-1;z<=1;z++)for(int y=-1;y<=1;y++)for(int x=-1;x<=1;x++){vec3 b=vec3(float(x),float(y),float(z)),r=b+h33(i+b)*.85-f;float d=dot(r,r);if(d<d1){d2=d1;d1=d;}else if(d<d2){d2=d;}}return vec3(sqrt(d2)-sqrt(d1),0.,sqrt(d1));}`;
  const OUTF = "gl_FragColor = vec4( outgoingLight, diffuseColor.a );";   // r128

  // ---------- процедурен материал: шум, релеф, клетки (pat 1), пяна (2), набраздяване (5); edge — потъмняване по силуета ----------
  function pMat(ctx, hex, o) {
    o = o || {}; const T = ctx.T, REAL = ctx.real, low = ctx.low, bump = o.bump == null ? 0.2 : o.bump;
    const m = new T.MeshPhysicalMaterial({ color: lin(T, hex), roughness: o.ro != null ? o.ro : 0.55, metalness: 0, clearcoat: REAL && !low ? (o.cc != null ? o.cc : 0.3) : 0, clearcoatRoughness: 0.3,
      envMapIntensity: REAL ? (o.env != null ? o.env : 0.55) : 0.15, transparent: !!o.tr, opacity: o.op != null ? o.op : 1, depthWrite: o.dw != null ? o.dw : !o.tr, side: o.side || T.FrontSide });
    if (o.clip) m.clippingPlanes = o.clip;
    const U = m.userData.U = { uNs: { value: o.ns || 0.5 }, uNa: { value: o.na != null ? o.na : 0.2 }, uSss: { value: (o.sss != null ? o.sss : 0.12) * 0.45 }, uPs: { value: o.ps || 0.5 }, uC2: { value: lin(T, o.c2 || hex) }, uK: { value: o.k != null ? o.k : 1 },
      uCr: { value: o.crumple || 0 }, uCf: { value: o.cf || 3 } };
    const PAT = o.pat || 0, CR = o.crumple ? 1 : 0;
    m.onBeforeCompile = sh => {
      Object.assign(sh.uniforms, U);
      sh.vertexShader = sh.vertexShader.replace("#include <common>", "#include <common>\nvarying vec3 vMP;uniform float uCr,uCf;" + (CR ? NOISE : ""))
        .replace("#include <begin_vertex>", "#include <begin_vertex>\n" + (CR ? "transformed+=normal*uCr*(e3n(position*uCf)-.5)+normal*uCr*.35*(e3n(position*uCf*2.8)-.5);" : "") + "\n#ifdef USE_INSTANCING\nvMP=(instanceMatrix*vec4(position,1.)).xyz;\n#else\nvMP=position;\n#endif");
      let f = sh.fragmentShader.replace("#include <common>", "#include <common>\nuniform float uNs,uNa,uSss,uPs,uK;uniform vec3 uC2;varying vec3 vMP;\n" + NOISE + (PAT && PAT < 4 ? VOR : ""))
        .replace("#include <color_fragment>", `#include <color_fragment>
{float n=e3f(vMP*uNs),n2=e3f(vMP*uNs*.27+7.1);diffuseColor.rgb*=1.-uNa*.5+uNa*n;diffuseColor.rgb=mix(diffuseColor.rgb,diffuseColor.rgb*vec3(.72,.5,.6),smoothstep(.45,.85,n2)*.3);
${PAT === 1 ? "vec3 v=vor(vMP*uPs);float e=1.-smoothstep(0.,.09,v.x);diffuseColor.rgb*=1.-.3*e*uK;float nu=1.-smoothstep(.0,.2,v.z);diffuseColor.rgb=mix(diffuseColor.rgb,uC2,nu*.55*uK);" : ""}
${PAT === 2 ? "vec3 q=vMP*uPs+.3*e3n(vMP*uPs*.6);vec3 v=vor(q);float w=max(1.-smoothstep(.025,.075,v.x),smoothstep(.5,.62,v.z));vec3 wc=diffuseColor.rgb*(.85+.3*n);vec3 sp=uC2*(.55+.9*smoothstep(.0,.55,v.z))*(.85+.3*n);diffuseColor.rgb=mix(sp,wc,max(w,1.-uK));" : ""}
${PAT === 5 ? "float s=fract(vMP.y*uPs+.25*e3n(vMP*.7));diffuseColor.rgb*=.86+.18*smoothstep(.15,.3,s)*(1.-smoothstep(.62,.8,s));" : ""}
}`);
      f = f.replace("#include <roughnessmap_fragment>", "#include <roughnessmap_fragment>\nroughnessFactor=clamp(roughnessFactor*(.7+.6*e3f(vMP*uNs*1.7+3.3)),.06,1.);");
      if (bump > 0) f = f.replace("#include <normal_fragment_maps>", `#include <normal_fragment_maps>
{vec3 p=vMP*uNs*3.;float c=e3n(p),dx=e3n(p+vec3(.4,0.,0.))-c,dy=e3n(p+vec3(0.,.4,0.))-c;normal=normalize(normal-vec3(dx,dy,0.)*${bump.toFixed(2)});}`);
      f = f.replace(OUTF, "{float fr=1.-abs(dot(normal,normalize(vViewPosition)));outgoingLight+=diffuseColor.rgb*uSss*(.3+.7*fr*fr);" + (o.edge ? "outgoingLight*=1.-" + o.edge.toFixed(2) + "*fr*fr;" : "") + "}\n" + OUTF);
      sh.fragmentShader = f;
    };
    m.customProgramCacheKey = () => "tbM" + (REAL ? 1 : 0) + (low ? 1 : 0) + PAT + CR + (o.clip ? 1 : 0) + bump.toFixed(2) + (o.edge ? "e" + o.edge.toFixed(2) : "");
    return m;
  }
  // „Капачка“ на среза: задните стени на затворен обект се боядисват с анатомията в равнината на среза (P = пресечна точка на лъча с равнината).
  // tube: геометрията е с радиус 1 и атрибут aC (център); uRs мащабира радиуса; rr = разстояние до оста в равнината.
  function capPatch(m, key, U, glsl, tube) {
    const f0 = m.onBeforeCompile, k0 = m.customProgramCacheKey;
    m.onBeforeCompile = (sh, r) => {
      if (f0) f0.call(m, sh, r); Object.assign(sh.uniforms, U);
      sh.vertexShader = sh.vertexShader.replace("#include <common>", "#include <common>\nvarying vec3 vWq;" + (tube ? "attribute vec3 aC;varying vec3 vCq;uniform float uRs;" : ""))
        .replace("#include <begin_vertex>", "#include <begin_vertex>\n" + (tube ? "transformed=aC+(transformed-aC)*uRs;vCq=(modelMatrix*vec4(aC,1.)).xyz;" : ""))
        .replace("#include <project_vertex>", "#include <project_vertex>\nvWq=(modelMatrix*vec4(transformed,1.)).xyz;");
      if (tube) sh.vertexShader = sh.vertexShader.replace("#include <beginnormal_vertex>", "#include <beginnormal_vertex>");
      sh.fragmentShader = sh.fragmentShader.replace("#include <common>", "#include <common>\nvarying vec3 vWq;uniform vec3 uPn;uniform float uPd;" + (tube ? "varying vec3 vCq;" : "") + "\n" + glsl)
        .replace("#include <emissivemap_fragment>", "#include <emissivemap_fragment>\nif(!gl_FrontFacing){vec3 ro=cameraPosition,rd=normalize(vWq-ro);float tt=(uPd-dot(uPn,ro))/dot(uPn,rd);vec3 P=ro+rd*tt;float rf=.5;vec3 em=vec3(0.);diffuseColor.rgb=capCol(P,rf,em);roughnessFactor=rf;totalEmissiveRadiance+=em;}")
        .replace("#include <normal_fragment_maps>", "#include <normal_fragment_maps>\nif(!gl_FrontFacing){normal=normalize((viewMatrix*vec4(uPn,0.)).xyz);}");
    };
    m.customProgramCacheKey = () => (k0 ? k0.call(m) : "") + "|cap" + key;
    m.side = THREE.DoubleSide; return m;
  }
  // тръба с радиус 1 по крива + атрибут aC (центърът на пръстена) + затворени краища (за капачката)
  function tubeGeo(T, crv, seg, rs, ends) {
    const g = new T.TubeGeometry(crv, seg, 1, rs, false), P = g.attributes.position, n = P.count, A = new Float32Array(n * 3), c = new T.Vector3();
    for (let i = 0; i <= seg; i++) { crv.getPointAt(i / seg, c); for (let j = 0; j <= rs; j++) { const k = i * (rs + 1) + j; A[3 * k] = c.x; A[3 * k + 1] = c.y; A[3 * k + 2] = c.z; } }
    g.setAttribute("aC", new T.BufferAttribute(A, 3));
    if (!ends) return g;
    // крайни дискове: центърът + пръстенът (индексите към първия/последния пръстен)
    const pos = Array.from(P.array), nor = Array.from(g.attributes.normal.array), uv = Array.from(g.attributes.uv.array), aC = Array.from(A), idx = Array.from(g.index.array);
    [0, seg].forEach(i => { crv.getPointAt(i / seg, c); const t = crv.getTangentAt(i / seg).multiplyScalar(i ? 1 : -1), b = pos.length / 3; pos.push(c.x, c.y, c.z); nor.push(t.x, t.y, t.z); uv.push(0, 0); aC.push(c.x, c.y, c.z);
      for (let j = 0; j < rs; j++) { const k0 = i * (rs + 1) + j, k1 = k0 + 1; if (i) idx.push(b, k0, k1); else idx.push(b, k1, k0); } });
    const G = new T.BufferGeometry(); G.setAttribute("position", new T.Float32BufferAttribute(pos, 3)); G.setAttribute("normal", new T.Float32BufferAttribute(nor, 3)); G.setAttribute("uv", new T.Float32BufferAttribute(uv, 2));
    G.setAttribute("aC", new T.Float32BufferAttribute(aC, 3)); G.setIndex(idx); g.dispose(); return G;
  }
  function rbox(T, w, h, d, r, sx, sy, sz) {   // кутия със заоблени ръбове
    const g = new T.BoxGeometry(w, h, d, sx || 10, sy || 4, sz || 8), p = g.attributes.position, n = g.attributes.normal, v = new T.Vector3(), c = new T.Vector3();
    const hw = w / 2 - r, hh = h / 2 - r, hd = d / 2 - r;
    for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i); c.set(clamp(v.x, -hw, hw), clamp(v.y, -hh, hh), clamp(v.z, -hd, hd)); v.sub(c); if (v.lengthSq() > 1e-10) { v.normalize(); n.setXYZ(i, v.x, v.y, v.z); v.multiplyScalar(r); } v.add(c); p.setXYZ(i, v.x, v.y, v.z); }
    return g;
  }
  // col: цвят по инстанция — буферът се заделя за всички N преди count = 0 (setColorAt в r128 го заделя по текущия count)
  function mInst(ctx, geo, mat, N, g, col) { const T = ctx.T, m = new T.InstancedMesh(geo, mat, N); m.instanceMatrix.setUsage(T.DynamicDrawUsage);
    if (col) { const a = new Float32Array(N * 3); for (let k = 0; k < N; k++) col.toArray(a, 3 * k); m.instanceColor = new T.InstancedBufferAttribute(a, 3); m.instanceColor.setUsage(T.DynamicDrawUsage); }
    m.count = 0; m.frustumCulled = false; g.add(m); return m; }
  const MOLS = {
    h2o: [[0.5, 0, 0, 0], [0.3, 0.48, 0.36, 0], [0.3, -0.48, 0.36, 0]],
    na: [[0.62, 0, 0, 0]],
    glc: [[0.34, 0.6, 0, 0], [0.34, 0.3, 0.52, 0], [0.34, -0.3, 0.52, 0], [0.34, -0.6, 0, 0], [0.34, -0.3, -0.52, 0], [0.34, 0.3, -0.52, 0], [0.26, 0.95, 0.35, 0]],
    urea: [[0.4, 0, 0, 0], [0.32, 0, 0.62, 0], [0.34, 0.6, -0.36, 0], [0.34, -0.6, -0.36, 0]],
    k: [[0.7, 0, 0, 0]], cl: [[0.85, 0, 0, 0]], ca: [[0.5, 0, 0, 0]],
    camp: [[0.36, 0, 0, 0], [0.32, 0.55, 0.2, 0], [0.32, 0.2, 0.6, 0], [0.3, -0.45, 0.35, 0], [0.42, -0.4, -0.45, 0]],
    adh: [[0.34, 0, 0, 0], [0.34, 0.55, 0.2, 0], [0.34, 1.05, -0.1, 0], [0.34, 1.2, -0.65, 0], [0.34, 0.7, -0.95, 0], [0.34, 0.15, -0.6, 0], [0.32, -0.5, 0.25, 0], [0.32, -1.0, 0.55, 0], [0.32, -1.5, 0.3, 0]]
  };
  function molGeo(T, kind, size, seg) {
    const P = [], N = [];
    MOLS[kind].forEach(([r, x, y, z]) => { const g = new T.SphereGeometry(r * size, seg, Math.max(5, Math.round(seg * 0.7))).toNonIndexed(), p = g.attributes.position.array, n = g.attributes.normal.array;
      for (let i = 0; i < p.length; i += 3) { P.push(p[i] + x * size, p[i + 1] + y * size, p[i + 2] + z * size); N.push(n[i], n[i + 1], n[i + 2]); } g.dispose(); });
    const g = new T.BufferGeometry(); g.setAttribute("position", new T.Float32BufferAttribute(P, 3)); g.setAttribute("normal", new T.Float32BufferAttribute(N, 3)); return g;
  }
  function molMesh(ctx, kind, hex, N, size, g) {
    const T = ctx.T, m = new T.MeshPhysicalMaterial({ color: lin(T, hex), roughness: 0.5, metalness: 0, envMapIntensity: ctx.real ? 0.4 : 0.15 });
    return mInst(ctx, molGeo(T, kind, size, ctx.low ? 8 : 12), m, N, g);
  }
  function rbcGeo(T, D, seg) {
    if (typeof b3RbcGeo === "function") return b3RbcGeo(T, D, seg);
    const r = D / 2, pts = []; for (let i = 0; i <= 12; i++) { const q = i / 12, x = q * r, h = r * 0.42 * (0.35 + 1.3 * q * q - 1.1 * q * q * q * q) * Math.sqrt(Math.max(0, 1 - q * q)) + 0.004 * r; pts.push(new T.Vector2(x, h)); }
    for (let i = 12; i >= 0; i--) pts.push(new T.Vector2(pts[i].x, -pts[i].y)); return new T.LatheGeometry(pts, seg);
  }
  function rbcMat(ctx) {
    const T = ctx.T, m = typeof b3RbcMat === "function" ? b3RbcMat(T, { c: C.rbc }) : new T.MeshPhysicalMaterial({ color: lin(T, C.rbc), roughness: 0.55, vertexColors: true });
    if (!ctx.real) { m.clearcoat = 0; m.sheen = null; }
    m.emissiveIntensity = 0.1; m.envMapIntensity = ctx.real ? 0.25 : 0.1; m.roughness = 0.6; return m;
  }
  function PL(n, M) { return { P: new Float32Array(n * M * 3), cum: new Float32Array(n * M), np: new Uint8Array(n), len: new Float32Array(n), M }; }
  function plPut(pl, k, j, x, y, z) { const o = (k * pl.M + j) * 3; pl.P[o] = x; pl.P[o + 1] = y; pl.P[o + 2] = z; }
  function plFin(pl, k, np) { pl.np[k] = np; const b = k * pl.M, P = pl.P; let c = 0; pl.cum[b] = 0; for (let j = 1; j < np; j++) { const o = (b + j) * 3, q = o - 3; c += Math.hypot(P[o] - P[q], P[o + 1] - P[q + 1], P[o + 2] - P[q + 2]); pl.cum[b + j] = c; } pl.len[k] = Math.max(1e-6, c); }
  function plAt(pl, k, s, out) {
    const b = k * pl.M, np = pl.np[k], d = clamp(s, 0, 1) * pl.len[k], P = pl.P; let j = 0; while (j < np - 2 && pl.cum[b + j + 1] < d) j++;
    const a = pl.cum[b + j], e = pl.cum[b + j + 1], f = e > a ? (d - a) / (e - a) : 0, o = (b + j) * 3;
    out.set(P[o] + (P[o + 3] - P[o]) * f, P[o + 1] + (P[o + 4] - P[o + 1]) * f, P[o + 2] + (P[o + 5] - P[o + 2]) * f); return j;
  }
  function putMol(ctx, im, n, p, k, t, ax, sc) {
    ctx._v.set(ax[3 * k], ax[3 * k + 1], ax[3 * k + 2]); ctx._q.setFromAxisAngle(ctx._v, ax[3 * k] * 9 + t * 1.6);
    ctx._s.set(sc, sc, sc); ctx._m.compose(p, ctx._q, ctx._s); im.setMatrixAt(n, ctx._m);
  }
  function randAxes(R, n) { const a = new Float32Array(n * 3); for (let k = 0; k < n; k++) { const x = R() - 0.5, y = R() - 0.5, z = R() - 0.5, l = Math.hypot(x, y, z) || 1; a[3 * k] = x / l; a[3 * k + 1] = y / l; a[3 * k + 2] = z / l; } return a; }
  function spaced(T, pts, step) {
    const crv = new T.CatmullRomCurve3(pts, false, "centripetal"), Lc = crv.getLength(), N = Math.max(20, Math.round(Lc / step)), sp = crv.getSpacedPoints(N), A = new Float32Array((N + 1) * 3);
    sp.forEach((q, j) => { A[3 * j] = q.x; A[3 * j + 1] = q.y; A[3 * j + 2] = q.z; });
    return { P: A, N, L: Lc, crv };
  }
  function pathAt(pa, u, out) { const f0 = clamp(u, 0, 1) * pa.N, i = Math.min(pa.N - 1, Math.floor(f0)), f = f0 - i, P = pa.P, k = 3 * i; return out.set(P[k] + (P[k + 3] - P[k]) * f, P[k + 1] + (P[k + 4] - P[k + 1]) * f, P[k + 2] + (P[k + 5] - P[k + 2]) * f); }
  function taper(T, crv, r0, r1, seg, rs) {
    const g = new T.TubeGeometry(crv, seg, 1, rs, false), P = g.attributes.position, c = new T.Vector3(), v = new T.Vector3();
    for (let i = 0; i <= seg; i++) { crv.getPointAt(i / seg, c); const r = r0 + (r1 - r0) * i / seg; for (let j = 0; j <= rs; j++) { const k = i * (rs + 1) + j; v.fromBufferAttribute(P, k).sub(c).multiplyScalar(r).add(c); P.setXYZ(k, v.x, v.y, v.z); } }
    g.computeVertexNormals(); return g;
  }
  function fresA(m, U, key) {   // прозрачност по Френел (ръбовете плътни, лицето прозрачно)
    const f0 = m.onBeforeCompile, k0 = m.customProgramCacheKey; m.transparent = true; m.depthWrite = false;
    m.onBeforeCompile = (sh, r) => { if (f0) f0.call(m, sh, r); Object.assign(sh.uniforms, U);
      sh.fragmentShader = sh.fragmentShader.replace("#include <common>", "#include <common>\nuniform float uA0,uA1;").replace(OUTF, "{float fr=1.-abs(dot(normal,normalize(vViewPosition)));diffuseColor.a*=mix(uA0,uA1,fr*fr);}\n" + OUTF); };
    m.customProgramCacheKey = () => (k0 ? k0.call(m) : "") + "|" + key; return m;
  }
  // светъл фон за микросцените (без тоново картографиране — съвпада с мъглата)
  function lightBack(ctx, g, a, b, c, r, sc) {
    const T = ctx.T, m = new T.MeshBasicMaterial({ color: 0xffffff, side: T.BackSide, depthWrite: false, fog: false, toneMapped: false }), U = { uA: { value: lin(T, a) }, uB: { value: lin(T, b) }, uW: { value: lin(T, c) } };
    m.onBeforeCompile = sh => { Object.assign(sh.uniforms, U);
      sh.vertexShader = sh.vertexShader.replace("#include <common>", "#include <common>\nvarying vec3 vMP;").replace("#include <begin_vertex>", "#include <begin_vertex>\nvMP=normalize(position);");
      sh.fragmentShader = sh.fragmentShader.replace("#include <common>", "#include <common>\nvarying vec3 vMP;uniform vec3 uA,uB,uW;\n" + NOISE + VOR).replace("#include <color_fragment>",
        "#include <color_fragment>\n{vec3 q=vMP*" + sc.toFixed(1) + "+.6*e3n(vMP*3.);vec3 v=vor(q);float e=1.-smoothstep(.0,.3,v.x);vec3 c=mix(uA,uB,.5+.5*e3f(vMP*5.));c=mix(c,uW,e*.2);diffuseColor.rgb=c;}"); };
    m.customProgramCacheKey = () => "tbBk"; const s = new T.Mesh(new T.SphereGeometry(r, 32, 20), m); s.renderOrder = -1; g.add(s); return s;
  }
  function arrow(ctx, g, hex) {   // стрелка по +y: ствол (мащаб по y) + връх с постоянен размер
    const T = ctx.T, m = new T.MeshPhysicalMaterial({ color: lin(T, hex), roughness: 0.4, clearcoat: ctx.real && !ctx.low ? 0.4 : 0, emissive: lin(T, hex), emissiveIntensity: 0.18, envMapIntensity: ctx.real ? 0.5 : 0.15 });
    const a = new T.Group(), sh = new T.Mesh(ctx.arG[0], m), hd = new T.Mesh(ctx.arG[1], m); a.add(sh, hd); g.add(a); a.userData = { sh, hd }; return a;
  }
  function setArrow(a, base, dir, len, w, ctx) {   // без заемане на памет: ctx._q
    const h = Math.min(len * 0.45, 3.2 * w); a.position.copy(base); ctx._q.setFromUnitVectors(ctx.Y, dir); a.quaternion.copy(ctx._q);
    a.userData.sh.scale.set(w, Math.max(0.01, len - h), w); a.userData.hd.scale.set(w * 2.3, h, w * 2.3); a.userData.hd.position.y = Math.max(0.01, len - h); a.visible = len > 0.3;
  }
  // ================= белтъци (единици nm; рамката на pdbsurf: мембраната в y = 0, цитоплазмата към −y) =================
  // сливане на геометрии (без индекси) с трансформация
  function mergeG(T, parts) {
    const P = [], N = [], m = new T.Matrix4(), nm = new T.Matrix3(), v = new T.Vector3();
    parts.forEach(([g0, mat]) => { const g = g0.index ? g0.toNonIndexed() : g0; if (mat) { g.applyMatrix4(mat); } const p = g.attributes.position.array, n = g.attributes.normal.array; for (let i = 0; i < p.length; i++) { P.push(p[i]); N.push(n[i]); } if (g !== g0) g.dispose(); g0.dispose(); });
    const G = new T.BufferGeometry(); G.setAttribute("position", new T.Float32BufferAttribute(P, 3)); G.setAttribute("normal", new T.Float32BufferAttribute(N, 3)); return G;
  }
  const M4 = (T, x, y, z, rx, rz, sx, sy, sz) => new T.Matrix4().compose(new T.Vector3(x, y, z), new T.Quaternion().setFromEuler(new T.Euler(rx || 0, 0, rz || 0)), new T.Vector3(sx || 1, sy || 1, sz || 1));
  // буца (глобуларен домен): икосаедър с шум
  function lump(T, r, sx, sy, sz, seed, det) {
    const g = new T.IcosahedronGeometry(r, det == null ? 2 : det), p = g.attributes.position, R = RNG(seed), a = [R() * 9, R() * 9, R() * 9], v = new T.Vector3();
    for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i); const n = v.clone().normalize(), k = 1 + 0.13 * Math.sin(n.x * 4.1 + a[0]) * Math.sin(n.y * 3.7 + a[1]) + 0.08 * Math.sin(n.z * 6.3 + a[2] + n.x * 3); v.multiplyScalar(k); p.setXYZ(i, v.x * sx, v.y * sy, v.z * sz); }
    g.computeVertexNormals(); return g;
  }
  // α-спирала (цилиндър), наклонена
  const hel = (T, x, z, h, rx, rz, y) => [new T.CylinderGeometry(0.55, 0.55, h, 8, 1), M4(T, x, y || 0, z, rx, rz)];
  // процедурни форми (nm): същата топология като структурите
  function protGeo(T, kind) {
    const H = [];
    if (kind === "nka") return mergeG(T, [[lump(T, 3.3, 1, 0.8, 0.9, 1), M4(T, 0, 0, 0)], [lump(T, 2.6, 1, 1, 1, 2), M4(T, -1.5, -5.4, 0.3)], [lump(T, 2.3, 1, 1, 1, 3), M4(T, 1.8, -6.8, -0.5)], [lump(T, 1.8, 1, 1.2, 1, 4), M4(T, 0.8, 3.6, 1)]]);
    if (kind === "sglt") return mergeG(T, [[lump(T, 3.0, 1, 0.85, 0.9, 5), M4(T, 0, 0, 0)], [lump(T, 1.3, 1.2, 0.8, 1, 6), M4(T, 0.6, 2.9, 0)]]);
    if (kind === "glut") return mergeG(T, [[lump(T, 2.8, 1, 0.85, 0.9, 7), M4(T, 0, 0, 0)], [lump(T, 1.6, 1.3, 0.7, 1, 8), M4(T, 0, -3.2, 0)]]);
    if (kind === "kir") return mergeG(T, [[lump(T, 2.9, 1, 0.75, 1, 9), M4(T, 0, 0, 0)], [new T.TorusGeometry(2.8, 1.6, 8, 16), M4(T, 0, -5.6, 0, Math.PI / 2)]]);
    if (kind === "gpcr") { for (let i = 0; i < 7; i++) { const a = i / 7 * 6.283; H.push(hel(T, Math.cos(a) * 1.7, Math.sin(a) * 1.7, 4.6, 0.2 * Math.sin(a), 0.2 * Math.cos(a))); } H.push([lump(T, 2.4, 1.3, 0.9, 1.2, 10), M4(T, 0.5, -6.2, 0)]); return mergeG(T, H); }
    if (kind === "aqp") {   // тетрамер: 4 мономера × 6 спирали + 2 полуспирали (NPA)
      for (let q = 0; q < 4; q++) { const cx = (q & 1 ? 1 : -1) * 1.55, cz = (q & 2 ? 1 : -1) * 1.55; for (let i = 0; i < 6; i++) { const a = i / 6 * 6.283 + q; H.push(hel(T, cx + Math.cos(a) * 0.95, cz + Math.sin(a) * 0.95, 4.2, 0.25 * Math.sin(a), 0.25 * Math.cos(a))); }
        H.push([new T.CylinderGeometry(0.45, 0.45, 1.9, 7, 1), M4(T, cx, 0.9, cz, 0.5, 0)], [new T.CylinderGeometry(0.45, 0.45, 1.9, 7, 1), M4(T, cx, -0.9, cz, -0.5, 0)]); }
      return mergeG(T, H);
    }
    if (kind === "nkcc") {   // димер: 2 × 12 TM (по крио-ЕМ на NKCC1) + голям C-краен цитоплазмен домен; малки извънклетъчни бримки
      for (let d = 0; d < 2; d++) { const ox = d ? 2.9 : -2.9; for (let i = 0; i < 12; i++) { const a = i / 12 * 6.283, rx = 2.0, rz = 1.55; H.push(hel(T, ox + Math.cos(a) * rx, Math.sin(a) * rz, 4.8, 0.22 * Math.sin(a * 2 + d), 0.22 * Math.cos(a + d))); }
        H.push([lump(T, 2.6, 1.15, 0.85, 1, 11 + d), M4(T, ox * 0.9, -6.1, d ? 0.6 : -0.6)], [lump(T, 0.9, 1.6, 0.6, 1, 13 + d), M4(T, ox, 2.9, 0)]); }
      return mergeG(T, H);
    }
    if (kind === "enac") {   // тример α β γ: по 2 TM спирали + голям извънклетъчен домен („ръка с топка“)
      for (let s = 0; s < 3; s++) { const a = s / 3 * 6.283, cx = Math.cos(a) * 1.4, cz = Math.sin(a) * 1.4; H.push(hel(T, cx + 0.5, cz, 4.4, 0.3, 0.1), hel(T, cx - 0.4, cz + 0.4, 4.4, -0.2, -0.25));
        H.push([lump(T, 2.2, 0.9, 1.45, 0.9, 20 + s), M4(T, Math.cos(a) * 1.9, 6.2, Math.sin(a) * 1.9)], [lump(T, 1.1, 1, 1, 1, 30 + s), M4(T, Math.cos(a) * 3.4, 4.3, Math.sin(a) * 3.4)]); }
      return mergeG(T, H);
    }
    if (kind === "clc") return mergeG(T, [[lump(T, 2.5, 1, 1, 1, 40), M4(T, -2.2, 0, 0)], [lump(T, 2.5, 1, 1, 1, 41), M4(T, 2.2, 0, 0)], [lump(T, 1.4, 1, 1, 1, 42), M4(T, -2, -3.4, 0)], [lump(T, 1.4, 1, 1, 1, 43), M4(T, 2, -3.4, 0)]]);
    if (kind === "gs") return lump(T, 2.4, 1.2, 1, 1.1, 50);
    return lump(T, 2, 1, 1, 1, 60);
  }
  const PDB = { nka: ["m/mol/cm_nka_x.txt"], sglt: ["m/mol/sglt_c.txt", "m/mol/sglt_n.txt"], kir: ["m/mol/cm_kir_x.txt"], glut: ["m/mol/glut1_c.txt", "m/mol/glut1_n.txt"], gpcr: ["m/mol/gpcr_r.txt"], gs: ["m/mol/gpcr_ga.txt"] };
  // семейство белтъци като InstancedMesh (общи матрици); в реалистичния режим геометрията се заменя с PDB повърхността (същата рамка, същият мащаб)
  function protFam(ctx, g, kind, hex, list, Ek) {
    const T = ctx.T, s = Ek / 1000, mat = pMat(ctx, hex, { ns: 4, na: 0.3, bump: 0.35, ro: 0.42, cc: 0.45, sss: 0.25, edge: 0.15 }), ims = [];
    const mats = list.map(([x, y, z, flip, ry]) => { ctx._q.setFromEuler(ctx._eu.set(flip ? Math.PI : 0, ry || 0, 0)); ctx._s.set(s, s, s); return new T.Matrix4().compose(new T.Vector3(x, y, z), ctx._q.clone(), ctx._s.clone()); });
    const mk = geo => { const im = new T.InstancedMesh(geo, mat, list.length); mats.forEach((m, i) => im.setMatrixAt(i, m)); im.instanceMatrix.needsUpdate = true; im.frustumCulled = false; g.add(im); ims.push(im); return im; };
    const fb = mk(protGeo(T, kind));
    const fam = { mat, ims, mats, base: lin(T, hex), dark: lin(T, "#3a2a33"), pos: list.map(a => new T.Vector3(a[0], a[1], a[2])) };
    if (ctx.real && PDB[kind] && typeof MK !== "undefined" && MK.loadMesh) {
      Promise.all(PDB[kind].map(u => MK.loadMesh(T, u))).then(gs => { if (ctx.dead) return; fb.visible = false; gs.forEach(gg => mk(gg)); }).catch(e => { if (!ctx.dead) console.warn("tubule-3d:", kind, e && e.message); });
    }
    return fam;
  }
  // блок: тъмнее и червен кръст (две тънки кутии) пред белтъка
  function blockX(ctx, g, n) {
    const T = ctx.T, m = new T.MeshPhysicalMaterial({ color: lin(T, C.blk), emissive: lin(T, C.blk), emissiveIntensity: 0.5, roughness: 0.4 }), im = new T.InstancedMesh(new T.BoxGeometry(1, 0.16, 0.16), m, n * 2);
    im.count = 0; im.frustumCulled = false; g.add(im); return im;
  }
  function setBlock(ctx, im, pos, on, sz, dz) {
    let n = 0; if (on > 0.02) pos.forEach(p => { for (let s = -1; s <= 1; s += 2) { ctx._q.setFromAxisAngle(ctx.Z, s * 0.785); ctx._s.set(sz * on, sz * 0.9, sz); ctx._a.copy(p); ctx._a.z += dz; ctx._m.compose(ctx._a, ctx._q, ctx._s); im.setMatrixAt(n++, ctx._m); } });
    im.count = n; im.instanceMatrix.needsUpdate = true;
  }
  // ================= 1 · Бъбрек в разрез (cm, рамката на BodyParts3D, преместена в центъра на бъбрека) =================
  const KC = [-4.5, -7.3, -0.4];   // център на бъбрека (bp_kidR) → начало
  const KSEC = `uniform vec3 uKS,uKU,uKV;uniform float uKR,uKH,uKD,uT,uFl,uMt;uniform sampler2D uKT;
float kh(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
float kn(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(kh(i),kh(i+vec2(1,0)),f.x),mix(kh(i+vec2(0,1)),kh(i+vec2(1,1)),f.x),f.y);}
vec3 capCol(vec3 P,inout float rf,inout vec3 em){
 vec3 d=P-uKS;vec2 q=vec2(dot(d,uKU),dot(d,uKV));float rho=length(q),th=atan(q.y,q.x);
 float Rt=texture2D(uKT,vec2(th/6.2831853+.5,.5)).r*uKR;
 float rel=atan(sin(th-uKH),cos(th-uKH)),ar=abs(rel);
 float n=kn(q*7.)*.6+kn(q*19.)*.4;
 vec3 cCx=vec3(.38,.085,.07),cPy=vec3(.19,.035,.05),cPa=vec3(.48,.2,.21),cFat=vec3(.6,.43,.44),cPel=vec3(.74,.58,.62),cLum=vec3(.26,.15,.17),cA=vec3(.45,.02,.03),cV=vec3(.09,.1,.26);
 float dc=uKD,dS=Rt-rho;                       // глъбина от повърхността
 float rs=Rt*.46;                              // граница на синуса
 vec3 c=cCx*(.82+.36*n);rf=.42;
 float hil=1.-smoothstep(.36,.52,ar);           // хилусът: синусът стига до ръба
 if(dS<.06){c=vec3(.62,.42,.44)*(.9+.2*n);rf=.35;return c;}   // капсула
 // кортекс: гломерули (тъмни точки) и интерлобуларни съдове (радиални линии)
 vec2 gq=q*9.;vec2 gi=floor(gq);float gd=length(fract(gq)-.5-.3*(vec2(kh(gi),kh(gi+3.1))-.5));
 float span=6.2831853-1.5,a=mod(rel+6.2831853,6.2831853)-.75,u=a/span*8.,ph=fract(u)-.5;
 float Rc=Rt-dc,fq=(rho-rs)/max(Rc-rs,.1);
 bool sinus=rho<rs||(hil>.5&&rho<Rt-.35);
 if(!sinus&&a>0.&&a<span&&fq<1.04){
   float hw=.16+.27*clamp(fq,0.,1.);
   if(abs(ph)<hw&&fq>-.1){                       // пирамида: радиални ивици, по-светла папила
     float st=.5+.5*sin(ph*rho*95.+n*2.);c=mix(cPy,cPa,1.-smoothstep(0.,.45,fq))*(.85+.25*st)*(.9+.2*n);rf=.38;c=mix(c,vec3(.13,.07,.36)*(.8+.35*st)*(.9+.2*n),uMt*(1.-smoothstep(.05,1.,fq))*.85);
     float ep=abs(abs(ph)-hw)*rho;if(fq>.96)c=mix(c,cCx*.8,smoothstep(.96,1.04,fq));
   } else {                                      // колона (кортекс между пирамидите) с интерлобарни съдове
     float dv=abs(abs(ph)-.5)*rho;float w=.07;
     if(dv<w){c=mix(cA,cV,step(0.,ph));float pl=.5+.5*sin(rho*9.-uT*uFl*7.);em+=cA*pl*.9*(1.-step(0.,ph));rf=.3;}
   }
   if(abs(fq-1.)*(Rc-rs)<.06&&abs(ph)<hw+.02){c=cA;float pl=.5+.5*sin(th*40.-uT*uFl*7.);em+=cA*pl*.8;rf=.3;}   // дъговидни артерии
   if(fq<0.&&fq>-.16&&abs(ph)<hw+.06){c=cPel*(.9+.2*n);rf=.3;if(fq>-.1&&abs(ph)<hw)c=cLum;}  // малка чашка около папилата
 }
 if(dS<dc&&!(hil>.5&&ar<.55)){
   c=cCx*(.8+.4*n);if(gd<.11)c=mix(c,vec3(.24,.03,.04),1.-smoothstep(.07,.11,gd));
   float il=abs(fract(th*38./6.2831853)-.5);if(il<.04){c=mix(c,cA,.75);float pl=.5+.5*sin(dS*30.+uT*uFl*7.);em+=cA*pl*.5;}
   rf=.45;
 }
 if(sinus){                                       // синус: мазнина, легенче и големи чашки, сегментни съдове
   c=cFat*(.88+.2*n);rf=.55;
   vec2 hd=vec2(cos(uKH),sin(uKH));float al=dot(q,hd),cr=abs(q.x*hd.y-q.y*hd.x);
   float pw=mix(Rt*.34,.42,clamp(al/max(Rt,.1),0.,1.));
   if(cr<pw&&al>-Rt*.32){c=cPel*(.9+.15*n);if(cr<pw-.18)c=cLum*(.9+.2*n);rf=.3;}
   float ia=abs(ph)*rho;if(a>0.&&a<span&&ia<.24&&rho>Rt*.2){c=cPel;if(ia<.12)c=cLum;}
   float va=abs(cr-pw-.22);if(va<.12&&al>0.){c=mix(cA,cV,step(.5,fract(al*.8)));float pl=.5+.5*sin(al*6.-uT*uFl*7.);em+=cA*pl*.6;}
 }
 return c;}`;
  function sKid(ctx) {
    const T = ctx.T, g = new T.Group(), low = ctx.low; g.position.set(-KC[0], -KC[1], -KC[2]);
    const st = { t: 0, ready: false };
    // фронтална равнина през центъра на бъбрека: z = 0 в световни координати (групата е преместена с −KC)
    const clip = [new T.Plane(new T.Vector3(0, 0, -1), 0)];
    const U = { uPn: { value: new T.Vector3(0, 0, 1) }, uPd: { value: 0 }, uKS: { value: new T.Vector3(0, 0, 0) }, uKU: { value: new T.Vector3(1, 0, 0) }, uKV: { value: new T.Vector3(0, 1, 0) },
      uKR: { value: 6 }, uKH: { value: 0 }, uKD: { value: 0.9 }, uT: { value: 0 }, uFl: { value: 1 }, uMt: { value: 0.9 }, uKT: { value: null } };
    const tex = new T.DataTexture(new Uint8Array(128 * 4), 128, 1, T.RGBAFormat); tex.wrapS = T.RepeatWrapping; tex.magFilter = tex.minFilter = T.LinearFilter; U.uKT.value = tex; ctx.kidTex = tex;
    const ld = (u, f) => (typeof MK !== "undefined" && MK.loadMesh ? MK.loadMesh(T, u).then(gg => { if (!ctx.dead) return f(gg.clone()); }).catch(e => { if (!ctx.dead) console.warn("tubule-3d:", u, e && e.message); }) : Promise.resolve());
    // съдове: френелова прозрачност → кръвта вътре се вижда; уретер
    const vM = (hex, key) => fresA(pMat(ctx, hex, { ns: 3, na: 0.2, bump: 0.2, ro: 0.4, cc: 0.4, sss: 0.15 }), { uA0: { value: 0.62 }, uA1: { value: 0.97 } }, key);
    const vess = {}, vMs = [];
    const center = (geo, axis) => {   // средна линия на съда: центроиди на върховете по x
      const P = geo.attributes.position.array, n = P.length / 3; let lo = 1e9, hi = -1e9; for (let i = 0; i < n; i++) { lo = Math.min(lo, P[3 * i]); hi = Math.max(hi, P[3 * i]); }
      const NB = 14, S = new Float32Array(NB * 4); for (let i = 0; i < n; i++) { const b = Math.min(NB - 1, Math.floor((P[3 * i] - lo) / (hi - lo + 1e-6) * NB)); S[4 * b] += P[3 * i]; S[4 * b + 1] += P[3 * i + 1]; S[4 * b + 2] += P[3 * i + 2]; S[4 * b + 3]++; }
      const pts = []; for (let b = 0; b < NB; b++) if (S[4 * b + 3] > 0) pts.push(new T.Vector3(S[4 * b] / S[4 * b + 3], S[4 * b + 1] / S[4 * b + 3], S[4 * b + 2] / S[4 * b + 3]));
      if (axis < 0) pts.reverse(); return spaced(T, pts, 0.1);
    };
    // BodyParts3D дава реалния ход на съдовете, но стената им е ≈3× по-дебела → тръба по средната им линия с истински радиус (a. renalis ≈5–6 mm, v. renalis ≈10–12 mm)
    const smooth = pa => { let q = []; for (let i = 0; i <= 24; i++) q.push(pa.crv.getPointAt(i / 24)); for (let it = 0; it < 4; it++) q = q.map((p, i) => i === 0 || i === q.length - 1 ? p : p.clone().add(q[i - 1]).add(q[i + 1]).multiplyScalar(1 / 3)); return spaced(T, q, 0.1); };
    ld("m/bp_renA.txt", gg => { const pa = smooth(center(gg, -1)); gg.dispose(); const m = new T.Mesh(taper(T, pa.crv, 0.3, 0.26, 64, 14), vM(C.art, "va")); m.renderOrder = 4; g.add(m); vMs.push(m.material); vess.a = pa; });
    ld("m/bp_renV.txt", gg => { const pa = smooth(center(gg, 1)); gg.dispose(); const m = new T.Mesh(taper(T, pa.crv, 0.48, 0.56, 64, 16), vM(C.ven, "vv")); m.renderOrder = 4; g.add(m); vMs.push(m.material); vess.v = pa; });
    const ureM = pMat(ctx, C.ure, { ns: 2, na: 0.25, bump: 0.3, ro: 0.5, cc: 0.3, sss: 0.2, edge: 0.25 }); ld("m/bp_ureR.txt", gg => { gg.computeVertexNormals(); g.add(new T.Mesh(gg, ureM)); });
    // кръв в артерията и вената: брой и скорост ∝ RBF
    const NB = low ? 26 : 40, bA = mInst(ctx, new T.SphereGeometry(0.11, 8, 6), new T.MeshPhysicalMaterial({ color: lin(T, "#c92a2a"), roughness: 0.5, emissive: lin(T, "#c92a2a"), emissiveIntensity: 0.25 }), NB, g);
    const bV = mInst(ctx, new T.SphereGeometry(0.11, 8, 6), new T.MeshPhysicalMaterial({ color: lin(T, "#7a1f35"), roughness: 0.5, emissive: lin(T, "#7a1f35"), emissiveIntensity: 0.2 }), NB, g);
    const R = RNG(5), bp = new Float32Array(NB * 3); for (let k = 0; k < NB; k++) { bp[3 * k] = R(); bp[3 * k + 1] = (R() - 0.5) * 0.5; bp[3 * k + 2] = (R() - 0.5) * 0.5; }
    // бъбрек: реален (ORG), вписан в bp_kidR; в опростения режим — bp_kidR с процедурен материал
    const onKid = (meshes, kp) => {
      meshes.forEach(m => { m.material.clippingPlanes = clip; capPatch(m.material, "kid", U, KSEC, false); m.material.needsUpdate = true; });
      g.updateMatrixWorld(true); const hx = profile(T, meshes, kp, U, tex, vess, lab, g.position); if (U.kInfo) neph = nephron(ctx, g, U.kInfo, lab);
      // съдовете и уретерът — само извън бъбрека (медиално от хилуса; уретерът и под долния полюс), за да не прозират през среза
      if (hx != null) { const pX = new T.Plane(new T.Vector3(1, 0, 0), -(hx - 0.25)); vMs.forEach(m => { m.clippingPlanes = [pX]; m.needsUpdate = true; });
        ureM.clippingPlanes = [pX, new T.Plane(new T.Vector3(0, -1, 0), U.uKS.value.y - U.uKR.value * 0.85)]; ureM.clipIntersection = true; ureM.needsUpdate = true; }
      st.ready = true; if (ctx.msg) { ctx.msg.remove(); ctx.msg = null; }
    };
    ld("m/bp_kidR.txt", gg => {
      gg.computeVertexNormals(); const base = new T.Mesh(gg, pMat(ctx, "#8a3a3a", { ns: 1.2, na: 0.3, bump: 0.35, ro: 0.55, cc: 0.35, sss: 0.15, edge: 0.2 })); g.add(base);
      const simple = () => onKid([base], false);
      if (!ctx.real || !window.ORG || typeof orgKidneyFit !== "function") return simple();
      return orgKidneyFit(T, base, { medial: 1, cutVes: true, cutAdr: true, mat: { clearcoat: 0.45, roughness: 0.66 } }).then(k => {
        if (ctx.dead) { k.userData.dispose(); return; } k.position.sub(g.position); g.add(k); base.visible = false; ctx.kidDispose = k.userData.dispose; const ms = []; k.traverse(o => { if (o.isMesh) ms.push(o); }); onKid(ms, true);
      }).catch(e => { if (!ctx.dead) { console.warn("tubule-3d: kidney", e && e.message); simple(); } });
    });
    const lab = { cortex: new T.Vector3(), pyr: new T.Vector3(), pelvis: new T.Vector3(), renA: new T.Vector3(), renV: new T.Vector3(), ureter: new T.Vector3(1.6, -9, 1), neph: new T.Vector3(), cd: new T.Vector3() };   // световни координати
    let neph = null;
    return { g, st,
      upd(ctx, S, dt) {
        st.t += dt; const fl = 1; U.uT.value = st.t; U.uFl.value = 0.6; U.uMt.value = clamp((num(S.Mp, 1166) - 300) / 900, 0, 1.2); if (neph) neph.upd(ctx, S, st.t);
        const P = ctx._c, nb = Math.round(NB * clamp(fl, 0.08, 1.3) / 1.3);
        [[bA, vess.a], [bV, vess.v]].forEach(([im, pa]) => { if (!pa) { im.count = 0; return; } let n = 0;
          for (let k = 0; k < nb; k++) { const u = (bp[3 * k] + st.t * 0.12 * fl * (im === bA ? 1.4 : 1)) % 1; pathAt(pa, u, P); const sp = im === bA ? 0.42 : 0.9; P.y += bp[3 * k + 1] * sp; P.z += bp[3 * k + 2] * sp; ctx._s.set(1, 1, 1); ctx._m.compose(P, ctx._q.identity(), ctx._s); im.setMatrixAt(n++, ctx._m); }
          im.count = n; im.instanceMatrix.needsUpdate = true; });
      },
      lab(ctx) { if (!st.ready) return; const W = p => ctx._d.copy(p); label(ctx, TT(TX.cortex), W(lab.cortex)); if (neph) label(ctx, TT(TX.nephron), W(lab.neph)); label(ctx, TT(TX.pyr), W(lab.pyr)); label(ctx, TT(TX.pelvis), W(lab.pelvis));
        if (neph) label(ctx, TT(TX.cdL), W(lab.cd)); label(ctx, TT(TX.ureter), W(lab.ureter)); }
    };
  }
  // контур на среза (пресичане на триъгълниците с равнината z = zc) → радиус R(θ) от центъра на синуса; хилусът — от края на артерията
  function profile(T, meshes, kp, U, tex, vess, lab, off) {
    const seg = [], a = new T.Vector3(), b = new T.Vector3(), c = new T.Vector3(), V = [a, b, c];
    meshes.forEach(m => { const ge = m.geometry, P = ge.attributes.position, K = kp && ge.attributes.kpart ? ge.attributes.kpart.array : null, I = ge.index ? ge.index.array : null, n = I ? I.length : P.count, M = m.matrixWorld;
      for (let t = 0; t < n; t += 3) { const i0 = I ? I[t] : t, i1 = I ? I[t + 1] : t + 1, i2 = I ? I[t + 2] : t + 2; if (K && (K[i0] || K[i1] || K[i2])) continue;
        a.fromBufferAttribute(P, i0).applyMatrix4(M); b.fromBufferAttribute(P, i1).applyMatrix4(M); c.fromBufferAttribute(P, i2).applyMatrix4(M);
        const pts = []; for (let e = 0; e < 3; e++) { const p = V[e], q = V[(e + 1) % 3]; if ((p.z < 0) !== (q.z < 0)) { const f = p.z / (p.z - q.z); pts.push(p.x + (q.x - p.x) * f, p.y + (q.y - p.y) * f); } }
        if (pts.length === 4) seg.push(pts); } });
    if (seg.length < 8) return;
    let cx = 0, cy = 0, wt = 0; seg.forEach(s => { const l = Math.hypot(s[2] - s[0], s[3] - s[1]); cx += (s[0] + s[2]) / 2 * l; cy += (s[1] + s[3]) / 2 * l; wt += l; }); cx /= wt; cy /= wt;
    // хилус: най-медиалната точка на контура около височината на центъра (медиалното е +x); центърът на синуса е изместен към него
    let hx = -1e9, hy = cy; seg.forEach(s => { for (let e = 0; e < 4; e += 2) { if (Math.abs(s[e + 1] - cy) < 1.6 && s[e] > hx) { hx = s[e]; hy = s[e + 1]; } } });
    const Sx = cx + (hx - cx) * 0.32, Sy = cy + (hy - cy) * 0.32, N = 128, R = new Float32Array(N); let Rm = 0;
    for (let i = 0; i < N; i++) { const th = (i / N - 0.5) * Math.PI * 2, dx = Math.cos(th), dy = Math.sin(th); let best = 1e9, far = 0;
      for (const s of seg) { const ex = s[2] - s[0], ey = s[3] - s[1], den = dx * ey - dy * ex; if (Math.abs(den) < 1e-9) continue; const wx = s[0] - Sx, wy = s[1] - Sy, t = (wx * ey - wy * ex) / den, u = (wx * dy - wy * dx) / den; if (t > 0.05 && u >= 0 && u <= 1) { if (t < best) best = t; if (t > far) far = t; } }
      R[i] = kp ? (best < 1e8 ? best : 0) : far; /* bp_kidR (опростен) има кухина на синуса → външният контур е най-далечното пресичане */ Rm = Math.max(Rm, R[i]); }
    for (let i = 0; i < N; i++) if (!R[i]) R[i] = (R[(i + N - 1) % N] + R[(i + 1) % N]) / 2;
    const D = tex.image.data; for (let i = 0; i < N; i++) { const v = Math.round(255 * R[i] / Rm); D[4 * i] = D[4 * i + 1] = D[4 * i + 2] = v; D[4 * i + 3] = 255; } tex.needsUpdate = true;
    const thH = Math.atan2(hy - Sy, hx - Sx);
    U.uKR.value = Rm; U.uKS.value.set(Sx, Sy, 0); U.uKH.value = thH; U.uKD.value = clamp(Rm * 0.17, 0.5, 1.1); U.kInfo = { Sx, Sy, R, N, Rm, thH, dc: U.uKD.value };
    // етикети (световни координати)
    const ri = th => R[((Math.round((Math.atan2(Math.sin(th), Math.cos(th)) / (Math.PI * 2) + 0.5) * N) % N) + N) % N], th0 = thH + Math.PI, thP = thH + Math.PI - 0.9;
    lab.cortex.set(Sx + Math.cos(th0) * (ri(th0) - 0.45), Sy + Math.sin(th0) * (ri(th0) - 0.45), 0.05);
    lab.pyr.set(Sx + Math.cos(thP) * ri(thP) * 0.62, Sy + Math.sin(thP) * ri(thP) * 0.62, 0.05);
    lab.pelvis.set(Sx + (hx - Sx) * 0.3, Sy + (hy - Sy) * 0.3, 0.05);
    if (vess.a) { pathAt(vess.a, 0.3, lab.renA).add(off); } if (vess.v) { pathAt(vess.v, 0.7, lab.renV).add(off); }
    return hx;
  }
  // ---------- тубулна тръба с течност: стена (полупрозрачна) + течност по осмолалитет (цвят по върхове) + поток (ивици, скорост ∝ поток) ----------
  function fluidMat(ctx, emi) {
    const T = ctx.T, U = { uT: { value: 0 }, uSp: { value: 1 }, uSc: { value: 1 } };
    const m = new T.MeshPhysicalMaterial({ color: 0xffffff, vertexColors: true, roughness: 0.32, clearcoat: ctx.real && !ctx.low ? 0.5 : 0, clearcoatRoughness: 0.25, emissive: 0xffffff, emissiveIntensity: emi, envMapIntensity: ctx.real ? 0.5 : 0.15 });
    m.onBeforeCompile = sh => { Object.assign(sh.uniforms, U);
      sh.vertexShader = sh.vertexShader.replace("#include <common>", "#include <common>\nvarying float vFu;uniform float uSc;").replace("#include <begin_vertex>", "#include <begin_vertex>\nvFu=uv.x*uSc;");
      sh.fragmentShader = sh.fragmentShader.replace("#include <common>", "#include <common>\nvarying float vFu;uniform float uT,uSp;")
        .replace("#include <color_fragment>", "#include <color_fragment>\n{float f=fract(vFu-uT*uSp);diffuseColor.rgb*=.86+.24*smoothstep(.55,.9,f)*(1.-smoothstep(.9,1.,f));}")
        .replace("#include <emissivemap_fragment>", "#include <emissivemap_fragment>\ntotalEmissiveRadiance*=diffuseColor.rgb;")
        .replace(OUTF, "{float fr=1.-abs(dot(normal,normalize(vViewPosition)));outgoingLight*=1.-.55*fr*fr;}\n" + OUTF); };
    m.customProgramCacheKey = () => "tbFl"; m.userData.U = U; return m;
  }
  // цвят по пръстени: osmF(центърът на пръстена) → цвят; без заемане на памет (ctx._c)
  function paintTube(ctx, geo, osmF) {
    const col = geo.attributes.color, aC = geo.attributes.aC, n = col.count, P = ctx._a;
    for (let i = 0; i < n; i++) { P.set(aC.getX(i), aC.getY(i), aC.getZ(i)); osmCol(ctx.T, osmF(P), ctx._col); col.setXYZ(i, ctx._col.r, ctx._col.g, ctx._col.b); }
    col.needsUpdate = true;
  }
  function withCol(T, g) { g.setAttribute("color", new T.BufferAttribute(new Float32Array(g.attributes.position.count * 3).fill(1), 3)); return g; }
  // ключ на състоянието за пребоядисване (само при промяна)
  const oKey = S => [S.Mp, S.Otal, S.Odct, S.Occd, S.Uosm, S.aqp2].map(v => Math.round(num(v, 0))).join("|") + "|" + Math.round(100 * num(S.aqp2, 0));

  // ================= 1 · един нефрон в пирамидата (в равнината на среза, пред капачката) =================
  function nephron(ctx, g, I, lab) {
    const T = ctx.T, low = ctx.low, span = Math.PI * 2 - 1.5, th = I.thH + 0.75 + 5.5 / 8 * span, er = [Math.cos(th), Math.sin(th)], et = [-Math.sin(th), Math.cos(th)];
    const ri = a => I.R[((Math.round((Math.atan2(Math.sin(a), Math.cos(a)) / (Math.PI * 2) + 0.5) * I.N) % I.N) + I.N) % I.N];
    const Rt = ri(th), rs = Rt * 0.46, Rc = Rt - I.dc, off = g.position, Z = 0.14;
    const rhoQ = q => rs + q * (Rc - rs);   // q: 0 папила … 1 граница с кората; q > 1 — кора
    const P = (rho, tau) => new T.Vector3(I.Sx + er[0] * rho + et[0] * tau - off.x, I.Sy + er[1] * rho + et[1] * tau - off.y, Z - off.z);
    const qOf = v => { const x = v.x + off.x - I.Sx, y = v.y + off.y - I.Sy; return ((x * er[0] + y * er[1]) - rs) / Math.max(0.1, Rc - rs); };
    const dc = I.dc, W = 1.05;   // W: напречен мащаб (cm)
    const seg = {
      pct: [[Rc + 0.3 * dc, -0.32 * W], [Rc + 0.5 * dc, -0.2 * W], [Rc + 0.62 * dc, -0.36 * W], [Rc + 0.45 * dc, -0.5 * W], [Rc + 0.22 * dc, -0.42 * W], [Rc + 0.05 * dc, -0.26 * W], [rhoQ(0.85), -0.22 * W]],
      dtl: [[rhoQ(0.85), -0.22 * W], [rhoQ(0.55), -0.18 * W], [rhoQ(0.3), -0.14 * W], [rhoQ(0.14), -0.1 * W], [rhoQ(0.09), -0.06 * W]],
      atl: [[rhoQ(0.09), -0.06 * W], [rhoQ(0.14), -0.025 * W], [rhoQ(0.3), -0.035 * W], [rhoQ(0.5), -0.045 * W]],
      tal: [[rhoQ(0.5), -0.045 * W], [rhoQ(0.8), -0.06 * W], [Rc, -0.08 * W], [Rc + 0.2 * dc, -0.16 * W], [Rc + 0.28 * dc, -0.22 * W]],
      dct: [[Rc + 0.28 * dc, -0.22 * W], [Rc + 0.45 * dc, -0.1 * W], [Rc + 0.62 * dc, -0.16 * W], [Rc + 0.72 * dc, -0.04 * W], [Rc + 0.6 * dc, 0.05 * W]],
      cd: [[Rc + 0.6 * dc, 0.05 * W], [Rc + 0.3 * dc, 0.07 * W], [Rc, 0.06 * W], [rhoQ(0.5), 0.04 * W], [rhoQ(0.15), 0.015 * W], [rs - 0.04, 0]]
    };
    const RAD = { pct: 0.11, dtl: 0.062, atl: 0.062, tal: 0.08, dct: 0.088, cd: 0.095 }, grp = new T.Group(); g.add(grp);
    const tubes = {};
    Object.keys(seg).forEach(k => {
      const crv = new T.CatmullRomCurve3(seg[k].map(a => P(a[0], a[1])), false, "centripetal"), n = low ? 40 : 70, geo = withCol(T, tubeGeo(T, crv, n, low ? 8 : 10, false));
      if (k === "cd") { const pa = geo.attributes.position, ac = geo.attributes.aC, v = ctx._b; for (let i = 0; i < pa.count; i++) { const f = Math.floor(i / ((low ? 8 : 10) + 1)) / n; v.set(pa.getX(i) - ac.getX(i), pa.getY(i) - ac.getY(i), pa.getZ(i) - ac.getZ(i)).multiplyScalar(RAD.cd * (1 + 0.9 * f * f)); pa.setXYZ(i, ac.getX(i) + v.x, ac.getY(i) + v.y, ac.getZ(i) + v.z); } }
      const m = fluidMat(ctx, 0.22); m.userData.U.uSc.value = crv.getLength() / 0.25;
      if (k !== "cd") { const pa = geo.attributes.position, ac = geo.attributes.aC; for (let i = 0; i < pa.count; i++) pa.setXYZ(i, ac.getX(i) + (pa.getX(i) - ac.getX(i)) * RAD[k], ac.getY(i) + (pa.getY(i) - ac.getY(i)) * RAD[k], ac.getZ(i) + (pa.getZ(i) - ac.getZ(i)) * RAD[k]); }
      geo.computeVertexNormals();
      const mesh = new T.Mesh(geo, m); mesh.renderOrder = 3; grp.add(mesh); tubes[k] = { mesh, m, geo };
    });
    // гломерул (капсула + кълбо): матово, без осмолалитет
    const gm = new T.Mesh(new T.SphereGeometry(0.17, 24, 16), pMat(ctx, "#b8606c", { ns: 18, na: 0.4, bump: 0.5, ro: 0.5, cc: 0.3, sss: 0.3, crumple: 0.025, cf: 30 })); gm.position.copy(P(Rc + 0.3 * dc - 0.12, -0.4 * W)); grp.add(gm);
    lab.neph.copy(P(Rc + 0.75 * dc, -0.62 * W)).add(off); lab.cd.copy(P(rhoQ(0.25), 0.3 * W)).add(off);
    let key = "";
    return {
      upd(ctx, S, t) {
        const k2 = oKey(S); if (k2 !== key) { key = k2;
          const Mp = num(S.Mp, 1166), Ot = num(S.Otal, 100), Od = num(S.Odct, 60), Oc = num(S.Occd, 300), Uo = num(S.Uosm, 590), iso = q => 300 + (Mp - 300) * clamp(1 - q, 0, 1);
          paintTube(ctx, tubes.pct.geo, () => 300);
          paintTube(ctx, tubes.dtl.geo, v => iso(qOf(v)));
          paintTube(ctx, tubes.atl.geo, v => iso(qOf(v)) - 0.06 * (Mp - 300));
          paintTube(ctx, tubes.tal.geo, v => { const q = qOf(v), a = iso(0.5) - 0.12 * (Mp - 300); return q >= 1 ? Ot : a + (Ot - a) * clamp((q - 0.5) / 0.5, 0, 1); });
          paintTube(ctx, tubes.dct.geo, v => Od + (Ot - Od) * clamp(1 - (qOf(v) - 1) * 2, 0, 1));
          paintTube(ctx, tubes.cd.geo, v => { const q = qOf(v); return q >= 1 ? Oc : Uo + (Oc - Uo) * clamp(q, 0, 1); });
        }
        const fP = num(S.fPct, 125), fO = num(S.fPctOut, 44), fT = num(S.fTip, 23), fC = num(S.fCcd, 5), V = num(S.V, 0.85), sp = f => clamp(f / 30, 0.03, 3);
        const SP0 = { pct: sp((fP + fO) / 2), dtl: sp((fO + fT) / 2), atl: sp(fT), tal: sp(fT), dct: sp((fT + fC) / 2), cd: sp(Math.max(V * 4, fC)) };
        Object.keys(tubes).forEach(k => { const U = tubes[k].m.userData.U; U.uT.value = t; U.uSp.value = SP0[k]; });
      }
    };
  }
  // ================= 2, 4, 6 · епител в µm (срез z = 0): клетки, четков ръб, ядра, митохондрии, БМ, капиляр, белтъци, йони =================
  const CELLS = `uniform float uH,uMi,uMz,uVes;uniform vec3 uCy,uCm;
float kh2(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
float kn2(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(kh2(i),kh2(i+vec2(1,0)),f.x),mix(kh2(i+vec2(0,1)),kh2(i+vec2(1,1)),f.x),f.y);}
vec3 capCol(vec3 P,inout float rf,inout vec3 em){
 float y=P.y/uH,n=kn2(P.xy*1.3)*.6+kn2(P.xy*3.7)*.4;vec3 c=uCy*(.84+.26*n);rf=.55;
 vec2 gq=P.xy*1.7;vec2 gi=floor(gq);float gd=length(fract(gq)-.5-.35*(vec2(kh2(gi),kh2(gi+7.))-.5));
 if(y>.7&&y<.95)c=mix(c,uCm*1.35,(1.-smoothstep(.07,.13,gd))*uVes*.6);
 float xm=P.x*1.2+.7*kn2(vec2(P.y*.3,P.x*.15)),id=floor(xm),fx=abs(fract(xm)-.5),ym=P.y*.26+kh2(vec2(id,3.))*3.,fy=fract(ym);
 float rod=(1.-smoothstep(.15,.24,fx))*smoothstep(.03,.12,fy)*(1.-smoothstep(.8,.92,fy));
 float zone=(1.-smoothstep(uMz-.1,uMz,y))*smoothstep(.02,.06,y);
 float cr=.82+.18*step(.5,fract(P.y*5.+kh2(vec2(id,5.))));
 c=mix(c,uCm*(.7+.4*n)*cr,clamp(rod*zone*uMi*.75,0.,.8));
 c=mix(c,uCy*1.15,smoothstep(.93,.99,y)*.5);
 return c;}`;
  const NUCS = `float kh3(vec3 p){return fract(sin(dot(p,vec3(127.1,311.7,74.7)))*43758.5453);}
float kn3(vec3 p){vec3 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(mix(kh3(i),kh3(i+vec3(1,0,0)),f.x),mix(kh3(i+vec3(0,1,0)),kh3(i+vec3(1,1,0)),f.x),f.y),mix(mix(kh3(i+vec3(0,0,1)),kh3(i+vec3(1,0,1)),f.x),mix(kh3(i+vec3(0,1,1)),kh3(i+vec3(1,1,1)),f.x),f.y),f.z);}
uniform vec3 uNc;uniform float uNr;
vec3 capCol(vec3 P,inout float rf,inout vec3 em){vec3 c=uNc*(.85+.3*kn3(P*2.2));float h=smoothstep(.55,.75,kn3(P*3.1+4.));c*=1.-.35*h;rf=.6;return c;}`;
  const CT = {   // тип клетка: височина, ширина, микровили, митохондрии, ядро, цвят
    pct: { H: 16, W: 11, mv: 2.8, mvD: 1.5, mi: 1.0, mz: 0.78, ves: 1, nY: 0.42, nR: 2.7, col: C.pctC },
    tal: { H: 11, W: 10, mv: 0.7, mvD: 0.35, mi: 1.25, mz: 0.9, ves: 0.3, nY: 0.62, nR: 2.3, col: C.talC },
    cd: { H: 10, W: 9.5, mv: 0.45, mvD: 0.25, mi: 0.3, mz: 0.5, ves: 0, nY: 0.45, nR: 2.5, col: C.cdC }
  };
  const EK = 160;   // увеличение на белтъците (nm → µm × 160)
  function sCell(ctx, type) {
    const T = ctx.T, g = new T.Group(), low = ctx.low, R = RNG(type === "pct" ? 31 : type === "tal" ? 32 : 33), V = (x, y, z) => new T.Vector3(x, y, z), K = CT[type];
    const H = K.H, W = K.W, NC = 4, D = W, X0 = -NC * W / 2, cx = i => X0 + (i + 0.5) * W, s = EK / 1000;
    g.add(new T.HemisphereLight(0xffffff, lin(T, "#a08a95"), 0.32)); { const d = new T.DirectionalLight(0xffffff, 0.85); d.position.set(-4, 8, 6); g.add(d); } { const d2 = new T.DirectionalLight(lin(T, "#ffe3ea"), 0.35); d2.position.set(4, -3, -6); g.add(d2); }
    // тъмен графитен фон (както в другите теми): на светлия фон водата, микровилите и йоните не се четяха
    lightBack(ctx, g, "#2b262b", "#1d1a1e", "#3a3238", 700, 4);
    const fog = new T.Fog(new T.Color("#211d21"), 90, 360);
    const clip = [new T.Plane(V(0, 0, -1), 0)];
    // ---- клетки: два реда (предният е срязан в z = 0 → вътрешността в капачката) ----
    const cU = { uPn: { value: V(0, 0, 1) }, uPd: { value: 0 }, uH: { value: H }, uMi: { value: K.mi }, uMz: { value: K.mz }, uVes: { value: K.ves }, uCy: { value: lin(T, K.col) }, uCm: { value: lin(T, C.mito) } };
    const cm = capPatch(pMat(ctx, K.col, { ns: 0.5, na: 0.25, bump: 0.3, ro: 0.55, cc: 0.15, sss: 0.3, clip, edge: 0.2, crumple: 0.18, cf: 0.45 }), "cell", cU, CELLS, false);
    const cg = rbox(T, W - 0.25, H, D - 0.25, 1.3, 14, 14, 14);
    for (let r = 0; r < 2; r++) for (let i = 0; i < NC; i++) { const m = new T.Mesh(cg, cm); m.position.set(cx(i) + (R() - 0.5) * 0.2, H / 2, -r * D); m.scale.y = 1 + (R() - 0.5) * 0.04; g.add(m); }
    // ядра (само в срязания ред)
    const nU = { uPn: cU.uPn, uPd: cU.uPd, uNc: { value: lin(T, C.nuc) }, uNr: { value: K.nR } };
    const nm = capPatch(pMat(ctx, C.nuc, { ns: 1.2, na: 0.35, bump: 0.3, ro: 0.5, cc: 0.2, sss: 0.2, clip }), "nuc", nU, NUCS, false), ng = new T.SphereGeometry(K.nR, 24, 16);
    for (let i = 0; i < NC; i++) { const m = new T.Mesh(ng, nm); m.position.set(cx(i) + (R() - 0.5) * 1.2, H * K.nY, -0.6); m.scale.set(1, type === "pct" ? 1.15 : 0.95, 1); g.add(m); }
    // базална мембрана (срязана) и интерстициум
    const bmM = capPatch(pMat(ctx, C.bm, { ns: 1.5, na: 0.3, bump: 0.2, ro: 0.6, clip }), "bm", { uPn: cU.uPn, uPd: cU.uPd }, "vec3 capCol(vec3 P,inout float rf,inout vec3 em){rf=.6;return vec3(.55,.33,.45);}", false);
    { const m = new T.Mesh(new T.BoxGeometry(NC * W + 2, 0.35, 2 * D + 1, 1, 1, 1), bmM); m.position.set(0, -1.25, -D / 2 - 0.5); g.add(m); }
    // ---- микровили (четков ръб): инстанции върху апикалната повърхност; ред по ръба на среза ----
    const mvN = Math.round(NC * W * (1.5 * D) * K.mvD * (low ? 0.55 : 1)), mvG = new T.CylinderGeometry(0.09, 0.1, 1, 6, 1).translate(0, 0.5, 0);
    const mv = mInst(ctx, mvG, pMat(ctx, C.bb, { ns: 2, na: 0.2, bump: 0, ro: 0.45, cc: 0.3, sss: 0.35 }), mvN + 200, g), keep = [];
    const apX = [];   // x на апикалните белтъци (без микровили там в ръба)
    // ---- белтъци по тип ----
    const fam = {}, lab = {}, P = [];   // P: позиции за пътищата
    const ap = (x) => [x, H + 0.05, -0.65, 0], bl = (x) => [x, -0.05, -0.65, 1];
    if (type === "pct") {
      fam.sglt = protFam(ctx, g, "sglt", C.sglt, [0, 1, 2, 3].map(i => ap(cx(i) - 2.2)), EK); fam.aqA = protFam(ctx, g, "aqp", C.aqp, [0, 1, 2, 3].map(i => ap(cx(i) + 2.3)), EK);
      fam.nka = protFam(ctx, g, "nka", C.nka, [0, 1, 2, 3].map(i => bl(cx(i) - 2.6)), EK); fam.glut = protFam(ctx, g, "glut", C.glut, [0, 1, 2, 3].map(i => bl(cx(i) + 0.8)), EK);
      fam.aqB = protFam(ctx, g, "aqp", C.aqp, [0, 1, 2, 3].map(i => bl(cx(i) + 3.4)), EK);
      [fam.sglt, fam.aqA].forEach(f => f.pos.forEach(p => apX.push(p.x)));
    } else if (type === "tal") {
      fam.nkcc = protFam(ctx, g, "nkcc", C.nkcc, [0, 1, 2, 3].map(i => ap(cx(i) - 1.8)), EK); fam.kir = protFam(ctx, g, "kir", C.romk, [0, 1, 2, 3].map(i => ap(cx(i) + 2.4)), EK);
      fam.nka = protFam(ctx, g, "nka", C.nka, [0, 1, 2, 3].map(i => bl(cx(i) - 2.2)), EK); fam.clc = protFam(ctx, g, "clc", C.clc, [0, 1, 2, 3].map(i => bl(cx(i) + 1.6)), EK);
      [fam.nkcc, fam.kir].forEach(f => f.pos.forEach(p => apX.push(p.x)));
    } else {
      fam.enac = protFam(ctx, g, "enac", C.enac, [0, 1, 2, 3].map(i => ap(cx(i) - 2.6)), EK); fam.kir = protFam(ctx, g, "kir", C.romk, [0, 1, 2, 3].map(i => ap(cx(i) + 3.0)), EK);
      fam.nka = protFam(ctx, g, "nka", C.nka, [0, 1, 2, 3].map(i => bl(cx(i) - 2.4)), EK); fam.v2 = protFam(ctx, g, "gpcr", C.v2r, [0, 1, 2, 3].map(i => bl(cx(i) + 0.4)), EK);
      fam.gs = protFam(ctx, g, "gs", C.gs, [0, 1, 2, 3].map(i => [cx(i) + 0.4, 1.25, -0.65, 1]), EK);
      fam.aqB = protFam(ctx, g, "aqp", C.aqp, [0, 1, 2, 3].map(i => bl(cx(i) + 3.2)), EK);
      [fam.enac, fam.kir].forEach(f => f.pos.forEach(p => apX.push(p.x)));
    }
    // микровили: по повърхността (z ≤ −1.4) и един ред по ръба на среза (z ≈ −0.35), без местата на апикалните белтъци
    { let n = 0; const put = (x, z, h) => { ctx._s.set(1, h, 1); ctx._q.setFromEuler(ctx._eu.set((R() - 0.5) * 0.12, 0, (R() - 0.5) * 0.12)); ctx._a.set(x, H - 0.15, z); ctx._m.compose(ctx._a, ctx._q, ctx._s); mv.setMatrixAt(n++, ctx._m); };
      for (let k = 0; k < mvN; k++) { const x = X0 + 0.4 + R() * (NC * W - 0.8), z = -1.4 - R() * (1.5 * D - 1.4), fx = ((x - X0) % W) / W; if (fx < 0.05 || fx > 0.95) continue; put(x, z, K.mv * (0.8 + 0.4 * R())); }
      const step = type === "pct" ? 0.32 : 0.9; for (let x = X0 + 0.5; x < -X0 - 0.5 && n < mvN + 199; x += step) { const fx = ((x - X0) % W) / W; if (fx < 0.06 || fx > 0.94 || apX.some(a => Math.abs(a - x) < 1.3)) continue; put(x + (R() - 0.5) * 0.1, -0.35 - R() * 0.5, K.mv * (0.85 + 0.3 * R())); }
      mv.count = n; mv.instanceMatrix.needsUpdate = true; }
    // ресничка (главна клетка): по една в средата на апикалната повърхност
    if (type === "cd") { const m = pMat(ctx, C.cdC, { ns: 2, na: 0.2, ro: 0.4, cc: 0.4, sss: 0.3, edge: 0.2 }); for (let i = 0; i < NC; i++) { const x = cx(i) + 0.3, z = -D * 0.55, crv = new T.CatmullRomCurve3([V(x, H - 0.2, z), V(x + 0.3, H + 2.2, z + 0.2), V(x + 1.2, H + 4.6, z + 0.6), V(x + 2.6, H + 6.3, z + 0.4)]); g.add(new T.Mesh(taper(T, crv, 0.16, 0.11, 24, 6), m)); } }
    // ---- капиляр (перитубулен) с еритроцити ----
    const capY = -6.8, capZ = -6, capR = 3.4, capL = NC * W + 16;
    { const m = fresA(pMat(ctx, C.endo, { ns: 1.4, na: 0.3, bump: 0.3, ro: 0.4, cc: 0.4, sss: 0.3, pat: 1, ps: 0.35, c2: "#b88a98", k: 0.5 }), { uA0: { value: 0.32 }, uA1: { value: 0.96 } }, "capw");
      const t = new T.Mesh(new T.CylinderGeometry(capR, capR, capL, low ? 28 : 40, 1, true), m); t.rotation.z = Math.PI / 2; t.position.set(0, capY, capZ); t.renderOrder = 4; g.add(t); }
    const NR = low ? 8 : 12, rbc = mInst(ctx, rbcGeo(T, 6, low ? 18 : 26), rbcMat(ctx), NR, g), rbP = new Float32Array(NR * 3); for (let k = 0; k < NR; k++) { rbP[3 * k] = R(); rbP[3 * k + 1] = (R() - 0.5) * 2.4; rbP[3 * k + 2] = R() * 6; }
    // ---- пътища на частиците (изчислени от позициите на белтъците) ----
    const NPm = 12, lumY = H + K.mv + 1.2;
    const mkFlow = (kind, hex, size, N, paths, rot) => { const pl = PL(paths.length, NPm); paths.forEach((pts, k) => { pts.forEach((p, j) => plPut(pl, k, j, p.x, p.y, p.z)); plFin(pl, k, pts.length); });
      return { im: molMesh(ctx, kind, hex, N, size, g), pl, np: paths.length, N, ph: Float32Array.from({ length: N }, () => R()), ax: randAxes(R, N), rot: rot !== false }; };
    const lum = x => V(x + (R() - 0.5) * 6, lumY + 1 + R() * 6, -0.6 - R() * 2.5), cyt = (x, f) => V(x + (R() - 0.5) * 2, H * f, -0.5 - R() * 0.4), into = (p, dy) => V(p.x + (R() - 0.5) * 0.6, p.y + dy, p.z);
    const toCap = x => V(x + (R() - 0.5) * 3, capY + capR * 0.85, capZ + 2.2), isti = x => V(x + (R() - 0.5) * 2.5, -2.6 - R() * 0.8, -1.5 - R() * 1.5);
    const pthIn = (a, b) => [lum(a.x), into(a, 2.2), into(a, 0.3), into(a, -1.2), cyt(a.x * 0.6 + b.x * 0.4, 0.62), cyt(a.x * 0.3 + b.x * 0.7, 0.3), into(b, 1.3), into(b, 0), into(b, -1.2), isti(b.x), toCap(b.x)];
    const tj = i => X0 + (i + 1) * W;   // латерални межди (плътни връзки)
    const pthPara = x => [lum(x), V(x, H + 0.6, -0.5), V(x, H - 0.4, -0.5), V(x + 0.05, H * 0.5, -0.5), V(x, 0.6, -0.5), V(x, -0.6, -0.5), isti(x), toCap(x)];
    const flows = [];
    const many = (n, f) => { const a = []; for (let k = 0; k < n; k++) a.push(f(k)); return a; };
    if (type === "pct") {
      flows.push({ k: "na", f: mkFlow("na", C.na, 0.85, 40, many(12, k => pthIn(fam.sglt.pos[k % 4], fam.nka.pos[k % 4]))), v: S => 26 * num(S.naP, 65) / 65, sp: 0.07 });
      flows.push({ k: "k", f: mkFlow("k", C.k, 0.78, 20, many(8, k => { const b = fam.nka.pos[k % 4]; return [isti(b.x), into(b, -1.2), into(b, 0), into(b, 1.3), cyt(b.x + 1, 0.35), cyt(b.x + 2, 0.5)]; })), v: S => 17 * num(S.naP, 65) / 65, sp: 0.08 });
      flows.push({ k: "glc", f: mkFlow("glc", C.glc, 0.8, 18, many(8, k => pthIn(fam.sglt.pos[k % 4], fam.glut.pos[k % 4]))), v: S => 12 * num(S.fPct, 125) / 125, sp: 0.06 });
      flows.push({ k: "h2o", f: mkFlow("h2o", C.h2o, 0.78, 50, many(16, k => k % 4 === 3 ? pthPara(tj(k % 3)) : pthIn(fam.aqA.pos[k % 4], fam.aqB.pos[k % 4]))), v: S => 36 * clamp((num(S.fPct, 125) - num(S.fPctOut, 44)) / 81, 0, 1.5), sp: 0.09 });
      lab.a = fam.sglt.pos[1]; lab.b = fam.nka.pos[2]; lab.c = fam.glut.pos[3]; lab.bb = V(cx(0) + 1, H + K.mv + 0.3, -0.4);
    } else if (type === "tal") {
      flows.push({ k: "na", f: mkFlow("na", C.na, 0.85, 24, many(8, k => pthIn(fam.nkcc.pos[k % 4], fam.nka.pos[k % 4]))), v: S => 18 * num(S.nkcc2, 1), sp: 0.07 });
      flows.push({ k: "k", f: mkFlow("k", C.k, 0.78, 18, many(8, k => { const a = fam.nkcc.pos[k % 4], b = fam.kir.pos[k % 4]; return [lum(a.x), into(a, 2.2), into(a, 0.3), into(a, -1.2), cyt((a.x + b.x) / 2, 0.72), into(b, -1.2), into(b, 0), into(b, 1.5), lum(b.x)]; })), v: S => 12 * num(S.nkcc2, 1), sp: 0.07 });
      flows.push({ k: "cl", f: mkFlow("cl", C.cl, 0.78, 36, many(8, k => pthIn(fam.nkcc.pos[k % 4], fam.clc.pos[k % 4]))), v: S => 30 * num(S.nkcc2, 1), sp: 0.07 });
      flows.push({ k: "ca", f: mkFlow("ca", C.ca, 0.8, 8, many(3, k => pthPara(tj(k)))), v: S => 6 * num(S.nkcc2, 1), sp: 0.06 });
      flows.push({ k: "mg", f: mkFlow("ca", C.mg, 0.8, 8, many(3, k => pthPara(tj(k) + 0.02))), v: S => 6 * num(S.nkcc2, 1), sp: 0.055 });
      lab.a = fam.nkcc.pos[1]; lab.b = fam.kir.pos[2]; lab.c = fam.nka.pos[0]; lab.tj = V(tj(1), H - 0.4, -0.4);
    } else {
      flows.push({ k: "h2o", f: mkFlow("h2o", C.h2o, 0.78, 50, many(12, k => pthIn(fam.kir.pos[k % 4].clone().setX(fam.kir.pos[k % 4].x - 2.4), fam.aqB.pos[k % 4]))), v: S => 40 * num(S.aqp2, 0.42) * clamp(0.3 + (num(S.Mp, 1166) - 300) / 1100, 0.3, 1.2), sp: 0.09 });
      flows.push({ k: "na", f: mkFlow("na", C.na, 0.85, 16, many(8, k => pthIn(fam.enac.pos[k % 4], fam.nka.pos[k % 4]))), v: S => 10 * clamp(num(S.enac, 1), 0, 2), sp: 0.06 });
      flows.push({ k: "k", f: mkFlow("k", C.k, 0.78, 14, many(8, k => { const a = fam.nka.pos[k % 4], b = fam.kir.pos[k % 4]; return [isti(a.x), into(a, -1.2), into(a, 0), into(a, 1.3), cyt((a.x + b.x) / 2, 0.5), cyt(b.x, 0.85), into(b, -1.2), into(b, 0), into(b, 1.5), lum(b.x)]; })), v: S => 8 * clamp(num(S.enac, 1), 0, 2), sp: 0.06 });
      flows.push({ k: "adh", f: mkFlow("adh", C.adh, 0.6, 10, many(4, k => { const b = fam.v2.pos[k]; return [V(b.x + (R() - 0.5) * 4, capY + capR * 0.6, capZ + 2.5), isti(b.x), V(b.x, -1.9, -0.65)]; }), true), v: S => 10 * clamp(num(S.p && S.p.adh, 2.5) / 10, 0, 1), sp: 0.05, hold: 1 });
      flows.push({ k: "camp", f: mkFlow("camp", C.camp, 0.55, 24, many(8, k => { const b = fam.gs.pos[k % 4]; return [V(b.x, 2.2, -0.6), cyt(b.x, 0.35), cyt(b.x + (R() - 0.5) * 3, 0.55), cyt(b.x + (R() - 0.5) * 4, 0.72)]; })), v: S => 22 * num(S.aqp2, 0.42), sp: 0.08 });
      lab.a = fam.v2.pos[1]; lab.b = fam.enac.pos[2]; lab.c = fam.kir.pos[3];
    }
    // ---- стрелки: посока и големина на преноса (дължина ∝ потока от модела); пред среза, до съответния белтък ----
    const AW = 0.3, aIn = H + K.mv + 3.6, arrows = [], dn = V(0, -1, 0), up = V(0, 1, 0);
    const mkAr = (hex, p, kind, v) => { const x = p.x + 1.15, o = kind === "in" ? { b: V(x, aIn, 0.45), d: dn, L: aIn - H - 0.5 } : kind === "out" ? { b: V(x, -0.7, 0.45), d: dn, L: 2.7 } : { b: V(x, H + 0.6, 0.45), d: up, L: K.mv + 2.8 }; arrows.push({ a: arrow(ctx, g, hex), b: o.b, d: o.d, L: o.L, v, l: 0 }); };
    if (type === "pct") { mkAr(C.na, fam.sglt.pos[1], "in", S => num(S.naP, 65) / 65); mkAr(C.h2o, fam.aqA.pos[2], "in", S => clamp((num(S.fPct, 125) - num(S.fPctOut, 44)) / 81, 0, 1.3));
      mkAr(C.na, fam.nka.pos[1], "out", S => num(S.naP, 65) / 65); mkAr(C.glc, fam.glut.pos[2], "out", S => num(S.fPct, 125) / 125); }
    else if (type === "tal") { mkAr(C.na, fam.nkcc.pos[1], "in", S => num(S.nkcc2, 1)); mkAr(C.k, fam.kir.pos[2], "back", S => num(S.nkcc2, 1));
      mkAr(C.na, fam.nka.pos[1], "out", S => num(S.nkcc2, 1)); mkAr(C.cl, fam.clc.pos[2], "out", S => num(S.nkcc2, 1)); }
    else { mkAr(C.na, fam.enac.pos[1], "in", S => clamp(num(S.enac, 1), 0, 1.3)); mkAr(C.k, fam.kir.pos[2], "back", S => clamp(num(S.enac, 1), 0, 1.3));
      mkAr(C.h2o, fam.aqB.pos[1], "out", S => clamp(num(S.aqp2, 0.42) * 1.6, 0, 1.3)); mkAr(C.na, fam.nka.pos[3], "out", S => clamp(num(S.enac, 1), 0, 1.3)); }
    // ---- везикули с AQP2 (само главна клетка): част от тях се вграждат апикално ∝ aqp2 ----
    let ves = null;
    if (type === "cd") {
      const NV = 12, vM = pMat(ctx, "#bfe6ec", { ns: 3, na: 0.15, ro: 0.3, cc: 0.5, sss: 0.35, edge: 0.25 }), vim = mInst(ctx, new T.SphereGeometry(0.62, 16, 12), vM, NV, g);
      const aM = pMat(ctx, C.aqp, { ns: 4, na: 0.3, bump: 0.3, ro: 0.42, cc: 0.45, sss: 0.25 }), aG = protGeo(T, "aqp"), aim = mInst(ctx, aG, aM, NV * 2, g), dim = mInst(ctx, new T.SphereGeometry(0.16, 8, 6), aM, NV * 5, g);
      const rk = Float32Array.from({ length: NV }, (_, k) => (k + R() * 0.8) / NV), home = [], top = [], f = new Float32Array(NV);
      for (let k = 0; k < NV; k++) { const i = k % NC, x = cx(i) - 2.6 + 5.2 * ((k / NC | 0) / 2) + (R() - 0.5) * 0.6; home.push(V(x, H * (0.6 + 0.22 * R()), -0.7)); top.push(V(x, H - 0.25, -0.7)); }
      ves = { vim, aim, dim, rk, home, top, f, NV };
      lab.ves = home[5]; lab.aq = top[6].clone().setY(H + 0.8);
    }
    // ---- „+“ в лумена (ДВС: положителен лумен) ----
    let plus = null;
    if (type === "tal") { const cv = document.createElement("canvas"); cv.width = cv.height = 64; const c2 = cv.getContext("2d"); c2.strokeStyle = "#495057"; c2.lineWidth = 9; c2.lineCap = "round"; c2.beginPath(); c2.moveTo(14, 32); c2.lineTo(50, 32); c2.moveTo(32, 14); c2.lineTo(32, 50); c2.stroke();
      ctx.plusT = new T.CanvasTexture(cv); const NP = 10; plus = []; for (let k = 0; k < NP; k++) { const sp = new T.Sprite(new T.SpriteMaterial({ map: ctx.plusT, transparent: true, depthWrite: false })); sp.scale.set(1.1, 1.1, 1); sp.position.set(X0 + 2 + R() * (NC * W - 4), H + 2.4 + R() * 3, -1 - R() * 4); g.add(sp); plus.push(sp); }
      lab.lp = V(cx(2) + 2, H + 4.5, -2); }
    const blk = blockX(ctx, g, 4);
    const st = { t: 0 };
    return { g, fog, cam: [0.5, 600],
      upd(ctx, S, dt) {
        st.t += dt; const t = st.t, P0 = ctx._a;
        // поток в капиляра
        { let n = 0; for (let k = 0; k < NR; k++) { const x = -capL / 2 + ((rbP[3 * k] + t * 0.05) % 1) * capL; ctx._b.set(x, capY + rbP[3 * k + 1], capZ + rbP[3 * k + 1] * 0.5); ctx._q.setFromEuler(ctx._eu.set(rbP[3 * k + 2], 0.3, Math.PI / 2 + 0.3 * Math.sin(rbP[3 * k + 2] + t))); ctx._s.set(1, 1, 1); ctx._m.compose(ctx._b, ctx._q, ctx._s); rbc.setMatrixAt(n++, ctx._m); } rbc.count = n; rbc.instanceMatrix.needsUpdate = true; }
        flows.forEach(F => { const f = F.f, n = Math.min(f.N, Math.round(F.v(S))); let c = 0;
          for (let k = 0; k < n; k++) { const pk = k % f.np; let u = (f.ph[k] + t * F.sp * (0.8 + 0.4 * f.ph[(k + 3) % f.N])) % 1; if (F.hold) u = Math.min(1, u * 1.4);
            plAt(f.pl, pk, u, P0); const sc = u < 0.06 ? u / 0.06 : u > 0.94 ? (1 - u) / 0.06 : 1; putMol(ctx, f.im, c++, P0, k, t, f.ax, Math.max(0.05, sc)); }
          f.im.count = c; f.im.instanceMatrix.needsUpdate = true; });
        arrows.forEach(A => { const tg = A.L * clamp(A.v(S), 0, 1.3) / 1.3; A.l += (tg - A.l) * Math.min(1, dt * 3); setArrow(A.a, A.b, A.d, A.l, AW, ctx); });
        // блок: NKCC2 (ДВС) или ENaC (СК) при < 0,3
        if (type === "tal") { const b = clamp((0.35 - num(S.nkcc2, 1)) / 0.2, 0, 1); fam.nkcc.mat.color.copy(fam.nkcc.base).lerp(fam.nkcc.dark, 0.6 * b); setBlock(ctx, blk, fam.nkcc.pos, b, 2.6, 1.6); }
        else if (type === "cd") { const b = clamp((0.35 - num(S.enac, 1)) / 0.2, 0, 1); fam.enac.mat.color.copy(fam.enac.base).lerp(fam.enac.dark, 0.6 * b); setBlock(ctx, blk, fam.enac.pos, b, 2.4, 1.6); }
        else { const b = 0; setBlock(ctx, blk, [], b, 1, 0); }
        if (plus) { const a = num(S.nkcc2, 1); plus.forEach((sp, k) => { sp.material.opacity = clamp(a * 1.2 - k * 0.08, 0, 1) * (0.75 + 0.25 * Math.sin(t * 1.5 + k)); }); }
        if (ves) { const a = clamp(num(S.aqp2, 0.42), 0, 1); let nA = 0, nD = 0;
          for (let k = 0; k < ves.NV; k++) { const on = ves.rk[k] < a ? 1 : 0; ves.f[k] += (on - ves.f[k]) * Math.min(1, dt * 1.2); const f = ves.f[k];
            P0.copy(ves.home[k]).lerp(ves.top[k], sm(f * 1.6)); const fl = sm((f - 0.55) / 0.45); ctx._s.set(1 + fl * 0.8, 1 - fl * 0.85, 1 + fl * 0.8); ctx._q.identity(); P0.y += Math.sin(t * 0.9 + k) * 0.08 * (1 - f); ctx._m.compose(P0, ctx._q, ctx._s); ves.vim.setMatrixAt(k, ctx._m);
            // AQP2 тетрамери: по повърхността на везикулата → в апикалната мембрана
            for (let j = 0; j < 5; j++) { const a2 = j * 1.256 + k; ctx._b.set(Math.cos(a2) * 0.62 * (1 + fl * 0.8), Math.sin(a2 * 1.7) * 0.5 * (1 - fl * 0.85), Math.sin(a2) * 0.62 * (1 + fl * 0.8)).add(P0); ctx._s.set(1, 1, 1); ctx._m.compose(ctx._b, ctx._q, ctx._s); ves.dim.setMatrixAt(nD++, ctx._m); }
            if (fl > 0.3) for (let j = 0; j < 2; j++) { ctx._b.set(ves.top[k].x + (j ? 0.8 : -0.8), H + 0.05, -0.65); ctx._s.set(s * fl, s * fl, s * fl); ctx._m.compose(ctx._b, ctx._q, ctx._s); ves.aim.setMatrixAt(nA++, ctx._m); } }
          ves.vim.count = ves.NV; ves.dim.count = nD; ves.aim.count = nA; [ves.vim, ves.dim, ves.aim].forEach(m => { m.instanceMatrix.needsUpdate = true; }); }
      },
      lab(ctx, S, i) { const W2 = p => ctx._d.copy(p).add(ctx._e.set(0, 0, 0));
        if (type === "pct") { label(ctx, TT(TX.sglt), W2(lab.a).setY(H + 2.4)); label(ctx, TT(TX.nka), W2(lab.b).setY(-2.4)); label(ctx, TT(TX.bb), W2(lab.bb)); label(ctx, TT(TX.cap), ctx._d.set(-NC * W / 2 + 3, capY - capR - 0.5, capZ + 2)); label(ctx, TT(TX.glut), W2(lab.c).setY(-2.4)); label(ctx, TT(TX.nuc), ctx._d.set(cx(3), H * K.nY, 0)); }
        else if (type === "tal") { label(ctx, TT(TX.nkcc), W2(lab.a).setY(H + 2.2)); label(ctx, TT(TX.romk), W2(lab.b).setY(H + 2.2)); label(ctx, TT(TX.lpos), W2(lab.lp)); label(ctx, TT(TX.tj), W2(lab.tj)); label(ctx, TT(TX.nka), W2(lab.c).setY(-2.4)); label(ctx, TT(TX.mito), ctx._d.set(cx(3) + 2, H * 0.22, 0)); }
        else { label(ctx, TT(TX.v2), W2(lab.a).setY(-2.6)); label(ctx, TT(TX.ves), W2(lab.ves)); label(ctx, TT(TX.aqp2), W2(lab.aq)); label(ctx, TT(TX.enac), W2(lab.b).setY(H + 2.6)); label(ctx, TT(TX.romk), W2(lab.c).setY(H + 2.2)); label(ctx, TT(TX.cil), ctx._d.set(cx(0) + 2.6, H + 6.3, -D * 0.5)); }
      }
    };
  }
  // ================= 3, 5, 7 · мезо: тъканен блок от кората и пирамидата (единица = 100 µm; дължините скъсени, диаметрите ×6) =================
  // y: капсула 31, граница кора/медула 0, външна/вътрешна медула −28, връх на папилата −62. Блокът е срязан в z = 0 (фронтален срез) и е дебел 10.
  const YT = -62;
  // тъкан: осмолалитет по дълбочина → оттенък (кора бледа → папила виолетово-синя); интерстициални клетки („стълба“) и влакна
  const TISG = `uniform float uMp;
float ih(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
float inz(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(ih(i),ih(i+vec2(1,0)),f.x),mix(ih(i+vec2(0,1)),ih(i+vec2(1,1)),f.x),f.y);}
float osmY(float y){return y>0.?300.:300.+(uMp-300.)*clamp(-y/62.,0.,1.);}
vec3 tisCol(vec3 P){
 vec2 v=P.xy+P.z*vec2(.31,.17);float y=P.y,t=clamp((osmY(y)-300.)/900.,0.,1.1);
 vec2 wv=v+1.6*vec2(inz(v*.21+3.),inz(v*.21+9.))-.8;float n=inz(wv*1.1)*.45+inz(wv*3.3)*.25+inz(wv*.3)*.2+inz(wv*9.)*.1;
 vec3 tis=mix(vec3(.5,.27,.31),vec3(.42,.2,.26),smoothstep(.35,.75,inz(wv*.45+2.)))*(.8+.32*n);
 if(y>0.){vec2 q=v*.5;vec2 i=floor(q),f=fract(q)-.5-.3*(vec2(ih(i),ih(i+3.1))-.5);float r=length(f);
   tis=mix(tis,vec3(.34,.15,.19),smoothstep(.25,.3,r)*(1.-smoothstep(.36,.42,r))*.3);tis=mix(tis,vec3(.62,.4,.44),(1.-smoothstep(.17,.23,r))*.2);}
 else{vec2 q=v*vec2(.75,2.1);vec2 i=floor(q),f=fract(q)-.5-.25*(vec2(ih(i),ih(i+5.3))-.5);float e=length(f*vec2(1.,2.4));
   tis=mix(tis,vec3(.3,.15,.24),(1.-smoothstep(.16,.24,e))*.45);
   tis*=.88+.12*sin(wv.x*3.1+inz(vec2(wv.x*.4,wv.y*.06))*5.);tis*=.93+.07*sin(wv.x*11.+inz(vec2(wv.x,wv.y*.1)*2.)*4.);}
 return tis*mix(vec3(1.),vec3(.34,.26,1.3),min(t,1.)*1.);}`;
  // стена на тубула (капачка на среза): епител по тип; s = 0 лумен … 1 базална мембрана
  const WALLG = `uniform float uTy,uDk;varying vec3 vCq;varying vec2 vR;
float wh(vec3 p){return fract(sin(dot(p,vec3(127.1,311.7,74.7)))*43758.5453);}
float wn(vec3 x){vec3 i=floor(x),f=fract(x);f=f*f*(3.-2.*f);return mix(mix(mix(wh(i),wh(i+vec3(1,0,0)),f.x),mix(wh(i+vec3(0,1,0)),wh(i+vec3(1,1,0)),f.x),f.y),mix(mix(wh(i+vec3(0,0,1)),wh(i+vec3(1,0,1)),f.x),mix(wh(i+vec3(0,1,1)),wh(i+vec3(1,1,1)),f.x),f.y),f.z);}
vec3 wallCap(vec3 P,float s,float w){
 float n=wn(P*2.)*.6+wn(P*6.)*.4;vec3 nu=vec3(.12,.06,.2);vec3 c;
 float cs=max(w*.9,.18);vec2 q=P.xy/cs;float nd=length(fract(q+.5)-.5);
 if(uTy<.5){c=vec3(.4,.09,.16)*(.85+.3*n);if(s<.2)c=vec3(.6,.28,.38)*(.85+.3*wn(P*14.));if(s>.5&&s<.85&&nd<.2)c=mix(c,nu,.8);}
 else if(uTy<1.5){c=vec3(.46,.2,.3)*(.88+.2*n);if(nd<.24&&s>.2&&s<.8)c=mix(c,nu,.6);}
 else if(uTy<2.5){c=vec3(.27,.05,.12)*(.85+.3*n);if(s>.3&&s<.75&&nd<.22)c=mix(c,nu,.8);}
 else if(uTy<3.5){c=vec3(.34,.08,.16)*(.85+.3*n);if(s>.25&&s<.7&&nd<.2)c=mix(c,nu,.8);}
 else{c=vec3(.52,.28,.38)*(.88+.2*n);float b=abs(fract(atan(P.y-vCq.y,P.x-vCq.x)*2.2)-.5);if(b<.03)c*=.8;if(s>.3&&s<.7&&nd<.21)c=mix(c,nu,.7);}
 if(s>.94)c=vec3(.5,.32,.42);
 return mix(c,c*vec3(.35,.3,.38),uDk);}`;
  function wallMat(ctx, hex, ty, o) {
    const T = ctx.T, m = pMat(ctx, hex, Object.assign({ ns: 2.2, na: 0.3, bump: 0.45, ro: 0.72, cc: 0, sss: 0.12, pat: 1, c2: C.nuc, k: 0.45, crumple: 0.08, cf: 2.6, edge: 0.35, clip: ctx.clipM, env: 0.12 }, o)), U = { uTy: { value: ty }, uDk: { value: 0 }, uPn: { value: new T.Vector3(0, 0, 1) }, uPd: { value: 0 } };
    const f0 = m.onBeforeCompile, k0 = m.customProgramCacheKey;
    m.onBeforeCompile = (sh, r) => { f0.call(m, sh, r); Object.assign(sh.uniforms, U);
      sh.vertexShader = sh.vertexShader.replace("#include <common>", "#include <common>\nattribute vec3 aC;attribute vec2 aR;varying vec3 vCq;varying vec2 vR;varying vec3 vWq;")
        .replace("#include <project_vertex>", "#include <project_vertex>\nvCq=(modelMatrix*vec4(aC,1.)).xyz;vR=aR;vWq=(modelMatrix*vec4(transformed,1.)).xyz;");
      sh.fragmentShader = sh.fragmentShader.replace("#include <common>", "#include <common>\nvarying vec3 vWq;uniform vec3 uPn;uniform float uPd;\n" + WALLG)
        .replace("#include <roughnessmap_fragment>", "#include <roughnessmap_fragment>\ndiffuseColor.rgb*=1.-.62*uDk;")
        .replace("#include <emissivemap_fragment>", "#include <emissivemap_fragment>\nif(!gl_FrontFacing){vec3 ro=cameraPosition,rd=normalize(vWq-ro);float tt=(uPd-dot(uPn,ro))/dot(uPn,rd);vec3 P=ro+rd*tt;vec3 d=P-vCq;d-=uPn*dot(d,uPn);float w=max(vR.y-vR.x,.01),s=clamp((length(d)-vR.x)/w,0.,1.);diffuseColor.rgb=wallCap(P,s,w);roughnessFactor=.55;}")
        .replace("#include <normal_fragment_maps>", "#include <normal_fragment_maps>\nif(!gl_FrontFacing){normal=normalize((viewMatrix*vec4(uPn,0.)).xyz);}"); };
    m.customProgramCacheKey = () => k0() + "|wall"; m.side = T.DoubleSide; m.userData.W = U; return m;
  }
  // затворена обвивка на тубула: външна повърхност (навън), лумен (навътре), пръстени в краищата; атрибути aC (център) и aR (ri, ro)
  function shellGeo(T, crv, n, rs, ri, ro) {
    const P = [], N = [], AC = [], AR = [], I = [], c = new T.Vector3(), fr = crv.computeFrenetFrames(n, false);
    const ring = (rf, sg) => { const b = P.length / 3; for (let i = 0; i <= n; i++) { const u = i / n; crv.getPointAt(u, c); const r = rf(u), Nn = fr.normals[i], B = fr.binormals[i];
      for (let j = 0; j <= rs; j++) { const a = j / rs * Math.PI * 2, cx = -Math.cos(a), sx = Math.sin(a), nx = cx * Nn.x + sx * B.x, ny = cx * Nn.y + sx * B.y, nz = cx * Nn.z + sx * B.z;
        P.push(c.x + nx * r, c.y + ny * r, c.z + nz * r); N.push(nx * sg, ny * sg, nz * sg); AC.push(c.x, c.y, c.z); AR.push(ri(u), ro(u)); } }
      for (let i = 0; i < n; i++) for (let j = 0; j < rs; j++) { const a = b + i * (rs + 1) + j, d = a + rs + 1; if (sg > 0) I.push(a, d, a + 1, d, d + 1, a + 1); else I.push(a, a + 1, d, d, a + 1, d + 1); } return b; };
    const bo = ring(ro, 1), bi = ring(ri, -1);
    [0, n].forEach(i => { for (let j = 0; j < rs; j++) { const o0 = bo + i * (rs + 1) + j, i0 = bi + i * (rs + 1) + j; if (i) I.push(o0, o0 + 1, i0, i0, o0 + 1, i0 + 1); else I.push(o0, i0, o0 + 1, i0, i0 + 1, o0 + 1); } });
    const G = new T.BufferGeometry(); G.setAttribute("position", new T.Float32BufferAttribute(P, 3)); G.setAttribute("normal", new T.Float32BufferAttribute(N, 3)); G.setAttribute("aC", new T.Float32BufferAttribute(AC, 3)); G.setAttribute("aR", new T.Float32BufferAttribute(AR, 2)); G.setIndex(I); return G;
  }
  // числа по скалата (спрайтове, без превод)
  function numSprite(ctx, txt, g) {
    const T = ctx.T, cv = document.createElement("canvas"); cv.width = 192; cv.height = 48; const c = cv.getContext("2d"); c.font = "600 30px Commissioner, sans-serif"; c.fillStyle = "#eadfe6"; c.textAlign = "left"; c.textBaseline = "middle"; c.fillText(txt, 4, 25);
    const tx = new T.CanvasTexture(cv); (ctx.texs = ctx.texs || []).push(tx); const s = new T.Sprite(new T.SpriteMaterial({ map: tx, transparent: true, depthWrite: false, fog: false })); s.scale.set(12, 3, 1); s.center.set(0, 0.5); g.add(s); return s;
  }
  function sMeso(ctx) {
    const T = ctx.T, g = new T.Group(), low = ctx.low, R = RNG(41), V = (x, y, z) => new T.Vector3(x, y, z);
    g.add(new T.HemisphereLight(0xffffff, lin(T, "#8a7280"), 0.22)); { const d = new T.DirectionalLight(0xffffff, 0.62); d.position.set(-7, 6, 5); g.add(d); } { const d2 = new T.DirectionalLight(lin(T, "#ffe0e8"), 0.18); d2.position.set(6, -2, 3); g.add(d2); }
    lightBack(ctx, g, "#3e373b", "#2e292c", "#4d434a", 900, 4);
    { const d3 = new T.DirectionalLight(0xffffff, 0.3); d3.position.set(5, 4, -7); g.add(d3); }
    const fog = new T.Fog(new T.Color("#332d31"), 165, 420);
    ctx.clipM = [new T.Plane(V(0, 0, -1), 0)];
    const U = { uMp: { value: 1166 } };
    // ---- тъканен блок (екструдиран профил на пирамидата с кората), срязан в z = 0: срезът е капачка, страните и горната повърхност — тъкан ----
    { const sh = new T.Shape(), pts = [[-28, 31], [22, 31], [22, 0], [21, -24], [16, -42], [10, -55], [4, -62.5], [-4, -62.5], [-12, -55], [-19, -42], [-25, -24], [-28, 0]];
      pts.forEach((p, i) => (i ? sh.lineTo(p[0], p[1]) : sh.moveTo(p[0], p[1])));
      const geo = new T.ExtrudeGeometry(sh, { depth: 22, bevelEnabled: true, bevelThickness: 0.8, bevelSize: 0.8, bevelSegments: 2, curveSegments: 8, steps: 1 }); geo.translate(0, 0, -21.2);
      const m = pMat(ctx, "#ffffff", { ns: 0.6, na: 0.22, bump: 0.35, ro: 0.9, cc: 0.25, sss: 0.1, clip: ctx.clipM, edge: 0.12, env: 0.14 });
      capPatch(m, "tis", { uPn: { value: V(0, 0, 1) }, uPd: { value: 0 }, uMp: U.uMp }, TISG + "\nvec3 capCol(vec3 P,inout float rf,inout vec3 em){rf=.5+.2*inz(P.xy*.7);return tisCol(P)*.92;}", false);
      const f1 = m.onBeforeCompile, k1 = m.customProgramCacheKey;
      m.onBeforeCompile = (s2, r) => { f1.call(m, s2, r); s2.fragmentShader = s2.fragmentShader.replace("#include <color_fragment>", "#include <color_fragment>\nif(gl_FrontFacing)diffuseColor.rgb=tisCol(vWq)*.66;").replace("if(!gl_FrontFacing){normal=normalize((viewMatrix*vec4(uPn,0.)).xyz);}", "if(!gl_FrontFacing){vec3 ro=cameraPosition,rd=normalize(vWq-ro);vec3 P=ro+rd*((uPd-dot(uPn,ro))/dot(uPn,rd));vec2 q=P.xy*1.3;float c=inz(q)+.5*inz(q*3.1),dx=inz(q+vec2(.15,0.))+.5*inz((q+vec2(.15,0.))*3.1)-c,dy=inz(q+vec2(0.,.15))+.5*inz((q+vec2(0.,.15))*3.1)-c;normal=normalize((viewMatrix*vec4(normalize(uPn-vec3(dx,dy,0.)*1.4),0.)).xyz);}"); };
      m.customProgramCacheKey = () => k1() + "|tf"; g.add(new T.Mesh(geo, m)); }
    // ---- интерстициални клетки (сплескани, хоризонтално в медулата) зад среза ----
    { const N = low ? 50 : 100, im = mInst(ctx, new T.SphereGeometry(1, 10, 6), pMat(ctx, "#9c6b80", { ns: 2, na: 0.3, ro: 0.7, sss: 0.1, env: 0.1, cc: 0 }), N, g); let n = 0;
      for (let k = 0; k < N; k++) { const y = -60 + R() * 58, hw = y < -24 ? 25 - (-24 - y) * 0.55 : 24, x = -hw + R() * 2 * hw * 0.92, z = -0.4 - R() * 1.6; ctx._q.setFromEuler(ctx._eu.set(0, 0, (R() - 0.5) * 0.4)); ctx._s.set(1.1 + R() * 0.8, 0.22, 0.4); ctx._m.compose(V(x, y, z), ctx._q, ctx._s); im.setMatrixAt(n++, ctx._m); }
      im.count = n; im.instanceMatrix.needsUpdate = true; }
    // ---- нефрон: обвивки със стена и лумен (срязани наполовина), течност по осмолалитет ----
    const NP = {
      pct: [[-11.6, 21.4], [-14.6, 18.2], [-18.6, 18.8], [-19.6, 23.4], [-16.2, 27.4], [-10.8, 27.8], [-7.4, 25], [-8.2, 20.6], [-12.4, 14], [-10, 10], [-11.2, 5], [-10.4, 0], [-10.2, -6]],
      dtl: [[-10.2, -6], [-10, -22], [-9.7, -40], [-9.2, -54], [-8, -59.2], [-6.6, -60.2], [-5.6, -58.8]],
      atl: [[-5.6, -58.8], [-5.5, -46], [-5.4, -28]],
      tal: [[-5.4, -28], [-5.3, -12], [-5.5, 4], [-6.5, 13.5], [-8.2, 17.6], [-9.8, 19.6]],
      dct: [[-9.8, 19.6], [-6.2, 21], [-3.2, 24.6], [-5.8, 28], [-1.2, 28.6], [1, 24.2], [3.4, 26]],
      cd: [[3.4, 26], [6, 25.3], [6.3, 12], [6.4, 0], [6.6, -28], [6.3, -45], [5.2, -61.8]]
    };
    const WD = { pct: [0.62, 1.45, 0, "#c86a7e"], dtl: [0.42, 0.66, 1, "#cf8a9c"], atl: [0.42, 0.66, 1, "#cf8a9c"], tal: [0.5, 1.0, 2, "#9a4560"], dct: [0.55, 1.05, 3, "#b25670"], cd: [0.85, 1.35, 4, "#c48a9f"] };
    const tubes = {}, rs = low ? 10 : 14, mats = {}, ph = { dtl: 0.7, atl: 2.1, tal: 3.3, cd: 4.6 };
    // правите сегменти леко се вълнуват (±0,3 = ±30 µm), за да не изглеждат чертожно прави; извитите (pct, dct) остават
    const wav = (k, A) => { if (!(k in ph)) return A.map(a => V(a[0], a[1], 0)); const o = [];
      for (let i = 0; i < A.length; i++) { o.push(V(A[i][0], A[i][1], 0)); if (i < A.length - 1) { const dy = A[i + 1][1] - A[i][1], m = Math.floor(Math.abs(dy) / 5);
        for (let j = 1; j < m; j++) { const f = j / m, y = A[i][1] + dy * f; o.push(V(A[i][0] + (A[i + 1][0] - A[i][0]) * f + 0.3 * Math.sin(y * 0.41 + ph[k]) * Math.min(1, Math.abs(y) / 6), y, -0.08 * (1 + Math.sin(y * 0.23 + ph[k])))); } } }
      return o; };
    Object.keys(NP).forEach(k => {
      const pts = wav(k, NP[k]), crv = new T.CatmullRomCurve3(pts, false, "centripetal"), n = Math.max(24, Math.round(crv.getLength() * (low ? 0.9 : 1.5))), [ri0, ro0, ty, hex] = WD[k];
      const gr = u => (k === "cd" ? 1 + 1.15 * sm((u - 0.35) / 0.65) : 1), ri = u => ri0 * gr(u), ro = u => ro0 * gr(u);
      const key = ty === 1 ? "thin" : k; const wm = mats[key] || (mats[key] = wallMat(ctx, hex, ty, ty === 1 ? { ps: 2.4, crumple: 0.03 } : ty === 4 ? { ps: 1.4 } : { ps: 1.7 }));
      const w = new T.Mesh(shellGeo(T, crv, n, rs, ri, ro), wm); w.frustumCulled = false; g.add(w);
      const fg = withCol(T, tubeGeo(T, crv, n, low ? 8 : 10, false)), pa = fg.attributes.position, ac = fg.attributes.aC, rr = low ? 8 : 10;
      for (let i = 0; i < pa.count; i++) { const u = Math.floor(i / (rr + 1)) / n, r = ri(u) * 0.93; pa.setXYZ(i, ac.getX(i) + (pa.getX(i) - ac.getX(i)) * r, ac.getY(i) + (pa.getY(i) - ac.getY(i)) * r, ac.getZ(i) + (pa.getZ(i) - ac.getZ(i)) * r); }
      fg.computeVertexNormals(); const fm = fluidMat(ctx, 0.04); fm.clearcoat = 0; fm.roughness = 0.5; fm.envMapIntensity = 0.1; fm.side = T.DoubleSide; fm.clippingPlanes = ctx.clipM; fm.userData.U.uSc.value = crv.getLength() / 2.2;
      const f = new T.Mesh(fg, fm); f.frustumCulled = false; g.add(f); tubes[k] = { crv, geo: fg, m: fm, wm };
    });
    // ---- гломерул: кълбо от капилярни бримки в капсулата на Боуман (срязана), аферентна/еферентна към интерлобуларната артерия ----
    const GC = V(-12.6, 22.6, -0.4);
    { const loops = [], NL = low ? 9 : 15;
      for (let l = 0; l < NL; l++) { const a = R() * 6.28, b = (R() - 0.5) * 2.2, d = V(Math.cos(a) * Math.cos(b), Math.sin(b), Math.sin(a) * Math.cos(b)).normalize(), up = V(R() - 0.5, R() - 0.5, R() - 0.5).cross(d).normalize(), w2 = d.clone().cross(up), pts = [];
        for (let i = 0; i <= 9; i++) { const t = i / 9, al = Math.PI * t, rr = 1.25 + 0.3 * Math.sin(t * 7 + l); pts.push(GC.clone().addScaledVector(d, rr * Math.sin(al) * 0.9 + 0.2).addScaledVector(up, rr * Math.cos(al)).addScaledVector(w2, 0.35 * Math.sin(t * 9 + l))); }
        loops.push(pts); }
      const geos = loops.map(p => [tubeGeo(T, new T.CatmullRomCurve3(p, false, "centripetal"), low ? 16 : 24, low ? 5 : 7, false).scale(1, 1, 1), null]);
      geos.forEach(([gg]) => { const pa = gg.attributes.position, ac = gg.attributes.aC; for (let i = 0; i < pa.count; i++) pa.setXYZ(i, ac.getX(i) + (pa.getX(i) - ac.getX(i)) * 0.24, ac.getY(i) + (pa.getY(i) - ac.getY(i)) * 0.24, ac.getZ(i) + (pa.getZ(i) - ac.getZ(i)) * 0.24); gg.computeVertexNormals(); gg.deleteAttribute("aC"); gg.deleteAttribute("uv"); });
      g.add(new T.Mesh(mergeG(T, geos), pMat(ctx, "#c48fa6", { ns: 6, na: 0.35, bump: 0.45, ro: 0.5, cc: 0.3, sss: 0.3, pat: 1, ps: 5, c2: "#7e5677", k: 0.5, edge: 0.3 })));
      const cap = new T.Mesh(new T.SphereGeometry(2.35, 28, 20), pMat(ctx, "#d7b1bb", { ns: 3, na: 0.25, ro: 0.45, cc: 0.35, sss: 0.3, pat: 1, ps: 2.6, c2: C.nuc, k: 0.35, clip: ctx.clipM, side: T.DoubleSide, edge: 0.3 })); cap.position.copy(GC); g.add(cap);
      const vm = pMat(ctx, C.art, { ns: 3, na: 0.3, bump: 0.3, ro: 0.45, cc: 0.4, sss: 0.25, edge: 0.2 });
      [[V(-18.5, 0.8, -1.2), V(-18.4, 14, -1.2), V(-18.2, 30, -1.2)], [V(-18.4, 21.5, -1.2), V(-16, 23.5, -0.9), V(-14.2, 23.8, -0.6), V(-13.2, 23.6, -0.5)], [V(-12.2, 24.3, -0.5), V(-13.4, 26.2, -0.8), V(-15.4, 27.4, -1.2)]].forEach((p, j) =>
        g.add(new T.Mesh(new T.TubeGeometry(new T.CatmullRomCurve3(p), 20, j ? 0.32 : 0.55, 8, false), vm))); }
    // ---- дъговидна артерия и вена по границата кора/медула (извити, кръгли) ----
    { [[C.art, 0.95, 0.6, -2.2], [C.avr, 1.25, -1.6, -4.4]].forEach(([hx, r, y, z]) => { const pts = []; for (let i = 0; i <= 10; i++) { const x = -32 + i * 5.8, b = (x / 30); pts.push(V(x, y + 1.4 * b * b, z - 3.2 * b * b)); }
      g.add(new T.Mesh(new T.TubeGeometry(new T.CatmullRomCurve3(pts), low ? 40 : 64, r, low ? 10 : 14, false), pMat(ctx, hx, { ns: 2, na: 0.35, bump: 0.45, ro: 0.55, cc: 0.2, sss: 0.15, edge: 0.4, env: 0.25 }))); }); }
    // ---- vasa recta: снопове U-образни капиляри (низходящи артериални → възходящи венозни), еритроцити ∝ vr ----
    const vrG = new T.Group(); g.add(vrG); const vrPa = [];
    { const B = [[-15.2, 5, -50], [-1.2, 4, -26], [10.2, 5, -54]], parts = [];
      B.forEach(([xb, m, yd]) => { for (let j = 0; j < (low ? m - 1 : m); j++) { const yt = yd + (j - m / 2) * 3.2 + (R() - 0.5) * 2, x0 = xb - 0.9 + (R() - 0.5) * 0.6 - j * 0.15, x1 = xb + 0.9 + j * 0.18, z = -1.0 - j * 0.45;
        const pts = [V(x0, 0.6, z), V(x0 + 0.3 * Math.sin(j), -10, z - 0.3), V(x0, yt * 0.55, z), V(x0 + 0.2, yt + 1.4, z + 0.2), V((x0 + x1) / 2, yt, z + 0.3), V(x1 - 0.2, yt + 1.4, z + 0.2), V(x1, yt * 0.55, z - 0.2), V(x1 - 0.3 * Math.sin(j), -10, z), V(x1, 0.6, z - 0.4)];
        const crv = new T.CatmullRomCurve3(pts, false, "centripetal"), n = Math.round(crv.getLength() * (low ? 0.7 : 1.1)), gg = withCol(T, tubeGeo(T, crv, n, low ? 5 : 7, false)), pa = gg.attributes.position, ac = gg.attributes.aC, col = gg.attributes.color, cA = lin(T, C.dvr), cV = lin(T, C.avr), c = new T.Color(), rr = low ? 5 : 7;
        for (let i = 0; i < pa.count; i++) { const u = Math.floor(i / (rr + 1)) / n; pa.setXYZ(i, ac.getX(i) + (pa.getX(i) - ac.getX(i)) * 0.3, ac.getY(i) + (pa.getY(i) - ac.getY(i)) * 0.3, ac.getZ(i) + (pa.getZ(i) - ac.getZ(i)) * 0.3); c.copy(cA).lerp(cV, sm((u - 0.4) / 0.25)); col.setXYZ(i, c.r, c.g, c.b); }
        gg.computeVertexNormals(); gg.deleteAttribute("aC"); parts.push(gg); vrPa.push(spaced(T, pts, 0.4)); } });
      const P = [], N = [], Cc = []; parts.forEach(gg => { const g2 = gg.toNonIndexed(); P.push(...g2.attributes.position.array); N.push(...g2.attributes.normal.array); Cc.push(...g2.attributes.color.array); g2.dispose(); gg.dispose(); });
      const G = new T.BufferGeometry(); G.setAttribute("position", new T.Float32BufferAttribute(P, 3)); G.setAttribute("normal", new T.Float32BufferAttribute(N, 3)); G.setAttribute("color", new T.Float32BufferAttribute(Cc, 3));
      const m = pMat(ctx, "#ffffff", { ns: 4, na: 0.3, bump: 0.4, ro: 0.5, cc: 0.2, sss: 0.15, edge: 0.4, env: 0.25 }); m.vertexColors = true; vrG.add(new T.Mesh(G, m)); }
    const NRB = low ? 50 : 90, rbc = mInst(ctx, new T.SphereGeometry(0.26, 8, 6).scale(1, 0.42, 1), new T.MeshPhysicalMaterial({ color: lin(T, C.rbc), roughness: 0.55, envMapIntensity: 0.2 }), NRB, vrG), rbP = Float32Array.from({ length: NRB }, () => R());
    // ---- скала на осмолалитета: тънка 3D лента до блока с деления 300/600/900/1200 (видими до Mp) ----
    const SX = 25.5, scale = new T.Group(); g.add(scale);
    const sGeo = withCol(T, new T.CylinderGeometry(0.65, 0.65, 62, 12, 31, false).translate(0, -31, 0)), sBar = new T.Mesh(sGeo, new T.MeshPhysicalMaterial({ vertexColors: true, roughness: 0.4, clearcoat: 0.4, emissive: 0xffffff, emissiveIntensity: 0.08 })); sBar.position.set(SX, 0, 2); scale.add(sBar);
    const tM = new T.MeshPhysicalMaterial({ color: lin(T, "#d9ccd4"), roughness: 0.5 }), TK = [300, 600, 900, 1200], ticks = TK.map(o => { const t = new T.Mesh(new T.BoxGeometry(2.2, 0.28, 0.28), tM); scale.add(t); const sp = numSprite(ctx, String(o), scale); return [o, t, sp]; });
    const unit = numSprite(ctx, "mOsm/kg", scale); unit.position.set(SX - 2, 4.2, 2); unit.scale.set(14, 3.5, 1);
    // ---- капки урина от папилата (∝ V), цвят по Uosm ----
    const drop = molMesh(ctx, "na", "#ffffff", 14, 0.9, g); drop.material.transparent = true; drop.material.opacity = 0.85; drop.material.roughness = 0.2;
    // ---- частици (малко, приглушени): вода от низходящото и СК, NaCl от възходящото, урея от вътрешния СК ----
    const NPm = 6, mkF = (kind, hex, size, N, paths) => { const pl = PL(paths.length, NPm); paths.forEach((pts, k) => { pts.forEach((p, j) => plPut(pl, k, j, p.x, p.y, p.z)); plFin(pl, k, pts.length); }); const im = molMesh(ctx, kind, hex, N, size, g); im.material.roughness = 0.75; im.material.envMapIntensity = 0.15; return { im, pl, np: paths.length, N, ph: Float32Array.from({ length: N }, () => R()), ax: randAxes(R, N) }; };
    const at = (k, y) => { const p = NP[k]; for (let i = 1; i < p.length; i++) if ((p[i - 1][1] - y) * (p[i][1] - y) <= 0) { const f = (y - p[i - 1][1]) / (p[i][1] - p[i - 1][1] || 1); return p[i - 1][0] + (p[i][0] - p[i - 1][0]) * f; } return p[0][0]; };
    const side = (k, y, dx) => { const x = at(k, y); return [V(x + Math.sign(dx) * 0.8, y, -0.3), V(x + dx * 0.4, y + (R() - 0.5), -0.6), V(x + dx * 0.75, y + (R() - 0.5) * 2, -0.9), V(x + dx, y + (R() - 0.5) * 3, -1.2)]; };
    const many = (n, f) => { const a = []; for (let k = 0; k < n; k++) a.push(f(k)); return a; };
    const F = {
      wD: mkF("h2o", "#c5eef4", 0.36, 16, many(10, k => side("dtl", -6 - (k + R()) / 10 * 50, -(3 + R() * 2)))),
      wC: mkF("h2o", "#c5eef4", 0.36, 14, many(8, k => side("cd", 6 - (k + R()) / 8 * 60, 3 + R() * 2))),
      nT: mkF("na", C.na, 0.32, 12, many(8, k => side("tal", -26 + (k + R()) / 8 * 36, 2.6 + R() * 2))),
      cT: mkF("cl", C.cl, 0.26, 12, many(8, k => side("tal", -26 + (k + R()) / 8 * 36, 2.6 + R() * 2))),
      nA: mkF("na", C.na, 0.32, 6, many(5, k => side("atl", -57 + (k + R()) / 5 * 28, 2.4 + R() * 1.4))),
      ur: mkF("urea", C.urea, 0.42, 14, many(8, k => { const y = -32 - (k + R()) / 8 * 25, x0 = at("cd", y), x1 = at("atl", y + 3); return [V(x0 - 1.4, y, -0.3), V(x0 - 3, y + 1 + R(), -0.8), V((x0 + x1) / 2, y + 2 + R(), -1), V(x1 + 1.4, y + 3, -0.6), V(x1 + 0.5, y + 3.2, -0.3)]; }))
    };
    // ---- блок по пресет (етап 7): потъмнял сегмент + червен кръст с пръстен пред него ----
    const BX = { tal: V(-5.3, -10, 0), dct: V(-3.2, 24.6, 0), cd: V(6.4, -16, 0), aqp: V(6.5, -36, 0) }, BSEG = { tal: "tal", dct: "dct", cd: "cd", aqp: "cd" };
    const bxM = new T.MeshPhysicalMaterial({ color: lin(T, C.blk), emissive: lin(T, C.blk), emissiveIntensity: 0.9, roughness: 0.35, clearcoat: 0.5, envMapIntensity: 0.2 });
    const bx = new T.Group(); [0.785, -0.785].forEach(a => { const b = new T.Mesh(new T.BoxGeometry(9, 1, 1), bxM); b.rotation.z = a; bx.add(b); }); bx.add(new T.Mesh(new T.TorusGeometry(4, 0.42, 8, 40), bxM)); bx.visible = false; g.add(bx);
    let key = "", t = 0, dk = 0;
    const lab = { dtl: V(-10, -32, 0), atl: V(-5.5, -46, 0), tal: V(-5.3, -24, 0), cd: V(6.4, 8, 0), pap: V(5, YT - 2, 0), glom: V(-12.6, 25.2, 0), vr: V(-15.2, -30, -1.4), ur: V(1, -46, 0), dct: V(-1.5, 29, 0) };
    const bxL = { tal: "NKCC2", dct: "NCC", cd: "ENaC", aqp: "" };
    return { g, fog, cam: [1, 2400],
      upd(ctx, S, dt, tA, i) {
        t += dt; const Mp = num(S.Mp, 1166); U.uMp.value = Mp;
        const k2 = oKey(S); if (k2 !== key) { key = k2;
          const Ot = num(S.Otal, 100), Od = num(S.Odct, 60), Oc = num(S.Occd, 300), Uo = num(S.Uosm, 590), iso = y => (y > 0 ? 300 : 300 + (Mp - 300) * clamp(-y / 62, 0, 1));
          paintTube(ctx, tubes.pct.geo, () => 300);
          paintTube(ctx, tubes.dtl.geo, v => iso(v.y));
          paintTube(ctx, tubes.atl.geo, v => iso(v.y) - 0.06 * (Mp - 300));
          paintTube(ctx, tubes.tal.geo, v => { const a = iso(-28) - 0.12 * (Mp - 300); return v.y >= 8 ? Ot : a + (Ot - a) * clamp((v.y + 28) / 36, 0, 1); });
          paintTube(ctx, tubes.dct.geo, v => Ot + (Od - Ot) * clamp((v.x + 9.6) / 8, 0, 1));
          paintTube(ctx, tubes.cd.geo, v => v.y >= 0 ? Odct2(v.y, Od, Oc) : Oc + (Uo - Oc) * clamp(-v.y / 61, 0, 1));
          osmCol(T, Uo, drop.material.color);
          // скала: цвят по дълбочина и деления до Mp
          const sp = sGeo.attributes.position, sc = sGeo.attributes.color; for (let j = 0; j < sp.count; j++) { osmCol(T, iso(sp.getY(j)), ctx._col); sc.setXYZ(j, ctx._col.r, ctx._col.g, ctx._col.b); } sc.needsUpdate = true;
          ticks.forEach(([o, tk, s2]) => { const on = o <= Mp + 1, y = o <= 300 ? 0 : -62 * (o - 300) / Math.max(1, Mp - 300); tk.visible = s2.visible = on; tk.position.set(SX, y, 2); s2.position.set(SX + 1.3, y, 2); });
        }
        const fP = num(S.fPct, 125), fO = num(S.fPctOut, 44), fT = num(S.fTip, 23), fC = num(S.fCcd, 5), Vu = num(S.V, 0.85), spd = f => clamp(f / 25, 0.03, 3);
        const SP0 = { pct: spd((fP + fO) / 2), dtl: spd((fO + fT) / 2), atl: spd(fT), tal: spd(fT), dct: spd((fT + fC) / 2), cd: spd(Math.max(Vu * 4, fC)) };
        Object.keys(tubes).forEach(k => { const u = tubes[k].m.userData.U; u.uT.value = t; u.uSp.value = SP0[k]; });
        const vr = i === 4 || i === 6; vrG.visible = vr;
        if (vr) { const v = clamp(num(S.vr, 1), 0.2, 3); let n = 0; for (let k = 0; k < NRB; k++) { const pa = vrPa[k % vrPa.length], u = (rbP[k] + t * 0.03 * v) % 1; pathAt(pa, u, ctx._a); ctx._q.setFromEuler(ctx._eu.set(rbP[k] * 6, k, 0)); ctx._s.set(1, 1, 1); ctx._m.compose(ctx._a, ctx._q, ctx._s); rbc.setMatrixAt(n++, ctx._m); } rbc.count = n; rbc.instanceMatrix.needsUpdate = true; }
        const wl = clamp((fO - fT) / 21, 0, 1.6), nk = clamp(num(S.nkcc2, 1), 0, 1), aq = clamp(num(S.aqp2, 0.42), 0, 1), ut = clamp(num(S.utA, 0.83), 0, 1.4), gr = clamp(num(S.grad, 866) / 866, 0, 1.3);
        const run = (f, n, sp) => { n = Math.min(f.N, Math.round(n)); let c = 0; for (let k = 0; k < n; k++) { const u = (f.ph[k] + t * sp * (0.8 + 0.4 * f.ph[(k + 5) % f.N])) % 1; plAt(f.pl, k % f.np, u, ctx._a); const sc = u < 0.12 ? u / 0.12 : u > 0.8 ? (1 - u) / 0.2 : 1; putMol(ctx, f.im, c++, ctx._a, k, t, f.ax, Math.max(0.05, sc)); } f.im.count = c; f.im.instanceMatrix.needsUpdate = true; };
        run(F.wD, 14 * wl, 0.1); run(F.wC, 13 * aq * clamp(0.3 + gr, 0.3, 1.2), 0.1); run(F.nT, 11 * nk, 0.08); run(F.cT, 11 * nk, 0.08); run(F.nA, 6 * gr, 0.07); run(F.ur, vr ? 13 * ut : 0, 0.06);
        { const n = Math.min(14, Math.round(3 + 5 * Vu)); let c = 0; for (let k = 0; k < n; k++) { const u = (k / 14 + t * 0.12 * clamp(Vu, 0.2, 4)) % 1; ctx._a.set(5.2 + Math.sin(k * 2.3) * 0.5, YT - 0.8 - u * 7, -0.6 + Math.cos(k * 1.7) * 0.4); const sc = (u < 0.15 ? u / 0.15 : 1) * (1 - u * 0.4); ctx._s.set(sc, sc * 1.3, sc); ctx._m.compose(ctx._a, ctx._q.identity(), ctx._s); drop.setMatrixAt(c++, ctx._m); } drop.count = c; drop.instanceMatrix.needsUpdate = true; }
        // блок: сегментът потъмнява, кръстът пулсира пред него
        const pre = S.p && S.p.pre ? String(S.p.pre) : "", bk = i === 6 ? BLK[pre] : null; bx.visible = !!bk; this._bk = bk;
        dk += ((bk ? 1 : 0) - dk) * Math.min(1, dt * 3); Object.keys(tubes).forEach(k => { tubes[k].wm.userData.W.uDk.value = bk && BSEG[bk] === k ? dk * 0.85 : 0; });
        if (bk) { bx.position.set(BX[bk].x, BX[bk].y, 2.4); const s2 = 1 + 0.07 * Math.sin(t * 3); bx.scale.set(s2, s2, s2); }
      },
      lab(ctx, S, i) { const W = p => ctx._d.copy(p);
        if (i === 6) { const bk = this._bk; if (bk) label(ctx, TT(TX.blk) + (bxL[bk] ? ": " + bxL[bk] : ": " + TT(TX.noAqp)), W(BX[bk]).setX(BX[bk].x + (bk === "tal" ? -12 : 11)).setY(BX[bk].y + (bk === "dct" ? -4 : 5))); label(ctx, TT(TX.pap) + " " + fx(num(S.Mp, 0), 0), W(lab.pap)); label(ctx, TT(TX.tal), W(lab.tal)); label(ctx, TT(TX.cdL), W(lab.cd)); if (bk !== "dct") label(ctx, TT(TX.glom), W(lab.glom)); label(ctx, TT(TX.dct), W(lab.dct)); return; }
        if (i === 4) { label(ctx, TT(TX.vr), W(lab.vr)); label(ctx, TT(TX.uro), W(lab.ur)); label(ctx, TT(TX.pap) + " " + fx(num(S.Mp, 0), 0), W(lab.pap)); label(ctx, TT(TX.dtl), W(lab.dtl)); label(ctx, TT(TX.cdL), W(lab.cd)); return; }
        label(ctx, TT(TX.dtl), W(lab.dtl)); label(ctx, TT(TX.tal), W(lab.tal)); label(ctx, TT(TX.cdL), W(lab.cd)); label(ctx, TT(TX.pap) + " " + fx(num(S.Mp, 0), 0), W(lab.pap)); label(ctx, TT(TX.glom), W(lab.glom));
      }
    };
  }
  // кортикален СК: от Odct (свързващ тубул) към Occd (изравняване с 300 при ADH)
  function Odct2(y, Od, Oc) { return Oc + (Od - Oc) * clamp((y - 12) / 14, 0, 1); }
  // ================= КОНФИГУРАЦИЯ =================
  Object.assign(TX, { hIso: L("изоосмотично", "iso-osmotic"), hGrad: L("градиент", "gradient"), hUrea: L("урея", "urea"), hVr: L("vasa recta", "vasa recta"), hGlc: L("≈ 100 %", "≈ 100 %") });
  // камера по етап: [x, y, z, r, th, phi]; сцена 0 в cm, клетките в µm, мезо в единици по 100 µm. Началната камера на всяка сцена показва целия обект.
  const FOC = [[1.6, 0.2, 0, 25, 0.22, 1.5], [0, 8, -4, 74, 0.3, 1.33], [-1, -15, -8, 150, 0.7, 1.12], [0, 4.5, -4, 62, 0.3, 1.33],
    [1, -36, -4, 96, 0.62, 1.22], [0, 4.5, -4, 60, 0.3, 1.33], [-1, -15, -8, 150, 0.66, 1.12]];
  const SCN = [0, 1, 2, 3, 2, 4, 2];   // етап → сцена (0 бъбрек, 1 проксимален, 2 мезо, 3 ДВС, 4 СК)
  const CAMR = [[0.1, 600], [0.5, 1400], [1, 2400], [0.5, 1400], [0.5, 1400]];
  const MB = [sKid, c => sCell(c, "pct"), sMeso, c => sCell(c, "tal"), c => sCell(c, "cd")];
  function mkCfg(H, id, h) {
    return {
      id, title: TX.title, intro: isReal() ? TX.intro : TX.introS, h: h || 460, dur: 9,
      cam: (f => ({ r: f[3], th: f[4], phi: f[5], target: [f[0], f[1], f[2]], min: 2, max: 900, fov: 38 }))(FOC[0]),
      foc: FOC, legend: LEGS[0].map(k => { const r = LR[k]; return [Array.isArray(r[0]) ? r[0][0] : r[0], r[1], r[2]]; }), stages: STG,
      build(G, T, ctx) { build(G, T, ctx, H); },
      update(ctx, i, u, dt, tAbs) { if (ctx.dead || H.dead) return; try { update(ctx, i, u, dt, tAbs); } catch (e) { if (!ctx.errLogged) { ctx.errLogged = 1; console.error("tubule-3d update:", e); } } },
      labels(ctx) { return ctx.dead || !ctx.labOut ? [] : ctx.labOut; },
      stats(ctx, i) { try { return ctx.dead || !ctx.S ? [] : stats(ctx, i); } catch (e) { return []; } }
    };
  }
  function build(G, T, ctx, H) {
    H.ctx = ctx; ctx.H = H; ctx.G = G; ctx.T = T; if (window.SEC3D && SEC3D[ID]) SEC3D[ID]._ctx = ctx;
    ctx.get = () => (H.get ? H.get() : defGet());
    (window.__cleanups = window.__cleanups || []).push(() => dispose(ctx));
    if (typeof MK !== "undefined") { try { MK.usedView = typeof curView !== "undefined" ? curView : location.hash; } catch (e) { /* */ } }
    const low = ctx.low = LOW(), REAL = ctx.real = isReal(), sc = G.scene;
    if (low && G.ren && G.ren.setPixelRatio) { const ph = Math.min(screen.width, screen.height) < 600; G.ren.setPixelRatio(Math.min(window.devicePixelRatio || 1, ph ? 1.25 : 1.5)); }
    G.ren.localClippingEnabled = true; G.ren.toneMappingExposure = 1.0; G.cam.near = CAMR[0][0]; G.cam.far = CAMR[0][1]; G.cam.updateProjectionMatrix();
    const V = (x, y, z) => new T.Vector3(x, y, z);
    Object.assign(ctx, { _a: V(0, 0, 0), _b: V(0, 0, 0), _c: V(0, 0, 0), _d: V(0, 0, 0), _e: V(0, 0, 0), _v: V(0, 0, 0), _s: V(1, 1, 1), _m: new T.Matrix4(), _q: new T.Quaternion(), _eu: new T.Euler(), _col: new T.Color(), Y: V(0, 1, 0), Z: V(0, 0, 1) });
    ctx.si = -1; ctx.cur = -1; ctx.fr = 0; ctx.tS = 0; ctx.sc = {};
    ctx.labP = []; for (let k = 0; k < 8; k++) ctx.labP.push(["", V(0, 0, 0)]); ctx.labOut = [];
    ctx.arG = [new T.CylinderGeometry(1, 1, 1, 10, 1).translate(0, 0.5, 0), new T.ConeGeometry(1, 1, 14, 1).translate(0, 0.5, 0)];
    if (REAL && window.ORG && ORG.env) ORG.env(G).catch(() => {});
    { const k = new T.DirectionalLight(0xffffff, REAL ? 0.5 : 0.75); k.position.set(3, 5, 6); sc.add(k); }
    buildHud(ctx); buildChip(ctx);
    const wrapEl = G.cv.parentNode;
    { const c = document.createElement("div"); c.className = "credit3d tbc"; c.style.cssText = "font-size:9.5px;line-height:1.3;text-align:right"; ["top:48px", "bottom:auto", "max-width:46%"].forEach(q => { const [k, v] = q.split(":"); c.style.setProperty(k, v, "important"); }); c.textContent = TT(REAL ? TX.credit : TX.creditS); wrapEl.appendChild(c); ctx.credit = c; }
    const msg = document.createElement("div"); msg.style.cssText = "position:absolute;inset:0;display:flex;align-items:center;justify-content:center;color:var(--muted);pointer-events:none;z-index:1"; msg.textContent = TT(TX.load); wrapEl.appendChild(msg); ctx.msg = msg;
    const m0 = sKid(ctx); ctx.sc[0] = m0; sc.add(m0.g);
  }

  // ================= обща логика =================
  function label(ctx, txt, pos) { if (ctx.nl >= ctx.maxL) return; const L0 = ctx.labP[ctx.nl++]; L0[0] = txt; L0[1].copy(pos); ctx.labOut.push(L0); }
  function sceneOf(ctx, k) { let m = ctx.sc[k]; if (m) return m; m = MB[k](ctx); ctx.sc[k] = m; m.g.visible = false; ctx.G.scene.add(m.g); return m; }
  // смяна на сцената само с видимост: общият stageViewer сам прави снимка → приближаване → разтваряне
  function swapTo(ctx, i) {
    const k = SCN[i]; sceneOf(ctx, k); ctx.cur = i;
    Object.keys(ctx.sc).forEach(q => { ctx.sc[q].g.visible = +q === k; });
    const cr = CAMR[k]; ctx.G.cam.near = cr[0]; ctx.G.cam.far = cr[1]; ctx.G.cam.updateProjectionMatrix();
    ctx.G.scene.fog = ctx.sc[k].fog || null;
    if (ctx.msg) ctx.msg.style.display = k === 0 ? "flex" : "none";
    clearTimeout(ctx.preT); const nk = SCN[(i + 1) % SCN.length]; if (!ctx.sc[nk]) ctx.preT = setTimeout(() => { if (!ctx.dead) try { sceneOf(ctx, nk); } catch (e) { console.warn("tubule-3d prebuild", e); } }, 1500);
  }
  function update(ctx, i, u, dt) {
    const S = ctx.S = ctx.get() || {}; dt = Math.min(0.05, Math.max(0, dt)); ctx.fr++; ctx.tS += dt;
    if (i !== ctx.si) { ctx.si = i; legend(ctx, i); }
    if (ctx.cur !== i) swapTo(ctx, i);
    const pk = S.p && S.p.pre != null ? String(S.p.pre) : ""; if (pk !== ctx.preL) { if (ctx.preL != null && ctx.chip) ctx.chip.t = 6; ctx.preL = pk; }
    const k = SCN[ctx.cur], cur = ctx.sc[k];
    { const ex = k === 0 ? (ctx.real ? 0.95 : 1.05) : k === 2 ? (ctx.real ? 0.8 : 0.88) : (ctx.real ? 0.76 : 0.84); if (ctx.G.ren.toneMappingExposure !== ex) ctx.G.ren.toneMappingExposure = ex; }
    if (cur) cur.upd(ctx, S, dt, ctx.tS, ctx.cur);
    if (ctx.credit) { const nar = ctx.G.cv.clientWidth < 520, cell = k === 1 || k === 3 || k === 4, key = k + "|" + nar + "|" + (window.PHYS_LANG || "");
      if (ctx.crK !== key) { ctx.crK = key; ctx.crH = 0; ctx.crT = 1; ctx.credit.style.display = k === 0 || (cell && ctx.real) ? "" : "none"; ctx.credit.textContent = TT(cell ? TX.creditP : nar || !ctx.real ? TX.creditS : TX.credit); const cs = ctx.credit.style; cs.setProperty("max-width", nar ? "60%" : "40%", "important"); cs.setProperty("top", nar ? "auto" : "auto", "important"); cs.setProperty("bottom", nar ? "64px" : "58px", "important"); }
      // телефон: HUD-ът долу става на 2–3 реда и минаваше под кредита → кредитът стои над него
      if (nar && ctx.hud && ctx.hud.d && (ctx.crT = (ctx.crT || 0) + dt) > 0.4) { ctx.crT = 0; const hh = ctx.hud.d.offsetHeight; if (hh && hh !== ctx.crH) { ctx.crH = hh; ctx.credit.style.setProperty("bottom", (hh + 22) + "px", "important"); } } }
    hudUpd(ctx, S, i); chipUpd(ctx, S, i, dt);
    ctx.labOut.length = 0; ctx.nl = 0; ctx.maxL = ctx.G.cv.clientWidth < 520 ? 4 : 6;
    if (cur) cur.lab(ctx, S, i);
  }
  function legend(ctx, i) {
    const el = ctx.G.cv.closest(".stage-card"), lg = el && el.querySelector(".legend"); if (!lg) return;
    lg.innerHTML = `<div style="flex-basis:100%;width:100%;margin-bottom:4px;font-size:14px;line-height:1.4;color:var(--ink)">${TT(MZD[i])}</div>` + LEGS[i].map(k => LR[k]).slice(0, 7).map(([c, l, sh]) => `<span>${sw(c, sh)}${TT(l)}</span>`).join("");
  }
  const mO = " mOsm/kg", ml = " mL/min";
  function stats(ctx, i) {
    const S = ctx.S, f0 = v => fx(num(v, 0), 0), f1 = v => fx(num(v, 0), 1), f2 = v => fx(num(v, 0), 2), pc = v => fx(100 * num(v, 0), 0) + " %";
    if (i === 0) return [[TT(TX.sV), f1(S.Vday) + " " + TT(TX.hDay)], [TT(TX.sU), f0(S.Uosm) + mO], [TT(TX.sMp), f0(S.Mp) + mO], [TT(TX.sReab), fx(100 * (1 - num(S.Vday, 1.2) / 180), 1) + " %"]];
    if (i === 1) return [[TT(TX.sNaP), f0(S.naP) + " %"], [TT(TX.sFp), f0(S.fPct) + " → " + f0(S.fPctOut) + ml], [TT(TX.sGlcR), TT(TX.hGlc)]];
    if (i === 2) return [[TT(TX.sMp), f0(S.Mp) + mO], [TT(TX.sTip), f0(S.fTip) + ml], [TT(TX.sOtal), f0(S.Otal) + mO]];
    if (i === 3) return [[TT(TX.sNk), pc(S.nkcc2)], [TT(TX.sNaL), f0(S.naL) + " %"], [TT(TX.sOtal), f0(S.Otal) + mO]];
    if (i === 4) return [[TT(TX.sMp), f0(S.Mp) + mO], [TT(TX.sGrad), f0(S.grad) + mO], [TT(TX.sUt), f2(S.utA) + " ×"], [TT(TX.sVr), pc(S.vr)]];
    if (i === 5) return [[TT(TX.sAqp), pc(S.aqp2)], [TT(TX.sU), f0(S.Uosm) + mO], [TT(TX.sV), f2(S.V) + ml], [TT(TX.sUK), f0(S.UK) + " mmol/" + TT(TX.hDay).split("/")[1]]];
    return [[TT(TX.sMp), f0(S.Mp) + mO], [TT(TX.sU), f0(S.Uosm) + mO], [TT(TX.sV), f2(S.V) + ml], [TT(TX.sFENa), f1(S.FENa) + " %"], [TT(TX.sUK), f0(S.UK) + " mmol/" + TT(TX.hDay).split("/")[1]]];
  }
  function buildHud(ctx) {
    const w = ctx.G.cv.parentNode, d = document.createElement("div");
    d.style.cssText = "position:absolute;left:10px;bottom:10px;z-index:2;pointer-events:none;font-size:12.5px;font-weight:600;background:color-mix(in srgb,var(--panel) 88%,transparent);border:1px solid var(--line);border-radius:10px;padding:6px 9px;max-width:min(340px,64%);font-variant-numeric:tabular-nums";
    d.innerHTML = `<div data-k="t"></div><div data-k="s" style="font-weight:500;color:var(--muted);margin-top:2px"></div>`;
    w.appendChild(d); ctx.hud = { d, t: d.querySelector("[data-k=t]"), s: d.querySelector("[data-k=s]"), key: "" };
  }
  function hudUpd(ctx, S, i) {
    const H = ctx.hud; if (!H || ctx.fr % 6) return;
    const nar = ctx.G.cv.clientWidth < 520, f0 = v => fx(num(v, 0), 0), f1 = v => fx(num(v, 0), 1), f2 = v => fx(num(v, 0), 2); let a = "", b = "";
    if (i === 0) { a = TT(TX.hUrine) + " " + f1(S.Vday) + " " + TT(TX.hDay) + " · " + f0(S.Uosm) + mO; b = TT(TX.hPap) + " " + f0(S.Mp) + mO; }
    else if (i === 1) { a = "Na⁺ " + f0(S.naP) + " % · " + f0(S.fPct) + " → " + f0(S.fPctOut) + ml; b = "300" + mO + " (" + TT(TX.hIso) + ")"; }
    else if (i === 2) { a = TT(TX.hTip) + " " + f0(S.Mp) + mO + " · " + f0(S.fTip) + ml; b = TT(TX.hTal) + " " + f0(S.Otal) + mO; }
    else if (i === 3) { a = "NKCC2 " + f0(100 * num(S.nkcc2, 0)) + " % · Na⁺ " + f0(S.naL) + " %"; b = TT(TX.hTal) + " " + f0(S.Otal) + mO; }
    else if (i === 4) { a = TT(TX.hPap) + " " + f0(S.Mp) + " · " + TT(TX.hGrad) + " " + f0(S.grad) + mO; b = TT(TX.hUrea) + " ×" + f2(S.utA) + " · " + TT(TX.hVr) + " " + f0(100 * num(S.vr, 1)) + " %"; }
    else if (i === 5) { a = "AQP2 " + f0(100 * num(S.aqp2, 0)) + " % · " + TT(TX.hUrine) + " " + f0(S.Uosm) + mO; b = "V " + f2(S.V) + ml + " · ENaC " + f2(S.enac); }
    else { a = TT(TX.hUrine) + " " + f0(S.Uosm) + mO + " · " + f1(S.Vday) + " " + TT(TX.hDay); b = TT(TX.hPap) + " " + f0(S.Mp) + mO + " · FENa " + f1(S.FENa) + " %"; }
    const k = a + "|" + b + "|" + nar; if (k !== H.key) { H.key = k; H.t.textContent = a; H.s.textContent = b; H.d.style.fontSize = nar ? "11.5px" : "12.5px"; }
  }
  function buildChip(ctx) {
    const w = ctx.G.cv.parentNode, d = document.createElement("div");
    d.style.cssText = "position:absolute;left:10px;top:54px;z-index:2;pointer-events:none;font-size:12.5px;font-weight:600;background:color-mix(in srgb,var(--panel) 88%,transparent);border:1px solid var(--line);border-radius:10px;padding:5px 9px;max-width:min(330px,70%);font-variant-numeric:tabular-nums;display:none";
    w.appendChild(d); ctx.chip = { d, t: 0, key: "", on: false };
  }
  function chipUpd(ctx, S, i, dt) {
    const c = ctx.chip; if (!c) return; c.t = Math.max(0, c.t - dt); const on = c.t > 0;
    if (on !== c.on) { c.on = on; c.d.style.display = on ? "" : "none"; c.d.style.top = ctx.G.cv.clientWidth < 520 ? "96px" : "54px"; }
    if (!on) return;
    const key = (ctx.preL || "") + "|" + Math.round(num(S.Uosm, 0)) + "|" + (window.PHYS_LANG || "");
    if (key !== c.key) { c.key = key; c.d.textContent = TT(PN[ctx.preL] || PN[""]) + " · " + fx(num(S.Uosm, 0), 0) + mO + " · " + fx(num(S.Vday, 0), 1) + " " + TT(TX.hDay); }
  }
  function dispose(ctx) {
    if (!ctx || ctx.dead) return; ctx.dead = true; clearTimeout(ctx.preT);
    try {
      const G = ctx.G; if (!G) return;
      G.scene.traverse(o => { if (o.geometry) o.geometry.dispose(); if (o.material) (Array.isArray(o.material) ? o.material : [o.material]).forEach(m => { ["map", "normalMap", "roughnessMap", "metalnessMap", "aoMap"].forEach(k => { if (m[k]) m[k].dispose(); }); m.dispose(); }); });
      [ctx.kidTex, ctx.plusT].forEach(t => { if (t) t.dispose(); }); (ctx.arG || []).forEach(q => q.dispose());
      if (ctx.kidDispose) { try { ctx.kidDispose(); } catch (e) { /* */ } }
      if (G.scene.environment) { G.scene.environment.dispose(); G.scene.environment = null; }
      G.scene.fog = null;
      [ctx.msg, ctx.credit, ctx.hud && ctx.hud.d, ctx.chip && ctx.chip.d].forEach(el => { if (el) el.remove(); });
    } catch (e) { /* вече изчистено */ }
  }

  // ---------- регистрация ----------
  // първоначалната легенда на stageViewer се превежда като цял HTML на реда („box“ редове)
  Object.values(LR).forEach(([c, l, sh]) => { if (!EN[l]) return; const c0 = Array.isArray(c) ? c[0] : c, h = t => `<i class="${sh || "dot"}" style="background:${c0}"></i>${t}`; EN[h(l)] = h(EN[l]); });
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
