/* ===== volreg-3d: Регулация на обема и осмолалитета (ADH, РААС, ANP) — поетапна 3D сцена (тяло → мозък → клетка → ЮГА) =====
   Етапи: 1 тяло + блок тъкан (ICF : ISF : плазма) · 2 хипоталамус и неврохипофиза (сагитален срез) · 3 главна клетка: V2R → AQP2
          · 4 бъбрек + юкстагломерулен апарат (ренин) · 5 РААС в тялото (черен дроб → бял дроб → надбъбрек) · 6 главна клетка: алдостерон, ENaC, ROMK, Na⁺/K⁺-ATP-аза
          · 7 ANP от предсърдията → бъбрек → урина.
   Само рендерира: чете getState() (ICF, ISF, PV, Posm, Na, ADH, aqp2, U, V, Vday, MAP, BV, Hct, K, renN, angN, aldoN, aldoEN, anpN, UNaDay, UKDay, thirstOn, p.cond) по spec.visual_map.
   Модели: тяло — MakeHuman (CC0, m/patient.txt); мозък, бели дробове, черен дроб, бъбрек с надбъбрек — ORG (Sketchfab, CC BY 4.0; бъбрекът е вписан в BodyParts3D bp_kidR);
   сърце — сърцето от ЕКГ (makeRealHeart, m/hglb3.txt, neshallads, CC BY 4.0). Белтъци („Реалистичен“): Na⁺/K⁺-ATP-аза (cm_nka_x), Kir/ROMK (cm_kir_x), GPCR–Gs (gpcr_r, gpcr_ga — модел на V2R–Gs).
   AQP2, ENaC, MR, ренин, ангиотензиноген, ACE и ANP нямат локален PDB — процедурни форми по топологията (AQP: тетрамер; ENaC: тример с голям извънклетъчен домен).
   Хипоталамусът, стволчето, хипофизата, ЮГА и съдовете в тялото са процедурни (няма отделни модели).
   SEC3D.volreg.mount(wrap, getState) → stop: заменя wrap с поетапен изглед (stageViewer). */
