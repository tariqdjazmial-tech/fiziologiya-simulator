/* ===== gimot-3d: Моторика на храносмилателния тракт — поетапна 3D сцена (стена → клетка → сегмент → стомах → черво) =====
   Етапи: 1 разрез на стената + мрежа на ICC (бавни вълни) · 2 гладкомускулна клетка: M₃, пикове, Ca²⁺–калмодулин–MLCK, плъзгане на нишките
          · 3 същата клетка: NO → sGC, VIP, норадреналин → K⁺ · 4 сегмент от тънкото черво: перисталтичен рефлекс
          · 5 стомах (BodyParts3D) в разрез: пръстени, пилорна помпа, ретропулсия · 6 дуоденална спирачка: CCK, секретин, ентерогастрален рефлекс
          · 7 бримки на тънкото черво: сегментация (12 → 8,5/min) и MMC на гладно.
   Само рендерира: чете getState() (t, ph, Vm, spk, ten, V, tm, rate, gs, f, Tsw, Vb, Vpk, Vmin, over, spikeOn, Vtr, force, Fpk, brake, kE, Vfrac, p.reg/ach/sym/meal/fat/ev) по spec.visual_map.
   Модели: стомах — m/bp_stomach.txt (BodyParts3D FMA7148; при LOWGPU — m/bd_stom.txt), дуоденум — m/bd_duo.txt; © DBCLS, CC BY-SA 2.1 JP. Осите им се изчисляват от мрежите.
   Белтъци („Реалистичен“, PDB): GPCR–G белтък 3SN6 (модел на M₃–Gq и на VIP рецептора), PLCβ3 3OHM, Cav1.1 5GJV (модел на Cav1.2), калмодулин 1CLL, Kir (модел на K⁺ канала),
   G-актин 1J6Z, миозин S1 2MYS, конексин 2ZW3; неселективен катионен канал и MLCK — общи модели. ANO1 и sGC нямат локален PDB — процедурни димери.
   Стената, ICC, невроните, сегментът и бримките са процедурни. SEC3D.gimot.mount(wrap, getState) → stop. */
