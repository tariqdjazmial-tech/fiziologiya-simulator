/* ===== adrenal: 3D — надбъбречна кора: кортизол и алдостерон. САМО рендерира getState(); не смята физиология. =====
   Един 3D прозорец, плавен зуум между нива, всяко в свой мащаб:
     хронограма с епруветки → хипоталамус и хипофиза (mm) с увеличен кортикотроф (µm) →
     дясна надбъбречна жлеза в разрез (cm, контур от bp_adrR) → клетка на фасцикулата → хепатоцит с GR →
     гломерулоза и главни клетки на събирателния канал (µm) → обратни връзки (cm, скъсено разстояние между органите).
     Мозък ORG "brain" (CC BY), жлези, бъбреци и коремна аорта — BodyParts3D © DBCLS CC BY-SA 2.1 JP.
   PDB („Реалистичен“): GPCR (gpcr_r — заместител на MC2R и CRH-R1), Gαs (gpcr_ga), комплекси I–IV (mt_c1…c4_x),
     Na⁺/K⁺-ATP-аза (cm_nka_x), Kir канал (cm_kir_x — заместител на ROMK). Процедурни: StAR, CYP11A1/CYP11B1/CYP21/CYP17, GR, HSP90,
     MR, ENaC. Молекулите са уголемени спрямо клетките. Кората в природата е жълтеникава — тук е телесно-коралова (правило без жълто).
   Мапване (spec.visual_map): CRH → светене на PVN, частици в порталните вени; ACTH/Aeff → гранули и поток, светене на жлезата;
     FB/Dx → лиганд върху GR в кортикотрофа и дебелина на дъгата ⊖; eA → MC2R+Gs, cAMP; stero → холестерол → StAR;
     OHP → междинни пред CYP21; p.e21 → отвор на CYP21; Cort/secF → кортизол; Mass, p.res → дебелина и бледост на кората; And → ретикуларис и андрогенен клон; GR → GR в ядрото,
     иРНК; Ald/MR → алдостерон, MR в ядрото; ENaC → Na⁺ през ENaC; UK → K⁺ през ROMK; AngII → Ang II; MAP → пулс на аортата; hod → часовник.
   SEC3D.adrenal.mount(wrap, getState) → stop */
