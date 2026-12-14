/* ===== glucose: 3D — глюкозна хомеостаза (инсулин и глюкагон). САМО рендерира getState(); не смята физиология. =====
   Един 3D прозорец, плавен зуум между нива, всяко в свой мащаб:
     тяло (MakeHuman CC0, m/patient.txt, седнало → със стол; стомах и дуоденум BodyParts3D bd_stom/bd_duo; черен дроб org_liver;
     бъбреци org_kidney, подравнени по bd_kidR/L; мозък org_brain; сърце makeRealHeart; панкреас процедурно в извивката на дуоденума)
     → островче на Лангерханс (1 ед. = 15 µm; β в центъра, α и δ по периферията, капиляри, ацинуси) → β-клетка (1 ед. = 1 µm)
     → мускулно влакно и адипоцит (1 ед. = 10 µm) → хепатоцити и синусоид (1 ед. = 5 µm) → проксимален тубул (1 ед. = 5 µm) → тялото.
   PDB (уголемени спрямо клетките): GLUT2/GLUT4 = GLUT1 (glut1_c/n), K_ATP = Kir2.2 (cm_kir_x), Ca²⁺ канал = Cav1.1 (cm_cav_a/b),
     рецептор на глюкагона = β2AR–Gs (gpcr_r + gpcr_ga/gb/gg), SGLT2 (sglt_c/n), Na⁺/K⁺-ATPase (cm_nka_x). Инсулиновият рецептор и инсулинът
     (хексамер) са процедурни (spec.scene3d.uncertain).
   Мапване (spec.visual_map): G → брой глюкоза; Ra → черво → портална вена; sr → екзоцитоза, светене на панкреаса; I, Ii → инсулин в кръвта /
     на рецепторите; Gcg → глюкагон; inc → GLP-1/GIP; katp, Vb → K⁺ през K_ATP, мембрана; glut4 → GLUT4 в мембраната; Ug4, Ubr → към мускул /
     мозък; Gly → гликогенови гранули; netL, GL → посока през GLUT2, cAMP; ren → глюкоза в урината; K → кетотела; adr → надбъбрек; ex → съкращение.
   SEC3D.glucose.mount(wrap, getState) → stop. */
