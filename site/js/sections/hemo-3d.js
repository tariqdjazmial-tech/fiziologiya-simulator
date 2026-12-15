/* ===== hemo: 3D — хемодинамика: поток, налягане, съпротивление; криви на Guyton. САМО рендерира getState(); не смята физиология. =====
   Един 3D прозорец, плавен зуум „тяло → аорта → артериола → капилярно легло → вена → сърце → тяло“; всяко ниво в свой мащаб:
     тяло (1 ед. = 1 m × 3; MakeHuman CC0, m/patient.txt — седнала поза → стол); аорта m/bp_aorta, долна куха вена m/bd_ivc
       (BodyParts3D © DBCLS, CC BY-SA 2.1 JP); сърцето от ЕКГ (makeRealHeart, hglb3); клоновете и вените на крайниците — процедурно;
     → аорта в надлъжен разрез (1 ед. = 5,6 mm; ⌀ 1,8 cm): интима, медия с еластични ламели, адвентиция; еритроцити (символно уголемени);
     → артериола (1 ед. = 5 µm; ⌀ 20 µm × ra/100): ендотел, гладък мускул (площта на медията е постоянна → по-дебел при свиване), адвентиция;
     → капилярно легло (1 ед. = 10 µm): артериола, 9–14 успоредни капиляра (⌀ 6 µm), венула; еритроцит m/cell_rbc (_Bonehead14, CC BY 4.0);
     → вена (1 ед. = 1 mm; ⌀ ≈5 mm): тънка стена, клапи, гладкомускулни снопчета;
     → сърце (hglb3, 5,6 ед. = 12 cm) + горна/долна куха вена, низходяща аорта и панел с кривите на Guyton.
   Мапване (spec.visual_map): CO, VR → брой и скорост на частиците, пулс на сърцето; MAP/Parl/PcA/PcV → оттенък на стената (#e8590c → #7950f2);
     vAo, Re, turb → параболичен профил (сплескан при turb), вихри; p.ra, Rarl, Farl, vArl → радиус на артериолата, дебелина на мускула,
     стълбче ∝ Farl; p.Hct → брой еритроцити; vCap → скорост в капилярите; Vven, fVen, p.sym → диаметър/сплескване на вените, светене на
     мускула; Psf, RVR, COmax, Pra, CO → панел на Guyton; Pra → пълнене на дясното предсърдие; contr, sym → амплитуда/темп на удара (визуално).
   SEC3D.hemo.mount(wrap, getState) → stop. */
