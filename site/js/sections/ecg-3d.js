/* ===== ecg: 3D — електроди, стени на сърцето и хексаксиална система. САМО рендерира getState(). =====
   Модели (и в двата режима): тяло — MakeHuman (CC0, m/patient.txt, седнала поза); ребра, стернум, хрущяли — BodyParts3D
   (© DBCLS, CC BY-SA 2.1 JP, m/bp_bone.txt + m/bp_cart.txt; само в „Реалистичен“); сърце — сърцето от ЕКГ (makeRealHeart,
   m/hglb3.txt, „Realistic Human Heart“, neshallads, CC BY 4.0) с материала от ЕКГ.
   Мащаб: 1 единица = 1 cm. Рамка на торса (spec.frames.torso_cm): начало = стерналният ъгъл върху кожата, x = наляво от пациента,
   y = нагоре, z = напред. Електрическа рамка (Frank) → three.js: (x, −y, −z).
   Електродите: (x, y) от spec.electrodes → лъч от оста на торса към кожата (първото пресичане) → дискът „ляга“ по нормалата.
   Крайниковите — на дисталната предмишница и подбедрицата (диагностична ЕКГ, AHA 2007), не по Mason–Likar.
   Стените на сърцето (етапи 4–5): всеки връх на камерите се разпределя по 6 територии (дял на единицата, плавни граници):
   преграда = ивицата по предната IV бразда (граница ЛК/ДК отпред), ДК = свободната стена (маска rv от makeRealHeart),
   ЛК → softmax по посоката на повърхността (нормала + радиален вектор от оста на ЛК) спрямо посоките на стените от spec (inj_u);
   върхът отива към предната (LAD), базалните задни сегменти — към задната. Етикетите на отвежданията стоят там, където
   положителният полюс на отвеждането „гледа“ стената (максимум на cos между посоката на отвеждането и нормалата в територията).
   Коронарните артерии са тръби по бразди, изчислени от геометрията (АВ бразда = горният ръб на камерите, IV бразди = граница ЛК/ДК).
   Камерата: критично затихнала пружина (C¹, точно решение — не зависи от честотата на кадрите), собствено завъртане с пръст.
   Вход: th, M, vz, jx, jy, jz, ph, I…aVF, V1…V9, V3R, V4R, ST_<отв.>, axis, axisClass, quad, isoLead, trans, einth, RR,
   p:{HR, axis, Mq, ST, wall, grp, lr, dex}.
   SEC3D.ecg.mount(wrap, getState) → stop: заменя wrap с поетапен изглед (stageViewer) на същото място. */
