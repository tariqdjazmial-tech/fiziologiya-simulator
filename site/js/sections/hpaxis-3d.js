/* ===== hpaxis: 3D — ос хипоталамус – хипофиза – щитовидна жлеза. САМО рендерира getState(); не смята физиология. =====
   GLB от ORG.meta (CC BY 4.0), нови карти за цвят и нормали.
   PDB: TRHR 7XW9, TSHR 7T9I, NIS 7UV0, пендрин 7WL2, TRβ 3GWS, Tg 6SCJ.
   TPO, MCT8 и дейодиназата са условни. Потокът на частиците е илюстративен.
   SEC3D.hpaxis.mount(wrap, getState) → stop */
(function () {
  "use strict";
  const ID = "hpaxis";
  if (typeof MK !== "undefined" && MK.SWT && MK.SW) {
    if (!MK.SWT.includes(ID)) MK.SWT.push(ID);
    MK.SW[ID] = ["w3hpaxis"];
  }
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
    intro: L("Променете стимулацията на хипофизата или изберете заболяване под модела. Проследете хормоните от порталните вени до клетките. ↑ и ↓ означават стойности извън нормата. Органите и молекулите са в различни мащаби.",
      "Change pituitary stimulation or choose a condition below the model. Follow the hormones from the portal veins to the cells. ↑ and ↓ mark values outside the reference range. Organs and molecules are shown at different scales.")
  };
  const SD = [
    ["TSH и fT₄ при обратна връзка", "TSH and fT₄ in the feedback loop", "Оста", "Axis", "1", "Хипоталамусът отделя TRH, а хипофизата изпраща TSH към щитовидната жлеза. <b>Бялата точка</b> показва fT₄ по хоризонтала и TSH по логаритмичната вертикала. Синята крива е отговорът на хипофизата, червената — на жлезата при текущите условия. Сивото поле показва нормата. При нисък fT₄ сравнете TSH при Хашимото и при увредена хипофиза.", "The hypothalamus releases TRH and the pituitary sends TSH to the thyroid. The <b>white dot</b> plots fT₄ horizontally and TSH on a logarithmic vertical axis. Blue shows the pituitary response and red the thyroid response under current conditions. Grey marks the reference range. With low fT₄, compare TSH in Hashimoto thyroiditis and pituitary disease."],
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
    pitCurve:["#74c0fc",L("отговор на хипофизата","pituitary response")],
    thyCurve:["#ff8787",L("отговор на жлезата","thyroid response")],
    norm:["#adb5bd",L("норма","reference range"),"box"],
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
  const LEGS = [["trh", "pitCurve", "thyCurve", "norm", "port"], ["trh", "tsh", "port", "neur", "ant", "post"], ["trh", "trhR", "tsh", "t4", "t3", "dio", "port"],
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
    if (!S) return; S.acc += dt * speed; const n = Math.min(S.n, Math.ceil(cnt)), v = _v[1], q = _q[1], e = _v.e, NP = S.paths.length;
    for (let i = 0; i < n; i++) {
      const u = (S.ph[i] + S.acc * S.sp[i]) % 1, pa = S.paths[i % NP]; pathAt(pa, u, v);
      if (S.jit) { const w = Math.sin(u * Math.PI); v.x += S.jit * S.j[3 * i] * w; v.y += S.jit * S.j[3 * i + 1] * w; v.z += S.jit * S.j[3 * i + 2] * w; }
      const f = S.fade > 0 ? Math.min(1, u / S.fade, (1 - u) / S.fade) : 1;
      e.set(S.j[3 * i] * 3 + t * S.spin * S.j[3 * i + 1], S.j[3 * i + 1] * 3 + t * S.spin * 0.7, S.j[3 * i + 2] * 3); q.setFromEuler(e);
      put(S.P, v, S.size * f * Math.min(1,cnt-i), q);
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
  // Оригиналните мрежи са с нови карти на цвета и релефа. Без шумовия шейдър
  // на ORG върху вече текстурираните разрези при слаб графичен процесор.
  function organ(ctx, id, ready) {
    ORG.load("hpaxis_" + id, { tint: [1, 1, 1], variation: 0.05, env: 0.58 }).then(root => {
      if (ctx.dead) { root.userData.dispose(); return; }
      root.traverse(o => {
        if (!o.isMesh) return;
        const m = o.material;
        m.normalScale.setScalar(id === "thy" ? .55 : .42);
        if (ctx.low || !ctx.real) {
          m.clearcoat = 0;
          m.onBeforeCompile = ctx.T.Material.prototype.onBeforeCompile;
        }
        if (!ctx.real) m.normalScale.setScalar(0);
      });
      ready(root);
    }).catch(e => { if (!ctx.dead) show3DError(ctx.G.cv.parentElement, e); });
  }

  // Съдовете следват предната повърхност на разреза. Същите извивки
  // служат и за траектория на хормона, с отместване до видимата стена.
  function vascularBed(T, mesh, parent, color) {
    const ray = new T.Raycaster(), lines = [], hits = [];
    ray.ray.direction.set(0, 0, -1);
    mesh.updateMatrixWorld();
    function branch(points, radius, paths) {
      const curve = new T.CatmullRomCurve3(points.map(p => new T.Vector3(p[0], p[1], p[2] || 0)));
      const pts = curve.getPoints(points.length * 2);
      for (const p of pts) {
        ray.ray.origin.set(p.x, p.y, 20);
        hits.length = 0;
        ray.intersectObject(mesh, false, hits);
        if (hits.length) p.z = hits[0].point.z + radius * .42;
      }
      const path = new T.CatmullRomCurve3(pts);
      lines.push(new T.TubeGeometry(path, pts.length, radius, 5));
      if (paths) {
        for (const p of pts) p.z += radius * 1.15;
        paths.push(mkPath(T, pts));
      }
    }
    function finish() {
      parent.add(new T.Mesh(merge(T, lines), physMat(T, color, {roughness:.57}, true)));
    }
    return { branch, finish };
  }

  function pathway(T, group, pts, col) {
    const tube = dynTube(T, pts, 40, 8);
    const wall = new T.Mesh(tube.geo, new T.MeshBasicMaterial({
      color: lin(T, col), transparent: true, opacity: 0.34, depthWrite: false
    }));
    const tip = new T.Mesh(new T.ConeGeometry(0.16, 0.32, 16),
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
  // Двете моментни криви се семплират през модела. Единствената променена
  // координата е съответно fT4 или TSH. Останалите състояния са от getState.
  function buildAxis(ctx, T, G) {
    lvl(ctx, G, "axis", 1);
    const cv = document.createElement("canvas");
    cv.style.cssText = "position:absolute;pointer-events:none;right:3%;top:15%;width:49%;height:70%";
    if (ctx.small) cv.style.cssText += ";top:51%;height:41%;width:94%";
    G.cv.parentElement.appendChild(cv);
    ctx.axis = { cv, sample: {}, trail: new Float32Array(512), count: 0, start: 0, stamp: -1, next: 0 };
  }
  function track(ctx, S) {
    const a = ctx.axis;
    if (S.t < a.stamp) { a.count = a.start = 0; a.stamp = -1; a.time = -1; }
    if (S.t - a.stamp < .25) return;
    const j = (a.start + a.count) % 256;
    a.trail[j * 2] = S.fT4; a.trail[j * 2 + 1] = S.TSH; a.stamp = S.t;
    if (a.count === 256) a.start = (a.start + 1) % 256;
    else a.count++;
  }
  function updAxis(ctx, S, dt, t) {
    updPortal(ctx, S, dt, t);
    const a = ctx.axis, cv = a.cv, M = window.__M[ID];
    if (t < a.next) return;
    a.next = t + .12;
    const w = cv.clientWidth, h = cv.clientHeight;
    if (!w || !h) return;
    if (a.time === S.t && a.pit === S.p.pit && a.iod === S.iodf && a.ab === S.trab && a.abs === S.abs4 &&
        a.f4 === S.fT4 && a.tsh === S.TSH && cv.width === w*2 && cv.height === h*2) return;
    a.time = S.t; a.pit = S.p.pit; a.iod = S.iodf; a.ab = S.trab; a.abs = S.abs4; a.f4 = S.fT4; a.tsh = S.TSH;
    if (cv.width !== w*2 || cv.height !== h*2) { cv.width = w*2; cv.height = h*2; }
    const c = cv.getContext("2d"), left = 34, top = 31, right = w-12, bottom = h-25;
    const x = v => left + (right-left)*v/50;
    const y = v => bottom - (bottom-top)*(Math.log10(Math.max(v,.0001))+2)/4;
    const line = (x1,y1,x2,y2) => { c.beginPath(); c.moveTo(x1,y1); c.lineTo(x2,y2); c.stroke(); };
    c.setTransform(2,0,0,2,0,0);
    c.clearRect(0,0,w,h);
    c.textAlign = "left"; c.lineWidth = 1;
    c.font = '600 ' + (ctx.small ? 12 : 15) + 'px Commissioner,sans-serif';
    c.fillStyle = "#74c0fc";
    c.fillText("TSH  " + (S.TSH < .01 ? "<" + fx(.01,2) : fx(S.TSH,2)) + " mU/L", 3, 16);
    c.textAlign = "right"; c.fillStyle = "#ff8787";
    c.fillText("fT₄  " + fx(S.fT4,1) + " pmol/L", w-3,16);
    c.fillStyle = "rgba(206,212,218,.18)";
    c.fillRect(x(10),y(4.5),x(23)-x(10),y(.4)-y(4.5));
    c.font = "11px Commissioner,sans-serif"; c.fillStyle = "#ced4da"; c.strokeStyle = "#ffffff26";
    for (let i=-2;i<=2;i++) {
      const n = Math.pow(10,i);
      c.fillText(fx(n, Math.max(0,-i)),left-6,y(n)+4); line(left,y(n),right,y(n));
    }
    c.textAlign = "center";
    for (let i=0;i<=50;i+=10) { c.fillText(i,x(i),bottom+17); line(x(i),bottom,x(i),top); }
    c.save(); c.beginPath(); c.rect(left,top,right-left,bottom-top); c.clip();
    const q = Object.assign(a.sample,S);
    c.lineWidth = 2.35; c.beginPath(); c.strokeStyle = "#74c0fc";
    for (let i=0;i<=80;i++) {
      q.fT4 = 50*i/80;
      c.lineTo(x(q.fT4), y(M.derived(q,S.p).TSHt));
    }
    c.stroke(); c.beginPath(); c.strokeStyle="#ff8787"; q.fT4 = S.fT4;
    for (let i=0;i<=80;i++) {
      q.TSH = Math.pow(10,i/20-2);
      c.lineTo(x(M.derived(q,S.p).T4t), y(q.TSH));
    }
    c.stroke(); c.beginPath(); c.strokeStyle="#f1f3f5"; c.lineWidth=1.6;
    for (let i=0;i<a.count;i++) {
      const j = 2*((i+a.start)%256);
      c.lineTo(clamp(x(a.trail[j]),left,right), clamp(y(a.trail[j+1]),top,bottom));
    }
    const px = clamp(x(S.fT4),left,right), py = clamp(y(S.TSH),top,bottom);
    c.lineTo(px,py); c.stroke(); c.restore();
    c.strokeStyle = "#ffffff92"; c.setLineDash([3,4]);
    line(left,py,px,py); line(px,py,px,bottom); c.setLineDash([]);
    c.beginPath(); c.arc(px,py,5.5,0,Math.PI*2);
    c.fillStyle="#fff"; c.fill(); c.strokeStyle="#212529"; c.stroke();
  }

  function buildEffect(ctx, T, G) {
    const g = lvl(ctx, G, "effect", 1), a = ctx.effect = { phase: 0 };
    a.gland = new T.Group();
    a.gland.position.set(-2.02, 0.27, 0);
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
    a.heart = new T.Group(); a.heart.position.set(1.63, -0.27, 0); g.add(a.heart);
    makeRealHeart(G).then(h => {
      if (ctx.dead) return;
      a.heart.add(h.root);
    }).catch(e => { if (!ctx.dead && !G.dead) console.warn("hpaxis-3d: heart", e); });
    a.credit = G.cv.parentElement.querySelector(".credit3d");
    a.hrPos = new T.Vector3(1.56, -2.3, 0.35);
    a.heatPos = new T.Vector3(1.56, 2.34, 0.55);
    a.secPos = new T.Vector3(-1.78, 2.12, 0.3);
    a.absPos = new T.Vector3(-1.78, -2.27, 0.2);
  }
  function updEffect(ctx, S, dt, t) {
    const a = ctx.effect, sec = S.sec4 / 85, abs = S.abs4 / 85;
    updNeck(ctx.tN, S);
    a.gland.scale.setScalar(ctx.tN.gl.scale.x * 0.54);
    a.pill.visible = S.levo > 0;
    a.sec.set(Math.min(0.24, 0.1 * sec));
    a.abs.set(Math.min(0.24, 0.1 * abs));
    flow(a.out, 6 * sec, 0.34, dt, t);
    flow(a.dose, 7 * abs, 0.26, dt, t);
    a.phase = (a.phase + dt * S.HR / 60) % 1;
    const beat = Math.exp(-Math.pow((a.phase - 0.2) * 9, 2));
    a.heart.scale.set(0.62 - 0.055 * beat, 0.62 - 0.036 * beat, 0.62 - 0.05 * beat);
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
    const g = lvl(ctx, G, "portal", .22);
    const V = (x,y,z) => new T.Vector3(x,y,z);
    ctx.pA = {hyp:V(-5.4,7,3), me:V(-5,1.6,2), pv:V(5,-1,2), ant:V(5.7,-7.5,2)};
    organ(ctx,"pit", root => {
      const mesh = root.getObjectByName("axis"), p = mesh.geometry.attributes.position;
      mesh.geometry = mesh.geometry.clone();
      const cols = new Float32Array(p.count*3), base = lin(T,0xdc9e98), red = lin(T,0xb54e60), c = new T.Color();
      for (let i=0;i<p.count;i++) {
        const y = p.getY(i), z = p.getZ(i);
        c.copy(base).lerp(red, sstep(3,5,-y)*(.28+.72*sstep(-2,1,z)));
        c.toArray(cols,3*i);
      }
      mesh.geometry.setAttribute("color",new T.BufferAttribute(cols,3));
      mesh.material.vertexColors = true;
      mesh.material.side = T.FrontSide;
      mesh.material.emissive.copy(lin(T,COL.trh));
      const bed = vascularBed(T,mesh,g,0x8f203b), trhPaths = [], tshPaths = [];
      for (let j=-1;j<=1;j++) {
        const x = j*.48;
        const trunk = [[2*x,2.75],[2.45*x,2.21],[x,1.36],[x+.09,.75],[x,-.28],[x-.07,-1.63],[x,-2.8],[x*1.9,-3.8],[x*2.5,-4.6]];
        bed.branch(trunk,.13,trhPaths);
        for (let k=-1;k<=1;k++) {
          const u = x*2.5+k*.38, v = j*2.51+k*.87;
          bed.branch([[x,1.36],[u,1.55],[u+.34,2],[u+.27,2.6+.3*Math.cos(8*u)],[u,2.83+.32*Math.cos(8*u)],[u-.1,2.4],[2*x,2.12]],.061);
          const fork = [[x*2.5,-4.6],[u,-4.98],[v*.87,-5.72],[v,-6.35],[v-.24,-6.89],[v+.14,-7.5],[v,-8.2],[v*.89,-8.8]];
          bed.branch(fork,.087, trhPaths);
          for (let i=2;i<6;i++) {
            const [a,b] = fork[i];
            bed.branch([[a,b],[a+.3,b-.26],[a+.62,b-.18],[a+.74,b-.5]],.04);
          }
          const path = [];
          bed.branch([[v,-8.2],[v*.89,-8.8],[v*.6+1,-9.2],[2.6,-9.38],[3.55,-9.22],[4.6,-9.52,1.7],[7,-10,1]],.094,path);
          tshPaths.push(path[0]);
        }
      }
      bed.finish();
      ctx.portalMesh = mesh;
      ctx.psT = hormone(ctx,g,"trh",trhPaths,48,.36,4);
      ctx.psS = hormone(ctx,g,"tsh",tshPaths,35,.44,3);
      g.add(root);
    });
  }
  function updPortal(ctx, S, dt, t) {
    if (!ctx.portalMesh) return;
    const a = S.TRH/100, b = lg3(S.TSH);
    ctx.portalMesh.material.emissiveIntensity = .014*a*(1+.4*Math.sin(t*3));
    flow(ctx.psT, 26*a, .21*Math.sqrt(a), dt,t);
    flow(ctx.psS, 8*b, .24+.09*b, dt,t);
  }

  // =====================================================================================
  // НИВО ТИРЕОТРОФ (1 единица = 1 µm): клетка ≈12 µm, ядро, TRH рецептори, TSH гранули, капиляр на вторичния плексус
  // =====================================================================================
  const CC = [0, 0.6, 0], CR = 6, NUC = [-1.6, .3, 1.3], DIO = [[1.7, -0.9, 1.4], [2.7, 0.9, 0.9], [-3.4, -2.2, 1.3]];
  function buildPit(ctx, T, G) {
    const S = lvl(ctx, G, "pit", 0.3), real = ctx.real, k = ctx.low ? 0.6 : 1;
    // ER с дейодиназа тип 2
    protInst(ctx, T, S, DIO.map(p => slot(T, p, [0, 1, 0])), COL.dio, 0.75, null, { seed: 5, sx: 1, sy: 0.9, sz: 1, em: 0.15 });
    // TRH рецептори по долната (към капиляра) мембрана
    const rs = [];
    for (let i=0;i<7;i++) {
      const a = (i-3)*.24;
      rs.push(slot(T,[6.3*Math.sin(a),.6-5.65*Math.cos(a),.32],[Math.sin(a),-Math.cos(a),0]));
    }
    ctx.rSl = rs; protInst(ctx, T, S, rs, COL.trhR, 1.18, "m/mol/hpaxis_trhr.txt", { mem: false, seed: 8, em: 0.1 });
    // капиляр (вторичен плексус): фенестриран ендотел, еритроцити
    S.add(Object.assign(new T.Mesh(tube(T, [[-12, -9.6, 0], [0, -9.4, 0], [12, -9.6, 0]], 2.9, 40, 28), shellMat(T, COL.port, 0.1, { envMapIntensity: 0.4 }, real)), { renderOrder: 5 }));
    ctx.tp = { rbc: pool(T, S, molGeo(T, "rbc"), physMat(T, 0x6e1216, { roughness: 0.62, clearcoat: 0.2, envMapIntensity: 0.4 }, real), 24, 1),
      trh: pool(T, S, molGeo(T, "trh"), pmat(T, COL.trh, { emissiveIntensity: 0.3 }), 40, 1), gr: pool(T, S, new T.SphereGeometry(1, 14, 10), pmat(T, COL.tsh, { roughness: 0.38, emissiveIntensity: 0.2 }), 90, 1),
      t4: pool(T, S, molGeo(T, "t4"), pmat(T, COL.t4, { emissiveIntensity: 0.2 }), 30, 1), t3: pool(T, S, molGeo(T, "t3"), pmat(T, COL.t3, { emissiveIntensity: 0.25 }), 30, 1) };
    const rb = []; for (let j = 0; j < 3; j++) rb.push(mkPath(T, [[-12, -9.5 + (j - 1) * 0.9, (j - 1) * 0.7], [12, -9.5 + (j - 1) * 0.7, (1 - j) * 0.5]]));
    ctx.tsR = stream(ctx.tp.rbc, rb, 12, { size: 2.1, fade: 0.05, spin: 0.15, seed: 2 });
    ctx.tsT = stream(ctx.tp.trh, rs.map((s, j) => mkPath(T, [[-6 + j * 1.4, -9.5, 0.5], [s.p.x + s.n.x * 2.2, s.p.y + s.n.y * 2.2, s.p.z + s.n.z * 2.2], [s.p.x + s.n.x * 0.5, s.p.y + s.n.y * 0.5, s.p.z + s.n.z * 0.5]], 24)), Math.round(40 * k), { size: 0.32, jit: 0.15, seed: 4, fade: 0.08 });
    const ex = j => mkPath(T, [[0.4 + j * 0.5, -1.6 + j * 0.3, 0.6], [1.2 + j * 0.7, -4.0, 0.9], [1.6 + j * 0.8, -5.4, 0.9], [2.4 + j, -7.2, 0.8], [4 + j, -8.8, 0.6], [12, -9.4, 0.4]], 40);
    ctx.tsG = stream(ctx.tp.gr, [ex(0), ex(1), ex(2)], Math.round(50 * k), { size: 0.27, jit: 0.25, seed: 6, fade: 0.05, spin: 0 });
    ctx.tsF = stream(ctx.tp.t4, [mkPath(T, [[-7, -9.0, 1.0], [-4.2, -6.2, 1.4], [-3.4, -2.2, 1.3]], 24), mkPath(T, [[-3, -8.8, 1.0], [0.5, -5.6, 1.6], [1.7, -0.9, 1.4]], 24), mkPath(T, [[-1, -8.8, 0.8], [2.6, -5.0, 1.2], [2.7, 0.9, 0.9]], 24)], Math.round(26 * k), { size: 0.36, jit: 0.15, seed: 7 });
    ctx.tsN = stream(ctx.tp.t3, DIO.map(d => mkPath(T, [d, [(d[0] + NUC[0]) / 2, (d[1] + NUC[1]) / 2 + 0.6, 1.6], [NUC[0], NUC[1], NUC[2] + 0.6]], 24)), Math.round(24 * k), { size: 0.34, jit: 0.1, seed: 8 });
    // запас гранули под мембраната (брой ∝ log TSH)
    const gs = [], R2 = RNG(41); for (let j = 0; j < 40; j++) { const th = -Math.PI / 2 + (R2() - 0.5) * 2.2, r = CR * (0.72 + 0.2 * R2()); gs.push(new T.Vector3(CC[0] + r * Math.cos(th) * 1.05 + 1.0, CC[1] + r * Math.sin(th) * 0.9, (R2() - 0.3) * 3.2)); }
    ctx.grS = gs;
    const sc = scaleBar(T, 5, "5 µm", 0.7); if (sc) { sc.position.set(-7, -13.4, 2); S.add(sc); }
    ctx.tA = { cell: new T.Vector3(-4.8, 5.6, 1.5), gr: new T.Vector3(4.6, -3.2, 1.8), nuc: new T.Vector3(-2.8, 1.7, 1.2), cap: new T.Vector3(-6.9, -8, 1.5) };
  }
  function updPit(ctx, S, dt, t) {
    const a = clamp(S.TRH / 100, 0, 4), b = clamp(lg3(S.TSH), 0, 4.5), P = ctx.tp, F = clamp(S.F, 0, 5);
    if (ctx.nucM) ctx.nucM.emissiveIntensity = 0.025 + 0.16 * F;
    runS(ctx.tsR, 9, 0.084, dt, t); runS(ctx.tsT, 9 * a, 0.12, dt, t); runS(ctx.tsG, 12 * b, 0.045 + 0.08 * b, dt, t);
    runS(ctx.tsF, 8 * clamp(S.fT4 / 16, 0, 4), 0.1, dt, t); runS(ctx.tsN, 7 * clamp(S.fT3 / 5, 0, 4) * (0.5 + 0.5 * Math.min(1, S.fT4 / 16)), 0.1, dt, t);
    const ng = Math.round(clamp(10 * b, 0, 40)); for (let j = 0; j < ng; j++) put(P.gr, ctx.grS[j], 0.2, null);
    for (const key in P) endP(P[key]);
  }

  // =====================================================================================
  // НИВО ЩИТОВИДНА ЖЛЕЗА (1 единица = 1 cm): дялове, провлак, ларинкс, трахея, сънни артерии, вътрешни югуларни вени
  // =====================================================================================
  function buildThy(ctx, T, G) {
    const g = lvl(ctx,G,"thy",.56), gl = new T.Group();
    g.add(gl);
    const N = ctx.tN = {gl, pale:lin(T,0xe8afbd), base:lin(T,0xab3846)};
    const surrounding = {lar:0xbca9aa, tra:0xa9979d, art:0x922437, vein:0x673849, eso:0x85424b};
    for (const id in surrounding) {
      ld(ctx,T,"m/nk_"+id+".txt").then(geo => {
        if (!geo) return;
        const m = ORG.material({color:lin(T,surrounding[id])},{scale:6,variation:.24,env:.45,clearcoat:.32});
        g.add(new T.Mesh(geo,m));
      });
    }
    ctx.yA = {rl:new T.Vector3(-2.55,.64,1.2), ist:new T.Vector3(0,-2.87,1.5),
      tr:new T.Vector3(2.86,-1.7,1.5), ab:new T.Vector3(2.75,1.38,1.5)};
    organ(ctx,"thy",root => {
      const me = root.getObjectByName("thyroid"), input = [], output = [];
      N.m = me.material; N.m.color.copy(N.base);
      const bed = vascularBed(T,me,gl,0x782533);
      for (const s of [-1,1]) {
        bed.branch([[s*1.25,.76],[s*1.24,.42],[s*1.39,.16],[s*1.45,-.24],[s*1.28,-.72],[s*1.39,-1.2]],.045,input);
        bed.branch([[s*1.39,-1.2],[s*1.58,-1.52],[s*1.46,-1.85],[s*1.33,-2.12],[s*1.55,-2.72,.9],[s*1.9,-3.9,.16]],.052,output);
        for (let j=0;j<4;j++) {
          const y = -.25-j*.44;
          bed.branch([[s*1.38,y],[s*1.24,y-.12],[s*1.06,y-.16],[s*.91,y-.37]],.024);
          bed.branch([[s*1.38,y],[s*1.5,y-.08],[s*1.63,y-.32],[s*1.76,y-.38]],.022);
        }
      }
      bed.finish();
      ctx.ysT = hormone(ctx,gl,"tsh",input,32,.145,3);
      ctx.ysO = hormone(ctx,gl,"t4",output,42,.156,5);
      ctx.ysO3 = hormone(ctx,gl,"t3",output,10,.14,7);
      const gp = me.geometry.attributes.position, gn = me.geometry.attributes.normal, R = RNG(51), ab = [], ly = [];
      for (let tries = 0; tries < 4000 && (ab.length < 28 || ly.length < 44); tries++) { const i = Math.floor(R() * gp.count); if (gn.getZ(i) < 0.15) continue; const p = [gp.getX(i), gp.getY(i), gp.getZ(i)], nn = [gn.getX(i), gn.getY(i), gn.getZ(i)];
        if (ab.length < 28 && R() < 0.5) ab.push(slot(T, [p[0] + nn[0] * 0.05, p[1] + nn[1] * 0.05, p[2] + nn[2] * 0.05], nn)); else if (ly.length < 44) ly.push(slot(T, [p[0] - nn[0] * 0.02, p[1] - nn[1] * 0.02, p[2] - nn[2] * 0.02], nn)); }
      ctx.yAb = protInst(ctx, T, gl, ab, COL.ab, 0.3, "m/mol/igg.txt", { seed: 9, sx: 1.2, sy: 0.9, sz: 0.5, em: 0.15 });
      const lm = new T.InstancedMesh(lumpy(T, 0.12, 0, 0, 0, 11, 1, 1, 1, 0.12, 12), physMat(T, COL.lym, { roughness: 0.5 }, ctx.real), ly.length); lm.frustumCulled = false;
      ly.forEach((s, j) => { _v.s.setScalar(0.8 + 0.5 * ((j * 37) % 10) / 10); _m[0].compose(s.p, _q[5].identity(), _v.s); lm.setMatrixAt(j, _m[0]); }); lm.instanceMatrix.needsUpdate = true; gl.add(lm); ctx.yLy = lm;
      ctx.yAbN = ab.length; ctx.yLyN = ly.length;
      gl.add(root);
      ctx.effect.gland.add(me.clone());
    });
  }
  function updNeck(N,S) {
    N.gl.scale.setScalar(Math.cbrt(Math.max(0,S.V)/15));
    if (N.m) N.m.color.copy(N.base).lerp(N.pale,.8*S.dest/100);
  }
  function updThy(ctx,S,dt,t) {
    updNeck(ctx.tN,S);
    if (!ctx.ysT) return;
    const b = lg3(S.TSH), sec = S.sec4/85;
    flow(ctx.ysT, 8*b, .13+.1*b, dt,t);
    flow(ctx.ysO, 9*sec, .14+.14*sec, dt,t);
    flow(ctx.ysO3, Math.ceil(sec), .14+.14*sec, dt,t);
    ctx.yAb.count = Math.round(ctx.yAbN*S.trab/100);
    ctx.yLy.count = Math.round(ctx.yLyN*S.dest/100);
  }

  // Един и същ клетъчен разрез в три мащаба. Нормализирана ос +Z към среза.
  function buildCells(ctx, T) {
    const palette = {cyto:0xba8185, nucleus:0x90517d, er:0xaa5162, dots:0xdd8a8f, mito:0xbd4747, golgi:0xa25674};
    organ(ctx,"cell",root => {
      root.traverse(o => {
        if (!o.isMesh) return;
        o.material.color.copy(lin(T,palette[o.name]));
        if (o.name === "cyto") o.material.normalScale.setScalar(.26);
      });
      const pit = root, tgt = root.clone();
      pit.scale.set(7,6.5,5.4); pit.position.y=.6;
      tgt.scale.set(11.4,8.5,6);
      tgt.getObjectByName("nucleus").position.set(.24,-.12,-.045);
      ctx.nucM = pit.getObjectByName("nucleus").material;
      ctx.nucM.emissive.copy(lin(T,COL.t3));
      ctx.LV.pit.S.add(pit);
      ctx.LV.tgt.S.add(tgt);

      // Използваме мембраната, ядрото и ретикулума от GLB за всяка
      // клетка от дъгата. Апикалната повърхност гледа към колоида.
      const fol = ctx.LV.fol.S;
      for (const name of ["cyto","nucleus","er","mito"]) {
        const o = root.getObjectByName(name);
        const geo = o.geometry.clone(), p = geo.attributes.position;
        for (let i=0;i<p.count;i++) {
          const x = p.getX(i), y = p.getY(i), z = p.getZ(i);
          const d = Math.hypot(x,y)/Math.max(.001,Math.pow(x**6+y**6,1/6));
          p.setXYZ(i,x*d*.77,y*d*.75,z*.95);
        }
        geo.computeVertexNormals();
        const cells = new T.InstancedMesh(geo,o.material,11);
        for (let i=0;i<11;i++) {
          const angle = (i-5)*.16, r = RI+.65+.042*Math.sin(i*5);
          const jitter = .075*Math.sin(3*i);
          _m[0].makeRotationZ(angle + (i%2 ? Math.PI : 0) + jitter)
            .scale(_v.s.set(1,1+jitter,1)).setPosition(Math.sin(angle)*r,-Math.cos(angle)*r,.12);
          cells.setMatrixAt(i,_m[0]);
        }
        cells.frustumCulled = false;
        fol.add(cells);
      }
      // Влажен срез на колоида с вълнообразен менискус по епитела.
      const col = root.getObjectByName("cyto").material.clone();
      col.color.copy(lin(T,0xd6939d)); col.roughness=.42;
      const mesh = new T.PlaneGeometry(1,1,80,18), p = mesh.attributes.position;
      for (let i=0;i<p.count;i++) {
        const a = p.getX(i)*1.96, r = RI-6*(p.getY(i)+.5);
        p.setXYZ(i,r*Math.sin(a),-r*Math.cos(a),-.24+.08*Math.sin(22*a+r)+.21*Math.exp(r-RI));
      }
      mesh.computeVertexNormals();
      fol.add(new T.Mesh(mesh,col));
    });
  }

  // =====================================================================================
  // НИВО ФОЛИКУЛ (1 единица = 10 µm): колоид Ø 160 µm, кубичен епител ≈13 µm, капиляри; разрез отпред
  // =====================================================================================
  const RI = 8, HC = 1.3, ZW = 0.5;
  const sy = (x, r) => -Math.sqrt(Math.max(0, r * r - x * x));
  function buildFol(ctx, T, G) {
    const S = lvl(ctx, G, "fol", 0.3), real = ctx.real;
    // Капиляр по базалната повърхност, вход вляво и изход вдясно.
    const rc = RI + HC + 0.44, cap = [[[-5.4,-8.2,0],[-2.7,-9.36,0],[0,-rc,0],[2.7,-9.36,0],[5.4,-8.2,0]]];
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
    protInst(ctx, T, S, rec, COL.tsh, 0.52, "m/mol/hpaxis_tshr.txt", { seed: 4, ro: 5, em: 0.15 });
    const sites = rec.map(r => ({ p: r.p.clone().addScaledVector(r.n, 0.26), n: r.n }));
    ctx.fAb = protInst(ctx, T, S, sites, COL.ab, 0.42, "m/mol/igg.txt", { seed: 9, ro: 5, em: 0.17 });
    protInst(ctx, T, S, [bS(xN, RB)], COL.na, 0.47, "m/mol/hpaxis_nis.txt", { seed: 6, ro: 5, em: 0.15 });
    protInst(ctx, T, S, [aS(xP, RI)], COL.iod, 0.58, "m/mol/hpaxis_pen.txt", { seed: 7, ro: 5, em: 0.2 });
    protInst(ctx, T, S, [aS(xT, RI)], COL.tpo, 0.43, null, { seed: 8, ro: 5, em: 0.15 });
    const lys = new T.Mesh(lumpy(T, 0.24, ...LY, 3, 1, 0.9, 1, 0.08, 18),
      physMat(T, COL.lyso, { roughness: 0.45, emissive: lin(T, COL.lyso), emissiveIntensity: 0.15 }, real));
    S.add(lys);
    const tg = [], R = RNG(61);
    for (let j = 0; j < 9; j++) {
      const x = xT + (j - 4) * 0.56, y = j === 4 ? -7.56 : sy(x, RI) + 0.72 + R() * 0.75;
      tg.push(slot(T, [x, y, ZW], [R() - 0.5, 1, R() - 0.5]));
    }
    protInst(ctx, T, S, tg, COL.tg, 0.69, "m/mol/tg_x.txt", { seed: 10, sx: 1.3, sy: 0.8, ro: 5 });
    ctx.fsT = stream(ctx.fp.tsh, sites.map(r => mkPath(T, [r.p.clone().add(new T.Vector3(-0.68,-0.26,0.1)), r.p])),
      16, { size: 0.145, jit: 0.06, seed: 3 });
    ctx.fIon = mkPath(T, [[xN-0.28,yb-0.64,0.5],[xN,yb,0.86],[xN-0.06,yb+0.58,0.58],
      [xP,ya,0.89],[xP+0.18,ya+0.28,0.65],[xT,-7.8,0.7],[xT,-7.54,0.7]], 48);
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
    const n = S.iodf > 0 ? 6 : 0, speed = 0.32 * S.G * S.iodf * Math.min(1, S.V/15);
    ctx.ionsPerSecond = n * speed;
    ctx.fPhase = (ctx.fPhase + dt * speed) % 1;
    for (let j = 0; j < n; j++) {
      const u = (ctx.fPhase + j / n) % 1, v = pathAt(ctx.fIon, u, _v[2]);
      const fade = Math.min(1, 12 * u, 12 * (1 - u));
      put(P.io, v, 0.085 * fade);
      if (u < 0.4) {
        const size = 0.057 * Math.min(fade, (0.4 - u) * 18);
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
    const hel = ph => { const p = []; for (let s = 0; s <= 60; s++) { const x = -2.6 + s / 60 * 5.2, a = x * 4.8 + ph; p.push([x, NC[1] - 0.35 + 0.28 * Math.cos(a), 1.86 + 0.28 * Math.sin(a)]); } return tube(T, p, 0.09, 120, 6); };
    S.add(new T.Mesh(merge(T, [hel(0), hel(2.2)]), physMat(T, COL.dna, { roughness: 0.45 }, real)));
    const TRp = [0.15, NC[1] + 0.25, 2.05];
    ctx.trxM = protInst(ctx,T,S,[slot(T,TRp,[0,1,0])],COL.trx,2.2,"m/mol/hpaxis_tr.txt").material;
    // ER с дейодиназа
    const DI = [[-5.6, 3.6, 0.3], [-1.6, 3.7, 0.2]];
    protInst(ctx, T, S, DI.map(p => slot(T, p, [0, 1, 0])), COL.dio, 0.85, null, { seed: 5, sx: 1, sy: 0.9, sz: 1, em: 0.15 });
    // MCT8 и Na⁺/K⁺-ATP-аза в мембраната
    const mc = MA.map(f => memP(T, f * Math.PI)); protInst(ctx, T, S, mc, COL.mct, 1.0, null, { mem: true, seed: 6, sx: 0.8, sy: 1.1, em: 0.08 });
    const ns = []; for (let s = 0; s < 12; s++) { const f = [0.3, 0.68, 0.36, 0.53, 0.25, 0.74, 0.41, 0.66, 0.2, 0.79, 0.33, 0.71][s]; ns.push(memP(T, f * Math.PI)); }
    ctx.nkM = protInst(ctx, T, S, ns, COL.nka, 1.3, "m/mol/cm_nka_x.txt", { mem: true, seed: 7, dy: -0.25, em: 0.1 }); ctx.nkN = ns.length;
    // частици: T₄/T₃ отвън → MCT8; T₄ → дейодиназа; T₃ → ядро → TR; иРНК → ER (рибозоми)
    const mA = mc[0].p, mB = mc[1].p;
    ctx.gp = { t4: pool(T, S, molGeo(T, "t4"), pmat(T, COL.t4, { emissiveIntensity: 0.22 }), 30, 5), t3: pool(T, S, molGeo(T, "t3"), pmat(T, COL.t3, { emissiveIntensity: 0.28 }), 40, 5),
      rna: pool(T, S, merge(T, [sph(T, 0.3, -0.5, 0, 0, 6), sph(T, 0.3, -0.17, 0.12, 0, 6), sph(T, 0.3, 0.17, -0.08, 0, 6), sph(T, 0.3, 0.5, 0.1, 0, 6)]), pmat(T, COL.mrna, { emissiveIntensity: 0.25 }), 30, 5) };
    ctx.gs4 = stream(ctx.gp.t4, [mkPath(T, [[mA.x - 1.5, 11.5, 0.6], [mA.x, mA.y + 1.2, 0.4], [mA.x, mA.y - 1.0, 0.4], DI[1]], 30), mkPath(T, [[mB.x + 0.8, 11.5, 0.6], [mB.x, mB.y + 1.2, 0.4], [mB.x, mB.y - 1.0, 0.4], DI[0]], 30)], Math.round(30 * k), { size: 0.42, jit: 0.12, seed: 3 });
    ctx.gs3 = stream(ctx.gp.t3, [mkPath(T, [[mA.x + 1, 11.5, 0.6], [mA.x, mA.y + 1.2, 0.4], [mA.x, mA.y - 1.0, 0.5], [0.6, 2.0, 0.6], [TRp[0], TRp[1] + 0.6, 2.38]], 40), mkPath(T, [DI[1], [-0.5, 1.6, 1.6], [TRp[0], TRp[1] + 0.6, 2.38]], 30), mkPath(T, [DI[0], [-3.2, 1.5, 0.6], [-0.6, 0.6, 0.6], [TRp[0], TRp[1] + 0.6, 2.38]], 30)], Math.round(36 * k), { size: 0.44, jit: 0.1, seed: 4 });
    ctx.gsR = stream(ctx.gp.rna, [mkPath(T, [[0.4, NC[1] + 0.4, 1.96], [0.6, 1.5, 1.6], [1.6, 2.9, 0.5], [0.8, 3.4, 0.4]], 24), mkPath(T, [[-0.3, NC[1] + 0.4, 1.96], [-1.0, 1.6, 0.6], [-3.6, 2.8, 0.5]], 24), mkPath(T, [[0.6, NC[1] + 0.4, 0.6], [2.4, 1.4, 0.6], [5.5, 4.2, 0.5], [6.2, 5.4, 0.5]], 24)], 30, { size: 0.42, jit: 0.08, seed: 5 });
    const sc = scaleBar(T, 5, "5 µm", 0.7); if (sc) { sc.position.set(-7, -8.6, 1); S.add(sc); }
    ctx.gA = { mct: new T.Vector3(mA.x - 0.4, mA.y + 1.7, 0.5), dio: new T.Vector3(DI[0][0], DI[0][1] - 1.1, 0.5), nr: new T.Vector3(TRp[0], NC[1] - 1.9, 0.8), nka: ns[0].p.clone().add(new T.Vector3(1.4, 0.9, 0)), mit: new T.Vector3(5.8,-4.9,0) };
  }
  function updTgt(ctx, S, dt, t) {
    const E = clamp(S.E, 0, 5), P = ctx.gp;
    ctx.trxM.emissiveIntensity = 0.04 + 0.2 * E;
    ctx.nkM.count = Math.min(ctx.nkN, Math.max(0, Math.round(4.6 * E)));
    runS(ctx.gs4, 10 * clamp(S.fT4 / 16, 0, 4), 0.19, dt, t); runS(ctx.gs3, 9 * clamp(S.fT3 / 5, 0, 4) + 4 * clamp(S.fT4 / 16, 0, 3), 0.19, dt, t); runS(ctx.gsR, 7 * E, 0.18, dt, t);
    for (const key in P) endP(P[key]);
  }

  // ---------- камера по етапи [x, y, z, r, th, phi] ----------
  const FOC = [[0, 0, 0, 9.1, 0.02, 1.54], [0, -0.1, 0, 8.65, 0.67, 1.52], [0.2, -1.1, 0, 9.7, 0.28, 1.42], [0, -0.32, 0, 8.05, 0.17, 1.45],
    [0, -2.5, 0.15, 2.44, 0.08, 1.42], [0, 0.45, 0, 8.4, 0.22, 1.46], [0, 0, 0, 9.1, 0.07, 1.49]];
  const PH = [1, .8, .83, .84, .93, 1.04, 1.05];
  const narrow = () => typeof matchMedia === "function" && matchMedia("(max-width:700px)").matches;

  // ---------- изграждане ----------
  function build(G, T, ctx, H) {
    H.ctx = ctx; ctx.H = H; ctx.T = T; ctx.dead = false; ctx.real = isReal(); ctx.low = LOW(); ctx.small = narrow(); tmp(T); ctx.LV = {}; ctx.si = -1; ctx.zt = 1; ctx.t = 0;
    for (const o of G.scene.children.slice()) {
      if (o.isDirectionalLight) G.scene.remove(o);
      else if (o.isLight) o.intensity *= .68;
    }
    ORG.env(G);
    G.ren.toneMappingExposure = ctx.real ? .81 : .88;
    buildPortal(ctx, T, G); buildPit(ctx, T, G); buildThy(ctx, T, G); buildFol(ctx, T, G); buildTgt(ctx, T, G); buildAxis(ctx, T, G); buildEffect(ctx, T, G); buildCells(ctx,T);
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
    V.p = s.p; V.t = s.t || 0; V.trab = s.p.trab; V.dest = s.p.dest; V.levo = s.p.levo;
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
      portal.scale.setScalar(axis ? (ctx.small ? .178 : .205) : .21);
      portal.position.set(axis && !ctx.small ? -2.58 : 0, axis && ctx.small ? 2.18 : 0, 0);
    }
    ctx.axis.cv.style.display = axis ? "" : "none";
    const wrap = ctx.G.cv.parentElement;
    ORG.credit(wrap,[axis || i===1 ? "hpaxis_pit" : i===3 || i===6 ? "hpaxis_thy" : "hpaxis_cell"]);
    const credit = wrap.querySelector(".credit3d.org");
    const place = (el, px) => {
      el.style.cssText = "top:auto!important;left:6px!important;right:auto!important;bottom:" + px +
        "px!important;max-width:96%!important;pointer-events:auto!important;font-size:9px!important";
    };
    place(credit, i===6 ? 24 : 5);
    if (ctx.effect.credit) {
      place(ctx.effect.credit,5);
      if (isEN() && ctx.effect.credit.firstChild.nodeType === 3) ctx.effect.credit.firstChild.textContent = "3D heart · ";
      ctx.effect.credit.style.display = i===6 ? "" : "none";
    }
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
    track(ctx, S);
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
      label(ctx, trh(ctx,S),ctx.LV.portal.S,ctx.pA.me);
      label(ctx, TT(LB.pit),ctx.LV.portal.S,ctx.pA.ant);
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
      if (ctx.axis) ctx.axis.cv.remove();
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
