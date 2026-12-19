/* ===== coronary: 3D — коронарно кръвообращение и O₂ баланс на миокарда. САМО рендерира getState(). =====
   Сърце (етапи 1, 2, 7): сърцето от ЕКГ (makeRealHeart, m/hglb3.txt, „Realistic Human Heart“, neshallads, CC BY 4.0) с материала
   от ЕКГ, в истински мащаб (1 единица = 1 cm; върх → аортна клапа = 9,5 cm). Коронарните съдове са тръби по браздите, изчислени
   от геометрията на модела (лъч от оста на ЛК към повърхността): АВ бразда = горният ръб на камерите, предна/задна IV бразда =
   границата ЛК/ДК. LM и ДКА тръгват от стената на аортния корен (лъч от центъра на аортната клапа). Вени: голяма сърдечна вена
   (до LAD, после в АВ браздата до LCx) → коронарен синус (задна АВ бразда) → ДП; средна сърдечна вена (задна IV бразда).
   Съкращението е афинно около оста върх → основа (надлъжно скъсяване 7 %, радиално 5 %), затова съдовете и кръвта остават
   върху повърхността. Басейнът на LAD (предна стена, предните 2/3 от преградата, върхът) — тегло по върховете на камерите.
   Микросцени — всяка в свой мащаб: стена на ЛК (cm), капиляри и кардиомиоцити (µm), артериола (1 единица = 10 µm), LAD (mm).
   Вход: q, qEndo, qEpi, qRV, Qtot, iEndo, iEpi, iRV, sys, ph, DTF, GEndo, Ex, SvO2, PcsO2, MVO2, CaO2, Pd, dPst, FFR, CFR,
   IschEndo, IschEpi, ST, EndoEpi, Angina и p:{HR, SBP, DBP, Sten, Hb, SaO2, Ado}.
   SEC3D.coronary.mount(wrap, getState) → stop: заменя wrap с поетапен изглед (stageViewer) на същото място. */