(function () {
  "use strict";
  const ID = "ecg";
  const EN = {}, L = (bg, en) => { EN[bg] = en; return bg; };
  const TT = s => (typeof window.T === "function" ? window.T(s) : s);
  const isEN = () => window.PHYS_LANG === "en";
  const fx = (x, d) => { const s = (isFinite(x) ? +x : 0).toFixed(d); return isEN() ? s : s.replace(".", ","); };
  const sg = (x, d) => (x > 0.0005 ? "+" : x < -0.0005 ? "−" : "") + fx(Math.abs(x), d);
  const clamp = (x, a, b) => (x < a ? a : x > b ? b : x);
  const sm = x => (x <= 0 ? 0 : x >= 1 ? 1 : x * x * (3 - 2 * x));
  const win = (u, a, b) => sm((u - a) / (b - a));
  const num = (v, d) => (typeof v === "number" && isFinite(v) ? v : d);
  const wrapR = a => Math.atan2(Math.sin(a), Math.cos(a));
  const D2R = Math.PI / 180;
  const LOW = () => (typeof LOWGPU !== "undefined" && !!LOWGPU) || (typeof navigator !== "undefined" && navigator.maxTouchPoints > 1);   // iPadOS се представя като Mac
  const isReal = () => !(typeof MK !== "undefined" && MK.real === false);
  // критично затихнала пружина: точно решение за постоянна цел → C¹ и независимо от dt
  const SP = x => ({ x, v: 0 });
  function spr(s, g, w, dt) { const y = s.x - g, c = s.v + w * y, e = Math.exp(-w * dt); s.x = g + (y + c * dt) * e; s.v = (s.v - w * c * dt) * e; return s.x; }

  // ---------- цветове (ZC / 3D_API.md; без зелено, жълто, златисто, кремаво) ----------
  const C = { red: "#e03131", blue: "#1c7ed6", vio: "#9c36b5", kv: "#7950f2", org: "#f76707", act: "#e8590c", gray: "#868e96", g2: "#495057", el: "#dee2e6", lm: "#adb5bd", wh: "#f8f9fa", dark: "#343a40", art: "#ff8787" };
  // цвят на всяка територия (код на стената 1…6 от spec.walls): долна, странична, предна, преграда, задна, ДК
  const TC = [null, "#1c7ed6", "#f06595", "#f76707", "#9c36b5", "#7950f2", "#74c0fc"];

  // ---------- геометрия от spec.json (cm, рамка на торса) ----------
  const SA_M = [0, 0.545, 0.108];           // стерналният ъгъл в patient.txt (m): ставата манубриум–тяло (BodyParts3D) по средната линия, върху кожата
  const AXZ = -8.8;                          // оста на торса (средата между гърдите и гърба) в cm
  const HC = [3.5, -9, -7];                  // електричен център на сърцето
  const EL = { V1: [-2.5, -7.5, 0], V2: [2.5, -7.5, 0], V3: [6, -9.3, -0.8], V4: [9.5, -11, -2], V5: [13.5, -11, -5.5], V6: [16, -11, -11],
    V3R: [-6, -9.3, -0.8], V4R: [-9.5, -11, -2], V7: [14, -11, -17], V8: [9, -11, -21], V9: [3, -11, -22.5] };
  // крайници: център на дисталната предмишница/подбедрица (измерен в patient.txt) и посока към кожата
  const LIMB = { RA: [-25.8, -35, 14.7, -0.3, 1, 0.25], LA: [25.8, -35, 14.7, 0.3, 1, 0.25], LL: [26.9, -94.5, 27.4, 0.35, 0, 1], RL: [-26.9, -94.5, 27.4, -0.35, 0, 1] };
  const NAMES = ["RA", "LA", "LL", "RL", "V1", "V2", "V3", "V4", "V5", "V6", "V3R", "V4R", "V7", "V8", "V9"];
  const CHEST = ["V1", "V2", "V3", "V4", "V5", "V6"], XTRA = ["V3R", "V4R", "V7", "V8", "V9"];
  const LL6 = ["I", "II", "III", "aVR", "aVL", "aVF"], TH6 = [0, 60, 120, -150, -30, 90];
  const LTH = { I: 0, II: 60, III: 120, aVR: -150, aVL: -30, aVF: 90 };
  const ALLST = ["I", "II", "III", "aVR", "aVL", "aVF", "V1", "V2", "V3", "V4", "V5", "V6", "V7", "V8", "V9", "V3R", "V4R"];
  const HEXR = 14;                           // радиус на хексаксиса, cm
  const KV = 9;                              // мащаб на вектора на QRS и на проекциите, cm/mV (spec: 4 cm/mV — увеличено, за да се вижда; съотношенията са същите)

  // ---------- текстове (BG → EN) ----------
  const TX = {
    title: L("ЕКГ в 3D: електроди, стени на сърцето и ос", "ECG in 3D: electrodes, walls of the heart and axis"),
    intro: L("Истински модел на човек с ребрата и стернума и сърцето от ЕКГ, в истински мащаб (cm). Електродите са по костните ориентири (AHA 2007). Стените, артериите и хексаксисът са изчислени от геометрията на сърцето.",
      "A real human model with the ribs and sternum and the heart from the ECG topic, at true scale (cm). The electrodes sit on the bony landmarks (AHA 2007). The walls, arteries and hexaxial system are computed from the geometry of the heart."),
    introS: L("Опростен изглед: същото тяло и сърце без ребрата и без отражения от среда. Електродите са по костните ориентири (AHA 2007).",
      "Simplified view: the same body and heart without the ribs and without environment reflections. The electrodes sit on the bony landmarks (AHA 2007)."),
    load: L("Зареждане на модела…", "Loading the model…"),
    gnd: L("RL · земя", "RL · ground"), sa: L("стернален ъгъл", "sternal angle"), ics: L("#. междуребрие", "#th intercostal space"),
    mcl: L("MCL", "MCL"), aal: L("AAL", "AAL"), mal: L("MAL", "MAL"),
    mir: L("V1–V3: огледално", "V1–V3: mirror image"), axl: L("ос #°", "axis #°"),
    credit: L("Тяло: MakeHuman (CC0) · ребра: BodyParts3D © DBCLS, CC BY-SA 2.1 JP", "Body: MakeHuman (CC0) · ribs: BodyParts3D © DBCLS, CC BY-SA 2.1 JP"),
    sLead: L("Отвеждане", "Lead"), sEin: L("I + III − II", "I + III − II"), sTr: L("Преходна зона", "Transition zone"), sV1: L("QRS във V1 / V6", "QRS in V1 / V6"),
    sPos: L("Ниво на V5–V6", "Level of V5–V6"), sPosV: L("като V4 (хоризонтално)", "as V4 (horizontal)"),
    sGrp: L("Група", "Group"), sWall: L("Стена", "Wall"), sArt: L("Артерия", "Artery"), sUp: L("ST↑ най-голямо", "Largest ST↑"), sDn: L("ST↓ най-голямо", "Largest ST↓"),
    sAx: L("Ос (от I и II)", "Axis (from I and II)"), sCl: L("Категория", "Category"), sQ: L("Квадрант", "Quadrant"), sIso: L("Изоелектрично", "Isoelectric"), sIF: L("I / aVF", "I / aVF"),
    sST4R: L("ST във V4R / V8", "ST in V4R / V8"), sHint: L("Увреждане", "Injury"), sHintV: L("избери пресет „Долен STEMI“ или „Преден STEMI“", "choose the “Inferior STEMI” or “Anterior STEMI” preset"), none: L("няма", "none"), mv: L("# mV", "# mV")
  };
  const CLS = { "0": L("норма", "normal"), "-1": L("ляво отклонение", "left deviation"), "1": L("дясно отклонение", "right deviation"), "2": L("екстремна ос", "extreme axis") };
  const QD = ["", "I+, aVF+", "I−, aVF+", "I−, aVF−", "I+, aVF−"];
  const WALLS = [null,
    { bg: L("долна стена", "inferior wall"), leads: ["II", "III", "aVF"], art: "RCA", occ: 0.42, cam: [0.6, 2.4], inj: [-0.08, 0.951, 0.3] },
    { bg: L("странична стена", "lateral wall"), leads: ["I", "aVL", "V5", "V6"], art: "LCx", occ: 0.22, cam: [1.25, 1.62], inj: [0.922, -0.331, 0.2] },
    { bg: L("предна стена", "anterior wall"), leads: ["V3", "V4"], art: "LAD", occ: 0.16, cam: [0.5, 1.5], inj: [0.301, -0.15, -0.942] },
    { bg: L("преграда", "septum"), leads: ["V1", "V2"], art: "LAD", occ: 0.1, cam: [0.02, 1.45], inj: [-0.35, -0.1, -0.931] },
    { bg: L("задна стена", "posterior wall"), leads: ["V7", "V8", "V9"], mir: ["V1", "V2", "V3"], art: "LCx", occ: 0.3, cam: [2.5, 1.62], inj: [0.15, 0.2, 0.968] },
    { bg: L("дясна камера", "right ventricle"), leads: ["V4R", "V3R"], art: "RCA", occ: 0.07, cam: [-0.55, 1.72], inj: [-0.605, 0.655, -0.453] }];
  const ARTS = ["RCA", "LAD", "LCx"];
  // без увреждане (ST = 0) етап 5 обхожда басейните на трите артерии
  const TERR = [{ w: [1, 6], cam: [-0.35, 1.95], t: L("RCA → долна стена и дясна камера", "RCA → inferior wall and right ventricle") },
    { w: [3, 4], cam: [0.3, 1.5], t: L("LAD → предна стена и преграда", "LAD → anterior wall and septum") },
    { w: [2, 5], cam: [1.45, 1.62], t: L("LCx → странична и задна стена", "LCx → lateral and posterior wall") }];
  // етапите — от spec.json (t, short, badge, d)
  const SD = [
    ["Крайникови електроди: RA, LA, LL, RL", "Limb electrodes: RA, LA, LL, RL", "Крайници", "Limbs", "1",
      "Четири електрода дистално на крайниците. RA, LA и LL са върховете на триъгълника на Айнтховен: I (RA → LA), II (RA → LL), III (LA → LL). RL е само заземяване и не влиза в нито едно отвеждане. Във всеки момент I + III = II.",
      "Four electrodes on the distal limbs. RA, LA and LL are the corners of Einthoven's triangle: I (RA → LA), II (RA → LL), III (LA → LL). RL is only a ground and is not part of any lead. At every instant I + III = II."],
    ["Гръдни V1–V6 по костните ориентири", "Chest leads V1–V6 by bony landmarks", "V1–V6", "V1–V6", "2",
      "Напипай стерналния ъгъл → 2. ребро → брой надолу до 4. междуребрие: V1 вдясно и V2 вляво до стернума. V4 е в 5. междуребрие по средноключичната линия, V3 — по средата. V5 (предна) и V6 (средна аксиларна линия) са на нивото на V4.",
      "Palpate the sternal angle → 2nd rib → count down to the 4th intercostal space: V1 right and V2 left of the sternum. V4 is in the 5th intercostal space on the midclavicular line, V3 halfway between. V5 (anterior) and V6 (mid-axillary line) are at the level of V4."],
    ["Десни и задни: V3R, V4R, V7–V9", "Right and posterior: V3R, V4R, V7–V9", "V4R, V7–V9", "V4R, V7–V9", "3",
      "При долен инфаркт се записват десни отвеждания: V4R е в 5. междуребрие по дясната средноключична линия, V3R — огледално на V3. Задната стена се гледа от V7 (задна аксиларна), V8 (под лопатката) и V9 (паравертебрално), на нивото на V6.",
      "In inferior infarction right-sided leads are recorded: V4R is in the 5th intercostal space on the right midclavicular line, V3R mirrors V3. The posterior wall is viewed by V7 (posterior axillary), V8 (below the scapula) and V9 (paravertebral), at the level of V6."],
    ["Отвеждане → стена на сърцето", "Lead → wall of the heart", "Стени", "Walls", "4",
      "Всяко отвеждане гледа стената, към която сочи положителният му полюс. Долна: II, III, aVF. Странична: I, aVL, V5–V6. Предна: V3–V4; преграда: V1–V2. Задна: V7–V9 (огледално V1–V3). Дясна камера: V4R.",
      "Each lead looks at the wall its positive pole points to. Inferior: II, III, aVF. Lateral: I, aVL, V5–V6. Anterior: V3–V4; septum: V1–V2. Posterior: V7–V9 (mirrored in V1–V3). Right ventricle: V4R."],
    ["Запушена артерия → STEMI и реципрочно", "Occluded artery → STEMI and reciprocal", "STEMI", "STEMI", "5",
      "Запушена коронарна артерия → трансмурална исхемия. Токът на увреждане сочи към стената: ST се вдига в отвежданията, които я гледат, и пада в противоположните (реципрочно). RCA → долна и ДК; LAD → предна и преграда; LCx → странична и задна.",
      "An occluded coronary artery → transmural ischaemia. The current of injury points towards the wall: ST rises in the leads that face it and falls in the opposite ones (reciprocal). RCA → inferior and RV; LAD → anterior and septum; LCx → lateral and posterior."],
    ["Хексаксиална система", "Hexaxial reference system", "Хексаксис", "Hexaxial", "6",
      "Шестте крайникови отвеждания минават през центъра на сърцето през 30°: I 0°, aVL −30°, II +60°, aVF +90°, III +120°, aVR −150°. Положителните ъгли са надолу. Норма −30…+90°; ляво отклонение −30…−90°; дясно +90…+180°; екстремна −90…−180°.",
      "The six limb leads pass through the centre of the heart 30° apart: I 0°, aVL −30°, II +60°, aVF +90°, III +120°, aVR −150°. Positive angles point downwards. Normal −30…+90°; left deviation −30…−90°; right +90…+180°; extreme −90…−180°."],
    ["Ос на QRS: I + aVF и изоелектрично", "QRS axis: I + aVF and isoelectric lead", "Ос", "Axis", "7",
      "Средният вектор на QRS се проектира върху всяко отвеждане: A = |V|·cos(θ − θ отв.). I и aVF положителни → норма. Отвеждането с QRS ≈ 0 е перпендикулярно на оста. Най-голям QRS има отвеждането, успоредно на вектора.",
      "The mean QRS vector projects onto every lead: A = |V|·cos(θ − θ lead). I and aVF positive → normal. The lead with QRS ≈ 0 is perpendicular to the axis. The largest QRS is in the lead parallel to the vector."]
  ];
  const STG = SD.map(a => { L(a[0], a[1]); L(a[2], a[3]); L(a[5], a[6]); EN["#. " + a[0]] = "#. " + a[1]; EN["#. " + a[2]] = "#. " + a[3]; EN[a[4] + ". " + a[0]] = a[4] + ". " + a[1]; EN["<span>" + a[4] + "</span>" + a[2]] = "<span>" + a[4] + "</span>" + a[3]; return { t: a[0], short: a[2], badge: a[4], d: a[5] }; });
  // легенда по етап (3–7 реда; само цветове, които са в сцената)
  const LR = {
    el: [C.el, L("електрод, ос на отвеждане (+)", "electrode, lead axis (+)")], gnd: [C.gray, L("RL — земя; отрицателна половина", "RL — ground; negative half")],
    cab: [C.g2, L("кабел", "cable")], act: [C.act, L("възбуждане (по фазата)", "excitation (by phase)")],
    lm: [C.lm, L("ориентир: междуребрие, линия", "landmark: intercostal space, line")], bone: ["#c3c3c8", L("ребра и стернум", "ribs and sternum"), "box"],
    dim: [C.gray, L("вече поставени V1–V6", "V1–V6 already placed")],
    t1: [TC[1], L("долна: II, III, aVF", "inferior: II, III, aVF")], t2: [TC[2], L("странична: I, aVL, V5–V6", "lateral: I, aVL, V5–V6")],
    t3: [TC[3], L("предна: V3–V4", "anterior: V3–V4")], t4: [TC[4], L("преграда: V1–V2", "septum: V1–V2")],
    t5: [TC[5], L("задна: V7–V9", "posterior: V7–V9")], t6: [TC[6], L("дясна камера: V3R, V4R", "right ventricle: V3R, V4R")],
    art: [C.art, L("коронарна артерия на стената", "coronary artery of the wall"), "box"], bas: [C.vio, L("басейн на артерията", "territory of the artery")],
    mir: [C.gray, L("огледален образ (пунктир)", "mirror image (dashed)")],
    stU: [C.red, L("ST↑, увредена стена, ток на увреждане", "ST↑, injured wall, current of injury")], stD: [C.blue, L("ST↓ (реципрочно)", "ST↓ (reciprocal)")],
    occ: [C.art, L("запушена артерия (след запушването — тъмна)", "occluded artery (dark beyond the occlusion)"), "box"],
    nrm: [C.blue, L("норма −30…+90°", "normal −30…+90°")], lft: [C.vio, L("ляво отклонение", "left deviation")], rgt: [C.org, L("дясно отклонение", "right deviation")],
    ext: [C.gray, L("екстремна ос; отрицателен полюс", "extreme axis; negative pole")], pos: [C.el, L("положителен полюс", "positive pole")],
    qrs: [C.red, L("вектор на QRS; проекция > 0", "QRS vector; projection > 0")], neg: [C.blue, L("проекция < 0; норма", "projection < 0; normal")],
    iso: [C.wh, L("изоелектрично отвеждание (⟂)", "isoelectric lead (⟂)")]
  };
  const LEGS = [["el", "gnd", "cab", "act"], ["el", "lm", "bone"], ["el", "dim", "lm", "bone"], ["t1", "t2", "t3", "t4", "t5", "t6", "art"], ["stU", "stD", "occ"], ["pos", "ext", "nrm", "lft", "rgt"], ["qrs", "neg", "lft", "rgt", "ext", "iso"]];
  const LEG5T = ["bas", "art"];   // етап 5 без увреждане: обхождане на басейните
  const legRows = (i, tour) => (i === 4 && tour ? LEG5T : LEGS[i]).filter(k => isReal() || k !== "bone").map(k => LR[k]);
  Object.keys(LR).forEach(k => { const [c, bg, sh] = LR[k], i = `<i class="${sh || "dot"}" style="background:${c}"></i>`; EN[i + bg] = i + EN[bg]; });

  // ---------- MOCK: само докато моделът липсва (имената и формулите от spec.json; норма + бавна вариация) ----------
  const UV = { V1: [-0.642, -0.161, -0.749], V2: [-0.138, -0.208, -0.968], V3: [0.374, 0.045, -0.927], V4: [0.744, 0.248, -0.62], V5: [0.97, 0.194, -0.146], V6: [0.942, 0.151, 0.301], V7: [0.717, 0.137, 0.683], V8: [0.362, 0.132, 0.923], V9: [-0.032, 0.128, 0.991], V3R: [-0.837, 0.026, -0.546], V4R: [-0.924, 0.142, -0.355] };
  const MO = { s: { th: 60, M: 1.2, vz: 0.3, jx: 0, jy: 0, jz: 0, ph: 0 }, t0: 0, last: 0 };
  function proj(x, y, z, p, o, pre) {
    if (p.dex) x = -x; const K = Math.sqrt(3) / 2, I = x, II = x / 2 + K * y; let Lx = { I, II, III: II - I, aVR: -(I + II) / 2, aVL: I - II / 2, aVF: II - I / 2 };
    if (p.lr) Lx = { I: -Lx.I, II: Lx.III, III: Lx.II, aVR: Lx.aVL, aVL: Lx.aVR, aVF: Lx.aVF };
    for (const n in UV) { const u = UV[n]; Lx[n] = x * u[0] + y * u[1] + z * u[2]; }
    for (const n in Lx) o[pre + n] = Lx[n]; return Lx;
  }
  function MOCK() {
    const now = performance.now() / 1000; if (!MO.t0) MO.t0 = MO.last = now;
    const dt = Math.min(0.1, now - MO.last), t = now - MO.t0; MO.last = now;
    const p = { HR: 72, axis: 60 + 75 * Math.sin(t / 7), Mq: 1.2, Qz: 0.3, ST: 0.3, wall: 1 + (Math.floor(t / 10) % 6), grp: 0, lr: 0, dex: 0, Pax: 60, Pamp: 0.15, tau: 0.25 };
    const s = MO.s, a = 1 - Math.exp(-dt / p.tau), w = WALLS[p.wall].inj, wr = x => ((x + 180) % 360 + 360) % 360 - 180;
    s.th = wr(s.th + wr(p.axis - s.th) * a); s.M += (p.Mq - s.M) * a; s.vz += (p.Qz - s.vz) * a;
    s.jx += (p.ST * w[0] - s.jx) * a; s.jy += (p.ST * w[1] - s.jy) * a; s.jz += (p.ST * w[2] - s.jz) * a; s.ph = (s.ph + dt * p.HR / 60) % 1;
    const o = Object.assign({}, s, { p, RR: 60 / p.HR }); o.vx = s.M * Math.cos(s.th * D2R); o.vy = s.M * Math.sin(s.th * D2R);
    const Lq = proj(o.vx, o.vy, s.vz, p, o, ""); proj(s.jx, s.jy, s.jz, p, o, "ST_");
    o.einth = Lq.I + Lq.III - Lq.II; o.axis = Math.atan2(2 * Lq.II - Lq.I, Math.sqrt(3) * Lq.I) / D2R;
    o.axisClass = o.axis >= -30 && o.axis <= 90 ? 0 : o.axis > 90 ? 1 : o.axis >= -90 ? -1 : 2;
    let bi = 0; LL6.forEach((n, k) => { if (Math.abs(Lq[n]) < Math.abs(Lq[LL6[bi]])) bi = k; }); o.isoLead = bi;
    o.quad = Lq.I >= 0 ? (Lq.aVF >= 0 ? 1 : 4) : (Lq.aVF >= 0 ? 2 : 3);
    const V = CHEST.map(n => Lq[n]); let tr = 7; if (V[0] >= 0) tr = 1; else for (let k = 0; k < 5; k++) if (V[k] < 0 && V[k + 1] >= 0) { tr = k + 1 + (-V[k]) / (V[k + 1] - V[k]); break; }
    o.trans = tr; return o;
  }
  function defGet() {
    try {
      const S = window.__S && window.__S[ID], M = window.__M && window.__M[ID];
      if (S && S.s && M && M.derived) { const P = S.full || S.p; return Object.assign({}, S.s, M.derived(S.s, P), { p: P }); }
    } catch (e) { /* пада на MOCK */ }
    return MOCK();
  }

  // ---------- лъч–триъгълник (само при изграждането; без THREE.Raycaster, с груб филтър по центрове) ----------
  function mkCaster(P, I, keep) {
    const nT = I.length / 3, Cn = new Float32Array(nT * 4);
    for (let t = 0; t < nT; t++) {
      const a = I[3 * t] * 3, b = I[3 * t + 1] * 3, c = I[3 * t + 2] * 3;
      const cx = (P[a] + P[b] + P[c]) / 3, cy = (P[a + 1] + P[b + 1] + P[c + 1]) / 3, cz = (P[a + 2] + P[b + 2] + P[c + 2]) / 3;
      let r = 0; for (const v of [a, b, c]) r = Math.max(r, (P[v] - cx) ** 2 + (P[v + 1] - cy) ** 2 + (P[v + 2] - cz) ** 2);
      Cn[4 * t] = cx; Cn[4 * t + 1] = cy; Cn[4 * t + 2] = cz; Cn[4 * t + 3] = r;
    }
    // far = true → най-далечното пресичане (≤ tMax), иначе най-близкото; out = [x, y, z, nx, ny, nz]
    return (o, d, tMax, far, out) => {
      let best = far ? -1 : 1e9, bi = -1;
      for (let t = 0; t < nT; t++) {
        if (keep && !keep(t)) continue;
        const ex = Cn[4 * t] - o[0], ey = Cn[4 * t + 1] - o[1], ez = Cn[4 * t + 2] - o[2], pr = ex * d[0] + ey * d[1] + ez * d[2], r2 = Cn[4 * t + 3];
        if (pr < -2 || pr > tMax + 2) continue;
        if (ex * ex + ey * ey + ez * ez - pr * pr > r2 + 1e-6) continue;
        const a = I[3 * t] * 3, b = I[3 * t + 1] * 3, c = I[3 * t + 2] * 3;
        const e1x = P[b] - P[a], e1y = P[b + 1] - P[a + 1], e1z = P[b + 2] - P[a + 2], e2x = P[c] - P[a], e2y = P[c + 1] - P[a + 1], e2z = P[c + 2] - P[a + 2];
        const px = d[1] * e2z - d[2] * e2y, py = d[2] * e2x - d[0] * e2z, pz = d[0] * e2y - d[1] * e2x, det = e1x * px + e1y * py + e1z * pz;
        if (Math.abs(det) < 1e-12) continue;
        const inv = 1 / det, sx = o[0] - P[a], sy = o[1] - P[a + 1], sz = o[2] - P[a + 2], u = (sx * px + sy * py + sz * pz) * inv;
        if (u < 0 || u > 1) continue;
        const qx = sy * e1z - sz * e1y, qy = sz * e1x - sx * e1z, qz = sx * e1y - sy * e1x, v = (d[0] * qx + d[1] * qy + d[2] * qz) * inv;
        if (v < 0 || u + v > 1) continue;
        const tt = (e2x * qx + e2y * qy + e2z * qz) * inv;
        if (tt < 1e-4 || tt > tMax) continue;
        if (far ? tt > best : tt < best) { best = tt; bi = t; }
      }
      if (bi < 0) return -1;
      const a = I[3 * bi] * 3, b = I[3 * bi + 1] * 3, c = I[3 * bi + 2] * 3;
      const e1x = P[b] - P[a], e1y = P[b + 1] - P[a + 1], e1z = P[b + 2] - P[a + 2], e2x = P[c] - P[a], e2y = P[c + 1] - P[a + 1], e2z = P[c + 2] - P[a + 2];
      let nx = e1y * e2z - e1z * e2y, ny = e1z * e2x - e1x * e2z, nz = e1x * e2y - e1y * e2x; const nl = Math.hypot(nx, ny, nz) || 1, sgn = (nx * d[0] + ny * d[1] + nz * d[2]) >= 0 ? 1 : -1;
      out[0] = o[0] + d[0] * best; out[1] = o[1] + d[1] * best; out[2] = o[2] + d[2] * best; out[3] = sgn * nx / nl; out[4] = sgn * ny / nl; out[5] = sgn * nz / nl;
      return best;
    };
  }

  // ---------- cfg за stageViewer ----------
  function mkCfg(H, id, h) {
    return {
      id, title: TX.title, intro: isReal() ? TX.intro : TX.introS, h: h || 460, dur: 6,
      cam: { r: 230, th: 0.32, phi: 1.5, target: [0, -35, 12], min: 10, max: 400, fov: 38 },
      legend: legRows(0), stages: STG,
      build(G, T, ctx) { build(G, T, ctx, H); },
      update(ctx, i, u, dt, tAbs) { if (!ctx.dead && !H.dead) update(ctx, i, u, dt, tAbs); },
      labels(ctx) { return ctx.dead || !ctx.labOut ? [] : ctx.labOut; },
      stats(ctx, i) { return ctx.dead || !ctx.S ? [] : stats(ctx, i); }
    };
  }

  // ---------- изграждане ----------
  function build(G, T, ctx, H) {
    H.ctx = ctx; ctx.H = H; ctx.G = G; ctx.T = T; if (window.SEC3D && SEC3D[ID]) SEC3D[ID]._ctx = ctx; ctx.get = () => (H.get ? H.get() : defGet());
    (window.__cleanups = window.__cleanups || []).push(() => dispose(ctx));
    if (typeof MK !== "undefined") { try { MK.usedView = typeof curView !== "undefined" ? curView : location.hash; } catch (e) { /* без превключвател */ } }
    const low = ctx.low = LOW(), sc = G.scene, REAL = ctx.real = isReal();
    ctx.narrow = typeof matchMedia === "function" && matchMedia("(max-width:700px)").matches;
    if (low && G.ren && G.ren.setPixelRatio) { const ph = Math.min(screen.width, screen.height) < 600; G.ren.setPixelRatio(Math.min(window.devicePixelRatio || 1, ph ? 1.25 : 1.5)); }   // iPad ≤1,5, телефон ≤1,25
    G.ren.toneMappingExposure = 1.05; G.cam.near = 0.5; G.cam.far = 900; G.cam.updateProjectionMatrix();
    const V = (x, y, z) => new T.Vector3(x, y, z), col = h => LIN(T, h);
    ctx.col = { red: col(C.red), blue: col(C.blue), vio: col(C.vio), kv: col(C.kv), org: col(C.org), gray: col(C.gray), g2: col(C.g2), el: col(C.el), lm: col(C.lm), wh: col(C.wh), dark: col(C.dark), tmp: new T.Color() };
    ctx.tcol = TC.map(h => (h ? col(h) : null));
    // временни обекти (без заемане на памет в кадъра)
    Object.assign(ctx, { _a: V(0, 0, 0), _b: V(0, 0, 0), _c: V(0, 0, 0), _d: V(0, 0, 0), _e: V(0, 0, 0), _y: V(0, 1, 0), _z: V(0, 0, 1), _q: new T.Quaternion(), _q2: new T.Quaternion(), _s: V(1, 1, 1), _m: new T.Matrix4(), hc: V(HC[0], HC[1], HC[2]), _f: V(0, 0, 0), pq: new T.Quaternion(), t1: V(0, 0, 0), t2: V(0, 0, 0), t3: V(0, 0, 0), t4: V(0, 0, 0), t5: V(0, 0, 0), t6: V(0, 0, 0) });
    ctx.S = null; ctx.si = -1; ctx.t0 = 0; ctx.user = false; ctx.dex = 0; ctx.lr = -1; ctx.grpShown = -1; ctx.ok = { body: false, heart: false };
    // камера: [tx, ty, tz, r, th, phi] — пружини
    ctx.cam = [SP(0), SP(-35), SP(12), SP(230), SP(0.32), SP(1.5)];
    ctx.op = { skin: SP(0.6), bone: SP(0.3), hex: SP(0), art: SP(0) };
    ctx.wA = [SP(0), SP(0), SP(0)]; ctx.wB = [SP(0), SP(0), SP(0)]; ctx.wS = [SP(0), SP(0), SP(0), SP(0), SP(0), SP(0)]; ctx.dim = SP(0); ctx.tMode = 0; ctx.legK = -1; ctx.selK = null;
    ctx.vArr = [SP(4.8 * 0.5), SP(-4.8 * 0.866), SP(-1.2)];   // вектор на QRS (cm), пружина по компоненти
    ctx.vInj = [SP(0), SP(0), SP(0)];
    // пулове (InstancedMesh): отсечки и конуси — с дълбочина (D) и винаги отгоре (T)
    const mkPool = (geo, mat, N, ro) => { const m = new T.InstancedMesh(geo, mat, N); m.instanceMatrix.setUsage(T.DynamicDrawUsage); m.instanceColor = new T.InstancedBufferAttribute(new Float32Array(N * 3), 3); m.instanceColor.setUsage(T.DynamicDrawUsage); m.count = 0; m.frustumCulled = false; if (ro) m.renderOrder = ro; sc.add(m); return { m, n: 0, N }; };
    const segGeo = new T.CylinderGeometry(1, 1, 1, low ? 6 : 8, 1), coneGeo = new T.ConeGeometry(1, 1, low ? 10 : 14), discGeo = new T.CylinderGeometry(1.15, 1.15, 0.28, low ? 18 : 28), snapGeo = new T.CylinderGeometry(0.4, 0.4, 0.5, 14);
    const ringGeo = new T.TorusGeometry(1.75, 0.16, 6, low ? 24 : 36), dashGeo = new T.TorusGeometry(2.2, 0.14, 5, 6, Math.PI / 7);
    const mStd = () => new T.MeshStandardMaterial({ color: 0xffffff, roughness: 0.5, metalness: 0.0 });
    const mTop = () => new T.MeshStandardMaterial({ color: 0xffffff, roughness: 0.5, metalness: 0.0, depthTest: false, depthWrite: false, transparent: true });
    ctx.P = {
      segD: mkPool(segGeo, mStd(), 420), segT: mkPool(segGeo, mTop(), 260, 31), coneD: mkPool(coneGeo, mStd(), 40), coneT: mkPool(coneGeo, mTop(), 30, 32),
      disc: mkPool(discGeo, new T.MeshPhysicalMaterial({ color: 0xffffff, roughness: 0.32, clearcoat: low ? 0 : 0.6, clearcoatRoughness: 0.25 }), 16),
      snap: mkPool(snapGeo, new T.MeshStandardMaterial({ color: 0xffffff, roughness: 0.3, metalness: 0.7 }), 16),
      ring: mkPool(ringGeo, mStd(), 16), dash: mkPool(dashGeo, mStd(), 24)
    };
    // хексаксис: сектори (фронтална равнина през центъра на сърцето), квадранти
    const hex = ctx.hex = new T.Group(); sc.add(hex);
    const sect = (a0, len, hx, r0, r1, ro) => { const g = r0 > 0 ? new T.RingGeometry(r0, r1, 4, 1, a0 * D2R, len * D2R) : new T.CircleGeometry(r1, 40, a0 * D2R, len * D2R); const m = new T.Mesh(g, new T.MeshBasicMaterial({ color: LIN(T, hx), transparent: true, opacity: 0, depthTest: false, depthWrite: false, side: T.DoubleSide })); m.renderOrder = ro; hex.add(m); return m; };
    // θ (клинично, + надолу) → ъгъл в three.js α = −θ
    ctx.sec = [sect(-90, 120, C.blue, 0, HEXR, 26), sect(30, 60, C.vio, 0, HEXR, 26), sect(-180, 90, C.org, 0, HEXR, 26), sect(90, 90, C.gray, 0, HEXR, 26)];   // норма, ляво, дясно, екстремна
    ctx.quadM = [null, sect(-90, 90, C.wh, HEXR * 0.25, HEXR * 0.62, 27), sect(-180, 90, C.wh, HEXR * 0.25, HEXR * 0.62, 27), sect(90, 90, C.wh, HEXR * 0.25, HEXR * 0.62, 27), sect(0, 90, C.wh, HEXR * 0.25, HEXR * 0.62, 27)];
    hex.visible = false;
    // етикети (≤ 6), предварително заделени
    ctx.labP = []; for (let k = 0; k < 8; k++) ctx.labP.push(["", V(0, 0, 0)]); ctx.labOut = [];
    // съобщение за зареждане
    const wrapEl = G.cv.parentNode; const msg = document.createElement("div"); msg.style.cssText = "position:absolute;inset:0;display:flex;align-items:center;justify-content:center;color:var(--muted);pointer-events:none;z-index:1"; msg.textContent = TT(TX.load); wrapEl.appendChild(msg); ctx.msg = msg;
    // собствено завъртане/мащаб (камерата е изцяло наша; make3D не вика flyTo)
    bindOrbit(ctx, G.cv);
    // електроди: начални позиции от spec (докато тялото се зареди)
    ctx.E = {}; NAMES.forEach(n => { const p = EL[n] || LIMB[n]; ctx.E[n] = { p: V(p[0], p[1], p[2]), n: V(0, 0, 1), q: new T.Quaternion(), qr: new T.Quaternion() }; });
    ctx.lines = { ics: [], mcl: [], aal: [], mal: [], hz: [], sa: null };
    ctx.cables = [[], []];
    // ---- тяло ----
    const bodyM = new T.Matrix4().makeScale(100, 100, 100).multiply(new T.Matrix4().makeTranslation(-SA_M[0], -SA_M[1], -SA_M[2]));
    ctx.bodyM = bodyM;
    if (typeof MK !== "undefined" && MK.loadMesh) {
      MK.loadMesh(T, "m/patient.txt").then(g0 => { if (ctx.dead) return; loadBody(ctx, T, g0.clone().applyMatrix4(bodyM)); })
        .catch(e => { if (!ctx.dead) { console.warn("ecg-3d: patient", e && e.message); ctx.ok.body = true; done(ctx); } });
      if (REAL) Promise.all(["m/bp_bone.txt", "m/bp_cart.txt"].map(u => MK.loadMesh(T, u))).then(([b, c]) => { if (!ctx.dead) loadBones(ctx, T, b.clone().applyMatrix4(bodyM), c.clone().applyMatrix4(bodyM)); }).catch(e => { if (!ctx.dead) console.warn("ecg-3d: bones", e && e.message); });
    } else { ctx.ok.body = true; }
    // ---- сърце (моделът и материалът от ЕКГ) ----
    if (typeof makeRealHeart === "function") makeRealHeart(G).then(Hh => { if (!ctx.dead) loadHeart(ctx, T, Hh); }).catch(e => { if (!(e && e.dead) && !ctx.dead) { console.warn("ecg-3d: heart", e && e.message); ctx.ok.heart = true; done(ctx); } });
    else ctx.ok.heart = true;
  }
  function done(ctx) {
    if (!ctx.ok.body || !ctx.ok.heart) return;
    if (ctx.msg) { ctx.msg.remove(); ctx.msg = null; }
    const w = ctx.G.cv.parentNode;
    if (w && !w.querySelector(".credit3d.ecgb")) { const c = document.createElement("div"); c.className = "credit3d ecgb"; c.style.bottom = "26px"; c.textContent = TT(TX.credit); w.appendChild(c); if (matchMedia("(max-width:700px)").matches) c.style.setProperty("top", "90px", "important"); }
  }

  // ---------- орбита с пръст / мишка (пише в пружините на камерата и спира автоматичния кадър до следващия етап) ----------
  function bindOrbit(ctx, cv) {
    const pts = new Map(); let pd = 0;
    const dn = e => { pts.set(e.pointerId, [e.clientX, e.clientY]); if (pts.size === 2) { const a = [...pts.values()]; pd = Math.hypot(a[0][0] - a[1][0], a[0][1] - a[1][1]); } };
    const mv = e => {
      if (!pts.has(e.pointerId)) return; const p = pts.get(e.pointerId), c = ctx.cam; ctx.user = true;
      if (pts.size === 1) { c[4].x -= (e.clientX - p[0]) * 0.008; c[5].x = clamp(c[5].x - (e.clientY - p[1]) * 0.008, 0.15, 2.95); c[4].v = c[5].v = 0; }
      pts.set(e.pointerId, [e.clientX, e.clientY]);
      if (pts.size === 2) { const a = [...pts.values()], d = Math.hypot(a[0][0] - a[1][0], a[0][1] - a[1][1]); if (pd && d) { c[3].x = clamp(c[3].x * pd / d, 10, 400); c[3].v = 0; } pd = d; }
    };
    const up = e => { pts.delete(e.pointerId); pd = 0; };
    const wh = e => { ctx.user = true; const c = ctx.cam[3]; c.x = clamp(c.x * (1 + e.deltaY * 0.001), 10, 400); c.v = 0; };
    cv.addEventListener("pointerdown", dn); cv.addEventListener("pointermove", mv); cv.addEventListener("pointerup", up); cv.addEventListener("pointercancel", up); cv.addEventListener("wheel", wh, { passive: true });
    ctx.unbind = () => { cv.removeEventListener("pointerdown", dn); cv.removeEventListener("pointermove", mv); cv.removeEventListener("pointerup", up); cv.removeEventListener("pointercancel", up); cv.removeEventListener("wheel", wh); };
  }

  // ---------- кожа: истинска мрежа (MakeHuman), прозрачност по Френел, фина текстура в „Реалистичен“ ----------
  const NOISE = `float e3h(vec3 p){p=fract(p*.3183099+.1);p*=17.;return fract(p.x*p.y*p.z*(p.x+p.y+p.z));}
float e3n(vec3 x){vec3 i=floor(x),f=fract(x);f=f*f*(3.-2.*f);return mix(mix(mix(e3h(i),e3h(i+vec3(1,0,0)),f.x),mix(e3h(i+vec3(0,1,0)),e3h(i+vec3(1,1,0)),f.x),f.y),mix(mix(e3h(i+vec3(0,0,1)),e3h(i+vec3(1,0,1)),f.x),mix(e3h(i+vec3(0,1,1)),e3h(i+vec3(1,1,1)),f.x),f.y),f.z);}
float e3f(vec3 p){float a=.5,s=0.;for(int i=0;i<4;i++){s+=a*e3n(p);p*=2.07;a*=.5;}return s;}`;
  function skinMat(ctx, T) {
    const REAL = ctx.real, low = ctx.low;
    const m = REAL ? new T.MeshPhysicalMaterial({ vertexColors: true, roughness: 0.58, clearcoat: low ? 0 : 0.12, clearcoatRoughness: 0.5, envMapIntensity: 0.45, sheen: low ? null : new T.Color(0x3a2620), transparent: true, opacity: 0.6, depthWrite: true })
      : new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.85, envMapIntensity: 0.2, transparent: true, opacity: 0.6, depthWrite: true });
    const U = ctx.skinU = { uOp: { value: 0.6 } };
    m.onBeforeCompile = sh => {
      sh.uniforms.uOp = U.uOp;
      sh.vertexShader = sh.vertexShader.replace("#include <common>", "#include <common>\nvarying vec3 vOP;").replace("#include <begin_vertex>", "#include <begin_vertex>\nvOP=position;");
      let f = sh.fragmentShader.replace("#include <common>", "#include <common>\nuniform float uOp;varying vec3 vOP;\n" + NOISE);
      if (REAL) f = f.replace("#include <color_fragment>", `#include <color_fragment>
{bool sk=vColor.r>.25&&vColor.g>.12;if(sk){float m=e3f(vOP*.22),h=e3f(vOP*.09+3.);diffuseColor.rgb*=1.+.10*(m-.5);diffuseColor.rgb=mix(diffuseColor.rgb,diffuseColor.rgb*vec3(1.07,.9,.88),smoothstep(.45,.8,h)*.5);}}`)
        .replace("#include <roughnessmap_fragment>", "#include <roughnessmap_fragment>\nroughnessFactor=clamp(roughnessFactor*(.8+.45*e3n(vOP*.6)),.25,.9);")
        + "";
      if (REAL && !low) f = f.replace("#include <normal_fragment_maps>", `#include <normal_fragment_maps>
{vec3 p=vOP*4.2;float c=e3n(p),dx=e3n(p+vec3(.5,0.,0.))-c,dy=e3n(p+vec3(0.,.5,0.))-c;normal=normalize(normal-vec3(dx,dy,0.)*.08);}`);
      // по-плътна по ръба (Френел) — тялото се чете като обем, без неонов контур
      f = f.replace("#include <output_fragment>", "{float fr=1.-abs(dot(normalize(normal),normalize(vViewPosition)));diffuseColor.a=clamp(uOp+(1.-uOp)*.5*pow(fr,2.2)*step(.01,uOp),0.,1.);}\n#include <output_fragment>");
      sh.fragmentShader = f;
    };
    m.customProgramCacheKey = () => "ecgskin" + (REAL ? 1 : 0) + (low ? 1 : 0);
    return m;
  }
  function loadBody(ctx, T, geo) {
    const sc = ctx.G.scene;
    if (!geo.attributes.normal) geo.computeVertexNormals();
    // предварителен проход само за дълбочина → видим е само най-близкият слой кожа (без „дантела“ от застъпени триъгълници)
    const pre = new T.Mesh(geo, new T.MeshBasicMaterial({ colorWrite: false, depthWrite: true, transparent: true })); pre.renderOrder = 2.5; sc.add(pre); ctx.bodyPre = pre;
    const body = new T.Mesh(geo, skinMat(ctx, T)); body.material.depthFunc = T.LessEqualDepth; body.renderOrder = 3; sc.add(body); ctx.body = body;
    const cast = mkCaster(geo.attributes.position.array, geo.index.array), out = [0, 0, 0, 0, 0, 0];
    const hit = (o, d, far) => { const l = Math.hypot(d[0], d[1], d[2]); const dn = [d[0] / l, d[1] / l, d[2] / l]; return cast(o, dn, 60, !!far, out) > 0 ? out.slice() : null; };
    // гърди и гръб: лъч от оста на торса към (x, z) от spec, първото пресичане (вътре → навън)
    const onSkin = (x, y, z) => hit([0, y, AXZ], [x, 0, z - AXZ]);
    NAMES.forEach(n => {
      const e = ctx.E[n]; let r;
      if (EL[n]) r = onSkin(EL[n][0], EL[n][1], EL[n][2]);
      else { const L0 = LIMB[n]; r = hit([L0[0], L0[1], L0[2]], [L0[3], L0[4], L0[5]]); }
      if (r) { e.p.set(r[0] + r[3] * 0.16, r[1] + r[4] * 0.16, r[2] + r[5] * 0.16); e.n.set(r[3], r[4], r[5]); }
      else e.n.set(e.p.x, 0, e.p.z - AXZ).normalize();
      e.q.setFromUnitVectors(ctx._y, e.n); e.qr.setFromUnitVectors(ctx._z, e.n);
    });
    // ориентири по кожата (повдигнати с 0,25 cm по нормалата)
    const P3 = r => new T.Vector3(r[0] + r[3] * 0.25, r[1] + r[4] * 0.25, r[2] + r[5] * 0.25);
    const sa = onSkin(0, 0, 1); if (sa) ctx.lines.sa = { p: P3(sa), q: new T.Quaternion().setFromUnitVectors(ctx._z, new T.Vector3(sa[3], sa[4], sa[5])) };
    [[-1.5, 2], [-4.5, 3], [-7.5, 4]].forEach(([y, k]) => { const s = []; [[-5.2, -1.6], [1.6, 5.2]].forEach(([a, b]) => { const A = onSkin(a, y, 0), B = onSkin(b, y, 0); if (A && B) s.push([P3(A), P3(B)]); }); ctx.lines.ics.push({ k, y, s }); });
    { const A = onSkin(7.3, -11, -1.6), B = onSkin(11.7, -11, -2.6); ctx.lines.ics5 = A && B ? [P3(A), P3(B)] : null; }
    const vline = (ref, arr) => { for (let y = -2.5; y >= -15.6; y -= 1.45) { const r = onSkin(EL[ref][0], y, EL[ref][2]); if (r) arr.push(P3(r)); } };
    vline("V4", ctx.lines.mcl); vline("V5", ctx.lines.aal); vline("V6", ctx.lines.mal);
    for (let k = 0; k <= 8; k++) { const u = k / 8, a4 = Math.atan2(EL.V4[0], EL.V4[2] - AXZ), a6 = Math.atan2(EL.V6[0], EL.V6[2] - AXZ), a = a4 + (a6 - a4) * u, r = hit([0, -11, AXZ], [Math.sin(a), 0, Math.cos(a)]); if (r) ctx.lines.hz.push(P3(r)); }
    // кабели (само в етап 1): нормално и при разменени RA↔LA
    buildCables(ctx, T);
    ctx.ok.body = true; done(ctx);
  }
  function buildCables(ctx, T) {
    const hub = new T.Vector3(0, -33, 33), mat = new T.MeshPhysicalMaterial({ color: LIN(T, C.g2), roughness: 0.45, clearcoat: ctx.low ? 0 : 0.5 });
    ctx.cabMat = mat;
    const box = new T.Mesh(new T.BoxGeometry(9, 2.4, 4.5), mat); box.position.copy(hub); ctx.G.scene.add(box); ctx.hub = box;
    const conn = { RA: -3.4, LA: 3.4, LL: 1.1, RL: -1.1 };
    for (let sw = 0; sw < 2; sw++) {
      ["RA", "LA", "LL", "RL"].forEach(n => {
        const e = ctx.E[n], cn = sw && (n === "RA" || n === "LA") ? (n === "RA" ? "LA" : "RA") : n;   // при размяна кабелът „LA“ е на дясната ръка
        const end = hub.clone().add(new T.Vector3(conn[cn], -0.6, 2.2)), a = e.p.clone().addScaledVector(e.n, 0.4);
        const leg = e.p.y < -60, m1 = a.clone().addScaledVector(e.n, 2.5);
        const m2 = leg ? new T.Vector3(e.p.x * 0.6, -62, 47) : new T.Vector3((a.x + end.x) * 0.5, (a.y + end.y) * 0.5 - 4, Math.max(a.z, end.z) + 3 + (sw ? (a.x < 0 ? 2 : -2) : 0));
        const cur = new T.CatmullRomCurve3(leg ? [a, m1, m2, end] : [a, m2, end], false, "centripetal");
        const mesh = new T.Mesh(new T.TubeGeometry(cur, ctx.low ? 28 : 44, 0.32, 6, false), mat); mesh.visible = false; ctx.G.scene.add(mesh); ctx.cables[sw].push(mesh);
      });
    }
  }
  function loadBones(ctx, T, gB, gC) {
    const mk = (g, hx, ro, cc) => {
      const m = new T.MeshPhysicalMaterial({ color: LIN(T, hx), roughness: ro, clearcoat: ctx.low ? 0 : cc, clearcoatRoughness: 0.35, envMapIntensity: 0.5, transparent: true, opacity: 0.3, depthWrite: true });
      m.onBeforeCompile = sh => {
        sh.vertexShader = sh.vertexShader.replace("#include <common>", "#include <common>\nvarying vec3 vOP;").replace("#include <begin_vertex>", "#include <begin_vertex>\nvOP=position;");
        sh.fragmentShader = sh.fragmentShader.replace("#include <common>", "#include <common>\nvarying vec3 vOP;\n" + NOISE)
          .replace("#include <color_fragment>", "#include <color_fragment>\n{float n=e3f(vOP*.55),f=e3n(vOP*3.1);diffuseColor.rgb*=.82+.3*n-.06*step(.8,f);}")
          .replace("#include <normal_fragment_maps>", "#include <normal_fragment_maps>\n{vec3 p=vOP*2.3;float c=e3n(p),dx=e3n(p+vec3(.4,0.,0.))-c,dy=e3n(p+vec3(0.,.4,0.))-c;normal=normalize(normal-vec3(dx,dy,0.)*.12);}");
      };
      m.customProgramCacheKey = () => "ecgbone" + hx;
      const me = new T.Mesh(g, m); me.renderOrder = 2; ctx.G.scene.add(me); return me;
    };
    ctx.bones = [mk(gB, "#c3c3c8", 0.6, 0.15), mk(gC, "#b4c0cc", 0.4, 0.45)];   // кост (топло сиво), хрущял (синкаво бял)
  }

  // ---------- сърцето: мащаб, място, тегла на стените, артерии ----------
  function loadHeart(ctx, T, H) {
    const G = ctx.G, sc = G.scene;
    ctx.Hh = H; H.actOn = true;
    // външна група = огледало при декстрокардия (в рамката на тялото); вътрешна = мащаб, наклон, място
    const ho = ctx.heartO = new T.Group(), hg = ctx.heartG = new T.Group(); sc.add(ho); ho.add(hg); hg.add(H.root);
    // моделът на ЕКГ е почти изправен (ос основа→връх ≈ 16° от вертикалата); в гръдния кош оста сочи наляво, надолу и напред:
    // завъртане 28° във фронталната равнина и 17° напред → ≈ 45° наляво, върхът в 5. междуребрие близо до средноключичната линия
    ctx.hq = new T.Quaternion().setFromEuler(new T.Euler(-0.3, 0, 0.49, "XYZ")); const qi = ctx.hq.clone().invert();
    if (!ctx.real) { if (sc.environment) { sc.environment.dispose(); sc.environment = null; } }
    // мащаб: от върха до центъра на аортната клапа ≈ 9,5 cm (дължина на ЛК; основа–връх ≈ 12 cm с предсърдията)
    const apex = H.apex, avC = H.avC, ax = H.ax, e1 = H.e1, e2 = H.e2, Lav = avC.distanceTo(apex);
    const s = ctx.hs = 9.5 / Lav, cM = avC.clone().lerp(apex, 0.38); ctx.cM = cM;
    placeHeart(ctx, 0);
    // център и радиус на камерите и предсърдията (без големите съдове) — за кадъра в етапи 4–5
    { const bb = new T.Box3(), v = new T.Vector3(); H.items.forEach(it => { for (let j = 0; j < it.a.length; j++) if (it.kind[j]) bb.expandByPoint(v.set(it.B[3 * j], it.B[3 * j + 1], it.B[3 * j + 2])); });
      ctx.cB = bb.getCenter(new T.Vector3()); let r2 = 0; H.items.forEach(it => { for (let j = 0; j < it.a.length; j++) if (it.kind[j]) r2 = Math.max(r2, ctx.cB.distanceToSquared(v.set(it.B[3 * j], it.B[3 * j + 1], it.B[3 * j + 2]))); });
      ctx.rB = Math.sqrt(r2) * s; ctx.tgt = new T.Vector3(); }
    // ---- територии на стените: дял на единицата по върховете на камерите (рамка на тялото, без огледалото при декстрокардия) ----
    const Rm = new T.Matrix4().makeRotationFromQuaternion(ctx.hq).elements;
    const rot = (x, y, z, o) => { o[0] = Rm[0] * x + Rm[4] * y + Rm[8] * z; o[1] = Rm[1] * x + Rm[5] * y + Rm[9] * z; o[2] = Rm[2] * x + Rm[6] * y + Rm[10] * z; return o; };
    const nrm3 = a => { const l = Math.hypot(a[0], a[1], a[2]) || 1; return [a[0] / l, a[1] / l, a[2] / l]; };
    const qb = [0, 0, 0];
    // ъгъл около оста на ЛК: предната и задната IV бразда = границите ЛК/ДК (rv = 0,5), както при артериите
    const rvA = new T.Vector3(-0.55, 0, 0.83); rvA.sub(ax.clone().multiplyScalar(rvA.dot(ax))).normalize();
    const fRv = Math.atan2(rvA.dot(e2), rvA.dot(e1)), ca = Math.acos(0.45), rad = f => e1.clone().multiplyScalar(Math.cos(f)).addScaledVector(e2, Math.sin(f));
    let fA = fRv + ca, fP = fRv - ca; if (rad(fA).z < rad(fP).z) { const t = fA; fA = fP; fP = t; }
    const sLV = Math.sign(wrapR(fA - fRv)) || 1, LVarc = 2 * Math.PI - 2 * ca, TW = 0.045;
    // свободната стена на ЛК от предната към задната бразда (AHA, 6 сегмента по 60°, групирани по отвежданията):
    // предна (антериорен) → странична (антеролатерален) → задна (инферолатерален, само базален и среден) → долна (инфериорен)
    const SB = [0.26, 0.52, 0.72], Sx = (t, x0) => sm((t - x0 + TW) / (2 * TW));
    const U = ctx.hU = { uIa: { value: new T.Vector3() }, uIb: { value: new T.Vector3() }, uSa: { value: new T.Vector3() }, uSb: { value: new T.Vector3() },
      uC: { value: TC.slice(1).map(h => LIN(T, h)) }, uRd: { value: LIN(T, C.red) }, uBl: { value: LIN(T, C.blue) }, uDim: { value: 0 } };
    const cen = []; for (let k = 0; k < 6; k++) cen.push([0, 0, 0, 0]);
    const VW = [];   // за котвите на етикетите: [item, j, w(6), qb, g]
    H.items.forEach(it => {
      const n = it.a.length, W0 = new Float32Array(n * 3), W1 = new Float32Array(n * 3), B = it.B, N = it.N;
      for (let j = 0; j < n; j++) {
        if (it.kind[j] !== 2) continue;
        const a = it.a[j], px = B[3 * j] - apex.x - ax.x * a, py = B[3 * j + 1] - apex.y - ax.y * a, pz = B[3 * j + 2] - apex.z - ax.z * a, pr = Math.hypot(px, py, pz) || 1;
        // посока на повърхността: радиален вектор от оста на ЛК + нормала (по-гладко от самата нормала)
        let qx = 0.55 * px / pr + 0.45 * N[3 * j], qy = 0.55 * py / pr + 0.45 * N[3 * j + 1], qz = 0.55 * pz / pr + 0.45 * N[3 * j + 2]; const ql = Math.hypot(qx, qy, qz) || 1;
        rot(qx / ql, qy / ql, qz / ql, qb);
        const rv = it.rv[j], g = it.g[j], band = 1 - Math.abs(rv - 0.5) * 2;
        // преграда: ивицата по предната IV бразда (rv ≈ 0,5 и повърхността гледа напред), без върха
        const mSep = sm((band - 0.12) / 0.4) * sm((qb[2] + 0.05) / 0.5) * sm((g - 0.2) / 0.22);
        const mRV = sm((rv - 0.5) / 0.32) * (1 - mSep), mLV = Math.max(0, 1 - mSep - mRV);
        // ЛК: softmax по посоката (C∞ граници); върхът → предна (LAD), базалните задни → задна
        let t = ((sLV * (it.f[j] - fA)) % (2 * Math.PI) + 2 * Math.PI) % (2 * Math.PI); if (t > LVarc) t = t > LVarc + ca ? 0 : LVarc;
        const tau = t / LVarc, s1 = Sx(tau, SB[0]), s2 = Sx(tau, SB[1]), s3 = Sx(tau, SB[2]);
        const bas = sm((g - 0.32) / 0.2), ap = 1 - sm((g - 0.06) / 0.16);   // задната — само базално/средно; върхът → предна (LAD)
        let wAn = 1 - s1, wLa = s1 - s2 + (s2 - s3) * (1 - bas), wPo = (s2 - s3) * bas, wIn = s3;
        wAn = ap + (1 - ap) * wAn; wLa *= 1 - ap; wPo *= 1 - ap; wIn *= 1 - ap;
        const w = [mLV * wIn, mLV * wLa, mLV * wAn, mSep, mLV * wPo, mRV];
        W0[3 * j] = w[0]; W0[3 * j + 1] = w[1]; W0[3 * j + 2] = w[2]; W1[3 * j] = w[3]; W1[3 * j + 1] = w[4]; W1[3 * j + 2] = w[5];
        for (let k = 0; k < 6; k++) if (w[k] > 0.55) { const c = cen[k]; c[0] += B[3 * j]; c[1] += B[3 * j + 1]; c[2] += B[3 * j + 2]; c[3]++; }
        if ((j & 1) === 0) VW.push([B[3 * j], B[3 * j + 1], B[3 * j + 2], qb[0], qb[1], qb[2], g, w]);
      }
      const geo = it.mesh.geometry; geo.setAttribute("wl0", new T.BufferAttribute(W0, 3)); geo.setAttribute("wl1", new T.BufferAttribute(W1, 3));
      const m = it.mesh.material, prev = m.onBeforeCompile;
      m.onBeforeCompile = (sh, r) => {
        if (prev) prev(sh, r);
        Object.assign(sh.uniforms, U);
        sh.vertexShader = sh.vertexShader.replace("#include <common>", "#include <common>\nattribute vec3 wl0;attribute vec3 wl1;varying vec3 vW0;varying vec3 vW1;").replace("#include <begin_vertex>", "#include <begin_vertex>\nvW0=wl0;vW1=wl1;");
        // тон на територията върху текстурата на миокарда (яркостта на текстурата се запазва), после ST↑ (червено) / ST↓ (синьо)
        sh.fragmentShader = sh.fragmentShader.replace("#include <common>", "#include <common>\nuniform vec3 uC[6];uniform vec3 uIa;uniform vec3 uIb;uniform vec3 uSa;uniform vec3 uSb;uniform vec3 uRd;uniform vec3 uBl;uniform float uDim;varying vec3 vW0;varying vec3 vW1;")
          .replace("#include <emissivemap_fragment>", `#include <emissivemap_fragment>
{vec3 tc=vW0.x*uC[0]+vW0.y*uC[1]+vW0.z*uC[2]+vW1.x*uC[3]+vW1.y*uC[4]+vW1.z*uC[5];float I=clamp(dot(vW0,uIa)+dot(vW1,uIb),0.,1.);
float lu=dot(diffuseColor.rgb,vec3(.299,.587,.114));float ta=clamp(I*2.2,0.,1.)*.42+I*.33;diffuseColor.rgb=mix(diffuseColor.rgb,tc*(.14+2.4*lu)*(.5+.5*I),ta);totalEmissiveRadiance+=tc*I*I*.1;
float st=clamp(dot(vW0,uSa)+dot(vW1,uSb),-1.,1.),sa=abs(st);vec3 sc=mix(uBl,uRd,step(0.,st));diffuseColor.rgb*=1.-uDim*.5*(1.-sa);diffuseColor.rgb=mix(diffuseColor.rgb,sc*(.25+2.3*lu),sa*.72);totalEmissiveRadiance+=sc*sa*.5;}`);
      };
      m.customProgramCacheKey = () => "ecgwall2" + (ctx.real ? 1 : 0);
      if (!ctx.real) { m.clearcoat = 0; m.envMapIntensity = 0.3; m.roughness = 0.82; }
      m.needsUpdate = true;
    });
    // центрове на стените (модел) и камера към всяка стена (посока център → център на стената, рамка на тялото)
    const camOf = v => { const d = nrm3(rot(v[0], v[1], v[2], [0, 0, 0])); return [Math.atan2(d[0], d[2]), clamp(Math.acos(clamp(d[1], -1, 1)), 1.45, 2.35)]; };
    ctx.wallC = cen.map(c => (c[3] ? new T.Vector3(c[0] / c[3], c[1] / c[3], c[2] / c[3]) : cM.clone()));
    const wd = ctx.wallC.map(v => [v.x - cM.x, v.y - cM.y, v.z - cM.z]);
    ctx.wCam = [null].concat(wd.map(camOf));
    ctx.tCam = TERR.map(t => { const a = wd[t.w[0] - 1], b = wd[t.w[1] - 1]; return camOf([a[0] + b[0], a[1] + b[1], a[2] + b[2]]); });
    // котви на отвежданията: точката от територията, към която гледа положителният полюс (максимум на cos)
    const ldir = nm => (LTH[nm] != null ? [Math.cos(LTH[nm] * D2R), -Math.sin(LTH[nm] * D2R), 0] : nrm3([EL[nm][0] - HC[0], EL[nm][1] - HC[1], EL[nm][2] - HC[2]]));
    // мек argmax: среден център на територията с тегло exp(κ·cos) → вътрешна точка, която се мести към посоката; после най-близкият връх
    const GR = { I: [0.5, 0.92], aVL: [0.58, 0.92], V5: [0.1, 0.5], V6: [0.1, 0.5] };   // високостранична (I, aVL) и ниска странична (V5–V6)
    const anchor = (k, d, gr) => {
      let mx = -9; for (let t = 0; t < VW.length; t++) { const v = VW[t]; if (v[7][k - 1] < 0.6) continue; mx = Math.max(mx, v[3] * d[0] + v[4] * d[1] + v[5] * d[2]); }
      if (mx < -8) return null;
      let sw = 0, cx = 0, cy = 0, cz = 0;
      for (let t = 0; t < VW.length; t++) { const v = VW[t], wk = v[7][k - 1]; if (wk < 0.5 || v[6] < gr[0] || v[6] > gr[1]) continue; const e = wk * Math.exp(9 * (v[3] * d[0] + v[4] * d[1] + v[5] * d[2] - mx)); sw += e; cx += e * v[0]; cy += e * v[1]; cz += e * v[2]; }
      if (!sw) return null; cx /= sw; cy /= sw; cz /= sw;
      let bd = 1e9, bv = null;
      for (let t = 0; t < VW.length; t++) { const v = VW[t]; if (v[7][k - 1] < 0.5) continue; const dd = (v[0] - cx) ** 2 + (v[1] - cy) ** 2 + (v[2] - cz) ** 2 - 0.02 * (v[3] * (cx - cM.x) + v[4] * (cy - cM.y) + v[5] * (cz - cM.z)); if (dd < bd) { bd = dd; bv = v; } }
      return bv;
    };
    ctx.leadA = {}; ctx.wallG = [null];
    for (let k = 1; k <= 6; k++) {
      const Wk = WALLS[k], gs = [], list = Wk.leads.map(nm => [nm, ldir(nm), nm]);
      if (Wk.mir) { const d = ldir("V2"); list.push([TX.mir, [-d[0], -d[1], -d[2]], null]); }
      list.forEach(([txt, d, nm]) => {
        const v = anchor(k, d, (nm && GR[nm]) || [0.1, 0.92]); if (!v) return;
        const a = new T.Vector3(v[0], v[1], v[2]), q = new T.Vector3(v[3], v[4], v[5]), dir = new T.Vector3(d[0], d[1], d[2]);
        if (nm) ctx.leadA[nm] = { a, q, k };
        const near = nm && gs.find(o => o.lead && o.a.distanceTo(a) * s < 1.4);
        if (near) { near.txt += ", " + txt; near.dirs.push(dir); }
        else gs.push({ txt, a, q, dirs: nm ? [dir] : [], lead: !!nm, mir: !nm });
      });
      ctx.wallG.push(gs);
    }
    // коронарни артерии (тръби по браздите)
    buildArteries(ctx, T, H);
    // точка на артерията, най-близка до центъра на всяка стена (за етикета ѝ)
    ctx.artU = [0]; const tp = new T.Vector3();
    for (let k = 1; k <= 6; k++) { const A = ctx.arts[WALLS[k].art]; let bu = 0.5, bd = 1e9; if (A) for (let t = 0; t <= 40; t++) { A.cur.getPointAt(t / 40, tp); const d = tp.distanceToSquared(ctx.wallC[k - 1]); if (d < bd) { bd = d; bu = t / 40; } } ctx.artU.push(bu); }
    ctx.ok.heart = true; done(ctx);
  }
  function placeHeart(ctx, dex) {
    const hg = ctx.heartG, s = ctx.hs, sx = dex ? -1 : 1, p = ctx.cM.clone().multiplyScalar(s).applyQuaternion(ctx.hq);
    hg.quaternion.copy(ctx.hq); hg.scale.setScalar(s); hg.position.set(HC[0] - p.x, HC[1] - p.y, HC[2] - p.z);
    ctx.heartO.scale.set(sx, 1, 1); ctx.heartO.updateMatrixWorld(true); ctx.hc.set(sx * HC[0], HC[1], HC[2]); ctx.hex.position.copy(ctx.hc); ctx.dex = dex;
  }
  function buildArteries(ctx, T, H) {
    const apex = H.apex, ax = H.ax, e1 = H.e1, e2 = H.e2, s = ctx.hs;
    // всички триъгълници на камерите (поне един връх kind = 2) в една рамка
    const its = H.items; let nv = 0, nt = 0; its.forEach(it => { nv += it.a.length; nt += it.mesh.geometry.index.count / 3; });
    const P = new Float32Array(nv * 3), I = new Uint32Array(nt * 3), K = new Uint8Array(nv); let ov = 0, ot = 0;
    its.forEach(it => { P.set(it.B, ov * 3); K.set(it.kind, ov); const ix = it.mesh.geometry.index.array; for (let k = 0; k < ix.length; k++) I[ot * 3 + k] = ix[k] + ov; ov += it.a.length; ot += ix.length / 3; });
    const cast = mkCaster(P, I, t => K[I[3 * t]] === 2 || K[I[3 * t + 1]] === 2 || K[I[3 * t + 2]] === 2), out = [0, 0, 0, 0, 0, 0];
    // горният ръб на камерите (АВ бразда) по ъгъл около оста на ЛК, 72 бина
    const NB = 72, top = new Float32Array(NB).fill(-1e9);
    its.forEach(it => { for (let j = 0; j < it.a.length; j++) if (it.kind[j] === 2 && it.r[j] > 0.4) { const b = ((Math.floor((it.f[j] + Math.PI) / (2 * Math.PI) * NB) % NB) + NB) % NB; if (it.a[j] > top[b]) top[b] = it.a[j]; } });
    const tops = new Float32Array(NB); for (let b = 0; b < NB; b++) { let sum = 0, c = 0; for (let k = -3; k <= 3; k++) { const v = top[(b + k + NB) % NB]; if (v > -1e8) { sum += v; c++; } } tops[b] = c ? sum / c : 0; }
    const aTop = f => { const x = ((f + Math.PI) / (2 * Math.PI) * NB) % NB, b0 = ((Math.floor(x) % NB) + NB) % NB, w = x - Math.floor(x); return tops[b0] * (1 - w) + tops[(b0 + 1) % NB] * w; };
    const rvD = new T.Vector3(-0.55, 0, 0.83); rvD.sub(ax.clone().multiplyScalar(rvD.dot(ax))).normalize();
    const fRv = Math.atan2(rvD.dot(e2), rvD.dot(e1)), ca = Math.acos(0.45), radial = f => e1.clone().multiplyScalar(Math.cos(f)).addScaledVector(e2, Math.sin(f));
    let fA = fRv + ca, fP = fRv - ca; if (radial(fA).z < radial(fP).z) { const t = fA; fA = fP; fP = t; }     // предната IV бразда е по-напред
    const sLV = Math.sign(wrapR(fA - fRv)) || 1, dl = 0.12;                                           // посока към ЛК от предната бразда
    const pt = (a, f) => { const o = apex.clone().addScaledVector(ax, a), d = radial(f); const r = cast([o.x, o.y, o.z], [d.x, d.y, d.z], 5, true, out); return r > 0 ? new T.Vector3(out[0], out[1], out[2]).addScaledVector(d, 0.07) : null; };
    const path = arr => arr.filter(Boolean);
    const LAD = [], LCX = [], RCA = [];
    const a0 = aTop(fA) - dl; for (let k = 0; k <= 12; k++) { const u = k / 12; LAD.push(pt(a0 + (0.06 * H.Lp - a0) * u, fA + sLV * 0.14 * u)); }
    for (let k = 0; k <= 12; k++) { const f = fA + sLV * (0.18 + 2.05 * k / 12); LCX.push(pt(aTop(f) - dl, f)); }
    const arc = 2 * ca; for (let k = 0; k <= 12; k++) { const f = fA - sLV * (0.42 + (arc - 0.42) * k / 12); RCA.push(pt(aTop(f) - dl, f)); }
    const aP = aTop(fP) - dl; for (let k = 1; k <= 6; k++) { const u = k / 6; RCA.push(pt(aP + (0.36 * H.Lp - aP) * u, fP + sLV * 0.06 * u)); }
    ctx.arts = {};
    [["LAD", path(LAD), 0.21], ["LCx", path(LCX), 0.19], ["RCA", path(RCA), 0.22]].forEach(([nm, pts, rc]) => {
      if (pts.length < 4) return;
      const cur = new T.CatmullRomCurve3(pts, false, "centripetal"), ts = ctx.low ? 64 : 110, geo = new T.TubeGeometry(cur, ts, rc / s, ctx.low ? 6 : 8, false);
      const au = new Float32Array(geo.attributes.position.count), rs = (ctx.low ? 6 : 8) + 1; for (let i = 0; i < au.length; i++) au[i] = Math.floor(i / rs) / ts;
      geo.setAttribute("au", new T.BufferAttribute(au, 1));
      const U = { uOcc: { value: 2 } };
      const m = new T.MeshPhysicalMaterial({ color: LIN(T, C.art), roughness: 0.38, clearcoat: ctx.low ? 0 : 0.7, clearcoatRoughness: 0.2, transparent: true, opacity: 0, envMapIntensity: 0.8 });
      m.onBeforeCompile = sh => {
        sh.uniforms.uOcc = U.uOcc;
        sh.vertexShader = sh.vertexShader.replace("#include <common>", "#include <common>\nattribute float au;varying float vAu;").replace("#include <begin_vertex>", "#include <begin_vertex>\nvAu=au;");
        sh.fragmentShader = sh.fragmentShader.replace("#include <common>", "#include <common>\nuniform float uOcc;varying float vAu;").replace("#include <color_fragment>", "#include <color_fragment>\ndiffuseColor.rgb*=mix(1.,.2,smoothstep(uOcc-.004,uOcc+.004,vAu));");
      };
      m.customProgramCacheKey = () => "ecgart";
      const me = new T.Mesh(geo, m); me.visible = false; me.renderOrder = 1; ctx.heartG.add(me);
      const plug = new T.Mesh(new T.SphereGeometry(rc * 1.45 / s, 14, 10), new T.MeshPhysicalMaterial({ color: LIN(T, C.dark), roughness: 0.5, transparent: true, opacity: 0 })); plug.visible = false; ctx.heartG.add(plug);
      ctx.arts[nm] = { mesh: me, U, cur, plug };
    });
  }

  // ---------- кадър ----------
  const camW = 3.0;   // ω на пружината на камерата (rad/s): ≈1,5 s до целта
  function update(ctx, i, u, dt, tAbs) {
    const G = ctx.G, T = ctx.T, cv = G.cv, ren = G.ren;
    // размер: правим го тук, за да не вика make3D собствената си камера
    const w = cv.clientWidth, h = cv.clientHeight; if (w && h && (ren._w !== w || ren._h !== h)) { ren.setSize(w, h, false); G.cam.aspect = w / h; G.cam.updateProjectionMatrix(); ren._w = w; ren._h = h; }
    const S = ctx.S = ctx.get() || {}, p = S.p || {};
    if (i !== ctx.si) { ctx.si = i; ctx.t0 = tAbs; ctx.user = false; }
    ctx.tAbs = tAbs; const ts = tAbs - ctx.t0, dex = num(p.dex, 0) > 0.5 ? 1 : 0, lr = num(p.lr, 0) > 0.5 ? 1 : 0;
    if (ctx.heartG && dex !== ctx.dex) placeHeart(ctx, dex);
    const sx = dex ? -1 : 1, HR = num(p.HR, 72), RR = num(S.RR, 60 / HR), ph = num(S.ph, 0);
    // възбуждане по фазата (makeRealHeart): P от началото на цикъла, QRS след PR = 0,16 s; в етапи 4–5 е изключено (цветът е за стените)
    const wallSt = i === 3 || i === 4;
    if (ctx.Hh && (!wallSt || ctx.Hh.actOn)) { ctx.Hh.actOn = !wallSt; ctx.Hh.showAct({ pT: ph * RR, vT: ph * RR - 0.16, fib: false, now: tAbs }); }
    // група / стена
    const grpP = Math.round(num(p.grp, 0)), wallP = Math.round(num(p.wall, 0)), selK = grpP * 10 + wallP;
    if (selK !== ctx.selK) { if (ctx.selK != null) ctx.user = false; ctx.selK = selK; }   // нов избор → камерата пак следва стената
    // етап 4: избраната група; иначе тази на увредената стена; иначе обхождане на шестте стени през 4 s
    const grp = i === 3 ? (grpP >= 1 && grpP <= 6 ? grpP : wallP >= 1 && wallP <= 6 ? wallP : 1 + (Math.floor(ts / 4) % 6)) : 0;
    const STm = num(p.ST, 0), wall = i === 4 && STm > 0.02 ? (wallP >= 1 && wallP <= 6 ? wallP : 0) : 0, tour = i === 4 && !wall ? Math.floor(ts / 4) % 3 : -1;
    ctx.grp = grp; ctx.wall = wall; ctx.tour = tour;
    const lk = i * 10 + (tour >= 0 ? 1 : 0); if (lk !== ctx.legK) { ctx.legK = lk; legend(ctx, i); }
    // прозрачности по етап: в етапи 4–5 тялото, ребрата и електродите изчезват — остава само сърцето
    const op = ctx.op, w4 = 4;
    const wF = wallSt ? 7 : w4;   // към етапи 4–5 тялото изчезва по-бързо
    spr(op.skin, [0.6, 0.4, 0.45, 0, 0, 0.07, 0.07][i], wF, dt); spr(op.bone, [0.3, 0.92, 0.6, 0, 0, 0, 0][i], wF, dt);
    spr(op.hex, i >= 5 ? 1 : 0, w4, dt); spr(op.art, wallSt ? 1 : 0, w4, dt);
    const skOn = op.skin.x > 0.004;
    if (ctx.skinU) ctx.skinU.uOp.value = op.skin.x;
    if (ctx.body) { ctx.body.visible = skOn; ctx.bodyPre.visible = skOn; }
    if (ctx.bones) ctx.bones.forEach(b => { b.material.opacity = op.bone.x; b.visible = op.bone.x > 0.01; });
    // територии: етап 4 — всичките в своя цвят (приглушени), избраната ярко; етап 5 без увреждане — басейнът на артерията (виолетово)
    const mode = i === 4 && tour >= 0 ? 2 : i === 3 ? 1 : 0;
    let imax = 0; for (let k = 0; k < 6; k++) imax = Math.max(imax, (k < 3 ? ctx.wA[k] : ctx.wB[k - 3]).x);
    if (ctx.hU && mode && mode !== ctx.tMode && imax < 0.03) { ctx.tMode = mode; ctx.hU.uC.value.forEach((c, k) => c.copy(mode === 2 ? ctx.col.vio : ctx.tcol[k + 1])); }
    for (let k = 0; k < 6; k++) {
      const ok = mode && mode === ctx.tMode, g = !ok ? 0 : mode === 1 ? (grp === k + 1 ? 1 : 0.3) : TERR[tour].w.indexOf(k + 1) >= 0 ? 0.7 : 0;
      spr(k < 3 ? ctx.wA[k] : ctx.wB[k - 3], g, 5, dt);
      // етап 5 с увреждане: увредената стена (p.wall) — червено ∝ най-голямото ST↑ в отвежданията ѝ;
      // всяка друга стена, чиито отвеждания показват ST↓, — синьо ∝ най-голямото ST↓ (реципрочно)
      let v = 0; if (i === 4 && wall) { const Ls = WALLS[k + 1].leads, up = wall === k + 1; for (let m = 0; m < Ls.length; m++) { const x = num(S["ST_" + Ls[m]], 0); if (up ? x > v : x < v) v = x; } }
      const av = sm((Math.abs(v) - 0.03) / 0.22);
      spr(ctx.wS[k], v > 0 ? av * (0.72 + 0.28 * Math.sin(tAbs * 2 * Math.PI / 1.3)) : -av, 5, dt);
    }
    if (ctx.hU) {
      const d = ctx.dbgW, U = ctx.hU;
      if (d) { U.uIa.value.set(d[0], d[1], d[2]); U.uIb.value.set(d[3], d[4], d[5]); } else { U.uIa.value.set(ctx.wA[0].x, ctx.wA[1].x, ctx.wA[2].x); U.uIb.value.set(ctx.wB[0].x, ctx.wB[1].x, ctx.wB[2].x); }
      U.uSa.value.set(ctx.wS[0].x, ctx.wS[1].x, ctx.wS[2].x); U.uSb.value.set(ctx.wS[3].x, ctx.wS[4].x, ctx.wS[5].x);
      U.uDim.value = spr(ctx.dim, i === 4 && wall ? 1 : 0, 4, dt);   // етап 5: останалото сърце по-тъмно, за да се отличи увредената стена
    }
    // артерия на групата/стената
    const aw = i === 3 ? grp : wall, artN = aw ? WALLS[aw].art : tour >= 0 ? ARTS[tour] : null;
    if (ctx.arts) ARTS.forEach(n => {
      const A = ctx.arts[n]; if (!A) return; const on = n === artN && op.art.x > 0.02;
      A.mesh.visible = on; A.mesh.material.opacity = op.art.x; A.plug.visible = on && !!wall; A.plug.material.opacity = op.art.x;
      if (on) { const oc = wall ? WALLS[aw].occ : 2; A.U.uOcc.value = oc; if (oc < 1.5) A.cur.getPointAt(oc, A.plug.position); }
    });
    // кабели (етап 1)
    const cabOn = i === 0 && ctx.cables[0].length;
    if (i < 5) { ctx.hex.visible = false; }
    if (ctx.cables[0].length) { for (let k = 0; k < 4; k++) { ctx.cables[0][k].visible = cabOn && !lr; ctx.cables[1][k].visible = cabOn && !!lr; } ctx.hub.visible = !!cabOn; }
    // ---- пулове ----
    const P = ctx.P; for (const k in P) P[k].n = 0;
    const lab = ctx.labOut; lab.length = 0; ctx.nl = 0;
    electrodes(ctx, i, u, lr);
    if (i === 0) stage1(ctx, u, lr, S);
    else if (i === 1) stage2(ctx, u);
    else if (i === 2) stage3(ctx, u);
    else if (i === 3) stage4(ctx, grp, sx);
    else if (i === 4) stage5(ctx, wall, S, sx, dt);
    else stageHex(ctx, i, u, S, sx, ph, RR, dt);
    for (const k in P) { const q = P[k]; q.m.count = q.n; q.m.instanceMatrix.needsUpdate = true; q.m.instanceColor.needsUpdate = true; }
    camera(ctx, i, u, dt, grp, wall, sx);
  }
  // ---- примитиви (пишат в пуловете; без нови обекти; собствени временни t1…t6 — извикващите ползват _a…_f) ----
  function seg(ctx, pool, a, b, r, col) {
    const P = ctx.P[pool]; if (P.n >= P.N) return; const d = ctx.t1.subVectors(b, a), L = d.length(); if (L < 1e-3) return; d.divideScalar(L);
    ctx.pq.setFromUnitVectors(ctx._y, d); ctx.t2.addVectors(a, b).multiplyScalar(0.5); ctx._s.set(r, L, r); ctx._m.compose(ctx.t2, ctx.pq, ctx._s);
    P.m.setMatrixAt(P.n, ctx._m); P.m.setColorAt(P.n, col); P.n++;
  }
  function dashed(ctx, pool, a, b, r, col, dl) {
    const L = a.distanceTo(b), n = Math.max(1, Math.round(L / dl)); for (let k = 0; k < n; k++) { ctx.t3.lerpVectors(a, b, k / n); ctx.t4.lerpVectors(a, b, (k + 0.55) / n); seg(ctx, pool, ctx.t3, ctx.t4, r, col); }
  }
  function polyD(ctx, pts, r, col, upto) {   // пунктир по точки върху кожата (до u ∈ [0,1])
    const n = pts.length - 1; if (n < 1) return; const m = upto * n;
    for (let k = 0; k < n && k < m; k++) { const f = Math.min(1, m - k) * 0.55; ctx.t4.lerpVectors(pts[k], pts[k + 1], f); seg(ctx, "segD", pts[k], ctx.t4, r, col); }
  }
  function cone(ctx, pool, base, dir, len, rad, col) {
    const P = ctx.P[pool]; if (P.n >= P.N) return; ctx.pq.setFromUnitVectors(ctx._y, dir); ctx.t2.copy(base).addScaledVector(dir, len / 2); ctx._s.set(rad, len, rad); ctx._m.compose(ctx.t2, ctx.pq, ctx._s);
    P.m.setMatrixAt(P.n, ctx._m); P.m.setColorAt(P.n, col); P.n++;
  }
  function arrow(ctx, pool, a, b, r, col) {   // a → b; върхът е конус
    const d = ctx.t5.subVectors(b, a), L = d.length(); if (L < 0.05) return; d.divideScalar(L); const hl = Math.min(L * 0.45, r * 6.5);
    ctx.t6.copy(b).addScaledVector(d, -hl); seg(ctx, pool === "T" ? "segT" : "segD", a, ctx.t6, r, col);
    cone(ctx, pool === "T" ? "coneT" : "coneD", ctx.t6, d, hl, r * 2.6, col);
  }
  function put(ctx, name, pool, pos, q, sc, col) { const P = ctx.P[pool]; if (P.n >= P.N) return; ctx._s.set(sc, sc, sc); ctx._m.compose(pos, q, ctx._s); P.m.setMatrixAt(P.n, ctx._m); P.m.setColorAt(P.n, col); P.n++; }
  function label(ctx, txt, pos, dx, dy, dz) { if (ctx.nl >= 6) return; const L0 = ctx.labP[ctx.nl++]; L0[0] = txt; L0[1].copy(pos); if (dx != null) L0[1].x += dx, L0[1].y += dy, L0[1].z += dz; ctx.labOut.push(L0); }
  const faces = (ctx, e) => ctx.t1.subVectors(ctx.G.cam.position, e.p).dot(e.n) > 0;   // електродът е към камерата
  const elLab = (ctx, n, txt) => { const e = ctx.E[n]; if (!faces(ctx, e)) return; ctx._a.copy(e.p).addScaledVector(e.n, 2.6); label(ctx, txt || n, ctx._a); };

  // ---- електроди: кацане (0,4–0,6 s по нормалата от 3 cm), цвят по етап ----
  function landU(i, u, n) {
    const lim = { RA: [0.04, 0.13], LA: [0.13, 0.22], LL: [0.22, 0.31], RL: [0.31, 0.4] }, ch = { V1: [0.36, 0.44], V2: [0.44, 0.52], V4: [0.62, 0.7], V3: [0.7, 0.78], V5: [0.84, 0.9], V6: [0.9, 0.96] },
      xt = { V3R: [0.1, 0.2], V4R: [0.22, 0.32], V7: [0.6, 0.68], V8: [0.7, 0.78], V9: [0.8, 0.88] };
    if (lim[n]) return i === 0 ? win(u, lim[n][0], lim[n][1]) : 1;
    if (ch[n]) return i === 0 ? 0 : i === 1 ? win(u, ch[n][0], ch[n][1]) : 1;
    if (xt[n]) return i < 2 || i > 4 ? 0 : i === 2 ? win(u, xt[n][0], xt[n][1]) : 1;
    return 1;
  }
  function electrodes(ctx, i, u, lr) {
    if (i === 3 || i === 4) return;   // етапи 4–5: само сърцето
    const col = ctx.col;
    NAMES.forEach(n => {
      const e = ctx.E[n], k = i >= 5 ? 0 : landU(i, u, n); if (k <= 0) return;
      const pos = ctx._a.copy(e.p).addScaledVector(e.n, 3 * (1 - k));
      let c = col.el;
      if ((i === 2 && CHEST.indexOf(n) >= 0) || i >= 5) c = col.gray;
      const sc = i === 0 || n.charAt(0) !== "V" ? 1.15 : 1;
      put(ctx, n, "disc", pos, e.q, sc, c);
      ctx._b.copy(pos).addScaledVector(e.n, 0.2); put(ctx, n, "snap", ctx._b, e.q, sc, col.g2);
      if (n === "RL" && i === 0 && k >= 1) {   // земя: пунктирен пръстен
        for (let d = 0; d < 7; d++) { ctx._q2.setFromAxisAngle(ctx._z, d * 2 * Math.PI / 7); ctx._q.copy(e.qr).multiply(ctx._q2); ctx._b.copy(pos).addScaledVector(e.n, 0.1); put(ctx, n, "dash", ctx._b, ctx._q, 1, col.gray); }
      }
    });
  }
  // ---- етап 1: крайниковите и триъгълникът на Айнтховен ----
  function stage1(ctx, u, lr, S) {
    const E = ctx.E, col = ctx.col, RA = E.RA.p, LA = E.LA.p, LL = E.LL.p;
    // при размяна RA↔LA: електродът на дясната ръка е отрицателният на I само по име → страните тръгват от физическите места на кабелите
    const pRA = lr ? LA : RA, pLA = lr ? RA : LA;
    const sides = [["I", pRA, pLA, 0.5, 0.62], ["II", pRA, LL, 0.62, 0.74], ["III", pLA, LL, 0.74, 0.86]];
    sides.forEach(([nm, a, b, t0, t1]) => {
      const k = win(u, t0, t1); if (k <= 0) return;
      ctx._c.lerpVectors(a, b, k); arrow(ctx, "D", a, ctx._c, 0.55, col.el);
    });
    if (u < 0.5) { elLab(ctx, "RA", lr ? "<span style='color:" + C.red + "'>LA</span>" : "RA"); elLab(ctx, "LA", lr ? "<span style='color:" + C.red + "'>RA</span>" : "LA"); if (landU(0, u, "LL") > 0) elLab(ctx, "LL"); if (landU(0, u, "RL") > 0) elLab(ctx, "RL", TT(TX.gnd)); }
    else {
      elLab(ctx, "RL", TT(TX.gnd));
      sides.forEach(([nm, a, b, t0]) => { if (u > t0 + 0.04) { ctx._b.lerpVectors(a, b, 0.5); label(ctx, nm + " " + sg(num(S[nm], 0), 2), ctx._b, 0, nm === "I" ? 3 : 0, 0); } });
    }
  }
  // ---- етап 2: V1–V6 по ориентирите ----
  function stage2(ctx, u) {
    const col = ctx.col, Ln = ctx.lines;
    if (Ln.sa) { const k = 1 + 0.35 * Math.sin(Math.min(1, u / 0.3) * Math.PI * 3); put(ctx, "sa", "ring", Ln.sa.p, Ln.sa.q, u < 0.3 ? k : 0.8, u < 0.3 ? col.wh : col.lm); }
    Ln.ics.forEach((L0, k) => { const a = win(u, 0.1 + k * 0.08, 0.16 + k * 0.08); if (a <= 0) return; ctx.col.tmp.copy(col.lm).lerp(col.wh, sm(1 - Math.abs(u - (0.17 + k * 0.08)) / 0.08)); L0.s.forEach(([A, B]) => seg(ctx, "segD", A, B, 0.14, ctx.col.tmp)); });
    if (Ln.ics5 && u > 0.6) seg(ctx, "segD", Ln.ics5[0], Ln.ics5[1], 0.14, col.lm);
    const vl = win(u, 0.5, 0.62); if (vl > 0) { polyD(ctx, Ln.mcl, 0.16, col.lm, vl); polyD(ctx, Ln.aal, 0.16, col.lm, vl); polyD(ctx, Ln.mal, 0.16, col.lm, vl); }
    const hz = win(u, 0.78, 0.86); if (hz > 0) polyD(ctx, Ln.hz, 0.16, col.wh, hz);
    // етикети (≤ 6): ориентирите, докато електродите кацат, после V1–V6
    if (u < 0.36) { if (Ln.sa) label(ctx, TT(TX.sa), Ln.sa.p, 0, 2.6, 0); Ln.ics.forEach((L0, k) => { if (u > 0.12 + k * 0.08 && L0.s[1]) label(ctx, TT(TX.ics).replace("#", L0.k), L0.s[1][1], 3.5, 0, 0); }); }
    else {
      let n = 0; ["V1", "V2", "V4", "V3", "V5", "V6"].forEach(v => { if (landU(1, u, v) > 0.5) { elLab(ctx, v); n++; } });
      if (u > 0.52 && u < 0.62 + 0.01 && n < 4) { const m = Ln.mcl, a = Ln.aal, l = Ln.mal; if (m.length) label(ctx, TX.mcl, m[m.length - 1], 0, -1.8, 0); if (a.length) label(ctx, TX.aal, a[a.length - 1], 0, -1.8, 0); if (l.length) label(ctx, TX.mal, l[l.length - 1], 0, -1.8, 0); }
    }
  }
  // ---- етап 3: десни и задни ----
  function stage3(ctx, u) {
    const col = ctx.col, Ln = ctx.lines;
    if (u > 0.5) polyD(ctx, Ln.hz, 0.14, col.lm, 1);
    XTRA.forEach(v => { if (landU(2, u, v) > 0.5) elLab(ctx, v); });
  }
  // ---- етапи 4–5: само сърцето; етикетите са върху стените ----
  function leadDir(ctx, nm, out) { const th = LTH[nm] * D2R; return out.set(Math.cos(th), -Math.sin(th), 0); }
  // котва на сърцето → свят (_a), нормала → свят (_d); true, ако е към камерата
  function anc(ctx, a, q, sx) {
    ctx._a.copy(a).applyMatrix4(ctx.heartG.matrixWorld); ctx._d.copy(q); ctx._d.x *= sx;
    return ctx.t1.subVectors(ctx.G.cam.position, ctx._a).normalize().dot(ctx._d) > 0.08;
  }
  // надпис над сърцето (по вертикалата на екрана)
  function topLabel(ctx, txt) { ctx._e.setFromMatrixColumn(ctx.G.cam.matrixWorld, 1); ctx._b.copy(ctx.tgt || ctx.hc).addScaledVector(ctx._e, (ctx.narrow ? -0.98 : 0.95) * (ctx.rB || 8)); label(ctx, txt, ctx._b); }   // над сърцето; на телефон — под него (горе са надписите за авторство)
  function artLabel(ctx, k, txt) {
    const A = ctx.arts && ctx.arts[WALLS[k].art]; if (!A || !A.mesh.visible) return;
    A.cur.getPointAt(ctx.artU[k], ctx._b).applyMatrix4(ctx.heartG.matrixWorld); label(ctx, txt || WALLS[k].art, ctx._b);
  }
  // етап 4: всички стени в своя цвят, избраната ярко; стрелка = посоката на положителния полюс → стената
  function stage4(ctx, grp, sx) {
    if (!grp || !ctx.wallG) return;
    const gs = ctx.wallG[grp], tc = ctx.tcol[grp];
    topLabel(ctx, TT(WALLS[grp].bg)); artLabel(ctx, grp);
    for (let n = 0; n < gs.length; n++) {
      const g = gs[n], face = anc(ctx, g.a, g.q, sx);
      for (let m = 0; m < g.dirs.length; m++) {
        ctx._e.copy(g.dirs[m]); ctx._e.x *= sx;
        ctx._b.copy(ctx._a).addScaledVector(ctx._e, 4.6); ctx._c.copy(ctx._a).addScaledVector(ctx._e, 0.45); arrow(ctx, "D", ctx._b, ctx._c, 0.12, tc);
      }
      if (face) { ctx._c.copy(ctx._a).addScaledVector(ctx._d, 0.5); label(ctx, g.mir ? TT(g.txt) : g.txt, ctx._c); }
    }
  }
  // етап 5: ST↑ на стената (червено, пулсира), реципрочно ST↓ (синьо); ток на увреждане от центъра
  const ORDER5 = new Array(17).fill(0).map((_, k) => k);
  function stage5(ctx, wall, S, sx, dt) {
    const col = ctx.col, hc = ctx.hc;
    if (!wall) {
      if (ctx.tour >= 0 && ctx.wallG) { const t = TERR[ctx.tour]; topLabel(ctx, TT(t.t)); artLabel(ctx, t.w[0], ARTS[ctx.tour]); }
      return;
    }
    const j = ctx.vInj; spr(j[0], sx * num(S.jx, 0) * 25, 5, dt); spr(j[1], -num(S.jy, 0) * 25, 5, dt); spr(j[2], -num(S.jz, 0) * 25, 5, dt);
    ctx._b.set(j[0].x, j[1].x, j[2].x); const jl = ctx._b.length(); if (jl > 0.4) { if (jl > 8) ctx._b.multiplyScalar(8 / jl); ctx._b.add(hc); arrow(ctx, "T", hc, ctx._b, 0.26, col.red); }
    topLabel(ctx, TT(WALLS[wall].bg)); artLabel(ctx, wall);
    if (!ctx.leadA) return;
    // етикети: до 2 най-големи ST↑ и до 2 най-големи ST↓, върху стената, която гледат (само откъм камерата)
    ORDER5.sort((a, b) => num(S["ST_" + ALLST[b]], 0) - num(S["ST_" + ALLST[a]], 0));
    for (let pass = 0; pass < 2; pass++) {
      let c = 0;
      for (let k = 0; k < ORDER5.length && c < 2; k++) {
        const nm = ALLST[pass ? ORDER5[ORDER5.length - 1 - k] : ORDER5[k]], v = num(S["ST_" + nm], 0), A = ctx.leadA[nm];
        if (pass ? v > -0.05 : v < 0.05) break;
        if (!A || !anc(ctx, A.a, A.q, sx)) continue;
        ctx._c.copy(ctx._a).addScaledVector(ctx._d, 0.5); label(ctx, nm + (v > 0 ? " ↑" : " ↓") + fx(Math.abs(v), 2), ctx._c); c++;
      }
    }
  }
  // ---- етапи 6–7: хексаксиална система, вектор на QRS, проекции ----
  function stageHex(ctx, i, u, S, sx, ph, RR, dt) {
    const col = ctx.col, hc = ctx.hc, ho = ctx.op.hex.x, hex = ctx.hex;
    hex.visible = ho > 0.02;
    const cls = Math.round(num(S.axisClass, 0)), quad = Math.round(num(S.quad, 1)), iso = Math.round(num(S.isoLead, -1));
    const secMap = [0, 1, 2, 3], clsIdx = cls === 0 ? 0 : cls === -1 ? 1 : cls === 1 ? 2 : 3;
    const sIn = i === 5 ? win(u, 0.62, 0.86) : 1;
    ctx.sec.forEach((m, k) => { m.material.opacity = ho * sIn * (i === 6 && k === secMap[clsIdx] ? 0.22 + 0.2 * win(u, 0.7, 0.85) : 0.22); });
    ctx.quadM.forEach((m, k) => { if (m) m.material.opacity = i === 6 && k === quad ? ho * 0.16 * win(u, 0.3, 0.42) : 0; });
    if (ho < 0.02) return;
    // оси: етап 6 — I, II, III се плъзгат от страните на идеалния триъгълник към центъра, после aVR, aVL, aVF
    const R = HEXR, Rt = 16;
    for (let k = 0; k < 6; k++) {
      const nm = LL6[k], th = TH6[k] * D2R; ctx._d.set(Math.cos(th), -Math.sin(th), 0);
      let off = 0, half = R, grow = 1;
      if (i === 5) {
        if (k < 3) { const e = win(u, 0.08, 0.42); off = (1 - e); half = Rt * 0.866 * (1 - e) + R * e; }
        else { grow = win(u, 0.45, 0.62); if (grow <= 0) continue; }
      }
      // отместване на страната на триъгълника: от центъра към средата на страната (перпендикулярно на оста)
      const mid = ctx._e.set(0, 0, 0); if (off > 0) { const mx = [0, -0.433, 0.433][k] * Rt * 2 * 0.5, my = [0.5, -0.25, -0.25][k] * Rt; mid.set(mx * off, my * off, 0); }
      const o = ctx._a.copy(hc).add(mid), hl = half * grow;
      const isIso = i === 6 && k === iso && u > 0.55, cP = isIso ? col.wh : col.el;
      ctx._b.copy(o).addScaledVector(ctx._d, hl); seg(ctx, "segT", o, ctx._b, isIso ? 0.3 : 0.16, cP); cone(ctx, "coneT", ctx._b, ctx._d, 1.4, 0.45, cP);
      ctx._c.copy(o).addScaledVector(ctx._d, -hl); dashed(ctx, "segT", o, ctx._c, 0.12, col.gray, 1.3);
      if (i === 5 && (k < 3 ? u > 0.3 : grow > 0.6)) { ctx._b.copy(o).addScaledVector(ctx._d, hl + 2.8); label(ctx, nm + " " + (TH6[k] > 0 ? "+" : TH6[k] < 0 ? "−" : "") + Math.abs(TH6[k]) + "°", ctx._b); }
    }
    // деления през 30° по ръба
    if (i === 6 || u > 0.62) for (let k = 0; k < 12; k++) { const a = k * 30 * D2R; ctx._d.set(Math.cos(a), Math.sin(a), 0); ctx._b.copy(hc).addScaledVector(ctx._d, R - 0.6); ctx._c.copy(hc).addScaledVector(ctx._d, R + 0.6); seg(ctx, "segT", ctx._b, ctx._c, 0.1, col.lm); }
    if (i !== 6) return;
    // вектор на QRS: (4M cos th, −4M sin th, −4 vz) cm, ≤ 14 cm; пулсира при QRS
    const M = num(S.M, 1.2), th = num(S.th, 60) * D2R, vz = num(S.vz, 0.3), va = ctx.vArr, gr = win(u, 0, 0.15);
    spr(va[0], sx * KV * M * Math.cos(th), 7, dt); spr(va[1], -KV * M * Math.sin(th), 7, dt); spr(va[2], -KV * vz, 7, dt);
    const q = ph * RR - 0.16, pl = q > 0 && q < 0.1 ? 1 + 0.12 * Math.sin(Math.PI * q / 0.1) : 1;
    ctx._b.set(va[0].x, va[1].x, va[2].x); let L0 = ctx._b.length(); if (L0 > 13.5) ctx._b.multiplyScalar(13.5 / L0); ctx._b.multiplyScalar(gr * pl).add(hc);
    if (gr > 0.01) arrow(ctx, "T", hc, ctx._b, 0.55, col.red);
    const tip = ctx._b; const tipX = tip.x, tipY = tip.y, tipZ = tip.z;
    // проекции (стълбчета ∝ A, отместени успоредно на оста; 4 cm/mV — като стрелката): първо I и aVF, после всичките
    const kB = KV;
    for (let k = 0; k < 6; k++) {
      const nm = LL6[k], show = k === 0 || k === 5 ? win(u, 0.15, 0.3) : win(u, 0.45, 0.6); if (show <= 0) continue;
      const A = num(S[nm], 0), thL = TH6[k] * D2R; ctx._d.set(Math.cos(thL), -Math.sin(thL), 0); ctx._c.set(Math.sin(thL), Math.cos(thL), 0).multiplyScalar(-0.5);   // ⟂ отместване
      ctx._a.copy(hc).add(ctx._c); ctx._e.copy(ctx._a).addScaledVector(ctx._d, A * kB * show);
      seg(ctx, "segT", ctx._a, ctx._e, 0.24, A >= 0 ? col.red : col.blue);
      if ((k === 0 || k === 5) && u > 0.22 && u < 0.6) { ctx._e.set(tipX, tipY, tipZ); ctx._a.copy(hc).addScaledVector(ctx._d, ctx._d.dot(ctx._c.subVectors(ctx._e, hc))); dashed(ctx, "segT", ctx._e, ctx._a, 0.08, col.lm, 0.9); }
    }
    // етикети: ос, I, aVF, изоелектричното
    ctx._a.set(tipX, tipY, tipZ); const axv = num(S.axis, 60); label(ctx, TT(TX.axl).replace("#", (axv > 0.5 ? "+" : axv < -0.5 ? "−" : "") + Math.abs(Math.round(axv))), ctx._a, 0, 2.2, 0);
    if (u > 0.2) [0, 5].forEach(k => { const thL = TH6[k] * D2R; ctx._d.set(Math.cos(thL), -Math.sin(thL), 0); ctx._b.copy(hc).addScaledVector(ctx._d, HEXR + 2.6); label(ctx, LL6[k] + " " + sg(num(S[LL6[k]], 0), 2), ctx._b); });
    if (u > 0.55 && iso >= 0 && iso < 6 && iso !== 0 && iso !== 5) { const thL = TH6[iso] * D2R; ctx._d.set(Math.cos(thL), -Math.sin(thL), 0); ctx._b.copy(hc).addScaledVector(ctx._d, HEXR + 2.6); label(ctx, "⟂ " + LL6[iso], ctx._b); }
  }

  // ---- камера: цел по етап (и по група/стена), вписване по размера на прозореца ----
  function camera(ctx, i, u, dt, grp, wall, sx) {
    const G = ctx.G, cam = G.cam, c = ctx.cam, hc = ctx.hc;
    let tx, ty, tz, Hh, Ww, th, phi;
    if (i === 0) { tx = 0; ty = -35; tz = 12; Hh = 76; Ww = 40; th = 0.32; phi = 1.5; }
    else if (i === 1) { tx = 6; ty = -8.5; tz = 0; Hh = 14; Ww = 17.5; th = 0.55; phi = 1.42; }
    else if (i === 2) { if (u < 0.45) { tx = -5; ty = -9; tz = 1; Hh = 12.5; Ww = 15; th = -0.55; phi = 1.45; } else { tx = 7; ty = -11; tz = -14; Hh = 14; Ww = 17; th = 2.3; phi = 1.5; } }
    else if (i === 3 || i === 4) {   // само сърцето, близо; камерата към центъра на стената (изчислен от територията), бавно люлеене ±11°
      const k = i === 3 ? grp : wall, cw = k ? (ctx.wCam ? ctx.wCam[k] : WALLS[k].cam) : ctx.tour >= 0 ? (ctx.tCam ? ctx.tCam[ctx.tour] : TERR[ctx.tour].cam) : [0.35, 1.5];
      const g0 = ctx.tgt ? ctx.tgt.copy(ctx.cB).applyMatrix4(ctx.heartG.matrixWorld) : hc, R0 = ctx.rB || 9;
      tx = g0.x; ty = g0.y; tz = g0.z; Hh = R0 * 1.06; Ww = R0 * 1.04; th = sx * cw[0] + 0.2 * Math.sin((ctx.tAbs - ctx.t0) * 0.42); phi = cw[1];
    }
    else { tx = hc.x; ty = hc.y; tz = hc.z; Hh = 17.5; Ww = 19.5; th = 0; phi = Math.PI / 2; }
    const t = Math.tan(cam.fov * D2R / 2), asp = cam.aspect || 1, r = Math.max(Hh / t, Ww / (t * asp));
    if (ctx.dbgCam) { const d = ctx.dbgCam; tx = d[0]; ty = d[1]; tz = d[2]; th = d[4]; phi = d[5]; }
    const rr = ctx.dbgCam ? ctx.dbgCam[3] : 0;
    if (!ctx.user) { spr(c[0], tx, camW, dt); spr(c[1], ty, camW, dt); spr(c[2], tz, camW, dt); spr(c[3], rr || r, camW, dt); spr(c[4], c[4].x + wrapR(th - c[4].x), camW, dt); spr(c[5], phi, camW, dt); }
    const R = c[3].x, s = Math.sin(c[5].x);
    cam.position.set(c[0].x + R * s * Math.sin(c[4].x), c[1].x + R * Math.cos(c[5].x), c[2].x + R * s * Math.cos(c[4].x)); ctx._a.set(c[0].x, c[1].x, c[2].x); cam.lookAt(ctx._a); cam.updateMatrixWorld();
  }

  // ---- легенда по етап ----
  function legend(ctx, i) {
    const el = ctx.G.cv.closest(".stage-card"), lg = el && el.querySelector(".legend"); if (!lg) return;
    lg.innerHTML = legRows(i, ctx.tour >= 0).map(([c, l, sh]) => `<span><i class="${sh || "dot"}" style="background:${c}"></i>${TT(l)}</span>`).join("");
  }
  // ---- статистики ----
  function stats(ctx, i) {
    const S = ctx.S, p = S.p || {}, mv = v => fx(v, 2) + " mV", f = v => sg(num(v, 0), 2) + " mV";
    if (i === 0) return [["I / II / III", sg(num(S.I, 0), 2) + " / " + sg(num(S.II, 0), 2) + " / " + sg(num(S.III, 0), 2) + " mV"], [TT(TX.sEin), fx(Math.abs(num(S.einth, 0)) < 0.005 ? 0 : num(S.einth, 0), 2) + " mV"]];
    if (i === 1) { const tr = num(S.trans, 3.5); return [[TT(TX.sTr), tr >= 7 ? TT(TX.none) : tr <= 1 ? "V1" : "V" + Math.floor(tr) + "–V" + Math.min(6, Math.floor(tr) + 1)], [TT(TX.sV1), f(S.V1) + " / " + f(S.V6)], [TT(TX.sPos), TT(TX.sPosV)]]; }
    if (i === 2) return [[TT(TX.sST4R), sg(num(S.ST_V4R, 0), 2) + " / " + sg(num(S.ST_V8, 0), 2) + " mV"]];
    if (i === 3) { const g = ctx.grp; if (!g) return []; const W = WALLS[g]; return [[TT(TX.sGrp), W.leads.join(", ")], [TT(TX.sWall), TT(W.bg)], [TT(TX.sArt), W.art]]; }
    if (i === 4) {
      const w = ctx.wall; let up = null, dn = null; ALLST.forEach(nm => { const v = num(S["ST_" + nm], 0); if (!up || v > up[1]) up = [nm, v]; if (!dn || v < dn[1]) dn = [nm, v]; });
      if (!w) return [["ST", fx(num(p.ST, 0), 2) + " mV"], [TT(TX.sArt), ctx.tour >= 0 ? TT(TERR[ctx.tour].t) : "—"], [TT(TX.sHint), TT(TX.sHintV)]];
      const a = [[TT(TX.sWall), TT(WALLS[w].bg)], [TT(TX.sArt), WALLS[w].art]];
      if (up && up[1] > 0.05) a.push([TT(TX.sUp), up[0] + " " + f(up[1])]); if (dn && dn[1] < -0.05) a.push([TT(TX.sDn), dn[0] + " " + f(dn[1])]);
      return a;
    }
    const ax = num(S.axis, 60), cl = TT(CLS[String(Math.round(num(S.axisClass, 0)))] || CLS["0"]);
    if (i === 5) return [[TT(TX.sAx), (ax > 0.5 ? "+" : ax < -0.5 ? "−" : "") + Math.abs(Math.round(ax)) + "°"], [TT(TX.sCl), cl]];
    const iso = Math.round(num(S.isoLead, 0));
    return [[TT(TX.sAx), (ax > 0.5 ? "+" : ax < -0.5 ? "−" : "") + Math.abs(Math.round(ax)) + "° · " + cl], [TT(TX.sQ), QD[Math.round(num(S.quad, 1))] || "—"], [TT(TX.sIso), LL6[iso] || "—"], [TT(TX.sIF), sg(num(S.I, 0), 2) + " / " + sg(num(S.aVF, 0), 2) + " mV"]];
  }

  function dispose(ctx) {
    if (!ctx || ctx.dead) return; ctx.dead = true;
    try {
      if (ctx.unbind) ctx.unbind();
      const G = ctx.G; if (!G) return;
      G.scene.traverse(o => { if (o.geometry) o.geometry.dispose(); if (o.material) (Array.isArray(o.material) ? o.material : [o.material]).forEach(m => { ["map", "normalMap", "roughnessMap", "metalnessMap", "aoMap"].forEach(k => { if (m[k]) m[k].dispose(); }); m.dispose(); }); });
      if (G.scene.environment) { G.scene.environment.dispose(); G.scene.environment = null; }
      if (ctx.msg) ctx.msg.remove();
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
    // отладка (само при извикване): тегла на стените [6] и камера [tx,ty,tz,r,th,phi]
    _dbg(w, cam) { const c = this._ctx; if (!c) return null; c.dbgW = w || null; c.dbgCam = cam || null; return { hs: c.hs, apex: c.Hh && c.Hh.apex.clone().applyMatrix4(c.heartG.matrixWorld), av: c.Hh && c.Hh.avC.clone().applyMatrix4(c.heartG.matrixWorld), E: Object.fromEntries(Object.entries(c.E).map(([k, e]) => [k, [e.p.x, e.p.y, e.p.z].map(v => +v.toFixed(1))])) }; }
  };
})();
