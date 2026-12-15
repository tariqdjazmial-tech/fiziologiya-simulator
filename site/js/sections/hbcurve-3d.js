/* ===== hbcurve: 3D — хемоглобин и кислородна дисоциационна крива. САМО рендерира getState(); не смята физиология. =====
   Един 3D прозорец, плавен зуум „макро → микро → нано → макро“, всяко ниво в свой мащаб:
     тяло (1,75 m; MakeHuman CC0, m/patient.txt, седнала поза → стол; бели дробове и бронхи BodyParts3D m/bp_lungs + m/bp_bronch,
       © DBCLS CC BY-SA 2.1 JP; сърце — сърцето от ЕКГ makeRealHeart, neshallads CC BY 4.0; артерии/вени — процедурно, 1 ед. = 1 m × 3)
     → алвеола (1 ед. = 10 µm; ⌀ 0,2 mm, разрез; капилярна мрежа по стената; еритроцит m/cell_rbc, _Bonehead14 CC BY 4.0)
     → еритроцит (1 ед. = 1 µm; ⌀ 7,8 µm, профил на Evans–Fung, разрез с изрязан квадрант; Hb, BPG — символни, не в мащаб)
     → молекула Hb (1 ед. = 1 nm; PDB 2HHB (T, дезокси) и 1HHO (R, окси), гаусови повърхности m/mol/hb{T,R}_*; R е наслоен върху T по α1β1,
       затова T→R = завъртане на α2β2 ≈13° (Kabsch по центровете на веригите и хемите); хемове от m/mol/hb_heme.json)
     → тъканен капиляр (1 ед. = 1 µm; ⌀ 6 µm между мускулни влакна ⌀ 40 µm, митохондрии под сарколемата)
     → еритроцит (Haldane: CO₂ → HCO₃⁻ + H⁺, обмен HCO₃⁻/Cl⁻ през AE1, карбамино) → тяло + 3D панел с кривата.
   Мапване (spec.visual_map): SaO2/SvO2/nO2a/nO2v → цвят на еритроцитите и Hb (#7a1f4b → #e03131), брой O₂ по хемите;
     Ra/Rv → T↔R; PaO2, dO2 → O₂ в алвеолата и плазмата; avO2, VO2 → O₂ към влакната, светене на мускула; DO2, p.Qc → поток;
     pHv, avCO2, Hald → H⁺, CO₂, HCO₃⁻/Cl⁻, карбамино; P50, nH, cap → кривата (M.sat от модела, ако е наличен); p.COHb, p.BPG.
   SEC3D.hbcurve.mount(wrap, getState) → stop. */