(function () {
  "use strict";
  const ID = "volreg";
  const EN = {}, L = (bg, en) => { EN[bg] = en; return bg; };
  const TT = s => (typeof window.T === "function" ? window.T(s) : s);
  const isEN = () => window.PHYS_LANG === "en";
  const fx = (x, d) => { const s = (isFinite(x) ? +x : 0).toFixed(d); return (isEN() ? s : s.replace(".", ",")).replace(/^-/, "−"); };
  const clamp = (x, a, b) => (x < a ? a : x > b ? b : x);
  const sm = x => (x <= 0 ? 0 : x >= 1 ? 1 : x * x * (3 - 2 * x));
  const num = (v, d) => (typeof v === "number" && isFinite(v) ? v : d);
  const fr = x => x - Math.floor(x);
  const hsh = (k, s) => fr(Math.sin(k * 127.1 + s * 311.7) * 43758.5453);
  const LOW = () => (typeof LOWGPU !== "undefined" && !!LOWGPU) || (typeof navigator !== "undefined" && navigator.maxTouchPoints > 1);
  const isReal = () => !(typeof MK !== "undefined" && MK.real === false);
  const RNG = seed => { let s = seed >>> 0; return () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296); };
  const lin = (T, h) => (typeof LIN === "function" ? LIN(T, h) : new T.Color(h).convertSRGBToLinear());
  const now = () => performance.now() / 1000;

  // ---------- цветове (spec.colors + 3D_API.md; без зелено, жълто, златисто, кремаво) ----------
  const C = {
    h2o: "#99e9f2", na: "#f76707", k: "#7950f2", adh: "#c2566b", aqp: "#1098ad", aqp3: "#74b9c6", v2r: "#3b5bdb", gs: "#748ffc", camp: "#ff8787",
    renin: "#0c8599", agt: "#868e96", ace: "#495057", ang2: "#e03131", aldo: "#ae3ec9", mr: "#9c36b5", enac: "#a61e4d", romk: "#7048e8", nka: "#4263eb", anp: "#1c7ed6",
    skin: "#c7a4a6", art: "#8a1c28", ven: "#47294f", ure: "#d2aca4", rbc: "#8f1820", cell: "#d58a9b", cyt: "#e7b7c1", nuc: "#5b4b8a", mem: "#e8836f", isf: "#ead9de", bm: "#c99ab4",
    hyp: "#c98a93", pitA: "#b5646f", pitP: "#dcb4bb", neu: "#8d5f78", axon: "#ead3d8", osmR: "#a5b4e0", aff: "#5c7cfa", thirst: "#e8590c",
    tuft: "#8f2231", caps: "#c9a3ad", arte: "#96303d", dt: "#a2607c", md: "#6f3f61", jg: "#8a4a6c", nerve: "#b9a6ae", mes: "#7a4a5a",
    uLo: "#a5d8ff", uHi: "#3b2a8c", inh: "#91a7ff", blk: "#e03131"
  };

  // ---------- текстове ----------
  const TX = {
    title: L("Обем и осмолалитет в 3D: ADH, РААС и ANP", "Volume and osmolality in 3D: ADH, RAAS and ANP"),
    intro: L("Органите са реални модели в стъклено тяло. Юкстагломерулният апарат е увеличен; хипоталамусът и хипофизата са в реален мащаб. Клетката е в µm, белтъците в нея са увеличени ≈ 160×. Движението е забавено.",
      "The organs are real models inside a glass body. The juxtaglomerular apparatus is enlarged; the hypothalamus and pituitary are at true scale. The cell is in µm; its proteins are enlarged ≈ 160×. Motion is slowed."),
    introS: L("Опростен изглед: същите сцени без отражения, белтъците са опростени форми.", "Simplified view: the same scenes without reflections; proteins are simplified shapes."),
    load: L("Зареждане на модела…", "Loading the model…"),
    credit: L("3D: тяло — MakeHuman (CC0); мозък — pranktoy, бели дробове — HuBMAP HRA, черен дроб — errinroy, бъбрек — thepersonS, сърце — neshallads (CC BY 4.0)",
      "3D: body — MakeHuman (CC0); brain — pranktoy, lungs — HuBMAP HRA, liver — errinroy, kidney — thepersonS, heart — neshallads (CC BY 4.0)"),
    creditB: L("3D: мозък — pranktoy (CC BY 4.0); хипоталамусът и хипофизата са процедурни", "3D: brain — pranktoy (CC BY 4.0); the hypothalamus and pituitary are procedural"),
    creditK: L("3D: бъбрек — thepersonS (CC BY 4.0), вписан в BodyParts3D © DBCLS (CC BY-SA 2.1 JP)", "3D: kidney — thepersonS (CC BY 4.0), fitted to BodyParts3D © DBCLS (CC BY-SA 2.1 JP)"),
    creditP: L("Белтъци: PDB (RCSB) — Na⁺/K⁺-ATP-аза, Kir, GPCR–Gs", "Proteins: PDB (RCSB) — Na⁺/K⁺-ATPase, Kir, GPCR–Gs"),
    icf: L("Клетки", "Cells"), isf: L("Интерстиций", "Interstitium"), pv: L("Плазма", "Plasma"), body: L("Обща вода", "Total water"), drink: L("Пие вода", "Drinking"),
    hyp: L("Хипоталамус", "Hypothalamus"), son: L("SON / PVN", "SON / PVN"), osmR: L("Осморецептор", "Osmoreceptor"), pitP: L("Задна хипофиза", "Posterior pituitary"), pitA: L("Предна хипофиза", "Anterior pituitary"),
    baro: L("От барорецепторите", "From baroreceptors"), thirst: L("Жажда", "Thirst"),
    lumen: L("Лумен", "Lumen"), v2: L("V2 рецептор", "V2 receptor"), aqp2: L("AQP2", "AQP2"), ves: L("Везикули AQP2", "AQP2 vesicles"), aqp34: L("AQP3/4", "AQP3/4"), cap: L("Капиляр", "Capillary"), nuc: L("Ядро", "Nucleus"),
    kid: L("Бъбрек", "Kidney"), aff: L("Аферентна артериола", "Afferent arteriole"), eff: L("Еферентна", "Efferent"), md: L("Macula densa", "Macula densa"), jg: L("ЮГ клетки", "JG cells"), glom: L("Гломерул", "Glomerulus"), symp: L("β₁ симпатикус", "β₁ sympathetic"),
    liver: L("Черен дроб", "Liver"), lungs: L("Бели дробове: ACE", "Lungs: ACE"), adr: L("Надбъбрек", "Adrenal"), arts: L("Артериоли", "Arterioles"), aceI: L("ACE блокиран", "ACE blocked"), at1I: L("AT1 блокиран", "AT1 blocked"), cred: L("3D кредити", "3D credits"),
    enac: L("ENaC", "ENaC"), romk: L("ROMK", "ROMK"), nka: L("Na⁺/K⁺-ATP-аза", "Na⁺/K⁺-ATPase"), mr: L("MR", "MR"), aldo: L("Алдостерон", "Aldosterone"),
    atria: L("Предсърдия", "Atria"), anp: L("ANP", "ANP"), urine: L("Урина", "Urine"), jga: L("ЮГА: ренин ↓", "JGA: renin ↓"), pit: L("Хипофиза: ADH ↓", "Pituitary: ADH ↓"), adrI: L("Надбъбрек: алдостерон ↓", "Adrenal: aldosterone ↓"),
    hDay: L("L/ден", "L/day"), hNorm: L("× норма", "× normal"), mmd: L("mmol/ден", "mmol/day"),
    sICF: L("Вътреклетъчна течност", "Intracellular fluid"), sISF: L("Интерстициална течност", "Interstitial fluid"), sPV: L("Плазма", "Plasma"), sPosm: L("Осмолалитет на плазмата", "Plasma osmolality"), sNa: L("Na⁺ в плазмата", "Plasma Na⁺"),
    sADH: L("ADH", "ADH"), sBV: L("Кръвен обем", "Blood volume"), sThirst: L("Жажда", "Thirst"), on: L("да", "yes"), off: L("не", "no"),
    sAqp: L("AQP2 в мембраната", "AQP2 in the membrane"), sU: L("Осмолалитет на урината", "Urine osmolality"), sV: L("Диуреза", "Urine flow"),
    sMAP: L("Средно артериално налягане", "Mean arterial pressure"), sRen: L("Ренин", "Renin"), sAng: L("Ангиотензин II", "Angiotensin II"), sAldo: L("Алдостерон", "Aldosterone"), sAldoE: L("Ефект върху ENaC", "Effect on ENaC"),
    sK: L("K⁺ в плазмата", "Plasma K⁺"), sUNa: L("Na⁺ в урината", "Urine Na⁺"), sUK: L("K⁺ в урината", "Urine K⁺"), sANP: L("ANP", "ANP")
  };

  // ---------- етапи (spec.json → t, short, badge, d) + английски ----------
  const SD = [
    ["Телесните течности: 42 L вода", "Body fluids: 42 L of water", "Течности", "Fluids", "42 L",
      "Водата е ≈ 60 % от масата: 28 L в клетките, 11 L в интерстиция и 3 L плазма. Мембраните пропускат вода, затова осмолалитетът навсякъде е ≈ 290 mOsm/kg. Na⁺ остава извън клетките и определя обема на ECF.",
      "Water is ≈ 60 % of body mass: 28 L in the cells, 11 L in the interstitium and 3 L of plasma. Membranes let water through, so osmolality is ≈ 290 mOsm/kg everywhere. Na⁺ stays outside the cells and sets the ECF volume."],
    ["Осморецептори и ADH", "Osmoreceptors and ADH", "ADH", "ADH", "ADH",
      "Осморецепторите в предния хипоталамус се свиват при ↑ осмолалитет с 1–2 %. Невроните на супраоптичното и паравентрикуларното ядро пускат ADH от задната хипофиза. Загуба на обем над ≈ 10 % също го отделя чрез барорецепторите.",
      "Osmoreceptors in the anterior hypothalamus shrink when osmolality rises by 1–2 %. Neurons of the supraoptic and paraventricular nuclei release ADH from the posterior pituitary. A volume loss above ≈ 10 % also releases it via the baroreceptors."],
    ["ADH вгражда аквапорин-2", "ADH inserts aquaporin-2", "AQP2", "AQP2", "V2",
      "ADH се свързва с V2 рецептора на главната клетка: Gs → cAMP → PKA. Везикулите с AQP2 се вграждат в апикалната мембрана и водата преминава към хиперосмотичната медула. Без ADH урината е до 50 mOsm/kg, при максимален ADH ≈ 1200.",
      "ADH binds the V2 receptor of the principal cell: Gs → cAMP → PKA. Vesicles with AQP2 fuse with the apical membrane and water passes toward the hyperosmotic medulla. Without ADH urine is as dilute as 50 mOsm/kg; at maximal ADH ≈ 1200."],
    ["Юкстагломерулният апарат: ренин", "The juxtaglomerular apparatus: renin", "Ренин", "Renin", "ЮГА",
      "Юкстагломерулните клетки в стената на аферентната артериола отделят ренин при ↓ налягане, при ↓ NaCl в macula densa и при β₁ симпатикус. ANP и високото налягане го потискат.",
      "Juxtaglomerular cells in the wall of the afferent arteriole release renin when pressure falls, when NaCl at the macula densa falls and with β₁ sympathetic drive. ANP and high pressure suppress it."],
    ["Ангиотензин I → ангиотензин II", "Angiotensin I → angiotensin II", "Ang II", "Ang II", "ACE",
      "Ренинът откъсва ангиотензин I от ангиотензиногена от черния дроб. ACE, главно в белодробния ендотел, го превръща в Ang II. Ang II свива артериолите, засилва реабсорбцията на Na⁺ в проксималния тубул и стимулира алдостерона, жаждата и ADH.",
      "Renin cleaves angiotensin I from angiotensinogen made by the liver. ACE, mainly in the pulmonary endothelium, converts it to Ang II. Ang II constricts arterioles, boosts Na⁺ reabsorption in the proximal tubule and stimulates aldosterone, thirst and ADH."],
    ["Алдостерон: ENaC и ROMK", "Aldosterone: ENaC and ROMK", "Алдостерон", "Aldosterone", "Na⁺/K⁺",
      "Ang II и високият K⁺ стимулират зона гломерулоза. Алдостеронът влиза в главната клетка, свързва се с минералкортикоидния рецептор и за часове увеличава ENaC, ROMK и Na⁺/K⁺-ATP-азата: Na⁺ влиза, K⁺ излиза през ROMK в урината.",
      "Ang II and high K⁺ stimulate the zona glomerulosa. Aldosterone enters the principal cell, binds the mineralocorticoid receptor and over hours increases ENaC, ROMK and the Na⁺/K⁺-ATPase: Na⁺ enters, K⁺ leaves through ROMK into the urine."],
    ["ANP и налягателна натриуреза", "ANP and pressure natriuresis", "ANP", "ANP", "ANP",
      "При разтягане на предсърдията се отделя ANP. Той увеличава GFR, намалява реабсорбцията на Na⁺ в събирателния канал и потиска ренина, алдостерона и ADH. По-високото налягане също увеличава натриурезата — така излишният Na⁺ и водата се отделят.",
      "Atrial stretch releases ANP. It raises GFR, reduces Na⁺ reabsorption in the collecting duct and suppresses renin, aldosterone and ADH. Higher pressure also increases natriuresis — this is how excess Na⁺ and water are excreted."]
  ];
  const STG = SD.map((a, i) => { L(a[0], a[1]); L(a[2], a[3]); L(a[5], a[6]); EN["#. " + a[0]] = "#. " + a[1]; [a[4], String(i + 1)].forEach(n => { EN[n + ". " + a[0]] = n + ". " + a[1]; EN[n + ". " + a[2]] = n + ". " + a[3]; EN["<span>" + n + "</span>" + a[2]] = "<span>" + n + "</span>" + a[3]; }); return { t: a[0], short: a[2], badge: a[4], d: a[5] }; });
  L("ЮГА", "JGA");

  // „В 3D:“ — какво се движи и кое е опростено
  const MZD = [
    L("В 3D: стъклено тяло с органите на темата и увеличен блок тъкан. Ширината на трите слоя ∝ ICF : ISF : плазма (отклоненията от нормата са усилени 4×). Na⁺ е само извън клетките (брой ∝ Na), K⁺ — вътре; водата минава през мембраните в двете посоки.",
      "In 3D: a glass body with the organs of this topic and an enlarged tissue block. The widths of the three layers ∝ ICF : ISF : plasma (deviations from normal are amplified 4×). Na⁺ is only outside the cells (number ∝ Na), K⁺ inside; water crosses the membranes in both directions."),
    L("В 3D: реален мозък в сагитален срез; хипоталамусът и хипофизата са процедурни, в реален мащаб (хипофиза ≈ 1 cm) — камерата е приближена. Осморецепторната клетка се свива при ↑ Posm. Везикулите с ADH слизат по аксоните към задната хипофиза и влизат в капилярите — брой и скорост ∝ ADH.",
      "In 3D: a real brain in sagittal section; the hypothalamus and pituitary are procedural, at true scale (pituitary ≈ 1 cm) — the camera is zoomed in. The osmoreceptor cell shrinks as Posm rises. ADH vesicles travel down the axons to the posterior pituitary and enter the capillaries — number and speed ∝ ADH."),
    L("В 3D: главни клетки на събирателния канал (лумен горе, кръв долу). ADH заема V2 рецепторите ∝ ADH; cAMP тръгва към везикулите. Делът AQP2 в апикалната мембрана = aqp2, потокът вода също. Цветът на лумена показва осмолалитета на урината (U), скоростта — диурезата (V).",
      "In 3D: principal cells of the collecting duct (lumen above, blood below). ADH occupies V2 receptors ∝ ADH; cAMP heads for the vesicles. The AQP2 fraction in the apical membrane = aqp2, and so is the water flow. The lumen colour shows urine osmolality (U), the speed shows urine flow (V)."),
    L("В 3D: реален бъбрек и увеличен ≈ 300× юкстагломерулен апарат (процедурен). Гранулите ренин излизат от ЮГ клетките в кръвта с честота ∝ renN. Аферентната артериола се разтяга ∝ MAP; macula densa свети по-силно, когато до нея стига по-малко NaCl (↓ MAP, ↓ UNaDay).",
      "In 3D: a real kidney and a ≈ 300× enlarged juxtaglomerular apparatus (procedural). Renin granules leave the JG cells into the blood at a rate ∝ renN. The afferent arteriole stretches ∝ MAP; the macula densa glows more when less NaCl reaches it (↓ MAP, ↓ UNaDay)."),
    L("В 3D: в кръвта ангиотензиногенът (сив) тръгва от черния дроб, ренинът — от бъбрека (∝ renN). В белите дробове ACE превръща Ang I в Ang II (червен, брой ∝ angN), който стига до надбъбрека, бъбрека, артериолите и хипоталамуса. Артериолите се стесняват ∝ angN. Съдовете са процедурни.",
      "In 3D: in the blood, angiotensinogen (grey) leaves the liver and renin leaves the kidney (∝ renN). In the lungs ACE converts Ang I to Ang II (red, number ∝ angN), which reaches the adrenal, the kidney, the arterioles and the hypothalamus. Arterioles narrow ∝ angN. The vessels are procedural."),
    L("В 3D: надбъбрекът свети ∝ aldoN (не е в мащаб спрямо клетката). Алдостеронът влиза в клетката, свързва MR и комплексът отива в ядрото. Броят ENaC ∝ aldoEN. Помпата изнася 3 Na⁺ и внася 2 K⁺; K⁺ излиза през ROMK ∝ UKDay.",
      "In 3D: the adrenal glows ∝ aldoN (not to scale with the cell). Aldosterone enters the cell, binds MR and the complex moves to the nucleus. The number of ENaC ∝ aldoEN. The pump exports 3 Na⁺ and imports 2 K⁺; K⁺ leaves through ROMK ∝ UKDay."),
    L("В 3D: предсърдията се разтягат ∝ BV (усилено) и отделят ANP (брой ∝ anpN), който стига до бъбреците. Пунктирните линии показват потискането на ренина, алдостерона и ADH. В уретерите: Na⁺ ∝ UNaDay, скорост ∝ V.",
      "In 3D: the atria stretch ∝ BV (amplified) and release ANP (number ∝ anpN), which reaches the kidneys. The dashed lines show suppression of renin, aldosterone and ADH. In the ureters: Na⁺ ∝ UNaDay, speed ∝ V.")
  ];

  // ---------- легенда по етап (3–7 реда; само цветове, които са в сцената) ----------
  const LR = {
    h2o: [C.h2o, L("вода", "water")], na: [C.na, L("Na⁺", "Na⁺")], k: [C.k, L("K⁺", "K⁺")],
    tis: [[C.cell, C.isf, C.rbc], L("клетки, интерстиций, капиляр с еритроцити", "cells, interstitium, capillary with red cells"), "box"],
    bodyO: [C.skin, L("тяло (стъклено) с реални органи", "body (glass) with real organs"), "box"],
    hypo: [[C.hyp, C.pitA, C.pitP], L("хипоталамус; предна и задна хипофиза", "hypothalamus; anterior and posterior pituitary"), "box"],
    neur: [[C.neu, C.axon], L("неврони на SON/PVN и аксони", "SON/PVN neurons and axons"), "box"],
    adhV: [C.adh, L("ADH (везикули → кръв)", "ADH (vesicles → blood)")], osmR: [C.osmR, L("осморецепторна клетка (обем ∝ 1/Posm)", "osmoreceptor cell (volume ∝ 1/Posm)")],
    baro: [C.aff, L("сигнал от барорецепторите (↓ обем)", "baroreceptor signal (↓ volume)")], thirst: [C.thirst, L("жажда (свети)", "thirst (glow)")], capB: [C.art, L("капиляри на хипофизата", "pituitary capillaries"), "box"],
    adh: [[C.adh, C.camp], L("ADH, cAMP", "ADH, cAMP")], v2: [[C.v2r, C.gs], L("V2 рецептор, Gs", "V2 receptor, Gs"), "box"],
    aqp: [[C.aqp, C.aqp3], L("AQP2 (везикули → апикално), AQP3/4", "AQP2 (vesicles → apical), AQP3/4"), "box"],
    urine: [[C.uLo, C.uHi], L("урина: 50 → 1200 mOsm/kg", "urine: 50 → 1200 mOsm/kg"), "box"],
    cellC: [[C.cell, C.nuc, C.mem, C.rbc], L("главна клетка, ядро, мембрана, капиляр", "principal cell, nucleus, membrane, capillary"), "box"],
    chan: [[C.enac, C.romk, C.nka], L("ENaC, ROMK, Na⁺/K⁺-ATP-аза", "ENaC, ROMK, Na⁺/K⁺-ATPase"), "box"],
    nak: [[C.na, C.k], L("Na⁺, K⁺ (помпа 3 : 2)", "Na⁺, K⁺ (pump 3 : 2)")], aldo: [[C.aldo, C.mr], L("алдостерон; MR", "aldosterone; MR")],
    enac: [C.enac, L("ENaC (брой ∝ алдостерон)", "ENaC (number ∝ aldosterone)"), "box"], pumps: [[C.romk, C.nka], L("ROMK; Na⁺/K⁺-ATP-аза", "ROMK; Na⁺/K⁺-ATPase"), "box"],
    aqpS: [[C.aqp, C.aqp3, C.v2r, C.gs], L("аквапорини; V2 рецептор, Gs", "aquaporins; V2 receptor, Gs"), "box"],
    jgaV: [[C.arte, C.tuft, C.caps], L("артериоли, гломерул, капсула", "arterioles, glomerulus, capsule"), "box"], jgC: [[C.jg, C.md, C.dt], L("ЮГ клетки, macula densa, дистален тубул", "JG cells, macula densa, distal tubule"), "box"],
    renin: [C.renin, L("ренин (∝ renN)", "renin (∝ renN)")], rbc: [C.rbc, L("еритроцити", "red cells")], nerve: [C.nerve, L("симпатиково влакно (β₁)", "sympathetic fibre (β₁)"), "box"], mdG: [C.thirst, L("macula densa: ↓ NaCl (свети)", "macula densa: ↓ NaCl (glow)")],
    agt: [[C.agt, C.renin], L("ангиотензиноген / Ang I; ренин", "angiotensinogen / Ang I; renin")], ang2: [C.ang2, L("ангиотензин II (∝ angN)", "angiotensin II (∝ angN)")], ace: [C.ace, L("ACE в белодробния ендотел", "ACE in the pulmonary endothelium"), "box"],
    ves: [[C.art, C.ven, C.ure], L("артерии, вени, уретери (процедурни)", "arteries, veins, ureters (procedural)"), "box"], adrG: [C.aldo, L("надбъбрек: алдостерон (свети)", "adrenal: aldosterone (glow)")],
    anp: [C.anp, L("ANP (∝ anpN)", "ANP (∝ anpN)")], inh: [C.inh, L("потискане от ANP", "suppression by ANP"), "box"], uNa: [[C.na, C.h2o], L("урина: Na⁺ (∝ UNaDay), вода (∝ V)", "urine: Na⁺ (∝ UNaDay), water (∝ V)")]
  };
  const LEGS = [["bodyO", "tis", "na", "k", "h2o"], ["hypo", "neur", "capB", "adhV", "osmR", "baro", "thirst"], ["adh", "v2", "aqp", "h2o", "urine", "chan", "cellC"],
    ["jgaV", "jgC", "renin", "rbc", "nerve", "mdG"], ["bodyO", "ves", "agt", "ang2", "ace", "adrG"], ["aldo", "enac", "pumps", "nak", "aqpS", "urine", "cellC"], ["bodyO", "ves", "anp", "inh", "uNa", "adrG"]];
  const sw = (c, sh) => (Array.isArray(c) ? c : [c]).map(x => `<i class="${sh || "dot"}" style="background:${x}"></i>`).join("");
  Object.keys(LR).forEach(k => { const [c, bg, sh] = LR[k], i = sw(c, sh); EN[i + bg] = i + EN[bg]; });

  // ---------- MOCK (spec.json → mock) + бавна вариация ----------
  const MOCKV = { t: 0, TBW: 42.08, NaE: 1972, RBC: 2.0, ICFos: 8260, ADH: 2.79, K: 4.17, ren: 1.11, ang: 1.11, aldo: 1.09, aldoE: 1.09, anp: 0.95, V: 0.68, U: 642, UNa: 0.078, UK: 0.063,
    Posm: 290, Na: 140, ECF: 13.6, ICF: 28.49, PV: 2.91, ISF: 10.69, BV: 4.91, Hct: 0.41, MAP: 92.2, renN: 0.98, angN: 0.98, aldoN: 0.98, aldoEN: 0.98, anpN: 1.01, Vday: 0.98, UNaDay: 113, UKDay: 91, aqp2: 0.47, thirstOn: 0 };
  function MOCK() { const o = Object.assign({}, MOCKV), w = Math.sin(now() * 0.25); o.ADH = 2.79 + 0.5 * w; o.aqp2 = 0.47 + 0.08 * w; o.U = 642 + 60 * w; o.Posm = 290 + 0.6 * w; o.p = { wIn: 1.9, naIn: 120, thirst: 0, cond: "", ev: "" }; return o; }
  function defGet() {
    try { const S = window.__S && window.__S[ID], M = window.__M && window.__M[ID]; if (S && S.s && M && M.derived) return Object.assign({}, S.s, M.derived(S.s, S.p), { p: S.p }); } catch (e) { /* MOCK */ }
    return MOCK();
  }

  // ---------- шейдъри ----------
  const NOISE = `float e3h(vec3 p){p=fract(p*.3183099+.1);p*=17.;return fract(p.x*p.y*p.z*(p.x+p.y+p.z));}
float e3n(vec3 x){vec3 i=floor(x),f=fract(x);f=f*f*(3.-2.*f);return mix(mix(mix(e3h(i),e3h(i+vec3(1,0,0)),f.x),mix(e3h(i+vec3(0,1,0)),e3h(i+vec3(1,1,0)),f.x),f.y),mix(mix(e3h(i+vec3(0,0,1)),e3h(i+vec3(1,0,1)),f.x),mix(e3h(i+vec3(0,1,1)),e3h(i+vec3(1,1,1)),f.x),f.y),f.z);}
float e3f(vec3 p){float a=.5,s=0.;for(int i=0;i<4;i++){s+=a*e3n(p);p*=2.07;a*=.5;}return s;}`;
  const OUTF = "gl_FragColor = vec4( outgoingLight, diffuseColor.a );";   // r128

  // процедурен материал: шум по цвета, грапавостта и нормалите, подповърхностна мекота; fres:[a0,a1] — прозрачност по Френел (лицето прозрачно, ръбът плътен)
  function pMat(ctx, hex, o) {
    o = o || {}; const T = ctx.T, REAL = ctx.real, low = ctx.low, bump = o.bump == null ? 0.25 : o.bump, FR = o.fres ? 1 : 0;
    // сцената е силно осветена (hq + ORG.env) → процедурните цветове се затъмняват, за да стоят до текстурираните органи
    const m = new T.MeshPhysicalMaterial({ color: lin(T, hex).multiplyScalar(o.k != null ? o.k : (FR ? 1.6 : 1) * (ctx.pk || 0.25)), roughness: o.ro != null ? o.ro : 0.55, metalness: 0, clearcoat: REAL && !low ? (o.cc != null ? o.cc : 0.35) : 0, clearcoatRoughness: 0.28,
      envMapIntensity: REAL ? (o.env != null ? o.env : 0.55) : 0.15, transparent: !!(o.tr || FR), opacity: o.op != null ? o.op : 1, depthWrite: o.dw != null ? o.dw : !(o.tr || FR), side: o.side || T.FrontSide });
    if (o.em) { m.emissive = lin(T, o.em); m.emissiveIntensity = o.ei || 0; }
    if (o.clip) m.clippingPlanes = o.clip;
    const U = m.userData.U = { uNs: { value: o.ns || 0.5 }, uNa: { value: o.na != null ? o.na : 0.25 }, uSss: { value: (o.sss != null ? o.sss : 0.14) * 0.45 }, uA0: { value: FR ? o.fres[0] : 1 }, uA1: { value: FR ? o.fres[1] : 1 } };
    m.onBeforeCompile = sh => {
      Object.assign(sh.uniforms, U);
      sh.vertexShader = sh.vertexShader.replace("#include <common>", "#include <common>\nvarying vec3 vMP;")
        .replace("#include <begin_vertex>", "#include <begin_vertex>\n#ifdef USE_INSTANCING\nvMP=(instanceMatrix*vec4(position,1.)).xyz;\n#else\nvMP=position;\n#endif");
      let f = sh.fragmentShader.replace("#include <common>", "#include <common>\nuniform float uNs,uNa,uSss,uA0,uA1;varying vec3 vMP;\n" + NOISE)
        .replace("#include <color_fragment>", "#include <color_fragment>\n{float n=e3f(vMP*uNs),n2=e3f(vMP*uNs*.27+7.1);diffuseColor.rgb*=1.-uNa*.5+uNa*n;diffuseColor.rgb=mix(diffuseColor.rgb,diffuseColor.rgb*vec3(.72,.5,.6),smoothstep(.45,.85,n2)*.3);}")
        .replace("#include <roughnessmap_fragment>", "#include <roughnessmap_fragment>\nroughnessFactor=clamp(roughnessFactor*(.7+.6*e3f(vMP*uNs*1.7+3.3)),.06,1.);");
      if (bump > 0) f = f.replace("#include <normal_fragment_maps>", `#include <normal_fragment_maps>
{vec3 p=vMP*uNs*3.;float c=e3n(p),dx=e3n(p+vec3(.4,0.,0.))-c,dy=e3n(p+vec3(0.,.4,0.))-c;normal=normalize(normal-vec3(dx,dy,0.)*${bump.toFixed(2)});}`);
      f = f.replace(OUTF, "{float fr=1.-abs(dot(normal,normalize(vViewPosition)));outgoingLight+=diffuseColor.rgb*uSss*(.3+.7*fr*fr);" + (FR ? "diffuseColor.a*=mix(uA0,uA1,fr*fr);" : "") + (o.edge ? "outgoingLight*=1.-" + o.edge.toFixed(2) + "*fr*fr;" : "") + "}\n" + OUTF);
      sh.fragmentShader = f;
    };
    m.customProgramCacheKey = () => "vrM" + (REAL ? 1 : 0) + (low ? 1 : 0) + FR + (o.clip ? 1 : 0) + bump.toFixed(2) + (o.edge ? "e" + o.edge.toFixed(2) : "");
    return m;
  }
  // добавка към чужд материал (ORG): верига onBeforeCompile
  function patch(m, key, fn) { const f0 = m.onBeforeCompile, k0 = m.customProgramCacheKey; m.onBeforeCompile = (sh, r) => { if (f0) f0.call(m, sh, r); fn(sh); }; m.customProgramCacheKey = () => (k0 ? k0.call(m) : "") + "|" + key; m.needsUpdate = true; return m; }
  // „капачка“ на среза: задните стени се боядисват с анатомията в равнината на среза (P = пресечна точка на лъча с равнината)
  function capPatch(m, key, U, glsl) {
    patch(m, "cap" + key, sh => { Object.assign(sh.uniforms, U);
      sh.vertexShader = sh.vertexShader.replace("#include <common>", "#include <common>\nvarying vec3 vWq;").replace("#include <project_vertex>", "#include <project_vertex>\nvWq=(modelMatrix*vec4(transformed,1.)).xyz;");
      sh.fragmentShader = sh.fragmentShader.replace("#include <common>", "#include <common>\nvarying vec3 vWq;uniform vec3 uPn;uniform float uPd;\n" + (/e3h\(/.test(sh.fragmentShader) ? "" : NOISE) + glsl)
        .replace("#include <emissivemap_fragment>", "#include <emissivemap_fragment>\nif(!gl_FrontFacing){vec3 ro=cameraPosition,rd=normalize(vWq-ro);float tt=(uPd-dot(uPn,ro))/dot(uPn,rd);vec3 P=ro+rd*tt;float rf=.5;diffuseColor.rgb=capCol(P,rf);roughnessFactor=rf;}")
        .replace("#include <normal_fragment_maps>", "#include <normal_fragment_maps>\nif(!gl_FrontFacing){normal=normalize((viewMatrix*vec4(uPn,0.)).xyz);}else{vec3 w=vWq/3.;float n=e3f(w*1.1),s=smoothstep(.36,.5,abs(fract(e3f(w*.45+3.)*6.)-.5));diffuseColor.rgb*=(.74+.5*n)*(1.-.2*s);float dx=e3n(w*5.+vec3(.3,0.,0.))-e3n(w*5.),dy=e3n(w*5.+vec3(0.,.3,0.))-e3n(w*5.);normal=normalize(normal-vec3(dx,dy,0.)*.5);}"); });
    m.side = THREE.DoubleSide; return m;
  }

  // ---------- геометрия ----------
  const M4 = (T, x, y, z, rx, rz, sx, sy, sz) => new T.Matrix4().compose(new T.Vector3(x, y, z), new T.Quaternion().setFromEuler(new T.Euler(rx || 0, 0, rz || 0)), new T.Vector3(sx || 1, sy || 1, sz || 1));
  function mergeG(T, parts) {
    const P = [], N = [];
    parts.forEach(([g0, mat]) => { const g = g0.index ? g0.toNonIndexed() : g0; if (mat) g.applyMatrix4(mat); const p = g.attributes.position.array, n = g.attributes.normal.array; for (let i = 0; i < p.length; i++) { P.push(p[i]); N.push(n[i]); } if (g !== g0) g.dispose(); g0.dispose(); });
    const G = new T.BufferGeometry(); G.setAttribute("position", new T.Float32BufferAttribute(P, 3)); G.setAttribute("normal", new T.Float32BufferAttribute(N, 3)); return G;
  }
  function lump(T, r, sx, sy, sz, seed, det) {   // буца (глобуларен домен, клетка): икосаедър с нискочестотен релеф
    const d = det == null ? 2 : det, g = new T.SphereGeometry(r, d >= 3 ? 30 : d === 2 ? 20 : 12, d >= 3 ? 20 : d === 2 ? 14 : 8), p = g.attributes.position, R = RNG(seed), a = [R() * 9, R() * 9, R() * 9], v = new T.Vector3();
    for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i); const n = v.clone().normalize(), k = 1 + 0.13 * Math.sin(n.x * 4.1 + a[0]) * Math.sin(n.y * 3.7 + a[1]) + 0.08 * Math.sin(n.z * 6.3 + a[2] + n.x * 3); v.multiplyScalar(k); p.setXYZ(i, v.x * sx, v.y * sy, v.z * sz); }
    g.computeVertexNormals(); return g;
  }
  const hel = (T, x, z, h, rx, rz, y) => [new T.CylinderGeometry(0.55, 0.55, h, 8, 1), M4(T, x, y || 0, z, rx, rz)];
  // процедурни белтъци (nm; извънклетъчната страна е +y): същата топология като структурите
  function protGeo(T, kind) {
    const H = [];
    if (kind === "nka") return mergeG(T, [[lump(T, 3.3, 1, 0.8, 0.9, 1), M4(T, 0, 0, 0)], [lump(T, 2.6, 1, 1, 1, 2), M4(T, -1.5, -5.4, 0.3)], [lump(T, 2.3, 1, 1, 1, 3), M4(T, 1.8, -6.8, -0.5)], [lump(T, 1.8, 1, 1.2, 1, 4), M4(T, 0.8, 3.6, 1)]]);
    if (kind === "kir") return mergeG(T, [[lump(T, 2.9, 1, 0.75, 1, 9), M4(T, 0, 0, 0)], [new T.TorusGeometry(2.8, 1.6, 8, 16), M4(T, 0, -5.6, 0, Math.PI / 2)]]);
    if (kind === "gpcr") { for (let i = 0; i < 7; i++) { const a = i / 7 * 6.283; H.push(hel(T, Math.cos(a) * 1.7, Math.sin(a) * 1.7, 4.6, 0.2 * Math.sin(a), 0.2 * Math.cos(a))); } H.push([lump(T, 1.2, 1.3, 0.7, 1.2, 10), M4(T, 0.2, 2.8, 0)]); return mergeG(T, H); }
    if (kind === "aqp") {   // тетрамер: 4 мономера × 6 спирали + 2 полуспирали (NPA)
      for (let q = 0; q < 4; q++) { const cx = (q & 1 ? 1 : -1) * 1.55, cz = (q & 2 ? 1 : -1) * 1.55; for (let i = 0; i < 6; i++) { const a = i / 6 * 6.283 + q; H.push(hel(T, cx + Math.cos(a) * 0.95, cz + Math.sin(a) * 0.95, 4.2, 0.25 * Math.sin(a), 0.25 * Math.cos(a))); }
        H.push([new T.CylinderGeometry(0.45, 0.45, 1.9, 7, 1), M4(T, cx, 0.9, cz, 0.5, 0)], [new T.CylinderGeometry(0.45, 0.45, 1.9, 7, 1), M4(T, cx, -0.9, cz, -0.5, 0)]); }
      return mergeG(T, H);
    }
    if (kind === "enac") {   // тример α β γ: по 2 TM спирали + голям извънклетъчен домен
      for (let s = 0; s < 3; s++) { const a = s / 3 * 6.283, cx = Math.cos(a) * 1.4, cz = Math.sin(a) * 1.4; H.push(hel(T, cx + 0.5, cz, 4.4, 0.3, 0.1), hel(T, cx - 0.4, cz + 0.4, 4.4, -0.2, -0.25));
        H.push([lump(T, 2.2, 0.9, 1.45, 0.9, 20 + s), M4(T, Math.cos(a) * 1.9, 6.2, Math.sin(a) * 1.9)], [lump(T, 1.1, 1, 1, 1, 30 + s), M4(T, Math.cos(a) * 3.4, 4.3, Math.sin(a) * 3.4)]); }
      return mergeG(T, H);
    }
    if (kind === "gs") return mergeG(T, [[lump(T, 2.4, 1.2, 1, 1.1, 50), M4(T, 0, -6.2, 0)]]);
    if (kind === "mr") return mergeG(T, [[lump(T, 2.6, 1.1, 0.9, 1, 60), M4(T, 0, 0, 0)], [lump(T, 1.6, 1, 1, 1, 61), M4(T, 2.6, 1.2, 0.4)]]);
    return lump(T, 2, 1, 1, 1, 70);
  }
  const PDB = { nka: ["m/mol/cm_nka_x.txt"], kir: ["m/mol/cm_kir_x.txt"], gpcr: ["m/mol/gpcr_r.txt"], gs: ["m/mol/gpcr_ga.txt"] };
  // молекули (относителни размери): топки по скелета
  const MOLS = {
    h2o: [[0.5, 0, 0, 0], [0.3, 0.48, 0.36, 0], [0.3, -0.48, 0.36, 0]], ion: [[0.62, 0, 0, 0]],
    camp: [[0.36, 0, 0, 0], [0.32, 0.55, 0.2, 0], [0.32, 0.2, 0.6, 0], [0.3, -0.45, 0.35, 0], [0.42, -0.4, -0.45, 0]],
    adh: [[0.34, 0, 0, 0], [0.34, 0.55, 0.2, 0], [0.34, 1.05, -0.1, 0], [0.34, 1.2, -0.65, 0], [0.34, 0.7, -0.95, 0], [0.34, 0.15, -0.6, 0], [0.32, -0.5, 0.25, 0], [0.32, -1.0, 0.55, 0], [0.32, -1.5, 0.3, 0]],
    // стероид: три шестоъгълни пръстена и един петоъгълен (плосък скелет)
    ster: [[0.52, -1.3, -0.25, 0], [0.52, -0.45, 0.25, 0], [0.52, 0.4, -0.25, 0], [0.44, 1.15, 0.2, 0], [0.22, 1.7, 0.55, 0], [0.22, -1.95, -0.5, 0]],
    ang1: [[0.36, -1.35, 0, 0], [0.36, -0.8, 0.3, 0], [0.36, -0.25, 0, 0], [0.36, 0.3, 0.3, 0], [0.36, 0.85, 0, 0], [0.36, 1.4, 0.3, 0]], ang2: [[0.4, -0.85, 0, 0], [0.4, -0.3, 0.3, 0], [0.4, 0.3, 0, 0], [0.4, 0.85, 0.3, 0]],
    agt: [[1.0, 0, 0, 0], [0.8, 0.9, 0.4, 0.2], [0.7, -0.8, 0.5, -0.3], [0.36, 1.7, 0.9, 0], [0.34, 2.2, 1.2, 0.2], [0.32, 2.7, 1.3, 0]],
    anp: [[0.34, 0.8, 0, 0], [0.34, 0.57, 0.57, 0], [0.34, 0, 0.8, 0], [0.34, -0.57, 0.57, 0], [0.34, -0.8, 0, 0], [0.34, -0.57, -0.57, 0], [0.34, 0, -0.8, 0], [0.34, 0.57, -0.57, 0], [0.3, 1.35, -0.2, 0], [0.3, -1.3, -0.3, 0]],
    gran: [[0.7, 0, 0, 0], [0.45, 0.45, 0.3, 0.1], [0.4, -0.4, 0.25, -0.2]]
  };
  function molGeo(T, kind, size, seg) {
    const P = [], N = [];
    MOLS[kind].forEach(([r, x, y, z]) => { const g = new T.SphereGeometry(r * size, seg, Math.max(5, Math.round(seg * 0.7))).toNonIndexed(), p = g.attributes.position.array, n = g.attributes.normal.array;
      for (let i = 0; i < p.length; i += 3) { P.push(p[i] + x * size, p[i + 1] + y * size, p[i + 2] + z * size); N.push(n[i], n[i + 1], n[i + 2]); } g.dispose(); });
    const g = new T.BufferGeometry(); g.setAttribute("position", new T.Float32BufferAttribute(P, 3)); g.setAttribute("normal", new T.Float32BufferAttribute(N, 3)); return g;
  }
  function rbcGeo(T, D, seg) {
    if (typeof b3RbcGeo === "function") return b3RbcGeo(T, D, seg);
    const r = D / 2, pts = []; for (let i = 0; i <= 12; i++) { const q = i / 12, x = q * r, h = r * 0.42 * (0.35 + 1.3 * q * q - 1.1 * q * q * q * q) * Math.sqrt(Math.max(0, 1 - q * q)) + 0.004 * r; pts.push(new T.Vector2(x, h)); }
    for (let i = 12; i >= 0; i--) pts.push(new T.Vector2(pts[i].x, -pts[i].y)); return new T.LatheGeometry(pts, seg);
  }
  function rbox(T, w, h, d, r, sx, sy, sz) {   // кутия със заоблени ръбове
    const g = new T.BoxGeometry(w, h, d, sx || 8, sy || 8, sz || 6), p = g.attributes.position, n = g.attributes.normal, v = new T.Vector3(), c = new T.Vector3();
    const hw = w / 2 - r, hh = h / 2 - r, hd = d / 2 - r;
    for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i); c.set(clamp(v.x, -hw, hw), clamp(v.y, -hh, hh), clamp(v.z, -hd, hd)); v.sub(c); if (v.lengthSq() > 1e-10) { v.normalize(); n.setXYZ(i, v.x, v.y, v.z); v.multiplyScalar(r); } v.add(c); p.setXYZ(i, v.x, v.y, v.z); }
    return g;
  }

  // ---------- частици: InstancedMesh с курсор (без заемане на памет в кадъра) ----------
  function mInst(ctx, sc, geo, mat, N) { const T = ctx.T, m = new T.InstancedMesh(geo, mat, N); m.instanceMatrix.setUsage(T.DynamicDrawUsage); m.count = 0; m.frustumCulled = false; m.userData.N = N; m.userData.c = 0; sc.g.add(m); sc.ims.push(m); return m; }
  function molMesh(ctx, sc, kind, hex, N, size, o) {
    const T = ctx.T, m = new T.MeshPhysicalMaterial({ color: lin(T, hex).multiplyScalar(((o && o.k) || 1) * (ctx.mk || 0.72)), roughness: (o && o.ro) || 0.85, metalness: 0, envMapIntensity: ctx.real ? 0.12 : 0.08 });
    return mInst(ctx, sc, o && o.geo ? o.geo : molGeo(T, kind, size, ctx.low ? 7 : 10), m, N);
  }
  function put(ctx, im, x, y, z, s, rx, ry) { const u = im.userData; if (u.c >= u.N || s <= 1e-4) return; ctx._q.setFromEuler(ctx._eu.set(rx || 0, ry || 0, 0)); ctx._s.set(s, s, s); ctx._m.compose(ctx._v.set(x, y, z), ctx._q, ctx._s); im.setMatrixAt(u.c++, ctx._m); }
  function flush(sc) { for (let i = 0; i < sc.ims.length; i++) { const im = sc.ims[i]; im.count = im.userData.c; im.userData.c = 0; im.instanceMatrix.needsUpdate = true; } }
  // път: таблица от точки по Catmull–Rom (изчислена веднъж от котвите на геометрията)
  function mkPath(T, pts, ns) { const crv = new T.CatmullRomCurve3(pts.map(p => (p.isVector3 ? p : new T.Vector3(p[0], p[1], p[2]))), false, "centripetal"), n = ns || 40, a = new Float32Array(3 * (n + 1)), v = new T.Vector3();
    for (let i = 0; i <= n; i++) { crv.getPoint(i / n, v); a[3 * i] = v.x; a[3 * i + 1] = v.y; a[3 * i + 2] = v.z; } return { a, n, crv }; }
  function pAt(tab, u, out) { const f = clamp(u, 0, 1) * tab.n, i = Math.min(tab.n - 1, f | 0), k = f - i, a = tab.a, j = 3 * i; return out.set(a[j] + (a[j + 3] - a[j]) * k, a[j + 1] + (a[j + 4] - a[j + 1]) * k, a[j + 2] + (a[j + 5] - a[j + 2]) * k); }
  // поток: n частици по пътя (n може да е дробно — последната частица расте плавно); jit — разсейване напречно; u0..u1 — отсечка от пътя
  function run(ctx, im, tab, n, tt, s, jit, seed, u0, u1) {
    if (!tab || n <= 0) return; const N = Math.ceil(n), a = ctx._a; u0 = u0 || 0; u1 = u1 == null ? 1 : u1;
    for (let k = 0; k < N; k++) { const ph = fr(k * 0.61803 + seed * 0.371 + tt), u = u0 + (u1 - u0) * ph; pAt(tab, u, a);
      const w = (k === N - 1 ? n - (N - 1) : 1) * Math.min(1, ph * 8, (1 - ph) * 8), j = jit || 0;
      put(ctx, im, a.x + j * (hsh(k, seed) - 0.5) * 2, a.y + j * (hsh(k, seed + 1.7) - 0.5) * 2, a.z + j * (hsh(k, seed + 3.1) - 0.5) * 2, s * w, tt * 3 + k, k * 2.4 + tt); }
  }
  function tube(ctx, pts, r, hex, o) { const T = ctx.T, tab = mkPath(T, pts, 8), g = new T.TubeGeometry(tab.crv, (o && o.seg) || 28, r, ctx.low ? 8 : 12, false), m = new T.Mesh(g, (o && o.mat) || pMat(ctx, hex, Object.assign({ ns: 1.5, na: 0.25, bump: 0.3, ro: 0.5, cc: 0.4, sss: 0.2 }, o))); m.userData.crv = tab.crv;
    if (o && o.cap) { const sg = new T.SphereGeometry(r, ctx.low ? 8 : 12, 8); [0, pts.length - 1].forEach(i => { const e = new T.Mesh(sg, m.material); e.position.copy(pts[i]); m.add(e); }); }   // затворени (заоблени) краища
    return m; }
  function label(ctx, txt, pos, tgt) { if (ctx.nl >= ctx.maxL) return; if (tgt) ctx.leadT[ctx.nl].copy(tgt); ctx.leadO[ctx.nl] = tgt ? 1 : 0; const L0 = ctx.labP[ctx.nl++]; L0[0] = txt; L0[1].copy(pos); ctx.labOut.push(L0); }
  // плавно следене на стойност (без пружини): x → g
  const ease = (x, g, k, dt) => x + (g - x) * Math.min(1, k * dt);

  // ================= БЪБРЕК + НАДБЪБРЕК (общ за сцените) =================
  // Рамка: cm (BodyParts3D bp_kidR), центърът на бъбрека е в началото на g; медиално = +x. Реалният модел (ORG) включва надбъбрека, съдовете и уретера (kpart: 0 бъбрек, 1 надбъбрек, 2 съдове).
  function kidUnit(ctx, onReady) {
    const T = ctx.T, g = new T.Group(), inner = new T.Group(); g.add(inner);
    const U = { uGl: { value: 0 }, uPul: { value: 0 }, uGc: { value: lin(T, C.aldo) } };
    const un = { g, U, ready: false, A: { adr: new T.Vector3(1.4, 7.4, 0.2), hil: new T.Vector3(3.0, -0.3, 0.6), ure: new T.Vector3(3.2, -9, 0.8), ctx: new T.Vector3(-2.6, 3.5, 2.2) } };
    const warn = e => { if (!ctx.dead) console.warn("volreg-3d: kidney", e && e.message); };
    const fin = () => { un.ready = true; if (onReady) try { onReady(un); } catch (e) { console.error(e); } };
    if (typeof MK === "undefined" || !MK.loadMesh) { fin(); return un; }
    MK.loadMesh(T, "m/bp_kidR.txt").then(g0 => {
      if (ctx.dead) return; const gg = g0.clone(); gg.computeVertexNormals(); gg.computeBoundingBox(); const c = gg.boundingBox.getCenter(new T.Vector3()); inner.position.copy(c).multiplyScalar(-1);
      const simple = () => { inner.add(new T.Mesh(gg, pMat(ctx, "#8a3a3a", { ns: 1.2, na: 0.3, bump: 0.35, ro: 0.55, cc: 0.4, sss: 0.15, edge: 0.2 })));
        return MK.loadMesh(T, "m/bp_adrR.txt").then(a0 => { if (ctx.dead) return; const ag = a0.clone(); ag.computeVertexNormals(); const am = pMat(ctx, "#b9806f", { ns: 1.6, na: 0.3, bump: 0.3, ro: 0.55, em: C.aldo, ei: 0 }), me = new T.Mesh(ag, am); inner.add(me); un.adrM = am;
          ag.computeBoundingBox(); ag.boundingBox.getCenter(un.A.adr).sub(c); }).catch(warn).then(fin); };
      if (!window.ORG || typeof orgKidneyFit !== "function") return simple();
      return orgKidneyFit(T, new T.Mesh(gg), { medial: 1, mat: ctx.real ? { clearcoat: 0.36, roughness: 0.74, env: 0.7 } : { clearcoat: 0, env: 0.3 } }).then(k => {
        if (ctx.dead) { k.userData.dispose(); return; } inner.add(k); (ctx.orgD = ctx.orgD || []).push(k.userData.dispose);
        // котви от самия модел: центроид на надбъбрека, съдовете при хилуса, краят на уретера (в рамката на g)
        g.updateMatrixWorld(true); const iv = new T.Matrix4().copy(inner.matrixWorld).invert(), mm = new T.Matrix4(), v = new T.Vector3();
        const sA = new T.Vector3(), sH = new T.Vector3(); let nA = 0, nH = 0, yU = 1e9;
        k.traverse(m => { if (!m.isMesh) return; const kp = m.geometry.attributes.kpart, P = m.geometry.attributes.position; if (!kp) return; mm.multiplyMatrices(iv, m.matrixWorld);
          for (let i = 0; i < P.count; i += 2) { const q = kp.getX(i); if (q < 0.5) continue; v.fromBufferAttribute(P, i).applyMatrix4(mm).sub(c); if (q < 1.5) { sA.add(v); nA++; } else { if (Math.abs(v.y) < 2.2) { sH.add(v); nH++; } if (v.y < yU) { yU = v.y; un.A.ure.copy(v); } } }
          patch(m.material, "vrK", sh => { Object.assign(sh.uniforms, U);
            sh.vertexShader = sh.vertexShader.replace("#include <common>", "#include <common>\nattribute float kpart;varying float vKP;uniform float uPul;").replace("#include <begin_vertex>", "#include <begin_vertex>\nvKP=kpart;transformed+=normal*uPul*step(1.5,kpart);");
            sh.fragmentShader = sh.fragmentShader.replace("#include <common>", "#include <common>\nvarying float vKP;uniform float uGl;uniform vec3 uGc;").replace("#include <emissivemap_fragment>", "#include <emissivemap_fragment>\ntotalEmissiveRadiance+=uGc*uGl*step(.5,vKP)*step(vKP,1.5);"); }); });
        if (nA > 4) un.A.adr.copy(sA.multiplyScalar(1 / nA)); if (nH > 4) un.A.hil.copy(sH.multiplyScalar(1 / nH)); un.org = true; fin();
      }).catch(e => { warn(e); return simple(); });
    }).catch(e => { warn(e); fin(); });
    return un;
  }
  function kidGlow(un, v) { un.U.uGl.value = v; if (un.adrM) un.adrM.emissiveIntensity = v; }

  // ================= СЦЕНА 0: ТЯЛО (етапи 1, 5, 7) =================
  // Рамка: cm, начало — стерналният ъгъл на тялото; +x = ляво на пациента, +y = нагоре, +z = напред.
  const BODY_M = [0, 0.545, 0.108];
  // само глава и труп: без ръце и крака (седналият модел m/patient.txt); aF = плавно избледняване при срезовете
  function torsoOnly(T, g) {
    const ss = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
    const P = g.attributes.position.array, N = g.attributes.normal && g.attributes.normal.array, n = P.length / 3, I = g.index.array, ok = new Uint8Array(n), fd = new Float32Array(n);
    let seed = 0, ym = -9;
    for (let i = 0; i < n; i++) { const x = Math.abs(P[3 * i]), y = P[3 * i + 1], z = P[3 * i + 2];
      const arm = x > 0.17 ? 1 - (1 - ss(0.47, 0.56, y)) * ss(0.17, 0.2, x) : 1, leg = y < 0.27 ? 1 - ss(0.1, 0.31, z) * (1 - ss(0.2, 0.27, y)) : 1, lo = ss(-0.05, 0.0, y);
      fd[i] = arm * leg * lo; ok[i] = fd[i] > 0.002 ? 1 : 0; if (y > ym) { ym = y; seed = i; } }
    const par = new Int32Array(n); for (let i = 0; i < n; i++) par[i] = i;
    const find = v => { while (par[v] !== v) { par[v] = par[par[v]]; v = par[v]; } return v; };
    for (let f = 0; f < I.length; f += 3) { const a = I[f], b = I[f + 1], c = I[f + 2]; if (ok[a] && ok[b] && ok[c]) { const ra = find(a); par[find(b)] = ra; par[find(c)] = ra; } }
    const root = find(seed), map = new Int32Array(n).fill(-1), idx = []; let m = 0;
    for (let f = 0; f < I.length; f += 3) { const a = I[f], b = I[f + 1], c = I[f + 2]; if (!(ok[a] && ok[b] && ok[c]) || find(a) !== root) continue;
      for (const v of [a, b, c]) { if (map[v] < 0) map[v] = m++; idx.push(map[v]); } }
    const out = new T.BufferGeometry(), po = new Float32Array(m * 3), no = new Float32Array(m * 3), fo = new Float32Array(m);
    for (let i = 0; i < n; i++) { const j = map[i]; if (j < 0) continue; for (let c = 0; c < 3; c++) { po[3 * j + c] = P[3 * i + c]; if (N) no[3 * j + c] = N[3 * i + c]; } fo[j] = fd[i]; }
    out.setAttribute("position", new T.BufferAttribute(po, 3)); out.setAttribute("normal", new T.BufferAttribute(no, 3)); out.setAttribute("aF", new T.BufferAttribute(fo, 1)); out.setIndex(idx);
    return out;
  }
  function sBody(ctx) {
    ctx.pk = 0.26; ctx.mk = 0.5;
    const T = ctx.T, sc = { g: new T.Group(), ims: [] }, g = sc.g, low = ctx.low, V = (x, y, z) => new T.Vector3(x, y, z);
    const A = { liv: V(-6.5, -19.5, -7.5), ra: V(-2.4, -6, -7.5), la: V(3.2, -4.5, -11), hc: V(2, -7, -8), rv: V(1, -8.5, -5.5), pt: V(0.5, -2, -7), lv: V(3.5, -9, -8), lungR: V(-8.5, -6, -9.5), lungL: V(9, -6, -9.5),
      kR: V(-6.6, -30, -13.5), kL: V(6.6, -28.5, -13.5), hyp: V(0, 27.3, -8.6), pit: V(0, 25.4, -7.6), mouth: V(0, 22.5, 1.5), stom: V(5, -21, -6), blad: V(0, -50, -3),
      ao0: V(1.2, -3, -8.5), arch: V(1.6, 2.6, -10.5), ao1: V(2.3, -2, -14.2), ao2: V(1.7, -16, -15.5), ao3: V(1.2, -29, -15), ao4: V(1, -41, -13.5), iv0: V(-2.4, -41, -12.5), iv1: V(-2.7, -29.5, -13), iv2: V(-2.9, -16, -11) };
    const KS = 0.8, st = { t: 0, bvK: 0, ready: 0 }, lab = { adr: V(0, 0, 0), kid: V(0, 0, 0) };
    const sideA = (un, k) => (s, out) => out.copy(un.A[k]).multiplyScalar(KS).setX(un.A[k].x * KS * s).add(s > 0 ? A.kR : A.kL);   // s = +1 десен (медиално = +x), −1 ляв (огледален)
    // ---- тяло: стъклено (Френел) ----
    const skinM = pMat(ctx, C.skin, { ns: 0.12, na: 0.15, bump: 0, ro: 0.5, cc: 0.25, env: 0.5, fres: [0.07, 0.6], sss: 0.05, ro: 0.85 }); skinM.clearcoat = 0; skinM.envMapIntensity = 0.08;
    { const ob = skinM.onBeforeCompile; skinM.onBeforeCompile = sh => { ob(sh);
      sh.vertexShader = sh.vertexShader.replace("#include <common>", "#include <common>\nattribute float aF;varying float vF;").replace("#include <begin_vertex>", "#include <begin_vertex>\nvF=aF;");
      sh.fragmentShader = sh.fragmentShader.replace("#include <common>", "#include <common>\nvarying float vF;").replace("#include <dithering_fragment>", "#include <dithering_fragment>\ngl_FragColor.a*=vF;"); }; const ck = skinM.customProgramCacheKey; skinM.customProgramCacheKey = () => ck() + "aF"; }
    const need = { body: 0, brain: 0, lungs: 0, liver: 0, heart: 0, kid: 0 }, done = k => { need[k] = 1; if (Object.values(need).every(Boolean)) { st.ready = 1; } };
    const warn = (w, e) => { if (!ctx.dead) console.warn("volreg-3d: " + w, e && e.message); };
    if (typeof MK !== "undefined" && MK.loadMesh) MK.loadMesh(T, "m/patient.txt").then(g0 => { if (ctx.dead) return; const geo = torsoOnly(T, g0).applyMatrix4(new T.Matrix4().makeScale(100, 100, 100).multiply(new T.Matrix4().makeTranslation(-BODY_M[0], -BODY_M[1], -BODY_M[2])));
      geo.computeVertexNormals(); const me = new T.Mesh(geo, skinM); me.renderOrder = 9; g.add(me); }).catch(e => warn("body", e)).then(() => done("body")); else done("body");
    // ---- органи (ORG, CC BY) ----
    const oOpt = ctx.real ? {} : { clearcoat: 0, env: 0.3 };
    const org = (id, size, pos, rot, key, mo) => (window.ORG && ORG.load ? ORG.load(id, Object.assign({}, mo, oOpt)) : Promise.reject(new Error("no ORG"))).then(o => { if (ctx.dead) { o.userData.dispose(); return; } (ctx.orgD = ctx.orgD || []).push(o.userData.dispose);
      const h = new T.Group(); if (rot) { const r = new T.Group(); r.rotation.set(rot[0], rot[1], rot[2]); r.add(o); r.updateMatrixWorld(true); ORG.fit(r, size); h.add(r); } else { ORG.fit(o, size); h.add(o); }
      h.position.copy(pos); g.add(h); return h; }).catch(e => warn(id, e)).then(() => done(key));
    org("brain", 16.6, V(0, 28.9, -10.3), null, "brain", { roughness: 0.8, clearcoat: 0.35, variation: 0.22 });
    // бели дробове: HuBMAP HRA с дихателните пътища — същите като в „Газообмен“ и „Регулация на дишането“ (RealLungs от ядрото);
    // кутията е тази на BodyParts3D в рамката на тялото (cm). Връща държач в центъра pc, за да може да се мащабира при дишане.
    const hraLungs = (pc, key, then) => { let fin = 0; const ok = () => { if (!fin) { fin = 1; done(key); } }, h = new T.Group(); h.position.copy(pc); g.add(h);
      try { const bx = new T.Box3(V(-11.8, -16.8, -18.2).sub(pc), V(11.5, 7.0, -1.6).sub(pc)), RL = RealLungs(T, h, bx, { op: 0.66, G: { ren: ctx.ren || { domElement: { parentElement: null } } } });
        (ctx.orgD = ctx.orgD || []).push(() => RL.group.traverse(o => { if (o.isMesh) { o.geometry.dispose(); o.material.dispose(); } }));
        (RL.onReady = RL.onReady || []).push(() => { if (then) then(h, RL); ok(); }); if (RL.ready) { if (then) then(h, RL); ok(); }
      } catch (e) { warn("lungs", e); }
      setTimeout(ok, 9000); return h; };
    hraLungs(V(0, -4.9, -9.9), "lungs");
    org("liver", 21, A.liv, [-Math.PI / 2, 0, 0], "liver", { tint: [0.5, 0.24, 0.26], roughness: 0.82, clearcoat: 0.35, env: 0.45, variation: 0.3, dark: 0.5 });
    // ---- сърце: сърцето от ЕКГ (makeRealHeart) ----
    if (typeof makeRealHeart === "function") makeRealHeart(ctx.G).then(H => { if (ctx.dead) return; st.H = H; if (!ctx.real && ctx.G.scene.environment) { ctx.G.scene.environment.dispose(); ctx.G.scene.environment = null; }
      const s = 9.5 / Math.max(1e-6, H.avC.distanceTo(H.apex)), hg = new T.Group(); hg.add(H.root); hg.scale.setScalar(s); hg.quaternion.setFromEuler(new T.Euler(-0.1, 0, 0.36, "XYZ"));
      const bb = new T.Box3(), v = new T.Vector3(); H.items.forEach(it => { for (let j = 0; j < it.B.length; j += 3) bb.expandByPoint(v.set(it.B[j], it.B[j + 1], it.B[j + 2])); if (!ctx.real) { it.mesh.material.clearcoat = 0; it.mesh.material.envMapIntensity = 0.3; } });
      hg.position.copy(A.hc).sub(bb.getCenter(v).multiplyScalar(s).applyQuaternion(hg.quaternion)); g.add(hg);
      const cr = ctx.G.cv.parentNode.querySelector(".credit3d:not(.vrc)"); if (cr) cr.remove();
    }).catch(e => { if (!(e && e.dead)) warn("heart", e); }).then(() => done("heart")); else done("heart");
    // предсърдията: изместване по нормалите над AV равнината (само при промяна на BV)
    function atria(k) { const H = st.H; if (!H || Math.abs(k - st.bvK) < 0.004) return; st.bvK = k;
      H.items.forEach(it => { const pos = it.mesh.geometry.attributes.position.array, B = it.B, N = it.N, n = it.d.length; for (let j = 0; j < n; j++) { const dd = it.d[j] - it.bd[j], w = sm((dd - 0.05) / 0.3) * (1 - sm((it.d[j] - 1.25) / 0.4)) * k; pos[3 * j] = B[3 * j] + N[3 * j] * w; pos[3 * j + 1] = B[3 * j + 1] + N[3 * j + 1] * w; pos[3 * j + 2] = B[3 * j + 2] + N[3 * j + 2] * w; }
        it.mesh.geometry.attributes.position.needsUpdate = true; }); }
    // ---- бъбреци с надбъбреци (десен; левият е огледален) ----
    let kr = 0; const kids = [1, -1].map(s => { const un = kidUnit(ctx, () => { rebuild(); if (++kr === 2) done("kid"); }); un.g.scale.set(KS * s, KS, KS); un.g.position.copy(s > 0 ? A.kR : A.kL); g.add(un.g); return un; });
    const hilR = sideA(kids[0], "hil"), hilL = sideA(kids[1], "hil"), adrR = sideA(kids[0], "adr"), adrL = sideA(kids[1], "adr"), ureR = sideA(kids[0], "ure"), ureL = sideA(kids[1], "ure");
    // ---- съдове (процедурни): аорта, долна куха вена, бъбречни съдове, каротида; уретери, пикочен мехур ----
    const vg = new T.Group(); g.add(vg);
    const artM = pMat(ctx, C.art, { ns: 1.2, na: 0.25, bump: 0.3, ro: 0.45, cc: 0.45, sss: 0.2 }), venM = pMat(ctx, C.ven, { ns: 1.2, na: 0.25, bump: 0.3, ro: 0.5, cc: 0.4, sss: 0.2 }), ureM = pMat(ctx, C.ure, { ns: 1.5, na: 0.25, bump: 0.3, ro: 0.55, cc: 0.3 });
    const P = {}, tb = (pts, r, mat, seg) => { const m = tube(ctx, pts, r, null, { mat, seg }); vg.add(m); return m; };
    tb([A.ao0, V(0.8, 0.5, -8.8), A.arch, A.ao1, A.ao2, A.ao3, A.ao4], 1.05, artM, 48); tb([A.iv0, A.iv1, A.iv2, V(-2.6, -9, -8.5), A.ra], 1.15, venM, 36);
    tb([A.arch, V(2.2, 12, -7.6), V(1.6, 21, -8.6), A.hyp.clone().add(V(0.6, -2.5, 0))], 0.35, artM, 24);
    const blad = new T.Mesh(lump(T, 3.4, 1.15, 0.9, 1, 7, 3), pMat(ctx, "#b98880", { ns: 2.4, na: 0.5, bump: 0.5, ro: 0.6, cc: 0.3, sss: 0.3, edge: 0.2 })); blad.position.copy(A.blad); vg.add(blad);
    // мезентериални артериоли: радиусът ∝ 1/angN (етап 5)
    const arts = [[-19, 0.5], [-23.5, -0.4], [-35, 0.3]].map(([y, dx], k) => { const geo = new T.CylinderGeometry(0.22, 0.42, 6.5, 10, 1).translate(0, 3.25, 0).rotateX(Math.PI / 2), m = new T.Mesh(geo, artM); m.position.set(1.4, y, -14.6); m.rotation.set(0.5 + 0.12 * k, dx, 0); vg.add(m); return m; });
    let dyn = [];
    function rebuild() {   // пътищата зависят от котвите на бъбреците (идват от модела)
      dyn.forEach(m => { vg.remove(m); m.geometry.dispose(); }); dyn = [];
      const a = V(0, 0, 0), b = V(0, 0, 0), cR = V(0, 0, 0), cL = V(0, 0, 0), d = m => { dyn.push(m); return m; };
      hilR(1, a); hilL(-1, b); d(tb([A.ao3, a.clone().lerp(A.ao3, 0.5).add(V(0, 0.4, -0.4)), a], 0.42, artM, 12)); d(tb([A.ao3.clone().add(V(0, 1.2, 0)), b.clone().lerp(A.ao3, 0.5).add(V(0, 1, -0.4)), b], 0.42, artM, 12));
      d(tb([a.clone().add(V(0, -0.6, 0.5)), a.clone().lerp(A.iv1, 0.5).add(V(0, -0.5, 0.6)), A.iv1], 0.48, venM, 12)); d(tb([b.clone().add(V(0, -0.6, 0.5)), V(1.5, -29.5, -11.8), A.iv1.clone().add(V(0, 1, 0.3))], 0.48, venM, 16));
      ureR(1, cR); ureL(-1, cL);
      const uR = [a.clone().add(V(0.6, -1.4, 0.3)), cR.clone().add(V(0.8, -2, 1)), V(-3.6, -42, -9), A.blad.clone().add(V(-1.8, 1.5, -1.5))], uL = [b.clone().add(V(-0.6, -1.4, 0.3)), cL.clone().add(V(-0.8, -2, 1)), V(3.6, -42, -9), A.blad.clone().add(V(1.8, 1.5, -1.5))];
      d(tb(uR, 0.32, ureM, 28)); d(tb(uL, 0.32, ureM, 28)); P.ureR = mkPath(T, uR, 40); P.ureL = mkPath(T, uL, 40);
      adrR(1, cR); adrL(-1, cL); lab.adr.copy(cL); lab.kid.copy(A.kL).add(V(2.5, -3, 2));
      // РААС
      P.agt = mkPath(T, [A.liv.clone().add(V(2, 3, 1)), V(-3, -12.5, -10), A.ra, A.rv, A.pt, V(-4, -3, -8.5), A.lungR], 60);
      P.ren = mkPath(T, [b.clone().add(V(0, -0.6, 0.5)), V(1.5, -29.5, -11.8), A.iv1.clone().add(V(0, 1, 0.3)), A.iv2, V(-2.6, -9, -8.5), A.ra], 50);
      P.a1R = mkPath(T, [A.ra, A.rv, A.pt, V(-4, -3, -8.5), A.lungR], 36); P.a1L = mkPath(T, [A.ra, A.rv, A.pt, V(4.5, -2.5, -9), A.lungL], 36);
      const down = [A.lv, A.ao0, V(0.8, 0.5, -8.8), A.arch, A.ao1, A.ao2];
      P.a2L = mkPath(T, [A.lungL, V(6, -4.5, -10.5), A.la].concat(down, [A.ao3, A.ao4]), 80); P.a2R = mkPath(T, [A.lungR, V(-3, -4, -11), A.la, A.lv], 30);
      P.a2adr = mkPath(T, [A.ao2, V(1.7, -21, -15.3), cL], 24); P.a2adrR = mkPath(T, [A.ao2, V(1.2, -22.5, -15.3), cR], 24); P.a2kid = mkPath(T, [A.ao3.clone().add(V(0, 1.2, 0)), b.clone().lerp(A.ao3, 0.5).add(V(0, 1, -0.4)), b], 20);
      P.a2br = mkPath(T, [A.arch, V(2.2, 12, -7.6), V(1.6, 21, -8.6), A.hyp], 36);
      P.a2art = arts.map(m => { const e = V(0, 0, 6.5).applyEuler(m.rotation).add(m.position); return mkPath(T, [m.position.clone().add(V(0, 2, -0.4)), m.position, e], 12); });
      // ANP: предсърдия → аорта → бъбреци
      P.anp = mkPath(T, [A.ra, V(0.5, -5, -9.5), A.la].concat(down, [A.ao3]), 70); P.anpR = mkPath(T, [A.ao3, a.clone().lerp(A.ao3, 0.5).add(V(0, 0.4, -0.4)), a], 16); P.anpL = P.a2kid;
      // потискане (пунктир): сърце → ЮГА, надбъбрек, хипофиза
      inh.forEach((q, k) => { const to = k === 0 ? b : k === 1 ? cL : A.pit, fromP = V(4.5, -5, -4), mid = fromP.clone().lerp(to, 0.5).add(k === 2 ? V(7, 0, 6) : V(7 - 3 * k, 0, 7)); q.tab = mkPath(T, [fromP, mid, to], 30); layDash(q); });
    }
    // пунктирни линии с T-образен край (потискане)
    const dashG = new T.BoxGeometry(1, 0.22, 0.22), ND = 13;
    const inh = [0, 1, 2].map(() => { const m = new T.MeshBasicMaterial({ color: lin(T, C.inh), transparent: true, opacity: 0, depthTest: false }), im = new T.InstancedMesh(dashG, m, ND + 1); im.frustumCulled = false; im.renderOrder = 21; g.add(im); return { im, m, tab: null }; });
    function layDash(q) { const a = ctx._a, b = ctx._b, X = V(1, 0, 0), Y = V(0, 1, 0), qq = new T.Quaternion(), s = V(1, 1, 1), M = new T.Matrix4();
      for (let k = 0; k < ND; k++) { pAt(q.tab, (k + 0.15) / ND * 0.96, a); pAt(q.tab, (k + 0.7) / ND * 0.96, b); const dir = b.clone().sub(a), len = dir.length(); qq.setFromUnitVectors(X, dir.normalize()); s.set(len, 1, 1); M.compose(a.clone().add(b).multiplyScalar(0.5), qq, s); q.im.setMatrixAt(k, M); }
      pAt(q.tab, 0.93, a); pAt(q.tab, 0.99, b); const dir = b.clone().sub(a).normalize(), per = new T.Vector3().crossVectors(dir, V(0, 0, 1)).normalize(); if (per.lengthSq() < 0.5) per.copy(Y); qq.setFromUnitVectors(X, per); s.set(2.6, 1.4, 1.4); M.compose(b, qq, s); q.im.setMatrixAt(ND, M); q.im.instanceMatrix.needsUpdate = true; }
    // ---- частици (над органите: depthTest = false → виждат се през стъкленото тяло) ----
    const mol = (kind, hex, N, size) => { const im = molMesh(ctx, sc, kind, hex, N, size * 0.85); im.material.depthTest = false; im.material.transparent = true; im.material.opacity = 0.82; im.renderOrder = 22; return im; };
    const k1 = low ? 0.6 : 1, im = { agt: mol("agt", C.agt, 10, 0.75), ren: mol("gran", C.renin, 40, 0.85), a1: mol("ang1", C.agt, 40, 0.62), a2: mol("ang2", C.ang2, Math.round(110 * k1), 0.75), anp: mol("anp", C.anp, Math.round(70 * k1), 0.7),
      na: mol("ion", C.na, 150, 0.5), kk: mol("ion", C.k, 30, 0.55), h2o: mol("h2o", C.h2o, 70, 0.5), ace: mol("gran", C.ace, 16, 0.6) };
    // ACE-инхибитор: кръст върху белите дробове
    const xM = new T.MeshBasicMaterial({ color: lin(T, C.blk), depthTest: false, transparent: true }), xg = new T.Group(); [0.785, -0.785].forEach(r => { const b = new T.Mesh(new T.BoxGeometry(7, 0.7, 0.4), xM); b.rotation.z = r; b.renderOrder = 23; xg.add(b); }); xg.position.set(0, -5, -2); xg.visible = false; g.add(xg); const xg2 = xg.clone(); xg2.position.set(2.2, -27, -9); xg2.scale.setScalar(0.6); g.add(xg2);
    // ---- блок тъкан (етап 1): клетки | интерстиций | капиляр ----
    const TS = 1.7, tg = new T.Group(); tg.position.set(70, -8, 0); tg.scale.setScalar(TS); g.add(tg);
    const TH = 30, TD = 11, TW = 40, cellM = pMat(ctx, C.cell, { ns: 0.5, na: 0.3, bump: 0.25, ro: 0.5, cc: 0.3, fres: [0.55, 0.95], sss: 0.3, k: 0.75 });
    const cells = new T.InstancedMesh(rbox(T, 1, 1, 1, 0.16), cellM, 6), nucs = new T.InstancedMesh(lump(T, 1, 1, 1, 1, 3, 2), pMat(ctx, C.nuc, { ns: 1.4, na: 0.45, bump: 0.45, ro: 0.85, cc: 0, env: 0.15, k: 0.26 }), 6); cells.frustumCulled = nucs.frustumCulled = false; cells.renderOrder = 3; tg.add(nucs, cells);
    const isf = new T.Mesh(rbox(T, 1, 1, 1, 0.06), pMat(ctx, C.isf, { ns: 0.3, na: 0.2, bump: 0, ro: 0.6, cc: 0.15, fres: [0.1, 0.5], k: 0.8 })); isf.renderOrder = 2; tg.add(isf);
    const capW = new T.Mesh(new T.CylinderGeometry(0.5, 0.5, TH, 24, 1, true), pMat(ctx, "#c26a76", { ns: 0.6, na: 0.25, bump: 0.2, ro: 0.5, cc: 0.4, fres: [0.3, 0.92], side: T.DoubleSide })); capW.renderOrder = 4; tg.add(capW);
    const rbcs = new T.InstancedMesh(rbcGeo(T, 1, low ? 12 : 18), pMat(ctx, C.rbc, { ns: 2, na: 0.2, bump: 0.15, ro: 0.65, cc: 0.1, env: 0.25 }), 20); rbcs.frustumCulled = false; tg.add(rbcs);
    const ts = { wI: 0, wS: 0, wP: 0, xI: 0, xS: 0, xP: 0 }, amp = (x, x0) => x0 * clamp(1 + 4 * (x / x0 - 1), 0.45, 1.8), lT = { icf: V(0, 0, 0), isf: V(0, 0, 0), pv: V(0, 0, 0), body: V(-17, 33, 0) };
    function tissue(S, dt, t) {
      const eI = amp(num(S.ICF, 28.49), 28.49), eS = amp(num(S.ISF, 10.69), 10.69), eP = amp(num(S.PV, 2.91), 2.91), k = TW / 42.09, f = st.t < 0.3 ? 1e3 : 2.5;
      ts.wI = ease(ts.wI, eI * k, f, dt); ts.wS = ease(ts.wS, eS * k, f, dt); ts.wP = ease(ts.wP, eP * k, f, dt);
      const x0 = -(ts.wI + ts.wS + ts.wP + 1.6) / 2; ts.xI = x0 + ts.wI / 2; ts.xS = x0 + ts.wI + 0.8 + ts.wS / 2; ts.xP = x0 + ts.wI + ts.wS + 1.6 + ts.wP / 2;
      const m = ctx._m, q = ctx._q.identity(), s = ctx._s, p = ctx._v, cw = ts.wI / 2, ch = TH / 3;
      for (let c = 0; c < 6; c++) { const cx = ts.xI + ((c & 1) - 0.5) * cw, cy = ((c >> 1) - 1) * ch; const j1 = hsh(c, 71) - 0.5, j2 = hsh(c, 72) - 0.5; m.compose(p.set(cx + 0.3 * j1, cy + 0.3 * j2, 0.5 * j1), q, s.set(cw - 0.45 - 0.5 * Math.abs(j1), ch - 0.45 - 0.5 * Math.abs(j2), TD * (0.94 + 0.1 * j2))); cells.setMatrixAt(c, m); const r = Math.min(cw, ch) * (0.2 + 0.05 * j2); m.compose(p.set(cx + 0.3 * cw * j1, cy + 0.25 * ch * j2, -0.5), q, s.set(r * 1.15, r * 0.9, r)); nucs.setMatrixAt(c, m); }
      cells.instanceMatrix.needsUpdate = nucs.instanceMatrix.needsUpdate = true;
      isf.position.x = ts.xS; isf.scale.set(ts.wS, TH, TD); capW.position.x = ts.xP; capW.scale.set(ts.wP, 1, ts.wP);
      const nr = Math.round(clamp(14 * num(S.Hct, 0.41) / 0.41, 2, 20)), rs = Math.min(ts.wP * 0.72, 2.6);
      for (let j = 0; j < nr; j++) { const u = fr(j * 0.618 + t * 0.07); ctx._q.setFromEuler(ctx._eu.set(1.2 + hsh(j, 2), t * 0.3 + j, 0.4 * hsh(j, 5))); m.compose(p.set(ts.xP + (hsh(j, 1) - 0.5) * ts.wP * 0.2, (u - 0.5) * (TH - 2), (hsh(j, 3) - 0.5) * ts.wP * 0.2), ctx._q, s.set(rs, rs, rs)); rbcs.setMatrixAt(j, m); }
      rbcs.count = nr; rbcs.instanceMatrix.needsUpdate = true;
      const X = tg.position.x, Y = tg.position.y, tp = (m, x, y, z, k, rx, ry) => put(ctx, m, X + TS * x, Y + TS * y, TS * z, k * TS * 0.62, rx, ry), jig = (j, sd) => 0.35 * Math.sin(t * (0.7 + hsh(j, sd)) + j * 1.7);
      // K⁺ в клетките (4 на клетка)
      for (let j = 0; j < 24; j++) { const c = j % 6, cx = ts.xI + ((c & 1) - 0.5) * cw, cy = ((c >> 1) - 1) * ch; tp(im.kk, cx + (hsh(j, 11) - 0.5) * (cw - 2.6) + jig(j, 1), cy + (hsh(j, 12) - 0.5) * (ch - 2.6) + jig(j, 2), (hsh(j, 13) - 0.5) * 5, 1.5, 0, 0); }
      // Na⁺ извън клетките: плътност ∝ Na (усилено 4×), брой = плътност × обем
      const nd = amp(num(S.Na, 140), 140) / 140, nS = clamp(26 * nd * ts.wS / (10.69 * k), 0, 70), nP = clamp(7 * nd * ts.wP / (2.91 * k), 0, 20);
      for (let j = 0; j < nS; j++) tp(im.na, ts.xS + (hsh(j, 21) - 0.5) * (ts.wS - 1.2) + jig(j, 3), (hsh(j, 22) - 0.5) * (TH - 2) + jig(j, 4), (hsh(j, 23) - 0.5) * 7, 1.4 * Math.min(1, nS - j), 0, 0);
      for (let j = 0; j < nP; j++) tp(im.na, ts.xP + (hsh(j, 31) - 0.5) * ts.wP * 0.5, (fr(hsh(j, 32) + t * 0.05) - 0.5) * (TH - 2), (hsh(j, 33) - 0.5) * ts.wP * 0.5, 1.4 * Math.min(1, nP - j), 0, 0);
      // вода: през клетъчната мембрана и капилярната стена, в двете посоки
      const xb = ts.xI + ts.wI / 2 + 0.4, xc = ts.xP - ts.wP / 2 - 0.4, nw = low ? 14 : 22;
      for (let j = 0; j < nw; j++) { const cap = j % 3 === 2, x = (cap ? xc : j % 2 ? xb : ts.xI) + (cap ? 2 : 2.6) * Math.sin(t * (0.5 + 0.4 * hsh(j, 41)) + j * 2.1); tp(im.h2o, x, (hsh(j, 42) - 0.5) * (TH - 3), (hsh(j, 43) - 0.5) * 6, 1.5, t + j, j); }
      lT.icf.set(X + TS * ts.xI, Y + TS * (TH / 2 + 2.5), 0); lT.isf.set(X + TS * (ts.xS - 2), Y - TS * (TH / 2 + 2.5), 0); lT.pv.set(X + TS * (ts.xP + 1.5), Y + TS * (TH / 2 + 2.5), 0);
      const nK = clamp(2 * num(S.K, 4.2) / 4.2, 0, 6); for (let j = 0; j < nK; j++) tp(im.kk, ts.xP + (hsh(j, 61) - 0.5) * ts.wP * 0.5, (fr(hsh(j, 62) + t * 0.05) - 0.5) * (TH - 2), (hsh(j, 63) - 0.5) * ts.wP * 0.5, 1.4 * Math.min(1, nK - j), 0, 0);
    }
    P.drink = mkPath(T, [A.mouth.clone().add(V(0, 1, 9)), A.mouth, V(0, 16, -5.5), V(0.5, 2, -11), V(2, -13, -9), A.stom], 40);
    rebuild();
    const ex = { ang: 1, eff: 1, anp: 1, ren: 1, th: 0 };
    return Object.assign(sc, { st, A,
      upd(ctx, S, dt, t, i) {
        st.t += dt; const raas = i === 4, anpS = i === 6, fl = i === 0;
        tg.visible = fl; xg.visible = xg2.visible = false; skinM.userData.U.uA0.value = fl ? 0.1 : 0.05;
        const aldoN = clamp(num(S.aldoN, 1), 0, 4), angN = clamp(num(S.angN, 1), 0, 6), renN = clamp(num(S.renN, 1), 0, 6), anpN = clamp(num(S.anpN, 1), 0, 2.5);
        ex.ang = ease(ex.ang, angN, 2, dt); ex.anp = ease(ex.anp, anpN, 2, dt); ex.ren = ease(ex.ren, renN, 2, dt); ex.th = ease(ex.th, num(S.thirstOn, 0) ? 1 : 0, 2, dt);
        kids.forEach(un => kidGlow(un, fl ? 0 : clamp(0.2 * aldoN, 0, 0.9) * (0.85 + 0.15 * Math.sin(t * 2.2))));
        atria(clamp((num(S.BV, 4.91) / 4.91 - 1) * 1.6, -0.14, 0.2) + (anpS ? 0.012 * Math.sin(t * 6.5) : 0));
        ex.eff = ease(ex.eff, clamp(num(S.angEffN, angN), 0, 6), 2, dt); const ak = clamp(1.25 - 0.3 * ex.eff, 0.45, 1.3);   // ефективен AT1 сигнал arts.forEach(m => m.scale.set(ak, ak, 1));
        inh.forEach(q => { q.im.visible = anpS; q.m.opacity = anpS ? clamp(0.2 + 0.6 * ex.anp, 0.08, 1) * (0.8 + 0.2 * Math.sin(t * 3)) : 0; });
        if (fl) { tissue(S, dt, t); if (ex.th > 0.02) run(ctx, im.h2o, P.drink, 9 * ex.th, t * 0.16, 1.5, 0.5, 5); }
        if (raas) {
          run(ctx, im.agt, P.agt, low ? 4 : 5, t * 0.035, 1.4, 0.3, 1);
          run(ctx, im.ren, P.ren, clamp(6 * ex.ren, 0, 30), t * 0.045, 1.4, 0.45, 2);
          run(ctx, im.a1, P.a1R, clamp(2 * ex.ren, 0, 14), t * 0.07, 1.4, 0.2, 3); run(ctx, im.a1, P.a1L, clamp(2 * ex.ren, 0, 14), t * 0.07, 1.4, 0.2, 4);
          const n2 = clamp(ex.ang, 0, 5) * k1;
          run(ctx, im.a2, P.a2L, 13 * n2, t * 0.04, 1.3, 0.35, 5); run(ctx, im.a2, P.a2R, 3 * n2, t * 0.09, 1.4, 0.5, 6); run(ctx, im.a2, P.a2adr, 3 * n2, t * 0.12, 1.4, 0.3, 7); run(ctx, im.a2, P.a2adrR, 2 * n2, t * 0.12, 1.4, 0.3, 8);
          run(ctx, im.a2, P.a2kid, 3 * n2, t * 0.14, 1.4, 0.25, 9); run(ctx, im.a2, P.a2br, 4 * n2, t * 0.06, 1.3, 0.2, 10); P.a2art.forEach((q, k) => run(ctx, im.a2, q, 2 * n2, t * 0.18, 1.2, 0.12, 11 + k));
          // ACE: ензимът е върху ендотела на белодробните капиляри (точките са увеличени)
          for (let j = 0; j < 6; j++) { const sd = j % 2 ? 1 : -1; put(ctx, im.ace, sd * (8.5 + 3 * hsh(j, 51)), -13 + 15 * hsh(j, 52), -6.5 + 2 * hsh(j, 53), 0.85, j, j * 2); }
          xg.visible = !!num(S.aceBlock, 0); xg2.visible = !!num(S.at1Block, 0);
        }
        if (anpS) {
          const na = clamp(ex.anp, 0, 2.5) * k1; run(ctx, im.anp, P.anp, 15 * na, t * 0.045, 1.35, 0.35, 21); run(ctx, im.anp, P.anpR, 4 * na, t * 0.16, 1.4, 0.25, 22); run(ctx, im.anp, P.anpL, 4 * na, t * 0.16, 1.4, 0.25, 23);
          const v = clamp(num(S.V, 0.68), 0.1, 12), sp = t * clamp(0.02 + 0.06 * v, 0.02, 0.45) , nNa = clamp(6 * num(S.UNaDay, 113) / 113, 0, 26), nW = clamp(3 + 5 * v, 3, 22);
          [P.ureR, P.ureL].forEach((q, k) => { run(ctx, im.na, q, nNa, sp, 1.25, 0.14, 31 + k); run(ctx, im.h2o, q, nW, sp * 1.1 + 0.3, 1.2, 0.14, 33 + k); });
        }
        flush(sc);
      },
      lab(ctx, S, i) {
        const f1 = v => fx(num(v, 0), 1), W = (x, y, z) => ctx._d.set(x, y, z);
        if (i === 0) { label(ctx, TT(TX.icf) + " " + f1(S.ICF) + " L", lT.icf); label(ctx, TT(TX.isf) + " " + f1(S.ISF) + " L", lT.isf); label(ctx, TT(TX.pv) + " " + f1(S.PV) + " L", lT.pv); label(ctx, TT(TX.body) + " " + f1(num(S.TBW, num(S.ICF, 0) + num(S.ISF, 0) + num(S.PV, 0))) + " L", lT.body); if (ex.th > 0.5) label(ctx, TT(TX.drink), W(9, 24, 6)); return; }
        if (i === 4) { label(ctx, TT(TX.liver), W(-19, -22, 2)); label(ctx, TT(num(S.aceBlock, 0) ? TX.aceI : TX.lungs), W(-17, 4, -2)); label(ctx, TT(TX.adr), W(lab.adr.x + 5, lab.adr.y + 1.5, lab.adr.z)); label(ctx, TT(TX.kid), W(lab.kid.x + 5, lab.kid.y - 2, lab.kid.z)); label(ctx, TT(num(S.at1Block, 0) ? TX.at1I : TX.arts), W(3, -36, -8)); label(ctx, TT(TX.hyp), W(17, 31, -8), A.hyp); return; }
        label(ctx, TT(TX.atria) + ": " + TT(TX.anp), W(21, -2, -2), A.la); label(ctx, TT(TX.jga), W(23, -31, -6), lab.kid); label(ctx, TT(TX.adrI), W(24, -19, -6), lab.adr); label(ctx, TT(TX.pit), W(17, 27, -6), A.pit); label(ctx, TT(TX.urine), W(15, -47, -4), A.blad);
      }
    });
  }

  // ================= СЦЕНА 1: МОЗЪК В САГИТАЛЕН СРЕЗ (етап 2) =================
  // Рамка: cm, центърът на мозъка е в началото; +z = напред, +y = нагоре; срезът е равнината x = 0 (вижда се половината x < 0).
  const BSEC = `uniform vec4 uBe;
vec3 capCol(vec3 P,inout float rf){vec2 q=P.zy/3.;   /* 3 = SCL[1] */float n=e3f(vec3(q*.42,1.3)),n2=e3f(vec3(q*1.5,4.7));
 vec3 wm=vec3(.23,.145,.165),gm=vec3(.125,.062,.08),dk=vec3(.035,.014,.02);
 vec2 c=(q-uBe.xy)/uBe.zw;float d=length(c)+.10*(n-.5);
 float gy=smoothstep(.30,.5,abs(fract(n*6.+n2*.6)-.5));          /* гънки: ивици сиво вещество */
 float rim=smoothstep(.70,.86,d);
 vec3 col=mix(wm,gm,clamp(rim*.9+gy*.45*smoothstep(.5,.8,d),0.,1.));
 float cc=(1.-smoothstep(.035,.075,abs(d-.43)))*smoothstep(-.25,.05,c.y);      /* corpus callosum: светла дъга */
 col=mix(col,vec3(.29,.2,.22),cc*.8);
 float ven=(1.-smoothstep(.0,.05,abs(d-.33)-.025))*smoothstep(-.1,.15,c.y)*smoothstep(.75,.2,abs(c.x)); /* страничен вентрикул/septum — тъмна цепка */
 col=mix(col,dk,ven*.7);
 float st=smoothstep(.02,-.25,c.y)*smoothstep(.55,.2,abs(c.x+.1));                /* ствол и междинен мозък: по-плътно бяло вещество с влакна */
 col=mix(col,wm*(.86+.2*smoothstep(.4,.6,fract(q.y*1.6+n2*2.))),st*.8);
 col*=.9+.2*n2;rf=.62;return col;}`;
  function sBrain(ctx) {
    ctx.pk = 0.28; ctx.mk = 0.5;
    const T = ctx.T, sc = { g: new T.Group(), ims: [] }, root = sc.g, g = new T.Group(), low = ctx.low, V = (x, y, z) => new T.Vector3(x, y, z), st = { t: 0, ready: 0, os: 1, th: 0, adh: 2.8, baro: 0 }; root.add(g);   // g: процедурните структури (увеличени)
    const CUT = -0.55, KW = SCL[1], clip = [new T.Plane(new T.Vector3(-1, 0, 0), CUT * KW)], U = { uPn: { value: V(1, 0, 0) }, uPd: { value: CUT * KW }, uBe: { value: new T.Vector4(0.4, 1.9, 8.1, 5.9) } };
    (window.ORG && ORG.load ? ORG.load("brain", ctx.real ? { roughness: 0.82, clearcoat: 0.3, variation: 0.42, dark: 0.7, scale: 1.6, tint: [0.88, 0.64, 0.68] } : { clearcoat: 0, env: 0.3 }) : Promise.reject(new Error("no ORG"))).then(o => { if (ctx.dead) { o.userData.dispose(); return; } (ctx.orgD = ctx.orgD || []).push(o.userData.dispose);
      ORG.fit(o, 16.6); root.add(o); o.traverse(m => { if (m.isMesh) { m.material.clippingPlanes = clip; capPatch(m.material, "br", U, BSEC); m.material.needsUpdate = true; } }); }).catch(e => { if (!ctx.dead) console.warn("volreg-3d: brain", e && e.message); }).then(() => { st.ready = 1; });
    // ---- хипоталамус, стволче, хипофиза (процедурни, увеличени ≈ 2×) ----
    const X0 = CUT + 0.3, HY = V(X0, -1.35, 1.5), ST0 = V(X0, -2.45, 2.2), ST1 = V(X0, -3.2, 2.55), PP = V(X0, -3.95, 2.2), PA = V(X0, -4.0, 3.3), SON = V(X0 + 0.25, -1.95, 2.45), PVN = V(X0 + 0.25, -0.85, 1.2), OV = V(X0 + 0.3, -1.25, 3.25);
    const hypM = pMat(ctx, C.hyp, { ns: 2.2, na: 0.3, bump: 0.3, ro: 0.5, cc: 0.5, sss: 0.3, fres: [0.82, 1], em: C.thirst, ei: 0 });
    const hyp = new T.Mesh(lump(T, 1, 0.3, 0.95, 1.45, 11, 3), hypM); hyp.position.copy(HY); hyp.renderOrder = 3; g.add(hyp);
    const stalk = tube(ctx, [ST0.clone().add(V(0, 0.5, -0.2)), ST0, ST1, PP.clone().add(V(0, 0.35, 0.1))], 0.3, C.hyp, { fres: [0.45, 0.95], ns: 3, seg: 16 }); stalk.renderOrder = 3; g.add(stalk);
    const pitP = new T.Mesh(lump(T, 0.72, 0.8, 0.95, 0.85, 12, 3), pMat(ctx, C.pitP, { ns: 3, na: 0.25, bump: 0.3, ro: 0.5, cc: 0.5, sss: 0.3, fres: [0.4, 0.95] })); pitP.position.copy(PP); pitP.renderOrder = 3; g.add(pitP);
    { const me = new T.Mesh(lump(T, 0.46, 0.7, 0.8, 1, 16, 2), hypM); me.position.copy(ST0).add(V(-0.05, 0.25, -0.1)); me.renderOrder = 3; g.add(me); }   // median eminence: плавен преход хипоталамус → стволче
    const pitA = new T.Mesh(lump(T, 0.86, 0.85, 0.95, 0.9, 13, 3), pMat(ctx, C.pitA, { ns: 3, na: 0.3, bump: 0.35, ro: 0.5, cc: 0.55, sss: 0.25 })); pitA.position.copy(PA); g.add(pitA);
    // ---- неврони SON/PVN, аксони през стволчето до задната хипофиза ----
    const NA = low ? 5 : 8, R = RNG(21), neuG = lump(T, 0.17, 1, 1.2, 1, 14, 1), neuM = pMat(ctx, C.neu, { ns: 5, na: 0.3, bump: 0.2, ro: 0.5, cc: 0.4 }), neu = new T.InstancedMesh(neuG, neuM, NA), bou = new T.InstancedMesh(new T.SphereGeometry(0.075, 8, 6), neuM, NA); neu.frustumCulled = bou.frustumCulled = false; g.add(neu, bou);
    const axM = pMat(ctx, C.axon, { ns: 6, na: 0.15, bump: 0, ro: 0.5, cc: 0.3 }), ax = [], M = new T.Matrix4(), Q = new T.Quaternion(), S1 = V(1, 1, 1);
    for (let k = 0; k < NA; k++) { const nuc = k % 2 ? PVN : SON, a = nuc.clone().add(V(0.25 * (R() - 0.5), 0.5 * (R() - 0.5), 0.6 * (R() - 0.5))), e = PP.clone().add(V(0.35 * (R() - 0.3), 0.55 * (R() - 0.5), 0.6 * (R() - 0.5))), o = 0.12 * (R() - 0.5);
      const pts = [a, a.clone().lerp(ST0, 0.6).add(V(0.1, 0.1, 0)), ST0.clone().add(V(0.12 + o, 0, o)), ST1.clone().add(V(0.12 - o, 0, o)), e]; const tb = tube(ctx, pts, 0.045, null, { mat: axM, seg: 24 }); g.add(tb); ax.push(mkPath(T, pts, 40));
      M.compose(a, Q.setFromEuler(new T.Euler(R() * 3, R() * 3, 0)), S1); neu.setMatrixAt(k, M); M.compose(e, Q.identity(), S1); bou.setMatrixAt(k, M); }
    // ---- капиляри на неврохипофизата и отвеждаща вена ----
    const capM = pMat(ctx, C.art, { ns: 4, na: 0.25, bump: 0.2, ro: 0.45, cc: 0.5 });
    [[0.5, 0.25], [-0.2, -0.3], [0.1, 0.05]].forEach(([dy, dz], k) => { const pts = []; for (let j = 0; j <= 6; j++) { const a = j / 6 * Math.PI * 1.6 + k; pts.push(PP.clone().add(V(0.42 + 0.1 * Math.sin(a * 2), dy * 0.6 + 0.42 * Math.sin(a), dz + 0.5 * Math.cos(a)))); } g.add(tube(ctx, pts, 0.06, null, { mat: capM, seg: 24 })); });
    const veinP = [PP.clone().add(V(0.45, -0.3, -0.2)), V(X0 + 0.4, -4.8, 1.5), V(X0 + 0.4, -5.4, 1.7), V(X0 + 0.4, -5.9, 2.2)]; g.add(tube(ctx, veinP, 0.11, null, { mat: capM, seg: 16 })); const vein = mkPath(T, veinP, 24);
    // ---- осморецепторна клетка (OVLT) и връзката ѝ със SON ----
    const osm = new T.Mesh(lump(T, 0.34, 1, 1.1, 0.9, 15, 3), pMat(ctx, C.osmR, { ns: 4, na: 0.35, bump: 0.4, ro: 0.5, cc: 0.3, sss: 0.3, fres: [0.75, 1], k: 0.3 })); osm.position.copy(OV); g.add(osm);
    const osP = [OV, OV.clone().lerp(SON, 0.5).add(V(0.1, -0.25, 0)), SON]; g.add(tube(ctx, osP, 0.03, null, { mat: axM, seg: 10 })); const osT = mkPath(T, osP, 16);
    // ---- път от барорецепторите (n. IX, X → NTS → хипоталамус) по ствола ----
    const baP = [V(X0, -7.0, -2.5), V(X0, -5.4, -1.5), V(X0, -2.9, -0.1), V(X0, -1.7, 0.5), PVN]; g.add(tube(ctx, baP, 0.03, null, { mat: axM, seg: 20 })); const baT = mkPath(T, baP, 30);
    const imV = molMesh(ctx, sc, "ion", C.adh, 110, 0.12, { k: 0.8 }), imS = molMesh(ctx, sc, "ion", C.osmR, 12, 0.1), imB = molMesh(ctx, sc, "ion", C.aff, 14, 0.11);
    const lb = { hyp: HY.clone().add(V(0.6, 1.9, -1.9)), son: SON.clone().add(V(0.5, -1.2, 2.6)), osm: OV.clone().add(V(0.4, 1.3, 1.7)), pp: PP.clone().add(V(0.6, -1.0, -2.6)), pa: PA.clone().add(V(0.5, -0.9, 2.2)), ba: V(X0 + 0.3, -5.6, -3.6) };
    const lt = { son: SON.clone(), osm: OV.clone(), pp: PP.clone(), pa: PA.clone() };
    { const KH = 0.6;   /* формите са моделирани ≈ 1,6× → 0,6 ги връща към реалния размер (аденохипофиза ≈ 1 cm) */ g.scale.setScalar(KH); g.position.copy(HY).multiplyScalar(1 - KH); g.position.x = X0 * (1 - KH); g.updateMatrix(); g.add(imV, imS, imB); Object.values(lb).concat(Object.values(lt)).forEach(v => v.applyMatrix4(g.matrix)); }
    return Object.assign(sc, { st,
      upd(ctx, S, dt, t) {
        st.t += dt; const adh = st.adh = ease(st.adh, clamp(num(S.ADH, 2.8), 0, 40), 2, dt);
        // обем на осморецептора ∝ 1/Posm (усилено: 1 % промяна → ≈ 9 % радиус)
        st.os = ease(st.os, clamp(1 + 9 * (290 / clamp(num(S.Posm, 290), 220, 360) - 1), 0.5, 1.6), 2, dt); osm.scale.setScalar(st.os);
        st.th = ease(st.th, num(S.thirstOn, 0) ? 1 : 0, 2, dt); hypM.emissiveIntensity = st.th * (1.0 + 0.3 * Math.sin(t * 3));
        st.baro = ease(st.baro, clamp((4.75 - num(S.BV, 4.91)) / 0.1, 0, 7), 2, dt);
        const nv = clamp(0.4 + 0.4 * adh, 0, low ? 7 : 9), sp = t * clamp(0.035 + 0.012 * adh, 0.03, 0.3);
        for (let k = 0; k < NA; k++) run(ctx, imV, ax[k], nv, sp, 1, 0.05, k * 3 + 1);
        run(ctx, imV, vein, clamp(1.2 * adh, 0, 20), t * 0.25, 0.85, 0.07, 40);
        run(ctx, imS, osT, clamp((num(S.Posm, 290) - 283) / 3, 0, 8), t * 0.6, 1, 0, 50); run(ctx, imB, baT, st.baro, t * 0.35, 1, 0, 60);
        flush(sc);
      },
      lab(ctx, S) { label(ctx, TT(TX.hyp), lb.hyp); label(ctx, TT(TX.pitP), lb.pp, lt.pp); label(ctx, TT(TX.osmR), lb.osm, lt.osm); label(ctx, TT(TX.son), lb.son, lt.son); label(ctx, TT(TX.pitA), lb.pa, lt.pa); if (st.baro > 0.5) label(ctx, TT(TX.baro), lb.ba); else if (st.th > 0.5) label(ctx, TT(TX.thirst), ctx._d.copy(lb.hyp).setY(lb.hyp.y + 1.2)); }
    });
  }

  // ================= СЦЕНА 2: ГЛАВНА КЛЕТКА НА СЪБИРАТЕЛНИЯ КАНАЛ (етапи 3 и 6) =================
  // Рамка: µm; луменът е горе (апикалната мембрана y = +4,5), кръвта е долу. Белтъците са увеличени ≈ 160× (nm → µm), извънклетъчната страна сочи извън клетката.
  const EK = 160;
  function protFam(ctx, g, kind, hex, n) {
    const T = ctx.T, mat = pMat(ctx, hex, { ns: 4, na: 0.35, bump: 0.45, ro: 0.8, cc: 0, env: 0.15, sss: 0.2, edge: 0.3, k: 0.24 }), fam = { ims: [], n, s: EK / 1000 };
    const mk = geo => { const im = new T.InstancedMesh(geo, mat, n); im.instanceMatrix.setUsage(T.DynamicDrawUsage); im.frustumCulled = false; g.add(im); if (fam.ims[0]) im.instanceMatrix.array.set(fam.ims[0].instanceMatrix.array); fam.ims.push(im); return im; };
    const fb = mk(protGeo(T, kind));
    if (ctx.real && PDB[kind] && typeof MK !== "undefined" && MK.loadMesh) Promise.all(PDB[kind].map(u => MK.loadMesh(T, u))).then(gs => { if (ctx.dead) return; gs.forEach(gg => mk(gg)); fb.visible = false; fam.ims.forEach(im => { im.instanceMatrix.needsUpdate = true; }); })
      .catch(e => { if (!ctx.dead) console.warn("volreg-3d:", kind, e && e.message); });
    return fam;
  }
  function fset(ctx, fam, i, x, y, z, k, flip, ry) { ctx._q.setFromEuler(ctx._eu.set(flip ? Math.PI : 0, ry || 0, 0)); const s = fam.s * k; ctx._s.set(s, s, s); ctx._m.compose(ctx._v.set(x, y, z), ctx._q, ctx._s); for (let j = 0; j < fam.ims.length; j++) fam.ims[j].setMatrixAt(i, ctx._m); }
  const fdone = fam => { for (let j = 0; j < fam.ims.length; j++) fam.ims[j].instanceMatrix.needsUpdate = true; };
  function sCell(ctx) {
    ctx.pk = 0.5; ctx.mk = 0.72;
    const T = ctx.T, sc = { g: new T.Group(), ims: [] }, g = sc.g, low = ctx.low, V = (x, y, z) => new T.Vector3(x, y, z), st = { t: 0, lum: new T.Color(), cL: null, cH: null };
    const NC = 3, CW = 10.2, yA = 4.5, yB = -4.5, cx = c => (c - 1) * CW, yC = -10.4;
    // ---- клетки, мембрани, ядра, базална мембрана, капиляр, лумен ----
    const DA = [0.5, 0.82, 0.62], cOf = x => clamp(Math.round(x / CW) + 1, 0, NC - 1), dome = (xl, c) => DA[c] * Math.cos(clamp(xl / (CW / 2), -1, 1) * Math.PI / 2), ay = x => { const c = cOf(x); return yA + dome(x - cx(c), c); };
    // клетките не са еднакви: различна височина на купола, вълнисти странични граници (общи за двете съседки), текстурата не се повтаря (геометрията е в световни координати)
    const domed = (geo, y0, c, wav) => { const p = geo.attributes.position; for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i); if (y > y0) p.setY(i, y + dome(x, c)); if (wav) { const b = x > 0 ? c + 1 : c; p.setX(i, x + 0.2 * Math.sin(y * 1.15 + b * 2.3) * sm((Math.abs(x) - CW * 0.3) / (CW * 0.2))); } } geo.translate(cx(c), 0, 0); geo.computeVertexNormals(); return geo; };
    const tri = (mk, mat, y0, wav, y) => { const q = new T.Group(); for (let c = 0; c < NC; c++) { const m = new T.Mesh(domed(mk(), y0, c, wav), mat); m.position.y = y || 0; q.add(m); } return q; };
    const backM = pMat(ctx, C.cell, { ns: 2.6, na: 0.55, bump: 0.6, ro: 0.68, cc: 0.2, sss: 0.4, edge: 0.3, k: 0.46 }), back = tri(() => rbox(T, CW - 0.1, yA - yB, 4.0, 0.5, 14, 12, 6).translate(0, 0, -2.25), backM, 0.5, 1);
    const cells = tri(() => rbox(T, CW - 0.1, yA - yB, 4.3, 0.5, 14, 12, 6).translate(0, 0, 2.05), pMat(ctx, C.cyt, { ns: 0.8, na: 0.3, bump: 0.25, ro: 0.5, cc: 0.1, sss: 0.3, fres: [0.05, 0.42], env: 0.15 }), 0.5, 1); cells.children.forEach(m => { m.renderOrder = 6; });
    const memM = pMat(ctx, C.mem, { ns: 5, na: 0.5, bump: 0.7, ro: 0.6, cc: 0.2, sss: 0.3, tr: 1, op: 0.9, dw: true, k: 0.4 }), memA = tri(() => rbox(T, CW + 0.1, 0.5, 8.5, 0.2, 14, 2, 8).translate(0, 0, -0.1), memM, -9, 0, yA), memB = tri(() => rbox(T, CW + 0.1, 0.5, 8.5, 0.2, 14, 2, 8).translate(0, 0, -0.1), memM, 9, 0, yB);
    const nuG = lump(T, 1.75, 1.15, 0.9, 1, 31, 3), nuM = pMat(ctx, C.nuc, { ns: 2.2, na: 0.45, bump: 0.5, ro: 0.82, cc: 0, env: 0.15, sss: 0.2, k: 0.24, em: C.aldo, ei: 0 }), nuc = new T.InstancedMesh(nuG, nuM, NC); nuc.frustumCulled = false;
    const M = new T.Matrix4(), NU = [];
    for (let c = 0; c < NC; c++) { const p = V(cx(c) + [0.6, -0.5, 1.0][c], [-1.3, -0.9, -1.6][c], 1.5); NU.push(p); ctx._q.setFromEuler(ctx._eu.set(0.5 * c, 1.3 * c, 0.3 * c)); const k = [1, 1.12, 0.92][c]; M.compose(p, ctx._q, ctx._s.set(k, k * 0.95, k)); nuc.setMatrixAt(c, M); }
    g.add(back, nuc, memA, memB, cells);
    const bm = new T.Mesh(rbox(T, NC * CW + 1, 0.5, 8.8, 0.2, 12, 2, 6), pMat(ctx, C.bm, { ns: 2, na: 0.3, bump: 0.3, ro: 0.6, cc: 0.2, tr: 1, op: 0.75, dw: true })); bm.position.y = yB - 1.15; g.add(bm);
    const capP = [V(-21, yC - 0.6, 0), V(-10, yC, 0.4), V(0, yC + 0.2, 0), V(10, yC, -0.4), V(21, yC - 0.6, 0)], capT = mkPath(T, capP, 40);
    const capW = tube(ctx, capP, 2.3, "#9a4452", { fres: [0.12, 0.85], cc: 0.15, env: 0.25, ns: 1.6, na: 0.4, bump: 0.5, seg: 40 }); capW.renderOrder = 5; g.add(capW);
    { const inM = pMat(ctx, "#5a1a22", { ns: 1.2, na: 0.4, bump: 0.4, ro: 0.7, cc: 0.1, env: 0.15, side: T.BackSide, k: 0.22 }); g.add(tube(ctx, capP, 2.22, null, { mat: inM, seg: 40 }));   // тъмна вътрешност (задната стена)
      const rm = pMat(ctx, "#9a4452", { ns: 2, na: 0.4, bump: 0.5, ro: 0.55, cc: 0.3 }); [0, 1].forEach(e => { const r = new T.Mesh(new T.TorusGeometry(2.3, 0.2, 10, 32), rm), c = capP[e ? 4 : 0], d = capP[e ? 3 : 1].clone().sub(c).normalize(); r.position.copy(c); r.quaternion.setFromUnitVectors(V(0, 0, 1), d); g.add(r); }); }   // ендотелна стена по среза
    const rbc = mInst(ctx, sc, rbcGeo(T, 2.0, low ? 12 : 18), pMat(ctx, C.rbc, { ns: 2, na: 0.2, bump: 0.15, ro: 0.65, cc: 0.1, env: 0.25 }), 14);
    const lumM = pMat(ctx, C.uLo, { ns: 0.2, na: 0.12, bump: 0, ro: 0.3, cc: 0.3, fres: [0.1, 0.42], cc: 0.1, env: 0.2 }), lum = new T.Mesh(rbox(T, NC * CW + 0.4, 3.6, 8.3, 1.6, 16, 8, 8), lumM); lum.position.y = yA + 2.45; lum.renderOrder = 7; g.add(lum);
    // ---- белтъци ----
    const N2 = NC * 4, F = { aqp: protFam(ctx, g, "aqp", C.aqp, N2), aq3: protFam(ctx, g, "aqp", C.aqp3, NC * 2), v2: protFam(ctx, g, "gpcr", C.v2r, NC * 2), gs: protFam(ctx, g, "gs", C.gs, NC * 2), enac: protFam(ctx, g, "enac", C.enac, NC * 3),
      romk: protFam(ctx, g, "kir", C.romk, NC), nka: protFam(ctx, g, "nka", C.nka, NC * 2), mr: protFam(ctx, g, "mr", C.mr, NC) };
    const SL = { aqp: [], home: [], vs: [], aq3: [], v2: [], enac: [], romk: [], nka: [], mr: [] };
    for (let c = 0; c < NC; c++) { const x = cx(c);
      [[-3.6, 2.7], [-1.7, 1.0], [1.7, 1.1], [3.6, 2.8]].forEach(([dx, dz]) => SL.aqp.push(V(x + dx, ay(x + dx), dz)));
      SL.vs.push(V(x - 2.7, 2.1, 1.6), V(x + 2.9, 1.9, 2.0));
      SL.aq3.push(V(x + 0.8, yB, 3.2), V(x - 4.0, yB, 0.9)); SL.v2.push(V(x - 1.0, yB, 1.1), V(x + 4.0, yB, 3.0));
      SL.enac.push(V(x - 4.0, ay(x - 4.0), 0.8), V(x + 0.1, ay(x + 0.1), 3.3), V(x + 4.0, ay(x + 4.0), 0.9)); SL.romk.push(V(x, ay(x), 1.0)); SL.nka.push(V(x - 3.0, yB, 2.7), V(x + 2.6, yB, 1.0)); SL.mr.push(V(x - 3.1, -1.6, 2.6)); }
    SL.aq3.forEach((p, i) => fset(ctx, F.aq3, i, p.x, p.y, p.z, 1, 1, i)); SL.v2.forEach((p, i) => { fset(ctx, F.v2, i, p.x, p.y, p.z, 1, 1, i * 1.3); fset(ctx, F.gs, i, p.x, p.y, p.z, 1, 1, i * 1.3); });
    SL.romk.forEach((p, i) => fset(ctx, F.romk, i, p.x, p.y, p.z, 1, 0, i)); SL.nka.forEach((p, i) => fset(ctx, F.nka, i, p.x, p.y, p.z, 1, 1, i * 2));
    [F.aq3, F.v2, F.gs, F.romk, F.nka].forEach(fdone);
    // везикули с AQP2 (по 2 тетрамера на везикула); ред на вграждане — през клетките
    const NV = NC * 2, vesM = pMat(ctx, C.mem, { ns: 3, na: 0.3, bump: 0.4, ro: 0.5, cc: 0.4, tr: 1, op: 0.7, dw: true }), ves = new T.InstancedMesh(new T.SphereGeometry(0.95, low ? 12 : 18, low ? 8 : 12), vesM, NV); ves.frustumCulled = false; ves.instanceMatrix.setUsage(T.DynamicDrawUsage); g.add(ves);
    const xa = new Float32Array(N2), rank = new Float32Array(N2); for (let i = 0; i < N2; i++) { const v = i >> 1; rank[i] = ((v % NC) * 2 + (v >= NC ? 1 : 0)) * 2 + (i & 1); }
    const xe = new Float32Array(NC * 3), eRank = [0, 4, 8, 3, 7, 2, 6, 1, 5];
    // ---- пътища (от слотовете на белтъците) ----
    const wT = SL.aqp.map((p, i) => { const c = i >> 2, b = SL.aq3[c * 2 + (i & 1)]; return mkPath(T, [V(p.x, yA + 4.2, p.z), V(p.x, yA + 1.2, p.z), p, V(p.x * 0.6 + b.x * 0.4, 1.5, p.z), V(b.x, yB + 1.6, b.z), b, V(b.x, yB - 2.4, b.z * 0.4), V(b.x + 1.2, yC + 1.4, 0)], 30); });
    const adhT = SL.v2.map((p, i) => mkPath(T, [V(p.x - 5, yC + 0.5, 0), V(p.x - 1.5, yC + 1.6, p.z * 0.4), V(p.x, yB - 2.2, p.z), V(p.x, yB - 0.95, p.z)], 16)), campT = SL.v2.map((p, i) => { const v = SL.vs[i]; return mkPath(T, [V(p.x, yB + 1.3, p.z), V((p.x + v.x) / 2 + 0.6, -1.2, (p.z + v.z) / 2), v], 14); });
    const near = (p, L) => L.reduce((b, q) => (q.distanceTo(p) < b.distanceTo(p) ? q : b), L[0]);
    const naT = SL.enac.map(p => { const k = near(p, SL.nka); return mkPath(T, [V(p.x, yA + 4.4, p.z), V(p.x, yA + 1.4, p.z), p, V(p.x * 0.7 + k.x * 0.3, 1.2, p.z * 0.6), V(k.x + 0.4, yB + 2.7, k.z)], 20); });
    const naOut = SL.nka.map(k => mkPath(T, [V(k.x, yB - 2.1, k.z), V(k.x + 0.5, yC + 2.6, k.z * 0.3), V(k.x + 1.8, yC + 0.8, 0)], 10)), kIn = SL.nka.map(k => mkPath(T, [V(k.x - 2.2, yC + 0.8, 0), V(k.x - 0.8, yC + 2.6, k.z * 0.3), V(k.x, yB - 2.1, k.z)], 10));
    const kT = SL.nka.map(k => { const r = near(k, SL.romk); return mkPath(T, [V(k.x, yB + 2.6, k.z), V((k.x + r.x) / 2 - 0.5, 0.4, (k.z + r.z) / 2 + 0.8), V(r.x, yA - 1.6, r.z), r, V(r.x, yA + 4.6, r.z)], 20); });
    // ---- бъбрек с надбъбрек (етап 6; не е в мащаб) и път на алдостерона ----
    const un = kidUnit(ctx, () => setAldo()), KP = V(-27.5, -4.5, -5.5), KSc = 1.02; un.g.scale.setScalar(KSc); un.g.position.copy(KP); g.add(un.g);
    let aldT = [], adrW = V(0, 0, 0);
    function setAldo() { adrW.copy(un.A.adr).multiplyScalar(KSc).add(KP); aldT = SL.mr.map(p => mkPath(T, [adrW, V(adrW.x + 3, adrW.y - 3, adrW.z + 3), V(-19.5, yC + 0.6, 0), V(p.x - 6, yC + 0.4, 0), V(p.x - 1.5, yC + 1.6, 0.5), V(p.x, yB - 1.6, p.z), V(p.x, yB + 1.2, p.z), p.clone().add(V(-0.6, 0.3, 0))], 50)); }
    setAldo();
    // ---- частици ----
    const k1 = low ? 0.65 : 1, im = { h2o: molMesh(ctx, sc, "h2o", C.h2o, Math.round(150 * k1), 0.4), adh: molMesh(ctx, sc, "adh", C.adh, 30, 0.33), camp: molMesh(ctx, sc, "camp", C.camp, 40, 0.3),
      na: molMesh(ctx, sc, "ion", C.na, Math.round(110 * k1), 0.5), k: molMesh(ctx, sc, "ion", C.k, Math.round(70 * k1), 0.55), ald: molMesh(ctx, sc, "ster", C.aldo, 44, 0.34) };
    const e = { adh: 2.8, aq: 0.47, en: 1, al: 1, uk: 1, v: 0.68 }, lb = { lum: V(cx(1) + 1.5, yA + 4.6, 3), v2: V(SL.v2[1].x + 1.6, yB - 2.4, 3.5), aqp: V(SL.aqp[2].x, yA + 2.3, 3.5), ves: V(SL.vs[5].x + 1.5, 2.4, 3.5), cap: V(15, yC - 1.5, 3), nuc: NU[2].clone().add(V(1.5, -1.6, 2.5)),
      enac: V(SL.enac[2].x + 0.8, yA + 2.6, 3.5), romk: V(SL.romk[2].x - 1, yA + 2.3, 3.6), nka: V(SL.nka[3].x + 1.5, yB - 2.6, 3.5), mr: V(SL.mr[1].x - 0.5, -3.4, 3.5), adr: V(0, 0, 0) };
    return Object.assign(sc, { st, fog: null,
      upd(ctx, S, dt, t, i) {
        st.t += dt; const aldoSt = i === 5, f0 = st.t < 0.3 ? 1e3 : 1;
        e.adh = ease(e.adh, clamp(num(S.ADH, 2.8), 0, 40), 2 * f0, dt); e.aq = ease(e.aq, clamp(num(S.aqp2, 0.47), 0, 1), 2 * f0, dt); e.en = ease(e.en, clamp(num(S.aldoEN, 1), 0, 4), 2 * f0, dt); e.al = ease(e.al, clamp(num(S.aldoN, 1), 0, 4), 2 * f0, dt);
        e.uk = ease(e.uk, clamp(num(S.UKDay, 91) / 91, 0, 4), 2 * f0, dt); e.v = ease(e.v, clamp(num(S.V, 0.68), 0.1, 12), 2 * f0, dt);
        un.g.visible = aldoSt; F.mr.ims[0].visible = aldoSt;
        // лумен: цвят по U (50 → 1200 mOsm/kg)
        if (!st.cL) { st.cL = lin(T, C.uLo); st.cH = lin(T, C.uHi); } lumM.color.copy(st.cL).lerp(st.cH, sm((num(S.U, 642) - 50) / 1150)); lumM.userData.U.uA0.value = 0.14 + 0.3 * sm((num(S.U, 642) - 50) / 1150);
        // AQP2: вграден дял = aqp2 (останалите са по везикулите)
        const tgt = e.aq * N2;
        for (let k = 0; k < N2; k++) xa[k] = ease(xa[k], clamp(tgt - rank[k] + 0.5, 0, 1), 0.9 * f0, dt);
        for (let v = 0; v < NV; v++) { const a = sm((xa[2 * v] + xa[2 * v + 1]) / 2), h = SL.vs[v], s0 = SL.aqp[2 * v], s1 = SL.aqp[2 * v + 1], bob = 0.18 * Math.sin(t * 0.9 + v * 1.7) * (1 - a);
          const vx = h.x + ((s0.x + s1.x) / 2 - h.x) * a, vy = h.y + bob + ((s0.y + s1.y) / 2 - 0.75 - h.y) * a, vz = h.z + ((s0.z + s1.z) / 2 - h.z) * a, vsc = 1 - sm((a - 0.72) / 0.28);
          ctx._s.set(Math.max(vsc, 1e-3) * (1 + 0.5 * (1 - vsc)), Math.max(vsc, 1e-3), Math.max(vsc, 1e-3)); ctx._m.compose(ctx._v.set(vx, vy, vz), ctx._q.identity(), ctx._s); ves.setMatrixAt(v, ctx._m);
          for (let q = 0; q < 2; q++) { const kk = 2 * v + q, sl = q ? s1 : s0, b = sm(xa[kk]); fset(ctx, F.aqp, kk, vx + (q ? 0.62 : -0.62) * (1 - b) + (sl.x - vx) * b, vy + 0.72 * (1 - b) + (sl.y - vy) * b, vz + (sl.z - vz) * b, 1, 0, kk + (1 - b) * (q ? 0.6 : -0.6)); } }
        ves.instanceMatrix.needsUpdate = true; fdone(F.aqp);
        // ENaC: брой ∝ aldoEN (3 при норма, до 9)
        const ne = clamp(3 * e.en, 0, 9); for (let k = 0; k < 9; k++) { xe[k] = ease(xe[k], clamp(ne - eRank[k], 0, 1), 1.2 * f0, dt); const p = SL.enac[k]; fset(ctx, F.enac, k, p.x, p.y - 1.2 * (1 - sm(xe[k])), p.z, Math.max(1e-3, sm(xe[k])), 0, k); } fdone(F.enac);
        // кръв и урина
        const rs = t * 0.035; for (let j = 0; j < (low ? 9 : 13); j++) { const u = fr(j * 0.618 + rs); pAt(capT, u, ctx._a); put(ctx, rbc, ctx._a.x, ctx._a.y + (hsh(j, 1) - 0.5) * 1.6, ctx._a.z + (hsh(j, 2) - 0.5) * 1.6, Math.min(1, u * 10, (1 - u) * 10), 1.2 + hsh(j, 3), t * 0.4 + j); }
        const nu = clamp(2 + 5 * e.v, 2, 34) * k1, us = t * clamp(0.012 + 0.05 * e.v, 0.012, 0.5), W = NC * CW;
        for (let j = 0; j < nu; j++) { const u = fr(hsh(j, 7) + us); put(ctx, im.h2o, (u - 0.5) * W, yA + 1.3 + 2.4 * hsh(j, 8), (hsh(j, 9) - 0.5) * 6, 0.9 * Math.min(1, u * 10, (1 - u) * 10, nu - j), t + j, j); }
        if (!aldoSt) {
          // ADH: заети V2 рецептори ∝ ADH (насищане при 10 pg/mL); cAMP → везикулите ∝ заетост; вода през AQP2 → AQP3/4 → кръв ∝ aqp2
          const occ = clamp(e.adh / 10, 0, 1) * SL.v2.length;
          for (let k = 0; k < SL.v2.length; k++) { const o = clamp(occ - k, 0, 1), p = SL.v2[k]; if (o > 0.02) { put(ctx, im.adh, p.x, yB - 0.95, p.z, o * 1.1, 1.2, k); run(ctx, im.camp, campT[k], 3.2 * o * clamp(e.aq * 2.2, 0.15, 1.2), t * 0.3, 1, 0.3, k + 1); } run(ctx, im.adh, adhT[k], clamp(0.25 * e.adh, 0, 3), t * 0.12, 1, 0.5, k + 20); }
          for (let k = 0; k < N2; k++) { const b = sm(xa[k]); if (b > 0.6) run(ctx, im.h2o, wT[k], (low ? 3 : 4) * (b - 0.6) / 0.4 * clamp(0.4 + e.aq, 0, 1.4), t * (0.08 + 0.16 * e.aq), 1, 0.12, k + 40); }
        } else {
          // алдостерон: надбъбрек → кръв → клетка → MR → ядро; брой ∝ aldoN
          const al = clamp(e.al, 0, 4); kidGlow(un, clamp(0.2 * al, 0, 0.9) * (0.85 + 0.15 * Math.sin(t * 2.2)));
          aldT.forEach((q, c) => run(ctx, im.ald, q, clamp(4.5 * al, 0, 13), t * 0.045, 1, 0.35, c + 1));
          for (let c = 0; c < NC; c++) { const ph = fr(t * 0.06 * clamp(al, 0.15, 2.5) + c * 0.37), a = sm((ph - 0.3) / 0.4), h = SL.mr[c], n = NU[c], on = al > 0.12 ? 1 : 0, x = h.x + (n.x - 1.5 - h.x) * a * on, y = h.y + (n.y + 0.2 - h.y) * a * on, z = h.z + (n.z + 1.5 - h.z) * a * on;
            fset(ctx, F.mr, c, x, y, z, 1, 0, c + ph); if (ph > 0.22 && on) put(ctx, im.ald, x - 0.35, y + 0.45, z + 0.3, sm((ph - 0.22) / 0.08) * (1 - sm((ph - 0.95) / 0.05)), 0.5, ph * 2); }
          fdone(F.mr); nuM.emissiveIntensity = clamp(0.12 * al, 0, 0.45);
          // Na⁺: лумен → ENaC → клетка → Na⁺/K⁺-ATP-аза; скорост и брой ∝ aldoEN
          const sp = t * clamp(0.05 + 0.07 * e.en, 0.03, 0.3);
          for (let k = 0; k < 9; k++) if (xe[k] > 0.5) run(ctx, im.na, naT[k], (low ? 3 : 4.5) * xe[k], sp, 1, 0.14, k + 1);
          // помпата: 3 Na⁺ навън, после 2 K⁺ навътре (цикълът ∝ aldoEN)
          for (let p = 0; p < SL.nka.length; p++) { const q = SL.nka[p], ph = fr(t * clamp(0.1 + 0.09 * e.en, 0.06, 0.5) + p * 0.37), up = yB + 2.6, dn = yB - 2.1;
            if (ph < 0.5) { const w = sm(ph / 0.5); for (let j = 0; j < 3; j++) put(ctx, im.na, q.x + (j - 1) * 0.55, up + (dn - up) * w, q.z + 0.5 + 0.2 * (j - 1), Math.min(1, w * 8, (1 - w) * 8) * 1.15, 0, 0); }
            else { const w = sm((ph - 0.5) / 0.5); for (let j = 0; j < 2; j++) put(ctx, im.k, q.x + (j - 0.5) * 0.6, dn + (up - dn) * w, q.z + 0.5, Math.min(1, w * 8, (1 - w) * 8) * 1.15, 0, 0); }
            run(ctx, im.na, naOut[p], 1.5, sp * 1.5, 1, 0.1, p + 30); run(ctx, im.k, kIn[p], 1, sp * 1.5, 1, 0.1, p + 40);
            run(ctx, im.k, kT[p], clamp(2.4 * e.uk, 0, 9), t * clamp(0.04 + 0.05 * e.uk, 0.03, 0.3), 1, 0.14, p + 50); }
          lb.adr.copy(adrW).add(ctx._d.set(-1, 2.6, 2));
        }
        if (!aldoSt) nuM.emissiveIntensity = 0;
        flush(sc);
      },
      lab(ctx, S, i) {
        if (i === 5) { label(ctx, TT(TX.enac), lb.enac); label(ctx, TT(TX.nka), lb.nka); label(ctx, TT(TX.romk), lb.romk); label(ctx, TT(TX.adr), lb.adr); label(ctx, TT(TX.mr), lb.mr); label(ctx, TT(TX.lumen), lb.lum); return; }
        label(ctx, TT(TX.aqp2), lb.aqp); label(ctx, TT(TX.v2), lb.v2); label(ctx, TT(TX.ves), lb.ves); label(ctx, TT(TX.lumen), lb.lum); label(ctx, TT(TX.cap), lb.cap); label(ctx, TT(TX.nuc), lb.nuc);
      }
    });
  }

  // ================= СЦЕНА 3: БЪБРЕК + ЮКСТАГЛОМЕРУЛЕН АПАРАТ (етап 4) =================
  // Бъбрекът е в cm (реален модел); юкстагломерулният апарат вдясно е процедурен и увеличен ≈ 300× (гломерул ≈ 200 µm → ≈ 9 единици).
  function sJga(ctx) {
    ctx.pk = 0.22; ctx.mk = 0.42;
    const T = ctx.T, sc = { g: new T.Group(), ims: [] }, g = sc.g, low = ctx.low, V = (x, y, z) => new T.Vector3(x, y, z), st = { t: 0, k: 1, ren: 1, md: 0.2 };
    const un = kidUnit(ctx, u => { zoom(u); }), KP = V(-15.5, 0, 0), KSc = 1.2; un.g.scale.setScalar(KSc); un.g.position.copy(KP); g.add(un.g);
    const G0 = V(13.2, 0, 0), RT = 4.3;
    // ---- артериоли (стъклени стени → еритроцитите се виждат), радиусът на аферентната ∝ MAP ----
    const affP = [V(-1.5, 9.4, 0.6), V(1.8, 6.9, 0.2), V(4.9, 4.0, 0), V(7.5, 1.9, 0), V(9.3, 0.9, 0)], effP = [V(9.3, -0.9, 0), V(7.6, -1.9, 0), V(5.0, -4.0, 0), V(2.0, -7.0, 0.2), V(-1.3, -9.6, 0.6)];
    const wallO = { fres: [0.3, 0.92], ns: 1.4, na: 0.35, bump: 0.4, ro: 0.5, cc: 0.2, env: 0.3, sss: 0.3, seg: 36, side: T.DoubleSide };
    const aff = tube(ctx, affP, 1.0, C.arte, wallO), eff = tube(ctx, effP, 0.72, C.arte, wallO); aff.renderOrder = eff.renderOrder = 5; g.add(aff, eff);
    // радиално разтягане на тръба: позиции = център + (база − център)·k
    const aB = Float32Array.from(aff.geometry.attributes.position.array), aC = new Float32Array(aB.length); { const segs = 36, rs = (aB.length / 3) / (segs + 1), c = V(0, 0, 0); for (let i = 0; i <= segs; i++) { aff.userData.crv.getPointAt(i / segs, c); for (let j = 0; j < rs; j++) { const q = 3 * (i * rs + j); aC[q] = c.x; aC[q + 1] = c.y; aC[q + 2] = c.z; } } }
    function stretch(k) { if (Math.abs(k - st.k) < 0.004) return; st.k = k; const p = aff.geometry.attributes.position.array; for (let i = 0; i < p.length; i++) p[i] = aC[i] + (aB[i] - aC[i]) * k; aff.geometry.attributes.position.needsUpdate = true; }
    // ---- гломерул: мезангиум + капилярни бримки; капсула на Боуман (стъклена); начало на проксималния тубул ----
    const tuftM = pMat(ctx, C.tuft, { ns: 2.2, na: 0.35, bump: 0.45, ro: 0.42, cc: 0.6, sss: 0.3, edge: 0.2 }), R = RNG(9);
    const core = new T.Mesh(lump(T, 3.05, 1, 1, 1, 5, 3), pMat(ctx, C.mes, { ns: 1.5, na: 0.35, bump: 0.4, ro: 0.7, cc: 0.1, env: 0.2 })); core.position.copy(G0); g.add(core);
    for (let l = 0; l < (low ? 6 : 8); l++) { const pts = [], a0 = l / 8 * 6.283, w = 0.5 + 0.5 * R(); for (let k = 0; k <= 9; k++) { const th = 0.25 + (k / 9) * 2.65, ph = a0 + w * Math.sin(k * 1.9 + l * 2.3) + 0.25 * k; const r = RT * (0.86 + 0.1 * Math.sin(k * 2.7 + l));
        pts.push(V(G0.x - r * Math.cos(th), r * Math.sin(th) * Math.cos(ph), r * Math.sin(th) * Math.sin(ph))); } g.add(tube(ctx, pts, 0.6, null, { mat: tuftM, seg: 44 })); }
    const caps = new T.Mesh(new T.SphereGeometry(6.0, 40, 28), pMat(ctx, C.caps, { ns: 0.6, na: 0.2, bump: 0.15, ro: 0.35, cc: 0.15, env: 0.25, fres: [0.02, 0.42], sss: 0.2 })); caps.position.copy(G0); caps.scale.set(1.04, 1, 1); caps.renderOrder = 8; g.add(caps);
    { const inn = new T.Mesh(new T.SphereGeometry(5.85, 40, 28), pMat(ctx, "#6e3a48", { ns: 0.9, na: 0.4, bump: 0.4, ro: 0.7, cc: 0.1, env: 0.15, side: T.BackSide, k: 0.2 })); inn.position.copy(G0); inn.scale.set(1.04, 1, 1); g.add(inn); }   // париетален лист отвътре (задната стена)
    const dtM = pMat(ctx, C.dt, { ns: 1.6, na: 0.3, bump: 0.4, ro: 0.5, cc: 0.45, sss: 0.3, edge: 0.15 });
    g.add(tube(ctx, [V(18.9, -0.4, 0), V(21.6, -1.6, 0.3), V(23.6, -4.6, 1.2), V(22.8, -8, 2)], 1.15, null, { mat: dtM, seg: 20, cap: 1 }));
    // ---- дистален тубул през съдовия полюс; macula densa към гломерула; извънгломерулен мезангиум ----
    const dtP = [V(5.6, -2.2, -10), V(6.25, -0.5, -4.5), V(6.4, 0, 0), V(6.25, 0.5, 4.5), V(5.6, 2.2, 10)]; g.add(tube(ctx, dtP, 1.2, null, { mat: dtM, seg: 30, cap: 1 }));
    const mdM = pMat(ctx, C.md, { ns: 3, na: 0.3, bump: 0.35, ro: 0.45, cc: 0.5, em: C.thirst, ei: 0 }), NM = 15, md = new T.InstancedMesh(lump(T, 0.33, 1, 1, 1.75, 6, 1), mdM, NM); md.frustumCulled = false; g.add(md);
    { const M = new T.Matrix4(), q = new T.Quaternion(), s = V(1, 1, 1), X = V(0, 0, 1); for (let k = 0; k < NM; k++) { const z = -1.9 + 3.8 * ((k % 5) / 4), a = (Math.floor(k / 5) - 1) * 0.62 + 0.12 * (k % 2), dir = V(Math.cos(a), Math.sin(a), 0); q.setFromUnitVectors(X, dir); M.compose(V(6.4 + dir.x * 1.2, dir.y * 1.2, z), q, s); md.setMatrixAt(k, M); } }
    const lacis = new T.Mesh(lump(T, 0.9, 0.8, 1.2, 1.6, 8, 2), pMat(ctx, C.mes, { ns: 2.5, na: 0.35, bump: 0.4, ro: 0.7, cc: 0.1, env: 0.2 })); lacis.position.set(8.35, 0, 0); g.add(lacis);
    // ---- гранулирани (ЮГ) клетки в стената на аферентната артериола, с гранули ренин ----
    const affT = mkPath(T, affP, 40), NJ = low ? 8 : 11, jgM = pMat(ctx, C.jg, { ns: 2.5, na: 0.35, bump: 0.4, ro: 0.6, cc: 0.15, env: 0.25, sss: 0.3, k: 0.3 }), jg = new T.InstancedMesh(lump(T, 0.78, 1.25, 0.8, 1, 7, 2), jgM, NJ); jg.frustumCulled = false; jg.renderOrder = 6; g.add(jg);
    const JP = [], relT = [], granG = new T.SphereGeometry(0.11, 7, 5), gran = new T.InstancedMesh(granG, new T.MeshPhysicalMaterial({ color: lin(T, C.renin), roughness: 0.45 }), NJ * 4); gran.frustumCulled = false; g.add(gran);
    { const M = new T.Matrix4(), q = new T.Quaternion(), s = V(1, 1, 1), c = V(0, 0, 0), c2 = V(0, 0, 0), up = V(1, 0, 0);
      for (let k = 0; k < NJ; k++) { const u = 0.5 + 0.42 * (k / (NJ - 1)), a = k * 2.4; pAt(affT, u, c); pAt(affT, Math.min(1, u + 0.03), c2); const tan = c2.clone().sub(c).normalize(), n1 = V(0, 0, 1), n2 = new T.Vector3().crossVectors(tan, n1).normalize(), rad = n1.clone().multiplyScalar(Math.cos(a)).addScaledVector(n2, Math.sin(a));
        const p = c.clone().addScaledVector(rad, 1.12); JP.push(p); q.setFromUnitVectors(up, tan); M.compose(p, q, s); jg.setMatrixAt(k, M);
        for (let j = 0; j < 4; j++) { M.makeTranslation(p.x + 0.5 * (hsh(k, j) - 0.5) + rad.x * 0.25, p.y + 0.5 * (hsh(k, j + 9) - 0.5) + rad.y * 0.25, p.z + 0.5 * (hsh(k, j + 19) - 0.5) + rad.z * 0.25); gran.setMatrixAt(k * 4 + j, M); }
        relT.push(mkPath(T, [p, c.clone().addScaledVector(rad, 0.4), c2.clone()], 6)); } }
    // симпатиково влакно (β₁) с варикозитети
    const nvP = [V(0.5, 13.5, 3), V(3.2, 9.6, 2.4), V(5.2, 6.2, 1.7), V(6.6, 3.9, 1.3)], nvM = pMat(ctx, C.nerve, { ns: 4, na: 0.2, bump: 0.2, ro: 0.55, cc: 0.3 }); g.add(tube(ctx, nvP, 0.13, null, { mat: nvM, seg: 20 }));
    { const nvT = mkPath(T, nvP, 12), c = V(0, 0, 0), vg = new T.InstancedMesh(new T.SphereGeometry(0.24, 10, 8), nvM, 5), M = new T.Matrix4(); for (let k = 0; k < 5; k++) { pAt(nvT, 0.3 + k * 0.17, c); M.makeTranslation(c.x, c.y, c.z); vg.setMatrixAt(k, M); } vg.frustumCulled = false; g.add(vg); }
    // стрелки: разтягане на стената ∝ MAP
    const arG = mergeG(T, [[new T.CylinderGeometry(0.1, 0.1, 1, 8, 1).translate(0, 0.5, 0), null], [new T.ConeGeometry(0.28, 0.6, 12, 1).translate(0, 1.3, 0), null]]), arM = new T.MeshPhysicalMaterial({ color: lin(T, "#dee2e6").multiplyScalar(0.45), roughness: 0.6, transparent: true, opacity: 0.55 });
    const ars = [1, -1].map(sg => { const m = new T.Mesh(arG, arM), c = V(0, 0, 0); pAt(affT, 0.32, c); const n = V(0.66, 0.75, 0).multiplyScalar(sg); m.position.copy(c).addScaledVector(n, 1.25); m.quaternion.setFromUnitVectors(V(0, 1, 0), n.normalize()); g.add(m); return m; });
    // линии на увеличението: от кората на бъбрека към модела
    const zg = new T.BufferGeometry(); zg.setAttribute("position", new T.Float32BufferAttribute(new Float32Array(12), 3)); const zl = new T.LineSegments(zg, new T.LineBasicMaterial({ color: lin(T, "#adb5bd"), transparent: true, opacity: 0.22 })); zl.frustumCulled = false; g.add(zl);
    const kc = V(0, 0, 0), dot = new T.Mesh(new T.SphereGeometry(0.28, 10, 8), new T.MeshBasicMaterial({ color: lin(T, "#dee2e6") })); g.add(dot);
    function zoom(u) { kc.copy(u.A.ctx).multiplyScalar(KSc).add(KP); dot.position.copy(kc); const p = zg.attributes.position.array; [[-2, 10.5, 0], [-2, -10.5, 0]].forEach((e, k) => { p[6 * k] = kc.x; p[6 * k + 1] = kc.y; p[6 * k + 2] = kc.z; p[6 * k + 3] = e[0]; p[6 * k + 4] = e[1]; p[6 * k + 5] = e[2]; }); zg.attributes.position.needsUpdate = true; }
    zoom(un);
    // ---- частици: еритроцити (скорост ∝ MAP), ренин (честота ∝ renN) ----
    const blP = affP.concat([V(10.6, 1.8, 0.8), V(13.4, 3.1, 1.2), V(16.2, 0.6, -0.6), V(13.6, -2.9, -1.2), V(10.6, -1.8, 0.6)], effP), blT = mkPath(T, blP, 90);
    const rbc = mInst(ctx, sc, rbcGeo(T, 0.95, low ? 10 : 14), pMat(ctx, C.rbc, { ns: 3, na: 0.2, bump: 0.15, ro: 0.65, cc: 0.1, env: 0.25 }), 34), ren = molMesh(ctx, sc, "gran", C.renin, 70, 0.2);
    const mdT = V(7.3, -0.7, 1.6), lb = { kid: V(KP.x - 2.2, KP.y - 3.2, 3), aff: V(1.2, 9.6, 1.5), eff: V(1.4, -9.4, 1.5), md: V(4.2, -6.5, 6), jg: V(8.2, 4.6, 1.5), glom: V(G0.x + 2.5, 6.6, 0), nv: V(1.2, 13.6, 3) };
    return Object.assign(sc, { st,
      upd(ctx, S, dt, t) {
        st.t += dt; const map = clamp(num(S.MAP, 92.2), 30, 160), ren0 = clamp(num(S.renN, 1), 0, 6); st.ren = ease(st.ren, ren0, 2, dt);
        const pulse = Math.pow(Math.max(0, Math.sin(t * 6.9)), 2), k = clamp(1 + 0.45 * (map - 92) / 92, 0.72, 1.35) * (1 + 0.035 * pulse * map / 92); stretch(k);
        un.U.uPul.value = 0.012 * pulse * map / 92; kidGlow(un, 0);
        const al = clamp((map - 45) / 47, 0.2, 1.9); ars.forEach(m => m.scale.set(1, al, 1));
        // macula densa: свети ∝ 1/Na (по-малко NaCl → по-силен сигнал)
        st.md = ease(st.md, clamp(0.15 + 0.7 * (1 - num(S.UNaDay, 113) / 113) + 1.2 * (1 - map / 92), 0, 1), 2, dt);   // по-малко NaCl до macula densa (↓ налягане и филтрация, ↓ UNaDay) → по-силен сигнал mdM.emissiveIntensity = st.md * (0.75 + 0.25 * Math.sin(t * 2.6));
        const sp = t * clamp(0.05 * map / 92, 0.015, 0.12), nr = low ? 20 : 30;
        for (let j = 0; j < nr; j++) { const u = fr(j * 0.618 + sp); pAt(blT, u, ctx._a); const w = u < 0.33 ? 0.5 * st.k : u > 0.67 ? 0.3 : 0.25; put(ctx, rbc, ctx._a.x + (hsh(j, 1) - 0.5) * w, ctx._a.y + (hsh(j, 2) - 0.5) * w, ctx._a.z + (hsh(j, 3) - 0.5) * w, Math.min(1, u * 14, (1 - u) * 14), 1.3 + hsh(j, 4), t * 0.6 + j); }
        // ренин: от гранулите през стената в кръвта и нататък с потока
        const rr = clamp(st.ren, 0, 5); for (let k2 = 0; k2 < NJ; k2++) run(ctx, ren, relT[k2], 0.9 * rr, t * 0.33, 1, 0.05, k2 + 1);
        run(ctx, ren, blT, clamp(9 * rr, 0, 44), sp * 1.0 + 0.11, 1, 0.22, 30, 0.2, 1);
        flush(sc);
      },
      lab(ctx) { label(ctx, TT(TX.jg), lb.jg); label(ctx, TT(TX.md), lb.md, mdT); label(ctx, TT(TX.aff), lb.aff); label(ctx, TT(TX.glom), lb.glom); label(ctx, TT(TX.kid), lb.kid); label(ctx, TT(TX.symp), lb.nv); }
    });
  }

  // ================= КОНФИГУРАЦИЯ =================
  // камера по етап: [x, y, z, r, th, phi]. Тялото и мозъкът са в cm, клетката в µm, ЮГА — увеличен модел.
  const FOC = [[35, -9, 4, 156, 0.16, 1.5], [-0.3, -1.9, 1.5, 9.5, 1.2, 1.42], [0, -2.6, 0, 47, 0.3, 1.36], [1, 0, 0, 60, 0.62, 1.3], [1, -3, -8, 128, 0.3, 1.5], [-6.5, -2.8, -1, 64, 0.3, 1.36], [1, -9, -8, 152, 0.34, 1.5]];
  const SCN = [0, 1, 2, 3, 0, 2, 0];   // етап → сцена (0 тяло, 1 мозък, 2 клетка, 3 ЮГА)
  const CAMR = [[0.5, 700], [0.5, 900], [0.5, 900], [0.5, 900]];
  // мащаб на сцената в света: всички сцени са с подобно разстояние до камерата → прелитането между етапите е кратко и не зависи от кадрите в секунда
  const SCL = [0.24, 3, 1, 1];
  const EXPO = [0.95, 0.95, 0.9, 0.9], LK = [0.72, 0.9, 0.5, 0.9];   // сила на светлините по сцена (процедурните клетки са без текстура → по-малко светлина)
  const MB = [sBody, sBrain, sCell, sJga];
  function mkCfg(H, id, h, nar) {
    const foc = FOC.map((f, i) => { const q = f.slice(), k = SCL[SCN[i]]; for (let j = 0; j < 4; j++) q[j] *= k; if (nar) q[3] *= [1.36, 1.25, 1.3, 1.22, 1.0, 1.3, 1.0][i]; return q; });
    return {
      id, title: TX.title, intro: isReal() ? TX.intro : TX.introS, h: h || 460, dur: 9,
      cam: (f => ({ r: f[3], th: f[4], phi: f[5], target: [f[0], f[1], f[2]], min: 3, max: 900, fov: 38 }))(foc[0]),
      foc, legend: LEGS[0].map(k => { const r = LR[k]; return [Array.isArray(r[0]) ? r[0][0] : r[0], r[1], r[2]]; }), stages: STG,
      build(G, T, ctx) { build(G, T, ctx, H); },
      update(ctx, i, u, dt, tAbs) { if (ctx.dead || H.dead) return; try { update(ctx, i, u, dt, tAbs); } catch (e) { if (!ctx.errLogged) { ctx.errLogged = 1; console.error("volreg-3d update:", e); } } },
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
    G.ren.localClippingEnabled = true; G.cam.near = CAMR[0][0]; G.cam.far = CAMR[0][1]; G.cam.updateProjectionMatrix();
    const V = (x, y, z) => new T.Vector3(x, y, z);
    Object.assign(ctx, { _a: V(0, 0, 0), _b: V(0, 0, 0), _c: V(0, 0, 0), _d: V(0, 0, 0), _v: V(0, 0, 0), _s: V(1, 1, 1), _m: new T.Matrix4(), _q: new T.Quaternion(), _eu: new T.Euler(), _col: new T.Color() });
    ctx.si = -1; ctx.cur = -1; ctx.fr = 0; ctx.tS = 0; ctx.sc = {};
    ctx.labP = []; ctx.leadT = []; ctx.leadO = new Uint8Array(8); for (let k = 0; k < 8; k++) { ctx.labP.push(["", V(0, 0, 0)]); ctx.leadT.push(V(0, 0, 0)); } ctx.labOut = [];
    { const lg = new T.BufferGeometry(); lg.setAttribute("position", new T.BufferAttribute(new Float32Array(48), 3)); const ll = new T.LineSegments(lg, new T.LineBasicMaterial({ color: lin(T, "#ced4da"), transparent: true, opacity: 0.6, depthTest: false })); ll.frustumCulled = false; ll.renderOrder = 30; sc.add(ll); ctx.lead = ll; }   // тънки водещи линии етикет → обект
    if (REAL && window.ORG && ORG.env) ORG.env(G).catch(() => {});
    { const k = new T.DirectionalLight(0xffffff, REAL ? 0.5 : 0.75); k.position.set(3, 5, 6); sc.add(k); }
    buildHud(ctx);
    const wrapEl = G.cv.parentNode;
    { const c = document.createElement("div"); c.className = "credit3d vrc"; c.style.cssText = "font-size:11px;line-height:1.35;text-align:left;display:none;z-index:3"; [["top", "auto"], ["bottom", "106px"], ["right", "10px"], ["left", "auto"], ["max-width", "min(320px,80%)"]].forEach(([k, v]) => c.style.setProperty(k, v, "important")); wrapEl.appendChild(c); ctx.credit = c;
      const b = document.createElement("button"); b.className = "b"; b.type = "button"; b.style.cssText = "position:absolute;right:10px;bottom:58px;z-index:3;min-height:44px;font-size:12px;padding:6px 12px"; b.textContent = TT(TX.cred); b.setAttribute("aria-expanded", "false"); b.onclick = () => { const on = c.style.display === "none"; c.style.display = on ? "" : "none"; b.setAttribute("aria-expanded", on ? "true" : "false"); }; wrapEl.appendChild(b); ctx.credB = b; }
    const msg = document.createElement("div"); msg.style.cssText = "position:absolute;inset:0;display:flex;align-items:center;justify-content:center;color:var(--muted);pointer-events:none;z-index:1"; msg.textContent = TT(TX.load); wrapEl.appendChild(msg); ctx.msg = msg;
    const m0 = sBody(ctx); ctx.sc[0] = m0; m0.g.scale.setScalar(SCL[0]); sc.add(m0.g);
  }

  // ================= обща логика =================
  function sceneOf(ctx, k) { let m = ctx.sc[k]; if (m) return m; m = MB[k](ctx); ctx.sc[k] = m; m.g.scale.setScalar(SCL[k]); m.g.visible = false; ctx.G.scene.add(m.g); return m; }
  // смяна на сцената само с видимост: общият stageViewer сам прави снимка → приближаване → разтваряне
  function swapTo(ctx, i) {
    const k = SCN[i]; sceneOf(ctx, k); ctx.cur = i;
    Object.keys(ctx.sc).forEach(q => { ctx.sc[q].g.visible = +q === k; });
    const cr = CAMR[k]; ctx.G.cam.near = cr[0]; ctx.G.cam.far = cr[1]; ctx.G.cam.updateProjectionMatrix();
    clearTimeout(ctx.preT); const nk = SCN[(i + 1) % SCN.length]; if (!ctx.sc[nk]) ctx.preT = setTimeout(() => { if (!ctx.dead) try { sceneOf(ctx, nk); } catch (e) { console.warn("volreg-3d prebuild", e); } }, 1500);
  }
  function update(ctx, i, u, dt) {
    const S = ctx.S = ctx.get() || {}; dt = Math.min(0.05, Math.max(0, dt)); ctx.fr++; ctx.tS += dt;
    if (i !== ctx.si) { ctx.si = i; legend(ctx, i); }
    if (ctx.cur !== i) swapTo(ctx, i);
    const k = SCN[ctx.cur], cur = ctx.sc[k];
    { const ex = EXPO[k] * (ctx.real ? 1 : 1.08); if (ctx.G.ren.toneMappingExposure !== ex) ctx.G.ren.toneMappingExposure = ex; }
    if (ctx.msg) { const rd = !cur || !cur.st || cur.st.ready !== 0; if (rd && k === 0) { ctx.msg.remove(); ctx.msg = null; } else ctx.msg.style.display = rd ? "none" : "flex"; }
    { const sc = ctx.G.scene, key = k + "|" + sc.children.length; if (ctx.lkK !== key) { ctx.lkK = key; for (let j = 0; j < sc.children.length; j++) { const o = sc.children[j]; if (o.isLight) { if (o.userData.vr0 == null) o.userData.vr0 = o.intensity; o.intensity = o.userData.vr0 * LK[k]; } } } }
    if (cur) cur.upd(ctx, S, dt, ctx.tS, ctx.cur);
    if (ctx.credit) { const nar = ctx.G.cv.clientWidth < 520, key = k + "|" + nar + "|" + (window.PHYS_LANG || "") + ctx.real;
      if (ctx.crK !== key) { ctx.crK = key; ctx.credit.textContent = TT(k === 0 ? TX.credit : k === 1 ? TX.creditB : k === 3 ? TX.creditK : TX.creditP); ctx.credB.textContent = TT(TX.cred); ctx.credB.style.display = k === 2 && !ctx.real ? "none" : ""; if (k === 2 && !ctx.real) ctx.credit.style.display = "none"; } }
    hudUpd(ctx, S, i);
    ctx.labOut.length = 0; ctx.nl = 0; ctx.maxL = ctx.G.cv.clientWidth < 520 ? 4 : 6;
    if (cur) { cur.lab(ctx, S, i); const q = SCL[k], P = ctx.lead.geometry.attributes.position; let n = 0; for (let j = 0; j < ctx.nl; j++) { const a = ctx.labP[j][1].multiplyScalar(q); if (ctx.leadO[j]) { const b = ctx.leadT[j]; P.setXYZ(n++, a.x, a.y, a.z); P.setXYZ(n++, b.x * q, b.y * q, b.z * q); } } ctx.lead.geometry.setDrawRange(0, n); P.needsUpdate = true; }
  }
  function legend(ctx, i) {
    const el = ctx.G.cv.closest(".stage-card"), lg = el && el.querySelector(".legend"); if (!lg) return;
    lg.innerHTML = `<div style="flex-basis:100%;width:100%;margin-bottom:4px;font-size:14px;line-height:1.4;color:var(--ink)">${TT(MZD[i])}</div>` + LEGS[i].map(k => LR[k]).slice(0, 7).map(([c, l, sh]) => `<span>${sw(c, sh)}${TT(l)}</span>`).join("");
  }
  const mO = " mOsm/kg", ml = " mL/min";
  function stats(ctx, i) {
    const S = ctx.S, f0 = v => fx(num(v, 0), 0), f1 = v => fx(num(v, 0), 1), f2 = v => fx(num(v, 0), 2), xn = v => f2(v) + " " + TT(TX.hNorm), pc = v => fx(100 * num(v, 0), 0) + " %";
    if (i === 0) return [[TT(TX.sICF), f1(S.ICF) + " L"], [TT(TX.sISF), f1(S.ISF) + " L"], [TT(TX.sPV), f1(S.PV) + " L"], [TT(TX.sPosm), f0(S.Posm) + mO], [TT(TX.sNa), f0(S.Na) + " mmol/L"]];
    if (i === 1) return [[TT(TX.sPosm), f0(S.Posm) + mO], [TT(TX.sADH), f1(S.ADH) + " pg/mL"], [TT(TX.sBV), f2(S.BV) + " L"], [TT(TX.sThirst), TT(num(S.thirstOn, 0) ? TX.on : TX.off)]];
    if (i === 2) return [[TT(TX.sADH), f1(S.ADH) + " pg/mL"], [TT(TX.sAqp), pc(S.aqp2)], [TT(TX.sU), f0(S.U) + mO], [TT(TX.sV), f2(S.V) + ml + " (" + f1(S.Vday) + " " + TT(TX.hDay) + ")"]];
    if (i === 3) return [[TT(TX.sMAP), f0(S.MAP) + " mmHg"], [TT(TX.sRen), xn(S.renN)], [TT(TX.sUNa), f0(S.UNaDay) + " " + TT(TX.mmd)], [TT(TX.sANP), xn(S.anpN)]];
    if (i === 4) return [[TT(TX.sRen), xn(S.renN)], [TT(TX.sAng), xn(S.angN)], [TT(TX.sMAP), f0(S.MAP) + " mmHg"], [TT(TX.sAldo), xn(S.aldoN)]];
    if (i === 5) return [[TT(TX.sAldo), xn(S.aldoN)], [TT(TX.sAldoE), xn(S.aldoEN)], [TT(TX.sK), f1(S.K) + " mmol/L"], [TT(TX.sUNa), f0(S.UNaDay) + " " + TT(TX.mmd)], [TT(TX.sUK), f0(S.UKDay) + " " + TT(TX.mmd)]];
    return [[TT(TX.sBV), f2(S.BV) + " L"], [TT(TX.sANP), xn(S.anpN)], [TT(TX.sMAP), f0(S.MAP) + " mmHg"], [TT(TX.sUNa), f0(S.UNaDay) + " " + TT(TX.mmd)], [TT(TX.sV), f2(S.V) + ml]];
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
    if (i === 0) { a = "ICF " + f1(S.ICF) + " · ISF " + f1(S.ISF) + " · " + TT(TX.pv) + " " + f1(S.PV) + " L"; b = f0(S.Posm) + mO + " · Na⁺ " + f0(S.Na) + " mmol/L"; }
    else if (i === 1) { a = "ADH " + f1(S.ADH) + " pg/mL · " + f0(S.Posm) + mO; b = TT(TX.sBV) + " " + f2(S.BV) + " L" + (num(S.thirstOn, 0) ? " · " + TT(TX.thirst) : ""); }
    else if (i === 2) { a = "ADH " + f1(S.ADH) + " pg/mL · AQP2 " + f0(100 * num(S.aqp2, 0)) + " %"; b = TT(TX.urine) + " " + f0(S.U) + mO + " · " + f2(S.V) + ml; }
    else if (i === 3) { a = TT(TX.sRen) + " " + f2(S.renN) + " " + TT(TX.hNorm) + " · MAP " + f0(S.MAP) + " mmHg"; b = TT(TX.sUNa) + " " + f0(S.UNaDay) + " " + TT(TX.mmd) + " · ANP " + f2(S.anpN) + " ×"; }
    else if (i === 4) { a = TT(TX.sRen) + " " + f2(S.renN) + " × · Ang II " + f2(S.angN) + " ×"; b = "MAP " + f0(S.MAP) + " mmHg · " + TT(TX.sAldo) + " " + f2(S.aldoN) + " ×"; }
    else if (i === 5) { a = TT(TX.sAldo) + " " + f2(S.aldoN) + " × · ENaC " + f2(S.aldoEN) + " ×"; b = "K⁺ " + f1(S.K) + " mmol/L · " + TT(TX.sUK) + " " + f0(S.UKDay) + " " + TT(TX.mmd); }
    else { a = "ANP " + f2(S.anpN) + " × · " + TT(TX.sBV) + " " + f2(S.BV) + " L"; b = TT(TX.sUNa) + " " + f0(S.UNaDay) + " " + TT(TX.mmd) + " · " + f2(S.V) + ml; }
    const k = a + "|" + b + "|" + nar; if (k !== H.key) { H.key = k; H.t.textContent = a; H.s.textContent = b; H.d.style.fontSize = nar ? "11.5px" : "12.5px"; }
  }
  function dispose(ctx) {
    if (!ctx || ctx.dead) return; ctx.dead = true; clearTimeout(ctx.preT);
    try {
      const G = ctx.G; if (!G) return;
      G.scene.traverse(o => { if (o.geometry) o.geometry.dispose(); if (o.material) (Array.isArray(o.material) ? o.material : [o.material]).forEach(m => { ["map", "normalMap", "roughnessMap", "metalnessMap", "aoMap"].forEach(k => { if (m[k]) m[k].dispose(); }); m.dispose(); }); });
      (ctx.orgD || []).forEach(f => { try { f(); } catch (e) { /* */ } });
      if (G.scene.environment) { G.scene.environment.dispose(); G.scene.environment = null; }
      [ctx.msg, ctx.credit, ctx.credB, ctx.hud && ctx.hud.d].forEach(el => { if (el) el.remove(); }); if (window.SEC3D && SEC3D[ID] && SEC3D[ID]._ctx === ctx) SEC3D[ID]._ctx = null;
    } catch (e) { /* вече изчистено */ }
  }

  // ---------- регистрация ----------
  Object.values(LR).forEach(([c, l, sh]) => { if (!EN[l]) return; const c0 = Array.isArray(c) ? c[0] : c, h = t => `<i class="${sh || "dot"}" style="background:${c0}"></i>${t}`; EN[h(l)] = h(EN[l]); });
  Object.assign(window.__EN = window.__EN || {}, EN);
  (window.SEC3D = window.SEC3D || {})[ID] = {
    MOCK,
    mount(wrap, getState) {
      const H = { get: typeof getState === "function" ? getState : null, dead: false, ctx: null };
      if (!wrap || !wrap.parentNode || typeof stageViewer !== "function") return () => {};
      const par = wrap.parentNode, next = wrap.nextSibling, id = wrap.id || "w3" + ID, hpx = parseInt(wrap.style.height, 10) || 460, nar = (par.clientWidth || window.innerWidth) < 520;
      wrap.remove();
      let sv = null; try { sv = stageViewer(par, mkCfg(H, id, hpx, nar), next); } catch (e) { console.error(e); }
      return () => { H.dead = true; dispose(H.ctx); if (sv && sv.card && sv.card.parentNode) sv.card.remove(); };
    },
    _ctx: null
  };
})();