(function () {
  "use strict";
  const ID = "hemo";
  const EN = {}, L = (bg, en) => { if (en) { EN[bg] = en; (window.__EN = window.__EN || {})[bg] = en; } return bg; };
  const TT = s => (typeof window.T === "function" ? window.T(s) : s);
  const isEN = () => window.PHYS_LANG === "en";
  const fx = (x, d) => { const s = (isFinite(x) ? +x : 0).toFixed(d); return isEN() ? s : s.replace(".", ","); };
  const LOW = () => (typeof LOWGPU !== "undefined" && !!LOWGPU) || (typeof navigator !== "undefined" && navigator.maxTouchPoints > 1);
  const isReal = () => !(typeof MK !== "undefined" && MK.real === false);
  const clamp = (x, a, b) => (x < a ? a : x > b ? b : x);
  const sstep = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
  const lin = (T, h) => new T.Color(h).convertSRGBToLinear();
  const RNG = seed => { let s = seed >>> 0; return () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296); };
  const fr = x => x - Math.floor(x);
  const TAU = Math.PI * 2;

  // ---------- цветове (3D_API.md; без зелено, жълто, златисто, кремаво) ----------
  const COL = {
    skin: 0xc0705a, heart: 0xC8102E, art: 0xe03131, vein: 0x7a1f2b, chair: 0x868e96,
    artW: 0xa8323a, veinW: 0x6a2433, capW: 0x8a2a36, rbcA: 0x8e1b22, rbcV: 0x561520, rbcC: 0x7a1922, norm: 0x868e96,
    prof: 0x4dabf7, eddy: 0x9c36b5, smc: 0xe64980, smcB: 0xb4607a, hiP: 0xe8590c, loP: 0x7950f2,
    endo: 0xc0705a, intA: 0xd39088, medA: 0xb0606a, elA: 0xd7a39c, advA: 0x94605a, nuc: 0x5e3442, valve: 0x868e96, valveB: 0xa7a2a8,
    vr: 0x4dabf7, co: 0x9c36b5, eq: 0xe8590c
  };
  const hx = c => "#" + c.toString(16).padStart(6, "0");

  // ---------- текстове ----------
  const TX = {
    title: L("Хемодинамика: от сърцето до капиляра и обратно", "Haemodynamics: from the heart to the capillary and back"),
    intro: L("Зуум по веригата: аорта → артериола → капилярно легло → вена → сърце. Модели: тяло MakeHuman (CC0); аорта и долна куха вена BodyParts3D (© DBCLS, CC BY-SA 2.1 JP); сърцето от ЕКГ; еритроцит „Red Blood Cells“ (_Bonehead14, CC BY 4.0). Съдовете в разрез и клоновете са процедурни; еритроцитите в аортата и вената са символно уголемени, движението е забавено.",
      "A zoom along the circuit: aorta → arteriole → capillary bed → vein → heart. Models: MakeHuman body (CC0); aorta and inferior vena cava from BodyParts3D (© DBCLS, CC BY-SA 2.1 JP); the ECG heart; red cell “Red Blood Cells” (_Bonehead14, CC BY 4.0). Sectioned vessels and branches are procedural; red cells in the aorta and vein are symbolically enlarged and motion is slowed."),
    introS: L("Опростен изглед: същите нива с процедурни еритроцити и без отражения от среда.", "Simplified view: the same levels with procedural red cells and without environment reflections."),
    load: L("Зареждане на модела…", "Loading the model…")
  };
  const SD = [
    ["Кръвообращението: Q = ΔP/R", "The circulation: Q = ΔP/R", "Кръг", "Circuit", "5 L/min", "5 L/min",
      "Сърцето изпомпва <b>5 L/min</b> през последователна верига аорта → артериоли → капиляри → вени; органите са свързани паралелно. По закона на Ом <b>Q = ΔP/R</b>: спад 93 mmHg до дясното предсърдие (≈0) при ОПС ≈1,1 PRU.",
      "The heart pumps <b>5 L/min</b> through a series circuit aorta → arterioles → capillaries → veins; organs are connected in parallel. By Ohm's law <b>Q = ΔP/R</b>: a 93 mmHg drop to the right atrium (≈0) with TPR ≈1.1 PRU."],
    ["Аорта: ламинарен профил и Re", "Aorta: laminar profile and Re", "Аорта", "Aorta", "33 cm/s", "33 cm/s",
      "Кръвта в аортата (2,5 cm²) тече средно с <b>33 cm/s</b> на ламинарни слоеве: в оста 2× по-бързо, до стената ≈0 — параболичен профил. <b>Re = ρvD/η</b> ≈2000 е на прага; при ↑ скорост или ↓ вискозитет потокът става турбулентен и се чува шум.",
      "Aortic blood (2.5 cm²) flows at a mean <b>33 cm/s</b> in laminar layers: twice as fast at the axis, ≈0 at the wall — a parabolic profile. <b>Re = ρvD/η</b> ≈2000 is at the threshold; higher velocity or lower viscosity makes flow turbulent and audible as a murmur."],
    ["Артериола: радиусът на 4-та степен", "Arteriole: radius to the 4th power", "Артериола", "Arteriole", "r⁴", "r⁴",
      "Артериолите (⌀ 4–25 µm) дават ≈2/3 от ОПС. По Поазьой <b>R = 8ηL/πr⁴</b>: радиус +19% → поток 2× при същото ΔP. Радиусът зависи от тонуса на гладкия мускул в стената; тук налягането пада от ≈88 на ≈31 mmHg.",
      "Arterioles (⌀ 4–25 µm) carry ≈2/3 of TPR. By Poiseuille <b>R = 8ηL/πr⁴</b>: radius +19% → flow 2× at the same ΔP. Radius is set by the tone of the smooth muscle in the wall; pressure falls here from ≈88 to ≈31 mmHg."],
    ["Капилярно легло: паралелни пътища", "Capillary bed: parallel paths", "Капиляри", "Capillaries", "0,3 mm/s", "0.3 mm/s",
      "Милиарди капиляри са свързани <b>паралелно</b> (1/R = Σ1/Rᵢ), затова общото им съпротивление е умерено. Сечението ≈2500 cm² е 1000× аортното, така че скоростта пада до <b>≈0,3 mm/s</b> — 1–3 s за обмен. Pc пада от ≈31 на ≈9 mmHg.",
      "Billions of capillaries are connected <b>in parallel</b> (1/R = Σ1/Rᵢ), so their total resistance is moderate. The ≈2500 cm² cross-section is 1000× the aorta, so velocity falls to <b>≈0.3 mm/s</b> — 1–3 s for exchange. Pc falls from ≈31 to ≈9 mmHg."],
    ["Вени: разтегливият резервоар", "Veins: the distensible reservoir", "Вени", "Veins", "64 %", "64 %",
      "Вените са 8× по-разтегливи и с 3× по-голям обем от артериите — <b>комплайанс 24×</b>; държат ≈64% от кръвта. При кръвозагуба симпатикусът ги свива: ненапрегнатият обем става напрегнат и Psf се запазва.",
      "Veins are 8× more distensible and 3× larger in volume than arteries — <b>compliance 24×</b>; they hold ≈64% of the blood. In haemorrhage the sympathetic system constricts them: unstressed volume becomes stressed and Psf is preserved."],
    ["Сърцето и равновесието по Guyton", "The heart and Guyton's equilibrium", "Guyton", "Guyton", "Pra 0", "Pra 0",
      "<b>Венозно връщане</b> VR = (Psf − Pra)/RVR = 7/1,4 = 5 L/min, с плато под −2 mmHg. Сърцето по <b>Франк–Старлинг</b> изпомпва каквото получи (плато 13 L/min). Двете криви се пресичат в равновесието: Pra 0 mmHg, CO 5 L/min.",
      "<b>Venous return</b> VR = (Psf − Pra)/RVR = 7/1.4 = 5 L/min, plateauing below −2 mmHg. By <b>Frank–Starling</b> the heart pumps what it receives (plateau 13 L/min). The two curves cross at equilibrium: Pra 0 mmHg, CO 5 L/min."],
    ["Резултат: CO, MAP и ОПС", "Result: CO, MAP and TPR", "Резултат", "Result", "93 mmHg", "93 mmHg",
      "<b>MAP = Pra + CO·ОПС</b>. Обемът и симпатикусът местят кривата на VR (Psf), контрактилитетът — кривата на CO, а радиусът и вискозитетът — ОПС и RVR. Сравни пресетите: кръвозагуба, трансфузия, усилие, сърдечна недостатъчност.",
      "<b>MAP = Pra + CO·TPR</b>. Volume and sympathetic tone move the VR curve (Psf), contractility moves the CO curve, and radius and viscosity change TPR and RVR. Compare the presets: haemorrhage, transfusion, exercise, heart failure."]
  ];
  const STG = SD.map((a, i) => { const n = i + 1; L(a[0], a[1]); L(a[2], a[3]); L(a[4], a[5]); L(a[6], a[7]); EN["#. " + a[0]] = "#. " + a[1]; EN[n + ". " + a[0]] = n + ". " + a[1]; EN[n + ". " + a[2]] = n + ". " + a[3]; EN["<span>" + n + "</span>" + a[2]] = "<span>" + n + "</span>" + a[3]; return { t: a[0], short: a[2], badge: a[4], d: a[6] }; });
  const LVL = ["body", "aorta", "arl", "cap", "vein", "heart", "body"];
  const DEPTH = { body: 0, aorta: 1, vein: 1, heart: 1, arl: 2, cap: 3 };

  // ---------- легенда по етап (3–7 реда = цветовете в кадъра) ----------
  const LR = {
    skin: [hx(COL.skin), L("кожа, тъкан", "skin, tissue"), "box"], heart: [hx(COL.heart), L("сърце", "heart"), "box"], art: [hx(COL.art), L("артерии", "arteries")],
    vein: [hx(COL.vein), L("вени", "veins")], chair: [hx(COL.chair), L("стол", "chair"), "box"], heartArt: [hx(COL.art), L("сърце и артерии", "heart and arteries")],
    aoW: [hx(COL.skin), L("аортна стена", "aortic wall"), "box"], rbc: [hx(COL.art), L("еритроцити", "red cells")], prof: [hx(COL.prof), L("профил на скоростта", "velocity profile")],
    eddy: [hx(COL.eddy), L("вихри", "eddies")], endo: [hx(COL.endo), L("ендотел", "endothelium"), "box"], smc: [hx(COL.smc), L("гладък мускул", "smooth muscle"), "box"],
    hiP: [hx(COL.hiP), L("високо налягане", "high pressure")], loP: [hx(COL.loP), L("по-ниско налягане", "lower pressure")], flow: [hx(COL.prof), L("поток Q ∝ r⁴", "flow Q ∝ r⁴")], norm: [hx(COL.norm), L("норма (r, Q)", "normal (r, Q)")],
    hiPc: [hx(COL.hiP), L("високо Pc", "high Pc")], loPc: [hx(COL.loP), L("ниско Pc", "low Pc")],
    vW: [hx(COL.skin), L("венозна стена", "venous wall"), "box"], vBl: [hx(COL.vein), L("венозна кръв", "venous blood")], valve: [hx(COL.valve), L("клапи", "valves"), "box"],
    vret: [hx(COL.vein), L("венозно връщане", "venous return")], aout: [hx(COL.art), L("изход в аортата (CO)", "aortic outflow (CO)")],
    vrC: [hx(COL.vr), L("крива VR", "VR curve")], coC: [hx(COL.co), L("крива CO", "CO curve")], eq: [hx(COL.eq), L("равновесие", "equilibrium")]
  };
  Object.keys(LR).forEach(k => { const [c, l, sh] = LR[k], i = `<i class="${sh || "dot"}" style="background:${c}"></i>`; if (EN[l]) EN[i + l] = i + EN[l]; });
  const LEGS = [["skin", "heart", "art", "vein", "chair"], ["aoW", "rbc", "prof", "eddy"], ["endo", "smc", "rbc", "hiP", "loP", "flow", "norm"], ["endo", "smc", "rbc", "hiPc", "loPc"],
    ["vW", "smc", "vBl", "valve"], ["heart", "vret", "aout", "vrC", "coC", "eq"], ["skin", "chair", "heartArt", "vein", "vrC", "coC", "eq"]];
  const legRows = i => LEGS[i].map(k => LR[k]);
  const LB = {
    heart: L("сърце", "heart"), aorta: L("аорта", "aorta"), arl: L("артериоли", "arterioles"), cap: L("капиляри", "capillaries"), veins: L("вени", "veins"),
    wall: L("аортна стена", "aortic wall"), prof: L("параболичен профил", "parabolic profile"), flat: L("сплескан профил", "flattened profile"), rbc: L("еритроцити", "red cells"), eddy: L("вихри", "eddies"),
    smc: L("гладък мускул", "smooth muscle"), endo: L("ендотел", "endothelium"), rbc1: L("еритроцит", "red cell"), arl1: L("артериола", "arteriole"), vnl: L("венула", "venule"),
    vwall: L("венозна стена", "venous wall"), valve: L("клапа", "valve"), vblood: L("венозна кръв", "venous blood"), ra: L("дясно предсърдие", "right atrium"),
    vrC: L("крива VR", "VR curve"), coC: L("крива CO", "CO curve"), eq: L("равновесие", "equilibrium"), guy: L("криви на Guyton", "Guyton curves"), ofBlood: L("от кръвта", "of the blood")
  };
  const SL = {
    co: L("Сърдечен дебит", "Cardiac output"), vr: L("Венозно връщане", "Venous return"), map: "MAP", pra: "Pra", tpr: L("ОПС", "TPR"), lmin: "L/min", pru: "PRU",
    vao: L("v в аортата", "v in the aorta"), re: "Re", turb: L("Турбулентност", "Turbulence"), eta: L("Вискозитет η", "Viscosity η"), xw: L("× вода", "× water"),
    r: L("Радиус r", "Radius r"), rarl: L("R артериоли", "R arterioles"), farl: L("Поток Q ∝ r⁴", "Flow Q ∝ r⁴"), varl: L("v в артериолата", "v in the arteriole"), parl: L("P артериола → капиляр", "P arteriole → capillary"),
    vcap: L("v в капиляра", "v in the capillary"), pc: L("Pc арт. → вен. край", "Pc arterial → venous end"), ratio: L("v аорта / v капиляр", "v aorta / v capillary"), oor: L("извън обхвата на модела", "outside the model's range"),
    vven: L("Обем във вените", "Venous volume"), fven: L("Дял от кръвта", "Share of blood"), psf: "Psf", rvr: "RVR", comax: L("Плато на CO", "CO plateau"), sym: L("Симпатикус", "Sympathetic")
  };

  // ---------- референтен модел (design/topics/hemo/model-ref.js) — само за MOCK и кривите, докато hemo.js липсва ----------
  const REF = (function () {
    const ETA = h => 1.5 + 1.5 * Math.pow(Math.max(0, h) / 42, 3.4), ETA0 = ETA(42);
    const M = {
      params0: () => ({ ra: 100, Hct: 42, Vb: 5.0, contr: 100, sym: 100, Rven: 100, Ppl: -4, TPR0: 18.6, RVR0: 1.4, V0: 4.0, Cs: 1 / 7, COm0: 13, nH: 3.5, x50: 4 * Math.pow(1.6, 1 / 3.5), Pplat: -2,
        fArt: 0.05, fArl: 0.62, fCap: 0.23, fVen: 0.10, Aao: 2.5, Aarl: 40, Acap: 2500, rho: 1.05, Cra: 0.1, Ca: 1 / 7 / 25, VuA: 0.65 - 93 / 7 / 25, Vcen: 1.15 }),
      V0s(p) { const s = p.sym / 100; return s >= 1 ? p.V0 - (10 * p.Cs) * (s - 1) : p.V0 + (3 * p.Cs) * (1 - s); },
      kH(p) { const s = p.sym / 100; return s >= 1 ? 1 + (25 / 13 - 1) * (s - 1) : 1 - 0.25 * (1 - s); },
      Psf(p) { return Math.max(0, (p.Vb - M.V0s(p)) / p.Cs); },
      Rarl(p) { return Math.pow(100 / p.ra, 4); },
      RVR(p) { const e = ETA(p.Hct) / ETA0, Ra = (p.fArt + p.fArl * M.Rarl(p)) / (p.fArt + p.fArl); return p.RVR0 * e * (2 / 3 * p.Rven / 100 + 1 / 3 * Ra); },
      TPRm(p) { const e = ETA(p.Hct) / ETA0; return p.TPR0 * e * (p.fArt + p.fArl * M.Rarl(p) + p.fCap + p.fVen); },
      COmax(p) { return p.COm0 * p.contr / 100 * M.kH(p); },
      vr(P, p) { return Math.max(0, (M.Psf(p) - Math.max(P, p.Pplat)) / M.RVR(p)); },
      co(P, p) { const x = P - p.Ppl; if (x <= 0) return 0; const xn = Math.pow(x, p.nH); return M.COmax(p) * xn / (xn + Math.pow(p.x50, p.nH)); },
      derived(s, p) {
        const CO = M.co(s.Pra, p), VR = M.vr(s.Pra, p), eta = ETA(p.Hct), Rarl = M.Rarl(p), TPRm = M.TPRm(p);
        const fs = p.fArt + p.fArl * Rarl + p.fCap + p.fVen, dP = s.MAP - s.Pra;
        const Parl = s.MAP - dP * p.fArt / fs, PcA = s.MAP - dP * (p.fArt + p.fArl * Rarl) / fs, PcV = PcA - dP * p.fCap / fs;
        const qs = CO * 1000 / 60, D = 2 * Math.sqrt(p.Aao / Math.PI), vAo = qs / p.Aao, Re = p.rho * vAo * D / (eta * 0.01);
        const Vven = Math.max(0, p.Vb - p.Vcen - (p.VuA + p.Ca * s.MAP));
        return { CO, VR, Psf: M.Psf(p), RVR: M.RVR(p), TPR: TPRm * 0.06, eta, Rarl, Farl: 1 / Rarl, vAo, vArl: qs / (p.Aarl * Math.pow(p.ra / 100, 2)) * 10, vCap: qs / p.Acap * 10, Re,
          turb: Math.min(1, Math.max(0, (Re - 2000) / 2000)), Parl, PcA, PcV, Vven, fVen: 100 * Vven / p.Vb, COmax: M.COmax(p) };
      },
      init() { return { Pra: 0, MAP: 93 }; }
    };
    return M;
  })();
  const MODEL = () => { const M = window.__M && window.__M[ID]; return M && M.vr && M.co ? M : REF; };
  function MOCK() {
    const t = (typeof performance !== "undefined" ? performance.now() : Date.now()) / 1000, M = window.__M && window.__M[ID];
    if (M && M.params0 && M.init && M.derived) { try { const p = M.params0(), s = M.init(p); return Object.assign({ t }, s, M.derived(s, p), { p }); } catch (e) { /* макет */ } }
    const p = REF.params0(), s = REF.init(p); return Object.assign({ t }, s, REF.derived(s, p), { p });
  }
  const KEYS = ["Pra", "MAP", "CO", "VR", "Psf", "RVR", "TPR", "eta", "Rarl", "Farl", "vAo", "vArl", "vCap", "Re", "turb", "Parl", "PcA", "PcV", "Vven", "fVen", "COmax"];
  const PKEYS = ["ra", "Hct", "Vb", "contr", "sym"];

  // ---------- общи помощници (без заделяне на памет в кадъра) ----------
  let T_ = null; const _v = [], _q = [], _m = [];
  function tmp(T) { if (T_ === T) return; T_ = T; for (let k = 0; k < 8; k++) { _v[k] = new T.Vector3(); _q[k] = new T.Quaternion(); _m[k] = new T.Matrix4(); } _v.e = new T.Euler(); _v.s = new T.Vector3(); _v.y = new T.Vector3(0, 1, 0); }
  const VV = (T, p) => (p.isVector3 ? p.clone() : new T.Vector3(p[0], p[1], p[2]));
  function mkPath(T, pts, n) {
    let P = pts.map(p => VV(T, p));
    if (n && P.length > 2) P = new T.CatmullRomCurve3(P, false, "centripetal").getPoints(n);
    const N = P.length, a = new Float32Array(N * 3), c = new Float32Array(N); let L0 = 0;
    P.forEach((p, i) => { a[3 * i] = p.x; a[3 * i + 1] = p.y; a[3 * i + 2] = p.z; if (i) L0 += p.distanceTo(P[i - 1]); c[i] = L0; });
    return { a, c, L: L0, N };
  }
  function pathAt(pa, u, o) {
    const d = clamp(u, 0, 1) * pa.L, c = pa.c; let i = 1; while (i < pa.N - 1 && c[i] < d) i++;
    const j = i - 1, w = clamp((d - c[j]) / Math.max(1e-9, c[i] - c[j]), 0, 1), a = pa.a;
    return o.set(a[3 * j] + (a[3 * i] - a[3 * j]) * w, a[3 * j + 1] + (a[3 * i + 1] - a[3 * j + 1]) * w, a[3 * j + 2] + (a[3 * i + 2] - a[3 * j + 2]) * w);
  }
  function merge(T, list) {
    let n = 0; const gs = list.map(g => { const q = g.index ? g.toNonIndexed() : g; if (!q.attributes.normal) q.computeVertexNormals(); n += q.attributes.position.count; return q; });
    const P = new Float32Array(n * 3), N = new Float32Array(n * 3); let o = 0;
    gs.forEach((q, i) => { P.set(q.attributes.position.array, o * 3); N.set(q.attributes.normal.array, o * 3); o += q.attributes.position.count; if (q !== list[i]) q.dispose(); list[i].dispose(); });
    const g = new T.BufferGeometry(); g.setAttribute("position", new T.BufferAttribute(P, 3)); g.setAttribute("normal", new T.BufferAttribute(N, 3)); return g;
  }
  // сливане със запазени атрибути al/an/ux (капиляри)
  function mergeA(T, list, names) {
    let n = 0; const gs = list.map(g => { const q = g.index ? g.toNonIndexed() : g; n += q.attributes.position.count; return q; });
    const out = new T.BufferGeometry(), keys = ["position", "normal"].concat(names || []);
    keys.forEach(k => { const sz = gs[0].attributes[k].itemSize, A = new Float32Array(n * sz); let o = 0; gs.forEach(q => { A.set(q.attributes[k].array, o * sz); o += q.attributes.position.count; }); out.setAttribute(k, new T.BufferAttribute(A, sz)); });
    gs.forEach((q, i) => { if (q !== list[i]) q.dispose(); list[i].dispose(); }); return out;
  }
  function lumpy(T, r, sx, sy, sz, seed, amp, seg) {
    const sg = seg || (LOW() ? 14 : 20), g = new T.SphereGeometry(1, sg, Math.max(8, (sg * 0.72) | 0)), p = g.attributes.position, f = 2.3, ph = seed * 1.7, a = amp == null ? 0.1 : amp;
    for (let i = 0; i < p.count; i++) { const X = p.getX(i), Y = p.getY(i), Z = p.getZ(i), d = 1 + a * (Math.sin(X * f + ph) * Math.cos(Y * f * 1.3 - Z * f) + 0.6 * Math.sin(Y * f * 2.3 + Z * f * 1.9 + ph));
      p.setXYZ(i, X * d * r * sx, Y * d * r * sy, Z * d * r * sz); }
    g.computeVertexNormals(); return g;
  }
  function pool(T, par, geo, mat, max, ro) {
    const m = new T.InstancedMesh(geo, mat, Math.max(1, max)); m.count = 0; m.frustumCulled = false; m.instanceMatrix.setUsage(T.DynamicDrawUsage); if (ro != null) m.renderOrder = ro; par.add(m);
    return { m, k: 0, max: Math.max(1, max) };
  }
  function put(P, pos, s, q) { if (P.k >= P.max || s <= 0.0001) return; _v.s.set(s, s, s); _m[0].compose(pos, q || _q[7], _v.s); P.m.setMatrixAt(P.k++, _m[0]); }
  function putS(P, pos, sv, q) { if (P.k >= P.max) return; _m[0].compose(pos, q || _q[7], sv); P.m.setMatrixAt(P.k++, _m[0]); }
  function endP(P) { P.m.count = P.k; P.m.instanceMatrix.needsUpdate = true; P.k = 0; }
  function stream(P, paths, n, o) {
    o = o || {}; const R = RNG(o.seed || (n * 7 + paths.length * 13)), ph = new Float32Array(n), j = new Float32Array(n * 3), sp = new Float32Array(n);
    for (let i = 0; i < n; i++) { ph[i] = R(); j[3 * i] = R() * 2 - 1; j[3 * i + 1] = R() * 2 - 1; j[3 * i + 2] = R() * 2 - 1; sp[i] = 0.85 + 0.3 * R(); }
    return { P, paths, n, ph, j, sp, acc: 0, jit: o.jit || 0, size: o.size || 1, fade: o.fade == null ? 0.05 : o.fade };
  }
  function runS(S, cnt, speed, dt, t) {
    S.acc += dt * speed; const n = Math.min(S.n, Math.round(cnt)), v = _v[1], q = _q[1], e = _v.e, NP = S.paths.length;
    for (let i = 0; i < n; i++) {
      const pa = S.paths[i % NP], u = (S.ph[i] + S.acc * S.sp[i] / Math.max(0.05, pa.L)) % 1; pathAt(pa, u, v);
      if (S.jit) { v.x += S.jit * S.j[3 * i]; v.y += S.jit * S.j[3 * i + 1]; v.z += S.jit * S.j[3 * i + 2]; }
      const f = S.fade > 0 ? Math.min(1, u / S.fade, (1 - u) / S.fade) : 1;
      e.set(S.j[3 * i] * 3 + t * 1.3 * S.j[3 * i + 1], S.j[3 * i + 1] * 3 + t * 0.9, S.j[3 * i + 2] * 3); q.setFromEuler(e);
      put(S.P, v, S.size * f, q);
    }
  }
  function physMat(T, hex, o, real) {
    o = o || {};
    if (!real) { const r = stdOnly(o); return new T.MeshStandardMaterial(Object.assign({ color: lin(T, hex), roughness: 0.7, metalness: 0 }, r)); }
    return new T.MeshPhysicalMaterial(Object.assign({ color: lin(T, hex), roughness: 0.55, metalness: 0, clearcoat: LOW() ? 0.3 : 0.55, clearcoatRoughness: 0.3, envMapIntensity: 0.8 }, o));
  }
  function stdOnly(o) { const r = Object.assign({}, o); ["clearcoat", "clearcoatRoughness", "sheen", "transmission"].forEach(k => delete r[k]); return r; }
  const ld = (ctx, T, url) => (typeof MK !== "undefined" && MK.loadMesh ? MK.loadMesh(T, url).then(g => (ctx.dead ? null : g.clone())) : Promise.reject(new Error("MK")));
  function scaleBar(T, len, label, size) {
    try { if (window.S1K && S1K.scale) return S1K.scale(T, len, label, { size: size || 0.4, th: len * 0.012 }); } catch (e) { /* без линийка */ }
    return null;
  }
  // onBeforeCompile + собствен ключ на програмата (иначе three.js преизползва чужда програма със същия тип материал)
  function obc(m, key, fn) { m.onBeforeCompile = fn; m.customProgramCacheKey = () => key; return m; }
  const F = x => (+x).toFixed(4);
  const v3 = c => `vec3(${F(c.r)},${F(c.g)},${F(c.b)})`;
  const NZ = "float nz=0.55*sin(dot(q,vec3(1.9,1.1,-0.7))+0.8*sin(dot(q,vec3(-0.6,2.3,1.4))))+0.3*sin(dot(q,vec3(1.3,-0.9,2.6))*1.7+0.7)+0.2*sin(dot(q,vec3(-2.1,0.4,1.7))*2.9+1.9);";
  const FRES = "pow(1.0-abs(dot(normalize(vNormal),normalize(vViewPosition))),1.7)";
  function lvl(ctx, G, key, base) { const g = new ctx.T.Group(); g.name = "lv_" + key; G.scene.add(g); ctx.LV[key] = { g, base }; g.scale.setScalar(base); return g; }
  function rrShape(T, w, h, r) { const s = new T.Shape(), x = -w / 2, y = -h / 2; s.moveTo(x + r, y); s.lineTo(x + w - r, y); s.quadraticCurveTo(x + w, y, x + w, y + r); s.lineTo(x + w, y + h - r); s.quadraticCurveTo(x + w, y + h, x + w - r, y + h); s.lineTo(x + r, y + h); s.quadraticCurveTo(x, y + h, x, y + h - r); s.lineTo(x, y + r); s.quadraticCurveTo(x, y, x + r, y); return s; }
  // двойновдлъбнат диск (ос y, радиус 1): профил на Evans–Fung
  function rbcGeo(T) { const pr = [], h = r => 0.5 * Math.sqrt(Math.max(0, 1 - r * r)) * (0.207 + 2.003 * r * r - 1.123 * r * r * r * r);
    for (let j = 0; j <= 10; j++) pr.push(new T.Vector2(Math.max(0.001, j / 10), h(j / 10)));
    for (let j = 10; j >= 0; j--) pr.push(new T.Vector2(Math.max(0.001, j / 10), -h(j / 10)));
    const g = new T.LatheGeometry(pr, LOW() ? 12 : 16); g.computeVertexNormals(); return g; }
  // тръба с променлив радиус rF(u); атрибути al (дължина), an (ъгъл 0..1), ux (0..1)
  function tubeA(T, pts, n, rs, rF) {
    const cur = new T.CatmullRomCurve3(pts.map(p => VV(T, p)), false, "centripetal"), Fr = cur.computeFrenetFrames(n, false), Lc = cur.getLength();
    const P = [], A = [], AN = [], UX = [], I = [], p = new T.Vector3(), d = new T.Vector3();
    for (let i = 0; i <= n; i++) { const u = i / n; cur.getPointAt(u, p); const Nn = Fr.normals[i], Bn = Fr.binormals[i], r = rF(u, u * Lc);
      for (let j = 0; j <= rs; j++) { const a = j / rs * TAU; d.set(0, 0, 0).addScaledVector(Nn, Math.cos(a)).addScaledVector(Bn, Math.sin(a));
        P.push(p.x + d.x * r, p.y + d.y * r, p.z + d.z * r); A.push(u * Lc); AN.push(j / rs); UX.push(u); } }
    for (let i = 0; i < n; i++) for (let j = 0; j < rs; j++) { const a = i * (rs + 1) + j, b = a + rs + 1; I.push(a, a + 1, b, b, a + 1, b + 1); }
    const g = new T.BufferGeometry(); g.setAttribute("position", new T.Float32BufferAttribute(P, 3)); g.setAttribute("al", new T.Float32BufferAttribute(A, 1));
    g.setAttribute("an", new T.Float32BufferAttribute(AN, 1)); g.setAttribute("ux", new T.Float32BufferAttribute(UX, 1)); g.setIndex(I); g.computeVertexNormals();
    return { g, cur, L: Lc };
  }

  // ---------- материали ----------
  // съд в тялото: шум, полупрозрачен по Френел (вижда се кръвта вътре), разширяване по нормалата uDil
  function vesM(T, hex, real, U, a0) {
    a0 = a0 == null ? 0.42 : a0;
    const m = physMat(T, hex, { roughness: 0.42, clearcoat: real ? 0.5 : 0, clearcoatRoughness: 0.3, transparent: true, depthWrite: false, envMapIntensity: 0.7 }, real);
    return obc(m, "hemoVes" + F(a0), sh => { Object.assign(sh.uniforms, U);
      sh.vertexShader = sh.vertexShader.replace("#include <common>", "#include <common>\nuniform float uDil;varying vec3 vOP;").replace("#include <begin_vertex>", "#include <begin_vertex>\ntransformed+=normal*uDil;vOP=position;");
      sh.fragmentShader = sh.fragmentShader.replace("#include <common>", "#include <common>\nvarying vec3 vOP;")
        .replace("#include <color_fragment>", `#include <color_fragment>\n{vec3 q=vOP*180.0;${NZ}diffuseColor.rgb*=1.0+0.08*nz;}`)
        .replace("#include <dithering_fragment>", `#include <dithering_fragment>\n{float fr=${FRES};gl_FragColor.a*=mix(${F(a0)},0.97,fr);}`); });
  }
  // стена на съд в разрез: атрибут lay 0 (лумен) … 1 (адвентиция); радиусите на слоевете — uRad (вътре, интима/медия, медия/адвентиция, вън)
  // c.kind: "el" — еластични ламели (аорта), "smc" — вретеновидни гладкомускулни клетки (артериола), "vn" — тънка вена; c.pt — оттенък по налягане
  function wallMat(T, real, U, c) {
    const m = physMat(T, 0xffffff, { roughness: 0.5, clearcoat: real ? 0.45 : 0, clearcoatRoughness: 0.3, envMapIntensity: 0.65, side: T.DoubleSide }, real);
    const L1 = c.L1, L2 = c.L2, cI = lin(T, c.cols[0]), cM = lin(T, c.cols[1]), cA = lin(T, c.cols[2]), cE = lin(T, c.cols[3] || c.cols[1]), NUc = lin(T, COL.nuc), HI = lin(T, COL.hiP), LO = lin(T, COL.loP), GL = lin(T, COL.smc);
    const DEF = { uRad: { value: new T.Vector4(1, 1.1, 1.5, 1.6) }, uPA: { value: 90 }, uPB: { value: 30 }, uX: { value: new T.Vector2(-6, 6) }, uPt: { value: 0 }, uGl: { value: 0 } };
    let med = "";
    if (c.kind === "el") med = `float mm=(vLay-${F(L1)})/${F(L2 - L1)};float w=sin(mm*${F(TAU * 13)}+0.6*sin(vOP.x*2.1+an*3.0));float ln=smoothstep(0.55,0.95,w);b=${v3(cM)}*(0.88+0.12*nzz);b=mix(b,${v3(cE)},0.55*ln);`;
    else if (c.kind === "smc") med = `float mm=(vLay-${F(L1)})/${F(L2 - L1)};float r_=mm*${F(c.nlay)};float rw=floor(r_);float fy=fract(r_)-0.5;float hh;float cell;float nu;
if(vFc>1.5){float s=an/6.2832*${F(c.nc)}+0.5*mod(rw,2.0);float ci=floor(s);float fa=fract(s);float tp=pow(max(sin(3.14159*fa),0.0),0.6);
 cell=1.0-smoothstep(0.7,1.0,abs(fy)/(0.46*tp+1e-3));hh=fract(sin(ci*12.9898+rw*78.233)*43758.5453);nu=(1.0-smoothstep(0.55,1.0,length(vec2((fa-0.5)*3.2,fy*6.0))))*cell;}
else{float s=vOP.x/${F(c.hc)}+0.5*mod(rw,2.0)+0.2*sin(rw*1.7);float ci=floor(s);float fa=fract(s);float d=length(vec2((fa-0.5)/0.46,fy/0.44));
 cell=1.0-smoothstep(0.74,1.0,d);hh=fract(sin(ci*12.9898+rw*78.233)*43758.5453);nu=(1.0-smoothstep(0.2,0.38,d))*step(0.42,hh);}
b=${v3(cM)}*(0.8+0.28*hh)*mix(0.5,1.0,cell);b=mix(b,${v3(NUc)},0.72*nu);gC=cell;`;
    else med = `float f=0.5+0.5*sin(vOP.x*2.4+1.7*sin(vOP.x*0.9+an*2.0)+an*3.0);float bu=smoothstep(0.38,0.72,f);b=mix(${v3(cA)}*(0.9+0.1*nzz),${v3(cM)}*(0.86+0.14*nzz),bu);gC=bu;`;
    const key = "hemoWall_" + c.kind + "_" + F(L1) + "_" + F(L2) + "_" + (c.pt ? 1 : 0) + "_" + c.cols.join("_") + "_" + (c.hc || 0) + "_" + (c.nc || 0) + "_" + (c.nlay || 0);
    return obc(m, key, sh => {
      Object.assign(sh.uniforms, DEF, U);
      sh.vertexShader = sh.vertexShader.replace("#include <common>", "#include <common>\nattribute float lay;attribute float fc;varying float vLay;varying float vFc;varying vec3 vOP;uniform vec4 uRad;")
        .replace("#include <begin_vertex>", `#include <begin_vertex>
{float rr=length(position.yz);float r=lay<${F(L1)}?mix(uRad.x,uRad.y,lay/${F(L1)}):(lay<${F(L2)}?mix(uRad.y,uRad.z,(lay-${F(L1)})/${F(L2 - L1)}):mix(uRad.z,uRad.w,(lay-${F(L2)})/${F(Math.max(1e-3, 1 - L2))}));
 transformed.yz=position.yz/max(rr,1e-4)*r;}vLay=lay;vFc=fc;vOP=transformed;`);
      sh.fragmentShader = sh.fragmentShader.replace("#include <common>", "#include <common>\nuniform float uPA,uPB,uPt,uGl;uniform vec2 uX;varying float vLay;varying float vFc;varying vec3 vOP;vec3 gT;float gW;float gC;")
        .replace("#include <color_fragment>", `#include <color_fragment>
{float an=atan(vOP.z,vOP.y);vec3 q=vOP*3.0;${NZ}float nzz=nz;vec3 b;gT=vec3(0.0);gW=0.0;gC=0.0;
 if(vLay<${F(L1 * 0.999)}){b=${v3(cI)}*(0.92+0.08*nzz)*(0.94+0.06*sin(vOP.x*9.0+an*14.0));
   ${c.pt ? `float P=mix(uPA,uPB,clamp((vOP.x-uX.x)/(uX.y-uX.x),0.0,1.0));float kp=clamp((P-15.0)/75.0,0.0,1.0);gT=mix(${v3(LO)},${v3(HI)},kp);gW=uPt;b=mix(b,gT,0.3*uPt);` : ""}}
 else if(vLay<${F(L2 * 0.999)}){${med}}
 else{float fb=0.5+0.5*sin(vOP.x*7.0+an*9.0+2.0*sin(vOP.x*1.3+an*2.0));b=${v3(cA)}*(0.82+0.12*nzz+0.1*fb);}
 diffuseColor.rgb=b;}`)
        .replace("#include <emissivemap_fragment>", `#include <emissivemap_fragment>\ntotalEmissiveRadiance+=gT*0.32*gW+${v3(GL)}*uGl*gC*0.5;`);
    });
  }
  // геометрия на стена в разрез: ъгли a0..a1, ос x; радиален шаблон lays; повърхности: вътре, вън, два среза, два края
  function wallGeo(T, x0, x1, a0, a1, nx, na, lays) {
    const P = [], I = [], LA = [], FC = [], nr = lays.length - 1, rb = l => 1 + l;   // базов радиус (истинският е в шейдъра)
    const cyl = (l, out) => { const b = P.length / 3; for (let i = 0; i <= nx; i++) for (let j = 0; j <= na; j++) { const x = x0 + (x1 - x0) * i / nx, a = a0 + (a1 - a0) * j / na; P.push(x, rb(l) * Math.cos(a), rb(l) * Math.sin(a)); LA.push(l); FC.push(0); }
      for (let i = 0; i < nx; i++) for (let j = 0; j < na; j++) { const a = b + i * (na + 1) + j, c = a + na + 1; if (out) I.push(a, c, a + 1, a + 1, c, c + 1); else I.push(a, a + 1, c, a + 1, c + 1, c); } };
    cyl(1, true); cyl(0, false);
    const cut = (a, flip) => { const b = P.length / 3; for (let i = 0; i <= nx; i++) for (let k = 0; k <= nr; k++) { const x = x0 + (x1 - x0) * i / nx; P.push(x, rb(lays[k]) * Math.cos(a), rb(lays[k]) * Math.sin(a)); LA.push(lays[k]); FC.push(1); }
      for (let i = 0; i < nx; i++) for (let k = 0; k < nr; k++) { const p = b + i * (nr + 1) + k, c = p + nr + 1; if (flip) I.push(p, p + 1, c, p + 1, c + 1, c); else I.push(p, c, p + 1, p + 1, c, c + 1); } };
    cut(a0, false); cut(a1, true);
    const ring = (x, flip) => { const b = P.length / 3; for (let j = 0; j <= na; j++) for (let k = 0; k <= nr; k++) { const a = a0 + (a1 - a0) * j / na; P.push(x, rb(lays[k]) * Math.cos(a), rb(lays[k]) * Math.sin(a)); LA.push(lays[k]); FC.push(2); }
      for (let j = 0; j < na; j++) for (let k = 0; k < nr; k++) { const p = b + j * (nr + 1) + k, c = p + nr + 1; if (flip) I.push(p, c, p + 1, p + 1, c, c + 1); else I.push(p, p + 1, c, p + 1, c + 1, c); } };
    ring(x0, false); ring(x1, true);
    const g = new T.BufferGeometry(); g.setAttribute("position", new T.Float32BufferAttribute(P, 3)); g.setAttribute("lay", new T.Float32BufferAttribute(LA, 1)); g.setAttribute("fc", new T.Float32BufferAttribute(FC, 1)); g.setIndex(I); g.computeVertexNormals(); return g;
  }
  const layStops = (L1, L2) => [0, L1, L1 + (L2 - L1) / 3, L1 + 2 * (L2 - L1) / 3, L2, 1];
  // ендотел на капиляр/венула: мозайка от клетки (цепки, изпъкнали ядра), полупрозрачен по Френел; оттенък по налягане по дължината (ux)
  function endoMat(T, real, U, c) {
    const m = physMat(T, c.col || COL.endo, { roughness: 0.46, clearcoat: real ? 0.62 : 0, clearcoatRoughness: 0.22, side: T.DoubleSide, envMapIntensity: 0.9, transparent: true, depthWrite: false }, real);
    const NU = lin(T, COL.nuc), HI = lin(T, COL.hiP), LO = lin(T, COL.loP);
    const MOS = `float h21(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
vec3 mos(float al,float an){float a2=an+0.025*sin(al*1.9);float rw=floor(a2*${F(c.na)});float fa=fract(a2*${F(c.na)});
float s=al/${F(c.lc)}+0.5*rw+0.12*sin(a2*12.566+rw*1.7);float ci=floor(s);float fs=fract(s);float h=h21(vec2(ci,rw+3.0));
float bd=min(min(fs,1.0-fs)*${F(c.lc)},min(fa,1.0-fa)*${F(c.circ / c.na)});
vec2 d=vec2((fs-0.5-0.16*(h-0.5))*${F(c.lc / c.nl)},(fa-0.5-0.24*(fract(h*7.31)-0.5))*${F(c.circ / c.na / c.nw)});
return vec3(bd,1.0-smoothstep(0.55,1.0,length(d)),h);}`;
    const DEF = { uPA: { value: 30 }, uPB: { value: 10 }, uPt: { value: 1 } };
    const key = "hemoEndo_" + [c.na, c.lc, F(c.circ), c.nl, c.nw, c.nb, c.a0].join("_");
    return obc(m, key, sh => {
      Object.assign(sh.uniforms, DEF, U);
      sh.vertexShader = sh.vertexShader.replace("#include <common>", "#include <common>\nattribute float al;attribute float an;attribute float ux;varying float vAl;varying float vAn;varying float vU;\n" + MOS)
        .replace("#include <begin_vertex>", `#include <begin_vertex>\nvAl=al;vAn=an;vU=ux;{vec3 mm=mos(al,an);transformed+=normal*${F(c.nb)}*mm.y;}`);
      sh.fragmentShader = sh.fragmentShader.replace("#include <common>", "#include <common>\nuniform float uPA,uPB,uPt;varying float vAl;varying float vAn;varying float vU;float gNu;float gLn;vec3 gT;\n" + MOS)
        .replace("#include <color_fragment>", `#include <color_fragment>
{vec3 mm=mos(vAl,vAn);gLn=1.0-smoothstep(0.012,0.05,mm.x);gNu=mm.y;vec3 b=diffuseColor.rgb*(0.86+0.26*mm.z);
 b=mix(b,${v3(NU)},0.8*gNu);b*=1.0-0.42*gLn;float P=mix(uPA,uPB,vU);float kp=clamp((P-5.0)/40.0,0.0,1.0);gT=mix(${v3(LO)},${v3(HI)},kp);b=mix(b,gT,0.28*uPt);diffuseColor.rgb=b;}`)
        .replace("#include <emissivemap_fragment>", "#include <emissivemap_fragment>\ntotalEmissiveRadiance+=gT*0.2*uPt;")
        .replace("#include <dithering_fragment>", `#include <dithering_fragment>\n{float fr=${FRES};gl_FragColor.a=clamp(mix(${F(c.a0)},0.92,fr)+0.45*gNu+0.3*gLn,0.0,1.0);}`);
    });
  }
  // гладкомускулен ръкав (вретеновидни клетки по обиколката), светене ∝ симпатикус (uGl)
  function smcMat(T, real, U, c) {
    const m = physMat(T, COL.smcB, { roughness: 0.55, clearcoat: real ? 0.35 : 0, clearcoatRoughness: 0.35, side: T.DoubleSide, envMapIntensity: 0.7, transparent: true, depthWrite: false }, real);
    const NUc = lin(T, COL.nuc), GL = lin(T, COL.smc), key = "hemoSmc_" + [F(c.circ), c.hc, c.nc].join("_");
    const SP = `float h21(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
vec3 spc(float al,float an){float r=al/${F(c.hc)};float rw=floor(r);float fy=fract(r)-0.5;float s=an*${F(c.nc)}+0.5*mod(rw,2.0)+0.2*h21(vec2(rw,1.0));float ci=floor(s);float fa=fract(s);
float tp=pow(max(sin(3.14159*fa),0.0),0.6);float w=abs(fy)/(0.44*tp+1e-3);float cell=1.0-smoothstep(0.72,1.0,w);
vec2 d=vec2((fa-0.5)*${F(c.circ / c.nc)}/0.5,fy*${F(c.hc)}/0.12);float nu=(1.0-smoothstep(0.6,1.0,length(d)))*cell;return vec3(cell,nu,h21(vec2(ci,rw)));}`;
    return obc(m, key, sh => {
      Object.assign(sh.uniforms, { uGl: { value: 0 } }, U);
      sh.vertexShader = sh.vertexShader.replace("#include <common>", "#include <common>\nattribute float al;attribute float an;varying float vAl;varying float vAn;\n" + SP)
        .replace("#include <begin_vertex>", "#include <begin_vertex>\nvAl=al;vAn=an;{vec3 sc=spc(al,an);transformed+=normal*0.04*sc.x;}");
      sh.fragmentShader = sh.fragmentShader.replace("#include <common>", "#include <common>\nuniform float uGl;varying float vAl;varying float vAn;float gC;\n" + SP)
        .replace("#include <color_fragment>", `#include <color_fragment>
{vec3 sc=spc(vAl,vAn);gC=sc.x;vec3 b=diffuseColor.rgb*(0.82+0.3*sc.z);b=mix(b,${v3(NUc)},0.75*sc.y);diffuseColor.rgb=b*mix(0.72,1.0,gC);}`)
        .replace("#include <emissivemap_fragment>", `#include <emissivemap_fragment>\ntotalEmissiveRadiance+=${v3(GL)}*uGl*gC*0.45;`)
        .replace("#include <dithering_fragment>", `#include <dithering_fragment>\n{float fr=${FRES};gl_FragColor.a=clamp(mix(0.5,0.84,gC)+0.1*fr,0.0,1.0);}`);
    });
  }
  // общ модел на еритроцита (CC BY) — само в „Реалистичен“: сменя геометрията на всички пулове с еритроцити
  function loadRbc(ctx, T) {
    if (!ctx.real || !(window.ORG && ORG.load)) return;
    ORG.load("rbc").then(o => {
      if (ctx.dead || !o) return; let mesh = null; o.traverse(x => { if (x.isMesh && !mesh) mesh = x; }); if (!mesh) return;
      const geo = mesh.geometry.clone(); geo.computeBoundingBox(); geo.center(); const bb = geo.boundingBox, sz = new T.Vector3(); bb.getSize(sz);
      // ос на диска = най-късата ос → y
      if (sz.x < sz.y && sz.x <= sz.z) geo.rotateZ(Math.PI / 2); else if (sz.z < sz.y && sz.z <= sz.x) geo.rotateX(Math.PI / 2);
      geo.computeBoundingBox(); geo.boundingBox.getSize(sz); const s = 2 / Math.max(1e-6, Math.max(sz.x, sz.z)); geo.scale(s, s, s); if (!geo.attributes.normal) geo.computeVertexNormals();
      const om = mesh.material, nm = om && om.normalMap ? om.normalMap : null;
      ctx.rbcPools.forEach(P => { const og = P.m.geometry; P.m.geometry = geo; if (nm && P.m.material.isMeshStandardMaterial) { P.m.material.normalMap = nm; P.m.material.normalScale.set(0.7, 0.7); P.m.material.needsUpdate = true; } void og; });
      ctx.rbcModel = true; o.traverse(x => { if (x.isMesh && x.material && x.material !== om) x.material.dispose(); });
      if (ctx.G && ORG.credit) { ORG.credit(ctx.G.cv.parentElement, ["rbc"]); creditVis(ctx); }
    }).catch(e => { if (!ctx.dead) console.warn("hemo-3d: rbc", e && e.message); });
  }
  function creditVis(ctx) {
    const w = ctx.G && ctx.G.cv.parentElement, lv = ctx.si >= 0 ? LVL[ctx.si] : "body"; if (!w) return;
    w.querySelectorAll(".credit3d").forEach(e => { const org = e.classList.contains("org"); e.style.display = org ? (lv !== "body" && lv !== "heart" ? "" : "none") : (lv === "body" || lv === "heart" ? "" : "none"); });
  }

  // =====================================================================================
  // НИВО 1: ТЯЛО (1 ед. = 1 m × 3; седнала поза, лице към +z; дясната страна е при x < 0)
  // =====================================================================================
  const BS = 3, HEART = [0.022, 0.48, 0.024], BDT = [0.044, 0.0035, 0.309, -0.027];
  // осова линия на аортата — по срезове на m/bp_aorta (корен в сърцето → дъга → низходяща → бифуркация)
  const AO = [[0.011, 0.47, 0.028], [0.005, 0.51, 0.026], [0.003, 0.545, 0.024], [0.008, 0.572, 0.012], [0.014, 0.579, -0.01], [0.016, 0.562, -0.029], [0.014, 0.52, -0.036], [0.012, 0.48, -0.033],
    [0.009, 0.44, -0.013], [0.008, 0.4, -0.002], [0.008, 0.34, 0.012], [0.007, 0.29, 0.026], [0.005, 0.245, 0.024]];
  const IVCP = [[-0.005, 0.19, 0.026], [-0.006, 0.25, 0.031], [-0.005, 0.28, 0.028], [-0.008, 0.31, 0.02], [-0.011, 0.34, 0.02], [-0.012, 0.37, 0.018], [-0.01, 0.4, 0.022], [-0.016, 0.44, 0.027], [-0.02, 0.466, 0.03]];
  const SVCP = [[-0.026, 0.592, 0.028], [-0.024, 0.56, 0.03], [-0.022, 0.525, 0.031], [-0.02, 0.5, 0.031]];
  const legA = s => [[0.005, 0.245, 0.024], [s * 0.03, 0.205, 0.04], [s * 0.06, 0.165, 0.068], [s * 0.085, 0.135, 0.1], [s * 0.112, 0.125, 0.17], [s * 0.142, 0.118, 0.24], [s * 0.172, 0.108, 0.305], [s * 0.2, 0.07, 0.338], [s * 0.21, 0.0, 0.336], [s * 0.216, -0.15, 0.342], [s * 0.226, -0.32, 0.348], [s * 0.236, -0.46, 0.356]];
  const legV = s => legA(s).slice(1).reverse().map(p => [p[0] + s * 0.012, p[1] + 0.004, p[2] - 0.01]).concat([[s * 0.026, 0.2, 0.034], [-0.005, 0.19, 0.026]]);
  const armA = s => [s < 0 ? [0.004, 0.565, 0.02] : [0.014, 0.578, -0.008], [s * 0.05, 0.598, 0.006], [s * 0.12, 0.6, -0.004], [s * 0.185, 0.578, 0.0], [s * 0.212, 0.5, 0.006], [s * 0.232, 0.4, 0.026], [s * 0.248, 0.305, 0.072], [s * 0.25, 0.245, 0.165], [s * 0.252, 0.195, 0.26], [s * 0.255, 0.16, 0.33]];
  const armV = s => armA(s).slice(1).reverse().map(p => [p[0] + s * 0.012, p[1] + 0.006, p[2] - 0.008]).concat([[s * 0.04, 0.605, 0.022], [-0.026, 0.592, 0.028]]);
  const carA = s => [s < 0 ? [0.004, 0.565, 0.02] : [0.012, 0.578, 0.0], [s * 0.02, 0.62, 0.014], [s * 0.026, 0.67, 0.02], [s * 0.028, 0.72, 0.03], [s * 0.03, 0.765, 0.035]];
  const carV = s => [[s * 0.042, 0.765, 0.028], [s * 0.04, 0.72, 0.022], [s * 0.037, 0.66, 0.02], [s * 0.032, 0.615, 0.024], [-0.026, 0.592, 0.028]];
  function vtube(T, pts, n, rs, rF) { const t = tubeA(T, pts, n, rs, rF); ["al", "an", "ux"].forEach(k => t.g.deleteAttribute(k)); return t.g; }
  function tuft(T, a, b, k, seed) { // малко капилярно легло: k бримки между края на артерията и началото на вената
    const R = RNG(seed), out = [], A = VV(T, a), B = VV(T, b);
    for (let j = 0; j < k; j++) { const m = A.clone().lerp(B, 0.5), d = new T.Vector3(R() - 0.5, R() - 0.5, R() - 0.5).normalize().multiplyScalar(0.012 + 0.01 * R());
      out.push([A.clone(), A.clone().lerp(B, 0.25).addScaledVector(d, 0.7), m.clone().add(d), B.clone().lerp(A, 0.25).addScaledVector(d, 0.7), B.clone()]); }
    return out;
  }
  function buildBody(ctx, T, G) {
    const g = lvl(ctx, G, "body", 1), real = ctx.real;
    const R = new T.Group(); R.scale.setScalar(BS); R.position.set(0, -0.19 * BS, -0.18 * BS); g.add(R); ctx.bR = R;
    ctx.hgB = new T.Group(); R.add(ctx.hgB);
    const k = ctx.low ? 0.55 : 1, rg = rbcGeo(T); ctx.rbcShared.add(rg);
    ctx.bp = { art: pool(T, R, rg, physMat(T, COL.rbcA, { roughness: 0.5 }, real), Math.round(180 * k), 1), vein: pool(T, R, rg, physMat(T, COL.rbcV, { roughness: 0.55 }, real), Math.round(220 * k), 1),
      cap: pool(T, R, rg, physMat(T, COL.rbcC, { roughness: 0.5 }, real), Math.round(70 * k), 1) };
    ctx.bU = { a: { uDil: { value: 0 } }, v: { uDil: { value: 0 } } };
    const aM = vesM(T, COL.artW, real, ctx.bU.a), vM = vesM(T, COL.veinW, real, ctx.bU.v), cM = vesM(T, COL.capW, real, { uDil: { value: 0 } });
    const nA = ctx.low ? 50 : 80, rs = ctx.low ? 8 : 10;
    // артерии: клонове на дъгата, крайници, каротиди (аортата е от bp_aorta)
    const arts = [], veins = [], caps = [];
    [-1, 1].forEach(s => { arts.push(vtube(T, legA(s), nA, rs, u => 0.0062 - 0.003 * u), vtube(T, armA(s), nA, rs, u => 0.0046 - 0.0022 * u), vtube(T, carA(s), 30, rs, () => 0.0036));
      veins.push(vtube(T, legV(s), nA, rs, u => 0.0042 + 0.0034 * u), vtube(T, armV(s), nA, rs, u => 0.0032 + 0.0028 * u), vtube(T, carV(s), 30, rs, () => 0.0046)); });
    veins.push(vtube(T, SVCP.concat([[-0.019, 0.49, 0.03]]), 24, rs, () => 0.0085), vtube(T, IVCP.slice(5), 24, rs, u => 0.0092 + 0.002 * u));
    // капилярни „туфи“ на ръцете и стъпалата: бримки от края на артерията до началото на вената
    const tufts = [];
    [-1, 1].forEach(s => { const la = legA(s), lv = legV(s), aa = armA(s), av = armV(s), ca = carA(s), cv = carV(s);
      tufts.push(...tuft(T, la[la.length - 1], lv[0], 4, 11 + s), ...tuft(T, aa[aa.length - 1], av[0], 4, 21 + s), ...tuft(T, ca[ca.length - 1], cv[0], 3, 31 + s)); });
    tufts.forEach(p => caps.push(vtube(T, p, 16, 6, () => 0.0016)));
    const mA = new T.Mesh(merge(T, arts), aM), mV = new T.Mesh(merge(T, veins), vM), mC = new T.Mesh(merge(T, caps), cM);
    [mA, mV, mC].forEach(m => { m.renderOrder = 1.6; R.add(m); });
    ld(ctx, T, "m/bp_aorta.txt").then(geo => { if (!geo || ctx.dead) return; if (!geo.attributes.normal) geo.computeVertexNormals(); const m = new T.Mesh(geo, aM); m.renderOrder = 1.6; R.add(m); })
      .catch(() => { if (!ctx.dead) { const m = new T.Mesh(vtube(T, AO, 60, rs, () => 0.01), aM); m.renderOrder = 1.6; R.add(m); } });
    ld(ctx, T, "m/bd_ivc.txt").then(geo => { if (!geo || ctx.dead) return; geo.applyMatrix4(new T.Matrix4().makeTranslation(BDT[1], BDT[2], BDT[3]).multiply(new T.Matrix4().makeScale(BDT[0], BDT[0], BDT[0]))); geo.computeVertexNormals(); const m = new T.Mesh(geo, vM); m.renderOrder = 1.6; R.add(m); })
      .catch(() => { if (!ctx.dead) { const m = new T.Mesh(vtube(T, IVCP.slice(0, 7), 40, rs, () => 0.009), vM); m.renderOrder = 1.6; R.add(m); } });
    // пътища на кръвта (същите опорни точки като съдовете)
    const ap = [], vp = [], cp = [];
    [-1, 1].forEach(s => { ap.push(mkPath(T, AO.concat(legA(s).slice(1)), 140), mkPath(T, AO.slice(0, s < 0 ? 3 : 5).concat(armA(s)), 90), mkPath(T, AO.slice(0, s < 0 ? 3 : 4).concat(carA(s)), 50));
      vp.push(mkPath(T, legV(s).concat(IVCP.slice(1)), 140), mkPath(T, armV(s).concat(SVCP.slice(1)), 90), mkPath(T, carV(s).concat(SVCP.slice(1)), 50)); });
    tufts.forEach(p => cp.push(mkPath(T, p, 16)));
    ctx.bS = { art: stream(ctx.bp.art, ap, ctx.bp.art.max, { size: 0.0042, jit: 0.0012, seed: 3 }), vein: stream(ctx.bp.vein, vp, ctx.bp.vein.max, { size: 0.0042, jit: 0.0015, seed: 4 }),
      cap: stream(ctx.bp.cap, cp, ctx.bp.cap.max, { size: 0.0024, jit: 0.0004, seed: 5, fade: 0.08 }) };
    const V = (x, y, z) => new T.Vector3(x, y, z);
    ctx.bA = { heart: V(HEART[0] + 0.05, HEART[1] + 0.035, HEART[2] + 0.04), aorta: V(0.01, 0.34, 0.014), arl: V(0.25, 0.2, 0.255), cap: V(-0.236, -0.44, 0.356), veins: V(-0.21, 0.0, 0.328), guy: V(0, 0, 0) };
    ld(ctx, T, "m/patient.txt").then(geo => { if (geo) onBody(ctx, T, geo); }).catch(e => { if (!ctx.dead) console.warn("hemo-3d: body", e && e.message); });
  }
  function onBody(ctx, T, g) {
    if (ctx.dead) return; const R = ctx.bR, real = ctx.real;
    g.computeVertexNormals(); const P = g.attributes.position.array, n = P.length / 3;
    // кожа: полупрозрачна по Френел (съдовете и кръвта се виждат), без неонов контур
    const U = ctx.skinU = { uOp: { value: real ? 0.2 : 0.26 } };
    const pre = new T.Mesh(g, new T.MeshBasicMaterial({ colorWrite: false, depthWrite: true, transparent: true, polygonOffset: true, polygonOffsetFactor: 1, polygonOffsetUnits: 2 })); pre.renderOrder = 2.5; R.add(pre);
    const sm = real ? new T.MeshPhysicalMaterial({ vertexColors: true, roughness: 0.56, clearcoat: ctx.low ? 0 : 0.14, clearcoatRoughness: 0.5, envMapIntensity: 0.5, transparent: true, depthWrite: true })
      : new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.8, envMapIntensity: 0.2, transparent: true, depthWrite: true });
    obc(sm, "hemoSkin", sh => { Object.assign(sh.uniforms, U);
      sh.fragmentShader = sh.fragmentShader.replace("#include <common>", "#include <common>\nuniform float uOp;")
        .replace("#include <dithering_fragment>", `#include <dithering_fragment>\n{float fr=${FRES};gl_FragColor.a=mix(uOp,0.94,fr);}`); });
    sm.depthFunc = T.LessEqualDepth; const skin = new T.Mesh(g, sm); skin.renderOrder = 3; R.add(skin);
    // стол: моделът е в седнала поза
    {
      let yb = 9, yf = 9, zb = 9, zk = -9;
      for (let i = 0; i < n; i++) { const x = P[3 * i], y = P[3 * i + 1], z = P[3 * i + 2];
        if (y < yf) yf = y;
        if (Math.abs(x) < 0.2 && z > -0.16 && z < 0.14 && y < 0.15 && y < yb) yb = y;
        if (Math.abs(x) < 0.12 && y > 0.2 && y < 0.45 && z < zb) zb = z;
        if (Math.abs(x) < 0.25 && y > -0.05 && y < 0.25 && z > zk) zk = z; }
      const z0 = zb - 0.02, z1 = Math.min(zk - 0.05, z0 + 0.48), wS = 0.48, tS = 0.045, yS = yb - 0.004;
      const ex = { depth: tS, bevelEnabled: true, bevelThickness: 0.012, bevelSize: 0.012, bevelSegments: 3, curveSegments: 6 };
      const cm = physMat(T, 0x3d4248, { roughness: 0.78 }, real), lm = physMat(T, 0x9aa1a8, { roughness: 0.32, metalness: 0.85 }, real), ch = new T.Group();
      const seat = new T.Mesh(new T.ExtrudeGeometry(rrShape(T, wS, z1 - z0, 0.05), ex), cm); seat.rotation.x = Math.PI / 2; seat.position.set(0, yS, (z0 + z1) / 2); ch.add(seat);
      const bH = 0.42, back = new T.Mesh(new T.ExtrudeGeometry(rrShape(T, wS * 0.92, bH, 0.05), Object.assign({}, ex, { depth: 0.035 })), cm); back.position.set(0, yS + 0.06 + bH / 2, z0 - 0.07); back.rotation.x = -0.12; ch.add(back);
      const lg = new T.CylinderGeometry(0.013, 0.011, 1, 12), hL = yS - tS - yf;
      [[-1, z0 + 0.04], [1, z0 + 0.04], [-1, z1 - 0.04], [1, z1 - 0.04]].forEach(([sx, z]) => { const l = new T.Mesh(lg, lm); l.scale.y = hL; l.position.set(sx * (wS / 2 - 0.04), yf + hL / 2, z); ch.add(l); });
      [-1, 1].forEach(sx => { const p = new T.Mesh(lg, lm); p.scale.y = 0.5; p.position.set(sx * (wS / 2 - 0.06), yS + 0.18, z0 - 0.055); ch.add(p); });
      ch.traverse(o => { if (o.isMesh) o.renderOrder = 1; }); R.add(ch);
    }
    ctx.bodyReady = true; if (ctx.msg) { ctx.msg.remove(); ctx.msg = null; }
  }
  function updBody(ctx, S, dt, t) {
    const b = ctx.beat, co = clamp(S.CO / 5, 0.15, 3), vr = clamp(S.VR / 5, 0.15, 3), k = ctx.low ? 0.55 : 1;
    ctx.bU.a.uDil.value = 0.0005 * b * clamp(S.MAP / 93, 0.4, 1.6);
    ctx.bU.v.uDil.value = 0.0055 * (Math.sqrt(clamp(S.Vven, 0.5, 6) / 3.2) - 1) * 2.2;
    runS(ctx.bS.art, ctx.bp.art.max * clamp(0.62 * co, 0.15, 1), 0.06 * Math.sqrt(co) * (0.45 + 1.1 * b), dt, t);
    runS(ctx.bS.vein, ctx.bp.vein.max * clamp(0.6 * vr * Math.sqrt(clamp(S.Vven / 3.2, 0.4, 2)), 0.15, 1), 0.04 * Math.sqrt(vr), dt, t);
    runS(ctx.bS.cap, ctx.bp.cap.max * clamp(0.65 * co, 0.15, 1), 0.012 * Math.sqrt(co), dt, t);
    endP(ctx.bp.art); endP(ctx.bp.vein); endP(ctx.bp.cap); void k;
  }

  // =====================================================================================
  // НИВО 2: АОРТА В НАДЛЪЖЕН РАЗРЕЗ (1 ед. = 5,6 mm; лумен R = 1,6 = 9 mm; предната половина е махната)
  // =====================================================================================
  const AOR = 1.6, AOX = 6.4, XP = -1.6, NPF = 15;
  function arrowGeo(T, r, seg) { const s = new T.CylinderGeometry(r, r, 1, seg); s.rotateZ(-Math.PI / 2); s.translate(0.5, 0, 0); return s; }
  function coneGeo(T, seg) { const c = new T.ConeGeometry(1, 1, seg); c.rotateZ(-Math.PI / 2); c.translate(0.5, 0, 0); return c; }
  function buildAorta(ctx, T, G) {
    const g = lvl(ctx, G, "aorta", 1), real = ctx.real, lo = ctx.low, k = lo ? 0.55 : 1;
    const L1 = 0.12, L2 = 0.8, U = ctx.aoU = { uRad: { value: new T.Vector4(AOR, AOR + 0.07, AOR + 0.46, AOR + 0.64) } };
    const w = new T.Mesh(wallGeo(T, -AOX, AOX, Math.PI, TAU, lo ? 40 : 70, lo ? 28 : 44, layStops(L1, L2)), wallMat(T, real, U, { kind: "el", L1, L2, cols: [COL.intA, COL.medA, COL.advA, COL.elA] }));
    w.renderOrder = 1; g.add(w);
    // профил на скоростта: стрелки (инстанции) + полупрозрачна „платно“ между основата и параболата
    const pm = physMat(T, COL.prof, { roughness: 0.4, emissive: lin(T, COL.prof), emissiveIntensity: 0.25, clearcoat: real ? 0.4 : 0 }, real);
    ctx.pfS = pool(T, g, arrowGeo(T, 1, 10), pm, NPF, 4); ctx.pfH = pool(T, g, coneGeo(T, 14), pm, NPF, 4);
    const NS = 41, sp = new Float32Array(NS * 2 * 3), si = []; for (let j = 0; j < NS - 1; j++) { const a = 2 * j; si.push(a, a + 2, a + 1, a + 1, a + 2, a + 3); }
    const sg = new T.BufferGeometry(); sg.setAttribute("position", new T.BufferAttribute(sp, 3).setUsage(T.DynamicDrawUsage)); sg.setIndex(si);
    const sheet = new T.Mesh(sg, new T.MeshBasicMaterial({ color: lin(T, COL.prof), transparent: true, opacity: 0.16, side: T.DoubleSide, depthWrite: false })); sheet.frustumCulled = false; sheet.renderOrder = 3; g.add(sheet);
    const lg = new T.BufferGeometry(), lp = new Float32Array(NS * 3); lg.setAttribute("position", new T.BufferAttribute(lp, 3).setUsage(T.DynamicDrawUsage));
    const line = new T.Line(lg, new T.LineBasicMaterial({ color: lin(T, COL.prof), transparent: true, opacity: 0.9 })); line.frustumCulled = false; line.renderOrder = 4; g.add(line);
    // основа на профила (тънка линия през лумена)
    const base = new T.Mesh(new T.CylinderGeometry(0.018, 0.018, 2 * AOR, 8), pm); base.position.set(XP, 0, 0.02); base.renderOrder = 4; g.add(base);
    ctx.pf = { sg, sp, lg, lp, NS };
    // еритроцити: брой ∝ Hct; радиална позиция ρ, ъгъл θ (задната половина и средната равнина)
    const NR = Math.round(300 * k), Rn = RNG(17), rg = rbcGeo(T); ctx.rbcShared.add(rg);
    ctx.aoP = pool(T, g, rg, physMat(T, COL.rbcA, { roughness: 0.45 }, real), NR, 2); ctx.rbcPools.push(ctx.aoP);
    const A = ctx.aoR = new Float32Array(NR * 6);
    for (let i = 0; i < NR; i++) { A[6 * i] = Rn(); A[6 * i + 1] = Math.sqrt(Rn()) * 0.9; A[6 * i + 2] = Math.PI * (0.92 + 1.16 * Rn()); A[6 * i + 3] = Rn() * TAU; A[6 * i + 4] = Rn() * TAU; A[6 * i + 5] = Rn(); }
    // вихри (при turb > 0): продълговати полупрозрачни „нишки“, които кръжат около вихрови центрове близо до стената
    const em = new T.MeshStandardMaterial({ color: lin(T, COL.eddy), roughness: 0.55, transparent: true, opacity: 0.5, emissive: lin(T, COL.eddy), emissiveIntensity: 0.12, depthWrite: false });
    ctx.edP = pool(T, g, lumpy(T, 1, 2.8, 0.3, 0.3, 3, 0.04, 10), em, Math.round(160 * k), 3);
    const NE = ctx.edP.max, E = ctx.edA = new Float32Array(NE * 5); for (let i = 0; i < NE; i++) { E[5 * i] = Rn(); E[5 * i + 1] = Rn() < 0.5 ? -1 : 1; E[5 * i + 2] = 0.22 + 0.22 * Rn(); E[5 * i + 3] = Rn() * TAU; E[5 * i + 4] = Rn(); }
    ctx.aoAcc = 0; ctx.edAcc = 0;
    const sc = scaleBar(T, 1.786, "1 cm", 0.5); if (sc) { sc.position.set(3.3, -AOR - 1.25, 0.6); g.add(sc); }
    const V = (x, y, z) => new T.Vector3(x, y, z);
    ctx.aA = { wall: V(-4.6, -AOR - 0.38, 0), prof: V(XP + 1.8, AOR * 0.62, 0.05), rbc: V(3.6, -0.75, -0.6), eddy: V(4.2, AOR * 0.7, -0.3) };
  }
  // профил на скоростта (v/v̄): ламинарен 2(1−ρ²) → турбулентен (1−ρ)^(1/7)·1,224 при turb
  function prof(r, tb) { const a = Math.abs(r); return (1 - tb) * 2 * (1 - a * a) + tb * 1.224 * Math.pow(Math.max(0, 1 - a), 1 / 7); }
  function updAorta(ctx, S, dt, t) {
    const R = AOR, vA = clamp(S.vAo, 0, 160), tb = clamp(S.turb, 0, 1);
    const kL = 3.1 / 66 / Math.max(1, Math.sqrt(2 * vA / 66)), q = _q[2], v = _v[2], sv = _v[3];
    for (let j = 0; j < NPF; j++) { const y = -1 + 2 * (j + 0.5) / NPF, Lr = prof(y, tb) * vA * kL, hl = Math.min(0.32, Lr * 0.5);
      v.set(XP, y * R, 0.03); if (Lr - hl > 0.01) { sv.set(Lr - hl, 0.035, 0.035); putS(ctx.pfS, v, sv, null); }
      if (Lr > 0.02) { v.x = XP + Math.max(0, Lr - hl); sv.set(hl, 0.1 * Math.min(1, Lr / 0.3), 0.1 * Math.min(1, Lr / 0.3)); putS(ctx.pfH, v, sv, null); } }
    endP(ctx.pfS); endP(ctx.pfH);
    const pf = ctx.pf, sp = pf.sp, lp = pf.lp;
    for (let j = 0; j < pf.NS; j++) { const y = -1 + 2 * j / (pf.NS - 1), Lr = prof(y, tb) * vA * kL; sp[6 * j] = XP; sp[6 * j + 1] = y * R; sp[6 * j + 2] = 0.02; sp[6 * j + 3] = XP + Lr; sp[6 * j + 4] = y * R; sp[6 * j + 5] = 0.02; lp[3 * j] = XP + Lr; lp[3 * j + 1] = y * R; lp[3 * j + 2] = 0.03; }
    pf.sg.attributes.position.needsUpdate = true; pf.lg.attributes.position.needsUpdate = true;
    // еритроцити: скорост по профила; въртене ∝ срязване (по-бързо до стената); при turb — радиално разбъркване
    const N = Math.round(ctx.aoP.max * clamp(S.Hct / 62, 0.2, 1)), A = ctx.aoR, vis = 1.15 * vA / 33, e = _v.e;
    ctx.aoAcc += dt;
    for (let i = 0; i < N; i++) { const rho = A[6 * i + 1], th = A[6 * i + 2], w = prof(rho, tb) * vis, sh = 4 * rho * vis * (1 - tb) + 2.5 * tb * vis;
      A[6 * i] = fr(A[6 * i] + dt * w / (2 * AOX)); A[6 * i + 3] += dt * sh * 0.9;
      let r = rho * (R - 0.25), y = r * Math.cos(th), z = r * Math.sin(th);
      if (tb > 0) { const ph = A[6 * i + 4] + t * (2.2 + 2 * A[6 * i + 5]); y += tb * 0.28 * R * Math.sin(ph) * (0.4 + rho); z += tb * 0.2 * R * Math.cos(ph * 1.3) * (0.4 + rho); }
      const x = -AOX + 0.3 + (2 * AOX - 0.6) * A[6 * i];
      v.set(x, clamp(y, -R + 0.22, R - 0.22), Math.min(z, 0.45 * R)); e.set(A[6 * i + 4], 0.3 * A[6 * i + 5], A[6 * i + 3]); q.setFromEuler(e);
      put(ctx.aoP, v, 0.2, q); }
    endP(ctx.aoP);
    // вихри
    const NE = Math.round(ctx.edP.max * sstep(0.02, 0.6, tb)), E = ctx.edA; ctx.edAcc += dt * vis;
    for (let i = 0; i < NE; i++) { const cx = -AOX + 0.6 + (2 * AOX - 1.2) * fr(E[5 * i] + ctx.edAcc * 0.08), sgn = E[5 * i + 1], cy = sgn * 0.62 * R, rr = E[5 * i + 2] * R, ph = E[5 * i + 3] + t * (2.5 + 3 * tb) * sgn;
      v.set(cx + rr * Math.cos(ph), cy + rr * Math.sin(ph) * 0.8, -0.35 * R * E[5 * i + 4]); e.set(0, 0, ph + Math.PI / 2); q.setFromEuler(e); put(ctx.edP, v, 0.09 + 0.05 * E[5 * i + 4], q); }
    endP(ctx.edP);
  }

  // =====================================================================================
  // НИВО 3: АРТЕРИОЛА (1 ед. = 5 µm; R = 2 = 10 µm × ra/100; площта на медията е постоянна → стената се удебелява при свиване)
  // =====================================================================================
  const ARL = { R0: 2.0, E: 0.16, AM: 5.6, AD: 0.2, X: 6.0, GX: 8.8, GY: -3.5, GH: 7.2 };
  function buildArl(ctx, T, G) {
    const g = lvl(ctx, G, "arl", 1), real = ctx.real, lo = ctx.low, k = lo ? 0.55 : 1;
    const L1 = 0.12, L2 = 0.9, U = ctx.alU = { uRad: { value: new T.Vector4(2, 2.16, 3.2, 3.4) }, uPA: { value: 88 }, uPB: { value: 31 }, uX: { value: new T.Vector2(-ARL.X, ARL.X) }, uPt: { value: 1 }, uGl: { value: 0 } };
    const w = new T.Mesh(wallGeo(T, -ARL.X, ARL.X, Math.PI, TAU, lo ? 48 : 80, lo ? 28 : 44, layStops(L1, L2)), wallMat(T, real, U, { kind: "smc", L1, L2, pt: true, hc: 0.95, nc: 9, nlay: 3, cols: [COL.endo, COL.smcB, COL.advA] }));
    w.renderOrder = 1; g.add(w);
    // стълбче на потока ∝ Farl (норма = 1): стъклена тръбичка + синя течност + отметка на нормата
    const gG = new T.Group(); g.add(gG); ctx.alG = gG;
    if (narrow()) { gG.position.set(-4.4, -6.1, 0); gG.rotation.z = -Math.PI / 2; } else gG.position.set(ARL.GX, ARL.GY, 0);
    const gl = new T.Mesh(new T.CylinderGeometry(0.05, 0.05, ARL.GH, 8), new T.MeshBasicMaterial({ color: lin(T, COL.prof), transparent: true, opacity: 0.3, depthWrite: false })); gl.position.set(0, ARL.GH / 2, 0); gl.renderOrder = 5; gG.add(gl);
    const bm = physMat(T, COL.prof, { roughness: 0.3, emissive: lin(T, COL.prof), emissiveIntensity: 0.2, clearcoat: real ? 0.6 : 0, transparent: true, opacity: 0.88 }, real);
    const fill = new T.Mesh(new T.CylinderGeometry(0.34, 0.34, 1, 28).translate(0, 0.5, 0), bm); fill.renderOrder = 4; gG.add(fill); ctx.alFill = fill;
    const cap = new T.Mesh(new T.CylinderGeometry(0.5, 0.5, 0.12, 28), physMat(T, 0x495057, { roughness: 0.4, metalness: 0.6 }, real)); cap.position.set(0, -0.06, 0); gG.add(cap);
    const tick = new T.Mesh(new T.CylinderGeometry(0.5, 0.5, 0.05, 28, 1, true), new T.MeshBasicMaterial({ color: lin(T, COL.norm), transparent: true, opacity: 0.9, side: T.DoubleSide, depthWrite: false })); tick.position.set(0, 1.2, 0); tick.renderOrder = 6; gG.add(tick);
    // нормален радиус (ra = 100 %): пунктир по срезовете — показва колко се е свил/разширил луменът
    { const ds = []; for (let j = 0; j < 22; j++) [-1, 1].forEach(sy => { const c = new T.CylinderGeometry(0.035, 0.035, 0.3, 6); c.rotateZ(Math.PI / 2); c.translate(-ARL.X + 0.3 + j * (2 * ARL.X - 0.6) / 21, sy * ARL.R0, 0.06); ds.push(c); });
      const dm = new T.Mesh(merge(T, ds), new T.MeshBasicMaterial({ color: lin(T, COL.norm), transparent: true, opacity: 0.85, depthWrite: false })); dm.renderOrder = 6; g.add(dm); }
    // еритроцити (7,5 µm = 1,5 ед.)
    const NR = Math.round(90 * k), Rn = RNG(23), rg = rbcGeo(T); ctx.rbcShared.add(rg);
    ctx.alP = pool(T, g, rg, physMat(T, COL.rbcA, { roughness: 0.45 }, real), NR, 2); ctx.rbcPools.push(ctx.alP);
    const A = ctx.alR = new Float32Array(NR * 5);
    for (let i = 0; i < NR; i++) { A[5 * i] = Rn(); A[5 * i + 1] = Math.sqrt(Rn()); A[5 * i + 2] = Math.PI * (0.9 + 1.2 * Rn()); A[5 * i + 3] = Rn() * TAU; A[5 * i + 4] = Rn(); }
    const sc = scaleBar(T, 2, "10 µm", 0.55); if (sc) { if (narrow()) sc.position.set(2.6, -7.8, 0.5); else sc.position.set(-4.2, -4.8, 0.8); g.add(sc); }
    ctx.alR0 = 2; ctx.alA = { smc: new T.Vector3(), endo: new T.Vector3(), rbc: new T.Vector3(1.8, -0.4, -0.6), r4: new T.Vector3(ARL.GX, 0, 0) };
  }
  function updArl(ctx, S, dt, t) {
    const R = ARL.R0 * clamp(S.ra / 100, 0.4, 1.6), re = R + ARL.E, rm = Math.sqrt(re * re + ARL.AM), U = ctx.alU;
    U.uRad.value.set(R, re, rm, rm + ARL.AD); U.uPA.value = S.Parl; U.uPB.value = Math.min(S.PcA, 60); U.uGl.value = 0.25 + 0.9 * clamp((S.sym - 50) / 150, 0, 1) * (0.85 + 0.15 * Math.sin(t * 5));
    ctx.alFill.scale.y = Math.max(0.02, clamp(S.Farl, 0, 5.6) * 1.2);
    ctx.alA.smc.set(-3.4, (re + rm) / 2, 0.02); ctx.alA.endo.set(-ARL.X + 0.8, R + 0.06, 0.02); ctx.alA.r4.set(0, Math.max(0.3, ctx.alFill.scale.y) + 0.55, 0);
    // брой ∝ Hct · сечение; скорост ∝ vArl (визуално сгъстена)
    const N = Math.round(ctx.alP.max * clamp(S.Hct / 62, 0.2, 1) * clamp(Math.pow(R / ARL.R0, 2), 0.2, 1.6) / 1.6), A = ctx.alR, vis = 1.5 * Math.pow(clamp(S.vArl / 20.8, 0.05, 8), 0.6), q = _q[2], v = _v[2], e = _v.e;
    const rl = Math.max(0, R - 0.62);
    for (let i = 0; i < N; i++) { const rho = A[5 * i + 1], w = vis * 1.5 * (1 - 0.66 * rho * rho);
      A[5 * i] = fr(A[5 * i] + dt * w / (2 * ARL.X)); A[5 * i + 3] += dt * 1.4 * rho * vis;
      const r = rho * rl, th = A[5 * i + 2]; v.set(-ARL.X + 0.4 + (2 * ARL.X - 0.8) * A[5 * i], r * Math.cos(th), Math.min(r * Math.sin(th), 0.3 * R));
      e.set(A[5 * i + 4] * 3, 0.4, A[5 * i + 3]); q.setFromEuler(e); put(ctx.alP, v, 0.72, q); }
    endP(ctx.alP);
  }

  // =====================================================================================
  // НИВО 4: КАПИЛЯРНО ЛЕГЛО (1 ед. = 10 µm): артериола (отляво, ⌀ 18 µm) → успоредни капиляри (⌀ 6 µm) → венула (вдясно, ⌀ 26 µm)
  // =====================================================================================
  const CAP = { XA: -9.4, XV: 9.4, RA: 0.9, RV: 1.3, RC: 0.3, Y: 6.4 };
  function buildCap(ctx, T, G) {
    const g = lvl(ctx, G, "cap", 1), real = ctx.real, lo = ctx.low, k = lo ? 0.6 : 1, Rn = RNG(41), V = (x, y, z) => new T.Vector3(x, y, z);
    const NC = lo ? 9 : 14, caps = [];
    for (let c = 0; c < NC; c++) { const y0 = -CAP.Y + 2 * CAP.Y * (c + 0.5) / NC + 0.3 * (Rn() - 0.5), z0 = 1.6 * (Rn() - 0.5), y1 = y0 + 0.6 * (Rn() - 0.5), z1 = 1.6 * (Rn() - 0.5), pts = [];
      for (let j = 0; j <= 6; j++) { const u = j / 6, x = CAP.XA + (CAP.XV - CAP.XA) * u, ya = y0 + (y1 - y0) * u, za = z0 + (z1 - z0) * u, wv = Math.sin(Math.PI * u);
        pts.push(V(j === 0 ? CAP.XA + 0.4 : j === 6 ? CAP.XV - 0.6 : x, ya + wv * 0.55 * Math.sin(c * 2.1 + j * 1.7), za + wv * 0.7 * Math.cos(c * 1.3 + j * 2.3))); }
      caps.push(pts); }
    // несколько анастомози между съседни капиляри (мрежа, не „гребен“)
    const ana = []; for (let c = 0; c < NC - 1; c += 3) { const a = caps[c][3], b = caps[c + 1][4]; ana.push([a.clone(), a.clone().lerp(b, 0.5).add(V(0, 0, 0.4)), b.clone()]); }
    const tubes = caps.map(p => tubeA(T, p, lo ? 48 : 72, lo ? 10 : 14, () => CAP.RC)); ctx.capT = tubes;
    const U = ctx.cpU = { uPA: { value: 31 }, uPB: { value: 9 }, uPt: { value: 1 } };
    const cc = { na: 2, lc: 2.4, circ: TAU * CAP.RC, nl: 0.55, nw: 0.3, nb: 0.07, a0: 0.48, col: 0xb0604a };
    const allC = tubes.map(t => t.g).concat(ana.map(p => tubeA(T, p, 12, lo ? 10 : 14, () => CAP.RC * 0.9).g));
    const cm = new T.Mesh(mergeA(T, allC, ["al", "an", "ux"]), endoMat(T, real, U, cc)); cm.renderOrder = 3; g.add(cm);
    // артериола и венула (ендотел) + гладък мускул около артериолата
    const at = tubeA(T, [V(CAP.XA, CAP.Y + 2.2, 0.3), V(CAP.XA - 0.15, CAP.Y * 0.4, 0), V(CAP.XA + 0.1, -CAP.Y * 0.4, -0.1), V(CAP.XA, -CAP.Y - 2.2, 0.2)], lo ? 40 : 60, lo ? 18 : 26, () => CAP.RA);
    const vt = tubeA(T, [V(CAP.XV, -CAP.Y - 2.2, 0.2), V(CAP.XV + 0.15, -CAP.Y * 0.4, 0), V(CAP.XV - 0.1, CAP.Y * 0.4, 0.1), V(CAP.XV, CAP.Y + 2.2, 0.3)], lo ? 40 : 60, lo ? 20 : 30, () => CAP.RV);
    ctx.caU = { uPA: { value: 31 }, uPB: { value: 31 }, uPt: { value: 1 } }; ctx.cvU = { uPA: { value: 9 }, uPB: { value: 9 }, uPt: { value: 1 } };
    const am = new T.Mesh(at.g, endoMat(T, real, ctx.caU, { na: 4, lc: 2.4, circ: TAU * CAP.RA, nl: 0.5, nw: 0.28, nb: 0.06, a0: 0.42, col: 0xb0604a })); am.renderOrder = 3; g.add(am);
    const vm = new T.Mesh(vt.g, endoMat(T, real, ctx.cvU, { na: 5, lc: 2.6, circ: TAU * CAP.RV, nl: 0.55, nw: 0.3, nb: 0.06, a0: 0.4, col: 0xaa5f54 })); vm.renderOrder = 3; g.add(vm);
    const st = tubeA(T, [V(CAP.XA, CAP.Y + 2.2, 0.3), V(CAP.XA - 0.15, CAP.Y * 0.4, 0), V(CAP.XA + 0.1, -CAP.Y * 0.4, -0.1), V(CAP.XA, -CAP.Y - 2.2, 0.2)], lo ? 40 : 60, lo ? 20 : 28, () => CAP.RA + 0.13);
    ctx.csU = { uGl: { value: 0 } };
    const sm = new T.Mesh(st.g, smcMat(T, real, ctx.csU, { circ: TAU * (CAP.RA + 0.13), hc: 0.5, nc: 4 })); sm.renderOrder = 3.5; g.add(sm);
    // еритроцити: один по один в капилярите; по-бързо в артериолата и венулата
    const KC = 9, NA = Math.round(40 * k), NV = Math.round(52 * k), rg = rbcGeo(T); ctx.rbcShared.add(rg);
    ctx.cpP = pool(T, g, rg, physMat(T, 0xa81f26, { roughness: 0.42, clearcoat: real ? 0.6 : 0, clearcoatRoughness: 0.26 }, real), NC * KC + NA + NV, 2); ctx.rbcPools.push(ctx.cpP);
    ctx.capPa = tubes.map(t => mkPath(T, t.cur.getSpacedPoints(90), 0)); ctx.artPa = mkPath(T, at.cur.getSpacedPoints(60), 0); ctx.venPa = mkPath(T, vt.cur.getSpacedPoints(60), 0);
    ctx.cpC = new Float32Array(NC * KC); for (let i = 0; i < ctx.cpC.length; i++) ctx.cpC[i] = ((i % KC) + 0.35 * Rn()) / KC;
    ctx.cpS = new Float32Array(NC); for (let c = 0; c < NC; c++) ctx.cpS[c] = 0.8 + 0.4 * Rn();
    ctx.cpA = new Float32Array(NA * 4); ctx.cpV = new Float32Array(NV * 4);
    for (let i = 0; i < NA; i++) { ctx.cpA[4 * i] = Rn(); ctx.cpA[4 * i + 1] = Math.sqrt(Rn()) * 0.42; ctx.cpA[4 * i + 2] = Rn() * TAU; ctx.cpA[4 * i + 3] = Rn() * TAU; }
    for (let i = 0; i < NV; i++) { ctx.cpV[4 * i] = Rn(); ctx.cpV[4 * i + 1] = Math.sqrt(Rn()) * 0.68; ctx.cpV[4 * i + 2] = Rn() * TAU; ctx.cpV[4 * i + 3] = Rn() * TAU; }
    ctx.NC = NC; ctx.KC = KC;
    const sc = scaleBar(T, 5, "50 µm", 0.55); if (sc) { sc.position.set(4.2, -CAP.Y - 2.6, 1.2); g.add(sc); }
    const mid = tubes[Math.floor(NC / 2)];
    ctx.cA = { arl: V(CAP.XA - 0.2, CAP.Y * 0.55, 1.2), vnl: V(CAP.XV + 0.3, -CAP.Y * 0.55, 1.6), cap: mid.cur.getPointAt(0.32).add(V(0, 0.45, 0)), rbc: new T.Vector3() };
  }
  function feed(P, Arr, n, pa, sp, dt, t) { // еритроцити в захранващата артериола / отвеждащата венула
    const v = _v[2], q = _q[2], e = _v.e;
    for (let i = 0; i < n; i++) { Arr[4 * i] = fr(Arr[4 * i] + dt * sp * (1.2 - Arr[4 * i + 1]) / pa.L); pathAt(pa, Arr[4 * i], v);
      const r = Arr[4 * i + 1], a = Arr[4 * i + 2]; v.x += r * Math.cos(a); v.z += r * Math.sin(a); e.set(Arr[4 * i + 3] + t * 0.8, a, 0.4); q.setFromEuler(e); put(P, v, 0.37, q); }
  }
  function updCap(ctx, S, dt, t) {
    const pcOK = S.PcA <= 45;   // сумарният модел дава нефизиологично Pc при силна вазодилатация (усилие) → не се показва като налягане
    ctx.cpU.uPA.value = Math.min(S.PcA, 45); ctx.cpU.uPB.value = S.PcV; ctx.cpU.uPt.value = pcOK ? 1 : 0.35;
    ctx.caU.uPA.value = ctx.caU.uPB.value = Math.min(S.Parl, 60); ctx.cvU.uPA.value = ctx.cvU.uPB.value = S.PcV;
    ctx.csU.uGl.value = 0.2 + 0.8 * clamp((S.sym - 50) / 150, 0, 1);
    const P = ctx.cpP, v = _v[2], w2 = _v[4], tg = _v[5], q = _q[2], e = _v.e, sv = _v[6];
    const vis = 0.5 * clamp(S.vCap / 0.33, 0.1, 4), KC = ctx.KC, nK = Math.max(2, Math.round(KC * clamp(S.Hct / 50, 0.3, 1.2)));
    for (let c = 0; c < ctx.NC; c++) { const pa = ctx.capPa[c], du = dt * vis * ctx.cpS[c] / pa.L;
      for (let j = 0; j < KC; j++) { const id = c * KC + j; ctx.cpC[id] = fr(ctx.cpC[id] + du); if (j >= nK) continue;
        const u = ctx.cpC[id]; pathAt(pa, u, v); pathAt(pa, Math.min(1, u + 0.01), w2); tg.subVectors(w2, v); if (tg.lengthSq() < 1e-8) tg.set(1, 0, 0); tg.normalize();
        q.setFromUnitVectors(_v.y, tg); sv.set(CAP.RC * 0.96, 0.92, CAP.RC * 0.96); putS(P, v, sv, q); } }
    const vA = 2.2 * Math.pow(clamp(S.CO / 5, 0.2, 3), 0.6), vV = 0.9 * Math.pow(clamp(S.VR / 5, 0.2, 3), 0.6), nA = Math.round(ctx.cpA.length / 4 * clamp(S.Hct / 55, 0.25, 1)), nV = Math.round(ctx.cpV.length / 4 * clamp(S.Hct / 55, 0.25, 1));
    feed(P, ctx.cpA, nA, ctx.artPa, vA, dt, t); feed(P, ctx.cpV, nV, ctx.venPa, vV, dt, t);
    endP(P);
  }

  // =====================================================================================
  // НИВО 5: ВЕНА (1 ед. = 1 mm; ⌀ ≈5 mm): тънка стена, клапи, снопчета гладък мускул; лумен ∝ √(Vven/3,2), сплескан при малък обем
  // =====================================================================================
  const VN = { R: 2.5, X: 7, VX: [-2.6, 3.8] };
  function cuspGeo(T, x0, ac, R, open) { // платно на клапа: s — по обиколката (−1..1), t — от прикрепването до свободния ръб
    const ns = 18, nt = 10, P = [];
    for (let i = 0; i <= nt; i++) for (let j = 0; j <= ns; j++) { const s = -1 + 2 * j / ns, t = i / nt, a = ac + s * Math.PI / 2 * 0.97, att = x0 - 2.0 * (1 - s * s), xe = x0 + 0.25;
      const x = att + (xe - att) * t, rEdge = R * (0.06 + 0.66 * open), rf = R * 0.97 + (rEdge - R * 0.97) * (1 - s * s), r = R * 0.97 + (rf - R * 0.97) * Math.pow(t, 0.8) - 0.25 * (1 - open) * Math.sin(Math.PI * t) * (1 - s * s);
      P.push(x, r * Math.cos(a), r * Math.sin(a)); }
    const I = []; for (let i = 0; i < nt; i++) for (let j = 0; j < ns; j++) { const a = i * (ns + 1) + j, b = a + ns + 1; I.push(a, b, a + 1, a + 1, b, b + 1); }
    const g = new T.BufferGeometry(); g.setAttribute("position", new T.Float32BufferAttribute(P, 3)); g.setIndex(I); g.computeVertexNormals(); return g;
  }
  function buildVein(ctx, T, G) {
    const g = lvl(ctx, G, "vein", 1), real = ctx.real, lo = ctx.low, k = lo ? 0.55 : 1;
    const S = new T.Group(); g.add(S); ctx.vnG = S;   // мащабът y/z на групата = пълнене/сплескване
    const L1 = 0.12, L2 = 0.6, U = ctx.vnU = { uRad: { value: new T.Vector4(VN.R, VN.R + 0.05, VN.R + 0.3, VN.R + 0.46) }, uGl: { value: 0 } };
    const w = new T.Mesh(wallGeo(T, -VN.X, VN.X, Math.PI, TAU, lo ? 44 : 70, lo ? 28 : 44, layStops(L1, L2)), wallMat(T, real, U, { kind: "vn", L1, L2, cols: [0xc98a86, COL.smcB, 0x84524f] }));
    w.renderOrder = 1; S.add(w);
    // клапи: задното платно на всяка двойка (предното е махнато заедно с предната стена); morph: отворено → затворено
    const vm = physMat(T, COL.valveB, { roughness: 0.35, clearcoat: real ? 0.7 : 0, clearcoatRoughness: 0.2, transparent: true, opacity: 0.72, side: T.DoubleSide, depthWrite: false, envMapIntensity: 0.9 }, real); vm.morphTargets = true; vm.morphNormals = true;
    ctx.valves = []; ctx.vnTrash = [];
    VN.VX.forEach(x0 => { const go = cuspGeo(T, x0, -Math.PI / 2, VN.R, 1), gc = cuspGeo(T, x0, -Math.PI / 2, VN.R, 0);
      go.morphAttributes.position = [gc.attributes.position]; go.morphAttributes.normal = [gc.attributes.normal];
      const me = new T.Mesh(go, vm); me.renderOrder = 2.6; me.morphTargetInfluences = [0]; S.add(me); ctx.valves.push(me); ctx.vnTrash.push(gc); });
    // венозна кръв: тъмни еритроцити, бавно
    const NR = Math.round(260 * k), Rn = RNG(57), rg = rbcGeo(T); ctx.rbcShared.add(rg);
    ctx.vnP = pool(T, S, rg, physMat(T, COL.rbcV, { roughness: 0.5 }, real), NR, 2); ctx.rbcPools.push(ctx.vnP);
    const A = ctx.vnR = new Float32Array(NR * 5); for (let i = 0; i < NR; i++) { A[5 * i] = Rn(); A[5 * i + 1] = Math.sqrt(Rn()) * 0.88; A[5 * i + 2] = Math.PI * (0.9 + 1.2 * Rn()); A[5 * i + 3] = Rn() * TAU; A[5 * i + 4] = Rn(); }
    const sc = scaleBar(T, 2, "2 mm", 0.5); if (sc) { sc.position.set(3.2, -VN.R - 1.5, 0.6); g.add(sc); }
    const V = (x, y, z) => new T.Vector3(x, y, z);
    ctx.vA = { wall: V(-5.2, -VN.R - 0.2, -0.2), valve: V(VN.VX[1] - 0.9, -0.9, -1.4), smc: V(-1.4, VN.R + 0.2, 0.02), blood: V(0.6, 0.4, -0.7), pct: V(-5.6, VN.R + 0.6, 0) };
    ctx.vnAcc = 0;
  }
  function updVein(ctx, S, dt, t) {
    const fill = clamp(S.Vven / 3.2, 0.3, 1.8), d = Math.sqrt(fill), ky = clamp(0.5 + 0.32 * fill, 0.5, 1.05) * d, kz = clamp(1.18 - 0.1 * fill, 0.98, 1.16) * d;
    const G = ctx.vnG; G.scale.y += (ky - G.scale.y) * Math.min(1, dt * 3); G.scale.z += (kz - G.scale.z) * Math.min(1, dt * 3);
    const sy = clamp((S.sym - 50) / 150, 0, 1); ctx.vnU.uGl.value = 0.1 + 1.1 * sy * (0.85 + 0.15 * Math.sin(t * 4));
    // клапите: отварят се с тласъците на кръвта (мускулна помпа), затварят се между тях
    const pump = 0.5 + 0.5 * Math.sin(t * 1.6), op = clamp(0.35 + 0.6 * pump * clamp(S.VR / 5, 0.3, 1.5), 0, 1);
    for (let i = 0; i < ctx.valves.length; i++) ctx.valves[i].morphTargetInfluences[0] = 1 - clamp(op - 0.08 * i, 0, 1);
    const N = Math.round(ctx.vnP.max * clamp(S.Hct / 55, 0.25, 1)), A = ctx.vnR, vis = 0.75 * clamp(S.VR / 5, 0.2, 3) / (G.scale.y * G.scale.z) * (0.55 + 0.45 * pump), q = _q[2], v = _v[2], e = _v.e;
    for (let i = 0; i < N; i++) { const rho = A[5 * i + 1], w = vis * (1.4 - 0.7 * rho * rho); A[5 * i] = fr(A[5 * i] + dt * w / (2 * VN.X)); A[5 * i + 3] += dt * 0.6 * rho;
      const r = rho * (VN.R - 0.3), th = A[5 * i + 2]; v.set(-VN.X + 0.3 + (2 * VN.X - 0.6) * A[5 * i], r * Math.cos(th), Math.min(r * Math.sin(th), 0.35 * VN.R));
      e.set(A[5 * i + 4] * 3, 0.5, A[5 * i + 3]); q.setFromEuler(e); put(ctx.vnP, v, 0.16, q); }
    endP(ctx.vnP);
  }

  // =====================================================================================
  // НИВО 6: СЪРЦЕ (hglb3 от ЕКГ, 5,6 ед. = 12 cm) + горна/долна куха вена, низходяща аорта; дясно предсърдие ∝ Pra
  // =====================================================================================
  function buildHeart(ctx, T, G) {
    const g = lvl(ctx, G, "heart", 1); ctx.hgO = new T.Group(); g.add(ctx.hgO);
    const k = ctx.low ? 0.55 : 1, rg = rbcGeo(T); ctx.rbcShared.add(rg);
    ctx.hp = { vin: pool(T, ctx.hgO, rg, physMat(T, COL.rbcV, { roughness: 0.5 }, ctx.real), Math.round(90 * k), 1), out: pool(T, ctx.hgO, rg, physMat(T, COL.rbcA, { roughness: 0.5 }, ctx.real), Math.round(70 * k), 1) };
    if (typeof makeRealHeart !== "function") return;
    makeRealHeart(G).then(H => {
      if (ctx.dead) return; ctx.H = H; const real = ctx.real, V = (x, y, z) => new T.Vector3(x, y, z);
      if (!real && G.scene.environment) { G.scene.environment.dispose(); G.scene.environment = null; }
      H.items.forEach(it => { if (!real) { it.mesh.material.clearcoat = 0; it.mesh.material.envMapIntensity = 0.3; } });
      const bb = new T.Box3(), v = new T.Vector3(); H.items.forEach(it => { for (let j = 0; j < it.B.length; j += 3) bb.expandByPoint(v.set(it.B[j], it.B[j + 1], it.B[j + 2])); });
      const c = bb.getCenter(new T.Vector3()); ctx.hC = c; H.root.position.copy(c).multiplyScalar(-1);
      ctx.hsB = 0.095 / Math.max(1e-6, H.avC.distanceTo(H.apex)); ctx.hgB.position.set(HEART[0], HEART[1], HEART[2]); ctx.hgB.quaternion.setFromEuler(new T.Euler(-0.1, 0, 0.36, "XYZ"));
      const hF = new T.Group(); hF.position.copy(H.root.position); ctx.hgO.add(hF); ctx.hF = hF;
      const anc = j => { const a = H.anch && H.anch[j] && H.anch[j][1]; if (!a || a[1] == null) return null; const B = H.items[a[0]].B; return V(B[a[1]], B[a[1] + 1], B[a[1] + 2]); };
      const raS = anc(4) || V(c.x - 2, c.y + 0.4, c.z), aoT = anc(0) || V(c.x, bb.max.y, c.z);
      // дясно предсърдие: върхове около центъра на предсърдието (навътре от най-латералната точка) → изместване по нормалата ∝ Pra
      const raC = raS.clone().lerp(c, 0.3); raC.y = Math.max(raC.y, c.y + 0.1); ctx.raC = raC;
      ctx.raW = H.items.map(it => { const n = it.B.length / 3, idx = [], w = []; for (let j = 0; j < n; j++) { const dx = it.B[3 * j] - raC.x, dy = it.B[3 * j + 1] - raC.y, dz = it.B[3 * j + 2] - raC.z, d = Math.sqrt(dx * dx + dy * dy + dz * dz), ww = 1 - sstep(0.55, 1.35, d);
        if (ww > 0.01 && it.d[j] > -0.35) { idx.push(j); w.push(ww); } } return { idx: Int32Array.from(idx), w: Float32Array.from(w) }; });
      ctx.raK = 0;
      // куха вена (горна и долна) и низходяща аорта — процедурни продължения извън модела, полупрозрачни (кръвта се вижда)
      const vM = vesM(T, COL.veinW, real, { uDil: { value: 0 } }, 0.66), aM = vesM(T, COL.artW, real, { uDil: { value: 0 } }, 0.66);
      const svc = [raS.clone().add(V(0.45, 3.4, -0.55)), raS.clone().add(V(0.42, 2.0, -0.45)), raS.clone().add(V(0.5, 0.9, -0.35)), raS.clone().add(V(0.65, 0.25, -0.3))];
      const ivc = [raS.clone().add(V(0.75, -3.6, -0.9)), raS.clone().add(V(0.7, -2.4, -0.75)), raS.clone().add(V(0.72, -1.3, -0.55)), raS.clone().add(V(0.78, -0.5, -0.4))];
      const dao = [aoT.clone().add(V(0.0, -0.55, 0.05)), aoT.clone().add(V(0.25, -0.15, -0.55)), aoT.clone().add(V(0.5, -0.9, -1.25)), aoT.clone().add(V(0.6, -2.6, -1.5)), aoT.clone().add(V(0.6, -4.6, -1.5))];
      const vt = new T.Mesh(merge(T, [vtube(T, svc, 30, 16, () => 0.42), vtube(T, ivc, 30, 16, () => 0.5)]), vM); vt.renderOrder = 1.6; hF.add(vt);
      const at = new T.Mesh(vtube(T, dao.slice(2), 30, 16, () => 0.46), aM); at.renderOrder = 1.6; hF.add(at);
      ctx.hPa = { vin: [mkPath(T, svc, 30), mkPath(T, ivc, 30)], out: [mkPath(T, dao, 40)] };
      ctx.hS = { vin: stream(ctx.hp.vin, ctx.hPa.vin, ctx.hp.vin.max, { size: 0.13, jit: 0.14, seed: 51, fade: 0.08 }), out: stream(ctx.hp.out, ctx.hPa.out, ctx.hp.out.max, { size: 0.13, jit: 0.14, seed: 52, fade: 0.06 }) };
      // хи-фрейм за частиците: същият като на модела
      ctx.hp.vin.m.position.copy(hF.position); ctx.hp.out.m.position.copy(hF.position);
      ctx.hA = { ra: raS.clone().add(V(-0.25, 0.1, 0.2)) };
      ctx.hParent = null; placeHeart(ctx, ctx.si >= 0 ? LVL[ctx.si] : "body"); creditVis(ctx);
    }).catch(e => { if (!(e && e.dead) && !ctx.dead) console.warn("hemo-3d: heart", e && e.message); });
  }
  function placeHeart(ctx, lv) {
    if (!ctx.H) return; const tgt = lv === "heart" ? ctx.hgO : ctx.hgB;
    if (ctx.hParent !== tgt) { tgt.add(ctx.H.root); ctx.hParent = tgt; }
    if (ctx.hF) ctx.hF.visible = lv === "heart";
  }
  function updHeart(ctx, S, dt, t, lv) {
    if (!ctx.H) return; const b = ctx.beat, amp = clamp(S.CO / 5 / ctx.hrK, 0.3, 2.2) * clamp(Math.sqrt(S.contr / 100), 0.5, 1.4);
    // дясно предсърдие ∝ Pra (+ свиване на предсърдието преди камерите)
    const raT = 0.11 * clamp(S.Pra, -4, 12) - 0.05 * ctx.abeat;
    if (Math.abs(raT - ctx.raK) > 0.002) { ctx.raK += (raT - ctx.raK) * Math.min(1, dt * 6); const kk = ctx.raK;
      for (let m = 0; m < ctx.H.items.length; m++) { const it = ctx.H.items[m], W = ctx.raW[m]; if (!W.idx.length) continue; const pos = it.mesh.geometry.attributes.position.array, B = it.B, N = it.N;
        for (let q = 0; q < W.idx.length; q++) { const j = W.idx[q], f = W.w[q] * kk; pos[3 * j] = B[3 * j] + N[3 * j] * f; pos[3 * j + 1] = B[3 * j + 1] + N[3 * j + 1] * f; pos[3 * j + 2] = B[3 * j + 2] + N[3 * j + 2] * f; }
        it.mesh.geometry.attributes.position.needsUpdate = true; } }
    if (lv === "heart") { ctx.hgO.scale.setScalar(1 - 0.045 * b * amp);
      if (ctx.hS) { runS(ctx.hS.vin, ctx.hp.vin.max * clamp(0.55 * S.VR / 5, 0.1, 1), 0.9 * Math.sqrt(clamp(S.VR / 5, 0.1, 3)), dt, t); runS(ctx.hS.out, ctx.hp.out.max * clamp(0.55 * S.CO / 5, 0.1, 1), 1.0 * Math.sqrt(clamp(S.CO / 5, 0.1, 3)) * (0.35 + 1.3 * b), dt, t); }
      endP(ctx.hp.vin); endP(ctx.hp.out); }
    else if (ctx.hsB) ctx.hgB.scale.setScalar(ctx.hsB * (1 - 0.04 * b * amp));
  }

  // ---------- панел на Guyton (платно → текстура; прерисува се само при промяна) ----------
  function buildPanel(ctx, T) {
    const c = document.createElement("canvas"); c.width = 512; c.height = 400; const g = c.getContext("2d");
    const tex = new T.CanvasTexture(c); tex.encoding = T.sRGBEncoding; tex.anisotropy = 4;
    const m = new T.Mesh(new T.PlaneGeometry(1, 400 / 512), new T.MeshBasicMaterial({ map: tex, transparent: true, depthWrite: false, toneMapped: false, side: T.DoubleSide }));
    m.renderOrder = 8; m.visible = false;
    ctx.pan = { c, g, tex, m, key: "", tt: 0, W: 512, H: 400, X0: 70, X1: 492, Y0: 28, Y1: 330, ymax: 15, xmin: -4, xmax: 12, lab: { vr: new T.Vector3(), co: new T.Vector3(), eq: new T.Vector3(), top: new T.Vector3(0, 0.33, 0) } };
  }
  function panXY(pn, P, Q) { return [pn.X0 + (P - pn.xmin) / (pn.xmax - pn.xmin) * (pn.X1 - pn.X0), pn.Y1 - Q / pn.ymax * (pn.Y1 - pn.Y0)]; }
  function panLocal(pn, x, y, o) { return o.set(x / pn.W - 0.5, (0.5 - y / pn.H) * pn.H / pn.W, 0.01); }
  function drawPanel(ctx, S, p) {
    const pn = ctx.pan, M = MODEL(); if (!pn || !p) return;
    const key = [S.Psf, S.RVR, S.COmax, S.Pra, S.CO, p.Ppl, p.Hct].map(x => (isFinite(x) ? x.toFixed(2) : "0")).join("|");
    if (key === pn.key) return; pn.key = key;
    const g = pn.g, W = pn.W, H = pn.H; let ok = true;
    try { M.vr(0, p); M.co(0, p); } catch (e) { ok = false; }
    g.clearRect(0, 0, W, H);
    g.fillStyle = "rgba(22,24,28,0.86)"; g.beginPath(); if (g.roundRect) g.roundRect(2, 2, W - 4, H - 4, 22); else g.rect(2, 2, W - 4, H - 4); g.fill();
    g.strokeStyle = "rgba(255,255,255,0.12)"; g.lineWidth = 2; g.stroke();
    if (!ok) return;
    let ym = Math.max(S.COmax * 1.08, M.vr(pn.xmin, p) * 1.08, 8); pn.ymax = Math.ceil(ym / 5) * 5;
    const ff = "600 20px Commissioner, sans-serif", fs = "500 18px Commissioner, sans-serif";
    // мрежа и оси
    g.lineWidth = 1; g.strokeStyle = "rgba(255,255,255,0.09)"; g.fillStyle = "rgba(235,236,240,0.78)"; g.font = fs; g.textAlign = "center"; g.textBaseline = "top";
    for (let P = pn.xmin; P <= pn.xmax + 1e-6; P += 2) { const [x] = panXY(pn, P, 0); g.beginPath(); g.moveTo(x, pn.Y0); g.lineTo(x, pn.Y1); g.stroke(); g.fillText(String(P).replace("-", "−"), x, pn.Y1 + 8); }
    g.textAlign = "right"; g.textBaseline = "middle";
    for (let Q = 0; Q <= pn.ymax + 1e-6; Q += 5) { const [, y] = panXY(pn, 0, Q); g.beginPath(); g.moveTo(pn.X0, y); g.lineTo(pn.X1, y); g.stroke(); g.fillText(String(Q), pn.X0 - 10, y); }
    g.strokeStyle = "rgba(235,236,240,0.55)"; g.lineWidth = 2; g.beginPath(); g.moveTo(pn.X0, pn.Y0); g.lineTo(pn.X0, pn.Y1); g.lineTo(pn.X1, pn.Y1); g.stroke();
    { const [x0] = panXY(pn, 0, 0); g.setLineDash([6, 6]); g.strokeStyle = "rgba(235,236,240,0.3)"; g.beginPath(); g.moveTo(x0, pn.Y0); g.lineTo(x0, pn.Y1); g.stroke(); g.setLineDash([]); }
    g.font = ff; g.fillStyle = "rgba(235,236,240,0.9)"; g.textAlign = "center"; g.textBaseline = "top"; g.fillText("Pra, mmHg", (pn.X0 + pn.X1) / 2, pn.Y1 + 34);
    g.save(); g.translate(22, (pn.Y0 + pn.Y1) / 2); g.rotate(-Math.PI / 2); g.textBaseline = "middle"; g.fillText("L/min", 0, 0); g.restore();
    // криви
    const curve = (fn, col) => { g.strokeStyle = col; g.lineWidth = 5; g.lineJoin = "round"; g.beginPath(); let first = true;
      for (let P = pn.xmin; P <= pn.xmax + 1e-6; P += 0.1) { const Q = fn(P); if (!isFinite(Q)) continue; const [x, y] = panXY(pn, P, clamp(Q, 0, pn.ymax)); if (first) { g.moveTo(x, y); first = false; } else g.lineTo(x, y); } g.stroke(); };
    g.save(); g.beginPath(); g.rect(pn.X0, pn.Y0 - 4, pn.X1 - pn.X0, pn.Y1 - pn.Y0 + 4); g.clip();
    curve(P => M.vr(P, p), hx(COL.vr)); curve(P => M.co(P, p), hx(COL.co));
    // равновесие (Pra, CO)
    const [ex, ey] = panXY(pn, clamp(S.Pra, pn.xmin, pn.xmax), clamp(S.CO, 0, pn.ymax));
    g.fillStyle = "rgba(232,89,12,0.25)"; g.beginPath(); g.arc(ex, ey, 17, 0, TAU); g.fill();
    g.fillStyle = hx(COL.eq); g.strokeStyle = "rgba(20,20,24,0.9)"; g.lineWidth = 3; g.beginPath(); g.arc(ex, ey, 9, 0, TAU); g.fill(); g.stroke();
    g.restore();
    pn.tex.needsUpdate = true;
    // опорни точки на етикетите (в локалната рамка на панела)
    const Pv = Math.min(S.Psf - 1.2, -1), [vx, vy] = panXY(pn, Pv, clamp(M.vr(Pv, p), 0, pn.ymax)); panLocal(pn, vx + 6, vy - 26, pn.lab.vr);
    const Pc = clamp(6, pn.xmin, pn.xmax), [cx, cy] = panXY(pn, Pc, clamp(M.co(Pc, p), 0, pn.ymax)); panLocal(pn, cx, cy - 26, pn.lab.co);
    panLocal(pn, ex + 4, ey + 32, pn.lab.eq);
  }
  function placePanel(ctx, lv) {
    const pn = ctx.pan; if (!pn) return; const m = pn.m;
    const nw = narrow();
    if (lv === "heart") { ctx.LV.heart.g.add(m); m.scale.setScalar(nw ? 4.6 : 5.0); if (nw) m.position.set(0.2, -5.3, 0.4); else m.position.set(5.6, 0.35, 0.2); m.visible = true; }
    else if (lv === "body" && ctx.si === 6) { ctx.LV.body.g.add(m); m.scale.setScalar(nw ? 2.4 : 2.9); if (nw) m.position.set(0.05, 3.25, 0); else m.position.set(2.6, 1.3, 0.1); m.visible = true; }
    else m.visible = false;
  }

  // ---------- камера по етапи [x, y, z, r, th, phi] ----------
  const FOC = [[0.05, 0.1, -0.2, 8.4, 0.62, 1.42], [0.3, -0.25, 0, 12.6, 0.16, 1.27], [1.6, 0.1, 0, 17.5, 0.22, 1.27], [0, 0, 0, 23, 0.1, 1.3], [0, -0.1, 0, 13.4, 0.2, 1.27], [2.0, 0.15, 0, 13.2, 0.42, 1.42], [1.0, 0.45, -0.2, 9.8, -0.42, 1.42]];
  const FOCN = [[0.05, 0.1, -0.2, 6.2, 0.62, 1.42], [0, -0.25, 0, 13, 0.16, 1.27], [0, -1.4, 0, 17, 0.2, 1.27], [0, 0, 0, 30, 0.1, 1.3], [0, -0.1, 0, 17, 0.2, 1.27], [0, -2.0, 0, 11.8, 0.42, 1.42], [0, 1.35, -0.2, 8.4, -0.42, 1.42]];
  const narrow = () => typeof matchMedia === "function" && matchMedia("(max-width:700px)").matches;

  // ---------- изграждане ----------
  function build(G, T, ctx, H) {
    H.ctx = ctx; ctx.H0 = H; ctx.T = T; ctx.dead = false; ctx.real = isReal(); ctx.low = LOW(); tmp(T); ctx.LV = {}; ctx.si = -1; ctx.zt = 1; ctx.t = 0; ctx.hph = 0; ctx.beat = 0; ctx.abeat = 0; ctx.hrK = 1;
    ctx.rbcPools = []; ctx.rbcShared = new Set();
    if (ctx.real && typeof MK !== "undefined" && MK.env) { try { G.scene.environment = MK.env(T, G.ren); } catch (e) { /* без среда */ } }
    G.ren.toneMappingExposure = ctx.real ? 1.0 : 1.1;
    const wrapEl = G.cv.parentElement, msg = document.createElement("div"); msg.style.cssText = "position:absolute;inset:0;display:flex;align-items:center;justify-content:center;color:var(--muted);pointer-events:none;z-index:1"; msg.textContent = TT(TX.load); wrapEl.appendChild(msg); ctx.msg = msg;
    buildBody(ctx, T, G); buildAorta(ctx, T, G); buildArl(ctx, T, G); buildCap(ctx, T, G); buildVein(ctx, T, G); buildHeart(ctx, T, G); buildPanel(ctx, T);
    ctx.labP = []; for (let k = 0; k < 6; k++) ctx.labP.push(["", new T.Vector3()]); ctx.labOut = []; ctx.maxL = narrow() ? 4 : 5;
    const s0 = MOCK(); ctx.V = {}; KEYS.forEach(k => { ctx.V[k] = s0[k]; }); PKEYS.forEach(k => { ctx.V[k] = s0.p[k]; }); ctx.mock = s0; ctx.Vs = Object.assign({}, ctx.V);
    Object.keys(ctx.LV).forEach(k => { ctx.LV[k].g.visible = false; });
    loadRbc(ctx, T);
    if (window.__HEMO_DBG) window.__hemoDbg = { ctx, T };
  }
  function readState(ctx, dt) {
    let s = null; try { s = ctx.H0.get ? ctx.H0.get() : null; } catch (e) { s = null; } if (!s || !isFinite(s.CO)) s = ctx.mock;
    const V = ctx.V, Vs = ctx.Vs, p = s.p || ctx.mock.p, r = Math.min(1, dt * 3);
    for (let j = 0; j < KEYS.length; j++) { const k = KEYS[j], x = s[k]; V[k] = isFinite(x) ? +x : ctx.mock[k]; Vs[k] += (V[k] - Vs[k]) * r; }
    for (let j = 0; j < PKEYS.length; j++) { const k = PKEYS[j], x = p[k]; V[k] = isFinite(x) ? +x : ctx.mock.p[k]; Vs[k] += (V[k] - Vs[k]) * r; }
    ctx.p = p; return Vs;   // геометрията следва плавно (тонусът на мускула се променя за части от секундата)
  }
  function setLevel(ctx, i) {
    const lv = LVL[i], prev = ctx.si >= 0 ? LVL[ctx.si] : null;
    Object.keys(ctx.LV).forEach(k => { ctx.LV[k].g.visible = k === lv; });
    if (prev && prev !== lv) { const deeper = DEPTH[lv] > DEPTH[prev]; ctx.z0 = deeper ? 0.3 : 2.4; ctx.zt = 0; } else if (!prev) { ctx.zt = 1; }
    ctx.zF = ctx.zF || new ctx.T.Vector3(); const f = (narrow() ? FOCN : FOC)[i]; ctx.zF.set(f[0], f[1], f[2]);
    ctx.si = i; placeHeart(ctx, lv); placePanel(ctx, lv); creditVis(ctx); ctx.pan.key = "";
    const el = ctx.G.cv.closest(".stage-card"), lg = el && el.querySelector(".legend");
    if (lg) lg.innerHTML = legRows(i).map(([c, l, sh]) => `<span><i class="${sh || "dot"}" style="background:${c}"></i>${TT(l)}</span>`).join("");
  }
  function label(ctx, txt, grp, local) { if (ctx.nl >= ctx.maxL || !local || !grp) return; const L0 = ctx.labP[ctx.nl++]; L0[0] = txt; L0[1].copy(local); grp.localToWorld(L0[1]); ctx.labOut.push(L0); }
  function update(ctx, i, u, dt) {
    if (!ctx.LV) return; const S = readState(ctx, dt), t = (ctx.t += dt);
    // темп на удара (визуален, ∝ симпатикус) и фаза; амплитуда ∝ CO/темп (ударен обем)
    ctx.hrK = 0.8 + 0.2 * clamp(S.sym / 100, 0, 2.5); ctx.hph += dt * 1.15 * ctx.hrK;
    { const x = fr(ctx.hph); ctx.beat = x < 0.36 ? Math.sin(Math.PI * x / 0.36) : 0; const xa = fr(ctx.hph + 0.16); ctx.abeat = xa < 0.14 ? Math.sin(Math.PI * xa / 0.14) : 0; }
    if (i !== ctx.si) setLevel(ctx, i);
    const L0 = LVL[i], lv = ctx.LV[L0];
    if (ctx.zt < 1) { ctx.zt = Math.min(1, ctx.zt + dt / 1.25); const e = 1 - Math.pow(1 - ctx.zt, 3), kz = ctx.z0 + (1 - ctx.z0) * e; lv.g.scale.setScalar(lv.base * kz); lv.g.position.copy(ctx.zF).multiplyScalar(1 - kz); }
    else { lv.g.scale.setScalar(lv.base); lv.g.position.set(0, 0, 0); }
    if (L0 === "body") { updBody(ctx, S, dt, t); updHeart(ctx, S, dt, t, L0); }
    else if (L0 === "aorta") updAorta(ctx, S, dt, t);
    else if (L0 === "arl") updArl(ctx, S, dt, t);
    else if (L0 === "cap") updCap(ctx, S, dt, t);
    else if (L0 === "vein") updVein(ctx, S, dt, t);
    else updHeart(ctx, S, dt, t, L0);
    const pn = ctx.pan;
    if (pn.m.visible) { pn.tt -= dt; if (pn.tt <= 0) { pn.tt = 0.25; drawPanel(ctx, ctx.V, ctx.p); } const cam = ctx.G.cam; if (cam) pn.m.quaternion.copy(cam.quaternion); }
    // етикети (≤5, на телефон ≤4; само когато зуумът е завършил)
    ctx.labOut.length = 0; ctx.nl = 0; if (ctx.zt < 0.92) return; lv.g.updateMatrixWorld(true);
    const V = ctx.V;
    if (i === 0 && ctx.bA) { const g = ctx.bR, A = ctx.bA; label(ctx, TT(LB.heart), g, A.heart); label(ctx, TT(LB.aorta), g, A.aorta); label(ctx, TT(LB.veins), g, A.veins); label(ctx, TT(LB.cap), g, A.cap); label(ctx, TT(LB.arl), g, A.arl); }
    else if (i === 6 && ctx.bA) { const g = ctx.bR, A = ctx.bA; label(ctx, TT(LB.guy), pn.m, pn.lab.top); label(ctx, TT(LB.heart), g, A.heart); label(ctx, TT(LB.aorta), g, A.aorta); label(ctx, TT(LB.veins), g, A.veins); }
    else if (i === 1) { const g = lv.g, A = ctx.aA; label(ctx, TT(LB.wall), g, A.wall); label(ctx, TT(V.turb > 0.15 ? LB.flat : LB.prof), g, A.prof); label(ctx, TT(LB.rbc), g, A.rbc); if (V.turb > 0.05) label(ctx, TT(LB.eddy), g, A.eddy); }
    else if (i === 2) { const g = lv.g, A = ctx.alA; label(ctx, TT(LB.smc), g, A.smc); label(ctx, TT(LB.endo), g, A.endo); label(ctx, "r⁴: Q ×" + fx(V.Farl, 2), ctx.alG, A.r4); label(ctx, TT(LB.rbc1), g, A.rbc); }
    else if (i === 3) { const g = lv.g, A = ctx.cA; label(ctx, TT(LB.arl1), g, A.arl); label(ctx, TT(LB.cap), g, A.cap); label(ctx, TT(LB.vnl), g, A.vnl);
      if (ctx.capPa) { pathAt(ctx.capPa[1], ctx.cpC[ctx.KC + 1], A.rbc); A.rbc.y += 0.45; label(ctx, TT(LB.rbc1), g, A.rbc); } }
    else if (i === 4) { const g = lv.g, A = ctx.vA, G2 = ctx.vnG; label(ctx, TT(LB.vwall), G2, A.wall); label(ctx, TT(LB.valve), G2, A.valve); label(ctx, TT(LB.smc), G2, A.smc); label(ctx, fx(V.fVen, 0) + " % " + TT(LB.ofBlood), g, A.pct); }
    else if (i === 5 && ctx.hA && ctx.hF) { label(ctx, TT(LB.ra), ctx.hF, ctx.hA.ra); if (pn.m.visible) { label(ctx, TT(LB.vrC), pn.m, pn.lab.vr); label(ctx, TT(LB.coC), pn.m, pn.lab.co); label(ctx, TT(LB.eq), pn.m, pn.lab.eq); } }
  }
  function stats(ctx, i) {
    const V = ctx.V; if (!V) return [];
    const mm = " mmHg", lm = " L/min";
    if (i === 0 || i === 6) return [[TT(SL.co), fx(V.CO, 1) + lm], [SL.map, fx(V.MAP, 0) + mm], [SL.pra, fx(V.Pra, 1) + mm], [TT(SL.tpr), fx(V.TPR, 2) + " PRU"]];
    if (i === 1) return [[TT(SL.vao), fx(V.vAo, 0) + " cm/s"], ["Re", fx(V.Re, 0)], [TT(SL.turb), fx(V.turb * 100, 0) + " %"], [TT(SL.eta), fx(V.eta, 1) + " " + TT(SL.xw)]];
    if (i === 2) return [[TT(SL.r), fx(V.ra, 0) + " %"], [TT(SL.farl), "×" + fx(V.Farl, 2)], [TT(SL.rarl), "×" + fx(V.Rarl, 2)], [TT(SL.varl), fx(V.vArl, 1) + " mm/s"], [TT(SL.parl), fx(V.Parl, 0) + " → " + (V.PcA <= 45 ? fx(V.PcA, 0) + mm : TT(SL.oor))]];
    if (i === 3) return [[TT(SL.vcap), fx(V.vCap, 2) + " mm/s"], [TT(SL.ratio), "×" + fx(V.vAo * 10 / Math.max(1e-3, V.vCap), 0)], [TT(SL.pc), V.PcA <= 45 ? fx(V.PcA, 0) + " → " + fx(V.PcV, 0) + mm : TT(SL.oor)]];
    if (i === 4) return [[TT(SL.vven), fx(V.Vven, 2) + " L"], [TT(SL.fven), fx(V.fVen, 0) + " %"], [SL.psf, fx(V.Psf, 1) + mm], [TT(SL.sym), fx(V.sym, 0) + " %"]];
    return [[TT(SL.vr), fx(V.VR, 1) + lm], [TT(SL.co), fx(V.CO, 1) + lm], [SL.pra, fx(V.Pra, 1) + mm], [SL.psf, fx(V.Psf, 1) + mm], [TT(SL.comax), fx(V.COmax, 1) + lm]];
  }
  function mkCfg(H, id, h) {
    const nw = narrow(), foc = nw ? FOCN : FOC;
    return {
      id, title: TX.title, intro: isReal() ? TX.intro : TX.introS, h: h || 460, dur: 7,
      cam: { r: foc[0][3], th: foc[0][4], phi: foc[0][5], target: [foc[0][0], foc[0][1], foc[0][2]], min: 1.5, max: 45, fov: 38 },
      foc, legend: legRows(0), stages: STG,
      build(G, T, ctx) { ctx.G = G; build(G, T, ctx, H); },
      update(ctx, i, u, dt) { if (!ctx.dead && !H.dead) update(ctx, i, u, dt); },
      labels(ctx) { return ctx.dead || !ctx.labOut ? [] : ctx.labOut; },
      stats(ctx, i) { return ctx.dead ? [] : stats(ctx, i); }
    };
  }
  function dispose(ctx) {
    if (!ctx || ctx.dead) return; ctx.dead = true;
    try {
      const G = ctx.G; if (!G) return; const seen = new Set();
      G.scene.traverse(o => { if (o.geometry && !seen.has(o.geometry)) { seen.add(o.geometry); o.geometry.dispose(); } if (o.material) (Array.isArray(o.material) ? o.material : [o.material]).forEach(m => { if (seen.has(m)) return; seen.add(m); ["map", "bumpMap", "normalMap", "roughnessMap", "metalnessMap", "alphaMap"].forEach(k => { if (m[k] && !seen.has(m[k])) { seen.add(m[k]); m[k].dispose(); } }); m.dispose(); }); });
      (ctx.vnTrash || []).forEach(g => g.dispose());
      if (ctx.rbcShared) ctx.rbcShared.forEach(g => g.dispose());   // процедурните еритроцити, сменени с модела в „Реалистичен“
      if (ctx.pan) { ctx.pan.tex.dispose(); ctx.pan.m.geometry.dispose(); ctx.pan.m.material.dispose(); ctx.pan.c.width = ctx.pan.c.height = 0; }
      if (G.scene.environment) { G.scene.environment.dispose(); G.scene.environment = null; if (G.ren) G.ren._env = null; }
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
    }
  };
})();
