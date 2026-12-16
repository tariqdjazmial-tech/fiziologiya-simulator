/* ===== respreg: 3D „Регулация на дишането“ — ствол → нерви → диафрагма; хеморецептори (микро). САМО рендерира getState(). =====
   getState() = {...s, ...derived, p} от site/js/sections/respreg.js (живото състояние на стария изглед, window.__R3); при липса — MOCK() от spec.json.
   Сцени (една активна; смяната е с кратко преливане):
     макро (cm; началото е стерналният ъгъл; без човешка фигура — само участващите органи, в истинско взаимно разположение) — етапи 1, 2, 4, 5, 6, 7:
       мозък — „Human brain, Cerebrum & Brainstem“ (pranktoy, CC BY 4.0, ORG);
       бели дробове — HuBMAP HRA (CC BY 4.0, hraLungRaw()), вписани в кутията на BodyParts3D; трахея, бронхи, диафрагма, аорта — BodyParts3D © DBCLS (CC BY-SA 2.1 JP);
       гръбначен мозък, n. phrenicus, n. vagus, n. IX, каротидни артерии и каротидно телце — процедурни, по анатомични опорни точки в същата рамка;
       ядрата на дихателния център (ДДГ, пре-Бьотцингер, ВДГ, пневмотаксичен) — групи неврони, увеличени, поставени спрямо оста на ствола от модела на мозъка;
       дишане: диафрагмата и основите на белите дробове се изместват с еднакво поле на деформация ∝ vol (не се застъпват).
     микро (µm) — етап 3: капиляр с плътни връзки (кръвно-мозъчна бариера), ликвор, хемочувствителен неврон;
     вложка (закрепена към камерата) — етап 4: гломусна клетка тип I (K⁺ канали, Ca²⁺, везикули, окончание на n. IX).
   Входни променливи: PaCO2, PaO2, PAO2, pH, H, VA, RR, VT, VE, Ti, cen, hyp, acid, exr, drive, ramp, vol, insp, hering, hv, bh, vag, copd, sens, pnx, ex, fio2, alt, co2, hco3, p.pre.
   SEC3D.respreg.mount(wrap, getState) → stop: заменя wrap с поетапен изглед (stageViewer) на същото място. */