(function () {
  "use strict";
  const ID = "coronary";
  const EN = {}, L = (bg, en) => { EN[bg] = en; return bg; };
  const TT = s => (typeof window.T === "function" ? window.T(s) : s);
  const isEN = () => window.PHYS_LANG === "en";
  const fx = (x, d) => { const s = (isFinite(x) ? +x : 0).toFixed(d); return isEN() ? s : s.replace(".", ","); };
  const sgn = (x, d) => (x > 0.0005 ? "+" : x < -0.0005 ? "−" : "") + fx(Math.abs(x), d);
  const clamp = (x, a, b) => (x < a ? a : x > b ? b : x);
  const sm = x => (x <= 0 ? 0 : x >= 1 ? 1 : x * x * (3 - 2 * x));
  const num = (v, d) => (typeof v === "number" && isFinite(v) ? v : d);
  const wrapR = a => Math.atan2(Math.sin(a), Math.cos(a));
  const LOW = () => (typeof LOWGPU !== "undefined" && !!LOWGPU) || (typeof navigator !== "undefined" && navigator.maxTouchPoints > 1);
  const isReal = () => !(typeof MK !== "undefined" && MK.real === false);
  const SP = x => ({ x, v: 0 });
  function spr(s, g, w, dt) { const y = s.x - g, c = s.v + w * y, e = Math.exp(-w * dt); s.x = g + (y + c * dt) * e; s.v = (s.v - w * c * dt) * e; return s.x; }
  // детерминиран генератор (без Math.random → еднакви снимки)
  const RNG = seed => { let s = seed >>> 0; return () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296); };

  // ---------- цветове (ZC / 3D_API.md; без зелено, жълто, златисто, кремаво) ----------
  const C = { red: "#e03131", blood: "#9e1b22", ven: "#4b3b86", rca: "#ff8787", isch: "#8a7fb0", ado: "#9c36b5", art: "#a3222a", o2: "#ff6b6b", deo: "#5c2140", nuc: "#6e4a7e", endo: "#d98f95", adv: "#9e5a62", aw: "#7d2a30",
    lip: "#f2877a", cap: "#d4bfc4", myo: "#a24a55", mito: "#8c3c4a", smc: "#c2566b", gray: "#868e96", wire: "#adb5bd", blue: "#1c7ed6", ink: "#dee2e6", fat: "#e6aaa2" };

  // ---------- текстове ----------
  const TX = {
    title: L("Коронарно кръвообращение и O₂ баланс в 3D", "Coronary circulation and O₂ balance in 3D"),
    intro: L("Сърцето от ЕКГ (текстуриран модел) в истински мащаб, ≈12 cm. Коронарните съдове са прекарани по браздите, изчислени от геометрията на модела. Стената, капилярът, артериолата и LAD са в свой мащаб (вижда се в статистиките); малките съдове са уголемени.",
      "The heart from the ECG topic (textured model) at true scale, ≈12 cm. The coronary vessels run in the grooves computed from the model geometry. The wall, capillary, arteriole and LAD are shown at their own scale (see the stats); the small vessels are enlarged."),
    introS: L("Опростен изглед: същите сцени без отражения от среда и с матови материали.", "Simplified view: the same scenes without environment reflections and with matte materials."),
    load: L("Зареждане на модела…", "Loading the model…"),
    lad: L("LAD", "LAD"), lcx: L("LCx", "LCx"), rca: L("ДКА", "RCA"), cs: L("Коронарен синус", "Coronary sinus"), ao: L("Аорта", "Aorta"),
    sys: L("Систола", "Systole"), dia: L("Диастола", "Diastole"),
    epi: L("Епикард", "Epicardium"), endo: L("Ендокард", "Endocardium"), sendo: L("Субендокард", "Subendocardium"), epiA: L("Епикардна артерия", "Epicardial artery"), cav: L("Кухина на ЛК", "LV cavity"),
    capl: L("Капиляр", "Capillary"), cmc: L("Кардиомиоцит", "Cardiomyocyte"), mito: L("Митохондрии", "Mitochondria"), o2: L("O₂", "O₂"),
    art: L("Артериола", "Arteriole"), smc: L("Гладък мускул", "Smooth muscle"), ado: L("Аденозин", "Adenosine"),
    plq: L("Плака", "Plaque"), wireS: L("Датчик", "Sensor"), terr: L("Басейн на LAD", "LAD territory"), sten: L("Стеноза", "Stenosis"),
    hLAD: L("LAD", "LAD"), hRCA: L("ДКА", "RCA"), hSys: L("систола", "systole"), hEcg: L("ЕКГ", "ECG"),
    // статистики
    sQ: L("Поток q", "Flow q"), sQt: L("Общ коронарен поток", "Total coronary flow"), sPh: L("Фаза", "Phase"), sI: L("iЕндо / iЕпи (ЛК)", "iEndo / iEpi (LV)"), sIrv: L("iДК", "iRV"),
    sQl: L("qЕндо / qЕпи", "qEndo / qEpi"), sER: L("Ендо/Епи", "Endo/Epi"), sIs: L("Исхемия ендо / епи", "Ischaemia endo / epi"),
    sEx: L("Екстракция на O₂", "O₂ extraction"), sSv: L("SvO₂ / PO₂ в синуса", "SvO₂ / PO₂ in the sinus"), sMV: L("MVO₂", "MVO₂"),
    sG: L("Използван резерв", "Reserve in use"), sD: L("Диаметър на артериолата", "Arteriole diameter"), sCFR: L("Коронарен резерв", "Coronary reserve"),
    sSt: L("Стеноза на LAD", "LAD stenosis"), sPP: L("Pa / Pd", "Pa / Pd"), sPPr: L("Pa / Pd (покой)", "Pa / Pd (rest)"), sDP: L("ΔP през стенозата", "ΔP across the stenosis"), sFFR: L("FFR", "FFR"),
    sST: L("ST", "ST"), sAng: L("Стенокардия", "Angina"), yes: L("да", "yes"), no: L("не", "no"), sSc: L("Мащаб", "Scale"),
    scW: L("стена ≈1,1 cm", "wall ≈1.1 cm"), scC: L("капиляр ⌀ 6 µm, влакно ⌀ 16 µm", "capillary ⌀ 6 µm, fibre ⌀ 16 µm"), scS: L("LAD ⌀ 3,5 mm", "LAD ⌀ 3.5 mm"),
    pdR: L("Pd (покой)", "Pd (rest)"), ffrA: L("FFR (аденозин)", "FFR (adenosine)"), noSt: L("Без стеноза", "No stenosis"),
    disc: L("Вмъкнат диск", "Intercalated disc"), nuc: L("Ядро", "Nucleus"), endoL: L("Ендотел", "Endothelium"), adv: L("Адвентиция", "Adventitia"),
    core: L("Липидно ядро", "Lipid core"), capF: L("Фиброзна шапка", "Fibrous cap"),
    sub: L("субендокардна", "subendocardial"), trans: L("трансмурална", "transmural"), none: L("няма", "none"), sKind: L("Вид", "Type")
  };
  // етапите — от spec.json (t, short, badge, d)
  const SD = [
    ["Коронарни артерии и вени", "Coronary arteries and veins", "Анатомия", "Anatomy", "1",
      "ЛКА (LAD и циркумфлексна) и ДКА излизат от синусите на аортата. Венозната кръв се събира в коронарния синус и се влива в дясното предсърдие. Покой: ≈210–250 mL/min, 4–5 % от МОС.",
      "The left (LAD and circumflex) and right coronary arteries leave the aortic sinuses. Venous blood collects in the coronary sinus and drains into the right atrium. At rest ≈210–250 mL/min, 4–5 % of cardiac output."],
    ["ЛК се пълни в диастола", "The LV is perfused in diastole", "Фази", "Phases", "2",
      "В систола миокардът на ЛК притиска интрамуралните съдове и потокът в LAD рязко намалява (в ранна систола може да тече и назад); ≈80 % тече в диастола. В ДК налягането е ниско и кръвта тече и в двете фази.",
      "In systole the LV myocardium squeezes the intramural vessels and LAD flow drops sharply (it may even reverse in early systole); ≈80 % flows in diastole. RV pressure is low, so the right coronary flows in both phases."],
    ["Субендокард срещу субепикард", "Subendocardium vs subepicardium", "Слоеве", "Layers", "3",
      "В разрез на стената на ЛК вътрешният слой се притиска най-силно и се храни само в диастола. Затова субендокардът е най-уязвим: исхемията започва от него.",
      "In a cross-section of the LV wall the inner layer is squeezed hardest and is perfused only in diastole. The subendocardium is therefore the most vulnerable: ischaemia starts there."],
    ["Екстракция на O₂ 70–75 %", "O₂ extraction of 70–75 %", "Екстракция", "Extraction", "4",
      "Миокардът изважда 70–75 % от O₂ още в покой; в коронарния синус кръвта е с ≈25 % сатурация и PO₂ ≈20 mmHg. Повече O₂ може да дойде само с повече поток.",
      "The myocardium extracts 70–75 % of O₂ even at rest; coronary sinus blood has ≈25 % saturation and PO₂ ≈20 mmHg. Extra O₂ can come only from more flow."],
    ["Аденозин разширява артериолите", "Adenosine dilates the arterioles", "Регулация", "Regulation", "5",
      "Щом MVO₂ расте, кардиомиоцитите отделят аденозин; K_ATP каналите и NO също отпускат гладката мускулатура. Артериолите се разширяват и потокът расте 4–5 пъти (коронарен резерв).",
      "When MVO₂ rises, cardiomyocytes release adenosine; K_ATP channels and NO also relax smooth muscle. The arterioles dilate and flow can rise 4–5-fold (coronary reserve)."],
    ["Стеноза и FFR", "Stenosis and FFR", "Стеноза", "Stenosis", "6",
      "Атеросклеротична плака в LAD стеснява лумена. В покой артериолите компенсират, но при натоварване резервът свършва. FFR = Pd/Pa при аденозин; при FFR ≤ 0,80 стенозата е значима.",
      "An atherosclerotic plaque in the LAD narrows the lumen. At rest the arterioles compensate, but on exercise the reserve runs out. FFR = Pd/Pa under adenosine; with FFR ≤ 0.80 the stenosis is significant."],
    ["Исхемия и стенокардия", "Ischaemia and angina", "Исхемия", "Ischaemia", "7",
      "Когато нуждата надхвърли доставката, субендокардът в басейна на LAD става исхемичен: болка в гърдите и ST депресия. При оклузия исхемията обхваща цялата стена — ST елевация.",
      "When demand exceeds supply, the subendocardium in the LAD territory becomes ischaemic: chest pain and ST depression. With an occlusion, ischaemia spans the whole wall — ST elevation."]
  ];
  const STG = SD.map(a => { L(a[0], a[1]); L(a[2], a[3]); L(a[5], a[6]); EN["#. " + a[0]] = "#. " + a[1]; EN[a[4] + ". " + a[0]] = a[4] + ". " + a[1]; EN[a[4] + ". " + a[2]] = a[4] + ". " + a[3]; EN["<span>" + a[4] + "</span>" + a[2]] = "<span>" + a[4] + "</span>" + a[3]; return { t: a[0], short: a[2], badge: a[4], d: a[5] }; });

  // ---------- легенда по етап (3–7 реда; само цветове, които са в сцената) ----------
  const LR = {
    art: [C.art, L("артерия, артериална кръв", "artery, arterial blood")], ven: [C.ven, L("вена, венозна кръв → коронарен синус", "vein, venous blood → coronary sinus")],
    myo: ["#a8464c", L("миокард (текстура на модела)", "myocardium (model texture)"), "box"],
    lad: [C.art, L("LAD: кръв и крива на потока", "LAD: blood and flow curve")], rcaH: [C.rca, L("ДКА: крива на потока", "RCA: flow curve")], sysB: [C.gray, L("систола (на кривата)", "systole (on the curve)")],
    wall: ["#6e1c22", L("миокард: снопчета влакна (−60° → +60°)", "myocardium: fibre bundles (−60° → +60°)"), "box"], fat: [C.fat, L("епикардна мазнина", "epicardial fat"), "box"], wart: [C.blood, L("LAD и интрамурални артерии, кръв", "LAD and intramural arteries, blood")], wven: ["#4a2f5e", L("предна интервентрикуларна вена", "anterior interventricular vein")], isch: [C.isch, L("исхемия (тон ∝ IschEndo/Epi)", "ischaemia (tone ∝ IschEndo/Epi)")],
    rbcO: [C.blood, L("еритроцит, оксигениран", "red cell, oxygenated")], rbcD: [C.deo, L("еритроцит след екстракция", "red cell after extraction")], o2: [C.o2, L("O₂ → митохондрии", "O₂ → mitochondria")],
    cmc: [C.myo, L("кардиомиоцит (саркомери 2 µm)", "cardiomyocyte (2 µm sarcomeres)"), "box"], mito: [C.mito, L("митохондрии", "mitochondria"), "box"], nuc: [C.nuc, L("ядро", "nucleus"), "box"], endoC: [C.cap, L("ендотел на капиляра", "capillary endothelium"), "box"],
    smc: [C.smc, L("гладкомускулни клетки", "smooth muscle cells"), "box"], endoA: [C.endo, L("ендотел", "endothelium"), "box"], adv: [C.adv, L("адвентиция (колаген)", "adventitia (collagen)"), "box"], ado: [C.ado, L("аденозин (∝ MVO₂)", "adenosine (∝ MVO₂)")], rbc: [C.blood, L("еритроцити (скорост ∝ q)", "red cells (speed ∝ q)")], cmcA: [C.myo, L("кардиомиоцити", "cardiomyocytes"), "box"],
    lip: [C.lip, L("липидно ядро с холестеролови цепнатини", "lipid core with cholesterol clefts")], capF: ["#c48a8f", L("фиброзна шапка", "fibrous cap"), "box"], aw: [C.aw, L("медия и адвентиция", "media and adventitia"), "box"], blood6: [C.blood, L("кръв (скорост ∝ q)", "blood (speed ∝ q)")], wire: ["#5f656c", L("катетър и датчик за налягане", "catheter and pressure wire"), "box"],
    terr: [C.isch, L("басейн на LAD; наситено = исхемия", "LAD territory; saturated = ischaemia")], plq: [C.lip, L("плака (стеноза)", "plaque (stenosis)")], stD: [C.blue, L("ЕКГ: ST депресия", "ECG: ST depression")], stU: [C.red, L("ЕКГ: ST елевация; LAD", "ECG: ST elevation; LAD")]
  };
  const LEGS = [["art", "ven", "myo"], ["lad", "rcaH", "sysB", "ven"], ["wall", "fat", "wart", "wven", "isch"], ["rbcO", "rbcD", "o2", "cmc", "mito", "nuc", "endoC"], ["smc", "endoA", "adv", "ado", "rbc", "cmcA"], ["lip", "capF", "aw", "fat", "blood6", "wire"], ["terr", "plq", "stU", "stD"]];
  Object.keys(LR).forEach(k => { const [c, bg, sh] = LR[k], i = `<i class="${sh || "dot"}" style="background:${c}"></i>`; EN[i + bg] = i + EN[bg]; });
  const legRows = i => LEGS[i].map(k => LR[k]);

  // ---------- MOCK: само докато моделът липсва (имената от spec.json; покой → натоварване → стенокардия) ----------
  const SCN = [
    { HR: 72, SBP: 120, DBP: 80, Sten: 0, q: 70, qEndo: 76, qEpi: 63, qRV: 31, GEndo: 0.25, Ex: 0.72, SvO2: 27, PcsO2: 19, MVO2: 10, Pd: 93, dPst: 0, FFR: 1, CFR: 4.4, IschEndo: 0, IschEpi: 0, ST: 0 },
    { HR: 140, SBP: 170, DBP: 78, Sten: 0, q: 200, qEndo: 205, qEpi: 195, qRV: 90, GEndo: 0.85, Ex: 0.72, SvO2: 27, PcsO2: 19, MVO2: 28, Pd: 108, dPst: 0, FFR: 1, CFR: 1.5, IschEndo: 0, IschEpi: 0, ST: 0 },
    { HR: 140, SBP: 170, DBP: 78, Sten: 75, q: 150, qEndo: 125, qEpi: 175, qRV: 85, GEndo: 1, Ex: 0.83, SvO2: 17, PcsO2: 15, MVO2: 28, Pd: 80, dPst: 28, FFR: 0.72, CFR: 1, IschEndo: 0.25, IschEpi: 0, ST: -0.15 }
  ];
  const MO = { t0: 0, last: 0, ph: 0 };
  function MOCK() {
    const now = performance.now() / 1000; if (!MO.t0) MO.t0 = MO.last = now;
    const dt = Math.min(0.1, now - MO.last), t = now - MO.t0; MO.last = now;
    const k = Math.floor(t / 14) % 3, w = sm(((t / 14) % 1 - 0.8) / 0.2), A = SCN[k], B = SCN[(k + 1) % 3], o = {};
    for (const n in A) o[n] = A[n] + (B[n] - A[n]) * w;
    MO.ph = (MO.ph + dt * o.HR / 60) % 1;
    const T = 60 / o.HR, Ts = 0.33 * Math.pow(T, 0.4), DTF = 1 - Ts / T, sys = MO.ph < Ts / T ? 1 : 0;
    o.ph = MO.ph; o.DTF = DTF; o.sys = sys; o.Qtot = o.q * 3; o.EndoEpi = o.qEndo / o.qEpi; o.Angina = o.IschEndo > 0.05 ? 1 : 0;
    o.iEndo = sys ? 0 : o.qEndo / DTF; o.iEpi = sys ? 0.3 * o.qEpi : o.qEpi * (1 - 0.3 * (1 - DTF)) / DTF; o.iRV = sys ? 0.8 * o.qRV : o.qRV * (1 - 0.8 * (1 - DTF)) / DTF;
    o.p = { HR: o.HR, SBP: o.SBP, DBP: o.DBP, Sten: o.Sten, Hb: 15, SaO2: 98, Ado: 0 };
    return o;
  }
  function defGet() {
    try {
      const S = window.__S && window.__S[ID], M = window.__M && window.__M[ID];
      if (S && S.s && M && M.derived) return Object.assign({}, S.s, M.derived(S.s, S.p), { p: S.p });
    } catch (e) { /* пада на MOCK */ }
    return MOCK();
  }

  // ---------- лъч–триъгълник (само при изграждането) ----------
  function mkCaster(P, I, keep) {
    const nT = I.length / 3, Cn = new Float32Array(nT * 4);
    for (let t = 0; t < nT; t++) {
      const a = I[3 * t] * 3, b = I[3 * t + 1] * 3, c = I[3 * t + 2] * 3;
      const cx = (P[a] + P[b] + P[c]) / 3, cy = (P[a + 1] + P[b + 1] + P[c + 1]) / 3, cz = (P[a + 2] + P[b + 2] + P[c + 2]) / 3;
      let r = 0; for (const v of [a, b, c]) r = Math.max(r, (P[v] - cx) ** 2 + (P[v + 1] - cy) ** 2 + (P[v + 2] - cz) ** 2);
      Cn[4 * t] = cx; Cn[4 * t + 1] = cy; Cn[4 * t + 2] = cz; Cn[4 * t + 3] = r;
    }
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
      out[0] = o[0] + d[0] * best; out[1] = o[1] + d[1] * best; out[2] = o[2] + d[2] * best;
      return best;
    };
  }

  // ---------- GLSL: шум за тъканите ----------
  const NOISE = `float c3h(vec3 p){p=fract(p*.3183099+.1);p*=17.;return fract(p.x*p.y*p.z*(p.x+p.y+p.z));}
float c3n(vec3 x){vec3 i=floor(x),f=fract(x);f=f*f*(3.-2.*f);return mix(mix(mix(c3h(i),c3h(i+vec3(1,0,0)),f.x),mix(c3h(i+vec3(0,1,0)),c3h(i+vec3(1,1,0)),f.x),f.y),mix(mix(c3h(i+vec3(0,0,1)),c3h(i+vec3(1,0,1)),f.x),mix(c3h(i+vec3(0,1,1)),c3h(i+vec3(1,1,1)),f.x),f.y),f.z);}
float c3f(vec3 p){float a=.5,s=0.;for(int i=0;i<4;i++){s+=a*c3n(p);p*=2.07;a*=.5;}return s;}`;
  // нормала към камерата: видимата страна на двустранна повърхност винаги е осветена правилно
  const FACE_N = "float faceDirection=gl_FrontFacing?1.0:-1.0;vec3 normal=normalize(vNormal);if(dot(normal,vViewPosition)<0.)normal=-normal;vec3 geometryNormal=normal;";
  // релеф без текстура: височина h(vOp) → наклон на нормалата (dFdx/dFdy; MeshPhysical винаги има производните)
  const BUMP = (h, k) => `{float bh=${h};vec3 sX=dFdx(-vViewPosition),sY=dFdy(-vViewPosition),R1=cross(sY,normal),R2=cross(normal,sX);float fD=dot(sX,R1);
vec3 gr=sign(fD)*(dFdx(bh)*R1+dFdy(bh)*R2);normal=normalize(abs(fD)*normal-gr*${k});}`;
  // кръпка на стандартния шейдър: decl (общи), vtx (след begin_vertex), frag (след color_fragment)
  // клетъчен шум (Voronoi): x = F1, y ≈ разстояние до границата, z = номер на клетката; mr = вектор към центъра на клетката
  const VOR = `vec2 c2h(vec2 p){p=vec2(dot(p,vec2(127.1,311.7)),dot(p,vec2(269.5,183.3)));return fract(sin(p)*43758.5453);}
vec3 c3v(vec3 p){p=vec3(dot(p,vec3(127.1,311.7,74.7)),dot(p,vec3(269.5,183.3,246.1)),dot(p,vec3(113.5,271.9,124.6)));return fract(sin(p)*43758.5453);}
vec3 vor2(vec2 x,out vec2 mr){vec2 n=floor(x),f=fract(x);float d1=8.,d2=8.,id=0.;mr=vec2(0.);for(int j=-1;j<=1;j++)for(int i=-1;i<=1;i++){vec2 g=vec2(float(i),float(j)),o=c2h(n+g),r=g+o-f;float d=dot(r,r);if(d<d1){d2=d1;d1=d;id=o.x;mr=r;}else if(d<d2)d2=d;}return vec3(sqrt(d1),sqrt(d2)-sqrt(d1),id);}
vec3 vorL(vec3 x){
#ifdef LOWQ
vec2 m;return vor2(vec2(x.x+.6*x.y,x.z-.5*x.y),m);
#else
vec3 n=floor(x),f=fract(x);float d1=8.,d2=8.,id=0.;for(int k=-1;k<=1;k++)for(int j=-1;j<=1;j++)for(int i=-1;i<=1;i++){vec3 g=vec3(float(i),float(j),float(k)),o=c3v(n+g),r=g+o-f;float d=dot(r,r);if(d<d1){d2=d1;d1=d;id=o.x;}else if(d<d2)d2=d;}return vec3(sqrt(d1),sqrt(d2)-sqrt(d1),id);
#endif
}`;
  let KEYF = "";   // режим (реалистичен/опростен, LOWGPU) → в ключа на програмата
  // кръпка на стандартния шейдър: def (#define), decl (vd/fd), vtx (след begin_vertex), frag (след color_fragment), rgh (грапавост), face (нормала към камерата)
  function patch(m, key, o) {
    m.onBeforeCompile = sh => {
      Object.assign(sh.uniforms, o.U || {});
      sh.vertexShader = sh.vertexShader.replace("#include <common>", "#include <common>\n" + (o.def || "") + (o.vn ? NOISE : "") + (o.vd || "") + "\nvarying vec3 vOp;")
        .replace("#include <beginnormal_vertex>", o.nrm || "#include <beginnormal_vertex>")
        .replace("#include <begin_vertex>", (o.pos || "#include <begin_vertex>") + "\nvOp=position;\n" + (o.vtx || ""));
      sh.fragmentShader = sh.fragmentShader.replace("#include <common>", "#include <common>\n" + (o.def || "") + NOISE + "\n" + (o.vor ? VOR + "\n" : "") + (o.fd || "") + "\nvarying vec3 vOp;")
        .replace("#include <color_fragment>", "#include <color_fragment>\n" + (o.frag || ""))
        .replace("#include <roughnessmap_fragment>", "#include <roughnessmap_fragment>\n" + (o.rgh || ""))
        .replace("#include <normal_fragment_begin>", o.face ? FACE_N : "#include <normal_fragment_begin>")
        .replace("#include <normal_fragment_maps>", "#include <normal_fragment_maps>\n" + (o.bump ? BUMP(o.bump[0], o.bump[1]) : ""));
    };
    const k2 = "cor_" + key + KEYF; m.customProgramCacheKey = () => k2;
    return m;
  }

  // ---------- геометрии ----------
  function rbox(T, w, h, d, r, sx, sy, sz) {   // кутия със заоблени ръбове
    const g = new T.BoxGeometry(w, h, d, sx, sy, sz), p = g.attributes.position, hx = w / 2 - r, hy = h / 2 - r, hz = d / 2 - r;
    for (let i = 0; i < p.count; i++) {
      const x = p.getX(i), y = p.getY(i), z = p.getZ(i), cx = clamp(x, -hx, hx), cy = clamp(y, -hy, hy), cz = clamp(z, -hz, hz);
      const dx = x - cx, dy = y - cy, dz = z - cz, l = Math.hypot(dx, dy, dz) || 1; p.setXYZ(i, cx + dx / l * r, cy + dy / l * r, cz + dz / l * r);
    }
    g.computeVertexNormals(); return g;
  }
  function merge(T, list) {   // [[geo, dx, dy, dz]] → една BufferGeometry (позиции, нормали, индекси)
    let nv = 0, ni = 0; list.forEach(([g]) => { nv += g.attributes.position.count; ni += g.index.count; });
    const P = new Float32Array(nv * 3), N = new Float32Array(nv * 3), I = new Uint32Array(ni); let ov = 0, oi = 0;
    list.forEach(([g, dx, dy, dz]) => { const p = g.attributes.position, n = g.attributes.normal; for (let i = 0; i < p.count; i++) { P[3 * (ov + i)] = p.getX(i) + dx; P[3 * (ov + i) + 1] = p.getY(i) + dy; P[3 * (ov + i) + 2] = p.getZ(i) + dz; N[3 * (ov + i)] = n.getX(i); N[3 * (ov + i) + 1] = n.getY(i); N[3 * (ov + i) + 2] = n.getZ(i); } const ix = g.index.array; for (let k = 0; k < ix.length; k++) I[oi + k] = ix[k] + ov; ov += p.count; oi += ix.length; g.dispose(); });
    const g = new T.BufferGeometry(); g.setAttribute("position", new T.BufferAttribute(P, 3)); g.setAttribute("normal", new T.BufferAttribute(N, 3)); g.setIndex(new T.BufferAttribute(I, 1)); return g;
  }
  function polyline(T, pts, N) {   // равномерна дискретизация на крива → позиции, тангенти, нормали, бинормали
    const cur = new T.CatmullRomCurve3(pts, false, "centripetal"), P = new Float32Array(N * 3), Tn = new Float32Array(N * 3), Nn = new Float32Array(N * 3), Bn = new Float32Array(N * 3), v = new T.Vector3(), t = new T.Vector3(), n = new T.Vector3(), b = new T.Vector3(), up = new T.Vector3(0, 1, 0);
    for (let k = 0; k < N; k++) {
      cur.getPointAt(k / (N - 1), v); cur.getTangentAt(k / (N - 1), t); P.set([v.x, v.y, v.z], 3 * k); Tn.set([t.x, t.y, t.z], 3 * k);
      n.crossVectors(t, Math.abs(t.y) > 0.9 ? b.set(1, 0, 0) : up).normalize(); b.crossVectors(t, n); Nn.set([n.x, n.y, n.z], 3 * k); Bn.set([b.x, b.y, b.z], 3 * k);
    }
    return { cur, P, Tn, Nn, Bn, N, len: cur.getLength() };
  }
  function at(pl, u, out, tan) {   // точка (и тангента) по дискретизираната крива, u ∈ [0, 1]
    const f = clamp(u, 0, 1) * (pl.N - 1), i = Math.min(pl.N - 2, Math.floor(f)), w = f - i, P = pl.P, a = 3 * i, b = a + 3;
    out.set(P[a] + (P[b] - P[a]) * w, P[a + 1] + (P[b + 1] - P[a + 1]) * w, P[a + 2] + (P[b + 2] - P[a + 2]) * w);
    if (tan) tan.set(pl.Tn[a], pl.Tn[a + 1], pl.Tn[a + 2]);
    return i;
  }
  // ---------- cfg за stageViewer ----------
  const FOC = [[0, 0.95, 0, 29.5, 0.3, 1.5], [0.2, 0.6, 0.6, 27, 0.06, 1.52], [0.15, -0.2, 0, 6.2, 0.5, 1.0], [1, 1.5, -4, 126, 0.48, 1.16], [1.6, -1.6, 0, 35, 0.5, 1.18], [0.3, 0, -0.6, 24, 0.36, 1.2], [0.4, 0.6, 0.5, 25.5, 0.5, 1.56]];
  function mkCfg(H, id, h) {
    return {
      id, title: TX.title, intro: isReal() ? TX.intro : TX.introS, h: h || 460, dur: 7,
      cam: { r: 27, th: 0.3, phi: 1.5, target: [0, 0.2, 0], min: 3, max: 150, fov: 38 },
      // телефон: микросцените са широки → по-далечна камера
      foc: FOC.map((f, k) => (k >= 2 && k <= 5 && typeof matchMedia === "function" && matchMedia("(max-width:700px)").matches ? [f[0], f[1], f[2], f[3] * [1, 1, 1.22, 1.05, 1.35, 1.25][k], f[4], f[5]] : f)),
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
    const low = ctx.low = LOW(), REAL = ctx.real = isReal(), sc = G.scene; KEYF = (REAL ? "r" : "s") + (low ? "l" : "h");
    if (low && G.ren && G.ren.setPixelRatio) { const ph = Math.min(screen.width, screen.height) < 600; G.ren.setPixelRatio(Math.min(window.devicePixelRatio || 1, ph ? 1.25 : 1.5)); }
    G.ren.toneMappingExposure = 1.05;
    const V = (x, y, z) => new T.Vector3(x, y, z), col = h => LIN(T, h);
    ctx.col = {}; for (const k in C) ctx.col[k] = col(C[k]); ctx.col.bloodD = ctx.col.blood.clone().multiplyScalar(0.45); ctx.col.bloodA = ctx.col.blood.clone().multiplyScalar(0.7);
    ctx.tc = new T.Color(); ctx.tc2 = new T.Color();
    Object.assign(ctx, { _a: V(0, 0, 0), _b: V(0, 0, 0), _c: V(0, 0, 0), _d: V(0, 0, 0), _t: V(0, 0, 0), _y: V(0, 1, 0), _x: V(1, 0, 0), _z: V(0, 0, 1), _q: new T.Quaternion(), _s: V(1, 1, 1), _m: new T.Matrix4() });
    ctx.si = -1; ctx.t0 = 0; ctx.e = 0; ctx.fr = 0;
    ctx.labP = []; for (let k = 0; k < 8; k++) ctx.labP.push(["", V(0, 0, 0)]); ctx.labOut = [];
    // материали: „Реалистичен“ — гланц и отражения от среда; „Опростен“ — матово
    ctx.mat = (hex, o = {}) => new T.MeshPhysicalMaterial(Object.assign({ color: col(hex), roughness: REAL ? 0.55 : 0.8, metalness: 0, clearcoat: REAL && !low ? 0.6 : 0, clearcoatRoughness: 0.25, envMapIntensity: REAL ? 0.9 : 0.25 }, o));
    ctx.pools = [];
    ctx.pool = (geo, mat, N, parent, ro) => { const m = new T.InstancedMesh(geo, mat, N); m.instanceMatrix.setUsage(T.DynamicDrawUsage); m.instanceColor = new T.InstancedBufferAttribute(new Float32Array(N * 3).fill(1), 3); m.instanceColor.setUsage(T.DynamicDrawUsage); m.count = 0; m.frustumCulled = false; if (ro) m.renderOrder = ro; parent.add(m); const P = { m, n: 0, N }; ctx.pools.push(P); return P; };
    // сцени: сърце; стена; капиляр; артериола; LAD
    ctx.gH = new T.Group(); ctx.gW = new T.Group(); ctx.gC = new T.Group(); ctx.gA = new T.Group(); ctx.gS = new T.Group();
    [ctx.gH, ctx.gW, ctx.gC, ctx.gA, ctx.gS].forEach(g => { g.visible = false; sc.add(g); });
    buildWall(ctx, T); buildCap(ctx, T); buildArt(ctx, T); buildSten(ctx, T); buildHud(ctx);
    // съобщение за зареждане на сърцето
    const wrapEl = G.cv.parentNode; const msg = document.createElement("div"); msg.style.cssText = "position:absolute;inset:0;display:flex;align-items:center;justify-content:center;color:var(--muted);pointer-events:none;z-index:1"; msg.textContent = TT(TX.load); wrapEl.appendChild(msg); ctx.msg = msg;
    if (typeof makeRealHeart === "function") makeRealHeart(G).then(Hh => { if (!ctx.dead) loadHeart(ctx, T, Hh); }).catch(e => { if (!(e && e.dead) && !ctx.dead) { console.warn("coronary-3d: heart", e && e.message); if (ctx.msg) { ctx.msg.remove(); ctx.msg = null; } } });
    else { msg.remove(); ctx.msg = null; }
  }

  // ================= СЪРЦЕ =================
  // Текстурата на модела има нарисувани (неанатомични) съдове → само тук ги заменяме с почистена версия,
  // за да се виждат единствено нашите анатомични коронарни тръби. При грешка остават оригиналите.
  function swapTex(ctx, T, H) {
    const ld = new T.TextureLoader();
    [["map", "m/cor_heart_alb.jpg"], ["normalMap", "m/cor_heart_nrm.jpg"]].forEach(([k, url]) => ld.load(url, tx => {
      if (ctx.dead) { tx.dispose(); return; }
      H.items.forEach(it => {
        const m = it.mesh.material, o = m[k]; if (!o) return;
        tx.flipY = o.flipY; tx.encoding = o.encoding; tx.wrapS = o.wrapS; tx.wrapT = o.wrapT; tx.anisotropy = o.anisotropy;
        tx.offset.copy(o.offset); tx.repeat.copy(o.repeat); tx.needsUpdate = true;
        m[k] = tx; m.needsUpdate = true; o.dispose();
      });
    }, undefined, () => {}));
  }
  function loadHeart(ctx, T, H) {
    const sc = ctx.G.scene; ctx.Hh = H; H.actOn = false;
    if (!ctx.real && sc.environment) { sc.environment.dispose(); sc.environment = null; }
    const apex = H.apex, avC = H.avC, ax = H.ax, Lav = avC.distanceTo(apex), s = ctx.hs = 9.5 / Lav;
    // йерархия: наклон и мащаб → съкращение около оста върх→основа (афинно) → модел
    const hg = ctx.hg = new T.Group(), bO = new T.Group(), bS = ctx.bS = new T.Group(), bI = new T.Group(), bM = ctx.bM = new T.Group();
    ctx.gH.add(hg); hg.add(bO); bO.add(bS); bS.add(bI); bI.add(bM); bM.add(H.root);
    const qa = new T.Quaternion().setFromUnitVectors(new T.Vector3(0, 1, 0), ax);
    bO.position.copy(apex); bO.quaternion.copy(qa); bI.quaternion.copy(qa.clone().invert()); bM.position.copy(apex).multiplyScalar(-1);
    // център на камерите и предсърдията (без големите съдове) → в началото
    const bb = new T.Box3(), v = new T.Vector3(); H.items.forEach(it => { for (let j = 0; j < it.a.length; j++) if (it.kind[j]) bb.expandByPoint(v.set(it.B[3 * j], it.B[3 * j + 1], it.B[3 * j + 2])); });
    const cB = bb.getCenter(new T.Vector3());
    hg.quaternion.setFromEuler(new T.Euler(-0.1, 0, 0.36, "XYZ")); hg.scale.setScalar(s);
    hg.position.copy(cB).multiplyScalar(s).applyQuaternion(hg.quaternion).multiplyScalar(-1);
    // ---- басейн на LAD (тегло по върховете на камерите) + шейдър за исхемия върху текстурата ----
    const e1 = H.e1, e2 = H.e2, rvA = new T.Vector3(-0.55, 0, 0.83); rvA.sub(ax.clone().multiplyScalar(rvA.dot(ax))).normalize();
    const fRv = Math.atan2(rvA.dot(e2), rvA.dot(e1)), ca = Math.acos(0.45), rad = f => e1.clone().multiplyScalar(Math.cos(f)).addScaledVector(e2, Math.sin(f));
    let fA = fRv + ca, fP = fRv - ca; if (rad(fA).z < rad(fP).z) { const t = fA; fA = fP; fP = t; }
    const sLV = Math.sign(wrapR(fA - fRv)) || 1; Object.assign(ctx, { fA, fP, sLV, ca });
    const U = ctx.hU = { uIs: { value: new T.Vector3() }, uIc: { value: ctx.col.isch } };
    let tc = [0, 0, 0, 0];
    H.items.forEach(it => {
      const n = it.a.length, W = new Float32Array(n);
      for (let j = 0; j < n; j++) {
        if (it.kind[j] !== 2) continue;
        const t = sLV * wrapR(it.f[j] - fA), g = it.g[j];
        // от предната IV бразда към ЛК (≈ 75°) + предната част на преградата + върхът
        let w = sm((t + 0.3) / 0.22) * (1 - sm((t - 1.25) / 0.3)) * (1 - 0.6 * sm((it.rv[j] - 0.75) / 0.2));
        w = Math.max(w, 1 - sm((g - 0.1) / 0.16)); w *= 1 - sm((g - 0.93) / 0.06);
        W[j] = w; if (w > 0.7 && g > 0.25 && g < 0.6) { tc[0] += it.B[3 * j]; tc[1] += it.B[3 * j + 1]; tc[2] += it.B[3 * j + 2]; tc[3]++; }
      }
      it.mesh.geometry.setAttribute("lad", new T.BufferAttribute(W, 1));
      const m = it.mesh.material, prev = m.onBeforeCompile;
      m.onBeforeCompile = (sh, r) => {
        if (prev) prev(sh, r);
        Object.assign(sh.uniforms, U);
        sh.vertexShader = sh.vertexShader.replace("#include <common>", "#include <common>\nattribute float lad;varying float vLad;varying vec3 vMp;").replace("#include <begin_vertex>", "#include <begin_vertex>\nvLad=lad;vMp=position;");
        // исхемия: сиво-виолетов слой върху текстурата (яркостта ѝ се запазва); субендокардна → петниста, трансмурална → плътна
        sh.fragmentShader = sh.fragmentShader.replace("#include <common>", "#include <common>\n" + NOISE + "\nuniform vec3 uIs;uniform vec3 uIc;varying float vLad;varying vec3 vMp;")
          .replace("#include <emissivemap_fragment>", `#include <emissivemap_fragment>
{float lu=dot(diffuseColor.rgb,vec3(.299,.587,.114));float pat=mix(smoothstep(.38,.62,c3f(vMp*7.)),1.,uIs.y);
float a=clamp(vLad*(uIs.z+uIs.x*pat),0.,1.);diffuseColor.rgb=mix(diffuseColor.rgb,uIc*(.3+1.9*lu),a*.45);}`);
      };
      m.customProgramCacheKey = () => "corheart" + (ctx.real ? 1 : 0);
      if (!ctx.real) { m.clearcoat = 0; m.envMapIntensity = 0.3; m.roughness = 0.82; }
      m.needsUpdate = true;
    });
    ctx.terrC = tc[3] ? new T.Vector3(tc[0] / tc[3], tc[1] / tc[3], tc[2] / tc[3]) : apex.clone();
    ctx.aoP = H.anch && H.anch[0] && H.anch[0][1] ? (() => { const p = H.anch[0][1], it = H.items[p[0]]; return new T.Vector3(it.B[p[1]], it.B[p[1] + 1], it.B[p[1] + 2]); })() : avC.clone();
    buildVessels(ctx, T, H); swapTex(ctx, T, H); if (window.__COR_DBG) window.__corDbg = { ctx, H, T };
    if (ctx.msg) { ctx.msg.remove(); ctx.msg = null; }
    ctx.heartOk = true;
  }
  function buildVessels(ctx, T, H) {
    const apex = H.apex, ax = H.ax, e1 = H.e1, e2 = H.e2, s = ctx.hs, low = ctx.low, { fA, fP, sLV, ca } = ctx;
    const its = H.items; let nv = 0, nt = 0; its.forEach(it => { nv += it.a.length; nt += it.mesh.geometry.index.count / 3; });
    const P = new Float32Array(nv * 3), I = new Uint32Array(nt * 3), K = new Uint8Array(nv); let ov = 0, ot = 0;
    its.forEach(it => { P.set(it.B, ov * 3); K.set(it.kind, ov); const ix = it.mesh.geometry.index.array; for (let k = 0; k < ix.length; k++) I[ot * 3 + k] = ix[k] + ov; ov += it.a.length; ot += ix.length / 3; });
    const castV = mkCaster(P, I, t => K[I[3 * t]] === 2 || K[I[3 * t + 1]] === 2 || K[I[3 * t + 2]] === 2), castA = mkCaster(P, I, null), out = [0, 0, 0];
    // горният ръб на камерите (АВ бразда) по ъгъл около оста, 72 бина
    const NB = 72, top = new Float32Array(NB).fill(-1e9);
    its.forEach(it => { for (let j = 0; j < it.a.length; j++) if (it.kind[j] === 2 && it.r[j] > 0.4) { const b = ((Math.floor((it.f[j] + Math.PI) / (2 * Math.PI) * NB) % NB) + NB) % NB; if (it.a[j] > top[b]) top[b] = it.a[j]; } });
    const tops = new Float32Array(NB); for (let b = 0; b < NB; b++) { let sum = 0, c = 0; for (let k = -3; k <= 3; k++) { const q = top[(b + k + NB) % NB]; if (q > -1e8) { sum += q; c++; } } tops[b] = c ? sum / c : 0; }
    const aTop = f => { const x = (((f + Math.PI) / (2 * Math.PI) * NB) % NB + NB) % NB, b0 = Math.floor(x) % NB, w = x - Math.floor(x); return tops[b0] * (1 - w) + tops[(b0 + 1) % NB] * w; };
    const radial = f => e1.clone().multiplyScalar(Math.cos(f)).addScaledVector(e2, Math.sin(f));
    const dl = 0.12, lift = r => r * 0.8 / s + 0.02;
    const pt = (a, f, r) => { const o = apex.clone().addScaledVector(ax, a), d = radial(f); return castV([o.x, o.y, o.z], [d.x, d.y, d.z], 5, true, out) > 0 ? new T.Vector3(out[0], out[1], out[2]).addScaledVector(d, lift(r)) : null; };
    const fl = a => a.filter(Boolean), Lp = H.Lp, LVarc = 2 * Math.PI - 2 * ca, RVarc = 2 * ca;
    const ves = ctx.ves = [];
    // ostium: лъч от оста на аортния корен към целта → стената на аортата
    const ost = (target, h) => {
      const o = H.avC.clone().addScaledVector(H.avN, h), d = target.clone().sub(o); d.addScaledVector(H.avN, -d.dot(H.avN)).normalize();
      const r = castA([o.x, o.y, o.z], [d.x, d.y, d.z], 2, false, out); return r > 0 ? new T.Vector3(out[0], out[1], out[2]).addScaledVector(d, 0.03) : o.addScaledVector(d, 0.5);
    };
    const add = (nm, pts, rc, kind, grp) => { if (pts.length < 3) return null; const pl = polyline(T, pts, 72); const V = { nm, pts, rc, kind, grp, pl, op: SP(0.6) }; ves.push(V); return V; };
    // --- ЛКА: LM → бифуркация → LAD (по предната IV бразда до върха) и LCx (в лявата АВ бразда)
    const rL = 0.2, rD = 0.12;
    const fB = fA + sLV * 0.55, B = pt(aTop(fB) - dl * 0.6, fB, rL);
    const LAD = [B, pt(aTop(fA + sLV * 0.25) - dl, fA + sLV * 0.25, rL)]; const a0 = aTop(fA) - dl * 1.2;
    for (let k = 0; k <= 14; k++) { const u = k / 14; LAD.push(pt(a0 + (0.035 * Lp - a0) * u, fA + sLV * 0.12 * u, rL * (1 - 0.45 * u))); }
    const ostL = B ? ost(B, 0.22) : null;
    if (ostL && B) add("LM", [ostL, ostL.clone().lerp(B, 0.5).addScaledVector(H.avN, 0.06), B], 0.22, 0, "LV");
    const vLAD = add("LAD", fl(LAD), rL, 0, "LV");
    const LCX = [B]; for (let k = 1; k <= 12; k++) { const f = fB + sLV * (0.12 + 1.75 * k / 12); LCX.push(pt(aTop(f) - dl, f, 0.17)); }
    const vLCx = add("LCx", fl(LCX), 0.17, 0, "LV");
    // диагонални (от LAD към страничната стена) и маргинална (от LCx надолу)
    const branch = (pl, u0, f1, a1, r, nm) => { const p0 = new T.Vector3(); at(pl, u0, p0); const d = p0.clone().sub(apex), a = d.dot(ax), f = Math.atan2(d.dot(e2), d.dot(e1)), arr = [p0];
      for (let k = 1; k <= 7; k++) { const w = k / 7, ff = f + wrapR(f1 - f) * w; arr.push(pt(a + (a1 - a) * w, ff, r)); } return add(nm, fl(arr), r, 0, "LV"); };
    if (vLAD) { const a = vLAD.pl; branch(a, 0.2, fA + sLV * 1.15, 0.5 * Lp, rD, "D1"); branch(a, 0.48, fA + sLV * 0.95, 0.22 * Lp, rD * 0.85, "D2"); }
    if (vLCx) branch(vLCx.pl, 0.5, fB + sLV * 1.05, 0.25 * Lp, rD, "OM");
    // --- ДКА: от десния синус в дясната АВ бразда до задната IV бразда → задна десцендентна (PDA)
    const fR0 = fA - sLV * 0.4, R0p = pt(aTop(fR0) - dl, fR0, 0.2), RCA = [R0p];
    for (let k = 1; k <= 12; k++) { const f = fA - sLV * (0.4 + (RVarc - 0.4) * k / 12); RCA.push(pt(aTop(f) - dl, f, 0.2)); }
    const ostR = R0p ? ost(R0p, 0.2) : null; if (ostR) RCA.unshift(ostR, ostR.clone().lerp(R0p, 0.5).addScaledVector(H.avN, 0.04));
    const vRCA = add("RCA", fl(RCA), 0.2, 0, "RV");
    const aP = aTop(fP) - dl, PDA = []; for (let k = 0; k <= 7; k++) { const u = k / 7; PDA.push(pt(aP + (0.3 * Lp - aP) * u, fP + sLV * 0.07 * u, 0.13)); }
    add("PDA", fl(PDA), 0.13, 0, "RV");
    if (vRCA) { const am = branch(vRCA.pl, 0.55, fA - sLV * (RVarc * 0.5), 0.3 * Lp, 0.1, "AM"); if (am) am.grp = "RV"; }
    // --- вени: голяма сърдечна вена (до LAD, после в АВ браздата) → коронарен синус → ДП; средна сърдечна вена
    const GCV = []; for (let k = 0; k <= 8; k++) { const u = k / 8; GCV.push(pt(0.3 * Lp + (aTop(fA) - dl * 0.7 - 0.3 * Lp) * u, fA - sLV * 0.07, 0.15)); }
    for (let k = 1; k <= 10; k++) { const f = fA + sLV * (0.2 + (LVarc * 0.62 - 0.2) * k / 10); GCV.push(pt(aTop(f) - dl * 0.35, f, 0.17)); }
    add("GCV", fl(GCV), 0.13, 1, "V");
    const CS = []; for (let k = 0; k <= 9; k++) { const f = fA + sLV * (LVarc * 0.62 + (LVarc + 0.3 - LVarc * 0.62) * k / 9); CS.push(pt(aTop(f) - dl * 0.3, f, 0.42 * (0.55 + 0.45 * k / 9))); }
    const csF = fl(CS); if (csF.length > 2) { const e = csF[csF.length - 1], d = e.clone().sub(apex), rr = d.clone().addScaledVector(ax, -d.dot(ax)).normalize(); csF.push(e.clone().addScaledVector(ax, 0.16).addScaledVector(rr, -0.14)); }
    ctx.vCS = add("CS", csF, 0.42, 1, "V");
    const MCV = []; for (let k = 0; k <= 7; k++) { const u = k / 7; MCV.push(pt(0.1 * Lp + (aTop(fP) - dl * 0.3 - 0.1 * Lp) * u, fP - sLV * 0.08, 0.14)); }
    add("MCV", fl(MCV), 0.14, 1, "V");
    ctx.vLAD = vLAD; ctx.vLCx = vLCx; ctx.vRCA = vRCA;
    // ---- тръби: стесняват се по течението (артерии) / разширяват се към синуса (вени); мокра непрозрачна стена;
    //      кръвта се вижда като движещи се по-светли „пакети“ (шейдър, скорост ∝ потока); плаката е изпъкване на стената на LAD ----
    const TP = { LM: 0.05, LAD: 0.6, LCx: 0.5, RCA: 0.38, PDA: 0.55, D1: 0.62, D2: 0.62, OM: 0.6, AM: 0.6, GCV: -0.55, CS: -0.15, MCV: -0.5 };
    ves.forEach(V => {
      const ts = low ? 56 : 96, rs = low ? 8 : 14, r0 = V.rc / s, geo = new T.TubeGeometry(V.pl.cur, ts, r0, rs, false), p = geo.attributes.position, c = new T.Vector3(), tp = TP[V.nm] || 0.5;
      // профил на радиуса: артериите изтъняват към периферията, вените растат към коронарния синус; леко разширение при устието
      for (let i = 0; i <= ts; i++) { const u = i / ts, f = (tp >= 0 ? 1 - tp * Math.pow(u, 0.85) : 1 + tp * (1 - u)) * (1 + 0.12 * Math.exp(-u * 18)); V.pl.cur.getPointAt(u, c); for (let j = 0; j <= rs; j++) { const k = i * (rs + 1) + j; p.setXYZ(k, c.x + (p.getX(k) - c.x) * f, c.y + (p.getY(k) - c.y) * f, c.z + (p.getZ(k) - c.z) * f); } }
      geo.computeVertexNormals();
      V.U = { uOff: { value: 0 }, uLen: { value: V.pl.len * s }, uDim: { value: 1 }, uPl: { value: new T.Vector2(0.13, 0) }, uRad: { value: r0 }, uLip: { value: ctx.col.lip } };
      const m = ctx.mat(V.kind ? C.ven : C.art, { roughness: 0.3, clearcoat: ctx.real && !low ? 0.85 : 0, clearcoatRoughness: 0.16, envMapIntensity: ctx.real ? 0.85 : 0.25 });
      patch(m, "ves", { U: V.U, vd: "uniform vec2 uPl;uniform float uRad;varying vec2 vUu;varying float vPm;",
        vtx: "vUu=uv;vPm=uPl.y*exp(-pow((uv.x-uPl.x)/.05,2.))*(.55+.45*cos(uv.y*6.2832));transformed+=normal*vPm*uRad*.75;",
        fd: "uniform float uOff;uniform float uLen;uniform float uDim;uniform vec3 uLip;varying vec2 vUu;varying float vPm;",
        frag: `{float a=vUu.y*6.2832,ph=vUu.x*uLen-uOff;vec3 cq=vec3(ph*4.,cos(a)*.9,sin(a)*.9);float pk=smoothstep(.52,.8,c3n(cq))*smoothstep(.25,.6,c3n(cq*.35+7.));
float n=c3f(vec3(vUu.x*uLen*6.,cos(a)*2.,sin(a)*2.));vec3 c=diffuseColor.rgb*(.5+.22*n);c*=1.+.45*pk;c=mix(c,uLip*(.7+.35*n),clamp(vPm*1.6,0.,1.));diffuseColor.rgb=c*uDim;}`,
        bump: ["c3f(vec3(vUu.x*uLen*9.,cos(vUu.y*6.2832)*3.,sin(vUu.y*6.2832)*3.))*.004", "1."] });
      const me = new T.Mesh(geo, m); me.renderOrder = 3; ctx.bM.add(me); V.mesh = me; V.off = 0;
    });
  }
  function heartUpd(ctx, i, S, dt, tAbs) {
    if (!ctx.heartOk) return;
    const T = ctx.T, s = ctx.hs, e = ctx.e, col = ctx.col;
    // съкращение по фазата: надлъжно 7 %, радиално 5 % (около оста върх → основа)
    ctx.bS.scale.set(1 - 0.05 * e, 1 - 0.07 * e, 1 - 0.05 * e);
    ctx.gH.updateMatrixWorld(true);
    const iE = num(S.iEndo, 70), iP = num(S.iEpi, 70), iR = num(S.iRV, 31), q = num(S.q, 70);
    const vLV = 2.4 * (iE + iP) / 2 / 70, vRV = 2.4 * iR / 31, vV = 1.5 * q / 70;   // cm/s на екрана (забавено)
    const sv = num(S.SvO2, 27), kv = clamp((96 - sv) / 66, 0, 1);
    ctx.tc.copy(col.blood).lerp(col.ven, kv);   // венозна кръв по SvO₂
    // подчертаване по етап: етап 2 — LAD и ДКА; етап 7 — LAD (останалите съдове са по-тъмни); кръвта — по-светли пакети, които текат ∝ потока
    const st = clamp(num((S.p || {}).Sten, num(S.Sten, 0)), 0, 95) / 100;
    ctx.ves.forEach(V => {
      const main = V.nm === "LAD" || V.nm === "LM" || (i === 1 && V.nm === "RCA");
      spr(V.op, i === 0 || main ? 1 : 0.62, 5, dt); V.U.uDim.value = V.op.x;
      if (V.kind) V.mesh.material.color.copy(col.blood).lerp(col.ven, 0.25 + 0.35 * kv).multiplyScalar(0.45);
      const v = V.kind ? vV : V.grp === "RV" ? vRV : vLV; V.off += v * dt; if (V.off > 1e4) V.off -= 1e4; V.U.uOff.value = V.off;
      V.U.uPl.value.y = V.nm === "LAD" && st > 0.05 ? 0.25 + 0.9 * st : 0;   // плака в проксималната LAD (≈13 % от дължината), ∝ Sten
    });
    // исхемия на басейна на LAD (само етап 7): основен тон + IschEndo (петниста) / IschEpi (плътна)
    const iEn = num(S.IschEndo, 0), iEp = num(S.IschEpi, 0), U = ctx.hU.uIs.value;
    if (i === 6) U.set(clamp(Math.max(iEn, iEp) * 2.6, 0, 0.72), num(S.Transmural, 0) > 0.5 ? 1 : 0, 0.12); else U.set(0, 0, 0);
    // етикети
    const lab = (txt, pl, u) => { if (!pl) return; at(pl, u, ctx._a); ctx._a.applyMatrix4(ctx.bM.matrixWorld); if (facing(ctx, ctx._a)) label(ctx, TT(txt), ctx._a); };
    if (i === 0) { lab(TX.lad, ctx.vLAD && ctx.vLAD.pl, 0.55); lab(TX.lcx, ctx.vLCx && ctx.vLCx.pl, 0.55); lab(TX.rca, ctx.vRCA && ctx.vRCA.pl, 0.4); lab(TX.cs, ctx.vCS && ctx.vCS.pl, 0.55); ctx._b.copy(ctx.aoP).applyMatrix4(ctx.bM.matrixWorld); label(ctx, TT(TX.ao), ctx._b); }
    else if (i === 1) { lab(TX.lad, ctx.vLAD && ctx.vLAD.pl, 0.5); lab(TX.rca, ctx.vRCA && ctx.vRCA.pl, 0.35); lab(num(S.sys, 0) > 0.5 ? TX.sys : TX.dia, ctx.vLAD && ctx.vLAD.pl, 0.9); } // фазата е при върха (горе пречи на надписа за авторството)
    else { lab(TX.lad, ctx.vLAD && ctx.vLAD.pl, 0.62); ctx._b.copy(ctx.terrC).applyMatrix4(ctx.bM.matrixWorld); if (facing(ctx, ctx._b)) label(ctx, TT(TX.terr), ctx._b); if (st > 0.05 && ctx.vLAD) { at(ctx.vLAD.pl, 0.13, ctx._c); ctx._c.applyMatrix4(ctx.bM.matrixWorld); label(ctx, TT(TX.sten) + " " + Math.round(st * 100) + " %", ctx._c); } }
  }
  function facing(ctx, p) { const c = ctx.G.cam.position; return (p.x * c.x + p.y * c.y + p.z * c.z) / (Math.hypot(c.x, c.y, c.z) || 1) > -1.2; }

  // ================= СТЕНА НА ЛК (етап 3), 1 единица = 1 cm =================
  // блок от стената на ЛК (сегмент от пръстена, ≈75°): външен радиус 3,6 cm, стена 1,1 cm; x — по обиколката, y — радиално, z — по дългата ос.
  // Отгоре: епикардна мазнина (лобули) с LAD и предната интервентрикуларна вена (по дългата ос → на среза се виждат напречно);
  // отдолу: ендокард с трабекули. Срезът (z = WD/2) показва снопчетата влакна (ъгъл −60° → +60°) и отворените интрамурални артерии.
  // В систола стената се удебелява с 35 % навътре, а интрамуралните съдове се сплескват ∝ дълбочината.
  const WT = 1.1, WTOP = 0.55, WW = 4.6, WD = 2.0, RC = 3.6, XL = -0.85, XV = -0.42, YA = WTOP + 0.2, YV = WTOP + 0.09, RA = 0.2, RAL = 0.15, RVv = 0.14;
  const WY0 = WTOP - WT - 0.22, WYH = 1.82;
  const hs2 = (i, j) => { const s = Math.sin(i * 127.1 + j * 311.7) * 43758.5453; return s - Math.floor(s); };
  const vn2 = (x, y) => { const i = Math.floor(x), j = Math.floor(y), u = x - i, v = y - j, su = u * u * (3 - 2 * u), sv = v * v * (3 - 2 * v), a = hs2(i, j), b = hs2(i + 1, j), c = hs2(i, j + 1), d = hs2(i + 1, j + 1); return a + (b - a) * su + (c - a) * sv + (a - b - c + d) * su * sv; };
  // дебелина на мазнината (около LAD и вената, с „долина“ над артерията) и дълбочина на трабекулите (гребени по дългата ос)
  const fatH = (x, z) => 0.44 * Math.exp(-(((x - XL - 0.15 + 0.25 * (vn2(z * 2.2, 7) - 0.5)) / 0.48) ** 2)) * (0.7 + 0.6 * vn2(x * 4.5, z * 4.5)) * (1 - 0.74 * Math.exp(-(((x - XL) / 0.2) ** 2))) + 0.08 * sm((vn2(x * 1.6 + 3, z * 1.6) - 0.62) / 0.2);
  const trabH = (x, z) => 0.085 * sm((vn2(x * 2.4 + 0.7 * vn2(z * 0.8, x), z * 0.55) - 0.38) / 0.45) * (0.6 + 0.4 * vn2(x * 5, z * 1.3 + 5));
  function wmap(x, y, z, e, out) { const d = (WTOP - y) / WT, r = RC - Math.max(d, 0) * WT * (1 + 0.35 * e) + Math.max(-d, 0) * WT, a = x / RC; return out.set(r * Math.sin(a), r * Math.cos(a) - RC + WTOP, z); }
  function buildWall(ctx, T) {
    const low = ctx.low, g = ctx.gW, R = RNG(11), REAL = ctx.real;
    const U = ctx.wU = { uE: { value: 0 }, uIs: { value: new T.Vector2() }, uIc: { value: ctx.col.isch }, uCh: { value: null } };
    const def = `#define WTOP ${WTOP.toFixed(3)}\n#define WT ${WT.toFixed(3)}\n#define RC ${RC.toFixed(3)}\n#define WW ${WW.toFixed(3)}\n#define WY0 ${WY0.toFixed(3)}\n#define WYH ${WYH.toFixed(3)}\n` + (low ? "#define LOWQ\n" : "");
    // ---- интрамурални съдове върху среза (координати преди изкривяването): перфориращи → субепикардни клонки и субендокарден сплит
    const vs = ctx.wv = [], V2 = (x, y) => new T.Vector3(x, y, 0), tmp = new T.Vector3();
    const addV = (pts, r, kind) => { const pl = polyline(T, pts, 40); vs.push({ pl, r, kind }); return pl; };
    [XL, -1.8, 0.22, 1.08, 1.85].forEach((x0, k) => {
      const w1 = (R() - 0.5) * 0.16, y0 = k === 0 ? YA - RA + 0.03 : WTOP + 0.015;
      const pf = addV([V2(x0, y0), V2(x0 + w1 * 0.3, WTOP - 0.12), V2(x0 + w1, WTOP - 0.36 * WT), V2(x0 - w1, WTOP - 0.62 * WT), V2(x0 + w1 * 0.4, WTOP - 0.86 * WT)], 0.045, 1);
      const sd = k % 2 ? -1 : 1; at(pf, 0.26, tmp); addV([tmp.clone(), V2(tmp.x + sd * 0.18, tmp.y - 0.05), V2(tmp.x + sd * 0.36, tmp.y - 0.1)], 0.03, 2);
      at(pf, 1, tmp); [-1, 1].forEach(s2 => { if (x0 + s2 * 0.42 > WW / 2 - 0.05 || x0 + s2 * 0.42 < -WW / 2 + 0.05) return; addV([tmp.clone(), V2(tmp.x + s2 * 0.2, tmp.y - 0.05), V2(tmp.x + s2 * 0.42, tmp.y - 0.08 + (R() - 0.5) * 0.04)], 0.034, 3); });
    });
    // карта на лумена (1 − разстояние/1,5r) → в шейдъра праг според притискането
    const CW = low ? 768 : 1024, CH = Math.round(CW * WYH / WW), cv = document.createElement("canvas"); cv.width = CW; cv.height = CH;
    const c2 = cv.getContext("2d"); c2.fillStyle = "#000"; c2.fillRect(0, 0, CW, CH); c2.globalCompositeOperation = "lighten"; c2.lineCap = "round"; c2.lineJoin = "round";
    const px = x => (x + WW / 2) / WW * CW, py = y => (1 - (y - WY0) / WYH) * CH, NPs = 16;
    for (let k = 0; k < NPs; k++) {
      const v = Math.round(255 * (k + 1) / NPs); c2.strokeStyle = `rgb(${v},${v},${v})`;
      vs.forEach(V => { c2.lineWidth = Math.max(0.5, 3 * V.r * (1 - k / NPs) * CW / WW); c2.beginPath(); for (let j = 0; j <= 30; j++) { at(V.pl, j / 30, tmp); if (j) c2.lineTo(px(tmp.x), py(tmp.y)); else c2.moveTo(px(tmp.x), py(tmp.y)); } c2.stroke(); });
    }
    const tex = ctx.chTex = new T.CanvasTexture(cv); tex.minFilter = T.LinearFilter; tex.generateMipmaps = false; U.uCh.value = tex;
    // ---- блок: кутия с мазнина отгоре и трабекули отдолу (изместени върхове), после изкривяване по дъгата във върховия шейдър
    const nx = low ? 72 : 120, ny = low ? 18 : 28, nz = low ? 30 : 48;
    const geo = new T.BoxGeometry(WW, WT, WD, nx, ny, nz); geo.translate(0, WTOP - WT / 2, 0);
    const P = geo.attributes.position, N0 = geo.attributes.normal, fc = new Float32Array(P.count);
    for (let i = 0; i < P.count; i++) {
      const ny0 = N0.getY(i), nz0 = N0.getZ(i); fc[i] = ny0 > 0.5 ? 0 : ny0 < -0.5 ? 1 : nz0 > 0.5 ? 2 : 3;
      const x = P.getX(i), y = P.getY(i), z = P.getZ(i), d = (WTOP - y) / WT;
      P.setY(i, y + fatH(x, z) * (1 - sm(d / 0.22)) - trabH(x, z) * sm((d - 0.72) / 0.28));
    }
    geo.setAttribute("fc", new T.BufferAttribute(fc, 1)); geo.computeVertexNormals();
    const slab = new T.Mesh(geo, ctx.mat("#ffffff", { roughness: 0.5, clearcoat: REAL && !low ? 0.22 : 0, clearcoatRoughness: 0.4, envMapIntensity: REAL ? 0.25 : 0.12 }));
    patch(slab.material, "wall", {
      U, vor: 1, def, vd: "uniform float uE;attribute float fc;varying float vFc;", vtx: "vFc=fc;",
      nrm: "float wa=position.x/RC;vec3 objectNormal=vec3(normal.x*cos(wa)+normal.y*sin(wa),-normal.x*sin(wa)+normal.y*cos(wa),normal.z);",
      pos: "float wd=(WTOP-position.y)/WT;float wr=RC-max(wd,0.)*WT*(1.+.35*uE)+max(-wd,0.)*WT;float wa2=position.x/RC;vec3 transformed=vec3(wr*sin(wa2),wr*cos(wa2)-RC+WTOP,position.z);",
      fd: "uniform float uE;uniform vec2 uIs;uniform vec3 uIc;uniform sampler2D uCh;varying float vFc;float gH;float gRo;",
      frag: `{vec3 p=vOp;float d=(WTOP-p.y)/WT,dc=clamp(d,0.,1.),a=mix(-1.05,1.05,dc);vec3 fd=vec3(cos(a),0.,sin(a)),sd=vec3(-sin(a),0.,cos(a));float fl=dot(p,fd),fs=dot(p,sd);
vec3 vo=vorL(vec3(fl*1.4,p.y*15.,fs*15.));float sep=1.-smoothstep(.02,.09,vo.y);float fib=c3n(vec3(fl*3.,p.y*55.,fs*55.));float big=c3f(p*2.3+3.);
vec3 col=mix(vec3(.12,.016,.02),vec3(.27,.047,.052),.45*fib+.3*big+.25*vo.z);col=mix(col,vec3(.40,.16,.155),sep*.5);gH=.25*fib+.3*big-.5*sep;gRo=.5;
if(vFc<.5&&p.y<WTOP+.025){col=mix(vec3(.13,.02,.024),vec3(.28,.05,.056),.6*big+.4*fib);gH=.4*big;gRo=.48;}
if(vFc>.5&&vFc<1.5){float en=c3f(p*9.);col=vec3(.25,.05,.056)*(.8+.35*en);gH=.5*en;gRo=.36;}
float fw=smoothstep(WTOP+.012,WTOP+.05,p.y);if(fw>0.){vec3 col0=col;float gH0=gH;vec3 fv=vorL(p*7.);float lb=1.-smoothstep(.02,.12,fv.y);float vv=1.-smoothstep(.0,.04,abs(c3n(p*vec3(5.,5.,2.))-.5));col=vec3(.56,.22,.17)*(.8+.22*fv.z+.1*c3n(p*40.));col=mix(col,vec3(.34,.09,.08),lb*.35);col=mix(col,vec3(.2,.02,.03),vv*.5);gH=1.2*(1.-fv.x*fv.x)-.8*lb;gRo=mix(gRo,.42,fw);col=mix(col0,col,fw);gH=mix(gH0,gH,fw);}
float im=d<0.?0.:max(uIs.y,uIs.x*smoothstep(.58,.74,dc));float lu=dot(col,vec3(.299,.587,.114));col=mix(col,uIc*(.25+1.6*lu),clamp(im,0.,1.)*.62);
if(vFc>1.5&&vFc<2.5){float v=texture2D(uCh,vec2((p.x+WW*.5)/WW,(p.y-WY0)/WYH)).r;float c=uE*(.12+.8*pow(dc,1.6));float tl=1.-(1.-c)/1.5,tr=1.-(1.45-c)/1.5;
float Lm=smoothstep(tl-.015,tl+.015,v),Rm=smoothstep(tr-.02,tr+.02,v)*(1.-Lm);col=mix(col,vec3(.46,.15,.15),Rm*.8);col=mix(col,vec3(.07,.006,.01)*(.8+.4*fib),Lm);gH=mix(gH,.6,Rm)-Lm*1.2;gRo=mix(gRo,.16,Lm);}
diffuseColor.rgb=col;}`,
      rgh: REAL ? "roughnessFactor=gRo;" : "roughnessFactor=max(gRo,.75);",
      bump: ["gH*.012", "1."]
    });
    g.add(slab); ctx.slab = slab;
    // ---- LAD и вена: истински тръби по дългата ос; на среза — пръстен (стена) и лумен с кръв
    const mkV = (x, y, r0, r1, cW, cR, cL, key) => {
      const c = wmap(x, y, 0, 0, new T.Vector3()), gg = new T.Group(); gg.position.set(c.x, c.y, 0); g.add(gg);
      const seg = low ? 22 : 36, mW = ctx.mat(cW, { roughness: 0.36, clearcoat: REAL && !low ? 0.6 : 0, clearcoatRoughness: 0.25, envMapIntensity: REAL ? 0.7 : 0.2 });
      patch(mW, key + "o" + (REAL ? 1 : 0), { frag: "diffuseColor.rgb*=.82+.3*c3f(vOp*vec3(40.,40.,6.));", bump: ["c3f(vOp*vec3(60.,60.,9.))*.004", "1."] });
      gg.add(new T.Mesh(new T.CylinderGeometry(r1, r1, WD, seg, 1, true).rotateX(Math.PI / 2), mW));
      const mR = ctx.mat(cR, { roughness: 0.45, envMapIntensity: REAL ? 0.5 : 0.15 });
      patch(mR, key + "r" + (REAL ? 1 : 0), { frag: "{float rr=length(vOp.xy);diffuseColor.rgb*=.78+.3*c3n(vec3(rr*260.,atan(vOp.y,vOp.x)*4.,1.));}", bump: ["c3n(vec3(length(vOp.xy)*260.,atan(vOp.y,vOp.x)*4.,1.))*.003", "1."] });
      const mL = ctx.mat(cL, { roughness: 0.16, clearcoat: REAL ? 0.8 : 0, clearcoatRoughness: 0.1, envMapIntensity: REAL ? 0.8 : 0.2 });
      [1, -1].forEach(sz => { const r = new T.Mesh(new T.RingGeometry(r0, r1, seg, 1), mR), l = new T.Mesh(new T.CircleGeometry(r0, seg), mL); r.position.z = sz * (WD / 2 + 0.004); l.position.z = sz * (WD / 2 + 0.002); if (sz < 0) { r.rotation.y = l.rotation.y = Math.PI; } gg.add(r, l); });
      return gg;
    };
    ctx.wLAD = mkV(XL, YA, RAL, RA, "#8f3038", "#b86a70", "#4a0a10", "wa");
    mkV(XV, YV, 0.122, RVv, "#4a2f5e", "#6e4f78", "#2a1030", "wvn");
    // ---- кръв в отворените съдове на среза: малки тъмночервени елементи; плътност ∝ qEpi (горе) / qEndo (долу)
    const N = low ? 150 : 240; ctx.wp = ctx.pool(new T.SphereGeometry(1, 8, 6), new T.MeshStandardMaterial({ color: 0xffffff, roughness: 0.4 }), N, g, 2);
    ctx.wq = []; const tot = vs.reduce((a, V) => a + V.pl.len, 0);
    vs.forEach((V, k) => { const n = Math.max(3, Math.round(N * V.pl.len / tot)); for (let j = 0; j < n && ctx.wq.length < N; j++) ctx.wq.push({ v: k, u: (j + R()) / n, slot: R(), jx: (R() - 0.5) * 1.2 }); });
  }
  function wallUpd(ctx, S, dt) {
    const e = ctx.e, U = ctx.wU; U.uE.value = e;
    U.uIs.value.set(clamp(num(S.IschEndo, 0) * 2.4, 0, 1), num(S.Transmural, 0) > 0.5 ? 1 : clamp(num(S.IschEpi, 0) * 2.4, 0, 1));
    const iE = num(S.iEndo, 70), iP = num(S.iEpi, 70), qE = num(S.qEndo, 76), qP = num(S.qEpi, 63);
    const dens = [1, clamp(qP / 110, 0.12, 1), clamp(qP / 110, 0.12, 1), clamp(qE / 110, 0.08, 1)];
    const P = ctx.wp; P.n = 0; const col = ctx.col.blood, z = WD / 2 + 0.007;
    ctx.wq.forEach(o => {
      const V = ctx.wv[o.v], kd = V.kind;
      at(V.pl, o.u, ctx._a, ctx._t); const d = clamp((WTOP - ctx._a.y) / WT, 0, 1);
      // скорост: перфориращите ∝ iEpi → iEndo по дълбочината; субепикардните ∝ iEpi; сплитът ∝ iEndo
      const i = kd === 1 ? iP + (iE - iP) * sm(d / 0.8) : kd === 2 ? iP : iE;
      o.u += 0.5 * Math.max(0, i) / 70 * dt / V.pl.len; if (o.u > 1) o.u -= 1;
      if (o.slot > (kd === 1 ? (d < 0.5 ? dens[1] : dens[3]) : dens[kd])) return;
      const f = 1 - e * (0.12 + 0.8 * Math.pow(d, 1.6)); if (f < 0.2) return;
      const off = o.jx * V.r * f * 0.55; ctx._a.x += -ctx._t.y * off; ctx._a.y += ctx._t.x * off;
      const a = ctx._a.x / RC; wmap(ctx._a.x, ctx._a.y, z, e, ctx._b);
      ctx._t.set(ctx._t.x * Math.cos(a) + ctx._t.y * Math.sin(a), -ctx._t.x * Math.sin(a) + ctx._t.y * Math.cos(a), 0);
      ctx._q.setFromUnitVectors(ctx._y, ctx._t); const r = V.r * 0.42 * (0.5 + 0.5 * f); ctx._s.set(r, r * 2.4, r * 0.5); ctx._m.compose(ctx._b, ctx._q, ctx._s);
      P.m.setMatrixAt(P.n, ctx._m); P.m.setColorAt(P.n, col); P.n++;
    });
    const zf = WD / 2 + 0.05;
    label(ctx, TT(TX.epiA), wmap(XL, YA + RA + 0.22, zf, e, ctx._a));
    label(ctx, TT(TX.epi), wmap(1.5, WTOP + 0.12, 0.2, e, ctx._b));
    label(ctx, TT(TX.sendo), wmap(-1.3, WTOP - WT * 0.86, zf, e, ctx._c));
    label(ctx, TT(TX.endo), wmap(1.45, WTOP - WT - 0.2, zf, e, ctx._d));
  }

  // ---------- общи: набраздено мускулно влакно (кардиомиоцит) — саркомери 2 µm, Z линии, вмъкнат диск (стъпаловиден) ----------
  function fiberMat(ctx, T, key, xd, sc, hl, rf) {
    const m = ctx.mat(C.myo, { roughness: 0.48, clearcoat: ctx.real && !ctx.low ? 0.35 : 0, clearcoatRoughness: 0.35, envMapIntensity: ctx.real ? 0.45 : 0.15 });
    patch(m, key, {
      U: { uXd: { value: xd } }, vor: 1, def: `#define FSC ${sc.toFixed(3)}\n#define FHL ${hl.toFixed(3)}\n#define FRF ${rf.toFixed(3)}\n`, fd: "uniform float uXd;float gH;",
      frag: `{vec3 p=vOp*FSC;float th=atan(p.z,p.y),rr=length(p.yz);
if(abs(p.x)>FHL-.05){vec2 mr;vec3 v=vor2(p.yz*.95,mr);float b=1.-smoothstep(.05,.16,v.y);vec3 c=vec3(.36,.07,.08)*(.85+.3*v.z);c=mix(c,vec3(.11,.02,.03),b*.8);c=mix(c,vec3(.2,.045,.055),smoothstep(FRF-.6,FRF,rr));diffuseColor.rgb=c;gH=-b;}
else{float xs=p.x+.3*c3n(p*.25);float m=abs(fract(xs*.5)-.5);float band=1.-.17*(1.-smoothstep(.37,.42,m))+.08*(1.-smoothstep(.04,.09,m))-.35*smoothstep(.46,.495,m);
float tx=c3n(vec3(p.x*.07,th*15.,rr*.3)),bg=c3f(p*.08);float xd=uXd+1.3*clamp(sin(th*4.+1.)*4.,-1.,1.),dk=1.-smoothstep(.12,.4,abs(p.x-xd));
diffuseColor.rgb*=band*(.5+.22*tx+.4*bg)*(1.-.6*dk);gH=-.6*smoothstep(.44,.5,m)+.4*tx-.9*dk;}}`,
      bump: ["gH*" + (0.05 / sc).toFixed(4), "1."]
    });
    m.color.multiplyScalar(0.7 + 0.28 * hs2(xd, rf)); m.color.g *= 0.92 + 0.12 * hs2(rf, xd);
    return m;
  }
  // органично влакно по x: некръгло сечение и леки стеснения (клетките не са идеални цилиндри); краищата са плосък срез
  function fibGeo(T, L, R, seg, nx, seed, amp) {
    const P = [], I = [], rnd = RNG(seed), f1 = rnd() * 6.28, f2 = rnd() * 6.28, f3 = rnd() * 6.28, k1 = (rnd() - 0.5) * 0.06, q = 0.12 + rnd() * 0.1, a = amp == null ? 1 : amp;
    const rr = (th, x) => R * (1 + a * (0.035 * Math.sin(2 * th + f1 + k1 * x) + 0.02 * Math.sin(3 * th + f2) + 0.012 * Math.sin(q * x + f3)));
    for (let i = 0; i <= nx; i++) { const x = -L / 2 + L * i / nx; for (let j = 0; j <= seg; j++) { const th = j / seg * 2 * Math.PI, r = rr(th, x); P.push(x, r * Math.cos(th), r * Math.sin(th)); } }
    for (let i = 0; i < nx; i++) for (let j = 0; j < seg; j++) { const a0 = i * (seg + 1) + j, b = a0 + seg + 1; I.push(a0, a0 + 1, b, a0 + 1, b + 1, b); }
    [-1, 1].forEach(sx => { const c = P.length / 3; P.push(sx * L / 2, 0, 0); for (let j = 0; j <= seg; j++) { const th = j / seg * 2 * Math.PI, r = rr(th, sx * L / 2); P.push(sx * L / 2, r * Math.cos(th), r * Math.sin(th)); }
      for (let j = 0; j < seg; j++) { if (sx > 0) I.push(c, c + 1 + j, c + 2 + j); else I.push(c, c + 2 + j, c + 1 + j); } });
    const g = new T.BufferGeometry(); g.setAttribute("position", new T.Float32BufferAttribute(P, 3)); g.setIndex(I); g.computeVertexNormals(); return g;
  }
  function rbcMat(ctx, T, rg) { return new T.MeshPhysicalMaterial({ vertexColors: !!rg.attributes.color, color: 0xffffff, roughness: 0.55, clearcoat: ctx.real && !ctx.low ? 0.25 : 0, clearcoatRoughness: 0.5, envMapIntensity: ctx.real ? 0.2 : 0.1 }); }

  // ================= КАПИЛЯРИ И КАРДИОМИОЦИТИ (етап 4), 1 единица = 1 µm =================
  // блок миокард: 4 влакна (⌀ 16 µm), средното е срязано надлъжно (миофибрили, митохондрии в редове, ядро, вмъкнат диск);
  // 4 капиляра (лумен ⌀ 5,4 µm) в цепките между влакната (≈1 на влакно); еритроцитите са „парашути“ (деформиран двойновдлъбнат диск).
  const FL = 72, RF = 8, RCo = 3.1, RCi = 2.7, NPC = 8;
  const FIBS = [[21, -6, -20], [-21, -6, 6], [0, -17, -8]], CAPS = [[11.3, 1.0], [-11.3, 1.0], [10.5, -11.5], [-10.5, -11.5]];
  function buildCap(ctx, T) {
    const low = ctx.low, g = ctx.gC, R = RNG(23), seg = low ? 28 : 44;
    // цели влакна
    FIBS.forEach(([y, z, xd], k) => { const m = new T.Mesh(fibGeo(T, FL, RF, seg, low ? 18 : 30, 101 + k, 1), fiberMat(ctx, T, "fib4", xd, 1, FL / 2, RF)); m.position.set(0, y, z); g.add(m); });
    // срязаното влакно: задна половина + равнина на среза
    const half = new T.Mesh(new T.CylinderGeometry(RF, RF, FL, seg, 1, false, Math.PI / 2, Math.PI).rotateZ(-Math.PI / 2), fiberMat(ctx, T, "fib4", 14, 1, FL / 2, RF)); g.add(half);
    const cm = ctx.mat(C.myo, { roughness: 0.45, clearcoat: ctx.real && !low ? 0.4 : 0, clearcoatRoughness: 0.3, envMapIntensity: ctx.real ? 0.45 : 0.15 });
    patch(cm, "cut4", {
      U: { uNc: { value: ctx.col.nuc } }, fd: "uniform vec3 uNc;float gH;",
      frag: `{vec3 p=vOp;float xs=p.x+.15*c3n(vec3(p.x*.2,p.y*.6,0.));float m=abs(fract(xs*.5)-.5);float band=1.-.2*(1.-smoothstep(.37,.42,m))+.1*(1.-smoothstep(.04,.09,m))-.4*smoothstep(.46,.495,m);
float ry=(p.y+6.3)/1.4;float dy=abs(fract(ry+.5)-.5)*1.4;float sp=(1.-smoothstep(.22,.5,dy))*step(-.5,ry)*step(ry,9.5);float mf=c3n(vec3(p.x*.1,p.y*3.2,1.));
vec3 c=vec3(band*(.8+.3*mf));c*=.72;c=mix(c,vec3(.42,.3,.33),sp*.5);float xd=14.+1.3*clamp(sin(p.y*1.1+.5)*4.,-1.,1.),dk=1.-smoothstep(.1,.35,abs(p.x-xd));c*=1.-.6*dk;
float e=length(vec2((p.x+10.)/4.4,(p.y-.6)/1.3)),nu=1.-smoothstep(.9,1.,e);diffuseColor.rgb*=c;diffuseColor.rgb=mix(diffuseColor.rgb,uNc*(.75+.5*c3n(p*2.6)),nu);diffuseColor.rgb*=1.-.35*smoothstep(7.2,7.95,abs(p.y));
gH=-.5*smoothstep(.44,.5,m)+.3*mf-.8*dk+.8*nu*(1.-e*e)-.3*sp;}`,
      bump: ["gH*.05", "1."]
    });
    const cut = new T.Mesh(new T.PlaneGeometry(FL, 2 * RF, 1, 1), cm); g.add(cut);
    // митохондрии: редове между миофибрилите, по една на саркомер (≈1,7 × 0,8 µm), с кристи
    const mi = [], stp = low ? 4 : 2;
    for (let k = 0; k < 10; k++) for (let x = -35; x <= 35; x += stp) {
      const y = -6.3 + k * 1.4, xx = x + (R() - 0.5) * 0.3;
      if (Math.hypot((xx + 10) / 5.2, (y - 0.6) / 1.9) < 1 || Math.abs(xx - 14) < 1.8) continue; mi.push([xx, y + (R() - 0.5) * 0.15, 0.05]);
    }
    ctx.mitoP = mi;
    const mmat = ctx.mat(C.mito, { roughness: 0.45, envMapIntensity: 0.35, clearcoat: 0 });
    patch(mmat, "mito", { frag: "diffuseColor.rgb*=.85+.3*smoothstep(-.3,.6,cos(vOp.x*19.));", bump: ["cos(vOp.x*19.)*.02", "1."] });
    const mm = new T.InstancedMesh(new T.SphereGeometry(1, 14, 10), mmat, mi.length);
    mi.forEach((p, k) => { ctx._m.compose(ctx._a.set(p[0], p[1], p[2]), ctx._q.identity(), ctx._s.set(0.85 + R() * 0.15, 0.45, 0.45)); mm.setMatrixAt(k, ctx._m); }); g.add(mm);
    // капиляри: ендотел (полупрозрачен, удължени клетки с ядра)
    const em = ctx.mat(C.cap, { transparent: true, opacity: 0.24, depthWrite: false, side: T.DoubleSide, roughness: 0.3, envMapIntensity: ctx.real ? 0.6 : 0.2 });
    patch(em, "cap4", { vor: 1, fd: "float gH;", frag: `{vec3 p=vOp;float th=atan(p.z,p.y);vec2 mr;vec3 v=vor2(vec2(p.x/16.,th*${RCo.toFixed(2)}/7.),mr);float bd=1.-smoothstep(.02,.07,v.y);float e=length(mr*vec2(16.,7.)/vec2(3.5,1.4));float nu=1.-smoothstep(.8,1.,e);
diffuseColor.rgb*=mix(vec3(1.),vec3(.78,.6,.7),nu)*(1.-.25*bd);diffuseColor.a=min(1.,diffuseColor.a*(.75+.9*nu+.6*bd));gH=nu*(1.-e*e)*1.5+bd*.3;}`, bump: ["gH*.08", "1."] });
    CAPS.forEach(([y, z]) => { const c = new T.Mesh(new T.CylinderGeometry(RCo, RCo, FL, low ? 24 : 36, 1, true).rotateZ(-Math.PI / 2), em); c.position.set(0, y, z); c.renderOrder = 5; g.add(c); });
    // еритроцити — „парашут“: двойновдлъбнат диск (Evans–Fung), свит до ⌀ 5,3 µm и огънат по течението
    let rg;
    if (typeof b3RbcGeo === "function") { rg = b3RbcGeo(T, 7.8, low ? 20 : 32); const p = rg.attributes.position; for (let i = 0; i < p.count; i++) { const x = p.getX(i), z = p.getZ(i), r = Math.hypot(x, z) / 3.9; p.setXYZ(i, x * 0.68, p.getY(i) - 1.6 * r * r, z * 0.68); } rg.rotateZ(-Math.PI / 2); rg.computeVertexNormals(); }
    else rg = new T.SphereGeometry(1, 16, 10).scale(1, 2.6, 2.6);
    const NR = CAPS.length * NPC; rg.deleteAttribute("color"); ctx.rbcC = ctx.pool(rg, rbcMat(ctx, T, rg), NR, g);
    ctx.rbcX = new Float32Array(NR); for (let k = 0; k < NR; k++) ctx.rbcX[k] = -FL / 2 - 3 + ((k % NPC) + R() * 0.5) * (FL + 6) / NPC;
    // O₂ (две слети сфери)
    const og = merge(T, [[new T.SphereGeometry(0.3, 10, 8), -0.19, 0, 0], [new T.SphereGeometry(0.3, 10, 8), 0.19, 0, 0]]);
    const NO = low ? 48 : 72; ctx.o2 = ctx.pool(og, ctx.mat(C.o2, { roughness: 0.4, clearcoat: 0 }), NO, g, 6);
    ctx.o2S = { N: NO, age: new Float32Array(NO).fill(-1), life: new Float32Array(NO), P: new Float32Array(NO * 9), acc: 0, R };
  }
  function capUpd(ctx, S, dt, tAbs) {
    const col = ctx.col, p = S.p || {}, q = num(S.q, 70), Ex = clamp(num(S.Ex, 0.72), 0, 0.95), Sa = clamp(num(p.SaO2, 98), 50, 100), Sv = num(S.SvO2, Sa * (1 - Ex));
    // еритроцити: скорост ∝ q; сатурация от SaO₂ (артериоларен край) до SvO₂ (венуларен край) → цвят
    const v = 9 * clamp(q / 70, 0.15, 3.5), P = ctx.rbcC, L = FL + 6; P.n = 0;
    const satC = (sat, out) => out.copy(col.blood).lerp(col.deo, clamp((96 - sat) / 70, 0, 1));
    for (let k = 0; k < ctx.rbcX.length; k++) {
      let x = ctx.rbcX[k] + v * dt * (k >= 2 * NPC ? 0.8 : 1); if (x > FL / 2 + 3) x -= L; ctx.rbcX[k] = x;
      if (Math.abs(x) > FL / 2 + 0.5) continue;
      const c = CAPS[Math.floor(k / NPC)], xn = clamp((x + FL / 2) / FL, 0, 1), sat = Sa - (Sa - Sv) * Math.pow(xn, 0.85);
      ctx._q.setFromAxisAngle(ctx._z, Math.sin(k * 2.3 + tAbs * 0.7) * 0.06); ctx._m.compose(ctx._a.set(x, c[0] + Math.sin(k * 2.1) * 0.12, c[1] + Math.cos(k * 1.7) * 0.12), ctx._q, ctx._s.set(1, 1, 1));
      P.m.setMatrixAt(P.n, ctx._m); P.m.setColorAt(P.n, satC(sat, ctx.tc).multiplyScalar(0.75)); P.n++;
    }
    // O₂: брой ∝ MVO₂; път: еритроцит → стена на капиляра → интерстиций → митохондрия в срязаното влакно
    const O = ctx.o2S, rate = 1.25 * num(S.MVO2, 10), mi = ctx.mitoP, life = 1.6; O.acc += rate * dt;
    while (O.acc >= 1) {
      O.acc -= 1; let k = -1; for (let j = 0; j < O.N; j++) if (O.age[j] < 0) { k = j; break; } if (k < 0) break;
      const ci = O.R() < 0.5 ? 0 : 1, c = CAPS[ci], sg = c[0] > 0 ? 1 : -1, x0 = clamp(ctx.rbcX[ci * NPC + Math.floor(O.R() * NPC)], -FL / 2 + 2, FL / 2 - 2);
      let best = mi[0], bd = 1e9; for (let t = 0; t < 6; t++) { const m = mi[Math.floor(O.R() * mi.length)], d = Math.abs(m[0] - x0) + 0.6 * Math.abs(m[1] - sg * 5); if (d < bd) { bd = d; best = m; } }
      O.P.set([x0, c[0] - sg * 1.6, c[1] - 0.4, (x0 + best[0]) / 2 + (O.R() - 0.5) * 2, sg * 8.4, 0.9, best[0], best[1], 0.42], 9 * k); O.age[k] = 0; O.life[k] = life * (0.8 + 0.4 * O.R());
    }
    const P2 = ctx.o2; P2.n = 0;
    for (let k = 0; k < O.N; k++) {
      if (O.age[k] < 0) continue; O.age[k] += dt; const t = O.age[k] / O.life[k]; if (t >= 1) { O.age[k] = -1; continue; }
      const u = sm(t), a = 9 * k, A = O.P, w0 = (1 - u) * (1 - u), w1 = 2 * u * (1 - u), w2 = u * u;
      ctx._a.set(w0 * A[a] + w1 * A[a + 3] + w2 * A[a + 6], w0 * A[a + 1] + w1 * A[a + 4] + w2 * A[a + 7], w0 * A[a + 2] + w1 * A[a + 5] + w2 * A[a + 8]);
      ctx._a.x += Math.sin(k * 3.1 + t * 9) * 0.15; const sc = t > 0.85 ? (1 - t) / 0.15 : Math.min(1, t * 8);
      ctx._q.setFromAxisAngle(ctx._y, k + t * 4); ctx._s.set(sc, sc, sc); ctx._m.compose(ctx._a, ctx._q, ctx._s);
      P2.m.setMatrixAt(P2.n, ctx._m); P2.m.setColorAt(P2.n, col.o2); P2.n++;
    }
    label(ctx, TT(TX.capl), ctx._a.set(-24, 11.3 + RCo + 1.5, 1.5));
    label(ctx, TT(TX.cmc), ctx._b.set(-22, 21 + 6.2, 0));
    label(ctx, TT(TX.mito), ctx._c.set(4, -4.9, 0.6));
    label(ctx, "SvO₂ " + Math.round(Sv) + " %", ctx._b.set(FL / 2 + 1, 11.3 + RCo + 1.4, 1));
  }

  // ================= АРТЕРИОЛА (етап 5), 1 единица = 10 µm =================
  // сегмент с „стъпаловиден“ разрез на слоевете: вляво — само ендотел (полупрозрачен, вижда се кръвта); в средата — пласт вретеновидни
  // гладкомускулни клетки, навити спирално; вдясно — адвентиция (колаген); десният край е напречен срез на всички слоеве.
  const AL = 30, ARMAX = 4.0, AX1 = -6, AX2 = 4, AE = 0.1, AT = 0.45, AA = 0.55, AFY = -(ARMAX + AE + AT * 1.45 + AA + 1.0);
  function ptube(T, x0, x1, nx, nth, nr, parts, rag) {   // дебела тръба в параметри (x, θ, s); s = 0 вътре, 1 вън; kn: 0/1 повърхности, 2 — краища
    const P = [], K = [], F = [], I = [], t0 = -0.75 * Math.PI, xs = (u, th) => x0 + (rag ? rag(th) * (1 - u) : 0) + (x1 - x0) * u;
    const grid = (nu, nv, f) => { const b = P.length / 3; for (let v = 0; v <= nv; v++) for (let u = 0; u <= nu; u++) { const r = f(u / nu, v / nv); P.push(r[0], r[1], r[2]); K.push(r[3]); F.push(r[4], 0, 0); } for (let v = 0; v < nv; v++) for (let u = 0; u < nu; u++) { const a = b + v * (nu + 1) + u, c = a + nu + 1; I.push(a, c, a + 1, a + 1, c, c + 1); } };
    if (parts.includes("i")) grid(nx, nth, (u, v) => { const th = t0 + 2 * Math.PI * v; return [xs(u, th), th, 0, 0, 0]; });
    if (parts.includes("o")) grid(nx, nth, (u, v) => { const th = t0 + 2 * Math.PI * v; return [xs(u, th), th, 1, 1, 0]; });
    if (parts.includes("a")) grid(nth, nr, (u, v) => { const th = t0 + 2 * Math.PI * u; return [xs(0, th), th, v, 2, -1]; });
    if (parts.includes("b")) grid(nth, nr, (u, v) => { const th = t0 + 2 * Math.PI * u; return [x1, th, v, 2, 1]; });
    const g = new T.BufferGeometry(); g.setAttribute("position", new T.Float32BufferAttribute(P, 3)); g.setAttribute("kn", new T.Float32BufferAttribute(K, 1)); g.setAttribute("fn", new T.Float32BufferAttribute(F, 3)); g.setIndex(I); return g;
  }
  function buildArt(ctx, T) {
    const low = ctx.low, g = ctx.gA, R = RNG(31), REAL = ctx.real;
    const U = ctx.aU = { uR: { value: 3 }, uK: { value: 1 } };
    const def = `#define AE ${AE.toFixed(3)}\n#define AT ${AT.toFixed(3)}\n#define AA ${AA.toFixed(3)}\n`;
    const layer = (key, hex, ri, ro, parts, x0, x1, o, frag, rag) => {
      const m = ctx.mat(hex, Object.assign({ side: T.DoubleSide, roughness: 0.5, clearcoat: REAL && !low ? 0.4 : 0, clearcoatRoughness: 0.3, envMapIntensity: REAL ? 0.45 : 0.15 }, o));
      patch(m, key, { U, vor: 1, def: def + `#define RI (${ri})\n#define RO (${ro})\n`, face: 1, vd: "uniform float uR;uniform float uK;attribute float kn;attribute vec3 fn;varying float vK;", vtx: "vK=kn;",
        nrm: "vec3 objectNormal=kn<.5?-vec3(0.,cos(position.y),sin(position.y)):kn<1.5?vec3(0.,cos(position.y),sin(position.y)):vec3(fn.x,0.,0.);",
        pos: "float rho=mix(RI,RO,position.z);vec3 transformed=vec3(position.x,rho*cos(position.y),rho*sin(position.y));",
        fd: "uniform float uR;uniform float uK;varying float vK;float gH;", frag, bump: ["gH*.02", "1."] });
      const me = new T.Mesh(ptube(T, x0, x1, low ? 40 : 70, low ? 40 : 64, 4, parts, rag), m); me.frustumCulled = false; g.add(me); return me;
    };
    // ендотел: удължени клетки (≈55 × 13 µm) с ядра; полупрозрачен → кръвта се вижда
    const en = layer("aen", C.endo, "uR", "uR+AE", "iob", -AL / 2, AL / 2, { transparent: true, opacity: 0.42, depthWrite: false, roughness: 0.3 },
      `{vec3 p=vOp;float rr=mix(RI,RO,p.z);vec2 mr;vec3 v=vor2(vec2(p.x/5.5,p.y*rr/1.3),mr);float bd=1.-smoothstep(.02,.07,v.y);float e=length(mr*vec2(5.5,1.3)/vec2(1.1,.42));float nu=1.-smoothstep(.75,1.,e);
diffuseColor.rgb*=mix(vec3(1.),vec3(.8,.6,.72),nu)*(1.-.22*bd)*(.9+.15*c3n(p*vec3(2.,6.,6.)));diffuseColor.a=min(1.,diffuseColor.a*(.8+1.2*nu+.6*bd));gH=nu*(1.-e*e)+.3*bd;if(vK>1.5){diffuseColor.a=.95;gH=0.;}}`);
    en.renderOrder = 5;
    // медия: напречен срез в десния край (клетките са срязани напречно, някои с ядро)
    layer("ame", C.smc, "uR+AE", "uR+AE+AT*uK", "b", AX1, AL / 2, {},
      `{vec3 p=vOp;float rr=mix(RI,RO,p.z);vec2 mr;vec3 v=vor2(vec2(p.y*rr/.9,p.z*2.2),mr);float bd=1.-smoothstep(.03,.1,v.y);float nu=(1.-smoothstep(.1,.2,length(mr*vec2(1.,2.))))*step(.45,v.z);
diffuseColor.rgb*=(.85+.2*v.z)*(1.-.45*bd);diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.33,.12,.3),nu);gH=-bd+nu;}`);
    // адвентиция: колагенови снопчета и фибробласти; левият ръб е неравен (отпрепарирана)
    layer("aad", C.adv, "uR+AE+AT*uK", "uR+AE+AT*uK+AA", "oab", AX2, AL / 2, { roughness: 0.6 },
      `{vec3 p=vOp;float rr=mix(RI,RO,p.z);vec3 q=vec3(p.x,p.y*rr,p.z*AA);float w=c3n(q*vec3(1.2,1.2,6.));float fb=c3n(vec3(q.x*2.5+2.*w,q.y*9.+3.*w,q.z*9.));float fb2=c3f(q*3.);
vec3 c=vec3(.48+.5*fb+.34*fb2)*vec3(1.,.9,.9);vec2 mr;vec3 v=vor2(vec2(q.x/1.6,q.y/.6),mr);float nu=(1.-smoothstep(.6,1.,length(mr*vec2(1.6,.6)/vec2(.45,.12))))*step(.88,v.z);c=mix(c,vec3(.55,.38,.58),nu*.6);
diffuseColor.rgb*=c;gH=fb*.8+fb2*.4+nu*.5;}`, th => 0.35 * (vn2(th * 1.7, 3.1) - 0.5) + 0.15 * Math.sin(th * 5));
    // гладкомускулни клетки: вретена (≈100 × 6 µm) около ендотела, спирално навити, с ядро в средата; при свиване — по-дебели (uK)
    const ns = low ? 16 : 26, nc = low ? 8 : 12, pol = [], idx = [];
    for (let i = 0; i <= ns; i++) for (let j = 0; j <= nc; j++) pol.push(i / ns - 0.5, 2 * Math.PI * j / nc, 0);
    for (let i = 0; i < ns; i++) for (let j = 0; j < nc; j++) { const a = i * (nc + 1) + j, b = a + 1, c = a + nc + 1, d = c + 1; idx.push(a, c, b, b, c, d); }
    const sg = new T.BufferGeometry(); sg.setAttribute("position", new T.Float32BufferAttribute(pol, 3)); sg.setIndex(idx);
    const xs0 = AX1 + 0.3, xs1 = AL / 2 - 0.3, dxr = low ? 0.6 : 0.5, nring = Math.floor((xs1 - xs0) / dxr) + 1, NS = nring * 3, cvA = new Float32Array(NS * 3);
    const smm = ctx.mat(C.smc, { roughness: 0.5, clearcoat: REAL && !low ? 0.35 : 0, clearcoatRoughness: 0.3, envMapIntensity: REAL ? 0.4 : 0.15 });
    patch(smm, "smc", { U, def, vd: "uniform float uR;uniform float uK;attribute vec3 cv;", fd: "float gH;",
      nrm: "float s0=position.x,f0=position.y;float tk0=pow(max(cos(3.14159*s0),0.),.6),nb0=exp(-s0*s0/.004)*.4;float tr0=max(AT*uK*tk0*(1.+nb0)*.5,.01),w0=max(cv.y*tk0*(1.+nb0*.5),.01),th0=s0*cv.x;vec3 objectNormal=normalize(vec3(cos(f0)/w0,sin(f0)/tr0*cos(th0),sin(f0)/tr0*sin(th0)));",
      pos: "float s=position.x,f=position.y;float tk=pow(max(cos(3.14159*s),0.),.6),nb=exp(-s*s/.004)*.4;float tr=AT*uK*tk*(1.+nb),w=cv.y*tk*(1.+nb*.5),th=s*cv.x;float rho=uR+AE+tr*(.5+.5*sin(f));vec3 transformed=vec3(s*cv.z+w*cos(f),rho*cos(th),rho*sin(th));",
      frag: "{vec3 p=vOp;float st=c3n(vec3(p.x*30.,p.y*2.,0.));float nu=exp(-p.x*p.x/.0035);diffuseColor.rgb*=(.82+.22*st)*(1.-.3*nu);diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.3,.08,.14),nu*.45);gH=st*.6+nu*.8;}",
      bump: ["gH*.02", "1."] });
    const smc = new T.InstancedMesh(sg, smm, NS); smc.frustumCulled = false; smc.instanceColor = new T.InstancedBufferAttribute(new Float32Array(NS * 3), 3);
    for (let k = 0; k < nring; k++) for (let j = 0; j < 3; j++) {
      const n = 3 * k + j, x = xs0 + k * dxr + (R() - 0.5) * 0.08; cvA[3 * n] = 2 * Math.PI / 3 * 1.3 * (0.9 + 0.2 * R()); cvA[3 * n + 1] = 0.3 * (0.9 + 0.2 * R()); cvA[3 * n + 2] = 0.28;
      ctx._q.setFromAxisAngle(ctx._x, k * 2.4 + j * 2 * Math.PI / 3 + (R() - 0.5) * 0.3); ctx._m.compose(ctx._a.set(x, 0, 0), ctx._q, ctx._s.set(1, 1, 1)); smc.setMatrixAt(n, ctx._m);
      const b = 0.86 + 0.2 * R(); ctx.tc.setRGB(b, b * (0.95 + 0.05 * R()), b); smc.setColorAt(n, ctx.tc);
    }
    sg.setAttribute("cv", new T.InstancedBufferAttribute(cvA, 3)); g.add(smc);
    // кардиомиоцити под артериолата (⌀ 19 µm), набраздени, с вмъкнати дискове
    [[-3.8, 0, 5], [-1.9, 0, 9], [0, 0, -4], [1.9, 0, 2], [3.8, 0, -9], [-2.85, -1.65, -2], [-0.95, -1.65, 6], [0.95, -1.65, -7], [2.85, -1.65, 11]].forEach(([z, dy, xd], k) => { const m = new T.Mesh(fibGeo(T, AL, 0.95 * (0.93 + 0.12 * R()), low ? 24 : 36, low ? 24 : 40, 201 + k, 1.7), fiberMat(ctx, T, "fib5", xd * 10, 10, AL * 5, 9.5)); m.position.set(0, AFY + dy, z); g.add(m); });
    // еритроцити (⌀ 7,8 µm) в лумена
    const rg = typeof b3RbcGeo === "function" ? b3RbcGeo(T, 0.782, low ? 16 : 24) : new T.SphereGeometry(0.39, 10, 8).scale(1, 0.35, 1);
    const NR = low ? 90 : 160; ctx.rbcA = ctx.pool(rg, rbcMat(ctx, T, rg), NR, g);
    ctx.raS = { N: NR, x: new Float32Array(NR), r: new Float32Array(NR), a: new Float32Array(NR), q: [] };
    for (let k = 0; k < NR; k++) { ctx.raS.x[k] = -AL / 2 + R() * AL; ctx.raS.r[k] = Math.sqrt(R()) * 0.88; ctx.raS.a[k] = R() * 2 * Math.PI; ctx.raS.q.push(new T.Quaternion().setFromEuler(new T.Euler(R() * 6, R() * 6, R() * 6))); }
    // аденозин: пуринов бицикъл (6- и 5-членен пръстен) + рибоза
    const ag = merge(T, [[new T.CylinderGeometry(0.26, 0.26, 0.09, 6), 0, 0, 0], [new T.CylinderGeometry(0.22, 0.22, 0.09, 5), 0.4, 0, 0.05], [new T.CylinderGeometry(0.2, 0.2, 0.09, 5), 0.78, 0, -0.28]]);
    const NA = low ? 28 : 40; ctx.ado = ctx.pool(ag, ctx.mat(C.ado, { roughness: 0.5, envMapIntensity: 0.4, clearcoat: 0 }), NA, g, 6);
    ctx.adS = { N: NA, age: new Float32Array(NA).fill(-1), life: new Float32Array(NA), P: new Float32Array(NA * 9), acc: 0, R };
  }
  function artUpd(ctx, S, dt) {
    const G = clamp(num(S.GEndo, 0.25), 0.036, 1), Rr = ARMAX * Math.pow(G, 0.25), q = num(S.q, 70);   // r ∝ (G/Gmax)^¼ (spec visual_map)
    const sp = ctx.aR = ctx.aR || SP(Rr); spr(sp, Rr, 4, dt); const R = sp.x;
    const K = 1 + 0.45 * clamp(1 - (R - ARMAX * 0.43) / (ARMAX * 0.57), 0, 1); ctx.aU.uR.value = R; ctx.aU.uK.value = K;
    // еритроцити: параболичен профил, средна скорост ∝ q / площ
    const A = ctx.raS, P = ctx.rbcA, vm = 3.2 * clamp(q / 70, 0.1, 4) * Math.pow(ARMAX * 0.707 / R, 2); P.n = 0;
    for (let k = 0; k < A.N; k++) {
      const rn = A.r[k], v = vm * 2 * (1 - rn * rn) + 0.1; let x = A.x[k] + v * dt; if (x > AL / 2) x -= AL; A.x[k] = x;
      const rr = rn * (R - 0.42); ctx._m.compose(ctx._a.set(x, rr * Math.cos(A.a[k]), rr * Math.sin(A.a[k])), A.q[k], ctx._s.set(1, 1, 1));
      P.m.setMatrixAt(P.n, ctx._m); P.m.setColorAt(P.n, ctx.col.bloodA); P.n++;
    }
    // аденозин от кардиомиоцитите към гладкия мускул, брой ∝ MVO₂
    const O = ctx.adS, rate = 0.75 * num(S.MVO2, 10), life = 2.2, rT = R + AE + AT * K; O.acc += rate * dt;
    while (O.acc >= 1) {
      O.acc -= 1; let k = -1; for (let j = 0; j < O.N; j++) if (O.age[j] < 0) { k = j; break; } if (k < 0) break;
      const x0 = AX1 + 0.6 + O.R() * (AX2 - AX1 - 1.2), zf = [-1.9, 0, 1.9][Math.floor(O.R() * 3)], th = -Math.PI / 2 + (O.R() - 0.5) * 1.1;
      O.P.set([x0, AFY + 0.97, zf, x0 + (O.R() - 0.5) * 2, AFY + 2.2, zf * 0.6, x0 + (O.R() - 0.5) * 1.5, Math.cos(th), Math.sin(th)], 9 * k); O.age[k] = 0; O.life[k] = life * (0.8 + 0.4 * O.R());
    }
    const P2 = ctx.ado; P2.n = 0;
    for (let k = 0; k < O.N; k++) {
      if (O.age[k] < 0) continue; O.age[k] += dt; const t = O.age[k] / O.life[k]; if (t >= 1) { O.age[k] = -1; continue; }
      const u = sm(t), a = 9 * k, B = O.P, w0 = (1 - u) * (1 - u), w1 = 2 * u * (1 - u), w2 = u * u;
      ctx._a.set(w0 * B[a] + w1 * B[a + 3] + w2 * B[a + 6], w0 * B[a + 1] + w1 * B[a + 4] + w2 * B[a + 7] * rT, w0 * B[a + 2] + w1 * B[a + 5] + w2 * B[a + 8] * rT);
      const sc = 0.5 * (t > 0.85 ? (1 - t) / 0.15 : Math.min(1, t * 6));
      ctx._q.setFromAxisAngle(ctx._y, k * 0.7 + t * 3); ctx._s.set(sc, sc, sc); ctx._m.compose(ctx._a, ctx._q, ctx._s);
      P2.m.setMatrixAt(P2.n, ctx._m); P2.m.setColorAt(P2.n, ctx.col.ado); P2.n++;
    }
    label(ctx, TT(TX.art) + " ⌀ " + Math.round(R * 20) + " µm", ctx._a.set(-11, R + 1.2, 0));
    label(ctx, TT(TX.endoL), ctx._b.set(-10.5, -R * 0.35, R * 0.95));
    label(ctx, TT(TX.smc), ctx._c.set(-1, (R + AT * K) * 0.5, (R + AT * K) * 0.88));
    label(ctx, TT(TX.adv), ctx._d.set(10, rT + AA + 0.5, 0.6));
    label(ctx, TT(TX.ado), ctx._a.set(-6.5, AFY + 2.1, 2.2));
    label(ctx, TT(TX.cmc), ctx._b.set(9, AFY - 0.2, 3.0));
  }

  // ================= LAD В НАДЛЪЖЕН РАЗРЕЗ (етап 6), 1 единица = 1 mm =================
  // предната половина е махната: срезът показва интима/плака, медия и адвентиция; плаката е ексцентрична (горе), с фиброзна шапка,
  // липидно (некротично) ядро с холестеролови цепнатини и положително ремоделиране на стената; около съда — епикардна мазнина.
  const SX = 10.5, SR0 = 1.75, SRO = 2.3, SXC = -1.5, SLP = 4.5;   // лумен ⌀ 3,5 mm, стена 0,55 mm; плака в центъра, дължина 9 mm
  const bump = x => (Math.abs(x - SXC) < SLP ? 0.5 + 0.5 * Math.cos(Math.PI * (x - SXC) / SLP) : 0);
  const GL_S = `float bmp(float x){return abs(x-(${SXC.toFixed(2)}))<${SLP.toFixed(2)}?.5+.5*cos(3.14159*(x-(${SXC.toFixed(2)}))/${SLP.toFixed(2)}):0.;}
vec3 sPos(float x,float th,float s){float b=bmp(x),rl=${SR0.toFixed(2)}*(1.-uSt*b),dy=-(${SR0.toFixed(2)}-rl)*.8;vec2 d=vec2(cos(th),-sin(th));float rm=.38*uSt*b*pow(max(cos(th),0.),1.5);
vec2 Pi=vec2(dy,0.)+rl*d,Pw=(${SR0.toFixed(2)}+rm)*d,Pm=(${(SR0 + 0.2).toFixed(2)}+rm)*d,Po=(${SRO.toFixed(2)}+rm)*d;vec2 P=s<.5?mix(Pi,Pw,s/.5):s<.7?mix(Pw,Pm,(s-.5)/.2):mix(Pm,Po,(s-.7)/.3);return vec3(x,P.x,P.y);}`;
  function buildSten(ctx, T) {
    const low = ctx.low, g = ctx.gS, U = ctx.sU = { uSt: { value: 0 } }, REAL = ctx.real;
    // геометрия в параметри (x, θ, s): лумен (s = 0) и външна повърхност (s = 1) — задната половина; срез z = 0 (θ = 0 и π); краища
    const pp = [], kn = [], fn = [], idx = [], nx = low ? 100 : 170, nth = low ? 22 : 36, nsx = 20;
    const grid = (nu, nv, f, flip) => { const b = pp.length / 3; for (let v = 0; v <= nv; v++) for (let u = 0; u <= nu; u++) { const r = f(u / nu, v / nv); pp.push(r[0], r[1], r[2]); kn.push(r[3]); fn.push(r[4], r[5], r[6]); } for (let v = 0; v < nv; v++) for (let u = 0; u < nu; u++) { const a = b + v * (nu + 1) + u, c = a + nu + 1; if (flip) idx.push(a, a + 1, c, a + 1, c + 1, c); else idx.push(a, c, a + 1, a + 1, c, c + 1); } };
    grid(nx, nth, (u, v) => [-SX + 2 * SX * u, Math.PI * v, 0, 0, 0, 0, 0], false);
    grid(nx, nth, (u, v) => [-SX + 2 * SX * u, Math.PI * v, 1, 1, 0, 0, 0], true);
    [0, Math.PI].forEach((th, k) => grid(nx, nsx, (u, v) => [-SX + 2 * SX * u, th, v, 2, 0, 0, 1], k === 1));
    [-1, 1].forEach(sx => grid(nth, nsx, (u, v) => [sx * SX, Math.PI * u, v, 2, sx, 0, 0], sx > 0));
    const geo = new T.BufferGeometry(); geo.setAttribute("position", new T.Float32BufferAttribute(pp, 3)); geo.setAttribute("pp", new T.Float32BufferAttribute(pp, 3)); geo.setAttribute("kn", new T.Float32BufferAttribute(kn, 1)); geo.setAttribute("fn", new T.Float32BufferAttribute(fn, 3)); geo.setIndex(idx);
    const m = ctx.mat("#ffffff", { side: T.DoubleSide, roughness: 0.5, clearcoat: REAL && !low ? 0.5 : 0, clearcoatRoughness: 0.28, envMapIntensity: REAL ? 0.55 : 0.15 });
    m.onBeforeCompile = sh => {
      Object.assign(sh.uniforms, U);
      sh.vertexShader = sh.vertexShader.replace("#include <common>", "#include <common>\nuniform float uSt;attribute vec3 pp;attribute float kn;attribute vec3 fn;varying vec3 vPP;varying float vK;\n" + GL_S)
        .replace("#include <beginnormal_vertex>", `vec3 objectNormal=fn;if(kn<1.5){vec3 a=sPos(pp.x+.03,pp.y,pp.z)-sPos(pp.x-.03,pp.y,pp.z),b=sPos(pp.x,pp.y+.03,pp.z)-sPos(pp.x,pp.y-.03,pp.z);objectNormal=normalize(cross(a,b));
vec3 c=sPos(pp.x,pp.y,pp.z);float bb=bmp(pp.x),rl=${SR0.toFixed(2)}*(1.-uSt*bb),dy=-(${SR0.toFixed(2)}-rl)*.8;vec2 rd=kn<.5?(c.yz-vec2(dy,0.)):c.yz;float sg=kn<.5?-1.:1.;if(dot(objectNormal.yz,rd)*sg<0.)objectNormal=-objectNormal;}`)
        .replace("#include <begin_vertex>", "vec3 transformed=sPos(pp.x,pp.y,pp.z);vPP=pp;vK=kn;");
      sh.fragmentShader = sh.fragmentShader.replace("#include <common>", "#include <common>\nuniform float uSt;varying vec3 vPP;varying float vK;float gH;float gRo;\n" + NOISE + "\n" + VOR + "\n" + GL_S)
        .replace("#include <normal_fragment_begin>", FACE_N)
        .replace("#include <roughnessmap_fragment>", "#include <roughnessmap_fragment>\n" + (REAL ? "roughnessFactor=gRo;" : "roughnessFactor=max(gRo,.75);"))
        .replace("#include <normal_fragment_maps>", "#include <normal_fragment_maps>\n" + BUMP("gH*.03", "1."))
        .replace("#include <color_fragment>", `#include <color_fragment>
{float x=vPP.x,th=vPP.y,s=vPP.z,b=bmp(x);vec3 P0=sPos(x,th,0.),W=sPos(x,th,.5);float tk=length(P0.yz-W.yz);float n=c3f(vec3(x*2.,th*3.,s*6.));vec3 c;gRo=.5;gH=n*.3;
if(vK<.5){c=mix(vec3(.30,.05,.06),vec3(.5,.26,.27),smoothstep(.3,1.2,tk))*(.85+.25*n);gRo=.22;gH=n*.4+c3n(vec3(x*6.,th*14.,0.))*.3;}
else if(vK<1.5){float vv=1.-smoothstep(.0,.06,abs(c3n(vec3(x*1.3,th*4.,1.))-.5));c=vec3(.46,.2,.19)*(.8+.35*n);c=mix(c,vec3(.22,.02,.03),vv*.7);gRo=.55;gH=n*.6-vv*.5;}
else if(s<.5){float dl=(s/.5)*tk;float fbr=c3n(vec3(x*2.,dl*25.,th*3.));vec3 fib=vec3(.60,.35,.36)*(.85+.25*fbr);
float cT=.2+.05*n;float core=smoothstep(cT,cT+.07,dl)*(1.-smoothstep(tk-.22,tk-.12,dl))*smoothstep(.55,.8,tk)*smoothstep(.25,.5,b);
vec2 mr;vec3 vc=vor2(vec2(x,dl)*3.2,mr);float an=vc.z*3.1416;vec2 dr=vec2(cos(an),sin(an));float cl=(1.-smoothstep(.012,.03,abs(dot(mr,vec2(-dr.y,dr.x)))))*(1.-smoothstep(.14,.22,abs(dot(mr,dr))))*step(.55,fract(vc.z*7.));
vec3 lip=vec3(.72,.17,.12)*(.75+.4*c3n(vec3(x*5.,dl*12.,th*7.)));lip=mix(lip,vec3(.7,.5,.5),cl*.7);
c=mix(mix(vec3(.45,.17,.17),fib,smoothstep(.06,.2,tk)),lip,core);gRo=mix(.42,.6,core);gH=fbr*.25*(1.-core)+(c3n(vec3(x*6.,dl*14.,1.))*.6-cl*.6)*core;}
else if(s<.7){float st=c3n(vec3(x*3.,s*60.,th*20.));c=vec3(.21,.035,.04)*(.8+.35*st);c=mix(c,vec3(.6,.38,.4),(1.-smoothstep(.0,.02,s-.5))*.7);gH=st*.4;}
else{vec2 mr;vec3 vv=vor2(vec2(x*2.,s*7.),mr);float vs=1.-smoothstep(.05,.11,vv.x);c=vec3(.47,.21,.2)*(.8+.35*n);c=mix(c,vec3(.2,.02,.03),vs*.8);gH=n*.5-vs*.6;gRo=.55;}
diffuseColor.rgb=c;}`);
    };
    m.customProgramCacheKey = () => "corsten2" + (REAL ? 1 : 0);
    const ves = new T.Mesh(geo, m); ves.frustumCulled = false; g.add(ves);
    // епикардна мазнина около задната половина на съда (лобули)
    // епикардна мазнина: непрекъсната лобулирана възглавница около задната половина на съда, срязана в същата равнина (z = 0)
    const R = RNG(43), FP = [], FT = [], FI = [], nfx = low ? 110 : 160, nft = low ? 30 : 44, nfs = 5;
    const fT = (x, th) => 0.35 + 0.8 * Math.pow(vn2(x * 0.7 + 3, th * 1.6), 1.4) + 0.12 * vn2(x * 1.6, th * 3.2) + 0.25 * Math.sin(th) * Math.sin(th);
    const fgrid = (nu, nv, f) => { const b0 = FP.length / 3; for (let v = 0; v <= nv; v++) for (let u = 0; u <= nu; u++) { const r = f(u / nu, v / nv); FP.push(r[0], r[1] * Math.cos(r[2]), -r[1] * Math.sin(r[2])); FT.push(r[2]); } for (let v = 0; v < nv; v++) for (let u = 0; u < nu; u++) { const a2 = b0 + v * (nu + 1) + u, c2 = a2 + nu + 1; FI.push(a2, c2, a2 + 1, a2 + 1, c2, c2 + 1); } };
    fgrid(nfx, nft, (u, v) => { const x = -SX + 2 * SX * u, th = Math.PI * v; return [x, SRO + 0.04 + fT(x, th), th]; });
    [0, Math.PI].forEach(th => fgrid(nfx, nfs, (u, v) => { const x = -SX + 2 * SX * u; return [x, SRO + 0.04 + v * fT(x, th), th]; }));
    [-SX, SX].forEach(x => fgrid(nft, nfs, (u, v) => { const th = Math.PI * u; return [x, SRO + 0.04 + v * fT(x, th), th]; }));
    const fg = new T.BufferGeometry(); fg.setAttribute("position", new T.Float32BufferAttribute(FP, 3)); fg.setAttribute("th", new T.Float32BufferAttribute(FT, 1)); fg.setIndex(FI); fg.computeVertexNormals();
    const fm = ctx.mat(C.fat, { side: T.DoubleSide, roughness: 0.42, clearcoat: REAL && !low ? 0.45 : 0, clearcoatRoughness: 0.25, envMapIntensity: REAL ? 0.35 : 0.12 });
    patch(fm, "fat6", { U, vor: 1, face: 1, def: low ? "#define LOWQ\n" : "", vd: "uniform float uSt;attribute float th;\n" + GL_S,
      pos: "vec3 transformed=position+vec3(0.,cos(th),-sin(th))*(.38*uSt*bmp(position.x)*pow(max(cos(th),0.),1.5));", fd: "float gH;",
      frag: "{vec3 v=vorL(vOp*2.1);float lb=1.-smoothstep(.02,.1,v.y);float vv=1.-smoothstep(.0,.035,abs(c3n(vOp*vec3(.9,1.6,1.6))-.5));diffuseColor.rgb*=vec3(.58,.4,.37)*(.82+.2*v.z);diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.3,.07,.07),lb*.5);diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.22,.02,.03),vv*.55);gH=(1.-v.x*v.x)*.9-lb*.6;}",
      bump: ["gH*.05", "1."] });
    const fat = new T.Mesh(fg, fm); fat.frustumCulled = false; g.add(fat);
    // водещ катетър (Pa) и тел с датчик за налягане (Pd), по оста на лумена (центърът следва плаката)
    const cath = new T.Mesh(new T.CylinderGeometry(0.7, 0.7, 3.4, 24, 1, true).rotateZ(Math.PI / 2), ctx.mat("#5f656c", { roughness: 0.45, side: T.DoubleSide, clearcoat: REAL ? 0.3 : 0, envMapIntensity: 0.4 }));
    cath.position.set(-SX + 1.7, -0.1, -0.35); g.add(cath);
    const wg = new T.CylinderGeometry(0.06, 0.06, 2 * SX - 3, 8, low ? 60 : 110, false).rotateZ(Math.PI / 2); wg.translate(1.5, 0, 0);
    const wm = ctx.mat("#6c737a", { roughness: 0.35, metalness: 0.6, envMapIntensity: 0.5 });
    wm.onBeforeCompile = sh => { Object.assign(sh.uniforms, U); sh.vertexShader = sh.vertexShader.replace("#include <common>", "#include <common>\nuniform float uSt;\n" + GL_S).replace("#include <begin_vertex>", `#include <begin_vertex>\n{float b=bmp(position.x),rl=${SR0.toFixed(2)}*(1.-uSt*b);transformed.y+=-(${SR0.toFixed(2)}-rl)*.8-.1;transformed.z-=.35;}`); };
    wm.customProgramCacheKey = () => "corwire";
    const wire = new T.Mesh(wg, wm); wire.frustumCulled = false; g.add(wire);
    const sen = new T.Mesh(new T.CylinderGeometry(0.11, 0.11, 1.3, 14).rotateZ(Math.PI / 2), ctx.mat("#495057", { roughness: 0.3, metalness: 0.7 })); sen.position.set(6.5, -0.1, -0.35); g.add(sen);
    // кръв: малки тъмночервени удължени елементи в задната половина на лумена; струя след стенозата; вихри до стената
    const NB = low ? 120 : 200; ctx.sb = ctx.pool(new T.SphereGeometry(1, 8, 6), new T.MeshStandardMaterial({ color: 0xffffff, roughness: 0.5 }), NB, g, 2);
    ctx.sbS = { N: NB, x: new Float32Array(NB), r: new Float32Array(NB), a: new Float32Array(NB), ed: new Uint8Array(NB) };
    for (let k = 0; k < NB; k++) { ctx.sbS.x[k] = -SX + R() * 2 * SX; ctx.sbS.r[k] = Math.sqrt(R()) * 0.9; ctx.sbS.a[k] = R() * Math.PI; ctx.sbS.ed[k] = k % 6 === 0 ? 1 : 0; }
  }
  function stenUpd(ctx, S, dt, tAbs) {
    const p = S.p || {}, st = clamp(num(p.Sten, num(S.Sten, 0)), 0, 95) / 100, q = num(S.q, 70);
    const sp = ctx.sSt = ctx.sSt || SP(st); spr(sp, st, 4, dt); const St = sp.x; ctx.sU.uSt.value = St;
    const P = ctx.sb, A = ctx.sbS; P.n = 0; const rT = SR0 * (1 - St), v0 = 2.6 * clamp(q / 70, 0.15, 3.5);
    for (let k = 0; k < A.N; k++) {
      let x = A.x[k], y, z, sx;
      if (A.ed[k]) {   // вихър зад плаката (рециркулация) — само при значима стеноза
        if (St < 0.4) continue;
        const cx = SXC + 3.2, wj = sm(3.2 / 8), jt = -(SR0 - rT) * 0.8 * (1 - wj) + rT + (SR0 - rT) * wj, top = SR0 * (1 - St * bump(cx)) - (SR0 - SR0 * (1 - St * bump(cx))) * 0.8;
        const a = A.a[k] * 2 + tAbs * v0 * 0.5 * St, rx = 1.9, ry = Math.max(0.05, (top - jt) * 0.42), cyE = (top + jt) / 2, f = 0.45 + 0.55 * A.r[k];
        x = cx + rx * Math.cos(a) * f; y = cyE + ry * Math.sin(a) * f; z = -0.3 - A.r[k] * 0.5; sx = 1.4;
      } else {
        const b = bump(x), rl = SR0 * (1 - St * b), dy = -(SR0 - rl) * 0.8, w = x > SXC ? sm((x - SXC) / 8) : 0;
        const re = Math.max(0.1, x > SXC ? Math.min(rl, rT + (SR0 - rT) * w) : rl), cy = x > SXC ? -(SR0 - rT) * 0.8 * (1 - w) : dy;
        const rn = A.r[k], v = v0 * Math.pow(SR0 / re, 2) * (1.6 * (1 - rn * rn) + 0.25);
        x += v * dt; if (x > SX) x -= 2 * SX; A.x[k] = x;
        y = cy + rn * (re - 0.12) * Math.cos(A.a[k]); z = -rn * (re - 0.12) * Math.sin(A.a[k]) - 0.05; sx = 1 + Math.min(3.5, v * 0.25);
      }
      ctx._s.set(0.05 * sx, 0.05, 0.025); ctx._m.compose(ctx._a.set(x, y, z), ctx._q.setFromAxisAngle(ctx._x, A.a[k] * 2), ctx._s);
      P.m.setMatrixAt(P.n, ctx._m); P.m.setColorAt(P.n, ctx.col.bloodD); P.n++;
    }
    const Pd = num(S.Pd, 93), dP = num(S.dPst, 0), Pa = Pd + dP, rm = 0.38 * St;
    label(ctx, St > 0.05 ? TT(TX.plq) + " " + Math.round(st * 100) + " %" : TT(TX.noSt), ctx._a.set(SXC, SRO + rm + 1.5, -0.5));
    if (St > 0.45) { const rl = SR0 * (1 - St), top = -(SR0 - rl) * 0.8 + rl, tk = SR0 + rm - top; label(ctx, TT(TX.core), ctx._b.set(SXC - 0.4, top + tk * 0.55, 0.05)); label(ctx, TT(TX.capF), ctx._c.set(SXC + 2.9, top + 0.12 + (SR0 - top) * 0.25, 0.05)); }
    label(ctx, "Pa " + Math.round(Pa) + " mmHg", ctx._d.set(-SX + 2.2, -SRO - 1.3, 0));
    const ado = num(p.Ado, 0) > 0.5;
    label(ctx, (ado ? "Pd " : TT(TX.pdR) + " ") + Math.round(Pd) + " mmHg", ctx._a.set(6.5, -SRO - 1.3, 0));
    label(ctx, (ado ? "FFR " : TT(TX.ffrA) + " ") + fx(num(S.FFR, 1), 2), ctx._b.set(8.5, SRO + 1.1, -0.5));
  }

  // ================= HUD: крива на потока (етап 2) и ЕКГ със ST (етап 7) =================
  function buildHud(ctx) {
    const w = ctx.G.cv.parentNode, cv = document.createElement("canvas"), narrow = matchMedia("(max-width:700px)").matches, W = narrow ? 150 : 190, H = narrow ? 62 : 74;
    cv.style.cssText = `position:absolute;left:10px;bottom:10px;width:${W}px;height:${H}px;z-index:2;pointer-events:none;border-radius:10px;border:1px solid var(--line);background:color-mix(in srgb,var(--panel) 86%,transparent);display:none`;
    const dpr = Math.min(2, window.devicePixelRatio || 1); cv.width = W * dpr; cv.height = H * dpr; w.appendChild(cv);
    ctx.hud = { cv, g: cv.getContext("2d"), W, H, dpr, on: false, NB: 96, fL: new Float32Array(96), fR: new Float32Array(96), ok: new Uint8Array(96) };
  }
  const gs = (x, m, s) => Math.exp(-((x - m) * (x - m)) / (2 * s * s));
  const ecgV = (x, st) => 0.12 * gs(x, 0.1, 0.02) - 0.1 * gs(x, 0.205, 0.006) + 1.0 * gs(x, 0.225, 0.008) - 0.25 * gs(x, 0.245, 0.008) + (0.3 + 0.5 * st) * gs(x, 0.46, 0.045) + st * sm((x - 0.255) / 0.02) * (1 - sm((x - 0.5) / 0.08));
  function hud(ctx, i, S) {
    const H = ctx.hud, show = i === 1 || i === 6;
    if (show !== H.on) { H.on = show; H.cv.style.display = show ? "" : "none"; }
    if (!show) return;
    const ph = clamp(num(S.ph, 0), 0, 0.9999), sf = 1 - num(S.DTF, 0.63);
    if (i === 1) { const b = Math.floor(ph * H.NB), l = (num(S.iEndo, 0) + num(S.iEpi, 0)) / 2, r = num(S.iRV, 0); let k = H.lb == null || H.lb === b ? b : (H.lb + 1) % H.NB, n = 0; while (n++ < H.NB) { H.fL[k] = l; H.fR[k] = r; H.ok[k] = 1; if (k === b) break; k = (k + 1) % H.NB; } H.lb = b; }
    if ((ctx.fr++ % 3) !== 0) return;
    const g = H.g, W = H.W, Hh = H.H, css = k => getComputedStyle(document.documentElement).getPropertyValue(k).trim() || "#888";
    if (!H.ink) { H.ink = css("--ink"); H.mut = css("--muted"); }
    g.setTransform(H.dpr, 0, 0, H.dpr, 0, 0); g.clearRect(0, 0, W, Hh);
    const x0 = 8, x1 = W - 8, y0 = 18, y1 = Hh - 8, X = u => x0 + (x1 - x0) * u;
    g.font = "600 11px Commissioner,system-ui,sans-serif"; g.textBaseline = "top";
    if (i === 1) {
      g.fillStyle = C.gray; g.globalAlpha = 0.28; g.fillRect(X(0), y0, X(sf) - X(0), y1 - y0); g.globalAlpha = 1;
      let mx = 60; for (let b = 0; b < H.NB; b++) if (H.ok[b]) mx = Math.max(mx, H.fL[b], H.fR[b]);
      const Y = v => y1 - (y1 - y0) * v / (mx * 1.08);
      [[H.fL, C.red], [H.fR, C.rca]].forEach(([f, c]) => { g.strokeStyle = c; g.lineWidth = 2; g.beginPath(); let st = false; for (let b = 0; b < H.NB; b++) { if (!H.ok[b]) { st = false; continue; } const x = X((b + 0.5) / H.NB), y = Y(f[b]); if (st) g.lineTo(x, y); else { g.moveTo(x, y); st = true; } } g.stroke(); });
      g.strokeStyle = H.mut; g.lineWidth = 1; g.beginPath(); g.moveTo(X(ph), y0); g.lineTo(X(ph), y1); g.stroke();
      g.fillStyle = C.red; g.fillText(TT(TX.hLAD), x0, 3); g.fillStyle = C.rca; g.fillText(TT(TX.hRCA), x0 + 34, 3); g.fillStyle = H.mut; g.fillText(TT(TX.hSys), x0 + 70, 3);
    } else {
      const st = clamp(num(S.ST, 0), -0.4, 0.5), Y = v => y0 + (y1 - y0) * (0.62 - v * 0.42), cur = (ph + 0.24) % 1;
      g.strokeStyle = H.mut; g.lineWidth = 1; g.setLineDash([3, 3]); g.beginPath(); g.moveTo(x0, Y(0)); g.lineTo(x1, Y(0)); g.stroke(); g.setLineDash([]);
      g.strokeStyle = H.ink; g.lineWidth = 1.8; g.beginPath(); for (let k = 0; k <= 120; k++) { const u = k / 120, y = Y(ecgV(u, st)); if (k) g.lineTo(X(u), y); else g.moveTo(X(u), y); } g.stroke();
      if (Math.abs(st) > 0.02) { g.strokeStyle = st < 0 ? C.blue : C.red; g.lineWidth = 3; g.beginPath(); for (let k = 0; k <= 20; k++) { const u = 0.27 + 0.2 * k / 20, y = Y(ecgV(u, st)); if (k) g.lineTo(X(u), y); else g.moveTo(X(u), y); } g.stroke(); }
      g.fillStyle = C.red; g.beginPath(); g.arc(X(cur), Y(ecgV(cur, st)), 2.6, 0, 7); g.fill();
      g.fillStyle = H.ink; g.fillText(TT(TX.hEcg) + " · ST " + sgn(st, 2) + " mV", x0, 3);
    }
  }

  // ---------- кадър ----------
  function label(ctx, txt, pos) { if (ctx.nl >= 6) return; const L0 = ctx.labP[ctx.nl++]; L0[0] = txt; L0[1].copy(pos); ctx.labOut.push(L0); }
  const SCN_OF = [0, 0, 1, 2, 3, 4, 0];
  function update(ctx, i, u, dt, tAbs) {
    const S = ctx.S = ctx.get() || {};
    if (i !== ctx.si) {
      ctx.si = i; ctx.t0 = tAbs; legend(ctx, i); ctx.G.ren.toneMappingExposure = SCN_OF[i] ? 0.74 : 1.05;
      const k = SCN_OF[i]; [ctx.gH, ctx.gW, ctx.gC, ctx.gA, ctx.gS].forEach((g, j) => { g.visible = j === k; });
    }
    const ph = clamp(num(S.ph, 0), 0, 1), sf = clamp(1 - num(S.DTF, 0.63), 0.15, 0.7);
    ctx.e = sm(ph / (0.3 * sf)) * (1 - sm((ph - sf) / (0.18 * (1 - sf))));   // съкращение: нараства в първите 30 % от систолата, отпуска се в ранна диастола
    ctx.labOut.length = 0; ctx.nl = 0;
    if (SCN_OF[i] === 0) heartUpd(ctx, i, S, dt, tAbs);
    else if (i === 2) wallUpd(ctx, S, dt);
    else if (i === 3) capUpd(ctx, S, dt, tAbs);
    else if (i === 4) artUpd(ctx, S, dt);
    else if (i === 5) stenUpd(ctx, S, dt, tAbs);
    for (const P of ctx.pools) { if (!P.m.parent || !P.m.parent.visible) continue; P.m.count = P.n; P.m.instanceMatrix.needsUpdate = true; P.m.instanceColor.needsUpdate = true; }
    hud(ctx, i, S);
  }
  function legend(ctx, i) {
    const el = ctx.G.cv.closest(".stage-card"), lg = el && el.querySelector(".legend"); if (!lg) return;
    lg.innerHTML = legRows(i).map(([c, l, sh]) => `<span><i class="${sh || "dot"}" style="background:${c}"></i>${TT(l)}</span>`).join("");
  }
  function stats(ctx, i) {
    const S = ctx.S, p = S.p || {}, u = " mL/min/100 g", f0 = v => fx(num(v, 0), 0);
    if (i === 0) return [[TT(TX.sQ), f0(S.q) + u], [TT(TX.sQt), f0(num(S.Qtot, num(S.q, 0) * 3)) + " mL/min"]];
    if (i === 1) return [[TT(TX.sPh), TT(num(S.sys, 0) > 0.5 ? TX.sys : TX.dia)], [TT(TX.sI), f0(S.iEndo) + " / " + f0(S.iEpi) + u], [TT(TX.sIrv), f0(S.iRV) + u]];
    if (i === 2) return [[TT(TX.sQl), f0(S.qEndo) + " / " + f0(S.qEpi) + u], [TT(TX.sER), fx(num(S.EndoEpi, num(S.qEndo, 0) / Math.max(1, num(S.qEpi, 1))), 2)], [TT(TX.sIs), f0(100 * num(S.IschEndo, 0)) + " / " + f0(100 * num(S.IschEpi, 0)) + " %"], [TT(TX.sSc), TT(TX.scW)]];
    if (i === 3) return [[TT(TX.sEx), f0(100 * num(S.Ex, 0)) + " %"], [TT(TX.sSv), f0(S.SvO2) + " % / " + f0(S.PcsO2) + " mmHg"], [TT(TX.sMV), fx(num(S.MVO2, 0), 1) + " mL O₂/min/100 g"], [TT(TX.sSc), TT(TX.scC)]];
    if (i === 4) { const G = clamp(num(S.GEndo, 0.25), 0.036, 1); return [[TT(TX.sG), f0(100 * G) + " %"], [TT(TX.sD), Math.round(ARMAX * Math.pow(G, 0.25) * 20) + " µm"], [TT(TX.sMV), fx(num(S.MVO2, 0), 1)], [TT(TX.sCFR), fx(num(S.CFR, 0), 1) + "×"]]; }
    if (i === 5) { const Pd = num(S.Pd, 93), dP = num(S.dPst, 0); return [[TT(TX.sSt), f0(num(p.Sten, num(S.Sten, 0))) + " %"], [num(p.Ado, 0) > 0.5 ? TT(TX.sPP) : TT(TX.sPPr), f0(Pd + dP) + " / " + f0(Pd) + " mmHg"], [TT(TX.sDP), fx(dP, 1) + " mmHg"], [TT(TX.ffrA), fx(num(S.FFR, 1), 2)], [TT(TX.sCFR), fx(num(S.CFR, 0), 1) + "×"]]; }
    const iEn = num(S.IschEndo, 0), iEp = num(S.IschEpi, 0), kind = num(S.Transmural, 0) > 0.5 ? TX.trans : iEn > 0.005 || iEp > 0.005 ? TX.sub : TX.none;
    return [[TT(TX.sIs), f0(100 * iEn) + " / " + f0(100 * iEp) + " %"], [TT(TX.sKind), TT(kind)], [TT(TX.sST), sgn(num(S.ST, 0), 2) + " mV"], [TT(TX.sAng), TT(num(S.Angina, iEn > 0.05 ? 1 : 0) > 0.5 ? TX.yes : TX.no)]];
  }

  function dispose(ctx) {
    if (!ctx || ctx.dead) return; ctx.dead = true;
    try {
      const G = ctx.G; if (!G) return;
      G.scene.traverse(o => { if (o.geometry) o.geometry.dispose(); if (o.material) (Array.isArray(o.material) ? o.material : [o.material]).forEach(m => { ["map", "normalMap", "roughnessMap", "metalnessMap", "aoMap"].forEach(k => { if (m[k]) m[k].dispose(); }); m.dispose(); }); });
      if (G.scene.environment) { G.scene.environment.dispose(); G.scene.environment = null; }
      if (ctx.msg) ctx.msg.remove(); if (ctx.hud && ctx.hud.cv) ctx.hud.cv.remove(); if (ctx.chTex) ctx.chTex.dispose();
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
