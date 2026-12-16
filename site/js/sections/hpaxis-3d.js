/* ===== hpaxis: 3D — ос хипоталамус – хипофиза – щитовидна жлеза. САМО рендерира getState(); не смята физиология. =====
   PDB („Реалистичен“): GPCR (gpcr_r, модел на TRH рецептора), тиреоглобулин 6SCJ (tg_x), IgG (igg), Na⁺/K⁺-ATP-аза (cm_nka_x).
   Процедурни (липсват в m/mol): TSHR 7T9I, NIS 7UV0, пендрин 7WL2, TPO, дейодиназа 4TR3, TR–RXR 2NLL, MCT8. Молекулите не са в мащаб.
   SEC3D.hpaxis.mount(wrap, getState) → stop */
(function () {
  "use strict";
  const ID = "hpaxis";
  const EN = {}, L = (bg, en) => { EN[bg] = en; if (en) (window.__EN = window.__EN || {})[bg] = en; return bg; };
  const TT = s => (typeof window.T === "function" ? window.T(s) : s);
  const isEN = () => window.PHYS_LANG === "en";
  const fx = (x, d) => { const s = (isFinite(x) ? +x : 0).toFixed(d); return isEN() ? s : s.replace(".", ","); };
  const LOW = () => (typeof LOWGPU !== "undefined" && !!LOWGPU) || (typeof navigator !== "undefined" && navigator.maxTouchPoints > 1);
  const isReal = () => !(typeof MK !== "undefined" && MK.real === false);
  const clamp = (x, a, b) => (x < a ? a : x > b ? b : x);
  const sstep = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
  const lin = (T, h) => new T.Color(h).convertSRGBToLinear();
  const RNG = seed => { let s = seed >>> 0; return () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296); };
  const lg3 = x => Math.log10(1 + Math.max(0, x)) / Math.log10(3);   // TSH 2 mU/L → 1

  // ---------- цветове (spec.scene3d.legend; без зелено, жълто, златисто, кремаво) ----------
  const COL = {
    trh: 0xcc5de8, trhR: 0x9c36b5, tsh: 0x1c7ed6, t4: 0xff6b6b, t3: 0xc92a2a, dio: 0xe599f7, port: 0xa61e4d, thy: 0xa61e4d, art: 0x8f2027,
    trach: 0xadb5bd, ab: 0x862e9c, lym: 0x868e96, heat: 0xe8590c, heart: 0xe03131, brain: 0xd9a3a3, ant: 0xb06a78, post: 0xc9a6ad,
    na: 0xf76707, iod: 0x5f3dc4, tg: 0xe64980, coll: 0xfcc2d7, tpo: 0xa61e4d, lyso: 0x862e9c, mct: 0x4dabf7, trx: 0x9c36b5, mrna: 0x4c6ef5,
    nka: 0xc2566b, mito: 0xa8475c, pill: 0xadb5bd, cell: 0xd4919b, nuc: 0x6a3d73, rbc: 0x9e1b22, dna: 0xc9a6d9, pale: 0xe2b8bf
  };
  const hx = c => "#" + c.toString(16).padStart(6, "0");

  // ---------- текстове ----------
  const TX = {
    title: L("Оста хипоталамус – хипофиза – щитовидна жлеза", "Hypothalamic–pituitary–thyroid axis"),
    intro: L("Проследете хормоните по стрелките. Напречната черта означава потискане, а ↑ и ↓ показват стойности извън нормата. Органите и молекулите са в различни мащаби. Трахея от BodyParts3D (© DBCLS, CC BY-SA 2.1 JP).",
      "Follow the hormones along the arrows. A bar indicates inhibition. ↑ and ↓ mark values outside the reference range. Organs and molecules are shown at different scales. Trachea from BodyParts3D (© DBCLS, CC BY-SA 2.1 JP).")
  };
  const SD = [
    ["TSH и fT₄ при обратна връзка", "TSH and fT₄ in the feedback loop", "Оста", "Axis", "1", "Хипоталамусът отделя <b>TRH</b>, а хипофизата изпраща <b>TSH</b> към жлезата. T₄ и T₃ потискат и двата центъра. Сравнете TSH при нисък fT₄. При Хашимото той се покачва, а при увредена хипофиза може да остане в норма.", "The hypothalamus releases <b>TRH</b> and the pituitary sends <b>TSH</b> to the thyroid. T₄ and T₃ inhibit both centres. Compare TSH when fT₄ is low. TSH rises in Hashimoto thyroiditis but can stay within range in pituitary disease."],
    ["TRH по порталните съдове", "TRH travels in the portal vessels", "TRH", "TRH", "2",
      "Неврони в хипоталамуса (главно паравентрикуларното ядро) отделят <b>TRH</b> в капилярите на срединното възвишение. <b>Порталните вени</b> по стъблото го носят направо до предния дял, без да се разрежда в общата кръв. Ниският T₄ усилва потока.",
      "Hypothalamic neurons (mainly the paraventricular nucleus) release <b>TRH</b> into capillaries of the median eminence. <b>Portal veins</b> along the stalk carry it straight to the anterior lobe, undiluted by the general circulation. Low T₄ increases the flow."],
    ["Тиреотроф: TSH и спирачката T₃", "Thyrotroph: TSH and the T₃ brake", "Тиреотроф", "Thyrotroph", "3",
      "TRH се свързва с рецептора си (G<sub>q</sub>) и <b>тиреотрофът</b> отделя <b>TSH</b>. T₄ влиза в клетката, дейодиназа тип 2 го превръща в T₃, а T₃ в ядрото потиска гена за TSH. Удвоен свободен T₄ сваля TSH около 100 пъти.",
      "TRH binds its receptor (G<sub>q</sub>) and the <b>thyrotroph</b> releases <b>TSH</b>. T₄ enters the cell, type 2 deiodinase converts it to T₃, and nuclear T₃ represses the TSH gene. Doubling free T₄ lowers TSH about 100-fold."],
    ["Щитовидната жлеза расте с TSH", "The thyroid grows with TSH", "Жлеза", "Gland", "4",
      "Два дяла и провлак пред трахеята. <b>TSH</b> ускорява синтеза и кара клетките да растат: дълго висок TSH дава <b>гуша</b>. Антителата при Базедова болест стимулират същия рецептор. При Хашимото лимфоцити разрушават фоликулите; без TSH жлезата атрофира.",
      "Two lobes and an isthmus in front of the trachea. <b>TSH</b> speeds synthesis and makes cells grow: long-lasting high TSH gives a <b>goitre</b>. Graves antibodies stimulate the same receptor. In Hashimoto lymphocytes destroy follicles; without TSH the gland atrophies."],
    ["От йодид до тироксин", "From iodide to thyroxine", "Фоликул", "Follicle", "5", "<b>NIS</b> внася 2 Na⁺ с 1 I⁻. Пендринът изнася I⁻ в колоида. <b>TPO</b> йодира тиреоглобулина. Клетката поглъща капка колоид, а лизозомата освобождава T₄ и T₃. TRAb стимулират рецептора дори при нисък TSH. Броят I⁻/s е за анимацията.", "<b>NIS</b> takes up 2 Na⁺ with 1 I⁻. Pendrin moves I⁻ into the colloid. <b>TPO</b> iodinates thyroglobulin. The cell takes up a colloid droplet and the lysosome releases T₄ and T₃. TRAb stimulate the receptor even at low TSH. I⁻/s counts animated ions."],
    ["Клетка-мишена: T₃ включва гени", "Target cell: T₃ switches on genes", "Мишена", "Target", "6",
      "T₄ и T₃ влизат с преносител (MCT8). <b>Дейодиназата</b> откъсва един йод: T₄ → T₃. T₃ се свързва с <b>ядрения рецептор</b>, който стои върху ДНК с RXR. Следват иРНК, нови <b>Na⁺/K⁺-ATP-ази</b> и митохондрии: кислородът и топлината растат.",
      "T₄ and T₃ enter via a transporter (MCT8). <b>Deiodinase</b> removes one iodine: T₄ → T₃. T₃ binds the <b>nuclear receptor</b>, which sits on DNA with RXR. Then come mRNA, new <b>Na⁺/K⁺-ATPases</b> and mitochondria: oxygen use and heat rise."],
    ["Тироксин, обмяна и пулс", "Thyroxine, metabolism and pulse", "Ефект", "Effect", "7", "Жлезата отделя <b>T₄</b> в кръвта. При прием на <b>левотироксин</b> се добавя втори поток от усвоената доза. Сравнете пулса и топлоотделянето при Хашимото и Базедова болест. Тъканите реагират със закъснение.", "The thyroid releases <b>T₄</b> into the blood. With <b>levothyroxine</b>, the absorbed dose adds a second stream. Compare heart rate and heat production in Hashimoto thyroiditis and Graves disease. The tissue response takes time."]
  ];
  const STG = SD.map(a => { L(a[0], a[1]); L(a[2], a[3]); L(a[5], a[6]); EN["#. " + a[0]] = "#. " + a[1]; EN[a[4] + ". " + a[0]] = a[4] + ". " + a[1]; EN[a[4] + ". " + a[2]] = a[4] + ". " + a[3]; EN["<span>" + a[4] + "</span>" + a[2]] = "<span>" + a[4] + "</span>" + a[3]; return { t: a[0], short: a[2], badge: a[4], d: a[5] }; });
  const LVL = ["axis", "portal", "pit", "thy", "fol", "tgt", "effect"];
  const DEPTH = { axis: 0, effect: 0, portal: 1, thy: 1, pit: 2, fol: 2, tgt: 3 };

  // ---------- легенда по етап (3–7 реда; само цветовете в кадъра) ----------
  const LR = {
    trh: [hx(COL.trh), "TRH"], tsh: [hx(COL.tsh), "TSH"], t4: [hx(COL.t4), "T₄"], t3: [hx(COL.t3), "T₃"], t43: [hx(COL.t4), L("T₄ и T₃", "T₄ and T₃")],
    t4d: [hx(COL.t4), L("T₄ (T₃ — по-тъмен)", "T₄ (T₃ darker)")],
    thy: [hx(COL.thy), L("щитовидна жлеза", "thyroid"), "box"], thyT: [hx(COL.thy), L("щитовидна тъкан", "thyroid tissue"), "box"],
    heat: [hx(COL.heat), L("топлина (обмяна)", "heat (metabolism)")], heart: [hx(COL.heart), L("сърце", "heart"), "box"],
    pill: [hx(COL.pill), L("левотироксин", "levothyroxine"), "box"],
    port: [hx(COL.port), L("портални съдове", "portal vessels"), "box"], neur: [hx(COL.brain), L("нервна тъкан", "neural tissue"), "box"],
    ant: [hx(COL.ant), L("преден дял", "anterior lobe"), "box"], post: [hx(COL.post), L("заден дял", "posterior lobe"), "box"],
    trhR: [hx(COL.trhR), L("TRH рецептор", "TRH receptor"), "box"], dio: [hx(COL.dio), L("дейодиназа", "deiodinase"), "box"],
    trach: [hx(COL.trach), L("трахея и ларинкс", "trachea and larynx"), "box"], ab: [hx(COL.ab), L("антитела (TRAb)", "antibodies (TRAb)"), "box"],
    lym: [hx(COL.lym), L("лимфоцити", "lymphocytes")], art: [hx(COL.art), L("артерии и вени", "arteries and veins"), "box"],
    tshR: [hx(COL.tsh), L("TSH / рецептор", "TSH / receptor")], na: [hx(COL.na), "Na⁺ / NIS"], iod: [hx(COL.iod), L("I⁻ / пендрин", "I⁻ / pendrin")],
    tg: [hx(COL.tg), L("колоид, тиреоглобулин", "colloid, thyroglobulin"), "box"], tpo: [hx(COL.tpo), "TPO", "box"], ves: [hx(COL.lyso), L("лизозома / TRAb", "lysosome / TRAb"), "box"],
    mct: [hx(COL.mct), L("MCT8 (преносител)", "MCT8 (transporter)"), "box"], trx: [hx(COL.trx), L("TR–RXR върху ДНК", "TR–RXR on DNA"), "box"],
    mrna: [hx(COL.mrna), L("иРНК", "mRNA")], nka: [hx(COL.nka), L("Na⁺/K⁺-ATP-аза", "Na⁺/K⁺-ATPase"), "box"], mito: [hx(COL.mito), L("митохондрии", "mitochondria"), "box"]
  };
  Object.keys(LR).forEach(k => { const [c, l, sh] = LR[k], i = `<i class="${sh || "dot"}" style="background:${c}"></i>`; if (EN[l]) EN[i + l] = i + EN[l]; });
  const LEGS = [["trh", "tsh", "t4d", "thy", "neur", "port", "ant"], ["trh", "tsh", "port", "neur", "ant", "post"], ["trh", "trhR", "tsh", "t4", "t3", "dio", "port"],
    ["thyT", "trach", "tsh", "t43", "ab", "lym", "art"], ["tshR", "na", "iod", "tg", "tpo", "ves", "t4d"], ["t4d", "mct", "dio", "trx", "mrna", "nka", "mito"], ["t4", "thy", "heat", "heart", "pill"]];
  const legRows = i => LEGS[i].map(k => LR[k]);
  const LB = {
    hyp: L("хипоталамус", "hypothalamus"), pit: L("хипофиза", "pituitary"), thy: L("щитовидна жлеза", "thyroid"), fb: L("обратна връзка ⊖", "feedback ⊖"),
    me: L("срединно възвишение", "median eminence"), pv: L("портални вени", "portal veins"), ant: L("преден дял", "anterior lobe"),
    tro: L("тиреотроф", "thyrotroph"), gr: L("TSH гранули", "TSH granules"), t3n: L("T₃ в ядрото", "T₃ in nucleus"), cap: L("капиляр", "capillary"),
    rl: L("десен дял", "right lobe"), ist: L("провлак", "isthmus"), tr: L("трахея", "trachea"), abs: L("антитела", "antibodies"),
    pen: L("пендрин", "pendrin"), col: L("колоид", "colloid"), lys: L("лизозома", "lysosome"),
    dio: L("дейодиназа", "deiodinase"), nr: L("ядрен рецептор", "nuclear receptor"), nka: L("Na⁺/K⁺-помпа", "Na⁺/K⁺ pump"), mit: L("митохондрий", "mitochondrion"),
    goiter: L("гуша", "goitre"), effect: L("ядрен ефект", "nuclear effect"),
    bmr: L("обмяна", "metabolic rate"), hrt: L("пулс", "heart rate"), levo: L("усвоен T₄", "absorbed T₄")
  };

  // ---------- макет (докато моделът липсва): същите имена ----------
  const N0 = { TRH: 100, TSH: 2, fT4: 16, fT3: 5, V: 15, E: 1, F: 1, x: 1, iodf: 1, G: 1, sec4: 85, abs4: 0, BMR: 100, HR: 70, p: { trab: 0, dest: 0, levo: 0, iod: 150, pit: 100, trh: 100 } };
  function MOCK() {
    const M = window.__M && window.__M[ID];
    if (M && M.params0) { const p = M.params0(), s = M.init(p); return Object.assign({ t: 0 }, s, M.derived(s, p), { p }); }
    return Object.assign({ t: 0 }, N0);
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
  function merge(T, list) {
    let n = 0; const gs = list.map(g => { const q = g.index ? g.toNonIndexed() : g; if (!q.attributes.normal) q.computeVertexNormals(); n += q.attributes.position.count; return q; });
    const P = new Float32Array(n * 3), N = new Float32Array(n * 3); let o = 0;
    gs.forEach((q, i) => { P.set(q.attributes.position.array, o * 3); N.set(q.attributes.normal.array, o * 3); o += q.attributes.position.count; if (q !== list[i]) q.dispose(); list[i].dispose(); });
    const g = new T.BufferGeometry(); g.setAttribute("position", new T.BufferAttribute(P, 3)); g.setAttribute("normal", new T.BufferAttribute(N, 3)); return g;
  }
  const sph = (T, r, x, y, z, s) => { const g = new T.SphereGeometry(r, s || 10, Math.max(6, ((s || 10) * 0.7) | 0)); g.translate(x || 0, y || 0, z || 0); return g; };
  function lumpy(T, r, x, y, z, seed, sx, sy, sz, amp, seg) {
    const lo = LOW(), sg = seg || (lo ? 16 : 22), g = new T.SphereGeometry(1, sg, Math.max(8, (sg * 0.72) | 0)), p = g.attributes.position, f = 2.3, ph = seed * 1.7, a = amp == null ? 0.1 : amp;
    for (let i = 0; i < p.count; i++) { const X = p.getX(i), Y = p.getY(i), Z = p.getZ(i), d = 1 + a * (Math.sin(X * f + ph) * Math.cos(Y * f * 1.3 - Z * f) + 0.6 * Math.sin(Y * f * 2.3 + Z * f * 1.9 + ph) + 0.4 * Math.cos(X * f * 3.1 - Y * f * 2.7 + Z * f * 3.7 + ph));
      p.setXYZ(i, X * d * r * (sx || 1) + x, Y * d * r * (sy || 1) + y, Z * d * r * (sz || 1) + z); }
    g.computeVertexNormals(); return g;
  }
  const tube = (T, pts, r, segs, rs) => new T.TubeGeometry(new T.CatmullRomCurve3(pts.map(p => V3(T, p)), false, "centripetal"), segs || 40, r, rs || 8, false);
  // молекулни форми: TRH = трипептид, TSH = гликопротеинов хетеродимер, T₄ = два пръстена + 4 йода, T₃ = 3 йода
  function molGeo(T, k) {
    if (k === "trh") return merge(T, [sph(T, 0.34, -0.5, -0.1, 0, 8), sph(T, 0.32, 0, 0.12, 0, 8), sph(T, 0.3, 0.48, -0.06, 0.1, 8)]);
    if (k === "tsh") return merge(T, [lumpy(T, 0.5, -0.18, 0, 0, 3, 1, 0.8, 0.85, 0.16, 12), lumpy(T, 0.42, 0.3, 0.12, 0.05, 6, 0.9, 1, 0.85, 0.16, 12)]);
    if (k === "t4" || k === "t3") { const L0 = [sph(T, 0.36, -0.4, 0, 0, 10), sph(T, 0.36, 0.4, 0, 0, 10), sph(T, 0.2, -0.4, 0.4, 0, 8), sph(T, 0.2, -0.4, -0.4, 0, 8), sph(T, 0.2, 0.4, 0.4, 0, 8)];
      if (k === "t4") L0.push(sph(T, 0.2, 0.4, -0.4, 0, 8)); return merge(T, L0); }
    if (k === "rbc") { const pr = []; for (let j = 0; j <= 10; j++) { const r = j / 10, h = 0.5 * Math.sqrt(Math.max(0, 1 - r * r)) * (0.207 + 2.003 * r * r - 1.123 * r * r * r * r); pr.push(new T.Vector2(Math.max(0.001, r), h)); }
      for (let j = 10; j >= 0; j--) { const r = j / 10, h = 0.5 * Math.sqrt(Math.max(0, 1 - r * r)) * (0.207 + 2.003 * r * r - 1.123 * r * r * r * r); pr.push(new T.Vector2(Math.max(0.001, r), -h)); }
      const g = new T.LatheGeometry(pr.reverse(), 12); g.computeVertexNormals(); return g; }
    return sph(T, 0.42, 0, 0, 0, 10);
  }
  function pmat(T, hex, o) { return new T.MeshStandardMaterial(Object.assign({ color: lin(T, hex), roughness: 0.5, metalness: 0, emissive: lin(T, hex), emissiveIntensity: 0.14, envMapIntensity: 0.6 }, o || {})); }
  function glowMat(T, hex, op) { return new T.MeshBasicMaterial({ color: lin(T, hex), transparent: true, opacity: op || 0.5, blending: T.AdditiveBlending, depthWrite: false, toneMapped: false }); }
  function physMat(T, hex, o, real) {
    o = o || {};
    if (!real) { const r = Object.assign({ color: lin(T, hex), roughness: 0.7, metalness: 0 }, o); ["clearcoat", "clearcoatRoughness", "sheen", "transmission"].forEach(k => delete r[k]); return new T.MeshStandardMaterial(r); }
    return new T.MeshPhysicalMaterial(Object.assign({ color: lin(T, hex), roughness: 0.55, metalness: 0, clearcoat: LOW() ? 0.3 : 0.55, clearcoatRoughness: 0.3, envMapIntensity: 0.8 }, o));
  }
  // полупрозрачна мембрана/обвивка: по-плътна по ръба (Френел), без неонов контур
  function shellMat(T, hex, op, o, real) {
    const m = physMat(T, hex, Object.assign({ transparent: true, depthWrite: false, roughness: 0.42, side: T.DoubleSide }, o || {}), real), U = { uOp: { value: op } }; m.userData.U = U;
    m.onBeforeCompile = sh => { sh.uniforms.uOp = U.uOp; sh.fragmentShader = sh.fragmentShader.replace("#include <common>", "#include <common>\nuniform float uOp;")
      .replace("#include <dithering_fragment>", "#include <dithering_fragment>\n{float fr=pow(1.0-abs(dot(normalize(vNormal),normalize(vViewPosition))),2.0);gl_FragColor.a=mix(uOp,min(0.92,uOp*2.4+0.25),fr);}"); };
    return m;
  }
  function stdOnly(o) { const r = Object.assign({}, o); ["clearcoat", "clearcoatRoughness", "sheen", "transmission"].forEach(k => delete r[k]); return r; }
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
  // PDB → височина hgt по оста y; мембранните белтъци пазят y = 0 (средата на двуслоя)
  function normMol(T, g, hgt, keepY) { g.computeBoundingBox(); const b = g.boundingBox, c = b.getCenter(new T.Vector3()), sz = b.getSize(new T.Vector3()); g.translate(-c.x, keepY ? 0 : -c.y, -c.z); const k = hgt / Math.max(1e-6, keepY ? sz.y : Math.max(sz.x, sz.y, sz.z)); g.scale(k, k, k); g.computeVertexNormals(); return g; }
  // инстанции на белтък: схематичен (lumpy) веднага; PDB го заменя в „Реалистичен“
  function protInst(ctx, T, par, slots, hex, size, url, o) {
    o = o || {}; const g0 = paintGeo(T, lumpy(T, size * 0.5, 0, o.dy || 0, 0, o.seed || 3, o.sx || 0.8, o.sy || 1.1, o.sz || 0.8, 0.13), hex);
    const mat = molM(T, ctx.real, { emissive: lin(T, hex), emissiveIntensity: o.em || 0.08 }), m = new T.InstancedMesh(g0, mat, slots.length); m.renderOrder = o.ro || 0;
    slots.forEach((s, i) => { _q[0].setFromUnitVectors(_v[0].set(0, 1, 0), _v[1].copy(s.n)); _q[1].setFromAxisAngle(_v[0].set(0, 1, 0), i * 2.1); _q[0].multiply(_q[1]); _v.s.setScalar(1); _m[0].compose(s.p, _q[0], _v.s); m.setMatrixAt(i, _m[0]); });
    m.instanceMatrix.needsUpdate = true; m.frustumCulled = false; par.add(m);
    if (ctx.real && url) ld(ctx, T, url).then(g => { if (!g || ctx.dead) return; if (!g.attributes.color) paintGeo(T, g, hex); else recolor(T, g, hex); normMol(T, g, size * (o.pk || 1), !!o.mem); const old = m.geometry; m.geometry = g; old.dispose(); }).catch(() => {});
    return m;
  }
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
  // тръба с променлив радиус (без нова геометрия в кадъра)
  function dynTube(T, pts, segs, rs) {
    const cur = new T.CatmullRomCurve3(pts.map(p => V3(T, p)), false, "centripetal"), geo = new T.TubeGeometry(cur, segs, 1, rs, false), pa = geo.attributes.position, B = new Float32Array(pa.array), C = new Float32Array(pa.count * 3), v = new T.Vector3();
    for (let i = 0; i <= segs; i++) { cur.getPointAt(i / segs, v); for (let j = 0; j <= rs; j++) { const k = 3 * (i * (rs + 1) + j); C[k] = v.x; C[k + 1] = v.y; C[k + 2] = v.z; } }
    return { geo, B, C, r: -1, set(r) { if (Math.abs(r - this.r) < 1e-5) return; this.r = r; const a = pa.array; for (let k = 0; k < a.length; k++) a[k] = C[k] + (B[k] - C[k]) * r; pa.needsUpdate = true; } };
  }
  function lvl(ctx, G, key, unit) { const T = ctx.T, g = new T.Group(); g.name = "lv_" + key; G.scene.add(g); const S = new T.Group(); S.scale.setScalar(unit); g.add(S); ctx.LV[key] = { g, S, base: 1 }; return S; }
  function scaleBar(T, len, label, size) {
    try { if (window.S1K && S1K.scale) return S1K.scale(T, len, label, { size: size || 0.4, th: len * 0.012 }); } catch (e) { /* без линийка */ }
    return null;
  }
  const slot = (T, p, n) => ({ p: V3(T, p), n: V3(T, n).normalize() });

  // =====================================================================================
  // ШИЯ: два дяла + провлак пред трахеята, ларинкс, трахея (1 единица = 1 cm; оста на трахеята при x = 0, z = −1,2)
  // =====================================================================================
  const YI = 0.640, ZT = -1.2;
  function glandGeo(T) {
    const lo = LOW(), parts = [];
    [-1, 1].forEach(s => {
      const g = new T.SphereGeometry(1, lo ? 36 : 60, lo ? 26 : 42), p = g.attributes.position;
      for (let i = 0; i < p.count; i++) {
        const x = p.getX(i), y = p.getY(i), z = p.getZ(i), n = 1 + 0.045 * Math.sin(x * 5.1 + y * 3.3 + s) * Math.cos(z * 4.7 - y * 2.9) + 0.025 * Math.sin(y * 9.3 + x * 6.1) + 0.016 * Math.sin(x * 11.3 + y * 8.7 + s * 2) * Math.cos(z * 10.1 - y * 9.4) + 0.01 * Math.sin(y * 17.1 - z * 13.3);
        const w = 1 - 0.42 * Math.max(0, y) * Math.max(0, y) - 0.1 * Math.max(0, -y);
        let X = x * 1.02 * w * n, Y = y * 2.45 * n + 0.2, Z = z * 0.95 * w * n;
        X = s * 1.8 + X + s * 0.12 * (Y - 0.2); Z = -0.62 + Z - 0.12 * (Y - 0.2);
        const dx = X, dz = Z - ZT, d = Math.hypot(dx, dz), Rm = 1.42; if (d < Rm) { const f = Rm / Math.max(d, 1e-3); X = dx * f; Z = ZT + dz * f; }
        p.setXYZ(i, X, Y, Z);
      }
      g.computeVertexNormals(); parts.push(g);
    });
    const ist = new T.SphereGeometry(1, lo ? 30 : 48, lo ? 12 : 18), q = ist.attributes.position;
    for (let i = 0; i < q.count; i++) { const x = q.getX(i) * 1.8, y = q.getY(i) * 0.62 * (1 + 0.35 * Math.pow(Math.abs(q.getX(i)), 3)), z = q.getZ(i) * 0.22, a = x / 1.38, r = 1.36 + z; q.setXYZ(i, r * Math.sin(a), y - 0.55, ZT + r * Math.cos(a)); }
    ist.computeVertexNormals(); parts.push(ist);
    return merge(T, parts);
  }
  function larynx(T) {
    const cr = new T.LatheGeometry([[1.06, 1.35], [1.3, 1.35], [1.36, 1.72], [1.32, 2.08], [1.08, 2.1]].map(a => new T.Vector2(a[0], a[1])), 28);
    cr.translate(0, 0, ZT); cr.computeVertexNormals();
    const th = new T.LatheGeometry([[1.5, 2.2], [1.58, 2.9], [1.68, 3.7], [1.76, 4.5]].map(a => new T.Vector2(a[0], a[1])), 30, -1.7, 3.4), p = th.attributes.position;
    for (let i = 0; i < p.count; i++) { const x0 = p.getX(i), z0 = p.getZ(i), rr = Math.hypot(x0, z0) / 1.62, a = Math.atan2(x0, z0), tt = Math.abs(a) / 1.7; let y = p.getY(i);
      const x = Math.sign(a) * tt * 2.05 * rr, z = (1.75 - tt * 2.35 + 0.14 * Math.sin(tt * Math.PI)) * rr; y -= 0.6 * Math.exp(-x * x / 0.1) * sstep(3.5, 4.5, y); p.setXYZ(i, x, y, z + ZT); }
    th.computeVertexNormals(); const thi = th.clone(); thi.translate(0, 0, -ZT); thi.scale(0.93, 1, 0.93); thi.translate(0, 0, ZT); thi.computeVertexNormals(); return [cr, th, thi];
  }
  function airwayCm(T, g) {
    const P = g.attributes.position; let zs = 0, c = 0;
    for (let i = 0; i < P.count; i++) if (P.getY(i) > 0.62) { zs += P.getZ(i); c++; }
    const zt = c ? zs / c : 0; for (let i = 0; i < P.count; i++) P.setXYZ(i, P.getX(i) * 100, (P.getY(i) - YI) * 100, (P.getZ(i) - zt) * 100 + ZT);
    g.computeVertexNormals(); return g;
  }
  function glandMat(T, real) {
    if (real && window.ORG && ORG.material) { try { return ORG.material({ color: lin(T, 0x8c2f3f) }, { roughness: 0.72, clearcoat: 0.45, variation: 0.24, scale: 2.6, tint: [0.92, 0.72, 0.72], dark: 0.4, env: 0.5 }); } catch (e) { /* обикновен */ } }
    return physMat(T, 0x8a2a3c, { roughness: 0.7, clearcoat: 0.4, clearcoatRoughness: 0.3 }, real);
  }
  function buildNeck(ctx, T, par) {
    const g = new T.Group(); par.add(g); const gl = new T.Group(); g.add(gl);
    const m = glandMat(T, ctx.real), me = new T.Mesh(glandGeo(T), m); gl.add(me);
    const cm = physMat(T, 0x8f959d, { roughness: 0.58, clearcoat: 0.18 }, ctx.real); larynx(T).forEach(gg => g.add(new T.Mesh(gg, cm)));
    const out = { g, gl, me, m, base: m.color.clone(), pale: lin(T, COL.pale) };
    ld(ctx, T, "m/bp_airway.txt").then(a => { if (a && !ctx.dead) g.add(new T.Mesh(airwayCm(T, a), cm)); })
      .catch(() => { if (ctx.dead) return; const c = new T.CylinderGeometry(1.05, 1.05, 10, 24, 1, true); c.translate(0, -3.6, ZT); g.add(new T.Mesh(c, cm)); });
    return out;
  }
  function updNeck(N, S) {
    N.gl.scale.setScalar(Math.cbrt(Math.max(0, S.V) / 15));
    N.m.color.copy(N.base).lerp(N.pale, clamp(S.dest / 100, 0, 1) * 0.75);
  }

  // =====================================================================================
  // Общ план. Порталните съдове и жлезата се използват и в близките планове.
  function pathway(T, group, pts, col, stop) {
    const tube = dynTube(T, pts, 40, 8);
    const wall = new T.Mesh(tube.geo, new T.MeshBasicMaterial({
      color: lin(T, col), transparent: true, opacity: 0.34, depthWrite: false
    }));
    const tip = new T.Mesh(stop ? new T.BoxGeometry(0.42, 0.075, 0.11) : new T.ConeGeometry(0.16, 0.32, 16),
      new T.MeshBasicMaterial({ color: lin(T, col), toneMapped: false }));
    const last = pts.length - 1;
    tip.position.copy(V3(T, pts[last]));
    tip.quaternion.setFromUnitVectors(new T.Vector3(0, 1, 0), tip.position.clone().sub(V3(T, pts[last - 1])).normalize());
    group.add(wall, tip);
    return { path: mkPath(T, pts, 48), set(r) {
      wall.visible = tip.visible = r > 0;
      tube.set(r);
      tip.scale.setScalar(clamp(0.52 + r * 4, 0.6, 1.7));
    } };
  }
  function hormone(ctx, group, key, paths, n, size, seed) {
    const T = ctx.T, count = ctx.low ? Math.ceil(0.7 * n) : n;
    const p = pool(T, group, molGeo(T, key), pmat(T, COL[key], { emissiveIntensity: 0.28 }), count);
    const s = stream(p, paths, count, { size, seed, jit: 0.055, fade: 0.08 });
    // Разпределяме молекулите по цялата дъга и при малък брой.
    for (let i = 0; i < count; i++) { s.ph[i] = (i * 0.618 + 0.13 * seed) % 1; s.sp[i] = 1; }
    return s;
  }
  function flow(s, amount, speed, dt, t) {
    runS(s, amount, speed, dt, t);
    endP(s.P);
  }
  function buildAxis(ctx, T, G) {
    const g = lvl(ctx, G, "axis", 1), a = ctx.axis = {};
    a.gland = ctx.tN.gl.clone(false);
    a.gland.add(ctx.tN.me.clone());
    g.add(a.gland);
    a.gland.position.set(1.64, -1.04, 0);
    a.gland.rotation.y = -0.23;
    a.stim = pathway(T, g, [[-1.16,-0.33,0.1],[-1.03,-1.16,0.15],[-0.6,-1.61,0.22],[0.09,-1.61,0.23],[0.52,-1.41,0.21]], COL.tsh);
    a.fb = pathway(T, g, [[2.45,-0.45,0.08],[2.65,0.88,0.15],[1.72,1.97,0.21],[0.38,2.12,0.21],[-0.92,2.12,0.2]], COL.t4, true);
    a.pit = pathway(T, g, [[2.45,-0.45,0.08],[2.65,0.88,0.15],[1.5,0.98,0.36],[0.26,0.53,0.45],[-1.08,0.22,0.49]], COL.t4, true);
    const back = [a.fb.path, a.pit.path];
    a.tsh = hormone(ctx, g, "tsh", [a.stim.path], 28, 0.135, 2);
    a.t4 = hormone(ctx, g, "t4", back, 60, 0.14, 5);
    a.t3 = hormone(ctx, g, "t3", back, 32, 0.14, 1);
    a.trhPos = new T.Vector3(-2.56, 1.2, 0.3);
    a.tshPos = new T.Vector3(-1.08, -2.22, 0.28);
    a.fbPos = new T.Vector3(1.22, 1.48, 0.28);
    a.vPos = new T.Vector3(1.72, -2.56, 0.2);
  }
  function updAxis(ctx, S, dt, t) {
    const a = ctx.axis, b = lg3(S.TSH);
    updPortal(ctx, S, dt, t);
    updNeck(ctx.tN, S);
    a.gland.scale.setScalar(ctx.tN.gl.scale.x * 0.43);
    a.stim.set(clamp(0.1 * b, 0, 0.28));
    a.fb.set(clamp(0.1 * S.F, 0, 0.32));
    a.pit.set(clamp(0.085 * S.F, 0, 0.27));
    flow(a.tsh, 7 * b, 0.28, dt, t);
    flow(a.t4, 15 * S.fT4 / 16, 0.18, dt, t);
    flow(a.t3, 8 * S.fT3 / 5, 0.18, dt, t);
  }

  // Секреция и заместване: два отделни източника на T₄.
  function buildEffect(ctx, T, G) {
    const g = lvl(ctx, G, "effect", 1), a = ctx.effect = { phase: 0 };
    a.gland = ctx.axis.gland.clone();
    a.gland.position.set(-1.97, 0.46, 0);
    a.gland.rotation.y = 0.24;
    a.pill = new T.Mesh(new T.CylinderGeometry(0.32, 0.32, 0.16, 32), physMat(T, COL.pill, {}, ctx.real));
    a.pill.rotation.set(0.68, 0, -0.4);
    a.pill.position.set(-2.02, -1.63, 0);
    g.add(a.gland, a.pill);
    a.sec = pathway(T, g, [[-1.32,0.31,0.18],[-0.7,0.42,0.44],[0,0.37,0.51],[0.48,0.21,0.48]], COL.t4);
    a.abs = pathway(T, g, [[-1.72,-1.59,0],[-0.87,-1.38,0.3],[-0.14,-0.86,0.36],[0.46,-0.43,0.46]], COL.t4);
    a.out = hormone(ctx, g, "t4", [a.sec.path], 24, 0.14, 4);
    a.dose = hormone(ctx, g, "t4", [a.abs.path], 24, 0.14, 9);
    a.waves = [];
    const pts = [];
    for (let i = 0; i <= 32; i++) pts.push([0.055 * Math.sin(i * Math.PI / 8), i / 32, 0]);
    const wave = tube(T, pts, 0.029, 32, 6), mat = pmat(T, COL.heat, { emissiveIntensity: 0.4 });
    for (let i = 0; i < 7; i++) {
      const m = new T.Mesh(wave, mat);
      m.position.set(1.5 + (i - 3) * 0.32, 0.87, 0.95);
      g.add(m); a.waves.push(m);
    }
    a.heart = new T.Group(); a.heart.position.set(1.63, -0.35, 0); g.add(a.heart);
    makeRealHeart(G).then(h => {
      if (ctx.dead) return;
      a.heart.add(h.root);
      if (!ctx.real && G.scene.environment) { G.scene.environment.dispose(); G.scene.environment = null; }
    }).catch(e => { if (!ctx.dead && !G.dead) console.warn("hpaxis-3d: heart", e); });
    a.credit = G.cv.parentElement.querySelector(".credit3d");
    a.hrPos = new T.Vector3(1.65, -2.13, 0.8);
    a.heatPos = new T.Vector3(1.56, 2.34, 0.55);
    a.secPos = new T.Vector3(-1.78, 2.12, 0.3);
    a.absPos = new T.Vector3(-1.78, -2.27, 0.2);
  }
  function updEffect(ctx, S, dt, t) {
    const a = ctx.effect, sec = S.sec4 / 85, abs = S.abs4 / 85;
    updNeck(ctx.tN, S);
    a.gland.scale.setScalar(ctx.tN.gl.scale.x * 0.39);
    a.pill.visible = S.levo > 0;
    a.sec.set(Math.min(0.24, 0.1 * sec));
    a.abs.set(Math.min(0.24, 0.1 * abs));
    flow(a.out, 6 * sec, 0.34, dt, t);
    flow(a.dose, 7 * abs, 0.26, dt, t);
    a.phase = (a.phase + dt * S.HR / 60) % 1;
    const beat = Math.exp(-Math.pow((a.phase - 0.2) * 9, 2));
    a.heart.scale.set(0.53 - 0.045 * beat, 0.53 - 0.025 * beat, 0.53 - 0.04 * beat);
    for (let j = 0; j < a.waves.length; j++) {
      const wave = a.waves[j];
      wave.visible = Math.abs(j - 3) <= Math.floor(S.BMR / 50);
      wave.scale.y = S.BMR * (0.006 + 0.0007 * Math.sin(t * 4 + j));
      wave.position.y = 0.88 + 0.08 * Math.sin(t * 3 + j);
    }
  }

  // НИВО ПОРТАЛНА СИСТЕМА (1 единица = 1 mm): хипоталамус, срединно възвишение, стъбло, преден и заден дял
  // =====================================================================================
  function buildPortal(ctx, T, G) {
    const S = lvl(ctx, G, "portal", 0.22), real = ctx.real, k = ctx.low ? 0.6 : 1;
    const add = (g, m, ro) => { const me = new T.Mesh(g, m); me.renderOrder = ro || 0; S.add(me); return me; };
    add(lumpy(T, 1, 0, 7.4, -0.4, 3, 6.4, 3.3, 4.6, 0.06, 30), shellMat(T, COL.brain, 0.2, {}, real), 4);
    add(lumpy(T, 1, 0, 3.4, 0.5, 4, 2.1, 1.3, 1.7, 0.06), shellMat(T, COL.brain, 0.3, {}, real), 4);
    add(tube(T, [[0, 3.0, 0.3], [0, 0.6, 0.1], [0, -1.9, -0.4], [0, -3.6, -1.4]], 1.0, 30, 16), shellMat(T, COL.post, 0.32, {}, real), 4);
    add(lumpy(T, 1, 0, -6.0, -2.3, 7, 3.1, 2.7, 2.1, 0.05, 28), physMat(T, COL.post, { roughness: 0.55, transparent: true, opacity: 0.88 }, real), 2);
    add(lumpy(T, 1, 0, -6.6, 1.5, 8, 5.4, 3.3, 3.0, 0.05, 32), shellMat(T, COL.ant, 0.5, { roughness: 0.5 }, real), 3);
    // TRH неврони (PVN) и аксони към срединното възвишение
    const nm = physMat(T, 0xb07f86, { roughness: 0.45, emissive: lin(T, COL.trh), emissiveIntensity: 0.3 }, real), axG = [], soma = [];
    const SOM = [[-1.6, 8.6, 0.4], [1.7, 8.4, 0.2], [-3.0, 7.9, -0.6], [3.1, 8.0, -0.5], [0.2, 9.2, -0.9]], XT = [-0.9, 0.9, -1.5, 1.5, 0.1];
    SOM.forEach((s, j) => { soma.push(lumpy(T, 0.42, s[0], s[1], s[2], j + 2, 1, 1.2, 1, 0.12, 12)); axG.push(tube(T, [s, [s[0] * 0.6, 6.0, 0.5], [XT[j], 3.9, 1.0]], 0.07, 20, 5)); });
    ctx.pN = add(merge(T, soma.concat(axG)), nm, 1);
    // съдове: горна хипофизна артерия → първичен плексус (бримки) → портални вени по стъблото → вторичен плексус → вена
    const vg = [], R = RNG(21), pv = [], plex = [];
    vg.push(tube(T, [[-8.0, 1.4, 0.4], [-6.2, 2.4, 1.2], [-4.2, 3.2, 1.6], [-2.2, 2.7, 1.4]], 0.18, 24, 8), tube(T, [[8.0, 1.8, 0.2], [6.0, 2.9, 1.0], [4.2, 3.3, 1.5], [2.2, 2.7, 1.4]], 0.18, 24, 8));
    XT.forEach((x, j) => vg.push(tube(T, [[x - 0.3, 2.6, 1.5], [x - 0.2, 3.7, 1.25], [x + 0.25, 4.0, 1.1], [x + 0.4, 2.6, 1.55]], 0.12, 16, 6)));
    [-0.7, 0.05, 0.75].forEach((x, j) => {
      const P0 = [[x * 1.4, 2.5, 1.55], [x, 0.4, 1.25], [x * 0.9, -2.0, 0.9], [x * 2.2, -4.3, 2.2]]; vg.push(tube(T, P0, 0.24, 30, 8)); pv.push(P0);
      for (let c = 0; c < 3; c++) { const p = [P0[3]]; let q = P0[3].slice(); for (let s = 0; s < 4; s++) { q = [clamp(q[0] + (R() - 0.5) * 3.2 + (c - 1) * 0.8, -4.4, 4.4), clamp(q[1] - 0.6 - R() * 0.9, -9.2, -4.2), clamp(q[2] + (R() - 0.5) * 1.6, -0.2, 3.6)]; p.push(q); }
        vg.push(tube(T, p, 0.1, 24, 5)); plex.push(p); }
    });
    const vout = [[3.6, -7.6, 1.8], [5.4, -8.4, 1.2], [6.8, -9.8, 0.4]]; vg.push(tube(T, [[1.5, -7.2, 1.8]].concat(vout), 0.22, 24, 8));
    add(merge(T, vg), physMat(T, COL.port, { roughness: 0.42, clearcoat: 0.5, emissive: lin(T, COL.port), emissiveIntensity: 0.12 }, real), 1);
    // TRH: сома → аксон → бримка → портална вена → плексус
    const paths = [];
    plex.forEach((pl, c) => { const j = (c / 3) | 0, s = [0, 1, 4][j], x = XT[s], P0 = pv[j];
      paths.push(mkPath(T, [SOM[s], [SOM[s][0] * 0.6, 6.0, 0.5], [x, 3.9, 1.0], [x + 0.25, 3.95, 1.1], [x + 0.4, 2.8, 1.5]].concat(P0.slice(0, 3), pl), 120)); });
    ctx.ppT = pool(T, S, molGeo(T, "trh"), pmat(T, COL.trh, { emissiveIntensity: 0.3 }), 90, 5);
    ctx.ppS = pool(T, S, molGeo(T, "tsh"), pmat(T, COL.tsh, { emissiveIntensity: 0.25 }), 40, 5);
    ctx.psT = stream(ctx.ppT, paths, Math.round(90 * k), { size: 0.3, jit: 0.05, seed: 7, fade: 0.04 });
    ctx.psS = stream(ctx.ppS, [mkPath(T, [[-1.2, -6.6, 2.0], [0.4, -7.0, 2.0], [1.5, -7.2, 1.8]].concat(vout), 40), mkPath(T, [[1.4, -5.5, 2.6], [1.6, -6.8, 2.0]].concat(vout), 40)], Math.round(36 * k), { size: 0.32, jit: 0.1, seed: 8 });
    const sc = ctx.portalScale = scaleBar(T, 5, "5 mm", 0.7); if (sc) { sc.position.set(-8.5, -11.2, 1); S.add(sc); }
    ctx.pA = { hyp: new T.Vector3(-4.2, 10.4, 0.5), me: new T.Vector3(-2.6, 3.1, 1.6), pv: new T.Vector3(3.2, -0.6, 1.6), ant: new T.Vector3(3.6, -4.4, 3.2) };
  }
  function updPortal(ctx, S, dt, t) {
    const a = clamp(S.TRH / 100, 0, 4), b = clamp(lg3(S.TSH), 0, 4.5);
    ctx.pN.material.emissiveIntensity = 0.1 + 0.3 * a * (0.85 + 0.15 * Math.sin(t * 2.5));
    runS(ctx.psT, 26 * a, 0.13 * Math.sqrt(a + 0.05), dt, t); runS(ctx.psS, 12 * b, 0.12, dt, t);
    endP(ctx.ppT); endP(ctx.ppS);
  }

  // =====================================================================================
  // НИВО ТИРЕОТРОФ (1 единица = 1 µm): клетка ≈12 µm, ядро, TRH рецептори, TSH гранули, капиляр на вторичния плексус
  // =====================================================================================
  const CC = [0, 0.6, 0], CR = 6, NUC = [-1.4, 1.4, -0.4], DIO = [[1.7, -0.9, 1.4], [2.7, 0.9, 0.9], [-3.4, -2.2, 1.3]];
  function buildPit(ctx, T, G) {
    const S = lvl(ctx, G, "pit", 0.3), real = ctx.real, k = ctx.low ? 0.6 : 1;
    const cell = new T.Mesh(lumpy(T, CR, CC[0], CC[1], CC[2], 9, 1.08, 0.95, 0.9, 0.035, 40), shellMat(T, COL.cell, 0.16, {}, real)); cell.renderOrder = 4; S.add(cell);
    const nb = new T.Mesh(lumpy(T, 5.2, -11.2, -1.5, -5, 4, 1, 0.9, 0.9, 0.04, 28), shellMat(T, COL.cell, 0.12, {}, real)); nb.renderOrder = 4; S.add(nb);
    ctx.nucM = physMat(T, COL.nuc, { roughness: 0.5, transparent: true, opacity: 0.9, emissive: lin(T, COL.t3), emissiveIntensity: 0.2 }, real);
    S.add(new T.Mesh(lumpy(T, 2.5, NUC[0], NUC[1], NUC[2], 4, 1, 0.92, 0.95, 0.05, 30), ctx.nucM));
    ctx.nucG = new T.Mesh(new T.SphereGeometry(3.3, 24, 16), glowMat(T, COL.t3, 0.1)); ctx.nucG.position.set(NUC[0], NUC[1], NUC[2]); ctx.nucG.renderOrder = 6; S.add(ctx.nucG);
    // ER с дейодиназа тип 2
    const er = merge(T, [tube(T, [[-4.5, -2.6, 1.0], [-3.4, -2.2, 1.3], [-1.5, -2.8, 1.2], [0.6, -1.6, 1.4], [1.7, -0.9, 1.4], [2.7, 0.9, 0.9], [2.4, 2.8, 0.4]], 0.16, 60, 6)]);
    const erM = new T.Mesh(er, physMat(T, COL.cell, { roughness: 0.5, transparent: true, opacity: 0.7 }, real)); erM.renderOrder = 1; S.add(erM);
    protInst(ctx, T, S, DIO.map(p => slot(T, p, [0, 1, 0])), COL.dio, 0.75, null, { seed: 5, sx: 1, sy: 0.9, sz: 1, em: 0.15 });
    // TRH рецептори по долната (към капиляра) мембрана
    const rs = [], R = RNG(31); let tries = 0;
    while (rs.length < 9 && tries++ < 400) { const th = R() * Math.PI * 2, y = -0.95 + R() * 0.8, r = Math.sqrt(1 - y * y), d = new T.Vector3(r * Math.cos(th), y, r * Math.sin(th)); if (d.z < -0.2 || Math.abs(d.x) > 0.8) continue;
      rs.push(slot(T, [CC[0] + d.x * CR * 1.08, CC[1] + d.y * CR * 0.95, CC[2] + d.z * CR * 0.9], [d.x, d.y, d.z])); }
    ctx.rSl = rs; protInst(ctx, T, S, rs, COL.trhR, 0.9, "m/mol/gpcr_r.txt", { mem: true, seed: 8, em: 0.1 });
    // капиляр (вторичен плексус): фенестриран ендотел, еритроцити
    S.add(Object.assign(new T.Mesh(tube(T, [[-12, -9.6, 0], [0, -9.4, 0], [12, -9.6, 0]], 2.9, 40, 28), shellMat(T, COL.port, 0.1, { envMapIntensity: 0.4 }, real)), { renderOrder: 5 }));
    ctx.tp = { rbc: pool(T, S, molGeo(T, "rbc"), physMat(T, 0x6e1216, { roughness: 0.62, clearcoat: 0.2, envMapIntensity: 0.4 }, real), 24, 1),
      trh: pool(T, S, molGeo(T, "trh"), pmat(T, COL.trh, { emissiveIntensity: 0.3 }), 40, 1), gr: pool(T, S, new T.SphereGeometry(1, 14, 10), pmat(T, COL.tsh, { roughness: 0.38, emissiveIntensity: 0.2 }), 90, 1),
      t4: pool(T, S, molGeo(T, "t4"), pmat(T, COL.t4, { emissiveIntensity: 0.2 }), 30, 1), t3: pool(T, S, molGeo(T, "t3"), pmat(T, COL.t3, { emissiveIntensity: 0.25 }), 30, 1) };
    const rb = []; for (let j = 0; j < 3; j++) rb.push(mkPath(T, [[-12, -9.5 + (j - 1) * 0.9, (j - 1) * 0.7], [12, -9.5 + (j - 1) * 0.7, (1 - j) * 0.5]]));
    ctx.tsR = stream(ctx.tp.rbc, rb, 12, { size: 2.1, fade: 0.05, spin: 0.15, seed: 2 });
    ctx.tsT = stream(ctx.tp.trh, rs.map((s, j) => mkPath(T, [[-6 + j * 1.4, -9.5, 0.5], [s.p.x + s.n.x * 2.2, s.p.y + s.n.y * 2.2, s.p.z + s.n.z * 2.2], [s.p.x + s.n.x * 0.5, s.p.y + s.n.y * 0.5, s.p.z + s.n.z * 0.5]], 24)), Math.round(40 * k), { size: 0.32, jit: 0.15, seed: 4, fade: 0.08 });
    const ex = j => mkPath(T, [[0.4 + j * 0.5, -1.6 + j * 0.3, 0.6], [1.2 + j * 0.7, -4.0, 0.9], [1.6 + j * 0.8, -5.4, 0.9], [2.4 + j, -7.2, 0.8], [4 + j, -8.8, 0.6], [12, -9.4, 0.4]], 40);
    ctx.tsG = stream(ctx.tp.gr, [ex(0), ex(1), ex(2)], Math.round(50 * k), { size: 0.22, jit: 0.25, seed: 6, fade: 0.05, spin: 0 });
    ctx.tsF = stream(ctx.tp.t4, [mkPath(T, [[-7, -9.0, 1.0], [-4.2, -6.2, 1.4], [-3.4, -2.2, 1.3]], 24), mkPath(T, [[-3, -8.8, 1.0], [0.5, -5.6, 1.6], [1.7, -0.9, 1.4]], 24), mkPath(T, [[-1, -8.8, 0.8], [2.6, -5.0, 1.2], [2.7, 0.9, 0.9]], 24)], Math.round(26 * k), { size: 0.36, jit: 0.15, seed: 7 });
    ctx.tsN = stream(ctx.tp.t3, DIO.map(d => mkPath(T, [d, [(d[0] + NUC[0]) / 2, (d[1] + NUC[1]) / 2 + 0.6, 1.6], [NUC[0], NUC[1], NUC[2] + 0.6]], 24)), Math.round(24 * k), { size: 0.34, jit: 0.1, seed: 8 });
    // запас гранули под мембраната (брой ∝ log TSH)
    const gs = [], R2 = RNG(41); for (let j = 0; j < 40; j++) { const th = -Math.PI / 2 + (R2() - 0.5) * 2.2, r = CR * (0.72 + 0.2 * R2()); gs.push(new T.Vector3(CC[0] + r * Math.cos(th) * 1.05 + 1.0, CC[1] + r * Math.sin(th) * 0.9, (R2() - 0.3) * 3.2)); }
    ctx.grS = gs;
    const sc = scaleBar(T, 5, "5 µm", 0.7); if (sc) { sc.position.set(-11, -13.4, 2); S.add(sc); }
    ctx.tA = { cell: new T.Vector3(-4.8, 5.6, 1.5), gr: new T.Vector3(4.6, -3.2, 1.8), nuc: new T.Vector3(-1.4, 4.4, 0.5), cap: new T.Vector3(-6.9, -8, 1.5) };
  }
  function updPit(ctx, S, dt, t) {
    const a = clamp(S.TRH / 100, 0, 4), b = clamp(lg3(S.TSH), 0, 4.5), P = ctx.tp, F = clamp(S.F, 0, 5);
    ctx.nucM.emissiveIntensity = 0.08 + 0.22 * F; ctx.nucG.material.opacity = 0.03 + 0.05 * F;
    runS(ctx.tsR, 9, 0.05, dt, t); runS(ctx.tsT, 9 * a, 0.12, dt, t); runS(ctx.tsG, 12 * b, 0.045 + 0.08 * b, dt, t);
    runS(ctx.tsF, 8 * clamp(S.fT4 / 16, 0, 4), 0.1, dt, t); runS(ctx.tsN, 7 * clamp(S.fT3 / 5, 0, 4) * (0.5 + 0.5 * Math.min(1, S.fT4 / 16)), 0.1, dt, t);
    const ng = Math.round(clamp(10 * b, 0, 40)); for (let j = 0; j < ng; j++) put(P.gr, ctx.grS[j], 0.2, null);
    for (const key in P) endP(P[key]);
  }

  // =====================================================================================
  // НИВО ЩИТОВИДНА ЖЛЕЗА (1 единица = 1 cm): дялове, провлак, ларинкс, трахея, сънни артерии, вътрешни югуларни вени
  // =====================================================================================
  function buildThy(ctx, T, G) {
    const S = lvl(ctx, G, "thy", 0.42), real = ctx.real, k = ctx.low ? 0.6 : 1, N = ctx.tN = buildNeck(ctx, T, S);
    const SA = s => [[s * 2.75, 3.5, -1.5], [s * 2.35, 3.75, -0.6], [s * 1.95, 3.0, -0.3], [s * 1.75, 2.3, -0.65]], IA = s => [[s * 2.7, -4.6, -1.9], [s * 2.6, -2.5, -1.7], [s * 1.9, -1.7, -1.3]];
    const MV = s => [[s * 2.55, 0.2, -0.8], [s * 3.1, 0.1, -1.0], [s * 3.65, -0.2, -1.25]], IV = s => [[s * 0.5, -1.15, 0.1], [s * 0.6, -3.0, 0.15], [s * 0.7, -6, 0.1]];
    const vg = [];
    [-1, 1].forEach(s => { vg.push(tube(T, [[s * 2.55, -6.5, -1.9], [s * 2.75, -2, -1.65], [s * 2.75, 1.5, -1.55], [s * 2.95, 4.6, -1.8]], 0.33, 40, 14), tube(T, [[s * 3.5, -6.5, -1.5], [s * 3.7, -2, -1.3], [s * 3.65, 1.5, -1.25], [s * 3.45, 4.6, -1.5]], 0.46, 40, 14),
      tube(T, SA(s), 0.12, 20, 8), tube(T, IA(s), 0.12, 20, 8), tube(T, MV(s), 0.14, 12, 8), tube(T, IV(s), 0.12, 20, 8)); });
    const vm = new T.Mesh(merge(T, vg), physMat(T, 0x5e1820, { transparent: true, opacity: 0.55, depthWrite: false, roughness: 0.52, clearcoat: 0.3, clearcoatRoughness: 0.35, envMapIntensity: 0.5 }, real)); S.add(vm);
    const up = s => [[s * 2.75, -6.5, -1.7], [s * 2.75, 0, -1.6]].concat(SA(s), [[s * 1.9, 1.2, -1.1]]);
    ctx.yp = { tsh: pool(T, S, molGeo(T, "tsh"), pmat(T, COL.tsh, { emissiveIntensity: 0.25 }), 60, 1), t4: pool(T, S, molGeo(T, "t4"), pmat(T, COL.t4, { emissiveIntensity: 0.2 }), 60, 1), t3: pool(T, S, molGeo(T, "t3"), pmat(T, COL.t4, { emissiveIntensity: 0.2 }), 10, 1) };
    ctx.ysT = stream(ctx.yp.tsh, [mkPath(T, up(-1), 60), mkPath(T, up(1), 60), mkPath(T, [[-2.7, -6.5, -1.9]].concat(IA(-1), [[-1.9, -0.8, -1.1]]), 40), mkPath(T, [[2.7, -6.5, -1.9]].concat(IA(1), [[1.9, -0.8, -1.1]]), 40)], Math.round(56 * k), { size: 0.17, jit: 0.05, seed: 3 });
    const dn = s => mkPath(T, [[s * 1.9, 0.3, -1.0]].concat(MV(s), [[s * 3.65, -3, -1.3], [s * 3.65, -6.5, -1.3]]), 50);
    const out = [dn(-1), dn(1), mkPath(T, [[-0.2, -0.6, -0.2]].concat(IV(-1)), 30), mkPath(T, [[0.2, -0.6, -0.2]].concat(IV(1)), 30)];
    ctx.ysO = stream(ctx.yp.t4, out, Math.round(56 * k), { size: 0.17, jit: 0.04, seed: 4 }); ctx.ysO3 = stream(ctx.yp.t3, out, 10, { size: 0.16, jit: 0.04, seed: 5 });
    // точки по предната повърхност на жлезата (IgG, лимфоцити) — в групата на жлезата, растат с нея
    const gp = N.me.geometry.attributes.position, gn = N.me.geometry.attributes.normal, R = RNG(51), ab = [], ly = [];
    for (let tries = 0; tries < 4000 && (ab.length < 28 || ly.length < 44); tries++) { const i = Math.floor(R() * gp.count); if (gn.getZ(i) < 0.15) continue; const p = [gp.getX(i), gp.getY(i), gp.getZ(i)], nn = [gn.getX(i), gn.getY(i), gn.getZ(i)];
      if (ab.length < 28 && R() < 0.5) ab.push(slot(T, [p[0] + nn[0] * 0.05, p[1] + nn[1] * 0.05, p[2] + nn[2] * 0.05], nn)); else if (ly.length < 44) ly.push(slot(T, [p[0] - nn[0] * 0.02, p[1] - nn[1] * 0.02, p[2] - nn[2] * 0.02], nn)); }
    ctx.yAb = protInst(ctx, T, N.gl, ab, COL.ab, 0.3, "m/mol/igg.txt", { seed: 9, sx: 1.2, sy: 0.9, sz: 0.5, em: 0.15 });
    const lm = new T.InstancedMesh(lumpy(T, 0.12, 0, 0, 0, 11, 1, 1, 1, 0.12, 12), physMat(T, COL.lym, { roughness: 0.5 }, real), ly.length); lm.frustumCulled = false;
    ly.forEach((s, j) => { _v.s.setScalar(0.8 + 0.5 * ((j * 37) % 10) / 10); _m[0].compose(s.p, _q[5].identity(), _v.s); lm.setMatrixAt(j, _m[0]); }); lm.instanceMatrix.needsUpdate = true; N.gl.add(lm); ctx.yLy = lm;
    ctx.yAbN = ab.length; ctx.yLyN = ly.length;
    const sc = scaleBar(T, 2, "2 cm", 0.45); if (sc) { sc.position.set(-4.6, -6.6, 1); S.add(sc); }
    ctx.yA = { rl: new T.Vector3(-3.5, 2.6, 0.2), ist: new T.Vector3(0, -2.55, 0.7), tr: new T.Vector3(2.8, -4.6, -0.3), ab: new T.Vector3(2.9, 1.2, 0.5) };
  }
  function updThy(ctx, S, dt, t) {
    updNeck(ctx.tN, S);
    const b = clamp(lg3(S.TSH), 0, 4.5), sec = clamp(S.sec4 / 85, 0, 4);
    runS(ctx.ysT, 12 * b, 0.045 + 0.08 * b, dt, t); runS(ctx.ysO, 14 * sec, 0.06, dt, t); runS(ctx.ysO3, Math.max(sec > 0.05 ? 1 : 0, 14 * sec / 13), 0.06, dt, t);
    ctx.yAb.count = Math.round(ctx.yAbN * clamp(S.trab / 100, 0, 1)); ctx.yLy.count = Math.round(ctx.yLyN * clamp(S.dest / 100, 0, 1));
    endP(ctx.yp.tsh); endP(ctx.yp.t4); endP(ctx.yp.t3);
  }

  // =====================================================================================
  // НИВО ФОЛИКУЛ (1 единица = 10 µm): колоид Ø 160 µm, кубичен епител ≈13 µm, капиляри; разрез отпред
  // =====================================================================================
  const RI = 8, HC = 1.3, ZW = 0.5;
  const sy = (x, r) => -Math.sqrt(Math.max(0, r * r - x * x));
  function buildFol(ctx, T, G) {
    const S = lvl(ctx, G, "fol", 0.3), real = ctx.real, Nc = ctx.low ? 560 : 780, back = [], ring = [];
    for (let i = 0; i < Nc; i++) { const y = 1 - 2 * (i + 0.5) / Nc, r = Math.sqrt(1 - y * y), th = i * 2.39996, d = new T.Vector3(r * Math.cos(th), y, r * Math.sin(th)), z = d.z * (RI + HC / 2); if (z < -0.62) back.push(d);  }
    for (let i = 0; i < 44; i++) {
      const a = 2 * Math.PI * i / 44;
      ring.push(new T.Vector3(Math.sin(a), -Math.cos(a), 0));
    }
    const cg = new T.CylinderGeometry(0.82, 0.94, HC, 6, 1); // +y = апикално (към колоида)
    const mkCells = (arr, mat, ro) => { const m = new T.InstancedMesh(cg, mat, arr.length); arr.forEach((d, j) => { _q[0].setFromUnitVectors(_v[0].set(0, 1, 0), _v[1].copy(d).negate()); _q[1].setFromAxisAngle(_v[0], arr === ring ? 0 : j * 1.3); _q[0].multiply(_q[1]); _v[2].copy(d).multiplyScalar(RI + HC / 2); _v.s.setScalar(1); _m[0].compose(_v[2], _q[0], _v.s); m.setMatrixAt(j, _m[0]); }); m.instanceMatrix.needsUpdate = true; m.renderOrder = ro; m.frustumCulled = false; S.add(m); return m; };
    mkCells(back, physMat(T, COL.cell, { roughness: 0.6, clearcoat: 0.2 }, real), 0);
    mkCells(ring, shellMat(T, COL.cell, 0.19, {}, real), 4);
    const nm = new T.InstancedMesh(new T.SphereGeometry(0.3, 12, 9), physMat(T, COL.nuc, { roughness: 0.5 }, real), ring.length);
    ring.forEach((d, j) => { _q[0].setFromUnitVectors(_v[0].set(0, 1, 0), d); _v[2].copy(d).multiplyScalar(RI + 0.82); _v[2].z = -0.3; _v.s.set(1, 0.7, 1); _m[0].compose(_v[2], _q[0], _v.s); nm.setMatrixAt(j, _m[0]); }); nm.instanceMatrix.needsUpdate = true; S.add(nm);
    // колоид: задна полусфера + срез
    const cmat = physMat(T, 0xc27994, { transparent: true, opacity: 0.76, depthWrite: false, roughness: 0.35, emissive: lin(T, COL.tg), emissiveIntensity: 0.07 }, real);
    S.add(Object.assign(new T.Mesh(new T.SphereGeometry(RI - 0.03, 48, 32, Math.PI, Math.PI), cmat), { renderOrder: 2 }));
    S.add(Object.assign(new T.Mesh(new T.CircleGeometry(RI - 0.03, 64), cmat), { renderOrder: 3 }));
    // Капиляр по базалната повърхност, вход вляво и изход вдясно.
    const rc = RI + HC + 0.44, cap = [[[-5.4,-8.2,0],[-2.7,-9.36,0],[0,-rc,0],[2.7,-9.36,0],[5.4,-8.2,0]]];
    // дъги = големи кръгове през задния полюс: p(b) = rc·(cos b·u + sin b·w), u в равнината на среза, w = −z
    for (let j = 0; j < 4; j++) { const ph = 0.45 + j * 0.78, ux = Math.cos(ph), uy = Math.sin(ph), pts = []; for (let s = 0; s <= 12; s++) { const b = 0.08 + s / 12 * (Math.PI - 0.16); pts.push([rc * Math.cos(b) * ux, rc * Math.cos(b) * uy, -rc * Math.sin(b)]); } cap.push(pts); }
    S.add(Object.assign(new T.Mesh(merge(T, cap.map(c => tube(T, c, 0.42, 40, 14))), shellMat(T, COL.port, 0.19, {}, real)), { renderOrder: 3 }));
    ctx.fp = { rbc: pool(T, S, molGeo(T, "rbc"), physMat(T, COL.rbc, { roughness: 0.55 }, real), 40, 1),
      tsh: pool(T, S, molGeo(T, "tsh"), pmat(T, COL.tsh, { emissiveIntensity: 0.25 }), 20, 6), na: pool(T, S, new T.SphereGeometry(1, 10, 8), pmat(T, COL.na, { emissiveIntensity: 0.25 }), 50, 6),
      io: pool(T, S, new T.SphereGeometry(1, 10, 8), pmat(T, COL.iod, { emissiveIntensity: 0.3 }), 40, 6), dr: pool(T, S, new T.SphereGeometry(1, 14, 10), physMat(T, COL.coll, { roughness: 0.3, transparent: true, opacity: 0.8, emissive: lin(T, COL.tg), emissiveIntensity: 0.12 }, real), 12, 6),
      t4: pool(T, S, molGeo(T, "t4"), pmat(T, COL.t4, { emissiveIntensity: 0.22 }), 40, 6), t3: pool(T, S, molGeo(T, "t3"), pmat(T, COL.t3, { emissiveIntensity: 0.25 }), 8, 6) };
    ctx.fsR = stream(ctx.fp.rbc, [mkPath(T, cap[0], 40)], 12, { size: 0.38, fade: 0.04, spin: 0.2, seed: 2 });
    // белтъци на работната клетка (отдолу в среза), увеличени
    const bS = (x, r) => slot(T, [x, sy(x, r), ZW], [x / r, sy(x, r) / r, 0]), aS = (x, r) => slot(T, [x, sy(x, r), ZW], [-x / r, -sy(x, r) / r, 0]);
    const RB = RI + HC, xTS = -1.65, xN = -0.65, xP = -0.95, xT = -0.08;
    const LY = [1.34, -8.61, ZW], ya = sy(xP, RI), yb = sy(xN, RB);
    const rec = [bS(xTS, RB), bS(xTS - 0.45, RB), bS(xTS - 0.9, RB)];
    protInst(ctx, T, S, rec, COL.tsh, 0.32, null, { seed: 4, ro: 5, em: 0.15 });
    const sites = rec.map(r => ({ p: r.p.clone().addScaledVector(r.n, 0.26), n: r.n }));
    ctx.fAb = protInst(ctx, T, S, sites, COL.ab, 0.42, "m/mol/igg.txt", { seed: 9, ro: 5, em: 0.17 });
    protInst(ctx, T, S, [bS(xN, RB)], COL.na, 0.38, null, { seed: 6, ro: 5, em: 0.15 });
    protInst(ctx, T, S, [aS(xP, RI)], COL.iod, 0.38, null, { seed: 7, ro: 5, em: 0.2 });
    protInst(ctx, T, S, [aS(xT, RI)], COL.tpo, 0.43, null, { seed: 8, ro: 5, em: 0.15 });
    const lys = new T.Mesh(lumpy(T, 0.24, ...LY, 3, 1, 0.9, 1, 0.08, 18),
      physMat(T, COL.lyso, { roughness: 0.45, emissive: lin(T, COL.lyso), emissiveIntensity: 0.15 }, real));
    S.add(lys);
    const tg = [], R = RNG(61);
    for (let j = 0; j < 9; j++) {
      const x = xT + (j - 4) * 0.56, y = j === 4 ? -7.56 : sy(x, RI) + 0.72 + R() * 0.75;
      tg.push(slot(T, [x, y, ZW], [R() - 0.5, 1, R() - 0.5]));
    }
    protInst(ctx, T, S, tg, COL.tg, 0.46, "m/mol/tg_x.txt", { seed: 10, sx: 1.3, sy: 0.8, ro: 5 });
    ctx.fsT = stream(ctx.fp.tsh, sites.map(r => mkPath(T, [r.p.clone().add(new T.Vector3(-0.68,-0.26,0.1)), r.p])),
      16, { size: 0.145, jit: 0.06, seed: 3 });
    ctx.fIon = mkPath(T, [[xN-0.28,yb-0.64,0.5],[xN,yb,0.68],[xN-0.06,yb+0.58,0.58],
      [xP,ya,0.71],[xP+0.18,ya+0.28,0.65],[xT,-7.8,0.7],[xT,-7.54,0.7]], 48);
    ctx.fPhase = 0;
    ctx.fsD = stream(ctx.fp.dr, [mkPath(T, [[xT,-7.56,0.65],[0.57,-7.6,0.61],[0.89,-7.94,0.65],LY], 30)],
      9, { size: 0.155, jit: 0.04, seed: 6, fade: 0.22, spin: 0 });
    const outP = [mkPath(T, [LY,[1.53,-9.16,0.55],[1.81,-9.56,0.48],[2.92,-9.29,0.44],[4.8,-8.52,0.37]], 32)];
    ctx.fs4 = stream(ctx.fp.t4, outP, 38, { size: 0.15, jit: 0.075, seed: 7 });
    ctx.fs3 = stream(ctx.fp.t3, outP, 6, { size: 0.14, jit: 0.08, seed: 8 });
    const sc = scaleBar(T, 1, "10 µm", 0.16); if (sc) { sc.position.set(-1.2,-10.55,0.55); S.add(sc); }
    ctx.fA = { nis: new T.Vector3(-0.57,-10.12,0.54), pen: new T.Vector3(-1.64,-7.64,0.65),
      tpo: new T.Vector3(-0.08,-7.06,0.68), lys: new T.Vector3(1.83,-9.98,0.6), ab: new T.Vector3(-2,-8.68,0.72) };
  }
  function updFol(ctx, S, dt, t) {
    // Визуален темп, не измерен поток. Две Na⁺ следват всеки I⁻ само през NIS.
    const P = ctx.fp, sec = clamp(S.sec4 / 85, 0, 4);
    const n = Math.ceil(6 * S.iodf), speed = 0.32 * S.G;
    ctx.ionsPerSecond = n * speed;
    ctx.fPhase = (ctx.fPhase + dt * speed) % 1;
    for (let j = 0; j < n; j++) {
      const u = (ctx.fPhase + j / n) % 1, v = pathAt(ctx.fIon, u, _v[2]);
      const fade = Math.min(1, 12 * u, 12 * (1 - u));
      put(P.io, v, 0.069 * fade);
      if (u < 0.4) {
        const size = 0.044 * Math.min(fade, (0.4 - u) * 18);
        v.x -= 0.104; put(P.na, v, size); v.x += 0.208; put(P.na, v, size);
      }
    }
    ctx.fAb.count = Math.ceil(3 * S.trab / 100);
    runS(ctx.fsR, ctx.low ? 8 : 10, 0.12, dt, t);
    runS(ctx.fsT, 4 * lg3(S.TSH), 0.4, dt, t);
    runS(ctx.fsD, Math.min(6, Math.ceil(2.2 * sec)), 0.25 * sec, dt, t);
    runS(ctx.fs4, 9 * sec, 0.19 * sec, dt, t);
    runS(ctx.fs3, Math.ceil(9 * sec / 13), 0.19 * sec, dt, t);
    for (const key in P) endP(P[key]);
  }

  // =====================================================================================
  // НИВО КЛЕТКА-МИШЕНА (1 единица = 1 µm): клетка ≈20 µm, ядро ≈6 µm; отвън е горе
  // =====================================================================================
  const AX = 10.5, AY = 7.8, NC = [0, -1.6, 0], MA = [0.45, 0.6];
  const memP = (T, a) => slot(T, [AX * Math.cos(a), AY * Math.sin(a), 0.3], [Math.cos(a) / AX, Math.sin(a) / AY, 0]);
  function buildTgt(ctx, T, G) {
    const S = lvl(ctx, G, "tgt", 0.28), real = ctx.real, k = ctx.low ? 0.6 : 1;
    const cg = new T.SphereGeometry(1, 48, 32, Math.PI, Math.PI); cg.scale(AX, AY, 5.5);
    S.add(Object.assign(new T.Mesh(cg, shellMat(T, COL.cell, 0.2, {}, real)), { renderOrder: 4 }));
    const mem = []; for (let s = 0; s <= 40; s++) { const a = 0.12 * Math.PI + s / 40 * 0.76 * Math.PI; mem.push([AX * Math.cos(a), AY * Math.sin(a), 0.3]); }
    S.add(Object.assign(new T.Mesh(tube(T, mem, 0.22, 80, 8), physMat(T, COL.cell, { roughness: 0.45, transparent: true, opacity: 0.75 }, real)), { renderOrder: 2 }));
    // ядро: задна половина + срез; ДНК (двойна спирала) с TR–RXR
    const ng = new T.SphereGeometry(3.3, 36, 24, Math.PI, Math.PI); ng.translate(NC[0], NC[1], NC[2]);
    S.add(Object.assign(new T.Mesh(ng, shellMat(T, COL.nuc, 0.35, {}, real)), { renderOrder: 3 }));
    const nd = new T.CircleGeometry(3.3, 48); nd.translate(NC[0], NC[1], NC[2] - 0.02);
    S.add(Object.assign(new T.Mesh(nd, physMat(T, COL.nuc, { transparent: true, opacity: 0.3, depthWrite: false, roughness: 0.6 }, real)), { renderOrder: 3 }));
    const hel = ph => { const p = []; for (let s = 0; s <= 60; s++) { const x = -2.6 + s / 60 * 5.2, a = x * 5.7 + ph; p.push([x, NC[1] - 0.35 + 0.28 * Math.cos(a), 0.45 + 0.28 * Math.sin(a)]); } return tube(T, p, 0.06, 120, 6); };
    S.add(new T.Mesh(merge(T, [hel(0), hel(2.2)]), physMat(T, COL.dna, { roughness: 0.45 }, real)));
    ctx.trxM = physMat(T, COL.trx, { roughness: 0.45, emissive: lin(T, COL.trx), emissiveIntensity: 0.3 }, real);
    const TRp = [0.15, NC[1] + 0.25, 0.55]; S.add(new T.Mesh(merge(T, [lumpy(T, 0.42, -0.3, TRp[1], 0.55, 3, 1, 0.9, 0.9, 0.12, 16), lumpy(T, 0.42, 0.5, TRp[1] + 0.05, 0.55, 5, 1, 0.9, 0.9, 0.12, 16)]), ctx.trxM));
    ctx.trxG = new T.Mesh(new T.SphereGeometry(1.2, 20, 14), glowMat(T, COL.trx, 0.1)); ctx.trxG.position.set(TRp[0], TRp[1], 0.6); ctx.trxG.renderOrder = 6; S.add(ctx.trxG);
    // ER с дейодиназа
    const ER = [[-8, 2.6, 0.2], [-5.6, 3.6, 0.3], [-3.6, 3.1, 0.3], [-1.6, 3.7, 0.2], [0.8, 3.3, 0.1]], DI = [[-5.6, 3.6, 0.3], [-1.6, 3.7, 0.2]];
    S.add(Object.assign(new T.Mesh(tube(T, ER, 0.2, 50, 8), physMat(T, COL.cell, { roughness: 0.5, transparent: true, opacity: 0.8 }, real)), { renderOrder: 1 }));
    protInst(ctx, T, S, DI.map(p => slot(T, p, [0, 1, 0])), COL.dio, 0.85, null, { seed: 5, sx: 1, sy: 0.9, sz: 1, em: 0.15 });
    // MCT8 и Na⁺/K⁺-ATP-аза в мембраната
    const mc = MA.map(f => memP(T, f * Math.PI)); protInst(ctx, T, S, mc, COL.mct, 1.0, null, { mem: true, seed: 6, sx: 0.8, sy: 1.1, em: 0.08 });
    const ns = []; for (let s = 0; s < 12; s++) { const f = [0.3, 0.68, 0.36, 0.53, 0.25, 0.74, 0.41, 0.66, 0.2, 0.79, 0.33, 0.71][s]; ns.push(memP(T, f * Math.PI)); }
    ctx.nkM = protInst(ctx, T, S, ns, COL.nka, 1.3, "m/mol/cm_nka_x.txt", { mem: true, seed: 7, dy: -0.25, em: 0.1 }); ctx.nkN = ns.length;
    // митохондрии (брой ∝ E)
    const lg = []; for (let s = 0; s <= 12; s++) { const a = s / 12 * Math.PI; lg.push(new T.Vector2(0.48 * Math.sin(a) * (1 + 0.04 * Math.sin(s * 2.1)), -1.1 * Math.cos(a) - (a > 0 && a < Math.PI ? 0 : 0))); }
    const mg = new T.LatheGeometry(lg, 16); mg.scale(1, 1.4, 1); mg.computeVertexNormals();
    ctx.mitM = physMat(T, 0x9a4356, { roughness: 0.62, clearcoat: 0.25, emissive: lin(T, COL.mito), emissiveIntensity: 0.04 }, real);
    ctx.mitM.onBeforeCompile = sh => { sh.vertexShader = sh.vertexShader.replace("#include <common>", "#include <common>\nvarying vec3 vOP;").replace("#include <begin_vertex>", "#include <begin_vertex>\nvOP=position;");
      sh.fragmentShader = sh.fragmentShader.replace("#include <common>", "#include <common>\nvarying vec3 vOP;").replace("#include <color_fragment>", "#include <color_fragment>\ndiffuseColor.rgb*=0.62+0.38*smoothstep(-0.3,0.7,sin(vOP.y*7.5+vOP.x*2.5));"); };
    const mi = new T.InstancedMesh(mg, ctx.mitM, 14), R = RNG(71), mp = [];
    for (let tries = 0; mp.length < 14 && tries < 800; tries++) { const x = (R() * 2 - 1) * 8.4, y = -6.2 + R() * 10, z = -2.6 + R() * 2.4; if ((x * x) / (AX * AX * 0.72) + (y * y) / (AY * AY * 0.7) > 1) continue; if (Math.hypot(x - NC[0], y - NC[1]) < 4.4) continue; if (y > 2 && y < 4.6 && x < 1.5) continue; if (mp.some(p => Math.hypot(p.x - x, p.y - y) < 2.1)) continue; mp.push(new T.Vector3(x, y, z)); }
    mp.forEach((p, j) => { _v.e.set(R() * 3, R() * 3, R() * 3); _q[0].setFromEuler(_v.e); _v.s.setScalar(0.9 + 0.3 * R()); _m[0].compose(p, _q[0], _v.s); mi.setMatrixAt(j, _m[0]); }); mi.count = mp.length; mi.instanceMatrix.needsUpdate = true; mi.frustumCulled = false; S.add(mi); ctx.miM = mi; ctx.miN = mp.length; ctx.mp0 = mp[0] || new T.Vector3(5, -4, 0);
    // частици: T₄/T₃ отвън → MCT8; T₄ → дейодиназа; T₃ → ядро → TR; иРНК → ER (рибозоми)
    const mA = mc[0].p, mB = mc[1].p;
    ctx.gp = { t4: pool(T, S, molGeo(T, "t4"), pmat(T, COL.t4, { emissiveIntensity: 0.22 }), 30, 5), t3: pool(T, S, molGeo(T, "t3"), pmat(T, COL.t3, { emissiveIntensity: 0.28 }), 40, 5),
      rna: pool(T, S, merge(T, [sph(T, 0.3, -0.5, 0, 0, 6), sph(T, 0.3, -0.17, 0.12, 0, 6), sph(T, 0.3, 0.17, -0.08, 0, 6), sph(T, 0.3, 0.5, 0.1, 0, 6)]), pmat(T, COL.mrna, { emissiveIntensity: 0.25 }), 30, 5) };
    ctx.gs4 = stream(ctx.gp.t4, [mkPath(T, [[mA.x - 1.5, 11.5, 0.6], [mA.x, mA.y + 1.2, 0.4], [mA.x, mA.y - 1.0, 0.4], DI[1]], 30), mkPath(T, [[mB.x + 0.8, 11.5, 0.6], [mB.x, mB.y + 1.2, 0.4], [mB.x, mB.y - 1.0, 0.4], DI[0]], 30)], Math.round(30 * k), { size: 0.3, jit: 0.12, seed: 3 });
    ctx.gs3 = stream(ctx.gp.t3, [mkPath(T, [[mA.x + 1, 11.5, 0.6], [mA.x, mA.y + 1.2, 0.4], [mA.x, mA.y - 1.0, 0.5], [0.6, 2.0, 0.6], [TRp[0], TRp[1] + 0.6, 0.7]], 40), mkPath(T, [DI[1], [-0.5, 1.6, 0.6], [TRp[0], TRp[1] + 0.6, 0.7]], 30), mkPath(T, [DI[0], [-3.2, 1.5, 0.6], [-0.6, 0.6, 0.6], [TRp[0], TRp[1] + 0.6, 0.7]], 30)], Math.round(36 * k), { size: 0.3, jit: 0.1, seed: 4 });
    ctx.gsR = stream(ctx.gp.rna, [mkPath(T, [[0.4, NC[1] + 0.4, 0.6], [0.6, 1.5, 0.6], [1.6, 2.9, 0.5], [0.8, 3.4, 0.4]], 24), mkPath(T, [[-0.3, NC[1] + 0.4, 0.6], [-1.0, 1.6, 0.6], [-3.6, 2.8, 0.5]], 24), mkPath(T, [[0.6, NC[1] + 0.4, 0.6], [2.4, 1.4, 0.6], [5.5, 4.2, 0.5], [6.2, 5.4, 0.5]], 24)], 30, { size: 0.28, jit: 0.08, seed: 5 });
    const sc = scaleBar(T, 5, "5 µm", 0.7); if (sc) { sc.position.set(-10.5, -8.6, 1); S.add(sc); }
    ctx.gA = { mct: new T.Vector3(mA.x - 0.4, mA.y + 1.7, 0.5), dio: new T.Vector3(DI[0][0], DI[0][1] - 1.1, 0.5), nr: new T.Vector3(TRp[0], NC[1] - 1.9, 0.8), nka: ns[0].p.clone().add(new T.Vector3(1.4, 0.9, 0)), mit: ctx.mp0.clone() };
  }
  function updTgt(ctx, S, dt, t) {
    const E = clamp(S.E, 0, 5), P = ctx.gp;
    ctx.trxM.emissiveIntensity = 0.1 + 0.25 * E; ctx.trxG.material.opacity = 0.03 + 0.05 * E * (0.85 + 0.15 * Math.sin(t * 2.4));
    ctx.mitM.emissiveIntensity = 0.02 + 0.05 * E;
    ctx.nkM.count = Math.min(ctx.nkN, Math.max(1, Math.round(1 + 3.6 * E))); ctx.miM.count = Math.min(ctx.miN, Math.max(1, Math.round(1 + 5 * E)));
    runS(ctx.gs4, 10 * clamp(S.fT4 / 16, 0, 4), 0.09, dt, t); runS(ctx.gs3, 9 * clamp(S.fT3 / 5, 0, 4) + 4 * clamp(S.fT4 / 16, 0, 3), 0.09, dt, t); runS(ctx.gsR, 7 * E, 0.08, dt, t);
    for (const key in P) endP(P[key]);
  }

  // ---------- камера по етапи [x, y, z, r, th, phi] ----------
  const FOC = [[0, 0, 0, 9.1, 0.06, 1.49], [0, -0.1, 0, 8.1, 0.5, 1.42], [0.2, -1.1, 0, 10.6, 0.35, 1.4], [0, -0.32, 0, 7.9, 0.42, 1.42],
    [0, -2.5, 0.15, 2.6, 0.04, 1.47], [0, 0.45, 0, 7.8, 0.22, 1.46], [0, 0, 0, 9.1, 0.07, 1.49]];
  const PH = [1, 0.81, 0.87, 0.86, 1, 1, 1];
  const narrow = () => typeof matchMedia === "function" && matchMedia("(max-width:700px)").matches;

  // ---------- изграждане ----------
  function build(G, T, ctx, H) {
    H.ctx = ctx; ctx.H = H; ctx.T = T; ctx.dead = false; ctx.real = isReal(); ctx.low = LOW(); ctx.small = narrow(); tmp(T); ctx.LV = {}; ctx.si = -1; ctx.zt = 1; ctx.t = 0;
    if (ctx.real && typeof MK !== "undefined" && MK.env) { try { G.scene.environment = MK.env(T, G.ren); } catch (e) { /* без среда */ } }
    G.ren.toneMappingExposure = ctx.real ? 1.0 : 1.1;
    buildPortal(ctx, T, G); buildPit(ctx, T, G); buildThy(ctx, T, G); buildFol(ctx, T, G); buildTgt(ctx, T, G); buildAxis(ctx, T, G); buildEffect(ctx, T, G);
    ctx.numbers = {};
    ctx.ug = TT(L("µg/ден", "µg/day"));
    ctx.labP = []; for (let k = 0; k < 6; k++) ctx.labP.push(["", new T.Vector3()]); ctx.labOut = [];
    ctx.V = Object.assign({}, N0, { trab: 0, dest: 0, levo: 0 });
    Object.keys(ctx.LV).forEach(k => { ctx.LV[k].g.visible = false; });
    if (window.__HPAXIS_DBG) window.__hpaxisDbg = { ctx, T };
  }
  const fields = Object.keys(N0).filter(k => k !== "p");
  function readState(ctx) {
    const s = ctx.H.get ? ctx.H.get() : N0, V = ctx.V;
    for (let i = 0; i < fields.length; i++) {
      const k = fields[i];
      V[k] = isFinite(s[k]) ? +s[k] : N0[k];
    }
    V.trab = s.p.trab; V.dest = s.p.dest; V.levo = s.p.levo;
    return V;
  }
  function setLevel(ctx, i) {
    const lv = LVL[i], prev = ctx.si >= 0 ? LVL[ctx.si] : null;
    Object.keys(ctx.LV).forEach(k => { ctx.LV[k].g.visible = k === lv; });
    if (prev && prev !== lv) { const deeper = DEPTH[lv] >= DEPTH[prev]; ctx.z0 = deeper ? 0.3 : 2.4; ctx.zt = 0; } else if (!prev) { ctx.zt = 1; }
    ctx.zF = ctx.zF || new ctx.T.Vector3(); const f = FOC[i]; ctx.zF.set(f[0], f[1], f[2]);
    const el = ctx.G.cv.closest(".stage-card"), lg = el && el.querySelector(".legend");
    if (lg) lg.innerHTML = legRows(i).map(([c, l, sh]) => `<span><i class="${sh || "dot"}" style="background:${c}"></i>${TT(l)}</span>`).join("");
    const portal = ctx.LV.portal.S, axis = lv === "axis";
    if (axis || lv === "portal") {
      (axis ? ctx.LV.axis.S : ctx.LV.portal.g).add(portal);
      portal.scale.setScalar(axis ? 0.145 : 0.22);
      portal.position.set(axis ? -2.14 : 0, axis ? 1.08 : 0, 0);
      if (ctx.portalScale) ctx.portalScale.visible = !axis;
    }
    if (ctx.effect.credit) ctx.effect.credit.style.display = lv === "effect" ? "" : "none";
  }
  // Обновяваме текста само когато се промени последната видима цифра.
  function reading(ctx, key, value, digits, unit, name, low, high) {
    const item = ctx.numbers[key] || (ctx.numbers[key] = {});
    const n = Math.round(value * (digits === 2 ? 100 : digits === 1 ? 10 : 1));
    const flag = value < low ? " ↓" : value > high ? " ↑" : "";
    const tiny = key === "TSH" && value > 0 && value < 0.01;
    if (item.n !== n || item.flag !== flag || item.tiny !== tiny || item.name !== name) {
      item.n = n; item.flag = flag; item.tiny = tiny; item.name = name;
      item.text = (name || key) + " " + (tiny ? "&lt;" + fx(0.01, 2) : fx(value, digits)) + " " + unit + flag;
    }
    return item.text;
  }
  function tsh(ctx, S) { return reading(ctx, "TSH", S.TSH, 2, "mU/L", null, 0.4, 4.5); }
  function ft4(ctx, S) { return reading(ctx, "fT₄", S.fT4, 1, "pmol/L", null, 10, 23); }
  function ft3(ctx, S) { return reading(ctx, "fT₃", S.fT3, 1, "pmol/L", null, 3.1, 6.8); }
  function trh(ctx, S) { return reading(ctx, "TRH", S.TRH, 0, "%"); }
  function volume(ctx, S) { return reading(ctx, "V", S.V, 1, "mL", S.V > 25 ? TT(LB.goiter) : TT(LB.thy)); }
  function label(ctx, txt, grp, local) { if (ctx.nl >= ctx.nmax || !local) return; const L0 = ctx.labP[ctx.nl++]; L0[0] = txt; L0[1].copy(local); grp.localToWorld(L0[1]); ctx.labOut.push(L0); }
  function update(ctx, i, u, dt) {
    if (!ctx.LV) return; const S = readState(ctx), t = (ctx.t += dt);
    if (i !== ctx.si) { setLevel(ctx, i); ctx.si = i; }
    const lv = ctx.LV[LVL[i]];
    if (ctx.zt < 1) { ctx.zt = Math.min(1, ctx.zt + dt / 1.25); const e = 1 - Math.pow(1 - ctx.zt, 3), kz = ctx.z0 + (1 - ctx.z0) * e; lv.g.scale.setScalar(lv.base * kz); lv.g.position.copy(ctx.zF).multiplyScalar(1 - kz); }
    else { lv.g.scale.setScalar(lv.base); lv.g.position.set(0, 0, 0); }
    const L0 = LVL[i];
    if (L0 === "axis") updAxis(ctx, S, dt, t);
    else if (L0 === "effect") updEffect(ctx, S, dt, t);
    else if (L0 === "portal") updPortal(ctx, S, dt, t);
    else if (L0 === "pit") updPit(ctx, S, dt, t);
    else if (L0 === "thy") updThy(ctx, S, dt, t);
    else if (L0 === "fol") updFol(ctx, S, dt, t);
    else updTgt(ctx, S, dt, t);
    // етикети (≤5; ≤4 на телефон; само след зуума)
    ctx.labOut.length = 0; ctx.nl = 0; ctx.nmax = ctx.small ? 4 : 5; if (ctx.zt < 0.92) return; lv.g.updateMatrixWorld(true);
    const g = lv.S;
    if (i === 0) {
      const a = ctx.axis, first = ft4(ctx, S), second = ft3(ctx, S);
      if (a.first !== first || a.second !== second) {
        a.first = first; a.second = second; a.backText = first + "<br>" + second;
      }
      label(ctx, trh(ctx, S), g, a.trhPos);
      label(ctx, tsh(ctx, S), g, a.tshPos);
      label(ctx, a.backText, g, a.fbPos);
      label(ctx, volume(ctx, S), g, a.vPos);
    } else if (i === 6) {
      const a = ctx.effect;
      label(ctx, reading(ctx, "BMR", S.BMR, 0, "%", TT(LB.bmr)), g, a.heatPos);
      label(ctx, reading(ctx, "HR", S.HR, 0, "/min", TT(LB.hrt)), g, a.hrPos);
      label(ctx, reading(ctx, "T₄", S.sec4, 0, ctx.ug), g, a.secPos);
      if (S.levo > 0) label(ctx, reading(ctx, "abs", S.abs4, 1, ctx.ug, TT(LB.levo)), g, a.absPos);
    } else if (i === 1) {
      const A = ctx.pA;
      label(ctx, TT(LB.hyp), g, A.hyp); label(ctx, TT(LB.me), g, A.me);
      label(ctx, trh(ctx, S), g, A.pv); label(ctx, tsh(ctx, S), g, A.ant);
    } else if (i === 2) {
      const A = ctx.tA;
      label(ctx, TT(LB.tro), g, A.cell); label(ctx, tsh(ctx, S), g, A.gr);
      label(ctx, TT(LB.t3n), g, A.nuc); label(ctx, ft4(ctx, S), g, A.cap);
    } else if (i === 3) {
      const A = ctx.yA;
      label(ctx, tsh(ctx, S), g, A.rl); label(ctx, volume(ctx, S), g, A.ist);
      label(ctx, reading(ctx, "T₄", S.sec4, 0, ctx.ug), g, A.tr);
      if (S.trab > 0) label(ctx, reading(ctx, "TRAb", S.trab, 0, "%"), g, A.ab);
    } else if (i === 4) {
      const A = ctx.fA;
      label(ctx, reading(ctx, "NIS", ctx.ionsPerSecond, 1, "I⁻/s"), g, A.nis);
      label(ctx, TT(LB.pen), g, A.pen); label(ctx, "TPO", g, A.tpo);
      label(ctx, reading(ctx, "T₄", S.sec4, 0, ctx.ug), g, A.lys);
      if (S.trab > 0) label(ctx, reading(ctx, "TRAb", S.trab, 0, "%"), g, A.ab);
    } else if (i === 5) {
      const A = ctx.gA;
      label(ctx, ft3(ctx, S), g, A.mct); label(ctx, TT(LB.dio), g, A.dio);
      label(ctx, reading(ctx, "E", S.E * 100, 0, "%", TT(LB.effect)), g, A.nr);
      label(ctx, TT(LB.nka), g, A.nka); label(ctx, TT(LB.mit), g, A.mit);
    }
  }
  function stats(ctx, i) {
    const V = ctx.V; if (!V) return [];
    const ug = " " + ctx.ug;
    if (i === 0) return [["TRH", fx(V.TRH, 0) + " %"], ["TSH", (V.TSH > 0 && V.TSH < 0.01 ? "&lt;" + fx(0.01, 2) : fx(V.TSH, 2)) + " mU/L"], ["fT₄", fx(V.fT4, 1) + " pmol/L"], [TT(L("Обратна връзка", "Feedback")), "×" + fx(V.F, 2)]];
    if (i === 1) return [["TRH", fx(V.TRH, 0) + " %"], ["fT₄", fx(V.fT4, 1) + " pmol/L"]];
    if (i === 2) return [["TSH", (V.TSH > 0 && V.TSH < 0.01 ? "&lt;" + fx(0.01, 2) : fx(V.TSH, 2)) + " mU/L"], ["fT₄", fx(V.fT4, 1) + " pmol/L"], ["fT₃", fx(V.fT3, 1) + " pmol/L"]];
    if (i === 3) return [[TT(L("Обем", "Volume")), fx(V.V, 1) + " mL"], ["TSH", (V.TSH > 0 && V.TSH < 0.01 ? "&lt;" + fx(0.01, 2) : fx(V.TSH, 2)) + " mU/L"], ["TRAb", fx(V.trab, 0) + " %"], [TT(L("Разрушена", "Destroyed")), fx(V.dest, 0) + " %"]];
    if (i === 4) return [[TT(L("Секреция T₄", "T₄ secretion")), fx(V.sec4, 0) + ug], [TT(L("Йод (дял)", "Iodine (fraction)")), fx(V.iodf * 100, 0) + " %"], [TT(L("Стимулация", "Stimulation")), "×" + fx(V.x, 2)]];
    if (i === 5) return [["fT₃", fx(V.fT3, 1) + " pmol/L"], [TT(L("Ядрен ефект", "Nuclear effect")), "×" + fx(V.E, 2)]];
    return [[TT(L("Обмяна", "Metabolic rate")), fx(V.BMR, 0) + " %"], [TT(L("Пулс", "Heart rate")), fx(V.HR, 0) + " /min"], ["fT₄", fx(V.fT4, 1) + " pmol/L"], ["TSH", (V.TSH > 0 && V.TSH < 0.01 ? "&lt;" + fx(0.01, 2) : fx(V.TSH, 2)) + " mU/L"]];
  }
  function mkCfg(H, id, h) {
    const nw = narrow();
    return {
      id, title: TX.title, intro: TX.intro, h: h || 460, dur: 7,
      cam: { r: FOC[0][3], th: FOC[0][4], phi: FOC[0][5], target: [FOC[0][0], FOC[0][1], FOC[0][2]], min: 0.8, max: 40, fov: 38 },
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
      const G = ctx.G; if (!G) return; const seen = new Set();
      G.scene.traverse(o => { if (o.geometry && !seen.has(o.geometry)) { seen.add(o.geometry); o.geometry.dispose(); } if (o.material) (Array.isArray(o.material) ? o.material : [o.material]).forEach(m => { if (seen.has(m)) return; seen.add(m); ["map", "bumpMap", "normalMap", "roughnessMap", "aoMap", "metalnessMap"].forEach(k => { if (m[k] && !seen.has(m[k])) { seen.add(m[k]); m[k].dispose(); } }); m.dispose(); }); });
      if (G.scene.environment) { G.scene.environment.dispose(); G.scene.environment = null; if (G.ren) G.ren._env = null; }
      if (window.__hpaxisDbg && window.__hpaxisDbg.ctx === ctx) delete window.__hpaxisDbg;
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