(function () {
  "use strict";
  const ID = "respreg";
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
  const BODY_M = [0, 0.545, 0.108];   // стерналният ъгъл в общата рамка на моделите m/bp_*.txt (m) → начало на координатите (както в ecg-3d.js)
  const BPL = { min: [-11.8, -16.8, -18.2], max: [11.5, 7.0, -1.6] };   // кутия на m/bp_lungs.txt в тази рамка (cm), измерена веднъж

  // ---------- цветове (ZC / 3D_API.md; без зелено, жълто, златисто, кремаво) ----------
  const C = {
    brain: "#c8737c", act: "#fd7e14", actD: "#6e3a40", aff: "#5c7cfa", cmd: "#be4bdb", nerve: "#a8969f", cord: "#b9a6ae",
    lung: "#c4566a", aw: "#a27c86", dia: "#8f3a33", art: "#b02a37", cut: "#dee2e6",
    o2: "#ff6b6b", co2: "#adb5bd", h: "#e03131", hco3: "#1c7ed6", h2o: "#99e9f2", k: "#7950f2", ca: "#74c0fc", atp: "#ff8787", prot: "#9c36b5",
    endo: "#bf98a2", tj: "#4c3d5e", astro: "#7d7296", neu: "#9c6f80", nuc: "#4a3a63", glom: "#b07f92", ves: "#5c4a6e", rbc: "#9a1b24",
    back: "#1d1a22", plate: "#15171c", plateL: "#5c636e"
  };

  // ---------- текстове ----------
  const TX = {
    title: L("Регулация на дишането в 3D: от ствола до диафрагмата", "Control of breathing in 3D: from the brainstem to the diaphragm"),
    intro: L("Показани са само участващите органи: мозъкът, дихателните пътища, белите дробове и диафрагмата са реални модели в истински мащаб и взаимно разположение. Ядрата на ствола и хеморецепторите са увеличени, за да се виждат. Импулсите и йоните не са в мащаб.",
      "Only the organs involved are shown: the brain, airways, lungs and diaphragm are real models at true scale and in their true relative positions. The brainstem nuclei and the chemoreceptors are enlarged so that they can be seen. Impulses and ions are not to scale."),
    introS: L("Опростен изглед: същите сцени без отражения от среда.", "Simplified view: the same scenes without environment reflections."),
    load: L("Зареждане на моделите…", "Loading the models…"),
    credit: L("3D: мозък — pranktoy (CC BY 4.0); бели дробове — HuBMAP HRA (CC BY 4.0); бронхи, диафрагма, аорта — BodyParts3D © DBCLS (CC BY-SA 2.1 JP)",
      "3D: brain — pranktoy (CC BY 4.0); lungs — HuBMAP HRA (CC BY 4.0); bronchi, diaphragm, aorta — BodyParts3D © DBCLS (CC BY-SA 2.1 JP)"),
    creditS: L("3D: pranktoy (CC BY 4.0), HuBMAP HRA (CC BY 4.0), BodyParts3D © DBCLS (CC BY-SA 2.1 JP)", "3D: pranktoy (CC BY 4.0), HuBMAP HRA (CC BY 4.0), BodyParts3D © DBCLS (CC BY-SA 2.1 JP)"),
    drg: L("Дорзална група", "Dorsal group"), pbc: L("Пре-Бьотцингер", "Pre-Bötzinger"), vrg: L("Вентрална група", "Ventral group"), prg: L("Пневмотаксичен ц.", "Pneumotaxic centre"),
    cordL: L("Гръбначен мозък", "Spinal cord"), phr: L("Диафрагмален нерв", "Phrenic nerve"), c35: L("C3–C5", "C3–C5"), dia: L("Диафрагма", "Diaphragm"), lungs: L("Бели дробове", "Lungs"),
    cbody: L("Каротидно телце", "Carotid body"), n9: L("Нерв IX", "Nerve IX"), cca: L("Каротидна артерия", "Carotid artery"), glom: L("Гломусна клетка", "Glomus cell"), kch: L("K⁺ канали", "K⁺ channels"), term: L("Окончание IX", "IX ending"),
    vagus: L("Блуждаещ нерв", "Vagus nerve"), recp: L("Рецептори за разтягане", "Stretch receptors"), vagot: L("Ваготомия", "Vagotomy"),
    cortex: L("Моторна кора", "Motor cortex"), prop: L("От проприоцепторите", "From proprioceptors"), stem: L("Ствол", "Brainstem"), chemo: L("Хемочувствителна зона", "Chemosensitive area"),
    cap: L("Капиляр", "Capillary"), tj: L("Плътни връзки", "Tight junctions"), csf: L("Ликвор", "CSF"), neuron: L("Хемочувствителен неврон", "Chemosensitive neuron"), astro: L("Астроцит", "Astrocyte"), feet: L("Крачета на астроцити", "Astrocyte end-feet"), peri: L("Перицит", "Pericyte"),
    // HUD
    apnea: L("Апнея: няма рампа, диафрагмата е неподвижна", "Apnoea: no ramp, the diaphragm is still"), hvOn: L("волева хипервентилация", "voluntary hyperventilation"), bhOn: L("задържане на дъха", "breath-hold"),
    insp: L("вдишване", "inspiration"), exp: L("издишване (пасивно)", "expiration (passive)"), hCen: L("централен стимул", "central drive"), hHyp: L("хипоксичен стимул", "hypoxic drive"), hAcid: L("H⁺ стимул", "H⁺ drive"),
    hHB: L("Х–Б активност", "H–B activity"), hVag: L("вагусите са прекъснати", "the vagi are cut"), hEx: L("кора и мускули", "cortex and muscles"), hSens: L("чувствителност на центъра", "centre sensitivity"),
    // статистики
    sRR: L("Честота", "Rate"), sVT: L("Дихателен обем", "Tidal volume"), sVE: L("Минутна вентилация", "Minute ventilation"), sVA: L("Алвеоларна вентилация", "Alveolar ventilation"), sTi: L("Вдишване Ti", "Inspiration Ti"),
    sPaCO2: L("PaCO₂", "PaCO₂"), sPaO2: L("PaO₂", "PaO₂"), spH: L("pH", "pH"), sCen: L("Централен стимул", "Central drive"), sHyp: L("Хипоксичен стимул", "Hypoxic drive"), sAcid: L("Стимул от H⁺", "H⁺ drive"),
    sExr: L("Нервен стимул (натоварване)", "Neural drive (exercise)"), sHB: L("Херинг–Бройер", "Hering–Breuer"), sSens: L("Чувствителност", "Sensitivity"), sDrive: L("Общ стимул", "Total drive"), sVag: L("Вагуси", "Vagi"),
    on: L("цели", "intact"), off: L("прекъснати", "cut")
  };

  // ---------- етапи (spec.json → t, short, badge, d) + английски ----------
  const SD = [
    ["Дихателният център в ствола", "The respiratory centre in the brainstem", "Център", "Centre", "1",
      "Ритъмът се създава в продълговатия мозък: дорзалната група (вдишване), пре-Бьотцингеровият комплекс (генератор) и вентралната група (усилено дишане). Пневмотаксичният център в моста скъсява вдишването.",
      "The rhythm is generated in the medulla: the dorsal group (inspiration), the pre-Bötzinger complex (the generator) and the ventral group (forced breathing). The pneumotaxic centre in the pons shortens inspiration."],
    ["Рампа → диафрагмален нерв → диафрагма", "Ramp → phrenic nerve → diaphragm", "Рампа", "Ramp", "2",
      "Сигналът към диафрагмата нараства постепенно ≈2 s (рампа), после спира рязко. По диафрагмалния нерв (C3–C5) той свива диафрагмата и белите дробове се разширяват; издишването е пасивно.",
      "The signal to the diaphragm rises gradually for ≈2 s (a ramp) and then stops abruptly. Through the phrenic nerve (C3–C5) it contracts the diaphragm and the lungs expand; expiration is passive."],
    ["Централни хеморецептори: CO₂ → H⁺", "Central chemoreceptors: CO₂ → H⁺", "Централни", "Central", "3",
      "CO₂ минава свободно през кръвно-мозъчната бариера (HCO₃⁻ и H⁺ — трудно). В ликвора CO₂ + H₂O → H⁺ + HCO₃⁻; H⁺ дразни хемочувствителната зона на вентралния продълговат мозък. Това е най-силният стимул: +5 mmHg PaCO₂ удвоява вентилацията.",
      "CO₂ crosses the blood–brain barrier freely (HCO₃⁻ and H⁺ hardly at all). In the CSF CO₂ + H₂O → H⁺ + HCO₃⁻; H⁺ stimulates the chemosensitive area of the ventral medulla. It is the strongest stimulus: +5 mmHg PaCO₂ doubles ventilation."],
    ["Периферни хеморецептори: каротидно телце", "Peripheral chemoreceptors: the carotid body", "Периферни", "Peripheral", "4",
      "Гломусните клетки (тип I) усещат нисък PaO₂: O₂-чувствителни K⁺ канали се затварят, клетката се деполяризира, влиза Ca²⁺ и се отделят невромедиатори към n. IX. Стимулът става силен едва под ≈60 mmHg; реагират и на H⁺.",
      "Glomus (type I) cells sense a low PaO₂: O₂-sensitive K⁺ channels close, the cell depolarises, Ca²⁺ enters and transmitters are released onto nerve IX. The stimulus becomes strong only below ≈60 mmHg; the cells also respond to H⁺."],
    ["Рефлекс на Херинг–Бройер", "The Hering–Breuer reflex", "Х–Б", "H–B", "5",
      "Рецепторите за разтягане в гладката мускулатура на бронхите се активират при голям обем (VT > ≈1 L) и по n. vagus спират вдишването. Без вагусите дишането е по-бавно и по-дълбоко.",
      "Stretch receptors in the bronchial smooth muscle fire at large volumes (VT > ≈1 L) and stop inspiration via the vagus. Without the vagi breathing is slower and deeper."],
    ["Натоварване и височина", "Exercise and altitude", "Интеграция", "Integration", "6",
      "При натоварване вентилацията расте ×10 почти без промяна в PaCO₂ — стимулът е нервен (кора, проприоцептори). На височина хипоксията засилва дишането, но хипокапнията го спира, докато бъбреците не компенсират (аклиматизация).",
      "In exercise ventilation rises ×10 with almost no change in PaCO₂ — the stimulus is neural (cortex, proprioceptors). At altitude hypoxia drives breathing, but hypocapnia brakes it until the kidneys compensate (acclimatisation)."],
    ["Клиника: опиати и ХОББ", "Clinic: opioids and COPD", "Клиника", "Clinic", "7",
      "Опиатите потискат пре-Бьотцингер (μ-рецептори): по-рядко и плитко дишане, PaCO₂ ↑. При ХОББ с хиперкапния дишането зависи от хипоксичния стимул; много O₂ го премахва и CO₂ расте — целева SaO₂ 88–92 %.",
      "Opioids depress the pre-Bötzinger complex (μ receptors): slower, shallower breathing, PaCO₂ ↑. In COPD with hypercapnia breathing depends on the hypoxic drive; much O₂ removes it and CO₂ rises — target SaO₂ 88–92 %."]
  ];
  const STG = SD.map(a => { L(a[0], a[1]); L(a[2], a[3]); L(a[5], a[6]); EN["#. " + a[0]] = "#. " + a[1]; EN[a[4] + ". " + a[0]] = a[4] + ". " + a[1]; EN[a[4] + ". " + a[2]] = a[4] + ". " + a[3]; EN["<span>" + a[4] + "</span>" + a[2]] = "<span>" + a[4] + "</span>" + a[3]; return { t: a[0], short: a[2], badge: a[4], d: a[5] }; });

  // „В 3D:“ — какво се движи и кое е опростено (над легендата)
  const MZD = [
    L("В 3D: мозъкът е реален модел, полупрозрачен, за да се виждат ядрата в ствола. Ядрата (двустранни) са групи неврони, увеличени ≈10×; светят ∝ активността: дорзалната група ∝ рампата, пре-Бьотцингер — при всяко вдишване, пневмотаксичният център ∝ pnx. Опиатите (sens) ги затъмняват.",
      "In 3D: the brain is a real model, made see-through so that the nuclei in the brainstem can be seen. The nuclei (bilateral) are groups of neurons enlarged ≈10×; they glow ∝ activity: the dorsal group ∝ the ramp, pre-Bötzinger at every inspiration, the pneumotaxic centre ∝ pnx. Opioids (sens) dim them."),
    L("В 3D: импулсите тръгват от C3–C5 по двата диафрагмални нерва с честота ∝ рампата. Диафрагмата слиза ∝ обема (vol) и белите дробове се раздуват; при апнея няма импулси и диафрагмата стои.",
      "In 3D: impulses leave C3–C5 along both phrenic nerves at a rate ∝ the ramp. The diaphragm descends ∝ volume (vol) and the lungs inflate; in apnoea there are no impulses and the diaphragm is still."),
    L("В 3D: срез през вентралната повърхност на продълговатия мозък в истински мащаб (µm): еритроцит 7,5 µm в капиляр ≈7 µm. Ендотелът е непрекъснат, с плътни връзки (тъмни шевове), базална мембрана и перицит; крачетата на астроцитите го покриват почти изцяло. CO₂ минава бариерата, H⁺ и HCO₃⁻ от кръвта отскачат от плътните връзки. CO₂ + H₂O → H⁺ + HCO₃⁻; H⁺ стига до невроните на RTN под пията и те светят ∝ централния стимул. Молекулите са увеличени, движението е забавено.",
      "In 3D: a section through the ventral surface of the medulla at true scale (µm): a 7.5 µm red cell in a ≈7 µm capillary. The endothelium is continuous, with tight junctions (dark seams), a basement membrane and a pericyte; astrocyte end-feet cover almost all of it. CO₂ crosses the barrier, H⁺ and HCO₃⁻ from the blood bounce off the tight junctions. CO₂ + H₂O → H⁺ + HCO₃⁻; H⁺ reaches the RTN neurons under the pia, which glow ∝ the central drive. Molecules are enlarged and motion is slowed."),
    L("В 3D: каротидната бифуркация в шията (истински мащаб); телцето светва ∝ хипоксичния стимул и праща импулси по n. IX към ствола. Вложката: гломусна клетка — K⁺ каналите се затварят ∝ стимула, влиза Ca²⁺, везикулите отделят медиатор.",
      "In 3D: the carotid bifurcation in the neck (true scale); the body glows ∝ the hypoxic drive and sends impulses along nerve IX to the brainstem. Inset: a glomus cell — K⁺ channels close ∝ the drive, Ca²⁺ enters, vesicles release transmitter."),
    L("В 3D: рецепторите за разтягане в бронхите пращат импулси по вагуса при всяко вдишване ∝ обема (над ≈0,6 L). При ваготомия нервът е прекъснат (маркер) и дишането е по-бавно и по-дълбоко.",
      "In 3D: stretch receptors in the bronchi send impulses along the vagus at every inspiration ∝ volume (above ≈0.6 L). After vagotomy the nerve is cut (marker) and breathing is slower and deeper."),
    L("В 3D: при натоварване до ствола стигат импулси от моторната кора и — през задните коренчета и нагоре по гръбначния мозък — от проприоцепторите в мускулите и ставите, ∝ нервния стимул; честотата и дълбочината растат. Крайниците не са показани: коренчетата са отрязани. На височина свети и каротидното телце.",
      "In 3D: in exercise the brainstem receives impulses from the motor cortex and — through the dorsal roots and up the spinal cord — from proprioceptors in the muscles and joints, ∝ the neural drive; rate and depth increase. The limbs are not shown: the roots are cut. At altitude the carotid body glows as well."),
    L("В 3D: при опиати ядрата са тъмни и рампата е рядка (∝ sens). При ХОББ + висок O₂ каротидното телце угасва и CO₂ в кръвта (сиво, ∝ PaCO₂) се натрупва.",
      "In 3D: with opioids the nuclei are dim and the ramp is rare (∝ sens). In COPD + high O₂ the carotid body goes dark and CO₂ in the blood (grey, ∝ PaCO₂) accumulates.")
  ];

  // ---------- легенда по етап (3–7 реда; само цветове, които са в сцената) ----------
  const LR = {
    brain: [C.brain, L("мозък и ствол", "brain and brainstem"), "box"],
    nuc: [C.act, L("ядра и импулси към диафрагмата: ∝ активност", "nuclei and impulses to the diaphragm: ∝ activity")],
    nerve: [C.nerve, L("гръбначен мозък и нерви", "spinal cord and nerves"), "box"],
    lung: [C.lung, L("бели дробове: обем ∝ vol", "lungs: volume ∝ vol"), "box"],
    dia: [C.dia, L("диафрагма: слиза ∝ vol", "diaphragm: descends ∝ vol"), "box"],
    aff: [C.aff, L("сетивни импулси (IX, X)", "sensory impulses (IX, X)")],
    affN: [C.aff, L("импулси от неврона към центъра", "impulses from the neuron to the centre")],
    cmd: [C.cmd, L("импулси от кората и мускулите ∝ стимула", "impulses from the cortex and muscles ∝ drive")],
    art: [C.art, L("каротидни артерии", "carotid arteries"), "box"],
    cb: [C.act, L("каротидно телце: свети ∝ хипоксия", "carotid body: glows ∝ hypoxia")],
    kch: [C.k, L("K⁺ канали: затварят се ∝ хипоксия", "K⁺ channels: close ∝ hypoxia"), "box"],
    ca: [C.ca, L("Ca²⁺ влиза", "Ca²⁺ enters")],
    atp: [C.atp, L("медиатор (АТФ, допамин)", "transmitter (ATP, dopamine)")],
    o2: [C.o2, L("O₂ в кръвта ∝ PaO₂", "O₂ in the blood ∝ PaO₂")],
    co2: [C.co2, L("CO₂: минава бариерата", "CO₂: crosses the barrier")],
    co2b: [C.co2, L("CO₂ в кръвта ∝ PaCO₂", "CO₂ in the blood ∝ PaCO₂")],
    hp: [C.h, L("H⁺ (не минава бариерата)", "H⁺ (does not cross the barrier)")],
    hco3: [C.hco3, L("HCO₃⁻ (не минава бариерата)", "HCO₃⁻ (does not cross the barrier)")],
    co2w: [[C.co2, C.h2o], L("CO₂ (брой ∝ PaCO₂) + H₂O → H⁺ + HCO₃⁻", "CO₂ (number ∝ PaCO₂) + H₂O → H⁺ + HCO₃⁻")],
    hpN: [C.h, L("H⁺: дразни невроните; от кръвта не минава", "H⁺: stimulates the neurons; from the blood it cannot cross")],
    endo: [["#dfcfd2", "#55415f", C.rbc], L("капиляр: ендотел, плътни връзки, еритроцити; перицит", "capillary: endothelium, tight junctions, red cells; pericyte"), "box"],
    neu: [["#c99aa8", C.act], L("RTN неврони: светят ∝ централния стимул", "RTN neurons: glow ∝ central drive"), "box"],
    astro: ["#a698b6", L("астроцит, крачета и глия limitans", "astrocyte, end-feet and glia limitans"), "box"],
    cut: [C.cut, L("прекъснат вагус (ваготомия)", "cut vagus (vagotomy)")],
    aw: [C.aw, L("трахея и бронхи", "trachea and bronchi"), "box"]
  };
  const LEGS = [["brain", "nuc", "nerve"], ["nuc", "nerve", "lung", "dia", "aw"], ["co2w", "hpN", "hco3", "endo", "astro", "neu", "affN"],
    ["art", "cb", "aff", "kch", "ca", "atp", "o2"], ["aff", "nerve", "aw", "lung", "nuc", "cut"], ["cmd", "nuc", "aff", "brain", "nerve", "lung", "dia"], ["nuc", "cb", "co2b", "o2", "lung", "dia", "nerve"]];
  const sw = (c, sh) => (Array.isArray(c) ? c : [c]).map(x => `<i class="${sh || "dot"}" style="background:${x}"></i>`).join("");   // ред с един или няколко цвята
  Object.keys(LR).forEach(k => { const [c, bg, sh] = LR[k], i = sw(c, sh); EN[i + bg] = i + EN[bg]; });
  const PN = { normal: L("Норма", "Normal"), co2: L("Вдишване на 5 % CO₂", "Breathing 5 % CO₂"), alt: L("Височина 4000 m", "Altitude 4000 m"), acid: L("Метаболитна ацидоза", "Metabolic acidosis"),
    ex: L("Физическо натоварване", "Exercise"), opi: L("Предозиране с опиати", "Opioid overdose"), copd: L("ХОББ с хиперкапния", "COPD with hypercapnia"), copdO2: L("ХОББ + висок кислород", "COPD + high oxygen"),
    vag: L("Двустранна ваготомия", "Bilateral vagotomy"), "": L("Собствени стойности", "Custom values") };

  // ---------- MOCK: само докато моделът липсва (spec.json → mock) + бавна вариация ----------
  const MOCKV = { PaCO2: 40, PaO2: 96, PAO2: 102, pH: 7.4, H: 40, VA: 4.3, RR: 12, VT: 0.51, VE: 6.1, Ti: 1.9, cen: 0.2, hyp: 0.1, acid: 0, exr: 0, drive: 4.3,
    ramp: 0.5, vol: 0.3, insp: 1, hering: 0, hv: 0, bh: 0, vag: 0, copd: 0, sens: 100, pnx: 100, ex: 0, fio2: 21, alt: 0, co2: 0, hco3: 24 };
  function MOCK() {
    const t = now(), o = Object.assign({}, MOCKV), T0 = 5, ph = t % T0, Ti = 1.9;
    o.insp = ph < Ti ? 1 : 0; o.ramp = ph < Ti ? 1.02 * ph / Ti : Math.max(0, 1.02 - (ph - Ti) * 12); o.vol = ph < Ti ? 0.51 * (1 - Math.cos(Math.PI * ph / Ti)) / 2 : 0.51 * Math.exp(-(ph - Ti) / 0.5);
    o.p = { co2: 0, alt: 0, fio2: 21, hco3: 24, ex: 0, sens: 100, pnx: 100, vag: 0, copd: 0, pre: "normal" };
    return o;
  }
  function defGet() {
    try { const S = window.__S && window.__S[ID], M = window.__M && window.__M[ID]; if (S && S.s && M && M.derived) return Object.assign({}, S.s, M.derived(S.s, S.p), { p: S.p }); } catch (e) { /* MOCK */ }
    return MOCK();
  }
  // ---------- шейдъри ----------
  const NOISE = `float e3h(vec3 p){p=fract(p*.3183099+.1);p*=17.;return fract(p.x*p.y*p.z*(p.x+p.y+p.z));}
float e3n(vec3 x){vec3 i=floor(x),f=fract(x);f=f*f*(3.-2.*f);return mix(mix(mix(e3h(i),e3h(i+vec3(1,0,0)),f.x),mix(e3h(i+vec3(0,1,0)),e3h(i+vec3(1,1,0)),f.x),f.y),mix(mix(e3h(i+vec3(0,0,1)),e3h(i+vec3(1,0,1)),f.x),mix(e3h(i+vec3(0,1,1)),e3h(i+vec3(1,1,1)),f.x),f.y),f.z);}
float e3f(vec3 p){float a=.5,s=0.;for(int i=0;i<4;i++){s+=a*e3n(p);p*=2.07;a*=.5;}return s;}`;
  const VOR = `vec3 h33(vec3 p){p=vec3(dot(p,vec3(127.1,311.7,74.7)),dot(p,vec3(269.5,183.3,246.1)),dot(p,vec3(113.5,271.9,124.6)));return fract(sin(p)*43758.5453);}
vec3 vor(vec3 p){vec3 i=floor(p),f=fract(p);float d1=8.,d2=8.;for(int z=-1;z<=1;z++)for(int y=-1;y<=1;y++)for(int x=-1;x<=1;x++){vec3 b=vec3(float(x),float(y),float(z)),r=b+h33(i+b)*.85-f;float d=dot(r,r);if(d<d1){d2=d1;d1=d;}else if(d<d2){d2=d;}}return vec3(sqrt(d2)-sqrt(d1),0.,sqrt(d1));}`;
  const OUTF = "gl_FragColor = vec4( outgoingLight, diffuseColor.a );";   // r128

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
      f = f.replace(OUTF, "{float fr=1.-abs(dot(normal,normalize(vViewPosition)));outgoingLight+=diffuseColor.rgb*uSss*(.3+.7*fr*fr);" + (o.edge ? "outgoingLight*=1.-" + o.edge.toFixed(2) + "*fr*fr;" : "") + "}\n" + OUTF);
      sh.fragmentShader = f;
    };
    m.customProgramCacheKey = () => "gxM" + (REAL ? 1 : 0) + (low ? 1 : 0) + PAT + CR + WV + (o.clip ? 1 : 0) + (o.vc ? 1 : 0) + bump.toFixed(2) + (o.edge ? "e" + o.edge.toFixed(2) : "");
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
  // половин тръба (задната половина, z ≤ 0) по оста x; стена с дебелина t и видими срязани ръбове при z = 0
  function halfTube(ctx, R, t, Ln, mIn, mOut, seg, mCut) {
    const T = ctx.T, g = new T.Group(), sl = Math.max(2, Math.round(Ln / 3));
    const mk = (r, m) => { const geo = new T.CylinderGeometry(r, r, Ln, seg, sl, true, Math.PI / 2, Math.PI); geo.rotateZ(-Math.PI / 2); const me = new T.Mesh(geo, m); g.add(me); return me; };
    mk(R, mIn); mk(R + t, mOut);
    [1, -1].forEach(s => { const e = new T.Mesh(new T.PlaneGeometry(Ln, t, sl, 1), mCut || mOut); e.position.set(0, s * (R + t / 2), 0); g.add(e); });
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

  function spaced(T, pts, step) {
    const crv = new T.CatmullRomCurve3(pts, false, "centripetal"), Lc = crv.getLength(), N = Math.max(20, Math.round(Lc / step)), sp = crv.getSpacedPoints(N), A = new Float32Array((N + 1) * 3);
    sp.forEach((q, j) => { A[3 * j] = q.x; A[3 * j + 1] = q.y; A[3 * j + 2] = q.z; });
    const near = p => { let b = 0, bd = 1e9; sp.forEach((q, j) => { const d = q.distanceToSquared(p); if (d < bd) { bd = d; b = j; } }); return b / N; };
    return { P: A, N, L: Lc, near };
  }
  function pathAt(pa, u, out) { const f0 = clamp(u, 0, 1) * pa.N, i = Math.min(pa.N - 1, Math.floor(f0)), f = f0 - i, P = pa.P, k = 3 * i; return out.set(P[k] + (P[k + 3] - P[k]) * f, P[k + 1] + (P[k + 4] - P[k + 1]) * f, P[k + 2] + (P[k + 5] - P[k + 2]) * f); }

  // ================= КОНФИГУРАЦИЯ =================
  // камера по етап: [x, y, z, r, th, phi]; макро в cm (начало — стерналният ъгъл), микро в µm (около началото). Без фигура: кадърът обхваща само органите от текста на етапа.
  // 1: целият мозък със ствола (отстрани); 2: C3–C5 → диафрагма; 5: бронхи → вагус → ствол; 6: отзад-встрани (гръбначният мозък и коренчетата са отпред); 7: общ план
  const FOCW = [[0, 28.4, -11.6, 26, 1.2, 1.6], [0, -4.8, -9, 74, 0.35, 1.5], [0, 3, 0, 55, 0.36, 1.4], [2.2, 15.2, -9.4, 30, 1.05, 1.52],
    [0, 1.8, -10, 72, 0.5, 1.52], [0, 4, -11, 110, 2.55, 1.5], [0, 4, -10, 108, 0.5, 1.5]];
  const NARK = [1.7, 1, 1, 1, 1, 1, 1];   // тесен екран: по-далечна камера, за да се побере обектът по ширина
  let FOC = FOCW;
  const SCN = [0, 0, 1, 0, 0, 0, 0];   // етап → сцена (0 = макро, 1 = кръвно-мозъчна бариера)
  function mkCfg(H, id, h, nar) {
    FOC = nar ? FOCW.map((f, i) => { const q = f.slice(); q[3] *= NARK[i]; return q; }) : FOCW;
    return {
      id, title: TX.title, intro: isReal() ? TX.intro : TX.introS, h: h || 460, dur: 9,
      cam: (f => ({ r: f[3], th: f[4], phi: f[5], target: [f[0], f[1], f[2]], min: 3, max: 320, fov: 38 }))(FOC[1]),
      foc: FOC, legend: LEGS[0].map(k => LR[k]), stages: STG,
      build(G, T, ctx) { build(G, T, ctx, H); },
      update(ctx, i, u, dt, tAbs) { if (ctx.dead || H.dead) return; try { update(ctx, i, u, dt, tAbs); } catch (e) { if (!ctx.errLogged) { ctx.errLogged = 1; console.error("respreg-3d update:", e); } } },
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
    G.ren.toneMappingExposure = 1.0; G.cam.near = 0.1; G.cam.far = 900; G.cam.updateProjectionMatrix();
    const V = (x, y, z) => new T.Vector3(x, y, z);
    Object.assign(ctx, { _a: V(0, 0, 0), _b: V(0, 0, 0), _c: V(0, 0, 0), _d: V(0, 0, 0), _e: V(0, 0, 0), _v: V(0, 0, 0), _s: V(1, 1, 1), _m: new T.Matrix4(), _q: new T.Quaternion(), _q2: new T.Quaternion(), _eu: new T.Euler(), tc: new T.Color(), tc2: new T.Color(), X: V(1, 0, 0), Y: V(0, 1, 0), Z: V(0, 0, 1) });
    ctx.cAD = lin(T, C.actD); ctx.cA = lin(T, C.act).multiplyScalar(1.7); ctx.cAff = lin(T, C.aff).multiplyScalar(1.6); ctx.cCmd = lin(T, C.cmd).multiplyScalar(1.6); ctx.cK = lin(T, C.k); ctx.cKd = lin(T, "#2b1f4a");
    ctx.si = -1; ctx.cur = -1; ctx.fr = 0; ctx.tS = 0; ctx.tI = -9; ctx.inspL = 0; ctx.sc = {}; ctx.op = { off: SP(0) };
    ctx.labP = []; for (let k = 0; k < 8; k++) ctx.labP.push(["", V(0, 0, 0)]); ctx.labOut = [];
    ctx.BR = { uBD: { value: 0 }, uBE: { value: 0 }, uYA: { value: 1 }, uYB: { value: BPL.min[1] }, uYT: { value: BPL.max[1] }, uZC: { value: -10 } };
    ctx.gM = new T.Group(); sc.add(ctx.gM); ctx.sc[0] = { g: ctx.gM, upd: (c, S, dt, t, i) => macroUpd(c, S, dt, i), lab: (c, S, i) => macroLab(c, S, i) };
    if (REAL && window.ORG && ORG.env) ORG.env(G).catch(() => {});
    // ключова светлина отпред-горе и контражур отзад (обемът на органите); в опростения режим — само ключова
    { const k = new T.DirectionalLight(0xffffff, REAL ? 0.55 : 0.75); k.position.set(3, 5, 6); sc.add(k); if (REAL) { const rm = new T.DirectionalLight(lin(T, "#ffd8d8"), 0.7); rm.position.set(-4, 3, -7); sc.add(rm); } }
    buildHud(ctx); buildChip(ctx);
    const wrapEl = G.cv.parentNode;
    { const c = document.createElement("div"); c.className = "credit3d rrc"; c.style.cssText = "font-size:9.5px;line-height:1.3;text-align:right"; ["top:48px", "bottom:auto", "max-width:46%"].forEach(q => { const [k, v] = q.split(":"); c.style.setProperty(k, v, "important"); }); c.textContent = TT(TX.credit); wrapEl.appendChild(c); ctx.credit = c; }
    const msg = document.createElement("div"); msg.style.cssText = "position:absolute;inset:0;display:flex;align-items:center;justify-content:center;color:var(--muted);pointer-events:none;z-index:1"; msg.textContent = TT(TX.load); wrapEl.appendChild(msg); ctx.msg = msg;
    macroBuild(ctx, T);
  }

  // ================= МАКРО: мозък, бели дробове, дихателни пътища, диафрагма, нерви (без човешка фигура) =================
  // поле на дишането (еднакво за бели дробове, бронхи, диафрагма, нерви и импулси): основите слизат с D·w(y), гръдният кош се разширява с e
  const BRV = "{float y0=transformed.y;float fd=y0>uYB?1.:1.-smoothstep(0.,1.,clamp((uYB-y0)/12.,0.,1.));float w=y0>uYB?smoothstep(0.,1.,clamp((uYA-y0)/max(uYA-uYB,1.),0.,1.)):fd;float e=uBE*fd*smoothstep(0.,1.,clamp((uYT-y0)/max(uYT-uYB,1.),0.,1.));transformed.y-=uBD*w;transformed.x*=1.+e;transformed.z=uZC+(transformed.z-uZC)*(1.+1.3*e);}";
  function brPatch(ctx, m) {
    const f0 = m.onBeforeCompile, k0 = m.customProgramCacheKey;
    m.onBeforeCompile = (sh, r) => { if (f0) f0.call(m, sh, r); Object.assign(sh.uniforms, ctx.BR);
      sh.vertexShader = sh.vertexShader.replace("#include <common>", "#include <common>\nuniform float uBD,uBE,uYA,uYB,uYT,uZC;").replace("#include <begin_vertex>", "#include <begin_vertex>\n" + BRV); };
    m.customProgramCacheKey = () => (k0 ? k0.call(m) : "") + "|br"; return m;
  }
  function brCPU(ctx, p) {
    const B = ctx.BR, y0 = p.y, fd = y0 > B.uYB.value ? 1 : 1 - sm(clamp((B.uYB.value - y0) / 12, 0, 1)), w = y0 > B.uYB.value ? sm(clamp((B.uYA.value - y0) / Math.max(1, B.uYA.value - B.uYB.value), 0, 1)) : fd, e = B.uBE.value * fd * sm(clamp((B.uYT.value - y0) / Math.max(1, B.uYT.value - B.uYB.value), 0, 1));
    p.y -= B.uBD.value * w; p.x *= 1 + e; p.z = B.uZC.value + (p.z - B.uZC.value) * (1 + 1.3 * e); return p;
  }
  function fresA(m, U, key) {   // прозрачност по Френел: ръбовете са плътни, лицето — прозрачно
    const f0 = m.onBeforeCompile, k0 = m.customProgramCacheKey; m.transparent = true; m.depthWrite = false;
    m.onBeforeCompile = (sh, r) => { if (f0) f0.call(m, sh, r); Object.assign(sh.uniforms, U);
      sh.fragmentShader = sh.fragmentShader.replace("#include <common>", "#include <common>\nuniform float uA0,uA1;").replace(OUTF, "{float fr=1.-abs(dot(normal,normalize(vViewPosition)));diffuseColor.a*=mix(uA0,uA1,fr*fr);}\n" + OUTF); };
    m.customProgramCacheKey = () => (k0 ? k0.call(m) : "") + "|" + key; return m;
  }
  function tintL(m) {   // белите дробове: по-наситен розово-червен оттенък и по-тъмни основи (кръвонапълнени)
    const f0 = m.onBeforeCompile, k0 = m.customProgramCacheKey;
    m.onBeforeCompile = (sh, r) => { if (f0) f0.call(m, sh, r); sh.fragmentShader = sh.fragmentShader.replace("#include <roughnessmap_fragment>", "diffuseColor.rgb*=vec3(1.0,0.8,0.84);\n#include <roughnessmap_fragment>"); };
    m.customProgramCacheKey = () => (k0 ? k0.call(m) : "") + "|tl"; return m;
  }
  const bodyMat = T => new T.Matrix4().makeScale(100, 100, 100).multiply(new T.Matrix4().makeTranslation(-BODY_M[0], -BODY_M[1], -BODY_M[2]));

  // ядра: [ключ, височина над дъното на продълговатия мозък (cm), x, дълбочина (× радиуса; + вентрално), размери (cm), брой неврони]
  const NUCS = [["drg", 1.5, 0.35, -0.55, [0.2, 0.55, 0.18], 24], ["pbc", 1.15, 0.62, 0.45, [0.2, 0.22, 0.18], 18], ["vrg", 0.45, 0.64, 0.4, [0.18, 0.5, 0.18], 18],
    ["prg", 3.7, 0.8, -0.45, [0.22, 0.3, 0.2], 18], ["chemo", 1.6, 0.72, 1.0, [0.32, 0.45, 0.07], 14]];
  function medAt(ctx, h, out) { const M = ctx.med; return out.set(M.x0 + M.sx * h, M.yb + h, M.z0 + M.sz * h); }
  function nucPos(ctx, j, s, out) { const N = NUCS[j], M = ctx.med; medAt(ctx, N[1], out); out.x = s * N[2] + M.x0; out.z += N[3] * M.r; return out; }

  function macroBuild(ctx, T) {
    const g = ctx.gM, low = ctx.low;
    ctx.U = { brain: { uA0: { value: 0.3 }, uA1: { value: 0.95 } }, lung: { uA0: { value: 0.3 }, uA1: { value: 1 } } };
    ctx.med = { yb: 21.3, x0: 0, z0: -13.2, sx: 0, sz: 0.5, r: 1.0 };   // ос на продълговатия мозък (уточнява се от модела на мозъка)
    // светещ ореол (адитивен спрайт) — за ядрата, хеморецепторите, кората и мускулите
    { const cv = document.createElement("canvas"); cv.width = cv.height = 64; const c = cv.getContext("2d"), gr = c.createRadialGradient(32, 32, 0, 32, 32, 32);
      gr.addColorStop(0, "rgba(255,255,255,1)"); gr.addColorStop(0.3, "rgba(255,255,255,0.45)"); gr.addColorStop(1, "rgba(255,255,255,0)"); c.fillStyle = gr; c.fillRect(0, 0, 64, 64); ctx.glowT = new T.CanvasTexture(cv); }
    ctx.glows = {};
    const glow = (key, hex, size) => { const m = new T.SpriteMaterial({ map: ctx.glowT, color: lin(T, hex), blending: T.AdditiveBlending, depthWrite: false, depthTest: true, transparent: true, toneMapped: false, opacity: 0 }), s = new T.Sprite(m); s.userData.size = size; s.renderOrder = 10; g.add(s); (ctx.glows[key] = ctx.glows[key] || []).push(s); return s; };
    // неврони на ядрата (двустранно)
    let n = 0; NUCS.forEach(N => { n += 2 * N[5]; });
    const R = RNG(5), im = mInst(ctx, new T.SphereGeometry(1, 8, 6), new T.MeshBasicMaterial({ color: 0xffffff, toneMapped: false, transparent: true, opacity: 1 }), n, g, ctx.cAD); im.renderOrder = 8;   // после мозъка (той не пише в дълбочината)
    const ni = new Uint8Array(n), off = new Float32Array(n * 3); let q = 0;
    NUCS.forEach((N, j) => { for (let s = 0; s < 2; s++) { for (let k = 0; k < N[5]; k++) { let x, y, z; do { x = R() * 2 - 1; y = R() * 2 - 1; z = R() * 2 - 1; } while (x * x + y * y + z * z > 1); ni[q] = j * 2 + s; off.set([x, y, z], 3 * q); q++; } glow(N[0], C.act, 2.4 * Math.max(...N[4])); } });
    im.count = n; ctx.nuc = { im, ni, off, n, act: new Float32Array(NUCS.length) };
    glow("cb", C.act, 1.1); glow("cb", C.act, 1.1); glow("cortex", C.cmd, 4); glow("cortex", C.cmd, 4);
    placeNuclei(ctx);
    buildImp(ctx, T);
    // зареждане: мозък, бели дробове → BodyParts3D → нерви
    const st = ctx.ld = { lung: 0, bp: 0, brain: 0 };
    const fin = () => { if (ctx.dead) return; if (st.lung && st.bp && st.brain && !ctx.nerv) { try { buildNerves(ctx, T); } catch (e) { console.error("respreg-3d nerves", e); ctx.nerv = 1; } }
      if (st.lung && st.bp && st.brain && ctx.msg) { ctx.msg.remove(); ctx.msg = null; } };
    const warn = (w, e) => { if (!ctx.dead) console.warn("respreg-3d: " + w, e && e.message); };
    (window.ORG && ORG.load ? ORG.load("brain") : Promise.reject(new Error("no ORG"))).then(o => { if (!ctx.dead) onBrain(ctx, T, o); }).catch(e => warn("brain", e)).then(() => { st.brain = 1; fin(); });
    const hasMK = typeof MK !== "undefined" && MK.loadMesh;
    const src = typeof hraLungRaw === "function" ? hraLungRaw().catch(() => typeof lungRaw === "function" ? lungRaw() : Promise.reject(new Error("no lungs"))) : typeof lungRaw === "function" ? lungRaw() : Promise.reject(new Error("no lungRaw"));
    src.then(raw => { if (!ctx.dead) onLungs(ctx, T, raw); }).catch(e => warn("lungs", e)).then(() => {
      st.lung = 1; if (!hasMK) { st.bp = 1; return fin(); }
      const ld = u => MK.loadMesh(T, u).catch(() => null);
      return Promise.all(["m/bp_airway.txt", "m/bp_bronch.txt", "m/bp_diaph.txt", "m/bp_aorta.txt"].map(ld)).then(a => { if (!ctx.dead) try { onBP(ctx, T, a); } catch (e) { warn("BodyParts3D", e); } }).then(() => { st.bp = 1; fin(); });
    });
  }
  function placeNuclei(ctx) {
    const Nn = ctx.nuc; if (!Nn) return; const p = ctx._a, c = ctx._b; let q = 0;
    NUCS.forEach((N, j) => { for (let s = 0; s < 2; s++) { nucPos(ctx, j, s ? 1 : -1, c); const r0 = j === 4 ? 0.06 : 0.085;
      for (let k = 0; k < N[5]; k++, q++) { p.set(c.x + Nn.off[3 * q] * N[4][0], c.y + Nn.off[3 * q + 1] * N[4][1], c.z + Nn.off[3 * q + 2] * N[4][2]); ctx._s.set(r0, r0, r0); ctx._m.compose(p, ctx._q.identity(), ctx._s); Nn.im.setMatrixAt(q, ctx._m); }
      ctx.glows[N[0]][s].position.copy(c); } });
    Nn.im.instanceMatrix.needsUpdate = true;
  }
  function onBrain(ctx, T, o) {
    o.updateMatrixWorld(true); const v = new T.Vector3(), P = [];
    o.traverse(m => { if (m.isMesh) { const a = m.geometry.attributes.position; for (let i = 0; i < a.count; i++) { v.fromBufferAttribute(a, i).applyMatrix4(m.matrixWorld); P.push(v.x, v.y, v.z); } } });
    const n = P.length / 3; let cx = 0, cz = 0, y0 = 1e9, y1 = -1e9; for (let i = 0; i < n; i++) { cx += P[3 * i]; cz += P[3 * i + 2]; y0 = Math.min(y0, P[3 * i + 1]); y1 = Math.max(y1, P[3 * i + 1]); } cx /= n; cz /= n;
    let sxx = 0, szz = 0, sxz = 0; for (let i = 0; i < n; i++) { const x = P[3 * i] - cx, z = P[3 * i + 2] - cz; sxx += x * x; szz += z * z; sxz += x * z; }
    let th = 0.5 * Math.atan2(2 * sxz, sxx - szz);
    // посока напред: стволът е зад центъра → средното на най-ниските върхове е отзад
    { let m = 0, c = 0; const yl = y0 + 0.08 * (y1 - y0); for (let i = 0; i < n; i++) if (P[3 * i + 1] < yl) { m += (P[3 * i] - cx) * Math.cos(th) + (P[3 * i + 2] - cz) * Math.sin(th); c++; } if (c && m / c > 0) th += Math.PI; }
    let a0 = 1e9, a1 = -1e9; for (let i = 0; i < n; i++) { const a = (P[3 * i] - cx) * Math.cos(th) + (P[3 * i + 2] - cz) * Math.sin(th); a0 = Math.min(a0, a); a1 = Math.max(a1, a); }
    const k = 16.6 / Math.max(1e-6, a1 - a0);   // дължина на мозъка ≈ 16,6 cm
    const inner = new T.Group(); inner.add(o); inner.position.set(-cx, 0, -cz);
    const W = new T.Group(); W.add(inner); W.rotation.y = th - Math.PI / 2; W.scale.setScalar(k); W.position.set(0, 36.6 - y1 * k, -10.3 - (a1 + a0) / 2 * k); ctx.gM.add(W); ctx.brain = W;
    o.traverse(m => { if (m.isMesh) { m.material.side = T.FrontSide; fresA(m.material, ctx.U.brain, "bn"); if (!ctx.real) { m.material.clearcoat = 0; } m.renderOrder = 7; } });
    // ос на продълговатия мозък от върховете на модела (в общата рамка)
    W.updateMatrixWorld(true); const Q = []; let yb = 1e9;
    o.traverse(m => { if (m.isMesh) { const a = m.geometry.attributes.position; for (let i = 0; i < a.count; i++) { v.fromBufferAttribute(a, i).applyMatrix4(m.matrixWorld); Q.push(v.x, v.y, v.z); if (v.y < yb) yb = v.y; } } });
    const sl = []; for (let h = 0.25; h < 3.2; h += 0.5) { let sx = 0, sz = 0, c = 0; for (let i = 0; i < Q.length; i += 3) { const y = Q[i + 1] - yb; if (y >= h - 0.25 && y < h + 0.25 && Math.abs(Q[i]) < 2.4) { sx += Q[i]; sz += Q[i + 2]; c++; } } if (c > 6) sl.push([h, sx / c, sz / c]); }
    if (sl.length >= 2) { let mh = 0, mz = 0, mx = 0; sl.forEach(s => { mh += s[0]; mz += s[2]; mx += s[1]; }); mh /= sl.length; mz /= sl.length; mx /= sl.length; let shh = 0, shz = 0; sl.forEach(s => { shh += (s[0] - mh) ** 2; shz += (s[0] - mh) * (s[2] - mz); });
      const sz = shh > 1e-6 ? shh > 0 ? shz / shh : 0 : 0; let rr = 0, rc = 0;
      for (let i = 0; i < Q.length; i += 3) { const h = Q[i + 1] - yb; if (h > 0.3 && h < 2.6) { const d = Math.hypot(Q[i] - mx, Q[i + 2] - (mz + sz * (h - mh))); if (d < 2.2) { rr += d; rc++; } } }
      ctx.med = { yb, x0: mx, z0: mz - sz * mh, sx: 0, sz: clamp(sz, -0.2, 1.2), r: clamp(rc ? rr / rc : 1, 0.6, 1.4) }; }
    // моторна кора (горе, ≈3 cm встрани от средната линия)
    ctx.ctxP = [-1, 1].map(s => { let x = 0, y = 0, z = 0, c = 0; for (let i = 0; i < Q.length; i += 3) if (Q[i + 1] > 36.6 - 1.4 && Math.abs(Q[i] - s * 3) < 1.3) { x += Q[i]; y += Q[i + 1]; z += Q[i + 2]; c++; } return c ? new T.Vector3(x / c, y / c - 0.4, z / c) : new T.Vector3(s * 3, 35, -9.5); });
    placeNuclei(ctx);
  }
  // ---- бели дробове (HRA), вписани в кутията на BodyParts3D; основите → карта на височините за диафрагмата ----
  const HM = { x0: -14, z0: -20, d: 0.8, nx: 36, nz: 26 };
  const hmI = (x, z) => { const i = Math.floor((x - HM.x0) / HM.d), j = Math.floor((z - HM.z0) / HM.d); return i < 0 || j < 0 || i >= HM.nx || j >= HM.nz ? -1 : i * HM.nz + j; };
  function onLungs(ctx, T, raw0) {
    const isLung = r => r.lb !== "AW" && r.lb !== "CA";
    const raw = raw0.filter(isLung).map(r => Object.assign({}, r, { P: r.P.slice() })), v = new T.Vector3(), b0 = new T.Box3();
    raw.forEach(r => { for (let i = 0; i < r.P.length; i += 3) b0.expandByPoint(v.set(r.P[i], r.P[i + 1], r.P[i + 2])); });
    const k = [0, 1, 2].map(a => (BPL.max[a] - BPL.min[a]) / Math.max(1e-6, b0.max.getComponent(a) - b0.min.getComponent(a)));
    raw.forEach(r => { const P = r.P; for (let i = 0; i < P.length; i += 3) for (let a = 0; a < 3; a++) P[i + a] = BPL.min[a] + (P[i + a] - b0.min.getComponent(a)) * k[a]; });
    const Hh = BPL.max[1] - BPL.min[1], lb = { min: { y: BPL.min[1] }, max: { y: BPL.max[1] } }, sideOf = r => r.lb[0] === "L" ? "L" : "R";
    const base = ctx.lbase = new Float32Array(HM.nx * HM.nz).fill(1e9);
    ctx.lungs = []; ctx.hil = { L: new T.Vector3(4, -1.5, -10.5), R: new T.Vector3(-4, -1.5, -10.5) };
    const hm = { L: [0, 0, 0, 0], R: [0, 0, 0, 0] }, xr = { L: [1e9, -1e9], R: [1e9, -1e9] };
    raw.forEach(r => { const P = r.P, s = sideOf(r); for (let i = 0; i < P.length; i += 3) { const c = hmI(P[i], P[i + 2]); if (c >= 0 && P[i + 1] < base[c]) base[c] = P[i + 1]; xr[s][0] = Math.min(xr[s][0], P[i]); xr[s][1] = Math.max(xr[s][1], P[i]); } });
    raw.forEach(r => { const P = r.P, s = sideOf(r), x0 = xr[s][0], x1 = xr[s][1]; for (let i = 0; i < P.length; i += 3) { const q = s === "L" ? (P[i] - x0) / (x1 - x0) : (x1 - P[i]) / (x1 - x0), h = (P[i + 1] - BPL.min[1]) / Hh; if (q < 0.16 && h > 0.45 && h < 0.7) { hm[s][0] += P[i]; hm[s][1] += P[i + 1]; hm[s][2] += P[i + 2]; hm[s][3]++; } } });
    ["L", "R"].forEach(s => { if (hm[s][3] > 10) ctx.hil[s].set(hm[s][0] / hm[s][3], hm[s][1] / hm[s][3], hm[s][2] / hm[s][3]); });
    raw.forEach(r => {
      const g = new T.BufferGeometry(); g.setAttribute("position", new T.BufferAttribute(r.P, 3)); if (r.idx) g.setIndex(new T.BufferAttribute(r.idx, 1)); g.computeVertexNormals(); g.setAttribute("rest", new T.BufferAttribute(r.P.slice(), 3));
      let m; if (typeof lungMaterial === "function") m = lungMaterial(T, { sc: 7 / Hh, y0: lb.min.y, y1: lb.max.y }); else m = new T.MeshPhysicalMaterial({ color: lin(T, C.lung), roughness: 0.6 });
      m.side = T.FrontSide; if (!ctx.real) { m.clearcoat = 0; m.envMapIntensity = 0.3; } fresA(m, ctx.U.lung, "lu"); brPatch(ctx, m); tintL(m);
      const me = new T.Mesh(g, m); me.renderOrder = 6; ctx.gM.add(me); ctx.lungs.push(me);
    });
  }
  function onBP(ctx, T, [gA0, gB0, gD0, gO0]) {
    const bm = bodyMat(T), neck = g => { const P = g.attributes.position; for (let i = 0; i < P.count; i++) { const y = P.getY(i); if (y > 2) P.setZ(i, P.getZ(i) + 3.5 * sm((y - 2) / 9)); } return g; };   // мозъкът и съдовете на шията са по-напред от шията на BodyParts3D → трахеята се наклонява към тях
    const awM = brPatch(ctx, pMat(ctx, C.aw, { pat: 5, ps: 1.6, ns: 0.9, na: 0.2, bump: 0.2, ro: 0.55, cc: 0.15, sss: 0.1, tr: 1, op: 0.38, env: 0.35 }));
    ctx.aw = [];
    [gA0, gB0].forEach(g0 => { if (!g0) return; const g = neck(g0.clone().applyMatrix4(bm)); g.computeVertexNormals(); const me = new T.Mesh(g, awM); me.renderOrder = 5; ctx.gM.add(me); ctx.aw.push(me); });
    if (gB0) { const g = ctx.aw[ctx.aw.length - 1].geometry, P = g.attributes.position; ctx.bron = P; }
    if (gD0) {
      const g = gD0.clone().applyMatrix4(bm), P = g.attributes.position, base = ctx.lbase, top = ctx.dtop = new Float32Array(HM.nx * HM.nz).fill(-1e9);
      for (let i = 0; i < P.count; i++) { const x = P.getX(i), z = P.getZ(i); let y = P.getY(i), b = 1e9; const c = hmI(x, z);
        if (c >= 0 && base) for (let di = -1; di <= 1; di++) for (let dj = -1; dj <= 1; dj++) { const cc = c + di * HM.nz + dj; if (cc >= 0 && cc < base.length && base[cc] < b) b = base[cc]; }
        if (b < 1e8 && y > b - 0.45) { y = b - 0.45; P.setY(i, y); }   // диафрагмата остава под основите на белите дробове
        if (c >= 0 && y > top[c]) top[c] = y; }
      g.computeVertexNormals();
      const m = brPatch(ctx, pMat(ctx, C.dia, { ns: 0.8, na: 0.3, bump: 0.25, ro: 0.5, cc: 0.35, sss: 0.15, tr: 1, op: 0.88 })); const me = new T.Mesh(g, m); me.renderOrder = 4; ctx.gM.add(me); ctx.dia = me;
    }
    if (gO0) { const g = cutBelow(gO0.clone().applyMatrix4(bm), -24.5); /* коремната аорта не участва: срезът е зад диафрагмата */ g.computeVertexNormals(); const me = new T.Mesh(g, pMat(ctx, C.art, { ns: 1, na: 0.25, bump: 0.2, ro: 0.4, cc: 0.5, tr: 1, op: 0.55 })); me.renderOrder = 4; ctx.gM.add(me); ctx.aorta = me; }
  }
  function cutBelow(geo, y0) {   // равен срез: маха триъгълниците изцяло под y0 и изравнява пресечените до y0 (еднократно, при зареждане)
    const P = geo.attributes.position, I = geo.index, n = I ? I.count : P.count, keep = [];
    for (let i = 0; i < n; i += 3) { const a = I ? I.getX(i) : i, b = I ? I.getX(i + 1) : i + 1, c = I ? I.getX(i + 2) : i + 2; if (P.getY(a) > y0 || P.getY(b) > y0 || P.getY(c) > y0) keep.push(a, b, c); }
    for (let i = 0; i < P.count; i++) if (P.getY(i) < y0) P.setY(i, y0);
    geo.setIndex(keep); return geo;
  }
  function diaY(ctx, x, z) {   // връх на диафрагмата в (x, z) (карта на височините; резерва — купол)
    const t = ctx.dtop, c = hmI(x, z); if (t && c >= 0 && t[c] > -1e8) return t[c];
    return -9 - 0.02 * (x * x) - 0.03 * (z + 9) * (z + 9);
  }

  // ---- нерви, гръбначен мозък, каротидни артерии (процедурни, по анатомични опорни точки в общата рамка) ----
  function tube(ctx, T, pts, r, m, seg) { const crv = new T.CatmullRomCurve3(pts, false, "centripetal"), me = new T.Mesh(new T.TubeGeometry(crv, seg || Math.max(16, Math.round(crv.getLength() / 0.6)), r, ctx.low ? 6 : 8, false), m); ctx.gM.add(me); return me; }
  function buildNerves(ctx, T) {
    ctx.nerv = 1; ctx.nMs = []; const V = (x, y, z) => new T.Vector3(x, y, z), M = ctx.med, at = (h, dx, dz) => medAt(ctx, h, V(0, 0, 0)).add(V(dx || 0, 0, dz || 0));
    const nM = ctx.nM = brPatch(ctx, pMat(ctx, C.nerve, { pat: 5, ps: 3, ns: 3, na: 0.25, bump: 0.15, ro: 0.62, cc: 0.12, sss: 0.15, env: 0.3, tr: 1, op: 1, dw: true })), cM = ctx.cM = pMat(ctx, C.cord, { pat: 5, ps: 2.2, ns: 2, na: 0.25, bump: 0.2, ro: 0.6, cc: 0.15, sss: 0.15, env: 0.3, tr: 1, op: 1, dw: true });
    // гръбначен мозък: от продълговатия мозък по гръбначния канал до конуса (L1–L2, малко под куполите на диафрагмата)
    const cord = [at(0.4), at(-1.2), V(M.x0, 14, -12.7), V(0, 10, -13.2), V(0, 6, -14.6), V(0, 2, -16.2), V(0, -4, -17.4), V(0, -12, -17.6), V(0, -20, -17.2), V(0, -24.4, -16.8)];
    ctx.cordM = tube(ctx, T, cord, 0.5, cM); ctx.cordP = cord;
    { const me = new T.Mesh(taper(T, new T.CatmullRomCurve3([V(0, -24.2, -16.82), V(0, -25.6, -16.7), V(0, -27.2, -16.55)]), 0.5, 0.1, 8, ctx.low ? 6 : 8), cM); ctx.gM.add(me); }   // conus medullaris
    const cordAt = y => { for (let k = 1; k < cord.length; k++) if (cord[k].y <= y) { const a = cord[k - 1], b = cord[k], f = (a.y - y) / Math.max(1e-6, a.y - b.y); return a.clone().lerp(b, f); } return cord[cord.length - 1].clone(); };
    const drg = s => nucPos(ctx, 0, s, V(0, 0, 0)), pbc = s => nucPos(ctx, 1, s, V(0, 0, 0)), nts = s => drg(s);
    ctx.lab = { cordP: cordAt(11).add(V(0, 0, -0.6)) };
    // n. phrenicus (C3–C5) → скален мускул → медиастинум → диафрагма; импулсите тръгват от дорзалната група
    ctx.phr = [];
    [-1, 1].forEach(s => {
      const xE = s * 4.6, zE = -8.6, yE = diaY(ctx, xE, zE) + 0.3, ent = V(xE, yE, zE);
      const trunk = [V(s * 1.6, 14.4, -12.1), V(s * 3.0, 13.0, -9.8), V(s * 3.4, 10.5, -8.8), V(s * 3.8, 6.5, -8.6), V(s * 4.0, 3.5, -8.8), s < 0 ? V(-3.2, 0, -8.6) : V(4.6, 0, -7.6), s < 0 ? V(-3.7, -4.5, -8.4) : V(5.6, -4.5, -6.8), V(xE, yE + 3, zE + 0.3), ent];
      tube(ctx, T, trunk, 0.13, nM);
      [16.4, 14.4, 12.4].forEach(y => { const c = cordAt(y); tube(ctx, T, [c.clone().add(V(s * 0.45, 0, 0.1)), V(s * 1.0, y - 0.6, c.z + 0.6), y === 14.4 ? V(s * 1.6, 14.4, -12.1) : V(s * 1.9, 13.9, -11.4)], 0.12, nM, 10); });
      // разклонения по купола (точки върху диафрагмата)
      const ends = [[s * 8, -5.5], [s * 8.4, -12], [s * 3.2, -13.5]].map(([x, z]) => { const pts = []; for (let k = 0; k <= 6; k++) { const f = k / 6, xx = xE + (x - xE) * f, zz = zE + (z - zE) * f; pts.push(V(xx, diaY(ctx, xx, zz) + 0.25, zz)); } tube(ctx, T, pts, 0.1, nM, 14); return pts; });
      const pre = [drg(s), at(-0.2, s * 0.3, 0), cordAt(16), cordAt(14.6)];
      ends.forEach(e => { ctx.phr.push(addPath(ctx, T, pre.concat([V(s * 1.6, 14.4, -12.1)], trunk.slice(1), e.slice(1)), 0, true, 0.3)); });
      ctx.lab["phr" + s] = trunk[5].clone(); ctx.lab.ent = ent;
    });
    ctx.lab.c35 = cordAt(14.4).add(V(-2.2, 0, 0.5)); ctx.lab.dia = V(-7.5, diaY(ctx, -7.5, -6) - 1.2, -6);
    // n. vagus: продълговат мозък → югуларен отвор → каротидна обвивка → хилус; рецептори за разтягане в бронхите
    ctx.vag = []; ctx.recp = []; ctx.cut = [];
    const bron = ctx.bron;
    [-1, 1].forEach(s => {
      const h = ctx.hil[s < 0 ? "R" : "L"], hE = h.clone().add(V(0, 0.4, -1.6));
      const up = [at(1.7, s * 0.95, 0.2), V(s * 3.0, M.yb - 1.4, -11.0), V(s * 3.0, 16, -9.8), V(s * 3.05, 12.5, -9.0), V(s * 3.0, 9.4, -9.2)];
      const lo = [V(s * 3.0, 8.6, -9.4), V(s * 2.9, 5.5, -9.8), V(s * 2.7, 2.5, -10.8), h.clone().lerp(V(s * 2.7, 2.5, -10.8), 0.45).add(V(0, 0, -1)), hE];
      ctx.vag.push({ upM: tube(ctx, T, up, 0.15, nM), loM: tube(ctx, T, lo, 0.15, nM), brM: tube(ctx, T, [V(s * 3.0, 9.6, -9.2), V(s * 3.0, 9.0, -9.3), V(s * 3.0, 8.4, -9.4)], 0.15, nM, 6) });
      const ring = new T.Mesh(new T.TorusGeometry(0.45, 0.09, 8, 24), new T.MeshStandardMaterial({ color: lin(T, C.cut), roughness: 0.5 })); ring.position.set(s * 3.0, 9.0, -9.3); ring.rotation.x = Math.PI / 2; ring.visible = false; ctx.gM.add(ring); ctx.cut.push(ring);
      // рецептори: върхове на бронхите на 1,5–4 cm от хилуса, разпръснати
      const pick = []; if (bron) { for (let i = 0; i < bron.count; i += 7) { const x = bron.getX(i), y = bron.getY(i), z = bron.getZ(i), d = Math.hypot(x - h.x, y - h.y, z - h.z); if (d > 1.5 && d < 4.2 && Math.sign(x) === s) pick.push(V(x, y, z)); } }
      const sel = []; for (let k = 0; k < 5 && pick.length; k++) { let best = 0, bd = -1; pick.forEach((p, j) => { const d = sel.length ? Math.min(...sel.map(q => q.distanceTo(p))) : p.distanceTo(h); if (d > bd) { bd = d; best = j; } }); sel.push(pick[best]); }
      if (!sel.length) for (let k = 0; k < 4; k++) sel.push(h.clone().add(V(s * (1 + k * 0.6), -1 - k * 0.7, 0.8)));
      const vPath = lo.slice().reverse().concat(up.slice().reverse()).concat([nts(s)]);
      sel.forEach(p => { ctx.recp.push(p); tube(ctx, T, [p, p.clone().lerp(hE, 0.5).add(V(0, 0.2, -0.3)), hE], 0.07, nM, 10);
        const o = addPath(ctx, T, [p, p.clone().lerp(hE, 0.5).add(V(0, 0.2, -0.3))].concat(vPath), 1, true, 0.3); ctx.vag.push({ path: o }); });
      ctx.lab["vag" + s] = V(s * 3.0, 6.5, -9.6); ctx.lab.cut = V(3.0, 9.0, -9.3);
    });
    // точка на среза по пътя (за ваготомия): първата точка над y = 9
    ctx.vag.forEach(v => { if (v.path) { const pa = v.path.pa; let sC = 2; for (let j = 0; j <= pa.N; j++) if (pa.P[3 * j + 1] > 9.0) { sC = j / pa.N; break; } v.path.cutAt = sC; } });
    const rg = ctx.recp.length, rM = mInst(ctx, new T.SphereGeometry(0.22, 10, 8), new T.MeshBasicMaterial({ color: 0xffffff, toneMapped: false }), rg, ctx.gM, ctx.cAD);
    ctx.recp.forEach((p, k) => { ctx._m.makeTranslation(p.x, p.y, p.z); rM.setMatrixAt(k, ctx._m); }); rM.count = rg; ctx.recM = rM; ctx.lab.recp = ctx.recp[0] ? ctx.recp[0].clone() : V(-5, -2, -9);
    // каротидни артерии (обща → вътрешна/външна), каротидно телце в бифуркацията; n. IX нагоре към ядрото на солитарния тракт
    const aM = pMat(ctx, C.art, { ns: 1.5, na: 0.25, bump: 0.2, ro: 0.38, cc: 0.55, sss: 0.12, tr: 1, op: 0.5 }), cbM = new T.MeshStandardMaterial({ color: lin(T, C.glom), roughness: 0.6, emissive: lin(T, C.act), emissiveIntensity: 0 });
    ctx.cbM = cbM; ctx.blood = []; ctx.n9 = [];
    [-1, 1].forEach(s => {
      const B = V(s * 2.8, 12.4, -7.9), cca = s < 0 ? [V(0.4, 3.4, -9.6), V(-0.9, 5.0, -9.3), V(-1.9, 6.8, -8.9), V(-2.4, 9.3, -8.3), B] : [V(1.2, 3.7, -10.0), V(1.9, 6.2, -9.2), V(2.4, 9.3, -8.4), B];
      const ica = [B, V(s * 3.0, 14.6, -8.6), V(s * 3.3, 17.5, -9.9), V(s * 3.4, 20.2, -10.6)], eca = [B, V(s * 2.55, 14.5, -7.0), V(s * 2.75, 17.2, -6.3)];
      tube(ctx, T, cca, 0.36, aM).renderOrder = 5; tube(ctx, T, ica, 0.27, aM).renderOrder = 5; tube(ctx, T, eca, 0.21, aM).renderOrder = 5;
      const cbP = B.clone().add(V(s * 0.12, -0.2, -0.42)), cb = new T.Mesh(new T.SphereGeometry(1, 16, 12), cbM); cb.position.copy(cbP); cb.scale.set(0.16, 0.26, 0.12); ctx.gM.add(cb);   // ≈ 5 × 3 mm
      ctx.glows.cb[s < 0 ? 0 : 1].position.copy(cbP);
      const n9 = [cbP, V(s * 3.0, 14.5, -8.9), V(s * 3.15, 17.5, -10.1), V(s * 3.0, M.yb - 1.4, -11.0), nts(s)];
      tube(ctx, T, n9, 0.11, nM); ctx.n9.push(addPath(ctx, T, n9, 1, false, 0.2));
      ctx.blood.push(spaced(T, cca.concat(ica.slice(1)), 0.2));
      ctx.lab["cb" + s] = cbP; ctx.lab["cca" + s] = cca[cca.length - 2]; ctx.lab["n9" + s] = n9[2];
    });
    { const NB = ctx.low ? 50 : 80, R = RNG(17); ctx.bl = { o2: molMesh(ctx, "o2", C.o2, NB, 0.17, ctx.gM), co2: molMesh(ctx, "co2", C.co2, NB, 0.17, ctx.gM), s: new Float32Array(NB), r: new Float32Array(NB * 2), ax: randAxes(R, NB), NB };
      for (let k = 0; k < NB; k++) { ctx.bl.s[k] = R(); ctx.bl.r[2 * k] = R() * 6.28; ctx.bl.r[2 * k + 1] = R(); } }
    // хемочувствителна зона → дорзалната група; кора и мускули → ствол (централна команда при натоварване)
    ctx.chemo = [-1, 1].map(s => addPath(ctx, T, [nucPos(ctx, 4, s, V(0, 0, 0)), at(1.55, s * 0.5, 0), drg(s)], 1, false, 0.08));
    const cp = ctx.ctxP || [V(-3, 35, -9.5), V(3, 35, -9.5)];
    ctx.cmd = [];
    [-1, 1].forEach((s, j) => {
      const c0 = cp[j]; ctx.glows.cortex[j].position.copy(c0);
      ctx.cmd.push(addPath(ctx, T, [c0, V(s * 1.6, (c0.y + M.yb) / 2 + 2.5, c0.z - 0.5), at(3.4, s * 0.6, 0), pbc(s)], 2, false, 0.3));
      // проприоцептори (мускули, стави) → задни коренчета на лумбалното задебеление → нагоре по гръбначния мозък → ствол. Крайниците не се показват: коренчетата са отрязани след ганглия.
      [-19.6, -22.6].forEach((y, q) => { const e = cordAt(y).add(V(s * 0.36, 0, -0.22)), rt = [e.clone().add(V(s * 3.5, -5.4, 0.9)), e.clone().add(V(s * 2.3, -3.5, 0.35)), e.clone().add(V(s * 1.05, -1.5, -0.05)), e];
        tube(ctx, T, rt, 0.13, cM, 14); const gn = new T.Mesh(new T.SphereGeometry(1, 12, 8), cM); gn.position.copy(rt[1]); gn.scale.set(0.3, 0.46, 0.3); gn.rotation.z = s * 0.55; ctx.gM.add(gn);   // спинален ганглий
        const up = cord.filter(p => p.y > y + 1).reverse().map(p => p.clone().add(V(s * 0.25, 0, 0))), o = addPath(ctx, T, rt.concat(up, [drg(s)]), 2, false, 0.5); o.k = 0.5; ctx.cmd.push(o);
        if (s < 0 && q) ctx.lab.prop = rt[0].clone(); });
    });
    ctx.lab.cortex = cp[1];
  }
  // ---- импулси: капсули по пътищата; честотата се задава всеки кадър, без нови обекти ----
  function buildImp(ctx, T) {
    const N = ctx.low ? 140 : 220, geo = new T.SphereGeometry(1, 8, 6);   // импулси: малки капсули, леко полупрозрачни (сигнал, не тъкан)
    ctx.IMP = [ctx.cA, ctx.cAff, ctx.cCmd].map(c => ({ im: mInst(ctx, geo, new T.MeshBasicMaterial({ color: c, toneMapped: false, transparent: true, opacity: 0.85, depthWrite: false }), N, ctx.gM), N, p: new Int16Array(N).fill(-1), s: new Float32Array(N), k: 0 }));
    ctx.IMP.forEach(P => { P.im.renderOrder = 8; }); ctx.NP = [];
  }
  function addPath(ctx, T, pts, cls, br, step) { const pa = spaced(T, pts, step || 0.3); delete pa.near; const o = { pa, cls, br: !!br, rate: 0, acc: Math.random(), v: 26, cutS: 2 }; ctx.NP.push(o); return o; }
  function impUpd(ctx, dt, sz) {
    const NP = ctx.NP, IM = ctx.IMP; if (!IM) return;
    for (let k = 0; k < NP.length; k++) { const o = NP[k]; o.acc += o.rate * dt; let guard = 0;
      while (o.acc >= 1 && guard++ < 4) { o.acc -= 1; const P = IM[o.cls]; for (let t = 0; t < P.N; t++) { const j = (P.k + t) % P.N; if (P.p[j] < 0) { P.p[j] = k; P.s[j] = 0; P.k = (j + 1) % P.N; break; } } }
      if (o.acc > 1) o.acc = 1; }
    const a = ctx._a, b = ctx._b;
    for (let c = 0; c < IM.length; c++) { const P = IM[c]; let n = 0;
      for (let j = 0; j < P.N; j++) { const k = P.p[j]; if (k < 0) continue; const o = NP[k]; P.s[j] += o.v * dt / o.pa.L; const s = P.s[j], end = Math.min(1, o.cutS);
        if (s >= end) { P.p[j] = -1; continue; }
        pathAt(o.pa, s, a); pathAt(o.pa, Math.min(1, s + 0.004), b); if (o.br) { brCPU(ctx, a); brCPU(ctx, b); } b.sub(a); if (b.lengthSq() < 1e-10) b.set(0, 1, 0); b.normalize();
        const e = sm(s * 25) * sm((end - s) * 25); ctx._q.setFromUnitVectors(ctx.Y, b); ctx._s.set(sz * e, sz * 3 * e, sz * e); ctx._m.compose(a, ctx._q, ctx._s); P.im.setMatrixAt(n++, ctx._m); }
      P.im.count = n; P.im.instanceMatrix.needsUpdate = true; }
  }

  // ================= 3 · Вентрална повърхност на продълговатия мозък (µm): кръвно-мозъчна бариера, RTN неврони, ликвор =================
  // Истински мащаб в µm: еритроцит Ø 7,5, лумен Ø 6,8, сома на RTN неврон ≈ 8 µm, астроцит ≈ 6 µm. Молекулите са увеличени, движението е забавено.
  // Капиляр по оста x: вляво (x < XC) цял, с крачетата на астроцитите отвън; вдясно — разрязан надлъжно (виждаме задната половина отвътре).
  // Ъгъл a в равнината yz: y = YC + r·cos a, z = r·sin a (задната половина е a ∈ [π, 2π]); краищата (X0, X1) са извън кадъра.
  // Отгоре: глия limitans + пия (YP), тясно субарахноидно пространство с ликвор, арахноидея (YA). Невропилът продължава в дълбочина (ZB) в мъгла.
  const BB = { YC: -3, R: 3.4, TW: 0.45, BM: 0.12, EF: 0.5, X0: -48, XC: -4, X1: 48, XV: 24, YP: 12, YA: 20, ZB: -17, N1: [9, 6.4, -2.6], R1: 4, N2: [-7, 7.9, -6.4], R2: 3.2,
    SJ: [1.12, 1.8] };   // SJ: ъгли (×π) на надлъжните плътни връзки в разрязаната част
  const CB = { np: "#c6b3b6", npB: "#d6c9cc", npC: "#a8939b", csf: "#d4dde8", pia: "#d0adb2", astro: "#a698b6", endo: "#dfcfd2", endoL: "#cfb8bf", endoN: "#c3a9b6", cut: "#b78e9b", bmCut: "#cbb9c2", efCut: "#9d8aae", bm: "#ddd2d9", peri: "#c2949f", fog: "#cfc3c6",
    tj: "#55415f", nuc: "#9c7891", neu: "#c99aa8", deep: "#b39aa3", deepG: "#a99cb5" };
  const wallP = (a, r, x, out) => out.set(x, BB.YC + r * Math.cos(a), r * Math.sin(a));
  function taper(T, crv, r0, r1, seg, rs) {   // тръба с намаляващ радиус (дендрити, аксон, израстъци)
    const g = new T.TubeGeometry(crv, seg, 1, rs, false), P = g.attributes.position, c = new T.Vector3(), v = new T.Vector3();
    for (let i = 0; i <= seg; i++) { crv.getPointAt(i / seg, c); const r = r0 + (r1 - r0) * i / seg; for (let j = 0; j <= rs; j++) { const k = i * (rs + 1) + j; v.fromBufferAttribute(P, k).sub(c).multiplyScalar(r).add(c); P.setXYZ(k, v.x, v.y, v.z); } }
    g.computeVertexNormals(); return g;
  }
  function sBBB(ctx) {
    const T = ctx.T, g = new T.Group(), low = ctx.low, R = RNG(33), K = BB, V = (x, y, z) => new T.Vector3(x, y, z), RO = K.R + K.TW + K.BM;
    // светлина: мека, разсеяна (като при светлинна микроскопия) + слаба горна ключова; няма тъмни ъгли
    g.add(new T.HemisphereLight(0xffffff, lin(T, "#b8a6ae"), 0.3));
    { const d = new T.DirectionalLight(0xffffff, 0.5); d.position.set(-3, 8, 6); g.add(d); }
    // фон: невропил в дълбочина (светъл, сиво-розов, с размити клетъчни граници); без тоново картографиране — съвпада с мъглата
    { const m = new T.MeshBasicMaterial({ color: 0xffffff, side: T.BackSide, depthWrite: false, fog: false, toneMapped: false }), U = { uA: { value: lin(T, CB.npB) }, uB: { value: lin(T, CB.fog) }, uW: { value: lin(T, CB.npC) } };
      m.onBeforeCompile = sh => { Object.assign(sh.uniforms, U);
        sh.vertexShader = sh.vertexShader.replace("#include <common>", "#include <common>\nvarying vec3 vMP;").replace("#include <begin_vertex>", "#include <begin_vertex>\nvMP=normalize(position);");
        sh.fragmentShader = sh.fragmentShader.replace("#include <common>", "#include <common>\nvarying vec3 vMP;uniform vec3 uA,uB,uW;\n" + NOISE + VOR).replace("#include <color_fragment>",
          "#include <color_fragment>\n{vec3 q=vMP*4.+.6*e3n(vMP*3.);vec3 v=vor(q);float e=1.-smoothstep(.0,.3,v.x);vec3 c=mix(uA,uB,.5+.5*e3f(vMP*5.));c=mix(c,uW,e*.22);diffuseColor.rgb=c;}"); };
      m.customProgramCacheKey = () => "rrNp2"; const s = new T.Mesh(new T.SphereGeometry(320, 32, 20), m); s.renderOrder = -1; g.add(s); }
    ctx.fog1 = new T.Fog(new T.Color(CB.fog), 60, 120);   // цветът на мъглата е в sRGB (смесва се след кодирането)
    const W = 170, ZF = 4, DZ = ZF - K.ZB, ZM = (ZF + K.ZB) / 2;   // ширина на среза; предна и задна граница по z
    // невропил: задна стена на среза (в мъглата) + тела и израстъци на клетки в дълбочина (извън фокус)
    { const np = new T.Mesh(new T.PlaneGeometry(W, K.YP + 70, 40, 20), pMat(ctx, CB.np, { pat: 2, ps: 0.26, c2: CB.npC, k: 0.5, ns: 0.25, na: 0.22, bump: 0.35, ro: 0.75, cc: 0, sss: 0.15, env: 0.4 }));
      np.position.set(0, (K.YP - 70) / 2, K.ZB); g.add(np);
      const dM = pMat(ctx, CB.deep, { ns: 0.4, na: 0.3, bump: 0.35, ro: 0.65, cc: 0.05, sss: 0.2, crumple: 0.4, cf: 0.5, edge: 0.3 }), dG = pMat(ctx, CB.deepG, { ns: 0.4, na: 0.3, bump: 0.35, ro: 0.65, cc: 0.05, sss: 0.2, crumple: 0.3, cf: 0.6, edge: 0.3 });
      const nD = low ? 8 : 14;
      for (let k = 0; k < nD; k++) { const p = V(-40 + 80 * (k + R()) / nD, -24 + 32 * R(), K.ZB + 2 + 6 * R()), m = k % 3 ? dM : dG, s = new T.Mesh(new T.IcosahedronGeometry(1.8 + 1.4 * R(), low ? 1 : 2), m);
        s.position.copy(p); s.scale.set(1, 0.8 + 0.3 * R(), 0.85); g.add(s);
        for (let j = 0; j < (low ? 2 : 3); j++) { const a = R() * 6.28, q = p.clone().add(V(Math.cos(a) * (8 + 8 * R()), Math.sin(a) * (6 + 6 * R()), (R() - 0.5) * 4)); q.y = Math.min(q.y, K.YP - 1);
          g.add(new T.Mesh(taper(T, new T.CatmullRomCurve3([p, p.clone().lerp(q, 0.5).add(V(0, 1.5 * (R() - 0.5), 1.5)), q]), 0.8, 0.15, 14, 5), m)); } }
      // ликвор: задна стена на субарахноидното пространство и светла течна мъгла
      const cf = new T.Mesh(new T.PlaneGeometry(W, K.YA - K.YP + 2, 20, 6), pMat(ctx, CB.csf, { ns: 0.12, na: 0.12, bump: 0.05, ro: 0.3, cc: 0.2, env: 0.6 })); cf.position.set(0, (K.YA + K.YP) / 2, K.ZB - 0.1); g.add(cf);
      const hz = new T.Mesh(new T.BoxGeometry(W, K.YA - K.YP - 0.5, DZ), new T.MeshBasicMaterial({ color: lin(T, "#f1f5fa"), transparent: true, opacity: 0.16, depthWrite: false })); hz.position.set(0, (K.YA + K.YP) / 2, ZM); hz.renderOrder = 3; g.add(hz);
      // глия limitans (слети крачета на астроцити) + пия; арахноидея горе; трабекули между тях
      const gl = new T.Mesh(rbox(T, W, 1, DZ, 0.3, 40, 2, 6), pMat(ctx, CB.astro, { ns: 0.6, na: 0.38, bump: 0.5, ro: 0.6, cc: 0.1, sss: 0.25, crumple: 0.3, cf: 0.45, edge: 0.3 })); gl.position.set(0, K.YP - 0.5, ZM); g.add(gl);
      const pia = new T.Mesh(rbox(T, W, 0.35, DZ, 0.12, 40, 1, 6), pMat(ctx, CB.pia, { ns: 0.5, na: 0.25, bump: 0.25, ro: 0.5, cc: 0.3, sss: 0.25, tr: 1, op: 0.85 })); pia.position.set(0, K.YP + 0.18, ZM); g.add(pia);
      const ar = new T.Mesh(rbox(T, W, 0.6, DZ, 0.2, 40, 1, 6), pMat(ctx, CB.pia, { ns: 0.4, na: 0.3, bump: 0.3, ro: 0.55, cc: 0.2, sss: 0.2 })); ar.position.set(0, K.YA + 0.3, ZM); g.add(ar);
      const tM = pMat(ctx, CB.pia, { ns: 1, na: 0.25, bump: 0.3, ro: 0.55, sss: 0.2, edge: 0.35 });
      for (let k = 0; k < (low ? 6 : 9); k++) { const x = -34 + 68 * (k + R()) / (low ? 6 : 9), z = K.ZB + 3 + 10 * R(); g.add(new T.Mesh(taper(T, new T.CatmullRomCurve3([V(x, K.YP + 0.3, z), V(x + 2 * (R() - 0.5), (K.YP + K.YA) / 2, z + 1), V(x + 3 * (R() - 0.5), K.YA, z)]), 0.4, 0.24, 14, 6), tM)); } }
    // ---- капиляр: ендотел (блед), базална мембрана; срез на цялата част при x = XC ----
    const mIn = pMat(ctx, CB.endoL, { ns: 0.3, na: 0.3, bump: 0.35, side: T.BackSide, ro: 0.4, cc: 0.45, sss: 0.15, pat: 1, ps: 0.12, c2: CB.endoN, k: 0.35 }), mOut = pMat(ctx, CB.endo, { ns: 0.35, na: 0.25, bump: 0.3, sss: 0.18, edge: 0.3 }), mCut = pMat(ctx, CB.cut, { ns: 1.4, na: 0.35, bump: 0.3, ro: 0.7, cc: 0, sss: 0.1, side: T.DoubleSide });
    const LH = K.X1 - K.XC, LF = K.XC - K.X0, SEG = low ? 30 : 48;
    { const tb = halfTube(ctx, K.R, K.TW, LH, mIn, mOut, SEG, mCut); tb.position.set((K.X1 + K.XC) / 2, K.YC, 0); g.add(tb);
      const bmM = pMat(ctx, CB.bm, { ns: 0.5, na: 0.25, bump: 0.2, ro: 0.55, sss: 0.2, edge: 0.3 }), bg = new T.CylinderGeometry(RO, RO, LH, SEG, 6, true, Math.PI / 2, Math.PI); bg.rotateZ(-Math.PI / 2);
      const bmH = new T.Mesh(bg, bmM); bmH.position.copy(tb.position); g.add(bmH);
      const fg = new T.CylinderGeometry(RO, RO, LF, SEG, 6, true); fg.rotateZ(-Math.PI / 2); const full = new T.Mesh(fg, bmM); full.position.set((K.X0 + K.XC) / 2, K.YC, 0); g.add(full);
      [[K.R, K.R + K.TW, CB.cut], [K.R + K.TW, RO, CB.bmCut], [RO, RO + K.EF, CB.efCut]].forEach(([a, b, c]) => { const r = new T.Mesh(new T.RingGeometry(a, b, 64, 2).rotateY(Math.PI / 2), pMat(ctx, c, { ns: 1.4, na: 0.35, bump: 0.3, ro: 0.7, cc: 0, side: T.DoubleSide })); r.position.set(K.XC, K.YC, 0); g.add(r); });
      const pl = new T.Mesh(new T.CircleGeometry(K.R, 40).rotateY(Math.PI / 2), new T.MeshPhysicalMaterial({ color: lin(T, "#d9a0a4"), roughness: 0.25, transparent: true, opacity: 0.3, side: T.DoubleSide, depthWrite: false })); pl.position.set(K.XC - 0.02, K.YC, 0); g.add(pl); }
    // ядра на ендотелните клетки — издути в лумена (по едно на клетка)
    { const nm = pMat(ctx, CB.nuc, { ns: 0.7, na: 0.35, bump: 0.4, ro: 0.45, cc: 0.3, sss: 0.25, crumple: 0.08, cf: 1.5, edge: 0.3 });
      [[3.5, 1.46 * Math.PI, 1], [16, 1.36 * Math.PI, 0.85]].forEach(([x, a, s]) => { const n = new T.Mesh(new T.SphereGeometry(1, 28, 18), nm); wallP(a, K.R - 0.3, x, n.position); n.lookAt(wallP(a, 0, x, ctx._a)); n.scale.set(3.2 * s, 1.5 * s, 0.8); g.add(n); }); }
    // плътни връзки: непрекъснати тъмни шевове между ендотелните клетки (надлъжни + напречни на границите на клетките), леко нагънати
    { const tjM = pMat(ctx, CB.tj, { ns: 2, na: 0.15, bump: 0.15, ro: 0.4, cc: 0.4, sss: 0.1 }), rr = K.R - 0.04, xa = K.XC + 0.4, xb = K.XC + LH - 0.4;
      K.SJ.forEach((f, j) => { const pts = []; for (let x = xa; x <= xb; x += 1.6) pts.push(wallP(f * Math.PI + 0.05 * Math.sin(x * 0.35 + j) + 0.018 * Math.sin(x * 2.1), rr, x, V(0, 0, 0)));
        g.add(new T.Mesh(new T.TubeGeometry(new T.CatmullRomCurve3(pts), low ? 90 : 160, 0.13, 5, false), tjM)); });
      [9.5, 22].forEach(x0 => { const pts = []; for (let a = Math.PI * 1.12; a <= Math.PI * 1.8 + 1e-3; a += 0.07) pts.push(wallP(a, rr, x0 + 0.7 * Math.sin(a * 3) + 0.15 * Math.sin(a * 17), V(0, 0, 0)));
        g.add(new T.Mesh(new T.TubeGeometry(new T.CatmullRomCurve3(pts), low ? 30 : 48, 0.13, 5, false), tjM)); }); }
    // перицит в базалната мембрана (отпред-горе на цялата част), с обвиващи израстъци
    const pc = { x: -13, a: 0.3 * Math.PI };
    { const pm = pMat(ctx, CB.peri, { ns: 0.7, na: 0.3, bump: 0.4, ro: 0.5, cc: 0.2, sss: 0.25, edge: 0.35 }), b = new T.Mesh(new T.SphereGeometry(1, 24, 14), pm);
      wallP(pc.a, RO + 0.35, pc.x, b.position); b.lookAt(wallP(pc.a, 0, pc.x, ctx._a)); b.scale.set(3.4, 1.0, 0.65); g.add(b);
      [-3.2, 0.4, 3.4].forEach((dx, j) => { const tg = new T.TorusGeometry(RO + 0.12, 0.2, 6, 30, Math.PI * (1.1 + 0.2 * j)); tg.rotateY(Math.PI / 2); const t = new T.Mesh(tg, pm); t.position.set(pc.x + dx, K.YC, 0); t.rotation.x = -pc.a - 0.5 + 0.3 * j; g.add(t); }); }
    // крачета на астроцити: „люспи“, които покриват почти цялата външна повърхност (розетки с тесни процепи)
    const efM = pMat(ctx, CB.astro, { ns: 0.7, na: 0.35, bump: 0.5, ro: 0.55, cc: 0.15, sss: 0.25, crumple: 0.14, cf: 1.2, edge: 0.4 }), EFs = [];
    for (let x = K.X0 + 1.6, r = 0; x < K.X1 - 1; x += 3.4, r++) { const half = x > K.XC + 0.8, n = half ? 5 : 8;
      for (let j = 0; j < n; j++) { const a = half ? Math.PI * (1.12 + 0.76 * j / (n - 1)) : 2 * Math.PI * (j + (r % 2) * 0.5) / n;
        if (!half && x > -17.5 && x < -8.5 && Math.sin(a) > 0.05 && Math.cos(a) > -0.2) continue;   // процеп над перицита
        if (Math.abs(x - K.XC) < 1.8) continue; EFs.push([x + (R() - 0.5) * 0.6, a + (R() - 0.5) * 0.08, half ? 0.9 : 1.15, 0.9 + 0.2 * R()]); } }
    { const im = mInst(ctx, new T.SphereGeometry(1, low ? 10 : 16, low ? 7 : 10), efM, EFs.length, g), X = V(1, 0, 0), Y = V(0, 0, 0), Z = V(0, 0, 0), M = new T.Matrix4();
      EFs.forEach(([x, a, w, s], k) => { Z.set(0, Math.cos(a), Math.sin(a)); Y.set(0, Math.sin(a), -Math.cos(a)); M.makeBasis(X, Y, Z); ctx._q.setFromRotationMatrix(M);
        wallP(a, RO + 0.3, x, ctx._a); ctx._s.set(1.95 * s, (RO + 0.3) * Math.PI / (x > K.XC ? 5.5 : 8) * w * s, 0.42); ctx._m.compose(ctx._a, ctx._q, ctx._s); im.setMatrixAt(k, ctx._m); });
      im.count = EFs.length; im.instanceMatrix.needsUpdate = true; }
    // протоплазмен астроцит между капиляра и пията: тяло, израстъци към крачетата (капиляр) и към глия limitans (пия), тънки израстъци в невропила
    const astro = V(-21, 4.8, -3.2);
    { const aS = new T.Mesh(new T.IcosahedronGeometry(3, low ? 3 : 4), efM); aS.position.copy(astro); aS.scale.set(1.05, 0.85, 0.9); g.add(aS);
      [[-28, 1.9 * Math.PI], [-24, 0.06 * Math.PI], [-18, 1.84 * Math.PI], [-14.5, 1.95 * Math.PI], [-9, 0.02 * Math.PI]].forEach(([x, a]) => { const e = wallP(a, RO + 0.45, x, V(0, 0, 0)), m = astro.clone().lerp(e, 0.5).add(V(0, 0.4, 0.6));
        g.add(new T.Mesh(taper(T, new T.CatmullRomCurve3([astro.clone(), m, e]), 0.95, 0.4, 20, 7), efM)); });
      [[V(-24.5, 8.6, -4), V(-26.5, K.YP - 0.6, -4.6)], [V(-17.5, 9, -5.2), V(-15.5, K.YP - 0.6, -6.4)]].forEach(([m, e]) => { g.add(new T.Mesh(taper(T, new T.CatmullRomCurve3([astro.clone(), m, e]), 0.85, 0.45, 20, 7), efM));
        const f = new T.Mesh(new T.SphereGeometry(1, 14, 8), efM); f.position.copy(e); f.scale.set(1.6, 0.5, 1.3); g.add(f); });
      [[-27, 2, 0.5], [-15, 6, 1], [-23, 3, -8]].forEach(([x, y, z]) => g.add(new T.Mesh(taper(T, new T.CatmullRomCurve3([astro.clone(), astro.clone().lerp(V(x, y, z), 0.5).add(V(0, 0.6, 0.4)), V(x, y, z)]), 0.55, 0.1, 16, 6), efM))); }
    // хемочувствителни неврони на ретротрапецоидното ядро (RTN): сома, дендрити до пията и по повърхността, аксон към дихателния център
    const nM = pMat(ctx, CB.neu, { ns: 0.5, na: 0.32, bump: 0.45, ro: 0.5, cc: 0.2, sss: 0.3, crumple: 0.3, cf: 0.45, edge: 0.35 }); nM.emissive = lin(T, C.act); nM.emissiveIntensity = 0;
    const NPs = [V(...K.N1), V(...K.N2)], NRs = [K.R1, K.R2], GL = [];
    NPs.forEach((NP, j) => { const top = K.YP - 0.9 - NP.y;
      const den = j === 0 ? [[V(-1.6, 3.4, 0.3), V(-3.4, top, 0.7)], [V(1.8, 3.3, -0.4), V(4.6, top, -0.9)], [V(3.6, 0.6, 0.3), V(9, 1.4, 0.5), V(15, 3.4, 0)], [V(-3.6, -0.5, 0.5), V(-8, 0.4, 1), V(-12.5, 2.2, 0.6)]]
        : [[V(0.8, 2.5, 0.3), V(1.6, top, 0.3)], [V(-2.8, 0.8, 0), V(-7, 2, -0.5), V(-11, 2.4, 0)], [V(2.8, -1.4, 0.5), V(7, -2.6, 1)]];
      // сома: сфера, изтеглена в конуси там, където излизат дендритите и аксонът (не топка с „игли“)
      const sg = new T.SphereGeometry(NRs[j], low ? 28 : 40, low ? 20 : 28), SP0 = sg.attributes.position, nv = V(0, 0, 0), dirs = den.map(q => q[0].clone().normalize());
      if (j === 0) dirs.push(V(0.6, -3.6, -0.8).normalize());
      for (let i = 0; i < SP0.count; i++) { nv.fromBufferAttribute(SP0, i).normalize(); let x = nv.x * NRs[j], y = nv.y * NRs[j], z = nv.z * NRs[j];
        dirs.forEach(dd => { const c = Math.max(0, nv.dot(dd)), w = Math.pow(c, 7) * NRs[j] * 0.6; x += dd.x * w; y += dd.y * w; z += dd.z * w; }); SP0.setXYZ(i, x, y, z); }
      sg.computeVertexNormals(); const s = new T.Mesh(sg, nM); s.position.copy(NP); s.scale.set(1.02, 1.05, 0.92); g.add(s);
      den.forEach(d => { const pts = [NP.clone()].concat(d.map(q => q.clone().add(NP))), crv = new T.CatmullRomCurve3(pts); g.add(new T.Mesh(taper(T, crv, NRs[j] * 0.3, 0.2, 30, 8), nM));
        const tip = pts[pts.length - 1]; if (tip.y > K.YP - 2) { const b = new T.Mesh(new T.SphereGeometry(0.5, 10, 8), nM); b.position.copy(tip); b.scale.set(1.3, 0.6, 1.2); g.add(b); } });
      const gs = new T.Sprite(new T.SpriteMaterial({ map: ctx.glowT, color: lin(T, C.act), depthWrite: false, transparent: true, toneMapped: false, opacity: 0 })); gs.position.copy(NP); gs.renderOrder = 10; g.add(gs); GL.push(gs); });
    const axP = [NPs[0].clone().add(V(0.6, -3.6, -0.8)), V(11, -2, -6.6), V(10, -9, -8), V(5, -18, -8.5), V(-3, -28, -8)];
    g.add(new T.Mesh(taper(T, new T.CatmullRomCurve3(axP), 0.42, 0.36, 50, 8), nM)); const axPa = spaced(T, axP, 0.4);
    // еритроцити в истински мащаб (Ø 7,5 µm), сгънати в лумен Ø 6,8 µm
    const rbM = rbcMat(ctx, C.rbc); rbM.envMapIntensity = ctx.real ? 0.25 : 0.1; rbM.clearcoat = Math.min(rbM.clearcoat || 0, 0.08); rbM.roughness = 0.6;
    const NRB = 7, rb = mInst(ctx, rbcGeo(T, 7.5, low ? 20 : 32), rbM, NRB, g), rbX = new Float32Array(NRB); for (let k = 0; k < NRB; k++) rbX[k] = K.X0 + k * (K.X1 - K.X0) / NRB + R() * 4;
    // молекули и йони (увеличени ≈2×, за да се виждат)
    const NE = low ? 16 : 24, NCB = low ? 12 : 18, NBL = 10, NHC = 16, ax = randAxes(R, 96);
    const co2 = molMesh(ctx, "co2", C.co2, NE + NCB, 0.9, g), h2o = molMesh(ctx, "h2o", C.h2o, NE, 0.8, g), hco = molMesh(ctx, "hco3", C.hco3, NE + NBL, 0.75, g);
    [co2, h2o, hco].forEach(m => { m.material.clearcoat = 0; m.material.roughness = 0.55; m.material.envMapIntensity = ctx.real ? 0.35 : 0.15; });
    const hp = mInst(ctx, new T.SphereGeometry(0.36, 12, 8), new T.MeshPhysicalMaterial({ color: lin(T, C.h), roughness: 0.5, envMapIntensity: ctx.real ? 0.35 : 0.15, emissive: lin(T, C.h), emissiveIntensity: 0.12 }), NE + NBL + NHC, g);
    // пътища: CO₂ лумен → стена (горе-отзад) → между крачетата → интерстиций/ликвор, там среща H₂O; H⁺ → към най-близкия неврон; HCO₃⁻ се отдалечава
    const pc0 = PL(NE, 5), ph = PL(NE, 3), pb = PL(NE, 2), Q = ctx._a, d = ctx._b, wO = new Float32Array(NE * 3);
    for (let k = 0; k < NE; k++) {
      const x0 = K.XC + 2 + (K.XV - K.XC - 2) * (k + R()) / NE, a = Math.PI * (1.6 + 0.32 * R());
      wallP(a, K.R - 1.3, x0, Q); plPut(pc0, k, 0, Q.x, Q.y, Q.z); wallP(a, RO + 0.2, x0, Q); plPut(pc0, k, 1, Q.x, Q.y, Q.z); wallP(a, RO + K.EF + 1.4, x0, Q); plPut(pc0, k, 2, Q.x, Q.y, Q.z);
      const csf = k % 4 === 0, qx = clamp(x0 * 0.7 + (R() - 0.5) * 10, -18, 21), qy = csf ? K.YP + 2 + (K.YA - K.YP - 4) * R() : 2.5 + 6.5 * R(), qz = csf ? -6 + 7 * R() : -5 + 4.5 * R();
      plPut(pc0, k, 3, (Q.x + qx) / 2, Math.max(Q.y + 2, (Q.y + qy) / 2), (Q.z + qz) / 2); plPut(pc0, k, 4, qx, qy, qz); plFin(pc0, k, 5);
      const j = Math.hypot(qx - K.N1[0], qy - K.N1[1], qz - K.N1[2]) - K.R1 < Math.hypot(qx - K.N2[0], qy - K.N2[1], qz - K.N2[2]) - K.R2 ? 0 : 1, NP = NPs[j], rr = NRs[j];
      d.set(qx - NP.x, qy - NP.y, qz - NP.z).normalize(); const sx = NP.x + d.x * rr * 1.05, sy = NP.y + d.y * rr * 1.1, sz = NP.z + d.z * rr;
      plPut(ph, k, 0, qx, qy, qz); plPut(ph, k, 1, (qx + sx) / 2 + (R() - 0.5) * 2, (qy + sy) / 2 + 0.6, (qz + sz) / 2); plPut(ph, k, 2, sx, sy, sz); plFin(ph, k, 3);
      plPut(pb, k, 0, qx, qy, qz); plPut(pb, k, 1, qx + (R() - 0.5) * 6, qy + (csf ? 1.5 : -1) * (1 + 2 * R()), qz + (R() - 0.5) * 3); plFin(pb, k, 2);
      d.set(R() - 0.5, R() - 0.5, R() - 0.5).normalize().multiplyScalar(2.6); wO[3 * k] = d.x; wO[3 * k + 1] = d.y; wO[3 * k + 2] = d.z;   // откъде идва H₂O
    }
    const eP = new Float32Array(NE), cbP = new Float32Array(NCB * 3), blP = new Float32Array(NBL * 4), hcP = new Float32Array(NHC * 4);
    for (let k = 0; k < NE; k++) eP[k] = (k * 0.618) % 1;
    for (let k = 0; k < NCB; k++) { cbP[3 * k] = R(); cbP[3 * k + 1] = R() * 6.28; cbP[3 * k + 2] = 0.6 + 1.5 * R(); }
    // H⁺/HCO₃⁻ в кръвта: отиват до шев с плътни връзки (ъгъл SJ) и се връщат
    for (let k = 0; k < NBL; k++) { blP[4 * k] = K.XC + 3 + (K.XV - K.XC - 4) * (k + R()) / NBL; blP[4 * k + 1] = Math.PI * K.SJ[k % 2] + 0.04 * (R() - 0.5); blP[4 * k + 2] = R(); blP[4 * k + 3] = Math.PI * K.SJ[(k + 1) % 2]; }
    // свободни H⁺ около сомата на невроните (повече при по-силен централен стимул = по-ниско pH на интерстиция)
    for (let k = 0; k < NHC; k++) { const j = k % 3 === 0 ? 1 : 0, NP = NPs[j], r = NRs[j] + 0.9 + 2 * R(); d.set(R() - 0.5, R() - 0.3, R() - 0.5).normalize(); hcP[4 * k] = NP.x + d.x * r; hcP[4 * k + 1] = NP.y + d.y * r; hcP[4 * k + 2] = NP.z + d.z * r; hcP[4 * k + 3] = R() * 6.28; }
    const NI = 16, imp = mInst(ctx, new T.SphereGeometry(1, 8, 6), new T.MeshBasicMaterial({ color: ctx.cAff, toneMapped: false }), NI, g), iS = new Float32Array(NI).fill(-1);
    const st = { acc: 0, t: 0, f: SP(0), nE: 0 };
    const lab = { neuron: NPs[0].clone().add(V(3.6, -3.2, 1.5)), tj: wallP(1.8 * Math.PI, K.R - 0.3, 15, V(0, 0, 0)).add(V(0, 0.5, 0)), feet: wallP(0.8 * Math.PI, RO + 1, -26, V(0, 0, 0)),
      csf: V(17, K.YP + 4.5, 0), astro: astro.clone().add(V(0, 3.2, 1)) };
    return { g, st,
      upd(ctx, S, dt) {
        st.t += dt; const t = st.t, P = ctx._c, P2 = ctx._d;
        { const F = FOC[2], fd = ctx.G.cam.position.distanceTo(ctx._e.set(F[0], F[1], F[2])); ctx.fog1.near = fd + 8; ctx.fog1.far = fd + 62; }   // мъглата следва разстоянието (на телефон камерата е по-далеч)
        const PaCO2 = num(S.PaCO2, 40), cen = num(S.cen, 0), f = spr(st.f, clamp(cen / 6, 0, 1), 3, dt);
        nM.emissiveIntensity = 0.02 + 0.7 * f; for (let j = 0; j < GL.length; j++) { GL[j].material.opacity = (j ? 0.5 : 0.75) * f; GL[j].scale.setScalar(NRs[j] * (3 + 2.2 * f)); }
        for (let k = 0; k < NRB; k++) { rbX[k] += 6 * dt; if (rbX[k] > K.X1) rbX[k] -= K.X1 - K.X0; const e = sm((K.X1 - Math.abs(rbX[k])) / 3);
          ctx._eu.set(0.35 * Math.sin(k * 1.7), 0.3 + 0.45 * Math.sin(k * 2.3), Math.PI / 2 + 0.18 * Math.sin(k + t * 0.6)); ctx._q.setFromEuler(ctx._eu); ctx._s.set(0.86 * e, 1.15 * e, 0.86 * e); ctx._m.compose(P.set(rbX[k], K.YC + 0.15 * Math.sin(k * 2.1), -0.25), ctx._q, ctx._s); rb.setMatrixAt(k, ctx._m); }
        rb.count = NRB; rb.instanceMatrix.needsUpdate = true;
        // CO₂ през бариерата (брой ∝ PaCO₂); при мястото на реакцията идва H₂O; после H⁺ → неврона, HCO₃⁻ се отдалечава
        const kC = clamp((PaCO2 - 34) / 12, 0.12, 1), nE = Math.round(NE * kC); let nc = 0, nh = 0, nb = 0, nw = 0;
        for (let k = 0; k < NE; k++) { eP[k] = (eP[k] + dt / 5.5) % 1; if (k >= nE) continue; const u = eP[k];
          if (u < 0.5) { const w = u / 0.5, e = sm(u * 20) * (1 - sm((u - 0.44) / 0.06)); plAt(pc0, k, w, P); putMol(ctx, co2, nc++, P, k, t, ax, Math.max(1e-3, e));
            if (u > 0.3) { const s = sm((u - 0.3) / 0.2), ew = sm((u - 0.3) * 15) * (1 - sm((u - 0.46) / 0.04)); plAt(pc0, k, 1, P2); P2.x += wO[3 * k] * (1 - s); P2.y += wO[3 * k + 1] * (1 - s); P2.z += wO[3 * k + 2] * (1 - s); putMol(ctx, h2o, nw++, P2, k + 40, t, ax, Math.max(1e-3, ew)); } }
          else { const w = (u - 0.5) / 0.5, eh = sm((u - 0.5) * 20) * (1 - sm((u - 0.93) / 0.07)); plAt(ph, k, sm(Math.min(1, w / 0.75)), P); ctx._s.set(eh, eh, eh); ctx._m.compose(P, ctx._q.identity(), ctx._s); hp.setMatrixAt(nh++, ctx._m);
            plAt(pb, k, sm(w), P2); putMol(ctx, hco, nb++, P2, k + 7, t, ax, Math.max(1e-3, eh)); } }
        const nCB = Math.round(NCB * clamp((PaCO2 - 30) / 14, 0.15, 1));
        for (let k = 0; k < nCB; k++) { cbP[3 * k] = (cbP[3 * k] + dt * 0.1) % 1; const x = K.XC + 0.5 + (K.XV + 4 - K.XC) * cbP[3 * k], a = cbP[3 * k + 1] + t * 0.3, r = Math.min(K.R - 0.9, cbP[3 * k + 2]), e = sm(Math.min(x - K.XC, K.XV + 4.5 - x) / 2);
          putMol(ctx, co2, nc++, P.set(x, K.YC + r * Math.cos(a), -Math.abs(r * Math.sin(a)) - 0.3), k + 30, t, ax, Math.max(1e-3, e)); }
        // H⁺ и HCO₃⁻ в кръвта не минават: стигат до шева с плътни връзки и отскачат обратно
        const nH = Math.round(NBL * clamp(num(S.H, 40) / 60, 0.2, 1)), nB = Math.round(NBL * clamp(num(S.hco3, 24) / 32, 0.2, 1));
        for (let k = 0; k < NBL; k++) { const o = 4 * k, u = (t * 0.22 + blP[o + 2]) % 1, x = blP[o] + 1.2 * Math.sin(t * 0.2 + k), b = Math.pow(Math.sin(Math.PI * u), 0.6), r = 0.5 + (K.R - 0.62 - 0.5) * b;
          if (k < nH) { wallP(blP[o + 1], r, x, P); ctx._s.set(1, 1, 1); ctx._m.compose(P, ctx._q.identity(), ctx._s); hp.setMatrixAt(nh++, ctx._m); }
          if (k < nB) { const u2 = (u + 0.5) % 1, b2 = Math.pow(Math.sin(Math.PI * u2), 0.6); wallP(blP[o + 3], 0.5 + (K.R - 0.95 - 0.5) * b2, Math.min(K.XV + 3, x + 1.5), P2); putMol(ctx, hco, nb++, P2, k + 50, t, ax, 1); } }
        // свободни H⁺ около невроните: брой ∝ централния стимул
        const nHC = Math.round(NHC * clamp(cen / 6, 0, 1));
        for (let k = 0; k < nHC; k++) { const o = 4 * k, ph0 = hcP[o + 3] + t * 0.5; ctx._s.set(0.95, 0.95, 0.95); ctx._m.compose(P.set(hcP[o] + 0.7 * Math.sin(ph0), hcP[o + 1] + 0.5 * Math.cos(ph0 * 1.3), hcP[o + 2] + 0.5 * Math.sin(ph0 * 0.7)), ctx._q.identity(), ctx._s); hp.setMatrixAt(nh++, ctx._m); }
        co2.count = nc; h2o.count = nw; hp.count = nh; hco.count = nb; co2.instanceMatrix.needsUpdate = h2o.instanceMatrix.needsUpdate = hp.instanceMatrix.needsUpdate = hco.instanceMatrix.needsUpdate = true; st.nE = nE;
        // импулси по аксона към дихателния център: честота ∝ централния стимул
        st.acc += Math.min(4, 0.3 + 0.5 * Math.max(0, cen)) * dt; if (st.acc > 1) { st.acc -= 1; for (let j = 0; j < NI; j++) if (iS[j] < 0) { iS[j] = 0; break; } } if (st.acc > 1) st.acc = 1;
        let n = 0; for (let j = 0; j < NI; j++) { if (iS[j] < 0) continue; iS[j] += 9 * dt / axPa.L; if (iS[j] >= 1) { iS[j] = -1; continue; } const s = iS[j]; pathAt(axPa, s, P); pathAt(axPa, Math.min(1, s + 0.01), P2); P2.sub(P).normalize();
          const e = sm(s * 15) * sm((1 - s) * 15); ctx._q.setFromUnitVectors(ctx.Y, P2); ctx._s.set(0.5 * e, 1.4 * e, 0.5 * e); ctx._m.compose(P, ctx._q, ctx._s); imp.setMatrixAt(n++, ctx._m); }
        imp.count = n; imp.instanceMatrix.needsUpdate = true;
      },
      lab(ctx) { const L0 = p => ctx._d.copy(p); label(ctx, TT(TX.neuron), L0(lab.neuron)); label(ctx, TT(TX.tj), L0(lab.tj)); label(ctx, TT(TX.csf), L0(lab.csf)); label(ctx, TT(TX.feet), L0(lab.feet)); label(ctx, TT(TX.astro), L0(lab.astro)); }
    };
  }

  // ================= 4 · Вложка: гломусна клетка тип I (закрепена към камерата) =================
  const IPW = 3.6, IPH = 2.1, IPY = -1.05, GC = [-0.35, 0.14], GA = 0.95, GB = 0.6, NKC = 6, NCA = 3, NVS = 22;
  const gmP = (th, r, out) => out.set(GC[0] + GA * r * Math.cos(th), GC[1] + GB * r * Math.sin(th), 0);
  const gmN = (th, out) => out.set(Math.cos(th) / GA, Math.sin(th) / GB, 0).normalize();
  function buildInset(ctx) {
    const T = ctx.T, G = ctx.G, low = ctx.low, R = RNG(77), g = new T.Group(); g.visible = false;
    if (!G.cam.parent) G.scene.add(G.cam); G.cam.add(g);
    const sh = new T.Shape(), r = 0.14, x0 = -IPW / 2, y0 = IPY, w = IPW, h = IPH;
    sh.moveTo(x0 + r, y0); sh.lineTo(x0 + w - r, y0); sh.quadraticCurveTo(x0 + w, y0, x0 + w, y0 + r); sh.lineTo(x0 + w, y0 + h - r); sh.quadraticCurveTo(x0 + w, y0 + h, x0 + w - r, y0 + h);
    sh.lineTo(x0 + r, y0 + h); sh.quadraticCurveTo(x0, y0 + h, x0, y0 + h - r); sh.lineTo(x0, y0 + r); sh.quadraticCurveTo(x0, y0, x0 + r, y0);
    const plate = new T.Mesh(new T.ShapeGeometry(sh, 6), new T.MeshBasicMaterial({ color: lin(T, C.plate), transparent: true, opacity: 0.92, depthWrite: false, fog: false })); plate.position.z = -0.6; plate.renderOrder = 11; g.add(plate);
    const bl = new T.LineLoop(new T.BufferGeometry().setFromPoints(sh.getPoints(6)), new T.LineBasicMaterial({ color: lin(T, C.plateL), transparent: true, opacity: 0.8, fog: false })); bl.position.z = -0.59; bl.renderOrder = 11; g.add(bl);
    const RO = o => { o.renderOrder = 12; return o; };
    // капиляр (долу) с O₂
    const cM = pMat(ctx, C.art, { ns: 8, na: 0.2, bump: 0.15, ro: 0.4, cc: 0.5, tr: 1, op: 0.3 });
    { const cp = RO(new T.Mesh(new T.CylinderGeometry(0.17, 0.17, IPW - 0.3, low ? 14 : 20, 1, true).rotateZ(Math.PI / 2), cM)); cp.position.set(0, IPY + 0.26, -0.05); g.add(cp); }
    // клетката: полупрозрачна мембрана, ядро, везикули
    const mM = pMat(ctx, C.glom, { ns: 6, na: 0.25, bump: 0.25, ro: 0.45, cc: 0.4, sss: 0.25, tr: 1, op: 0.5 }); mM.emissive = lin(T, C.act); mM.emissiveIntensity = 0;
    const cell = RO(new T.Mesh(new T.SphereGeometry(1, low ? 28 : 40, low ? 18 : 26), mM)); cell.position.set(GC[0], GC[1], 0); cell.scale.set(GA, GB, 0.36); g.add(cell);
    const nuM = pMat(ctx, C.glom, { ns: 9, na: 0.35, bump: 0.3, ro: 0.5, cc: 0.3 }); nuM.color.multiplyScalar(0.45);
    const nu = RO(new T.Mesh(new T.SphereGeometry(0.25, 20, 14), nuM)); nu.position.set(GC[0] - 0.28, GC[1] + 0.08, -0.04); nu.scale.set(1.15, 0.9, 0.8); g.add(nu);
    const vM = new T.MeshPhysicalMaterial({ color: lin(T, C.atp), roughness: 0.35, transparent: true, opacity: 0.75, clearcoat: ctx.real && !low ? 0.4 : 0, envMapIntensity: ctx.real ? 0.5 : 0.2 });
    const ves = RO(mInst(ctx, new T.SphereGeometry(0.045, 10, 8), vM, NVS, g)), VB = new Float32Array(NVS * 3);
    for (let k = 0; k < NVS; k++) { const th = -0.75 + (R() - 0.5) * 1.1, rr = 0.55 + 0.33 * R(); gmP(th, rr, ctx._a); VB[3 * k] = ctx._a.x; VB[3 * k + 1] = ctx._a.y; VB[3 * k + 2] = (R() - 0.5) * 0.2; }
    // окончание на n. IX (вдясно долу) и влакното към ствола
    const tP = gmP(-0.5, 1.0, new T.Vector3()).add(gmN(-0.5, ctx._b).multiplyScalar(0.2)), nvM = pMat(ctx, C.nerve, { ns: 7, na: 0.25, bump: 0.25, ro: 0.5, cc: 0.35, sss: 0.2 });
    const term = RO(new T.Mesh(new T.SphereGeometry(1, 20, 14), nvM)); term.position.copy(tP); term.scale.set(0.2, 0.15, 0.16); term.rotation.z = -0.5 + Math.PI / 2; g.add(term);
    const fib = [tP.clone(), tP.clone().add(new T.Vector3(0.35, 0.05, 0)), new T.Vector3(IPW / 2 - 0.35, tP.y + 0.35, 0), new T.Vector3(IPW / 2 - 0.08, tP.y + 0.55, 0)];
    g.add(RO(new T.Mesh(new T.TubeGeometry(new T.CatmullRomCurve3(fib), 30, 0.045, 8, false), nvM))); const fPa = spaced(T, fib, 0.02);
    // каналите: две половини, процепът се отваря/затваря (K⁺ — горе, O₂-чувствителни; Ca²⁺ — до окончанието, волтаж-зависими)
    const chG = rbox(T, 0.07, 0.17, 0.09, 0.025, 3, 4, 3), chK = RO(mInst(ctx, chG, new T.MeshStandardMaterial({ color: lin(T, C.k), roughness: 0.45 }), 2 * NKC, g)), chC = RO(mInst(ctx, chG, new T.MeshStandardMaterial({ color: lin(T, C.ca), roughness: 0.45 }), 2 * NCA, g));
    const thK = [], thC = []; for (let k = 0; k < NKC; k++) thK.push(0.55 + 2.1 * (k + 0.5) / NKC); for (let k = 0; k < NCA; k++) thC.push(-0.95 + 0.38 * k);
    const iM = (hex, n) => RO(mInst(ctx, new T.SphereGeometry(0.038, 10, 8), new T.MeshPhysicalMaterial({ color: lin(T, hex), roughness: 0.35, emissive: lin(T, hex), emissiveIntensity: 0.25, clearcoat: ctx.real && !low ? 0.4 : 0 }), n, g));
    const kI = iM(C.k, NKC * 3), caI = iM(C.ca, NCA * 4), atp = RO(mInst(ctx, new T.SphereGeometry(0.026, 8, 6), new T.MeshBasicMaterial({ color: lin(T, C.atp).multiplyScalar(1.3), toneMapped: false }), 30, g));
    const o2 = RO(mInst(ctx, molGeo(T, "o2", 0.06, low ? 8 : 10), new T.MeshPhysicalMaterial({ color: lin(T, C.o2), roughness: 0.4, envMapIntensity: ctx.real ? 0.4 : 0.15 }), 30, g));
    const imp = RO(mInst(ctx, new T.SphereGeometry(1, 8, 6), new T.MeshBasicMaterial({ color: ctx.cAff, toneMapped: false }), 10, g)), iS = new Float32Array(10).fill(-1);
    const ph = new Float32Array(64); for (let k = 0; k < 64; k++) ph[k] = R();
    ctx.ins = { g, cell, mM, ves, VB, chK, chC, thK, thC, kI, caI, atp, o2, imp, iS, fPa, tP, ph, f: SP(0), d: SP(0), t: 0, acc: 0 };
  }
  function insetUpd(ctx, S, dt, on) {
    if (!ctx.ins) { if (!on) return; buildInset(ctx); }
    const I = ctx.ins, cam = ctx.G.cam, f = spr(I.f, on ? 1 : 0, 5, dt); I.g.visible = f > 0.02; if (!I.g.visible) return;
    const asp = cam.aspect || 1, dd = 10, Hv = 2 * dd * Math.tan(cam.fov * Math.PI / 360), Wv = Hv * asp, wide = asp > 1.25;
    let s, cx, cy;
    if (wide) { s = Math.min(0.36 * Wv / IPW, 0.46 * Hv / IPH); cx = Wv / 2 - 0.025 * Wv - IPW / 2 * s; cy = -0.05 * Hv - (IPY + IPH / 2) * s; }
    else { s = Math.min(0.94 * Wv / IPW, 0.36 * Hv / IPH); cx = 0; cy = -Hv / 2 + 0.17 * Hv - IPY * s; }
    I.g.position.set(cx, cy, -dd); I.g.scale.setScalar(s * (0.85 + 0.15 * f)); I.wide = wide; I.s = s / Hv; I.top = (cy + (IPY + IPH) * s) / Hv + 0.5;
    I.t += dt; const t = I.t, P = ctx._a, N = ctx._b, c = ctx._c;
    // деполяризация ∝ хипоксичния стимул (+ H⁺); K⁺ каналите се затварят, Ca²⁺ каналите се отварят
    const d = spr(I.d, clamp(num(S.hyp, 0) / 6 + Math.max(0, num(S.acid, 0)) / 25, 0, 1), 3, dt), PaO2 = num(S.PaO2, 96);
    I.mM.emissiveIntensity = 0.05 + 0.9 * d;
    const chan = (im, TH, gap) => { let n = 0; for (let k = 0; k < TH.length; k++) { const th = TH[k]; gmP(th, 1, P); gmN(th, N); const ang = Math.atan2(N.y, N.x) - Math.PI / 2; ctx._q.setFromAxisAngle(ctx.Z, ang);
      for (let sg = -1; sg <= 1; sg += 2) { c.set(Math.cos(ang), Math.sin(ang), 0).multiplyScalar(sg * (0.035 + gap)).add(P); ctx._s.set(1, 1, 1); ctx._m.compose(c, ctx._q, ctx._s); im.setMatrixAt(n++, ctx._m); } } im.count = n; im.instanceMatrix.needsUpdate = true; };
    chan(I.chK, I.thK, 0.045 * (1 - d)); chan(I.chC, I.thC, 0.008 + 0.04 * d);
    // K⁺ излиза през отворените канали; Ca²⁺ влиза през отворените
    let n = 0; for (let k = 0; k < NKC; k++) for (let j = 0; j < 3; j++) { const q = k * 3 + j, u = (t * 0.45 + I.ph[q]) % 1; if (I.ph[q + 20] > 1 - d) continue;
      gmP(I.thK[k], 1, P); gmN(I.thK[k], N); P.addScaledVector(N, -0.18 + 0.55 * u); P.z += 0.04 * Math.sin(q); const e = sm(u * 6) * sm((1 - u) * 6); ctx._s.set(e, e, e); ctx._m.compose(P, ctx._q.identity(), ctx._s); I.kI.setMatrixAt(n++, ctx._m); }
    I.kI.count = n; I.kI.instanceMatrix.needsUpdate = true;
    n = 0; const nCa = Math.round(NCA * 4 * d); for (let k = 0; k < nCa; k++) { const ch = k % NCA, u = (t * 0.5 + I.ph[k + 30]) % 1; gmP(I.thC[ch], 1, P); gmN(I.thC[ch], N); P.addScaledVector(N, 0.3 - 0.55 * u); const e = sm(u * 6) * sm((1 - u) * 6); ctx._s.set(e, e, e); ctx._m.compose(P, ctx._q.identity(), ctx._s); I.caI.setMatrixAt(n++, ctx._m); }
    I.caI.count = n; I.caI.instanceMatrix.needsUpdate = true;
    // везикули: при деполяризация част от тях отиват към мембраната до окончанието и се изпразват (АТФ, допамин → окончанието)
    n = 0; for (let k = 0; k < NVS; k++) { const o = 3 * k; P.set(I.VB[o] + 0.015 * Math.sin(t * 1.3 + k), I.VB[o + 1] + 0.015 * Math.cos(t * 1.1 + k), I.VB[o + 2]);
      if (k < NVS * d * 0.6) { const u = (t * 0.35 + I.ph[k]) % 1; gmP(-0.5 + (I.ph[k + 40] - 0.5) * 0.35, 0.97, N); P.lerp(N, sm(u / 0.6)); const e = 1 - sm((u - 0.6) / 0.15) + sm((u - 0.95) / 0.05); ctx._s.setScalar(Math.max(1e-3, Math.min(1, e))); }
      else ctx._s.setScalar(1);
      ctx._m.compose(P, ctx._q.identity(), ctx._s); I.ves.setMatrixAt(n++, ctx._m); }
    I.ves.count = n; I.ves.instanceMatrix.needsUpdate = true;
    n = 0; const nA = Math.round(30 * d); for (let k = 0; k < nA; k++) { const u = (t * 0.6 + I.ph[k + 10]) % 1; gmP(-0.5 + (I.ph[k + 33] - 0.5) * 0.4, 1.0, P); P.lerp(I.tP, sm(u)); P.z += 0.06 * (I.ph[k] - 0.5); const e = sm(u * 8) * sm((1 - u) * 5); ctx._s.setScalar(Math.max(1e-3, e)); ctx._m.compose(P, ctx._q.identity(), ctx._s); I.atp.setMatrixAt(n++, ctx._m); }
    I.atp.count = n; I.atp.instanceMatrix.needsUpdate = true;
    // O₂ в капиляра (брой ∝ PaO₂) и няколко до мембраната
    n = 0; const nO = Math.round(24 * clamp(PaO2 / 110, 0.08, 1)); for (let k = 0; k < nO; k++) { const u = (t * 0.12 + I.ph[k + 5]) % 1, x = -IPW / 2 + 0.2 + (IPW - 0.4) * u, a = I.ph[k + 15] * 6.28 + t;
      if (k % 4 === 0) { const v = (t * 0.25 + I.ph[k]) % 1; gmP(I.thK[k % NKC] + Math.PI, 1, N); P.set(x, IPY + 0.3, 0.05).lerp(N.set(GC[0] + (I.ph[k + 2] - 0.5), IPY + 0.62, 0.05), sm(v)); }
      else P.set(x, IPY + 0.26 + 0.08 * Math.cos(a), 0.06 * Math.sin(a));
      const e = sm(Math.min(u, 1 - u) * 14); ctx._v.set(I.ph[k], 1, I.ph[k + 1]).normalize(); ctx._q.setFromAxisAngle(ctx._v, t * 1.4 + k); ctx._s.setScalar(Math.max(1e-3, e)); ctx._m.compose(P, ctx._q, ctx._s); I.o2.setMatrixAt(n++, ctx._m); }
    I.o2.count = n; I.o2.instanceMatrix.needsUpdate = true;
    // импулси по влакното ∝ стимула
    I.acc += (0.15 + 3 * d) * dt; if (I.acc >= 1) { I.acc -= 1; for (let j = 0; j < I.iS.length; j++) if (I.iS[j] < 0) { I.iS[j] = 0; break; } } if (I.acc > 1) I.acc = 1;
    n = 0; for (let j = 0; j < I.iS.length; j++) { if (I.iS[j] < 0) continue; I.iS[j] += 0.9 * dt; if (I.iS[j] >= 1) { I.iS[j] = -1; continue; } const s0 = I.iS[j]; pathAt(I.fPa, s0, P); pathAt(I.fPa, Math.min(1, s0 + 0.02), N); N.sub(P).normalize();
      const e = sm(s0 * 12) * sm((1 - s0) * 12); ctx._q.setFromUnitVectors(ctx.Y, N); ctx._s.set(0.04 * e, 0.11 * e, 0.04 * e); ctx._m.compose(P, ctx._q, ctx._s); I.imp.setMatrixAt(n++, ctx._m); }
    I.imp.count = n; I.imp.instanceMatrix.needsUpdate = true;
  }
  function insetLab(ctx) {
    const I = ctx.ins; if (!I || !I.g.visible || I.f.x < 0.6) return; I.g.updateMatrixWorld(true);
    mLab(ctx, TT(TX.glom), I.g, GC[0] - 0.55, GC[1] - 0.25, 0.4);
    mLab(ctx, TT(TX.kch), I.g, GC[0] + 0.1, GC[1] + GB + 0.2, 0.3);
    mLab(ctx, TT(TX.term), I.g, I.tP.x + 0.35, I.tP.y - 0.22, 0.3);
  }

  // ================= МАКРО: кадър =================
  const apnoea = S => num(S.bh, 0) > 0 || num(S.RR, 12) < 0.5;
  const cbDrive = S => clamp(num(S.hyp, 0) / 6 + Math.max(0, num(S.acid, 0)) / 25, 0, 1);   // само визуално: светене на телцето
  function macroUpd(ctx, S, dt, i) {
    const B = ctx.BR, vol = Math.max(0, num(S.vol, 0)), sensF = clamp(num(S.sens, 100) / 100, 0, 1.5), ramp = Math.max(0, num(S.ramp, 0)), ap = apnoea(S);
    // дишане: основите на белите дробове и диафрагмата слизат ∝ обема (само визуално: ≈4,5 cm/L, най-много 7 cm), гръдният кош се разширява малко
    B.uBD.value = clamp(4.5 * vol, 0, 7); B.uBE.value = 0.03 * clamp(vol, 0, 3);
    // прозрачност по етап
    { const U = ctx.U, bn = i === 0 ? [0.16, 0.78] : [0.45, 1], lu = i === 4 ? [0.2, 0.9] : i === 3 || i === 0 ? [0.45, 1] : [0.86, 1];
      U.brain.uA0.value = bn[0]; U.brain.uA1.value = bn[1]; U.lung.uA0.value = lu[0]; U.lung.uA1.value = lu[1];
      const no = i === 0 ? 0.3 : 1; if (ctx.nM) { ctx.nM.opacity = no; ctx.nM.depthWrite = no > 0.9; } if (ctx.cM) { ctx.cM.opacity = i === 0 ? 0.45 : 1; ctx.cM.depthWrite = i !== 0; } }
    // активност на ядрата
    const Nn = ctx.nuc, A = Nn.act, insp = num(S.insp, 0) > 0 && !ap;
    if (insp && !ctx.inspL) ctx.pbcF = 1; if (!insp && ctx.inspL) ctx.prgF = 1; ctx.inspL = insp ? 1 : 0;
    ctx.pbcF = (ctx.pbcF || 0) * Math.exp(-dt * 2.2); ctx.prgF = (ctx.prgF || 0) * Math.exp(-dt * 3);
    A[0] = ap ? 0.04 : clamp(ramp / 1.2, 0, 1) * clamp(sensF, 0.15, 1);
    A[1] = ap ? 0.04 : clamp((0.18 + 0.82 * ctx.pbcF) * clamp(sensF, 0.15, 1), 0, 1);
    A[2] = clamp((num(S.VE, 6) - 8) / 40, 0, 1) * (insp ? 1 : 0.6);
    A[3] = clamp(num(S.pnx, 100) / 150, 0.1, 1) * (0.25 + 0.75 * ctx.prgF);
    A[4] = clamp(num(S.cen, 0) / 8, 0, 1);
    { let q = 0; const c = ctx.tc; NUCS.forEach((N, j) => { const a = A[j]; c.copy(ctx.cAD).lerp(ctx.cA, a); for (let s = 0; s < 2; s++) { for (let k = 0; k < N[5]; k++) Nn.im.setColorAt(q++, c); const gl = ctx.glows[N[0]][s]; gl.material.opacity = 0.03 + 0.5 * a; gl.scale.setScalar(gl.userData.size * (0.6 + 0.5 * a)); } });
      Nn.im.instanceColor.needsUpdate = true; }
    const d = cbDrive(S), ex = clamp(num(S.exr, 0) / 30, 0, 1);
    if (ctx.cbM) ctx.cbM.emissiveIntensity = 0.06 + 2.2 * d;
    ctx.glows.cb.forEach(gl => { gl.material.opacity = 0.03 + 0.55 * d; gl.scale.setScalar(gl.userData.size * (0.5 + 0.8 * d)); });
    ctx.glows.cortex.forEach(gl => { gl.material.opacity = 0.45 * ex; gl.scale.setScalar(gl.userData.size * (0.6 + 0.5 * ex)); });
    // честота на импулсите по пътищата
    if (ctx.nerv && ctx.phr) {
      const vag = num(S.vag, 0) > 0, hr = vag ? clamp((vol - 0.6) * 1.2, 0, 1) : num(S.hering, 0);   // при ваготомия рецепторите пак се дразнят, но сигналът спира в среза
      ctx.phr.forEach(o => { o.rate = ap ? 0 : 4.2 * ramp * clamp(sensF, 0.1, 1.2); });
      ctx.n9.forEach(o => { o.rate = 0.25 + 5 * d; });
      ctx.vag.forEach(v => { if (v.path) { v.path.rate = ap ? 0 : 1.1 * vol + 5 * hr; v.path.cutS = vag ? v.path.cutAt : 2; } else { v.brM.visible = !vag; } });
      ctx.cut.forEach(r => { r.visible = vag; });
      ctx.chemo.forEach(o => { o.rate = 0.25 + 0.45 * Math.max(0, num(S.cen, 0)); });
      ctx.cmd.forEach(o => { o.rate = clamp(0.22 * num(S.exr, 0), 0, 10) * (o.k || 1); });
    }
    const cam = ctx.G.cam, Fi = FOC[i], dl = Math.max(1, cam.position.distanceTo(ctx._e.set(Fi[0], Fi[1], Fi[2])));
    impUpd(ctx, dt, clamp(0.0042 * dl, 0.06, 0.8));
    if (ctx.bl) bloodUpd(ctx, S, dt, clamp(dl / 45, 0.6, 2.6));
    // етап 4: шията се отмества встрани от вложката (на телефон — нагоре и по-малка)
    { const f = spr(ctx.op.off, i === 3 ? 1 : 0, 4, dt), F = FOC[3], tg = ctx._e.set(F[0], F[1], F[2]), asp = cam.aspect || 1, Hl = 2 * dl * Math.tan(cam.fov * Math.PI / 360), Wl = Hl * asp, e = cam.matrixWorld.elements;
      let ox = 0, oy = 0, sc = 1; if (asp > 1.25) { ox = 0.2 * Wl; } else { oy = -0.19 * Hl; sc = 0.85; }
      const k = 1 + (sc - 1) * f; ctx.gM.scale.setScalar(k);
      ctx.gM.position.set((1 - k) * tg.x - (e[0] * ox + e[4] * oy) * f, (1 - k) * tg.y - (e[1] * ox + e[5] * oy) * f, (1 - k) * tg.z - (e[2] * ox + e[6] * oy) * f); ctx.gM.updateMatrixWorld(true); }
    insetUpd(ctx, S, dt, i === 3);
  }
  function bloodUpd(ctx, S, dt, k) {   // O₂ и CO₂ в каротидните артерии: брой ∝ PaO₂ и PaCO₂
    const B = ctx.bl, NB = B.NB, nO = Math.round(NB * clamp(num(S.PaO2, 96) / 130, 0.05, 1)), nC = Math.round(NB * 0.5 * clamp(num(S.PaCO2, 40) / 80, 0.05, 1)), P = ctx._a, t = ctx.tS;
    let a = 0, c = 0;
    for (let q = 0; q < NB; q++) { B.s[q] = (B.s[q] + dt * 0.06) % 1; const pa = ctx.blood[q & 1], u = B.s[q], r = 0.2 * B.r[2 * q + 1], th = B.r[2 * q] + t * 0.8;
      pathAt(pa, u, P); P.x += r * Math.cos(th); P.z += r * Math.sin(th); const e = k * sm(Math.min(u, 1 - u) * 12);
      if (q < nO) putMol(ctx, B.o2, a++, P, q, t, B.ax, Math.max(1e-3, e)); else if (q - nO < nC) putMol(ctx, B.co2, c++, P, q, t, B.ax, Math.max(1e-3, e)); }
    B.o2.count = a; B.co2.count = c; B.o2.instanceMatrix.needsUpdate = B.co2.instanceMatrix.needsUpdate = true;
  }
  function macroLab(ctx, S, i) {
    const W = p => ctx.gM.localToWorld(p), p = ctx._d, Lb = ctx.lab || {};
    const nl = (j, s, dx, dy, dz) => W(nucPos(ctx, j, s, p).add(ctx._c.set(dx, dy, dz || 0)));
    // етап 1: камерата гледа отстрани → дорзалните ядра получават етикет надясно (−z), вентралните — наляво (+z); така не се застъпват и не лягат върху кредитите
    if (i === 0) { const k = ctx.G.cv.clientWidth < 520 ? 1.22 : 1; label(ctx, TT(TX.prg), nl(3, 1, 1.6 * k, 0.5, -4.1 * k)); label(ctx, TT(TX.drg), nl(0, 1, 1.5 * k, -0.25, -3.9 * k)); label(ctx, TT(TX.pbc), nl(1, 1, -1.5 * k, 0.4, 3.9 * k)); label(ctx, TT(TX.vrg), nl(2, 1, -1.5 * k, -0.8, 3.9 * k)); return; }
    if (!ctx.nerv || !ctx.lab) return;
    if (i === 1) { label(ctx, TT(TX.c35), W(p.copy(Lb.c35))); if (Lb.phr1) label(ctx, TT(TX.phr), W(brCPU(ctx, p.copy(Lb.phr1).add(ctx._c.set(2, 0, 0))))); label(ctx, TT(TX.dia), W(brCPU(ctx, p.copy(Lb.dia)))); return; }
    if (i === 3) { if (Lb["cb1"]) label(ctx, TT(TX.cbody), W(p.copy(Lb["cb1"]).add(ctx._c.set(0.6, -0.3, 0)))); insetLab(ctx); return; }
    if (i === 4) { label(ctx, TT(TX.recp), W(brCPU(ctx, p.copy(Lb.recp)))); label(ctx, TT(num(S.vag, 0) > 0 ? TX.vagot : TX.vagus), W(p.copy(num(S.vag, 0) > 0 ? Lb.cut : Lb["vag1"]))); label(ctx, TT(TX.drg), nl(0, -1, -1.5, 0.3)); return; }
    if (i === 5) { if (Lb.cortex) label(ctx, TT(TX.cortex), W(p.copy(Lb.cortex).add(ctx._c.set(1.5, 1, 0)))); if (Lb.prop) label(ctx, TT(TX.prop), W(p.copy(Lb.prop).add(ctx._c.set(-9.5, 0.6, -6)))); label(ctx, TT(TX.stem), nl(0, 1, 2, 0)); return; }
    if (i === 6) { label(ctx, TT(TX.pbc), nl(1, 1, 1.8, 0)); if (Lb["cb1"]) label(ctx, TT(TX.cbody), W(p.copy(Lb["cb1"]).add(ctx._c.set(0.8, 0, 0)))); label(ctx, TT(TX.dia), W(brCPU(ctx, p.copy(Lb.dia)))); }
  }

  // ================= КАДЪР =================
  const MB = [null, sBBB];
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
    clearTimeout(ctx.preT); const nk = SCN[(i + 1) % SCN.length]; if (!ctx.sc[nk]) ctx.preT = setTimeout(() => { if (!ctx.dead) try { sceneOf(ctx, nk); } catch (e) { console.warn("respreg-3d prebuild", e); } }, 1800);
  }
  function cvOp(ctx, o) { if (ctx.cvO === o) return; ctx.cvO = o; ctx.G.cv.style.opacity = o >= 1 ? "" : o.toFixed(3); }
  function update(ctx, i, u, dt) {
    const S = ctx.S = ctx.get() || {}; dt = Math.min(0.05, Math.max(0, dt)); ctx.fr++; ctx.tS += dt;
    if (i !== ctx.si) { ctx.si = i; ctx.sw = { t0: now(), t1: 0 }; legend(ctx, i); }
    const sw = ctx.sw;
    if (sw) {
      const k = SCN[i], same = ctx.cur >= 0 && SCN[ctx.cur] === k;
      if (ctx.cur !== i && (same || ctx.cur < 0 || now() - sw.t0 >= 0.2)) { swapTo(ctx, i); sw.t1 = now() - (same ? 1 : 0); }
      if (ctx.cur !== i) cvOp(ctx, 1 - clamp((now() - sw.t0) / 0.2, 0, 1));
      else { const t2 = now() - sw.t1; cvOp(ctx, clamp(t2 / 0.45, 0, 1)); if (t2 > 0.45) ctx.sw = null; }
    }
    const pk = S.p && S.p.pre != null ? String(S.p.pre) : ""; if (pk !== ctx.preL) { if (ctx.preL != null && ctx.chip) ctx.chip.t = 6; ctx.preL = pk; }
    const k = ctx.cur >= 0 ? SCN[ctx.cur] : 0, cur = ctx.cur >= 0 ? ctx.sc[k] : null;
    { const ex = k === 0 ? (ctx.real ? 0.95 : 1.05) : (ctx.real ? 0.74 : 0.84); if (ctx.G.ren.toneMappingExposure !== ex) ctx.G.ren.toneMappingExposure = ex;
      if (k === 1 && !ctx.fog1) ctx.fog1 = new THREE.Fog(new THREE.Color(CB.fog), 60, 120); const fg = k === 1 ? ctx.fog1 : null; if (ctx.G.scene.fog !== fg) ctx.G.scene.fog = fg; }
    if (ctx.ins && k !== 0) { ctx.ins.g.visible = false; ctx.ins.f.x = 0; ctx.ins.f.v = 0; }
    if (cur) cur.upd(ctx, S, dt, ctx.tS, ctx.cur);
    if (ctx.credit) { const nar = ctx.G.cv.clientWidth < 520, key = k + "|" + nar + "|" + (window.PHYS_LANG || "");
      if (ctx.crK !== key) { ctx.crK = key; ctx.credit.style.display = k === 0 ? "" : "none"; ctx.credit.textContent = TT(nar ? TX.creditS : TX.credit); const cs = ctx.credit.style; cs.setProperty("max-width", nar ? "60%" : "40%", "important"); cs.setProperty("top", nar ? "48px" : "auto", "important"); cs.setProperty("bottom", nar ? "auto" : "58px", "important"); } }
    hudUpd(ctx, S, i); chipUpd(ctx, S, i, dt);
    ctx.labOut.length = 0; ctx.nl = 0; ctx.maxL = ctx.G.cv.clientWidth < 520 ? 4 : 6;
    if (cur && ctx.cur === i && (ctx.cvO == null || ctx.cvO > 0.6)) cur.lab(ctx, S, i);
  }
  function legend(ctx, i) {
    const el = ctx.G.cv.closest(".stage-card"), lg = el && el.querySelector(".legend"); if (!lg) return;
    lg.innerHTML = `<div style="flex-basis:100%;width:100%;margin-bottom:4px;font-size:14px;line-height:1.4;color:var(--ink)">${TT(MZD[i])}</div>` + LEGS[i].map(k => LR[k]).slice(0, 7).map(([c, l, sh]) => `<span>${sw(c, sh)}${TT(l)}</span>`).join("");
  }
  function stats(ctx, i) {
    const S = ctx.S, f0 = v => fx(num(v, 0), 0), f1 = v => fx(num(v, 0), 1), mm = " mmHg", Lm = " L/min";
    if (i === 0) return [[TT(TX.sRR), f0(S.RR) + " /min"], [TT(TX.sTi), f1(S.Ti) + " s"], [TT(TX.sSens), f0(S.sens) + " %"], [TT(TX.sDrive), f1(S.drive) + Lm]];
    if (i === 1) return [[TT(TX.sRR), f0(S.RR) + " /min"], [TT(TX.sVT), fx(num(S.VT, 0), 2) + " L"], [TT(TX.sVE), f1(S.VE) + Lm], [TT(TX.sTi), f1(S.Ti) + " s"]];
    if (i === 2) return [[TT(TX.sPaCO2), f0(S.PaCO2) + mm], [TT(TX.spH), fx(num(S.pH, 7.4), 2)], [TT(TX.sCen), f1(S.cen) + Lm], [TT(TX.sVE), f1(S.VE) + Lm]];
    if (i === 3) return [[TT(TX.sPaO2), f0(S.PaO2) + mm], [TT(TX.sHyp), f1(S.hyp) + Lm], [TT(TX.sAcid), f1(S.acid) + Lm], [TT(TX.sVE), f1(S.VE) + Lm]];
    if (i === 4) return [[TT(TX.sVT), fx(num(S.VT, 0), 2) + " L"], [TT(TX.sRR), f0(S.RR) + " /min"], [TT(TX.sHB), f0(100 * num(S.hering, 0)) + " %"], [TT(TX.sVag), TT(num(S.vag, 0) > 0 ? TX.off : TX.on)]];
    if (i === 5) return [[TT(TX.sVE), f1(S.VE) + Lm], [TT(TX.sExr), f1(S.exr) + Lm], [TT(TX.sPaCO2), f0(S.PaCO2) + mm], [TT(TX.sPaO2), f0(S.PaO2) + mm]];
    return [[TT(TX.sPaCO2), f0(S.PaCO2) + mm], [TT(TX.sPaO2), f0(S.PaO2) + mm], [TT(TX.sSens), f0(S.sens) + " %"], [TT(TX.sVA), f1(S.VA) + Lm]];
  }
  // ---------- HUD (долу вляво): ключовото за етапа; апнея и волевите действия ----------
  function buildHud(ctx) {
    const w = ctx.G.cv.parentNode, d = document.createElement("div");
    d.style.cssText = "position:absolute;left:10px;bottom:10px;z-index:2;pointer-events:none;font-size:12.5px;font-weight:600;background:color-mix(in srgb,var(--panel) 88%,transparent);border:1px solid var(--line);border-radius:10px;padding:6px 9px;max-width:min(340px,64%);font-variant-numeric:tabular-nums";
    d.innerHTML = `<div data-k="t"></div><div data-k="s" style="font-weight:500;color:var(--muted);margin-top:2px"></div>`;
    w.appendChild(d); ctx.hud = { d, t: d.querySelector("[data-k=t]"), s: d.querySelector("[data-k=s]"), key: "" };
  }
  function hudUpd(ctx, S, i) {
    const H = ctx.hud; if (!H || ctx.fr % 6) return;
    const nar = ctx.G.cv.clientWidth < 520, f0 = v => fx(num(v, 0), 0), f1 = v => fx(num(v, 0), 1), ap = apnoea(S); let a = "", b = "";
    const phase = ap ? TT(TX.apnea) : TT(num(S.insp, 0) > 0 ? TX.insp : TX.exp);
    if (i === 0) { a = f0(S.RR) + " /min · Ti " + f1(S.Ti) + " s · " + phase; b = TT(TX.hSens) + " " + f0(S.sens) + " % · pnx " + f0(S.pnx) + " %"; }
    else if (i === 1) { a = phase; b = "VT " + fx(num(S.VT, 0), 2) + " L · " + f0(S.RR) + " /min · VE " + f1(S.VE) + " L/min"; }
    else if (i === 2) { a = "PaCO₂ " + f0(S.PaCO2) + " mmHg · pH " + fx(num(S.pH, 7.4), 2); b = "CO₂ + H₂O → H⁺ + HCO₃⁻ · " + TT(TX.hCen) + " " + (num(S.cen, 0) >= 0 ? "+" : "") + f1(S.cen) + " L/min"; }
    else if (i === 3) { a = "PaO₂ " + f0(S.PaO2) + " mmHg · " + TT(TX.hHyp) + " +" + f1(S.hyp) + " L/min"; b = TT(TX.hAcid) + " " + f1(S.acid) + " L/min · PaCO₂ " + f0(S.PaCO2) + " mmHg"; }
    else if (i === 4) { a = "VT " + fx(num(S.VT, 0), 2) + " L · " + f0(S.RR) + " /min"; b = num(S.vag, 0) > 0 ? TT(TX.hVag) : TT(TX.hHB) + " " + f0(100 * num(S.hering, 0)) + " %"; }
    else if (i === 5) { a = "VE " + f1(S.VE) + " L/min · PaCO₂ " + f0(S.PaCO2) + " mmHg"; b = TT(TX.hEx) + " +" + f1(S.exr) + " L/min · PaO₂ " + f0(S.PaO2) + " mmHg"; }
    else { a = "PaCO₂ " + f0(S.PaCO2) + " · PaO₂ " + f0(S.PaO2) + " mmHg"; b = TT(TX.hSens) + " " + f0(S.sens) + " % · VA " + f1(S.VA) + " L/min"; }
    if (num(S.hv, 0) > 0) b = TT(TX.hvOn) + " · " + b; else if (num(S.bh, 0) > 0) b = TT(TX.bhOn) + " · " + b;
    if (ap && i !== 0 && i !== 1) a = TT(TX.apnea) + " · " + a;
    const k = a + "|" + b + "|" + nar; if (k !== H.key) { H.key = k; H.t.textContent = a; H.s.textContent = b; H.d.style.fontSize = nar ? "11.5px" : "12.5px"; H.d.style.bottom = nar ? "8px" : "10px"; }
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
    const key = (ctx.preL || "") + "|" + Math.round(num(S.PaCO2, 0)) + "|" + Math.round(num(S.PaO2, 0)) + "|" + (window.PHYS_LANG || "");
    if (key !== c.key) { c.key = key; c.d.textContent = TT(PN[ctx.preL] || PN[""]) + " · PaCO₂ " + fx(num(S.PaCO2, 0), 0) + " · PaO₂ " + fx(num(S.PaO2, 0), 0) + " mmHg"; }
  }
  function dispose(ctx) {
    if (!ctx || ctx.dead) return; ctx.dead = true; clearTimeout(ctx.preT);
    try {
      const G = ctx.G; if (!G) return;
      G.scene.traverse(o => { if (o.geometry) o.geometry.dispose(); if (o.material) (Array.isArray(o.material) ? o.material : [o.material]).forEach(m => { ["map", "normalMap", "roughnessMap", "metalnessMap", "aoMap"].forEach(k => { if (m[k]) m[k].dispose(); }); m.dispose(); }); });
      if (ctx.glowT) ctx.glowT.dispose();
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
      let sv = null; try { sv = stageViewer(par, mkCfg(H, id, hpx, (par.clientWidth || window.innerWidth) < 560), next); } catch (e) { console.error(e); }
      return () => { H.dead = true; dispose(H.ctx); if (sv && sv.card && sv.card.parentNode) sv.card.remove(); };
    },
    _ctx: null
  };
})();