(function () {
  "use strict";
  const ID = "hbcurve";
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
  const TAU = Math.PI * 2, fr = x => x - Math.floor(x);
  const hx = c => "#" + c.toString(16).padStart(6, "0");
  const narrow = () => typeof matchMedia === "function" && matchMedia("(max-width:700px)").matches;

  // ---------- цветове (spec.scene3d; без зелено и жълто) ----------
  const COL = {
    oxy: 0xe03131, deo: 0x7a1f4b, o2: 0x1c7ed6, co2: 0x7950f2, cl: 0x4dabf7, h: 0xe8590c, bpg: 0xe64980, co: 0x868e96, heme: 0xe8590c, fe: 0x9a3b10,
    skin: 0xc0705a, lung: 0xd9828c, bron: 0xe0a3ac, heart: 0xb02a37, musc: 0x7d1d24, alv: 0xd98a94, endo: 0xc0705a, mem: 0xff8a65, ae1: 0x9c36b5,
    fib: 0xa33b45, mito: 0x9c36b5, norm: 0x868e96, av: 0x9c36b5, p50: 0x1c7ed6, apt: 0xe8590c, board: 0x262a31
  };
  const GRAD = "linear-gradient(90deg," + hx(COL.deo) + "," + hx(COL.oxy) + ")";

  // ---------- текстове ----------
  const TX = {
    title: L("Хемоглобин: от белия дроб до тъканите", "Haemoglobin: from lung to tissues"),
    intro: L("Зуум от тялото до молекулата Hb и обратно. Истински структури: тяло MakeHuman (CC0); бели дробове и бронхи BodyParts3D (© DBCLS, CC BY-SA 2.1 JP); сърце neshallads (CC BY 4.0); еритроцит _Bonehead14 (CC BY 4.0); хемоглобин PDB 2HHB (T) и 1HHO (R) — RCSB PDB, обществено достояние. Молекулите в еритроцита и газовете са символни, не в мащаб.",
      "A zoom from the body to the Hb molecule and back. Real structures: MakeHuman body (CC0); lungs and bronchi BodyParts3D (© DBCLS, CC BY-SA 2.1 JP); heart by neshallads (CC BY 4.0); red cell by _Bonehead14 (CC BY 4.0); haemoglobin PDB 2HHB (T) and 1HHO (R) — RCSB PDB, public domain. Molecules inside the red cell and the gases are symbolic, not to scale."),
    introS: L("Опростен изглед: същите нива със схематичен тетрамер (без PDB) и без отражения от среда.", "Simplified view: the same levels with a schematic tetramer (no PDB) and without environment reflections."),
    load: L("Зареждане на модела…", "Loading the model…")
  };
  const SD = [
    ["Кислородът: от белия дроб до тъканите", "Oxygen: from lung to tissues", "Тяло", "Body", "1000 mL/min", "1000 mL/min",
      "Сърцето изпраща <b>5 L/min</b> кръв с ≈<b>20 mL O₂/dL</b>: доставка <b>DO₂ ≈1000 mL/min</b>. В покой тъканите вземат само <b>250 mL/min</b> (≈25 %); останалото се връща с венозната кръв като резерв за усилие.",
      "The heart pumps <b>5 L/min</b> of blood carrying ≈<b>20 mL O₂/dL</b>: delivery <b>DO₂ ≈1000 mL/min</b>. At rest tissues take only <b>250 mL/min</b> (≈25%); the rest returns in venous blood as a reserve for exercise."],
    ["Алвеолата: натоварване с O₂", "The alveolus: loading O₂", "Алвеола", "Alveolus", "97 %", "97%",
      "При <b>PaO₂ 95 mmHg</b> O₂ дифундира от алвеолата в плазмата и в еритроцита: <b>SaO₂ ≈97 %</b>, ≈3,9 O₂ на молекула Hb, почти всички тетрамери са в R. На платото SaO₂ се пази: при 60 mmHg е още ≈91 %.",
      "At <b>PaO₂ 95 mmHg</b> O₂ diffuses from the alveolus into plasma and the red cell: <b>SaO₂ ≈97%</b>, ≈3.9 O₂ per Hb molecule, almost all tetramers in R. The plateau protects SaO₂: at 60 mmHg it is still ≈91%."],
    ["Еритроцитът: опаковка за хемоглобин", "The red cell: a package of haemoglobin", "Еритроцит", "Red cell", "15 g/dL", "15 g/dL",
      "Еритроцитът (⌀ 7,8 µm) е пълен с Hb (34 g/dL в клетката); в кръвта <b>Hb 15 g/dL</b>. 1 g Hb свързва <b>1,34 mL O₂</b> → капацитет 20 mL/dL. Разтворени са само 0,003 mL/dL на mmHg (0,29 mL/dL). 2,3-BPG (≈5 mM) държи кривата надясно.",
      "The red cell (⌀ 7.8 µm) is packed with Hb (34 g/dL of cell); blood has <b>Hb 15 g/dL</b>. 1 g Hb binds <b>1.34 mL O₂</b> → capacity 20 mL/dL. Only 0.003 mL/dL per mmHg is dissolved (0.29 mL/dL). 2,3-BPG (≈5 mM) keeps the curve to the right."],
    ["Молекулата Hb: T ⇄ R", "The Hb molecule: T ⇄ R", "Hb", "Hb", "nH 2,7", "nH 2.7",
      "Hb е тетрамер α₂β₂ с 4 хема (Fe²⁺). Без O₂ е в напрегнато <b>T</b> състояние с нисък афинитет; всеки свързан O₂ улеснява прехода към отпуснатото <b>R</b>, затова следващите се свързват по-лесно. Кривата е S-образна (<b>nH ≈2,7</b>); BPG и H⁺ стабилизират T.",
      "Hb is an α₂β₂ tetramer with 4 haems (Fe²⁺). Without O₂ it is in the tense <b>T</b> state with low affinity; each bound O₂ eases the switch to the relaxed <b>R</b> state, so the next ones bind more easily. The curve is sigmoid (<b>nH ≈2.7</b>); BPG and H⁺ stabilise T."],
    ["Тъканният капиляр: отдаване и Бор", "The tissue capillary: unloading, Bohr", "Тъкан", "Tissue", "PvO₂ 40", "PvO₂ 40",
      "В тъканта PO₂ пада и Hb отдава O₂: <b>PvO₂ ≈40 mmHg</b>, <b>SvO₂ ≈73 %</b>, avO₂ 5 mL/dL — около 1 от 4-те O₂. CO₂ и H⁺ (pH 7,40 → 7,36) изместват кривата надясно (<b>ефект на Бор</b>), така O₂ се отдава при по-високо PO₂.",
      "In tissue PO₂ falls and Hb releases O₂: <b>PvO₂ ≈40 mmHg</b>, <b>SvO₂ ≈73%</b>, avO₂ 5 mL/dL — about 1 of the 4 O₂. CO₂ and H⁺ (pH 7.40 → 7.36) shift the curve right (<b>Bohr effect</b>), so O₂ is released at a higher PO₂."],
    ["CO₂ и ефектът на Haldane", "CO₂ and the Haldane effect", "Haldane", "Haldane", "4 mL/dL", "4 mL/dL",
      "CO₂ влиза в еритроцита; карбоанхидразата го превръща в HCO₃⁻ + H⁺, а HCO₃⁻ излиза срещу Cl⁻. ДезоксиHb свързва H⁺ и CO₂ по-добре (<b>ефект на Haldane</b>): той дава ≈½ от 4 mL/dL CO₂. В белия дроб O₂ изтласква CO₂ обратно.",
      "CO₂ enters the red cell; carbonic anhydrase turns it into HCO₃⁻ + H⁺, and HCO₃⁻ leaves in exchange for Cl⁻. DeoxyHb binds H⁺ and CO₂ better (<b>Haldane effect</b>): it accounts for ≈½ of the 4 mL/dL CO₂. In the lung O₂ pushes CO₂ back out."],
    ["Кривата и нейните измествания", "The curve and its shifts", "Крива", "Curve", "P50 26,8", "P50 26.8",
      "Наляво (↑ афинитет): алкалоза, ↓PCO₂, ↓T, ↓BPG, HbF (P50 ≈19), CO и MetHb. Надясно: ацидоза, ↑CO₂, ↑T, ↑BPG (при усилие P50 ≈33). CO 30 % сваля и капацитета, и P50 (≈16): PvO₂ ≈23 mmHg при нормално PaO₂.",
      "Left (↑ affinity): alkalosis, ↓PCO₂, ↓T, ↓BPG, HbF (P50 ≈19), CO and MetHb. Right: acidosis, ↑CO₂, ↑T, ↑BPG (in exercise P50 ≈33). CO 30% lowers both capacity and P50 (≈16): PvO₂ ≈23 mmHg despite a normal PaO₂."]
  ];
  const STG = SD.map((a, i) => { const n = i + 1; L(a[0], a[1]); L(a[2], a[3]); L(a[4], a[5]); L(a[6], a[7]);
    EN["#. " + a[0]] = "#. " + a[1]; EN[n + ". " + a[0]] = n + ". " + a[1]; EN[n + ". " + a[2]] = n + ". " + a[3]; EN["<span>" + n + "</span>" + a[2]] = "<span>" + n + "</span>" + a[3];
    EN[a[4] + ". " + a[0]] = a[5] + ". " + a[1]; EN["<span>" + a[4] + "</span>" + a[2]] = "<span>" + a[5] + "</span>" + a[3];
    return { t: a[0], short: a[2], badge: a[4], d: a[6] }; });
  const LVL = ["body", "alv", "rbc", "hb", "tis", "rbc", "body"];
  const DEPTH = { body: 0, alv: 1, tis: 1, rbc: 2, hb: 3 };

  // ---------- легенда по етап (3–7 реда; само цветовете в кадъра) ----------
  const LR = {
    skin: [hx(COL.skin), L("тяло", "body"), "box"], lung: [hx(COL.lung), L("бели дробове", "lungs"), "box"], heart: [hx(COL.heart), L("сърце", "heart"), "box"],
    art: [hx(COL.oxy), L("артериална кръв", "arterial blood")], ven: [hx(COL.deo), L("венозна кръв", "venous blood")], musc: [hx(COL.musc), L("мускул (V̇O₂)", "muscle (V̇O₂)"), "box"],
    alv: [hx(COL.alv), L("алвеоларна стена", "alveolar wall"), "box"], endo: [hx(COL.endo), L("капилярна стена", "capillary wall"), "box"],
    o2: [hx(COL.o2), "O₂"], co2: [hx(COL.co2), "CO₂"], co2h: [hx(COL.co2), "CO₂, HCO₃⁻"], cl: [hx(COL.cl), "Cl⁻"], h: [hx(COL.h), "H⁺"],
    bpg: [hx(COL.bpg), "2,3-BPG"], co: [hx(COL.co), "CO"], oxy: [hx(COL.oxy), L("оксиHb", "oxyHb")], deo: [hx(COL.deo), L("дезоксиHb", "deoxyHb")],
    hbG: [GRAD, L("Hb: дезокси → окси", "Hb: deoxy → oxy")], mem: [hx(COL.mem), L("мембрана", "membrane"), "box"], ae1: [hx(COL.ae1), L("AE1 (лента 3)", "AE1 (band 3)"), "box"],
    subR: [hx(COL.oxy), L("субединица в R", "subunit in R"), "box"], subT: [hx(COL.deo), L("субединица в T", "subunit in T"), "box"], heme: [hx(COL.heme), L("хем (Fe²⁺)", "haem (Fe²⁺)")],
    fib: [hx(COL.fib), L("мускулно влакно", "muscle fibre"), "box"], mito: [hx(COL.mito), L("митохондрии", "mitochondria"), "box"],
    cur: [hx(COL.oxy), L("текуща крива", "current curve")], norm: [hx(COL.norm), L("норма (HbA)", "normal (HbA)")], apt: [hx(COL.apt), L("артериална точка", "arterial point")],
    vpt: [hx(COL.deo), L("венозна точка", "venous point")], p50: [hx(COL.p50), "P50"], av: [hx(COL.av), "avO₂"]
  };
  Object.keys(LR).forEach(k => { const [c, l, sh] = LR[k], i = `<i class="${sh || "dot"}" style="background:${c}"></i>`; if (EN[l]) EN[i + l] = i + EN[l]; });
  const LEGS = [["skin", "lung", "heart", "art", "ven", "musc"], ["alv", "endo", "o2", "co2", "oxy", "deo"], ["mem", "oxy", "deo", "o2", "bpg", "endo"],
    ["subR", "subT", "heme", "o2", "bpg", "co"], ["fib", "mito", "endo", "hbG", "o2", "co2", "h"], ["mem", "ae1", "hbG", "o2", "co2h", "cl", "h"],
    ["skin", "cur", "norm", "apt", "vpt", "p50", "av"]];
  const legRows = (i, co) => LEGS[i].filter(k => k !== "co" || co).map(k => LR[k]);
  const LB = {
    lungs: L("бели дробове", "lungs"), heart: L("сърце", "heart"), art: L("артерии", "arteries"), vein: L("вени", "veins"), musc: L("мускул", "muscle"),
    alv: L("алвеола", "alveolus"), cap: L("капиляр", "capillary"), rbc: L("еритроцит", "red cell"), mem: L("мембрана", "membrane"), hb: L("хемоглобин", "haemoglobin"),
    a: L("α-верига", "α chain"), b: L("β-верига", "β chain"), heme: L("хем", "haem"), fib: L("мускулно влакно", "muscle fibre"), deo: L("дезоксиHb", "deoxyHb"),
    artP: L("артерия", "artery"), venP: L("вена", "vein"), norm: L("норма", "normal"),
    ph1: L("бял дроб", "lung"), ph2: L("тъкан", "tissue"), ph3: L("силна работа", "hard exercise")
  };

  // ---------- макет (докато моделът липсва): нормални стойности от spec/model-ref ----------
  const P0 = { PaO2: 95, pH: 7.40, T: 37, BPG: 5, Hb: 15, COHb: 0, MetHb: 0, HbF: 0, PaCO2: 40, Qc: 5, VO2: 250, RQ: 0.8 };
  const N0 = { CvO2: 14.77, PaO2: 95, SaO2: 96.93, SvO2: 72.88, PvO2: 39.78, SpO2: 96.93, P50: 26.8, P50v: 28.0, nH: 2.74, CaO2: 19.77, avO2: 5, ER: 25.3, cap: 20.1,
    dO2: 0.285, DO2: 988, VO2: 250, nO2a: 3.88, nO2v: 2.92, Ra: 0.944, Rv: 0.633, pHv: 7.36, PvCO2: 45, avCO2: 4, Hald: 1.93, HaldP: 48.3 };
  function MOCK() {
    const t = (typeof performance !== "undefined" ? performance.now() : Date.now()) / 1000, M = window.__M && window.__M[ID];
    if (M && M.derived && M.params0 && M.init) { const p = M.params0(); const s = M.init(p); return Object.assign({ t }, s, M.derived(s, p), { p }); }
    return Object.assign({ t }, N0, { p: Object.assign({}, P0) });
  }

  // ---------- общи помощници (без заделяне на памет в кадъра) ----------
  let T_ = null; const _v = [], _q = [], _m = [];
  function tmp(T) { if (T_ === T) return; T_ = T; for (let k = 0; k < 8; k++) { _v[k] = new T.Vector3(); _q[k] = new T.Quaternion(); _m[k] = new T.Matrix4(); } _v.e = new T.Euler(); _v.s = new T.Vector3(); _v.Y = new T.Vector3(0, 1, 0); _v.X = new T.Vector3(1, 0, 0); _v.c = new T.Color(); _v.c2 = new T.Color(); }
  const VV = (T, p) => (p.isVector3 ? p.clone() : new T.Vector3(p[0], p[1], p[2]));
  function mkPath(T, pts, n) {
    let P = pts.map(p => VV(T, p));
    if (n && P.length > 2) P = new T.CatmullRomCurve3(P, false, "centripetal").getPoints(n);
    const N = P.length, a = new Float32Array(N * 3), c = new Float32Array(N); let Ln = 0;
    P.forEach((p, i) => { a[3 * i] = p.x; a[3 * i + 1] = p.y; a[3 * i + 2] = p.z; if (i) Ln += p.distanceTo(P[i - 1]); c[i] = Ln; });
    return { a, c, L: Ln, N };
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
  const sph = (T, r, x, y, z, s) => { const g = new T.SphereGeometry(r, s || 12, Math.max(6, ((s || 12) * 0.7) | 0)); g.translate(x || 0, y || 0, z || 0); return g; };
  function lumpy(T, r, x, y, z, seed, sx, sy, sz, amp, seg) {
    const lo = LOW(), s0 = seg || (lo ? 16 : 22), g = new T.SphereGeometry(1, s0, Math.round(s0 * 0.72)), p = g.attributes.position, f = 2.3, ph = seed * 1.7, a = amp == null ? 0.1 : amp;
    for (let i = 0; i < p.count; i++) { const X = p.getX(i), Y = p.getY(i), Z = p.getZ(i), d = 1 + a * (Math.sin(X * f + ph) * Math.cos(Y * f * 1.3 - Z * f) + 0.6 * Math.sin(Y * f * 2.3 + Z * f * 1.9 + ph) + 0.4 * Math.cos(X * f * 3.1 - Y * f * 2.7 + Z * f * 3.7 + ph));
      p.setXYZ(i, X * d * r * (sx || 1) + x, Y * d * r * (sy || 1) + y, Z * d * r * (sz || 1) + z); }
    g.computeVertexNormals(); return g;
  }
  function molGeo(T, k) {
    if (k === "o2") return merge(T, [sph(T, 0.33, -0.25, 0, 0), sph(T, 0.33, 0.25, 0, 0)]);
    if (k === "co2") return merge(T, [sph(T, 0.3, 0, 0, 0, 10), sph(T, 0.28, -0.52, 0, 0, 10), sph(T, 0.28, 0.52, 0, 0, 10)]);
    if (k === "hco3") return merge(T, [sph(T, 0.28, 0, 0, 0, 10), sph(T, 0.26, 0.5, 0, 0, 10), sph(T, 0.26, -0.25, 0.43, 0, 10), sph(T, 0.26, -0.25, -0.43, 0, 10)]);
    if (k === "bpg") return merge(T, [sph(T, 0.22, 0, 0, 0, 10), sph(T, 0.2, 0.32, 0.12, 0, 10), sph(T, 0.2, -0.32, 0.1, 0, 10), sph(T, 0.3, 0.62, -0.12, 0.1, 10), sph(T, 0.3, -0.6, -0.15, -0.1, 10)]);
    return sph(T, 0.45, 0, 0, 0, 12);
  }
  function rbcGeo(T, seg) { const pr = [], h = r => 0.5 * Math.sqrt(Math.max(0, 1 - r * r)) * (0.207 + 2.003 * r * r - 1.123 * r * r * r * r);
    for (let j = 0; j <= 12; j++) { const r = Math.sin(j / 12 * Math.PI / 2); pr.push(new T.Vector2(Math.max(0.001, r), h(r))); }
    for (let j = 11; j >= 0; j--) { const r = Math.sin(j / 12 * Math.PI / 2); pr.push(new T.Vector2(Math.max(0.001, r), -h(r))); }
    const g = new T.LatheGeometry(pr, seg || 18); g.computeVertexNormals(); return g; }
  function pool(T, par, geo, mat, max, ro) {
    const m = new T.InstancedMesh(geo, mat, Math.max(1, max)); m.count = 0; m.frustumCulled = false; m.instanceMatrix.setUsage(T.DynamicDrawUsage); if (ro != null) m.renderOrder = ro; par.add(m);
    return { m, k: 0, max: Math.max(1, max) };
  }
  function put(P, pos, s, q) { if (P.k >= P.max || s <= 0.0001) return; _v.s.set(s, s, s); _m[0].compose(pos, q || _q[7], _v.s); P.m.setMatrixAt(P.k++, _m[0]); }
  function putS(P, pos, sv, q) { if (P.k >= P.max) return; _m[0].compose(pos, q || _q[7], sv); P.m.setMatrixAt(P.k++, _m[0]); }
  function endP(P) { P.m.count = P.k; P.m.instanceMatrix.needsUpdate = true; if (P.m.instanceColor) P.m.instanceColor.needsUpdate = true; P.k = 0; }
  function colorize(P, T) { const c = new T.Color(1, 1, 1), n0 = P.m.count; P.m.count = P.max; for (let i = 0; i < P.max; i++) P.m.setColorAt(i, c); P.m.count = n0; }   // instanceColor се заделя по count
  function stream(P, paths, n, o) {
    o = o || {}; const R = RNG(o.seed || (n * 7 + paths.length * 13)), ph = new Float32Array(n), j = new Float32Array(n * 3), sp = new Float32Array(n);
    for (let i = 0; i < n; i++) { ph[i] = R(); j[3 * i] = R() * 2 - 1; j[3 * i + 1] = R() * 2 - 1; j[3 * i + 2] = R() * 2 - 1; sp[i] = 0.8 + 0.4 * R(); }
    return { P, paths, n, ph, j, sp, acc: 0, jit: o.jit || 0, size: o.size || 1, fade: o.fade == null ? 0.12 : o.fade, spin: o.spin == null ? 1 : o.spin };
  }
  function runS(S, cnt, speed, dt, t) {
    S.acc += dt * speed; const n = Math.min(S.n, Math.round(cnt)), v = _v[1], q = _q[1], e = _v.e, NP = S.paths.length;
    for (let i = 0; i < n; i++) {
      const u = (S.ph[i] + S.acc * S.sp[i]) % 1, pa = S.paths[i % NP]; pathAt(pa, u, v);
      if (S.jit) { const w = Math.sin(u * Math.PI); v.x += S.jit * S.j[3 * i] * w; v.y += S.jit * S.j[3 * i + 1] * w; v.z += S.jit * S.j[3 * i + 2] * w; }
      const f = S.fade > 0 ? Math.min(1, u / S.fade, (1 - u) / S.fade) : 1;
      e.set(S.j[3 * i] * 3 + t * S.spin * S.j[3 * i + 1], S.j[3 * i + 1] * 3 + t * S.spin * 0.7, S.j[3 * i + 2] * 3); q.setFromEuler(e);
      put(S.P, v, S.size * f, q);
    }
  }
  function stdOnly(o) { const r = Object.assign({}, o); ["clearcoat", "clearcoatRoughness", "sheen", "transmission"].forEach(k => delete r[k]); return r; }
  function physMat(T, hex, o, real) {
    o = o || {};
    if (!real) return new T.MeshStandardMaterial(Object.assign({ color: lin(T, hex), roughness: 0.7, metalness: 0 }, stdOnly(o)));
    return new T.MeshPhysicalMaterial(Object.assign({ color: lin(T, hex), roughness: 0.55, metalness: 0, clearcoat: LOW() ? 0.3 : 0.55, clearcoatRoughness: 0.3, envMapIntensity: 0.8 }, o));
  }
  // onBeforeCompile с уникален ключ (r128 иначе споделя програмата по текста на функцията)
  function obc(m, key, fn) { m.onBeforeCompile = fn; m.customProgramCacheKey = () => key; return m; }
  const NZ = "float nz=0.55*sin(dot(q,vec3(1.9,1.1,-0.7))+0.8*sin(dot(q,vec3(-0.6,2.3,1.4))))+0.3*sin(dot(q,vec3(1.3,-0.9,2.6))*1.7+0.7)+0.2*sin(dot(q,vec3(-2.1,0.4,1.7))*2.9+1.9);";
  const F = x => (+x).toFixed(4);
  // тъкан: шум по позиция (ms — мащаб, mot — сила); c.fres = [a0, a1] (прозрачност по Френел); c.op — uOp; c.str — напречна набразденост по x (саркомер)
  function tisM(T, hex, real, o, c) {
    c = c || {}; const m = physMat(T, hex, o, real), U = c.U || {};
    if (c.fres || c.op) { m.transparent = true; m.depthWrite = !!c.dw; }
    const key = "hbt" + JSON.stringify([c.ms || 1, c.mot == null ? 0.1 : c.mot, c.fres || 0, c.op ? 1 : 0, c.str || 0, c.gl ? 1 : 0, c.dw ? 1 : 0]);
    return obc(m, key, sh => {
      Object.assign(sh.uniforms, U);
      sh.vertexShader = sh.vertexShader.replace("#include <common>", "#include <common>\nvarying vec3 vOP;").replace("#include <begin_vertex>", "#include <begin_vertex>\nvOP=position;");
      sh.fragmentShader = sh.fragmentShader.replace("#include <common>", "#include <common>\nvarying vec3 vOP;" + (c.op ? "uniform float uOp;" : "") + (c.gl ? "uniform float uGl;uniform vec3 uGc;" : ""))
        .replace("#include <color_fragment>", `#include <color_fragment>\n{vec3 q=vOP*${F(c.ms || 1)};${NZ}diffuseColor.rgb*=1.0+${F(c.mot == null ? 0.1 : c.mot)}*nz;` +
          (c.str ? `float sa=fract(vOP.x/${F(c.str)});float ab=smoothstep(0.18,0.26,sa)*(1.0-smoothstep(0.74,0.82,sa));float zl=1.0-smoothstep(0.0,0.035,min(sa,1.0-sa));diffuseColor.rgb*=0.86+0.1*(1.0-ab)-0.22*zl+0.05*sin(vOP.y*9.0+vOP.z*7.0);` : "") + "}");
      if (c.gl) sh.fragmentShader = sh.fragmentShader.replace("#include <emissivemap_fragment>", "#include <emissivemap_fragment>\ntotalEmissiveRadiance+=uGc*uGl;");
      let dd = "";
      if (c.fres) dd += `{float fr=pow(1.0-abs(dot(normalize(vNormal),normalize(vViewPosition))),2.0);gl_FragColor.a*=mix(${F(c.fres[0])},${F(c.fres[1])},fr);}`;
      if (c.op) dd += "gl_FragColor.a*=uOp;";
      if (dd) sh.fragmentShader = sh.fragmentShader.replace("#include <dithering_fragment>", "#include <dithering_fragment>\n" + dd);
    });
  }
  function paintGeo(T, g, k) { // бяло с лек шум (цветът идва от материала или от инстанцията)
    const p = g.attributes.position, n = p.count, c = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i), f = 0.8 + 0.2 * Math.sin(x * 1.7 * k + y * 1.1 * k) * Math.cos(z * 1.3 * k - y * 0.8 * k); c[3 * i] = f; c[3 * i + 1] = f; c[3 * i + 2] = f; }
    g.setAttribute("color", new T.BufferAttribute(c, 3)); return g;
  }
  const ld = (ctx, T, url) => (typeof MK !== "undefined" && MK.loadMesh ? MK.loadMesh(T, url).then(g => (ctx.dead ? null : g.clone())) : Promise.reject(new Error("MK")));
  function scaleBar(T, len, label, size) {
    try { if (window.S1K && S1K.scale) return S1K.scale(T, len, label, { size: size || 0.4, th: len * 0.012 }); } catch (e) { /* без линийка */ }
    return null;
  }
  function lvl(ctx, G, key) { const g = new ctx.T.Group(); g.name = "lv_" + key; G.scene.add(g); ctx.LV[key] = { g, base: 1 }; return g; }
  function rrShape(T, w, h, r) { const s = new T.Shape(), x = -w / 2, y = -h / 2; s.moveTo(x + r, y); s.lineTo(x + w - r, y); s.quadraticCurveTo(x + w, y, x + w, y + r); s.lineTo(x + w, y + h - r); s.quadraticCurveTo(x + w, y + h, x + w - r, y + h); s.lineTo(x + r, y + h); s.quadraticCurveTo(x, y + h, x, y + h - r); s.lineTo(x, y + r); s.quadraticCurveTo(x, y, x + r, y); return s; }
  // цвят на Hb по сатурация (S в %): #7a1f4b → #e03131 (видима разлика между 70 и 97 %)
  function satCol(ctx, S, o) { return o.copy(ctx.cDeo).lerp(ctx.cOxy, clamp((S - 45) / 50, 0, 1)); }
  // реален модел на еритроцита (ORG "rbc", CC BY) → геометрия, нормализирана до радиус 1 (ос на симетрия по y)
  function rbcModel(ctx, T, cb) {
    if (!ctx.real || !(window.ORG && ORG.load)) return;
    ORG.load("rbc").then(o => {
      if (ctx.dead || !o) return; let mesh = null; o.traverse(x => { if (x.isMesh && !mesh) mesh = x; }); if (!mesh) return;
      const geo = mesh.geometry.clone(); geo.computeBoundingBox(); const bb = geo.boundingBox, sz = new T.Vector3(); bb.getSize(sz);
      if (sz.x < sz.y * 0.7) geo.rotateZ(Math.PI / 2); else if (sz.z < sz.y * 0.7) geo.rotateX(Math.PI / 2);
      geo.center(); geo.computeBoundingBox(); geo.boundingBox.getSize(sz); const s = 2 / Math.max(sz.x, sz.z); geo.scale(s, s, s); geo.computeVertexNormals();
      const nm = mesh.material && mesh.material.normalMap ? mesh.material.normalMap : null; if (nm) nm.userData.keep = 1;
      o.traverse(x => { if (x.isMesh && x.material && x.material.normalMap !== nm) x.material.dispose(); });
      cb(geo, nm);
    }).catch(e => { if (!ctx.dead) console.warn("hbcurve-3d: rbc", e && e.message); });
  }
  function rbcMat(T, real, nm) {
    const m = new (real ? T.MeshPhysicalMaterial : T.MeshStandardMaterial)(Object.assign({ color: 0xffffff, roughness: 0.46, metalness: 0, envMapIntensity: 0.8 }, real ? { clearcoat: LOW() ? 0.2 : 0.45, clearcoatRoughness: 0.35 } : {}));
    if (nm) { m.normalMap = nm; m.normalScale.set(0.7, 0.7); } return m;
  }

  // =====================================================================================
  // НИВО 1: ТЯЛО (1 ед. = 1 m × 3; седнала поза, лице +z, лявата страна x > 0) + панел с кривата (етап 7)
  // =====================================================================================
  const BS = 3;
  function buildBody(ctx, T, G) {
    const g = lvl(ctx, G, "body"), R = new T.Group(); R.scale.setScalar(BS); R.position.set(0, -0.19 * BS, -0.18 * BS); g.add(R); ctx.bR = R;
    ld(ctx, T, "m/patient.txt").then(geo => { if (geo) onBody(ctx, T, geo); }).catch(e => { if (!ctx.dead) console.warn("hbcurve-3d: body", e && e.message); });
    const lm = tisM(T, COL.lung, ctx.real, { roughness: 0.62, clearcoat: ctx.real ? 0.5 : 0, clearcoatRoughness: 0.3 }, { ms: 60, mot: 0.16 });
    const bm = tisM(T, COL.bron, ctx.real, { roughness: 0.5, clearcoat: ctx.real ? 0.4 : 0 }, { ms: 90, mot: 0.08 });
    [["m/bp_lungs.txt", lm, 0.5], ["m/bp_bronch.txt", bm, 0.6]].forEach(([u, m, ro]) => ld(ctx, T, u).then(geo => { if (!geo || ctx.dead) return; geo.computeVertexNormals(); const me = new T.Mesh(geo, m); me.renderOrder = ro; R.add(me); }).catch(e => { if (!ctx.dead) console.warn("hbcurve-3d:", u, e && e.message); }));
    // сърце: в „Реалистичен“ — сърцето от ЕКГ (makeRealHeart); в „Опростен“ — неравна форма
    const hg = new T.Group(); hg.position.set(0.018, 0.452, 0.03); hg.rotation.set(0.35, 0.5, -0.55); R.add(hg); ctx.heartG = hg;
    const simpleHeart = () => { const m = new T.Mesh(lumpy(T, 1, 0, 0, 0, 3, 0.05, 0.062, 0.045, 0.06), physMat(T, COL.heart, { roughness: 0.5 }, ctx.real)); m.renderOrder = 0.5; hg.add(m); };
    if (ctx.real && typeof makeRealHeart === "function") makeRealHeart(G).then(Hh => {
      if (ctx.dead || !Hh || !Hh.root) return; const root = Hh.root; root.parent && root.parent.remove(root); root.position.set(0, 0, 0); root.updateMatrixWorld(true);
      const bb = new T.Box3().setFromObject(root), c = bb.getCenter(new T.Vector3()), sz = bb.getSize(new T.Vector3()), k = 0.125 / Math.max(1e-6, Math.max(sz.x, sz.y, sz.z));
      const w = new T.Group(); w.scale.setScalar(k); root.position.copy(c).multiplyScalar(-1); w.add(root); hg.rotation.set(0.15, 0.25, -0.35); hg.add(w);
      root.traverse(o => { if (o.isMesh) o.renderOrder = 0.5; });
    }).catch(e => { if (!(e && e.dead) && !ctx.dead) { console.warn("hbcurve-3d: heart", e && e.message); simpleHeart(); } });
    else simpleHeart();
    buildPanel(ctx, T, g);
  }
  function skinMat(T, real, U) {
    const m = real ? new T.MeshPhysicalMaterial({ vertexColors: true, roughness: 0.56, clearcoat: LOW() ? 0 : 0.14, clearcoatRoughness: 0.5, envMapIntensity: 0.5, transparent: true, depthWrite: true })
      : new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.8, envMapIntensity: 0.2, transparent: true, depthWrite: true });
    return obc(m, "hbskin", sh => { Object.assign(sh.uniforms, U);
      sh.fragmentShader = sh.fragmentShader.replace("#include <common>", "#include <common>\nuniform float uOp;")
        .replace("#include <dithering_fragment>", "#include <dithering_fragment>\n{float fr=pow(1.0-abs(dot(normalize(vNormal),normalize(vViewPosition))),1.7);gl_FragColor.a=mix(uOp,0.95,fr);}"); });
  }
  function onBody(ctx, T, g) {
    if (ctx.dead) return; const R = ctx.bR, real = ctx.real, V = (x, y, z) => new T.Vector3(x, y, z);
    g.computeVertexNormals(); const P = g.attributes.position.array, n = P.length / 3;
    const avg = (flt, a, b) => { let sa = 0, sb = 0, c = 0; for (let i = 0; i < n; i++) { const x = P[3 * i], y = P[3 * i + 1], z = P[3 * i + 2]; if (flt(x, y, z)) { sa += a(x, y, z); sb += b(x, y, z); c++; } } return c ? [sa / c, sb / c] : null; };
    // --- кожа: полупрозрачна по Френел ---
    const U = ctx.skinU = { uOp: { value: real ? 0.3 : 0.38 } };
    const pre = new T.Mesh(g, new T.MeshBasicMaterial({ colorWrite: false, depthWrite: true, transparent: true, polygonOffset: true, polygonOffsetFactor: 1, polygonOffsetUnits: 2 })); pre.renderOrder = 2.5; R.add(pre);
    const sm = skinMat(T, real, U); sm.depthFunc = T.LessEqualDepth; const skin = new T.Mesh(g, sm); skin.renderOrder = 3; R.add(skin);
    // --- стол (моделът е седнал) ---
    {
      let yb = 9, yf = 9, zb = 9, zk = -9;
      for (let i = 0; i < n; i++) { const x = P[3 * i], y = P[3 * i + 1], z = P[3 * i + 2];
        if (y < yf) yf = y; if (Math.abs(x) < 0.2 && z > -0.16 && z < 0.14 && y < 0.15 && y < yb) yb = y;
        if (Math.abs(x) < 0.12 && y > 0.2 && y < 0.45 && z < zb) zb = z; if (Math.abs(x) < 0.25 && y > -0.05 && y < 0.25 && z > zk) zk = z; }
      const z0 = zb - 0.02, z1 = Math.min(zk - 0.05, z0 + 0.48), wS = 0.48, tS = 0.045, yS = yb - 0.004;
      const ex = { depth: tS, bevelEnabled: true, bevelThickness: 0.012, bevelSize: 0.012, bevelSegments: 3, curveSegments: 6 };
      const cm = physMat(T, 0x3d4248, { roughness: 0.78 }, real), lmt = physMat(T, 0x9aa1a8, { roughness: 0.32, metalness: 0.85 }, real), ch = new T.Group();
      const seat = new T.Mesh(new T.ExtrudeGeometry(rrShape(T, wS, z1 - z0, 0.05), ex), cm); seat.rotation.x = Math.PI / 2; seat.position.set(0, yS, (z0 + z1) / 2); ch.add(seat);
      const bH = 0.42, back = new T.Mesh(new T.ExtrudeGeometry(rrShape(T, wS * 0.92, bH, 0.05), Object.assign({}, ex, { depth: 0.035 })), cm); back.position.set(0, yS + 0.06 + bH / 2, z0 - 0.07); back.rotation.x = -0.12; ch.add(back);
      const lg = new T.CylinderGeometry(0.013, 0.011, 1, 12), hL = yS - tS - yf;
      [[-1, z0 + 0.04], [1, z0 + 0.04], [-1, z1 - 0.04], [1, z1 - 0.04]].forEach(([sx, z]) => { const l = new T.Mesh(lg, lmt); l.scale.y = hL; l.position.set(sx * (wS / 2 - 0.04), yf + hL / 2, z); ch.add(l); });
      [-1, 1].forEach(sx => { const p = new T.Mesh(lg, lmt); p.scale.y = 0.5; p.position.set(sx * (wS / 2 - 0.06), yS + 0.18, z0 - 0.055); ch.add(p); });
      ch.traverse(o => { if (o.isMesh) o.renderOrder = 1; }); R.add(ch);
    }
    // --- опорни оси от геометрията: бедра, подбедрици, ръце ---
    const thigh = s => [0.1, 0.2, 0.3].map(z0 => { const r = avg((x, y, z) => s * x > 0.035 && s * x < 0.22 && y > -0.02 && y < 0.24 && Math.abs(z - z0) < 0.02, x => x, (x, y) => y) || [s * 0.11, 0.11]; return V(r[0], r[1] + 0.005, z0); });
    const shin = s => [0.02, -0.16, -0.32, -0.46].map(y0 => { const r = avg((x, y, z) => s * x > 0.03 && s * x < 0.22 && z > 0.22 && Math.abs(y - y0) < 0.02, x => x, (x, y, z) => z) || [s * 0.11, 0.38]; return V(r[0], y0, r[1]); });
    const upArm = s => [0.58, 0.5, 0.42, 0.35].map(y0 => { const r = avg((x, y, z) => s * x > 0.15 && Math.abs(y - y0) < 0.02 && z < 0.12, x => x, (x, y, z) => z) || [s * 0.2, 0.01]; return V(r[0], y0, r[1]); });
    const foArm = s => [0.12, 0.22, 0.32].map(z0 => { const r = avg((x, y, z) => s * x > 0.17 && y > 0.08 && y < 0.34 && Math.abs(z - z0) < 0.02, x => x, (x, y) => y) || [s * 0.24, 0.2]; return V(r[0], r[1], z0); });
    let tip = V(-0.225, 0.12, 0.44), tz = -9; for (let i = 0; i < n; i++) { const x = P[3 * i], y = P[3 * i + 1], z = P[3 * i + 2]; if (x < -0.17 && y > 0.05 && y < 0.3 && z > tz) { tz = z; tip.set(x, y, z); } }
    // --- съдове: артерии (оксигенирана кръв) и вени (дезоксигенирана); полупрозрачни, с поток от „еритроцити“ ---
    const ARCH = [V(0.012, 0.47, 0.03), V(0.006, 0.52, 0.02), V(-0.004, 0.556, 0.0), V(-0.012, 0.54, -0.035), V(-0.014, 0.46, -0.05), V(-0.01, 0.3, -0.045), V(0, 0.17, -0.015)];
    const aP = [], vP = [], aT = [], vT = [], off = (pts, dx, dz) => pts.map(p => V(p.x + dx, p.y, p.z + dz));
    const add = (pts, r, s) => { const A = pts, Vn = off(pts, -0.014 * s, 0.012).reverse(); aT.push([A, r]); vT.push([Vn, r * 1.2]); aP.push(A); vP.push(Vn); };
    [-1, 1].forEach(s => {
      const th = thigh(s), sh = shin(s);
      add(ARCH.concat([V(s * 0.06, 0.135, 0.04), th[0], th[1], th[2], V(sh[0].x, 0.07, (th[2].z + sh[0].z) / 2 + 0.02), sh[1], sh[2], sh[3]]), 0.0062, s);
      const ua = upArm(s), fa = foArm(s), tp = s < 0 ? tip : V(-tip.x, tip.y, tip.z);
      add([ARCH[0], ARCH[1], V(s * 0.05, 0.585, 0.0), V(s * 0.15, 0.6, 0.0), ua[0], ua[1], ua[2], ua[3], fa[0], fa[1], fa[2], V(tp.x * 0.98, tp.y + 0.01, tp.z - 0.035)], 0.0045, s);
      add([ARCH[0], ARCH[1], V(s * 0.02, 0.6, 0.01), V(s * 0.026, 0.67, 0.005), V(s * 0.022, 0.75, -0.005)], 0.005, s);
    });
    const aorta = new T.TubeGeometry(new T.CatmullRomCurve3(ARCH), 40, 0.011, 10, false);
    const tube = L0 => L0.map(([p, r]) => new T.TubeGeometry(new T.CatmullRomCurve3(p, false, "centripetal"), Math.max(24, p.length * 8), r, 8, false));
    const pul = s => [V(0.004, 0.475, 0.04), V(0.0, 0.51, 0.03), V(s * 0.04, 0.515, 0.01), V(s * 0.075, 0.49, -0.005)];
    const paP = [pul(-1), pul(1)], pvP = paP.map(p => off(p, 0.0, -0.016).reverse());
    const am = physMat(T, COL.oxy, { roughness: 0.4, transparent: true, opacity: 0.5, depthWrite: false, emissive: lin(T, 0x5a0a0a), emissiveIntensity: 0.4 }, real);
    const vm = physMat(T, COL.deo, { roughness: 0.4, transparent: true, opacity: 0.5, depthWrite: false, emissive: lin(T, 0x2a0818), emissiveIntensity: 0.4 }, real);
    const aMesh = new T.Mesh(merge(T, [aorta].concat(tube(aT), paP.map(p => new T.TubeGeometry(new T.CatmullRomCurve3(off(p, 0, -0.016)), 20, 0.006, 8, false)))), am);
    const vMesh = new T.Mesh(merge(T, tube(vT).concat(paP.map(p => new T.TubeGeometry(new T.CatmullRomCurve3(p), 20, 0.007, 8, false)))), vm);
    aMesh.renderOrder = vMesh.renderOrder = 1.5; R.add(aMesh, vMesh);
    const k = ctx.low ? 0.6 : 1, rg = rbcGeo(T, 10), mA = physMat(T, 0xffffff, { roughness: 0.5 }, real), mV = physMat(T, 0xffffff, { roughness: 0.5 }, real);
    ctx.bp = { a: pool(T, R, rg, mA, Math.round(200 * k), 1), v: pool(T, R, rg.clone(), mV, Math.round(200 * k), 1) };
    ctx.bMat = { a: mA, v: mV };
    ctx.bS = {
      a: stream(ctx.bp.a, aP.map(p => mkPath(T, p, 80)), Math.round(150 * k), { size: 0.0055, jit: 0.002, seed: 3, fade: 0.04 }),
      v: stream(ctx.bp.v, vP.map(p => mkPath(T, p, 80)), Math.round(150 * k), { size: 0.0055, jit: 0.002, seed: 4, fade: 0.04 }),
      pa: stream(ctx.bp.v, paP.map(p => mkPath(T, p, 20)), Math.round(40 * k), { size: 0.0055, jit: 0.002, seed: 5, fade: 0.1 }),
      pv: stream(ctx.bp.a, pvP.map(p => mkPath(T, p, 20)), Math.round(40 * k), { size: 0.0055, jit: 0.002, seed: 6, fade: 0.1 })
    };
    // --- четириглав бедрен мускул (подмрежа на дясното бедро): светене ∝ V̇O₂ ---
    {
      const th = thigh(-1), I = g.index.array, inR = i => { const x = P[3 * i], y = P[3 * i + 1], z = P[3 * i + 2]; return x < -0.035 && x > -0.205 && y > -0.015 && y < 0.225 && z > 0.1 && z < 0.385; };
      const ax = z => { const f = clamp((z - 0.1) / 0.1, 0, 1.999), i = Math.floor(f), w = f - i; return [th[i].x + (th[i + 1].x - th[i].x) * w, th[i].y + (th[i + 1].y - th[i].y) * w]; };
      const map = new Int32Array(n).fill(-1), pos = [], idx = [];
      for (let f = 0; f < I.length; f += 3) { const a = I[f], b = I[f + 1], c = I[f + 2]; if (!(inR(a) && inR(b) && inR(c))) continue;
        [a, b, c].forEach(v => { if (map[v] < 0) { map[v] = pos.length / 3; const z = P[3 * v + 2], [cx, cy] = ax(z), s = 0.76 * Math.pow(Math.max(0.12, Math.sin(Math.PI * clamp((z - 0.1) / 0.285, 0, 1))), 0.45);
          pos.push(cx + (P[3 * v] - cx) * s, cy + (P[3 * v + 1] - cy) * s, z); } idx.push(map[v]); }); }
      if (idx.length) {
        const mg = new T.BufferGeometry(); mg.setAttribute("position", new T.Float32BufferAttribute(pos, 3)); mg.setIndex(idx); mg.computeVertexNormals();
        ctx.muscU = { uGl: { value: 0 }, uGc: { value: lin(T, 0x8a1a10) } };
        const mm = tisM(T, COL.musc, real, { roughness: 0.5, clearcoat: real ? 0.6 : 0, clearcoatRoughness: 0.25 }, { ms: 300, mot: 0.12, gl: true, U: ctx.muscU });
        const me = new T.Mesh(mg, mm); me.renderOrder = 0; R.add(me);
      }
      const ul = upArm(1); ctx.bA = { lungs: V(0.085, 0.57, 0.02), heart: V(0.03, 0.43, 0.07), art: V(-0.03, 0.665, 0.03), vein: ul[2].clone().add(V(0.01, 0, 0.02)), musc: V(th[1].x - 0.03, th[1].y + 0.05, th[1].z) };
    }
    if (ctx.msg) { ctx.msg.remove(); ctx.msg = null; }
  }
  function updBody(ctx, V, dt, t, i) {
    const pn = ctx.pan; pn.g.visible = i === 6; if (i === 6) updPanel(ctx, V);
    const B = ctx.bS; if (!B) return; const k = ctx.low ? 0.6 : 1, q = clamp(V.Qc / 5, 0.3, 2.5), dn = clamp(V.DO2 / 1000, 0.2, 2.2);
    satCol(ctx, V.SaO2, ctx.bMat.a.color); satCol(ctx, V.SvO2, ctx.bMat.v.color);
    runS(B.a, 110 * k * dn, 0.05 * q, dt, t); runS(B.v, 110 * k * dn, 0.04 * q, dt, t); runS(B.pa, 30 * k * q / 1.4, 0.18 * q, dt, t); runS(B.pv, 30 * k * q / 1.4, 0.18 * q, dt, t);
    endP(ctx.bp.a); endP(ctx.bp.v);
    if (ctx.muscU) ctx.muscU.uGl.value = clamp(V.VO2 / 250, 0.2, 3) * (0.16 + 0.1 * Math.sin(t * 2.4));
  }
  // ---------- 3D панел с кривата (етап 7) ----------
  const PW = 2.7, PHh = 2.1, X0 = -1.02, X1 = 1.18, Y0 = -0.74, Y1 = 0.84, NC = 64, PMAX = 120;
  const px = P => X0 + clamp(P, 0, PMAX) / PMAX * (X1 - X0), py = S => Y0 + clamp(S, 0, 100) / 100 * (Y1 - Y0);
  function tubeBuf(T, n, m) { const g = new T.BufferGeometry(), P = new Float32Array(n * m * 3), N = new Float32Array(n * m * 3), I = [];
    for (let i = 0; i < n - 1; i++) for (let j = 0; j < m; j++) { const a = i * m + j, b = i * m + (j + 1) % m, c = a + m, d = b + m; I.push(a, c, b, b, c, d); }
    g.setAttribute("position", new T.BufferAttribute(P, 3)); g.setAttribute("normal", new T.BufferAttribute(N, 3)); g.setIndex(I); g.userData.nm = [n, m]; return g; }
  function fillTube(g, xs, ys, z, rad) { const [n, m] = g.userData.nm, P = g.attributes.position.array, N = g.attributes.normal.array;
    for (let i = 0; i < n; i++) { const i0 = Math.max(0, i - 1), i1 = Math.min(n - 1, i + 1); let tx = xs[i1] - xs[i0], ty = ys[i1] - ys[i0]; const l = Math.hypot(tx, ty) || 1; tx /= l; ty /= l;
      for (let j = 0; j < m; j++) { const a = j / m * TAU, ca = Math.cos(a), sa = Math.sin(a), nx = -ty * ca, ny = tx * ca, nz = sa, o = 3 * (i * m + j);
        P[o] = xs[i] + rad * nx; P[o + 1] = ys[i] + rad * ny; P[o + 2] = z + rad * nz; N[o] = nx; N[o + 1] = ny; N[o + 2] = nz; } }
    g.attributes.position.needsUpdate = true; g.attributes.normal.needsUpdate = true; g.computeBoundingSphere(); }
  function buildPanel(ctx, T, g) {
    const real = ctx.real, P = new T.Group(); P.position.set(2.8, 0.25, 0.3); P.rotation.y = -0.12; g.add(P);
    const ex = { depth: 0.04, bevelEnabled: true, bevelThickness: 0.015, bevelSize: 0.015, bevelSegments: 2, curveSegments: 6 };
    const bd = new T.Mesh(new T.ExtrudeGeometry(rrShape(T, PW, PHh, 0.08), ex), physMat(T, COL.board, { roughness: 0.45, clearcoat: real ? 0.5 : 0, envMapIntensity: 0.4 }, real)); bd.position.z = -0.06; P.add(bd);
    // мрежа и надписи по осите (само числа и мерни единици)
    const cw = 1024, chh = Math.round(cw * PHh / PW), cv = document.createElement("canvas"); cv.width = cw; cv.height = chh; const c2 = cv.getContext("2d");
    const U = x => (x + PW / 2) / PW * cw, Vy = y => (PHh / 2 - y) / PHh * chh;
    c2.clearRect(0, 0, cw, chh); c2.lineWidth = 2;
    for (let p = 0; p <= PMAX; p += 20) { c2.strokeStyle = p ? "rgba(255,255,255,0.10)" : "rgba(255,255,255,0.55)"; c2.beginPath(); c2.moveTo(U(px(p)), Vy(Y0)); c2.lineTo(U(px(p)), Vy(Y1)); c2.stroke(); }
    for (let s = 0; s <= 100; s += 25) { c2.strokeStyle = s ? "rgba(255,255,255,0.10)" : "rgba(255,255,255,0.55)"; c2.beginPath(); c2.moveTo(U(X0), Vy(py(s))); c2.lineTo(U(X1), Vy(py(s))); c2.stroke(); }
    c2.fillStyle = "#ced4da"; c2.font = "600 34px Commissioner, sans-serif"; c2.textAlign = "center"; c2.textBaseline = "top";
    for (let p = 0; p <= PMAX; p += 20) c2.fillText(String(p), U(px(p)), Vy(Y0) + 10);
    c2.textAlign = "right"; c2.textBaseline = "middle"; for (let s = 0; s <= 100; s += 25) c2.fillText(String(s), U(X0) - 12, Vy(py(s)));
    c2.font = "600 36px Commissioner, sans-serif"; c2.textAlign = "center"; c2.textBaseline = "bottom"; c2.fillText("PO₂, mmHg", U((X0 + X1) / 2), chh - 8);
    c2.save(); c2.translate(30, Vy((Y0 + Y1) / 2)); c2.rotate(-Math.PI / 2); c2.textBaseline = "top"; c2.fillText("SO₂, %", 0, 0); c2.restore();
    const tx = new T.CanvasTexture(cv); tx.anisotropy = 4; if (T.sRGBEncoding) tx.encoding = T.sRGBEncoding;
    const gp = new T.Mesh(new T.PlaneGeometry(PW, PHh), new T.MeshBasicMaterial({ map: tx, transparent: true, depthWrite: false, toneMapped: false })); gp.position.z = 0.002; gp.renderOrder = 2; P.add(gp);
    // криви (лента-тръба), точки, P50, стрелка avO₂
    const cm = c => physMat(T, c, { roughness: 0.35, clearcoat: real ? 0.6 : 0, emissive: lin(T, c), emissiveIntensity: 0.25 }, real);
    const gc = tubeBuf(T, NC, 8), gn = tubeBuf(T, NC, 6), mc = new T.Mesh(gc, cm(COL.oxy)), mn = new T.Mesh(gn, cm(COL.norm)); mc.frustumCulled = mn.frustumCulled = false; P.add(mc, mn);
    const sp = new T.SphereGeometry(1, 20, 14), pa = new T.Mesh(sp, cm(COL.apt)), pv = new T.Mesh(sp, cm(COL.deo)), p5 = new T.Mesh(sp, cm(COL.p50)); [pa, pv].forEach(m => m.scale.setScalar(0.06)); p5.scale.setScalar(0.04);
    const cyl = new T.CylinderGeometry(1, 1, 1, 10).translate(0, 0.5, 0), l5 = new T.Mesh(cyl, p5.material); l5.scale.set(0.009, 1, 0.009);
    const am = cm(COL.av), ash = new T.Mesh(cyl, am), ahd = new T.Mesh(new T.ConeGeometry(1, 1, 16).translate(0, 0.5, 0), am), arr = new T.Group(); arr.add(ash, ahd);
    P.add(pa, pv, p5, l5, arr);
    ctx.pan = { g: P, gc, gn, pa, pv, p5, l5, arr, ash, ahd, xs: new Float32Array(NC), ys: new Float32Array(NC), k5: new Float64Array(5).fill(-1), nKey: "" };
    P.visible = false;
  }
  function satAt(ctx, P, V, norm) {
    const M = window.__M && window.__M[ID];
    if (M && M.sat) { try { if (norm) { ctx.p0 = ctx.p0 || (M.params0 ? M.params0() : null); if (ctx.p0) return M.sat(P, ctx.p0, null, "a"); } else if (V.p) return M.sat(P, V.p, null, "a"); } catch (e) { /* резервна крива */ } }
    const p50 = norm ? 26.8 : V.P50, n = norm ? 2.7 : V.nH, top = norm ? 100 : clamp(100 * V.cap / Math.max(1, 1.34 * V.Hb), 0, 100), a = Math.pow(Math.max(0, P) / p50, n);
    return top * a / (1 + a);
  }
  function ck5(K, j, x) { if (Math.abs(K[j] - x) > 1e-3) { K[j] = x; return true; } return false; }
  function updPanel(ctx, V) {
    const pn = ctx.pan, xs = pn.xs, ys = pn.ys, M = window.__M && window.__M[ID];
    const K = pn.k5; let ch = ck5(K, 0, V.P50); ch = ck5(K, 1, V.nH) || ch; ch = ck5(K, 2, V.cap) || ch; ch = ck5(K, 3, V.Hb) || ch; ch = ck5(K, 4, M ? 1 : 0) || ch;
    if (ch) { for (let i = 0; i < NC; i++) { const P = i / (NC - 1) * PMAX; xs[i] = px(P); ys[i] = py(satAt(ctx, P, V, false)); } fillTube(pn.gc, xs, ys, 0.03, 0.022); }
    const nk = M ? "m" : "h"; if (nk !== pn.nKey) { pn.nKey = nk; for (let i = 0; i < NC; i++) { const P = i / (NC - 1) * PMAX; xs[i] = px(P); ys[i] = py(satAt(ctx, P, V, true)); } fillTube(pn.gn, xs, ys, 0.012, 0.034); }
    pn.pa.position.set(px(V.PaO2), py(V.SaO2), 0.05); pn.pv.position.set(px(V.PvO2), py(V.SvO2), 0.05);
    const half = 0.5 * clamp(100 * V.cap / Math.max(1, 1.34 * V.Hb), 0, 100);
    pn.p5.position.set(px(V.P50), py(half), 0.05); pn.l5.position.set(px(V.P50), Y0, 0.04); pn.l5.scale.y = Math.max(0.001, py(half) - Y0);
    // стрелка avO₂: от артериалната към венозната точка
    const a = _v[2].copy(pn.pa.position), b = _v[3].copy(pn.pv.position), d = _v[4].subVectors(b, a); let len = d.length();
    const ok = len > 0.12; pn.arr.visible = ok;
    if (ok) { d.multiplyScalar(1 / len); a.addScaledVector(d, 0.075); len -= 0.15; const hl = Math.min(0.12, len * 0.4), sl = Math.max(0.001, len - hl);
      pn.arr.position.set(a.x, a.y, 0.08); pn.arr.quaternion.setFromUnitVectors(_v.Y, d); pn.ash.scale.set(0.014, sl, 0.014); pn.ahd.position.y = sl; pn.ahd.scale.set(0.04, hl, 0.04); }
  }

  // =====================================================================================
  // НИВО 2: АЛВЕОЛА (1 ед. = 10 µm): разрез през алвеоларна торбичка, капиляри по стената, еритроцити
  // =====================================================================================
  const AR = 10, ATH = 0.55, ACR = 0.42;
  function cup(T, R, th, m, g, pos, s) {
    const grp = new T.Group(); grp.position.set(pos[0], pos[1], pos[2]); grp.scale.setScalar(s || 1); g.add(grp);
    const lo = LOW(), seg = lo ? 40 : 64;
    const o = new T.SphereGeometry(R + th, seg, seg >> 1, 0, TAU, 0, Math.PI / 2); o.rotateX(-Math.PI / 2);
    const inn = new T.SphereGeometry(R, seg, seg >> 1, 0, TAU, 0, Math.PI / 2); inn.rotateX(-Math.PI / 2); { const ix = inn.index.array; for (let i = 0; i < ix.length; i += 3) { const t0 = ix[i]; ix[i] = ix[i + 2]; ix[i + 2] = t0; } inn.computeVertexNormals(); const nn = inn.attributes.normal; for (let i = 0; i < nn.count; i++) nn.setXYZ(i, -nn.getX(i), -nn.getY(i), -nn.getZ(i)); }
    const rim = new T.RingGeometry(R, R + th, seg, 1);
    [o, inn, rim].forEach(geo => { const me = new T.Mesh(geo, m); me.renderOrder = 1; grp.add(me); });
    return grp;
  }
  function buildAlv(ctx, T, G) {
    const g = lvl(ctx, G, "alv"), real = ctx.real, k = ctx.low ? 0.6 : 1, Rn = RNG(21), V = (x, y, z) => new T.Vector3(x, y, z);
    const wm = tisM(T, COL.alv, real, { roughness: 0.55, clearcoat: real ? 0.6 : 0, clearcoatRoughness: 0.25, side: T.DoubleSide }, { ms: 0.9, mot: 0.18 });
    cup(T, AR, ATH, wm, g, [0, 0, 0], 1);
    [[-19.6, 3, -2.5, 0.92], [19.2, -2, -2, 0.95], [2, 19.5, -3, 0.9], [-4, -19.6, -2.5, 0.88], [-15, -15, -6, 0.8], [15, 15, -6, 0.82]].forEach(a => cup(T, AR, ATH, wm, g, a, a[3]));
    // капилярна мрежа по вътрешната повърхност (изпъква в лумена)
    const dirA = (a, b) => V(Math.sin(a) * Math.cos(b), Math.sin(a) * Math.sin(b), -Math.cos(a));
    const arc = (a, b, rr) => { const pts = []; for (let i = 0; i <= 24; i++) { const u = i / 24, p = _v[0].copy(a).multiplyScalar(1 - u).addScaledVector(b, u).normalize(); pts.push(p.clone().multiplyScalar(rr)); } return pts; };
    const R0 = AR - 0.12, main = arc(V(-0.9, -0.3, -0.3).normalize(), V(0.9, -0.3, -0.3).normalize(), R0), arcs = [main];
    for (let j = 0; j < 7; j++) { const a = dirA(0.35 + 1.0 * Rn(), Rn() * TAU); let b; do { b = dirA(0.35 + 1.0 * Rn(), Rn() * TAU); } while (a.dot(b) > 0.3); arcs.push(arc(a, b, R0)); }
    const tubes = arcs.map(p => new T.TubeGeometry(new T.CatmullRomCurve3(p), 60, ACR, ctx.low ? 10 : 14, false));
    const em = tisM(T, COL.endo, real, { roughness: 0.45, clearcoat: real ? 0.5 : 0, side: T.DoubleSide }, { ms: 2.5, mot: 0.12, fres: [0.22, 0.85] });
    const cm = new T.Mesh(merge(T, tubes), em); cm.renderOrder = 3; g.add(cm);
    ctx.aPa = arcs.map(p => mkPath(T, p, 0));
    // еритроцити (процедурни; в „Реалистичен“ — модел cell_rbc)
    const NM = Math.round(30 * k), NO = Math.round(9 * k), NT = NM + NO * (arcs.length - 1);
    ctx.aRbc = pool(T, g, rbcGeo(T), rbcMat(T, real, null), NT, 2); colorize(ctx.aRbc, T);
    ctx.aRph = new Float32Array(NT); for (let i = 0; i < NT; i++) ctx.aRph[i] = i < NM ? i / NM : ((i - NM) % NO) / NO + 0.1 * Rn(); ctx.aNM = NM; ctx.aNO = NO; ctx.aAcc = 0;
    rbcModel(ctx, T, (geo, nm) => { const P = ctx.aRbc.m, og = P.geometry, om = P.material; P.geometry = geo; P.material = rbcMat(T, real, nm); og.dispose(); om.dispose(); });
    // O₂: от лумена към капилярите; CO₂ — обратно
    const op = [], cp = [];
    for (let j = 0; j < 18; j++) { const a = V((Rn() - 0.5) * 10, (Rn() - 0.3) * 8, -2 - Rn() * 5), u = j < 12 ? Rn() : Rn(), pa = j < 12 ? ctx.aPa[0] : ctx.aPa[1 + (j % (arcs.length - 1))], b = pathAt(pa, 0.08 + 0.84 * u, V(0, 0, 0)), m = a.clone().lerp(b, 0.6).add(V(0, 0.8, 0.5));
      op.push(mkPath(T, [a, m, b.clone().multiplyScalar(1.0)], 12)); cp.push(mkPath(T, [b.clone(), m.clone().add(V(1, 0.5, 0.8)), a.clone().add(V(0.5, -1, 1))], 12)); }
    const om2 = physMat(T, COL.o2, { roughness: 0.35 }, real), oc2 = physMat(T, COL.co2, { roughness: 0.35 }, real);
    ctx.aP = { o2: pool(T, g, molGeo(T, "o2"), om2, Math.round(90 * k), 4), co2: pool(T, g, molGeo(T, "co2"), oc2, Math.round(60 * k), 4) };
    ctx.aS = { o2: stream(ctx.aP.o2, op, Math.round(90 * k), { size: 0.42, jit: 0.4, seed: 31, fade: 0.1 }), co2: stream(ctx.aP.co2, cp, Math.round(60 * k), { size: 0.42, jit: 0.4, seed: 32, fade: 0.1 }) };
    const sc = scaleBar(T, 5, "50 µm", 1.6); if (sc) { sc.position.set(5, -9.5, 3); g.add(sc); }
    ctx.aA = { alv: V(-1.5, 2.5, -6), cap: pathAt(ctx.aPa[0], 0.72, V(0, 0, 0)).add(V(0, -0.6, 0.4)), o2: op[0] ? pathAt(op[0], 0.4, V(0, 0, 0)) : V(0, 0, -3), rbc: V(0, 0, 0) };
  }
  function updAlv(ctx, V, dt, t) {
    const q = clamp(V.Qc / 5, 0.3, 2.5), P = ctx.aRbc, v = _v[2], w = _v[3], sv = _v.s, c = _v.c; ctx.aAcc += dt * 0.035 * q;
    for (let i = 0; i < P.max; i++) {
      const ai = i < ctx.aNM ? 0 : 1 + Math.floor((i - ctx.aNM) / ctx.aNO), pa = ctx.aPa[ai]; if (!pa) break;
      const u = fr(ctx.aRph[i] + ctx.aAcc * (ai ? 0.8 : 1)); pathAt(pa, u, v); pathAt(pa, Math.min(1, u + 0.01), w); w.sub(v); if (w.lengthSq() < 1e-8) w.set(1, 0, 0); w.normalize();
      _q[2].setFromUnitVectors(_v.Y, w); const f = Math.min(1, u / 0.05, (1 - u) / 0.05); sv.set(0.38 * f, 0.4 * f, 0.38 * f); putS(P, v, sv, _q[2]);
      satCol(ctx, V.SvO2 + (V.SaO2 - V.SvO2) * (1 - Math.exp(-u / 0.15)), c); P.m.setColorAt(P.k - 1 < 0 ? 0 : P.k - 1, c);
      if (i === 3) ctx.aA.rbc.copy(v);
    }
    endP(P);
    const k = ctx.low ? 0.6 : 1;
    runS(ctx.aS.o2, 60 * k * clamp(V.PaO2 / 95, 0.1, 1.5), 0.22, dt, t); runS(ctx.aS.co2, 30 * k * clamp(V.avCO2 / 4, 0, 2), 0.2, dt, t);
    endP(ctx.aP.o2); endP(ctx.aP.co2);
  }

  // =====================================================================================
  // НИВО 3: ЕРИТРОЦИТ (1 ед. = 1 µm): профил Evans–Fung, изрязан квадрант (разрезите с дебелина на мембраната)
  // =====================================================================================
  const RR = 3.91, MTH = 0.07, PH0 = Math.PI / 4, PH1 = 7 * Math.PI / 4;
  const fH = x => 0.5 * RR * Math.sqrt(Math.max(0, 1 - x * x)) * (0.207 + 2.003 * x * x - 1.123 * x * x * x * x);
  function rbcProfile(T) {
    const N = 30, out = [];
    for (let i = 0; i <= N; i++) { const x = Math.sin(i / N * Math.PI / 2); out.push([RR * x, fH(x)]); }
    for (let i = N - 1; i >= 0; i--) { const x = Math.sin(i / N * Math.PI / 2); out.push([RR * x, -fH(x)]); }
    const inn = out.map((p, i) => { const a = out[Math.max(0, i - 1)], b = out[Math.min(out.length - 1, i + 1)]; let tx = b[0] - a[0], ty = b[1] - a[1]; const l = Math.hypot(tx, ty) || 1; tx /= l; ty /= l;
      let nx = ty, ny = -tx; if (i === 0) { nx = 0; ny = -1; } if (i === out.length - 1) { nx = 0; ny = 1; } return [Math.max(0, p[0] + nx * MTH), p[1] + ny * MTH]; });
    return { out, inn };
  }
  const rbcPos = (x, y, ph, o) => o.set(RR * x * Math.sin(ph), y, RR * x * Math.cos(ph));
  function buildRbc(ctx, T, G) {
    const g = lvl(ctx, G, "rbc"), real = ctx.real, k = ctx.low ? 0.55 : 1, Rn = RNG(51), V = (x, y, z) => new T.Vector3(x, y, z);
    const { out, inn } = rbcProfile(T), pts = out.concat(inn.slice().reverse()).map(p => new T.Vector2(Math.max(0.0005, p[0]), p[1]));
    const mm = tisM(T, COL.mem, real, { roughness: 0.5, clearcoat: real ? 0.5 : 0, clearcoatRoughness: 0.3, side: T.DoubleSide }, { ms: 4.5, mot: 0.17 });
    const shell = new T.LatheGeometry(pts, ctx.low ? 40 : 60, PH0, PH1 - PH0); shell.computeVertexNormals(); const sm = new T.Mesh(shell, mm); sm.renderOrder = 2; g.add(sm);
    const shp = new T.Shape(); shp.moveTo(out[0][0], out[0][1]); out.forEach(p => shp.lineTo(p[0], p[1])); inn.slice().reverse().forEach(p => shp.lineTo(p[0], p[1]));
    const capM = tisM(T, 0xe0704f, real, { roughness: 0.5, side: T.DoubleSide }, { ms: 6, mot: 0.08 });
    [PH0, PH1].forEach(ph => { const c = new T.Mesh(new T.ShapeGeometry(shp), capM); c.rotation.y = ph - Math.PI / 2; c.renderOrder = 2; g.add(c); });
    // капилярна стена (задната половина)
    const cw = new T.CylinderGeometry(5.4, 5.4, 26, 48, 1, true, 1.3, TAU - 2.6); cw.rotateZ(Math.PI / 2);
    const em = tisM(T, COL.endo, real, { roughness: 0.5, clearcoat: real ? 0.4 : 0, side: T.DoubleSide }, { ms: 0.8, mot: 0.2, fres: [0.2, 0.78] });
    const cwm = new T.Mesh(cw, em); cwm.renderOrder = 3; g.add(cwm);
    // Hb (символни): обем в запазените ¾, сгъстени към разрезите (само те се виждат)
    const NH = Math.round(760 * k), hp = new Float32Array(NH * 4), rank = new Float32Array(NH);
    for (let i = 0; i < NH; i++) { const x = 0.96 * Math.sqrt(Rn()), side = Rn() < 0.5, ph = Rn() < 0.62 ? (side ? PH0 + 0.04 + 0.5 * Rn() : PH1 - 0.04 - 0.5 * Rn()) : PH0 + 0.04 + (PH1 - PH0 - 0.08) * Rn();
      const hm = Math.max(0.02, fH(x) - MTH - 0.15), y = (Rn() * 2 - 1) * hm; rbcPos(x, y, ph, _v[0]); hp[4 * i] = _v[0].x; hp[4 * i + 1] = _v[0].y; hp[4 * i + 2] = _v[0].z; hp[4 * i + 3] = Rn() * TAU; rank[i] = Rn(); }
    const hg = paintGeo(T, lumpy(T, 1, 0, 0, 0, 7, 1, 0.9, 1, 0.12, ctx.low ? 10 : 12), 2.5);
    const hm = new (real ? T.MeshPhysicalMaterial : T.MeshStandardMaterial)(Object.assign({ color: 0xffffff, vertexColors: true, roughness: 0.5, metalness: 0 }, real ? { clearcoat: 0.3, clearcoatRoughness: 0.4 } : {}));
    ctx.rHb = pool(T, g, hg, hm, NH, 1); colorize(ctx.rHb, T); ctx.rHp = hp; ctx.rRank = rank; ctx.rS = 97;
    // точки по разрезите: вход през мембраната, карбоанхидраза, AE1, Hb близо до разреза
    const near = []; for (let i = 0; i < NH && near.length < 40; i++) { const ph = Math.atan2(hp[4 * i], hp[4 * i + 2]), a = ph < 0 ? ph + TAU : ph; if (Math.min(Math.abs(a - PH0), Math.abs(a - PH1)) < 0.18 && Math.hypot(hp[4 * i], hp[4 * i + 2]) > 1.5) near.push(V(hp[4 * i], hp[4 * i + 1], hp[4 * i + 2])); }
    const cut = j => (j % 2 ? PH0 + 0.12 + 0.18 * Rn() : PH1 - 0.12 - 0.18 * Rn());
    const AE = [PH0 + 0.32, PH1 - 0.32, PH0 + 0.8, PH1 - 0.8].map(ph => rbcPos(1.0, 0, ph, V(0, 0, 0)));
    const aem = physMat(T, COL.ae1, { roughness: 0.5, clearcoat: real ? 0.4 : 0, emissive: lin(T, COL.ae1), emissiveIntensity: 0.15 }, real), aeG = new T.Group(); g.add(aeG); ctx.rAE = aeG;
    AE.forEach((p, j) => { const m = new T.Mesh(lumpy(T, 1, 0, 0, 0, 11 + j, 0.3, 0.36, 0.42, 0.12, 14), aem); m.position.copy(p); m.lookAt(0, 0, 0); m.renderOrder = 2; aeG.add(m); });
    const outer = (ph, r, y) => rbcPos(r / RR, y, ph, V(0, 0, 0)), P2 = [], O2out = [], CO2 = [], HCO = [], CL = [], HP = [], CAR = [];
    for (let j = 0; j < 12; j++) { const ph = cut(j), hb = near[j % Math.max(1, near.length)] || V(2, 0, 0);
      // этап 3: O₂ от плазмата над клетката → през горната мембрана → към Hb
      const xm = 0.55 + 0.35 * Rn(); P2.push(mkPath(T, [rbcPos(xm, fH(xm) + 2.2 + Rn(), ph, V(0, 0, 0)), rbcPos(xm, fH(xm) + 0.05, ph, V(0, 0, 0)), hb], 10));
      O2out.push(mkPath(T, [hb.clone(), outer(ph, RR - 0.1, 0.1), outer(ph + 0.1, RR + 2.4, -0.4 + 0.8 * Rn())], 10));
      const ca = outer(ph, RR * 0.7, (Rn() - 0.5) * 0.6), ae = AE[j % 4], inP = outer(ph, RR * 0.78, (Rn() - 0.5) * 0.8);
      CO2.push(mkPath(T, [outer(ph - 0.05, RR + 2.6, -1.2 + 0.6 * Rn()), outer(ph, RR, 0), ca], 10));
      HCO.push(mkPath(T, [ca.clone(), ae.clone().multiplyScalar(0.92), ae.clone().multiplyScalar(1.08), ae.clone().multiplyScalar(1.6).add(V(0, 0.8 + Rn(), 0))], 10));
      CL.push(mkPath(T, [ae.clone().multiplyScalar(1.6).add(V(0, -1 - Rn(), 0)), ae.clone().multiplyScalar(1.08), ae.clone().multiplyScalar(0.9), inP], 10));
      HP.push(mkPath(T, [ca.clone(), ca.clone().lerp(hb, 0.5).add(V(0, 0.2, 0)), hb.clone()], 8));
      CAR.push(mkPath(T, [outer(ph + 0.06, RR + 2.6, 0.6 + 0.5 * Rn()), outer(ph, RR, 0.15), hb.clone()], 10)); }
    const mt = c => physMat(T, c, { roughness: 0.35, clearcoat: real ? 0.5 : 0 }, real);
    ctx.rP = { o2: pool(T, g, molGeo(T, "o2"), mt(COL.o2), Math.round(110 * k), 4), co2: pool(T, g, molGeo(T, "co2"), mt(COL.co2), Math.round(60 * k), 4),
      hco: pool(T, g, molGeo(T, "hco3"), mt(COL.co2), Math.round(40 * k), 4), cl: pool(T, g, sph(T, 0.5, 0, 0, 0, 14), mt(COL.cl), Math.round(40 * k), 4),
      h: pool(T, g, sph(T, 0.5, 0, 0, 0, 10), mt(COL.h), Math.round(60 * k), 4), bpg: pool(T, g, molGeo(T, "bpg"), mt(COL.bpg), Math.round(70 * k), 4) };
    ctx.rS2 = {
      o2in: stream(ctx.rP.o2, P2, 24, { size: 0.2, jit: 0.1, seed: 61 }), o2out: stream(ctx.rP.o2, O2out, 30, { size: 0.2, jit: 0.1, seed: 62 }),
      co2: stream(ctx.rP.co2, CO2, 30, { size: 0.2, jit: 0.08, seed: 63 }), car: stream(ctx.rP.co2, CAR, 24, { size: 0.2, jit: 0.08, seed: 64 }),
      hco: stream(ctx.rP.hco, HCO, 30, { size: 0.2, jit: 0.08, seed: 65 }), cl: stream(ctx.rP.cl, CL, 30, { size: 0.26, jit: 0.08, seed: 66 }),
      h: stream(ctx.rP.h, HP, 30, { size: 0.15, jit: 0.06, seed: 67 })
    };
    // разтворен O₂ в плазмата (∝ dO2) и 2,3-BPG в клетката (∝ p.BPG)
    const NP = 90, pp = new Float32Array(NP * 3); for (let i = 0; i < NP; i++) { let x, y, z, ok = false; while (!ok) { x = (Rn() - 0.5) * 20; y = (Rn() - 0.5) * 8; z = -4.6 + Rn() * 7.5; const r = Math.hypot(x, z); ok = Math.hypot(y, z) < 5.1 && (r > RR + 0.35 || Math.abs(y) > fH(Math.min(1, r / RR)) + 0.35); } pp[3 * i] = x; pp[3 * i + 1] = y; pp[3 * i + 2] = z; }
    ctx.rPl = pp; const NB = 70, bp = new Float32Array(NB * 3); for (let i = 0; i < NB; i++) { const j = Math.floor(Rn() * NH); bp[3 * i] = hp[4 * j] * 0.97 + 0.12; bp[3 * i + 1] = hp[4 * j + 1] * 0.8; bp[3 * i + 2] = hp[4 * j + 2] * 0.97 + 0.1; } ctx.rBp = bp;
    const sc = scaleBar(T, 2, "2 µm", 0.55); if (sc) { sc.position.set(2.6, -2.2, 2.6); g.add(sc); }
    ctx.rA = { mem: rbcPos(0.55, fH(0.55) + 0.05, PH0 + 0.5, V(0, 0, 0)), hb: near[2] ? near[2].clone() : V(2, 0, 1), bpg: V(0, 0, 0), o2: V(0, 0, 0), co2: CO2[0] ? pathAt(CO2[0], 0.2, V(0, 0, 0)) : V(4, 0, 2),
      hco: HCO[1] ? pathAt(HCO[1], 0.85, V(0, 0, 0)) : V(4, 1, 2), cl: CL[0] ? pathAt(CL[0], 0.15, V(0, 0, 0)) : V(4, -1, 2), ae: AE[0].clone().multiplyScalar(1.1), deo: near[5] ? near[5].clone() : V(-2, 0, 1) };
  }
  function updRbc(ctx, V, dt, t, i) {
    const hald = i === 5, S = hald ? V.SvO2 : V.SaO2, k = ctx.low ? 0.55 : 1; ctx.rS += (S - ctx.rS) * Math.min(1, dt * 1.5);
    const P = ctx.rHb, hp = ctx.rHp, N = P.max, so = clamp(ctx.rS / 100, 0, 1) * N, v = _v[2], q = _q[2], e = _v.e, c = _v.c;
    const nHb = Math.round(N * clamp(V.Hb / 15, 0.4, 1.4));   // брой ∝ p.Hb (до запълване)
    for (let j = 0; j < Math.min(N, nHb); j++) { const ph = hp[4 * j + 3]; v.set(hp[4 * j] + 0.035 * Math.sin(t * 1.3 + ph), hp[4 * j + 1] + 0.03 * Math.cos(t * 1.1 + ph * 2), hp[4 * j + 2] + 0.035 * Math.sin(t * 0.9 + ph * 3));
      e.set(ph + t * 0.2, ph * 2, ph * 3); q.setFromEuler(e); put(P, v, 0.15, q);
      c.copy(ctx.cDeo).lerp(ctx.cOxy, clamp(so - ctx.rRank[j] * N, 0, 1)); P.m.setColorAt(P.k - 1, c); }
    endP(P);
    const R = ctx.rS2, Pp = ctx.rP; ctx.rAE.visible = hald;
    if (!hald) {
      const nd = Math.round(clamp(V.dO2 / 0.285, 0, 3) * 26 * k), pp = ctx.rPl;
      for (let j = 0; j < Math.min(nd, pp.length / 3); j++) { v.set(pp[3 * j] + 0.25 * Math.sin(t * 0.7 + j), pp[3 * j + 1] + 0.2 * Math.cos(t * 0.6 + j * 1.3), pp[3 * j + 2] + 0.2 * Math.sin(t * 0.5 + j * 2.1)); e.set(j, t * 0.5 + j, 0); q.setFromEuler(e); put(Pp.o2, v, 0.2, q); }
      runS(R.o2in, 14 * k * clamp(V.dO2 / 0.285, 0, 2.5), 0.16, dt, t);
      const nb = Math.round(clamp(V.BPG / 5, 0, 2) * 30 * k), bp = ctx.rBp;
      for (let j = 0; j < Math.min(nb, bp.length / 3); j++) { v.set(bp[3 * j] + 0.05 * Math.sin(t * 1.7 + j), bp[3 * j + 1] + 0.04 * Math.cos(t * 1.4 + j), bp[3 * j + 2]); e.set(j, t + j, 0); q.setFromEuler(e); put(Pp.bpg, v, 0.16, q); if (j === 0) ctx.rA.bpg.copy(v); }
    } else {
      const nc = clamp(V.avCO2 / 4, 0, 2.5) * 16 * k;
      runS(R.co2, nc, 0.14, dt, t); runS(R.hco, nc, 0.12, dt, t); runS(R.cl, nc, 0.12, dt, t); runS(R.h, nc, 0.16, dt, t);
      runS(R.car, clamp(V.Hald / 1.93, 0, 2.5) * 9 * k, 0.12, dt, t); runS(R.o2out, clamp(V.avO2 / 5, 0, 2.5) * 12 * k, 0.15, dt, t);
    }
    Object.keys(Pp).forEach(kk => endP(Pp[kk]));
  }

  // =====================================================================================
  // НИВО 4: МОЛЕКУЛА Hb (1 ед. = 1 nm): PDB 2HHB (T) / 1HHO (R); y = двукратната ос, β горе, α долу
  // =====================================================================================
  const HEME = { T: [[-0.707, -0.786, -1.556, -0.906, 0.413, -0.094], [-1.053, 0.888, 1.668, -0.951, -0.307, 0.025], [0.705, -0.781, 1.554, 0.912, 0.401, 0.089], [1.066, 0.88, -1.667, -0.946, 0.324, -0.003]],
    R: [[-0.759, -0.74, -1.519, -0.892, 0.437, -0.118], [-1.072, 0.758, 1.598, 0.889, 0.458, -0.005], [0.637, -1.133, 1.639, 0.922, 0.331, 0.2], [1.094, 0.959, -1.095, -0.85, 0.515, 0.109]] };
  const HBC = [[-1.08, -0.83, -1.0], [-1.35, 0.8, 0.99], [1.24, -0.8, 0.99], [1.52, 0.8, -0.93]];   // центрове на веригите в T (a1, b1, a2, b2)
  const QX = [0.10121, 0.01156, -0.05234, 0.99342], CA = [1.044, 0.153, -0.013], CB = [1.032, 0.023, 0.338];   // α2β2: T → R (13,2°, rms 0,09 nm)
  const ORD = [0, 2, 1, 3], ORDCO = [3, 1, 2, 0], NAMES = ["a1", "b1", "a2", "b2"];
  function hbMat(T, real, U) {
    const m = new (real ? T.MeshPhysicalMaterial : T.MeshStandardMaterial)(Object.assign({ color: 0xffffff, vertexColors: true, roughness: 0.5, metalness: 0, transparent: true, depthWrite: false, envMapIntensity: 0.75 }, real ? { clearcoat: 0.35, clearcoatRoughness: 0.4 } : {}));
    return obc(m, "hbsurf", sh => { sh.uniforms.uOp = U;
      sh.fragmentShader = sh.fragmentShader.replace("#include <common>", "#include <common>\nuniform float uOp;")
        .replace("#include <dithering_fragment>", "#include <dithering_fragment>\n{float fr=pow(1.0-abs(dot(normalize(vNormal),normalize(vViewPosition))),1.6);gl_FragColor.a=uOp*mix(0.66,0.98,fr);}"); });
  }
  function buildHb(ctx, T, G) {
    const g = lvl(ctx, G, "hb"), real = ctx.real, V = (x, y, z) => new T.Vector3(x, y, z);
    ctx.cBeta = lin(T, 0x5c2d6e); const H = ctx.hb = { g1: new T.Group(), g2T: new T.Group(), g2R: new T.Group(), r: 0, occ: new Float32Array(4), coc: new Float32Array(4), real: false, nb: 0, ph: 0 };
    g.add(H.g1, H.g2T, H.g2R);
    H.U = { T: { value: 1 }, R: { value: 0 } };   // по верига (a1, b1, a2, b2): отделен материал → четирите субединици се различават
    H.mat = { T: [0, 1, 2, 3].map(() => hbMat(T, real, H.U.T)), R: [0, 1, 2, 3].map(() => hbMat(T, real, H.U.R)) };
    // схематични субединици (Опростен и докато PDB се зарежда): неравни елипсоиди в центровете на веригите
    H.blobs = HBC.map((c, j) => { const geo = paintGeo(T, lumpy(T, 1, 0, 0, 0, 5 + j * 3, 1.95, 1.8, 1.75, 0.09, LOW() ? 24 : 34), 1.6), m = new T.Mesh(geo, H.mat.T[j]);
      m.position.set(c[0], c[1], c[2]); m.renderOrder = 3; (j < 2 ? H.g1 : H.g2T).add(m); return m; });
    H.q = new T.Quaternion(QX[0], QX[1], QX[2], QX[3]); H.qi = H.q.clone().invert(); H.ca = V(CA[0], CA[1], CA[2]); H.cb = V(CB[0], CB[1], CB[2]); H.q0 = new T.Quaternion();
    if (real) {
      const urls = []; ["T", "R"].forEach(s => NAMES.forEach(n => urls.push("m/mol/hb" + s + "_" + n + ".txt")));
      Promise.all(urls.map(u => ld(ctx, T, u))).then(gs => {
        if (ctx.dead || gs.some(x => !x)) return; H.blobs.forEach(b => { b.parent.remove(b); b.geometry.dispose(); }); H.blobs = [];
        gs.forEach((geo, j) => { const s = j < 4 ? "T" : "R", c = j % 4, isB = c % 2 === 1; geo.computeVertexNormals(); paintGeo(T, geo, 1.6);
          const m = new T.Mesh(geo, H.mat[s][c]); void isB; m.renderOrder = 3; (c < 2 ? H.g1 : s === "T" ? H.g2T : H.g2R).add(m); });
        H.real = true;
      }).catch(e => { if (!ctx.dead) console.warn("hbcurve-3d: Hb", e && e.message); });
    }
    // хемове: порфиринов диск с 4 пиролови пръстена + Fe; O₂ (Fe–O–O ≈120°), CO (линейна)
    const disc = merge(T, [new T.CylinderGeometry(0.4, 0.4, 0.06, 24)].concat([0, 1, 2, 3].map(j => { const a = j * Math.PI / 2 + Math.PI / 4, s = new T.SphereGeometry(1, 12, 8); s.scale(0.17, 0.05, 0.17); s.translate(0.36 * Math.cos(a), 0, 0.36 * Math.sin(a)); return s; })));
    const hm = physMat(T, COL.heme, { roughness: 0.4, clearcoat: real ? 0.5 : 0, emissive: lin(T, COL.heme), emissiveIntensity: 0.2 }, real), fm = physMat(T, COL.fe, { roughness: 0.3, metalness: 0.4 }, real);
    const og = merge(T, [sph(T, 0.13, 0, 0.2, 0, 14), sph(T, 0.13, 0.105, 0.27, 0, 14)]), cg = merge(T, [sph(T, 0.115, 0, 0.19, 0, 12), sph(T, 0.125, 0, 0.31, 0, 12)]);
    const om = physMat(T, COL.o2, { roughness: 0.3, clearcoat: real ? 0.6 : 0 }, real), cm = physMat(T, COL.co, { roughness: 0.4 }, real), feg = new T.SphereGeometry(0.1, 12, 8);
    H.hem = [0, 1, 2, 3].map(j => { const d = new T.Group(), dm = new T.Mesh(disc, hm), fe = new T.Mesh(feg, fm), o = new T.Mesh(og, om), co = new T.Mesh(cg, cm);
      dm.renderOrder = fe.renderOrder = 1; d.add(dm, fe); g.add(d); o.renderOrder = co.renderOrder = 1; g.add(o, co);
      const t0 = HEME.T[j], r0 = HEME.R[j], nT = V(t0[3], t0[4], t0[5]), nR = V(r0[3], r0[4], r0[5]); if (nT.dot(nR) < 0) nR.negate();
      const sgn = nT.dot(V(t0[0], t0[1], t0[2])) >= 0 ? 1 : -1;
      return { d, o, co, cT: V(t0[0], t0[1], t0[2]), cR: V(r0[0], r0[1], r0[2]), nT: nT.multiplyScalar(sgn), nR: nR.multiplyScalar(sgn), c: V(0, 0, 0), n: V(0, 1, 0) }; });
    const bm = physMat(T, COL.bpg, { roughness: 0.35, clearcoat: real ? 0.5 : 0, emissive: lin(T, COL.bpg), emissiveIntensity: 0.15 }, real);
    H.bpg = new T.Mesh(molGeo(T, "bpg"), bm); H.bpg.scale.setScalar(0.62); H.bpg.renderOrder = 1; g.add(H.bpg);
    const sc = scaleBar(T, 2, "2 nm", 0.45); if (sc) { sc.position.set(2.2, -3.6, 2.5); g.add(sc); }
    ctx.hA = { a: V(-1.6, -2.6, -0.2), b: V(-2.4, 2.3, 0.6), heme: V(0, 0, 0), o2: V(0, 0, 0), bpg: V(0, 0, 0) };
  }
  function updHb(ctx, V, dt, t) {
    const H = ctx.hb, ph = H.ph = fr((t - (ctx.hbT0 || 0)) / 12 + 0.2), nCO = clamp(Math.round(4 * V.COHb / 100), 0, 4), nA = clamp(Math.round(V.nO2a), 0, 4 - nCO), nV = clamp(Math.round(V.nO2v), 0, nA);
    // цикъл: дезокси → 1-ви O₂ бавно, после бързо (кооперативно) → бял дроб (nO2a) → тъкан (nO2v) → силна работа (всички освободени)
    const TL = [0.24, 0.35, 0.41, 0.445]; let b = 0;
    if (ph < 0.6) { for (let k = 0; k < nA; k++) if (ph > TL[k]) b++; }
    else if (ph < 0.84) { b = nA; for (let k = 0; k < nA - nV; k++) if (ph > 0.64 + 0.04 * k) b--; }
    else { b = nV; for (let k = 0; k < nV; k++) if (ph > 0.86 + 0.03 * k) b--; }
    H.nb = b; H.phase = ph < 0.6 ? 1 : ph < 0.84 ? 2 : 3;
    const tgt = _v[5]; let co = 0;
    for (let k = 0; k < 4; k++) { H.coc[ORDCO[k]] += ((k < nCO ? 1 : 0) - H.coc[ORDCO[k]]) * Math.min(1, dt * 3); }
    let cnt = 0; for (let k = 0; k < 4; k++) { const j = ORD[k]; let on = 0; if (H.coc[j] < 0.5 && cnt < b) { on = 1; cnt++; } H.occ[j] += (on - H.occ[j]) * Math.min(1, dt * 2.6); }
    for (let j = 0; j < 4; j++) co += H.coc[j] > 0.5 ? 1 : 0;
    const lig = b + co, rT = sstep(1.4, 2.7, lig) * (H.phase === 1 ? clamp(V.Ra / 0.944, 0.5, 1.05) : clamp(V.Rv / 0.633, 0.6, 1.5) * 0.95);
    H.r += (clamp(rT, 0, 1) - H.r) * Math.min(1, dt * 1.4); const r = H.r;
    // α2β2: завъртане T → R около оста на Kabsch; кръстосано избледняване T/R повърхности
    const qr = _q[3].copy(H.q0).slerp(H.q, r), qrR = _q[4].copy(qr).multiply(H.qi);
    H.g2T.quaternion.copy(qr); H.g2T.position.copy(H.ca).applyQuaternion(qr).negate().add(H.ca).addScaledVector(_v[6].subVectors(H.cb, H.ca), r);
    H.g2R.quaternion.copy(qrR); H.g2R.position.copy(H.cb).applyQuaternion(qrR).negate().add(H.ca).addScaledVector(_v[6].subVectors(H.cb, H.ca), r);
    const s = H.real ? sstep(0.3, 0.7, r) : 0; H.U.T.value = 1 - s; H.U.R.value = s;
    satCol(ctx, 45 + 50 * r, _v.c2); for (let j = 0; j < 4; j++) { const c = H.mat.T[j].color; c.copy(_v.c2); if (j % 2) c.multiplyScalar(j === 1 ? 0.7 : 0.6).lerp(ctx.cBeta, 0.38); else c.lerp(ctx.cPale, j === 0 ? 0.18 : 0.06); H.mat.R[j].color.copy(c); }
    for (let j = 0; j < 4; j++) { const h = H.hem[j]; h.c.copy(h.cT).lerp(h.cR, r); h.n.copy(h.nT).lerp(h.nR, r).normalize();
      _q[5].setFromUnitVectors(_v.Y, h.n); h.d.position.copy(h.c); h.d.quaternion.copy(_q[5]);
      const oc = H.occ[j], dist = (1 - oc) * 2.6; h.o.visible = oc > 0.03; h.o.position.copy(h.c).addScaledVector(h.n, dist); h.o.quaternion.copy(_q[5]); h.o.scale.setScalar(sstep(0.0, 0.35, oc));
      const cc = H.coc[j]; h.co.visible = cc > 0.03; h.co.position.copy(h.c).addScaledVector(h.n, (1 - cc) * 2.6); h.co.quaternion.copy(_q[5]); h.co.scale.setScalar(sstep(0, 0.35, cc)); }
    // 2,3-BPG в централната кухина между β-веригите — само в T; при R излиза; размер ∝ p.BPG
    const bv = (1 - sstep(0.15, 0.6, r)) * clamp(V.BPG / 5, 0, 1.4); H.bpg.visible = bv > 0.04; H.bpg.position.set(0, 1.55 + 3.2 * sstep(0.1, 0.7, r), 0.1); H.bpg.scale.setScalar(0.62 * Math.max(0.05, Math.min(1, bv * 1.2)));
    H.bpg.rotation.set(0.3, t * 0.4, 0.2);
    ctx.hA.heme.copy(H.hem[0].c).addScaledVector(H.hem[0].n, -0.3); let oj = null; for (let j = 0; j < 4; j++) { const h = H.hem[j]; if (!oj && h.o.visible && h.o.scale.x > 0.8) oj = h; } ctx.hA.o2v = !!oj; if (oj) ctx.hA.o2.copy(oj.o.position).addScaledVector(oj.n, 0.35);
    ctx.hA.bpg.copy(H.bpg.position).add(_v[7].set(0, 0.5, 0)); ctx.hA.bpgV = H.bpg.visible && bv > 0.3;
  }

  // =====================================================================================
  // НИВО 5: ТЪКАНЕН КАПИЛЯР (1 ед. = 1 µm): капиляр ⌀ 6 µm в браздата между мускулни влакна ⌀ 40 µm
  // =====================================================================================
  const TCR = 3.0, FR = 20, F1 = [0, -(FR + TCR + 0.4), -1.5], F2 = [0, 2.5, -(FR + TCR + 0.4)];
  function buildTis(ctx, T, G) {
    const g = lvl(ctx, G, "tis"), real = ctx.real, k = ctx.low ? 0.6 : 1, Rn = RNG(71), V = (x, y, z) => new T.Vector3(x, y, z);
    const fm = tisM(T, COL.fib, real, { roughness: 0.5, clearcoat: real ? 0.55 : 0, clearcoatRoughness: 0.28 }, { ms: 0.35, mot: 0.12, str: 2.5 });
    [F1, F2].forEach(c => { const geo = new T.CylinderGeometry(FR, FR, 70, ctx.low ? 72 : 110, 1, false); geo.rotateZ(Math.PI / 2); const m = new T.Mesh(geo, fm); m.position.set(c[0], c[1], c[2]); m.renderOrder = 0; g.add(m); });
    // митохондрии под сарколемата, до капиляра (наполовина в повърхността)
    const mm = tisM(T, COL.mito, real, { roughness: 0.45, clearcoat: real ? 0.5 : 0 }, { ms: 3, mot: 0.15 }), mits = [];
    for (let j = 0; j < 16; j++) { const x = -16 + 32 * Rn(), o = (Rn() - 0.5) * 6, top = j % 2 === 0;
      const p = top ? V(x, F1[1] + Math.sqrt(FR * FR - o * o) - 0.22, F1[2] + o) : V(x, F2[1] + o, F2[2] + Math.sqrt(FR * FR - o * o) - 0.22);
      const m = new T.Mesh(lumpy(T, 1, 0, 0, 0, 20 + j, 1.1, top ? 0.42 : 0.5, top ? 0.5 : 0.42, 0.1, 16), mm); m.position.copy(p); m.rotation.set(0, top ? (Rn() - 0.5) * 0.5 : 0, top ? 0 : (Rn() - 0.5) * 0.5); m.renderOrder = 0; g.add(m); mits.push(p); }
    // капилярна стена (ендотел), полупрозрачна
    const cw = new T.CylinderGeometry(TCR, TCR, 70, 40, 1, true); cw.rotateZ(Math.PI / 2);
    const em = tisM(T, COL.endo, real, { roughness: 0.45, clearcoat: real ? 0.5 : 0, side: T.DoubleSide }, { ms: 0.7, mot: 0.15, fres: [0.14, 0.7] });
    const cm = new T.Mesh(cw, em); cm.renderOrder = 3; g.add(cm);
    // еритроцити в една редица (диск ⟂ на потока, леко свити)
    const NR = 8; ctx.tRbc = pool(T, g, rbcGeo(T), rbcMat(T, real, null), NR, 2); colorize(ctx.tRbc, T); ctx.tAcc = 0;
    rbcModel(ctx, T, (geo, nm) => { const P = ctx.tRbc.m, og = P.geometry, om = P.material; P.geometry = geo; P.material = rbcMat(T, real, nm); og.dispose(); om.dispose(); });
    // пътища: O₂ от капиляра към митохондриите; CO₂ обратно; H⁺ от влакната към еритроцитите
    const oP = [], cP = [], hP = [];
    for (let j = 0; j < 16; j++) { const m = mits[j % mits.length], x = m.x + (Rn() - 0.5) * 3, a = V(x - 1.5, (Rn() - 0.5) * 1.2, (Rn() - 0.5) * 1.2), d = _v[0].copy(m).sub(V(m.x, 0, 0)).normalize(), w = V(x, 0, 0).addScaledVector(d, TCR);
      oP.push(mkPath(T, [a, w, m.clone().add(V((Rn() - 0.5) * 0.6, 0, 0))], 10)); cP.push(mkPath(T, [m.clone().add(V(0.5, 0, 0)), w.clone().add(V(0.8, 0, 0)), V(x + 2.5, (Rn() - 0.5) * 1.2, (Rn() - 0.5) * 1.2)], 10));
      hP.push(mkPath(T, [m.clone().addScaledVector(d, -0.6).add(V(-0.5, 0, 0)), w.clone().add(V(-0.5, 0, 0)), V(x + 1, (Rn() - 0.5) * 1.6, (Rn() - 0.5) * 1.6)], 10)); }
    const mt = c => physMat(T, c, { roughness: 0.35, clearcoat: real ? 0.5 : 0 }, real);
    ctx.tP = { o2: pool(T, g, molGeo(T, "o2"), mt(COL.o2), Math.round(80 * k), 4), co2: pool(T, g, molGeo(T, "co2"), mt(COL.co2), Math.round(60 * k), 4), h: pool(T, g, sph(T, 0.5, 0, 0, 0, 10), mt(COL.h), Math.round(60 * k), 4) };
    ctx.tS = { o2: stream(ctx.tP.o2, oP, Math.round(80 * k), { size: 0.36, jit: 0.25, seed: 81 }), co2: stream(ctx.tP.co2, cP, Math.round(60 * k), { size: 0.36, jit: 0.25, seed: 82 }), h: stream(ctx.tP.h, hP, Math.round(60 * k), { size: 0.24, jit: 0.25, seed: 83 }) };
    const sc = scaleBar(T, 10, "10 µm", 1.4); if (sc) { sc.position.set(5, -3.6, 9); g.add(sc); }
    const near = (x0, top) => { let b = 0, d = 1e9; for (let j = 0; j < 16; j++) { const m = mits[j % mits.length], dd = Math.abs(m.x - x0) + ((j % 2 === 0) === top ? 0 : 100); if (dd < d) { d = dd; b = j; } } return b; };
    ctx.tA = { cap: V(-11, TCR + 0.4, 1.5), fib: V(-13, F1[1] + FR + 0.1, 4), o2: pathAt(oP[near(-3, false)], 0.72, V(0, 0, 0)), co2: pathAt(cP[near(4, true)], 0.35, V(0, 0, 0)), h: pathAt(hP[near(10, false)], 0.4, V(0, 0, 0)) };
  }
  function updTis(ctx, V, dt, t) {
    const q = clamp(V.Qc / 5, 0.3, 2.5), P = ctx.tRbc, v = _v[2], sv = _v.s, c = _v.c, L0 = 56; ctx.tAcc += dt * 2.2 * q;
    for (let j = 0; j < P.max; j++) { const x = -L0 / 2 + fr((j / P.max) + ctx.tAcc / L0) * L0, u = (x + L0 / 2) / L0; v.set(x, 0.15 * Math.sin(j * 1.7), 0.15 * Math.cos(j * 2.3));
      _q[2].setFromUnitVectors(_v.Y, _v.X); sv.set(2.75, 3.2, 2.75); putS(P, v, sv, _q[2]); satCol(ctx, V.SaO2 + (V.SvO2 - V.SaO2) * u, c); P.m.setColorAt(P.k - 1, c); }
    endP(P);
    const k = ctx.low ? 0.6 : 1;
    runS(ctx.tS.o2, 40 * k * clamp(V.avO2 / 5, 0, 2), 0.2, dt, t); runS(ctx.tS.co2, 32 * k * clamp(V.avCO2 / 4, 0, 2), 0.18, dt, t);
    runS(ctx.tS.h, 30 * k * clamp((7.40 - V.pHv) / 0.04, 0, 2.2), 0.18, dt, t);
    endP(ctx.tP.o2); endP(ctx.tP.co2); endP(ctx.tP.h);
  }

  // ---------- камера по етапи [x, y, z, r, th, phi] ----------
  const FOC = [[0, 0.2, 0, 6.9, -0.45, 1.42], [0, -1.0, -3.0, 40, 0.15, 1.12], [0, -0.3, 0, 12, 0.0, 1.1], [0.1, 0.1, 0, 12.5, 0.28, 1.38],
    [0, -1.5, -1.5, 38, 0.42, 1.02], [0, -0.3, 0, 12, 0.18, 1.12], [1.45, 0.2, 0.1, 8.6, 0.06, 1.47]];
  const PH = [0.8, 1.0, 1.05, 1.1, 1.0, 1.05, 1.6];

  // ---------- изграждане ----------
  function build(G, T, ctx, H) {
    H.ctx = ctx; ctx.H = H; ctx.T = T; ctx.dead = false; ctx.real = isReal(); ctx.low = LOW(); tmp(T); ctx.LV = {}; ctx.si = -1; ctx.zt = 1; ctx.t = 0; ctx.legK = "";
    ctx.cOxy = lin(T, COL.oxy); ctx.cDeo = lin(T, COL.deo); ctx.cPale = lin(T, 0xf3c9cf);
    if (ctx.real && typeof MK !== "undefined" && MK.env) { try { G.scene.environment = MK.env(T, G.ren); } catch (e) { /* без среда */ } }
    G.ren.toneMappingExposure = ctx.real ? 1.0 : 1.1;
    const wrapEl = G.cv.parentElement, msg = document.createElement("div"); msg.style.cssText = "position:absolute;inset:0;display:flex;align-items:center;justify-content:center;color:var(--muted);pointer-events:none;z-index:1"; msg.textContent = TT(TX.load); wrapEl.appendChild(msg); ctx.msg = msg;
    if (ctx.real && window.ORG && ORG.credit) { try { ORG.credit(wrapEl, ["rbc"]); const c = wrapEl.querySelector(".credit3d.org"); if (c) c.innerHTML += '; <a href="https://sketchfab.com/3d-models/realistic-human-heart-3f8072336ce94d18b3d0d055a1ece089" target="_blank" rel="noopener">„Realistic Human Heart“</a> — neshallads, <a href="https://creativecommons.org/licenses/by/4.0/" target="_blank" rel="noopener">CC BY 4.0</a>'; } catch (e) { /* без кредит */ } }
    buildBody(ctx, T, G); buildAlv(ctx, T, G); buildRbc(ctx, T, G); buildHb(ctx, T, G); buildTis(ctx, T, G);
    ctx.labP = []; for (let k = 0; k < 6; k++) ctx.labP.push(["", new T.Vector3()]); ctx.labOut = [];
    ctx.V = Object.assign({}, N0, P0);
    Object.keys(ctx.LV).forEach(k => { ctx.LV[k].g.visible = false; });
    if (window.__HB3D_DBG) window.__hb3dDbg = { ctx, T };
  }
  const PK = ["BPG", "Hb", "COHb", "MetHb", "HbF", "Qc", "pH", "T", "PaCO2"], SK = Object.keys(N0);
  function readState(ctx) {
    let s = null; try { s = ctx.H.get ? ctx.H.get() : null; } catch (e) { s = null; } if (!s || !isFinite(s.SaO2)) s = MOCK();
    const V = ctx.V, p = s.p || P0;
    for (let i = 0; i < SK.length; i++) { const k = SK[i], x = s[k]; if (isFinite(x)) V[k] = +x; }
    for (let i = 0; i < PK.length; i++) { const k = PK[i], x = p[k]; V[k] = isFinite(x) ? +x : P0[k]; }
    V.p = s.p || null; return V;
  }
  function setLegend(ctx, i, V) {
    const co = i === 3 && V.COHb > 0.5, key = i + (co ? "c" : ""); if (key === ctx.legK) return; ctx.legK = key;
    const el = ctx.G.cv.closest(".stage-card"), lg = el && el.querySelector(".legend");
    if (lg) lg.innerHTML = legRows(i, co).map(([c, l, sh]) => `<span><i class="${sh || "dot"}" style="background:${c}"></i>${TT(l)}</span>`).join("");
  }
  function setLevel(ctx, i) {
    const lv = LVL[i], prev = ctx.si >= 0 ? LVL[ctx.si] : null;
    Object.keys(ctx.LV).forEach(k => { ctx.LV[k].g.visible = k === lv; });
    if (prev && prev !== lv) { const deeper = DEPTH[lv] > DEPTH[prev]; ctx.z0 = deeper ? 0.3 : 2.4; ctx.zt = 0; } else if (!prev) { ctx.zt = 1; }
    ctx.zF = ctx.zF || new ctx.T.Vector3(); const f = FOC[i]; ctx.zF.set(f[0], f[1], f[2]); ctx.legK = ""; if (lv === "hb") ctx.hbT0 = ctx.t;
  }
  function label(ctx, txt, grp, local) { if (ctx.nl >= ctx.maxL || !local) return; const L0 = ctx.labP[ctx.nl++]; L0[0] = txt; L0[1].copy(local); grp.localToWorld(L0[1]); ctx.labOut.push(L0); }
  function update(ctx, i, u, dt) {
    if (!ctx.LV) return; const V = readState(ctx), t = (ctx.t += dt);
    if (i !== ctx.si) { setLevel(ctx, i); ctx.si = i; }
    setLegend(ctx, i, V);
    const lv = ctx.LV[LVL[i]];
    if (ctx.zt < 1) { ctx.zt = Math.min(1, ctx.zt + dt / 1.25); const e = 1 - Math.pow(1 - ctx.zt, 3), kz = ctx.z0 + (1 - ctx.z0) * e; lv.g.scale.setScalar(lv.base * kz); lv.g.position.copy(ctx.zF).multiplyScalar(1 - kz); }
    else { lv.g.scale.setScalar(lv.base); lv.g.position.set(0, 0, 0); }
    const L0 = LVL[i];
    if (L0 === "body") updBody(ctx, V, dt, t, i); else if (L0 === "alv") updAlv(ctx, V, dt, t); else if (L0 === "rbc") updRbc(ctx, V, dt, t, i); else if (L0 === "hb") updHb(ctx, V, dt, t); else updTis(ctx, V, dt, t);
    // етикети (≤5, на телефон ≤4; само след зуума)
    ctx.labOut.length = 0; ctx.nl = 0; ctx.maxL = narrow() ? 4 : 5; if (ctx.zt < 0.92) return; lv.g.updateMatrixWorld(true);
    if (i === 0 && ctx.bA) { const g = ctx.bR, A = ctx.bA; label(ctx, TT(LB.lungs), g, A.lungs); label(ctx, TT(LB.heart), g, A.heart); label(ctx, TT(LB.musc), g, A.musc); label(ctx, TT(LB.art), g, A.art); label(ctx, TT(LB.vein), g, A.vein); }
    else if (i === 6) { const P = ctx.pan, g = P.g; _v[7].set(P.p5.position.x + 0.22, Y0 + 0.2, 0.05); label(ctx, "P50 " + fx(V.P50, 1), g, _v[7]); _v[7].copy(P.pa.position).add(_v[6].set(0, 0.2, 0)); label(ctx, TT(LB.artP), g, _v[7]);
      _v[7].copy(P.pv.position).add(_v[6].set(0.34, -0.12, 0)); label(ctx, TT(LB.venP), g, _v[7]); _v[7].set(px(82), py(satAt(ctx, 82, V, true)) - 0.36, 0.03); label(ctx, TT(LB.norm), g, _v[7]); }
    else if (i === 1) { const g = lv.g, A = ctx.aA; label(ctx, TT(LB.alv), g, A.alv); label(ctx, TT(LB.cap), g, A.cap); label(ctx, "O₂", g, A.o2); label(ctx, TT(LB.rbc), g, A.rbc); }
    else if (i === 2) { const g = lv.g, A = ctx.rA; label(ctx, TT(LB.mem), g, A.mem); label(ctx, TT(LB.hb), g, A.hb); if (V.BPG > 0.3) label(ctx, "2,3-BPG", g, A.bpg); }
    else if (i === 5) { const g = lv.g, A = ctx.rA; label(ctx, "CO₂", g, A.co2); label(ctx, "HCO₃⁻", g, A.hco); label(ctx, "Cl⁻", g, A.cl); label(ctx, TT(LB.deo), g, A.deo); label(ctx, "AE1", g, A.ae); }
    else if (i === 3) { const g = lv.g, A = ctx.hA; label(ctx, TT(LB.a), g, A.a); label(ctx, TT(LB.b), g, A.b); label(ctx, TT(LB.heme), g, A.heme); if (A.o2v) label(ctx, "O₂", g, A.o2); if (A.bpgV) label(ctx, "2,3-BPG", g, A.bpg); }
    else if (i === 4) { const g = lv.g, A = ctx.tA; label(ctx, TT(LB.cap), g, A.cap); label(ctx, TT(LB.fib), g, A.fib); label(ctx, "O₂", g, A.o2); label(ctx, "CO₂", g, A.co2); label(ctx, "H⁺", g, A.h); }
    void u;
  }
  function stats(ctx, i) {
    const V = ctx.V; if (!V) return [];
    if (i === 0) return [["DO₂", fx(V.DO2, 0) + " mL/min"], ["V̇O₂", fx(V.VO2, 0) + " mL/min"], ["CaO₂", fx(V.CaO2, 1) + " mL/dL"], ["SpO₂", fx(V.SpO2, 0) + " %"]];
    if (i === 1) return [["PaO₂", fx(V.PaO2, 0) + " mmHg"], ["SaO₂", fx(V.SaO2, 1) + " %"], [TT(L("O₂ на Hb", "O₂ per Hb")), fx(V.nO2a, 2)], [TT(L("Hb в R", "Hb in R")), fx(100 * V.Ra, 0) + " %"]];
    if (i === 2) return [[TT(L("Капацитет", "Capacity")), fx(V.cap, 1) + " mL/dL"], ["CaO₂", fx(V.CaO2, 1) + " mL/dL"], [TT(L("Разтворен", "Dissolved")), fx(V.dO2, 2) + " mL/dL"], ["P50", fx(V.P50, 1) + " mmHg"]];
    if (i === 3) { const H = ctx.hb, ph = H.phase === 1 ? LB.ph1 : H.phase === 2 ? LB.ph2 : LB.ph3;
      return [[TT(L("Фаза", "Phase")), TT(ph)], [TT(L("O₂ на тази Hb", "O₂ on this Hb")), H.nb + " / 4"], [TT(L("R арт. / вен.", "R art. / ven.")), fx(100 * V.Ra, 0) + " / " + fx(100 * V.Rv, 0) + " %"], ["nH", fx(V.nH, 2)]]; }
    if (i === 4) return [["PvO₂", fx(V.PvO2, 0) + " mmHg"], ["SvO₂", fx(V.SvO2, 1) + " %"], ["avO₂", fx(V.avO2, 1) + " mL/dL"], ["pHv", fx(V.pHv, 2)], ["P50v", fx(V.P50v, 1) + " mmHg"]];
    if (i === 5) return [["avCO₂", fx(V.avCO2, 1) + " mL/dL"], ["PvCO₂", fx(V.PvCO2, 0) + " mmHg"], ["Haldane", fx(V.Hald, 1) + " mL/dL (" + fx(V.HaldP, 0) + " %)"], ["pHv", fx(V.pHv, 2)]];
    return [["P50", fx(V.P50, 1) + " mmHg"], ["nH", fx(V.nH, 2)], ["SaO₂ / SvO₂", fx(V.SaO2, 0) + " / " + fx(V.SvO2, 0) + " %"], ["avO₂", fx(V.avO2, 1) + " mL/dL"]];
  }
  function mkCfg(H, id, h) {
    const nw = narrow();
    return {
      id, title: TX.title, intro: isReal() ? TX.intro : TX.introS, h: h || 460, dur: 9,
      cam: { r: FOC[0][3], th: FOC[0][4], phi: FOC[0][5], target: [FOC[0][0], FOC[0][1], FOC[0][2]], min: 1.5, max: 60, fov: 38 },
      foc: FOC.map((f, k) => (nw ? (k === 6 ? [2.7, 0.22, 0.3, 6.4, -0.05, 1.5] : [f[0], f[1], f[2], f[3] * PH[k], f[4], f[5]]) : f)),
      legend: legRows(0, false), stages: STG,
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
      G.scene.traverse(o => { if (o.geometry && !seen.has(o.geometry)) { seen.add(o.geometry); o.geometry.dispose(); } if (o.material) (Array.isArray(o.material) ? o.material : [o.material]).forEach(m => { if (seen.has(m)) return; seen.add(m); ["map", "bumpMap", "normalMap", "roughnessMap", "aoMap"].forEach(k => { if (m[k] && !seen.has(m[k])) { seen.add(m[k]); m[k].dispose(); } }); m.dispose(); }); });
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