(function () {
  "use strict";
  const ID = "gimot";
  const EN = {}, L = (bg, en) => { EN[bg] = en; return bg; };
  const TT = s => (typeof window.T === "function" ? window.T(s) : s);
  const isEN = () => window.PHYS_LANG === "en";
  const fx = (x, d) => { const s = (isFinite(x) ? +x : 0).toFixed(d); return (isEN() ? s : s.replace(".", ",")).replace(/^-/, "−"); };
  const clamp = (x, a, b) => (x < a ? a : x > b ? b : x);
  const sm = x => (x <= 0 ? 0 : x >= 1 ? 1 : x * x * (3 - 2 * x));
  const num = (v, d) => (typeof v === "number" && isFinite(v) ? v : d);
  const fr = x => x - Math.floor(x);
  const hsh = (k, s) => fr(Math.sin(k * 127.1 + s * 311.7) * 43758.5453);
  const gau = x => Math.exp(-x * x);
  const LOW = () => (typeof LOWGPU !== "undefined" && !!LOWGPU) || (typeof navigator !== "undefined" && navigator.maxTouchPoints > 1);
  const isReal = () => !(typeof MK !== "undefined" && MK.real === false);
  const RNG = seed => { let s = seed >>> 0; return () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296); };
  const lin = (T, h) => (typeof LIN === "function" ? LIN(T, h) : new T.Color(h).convertSRGBToLinear());
  const now = () => performance.now() / 1000;
  const TAU = 6.283185307;

  // ---------- цветове (spec.colors + 3D_API.md; без зелено, жълто, златисто, кремаво) ----------
  const C = {
    ca: "#74c0fc", cl: "#4dabf7", na: "#f76707", k: "#7950f2", ach: "#4c6ef5", no: "#adb5bd", vip: "#ae3ec9", ne: "#c2566b", cck: "#0c8599", sec: "#1098ad", mot: "#f783ac",
    chyme: "#7a4a2a", icc: "#e64980", neu: "#a61e4d", ano: "#1098ad", m3: "#4263eb", lca: "#3b5bdb", cam: "#15aabf", mlck: "#e8590c", myo: "#9c36b5", act: "#ffa8a8", sgc: "#495057",
    gq: "#748ffc", plc: "#5c7cfa", nscc: "#d9480f", kch: "#7048e8", vipr: "#862e9c", cx: "#c2255c",
    mem: "#e8836f", cyt: "#e7b7c1", db: "#6b4a55", er: "#b784a7", nuc: "#5b4b8a",
    muc: "#b45c6c", sub: "#cfa5ab", circ: "#a03c47", long: "#8e323d", ser: "#c79599", wall: "#b56b67", mucI: "#c67a80", duo: "#b9716f", eso: "#b06a66", mes: "#c4969c",
    vLo: "#7f8fc9", vHi: "#c8102e"
  };

  // ---------- текстове ----------
  const TX = {
    title: L("Моторика в 3D: от пейсмейкъра до пилорната помпа", "Motility in 3D: from the pacemaker to the pyloric pump"),
    intro: L("Стомахът и дуоденумът са реални модели (BodyParts3D) в разрез. Стената е в мащаб 1 : 0,1 mm, клетките на Кахал са увеличени. Клетъчната сцена е в nm с реални белтъчни структури. Движението следва модела (1 s на екрана ≈ 4 s).",
      "The stomach and duodenum are real models (BodyParts3D), cut open. The wall is at 1 : 0.1 mm scale; the cells of Cajal are enlarged. The cell scene is in nm with real protein structures. Motion follows the model (1 s on screen ≈ 4 s)."),
    introS: L("Опростен изглед: същите сцени без отражения, белтъците са опростени форми.", "Simplified view: the same scenes without reflections; proteins are simplified shapes."),
    load: L("Зареждане на модела…", "Loading the model…"), cred: L("3D кредити", "3D credits"),
    credO: L("3D: стомах и дуоденум — BodyParts3D © DBCLS (CC BY-SA 2.1 JP), FMA7148; хранопроводът е процедурен", "3D: stomach and duodenum — BodyParts3D © DBCLS (CC BY-SA 2.1 JP), FMA7148; the oesophagus is procedural"),
    credP: L("Белтъци: PDB (RCSB) — 3SN6, 3OHM, 5GJV, 1CLL, 1J6Z, 2MYS, 2ZW3; ANO1 и sGC са процедурни", "Proteins: PDB (RCSB) — 3SN6, 3OHM, 5GJV, 1CLL, 1J6Z, 2MYS, 2ZW3; ANO1 and sGC are procedural"),
    credW: L("Стената, клетките на Кахал и плексусът са процедурни; конексин — PDB 2ZW3", "The wall, the cells of Cajal and the plexus are procedural; connexin — PDB 2ZW3"),
    credT: L("Сегментът и бримките са процедурни модели", "The segment and the loops are procedural models"),
    // етикети
    muc: L("Лигавица", "Mucosa"), sub: L("Подлигавица", "Submucosa"), circ: L("Кръгов слой", "Circular layer"), long: L("Надлъжен слой", "Longitudinal layer"), plex: L("Миентеричен плексус", "Myenteric plexus"),
    icc: L("Клетки на Кахал", "Cells of Cajal"), ano: L("ANO1", "ANO1"), er: L("Ретикулум: Ca²⁺", "ER: Ca²⁺"), gj: L("Процепни контакти", "Gap junctions"), ser: L("Сероза", "Serosa"),
    m3: L("M₃ рецептор", "M₃ receptor"), lca: L("L-тип Ca²⁺ канал", "L-type Ca²⁺ channel"), cam: L("Калмодулин", "Calmodulin"), mlck: L("MLCK", "MLCK"), myo: L("Миозин", "Myosin"), act: L("Актин", "Actin"),
    nscc: L("Катионен канал", "Cation channel"), varE: L("Холинергично окончание", "Cholinergic ending"), varI: L("Инхибиторен неврон", "Inhibitory neuron"), sgc: L("sGC", "sGC"), vipr: L("VIP рецептор", "VIP receptor"),
    kch: L("K⁺ канал", "K⁺ channel"), symp: L("Симпатиково влакно", "Sympathetic fibre"), db: L("Плътно телце", "Dense body"),
    oral: L("Орално: ACh", "Oral: ACh"), abor: L("Аборално: NO, VIP", "Aboral: NO, VIP"), bolus: L("Болус", "Bolus"), ring: L("Пръстен", "Ring"), relax: L("Отпускане", "Relaxation"), folds: L("Гънки", "Folds"),
    fund: L("Фундус", "Fundus"), body: L("Тяло", "Body"), antr: L("Антрум", "Antrum"), pyl: L("Пилор", "Pylorus"), duo: L("Дуоденум", "Duodenum"), eso: L("Хранопровод", "Oesophagus"), gas: L("Въздух", "Gas"),
    icell: L("I-клетки: CCK", "I cells: CCK"), refl: L("Ентерогастрален рефлекс", "Enterogastric reflex"), secr: L("Секретин", "Secretin"),
    jej: L("Дуоденум и йеюнум", "Duodenum and jejunum"), ile: L("Илеум", "Ileum"), mesn: L("Мезентериум", "Mesentery"), mmc: L("MMC, фаза III", "MMC, phase III"), motl: L("Мотилин", "Motilin"), perMin: L("/min", "/min"),
    // HUD и статистики
    sF: L("Честота на бавните вълни", "Slow-wave frequency"), sT: L("Период", "Period"), sVm: L("Мембранен потенциал", "Membrane potential"), sVb: L("Изходно ниво", "Baseline"), sVpk: L("Връх на вълната", "Wave peak"),
    sSpk: L("Пикови потенциали", "Spike potentials"), on: L("да", "yes"), off: L("не", "no"), sForce: L("Сила на съкращението", "Contraction force"), sFpk: L("Върхова сила", "Peak force"), sAch: L("Парасимпатиков тонус", "Parasympathetic tone"),
    sSym: L("Симпатиков тонус", "Sympathetic tone"), sDuty: L("Време над прага", "Time above threshold"), sV: L("Обем в стомаха", "Gastric volume"), sRate: L("Изпразване", "Emptying"), sGs: L("Антрална помпа", "Antral pump"),
    sTm: L("След храненето", "After the meal"), sFat: L("Мазнини в дуоденума", "Fat in the duodenum"), sBrake: L("Дуоденална спирачка", "Duodenal brake"), sLeft: L("Задържано", "Retained"), sReg: L("Участък", "Region"),
    rSt: L("стомах", "stomach"), rDu: L("дуоденум", "duodenum"), rIl: L("илеум", "ileum"), thr: L("праг −40 mV", "threshold −40 mV"), fasting: L("на гладно", "fasting"), sub0: L("под прага", "below threshold"),
    rel: L("отн. ед.", "rel. units"), wave: L("вълна", "wave")
  };

  // етапи: [заглавие bg, en, кратко bg, en, значка, текст bg, en]
  const SD = [
    ["ICC: пейсмейкърът на бавните вълни", "ICC: the slow-wave pacemaker", "Кахал", "Cajal", "3/min",
      "Интерстициалните клетки на Кахал ритмично освобождават Ca²⁺ от ретикулума. Ca²⁺ отваря хлорните канали <b>ANO1</b>, Cl⁻ излиза и мембраната се деполяризира. Токът минава през процепните контакти в гладкия мускул — това е <b>бавната вълна</b>.",
      "The interstitial cells of Cajal rhythmically release Ca²⁺ from the reticulum. Ca²⁺ opens the <b>ANO1</b> chloride channels, Cl⁻ leaves and the membrane depolarises. The current passes through gap junctions into the smooth muscle — this is the <b>slow wave</b>."],
    ["Над −40 mV: пикове, Ca²⁺, съкращение", "Above −40 mV: spikes, Ca²⁺, contraction", "Пикове", "Spikes", "праг ≈ −40 mV",
      "Ацетилхолинът (M₃ рецептори) и разтягането вдигат изходното ниво. Когато върхът на вълната мине около −40 mV, L-тип Ca²⁺ каналите се отварят и се появяват <b>пикови потенциали</b>. Ca²⁺ свързва калмодулина, той активира MLCK и фосфорилираният миозин скъсява клетката.",
      "Acetylcholine (M₃ receptors) and stretch raise the baseline. When the wave peak passes about −40 mV, the L-type Ca²⁺ channels open and <b>spike potentials</b> appear. Ca²⁺ binds calmodulin, which activates MLCK, and the phosphorylated myosin shortens the cell."],
    ["Отпускане: NO, VIP и симпатикус", "Relaxation: NO, VIP and sympathetic tone", "Отпускане", "Relaxation", "cGMP",
      "Инхибиторните ентерални неврони отделят <b>NO</b> и VIP. NO активира разтворимата гуанилатциклаза: cGMP понижава Ca²⁺ и активира миозин-фосфатазата. Норадреналинът хиперполяризира мембраната и потиска ентералните неврони — вълните продължават, но остават под прага.",
      "Inhibitory enteric neurons release <b>NO</b> and VIP. NO activates soluble guanylate cyclase: cGMP lowers Ca²⁺ and activates myosin phosphatase. Noradrenaline hyperpolarises the membrane and suppresses the enteric neurons — the waves continue but stay below threshold."],
    ["Перисталтичен рефлекс: закон на червата", "Peristaltic reflex: the law of the gut", "Перисталтика", "Peristalsis", "ACh ↑ · NO ↓",
      "Разтягането от хапката активира сетивни неврони на миентеричния плексус. Над нея (орално) холинергичните неврони съкращават циркулярния слой, под нея (аборално) NO и VIP го отпускат. Пръстенът се движи напред с 0,5–2 cm/s.",
      "Stretch by the bolus activates sensory neurons of the myenteric plexus. Above it (orally) cholinergic neurons contract the circular layer; below it (aborally) NO and VIP relax it. The ring moves forward at 0.5–2 cm/s."],
    ["Стомахът: смесване и пилорна помпа", "The stomach: mixing and the pyloric pump", "Пилорна помпа", "Pyloric pump", "няколко mL/вълна",
      "Храната отпуска фундуса (<b>рецептивна релаксация</b>, до 1,5 L). Пръстените тръгват от тялото на всеки 20 s и се засилват към антрума. При затворен пилор съдържимото се връща назад и става химус. Силните антрални вълни изтласкват по няколко mL в дуоденума.",
      "Food relaxes the fundus (<b>receptive relaxation</b>, up to 1.5 L). Rings start in the body every 20 s and strengthen towards the antrum. With the pylorus closed the contents are pushed back and become chyme. Strong antral waves push a few mL at a time into the duodenum."],
    ["Дуоденалната спирачка: CCK и рефлекси", "The duodenal brake: CCK and reflexes", "Спирачка", "Brake", "мазнини → CCK",
      "Мазнините, киселината и високият осмоларитет в дуоденума освобождават <b>CCK</b> и секретин и задействат <b>ентерогастралния рефлекс</b>. Антралната помпа отслабва, пилорът се стяга — стомахът подава толкова химус, колкото червото може да преработи.",
      "Fat, acid and high osmolarity in the duodenum release <b>CCK</b> and secretin and trigger the <b>enterogastric reflex</b>. The antral pump weakens and the pylorus tightens — the stomach delivers only as much chyme as the intestine can process."],
    ["Тънко черво: сегментация и MMC", "Small intestine: segmentation and the MMC", "Сегментация", "Segmentation", "12 → 8–9/min",
      "В дуоденума бавните вълни са 12/min, в илеума 8–9/min. Сегментиращите пръстени разбъркват химуса с ензимите. Химусът стига до илеоцекалната клапа за 3–5 h. На гладно на всеки ≈ 90 min минава <b>мигриращ моторен комплекс</b>, задействан от мотилин.",
      "In the duodenum the slow waves run at 12/min, in the ileum at 8–9/min. Segmenting rings mix the chyme with the enzymes. Chyme reaches the ileocaecal valve in 3–5 h. During fasting a <b>migrating motor complex</b>, triggered by motilin, passes about every 90 min."]
  ];
  const STG = SD.map((a, i) => { L(a[0], a[1]); L(a[2], a[3]); L(a[5], a[6]); EN["#. " + a[0]] = "#. " + a[1]; [a[4], String(i + 1)].forEach(n => { EN[n + ". " + a[0]] = n + ". " + a[1]; EN[n + ". " + a[2]] = n + ". " + a[3]; EN["<span>" + n + "</span>" + a[2]] = "<span>" + n + "</span>" + a[3]; }); return { t: a[0], short: a[2], badge: a[4], d: a[5] }; });
  L("праг ≈ −40 mV", "threshold ≈ −40 mV"); L("няколко mL/вълна", "a few mL/wave"); L("мазнини → CCK", "fat → CCK");

  // „В 3D:“ — какво се движи и кое е опростено
  const MZD = [
    L("В 3D: блок от стената на стомаха, слоевете са отпрепарирани стъпаловидно откъм серозата (1 деление ≈ 0,1 mm). Цветът на мускула следва Vm; закъснението на вълната по блока е усилено. Клетките на Кахал са увеличени ≈ 6×; горе — една клетка с ANO1 (процедурен модел). Косият слой не е показан.",
      "In 3D: a block of the gastric wall with the layers dissected stepwise from the serosal side (1 unit ≈ 0.1 mm). Muscle colour follows Vm; the wave delay across the block is exaggerated. The cells of Cajal are enlarged ≈ 6×; above — a single cell with ANO1 (procedural model). The oblique layer is not shown."),
    L("В 3D: участък от мембраната на гладкомускулна клетка в nm (клетката е ≈ 5 × 200 µm). Брой ACh и Na⁺ ∝ ACh тонуса; Ca²⁺ влиза само при Vm над −40 mV, със скорост ∝ пиковете. Плътните телца се приближават ∝ силата (до 20 %). Cav1.1 и GPCR–Gs са заместители на Cav1.2 и M₃–Gq.",
      "In 3D: a patch of smooth-muscle membrane in nm (the cell is ≈ 5 × 200 µm). The number of ACh and Na⁺ ∝ ACh tone; Ca²⁺ enters only with Vm above −40 mV, at a rate ∝ the spikes. The dense bodies approach each other ∝ force (up to 20 %). Cav1.1 and GPCR–Gs stand in for Cav1.2 and M₃–Gq."),
    L("В 3D: същата клетка. NO минава през мембраната без рецептор и активира sGC; VIP се свързва с рецептор. Броят на норадреналина и на излизащия K⁺ ∝ симпатиковия тонус. NO и VIP са сценарий (не са в модела), sGC е процедурен модел.",
      "In 3D: the same cell. NO crosses the membrane without a receptor and activates sGC; VIP binds a receptor. The number of noradrenaline and of leaving K⁺ ∝ sympathetic tone. NO and VIP are a scenario (not in the model); sGC is a procedural model."),
    L("В 3D: сегмент от тънко черво (≈ 2,5 cm) с отворена стена; оралният край е вляво. Дълбочината на пръстена ∝ върховата сила; под прага няма пръстен и болусът стои. Плексусът е показан върху външната повърхност (реално е между двата мускулни слоя).",
      "In 3D: a segment of small intestine (≈ 2.5 cm) with the wall opened; the oral end is on the left. Ring depth ∝ peak force; below threshold there is no ring and the bolus stays. The plexus is drawn on the outer surface (in reality it lies between the two muscle layers)."),
    L("В 3D: стомах и дуоденум (BodyParts3D) във фронтален разрез. Нивото на химуса ∝ обема, дълбочината на пръстена ∝ антралната помпа, частиците през пилора ∝ скоростта на изпразване. Рецептивната релаксация е показана само като размер на фундуса.",
      "In 3D: stomach and duodenum (BodyParts3D) in a frontal cut. Chyme level ∝ volume, ring depth ∝ the antral pump, particles through the pylorus ∝ emptying rate. Receptive relaxation is shown only as the size of the fundus."),
    L("В 3D: същият стомах. Светенето на лигавицата на дуоденума и броят CCK ∝ мазнините; пулсовете по нервната дъга ∝ мазнините; отворът на пилора ∝ спирачката. Хормоните пътуват с кръвта — дъгите са условен път.",
      "In 3D: the same stomach. The glow of the duodenal mucosa and the number of CCK ∝ fat; pulses along the nerve arc ∝ fat; the pyloric opening ∝ the brake. Hormones travel in the blood — the arcs are a schematic route."),
    L("В 3D: бримки на тънкото черво (процедурен модел) с мезентериум. Проксималната половина се свива с 12/min, дисталната с 8,5/min (по времето на модела); дълбочината ∝ върховата сила. MMC се показва само на гладно при празен стомах и е сценарий.",
      "In 3D: loops of small intestine (procedural model) with mesentery. The proximal half contracts at 12/min, the distal half at 8.5/min (model time); depth ∝ peak force. The MMC appears only during fasting with an empty stomach and is a scenario.")
  ];
  // легенда: ключ → [цвят(ове), надпис, форма]
  const LR = {
    icc: [C.icc, L("клетки на Кахал (ICC)", "cells of Cajal (ICC)")], neu: [C.neu, L("ентерални неврони", "enteric neurons")],
    vm: [[C.vLo, C.vHi], L("Vm на мускула: −60 → −35 mV", "muscle Vm: −60 → −35 mV"), "box"], ca: [C.ca, L("Ca²⁺", "Ca²⁺")], cl: [C.cl, L("Cl⁻ (по-едър)", "Cl⁻ (larger)")],
    ano: [[C.ano, C.cx], L("ANO1 · процепни контакти", "ANO1 · gap junctions"), "box"], lay: [[C.muc, C.sub, C.circ], L("лигавица, подлигавица, мускул", "mucosa, submucosa, muscle"), "box"],
    ach: [C.ach, L("ацетилхолин", "acetylcholine")], na: [C.na, L("Na⁺", "Na⁺")],
    rec: [[C.m3, C.lca, C.nscc], L("M₃ · L-тип Ca²⁺ канал · катионен канал", "M₃ · L-type Ca²⁺ channel · cation channel"), "box"],
    cmk: [[C.cam, C.mlck], L("калмодулин · MLCK", "calmodulin · MLCK"), "box"], fil: [[C.myo, C.act], L("миозин · актин", "myosin · actin"), "box"],
    memN: [[C.mem, C.neu], L("мембрана · нервно окончание", "membrane · nerve ending"), "box"],
    no: [C.no, L("NO", "NO")], vip: [C.vip, L("VIP", "VIP")], ne: [C.ne, L("норадреналин", "noradrenaline")], k: [C.k, L("K⁺", "K⁺")],
    relP: [[C.sgc, C.vipr, C.kch], L("sGC · VIP рецептор · K⁺ канал", "sGC · VIP receptor · K⁺ channel"), "box"],
    chy: [C.chyme, L("храна и химус", "food and chyme")], wallT: [[C.wall, C.circ], L("стена: сероза и мускул в среза", "wall: serosa and muscle in the cut"), "box"],
    nov: [[C.no, C.vip], L("NO · VIP", "NO · VIP")], organ: [[C.wall, C.mucI], L("стомах и дуоденум (BodyParts3D)", "stomach and duodenum (BodyParts3D)"), "box"],
    cck: [C.cck, L("CCK и I-клетки", "CCK and I cells")], sec: [C.sec, L("секретин (по-дребен)", "secretin (smaller)")], nerve: [C.neu, L("нервна дъга (вагус, плексус)", "nerve arc (vagus, plexus)"), "box"],
    gut: [[C.duo, C.mes], L("черво и мезентериум", "intestine and mesentery"), "box"], mot: [C.mot, L("мотилин (само на гладно)", "motilin (fasting only)")]
  };
  const LEGS = [["icc", "neu", "vm", "ca", "cl", "ano", "lay"], ["ach", "na", "ca", "rec", "cmk", "fil", "memN"], ["no", "vip", "ne", "k", "ca", "relP", "memN"],
    ["chy", "ach", "nov", "neu", "wallT"], ["organ", "chy"], ["organ", "chy", "cck", "sec", "nerve"], ["gut", "chy", "mot"]];
  const sw = (c, sh) => (Array.isArray(c) ? c : [c]).map(x => `<i class="${sh || "dot"}" style="background:${x}"></i>`).join("");
  Object.keys(LR).forEach(k => { const [c, bg, sh] = LR[k], i = sw(c, sh), i1 = sw(Array.isArray(c) ? c[0] : c, sh); EN[i + bg] = i + EN[bg]; EN[i1 + bg] = i1 + EN[bg]; });   // и с една мостра (първоначалната легенда на stageViewer)

  // ---------- MOCK (spec.json → mock) + бавна вариация със същите имена ----------
  const MOCKV = { V: 510.9, tm: 34.13, ph: 2.275, ten: 0.4238, Vm: -36.43, sq: 0, t: 45.5, spk: 4.627, rate: 2.163, gs: 0.4637, f: 3, Tsw: 20, st: 5.109, Vb: -47.29, Vpk: -36.29, Vmin: -58.29, over: 3.709, spikeOn: 1, spkHz: 1.4,
    duty: 0.2694, Vtr: -31.8, force: 25.43, Fpk: 27.82, brake: 0.83, kE: 0.004234, Vfrac: 0.8515 };
  const T0 = now();
  function MOCK() {
    const o = Object.assign({}, MOCKV), t = (now() - T0) * 4; o.t = t; o.ph = t * o.f / 60; o.Vm = o.Vb + 11 * Math.sin(TAU * o.ph);
    o.spk = o.Vm > -40 ? (o.Vm + 40) * 1.6 * Math.abs(Math.sin(TAU * 0.7 * t)) : 0; o.Vtr = o.Vm + o.spk; o.ten = 0.3 + 0.16 * Math.sin(TAU * (o.ph - 0.12)); o.force = Math.min(100, 60 * o.ten);
    o.tm = 34.13 + 0.75 * t; o.V = Math.max(0, 510.9 - 2.1 * 0.75 * t); o.Vfrac = o.V / 600; o.p = { reg: 0, ach: 45, sym: 10, meal: 600, fat: 20, ev: "meal" }; return o;
  }
  function defGet() {
    try { const S = window.__S && window.__S[ID], M = window.__M && window.__M[ID]; if (S && S.s && M && M.derived) return Object.assign({}, S.s, M.derived(S.s, S.p), { p: S.p }); } catch (e) { /* MOCK */ }
    return MOCK();
  }

  // ---------- шейдъри ----------
  const NOISE = `float e3h(vec3 p){p=fract(p*.3183099+.1);p*=17.;return fract(p.x*p.y*p.z*(p.x+p.y+p.z));}
float e3n(vec3 x){vec3 i=floor(x),f=fract(x);f=f*f*(3.-2.*f);return mix(mix(mix(e3h(i),e3h(i+vec3(1,0,0)),f.x),mix(e3h(i+vec3(0,1,0)),e3h(i+vec3(1,1,0)),f.x),f.y),mix(mix(e3h(i+vec3(0,0,1)),e3h(i+vec3(1,0,1)),f.x),mix(e3h(i+vec3(0,1,1)),e3h(i+vec3(1,1,1)),f.x),f.y),f.z);}
float e3f(vec3 p){float a=.5,s=0.;for(int i=0;i<4;i++){s+=a*e3n(p);p*=2.07;a*=.5;}return s;}`;
  const OUTF = "gl_FragColor = vec4( outgoingLight, diffuseColor.a );";   // r128
  let MID = 0;
  /* процедурен материал: шум по цвета, грапавостта и нормалите, подповърхностна мекота.
     o.ani — анизотропия на шума (влакна), o.ves — фини съдове, o.fres:[a0,a1] — прозрачност по Френел,
     o.U/vd/vn/vt/fd/fc/fe — униформи и GLSL добавки (деформация във върховия шейдър, слой за физиология във фрагментния) */
  function pMat(ctx, hex, o) {
    o = o || {}; const T = ctx.T, REAL = ctx.real, low = ctx.low, bump = o.bump == null ? 0.25 : o.bump, FR = o.fres ? 1 : 0, id = ++MID;
    const m = new T.MeshPhysicalMaterial({ color: lin(T, hex).multiplyScalar(o.k != null ? o.k : (FR ? 1.6 : 1) * (ctx.pk || 0.25)), roughness: o.ro != null ? o.ro : 0.55, metalness: 0, clearcoat: REAL && !low ? (o.cc != null ? o.cc : 0.35) : 0, clearcoatRoughness: 0.28,
      envMapIntensity: REAL ? (o.env != null ? o.env : 0.55) : 0.15, transparent: !!(o.tr || FR), opacity: o.op != null ? o.op : 1, depthWrite: o.dw != null ? o.dw : !(o.tr || FR), side: o.side || T.FrontSide });
    if (o.em) { m.emissive = lin(T, o.em); m.emissiveIntensity = o.ei || 0; }
    if (o.clip) m.clippingPlanes = o.clip;
    const a = o.ani || [1, 1, 1];
    const U = m.userData.U = Object.assign({ uNs: { value: o.ns || 0.5 }, uNa: { value: o.na != null ? o.na : 0.25 }, uSss: { value: (o.sss != null ? o.sss : 0.14) * 0.45 }, uA0: { value: FR ? o.fres[0] : 1 }, uA1: { value: FR ? o.fres[1] : 1 },
      uVes: { value: o.ves || 0 }, uAni: { value: new T.Vector3(a[0], a[1], a[2]) } }, o.U || {});
    m.onBeforeCompile = sh => {
      Object.assign(sh.uniforms, U);
      sh.vertexShader = sh.vertexShader.replace("#include <common>", "#include <common>\nvarying vec3 vMP;\n" + (o.vd || ""))
        .replace("#include <beginnormal_vertex>", "#include <beginnormal_vertex>\n" + (o.vn || ""))
        .replace("#include <begin_vertex>", "#include <begin_vertex>\n#ifdef USE_INSTANCING\nvMP=(instanceMatrix*vec4(position,1.)).xyz;\n#else\nvMP=position;\n#endif\n" + (o.vt || ""));
      let f = sh.fragmentShader.replace("#include <common>", "#include <common>\nuniform float uNs,uNa,uSss,uA0,uA1,uVes;uniform vec3 uAni;varying vec3 vMP;\n" + NOISE + "\n" + (o.fd || ""))
        .replace("#include <color_fragment>", "#include <color_fragment>\n{vec3 q=vMP*uAni*uNs;float n=e3f(q),n2=e3f(q*.27+7.1);diffuseColor.rgb*=1.-uNa*.5+uNa*n;diffuseColor.rgb=mix(diffuseColor.rgb,diffuseColor.rgb*vec3(.72,.5,.6),smoothstep(.45,.85,n2)*.3);"
          + "if(uVes>0.){float v=abs(e3f(vMP*uNs*.42+11.3)-.47),v2=abs(e3f(vMP*uNs*1.1+3.7)-.47);diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.2,.02,.04),clamp((1.-smoothstep(.0,.02,v))*uVes+(1.-smoothstep(.0,.012,v2))*uVes*.45,0.,1.));}"
          + (o.fc || "") + "}")
        .replace("#include <roughnessmap_fragment>", "#include <roughnessmap_fragment>\nroughnessFactor=clamp(roughnessFactor*(.7+.6*e3f(vMP*uAni*uNs*1.7+3.3)),.06,1.);");
      if (bump > 0) f = f.replace("#include <normal_fragment_maps>", `#include <normal_fragment_maps>
{vec3 p=vMP*uAni*uNs*3.;float c=e3n(p),dx=e3n(p+vec3(.4,0.,0.))-c,dy=e3n(p+vec3(0.,.4,0.))-c;normal=normalize(normal-vec3(dx,dy,0.)*${bump.toFixed(2)});}`);
      f = f.replace(OUTF, "{float fr=1.-abs(dot(normal,normalize(vViewPosition)));outgoingLight+=diffuseColor.rgb*uSss*(.3+.7*fr*fr);" + (FR ? "diffuseColor.a*=mix(uA0,uA1,fr*fr);" : "") + (o.edge ? "outgoingLight*=1.-" + o.edge.toFixed(2) + "*fr*fr;" : "") + (o.fe || "") + "}\n" + OUTF);
      sh.fragmentShader = f;
    };
    const key = "gmM" + (o.key || (o.vt || o.fc || o.fd || o.fe || o.vn ? "u" + id : "")) + (REAL ? 1 : 0) + (low ? 1 : 0) + FR + (o.clip ? o.clip.length : 0) + bump.toFixed(2) + (o.edge ? "e" + o.edge.toFixed(2) : "");
    m.customProgramCacheKey = () => key;
    return m;
  }
  // „капачка“ на среза: задните стени се боядисват с тъканта в равнината на среза (P = пресечна точка на лъча с равнината) → срезът има дебелина
  function capPatch(m, key, U, glsl) {
    const f0 = m.onBeforeCompile, k0 = m.customProgramCacheKey;
    m.onBeforeCompile = (sh, r) => { f0.call(m, sh, r); Object.assign(sh.uniforms, U);
      sh.vertexShader = sh.vertexShader.replace("#include <common>", "#include <common>\nvarying vec3 vWq;").replace("#include <project_vertex>", "#include <project_vertex>\nvWq=(modelMatrix*vec4(transformed,1.)).xyz;");
      sh.fragmentShader = sh.fragmentShader.replace("#include <common>", "#include <common>\nvarying vec3 vWq;uniform vec3 uPn;uniform float uPd;\n").replace("void main() {", glsl + "\nvoid main() {")
        .replace("#include <emissivemap_fragment>", "#include <emissivemap_fragment>\nif(!gl_FrontFacing){vec3 ro=cameraPosition,rd=normalize(vWq-ro);float tt=(uPd-dot(uPn,ro))/dot(uPn,rd);vec3 P=ro+rd*tt;float rf=.5;diffuseColor.rgb=capCol(P,rf);roughnessFactor=rf;normal=normalize((viewMatrix*vec4(uPn,0.)).xyz);}"); };
    m.customProgramCacheKey = () => k0.call(m) + "|cap" + key; m.side = THREE.DoubleSide; m.needsUpdate = true; return m;
  }

  // ---------- геометрия ----------
  const M4 = (T, x, y, z, rx, rz, sx, sy, sz, ry) => new T.Matrix4().compose(new T.Vector3(x, y, z), new T.Quaternion().setFromEuler(new T.Euler(rx || 0, ry || 0, rz || 0)), new T.Vector3(sx || 1, sy || sx || 1, sz || sx || 1));
  function mergeG(T, parts) {
    const P = [], N = [];
    parts.forEach(([g0, mat]) => { const g = g0.index ? g0.toNonIndexed() : g0; if (mat) g.applyMatrix4(mat); const p = g.attributes.position.array, n = g.attributes.normal.array; for (let i = 0; i < p.length; i++) { P.push(p[i]); N.push(n[i]); } if (g !== g0) g.dispose(); g0.dispose(); });
    const G = new T.BufferGeometry(); G.setAttribute("position", new T.Float32BufferAttribute(P, 3)); G.setAttribute("normal", new T.Float32BufferAttribute(N, 3)); return G;
  }
  function lump(T, r, sx, sy, sz, seed, det) {   // буца (клетка, домен): сфера с нискочестотен релеф
    const d = det == null ? 2 : det, g = new T.SphereGeometry(r, d >= 3 ? 30 : d === 2 ? 20 : 12, d >= 3 ? 20 : d === 2 ? 14 : 8), p = g.attributes.position, R = RNG(seed), a = [R() * 9, R() * 9, R() * 9], v = new T.Vector3();
    for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i); const n = v.clone().normalize(), k = 1 + 0.13 * Math.sin(n.x * 4.1 + a[0]) * Math.sin(n.y * 3.7 + a[1]) + 0.08 * Math.sin(n.z * 6.3 + a[2] + n.x * 3); v.multiplyScalar(k); p.setXYZ(i, v.x * sx, v.y * sy, v.z * sz); }
    g.computeVertexNormals(); return g;
  }
  function rbox(T, w, h, d, r, sx, sy, sz) {   // кутия със заоблени ръбове
    const g = new T.BoxGeometry(w, h, d, sx || 8, sy || 8, sz || 6), p = g.attributes.position, n = g.attributes.normal, v = new T.Vector3(), c = new T.Vector3();
    const hw = w / 2 - r, hh = h / 2 - r, hd = d / 2 - r;
    for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i); c.set(clamp(v.x, -hw, hw), clamp(v.y, -hh, hh), clamp(v.z, -hd, hd)); v.sub(c); if (v.lengthSq() > 1e-10) { v.normalize(); n.setXYZ(i, v.x, v.y, v.z); v.multiplyScalar(r); } v.add(c); p.setXYZ(i, v.x, v.y, v.z); }
    return g;
  }
  const hel = (T, x, z, h, rx, rz, y, r) => [new T.CylinderGeometry(r || 0.55, r || 0.55, h, 8, 1), M4(T, x, y || 0, z, rx, rz)];
  // процедурни белтъци (nm; извънклетъчната страна е +y): същата топология като структурите
  function protGeo(T, kind) {
    const H = [];
    if (kind === "gpcr") { for (let i = 0; i < 7; i++) { const a = i / 7 * TAU; H.push(hel(T, Math.cos(a) * 1.4, Math.sin(a) * 1.4, 5.2, 0.2 * Math.sin(a), 0.2 * Math.cos(a), -0.6)); } H.push([lump(T, 1.2, 1.3, 0.7, 1.2, 10), M4(T, 0.2, 2.4, 0)]); return mergeG(T, H); }
    if (kind === "gq") return mergeG(T, [[lump(T, 2.6, 1.2, 1, 1.1, 50), M4(T, 1, -5.2, 0)], [lump(T, 2.4, 1, 1.1, 1, 51), M4(T, -0.4, -6.2, 2.2)], [lump(T, 1.1, 1, 1.6, 1, 52), M4(T, -1.2, -5.5, 3.2)]]);
    if (kind === "plc") return mergeG(T, [[lump(T, 3.2, 1.3, 0.75, 1.4, 60), M4(T, 0, 0, 0)], [lump(T, 1.8, 1, 1, 1, 61), M4(T, 3.2, 0.6, 1.4)]]);
    if (kind === "nscc") { for (let i = 0; i < 4; i++) { const a = i / 4 * TAU + 0.4; H.push([lump(T, 1.6, 0.9, 1.9, 0.9, 20 + i), M4(T, Math.cos(a) * 1.5, -0.4, Math.sin(a) * 1.5)]); } return mergeG(T, H); }
    if (kind === "cav") { for (let i = 0; i < 4; i++) { const a = i / 4 * TAU; H.push([lump(T, 2.5, 1, 1.5, 1, 30 + i), M4(T, Math.cos(a) * 2.5, 0, Math.sin(a) * 2.5)]); } H.push([lump(T, 3.6, 1.3, 0.9, 1.2, 35), M4(T, 1.5, 5.2, 0.5)], [lump(T, 3, 1.2, 1, 1, 36), M4(T, -1, -7.5, 1)]); return mergeG(T, H); }
    if (kind === "kch") return mergeG(T, [[lump(T, 2.9, 1, 0.85, 1, 9), M4(T, 0, 0, 0)], [new T.TorusGeometry(2.6, 1.5, 8, 16), M4(T, 0, -5.6, 0, Math.PI / 2)]]);
    if (kind === "cam") return mergeG(T, [[lump(T, 1.5, 1, 1, 1, 40), M4(T, 0, 0, 1.9)], [lump(T, 1.5, 1, 1, 1, 41), M4(T, 0, -0.6, -1.9)], [new T.CylinderGeometry(0.4, 0.4, 2.4, 6), M4(T, 0, -0.3, 0, Math.PI / 2)]]);
    if (kind === "mlck") return mergeG(T, [[lump(T, 2.6, 1.25, 0.9, 0.95, 70), M4(T, 0, 0, 0)], [lump(T, 1.5, 1, 1, 1, 71), M4(T, 2.6, -0.8, 0.3)]]);
    if (kind === "sgc") return mergeG(T, [[lump(T, 3, 0.85, 1.25, 0.9, 80), M4(T, -1.9, 0, 0)], [lump(T, 3, 0.85, 1.2, 0.9, 81), M4(T, 1.9, 0.2, 0.3)], [lump(T, 1.9, 1.2, 0.8, 1, 82), M4(T, 0, 4.6, 0)], [new T.CylinderGeometry(0.7, 0.7, 3, 7), M4(T, -0.6, 2.4, 0)], [new T.CylinderGeometry(0.7, 0.7, 3, 7), M4(T, 0.6, 2.4, 0)]]);
    if (kind === "ano") return mergeG(T, [[lump(T, 2.2, 0.85, 1.35, 1, 90), M4(T, -1.7, 0, 0)], [lump(T, 2.2, 0.85, 1.35, 1, 91), M4(T, 1.7, 0, 0)], [lump(T, 1.5, 1.1, 0.8, 1, 92), M4(T, -1.9, -2.9, 0)], [lump(T, 1.5, 1.1, 0.8, 1, 93), M4(T, 1.9, -2.9, 0)]]);
    if (kind === "cx") return new T.CylinderGeometry(0.65, 0.65, 6, 6, 1).translate(1.9, 0, 0);
    if (kind === "s1") return mergeG(T, [[lump(T, 0.45, 1, 0.8, 1.4, 95, 1), M4(T, 0, 0, 0.4)], [new T.CylinderGeometry(0.16, 0.2, 1, 6), M4(T, 0, 0, -0.5, Math.PI / 2)]]);
    if (kind === "actin") return lump(T, 0.9, 1, 0.75, 1, 97, 1);
    return lump(T, 2, 1, 1, 1, 99);
  }
  const PDB = { gpcr: ["m/mol/gpcr_r.txt"], gq: ["m/mol/gpcr_ga.txt", "m/mol/gpcr_gb.txt", "m/mol/gpcr_gg.txt"], plc: ["m/mol/sm_plc_b.txt"], nscc: ["m/mol/chan_all.txt"], cav: ["m/mol/cm_cav_a.txt", "m/mol/cm_cav_b.txt"],
    kch: ["m/mol/cm_kir_x.txt"], cam: ["m/mol/cam_n.txt", "m/mol/cam_c.txt"], mlck: ["m/mol/enz_all.txt"], cx: ["m/mol/cx26.txt"], s1: ["m/mol/s1.txt"], actin: ["m/mol/gactin.txt"] };
  // молекули: топки по скелета (относителни размери)
  const MOLS = {
    ion: [[0.62, 0, 0, 0]], big: [[0.85, 0, 0, 0]], no: [[0.5, -0.3, 0, 0], [0.46, 0.34, 0, 0]],
    ach: [[0.4, 0, 0, 0], [0.3, 0.5, 0.25, 0], [0.3, -0.5, 0.25, 0], [0.3, 0, -0.5, 0.2], [0.32, 0.1, 0.55, -0.45], [0.34, 0.25, 1.05, -0.8], [0.3, -0.25, 1.5, -0.6]],
    ne: [[0.42, 0, 0, 0], [0.42, 0.6, 0.35, 0], [0.42, 0.6, -0.35, 0], [0.3, -0.6, 0.3, 0.1], [0.3, -1.1, 0.05, 0.3], [0.28, 1.15, 0.6, 0], [0.28, 1.15, -0.6, 0]],
    pep: [[0.36, -1.5, 0, 0], [0.36, -1.0, 0.35, 0.1], [0.36, -0.45, 0.05, -0.1], [0.36, 0.1, 0.4, 0.1], [0.36, 0.65, 0.1, 0.25], [0.36, 1.2, 0.4, 0], [0.36, 1.7, 0.05, -0.2]],
    chy: [[0.6, 0, 0, 0], [0.42, 0.5, 0.3, 0.1], [0.38, -0.42, 0.25, -0.25], [0.3, 0.1, -0.5, 0.3]]
  };
  function molGeo(T, kind, size, seg) {
    const P = [], N = [];
    MOLS[kind].forEach(([r, x, y, z]) => { const g = new T.SphereGeometry(r * size, seg, Math.max(5, Math.round(seg * 0.7))).toNonIndexed(), p = g.attributes.position.array, n = g.attributes.normal.array;
      for (let i = 0; i < p.length; i += 3) { P.push(p[i] + x * size, p[i + 1] + y * size, p[i + 2] + z * size); N.push(n[i], n[i + 1], n[i + 2]); } g.dispose(); });
    const g = new T.BufferGeometry(); g.setAttribute("position", new T.Float32BufferAttribute(P, 3)); g.setAttribute("normal", new T.Float32BufferAttribute(N, 3)); return g;
  }

  // ---------- частици: InstancedMesh с курсор (без заемане на памет в кадъра) ----------
  function mInst(ctx, sc, geo, mat, N) { const T = ctx.T, m = new T.InstancedMesh(geo, mat, N); m.instanceMatrix.setUsage(T.DynamicDrawUsage); m.count = 0; m.frustumCulled = false; m.userData.N = N; m.userData.c = 0; sc.g.add(m); sc.ims.push(m); return m; }
  function molMesh(ctx, sc, kind, hex, N, size, o) {
    const T = ctx.T, m = new T.MeshPhysicalMaterial({ color: lin(T, hex).multiplyScalar(((o && o.k) || 1) * (ctx.mk || 0.72)), roughness: (o && o.ro) || 0.8, metalness: 0, envMapIntensity: ctx.real ? 0.12 : 0.08 });
    if (o && o.clip) m.clippingPlanes = o.clip;
    return mInst(ctx, sc, o && o.geo ? o.geo : molGeo(T, kind, size, ctx.low ? 7 : 10), m, N);
  }
  function put(ctx, im, x, y, z, s, rx, ry) { const u = im.userData; if (u.c >= u.N || s <= 1e-4) return; ctx._q.setFromEuler(ctx._eu.set(rx || 0, ry || 0, 0)); ctx._s.set(s, s, s); ctx._m.compose(ctx._v.set(x, y, z), ctx._q, ctx._s); im.setMatrixAt(u.c++, ctx._m); }
  function flush(sc) { for (let i = 0; i < sc.ims.length; i++) { const im = sc.ims[i]; im.count = im.userData.c; im.userData.c = 0; im.instanceMatrix.needsUpdate = true; } }
  // път: таблица от точки по Catmull–Rom (изчислена веднъж от котвите на геометрията)
  function mkPath(T, pts, ns) { const crv = new T.CatmullRomCurve3(pts.map(p => (p.isVector3 ? p : new T.Vector3(p[0], p[1], p[2]))), false, "centripetal"), n = ns || 40, a = new Float32Array(3 * (n + 1)), v = new T.Vector3();
    for (let i = 0; i <= n; i++) { crv.getPoint(i / n, v); a[3 * i] = v.x; a[3 * i + 1] = v.y; a[3 * i + 2] = v.z; } return { a, n, crv }; }
  function pAt(tab, u, out) { const f = clamp(u, 0, 1) * tab.n, i = Math.min(tab.n - 1, f | 0), k = f - i, a = tab.a, j = 3 * i; return out.set(a[j] + (a[j + 3] - a[j]) * k, a[j + 1] + (a[j + 4] - a[j + 1]) * k, a[j + 2] + (a[j + 5] - a[j + 2]) * k); }
  // поток: n частици по пътя (n може да е дробно); jit — разсейване напречно; u0..u1 — отсечка от пътя
  function run(ctx, im, tab, n, tt, s, jit, seed, u0, u1) {
    if (!tab || n <= 0) return; const N = Math.ceil(n), a = ctx._a; u0 = u0 || 0; u1 = u1 == null ? 1 : u1;
    for (let k = 0; k < N; k++) { const ph = fr(k * 0.61803 + seed * 0.371 + tt), u = u0 + (u1 - u0) * ph; pAt(tab, u, a);
      const w = (k === N - 1 ? n - (N - 1) : 1) * Math.min(1, ph * 8, (1 - ph) * 8), j = jit || 0;
      put(ctx, im, a.x + j * (hsh(k, seed) - 0.5) * 2, a.y + j * (hsh(k, seed + 1.7) - 0.5) * 2, a.z + j * (hsh(k, seed + 3.1) - 0.5) * 2, s * w, tt * 3 + k, k * 2.4 + tt); }
  }
  function tube(ctx, pts, r, hex, o) { const T = ctx.T, tab = mkPath(T, pts, 8), g = new T.TubeGeometry(tab.crv, (o && o.seg) || 28, r, (o && o.rs) || (ctx.low ? 8 : 12), false), m = new T.Mesh(g, (o && o.mat) || pMat(ctx, hex, Object.assign({ ns: 1.5, na: 0.25, bump: 0.3, ro: 0.5, cc: 0.4, sss: 0.2 }, o))); m.userData.crv = tab.crv; return m; }
  function label(ctx, txt, x, y, z, tx, ty, tz) { if (ctx.nl >= ctx.maxL) return; const k = ctx.nl++, L0 = ctx.labP[k]; ctx.leadO[k] = tx != null ? 1 : 0; if (tx != null) ctx.leadT[k].set(tx, ty, tz); L0[0] = txt; L0[1].set(x, y, z); ctx.labOut.push(L0); }
  const ease = (x, g, k, dt) => x + (g - x) * Math.min(1, k * dt);
  // фаза на модела → прираст за кадър (устойчив на нулиране и пауза)
  function dPh(st, S) { const ph = num(S.ph, 0), d = st.ph0 == null ? 0 : ph - st.ph0; st.ph0 = ph; return d > 0 && d < 0.3 ? d : 0; }
  // цвят по Vm (−65 синкав → −30 червеникав), без заемане на памет
  function vmCol(ctx, v, out) { const a = sm((v + 65) / 35); return out.copy(ctx.cLo).lerp(ctx.cHi, a); }
  // семейство белтъци: процедурна форма веднага, PDB повърхност в режим „Реалистичен“
  function protFam(ctx, g, kind, hex, n, o) {
    o = o || {}; const T = ctx.T, mat = pMat(ctx, hex, Object.assign({ ns: 0.9, na: 0.4, bump: 0.5, ro: 0.8, cc: 0, env: 0.15, sss: 0.2, edge: 0.3, k: 0.3, key: "pf", em: hex, ei: 0 }, o.m)), fam = { ims: [], n, s: o.s || 1, mat };
    const mk = geo => { const im = new T.InstancedMesh(geo, mat, n); im.instanceMatrix.setUsage(T.DynamicDrawUsage); im.frustumCulled = false; g.add(im); if (fam.ims[0]) im.instanceMatrix.array.set(fam.ims[0].instanceMatrix.array); fam.ims.push(im); return im; };
    const fb = mk(protGeo(T, kind));
    if (ctx.real && PDB[kind] && typeof MK !== "undefined" && MK.loadMesh) Promise.all(PDB[kind].map(u => MK.loadMesh(T, u))).then(gs => { if (ctx.dead) return; gs.forEach(gg => { const c = gg.clone(); if (!c.attributes.normal) c.computeVertexNormals(); mk(c); }); fb.visible = false; fam.ims.forEach(im => { im.instanceMatrix.needsUpdate = true; }); })
      .catch(e => { if (!ctx.dead) console.warn("gimot-3d:", kind, e && e.message); });
    return fam;
  }
  function fset(ctx, fam, i, x, y, z, k, rx, ry, rz) { ctx._q.setFromEuler(ctx._eu.set(rx || 0, ry || 0, rz || 0)); const s = fam.s * (k == null ? 1 : k); ctx._s.set(s, s, s); ctx._m.compose(ctx._v.set(x, y, z), ctx._q, ctx._s); for (let j = 0; j < fam.ims.length; j++) fam.ims[j].setMatrixAt(i, ctx._m); }
  const fdone = fam => { for (let j = 0; j < fam.ims.length; j++) fam.ims[j].instanceMatrix.needsUpdate = true; };

  // ================= ос на орган от мрежата =================
  // Водеща линия (няколко котви в равнината xy) → итеративно центриране по върховете (k-средни по дължината) → ос C, радиус R(u), равнина на среза (най-малки квадрати).
  // Записва атрибутите aU (място по оста 0..1), aC (точка от оста), aA (ъгъл около оста; шевът е откъм изрязаната страна).
  function axisOf(T, g, guide, n) {
    const P = g.attributes.position, N = P.count, a = P.array, m = n + 1, acc = new Float32Array(4 * m), v = new T.Vector3();
    let Cc = new Float32Array(3 * m);
    { const crv = new T.CatmullRomCurve3(guide.map(p => new T.Vector3(p[0], p[1], 0)), false, "centripetal"); for (let i = 0; i < m; i++) { crv.getPointAt(i / n, v); Cc[3 * i] = v.x; Cc[3 * i + 1] = v.y; } }
    const resample = () => { const D = new Float32Array(m), O = new Float32Array(3 * m); for (let i = 1; i < m; i++) D[i] = D[i - 1] + Math.hypot(Cc[3 * i] - Cc[3 * i - 3], Cc[3 * i + 1] - Cc[3 * i - 2], Cc[3 * i + 2] - Cc[3 * i - 1]);
      let j = 1; for (let i = 0; i < m; i++) { const d = D[n] * i / n; while (j < n && D[j] < d) j++; const k = D[j] > D[j - 1] ? clamp((d - D[j - 1]) / (D[j] - D[j - 1]), 0, 1) : 0; for (let q = 0; q < 3; q++) O[3 * i + q] = Cc[3 * j - 3 + q] + (Cc[3 * j + q] - Cc[3 * j - 3 + q]) * k; } Cc = O; };
    for (let it = 0; it < 7; it++) {
      acc.fill(0);
      for (let j = 0; j < N; j++) { const x = a[3 * j], y = a[3 * j + 1], z = a[3 * j + 2]; let b = 0, bd = 1e9; for (let i = 0; i < m; i++) { const dx = x - Cc[3 * i], dy = y - Cc[3 * i + 1], dz = it ? z - Cc[3 * i + 2] : 0, d = dx * dx + dy * dy + dz * dz; if (d < bd) { bd = d; b = i; } } acc[4 * b] += x; acc[4 * b + 1] += y; acc[4 * b + 2] += z; acc[4 * b + 3]++; }
      let zl = NaN;
      for (let i = 0; i < m; i++) { const c = acc[4 * i + 3]; if (c > 0) { if (it) for (let q = 0; q < 3; q++) Cc[3 * i + q] += (acc[4 * i + q] / c - Cc[3 * i + q]) * 0.7; else Cc[3 * i + 2] = acc[4 * i + 2] / c; zl = Cc[3 * i + 2]; } else if (!it) Cc[3 * i + 2] = zl; }
      if (!it) { for (let i = m - 1; i >= 0; i--) { if (isNaN(Cc[3 * i + 2])) Cc[3 * i + 2] = zl; else zl = Cc[3 * i + 2]; } }
      for (let s = 0; s < 2; s++) for (let i = 1; i < n; i++) for (let q = 0; q < 3; q++) Cc[3 * i + q] = 0.5 * Cc[3 * i + q] + 0.25 * (Cc[3 * i - 3 + q] + Cc[3 * i + 3 + q]);
      resample();
    }
    // равнина z = pa·x + pb·y + pc през оста
    let sx = 0, sy = 0, sz = 0, sxx = 0, sxy = 0, syy = 0, sxz = 0, syz = 0;
    for (let i = 0; i < m; i++) { const x = Cc[3 * i], y = Cc[3 * i + 1], z = Cc[3 * i + 2]; sx += x; sy += y; sz += z; sxx += x * x; sxy += x * y; syy += y * y; sxz += x * z; syz += y * z; }
    const det3 = (a1, a2, a3, b1, b2, b3, c1, c2, c3) => a1 * (b2 * c3 - b3 * c2) - a2 * (b1 * c3 - b3 * c1) + a3 * (b1 * c2 - b2 * c1), D0 = det3(sxx, sxy, sx, sxy, syy, sy, sx, sy, m);
    let pa = 0, pb = 0, pc = sz / m; if (Math.abs(D0) > 1e-6) { pa = det3(sxz, sxy, sx, syz, syy, sy, sz, sy, m) / D0; pb = det3(sxx, sxz, sx, sxy, syz, sy, sx, sz, m) / D0; pc = det3(sxx, sxy, sxz, sxy, syy, syz, sx, sy, sz) / D0; }
    pa = clamp(pa, -0.5, 0.5); pb = clamp(pb, -0.5, 0.5);
    const pl = 1 / Math.hypot(pa, pb, 1), pn = new T.Vector3(-pa * pl, -pb * pl, pl), pd = pc * pl;
    const aU = new Float32Array(N), aC = new Float32Array(3 * N), aA = new Float32Array(N), R = new Float32Array(m), Rn = new Float32Array(m), tg = new T.Vector3(), e1 = new T.Vector3(), r = new T.Vector3();
    for (let j = 0; j < N; j++) { const x = a[3 * j], y = a[3 * j + 1], z = a[3 * j + 2]; let bi = 0, bt = 0, bd = 1e9;
      for (let i = 0; i < n; i++) { const ax = Cc[3 * i], ay = Cc[3 * i + 1], az = Cc[3 * i + 2], dx = Cc[3 * i + 3] - ax, dy = Cc[3 * i + 4] - ay, dz = Cc[3 * i + 5] - az, t = clamp(((x - ax) * dx + (y - ay) * dy + (z - az) * dz) / (dx * dx + dy * dy + dz * dz + 1e-9), 0, 1), ex = x - ax - dx * t, ey = y - ay - dy * t, ez = z - az - dz * t, d = ex * ex + ey * ey + ez * ez; if (d < bd) { bd = d; bi = i; bt = t; } }
      const i3 = 3 * bi; tg.set(Cc[i3 + 3] - Cc[i3], Cc[i3 + 4] - Cc[i3 + 1], Cc[i3 + 5] - Cc[i3 + 2]); const cx = Cc[i3] + tg.x * bt, cy = Cc[i3 + 1] + tg.y * bt, cz = Cc[i3 + 2] + tg.z * bt; tg.normalize();
      aU[j] = (bi + bt) / n; aC[3 * j] = cx; aC[3 * j + 1] = cy; aC[3 * j + 2] = cz; r.set(x - cx, y - cy, z - cz); e1.crossVectors(tg, pn).normalize(); aA[j] = Math.atan2(r.dot(e1), -r.dot(pn));
      const k = Math.round(aU[j] * n); R[k] += r.length(); Rn[k]++; }
    for (let i = 0; i < m; i++) R[i] = Rn[i] ? R[i] / Rn[i] : (i ? R[i - 1] : 1);
    g.setAttribute("aU", new T.BufferAttribute(aU, 1)); g.setAttribute("aC", new T.BufferAttribute(aC, 3)); g.setAttribute("aA", new T.BufferAttribute(aA, 1));
    return { a: Cc, n, R, pn, pd };
  }
  const rAt = (ax, u) => { const f = clamp(u, 0, 1) * ax.n, i = Math.min(ax.n - 1, f | 0); return ax.R[i] + (ax.R[i + 1] - ax.R[i]) * (f - i); };
  // допирателна и странична посока в равнината на среза (e1 сочи към малката кривина)
  function frameAt(ax, u, tg, e1) { const i = Math.min(ax.n - 1, (clamp(u, 0, 0.999) * ax.n) | 0), a = ax.a, j = 3 * i; tg.set(a[j + 3] - a[j], a[j + 4] - a[j + 1], a[j + 5] - a[j + 2]).normalize(); e1.crossVectors(tg, ax.pn).normalize(); }
  // ниво на съдържимото: дял от обема под височина y (по резени)
  function fillTab(g, nb) { const P = g.attributes.position, bb = g.boundingBox || (g.computeBoundingBox(), g.boundingBox), y0 = bb.min.y, dy = (bb.max.y - y0) / nb, mn = new Float32Array(2 * nb).fill(1e9), mx = new Float32Array(2 * nb).fill(-1e9), cum = new Float32Array(nb + 1);
    for (let j = 0; j < P.count; j++) { const b = Math.min(nb - 1, ((P.getY(j) - y0) / dy) | 0), x = P.getX(j), z = P.getZ(j); if (x < mn[2 * b]) mn[2 * b] = x; if (x > mx[2 * b]) mx[2 * b] = x; if (z < mn[2 * b + 1]) mn[2 * b + 1] = z; if (z > mx[2 * b + 1]) mx[2 * b + 1] = z; }
    for (let b = 0; b < nb; b++) cum[b + 1] = cum[b] + Math.max(0, mx[2 * b] - mn[2 * b]) * Math.max(0, mx[2 * b + 1] - mn[2 * b + 1]); for (let b = 0; b <= nb; b++) cum[b] /= cum[nb] || 1;
    return f => { let b = 0; while (b < nb - 1 && cum[b + 1] < f) b++; const k = cum[b + 1] > cum[b] ? clamp((f - cum[b]) / (cum[b + 1] - cum[b]), 0, 1) : 0; return y0 + (b + k) * dy; }; }

  // ================= СТОМАХ + ДУОДЕНУМ (етапи 5 и 6) =================
  // Рамка: cm; +x — ляво на пациента (вдясно на екрана), +y — нагоре, +z — напред. Мрежите bd_* са в общата рамка на BodyParts3D (× 5 → cm); bp_stomach = (m − [0; 1,1; 0,06]) × 100.
  const ST_OFF = [0.45, -0.25, 1.45], ST_WALL = 0.42, SCL = [0.42, 0.3, 2.2, 1.5, 2.0];
  const gd = a => a.map(p => [(p[0] - ST_OFF[0]) * 5, (p[1] - ST_OFF[1]) * 5]);
  const G_ST = gd([[1.5, 1.25], [1.5, 0.6], [1.4, 0.0], [1.05, -0.45], [0.5, -0.55], [0.0, -0.42], [-0.38, -0.3]]), G_DU = gd([[-0.45, -0.3], [-0.85, -0.1], [-1.15, -0.5], [-1.2, -1.2], [-0.95, -1.8], [-0.2, -1.65], [0.5, -1.2], [0.95, -1.0]]);
  const ST_VD = `attribute float aU,aA;attribute vec3 aC;uniform float uIn;uniform vec4 uRg;varying float vU,vAn;
float gsS(float u){float d=(u-uRg.x)/.075;float s=1.-uRg.y*smoothstep(.26,.8,u)*exp(-d*d);s*=mix(uRg.w,1.,smoothstep(.06,.42,u));s*=1.-smoothstep(.9,.965,u)*uRg.z*(uIn>1e-4?.78:.12);return s;}`;
  const ST_VT = "vU=aU;vAn=aA;transformed-=objectNormal*uIn;transformed=aC+(transformed-aC)*gsS(aU);";
  const CAPW = "vec3 capCol(vec3 P,inout float rf){float n=e3f(P*1.1),s=e3n(P*5.);rf=.85;return mix(vec3(.12,.022,.028),vec3(.26,.065,.065),n)*(.8+.4*s);}";
  const CAPC = "vec3 capCol(vec3 P,inout float rf){float n=e3f(P*1.7),s=e3n(P*6.),b=smoothstep(.5,.75,e3n(P*2.6+4.));rf=.8+.15*s;return mix(vec3(.03,.013,.009),vec3(.095,.045,.028),n)*(.75+.45*s)+vec3(.035,.02,.016)*b;}";
  function sStom(ctx) {
    ctx.pk = 0.3; ctx.mk = 0.6;
    const T = ctx.T, sc = { g: new T.Group(), ims: [], st: { ready: 0, clo: 1, sp: 0, lvl: 0 } }, g = sc.g, low = ctx.low, st = sc.st, q = SCL[3], V = (x, y, z) => new T.Vector3(x, y, z);
    const UR = { uRg: { value: new T.Vector4(0.3, 0, 1, 1) } }, uFat = { value: 0 };
    const plS = new T.Plane(V(0, 0, -1), 0), plD = new T.Plane(V(0, 0, -1), 0), plL = new T.Plane(V(0, -1, 0), 0), capS = { uPn: { value: V(0, 0, 1) }, uPd: { value: 0 } }, capD = { uPn: { value: V(0, 0, 1) }, uPd: { value: 0 } };
    const prep = (g0, k, off) => { const c = g0.clone(); c.deleteAttribute("color"); c.translate(-off[0], -off[1], -off[2]); c.scale(k, k, k); c.computeVertexNormals(); c.computeBoundingBox(); return c; };
    const NE = 64, eu = new Float32Array(NE).fill(-1), es = new Float32Array(NE), tg = V(0, 0, 0), e1 = V(0, 0, 0);
    const useBp = ctx.real && !low;
    Promise.all([MK.loadMesh(T, useBp ? "m/bp_stomach.txt" : "m/bd_stom.txt"), MK.loadMesh(T, "m/bd_duo.txt")]).then(([g0, g1]) => {
      if (ctx.dead) return;
      const gS = useBp ? prep(g0, 100, [ST_OFF[0] / 20, 1.1 + ST_OFF[1] / 20, 0.06 + ST_OFF[2] / 20]) : prep(g0, 5, ST_OFF), gD = prep(g1, 5, ST_OFF);
      const aS = st.aS = axisOf(T, gS, G_ST, 40), aD = st.aD = axisOf(T, gD, G_DU, 32); st.lvlOf = fillTab(gS, 40);
      plS.normal.copy(aS.pn).negate(); plS.constant = aS.pd * q; capS.uPn.value.copy(aS.pn); capS.uPd.value = aS.pd * q;
      plD.normal.copy(aD.pn).negate(); plD.constant = aD.pd * q; capD.uPn.value.copy(aD.pn); capD.uPd.value = aD.pd * q;
      // стомах: сероза (отвън) · лигавица с гънки (отвътре) · химус; и трите се деформират от една и съща функция gsS(u)
      const base = { vd: ST_VD, vt: ST_VT, fd: "varying float vU,vAn;" };
      const outM = capPatch(pMat(ctx, C.wall, Object.assign({ U: Object.assign({ uIn: { value: 0 } }, UR), ns: 0.55, na: 0.34, bump: 0.3, ro: 0.46, cc: 0.65, sss: 0.3, ves: 0.5, clip: [plS], key: "stO" }, base)), "w", capS, CAPW);
      const inM = pMat(ctx, C.mucI, Object.assign({ U: Object.assign({ uIn: { value: ST_WALL } }, UR), ns: 1.3, na: 0.3, bump: 0.5, ro: 0.42, cc: 0.7, sss: 0.4, side: T.BackSide, clip: [plS], key: "stI",
        fc: "{float rg=sin(vAn*13.+5.*e3n(vMP*.32)+vU*7.),kk=smoothstep(-.55,.6,rg);diffuseColor.rgb*=mix(1.,.42+.58*kk,.9*smoothstep(.1,.3,vU));}" }, base));
      const chM = capPatch(pMat(ctx, C.chyme, Object.assign({ U: Object.assign({ uIn: { value: ST_WALL + 0.06 } }, UR), ns: 1.6, na: 0.5, bump: 0.6, ro: 0.7, cc: 0.12, env: 0.2, sss: 0.1, clip: [plS, plL], key: "stC", k: 0.3 }, base)), "c", capS, CAPC);
      const mS = new T.Mesh(gS, outM), mI = new T.Mesh(gS, inM), mC = new T.Mesh(gS, chM); mS.frustumCulled = mI.frustumCulled = mC.frustumCulled = false; g.add(mS, mI, mC); st.mC = mC;
      // дуоденум: стена + лигавица (I-клетките светят ∝ fat)
      const dv = { vd: "uniform float uIn;", vt: "transformed-=objectNormal*uIn;" };
      const dO = capPatch(pMat(ctx, C.duo, Object.assign({ U: { uIn: { value: 0 } }, ns: 0.6, na: 0.34, bump: 0.3, ro: 0.48, cc: 0.6, sss: 0.3, ves: 0.45, clip: [plD], key: "duO" }, dv)), "w", capD, CAPW);
      const dI = pMat(ctx, C.mucI, Object.assign({ U: { uIn: { value: 0.3 }, uFat }, ns: 3.2, na: 0.4, bump: 0.7, ro: 0.5, cc: 0.5, sss: 0.4, side: T.BackSide, clip: [plD], key: "duI", fd: "uniform float uFat;",
        fc: "{float c=smoothstep(.6,.78,e3n(vMP*2.6+1.7));diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.02,.2,.26),c*uFat*.75);totalEmissiveRadiance+=vec3(.01,.2,.27)*c*uFat;}" }, dv));
      g.add(new T.Mesh(gD, dO), new T.Mesh(gD, dI));
      // хранопровод: тръба от кардията (центърът на върховете около входа)
      { const P = gS.attributes.position; let cx = 0, cy = 0, cz = 0, n = 0, yT = gS.boundingBox.max.y; for (let j = 0; j < P.count; j++) { if (P.getX(j) < 0.4 && P.getY(j) > yT - 1.7) { cx += P.getX(j); cy += P.getY(j); cz += P.getZ(j); n++; } }
        if (n) { cx /= n; cy /= n; cz /= n; st.eso = V(cx - 0.6, cy + 3, cz - 0.3);
          const eM = capPatch(pMat(ctx, C.eso, { ns: 0.6, na: 0.3, bump: 0.3, ro: 0.5, cc: 0.55, sss: 0.3, ves: 0.3, ani: [1, 0.3, 1], clip: [plS], key: "eso" }), "w", capS, CAPW);
          g.add(tube(ctx, [V(cx + 0.5, cy - 1.1, cz), V(cx - 0.1, cy + 0.6, cz - 0.1), V(cx - 0.6, cy + 3, cz - 0.3), V(cx - 0.8, cy + 6.5, cz - 0.8)], 0.95, null, { mat: eM, seg: 20 })); } }
      // пътища от геометрията: изход (антрум → пилор → дуоденум), хормонални дъги, нервна дъга
      const pt = (ax, u, lat, fw) => { const o = V(0, 0, 0); pAt(ax, u, o); frameAt(ax, u, tg, e1); return o.addScaledVector(e1, (lat || 0) * rAt(ax, u)).addScaledVector(ax.pn, fw || 0); };
      { const pts = [pt(aS, 0.9, 0, 0.15), pt(aS, 0.96, 0, 0.15), pt(aS, 1, 0, 0.15)]; for (let k = 0; k <= 10; k++) pts.push(pt(aD, 0.04 + 0.92 * k / 10, 0, 0.12)); st.out = mkPath(T, pts, 70); }
      const arc = (a, b, lift, fw) => { const m1 = a.clone().lerp(b, 0.33), m2 = a.clone().lerp(b, 0.67); m1.y += lift; m2.y += lift; m1.addScaledVector(aS.pn, fw); m2.addScaledVector(aS.pn, fw); return mkPath(T, [a, m1, m2, b], 40); };
      const dSide = (() => { frameAt(aD, 0.4, tg, e1); return e1.x > 0 ? 1 : -1; })();   // страната на дуоденума, обърната към стомаха
      st.pCck = arc(pt(aD, 0.42, 0.9 * dSide, 0.3), pt(aS, 0.72, -0.95, 0.3), -0.6, 1.6); st.pSec = arc(pt(aD, 0.28, 0.9 * dSide, 0.3), pt(aS, 0.95, -1.0, 0.3), -0.3, 1.0);
      { const nb = [pt(aD, 0.14, -0.2, 1.2), pt(aS, 0.99, 0.9, 0.9), pt(aS, 0.86, 1.02, 0.5), pt(aS, 0.66, 1.0, 0.4)]; nb[1].y += 0.5; st.pNrv = mkPath(T, nb, 40);
        const nv = tube(ctx, nb, 0.085, C.neu, { ns: 3, na: 0.3, bump: 0.2, ro: 0.6, cc: 0.2, k: 0.34, seg: 40, rs: 6, key: "nrv" }); g.add(nv); st.nrv = nv; }
      st.L = { fund: pt(aS, 0.02, 0, 0), body: pt(aS, 0.36, 0, 0), antr: pt(aS, 0.78, 0, 0), pyl: pt(aS, 0.985, 0, 0), duo: pt(aD, 0.42, 0, 0), icell: pt(aD, 0.3, 0, 0), nrv: pt(aS, 0.9, 1.05, 0.6), sec: V(0, 0, 0), cck: V(0, 0, 0) };
      pAt(st.pCck, 0.5, st.L.cck); pAt(st.pSec, 0.5, st.L.sec);
      st.ready = 1;
    }).catch(e => { if (!ctx.dead) { console.error("gimot-3d stomach:", e); st.ready = -1; } });
    // частици: късчета в химуса (в равнината на среза), порции през пилора, CCK, секретин, нервни пулсове
    const NF = low ? 22 : 36, fle = molMesh(ctx, sc, "chy", "#8a5a48", NF, 0.2, { k: 0.5 }), emp = molMesh(ctx, sc, "chy", "#6b4130", NE, 0.2, { k: 0.6 });
    const cck = molMesh(ctx, sc, "pep", C.cck, 18, 0.17), sec = molMesh(ctx, sc, "pep", C.sec, 8, 0.11), pul = molMesh(ctx, sc, "ion", "#d0486f", 8, 0.16, { k: 1.1 });
    const ringS = (u, ur, dep) => 1 - dep * sm((u - 0.26) / 0.54) * gau((u - ur) / 0.075);
    sc.upd = (c2, S, dt, t, i) => {
      if (st.ready !== 1) return; const p = S.p || {}, aS = st.aS, a = ctx._a, cyc = fr(num(S.ph, 0)), gs = clamp(num(S.gs, 0), 0, 2.4), Vg = Math.max(0, num(S.V, 0)), brake = clamp(num(S.brake, 1), 0, 1), fat = clamp(num(p.fat, 0) / 100, 0, 1), dph = dPh(st, S);
      // пръстен: тръгва от тялото на всеки цикъл (ph), дълбочина ∝ gs (антрална помпа)
      const dep = 0.5 * (1 - Math.exp(-gs / 0.6)) * Math.min(1, cyc * 7), ur = 0.3 + 0.72 * cyc, win = sm((ur - 0.62) / 0.12) * (1 - sm((ur - 0.94) / 0.06)), open = win * brake * (dep > 0.02 ? 1 : 0);
      st.clo = ease(st.clo, 1 - 0.92 * open, 7, dt); UR.uRg.value.set(ur, dep, st.clo, 0.9 + 0.17 * clamp(Vg / 1500, 0, 1));
      // ниво на химуса ∝ V (вместимост 1,5 L)
      const lv = st.lvlOf(clamp(Vg / 1500, 0, 1)); st.lvl = lv; plL.constant = lv * q; st.mC.visible = Vg > 3;
      uFat.value = i === 5 ? fat : 0.12 * fat;
      // късчета: бутат се пред пръстена, а при затворен пилор се връщат по оста (ретропулсия)
      const ret = cyc > 0.8 ? sm((cyc - 0.8) / 0.15) : 1 - sm(cyc / 0.22), dn = dep / 0.5;
      if (Vg > 3) for (let k = 0; k < NF; k++) { const u0 = 0.34 + 0.62 * hsh(k, 1), lat = (hsh(k, 2) - 0.5) * 1.5, cen = Math.abs(lat) < 0.3 ? 1.5 : 0.45;
        const u = clamp(u0 + 0.06 * gau((u0 - ur - 0.07) / 0.08) * dn - 0.11 * ret * sm((u0 - 0.55) / 0.2) * dn * cen + 0.012 * Math.sin(t * 0.7 + k), 0.3, 0.985);
        pAt(aS, u, a); frameAt(aS, u, tg, e1); const rr = Math.max(0.2, rAt(aS, u) - ST_WALL - 0.45) * ringS(u, ur, dep) * (u > 0.9 ? 1 - 0.6 * st.clo * sm((u - 0.9) / 0.06) : 1); a.addScaledVector(e1, lat * rr).addScaledVector(aS.pn, 0.1);
        if (a.y < lv - 0.25) put(ctx, fle, a.x, a.y, a.z, 0.8 + 0.5 * hsh(k, 5), k, k * 1.7); }
      // порции през пилора: брой ∝ rate, само докато пилорът е отворен
      st.sp += num(S.rate, 0) * win * brake * dph * 6.5 * (dep > 0.02 ? 1 : 0);
      for (let k = 0; k < NE; k++) { if (eu[k] < 0) { if (st.sp >= 1) { st.sp -= 1; eu[k] = 0.05 * hsh(k, t); es[k] = hsh(k, 7 + t); } else continue; }
        eu[k] += dt * (0.05 + 0.5 * (1 - eu[k]) * (1 - eu[k])) * (eu[k] < 0.18 ? 0.35 + 0.65 * (1 - st.clo) : 1); if (eu[k] >= 1) { eu[k] = -1; continue; }
        pAt(st.out, eu[k], a); const j = 0.3 * sm((eu[k] - 0.2) / 0.15), w = Math.min(1, eu[k] * 12, (1 - eu[k]) * 6); put(ctx, emp, a.x + j * (hsh(k, es[k]) - 0.5) * 2, a.y + j * (hsh(k, es[k] + 1.3) - 0.5) * 2, a.z, w * (0.8 + 0.5 * es[k]), k, t + k); }
      if (st.sp > 3) st.sp = 3;
      // спирачка: CCK ∝ (1 − brake), секретин — по-малко; пулсове по нервната дъга ∝ fat
      const vis = i === 5 ? 1 : 0; st.nrv.visible = !!vis;
      if (vis) { run(ctx, cck, st.pCck, (1 - brake) * 19, t * 0.07, 1, 0.22, 3); run(ctx, sec, st.pSec, (1 - brake) * 8, t * 0.06, 1, 0.15, 5); run(ctx, pul, st.pNrv, fat * 7, t * 0.35, 1, 0, 9); }
      flush(sc);
    };
    sc.lab = (c2, S, i) => { const Lb = st.L; if (st.ready !== 1) return;
      const P = (txt, p, dx, dy) => label(ctx, txt, p.x + dx, p.y + dy, p.z + 2.5, p.x, p.y, p.z);
      if (i === 4) { P(TT(TX.antr), Lb.antr, 0.5, -4.2); P(TT(TX.pyl), Lb.pyl, -1.6, 3.4); P(TT(TX.duo), Lb.duo, -3.6, 0.3); P(TT(TX.fund), Lb.fund, 3.2, 3.6); P(TT(TX.body), Lb.body, 6.4, 0.5); if (st.eso) P(TT(TX.eso), st.eso, -3.4, 1.2); }
      else { P(TT(TX.icell), Lb.icell, -4.4, 0.6); P(TT(TX.pyl), Lb.pyl, -2.2, 3.6); P(TT(TX.refl), Lb.nrv, 1.5, 3.4); P("CCK", Lb.cck, 2.6, -2.4); P(TT(TX.secr), Lb.sec, -1.0, -3.6); P(TT(TX.antr), Lb.antr, 4.5, -3.8); } };
    return sc;
  }

  // ================= СЕГМЕНТ ОТ ТЪНКОТО ЧЕРВО: перисталтичен рефлекс (етап 4) =================
  // Рамка: cm; ос x, оралният край е −x. Радиусът се мащабира от prS(x): разтягане от болуса, пръстен зад него (ACh), разширение пред него (NO, VIP).
  const PR_R = 1.3, PR_W = 0.28, PR_A = 1.0;
  const PR_FN = "float prS(float x){float b=(x-uB.x)/1.7,r=(x-uB.x+2.55)/.8,a=(x-uB.x-3.3)/1.6;return 1.+uB.y*exp(-b*b)-uB.z*exp(-r*r)+uB.w*exp(-a*a);}";
  const prS = (x, B) => 1 + B.y * gau((x - B.x) / 1.7) - B.z * gau((x - B.x + 2.55) / 0.8) + B.w * gau((x - B.x - 3.3) / 1.6);
  function sPeri(ctx) {
    ctx.pk = 0.3; ctx.mk = 0.66;
    const T = ctx.T, sc = { g: new T.Group(), ims: [], st: { ready: 1, xb: 0.3 } }, g = sc.g, low = ctx.low, st = sc.st, q = SCL[2], V = (x, y, z) => new T.Vector3(x, y, z), Lh = 14;
    const uB = { value: new T.Vector4(0, 0, 0, 0) }, sa = Math.sin(PR_A), ca = Math.cos(PR_A), pn = V(0, sa, ca), pl = new T.Plane(pn.clone().negate(), 0), capU = { uPn: { value: pn }, uPd: { value: 0 }, uB, uSc: { value: q } };
    const vd = "uniform vec4 uB;\n" + PR_FN, vn = "{float ds=(prS(position.x+.05)-prS(position.x-.05))*10.;objectNormal=normalize(vec3(objectNormal.x-ds*length(position.yz),objectNormal.yz));}", vt = "transformed.yz*=prS(position.x);";
    const cyl = (r, rs, hs) => new T.CylinderGeometry(r, r, 2 * Lh, rs, hs, true).rotateZ(-Math.PI / 2);
    const CAP = `uniform vec4 uB;uniform float uSc;\n${PR_FN}
vec3 capCol(vec3 P,inout float rf){vec3 p=P/uSc;float rn=length(p.yz)/(${PR_R.toFixed(2)}*prS(p.x)),n=e3f(p*3.),f=e3n(vec3(p.x*9.,rn*60.,0.));rf=.55;
vec3 c=mix(vec3(.4,.14,.19),vec3(.47,.3,.33),smoothstep(.835,.85,rn));c=mix(c,vec3(.33,.07,.09)*(.8+.4*f),smoothstep(.875,.89,rn));c=mix(c,vec3(.22,.045,.065),smoothstep(.95,.96,rn));
float g=smoothstep(.93,.943,rn)*(1.-smoothstep(.957,.97,rn))*smoothstep(.45,.8,sin(p.x*6.3));c=mix(c,vec3(.36,.02,.11),g);return c*(.72+.56*n);}`;
    const outM = capPatch(pMat(ctx, C.wall, { U: { uB }, vd, vn, vt, ns: 0.9, na: 0.32, bump: 0.3, ro: 0.46, cc: 0.65, sss: 0.3, ves: 0.5, ani: [0.45, 1, 1], clip: [pl], key: "prO" }), "p", capU, CAP);
    const inM = pMat(ctx, C.mucI, { U: { uB }, vd, vn, vt: "transformed.yz*=prS(position.x)*(1.-.04*sin(position.x*9.));", ns: 4, na: 0.4, bump: 0.7, ro: 0.5, cc: 0.55, sss: 0.4, side: T.BackSide, clip: [pl], key: "prI",
      fc: "{float pc=sin(vMP.x*9.+1.6*e3n(vMP*1.1));diffuseColor.rgb*=.62+.38*smoothstep(-.6,.5,pc);}" });
    const mo = new T.Mesh(cyl(PR_R, low ? 40 : 64, low ? 90 : 150), outM), mi = new T.Mesh(cyl(PR_R - PR_W, low ? 36 : 56, low ? 90 : 150), inM); mo.frustumCulled = mi.frustumCulled = false; g.add(mo, mi);
    // миентеричен плексус: ганглии и междувъзлови снопчета върху цилиндър (деформира се със стената)
    { const parts = [], Rp = PR_R + 0.015, dx = low ? 2 : 1.5, NA = low ? 6 : 8, nx = Math.floor(2 * (Lh - 1) / dx), R = RNG(7), node = (i, j) => { const o = (i & 1) * 0.5, th = (j + o + 0.22 * Math.sin(i * 7.1 + j * 3.3)) / NA * TAU, x = -Lh + 1 + i * dx + 0.3 * Math.sin(i * 5.3 + j * 9.1); return [x, th]; };
      const onC = (x, th, r) => V(x, r * Math.sin(th), r * Math.cos(th)), strand = (a, b) => { const pts = []; let d = b[1] - a[1]; if (d > Math.PI) d -= TAU; if (d < -Math.PI) d += TAU; for (let k = 0; k <= 3; k++) pts.push(onC(a[0] + (b[0] - a[0]) * k / 3, a[1] + d * k / 3, Rp)); return new T.TubeGeometry(new T.CatmullRomCurve3(pts), 4, 0.028, 4, false); };
      for (let i = 0; i <= nx; i++) for (let j = 0; j < NA; j++) { const a = node(i, j), p = onC(a[0], a[1], Rp); parts.push([lump(T, 0.1 + 0.05 * R(), 1.5, 0.6, 1, i * 31 + j, 0), M4(T, p.x, p.y, p.z, -a[1], 0)]);
        if (i < nx) { parts.push([strand(a, node(i + 1, j)), null]); parts.push([strand(a, node(i + 1, (j + NA - 1 + 2 * (i & 1)) % NA)), null]); } if ((i + j) % 3 === 0) parts.push([strand(a, node(i, (j + 1) % NA)), null]); }
      const nm = pMat(ctx, C.neu, { U: { uB }, vd, vt, ns: 2, na: 0.3, bump: 0.2, ro: 0.6, cc: 0.2, k: 0.36, clip: [pl], key: "prN", fd: "uniform vec4 uB;", fc: "{float a=(vMP.x-uB.x)/2.4;totalEmissiveRadiance+=vec3(.42,.05,.16)*exp(-a*a)*step(.01,uB.y);}" });
      const net = new T.Mesh(mergeG(T, parts), nm); net.frustumCulled = false; g.add(net); }
    // болус химус
    const bol = new T.Mesh(lump(T, PR_R - PR_W - 0.04, 1.75, 1, 1, 5, 3), pMat(ctx, C.chyme, { ns: 2.4, na: 0.6, bump: 0.8, ro: 0.42, cc: 0.55, sss: 0.1, k: 0.34 })); g.add(bol);
    const ach = molMesh(ctx, sc, "ach", C.ach, 30, 0.12), no = molMesh(ctx, sc, "no", C.no, 18, 0.12), vip = molMesh(ctx, sc, "pep", C.vip, 10, 0.1);
    // частиците са в мускулния слой на двата среза и по външната повърхност (запазената половина)
    const cloud = (im, n, x0, wd, t, seed, B) => { for (let k = 0; k < n; k++) { const x = x0 + (hsh(k, seed) - 0.5) * 2 * wd, s = prS(x, B), m = k % 3, wob = 0.5 + 0.5 * Math.sin(t * 1.3 + k * 2.1), w = Math.min(1, n - k);
        if (m < 2) { const r = PR_R * s * (0.885 + 0.07 * wob) * (m ? 1 : -1); put(ctx, im, x, r * ca + 0.05 * sa, -r * sa + 0.05 * ca, w, t + k, k); }
        else { const th = PR_A + Math.PI * (1.18 + 0.3 * hsh(k, seed + 2)), r = PR_R * s + 0.07 + 0.06 * wob; put(ctx, im, x, r * Math.sin(th), r * Math.cos(th), w, t + k, k); } } };
    sc.upd = (c2, S, dt, t) => {
      const p = S.p || {}, Fpk = clamp(num(S.Fpk, 0), 0, 100), on = Fpk > 1 ? 1 : 0, B = uB.value; st.xb += dPh(st, S) * on; const c = fr(st.xb), fade = Math.min(1, c * 9, (1 - c) * 9);
      B.set(-3.6 + 7.2 * c, 0.15 * fade, 0.62 * sm(Fpk / 62) * fade, 0.1 * fade * on); st.on = on;
      const s = 0.02 + 0.98 * fade; bol.position.set(B.x, 0, 0); bol.scale.set(s, s * (1 + B.y * 0.9), s * (1 + B.y * 0.9));
      const ac = clamp(num(p.ach, 0) / 100, 0, 1);
      cloud(ach, 30 * ac * fade * (0.25 + 0.75 * on), B.x - 2.55, 0.9, t, 1, B); cloud(no, 18 * fade, B.x + 3.3, 1.5, t, 4, B); cloud(vip, 10 * fade, B.x + 3.3, 1.5, t, 8, B);
      flush(sc);
    };
    sc.lab = (c2, S) => { const B = uB.value, r = PR_R, yT = r * ca, zT = -r * sa;
      label(ctx, TT(TX.oral), B.x - 2.9, yT + 1.9, zT, B.x - 2.55, yT * prS(B.x - 2.55, B), zT * prS(B.x - 2.55, B)); label(ctx, TT(TX.abor), B.x + 3.9, yT + 1.9, zT, B.x + 3.3, yT * prS(B.x + 3.3, B), zT * prS(B.x + 3.3, B));
      label(ctx, TT(TX.bolus), B.x + 0.4, -2.35, 2.4, B.x, -0.5, 0.5); label(ctx, TT(TX.plex), -5.3, -1.9, 2.6, -5.0, -r * 0.93, r * 0.38); label(ctx, TT(TX.circ), 5.2, -2.0, 2.6, 4.9, -yT * 0.92, -zT * 0.92); };
    return sc;
  }

  // ================= БРИМКИ НА ТЪНКОТО ЧЕРВО: сегментация и MMC (етап 7) =================
  // Рамка: cm. Оста е змиевидна крива; радиусът се мащабира от sgS(u): съседните сегменти са в противофаза; проксималната половина 12/min, дисталната 8,5/min.
  const SG_F = [12, 8.5];
  const SG_VD = `uniform vec4 uSg;uniform float uK,uN;
float sgS(float u){float a=cos(u*3.14159*uN),sn=mix(uSg.x,uSg.y,smoothstep(.47,.53,u)),c=max(0.,a*sn),e=max(0.,-a*sn),s=1.-uSg.z*smoothstep(.15,1.,c)+.22*uSg.z*smoothstep(.1,1.,e);float d=(u-uSg.w)/.03;return s-.5*exp(-d*d)*step(0.,uSg.w);}`;
  function sSeg(ctx) {
    ctx.pk = 0.3; ctx.mk = 0.66;
    const T = ctx.T, sc = { g: new T.Group(), ims: [], st: { ready: 1, drift: 0 } }, g = sc.g, low = ctx.low, st = sc.st, V = (x, y, z) => new T.Vector3(x, y, z), Rg = 1.0;
    const pts = [], NP = 90; for (let k = 0; k <= NP; k++) { const t0 = k / NP, t = t0 + 0.018 * Math.sin(TAU * 3.3 * t0); pts.push(V(-7.5 + 15 * t0 + 1.15 * Math.sin(TAU * 6 * t + 0.6), 2.6 * Math.sin(TAU * 6 * t) * (0.8 + 0.32 * Math.sin(TAU * 1.3 * t0 + 1)) + 0.7 * Math.sin(TAU * 1.9 * t0), 1.3 * Math.cos(TAU * 6 * t + 0.4) + 0.9 * Math.sin(TAU * 1.7 * t0 + 1))); }
    const tab = mkPath(T, pts, 240), uSg = { value: new T.Vector4(0, 0, 0, -1) }, seg = low ? 340 : 520, rs = low ? 12 : 18, SG_N = 2 * Math.round(tab.crv.getLength() / 5.6), uN = { value: SG_N };   // сегмент ≈ 2,8 cm
    const gT = new T.TubeGeometry(tab.crv, seg, Rg, rs, false);
    const wallM = pMat(ctx, C.duo, { U: { uSg, uN, uK: { value: 1 } }, vd: SG_VD, vt: "transformed+=normal*uK*(sgS(uv.x)-1.);", ns: 1.1, na: 0.34, bump: 0.3, ro: 0.42, cc: 0.7, sss: 0.35, ves: 0.55, fres: [0.62, 1], dw: true, k: 0.36, key: "sgW" });
    const chM = pMat(ctx, C.chyme, { U: { uSg, uN, uK: { value: 1 } }, vd: SG_VD, vt: "transformed+=normal*(.8*uK*sgS(uv.x)-1.);", ns: 2, na: 0.5, bump: 0.5, ro: 0.5, cc: 0.2, k: 0.3, key: "sgC" });
    const chy = new T.Mesh(gT, chM), wall = new T.Mesh(gT, wallM); wall.renderOrder = 3; wall.frustumCulled = chy.frustumCulled = false; g.add(chy, wall); st.chU = chM.userData.U.uK;
    // мезентериум: ветрило от корена към бримките, със съдови аркади
    { const P = [], a = V(0, 0, 0), n = 120; for (let k = 0; k <= n; k++) { const u = k / n; pAt(tab, u, a); const rx = -2.2 + 4.4 * u, ry = 7.4 - 0.8 * u, rz = -4.5; const dx = rx - a.x, dy = ry - a.y, dz = rz - a.z, l = Math.hypot(dx, dy, dz); P.push(a.x + dx / l * 0.8, a.y + dy / l * 0.8, a.z + dz / l * 0.8, rx, ry, rz); }
      const idx = []; for (let k = 0; k < n; k++) { const i = 2 * k; idx.push(i, i + 1, i + 2, i + 1, i + 3, i + 2); } const mg = new T.BufferGeometry(); mg.setAttribute("position", new T.Float32BufferAttribute(P, 3)); mg.setIndex(idx); mg.computeVertexNormals();
      const mm = new T.Mesh(mg, pMat(ctx, C.mes, { ns: 0.8, na: 0.3, bump: 0.3, ro: 0.4, cc: 0.5, sss: 0.4, ves: 1, fres: [0.3, 0.8], side: T.DoubleSide, k: 0.3, key: "sgM" })); mm.renderOrder = 1; g.add(mm); }
    const NC = low ? 40 : 70, fle = molMesh(ctx, sc, "chy", "#8a5a44", NC, 0.2, { k: 0.8 }), mot = molMesh(ctx, sc, "pep", C.mot, 12, 0.13);
    sc.upd = (c2, S, dt, t) => {
      const p = S.p || {}, a = ctx._a, tm = num(S.t, 0), reg = num(p.reg, 0), Fpk = clamp(num(S.Fpk, 0), 0, 100), on = num(S.spikeOn, Fpk > 0 ? 1 : 0) ? 1 : 0, ph = num(S.ph, 0);
      const s1 = Math.sin(TAU * (reg === 1 ? ph : tm * SG_F[0] / 60)), s2 = Math.sin(TAU * (reg === 2 ? ph : tm * SG_F[1] / 60)), dep = 0.62 * sm(Fpk / 62) * on;
      const fast = !p.ev && num(S.V, 0) < 1, uM = fast ? fr(num(S.tm, 0) / 90) * 1.3 - 0.15 : -1; st.fast = fast; st.uM = uM;
      uSg.value.set(s1, s2, dep, uM); st.chU.value = ease(st.chU.value, fast ? 0.25 : 1, 1.5, dt);
      st.drift += dPh(st, S) * 0.004 * on;
      // късчета химус: люшкат се между съседните сегменти, нетно напредват бавно
      if (!fast) for (let k = 0; k < NC; k++) { const u0 = fr(k / NC + st.drift + 0.003 * hsh(k, 3)), sn = u0 < 0.5 ? s1 : s2, u = clamp(u0 - 0.011 * dep * 2 * sn * Math.sin(u0 * Math.PI * SG_N), 0.005, 0.995); pAt(tab, u, a);
        const j = 0.42; put(ctx, fle, a.x + j * (hsh(k, 1) - 0.5) * 2, a.y + j * (hsh(k, 2) - 0.5) * 2, a.z + 0.62 + 0.2 * hsh(k, 4), (0.7 + 0.6 * hsh(k, 5)) * Math.min(1, u0 * 30, (1 - u0) * 30), k, k * 1.3); }
      else for (let k = 0; k < 12; k++) { const u = uM + 0.03 + 0.1 * hsh(k, 1) + 0.01 * Math.sin(t + k); if (u < 0.01 || u > 0.99) continue; pAt(tab, u, a); const an = k * 2.4 + t * 0.4; put(ctx, mot, a.x + 1.35 * Math.cos(an) * 0.5, a.y + 1.3 * Math.sin(an), a.z + 1.2, 1, t + k, k); }
      flush(sc);
    };
    sc.lab = (c2, S) => { const a = ctx._a, p = S.p || {}, reg = num(p.reg, 0), ff = (k, d) => fx(reg === k + 1 ? num(S.f, SG_F[k]) : SG_F[k], d);
      pAt(tab, 0.21, a); label(ctx, TT(TX.jej) + " · " + ff(0, 0) + TT(TX.perMin), a.x - 0.5, a.y - 3.2, a.z + 1.5, a.x, a.y - 0.9, a.z + 0.5);
      pAt(tab, 0.79, a); label(ctx, TT(TX.ile) + " · " + ff(1, 1) + TT(TX.perMin), a.x + 0.5, a.y - 3.2, a.z + 1.5, a.x, a.y - 0.9, a.z + 0.5);
      label(ctx, TT(TX.mesn), 0.5, 7.9, 0, 0.1, 5.6, -3.2);
      if (st.fast && st.uM > 0.02 && st.uM < 0.98) { pAt(tab, st.uM, a); label(ctx, TT(TX.mmc), a.x, a.y + 3.4, a.z + 1, a.x, a.y + 0.8, a.z + 0.4); pAt(tab, Math.min(0.99, st.uM + 0.08), a); label(ctx, TT(TX.motl), a.x + 2.6, a.y + 2.2, a.z + 1.6, a.x, a.y, a.z + 1.2); } };
    return sc;
  }

  // ================= СТЕНА НА СТОМАХА + МРЕЖА НА ICC (етап 1) =================
  // Рамка: 1 деление = 0,1 mm; x — по дължината на стомаха (аборално = +x), y — от лумена (долу) към серозата (горе), z — по обиколката.
  // Слоеве (тяло на стомаха, ≈ 3,7 mm): лигавица 1,1 · подлигавица 0,7 · кръгов мускул 1,1 · плексус · надлъжен мускул 0,7 · сероза.
  const WL = { muc: 11, sub: 18, circ: 29, long: 36.5, ser: 37.1, plex: 29.5 };
  function sWall(ctx) {
    ctx.pk = 0.3; ctx.mk = 0.66;
    const T = ctx.T, sc = { g: new T.Group(), ims: [], st: { ready: 1 } }, g = sc.g, low = ctx.low, V = (x, y, z) => new T.Vector3(x, y, z), R = RNG(11);
    const uW = { value: new T.Vector4(0, -47, 0, 1) }, uT = { value: 0 }, VMD = "uniform vec4 uW;uniform float uT;";
    // слой за физиология върху естествения цвят на мускула: Vm(x, y) = Vb + 11·sin(2π·(ph − закъснение)); пиковете проблясват над −40 mV
    const VMC = lag => `{float ph=uW.x-vMP.x*.0025-abs(vMP.y-29.3)*.004-${lag};float vm=uW.y+11.*sin(6.2832*ph),a=smoothstep(-62.,-34.,vm);vec3 vc=mix(vec3(.2,.27,.6),vec3(.7,.03,.06),a);diffuseColor.rgb=mix(diffuseColor.rgb,vc*(.5+.9*n),.24+.2*a);totalEmissiveRadiance+=vec3(.42,.03,.04)*a*a*.12;
float sp=step(-40.,vm)*uW.z*smoothstep(.6,.8,e3n(vec3(vMP.x*.9,vMP.z*.9,floor(uT*5.)+vMP.y)));totalEmissiveRadiance+=vec3(.4,.14,.12)*sp*.6;}`;
    const lay = (x0, x1, y0, y1, mat) => { const m = new T.Mesh(rbox(T, x1 - x0, y1 - y0, 48, Math.min(0.5, (y1 - y0) * 0.4), 10, 3, 6).translate((x0 + x1) / 2, (y0 + y1) / 2, 0), mat); g.add(m); return m; };
    lay(-40, 40, 0, WL.muc, pMat(ctx, C.muc, { ns: 0.9, na: 0.5, bump: 0.6, ro: 0.5, cc: 0.5, sss: 0.4, ani: [1.5, 0.1, 1.5], key: "wM",
      fc: "{float gl=smoothstep(.5,.72,e3n(vec3(vMP.x*2.,vMP.y*.1,vMP.z*2.)));diffuseColor.rgb*=1.-.4*gl;diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.26,.06,.08),smoothstep(9.8,10.3,vMP.y)*.75);}" }));
    lay(-40, 40, WL.muc, WL.sub, pMat(ctx, C.sub, { ns: 0.3, na: 0.3, bump: 0.5, ro: 0.5, cc: 0.5, sss: 0.5, ves: 0.85, key: "wS" }));
    lay(-40, 20, WL.sub, WL.circ, pMat(ctx, C.circ, { U: { uW, uT }, ns: 1.3, na: 0.5, bump: 0.6, ro: 0.5, cc: 0.45, sss: 0.3, ani: [1, 1, 0.06], fd: VMD, fc: VMC("0."), key: "wC" }));
    lay(-40, -11, WL.plex + 0.1, WL.long, pMat(ctx, C.long, { U: { uW, uT }, ns: 1.3, na: 0.5, bump: 0.6, ro: 0.5, cc: 0.45, sss: 0.3, ani: [0.06, 1, 1], fd: VMD, fc: VMC(".012"), key: "wL" }));
    lay(-40, -25, WL.long, WL.ser, pMat(ctx, C.ser, { ns: 0.4, na: 0.25, bump: 0.3, ro: 0.3, cc: 0.8, sss: 0.5, ves: 0.4, key: "wE" }));
    // съдове в подлигавицата (върху откритата повърхност)
    { const vm = pMat(ctx, "#8a1c28", { ns: 1, na: 0.3, bump: 0.2, ro: 0.4, cc: 0.5, k: 0.4 }); [[22, -20, 38, 4, 0.7], [24, 18, 39, -8, 0.5], [30, -24, 33, 22, 0.4]].forEach(([x0, z0, x1, z1, r]) => g.add(tube(ctx, [V(x0, WL.sub + 0.2, z0), V((x0 + x1) / 2 + 2, WL.sub + 0.5, (z0 + z1) / 2 - 3), V(x1, WL.sub + 0.2, z1)], r, null, { mat: vm, seg: 16, rs: 6 }))); }
    // мрежа на ICC в плоскостта на плексуса: звездовидни тела + израстъци към съседите
    const nodes = [], NX = 5, NZ = 6, nd = (i, j) => nodes[i * NZ + j];
    for (let i = 0; i < NX; i++) for (let j = 0; j < NZ; j++) nodes.push(V(-8.5 + i * 6.6 + (R() - 0.5) * 3.4, WL.plex + 0.25, -20 + j * 8 + (R() - 0.5) * 4));
    { const parts = [], pr = (a, b) => { const m = a.clone().lerp(b, 0.5); m.x += (R() - 0.5) * 1.6; m.z += (R() - 0.5) * 1.6; m.y += 0.15; parts.push([new T.TubeGeometry(new T.CatmullRomCurve3([a, m, b]), 6, 0.2, 5, false), null]); };
      nodes.forEach((p, k) => { parts.push([lump(T, 1.05, 1.35, 0.5, 1, 40 + k, 1), M4(T, p.x, p.y, p.z, 0, 0, 1, 1, 1, R() * 3)]); });
      for (let i = 0; i < NX; i++) for (let j = 0; j < NZ; j++) { if (i < NX - 1) pr(nd(i, j), nd(i + 1, j)); if (j < NZ - 1) pr(nd(i, j), nd(i, j + 1)); if (i < NX - 1 && j < NZ - 1 && (i + j) % 2 === 0) pr(nd(i, j), nd(i + 1, j + 1)); if (!i) pr(nd(0, j), V(-12.5, WL.plex + 0.2, nd(0, j).z + 1)); }
      const im = pMat(ctx, C.icc, { U: { uW, uT }, ns: 1.5, na: 0.3, bump: 0.3, ro: 0.5, cc: 0.4, k: 0.42, fd: VMD, key: "wI", fc: "{float a=smoothstep(-.3,1.,sin(6.2832*(uW.x-vMP.x*.0025+.07)));totalEmissiveRadiance+=vec3(.55,.08,.24)*a*.6;}" });
      g.add(new T.Mesh(mergeG(T, parts), im)); }
    // ганглии на миентеричния плексус и междувъзлови снопчета
    { const parts = [], GA = [V(-3, WL.plex + 0.7, -12), V(11, WL.plex + 0.7, 3), V(0, WL.plex + 0.7, 17)], str = pts => parts.push([new T.TubeGeometry(new T.CatmullRomCurve3(pts), 10, 0.5, 6, false), null]);
      GA.forEach((c, k) => { for (let q = 0; q < 6; q++) { const a = q / 6 * TAU + k; parts.push([lump(T, 1.2 + 0.3 * R(), 1, 0.7, 1, 60 + k * 7 + q, 1), M4(T, c.x + Math.cos(a) * 1.9 * (q % 2 ? 1 : 0.5), c.y, c.z + Math.sin(a) * 1.9)]); } });
      str([GA[0], V(4, WL.plex + 0.5, -6), GA[1]]); str([GA[1], V(6, WL.plex + 0.5, 11), GA[2]]); str([GA[0], V(-8, WL.plex + 0.5, -14), V(-12, WL.plex + 0.4, -15)]); str([GA[1], V(16, WL.plex + 0.5, 1), V(19.6, WL.plex + 0.4, -1)]); str([GA[2], V(1, WL.plex + 0.5, 21), V(2, WL.plex + 0.4, 23.8)]); str([GA[0], V(-4, WL.plex + 0.5, -19), V(-3, WL.plex + 0.4, -23.8)]);
      g.add(new T.Mesh(mergeG(T, parts), pMat(ctx, C.neu, { ns: 1.2, na: 0.35, bump: 0.4, ro: 0.55, cc: 0.4, k: 0.4 }))); sc.st.gang = GA[1]; }
    // ---- увеличена ICC: ретикулум → Ca²⁺ → ANO1 → Cl⁻ навън; процепни контакти към гладкомускулна клетка ----
    const IO = V(25, 50, 0), ins = new T.Group(); ins.position.copy(IO); g.add(ins);
    const bodyM = pMat(ctx, C.icc, { ns: 0.5, na: 0.3, bump: 0.3, ro: 0.4, cc: 0.5, sss: 0.4, fres: [0.2, 0.85], dw: true, k: 0.5 }), body = new T.Mesh(lump(T, 6.5, 1.25, 0.8, 1, 3, 3), bodyM); body.renderOrder = 5; ins.add(body);
    [[V(-6, -1, 0.5), V(-11, -3, 1.5), V(-15, -5.2, 2)], [V(5, -2, 2), V(9.5, -6.5, 5), V(12, -11, 6)], [V(6, 2, -2), V(11, 5.5, -4), V(15, 7, -5)]].forEach(p => { const m = tube(ctx, p, 1.05, null, { mat: bodyM, seg: 14, rs: 8 }); m.renderOrder = 5; ins.add(m); });
    ins.add(new T.Mesh(lump(T, 2.4, 1.1, 0.9, 1, 8, 2).translate(-2.4, 0.5, -0.6), pMat(ctx, C.nuc, { ns: 1, na: 0.4, bump: 0.4, ro: 0.7, cc: 0.1, k: 0.3 })));
    const erM = pMat(ctx, C.er, { ns: 2, na: 0.3, bump: 0.3, ro: 0.5, cc: 0.3, k: 0.45, em: C.ca, ei: 0 }), ER = V(2.8, -0.3, 0.8); { const e = new T.Mesh(new T.TorusKnotGeometry(1.55, 0.34, low ? 40 : 64, 6, 2, 3), erM); e.position.copy(ER); e.rotation.set(0.6, 0.3, 0); ins.add(e); }
    const AN = [[0.1, 1, 0.25], [0.75, 0.6, 0.3], [-0.6, 0.72, 0.35], [0.45, -0.75, 0.5], [-0.25, -0.2, 0.95]].map(d => { const n = V(d[0], d[1], d[2]).normalize(), r = 1 / Math.hypot(n.x / 8.1, n.y / 5.2, n.z / 6.5); return { n, p: n.clone().multiplyScalar(r) }; });
    const ano = protFam(ctx, ins, "ano", C.ano, AN.length, { s: 0.42, m: { k: 0.4 } });
    AN.forEach((a, k) => { ctx._q.setFromUnitVectors(ctx._a.set(0, 1, 0), a.n); ctx._m.compose(a.p, ctx._q, ctx._s.set(0.42, 0.42, 0.42)); ano.ims[0].setMatrixAt(k, ctx._m); }); fdone(ano);
    // гладкомускулна клетка под израстъка + процепни контакти (конексони 6 + 6)
    const smM = pMat(ctx, C.circ, { ns: 0.8, na: 0.4, bump: 0.4, ro: 0.5, cc: 0.4, ani: [0.15, 1, 1], k: 0.42, em: "#ffffff", ei: 0 }), smc = new T.Mesh(lump(T, 2.3, 4.6, 1, 1.1, 14, 2), smM); smc.position.set(-16.5, -9.3, 2); smc.rotation.z = 0.12; ins.add(smc);
    const cxF = protFam(ctx, ins, "cx", C.cx, 36, { s: 0.2, m: { k: 0.42 } }); { let n = 0; for (let c = 0; c < 3; c++) for (let h = 0; h < 2; h++) for (let k = 0; k < 6; k++) fset(ctx, cxF, n++, -16.4 + c * 1.5, -6.55 - h * 0.62 + (h ? 0 : 0.62), 2, 1, h ? Math.PI : 0, k / 6 * TAU, 0); fdone(cxF); }
    { const lg = new T.BufferGeometry().setFromPoints([nodes[3 * NZ + 3], IO.clone().add(V(-4, -4.6, 0)), nodes[3 * NZ + 3], IO.clone().add(V(5, -4.2, 0))]); const ll = new T.LineSegments(lg, new T.LineBasicMaterial({ color: lin(T, "#ced4da"), transparent: true, opacity: 0.35 })); g.add(ll); }
    const NCa = low ? 22 : 34, NCl = 20, caP = molMesh(ctx, sc, "ion", C.ca, NCa, 0.42), clP = molMesh(ctx, sc, "big", C.cl, NCl, 0.5, { k: 0.85 });
    sc.upd = (c2, S, dt, t) => {
      const ph = num(S.ph, 0), Vm = num(S.Vm, -50), Vmin = num(S.Vmin, -58), Vb = num(S.Vb, -47);
      uW.value.set(ph, Vb, clamp(num(S.spk, 0) / 8, 0, 1), 1); uT.value = num(S.t, 0);
      // Ca²⁺ се освобождава от ретикулума малко преди деполяризацията (фазата води с 0,07 цикъла)
      const pc = sm(0.5 + 0.5 * Math.sin(TAU * (ph + 0.07))), nCa = 4 + (NCa - 4) * pc; erM.emissiveIntensity = 0.5 * pc;
      for (let k = 0; k < nCa; k++) { const a1 = hsh(k, 1) * TAU, c1 = 2 * hsh(k, 2) - 1, s1 = Math.sqrt(1 - c1 * c1), rr = 1.6 + (0.6 + 3.4 * pc) * hsh(k, 3) + 0.25 * Math.sin(t * 2 + k); put(ctx, caP, IO.x + ER.x + rr * s1 * Math.cos(a1) * 1.15, IO.y + ER.y + rr * c1 * 0.75, IO.z + ER.z + rr * s1 * Math.sin(a1), Math.min(1, nCa - k), 0, 0); }
      // Cl⁻ излиза през ANO1: брой ∝ (Vm − Vmin)/22
      const nCl = NCl * clamp((Vm - Vmin) / 22, 0, 1); ano.mat.emissiveIntensity = 0.5 * clamp((Vm - Vmin) / 22, 0, 1);
      for (let k = 0; k < nCl; k++) { const A = AN[k % AN.length], u = fr(t * 0.45 + k * 0.377), d = 0.9 + 5.2 * u, j = 0.5 * u; put(ctx, clP, IO.x + A.p.x + A.n.x * d + j * (hsh(k, 4) - 0.5) * 2, IO.y + A.p.y + A.n.y * d + j * (hsh(k, 5) - 0.5) * 2, IO.z + A.p.z + A.n.z * d + j * (hsh(k, 6) - 0.5) * 2, Math.min(1, nCl - k, u * 6, (1 - u) * 4), 0, 0); }
      vmCol(ctx, num(S.Vtr, Vm), smM.emissive); smM.emissiveIntensity = 0.2;
      flush(sc);
    };
    sc.lab = () => { const G1 = sc.st.gang;
      label(ctx, TT(TX.icc), IO.x - 1, IO.y + 9.5, IO.z, IO.x - 1, IO.y + 5, IO.z); label(ctx, TT(TX.ano), IO.x + 13, IO.y + 6.5, IO.z + 2, IO.x + AN[1].p.x, IO.y + AN[1].p.y, IO.z + AN[1].p.z);
      label(ctx, TT(TX.circ), -33, 23.5, 30, -30, 23.5, 24); label(ctx, TT(TX.long), -36, 44, 6, -30, 36.6, 6);
      label(ctx, TT(TX.plex), 8, 39.5, 20, G1.x, G1.y + 0.8, G1.z); label(ctx, TT(TX.gj), IO.x - 25, IO.y - 1.5, IO.z + 3, IO.x - 15.5, IO.y - 6.6, IO.z + 2.6); };
    return sc;
  }

  // ================= ГЛАДКОМУСКУЛНА КЛЕТКА: мембрана и съкратителен апарат (етапи 2 и 3) =================
  // Рамка: nm; мембраната е в y = 0, извънклетъчното пространство е +y. Белтъците са в реален относителен мащаб; йоните са увеличени ≈ 3×.
  function sCell(ctx) {
    ctx.pk = 0.5; ctx.mk = 0.74;
    const T = ctx.T, sc = { g: new T.Group(), ims: [], st: { ready: 1, sh: 0 } }, g = sc.g, low = ctx.low, st = sc.st, V = (x, y, z) => new T.Vector3(x, y, z), yF = -38, DB0 = 48;
    const memM = pMat(ctx, C.mem, { ns: 1.5, na: 0.5, bump: 0.8, ro: 0.6, cc: 0.25, sss: 0.3, k: 0.36, em: "#ffffff", ei: 0.1, key: "cm", fc: "{diffuseColor.rgb*=mix(.45,1.,smoothstep(.5,1.7,abs(vMP.y)));}" }); g.add(new T.Mesh(rbox(T, 116, 3.7, 40, 1.2, 36, 4, 12), memM));
    // нервни окончания: холинергично (ляво), инхибиторно NO/VIP (дясно), симпатиково влакно (отзад)
    const nM = pMat(ctx, C.neu, { ns: 0.12, na: 0.4, bump: 0.5, ro: 0.72, cc: 0.12, sss: 0.3, k: 0.2, ves: 0 });
    { const a = new T.Mesh(lump(T, 20, 1.15, 0.9, 1, 21, 3), nM); a.position.set(-58, 43, -4); const b = new T.Mesh(lump(T, 20, 1.15, 0.9, 1, 22, 3), nM); b.position.set(57, 45, 0); g.add(a, b);
      const sy = tube(ctx, [V(4, 40, -19), V(26, 31, -17), V(44, 27, -16), V(78, 33, -19)], 2.4, null, { mat: nM, seg: 24, rs: 8 }), bd = new T.Mesh(lump(T, 5.5, 1.2, 1, 1, 23, 2), nM); bd.position.set(42, 27.5, -16); g.add(sy, bd); }
    // белтъци
    const F = { m3: protFam(ctx, g, "gpcr", C.m3, 1), gq: protFam(ctx, g, "gq", C.gq, 1), plc: protFam(ctx, g, "plc", C.plc, 1), nscc: protFam(ctx, g, "nscc", C.nscc, 1), cav: protFam(ctx, g, "cav", C.lca, 1), kch: protFam(ctx, g, "kch", C.kch, 1),
      vipr: protFam(ctx, g, "gpcr", C.vipr, 1), sgc: protFam(ctx, g, "sgc", C.sgc, 1, { m: { k: 0.5 } }), cam: protFam(ctx, g, "cam", C.cam, 3), mlck: protFam(ctx, g, "mlck", C.mlck, 1), s1: protFam(ctx, g, "s1", C.myo, 16, { s: 8 }), act: protFam(ctx, g, "actin", C.act, 60, { s: 2.75, m: { ns: 0.4 } }) };
    const PM = { m3: V(-40, 0, 2), plc: V(-28, -7.5, 5), nscc: V(-13, 0.4, 0), cav: V(12, 0, 0), kch: V(34, 0, -2), vipr: V(49, 0, 6), sgc: V(26, -16, 6), mlck: V(12, -24, 4) }, CAMP = [V(8, -14, 4), V(19, -17, -2), V(2, -20, 1)];
    fset(ctx, F.m3, 0, PM.m3.x, 0, PM.m3.z); fset(ctx, F.gq, 0, PM.m3.x, 0, PM.m3.z); fset(ctx, F.plc, 0, PM.plc.x, PM.plc.y, PM.plc.z, 1, 0, 0.5); fset(ctx, F.nscc, 0, PM.nscc.x, PM.nscc.y, PM.nscc.z); fset(ctx, F.cav, 0, PM.cav.x, 0, PM.cav.z);
    fset(ctx, F.kch, 0, PM.kch.x, 0, PM.kch.z); fset(ctx, F.vipr, 0, PM.vipr.x, 0, PM.vipr.z, 1, 0, 1.3); fset(ctx, F.sgc, 0, PM.sgc.x, PM.sgc.y, PM.sgc.z, 1, 0, 0.4, 0.2); fset(ctx, F.mlck, 0, PM.mlck.x, PM.mlck.y, PM.mlck.z, 1, 0.2, 0.4);
    // липиди: главите на двата листа (долният — само предните редове, които се виждат); около белтъците има отвори
    { const sp = 1.5, nx = Math.floor(114 / sp), nz = Math.floor(38 / sp), holes = [[PM.m3, 2.7], [PM.nscc, 3.1], [PM.cav, 5.8], [PM.kch, 4.5], [PM.vipr, 2.7]], N = nx * (nz + 3), im = new T.InstancedMesh(new T.IcosahedronGeometry(0.86, low ? 0 : 1), memM, N); let n = 0;
      for (let b = 0; b < 2; b++) for (let i = 0; i < nx; i++) for (let j = b ? nz - 3 : 0; j < nz; j++) { const x = -57 + (i + (j & 1) * 0.5) * sp + 0.2 * (hsh(i, j) - 0.5), z = -19 + j * sp + 0.2 * (hsh(j, i + 3) - 0.5); let ok = 1; for (let h = 0; h < holes.length; h++) { const dx = x - holes[h][0].x, dz = z - holes[h][0].z; if (dx * dx + dz * dz < holes[h][1] * holes[h][1]) ok = 0; }
        if (ok && n < N) { ctx._m.makeTranslation(x, (b ? -1 : 1) * (2.0 + 0.25 * hsh(i * 7 + b, j)), z); im.setMatrixAt(n++, ctx._m); } }
      im.count = n; im.frustumCulled = false; g.add(im); }
    CAMP.forEach((p, k) => fset(ctx, F.cam, k, p.x, p.y, p.z, 1, k, k * 1.7)); Object.keys(F).forEach(k => fdone(F[k]));
    // съкратителен апарат: дебела нишка (странично полярна), две актинови нишки към плътните телца
    g.add(new T.Mesh(new T.CylinderGeometry(5.2, 5.2, 76, 16, 1).rotateZ(Math.PI / 2).translate(0, yF, 0), pMat(ctx, C.myo, { ns: 0.5, na: 0.5, bump: 0.5, ro: 0.6, cc: 0.2, ani: [0.15, 1, 1], k: 0.15, cc: 0.1 })));
    const dbM = pMat(ctx, C.db, { ns: 0.4, na: 0.4, bump: 0.6, ro: 0.7, cc: 0.1, k: 0.34 }), dbL = new T.Mesh(lump(T, 6, 0.8, 1.5, 1, 31, 2), dbM), dbR = new T.Mesh(lump(T, 6, 0.8, 1.5, 1, 32, 2), dbM); g.add(dbL, dbR);
    // пътища (от позициите на белтъците)
    const P = (a, n) => mkPath(T, a, n || 30), pth = { ach: P([V(-48, 27, 0), V(-43, 13, 1.5), V(-40, 5, 2)]), na: P([V(-13, 17, 0), V(-13, 4, 0), V(-13, -4, 0), V(-15, -15, 1)]), ca: P([V(12, 19, 0), V(12, 6, 0), V(12, -6, 0), V(10.5, -11, 3), CAMP[0]]),
      no: P([V(47, 27, 2), V(38, 11, 4), V(31, 0, 5.5), V(27, -10, 6)]), vip: P([V(51, 27, 4), V(50, 13, 6), V(49, 5, 6)]), ne: P([V(41, 23, -14), V(38, 12, -7), V(35, 5.2, -3)]), k: P([V(34, -13, -2), V(34, 0, -2), V(34, 8, -2), V(37, 19, -2)]) };
    const ach = molMesh(ctx, sc, "ach", C.ach, 12, 0.95), na = molMesh(ctx, sc, "ion", C.na, 10, 0.75), ca = molMesh(ctx, sc, "ion", C.ca, 44, 0.75), no = molMesh(ctx, sc, "no", C.no, 10, 0.75), vip = molMesh(ctx, sc, "pep", C.vip, 5, 0.95), ne = molMesh(ctx, sc, "ne", C.ne, 10, 0.9), kk = molMesh(ctx, sc, "ion", C.k, 10, 0.8);
    sc.upd = (c2, S, dt, t, i) => {
      const p = S.p || {}, ac = clamp(num(p.ach, 0) / 100, 0, 1), sy = clamp(num(p.sym, 0) / 100, 0, 1), spk = Math.max(0, num(S.spk, 0)), Vtr = num(S.Vtr, num(S.Vm, -50)), ten = clamp(num(S.ten, 0), 0, 2.5), force = clamp(num(S.force, 0), 0, 100), opn = Vtr > -40 && spk > 0 ? 1 : 0, rel = i === 2 ? 1 : 0;
      vmCol(ctx, Vtr, memM.emissive); memM.emissiveIntensity = 0.16;
      // ACh при M₃ и Na⁺ през катионния канал ∝ ach; Ca²⁺ през L-канала само над прага, скорост и брой ∝ spk
      run(ctx, ach, pth.ach, 11 * ac, t * 0.16, 1, 1.6, 1); run(ctx, na, pth.na, 9 * ac, t * 0.3, 1, 0.6, 2); F.m3.mat.emissiveIntensity = 0.35 * ac; F.nscc.mat.emissiveIntensity = 0.3 * ac;
      st.caT = (st.caT || 0) + dt * (0.25 + 0.06 * spk) * opn; run(ctx, ca, pth.ca, opn * Math.min(12, 2 + spk * 1.3), st.caT, 1, 0.5, 3); F.cav.mat.emissiveIntensity = opn * clamp(0.25 + spk / 10, 0, 0.9);
      // Ca²⁺–калмодулин (4 : 1) и свободен Ca²⁺ в цитоплазмата ∝ ten; MLCK свети ∝ ten
      const occ = sm(ten / 0.7); for (let k = 0; k < 12; k++) { const c = CAMP[k >> 2], q = k & 3; if (q < Math.round(occ * 4)) put(ctx, ca, c.x + (q & 1 ? 1 : -1) * 0.9, c.y + (q & 2 ? 0.7 : -0.9), c.z + (q & 2 ? 2 : -2), 1, 0, 0); }
      const nf = 16 * sm(ten / 1.2); for (let k = 0; k < nf; k++) put(ctx, ca, -28 + 56 * hsh(k, 1) + 1.5 * Math.sin(t * 0.9 + k), -12 - 16 * hsh(k, 2) + 1.2 * Math.sin(t * 1.1 + k * 2), -10 + 22 * hsh(k, 3), Math.min(1, nf - k), 0, 0);
      F.mlck.mat.emissiveIntensity = clamp(ten * 0.6, 0, 0.9); F.cam.mat.emissiveIntensity = 0.3 * occ;
      // отпускане: NO → sGC, VIP → рецептор (сценарий); норадреналин и K⁺ ∝ sym
      if (rel) { run(ctx, no, pth.no, 9, t * 0.13, 1, 1.8, 4); run(ctx, vip, pth.vip, 4, t * 0.09, 1, 1.2, 5); }
      F.sgc.mat.emissiveIntensity = rel * (0.35 + 0.25 * Math.sin(t * 2.2)); F.vipr.mat.emissiveIntensity = rel * 0.3;
      run(ctx, ne, pth.ne, 9 * sy, t * 0.14, 1, 1.5, 6); run(ctx, kk, pth.k, 9 * sy, t * 0.28, 1, 0.5, 7); F.kch.mat.emissiveIntensity = 0.4 * sy;
      // плъзгане: плътните телца се приближават ∝ force (до 20 %); главите на миозина правят работен ход ∝ ten
      st.sh = ease(st.sh, 0.2 * force / 100, 4, dt); const xL = -DB0 * (1 - st.sh), xR = DB0 * (1 - st.sh), act = sm(ten / 0.35);
      dbL.position.set(xL - 4, yF + 19.5, 0); dbR.position.set(xR + 4, yF - 19.5, 0); F.s1.mat.emissiveIntensity = 0.35 * act;
      for (let k = 0; k < 30; k++) { const an = k * -2.9; fset(ctx, F.act, k, xL + 1 + k * 2.75, yF + 19.5 + 1.5 * Math.cos(an), 1.5 * Math.sin(an), 1, an, 0, 0); fset(ctx, F.act, 30 + k, xR - 1 - k * 2.75, yF - 19.5 + 1.5 * Math.cos(an), 1.5 * Math.sin(an), 1, an, 0, 0); }
      for (let k = 0; k < 16; k++) { const up = k < 8, x0 = -28 + (k % 8) * 8, cyc = fr(t * (0.5 + 0.9 * act) * 0.6 + k * 0.37), strk = cyc < 0.6 ? sm(cyc / 0.6) : 1 - sm((cyc - 0.6) / 0.4), b = (up ? 1 : -1) * (act * (-0.5 + 0.95 * strk) + (1 - act) * -0.95), lift = 1 - 0.25 * (1 - act);
        fset(ctx, F.s1, k, x0 + 8 * Math.sin(b), yF + (up ? 1 : -1) * (5 + 8 * Math.cos(b) * lift), (k % 2 ? 1 : -1) * 1.5, 1, up ? -Math.PI / 2 : Math.PI / 2, up ? b : -b, 0); }
      fdone(F.act); fdone(F.s1); flush(sc);
    };
    sc.lab = (c2, S, i) => {
      if (i === 1) { label(ctx, TT(TX.m3), PM.m3.x - 2, 17, 6, PM.m3.x, 4, 2); label(ctx, TT(TX.lca), PM.cav.x + 6, 22, 4, PM.cav.x, 9, 0); label(ctx, TT(TX.cam), CAMP[1].x + 16, CAMP[1].y + 3, 6, CAMP[1].x + 2, CAMP[1].y, CAMP[1].z); label(ctx, TT(TX.mlck), PM.mlck.x - 16, PM.mlck.y - 1, 8, PM.mlck.x - 3, PM.mlck.y, PM.mlck.z);
        label(ctx, TT(TX.myo), 6, yF - 12, 14, 2, yF - 5, 5); label(ctx, TT(TX.act), -34, yF + 30, 8, -30, yF + 21, 1); }
      else { label(ctx, TT(TX.varI), 56, 17, 16, 55, 29, 10); label(ctx, TT(TX.sgc), PM.sgc.x - 15, PM.sgc.y - 7, 10, PM.sgc.x - 3, PM.sgc.y, PM.sgc.z); label(ctx, TT(TX.vipr), PM.vipr.x + 9, 14, 8, PM.vipr.x, 3.5, 6); label(ctx, TT(TX.kch), PM.kch.x - 14, 16, 2, PM.kch.x, 3.5, -2);
        label(ctx, TT(TX.symp), 14, 46, -12, 24, 33, -17); label(ctx, TT(TX.db), st.sh * 0 + DB0 + 6, yF - 32, 6, DB0 * (1 - st.sh) + 4, yF - 22, 0); } };
    return sc;
  }

  // ================= обща логика =================
  // камера за етап: [x, y, z, r, th, phi] в единиците на сцената (умножават се по SCL)
  const FOC = [[3, 33, 0, 132, 0.5, 1.08], [-2, -20, 0, 172, 0.2, 1.34], [28, -6, 0, 128, 0.28, 1.34], [0, -0.2, 0, 10.8, 0.14, 0.9], [-0.6, -1.4, 0, 41, 0.16, 1.46], [-3.6, -4.2, 0, 30, 0.14, 1.48], [0, 1.6, 0, 29, 0.08, 1.34]];
  const SCN = [0, 1, 1, 2, 3, 3, 4];   // етап → сцена (0 стена, 1 клетка, 2 сегмент, 3 стомах, 4 бримки)
  const NARK = [1.2, 1.38, 1.3, 1.42, 1.12, 1.2, 1.4];   // тесен екран: камерата се отдалечава
  const EXPO = [0.92, 0.9, 0.95, 0.95, 0.95], LK = [0.62, 0.5, 0.72, 0.72, 0.72];
  const MB = [sWall, sCell, sPeri, sStom, sSeg];
  function mkCfg(H, id, h, nar) {
    const foc = FOC.map((f, i) => { const q = f.slice(), k = SCL[SCN[i]]; for (let j = 0; j < 4; j++) q[j] *= k; if (nar) q[3] *= NARK[i]; return q; });
    return {
      id, title: TX.title, intro: isReal() ? TX.intro : TX.introS, h: h || 460, dur: 9,
      cam: (f => ({ r: f[3], th: f[4], phi: f[5], target: [f[0], f[1], f[2]], min: 3, max: 400, fov: 38 }))(foc[0]),
      foc, legend: LEGS[0].map(k => { const r = LR[k]; return [Array.isArray(r[0]) ? r[0][0] : r[0], r[1], r[2]]; }), stages: STG,
      build(G, T, ctx) { build(G, T, ctx, H); },
      update(ctx, i, u, dt, tAbs) { if (ctx.dead || H.dead) return; try { update(ctx, i, u, dt, tAbs); } catch (e) { if (!ctx.errLogged) { ctx.errLogged = 1; console.error("gimot-3d update:", e); } } },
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
    G.ren.localClippingEnabled = true; G.cam.near = 0.5; G.cam.far = 900; G.cam.updateProjectionMatrix();
    const V = (x, y, z) => new T.Vector3(x, y, z);
    Object.assign(ctx, { _a: V(0, 0, 0), _b: V(0, 0, 0), _v: V(0, 0, 0), _s: V(1, 1, 1), _m: new T.Matrix4(), _q: new T.Quaternion(), _eu: new T.Euler(), _col: new T.Color(), cLo: lin(T, "#5f73c4"), cHi: lin(T, C.vHi) });
    ctx.si = -1; ctx.cur = -1; ctx.fr = 0; ctx.tS = 0; ctx.sc = {};
    ctx.labP = []; ctx.leadT = []; ctx.leadO = new Uint8Array(8); for (let k = 0; k < 8; k++) { ctx.labP.push(["", V(0, 0, 0)]); ctx.leadT.push(V(0, 0, 0)); } ctx.labOut = [];
    { const lg = new T.BufferGeometry(); lg.setAttribute("position", new T.BufferAttribute(new Float32Array(48), 3)); const ll = new T.LineSegments(lg, new T.LineBasicMaterial({ color: lin(T, "#ced4da"), transparent: true, opacity: 0.6, depthTest: false })); ll.frustumCulled = false; ll.renderOrder = 30; sc.add(ll); ctx.lead = ll; }   // водещи линии етикет → обект
    if (REAL && window.ORG && ORG.env) ORG.env(G).catch(() => {});
    { const k = new T.DirectionalLight(0xffffff, REAL ? 0.5 : 0.75); k.position.set(3, 5, 6); sc.add(k); }
    buildHud(ctx);
    const wrapEl = G.cv.parentNode;
    { const c = document.createElement("div"); c.className = "credit3d gmc"; c.style.cssText = "font-size:11px;line-height:1.35;text-align:left;display:none;z-index:3"; [["top", "auto"], ["bottom", "106px"], ["right", "10px"], ["left", "auto"], ["max-width", "min(320px,80%)"]].forEach(([k, v]) => c.style.setProperty(k, v, "important")); wrapEl.appendChild(c); ctx.credit = c;
      const b = document.createElement("button"); b.className = "b"; b.type = "button"; b.style.cssText = "position:absolute;right:10px;bottom:58px;z-index:3;min-height:44px;font-size:12px;padding:6px 12px"; b.textContent = TT(TX.cred); b.setAttribute("aria-expanded", "false"); b.onclick = () => { const on = c.style.display === "none"; c.style.display = on ? "" : "none"; b.setAttribute("aria-expanded", on ? "true" : "false"); }; wrapEl.appendChild(b); ctx.credB = b; }
    const m0 = sWall(ctx); ctx.sc[0] = m0; m0.g.scale.setScalar(SCL[0]); sc.add(m0.g);
  }
  function sceneOf(ctx, k) { let m = ctx.sc[k]; if (m) return m; m = MB[k](ctx); ctx.sc[k] = m; m.g.scale.setScalar(SCL[k]); m.g.visible = false; ctx.G.scene.add(m.g); return m; }
  // смяна на сцената само с видимост: общият stageViewer сам прави снимка → приближаване → разтваряне
  function swapTo(ctx, i) {
    const k = SCN[i]; sceneOf(ctx, k); ctx.cur = i;
    Object.keys(ctx.sc).forEach(q => { ctx.sc[q].g.visible = +q === k; });
    clearTimeout(ctx.preT); const nk = SCN[(i + 1) % SCN.length]; if (!ctx.sc[nk]) ctx.preT = setTimeout(() => { if (!ctx.dead) try { sceneOf(ctx, nk); } catch (e) { console.warn("gimot-3d prebuild", e); } }, 1500);
  }
  function update(ctx, i, u, dt) {
    const S = ctx.S = ctx.get() || {}; dt = Math.min(0.05, Math.max(0, dt)); ctx.fr++; ctx.tS += dt;
    if (i !== ctx.si) { ctx.si = i; legend(ctx, i); }
    if (ctx.cur !== i) swapTo(ctx, i);
    const k = SCN[ctx.cur], cur = ctx.sc[k];
    { const ex = EXPO[k] * (ctx.real ? 1 : 1.08); if (ctx.G.ren.toneMappingExposure !== ex) ctx.G.ren.toneMappingExposure = ex; }
    { const sc = ctx.G.scene, key = k + "|" + sc.children.length; if (ctx.lkK !== key) { ctx.lkK = key; for (let j = 0; j < sc.children.length; j++) { const o = sc.children[j]; if (o.isLight) { if (o.userData.gm0 == null) o.userData.gm0 = o.intensity; o.intensity = o.userData.gm0 * LK[k]; } } } }
    if (cur) cur.upd(ctx, S, dt, ctx.tS, ctx.cur);
    if (ctx.credit) { const key = k + "|" + (window.PHYS_LANG || "") + ctx.real;
      if (ctx.crK !== key) { ctx.crK = key; ctx.credit.textContent = TT(k === 3 ? TX.credO : k === 1 ? TX.credP : k === 0 ? TX.credW : TX.credT); ctx.credB.textContent = TT(TX.cred); } }
    hudUpd(ctx, S, i);
    ctx.labOut.length = 0; ctx.nl = 0; ctx.maxL = ctx.G.cv.clientWidth < 520 ? 4 : 6;
    if (cur && cur.st.ready === 1) { cur.lab(ctx, S, i); const q = SCL[k], P = ctx.lead.geometry.attributes.position; let n = 0; for (let j = 0; j < ctx.nl; j++) { const a = ctx.labP[j][1].multiplyScalar(q); if (ctx.leadO[j]) { const b = ctx.leadT[j]; P.setXYZ(n++, a.x, a.y, a.z); P.setXYZ(n++, b.x * q, b.y * q, b.z * q); } } ctx.lead.geometry.setDrawRange(0, n); P.needsUpdate = true; }
    else ctx.lead.geometry.setDrawRange(0, 0);
  }
  function legend(ctx, i) {
    const el = ctx.G.cv.closest(".stage-card"), lg = el && el.querySelector(".legend"); if (!lg) return;
    lg.innerHTML = `<div style="flex-basis:100%;width:100%;margin-bottom:4px;font-size:14px;line-height:1.4;color:var(--ink)">${TT(MZD[i])}</div>` + LEGS[i].map(k => LR[k]).slice(0, 7).map(([c, l, sh]) => `<span>${sw(c, sh)}${TT(l)}</span>`).join("");
  }
  const regN = r => TT(r === 1 ? TX.rDu : r === 2 ? TX.rIl : TX.rSt);
  function stats(ctx, i) {
    const S = ctx.S, p = S.p || {}, f0 = v => fx(num(v, 0), 0), f1 = v => fx(num(v, 0), 1), f2 = v => fx(num(v, 0), 2), mv = v => f1(v) + " mV", pc = v => f0(v) + " %", yn = v => TT(num(v, 0) ? TX.on : TX.off);
    if (i === 0) return [[TT(TX.sReg), regN(num(p.reg, 0))], [TT(TX.sF), f1(S.f) + " " + TT(TX.perMin)], [TT(TX.sT), f1(S.Tsw) + " s"], [TT(TX.sVm), mv(S.Vm)], [TT(TX.sVb), mv(S.Vb)]];
    if (i === 1) return [[TT(TX.sAch), pc(p.ach)], [TT(TX.sVpk), mv(S.Vpk)], [TT(TX.sSpk), yn(S.spikeOn)], [TT(TX.sDuty), pc(100 * num(S.duty, 0))], [TT(TX.sForce), pc(S.force)]];
    if (i === 2) return [[TT(TX.sSym), pc(p.sym)], [TT(TX.sVb), mv(S.Vb)], [TT(TX.sVpk), mv(S.Vpk)], [TT(TX.sSpk), yn(S.spikeOn)], [TT(TX.sForce), pc(S.force)]];
    if (i === 3) return [[TT(TX.sAch), pc(p.ach)], [TT(TX.sFpk), pc(S.Fpk)], [TT(TX.sF), f1(S.f) + " " + TT(TX.perMin)], [TT(TX.sT), f1(S.Tsw) + " s"]];
    if (i === 4) return [[TT(TX.sV), f0(S.V) + " mL"], [TT(TX.sLeft), pc(100 * num(S.Vfrac, 0))], [TT(TX.sRate), f1(S.rate) + " mL/min"], [TT(TX.sGs), f2(S.gs) + " " + TT(TX.rel)], [TT(TX.sTm), f0(S.tm) + " min"]];
    if (i === 5) return [[TT(TX.sFat), pc(p.fat)], [TT(TX.sBrake), f2(S.brake)], [TT(TX.sRate), f1(S.rate) + " mL/min"], [TT(TX.sLeft), pc(100 * num(S.Vfrac, 0))]];
    return [[TT(TX.sReg), regN(num(p.reg, 0))], [TT(TX.sF), f1(S.f) + " " + TT(TX.perMin)], [TT(TX.sSpk), yn(S.spikeOn)], [TT(TX.sFpk), pc(S.Fpk)], [TT(TX.sV), f0(S.V) + " mL"]];
  }
  // HUD: два реда числа + следа на Vtr с прага −40 mV (етапи 1–3)
  const TRN = 150;
  function buildHud(ctx) {
    const w = ctx.G.cv.parentNode, d = document.createElement("div");
    d.style.cssText = "position:absolute;left:10px;bottom:10px;z-index:2;pointer-events:none;font-size:12.5px;font-weight:600;background:color-mix(in srgb,var(--panel) 88%,transparent);border:1px solid var(--line);border-radius:10px;padding:6px 9px;max-width:min(340px,64%);font-variant-numeric:tabular-nums";
    d.innerHTML = `<canvas data-k="c" width="300" height="84" style="display:none;width:150px;height:42px;margin-bottom:3px"></canvas><div data-k="t"></div><div data-k="s" style="font-weight:500;color:var(--muted);margin-top:2px"></div>`;
    w.appendChild(d); const cv = d.querySelector("[data-k=c]");
    ctx.hud = { d, cv, g: cv.getContext("2d"), t: d.querySelector("[data-k=t]"), s: d.querySelector("[data-k=s]"), key: "", tr: new Float32Array(TRN).fill(-50), n: 0, lt: -1, on: false };
  }
  function hudUpd(ctx, S, i) {
    const H = ctx.hud; if (!H) return;
    { const t = num(S.t, 0); if (t < H.lt || t - H.lt > 0.12) { H.lt = t; H.tr[H.n % TRN] = num(S.Vtr, num(S.Vm, -50)); H.n++; } }   // проба на ≈ 0,12 s от времето на модела
    if (ctx.fr % 6) return;
    const nar = ctx.G.cv.clientWidth < 520, f0 = v => fx(num(v, 0), 0), f1 = v => fx(num(v, 0), 1), f2 = v => fx(num(v, 0), 2), p = S.p || {}, tr = i < 3; let a = "", b = "";
    if (tr !== H.on) { H.on = tr; H.cv.style.display = tr ? "block" : "none"; }
    if (tr) { const g = H.g, W = 300, Hh = 84, y = v => Hh - 4 - (clamp(v, -70, -10) + 70) / 60 * (Hh - 8); g.clearRect(0, 0, W, Hh);
      g.strokeStyle = "#868e96"; g.lineWidth = 1.5; g.setLineDash([6, 5]); g.beginPath(); g.moveTo(0, y(-40)); g.lineTo(W, y(-40)); g.stroke(); g.setLineDash([]);
      g.strokeStyle = "#c8102e"; g.lineWidth = 2.5; g.beginPath(); const m = Math.min(H.n, TRN); for (let k = 0; k < m; k++) { const v = H.tr[(H.n - m + k) % TRN], x = W - (m - 1 - k) * (W / (TRN - 1)); if (k) g.lineTo(x, y(v)); else g.moveTo(x, y(v)); } g.stroke(); }
    if (i === 0) { a = "Vm " + f1(S.Vm) + " mV · " + f1(S.f) + " " + TT(TX.perMin); b = TT(TX.sT) + " " + f1(S.Tsw) + " s · " + TT(TX.thr); }
    else if (i === 1) { a = "Vm " + f1(S.Vtr) + " mV · " + TT(TX.sForce) + " " + f0(S.force) + " %"; b = "ACh " + f0(p.ach) + " % · " + TT(num(S.spikeOn, 0) ? TX.sSpk : TX.sub0); }
    else if (i === 2) { a = TT(TX.sVb) + " " + f1(S.Vb) + " mV · " + TT(TX.sForce) + " " + f0(S.force) + " %"; b = TT(TX.sSym) + " " + f0(p.sym) + " % · " + TT(num(S.spikeOn, 0) ? TX.sSpk : TX.sub0); }
    else if (i === 3) { a = TT(TX.sFpk) + " " + f0(S.Fpk) + " % · ACh " + f0(p.ach) + " %"; b = f1(S.f) + " " + TT(TX.perMin) + " · " + TT(num(S.spikeOn, 0) ? TX.sSpk : TX.sub0); }
    else if (i === 4) { a = f0(S.V) + " mL · " + f1(S.rate) + " mL/min"; b = TT(TX.sTm) + " " + f0(S.tm) + " min · " + TT(TX.sGs) + " " + f2(S.gs); }
    else if (i === 5) { a = TT(TX.sBrake) + " " + f2(S.brake) + " · " + f1(S.rate) + " mL/min"; b = TT(TX.sFat) + " " + f0(p.fat) + " % · " + f0(S.V) + " mL"; }
    else { a = regN(num(p.reg, 0)) + " " + f1(S.f) + " " + TT(TX.perMin) + " · " + TT(TX.sFpk) + " " + f0(S.Fpk) + " %"; b = !p.ev && num(S.V, 0) < 1 ? TT(TX.fasting) + " · " + TT(TX.mmc) : f0(S.V) + " mL · " + TT(num(S.spikeOn, 0) ? TX.sSpk : TX.sub0); }
    const k = a + "|" + b + "|" + nar; if (k !== H.key) { H.key = k; H.t.textContent = a; H.s.textContent = b; H.d.style.fontSize = nar ? "11.5px" : "12.5px"; }
  }
  function dispose(ctx) {
    if (!ctx || ctx.dead) return; ctx.dead = true; clearTimeout(ctx.preT);
    try {
      const G = ctx.G; if (!G) return;
      G.scene.traverse(o => { if (o.geometry) o.geometry.dispose(); if (o.material) (Array.isArray(o.material) ? o.material : [o.material]).forEach(m => m.dispose()); });
      if (G.scene.environment) { G.scene.environment.dispose(); G.scene.environment = null; }
      [ctx.credit, ctx.credB, ctx.hud && ctx.hud.d].forEach(el => { if (el) el.remove(); }); ctx.sc = {}; ctx.hud = null; ctx.H = null;
      if (window.SEC3D && SEC3D[ID] && SEC3D[ID]._ctx === ctx) SEC3D[ID]._ctx = null;
    } catch (e) { /* вече изчистено */ }
  }

  // ---------- регистрация ----------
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
