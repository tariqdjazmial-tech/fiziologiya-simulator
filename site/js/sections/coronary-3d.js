/* ===== coronary: 3D — коронарно кръвообращение и O₂ баланс на миокарда. САМО рендерира getState(). =====
   Сърце (етапи 1, 2, 7): сърцето от ЕКГ (makeRealHeart, m/hglb3.txt, „Realistic Human Heart“, neshallads, CC BY 4.0) с материала
   от ЕКГ, в истински мащаб (1 единица = 1 cm; върх → аортна клапа = 9,5 cm). Коронарните съдове са тръби по браздите, изчислени
   от геометрията на модела (лъч от оста на ЛК към повърхността): АВ бразда = горният ръб на камерите, предна/задна IV бразда =
   границата ЛК/ДК. LM и ДКА тръгват от стената на аортния корен (лъч от центъра на аортната клапа). Вени: голяма сърдечна вена
   (до LAD, после в АВ браздата до LCx) → коронарен синус (задна АВ бразда) → ДП; средна сърдечна вена (задна IV бразда).
   Съкращението е афинно около оста върх → основа (надлъжно скъсяване 7 %, радиално 5 %), затова съдовете и кръвта остават
   върху повърхността. Басейнът на LAD (предна стена, предните 2/3 от преградата, върхът) — тегло по върховете на камерите.
   Микросцени — всяка в свой мащаб: стена на ЛК (cm), капиляр (1 единица = 2 µm), артериола (1 единица = 10 µm), LAD (mm).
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
  const C = { red: "#e03131", blood: "#9e1b22", ven: "#4b3b86", rca: "#ff8787", isch: "#8a7fb0", ado: "#9c36b5", o2: "#74c0fc",
    lip: "#f2877a", cap: "#d4bfc4", myo: "#b85a63", mito: "#5e2734", smc: "#c2566b", gray: "#868e96", wire: "#adb5bd", blue: "#1c7ed6", ink: "#dee2e6", fat: "#e6aaa2" };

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
    scW: L("стена ≈1,1 cm", "wall ≈1.1 cm"), scC: L("капиляр ⌀ 6 µm", "capillary ⌀ 6 µm"), scS: L("LAD ⌀ 3,5 mm", "LAD ⌀ 3.5 mm"),
    pdR: L("Pd (покой)", "Pd (rest)"), ffrA: L("FFR (аденозин)", "FFR (adenosine)"), noSt: L("Без стеноза", "No stenosis"),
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
    art: [C.red, L("артерия, артериална кръв", "artery, arterial blood")], ven: [C.ven, L("вена, венозна кръв → коронарен синус", "vein, venous blood → coronary sinus")],
    myo: ["#a8464c", L("миокард (текстура на модела)", "myocardium (model texture)"), "box"],
    lad: [C.red, L("LAD: кръв и крива на потока", "LAD: blood and flow curve")], rcaH: [C.rca, L("ДКА: крива на потока", "RCA: flow curve")], sysB: [C.gray, L("систола (на кривата)", "systole (on the curve)")],
    wall: ["#8f2f33", L("миокард (влакна по слоеве)", "myocardium (fibres by layer)"), "box"], fat: [C.fat, L("епикардна мазнина", "epicardial fat"), "box"], wart: [C.blood, L("интрамурални артерии, кръв", "intramural arteries, blood")], isch: [C.isch, L("исхемия (тон ∝ IschEndo/Epi)", "ischaemia (tone ∝ IschEndo/Epi)")],
    rbcO: [C.blood, L("еритроцит, оксигениран", "red cell, oxygenated")], rbcD: [C.ven, L("еритроцит след екстракция", "red cell after extraction")], o2: [C.o2, L("O₂ → митохондрии", "O₂ → mitochondria")],
    cmc: [C.myo, L("кардиомиоцит", "cardiomyocyte"), "box"], mito: [C.mito, L("митохондрии", "mitochondria"), "box"],
    smc: [C.smc, L("гладкомускулни клетки", "smooth muscle cells"), "box"], ado: [C.ado, L("аденозин (∝ MVO₂)", "adenosine (∝ MVO₂)")], rbc: [C.blood, L("еритроцити (скорост ∝ q)", "red cells (speed ∝ q)")],
    lip: [C.lip, L("липидно ядро на плаката", "lipid core of the plaque")], capF: [C.cap, L("фиброзна шапка", "fibrous cap"), "box"], wire: [C.wire, L("катетър и датчик за налягане", "catheter and pressure wire"), "box"],
    terr: [C.isch, L("басейн на LAD; наситено = исхемия", "LAD territory; saturated = ischaemia")], plq: [C.lip, L("плака (стеноза)", "plaque (stenosis)")], stD: [C.blue, L("ЕКГ: ST депресия", "ECG: ST depression")], stU: [C.red, L("ЕКГ: ST елевация; LAD", "ECG: ST elevation; LAD")]
  };
  const LEGS = [["art", "ven", "myo"], ["lad", "rcaH", "sysB", "ven"], ["wall", "fat", "wart", "isch"], ["rbcO", "rbcD", "o2", "cmc", "mito"], ["smc", "ado", "rbc", "cmc"], ["lip", "capF", "rbc", "wire"], ["terr", "plq", "stU", "stD"]];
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
  function patch(m, key, o) {
    m.onBeforeCompile = sh => {
      Object.assign(sh.uniforms, o.U || {});
      sh.vertexShader = sh.vertexShader.replace("#include <common>", "#include <common>\n" + (o.vn ? NOISE : "") + (o.vd || "") + "\nvarying vec3 vOp;")
        .replace("#include <beginnormal_vertex>", o.nrm || "#include <beginnormal_vertex>")
        .replace("#include <begin_vertex>", (o.pos || "#include <begin_vertex>") + "\nvOp=position;\n" + (o.vtx || ""));
      sh.fragmentShader = sh.fragmentShader.replace("#include <common>", "#include <common>\n" + NOISE + "\n" + (o.fd || "") + "\nvarying vec3 vOp;")
        .replace("#include <color_fragment>", "#include <color_fragment>\n" + (o.frag || ""))
        .replace("#include <normal_fragment_maps>", "#include <normal_fragment_maps>\n" + (o.bump ? BUMP(o.bump[0], o.bump[1]) : ""));
    };
    m.customProgramCacheKey = () => "cor_" + key;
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
  // вретеновидна гладкомускулна клетка около оста x: позицията се изчислява в шейдъра от (x, θ, ρ) → радиусът е uniform
  function spindleGeo(T, span, ns, nc) {
    const pol = [], nr = [], idx = [];
    for (let i = 0; i <= ns; i++) {
      const s = i / ns, tk = Math.pow(Math.sin(Math.PI * s), 0.7), th = span * (s - 0.5);
      for (let j = 0; j <= nc; j++) { const f = 2 * Math.PI * j / nc, ca = Math.cos(f), sa = Math.sin(f); pol.push(0.5 * tk * ca, th, 0.26 * tk * sa); const nx = ca / 0.5, ny = sa / 0.26, l = Math.hypot(nx, ny) || 1; nr.push(nx / l, ny / l, 0); }
    }
    for (let i = 0; i < ns; i++) for (let j = 0; j < nc; j++) { const a = i * (nc + 1) + j, b = a + 1, c = a + nc + 1, d = c + 1; idx.push(a, c, b, b, c, d); }
    const g = new T.BufferGeometry(); g.setAttribute("position", new T.Float32BufferAttribute(pol, 3)); g.setAttribute("pol", new T.Float32BufferAttribute(pol, 3)); g.setAttribute("nr2", new T.Float32BufferAttribute(nr, 3)); g.setIndex(idx);
    return g;
  }

  // ---------- cfg за stageViewer ----------
  const FOC = [[0, 0.9, 0, 31, 0.3, 1.5], [0.2, 0.4, 0.6, 28, 0.06, 1.52], [0, -0.25, 0, 5.7, 0.3, 1.42], [4, 2.6, 0, 43, 0.3, 1.32], [0, -1.6, 0, 28, 0.22, 1.5], [0, 0, 0, 21.5, 0.12, 1.42], [0.4, 0.3, 0.5, 26, 0.5, 1.56]];
  function mkCfg(H, id, h) {
    return {
      id, title: TX.title, intro: isReal() ? TX.intro : TX.introS, h: h || 460, dur: 7,
      cam: { r: 27, th: 0.3, phi: 1.5, target: [0, 0.2, 0], min: 3, max: 150, fov: 38 },
      // телефон: микросцените са широки → по-далечна камера
      foc: FOC.map((f, k) => (k >= 2 && k <= 5 && typeof matchMedia === "function" && matchMedia("(max-width:700px)").matches ? [f[0], f[1], f[2], f[3] * (k === 2 ? 1.35 : 1.85), f[4], f[5]] : f)),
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
    const low = ctx.low = LOW(), REAL = ctx.real = isReal(), sc = G.scene;
    if (low && G.ren && G.ren.setPixelRatio) { const ph = Math.min(screen.width, screen.height) < 600; G.ren.setPixelRatio(Math.min(window.devicePixelRatio || 1, ph ? 1.25 : 1.5)); }
    G.ren.toneMappingExposure = 1.05;
    const V = (x, y, z) => new T.Vector3(x, y, z), col = h => LIN(T, h);
    ctx.col = {}; for (const k in C) ctx.col[k] = col(C[k]);
    ctx.tc = new T.Color(); ctx.tc2 = new T.Color();
    Object.assign(ctx, { _a: V(0, 0, 0), _b: V(0, 0, 0), _c: V(0, 0, 0), _d: V(0, 0, 0), _t: V(0, 0, 0), _y: V(0, 1, 0), _x: V(1, 0, 0), _q: new T.Quaternion(), _s: V(1, 1, 1), _m: new T.Matrix4() });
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
float a=clamp(vLad*(uIs.z+uIs.x*pat),0.,1.);diffuseColor.rgb=mix(diffuseColor.rgb,uIc*(.22+2.1*lu),a*.78);}`);
      };
      m.customProgramCacheKey = () => "corheart" + (ctx.real ? 1 : 0);
      if (!ctx.real) { m.clearcoat = 0; m.envMapIntensity = 0.3; m.roughness = 0.82; }
      m.needsUpdate = true;
    });
    ctx.terrC = tc[3] ? new T.Vector3(tc[0] / tc[3], tc[1] / tc[3], tc[2] / tc[3]) : apex.clone();
    ctx.aoP = H.anch && H.anch[0] && H.anch[0][1] ? (() => { const p = H.anch[0][1], it = H.items[p[0]]; return new T.Vector3(it.B[p[1]], it.B[p[1] + 1], it.B[p[1] + 2]); })() : avC.clone();
    buildVessels(ctx, T, H);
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
    add("GCV", fl(GCV), 0.16, 1, "V");
    const CS = []; for (let k = 0; k <= 9; k++) { const f = fA + sLV * (LVarc * 0.62 + (LVarc + 0.3 - LVarc * 0.62) * k / 9); CS.push(pt(aTop(f) - dl * 0.3, f, 0.42 * (0.55 + 0.45 * k / 9))); }
    const csF = fl(CS); if (csF.length > 2) { const e = csF[csF.length - 1], d = e.clone().sub(apex), rr = d.clone().addScaledVector(ax, -d.dot(ax)).normalize(); csF.push(e.clone().addScaledVector(ax, 0.16).addScaledVector(rr, -0.14)); }
    ctx.vCS = add("CS", csF, 0.42, 1, "V");
    const MCV = []; for (let k = 0; k <= 7; k++) { const u = k / 7; MCV.push(pt(0.1 * Lp + (aTop(fP) - dl * 0.3 - 0.1 * Lp) * u, fP - sLV * 0.08, 0.14)); }
    add("MCV", fl(MCV), 0.14, 1, "V");
    ctx.vLAD = vLAD; ctx.vLCx = vLCx; ctx.vRCA = vRCA;
    // ---- тръби (полупрозрачна стена → кръвта вътре се вижда) ----
    ves.forEach(V => {
      const ts = low ? 48 : 80, rs = low ? 7 : 10, geo = new T.TubeGeometry(V.pl.cur, ts, V.rc / s, rs, false);
      const m = ctx.mat(V.kind ? C.ven : C.red, { transparent: true, opacity: 0.55, depthWrite: false, roughness: 0.32, clearcoat: ctx.real && !low ? 0.8 : 0, clearcoatRoughness: 0.18 });
      const me = new T.Mesh(geo, m); me.renderOrder = 3; ctx.bM.add(me); V.mesh = me;
    });
    // ---- кръв: малки удължени капки (InstancedMesh), брой ∝ дължината ----
    let tot = 0; const dens = low ? 2.2 : 3.4;
    ves.forEach(V => { V.n = Math.max(4, Math.round(V.pl.len * s * dens)); tot += V.n; });
    ctx.hp = ctx.pool(new T.SphereGeometry(1, 8, 6), new T.MeshStandardMaterial({ color: 0xffffff, roughness: 0.45, metalness: 0 }), tot, ctx.bM, 2);
    const R = RNG(7); ves.forEach(V => { V.u = new Float32Array(V.n); V.j = new Float32Array(V.n * 2); for (let k = 0; k < V.n; k++) { V.u[k] = (k + R() * 0.8) / V.n; const a = R() * 6.283, r = Math.sqrt(R()) * 0.5; V.j[2 * k] = Math.cos(a) * r; V.j[2 * k + 1] = Math.sin(a) * r; } });
    // плака в проксималната LAD (корал), размер ∝ Sten
    const pm = ctx.mat(C.lip, { roughness: 0.5 }); ctx.plq = new T.Mesh(new T.SphereGeometry(1, 18, 12), pm); ctx.plq.visible = false; ctx.bM.add(ctx.plq);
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
    // прозрачност по етап: етап 2 — LAD и ДКА; етап 7 — LAD
    const P = ctx.hp; P.n = 0;
    ctx.ves.forEach(V => {
      const main = V.nm === "LAD" || V.nm === "LM" || (i === 1 && V.nm === "RCA");
      const op = i === 0 ? 0.55 : main ? 0.62 : V.kind ? 0.22 : 0.3; spr(V.op, op, 5, dt); V.mesh.material.opacity = V.op.x;
      if (V.kind) V.mesh.material.color.copy(col.red).lerp(col.ven, 0.35 + 0.65 * kv);
      const v = V.kind ? vV : V.grp === "RV" ? vRV : vLV, du = v * dt / (V.pl.len * s), pr = 0.075 / s, rr = V.rc / s, dim = V.op.x < 0.4 && i !== 0;
      const c = V.kind ? ctx.tc : col.blood, stretch = 1.6 + Math.min(2.2, v * 0.6);
      for (let k = 0; k < V.n; k++) {
        let u = V.u[k] + du; if (u > 1) u -= 1; V.u[k] = u;
        if (dim && (k & 1)) continue;
        const ix = at(V.pl, u, ctx._a, ctx._t), a = 3 * ix, Nn = V.pl.Nn, Bn = V.pl.Bn, jx = V.j[2 * k] * rr, jy = V.j[2 * k + 1] * rr;
        ctx._a.x += Nn[a] * jx + Bn[a] * jy; ctx._a.y += Nn[a + 1] * jx + Bn[a + 1] * jy; ctx._a.z += Nn[a + 2] * jx + Bn[a + 2] * jy;
        ctx._q.setFromUnitVectors(ctx._y, ctx._t); ctx._s.set(pr, pr * stretch, pr); ctx._m.compose(ctx._a, ctx._q, ctx._s);
        P.m.setMatrixAt(P.n, ctx._m); P.m.setColorAt(P.n, c); P.n++;
      }
    });
    // плака в LAD: на ≈12 % от дължината (проксимално), размер ∝ Sten
    const st = clamp(num((S.p || {}).Sten, num(S.Sten, 0)), 0, 95) / 100;
    if (ctx.vLAD && st > 0.05) { at(ctx.vLAD.pl, 0.13, ctx._a, ctx._t); ctx.plq.position.copy(ctx._a); ctx.plq.quaternion.setFromUnitVectors(ctx._y, ctx._t); const r = ctx.vLAD.rc / s; ctx.plq.scale.set(r * (1.05 + 0.5 * st), r * (2 + 3 * st), r * (1.05 + 0.5 * st)); ctx.plq.visible = true; } else ctx.plq.visible = false;
    // исхемия на басейна на LAD (само етап 7): основен тон + IschEndo (петниста) / IschEpi (плътна)
    const iEn = num(S.IschEndo, 0), iEp = num(S.IschEpi, 0), U = ctx.hU.uIs.value;
    if (i === 6) U.set(clamp(Math.max(iEn, iEp) * 2.6, 0, 0.72), num(S.Transmural, 0) > 0.5 ? 1 : 0, 0.28); else U.set(0, 0, 0);
    // етикети
    const lab = (txt, pl, u) => { if (!pl) return; at(pl, u, ctx._a); ctx._a.applyMatrix4(ctx.bM.matrixWorld); if (facing(ctx, ctx._a)) label(ctx, TT(txt), ctx._a); };
    if (i === 0) { lab(TX.lad, ctx.vLAD && ctx.vLAD.pl, 0.55); lab(TX.lcx, ctx.vLCx && ctx.vLCx.pl, 0.55); lab(TX.rca, ctx.vRCA && ctx.vRCA.pl, 0.4); lab(TX.cs, ctx.vCS && ctx.vCS.pl, 0.55); ctx._b.copy(ctx.aoP).applyMatrix4(ctx.bM.matrixWorld); label(ctx, TT(TX.ao), ctx._b); }
    else if (i === 1) { lab(TX.lad, ctx.vLAD && ctx.vLAD.pl, 0.5); lab(TX.rca, ctx.vRCA && ctx.vRCA.pl, 0.35); lab(num(S.sys, 0) > 0.5 ? TX.sys : TX.dia, ctx.vLAD && ctx.vLAD.pl, 0.9); } // фазата е при върха (горе пречи на надписа за авторството)
    else { lab(TX.lad, ctx.vLAD && ctx.vLAD.pl, 0.62); ctx._b.copy(ctx.terrC).applyMatrix4(ctx.bM.matrixWorld); if (facing(ctx, ctx._b)) label(ctx, TT(TX.terr), ctx._b); if (st > 0.05) { ctx._c.copy(ctx.plq.position).applyMatrix4(ctx.bM.matrixWorld); label(ctx, TT(TX.sten) + " " + Math.round(st * 100) + " %", ctx._c); } }
  }
  function facing(ctx, p) { const c = ctx.G.cam.position; return (p.x * c.x + p.y * c.y + p.z * c.z) / (Math.hypot(c.x, c.y, c.z) || 1) > -1.2; }

  // ================= СТЕНА НА ЛК (етап 3), 1 единица = 1 cm =================
  // сегмент от пръстена на ЛК (≈75°): външен радиус 3,6 cm, стена 1,1 cm; в систола стената се удебелява с 35 % навътре
  const WT = 1.1, WTOP = 0.55, WW = 4.6, WD = 2.0, RC = 3.6;
  function wmap(x, y, z, e, out) { const d = clamp((WTOP - y) / WT, 0, 1), r = RC - d * WT * (1 + 0.35 * e), a = x / RC; return out.set(r * Math.sin(a), r * Math.cos(a) - RC + WTOP, z); }
  function buildWall(ctx, T) {
    const low = ctx.low, g = ctx.gW;
    const U = ctx.wU = { uE: { value: 0 }, uIs: { value: new T.Vector2() }, uIc: { value: ctx.col.isch } };
    const f2 = v => v.toFixed(3);
    const thick = `float dep0(float y){return clamp((${f2(WTOP)}-y)/${f2(WT)},0.,1.);}
vec3 wallMap(vec3 p,float ex){float d=dep0(p.y);float r=${f2(RC)}-d*${f2(WT)}*(1.+.35*uE)-ex;float a=p.x/${f2(RC)};return vec3(r*sin(a),r*cos(a)-${f2(RC)}+${f2(WTOP)},p.z);}`;
    // миокард: влакна с ъгъл на спиралата −60° (епикард) → +60° (ендокард); мазнина по епикарда; ендокард с трабекули
    const geo = new T.BoxGeometry(WW, WT, WD, low ? 48 : 80, 14, low ? 18 : 30); geo.translate(0, WTOP - WT / 2, 0);
    const slab = new T.Mesh(geo, ctx.mat("#ffffff", { roughness: 0.72, clearcoat: ctx.real && !low ? 0.18 : 0, clearcoatRoughness: 0.4, envMapIntensity: ctx.real ? 0.18 : 0.12 }));
    patch(slab.material, "wall", {
      U, vn: 1, vd: "uniform float uE;" + thick,
      pos: "float tb=position.y<" + f2(WTOP - WT + 0.001) + "?.06*smoothstep(.35,.8,c3n(vec3(position.x*4.,position.z*2.2,1.3)))*(1.+.35*uE):0.;vec3 transformed=wallMap(position,tb);",
      fd: "uniform vec2 uIs;uniform vec3 uIc;",
      frag: `{vec3 p=vOp;float d=clamp((${f2(WTOP)}-p.y)/${f2(WT)},0.,1.);float a=mix(-1.05,1.05,d);
vec3 fd=vec3(cos(a),0.,sin(a)),sd=vec3(-sin(a),0.,cos(a));float fib=c3n(vec3(dot(p,fd)*2.5,p.y*48.,dot(p,sd)*48.));float big=c3f(p*2.6+3.);
vec3 myo=mix(vec3(.075,.010,.013),vec3(.17,.024,.03),.55*fib+.45*big);
float fat=(1.-smoothstep(.0,.035,d))*smoothstep(.5,.64,c3f(vec3(p.x*1.6,p.z*1.6,7.)));myo=mix(myo,vec3(.42,.17,.15)*(.85+.3*big),fat*.9);
float en=smoothstep(.975,1.,d);myo=mix(myo,vec3(.17,.035,.04)*(.8+.4*c3n(p*9.)),en*.8);
float im=max(uIs.y,uIs.x*smoothstep(.58,.74,d));float lu=dot(myo,vec3(.299,.587,.114));diffuseColor.rgb=mix(myo,uIc*(.25+1.6*lu),clamp(im,0.,1.)*.62);}`,
      bump: ["c3n(vec3(vOp.x*2.5,vOp.y*48.,vOp.z*30.))*.012+c3f(vOp*6.)*.02", "1."]
    });
    g.add(slab); ctx.slab = slab;
    // интрамурални съдове върху среза (z = WD/2): епикардна артерия → перфориращи → субендокарден сплит
    const zf = WD / 2 - 0.01, vs = ctx.wv = [], R = RNG(11);
    const addV = (pts, r, kind) => { const pl = polyline(T, pts, 40); vs.push({ pl, r, kind }); return pl; };
    addV([new T.Vector3(-WW / 2, WTOP + 0.1, zf - 0.45), new T.Vector3(-WW / 4, WTOP + 0.11, zf - 0.3), new T.Vector3(0, WTOP + 0.1, zf - 0.2), new T.Vector3(WW / 4, WTOP + 0.1, zf - 0.28), new T.Vector3(WW / 2, WTOP + 0.09, zf - 0.4)], 0.11, 0);
    [-1.7, -0.85, 0, 0.85, 1.7].forEach(x0 => {
      const yT = WTOP + 0.06, w1 = (R() - 0.5) * 0.12;
      addV([new T.Vector3(x0, yT, zf - 0.22), new T.Vector3(x0, WTOP - 0.05, zf), new T.Vector3(x0 + w1, WTOP - 0.35 * WT, zf), new T.Vector3(x0 - w1, WTOP - 0.65 * WT, zf), new T.Vector3(x0, WTOP - 0.86 * WT, zf)], 0.05, 1);
      addV([new T.Vector3(x0, WTOP - 0.2 * WT, zf), new T.Vector3(x0 + 0.18, WTOP - 0.24 * WT, zf), new T.Vector3(x0 + 0.35, WTOP - 0.27 * WT, zf)], 0.032, 2);
      addV([new T.Vector3(x0, WTOP - 0.86 * WT, zf), new T.Vector3(x0 - 0.2, WTOP - 0.9 * WT, zf), new T.Vector3(x0 - 0.4, WTOP - 0.93 * WT, zf)], 0.034, 3);
      addV([new T.Vector3(x0, WTOP - 0.86 * WT, zf), new T.Vector3(x0 + 0.2, WTOP - 0.91 * WT, zf), new T.Vector3(x0 + 0.4, WTOP - 0.94 * WT, zf)], 0.034, 3);
    });
    // тръбите: центърът следва удебеляването и извивката; сечението се сплесква ∝ дълбочината (≈ интрамиокардно налягане)
    vs.forEach(V => {
      const ts = 40, rs = low ? 6 : 8, geo = new T.TubeGeometry(V.pl.cur, ts, V.r, rs, false), n = geo.attributes.position.count, cen = new Float32Array(n * 3), p = new T.Vector3();
      for (let i = 0; i < n; i++) { V.pl.cur.getPointAt(Math.floor(i / (rs + 1)) / ts, p); cen[3 * i] = p.x; cen[3 * i + 1] = p.y; cen[3 * i + 2] = p.z; }
      geo.setAttribute("cen", new T.BufferAttribute(cen, 3));
      const m = ctx.mat("#a51d24", { transparent: true, opacity: 0.62, depthWrite: false, roughness: 0.35, envMapIntensity: 0.45 });
      patch(m, "wves", { U, vd: "uniform float uE;attribute vec3 cen;" + thick, pos: "vec3 c2=wallMap(cen,0.);float dc=dep0(cen.y),an=cen.x/" + f2(RC) + ";vec3 off=position-cen;off.xy*=1.-uE*(.12+.8*pow(dc,1.6));vec3 transformed=c2+vec3(off.x*cos(an)+off.y*sin(an),-off.x*sin(an)+off.y*cos(an),off.z);" });
      const me = new T.Mesh(geo, m); me.renderOrder = 3; g.add(me); V.mesh = me;
    });
    // кръв: частици по съдовете; плътност ∝ qEpi (горе) / qEndo (долу)
    const N = low ? 150 : 240; ctx.wp = ctx.pool(new T.SphereGeometry(1, 8, 6), new T.MeshStandardMaterial({ color: 0xffffff, roughness: 0.45 }), N, g, 2);
    ctx.wq = []; const tot = vs.reduce((a, V) => a + V.pl.len, 0);
    vs.forEach((V, k) => { const n = Math.max(3, Math.round(N * V.pl.len / tot)); for (let j = 0; j < n && ctx.wq.length < N; j++) ctx.wq.push({ v: k, u: (j + R()) / n, slot: R(), jx: (R() - 0.5) * 0.8, jy: (R() - 0.5) * 0.8 }); });
  }
  function wallUpd(ctx, S, dt) {
    const e = ctx.e, U = ctx.wU; U.uE.value = e;
    U.uIs.value.set(clamp(num(S.IschEndo, 0) * 2.4, 0, 1), num(S.Transmural, 0) > 0.5 ? 1 : clamp(num(S.IschEpi, 0) * 2.4, 0, 1));
    const iE = num(S.iEndo, 70), iP = num(S.iEpi, 70), qE = num(S.qEndo, 76), qP = num(S.qEpi, 63);
    const dens = [clamp((qE + qP) / 2 / 120, 0.3, 1), clamp(qP / 110, 0.12, 1), clamp(qP / 110, 0.12, 1), clamp(qE / 110, 0.08, 1)];
    const P = ctx.wp; P.n = 0; const pr = 0.026, col = ctx.col.blood;
    ctx.wq.forEach(o => {
      const V = ctx.wv[o.v], kd = V.kind;
      // скорост: епикардна ∝ средния поток; перфориращите ∝ iEpi → iEndo по дълбочината; плексусът ∝ iEndo
      at(V.pl, o.u, ctx._a, ctx._t); const d = clamp((WTOP - ctx._a.y) / WT, 0, 1);
      const i = kd === 0 ? (iE + iP) / 2 : kd === 1 ? iP + (iE - iP) * sm(d / 0.8) : kd === 2 ? iP : iE;
      o.u += 0.55 * Math.max(0, i) / 70 * dt / V.pl.len * (kd === 0 ? 1.6 : 1); if (o.u > 1) o.u -= 1;
      if (o.slot > (kd === 0 ? dens[0] : kd === 1 ? (d < 0.5 ? dens[1] : dens[3]) : dens[kd])) return;
      const f = 1 - e * (0.12 + 0.8 * Math.pow(d, 1.6)), a = ctx._a.x / RC;
      ctx._a.x += o.jx * V.r * f; wmap(ctx._a.x, ctx._a.y, ctx._a.z + o.jy * V.r * 0.5, e, ctx._b);
      ctx._t.set(ctx._t.x * Math.cos(a) + ctx._t.y * Math.sin(a), -ctx._t.x * Math.sin(a) + ctx._t.y * Math.cos(a), ctx._t.z);
      ctx._q.setFromUnitVectors(ctx._y, ctx._t); const r = pr * (0.45 + 0.55 * f) * (V.r < 0.06 ? 0.8 : 1.3); ctx._s.set(r, r * 2.2, r); ctx._m.compose(ctx._b, ctx._q, ctx._s);
      P.m.setMatrixAt(P.n, ctx._m); P.m.setColorAt(P.n, col); P.n++;
    });
    const z = WD / 2 + 0.05;
    label(ctx, TT(TX.epi), wmap(1.45, WTOP + 0.2, z, e, ctx._a));
    label(ctx, TT(TX.endo), wmap(1.3, WTOP - WT - 0.16, z, e, ctx._b));
    label(ctx, TT(TX.sendo), wmap(-1.25, WTOP - WT * 0.86, z, e, ctx._c));
  }

  // ================= КАПИЛЯР + КАРДИОМИОЦИТ (етап 4), 1 единица = 2 µm =================
  const CY = 6.9, CL = 50, NRBC = 8;
  function buildCap(ctx, T) {
    const low = ctx.low, g = ctx.gC, R = RNG(23);
    // кардиомиоцит 72 × 18 × 18 µm: саркомери 2 µm (A/I ивици), полупрозрачен → митохондриите се виждат
    const my = new T.Mesh(rbox(T, 36, 9, 9, 2.2, low ? 36 : 60, 10, 10), ctx.mat(C.myo, { transparent: true, opacity: 0.62, depthWrite: false, roughness: 0.6, envMapIntensity: 0.4, clearcoat: 0 }));
    patch(my.material, "cmc", { frag: "{float w=c3n(vOp*.35);float b=.5+.5*cos(6.2832*(vOp.x+.4*w)/1.);float f=c3f(vec3(vOp.x*.12,vOp.y*1.4,vOp.z*1.4));diffuseColor.rgb*=(.86+.14*b)*(.7+.5*f)*.72;}", bump: ["(.5+.5*cos(6.2832*(vOp.x+.4*c3n(vOp*.35))))*.06+c3f(vec3(vOp.x*.15,vOp.y*1.8,vOp.z*1.8))*.25", ".6"] });
    my.renderOrder = 4; g.add(my); ctx.cmc = my;
    // митохондрии в редове между миофибрилите
    const rows = [[3.2, -2.8], [3.2, 0], [3.2, 2.8], [1.1, -3.5], [1.1, 3.5], [-1.2, -3.5], [-1.2, 3.5], [1.1, 0]], step = low ? 1.5 : 1.1, mi = [];
    rows.forEach(([y, z]) => { for (let x = -15.5; x <= 15.5; x += step) mi.push([x + (R() - 0.5) * 0.3, y + (R() - 0.5) * 0.4, z + (R() - 0.5) * 0.4]); });
    ctx.mitoP = mi;
    const mm = new T.InstancedMesh(new T.SphereGeometry(1, 10, 8), ctx.mat("#5e2734", { roughness: 0.6, envMapIntensity: 0.3, clearcoat: 0 }), mi.length);
    mi.forEach((p, k) => { ctx._m.compose(ctx._a.set(p[0], p[1], p[2]), ctx._q.identity(), ctx._s.set(0.6, 0.2, 0.22)); mm.setMatrixAt(k, ctx._m); }); g.add(mm);
    // капиляр: ендотел (полупрозрачен), вътрешен радиус 3 µm; венула в края, оцветена по SvO₂
    const cap = new T.Mesh(new T.CylinderGeometry(1.9, 1.9, CL, low ? 24 : 36, 1, true).rotateZ(Math.PI / 2), ctx.mat("#d9a0a6", { transparent: true, opacity: 0.17, depthWrite: false, side: T.DoubleSide, roughness: 0.3, envMapIntensity: 0.6 }));
    cap.position.set(0, CY, 0); cap.renderOrder = 5; g.add(cap);
    const ven = new T.Mesh(new T.CylinderGeometry(3.2, 2.0, 8, low ? 24 : 36, 1, true).rotateZ(Math.PI / 2), ctx.mat("#d9a0a6", { transparent: true, opacity: 0.2, depthWrite: false, side: T.DoubleSide, envMapIntensity: 0.6 }));
    ven.position.set(CL / 2 + 4, CY, 0); ven.renderOrder = 5; g.add(ven);
    const vb = new T.Mesh(new T.CylinderGeometry(2.9, 1.7, 7.8, low ? 20 : 30, 1, false).rotateZ(Math.PI / 2), ctx.mat(C.ven, { roughness: 0.4 })); vb.position.copy(ven.position); g.add(vb); ctx.venB = vb;
    // еритроцити (Evans–Fung), в капиляра се деформират → по-тесни; цвят по сатурацията
    const rg = typeof b3RbcGeo === "function" ? b3RbcGeo(T, 7.82, low ? 24 : 36) : new T.SphereGeometry(3.9, 16, 10);
    rg.rotateZ(Math.PI / 2);
    ctx.rbcC = ctx.pool(rg, new T.MeshPhysicalMaterial({ vertexColors: !!rg.attributes.color, color: 0xffffff, roughness: 0.55, envMapIntensity: 0.35 }), NRBC, g);
    ctx.rbcX = new Float32Array(NRBC); for (let k = 0; k < NRBC; k++) ctx.rbcX[k] = -CL / 2 + k * CL / NRBC;
    // O₂: двуатомна молекула (две слети сфери)
    const og = merge(T, [[new T.SphereGeometry(0.32, 10, 8), -0.2, 0, 0], [new T.SphereGeometry(0.32, 10, 8), 0.2, 0, 0]]);
    const NO = low ? 48 : 72; ctx.o2 = ctx.pool(og, ctx.mat(C.o2, { roughness: 0.35 }), NO, g, 6);
    ctx.o2S = { N: NO, age: new Float32Array(NO).fill(-1), life: new Float32Array(NO), P: new Float32Array(NO * 9), acc: 0, R };
  }
  function capUpd(ctx, S, dt) {
    const col = ctx.col, p = S.p || {}, q = num(S.q, 70), Ex = clamp(num(S.Ex, 0.72), 0, 0.95), Sa = clamp(num(p.SaO2, 98), 50, 100), Sv = num(S.SvO2, Sa * (1 - Ex));
    // еритроцити: скорост ∝ q; сатурация от SaO₂ (вход) до SvO₂ (изход) → цвят червено → тъмен виолетово-син
    const v = 4.5 * clamp(q / 70, 0.15, 3.5), P = ctx.rbcC; P.n = 0;
    const satC = (sat, out) => out.copy(col.blood).lerp(col.ven, clamp((96 - sat) / 66, 0, 1));
    for (let k = 0; k < NRBC; k++) {
      let x = ctx.rbcX[k] + v * dt; if (x > CL / 2) x -= CL; ctx.rbcX[k] = x;
      const xn = (x + CL / 2) / CL, sat = Sa - (Sa - Sv) * Math.pow(xn, 0.85);
      ctx._q.setFromAxisAngle(ctx._x, k * 1.3); ctx._s.set(0.6, 0.37, 0.37); ctx._m.compose(ctx._a.set(x, CY + Math.sin(k * 2.1) * 0.15, Math.cos(k * 1.7) * 0.15), ctx._q, ctx._s);
      P.m.setMatrixAt(P.n, ctx._m); P.m.setColorAt(P.n, satC(sat, ctx.tc)); P.n++;
    }
    satC(Sv, ctx.venB.material.color);
    // O₂: брой излизащи молекули ∝ MVO₂ (консумация); път: еритроцит → интерстиций → митохондрия, после изчезва
    const O = ctx.o2S, rate = 1.25 * num(S.MVO2, 10), mi = ctx.mitoP, life = 1.5; O.acc += rate * dt;
    while (O.acc >= 1) {
      O.acc -= 1; let k = -1; for (let j = 0; j < O.N; j++) if (O.age[j] < 0) { k = j; break; } if (k < 0) break;
      const r = ctx.rbcX[Math.floor(O.R() * NRBC)], x0 = clamp(r + (O.R() - 0.5) * 2, -CL / 2 + 2, CL / 2 - 2);
      let best = mi[0], bd = 1e9; for (let t = 0; t < 6; t++) { const m = mi[Math.floor(O.R() * mi.length)], d = Math.abs(m[0] - x0) + (m[1] < 2 ? 3 : 0); if (d < bd) { bd = d; best = m; } }
      const z0 = (O.R() - 0.5) * 2;
      O.P.set([x0, CY - 0.4, z0, (x0 + best[0]) / 2 + (O.R() - 0.5) * 2, 4.9, (z0 + best[2]) / 2, best[0], best[1], best[2]], 9 * k); O.age[k] = 0; O.life[k] = life * (0.8 + 0.4 * O.R());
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
    label(ctx, TT(TX.capl), ctx._a.set(-15, CY + 2.6, 0));
    label(ctx, TT(TX.cmc), ctx._b.set(-9, -5.6, 3));
    label(ctx, TT(TX.mito), ctx._c.set(7, 1.1, 4.4));
    label(ctx, "SvO₂ " + Math.round(Sv) + " %", ctx._d.set(CL / 2 + 4, CY + 4, 0));
  }

  // ================= АРТЕРИОЛА (етап 5), 1 единица = 10 µm =================
  // надлъжен разрез: задната половина на стената (ендотел + пръстен от вретеновидни гладкомускулни клетки), отпред е отворено
  const AL = 34, ARMAX = 4.0, NRING = 34;
  function halfTube(T, nx, nth) {   // полярна мрежа (x, θ ∈ [π, 2π], 0) за ендотела; радиусът е uniform
    const pol = [], nr = [], idx = [];
    for (let i = 0; i <= nx; i++) for (let j = 0; j <= nth; j++) { pol.push(-AL / 2 + AL * i / nx, Math.PI * (1 + j / nth), 0); nr.push(0, -1, 0); }
    for (let i = 0; i < nx; i++) for (let j = 0; j < nth; j++) { const a = i * (nth + 1) + j, b = a + 1, c = a + nth + 1, d = c + 1; idx.push(a, c, b, b, c, d); }
    const g = new T.BufferGeometry(); g.setAttribute("position", new T.Float32BufferAttribute(pol, 3)); g.setAttribute("pol", new T.Float32BufferAttribute(pol, 3)); g.setAttribute("nr2", new T.Float32BufferAttribute(nr, 3)); g.setIndex(idx); return g;
  }
  function buildArt(ctx, T) {
    const low = ctx.low, g = ctx.gA, R = RNG(31);
    const U = ctx.aU = { uR: { value: 3 }, uK: { value: 1 } };
    const polV = "uniform float uR;uniform float uK;attribute vec3 pol;attribute vec3 nr2;";
    // ендотел (вътрешната повърхност на задната половина)
    const em = ctx.mat("#d98f95", { side: T.DoubleSide, roughness: 0.35, envMapIntensity: 0.4, transparent: true, opacity: 0.38, depthWrite: false });
    patch(em, "aendo", { U, vd: polV, bump: ["c3f(vec3(vOp.x*.6,vOp.y*3.,0.))*.2", ".4"], nrm: "vec3 objectNormal=vec3(0.,-cos(pol.y),-sin(pol.y));", pos: "vec3 transformed=vec3(pol.x,uR*cos(pol.y),uR*sin(pol.y));", frag: "diffuseColor.rgb*=.85+.3*c3n(vec3(vOp.x*1.5,vOp.y*6.,0.));" });
    em.onBeforeCompile = (prev => (sh, r) => { prev(sh, r); sh.fragmentShader = sh.fragmentShader.replace("#include <normal_fragment_begin>", FACE_N); })(em.onBeforeCompile);
    const en = new T.Mesh(halfTube(T, low ? 40 : 70, low ? 16 : 28), em); en.frustumCulled = false; en.renderOrder = 5; g.add(en);
    // гладкомускулни клетки: вретена около лумена, по 2 на пръстен в задната половина; свитите клетки са по-къси и по-дебели (uK)
    const sg = spindleGeo(T, Math.PI * 0.62, low ? 14 : 22, low ? 7 : 10), NS = NRING * 2;
    const sm_ = ctx.mat(C.smc, { roughness: 0.6, envMapIntensity: 0.35, clearcoat: ctx.real && !low ? 0.3 : 0 });
    patch(sm_, "smc", {
      U, vd: polV,
      nrm: "vec3 objectNormal=vec3(nr2.x,nr2.y*cos(pol.y),nr2.y*sin(pol.y));",
      pos: "float rr=uR+.42+pol.z*uK*1.5;vec3 transformed=vec3(pol.x*1.35,rr*cos(pol.y),rr*sin(pol.y));",
      frag: "diffuseColor.rgb*=(.7+.5*c3f(vOp*3.))*.6;", bump: ["c3f(vOp*4.)*.25", ".5"]
    });
    sm_.side = T.DoubleSide; sm_.onBeforeCompile = (prev => (sh, r) => { prev(sh, r); sh.fragmentShader = sh.fragmentShader.replace("#include <normal_fragment_begin>", FACE_N); })(sm_.onBeforeCompile);
    const smc = new T.InstancedMesh(sg, sm_, NS); smc.frustumCulled = false;
    for (let k = 0; k < NRING; k++) for (let j = 0; j < 2; j++) { const x = -AL / 2 + 0.6 + k * (AL - 1.2) / (NRING - 1) + (j ? 0.12 : -0.12); ctx._q.setFromAxisAngle(ctx._x, Math.PI * (1.31 + 0.38 * j + (k & 1 ? (j ? -0.07 : 0.07) : 0)) + (R() - 0.5) * 0.06); ctx._m.compose(ctx._a.set(x, 0, 0), ctx._q, ctx._s.set(1, 1, 1)); smc.setMatrixAt(2 * k + j, ctx._m); }
    g.add(smc);
    // два кардиомиоцита под артериолата (≈120 × 22 µm), с вмъкнат диск
    [-6.2, 6.2].forEach(x => { const m = new T.Mesh(rbox(T, 12, 2.4, 2.6, 0.8, low ? 24 : 40, 6, 6), ctx.mat(C.myo, { roughness: 0.6, envMapIntensity: 0.45, clearcoat: 0 })); patch(m.material, "cmc2", { frag: "{float b=.5+.5*cos(6.2832*vOp.x/.2);diffuseColor.rgb*=(.88+.12*b)*(.7+.5*c3f(vec3(vOp.x*.8,vOp.y*4.,vOp.z*4.)))*.6;}", bump: ["c3f(vec3(vOp.x*.8,vOp.y*5.,vOp.z*5.))*.2", ".5"] }); m.position.set(x, -ARMAX - 2.6, -0.6); g.add(m); });
    // еритроцити в лумена (задната половина)
    const rg = typeof b3RbcGeo === "function" ? b3RbcGeo(T, 0.782, low ? 16 : 24) : new T.SphereGeometry(0.39, 10, 8);
    const NR = low ? 40 : 64; ctx.rbcA = ctx.pool(rg, new T.MeshPhysicalMaterial({ vertexColors: !!rg.attributes.color, color: 0xffffff, roughness: 0.55, envMapIntensity: 0.4 }), NR, g);
    ctx.raS = { N: NR, x: new Float32Array(NR), r: new Float32Array(NR), a: new Float32Array(NR), q: [] };
    for (let k = 0; k < NR; k++) { ctx.raS.x[k] = -AL / 2 + R() * AL; ctx.raS.r[k] = Math.sqrt(R()) * 0.85; ctx.raS.a[k] = Math.PI * (1.08 + 0.84 * R()); ctx.raS.q.push(new T.Quaternion().setFromEuler(new T.Euler(R() * 6, R() * 6, R() * 6))); }
    // аденозин: пуринов бицикъл (6- и 5-членен пръстен) + рибоза
    const ag = merge(T, [[new T.CylinderGeometry(0.26, 0.26, 0.09, 6), 0, 0, 0], [new T.CylinderGeometry(0.22, 0.22, 0.09, 5), 0.4, 0, 0.05], [new T.CylinderGeometry(0.2, 0.2, 0.09, 5), 0.78, 0, -0.28]]);
    const NA = low ? 40 : 64; ctx.ado = ctx.pool(ag, ctx.mat(C.ado, { roughness: 0.45, envMapIntensity: 0.5 }), NA, g, 6);
    ctx.adS = { N: NA, age: new Float32Array(NA).fill(-1), life: new Float32Array(NA), P: new Float32Array(NA * 9), acc: 0, R };
  }
  function artUpd(ctx, S, dt) {
    const G = clamp(num(S.GEndo, 0.25), 0.036, 1), Rr = ARMAX * Math.pow(G, 0.25), q = num(S.q, 70);   // r ∝ (G/Gmax)^¼ (spec visual_map)
    const sp = ctx.aR = ctx.aR || SP(Rr); spr(sp, Rr, 4, dt); const R = sp.x;
    ctx.aU.uR.value = R; ctx.aU.uK.value = 1 + 0.45 * clamp(1 - (R - ARMAX * 0.43) / (ARMAX * 0.57), 0, 1);
    // еритроцити: параболичен профил, средна скорост ∝ q / площ
    const A = ctx.raS, P = ctx.rbcA, vm = 3.2 * clamp(q / 70, 0.1, 4) * Math.pow(ARMAX * 0.707 / R, 2); P.n = 0;
    for (let k = 0; k < A.N; k++) {
      const rn = A.r[k], v = vm * 2 * (1 - rn * rn) + 0.1; let x = A.x[k] + v * dt; if (x > AL / 2) x -= AL; A.x[k] = x;
      const rr = rn * (R - 0.45); ctx._m.compose(ctx._a.set(x, rr * Math.cos(A.a[k]), rr * Math.sin(A.a[k])), A.q[k], ctx._s.set(1, 1, 1));
      P.m.setMatrixAt(P.n, ctx._m); P.m.setColorAt(P.n, ctx.col.blood); P.n++;
    }
    // аденозин от кардиомиоцитите към гладкия мускул (долу-отзад), брой ∝ MVO₂
    const O = ctx.adS, rate = 1.1 * num(S.MVO2, 10), life = 2.2; O.acc += rate * dt;
    while (O.acc >= 1) {
      O.acc -= 1; let k = -1; for (let j = 0; j < O.N; j++) if (O.age[j] < 0) { k = j; break; } if (k < 0) break;
      const x0 = (O.R() - 0.5) * 22, th = Math.PI * (1.0 + O.R() * 0.4), z0 = -0.6 + (O.R() - 0.5) * 2;
      O.P.set([x0, -ARMAX - 1.3, z0, x0 + (O.R() - 0.5) * 3, -ARMAX - 0.2, z0 + (O.R() - 0.5) * 2, x0 + (O.R() - 0.5) * 2, Math.cos(th), Math.sin(th)], 9 * k); O.age[k] = 0; O.life[k] = life * (0.8 + 0.4 * O.R());
    }
    const P2 = ctx.ado; P2.n = 0;
    for (let k = 0; k < O.N; k++) {
      if (O.age[k] < 0) continue; O.age[k] += dt; const t = O.age[k] / O.life[k]; if (t >= 1) { O.age[k] = -1; continue; }
      const u = sm(t), a = 9 * k, B = O.P, w0 = (1 - u) * (1 - u), w1 = 2 * u * (1 - u), w2 = u * u, rT = R + 0.9;
      ctx._a.set(w0 * B[a] + w1 * B[a + 3] + w2 * B[a + 6], w0 * B[a + 1] + w1 * B[a + 4] + w2 * B[a + 7] * rT, w0 * B[a + 2] + w1 * B[a + 5] + w2 * B[a + 8] * rT);
      const sc = 0.75 * (t > 0.85 ? (1 - t) / 0.15 : Math.min(1, t * 6));
      ctx._q.setFromAxisAngle(ctx._y, k * 0.7 + t * 3); ctx._s.set(sc, sc, sc); ctx._m.compose(ctx._a, ctx._q, ctx._s);
      P2.m.setMatrixAt(P2.n, ctx._m); P2.m.setColorAt(P2.n, ctx.col.ado); P2.n++;
    }
    label(ctx, TT(TX.art) + " ⌀ " + Math.round(R * 20) + " µm", ctx._a.set(-10, R + 1.4, -1));
    label(ctx, TT(TX.smc), ctx._b.set(10, R + 0.9, -1.2));
    label(ctx, TT(TX.ado), ctx._c.set(4, -ARMAX - 1.0, 1));
    label(ctx, TT(TX.cmc), ctx._d.set(-8, -ARMAX - 4.4, 1));
  }

  // ================= LAD В НАДЛЪЖЕН РАЗРЕЗ (етап 6), 1 единица = 1 mm =================
  const SX = 13, SR0 = 1.75, SRO = 2.35, SXC = -1.5, SLP = 4.5;   // лумен ⌀ 3,5 mm, стена 0,6 mm; плака в центъра, дължина 9 mm
  const bump = x => (Math.abs(x - SXC) < SLP ? 0.5 + 0.5 * Math.cos(Math.PI * (x - SXC) / SLP) : 0);
  const GL_S = `float bmp(float x){return abs(x-(${SXC.toFixed(2)}))<${SLP.toFixed(2)}?.5+.5*cos(3.14159*(x-(${SXC.toFixed(2)}))/${SLP.toFixed(2)}):0.;}
vec3 sPos(float x,float th,float s){float b=bmp(x),rl=${SR0.toFixed(2)}*(1.-uSt*b),dy=-(${SR0.toFixed(2)}-rl)*.8;vec2 d=vec2(cos(th),-sin(th));
vec2 Pi=vec2(dy,0.)+rl*d,Pw=${SR0.toFixed(2)}*d,Po=${SRO.toFixed(2)}*d;vec2 P=s<.5?mix(Pi,Pw,s/.5):mix(Pw,Po,(s-.5)/.5);return vec3(x,P.x,P.y);}`;
  function buildSten(ctx, T) {
    const low = ctx.low, g = ctx.gS, U = ctx.sU = { uSt: { value: 0 } };
    // геометрия в параметри (x, θ, s): лумен (s = 0) и външна повърхност (s = 1) — задната половина; срез z = 0 (θ = 0 и π); краища
    const pp = [], kn = [], fn = [], idx = [], nx = low ? 90 : 150, nth = low ? 20 : 32, nsx = 14;
    const grid = (nu, nv, f, flip) => { const b = pp.length / 3; for (let v = 0; v <= nv; v++) for (let u = 0; u <= nu; u++) { const r = f(u / nu, v / nv); pp.push(r[0], r[1], r[2]); kn.push(r[3]); fn.push(r[4], r[5], r[6]); } for (let v = 0; v < nv; v++) for (let u = 0; u < nu; u++) { const a = b + v * (nu + 1) + u, c = a + nu + 1; if (flip) idx.push(a, a + 1, c, a + 1, c + 1, c); else idx.push(a, c, a + 1, a + 1, c, c + 1); } };
    grid(nx, nth, (u, v) => [-SX + 2 * SX * u, Math.PI * v, 0, 0, 0, 0, 0], false);                          // лумен
    grid(nx, nth, (u, v) => [-SX + 2 * SX * u, Math.PI * v, 1, 1, 0, 0, 0], true);                           // външна
    [0, Math.PI].forEach((th, k) => grid(nx, nsx, (u, v) => [-SX + 2 * SX * u, th, v, 2, 0, 0, 1], k === 1)); // срез
    [-1, 1].forEach(sx => grid(nth, nsx, (u, v) => [sx * SX, Math.PI * u, v, 2, sx, 0, 0], sx > 0));         // краища
    const geo = new T.BufferGeometry(); geo.setAttribute("position", new T.Float32BufferAttribute(pp, 3)); geo.setAttribute("pp", new T.Float32BufferAttribute(pp, 3)); geo.setAttribute("kn", new T.Float32BufferAttribute(kn, 1)); geo.setAttribute("fn", new T.Float32BufferAttribute(fn, 3)); geo.setIndex(idx);
    const m = ctx.mat("#ffffff", { side: T.DoubleSide, roughness: 0.55, clearcoat: ctx.real && !low ? 0.45 : 0, clearcoatRoughness: 0.3, envMapIntensity: ctx.real ? 0.55 : 0.2 });
    m.onBeforeCompile = sh => {
      Object.assign(sh.uniforms, U);
      sh.vertexShader = sh.vertexShader.replace("#include <common>", "#include <common>\nuniform float uSt;attribute vec3 pp;attribute float kn;attribute vec3 fn;varying vec3 vPP;varying float vK;\n" + GL_S)
        .replace("#include <beginnormal_vertex>", `vec3 objectNormal=fn;if(kn<1.5){vec3 a=sPos(pp.x+.03,pp.y,pp.z)-sPos(pp.x-.03,pp.y,pp.z),b=sPos(pp.x,pp.y+.03,pp.z)-sPos(pp.x,pp.y-.03,pp.z);objectNormal=normalize(cross(a,b));
vec3 c=sPos(pp.x,pp.y,pp.z);float bb=bmp(pp.x),rl=${SR0.toFixed(2)}*(1.-uSt*bb),dy=-(${SR0.toFixed(2)}-rl)*.8;vec2 rd=kn<.5?(c.yz-vec2(dy,0.)):c.yz;float sg=kn<.5?-1.:1.;if(dot(objectNormal.yz,rd)*sg<0.)objectNormal=-objectNormal;}`)
        .replace("#include <begin_vertex>", "vec3 transformed=sPos(pp.x,pp.y,pp.z);vPP=pp;vK=kn;");
      sh.fragmentShader = sh.fragmentShader.replace("#include <common>", "#include <common>\nuniform float uSt;varying vec3 vPP;varying float vK;\n" + NOISE + "\n" + GL_S)
        .replace("#include <normal_fragment_begin>", FACE_N)
        .replace("#include <normal_fragment_maps>", "#include <normal_fragment_maps>\n" + BUMP("c3f(vec3(vPP.x*2.2,vPP.y*5.,vPP.z*9.))*.12", ".7"))
        .replace("#include <color_fragment>", `#include <color_fragment>
{float x=vPP.x,th=vPP.y,s=vPP.z,b=bmp(x);vec3 P=sPos(x,th,0.),W=sPos(x,th,.5);float tk=length(P.yz-W.yz);float n=c3f(vec3(x*2.,th*3.,s*6.));
vec3 inti=vec3(.26,.06,.07),fib=vec3(.22,.13,.15)*(.9+.2*n),lip=vec3(.50,.09,.07)*(.85+.3*c3n(vec3(x*6.,s*30.,th*9.))),med=vec3(.18,.03,.04)*(.85+.25*c3n(vec3(x*3.,s*40.,th*20.))),adv=vec3(.36,.16,.14)*(.8+.35*n);
vec3 c;if(vK<.5){c=mix(inti*(.9+.2*n),fib,smoothstep(.05,.25,tk));}else if(vK<1.5){c=adv;}else{
if(s<.5){float sn=s/.5,cf=clamp(.16/max(tk,.01),.08,1.);float core=smoothstep(cf,cf+.06,sn)*(1.-smoothstep(.82,.9,sn))*smoothstep(.25,.45,b)*smoothstep(.35,.55,tk);c=mix(mix(inti,fib,smoothstep(.06,.2,tk)),lip,core);}
else if(s<.78)c=med;else c=adv;}
diffuseColor.rgb=c;}`);
    };
    m.customProgramCacheKey = () => "corsten";
    const ves = new T.Mesh(geo, m); ves.frustumCulled = false; g.add(ves);
    // водещ катетър (Pa) и тел с датчик за налягане (Pd), по оста на лумена (центърът следва плаката)
    const cath = new T.Mesh(new T.CylinderGeometry(0.75, 0.75, 4, 24, 1, true).rotateZ(Math.PI / 2), ctx.mat(C.wire, { roughness: 0.35, side: T.DoubleSide }));
    cath.position.set(-SX + 2, -0.1, -0.35); g.add(cath);
    const wg = new T.CylinderGeometry(0.06, 0.06, 2 * SX - 3, 8, low ? 60 : 110, false).rotateZ(Math.PI / 2); wg.translate(1.5, 0, 0);
    const wm = ctx.mat(C.wire, { roughness: 0.25, metalness: 0.6 });
    wm.onBeforeCompile = sh => { Object.assign(sh.uniforms, U); sh.vertexShader = sh.vertexShader.replace("#include <common>", "#include <common>\nuniform float uSt;\n" + GL_S).replace("#include <begin_vertex>", `#include <begin_vertex>\n{float b=bmp(position.x),rl=${SR0.toFixed(2)}*(1.-uSt*b);transformed.y+=-(${SR0.toFixed(2)}-rl)*.8-.1;transformed.z-=.35;}`); };
    wm.customProgramCacheKey = () => "corwire";
    const wire = new T.Mesh(wg, wm); wire.frustumCulled = false; g.add(wire);
    const sen = new T.Mesh(new T.CylinderGeometry(0.11, 0.11, 1.3, 14).rotateZ(Math.PI / 2), ctx.mat("#495057", { roughness: 0.3, metalness: 0.7 })); sen.position.set(6.5, -0.1, -0.35); g.add(sen);
    // кръв: малки удължени капки в задната половина на лумена; струя след стенозата; вихри до стената
    const NB = low ? 120 : 200, R = RNG(41); ctx.sb = ctx.pool(new T.SphereGeometry(1, 8, 6), new T.MeshStandardMaterial({ color: 0xffffff, roughness: 0.45 }), NB, g, 2);
    ctx.sbS = { N: NB, x: new Float32Array(NB), r: new Float32Array(NB), a: new Float32Array(NB), ed: new Uint8Array(NB) };
    for (let k = 0; k < NB; k++) { ctx.sbS.x[k] = -SX + R() * 2 * SX; ctx.sbS.r[k] = Math.sqrt(R()) * 0.9; ctx.sbS.a[k] = R() * Math.PI; ctx.sbS.ed[k] = k % 6 === 0 ? 1 : 0; }
  }
  function stenUpd(ctx, S, dt, tAbs) {
    const p = S.p || {}, st = clamp(num(p.Sten, num(S.Sten, 0)), 0, 95) / 100, q = num(S.q, 70);
    const sp = ctx.sSt = ctx.sSt || SP(st); spr(sp, st, 4, dt); const St = sp.x; ctx.sU.uSt.value = St;
    const P = ctx.sb, A = ctx.sbS; P.n = 0; const rT = SR0 * (1 - St), v0 = 2.6 * clamp(q / 70, 0.15, 3.5);
    for (let k = 0; k < A.N; k++) {
      let x = A.x[k], y, z, vx, sx;
      if (A.ed[k]) {   // вихър зад плаката (рециркулация) — само при значима стеноза
        if (St < 0.4) continue;
        const cx = SXC + 3.2, wj = sm(3.2 / 8), jt = -(SR0 - rT) * 0.8 * (1 - wj) + rT + (SR0 - rT) * wj, top = SR0 * (1 - St * bump(cx)) - (SR0 - SR0 * (1 - St * bump(cx))) * 0.8;
        const a = A.a[k] * 2 + tAbs * v0 * 0.5 * St, rx = 1.9, ry = Math.max(0.05, (top - jt) * 0.42), cyE = (top + jt) / 2, f = 0.45 + 0.55 * A.r[k];
        x = cx + rx * Math.cos(a) * f; y = cyE + ry * Math.sin(a) * f; z = -0.3 - A.r[k] * 0.5; vx = 0.4; sx = 1.4;
      } else {
        const b = bump(x), rl = SR0 * (1 - St * b), dy = -(SR0 - rl) * 0.8, w = x > SXC ? sm((x - SXC) / 8) : 0;
        // после гърлото струята (центърът и радиусът ѝ) се разширява за ≈4 диаметъра
        const re = Math.max(0.1, x > SXC ? Math.min(rl, rT + (SR0 - rT) * w) : rl), cy = x > SXC ? -(SR0 - rT) * 0.8 * (1 - w) : dy;
        const rn = A.r[k], v = v0 * Math.pow(SR0 / re, 2) * (1.6 * (1 - rn * rn) + 0.25);
        x += v * dt; if (x > SX) x -= 2 * SX; A.x[k] = x;
        y = cy + rn * (re - 0.12) * Math.cos(A.a[k]); z = -rn * (re - 0.12) * Math.sin(A.a[k]) - 0.05; vx = v; sx = 1 + Math.min(3.5, v * 0.25);
      }
      ctx._s.set(0.085 * sx, 0.085, 0.085); ctx._m.compose(ctx._a.set(x, y, z), ctx._q.identity(), ctx._s);
      P.m.setMatrixAt(P.n, ctx._m); P.m.setColorAt(P.n, ctx.col.blood); P.n++;
    }
    const Pd = num(S.Pd, 93), dP = num(S.dPst, 0), Pa = Pd + dP;
    label(ctx, St > 0.05 ? TT(TX.plq) + " " + Math.round(st * 100) + " %" : TT(TX.noSt), ctx._a.set(SXC, SRO + 0.6, 0));
    label(ctx, "Pa " + Math.round(Pa) + " mmHg", ctx._b.set(-SX + 2.2, -SR0 - 1.0, 0));
    const ado = num(p.Ado, 0) > 0.5;
    label(ctx, (ado ? "Pd " : TT(TX.pdR) + " ") + Math.round(Pd) + " mmHg", ctx._c.set(6.5, -SR0 - 1.0, 0));
    label(ctx, (ado ? "FFR " : TT(TX.ffrA) + " ") + fx(num(S.FFR, 1), 2), ctx._d.set(8.5, SRO + 0.6, 0));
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
      ctx.si = i; ctx.t0 = tAbs; legend(ctx, i);
      const k = SCN_OF[i]; [ctx.gH, ctx.gW, ctx.gC, ctx.gA, ctx.gS].forEach((g, j) => { g.visible = j === k; });
    }
    const ph = clamp(num(S.ph, 0), 0, 1), sf = clamp(1 - num(S.DTF, 0.63), 0.15, 0.7);
    ctx.e = sm(ph / (0.3 * sf)) * (1 - sm((ph - sf) / (0.18 * (1 - sf))));   // съкращение: нараства в първите 30 % от систолата, отпуска се в ранна диастола
    ctx.labOut.length = 0; ctx.nl = 0;
    if (SCN_OF[i] === 0) heartUpd(ctx, i, S, dt, tAbs);
    else if (i === 2) wallUpd(ctx, S, dt);
    else if (i === 3) capUpd(ctx, S, dt);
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
      if (ctx.msg) ctx.msg.remove(); if (ctx.hud && ctx.hud.cv) ctx.hud.cv.remove();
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
