/* ===== acidbase-3d: Киселинно-алкално равновесие — поетапна 3D сцена (кръв → еритроцит → дишане → бъбречни клетки) =====
   Етапи: 1 артериола в разрез: HCO₃⁻ : CO₂ = 20 : 1, йоните на гамблеграмата · 2 еритроцит в разрез: карбоанхидраза, Hb буфер, Cl⁻ обмен (band 3)
          · 3 хеморецептори (продълговат мозък, каротидно телце) → дишане → издишан CO₂ · 4 проксимална клетка: NHE3, CA IV/II, NBCe1, Na⁺/K⁺-ATP-аза
          · 5 интеркаларна клетка A: H⁺-ATP-аза, H⁺/K⁺-ATP-аза, фосфатен буфер, kAE1 · 6 амониев буфер: глутаминаза (проксимално) и RhCG + улавяне на NH₃ (събирателен канал)
          · 7 интеркаларна клетка B: пендрин, базолатерална H⁺-ATP-аза.
   Само рендерира: чете getState() (pH, hco3, CO2d, ratio, H, Hrel, cl, ag, Na, PaCO2, beta, VArel, dPCOresp, dHCO3ren, BE, winter, p.hb, p.comp) по spec.visual_map.
   Модели (без човешка фигура — само участващите органи): мозък и бели дробове с трахея — ORG (Sketchfab, CC BY 4.0); аортна дъга и диафрагма — BodyParts3D (процедурен материал).
   Белтъци („Реалистичен“): Na⁺/K⁺-ATP-аза (cm_nka_x; същата гънка служи и за H⁺/K⁺-ATP-азата — P-тип αβ), H⁺-ATP-аза — ротационната F-ATP-синтаза (mt_atp_*; хомолог на V-ATP-азата),
   карбоанхидраза и глутаминаза — enz_all; NHE3, NBCe1, AE1 и пендрин — димери от повърхността на GLUT1 (glut1_*), RhCG — тримерът eaat_*. Точните структури (3KS3, 4YZF, 7X2U, 6CAA, 6WM2, 5YLU, 3HD6) не са локални.
   Hb: четири субединици по центроидите на веригите от HB_PDB (1GZX), ако blood-3d.js е зареден. Каротидното телце, съдовете на шията и нервите са процедурни.
   SEC3D.acidbase.mount(wrap, getState) → stop: заменя wrap с поетапен изглед (stageViewer). */
