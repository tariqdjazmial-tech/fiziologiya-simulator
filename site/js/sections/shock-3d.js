/* ===== shock: 3D „Златният час“ — шок и кръвозагуба. САМО рендерира getState() (= {...s, ...derived, p}). =====
   Пациент ≈70 kg, ръст 1,75 m, по гръб на носилка; кървене от дясната бедрена артерия.
   Модели: тяло — базовият човек на MakeHuman (CC0), поза „по гръб“ (m/patient_supine.txt, 13 хил. върха, 0,59 MB);
   сърце — сърцето от ЕКГ (makeRealHeart, m/hglb3.txt, „Realistic Human Heart“, neshallads, CC BY 4.0) с материала от ЕКГ;
   мозък и бъбреци — ORG (Sketchfab, CC BY 4.0: pranktoy, thePersonS); черен дроб, далак, стомах, дванадесетопръстник и
   положението на бъбреците — BodyParts3D (© DBCLS, CC BY-SA 2.1 JP, m/bd_*.txt) с процедурен материал; съдовете, нервите,
   червата, надбъбреците и хипофизата — процедурни, по анатомични ориентири, измерени в мрежата на тялото.
   Рамка на тялото (cm): начало между тазобедрените стави, x — наляво от пациента, y — към главата, z — напред (вентрално).
   Светът: пациентът лежи по гръб, главата е вляво (−x), дясната му страна е към камерата (+z); чаршафът е y = 0.
   Мащаб: тялото, органите и съдовете — истински (диаметрите на малките съдове са леко увеличени); частиците кръв не са в мащаб.
   Капилярното легло (етап 5) е отделна сцена в µm (увеличено).
   Входни променливи (spec.json): HR, SV, CO, V, Vu, MAP, SBP, PP, RAP, MSFP, symE, par, Ren, Ang, Ald, ADH, UO, Hct, Pc, refill,
   Lac, pH, D, Ir, RR, Q_bleed, bled, Q_bld, Q_cry, gB, gC, f_br, f_cor, f_kid, f_spl, f_mus, f_skin, Q_*, pallor, flush, phase, dead, t, p.
   SEC3D.shock.mount(wrap, getState) → stop: заменя wrap с поетапен изглед (stageViewer) на същото място. */