(function () {
  "use strict";
  const ID = "adrenal";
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
  const lg2 = x => Math.log2(1 + Math.max(0, x));

  // ---------- цветове (spec.scene3d.legend; без зелено, жълто, златисто, кремаво) ----------
  const COL = {
    crh: 0x7048e8, crhR: 0x7048e8, acth: 0x4c6ef5, cort: 0xd9480f, ald: 0x1c7ed6, ang: 0xe64980, k: 0x7950f2, na: 0xf76707, dex: 0xf06595,
    gr: 0xa61e4d, hsp: 0x868e96, dna: 0x4dabf7, mr: 0x1864ab, nka: 0xc2566b, romk: 0x7950f2, enac: 0xf76707, mc2r: 0x364fc7, camp: 0xe03131,
    chol: 0xff8a65, mem: 0xff8a65, inter: 0x868e96, org: 0xc0705a, enz: 0xa85a48, gland: 0xc0705a, kid: 0x7e3a32, aorta: 0xa61e1e, vein: 0x2f3a6e,
    zg: 0x1c7ed6, zf: 0xd9480f, zr: 0x9c36b5, med: 0xc92a2a, port: 0x8f2027, brain: 0xc0705a, ant: 0xb0604f, post: 0xa87264, cell: 0xc0705a,
    nuc: 0x4a3a48, nucB: 0x3e4a66
  };
  const hx = c => "#" + c.toString(16).padStart(6, "0");

  // ---------- текстове ----------
  const TX = {
    title: L("Надбъбречна кора: кортизол и алдостерон", "Adrenal cortex: cortisol and aldosterone"),
    intro: L("Проследете ACTH и кортизола от денонощния ритъм до синтеза в кората. На последния етап разстоянието между мозъка и жлезите е скъсено. Мозък (CC BY), жлези, бъбреци и аорта от BodyParts3D (© DBCLS, CC BY-SA 2.1 JP). Лявата жлеза е огледална. Молекулите са уголемени. GPCR и Kir заместват MC2R, CRH-R1 и ROMK.",
      "Follow ACTH and cortisol from daily rhythm to synthesis in the cortex. The final view shortens the distance between brain and glands. Brain (CC BY), glands, kidneys and aorta from BodyParts3D (© DBCLS, CC BY-SA 2.1 JP). The left gland is mirrored. Molecules are enlarged. GPCR and Kir stand in for MC2R, CRH-R1 and ROMK."),
    introS: L("Опростен изглед: същите нива със схематични белтъци (без PDB), без отражения от среда.", "Simplified view: the same levels with schematic proteins (no PDB), without environment reflections."),
  };
  const SD = [
    ["ACTH и кортизол през денонощието","ACTH and cortisol over the day","Ритъм","Daily rhythm","48 h","Епруветките показват текущите концентрации. Кривите пазят до 48 часа от симулацията. Сивите ивици показват нощта, пунктирът е ориентир за 08:00 при здрав човек. Сравнете <b>кортизола</b> в 23:00 и 08:00 при здрав човек и при болест на Кушинг.","The tubes show current concentrations. The traces retain up to 48 hours of simulation. Shading marks the night and dashed lines mark typical healthy 08:00 levels. Compare <b>cortisol</b> at 23:00 and 08:00 in health and in Cushing’s disease."],
    ["Хипоталамус и хипофиза: CRH → ACTH", "Hypothalamus and pituitary: CRH → ACTH", "CRH → ACTH", "CRH → ACTH", "CRH",
      "PVN отделя <b>CRH</b> в порталните съдове — най-много рано сутрин и при стрес. Кортикотрофите режат POMC на <b>ACTH</b> (≈38 pg/mL в 8:00). Кортизолът и дексаметазонът през <b>GR</b> потискат и двете.",
      "The PVN releases <b>CRH</b> into the portal vessels — most in the early morning and under stress. Corticotrophs cleave POMC into <b>ACTH</b> (≈38 pg/mL at 08:00). Cortisol and dexamethasone inhibit both via <b>GR</b>."],
    ["Надбъбречна жлеза: три зони на кората", "Adrenal gland: three cortical zones", "Зони", "Zones", "3 зони",
      "В разрез: <b>гломерулоза</b> (алдостерон), <b>фасцикулата</b> (кортизол), <b>ретикуларис</b> (андрогени) и медула. ACTH поддържа фасцикулата и ретикуларис: без него те изтъняват, при излишък се удебеляват.",
      "In section: <b>glomerulosa</b> (aldosterone), <b>fasciculata</b> (cortisol), <b>reticularis</b> (androgens) and medulla. ACTH maintains the fasciculata and reticularis: without it they thin, in excess they thicken."],
    ["Стероидогенеза при блок на CYP21","Steroid synthesis with a CYP21 block","Стероидогенеза","Steroid synth.","CYP21","ACTH активира <b>MC2R</b> и чрез cAMP усилва вноса на холестерол през <b>StAR</b>. От прегненолон се образува 17-OHP. <b>CYP21</b> го превръща в 11-дезоксикортизол, а CYP11B1 довършва кортизола. Намалете CYP21 до 2 %. 17-OHP се трупа и синтезът се насочва към андрогени.","ACTH activates <b>MC2R</b> and increases cholesterol transport via cAMP and <b>StAR</b>. Pregnenolone gives rise to 17-OHP. <b>CYP21</b> converts it to 11-deoxycortisol, then CYP11B1 makes cortisol. Set CYP21 to 2%. 17-OHP builds up and synthesis shifts toward androgens."],
    ["Клетка-мишена: кортизолът и GR", "Target cell: cortisol and GR", "GR в ядрото", "GR in nucleus", "часове",
      "Кортизолът минава мембраната и свързва <b>GR</b>; HSP90 се отделя. GR влиза в ядрото, сяда на <b>GRE</b> и пуска гени за глюконеогенеза, разграждане на белтъци и потискане на възпалението — за часове.",
      "Cortisol crosses the membrane and binds <b>GR</b>; HSP90 dissociates. GR enters the nucleus, binds <b>GREs</b> and switches on genes for gluconeogenesis, protein breakdown and anti-inflammation — over hours."],
    ["Гломерулоза и нефрон: алдостерон → MR", "Glomerulosa & nephron: aldosterone → MR", "Алдостерон", "Aldosterone", "Na⁺/K⁺",
      "<b>Ангиотензин II</b> и <b>K⁺</b> пускат CYP11B2 в гломерулозата → алдостерон. В главната клетка той активира <b>MR</b>: повече <b>ENaC</b> (Na⁺ навътре), <b>ROMK</b> (K⁺ в урината) и Na⁺/K⁺-ATP-аза (3 Na⁺ : 2 K⁺).",
      "<b>Angiotensin II</b> and <b>K⁺</b> switch on CYP11B2 in the glomerulosa → aldosterone. In the principal cell it activates <b>MR</b>: more <b>ENaC</b> (Na⁺ in), <b>ROMK</b> (K⁺ into urine) and Na⁺/K⁺-ATPase (3 Na⁺ : 2 K⁺)."],
    ["Обратни връзки: двата контура","Feedback: the two loops","Баланс","Balance","7","<b>ACTH</b> стимулира кората. Кортизолът и дексаметазонът потискат оста. По-дебела оранжева дъга означава по-силно потискане. Сравнете Адисон и Кон по ангиотензин II, алдостерон, отделяне на K⁺ и средно артериално налягане (MAP).","<b>ACTH</b> stimulates the cortex. Cortisol and dexamethasone suppress the axis. Thicker orange arcs indicate stronger suppression. Compare Addison’s and Conn’s by angiotensin II, aldosterone, urinary K⁺ excretion and mean arterial pressure (MAP)."]
  ];
  L("3 зони", "3 zones"); L("часове", "hours");
  const STG = SD.map(a => { L(a[0], a[1]); L(a[2], a[3]); L(a[5], a[6]); EN["#. " + a[0]] = "#. " + a[1]; EN[a[4] + ". " + a[0]] = a[4] + ". " + a[1]; EN[a[4] + ". " + a[2]] = a[4] + ". " + a[3]; EN["<span>" + a[4] + "</span>" + a[2]] = "<span>" + a[4] + "</span>" + a[3]; return { t: a[0], short: a[2], badge: a[4], d: a[5] }; });
  SD.forEach((a, k) => { const n = k + 1; EN[n + ". " + a[0]] = n + ". " + a[1]; EN[n + ". " + a[2]] = n + ". " + a[3]; EN["<span>" + n + "</span>" + a[2]] = "<span>" + n + "</span>" + a[3]; });
  const LVL = ["rhythm", "hyp", "adr", "zf", "tgt", "zg", "axis"];
  const DEPTH = { rhythm: 0, axis: 0, hyp: 1, adr: 1, zf: 2, tgt: 2, zg: 2 };

  // ---------- легенда по етап (3–7 реда; само цветовете в кадъра) ----------
  const LR = {
    night: ["#868e96", L("нощ (22–06 h) / ориентир в 08 h", "night (22–06 h) / 08 h reference"), "box"],
    androgen: [hx(COL.zr), L("андрогени", "androgens")],
    signal: [hx(COL.acth), "ACTH / MC2R"],
    signalAxis: [hx(COL.acth), "CRH / ACTH"],

    crhR: [hx(COL.crh), L("CRH / CRH-рецептор", "CRH / CRH receptor")],
    acth: [hx(COL.acth), "ACTH"], acthP: [hx(COL.acth), L("ACTH (от POMC)", "ACTH (from POMC)")], cort: [hx(COL.cort), L("кортизол", "cortisol")],
    cortFb: [hx(COL.cort), L("обратна връзка (FB, кортизолов еквивалент)", "feedback (FB, cortisol equivalent)")], ald: [hx(COL.ald), L("алдостерон", "aldosterone")],
    angII: [hx(COL.ang), L("ангиотензин II", "angiotensin II")],
    kU: [hx(COL.k), L("K⁺ в урината", "K⁺ in urine")], glands: [hx(COL.gland), L("надбъбречна жлеза, бъбрек", "adrenal gland, kidney"), "box"],
    aorta: [hx(COL.aorta), L("аорта (MAP)", "aorta (MAP)"), "box"], dex: [hx(COL.dex), L("дексаметазон", "dexamethasone")], gr: [hx(COL.gr), "GR", "box"],
    tissH: [hx(COL.brain), L("кортикотроф, мозък", "corticotroph, brain"), "box"], port: [hx(COL.port), L("портални съдове, кръв", "portal vessels, blood"), "box"],
    zg: [hx(COL.zg), L("гломерулоза → алдостерон", "glomerulosa → aldosterone"), "box"], zf: [hx(COL.zf), L("фасцикулата → кортизол", "fasciculata → cortisol"), "box"],
    zr: [hx(COL.zr), L("ретикуларис → андрогени", "reticularis → androgens"), "box"], med: [hx(COL.med), L("медула", "medulla"), "box"],
    tiss: [hx(COL.gland), L("тъкан (кората в природата е жълтеникава)", "tissue (the cortex is yellowish in life)"), "box"],
    camp: [hx(COL.camp), "cAMP"], chol: [hx(COL.chol), L("холестерол, мембрана", "cholesterol, membrane")],
    org: [hx(COL.org), L("митохондрия, ЕР, ензими", "mitochondrion, ER, enzymes"), "box"], inter: [hx(COL.inter), L("прегненолон, 17-OHP, 11-дезоксикортизол", "pregnenolone, 17-OHP, 11-deoxycortisol")],
    hsp: [hx(COL.hsp), "HSP90", "box"], dna: [hx(COL.dna), L("ДНК (GRE), иРНК", "DNA (GRE), mRNA")], mem: [hx(COL.mem), L("мембрана (липиди)", "membrane (lipids)")],
    mr: [hx(COL.mr), "MR", "box"], na: [hx(COL.na), "Na⁺ / ENaC"], romk: [hx(COL.k), "K⁺ / ROMK"], nka: [hx(COL.nka), L("Na⁺/K⁺-ATP-аза", "Na⁺/K⁺-ATPase"), "box"]
  };
  Object.keys(LR).forEach(k => { const [c, l, sh] = LR[k], i = `<i class="${sh || "dot"}" style="background:${c}"></i>`; if (EN[l]) EN[i + l] = i + EN[l]; });
  const LEGS = [["acth", "cort", "night"], ["crhR", "acthP", "cort", "dex", "gr", "tissH", "port"], ["zg", "zf", "zr", "med", "acth", "angII", "tiss"],
    ["signal", "camp", "chol", "org", "inter", "androgen", "cort"], ["cort", "gr", "hsp", "dna", "mem"], ["angII", "ald", "mr", "na", "romk", "nka", "mem"], ["signalAxis", "cortFb", "angII", "kU", "ald", "glands", "aorta"]];
  const legRows = i => LEGS[i].map(k => LR[k]);
  const LB = {
    pvn: L("PVN (CRH)", "PVN (CRH)"), pv: L("портални съдове", "portal vessels"), cto: L("кортикотроф", "corticotroph"),
    zg: L("гломерулоза", "glomerulosa"), zf: L("фасцикулата", "fasciculata"), zr: L("ретикуларис", "reticularis"), med: L("медула", "medulla"),
    cort: L("кортизол", "cortisol"),
    grh: "GR–HSP90", nuc: L("ядро (GRE)", "nucleus (GRE)"), rna: L("иРНК", "mRNA"), ald: L("алдостерон", "aldosterone"),
  };

  // ---------- макет (докато моделът липсва): същите имена, норма в 8:00 (spec.state/derived) ----------
  const N0 = { clk: 8, CRH: 1, ACTH: 38, Ax: 0, Dx: 0, Cort: 14.3, Ald: 6, K: 4.2, AngII: 1, Vol: 1, OHP: 1, And: 1, Mass: 1, hod: 8, circ: 0.96, Aeff: 38, eA: 0.21,
    stero: 1.6, FB: 14.3, GR: 0.59, CortN: 395, secF: 27, MR: 0.5, ENaC: 1, UK: 100, MAP: 95 };
  const P0 = { str: 0, dex: 0, kin: 100, res: 100, e21: 100, pit: 0, aden: 0, conn: 0, dexK: 30 };
  function MOCK() {
    const M = window.__M && window.__M[ID];
    if (M && M.params0 && M.derived) { const p = Object.assign(M.params0(), { eq: 0, h0: 8 }), s = M.base ? M.base(p) : M.init(p); return Object.assign({ t: 0 }, s, M.derived(s, p), { p }); }
    return Object.assign({ t: 0 }, N0, { p: Object.assign({}, P0) });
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
  // молекулни форми: пептиди = верига от остатъци, стероиди = 3 шестоъгълни + 1 петоъгълен пръстен
  function sterGeo(T, tail) {
    const r = 0.27, w = r * Math.sqrt(3), hx6 = (x, y, rr, n) => { const g = new T.CylinderGeometry(rr, rr, 0.2, n, 1); g.rotateX(Math.PI / 2); g.translate(x, y, 0); return g; };
    const L0 = [hx6(0, 0, r, 6), hx6(w, 0, r, 6), hx6(1.5 * w, 1.5 * r, r, 6), hx6(2.45 * w, 1.62 * r, r * 0.86, 5)];
    if (tail) for (let j = 0; j < 4; j++) L0.push(sph(T, 0.11, 2.9 * w + j * 0.2, 1.75 * r + (j % 2 ? 0.1 : -0.04), 0, 6));
    else L0.push(sph(T, 0.11, 2.9 * w, 2.1 * r, 0, 6), sph(T, 0.1, -0.5 * w, -0.9 * r, 0, 6));
    const g = merge(T, L0); g.translate(-1.2 * w, -0.7 * r, 0); return g;
  }
  function pepGeo(T, n) { const L0 = []; for (let j = 0; j < n; j++) L0.push(sph(T, 0.17, (j - (n - 1) / 2) * 0.22, 0.13 * Math.sin(j * 1.9), 0.13 * Math.cos(j * 1.9), 7)); return merge(T, L0); }
  function molGeo(T, k) {
    if (k === "crh") return pepGeo(T, 8);
    if (k === "acth") return pepGeo(T, 7);
    if (k === "ang") return pepGeo(T, 4);
    if (k === "cort" || k === "ald" || k === "dex") return sterGeo(T, false);
    if (k === "chol") return sterGeo(T, true);
    if (k === "camp") { const g = new T.CylinderGeometry(0.3, 0.3, 0.16, 6, 1); g.rotateX(Math.PI / 2); return merge(T, [g, sph(T, 0.2, 0.42, 0.1, 0, 8)]); }
    if (k === "rna") return merge(T, [sph(T, 0.3, -0.5, 0, 0, 6), sph(T, 0.3, -0.17, 0.12, 0, 6), sph(T, 0.3, 0.17, -0.08, 0, 6), sph(T, 0.3, 0.5, 0.1, 0, 6)]);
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

  // заоблена клетка (суперелипсоид, по-плосък от сфера, без ръбове на кутия); dome — изпъкнал апикален връх
  function cellGeo(T, a, b, c, e, dome, seg) {
    const sg = seg || (LOW() ? 28 : 40), g = new T.SphereGeometry(1, sg, Math.round(sg * 0.7)), p = g.attributes.position, f = v => Math.sign(v) * Math.pow(Math.abs(v), e);
    for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i); let X = a * f(x), Y = b * f(y); const Z = c * f(z);
      X *= 1 + 0.03 * Math.sin(y * 5 + z * 3); if (dome && Y > 0) Y += dome * (1 - Math.min(1, (X / a) * (X / a))) * Math.min(1, Y / b * 2); p.setXYZ(i, X, Y, Z); }
    g.computeVertexNormals(); return g;
  }
  const bez = (A, C, B, u, o) => { const a = (1 - u) * (1 - u), b = 2 * u * (1 - u), c = u * u; return o.set(a * A.x + b * C.x + c * B.x, a * A.y + b * C.y + c * B.y, a * A.z + b * C.z + c * B.z); };
  const ease = (x, y, r, dt) => x + (y - x) * Math.min(1, r * dt);

  // =====================================================================================
  // Хронограмата записва само видени състояния, включително докато гледаме друг етап.
  // Една точка на 5 моделни минути, без измислена предистория при смяна на пресета.
  const SAMPLES = 48 * 12 + 1;
  function record(H, S) {
    const bin = Math.floor(S.clk * 12);
    if (S.clk < H.last) { H.n = 0; H.drawn = -1; }
    if (!H.n || H.bin !== bin) {
      H.i = (H.i + 1) % SAMPLES;
      H.n = Math.min(SAMPLES, H.n + 1);
      H.bin = bin;
    }
    H.last = H.time[H.i] = S.clk;
    H.rows[0].data[H.i] = S.ACTH;
    H.rows[1].data[H.i] = S.Cort;
    // Когато изгледът е бил извън екрана, между две точки може да са минали часове.
    while (H.n > 1 && S.clk - H.time[(H.i - H.n + 1 + SAMPLES) % SAMPLES] > 48) H.n--;
  }
  function buildRhythm(ctx, T, G) {
    const g = lvl(ctx, G, "rhythm", 1);
    const cv = document.createElement("canvas"), tex = new T.CanvasTexture(cv);
    tex.encoding = T.sRGBEncoding; tex.generateMipmaps = false; tex.minFilter = T.LinearFilter;
    const board = new T.Mesh(new T.PlaneGeometry(1, 1), new T.MeshBasicMaterial({
      map: tex, transparent: true, depthWrite: false, toneMapped: false, side: T.DoubleSide
    }));
    g.add(board);
    const H = ctx.rhythm = { cv, pen: cv.getContext("2d"), board, tex, drawn: -1, width: 0,
      time: new Float64Array(SAMPLES), i: -1, n: 0, rows: [] };
    const seg = ctx.low ? 20 : 36;
    const glass = physMat(T, 0xadb5bd, { roughness: 0.26, transparent: true, opacity: 0.24, depthWrite: false }, ctx.real);
    const marks = new T.MeshBasicMaterial({ color: lin(T, 0xadb5bd), toneMapped: false });
    // Двете епруветки са градуирани като ординатите на графиките.
    function vial(name, unit, color, ref, range) {
      const tube = new T.Group(); g.add(tube);
      const profile = [[0, -10], [6, -9], [10, -6], [12, -2], [12, 109], [14, 110], [14, 114],
        [10, 114], [10, 0], [8, -4], [5, -6], [0, -7]].map(p => new T.Vector2(p[0], p[1]));
      const shell = new T.Mesh(new T.LatheGeometry(profile, seg), glass);
      shell.renderOrder = 2; tube.add(shell);
      const ticks = [];
      for (let i = 0; i <= 10; i++) ticks.push(new T.BoxGeometry(i % 5 ? 4 : 9, 0.85, 0.4).translate(3, i * 10, 11.8));
      tube.add(new T.Mesh(merge(T, ticks), marks));
      const mat = physMat(T, color, { emissive: lin(T, color), emissiveIntensity: 0.25, roughness: 0.36 }, ctx.real);
      const fluid = new T.Mesh(new T.CylinderGeometry(9.8, 9.8, 1, seg).translate(0, 0.5, 0), mat);
      const base = new T.SphereGeometry(1, seg, 6, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2);
      tube.add(fluid, new T.Mesh(base.scale(9.8, 7, 9.8), mat));
      H.rows.push({ name, unit, color: hx(color), ref, range, tube, fluid, data: new Float32Array(SAMPLES) });
    }
    vial("ACTH", "pg/mL", COL.acth, 38, 50);
    vial(TT(LB.cort), "µg/dL", COL.cort, 14.3, 20);
  }
  const hourText = v => String((Math.floor(v) % 24 + 24) % 24).padStart(2, "0") + ":" + String(Math.floor((v - Math.floor(v)) * 60)).padStart(2, "0");
  function updRhythm(ctx, S) {
    const H = ctx.rhythm, canvas = ctx.G.cv, w = canvas.clientWidth, h = canvas.clientHeight;
    if (!w || !h) return;
    const frame = H.bin;
    if (H.drawn === frame && H.width === w && H.height === h && (S.clk > H.drawTime || (H.acth === S.ACTH && H.cort === S.Cort))) return;
    H.drawn = frame; H.drawTime = S.clk; H.acth = S.ACTH; H.cort = S.Cort;
    const pen = H.pen, W = Math.min(w - 16, Math.round(h * 1.8)), Y = h - 114;
    const ratio = ctx.low ? 1.5 : 2;
    if (H.width !== w || H.height !== h) {
      H.width = w; H.height = h;
      H.cv.width = Math.round(W * ratio); H.cv.height = Math.round(Y * ratio);
      pen.setTransform(ratio, 0, 0, ratio, 0, 0);
      const aspect = w / h, scale = 2 * Math.tan(19 * Math.PI / 180) * FOC[0][3] * Math.max(1, Math.pow(1.3 / aspect, 0.8)) / h;
      H.board.scale.set(W * scale, Y * scale, 1);
      H.board.position.z = -0.001;
      H.scale = scale;
    }
    pen.clearRect(0, 0, W, Y);
    const first = (H.i - H.n + 1 + SAMPLES) % SAMPLES, start = H.time[first];
    const span = Math.min(48, Math.max(12, Math.ceil((S.clk - start) / 12) * 12));
    const x0 = W < 420 ? 60 : 83, x1 = W - 23, dx = (x1 - x0) / span, dy = (Y - 36) / 2;
    const midnight = S.clk - S.hod, h0 = start - midnight;
    const small = "600 11px Commissioner,sans-serif", title = "600 " + (W < 420 ? 13 : 16) + "px Commissioner,sans-serif";
    pen.fillStyle = "#dee2e6"; pen.textAlign = "center"; pen.font = title;
    pen.fillText(hourText(S.hod), W / 2, 15);
    for (let r = 0; r < 2; r++) {
      const row = H.rows[r], top = 53 + dy * r, bottom = 11 + dy * (r + 1), high = bottom - top;
      const now = row.data[H.i];
      let max = row.range;
      for (let j = 0; j < H.n; j++) max = Math.max(max, row.data[(first + j) % SAMPLES]);
      max = Math.ceil(max / row.range) * row.range;
      row.tube.position.set(((W < 420 ? 17 : 28) - W / 2) * H.scale, (Y / 2 - bottom) * H.scale, 0);
      row.tube.scale.setScalar(high * H.scale / 100);
      row.fluid.scale.y = Math.max(0.01, 100 * now / max);
      pen.font = title; pen.textAlign = "left"; pen.fillStyle = "#f1f3f5";
      pen.fillText(row.name, x0, top - 11);
      pen.textAlign = "right"; pen.fillText(fx(now, 1) + " " + row.unit, x1, top - 11);
      pen.font = small; pen.fillStyle = "#adb5bd";
      pen.fillText(max, x0 - 5, top + 4); pen.fillText("0", x0 - 5, bottom + 4);
      for (let j = Math.floor(h0); j <= h0 + span; j++) {
        const hour = (j + 72) % 24, x = x0 + (j - h0) * dx;
        if (hour >= 22 || hour < 6) {
          pen.fillStyle = "rgba(134,142,150,0.19)";
          pen.fillRect(Math.max(x0, x), top, Math.min(x1, x + dx) - Math.max(x0, x), high);
        }
        if (x >= x0 && hour % (span / 4) === 0) {
          pen.fillStyle = "rgba(134,142,150,0.36)"; pen.fillRect(x, top, 1, high);
          if (r) { pen.textAlign = "center"; pen.fillStyle = "#adb5bd"; pen.fillText(hourText(hour), x, bottom + 18); }
        }
      }
      pen.fillStyle = "#868e96"; pen.fillRect(x0, bottom, x1 - x0, 1);
      const refY = bottom - high * row.ref / max;
      for (let x = x0; x < x1; x += 8) pen.fillRect(x, refY, 4, 1);
      pen.strokeStyle = pen.fillStyle = row.color; pen.lineWidth = 3; pen.beginPath();
      let x, y, prev = -Infinity;
      for (let j = 0; j < H.n; j++) {
        const idx = (first + j) % SAMPLES, tm = H.time[idx];
        x = x0 + (tm - start) * dx; y = bottom - high * row.data[idx] / max;
        if (tm - prev > 0.5) pen.moveTo(x, y); else pen.lineTo(x, y);
        prev = tm;
      }
      pen.stroke(); pen.beginPath(); pen.arc(x, y, 4.5, 0, 2 * Math.PI); pen.fill();
    }
    H.tex.needsUpdate = true;
  }

  // НИВО ОС — схема с истинските органи, без човешка фигура (1 единица = 1 cm; органите са в общ мащаб, разстоянието мозък – жлези
  // е скъсено). Мозък с хипоталамус и хипофиза горе; двете надбъбречни жлези върху бъбреците, уретери и коремна аорта долу.
  // Лице към +z, лявата страна е +x. Пътищата на хормоните се смятат от положението на органите.
  // =====================================================================================
  const AXL = { s: 0.1, yH: 6.5, yK: -9, xK: 6.2, W: 9.2 };
  function buildAxis(ctx, T, G) {
    const g = new T.Group(); g.name = "lvAxis"; G.scene.add(g);
    const R = new T.Group(); R.scale.setScalar(AXL.s); g.add(R); ctx.bR = R; ctx.LV.axis = { g, S: R, base: 1 };
    const k = ctx.low ? 0.55 : 1, real = ctx.real; ctx.bk = k; ctx.bA = {};
    const pm = c => pmat(T, c, { emissiveIntensity: 0.35 });
    ctx.bp = { crh: pool(T, R, molGeo(T, "crh"), pm(COL.crh), 16, 1), acth: pool(T, R, molGeo(T, "acth"), pm(COL.acth), 50, 1), cort: pool(T, R, molGeo(T, "cort"), pm(COL.cort), 50, 1),
      ald: pool(T, R, molGeo(T, "ald"), pm(COL.ald), 24, 1), k: pool(T, R, new T.SphereGeometry(1, 10, 8), pm(COL.k), 40, 1), ang: pool(T, R, molGeo(T, "ang"), pm(COL.ang), 24, 1) };
    // --- мозък (полупрозрачен); хипоталамус и хипофиза от геометрията му ---
    const fin = Hp => { if (!ctx.dead) axisHP(ctx, T, Hp); };
    const fallback = () => { const m = new T.Mesh(lumpy(T, 1, 0, AXL.yH + 4.6, -1.2, 3, 6.8, 5.6, 8.2, 0.05), shellMat(T, COL.brain, 0.2, {}, real)); m.renderOrder = 1.2; R.add(m); fin(new T.Vector3(0, AXL.yH, 1.2)); };
    if (window.ORG && ORG.load) {
      ORG.load("brain", { transparent: true, opacity: real ? 0.3 : 0.34, clearcoat: 0.3 }).then(o => {
        if (ctx.dead) { if (o.userData.dispose) o.userData.dispose(); return; }
        fin(placeBrain(ctx, T, R, o)); orgUse(ctx, "axis", "brain");
      }).catch(e => { if (!ctx.dead) { console.warn("adrenal-3d: brain", e && e.message); fallback(); } });
    } else fallback();
    axisOrgans(ctx, T, R);
  }
  function placeBrain(ctx, T, R, o) {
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
    // B: anterior (−x) → +z; дължина на мозъка ≈16,5 cm; хипоталамусът застава на (0, AXL.yH)
    const k = 16.5 / Lx, ccx = (bb.min.x + bb.max.x) / 2; B.rotation.y = Math.PI / 2; B.scale.setScalar(k);
    B.position.set(-k * Hf.z, AXL.yH - k * Hf.y, k * ccx);
    R.add(B); B.updateMatrixWorld(true);
    ctx.brain = B; return new T.Vector3(k * Hf.z, k * Hf.y, -k * Hf.x).add(B.position);
  }
  function axisHP(ctx, T, H) {
    const R = ctx.bR, real = ctx.real, P = H.clone().add(new T.Vector3(0, -1.3, 0.4));
    ctx.hypM = new T.Mesh(lumpy(T, 0.65, H.x, H.y, H.z, 5, 1.2, 0.8, 1.0, 0.08), physMat(T, COL.brain, { roughness: 0.45, emissive: lin(T, COL.crh), emissiveIntensity: 0.3 }, real)); ctx.hypM.renderOrder = 1; R.add(ctx.hypM);
    const pit = new T.Group(); pit.position.copy(P); R.add(pit);
    ctx.pitM = new T.Mesh(lumpy(T, 0.48, 0, 0, 0.16, 6, 1.25, 0.8, 0.85, 0.06), physMat(T, COL.ant, { roughness: 0.45, emissive: lin(T, COL.acth), emissiveIntensity: 0.3 }, real)); pit.add(ctx.pitM);
    pit.add(new T.Mesh(lumpy(T, 0.35, 0, 0.04, -0.34, 7, 1, 0.85, 0.8, 0.06), physMat(T, COL.post, { roughness: 0.5 }, real)));
    R.add(new T.Mesh(tube(T, [[H.x, H.y - 0.4, H.z], [P.x, P.y + 0.5, P.z - 0.1], [P.x, P.y + 0.2, P.z - 0.2]], 0.12, 8, 8), physMat(T, COL.post, { roughness: 0.5 }, real)));
    ctx.hypG = new T.Mesh(new T.SphereGeometry(1.3, 20, 14), glowMat(T, COL.crh, 0.12)); ctx.hypG.position.copy(H); ctx.hypG.renderOrder = 1.5; R.add(ctx.hypG);
    ctx.pitG = new T.Mesh(new T.SphereGeometry(1.1, 20, 14), glowMat(T, COL.acth, 0.12)); ctx.pitG.position.copy(P); ctx.pitG.renderOrder = 1.5; R.add(ctx.pitG);
    ctx.bHp = H; ctx.bPp = P;
    axisPaths(ctx, T);
  }
  // надбъбречни жлези и бъбреци (BodyParts3D) в реалното им взаимно положение, бъбрек ≈11 cm; лявата страна — огледало, с ≈1,5 cm по-високо.
  // Уретерите са процедурни тръби; коремната аорта е отрязък от bp_aorta (в метри) между бифуркацията и нивото над жлезите.
  function axisOrgans(ctx, T, R) {
    const real = ctx.real, urls = ["m/bp_adrR.txt", "m/bp_kidR.txt", "m/bp_aorta.txt"];
    Promise.all(urls.map(u => ld(ctx, T, u).catch(() => null))).then(gs => {
      if (ctx.dead) return;
      if (!gs[0] || !gs[1]) return;
      gs.forEach(x => { if (x && !x.attributes.normal) x.computeVertexNormals(); });
      gs[0].computeBoundingBox(); gs[1].computeBoundingBox();
      const ab = gs[0].boundingBox, kb = gs[1].boundingBox, s = 11 / Math.max(1e-6, kb.max.y - kb.min.y), kc = kb.getCenter(new T.Vector3()), ac = ab.getCenter(new T.Vector3());
      ctx.mAdB = physMat(T, COL.gland, { roughness: 0.5, emissive: lin(T, COL.gland), emissiveIntensity: 0.1 }, real);
      const mK = physMat(T, COL.kid, { roughness: 0.55, emissive: lin(T, COL.kid), emissiveIntensity: 0.05 }, real);
      const mU = shellMat(T, COL.gland, 0.3, { emissive: lin(T, COL.gland), emissiveIntensity: 0.05 }, real);
      ctx.bO = {};
      [-1, 1].forEach(sd => {
        const gr = new T.Group(), sx = sd < 0 ? s : -s, yk = AXL.yK + (sd > 0 ? 1.5 : 0), xk = sd * AXL.xK; gr.scale.set(sx, s, s);
        gr.position.set(xk - kc.x * sx, yk - kc.y * s, -kc.z * s);
        const ad = new T.Mesh(gs[0], ctx.mAdB), kd = new T.Mesh(gs[1], mK); ad.renderOrder = kd.renderOrder = 1; gr.add(ad, kd); R.add(gr);
        const ure = [[sd * (AXL.xK - 2.3), yk - 0.7, 0.7], [sd * (AXL.xK - 2.9), yk - 3.6, 1.0], [sd * (AXL.xK - 3.3), yk - 7.4, 1.3], [sd * (AXL.xK - 3.7), AXL.yK - 10.6, 1.5]];
        const um = new T.Mesh(tube(T, ure, 0.3, 28, 8), mU); um.renderOrder = 1.1; R.add(um);
        ctx.bO[sd < 0 ? "R" : "L"] = { adr: new T.Vector3(ac.x * sx, ac.y * s, ac.z * s).add(gr.position), kid: new T.Vector3(xk, yk, 0), hil: new T.Vector3(sd * (AXL.xK - 2.3), yk, 0.7), ure };
      });
      if (gs[2] && gs[2].index) {
        const ga = gs[2], pa = ga.attributes.position.array, id = ga.index.array, y1 = 0.39, keep = []; let zs = 0, zn = 0;
        for (let q = 0; q < id.length; q += 3) { const a = id[q], b = id[q + 1], c = id[q + 2]; if (pa[3 * a + 1] < y1 && pa[3 * b + 1] < y1 && pa[3 * c + 1] < y1) keep.push(a, b, c); }
        for (let q = 0; q < pa.length; q += 3) if (pa[q + 1] < y1) { zs += pa[q + 2]; zn++; }
        ga.setIndex(keep); ga.translate(0, -0.3, zn ? -zs / zn : 0); ga.scale(100, 100, 100); ga.translate(0, AXL.yK, 1.0); ga.computeVertexNormals();
        ctx.mAoB = physMat(T, COL.aorta, { roughness: 0.6, clearcoat: 0.15, emissive: lin(T, COL.aorta), emissiveIntensity: 0.05, side: T.DoubleSide }, real);
        const ao = new T.Mesh(ga, ctx.mAoB); ao.renderOrder = 1; ao.frustumCulled = false; R.add(ao); ctx.aoB = ao;
      }
      const O = ctx.bO; ctx.bA.ang = O.R.kid.clone().add(new T.Vector3(-5.6, 1.2, 0));
      ctx.bA.ku = new T.Vector3(O.R.ure[3][0] - 4.9, O.R.ure[3][1] + 1.6, 1.5);
      axisPaths(ctx, T);
    });
  }
  function axisPaths(ctx, T) {
    if (!ctx.bHp || !ctx.bO || ctx.bS) return;
    const H = ctx.bHp, P = ctx.bPp, O = ctx.bO, R = ctx.bR, k = ctx.bk, W = AXL.W, A0 = [], F0 = [], D0 = [], K0 = [], G0 = [];
    // дъга ⊣ (кортизол → хипофиза и хипоталамус): дебелина ∝ FB; тъп край = потискане
    const fm = physMat(T, COL.cort, { transparent: true, opacity: 0.42, depthWrite: false, roughness: 0.4, emissive: lin(T, COL.cort), emissiveIntensity: 0.45 }, ctx.real), bg = new T.CylinderGeometry(1, 1, 1, 12);
    ctx.fbT = []; ctx.fbB = [];
    ["R", "L"].forEach(sd => { const o = O[sd], s = sd === "R" ? -1 : 1, A = o.adr, Hl = o.hil, ym = (A.y + P.y) / 2, ax = Math.abs(A.x);
      // ACTH: от хипофизата надолу по средата към всяка жлеза
      A0.push(mkPath(T, [P, [P.x + s * 0.5, P.y - 2.4, P.z + 0.3], [A.x * 0.72, A.y + 3.6, A.z + 0.9], [A.x, A.y + 0.9, A.z + 0.6]], 50));
      // кортизол: от жлезата по дъга встрани и нагоре до хипофизата (тръбата свършва с тъп край), после към хипоталамуса
      const fp = [[s * (ax + 1.2), A.y + 0.5, A.z + 0.6], [s * (W - 1.1), A.y + 1.9, 0.9], [s * W, ym + 0.4, 1.0], [s * (W - 2.0), P.y - 1.3, 1.1], [s * W * 0.5, P.y - 0.1, P.z + 0.4], [P.x + s * 2.0, P.y + 0.1, P.z + 0.3]];
      F0.push(mkPath(T, fp.concat([[P.x + s * 0.8, P.y + 0.35, P.z + 0.2], H]), 70));
      const ft = dynTube(T, fp, 70, 10), fb = new T.Mesh(ft.geo, fm); fb.renderOrder = 1.6; fb.frustumCulled = false; R.add(fb); ctx.fbT.push(ft);
      const e = fp[5], d = fp[4], bar = new T.Mesh(bg, fm); bar.position.set(e[0], e[1], e[2]); bar.rotation.z = Math.atan2(e[1] - d[1], e[0] - d[0]); bar.renderOrder = 1.6; R.add(bar); ctx.fbB.push(bar);
      // алдостерон: жлеза → хилус на бъбрека; K⁺: по уретера; ренин/Ang II: бъбрек → жлеза
      D0.push(mkPath(T, [A, [A.x + s * 0.5, A.y - 1.8, A.z + 1.2], [Hl.x - s * 0.2, Hl.y + 2.2, Hl.z + 0.9], Hl], 24));
      K0.push(mkPath(T, [Hl].concat(o.ure), 40));
      G0.push(mkPath(T, [[Hl.x, Hl.y - 0.8, Hl.z + 0.8], [Hl.x - s * 1.6, Hl.y + 1.6, Hl.z + 1.6], [A.x - s * 1.5, A.y - 1.2, A.z + 1.4], [A.x - s * 0.4, A.y - 0.2, A.z + 0.6]], 30));
    });
    const B = ctx.bp;
    ctx.bS = { crh: stream(B.crh, [mkPath(T, [H, [H.x + 0.2, H.y - 0.7, H.z + 0.2], P], 20)], 14, { size: 0.46, jit: 0.1, seed: 3 }),
      acth: stream(B.acth, A0, Math.round(50 * k), { size: 1.0, jit: 0.3, seed: 4 }), fb: stream(B.cort, F0, Math.round(50 * k), { size: 1.0, jit: 0.22, seed: 5 }),
      ald: stream(B.ald, D0, 24, { size: 0.9, jit: 0.14, seed: 7 }), k: stream(B.k, K0, Math.round(40 * k), { size: 0.24, jit: 0.06, seed: 8 }),
      ang: stream(B.ang, G0, 24, { size: 0.9, jit: 0.2, seed: 9 }) };
    ctx.bA.fb = new T.Vector3(W, P.y + 1, 1);
    ctx.bA.acth = new T.Vector3(-7.8, P.y - 0.3, 1);
    ctx.bA.ald = new T.Vector3(11, -5, 2);
    ctx.bA.ao = new T.Vector3(6.8, -15.2, 2);
  }
  function updAxis(ctx, S, dt, t) {
    const k = ctx.bk, B = ctx.bS, a = clamp(S.CRH, 0, 5), b = clamp(lg2(S.Aeff / 38), 0, 4.2), f = clamp(S.FB / 14, 0, 6);
    if (ctx.hypM) { ctx.hypM.material.emissiveIntensity = 0.1 + 0.3 * a; ctx.hypG.material.opacity = 0.04 + 0.08 * Math.min(a, 3) * (0.85 + 0.15 * Math.sin(t * 3)); ctx.pitM.material.emissiveIntensity = 0.1 + 0.25 * b; ctx.pitG.material.opacity = 0.03 + 0.07 * b; }
    if (ctx.mAdB) ctx.mAdB.emissiveIntensity = 0.05 + 0.18 * b * (0.9 + 0.1 * Math.sin(t * 2.2));
    if (ctx.mAoB) { ctx.aph = ((ctx.aph || 0) + dt * 1.2) % 1; const pu = Math.exp(-Math.pow((ctx.aph - 0.1) * 8, 2)); ctx.aoB.scale.x = 1 + 0.12 * pu * clamp((S.MAP - 60) / 35, 0, 1.6); ctx.mAoB.emissiveIntensity = (0.03 + 0.24 * pu) * clamp(S.MAP / 93, 0.5, 1.6); }

    if (B) {
      runS(B.crh, 10 * Math.min(a, 1.6) * k, 0.3 * Math.sqrt(a + 0.05), dt, t);
      runS(B.acth, 16 * b * k, 0.1, dt, t);
      runS(B.fb, 14 * clamp(S.Cort / 14, 0, 4) * k, 0.08, dt, t);
      runS(B.ald, 7 * clamp(S.Ald / 6, 0, 3.5), 0.14, dt, t);
      runS(B.k, 10 * clamp(S.UK / 100, 0, 4) * k, 0.1, dt, t);
      runS(B.ang, 8 * clamp(lg2(S.AngII), 0, 3), 0.12, dt, t);
    }
    if (ctx.fbT) { const r = clamp(0.32 * f, 0.05, 0.88); for (let j = 0; j < ctx.fbT.length; j++) { ctx.fbT[j].set(r); ctx.fbB[j].scale.set(r * 1.15, 1 + 2.4 * r, r * 1.15); } }
  }

  // =====================================================================================
  // НИВО ХИПОТАЛАМУС – ХИПОФИЗА (1 ед. = 1 mm) с увеличен кортикотроф (1 ед. = 1 µm, отдясно)
  // =====================================================================================
  function buildPortal(ctx, T, G) {
    const S = lvl(ctx, G, "hyp", 0.22), real = ctx.real, k = ctx.low ? 0.6 : 1;
    const add = (g, m, ro) => { const me = new T.Mesh(g, m); me.renderOrder = ro || 0; S.add(me); return me; };
    add(lumpy(T, 1, 0, 7.4, -0.4, 3, 6.4, 3.3, 4.6, 0.06, 30), shellMat(T, COL.brain, 0.2, {}, real), 4);
    add(lumpy(T, 1, 0, 3.4, 0.5, 4, 2.1, 1.3, 1.7, 0.06), shellMat(T, COL.brain, 0.3, {}, real), 4);
    add(tube(T, [[0, 3.0, 0.3], [0, 0.6, 0.1], [0, -1.9, -0.4], [0, -3.6, -1.4]], 1.0, 30, 16), shellMat(T, COL.post, 0.32, {}, real), 4);
    add(lumpy(T, 1, 0, -6.0, -2.3, 7, 3.1, 2.7, 2.1, 0.05, 28), physMat(T, COL.post, { roughness: 0.55, transparent: true, opacity: 0.88 }, real), 2);
    add(lumpy(T, 1, 0, -6.6, 1.5, 8, 5.4, 3.3, 3.0, 0.05, 32), shellMat(T, COL.ant, 0.5, { roughness: 0.5 }, real), 3);
    // CRH неврони (PVN) и аксони към срединното възвишение
    const nm = physMat(T, COL.brain, { roughness: 0.45, emissive: lin(T, COL.crh), emissiveIntensity: 0.3 }, real), axG = [], soma = [];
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
    // CRH: сома → аксон → бримка → портална вена → плексус
    const paths = [];
    plex.forEach((pl, c) => { const j = (c / 3) | 0, s = [0, 1, 4][j], x = XT[s], P0 = pv[j];
      paths.push(mkPath(T, [SOM[s], [SOM[s][0] * 0.6, 6.0, 0.5], [x, 3.9, 1.0], [x + 0.25, 3.95, 1.1], [x + 0.4, 2.8, 1.5]].concat(P0.slice(0, 3), pl), 120)); });
    ctx.ppT = pool(T, S, molGeo(T, "crh"), pmat(T, COL.crh, { emissiveIntensity: 0.3 }), 90, 5);
    ctx.ppS = pool(T, S, molGeo(T, "acth"), pmat(T, COL.acth, { emissiveIntensity: 0.25 }), 40, 5);
    ctx.psT = stream(ctx.ppT, paths, Math.round(90 * k), { size: 0.3, jit: 0.05, seed: 7, fade: 0.04 });
    ctx.psS = stream(ctx.ppS, [mkPath(T, [[-1.2, -6.6, 2.0], [0.4, -7.0, 2.0], [1.5, -7.2, 1.8]].concat(vout), 40), mkPath(T, [[1.4, -5.5, 2.6], [1.6, -6.8, 2.0]].concat(vout), 40)], Math.round(36 * k), { size: 0.32, jit: 0.1, seed: 8 });
    const sc = scaleBar(T, 5, "5 mm", 0.7); if (sc) { sc.position.set(-8.5, -11.2, 1); S.add(sc); }
    ctx.pA = { hyp: new T.Vector3(-4.2, 10.4, 0.5), me: new T.Vector3(-2.6, 3.1, 1.6), pv: new T.Vector3(-1.8, -0.6, 1.6), ant: new T.Vector3(3.6, -4.4, 3.2) };
  }
  function buildHyp(ctx, T, G) {
    buildPortal(ctx, T, G); const S = ctx.LV.hyp.S, k = ctx.low ? 0.6 : 1;
    const par = new T.Group(); par.position.set(13.2, -5.2, 1.2); par.scale.setScalar(0.62); S.add(par); ctx.pitPar = par;
    buildPit(ctx, T, G);
    ctx.tsD = stream(ctx.tp.t3, ctx.tsF.paths, Math.round(24 * k), { size: 0.36, jit: 0.15, seed: 9 });
    // лупа: две тънки линии от предния дял към увеличения кортикотроф
    const lp = new Float32Array([4.8, -5.6, 2.6, 10.4, -2.2, 1.2, 4.8, -7.4, 2.6, 10.4, -7.6, 1.2]), lg = new T.BufferGeometry(); lg.setAttribute("position", new T.BufferAttribute(lp, 3));
    S.add(new T.LineSegments(lg, new T.LineBasicMaterial({ color: 0x868e96, transparent: true, opacity: 0.55 })));
    const w = v => v.clone().multiplyScalar(0.62).add(par.position);
    ctx.hA = { pvn: ctx.pA.hyp, pv: ctx.pA.pv, cto: w(new T.Vector3(-3.5, 7.2, 1.5)), gr: w(new T.Vector3(GR_SITES[0][0] + 0.8, GR_SITES[0][1] - 1.4, GR_SITES[0][2] + 0.5)) };
  }
  function updHyp(ctx, S, dt, t) {
    const a = clamp(S.CRH, 0, 5), b = clamp(lg2(S.ACTH / 38), 0, 4.2);
    ctx.pN.material.emissiveIntensity = 0.1 + 0.25 * Math.min(a, 3) * (0.85 + 0.15 * Math.sin(t * 2.5));
    runS(ctx.psT, 22 * Math.min(a, 4), 0.05 * Math.sqrt(a + 0.05), dt, t); runS(ctx.psS, 10 * b, 0.12, dt, t);
    endP(ctx.ppT); endP(ctx.ppS); updPit(ctx, S, dt, t);
  }
  const CC = [0, 0.6, 0], CR = 6, NUC = [-1.4, 1.4, -0.4], GR_SITES = [[1.7, -0.9, 1.4], [2.7, 0.9, 0.9], [-3.4, -2.2, 1.3]];
  function buildPit(ctx, T, G) {
    const S = new T.Group(), real = ctx.real, k = ctx.low ? 0.6 : 1; ctx.pitPar.add(S); ctx.pitS = S;
    const cell = new T.Mesh(lumpy(T, CR, CC[0], CC[1], CC[2], 9, 1.08, 0.95, 0.9, 0.035, 40), shellMat(T, COL.cell, 0.16, {}, real)); cell.renderOrder = 4; S.add(cell);
    
    ctx.nucM = physMat(T, COL.nuc, { roughness: 0.5, transparent: true, opacity: 0.9, emissive: lin(T, COL.gr), emissiveIntensity: 0.2 }, real);
    S.add(new T.Mesh(lumpy(T, 2.5, NUC[0], NUC[1], NUC[2], 4, 1, 0.92, 0.95, 0.05, 30), ctx.nucM));
    ctx.nucG = new T.Mesh(new T.SphereGeometry(3.3, 24, 16), glowMat(T, COL.gr, 0.1)); ctx.nucG.position.set(NUC[0], NUC[1], NUC[2]); ctx.nucG.renderOrder = 6; S.add(ctx.nucG);
    // ЕР и цитозолни GR
    const er = merge(T, [tube(T, [[-4.5, -2.6, 1.0], [-3.4, -2.2, 1.3], [-1.5, -2.8, 1.2], [0.6, -1.6, 1.4], [1.7, -0.9, 1.4], [2.7, 0.9, 0.9], [2.4, 2.8, 0.4]], 0.16, 60, 6)]);
    const erM = new T.Mesh(er, physMat(T, COL.cell, { roughness: 0.5, transparent: true, opacity: 0.7 }, real)); erM.renderOrder = 1; S.add(erM);
    protInst(ctx, T, S, GR_SITES.map(p => slot(T, p, [0, 1, 0])), COL.gr, 0.95, null, { seed: 5, sx: 1, sy: 0.9, sz: 1, em: 0.15 });
    // CRH рецептори по долната (към капиляра) мембрана
    const rs = [], R = RNG(31); let tries = 0;
    while (rs.length < 9 && tries++ < 400) { const th = R() * Math.PI * 2, y = -0.95 + R() * 0.8, r = Math.sqrt(1 - y * y), d = new T.Vector3(r * Math.cos(th), y, r * Math.sin(th)); if (d.z < -0.2 || Math.abs(d.x) > 0.8) continue;
      rs.push(slot(T, [CC[0] + d.x * CR * 1.08, CC[1] + d.y * CR * 0.95, CC[2] + d.z * CR * 0.9], [d.x, d.y, d.z])); }
    ctx.rSl = rs; protInst(ctx, T, S, rs, COL.crhR, 0.9, "m/mol/gpcr_r.txt", { mem: true, seed: 8, em: 0.1 });
    // капиляр (вторичен плексус): фенестриран ендотел, еритроцити
    S.add(Object.assign(new T.Mesh(tube(T, [[-9.5, -9.6, 0], [0, -9.4, 0], [9.5, -9.6, 0]], 2.9, 40, 28), shellMat(T, COL.port, 0.1, { envMapIntensity: 0.4 }, real)), { renderOrder: 5 }));
    ctx.tp = { rbc: pool(T, S, molGeo(T, "rbc"), physMat(T, 0x6e1216, { roughness: 0.62, clearcoat: 0.2, envMapIntensity: 0.4 }, real), 24, 1),
      trh: pool(T, S, molGeo(T, "crh"), pmat(T, COL.crh, { emissiveIntensity: 0.3 }), 40, 1), gr: pool(T, S, new T.SphereGeometry(1, 14, 10), pmat(T, COL.acth, { roughness: 0.38, emissiveIntensity: 0.2 }), 90, 1),
      t4: pool(T, S, molGeo(T, "cort"), pmat(T, COL.cort, { emissiveIntensity: 0.3 }), 60, 1), t3: pool(T, S, molGeo(T, "dex"), pmat(T, COL.dex, { emissiveIntensity: 0.3 }), 40, 1) };
    const rb = []; for (let j = 0; j < 3; j++) rb.push(mkPath(T, [[-9.5, -9.5 + (j - 1) * 0.9, (j - 1) * 0.7], [9.5, -9.5 + (j - 1) * 0.7, (1 - j) * 0.5]]));
    ctx.tsR = stream(ctx.tp.rbc, rb, 12, { size: 2.1, fade: 0.05, spin: 0.15, seed: 2 });
    ctx.tsT = stream(ctx.tp.trh, rs.map((s, j) => mkPath(T, [[-6 + j * 1.4, -9.5, 0.5], [s.p.x + s.n.x * 2.2, s.p.y + s.n.y * 2.2, s.p.z + s.n.z * 2.2], [s.p.x + s.n.x * 0.5, s.p.y + s.n.y * 0.5, s.p.z + s.n.z * 0.5]], 24)), Math.round(40 * k), { size: 0.32, jit: 0.15, seed: 4, fade: 0.08 });
    const ex = j => mkPath(T, [[0.4 + j * 0.5, -1.6 + j * 0.3, 0.6], [1.2 + j * 0.7, -4.0, 0.9], [1.6 + j * 0.8, -5.4, 0.9], [2.4 + j, -7.2, 0.8], [4 + j, -8.8, 0.6], [9.2, -9.4, 0.4]], 40);
    ctx.tsG = stream(ctx.tp.gr, [ex(0), ex(1), ex(2)], Math.round(50 * k), { size: 0.22, jit: 0.25, seed: 6, fade: 0.05, spin: 0 });
    ctx.tsF = stream(ctx.tp.t4, [mkPath(T, [[-7, -9.0, 1.0], [-4.2, -6.2, 1.4], [-3.4, -2.2, 1.3]], 24), mkPath(T, [[-3, -8.8, 1.0], [0.5, -5.6, 1.6], [1.7, -0.9, 1.4]], 24), mkPath(T, [[-1, -8.8, 0.8], [2.6, -5.0, 1.2], [2.7, 0.9, 0.9]], 24)], Math.round(26 * k), { size: 0.36, jit: 0.15, seed: 7 });
    ctx.tsN = stream(ctx.tp.t4, GR_SITES.map(d => mkPath(T, [d, [(d[0] + NUC[0]) / 2, (d[1] + NUC[1]) / 2 + 0.6, 1.6], [NUC[0], NUC[1], NUC[2] + 0.6]], 24)), Math.round(24 * k), { size: 0.34, jit: 0.1, seed: 8 });
    // запас гранули под мембраната (брой ∝ log ACTH)
    const gs = [], R2 = RNG(41); for (let j = 0; j < 40; j++) { const th = -Math.PI / 2 + (R2() - 0.5) * 2.2, r = CR * (0.72 + 0.2 * R2()); gs.push(new T.Vector3(CC[0] + r * Math.cos(th) * 1.05 + 1.0, CC[1] + r * Math.sin(th) * 0.9, (R2() - 0.3) * 3.2)); }
    ctx.grS = gs;
    const sc = scaleBar(T, 5, "5 µm", 0.7); if (sc) { sc.position.set(-6, -13.6, 2); S.add(sc); }
    ctx.tA = { cell: new T.Vector3(-4.8, 5.6, 1.5), gr: new T.Vector3(4.6, -3.2, 1.8), nuc: new T.Vector3(-1.4, 4.4, 0.5), cap: new T.Vector3(-8.5, -12.6, 1.5) };
  }
  function updPit(ctx, S, dt, t) {
    const a = clamp(S.CRH, 0, 5), b = clamp(lg2(S.ACTH / 38), 0, 4.2), P = ctx.tp, F = clamp(S.FB / 14, 0, 6), dx = Math.max(0, S.FB - S.Cort) / 14;
    ctx.nucM.emissiveIntensity = 0.06 + 0.16 * Math.min(F, 4); ctx.nucG.material.opacity = 0.02 + 0.04 * Math.min(F, 4);
    runS(ctx.tsR, 9, 0.05, dt, t); runS(ctx.tsT, 9 * Math.min(a, 4), 0.12, dt, t);
    // секреция гасне при висок FB (ACTH се определя от модела — показваме го)
    runS(ctx.tsG, 12 * Math.min(b, 3.5), 0.07, dt, t);
    runS(ctx.tsF, 8 * clamp(S.Cort / 14, 0, 3.5), 0.1, dt, t); runS(ctx.tsD, 8 * clamp(dx, 0, 3.5), 0.1, dt, t); runS(ctx.tsN, 7 * Math.min(F, 3.5), 0.1, dt, t);
    const ng = Math.round(clamp(10 * b, 0, 40)); for (let j = 0; j < ng; j++) put(P.gr, ctx.grS[j], 0.2, null);
    for (const k in P) endP(P[k]);
  }

  // =====================================================================================
  // НИВО НАДБЪБРЕЧНА ЖЛЕЗА (1 ед. = 1 cm): дясната жлеза в коронален разрез (z = 0), бъбрек, съдове
  // =====================================================================================
  const ADR_SEC = [[0.3,1.502],[0.362,1.466],[0.424,1.431],[0.483,1.392],[0.544,1.356],[0.6,1.312],[0.651,1.263],[0.7,1.211],[0.746,1.157],[0.788,1.099],[0.828,1.04],[0.863,0.979],[0.897,0.916],[0.926,0.851],[0.954,0.786],[0.98,0.719],[1.002,0.652],[1.023,0.584],[1.044,0.516],[1.059,0.446],[1.074,0.377],[1.088,0.307],[1.104,0.238],[1.125,0.17],[1.147,0.102],[1.166,0.033],[1.181,-0.036],[1.195,-0.106],[1.202,-0.177],[1.206,-0.248],[1.204,-0.319],[1.196,-0.389],[1.182,-0.459],[1.164,-0.528],[1.14,-0.595],[1.115,-0.662],[1.088,-0.727],[1.066,-0.795],[1.044,-0.862],[1.02,-0.929],[0.996,-0.996],[0.971,-1.063],[0.946,-1.129],[0.92,-1.195],[0.892,-1.261],[0.857,-1.323],[0.817,-1.382],[0.773,-1.437],[0.72,-1.484],[0.657,-1.517],[0.589,-1.536],[0.519,-1.548],[0.449,-1.561],[0.379,-1.575],[0.31,-1.593],[0.246,-1.623],[0.19,-1.666],[0.14,-1.717],[0.094,-1.771],[0.056,-1.831],[0.023,-1.894],[0.0,-1.962],[-0.022,-2.029],[-0.051,-2.094],[-0.098,-2.145],[-0.168,-2.151],[-0.232,-2.12],[-0.294,-2.086],[-0.359,-2.057],[-0.425,-2.031],[-0.489,-2.0],[-0.548,-1.961],[-0.607,-1.921],[-0.66,-1.874],[-0.712,-1.825],[-0.76,-1.773],[-0.807,-1.72],[-0.853,-1.665],[-0.898,-1.61],[-0.944,-1.556],[-0.99,-1.501],[-1.036,-1.448],[-1.087,-1.398],[-1.14,-1.35],[-1.193,-1.303],[-1.228,-1.241],[-1.249,-1.173],[-1.258,-1.103],[-1.264,-1.032],[-1.275,-0.962],[-1.295,-0.893],[-1.326,-0.829],[-1.357,-0.765],[-1.388,-0.702],[-1.407,-0.633],[-1.403,-0.563],[-1.392,-0.493],[-1.387,-0.422],[-1.38,-0.351],[-1.369,-0.281],[-1.356,-0.211],[-1.336,-0.143],[-1.316,-0.074],[-1.291,-0.008],[-1.262,0.057],[-1.228,0.119],[-1.192,0.181],[-1.161,0.244],[-1.134,0.31],[-1.113,0.378],[-1.101,0.448],[-1.089,0.518],[-1.076,0.588],[-1.059,0.657],[-1.028,0.721],[-0.994,0.783],[-0.956,0.843],[-0.928,0.906],[-0.924,0.977],[-0.91,1.046],[-0.892,1.115],[-0.864,1.18],[-0.826,1.24],[-0.781,1.295],[-0.729,1.344],[-0.675,1.39],[-0.62,1.435],[-0.564,1.479],[-0.501,1.512],[-0.436,1.539],[-0.369,1.564],[-0.302,1.589],[-0.236,1.615],[-0.168,1.637],[-0.098,1.643],[-0.027,1.636],[0.042,1.618],[0.108,1.594],[0.174,1.567],[0.238,1.535]];
  function buildAdr(ctx, T, G) {
    const S = lvl(ctx, G, "adr", 0.5), real = ctx.real, lo = ctx.low, V = (x, y, z) => new T.Vector3(x, y, z);
    G.ren.localClippingEnabled = true;
    const OP = ADR_SEC, NP = OP.length, seg = []; let per = 0;
    for (let i = 0; i < NP; i++) { const a = OP[i], b = OP[(i + 1) % NP], l = Math.hypot(b[0] - a[0], b[1] - a[1]); seg.push([a[0], a[1], b[0], b[1], per, l]); per += l; }
    const inside = (x, y) => { let c = false; for (let i = 0, j = NP - 1; i < NP; j = i++) { const xi = OP[i][0], yi = OP[i][1], xj = OP[j][0], yj = OP[j][1]; if ((yi > y) !== (yj > y) && x < (xj - xi) * (y - yi) / (yj - yi) + xi) c = !c; } return c; };
    const near = (x, y) => { let best = 1e9, pp = 0; for (const [ax, ay, bx, by, p0, l] of seg) { const dx = bx - ax, dy = by - ay, u = clamp(((x - ax) * dx + (y - ay) * dy) / (l * l), 0, 1), qx = ax + u * dx - x, qy = ay + u * dy - y, d = qx * qx + qy * qy; if (d < best) { best = d; pp = p0 + u * l; } } return [Math.sqrt(best), pp]; };
    let X0 = 1e9, X1 = -1e9, Y0 = 1e9, Y1 = -1e9; OP.forEach(([x, y]) => { X0 = Math.min(X0, x); X1 = Math.max(X1, x); Y0 = Math.min(Y0, y); Y1 = Math.max(Y1, y); }); X0 -= 0.05; X1 += 0.05; Y0 -= 0.05; Y1 += 0.05;
    const NX = lo ? 96 : 144, NY = Math.round(NX * (Y1 - Y0) / (X1 - X0)), DM = 1.6, dd = new Float32Array(NX * NY), sp = new Float32Array(NX * NY); let deep = [0, 0, 0];
    for (let j = 0; j < NY; j++) for (let i = 0; i < NX; i++) { const x = X0 + (i + 0.5) / NX * (X1 - X0), y = Y0 + (j + 0.5) / NY * (Y1 - Y0), k = j * NX + i; if (!inside(x, y)) continue; const [d, p] = near(x, y); dd[k] = d; sp[k] = 0.5 + 0.5 * Math.sin(p * 80 + Math.sin(p * 6.1) * 2); if (d > deep[2]) deep = [x, y, d]; }
    const RR = Math.round(0.35 / (X1 - X0) * NX), tm = new Float32Array(NX * NY), dl = new Float32Array(NX * NY);
    for (let j = 0; j < NY; j++) for (let i = 0; i < NX; i++) { let m = 0; for (let q = Math.max(0, i - RR); q <= Math.min(NX - 1, i + RR); q++) m = Math.max(m, dd[j * NX + q]); tm[j * NX + i] = m; }
    for (let j = 0; j < NY; j++) for (let i = 0; i < NX; i++) { let m = 0; for (let q = Math.max(0, j - RR); q <= Math.min(NY - 1, j + RR); q++) m = Math.max(m, tm[q * NX + i]); dl[j * NX + i] = Math.max(m, dd[j * NX + i], 0.02); }
    const tx = new Uint8Array(NX * NY * 4); for (let k = 0; k < NX * NY; k++) { tx[4 * k] = Math.round(clamp(dd[k] / DM, 0, 1) * 255); tx[4 * k + 1] = Math.round(clamp(dl[k] / DM, 0, 1) * 255); tx[4 * k + 2] = Math.round(sp[k] * 255); tx[4 * k + 3] = 255; }
    const FT = new T.DataTexture(tx, NX, NY, T.RGBAFormat); FT.magFilter = FT.minFilter = T.LinearFilter; FT.needsUpdate = true; ctx.adrTex = FT;
    const C3 = h => new T.Color(h);
    // тъкан: капсула (розово-кафява) → гломерулоза → фасцикулата (коралова, богата на липиди) → ретикуларис (тъмна) → медула (сиво-червена); акцентът свети ∝ секрецията
    const U = ctx.adrU = { F: { value: FT }, bb: { value: new T.Vector4(X0, Y0, X1 - X0, Y1 - Y0) }, DM: { value: DM }, tCx: { value: 0.32 }, fG: { value: 0.15 }, fR: { value: 0.1 }, cap: { value: 0.035 },
      cCap: { value: C3(0x9a5a4c) }, cG: { value: C3(0xb86a58) }, cF: { value: C3(0xcf7f5f) }, cR: { value: C3(0x7a3a3a) }, cM: { value: C3(0x86505a) },
      eG: { value: C3(COL.zg) }, eF: { value: C3(COL.zf) }, eR: { value: C3(COL.zr) }, eM: { value: C3(COL.med) }, aG: { value: 0.2 }, aF: { value: 0.2 }, aR: { value: 0.2 }, pale: { value: 0 }, vl: { value: new T.Vector2(deep[0], deep[1]) } };
    const faceM = new T.ShaderMaterial({ uniforms: U, side: T.DoubleSide,
      vertexShader: "varying vec2 vP;void main(){vP=position.xy;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0);}",
      fragmentShader: "uniform sampler2D F;uniform vec4 bb;uniform float DM,tCx,fG,fR,cap,aG,aF,aR,pale;uniform vec3 cCap,cG,cF,cR,cM,eG,eF,eR,eM;uniform vec2 vl;varying vec2 vP;" +
        "float hs(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}" +
        "void main(){vec4 t=texture2D(F,(vP-bb.xy)/bb.zw);float d=t.r*DM,dl=max(t.g*DM,0.02);float C=min(dl,tCx);float u=(d-cap)/max(0.01,C-cap);vec3 c;float ln=0.0;" +
        "if(d<cap){c=cCap;}else if(d>C+0.004){c=cM*(0.88+0.12*hs(floor(vP*90.0)))+eM*0.12;ln=1.0-smoothstep(0.0,0.012,d-C);}" +
        "else if(u<fG){c=mix(cG,eG,0.12+0.5*aG)*(0.92+0.08*hs(floor(vP*60.0)));ln=smoothstep(fG-0.03,fG,u);}" +
        "else if(u<1.0-fR){c=mix(cF*(0.86+0.16*t.b),eF,0.08+0.42*aF);ln=smoothstep(1.0-fR-0.025,1.0-fR,u);}" +
        "else{c=mix(cR,eR,0.1+0.5*aR);}" +
        "c=mix(c,vec3(0.62,0.55,0.56),pale*step(cap,d)*step(d,C));c=mix(c,c*0.72,ln*0.8);" +
        "float vd=length(vP-vl);if(vd<0.11){c=mix(vec3(0.16,0.19,0.32),c*0.6,smoothstep(0.08,0.11,vd));}" +
        "c*=0.93+0.07*hs(floor(vP*140.0));gl_FragColor=vec4(c,1.0);}" });
    const gland = new T.Group(); S.add(gland); ctx.gland = gland;
    const face = new T.Mesh(new T.ShapeGeometry(new T.Shape(OP.map(([x, y]) => new T.Vector2(x, y))), 1), faceM); face.position.z = 0.004; gland.add(face);
    const cut = new T.Plane(new T.Vector3(0, 0, -1), 0);
    const add = (url, mat, par, ro, cb) => ld(ctx, T, url).then(g => { if (!g || ctx.dead) return; if (!g.attributes.normal) g.computeVertexNormals(); const o = new T.Mesh(g, mat); o.renderOrder = ro || 0; (par || S).add(o); if (cb) cb(o); }).catch(() => {});
    const glM = physMat(T, COL.gland, { roughness: 0.55, side: T.DoubleSide, emissive: lin(T, COL.gland), emissiveIntensity: 0.06 }, real); glM.clippingPlanes = [cut]; ctx.glM = glM;
    add("m/bp_adrR.txt", glM, gland);
    add("m/bp_kidR.txt", physMat(T, 0x6e3029, { roughness: 0.78, clearcoat: 0.1, clearcoatRoughness: 0.6, emissive: lin(T, COL.kid), emissiveIntensity: 0.03 }, real));
    add("m/bp_renA.txt", physMat(T, COL.aorta, { roughness: 0.42 }, real)); add("m/bp_renV.txt", physMat(T, COL.vein, { roughness: 0.42 }, real));
    { add("m/bp_ivc.txt", physMat(T, COL.vein, { roughness: 0.4, transparent: true, opacity: 0.45, depthWrite: false }, real), S, 2);
      add("m/bp_aorta.txt", physMat(T, COL.aorta, { roughness: 0.42, emissive: lin(T, COL.aorta), emissiveIntensity: 0.06 }, real)); }
    // опорни точки по контура
    const pick = (dx, dy, inw) => { let b = -1e9, q = OP[0]; for (const p of OP) { const v = p[0] * dx + p[1] * dy; if (v > b) { b = v; q = p; } } const Lq = Math.hypot(q[0] - deep[0], q[1] - deep[1]) || 1, w = inw || 0; return [q[0] + (deep[0] - q[0]) / Lq * w, q[1] + (deep[1] - q[1]) / Lq * w]; };
    const pV = (q, z, s) => V(q[0] * (s || 1), q[1] * (s || 1), z == null ? 0.05 : z);
    // надбъбречни артерии: горна, средна (от аортата), долна (от бъбречната); централна вена → долна куха вена
    const aT = pick(-0.35, 1), aM = pick(1, 0.35), aB = pick(0.15, -1);
    const aC = [[V(-2.4, 5.4, -1.2), V(-1.6, 3.6, -0.4), V(aT[0] - 0.2, aT[1] + 0.6, 0.06), pV(aT, 0.05, 1.03)], [V(8.5, 3.4, -1.6), V(2.9, 1.3, -0.6), V(aM[0] + 0.6, aM[1] + 0.2, 0.08), pV(aM, 0.05, 1.03)],
      [V(0.6, -5.4, 1.6), V(0.6, -4.0, 0.9), V(aB[0] + 0.2, aB[1] - 0.7, 0.2), pV(aB, 0.05, 0.99)]];
    const vm = physMat(T, COL.aorta, { roughness: 0.42 }, real); aC.forEach(p => gland.add(new T.Mesh(tube(T, p, 0.07, 28, 8), vm)));
    const IVC = [2.52, -0.04, 6.05], mE = pick(1, 0.05), vP = [V(deep[0], deep[1], 0.05), V((deep[0] + mE[0]) / 2, (deep[1] + mE[1]) / 2 + 0.05, 0.07), V(mE[0] + 0.15, mE[1], 0.25), V(mE[0] + 0.6, mE[1] + 0.05, 1.6), V(IVC[0] - 0.25, IVC[1], IVC[2] - 0.9), V(IVC[0] - 0.05, IVC[1] + 0.05, IVC[2] - 0.3)];
    gland.add(new T.Mesh(tube(T, vP, 0.1, 30, 8), physMat(T, COL.vein, { roughness: 0.42 }, real)));
    const vO = vP.concat([V(IVC[0], IVC[1] + 0.8, IVC[2] - 0.6), V(IVC[0] - 0.1, IVC[1] + 5, IVC[2] - 0.5)]);
    // частици: ACTH по горната и долната артерия, Ang II по средната; хормони от зоните → централна вена
    const kk = lo ? 0.6 : 1, pm = c => pmat(T, c, { emissiveIntensity: 0.35 });
    ctx.ap = { acth: pool(T, gland, molGeo(T, "acth"), pm(COL.acth), 40, 3), ang: pool(T, gland, molGeo(T, "ang"), pm(COL.ang), 30, 3), ald: pool(T, gland, molGeo(T, "ald"), pm(COL.zg), 30, 3),
      cort: pool(T, gland, molGeo(T, "cort"), pm(COL.zf), 50, 3), and: pool(T, gland, molGeo(T, "cort"), pm(COL.zr), 30, 3) };
    const ins = (q, c) => [q[0] + (deep[0] - q[0]) * c, q[1] + (deep[1] - q[1]) * c];
    const outC = (q) => mkPath(T, [V(q[0], q[1], 0.08), V((q[0] + deep[0]) / 2, (q[1] + deep[1]) / 2, 0.08)].concat(vO), 60);
    const zP = (dx, dy) => { const a = pick(dx, dy); return a; };
    ctx.aS = { acth: stream(ctx.ap.acth, [mkPath(T, aC[0], 30), mkPath(T, aC[2], 30)], Math.round(36 * kk), { size: 0.17, jit: 0.03, seed: 3 }),
      ang: stream(ctx.ap.ang, [mkPath(T, aC[1], 30)], Math.round(24 * kk), { size: 0.17, jit: 0.03, seed: 4 }),
      ald: stream(ctx.ap.ald, [outC(ins(zP(-1, -0.3), 0.03)), outC(ins(zP(-0.6, 0.8), 0.03))], Math.round(26 * kk), { size: 0.15, jit: 0.02, seed: 5 }),
      cort: stream(ctx.ap.cort, [outC(ins(zP(-0.5, 1), 0.12)), outC(ins(zP(-1, 0.1), 0.12)), outC(ins(zP(0.2, -1), 0.1))], Math.round(46 * kk), { size: 0.15, jit: 0.02, seed: 6 }),
      and: stream(ctx.ap.and, [outC(ins(zP(-1, 0.4), 0.25)), outC(ins(zP(0.3, -1), 0.22))], Math.round(26 * kk), { size: 0.14, jit: 0.02, seed: 7 }) };
    // опорни точки на етикетите (в рамката на жлезата; мащабът ѝ ∝ Mass)
    ctx.adrL = { g: pick(-0.35, 1), f: pick(-1, 0.15), r: pick(0.15, -1), deep, lab: [V(0, 0, 0), V(0, 0, 0), V(0, 0, 0), V(0, 0, 0)] };
    const sc = scaleBar(T, 1, "1 cm", 0.26); if (sc) { sc.position.set(-1.55, -2.04, 0.8); S.add(sc); }
  }
  function zonePoint(A, q, d, o) {
    const dx = A.deep[0] - q[0], dy = A.deep[1] - q[1], length = Math.hypot(dx, dy) || 1;
    o.set(q[0] + dx * d / length, q[1] + dy * d / length, 0.05);
  }
  function updAdr(ctx, S, dt, t) {
    const U = ctx.adrU, res = clamp((S.p.res == null ? 100 : S.p.res) / 100, 0, 1), m = clamp(S.Mass * Math.max(0.05, res), 0.06, 2.2), gA = clamp(Math.sqrt(Math.max(0, S.AngII) * Math.exp((S.K - 4.2) / 0.6)), 0.4, 1.9);
    const gs = 0.82 + 0.18 * Math.sqrt(m); ctx.gland.scale.setScalar(gs);
    U.tCx.value = clamp(0.6 * Math.sqrt(m), 0.12, 0.95); U.fG.value = clamp(0.15 * gA, 0.05, 0.3); U.fR.value = clamp(0.1 * Math.sqrt(m), 0.05, 0.16); U.pale.value = 0.7 * (1 - res);
    U.aG.value = clamp(S.Ald / 12, 0, 1); U.aF.value = clamp(S.Cort / 28, 0, 1); U.aR.value = clamp(S.And / 2.5, 0, 1);
    ctx.glM.emissiveIntensity = 0.04 + 0.1 * clamp(lg2(S.Aeff / 38), 0, 3);
    const A = ctx.adrL, Cx = U.tCx.value, cap = U.cap.value, fg = U.fG.value, fr = U.fR.value, dG = cap + (Cx - cap) * fg * 0.5, dF = cap + (Cx - cap) * (fg + (1 - fg - fr) * 0.5), dR = cap + (Cx - cap) * (1 - fr * 0.5);
    zonePoint(A, A.g, dG, A.lab[0]);
    zonePoint(A, A.f, dF, A.lab[1]);
    zonePoint(A, A.r, dR, A.lab[2]);
    A.lab[1].x -= 0.56; A.lab[1].y += 0.48;
    A.lab[3].set(A.deep[0] + 0.22, A.deep[1] - 0.1, 0.05);
    const P = ctx.ap, X = ctx.aS;
    runS(X.acth, 12 * clamp(lg2(S.Aeff / 38), 0, 4), 0.3, dt, t); runS(X.ang, 10 * clamp(S.AngII, 0, 2.4), 0.3, dt, t);
    runS(X.ald, 9 * clamp(S.Ald / 6, 0, 2.8), 0.12, dt, t); runS(X.cort, 14 * clamp(S.Cort / 14, 0, 3.2), 0.12, dt, t); runS(X.and, 9 * clamp(S.And, 0, 2.8), 0.12, dt, t);
    for (const k in P) endP(P[k]);
  }

  // =====================================================================================
  // НИВО КЛЕТКА НА ФАСЦИКУЛАТАТА (1 ед. = 1 µm): синусоид отгоре, MC2R+Gs, липидни капки, митохондрии, гладък ЕР
  // =====================================================================================
  const ZA = 10.5, ZB = 7.6, MC = [2.2, -0.2, 0.3], MR0 = 2.0;
  const zmem = (T, a) => slot(T, [ZA * Math.cos(a), ZB * Math.sin(a), 0.3], [Math.cos(a) / ZA, Math.sin(a) / ZB, 0]);
  function buildZF(ctx, T, G) {
    const S = lvl(ctx, G, "zf", 0.28), real = ctx.real, k = ctx.low ? 0.6 : 1, V = (x, y, z) => new T.Vector3(x, y, z), mc = V(MC[0], MC[1], MC[2]);
    const cg = new T.SphereGeometry(1, 48, 32, Math.PI, Math.PI); cg.scale(ZA, ZB, 5.5);
    S.add(Object.assign(new T.Mesh(cg, shellMat(T, COL.mem, 0.13, {}, real)), { renderOrder: 4 }));
    const rim = []; for (let s = 0; s <= 72; s++) { const a = s / 72 * Math.PI * 2; rim.push([ZA * Math.cos(a), ZB * Math.sin(a), 0.3]); }
    S.add(Object.assign(new T.Mesh(tube(T, rim, 0.2, 144, 8), physMat(T, COL.mem, { roughness: 0.45, transparent: true, opacity: 0.8, emissive: lin(T, COL.mem), emissiveIntensity: 0.08 }, real)), { renderOrder: 2 }));
    // синусоид (фенестриран ендотел) над клетката
    const yS = ZB + 3.3; S.add(Object.assign(new T.Mesh(tube(T, [[-14, yS + 0.3, 0], [0, yS, 0.2], [14, yS + 0.3, 0]], 2.3, 40, 24), shellMat(T, COL.mem, 0.08, {}, real)), { renderOrder: 5 }));
    // ядро (неутрално, тъмно)
    S.add(new T.Mesh(lumpy(T, 2.3, 6.7, -3.0, -1.4, 4, 1, 0.9, 0.9, 0.05, 28), physMat(T, COL.nuc, { roughness: 0.6, transparent: true, opacity: 0.9 }, real)));
    // липидни капки (холестеролови естери): лъскави коралови сфери
    const LD = [[-6.4, 2.0, -0.8, 1.7], [-3.4, 4.3, -1.4, 1.25], [-7.3, -1.9, -1.0, 1.35], [-4.1, -0.1, -2.0, 1.05], [6.4, 3.5, -1.2, 1.15]];
    ctx.ldM = physMat(T, 0xe8684a, { roughness: 0.4, clearcoat: 0.35, transparent: true, opacity: 0.88, emissive: lin(T, 0xe8684a), emissiveIntensity: 0.06 }, real);   // по-наситен корал: светлите капки изглеждаха кремави
    S.add(new T.Mesh(merge(T, LD.map((d, j) => lumpy(T, d[3], d[0], d[1], d[2], j + 2, 1, 0.95, 1, 0.02, 24))), ctx.ldM));
    // митохондрии с тубуловезикуларни кристи: една разрязана (фокус), останалите цели
    const omM = shellMat(T, COL.org, 0.32, { roughness: 0.5 }, real), og = new T.SphereGeometry(MR0, 36, 24, Math.PI, Math.PI); og.translate(MC[0], MC[1], MC[2]);
    S.add(Object.assign(new T.Mesh(og, omM), { renderOrder: 3 }));
    const ig = new T.SphereGeometry(MR0 * 0.86, 32, 20, Math.PI, Math.PI); ig.translate(MC[0], MC[1], MC[2]);
    S.add(new T.Mesh(ig, physMat(T, 0x8a4a3e, { roughness: 0.6, side: T.DoubleSide }, real)));
    const ves = [], Rv = RNG(17); for (let j = 0; j < 13; j++) { const a = Rv() * Math.PI * 2, r = Rv() * 1.1, z = -0.2 - Rv() * 1.0; ves.push(lumpy(T, 0.26 + 0.14 * Rv(), MC[0] + r * Math.cos(a), MC[1] + r * Math.sin(a), MC[2] + z, j, 1, 1, 1, 0.08, 10)); }
    S.add(new T.Mesh(merge(T, ves), physMat(T, COL.org, { roughness: 0.5, emissive: lin(T, COL.org), emissiveIntensity: 0.08 }, real)));
    const mitM = physMat(T, 0x8a4438, { roughness: 0.62, clearcoat: 0.25, emissive: lin(T, COL.org), emissiveIntensity: 0.04 }, real);
    mitM.onBeforeCompile = sh => { sh.vertexShader = sh.vertexShader.replace("#include <common>", "#include <common>\nvarying vec3 vOP;").replace("#include <begin_vertex>", "#include <begin_vertex>\nvOP=position;");
      sh.fragmentShader = sh.fragmentShader.replace("#include <common>", "#include <common>\nvarying vec3 vOP;").replace("#include <color_fragment>", "#include <color_fragment>\ndiffuseColor.rgb*=0.6+0.4*smoothstep(-0.3,0.7,sin(vOP.x*9.0+vOP.y*3.0)*sin(vOP.y*7.0-vOP.z*5.0));"); };
    const MP = [[-1.2, 2.2, -1.2], [1.6, 4.4, -1.6], [-0.8, -3.6, -1.6], [4.6, 1.2, -1.8], [-8.6, 0.6, -1.4], [-1.6, 5.6, -1.6], [8.6, -0.2, -1.6], [3.2, -5.4, -1.8], [-5.6, -5.0, -1.6]].slice(0, ctx.low ? 6 : 9);
    S.add(new T.Mesh(merge(T, MP.map((p, j) => { const g = lumpy(T, 0.8, 0, 0, 0, j + 5, 1.75, 0.72, 0.8, 0.06, 16); g.rotateZ(j * 1.3); g.rotateY(j * 0.7); g.translate(p[0], p[1], p[2]); return g; })), mitM));
    // гладък ЕР: тръбеста мрежа
    const ER = [[[-8.4, -3.4, 0], [-5.0, -4.8, 0.3], [-2.0, -4.0, 0.2], [0.6, -5.2, 0], [3.6, -4.4, 0.3], [4.6, -6.2, 0]], [[-7.0, -5.8, -0.4], [-4.0, -6.4, 0], [-1.0, -6.0, -0.2], [2.0, -6.7, 0]], [[-2.0, -4.0, 0.2], [-1.2, -2.6, 0.3], [0.1, -1.9, 0.3]], [[-5.0, -4.8, 0.3], [-6.4, -3.6, 0.6], [-8.8, -4.6, 0.2]]];
    S.add(Object.assign(new T.Mesh(merge(T, ER.map(p => tube(T, p, 0.22, 40, 8))), physMat(T, COL.org, { roughness: 0.5, transparent: true, opacity: 0.85, emissive: lin(T, COL.org), emissiveIntensity: 0.06 }, real)), { renderOrder: 1 }));
    // MC2R (PDB GPCR) в мембраната + Gαs отдолу
    const RS = [0.36, 0.48, 0.6].map(f => zmem(T, f * Math.PI)); ctx.zR = RS;
    ctx.mcM = protInst(ctx, T, S, RS, COL.mc2r, 1.5, "m/mol/gpcr_r.txt", { mem: true, seed: 8, em: 0.12 });
    const GS = RS.map(s => slot(T, [s.p.x - s.n.x * 1.5, s.p.y - s.n.y * 1.5, s.p.z], [s.n.x, s.n.y, 0])); ctx.gsM = protInst(ctx, T, S, GS, COL.mc2r, 1.0, "m/mol/gpcr_ga.txt", { seed: 9, em: 0.12 });
    // StAR (външна мембрана), CYP11A1 и CYP11B1 (вътрешна мембрана), CYP17/CYP21 (ЕР); комплекси I–IV на вътрешната мембрана
    const dir = (a, r, z) => V(MC[0] + r * Math.cos(a), MC[1] + r * Math.sin(a), MC[2] + (z || 0));
    const STAR = dir(2.4, MR0 + 0.05, 0.2), C11A = dir(2.4, MR0 * 0.8, -0.25), C11B = dir(-0.45, MR0 * 0.8, -0.25), C21 = V(0.6, -5.2, 1.1), C17 = V(-3.5, -3.5, 0.8);
    ctx.enzM = protInst(ctx, T, S, [slot(T, STAR, [Math.cos(2.4), Math.sin(2.4), 0])].concat([C11A, C11B, C17].map(p => slot(T, p, [0, 1, 0]))), COL.enz, 0.75, null, { seed: 6, sx: 1, sy: 0.85, sz: 0.9, em: 0.15 });
    ["mt_c1_x", "mt_c2_x", "mt_c3_x", "mt_c4_x"].forEach((u, j) => { const a = -1.9 - j * 0.42, p = dir(a, MR0 * 0.84, -0.55); protInst(ctx, T, S, [slot(T, p, [Math.cos(a), Math.sin(a), 0])], COL.org, 0.5, "m/mol/" + u + ".txt", { mem: true, seed: 11 + j, em: 0.06 }); });
    // Схематичен отвор на CYP21 в гладкия ЕР. Двата дяла се доближават при блок.
    const gateMat = physMat(T, COL.enz, { roughness: 0.53 }, real);
    ctx.gate = [-1, 1].map((d, j) => {
      const lobe = new T.Mesh(lumpy(T, 0.53, 0, 0, 0, 5 + j, 1.35, 1, 0.85, 0.12), gateMat);
      lobe.position.copy(C21); S.add(lobe); return lobe;
    });
    const junction = V(-3.2, -4.25, 1.3);
    const preg = [C11A, V(-0.6, -1.4, 1), C17, junction];
    const substrate = [junction, V(-1.5, -4.75, 1.35), C21];
    const out = [C21, V(3.4, -4.35, 1), V(4.2, -2.7, 1), C11B];
    const branch = [junction, V(-7.8, -2, 1.3), V(-9, 2, 1.2), V(-11.5, yS - 0.6, 0.4), V(-14, yS, 0.3)];
    const cortisol = [C11B, V(6, 1, 1.1), V(8, 5, 1), V(10, yS, 0.4), V(14, yS, 0.3)];
    ctx.zPaths = {
      input: pathway(T, S, [V(-6.4, 2, 1.2), V(-3, 2.3, 1.1), STAR], COL.chol, 0.77),
      preg: pathway(T, S, preg, COL.inter, 0.54),
      block: pathway(T, S, substrate, COL.inter, 0.68),
      out: pathway(T, S, out, COL.inter, 0.64),
      and: pathway(T, S, branch, COL.zr, 0.66),
      cort: pathway(T, S, cortisol, COL.cort, 0.69)
    };
    const pm = c => pmat(T, c, { emissiveIntensity: 0.38 });
    ctx.zp = { acth: pool(T, S, molGeo(T, "acth"), pm(COL.acth), 30, 5), camp: pool(T, S, molGeo(T, "camp"), pm(COL.camp), 60, 5), chol: pool(T, S, molGeo(T, "chol"), pm(COL.chol), 50, 5),
      and: pool(T, S, molGeo(T, "cort"), pm(COL.zr), 30, 5), inter: pool(T, S, molGeo(T, "cort"), pm(COL.inter), 120, 5), cort: pool(T, S, molGeo(T, "cort"), pm(COL.cort), 60, 5) };
    const Pz = ctx.zp, tp = q => [q.x, q.y, q.z];
    ctx.zs = {
      acth: stream(Pz.acth, RS.map((s, j) => mkPath(T, [[-13 + j * 2.5, yS, 0.4], [s.p.x - 0.5, yS - 1.2, 0.6], [s.p.x + s.n.x * 1.4, s.p.y + s.n.y * 1.4, 0.6], [s.p.x + s.n.x * 0.7, s.p.y + s.n.y * 0.7, 0.5]], 24)), Math.round(26 * k), { size: 0.55, jit: 0.15, seed: 3, fade: 0.06 }),
      camp: stream(Pz.camp, GS.map((s, j) => mkPath(T, [tp(s.p), [s.p.x - 1.5 - j, s.p.y - 1.4, 0.9], LD[j % 4].slice(0, 2).concat([0.9]), tp(STAR)], 30)).concat([mkPath(T, [tp(GS[1].p), [-1.5, 3.8, 0.9], [-5.2, 3.4, 0.9], [LD[0][0] + 0.8, LD[0][1] + 0.4, 0.8]], 24)]), Math.round(50 * k), { size: 0.36, jit: 0.4, seed: 4 }),
      chol: stream(Pz.chol, LD.slice(0, 4).map(d => mkPath(T, [[d[0] + d[3] * 0.6, d[1] + 0.2, d[2] + d[3] * 0.7], [(d[0] + STAR.x) / 2, (d[1] + STAR.y) / 2 + 0.6, 0.9], tp(STAR), tp(C11A)], 30)), Math.round(40 * k), { size: 0.42, jit: 0.12, seed: 5, fade: 0.05 }),
      preg: stream(Pz.inter, [mkPath(T, preg, 32)], 14, { size: 0.42, jit: 0.16, seed: 6 }),
      ohp: stream(Pz.inter, [mkPath(T, substrate, 18)], 8, { size: 0.45, jit: 0.1, seed: 10 }),
      doc: stream(Pz.inter, [mkPath(T, out, 32)], 12, { size: 0.39, jit: 0.12, seed: 7 }),
      and: stream(Pz.and, [mkPath(T, branch, 48)], Math.round(28 * k), { size: 0.59, jit: 0.45, seed: 8 }),
      cort: stream(Pz.cort, [mkPath(T, cortisol, 48)], Math.round(40 * k), { size: 0.58, jit: 0.35, seed: 9 })
    };
    // Първите молекули са до CYP21. Следващите изпълват пространството пред него.
    ctx.ohS = [];
    for (let j = 0; j < (ctx.low ? 40 : 60); j++) {
      const r = Math.sqrt(j / (ctx.low ? 40 : 60)), a = j * 2.4;
      ctx.ohS.push(V(-0.6 - 3 * r + 1.6 * r * Math.cos(a), -4.9 + 0.75 * r + 1.5 * r * Math.sin(a), 1.5 + 0.4 * Math.sin(j)));
    }
    const sc = scaleBar(T, 5, "5 µm", 0.7); if (sc) { sc.position.set(-11.5, -8.1, 1); S.add(sc); }
    ctx.zA = { mc2r: V(0, 9, 1), star: V(-1.4, 3.45, 1), oh: V(-5.6, -5.95, 1), gate: V(1.35, -8.1, 1),
      and: V(-11, 5.8, 1), cort: V(9.3, 6.4, 1) };
  }
  // Стрелка по молекулен път с променливо сечение и връх по допирателната.
  function pathway(T, g, pts, color, at) {
    const curve = new T.CatmullRomCurve3(pts), shaft = dynTube(T, pts, 32, 6);
    const mat = new T.MeshBasicMaterial({ color: lin(T, color), toneMapped: false, transparent: true, opacity: 0.8, depthWrite: false });
    const line = new T.Mesh(shaft.geo, mat), tip = new T.Mesh(new T.ConeGeometry(0.34, 0.8, 12), mat);
    tip.position.copy(curve.getPointAt(at));
    tip.quaternion.setFromUnitVectors(new T.Vector3(0, 1, 0), curve.getTangentAt(at));
    line.renderOrder = tip.renderOrder = 5; g.add(line, tip);
    return value => {
      const f = clamp(value, 0, 1);
      shaft.set(0.018 + 0.23 * f);
      tip.scale.setScalar(0.63 + 1.15 * f);
      tip.visible = value > 0.005;
      mat.opacity = 0.32 + 0.55 * f;
    };
  }
  function updZF(ctx, S, dt, t) {
    const b = clamp(lg2(S.Aeff / 38), 0, 4.2), ea = clamp(S.eA / 0.21, 0, 4.5), st = clamp(S.stero, 0, 5), e21 = clamp((S.p.e21 == null ? 100 : S.p.e21) / 100, 0, 1), sf = clamp(S.secF / 27, 0, 4), oh = clamp(S.OHP, 0, 60), Z = ctx.zs;
    ctx.mcM.material.emissiveIntensity = 0.06 + 0.12 * Math.min(ea, 3); ctx.gsM.material.emissiveIntensity = 0.05 + 0.12 * Math.min(ea, 3); ctx.enzM.material.emissiveIntensity = 0.08 + 0.08 * Math.min(st, 3);
    runS(Z.acth, 8 * b, 0.12, dt, t); runS(Z.camp, 10 * Math.min(ea, 4), 0.09, dt, t); runS(Z.chol, 9 * Math.min(st, 4), 0.06, dt, t);
    const and = clamp(S.And, 0, 5), path = ctx.zPaths;
    ctx.gate[0].position.y = -5.2 - (0.5 + 0.63 * e21);
    ctx.gate[1].position.y = -5.2 + (0.5 + 0.63 * e21);
    path.input(st / 4); path.preg(st / 4); path.block(e21);
    path.out(sf / 1.5); path.cort(sf / 1.5); path.and(and / 3);
    runS(Z.preg, 4 * st, 0.13, dt, t); runS(Z.ohp, 2 * st, 0.18, dt, t);
    runS(Z.doc, 7 * sf, 0.14, dt, t);
    runS(Z.and, 6 * and, 0.08 + 0.04 * and, dt, t); runS(Z.cort, 12 * sf, 0.08 + 0.04 * sf, dt, t);
    const n = Math.round(ctx.ohS.length * Math.sqrt(oh / 60));
    for (let j = 0; j < n; j++) {
      const p = ctx.ohS[j];
      _v[3].set(p.x + 0.09 * Math.sin(t * 1.3 + j), p.y + 0.09 * Math.cos(t * 1.1 + j * 2), p.z);
      _v.e.set(j, t * 0.3 + j, 0); _q[3].setFromEuler(_v.e);
      put(ctx.zp.inter, _v[3], 0.46, _q[3]);
    }
    for (const key in ctx.zp) endP(ctx.zp[key]);
  }

  // =====================================================================================
  // НИВО КЛЕТКА-МИШЕНА (хепатоцит; 1 ед. = 1 µm): кортизол през двуслоя → GR–HSP90 → ядро (GRE) → иРНК
  // =====================================================================================
  const AX = 10.5, AY = 7.8, NC = [0, -1.6, 0], NGR = 6;
  function buildTgt(ctx, T, G) {
    const S = lvl(ctx, G, "tgt", 0.28), real = ctx.real, k = ctx.low ? 0.6 : 1, V = (x, y, z) => new T.Vector3(x, y, z);
    const cg = new T.SphereGeometry(1, 48, 32, Math.PI, Math.PI); cg.scale(AX, AY, 5.5);
    S.add(Object.assign(new T.Mesh(cg, shellMat(T, COL.mem, 0.13, {}, real)), { renderOrder: 4 }));
    const rim = []; for (let s = 0; s <= 72; s++) { const a = s / 72 * Math.PI * 2; rim.push([AX * Math.cos(a), AY * Math.sin(a), 0.3]); }
    S.add(Object.assign(new T.Mesh(tube(T, rim, 0.2, 144, 8), physMat(T, COL.mem, { roughness: 0.45, transparent: true, opacity: 0.8, emissive: lin(T, COL.mem), emissiveIntensity: 0.08 }, real)), { renderOrder: 2 }));
    // ядро: задна половина + срез; ДНК (двойна спирала) с GRE
    const ng = new T.SphereGeometry(3.3, 36, 24, Math.PI, Math.PI); ng.translate(NC[0], NC[1], NC[2]);
    S.add(Object.assign(new T.Mesh(ng, shellMat(T, COL.nucB, 0.4, {}, real)), { renderOrder: 3 }));
    const nd = new T.CircleGeometry(3.3, 48); nd.translate(NC[0], NC[1], NC[2] - 0.02);
    S.add(Object.assign(new T.Mesh(nd, physMat(T, COL.nucB, { transparent: true, opacity: 0.35, depthWrite: false, roughness: 0.6 }, real)), { renderOrder: 3 }));
    const hel = ph => { const p = []; for (let s = 0; s <= 60; s++) { const x = -2.6 + s / 60 * 5.2, a = x * 5.7 + ph; p.push([x, NC[1] - 0.35 + 0.28 * Math.cos(a), 0.45 + 0.28 * Math.sin(a)]); } return tube(T, p, 0.06, 120, 6); };
    ctx.dnaM = physMat(T, COL.dna, { roughness: 0.45, emissive: lin(T, COL.dna), emissiveIntensity: 0.15 }, real); S.add(new T.Mesh(merge(T, [hel(0), hel(2.2)]), ctx.dnaM));
    ctx.grG = new T.Mesh(new T.SphereGeometry(2.4, 20, 14), glowMat(T, COL.gr, 0.08)); ctx.grG.position.set(0, NC[1] - 0.2, 0.6); ctx.grG.renderOrder = 6; S.add(ctx.grG);
    // GR (тъмночервен) с HSP90 (сив димер)
    const grG = paintGeo(T, merge(T, [lumpy(T, 0.42, -0.25, 0, 0, 3, 1.1, 0.9, 0.9, 0.12, 14), lumpy(T, 0.36, 0.3, 0.1, 0, 5, 1, 0.9, 0.9, 0.12, 14)]), COL.gr);
    const hsG = paintGeo(T, merge(T, [lumpy(T, 0.4, 0, -0.35, 0, 7, 0.8, 1.2, 0.8, 0.1, 12), lumpy(T, 0.4, 0, 0.35, 0, 8, 0.8, 1.2, 0.8, 0.1, 12)]), COL.hsp);
    ctx.grI = new T.InstancedMesh(grG, molM(T, real, { emissive: lin(T, COL.gr), emissiveIntensity: 0.15 }), NGR); ctx.hsI = new T.InstancedMesh(hsG, molM(T, real, { emissive: lin(T, COL.hsp), emissiveIntensity: 0.05 }), NGR);
    [ctx.grI, ctx.hsI].forEach(m => { m.frustumCulled = false; m.instanceMatrix.setUsage(T.DynamicDrawUsage); S.add(m); });
    ctx.grH = [[-6.4, 3.3, 0.7], [-3.2, 4.7, 0.7], [0.9, 5.0, 0.7], [4.6, 4.1, 0.7], [7.3, 1.3, 0.7], [-7.4, -0.4, 0.7]].map(p => V(p[0], p[1], p[2]));
    ctx.grE = [-2.0, -1.0, 0.0, 1.0, 2.0, -1.5].map((x, j) => V(x, NC[1] + 0.35 + (j > 4 ? 0.4 : 0), 0.85)); ctx.grC = ctx.grH.map(h => V(h.x * 0.35, NC[1] + 3.6, 0.8)); ctx.grX = new Float32Array(NGR);
    // частици: кортизол отвън → GR; иРНК от ядрото → цитоплазма (рибозоми)
    const pm = c => pmat(T, c, { emissiveIntensity: 0.3 });
    ctx.gp = { cort: pool(T, S, molGeo(T, "cort"), pm(COL.cort), 60, 5), rna: pool(T, S, molGeo(T, "rna"), pm(COL.dna), 30, 5) };
    ctx.gs4 = stream(ctx.gp.cort, ctx.grH.map((h, j) => { const x = h.x * 0.85, yt = AY * Math.sqrt(Math.max(0, 1 - (x / AX) * (x / AX))); return mkPath(T, [[x - 0.8, AY + 3.6, 0.7], [x, yt + 0.8, 0.6], [x, yt - 0.8, 0.6], [h.x, h.y + 0.6, 0.8]], 24); }), Math.round(40 * k), { size: 0.5, jit: 0.15, seed: 3, fade: 0.08 });
    ctx.gsR = stream(ctx.gp.rna, [mkPath(T, [[0.4, NC[1] + 0.4, 0.7], [0.8, 1.6, 0.7], [2.6, 2.6, 0.6], [4.4, 2.0, 0.5]], 24), mkPath(T, [[-0.3, NC[1] + 0.4, 0.7], [-1.2, 1.7, 0.7], [-3.6, 2.2, 0.6]], 24), mkPath(T, [[0.6, NC[1] - 0.6, 0.7], [3.0, -3.6, 0.6], [5.6, -3.4, 0.5]], 24)], 30, { size: 0.32, jit: 0.08, seed: 5 });
    const sc = scaleBar(T, 5, "5 µm", 0.7); if (sc) { sc.position.set(-10.5, -9.4, 1); S.add(sc); }
    ctx.gA = { cort: V(-2.6, AY + 2.0, 0.8), grh: ctx.grH[1].clone().add(V(-0.6, 1.4, 0.4)), nuc: V(NC[0] + 2.4, NC[1] - 3.6, 0.8), rna: V(5.6, 2.6, 0.6) };
  }
  function updTgt(ctx, S, dt, t) {
    const gr = clamp(S.GR, 0, 1), P = ctx.gp, ne = gr * NGR, v = _v[2], q = _q[2];
    ctx.grG.material.opacity = 0.02 + 0.08 * gr * (0.85 + 0.15 * Math.sin(t * 2.4)); ctx.dnaM.emissiveIntensity = 0.1 + 0.3 * gr;
    for (let j = 0; j < NGR; j++) {
      const tg = clamp(ne - j, 0, 1), x = ctx.grX[j] = ease(ctx.grX[j], tg, ctx.t > 0.3 ? 0.6 : 100, dt), u = sstep(0, 1, x);
      bez(ctx.grH[j], ctx.grC[j], ctx.grE[j], u, v); if (u < 0.02) { v.x += 0.06 * Math.sin(t * 1.3 + j); v.y += 0.06 * Math.cos(t * 1.1 + j); }
      _v.e.set(0.3 * j, t * 0.2 + j, 0.2); q.setFromEuler(_v.e); _v.s.setScalar(1); _m[0].compose(v, q, _v.s); ctx.grI.setMatrixAt(j, _m[0]);
      const h = 1 - sstep(0.02, 0.25, x), hp = ctx.grH[j]; _v[3].set(hp.x + 0.75 + 1.4 * (1 - h), hp.y - 0.2 - 0.8 * (1 - h), hp.z); _v.s.setScalar(Math.max(0.001, h)); _m[0].compose(_v[3], q, _v.s); ctx.hsI.setMatrixAt(j, _m[0]);
      if (x > 0.04) { _v[3].set(v.x - 0.2, v.y + 0.55, v.z + 0.3); put(P.cort, _v[3], 0.42, q); }
    }
    ctx.grI.instanceMatrix.needsUpdate = true; ctx.hsI.instanceMatrix.needsUpdate = true;
    runS(ctx.gs4, 10 * clamp(S.Cort / 14, 0, 3.5), 0.08, dt, t); runS(ctx.gsR, 9 * gr, 0.07, dt, t);
    for (const k in P) endP(P[k]);
  }

  // =====================================================================================
  // НИВО ГЛОМЕРУЛОЗА + ГЛАВНА КЛЕТКА (1 ед. = 1 µm; не са в един орган — алдостеронът ги свързва по кръвта)
  // =====================================================================================
  const PCX = [4.6, 14.2], PA = 4.7, PB = 5.6, PCz = 4.2, YC = -10.2, GC = [-14.5, 0.8, 0];
  function buildZG(ctx, T, G) {
    const S = lvl(ctx, G, "zg", 0.22), real = ctx.real, k = ctx.low ? 0.6 : 1, V = (x, y, z) => new T.Vector3(x, y, z);
    // главни клетки на събирателния канал (кубовидни, заоблени, апикален купол); лумен отгоре, капиляр отдолу
    const pcG = cellGeo(T, PA, PB, PCz, 0.42, 0.7), shM = shellMat(T, COL.mem, 0.16, {}, real);
    PCX.forEach(x => { const m = new T.Mesh(pcG, shM); m.position.set(x, 0, 0); m.renderOrder = 4; S.add(m); });
    const nuG = lumpy(T, 1.7, 0, 0, 0, 31, 1.15, 0.9, 1, 0.05, 20), nuM = physMat(T, COL.nuc, { roughness: 0.6, emissive: lin(T, COL.mr), emissiveIntensity: 0 }, real); ctx.pnM = nuM;
    ctx.pNu = PCX.map((x, c) => { const p = V(x + [0.6, -0.5][c], -1.4, -0.6); const m = new T.Mesh(nuG, nuM); m.position.copy(p); S.add(m); return p; });
    // гломерулоза: кълбо от 5 клетки под капсулата
    const gcG = cellGeo(T, 2.2, 3.0, 2.3, 0.75, 0, 28), gM = shellMat(T, COL.mem, 0.2, {}, real), gN = lumpy(T, 0.9, 0, 0.4, 0, 9, 1, 1, 1, 0.06, 14);
    ctx.gcP = [];
    for (let j = 0; j < 5; j++) { const a = Math.PI * (0.15 + 0.175 * j), p = V(GC[0] + 3.4 * Math.cos(a), GC[1] - 1.0 + 3.2 * Math.sin(a) - 1.2, 0); const m = new T.Mesh(gcG, gM); m.position.copy(p); m.rotation.z = a - Math.PI / 2; m.renderOrder = 4; S.add(m);
      const nm = new T.Mesh(gN, physMat(T, COL.nuc, { roughness: 0.6 }, real)); nm.position.copy(p); nm.rotation.z = a - Math.PI / 2; S.add(nm); ctx.gcP.push(p); }
    ctx.zgG = new T.Mesh(new T.SphereGeometry(5.4, 24, 16), glowMat(T, COL.ald, 0.06)); ctx.zgG.position.set(GC[0], GC[1] - 0.6, 0); ctx.zgG.renderOrder = 6; S.add(ctx.zgG);
    // капиляр: от гломерулозата под главните клетки (алдостеронът пътува по кръвта)
    const capP = [[-25, YC + 2.4, 0], [-17, YC + 0.2, 0.3], [-6, YC - 0.4, 0], [6, YC, -0.3], [21, YC - 0.4, 0]];
    S.add(Object.assign(new T.Mesh(tube(T, capP, 2.0, 60, 24), shellMat(T, COL.mem, 0.09, {}, real)), { renderOrder: 5 }));
    // белтъци: ENaC (тример, апикално), ROMK (Kir — заместител), Na⁺/K⁺-ATP-аза (базолатерално), MR (цитозол → ядро)
    const top = x => PB + 0.7 * (1 - Math.min(1, ((x) / PA) * ((x) / PA)));
    const EN = [], RO = [], NK = [], MRh = [];
    PCX.forEach((cx, c) => { [-3.0, -1.2, 1.6, 3.3].forEach((dx, j) => EN.push(V(cx + dx, top(dx) - 0.05, [1.2, -0.6, 0.9, -1.0][j]))); RO.push(V(cx + 0.2, top(0.2) - 0.05, 1.8));
      NK.push(V(cx - 2.4, -PB + 0.05, 1.4), V(cx + 2.2, -PB + 0.05, -0.6)); MRh.push(V(cx + 2.4, 1.8, 1.4), V(cx - 2.6, 1.2, 1.6)); });
    const enG = paintGeo(T, merge(T, [0, 1, 2].map(j => lumpy(T, 0.42, 0.42 * Math.cos(j * 2.09), 0.1, 0.42 * Math.sin(j * 2.09), j + 3, 0.9, 1.5, 0.9, 0.12, 12))), COL.enac);
    ctx.enM = new T.InstancedMesh(enG, molM(T, real, { emissive: lin(T, COL.enac), emissiveIntensity: 0.25 }), EN.length); ctx.enM.frustumCulled = false; ctx.enM.instanceMatrix.setUsage(T.DynamicDrawUsage); S.add(ctx.enM);
    ctx.enP = EN; ctx.enX = new Float32Array(EN.length); ctx.enR = [0, 4, 2, 6, 1, 5, 3, 7];
    ctx.roM = protInst(ctx, T, S, RO.map(p => slot(T, p, [0, 1, 0])), COL.romk, 1.2, "m/mol/cm_kir_x.txt", { mem: true, seed: 5, em: 0.2 });
    ctx.nkM = protInst(ctx, T, S, NK.map(p => slot(T, p, [0, -1, 0])), COL.nka, 1.5, "m/mol/cm_nka_x.txt", { mem: true, seed: 7, em: 0.12 });
    const mrG = paintGeo(T, lumpy(T, 0.5, 0, 0, 0, 13, 1.2, 0.9, 0.9, 0.14, 14), COL.mr);
    ctx.mrM = new T.InstancedMesh(mrG, molM(T, real, { emissive: lin(T, COL.mr), emissiveIntensity: 0.25 }), MRh.length); ctx.mrM.frustumCulled = false; ctx.mrM.instanceMatrix.setUsage(T.DynamicDrawUsage); S.add(ctx.mrM);
    ctx.mrH = MRh; ctx.mrX = new Float32Array(MRh.length); ctx.mrT = MRh.map((h, j) => { const n = ctx.pNu[j >> 1]; return V(n.x + (j & 1 ? -0.7 : 0.7), n.y + 0.3, n.z + 1.5); }); ctx.mrC = MRh.map((h, j) => V((h.x + ctx.pNu[j >> 1].x) / 2, 1.6, 1.8));
    // частици
    const pm = c => pmat(T, c, { emissiveIntensity: 0.3 }), ion = new T.SphereGeometry(1, 12, 8);
    ctx.qp = { ang: pool(T, S, molGeo(T, "ang"), pm(COL.ang), 30, 5), ald: pool(T, S, molGeo(T, "ald"), pm(COL.ald), 50, 5), na: pool(T, S, ion, pm(COL.na), Math.round(110 * k), 5), k: pool(T, S, ion.clone(), pm(COL.k), Math.round(80 * k), 5) };
    const tp = q => [q.x, q.y, q.z], Q = ctx.qp, gp = ctx.gcP;
    ctx.qs = {
      ang: stream(Q.ang, gp.map((p, j) => mkPath(T, [[-25, YC + 2.6, 0.2 * j], [-19 + j * 0.6, YC + 1.0, 0.4], [p.x - 0.3, p.y - 2.6, 1.0], [p.x, p.y - 1.4, 1.2]], 24)), 26, { size: 0.5, jit: 0.15, seed: 3, fade: 0.08 }),
      kg: stream(Q.k, gp.map((p, j) => mkPath(T, [[-25, YC + 2.2, -0.3 * j], [-18 + j * 0.7, YC + 0.8, 0.3], [p.x + 0.4, p.y - 2.8, 0.9], [p.x + 0.2, p.y - 1.2, 1.1]], 24)), 24, { size: 0.3, jit: 0.15, seed: 4, fade: 0.08 }),
      ald: stream(Q.ald, MRh.map((h, j) => { const g0 = gp[j % 5], x0 = h.x - 1.2; return mkPath(T, [[g0.x, g0.y - 0.6, 1.0], [g0.x + 0.6, YC + 1.2, 0.4], [-8, YC - 0.2, 0.2], [x0 - 3, YC, 0], [x0, YC + 1.6, 0.6], [x0 + 0.4, -PB - 0.6, 1.0], [h.x - 0.6, -2.0, 1.2], tp(h)], 70); }), 44, { size: 0.42, jit: 0.15, seed: 5, fade: 0.04 }),
      na: stream(Q.na, EN.map((p, j) => { const n = NK[(j >> 2) * 2 + (j & 1)]; return mkPath(T, [[p.x, PB + 4.6, p.z], [p.x, PB + 1.6, p.z], tp(p), [p.x * 0.7 + n.x * 0.3, 0.6, (p.z + n.z) / 2], [n.x + 0.3, -PB + 1.6, n.z]], 24); }), Math.round(90 * k), { size: 0.36, jit: 0.1, seed: 6, fade: 0.06 }),
      naO: stream(Q.na, NK.map(n => mkPath(T, [[n.x, -PB - 1.2, n.z], [n.x + 0.6, YC + 2.4, n.z * 0.4], [n.x + 1.8, YC + 0.6, 0]], 12)), 16, { size: 0.36, jit: 0.1, seed: 7 }),
      kI: stream(Q.k, NK.map(n => mkPath(T, [[n.x - 2.0, YC + 0.6, 0], [n.x - 0.8, YC + 2.4, n.z * 0.4], [n.x, -PB - 1.2, n.z]], 12)), 12, { size: 0.36, jit: 0.1, seed: 8 }),
      kU: stream(Q.k, NK.map((n, j) => { const r = RO[j >> 1]; return mkPath(T, [[n.x, -PB + 1.6, n.z], [(n.x + r.x) / 2 - 0.5, 0.4, (n.z + r.z) / 2 + 0.8], [r.x, PB - 1.6, r.z], tp(r), [r.x + 0.3, PB + 4.6, r.z]], 24); }), Math.round(50 * k), { size: 0.36, jit: 0.1, seed: 9, fade: 0.06 })
    };
    ctx.nkP = NK;
    const sc = scaleBar(T, 5, "5 µm", 0.7); if (sc) { sc.position.set(-21, -15.6, 1); S.add(sc); }
    ctx.qA = { ang: V(-15, -5.1, 1), zg: V(GC[0], GC[1] + 4.6, 1), ald: V(-3, YC - 4.4, 1), enac: EN[2].clone().add(V(-3, 5.5, 0.6)), mr: MRh[2].clone().add(V(0.6, 1.4, 0.8)), romk: RO[1].clone().add(V(0.6, 2.2, 0.6)) };
  }
  function updZG(ctx, S, dt, t) {
    const al = clamp(S.Ald / 6, 0, 5), en = clamp(S.ENaC, 0, 4), uk = clamp(S.UK / 100, 0, 4), mr = clamp(S.MR, 0, 1), Q = ctx.qp, Z = ctx.qs, v = _v[2], q = _q[2], f0 = ctx.t > 0.3 ? 1 : 100;
    ctx.zgG.material.opacity = 0.02 + 0.05 * Math.min(al, 3) * (0.85 + 0.15 * Math.sin(t * 2.2)); ctx.pnM.emissiveIntensity = 0.04 + 0.12 * mr;
    // ENaC: брой в мембраната ∝ ENaC (4 при норма, до 8)
    const ne = clamp(4 * en, 0, 8);
    for (let j = 0; j < ctx.enP.length; j++) { const x = ctx.enX[j] = ease(ctx.enX[j], clamp(ne - ctx.enR[j], 0, 1), 1.2 * f0, dt), s = sstep(0, 1, x), p = ctx.enP[j]; v.set(p.x, p.y - 1.4 * (1 - s), p.z); _v.e.set(0, j * 1.3, 0); q.setFromEuler(_v.e); _v.s.setScalar(Math.max(0.001, s)); _m[0].compose(v, q, _v.s); ctx.enM.setMatrixAt(j, _m[0]); }
    ctx.enM.instanceMatrix.needsUpdate = true; ctx.enM.material.emissiveIntensity = 0.15 + 0.15 * Math.min(en, 2);
    // MR: дял в ядрото ∝ заетостта (MR)
    const nm = mr * ctx.mrH.length;
    for (let j = 0; j < ctx.mrH.length; j++) { const r = (j & 1) * 2 + (j >> 1), x = ctx.mrX[j] = ease(ctx.mrX[j], clamp(nm - r, 0, 1), 0.6 * f0, dt), u = sstep(0, 1, x); bez(ctx.mrH[j], ctx.mrC[j], ctx.mrT[j], u, v);
      _v.e.set(0.4 * j, t * 0.2 + j, 0); q.setFromEuler(_v.e); _v.s.setScalar(1); _m[0].compose(v, q, _v.s); ctx.mrM.setMatrixAt(j, _m[0]); if (x > 0.05) { _v[3].set(v.x - 0.3, v.y + 0.5, v.z + 0.3); put(Q.ald, _v[3], 0.4, q); } }
    ctx.mrM.instanceMatrix.needsUpdate = true;
    runS(Z.ang, 8 * clamp(S.AngII, 0, 3), 0.1, dt, t); runS(Z.kg, 6 * clamp(S.K / 4.2, 0, 2), 0.1, dt, t); runS(Z.ald, 10 * Math.min(al, 4), 0.05, dt, t);
    const sp = 0.06 + 0.06 * Math.min(en, 3);
    runS(Z.na, 9 * Math.min(ne, 8) * (ctx.low ? 0.7 : 1), sp, dt, t); runS(Z.naO, 12, sp * 1.5, dt, t); runS(Z.kI, 8, sp * 1.5, dt, t); runS(Z.kU, 9 * uk, 0.05 + 0.05 * Math.min(uk, 3), dt, t);
    // помпата: 3 Na⁺ навън, после 2 K⁺ навътре (темпо ∝ ENaC)
    for (let p = 0; p < ctx.nkP.length; p++) { const n = ctx.nkP[p], ph = (t * clamp(0.12 + 0.1 * en, 0.06, 0.5) + p * 0.37) % 1, up = -PB + 1.4, dn = -PB - 1.4;
      if (ph < 0.5) { const w = sstep(0, 1, ph / 0.5); for (let j = 0; j < 3; j++) { _v[3].set(n.x + (j - 1) * 0.5, up + (dn - up) * w, n.z + 0.6); put(Q.na, _v[3], 0.38 * Math.min(1, w * 8, (1 - w) * 8), null); } }
      else { const w = sstep(0, 1, (ph - 0.5) / 0.5); for (let j = 0; j < 2; j++) { _v[3].set(n.x + (j - 0.5) * 0.6, dn + (up - dn) * w, n.z + 0.6); put(Q.k, _v[3], 0.38 * Math.min(1, w * 8, (1 - w) * 8), null); } } }
    for (const k in Q) endP(Q[k]);
  }

  // ---------- камера по етапи [x, y, z, r, th, phi] ----------
  const FOC = [[0, 0, 0, 8, 0.0001, Math.PI / 2], [1.15, -0.45, 0, 9.2, 0.35, 1.45], [0.15, 0, 0, 4.55, -0.35, 1.42], [0, 0.72, 0, 10.1, 0.10, 1.52],
    [0, 0.5, 0, 8.8, 0.22, 1.46], [-0.55, -0.55, 0, 10.8, 0.18, 1.44], [0, -0.15, 0, 6.2, -0.2, 1.47]];
  const PH = [1, 1.08, 0.78, 1.12, 1.06, 1.34, 0.76], PY = [0, 0, 0, 0, 0, 0, 0.22];   // телефон: разстояние × PH, целта нагоре с PY (под надписа за модела)
  const narrow = () => typeof matchMedia === "function" && matchMedia("(max-width:700px)").matches;

  // ---------- изграждане ----------
  function build(G, T, ctx, H) {
    H.ctx = ctx; ctx.H = H; ctx.T = T; ctx.dead = false; ctx.real = isReal(); ctx.low = LOW(); tmp(T); ctx.LV = {}; ctx.si = -1; ctx.zt = 1; ctx.t = 0;
    if (ctx.real && typeof MK !== "undefined" && MK.env) { try { G.scene.environment = MK.env(T, G.ren); } catch (e) { /* без среда */ } }
    G.ren.toneMappingExposure = ctx.real ? 1.0 : 1.1;
    buildRhythm(ctx, T, G); buildAxis(ctx, T, G); buildHyp(ctx, T, G); buildAdr(ctx, T, G); buildZF(ctx, T, G); buildTgt(ctx, T, G); buildZG(ctx, T, G);
    ctx.readings = Array.from({ length: 6 }, () => ({}));
    ctx.labP = []; for (let k = 0; k < 6; k++) ctx.labP.push(["", new T.Vector3()]); ctx.labOut = [];
    ctx.V = Object.assign({}, N0, { p: Object.assign({}, P0) });
    Object.keys(ctx.LV).forEach(k => { ctx.LV[k].g.visible = false; });
    if (window.__ADRENAL_DBG) window.__adrenalDbg = { ctx, T };
  }
  function readState(ctx) {
    let s = null; try { s = ctx.H.get ? ctx.H.get() : null; } catch (e) { s = null; } if (!s || !isFinite(s.Cort)) s = MOCK();
    const V = ctx.V, p = s.p || P0;
    for (const k in N0) V[k] = isFinite(s[k]) ? +s[k] : N0[k];
    for (const k in P0) V.p[k] = isFinite(p[k]) ? +p[k] : P0[k];
    return V;
  }
  function orgCredit(ctx, lv) {
    const ids = (ctx.org && ctx.org[lv]) || [], wrap = ctx.G && ctx.G.cv.parentElement; if (!wrap) return;
    if (ids.length && window.ORG && ORG.credit) { try { ORG.credit(wrap, ids); } catch (e) { /* без надпис */ } }
    const cr = wrap.querySelector(".credit3d.org"); if (cr) cr.style.display = ids.length ? "" : "none";
    const ch = [...wrap.querySelectorAll(".credit3d")].filter(c => !c.classList.contains("org")); ch.forEach(c => { c.style.display = lv === "axis" ? "" : "none"; });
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
  const DAY = L("mg/ден", "mg/day"), KDAY = L("mmol/ден", "mmol/day");
  function reading(ctx, g, point, name, value, digits, unit) {
    const cache = ctx.readings[ctx.nl], n = Math.round(value * (digits === 2 ? 100 : digits ? 10 : 1));
    if (cache.n !== n || cache.name !== name || cache.unit !== unit) {
      cache.n = n; cache.name = name; cache.unit = unit;
      cache.text = TT(name) + " " + fx(value, digits) + " " + TT(unit);
    }
    label(ctx, cache.text, g, point);
  }
  function update(ctx, i, u, dt) {
    if (!ctx.LV) return; const S = readState(ctx), t = (ctx.t += dt);
    record(ctx.rhythm, S);
    if (i !== ctx.si) { setLevel(ctx, i); ctx.si = i; }
    const lv = ctx.LV[LVL[i]];
    if (ctx.zt < 1) { ctx.zt = Math.min(1, ctx.zt + dt / 1.25); const e = 1 - Math.pow(1 - ctx.zt, 3), kz = ctx.z0 + (1 - ctx.z0) * e; lv.g.scale.setScalar(lv.base * kz); lv.g.position.copy(ctx.zF).multiplyScalar(1 - kz); }
    else { lv.g.scale.setScalar(lv.base); lv.g.position.set(0, 0, 0); }
    const L0 = LVL[i];
    if (L0 === "rhythm") updRhythm(ctx, S);
    else if (L0 === "axis") { updAxis(ctx, S, dt, t); const P = ctx.bp; for (const k in P) endP(P[k]); }
    else if (L0 === "hyp") updHyp(ctx, S, dt, t);
    else if (L0 === "adr") updAdr(ctx, S, dt, t);
    else if (L0 === "zf") updZF(ctx, S, dt, t);
    else if (L0 === "tgt") updTgt(ctx, S, dt, t);
    else updZG(ctx, S, dt, t);
    // До шест етикета след прехода.
    ctx.labOut.length = 0; ctx.nl = 0; ctx.nmax = 6; if (ctx.zt < 0.92) return; lv.g.updateMatrixWorld(true);
    const g = lv.S;
    if (i === 0) return;
    else if (i === 6 && ctx.bS) {
      const A = ctx.bA;
      reading(ctx, g, A.acth, S.Ax > 0 ? "ACTH + Ax" : "ACTH", S.Aeff, 0, "pg/mL");
      reading(ctx, g, A.fb, "FB", S.FB, 1, "µg/dL");
      reading(ctx, g, A.ang, "Ang II", S.AngII, 2, "×");
      reading(ctx, g, A.ald, LB.ald, S.Ald, 1, "ng/dL");
      reading(ctx, g, A.ku, "K⁺", S.UK, 0, KDAY);
      reading(ctx, g, A.ao, "MAP", S.MAP, 0, "mmHg");
    }
    else if (i === 1) { const A = ctx.hA; reading(ctx, g, A.pvn, LB.pvn, S.CRH, 2, "×"); label(ctx, TT(LB.pv), g, A.pv); label(ctx, TT(LB.cto), g, A.cto); label(ctx, "GR", g, A.gr); }
    else if (i === 2) { const A = ctx.adrL.lab, gl = ctx.gland; label(ctx, TT(LB.zg), gl, A[0]); reading(ctx, gl, A[1], LB.zf, S.Mass, 2, "×"); label(ctx, TT(LB.zr), gl, A[2]); label(ctx, TT(LB.med), gl, A[3]); }
    else if (i === 3) {
      const A = ctx.zA;
      reading(ctx, g, A.mc2r, "MC2R", S.eA * 100, 0, "%");
      reading(ctx, g, A.star, "StAR", S.stero, 2, "×");
      reading(ctx, g, A.oh, "17-OHP", S.OHP, 1, "×");
      reading(ctx, g, A.gate, "CYP21", S.p.e21, 0, "%");
      reading(ctx, g, A.and, LR.androgen[1], S.And, 1, "×");
      reading(ctx, g, A.cort, LB.cort, S.secF, 1, DAY);
    }
    else if (i === 4) { const A = ctx.gA; reading(ctx, g, A.cort, LB.cort, S.Cort, 1, "µg/dL"); label(ctx, TT(LB.grh), g, A.grh); reading(ctx, g, A.nuc, LB.nuc, S.GR * 100, 0, "%"); label(ctx, TT(LB.rna), g, A.rna); }
    else if (i === 5) { const A = ctx.qA; label(ctx, TT(LB.zg), g, A.zg); reading(ctx, g, A.ang, "Ang II", S.AngII, 2, "×"); reading(ctx, g, A.ald, LB.ald, S.Ald, 1, "ng/dL"); reading(ctx, g, A.enac, "ENaC", S.ENaC, 2, "×"); reading(ctx, g, A.mr, "MR", S.MR * 100, 0, "%"); label(ctx, "ROMK", g, A.romk); }
  }
  function stats(ctx, i) {
    const V = ctx.V; if (!V) return [];
    const hh = hourText(V.hod);
    const cl = TT(L("Час", "Time")), co = TT(L("Кортизол", "Cortisol")), al = TT(L("Алдостерон", "Aldosterone")), nrm = " " + TT(L("× норма", "× normal"));
    if (i === 0) return [[cl, hh], ["ACTH", fx(V.ACTH, 1) + " pg/mL"], [co, fx(V.Cort, 1) + " µg/dL"], [TT(LR.dex[1]), fx(V.Dx, 2) + " mg"], [TT(L("Синактен", "Synacthen")), fx(V.Ax, 0) + " pg/mL"]];
    if (i === 1) return [[cl, hh], ["CRH", fx(V.CRH, 2) + nrm], ["ACTH", fx(V.ACTH, 0) + " pg/mL"], [TT(L("Обратна връзка", "Feedback")), fx(V.FB, 1) + " µg/dL"]];
    if (i === 2) return [[TT(L("Маса на кората", "Cortex mass")), fx(V.Mass, 2) + nrm], [co, fx(V.Cort, 1) + " µg/dL"], [al, fx(V.Ald, 1) + " ng/dL"], [TT(L("Андрогени", "Androgens")), fx(V.And, 2) + nrm]];
    if (i === 3) return [["MC2R", fx(V.eA * 100, 0) + " %"], ["StAR", fx(V.stero, 2) + nrm], ["17-OHP", fx(V.OHP, 1) + nrm], [TT(L("Секреция", "Secretion")), fx(V.secF, 0) + " " + TT(L("mg/ден", "mg/day"))]];
    if (i === 4) return [[co, fx(V.Cort, 1) + " µg/dL"], [co, fx(V.CortN, 0) + " nmol/L"], [TT(L("GR активен", "GR active")), fx(V.GR * 100, 0) + " %"]];
    if (i === 5) return [["Ang II", fx(V.AngII, 2) + nrm], ["K⁺", fx(V.K, 2) + " mmol/L"], [al, fx(V.Ald, 1) + " ng/dL"], ["MR", fx(V.MR * 100, 0) + " %"], [TT(L("K⁺ в урината", "Urine K⁺")), fx(V.UK, 0) + " " + TT(L("mmol/ден", "mmol/day"))]];
    return [[V.Ax > 0 ? "ACTH + Ax" : "ACTH", fx(V.Aeff, 0) + " pg/mL"], [co, fx(V.Cort, 1) + " µg/dL"], ["Ang II", fx(V.AngII, 2) + nrm], ["K⁺", fx(V.K, 2) + " mmol/L"], ["MAP", fx(V.MAP, 0) + " mmHg"]];
  }
  function mkCfg(H, id, h) {
    const nw = narrow();
    return {
      id, title: TX.title, intro: isReal() ? TX.intro : TX.introS, h: h || 460, dur: 7,
      cam: { r: FOC[0][3], th: FOC[0][4], phi: FOC[0][5], target: [FOC[0][0], FOC[0][1], FOC[0][2]], min: 0.8, max: 40, fov: 38 },
      foc: FOC.map((f, k) => (nw ? [f[0], f[1] + PY[k], f[2], f[3] * PH[k], f[4], f[5]] : f)),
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
      if (ctx.adrTex) ctx.adrTex.dispose();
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

