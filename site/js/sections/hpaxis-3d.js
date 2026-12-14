/* ===== hpaxis: 3D — ос хипоталамус – хипофиза – щитовидна жлеза. САМО рендерира getState(); не смята физиология. =====
   Един 3D прозорец, плавен зуум между нива, всяко в свой мащаб:
     глава и шия (MakeHuman CC0, m/patient.txt, седнала поза със стол; мозък ORG "brain", CC BY; трахея BodyParts3D m/bp_airway.txt,
     © DBCLS CC BY-SA 2.1 JP) → срединно възвишение, стъбло и хипофиза (1 ед. = 1 mm) → тиреотроф (1 ед. = 1 µm) → щитовидна жлеза
     пред трахеята (1 ед. = 1 cm) → фоликул (1 ед. = 10 µm) → клетка-мишена (1 ед. = 1 µm) → цялото тяло (сърце от ЕКГ, makeRealHeart).
   PDB („Реалистичен“): GPCR (gpcr_r, модел на TRH рецептора), тиреоглобулин 6SCJ (tg_x), IgG (igg), Na⁺/K⁺-ATP-аза (cm_nka_x).
   Процедурни (липсват в m/mol): TSHR 7T9I, NIS 7UV0, пендрин 7WL2, TPO, дейодиназа 4TR3, TR–RXR 2NLL, MCT8. Молекулите не са в мащаб.
   Мапване (spec.visual_map): TRH → частици в порталните вени, светене на хипоталамуса; TSH → брой ∝ log₁₀(1+TSH), светене на хипофизата;
     F → дебелина на дъгата ⊖, светене на ядрото на тиреотрофа; V → мащаб (V/15)^⅓; trab → IgG; dest → бледа тъкан и лимфоцити;
     iodf → I⁻ през NIS; sec4 → ендоцитоза и поток T₄/T₃; E → TR–RXR, брой NKA и митохондрии; BMR → топлинна аура; HR → сърце; levo → таблетка.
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
    trach: 0xadb5bd, ab: 0xae3ec9, lym: 0x868e96, heat: 0xe8590c, heart: 0xe03131, brain: 0xd9a3a3, ant: 0xb06a78, post: 0xc9a6ad,
    na: 0xf76707, iod: 0x5f3dc4, tg: 0xe64980, coll: 0xfcc2d7, tpo: 0xa61e4d, lyso: 0x862e9c, mct: 0x868e96, trx: 0x9c36b5, mrna: 0x4c6ef5,
    nka: 0xc2566b, mito: 0xa8475c, pill: 0xadb5bd, cell: 0xd4919b, nuc: 0x6a3d73, rbc: 0x9e1b22, dna: 0xc9a6d9, pale: 0xe2b8bf
  };
  const hx = c => "#" + c.toString(16).padStart(6, "0");

  // ---------- текстове ----------
  const TX = {
    title: L("Оста хипоталамус – хипофиза – щитовидна жлеза", "Hypothalamic–pituitary–thyroid axis"),
    intro: L("Зуум от главата до фоликула и клетката-мишена и обратно до тялото. Модели: тяло MakeHuman (CC0), мозък (CC BY), трахея BodyParts3D (© DBCLS, CC BY-SA 2.1 JP), сърце от ЕКГ (CC BY). PDB: GPCR (модел на TRH рецептора), тиреоглобулин 6SCJ, IgG, Na⁺/K⁺-ATP-аза. TSHR, NIS, пендрин, TPO, дейодиназа, MCT8 и TR–RXR са схематични. Молекулите не са в мащаб.",
      "A zoom from the head to the follicle and the target cell and back to the body. Models: MakeHuman body (CC0), brain (CC BY), BodyParts3D trachea (© DBCLS, CC BY-SA 2.1 JP), heart from the ECG topic (CC BY). PDB: GPCR (model of the TRH receptor), thyroglobulin 6SCJ, IgG, Na⁺/K⁺-ATPase. TSHR, NIS, pendrin, TPO, deiodinase, MCT8 and TR–RXR are schematic. Molecules are not to scale."),
    introS: L("Опростен изглед: същите нива със схематични белтъци (без PDB), без отражения от среда.", "Simplified view: the same levels with schematic proteins (no PDB), without environment reflections."),
    load: L("Зареждане на модела…", "Loading the model…")
  };
  const SD = [
    ["Оста: три етажа и обратна връзка", "The axis: three levels and feedback", "Оста", "Axis", "1",
      "<b>Хипоталамусът</b> отделя TRH, <b>хипофизата</b> — TSH, <b>щитовидната жлеза</b> — T₄ и T₃. Свободните хормони се връщат с кръвта и потискат горните два етажа: <b>отрицателна обратна връзка</b>.",
      "The <b>hypothalamus</b> releases TRH, the <b>pituitary</b> TSH, the <b>thyroid</b> T₄ and T₃. The free hormones return in the blood and inhibit the two upper levels: <b>negative feedback</b>."],
    ["TRH по порталните съдове", "TRH travels in the portal vessels", "TRH", "TRH", "2",
      "Неврони в хипоталамуса (главно паравентрикуларното ядро) отделят <b>TRH</b> в капилярите на срединното възвишение. <b>Порталните вени</b> по стъблото го носят направо до предния дял, без да се разрежда в общата кръв. Ниският T₄ усилва потока.",
      "Hypothalamic neurons (mainly the paraventricular nucleus) release <b>TRH</b> into capillaries of the median eminence. <b>Portal veins</b> along the stalk carry it straight to the anterior lobe, undiluted by the general circulation. Low T₄ increases the flow."],
    ["Тиреотроф: TSH и спирачката T₃", "Thyrotroph: TSH and the T₃ brake", "Тиреотроф", "Thyrotroph", "3",
      "TRH се свързва с рецептора си (G<sub>q</sub>) и <b>тиреотрофът</b> отделя <b>TSH</b>. T₄ влиза в клетката, дейодиназа тип 2 го превръща в T₃, а T₃ в ядрото потиска гена за TSH. Удвоен свободен T₄ сваля TSH около 100 пъти.",
      "TRH binds its receptor (G<sub>q</sub>) and the <b>thyrotroph</b> releases <b>TSH</b>. T₄ enters the cell, type 2 deiodinase converts it to T₃, and nuclear T₃ represses the TSH gene. Doubling free T₄ lowers TSH about 100-fold."],
    ["Щитовидната жлеза расте с TSH", "The thyroid grows with TSH", "Жлеза", "Gland", "4",
      "Два дяла и провлак пред трахеята. <b>TSH</b> ускорява синтеза и кара клетките да растат: дълго висок TSH дава <b>гуша</b>. Антителата при Базедова болест стимулират същия рецептор. При Хашимото лимфоцити разрушават фоликулите; без TSH жлезата атрофира.",
      "Two lobes and an isthmus in front of the trachea. <b>TSH</b> speeds synthesis and makes cells grow: long-lasting high TSH gives a <b>goitre</b>. Graves antibodies stimulate the same receptor. In Hashimoto lymphocytes destroy follicles; without TSH the gland atrophies."],
    ["Фоликул: йод + тиреоглобулин → T₄", "Follicle: iodine + thyroglobulin → T₄", "Фоликул", "Follicle", "5",
      "TSH → cAMP. <b>NIS</b> внася 2 Na⁺ + 1 I⁻ (×30), <b>пендринът</b> изнася I⁻ в колоида. <b>TPO</b> йодира тирозините на тиреоглобулина и ги спряга в T₄ и T₃. Капка колоид се поглъща, лизозомата отделя ≈93 % T₄ и 7 % T₃ в капиляра.",
      "TSH → cAMP. <b>NIS</b> brings in 2 Na⁺ + 1 I⁻ (×30), <b>pendrin</b> exports I⁻ into the colloid. <b>TPO</b> iodinates thyroglobulin tyrosines and couples them into T₄ and T₃. A colloid droplet is taken up and the lysosome releases ≈93 % T₄ and 7 % T₃ into the capillary."],
    ["Клетка-мишена: T₃ включва гени", "Target cell: T₃ switches on genes", "Мишена", "Target", "6",
      "T₄ и T₃ влизат с преносител (MCT8). <b>Дейодиназата</b> откъсва един йод: T₄ → T₃. T₃ се свързва с <b>ядрения рецептор</b>, който стои върху ДНК с RXR. Следват иРНК, нови <b>Na⁺/K⁺-ATP-ази</b> и митохондрии: кислородът и топлината растат.",
      "T₄ and T₃ enter via a transporter (MCT8). <b>Deiodinase</b> removes one iodine: T₄ → T₃. T₃ binds the <b>nuclear receptor</b>, which sits on DNA with RXR. Then come mRNA, new <b>Na⁺/K⁺-ATPases</b> and mitochondria: oxygen use and heat rise."],
    ["Тялото: обмяна, пулс, обратна връзка", "Whole body: metabolism, pulse, feedback", "Тяло", "Body", "7",
      "T₃ вдига <b>основната обмяна</b> (до +60–100 % при излишък, до −40–50 % при липса) и <b>пулса</b>. Свободните T₄ и T₃ затварят кръга към хипофизата. Таблетката <b>левотироксин</b> влиза в същия кръг: TSH пада, а собствената жлеза се смалява.",
      "T₃ raises the <b>basal metabolic rate</b> (up to +60–100 % in excess, down to −40–50 % in deficiency) and the <b>heart rate</b>. Free T₄ and T₃ close the loop to the pituitary. A <b>levothyroxine</b> tablet enters the same loop: TSH falls and the own gland shrinks."]
  ];
  const STG = SD.map(a => { L(a[0], a[1]); L(a[2], a[3]); L(a[5], a[6]); EN["#. " + a[0]] = "#. " + a[1]; EN[a[4] + ". " + a[0]] = a[4] + ". " + a[1]; EN[a[4] + ". " + a[2]] = a[4] + ". " + a[3]; EN["<span>" + a[4] + "</span>" + a[2]] = "<span>" + a[4] + "</span>" + a[3]; return { t: a[0], short: a[2], badge: a[4], d: a[5] }; });
  const LVL = ["body", "portal", "pit", "thy", "fol", "tgt", "body"];
  const DEPTH = { body: 0, portal: 1, thy: 1, pit: 2, fol: 2, tgt: 3 };

  // ---------- легенда по етап (3–7 реда; само цветовете в кадъра) ----------
  const LR = {
    trh: [hx(COL.trh), "TRH"], tsh: [hx(COL.tsh), "TSH"], t4: [hx(COL.t4), "T₄"], t3: [hx(COL.t3), "T₃"], t43: [hx(COL.t4), L("T₄ и T₃", "T₄ and T₃")],
    t4d: [hx(COL.t4), L("T₄ (T₃ — по-тъмен)", "T₄ (T₃ darker)")],
    thy: [hx(COL.thy), L("щитовидна жлеза", "thyroid"), "box"], thyT: [hx(COL.thy), L("щитовидна тъкан", "thyroid tissue"), "box"],
    heat: [hx(COL.heat), L("топлина (обмяна)", "heat (metabolism)")], heart: [hx(COL.heart), L("сърце", "heart"), "box"],
    brain: [hx(COL.brain), L("мозък, хипоталамус", "brain, hypothalamus"), "box"], pill: [hx(COL.pill), L("левотироксин", "levothyroxine"), "box"],
    port: [hx(COL.port), L("портални съдове", "portal vessels"), "box"], neur: [hx(COL.brain), L("нервна тъкан", "neural tissue"), "box"],
    ant: [hx(COL.ant), L("преден дял", "anterior lobe"), "box"], post: [hx(COL.post), L("заден дял", "posterior lobe"), "box"],
    trhR: [hx(COL.trhR), L("TRH рецептор", "TRH receptor"), "box"], dio: [hx(COL.dio), L("дейодиназа", "deiodinase"), "box"],
    trach: [hx(COL.trach), L("трахея и ларинкс", "trachea and larynx"), "box"], ab: [hx(COL.ab), L("антитела (TRAb)", "antibodies (TRAb)"), "box"],
    lym: [hx(COL.lym), L("лимфоцити", "lymphocytes")], art: [hx(COL.art), L("артерии и вени", "arteries and veins"), "box"],
    tshR: [hx(COL.tsh), L("TSH / рецептор", "TSH / receptor")], na: [hx(COL.na), "Na⁺ / NIS"], iod: [hx(COL.iod), L("I⁻ / пендрин", "I⁻ / pendrin")],
    tg: [hx(COL.tg), L("колоид, тиреоглобулин", "colloid, thyroglobulin"), "box"], tpo: [hx(COL.tpo), "TPO", "box"], lyso: [hx(COL.lyso), L("лизозома", "lysosome"), "box"],
    mct: [hx(COL.mct), L("MCT8 (преносител)", "MCT8 (transporter)"), "box"], trx: [hx(COL.trx), L("TR–RXR върху ДНК", "TR–RXR on DNA"), "box"],
    mrna: [hx(COL.mrna), L("иРНК", "mRNA")], nka: [hx(COL.nka), L("Na⁺/K⁺-ATP-аза", "Na⁺/K⁺-ATPase"), "box"], mito: [hx(COL.mito), L("митохондрии", "mitochondria"), "box"]
  };
  Object.keys(LR).forEach(k => { const [c, l, sh] = LR[k], i = `<i class="${sh || "dot"}" style="background:${c}"></i>`; if (EN[l]) EN[i + l] = i + EN[l]; });
  const LEGS = [["trh", "tsh", "t4", "thy", "brain", "trach"], ["trh", "tsh", "port", "neur", "ant", "post"], ["trh", "trhR", "tsh", "t4", "t3", "dio", "port"],
    ["thyT", "trach", "tsh", "t43", "ab", "lym", "art"], ["tshR", "na", "iod", "tg", "tpo", "lyso", "t4d"], ["t4d", "mct", "dio", "trx", "mrna", "nka", "mito"], ["tsh", "t4", "thy", "heat", "heart", "pill"]];
  const legRows = i => LEGS[i].map(k => LR[k]);
  const LB = {
    hyp: L("хипоталамус", "hypothalamus"), pit: L("хипофиза", "pituitary"), thy: L("щитовидна жлеза", "thyroid"), fb: L("обратна връзка ⊖", "feedback ⊖"),
    me: L("срединно възвишение", "median eminence"), pv: L("портални вени", "portal veins"), ant: L("преден дял", "anterior lobe"),
    tro: L("тиреотроф", "thyrotroph"), gr: L("TSH гранули", "TSH granules"), t3n: L("T₃ в ядрото", "T₃ in nucleus"), cap: L("капиляр", "capillary"),
    rl: L("десен дял", "right lobe"), ist: L("провлак", "isthmus"), tr: L("трахея", "trachea"), abs: L("антитела", "antibodies"),
    pen: L("пендрин", "pendrin"), col: L("колоид", "colloid"), lys: L("лизозома", "lysosome"),
    dio: L("дейодиназа", "deiodinase"), nr: L("ядрен рецептор", "nuclear receptor"), nka: L("Na⁺/K⁺-помпа", "Na⁺/K⁺ pump"), mit: L("митохондрий", "mitochondrion"),
    bmr: L("основна обмяна", "metabolic rate"), hrt: L("сърце", "heart"), levo: L("левотироксин", "levothyroxine")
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
      const g = new T.LatheGeometry(pr, 16); g.computeVertexNormals(); return g; }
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
  function trachMat(T, real) {
    const m = physMat(T, 0x8d939b, { roughness: 0.55, clearcoat: real ? 0.3 : 0, clearcoatRoughness: 0.35, envMapIntensity: 0.5, side: T.DoubleSide }, real);
    m.onBeforeCompile = sh => { sh.vertexShader = sh.vertexShader.replace("#include <common>", "#include <common>\nvarying vec3 vOP;").replace("#include <begin_vertex>", "#include <begin_vertex>\nvOP=position;");
      sh.fragmentShader = sh.fragmentShader.replace("#include <common>", "#include <common>\nvarying vec3 vOP;").replace("#include <color_fragment>", "#include <color_fragment>\n{float r=smoothstep(-0.35,0.35,sin(vOP.y*15.7));diffuseColor.rgb*=mix(vec3(0.78,0.66,0.68),vec3(1.0),r*step(vOP.y,1.3)+step(1.3,vOP.y));}"); };
    return m;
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
    N.gl.scale.setScalar(clamp(Math.cbrt(Math.max(0.3, S.V) / 15), 0.3, 1.9));
    N.m.color.copy(N.base).lerp(N.pale, clamp(S.dest / 100, 0, 1) * 0.75);
  }

  // =====================================================================================
  // НИВО ТЯЛО (1 единица = 1 m × 3; седнала поза, лице към +z; лявото на пациента е +x)
  // =====================================================================================
  const BS = 3;
  function buildBody(ctx, T, G) {
    const g = new T.Group(); g.name = "lvBody"; G.scene.add(g);
    const R = new T.Group(); R.scale.setScalar(BS); R.position.set(0, -0.19 * BS, -0.18 * BS); g.add(R); ctx.bR = R; ctx.LV.body = { g, S: R, base: 1 };
    const k = ctx.low ? 0.55 : 1; ctx.bk = k;
    ctx.bp = {
      trh: pool(T, R, molGeo(T, "trh"), pmat(T, COL.trh, { emissiveIntensity: 0.3 }), 30, 1), tsh: pool(T, R, molGeo(T, "tsh"), pmat(T, COL.tsh, { emissiveIntensity: 0.25 }), 50, 1),
      t4: pool(T, R, molGeo(T, "t4"), pmat(T, COL.t4, { emissiveIntensity: 0.2 }), 120, 1), heat: pool(T, R, new T.SphereGeometry(1, 10, 8), glowMat(T, COL.heat, 0.07), Math.round(150 * k), 5)
    };
    const N = ctx.bN = buildNeck(ctx, T, R); N.g.position.set(0, YI, 0.047); N.g.scale.setScalar(0.01);
    // таблетка левотироксин (≈7 mm) в стомаха
    const pill = new T.Mesh(new T.CylinderGeometry(0.0036, 0.0036, 0.0022, 24), physMat(T, COL.pill, { roughness: 0.6 }, ctx.real)); pill.visible = false; pill.renderOrder = 1; R.add(pill); ctx.pill = pill;
    ld(ctx, T, "m/patient.txt").then(geo => { if (geo) onBody(ctx, T, geo); }).catch(e => { if (!ctx.dead) console.warn("hpaxis-3d: body", e && e.message); });
  }
  function skinShader(m, U) {
    m.onBeforeCompile = sh => { sh.uniforms.uOp = U.uOp; sh.fragmentShader = sh.fragmentShader.replace("#include <common>", "#include <common>\nuniform float uOp;")
      .replace("#include <dithering_fragment>", "#include <dithering_fragment>\n{float fr=pow(1.0-abs(dot(normalize(vNormal),normalize(vViewPosition))),1.7);gl_FragColor.a=mix(uOp,0.96,fr);}"); };
  }
  function onBody(ctx, T, g) {
    if (ctx.dead) return; const R = ctx.bR, real = ctx.real;
    g.computeVertexNormals(); const P = g.attributes.position.array, n = P.length / 3;
    let top = -9, zNF = -9, zB = 9, zF = -9;
    for (let i = 0; i < n; i++) { const x = P[3 * i], y = P[3 * i + 1], z = P[3 * i + 2]; if (y > top) top = y;
      if (Math.abs(x) < 0.02 && Math.abs(y - YI) < 0.005 && z > zNF) zNF = z;
      if (Math.abs(x) < 0.03 && y > 0.83 && y < 0.87) { if (z < zB) zB = z; if (z > zF) zF = z; } }
    if (zNF < -1) zNF = 0.058; if (zB > 1) { zB = -0.09; zF = 0.115; }
    const zG = ctx.zG = zNF - 0.011; ctx.bN.g.position.set(0, YI, zG);
    const axZ = y0 => { let a = 9, b = -9; for (let i = 0; i < n; i++) { const x = P[3 * i], y = P[3 * i + 1], z = P[3 * i + 2]; if (Math.abs(x) < 0.07 && Math.abs(y - y0) < 0.012) { if (z < a) a = z; if (z > b) b = z; } } return a < b ? (a + b) / 2 : 0; };
    const z36 = axZ(0.36);
    // --- кожа: полупрозрачна по Френел ---
    const U = ctx.skinU = { uOp: { value: 0.2 } };
    const pre = new T.Mesh(g, new T.MeshBasicMaterial({ colorWrite: false, depthWrite: true, transparent: true, polygonOffset: true, polygonOffsetFactor: 1, polygonOffsetUnits: 2 })); pre.renderOrder = 2.5; R.add(pre);
    const sm = real ? new T.MeshPhysicalMaterial({ vertexColors: true, roughness: 0.56, clearcoat: ctx.low ? 0 : 0.14, clearcoatRoughness: 0.5, envMapIntensity: 0.5, transparent: true, depthWrite: true })
      : new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.8, envMapIntensity: 0.2, transparent: true, depthWrite: true });
    skinShader(sm, U); sm.depthFunc = T.LessEqualDepth; const skin = new T.Mesh(g, sm); skin.renderOrder = 3; R.add(skin);
    // --- стол: моделът е в седнала поза ---
    {
      let yb = 9, yf = 9, zb = 9, zk = -9;
      for (let i = 0; i < n; i++) { const x = P[3 * i], y = P[3 * i + 1], z = P[3 * i + 2];
        if (y < yf) yf = y;
        if (Math.abs(x) < 0.2 && z > -0.16 && z < 0.14 && y < 0.15 && y < yb) yb = y;
        if (Math.abs(x) < 0.12 && y > 0.2 && y < 0.45 && z < zb) zb = z;
        if (Math.abs(x) < 0.25 && y > -0.05 && y < 0.25 && z > zk) zk = z; }
      const z0 = zb - 0.02, z1 = Math.min(zk - 0.05, z0 + 0.48), wS = 0.48, tS = 0.045, yS = yb - 0.004;
      const rr = (w, h, r) => { const s = new T.Shape(), x = -w / 2, y = -h / 2; s.moveTo(x + r, y); s.lineTo(x + w - r, y); s.quadraticCurveTo(x + w, y, x + w, y + r); s.lineTo(x + w, y + h - r); s.quadraticCurveTo(x + w, y + h, x + w - r, y + h); s.lineTo(x + r, y + h); s.quadraticCurveTo(x, y + h, x, y + h - r); s.lineTo(x, y + r); s.quadraticCurveTo(x, y, x + r, y); return s; };
      const ex = { depth: tS, bevelEnabled: true, bevelThickness: 0.012, bevelSize: 0.012, bevelSegments: 3, curveSegments: 6 };
      const cm = physMat(T, 0x3d4248, { roughness: 0.78 }, real), lm = physMat(T, 0x9aa1a8, { roughness: 0.32, metalness: 0.85 }, real), ch = new T.Group();
      const seat = new T.Mesh(new T.ExtrudeGeometry(rr(wS, z1 - z0, 0.05), ex), cm); seat.rotation.x = Math.PI / 2; seat.position.set(0, yS, (z0 + z1) / 2); ch.add(seat);
      const bH = 0.42, back = new T.Mesh(new T.ExtrudeGeometry(rr(wS * 0.92, bH, 0.05), Object.assign({}, ex, { depth: 0.035 })), cm); back.position.set(0, yS + 0.06 + bH / 2, z0 - 0.07); back.rotation.x = -0.12; ch.add(back);
      const lg = new T.CylinderGeometry(0.013, 0.011, 1, 12), hL = yS - tS - yf;
      [[-1, z0 + 0.04], [1, z0 + 0.04], [-1, z1 - 0.04], [1, z1 - 0.04]].forEach(([sx, z]) => { const l = new T.Mesh(lg, lm); l.scale.y = hL; l.position.set(sx * (wS / 2 - 0.04), yf + hL / 2, z); ch.add(l); });
      [-1, 1].forEach(sx => { const p = new T.Mesh(lg, lm); p.scale.y = 0.5; p.position.set(sx * (wS / 2 - 0.06), yS + 0.18, z0 - 0.055); ch.add(p); });
      ch.traverse(o => { if (o.isMesh) o.renderOrder = 1; }); R.add(ch); ctx.chair = ch;
    }
    // --- мозък в черепа; хипоталамус и хипофиза от геометрията му ---
    const head = { top, zB, zF };
    const fin = (Hp) => { if (!ctx.dead) bodyAxis(ctx, T, Hp); };
    const fallback = () => { const m = new T.Mesh(lumpy(T, 1, 0, 0.84, (zB + zF) / 2 - 0.006, 3, 0.068, 0.06, 0.08, 0.05), shellMat(T, COL.brain, 0.2, {}, real)); m.renderOrder = 1.2; R.add(m); fin(new T.Vector3(0, 0.79, (zB + zF) / 2 + 0.012)); };
    if (window.ORG && ORG.load) {
      ORG.load("brain", { transparent: true, opacity: real ? 0.3 : 0.34, clearcoat: 0.3 }).then(o => {
        if (ctx.dead) { if (o.userData.dispose) o.userData.dispose(); return; }
        fin(placeBrain(ctx, T, R, o, head)); orgUse(ctx, "body", "brain");
      }).catch(e => { if (!ctx.dead) { console.warn("hpaxis-3d: brain", e && e.message); fallback(); } });
    } else fallback();
    // --- сърце от ЕКГ (makeRealHeart), в рамката на тялото ---
    ctx.hrtC = new T.Vector3(0.02, 0.49, 0.03);
    if (typeof makeRealHeart === "function") makeRealHeart(ctx.G).then(Hh => {
      if (ctx.dead) return; const hw = new T.Group(); hw.position.copy(ctx.hrtC); const hs = 0.115 / 5.6; hw.scale.setScalar(hs); hw.rotation.set(-0.3, 0, 0.49); hw.add(Hh.root); R.add(hw); ctx.heart = hw; ctx.hs = hs;
      Hh.root.traverse(o => { if (o.isMesh) o.renderOrder = 0.8; });
      if (!ctx.real && ctx.G.scene.environment) { ctx.G.scene.environment.dispose(); ctx.G.scene.environment = null; }
    }).catch(e => { if (!(e && e.dead) && !ctx.dead) console.warn("hpaxis-3d: heart", e && e.message); });
    // --- пътища без мозъка: T₄ към сърцето, таблетка → кръв ---
    const zg = zG, st = new T.Vector3(0.062, 0.375, z36 + 0.035); ctx.pill.position.copy(st); ctx.pill.rotation.set(0.4, 0.3, 0.2);
    ctx.bPa = {
      heart: [mkPath(T, [[0.016, 0.632, zg - 0.008], [0.02, 0.6, zg - 0.03], [0.012, 0.56, 0.03], [0.02, 0.52, 0.04]], 40), mkPath(T, [[-0.016, 0.632, zg - 0.008], [-0.018, 0.6, zg - 0.03], [-0.004, 0.56, 0.025], [0.01, 0.52, 0.035]], 40)],
      levo: mkPath(T, [st.toArray(), [0.05, 0.4, z36 + 0.02], [0.03, 0.44, 0.03], [0.02, 0.48, 0.035]], 40)
    };
    ctx.bS = { heart: stream(ctx.bp.t4, ctx.bPa.heart, 30, { size: 0.0042, jit: 0.002, seed: 9 }), levo: stream(ctx.bp.t4, [ctx.bPa.levo], 24, { size: 0.0042, jit: 0.002, seed: 10 }) };
    // топлина: струйки от горната повърхност
    const Nn = g.attributes.normal.array, Rn = RNG(11), cand = [];
    for (let i = 0; i < n; i += 7) if (Nn[3 * i + 1] > 0.25 && P[3 * i + 1] > 0.05) cand.push(i);
    const NH = ctx.bp.heat.max, hs = new Float32Array(NH * 4);
    for (let k = 0; k < NH; k++) { const i = cand[Math.floor(Rn() * cand.length)] || 0; hs[4 * k] = P[3 * i]; hs[4 * k + 1] = P[3 * i + 1]; hs[4 * k + 2] = P[3 * i + 2]; hs[4 * k + 3] = Rn(); }
    ctx.heatSrc = hs;
    ctx.bA = Object.assign(ctx.bA || {}, { thy: new T.Vector3(0.0, YI - 0.008, zNF + 0.004), heat: new T.Vector3(-0.1, top + 0.03, 0.0), hrt: new T.Vector3(0.1, 0.47, 0.07), thy7: new T.Vector3(-0.07, YI + 0.012, zNF), pill: new T.Vector3(0.075, 0.37, z36 + 0.06) });
    if (ctx.msg) { ctx.msg.remove(); ctx.msg = null; }
  }
  // мозък: предната посока по мозъчния ствол (както в thermo-3d), после завъртане към +z и вписване в черепа
  function placeBrain(ctx, T, R, o, head) {
    const h = new T.Group(); h.add(o); h.rotation.y = 0.888; ORG.fit(h, 1);
    o.traverse(m => { if (m.isMesh) { m.material.depthWrite = false; m.renderOrder = 1.2; } });
    const B = new T.Group(); B.add(h); B.updateMatrixWorld(true);
    const pts = [], v = new T.Vector3();
    h.traverse(m => { if (!m.isMesh) return; m.updateMatrixWorld(true); const a = m.geometry.attributes.position, st = Math.max(1, Math.floor(a.count / 3000)); for (let i = 0; i < a.count; i += st) pts.push(v.fromBufferAttribute(a, i).applyMatrix4(m.matrixWorld).clone()); });
    let bb = new T.Box3().setFromPoints(pts); const Hh = bb.max.y - bb.min.y;
    let sx = 0, c = 0; pts.forEach(p => { if (p.y < bb.min.y + 0.2 * Hh) { sx += p.x; c++; } }); const xb = c ? sx / c : 0;
    if (xb < (bb.min.x + bb.max.x) / 2) { h.rotation.y += Math.PI; h.position.x = -h.position.x; h.position.z = -h.position.z; pts.forEach(p => { p.x = -p.x; p.z = -p.z; }); bb = new T.Box3().setFromPoints(pts); }
    const Lx = bb.max.x - bb.min.x, zc = (bb.min.z + bb.max.z) / 2, hxp = bb.min.x + 0.43 * Lx;
    let yv = 9; pts.forEach(p => { if (Math.abs(p.x - hxp) < 0.04 * Lx && Math.abs(p.z - zc) < 0.06 * Lx && p.y < yv && p.y > bb.min.y + 0.18 * Hh) yv = p.y; });
    if (yv > 8) yv = bb.min.y + 0.33 * Hh;
    const Hf = new T.Vector3(hxp, yv + 0.035 * Lx, zc);
    // B: anterior (−x) → +z; мащаб = 0,8 от дължината на главата
    const Lb = clamp(0.8 * (head.zF - head.zB), 0.14, 0.18), k = Lb / Lx; B.rotation.y = Math.PI / 2; B.scale.setScalar(k);
    const cy = (bb.min.y + bb.max.y) / 2, cz = (head.zB + head.zF) / 2 - 0.006, yTop = head.top - 0.014;
    // център на кутията в рамката на R: x' = z, z' = −x
    const ccx = (bb.min.x + bb.max.x) / 2;
    B.position.set(-k * zc, yTop - k * (bb.max.y - cy) - k * cy, cz + k * ccx);
    R.add(B); B.updateMatrixWorld(true);
    const Hp = new T.Vector3(k * Hf.z, k * Hf.y, -k * Hf.x).add(B.position);
    ctx.brain = B; return Hp;
  }
  function bodyAxis(ctx, T, H) {
    const R = ctx.bR, real = ctx.real, P = H.clone().add(new T.Vector3(0, -0.013, 0.004)), zg = ctx.zG || 0.047;
    ctx.hypM = new T.Mesh(lumpy(T, 0.0065, H.x, H.y, H.z, 5, 1.2, 0.8, 1.0, 0.08), physMat(T, COL.brain, { roughness: 0.45, emissive: lin(T, COL.trh), emissiveIntensity: 0.3 }, real)); ctx.hypM.renderOrder = 1; R.add(ctx.hypM);
    const pit = new T.Group(); pit.position.copy(P); R.add(pit);
    ctx.pitM = new T.Mesh(lumpy(T, 0.0048, 0, 0, 0.0016, 6, 1.25, 0.8, 0.85, 0.06), physMat(T, COL.ant, { roughness: 0.45, emissive: lin(T, COL.tsh), emissiveIntensity: 0.3 }, real)); pit.add(ctx.pitM);
    pit.add(new T.Mesh(lumpy(T, 0.0035, 0, 0.0004, -0.0034, 7, 1, 0.85, 0.8, 0.06), physMat(T, COL.post, { roughness: 0.5 }, real)));
    const stalk = new T.Mesh(tube(T, [[H.x, H.y - 0.004, H.z], [P.x, P.y + 0.005, P.z - 0.001], [P.x, P.y + 0.002, P.z - 0.002]], 0.0012, 8, 8), physMat(T, COL.post, { roughness: 0.5 }, real)); R.add(stalk);
    ctx.hypG = new T.Mesh(new T.SphereGeometry(0.013, 20, 14), glowMat(T, COL.trh, 0.12)); ctx.hypG.position.copy(H); ctx.hypG.renderOrder = 1.5; R.add(ctx.hypG);
    ctx.pitG = new T.Mesh(new T.SphereGeometry(0.011, 20, 14), glowMat(T, COL.tsh, 0.12)); ctx.pitG.position.copy(P); ctx.pitG.renderOrder = 1.5; R.add(ctx.pitG);
    // пътища: TRH (хипоталамус → хипофиза), TSH (хипофиза → вляво по шията → горни полюси), T₄ (жлеза → вдясно нагоре → хипофиза/хипоталамус)
    const tshP = s => mkPath(T, [P.toArray(), [P.x + s * 0.01, P.y - 0.02, P.z - 0.012], [s * 0.026, 0.735, -0.004], [s * 0.031, 0.69, zg - 0.022], [s * 0.021, 0.668, zg - 0.013]], 50);
    const fbPts = [[0.021, 0.645, zg - 0.011], [0.031, 0.69, zg - 0.026], [0.028, 0.74, -0.004], [P.x + 0.012, P.y - 0.02, P.z - 0.01], [P.x + 0.003, P.y - 0.002, P.z]];
    const fbL = [[-0.021, 0.645, zg - 0.011], [-0.031, 0.69, zg - 0.03], [-0.03, 0.74, -0.01], [H.x - 0.014, H.y - 0.02, H.z - 0.02], [H.x - 0.004, H.y, H.z - 0.004]];
    ctx.bPa.trh = mkPath(T, [H.toArray(), [H.x + 0.002, H.y - 0.007, H.z + 0.002], P.toArray()], 20);
    ctx.bPa.tsh = [tshP(-1), tshP(1)]; ctx.bPa.fb = [mkPath(T, fbPts, 50), mkPath(T, fbL, 50)];
    ctx.bS.trh = stream(ctx.bp.trh, [ctx.bPa.trh], 16, { size: 0.0032, jit: 0.0008, seed: 3 });
    ctx.bS.tsh = stream(ctx.bp.tsh, ctx.bPa.tsh, 40, { size: 0.0044, jit: 0.0015, seed: 4 });
    ctx.bS.fb = stream(ctx.bp.t4, ctx.bPa.fb, 50, { size: 0.0042, jit: 0.0012, seed: 5 });
    // дъга ⊖: полупрозрачна тръба по пътя на T₄ (дебелина ∝ F) + напречна черта при хипофизата
    const fm = physMat(T, COL.t4, { transparent: true, opacity: 0.22, depthWrite: false, roughness: 0.4, emissive: lin(T, COL.t4), emissiveIntensity: 0.35 }, real);
    ctx.fbT = dynTube(T, fbPts, 60, 10); const fbm = new T.Mesh(ctx.fbT.geo, fm); fbm.renderOrder = 1.6; R.add(fbm);
    const bar = new T.Mesh(new T.CylinderGeometry(0.0011, 0.0011, 0.012, 10), physMat(T, COL.t4, { emissive: lin(T, COL.t4), emissiveIntensity: 0.4, roughness: 0.4 }, real));
    bar.position.set(P.x + 0.006, P.y - 0.006, P.z - 0.002); bar.rotation.set(0.2, 0, 0.75); bar.renderOrder = 1.6; R.add(bar); ctx.fbBar = bar;
    ctx.bA = Object.assign(ctx.bA || {}, { hyp: new T.Vector3(H.x - 0.004, H.y + 0.016, H.z + 0.006), pit: new T.Vector3(P.x, P.y - 0.012, P.z + 0.012), fb: new T.Vector3(0.036, 0.705, zg - 0.028) });
  }
  function updBody(ctx, S, dt, t, i) {
    const k = ctx.bk, B = ctx.bS, a = clamp(S.TRH / 100, 0, 4), b = clamp(lg3(S.TSH), 0, 4.5), f4 = clamp(S.fT4 / 16, 0, 5);
    if (ctx.skinU) ctx.skinU.uOp.value += ((i === 0 ? 0.13 : 0.24) - ctx.skinU.uOp.value) * Math.min(1, dt * 4);
    updNeck(ctx.bN, S);
    if (ctx.hypM) { ctx.hypM.material.emissiveIntensity = 0.12 + 0.3 * a; ctx.hypG.material.opacity = 0.05 + 0.08 * a * (0.85 + 0.15 * Math.sin(t * 3)); ctx.pitM.material.emissiveIntensity = 0.1 + 0.3 * b; ctx.pitG.material.opacity = 0.04 + 0.08 * b; }
    if (B) {
      if (B.trh) runS(B.trh, (i === 0 ? 12 : 6) * a * k, 0.35 * Math.sqrt(a + 0.05), dt, t);
      if (B.tsh) runS(B.tsh, 16 * b * k, 0.16, dt, t);
      if (B.fb) runS(B.fb, 20 * f4 * k, 0.13, dt, t);
      if (i === 6) { runS(B.heart, 12 * f4 * k, 0.16, dt, t); runS(B.levo, 14 * clamp(S.levo / 100, 0, 3) * k, 0.12, dt, t); }
    }
    if (ctx.fbT) { ctx.fbT.set(clamp(0.0011 * (0.35 + S.F), 0.0005, 0.0055)); ctx.fbBar.scale.set(clamp(0.6 + 0.5 * S.F, 0.5, 2.2), clamp(0.7 + 0.3 * S.F, 0.6, 1.8), clamp(0.6 + 0.5 * S.F, 0.5, 2.2)); }
    if (ctx.pill) ctx.pill.visible = i === 6 && S.levo > 1;
    if (ctx.chair) ctx.chair.visible = i === 6;
    if (ctx.heart) { ctx.heart.visible = i === 6; ctx.hph = ((ctx.hph || 0) + dt * clamp(S.HR, 20, 220) / 60) % 1; const ph = ctx.hph, pu = Math.exp(-Math.pow((ph - 0.08) * 9, 2)) + 0.45 * Math.exp(-Math.pow((ph - 0.32) * 8, 2)); ctx.heart.scale.setScalar(ctx.hs * (1 - 0.045 * pu)); }
    const hs = ctx.heatSrc, P = ctx.bp.heat;
    if (hs && i === 6) { const nh = Math.min(P.max, Math.round(P.max * clamp(S.BMR / 100, 0.2, 2.2) * 0.45)), v = _v[2], tp = clamp(S.BMR / 100, 0.5, 2);
      for (let q = 0; q < nh; q++) { const u = (hs[4 * q + 3] + t * 0.11 * tp) % 1; v.set(hs[4 * q] + 0.02 * Math.sin(q * 1.7 + t * 1.3), hs[4 * q + 1] + 0.02 + 0.32 * u, hs[4 * q + 2] + 0.02 * Math.cos(q * 2.3 + t)); put(P, v, 0.06 * (0.4 + u) * Math.min(1, u * 6) * (1 - u), null); } }
  }

  // =====================================================================================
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
    const sc = scaleBar(T, 5, "5 mm", 0.7); if (sc) { sc.position.set(-8.5, -11.2, 1); S.add(sc); }
    ctx.pA = { hyp: new T.Vector3(-4.2, 10.4, 0.5), me: new T.Vector3(-2.6, 3.1, 1.6), pv: new T.Vector3(1.2, -0.6, 1.6), ant: new T.Vector3(3.6, -4.4, 3.2) };
  }
  function updPortal(ctx, S, dt, t) {
    const a = clamp(S.TRH / 100, 0, 4), b = clamp(lg3(S.TSH), 0, 4.5);
    ctx.pN.material.emissiveIntensity = 0.1 + 0.3 * a * (0.85 + 0.15 * Math.sin(t * 2.5));
    runS(ctx.psT, 26 * a, 0.05 * Math.sqrt(a + 0.05), dt, t); runS(ctx.psS, 12 * b, 0.12, dt, t);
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
    ctx.tA = { cell: new T.Vector3(-4.8, 5.6, 1.5), gr: new T.Vector3(4.6, -3.2, 1.8), nuc: new T.Vector3(-1.4, 4.4, 0.5), cap: new T.Vector3(-8.5, -12.6, 1.5) };
  }
  function updPit(ctx, S, dt, t) {
    const a = clamp(S.TRH / 100, 0, 4), b = clamp(lg3(S.TSH), 0, 4.5), P = ctx.tp, F = clamp(S.F, 0, 5);
    ctx.nucM.emissiveIntensity = 0.08 + 0.22 * F; ctx.nucG.material.opacity = 0.03 + 0.05 * F;
    runS(ctx.tsR, 9, 0.05, dt, t); runS(ctx.tsT, 9 * a, 0.12, dt, t); runS(ctx.tsG, 12 * b, 0.07, dt, t);
    runS(ctx.tsF, 8 * clamp(S.fT4 / 16, 0, 4), 0.1, dt, t); runS(ctx.tsN, 7 * clamp(S.fT3 / 5, 0, 4) * (0.5 + 0.5 * Math.min(1, S.fT4 / 16)), 0.1, dt, t);
    const ng = Math.round(clamp(10 * b, 0, 40)); for (let j = 0; j < ng; j++) put(P.gr, ctx.grS[j], 0.2, null);
    Object.keys(P).forEach(k => endP(P[k]));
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
    const vm = new T.Mesh(merge(T, vg), physMat(T, 0x5e1820, { roughness: 0.52, clearcoat: 0.3, clearcoatRoughness: 0.35, envMapIntensity: 0.5 }, real)); S.add(vm);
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
    ctx.yA = { rl: new T.Vector3(-2.9, 1.6, 0.2), ist: new T.Vector3(0, -1.55, 0.7), tr: new T.Vector3(0.9, -4.6, -0.3), ab: new T.Vector3(1.8, 1.2, 0.5) };
  }
  function updThy(ctx, S, dt, t) {
    updNeck(ctx.tN, S);
    const b = clamp(lg3(S.TSH), 0, 4.5), sec = clamp(S.sec4 / 85, 0, 4);
    runS(ctx.ysT, 12 * b, 0.07, dt, t); runS(ctx.ysO, 14 * sec, 0.06, dt, t); runS(ctx.ysO3, Math.max(sec > 0.05 ? 1 : 0, 14 * sec / 13), 0.06, dt, t);
    ctx.yAb.count = Math.round(ctx.yAbN * clamp(S.trab / 100, 0, 1)); ctx.yLy.count = Math.round(ctx.yLyN * clamp(S.dest / 100, 0, 1));
    endP(ctx.yp.tsh); endP(ctx.yp.t4); endP(ctx.yp.t3);
  }

  // =====================================================================================
  // НИВО ФОЛИКУЛ (1 единица = 10 µm): колоид Ø 160 µm, кубичен епител ≈13 µm, капиляри; разрез отпред
  // =====================================================================================
  const RI = 8, HC = 1.3, ZW = 0.5;
  const sy = (x, r) => -Math.sqrt(Math.max(0, r * r - x * x));
  function buildFol(ctx, T, G) {
    const S = lvl(ctx, G, "fol", 0.3), real = ctx.real, k = ctx.low ? 0.6 : 1, Nc = ctx.low ? 560 : 780, back = [], ring = [];
    for (let i = 0; i < Nc; i++) { const y = 1 - 2 * (i + 0.5) / Nc, r = Math.sqrt(1 - y * y), th = i * 2.39996, d = new T.Vector3(r * Math.cos(th), y, r * Math.sin(th)), z = d.z * (RI + HC / 2); if (z < -0.62) back.push(d); else if (z <= 0.62) ring.push(d); }
    const cg = new T.CylinderGeometry(0.6, 0.7, HC * 0.97, 6, 1); // +y = апикално (към колоида)
    const mkCells = (arr, mat, ro) => { const m = new T.InstancedMesh(cg, mat, arr.length); arr.forEach((d, j) => { _q[0].setFromUnitVectors(_v[0].set(0, 1, 0), _v[1].copy(d).negate()); _q[1].setFromAxisAngle(_v[0], j * 1.3); _q[0].multiply(_q[1]); _v[2].copy(d).multiplyScalar(RI + HC / 2); _v.s.setScalar(1); _m[0].compose(_v[2], _q[0], _v.s); m.setMatrixAt(j, _m[0]); }); m.instanceMatrix.needsUpdate = true; m.renderOrder = ro; m.frustumCulled = false; S.add(m); return m; };
    mkCells(back, physMat(T, COL.cell, { roughness: 0.6, clearcoat: 0.2 }, real), 0);
    mkCells(ring, shellMat(T, COL.cell, 0.3, {}, real), 4);
    const nm = new T.InstancedMesh(new T.SphereGeometry(0.3, 12, 9), physMat(T, COL.nuc, { roughness: 0.5 }, real), ring.length);
    ring.forEach((d, j) => { _q[0].setFromUnitVectors(_v[0].set(0, 1, 0), d); _v[2].copy(d).multiplyScalar(RI + 0.82); _v.s.set(1, 0.7, 1); _m[0].compose(_v[2], _q[0], _v.s); nm.setMatrixAt(j, _m[0]); }); nm.instanceMatrix.needsUpdate = true; S.add(nm);
    // колоид: задна полусфера + срез
    const cmat = physMat(T, COL.coll, { transparent: true, opacity: 0.72, depthWrite: false, roughness: 0.35, emissive: lin(T, COL.tg), emissiveIntensity: 0.07 }, real);
    S.add(Object.assign(new T.Mesh(new T.SphereGeometry(RI - 0.03, 48, 32, Math.PI, Math.PI), cmat), { renderOrder: 2 }));
    S.add(Object.assign(new T.Mesh(new T.CircleGeometry(RI - 0.03, 64), cmat), { renderOrder: 3 }));
    // капиляри: един под работната клетка (по z) + дъги по задната полусфера
    const rc = RI + HC + 0.42, cap = [[[0, -rc, -5], [0, -rc, 0], [0, -rc + 0.05, 1.3]]];
    // дъги = големи кръгове през задния полюс: p(b) = rc·(cos b·u + sin b·w), u в равнината на среза, w = −z
    for (let j = 0; j < 4; j++) { const ph = 0.45 + j * 0.78, ux = Math.cos(ph), uy = Math.sin(ph), pts = []; for (let s = 0; s <= 12; s++) { const b = 0.08 + s / 12 * (Math.PI - 0.16); pts.push([rc * Math.cos(b) * ux, rc * Math.cos(b) * uy, -rc * Math.sin(b)]); } cap.push(pts); }
    S.add(Object.assign(new T.Mesh(merge(T, cap.map(c => tube(T, c, 0.42, 40, 14))), shellMat(T, COL.cell, 0.35, {}, real)), { renderOrder: 3 }));
    ctx.fp = { rbc: pool(T, S, molGeo(T, "rbc"), physMat(T, COL.rbc, { roughness: 0.55 }, real), 40, 1),
      tsh: pool(T, S, molGeo(T, "tsh"), pmat(T, COL.tsh, { emissiveIntensity: 0.25 }), 20, 6), na: pool(T, S, new T.SphereGeometry(1, 10, 8), pmat(T, COL.na, { emissiveIntensity: 0.25 }), 50, 6),
      io: pool(T, S, new T.SphereGeometry(1, 10, 8), pmat(T, COL.iod, { emissiveIntensity: 0.3 }), 40, 6), dr: pool(T, S, new T.SphereGeometry(1, 14, 10), physMat(T, COL.coll, { roughness: 0.3, transparent: true, opacity: 0.8, emissive: lin(T, COL.tg), emissiveIntensity: 0.12 }, real), 12, 6),
      t4: pool(T, S, molGeo(T, "t4"), pmat(T, COL.t4, { emissiveIntensity: 0.22 }), 40, 6), t3: pool(T, S, molGeo(T, "t3"), pmat(T, COL.t3, { emissiveIntensity: 0.25 }), 8, 6) };
    ctx.fsR = stream(ctx.fp.rbc, cap.map(c => mkPath(T, c, 40)), 40, { size: 0.62, fade: 0.04, spin: 0.2, seed: 2 });
    // белтъци на работната клетка (отдолу в среза), увеличени
    const bS = (x, r) => slot(T, [x, sy(x, r), ZW], [x / r, sy(x, r) / r, 0]), aS = (x, r) => slot(T, [x, sy(x, r), ZW], [-x / r, -sy(x, r) / r, 0]);
    const RB = RI + HC, xTS = -1.05, xN = [0.0, 0.95], xP = 0.4, xT = [-1.35, 1.35], LY = [0.75, -8.75, ZW];
    protInst(ctx, T, S, [bS(xTS, RB)], COL.tsh, 0.36, null, { mem: true, seed: 4, ro: 5, em: 0.15 });
    protInst(ctx, T, S, xN.map(x => bS(x, RB)), COL.na, 0.34, null, { mem: true, seed: 6, ro: 5, em: 0.15, sx: 0.9, sz: 0.9 });
    protInst(ctx, T, S, [aS(xP, RI)], COL.iod, 0.34, null, { mem: true, seed: 7, ro: 5, em: 0.2 });
    protInst(ctx, T, S, xT.map(x => aS(x, RI)), COL.tpo, 0.3, null, { mem: true, seed: 8, ro: 5, em: 0.15, sx: 1.2, sy: 0.8 });
    const lys = new T.Mesh(lumpy(T, 0.2, LY[0], LY[1], LY[2], 3, 1, 0.9, 1, 0.08, 14), physMat(T, COL.lyso, { roughness: 0.45, emissive: lin(T, COL.lyso), emissiveIntensity: 0.15 }, real)); lys.renderOrder = 5; S.add(lys);
    const tg = []; const R = RNG(61); for (let j = 0; j < 9; j++) { const x = -2 + j * 0.5, y = sy(x, RI) + 0.45 + R() * 0.9; tg.push(slot(T, [x, y, 0.2 + R() * 0.45], [R() - 0.5, 1, R() - 0.5])); }
    protInst(ctx, T, S, tg, COL.tg, 0.32, "m/mol/tg_x.txt", { seed: 10, sx: 1.3, sy: 0.8, sz: 1, ro: 5, em: 0.12 });
    const yb = sy(0, RB), ya = sy(0, RI), cy = -rc;
    ctx.fsT = stream(ctx.fp.tsh, [mkPath(T, [[xTS - 0.3, cy - 0.1, ZW + 0.3], [xTS - 0.15, cy + 0.3, ZW], [xTS, sy(xTS, RB) - 0.12, ZW]], 16)], 20, { size: 0.08, jit: 0.04, seed: 3, fade: 0.1 });
    const naP = xN.map(x => mkPath(T, [[x + 0.2, cy, ZW + 0.25], [x, sy(x, RB) - 0.05, ZW], [x - 0.05, sy(x, RB) + 0.45, ZW]], 16));
    ctx.fsN = stream(ctx.fp.na, naP, 50, { size: 0.045, jit: 0.04, seed: 4 });
    const ioP = mkPath(T, [[0.15, cy, ZW + 0.25], [0, yb - 0.05, ZW], [0.15, yb + 0.6, ZW], [xP, sy(xP, RI) - 0.05, ZW], [xP, ya + 0.35, ZW - 0.1], [-0.5, ya + 0.9, 0.4]], 40);
    ctx.fsI = stream(ctx.fp.io, [ioP], 40, { size: 0.06, jit: 0.04, seed: 5 });
    ctx.fsD = stream(ctx.fp.dr, [mkPath(T, [[-0.35, ya + 0.5, ZW], [-0.3, ya - 0.05, ZW], [0.2, ya - 0.5, ZW], LY], 24)], 12, { size: 0.14, jit: 0.03, seed: 6, fade: 0.15, spin: 0 });
    const outP = [mkPath(T, [LY, [0.62, sy(0.62, RB) + 0.1, ZW], [0.4, cy, ZW - 0.1], [0.1, cy, -2], [0, cy, -5]], 30), mkPath(T, [LY, [0.8, sy(0.8, RB) + 0.1, ZW], [0.3, cy, ZW + 0.3], [0.1, cy, 1.0], [0, cy, 1.3]], 30)];
    ctx.fs4 = stream(ctx.fp.t4, outP, 40, { size: 0.085, jit: 0.04, seed: 7 }); ctx.fs3 = stream(ctx.fp.t3, outP, 8, { size: 0.08, jit: 0.04, seed: 8 });
    const sc = scaleBar(T, 1, "10 µm", 0.16); if (sc) { sc.position.set(-2.3, -10.4, 1.0); S.add(sc); }
    ctx.fA = { nis: new T.Vector3(1.75, sy(1.6, RB) - 0.15, ZW + 0.2), pen: new T.Vector3(xP + 0.55, ya + 0.35, ZW), col: new T.Vector3(-1.9, ya + 2.0, 0.3), tpo: new T.Vector3(xT[0] - 0.35, sy(xT[0], RI) + 0.25, ZW), lys: new T.Vector3(1.45, LY[1] - 0.05, ZW) };
  }
  function updFol(ctx, S, dt, t) {
    const P = ctx.fp, b = clamp(S.x, 0, 8), sec = clamp(S.sec4 / 85, 0, 4), io = clamp(S.iodf, 0, 1) * Math.sqrt(clamp(S.G, 0.1, 4)), sp = 0.08 * (0.6 + 0.4 * Math.min(2, sec));
    runS(ctx.fsR, 40, 0.03, dt, t); runS(ctx.fsT, 4 * Math.sqrt(b), 0.12, dt, t);
    runS(ctx.fsN, 18 * io, sp * 1.4, dt, t); runS(ctx.fsI, 9 * io, sp, dt, t);
    runS(ctx.fsD, 4 * Math.sqrt(sec), sp * 0.7, dt, t); runS(ctx.fs4, 13 * sec, sp, dt, t); runS(ctx.fs3, Math.max(sec > 0.05 ? 1 : 0, 13 * sec / 13), sp, dt, t);
    Object.keys(P).forEach(k => endP(P[k]));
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
    ctx.nkM.count = Math.min(ctx.nkN, Math.max(2, Math.round(2 + 2.6 * E))); ctx.miM.count = Math.min(ctx.miN, Math.max(3, Math.round(3 + 3 * E)));
    runS(ctx.gs4, 10 * clamp(S.fT4 / 16, 0, 4), 0.09, dt, t); runS(ctx.gs3, 9 * clamp(S.fT3 / 5, 0, 4) + 4 * clamp(S.fT4 / 16, 0, 3), 0.09, dt, t); runS(ctx.gsR, 7 * E, 0.08, dt, t);
    Object.keys(P).forEach(k => endP(P[k]));
  }

  // ---------- камера по етапи [x, y, z, r, th, phi] ----------
  const FOC = [[0, 1.66, -0.45, 1.95, 0.62, 1.5], [0, -0.1, 0, 7.4, 0.5, 1.42], [0.2, -1.1, 0, 10.6, 0.35, 1.4], [0, 0, 0, 7.0, 0.5, 1.42],
    [0, -2.5, 0.15, 3.0, 0.1, 1.45], [0, 0.45, 0, 7.8, 0.22, 1.46], [0, 0.2, 0, 7.4, 0.55, 1.45]];
  const PH = [1.0, 1.15, 1.2, 1.15, 1.1, 1.35, 0.95];
  const narrow = () => typeof matchMedia === "function" && matchMedia("(max-width:700px)").matches;

  // ---------- изграждане ----------
  function build(G, T, ctx, H) {
    H.ctx = ctx; ctx.H = H; ctx.T = T; ctx.dead = false; ctx.real = isReal(); ctx.low = LOW(); tmp(T); ctx.LV = {}; ctx.si = -1; ctx.zt = 1; ctx.t = 0;
    if (ctx.real && typeof MK !== "undefined" && MK.env) { try { G.scene.environment = MK.env(T, G.ren); } catch (e) { /* без среда */ } }
    G.ren.toneMappingExposure = ctx.real ? 1.0 : 1.1;
    const wrapEl = G.cv.parentElement, msg = document.createElement("div"); msg.style.cssText = "position:absolute;inset:0;display:flex;align-items:center;justify-content:center;color:var(--muted);pointer-events:none;z-index:1"; msg.textContent = TT(TX.load); wrapEl.appendChild(msg); ctx.msg = msg;
    buildBody(ctx, T, G); buildPortal(ctx, T, G); buildPit(ctx, T, G); buildThy(ctx, T, G); buildFol(ctx, T, G); buildTgt(ctx, T, G);
    ctx.labP = []; for (let k = 0; k < 6; k++) ctx.labP.push(["", new T.Vector3()]); ctx.labOut = [];
    ctx.V = Object.assign({}, N0, { trab: 0, dest: 0, levo: 0 });
    Object.keys(ctx.LV).forEach(k => { ctx.LV[k].g.visible = false; });
    if (window.__HPAXIS_DBG) window.__hpaxisDbg = { ctx, T };
  }
  function readState(ctx) {
    let s = null; try { s = ctx.H.get ? ctx.H.get() : null; } catch (e) { s = null; } if (!s || !isFinite(s.TSH)) s = MOCK();
    const V = ctx.V, p = s.p || {}, f = (x, d) => (isFinite(x) ? +x : d);
    ["TRH", "TSH", "fT4", "fT3", "V", "E", "F", "x", "iodf", "G", "sec4", "BMR", "HR"].forEach(k => { V[k] = f(s[k], N0[k]); });
    V.trab = f(p.trab, 0); V.dest = f(p.dest, 0); V.levo = f(p.levo, 0); return V;
  }
  function orgCredit(ctx, lv) {
    const ids = (ctx.org && ctx.org[lv]) || [], wrap = ctx.G && ctx.G.cv.parentElement; if (!wrap) return;
    if (ids.length && window.ORG && ORG.credit) { try { ORG.credit(wrap, ids); } catch (e) { /* без надпис */ } }
    const cr = wrap.querySelector(".credit3d.org"); if (cr) cr.style.display = ids.length ? "" : "none";
    const ch = [...wrap.querySelectorAll(".credit3d")].filter(c => !c.classList.contains("org")); ch.forEach(c => { c.style.display = lv === "body" ? "" : "none"; });
  }
  function orgUse(ctx, lv, id) { ctx.org = ctx.org || {}; const a = ctx.org[lv] = ctx.org[lv] || []; if (a.indexOf(id) < 0) a.push(id); if (ctx.si >= 0 && LVL[ctx.si] === lv) orgCredit(ctx, lv); }
  function setLevel(ctx, i) {
    const lv = LVL[i], prev = ctx.si >= 0 ? LVL[ctx.si] : null;
    Object.keys(ctx.LV).forEach(k => { ctx.LV[k].g.visible = k === lv; });
    if (prev && prev !== lv) { const deeper = DEPTH[lv] >= DEPTH[prev]; ctx.z0 = deeper ? 0.3 : 2.4; ctx.zt = 0; } else if (!prev) { ctx.zt = 1; }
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
    if (L0 === "body") { updBody(ctx, S, dt, t, i); const P = ctx.bp; endP(P.trh); endP(P.tsh); endP(P.t4); endP(P.heat); }
    else if (L0 === "portal") updPortal(ctx, S, dt, t);
    else if (L0 === "pit") updPit(ctx, S, dt, t);
    else if (L0 === "thy") updThy(ctx, S, dt, t);
    else if (L0 === "fol") updFol(ctx, S, dt, t);
    else updTgt(ctx, S, dt, t);
    // етикети (≤5; ≤4 на телефон; само след зуума)
    ctx.labOut.length = 0; ctx.nl = 0; ctx.nmax = narrow() ? 4 : 5; if (ctx.zt < 0.92) return; lv.g.updateMatrixWorld(true);
    const g = lv.S;
    if (i === 0 && ctx.bA && ctx.bA.hyp) { const A = ctx.bA; label(ctx, TT(LB.hyp), g, A.hyp); label(ctx, TT(LB.pit), g, A.pit); label(ctx, TT(LB.thy), g, A.thy); label(ctx, TT(LB.fb), g, A.fb); }
    else if (i === 6 && ctx.bA && ctx.bA.thy) { const A = ctx.bA; label(ctx, TT(LB.bmr), g, A.heat); label(ctx, TT(LB.hrt), g, A.hrt); label(ctx, TT(LB.thy), g, A.thy7); if (S.levo > 1) label(ctx, TT(LB.levo), g, A.pill); }
    else if (i === 1) { const A = ctx.pA; label(ctx, TT(LB.hyp), g, A.hyp); label(ctx, TT(LB.me), g, A.me); label(ctx, TT(LB.pv), g, A.pv); label(ctx, TT(LB.ant), g, A.ant); }
    else if (i === 2) { const A = ctx.tA; label(ctx, TT(LB.tro), g, A.cell); label(ctx, TT(LB.gr), g, A.gr); label(ctx, TT(LB.t3n), g, A.nuc); label(ctx, TT(LB.cap), g, A.cap); }
    else if (i === 3) { const A = ctx.yA; label(ctx, TT(LB.rl), g, A.rl); label(ctx, TT(LB.ist), g, A.ist); label(ctx, TT(LB.tr), g, A.tr); if (S.trab > 2) label(ctx, TT(LB.abs), g, A.ab); }
    else if (i === 4) { const A = ctx.fA; label(ctx, "NIS", g, A.nis); label(ctx, TT(LB.pen), g, A.pen); label(ctx, TT(LB.col), g, A.col); label(ctx, "TPO", g, A.tpo); label(ctx, TT(LB.lys), g, A.lys); }
    else if (i === 5) { const A = ctx.gA; label(ctx, "MCT8", g, A.mct); label(ctx, TT(LB.dio), g, A.dio); label(ctx, TT(LB.nr), g, A.nr); label(ctx, TT(LB.nka), g, A.nka); label(ctx, TT(LB.mit), g, A.mit); }
  }
  function stats(ctx, i) {
    const V = ctx.V; if (!V) return [];
    const ug = " " + TT(L("µg/ден", "µg/day"));
    if (i === 0) return [["TRH", fx(V.TRH, 0) + " %"], ["TSH", fx(V.TSH, 2) + " mU/L"], ["fT₄", fx(V.fT4, 1) + " pmol/L"], [TT(L("Обратна връзка", "Feedback")), "×" + fx(V.F, 2)]];
    if (i === 1) return [["TRH", fx(V.TRH, 0) + " %"], ["fT₄", fx(V.fT4, 1) + " pmol/L"]];
    if (i === 2) return [["TSH", fx(V.TSH, 2) + " mU/L"], ["fT₄", fx(V.fT4, 1) + " pmol/L"], ["fT₃", fx(V.fT3, 1) + " pmol/L"]];
    if (i === 3) return [[TT(L("Обем", "Volume")), fx(V.V, 1) + " mL"], ["TSH", fx(V.TSH, 2) + " mU/L"], ["TRAb", fx(V.trab, 0) + " %"], [TT(L("Разрушена", "Destroyed")), fx(V.dest, 0) + " %"]];
    if (i === 4) return [[TT(L("Секреция T₄", "T₄ secretion")), fx(V.sec4, 0) + ug], [TT(L("Йод (дял)", "Iodine (fraction)")), fx(V.iodf * 100, 0) + " %"], [TT(L("Стимулация", "Stimulation")), "×" + fx(V.x, 2)]];
    if (i === 5) return [["fT₃", fx(V.fT3, 1) + " pmol/L"], [TT(L("Ядрен ефект", "Nuclear effect")), "×" + fx(V.E, 2)]];
    return [[TT(L("Обмяна", "Metabolic rate")), fx(V.BMR, 0) + " %"], [TT(L("Пулс", "Heart rate")), fx(V.HR, 0) + " /min"], ["fT₄", fx(V.fT4, 1) + " pmol/L"], ["TSH", fx(V.TSH, 2) + " mU/L"]];
  }
  function mkCfg(H, id, h) {
    const nw = narrow();
    return {
      id, title: TX.title, intro: isReal() ? TX.intro : TX.introS, h: h || 460, dur: 7,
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