(function () {
  "use strict";
  const ID = "shock";
  const EN = {}, L = (bg, en) => { EN[bg] = en; return bg; };
  const TT = s => (typeof window.T === "function" ? window.T(s) : s);
  const isEN = () => window.PHYS_LANG === "en";
  const fx = (x, d) => { const s = (isFinite(x) ? +x : 0).toFixed(d); return isEN() ? s : s.replace(".", ","); };
  const clamp = (x, a, b) => (x < a ? a : x > b ? b : x);
  const sm = x => (x <= 0 ? 0 : x >= 1 ? 1 : x * x * (3 - 2 * x));
  const num = (v, d) => (typeof v === "number" && isFinite(v) ? v : d);
  const LOW = () => (typeof LOWGPU !== "undefined" && !!LOWGPU) || (typeof navigator !== "undefined" && navigator.maxTouchPoints > 1);
  const isReal = () => !(typeof MK !== "undefined" && MK.real === false);
  const SP = x => ({ x, v: 0 });
  function spr(s, g, w, dt) { const y = s.x - g, c = s.v + w * y, e = Math.exp(-w * dt); s.x = g + (y + c * dt) * e; s.v = (s.v - w * c * dt) * e; return s.x; }
  const RNG = seed => { let s = seed >>> 0; return () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296); };
  const BODY_URL = "m/patient_supine.txt";

  // ---------- цветове (ZC / 3D_API.md; без зелено, жълто, златисто, кремаво) ----------
  const C = {
    art: "#a3222a", ven: "#4a3366", vbl: "#5a1a2c", rbc: "#9e1b22", bleed: "#6e0f16", pool: "#3a0709", bag: "#7a1414", cry: "#74c0fc",
    sym: "#e8590c", vag: "#4c6ef5", aff: "#74c0fc", ren: "#c2566b", ald: "#f76707", adh: "#1c7ed6", h2o: "#99e9f2", alb: "#9c36b5", lac: "#9c36b5",
    skin: "#c48a70", myo: "#a8464c", org: "#b0645c", gut: "#d39a92", mus: "#a24a55", endo: "#d4bfc4", nerve: "#c9b3ba",
    sheet: "#6f7b89", matt: "#2f343a", metal: "#adb5bd", plastic: "#dee2e6", gray: "#868e96"
  };
  const PH_C = ["#1c7ed6", "#f76707", "#e03131", "#9c36b5", "#495057"];

  // ---------- текстове ----------
  const TX = {
    title: L("Златният час: шок и кръвозагуба в 3D", "The golden hour: shock and haemorrhage in 3D"),
    intro: L("Пациент ≈70 kg лежи по гръб и кърви от дясната бедрена артерия. Тялото е полупрозрачно; сърцето, мозъкът, бъбреците, черният дроб и съдовете са в истински мащаб и място. Частиците в съдовете показват потока (не са в мащаб); капилярното легло е увеличено.",
      "A ≈70 kg patient lies supine, bleeding from the right femoral artery. The body is translucent; the heart, brain, kidneys, liver and vessels are at true scale and position. Particles in the vessels show flow (not to scale); the capillary bed is magnified."),
    introS: L("Опростен изглед: същите модели без отражения от среда и с матови материали.", "Simplified view: the same models without environment reflections and with matte materials."),
    load: L("Зареждане на модела…", "Loading the model…"),
    credit: L("3D: тяло MakeHuman (CC0); сърце — neshallads, мозък — pranktoy, бъбрек — thePersonS (CC BY 4.0); органи BodyParts3D © DBCLS (CC BY-SA 2.1 JP)",
      "3D: body MakeHuman (CC0); heart — neshallads, brain — pranktoy, kidney — thePersonS (CC BY 4.0); organs BodyParts3D © DBCLS (CC BY-SA 2.1 JP)"),
    heart: L("Сърце", "Heart"), brain: L("Мозък", "Brain"), kid: L("Бъбрек", "Kidney"), gut: L("Черва", "Gut"), liver: L("Черен дроб", "Liver"), skin: L("Кожа", "Skin"),
    wound: L("Рана", "Wound"), ivc: L("Долна празна вена", "Inferior vena cava"), fv: L("Бедрена вена", "Femoral vein"), fa: L("Бедрена артерия", "Femoral artery"),
    sinus: L("Каротиден синус", "Carotid sinus"), symc: L("Симпатикус", "Sympathetic chain"), vag: L("Вагус", "Vagus"), adr: L("Надбъбрек", "Adrenal"), pit: L("Хипофиза", "Pituitary"), ure: L("Уретер", "Ureter"),
    cap: L("Капиляр", "Capillary"), rbcL: L("Еритроцити", "Red cells"), isf: L("Тъканна течност", "Tissue fluid"), fib: L("Мускулно влакно", "Muscle fibre"),
    mus: L("Мускули", "Muscles"), chest: L("Гръден кош", "Chest"), bagB: L("Кръв", "Blood"), bagC: L("Кристалоид", "Crystalloid"), ivl: L("Венозен път", "IV line"),
    ph: [L("Норма", "Normal"), L("Компенсиран шок", "Compensated shock"), L("Прогресивен шок", "Progressive shock"), L("Необратим шок", "Irreversible shock"), L("Смърт", "Death")],
    debt: L("O₂ дълг", "O₂ debt"),
    // статистики
    sCO: L("Минутен обем (CO)", "Cardiac output (CO)"), sHR: L("Сърдечна честота", "Heart rate"), sSV: L("Ударен обем", "Stroke volume"), sV: L("Кръвен обем", "Blood volume"), sVu: L("Във вените (резервоар)", "In the veins (reservoir)"),
    sQb: L("Кървене", "Bleeding"), sBled: L("Изтекла кръв", "Blood lost"), sMSFP: L("Средно пълнещо налягане", "Mean filling pressure"),
    sMAP: L("Средно АН (MAP)", "Mean BP (MAP)"), sPP: L("Пулсово налягане", "Pulse pressure"), sSym: L("Симпатиков тонус", "Sympathetic tone"),
    sRen: L("Ренин / ангиотензин II", "Renin / angiotensin II"), sAld: L("Алдостерон", "Aldosterone"), sADH: L("ADH", "ADH"), sUO: L("Урина", "Urine"),
    sRef: L("Пълнене от тъканите", "Refill from tissues"), sPc: L("Капилярно налягане", "Capillary pressure"), sHct: L("Хематокрит", "Haematocrit"), sSc: L("Мащаб", "Scale"), scC: L("капиляр ⌀ 6 µm, влакно ⌀ 50 µm", "capillary ⌀ 6 µm, fibre ⌀ 50 µm"),
    sLac: L("Лактат", "Lactate"), sPH: L("pH", "pH"), sD: L("Кислороден дълг", "Oxygen debt"), sRR: L("Дишане", "Breathing"),
    sInf: L("Кръв / кристалоид", "Blood / crystalloid"), sGiv: L("Влято: кръв / кристалоид", "Given: blood / crystalloid"), sPhase: L("Фаза", "Phase")
  };
  // етапите — от spec.json (t, short, badge, d) + английски
  const SD = [
    ["Норма: 5 L кръв в движение", "Normal: 5 L of blood in motion", "Норма", "Normal", "1",
      "Сърцето изпомпва 5 L/min. ≈4 L от кръвта е в разтегливите вени (резервоар), само ≈1 L е под налягане. Мозъкът получава 14 % от дебита, бъбреците 22 %, червата 27 %.",
      "The heart pumps 5 L/min. About 4 L of the blood sits in the distensible veins (a reservoir); only ≈1 L is under pressure. The brain receives 14 % of cardiac output, the kidneys 22 %, the gut 27 %."],
    ["Кървене: обемът изтича", "Bleeding: the volume drains away", "Кървене", "Bleeding", "2",
      "От бедрената артерия изтичат 100 mL/min. Първо се празнят вените: средното пълнещо налягане и венозното връщане падат, сърцето се пълни по-малко и ударният обем намалява.",
      "100 mL/min pours out of the femoral artery. The veins empty first: mean filling pressure and venous return fall, the heart fills less and stroke volume drops."],
    ["Барорефлекс: за секунди", "Baroreflex: within seconds", "Барорефлекс", "Baroreflex", "3",
      "Каротидният синус се разтяга по-малко. Вагусът се изключва за 1–2 s, симпатикусът се включва за 5–20 s: честотата и силата на сърцето растат, кожата, червата и бъбреците се стягат, а мозъкът и сърцето се пазят.",
      "The carotid sinus is stretched less. Vagal tone is withdrawn within 1–2 s and the sympathetic system switches on within 5–20 s: heart rate and contractility rise, skin, gut and kidneys constrict, while the brain and heart are spared."],
    ["Хормони и бъбрек: минути", "Hormones and kidney: minutes", "Хормони", "Hormones", "4",
      "Бъбрекът отделя ренин → ангиотензин II стяга съдовете, надбъбрекът отделя алдостерон, хипофизата — ADH. Урината пада от 60 до под 15 mL/h: водата и солта се пазят.",
      "The kidney releases renin → angiotensin II constricts the vessels, the adrenal secretes aldosterone and the pituitary ADH. Urine output falls from 60 to below 15 mL/h: water and salt are conserved."],
    ["Течност от тъканите: часове", "Fluid from the tissues: hours", "Пълнене", "Refill", "5",
      "Артериолите се стягат и капилярното налягане пада от 17 на ≈9 mmHg. Онкотичното налягане всмуква тъканна течност без еритроцити: обемът се връща с ≈0,5 L, а хематокритът пада.",
      "The arterioles constrict and capillary pressure falls from 17 to ≈9 mmHg. Oncotic pressure draws in tissue fluid without red cells: volume recovers by ≈0.5 L while the haematocrit falls."],
    ["Кислороден дълг и лактат", "Oxygen debt and lactate", "O₂ дълг", "O₂ debt", "6",
      "Когато доставката на кислород падне под нуждата, тъканите минават на анаеробна гликолиза: натрупват лактат и киселина. Дишането се учестява. Над ≈7 L кислороден дълг шокът става необратим.",
      "When oxygen delivery falls below demand, the tissues switch to anaerobic glycolysis and accumulate lactate and acid. Breathing quickens. Beyond ≈7 L of oxygen debt the shock becomes irreversible."],
    ["Лечение: спиране и кръв", "Treatment: stop bleeding, give blood", "Лечение", "Treatment", "7",
      "Спиране на кървенето и кръв (еритроцити с плазма 1:1) връщат обема и кислородния капацитет. Кристалоидът разрежда кръвта и за час 75–90 % от него излиза в тъканите. Времето решава.",
      "Stopping the bleeding and giving blood (red cells with plasma 1:1) restore volume and oxygen-carrying capacity. Crystalloid dilutes the blood, and 75–90 % of it leaves for the tissues within an hour. Time decides."]
  ];
  const STG = SD.map(a => { L(a[0], a[1]); L(a[2], a[3]); L(a[5], a[6]); EN["#. " + a[0]] = "#. " + a[1]; EN[a[4] + ". " + a[0]] = a[4] + ". " + a[1]; EN[a[4] + ". " + a[2]] = a[4] + ". " + a[3]; EN["<span>" + a[4] + "</span>" + a[2]] = "<span>" + a[4] + "</span>" + a[3]; return { t: a[0], short: a[2], badge: a[4], d: a[5] }; });

  // ---------- легенда по етап (3–7 реда; само цветове, които са в сцената) ----------
  const LR = {
    art: [C.art, L("артерии и кръв в тях (поток ∝ CO)", "arteries and their blood (flow ∝ CO)")],
    ven: [C.ven, L("вени и венозна кръв (⌀ ∝ √V)", "veins and venous blood (⌀ ∝ √V)")],
    heart: [C.myo, L("сърце: ритъм HR, амплитуда ∝ SV", "heart: rate HR, amplitude ∝ SV"), "box"],
    org: [C.org, L("органи: яркост ∝ кръвоток", "organs: brightness ∝ blood flow"), "box"],
    skin: [C.skin, L("кожа: бледа (pallor) / зачервена (flush)", "skin: pale (pallor) / flushed (flush)"), "box"],
    bleed: [C.bleed, L("кръв от раната (∝ кървене)", "blood from the wound (∝ bleeding)")],
    sinus: [C.art, L("артерии; каротиден синус пулсира ∝ PP", "arteries; the carotid sinus pulses ∝ PP")],
    aff: [C.aff, L("импулси от синуса (∝ MAP)", "sinus nerve impulses (∝ MAP)")],
    sym: [C.sym, L("симпатикус (∝ symE)", "sympathetic (∝ symE)")],
    vag: [C.vag, L("вагус (∝ вагусов тонус)", "vagus (∝ vagal tone)")],
    ren: [C.ren, L("бъбрек: ренин", "kidney: renin"), "box"], ald: [C.ald, L("надбъбрек: алдостерон", "adrenal: aldosterone"), "box"],
    adh: [C.adh, L("хипофиза: ADH", "pituitary: ADH"), "box"], uri: [C.h2o, L("урина в уретерите (∝ UO)", "urine in the ureters (∝ UO)")],
    endo: [C.endo, L("капиляр: ендотел (⌀ ∝ Pc)", "capillary: endothelium (⌀ ∝ Pc)"), "box"], rbc: [C.rbc, L("еритроцити (брой ∝ Hct)", "red cells (number ∝ Hct)")],
    h2o: [C.h2o, L("тъканна течност (∝ refill)", "tissue fluid (∝ refill)")], alb: [C.alb, L("албумин: онкотично налягане", "albumin: oncotic pressure")],
    fib: [C.mus, L("мускулно влакно (саркомери)", "muscle fibre (sarcomeres)"), "box"],
    lac: [C.lac, L("лактат: виолетов тон ∝ Lac", "lactate: violet tint ∝ Lac")], musB: [C.mus, L("мускули на краката", "leg muscles"), "box"],
    gut: [C.gut, L("черва и черен дроб", "gut and liver"), "box"], chest: [C.skin, L("гръден кош: дишане с RR", "chest: breathing at RR"), "box"],
    bag: [C.bag, L("кръв: капки ∝ Q_bld", "blood: drops ∝ Q_bld")], cry: [C.cry, L("кристалоид: капки ∝ Q_cry", "crystalloid: drops ∝ Q_cry")]
  };
  const LEGS = [["art", "ven", "heart", "org", "skin"], ["bleed", "art", "ven", "heart", "org"], ["sinus", "aff", "sym", "vag", "ven", "skin"], ["ren", "ald", "adh", "uri", "art", "ven"],
    ["endo", "rbc", "h2o", "alb", "fib"], ["lac", "musB", "gut", "chest", "art", "ven"], ["bag", "cry", "ven", "art", "heart"]];
  Object.keys(LR).forEach(k => { const [c, bg, sh] = LR[k], i = `<i class="${sh || "dot"}" style="background:${c}"></i>`; EN[i + bg] = i + EN[bg]; });
  const legRows = i => LEGS[i].map(k => LR[k]);

  // ---------- MOCK: само докато моделът липсва (spec.json → mock: клас III, 20-а min) + бавна вариация ----------
  const MOCKV = { t: 20, MAP: 81, SBP: 94, DBP: 74, PP: 20, HR: 132, SV: 21, CO: 2.75, RAP: -1.7, MSFP: 4.5, V: 3632, Vu: 3200, Hct: 0.41, UO: 0.18, RR: 29, symE: 1.9, pH: 7.38, Pc: 10, Lac: 1.7, D: 250, Ir: 0,
    Ren: 4, Ang: 3.5, Ald: 2.5, ADH: 7.6, bled: 1750, gC: 0, gB: 0, dead: 0, Q_br: 700, Q_cor: 242, Q_kid: 465, Q_spl: 442, Q_mus: 409, Q_skin: 67, Q_oth: 422,
    f_br: 1, f_cor: 1.21, f_kid: 0.42, f_spl: 0.33, f_mus: 0.55, f_skin: 0.22, f_oth: 0.7, Q_bleed: 0, Q_cry: 0, Q_bld: 0, refill: 4, deficit: 27, phase: 1, pallor: 0.8, flush: 0, par: 0.1 };
  const FIXED = { t: 1, dead: 1, phase: 1, Q_bleed: 1, Q_cry: 1, Q_bld: 1, gB: 1, gC: 1, bled: 1, Ir: 1 };
  function MOCK() {
    const t = performance.now() / 1000, o = {}; let k = 0;
    for (const n in MOCKV) { const v = MOCKV[n]; o[n] = FIXED[n] ? v : v * (1 + 0.03 * Math.sin(t * 0.35 + k * 1.7)); k++; }
    o.t = 20 + (t % 60) / 6; o.p = { loss: 1750, cry: 0, bld: 0, contr: 100, tpr: 100, symt: 100, leak: 0, pre: "norm" };
    return o;
  }
  function defGet() {
    try {
      const S = window.__S && window.__S[ID], M = window.__M && window.__M[ID];
      if (S && S.s && M && M.derived) return Object.assign({}, S.s, M.derived(S.s, S.p), { p: S.p });
    } catch (e) { /* пада на MOCK */ }
    return MOCK();
  }

  // ================= АНАТОМИЯ (рамка на тялото, cm) =================
  // ориентири, измерени в мрежата на тялото (MakeHuman, поза по гръб): стави и повърхности
  // тазобедрени стави ±11,4/0/0; колене ±16,2/−43,1/−3,6; лакти L 29,2/30,9/−8,7, R −24/28,8/−9,3; китки L 40,5/10,5/−10,7, R −29/6/−11,6;
  // C7 ≈ y 55,8; теме 81,8; гръб при y 40: z −6,1; корем при y 12–20: z ≈ 13,7; бедро (y −12): ос −12,7/−1, кожа z −9…+9.
  // Органите от BodyParts3D: x' = (x+0,08)·5,0; y' = (y+2,8)·4,74+11; z' = (z−1,24)·3,89+5,5 (аортната бифуркация → L4, дъгата → T3; торсът е по-плитък)
  const BDM = [5.0, 4.74, 3.89, 0.4, 24.272, 0.676];   // sx, sy, sz, tx, ty, tz:  p' = s·p + t
  const AVB = [0.9, 39.4, 5.8];                          // център на аортната клапа (ориентир за сърцето от ЕКГ)
  const mir = a => a.map(p => [-p[0], p[1], p[2]]);
  // артерии: [точки], [r начало, r край] (cm; малките съдове леко удебелени, за да се виждат), опции
  const AO = [[-1.3, 48.0, 3.2], [0.4, 47.9, 2.2], [1.7, 46.8, 1.2], [2.1, 44, 0.8], [1.8, 40, 0.7], [1.6, 36, 1.1], [1.6, 32, 2.1], [1.2, 27.5, 3.6], [1.0, 22.5, 4.6], [0.9, 17, 5.5], [0.6, 11.5, 5.6]];
  const BCT = [[-1.4, 48.2, 3.3], [-1.6, 49.4, 3.7], [-1.7, 50.6, 3.9]];
  const RCCA = [[-1.7, 50.6, 3.9], [-2.1, 54, 3.2], [-2.3, 57, 2.8], [-2.4, 59.5, 2.6]];
  const LCCA = [[0.2, 48.2, 2.5], [1.3, 50.4, 3.0], [1.9, 52, 3.3], [2.3, 55, 3.0], [2.4, 59.5, 2.6]];
  const RICA = [[-2.4, 59.5, 2.6], [-2.75, 61.2, 1.7], [-2.9, 63.8, 0.9], [-2.6, 66.8, 1.2], [-1.9, 69.5, 2.6]], LICA = mir(RICA);
  const RECA = [[-2.4, 59.5, 2.6], [-2.6, 61.3, 3.8], [-3.1, 63.5, 4.8], [-3.9, 65.8, 6.0]], LECA = mir(RECA);
  const RSCA = [[-1.7, 50.6, 3.9], [-4.5, 51.6, 3.4], [-8.5, 51.2, 2.8], [-12.5, 49.8, 2.0], [-17, 47.2, 0.6], [-19.6, 40.5, -2.8], [-21.6, 35, -5.8], [-23.4, 29, -7.6], [-25.6, 21, -8.6], [-27.4, 13, -9.4], [-28.8, 6.5, -9.8]];
  const LSCA = [[1.4, 47.6, 1.5], [3.6, 50.0, 2.3], [5.6, 51.0, 2.7], [8.5, 51.2, 2.8], [12.5, 49.8, 2.0], [17, 47.2, 0.6], [21.5, 40.5, -2.6], [25.5, 35, -5.6], [28.6, 30.4, -7.2], [32.5, 23, -8.2], [36.5, 16, -9.2], [40.2, 10.5, -9.4]];
  const CEL = [[1.2, 27.5, 3.6], [0.8, 27.7, 6.2], [-1.5, 27.4, 7.0], [-4.5, 27.6, 7.2], [-7, 28.5, 6.5]];
  const SPLA = [[0.8, 27.7, 6.2], [3.5, 27.4, 5.6], [6.5, 27.2, 4.0], [9.2, 27.0, 2.6]];
  const SMA = [[1.1, 25.6, 4.4], [0.7, 24.6, 7.3], [0.0, 21, 8.8], [-1.5, 16, 9.2], [-3, 11.5, 8.4]];
  const RREN = [[1.0, 22.5, 4.6], [-1.6, 22.0, 4.0], [-3.6, 20.4, 2.8]], LREN = [[1.2, 22.8, 4.5], [3.0, 22.6, 3.6], [3.9, 21.6, 2.9]];
  const RCIA = [[0.6, 11.5, 5.6], [-2.2, 10, 5.6], [-4.8, 8.0, 5.4]], LCIA = [[0.6, 11.5, 5.6], [3.2, 10, 5.6], [5.4, 8.0, 5.4]];
  const RFA = [[-4.8, 8.0, 5.4], [-7.0, 5.6, 5.8], [-8.8, 2.2, 7.0], [-9.6, -4, 7.2], [-10.6, -12, 5.6], [-12.0, -22, 3.2], [-13.6, -32, 0.3], [-15.0, -40, -3.0], [-15.8, -46, -5.0], [-15.9, -56, -5.2], [-15.8, -68, -5.5], [-15.6, -78, -5.0]];
  const LFA = mir(RFA).map((p, k) => (k === 0 ? [5.4, 8.0, 5.4] : p));
  // вени (посоката е към сърцето)
  const IVC = [[-1.4, 11.2, 5.0], [-1.9, 16, 5.0], [-2.2, 22, 4.7], [-2.4, 27, 4.6], [-2.2, 31, 4.8], [-1.9, 34.2, 5.2]];
  const RCIV = [[-5.6, 8.2, 4.6], [-3.5, 9.6, 4.8], [-1.4, 11.2, 5.0]], LCIV = [[5.6, 8.2, 4.6], [3.0, 9.4, 4.2], [0.4, 10.4, 4.4], [-1.4, 11.2, 5.0]];
  const RFV = [[-15.4, -78, -5.6], [-15.6, -68, -6.0], [-15.6, -56, -5.8], [-15.2, -46, -5.6], [-13.8, -40, -3.6], [-12.3, -32, -0.4], [-10.7, -22, 2.5], [-9.3, -12, 4.9], [-8.3, -4, 6.4], [-7.6, 2.2, 6.3], [-6.2, 5.6, 5.2], [-5.6, 8.2, 4.6]];
  const LFV = mir(RFV);
  const RRV = [[-3.6, 19.8, 2.4], [-2.8, 20.8, 4.0], [-2.2, 21.6, 4.7]], LRV = [[3.8, 21.0, 2.6], [2.2, 22.1, 6.2], [0, 22.1, 6.4], [-2.2, 21.8, 4.7]];
  const HEPV = [[-6.5, 30, 6.0], [-4.0, 31, 5.4], [-2.3, 31.6, 4.9]];
  const SMV = [[-3.6, 11.5, 8.0], [-2.2, 16, 8.8], [-1.2, 21, 8.4], [-1.0, 24.4, 7.2]];
  const SPLV = [[9.0, 26.6, 2.4], [6.0, 26.2, 4.5], [2.5, 25.4, 6.2], [-1.0, 24.4, 7.2]];
  const PORT = [[-1.0, 24.4, 7.2], [-2.8, 25.6, 6.8], [-5.2, 27.0, 6.4]];
  const SVC = [[-2.1, 47.3, 5.4], [-2.3, 44.5, 5.4], [-2.2, 41.6, 5.3]];
  const RBCV = [[-5.2, 50.2, 3.9], [-3.6, 49.2, 4.3], [-2.1, 47.3, 5.4]], LBCV = [[5.2, 50.4, 4.0], [2.5, 49.6, 5.3], [-0.2, 48.6, 5.9], [-2.1, 47.3, 5.4]];
  const RIJV = [[-4.2, 67, 0.4], [-3.8, 64, 1.1], [-3.5, 59.5, 2.0], [-3.6, 54.5, 2.6], [-4.0, 51.2, 3.4], [-5.2, 50.2, 3.9]];
  const LIJV = mir(RIJV);
  const RARMV = [[-28.8, 7, -9.0], [-27.8, 14, -7.8], [-26.0, 21, -6.4], [-24.0, 28, -5.0], [-21.8, 35, -2.2], [-19.5, 41, 0.2], [-17.5, 46.5, 2.0], [-13, 49.6, 3.2], [-8.5, 50.6, 3.6], [-5.2, 50.2, 3.9]];
  const IVS = [34.5, 20, -6.9];   // място на венозния път (горната повърхност на лявата предмишница)
  const LARMV = [[40.0, 11, -8.4], [37, 16, -7.6], IVS, [31.5, 25, -6.0], [28.8, 30, -4.9], [25.5, 35, -2.4], [21.5, 41, 0.2], [18, 46.5, 2.0], [13, 49.6, 3.2], [8.5, 50.6, 3.6], [5.2, 50.4, 4.0]];
  // нерви
  const CH = s => [[s * 2.6, 56, 0.8], [s * 3.0, 50, 0.4], [s * 3.2, 44, 0.0], [s * 3.2, 38, 0.0], [s * 3.1, 32, 0.4], [s * 3.0, 26, 1.0], [s * 2.9, 20, 1.6], [s * 2.8, 14, 2.0]];
  const CARDN = s => [[s * 3.0, 50, 0.4], [s * 1.8, 46, 2.8], [s * 0.3, 42.5, 4.6]];
  const SPLN = s => [[s * 3.1, 36, 0.3], [s * 2.0, 30.5, 2.6], [0.6, 27.6, 5.2]];
  const LUMN = s => [[s * 2.8, 14, 2.0], [s * 3.8, 10, 4.6], [s * 6.4, 6.6, 5.6], [s * 8.6, 2.6, 6.6]];
  const HERING = [[-2.75, 61.0, 1.9], [-2.0, 63.5, 0.6], [-1.0, 66.0, -0.6], [-0.3, 67.3, -0.8]];
  const VAGR = [[-0.6, 67.3, -0.6], [-2.2, 65.5, 0.6], [-2.95, 60, 2.0], [-2.95, 54, 2.6], [-2.5, 49, 3.0], [-1.0, 43.0, 4.6]];
  const URER = [[-3.4, 19.0, 2.2], [-3.2, 15, 2.6], [-3.6, 10, 3.2], [-4.2, 6, 4.0], [-3.6, 2.8, 4.8], [-1.6, 2.2, 5.4]], URE_L = [[3.6, 20.4, 2.4], [3.3, 15, 2.6], [3.6, 10, 3.2], [4.2, 6, 4.0], [3.6, 2.8, 4.8], [1.6, 2.2, 5.4]];
  const BLAD = [0, 2.8, 6.2];
  const ADR = [[-4.5, 25.4, 1.6], [4.3, 25.6, 2.0]], PIT = [0, 70.3, 4.2], BRAIN_C = [0, 74.6, 3.5];
  const COLON = [[-8.8, 8.5, 6.2], [-9.6, 14, 5.2], [-9.4, 20, 5.0], [-8.2, 24, 7.0], [-4, 22, 10.6], [0, 19.5, 11.4], [4.5, 22, 10.8], [8.8, 26, 5.4], [9.8, 20, 4.2], [9.6, 13, 4.6], [8.2, 8, 5.6], [4.5, 6.0, 7.6], [1.5, 5.5, 5.6], [0.4, 3.6, 3.0]];
  // пътища на частиците: сегменти + тегло (дял от кръвотока, mL/min)
  const cat = (...a) => { const o = []; a.forEach(s => s.forEach(p => { const l = o[o.length - 1]; if (!l || Math.hypot(l[0] - p[0], l[1] - p[1], l[2] - p[2]) > 0.3) o.push(p); })); return o; };
  const aoTo = k => AO.slice(0, k + 1);
  const arm = S => 0.12 * num(S.Q_mus, 750) + 0.18 * num(S.Q_skin, 300) + 0.1 * num(S.Q_oth, 600);
  const leg = S => 0.38 * num(S.Q_mus, 750) + 0.32 * num(S.Q_skin, 300) + 0.15 * num(S.Q_oth, 600);
  const face = S => 0.06 * num(S.Q_skin, 300) + 0.04 * num(S.Q_oth, 600);
  const PA = [
    { p: () => cat(BCT, RCCA, RICA), w: S => 0.5 * num(S.Q_br, 700), r: [0.55, 0.26] }, { p: () => cat([AO[0]], LCCA, LICA), w: S => 0.5 * num(S.Q_br, 700), r: [0.45, 0.26] },
    { p: () => cat(BCT, RCCA, RECA), w: face, r: [0.5, 0.17] }, { p: () => cat([AO[0]], LCCA, LECA), w: face, r: [0.45, 0.17] },
    { p: () => cat(BCT, RSCA), w: arm, r: [0.5, 0.2] }, { p: () => cat(AO.slice(0, 2), LSCA), w: arm, r: [0.5, 0.2] },
    { p: () => cat(aoTo(7), CEL), w: S => 0.3 * num(S.Q_spl, 1350), r: [1.2, 0.25] }, { p: () => cat(aoTo(7), SPLA), w: S => 0.15 * num(S.Q_spl, 1350), r: [1.2, 0.25] },
    { p: () => cat(aoTo(7), SMA), w: S => 0.55 * num(S.Q_spl, 1350), r: [1.2, 0.25] },
    { p: () => cat(aoTo(8), RREN), w: S => 0.5 * num(S.Q_kid, 1100), r: [1.1, 0.3] }, { p: () => cat(aoTo(8), LREN), w: S => 0.5 * num(S.Q_kid, 1100), r: [1.1, 0.3] },
    { p: () => cat(AO, RCIA, RFA), w: leg, r: [1.1, 0.22] }, { p: () => cat(AO, LCIA, LFA), w: leg, r: [1.1, 0.22] }
  ];
  const PV = [
    { p: () => cat(RFV, RCIV, IVC), w: leg, r: [0.3, 1.1] }, { p: () => cat(LFV, LCIV, IVC), w: leg, r: [0.3, 1.1] },
    { p: () => cat(RRV, IVC.slice(3)), w: S => 0.5 * num(S.Q_kid, 1100), r: [0.42, 1.1] }, { p: () => cat(LRV, IVC.slice(3)), w: S => 0.5 * num(S.Q_kid, 1100), r: [0.42, 1.1] },
    { p: () => cat(SMV, PORT, HEPV, IVC.slice(4)), w: S => 0.85 * num(S.Q_spl, 1350), r: [0.45, 1.1] }, { p: () => cat(SPLV, PORT, HEPV, IVC.slice(4)), w: S => 0.15 * num(S.Q_spl, 1350), r: [0.4, 1.1] },
    { p: () => cat(RIJV, RBCV, SVC), w: S => 0.5 * num(S.Q_br, 700) + face(S), r: [0.5, 0.85] }, { p: () => cat(LIJV, LBCV, SVC), w: S => 0.5 * num(S.Q_br, 700) + face(S), r: [0.5, 0.85] },
    { p: () => cat(RARMV, RBCV, SVC), w: arm, r: [0.25, 0.85] }, { p: () => cat(LARMV, LBCV, SVC), w: arm, r: [0.25, 0.85] },
    { p: () => cat(LARMV.slice(2), LBCV, SVC), w: () => 0, r: [0.3, 0.85], iv: 1 }
  ];

  // ---------- геометрия ----------
  const NOISE = `float e3h(vec3 p){p=fract(p*.3183099+.1);p*=17.;return fract(p.x*p.y*p.z*(p.x+p.y+p.z));}
float e3n(vec3 x){vec3 i=floor(x),f=fract(x);f=f*f*(3.-2.*f);return mix(mix(mix(e3h(i),e3h(i+vec3(1,0,0)),f.x),mix(e3h(i+vec3(0,1,0)),e3h(i+vec3(1,1,0)),f.x),f.y),mix(mix(e3h(i+vec3(0,0,1)),e3h(i+vec3(1,0,1)),f.x),mix(e3h(i+vec3(0,1,1)),e3h(i+vec3(1,1,1)),f.x),f.y),f.z);}
float e3f(vec3 p){float a=.5,s=0.;for(int i=0;i<4;i++){s+=a*e3n(p);p*=2.07;a*=.5;}return s;}`;
  const OUTF = "gl_FragColor = vec4( outgoingLight, diffuseColor.a );";   // r128: няма output_fragment
  function rbox(T, w, h, d, r, sx, sy, sz) {   // кутия със заоблени ръбове (нормалите — от закръглението)
    const g = new T.BoxGeometry(w, h, d, sx || 10, sy || 4, sz || 8), p = g.attributes.position, n = g.attributes.normal, v = new T.Vector3(), c = new T.Vector3();
    const hw = w / 2 - r, hh = h / 2 - r, hd = d / 2 - r;
    for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i); c.set(clamp(v.x, -hw, hw), clamp(v.y, -hh, hh), clamp(v.z, -hd, hd)); v.sub(c); if (v.lengthSq() > 1e-10) { v.normalize(); n.setXYZ(i, v.x, v.y, v.z); v.multiplyScalar(r); } v.add(c); p.setXYZ(i, v.x, v.y, v.z); }
    return g;
  }
  // тръба по точки с радиус rf(u, s) → в акумулатор (позиции, нормали, център на пръстена, aw = [разстояние от сърцето, тегло])
  function tubeAcc(T, A, pts, rf, o) {
    o = o || {}; const crv = new T.CatmullRomCurve3(pts.map(p => new T.Vector3(p[0], p[1], p[2])), false, "centripetal"), Lc = crv.getLength();
    const n = Math.max(6, Math.ceil(Lc / (o.step || 1.2))), rad = o.rad || 10, fr = crv.computeFrenetFrames(n, false), base = A.pos.length / 3, c = new T.Vector3();
    for (let i = 0; i <= n; i++) {
      const u = i / n; crv.getPointAt(u, c); const N = fr.normals[i], B = fr.binormals[i], r = rf(u, u * Lc);
      for (let j = 0; j <= rad; j++) {
        const th = j / rad * Math.PI * 2, cs = Math.cos(th), sn = Math.sin(th), nx = cs * N.x + sn * B.x, ny = cs * N.y + sn * B.y, nz = cs * N.z + sn * B.z;
        A.pos.push(c.x + r * nx, c.y + r * ny, c.z + r * nz); A.nrm.push(nx, ny, nz); A.ctr.push(c.x, c.y, c.z); A.aw.push((o.d0 || 0) + u * Lc, o.wf ? o.wf(u) : 0);
      }
    }
    for (let i = 0; i < n; i++) for (let j = 0; j < rad; j++) { const a = base + i * (rad + 1) + j, b = a + rad + 1; A.idx.push(a, b, a + 1, b, b + 1, a + 1); }
    return Lc;
  }
  const newAcc = () => ({ pos: [], nrm: [], ctr: [], aw: [], idx: [] });
  function accGeo(T, A) {
    const g = new T.BufferGeometry(); g.setAttribute("position", new T.Float32BufferAttribute(A.pos, 3)); g.setAttribute("normal", new T.Float32BufferAttribute(A.nrm, 3));
    g.setAttribute("ctr", new T.Float32BufferAttribute(A.ctr, 3)); g.setAttribute("aw", new T.Float32BufferAttribute(A.aw, 2)); g.setIndex(A.pos.length / 3 > 65535 ? new T.Uint32BufferAttribute(A.idx, 1) : new T.Uint16BufferAttribute(A.idx, 1));
    g.computeBoundingSphere(); return g;
  }
  // път за частиците: равномерно разпределени точки по гладка крива
  function mkPath(T, pts, r) {
    const c = new T.CatmullRomCurve3(pts.map(p => new T.Vector3(p[0], p[1], p[2])), false, "centripetal"), Lc = c.getLength(), N = Math.max(8, Math.round(Lc / 0.8));
    const sp = c.getSpacedPoints(N), P = new Float32Array((N + 1) * 3); sp.forEach((v, i) => { P[3 * i] = v.x; P[3 * i + 1] = v.y; P[3 * i + 2] = v.z; });
    return { P, N, L: Lc, r0: r ? r[0] : 0.3, r1: r ? r[1] : 0.3 };
  }
  function pathAt(pa, s, out) { const u = clamp(s / pa.L, 0, 1) * pa.N, i = Math.min(pa.N - 1, Math.floor(u)), f = u - i, P = pa.P, k = 3 * i; return out.set(P[k] + (P[k + 3] - P[k]) * f, P[k + 1] + (P[k + 4] - P[k + 1]) * f, P[k + 2] + (P[k + 5] - P[k + 2]) * f); }
  // главни оси (PCA) на облак точки — за вписване на бъбрека
  function pca(P) {
    const n = P.length / 3, c = [0, 0, 0]; for (let i = 0; i < n; i++) { c[0] += P[3 * i]; c[1] += P[3 * i + 1]; c[2] += P[3 * i + 2]; } c[0] /= n; c[1] /= n; c[2] /= n;
    const A = [[0, 0, 0], [0, 0, 0], [0, 0, 0]];
    for (let i = 0; i < n; i++) { const d = [P[3 * i] - c[0], P[3 * i + 1] - c[1], P[3 * i + 2] - c[2]]; for (let a = 0; a < 3; a++) for (let b = 0; b < 3; b++) A[a][b] += d[a] * d[b] / n; }
    const V = [[1, 0, 0], [0, 1, 0], [0, 0, 1]];
    for (let sw = 0; sw < 30; sw++) for (let p = 0; p < 2; p++) for (let q = p + 1; q < 3; q++) {   // Якоби
      if (Math.abs(A[p][q]) < 1e-12) continue; const th = 0.5 * Math.atan2(2 * A[p][q], A[q][q] - A[p][p]), cs = Math.cos(th), sn = Math.sin(th);
      for (let k = 0; k < 3; k++) { const a = A[k][p], b = A[k][q]; A[k][p] = cs * a - sn * b; A[k][q] = sn * a + cs * b; }
      for (let k = 0; k < 3; k++) { const a = A[p][k], b = A[q][k]; A[p][k] = cs * a - sn * b; A[q][k] = sn * a + cs * b; }
      for (let k = 0; k < 3; k++) { const a = V[k][p], b = V[k][q]; V[k][p] = cs * a - sn * b; V[k][q] = sn * a + cs * b; }
    }
    const ax = [0, 1, 2].map(k => ({ e: A[k][k], v: [V[0][k], V[1][k], V[2][k]] })).sort((a, b) => b.e - a.e).map(o => o.v);
    const ext = ax.map(v => { let lo = 1e9, hi = -1e9, sum = 0; for (let i = 0; i < n; i++) { const t = (P[3 * i] - c[0]) * v[0] + (P[3 * i + 1] - c[1]) * v[1] + (P[3 * i + 2] - c[2]) * v[2]; lo = Math.min(lo, t); hi = Math.max(hi, t); sum += t; } return { lo, hi, mean: sum / n }; });
    return { c, ax, ext };
  }

  // ---------- материали ----------
  const lin = (T, h) => LIN(T, h);
  const v3l = (T, rgb) => new T.Vector3(Math.pow(rgb[0], 2.2), Math.pow(rgb[1], 2.2), Math.pow(rgb[2], 2.2));
  // тъкан: процедурен шум + релеф; uPerf (кръвоток) → яркост; uLac → виолетов слой; uGlow → бледо светене (хормон)
  function tisMat(ctx, a, b, o) {
    o = o || {}; const T = ctx.T, REAL = ctx.real;
    const m = new T.MeshPhysicalMaterial({ color: 0xffffff, roughness: o.ro || 0.5, metalness: 0, clearcoat: REAL && !ctx.low ? (o.cc != null ? o.cc : 0.55) : 0, clearcoatRoughness: 0.26, envMapIntensity: REAL ? 0.85 : 0.25, side: o.side || T.FrontSide, transparent: !!o.tr, depthWrite: !o.tr });
    const U = m.userData.U = { uA: { value: v3l(T, a) }, uB: { value: v3l(T, b) }, uPerf: { value: 1 }, uLac: { value: 0 }, uOp: { value: o.op != null ? o.op : 1 }, uGlow: { value: new T.Color(0, 0, 0) }, uSc: { value: o.sc || 0.5 }, uVio: { value: lin(T, C.lac) } };
    const FIB = o.fib ? 1 : 0, STR = o.str ? 1 : 0;
    m.onBeforeCompile = sh => {
      Object.assign(sh.uniforms, U);
      sh.vertexShader = sh.vertexShader.replace("#include <common>", "#include <common>\nvarying vec3 vOP;").replace("#include <begin_vertex>", "#include <begin_vertex>\nvOP=position;");
      sh.fragmentShader = sh.fragmentShader.replace("#include <common>", "#include <common>\nuniform vec3 uA,uB,uVio;uniform vec3 uGlow;uniform float uPerf,uLac,uOp,uSc;varying vec3 vOP;\n" + NOISE)
        .replace("#include <color_fragment>", `#include <color_fragment>
{vec3 q=vOP*uSc;${FIB ? "q=vec3(q.x*2.6,q.y*0.22,q.z*2.6);" : ""}float n=e3f(q),n2=e3n(q*3.3);
 vec3 c=mix(uA,uB,smoothstep(.3,.78,n));c*=.9+.2*n2;${STR ? "float sp=vOP.x*2.513+2.2*e3n(vec3(vOP.y*.07,vOP.z*.07,1.7))+.6*e3n(vec3(vOP.y*.4,vOP.z*.4,3.1));c*=.86+.14*smoothstep(-.4,.6,sin(sp));c*=.93+.07*smoothstep(.9,1.,sin(sp+1.3));c*=.9+.1*e3n(vec3(vOP.x*.04,vOP.y*.9,vOP.z*.9));" : ""}
 float pf=clamp(uPerf,0.,1.25),lu=dot(c,vec3(.299,.587,.114));
 c=mix(vec3(lu)*vec3(.62,.64,.8)*.6,c,smoothstep(0.,1.,pf))*(.82+.18*min(pf,1.25));
 c=mix(c,uVio*(.22+1.25*lu),uLac*.62);
 diffuseColor.rgb*=c;diffuseColor.a*=uOp;}`)
        .replace("#include <normal_fragment_maps>", `#include <normal_fragment_maps>
{vec3 q=vOP*uSc*2.;float c0=e3n(q),dx=e3n(q+vec3(.35,0.,0.))-c0,dy=e3n(q+vec3(0.,.35,0.))-c0;normal=normalize(normal-vec3(dx,dy,0.)*${(o.bump || 0.35).toFixed(2)});}`)
        .replace("#include <emissivemap_fragment>", "#include <emissivemap_fragment>\ntotalEmissiveRadiance+=uGlow;");
    };
    m.customProgramCacheKey = () => "shkTis" + FIB + STR + (REAL ? 1 : 0) + (ctx.low ? 1 : 0) + (o.bump || 0.35);
    return m;
  }
  // съд: радиално мащабиране около оста (uS — вени ∝ √V; пулсова вълна по артериите; синусът ∝ PP), прозрачна стена с ръб по Френел
  function vesMat(ctx, hex, U, o) {
    o = o || {}; const T = ctx.T, REAL = ctx.real;
    const m = new T.MeshPhysicalMaterial({ color: lin(T, hex), roughness: 0.34, metalness: 0, clearcoat: REAL && !ctx.low ? 0.7 : 0, clearcoatRoughness: 0.2, envMapIntensity: REAL ? 0.9 : 0.25, transparent: true, depthWrite: false, side: T.FrontSide });
    m.onBeforeCompile = sh => {
      Object.assign(sh.uniforms, U);
      sh.vertexShader = sh.vertexShader.replace("#include <common>", "#include <common>\nattribute vec3 ctr;attribute vec2 aw;uniform float uS,uAmp,uPh,uTb,uPul,uJ;varying vec3 vVP;")
        .replace("#include <begin_vertex>", "#include <begin_vertex>\n{float lp=fract(uPh-aw.x/(600.*max(uTb,.25)));float pw=exp(-pow((lp-.12)/.09,2.));float s=uS*(1.+uAmp*pw+aw.y*(uPul*pw+uJ));transformed=ctr+(transformed-ctr)*s;vVP=position;}");
      sh.fragmentShader = sh.fragmentShader.replace("#include <common>", "#include <common>\nuniform float uOp;varying vec3 vVP;\n" + NOISE)
        .replace("#include <color_fragment>", "#include <color_fragment>\ndiffuseColor.rgb*=.84+.3*e3n(vVP*1.3);")
        .replace(OUTF, "{float fr=1.-abs(dot(normalize(normal),normalize(vViewPosition)));diffuseColor.a=clamp(uOp+(1.-uOp)*.85*pow(fr,1.5),0.,1.)*step(.01,uOp);}\n" + OUTF);
    };
    m.customProgramCacheKey = () => "shkVes" + (REAL ? 1 : 0) + (ctx.low ? 1 : 0);
    return m;
  }
  // кожа: истинска мрежа, прозрачност по Френел (без неонов контур), бледност/зачервяване, рана, шорти, дишане
  function skinMat(ctx, T) {
    const REAL = ctx.real, low = ctx.low;
    const m = REAL ? new T.MeshPhysicalMaterial({ vertexColors: true, roughness: 0.58, clearcoat: low ? 0 : 0.12, clearcoatRoughness: 0.5, envMapIntensity: 0.45, sheen: low ? null : new T.Color(0x3a2620), transparent: true, depthWrite: true })
      : new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.85, envMapIntensity: 0.2, transparent: true, depthWrite: true });
    const U = ctx.skinU = { uOp: { value: 0.3 }, uPal: { value: 0 }, uFl: { value: 0 }, uDead: { value: 0 }, uBr: { value: 0 }, uWp: { value: new T.Vector3(-9.5, -12, 8.6) }, uWb: { value: 0 }, uWo: { value: 0 },
      uOut: { value: 0.9 }, uC1: { value: new T.Vector3(0, 30, 4) }, uR1: { value: new T.Vector3(17, 26, 40) }, uC2: { value: new T.Vector3(0, 73, 3) }, uR2: { value: new T.Vector3(11, 12, 30) } };
    m.onBeforeCompile = sh => {
      Object.assign(sh.uniforms, U);
      sh.vertexShader = sh.vertexShader.replace("#include <common>", "#include <common>\nuniform float uBr;varying vec3 vOP;")
        .replace("#include <begin_vertex>", `#include <begin_vertex>
{vec3 p=position;float wc=smoothstep(20.,27.,p.y)*(1.-smoothstep(47.,53.,p.y))*(1.-smoothstep(12.,18.,abs(p.x)))*smoothstep(-4.,4.,p.z);
 float wa=smoothstep(4.,9.,p.y)*(1.-smoothstep(20.,26.,p.y))*(1.-smoothstep(9.,15.,abs(p.x)))*smoothstep(0.,6.,p.z);
 transformed+=objectNormal*uBr*(wc+.6*wa);vOP=position;}`);
      let f = sh.fragmentShader.replace("#include <common>", "#include <common>\nuniform float uOp,uPal,uFl,uDead,uWb,uWo,uOut;uniform vec3 uWp,uC1,uR1,uC2,uR2;varying vec3 vOP;\n" + NOISE);
      f = f.replace("#include <color_fragment>", `#include <color_fragment>
float shM=0.,wC=0.,wS=0.;
{bool sk=vColor.r>.25&&vColor.g>.12;vec3 c=diffuseColor.rgb;
 if(sk){float m=e3f(vOP*.22),h=e3f(vOP*.09+3.);c*=1.+.10*(m-.5);c=mix(c,c*vec3(1.07,.9,.88),smoothstep(.45,.8,h)*.5);
  float lu=dot(c,vec3(.299,.587,.114));
  c=mix(c,vec3(lu)*vec3(.98,.95,.98),uPal*.6);                                   /* бледа, сивкава (α1-вазоконстрикция) */
  c=mix(c,c*vec3(1.16,.6,.6),uFl*.85);                                                  /* зачервена, топла (вазодилатация) */
  c=mix(c,vec3(lu)*vec3(.8,.83,.95),uDead*.65);}
 /* шорти: гладка граница по позицията */
 float yl=-10.+.27*abs(vOP.x);shM=smoothstep(yl-.4,yl+.4,vOP.y)*(1.-smoothstep(8.1,8.9,vOP.y))*(1.-smoothstep(19.5,20.5,abs(vOP.x)));
 c=mix(c,vec3(.022,.026,.034)*(.85+.3*e3n(vOP*2.5)),shM);
 /* рана на дясното бедро: разкъсване по оста на бедрото + кървава следа ∝ изтеклата кръв */
 vec3 d=(vOP-uWp)*vec3(1.,.42,1.);float dd=length(d);wC=(1.-smoothstep(.55,1.15,dd))*uWo;wS=(1.-smoothstep(1.,5.5,length((vOP-uWp-vec3(0.,0.,-2.5))*vec3(1.,.5,.6))))*uWb*(.6+.4*e3n(vOP*1.7));
 c=mix(c,vec3(.16,.012,.016),clamp(wS,0.,1.));c=mix(c,vec3(.07,.0,.004),wC);
 diffuseColor.rgb=c;}`)
        .replace("#include <roughnessmap_fragment>", "#include <roughnessmap_fragment>\nroughnessFactor=clamp(roughnessFactor*(.8+.45*e3n(vOP*.6))-.35*max(wC,wS),.15,.9);");
      if (REAL && !low) f = f.replace("#include <normal_fragment_maps>", `#include <normal_fragment_maps>
{vec3 p=vOP*4.2;float c=e3n(p),dx=e3n(p+vec3(.5,0.,0.))-c,dy=e3n(p+vec3(0.,.5,0.))-c;normal=normalize(normal-vec3(dx,dy,0.)*.08);}`);
      f = f.replace(OUTF, "{float fr=1.-abs(dot(normalize(normal),normalize(vViewPosition)));float wn=max(1.-smoothstep(.72,1.08,length((vOP-uC1)/uR1)),1.-smoothstep(.72,1.08,length((vOP-uC2)/uR2)));float a=mix(uOut,clamp(uOp+(1.-uOp)*.5*pow(fr,2.2),0.,1.),wn);a=max(a,mix(.96,min(.85,uOp*2.4),wn)*shM);a=max(a,max(wC*.95,min(wS,1.)*.85));diffuseColor.a=a*step(.01,uOp);}\n" + OUTF);
      sh.fragmentShader = f;
    };
    m.customProgramCacheKey = () => "shkSkin" + (REAL ? 1 : 0) + (low ? 1 : 0);
    return m;
  }
  const glowMat = T => new T.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.95, blending: T.AdditiveBlending, depthWrite: false, toneMapped: false });

  // ---------- частици: InstancedMesh + пътища (без заемане на памет в кадъра) ----------
  function mkSys(ctx, geo, mat, N, parent, ro) {
    const T = ctx.T, m = new T.InstancedMesh(geo, mat, N); m.instanceMatrix.setUsage(T.DynamicDrawUsage);
    m.instanceColor = new T.InstancedBufferAttribute(new Float32Array(N * 3).fill(1), 3); m.instanceColor.setUsage(T.DynamicDrawUsage);
    m.count = 0; m.frustumCulled = false; if (ro != null) m.renderOrder = ro; parent.add(m);
    const S = { m, N, n: 0, pi: new Int16Array(N), s: new Float32Array(N), v: new Float32Array(N), o: new Float32Array(N * 3), q: new Uint8Array(N), k: new Uint8Array(N), acc: 0 };
    const R = RNG(N * 7 + 3); for (let i = 0; i < N; i++) { let x, y, z, l; do { x = R() * 2 - 1; y = R() * 2 - 1; z = R() * 2 - 1; l = x * x + y * y + z * z; } while (l > 1 || l < 0.05); S.o[3 * i] = x; S.o[3 * i + 1] = y; S.o[3 * i + 2] = z; S.q[i] = Math.floor(R() * 16); }
    ctx.sys.push(S); return S;
  }
  function spawn(S, pi, v, k) { if (S.n >= S.N) return; const i = S.n++; S.pi[i] = pi; S.s[i] = 0; S.v[i] = v; S.k[i] = k || 0; }
  function kill(S, i) { const j = --S.n; if (i === j) return; S.pi[i] = S.pi[j]; S.s[i] = S.s[j]; S.v[i] = S.v[j]; S.k[i] = S.k[j]; const a = S.o, q = S.q; for (let c = 0; c < 3; c++) { const t = a[3 * i + c]; a[3 * i + c] = a[3 * j + c]; a[3 * j + c] = t; } const t = q[i]; q[i] = q[j]; q[j] = t; }
  // движение по пътищата и запис на матриците; rs — мащаб на радиалното отместване (вени ∝ √V); cols — цвят по вид
  function stepSys(ctx, S, paths, dt, sz, rs, cols) {
    const p = ctx._a, M = ctx._m, Q = ctx.QS, sc = ctx._s; sc.set(sz, sz, sz);
    for (let i = S.n - 1; i >= 0; i--) { S.s[i] += S.v[i] * dt; if (S.s[i] >= paths[S.pi[i]].L) kill(S, i); }
    for (let i = 0; i < S.n; i++) {
      const pa = paths[S.pi[i]], u = S.s[i] / pa.L, r = (pa.r0 + (pa.r1 - pa.r0) * u) * 0.55 * rs;
      pathAt(pa, S.s[i], p); p.x += S.o[3 * i] * r; p.y += S.o[3 * i + 1] * r; p.z += S.o[3 * i + 2] * r;
      M.compose(p, Q[S.q[i]], sc); S.m.setMatrixAt(i, M); const c = cols[S.k[i]]; S.m.instanceColor.setXYZ(i, c.r, c.g, c.b);
    }
    S.m.count = S.n; S.m.instanceMatrix.needsUpdate = true; S.m.instanceColor.needsUpdate = true;
  }
  function rbcGeo(T, r) {   // двойновдлъбнат диск (Evans–Fung), ос y
    const pts = []; for (let i = 0; i <= 10; i++) { const u = i / 10, x = u * r, h = r * 0.42 * (0.35 + 1.3 * u * u - 1.1 * u * u * u * u) * Math.sqrt(Math.max(0, 1 - u * u)) + 0.004 * r; pts.push(new T.Vector2(x, h)); }
    for (let i = 10; i >= 0; i--) pts.push(new T.Vector2(pts[i].x, -pts[i].y)); return new T.LatheGeometry(pts, 14);
  }

  // ---------- cfg за stageViewer ----------
  const W = (x, y, z) => [-y - 5, z + 12.8, -x];   // рамка на тялото → свят (пациентът по гръб)
  const MPOS = [20, 15, 13];                      // микросцената (етап 5): на мястото на дясното бедро
  const FOC = [[-22, 16, 0, 152, 0.45, 0.88], [-4, 18, 6, 84, 0.55, 0.85], [-60, 16, 0, 60, 0.45, 0.78], [-50, 15, 0, 96, 0.4, 0.75], [MPOS[0], MPOS[1], MPOS[2], 92, 0.42, 1.2], [-15, 16, 0, 114, 0.5, 0.85], [-50, 66, -45, 200, 3.6, 1.15]];
  // телефон (портрет): тялото се гледа откъм краката, по диагонал на кадъра, за да влезе цялото
  const FOCP = [[-6, 16, 2, 205, 1.18, 0.9], [-4, 15, 6, 140, 1.02, 0.85], [-60, 16, 0, 72, 0.6, 0.75], [-50, 15, 0, 118, 0.75, 0.68], [MPOS[0], MPOS[1], MPOS[2], 80, 0.32, 1.22], [-6, 15, 2, 190, 1.18, 0.86], [-50, 66, -45, 222, 3.6, 1.15]];
  // „прозорци“ в кожата по етап (рамка на тялото, cm): център и полуоси; извън тях кожата е почти плътна
  const WIN = [
    [[0, 30, 4], [17, 26, 40], [0, 73, 3], [11, 12, 30]],      // 1 норма: торс + глава
    [[-8, -8, 4], [14, 26, 40], [0, 32, 4], [15, 22, 40]],     // 2 кървене: дясно бедро + торс
    [[0, 52, 3], [14, 22, 40], [0, 73, 3], [11, 12, 30]],      // 3 барорефлекс: шия, гръден кош, глава
    [[0, 24, 4], [16, 18, 40], [0, 73, 3], [11, 12, 30]],      // 4 хормони: корем + глава (хипофиза)
    [[0, 30, 4], [17, 26, 40], [0, 73, 3], [11, 12, 30]],      // 5 микросцена (тялото е скрито)
    [[0, 28, 4], [17, 24, 40], [0, -22, 0], [26, 26, 40]],     // 6 O₂ дълг: торс + бедрата (мускули)
    [[33, 22, -7], [9, 14, 30], [0, 34, 4], [16, 22, 40]]      // 7 лечение: лявата предмишница (венозен път) + торс
  ];
  function mkCfg(H, id, h) {
    const ph = typeof matchMedia === "function" && matchMedia("(max-width:700px)").matches;
    return {
      id, title: TX.title, intro: isReal() ? TX.intro : TX.introS, h: h || 460, dur: 7,
      cam: (f => ({ r: f[3], th: f[4], phi: f[5], target: [f[0], f[1], f[2]], min: 10, max: 420, fov: 38 }))((ph ? FOCP : FOC)[0]),
      foc: ph ? FOCP : FOC,
      legend: legRows(0), stages: STG,
      build(G, T, ctx) { build(G, T, ctx, H); },
      update(ctx, i, u, dt, tAbs) { if (!ctx.dead && !H.dead) update(ctx, i, u, dt, tAbs); },
      labels(ctx) { return ctx.dead || !ctx.labOut ? [] : ctx.labOut; },
      stats(ctx, i) { return ctx.dead || !ctx.S ? [] : stats(ctx, i); }
    };
  }

  // ================= ИЗГРАЖДАНЕ =================
  function build(G, T, ctx, H) {
    H.ctx = ctx; ctx.H = H; ctx.G = G; ctx.T = T; if (window.SEC3D && SEC3D[ID]) SEC3D[ID]._ctx = ctx;
    ctx.get = () => (typeof window.__SHOCK_QA === "function" ? window.__SHOCK_QA() : H.get ? H.get() : defGet());
    (window.__cleanups = window.__cleanups || []).push(() => dispose(ctx));
    if (typeof MK !== "undefined") { try { MK.usedView = typeof curView !== "undefined" ? curView : location.hash; } catch (e) { /* без превключвател */ } }
    const low = ctx.low = LOW(), REAL = ctx.real = isReal(), sc = G.scene;
    if (low && G.ren && G.ren.setPixelRatio) { const ph = Math.min(screen.width, screen.height) < 600; G.ren.setPixelRatio(Math.min(window.devicePixelRatio || 1, ph ? 1.25 : 1.5)); }
    G.ren.toneMappingExposure = 1.05; G.cam.near = 0.5; G.cam.far = 1500; G.cam.updateProjectionMatrix();
    const V = (x, y, z) => new T.Vector3(x, y, z);
    ctx.col = {}; for (const k in C) ctx.col[k] = lin(T, C[k]);
    Object.assign(ctx, { _a: V(0, 0, 0), _b: V(0, 0, 0), _c: V(0, 0, 0), _d: V(0, 0, 0), _s: V(1, 1, 1), _m: new T.Matrix4(), _q: new T.Quaternion(), _e: new T.Euler(), tc: new T.Color() });
    ctx.QS = []; { const R = RNG(11); for (let k = 0; k < 16; k++) ctx.QS.push(new T.Quaternion().setFromEuler(new T.Euler(R() * 6.28, R() * 6.28, R() * 6.28))); }
    ctx.R01 = RNG(1234); ctx.si = -1; ctx.ph = 0; ctx.bph = 0; ctx.e = 0; ctx.fr = 0; ctx.sys = []; ctx.ok = { body: false, heart: false };
    ctx.labP = []; for (let k = 0; k < 8; k++) ctx.labP.push(["", V(0, 0, 0)]); ctx.labOut = [];
    ctx.skinU0 = { uOp: { value: 0 }, uPal: { value: 0 }, uFl: { value: 0 }, uDead: { value: 0 }, uBr: { value: 0 }, uWo: { value: 0 }, uWb: { value: 0 } };
    ctx.op = { skin: SP(0.3), gut: SP(1), nerve: SP(0), iv: SP(0), micro: SP(0) };
    // групи: свят (носилка, система, локва), тяло (по гръб), микросцена
    const gW = ctx.gW = new T.Group(), gB = ctx.gB = new T.Group(), gM = ctx.gM = new T.Group(); sc.add(gW, gB, gM);
    gB.quaternion.setFromRotationMatrix(new T.Matrix4().makeBasis(V(0, 0, -1), V(-1, 0, 0), V(0, 1, 0))); gB.position.set(-5, 12.8, 0); gB.updateMatrixWorld(true);
    ctx.wv = (p, out) => out.set(p[0], p[1], p[2]).applyMatrix4(gB.matrixWorld);   // точка от тялото → свят
    // ---- носилка: дюшек, чаршаф, възглавница, подложка за ръката ----
    const fab = (hex, o) => new T.MeshPhysicalMaterial(Object.assign({ color: lin(T, hex), roughness: 0.9, metalness: 0, envMapIntensity: REAL ? 0.5 : 0.2, sheen: REAL && !low ? new T.Color(0x222428) : null }, o));
    const mt = new T.Mesh(rbox(T, 200, 12, 72, 4, 16, 3, 8), fab(C.matt)); mt.position.set(2, -6.6, 0); gW.add(mt);
    const sheet = new T.Mesh(rbox(T, 196, 1.0, 74, 0.5, 16, 1, 8), fab(C.sheet, { roughness: 0.95 })); sheet.position.set(2, -0.5, 0); gW.add(sheet);
    { // мека контактна сянка на тялото върху чаршафа (размита елипса, без shadow map)
      const cv = document.createElement("canvas"); cv.width = 256; cv.height = 64; const g2 = cv.getContext("2d"), gr = g2.createRadialGradient(128, 32, 2, 128, 32, 128);
      gr.addColorStop(0, "rgba(10,8,10,.55)"); gr.addColorStop(0.55, "rgba(10,8,10,.32)"); gr.addColorStop(1, "rgba(10,8,10,0)"); g2.setTransform(1, 0, 0, 0.25, 0, 24); g2.fillStyle = gr; g2.fillRect(0, -96, 256, 256);
      const tx = new T.CanvasTexture(cv); const sh = new T.Mesh(new T.PlaneGeometry(200, 64), new T.MeshBasicMaterial({ map: tx, transparent: true, depthWrite: false, toneMapped: false }));
      sh.rotation.x = -Math.PI / 2; sh.position.set(-2, 0.05, 0); sh.renderOrder = 0.5; gW.add(sh); }
    const pil = new T.Mesh(rbox(T, 34, 7.5, 50, 3.4, 8, 4, 8), fab(C.sheet, { roughness: 0.95 })); pil.position.set(-80, 3.0, 0); gW.add(pil);
    const ab = new T.Mesh(rbox(T, 62, 4, 20, 1.8, 10, 2, 4), fab(C.matt)); ab.position.set(-28, -2.6, -44); gW.add(ab);
    const abS = new T.Mesh(rbox(T, 60, 0.8, 19, 0.4, 10, 1, 4), fab(C.sheet, { roughness: 0.95 })); abS.position.set(-28, -0.3, -44); gW.add(abS);
    // ---- съдове: една мрежа за артериите, една за вените (радиален мащаб в шейдъра) ----
    const rad = low ? 8 : 12, stp = low ? 1.6 : 1.1;
    ctx.UA = { uS: { value: 1 }, uAmp: { value: 0.04 }, uPh: { value: 0 }, uTb: { value: 0.83 }, uPul: { value: 0.2 }, uJ: { value: 0 }, uOp: { value: 0.32 } };
    ctx.UV = { uS: { value: 1 }, uAmp: { value: 0 }, uPh: { value: 0 }, uTb: { value: 1 }, uPul: { value: 0 }, uJ: { value: 0 }, uOp: { value: 0.3 } };
    const lr = (a, b) => u => a + (b - a) * u;
    const A = newAcc(), VA = newAcc();
    const aoL = tubeAcc(T, A, AO, lr(1.25, 0.95), { step: stp, rad });
    const ta = (pts, r0, r1, d0, wf) => tubeAcc(T, A, pts, lr(r0, r1), { step: stp, rad: Math.max(6, rad - 2), d0, wf });
    ta(BCT, 0.65, 0.6, 4); ta(RCCA, 0.42, 0.4, 7); ta(LCCA, 0.42, 0.4, 4);
    const bulb = u => (u < 0.24 ? Math.sin(Math.PI * u / 0.24) : 0);   // каротиден синус: разширението в началото на ВСА
    [RICA, LICA].forEach(p => tubeAcc(T, A, p, u => 0.3 - 0.04 * u + 0.17 * bulb(u), { step: 0.5, rad, d0: 18, wf: bulb }));
    ta(RECA, 0.24, 0.17, 18); ta(LECA, 0.24, 0.17, 18); ta(RSCA, 0.5, 0.2, 8); ta(LSCA, 0.5, 0.2, 6);
    ta(CEL, 0.38, 0.25, 22); ta(SPLA, 0.3, 0.25, 24); ta(SMA, 0.4, 0.25, 24); ta(RREN, 0.32, 0.3, 27); ta(LREN, 0.32, 0.3, 27);
    ta(RCIA, 0.55, 0.5, aoL); ta(LCIA, 0.55, 0.5, aoL); ta(RFA, 0.48, 0.22, aoL + 6); ta(LFA, 0.48, 0.22, aoL + 6);
    const tv = (pts, r0, r1, wf) => tubeAcc(T, VA, pts, lr(r0, r1), { step: stp, rad: Math.max(6, rad - 2), wf });
    tubeAcc(T, VA, IVC, lr(1.05, 1.15), { step: stp, rad });
    tv(RCIV, 0.65, 0.7); tv(LCIV, 0.65, 0.7); tv(RFV, 0.3, 0.6); tv(LFV, 0.3, 0.6); tv(RRV, 0.45, 0.45); tv(LRV, 0.45, 0.45);
    tv(HEPV, 0.55, 0.6); tv(SMV, 0.45, 0.55); tv(SPLV, 0.4, 0.5); tv(PORT, 0.6, 0.62); tv(SVC, 0.85, 0.9); tv(RBCV, 0.6, 0.65); tv(LBCV, 0.55, 0.62);
    tv(RIJV, 0.45, 0.6, () => 1); tv(LIJV, 0.45, 0.6, () => 1); tv(RARMV, 0.22, 0.5); tv(LARMV, 0.22, 0.5);
    const art = ctx.artM = new T.Mesh(accGeo(T, A), vesMat(ctx, C.art, ctx.UA)); art.renderOrder = 2; gB.add(art);
    const ven = ctx.venM = new T.Mesh(accGeo(T, VA), vesMat(ctx, C.ven, ctx.UV)); ven.renderOrder = 2; gB.add(ven);
    // ---- частици: кръв в артериите и вените, раната, уретерите, нервните импулси ----
    ctx.pA = PA.map(o => mkPath(T, o.p(), o.r)); ctx.pV = PV.map(o => mkPath(T, o.p(), o.r));
    ctx.pW = mkPath(T, cat(AO, RCIA, RFA.slice(0, 5)), [1.1, 0.4]); ctx.pWa = [ctx.pW];   // към раната (краят се уточнява, щом тялото се зареди)
    const dMat = () => new T.MeshPhysicalMaterial({ color: 0xffffff, roughness: 0.45, metalness: 0, clearcoat: REAL && !low ? 0.3 : 0, clearcoatRoughness: 0.4, envMapIntensity: REAL ? 0.6 : 0.2 });
    const rg = rbcGeo(T, 0.28);
    ctx.sA = mkSys(ctx, rg, dMat(), low ? 260 : 420, gB, 0); ctx.sV = mkSys(ctx, rg, dMat(), low ? 230 : 380, gB, 0); ctx.sWd = mkSys(ctx, rg, dMat(), 24, gB, 0);
    ctx.wA = new Float32Array(PA.length); ctx.wV = new Float32Array(PV.length);
    ctx.cA = [ctx.col.rbc]; ctx.cV = [ctx.col.vbl, lin(T, C.bag), ctx.col.cry];
    // ---- нерви: симпатиков ствол + сърдечни, спланхнични и лумбални клонове; синусов нерв; вагус ----
    const nMat = hx => { const m = new T.MeshPhysicalMaterial({ color: lin(T, C.nerve), roughness: 0.5, metalness: 0, emissive: lin(T, hx), emissiveIntensity: 0, envMapIntensity: REAL ? 0.7 : 0.2, transparent: true, depthWrite: false }); return m; };
    const NS = newAcc(), NV = newAcc(), NA = newAcc(), tn = (Acc, p, r) => tubeAcc(T, Acc, p, () => r, { step: 1.0, rad: 6 });
    [1, -1].forEach(s => { tn(NS, CH(s), 0.13); tn(NS, CARDN(s), 0.08); tn(NS, SPLN(s), 0.09); tn(NS, LUMN(s), 0.08); });
    tn(NV, VAGR, 0.11); tn(NV, mir(VAGR), 0.11); tn(NA, HERING, 0.08); tn(NA, mir(HERING), 0.08);
    ctx.nM = [[NS, C.sym], [NV, C.vag], [NA, C.aff]].map(([Acc, hx]) => { const m = new T.Mesh(accGeo(T, Acc), nMat(hx)); m.renderOrder = 2.2; gB.add(m); return m; });
    { const gg = new T.SphereGeometry(0.34, 10, 8), gm = new T.InstancedMesh(gg, ctx.nM[0].material, 26); let n = 0; const M = new T.Matrix4();
      [1, -1].forEach(s => { const pa = mkPath(T, CH(s)); for (let d = 1.5; d < pa.L && n < 26; d += 3.4) { pathAt(pa, d, ctx._a); M.makeScale(1, 1.5, 1).setPosition(ctx._a); gm.setMatrixAt(n++, M); } });
      gm.count = n; gm.renderOrder = 2.2; gB.add(gm); ctx.ganglia = gm; }
    ctx.pN = [mkPath(T, CARDN(1)), mkPath(T, CARDN(-1)), mkPath(T, CH(1)), mkPath(T, SPLN(1)), mkPath(T, SPLN(-1)), mkPath(T, LUMN(1)), mkPath(T, LUMN(-1)), mkPath(T, CH(-1)),
      mkPath(T, HERING), mkPath(T, mir(HERING)), mkPath(T, VAGR), mkPath(T, mir(VAGR))];
    ctx.sN = mkSys(ctx, new T.SphereGeometry(0.28, 8, 6), glowMat(T), 90, gB, 2.3);
    ctx.cN = [lin(T, C.sym), lin(T, C.aff), lin(T, C.vag)];
    // ---- надбъбреци, хипофиза, уретери, пикочен мехур ----
    const adrG = new T.IcosahedronGeometry(1, 3); { const p = adrG.attributes.position; for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i); const k = 1 - 0.55 * Math.max(0, y); p.setXYZ(i, x * 1.6 * k, y * 1.9 + 0.3 * x * x, z * 0.55 * (0.8 + 0.2 * k)); } adrG.computeVertexNormals(); }
    ctx.adr = ADR.map((p, k) => { const m = new T.Mesh(adrG, tisMat(ctx, [0.62, 0.32, 0.24], [0.72, 0.42, 0.3], { sc: 1.2, bump: 0.25 })); m.position.set(p[0], p[1], p[2]); m.rotation.set(0.2, 0, k ? -0.35 : 0.35); gB.add(m); return m; });
    const pitG = new T.SphereGeometry(0.62, 18, 12); pitG.scale(1.25, 0.8, 1.0);
    ctx.pit = new T.Mesh(pitG, tisMat(ctx, [0.72, 0.45, 0.45], [0.8, 0.55, 0.52], { sc: 2, bump: 0.2 })); ctx.pit.position.set(PIT[0], PIT[1], PIT[2]); gB.add(ctx.pit);
    { const st = new T.Mesh(new T.CylinderGeometry(0.12, 0.2, 1.4, 8), ctx.pit.material); st.position.set(PIT[0], PIT[1] + 0.9, PIT[2] - 0.2); st.rotation.x = 0.3; gB.add(st); }
    const UA = newAcc(); tubeAcc(T, UA, URER, () => 0.22, { step: 1.2, rad: 7 }); tubeAcc(T, UA, URE_L, () => 0.22, { step: 1.2, rad: 7 });
    ctx.ureM = new T.Mesh(accGeo(T, UA), tisMat(ctx, [0.78, 0.6, 0.6], [0.84, 0.68, 0.66], { sc: 1, tr: true, op: 0.55, bump: 0.1 })); ctx.ureM.renderOrder = 1.8; gB.add(ctx.ureM);
    const bl = new T.Mesh(new T.SphereGeometry(2.8, 24, 16), tisMat(ctx, [0.78, 0.56, 0.56], [0.86, 0.66, 0.64], { sc: 0.8, tr: true, op: 0.5, bump: 0.2 })); bl.scale.set(1.15, 0.8, 0.9); bl.position.set(BLAD[0], BLAD[1], BLAD[2]); bl.renderOrder = 1.8; gB.add(bl);
    ctx.pU = [mkPath(T, URER, [0.1, 0.1]), mkPath(T, URE_L, [0.1, 0.1])]; ctx.cU = [ctx.col.h2o];
    ctx.sU = mkSys(ctx, new T.SphereGeometry(0.26, 10, 8), new T.MeshPhysicalMaterial({ color: ctx.col.h2o, roughness: 0.15, clearcoat: REAL && !low ? 1 : 0, envMapIntensity: REAL ? 1 : 0.3 }), 30, gB, 0);
    // ---- черва: тънко черво (опаковане чрез случайно блуждаене с отблъскване) + дебело черво с хаустри ----
    ctx.gut = [];
    { const R = RNG(5), P = [[2.5, 18.5, 7.5]]; let d = [-1, -0.2, 0.3]; const box = [[-7.5, 7.5], [6.5, 18.5], [6.8, 11.2]];
      const nSeg = low ? 150 : 210;
      for (let k = 0; k < nSeg; k++) {
        const p = P[P.length - 1], f = [(R() - 0.5) * 1.5, (R() - 0.5) * 1.5, (R() - 0.5) * 1.1];
        for (let a = 0; a < 3; a++) { if (p[a] < box[a][0] + 1.2) f[a] += 1.6; if (p[a] > box[a][1] - 1.2) f[a] -= 1.6; }
        for (let j = 0; j < P.length - 4; j++) { const q = P[j], dx = p[0] - q[0], dy = p[1] - q[1], dz = p[2] - q[2], dl = Math.hypot(dx, dy, dz); if (dl < 3.0 && dl > 1e-3) { const w = (3.0 - dl) / dl * 0.9; f[0] += dx * w; f[1] += dy * w; f[2] += dz * w; } }
        const fl = Math.hypot(f[0], f[1], f[2]) || 1; d = [d[0] + 0.6 * f[0] / fl, d[1] + 0.6 * f[1] / fl, d[2] + 0.6 * f[2] / fl]; const dl = Math.hypot(d[0], d[1], d[2]); d = [d[0] / dl, d[1] / dl, d[2] / dl];
        P.push([clamp(p[0] + 1.45 * d[0], box[0][0], box[0][1]), clamp(p[1] + 1.45 * d[1], box[1][0], box[1][1]), clamp(p[2] + 1.45 * d[2], box[2][0], box[2][1])]);
      }
      P.push([-6.5, 8.5, 7.5], [-8.6, 8.6, 6.4]);
      const SA = newAcc(); tubeAcc(T, SA, P, () => 1.2, { step: low ? 0.9 : 0.6, rad: low ? 8 : 12 });
      const sb = new T.Mesh(accGeo(T, SA), tisMat(ctx, [0.74, 0.4, 0.37], [0.86, 0.54, 0.48], { sc: 0.55, bump: 0.45 })); gB.add(sb); ctx.gut.push(sb);
      const CA = newAcc(); tubeAcc(T, CA, COLON, (u, s) => (u > 0.93 ? 1.6 : 2.1 * (1 + 0.12 * Math.pow(Math.abs(Math.sin(s * Math.PI / 4.5)), 0.6))), { step: low ? 0.8 : 0.5, rad: low ? 10 : 16 });
      const co = new T.Mesh(accGeo(T, CA), tisMat(ctx, [0.64, 0.36, 0.32], [0.76, 0.47, 0.41], { sc: 0.45, bump: 0.4 })); gB.add(co); ctx.gut.push(co); }
    // ---- рана: струя (свят) и локва ----
    ctx.jet = { n: 0, N: 260, P: new Float32Array(780), Vv: new Float32Array(780), acc: 0, pos: V(7, 20, 9.7), nrm: V(0, 1, 0.3).normalize() };
    { const g = new T.SphereGeometry(0.2, 8, 6); g.scale(1, 1, 1.3); ctx.jetM = new T.InstancedMesh(g, new T.MeshPhysicalMaterial({ color: lin(T, C.bleed), roughness: 0.25, clearcoat: REAL && !low ? 0.5 : 0, clearcoatRoughness: 0.2, envMapIntensity: REAL ? 0.45 : 0.2 }), 260);
      ctx.jetM.instanceMatrix.setUsage(T.DynamicDrawUsage); ctx.jetM.count = 0; ctx.jetM.frustumCulled = false; gW.add(ctx.jetM); }
    { const pm = new T.MeshPhysicalMaterial({ color: lin(T, C.pool), roughness: 0.18, clearcoat: REAL ? 0.8 : 0, clearcoatRoughness: 0.12, envMapIntensity: REAL ? 0.35 : 0.15, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2 });
      const U = ctx.poolU = { uR: { value: 0 } };
      pm.onBeforeCompile = sh => { Object.assign(sh.uniforms, U);
        sh.vertexShader = sh.vertexShader.replace("#include <common>", "#include <common>\nvarying vec2 vQ;").replace("#include <begin_vertex>", "#include <begin_vertex>\nvQ=position.xy;");
        sh.fragmentShader = sh.fragmentShader.replace("#include <common>", "#include <common>\nuniform float uR;varying vec2 vQ;\n" + NOISE)
          .replace(OUTF, "{float a=atan(vQ.y,vQ.x),r=length(vQ);float R=uR*(1.+.22*(e3n(vec3(cos(a)*2.,sin(a)*2.,uR*.02))-.5)*2.+.08*sin(a*5.));diffuseColor.a=.92*(1.-smoothstep(R-.8,R,r))*step(.3,uR)*smoothstep(-10.6,-10.,vQ.y);diffuseColor.rgb*=(.7+.4*e3n(vec3(vQ*.25,1.)))*(.75+.25*smoothstep(0.,R,r));}\n" + OUTF); };
      const pool = ctx.pool = new T.Mesh(new T.PlaneGeometry(34, 34), pm); pool.rotation.x = -Math.PI / 2; pool.position.set(11, 0.08, 7); pool.renderOrder = 1; gW.add(pool); }
    buildIV(ctx, T); buildMicro(ctx, T); buildHud(ctx);
    // фокус: етикети в свят
    // ---- кредит и съобщение за зареждане ----
    const wrapEl = G.cv.parentNode;
    { const c = document.createElement("div"); c.className = "credit3d shk"; c.style.cssText = "top:56px;left:8px;bottom:auto;right:auto;text-align:left;max-width:44%;font-size:9.5px;line-height:1.3;opacity:.85;pointer-events:none"; c.textContent = TT(TX.credit); wrapEl.appendChild(c); ctx.credit = c; }   // преди makeRealHeart → той не добавя втори ред
    const msg = document.createElement("div"); msg.style.cssText = "position:absolute;inset:0;display:flex;align-items:center;justify-content:center;color:var(--muted);pointer-events:none;z-index:1"; msg.textContent = TT(TX.load); wrapEl.appendChild(msg); ctx.msg = msg;
    // ---- модели ----
    const ld = (u, f) => (typeof MK !== "undefined" && MK.loadMesh ? MK.loadMesh(T, u).then(g => { if (!ctx.dead) f(g.clone()); }).catch(e => { if (!ctx.dead) console.warn("shock-3d:", u, e && e.message); }) : Promise.resolve());
    const bdM = new T.Matrix4().makeTranslation(BDM[3], BDM[4], BDM[5]).multiply(new T.Matrix4().makeScale(BDM[0], BDM[1], BDM[2]));
    ld(BODY_URL, g => onBody(ctx, T, g)).then(() => { ctx.ok.body = true; done(ctx); });
    ld("m/bd_liver.txt", g => organ(ctx, T, g.applyMatrix4(bdM), [0.28, 0.08, 0.07], [0.4, 0.12, 0.1], 0.32, "liver"));
    ld("m/bd_spleen.txt", g => organ(ctx, T, g.applyMatrix4(bdM), [0.27, 0.07, 0.11], [0.38, 0.11, 0.16], 0.45, "spl"));
    ld("m/bd_stom.txt", g => organ(ctx, T, g.applyMatrix4(bdM), [0.66, 0.34, 0.31], [0.78, 0.46, 0.41], 0.45, "stom"));
    ld("m/bd_duo.txt", g => organ(ctx, T, g.applyMatrix4(bdM), [0.72, 0.4, 0.36], [0.82, 0.5, 0.44], 0.55, "duo"));
    ctx.kidRef = [];
    Promise.all([ld("m/bd_kidR.txt", g => { ctx.kidRef[0] = g.applyMatrix4(bdM); }), ld("m/bd_kidL.txt", g => { ctx.kidRef[1] = g.applyMatrix4(bdM); })]).then(() => { if (!ctx.dead) loadKidneys(ctx, T); });
    if (window.ORG) ORG.load("brain", { tint: [0.98, 0.84, 0.84], clearcoat: 0.5 }).then(b => { if (ctx.dead) return b.userData.dispose(); onBrain(ctx, T, b); }).catch(e => { if (!ctx.dead) console.warn("shock-3d: brain", e && e.message); });
    if (typeof makeRealHeart === "function") makeRealHeart(G).then(Hh => { if (!ctx.dead) onHeart(ctx, T, Hh); ctx.ok.heart = true; done(ctx); }).catch(e => { if (!(e && e.dead) && !ctx.dead) { console.warn("shock-3d: heart", e && e.message); ctx.ok.heart = true; done(ctx); } });
    else ctx.ok.heart = true;
    if (window.__SHOCK_DBG) window.__shockDbg = { ctx, T };
  }
  function done(ctx) { if (ctx.ok.body && ctx.ok.heart && ctx.msg) { ctx.msg.remove(); ctx.msg = null; } }

  // ---------- орган от BodyParts3D: процедурен материал (никога плосък цвят) ----------
  function organ(ctx, T, g, a, b, s, key) {
    g.computeVertexNormals(); const m = new T.Mesh(g, tisMat(ctx, a, b, { sc: s, bump: 0.4 })); ctx.gB.add(m); if (key === "kidF") (ctx.kidF = ctx.kidF || []).push(m); else { ctx.gut.push(m); ctx[key] = m; } return m;
  }
  // ---------- тяло: кожа, мускули на краката, място на раната ----------
  function onBody(ctx, T, g) {
    g.scale(100, 100, 100); g.computeVertexNormals();
    const gB = ctx.gB, pre = new T.Mesh(g, new T.MeshBasicMaterial({ colorWrite: false, depthWrite: true, transparent: true, polygonOffset: true, polygonOffsetFactor: 1, polygonOffsetUnits: 2 })); pre.renderOrder = 2.5; gB.add(pre); ctx.bodyPre = pre;
    const body = ctx.body = new T.Mesh(g, skinMat(ctx, T)); body.material.depthFunc = T.LessEqualDepth; body.renderOrder = 3; gB.add(body);
    const P = g.attributes.position.array, N = g.attributes.normal.array, I = g.index.array, n = P.length / 3;
    // рана: точката от кожата отпред-медиално на дясното бедро при y = −12 cm (бедреният триъгълник), спрямо оста на бедрото
    const cx = -12.74, cz = -1.0, dx = 0.38, dz = 0.92; let best = -1e9, bi = 0;
    for (let i = 0; i < n; i++) { const y = P[3 * i + 1], x = P[3 * i]; if (Math.abs(y + 12) > 1.6 || x > -3 || x < -22) continue; const ex = x - cx, ez = P[3 * i + 2] - cz, l = Math.hypot(ex, ez) || 1, s = (ex * dx + ez * dz) / l + 0.02 * l; if (s > best) { best = s; bi = i; } }
    const wp = new T.Vector3(P[3 * bi], P[3 * bi + 1], P[3 * bi + 2]), wn = new T.Vector3(N[3 * bi], N[3 * bi + 1], N[3 * bi + 2]).normalize();
    ctx.skinU.uWp.value.copy(wp); ctx.woundB = wp.clone();
    ctx.jet.pos.copy(wp).addScaledVector(wn, 0.25).applyMatrix4(ctx.gB.matrixWorld); ctx.jet.nrm.copy(wn).transformDirection(ctx.gB.matrixWorld);
    ctx.pW = ctx.pWa[0] = mkPath(T, cat(AO, RCIA, RFA.slice(0, 4), [[-10.6, -11.5, 5.6], [wp.x, wp.y, wp.z]]), [1.1, 0.3]);
    // мускули на краката: кожата под шортите, изместена навътре по нормалата (бедро 1,4 cm, подбедрица 1,0 cm подкожие)
    const keep = new Int32Array(n).fill(-1), Pm = [], Nm = []; let k = 0;
    for (let i = 0; i < n; i++) { const x = P[3 * i], y = P[3 * i + 1]; if (y < -9.4 - 0.27 * Math.abs(x) + 0.0 && y > -79 && Math.abs(x) > 2.5) { const d = y > -41 ? 1.4 : 1.0; Pm.push(x - N[3 * i] * d, y - N[3 * i + 1] * d, P[3 * i + 2] - N[3 * i + 2] * d); keep[i] = k++; } }
    const Im = []; for (let t = 0; t < I.length; t += 3) { const a = keep[I[t]], b = keep[I[t + 1]], c = keep[I[t + 2]]; if (a >= 0 && b >= 0 && c >= 0) Im.push(a, b, c); }
    const mg = new T.BufferGeometry(); mg.setAttribute("position", new T.Float32BufferAttribute(Pm, 3)); mg.setIndex(Im); mg.computeVertexNormals();
    const mm = tisMat(ctx, [0.42, 0.09, 0.11], [0.56, 0.15, 0.16], { sc: 0.9, fib: 1, tr: true, op: 0.62, bump: 0.5 });
    const mus = ctx.mus = new T.Mesh(mg, mm); mus.renderOrder = 1; gB.add(mus);
  }
  // ---------- мозък (ORG): предната ос → +z, дължина 16,5 cm, в черепа ----------
  function onBrain(ctx, T, b) {
    const hold = new T.Group(); b.rotation.y = -0.686; hold.add(b); hold.updateMatrixWorld(true);
    const bb = new T.Box3().setFromObject(b), k = 16.5 / Math.max(1e-6, bb.max.z - bb.min.z), c = bb.getCenter(new T.Vector3());
    hold.scale.setScalar(k); hold.position.set(BRAIN_C[0] - c.x * k, 80.2 - bb.max.y * k, BRAIN_C[2] - c.z * k); ctx.gB.add(hold); ctx.brain = b;
    ctx.brainMats = []; b.traverse(o => { if (o.isMesh) { ctx.brainMats.push(o.material); o.material.userData.c0 = o.material.color.clone(); if (!ctx.real) { o.material.clearcoat = 0; o.material.envMapIntensity = 0.3; o.material.roughness = 0.85; } } });
    ctx.brainDispose = b.userData.dispose;
  }
  // ---------- бъбреци (ORG), вписани в мястото и ориентацията на бъбреците от BodyParts3D (главни оси + посока на хилуса) ----------
  function loadKidneys(ctx, T) {
    const ref = ctx.kidRef; if (!ref[0] || !ref[1]) return;
    const fallback = () => ref.forEach(g => organ(ctx, T, g, [0.42, 0.12, 0.11], [0.52, 0.17, 0.15], 0.6, "kidF"));
    if (!window.ORG) return fallback();
    Promise.all([ORG.load("kidney"), ORG.load("kidney")]).then(ks => {
      if (ctx.dead) { ks.forEach(k => k.userData.dispose()); return; }
      ctx.kid = []; ctx.kidMats = []; ctx.kidDispose = ks.map(k => k.userData.dispose);
      ks.forEach((kg, side) => {
        kg.updateMatrixWorld(true); const Pk = [], v = new T.Vector3();
        kg.traverse(o => { if (!o.isMesh) return; const a = o.geometry.attributes.position; for (let i = 0; i < a.count; i += 2) { v.fromBufferAttribute(a, i).applyMatrix4(o.matrixWorld); Pk.push(v.x, v.y, v.z); } });
        const A = pca(Pk), B = pca(ref[side].attributes.position.array);
        const hil = Q => { const e = Q.ext[1]; return (e.mean - (e.lo + e.hi) / 2) > 0 ? -1 : 1; };   // хилусът е от вдлъбнатата страна
        const ba = [B.ax[0].slice(), B.ax[1].slice()]; if (ba[0][1] < 0) ba[0] = ba[0].map(x => -x);
        const med = [-Math.sign(B.c[0]), 0, 0.5]; if (ba[1][0] * med[0] + ba[1][2] * med[2] < 0) ba[1] = ba[1].map(x => -x);   // хилусът гледа медиално и напред
        const aa = [A.ax[0].slice(), A.ax[1].map(x => x * hil(A))];
        const cr = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
        const mB = new T.Matrix4().makeBasis(new T.Vector3(...ba[0]), new T.Vector3(...ba[1]), new T.Vector3(...cr(ba[0], ba[1])));
        const mA = new T.Matrix4().makeBasis(new T.Vector3(...aa[0]), new T.Vector3(...aa[1]), new T.Vector3(...cr(aa[0], aa[1])));
        const R = mB.multiply(mA.transpose()), s = 11.0 / Math.max(1e-6, A.ext[0].hi - A.ext[0].lo);
        const g = new T.Group(); g.add(kg); g.quaternion.setFromRotationMatrix(R); g.scale.setScalar(s);
        const cA = new T.Vector3(...A.c).multiplyScalar(s).applyQuaternion(g.quaternion); g.position.set(B.c[0], B.c[1], B.c[2]).sub(cA);
        ctx.gB.add(g); ctx.kid.push(g);
        kg.traverse(o => { if (o.isMesh) { ctx.kidMats.push(o.material); o.material.userData.c0 = o.material.color.clone(); if (!ctx.real) { o.material.clearcoat = 0; o.material.envMapIntensity = 0.3; o.material.roughness = 0.85; } } });
      });
    }).catch(e => { if (!ctx.dead) { console.warn("shock-3d: kidney", e && e.message); fallback(); } });
  }
  // ---------- сърцето от ЕКГ: наклон и място като в ЕКГ, аортната клапа → AVB; съкращение около оста върх → основа ----------
  function onHeart(ctx, T, H) {
    const sc = ctx.G.scene; ctx.Hh = H; H.actOn = false;
    if (!ctx.real && sc.environment) { sc.environment.dispose(); sc.environment = null; }
    const apex = H.apex, avC = H.avC, ax = H.ax, s = 9.5 / avC.distanceTo(apex);
    const hg = new T.Group(), bO = new T.Group(), bS = ctx.bS = new T.Group(), bI = new T.Group(), bM = ctx.bM = new T.Group();
    ctx.gB.add(hg); hg.add(bO); bO.add(bS); bS.add(bI); bI.add(bM); bM.add(H.root);
    const qa = new T.Quaternion().setFromUnitVectors(new T.Vector3(0, 1, 0), ax);
    bO.position.copy(apex); bO.quaternion.copy(qa); bI.quaternion.copy(qa.clone().invert()); bM.position.copy(apex).multiplyScalar(-1);
    hg.quaternion.setFromEuler(new T.Euler(-0.3, 0, 0.49, "XYZ")); hg.scale.setScalar(s);
    const p = avC.clone().multiplyScalar(s).applyQuaternion(hg.quaternion); hg.position.set(AVB[0] - p.x, AVB[1] - p.y, AVB[2] - p.z);
    ctx.heartMats = H.items.map(it => { const m = it.mesh.material; if (!ctx.real) { m.clearcoat = 0; m.envMapIntensity = 0.3; m.roughness = 0.82; m.needsUpdate = true; } return m; });
    ctx.heartC = apex.clone().lerp(avC, 0.45); hg.updateMatrixWorld(true);
    ctx.heartW = ctx.heartC.clone().applyMatrix4(bM.matrixWorld);
    if (window.__SHOCK_DBG) { const top = H.anch && H.anch[0] && H.anch[0][1]; if (top) { const it = H.items[top[0]], q = new T.Vector3(it.B[top[1]], it.B[top[1] + 1], it.B[top[1] + 2]).applyMatrix4(bM.matrixWorld).applyMatrix4(new T.Matrix4().copy(ctx.gB.matrixWorld).invert()); console.log("shock-3d: върхът на дъгата (тяло, cm)", q.x.toFixed(1), q.y.toFixed(1), q.z.toFixed(1)); } }
  }

  // ---------- венозен път: стойка, сакове, капкомери, система към лявата предмишница ----------
  function buildIV(ctx, T) {
    const g = ctx.gIV = new T.Group(); ctx.gW.add(g); const REAL = ctx.real, low = ctx.low;
    const PX = -84, PZ = -50, metal = new T.MeshPhysicalMaterial({ color: lin(T, C.metal), roughness: 0.28, metalness: 0.85, envMapIntensity: REAL ? 1 : 0.3 });
    const pole = new T.Mesh(new T.CylinderGeometry(0.9, 0.9, 200, 12), metal); pole.position.set(PX, 25, PZ); g.add(pole);
    const bar = new T.Mesh(new T.CylinderGeometry(0.55, 0.55, 30, 10), metal); bar.rotation.z = Math.PI / 2; bar.position.set(PX, 124, PZ); g.add(bar);
    const plast = o => new T.MeshPhysicalMaterial(Object.assign({ color: lin(T, C.plastic), roughness: 0.12, metalness: 0, clearcoat: REAL && !low ? 1 : 0, clearcoatRoughness: 0.08, envMapIntensity: REAL ? 1.1 : 0.3, transparent: true, opacity: 0.22, depthWrite: false }, o || {}));
    ctx.ivBags = [];
    [[-9, C.bag, 0.92], [9, C.cry, 0.6]].forEach(([dx, hx, op], k) => {
      const shell = new T.Mesh(rbox(T, 13, 22, 4, 1.9, 6, 8, 3), plast()); shell.position.set(PX + dx, 108, PZ); shell.renderOrder = 4; g.add(shell);
      const fg = rbox(T, 12, 20, 3.1, 1.4, 6, 8, 3); fg.translate(0, 10, 0);
      const fl = new T.Mesh(fg, new T.MeshPhysicalMaterial({ color: lin(T, hx), roughness: 0.2, metalness: 0, transparent: true, opacity: op, depthWrite: false, envMapIntensity: REAL ? 0.8 : 0.3 })); fl.position.set(PX + dx, 98, PZ); fl.renderOrder = 3.9; g.add(fl);
      const hook = new T.Mesh(new T.TorusGeometry(1.2, 0.18, 6, 14), metal); hook.position.set(PX + dx, 121.6, PZ); g.add(hook);
      const ch = new T.Mesh(new T.CylinderGeometry(1.1, 1.1, 6, 16, 1, true), plast({ opacity: 0.3, side: T.DoubleSide })); ch.position.set(PX + dx, 92, PZ); ch.renderOrder = 4; g.add(ch);
      const lvl = new T.Mesh(new T.CylinderGeometry(1.0, 1.0, 1.6, 16), new T.MeshPhysicalMaterial({ color: lin(T, hx), roughness: 0.2, transparent: true, opacity: op * 0.8, depthWrite: false })); lvl.position.set(PX + dx, 89.8, PZ); g.add(lvl);
      ctx.ivBags.push({ fl, x: PX + dx, k });
    });
    // система: от капкомерите → Y-връзка → надолу с провисване → венозният път (горната повърхност на лявата предмишница)
    const site = ctx.wv(IVS, new T.Vector3()); ctx.ivSiteW = site.clone();
    const yJ = new T.Vector3(PX, 74, PZ + 2);
    const main = [yJ, new T.Vector3(PX + 3, 52, PZ + 8), new T.Vector3(PX + 6, 26, PZ + 12), new T.Vector3(site.x - 3, site.y + 6, site.z - 12), new T.Vector3(site.x - 1.2, site.y + 1.6, site.z - 4), site.clone().add(new T.Vector3(-0.2, 0.9, -1.2))];
    const tubeM = plast({ opacity: 0.4, roughness: 0.2 }); ctx.tubeM = tubeM;
    const mk = pts => { const c = new T.CatmullRomCurve3(pts, false, "centripetal"); const m = new T.Mesh(new T.TubeGeometry(c, 60, 0.28, 8, false), tubeM); m.renderOrder = 4; g.add(m); return c; };
    const cB = mk([new T.Vector3(PX - 9, 89, PZ), new T.Vector3(PX - 7, 80, PZ + 1), yJ]), cC = mk([new T.Vector3(PX + 9, 89, PZ), new T.Vector3(PX + 7, 80, PZ + 1), yJ]), cM = mk(main);
    const toP = (c, n) => { const a = c.getSpacedPoints(n), P = new Float32Array(a.length * 3); a.forEach((v, i) => { P[3 * i] = v.x; P[3 * i + 1] = v.y; P[3 * i + 2] = v.z; }); return { P, N: n, L: c.getLength(), r0: 0.12, r1: 0.12 }; };
    ctx.pIV = [toP(new T.CatmullRomCurve3([cB.getPoint(0), ...cB.getSpacedPoints(10).slice(1), ...cM.getSpacedPoints(60).slice(1)]), 120), toP(new T.CatmullRomCurve3([cC.getPoint(0), ...cC.getSpacedPoints(10).slice(1), ...cM.getSpacedPoints(60).slice(1)]), 120)];
    const cann = new T.Mesh(new T.CylinderGeometry(0.32, 0.32, 3.2, 10), plast({ opacity: 0.85, color: lin(T, C.plastic) })); cann.position.copy(site).add(new T.Vector3(0, 0.55, -1.5)); cann.rotation.x = Math.PI / 2; g.add(cann);
    const tape = new T.Mesh(rbox(T, 5, 0.3, 4, 0.12, 4, 1, 4), new T.MeshPhysicalMaterial({ color: lin(T, C.sheet), roughness: 0.9 })); tape.position.copy(site).add(new T.Vector3(0, 0.15, 0)); g.add(tape);
    ctx.sIV = mkSys(ctx, (() => { const q = new T.SphereGeometry(0.2, 8, 6); q.scale(1, 1, 2.2); return q; })(), new T.MeshPhysicalMaterial({ color: 0xffffff, roughness: 0.2, transparent: true, opacity: 0.9, envMapIntensity: REAL ? 0.8 : 0.3 }), 70, g, 4.1);
    ctx.drop = [{ s: 0 }, { s: 0 }];
    ctx.dropM = new T.InstancedMesh(new T.SphereGeometry(0.42, 10, 8), new T.MeshPhysicalMaterial({ color: 0xffffff, roughness: 0.1, transparent: true, opacity: 0.9, envMapIntensity: REAL ? 1 : 0.3 }), 6);
    ctx.dropM.instanceColor = new T.InstancedBufferAttribute(new Float32Array(18).fill(1), 3); ctx.dropM.count = 0; ctx.dropM.frustumCulled = false; ctx.dropM.renderOrder = 4.2; g.add(ctx.dropM);
    g.visible = false;
  }

  // ---------- капилярно легло в мускула на бедрото (етап 5), 1 единица = 1 µm ----------
  function buildMicro(ctx, T) {
    const g = ctx.gM, REAL = ctx.real, low = ctx.low; g.position.set(MPOS[0], MPOS[1], MPOS[2]); g.scale.setScalar(0.55); g.visible = false;
    // мускулни влакна ⌀ 50 µm с напречна набразденост (саркомер 2,5 µm)
    const fg = new T.CylinderGeometry(25, 25, 150, low ? 40 : 64, 1, false); fg.rotateZ(Math.PI / 2);
    ctx.fibM = tisMat(ctx, [0.40, 0.12, 0.13], [0.52, 0.19, 0.19], { sc: 0.12, str: 1, bump: 0.3, cc: 0.22, ro: 0.62 });
    [[0, 29.5, -6], [0, -29.5, -6], [0, 0, -34]].forEach(p => { const m = new T.Mesh(fg, ctx.fibM); m.position.set(p[0], p[1], p[2]); g.add(m); });
    // капиляр: ендотел (прозрачен), ⌀ вътре 6 µm; мащаб на радиуса ∝ Pc (в шейдъра)
    const CP = [[-75, 0, 0], [-35, 0.8, 1.2], [0, 0, 0.5], [35, -0.8, -0.6], [75, 0, 0]];
    ctx.UC = { uS: { value: 1 }, uAmp: { value: 0 }, uPh: { value: 0 }, uTb: { value: 1 }, uPul: { value: 0 }, uJ: { value: 0 }, uOp: { value: 0.22 } };
    const CA = newAcc(); tubeAcc(T, CA, CP, () => 3.5, { step: 1.5, rad: 24 });
    const cm = new T.Mesh(accGeo(T, CA), vesMat(ctx, C.endo, ctx.UC)); cm.renderOrder = 2; g.add(cm); ctx.capM = cm;
    // ядра на ендотелните клетки (по-тъмен тон на ендотела)
    { const ng = new T.SphereGeometry(1, 14, 10); ng.scale(4.5, 1.2, 1.9); const nm = new T.MeshPhysicalMaterial({ color: lin(T, C.endo).multiplyScalar(0.55), roughness: 0.5, transparent: true, opacity: 0.6, depthWrite: false });
      [[-48, 0.7], [-14, 2.6], [22, 4.2], [55, 1.4]].forEach(([x, a]) => { const m = new T.Mesh(ng, nm); m.position.set(x, 3.4 * Math.cos(a), 3.4 * Math.sin(a)); m.rotation.x = a; m.renderOrder = 2.1; g.add(m); }); }
    ctx.pC = mkPath(T, CP, [0, 0]);
    // еритроцити (парашутна форма в тесния капиляр), албумин, тъканна течност
    const pg = (() => { const pts = []; for (let i = 0; i <= 12; i++) { const u = i / 12, r = 2.75 * Math.sin(u * Math.PI / 2), y = 1.5 * (1 - Math.cos(u * Math.PI / 2)) - 0.9 * u * u; pts.push(new T.Vector2(r, y)); } for (let i = 12; i >= 0; i--) pts.push(new T.Vector2(pts[i].x * 0.82, pts[i].y + 0.7)); const q = new T.LatheGeometry(pts, 18); q.rotateZ(Math.PI / 2); q.computeVertexNormals(); return q; })();
    ctx.rbcM = new T.InstancedMesh(pg, new T.MeshPhysicalMaterial({ color: lin(T, C.rbc), roughness: 0.45, clearcoat: REAL && !low ? 0.4 : 0, clearcoatRoughness: 0.4, envMapIntensity: REAL ? 0.6 : 0.25 }), 30);
    ctx.rbcM.instanceMatrix.setUsage(T.DynamicDrawUsage); ctx.rbcM.count = 0; ctx.rbcM.frustumCulled = false; g.add(ctx.rbcM);
    ctx.albM = new T.InstancedMesh(new T.IcosahedronGeometry(0.42, 1), new T.MeshPhysicalMaterial({ color: lin(T, C.alb), roughness: 0.4, envMapIntensity: REAL ? 0.6 : 0.2 }), 36);
    ctx.albM.instanceMatrix.setUsage(T.DynamicDrawUsage); ctx.albM.count = 0; ctx.albM.frustumCulled = false; g.add(ctx.albM);
    ctx.h2oM = new T.InstancedMesh(new T.IcosahedronGeometry(0.4, 1), new T.MeshPhysicalMaterial({ color: lin(T, C.h2o), roughness: 0.2, clearcoat: REAL && !low ? 0.5 : 0, envMapIntensity: REAL ? 0.6 : 0.3, transparent: true, opacity: 0.6, depthWrite: false }), 80);
    ctx.h2oM.instanceMatrix.setUsage(T.DynamicDrawUsage); ctx.h2oM.count = 0; ctx.h2oM.frustumCulled = false; ctx.h2oM.renderOrder = 2.2; g.add(ctx.h2oM);
    const R = RNG(9);
    ctx.mic = { x: 0, rbcPh: new Float32Array(30).map(() => R()), alb: new Float32Array(36 * 3).map(() => R()), w: { n: 0, N: 80, x: new Float32Array(80), r: new Float32Array(80), a: new Float32Array(80), m: new Uint8Array(80) }, acc: 0, R };
  }

  // ---------- HUD: фаза на шока (+ лента на O₂ дълга в етап 6) ----------
  function buildHud(ctx) {
    const w = ctx.G.cv.parentNode, d = document.createElement("div");
    d.style.cssText = "position:absolute;left:10px;bottom:10px;z-index:2;pointer-events:none;font-size:12.5px;font-weight:600;background:color-mix(in srgb,var(--panel) 88%,transparent);border:1px solid var(--line);border-radius:10px;padding:5px 9px;font-variant-numeric:tabular-nums;max-width:62%";
    d.innerHTML = `<div><i data-k="dot" style="display:inline-block;width:10px;height:10px;border-radius:50%;margin-right:6px;vertical-align:-1px"></i><span data-k="ph"></span></div><div data-k="db" style="display:none;margin-top:4px"><span data-k="dl"></span><div style="height:6px;border-radius:3px;background:var(--chip);margin-top:3px;overflow:hidden;min-width:120px"><div data-k="bar" style="height:100%;width:0;background:${C.lac}"></div></div></div>`;
    w.appendChild(d); const q = k => d.querySelector(`[data-k="${k}"]`);
    ctx.hud = { d, dot: q("dot"), ph: q("ph"), db: q("db"), dl: q("dl"), bar: q("bar"), key: "" };
  }
  const tfmt = t => { t = Math.round(Math.max(0, num(t, 0))); if (t < 60) return Math.round(t) + " min"; const h = Math.floor(t / 60), m = Math.round(t - h * 60); return h + " h " + (m < 10 ? "0" : "") + m; };
  function hud(ctx, i, S) {
    const H = ctx.hud, k = clamp(Math.round(num(S.phase, 0)), 0, 4), key = k + "|" + tfmt(S.t) + "|" + (window.PHYS_LANG || "");
    if (key !== H.key) { H.key = key; H.dot.style.background = PH_C[k]; H.ph.textContent = TT(TX.ph[k]) + " · t = " + tfmt(S.t); }
    const on = i === 5; if (on !== H.dbOn) { H.dbOn = on; H.db.style.display = on ? "" : "none"; }
    if (on && (ctx.fr % 8) === 0) { const D = num(S.D, 0); H.dl.textContent = TT(TX.debt) + ": " + fx(D / 1000, 1) + " / 7 L"; H.bar.style.width = clamp(D / 7000 * 100, 0, 100).toFixed(1) + "%"; }
  }

  // ================= КАДЪР =================
  function label(ctx, txt, pos) { if (ctx.nl >= 6) return; const L0 = ctx.labP[ctx.nl++]; L0[0] = TT(txt); L0[1].copy(pos); ctx.labOut.push(L0); }
  function labB(ctx, txt, p) { label(ctx, txt, ctx.wv(p, ctx._d)); }
  function update(ctx, i, u, dt, tAbs) {
    const T = ctx.T, S = ctx.S = ctx.get() || {}, low = ctx.low; dt = Math.min(0.05, Math.max(0, dt)); ctx.fr++;
    if (i !== ctx.si) { ctx.si = i; legend(ctx, i); }
    const dead = num(S.dead, 0) > 0.5 || num(S.phase, 0) >= 4;
    const HR = clamp(num(S.HR, 72), 20, 220), SV = num(S.SV, 69), CO = clamp(num(S.CO, 5), 0, 15), V = clamp(num(S.V, 5000), 1500, 7500), Ir = clamp(num(S.Ir, 0), 0, 1.2);
    const PP = clamp(num(S.PP, 41), 0, 90), RAP = num(S.RAP, 0), SBP = clamp(num(S.SBP, 120), 0, 220), co5 = CO / 5;
    // ---- такт: сърце и дишане (истинско време) ----
    const Tb = 60 / HR; if (!dead) ctx.ph = (ctx.ph + dt / Tb) % 1;
    const sf = clamp(0.33 * Math.pow(Tb, 0.4) / Tb, 0.25, 0.6), ph = ctx.ph;
    const e = dead ? 0 : sm(ph / (0.3 * sf)) * (1 - sm((ph - sf) / (0.18 * (1 - sf))));
    const amp = dead ? 0 : clamp(SV / 69, 0.08, 1.5) * (1 - 0.6 * clamp(Ir, 0, 1));
    if (ctx.bS) ctx.bS.scale.set(1 - 0.11 * e * amp, 1 - 0.09 * e * amp, 1 - 0.11 * e * amp);
    const RR = clamp(num(S.RR, 14), 0, 50); if (!dead) ctx.bph = (ctx.bph + dt * RR / 60) % 1;
    const brA = dead ? 0 : 0.55 + 0.35 * clamp((RR - 14) / 25, 0, 1);
    // ---- видимост по етап (пружини) ----
    const micro = i === 4, op = ctx.op;
    if (ctx.credit && ctx.crI !== i) { ctx.crI = i; ctx.credit.style.display = i === 0 ? "" : "none"; }   // кредитът: на първия етап (не закрива саковете и етикетите)
    spr(op.skin, micro ? 0 : i === 3 || i === 2 ? 0.1 : 0.15, 6, dt); spr(op.gut, i === 3 || i === 2 ? 0.22 : 1, 5, dt); spr(op.nerve, i === 2 ? 1 : 0, 5, dt);
    const ivOn = i === 6 || num(S.Q_bld, 0) + num(S.Q_cry, 0) > 0 || num(S.gB, 0) + num(S.gC, 0) > 1; spr(op.iv, ivOn ? 1 : 0, 5, dt);
    ctx.gB.visible = !micro; ctx.gM.visible = micro; ctx.gW.visible = !micro;
    // ---- кожа ----
    const SU = ctx.skinU || ctx.skinU0; SU.uOp.value = op.skin.x; SU.uPal.value = clamp(num(S.pallor, 0), 0, 1); SU.uFl.value = clamp(num(S.flush, 0), 0, 1); SU.uDead.value = dead ? 1 : 0;
    if (SU.uC1) { const w = WIN[i] || WIN[0], k = 1 - Math.exp(-4 * dt), U4 = [SU.uC1.value, SU.uR1.value, SU.uC2.value, SU.uR2.value];
      for (let j = 0; j < 4; j++) { const v = U4[j], t = w[j]; v.x += (t[0] - v.x) * k; v.y += (t[1] - v.y) * k; v.z += (t[2] - v.z) * k; }
      SU.uOut.value = op.skin.x > 0.01 ? 0.9 : 0; }
    SU.uBr.value = brA * (0.5 - 0.5 * Math.cos(2 * Math.PI * ctx.bph)); SU.uWo.value = (num(S.bled, 0) > 1 || num(S.Q_bleed, 0) > 0 || num(S.p && S.p.loss, 0) > 0) ? 1 : 0;   // рана само при кръвозагуба (не при септичен/кардиогенен/анафилактичен/неврогенен) SU.uWb.value = clamp(num(S.bled, 0) / 1200, 0, 1);
    // ---- съдове: пулсова вълна, синус ∝ PP, вени ∝ √(V/5000) (+ застой при висок RAP) ----
    const UA = ctx.UA, UV = ctx.UV; UA.uPh.value = ph; UA.uTb.value = Tb; UA.uAmp.value = dead ? 0 : 0.05 * clamp(PP / 41, 0, 2); UA.uPul.value = dead ? 0 : 0.32 * clamp(PP / 41, 0, 1.8);
    UA.uS.value = 1 + 0.12 * clamp(Ir, 0, 1); UA.uOp.value = 0.58;
    UV.uS.value = Math.sqrt(V / 5000) * (1 + 0.035 * clamp(RAP - 2, 0, 12)); UV.uJ.value = 0.05 * clamp(RAP, 0, 15); UV.uOp.value = 0.52;
    // ---- органи: кръвоток, лактат, хормони ----
    const lac = clamp((num(S.Lac, 1) - 1.6) / 5, 0, 1);
    const fk = clamp(num(S.f_kid, 1), 0, 1.3), fs = clamp(num(S.f_spl, 1), 0, 1.3), fm = clamp(num(S.f_mus, 1), 0, 1.6), fb = clamp(num(S.f_br, 1), 0, 1.3), fc = clamp(num(S.f_cor, 1), 0, 1.6);
    if (ctx.kidF) ctx.kidF.forEach(m => { m.material.userData.U.uPerf.value = fk; m.material.userData.U.uGlow.value.copy(ctx.col.ren).multiplyScalar(0.02 + 0.3 * clamp((num(S.Ren, 1) - 1) / 6, 0, 1)); });
    ctx.gut.forEach(m => { const U = m.material.userData.U; U.uPerf.value = fs; U.uLac.value = m === ctx.liver ? lac * 0.5 : lac; setOp(m, op.gut.x); });
    if (ctx.mus) { const U = ctx.mus.material.userData.U; U.uPerf.value = fm; U.uLac.value = lac; }
    const ren = clamp((num(S.Ren, 1) - 1) / 6, 0, 1), ald = clamp((num(S.Ald, 1) - 1) / 3, 0, 1), adh = clamp((num(S.ADH, 1) - 1) / 10, 0, 1);
    ctx.adr.forEach(m => m.material.userData.U.uGlow.value.copy(ctx.col.ald).multiplyScalar(0.03 + 0.5 * ald));
    ctx.pit.material.userData.U.uGlow.value.copy(ctx.col.adh).multiplyScalar(0.03 + 0.7 * adh);
    if (ctx.kidMats) ctx.kidMats.forEach(m => { const k = 0.45 + 0.55 * Math.min(1, fk); m.color.copy(m.userData.c0).multiplyScalar(k); m.color.b *= 1 + 0.25 * (1 - Math.min(1, fk)); m.emissive.copy(ctx.col.ren).multiplyScalar(0.02 + 0.32 * ren); });
    if (ctx.brainMats) ctx.brainMats.forEach(m => { const k = 0.45 + 0.55 * Math.min(1, fb); m.color.copy(m.userData.c0).multiplyScalar(k); m.emissive.setRGB(0.05, 0.012, 0.012).multiplyScalar(Math.min(1.2, fb)); });
    if (ctx.heartMats) { const k = dead ? 0.5 : 0.62 + 0.38 * Math.min(1, fc) - 0.25 * clamp(Ir, 0, 1); ctx.heartMats.forEach(m => { m.color.setRGB(k, k * (1 - 0.08 * clamp(Ir, 0, 1)), k * (1 + 0.06 * clamp(Ir, 0, 1))); }); }
    // ---- нерви ----
    const no = op.nerve.x, symE = clamp(num(S.symE, 1), 0, 4), par = clamp(num(S.par, 1), 0, 2), MAP = clamp(num(S.MAP, 93), 0, 200);
    ctx.nM.forEach((m, k) => { m.visible = no > 0.02; m.material.opacity = no; m.material.emissiveIntensity = k === 0 ? 0.15 + 0.6 * clamp(symE / 2.5, 0, 1) : k === 1 ? 0.1 + 0.7 * clamp(par / 1.5, 0, 1) : 0.1 + 0.7 * clamp(MAP / 110, 0, 1); });
    ctx.ganglia.visible = no > 0.02;
    // ---- частици ----
    const sp = clamp(Math.pow(co5, 0.6), 0.15, 2.2);
    if (!dead && !micro) {
      let sw = 0; for (let k = 0; k < PA.length; k++) { ctx.wA[k] = Math.max(0, PA[k].w(S)); sw += ctx.wA[k]; }
      ctx.sA.acc += dt * (low ? 22 : 34) * Math.pow(co5, 1.3);
      while (ctx.sA.acc >= 1) { ctx.sA.acc -= 1; let r = ctx.R01() * sw, k = 0; while (k < PA.length - 1 && r > ctx.wA[k]) { r -= ctx.wA[k]; k++; } spawn(ctx.sA, k, 26 * sp * (0.85 + 0.3 * ctx.R01()), 0); }
      let sv = 0; for (let k = 0; k < PV.length; k++) { ctx.wV[k] = Math.max(0, PV[k].w(S)); sv += ctx.wV[k]; }
      ctx.sV.acc += dt * (low ? 18 : 28) * co5 * Math.sqrt(V / 5000);
      while (ctx.sV.acc >= 1) { ctx.sV.acc -= 1; let r = ctx.R01() * sv, k = 0; while (k < PV.length - 1 && r > ctx.wV[k]) { r -= ctx.wV[k]; k++; } spawn(ctx.sV, k, 13 * sp * (0.85 + 0.3 * ctx.R01()), 0); }
      const qi = num(S.Q_bld, 0) + num(S.Q_cry, 0);   // влято → вена на лявата ръка → сърцето
      ctx.ivAcc = (ctx.ivAcc || 0) + dt * 5 * qi / 100; while (ctx.ivAcc >= 1) { ctx.ivAcc -= 1; spawn(ctx.sV, PV.length - 1, 13 * sp, ctx.R01() * qi < num(S.Q_bld, 0) ? 1 : 2); }
      ctx.sWd.acc += dt * 6 * num(S.Q_bleed, 0) / 100; while (ctx.sWd.acc >= 1) { ctx.sWd.acc -= 1; spawn(ctx.sWd, 0, 26 * sp, 0); }
    }
    if (!micro) {
      const pv = dead ? 0 : 1;
      stepSys(ctx, ctx.sA, ctx.pA, dt * pv, 1, UA.uS.value, ctx.cA); stepSys(ctx, ctx.sV, ctx.pV, dt * pv, 1, UV.uS.value, ctx.cV); stepSys(ctx, ctx.sWd, ctx.pWa, dt * pv, 1, 1, ctx.cA);
      jetUpd(ctx, S, dt, e, dead); urineUpd(ctx, S, dt, dead); nerveUpd(ctx, S, dt, no); ivUpd(ctx, S, dt, op.iv.x);
      ctx.poolU.uR.value = clamp(0.22 * Math.sqrt(Math.max(0, num(S.bled, 0))), 0, 14);   // локвата на чаршафа: част от загубата, попива
    } else microUpd(ctx, S, dt);
    // ---- етикети (≤ 6) ----
    ctx.labOut.length = 0; ctx.nl = 0; labels(ctx, i, S);
    hud(ctx, i, S);
  }
  function setOp(m, o) {
    const U = m.material.userData.U; if (!U) return; U.uOp.value = o; const tr = o < 0.98;
    if (m.material.transparent !== tr) { m.material.transparent = tr; m.material.depthWrite = !tr; m.renderOrder = tr ? 1.5 : 0; m.material.needsUpdate = true; }
  }
  // струя: капки в света, тласък при всяка систола (скорост ∝ √SBP), брой ∝ кървенето; падат с g = 981 cm/s²
  function jetUpd(ctx, S, dt, e, dead) {
    const J = ctx.jet, M = ctx._m, p = ctx._a, q = ctx._q, sc = ctx._s, Qb = dead ? 0 : num(S.Q_bleed, 0), SBP = clamp(num(S.SBP, 120), 0, 220);
    J.acc += dt * 160 * (Qb / 100) * (0.35 + 1.3 * e);
    const v0 = 210 * Math.sqrt(SBP / 120) * (0.55 + 0.45 * e);
    while (J.acc >= 1 && J.n < J.N) { J.acc -= 1; const k = J.n++, r1 = ctx.R01() - 0.5, r2 = ctx.R01() - 0.5;
      J.P[3 * k] = J.pos.x + r1 * 0.3; J.P[3 * k + 1] = J.pos.y; J.P[3 * k + 2] = J.pos.z + r2 * 0.3;
      const vx = J.nrm.x * 0.7 + r1 * 0.09, vy = J.nrm.y + 0.55, vz = J.nrm.z * 0.7 + r2 * 0.09, l = Math.hypot(vx, vy, vz), v = v0 * (0.92 + 0.16 * ctx.R01());
      J.Vv[3 * k] = vx / l * v; J.Vv[3 * k + 1] = vy / l * v; J.Vv[3 * k + 2] = vz / l * v; }
    if (J.acc > 1) J.acc = 1;
    for (let k = J.n - 1; k >= 0; k--) { J.Vv[3 * k + 1] -= 981 * dt; for (let c = 0; c < 3; c++) J.P[3 * k + c] += J.Vv[3 * k + c] * dt;
      if (J.P[3 * k + 1] < 0.3) { const j = --J.n; for (let c = 0; c < 3; c++) { J.P[3 * k + c] = J.P[3 * j + c]; J.Vv[3 * k + c] = J.Vv[3 * j + c]; } } }
    for (let k = 0; k < J.n; k++) { p.set(J.P[3 * k], J.P[3 * k + 1], J.P[3 * k + 2]); ctx._b.set(J.Vv[3 * k], J.Vv[3 * k + 1], J.Vv[3 * k + 2]); const vl = ctx._b.length();
      q.setFromUnitVectors(ctx._c.set(0, 0, 1), ctx._b.multiplyScalar(1 / (vl || 1))); sc.set(1, 1, 1 + Math.min(1.6, vl * 0.006)); M.compose(p, q, sc); ctx.jetM.setMatrixAt(k, M); }
    ctx.jetM.count = J.n; ctx.jetM.instanceMatrix.needsUpdate = true;
  }
  // урина: капки по уретерите, честота ∝ UO (норма 1 mL/min)
  function urineUpd(ctx, S, dt, dead) {
    const uo = dead ? 0 : clamp(num(S.UO, 1), 0, 6); ctx.sU.acc += dt * 2.2 * uo;
    while (ctx.sU.acc >= 1) { ctx.sU.acc -= 1; spawn(ctx.sU, ctx.R01() < 0.5 ? 0 : 1, 3.2, 0); }
    stepSys(ctx, ctx.sU, ctx.pU, dt, 1, 0.2, ctx.cU);
  }
  // нервни импулси: симпатикус ∝ symE, синусов нерв ∝ MAP (разтягане), вагус ∝ вагусовия тонус
  function nerveUpd(ctx, S, dt, no) {
    const symE = clamp(num(S.symE, 1), 0, 4), MAP = clamp(num(S.MAP, 93), 0, 200), par = clamp(num(S.par, 1), 0, 2);
    if (no > 0.3) {
      const rs = 1.4 * symE, ra = 1.6 * clamp(MAP / 93, 0, 2), rv = 1.6 * par;
      ctx.nAcc = ctx.nAcc || [0, 0, 0]; ctx.nAcc[0] += dt * rs * 8; ctx.nAcc[1] += dt * ra * 2; ctx.nAcc[2] += dt * rv * 2;
      while (ctx.nAcc[0] >= 1) { ctx.nAcc[0] -= 1; spawn(ctx.sN, Math.floor(ctx.R01() * 8), 16, 0); }
      while (ctx.nAcc[1] >= 1) { ctx.nAcc[1] -= 1; spawn(ctx.sN, 8 + (ctx.R01() < 0.5 ? 0 : 1), 9, 1); }
      while (ctx.nAcc[2] >= 1) { ctx.nAcc[2] -= 1; spawn(ctx.sN, 10 + (ctx.R01() < 0.5 ? 0 : 1), 14, 2); }
    }
    ctx.sN.m.visible = no > 0.02; ctx.sN.m.material.opacity = 0.95 * no;
    stepSys(ctx, ctx.sN, ctx.pN, dt, 1, 0, ctx.cN);
  }
  // венозен път: ниво в саковете (оставащ обем), капки в капкомерите ∝ Q, движение по системата
  function ivUpd(ctx, S, dt, o) {
    const g = ctx.gIV; g.visible = o > 0.02; if (!g.visible) return;
    const p = S.p || {}, qb = num(S.Q_bld, 0), qc = num(S.Q_cry, 0);
    ctx.ivBags.forEach(b => { const tot = b.k ? num(p.cry, 0) : num(p.bld, 0), giv = b.k ? num(S.gC, 0) : num(S.gB, 0), f = tot > 0 ? clamp(1 - giv / tot, 0.04, 1) : 0.92; b.fl.scale.y = f; });
    const M = ctx._m, sc = ctx._s, dm = ctx.dropM; let n = 0;
    [qb, qc].forEach((q, k) => { const D = ctx.drop[k]; if (q <= 0) return; D.s += dt * (1.5 + 0.05 * q); if (D.s >= 1) D.s -= 1; const y = 94.5 - 4.6 * D.s * D.s;
      ctx._a.set(ctx.ivBags[k].x, y, -62); sc.set(1, 1 + 0.4 * D.s, 1); M.compose(ctx._a, ctx._q.identity(), sc); dm.setMatrixAt(n, M); const c = k ? ctx.col.cry : ctx.cV[1]; dm.instanceColor.setXYZ(n, c.r, c.g, c.b); n++; });
    dm.count = n; dm.instanceMatrix.needsUpdate = true; dm.instanceColor.needsUpdate = true;
    ctx.sIV.acc += dt * (qb + qc) / 100 * 7;
    while (ctx.sIV.acc >= 1) { ctx.sIV.acc -= 1; const k = ctx.R01() * (qb + qc) < qb ? 0 : 1; spawn(ctx.sIV, k, 34, k ? 2 : 1); }
    stepSys(ctx, ctx.sIV, ctx.pIV, dt, 1, 0, ctx.cV);
    const blood = qb > 0 ? 1 : 0; ctx.tubeM.color.copy(ctx.col.plastic).lerp(ctx.cV[1], 0.6 * blood); ctx.tubeM.opacity = 0.35 + 0.35 * blood;
  }
  // микросцена: еритроцити ∝ Hct, скорост ∝ f_mus; течност тъкан ↔ капиляр ∝ refill; радиус ∝ Pc
  function microUpd(ctx, S, dt) {
    const T = ctx.T, mc = ctx.mic, M = ctx._m, p = ctx._a, sc = ctx._s, q = ctx._q, pc = ctx.pC;
    const Hct = clamp(num(S.Hct, 0.45), 0.1, 0.7), fm = clamp(num(S.f_mus, 1), 0.1, 2), Pc = clamp(num(S.Pc, 17), 3, 40), ref = num(S.refill, 0);
    const rs = 0.8 + 0.2 * clamp(Pc / 17, 0.3, 1.6); ctx.UC.uS.value = rs; const rc = 3.0 * rs;
    const v = 16 * Math.pow(fm, 0.8); mc.x = (mc.x + v * dt) % 150;
    const nR = clamp(Math.round(17 * Hct / 0.45), 2, 30); let n = 0;
    for (let k = 0; k < nR; k++) { let s = ((k / nR) * 150 + mc.x + 4 * (mc.rbcPh[k] - 0.5)) % 150; pathAt(pc, s / 150 * pc.L, p); sc.set(1, 1, 1); q.set(0, 0, 0, 1); M.compose(p, q, sc); ctx.rbcM.setMatrixAt(n++, M); }
    ctx.rbcM.count = n; ctx.rbcM.instanceMatrix.needsUpdate = true;
    for (let k = 0; k < 36; k++) { const s = (mc.alb[3 * k] * 150 + mc.x * 0.9) % 150, a = mc.alb[3 * k + 1] * 6.28, r = rc * 0.75 * Math.sqrt(mc.alb[3 * k + 2]); pathAt(pc, s / 150 * pc.L, p); p.y += r * Math.cos(a); p.z += r * Math.sin(a); M.makeTranslation(p.x, p.y, p.z); ctx.albM.setMatrixAt(k, M); }
    ctx.albM.count = 36; ctx.albM.instanceMatrix.needsUpdate = true;
    // течност: + = от тъканта към капиляра (пълнене), − = навън (теч)
    const w = mc.w, rate = 3.5 * clamp(Math.abs(ref) / 3, 0, 4); mc.acc += dt * rate;
    while (mc.acc >= 1 && w.n < w.N) { mc.acc -= 1; const k = w.n++; w.x[k] = mc.R() * 120 - 60; w.a[k] = (mc.R() - 0.5) * 2.4 + (mc.R() < 0.5 ? 0 : Math.PI); w.m[k] = ref >= 0 ? 0 : 2; w.r[k] = ref >= 0 ? 6 + mc.R() * 14 : rc * 0.7; }
    if (mc.acc > 1) mc.acc = 1;
    const vr = 3 + 1.2 * Math.min(6, Math.abs(ref));
    for (let k = w.n - 1; k >= 0; k--) {
      if (w.m[k] === 0) { w.r[k] -= vr * dt; if (w.r[k] <= rc * 0.6) w.m[k] = 1; }
      else if (w.m[k] === 1) { w.x[k] += v * dt; if (w.x[k] > 70) w.m[k] = 9; }
      else { w.r[k] += vr * dt; if (w.r[k] > 22) w.m[k] = 9; }
      if (w.m[k] === 9) { const j = --w.n; w.x[k] = w.x[j]; w.r[k] = w.r[j]; w.a[k] = w.a[j]; w.m[k] = w.m[j]; }
    }
    for (let k = 0; k < w.n; k++) { pathAt(pc, clamp((w.x[k] + 75) / 150, 0, 1) * pc.L, p); p.y += w.r[k] * Math.sin(w.a[k]); p.z += w.r[k] * Math.cos(w.a[k]); M.makeTranslation(p.x, p.y, p.z); ctx.h2oM.setMatrixAt(k, M); }
    ctx.h2oM.count = w.n; ctx.h2oM.instanceMatrix.needsUpdate = true;
    ctx.fibM.userData.U.uPerf.value = fm;
  }
  // етикети по етап (точките са в рамката на тялото → свят)
  function labels(ctx, i, S) {
    if (i === 0) { const nar = ctx.G.cv.clientWidth < 520; lh(ctx); labB(ctx, TX.brain, [0, 80.5, 3]); if (!nar) { labB(ctx, TX.kid, [6.5, 20, 6]); labB(ctx, TX.gut, [2, 13, 12.5]); } labB(ctx, TX.liver, [-7.5, 29, 10]); labB(ctx, TX.skin, [-16, -30, 6]); }
    else if (i === 1) { if (ctx.woundB && ctx.skinU && ctx.skinU.uWo.value > 0) label(ctx, TX.wound, ctx._d.copy(ctx.woundB).add(ctx._c.set(0, 0, 2.2)).applyMatrix4(ctx.gB.matrixWorld)); labB(ctx, TX.ivc, [-2.2, 22, 5.2]); labB(ctx, TX.fv, [-12.3, -32, 4]); lh(ctx); }
    else if (i === 2) { labB(ctx, TX.sinus, [-2.8, 61.2, 2.2]); labB(ctx, TX.vag, [-3.0, 54, 4.5]); labB(ctx, TX.symc, [-3.2, 38, 0.0]); lh(ctx); labB(ctx, TX.skin, [-24, 26, -3]); }
    else if (i === 3) { labB(ctx, TX.kid, [-6.6, 18.5, 2.5]); labB(ctx, TX.adr, [-4.5, 26.8, 2]); labB(ctx, TX.pit, [0, 70.3, 5]); labB(ctx, TX.ure, [-3.6, 10, 3.2]); }
    else if (i === 4) { const m = ctx.gM.matrixWorld; label(ctx, TX.cap, ctx._d.set(-30, 6, 4).applyMatrix4(m)); label(ctx, TX.fib, ctx._d.set(10, 29.5, 20).applyMatrix4(m)); label(ctx, TX.isf, ctx._d.set(28, 10, 10).applyMatrix4(m)); label(ctx, TX.rbcL, ctx._d.set(-55, -7, 3).applyMatrix4(m)); }
    else if (i === 5) { labB(ctx, TX.mus, [-14, -25, 8]); labB(ctx, TX.gut, [6, 10, 12]); labB(ctx, TX.chest, [-9, 44, 11]); lh(ctx); }
    else { if (ctx.ivBags) { const b0 = ctx.ivBags[0].fl.position, b1 = ctx.ivBags[1].fl.position; label(ctx, TX.bagB, ctx._d.set(b0.x, 112, b0.z)); label(ctx, TX.bagC, ctx._d.set(b1.x, 112, b1.z)); } if (ctx.ivSiteW) label(ctx, TX.ivl, ctx._d.copy(ctx.ivSiteW).add(ctx._c.set(0, 3, 0))); lh(ctx); }
  }
  function lh(ctx) { if (ctx.heartW) label(ctx, TX.heart, ctx._d.copy(ctx.heartW)); else labB(ctx, TX.heart, [3, 37, 6]); }
  function legend(ctx, i) {
    const el = ctx.G.cv.closest(".stage-card"), lg = el && el.querySelector(".legend"); if (!lg) return;
    lg.innerHTML = legRows(i).map(([c, l, sh]) => `<span><i class="${sh || "dot"}" style="background:${c}"></i>${TT(l)}</span>`).join("");
  }
  function stats(ctx, i) {
    const S = ctx.S, f0 = v => fx(num(v, 0), 0), f1 = v => fx(num(v, 0), 1);
    if (i === 0) return [[TT(TX.sCO), f1(S.CO) + " L/min"], [TT(TX.sHR), f0(S.HR) + " /min"], [TT(TX.sSV), f0(S.SV) + " mL"], [TT(TX.sV), f0(S.V) + " mL"], [TT(TX.sVu), f0(S.Vu) + " mL"]];
    if (i === 1) return [[TT(TX.sQb), f0(S.Q_bleed) + " mL/min"], [TT(TX.sBled), f0(S.bled) + " mL"], [TT(TX.sV), f0(S.V) + " mL"], [TT(TX.sMSFP), f1(S.MSFP) + " mmHg"], [TT(TX.sSV), f0(S.SV) + " mL"]];
    if (i === 2) return [[TT(TX.sMAP), f0(S.MAP) + " mmHg"], [TT(TX.sPP), f0(S.PP) + " mmHg"], [TT(TX.sHR), f0(S.HR) + " /min"], [TT(TX.sSym), f1(S.symE) + "×"]];
    if (i === 3) return [[TT(TX.sRen), f1(S.Ren) + "× / " + f1(S.Ang) + "×"], [TT(TX.sAld), f1(S.Ald) + "×"], [TT(TX.sADH), f1(S.ADH) + "×"], [TT(TX.sUO), f0(60 * num(S.UO, 0)) + " mL/h"]];
    if (i === 4) return [[TT(TX.sRef), (num(S.refill, 0) >= 0 ? "+" : "−") + fx(Math.abs(num(S.refill, 0)), 1) + " mL/min"], [TT(TX.sPc), f1(S.Pc) + " mmHg"], [TT(TX.sHct), f0(100 * num(S.Hct, 0)) + " %"], [TT(TX.sSc), TT(TX.scC)]];
    if (i === 5) return [[TT(TX.sLac), f1(S.Lac) + " mmol/L"], [TT(TX.sPH), fx(num(S.pH, 7.4), 2)], [TT(TX.sD), fx(num(S.D, 0) / 1000, 1) + " / 7 L"], [TT(TX.sRR), f0(S.RR) + " /min"]];
    return [[TT(TX.sInf), f0(S.Q_bld) + " / " + f0(S.Q_cry) + " mL/min"], [TT(TX.sGiv), f0(S.gB) + " / " + f0(S.gC) + " mL"], [TT(TX.sV), f0(S.V) + " mL"], [TT(TX.sHct), f0(100 * num(S.Hct, 0)) + " %"], [TT(TX.sPhase), TT(TX.ph[clamp(Math.round(num(S.phase, 0)), 0, 4)])]];
  }

  function dispose(ctx) {
    if (!ctx || ctx.dead) return; ctx.dead = true;
    try {
      const G = ctx.G; if (!G) return;
      if (ctx.brainDispose) ctx.brainDispose(); if (ctx.kidDispose) ctx.kidDispose.forEach(f => f());
      G.scene.traverse(o => { if (o.geometry) o.geometry.dispose(); if (o.material) (Array.isArray(o.material) ? o.material : [o.material]).forEach(m => { ["map", "normalMap", "roughnessMap", "metalnessMap", "aoMap"].forEach(k => { if (m[k]) m[k].dispose(); }); m.dispose(); }); });
      if (G.scene.environment) { G.scene.environment.dispose(); G.scene.environment = null; }
      [ctx.msg, ctx.credit, ctx.hud && ctx.hud.d].forEach(el => { if (el) el.remove(); });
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