(function () {
  "use strict";
  const ID = "glucose";
  const EN = {}, L = (bg, en) => { EN[bg] = en; if (en) (window.__EN = window.__EN || {})[bg] = en; return bg; };
  const TT = s => (typeof window.T === "function" ? window.T(s) : s);
  const isEN = () => window.PHYS_LANG === "en";
  const fx = (x, d) => { const s = (isFinite(x) ? +x : 0).toFixed(d); return isEN() ? s : s.replace(".", ","); };
  const LOW = () => (typeof LOWGPU !== "undefined" && !!LOWGPU) || (typeof navigator !== "undefined" && navigator.maxTouchPoints > 1);
  const isReal = () => !(typeof MK !== "undefined" && MK.real === false);
  const clamp = (x, a, b) => (x < a ? a : x > b ? b : x);
  const lin = (T, h) => new T.Color(h).convertSRGBToLinear();
  const RNG = seed => { let s = seed >>> 0; return () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296); };
  const narrow = () => typeof matchMedia === "function" && matchMedia("(max-width:700px)").matches;

  // ---------- цветове (без зелено, жълто, златисто, кремаво) ----------
  const COL = {
    glc: 0xf06595, ins: 0x4c6ef5, gcg: 0xe8590c, panc: 0xa61e4d, liver: 0xc0705a, fat: 0xff8a65, dlt: 0x9c36b5, glp: 0xcc5de8, cap: 0xe03131,
    k: 0x7950f2, ca: 0x74c0fc, mito: 0xe03131, rec: 0x9c36b5, musc: 0xc92a2a, camp: 0x1c7ed6, gly: 0xc0705a, na: 0xf76707, nka: 0xc2566b,
    wall: 0xa06c7c, rbc: 0x7a1414, mem: 0xe9958d, acin: 0x8a4660, lip: 0xd2665e, vein: 0x7b2d52, adr: 0x9c36b5, stom: 0xc0727a, hep: 0x9c4f57, cyto: 0x8a5a66, nuc: 0x5a3d5c
  };
  const hx = c => "#" + c.toString(16).padStart(6, "0");

  // ---------- текстове ----------
  const TX = {
    title: L("Глюкозна хомеостаза: инсулин и глюкагон", "Glucose homeostasis: insulin and glucagon"),
    intro: L("Зуум от тялото до островчето, β-клетката, мускула, хепатоцита и бъбречния тубул. Истински модели: тяло MakeHuman (CC0), стомах и дуоденум BodyParts3D, черен дроб, бъбрек и мозък (Sketchfab, CC BY), белтъци от PDB (GLUT1 вместо GLUT2/4, Kir2.2 вместо K_ATP, Cav1.1, β2AR–Gs вместо рецептора на глюкагона, SGLT, Na⁺/K⁺-ATPase). Панкреасът, островчето, инсулинът и рецепторът му са схематични. Белтъците са уголемени спрямо клетките.",
      "A zoom from the body to the islet, the β-cell, muscle, the hepatocyte and the kidney tubule. Real models: MakeHuman body (CC0), BodyParts3D stomach and duodenum, liver, kidney and brain (Sketchfab, CC BY), PDB proteins (GLUT1 for GLUT2/4, Kir2.2 for K_ATP, Cav1.1, β2AR–Gs for the glucagon receptor, SGLT, Na⁺/K⁺-ATPase). The pancreas, the islet, insulin and its receptor are schematic. Proteins are enlarged relative to the cells."),
    introS: L("Опростен изглед: същите нива със схематични белтъци (без PDB), без отражения от среда.", "Simplified view: the same levels with schematic proteins (no PDB), without environment reflections."),
    load: L("Зареждане на модела…", "Loading the model…")
  };
  const SD = [
    ["Хранене: глюкозата влиза в кръвта", "Meal: glucose enters the blood", "Хранене", "Meal", "1", "75 g въглехидрати минават от <b>стомаха</b> в <b>червото</b> и се всмукват. Глюкозата в кръвта расте от ≈5 до ≈8 mmol/L за 25 min. <b>Мозъкът</b> я гори непрекъснато — ≈120 g на ден, без инсулин.", "75 g of carbohydrate pass from the <b>stomach</b> to the <b>gut</b> and are absorbed. Blood glucose rises from ≈5 to ≈8 mmol/L in 25 min. The <b>brain</b> burns it constantly — ≈120 g a day, without insulin."],
    ["Островчето: β- и α-клетки", "The islet: β- and α-cells", "Островче", "Islet", "2", "В <b>островчето на Лангерханс</b> β-клетките (≈60 %) отделят инсулин, а α-клетките (≈25 %) — глюкагон. <b>GLP-1 и GIP</b> от червото усилват инсулина ≈2 пъти още при всмукването. Инсулинът в островчето потиска α-клетките.", "In the <b>islet of Langerhans</b> β-cells (≈60 %) release insulin and α-cells (≈25 %) glucagon. <b>GLP-1 and GIP</b> from the gut double insulin while absorption is under way. Insulin inside the islet inhibits α-cells."],
    ["β-клетка: глюкоза → ATP → инсулин", "β-cell: glucose → ATP → insulin", "β-клетка", "β-cell", "3", "Глюкозата влиза през <b>GLUT2</b>, глюкокиназата я фосфорилира и митохондрията прави ATP. ATP затваря <b>K<sub>ATP</sub></b> каналите, мембраната се деполяризира, <b>Ca²⁺</b> влиза и гранулите с инсулин се сливат с мембраната.", "Glucose enters via <b>GLUT2</b>, glucokinase phosphorylates it and the mitochondrion makes ATP. ATP closes <b>K<sub>ATP</sub></b> channels, the membrane depolarises, <b>Ca²⁺</b> enters and insulin granules fuse with the membrane."],
    ["Мускул: GLUT4 излиза на мембраната", "Muscle: GLUT4 moves to the membrane", "Мускул", "Muscle", "4", "Инсулинът се свързва с <b>рецептора си</b> — тирозинкиназа. Везикули с <b>GLUT4</b> се вграждат в мембраната на мускула и мастната клетка и глюкозата влиза ≥15 пъти по-бързо. При <b>работа</b> контракцията вкарва GLUT4 и без инсулин.", "Insulin binds its <b>receptor</b>, a tyrosine kinase. <b>GLUT4</b> vesicles fuse with the membrane of muscle and fat cells and glucose enters ≥15 times faster. During <b>exercise</b> contraction inserts GLUT4 even without insulin."],
    ["Черен дроб: склад и помпа", "Liver: store and pump", "Черен дроб", "Liver", "5", "След хранене инсулинът кара хепатоцита да поема глюкоза и да трупа <b>гликоген</b>. На гладно <b>глюкагонът</b> през рецептор, G<sub>s</sub> и <b>cAMP</b> разгражда гликогена, а глюконеогенезата прави нова глюкоза — ≈0,85 mmol/min нощем.", "After a meal insulin makes the hepatocyte take up glucose and build <b>glycogen</b>. In fasting <b>glucagon</b>, via its receptor, G<sub>s</sub> and <b>cAMP</b>, breaks glycogen down and gluconeogenesis makes new glucose — ≈0.85 mmol/min at night."],
    ["Бъбрек: праг ≈10 mmol/L", "Kidney: threshold ≈10 mmol/L", "Бъбрек", "Kidney", "6", "Проксималният тубул връща цялата филтрирана глюкоза чрез <b>SGLT2</b> заедно с Na⁺. Над ≈10 mmol/L (180 mg/dL) преносителите се насищат и глюкозата остава в урината — <b>глюкозурия</b>, която повлича вода.", "The proximal tubule returns all filtered glucose via <b>SGLT2</b> together with Na⁺. Above ≈10 mmol/L (180 mg/dL) the transporters saturate and glucose stays in the urine — <b>glucosuria</b>, which drags water with it."],
    ["Тялото: равновесие или диабет", "The body: balance or diabetes", "Баланс", "Balance", "7", "Здравият връща глюкозата под 7,8 mmol/L за 2 h. При <b>тип 1</b> няма инсулин: глюкозата е > 14, мазнините стават <b>кетотела</b>. При <b>тип 2</b> инсулинът е висок, но тъканите не отговарят. Под ≈3,6 mmol/L идват глюкагон и <b>адреналин</b>.", "A healthy person brings glucose below 7.8 mmol/L within 2 h. In <b>type 1</b> there is no insulin: glucose is > 14 and fat turns into <b>ketone bodies</b>. In <b>type 2</b> insulin is high but tissues do not respond. Below ≈3.6 mmol/L glucagon and <b>adrenaline</b> step in."],
  ];
  const STG = SD.map(a => { L(a[0], a[1]); L(a[2], a[3]); L(a[5], a[6]); EN["#. " + a[0]] = "#. " + a[1]; EN[a[4] + ". " + a[0]] = a[4] + ". " + a[1]; EN[a[4] + ". " + a[2]] = a[4] + ". " + a[3]; EN["<span>" + a[4] + "</span>" + a[2]] = "<span>" + a[4] + "</span>" + a[3]; return { t: a[0], short: a[2], badge: a[4], d: a[5] }; });
  const LVL = ["body", "islet", "beta", "musc", "hep", "kid", "body"];
  const DEPTH = { body: 0, islet: 1, beta: 2, musc: 2, hep: 2, kid: 2 };

  // ---------- легенда по етап (3–7 реда; само цветовете в кадъра) ----------
  const LR = {
    glc: [hx(COL.glc), L("глюкоза", "glucose")], glcT2: [hx(COL.glc), L("глюкоза / GLUT2", "glucose / GLUT2")], glcT4: [hx(COL.glc), L("глюкоза / GLUT4", "glucose / GLUT4")],
    glcS: [hx(COL.glc), L("глюкоза / SGLT2", "glucose / SGLT2")], glcF: [hx(COL.glc), L("глюкоза (поток)", "glucose (flux)")],
    ins: [hx(COL.ins), L("инсулин", "insulin")], gcg: [hx(COL.gcg), L("глюкагон", "glucagon")],
    panc: [hx(COL.panc), L("панкреас", "pancreas"), "box"], liver: [hx(COL.liver), L("черен дроб", "liver"), "box"], stom: [hx(COL.stom), L("стомах и дуоденум", "stomach and duodenum"), "box"],
    vein: [hx(COL.vein), L("портална вена и съдове", "portal vein and vessels"), "box"], fatK: [hx(COL.fat), L("мастна тъкан / кетотела", "adipose tissue / ketones")],
    adr: [hx(COL.adr), L("надбъбрек (адреналин)", "adrenal (adrenaline)"), "box"],
    beta: ["#a690aa", L("β-клетки / инсулин", "β-cells / insulin"), "box"], alpha: ["#bc8a92", L("α-клетки / глюкагон", "α-cells / glucagon"), "box"],
    dlt: ["#917c92", L("δ-клетки", "δ-cells"), "box"], glp: [hx(COL.glp), "GLP-1, GIP"], cap: [hx(COL.cap), L("капиляр", "capillary"), "box"],
    acin: [hx(COL.acin), L("ацинуси (екзокринни)", "acini (exocrine)"), "box"],
    k: [hx(COL.k), L("K⁺ / K_ATP канал", "K⁺ / K_ATP channel")], ca: [hx(COL.ca), L("Ca²⁺ / Ca²⁺ канал", "Ca²⁺ / Ca²⁺ channel")],
    mito: [hx(COL.mito), L("митохондрия", "mitochondrion"), "box"], gran: [hx(COL.ins), L("инсулинови гранули", "insulin granules")],
    mem: [hx(COL.mem), L("мембрана (липиди)", "membrane (lipids)"), "box"],
    rec: [hx(COL.rec), L("инсулинов рецептор", "insulin receptor"), "box"], fib: [hx(COL.musc), L("мускулно влакно", "muscle fibre"), "box"],
    fatC: [hx(COL.lip), L("мастна клетка", "fat cell")], gpcr: [hx(COL.rec), L("рецептор + Gs", "receptor + Gs"), "box"], camp: [hx(COL.camp), "cAMP"],
    gly: [hx(COL.gly), L("гликоген", "glycogen")], sin: [hx(COL.cap), L("синусоид", "sinusoid"), "box"],
    na: [hx(COL.na), "Na⁺"], nka: [hx(COL.nka), L("Na⁺/K⁺-ATPase", "Na⁺/K⁺-ATPase"), "box"], wall: [hx(COL.wall), L("тубулна стена", "tubule wall"), "box"]
  };
  Object.keys(LR).forEach(k => { const [c, l, sh] = LR[k], i = `<i class="${sh || "dot"}" style="background:${c}"></i>`; if (EN[l]) EN[i + l] = i + EN[l]; });
  const LEGS = [["glc", "stom", "panc", "liver", "vein"], ["beta", "alpha", "dlt", "glp", "glc", "cap", "acin"], ["glcT2", "k", "ca", "mito", "gran", "mem", "cap"],
    ["glcT4", "ins", "rec", "fib", "fatC", "cap"], ["glcT2", "gcg", "ins", "gpcr", "camp", "gly", "sin"], ["glcS", "na", "nka", "wall", "cap"], ["glcF", "ins", "gcg", "panc", "liver", "fatK", "adr"]];
  const legRows = i => LEGS[i].map(k => LR[k]);
  const LB = {
    stom: L("стомах", "stomach"), gut: L("черво", "gut"), liver: L("черен дроб", "liver"), panc: L("панкреас", "pancreas"), brain: L("мозък", "brain"),
    beta: L("β-клетки", "β-cells"), alpha: L("α-клетки", "α-cells"), cap: L("капиляр", "capillary"), glp: "GLP-1, GIP",
    glut2: "GLUT2", mito: L("митохондрия", "mitochondrion"), katp: L("K(ATP) канал", "K(ATP) channel"), cav: L("Ca²⁺ канал", "Ca²⁺ channel"), gran: L("гранули", "granules"),
    rec: L("инсулинов рецептор", "insulin receptor"), glut4: L("GLUT4", "GLUT4"), fat: L("мастна клетка", "fat cell"), fib: L("мускулно влакно", "muscle fibre"),
    hep: L("хепатоцит", "hepatocyte"), gly: L("гликоген", "glycogen"), gcgr: L("рецептор на глюкагон", "glucagon receptor"), camp: "cAMP",
    pt: L("проксимален тубул", "proximal tubule"), sglt: "SGLT2", urine: L("глюкоза в урината", "urine glucose"), urine0: L("урина", "urine"),
    musc: L("мускули", "muscles"), kid: L("бъбрек", "kidney"), adip: L("мастна тъкан", "adipose tissue")
  };

  // ---------- макет (докато моделът липсва): имена от spec, ≈30 min след хранене + бавна вариация ----------
  const P0 = { beta: 100, sens: 100, meal: 75, ex: 0, insU: 8 };
  function MOCK() {
    const t = (typeof performance !== "undefined" ? performance.now() : Date.now()) / 1000, w = 0.5 + 0.5 * Math.sin(t * 0.12);
    const s = { G: 5.5 + 2.7 * w, I: 12 + 70 * w, Ii: 15 + 35 * w, Gcg: 70 - 37 * w, gut: 30 + 30 * w, iv: 0, sc: 0, scm: 0, Gly: 72 + 8 * w, K: 0.17 }, M = window.__M && window.__M[ID];
    if (M && M.derived && M.params0) { const p = Object.assign(M.params0(), P0); return Object.assign({ t }, s, M.derived(s, p), { p }); }
    return Object.assign({ t }, s, { mgdl: s.G * 18, sr: 1 + 11 * w, inc: 2, katp: 0.9 - 0.45 * w, Vb: -68 + 13 * w, glut4: 0.05 + 0.3 * w, Ra: 2.9, Riv: 0, Iabs: 0, HGP: 0.84 - 0.7 * w, GL: 0.42 - 0.39 * w, GNG: 0.4, GS: 0.1 + w, netL: 0.7 - 1.7 * w, gngf: 50, Ubr: 0.47, Uii: 0.2, Ug4: 0.2 + 1.7 * w, ren: 0, uglu: 0, adr: 1, Gcgt: 50, Kt: 0.17 }, { p: P0 });
  }

  // ---------- общи помощници (без заделяне на памет в кадъра) ----------
  let T_ = null; const _v = [], _q = [], _m = [];
  function tmp(T) { if (T_ === T) return; T_ = T; for (let k = 0; k < 6; k++) { _v[k] = new T.Vector3(); _q[k] = new T.Quaternion(); _m[k] = new T.Matrix4(); } _v.e = new T.Euler(); _v.s = new T.Vector3(); }
  const V3 = (T, a) => (a.isVector3 ? a.clone() : new T.Vector3(a[0], a[1], a[2]));
  function mkPath(T, pts, n) {
    let P = pts.map(p => V3(T, p));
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
  // сливане на геометрии (позиция, нормала и цвят, ако е наличен навсякъде)
  function merge(T, list) {
    let n = 0; const gs = list.map(g => { const q = g.index ? g.toNonIndexed() : g; if (!q.attributes.normal) q.computeVertexNormals(); n += q.attributes.position.count; return q; });
    const hasC = gs.every(q => q.attributes.color), hasU = gs.every(q => q.attributes.uv), P = new Float32Array(n * 3), N = new Float32Array(n * 3), C = hasC ? new Float32Array(n * 3) : null, UV = hasU ? new Float32Array(n * 2) : null; let o = 0;
    gs.forEach((q, i) => { const c = q.attributes.position.count; P.set(q.attributes.position.array, o * 3); N.set(q.attributes.normal.array, o * 3); if (C) C.set(q.attributes.color.array.subarray(0, c * 3), o * 3); if (UV) UV.set(q.attributes.uv.array.subarray(0, c * 2), o * 2); o += c; if (q !== list[i]) q.dispose(); list[i].dispose(); });
    const g = new T.BufferGeometry(); g.setAttribute("position", new T.BufferAttribute(P, 3)); g.setAttribute("normal", new T.BufferAttribute(N, 3)); if (C) g.setAttribute("color", new T.BufferAttribute(C, 3)); if (UV) g.setAttribute("uv", new T.BufferAttribute(UV, 2)); return g;
  }
  const sph = (T, r, x, y, z, s) => { const g = new T.SphereGeometry(r, s || 10, Math.max(6, ((s || 10) * 0.7) | 0)); g.translate(x || 0, y || 0, z || 0); return g; };
  const tube = (T, pts, r, segs, rs) => new T.TubeGeometry(new T.CatmullRomCurve3(pts.map(p => V3(T, p)), false, "centripetal"), segs || 40, r, rs || 8, false);
  function lumpy(T, r, x, y, z, seed, sx, sy, sz, amp, seg) {
    const lo = LOW(), s0 = seg || (lo ? 16 : 22), g = new T.SphereGeometry(1, s0, Math.max(8, (s0 * 0.72) | 0)), p = g.attributes.position, f = 2.3, ph = seed * 1.7, a = amp == null ? 0.1 : amp;
    for (let i = 0; i < p.count; i++) { const X = p.getX(i), Y = p.getY(i), Z = p.getZ(i), d = 1 + a * (Math.sin(X * f + ph) * Math.cos(Y * f * 1.3 - Z * f) + 0.6 * Math.sin(Y * f * 2.3 + Z * f * 1.9 + ph) + 0.4 * Math.cos(X * f * 3.1 - Y * f * 2.7 + Z * f * 3.7 + ph));
      p.setXYZ(i, X * d * r * (sx || 1) + x, Y * d * r * (sy || 1) + y, Z * d * r * (sz || 1) + z); }
    g.computeVertexNormals(); return g;
  }
  // заоблена „кутия“ (суперелипсоид) — обемна полиедрична клетка; half: само задната половина (z < 0), отворена към камерата
  function sbox(T, sx, sy, sz, e, seed, half) {
    const g = half ? new T.SphereGeometry(1, 40, 28, Math.PI, Math.PI) : new T.SphereGeometry(1, 30, 20), p = g.attributes.position, ph = (seed || 1) * 2.1;
    const pw = (v) => Math.sign(v) * Math.pow(Math.abs(v), e);
    for (let i = 0; i < p.count; i++) { const X = p.getX(i), Y = p.getY(i), Z = p.getZ(i), d = 1 + 0.07 * Math.sin(X * 3.1 + ph) * Math.cos(Y * 2.7 - Z * 2.3 + ph) + 0.03 * Math.sin(X * 7.3 - Y * 6.1 + Z * 5.7 + ph); p.setXYZ(i, pw(X) * sx * d, pw(Y) * sy * d, pw(Z) * sz * d); }
    g.computeVertexNormals(); return g;
  }
  function molGeo(T, k) {
    if (k === "glc") return new T.TorusGeometry(0.5, 0.17, 6, 6);
    if (k === "ins") return merge(T, [0, 1, 2, 3, 4, 5].map(j => { const a = j / 6 * Math.PI * 2; return sph(T, 0.3, Math.cos(a) * 0.38, (j % 2 ? 0.12 : -0.12), Math.sin(a) * 0.38, 8); }));
    if (k === "gcg") return merge(T, [sph(T, 0.24, -0.5, 0, 0, 8), sph(T, 0.24, -0.17, 0.1, 0, 8), sph(T, 0.24, 0.17, -0.06, 0, 8), sph(T, 0.24, 0.5, 0.08, 0, 8)]);
    if (k === "camp") return merge(T, [new T.TorusGeometry(0.34, 0.12, 5, 5), sph(T, 0.2, 0.5, 0.0, 0, 8)]);
    if (k === "rbc") { const pr = []; for (let j = 0; j <= 12; j++) { const r = j / 12, h = 0.5 * Math.sqrt(Math.max(0, 1 - r * r)) * (0.207 + 2.003 * r * r - 1.123 * r * r * r * r); pr.push(new T.Vector2(Math.max(0.001, r), h)); }
      for (let j = 12; j >= 0; j--) { const r = j / 12, h = 0.5 * Math.sqrt(Math.max(0, 1 - r * r)) * (0.207 + 2.003 * r * r - 1.123 * r * r * r * r); pr.push(new T.Vector2(Math.max(0.001, r), -h)); }
      const g = new T.LatheGeometry(pr, 18); g.computeVertexNormals(); return g; }
    if (k === "ket") return merge(T, [sph(T, 0.32, -0.25, 0, 0, 8), sph(T, 0.28, 0.25, 0.08, 0, 8), sph(T, 0.18, 0.5, -0.15, 0, 6)]);
    return sph(T, 0.42, 0, 0, 0, 10);
  }
  function pmat(T, hex, o) { return new T.MeshStandardMaterial(Object.assign({ color: lin(T, hex), roughness: 0.5, metalness: 0, emissive: lin(T, hex), emissiveIntensity: 0.14, envMapIntensity: 0.6 }, o || {})); }
  function glowMat(T, hex, op) { return new T.MeshBasicMaterial({ color: lin(T, hex), transparent: true, opacity: op || 0.5, blending: T.AdditiveBlending, depthWrite: false, toneMapped: false }); }
  function pool(T, par, geo, mat, max, ro) {
    const m = new T.InstancedMesh(geo, mat, Math.max(1, max)); m.count = 0; m.frustumCulled = false; m.instanceMatrix.setUsage(T.DynamicDrawUsage); if (ro != null) m.renderOrder = ro; par.add(m);
    return { m, k: 0, max: Math.max(1, max) };
  }
  function put(P, pos, s, q) { if (P.k >= P.max || s <= 0.0001) return; _v.s.set(s, s, s); _m[0].compose(pos, q || _q[5], _v.s); P.m.setMatrixAt(P.k++, _m[0]); }
  function endP(P) { P.m.count = P.k; P.m.instanceMatrix.needsUpdate = true; P.k = 0; }
  function stream(P, paths, n, o) {
    o = o || {}; const R = RNG(o.seed || (n * 7 + paths.length * 13)), ph = new Float32Array(n), j = new Float32Array(n * 3), sp = new Float32Array(n);
    for (let i = 0; i < n; i++) { ph[i] = R(); j[3 * i] = R() * 2 - 1; j[3 * i + 1] = R() * 2 - 1; j[3 * i + 2] = R() * 2 - 1; sp[i] = 0.8 + 0.4 * R(); }
    return { P, paths, n, ph, j, sp, acc: 0, jit: o.jit || 0, size: o.size || 1, fade: o.fade == null ? 0.12 : o.fade, spin: o.spin == null ? 1 : o.spin };
  }
  function runS(S, cnt, speed, dt, t) {
    if (!S) return; S.acc += dt * speed; const n = Math.min(S.n, Math.round(cnt)), v = _v[1], q = _q[1], e = _v.e, NP = S.paths.length;
    for (let i = 0; i < n; i++) {
      const u = (S.ph[i] + S.acc * S.sp[i]) % 1, pa = S.paths[i % NP]; pathAt(pa, u, v);
      if (S.jit) { const w = Math.sin(u * Math.PI); v.x += S.jit * S.j[3 * i] * w; v.y += S.jit * S.j[3 * i + 1] * w; v.z += S.jit * S.j[3 * i + 2] * w; }
      const f = S.fade > 0 ? Math.min(1, u / S.fade, (1 - u) / S.fade) : 1;
      e.set(S.j[3 * i] * 3 + t * S.spin * S.j[3 * i + 1], S.j[3 * i + 1] * 3 + t * S.spin * 0.7, S.j[3 * i + 2] * 3); q.setFromEuler(e);
      put(S.P, v, S.size * f, q);
    }
  }
  function canvasTex(T, w, h, draw, rep) {
    const c = document.createElement("canvas"); c.width = w; c.height = h; const g = c.getContext("2d"); draw(g, w, h);
    const t = new T.CanvasTexture(c); t.wrapS = t.wrapT = T.RepeatWrapping; if (rep) t.repeat.set(rep[0], rep[1]); t.anisotropy = 4; return t;
  }
  // зърнеста текстура на цитоплазма/тъкан (тъмни и светли петна, без плосък цвят)
  const grainTex = (T, base, seed, rep, n) => canvasTex(T, 256, 256, (c, w, h) => { c.fillStyle = base; c.fillRect(0, 0, w, h); const R0 = RNG(seed);
    for (let k = 0; k < (n || 2400); k++) { const v = R0(), a = 0.08 + 0.18 * R0(); c.fillStyle = v < 0.5 ? `rgba(30,10,20,${a})` : `rgba(255,220,225,${a * 0.6})`; c.beginPath(); c.arc(R0() * w, R0() * h, 0.8 + R0() * 2.6, 0, 6.283); c.fill(); } }, rep);
  function stdOnly(o) { const r = Object.assign({}, o); ["clearcoat", "clearcoatRoughness", "sheen", "transmission"].forEach(k => delete r[k]); return r; }
  function physMat(T, hex, o, real) {
    o = o || {};
    if (!real) return new T.MeshStandardMaterial(Object.assign({ color: lin(T, hex), roughness: 0.7, metalness: 0 }, stdOnly(o)));
    return new T.MeshPhysicalMaterial(Object.assign({ color: lin(T, hex), roughness: 0.55, metalness: 0, clearcoat: LOW() ? 0.3 : 0.55, clearcoatRoughness: 0.3, envMapIntensity: 0.8 }, o));
  }
  // полупрозрачна обвивка: по-плътна по ръба (Френел), без неонов контур
  function shellMat(T, hex, op, o, real) {
    const m = physMat(T, hex, Object.assign({ transparent: true, depthWrite: false, roughness: 0.42, side: T.DoubleSide }, o || {}), real), U = { uOp: { value: op } }; m.userData.U = U;
    m.onBeforeCompile = sh => { sh.uniforms.uOp = U.uOp; sh.fragmentShader = sh.fragmentShader.replace("#include <common>", "#include <common>\nuniform float uOp;")
      .replace("#include <dithering_fragment>", "#include <dithering_fragment>\n{float fr=pow(1.0-abs(dot(normalize(vNormal),normalize(vViewPosition))),2.0);gl_FragColor.a=mix(uOp,min(0.92,uOp*2.4+0.25),fr);}"); };
    return m;
  }
  function orgMat(T, hex, o, real) {
    if (real && window.ORG && ORG.material) { try { return ORG.material({ color: lin(T, hex) }, Object.assign({ roughness: 0.7, clearcoat: 0.5, variation: 0.2, scale: 60, tint: [0.95, 0.82, 0.84], dark: 0.3 }, o || {})); } catch (e) { /* обикновен */ } }
    return physMat(T, hex, { roughness: 0.62 }, real);
  }
  function recolor(T, g, hex) {
    const c = g.attributes.color, b = lin(T, hex); if (!c) return g;
    for (let i = 0; i < c.count; i++) { const l = Math.pow(0.2126 * c.getX(i) + 0.7152 * c.getY(i) + 0.0722 * c.getZ(i), 1 / 2.2), f = 0.7 + 0.55 * l; c.setXYZ(i, b.r * f, b.g * f, b.b * f); }
    c.needsUpdate = true; return g;
  }
  function molM(T, real, o) {
    o = o || {};
    if (!real) return new T.MeshStandardMaterial(Object.assign({ color: 0xffffff, roughness: 0.6, metalness: 0, vertexColors: true, emissive: new T.Color(0), emissiveIntensity: 1 }, stdOnly(o)));
    return new T.MeshPhysicalMaterial(Object.assign({ color: 0xffffff, vertexColors: true, roughness: 0.5, metalness: 0, clearcoat: 0.35, clearcoatRoughness: 0.4, envMapIntensity: 0.7, emissive: new T.Color(0), emissiveIntensity: 1 }, o));
  }
  function paintGeo(T, g, hex) {
    const p = g.attributes.position, n = p.count, c = new Float32Array(n * 3), b = lin(T, hex);
    for (let i = 0; i < n; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i), f = 0.82 + 0.16 * Math.sin(x * 9.3 + y * 7.1) * Math.cos(z * 8.1 - y * 5.7); c[3 * i] = b.r * f; c[3 * i + 1] = b.g * f; c[3 * i + 2] = b.b * f; }
    g.setAttribute("color", new T.BufferAttribute(c, 3)); return g;
  }
  const ld = (ctx, T, url) => (typeof MK !== "undefined" && MK.loadMesh ? MK.loadMesh(T, url).then(g => (ctx.dead ? null : g.clone())) : Promise.reject(new Error("MK")));
  // PDB → височина hgt по y; мембранните белтъци пазят y = 0 (средата на двуслоя)
  function normMol(T, g, hgt, keepY) { g.computeBoundingBox(); const b = g.boundingBox, c = b.getCenter(new T.Vector3()), sz = b.getSize(new T.Vector3()); g.translate(-c.x, keepY ? 0 : -c.y, -c.z); const k = hgt / Math.max(1e-6, keepY ? sz.y : Math.max(sz.x, sz.y, sz.z)); g.scale(k, k, k); g.computeVertexNormals(); return g; }
  const slot = (T, p, n) => ({ p: V3(T, p), n: V3(T, n).normalize() });
  // инстанции на белтък: схематичен веднага (или sch); PDB (един или няколко файла) го заменя в „Реалистичен“
  function protInst(ctx, T, par, slots, hex, size, urls, o) {
    o = o || {}; const g0 = paintGeo(T, o.sch || lumpy(T, size * 0.5, 0, o.dy || 0, 0, o.seed || 3, o.sx || 0.8, o.sy || 1.1, o.sz || 0.8, 0.13), hex);
    const mat = molM(T, ctx.real, { emissive: lin(T, hex), emissiveIntensity: o.em || 0.08 }), m = new T.InstancedMesh(g0, mat, Math.max(1, slots.length)); m.renderOrder = o.ro || 0;
    slots.forEach((s, i) => { _q[0].setFromUnitVectors(_v[0].set(0, 1, 0), _v[1].copy(s.n)); _q[1].setFromAxisAngle(_v[0].set(0, 1, 0), i * 2.1); _q[0].multiply(_q[1]); _v.s.setScalar(1); _m[0].compose(s.p, _q[0], _v.s); m.setMatrixAt(i, _m[0]); });
    m.instanceMatrix.needsUpdate = true; m.frustumCulled = false; par.add(m);
    if (ctx.real && urls) Promise.all([].concat(urls).map(u => ld(ctx, T, u))).then(gs => { if (ctx.dead || gs.some(x => !x)) return; let g = gs.length > 1 ? merge(T, gs.map(x => (x.index ? x.toNonIndexed() : x))) : gs[0];
      if (!g.attributes.color) paintGeo(T, g, hex); else recolor(T, g, hex); normMol(T, g, size * (o.pk || 1), !!o.mem); if (o.dy2) g.translate(0, o.dy2 * size, 0); const old = m.geometry; m.geometry = g; old.dispose(); }).catch(e => { if (!ctx.dead) console.warn("glucose-3d:", urls, e && e.message); });
    return m;
  }
  function scaleBar(T, len, label, size) {
    try { if (window.S1K && S1K.scale) return S1K.scale(T, len, label, { size: size || 0.4, th: len * 0.012 }); } catch (e) { /* без линийка */ }
    return null;
  }
  function lvl(ctx, G, key) { const g = new ctx.T.Group(); g.name = "lv_" + key; G.scene.add(g); ctx.LV[key] = { g, base: 1 }; return g; }
  // еритроцити по път (тъмночервени, без светене)
  const rbcMat = (T, real) => physMat(T, COL.rbc, { roughness: 0.5, clearcoat: real ? 0.4 : 0, clearcoatRoughness: 0.35 }, real);
  // капиляр/съд: полупрозрачен ендотел (Френел) + еритроцити вътре
  function vessel(ctx, T, par, pts, r, nR, op) {
    const pa = mkPath(T, pts, 60), m = new T.Mesh(tube(T, pts, r, 64, ctx.low ? 12 : 18), shellMat(T, COL.cap, op || 0.16, { roughness: 0.35 }, ctx.real)); m.renderOrder = 3; par.add(m);
    return { pa, r, nR: nR || 0 };
  }
  function runRBC(P, ves, acc, sz) {
    const v = _v[1], q = _q[1], a = _v[2], b = _v[3];
    ves.forEach((c, ci) => { for (let r = 0; r < c.nR; r++) { const u = (r / c.nR + acc + ci * 0.137) % 1; pathAt(c.pa, Math.min(1, u + 0.01), a); pathAt(c.pa, u, v); b.subVectors(a, v).normalize(); q.setFromUnitVectors(_v[4].set(0, 1, 0), b);
      v.x += 0.18 * c.r * Math.sin(r * 2.3); v.z += 0.18 * c.r * Math.cos(r * 1.7); put(P, v, sz * Math.min(1, u / 0.04, (1 - u) / 0.04), q); } });
  }
  // CC BY кредит: само моделите от текущото ниво
  function orgCredit(ctx, lv) {
    const ids = (ctx.org && ctx.org[lv]) || [], wrap = ctx.G && ctx.G.cv.parentElement; if (!wrap) return;
    if (ids.length && window.ORG && ORG.credit) { try { ORG.credit(wrap, ids); } catch (e) { /* без надпис */ } }
    const cr = wrap.querySelector(".credit3d.org"); if (cr) cr.style.display = ids.length ? "" : "none";
    wrap.querySelectorAll(".credit3d:not(.org)").forEach(e => { e.style.display = lv === "body" ? "" : "none"; });
  }
  function orgUse(ctx, lv, id) { ctx.org = ctx.org || {}; const a = ctx.org[lv] = ctx.org[lv] || []; if (a.indexOf(id) < 0) a.push(id); if (ctx.si >= 0 && LVL[ctx.si] === lv) orgCredit(ctx, lv); }
  function pca(P) {
    const n = P.length / 3, c = [0, 0, 0]; for (let i = 0; i < n; i++) { c[0] += P[3 * i]; c[1] += P[3 * i + 1]; c[2] += P[3 * i + 2]; } c[0] /= n; c[1] /= n; c[2] /= n;
    const A = [[0, 0, 0], [0, 0, 0], [0, 0, 0]];
    for (let i = 0; i < n; i++) { const d = [P[3 * i] - c[0], P[3 * i + 1] - c[1], P[3 * i + 2] - c[2]]; for (let a = 0; a < 3; a++) for (let b = 0; b < 3; b++) A[a][b] += d[a] * d[b] / n; }
    const V = [[1, 0, 0], [0, 1, 0], [0, 0, 1]];
    for (let sw = 0; sw < 30; sw++) for (let p = 0; p < 2; p++) for (let q = p + 1; q < 3; q++) {
      if (Math.abs(A[p][q]) < 1e-12) continue; const th = 0.5 * Math.atan2(2 * A[p][q], A[q][q] - A[p][p]), cs = Math.cos(th), sn = Math.sin(th);
      for (let k = 0; k < 3; k++) { const a = A[k][p], b = A[k][q]; A[k][p] = cs * a - sn * b; A[k][q] = sn * a + cs * b; }
      for (let k = 0; k < 3; k++) { const a = A[p][k], b = A[q][k]; A[p][k] = cs * a - sn * b; A[q][k] = sn * a + cs * b; }
      for (let k = 0; k < 3; k++) { const a = V[k][p], b = V[k][q]; V[k][p] = cs * a - sn * b; V[k][q] = sn * a + cs * b; }
    }
    const ax = [0, 1, 2].map(k => ({ e: A[k][k], v: [V[0][k], V[1][k], V[2][k]] })).sort((a, b) => b.e - a.e).map(o => o.v);
    const ext = ax.map(v => { let lo = 1e9, hi = -1e9, sum = 0; for (let i = 0; i < n; i++) { const t = (P[3 * i] - c[0]) * v[0] + (P[3 * i + 1] - c[1]) * v[1] + (P[3 * i + 2] - c[2]) * v[2]; lo = Math.min(lo, t); hi = Math.max(hi, t); sum += t; } return { lo, hi, mean: sum / n }; });
    return { c, ax, ext };
  }

  // =====================================================================================
  // НИВО 1: ТЯЛО (1 ед. = 1 m × 3; седнало, лице към +z, дясната страна при x < 0). BodyParts3D → тялото: p' = 0,044·p + t
  // =====================================================================================
  const BS = 3, BD = [0.044, 0.0035, 0.309, -0.027];
  function buildBody(ctx, T, G) {
    const g = lvl(ctx, G, "body"), R = new T.Group(); R.scale.setScalar(BS); R.position.set(0, -0.19 * BS, -0.18 * BS); g.add(R); ctx.bR = R;
    const k = ctx.bk = ctx.low ? 0.55 : 1;
    ctx.bp = { glc: pool(T, R, molGeo(T, "glc"), pmat(T, COL.glc, { emissiveIntensity: 0.22 }), 130, 5), ins: pool(T, R, molGeo(T, "ins"), pmat(T, COL.ins, { emissiveIntensity: 0.22 }), 70, 5),
      gcg: pool(T, R, molGeo(T, "gcg"), pmat(T, COL.gcg, { emissiveIntensity: 0.2 }), 50, 5), ket: pool(T, R, molGeo(T, "ket"), pmat(T, COL.fat, { emissiveIntensity: 0.18 }), 40, 5) };
    ctx.bdM = new T.Matrix4().makeTranslation(BD[1], BD[2], BD[3]).multiply(new T.Matrix4().makeScale(BD[0], BD[0], BD[0]));
    const U = ["m/patient.txt", "m/bd_stom.txt", "m/bd_duo.txt", "m/bd_liver.txt", "m/bd_kidR.txt", "m/bd_kidL.txt", "m/bd_spleen.txt"];
    Promise.all(U.map(u => ld(ctx, T, u))).then(gs => { if (ctx.dead || gs.some(x => !x)) return; for (let i = 1; i < gs.length; i++) gs[i].applyMatrix4(ctx.bdM); onBody(ctx, T, gs); })
      .catch(e => { if (!ctx.dead) console.warn("glucose-3d: body", e && e.message); });
    void k;
  }
  function skinShader(m, U) {
    m.onBeforeCompile = sh => { Object.assign(sh.uniforms, U);
      sh.fragmentShader = sh.fragmentShader.replace("#include <common>", "#include <common>\nuniform float uOp;")
        .replace("#include <dithering_fragment>", "#include <dithering_fragment>\n{float fr=pow(1.0-abs(dot(normalize(vNormal),normalize(vViewPosition))),1.7);gl_FragColor.a=mix(uOp,0.96,fr);}"); };
  }
  const cen = g => { const p = g.attributes.position, c = new THREE.Vector3(); for (let i = 0; i < p.count; i++) { c.x += p.getX(i); c.y += p.getY(i); c.z += p.getZ(i); } return c.multiplyScalar(1 / Math.max(1, p.count)); };
  function onBody(ctx, T, gs) {
    if (ctx.dead) return; const [g, gSt, gDu, gLi, gKR, gKL, gSp] = gs, R = ctx.bR, real = ctx.real;
    g.computeVertexNormals(); const P = g.attributes.position.array, n = P.length / 3;
    let top = -9; for (let i = 0; i < n; i++) if (P[3 * i + 1] > top) top = P[3 * i + 1];
    let zB = 9, zF = -9; for (let i = 0; i < n; i++) { const x = P[3 * i], y = P[3 * i + 1], z = P[3 * i + 2]; if (Math.abs(x) < 0.03 && y > top - 0.12 && y < top - 0.06) { if (z < zB) zB = z; if (z > zF) zF = z; } }
    // кожа: полупрозрачна по Френел
    const U = ctx.skinU = { uOp: { value: real ? 0.26 : 0.32 } };
    const pre = new T.Mesh(g, new T.MeshBasicMaterial({ colorWrite: false, depthWrite: true, transparent: true, polygonOffset: true, polygonOffsetFactor: 1, polygonOffsetUnits: 2 })); pre.renderOrder = 2.5; R.add(pre);
    const sm = real ? new T.MeshPhysicalMaterial({ vertexColors: true, roughness: 0.56, clearcoat: ctx.low ? 0 : 0.14, clearcoatRoughness: 0.5, envMapIntensity: 0.5, transparent: true, depthWrite: true })
      : new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.8, envMapIntensity: 0.2, transparent: true, depthWrite: true });
    skinShader(sm, U); sm.depthFunc = T.LessEqualDepth; const skin = new T.Mesh(g, sm); skin.renderOrder = 3; R.add(skin);
    // стол (моделът е седнал)
    {
      let yb = 9, yf = 9, zb = 9, zk = -9;
      for (let i = 0; i < n; i++) { const x = P[3 * i], y = P[3 * i + 1], z = P[3 * i + 2]; if (y < yf) yf = y; if (Math.abs(x) < 0.2 && z > -0.16 && z < 0.14 && y < 0.15 && y < yb) yb = y;
        if (Math.abs(x) < 0.12 && y > 0.2 && y < 0.45 && z < zb) zb = z; if (Math.abs(x) < 0.25 && y > -0.05 && y < 0.25 && z > zk) zk = z; }
      const z0 = zb - 0.02, z1 = Math.min(zk - 0.05, z0 + 0.48), wS = 0.48, tS = 0.045, yS = yb - 0.004;
      const rr = (w, h, r) => { const s = new T.Shape(), x = -w / 2, y = -h / 2; s.moveTo(x + r, y); s.lineTo(x + w - r, y); s.quadraticCurveTo(x + w, y, x + w, y + r); s.lineTo(x + w, y + h - r); s.quadraticCurveTo(x + w, y + h, x + w - r, y + h); s.lineTo(x + r, y + h); s.quadraticCurveTo(x, y + h, x, y + h - r); s.lineTo(x, y + r); s.quadraticCurveTo(x, y, x + r, y); return s; };
      const ex = { depth: tS, bevelEnabled: true, bevelThickness: 0.012, bevelSize: 0.012, bevelSegments: 3, curveSegments: 6 };
      const cm = physMat(T, 0x3d4248, { roughness: 0.78, transparent: true }, real), lm = physMat(T, 0x9aa1a8, { roughness: 0.32, metalness: 0.85, transparent: true }, real), ch = new T.Group();   // прозрачен списък → сортира се след дълбочината на тялото
      const seat = new T.Mesh(new T.ExtrudeGeometry(rr(wS, z1 - z0, 0.05), ex), cm); seat.rotation.x = Math.PI / 2; seat.position.set(0, yS, (z0 + z1) / 2); ch.add(seat);
      const bH = 0.42, back = new T.Mesh(new T.ExtrudeGeometry(rr(wS * 0.92, bH, 0.05), Object.assign({}, ex, { depth: 0.035 })), cm); back.position.set(0, yS + 0.06 + bH / 2, z0 - 0.07); back.rotation.x = -0.12; ch.add(back);
      const lg = new T.CylinderGeometry(0.013, 0.011, 1, 12), hL = yS - tS - yf;
      [[-1, z0 + 0.04], [1, z0 + 0.04], [-1, z1 - 0.04], [1, z1 - 0.04]].forEach(([sx, z]) => { const l = new T.Mesh(lg, lm); l.scale.y = hL; l.position.set(sx * (wS / 2 - 0.04), yf + hL / 2, z); ch.add(l); });
      [-1, 1].forEach(sx => { const p = new T.Mesh(lg, lm); p.scale.y = 0.5; p.position.set(sx * (wS / 2 - 0.06), yS + 0.18, z0 - 0.055); ch.add(p); });
      ch.traverse(o => { if (o.isMesh) o.renderOrder = 2.6; }); R.add(ch);   // след дълбочината на тялото → не прозира през торса
    }
    // четириглави бедрени мускули (двете бедра): подмрежа, свита към оста на бедрото; светят ∝ Ug4
    const thA = [];
    [-1, 1].forEach(sd => { const tx = [], ty = []; [0.08, 0.16, 0.24, 0.32].forEach(z0 => { let sx = 0, sy = 0, c = 0; for (let i = 0; i < n; i++) { const x = P[3 * i] * sd, y = P[3 * i + 1], z = P[3 * i + 2]; if (x > 0.03 && x < 0.22 && y > -0.02 && y < 0.24 && Math.abs(z - z0) < 0.02) { sx += P[3 * i]; sy += y; c++; } } tx.push(c ? sx / c : 0.11 * sd); ty.push(c ? sy / c : 0.11); });
      thA.push(z => { const f = clamp((z - 0.08) / 0.24 * 3, 0, 2.999), i = Math.floor(f), w = f - i; return [tx[i] + (tx[i + 1] - tx[i]) * w, ty[i] + (ty[i + 1] - ty[i]) * w]; }); });
    ctx.musM = physMat(T, 0x5c1016, { roughness: 0.5, clearcoat: real ? 0.6 : 0, clearcoatRoughness: 0.25, emissive: lin(T, COL.glc), emissiveIntensity: 0 }, real);
    { const I = g.index.array; [-1, 1].forEach((sd, si) => { const ax = thA[si], inR = i => { const x = P[3 * i] * sd, y = P[3 * i + 1], z = P[3 * i + 2]; return x > 0.035 && x < 0.205 && y > -0.015 && y < 0.225 && z > 0.1 && z < 0.385; };
      const map = new Int32Array(n).fill(-1), pos = [], idx = [];
      for (let f = 0; f < I.length; f += 3) { const a = I[f], b = I[f + 1], c = I[f + 2]; if (!(inR(a) && inR(b) && inR(c))) continue;
        [a, b, c].forEach(v => { if (map[v] < 0) { map[v] = pos.length / 3; const z = P[3 * v + 2], [cx, cy] = ax(z), s = 0.76 * Math.pow(Math.max(0.12, Math.sin(Math.PI * clamp((z - 0.1) / 0.285, 0, 1))), 0.45); pos.push(cx + (P[3 * v] - cx) * s, cy + (P[3 * v + 1] - cy) * s, z); } idx.push(map[v]); }); }
      if (idx.length) { const mg = new T.BufferGeometry(); mg.setAttribute("position", new T.Float32BufferAttribute(pos, 3)); mg.setIndex(idx); mg.computeVertexNormals(); const me = new T.Mesh(mg, ctx.musM); me.renderOrder = 0; R.add(me); } }); }
    // --- органи (BodyParts3D, вече в рамката на тялото) ---
    const add = (geo, mat, ro) => { const m = new T.Mesh(geo, mat); m.renderOrder = ro == null ? 0.5 : ro; R.add(m); return m; };
    gSt.computeVertexNormals(); gDu.computeVertexNormals();
    ctx.stM = shellMat(T, COL.stom, real ? 0.34 : 0.4, { roughness: 0.5 }, real); add(gSt, ctx.stM, 2); add(gDu, ctx.stM, 2);
    const cS = cen(gSt), cD = cen(gDu), cL = cen(gLi), cSp = cen(gSp), cKR = cen(gKR), cKL = cen(gKL); gSp.dispose();
    // панкреас: главата в извивката на дуоденума, тялото пред аортата, опашката към хилуса на далака
    const V = (x, y, z) => new T.Vector3(x, y, z);
    const head = cD.clone().add(V(0.012, 0.0, -0.006)), tail = cSp.clone().add(V(-0.028, -0.012, 0.01)), neck = head.clone().add(V(0.03, 0.014, 0.004)), body = neck.clone().lerp(tail, 0.5).add(V(0, 0.01, 0.012));
    {
      const cur = new T.CatmullRomCurve3([head, neck, body, tail], false, "centripetal"), segs = 60, rs = 20, tg = new T.TubeGeometry(cur, segs, 1, rs, false), pa = tg.attributes.position, c = new T.Vector3();
      const rad = u => (u < 0.25 ? 0.021 - 0.03 * u : 0.0135 - 0.004 * (u - 0.25));
      for (let i = 0; i <= segs; i++) { const u = i / segs; cur.getPointAt(u, c); for (let j = 0; j <= rs; j++) { const k = i * (rs + 1) + j, x = pa.getX(k) - c.x, y = pa.getY(k) - c.y, z = pa.getZ(k) - c.z, lob = 1 + 0.09 * Math.sin(i * 1.9 + j * 2.3) * Math.cos(j * 1.3 - i * 0.7), r = rad(u) * lob * (Math.abs(y) > Math.abs(z) ? 0.8 : 1);
        pa.setXYZ(k, c.x + x * r, c.y + y * r * 0.85, c.z + z * r); } }
      tg.computeVertexNormals();
      ctx.pcM = orgMat(T, 0xb4566e, { tint: [0.96, 0.84, 0.86], variation: 0.28, scale: 180 }, real); ctx.pcM.emissive = lin(T, COL.ins); ctx.pcM.emissiveIntensity = 0;
      add(merge(T, [tg, sph(T, 0.02, head.x, head.y, head.z, 16), sph(T, 0.0095, tail.x, tail.y, tail.z, 12)]), ctx.pcM, 0.6);
    }
    // черен дроб (Sketchfab) в кутията на bd_liver; резерва — bd_liver
    gLi.computeBoundingBox(); const lb = gLi.boundingBox, lC = lb.getCenter(V(0, 0, 0)), lW = lb.max.x - lb.min.x;
    ctx.livM = [];
    const livFb = () => { const m = add(gLi, orgMat(T, COL.liver, {}, real), 0.4); ctx.livM.push(m.material); };
    if (window.ORG && ORG.load) ORG.load("liver").then(o => { if (ctx.dead) { o.userData.dispose(); return; } const h = new T.Group(); o.rotation.x = Math.PI / 2; h.add(o); ORG.fit(h, lW * 1.02); h.position.add(lC); R.add(h); ctx.livD = o.userData.dispose; gLi.dispose();
      o.traverse(m => { if (m.isMesh) { m.renderOrder = 0.4; m.material.emissive = lin(T, COL.glc); m.material.emissiveIntensity = 0; if (!real) { m.material.clearcoat = 0; m.material.envMapIntensity = 0.3; } ctx.livM.push(m.material); } }); orgUse(ctx, "body", "liver"); })
      .catch(() => { if (!ctx.dead) livFb(); }); else livFb();
    // бъбреци (Sketchfab), подравнени по главните оси на bd_kidR/L; надбъбреци върху горните полюси
    ctx.kidM = [];
    const kidFb = () => [gKR, gKL].forEach(k => { k.computeVertexNormals(); const m = add(k, orgMat(T, 0x8a3b3b, {}, real), 0.3); ctx.kidM.push(m.material); });
    if (window.ORG && ORG.load && !ctx.low) Promise.all([ORG.load("kidney"), ORG.load("kidney")]).then(ks => {
      if (ctx.dead) { ks.forEach(k => k.userData.dispose()); return; } ctx.kidD = ks.map(k => k.userData.dispose);
      ks.forEach((kg, side) => { const ref = side ? gKL : gKR; kg.updateMatrixWorld(true); const Pk = [], v = new T.Vector3();
        kg.traverse(o => { if (!o.isMesh) return; const a = o.geometry.attributes.position; for (let i = 0; i < a.count; i += 2) { v.fromBufferAttribute(a, i).applyMatrix4(o.matrixWorld); Pk.push(v.x, v.y, v.z); } });
        const A = pca(Pk), B = pca(ref.attributes.position.array), hil = Q => { const e = Q.ext[1]; return (e.mean - (e.lo + e.hi) / 2) > 0 ? -1 : 1; };
        const ba = [B.ax[0].slice(), B.ax[1].slice()]; if (ba[0][1] < 0) ba[0] = ba[0].map(x => -x);
        const med = [-Math.sign(B.c[0]), 0, 0.5]; if (ba[1][0] * med[0] + ba[1][2] * med[2] < 0) ba[1] = ba[1].map(x => -x);
        const aa = [A.ax[0].slice(), A.ax[1].map(x => x * hil(A))], cr = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
        const mB = new T.Matrix4().makeBasis(V(...ba[0]), V(...ba[1]), V(...cr(ba[0], ba[1]))), mA = new T.Matrix4().makeBasis(V(...aa[0]), V(...aa[1]), V(...cr(aa[0], aa[1])));
        const Rm = mB.multiply(mA.transpose()), s = (B.ext[0].hi - B.ext[0].lo) / Math.max(1e-6, A.ext[0].hi - A.ext[0].lo);
        const gg = new T.Group(); gg.add(kg); gg.quaternion.setFromRotationMatrix(Rm); gg.scale.setScalar(s);
        const cA = V(...A.c).multiplyScalar(s).applyQuaternion(gg.quaternion); gg.position.set(B.c[0], B.c[1], B.c[2]).sub(cA); R.add(gg);
        kg.traverse(o => { if (o.isMesh) { o.renderOrder = 0.3; o.material.emissive = lin(T, COL.glc); o.material.emissiveIntensity = 0; if (!real) { o.material.clearcoat = 0; o.material.envMapIntensity = 0.3; } ctx.kidM.push(o.material); } }); });
      gKR.dispose(); gKL.dispose(); orgUse(ctx, "body", "kidney");
    }).catch(() => { if (!ctx.dead) kidFb(); }); else kidFb();
    gKR.computeBoundingBox(); gKL.computeBoundingBox();
    ctx.adrM = physMat(T, 0x8f3f6e, { roughness: 0.6, emissive: lin(T, COL.adr), emissiveIntensity: 0 }, real);
    [[gKR.boundingBox, 1], [gKL.boundingBox, -1]].forEach(([b, sd]) => { const c = b.getCenter(V(0, 0, 0)); add(lumpy(T, 1, c.x + sd * 0.008, b.max.y + 0.004, c.z, 5 + sd, 0.016, 0.011, 0.008, 0.12, 14), ctx.adrM, 0.35); });
    // мозък (Sketchfab) в черепа
    if (window.ORG && ORG.load) ORG.load("brain", { clearcoat: 0.3 }).then(o => { if (ctx.dead) { o.userData.dispose(); return; } ctx.brD = o.userData.dispose; placeBrain(ctx, T, R, o, { top, zB, zF }); orgUse(ctx, "body", "brain"); }).catch(() => {});
    // сърце от ЕКГ
    const hrt = V(0.02, 0.49, 0.03);
    if (typeof makeRealHeart === "function") makeRealHeart(ctx.G).then(Hh => {
      if (ctx.dead) return; const hw = new T.Group(); hw.position.copy(hrt); hw.scale.setScalar(0.115 / 5.6); hw.rotation.set(-0.3, 0, 0.49); hw.add(Hh.root); R.add(hw);
      Hh.root.traverse(o => { if (o.isMesh) o.renderOrder = 0.8; }); if (!ctx.real && ctx.G.scene.environment) { ctx.G.scene.environment.dispose(); ctx.G.scene.environment = null; }
    }).catch(e => { if (!(e && e.dead) && !ctx.dead) console.warn("glucose-3d: heart", e && e.message); });
    // голям оментум (мастна тъкан) пред червата — само на последния етап
    ctx.omen = add(lumpy(T, 1, 0.005, 0.2, 0.085, 9, 0.12, 0.075, 0.03, 0.14, 28), shellMat(T, COL.fat, 0.3, { roughness: 0.5 }, real), 2.2); ctx.omen.visible = false;
    // --- съдове и пътища (изчислени от геометрията) ---
    const smv = cD.clone().add(V(0.012, -0.03, 0.006)), pvN = neck.clone().add(V(-0.004, 0.0, -0.013)), porta = lC.clone().add(V(0.02, -0.028, -0.012));
    const hv = lC.clone().add(V(0.03, 0.03, -0.02)), arch = V(0.012, 0.565, 0.0), carot = V(0.028, 0.66, 0.005), brain = V(0, top - 0.09, (zB + zF) / 2);
    const dA = [V(0.008, 0.5, -0.035), V(0.006, 0.4, -0.04), V(0.004, 0.3, -0.035), V(0.0, 0.2, -0.02)];
    const fem = sd => { const [x1, y1] = thA[sd](0.14), [x2, y2] = thA[sd](0.26); return [V(0.055 * (sd ? 1 : -1), 0.14, 0.0), V(x1, y1 + 0.02, 0.14), V(x2, y2 + 0.02, 0.26)]; };
    const sv = [tail, body.clone().add(V(0, -0.004, -0.012)), pvN];
    const VP = { gutTop: V(cS.x - 0.02, cS.y + 0.06, cS.z - 0.01) };
    const vm = physMat(T, COL.vein, { roughness: 0.45, transparent: true, opacity: 0.75, emissive: lin(T, COL.vein), emissiveIntensity: 0.08 }, real);
    const vg = [tube(T, [smv, pvN, porta], 0.0055, 30, 10), tube(T, sv, 0.0035, 30, 8), tube(T, [hv, V(0.015, 0.45, 0.0), hrt], 0.006, 24, 8), tube(T, [hrt, arch, carot, brain], 0.0035, 30, 8), tube(T, [arch].concat(dA), 0.005, 30, 8)];
    [0, 1].forEach(sd => vg.push(tube(T, [dA[3]].concat(fem(sd)), 0.0035, 24, 8)));
    [cKR, cKL].forEach(c => vg.push(tube(T, [V(0.004, c.y, -0.035), c], 0.0028, 10, 6)));
    add(merge(T, vg), vm, 0.7);
    // путь на храната: хранопровод → стомах → пилор → дуоденум (по ъгъла около центъра на С-извивката)
    const duP = []; { const pa = gDu.attributes.position, bins = []; for (let b = 0; b < 14; b++) bins.push([0, 0, 0, 0]);
      for (let i = 0; i < pa.count; i++) { const x = pa.getX(i) - cD.x, y = pa.getY(i) - cD.y; let a = Math.atan2(y, x); if (a < 0) a += 2 * Math.PI; const f = (a - 1.2) / (5.4 - 1.2); if (f < 0 || f >= 1) continue; const b = bins[Math.floor(f * 14)]; b[0] += pa.getX(i); b[1] += pa.getY(i); b[2] += pa.getZ(i); b[3]++; }
      bins.forEach(b => { if (b[3] > 3) duP.push(V(b[0] / b[3], b[1] / b[3], b[2] / b[3])); }); }
    if (duP.length < 3) duP.push(cD.clone().add(V(-0.02, 0.02, 0)), cD.clone().add(V(-0.03, -0.02, 0)), cD.clone().add(V(0.01, -0.03, 0)));
    const food = mkPath(T, [VP.gutTop, cS, cS.clone().lerp(duP[0], 0.5)].concat(duP), 60);
    const absP = [0.3, 0.5, 0.7].map(f => { const q = duP[Math.min(duP.length - 1, Math.floor(f * duP.length))]; return mkPath(T, [q, smv, pvN, porta, lC], 40); });
    const sys = { brain: mkPath(T, [lC, hv, V(0.015, 0.45, 0.0), hrt, arch, carot, brain], 50), musc: [0, 1].map(sd => mkPath(T, [lC, hv, hrt, arch].concat(dA, fem(sd)), 60)),
      kid: [cKR, cKL].map(c => mkPath(T, [hrt, arch, dA[0], dA[1], V(0.004, c.y, -0.035), c], 40)) };
    const panc = [mkPath(T, [body, sv[1], pvN, porta, lC], 30), mkPath(T, [neck, pvN, porta, lC], 24), mkPath(T, [tail, sv[1], pvN, porta, lC], 34)];
    const omC = V(0.005, 0.2, 0.085), ket = [-1, 0, 1].map(s => mkPath(T, [omC.clone().add(V(0.05 * s, -0.02, 0.01)), V(0.01 * s, 0.25, 0.0), V(-0.01, 0.33, -0.02), hv, hrt], 30));
    const k = ctx.bk;
    ctx.bS = { food: stream(ctx.bp.glc, [food], Math.round(40 * k), { size: 0.011, jit: 0.006, seed: 3 }), abs: stream(ctx.bp.glc, absP, Math.round(30 * k), { size: 0.008, jit: 0.002, seed: 4 }),
      brain: stream(ctx.bp.glc, [sys.brain], Math.round(24 * k), { size: 0.0075, jit: 0.0015, seed: 5 }), musc: stream(ctx.bp.glc, sys.musc, Math.round(30 * k), { size: 0.0075, jit: 0.0015, seed: 6 }),
      kid: stream(ctx.bp.glc, sys.kid, Math.round(12 * k), { size: 0.0065, jit: 0.001, seed: 7 }), ins: stream(ctx.bp.ins, panc, Math.round(36 * k), { size: 0.0075, jit: 0.002, seed: 8 }),
      insS: stream(ctx.bp.ins, sys.musc, Math.round(24 * k), { size: 0.0065, jit: 0.0015, seed: 9 }), gcg: stream(ctx.bp.gcg, panc, Math.round(30 * k), { size: 0.0075, jit: 0.002, seed: 10 }),
      ket: stream(ctx.bp.ket, ket, Math.round(30 * k), { size: 0.0075, jit: 0.004, seed: 11 }) };
    ctx.bA = { stom: cS.clone().add(V(0.035, 0.02, 0.02)), gut: duP[Math.floor(duP.length * 0.45)].clone().add(V(-0.02, 0, 0.02)), liver: lC.clone().add(V(-0.05, 0.01, 0.03)), panc: body.clone().add(V(0.02, -0.004, 0.012)),
      brain: V(0.0, top - 0.04, zF - 0.02), musc: V(thA[1](0.16)[0] + 0.04, thA[1](0.16)[1] + 0.05, 0.16), kid: cKL.clone().add(V(0.03, -0.01, 0)), adip: omC.clone().add(V(-0.05, -0.03, 0.03)) };
    if (ctx.msg) { ctx.msg.remove(); ctx.msg = null; }
  }
  // мозък: ориентация по мозъчния ствол (както в hpaxis-3d), вписан в черепа
  function placeBrain(ctx, T, R, o, head) {
    const h = new T.Group(); h.add(o); h.rotation.y = 0.888; ORG.fit(h, 1);
    o.traverse(m => { if (m.isMesh) { m.material.transparent = true; m.material.opacity = 0.85; m.renderOrder = 1.2; if (!ctx.real) { m.material.clearcoat = 0; m.material.envMapIntensity = 0.3; } } });
    const B = new T.Group(); B.add(h); B.updateMatrixWorld(true);
    const pts = [], v = new T.Vector3();
    h.traverse(m => { if (!m.isMesh) return; m.updateMatrixWorld(true); const a = m.geometry.attributes.position, st = Math.max(1, Math.floor(a.count / 3000)); for (let i = 0; i < a.count; i += st) pts.push(v.fromBufferAttribute(a, i).applyMatrix4(m.matrixWorld).clone()); });
    let bb = new T.Box3().setFromPoints(pts); const Hh = bb.max.y - bb.min.y;
    let sx = 0, c = 0; pts.forEach(p => { if (p.y < bb.min.y + 0.2 * Hh) { sx += p.x; c++; } }); const xb = c ? sx / c : 0;
    if (xb < (bb.min.x + bb.max.x) / 2) { h.rotation.y += Math.PI; h.position.x = -h.position.x; h.position.z = -h.position.z; pts.forEach(p => { p.x = -p.x; p.z = -p.z; }); bb = new T.Box3().setFromPoints(pts); }
    const Lx = bb.max.x - bb.min.x, zc = (bb.min.z + bb.max.z) / 2, Lb = clamp(0.8 * (head.zF - head.zB), 0.14, 0.18), k = Lb / Lx; B.rotation.y = Math.PI / 2; B.scale.setScalar(k);
    const cy = (bb.min.y + bb.max.y) / 2, cz = (head.zB + head.zF) / 2 - 0.006, yTop = head.top - 0.014, ccx = (bb.min.x + bb.max.x) / 2;
    B.position.set(-k * zc, yTop - k * (bb.max.y - cy) - k * cy, cz + k * ccx); R.add(B);
  }
  function updBody(ctx, S, dt, t, i) {
    const B = ctx.bS; if (!B) return; const tp = S.tempo, last = i === 6, k = ctx.bk;
    runS(B.food, (6 + 30 * clamp(S.gut / 50, 0, 1)) * k, 0.05 * tp, dt, t);
    runS(B.abs, 26 * S.nRa * k, 0.08 * tp, dt, t);
    runS(B.brain, 18 * S.nUbr * Math.min(1.4, S.nG) * k, 0.07 * tp, dt, t);
    runS(B.musc, (4 + 22 * S.nUg4) * Math.min(1.3, S.nG) * k, 0.06 * tp, dt, t);
    runS(B.kid, (last ? 3 + 9 * S.nRen : 3) * Math.min(1.5, S.nG) * k, 0.06 * tp, dt, t);
    if (last) { runS(B.ins, 34 * S.nSr * k, 0.07 * tp, dt, t); runS(B.insS, 22 * S.nI * k, 0.06 * tp, dt, t); runS(B.gcg, 14 * S.nGcg * k, 0.07 * tp, dt, t); runS(B.ket, 26 * S.nK * k, 0.05 * tp, dt, t); }
    if (ctx.omen) ctx.omen.visible = last;
    const pul = 0.8 + 0.2 * Math.sin(t * 3);
    if (ctx.pcM) ctx.pcM.emissiveIntensity = last ? 0.55 * S.nSr * pul : 0.04;
    ctx.livM && ctx.livM.forEach(m => { m.emissiveIntensity = last ? 0.22 * clamp(Math.abs(S.netL), 0, 1.5) * pul : 0; });
    ctx.kidM && ctx.kidM.forEach(m => { m.emissiveIntensity = last ? 0.35 * S.nRen * pul : 0; });
    if (ctx.musM) ctx.musM.emissiveIntensity = last ? 0.3 * clamp(S.nUg4, 0, 1.5) * pul : 0;
    if (ctx.adrM) ctx.adrM.emissiveIntensity = last ? 0.08 + 0.8 * S.nAdr * (0.6 + 0.4 * Math.sin(t * 6)) : 0;
  }

  // =====================================================================================
  // НИВО 2: ОСТРОВЧЕ НА ЛАНГЕРХАНС (1 ед. = 15 µm; Ø ≈150 µm; предната четвърт е отрязана)
  // =====================================================================================
  // срез на тъкан: 2D Voronoi (отрязване с полуравнини) → призми със заоблен преден ръб; предната равнина е разрезът (z ≈ 0)
  function clipH(P, nx, ny, c) {
    const o = []; for (let k = 0; k < P.length; k++) { const a = P[k], b = P[(k + 1) % P.length], da = nx * a[0] + ny * a[1] - c, db = nx * b[0] + ny * b[1] - c;
      if (da <= 0) o.push(a); if ((da < 0) !== (db < 0)) { const t = da / (da - db); o.push([a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t]); } }
    return o;
  }
  function voro(S, B) {
    return S.map((s, i) => { let P = [[s[0] - B, s[1] - B], [s[0] + B, s[1] - B], [s[0] + B, s[1] + B], [s[0] - B, s[1] + B]];
      for (let j = 0; j < S.length && P.length > 2; j++) { const q = S[j], dx = q[0] - s[0], dy = q[1] - s[1]; if (j === i || dx * dx + dy * dy > 4 * B * B) continue; P = clipH(P, dx, dy, (dx * (s[0] + q[0]) + dy * (s[1] + q[1])) / 2); }
      return P; });
  }
  function prism(T, P, ins, D, bev, col) {
    let cx = 0, cy = 0; P.forEach(p => { cx += p[0]; cy += p[1]; }); cx /= P.length; cy /= P.length;
    const sh = new T.Shape(P.map(p => { const dx = p[0] - cx, dy = p[1] - cy, l = Math.hypot(dx, dy) || 1, k = Math.max(0.3, 1 - ins / l); return new T.Vector2(cx + dx * k, cy + dy * k); }));
    const g = new T.ExtrudeGeometry(sh, { depth: D, bevelEnabled: true, bevelThickness: bev, bevelSize: bev * 0.7, bevelSegments: LOW() ? 1 : 2, curveSegments: 1 }); g.translate(0, 0, -D);
    const n = g.attributes.position.count, c = new Float32Array(n * 3); for (let i = 0; i < n; i++) { c[3 * i] = col.r; c[3 * i + 1] = col.g; c[3 * i + 2] = col.b; }
    g.setAttribute("color", new T.BufferAttribute(c, 3)); return g;
  }
  // хистологични тонове: типът личи по лек оттенък (β — сиво-лилав, α — по-топъл розов, δ — по-тъмен сив)
  const IC = { b: 0xa690aa, a: 0xbc8a92, d: 0x917c92, nI: 0x5d4868, nA: 0x472a50, zy: 0xb04c6c, str: 0x5e3c4a };
  function buildIslet(ctx, T, G) {
    const g = lvl(ctx, G, "islet"), real = ctx.real, lo = ctx.low, R = RNG(5), RI = 5, RT = lo ? 13 : 14.5, bev = 0.09, zf = bev;
    // фенестрирани капиляри в равнината на среза, през островчето
    const CP = [[[-13, 3.6, -0.2], [-6, 2.2, -0.16], [-1.5, 1.2, -0.12], [2.5, 1.7, -0.12], [6, 3.4, -0.16], [13, 5.4, -0.2]],
      [[-13, -4.4, -0.2], [-5, -1.9, -0.16], [0, -0.9, -0.12], [4, -2.3, -0.12], [13, -4.8, -0.2]], [[-1.6, 12, -0.2], [-0.6, 5, -0.16], [0.6, 1.4, -0.12], [1.2, -3.5, -0.12], [2.8, -12, -0.2]]];
    ctx.iVes = CP.map((p, j) => vessel(ctx, T, g, p, j === 2 ? 0.38 : 0.45, lo ? 16 : 26, 0.22));
    const seg = []; ctx.iVes.forEach(v => { for (let i = 0; i < v.pa.N; i++) seg.push([v.pa.a[3 * i], v.pa.a[3 * i + 1], v.r]); });
    const nearC = (x, y) => { let d = 99, b = seg[0]; for (const p of seg) { const e = Math.hypot(x - p[0], y - p[1]) - p[2]; if (e < d) { d = e; b = p; } } return [d, b]; };
    // семена: ендокринни клетки (≈11 µm), ацинуси (розетки от пирамидални клетки около малък лумен), фантомни (лумен, край на среза)
    const S = [], ty = [], add = (x, y, t, c) => { const s = [x, y]; s.c = c; S.push(s); ty.push(t); }, st = 0.76, sa = 2.5;
    for (let y = -RI; y <= RI; y += st * 0.866) for (let x = -RI - st; x <= RI; x += st) {
      const px = x + (Math.round(y / (st * 0.866)) & 1) * st * 0.5 + (R() - 0.5) * st * 0.32, py = y + (R() - 0.5) * st * 0.3, r = Math.hypot(px, py);
      if (r > RI - 0.3 || nearC(px, py)[0] < 0.3) continue;
      const u = R(); add(px, py, r < 0.68 * RI ? (u < 0.93 ? "b" : "d") : (u < 0.3 ? "b" : u < 0.82 ? "a" : "d"));
    }
    for (let y = -RT; y <= RT; y += sa * 0.866) for (let x = -RT - sa; x <= RT; x += sa) {
      const cx = x + (Math.round(y / (sa * 0.866)) & 1) * sa * 0.5 + (R() - 0.5) * 0.6, cy = y + (R() - 0.5) * 0.6, r = Math.hypot(cx, cy);
      if (r < RI + 1.15 || r > RT || nearC(cx, cy)[0] < 0.55) continue;
      const n = 6 + (R() * 3 | 0), a0 = R() * 6; let m = 0;
      for (let j = 0; j < n; j++) { const a = a0 + j / n * 6.283 + (R() - 0.5) * 0.3, rr = 0.6 + R() * 0.1, px = cx + Math.cos(a) * rr, py = cy + Math.sin(a) * rr; if (nearC(px, py)[0] > 0.12) { add(px, py, "c", [cx, cy]); m++; } }
      if (m === n) add(cx, cy, null);   // лумен само при пълна розетка (иначе празнина)
    }
    for (let a = 0; a < 6.283; a += 0.7 / RT) add((RT + 1) * Math.cos(a), (RT + 1) * Math.sin(a), null);
    const PL = voro(S, 2.4), CL = { b: lin(T, IC.b), a: lin(T, IC.a), d: lin(T, IC.d), c: lin(T, COL.acin) }, GL = { b: [], a: [], d: [], c: [] }, cen = { b: [], a: [], d: [] }, nuc = [], zym = [];
    S.forEach((s, i) => { const t = ty[i]; if (!t) return; let P = PL[i]; const r = Math.hypot(s[0], s[1]) || 1, nx = s[0] / r, ny = s[1] / r;
      if (t !== "c" && r > RI - 1.3) P = clipH(P, nx, ny, RI);                   // капсула (тънка съединителна тъкан)
      if (t === "c" && r < RI + 2.2) P = clipH(P, -nx, -ny, -(RI + 0.24));
      const [dc, b] = nearC(s[0], s[1]); if (dc < 1.4) { const ex = s[0] - b[0], ey = s[1] - b[1], el = Math.hypot(ex, ey) || 1; P = clipH(P, -ex / el, -ey / el, -((ex * b[0] + ey * b[1]) / el + b[2] + 0.06)); }
      if (P.length < 3) return;
      GL[t].push(prism(T, P, 0.045, 1.3, bev, CL[t].clone().multiplyScalar(0.86 + 0.24 * R())));
      if (t === "c") { const [ax, ay] = s.c, dx = s[0] - ax, dy = s[1] - ay, dl = Math.hypot(dx, dy) || 1; nuc.push([s[0] + dx / dl * 0.3, s[1] + dy / dl * 0.3, 0.21, 1]);
        for (let k = 0; k < (lo ? 3 : 6); k++) { const w = 0.2 + 0.55 * R(); zym.push([ax + dx * w + (R() - 0.5) * 0.22, ay + dy * w + (R() - 0.5) * 0.22]); } }
      else { nuc.push([s[0] + (R() - 0.5) * 0.12, s[1] + (R() - 0.5) * 0.12, 0.19, 0]); cen[t].push([s[0], s[1], zf + 0.3, 0.38]); }
    });
    const gt = grainTex(T, "#ece4e8", 41, [0.7, 0.7], 3600), cm = o => physMat(T, 0xffffff, Object.assign({ vertexColors: true, map: gt, roughness: 0.74, clearcoat: real ? 0.22 : 0, clearcoatRoughness: 0.45 }, o), real);
    ctx.iBM = cm({ emissive: lin(T, COL.ins), emissiveIntensity: 0.02 }); ctx.iAM = cm({ emissive: lin(T, COL.gcg), emissiveIntensity: 0.02 }); const oM = cm({});
    [[GL.b, ctx.iBM], [GL.a, ctx.iAM], [GL.d.concat(GL.c), oM]].forEach(([L0, m]) => { if (L0.length) g.add(new T.Mesh(merge(T, L0), m)); });
    // ядра в равнината на разреза и зимогенни гранули (апикално в ацинарните клетки)
    const nm = new T.InstancedMesh(new T.SphereGeometry(1, 12, 8), physMat(T, 0xffffff, { roughness: 0.62, clearcoat: real ? 0.2 : 0 }, real), nuc.length), cI = lin(T, IC.nI), cA = lin(T, IC.nA), cc = new T.Color();
    nuc.forEach((n, i) => { _v.e.set(0, 0, R() * 3); _q[0].setFromEuler(_v.e); _v.s.set(n[2], n[2] * (0.78 + 0.18 * R()), 0.1); _m[0].compose(_v[0].set(n[0], n[1], zf - 0.05), _q[0], _v.s); nm.setMatrixAt(i, _m[0]); cc.copy(n[3] ? cA : cI).multiplyScalar(0.85 + 0.3 * R()); nm.setColorAt(i, cc); });
    nm.instanceMatrix.needsUpdate = true; if (nm.instanceColor) nm.instanceColor.needsUpdate = true; g.add(nm);
    const zm = new T.InstancedMesh(new T.SphereGeometry(1, 8, 6), physMat(T, IC.zy, { roughness: 0.45, clearcoat: real ? 0.3 : 0 }, real), Math.max(1, zym.length));
    zym.forEach((z, i) => { _q[0].identity(); _v.s.setScalar(0.05 + 0.025 * R()); _m[0].compose(_v[0].set(z[0], z[1], zf - 0.02), _q[0], _v.s); zm.setMatrixAt(i, _m[0]); }); zm.instanceMatrix.needsUpdate = true; g.add(zm);
    const bp = new T.Mesh(new T.CircleGeometry(RT + 1.3, 64), physMat(T, IC.str, { roughness: 0.88, clearcoat: 0 }, real)); bp.position.z = -0.34; g.add(bp);
    // частици: инсулин (β → капиляр), глюкагон (α → капиляр), GLP-1/GIP (капиляр → β), глюкоза в капилярите
    const k = lo ? 0.6 : 1;
    ctx.ip = { rbc: pool(T, g, molGeo(T, "rbc"), rbcMat(T, real), 90, 1), glc: pool(T, g, molGeo(T, "glc"), pmat(T, COL.glc, { emissiveIntensity: 0.2 }), 70, 5),
      ins: pool(T, g, molGeo(T, "ins"), pmat(T, COL.ins, { emissiveIntensity: 0.25 }), 80, 5), gcg: pool(T, g, molGeo(T, "gcg"), pmat(T, COL.gcg, { emissiveIntensity: 0.22 }), 50, 5),
      glp: pool(T, g, molGeo(T, "gcg"), pmat(T, COL.glp, { emissiveIntensity: 0.25 }), 40, 5) };
    const toCap = (src, out) => { const res = []; src.forEach(c => { if (res.length >= 14) return; let bi = -1, bd = 9, bv = 0; ctx.iVes.forEach((v, vi) => { for (let i = 0; i < v.pa.N; i++) { const d = Math.hypot(c[0] - v.pa.a[3 * i], c[1] - v.pa.a[3 * i + 1], c[2] - v.pa.a[3 * i + 2]); if (d < bd) { bd = d; bi = i; bv = vi; } } });
      if (bd > 2.4 || bi < 0) return; const pa = ctx.iVes[bv].pa, pts = [[c[0], c[1], c[2]]]; if (out) for (let i = bi; i < pa.N; i += 4) pts.push([pa.a[3 * i], pa.a[3 * i + 1], pa.a[3 * i + 2]]); else { pts.length = 0; for (let i = Math.max(0, bi - 24); i <= bi; i += 4) pts.push([pa.a[3 * i], pa.a[3 * i + 1], pa.a[3 * i + 2]]); pts.push([c[0], c[1], c[2]]); }
      if (pts.length > 2) res.push(mkPath(T, pts, 30)); }); return res; };
    const sh = a => a.slice().sort(() => R() - 0.5);
    const bP = toCap(sh(cen.b), true), aP = toCap(sh(cen.a), true), gP = toCap(sh(cen.b), false);
    ctx.iS = { glc: stream(ctx.ip.glc, ctx.iVes.map(v => v.pa), Math.round(70 * k), { size: 0.24, jit: 0.12, seed: 21, fade: 0.04 }), ins: stream(ctx.ip.ins, bP.length ? bP : [ctx.iVes[0].pa], Math.round(80 * k), { size: 0.22, jit: 0.08, seed: 22 }),
      gcg: stream(ctx.ip.gcg, aP.length ? aP : [ctx.iVes[1].pa], Math.round(50 * k), { size: 0.24, jit: 0.08, seed: 23 }), glp: stream(ctx.ip.glp, gP.length ? gP : [ctx.iVes[0].pa], Math.round(40 * k), { size: 0.24, jit: 0.06, seed: 24 }) };
    ctx.iAcc = 0;
    const sc = scaleBar(T, 50 / 15, "50 µm", 0.5); if (sc) { sc.position.set(-7.2, -6.2, 0.4); g.add(sc); }
    const pick = (L0, f) => L0.filter(f)[0] || L0[0] || [0, 0, 0];
    ctx.iA = { beta: V3(T, pick(cen.b, c => Math.abs(c[0] - 1.8) < 0.9 && Math.abs(c[1] + 0.2) < 0.6)), alpha: V3(T, pick(cen.a, c => c[0] > 1.5 && c[1] > 3)),
      cap: new T.Vector3(CP[0][4][0] + 1, CP[0][4][1] + 0.9, 0.4), glp: new T.Vector3(CP[1][1][0] - 1.2, CP[1][1][1] - 0.8, 0.4) };
  }
  function updIslet(ctx, S, dt, t) {
    const tp = S.tempo, k = ctx.low ? 0.6 : 1, P = ctx.ip; ctx.iAcc += dt * 0.05 * tp;
    runRBC(P.rbc, ctx.iVes, ctx.iAcc, 0.33);
    runS(ctx.iS.glc, 40 * Math.min(1.7, S.nG) * k, 0.05 * tp, dt, t);
    runS(ctx.iS.ins, 70 * S.nSr * k, 0.06 * tp, dt, t); runS(ctx.iS.gcg, 34 * S.nGcg * k, 0.06 * tp, dt, t); runS(ctx.iS.glp, 36 * S.nInc * k, 0.07 * tp, dt, t);
    ctx.iBM.emissiveIntensity = 0.02 + 0.16 * S.nSr; ctx.iAM.emissiveIntensity = 0.02 + 0.14 * clamp(S.nGcg - 0.3, 0, 1);
    Object.keys(P).forEach(kk => endP(P[kk]));
  }

  // =====================================================================================
  // НИВО 3: β-КЛЕТКА (1 ед. = 1 µm; клетка ≈12 µm, задната половина; отгоре — капиляр). Белтъците са уголемени.
  // =====================================================================================
  const BAX = 7.2, BAY = 5.6, BAZ = 5.2;
  const bArc = (T, a, dz) => slot(T, [BAX * Math.cos(a), BAY * Math.sin(a), dz || 0.25], [Math.cos(a) / BAX, Math.sin(a) / BAY, 0]);
  function buildBeta(ctx, T, G) {
    const g = lvl(ctx, G, "beta"), real = ctx.real, lo = ctx.low, R = RNG(31);
    const cg = new T.SphereGeometry(1, 48, 32, Math.PI, Math.PI); cg.scale(BAX, BAY, BAZ);
    const cyt = physMat(T, 0xffffff, { map: grainTex(T, "#6e4552", 7, [3, 3], 3000), roughness: 0.7, clearcoat: 0, side: T.BackSide }, real); g.add(new T.Mesh(cg, cyt));
    // плазмена мембрана по среза: двуслой (коралов), свети ∝ деполяризация (Vb)
    const mem = []; for (let s = 0; s <= 120; s++) { const a = s / 120 * Math.PI * 2; mem.push([BAX * Math.cos(a), BAY * Math.sin(a), 0.05]); }
    ctx.bMemM = physMat(T, COL.mem, { roughness: 0.45, emissive: lin(T, COL.cap), emissiveIntensity: 0 }, real);
    g.add(new T.Mesh(new T.TubeGeometry(new T.CatmullRomCurve3(mem.map(p => V3(T, p)), true), 200, 0.2, 10, true), ctx.bMemM));
    // ядро (задна половина + хроматин)
    const NC = [0.6, -1.9, -0.6], ng = new T.SphereGeometry(2.3, 36, 24, Math.PI, Math.PI); ng.scale(1, 0.9, 0.9); ng.translate(NC[0], NC[1], NC[2]);
    g.add(new T.Mesh(ng, physMat(T, 0xffffff, { map: grainTex(T, "#4a3050", 9, [2, 2], 1800), roughness: 0.65, side: T.DoubleSide }, real)));
    // ЕПР (ламели) около ядрото
    const er = []; for (let j = 0; j < 4; j++) { const p = []; for (let s = 0; s <= 16; s++) { const a = 0.2 * Math.PI + s / 16 * 0.75 * Math.PI, r = 2.9 + j * 0.42; p.push([NC[0] + r * Math.cos(a + j * 0.1), NC[1] + r * 0.9 * Math.sin(a + j * 0.1) - 0.2, -0.9 - j * 0.3]); } er.push(tube(T, p, 0.07, 40, 5)); }
    g.add(new T.Mesh(merge(T, er), physMat(T, 0x9a6878, { roughness: 0.55 }, real)));
    // митохондрии (Sketchfab cell_mito; резерва — капсула с кристи)
    ctx.bMito = [[-4.2, -0.6, -1.2, 0.4], [3.9, -0.9, -1.4, -0.5], [-1.6, 1.4, -1.6, 0.2]];
    ctx.bMitoM = [];
    const mitoFb = () => ctx.bMito.forEach(p => { const lg = []; for (let s = 0; s <= 14; s++) { const a = s / 14 * Math.PI; lg.push(new T.Vector2(0.55 * Math.sin(a), -1.2 * Math.cos(a))); }
      const mg = new T.LatheGeometry(lg, 18), m = physMat(T, 0x9a4356, { roughness: 0.6, emissive: lin(T, COL.mito), emissiveIntensity: 0.05 }, real), me = new T.Mesh(mg, m); me.position.set(p[0], p[1], p[2]); me.rotation.set(0.4, 0, 1.2 + p[3]); g.add(me); ctx.bMitoM.push(m); });
    if (window.ORG && ORG.load) Promise.all(ctx.bMito.map(() => ORG.load("mito"))).then(os => { if (ctx.dead) { os.forEach(o => o.userData.dispose()); return; } ctx.mitD = os.map(o => o.userData.dispose);
      os.forEach((o, j) => { const p = ctx.bMito[j], h = new T.Group(); h.add(o); ORG.fit(h, 2.6); const w = new T.Group(); w.add(h); w.position.set(p[0], p[1], p[2]); w.rotation.set(0.3, 0.2, p[3]); g.add(w);
        o.traverse(m => { if (m.isMesh) { m.material.emissive = lin(T, COL.mito); m.material.emissiveIntensity = 0.05; if (!real) { m.material.clearcoat = 0; m.material.envMapIntensity = 0.3; } ctx.bMitoM.push(m.material); } }); }); orgUse(ctx, "beta", "mito"); })
      .catch(() => { if (!ctx.dead) mitoFb(); }); else mitoFb();
    // белтъци в мембраната (горната дъга, към капиляра)
    const GA = [0.30, 0.52, 0.73], KA = [0.40, 0.63], CA = [0.24, 0.46, 0.80];
    const sG = GA.map(f => bArc(T, f * Math.PI)), sK = KA.map(f => bArc(T, f * Math.PI)), sC = CA.map(f => bArc(T, f * Math.PI));
    protInst(ctx, T, g, sG, COL.glc, 1.0, ["m/mol/glut1_c.txt", "m/mol/glut1_n.txt"], { mem: true, seed: 3, sx: 0.8, sy: 1.0, em: 0.1 });
    protInst(ctx, T, g, sK, COL.k, 1.1, "m/mol/cm_kir_x.txt", { mem: true, seed: 4, sx: 0.9, sy: 1.15, em: 0.1 });
    protInst(ctx, T, g, sC, COL.ca, 1.3, ["m/mol/cm_cav_a.txt", "m/mol/cm_cav_b.txt"], { mem: true, seed: 5, sx: 1.0, sy: 1.1, em: 0.1 });
    // капиляр над клетката (с еритроцити)
    ctx.bVes = [vessel(ctx, T, g, [[-13, BAY + 4.6, -2.6], [-4, BAY + 4.1, -2.2], [4, BAY + 4.2, -2.0], [13, BAY + 4.8, -2.6]], 3.0, lo ? 5 : 7, 0.12)];
    // гранули с инсулин: плътна сърцевина в светъл ореол (≈300 nm, уголемени ×2)
    const NGr = lo ? 32 : 52; ctx.gr = [];
    for (let tr = 0; ctx.gr.length < NGr && tr < 3000; tr++) { const x = (R() * 2 - 1) * BAX * 0.85, y = (R() * 2 - 1) * BAY * 0.85, z = -0.3 - R() * 3.6; if ((x * x) / (BAX * BAX) + (y * y) / (BAY * BAY) + (z * z) / (BAZ * BAZ) > 0.72) continue;
      if (Math.hypot(x - NC[0], (y - NC[1]) / 0.9) < 2.8) continue; if (ctx.bMito.some(p => Math.hypot(x - p[0], y - p[1]) < 1.5)) continue; ctx.gr.push([x, y, z, R()]); }
    ctx.grCore = pool(T, g, new T.SphereGeometry(0.17, 10, 8), physMat(T, 0x34418f, { roughness: 0.4, emissive: lin(T, COL.ins), emissiveIntensity: 0.15 }, real), NGr + 12, 1);
    ctx.grHalo = pool(T, g, new T.SphereGeometry(0.32, 14, 10), physMat(T, 0xb4a8c8, { roughness: 0.3, transparent: true, opacity: 0.3, depthWrite: false }, real), NGr + 12, 2);
    // екзоцитоза: гранули → под Ca²⁺ каналите → сливане; хексамери навън към капиляра
    const fus = sC.concat(sG.slice(1)).map(s => s.p.clone().addScaledVector(s.n, -0.45));
    ctx.fus = fus; ctx.fq = []; for (let j = 0; j < (lo ? 7 : 10); j++) ctx.fq.push({ f: j % fus.length, ph: j / 10, s: ctx.gr[(j * 5) % ctx.gr.length] });
    const k = lo ? 0.6 : 1, mito = ctx.bMito;
    ctx.btp = { rbc: pool(T, g, molGeo(T, "rbc"), rbcMat(T, real), 12, 1), glc: pool(T, g, molGeo(T, "glc"), pmat(T, COL.glc, { emissiveIntensity: 0.2 }), 50, 5), k: pool(T, g, sph(T, 0.42, 0, 0, 0, 10), pmat(T, COL.k, { emissiveIntensity: 0.22 }), 40, 5),
      ca: pool(T, g, sph(T, 0.36, 0, 0, 0, 10), pmat(T, COL.ca, { emissiveIntensity: 0.3 }), 50, 5), ins: pool(T, g, molGeo(T, "ins"), pmat(T, COL.ins, { emissiveIntensity: 0.25 }), 50, 5) };
    const thr = (s, inw, a, b) => { const o = s.p, n = s.n; return inw ? [o.clone().addScaledVector(n, a), o.clone().addScaledVector(n, 0.6), o.clone(), o.clone().addScaledVector(n, -0.7), b] : [b, o.clone().addScaledVector(n, -0.7), o.clone(), o.clone().addScaledVector(n, 0.7), o.clone().addScaledVector(n, a)]; };
    const gP = sG.map((s, j) => mkPath(T, thr(s, true, 2.6, V3(T, mito[j % 3]).add(new T.Vector3(0.4, 0.6, 0.8))), 30));
    const kP = sK.map((s, j) => mkPath(T, thr(s, false, 2.4, new T.Vector3(s.p.x * 0.7 + (j ? 1 : -1), s.p.y * 0.55, -0.6)), 24));
    const cP = sC.map(s => mkPath(T, thr(s, true, 2.4, s.p.clone().multiplyScalar(0.72).setZ(-0.5)), 24));
    const iP = fus.map(f => { const n = f.clone().setZ(0).normalize(); return mkPath(T, [f.clone().addScaledVector(n, 0.5), f.clone().addScaledVector(n, 1.4).setZ(-0.4), new T.Vector3(f.x * 0.9, BAY + 3.2, -1.6), new T.Vector3(f.x * 0.9 + 4, BAY + 4.0, -1.9)], 24); });
    ctx.btS = { glc: stream(ctx.btp.glc, gP, Math.round(50 * k), { size: 0.36, jit: 0.1, seed: 41 }), k: stream(ctx.btp.k, kP, Math.round(40 * k), { size: 0.5, jit: 0.15, seed: 42 }),
      ca: stream(ctx.btp.ca, cP, Math.round(50 * k), { size: 0.45, jit: 0.15, seed: 43 }), ins: stream(ctx.btp.ins, iP, Math.round(50 * k), { size: 0.36, jit: 0.15, seed: 44 }) };
    ctx.bAcc = 0;
    const sc = scaleBar(T, 5, "5 µm", 0.55); if (sc) { sc.position.set(-7.6, -7.0, 1); g.add(sc); }
    ctx.bAn = { glut2: sG[0].p.clone().addScaledVector(sG[0].n, 1.0).add(new T.Vector3(1.0, 0.1, 0.4)), mito: V3(T, mito[0]).add(new T.Vector3(0.3, -1.3, 1.2)), katp: sK[1].p.clone().addScaledVector(sK[1].n, 1.2).add(new T.Vector3(-0.6, 0, 0.4)),
      cav: sC[2].p.clone().addScaledVector(sC[2].n, 1.1).add(new T.Vector3(-0.3, 0, 0.4)), gran: new T.Vector3(-1.8, -4.0, 0.4) };
  }
  function updBeta(ctx, S, dt, t) {
    const tp = S.tempo, k = ctx.low ? 0.6 : 1, P = ctx.btp, v = _v[2]; ctx.bAcc += dt * 0.05 * tp;
    runRBC(P.rbc, ctx.bVes, ctx.bAcc, 3.3);
    runS(ctx.btS.glc, 34 * Math.min(1.6, S.nG) * k, 0.12 * tp, dt, t);
    runS(ctx.btS.k, 30 * S.katp * k, 0.16 * tp, dt, t);
    runS(ctx.btS.ca, 42 * S.depol * k, 0.16 * tp, dt, t);
    runS(ctx.btS.ins, 46 * S.nSr * k, 0.1 * tp, dt, t);
    ctx.bMemM.emissiveIntensity = 0.45 * S.depol * (0.8 + 0.2 * Math.sin(t * 5));
    ctx.bMitoM.forEach(m => { m.emissiveIntensity = 0.05 + 0.45 * (1 - S.katp); });
    // гранули: покой (леко трептене) + цикъл на екзоцитоза ∝ sr
    ctx.gr.forEach(p => { p[4] = 0; }); ctx.fq.forEach(q => { q.s[4] = 1; });
    ctx.gr.forEach((p, j) => { if (p[4]) return; v.set(p[0] + 0.05 * Math.sin(t * 0.8 + j), p[1] + 0.05 * Math.cos(t * 0.7 + j * 1.3), p[2]); put(ctx.grCore, v, 1, null); put(ctx.grHalo, v, 1, null); });
    const rate = (0.05 + 0.5 * S.nSr) * tp;
    ctx.fq.forEach(q => { q.ph += dt * rate * (0.8 + 0.05 * q.f); if (q.ph >= 1) { q.ph -= 1; q.s = ctx.gr[Math.floor(Math.random() * ctx.gr.length)]; } const f = ctx.fus[q.f], u = q.ph, s = q.s;
      if (u < 0.7) { const w = u / 0.7, e = w * w * (3 - 2 * w); v.set(s[0] + (f.x - s[0]) * e, s[1] + (f.y - s[1]) * e, s[2] + (f.z - s[2]) * e); put(ctx.grCore, v, 1, null); put(ctx.grHalo, v, 1, null); }
      else if (u < 0.88) { const w = (u - 0.7) / 0.18; put(ctx.grCore, f, 1 - w, null); put(ctx.grHalo, f, 1 + 0.4 * w, null); } });
    Object.keys(P).forEach(kk => endP(P[kk])); endP(ctx.grCore); endP(ctx.grHalo);
  }

  // =====================================================================================
  // НИВО 4: МУСКУЛНО ВЛАКНО И АДИПОЦИТ (1 ед. = 10 µm; влакно Ø 60 µm, предната половина срязана). Белтъците са уголемени.
  // =====================================================================================
  const RF = 3, XE = 9, XB = -34, SARC = 0.25;   // влакно Ø 60 µm; срез при x = XE; продължава извън кадъра наляво; саркомер 2,5 µm
  const radF = a => RF * (1 + 0.018 * Math.cos(5 * a + 0.7) + 0.012 * Math.cos(2 * a + 2.1));   // ъгъл a: y = r·cos a, z = r·sin a
  const fSlot = (T, x, ph) => { const r = radF(-ph); return slot(T, [x, r * Math.cos(ph), -r * Math.sin(ph)], [0, Math.cos(ph), -Math.sin(ph)]); };
  function recGeo(T) { // инсулинов рецептор (α₂β₂): Λ-образен извънклетъчен домен, 2 TM спирали, 2 тирозинкиназни домена отдолу
    const L0 = []; [-1, 1].forEach(s => { for (let j = 0; j <= 6; j++) { const w = j / 6; L0.push(sph(T, 0.13 - 0.02 * w, s * (0.34 - 0.3 * w), 0.16 + 0.78 * w, 0.04 * s * Math.sin(w * 3), 10)); }
      L0.push(sph(T, 0.16, s * 0.4, 0.22, 0, 10), new T.CylinderGeometry(0.045, 0.045, 0.5, 6).translate(s * 0.22, -0.05, 0), lumpy(T, 0.2, s * 0.24, -0.5, 0.03 * s, 6 + s, 1, 0.8, 0.9, 0.12, 12)); });
    return merge(T, L0);
  }
  function buildMusc(ctx, T, G) {
    const g = lvl(ctx, G, "musc"), real = ctx.real, lo = ctx.low, R = RNG(51), LEN = XE - XB;
    // сарколема с напречна набразденост (Z, I, A, H, M) по дължината
    const band = canvasTex(T, 128, 8, (c, w, h) => { [[0, 0.03, 70], [0.03, 0.2, 235], [0.2, 0.42, 120], [0.42, 0.47, 160], [0.47, 0.53, 105], [0.53, 0.58, 160], [0.58, 0.8, 120], [0.8, 0.97, 235], [0.97, 1, 70]]
      .forEach(([a, b, v]) => { c.fillStyle = `rgb(${v},${v},${v})`; c.fillRect(a * w, 0, (b - a) * w + 1, h); }); }, [LEN / SARC, 1]);
    ctx.band = band; ctx.bandR = LEN / SARC;
    const fm = physMat(T, 0xa8343f, { map: band, bumpMap: band, bumpScale: 0.015, roughness: 0.5, clearcoat: real ? 0.5 : 0, clearcoatRoughness: 0.3 }, real);
    const fg = new T.Group(); g.add(fg); ctx.fibG = fg;
    const cyl = new T.CylinderGeometry(1, 1, LEN, lo ? 40 : 64, 1, true); cyl.rotateZ(-Math.PI / 2); cyl.translate((XB + XE) / 2, 0, 0);
    { const p = cyl.attributes.position, uv = cyl.attributes.uv; for (let i = 0; i < p.count; i++) { const a = Math.atan2(p.getZ(i), p.getY(i)), r = radF(a); p.setXYZ(i, p.getX(i), Math.cos(a) * r, Math.sin(a) * r); uv.setX(i, (p.getX(i) - XB) / LEN); }
      uv.needsUpdate = true; cyl.computeVertexNormals(); }
    fg.add(new T.Mesh(cyl, fm));
    // напречен срез в края: миофибрили като точки, периферни ядра
    const capTex = canvasTex(T, 256, 256, (c, w, h) => { c.fillStyle = "#5e1922"; c.fillRect(0, 0, w, h); const R0 = RNG(5);
      for (let k = 0; k < (lo ? 2800 : 4400); k++) { const a = R0() * 6.283, r = Math.sqrt(R0()) * 121, v = R0(); c.fillStyle = `rgba(${150 + v * 40 | 0},${46 + v * 20 | 0},${56 + v * 16 | 0},0.75)`; c.beginPath(); c.arc(128 + Math.cos(a) * r, 128 + Math.sin(a) * r, 1.1 + R0() * 0.8, 0, 6.283); c.fill(); }
      [0.4, 2.4, 4.3].forEach(a => { c.fillStyle = "rgba(76,32,66,0.9)"; c.beginPath(); c.ellipse(128 + Math.cos(a) * 116, 128 + Math.sin(a) * 116, 9, 4, a + 1.57, 0, 6.283); c.fill(); }); });
    const cg = new T.CircleGeometry(1, lo ? 40 : 64); { const q = cg.attributes.position; for (let i = 0; i < q.count; i++) { const x = q.getX(i), y = q.getY(i), rr = Math.hypot(x, y), a = Math.atan2(y, x), r = rr * radF(a); q.setXYZ(i, XE, Math.cos(a) * r, Math.sin(a) * r); } cg.computeVertexNormals(); }
    fg.add(new T.Mesh(cg, physMat(T, 0xffffff, { map: capTex, bumpMap: capTex, bumpScale: 0.01, roughness: 0.6, clearcoat: real ? 0.4 : 0 }, real)));
    // сплескани периферни ядра под сарколемата (леко издути)
    const nuc = []; [[-8.6, 0.9], [-5.4, 0.45], [-1.6, 1.15], [2.2, 0.3], [5.6, 0.95], [7.8, -0.2]].forEach(([x, b], j) => { const r = radF(b) - 0.08, ng = lumpy(T, 1, 0, 0, 0, j + 2, 0.62, 0.15, 0.24, 0.06, 14); ng.rotateX(b); ng.translate(x, r * Math.cos(b), r * Math.sin(b)); nuc.push(ng); });
    fg.add(new T.Mesh(merge(T, nuc), physMat(T, COL.nuc, { roughness: 0.6 }, real)));
    // GLUT4 (първо тези до среза, където се виждат везикулите) и инсулинови рецептори по горния ръб
    const gx = [fSlot(T, XE - 0.45, 0.05), fSlot(T, XE - 1.0, 0.6), fSlot(T, XE - 0.7, -0.5)], rx = [];
    for (let j = 0; j < 12; j++) gx.push(fSlot(T, -7.2 + j * 1.3 + (R() - 0.5) * 0.3, 0.12 + (j % 3) * 0.12)); for (let j = 0; j < 6; j++) rx.push(fSlot(T, -6.6 + j * 2.6, 0.18));
    ctx.g4 = protInst(ctx, T, fg, gx, COL.glc, 0.62, ["m/mol/glut1_c.txt", "m/mol/glut1_n.txt"], { mem: true, seed: 8, em: 0.12 }); ctx.g4N = gx.length;
    protInst(ctx, T, fg, rx, COL.rec, 1.1, null, { sch: recGeo(T), em: 0.1 });
    // капиляр в браздата над влакното (свършва в равнината на среза)
    ctx.mVes = [vessel(ctx, T, g, [[XB + 4, RF + 0.8, -1.3], [-11, RF + 0.75, -1.3], [-3, RF + 0.62, -1.1], [4, RF + 0.7, -1.3], [XE, RF + 0.9, -1.6]], 0.45, lo ? 30 : 46, 0.2)];
    // адипоцити Ø 80–86 µm: една липидна капка (корал, леко прозрачна), тънък ръб цитоплазма, сърповидно ядро встрани
    const lm = physMat(T, COL.lip, { roughness: 0.22, clearcoat: real ? 0.7 : 0, clearcoatRoughness: 0.15, transparent: true, opacity: 0.9 }, real), am = shellMat(T, 0xa86a7a, 0.2, {}, real), nm = physMat(T, COL.nuc, { roughness: 0.6 }, real);
    const AD = [[new T.Vector3(2.5, 3.4, -8.6), 4.3, 3], [new T.Vector3(-6.2, 2.4, -9.6), 4.0, 5]];
    AD.forEach(([c, r, sd]) => {
      const d = new T.Mesh(lumpy(T, r - 0.24, 0, 0, 0, sd, 1, 0.96, 1, 0.025, lo ? 28 : 40), lm); d.position.copy(c); d.renderOrder = 3; g.add(d);
      const sh = new T.Mesh(lumpy(T, r, 0, 0, 0, sd, 1, 0.96, 1, 0.025, lo ? 28 : 40), am); sh.position.copy(c); sh.renderOrder = 4; g.add(sh);
      const n = new T.Vector3(0.42, 0.42, 0.8).normalize(), an = new T.Mesh(lumpy(T, 1, 0, 0, 0, sd, 1.0, 0.62, 0.2, 0.05, 16), nm); an.position.copy(c).addScaledVector(n, r - 0.17); an.lookAt(c.clone().addScaledVector(n, 2 * r)); g.add(an);
    });
    const AC = AD[0][0], AR = AD[0][1], ax = []; for (let j = 0; j < 5; j++) { const d = new T.Vector3(-0.7 + j * 0.2, -0.75, 0.25 + 0.08 * j).normalize(); ax.push(slot(T, AC.clone().addScaledVector(d, AR), d)); }
    ctx.g4a = protInst(ctx, T, g, ax, COL.glc, 0.62, ["m/mol/glut1_c.txt", "m/mol/glut1_n.txt"], { mem: true, seed: 9, em: 0.12 });
    const k = lo ? 0.6 : 1;
    ctx.mp = { rbc: pool(T, g, molGeo(T, "rbc"), rbcMat(T, real), 50, 1), glc: pool(T, g, molGeo(T, "glc"), pmat(T, COL.glc, { emissiveIntensity: 0.2 }), 70, 5), ins: pool(T, g, molGeo(T, "ins"), pmat(T, COL.ins, { emissiveIntensity: 0.25 }), 50, 5),
      ves: pool(T, fg, new T.SphereGeometry(0.2, 12, 9), physMat(T, 0xd87a9a, { roughness: 0.35, emissive: lin(T, COL.glc), emissiveIntensity: 0.15 }, real), 40, 5) };
    const cap = ctx.mVes[0].pa, cAt = (x, o) => pathAt(cap, clamp((x - XB - 4) / (XE - XB - 4), 0, 1), o);
    const gP = gx.map(s => { const c0 = cAt(s.p.x - 1.2, new T.Vector3()); return mkPath(T, [c0, s.p.clone().addScaledVector(s.n, 0.7), s.p.clone(), s.p.clone().addScaledVector(s.n, -0.8), new T.Vector3(s.p.x + 0.6, RF - 1.8, 0.1)], 24); });
    const aP = ax.map(s => { const c0 = cAt(s.p.x - 2, new T.Vector3()); return mkPath(T, [c0, c0.clone().lerp(s.p, 0.5).add(new T.Vector3(0, 0.3, 0)), s.p.clone().addScaledVector(s.n, 0.5), s.p.clone(), s.p.clone().addScaledVector(s.n, -0.8)], 24); });
    const iP = rx.map(s => { const c0 = cAt(s.p.x - 1.5, new T.Vector3()); return mkPath(T, [c0, s.p.clone().addScaledVector(s.n, 1.2), s.p.clone().addScaledVector(s.n, 1.02)], 16); });
    // GLUT4 везикули: в равнината на среза, от вътрешността към сарколемата
    const vP = []; for (let j = 0; j < 8; j++) { const b = -0.75 + j * 0.2, r0 = 0.7 + R() * 1.1, rm = (r0 + RF) * 0.5, re = radF(b) - 0.24;
      vP.push(mkPath(T, [[XE + 0.1, r0 * Math.cos(b + 0.35), r0 * Math.sin(b + 0.35)], [XE + 0.1, rm * Math.cos(b + 0.12), rm * Math.sin(b + 0.12)], [XE + 0.1, re * Math.cos(b), re * Math.sin(b)]], 16)); }
    ctx.mS = { glc: stream(ctx.mp.glc, gP, Math.round(50 * k), { size: 0.17, jit: 0.04, seed: 61 }), glcA: stream(ctx.mp.glc, aP, Math.round(20 * k), { size: 0.17, jit: 0.04, seed: 62 }),
      ins: stream(ctx.mp.ins, iP, Math.round(36 * k), { size: 0.17, jit: 0.02, seed: 63, fade: 0.06 }), insF: stream(ctx.mp.ins, [cap], Math.round(22 * k), { size: 0.15, jit: 0.1, seed: 64 }),
      ves: stream(ctx.mp.ves, vP, Math.round(36 * k), { size: 1, jit: 0.03, seed: 65, fade: 0.15 }) };
    ctx.mAcc = 0;
    const sc = scaleBar(T, 2, "20 µm", 0.5); if (sc) { sc.position.set(1.5, -RF - 1.2, 2.6); g.add(sc); }
    ctx.mA = { rec: rx[2].p.clone().add(new T.Vector3(0, 1.5, 0.3)), glut4: gx[0].p.clone().add(new T.Vector3(0.4, 0.8, 0.5)), fat: AC.clone().add(new T.Vector3(-0.6, AR * 0.55, AR * 0.75)), fib: new T.Vector3(XE + 0.1, -1.5, 0.6) };
  }
  function updMusc(ctx, S, dt, t) {
    const tp = S.tempo, k = ctx.low ? 0.6 : 1, P = ctx.mp; ctx.mAcc += dt * 0.05 * tp;
    runRBC(P.rbc, ctx.mVes, ctx.mAcc * 0.5, 0.36);
    const g4 = clamp(S.glut4, 0, 1); ctx.g4.count = Math.max(2, Math.round(2 + (ctx.g4N - 2) * g4)); ctx.g4a.count = Math.max(1, Math.round(1 + 4 * g4));
    runS(ctx.mS.glc, 40 * clamp(S.nUg4, 0, 1.6) * k, 0.1 * tp, dt, t); runS(ctx.mS.glcA, 14 * clamp(S.nUg4, 0, 1.4) * k, 0.08 * tp, dt, t);
    runS(ctx.mS.ins, 34 * S.nIi * k, 0.05 * tp, dt, t); runS(ctx.mS.insF, 22 * S.nI * k, 0.025 * tp, dt, t); runS(ctx.mS.ves, (4 + 30 * g4) * k, 0.12 * tp, dt, t);
    // съкращение при работа (ex > 0): набраздеността се сгъстява ритмично
    const c = S.ex > 0.01 ? 0.06 * S.ex * (0.5 + 0.5 * Math.sin(t * 5)) : 0; ctx.fibG.scale.x = 1 - c; ctx.band.repeat.x = ctx.bandR; ctx.band.offset.x = c * 2;
    Object.keys(P).forEach(kk => endP(P[kk]));
  }

  // =====================================================================================
  // НИВО 5: ХЕПАТОЦИТИ И СИНУСОИД (1 ед. = 5 µm; хепатоцит ≈25 µm, средният е срязан). Белтъците са уголемени.
  // =====================================================================================
  const HS = 2.4;
  function buildHep(ctx, T, G) {
    const g = lvl(ctx, G, "hep"), real = ctx.real, lo = ctx.low, R = RNG(71);
    const tex = grainTex(T, "#6e333b", 13, [2, 2], 3400), hm = physMat(T, 0xb06470, { map: tex, bumpMap: tex, bumpScale: 0.02, roughness: 0.62, clearcoat: real ? 0.35 : 0 }, real);
    [-1, 1].forEach(s => { const m = new T.Mesh(sbox(T, HS, HS * 0.95, HS, 0.72, 2 + s), hm); m.position.set(s * (2 * HS + 0.08), 0, 0); g.add(m); });
    [-1, 1].forEach(s => { const m = new T.Mesh(sbox(T, HS, HS, HS, 0.72, 5 + s), hm); m.position.set(s * (HS + 0.09), -(2 * HS + 0.2), -1.2); g.add(m); });
    const mid = new T.Mesh(sbox(T, HS, HS * 0.97, HS, 0.72, 9, true), physMat(T, 0xb06470, { map: grainTex(T, "#5c2c36", 17, [2, 2], 3400), roughness: 0.66, side: T.DoubleSide, clearcoat: 0 }, real)); g.add(mid);
    const rim = []; for (let s = 0; s <= 80; s++) { const a = s / 80 * Math.PI * 2, c = Math.cos(a), sn = Math.sin(a); rim.push([Math.sign(c) * Math.pow(Math.abs(c), 0.72) * HS, Math.sign(sn) * Math.pow(Math.abs(sn), 0.72) * HS * 0.97, 0.02]); }
    g.add(new T.Mesh(new T.TubeGeometry(new T.CatmullRomCurve3(rim.map(p => V3(T, p)), true), 160, 0.06, 8, true), physMat(T, 0x9a4a56, { roughness: 0.45 }, real)));
    const nm = new T.Mesh(new T.SphereGeometry(0.85, 28, 20), physMat(T, 0xffffff, { map: grainTex(T, "#4a3050", 19, [1, 1], 1400), roughness: 0.6 }, real)); nm.position.set(0.9, -0.9, -1.2); g.add(nm);
    // синусоид над пластинката (фенестриран ендотел) с еритроцити
    ctx.hVes = [vessel(ctx, T, g, [[-11, HS + 1.3, -0.9], [-4, HS + 1.25, -0.8], [4, HS + 1.28, -0.85], [11, HS + 1.35, -1.0]], 1.2, lo ? 9 : 14, 0.18)];
    // гликогенови розетки (α-частици от β-частици) в цитоплазмата
    const rg = merge(T, [0, 1, 2, 3, 4, 5, 6].map(j => { const a = j / 7 * 6.283; return sph(T, 0.11, j ? Math.cos(a) * 0.16 : 0, j ? Math.sin(a * 1.3) * 0.12 : 0, j ? Math.sin(a) * 0.16 : 0, 7); }));
    const NG = lo ? 60 : 110; ctx.glyN = NG; ctx.glyP = [];
    for (let tr = 0; ctx.glyP.length < NG && tr < 4000; tr++) { const x = (R() * 2 - 1) * HS * 0.85, y = (R() * 2 - 1) * HS * 0.85, z = -0.15 - R() * HS * 0.8; if (Math.hypot(x - 0.9, y + 0.9, z + 1.2) < 1.1) continue; ctx.glyP.push([x, y, z, R()]); }
    ctx.glyP.sort((a, b) => a[3] - b[3]);
    ctx.glyM = pool(T, g, rg, physMat(T, COL.gly, { roughness: 0.5, emissive: lin(T, COL.gly), emissiveIntensity: 0.12 }, real), NG, 1);
    // рецептори на глюкагона (+ Gs) и GLUT2 в мембраната към синусоида
    const sR = [-1.5, 0.7].map(x => slot(T, [x, HS * 0.97, -0.45], [0, 1, 0])), sG = [-0.4, 1.7].map(x => slot(T, [x, HS * 0.97, -0.55], [0, 1, 0]));
    protInst(ctx, T, g, sR, COL.rec, 1.15, ["m/mol/gpcr_r.txt", "m/mol/gpcr_ga.txt", "m/mol/gpcr_gb.txt", "m/mol/gpcr_gg.txt"], { mem: true, seed: 11, sy: 1.4, dy: -0.15, em: 0.1 });
    protInst(ctx, T, g, sG, COL.glc, 0.7, ["m/mol/glut1_c.txt", "m/mol/glut1_n.txt"], { mem: true, seed: 12, em: 0.12 });
    const k = lo ? 0.6 : 1;
    ctx.hp = { rbc: pool(T, g, molGeo(T, "rbc"), rbcMat(T, real), 20, 1), glc: pool(T, g, molGeo(T, "glc"), pmat(T, COL.glc, { emissiveIntensity: 0.2 }), 60, 5), gcg: pool(T, g, molGeo(T, "gcg"), pmat(T, COL.gcg, { emissiveIntensity: 0.22 }), 30, 5),
      ins: pool(T, g, molGeo(T, "ins"), pmat(T, COL.ins, { emissiveIntensity: 0.22 }), 24, 5), camp: pool(T, g, molGeo(T, "camp"), pmat(T, COL.camp, { emissiveIntensity: 0.3 }), 50, 5) };
    const sin = ctx.hVes[0].pa, sAt = (x, o) => pathAt(sin, clamp((x + 11) / 22, 0, 1), o), gl = ctx.glyP;
    const out = [], inn = [];
    sG.forEach((s, j) => { for (let q = 0; q < 4; q++) { const gp = gl[(j * 7 + q * 13) % gl.length], c0 = sAt(s.p.x + 1 + q * 0.5, new T.Vector3()), path = [[gp[0], gp[1], gp[2]], [s.p.x, s.p.y - 0.8, s.p.z], s.p.clone(), s.p.clone().addScaledVector(s.n, 0.8), c0];
      out.push(mkPath(T, path, 24)); inn.push(mkPath(T, path.slice().reverse(), 24)); } });
    const gcP = sR.map(s => mkPath(T, [sAt(s.p.x - 1.5, new T.Vector3()), s.p.clone().addScaledVector(s.n, 1.25), s.p.clone().addScaledVector(s.n, 1.05)], 14));
    const caP = []; sR.forEach((s, j) => { for (let q = 0; q < 5; q++) { const gp = gl[(j * 11 + q * 17) % gl.length]; caP.push(mkPath(T, [[s.p.x, s.p.y - 0.7, s.p.z + 0.2], [(s.p.x + gp[0]) / 2, (s.p.y + gp[1]) / 2, -0.2], [gp[0], gp[1] + 0.15, gp[2] + 0.2]], 16)); } });
    ctx.hS = { out: stream(ctx.hp.glc, out, Math.round(50 * k), { size: 0.2, jit: 0.05, seed: 81 }), inn: stream(ctx.hp.glc, inn, Math.round(50 * k), { size: 0.2, jit: 0.05, seed: 82 }),
      gcg: stream(ctx.hp.gcg, gcP, Math.round(24 * k), { size: 0.24, jit: 0.03, seed: 83, fade: 0.06 }), camp: stream(ctx.hp.camp, caP, Math.round(46 * k), { size: 0.17, jit: 0.12, seed: 84 }),
      ins: stream(ctx.hp.ins, [sin], Math.round(20 * k), { size: 0.22, jit: 0.4, seed: 85 }) };
    ctx.hAcc = 0;
    const sc = scaleBar(T, 2, "10 µm", 0.45); if (sc) { sc.position.set(-7.4, -HS - 1.0, 1.5); g.add(sc); }
    ctx.hA = { hep: new T.Vector3(-2 * HS - 0.4, -0.6, HS * 0.8), gly: new T.Vector3(-1.0, -1.3, 0.2), gcgr: sR[0].p.clone().add(new T.Vector3(-0.6, 0.9, 0.9)), camp: new T.Vector3(0.2, 0.9, 0.3) };
  }
  function updHep(ctx, S, dt, t) {
    const tp = S.tempo, k = ctx.low ? 0.6 : 1, P = ctx.hp, v = _v[2], q = _q[2]; ctx.hAcc += dt * 0.05 * tp;
    runRBC(P.rbc, ctx.hVes, ctx.hAcc, 0.75);
    // гликоген: брой и размер ∝ Gly; при гликогенолиза (GL > GS) външните гранули пулсират/топят се
    const gf = clamp(S.Gly / 120, 0, 1), n = Math.round(ctx.glyN * (0.08 + 0.92 * gf)), melt = clamp((S.GL - S.GS) / 0.4, -1, 1), sz = 0.7 + 0.6 * gf;
    for (let j = 0; j < n; j++) { const p = ctx.glyP[j], edge = j > n * 0.75 ? 1 : 0, s = sz * (1 - edge * (melt > 0 ? 0.35 * melt * (0.5 + 0.5 * Math.sin(t * 3 + j)) : -0.15 * melt)); _v.e.set(p[3] * 6, p[3] * 9 + t * 0.1, 0); q.setFromEuler(_v.e); v.set(p[0], p[1], p[2]); put(ctx.glyM, v, s, q); }
    const nl = clamp(S.netL, -2, 2.5);
    runS(ctx.hS.out, 30 * clamp(nl, 0, 1.5) * k, 0.1 * tp, dt, t); runS(ctx.hS.inn, 30 * clamp(-nl, 0, 1.5) * k, 0.1 * tp, dt, t);
    runS(ctx.hS.gcg, 22 * S.nGcg * k, 0.06 * tp, dt, t); runS(ctx.hS.camp, 40 * clamp(S.GL / 0.5, 0, 1.2) * k, 0.09 * tp, dt, t); runS(ctx.hS.ins, 20 * S.nI * k, 0.05 * tp, dt, t);
    Object.keys(P).forEach(kk => endP(P[kk])); endP(ctx.glyM);
  }

  // =====================================================================================
  // НИВО 6: ПРОКСИМАЛЕН ТУБУЛ (1 ед. = 5 µm; Ø ≈50 µm, задната половина; четкова граница; перитубулен капиляр)
  // =====================================================================================
  const RL = 1.5, RA = 2.2, RO = 4.8, KLEN = 16, KX0 = -KLEN / 2, KX1 = KLEN / 2;
  const tP = (x, r, a) => [x, r * Math.sin(a), -r * Math.cos(a)];
  // клетка на стената: заоблен блок в цилиндрични координати → клин в напречния срез, купол към лумена; при срезовете (z = 0 и x = KX1) е плоска
  function tubCell(T, a0, a1, x0, x1, lo, sd, col) {
    const g = new T.SphereGeometry(1, lo ? 14 : 20, lo ? 10 : 14), p = g.attributes.position, n = p.count, c = new Float32Array(n * 3), pw = v => Math.sign(v) * Math.pow(Math.abs(v), 0.45);
    for (let i = 0; i < n; i++) { const X = pw(p.getX(i)), Y = pw(p.getY(i)), Z = pw(p.getZ(i));
      let a = (a0 + a1) / 2 + X * (a1 - a0) / 2, x = (x0 + x1) / 2 - Z * (x1 - x0) / 2, r = (RA + RO) / 2 + Y * (RO - RA) / 2 - (Y < 0 ? 0.26 * (1 - X * X) * (1 - Z * Z) * -Y : 0);
      r += 0.05 * Math.sin(x * 4.1 + sd) * Math.cos(a * 11 + sd); a = clamp(a, -Math.PI / 2, Math.PI / 2); x = clamp(x, KX0, KX1);
      p.setXYZ(i, x, r * Math.sin(a), -r * Math.cos(a)); const f = 0.8 + 0.14 * Y + 0.06 * Math.sin(sd * 3.7); c[3 * i] = col.r * f; c[3 * i + 1] = col.g * f; c[3 * i + 2] = col.b * f; }
    g.setAttribute("color", new T.BufferAttribute(c, 3)); g.computeVertexNormals(); return g;
  }
  function buildKid(ctx, T, G) {
    const g = lvl(ctx, G, "kid"), real = ctx.real, lo = ctx.low, R = RNG(91), NA = 8, wA = Math.PI / (NA - 1), Lc = 1.95, ga = 0.022, gx = 0.05, col = lin(T, COL.wall);
    // един пласт клиновидни клетки около лумена (тръбата е срязана надлъжно; остава задната половина)
    const cells = [], nu = [], CE = [], mvM = [], NMV = lo ? 40 : 80;
    for (let i = 0; i < NA; i++) { const ac = -Math.PI / 2 + i * wA, off = (i & 1) * Lc * 0.5;
      for (let j = 0; ; j++) { const xc = KX1 - off - j * Lc; if (xc + Lc / 2 < KX0) break; const sd = i * 13 + j;
        cells.push(tubCell(T, ac - wA / 2 + ga, ac + wA / 2 - ga, xc - Lc / 2 + gx, xc + Lc / 2 - gx, lo, sd, col)); CE.push([ac, xc]);
        // ядро: кръгло-овално, в средата на клетката; при срезовете се вижда сплескано
        const edA = i === 0 || i === NA - 1, edX = Math.abs(xc - KX1) < 0.3, ng = new T.SphereGeometry(1, 12, 9), xn = edX ? KX1 : clamp(xc + (R() - 0.5) * 0.5, KX0 + 0.4, KX1 - 0.4);
        ng.scale(edX ? 0.28 : 0.56, 0.5, edA ? 0.28 : 0.48); ng.rotateX(ac - Math.PI / 2); ng.translate(...tP(xn, RA + 0.56 * (RO - RA) + (R() - 0.5) * 0.3, ac)); nu.push(ng);
        // четкова граница: микровили върху апикалния купол, насочени към оста
        for (let k = 0; k < NMV; k++) { const X = (R() * 2 - 1) * 0.85, Z = (R() * 2 - 1) * 0.82, a = ac + X * (wA / 2 - ga), x = xc - Z * (Lc / 2 - gx); if (Math.abs(a) > Math.PI / 2 || x < KX0 || x > KX1) continue;
          const r = RA - 0.26 * (1 - X * X) * (1 - Z * Z) - 0.2; _v[0].set(...tP(x, r, a)); _q[0].setFromUnitVectors(_v[1].set(0, 1, 0), _v[2].set(0, -Math.sin(a), Math.cos(a))); _v.s.set(1, 0.8 + 0.4 * R(), 1); _m[0].compose(_v[0], _q[0], _v.s); mvM.push(_m[0].clone()); }
      } }
    const wt = grainTex(T, "#e4d6dc", 23, [1.5, 1.5], 3400);
    g.add(new T.Mesh(merge(T, cells), physMat(T, 0xffffff, { vertexColors: true, map: wt, bumpMap: wt, bumpScale: 0.02, roughness: 0.62, clearcoat: real ? 0.3 : 0, clearcoatRoughness: 0.4 }, real)));
    g.add(new T.Mesh(merge(T, nu), physMat(T, COL.nuc, { roughness: 0.6, clearcoat: real ? 0.2 : 0 }, real)));
    const mv = new T.InstancedMesh(new T.CylinderGeometry(0.045, 0.05, 0.4, 5, 1, true), physMat(T, 0xa87488, { roughness: 0.75, side: T.DoubleSide, clearcoat: 0 }, real), Math.max(1, mvM.length));
    mvM.forEach((m, i) => mv.setMatrixAt(i, m)); mv.instanceMatrix.needsUpdate = true; g.add(mv);
    // базална мембрана (тънка, полупрозрачна)
    const bm = new T.CylinderGeometry(RO + 0.06, RO + 0.06, KLEN, 56, 1, true, Math.PI / 2, Math.PI); bm.rotateZ(-Math.PI / 2);
    const bmm = new T.Mesh(bm, physMat(T, 0xa06c7c, { transparent: true, opacity: 0.2, depthWrite: false, roughness: 0.6, clearcoat: 0 }, real)); bmm.renderOrder = 2; g.add(bmm);
    // SGLT2 (апикално, върху купола на клетките от задната стена) и Na⁺/K⁺-ATPase (базолатерално)
    const back = CE.map((c, i) => [c, i]).filter(([c]) => c[0] > -0.8 && c[0] < 0.9 && c[1] > KX0 + 1.5 && c[1] < KX1 - 1.2), sS = [], sN = [];
    for (let j = 0; j < Math.min(8, back.length); j++) { const [ac, xc] = back[Math.floor(j * back.length / 8)][0], a = ac + (R() - 0.5) * 0.15;
      sS.push(slot(T, tP(xc, RA - 0.24, a), [0, -Math.sin(a), Math.cos(a)])); const b = ac + 0.35; sN.push(slot(T, tP(xc + 0.5, RO + 0.02, b), [0, Math.sin(b), -Math.cos(b)])); }
    protInst(ctx, T, g, sS, COL.glc, 0.75, ["m/mol/sglt_c.txt", "m/mol/sglt_n.txt"], { mem: true, seed: 13, em: 0.12 });
    protInst(ctx, T, g, sN, COL.nka, 0.85, "m/mol/cm_nka_x.txt", { mem: true, seed: 14, dy: -0.1, em: 0.1 });
    // перитубулен капиляр (отгоре и зад тубула; свършва в равнините на среза)
    const ca = 1.2, cr = RO + 1.12; ctx.kVes = [vessel(ctx, T, g, [tP(KX0, cr + 0.1, ca - 0.04), tP(0, cr, ca + 0.03), tP(KX1, cr + 0.1, ca - 0.03)], 0.95, lo ? 10 : 16, 0.18)];
    const k = lo ? 0.6 : 1;
    ctx.kp = { rbc: pool(T, g, molGeo(T, "rbc"), rbcMat(T, real), 20, 1), glc: pool(T, g, molGeo(T, "glc"), pmat(T, COL.glc, { emissiveIntensity: 0.2 }), 90, 5), na: pool(T, g, sph(T, 0.42, 0, 0, 0, 10), pmat(T, COL.na, { emissiveIntensity: 0.22 }), 70, 5) };
    const cap = ctx.kVes[0].pa, cAt = x => pathAt(cap, clamp((x - KX0) / KLEN, 0, 1), new T.Vector3());
    const reab = (sp, off) => sS.map((s, j) => { const nb = sN[j], up = s.p.clone().addScaledVector(s.n, 1.0); up.x -= 2.2 + off; return mkPath(T, [up, s.p.clone().addScaledVector(s.n, 0.45), s.p.clone(), s.p.clone().addScaledVector(s.n, -0.9), nb.p.clone().addScaledVector(nb.n, -0.6), nb.p.clone().addScaledVector(nb.n, 0.4), cAt(nb.p.x + 1.2)], 30); });
    const lum = []; for (let j = 0; j < 6; j++) { const a = j / 6 * Math.PI - Math.PI / 2 + 0.25, r = 0.3 + 0.6 * R(); lum.push(mkPath(T, [tP(KX0 + 0.2, r, a), tP(0, r * 0.9, a + 0.2), tP(KX1 - 0.2, r, a + 0.1)], 30)); }
    ctx.kS = { glc: stream(ctx.kp.glc, reab(), Math.round(50 * k), { size: 0.22, jit: 0.05, seed: 101 }), na: stream(ctx.kp.na, reab(0, 0.5), Math.round(50 * k), { size: 0.22, jit: 0.06, seed: 102 }),
      uri: stream(ctx.kp.glc, lum, Math.round(36 * k), { size: 0.22, jit: 0.1, seed: 103, fade: 0.05 }), naL: stream(ctx.kp.na, lum, Math.round(20 * k), { size: 0.2, jit: 0.15, seed: 104, fade: 0.05 }) };
    ctx.kAcc = 0;
    const sc = scaleBar(T, 2, "10 µm", 0.45); if (sc) { sc.position.set(-6.5, -RO - 1.9, 1.2); g.add(sc); }
    ctx.kA = { pt: new T.Vector3(...tP(-3.6, RA + 1.6, Math.PI / 2)).add(new T.Vector3(0, 0, 0.2)), sglt: sS[Math.min(2, sS.length - 1)].p.clone().addScaledVector(sS[Math.min(2, sS.length - 1)].n, 0.9), urine: new T.Vector3(KX1 - 2.2, -0.4, -0.6) };
  }
  function updKid(ctx, S, dt, t) {
    const tp = S.tempo, k = ctx.low ? 0.6 : 1, P = ctx.kp; ctx.kAcc += dt * 0.05 * tp;
    runRBC(P.rbc, ctx.kVes, ctx.kAcc, 0.7);
    const reab = clamp(Math.min(S.G, 10.5) / 6, 0.2, 1.75);
    runS(ctx.kS.glc, 26 * reab * k, 0.07 * tp, dt, t); runS(ctx.kS.na, 26 * (0.6 + 0.4 * reab) * k, 0.07 * tp, dt, t);
    runS(ctx.kS.uri, 34 * S.nRen * k, 0.06 * tp, dt, t); runS(ctx.kS.naL, 8 * k, 0.06 * tp, dt, t);
    Object.keys(P).forEach(kk => endP(P[kk]));
  }

  // ---------- камера по етапи [x, y, z, r, th, phi] ----------
  const FOC = [[0, 1.12, 0.1, 3.9, -0.3, 1.45], [0, 0, 0, 19, 0.2, 1.15], [0, 4.2, -0.5, 30, 0.2, 1.4], [1.5, 1.3, -3.2, 24, 0.62, 1.25], [0, 0.9, 0, 15.5, 0.3, 1.3], [0.3, 0.6, -1.6, 26, 0.62, 1.16], [0, 0.4, 0.12, 2.3, 0.45, 1.45]];
  const PH = [1.0, 0.95, 1.15, 1.3, 1.18, 1.3, 1.05];

  // ---------- изграждане ----------
  function build(G, T, ctx, H) {
    H.ctx = ctx; ctx.H = H; ctx.T = T; ctx.dead = false; ctx.real = isReal(); ctx.low = LOW(); tmp(T); ctx.LV = {}; ctx.si = -1; ctx.zt = 1; ctx.t = 0;
    if (ctx.real && typeof MK !== "undefined" && MK.env) { try { G.scene.environment = MK.env(T, G.ren); } catch (e) { /* без среда */ } }
    G.ren.toneMappingExposure = ctx.real ? 1.0 : 1.1;
    const wrapEl = G.cv.parentElement, msg = document.createElement("div"); msg.style.cssText = "position:absolute;inset:0;display:flex;align-items:center;justify-content:center;color:var(--muted);pointer-events:none;z-index:1"; msg.textContent = TT(TX.load); wrapEl.appendChild(msg); ctx.msg = msg;
    buildBody(ctx, T, G); buildIslet(ctx, T, G); buildBeta(ctx, T, G); buildMusc(ctx, T, G); buildHep(ctx, T, G); buildKid(ctx, T, G);
    ctx.labP = []; for (let k = 0; k < 6; k++) ctx.labP.push(["", new T.Vector3()]); ctx.labOut = []; ctx.nmax = narrow() ? 4 : 5;
    ctx.V = { G: 5, I: 7, Ii: 7, Gcg: 75, gut: 0, Gly: 70, K: 0.17, sr: 1, inc: 1, katp: 0.9, Vb: -68, glut4: 0.03, Ra: 0, Ug4: 0.1, Ubr: 0.46, GL: 0.42, GS: 0.07, netL: 0.77, ren: 0, uglu: 0, adr: 1, ex: 0, tempo: 1 };
    Object.keys(ctx.LV).forEach(k => { ctx.LV[k].g.visible = false; });
    if (window.__GLUC_DBG) window.__glucDbg = { ctx, T };
  }
  function readState(ctx) {
    let s = null; try { s = ctx.H.get ? ctx.H.get() : null; } catch (e) { s = null; } if (!s || !isFinite(s.G) || !isFinite(s.sr)) s = MOCK();
    const V = ctx.V, p = s.p || P0, f = (x, d) => (isFinite(x) ? +x : d);
    ["G", "I", "Ii", "Gcg", "gut", "Gly", "K", "sr", "inc", "katp", "Vb", "glut4", "Ra", "Ug4", "Ubr", "GL", "GS", "netL", "ren", "uglu", "adr"].forEach(k => { V[k] = f(s[k], V[k]); });
    V.ex = clamp(f(p.ex, 0) / 100, 0, 1); V.tempo = 1;
    V.nG = clamp(V.G / 6, 0.15, 3.5); V.nRa = clamp(V.Ra / 3, 0, 1.3); V.nSr = clamp(V.sr / (V.sr + 5), 0, 1); V.nI = clamp(V.I / (V.I + 40), 0, 1); V.nIi = clamp(V.Ii / (V.Ii + 40), 0, 1);
    V.nGcg = clamp(V.Gcg / 150, 0.08, 1.6); V.nInc = clamp((V.inc - 1) / 1.5, 0, 1); V.depol = clamp((V.Vb + 70) / 25, 0, 1); V.nUg4 = clamp(V.Ug4 / 2, 0, 2.5); V.nUbr = clamp(V.Ubr / 0.5, 0.3, 1.6);
    V.nRen = clamp(V.ren / 0.8, 0, 1.5); V.nK = clamp(V.K / 3, 0.04, 1.5); V.nAdr = clamp((V.adr - 1) / 3, 0, 1);
    return V;
  }
  function setLevel(ctx, i) {
    const lv = LVL[i], prev = ctx.si >= 0 ? LVL[ctx.si] : null;
    Object.keys(ctx.LV).forEach(k => { ctx.LV[k].g.visible = k === lv; });
    if (prev && prev !== lv) { const deeper = DEPTH[lv] > DEPTH[prev] || (DEPTH[lv] === DEPTH[prev] && i > ctx.si); ctx.z0 = deeper ? 0.3 : 2.4; ctx.zt = 0; } else if (!prev) { ctx.zt = 1; }
    ctx.zF = ctx.zF || new ctx.T.Vector3(); const f = FOC[i]; ctx.zF.set(f[0], f[1], f[2]);
    const el = ctx.G.cv.closest(".stage-card"), lg = el && el.querySelector(".legend");
    if (lg) lg.innerHTML = legRows(i).map(([c, l, sh]) => `<span><i class="${sh || "dot"}" style="background:${c}"></i>${TT(l)}</span>`).join("");
    orgCredit(ctx, lv);
  }
  function label(ctx, txt, grp, local) { if (ctx.nl >= ctx.nmax || !local) return; const L0 = ctx.labP[ctx.nl++]; L0[0] = txt; L0[1].copy(local); grp.localToWorld(L0[1]); ctx.labOut.push(L0); }
  function update(ctx, i, u, dt) {
    if (!ctx.LV) return; const S = readState(ctx), t = (ctx.t += dt);
    if (i !== ctx.si) { setLevel(ctx, i); ctx.si = i; }
    const lv = ctx.LV[LVL[i]];
    if (ctx.zt < 1) { ctx.zt = Math.min(1, ctx.zt + dt / 1.25); const e = 1 - Math.pow(1 - ctx.zt, 3), kz = ctx.z0 + (1 - ctx.z0) * e; lv.g.scale.setScalar(lv.base * kz); lv.g.position.copy(ctx.zF).multiplyScalar(1 - kz); }
    else { lv.g.scale.setScalar(lv.base); lv.g.position.set(0, 0, 0); }
    const L0 = LVL[i];
    if (L0 === "body") { updBody(ctx, S, dt, t, i); const P = ctx.bp; Object.keys(P).forEach(k => endP(P[k])); }
    else if (L0 === "islet") updIslet(ctx, S, dt, t); else if (L0 === "beta") updBeta(ctx, S, dt, t); else if (L0 === "musc") updMusc(ctx, S, dt, t); else if (L0 === "hep") updHep(ctx, S, dt, t); else updKid(ctx, S, dt, t);
    ctx.labOut.length = 0; ctx.nl = 0; if (ctx.zt < 0.92) return; lv.g.updateMatrixWorld(true);
    const A = ctx.bA, g = lv.g;
    if (i === 0 && A) { const r = ctx.bR; label(ctx, TT(LB.liver), r, A.liver); label(ctx, TT(LB.panc), r, A.panc); label(ctx, TT(LB.stom), r, A.stom); label(ctx, TT(LB.brain), r, A.brain); label(ctx, TT(LB.gut), r, A.gut); }
    else if (i === 6 && A) { const r = ctx.bR; label(ctx, TT(LB.panc), r, A.panc); label(ctx, TT(LB.liver), r, A.liver); label(ctx, TT(LB.musc), r, A.musc); label(ctx, TT(LB.kid), r, A.kid); label(ctx, TT(LB.adip), r, A.adip); }
    else if (i === 1) { const B = ctx.iA; label(ctx, TT(LB.beta), g, B.beta); label(ctx, TT(LB.alpha), g, B.alpha); label(ctx, TT(LB.cap), g, B.cap); label(ctx, LB.glp, g, B.glp); }
    else if (i === 2) { const B = ctx.bAn; label(ctx, LB.glut2, g, B.glut2); label(ctx, TT(LB.katp), g, B.katp); label(ctx, TT(LB.cav), g, B.cav); label(ctx, TT(LB.gran), g, B.gran); label(ctx, TT(LB.mito), g, B.mito); }
    else if (i === 3) { const B = ctx.mA; label(ctx, TT(LB.rec), g, B.rec); label(ctx, LB.glut4, g, B.glut4); label(ctx, TT(LB.fat), g, B.fat); label(ctx, TT(LB.fib), g, B.fib); }
    else if (i === 4) { const B = ctx.hA; label(ctx, TT(LB.hep), g, B.hep); label(ctx, TT(LB.gly), g, B.gly); label(ctx, TT(LB.gcgr), g, B.gcgr); label(ctx, LB.camp, g, B.camp); }
    else if (i === 5) { const B = ctx.kA; label(ctx, TT(LB.pt), g, B.pt); label(ctx, LB.sglt, g, B.sglt); label(ctx, TT(S.ren > 0.002 ? LB.urine : LB.urine0), g, B.urine); }
  }
  const U_ = { mm: "mmol/L", mu: "mU/L", pg: "pg/mL", mn: "mmol/min" };
  function stats(ctx, i) {
    const V = ctx.V; if (!V) return [];
    const glc = [TT(L("Глюкоза", "Glucose")), fx(V.G, 1) + " " + U_.mm], bas = TT(L("× базал", "× basal"));
    if (i === 0) return [glc, [TT(L("Всмукване", "Absorption")), fx(V.Ra, 1) + " " + U_.mn], [TT(L("Към мозъка", "To the brain")), fx(V.Ubr, 2) + " " + U_.mn]];
    if (i === 1) return [[TT(L("Секреция на инсулин", "Insulin secretion")), fx(V.sr, 1) + " " + bas], [TT(L("Глюкагон", "Glucagon")), fx(V.Gcg, 0) + " " + U_.pg], [TT(L("Инкретини", "Incretins")), "× " + fx(V.inc, 2)]];
    if (i === 2) return [glc, [TT(L("Отворени K_ATP", "Open K_ATP")), fx(V.katp * 100, 0) + " %"], ["Vm", fx(V.Vb, 0) + " mV"], [TT(L("Секреция", "Secretion")), fx(V.sr, 1) + " " + bas]];
    if (i === 3) return [[TT(L("Инсулин в тъканите", "Tissue insulin")), fx(V.Ii, 0) + " " + U_.mu], [TT(L("GLUT4 в мембраната", "GLUT4 in membrane")), fx(V.glut4 * 100, 0) + " %"], [TT(L("Поглъщане", "Uptake")), fx(V.Ug4, 2) + " " + U_.mn]];
    if (i === 4) return [[TT(L("Гликоген", "Glycogen")), fx(V.Gly, 0) + " g"], [TT(L("Гликогенолиза", "Glycogenolysis")), fx(V.GL, 2) + " " + U_.mn], [TT(L("Черен дроб, нетно", "Liver, net")), (V.netL >= 0 ? "+" : "−") + fx(Math.abs(V.netL), 2) + " " + U_.mn]];
    if (i === 5) return [glc, [TT(L("Праг", "Threshold")), "≈10 " + U_.mm], [TT(L("Глюкозурия", "Glucosuria")), fx(V.uglu, 0) + " " + TT(L("g/ден", "g/day"))]];
    return [glc, [TT(L("Инсулин", "Insulin")), fx(V.I, 0) + " " + U_.mu], [TT(L("Глюкагон", "Glucagon")), fx(V.Gcg, 0) + " " + U_.pg], [TT(L("Кетотела", "Ketones")), fx(V.K, 2) + " " + U_.mm]];
  }
  function mkCfg(H, id, h) {
    const nw = narrow();
    return {
      id, title: TX.title, intro: isReal() ? TX.intro : TX.introS, h: h || 460, dur: 7,
      cam: { r: FOC[0][3], th: FOC[0][4], phi: FOC[0][5], target: [FOC[0][0], FOC[0][1], FOC[0][2]], min: 1.5, max: 60, fov: 38 },
      foc: FOC.map((f, k) => (nw ? [f[0], f[1], f[2], f[3] * PH[k], f[4], f[5]] : f)),
      legend: legRows(0), stages: STG,
      build(G, T, ctx) { ctx.G = G; build(G, T, ctx, H); },
      update(ctx, i, u, dt) { if (!ctx.dead && !H.dead) update(ctx, i, u, dt); },
      labels(ctx) { return ctx.dead || !ctx.labOut ? [] : ctx.labOut; },
      stats(ctx, i) { return ctx.dead ? [] : stats(ctx, i); }
    };
  }
  function dispose(ctx) {
    if (!ctx || ctx.dead) return; ctx.dead = true;
    try {
      [ctx.livD, ctx.brD].concat(ctx.kidD || [], ctx.mitD || []).forEach(f => { if (typeof f === "function") try { f(); } catch (e) { /* уже */ } });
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