(function () {
  "use strict";
  const ID = "acidbase";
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
    h: "#e03131", hco3: "#1c7ed6", co2: "#adb5bd", h2o: "#99e9f2", na: "#f76707", k: "#7950f2", cl: "#4dabf7", an: "#a61e4d", hpo4: "#0c8599", nh: "#3b5bdb", gln: "#e599f7",
    hb: "#9c36b5", rbcM: "#c92a2a", ca: "#4263eb", ae1: "#5c7cfa", nhe: "#e8590c", nbc: "#1864ab", vat: "#c92a2a", hk: "#e64980", nka: "#862e9c", rh: "#748ffc", pds: "#1098ad", gls: "#ae3ec9", chemo: "#c2566b",
    art: "#8a1c28", rbc: "#8f1820", cell: "#d58a9b", cellI: "#a9647c", cellP: "#dba6b3", cyt: "#e7b7c1", nuc: "#665676", mem: "#e8836f", bm: "#c99ab4", mito: "#9a4a52",
    wall: "#a5525f", endo: "#c98f97", plN: "#9aa0a8", plA: "#b0545f", plB: "#5f86c4", tis: "#b98490", nerve: "#cdbfc5", imp: "#91a7ff", dia: "#7a3a40", aw: "#c9a9ad", uLo: "#a5d8ff", uAc: "#c2566b", uAl: "#3b5bdb"
  };

  // ---------- текстове ----------
  const TX = {
    title: L("Киселинно-алкално равновесие в 3D: буфери, дишане, бъбреци", "Acid–base balance in 3D: buffers, breathing, kidneys"),
    intro: L("Кръвоносният съд и еритроцитът са в µm; йоните и молекулите са увеличени, броят им следва концентрациите. Белтъците в клетките са увеличени ≈ 160× (в еритроцита ≈ 80×). Органите са реални модели. Движението е забавено.",
      "The vessel and the red cell are in µm; ions and molecules are enlarged and their numbers follow the concentrations. Proteins in the cells are enlarged ≈ 160× (≈ 80× in the red cell). The organs are real models. Motion is slowed."),
    introS: L("Опростен изглед: същите сцени без отражения, белтъците са опростени форми.", "Simplified view: the same scenes without reflections; proteins are simplified shapes."),
    load: L("Зареждане на модела…", "Loading the model…"), cred: L("3D кредити", "3D credits"),
    credit: L("3D: мозък — pranktoy, бели дробове — vikrama1998 (CC BY 4.0); аорта и диафрагма — BodyParts3D © DBCLS (CC BY-SA 2.1 JP). Каротидното телце и нервите са процедурни.",
      "3D: brain — pranktoy, lungs — vikrama1998 (CC BY 4.0); aorta and diaphragm — BodyParts3D © DBCLS (CC BY-SA 2.1 JP). The carotid body and nerves are procedural."),
    creditV: L("Процедурен модел: артериола ≈ 26 µm (интима и медия), еритроцити 7,8 µm (профил по Evans и Fung).", "Procedural model: arteriole ≈ 26 µm (intima and media), red cells 7.8 µm (Evans–Fung profile)."),
    creditR: L("Еритроцит: профил по Evans и Fung, 7,8 µm. Хемоглобин: субединици по 1GZX (PDB). Карбоанхидразата и band 3 са форми по топологията.", "Red cell: Evans–Fung profile, 7.8 µm. Haemoglobin: subunits after 1GZX (PDB). Carbonic anhydrase and band 3 are topology-based shapes."),
    creditP: L("Белтъци: PDB (RCSB) — Na⁺/K⁺-ATP-аза (и за H⁺/K⁺-ATP-азата); H⁺-ATP-азата е показана с хомоложната F-ATP-синтаза; преносителите са димери/тримери с обща гънка.",
      "Proteins: PDB (RCSB) — Na⁺/K⁺-ATPase (also for the H⁺/K⁺-ATPase); the H⁺-ATPase is shown with the homologous F-ATP synthase; the transporters are dimers/trimers with a generic fold."),
    plasma: L("Плазма", "Plasma"), rbc: L("Еритроцит", "Red cell"), wall: L("Гладък мускул", "Smooth muscle"), endo: L("Ендотел", "Endothelium"),
    ca2: L("Карбоанхидраза II", "Carbonic anhydrase II"), ca4: L("Карбоанхидраза IV", "Carbonic anhydrase IV"), ca: L("Карбоанхидраза", "Carbonic anhydrase"), hb: L("Хемоглобин + H⁺", "Haemoglobin + H⁺"), b3: L("Band 3 (AE1)", "Band 3 (AE1)"), tis: L("Тъканна клетка", "Tissue cell"), cap: L("Капиляр", "Capillary"),
    med: L("Централни хеморецептори", "Central chemoreceptors"), cb: L("Каротидно телце", "Carotid body"), n9: L("n. IX", "CN IX"), phr: L("n. phrenicus", "Phrenic nerve"), lungs: L("Бели дробове", "Lungs"), dia: L("Диафрагма", "Diaphragm"), co2x: L("Издишан CO₂", "Exhaled CO₂"),
    lumen: L("Лумен", "Lumen"), nhe: L("NHE3", "NHE3"), nbc: L("NBCe1", "NBCe1"), nka: L("Na⁺/K⁺-ATP-аза", "Na⁺/K⁺-ATPase"), bb: L("Четкова граница", "Brush border"),
    vat: L("H⁺-ATP-аза", "H⁺-ATPase"), hk: L("H⁺/K⁺-ATP-аза", "H⁺/K⁺-ATPase"), ae1: L("kAE1", "kAE1"), ves: L("Везикули с помпи", "Pump vesicles"), phos: L("H₂PO₄⁻", "H₂PO₄⁻"), pc: L("Главна клетка", "Principal cell"),
    gls: L("Глутаминаза", "Glutaminase"), gln: L("Глутамин", "Glutamine"), rh: L("RhCG", "RhCG"), nh4: L("NH₄⁺ в капан", "Trapped NH₄⁺"), pt: L("Проксимален тубул", "Proximal tubule"), cd: L("Събирателен канал", "Collecting duct"),
    pds: L("Пендрин", "Pendrin"), idle: L("Почти неактивна", "Nearly inactive"),
    hNorm: L("× норма", "× normal"), mm: " mmol/L", nm: " nmol/L",
    sPH: L("pH на артериалната кръв", "Arterial pH"), sHCO: L("HCO₃⁻ в плазмата", "Plasma HCO₃⁻"), sCO2: L("Разтворен CO₂", "Dissolved CO₂"), sRat: L("HCO₃⁻ : CO₂", "HCO₃⁻ : CO₂"), sH: L("Свободен H⁺", "Free H⁺"), sAG: L("Анионна разлика", "Anion gap"), sCl: L("Cl⁻ в плазмата", "Plasma Cl⁻"),
    sPco: L("PCO₂ в артериалната кръв", "Arterial PCO₂"), sHb: L("Хемоглобин", "Haemoglobin"), sBeta: L("Буферна сила (без HCO₃⁻)", "Non-bicarbonate buffer value"), sVA: L("Алвеоларна вентилация", "Alveolar ventilation"),
    sResp: L("Дихателна компенсация", "Respiratory compensation"), sWin: L("Очакван PCO₂ (Winter)", "Expected PCO₂ (Winter)"), sRen: L("Бъбречна компенсация", "Renal compensation"), sBE: L("Излишък на основи", "Base excess"), sHrel: L("H⁺ спрямо нормата", "H⁺ relative to normal"),
    bU: " mmol/L·pH", hyper: L("хипервентилация", "hyperventilation"), hypo: L("хиповентилация", "hypoventilation"), none: L("няма", "none"), kept: L("задържан HCO₃⁻", "HCO₃⁻ retained"), lost: L("изхвърлен HCO₃⁻", "HCO₃⁻ excreted"),
    pumps: L("Помпи в мембраната", "Pumps in the membrane"), act: L("Клетка тип B", "Type B cell"), amm: L("Амониогенеза", "Ammoniagenesis"),
    lv0: L("базална", "basal"), lv1: L("повишена", "raised"), lv2: L("силно повишена", "strongly raised"), b0: L("почти неактивна", "nearly idle"), b1: L("активна", "active"), b2: L("силно активна", "highly active")
  };

  // ---------- етапи (spec.json → t, short, badge, d) + английски ----------
  const SD = [
    ["Кръвта: HCO₃⁻ и CO₂ в съотношение 20 : 1", "Blood: HCO₃⁻ and CO₂ in a 20 : 1 ratio", "pH на кръвта", "Blood pH", "7,40",
      "pH зависи от <b>съотношението</b> HCO₃⁻ към разтворения CO₂, а не от количеството им. При 24 mmol/L HCO₃⁻ и 1,2 mmol/L CO₂ то е 20 : 1 и pH = 6,1 + log 20 = 7,4. Свободният H⁺ е само 40 nmol/L.",
      "pH depends on the <b>ratio</b> of HCO₃⁻ to dissolved CO₂, not on their amounts. With 24 mmol/L HCO₃⁻ and 1.2 mmol/L CO₂ it is 20 : 1 and pH = 6.1 + log 20 = 7.4. Free H⁺ is only 40 nmol/L.", "7.40"],
    ["Еритроцитът: карбоанхидраза и Cl⁻ обмен", "The red cell: carbonic anhydrase and the Cl⁻ shift", "Еритроцит", "Red cell", "Cl⁻ shift",
      "CO₂ влиза в еритроцита и <b>карбоанхидразата</b> го превръща в H₂CO₃ около 5000 пъти по-бързо. H⁺ се свързва с <b>хемоглобина</b> (буфер), а HCO₃⁻ излиза през band 3 срещу Cl⁻ — хлоридният обмен. Така ≈ 70 % от CO₂ се пренася като HCO₃⁻.",
      "CO₂ enters the red cell and <b>carbonic anhydrase</b> converts it to H₂CO₃ about 5000 times faster. H⁺ binds to <b>haemoglobin</b> (a buffer), while HCO₃⁻ leaves through band 3 in exchange for Cl⁻ — the chloride shift. In this way ≈ 70 % of CO₂ is carried as HCO₃⁻.", "Cl⁻ shift"],
    ["Хеморецептори и дишане: PCO₂", "Chemoreceptors and breathing: PCO₂", "Дишане", "Breathing", "минути",
      "H⁺ и CO₂ дразнят <b>централните хеморецептори</b> в продълговатия мозък и периферните в каротидните телца. При метаболитна ацидоза вентилацията расте и PCO₂ пада (Кусмаул); при алкалоза дишането леко се потиска. Компенсацията е 50–75 % ефективна.",
      "H⁺ and CO₂ stimulate the <b>central chemoreceptors</b> in the medulla and the peripheral ones in the carotid bodies. In metabolic acidosis ventilation rises and PCO₂ falls (Kussmaul); in alkalosis breathing is slightly depressed. The compensation is 50–75 % effective.", "minutes"],
    ["Проксимален тубул: връщане на HCO₃⁻", "Proximal tubule: reclaiming HCO₃⁻", "Проксимален", "Proximal", "80–90 %",
      "<b>NHE3</b> изнася H⁺ в лумена срещу Na⁺. H⁺ + филтриран HCO₃⁻ дават CO₂ и вода (карбоанхидраза IV); CO₂ влиза в клетката и пак става H⁺ + HCO₃⁻. HCO₃⁻ излиза към кръвта с <b>NBCe1</b>. Тук се връщат 80–90 % от филтрирания HCO₃⁻.",
      "<b>NHE3</b> exports H⁺ into the lumen in exchange for Na⁺. H⁺ + filtered HCO₃⁻ give CO₂ and water (carbonic anhydrase IV); CO₂ enters the cell and again becomes H⁺ + HCO₃⁻. HCO₃⁻ leaves to the blood through <b>NBCe1</b>. 80–90 % of the filtered HCO₃⁻ is reclaimed here.", "80–90 %"],
    ["Интеркаларна клетка A: кисела урина", "Type A intercalated cell: acid urine", "Клетка тип A", "Type A cell", "pH 4,5",
      "<b>H⁺-ATP-азата</b> и H⁺/K⁺-ATP-азата изпомпват H⁺ в лумена срещу градиент до 900 : 1. Свободният H⁺ се поема от <b>HPO₄²⁻</b> → H₂PO₄⁻ (титруема киселинност). Образуваният в клетката HCO₃⁻ е <b>нов</b> и излиза към кръвта срещу Cl⁻.",
      "The <b>H⁺-ATPase</b> and the H⁺/K⁺-ATPase pump H⁺ into the lumen against a gradient of up to 900 : 1. Free H⁺ is taken up by <b>HPO₄²⁻</b> → H₂PO₄⁻ (titratable acid). The HCO₃⁻ formed in the cell is <b>new</b> and leaves to the blood in exchange for Cl⁻.", "pH 4.5"],
    ["Амониев буфер: глутамин → NH₄⁺", "The ammonium buffer: glutamine → NH₄⁺", "NH₄⁺", "NH₄⁺", "до 500 mmol/ден",
      "В проксималния тубул един <b>глутамин</b> дава 2 NH₄⁺ и 2 нови HCO₃⁻. В събирателния канал NH₃ минава през мембраната, свързва секретирания H⁺ и остава в лумена като NH₄⁺. При хронична ацидоза екскрецията на NH₄⁺ расте до ≈ 500 mmol/ден.",
      "In the proximal tubule one <b>glutamine</b> yields 2 NH₄⁺ and 2 new HCO₃⁻. In the collecting duct NH₃ crosses the membrane, binds the secreted H⁺ and stays in the lumen as NH₄⁺. In chronic acidosis NH₄⁺ excretion rises to ≈ 500 mmol/day.", "up to 500 mmol/day"],
    ["Интеркаларна клетка B: при алкалоза", "Type B intercalated cell: in alkalosis", "Клетка тип B", "Type B cell", "HCO₃⁻ навън",
      "При алкалоза работят <b>клетките тип B</b>: H⁺-ATP-азата е базолатерално, а апикалният <b>пендрин</b> секретира HCO₃⁻ в урината срещу Cl⁻. Така бъбрекът изхвърля излишната основа. Обемният дефицит и хипокалиемията при повръщане пречат на това и поддържат алкалозата.",
      "In alkalosis the <b>type B cells</b> work: the H⁺-ATPase is basolateral and apical <b>pendrin</b> secretes HCO₃⁻ into the urine in exchange for Cl⁻. This is how the kidney excretes excess base. Volume depletion and hypokalaemia in vomiting hinder this and maintain the alkalosis.", "HCO₃⁻ out"]
  ];
  const STG = SD.map((a, i) => { L(a[0], a[1]); L(a[2], a[3]); L(a[5], a[6]); L(a[4], a[7]); EN["#. " + a[0]] = "#. " + a[1];
    [[a[4], a[7]], [String(i + 1), String(i + 1)]].forEach(([n, ne]) => { EN[n + ". " + a[0]] = ne + ". " + a[1]; EN[n + ". " + a[2]] = ne + ". " + a[3]; EN["<span>" + n + "</span>" + a[2]] = "<span>" + ne + "</span>" + a[3]; }); return { t: a[0], short: a[2], badge: a[4], d: a[5] }; });

  // „В 3D:“ — какво се движи и кое е опростено
  const MZD = [
    L("В 3D: артериола в надлъжен разрез. Броят на частиците следва концентрациите: 5 частици на 3 mmol/L за Na⁺, Cl⁻, HCO₃⁻, CO₂ и неизмерените аниони (Na⁺ = Cl⁻ + HCO₃⁻ + A⁻). H⁺ е в nmol/L — в този мащаб не би се виждал; показана е 1 частица на 5 nmol/L. Оттенъкът на плазмата следва pH, броят на еритроцитите — хемоглобина.",
      "In 3D: an arteriole in longitudinal section. Particle numbers follow the concentrations: 5 particles per 3 mmol/L for Na⁺, Cl⁻, HCO₃⁻, CO₂ and the unmeasured anions (Na⁺ = Cl⁻ + HCO₃⁻ + A⁻). H⁺ is in nmol/L — at this scale it would be invisible; 1 particle per 5 nmol/L is shown. The plasma tint follows pH; the number of red cells follows haemoglobin."),
    L("В 3D: еритроцит в разрез в тъканен капиляр. CO₂ идва от тъканта (поток ∝ PCO₂), карбоанхидразата реагира: 1 CO₂ + 1 H₂O → 1 H⁺ + 1 HCO₃⁻. H⁺ каца върху хемоглобин (тетрамери ∝ Hb), HCO₃⁻ излиза през band 3, а 1 Cl⁻ влиза. Показани са ≈ 30 от ≈ 270 милиона молекули Hb; белтъците и мембраната са увеличени ≈ 80×.",
      "In 3D: a red cell in section inside a tissue capillary. CO₂ arrives from the tissue (flux ∝ PCO₂) and carbonic anhydrase reacts: 1 CO₂ + 1 H₂O → 1 H⁺ + 1 HCO₃⁻. H⁺ lands on haemoglobin (tetramers ∝ Hb), HCO₃⁻ leaves through band 3 and 1 Cl⁻ enters. About 30 of ≈ 270 million Hb molecules are shown; proteins and membrane are enlarged ≈ 80×."),
    L("В 3D: вентралната повърхност на продълговатия мозък и каротидното телце светят ∝ H⁺. Импулсите по n. IX вървят към ствола, а по n. phrenicus — към диафрагмата. Дълбочината и честотата на дишането и издишаният CO₂ (излиза от отрязаната трахея) следват алвеоларната вентилация. Показани са само участващите органи, в истинско взаимно разположение; каротидното телце е увеличено ≈ 3×.",
      "In 3D: the ventral surface of the medulla and the carotid body glow ∝ H⁺. Impulses travel along CN IX to the brainstem and along the phrenic nerve to the diaphragm. The depth and rate of breathing and the exhaled CO₂ (leaving the cut trachea) follow alveolar ventilation. Only the organs involved are shown, in their true relative positions; the carotid body is enlarged ≈ 3×."),
    L("В 3D: три проксимални клетки с четкова граница (луменът е горе, кръвта долу). За един цикъл на клетка: 3 Na⁺ влизат и 3 H⁺ излизат през NHE3; 3 HCO₃⁻ + 1 Na⁺ излизат през NBCe1; помпата изнася 3 Na⁺ срещу 2 K⁺. Скоростта следва филтрирания HCO₃⁻. NHE3 е нарисуван в основата на микровилите, а не по тях.",
      "In 3D: three proximal cells with a brush border (lumen above, blood below). Per cell cycle: 3 Na⁺ enter and 3 H⁺ leave through NHE3; 3 HCO₃⁻ + 1 Na⁺ leave through NBCe1; the pump exports 3 Na⁺ for 2 K⁺. The rate follows the filtered HCO₃⁻. NHE3 is drawn at the base of the microvilli, not along them."),
    L("В 3D: тъмна интеркаларна клетка между две главни клетки. Броят H⁺-ATP-ази в апикалната мембрана расте с H⁺ и с бъбречната компенсация; останалите са във везикули. H⁺ се свързва с HPO₄²⁻ в лумена. За всеки HCO₃⁻ към кръвта през kAE1 влиза 1 Cl⁻. Оттенъкът на урината е условен (pH на урината не е в модела).",
      "In 3D: a dark intercalated cell between two principal cells. The number of H⁺-ATPases in the apical membrane rises with H⁺ and with renal compensation; the rest stay in vesicles. H⁺ binds HPO₄²⁻ in the lumen. For each HCO₃⁻ leaving to the blood through kAE1, 1 Cl⁻ enters. The urine tint is nominal (urine pH is not in the model)."),
    L("В 3D: вляво проксимална клетка — глутаминазата в митохондрия дава от 1 глутамин 2 NH₄⁺ (към лумена през NHE3) и 2 HCO₃⁻ (към кръвта). Вдясно събирателен канал — NH₃ минава през RhCG и в лумена се свързва с H⁺ от помпата. Скоростта следва H⁺; при развита компенсация е до 3× по-голяма. Междинните стъпки (глутамат, α-кетоглутарат) са пропуснати.",
      "In 3D: on the left a proximal cell — glutaminase in a mitochondrion turns 1 glutamine into 2 NH₄⁺ (to the lumen through NHE3) and 2 HCO₃⁻ (to the blood). On the right a collecting duct — NH₃ crosses through RhCG and binds H⁺ from the pump in the lumen. The rate follows H⁺; with developed compensation it is up to 3× higher. The intermediate steps (glutamate, α-ketoglutarate) are omitted."),
    L("В 3D: клетка тип B — огледален образ на тип A. Пендринът изнася 1 HCO₃⁻ в лумена срещу 1 Cl⁻, а базолатералната H⁺-ATP-аза връща H⁺ в кръвта. Активността следва излишъка на основи; при нормално или кисело pH клетката почти не работи.",
      "In 3D: a type B cell — the mirror image of type A. Pendrin exports 1 HCO₃⁻ into the lumen for 1 Cl⁻, and the basolateral H⁺-ATPase returns H⁺ to the blood. Activity follows the base excess; at normal or acid pH the cell is nearly idle.")
  ];

  // ---------- легенда по етап (3–7 реда; само цветове, които са в сцената) ----------
  const LR = {
    h: [C.h, L("H⁺", "H⁺")], hco3: [C.hco3, L("HCO₃⁻", "HCO₃⁻")], co2: [C.co2, L("CO₂", "CO₂")], nacl: [[C.na, C.cl], L("Na⁺, Cl⁻", "Na⁺, Cl⁻")], an: [C.an, L("неизмерени аниони A⁻", "unmeasured anions A⁻")],
    ves: [[C.wall, C.rbc], L("стена на артериолата, еритроцити", "arteriole wall, red cells"), "box"], plT: [[C.plA, C.plB], L("плазма: ацидоза → алкалоза", "plasma: acidosis → alkalosis"), "box"],
    cw: [[C.co2, C.h2o], L("CO₂, H₂O", "CO₂, H₂O")], hcl: [[C.hco3, C.cl], L("HCO₃⁻, Cl⁻ (обмен 1 : 1)", "HCO₃⁻, Cl⁻ (1 : 1 exchange)")], caB: [C.ca, L("карбоанхидраза", "carbonic anhydrase"), "box"],
    hbB: [C.hb, L("хемоглобин (буфер)", "haemoglobin (buffer)"), "box"], b3: [C.ae1, L("band 3 (AE1)", "band 3 (AE1)"), "box"], rbcC: [[C.rbcM, C.endo], L("мембрана на еритроцита, капиляр", "red-cell membrane, capillary"), "box"],
    orgO: [[C.tis, C.dia], L("мозък и бели дробове; диафрагма", "brain and lungs; diaphragm"), "box"], chemo: [C.chemo, L("хеморецептори: светят ∝ H⁺", "chemoreceptors: glow ∝ H⁺")], co2x: [C.co2, L("издишан CO₂", "exhaled CO₂")],
    nerve: [C.nerve, L("нерви: n. IX, n. phrenicus", "nerves: CN IX, phrenic"), "box"], imp: [C.imp, L("нервни импулси", "nerve impulses")], art: [C.art, L("аорта и каротидни артерии", "aorta and carotid arteries"), "box"],
    nak: [[C.na, C.k], L("Na⁺, K⁺", "Na⁺, K⁺")], pxA: [[C.nhe, C.nbc], L("NHE3 (горе), NBCe1 (долу)", "NHE3 (top), NBCe1 (bottom)"), "box"], pxB: [[C.ca, C.nka], L("карбоанхидраза, Na⁺/K⁺-ATP-аза", "carbonic anhydrase, Na⁺/K⁺-ATPase"), "box"],
    cellC: [[C.cell, C.rbc], L("клетки на тубула, капиляр", "tubule cells, capillary"), "box"],
    phk: [[C.hpo4, C.k], L("фосфат (буфер), K⁺", "phosphate (buffer), K⁺")], pmp: [[C.vat, C.hk], L("H⁺-ATP-аза, H⁺/K⁺-ATP-аза", "H⁺-ATPase, H⁺/K⁺-ATPase"), "box"], caae: [[C.ca, C.ae1], L("карбоанхидраза II, kAE1", "carbonic anhydrase II, kAE1"), "box"],
    cellI: [[C.cellI, C.cellP], L("интеркаларна (тъмна) и главни клетки", "intercalated (dark) and principal cells"), "box"],
    gln: [C.gln, L("глутамин", "glutamine")], nh: [C.nh, L("NH₃ (с H⁺: NH₄⁺)", "NH₃ (with H⁺: NH₄⁺)")], hh: [[C.h, C.hco3], L("H⁺, HCO₃⁻", "H⁺, HCO₃⁻")], na: [C.na, L("Na⁺", "Na⁺")],
    amP: [[C.gls, C.nhe, C.nbc], L("глутаминаза, NHE3, NBCe1", "glutaminase, NHE3, NBCe1"), "box"], amC: [[C.rh, C.vat], L("RhCG, H⁺-ATP-аза", "RhCG, H⁺-ATPase"), "box"], cell2: [[C.cell, C.cellI], L("проксимална и интеркаларна клетка", "proximal and intercalated cell"), "box"],
    pds: [C.pds, L("пендрин (апикално)", "pendrin (apical)"), "box"], vatB: [C.vat, L("H⁺-ATP-аза (базолатерално)", "H⁺-ATPase (basolateral)"), "box"], ca2: [C.ca, L("карбоанхидраза II", "carbonic anhydrase II"), "box"]
  };
  const LEGS = [["h", "hco3", "co2", "nacl", "an", "ves", "plT"], ["cw", "h", "hcl", "caB", "hbB", "b3", "rbcC"], ["orgO", "chemo", "co2x", "nerve", "imp", "art"],
    ["h", "hco3", "cw", "nak", "pxA", "pxB", "cellC"], ["h", "hcl", "cw", "phk", "pmp", "caae", "cellI"], ["gln", "nh", "hh", "na", "amP", "amC", "cell2"], ["hcl", "h", "cw", "pds", "vatB", "ca2", "cellI"]];
  const sw = (c, sh) => (Array.isArray(c) ? c : [c]).map(x => `<i class="${sh || "dot"}" style="background:${x}"></i>`).join("");
  Object.keys(LR).forEach(k => { const [c, bg, sh] = LR[k], i = sw(c, sh); EN[i + bg] = i + EN[bg]; });

  // ---------- MOCK (spec.json → mock) + бавна вариация ----------
  const MOCKV = { t: 0, pH: 7.401, hco3: 23.98, pco: 40, PaCO2: 40, M: 0, BE: 0, M0: 0, beta: 25.25, ag: 12, cl: 104.02, H: 39.75, CO2d: 1.2, ratio: 19.99, dHCO3ren: 0, dPCOresp: 0, VArel: 1, winter: 43.97, Hrel: 0.994, Na: 140 };
  function MOCK() { const o = Object.assign({}, MOCKV), w = Math.sin(now() * 0.25); o.t = now(); o.PaCO2 = o.pco = 40 + 2 * w; o.CO2d = 0.03 * o.PaCO2; o.VArel = 40 / o.PaCO2; o.pH = 7.401 - 0.012 * w; o.H = Math.pow(10, 9 - o.pH); o.Hrel = o.H / 40; o.ratio = o.hco3 / o.CO2d; o.p = { pco: 40, comp: 0, hb: 15, U: 0, L: 0, V: 0 }; return o; }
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
    m.customProgramCacheKey = () => "abM" + (REAL ? 1 : 0) + (low ? 1 : 0) + FR + (o.clip ? 1 : 0) + bump.toFixed(2) + (o.edge ? "e" + o.edge.toFixed(2) : "");
    return m;
  }
  // добавка към чужд материал (ORG): верига onBeforeCompile
  function patch(m, key, fn) { const f0 = m.onBeforeCompile, k0 = m.customProgramCacheKey; m.onBeforeCompile = (sh, r) => { if (f0) f0.call(m, sh, r); fn(sh); }; m.customProgramCacheKey = () => (k0 ? k0.call(m) : "") + "|" + key; m.needsUpdate = true; return m; }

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

  // ---------- още геометрия ----------
  // параметрична повърхност fn(u, v, out) → мрежа (nu × nv)
  function surf(T, nu, nv, fn) {
    const P = new Float32Array((nu + 1) * (nv + 1) * 3), I = [], v = new T.Vector3(); let k = 0;
    for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) { fn(i / nu, j / nv, v); P[k++] = v.x; P[k++] = v.y; P[k++] = v.z; }
    for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) { const a = j * (nu + 1) + i, b = a + 1, c = a + nu + 1, d = c + 1; I.push(a, c, b, b, c, d); }
    const g = new T.BufferGeometry(); g.setAttribute("position", new T.BufferAttribute(P, 3)); g.setIndex(I); g.computeVertexNormals(); return g;
  }
  // тръба в надлъжен разрез: стената покрива ъглите a0..a1 около оста x (посока (0, cos a, sin a)); cy(x) — огъване на оста
  function pipeGeo(T, r0, r1, a0, a1, L, cy, na, nl) {
    const P = (x, a, r, o) => o.set(x, cy(x) + r * Math.cos(a), r * Math.sin(a)), X = u => (u - 0.5) * L, A = v => a0 + (a1 - a0) * v;
    const wall = mergeG(T, [[surf(T, nl, na, (u, v, o) => P(X(u), A(v), r1, o))], [surf(T, nl, 2, (u, v, o) => P(X(u), a0, r0 + (r1 - r0) * v, o))], [surf(T, nl, 2, (u, v, o) => P(X(u), a1, r0 + (r1 - r0) * v, o))],
      [surf(T, 2, na, (u, v, o) => P(-L / 2, A(v), r0 + (r1 - r0) * u, o))], [surf(T, 2, na, (u, v, o) => P(L / 2, A(v), r0 + (r1 - r0) * u, o))]]);
    const lining = surf(T, nl, na, (u, v, o) => P(X(u), A(v), r0, o));
    const b = new T.Vector3(), sheet = surf(T, nl, 6, (u, v, o) => { P(X(u), a0, r0, o); P(X(u), a1, r0, b); o.lerp(b, v); });   // повърхност на течността в равнината на разреза
    return { wall, lining, sheet };
  }
  // вретеновидна клетка, огъната по дъга около оста x (гладкомускулна клетка в стената на артериолата)
  function spindleArc(T, R, arc, r, seg) {
    return surf(T, seg, 8, (u, v, o) => { const a = (u - 0.5) * arc, f = v * 6.2832, rr = r * Math.pow(Math.max(0, Math.sin(Math.PI * u)), 0.7), rad = R + rr * 0.55 * Math.cos(f); o.set(rr * 1.5 * Math.sin(f), rad * Math.cos(a), rad * Math.sin(a)); });
  }
  // профил на еритроцита (Evans и Fung, 1972): полудебелина h(r), R0 = 3,91 µm
  const R0 = 3.91, rbcH = r => { const q = Math.min(1, Math.abs(r) / R0), q2 = q * q; return 0.5 * R0 * Math.sqrt(Math.max(0, 1 - q2)) * (0.207161 + 2.002558 * q2 - 1.122762 * q2 * q2); };

  // ---------- молекули (относителни размери): топки по скелета ----------
  const MOLS = {
    ion: [[0.62, 0, 0, 0]], h: [[0.42, 0, 0, 0]], h2o: [[0.5, 0, 0, 0], [0.3, 0.48, 0.36, 0], [0.3, -0.48, 0.36, 0]],
    co2: [[0.42, 0, 0, 0], [0.38, 0.66, 0, 0], [0.38, -0.66, 0, 0]],                                                   // линейна O=C=O
    hco3: [[0.4, 0, 0, 0], [0.38, 0.6, 0, 0], [0.38, -0.3, 0.52, 0], [0.38, -0.3, -0.52, 0], [0.2, 0.98, 0.22, 0]],    // плоска тригонална + H
    an: [[0.42, -0.62, 0, 0], [0.42, 0, 0.34, 0], [0.42, 0.62, 0, 0], [0.32, 1.12, 0.36, 0], [0.32, 1.0, -0.42, 0], [0.3, -1.1, 0.3, 0]],   // органичен анион (лактат)
    hpo4: [[0.44, 0, 0, 0], [0.36, 0.5, 0.5, 0.2], [0.36, -0.5, 0.5, -0.2], [0.36, 0.2, -0.5, 0.5], [0.36, -0.2, -0.5, -0.5]],              // тетраедър
    nh: [[0.46, 0, 0, 0], [0.24, 0.44, -0.26, 0], [0.24, -0.22, -0.26, 0.38], [0.24, -0.22, -0.26, -0.38]],                                 // пирамида
    gln: [[0.36, -1.25, 0, 0], [0.36, -0.72, 0.3, 0], [0.36, -0.2, 0, 0], [0.36, 0.34, 0.3, 0], [0.36, 0.88, 0, 0], [0.3, 1.32, 0.36, 0], [0.3, 1.1, -0.44, 0], [0.3, -1.6, 0.42, 0]]
  };
  function molGeo(T, kind, size, seg) {
    const P = [], N = [];
    MOLS[kind].forEach(([r, x, y, z]) => { const g = new T.SphereGeometry(r * size, seg, Math.max(5, Math.round(seg * 0.7))).toNonIndexed(), p = g.attributes.position.array, n = g.attributes.normal.array;
      for (let i = 0; i < p.length; i += 3) { P.push(p[i] + x * size, p[i + 1] + y * size, p[i + 2] + z * size); N.push(n[i], n[i + 1], n[i + 2]); } g.dispose(); });
    const g = new T.BufferGeometry(); g.setAttribute("position", new T.Float32BufferAttribute(P, 3)); g.setAttribute("normal", new T.Float32BufferAttribute(N, 3)); return g;
  }

  // ---------- белтъци (nm; извънклетъчната страна е +y, мембраната е при y = 0) ----------
  function bundle(T, H, cx, cz, n, r, h, seed) { for (let i = 0; i < n; i++) { const a = i / n * 6.283 + seed; H.push(hel(T, cx + Math.cos(a) * r, cz + Math.sin(a) * r, h, 0.22 * Math.sin(a * 1.7 + seed), 0.22 * Math.cos(a * 1.3 + seed))); } H.push(hel(T, cx, cz, h * 0.9, 0.1, 0.12)); }
  function hbUnits() {   // центроиди на четирите вериги (nm, спрямо центъра на тетрамера) — от HB_PDB (1GZX), иначе идеален тетраедър
    try { if (typeof HB_PDB !== "undefined" && HB_PDB.ch) { const ks = Object.keys(HB_PDB.ch).slice(0, 4), c = ks.map(k => { const a = HB_PDB.ch[k], n = a.length / 3; let x = 0, y = 0, z = 0; for (let i = 0; i < a.length; i += 3) { x += a[i]; y += a[i + 1]; z += a[i + 2]; } return [x / n, y / n, z / n]; });
      if (c.length === 4) { const m = [0, 1, 2].map(j => (c[0][j] + c[1][j] + c[2][j] + c[3][j]) / 4), o = c.map(p => p.map((v, j) => (v - m[j]) * 0.1)); if (o.every(p => p.every(isFinite) && Math.hypot(p[0], p[1], p[2]) > 0.8 && Math.hypot(p[0], p[1], p[2]) < 4)) return o; } } } catch (e) { /* по подразбиране */ }
    return [[1.5, 1.2, 0.9], [-1.5, 1.2, -0.9], [1.5, -1.2, -0.9], [-1.5, -1.2, 0.9]];
  }
  function protGeo(T, kind) {
    const H = [];
    if (kind === "nka" || kind === "hk") return [mergeG(T, [[lump(T, 3.3, 1, 0.8, 0.9, 1), M4(T, 0, 0, 0)], [lump(T, 2.6, 1, 1, 1, 2), M4(T, -1.5, -5.4, 0.3)], [lump(T, 2.3, 1, 1, 1, 3), M4(T, 1.8, -6.8, -0.5)], [lump(T, 1.8, 1, 1.2, 1, 4), M4(T, 0.8, 3.6, 1)]])];
    if (kind === "dim") {   // димер на преносител (SLC4/SLC9/SLC26): два снопа спирали + цитоплазмени домени
      bundle(T, H, -2.4, 0, 7, 1.6, 4.7, 0.3); bundle(T, H, 2.4, 0, 7, 1.6, 4.7, 2.1); H.push([lump(T, 1.9, 1.1, 0.9, 1, 41, 1), M4(T, -1.7, -4.2, 0.4)], [lump(T, 1.9, 1.1, 0.9, 1, 42, 1), M4(T, 1.8, -4.5, -0.3)]); return [mergeG(T, H)];
    }
    if (kind === "rh") { for (let s = 0; s < 3; s++) { const a = s / 3 * 6.283; bundle(T, H, Math.cos(a) * 2.5, Math.sin(a) * 2.5, 6, 1.35, 4.6, s * 1.3); H.push([lump(T, 1.2, 1, 0.8, 1, 50 + s, 1), M4(T, Math.cos(a) * 2.6, -3.3, Math.sin(a) * 2.6)]); } return [mergeG(T, H)]; }
    if (kind === "vat") {   // ротационна H⁺-ATP-аза: статор (глава A₃B₃, три периферни стъбла, субединица a) и ротор (c-пръстен + централно стъбло)
      for (let i = 0; i < 6; i++) { const a = i / 6 * 6.283; H.push([lump(T, i & 1 ? 2.0 : 2.3, 0.85, 1.4, 0.85, 60 + i, 1), M4(T, Math.cos(a) * 3.0, -12.6, Math.sin(a) * 3.0)]); }
      for (let i = 0; i < 3; i++) { const a = i / 3 * 6.283 + 0.5; H.push([new T.CylinderGeometry(0.5, 0.5, 11.5, 6, 1), M4(T, Math.cos(a) * 5.3, -7.4, Math.sin(a) * 5.3)]); }
      H.push([lump(T, 2.3, 0.8, 1.1, 1.3, 70, 1), M4(T, 4.7, -0.2, 0)], [new T.TorusGeometry(5.0, 0.7, 6, 18), M4(T, 0, -3.4, 0, Math.PI / 2)]);
      const R = []; bundle(T, R, 0, 0, 10, 2.7, 4.8, 0.2); R.push([new T.CylinderGeometry(0.95, 1.2, 8.5, 8, 1), M4(T, 0.2, -6.4, 0, 0.06)], [lump(T, 1.7, 1, 0.8, 1, 71, 1), M4(T, 0, -3.2, 0)]);
      return [mergeG(T, H), mergeG(T, R)];
    }
    if (kind === "ca") return [mergeG(T, [[lump(T, 2.3, 1, 0.9, 1.05, 80), M4(T, 0, 0, 0)], [lump(T, 1.1, 1, 1, 1, 81, 1), M4(T, 1.7, 1.1, 0.5)]])];
    if (kind === "gls") return [mergeG(T, [[lump(T, 2.1, 1, 1.1, 1, 82, 1), M4(T, 1.6, 1.3, 0.3)], [lump(T, 2.1, 1, 1.1, 1, 83, 1), M4(T, -1.6, 1.3, -0.3)], [lump(T, 2.1, 1, 1.1, 1, 84, 1), M4(T, 1.6, -1.3, -0.3)], [lump(T, 2.1, 1, 1.1, 1, 85, 1), M4(T, -1.6, -1.3, 0.3)]])];
    if (kind === "hb") return [mergeG(T, hbUnits().map((p, i) => [lump(T, 1.95, 1, 0.95, 1.05, 90 + i, 2), M4(T, p[0], p[1], p[2], i * 0.9, i * 1.7)]))];
    return [lump(T, 2, 1, 1, 1, 99)];
  }
  // истински молекулни повърхности (режим „Реалистичен“): f(T, gs) → геометрии; rot — индекс на въртящата се част
  const moved = (T, g, m) => g.clone().applyMatrix4(m);
  const dimF = (T, gs) => { const A = new T.Matrix4().makeTranslation(-3.3, 0, 0), B = new T.Matrix4().makeTranslation(3.3, 0, 0).multiply(new T.Matrix4().makeRotationY(Math.PI)); return [moved(T, gs[0], A), moved(T, gs[1], A), moved(T, gs[0], B), moved(T, gs[1], B)]; };
  const vatF = (T, gs) => { const P = gs[1].attributes.position; let x = 0, z = 0, n = 0; for (let i = 0; i < P.count; i++) if (Math.abs(P.getY(i)) < 1.5) { x += P.getX(i); z += P.getZ(i); n++; } const m = new T.Matrix4().makeTranslation(n ? -x / n : 0, 0, n ? -z / n : 0); return [moved(T, gs[0], m), moved(T, gs[1], m)]; };
  const NKA = { u: ["m/mol/cm_nka_x.txt"] }, DIM = { u: ["m/mol/glut1_n.txt", "m/mol/glut1_c.txt"], f: dimF }, ENZ = { u: ["m/mol/enz_all.txt"] };
  const PDB = { nka: NKA, hk: NKA, vat: { u: ["m/mol/mt_atp_stat.txt", "m/mol/mt_atp_rot.txt"], f: vatF, rot: 1 }, ca: ENZ, gls: ENZ, dim: DIM, rh: { u: ["m/mol/eaat_a.txt", "m/mol/eaat_b.txt", "m/mol/eaat_c.txt"] } };
  const EK = 160;   // увеличение на белтъците в клетъчните сцени (nm → µm × 160)
  function protFam(ctx, g, kind, hex, n, s) {
    const T = ctx.T, mat = pMat(ctx, hex, { ns: 3.2, na: 0.28, bump: 0.35, ro: 0.86, cc: 0, env: 0.12, sss: 0.25, edge: 0.35, k: 0.3 }), fam = { ims: [], n, s: s || EK / 1000, rot: -1, spin: 0 };
    const mk = (geo, src) => { const im = new T.InstancedMesh(geo, mat, n); im.instanceMatrix.setUsage(T.DynamicDrawUsage); im.frustumCulled = false; if (src) im.instanceMatrix.array.set(src.instanceMatrix.array); else for (let i = 0; i < n; i++) im.setMatrixAt(i, ctx._z0); g.add(im); return im; };
    const pg = protGeo(T, kind); fam.ims = pg.map(q => mk(q, null)); if (pg.length > 1) fam.rot = 1;
    const src = PDB[kind];
    if (ctx.real && src && typeof MK !== "undefined" && MK.loadMesh) Promise.all(src.u.map(u => MK.loadMesh(T, u))).then(gs => { if (ctx.dead) return; const out = src.f ? src.f(T, gs) : gs.map(q => q.clone()), old = fam.ims;
      fam.ims = out.map(q => mk(q, old[0])); fam.rot = src.rot != null ? src.rot : -1; old.forEach(im => { g.remove(im); im.geometry.dispose(); }); fam.ims.forEach(im => { im.instanceMatrix.needsUpdate = true; }); })
      .catch(e => { if (!ctx.dead) console.warn("acidbase-3d:", kind, e && e.message); });
    return fam;
  }
  function fput(ctx, fam, i, x, y, z, k, q) {
    const s = fam.s * Math.max(k, 1e-4); ctx._s.set(s, s, s); ctx._m.compose(ctx._v.set(x, y, z), q, ctx._s);
    for (let j = 0; j < fam.ims.length; j++) { if (j === fam.rot && fam.spin) { ctx._q2.copy(q).multiply(ctx._q3.setFromAxisAngle(ctx._ay, fam.spin + i * 1.3)); ctx._m2.compose(ctx._v, ctx._q2, ctx._s); fam.ims[j].setMatrixAt(i, ctx._m2); } else fam.ims[j].setMatrixAt(i, ctx._m); }
  }
  function fset(ctx, fam, i, x, y, z, k, flip, ry) { ctx._q.setFromEuler(ctx._eu.set(flip ? Math.PI : 0, ry || 0, 0)); fput(ctx, fam, i, x, y, z, k, ctx._q); }
  const fdone = fam => { for (let j = 0; j < fam.ims.length; j++) fam.ims[j].instanceMatrix.needsUpdate = true; };
  const fclear = (ctx, fam) => { for (let j = 0; j < fam.ims.length; j++) { for (let i = 0; i < fam.n; i++) fam.ims[j].setMatrixAt(i, ctx._z0); } };

  // ---------- събития: частица по път в прозорец [a, b) от фазата на цикъла ----------
  function seg(ctx, im, tab, ph, a, b, s, ox, oy, oz) { if (ph < a || ph >= b) return; const w = (ph - a) / (b - a); pAt(tab, sm(w), ctx._a); put(ctx, im, ctx._a.x + (ox || 0), ctx._a.y + (oy || 0), ctx._a.z + (oz || 0), s * Math.min(1, w * 8, (1 - w) * 8), w * 5, w * 3); }
  function hold(ctx, im, p, ph, a, b, s, ox, oy, oz) { if (ph < a || ph >= b) return; const w = (ph - a) / (b - a); put(ctx, im, p.x + (ox || 0), p.y + (oy || 0), p.z + (oz || 0), s * Math.min(1, w * 8, (1 - w) * 8), ph * 9, ph * 5); }
  // кратко просветване на ензима по време на реакцията (мек ореол, без неон)
  function flash(ctx, im, p, ph, a, b, r) { if (ph < a || ph >= b) return; put(ctx, im, p.x, p.y, p.z, r * Math.sin(Math.PI * (ph - a) / (b - a)), 0, 0); }
  // частици, носени от течение по x в кутия (лумен, плазма)
  function drift(ctx, im, n, tt, x0, x1, y0, y1, z0, z1, s, seed) {
    if (n <= 0) return; const N = Math.ceil(n);
    for (let k = 0; k < N; k++) { const u = fr(hsh(k, seed) + tt * (0.6 + 0.8 * hsh(k, seed + 5))), w = Math.min(1, u * 10, (1 - u) * 10) * (k === N - 1 ? n - (N - 1) : 1);
      put(ctx, im, x0 + (x1 - x0) * u, y0 + (y1 - y0) * hsh(k, seed + 1) + 0.12 * Math.sin(tt * 30 + k), z0 + (z1 - z0) * hsh(k, seed + 2), s * w, tt * 9 + k, k * 1.7); }
  }
  function haloMesh(ctx, sc, N) { const T = ctx.T, m = new T.MeshBasicMaterial({ color: lin(T, "#ffd9e0"), transparent: true, opacity: 0.2, blending: T.AdditiveBlending, depthWrite: false, toneMapped: false }), im = mInst(ctx, sc, new T.SphereGeometry(1, 14, 10), m, N); im.renderOrder = 8; return im; }
  // общ капиляр под клетките: стена (Френел), тъмна вътрешност, срезове с ръб
  function capillary(ctx, g, sc, capP, r, nR) {
    const T = ctx.T, V = (x, y, z) => new T.Vector3(x, y, z), n = capP.length - 1;
    const capW = tube(ctx, capP, r, "#9a4452", { fres: [0.12, 0.85], cc: 0.15, env: 0.25, ns: 1.6, na: 0.4, bump: 0.5, seg: 40 }); capW.renderOrder = 5; g.add(capW);
    g.add(tube(ctx, capP, r * 0.965, null, { mat: pMat(ctx, "#5a1a22", { ns: 1.2, na: 0.4, bump: 0.4, ro: 0.7, cc: 0.1, env: 0.15, side: T.BackSide, k: 0.22 }), seg: 40 }));
    const rm = pMat(ctx, "#9a4452", { ns: 2, na: 0.4, bump: 0.5, ro: 0.55, cc: 0.3 }); [0, 1].forEach(e => { const q = new T.Mesh(new T.TorusGeometry(r, r * 0.09, 10, 32), rm), c = capP[e ? n : 0], d = capP[e ? n - 1 : 1].clone().sub(c).normalize(); q.position.copy(c); q.quaternion.setFromUnitVectors(V(0, 0, 1), d); g.add(q); });
    return { tab: mkPath(T, capP, 40), rbc: mInst(ctx, sc, rbcGeo(T, 2.0 * r / 2.3, ctx.low ? 12 : 18), pMat(ctx, C.rbc, { ns: 2, na: 0.2, bump: 0.15, ro: 0.65, cc: 0.1, env: 0.25 }), nR) };
  }

  // ================= СЦЕНА 0: АРТЕРИОЛА В НАДЛЪЖЕН РАЗРЕЗ (етап 1) =================
  // Рамка: µm; оста на съда е x, разрезът гледа към камерата (+z, леко нагоре). Лумен ≈ 26 µm, еритроцити 7,8 µm — в мащаб; йоните са увеличени.
  const KP = 5 / 3;   // частици на mmol/L (еднакво за Na⁺, Cl⁻, HCO₃⁻, CO₂ и A⁻ → електронеутралността се вижда)
  function sVessel(ctx) {
    ctx.pk = 0.5; ctx.mk = 0.58;
    const T = ctx.T, sc = { g: new T.Group(), ims: [] }, g = sc.g, low = ctx.low, V = (x, y, z) => new T.Vector3(x, y, z);
    const r0 = 13, r1 = 17.5, rI = 13.75, LW = 200, L = 100, a0 = 2.356, a1 = 6.021, cy = x => 1.5 * Math.sin(x * 0.045 + 0.4), nx = 0.5, nz = 0.866, dC = 0.259 * r0;   // равнина на разреза: nx·y + nz·z = dC
    // стена на два слоя с четима дебелина в разреза: интима (ендотел) и медия (гладък мускул); краищата на съда са извън кадъра
    const pg = pipeGeo(T, rI, r1, a0, a1, LW, cy, low ? 28 : 44, low ? 50 : 100), pi = pipeGeo(T, r0, rI, a0, a1, LW, cy, low ? 28 : 44, low ? 50 : 100); pi.sheet.dispose(); pg.lining.dispose();
    const wall = new T.Mesh(pg.wall, pMat(ctx, C.wall, { ns: 0.35, na: 0.32, bump: 0.3, ro: 0.66, cc: 0.25, sss: 0.3, side: T.DoubleSide, k: 0.36 })); g.add(wall);
    const endM = pMat(ctx, C.endo, { ns: 0.6, na: 0.3, bump: 0.3, ro: 0.5, cc: 0.45, sss: 0.3, side: T.DoubleSide, k: 0.34 }), lin0 = new T.Mesh(pi.lining, endM); g.add(lin0, new T.Mesh(pi.wall, endM));
    const plM = pMat(ctx, C.plN, { ns: 0.08, na: 0.12, bump: 0, ro: 0.25, cc: 0.3, env: 0.3, fres: [0.14, 0.5], side: T.DoubleSide, k: 0.6 }), sheet = new T.Mesh(pg.sheet, plM); sheet.renderOrder = 7; g.add(sheet);
    // гладкомускулни клетки: вретена, навити напречно около съда
    { const geo = spindleArc(T, r1 + 0.1, 1.5, 1.5, low ? 10 : 16), rows = 78, im = new T.InstancedMesh(geo, pMat(ctx, "#b05a66", { ns: 1.1, na: 0.45, bump: 0.4, ro: 0.6, cc: 0.3, sss: 0.3, k: 0.44 }), rows * 3), M = new T.Matrix4(), q = new T.Quaternion(), ax = V(1, 0, 0); let n = 0;
      for (let r = 0; r < rows; r++) { const x = (r + 0.5) / rows * LW - LW / 2, odd = r & 1; for (let k = 0; k < (odd ? 2 : 3); k++) { const a = a0 + (odd ? 1.29 : 0.75) + k * 1.08 + 0.12 * (hsh(r, k) - 0.5), s = 0.9 + 0.25 * hsh(r, k + 7); M.compose(V(x + 0.5 * (hsh(r, k + 3) - 0.5), cy(x), 0), q.setFromAxisAngle(ax, a), V(s, 1, 1)); im.setMatrixAt(n++, M); } }
      im.count = n; im.frustumCulled = false; g.add(im); }
    // ядра на ендотелните клетки (издутини по вътрешната стена, удължени по течението)
    { const nn = low ? 50 : 84, im = new T.InstancedMesh(lump(T, 0.9, 2.0, 0.36, 0.85, 5, 1), lin0.material, nn), M = new T.Matrix4(), q = new T.Quaternion(), ax = V(1, 0, 0), R = RNG(9);
      for (let k = 0; k < nn; k++) { const x = (R() - 0.5) * (LW - 6), a = a0 + 0.25 + R() * (a1 - a0 - 0.5), rr = r0 - 0.12; M.compose(V(x, cy(x) + rr * Math.cos(a), rr * Math.sin(a)), q.setFromAxisAngle(ax, a), V(1, 1, 1)); im.setMatrixAt(k, M); } im.frustumCulled = false; g.add(im); }
    // места на частиците в плазмата (зад равнината на разреза)
    const NP = 620, pos = new Float32Array(NP * 3), R = RNG(4); { let k = 0, guard = 0; while (k < NP && guard++ < 60000) { const y = (R() * 2 - 1) * (r0 - 0.9), z = (R() * 2 - 1) * (r0 - 0.9); if (y * y + z * z > (r0 - 0.9) * (r0 - 0.9) || nx * y + nz * z > dC - 0.8) continue; pos[3 * k] = y; pos[3 * k + 1] = z; pos[3 * k + 2] = R(); k++; } }
    const NR = 34, rp = new Float32Array(NR * 3); { let k = 0, guard = 0; while (k < NR && guard++ < 20000) { const y = (R() * 2 - 1) * (r0 - 4.4), z = (R() * 2 - 1) * (r0 - 4.4); if (y * y + z * z > (r0 - 4.4) * (r0 - 4.4) || nx * y + nz * z > dC - 3.4) continue; rp[3 * k] = y; rp[3 * k + 1] = z; rp[3 * k + 2] = R(); k++; } }
    const rbc = mInst(ctx, sc, rbcGeo(T, 7.8, low ? 16 : 28), pMat(ctx, C.rbc, { ns: 0.6, na: 0.25, bump: 0.2, ro: 0.6, cc: 0.25, sss: 0.3, env: 0.3, k: 0.5 }), NR);
    const im = { na: molMesh(ctx, sc, "ion", C.na, 250, 0.46), cl: molMesh(ctx, sc, "ion", C.cl, 190, 0.64), hco3: molMesh(ctx, sc, "hco3", C.hco3, 70, 0.6), an: molMesh(ctx, sc, "an", C.an, 65, 0.5), co2: molMesh(ctx, sc, "co2", C.co2, 8, 0.72), h: molMesh(ctx, sc, "h", C.h, 36, 0.6) };
    const OFF = { na: 0, cl: 250, hco3: 440, an: 510, co2: 575, h: 583 }, e = { na: 233, cl: 173, hco3: 40, an: 20, co2: 2, h: 8, hb: 15, k: 0 }, cN = lin(T, C.plN), cA = lin(T, C.plA), cB = lin(T, C.plB), col = new T.Color();
    const lb = { pl: V(-13, 4.5, 8), rbc: V(0, 0, 0), rbcT: V(0, 0, 0), wall: V(-L / 2 + 9, r1 + 5.5, -6), wallT: V(-L / 2 + 9, cy(-L / 2 + 9) + r1 * Math.cos(4.5), r1 * Math.sin(4.5) + 1), endo: V(L / 2 - 9, -r0 - 7.5, 9), endoT: V(L / 2 - 12, cy(L / 2 - 12) + r0 * Math.cos(a0 + 0.05), r0 * Math.sin(a0 + 0.05)) };
    lb.wall.set(-16, 21.5, -2); lb.wallT.set(-16, cy(-16) + (r1 + 0.9) * Math.cos(a1 - 0.45), (r1 + 0.9) * Math.sin(a1 - 0.45)); lb.endo.set(4, -7.5, 17); lb.endoT.set(14, cy(14) + r0 * Math.cos(a0 + 0.45), r0 * Math.sin(a0 + 0.45));
    function cloud(m, n, off, tt, s) { const N = Math.min(m.userData.N, Math.ceil(n)); for (let k = 0; k < N; k++) { const j = 3 * (off + k), y = pos[j], z = pos[j + 1], u = fr(pos[j + 2] + tt * (1 - 0.75 * (y * y + z * z) / (r0 * r0))), x = (u - 0.5) * (L - 1.5);
      put(ctx, m, x, cy(x) + y + 0.35 * Math.sin(tt * 55 + k * 2.4), z + 0.35 * Math.cos(tt * 45 + k * 1.7), s * Math.min(1, u * 14, (1 - u) * 14) * (k === N - 1 ? clamp(n - (N - 1), 0, 1) : 1), tt * 30 + k, k * 1.3 + tt * 20); } }
    return Object.assign(sc, { st: { t: 0, ready: 1 },
      upd(ctx, S, dt, t) {
        const f = sc.st.t < 0.3 ? 1e3 : 2.5; sc.st.t += dt;
        e.na = ease(e.na, clamp(num(S.Na, 140) * KP, 0, 250), f, dt); e.cl = ease(e.cl, clamp(num(S.cl, 104) * KP, 0, 190), f, dt); e.hco3 = ease(e.hco3, clamp(num(S.hco3, 24) * KP, 0, 70), f, dt);
        e.an = ease(e.an, clamp(num(S.ag, 12) * KP, 0, 65), f, dt); e.co2 = ease(e.co2, clamp(num(S.CO2d, 1.2) * KP, 0, 8), f, dt); e.h = ease(e.h, clamp(num(S.H, 40) / 5, 0, 36), f, dt);
        e.hb = ease(e.hb, clamp(num(S.p && S.p.hb, 15), 3, 22), f, dt); e.k = ease(e.k, clamp((num(S.pH, 7.4) - 7.4) / 0.4, -1, 1), f, dt);
        // плазма: оттенък по pH (7,0 червеникав → 7,4 неутрален → 7,8 синкав)
        col.copy(cN).lerp(e.k < 0 ? cA : cB, Math.abs(e.k)); plM.color.copy(col).multiplyScalar(0.6); plM.userData.U.uA0.value = 0.14 + 0.42 * Math.abs(e.k); plM.userData.U.uA1.value = 0.5 + 0.4 * Math.abs(e.k);
        const tt = t * 0.016;
        cloud(im.na, e.na, OFF.na, tt, 1); cloud(im.cl, e.cl, OFF.cl, tt, 1); cloud(im.hco3, e.hco3, OFF.hco3, tt, 1); cloud(im.an, e.an, OFF.an, tt, 1); cloud(im.co2, e.co2, OFF.co2, tt, 1); cloud(im.h, e.h, OFF.h, tt, 1);
        // еритроцити: брой ∝ Hb
        const nr = clamp(23 * e.hb / 15, 0, NR), N = Math.ceil(nr);
        for (let k = 0; k < N; k++) { const j = 3 * k, y = rp[j], z = rp[j + 1], u = fr(rp[j + 2] + tt * 1.25 * (1 - 0.6 * (y * y + z * z) / (r0 * r0))), x = (u - 0.5) * (L - 8);
          put(ctx, rbc, x, cy(x) + y, z, Math.min(1, u * 9, (1 - u) * 9) * (k === N - 1 ? clamp(nr - (N - 1), 0, 1) : 1), 1.1 + 0.7 * hsh(k, 3) + 0.25 * Math.sin(t * 0.3 + k), k * 2.1 + t * 0.12);
          if (k === 0) { lb.rbcT.set(x, cy(x) + y, z); lb.rbc.set(x, cy(x) + y + 7.5, z + 5); } }
        flush(sc);
      },
      lab(ctx) { label(ctx, TT(TX.plasma), lb.pl); label(ctx, TT(TX.rbc), lb.rbc, lb.rbcT); label(ctx, TT(TX.wall), lb.wall, lb.wallT); label(ctx, TT(TX.endo), lb.endo, lb.endoT); }
    });
  }

  // ================= СЦЕНА 1: ЕРИТРОЦИТ В РАЗРЕЗ В ТЪКАНЕН КАПИЛЯР (етап 2) =================
  // Рамка: µm; еритроцитът (7,8 µm) е в началото, оста му е y, разрезът е равнината z = 0. Белтъците и дебелината на мембраната са увеличени ≈ 80×.
  function sRbc(ctx) {
    ctx.pk = 0.5; ctx.mk = 0.72;
    const T = ctx.T, sc = { g: new T.Group(), ims: [] }, g = sc.g, low = ctx.low, V = (x, y, z) => new T.Vector3(x, y, z), TH = 0.15, EK2 = 0.12;
    // ---- мембрана с дебелина: затворен профил (външен + вътрешен контур), завъртян на 180° зад разреза ----
    const n = low ? 30 : 46, out = [], inn = [];
    for (let i = 0; i <= n; i++) { const th = i / n * Math.PI, r = R0 * Math.sin(th); out.push(new T.Vector2(r, (Math.cos(th) >= 0 ? 1 : -1) * rbcH(r))); }
    for (let i = 0; i <= n; i++) { const a = out[Math.max(0, i - 1)], b = out[Math.min(n, i + 1)], tx = b.x - a.x, ty = b.y - a.y, l = Math.hypot(tx, ty) || 1; inn.push(new T.Vector2(Math.max(0, out[i].x + ty / l * TH), out[i].y - tx / l * TH)); }
    const memM = pMat(ctx, C.rbcM, { ns: 1.4, na: 0.4, bump: 0.35, ro: 0.5, cc: 0.45, sss: 0.35, side: T.DoubleSide, k: 0.4 });
    g.add(new T.Mesh(new T.LatheGeometry(out.concat(inn.slice().reverse()), low ? 24 : 40, Math.PI / 2, Math.PI), memM));
    const rimG = mergeG(T, [1, -1].map(s => [surf(T, n, 1, (u, v, o) => { const i = Math.round(u * n); o.set(s * (out[i].x + (inn[i].x - out[i].x) * v), out[i].y + (inn[i].y - out[i].y) * v, 0); })]));
    g.add(new T.Mesh(rimG, pMat(ctx, C.rbcM, { ns: 5, na: 0.4, bump: 0.5, ro: 0.6, cc: 0.2, side: T.DoubleSide, k: 0.5 })));
    { const sh = new T.Shape(); inn.forEach((p, i) => (i ? sh.lineTo(p.x, p.y) : sh.moveTo(p.x, p.y))); for (let i = n; i >= 0; i--) if (inn[i].x > 1e-3) sh.lineTo(-inn[i].x, inn[i].y);
      const cyt = new T.Mesh(new T.ShapeGeometry(sh), pMat(ctx, "#8a1a26", { ns: 1.2, na: 0.3, bump: 0, ro: 0.35, cc: 0.35, tr: 1, op: 0.3, dw: false, k: 0.34 })); cyt.position.z = -0.02; cyt.renderOrder = 6; g.add(cyt); }
    // ---- капиляр (половин тръба зад разреза) и тъканни клетки под него ----
    const cr0 = 4.45, cr1 = 5.05, CL = 60, cyc = x => 0.25 * Math.sin(x * 0.2), pg = pipeGeo(T, cr0, cr1, Math.PI, 2 * Math.PI, CL, cyc, low ? 20 : 32, low ? 30 : 56);
    const endM = pMat(ctx, C.endo, { ns: 0.7, na: 0.3, bump: 0.3, ro: 0.6, cc: 0.3, sss: 0.3, side: T.DoubleSide, k: 0.25 }); g.add(new T.Mesh(pg.wall, endM)); pg.lining.dispose(); pg.sheet.dispose();
    { const nu = new T.Mesh(lump(T, 1.0, 1.9, 0.4, 0.9, 6, 2), endM); nu.position.set(6.5, -cr0 + 0.1, -1.4); g.add(nu); }
    const tisM = pMat(ctx, C.tis, { ns: 0.6, na: 0.35, bump: 0.3, ro: 0.66, cc: 0.25, sss: 0.35, k: 0.3 }), nuM = pMat(ctx, C.nuc, { ns: 2.2, na: 0.45, bump: 0.5, ro: 0.8, cc: 0, env: 0.15, k: 0.24 });
    [[-6.6, -9.5, -2.2, 1.5, 3], [6.9, -10.0, -1.6, 1.42, 4]].forEach(([x, y, z, sx, sd]) => { const m = new T.Mesh(lump(T, 4.6, sx, 0.66, 1.05, sd, 3), tisM); m.position.set(x, y, z); g.add(m); const q = new T.Mesh(lump(T, 1.5, 1.2, 0.8, 1, sd + 9, 2), nuM); q.position.set(x + 0.8, y + 0.4, z + 3.6); g.add(q); });
    // ---- слотове: band 3 по мембраната (извънклетъчната страна навън), карбоанхидраза до него, Hb в цитоплазмата ----
    const inside = (x, y, z, m) => { const r = Math.hypot(x, z); return r < R0 - 0.5 - m && Math.abs(y) < rbcH(r) - TH - m; };
    const B3 = [[-2.6, 1], [2.5, 1], [-2.3, -1], [2.9, -1]].map(([x, s]) => { const hh = rbcH(x), dh = (rbcH(Math.abs(x) + 0.02) - rbcH(Math.abs(x) - 0.02)) / 0.04 * Math.sign(x), nn = V(-dh * s, s, 0).normalize(); return { p: V(x, s * hh, 0).addScaledVector(nn, -TH / 2), n: nn, q: new T.Quaternion().setFromUnitVectors(V(0, 1, 0), nn), s }; });
    const CA = B3.map((b, j) => b.p.clone().addScaledVector(b.n, -0.95).add(V(j & 1 ? 0.5 : -0.5, 0, -0.6)));
    const NH = 28, HB = [], R = RNG(17); { let guard = 0; while (HB.length < NH && guard++ < 40000) { const x = (R() * 2 - 1) * R0, y = (R() * 2 - 1) * 1.3, z = -0.45 - R() * 1.9; if (!inside(x, y, z, 0.4)) continue; const p = V(x, y, z); if (HB.some(q => q.distanceTo(p) < 0.82) || CA.some(q => q.distanceTo(p) < 0.7)) continue; HB.push(p); } }
    const F = { b3: protFam(ctx, g, "dim", C.ae1, B3.length, EK2), ca: protFam(ctx, g, "ca", C.ca, CA.length, EK2), hb: protFam(ctx, g, "hb", C.hb, NH, EK2) };
    B3.forEach((b, j) => fput(ctx, F.b3, j, b.p.x, b.p.y, b.p.z, 1, b.q)); fdone(F.b3);
    const caK = new Float32Array(CA.length).fill(1), hbT = CA.map(c => { let bi = 0, bd = 1e9; for (let k = 0; k < Math.min(10, HB.length); k++) { const d = HB[k].distanceTo(c); if (d < bd) { bd = d; bi = k; } } return bi; });
    // ---- пътища (от слотовете) ----
    const P = B3.map((b, j) => { const c = CA[j], hb = HB[hbT[j]] || c, o = b.n, dx = j % 2 ? 1 : -1;
      return { co2: mkPath(T, [V(c.x * 1.15, -6.6, -1.2), V(c.x * 1.1, -4.8, -0.8), V(c.x, -3.2, -0.4), V(c.x, -rbcH(c.x) - 0.05, -0.3), c], 30),
        h2o: mkPath(T, [V(c.x + 0.5 * dx, c.y - 0.25, -1.1), c], 6), hT: mkPath(T, [c, c.clone().lerp(hb, 0.5).add(V(0, 0.12, 0.1)), V(hb.x + 0.3, hb.y + 0.24, hb.z + 0.2)], 12),
        out: mkPath(T, [c, b.p.clone().addScaledVector(o, -0.5), b.p, b.p.clone().addScaledVector(o, 0.7), b.p.clone().addScaledVector(o, 1.4).add(V(1.2, 0, 0)), V(b.p.x + 5, b.s * 2.9, -0.6), V(b.p.x + 9, b.s * 3.2, -1)], 34),
        cl: mkPath(T, [V(b.p.x - 4.5, b.s * 3.1, -0.8), V(b.p.x - 1.6, b.s * (Math.abs(b.p.y) + 1.5), -0.3), b.p.clone().addScaledVector(o, 0.75), b.p, b.p.clone().addScaledVector(o, -0.55), V(c.x - 0.5 * dx, c.y * 0.45, -0.9)], 30) }; });
    const bg = [-8.5, -1.2, 5.6].map((x, k) => mkPath(T, [V(x, -7.4, 0.5), V(x + 0.4, -4.9, -0.6), V(x + 1.4, -3.4, -1.2), V(x + 4, -2.9 + 0.4 * k, -1.6), V(x + 8, -3.1, -1.4)], 24));
    const im = { co2: molMesh(ctx, sc, "co2", C.co2, 50, 0.34), h2o: molMesh(ctx, sc, "h2o", C.h2o, 10, 0.27), h: molMesh(ctx, sc, "h", C.h, 60, 0.3), hco3: molMesh(ctx, sc, "hco3", C.hco3, 30, 0.32), cl: molMesh(ctx, sc, "ion", C.cl, 36, 0.38) }, halo = haloMesh(ctx, sc, 8);
    const e = { pc: 40, hb: 15, occ: 0.38, hc: 24, cl: 104 }, xh = new Float32Array(NH), st = { t: 0, ready: 1, ph: 0 };
    const lb = { ca: V(-5.6, 1.95, 1), hb: V(5.2, 2.05, 1), b3: V(0.2, 3.35, 1), pl: V(-6.9, -2.3, 1), cap: V(6.9, -2.4, 1.5), capT: V(6.9, cyc(6.9) - cr0 - 0.3, -0.2), tis: V(-1.5, -5.7, 3.5) };
    return Object.assign(sc, { st,
      upd(ctx, S, dt, t) {
        const f = st.t < 0.3 ? 1e3 : 2.5; st.t += dt;
        e.pc = ease(e.pc, clamp(num(S.PaCO2, 40), 10, 100), f, dt); e.hb = ease(e.hb, clamp(num(S.p && S.p.hb, 15), 3, 20), f, dt); e.occ = ease(e.occ, clamp(0.38 * num(S.Hrel, 1), 0.06, 0.95), f, dt); e.hc = ease(e.hc, clamp(num(S.hco3, 24), 2, 50), f, dt); e.cl = ease(e.cl, clamp(num(S.cl, 104), 60, 130), f, dt);
        const kp = e.pc / 40; st.ph += dt * 0.085 * clamp(kp, 0.3, 2.4);
        // Hb: брой тетрамери ∝ Hb (2 на g/dL); свързани H⁺ ∝ Hrel
        const nh = clamp(1.4 * e.hb, 0, HB.length);
        for (let k = 0; k < NH; k++) { xh[k] = ease(xh[k], clamp(nh - k, 0, 1), 3 * (f > 100 ? 1e3 : 1), dt); const p = HB[k]; if (!p) continue; fset(ctx, F.hb, k, p.x, p.y, p.z, sm(xh[k]), 0, k * 1.9 + 0.08 * Math.sin(t * 0.6 + k)); if (xh[k] > 0.5) put(ctx, im.h, p.x + 0.3, p.y + 0.24, p.z + 0.2, clamp((e.occ - hsh(k, 5)) * 8 + 0.5, 0, 1) * xh[k], 0, 0); }
        fdone(F.hb);
        // цикъл на всяка карбоанхидраза: CO₂ + H₂O → H⁺ + HCO₃⁻ (1 : 1 : 1 : 1); HCO₃⁻ навън през band 3, Cl⁻ навътре (1 : 1)
        for (let j = 0; j < CA.length; j++) { const ph = fr(st.ph + j * 0.27), q = P[j], c = CA[j], rx = ph > 0.34 && ph < 0.42 ? 1 + 0.16 * Math.sin(Math.PI * (ph - 0.34) / 0.08) : 1;
          seg(ctx, im.co2, q.co2, ph, 0, 0.34, 1); seg(ctx, im.h2o, q.h2o, ph, 0.2, 0.34, 1); flash(ctx, halo, c, ph, 0.33, 0.44, 0.6);
          seg(ctx, im.h, q.hT, ph, 0.42, 0.62, 1); seg(ctx, im.hco3, q.out, ph, 0.42, 0.82, 1); seg(ctx, im.cl, q.cl, ph, 0.5, 0.9, 1);
          if (rx !== caK[j] || st.t < 0.5) { caK[j] = rx; fset(ctx, F.ca, j, c.x, c.y, c.z, rx, 0, j * 1.1); } }
        fdone(F.ca);
        // CO₂ от тъканта (поток ∝ PCO₂) и йони в плазмата
        for (let k = 0; k < bg.length; k++) run(ctx, im.co2, bg[k], clamp(3.2 * kp, 0, 9), t * 0.035 * clamp(kp, 0.4, 2), 1, 0.35, k + 11);
        const tt = t * 0.012; drift(ctx, im.cl, clamp(e.cl / 104 * 4, 0, 8), tt, -11.5, 11.5, 1.9, 3.7, -3, -0.4, 0.85, 3); drift(ctx, im.cl, clamp(e.cl / 104 * 3, 0, 6), tt, -11.5, 11.5, -3.8, -2.0, -3, -0.4, 0.85, 4);
        drift(ctx, im.hco3, clamp(e.hc / 24 * 2, 0, 5), tt, -11.5, 11.5, 1.9, 3.7, -3, -0.4, 1, 5); drift(ctx, im.hco3, clamp(e.hc / 24 * 2, 0, 5), tt, -11.5, 11.5, -3.8, -2.0, -3, -0.4, 1, 6);
        flush(sc);
      },
      lab(ctx) { label(ctx, TT(TX.ca2), lb.ca, CA[0]); label(ctx, TT(TX.hb), lb.hb, HB[hbT[1]] || HB[0]); label(ctx, TT(TX.b3), lb.b3, B3[1].p); label(ctx, TT(TX.plasma), lb.pl); label(ctx, TT(TX.cap), lb.cap, lb.capT); label(ctx, TT(TX.tis), lb.tis); }
    });
  }

  // ================= СЦЕНА 2: ХЕМОРЕЦЕПТОРИ И ДИШАНЕ (етап 3) =================
  // Рамка: cm, начало — стерналният ъгъл; +x = анатомично ляво, +y = нагоре, +z = напред. Без човешка фигура: само участващите органи, в реален мащаб и взаимно разположение; каротидното телце е увеличено ≈ 3×.
  const BODY_M = [0, 0.545, 0.108];
  function cutBelow(geo, y0) {   // равен срез: маха триъгълниците изцяло под y0 и изравнява пресечените до y0 (еднократно, при зареждане)
    const P = geo.attributes.position, I = geo.index, n = I ? I.count : P.count, keep = [];
    for (let i = 0; i < n; i += 3) { const a = I ? I.getX(i) : i, b = I ? I.getX(i + 1) : i + 1, c = I ? I.getX(i + 2) : i + 2; if (P.getY(a) > y0 || P.getY(b) > y0 || P.getY(c) > y0) keep.push(a, b, c); }
    for (let i = 0; i < P.count; i++) if (P.getY(i) < y0) P.setY(i, y0);
    geo.setIndex(keep); P.needsUpdate = true; return geo;
  }
  function sResp(ctx) {
    ctx.pk = 0.26; ctx.mk = 0.5;
    const T = ctx.T, sc = { g: new T.Group(), ims: [] }, g = sc.g, low = ctx.low, V = (x, y, z) => new T.Vector3(x, y, z), st = { t: 0, ready: 0, ph: 0, ex: 0, hr: 1, va: 1, e: 0 }, KW = SCL[2];
    const bm = new T.Matrix4().makeScale(100, 100, 100).multiply(new T.Matrix4().makeTranslation(-BODY_M[0], -BODY_M[1], -BODY_M[2]));
    const need = { brain: 0, lungs: 0, bp: 0 }, done = k => { need[k] = 1; if (Object.values(need).every(Boolean)) st.ready = 1; }, warn = (w, e) => { if (!ctx.dead) console.warn("acidbase-3d: " + w, e && e.message); };
    const hasMK = typeof MK !== "undefined" && MK.loadMesh;
    // ---- органи (ORG, CC BY) ----
    const oOpt = ctx.real ? {} : { clearcoat: 0, env: 0.3 }, MED = V(0, 23.2, -11.6), U = { uMc: { value: MED.clone().multiplyScalar(KW) }, uGc: { value: lin(T, C.chemo) }, uGl: { value: 0 }, uMr: { value: 1.15 * KW } };
    const org = (id, size, pos, key, mo, then) => (window.ORG && ORG.load ? ORG.load(id, Object.assign({}, mo, oOpt)) : Promise.reject(new Error("no ORG"))).then(o => { if (ctx.dead) { o.userData.dispose(); return; } (ctx.orgD = ctx.orgD || []).push(o.userData.dispose);
      const h = new T.Group(); ORG.fit(o, size); h.add(o); h.position.copy(pos); g.add(h); if (then) then(h, o); }).catch(e => warn(id, e)).then(() => done(key));
    org("brain", 16.6, V(0, 28.9, -10.3), "brain", { roughness: 0.8, clearcoat: 0.35, variation: 0.22 }, (h, o) => {
      // вентралната повърхност на продълговатия мозък — от върховете на модела (най-ниската част на ствола, най-предните ѝ точки)
      g.updateMatrixWorld(true); const iv = new T.Matrix4().copy(g.matrixWorld).invert(), mm = new T.Matrix4(), v = new T.Vector3(), Q = []; let yb = 1e9;
      o.traverse(m => { if (!m.isMesh) return; mm.multiplyMatrices(iv, m.matrixWorld); const a = m.geometry.attributes.position, stp = Math.max(1, Math.floor(a.count / 30000)); for (let i = 0; i < a.count; i += stp) { v.fromBufferAttribute(a, i).applyMatrix4(mm); if (Math.abs(v.x) < 1.6) { Q.push(v.x, v.y, v.z); if (v.y < yb) yb = v.y; } } });
      let zf = -1e9, n = 0; for (let i = 0; i < Q.length; i += 3) { const hh = Q[i + 1] - yb; if (hh > 1.0 && hh < 2.4 && Q[i + 2] > zf) zf = Q[i + 2]; }
      if (zf > -1e8) { let sy = 0, sz = 0; for (let i = 0; i < Q.length; i += 3) { const hh = Q[i + 1] - yb; if (hh > 1.0 && hh < 2.4 && Q[i + 2] > zf - 0.5) { sy += Q[i + 1]; sz += Q[i + 2]; n++; } } if (n > 3) { MED.set(0, sy / n, sz / n - 0.1); U.uMc.value.copy(MED).multiplyScalar(KW); lay(); } }
      o.traverse(m => { if (m.isMesh) patch(m.material, "abMed", sh => { Object.assign(sh.uniforms, U);
        sh.vertexShader = sh.vertexShader.replace("#include <common>", "#include <common>\nvarying vec3 vWm;").replace("#include <project_vertex>", "#include <project_vertex>\nvWm=(modelMatrix*vec4(transformed,1.)).xyz;");
        sh.fragmentShader = sh.fragmentShader.replace("#include <common>", "#include <common>\nvarying vec3 vWm;uniform vec3 uMc,uGc;uniform float uGl,uMr;").replace("#include <emissivemap_fragment>", "#include <emissivemap_fragment>\n{vec3 d=(vWm-uMc)/(uMr*vec3(1.,1.5,.9));totalEmissiveRadiance+=uGc*uGl*(1.-smoothstep(.3,1.,length(d)));}"); }); });
    });
    let lungH = null; const TRT = V(0, 9, -7.6), TRA = [];   // отворът на трахеята и оста ѝ (уточняват се от модела на белите дробове)
    org("lungs", 26, V(0, -3.6, -9.6), "lungs", { tint: [0.74, 0.5, 0.53], roughness: 0.8, clearcoat: 0.32, env: 0.5, variation: 0.3, dark: 0.6, scale: 5 }, (h, o) => { lungH = h;
      // трахеята е отрязана над белите дробове: най-високите върхове около средната линия са отворът ѝ → оттам излиза издишаният CO₂
      g.updateMatrixWorld(true); const iv = new T.Matrix4().copy(g.matrixWorld).invert(), mm = new T.Matrix4(), v = new T.Vector3(), Q = []; let yt = -1e9;
      o.traverse(m => { if (!m.isMesh) return; mm.multiplyMatrices(iv, m.matrixWorld); const a = m.geometry.attributes.position, stp = Math.max(1, Math.floor(a.count / 40000)); for (let i = 0; i < a.count; i += stp) { v.fromBufferAttribute(a, i).applyMatrix4(mm); if (Math.abs(v.x) < 2.2) { Q.push(v.x, v.y, v.z); if (v.y > yt) yt = v.y; } } });
      const sl = d => { let sx = 0, sz = 0, n = 0, x0 = 1e9, x1 = -1e9; for (let i = 0; i < Q.length; i += 3) if (Math.abs(Q[i + 1] - (yt - d)) < 0.5) { sx += Q[i]; sz += Q[i + 2]; n++; x0 = Math.min(x0, Q[i]); x1 = Math.max(x1, Q[i]); } return n > 3 && x1 - x0 < 3.4 ? V(sx / n, yt - d, sz / n) : null; };
      const top = sl(0.4); if (!top) return; TRT.copy(top); TRT.y = yt; TRA.length = 0; [5, 3, 1.4].forEach(d => { const q = sl(d); if (q) TRA.push(q); }); layC(); });
    // ---- аорта и диафрагма (BodyParts3D; процедурен материал) ----
    const artM = pMat(ctx, C.art, { ns: 1.3, na: 0.35, bump: 0.35, ro: 0.5, cc: 0.45, sss: 0.2 }), diaM = pMat(ctx, C.dia, { ns: 0.8, na: 0.35, bump: 0.3, ro: 0.6, cc: 0.3, sss: 0.2, tr: 1, op: 0.62, dw: true, k: 0.2 });
    let dia = null;
    if (hasMK) Promise.all(["m/bp_aorta.txt", "m/bp_diaph.txt"].map(u => MK.loadMesh(T, u).catch(() => null))).then(([ga, gd]) => { if (ctx.dead) return;
      if (ga) { const q = cutBelow(ga.clone().applyMatrix4(bm), -20.5); q.computeVertexNormals(); g.add(new T.Mesh(q, artM)); }   // аортата: дъгата и гръдната част (зад диафрагмата е отрязана)
      if (gd) { const q = gd.clone().applyMatrix4(bm); q.computeVertexNormals(); q.computeBoundingBox(); q.translate(0, -2.2, -0.8); cutBelow(q, -22.5); q.computeVertexNormals(); dia = new T.Mesh(q, diaM); dia.userData.y1 = q.boundingBox.max.y - 2.2; g.add(dia); } }).catch(e => warn("BodyParts3D", e)).then(() => done("bp")); else done("bp");
    // ---- каротидни артерии, каротидни телца, нерви (процедурни) ----
    const BIF = s => V(3.3 * s, 12.6, -8.4), CBP = s => BIF(s).add(V(-0.3 * s, 0.5, -0.6)), cbM = pMat(ctx, "#a86a72", { ns: 3, na: 0.4, bump: 0.4, ro: 0.55, cc: 0.4, sss: 0.3, em: C.chemo, ei: 0, k: 0.4 }), nvM = pMat(ctx, C.nerve, { ns: 4, na: 0.2, bump: 0.1, ro: 0.6, cc: 0.2, k: 0.5 });
    const aff = [], eff = [], nv = new T.Group(); g.add(nv);
    [1, -1].forEach(s => { const b = BIF(s);
      g.add(tube(ctx, [s > 0 ? V(2.0, 2.6, -10.6) : V(-1.1, 3.2, -9.6), V(2.7 * s, 8, -8.7), b], 0.36, null, { mat: artM, seg: 20 }));
      g.add(tube(ctx, [b, V(3.5 * s, 15.5, -9.5), V(3.0 * s, 19.3, -10.5), V(2.3 * s, 22, -10.1)], 0.27, null, { mat: artM, seg: 20 }), tube(ctx, [b, V(3.95 * s, 15, -7.3), V(4.5 * s, 18.3, -6.4)], 0.23, null, { mat: artM, seg: 14 }));
      const cb = new T.Mesh(lump(T, 0.62, 0.85, 1.15, 0.85, 3, 2), cbM); cb.position.copy(CBP(s)); g.add(cb); });
    if (!(typeof MK !== "undefined" && MK.loadMesh)) g.add(tube(ctx, [V(1.2, -3, -8.5), V(1.6, 2.6, -10.5), V(2.3, -2, -14.2)], 1.2, null, { mat: artM, seg: 24 }));
    function lay() {   // нервите зависят от положението на продълговатия мозък → строят се след мозъка (или веднага с приблизителна точка)
      while (nv.children.length) { const c = nv.children.pop(); c.geometry.dispose(); } aff.length = 0; eff.length = 0;
      [1, -1].forEach(s => { const c = CBP(s), pa = [c, V(2.9 * s, 16, -10.6), V(1.9 * s, MED.y - 2.6, MED.z - 0.9), V(0.9 * s, MED.y - 0.3, MED.z - 0.7)];
        const pe = [V(0.5 * s, MED.y - 0.8, MED.z - 1.0), V(0.6 * s, 17, MED.z - 1.6), V(1.2 * s, 12.6, -12.2), V(2.4 * s, 8, -10.2), V(s > 0 ? 4.9 : -3.6, 0, -8.6), V(s > 0 ? 5.6 : -4.4, -8.5, -7.6), V(5.2 * s, -14.6, -7.6)];
        nv.add(tube(ctx, pa, 0.09, null, { mat: nvM, seg: 20 }), tube(ctx, pe, 0.1, null, { mat: nvM, seg: 40 })); aff.push(mkPath(T, pa, 30)); eff.push(mkPath(T, pe, 60)); });
      lb.medT.copy(MED); lb.med.copy(MED).add(V(17.5, -1.2, 2));
    }
    // ---- CO₂: хилус → главен бронх → трахея → отвора на трахеята → разсейва се нагоре (без глава: пътят свършва над отрязаната трахея) ----
    const co2P = [null, null];
    function layC() { [1, -1].forEach((s, k) => { const up = TRA.length ? TRA : [V(0, 3.5, -9.4)], lo = up[0].y > 1.5 ? [V(4.6 * s, -3.8, -10), V(1.2 * s, -0.6, -10.3)] : [V(4.6 * s, up[0].y - 4, -10), V(1.2 * s, up[0].y - 1.6, up[0].z)];
      co2P[k] = mkPath(T, lo.concat(up, [TRT.clone(), TRT.clone().add(V(0.4 * s, 2.6, 0.5)), TRT.clone().add(V(1.5 * s, 5.6, 1.4)), TRT.clone().add(V(3.2 * s, 8.6, 2.6))]), 60); });
      lb.co2T.copy(TRT).add(V(0, 4.2, 0.9)); lb.co2.copy(TRT).add(V(-10.5, 5.5, 2)); }
    const imC = molMesh(ctx, sc, "co2", C.co2, 60, 0.75, { k: 1.2 }), imI = mInst(ctx, sc, new T.SphereGeometry(0.2, 8, 6), new T.MeshBasicMaterial({ color: lin(T, C.imp), toneMapped: false }), 60);
    const lb = { med: V(17.5, 22, -9.6), medT: MED.clone(), cb: V(12.5, 14.5, -3), cbT: CBP(1), n9: V(-11, 19.5, -6), n9T: V(-2.6, 17.2, -10.9), lung: V(20, -2, -4), lungT: V(10.5, -3.5, -8), dia: V(17, -18, -2), diaT: V(7, -14.2, -6), co2: V(-10.5, 14.5, -5.6), co2T: V(0, 13.2, -6.7) };
    lay(); layC();
    return Object.assign(sc, { st, U,
      upd(ctx, S, dt, t) {
        const f = st.t < 0.3 ? 1e3 : 1.6; st.t += dt;
        st.hr = ease(st.hr, clamp(num(S.Hrel, 1), 0.2, 4), f, dt); st.va = ease(st.va, clamp(num(S.VArel, 1), 0.35, 3), f, dt);
        // дишане: честота и дълбочина ∝ VArel (норма ≈ 13/min, забавено)
        const fq = 0.2 * clamp(Math.pow(st.va, 0.6), 0.5, 2.2), d0 = st.ph; st.ph += dt * fq; const w = 0.5 - 0.5 * Math.cos(6.2832 * st.ph), exp = fr(st.ph) > 0.5, amp = 0.045 * clamp(Math.pow(st.va, 0.7), 0.4, 2.4), e = st.e = amp * w;
        if (lungH) { lungH.scale.set(1 + e, 1 + 0.8 * e, 1 + 1.25 * e); lungH.position.y = -3.6 - 13 * 0.8 * e; }
        if (dia) { const sy = 1 - 2.2 * e; dia.scale.y = sy; dia.position.y = dia.userData.y1 * (1 - sy) - 26 * 0.8 * e * 0.55; }   // куполът се сплесква и слиза при вдишване
        // хеморецептори: светене ∝ Hrel (базална активност при норма)
        const gl = clamp(0.4 * st.hr, 0, 1.5) * (0.88 + 0.12 * Math.sin(t * 2.4)); U.uGl.value = gl * 3.4; cbM.emissiveIntensity = gl * 1.3;
        // импулси: аферентни (n. IX) ∝ Hrel, еферентни (n. phrenicus) ∝ VArel
        for (let k = 0; k < aff.length; k++) { run(ctx, imI, aff[k], clamp(2.2 * st.hr, 0, 8), t * 0.22, 1, 0, k + 1); run(ctx, imI, eff[k], clamp(3.5 * st.va, 0, 12), t * 0.16, 1, 0, k + 5); }
        // издишан CO₂: движи се при издишване, брой ∝ VArel
        st.ex += dt * fq * (exp ? 1.5 : 0.12) * 0.5; for (let k = 0; k < 2; k++) run(ctx, imC, co2P[k], clamp(9 * st.va, 0, 28), st.ex, 1, 0.45, k + 21);
        flush(sc);
      },
      lab(ctx) { label(ctx, TT(TX.med), lb.med, lb.medT); label(ctx, TT(TX.cb), lb.cb, lb.cbT); label(ctx, TT(TX.lungs), lb.lung, lb.lungT); label(ctx, TT(TX.dia), lb.dia, lb.diaT); label(ctx, TT(TX.co2x), lb.co2, lb.co2T); label(ctx, TT(TX.n9), lb.n9, lb.n9T); }
    });
  }

  // ================= СЦЕНА 3: КЛЕТКИ НА НЕФРОНА (етапи 4–7) =================
  // Рамка: µm; луменът е горе (апикалната мембрана y ≈ +4,5), кръвта е долу. Белтъците са увеличени ≈ 160× (nm → µm), извънклетъчната страна сочи извън клетката.
  // Подредби: 0 проксимален тубул (три клетки с четкова граница) · 1 събирателен канал: главна | интеркаларна A | главна · 2 проксимален тубул ∥ събирателен канал · 3 главна | интеркаларна B | главна
  const LAY = [
    [["px", -10.3, 10.4, 0.34], ["px", 0, 10.2, 0.5], ["px", 10.2, 10.2, 0.3]],
    [["pc", -9.6, 10.6, 0.45], ["A", 0, 8.6, 1.0], ["pc", 9.6, 10.6, 0.55]],
    [["px", -15.2, 8.6, 0.3], ["px", -6.6, 8.6, 0.42], ["A", 4.4, 8.6, 0.95], ["pc", 13.2, 9.0, 0.5]],
    [["pc", -9.6, 10.6, 0.5], ["B", 0, 8.6, 0.8], ["pc", 9.6, 10.6, 0.42]]
  ];
  function sEpi(ctx) {
    ctx.pk = 0.5; ctx.mk = 0.6;
    const T = ctx.T, sc = { g: new T.Group(), ims: [] }, g = sc.g, low = ctx.low, V = (x, y, z) => new T.Vector3(x, y, z), yA = 4.5, yB = -4.5, yC = -10.4, P = (...p) => mkPath(T, p, 24);
    const st = { t: 0, ready: 1, ph: 0, cur: -1, cL: lin(T, C.uLo), cAc: lin(T, C.uAc), cAl: lin(T, C.uAl) };
    // ---- общи материали ----
    const cM = hex => pMat(ctx, hex, { ns: 0.9, na: 0.36, bump: 0.28, ro: 0.7, cc: 0.2, sss: 0.4, edge: 0.3, k: 0.44 }), backM = { px: cM(C.cell), pc: cM(C.cellP), A: cM(C.cellI), B: cM(C.cellI) };
    const cytM = pMat(ctx, C.cyt, { ns: 0.8, na: 0.3, bump: 0.25, ro: 0.5, cc: 0.1, sss: 0.3, fres: [0.05, 0.42], env: 0.15 }), cytD = pMat(ctx, "#b77a92", { ns: 0.8, na: 0.3, bump: 0.25, ro: 0.5, cc: 0.1, sss: 0.3, fres: [0.1, 0.5], env: 0.15 });
    const memM = pMat(ctx, C.mem, { ns: 5, na: 0.5, bump: 0.7, ro: 0.6, cc: 0.2, sss: 0.3, tr: 1, op: 0.9, dw: true, k: 0.4 }), mvM = pMat(ctx, C.mem, { ns: 6, na: 0.45, bump: 0.3, ro: 0.65, cc: 0.15, sss: 0.35, k: 0.38 });
    const nuM = pMat(ctx, C.nuc, { ns: 2.2, na: 0.6, bump: 0.6, ro: 0.88, cc: 0, env: 0.12, sss: 0.3, k: 0.3 }), mitoM = pMat(ctx, C.mito, { ns: 3.5, na: 0.5, bump: 0.6, ro: 0.7, cc: 0.1, sss: 0.25, k: 0.34 });
    const bmM = pMat(ctx, C.bm, { ns: 2, na: 0.3, bump: 0.3, ro: 0.6, cc: 0.2, tr: 1, op: 0.75, dw: true }), lumM = pMat(ctx, C.uLo, { ns: 0.2, na: 0.12, bump: 0, ro: 0.3, cc: 0.1, fres: [0.1, 0.42], env: 0.2 });
    const vesM = pMat(ctx, C.mem, { ns: 3, na: 0.3, bump: 0.4, ro: 0.5, cc: 0.4, tr: 1, op: 0.7, dw: true });
    const mvG = mergeG(T, [[new T.CylinderGeometry(0.085, 0.105, 1.9, 7, 1), M4(T, 0, 0.95, 0)], [new T.SphereGeometry(0.088, 8, 6), M4(T, 0, 1.9, 0)]]), mitG = lump(T, 0.42, 2.3, 1, 1, 8, 1), nuG = new T.SphereGeometry(1.9, low ? 18 : 28, low ? 12 : 18).scale(1.12, 0.92, 1);
    // ---- капиляр под клетките ----
    const capP = [V(-52, yC - 2.2, -1), V(-26, yC - 0.6, 0), V(-13, yC, 0.4), V(0, yC + 0.2, 0), V(13, yC, -0.4), V(26, yC - 0.6, 0), V(52, yC - 2.2, -1)], cap = capillary(ctx, g, sc, capP, 2.3, 26);   // краищата на капиляра са извън кадъра
    // ---- белтъци и частици (общи за подредбите) ----
    const F = { nhe: protFam(ctx, g, "dim", C.nhe, 9), nbc: protFam(ctx, g, "dim", C.nbc, 3), ae1: protFam(ctx, g, "dim", C.ae1, 2), pds: protFam(ctx, g, "dim", C.pds, 3), ca: protFam(ctx, g, "ca", C.ca, 6), nka: protFam(ctx, g, "nka", C.nka, 3),
      hk: protFam(ctx, g, "hk", C.hk, 1), vat: protFam(ctx, g, "vat", C.vat, 5), rh: protFam(ctx, g, "rh", C.rh, 2), gls: protFam(ctx, g, "gls", C.gls, 1, 0.2) }, FK = Object.keys(F);
    const k1 = low ? 0.7 : 1, im = { h: molMesh(ctx, sc, "h", C.h, 60, 0.42), hco3: molMesh(ctx, sc, "hco3", C.hco3, 70, 0.4), co2: molMesh(ctx, sc, "co2", C.co2, 24, 0.4), h2o: molMesh(ctx, sc, "h2o", C.h2o, 24, 0.36), na: molMesh(ctx, sc, "ion", C.na, 80, 0.5),
      k: molMesh(ctx, sc, "ion", C.k, 24, 0.55), cl: molMesh(ctx, sc, "ion", C.cl, 40, 0.6), hpo4: molMesh(ctx, sc, "hpo4", C.hpo4, 30, 0.44), nh: molMesh(ctx, sc, "nh", C.nh, 30, 0.46), gln: molMesh(ctx, sc, "gln", C.gln, 20, 0.36) }, halo = haloMesh(ctx, sc, 10);
    const NVS = 4, ves = new T.InstancedMesh(new T.SphereGeometry(1.1, low ? 12 : 18, low ? 8 : 12), vesM, NVS); ves.frustumCulled = false; ves.instanceMatrix.setUsage(T.DynamicDrawUsage); ves.count = 0; g.add(ves);

    // ---- подредба: клетки с неравни граници и различна височина, органели, четкова граница, лумен, базална мембрана ----
    function mkLay(cols) {
      const q = new T.Group(), cOf = x => { let b = 0, bd = 1e9; cols.forEach((c, i) => { const d = Math.abs(x - c[1]) - c[2] / 2; if (d < bd) { bd = d; b = i; } }); return b; };
      const dome = (xl, c) => c[3] * Math.cos(clamp(xl / (c[2] / 2), -1, 1) * Math.PI / 2), ay = x => { const c = cols[cOf(x)]; return yA + dome(x - c[1], c); };
      const domed = (geo, y0, c, wav) => { const p = geo.attributes.position, w = c[2]; for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i); if (y > y0) p.setY(i, y + dome(x, c)); if (wav) { const bx = c[1] + (x > 0 ? w / 2 : -w / 2); p.setX(i, x + 0.2 * Math.sin(y * 1.15 + bx * 2.3) * sm((Math.abs(x) - w * 0.3) / (w * 0.2))); } } geo.translate(c[1], 0, 0); geo.computeVertexNormals(); return geo; };
      const mv = [], mt = [], R = RNG(cols.length * 7 + Math.round(cols[0][1] * 10 + 400)), E = new T.Euler(), Q = new T.Quaternion(), M = new T.Matrix4();
      const inst = (L, x, y, z, rx, ry, rz, sx, sy, sz) => { M.compose(V(x, y, z), Q.setFromEuler(E.set(rx, ry, rz)), V(sx, sy, sz)); L.push(M.clone()); };
      cols.forEach((c, ci) => { const ty = c[0], cx = c[1], w = c[2], dark = ty === "A" || ty === "B";
        q.add(new T.Mesh(domed(rbox(T, w - 0.1, yA - yB, 4.0, 0.5, 14, 12, 6).translate(0, 0, -2.25), 0.5, c, 1), backM[ty]));
        const fr0 = new T.Mesh(domed(rbox(T, w - 0.1, yA - yB, 4.3, 0.5, 14, 12, 6).translate(0, 0, 2.05), 0.5, c, 1), dark ? cytD : cytM); fr0.renderOrder = 6; q.add(fr0);
        const mA = new T.Mesh(domed(rbox(T, w + 0.1, 0.5, 8.5, 0.2, 14, 2, 8).translate(0, 0, -0.1), -9, c, 0), memM); mA.position.y = yA; const mB = new T.Mesh(rbox(T, w + 0.1, 0.5, 8.5, 0.2, 14, 2, 8).translate(cx, 0, -0.1), memM); mB.position.y = yB; q.add(mA, mB);
        // ядро
        const np = ty === "px" ? V(cx + 0.7 * (ci & 1 ? -1 : 1), -1.5 - 0.3 * R(), 1.4) : dark ? V(cx - 2.4, -1.6, 0.6) : V(cx + 0.5 * (R() - 0.5), -0.5 - 0.6 * R(), 1.5), nk = 0.86 + 0.24 * R(), nu = new T.Mesh(nuG, nuM); nu.position.copy(np); nu.scale.set(nk * (0.9 + 0.25 * R()), nk * (ty === "px" ? 1 : 0.88), nk); nu.rotation.set(R() * 3, R() * 3, R()); q.add(nu);
        // митохондрии: проксимални — базални и отвесни; интеркаларни — много, из цялата клетка; главни — малко
        const nm = ty === "px" ? 9 : dark ? 13 : 4;
        for (let k = 0; k < nm; k++) { let x, y, z, rz, s = 0.85 + 0.4 * R();
          if (ty === "px") { x = cx + ((k + 0.5) / nm - 0.5) * (w - 1.6); y = -2.5 + 0.9 * R(); z = -0.2 + 3 * R(); rz = Math.PI / 2 + 0.3 * (R() - 0.5); }
          else { x = cx + (R() - 0.5) * (w - 2); y = dark ? (ty === "A" ? -3.2 + 5.6 * R() : -3.4 + 5 * R()) : -3 + 5 * R(); z = -0.4 + 3 * R(); rz = R() * 3; }
          if (Math.hypot(x - np.x, y - np.y) < 2.3 && Math.abs(z - np.z) < 1.8) z = np.z - 2.2;
          inst(mt, x, y, z, 0, R() * 0.6, rz, s, s, s); }
        // апикална повърхност: четкова граница (px), микрогънки (A), къси микровили (pc, B)
        if (ty === "px") { const d = low ? 0.64 : 0.45; for (let x = cx - w / 2 + 0.3; x < cx + w / 2 - 0.25; x += d) for (let z = -4.05; z < 2.75; z += d) { const xx = x + d * 0.4 * (R() - 0.5), zz = z + d * 0.4 * (R() - 0.5); inst(mv, xx, ay(xx) + 0.18, zz, 0.3 * (R() - 0.5), 0, 0.3 * (R() - 0.5), 1, 0.7 + 0.42 * R(), 1); } }
        else { const nn = ty === "A" ? (low ? 30 : 46) : ty === "B" ? 16 : 24; for (let k = 0; k < nn; k++) { const xx = cx + (R() - 0.5) * (w - 0.9), zz = -4 + 6.7 * R(); if (ty === "A") inst(mv, xx, ay(xx) + 0.15, zz, 0, R() * 3, 0.3 * (R() - 0.5), 2.2 + 1.5 * R(), 0.3 + 0.12 * R(), 1.3); else inst(mv, xx, ay(xx) + 0.18, zz, 0.3 * (R() - 0.5), 0, 0.3 * (R() - 0.5), 1, 0.2 + 0.14 * R(), 1); }
          if (ty === "pc") { const x0 = cx + 0.9 * (R() - 0.5), cp = [V(x0, ay(x0) + 0.1, 0.6), V(x0 + 0.15, ay(x0) + 1.3, 0.7), V(x0 + 0.5, ay(x0) + 2.4, 0.9), V(x0 + 1.0, ay(x0) + 3.3, 1.0)]; q.add(tube(ctx, cp, 0.07, null, { mat: mvM, seg: 14 })); } }   // първична ресничка на главната клетка
      });
      const add = (geo, mat, L) => { if (!L.length) return; const m = new T.InstancedMesh(geo, mat, L.length); L.forEach((x, i) => m.setMatrixAt(i, x)); m.frustumCulled = false; q.add(m); };
      add(mvG, mvM, mv); add(mitG, mitoM, mt);
      // лумен и базална мембрана — по един блок за всяка непрекъсната група клетки
      const grp = []; cols.forEach(c => { const a = c[1] - c[2] / 2, b = c[1] + c[2] / 2, l = grp[grp.length - 1]; if (l && Math.abs(l[1] - a) < 0.5) l[1] = b; else grp.push([a, b]); });
      grp.forEach(([a, b]) => { const lum = new T.Mesh(rbox(T, b - a + 0.4, 4.3, 8.3, 1.6, 16, 8, 8), lumM); lum.position.set((a + b) / 2, yA + 2.75, 0); lum.renderOrder = 7; const bm = new T.Mesh(rbox(T, b - a + 0.6, 0.5, 8.8, 0.2, 12, 2, 6), bmM); bm.position.set((a + b) / 2, yB - 0.62, 0); q.add(lum, bm); });
      g.add(q); return { q, cols, ay, grp };
    }
    const nkaCyc = (q, ph, i) => { const up = yB + 2.6, dn = yB - 2.1;   // помпата: 3 Na⁺ навън, после 2 K⁺ навътре
      if (ph < 0.5) { const w = sm(ph / 0.5); for (let j = 0; j < 3; j++) put(ctx, im.na, q.x + (j - 1) * 0.55, up + (dn - up) * w, q.z + 0.5 + 0.2 * (j - 1), Math.min(1, w * 8, (1 - w) * 8) * 1.1, 0, 0); }
      else { const w = sm((ph - 0.5) / 0.5); for (let j = 0; j < 2; j++) put(ctx, im.k, q.x + (j - 0.5) * 0.6, dn + (up - dn) * w, q.z + 0.5, Math.min(1, w * 8, (1 - w) * 8) * 1.1, 0, 0); } };
    const lumBg = (m, n, tt, Lq, a, b, seed, s) => drift(ctx, m, n, tt, a + 0.8, b - 0.8, yA + 2.6, yA + 4.4, -3.2, 3.2, s || 1, seed);
    const tint = (c, k) => { lumM.color.copy(st.cL).lerp(c, k).multiplyScalar(1.6 * 0.5); lumM.userData.U.uA0.value = 0.1 + 0.32 * k; };

    // ---- режим 0: проксимална клетка — NHE3, CA IV, CA II, NBCe1, Na⁺/K⁺-ATP-аза ----
    function modeP(Lq) {
      const ay = Lq.ay, cells = Lq.cols.map(([ty, cx, w]) => { const k = w / 10.2, nhe = [-3.3, 0, 3.3].map((d, j) => V(cx + d * k, ay(cx + d * k), [3.5, 3.85, 3.45][j])), x4 = cx + 1.65 * k, ca4 = V(x4, ay(x4) + 1.15, 3.7), ca2 = V(cx - 1.3, 1.3, 2.7), nbc = V(cx - 2.3, yB, 3.1), nka = V(cx + 2.7, yB, 2.4);
        return { nhe, ca4, ca2, nbc, nka, j: nhe.map((p, j) => { const o = (j - 1) * 0.34; return {
          naIn: P(V(p.x, yA + 4.0, p.z), V(p.x, yA + 1.6, p.z), p, V(p.x * 0.5 + nka.x * 0.5, 1.0, p.z * 0.8), V(nka.x + (j - 1) * 0.5, yB + 2.6, nka.z + 0.4)),
          hOut: P(V(p.x, yA - 1.7, p.z), p, V(p.x, ay(p.x) + 1.4, p.z), V(ca4.x + o * 0.6, ca4.y + 0.55, ca4.z)), hcoL: P(V(ca4.x - 6.5 - j, yA + 3.9, 1.2 + j), V(ca4.x - 2.5, yA + 3.1, 3), V(ca4.x - o * 0.6, ca4.y + 0.5, ca4.z + 0.2)),
          co2In: P(V(ca4.x + o * 0.5, ca4.y, ca4.z), V(ca4.x - 0.5 + o * 0.4, ay(ca4.x) - 0.3, 3.3), V(ca2.x + 0.8, 3.0, 2.9), V(ca2.x + o * 0.5, ca2.y + 0.3, ca2.z)), h2oOut: P(ca4, V(ca4.x + 1.5, yA + 3.4, 2.6), V(ca4.x + 5 + j, yA + 4.1, 1.5)),
          hcoB: P(ca2, V(nbc.x + 0.6, -1.6, nbc.z), V(nbc.x + o * 1.3, yB + 2.3, nbc.z)), hBack: P(ca2, V((ca2.x + p.x) / 2, 2.6, 3.0), V(p.x, yA - 1.7, p.z)) }; }),
          nbcOut: P(V(nbc.x, yB + 2.3, nbc.z), nbc, V(nbc.x, yB - 2.3, nbc.z), V(nbc.x + 1, yC + 2.5, 0.6), V(nbc.x + 3, yC + 0.7, 0)), naNbc: P(V(nka.x - 1.4, yB + 2.7, nka.z), V(nbc.x + 0.3, yB + 2.9, nbc.z + 0.3)),
          naOut: P(V(nka.x, yB - 2.1, nka.z), V(nka.x + 0.5, yC + 2.6, nka.z * 0.3), V(nka.x + 1.8, yC + 0.8, 0)), kIn: P(V(nka.x - 2.2, yC + 0.8, 0), V(nka.x - 0.8, yC + 2.6, nka.z * 0.3), V(nka.x, yB - 2.1, nka.z)) }; });
      const c1 = cells[1], lb = { lum: V(-12.5, yA + 6.3, 3), bb: V(c1.nhe[0].x - 5.6, yA + 3.4, 4.4), bbT: V(c1.nhe[0].x - 2.2, yA + 1.6, 2.6), nhe: V(c1.nhe[1].x - 1.6, yA + 6.3, 4.4), ca: V(c1.ca4.x + 4.6, yA + 5.6, 4.4), nbc: V(c1.nbc.x - 2.4, yB - 3.2, 4.4), nka: V(c1.nka.x + 3.0, yB - 3.3, 4.4) };
      const e = { hc: 24, ren: 0 };
      return { cells,
        place() { let a = 0, b = 0; cells.forEach((c, ci) => { c.nhe.forEach((p, j) => fset(ctx, F.nhe, a++, p.x, p.y, p.z, 1, 0, ci + j)); fset(ctx, F.ca, b++, c.ca4.x, c.ca4.y, c.ca4.z, 1, 0, ci); fset(ctx, F.ca, b++, c.ca2.x, c.ca2.y, c.ca2.z, 1, 0, ci * 2 + 1); fset(ctx, F.nbc, ci, c.nbc.x, c.nbc.y, c.nbc.z, 1, 1, ci * 1.3); fset(ctx, F.nka, ci, c.nka.x, c.nka.y, c.nka.z, 1, 1, ci * 2); }); },
        upd(S, dt, t, f) {
          e.hc = ease(e.hc, clamp(num(S.hco3, 24), 2, 50), f, dt); e.ren = ease(e.ren, clamp(num(S.dHCO3ren, 0), -12, 14), f, dt);
          const rate = 0.075 * clamp(e.hc / 24 * (1 + 0.03 * Math.max(0, e.ren)), 0.25, 2.2); st.ph += dt * rate; tint(st.cL, 0);
          cells.forEach((c, ci) => { const ph = fr(st.ph + ci * 0.37);
            for (let j = 0; j < 3; j++) { const q = c.j[j], o = (j - 1) * 0.34;
              seg(ctx, im.na, q.naIn, ph, 0, 0.22, 1); seg(ctx, im.h, q.hOut, ph, 0, 0.3, 1); seg(ctx, im.hco3, q.hcoL, ph, 0.08, 0.3, 1);
              seg(ctx, im.co2, q.co2In, ph, 0.36, 0.56, 1); seg(ctx, im.h2o, q.h2oOut, ph, 0.36, 0.6, 1);
              seg(ctx, im.hco3, q.hcoB, ph, 0.62, 0.86, 1); seg(ctx, im.h, q.hBack, ph, 0.62, 0.88, 1); hold(ctx, im.hco3, c.nbc, ph, 0.86, 0.905, 1, o * 1.3, 2.3, 0); hold(ctx, im.h, c.nhe[j], ph, 0.88, 1, 1, 0, yA - 1.7 - c.nhe[j].y, 0);
              seg(ctx, im.hco3, c.nbcOut, ph, 0.9, 1, 1, o * 1.3, 0, 0); }
            flash(ctx, halo, c.ca4, ph, 0.28, 0.4, 0.85); flash(ctx, halo, c.ca2, ph, 0.54, 0.66, 0.85);
            seg(ctx, im.na, c.naNbc, ph, 0.76, 0.9, 1); seg(ctx, im.na, c.nbcOut, ph, 0.9, 1, 1, 0.1, 0.5, 0.35);   // NBCe1: 1 Na⁺ : 3 HCO₃⁻
            nkaCyc(c.nka, fr(st.ph * 0.667 + ci * 0.21), ci); run(ctx, im.na, c.naOut, 1.2, st.ph * 0.8, 1, 0.1, ci + 30); run(ctx, im.k, c.kIn, 0.8, st.ph * 0.8, 1, 0.1, ci + 40); });
          const [a, b] = Lq.grp[0]; lumBg(im.hco3, clamp(e.hc / 24 * 6, 0, 16) * k1, t * 0.014, Lq, a, b, 3, 0.85); lumBg(im.na, 5 * clamp(num(S.Na, 140) / 140, 0.5, 1.3) * k1, t * 0.014, Lq, a, b, 5, 0.85);
        },
        lab() { label(ctx, TT(TX.nhe), lb.nhe, c1.nhe[1]); label(ctx, TT(TX.ca), lb.ca, c1.ca4); label(ctx, TT(TX.nbc), lb.nbc, c1.nbc); label(ctx, TT(TX.nka), lb.nka, c1.nka); label(ctx, TT(TX.lumen), lb.lum); label(ctx, TT(TX.bb), lb.bb, lb.bbT); } };
    }

    // ---- режим 1: интеркаларна клетка A — H⁺-ATP-аза (вгражда се от везикули), H⁺/K⁺-ATP-аза, фосфатен буфер, kAE1 ----
    function modeA(Lq) {
      const ay = Lq.ay, c = Lq.cols[1], cx = c[1], k = c[2] / 8.6, VS = [-3.0, -1.45, 0.1, 1.65].map((d, j) => V(cx + d * k, ay(cx + d * k), [3.5, 3.85, 3.45, 3.8][j])), HK = V(cx + 3.15 * k, ay(cx + 3.15 * k), 3.5), pumps = VS.concat([HK]);
      const ca2 = [V(cx - 1.4, -0.1, 2.9), V(cx + 1.7, -0.9, 3.0)], ae = [V(cx - 2.2, yB, 3.2), V(cx + 2.0, yB, 2.6)], rank = [1, 2, 0, 3], xv = new Float32Array(4), e = { hr: 1, ren: 0 };
      const pth = pumps.map((v, j) => { const cc = ca2[j % 2], a = ae[j % 2], top = ay(v.x); return {
        co2: P(V(a.x + 2, yC + 1.6, 0.4), V(a.x + 1.2, yB - 1.6, 2), V(a.x + 0.95, yB + 1.5, 2.6), cc), h2o: P(V(cc.x + 0.9, cc.y + 0.9, 2.3), cc), hP: P(cc, V(v.x, yA - 2.9, v.z), V(v.x, top - 1, v.z), v, V(v.x, top + 1.7, v.z)),
        hcoB: P(cc, V(a.x, yB + 1.9, a.z), a, V(a.x, yB - 2.1, a.z), V(a.x + 1.6, yC + 1.3, 0.3)), clIn: P(V(a.x - 2.4, yC + 1.3, 0.3), V(a.x - 0.4, yB - 2.1, a.z), a, V(a.x - 0.4, yB + 2, a.z), V(a.x - 1.2, -1.6, a.z)),
        phIn: P(V(v.x - 6, yA + 3.9, 2.4), V(v.x - 2, yA + 3.3, 3), V(v.x + 0.4, top + 2.1, v.z)), phOut: P(V(v.x + 0.4, top + 2.1, v.z), V(v.x + 3, yA + 3.6, 2.9), V(v.x + 8, yA + 4.1, 2.2)),
        kIn: P(V(v.x + 0.5, top + 2.5, v.z), V(v.x + 0.1, top + 0.8, v.z), v, V(v.x + 0.3, yA - 2.2, v.z), V(v.x - 0.3, 1.2, v.z)) }; });
      const lb = { vat: V(VS[1].x - 4.6, yA + 6.6, 4.4), hk: V(HK.x + 4.8, yA + 4.6, 4.4), ae: V(ae[1].x + 3.4, yB - 3.3, 4.4), ca: V(cx - 8.2, -0.6, 4.6), ves: V(cx - 8.6, 2.6, 4.6), vesT: V(0, 0, 0), ph: V(cx + 3.6, yA + 7.0, 4), pc: V(cx + 11, 0.4, 4.6) };
      return { xv,
        place() { fset(ctx, F.hk, 0, HK.x, HK.y, HK.z, 1, 0, 0.6); ca2.forEach((p, j) => fset(ctx, F.ca, j, p.x, p.y, p.z, 1, 0, j * 2)); ae.forEach((p, j) => fset(ctx, F.ae1, j, p.x, p.y, p.z, 1, 1, j * 1.4)); },
        upd(S, dt, t, f) {
          e.hr = ease(e.hr, clamp(num(S.Hrel, 1), 0.2, 4), f, dt); e.ren = ease(e.ren, clamp(num(S.dHCO3ren, 0), -12, 14), f, dt);
          const act = clamp(e.hr * (1 + 0.06 * Math.max(0, e.ren)), 0.3, 2.6), rate = 0.065 * act; st.ph += dt * rate; F.vat.spin += dt * rate * 18;
          tint(st.cAc, clamp(0.2 + 0.3 * (e.hr - 1) + 0.03 * Math.max(0, e.ren), 0, 0.85));
          // вградени помпи ∝ Hrel (+ бъбречната компенсация); останалите са във везикули под мембраната
          const nIns = st.nIns = clamp(1.5 * e.hr + 0.3 * Math.max(0, e.ren), 0.4, 4); let nv = 0;
          for (let j = 0; j < 4; j++) { xv[j] = ease(xv[j], clamp(nIns - rank[j] + 0.1, 0, 1), f > 100 ? 1e3 : 0.8, dt); const a = sm(xv[j]), s = VS[j], hy = 1.25 + 0.3 * (j & 1) + 0.12 * Math.sin(t * 0.8 + j * 1.7) * (1 - a), py = hy - 1.1 + (s.y - (hy - 1.1)) * a, vsc = 1 - sm((a - 0.7) / 0.3);
            fset(ctx, F.vat, j, s.x, py, s.z - 0.9 * (1 - a), 1, 0, j * 1.3);
            ctx._s.set(Math.max(vsc, 1e-3) * (1 + 0.5 * (1 - vsc)), Math.max(vsc, 1e-3), Math.max(vsc, 1e-3)); ctx._m.compose(ctx._v.set(s.x, py + 1.1 * vsc, s.z - 0.9 * (1 - a)), ctx._q.identity(), ctx._s); ves.setMatrixAt(j, ctx._m); if (a < 0.5 && !nv) { nv = 1; lb.vesT.set(s.x, hy, s.z - 0.9); } }
          st.nv = nv; ves.count = NVS; ves.instanceMatrix.needsUpdate = true;
          for (let j = 0; j < 5; j++) { if (j < 4 && xv[j] < 0.75) continue; const q = pth[j], ph = fr(st.ph + j * 0.23), cc = ca2[j % 2];
            seg(ctx, im.co2, q.co2, ph, 0, 0.2, 1); seg(ctx, im.h2o, q.h2o, ph, 0.08, 0.2, 1); flash(ctx, halo, cc, ph, 0.19, 0.3, 0.85);
            seg(ctx, im.h, q.hP, ph, 0.28, 0.62, 1); seg(ctx, im.hco3, q.hcoB, ph, 0.28, 0.72, 1); seg(ctx, im.cl, q.clIn, ph, 0.36, 0.8, 1);   // kAE1: 1 HCO₃⁻ навън : 1 Cl⁻ навътре
            seg(ctx, im.hpo4, q.phIn, ph, 0.38, 0.62, 1); seg(ctx, im.hpo4, q.phOut, ph, 0.62, 1, 1); seg(ctx, im.h, q.phOut, ph, 0.62, 1, 1, 0.26, 0.24, 0.05);                 // HPO₄²⁻ + H⁺ → H₂PO₄⁻
            if (j === 4) seg(ctx, im.k, q.kIn, ph, 0.5, 0.86, 1); }                                                                                     // H⁺/K⁺-ATP-аза: 1 H⁺ : 1 K⁺
          const [a, b] = Lq.grp[0]; lumBg(im.hpo4, 7 * k1, t * 0.014, Lq, a, b, 3); lumBg(im.k, 3, t * 0.014, Lq, a, b, 5);
        },
        lab() { label(ctx, TT(TX.vat), lb.vat, VS[1]); label(ctx, TT(TX.hk), lb.hk, HK); label(ctx, TT(TX.ae1), lb.ae, ae[1]); label(ctx, TT(TX.ca2), lb.ca, ca2[0]); if (st.nv) label(ctx, TT(TX.ves), lb.ves, lb.vesT); else label(ctx, TT(TX.pc), lb.pc); label(ctx, TT(TX.phos), lb.ph); } };
    }

    // ---- режим 2: амониев буфер — глутаминаза в проксималната клетка; RhCG и улавяне на NH₃ в събирателния канал ----
    function modeN(Lq) {
      const ay = Lq.ay, cp = Lq.cols[1], ca = Lq.cols[2], px = cp[1], ax = ca[1], xe = Lq.grp[0][1] - 1.2;
      const nhe = [V(px - 2.5, ay(px - 2.5), 3.5), V(px + 2.3, ay(px + 2.3), 3.8)], nbc = V(px - 1.6, yB, 3.0), gls = V(px + 2.3, 1.5, 2.8), rhA = V(ax + 0.9, ay(ax + 0.9), 3.7), rhB = V(ax - 1.7, yB, 3.1), vat = [V(ax - 2.6, ay(ax - 2.6), 3.5), V(ax + 3.0, ay(ax + 3.0), 3.5)];
      const glnB = P(V(px - 4.5, yC + 1.4, 0.3), V(px - 3, yB - 2, 2.2), V(px - 2.9, yB, 2.5), V(px - 1.4, -2.6, 2.7), gls), glnL = P(V(px - 7, yA + 4.0, 2), V(px - 3.9, ay(px - 3.9) + 2.4, 3), V(px - 3.8, yA, 3.3), V(px - 2, 2.4, 3.0), gls);
      const pj = nhe.map((p, j) => { const end = Math.min(p.x + 6, xe); return { nh: P(gls, V(p.x, yA - 1.9, p.z), p, V(p.x, ay(p.x) + 1.7, p.z), V((p.x + end) / 2, yA + 3.7, 2.7), V(end, yA + 4.1, 2.1)),
        na: P(V(p.x - 0.4, yA + 4.0, p.z), V(p.x - 0.3, ay(p.x) + 1.6, p.z), p, V(p.x - 0.4, yA - 2.2, p.z), V(p.x - 0.8, 1.0, 2.6)),
        hco: P(gls, V(nbc.x + 0.5, -2.2, nbc.z), V(nbc.x + (j - 0.5) * 0.6, yB + 2.2, nbc.z), V(nbc.x + (j - 0.5) * 0.5, yB, nbc.z), V(nbc.x, yB - 2.2, nbc.z), V(nbc.x + 1.8, yC + 1.4, 0.3)) }; });
      const nh3 = P(V(ax - 3.4, yC + 2.6, 1.5), V(rhB.x, yB - 2.2, rhB.z), rhB, V(rhB.x + 0.6, -1, 3.1), V(rhA.x, yA - 2.0, rhA.z), rhA, V(rhA.x, rhA.y + 1.8, rhA.z)), nh4 = P(V(rhA.x, rhA.y + 1.8, rhA.z), V(rhA.x + 2.5, yA + 3.8, 2.8), V(rhA.x + 7, yA + 4.2, 2.2));
      const hV = vat.map(v => P(V(v.x * 0.5 + ax * 0.5, 0, 2.9), V(v.x, yA - 3.0, v.z), V(v.x, v.y - 1, v.z), v, V(v.x, v.y + 1.7, v.z), V(rhA.x + 0.3, rhA.y + 2.0, rhA.z)));
      { const m = new T.Mesh(mitG, mitoM); m.position.set(gls.x + 0.1, gls.y - 0.15, gls.z - 0.75); m.scale.setScalar(1.7); m.rotation.z = 0.5; Lq.q.add(m); }   // митохондрият с глутаминазата
      const lb = { pt: V(px - 4.4, yA + 6.6, 3), cd: V(ax + 4.4, yA + 6.8, 3), gls: V(px + 5.2, -7.0, 4.6), rh: V(rhA.x - 0.2, yA + 6.2, 4.4), nh4: V(rhA.x + 9.5, yA + 5.0, 4), gln: V(px - 9, -7.2, 4.6), glnT: V(px - 3.4, yB - 1.6, 2.3) }, e = { hr: 1, b: 1 };
      return {
        place() { nhe.forEach((p, j) => fset(ctx, F.nhe, j, p.x, p.y, p.z, 1, 0, j)); fset(ctx, F.nbc, 0, nbc.x, nbc.y, nbc.z, 1, 1, 0.4); fset(ctx, F.gls, 0, gls.x, gls.y, gls.z, 1, 0, 0.5); fset(ctx, F.rh, 0, rhA.x, rhA.y, rhA.z, 1, 0, 0); fset(ctx, F.rh, 1, rhB.x, rhB.y, rhB.z, 1, 1, 1); vat.forEach((v, j) => fset(ctx, F.vat, j, v.x, v.y, v.z, 1, 0, j * 1.3)); },
        upd(S, dt, t, f) {
          e.hr = ease(e.hr, clamp(num(S.Hrel, 1), 0.2, 4), f, dt); const cmp = clamp(num(S.p && S.p.comp, 0) / 100, 0, 1); e.b = ease(e.b, cmp > 0 && e.hr > 1 ? 1 + 2 * cmp * clamp((e.hr - 1) / 0.3, 0, 1) : 1, f, dt);
          const act = st.amm = clamp(e.hr, 0.3, 2.5) * e.b, rate = 0.07 * Math.min(act, 3.2); st.ph += dt * rate; F.vat.spin += dt * rate * 18; vat.forEach((v, j) => fset(ctx, F.vat, j, v.x, v.y, v.z, 1, 0, j * 1.3)); tint(st.cAc, clamp(0.12 + 0.25 * (e.hr - 1), 0, 0.7));
          const nT = e.b > 1.5 ? 2 : 1;
          for (let h = 0; h < nT; h++) { const x = st.ph + h * 0.5, ph = fr(x), odd = Math.floor(x) & 1;
            seg(ctx, im.gln, odd ? glnL : glnB, ph, 0, 0.26, 1); flash(ctx, halo, gls, ph, 0.25, 0.37, 1.0);
            for (let j = 0; j < 2; j++) { const q = pj[j]; seg(ctx, im.nh, q.nh, ph, 0.34, 0.92, 1); seg(ctx, im.h, q.nh, ph, 0.34, 0.92, 1, 0.24, 0.2, 0.05); seg(ctx, im.na, q.na, ph, 0.5, 0.8, 1); seg(ctx, im.hco3, q.hco, ph, 0.34, 0.84, 1); } }   // 1 глутамин → 2 NH₄⁺ + 2 HCO₃⁻
          for (let h = 0; h < 2; h++) { const x = st.ph * 1.1 + h * 0.5 + 0.2, ph = fr(x), m = (Math.floor(x) + h) & 1;
            seg(ctx, im.nh, nh3, ph, 0, 0.58, 1); seg(ctx, im.h, hV[m], ph, 0.22, 0.6, 1); seg(ctx, im.nh, nh4, ph, 0.58, 1, 1); seg(ctx, im.h, nh4, ph, 0.58, 1, 1, 0.24, 0.2, 0.05); }                                  // NH₃ + H⁺ → NH₄⁺ (капан)
          const [a, b] = Lq.grp[0]; lumBg(im.gln, 3, t * 0.012, Lq, a, b, 3); lumBg(im.na, 6 * k1, t * 0.014, Lq, a, b, 5); drift(ctx, im.gln, 4, t * 0.02, -22, 20, yC - 1.2, yC + 1.2, -1, 1, 1, 9);
        },
        lab() { label(ctx, TT(TX.gls), lb.gls, gls); label(ctx, TT(TX.rh), lb.rh, rhA); label(ctx, TT(TX.pt), lb.pt); label(ctx, TT(TX.cd), lb.cd); label(ctx, TT(TX.nh4), lb.nh4); label(ctx, TT(TX.gln), lb.gln, lb.glnT); } };
    }

    // ---- режим 3: интеркаларна клетка B — пендрин (апикално), H⁺-ATP-аза (базолатерално) ----
    function modeB(Lq) {
      const ay = Lq.ay, c = Lq.cols[1], cx = c[1], k = c[2] / 8.6, pds = [-2.7, 0, 2.7].map((d, j) => V(cx + d * k, ay(cx + d * k), [3.5, 3.85, 3.5][j])), vat = [V(cx - 2.5, yB, 3.3), V(cx + 0.3, yB, 2.5), V(cx + 2.9, yB, 3.3)], ca2 = [V(cx - 1.2, 1.2, 2.8), V(cx + 1.6, 0.6, 3.0)], e = { a: 0.05 };
      const pth = pds.map((p, j) => { const cc = ca2[j % 2], v = vat[j]; return { co2: P(V(v.x + 2.2, yC + 1.6, 0.4), V(v.x + 1.35, yB - 1.6, 2), V(v.x + 1.3, yB + 1.5, 2.6), cc), h2o: P(V(cc.x + 0.9, cc.y + 0.9, 2.3), cc),
        hcoA: P(cc, V(p.x, yA - 1.9, p.z), p, V(p.x, p.y + 1.7, p.z), V(p.x + 3, yA + 3.7, 2.8), V(p.x + 7, yA + 4.1, 2.2)), clIn: P(V(p.x - 5, yA + 4.0, 2.4), V(p.x - 0.4, p.y + 1.7, p.z), p, V(p.x - 0.4, yA - 2.1, p.z), V(p.x - 1.1, 2.2, 2.7)),
        hB: P(cc, V(v.x, yB + 3.2, v.z), V(v.x, yB + 1, v.z), v, V(v.x, yB - 2.5, v.z), V(v.x + 1.6, yC + 1.3, 0.3)) }; });
      const lb = { pds: V(pds[1].x - 3.6, yA + 6.4, 4.4), vat: V(vat[2].x + 6.2, yB - 2.2, 4.4), ca: V(cx - 8.4, 1.4, 4.6), lum: V(cx + 9.5, yA + 6.3, 3), pc: V(cx + 11.2, -0.2, 4.6), idle: V(cx - 9, -3.4, 4.6) };
      return {
        place() { pds.forEach((p, j) => fset(ctx, F.pds, j, p.x, p.y, p.z, 1, 0, j * 1.2)); ca2.forEach((p, j) => fset(ctx, F.ca, j, p.x, p.y, p.z, 1, 0, j * 2)); vat.forEach((v, j) => fset(ctx, F.vat, j, v.x, v.y, v.z, 1, 1, j * 1.3)); },
        upd(S, dt, t, f) {
          e.a = ease(e.a, clamp(0.05 + 0.11 * Math.max(0, num(S.BE, 0)) + 0.2 * Math.max(0, -num(S.dHCO3ren, 0)), 0.05, 2.4), f, dt); const a = st.actB = e.a, rate = 0.07 * a; st.ph += dt * rate; F.vat.spin += dt * rate * 18;
          vat.forEach((v, j) => fset(ctx, F.vat, j, v.x, v.y, v.z, 1, 1, j * 1.3)); tint(st.cAl, clamp(0.3 * a, 0, 0.75));
          for (let j = 0; j < 3; j++) { const q = pth[j], ph = fr(st.ph + j * 0.31 + 0.02), cc = ca2[j % 2];
            seg(ctx, im.co2, q.co2, ph, 0, 0.2, 1); seg(ctx, im.h2o, q.h2o, ph, 0.08, 0.2, 1); flash(ctx, halo, cc, ph, 0.19, 0.3, 0.85);
            seg(ctx, im.hco3, q.hcoA, ph, 0.28, 0.76, 1); seg(ctx, im.cl, q.clIn, ph, 0.34, 0.82, 1); seg(ctx, im.h, q.hB, ph, 0.28, 0.72, 1); }   // пендрин: 1 HCO₃⁻ навън : 1 Cl⁻ навътре; H⁺ към кръвта
          const [x0, x1] = Lq.grp[0]; lumBg(im.cl, 8 * k1, t * 0.014, Lq, x0, x1, 3); lumBg(im.hco3, clamp(1.5 + 4 * a, 0, 12), t * 0.014, Lq, x0, x1, 5);
        },
        lab() { label(ctx, TT(TX.pds), lb.pds, pds[1]); label(ctx, TT(TX.vat), lb.vat, vat[2]); label(ctx, TT(TX.ca2), lb.ca, ca2[0]); label(ctx, TT(TX.lumen), lb.lum); if (e.a < 0.15) label(ctx, TT(TX.idle), lb.idle); else label(ctx, TT(TX.pc), lb.pc); } };
    }
    const MODES = [modeP, modeA, modeN, modeB], lays = [], modes = [];
    function setLay(k) {
      if (!lays[k]) { lays[k] = mkLay(LAY[k]); modes[k] = MODES[k](lays[k]); }
      lays.forEach((l, j) => { if (l) l.q.visible = j === k; }); st.cur = k; st.t = 0; ves.count = 0; F.vat.spin = 0;
      FK.forEach(n => fclear(ctx, F[n])); modes[k].place(); FK.forEach(n => fdone(F[n]));
    }
    return Object.assign(sc, { st,
      upd(ctx, S, dt, t, i) {
        const k = clamp(i - 3, 0, 3); if (st.cur !== k) setLay(k);
        const f = st.t < 0.3 ? 1e3 : 2; st.t += dt;
        modes[k].upd(S, dt, t, f); FK.forEach(n => { if (F[n].rot >= 0) fdone(F[n]); });
        const rs = t * 0.035; for (let j = 0; j < (low ? 16 : 24); j++) { const u = fr(j * 0.618 + rs); pAt(cap.tab, u, ctx._a); put(ctx, cap.rbc, ctx._a.x, ctx._a.y + (hsh(j, 1) - 0.5) * 1.6, ctx._a.z + (hsh(j, 2) - 0.5) * 1.6, Math.min(1, u * 10, (1 - u) * 10), 1.2 + hsh(j, 3), t * 0.4 + j); }
        flush(sc);
      },
      lab(ctx, S, i) { const m = modes[st.cur]; if (m) m.lab(); }
    });
  }

  // ================= КОНФИГУРАЦИЯ =================
  // камера по етап: [x, y, z, r, th, phi] в мерните единици на сцената (µm или cm)
  const FOC = [[0, 0.5, 0, 70, 0.5, 1.12], [0, -0.9, 0, 15, 0.46, 1.27], [0.5, 5.7, -9, 96, 0.45, 1.5], [0, -2.6, 0, 47, 0.3, 1.36], [0, -2.6, 0, 47, 0.3, 1.36], [-0.9, -2.6, 0, 55, 0.25, 1.38], [0, -2.6, 0, 47, 0.3, 1.36]];
  const SCN = [0, 1, 2, 3, 3, 3, 3];   // етап → сцена (0 артериола, 1 еритроцит, 2 дишане, 3 клетки на нефрона)
  const CAMR = [[0.5, 900], [0.5, 900], [0.5, 900], [0.5, 900]];
  // мащаб на сцената в света: всички сцени са на подобно разстояние от камерата → прелитането между етапите е кратко
  const SCL = [1, 3.4, 1, 1.5];
  const EXPO = [0.92, 0.92, 0.95, 0.9], LK = [0.5, 0.5, 0.72, 0.5];   // сила на светлините по сцена (процедурните сцени са без текстури → по-малко светлина)
  const NARK = [1.35, 1.3, 1.12, 1.3, 1.3, 1.3, 1.3];
  const MB = [sVessel, sRbc, sResp, sEpi];
  function mkCfg(H, id, h, nar) {
    const foc = FOC.map((f, i) => { const q = f.slice(), k = SCL[SCN[i]]; for (let j = 0; j < 4; j++) q[j] *= k; if (nar) q[3] *= NARK[i]; return q; });
    return {
      id, title: TX.title, intro: isReal() ? TX.intro : TX.introS, h: h || 460, dur: 9,
      cam: (f => ({ r: f[3], th: f[4], phi: f[5], target: [f[0], f[1], f[2]], min: 3, max: 900, fov: 38 }))(foc[0]),
      foc, legend: LEGS[0].map(k => { const r = LR[k]; return [Array.isArray(r[0]) ? r[0][0] : r[0], r[1], r[2]]; }), stages: STG,
      build(G, T, ctx) { build(G, T, ctx, H); },
      update(ctx, i, u, dt, tAbs) { if (ctx.dead || H.dead) return; try { update(ctx, i, u, dt, tAbs); } catch (e) { if (!ctx.errLogged) { ctx.errLogged = 1; console.error("acidbase-3d update:", e); } } },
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
    G.cam.near = CAMR[0][0]; G.cam.far = CAMR[0][1]; G.cam.updateProjectionMatrix();
    const V = (x, y, z) => new T.Vector3(x, y, z);
    Object.assign(ctx, { _a: V(0, 0, 0), _b: V(0, 0, 0), _c: V(0, 0, 0), _d: V(0, 0, 0), _v: V(0, 0, 0), _s: V(1, 1, 1), _m: new T.Matrix4(), _m2: new T.Matrix4(), _z0: new T.Matrix4().makeScale(1e-5, 1e-5, 1e-5), _q: new T.Quaternion(), _q2: new T.Quaternion(), _q3: new T.Quaternion(), _ay: V(0, 1, 0), _eu: new T.Euler(), _col: new T.Color() });
    ctx.si = -1; ctx.cur = -1; ctx.fr = 0; ctx.tS = 0; ctx.sc = {};
    ctx.labP = []; ctx.leadT = []; ctx.leadO = new Uint8Array(8); for (let k = 0; k < 8; k++) { ctx.labP.push(["", V(0, 0, 0)]); ctx.leadT.push(V(0, 0, 0)); } ctx.labOut = [];
    { const lg = new T.BufferGeometry(); lg.setAttribute("position", new T.BufferAttribute(new Float32Array(48), 3)); const ll = new T.LineSegments(lg, new T.LineBasicMaterial({ color: lin(T, "#ced4da"), transparent: true, opacity: 0.6, depthTest: false })); ll.frustumCulled = false; ll.renderOrder = 30; sc.add(ll); ctx.lead = ll; }   // тънки водещи линии етикет → обект
    if (REAL && window.ORG && ORG.env) ORG.env(G).catch(() => {});
    { const k = new T.DirectionalLight(0xffffff, REAL ? 0.5 : 0.75); k.position.set(3, 5, 6); sc.add(k); }
    buildHud(ctx);
    const wrapEl = G.cv.parentNode;
    { const c = document.createElement("div"); c.className = "credit3d abc"; c.style.cssText = "font-size:11px;line-height:1.35;text-align:left;display:none;z-index:3"; [["top", "auto"], ["bottom", "106px"], ["right", "10px"], ["left", "auto"], ["max-width", "min(320px,80%)"]].forEach(([k, v]) => c.style.setProperty(k, v, "important")); wrapEl.appendChild(c); ctx.credit = c;
      const b = document.createElement("button"); b.className = "b"; b.type = "button"; b.style.cssText = "position:absolute;right:10px;bottom:58px;z-index:3;min-height:44px;font-size:12px;padding:6px 12px"; b.textContent = TT(TX.cred); b.setAttribute("aria-expanded", "false"); b.onclick = () => { const on = c.style.display === "none"; c.style.display = on ? "" : "none"; b.setAttribute("aria-expanded", on ? "true" : "false"); }; wrapEl.appendChild(b); ctx.credB = b; }
    const msg = document.createElement("div"); msg.style.cssText = "position:absolute;inset:0;display:none;align-items:center;justify-content:center;color:var(--muted);pointer-events:none;z-index:1"; msg.textContent = TT(TX.load); wrapEl.appendChild(msg); ctx.msg = msg;
    const m0 = sVessel(ctx); ctx.sc[0] = m0; m0.g.scale.setScalar(SCL[0]); sc.add(m0.g);
  }

  // ================= обща логика =================
  function sceneOf(ctx, k) { let m = ctx.sc[k]; if (m) return m; m = MB[k](ctx); ctx.sc[k] = m; m.g.scale.setScalar(SCL[k]); m.g.visible = false; ctx.G.scene.add(m.g); return m; }
  // смяна на сцената само с видимост: общият stageViewer сам прави снимка → приближаване → разтваряне
  function swapTo(ctx, i) {
    const k = SCN[i]; sceneOf(ctx, k); ctx.cur = i;
    Object.keys(ctx.sc).forEach(q => { ctx.sc[q].g.visible = +q === k; });
    const cr = CAMR[k]; ctx.G.cam.near = cr[0]; ctx.G.cam.far = cr[1]; ctx.G.cam.updateProjectionMatrix();
    clearTimeout(ctx.preT); const nk = SCN[(i + 1) % SCN.length]; if (!ctx.sc[nk]) ctx.preT = setTimeout(() => { if (!ctx.dead) try { sceneOf(ctx, nk); } catch (e) { console.warn("acidbase-3d prebuild", e); } }, 1500);
  }
  function update(ctx, i, u, dt) {
    const S = ctx.S = ctx.get() || {}; dt = Math.min(0.05, Math.max(0, dt)); ctx.fr++; ctx.tS += dt;
    if (i !== ctx.si) { ctx.si = i; legend(ctx, i); }
    if (ctx.cur !== i) swapTo(ctx, i);
    const k = SCN[ctx.cur], cur = ctx.sc[k];
    { const ex = EXPO[k] * (ctx.real ? 1 : 1.08); if (ctx.G.ren.toneMappingExposure !== ex) ctx.G.ren.toneMappingExposure = ex; }
    if (ctx.msg) { const rd = !cur || !cur.st || cur.st.ready !== 0, d = rd ? "none" : "flex"; if (ctx.msgD !== d) { ctx.msgD = d; ctx.msg.style.display = d; } }
    { const sc = ctx.G.scene, key = k + "|" + sc.children.length; if (ctx.lkK !== key) { ctx.lkK = key; for (let j = 0; j < sc.children.length; j++) { const o = sc.children[j]; if (o.isLight) { if (o.userData.ab0 == null) o.userData.ab0 = o.intensity; o.intensity = o.userData.ab0 * LK[k]; } } } }
    if (cur) cur.upd(ctx, S, dt, ctx.tS, ctx.cur);
    if (ctx.credit) { const key = k + "|" + (window.PHYS_LANG || "") + ctx.real; if (ctx.crK !== key) { ctx.crK = key; ctx.credit.textContent = TT(k === 0 ? TX.creditV : k === 1 ? TX.creditR : k === 2 ? TX.credit : TX.creditP); ctx.credB.textContent = TT(TX.cred); } }
    hudUpd(ctx, S, i);
    ctx.labOut.length = 0; ctx.nl = 0; ctx.maxL = ctx.G.cv.clientWidth < 520 ? 4 : 6;
    if (cur) { cur.lab(ctx, S, i); const q = SCL[k], P = ctx.lead.geometry.attributes.position; let n = 0; for (let j = 0; j < ctx.nl; j++) { const a = ctx.labP[j][1].multiplyScalar(q); if (ctx.leadO[j]) { const b = ctx.leadT[j]; P.setXYZ(n++, a.x, a.y, a.z); P.setXYZ(n++, b.x * q, b.y * q, b.z * q); } } ctx.lead.geometry.setDrawRange(0, n); P.needsUpdate = true; }
  }
  function legend(ctx, i) {
    const el = ctx.G.cv.closest(".stage-card"), lg = el && el.querySelector(".legend"); if (!lg) return;
    lg.innerHTML = `<div style="flex-basis:100%;width:100%;margin-bottom:4px;font-size:14px;line-height:1.4;color:var(--ink)">${TT(MZD[i])}</div>` + LEGS[i].map(k => LR[k]).slice(0, 7).map(([c, l, sh]) => `<span>${sw(c, sh)}${TT(l)}</span>`).join("");
  }
  // ---------- числа от състоянието ----------
  const sgn = (v, d) => (v > 0 ? "+" : "") + fx(v, d);
  function fmt(ctx, S) {
    const n = (v, d) => num(v, d), ren = n(S.dHCO3ren, 0), rsp = n(S.dPCOresp, 0);
    return { pH: fx(n(S.pH, 7.4), 2), hc: fx(n(S.hco3, 24), 1), co2: fx(n(S.CO2d, 1.2), 2), rat: fx(n(S.ratio, 20), 1) + " : 1", H: fx(n(S.H, 40), 0), ag: fx(n(S.ag, 12), 0), cl: fx(n(S.cl, 104), 0), na: fx(n(S.Na, 140), 0),
      pc: fx(n(S.PaCO2, 40), 0), hb: fx(n(S.p && S.p.hb, 15), 1), be: fx(n(S.beta, 25.25), 1), va: fx(n(S.VArel, 1), 2), hr: fx(n(S.Hrel, 1), 2), BE: sgn(n(S.BE, 0), 1), win: fx(n(S.winter, 44), 0), cmp: fx(n(S.p && S.p.comp, 0), 0),
      ren: Math.abs(ren) < 0.05 ? TT(TX.none) : sgn(ren, 1) + TX.mm + " (" + TT(ren > 0 ? TX.kept : TX.lost) + ")", rsp: Math.abs(rsp) < 0.5 ? TT(TX.none) : sgn(rsp, 0) + " mmHg (" + TT(rsp < 0 ? TX.hyper : TX.hypo) + ")",
      renS: Math.abs(ren) < 0.05 ? "0" : sgn(ren, 1), rspS: Math.abs(rsp) < 0.5 ? "" : (rsp < 0 ? "↓ " : "↑ ") + "PCO₂ " + sgn(rsp, 0) + " mmHg" };
  }
  // визуалните индекси (амониогенеза, клетка B) не са числа от модела → показват се с думи
  const lvA = e => TT(!e || e.amm == null || e.amm < 1.15 ? TX.lv0 : e.amm < 2 ? TX.lv1 : TX.lv2), lvB = e => TT(!e || e.actB == null || e.actB < 0.15 ? TX.b0 : e.actB < 1 ? TX.b1 : TX.b2);
  function stats(ctx, i) {
    const S = ctx.S, q = fmt(ctx, S), xn = " " + TT(TX.hNorm), e = ctx.sc[3] && ctx.sc[3].st;
    if (i === 0) return [[TT(TX.sPH), q.pH], [TT(TX.sHCO), q.hc + TX.mm], [TT(TX.sCO2), q.co2 + TX.mm], [TT(TX.sRat), q.rat], [TT(TX.sH), q.H + TX.nm], [TT(TX.sAG), q.ag + TX.mm]];
    if (i === 1) return [[TT(TX.sPco), q.pc + " mmHg"], [TT(TX.sHb), q.hb + " g/dL"], [TT(TX.sBeta), q.be + TX.bU], [TT(TX.sHCO), q.hc + TX.mm], [TT(TX.sCl), q.cl + TX.mm]];
    if (i === 2) { const r = [[TT(TX.sHrel), q.hr + xn], [TT(TX.sVA), q.va + xn], [TT(TX.sPco), q.pc + " mmHg"], [TT(TX.sResp), q.rsp]]; if (num(S.BE, 0) < -2) r.push([TT(TX.sWin), q.win + " ± 2 mmHg"]); return r; }
    if (i === 3) return [[TT(TX.sHCO), q.hc + TX.mm], [TT(TX.sRen), q.ren], [TT(TX.sPH), q.pH]];
    if (i === 4) return [[TT(TX.sHrel), q.hr + xn], [TT(TX.pumps), fx(e && e.nIns != null ? Math.min(4, Math.round(e.nIns)) : 2, 0) + " / 4"], [TT(TX.sRen), q.ren], [TT(TX.sPH), q.pH]];
    if (i === 5) return [[TT(TX.sHrel), q.hr + xn], [TT(TX.amm), lvA(e)], [TT(TX.sRen), q.ren], [TT(TX.sPH), q.pH]];
    return [[TT(TX.sBE), q.BE + TX.mm], [TT(TX.act), lvB(e)], [TT(TX.sRen), q.ren], [TT(TX.sPH), q.pH]];
  }
  function buildHud(ctx) {
    const w = ctx.G.cv.parentNode, d = document.createElement("div");
    d.style.cssText = "position:absolute;left:10px;bottom:10px;z-index:2;pointer-events:none;font-size:12.5px;font-weight:600;background:color-mix(in srgb,var(--panel) 88%,transparent);border:1px solid var(--line);border-radius:10px;padding:6px 9px;max-width:min(340px,64%);font-variant-numeric:tabular-nums";
    d.innerHTML = `<div data-k="t"></div><div data-k="s" style="font-weight:500;color:var(--muted);margin-top:2px"></div>`;
    w.appendChild(d); ctx.hud = { d, t: d.querySelector("[data-k=t]"), s: d.querySelector("[data-k=s]"), key: "" };
  }
  function hudUpd(ctx, S, i) {
    const H = ctx.hud; if (!H || ctx.fr % 6) return;
    const nar = ctx.G.cv.clientWidth < 520, q = fmt(ctx, S), e = ctx.sc[3] && ctx.sc[3].st; let a = "", b = "";
    if (i === 0) { a = "pH " + q.pH + " · HCO₃⁻ " + q.hc + " : CO₂ " + q.co2 + " = " + q.rat; b = "Na⁺ " + q.na + " = Cl⁻ " + q.cl + " + HCO₃⁻ " + fx(num(S.hco3, 24), 0) + " + A⁻ " + q.ag; }
    else if (i === 1) { a = "PCO₂ " + q.pc + " mmHg · HCO₃⁻ " + q.hc + TX.mm; b = "Hb " + q.hb + " g/dL · β " + q.be + TX.bU; }
    else if (i === 2) { a = "H⁺ " + q.hr + " × · " + TT(TX.sVA) + " " + q.va + " ×"; b = "PCO₂ " + q.pc + " mmHg" + (q.rspS ? " · " + q.rspS : ""); }
    else if (i === 3) { a = "HCO₃⁻ " + q.hc + TX.mm + " · pH " + q.pH; b = TT(TX.sRen) + ": " + q.renS + TX.mm; }
    else if (i === 4) { a = "H⁺ " + q.hr + " × · " + TT(TX.pumps) + " " + (e && e.nIns != null ? Math.min(4, Math.round(e.nIns)) : 2) + " / 4"; b = TT(TX.sRen) + ": " + q.renS + TX.mm; }
    else if (i === 5) { a = "H⁺ " + q.hr + " × · " + TT(TX.amm) + ": " + lvA(e); b = "pH " + q.pH + " · " + TT(TX.sRen) + ": " + q.renS + TX.mm; }
    else { a = "BE " + q.BE + TX.mm + " · " + TT(TX.act) + ": " + lvB(e); b = "pH " + q.pH + " · " + TT(TX.sRen) + ": " + q.renS + TX.mm; }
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
      ctx.sc = {}; ctx.S = null; ctx.H = null; ctx.hud = null; ctx.msg = ctx.credit = ctx.credB = null;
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
      return () => { H.dead = true; dispose(H.ctx); H.ctx = null; if (sv && sv.card && sv.card.parentNode) sv.card.remove(); };
    },
    _ctx: null
  };
})();
