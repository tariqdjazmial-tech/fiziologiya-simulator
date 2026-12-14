/* ===== energy: 3D — енергиен баланс и основна обмяна. САМО рендерира getState(); не смята физиология. =====
   Един 3D прозорец, плавен зуум „макро → микро → макро“, всяко ниво в свой мащаб (както микросцените в coronary-3d):
     тяло (1,75 m; MakeHuman CC0, m/patient.txt, седнала поза) → снопче на бедрения мускул (1 единица = 20 µm; влакна ≈50 µm,
     капиляри ≈7 µm, еритроцити ≈7,5 µm) → митохондрий между миофибрилите (1 единица = 0,4 µm; саркомер 2,5 µm) →
     криста (1 единица = 10 nm; PDB: комплекс I 5XTD, II 1ZOY, III 1BE3, IV 1OCC, цитохром c 1HRC, ATP-синтаза 5ARA с въртящ се ротор)
     → обратно тялото. Кристата е U-гънка на вътрешната мембрана: I–IV в плоската част, димерите на ATP-синтазата на ръба
     (F₁ в матрикса), UCP1 до тях. UCP1 е схематичен (6 спирали, PDB 8G8W още няма в m/mol/).
   Мапване (spec.visual_map): intake → поток гориво; carb → глюкоза : мастни к-ни; vo2 → O₂, e⁻, H⁺, кръвоток; vco2 → CO₂;
     o2mol → NADH; atp_mol → ротор, ATP/ADP; p.leak → дял H⁺ през UCP1; heat → светене на UCP1 и топлина; pw → топлина от тялото;
     W/bmi → обем на торса; dW → стрелка на теглото; p.thy → общо темпо.
   SEC3D.energy.mount(wrap, getState) → stop: заменя wrap с поетапен изглед (stageViewer) на същото място. */
(function () {
  "use strict";
  const ID = "energy";
  const EN = {}, L = (bg, en) => { EN[bg] = en; if (en) (window.__EN = window.__EN || {})[bg] = en; return bg; };
  const TT = s => (typeof window.T === "function" ? window.T(s) : s);
  const isEN = () => window.PHYS_LANG === "en";
  const fx = (x, d) => { const s = (isFinite(x) ? +x : 0).toFixed(d); return isEN() ? s : s.replace(".", ","); };
  const sgn = (x, d) => (x > 0.0005 ? "+" : x < -0.0005 ? "−" : "") + fx(Math.abs(x), d);
  const LOW = () => (typeof LOWGPU !== "undefined" && !!LOWGPU) || (typeof navigator !== "undefined" && navigator.maxTouchPoints > 1);
  const isReal = () => !(typeof MK !== "undefined" && MK.real === false);
  const clamp = (x, a, b) => (x < a ? a : x > b ? b : x);
  const sstep = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
  const lin = (T, h) => new T.Color(h).convertSRGBToLinear();
  const RNG = seed => { let s = seed >>> 0; return () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296); };

  // ---------- цветове (3D_API.md; без зелено, жълто, златисто, кремаво) ----------
  const COL = {
    glc: 0xf06595, fa: 0xff8a65, o2: 0xff6b6b, co2: 0xadb5bd, heat: 0xe8590c, nadh: 0x4dabf7, h: 0xe03131, atp: 0xff8787, adp: 0xf3b8b8,
    chain: 0x4c6ef5, atps: 0x9c36b5, rotor: 0xcc8de0, ucp: 0xe8590c, rbc: 0x9e1b22, endo: 0xc2566b, musc: 0x8f2027, enz: 0x8c6f82,
    head: [0xf0a39b, 0xe9958d, 0xe58f88, 0xd8807b, 0xf3b6ad], core: 0x7c525d, tail: 0xc48e8c, matrix: 0x3b2a33, mem: 0xe9958d
  };
  const hx = c => "#" + c.toString(16).padStart(6, "0");

  // ---------- текстове ----------
  const TX = {
    title: L("Енергиен баланс: от тялото до ATP-синтазата", "Energy balance: from the body to ATP synthase"),
    intro: L("Зуум от тялото до кристата на митохондрия и обратно. Истински структури: тяло MakeHuman (CC0); комплекси I–IV (PDB 5XTD, 1ZOY, 1BE3, 1OCC), цитохром c (1HRC), ATP-синтаза (5ARA). UCP1 е схематичен (6 спирали); в мускула изтичането е през ANT/UCP3, UCP1 е от кафявата мазнина. Молекулите не са в мащаб.",
      "A zoom from the body to a mitochondrial crista and back. Real structures: MakeHuman body (CC0); complexes I–IV (PDB 5XTD, 1ZOY, 1BE3, 1OCC), cytochrome c (1HRC), ATP synthase (5ARA). UCP1 is schematic (6 helices); in muscle the leak runs through ANT/UCP3, UCP1 belongs to brown fat. Molecules are not to scale."),
    introS: L("Опростен изглед: същите нива със схематични белтъци (без PDB), без отражения от среда.", "Simplified view: the same levels with schematic proteins (no PDB), without environment reflections."),
    load: L("Зареждане на модела…", "Loading the model…")
  };
  const SD = [
    ["Тялото: приход и разход", "The body: energy in and out", "Тяло", "Body", "1",
      "Храната внася енергия, тялото я харчи: <b>основна обмяна</b>, движение и <b>термичен ефект на храната</b>. Вдишваме O₂, издишваме CO₂ и отдаваме топлина (≈120 W в покой и при лек труд).",
      "Food brings energy in and the body spends it: <b>basal metabolism</b>, movement and the <b>thermic effect of food</b>. We inhale O₂, exhale CO₂ and give off heat (≈120 W at rest and light work)."],
    ["Мускулът поема гориво и кислород", "Muscle takes up fuel and oxygen", "Мускул", "Muscle", "2",
      "Зуум в бедрения мускул. От капиляра в мускулното влакно минават <b>глюкоза</b>, <b>мастни киселини</b> и O₂, а CO₂ излиза обратно. Делът на горивата определя <b>RQ</b>: 1,0 при въглехидрати, 0,7 при мазнини.",
      "Zoom into the thigh muscle. <b>Glucose</b>, <b>fatty acids</b> and O₂ pass from the capillary into the fibre and CO₂ returns. The fuel mix sets the <b>RQ</b>: 1.0 for carbohydrate, 0.7 for fat."],
    ["Митохондрият: матрикс и кристи", "The mitochondrion: matrix and cristae", "Митохондрий", "Mitochondrion", "3",
      "Между миофибрилите лежат <b>митохондрии</b>. В матрикса цикълът на Кребс и β-окислението откъсват водорода от горивото и пълнят <b>NADH</b>, а въглеродът излиза като CO₂. Кристите са нагъната вътрешна мембрана.",
      "<b>Mitochondria</b> lie between the myofibrils. In the matrix the Krebs cycle and β-oxidation strip hydrogen from fuel to load <b>NADH</b>, and the carbon leaves as CO₂. The cristae are folds of the inner membrane."],
    ["Веригата изпомпва H⁺, O₂ става вода", "The chain pumps H⁺, O₂ becomes water", "Верига", "Chain", "4",
      "NADH дава 2 e⁻ на <b>комплекс I</b>; те минават през Q, <b>комплекс III</b>, <b>цитохром c</b> и <b>комплекс IV</b>, където O₂ приема електроните. По пътя I, III и IV изпомпват 4 + 4 + 2 H⁺ към кристата.",
      "NADH gives 2 e⁻ to <b>complex I</b>; they pass through Q, <b>complex III</b>, <b>cytochrome c</b> and <b>complex IV</b>, where O₂ accepts them. Along the way I, III and IV pump 4 + 4 + 2 H⁺ into the crista."],
    ["ATP-синтазата: H⁺ въртят ротора", "ATP synthase: H⁺ turn the rotor", "ATP-синтаза", "ATP synthase", "5",
      "H⁺ се връщат в матрикса през <b>ATP-синтазата</b> и въртят ротора ѝ; главата свързва ADP с фосфат. Около 2,5 ATP на NADH. Така за ден се оборотват ≈50 kg ATP — колкото тежи човек.",
      "H⁺ return to the matrix through <b>ATP synthase</b> and turn its rotor; the head joins ADP with phosphate. About 2.5 ATP per NADH. A person turns over ≈50 kg of ATP a day — roughly their own weight."],
    ["Изтичане и UCP1: енергия като топлина", "Leak and UCP1: energy as heat", "Топлина", "Heat", "6",
      "Част от H⁺ се връщат покрай синтазата. В кафявата мастна тъкан <b>UCP1</b> отваря този път при студ: веригата ускорява, гори се повече гориво, но ATP не нараства — енергията става <b>топлина</b>.",
      "Some H⁺ return bypassing the synthase. In brown fat <b>UCP1</b> opens this path in the cold: the chain speeds up and burns more fuel, but ATP does not rise — the energy becomes <b>heat</b>."],
    ["Обратно към тялото: баланс и тегло", "Back to the body: balance and weight", "Баланс", "Balance", "7",
      "При <b>положителен баланс</b> излишъкът се складира като мазнини (≈7700 kcal/kg) и тялото расте; при отрицателен — отслабва. С теглото се мени и разходът, затова то спира при ново равновесие.",
      "With a <b>positive balance</b> the surplus is stored as fat (≈7700 kcal/kg) and the body grows; with a negative one it slims. Expenditure changes with weight, so weight stops at a new equilibrium."]
  ];
  const STG = SD.map(a => { L(a[0], a[1]); L(a[2], a[3]); L(a[5], a[6]); EN["#. " + a[0]] = "#. " + a[1]; EN[a[4] + ". " + a[0]] = a[4] + ". " + a[1]; EN[a[4] + ". " + a[2]] = a[4] + ". " + a[3]; EN["<span>" + a[4] + "</span>" + a[2]] = "<span>" + a[4] + "</span>" + a[3]; return { t: a[0], short: a[2], badge: a[4], d: a[5] }; });
  const LVL = ["body", "musc", "mito", "mem", "mem", "mem", "body"];
  const DEPTH = { body: 0, musc: 1, mito: 2, mem: 3 };

  // ---------- легенда по етап (3–7 реда; само цветовете, които са в кадъра) ----------
  const LR = {
    glc: [hx(COL.glc), L("глюкоза", "glucose")], glcP: [hx(COL.glc), L("пируват (от глюкоза)", "pyruvate (from glucose)")],
    fa: [hx(COL.fa), L("мастни киселини", "fatty acids")], fat: [hx(COL.fa), L("мастни к-ни / мазнини", "fatty acids / fat")],
    o2: [hx(COL.o2), "O₂"], co2: [hx(COL.co2), "CO₂"], heat: [hx(COL.heat), L("топлина", "heat")],
    musc: [hx(COL.musc), L("мускул (бедро)", "muscle (thigh)"), "box"], fib: [hx(COL.musc), L("мускулно влакно", "muscle fibre"), "box"],
    rbc: [hx(COL.rbc), L("капиляр с еритроцити", "capillary with RBCs")], memb: [hx(COL.mem), L("мембрани (липиди)", "membranes (lipids)"), "box"],
    enz: [hx(COL.enz), L("ензими на матрикса", "matrix enzymes"), "box"], nadh: [hx(COL.nadh), "NADH / e⁻"], h: [hx(COL.h), "H⁺"],
    atp: [hx(COL.atp), L("ATP / ADP (блед)", "ATP / ADP (pale)")], chain: [hx(COL.chain), L("дихателна верига", "respiratory chain"), "box"],
    atps: [hx(COL.atps), L("ATP-синтаза", "ATP synthase"), "box"], ucp: [hx(COL.ucp), L("UCP1 / топлина", "UCP1 / heat"), "box"]
  };
  Object.keys(LR).forEach(k => { const [c, l, sh] = LR[k], i = `<i class="${sh || "dot"}" style="background:${c}"></i>`; if (EN[l]) EN[i + l] = i + EN[l]; });
  const LEGS = [["glc", "fa", "o2", "co2", "heat", "musc"], ["glc", "fa", "o2", "co2", "rbc", "fib"], ["glcP", "fa", "nadh", "co2", "enz", "memb"],
    ["nadh", "h", "o2", "chain", "atps", "ucp", "memb"], ["h", "atp", "atps", "chain", "nadh", "ucp", "memb"], ["h", "ucp", "atps", "atp", "chain", "memb"], ["glc", "fat", "o2", "co2", "heat", "musc"]];
  const legRows = i => LEGS[i].map(k => LR[k]);
  const LB = {
    intake: L("прием", "intake"), heat: L("топлина", "heat"), cap: L("капиляр", "capillary"), fib: L("мускулно влакно", "muscle fibre"),
    glc: L("глюкоза", "glucose"), fa: L("мастни киселини", "fatty acids"), om: L("външна мембрана", "outer membrane"), cr: L("криста", "crista"),
    mx: L("матрикс", "matrix"), c1: L("комплекс I", "complex I"), c3: L("комплекс III", "complex III"), cyc: L("цитохром c", "cytochrome c"),
    c4: L("комплекс IV", "complex IV"), atps: L("ATP-синтаза", "ATP synthase"), rot: L("ротор", "rotor"), bal: L("баланс", "balance"),
    w: L("тегло", "weight"), bmi: L("ИТМ", "BMI"), day: L("kcal/ден", "kcal/day"), wk: L("kg/седм.", "kg/wk")
  };

  // ---------- макет (докато моделът липсва): същите имена, норма + бавна вариация ----------
  const P0 = { sex: 1, W0: 70, H: 175, age: 25, intake: 2600, pal: 1.4, thy: 1.0, leak: 0.2, carb: 40 };
  function mockDerived(s, p) {
    const W = s.W, c = p.carb / 100, L0 = 0.2, uf = (1 - L0) / (1 - p.leak);
    const bmr = (10 * W + 6.25 * p.H - 5 * p.age + (p.sex ? 5 : -161)) * p.thy * uf, aee = bmr * (p.pal - 1), tef = 0.10 * p.intake * uf, tee = bmr + aee + tef, bal = p.intake - tee;
    const rq = 0.70 + 0.30 * c, eq = 4.686 + (rq - 0.707) / 0.293 * 0.361, o2L = tee / eq, vo2 = o2L / 1.44, o2mol = o2L / 22.4, apo = 4.6 + 0.73 * c, atp = o2mol * apo * (1 - p.leak);
    return { bmr, aee, tef, tee, bal, dW: 7 * bal / 7700, rq, eq, vo2, vco2: vo2 * rq, bmi: W / Math.pow(p.H / 100, 2), o2mol, po: apo / 2 * (1 - p.leak), atp_mol: atp, atp_kg: atp * 0.507, eff: 100 * atp * 12 / tee, heat: 100 - 100 * atp * 12 / tee, pw: tee * 0.04843 };
  }
  function MOCK() {
    const t = (typeof performance !== "undefined" ? performance.now() : Date.now()) / 1000;
    const p = Object.assign({}, P0, { intake: 2600 + 300 * Math.sin(t * 0.13), leak: 0.2 + 0.06 * Math.sin(t * 0.09), carb: 40 + 15 * Math.sin(t * 0.07) });
    const s = { W: 70 + 1.5 * Math.sin(t * 0.05) }, M = window.__M && window.__M[ID];
    return Object.assign({ t }, s, M && M.derived ? M.derived(s, p) : mockDerived(s, p), { p });
  }

  // ---------- общи помощници (без заделяне на памет в кадъра) ----------
  let T_ = null; const _v = [], _q = [], _m = [];
  function tmp(T) { if (T_ === T) return; T_ = T; for (let k = 0; k < 6; k++) { _v[k] = new T.Vector3(); _q[k] = new T.Quaternion(); _m[k] = new T.Matrix4(); } _v.e = new T.Euler(); _v.s = new T.Vector3(); }
  function mkPath(T, pts, n) {
    let P = pts.map(p => (p.isVector3 ? p.clone() : new T.Vector3(p[0], p[1], p[2])));
    if (n && P.length > 2) P = new T.CatmullRomCurve3(P, false, "centripetal").getPoints(n);
    const N = P.length, a = new Float32Array(N * 3), c = new Float32Array(N); let L = 0;
    P.forEach((p, i) => { a[3 * i] = p.x; a[3 * i + 1] = p.y; a[3 * i + 2] = p.z; if (i) L += p.distanceTo(P[i - 1]); c[i] = L; });
    return { a, c, L, N };
  }
  function pathAt(pa, u, o) {
    const d = clamp(u, 0, 1) * pa.L, c = pa.c; let i = 1; while (i < pa.N - 1 && c[i] < d) i++;
    const j = i - 1, w = clamp((d - c[j]) / Math.max(1e-9, c[i] - c[j]), 0, 1), a = pa.a;
    return o.set(a[3 * j] + (a[3 * i] - a[3 * j]) * w, a[3 * j + 1] + (a[3 * i + 1] - a[3 * j + 1]) * w, a[3 * j + 2] + (a[3 * i + 2] - a[3 * j + 2]) * w);
  }
  // сливане на геометрии (по позиция и нормала)
  function merge(T, list) {
    let n = 0; const gs = list.map(g => { const q = g.index ? g.toNonIndexed() : g; if (!q.attributes.normal) q.computeVertexNormals(); n += q.attributes.position.count; return q; });
    const P = new Float32Array(n * 3), N = new Float32Array(n * 3); let o = 0;
    gs.forEach((q, i) => { P.set(q.attributes.position.array, o * 3); N.set(q.attributes.normal.array, o * 3); o += q.attributes.position.count; if (q !== list[i]) q.dispose(); list[i].dispose(); });
    const g = new T.BufferGeometry(); g.setAttribute("position", new T.BufferAttribute(P, 3)); g.setAttribute("normal", new T.BufferAttribute(N, 3)); return g;
  }
  const sph = (T, r, x, y, z, s) => { const g = new T.SphereGeometry(r, s || 10, Math.max(6, ((s || 10) * 0.7) | 0)); g.translate(x || 0, y || 0, z || 0); return g; };
  // „молекулна“ неравна повърхност (схематичен белтък, режим „Опростен“ и докато PDB се зарежда)
  function lumpy(T, r, x, y, z, seed, sx, sy, sz, amp) {
    const lo = LOW(), g = new T.SphereGeometry(1, lo ? 16 : 22, lo ? 12 : 16), p = g.attributes.position, f = 2.3, ph = seed * 1.7, a = amp == null ? 0.1 : amp;
    for (let i = 0; i < p.count; i++) { const X = p.getX(i), Y = p.getY(i), Z = p.getZ(i), d = 1 + a * (Math.sin(X * f + ph) * Math.cos(Y * f * 1.3 - Z * f) + 0.6 * Math.sin(Y * f * 2.3 + Z * f * 1.9 + ph) + 0.4 * Math.cos(X * f * 3.1 - Y * f * 2.7 + Z * f * 3.7 + ph));
      p.setXYZ(i, X * d * r * (sx || 1) + x, Y * d * r * (sy || 1) + y, Z * d * r * (sz || 1) + z); }
    g.computeVertexNormals(); return g;
  }
  // молекулни форми (единичен размер ~1): шестоъгълен пръстен = глюкоза, зигзаг = мастна киселина и т.н.
  function molGeo(T, k) {
    if (k === "glc") return new T.TorusGeometry(0.5, 0.17, 6, 6);
    if (k === "fa") { const L0 = [sph(T, 0.27, 0, 0.95, 0, 10)]; for (let j = 0; j < 7; j++) L0.push(sph(T, 0.16, (j % 2 ? 0.1 : -0.1), 0.6 - j * 0.24, 0, 8)); return merge(T, L0); }
    if (k === "o2") return merge(T, [sph(T, 0.33, -0.25, 0, 0, 12), sph(T, 0.33, 0.25, 0, 0, 12)]);
    if (k === "co2") return merge(T, [sph(T, 0.3, 0, 0, 0, 10), sph(T, 0.28, -0.52, 0, 0, 10), sph(T, 0.28, 0.52, 0, 0, 10)]);
    if (k === "nadh") return merge(T, [sph(T, 0.36, -0.28, 0, 0, 10), sph(T, 0.3, 0.3, 0.05, 0, 10), sph(T, 0.2, 0.02, -0.18, 0, 8)]);
    if (k === "atp") return merge(T, [sph(T, 0.34, -0.45, 0, 0, 10), sph(T, 0.2, 0.0, 0.1, 0, 8), sph(T, 0.2, 0.36, 0.0, 0, 8), sph(T, 0.2, 0.72, 0.1, 0, 8)]);
    if (k === "adp") return merge(T, [sph(T, 0.34, -0.45, 0, 0, 10), sph(T, 0.2, 0.0, 0.1, 0, 8), sph(T, 0.2, 0.36, 0.0, 0, 8)]);
    if (k === "rbc") { const pr = []; for (let j = 0; j <= 12; j++) { const r = j / 12, h = 0.5 * Math.sqrt(Math.max(0, 1 - r * r)) * (0.207 + 2.003 * r * r - 1.123 * r * r * r * r); pr.push(new T.Vector2(Math.max(0.001, r), h)); }
      for (let j = 12; j >= 0; j--) { const r = j / 12, h = 0.5 * Math.sqrt(Math.max(0, 1 - r * r)) * (0.207 + 2.003 * r * r - 1.123 * r * r * r * r); pr.push(new T.Vector2(Math.max(0.001, r), -h)); }
      const g = new T.LatheGeometry(pr, 18); g.computeVertexNormals(); return g; }
    return sph(T, 0.42, 0, 0, 0, k === "h" ? 10 : 12);
  }
  function pmat(T, hex, o) { return new T.MeshStandardMaterial(Object.assign({ color: lin(T, hex), roughness: 0.55, metalness: 0, emissive: lin(T, hex), emissiveIntensity: 0.12, envMapIntensity: 0.6 }, o || {})); }
  function glowMat(T, hex, op) { return new T.MeshBasicMaterial({ color: lin(T, hex), transparent: true, opacity: op || 0.5, blending: T.AdditiveBlending, depthWrite: false, toneMapped: false }); }
  // пул от инстанции: put() в кадъра, end() накрая
  function pool(T, par, geo, mat, max, ro) {
    const m = new T.InstancedMesh(geo, mat, Math.max(1, max)); m.count = 0; m.frustumCulled = false; m.instanceMatrix.setUsage(T.DynamicDrawUsage); if (ro != null) m.renderOrder = ro; par.add(m);
    return { m, k: 0, max: Math.max(1, max) };
  }
  function put(P, pos, s, q) { if (P.k >= P.max || s <= 0.0001) return; _v.s.set(s, s, s); _m[0].compose(pos, q || _q[5], _v.s); P.m.setMatrixAt(P.k++, _m[0]); }
  function endP(P) { P.m.count = P.k; P.m.instanceMatrix.needsUpdate = true; P.k = 0; }
  // поток частици по пътища: брой ∝ скорост на процеса, движение ∝ темпо
  function stream(P, paths, n, o) {
    o = o || {}; const R = RNG(o.seed || (n * 7 + paths.length * 13)), ph = new Float32Array(n), j = new Float32Array(n * 3), sp = new Float32Array(n);
    for (let i = 0; i < n; i++) { ph[i] = R(); j[3 * i] = R() * 2 - 1; j[3 * i + 1] = R() * 2 - 1; j[3 * i + 2] = R() * 2 - 1; sp[i] = 0.8 + 0.4 * R(); }
    return { P, paths, n, ph, j, sp, acc: 0, jit: o.jit || 0, size: o.size || 1, fade: o.fade == null ? 0.12 : o.fade, spin: o.spin == null ? 1 : o.spin, cur: 0 };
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
  // текстура от платно
  function canvasTex(T, w, h, draw, rep) {
    const c = document.createElement("canvas"); c.width = w; c.height = h; const g = c.getContext("2d"); draw(g, w, h);
    const t = new T.CanvasTexture(c); t.wrapS = t.wrapT = T.RepeatWrapping; if (rep) t.repeat.set(rep[0], rep[1]); t.anisotropy = 4; return t;
  }
  function physMat(T, hex, o, real) {
    o = o || {};
    if (!real) { const m = new T.MeshStandardMaterial(Object.assign({ color: lin(T, hex), roughness: 0.7, metalness: 0 }, o)); delete m.clearcoat; return m; }
    return new T.MeshPhysicalMaterial(Object.assign({ color: lin(T, hex), roughness: 0.55, metalness: 0, clearcoat: LOW() ? 0.3 : 0.55, clearcoatRoughness: 0.3, envMapIntensity: 0.8 }, o));
  }
  function stdOnly(o) { const r = Object.assign({}, o); ["clearcoat", "clearcoatRoughness", "sheen", "transmission"].forEach(k => delete r[k]); return r; }
  // PDB: повърхност с оттенъци на един цвят (яркостта на оригиналните цветове по вериги → вариация по субединици)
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
  function paintGeo(T, g, hex) { // равномерен цвят + лек шум по позиция (за схематичните белтъци)
    const p = g.attributes.position, n = p.count, c = new Float32Array(n * 3), b = lin(T, hex);
    for (let i = 0; i < n; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i), f = 0.82 + 0.16 * Math.sin(x * 1.3 + y * 0.9) * Math.cos(z * 1.1 - y * 0.7); c[3 * i] = b.r * f; c[3 * i + 1] = b.g * f; c[3 * i + 2] = b.b * f; }
    g.setAttribute("color", new T.BufferAttribute(c, 3)); return g;
  }
  const ld = (ctx, T, url) => (typeof MK !== "undefined" && MK.loadMesh ? MK.loadMesh(T, url).then(g => (ctx.dead ? null : g.clone())) : Promise.reject(new Error("MK")));

  // =====================================================================================
  // НИВО 1: ТЯЛО (1 единица = 1 m × 3; седнала поза, лице към +z; дясното бедро е при x < 0)
  // =====================================================================================
  const BS = 3;
  function buildBody(ctx, T, G) {
    const g = new T.Group(); g.name = "lvBody"; G.scene.add(g); ctx.LV.body = { g, base: 1 };
    const R = new T.Group(); R.scale.setScalar(BS); R.position.set(0, -0.19 * BS, -0.18 * BS); g.add(R); ctx.bR = R;
    const lo = ctx.low, k = lo ? 0.55 : 1;
    ctx.bp = {
      glc: pool(T, R, molGeo(T, "glc"), pmat(T, COL.glc), 60, 1), fa: pool(T, R, molGeo(T, "fa"), pmat(T, COL.fa), 60, 1),
      o2: pool(T, R, molGeo(T, "o2"), pmat(T, COL.o2), 60, 1), co2: pool(T, R, molGeo(T, "co2"), pmat(T, COL.co2), 60, 1),
      heat: pool(T, R, new T.SphereGeometry(1, 10, 8), glowMat(T, COL.heat, 0.07), Math.round(160 * k), 5)
    };
    ctx.bk = k;
    // стрелка на теглото (∝ dW): мазнини се складират (нагоре) или изгарят (надолу)
    const am = physMat(T, COL.fa, { roughness: 0.5, emissive: lin(T, COL.fa), emissiveIntensity: 0.15 }, ctx.real);
    const arr = new T.Group(), sh = new T.Mesh(new T.CylinderGeometry(0.018, 0.018, 1, 16), am), hd = new T.Mesh(new T.ConeGeometry(0.045, 0.09, 20), am);
    sh.position.y = 0.5; hd.position.y = 1.0; arr.add(sh, hd); arr.position.set(0.42, 0.2, 0.05); arr.visible = false; R.add(arr); ctx.arrow = { g: arr, sh, hd };
    ld(ctx, T, "m/patient.txt").then(geo => { if (geo) onBody(ctx, T, geo); }).catch(e => { if (!ctx.dead) console.warn("energy-3d: body", e && e.message); });
  }
  function bodyShader(m, U, skin) {
    m.onBeforeCompile = sh => {
      Object.assign(sh.uniforms, U);
      sh.vertexShader = sh.vertexShader.replace("#include <common>", "#include <common>\nuniform float uW;varying vec3 vOP;")
        .replace("#include <begin_vertex>", `#include <begin_vertex>
{vec3 p=position;float tr=smoothstep(-0.03,0.07,p.y)*(1.0-smoothstep(0.48,0.6,p.y))*(1.0-smoothstep(0.12,0.21,abs(p.x)));
 float bel=1.0+1.3*smoothstep(0.0,0.1,p.z-0.0)*(1.0-smoothstep(0.34,0.46,p.y));
 float th=smoothstep(0.06,0.12,p.z)*(1.0-smoothstep(0.32,0.42,p.z))*smoothstep(0.0,0.05,p.y)*(1.0-smoothstep(0.22,0.28,p.y))*(1.0-smoothstep(0.22,0.26,abs(p.x)))*0.55;
 transformed+=normal*uW*(tr*bel+th);vOP=p;}`);
      if (skin) sh.fragmentShader = sh.fragmentShader.replace("#include <common>", "#include <common>\nuniform float uOp;uniform float uWarm;varying vec3 vOP;")
        .replace("#include <dithering_fragment>", `#include <dithering_fragment>
{float fr=pow(1.0-abs(dot(normalize(vNormal),normalize(vViewPosition))),1.7);gl_FragColor.a=mix(uOp,0.96,fr);
 float th=smoothstep(0.06,0.12,vOP.z)*(1.0-smoothstep(0.34,0.42,vOP.z))*smoothstep(0.02,0.08,vOP.y)*(1.0-smoothstep(0.2,0.27,vOP.y))*step(vOP.x,-0.02);
 gl_FragColor.a*=1.0-0.12*th;}`);
    };
  }
  function onBody(ctx, T, g) {
    if (ctx.dead) return; const R = ctx.bR, real = ctx.real;
    g.computeVertexNormals(); const P = g.attributes.position.array, n = P.length / 3;
    // --- опорни точки от геометрията на модела ---
    let mz = -9, my = 0.75; for (let i = 0; i < n; i++) { const x = P[3 * i], y = P[3 * i + 1], z = P[3 * i + 2]; if (Math.abs(x) < 0.02 && y > 0.735 && y < 0.775 && z > mz) { mz = z; my = y; } }
    const mouth = new T.Vector3(0, my, mz - 0.01);
    const axZ = y0 => { let a = 9, b = -9; for (let i = 0; i < n; i++) { const x = P[3 * i], y = P[3 * i + 1], z = P[3 * i + 2]; if (Math.abs(x) < 0.07 && Math.abs(y - y0) < 0.012) { if (z < a) a = z; if (z > b) b = z; } } return a < b ? (a + b) / 2 : 0; };
    const zc = {}; [0.70, 0.62, 0.52, 0.44, 0.36, 0.28].forEach(y => { zc[y] = axZ(y); });
    let top = -9; for (let i = 0; i < n; i++) if (P[3 * i + 1] > top) top = P[3 * i + 1];
    // ос на дясното бедро (x < 0): средно x, y по срезове по z
    const tx = [], ty = []; const ZS = [0.08, 0.16, 0.24, 0.32];
    ZS.forEach(z0 => { let sx = 0, sy = 0, c = 0; for (let i = 0; i < n; i++) { const x = P[3 * i], y = P[3 * i + 1], z = P[3 * i + 2]; if (x < -0.03 && x > -0.22 && y > -0.02 && y < 0.24 && Math.abs(z - z0) < 0.02) { sx += x; sy += y; c++; } } tx.push(c ? sx / c : -0.11); ty.push(c ? sy / c : 0.11); });
    const thA = z => { const f = clamp((z - 0.08) / 0.24 * 3, 0, 2.999), i = Math.floor(f), w = f - i; return [tx[i] + (tx[i + 1] - tx[i]) * w, ty[i] + (ty[i + 1] - ty[i]) * w]; };
    ctx.thighP = new T.Vector3(thA(0.22)[0], thA(0.22)[1] + 0.03, 0.22);
    // --- кожа: полупрозрачна по Френел, без неонов контур; торсът се разширява ∝ ИТМ ---
    const U = ctx.skinU = { uW: { value: 0 }, uOp: { value: real ? 0.34 : 0.42 }, uWarm: { value: 0 } };
    const pre = new T.Mesh(g, new T.MeshBasicMaterial({ colorWrite: false, depthWrite: true, transparent: true, polygonOffset: true, polygonOffsetFactor: 1, polygonOffsetUnits: 2 })); bodyShader(pre.material, U, false); pre.renderOrder = 2.5; R.add(pre);
    const sm = real ? new T.MeshPhysicalMaterial({ vertexColors: true, roughness: 0.56, clearcoat: ctx.low ? 0 : 0.14, clearcoatRoughness: 0.5, envMapIntensity: 0.5, transparent: true, depthWrite: true })
      : new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.8, envMapIntensity: 0.2, transparent: true, depthWrite: true });
    bodyShader(sm, U, true); sm.depthFunc = T.LessEqualDepth; const skin = new T.Mesh(g, sm); skin.renderOrder = 3; R.add(skin); ctx.skin = skin;
    // --- стол: моделът е в седнала поза (покой) — без него изглежда като клякане ---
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
    // --- четириглав бедрен мускул: подмрежа на дясното бедро, свита към оста му (вретеновидно) ---
    {
      const I = g.index.array, inR = i => { const x = P[3 * i], y = P[3 * i + 1], z = P[3 * i + 2]; return x < -0.035 && x > -0.205 && y > -0.015 && y < 0.225 && z > 0.1 && z < 0.385; };
      const map = new Int32Array(n).fill(-1), pos = [], idx = [];
      for (let f = 0; f < I.length; f += 3) { const a = I[f], b = I[f + 1], c = I[f + 2]; if (!(inR(a) && inR(b) && inR(c))) continue;
        [a, b, c].forEach(v => { if (map[v] < 0) { map[v] = pos.length / 3; const z = P[3 * v + 2], [cx, cy] = thA(z), s = 0.76 * Math.pow(Math.max(0.12, Math.sin(Math.PI * clamp((z - 0.1) / 0.285, 0, 1))), 0.45);
          pos.push(cx + (P[3 * v] - cx) * s, cy + (P[3 * v + 1] - cy) * s, z); } idx.push(map[v]); }); }
      if (idx.length) {
        const mg = new T.BufferGeometry(); mg.setAttribute("position", new T.Float32BufferAttribute(pos, 3)); mg.setIndex(idx); mg.computeVertexNormals();
        const mm = physMat(T, 0x5c1016, { roughness: 0.5, clearcoat: real ? 0.6 : 0, clearcoatRoughness: 0.25, emissive: lin(T, 0x5a0f14), emissiveIntensity: 0.0 }, real);
        mm.onBeforeCompile = sh => { sh.uniforms.uGl = ctx.muscU; sh.vertexShader = sh.vertexShader.replace("#include <common>", "#include <common>\nvarying vec3 vMP;").replace("#include <begin_vertex>", "#include <begin_vertex>\nvMP=position;");
          sh.fragmentShader = sh.fragmentShader.replace("#include <common>", "#include <common>\nvarying vec3 vMP;uniform float uGl;").replace("#include <color_fragment>", "#include <color_fragment>\n{float f=sin((vMP.x*0.8+vMP.y*1.1)*760.0+4.0*sin(vMP.z*48.0));diffuseColor.rgb*=0.82+0.12*f;diffuseColor.rgb+=vec3(0.05,0.008,0.004)*uGl;}"); };
        const me = new T.Mesh(mg, mm); me.renderOrder = 0; R.add(me); ctx.muscle = me;
      }
    }
    // --- пътища: въздух (уста → трахея → бели дробове), храна (уста → хранопровод → стомах), кръв (стомах → бедро) ---
    const V = (x, y, z) => new T.Vector3(x, y, z), z70 = zc[0.70], z62 = zc[0.62], z52 = zc[0.52], z44 = zc[0.44], z36 = zc[0.36];
    const air = s => mkPath(T, [V(0.004 * s, my + 0.08, mz + 0.28), V(0.002 * s, my + 0.01, mz + 0.06), V(0, my, mz - 0.02), V(0, my - 0.05, z70 + 0.025), V(0, 0.62, z62 + 0.035), V(0, 0.53, z52 + 0.03), V(0.075 * s, 0.46, z44 + 0.01)], 40);
    const airO = [air(1), air(-1)], airC = [air(1), air(-1)].map(pa => { const a = pa.a, N = pa.N, b = new Float32Array(a.length); for (let i = 0; i < N; i++) { b[3 * i] = a[3 * (N - 1 - i)] + 0.012; b[3 * i + 1] = a[3 * (N - 1 - i) + 1] - 0.008; b[3 * i + 2] = a[3 * (N - 1 - i) + 2]; } const L0 = pa.L, c = new Float32Array(N); for (let i = 1; i < N; i++) c[i] = c[i - 1] + Math.hypot(b[3 * i] - b[3 * i - 3], b[3 * i + 1] - b[3 * i - 2], b[3 * i + 2] - b[3 * i - 1]); return { a: b, c, L: c[N - 1] || L0, N }; });
    // въздухът при издишване излиза по-надолу и встрани (за да не се слива с вдишването)
    airC.forEach(pa => { for (let i = 0; i < pa.N; i++) { const w = i / (pa.N - 1); pa.a[3 * i + 1] -= 0.16 * w * w; pa.a[3 * i] += 0.03 * w * w; } });
    const food = mkPath(T, [V(0.05, my - 0.03, mz + 0.3), V(0.01, my - 0.005, mz + 0.06), V(0, my - 0.01, mz - 0.03), V(0, my - 0.06, z70 - 0.015), V(0, 0.6, z62 - 0.03), V(0.01, 0.5, z52 - 0.03), V(0.035, 0.42, z44 - 0.005), V(0.065, 0.37, z36 + 0.03)], 44);
    const [a1, b1] = thA(0.1), [a2, b2] = thA(0.2), [a3, b3] = thA(0.3);
    const blood = mkPath(T, [V(0.06, 0.36, z36 + 0.03), V(0.0, 0.27, z36 + 0.02), V(-0.06, 0.17, 0.04), V(a1, b1 + 0.01, 0.1), V(a2, b2 + 0.01, 0.2), V(a3, b3, 0.3)], 40);
    ctx.bS = {
      glc: stream(ctx.bp.glc, [food], 40, { size: 0.032, jit: 0.006, seed: 3 }), fa: stream(ctx.bp.fa, [food], 40, { size: 0.03, jit: 0.006, seed: 4 }),
      glc2: stream(ctx.bp.glc, [blood], 20, { size: 0.016, jit: 0.012, seed: 5 }), fa2: stream(ctx.bp.fa, [blood], 20, { size: 0.015, jit: 0.012, seed: 6 }),
      o2: stream(ctx.bp.o2, airO, 50, { size: 0.026, jit: 0.006, seed: 7 }), co2: stream(ctx.bp.co2, airC, 50, { size: 0.025, jit: 0.006, seed: 8 })
    };
    // топлина: конвекционни струйки от горната повърхност на тялото
    const N = g.attributes.normal.array, Rn = RNG(11), cand = [];
    for (let i = 0; i < n; i += 7) if (N[3 * i + 1] > 0.25 && P[3 * i + 1] > 0.05) cand.push(i);
    const NH = ctx.bp.heat.max, hs = new Float32Array(NH * 4);
    for (let k = 0; k < NH; k++) { const i = cand[Math.floor(Rn() * cand.length)] || 0; hs[4 * k] = P[3 * i]; hs[4 * k + 1] = P[3 * i + 1]; hs[4 * k + 2] = P[3 * i + 2]; hs[4 * k + 3] = Rn(); }
    ctx.heatSrc = hs;
    // опорни точки на етикетите (в рамката на тялото)
    ctx.bA = { food: V(0.06, my - 0.03, mz + 0.34), o2: V(0.0, my + 0.1, mz + 0.3), co2: V(0.04, my - 0.15, mz + 0.27), heat: V(-0.17, top - 0.02, 0.02), arrow: V(0.42, 0.2, 0.05), bmi: V(0.16, 0.3, 0.12), bal: V(0.07, my - 0.07, mz + 0.18) };
    if (ctx.msg) { ctx.msg.remove(); ctx.msg = null; }
  }
  function updBody(ctx, S, dt, t, i) {
    const B = ctx.bS, tp = S.tempo; if (!B) return;
    const fI = clamp(S.intake / 2600, 0.2, 2.2), cb = clamp(S.carb / 100, 0, 1), fO = clamp(S.vo2 / 375, 0.2, 2.5), fC = clamp(S.vco2 / 375, 0.15, 2.5);
    const nF = 26 * fI * ctx.bk;
    runS(B.glc, nF * cb, 0.07 * tp, dt, t); runS(B.fa, nF * (1 - cb), 0.07 * tp, dt, t);
    const nU = 14 * fO * ctx.bk; runS(B.glc2, nU * cb, 0.09 * tp, dt, t); runS(B.fa2, nU * (1 - cb), 0.09 * tp, dt, t);
    runS(B.o2, 26 * fO * ctx.bk, 0.12 * tp, dt, t); runS(B.co2, 26 * fC * ctx.bk, 0.12 * tp, dt, t);
    // топлина ∝ pw
    const hs = ctx.heatSrc, P = ctx.bp.heat, nh = Math.min(P.max, Math.round(P.max * clamp(S.pw / 126, 0.1, 2) * 0.5)), v = _v[2];
    for (let k = 0; k < nh; k++) { const a = (hs[4 * k + 3] + t * 0.11 * tp) % 1; v.set(hs[4 * k] + 0.02 * Math.sin(k * 1.7 + t * 1.3), hs[4 * k + 1] + 0.02 + 0.32 * a, hs[4 * k + 2] + 0.02 * Math.cos(k * 2.3 + t)); put(P, v, 0.06 * (0.4 + a) * Math.min(1, a * 6) * (1 - a), null); }
    // торс ∝ ИТМ (леко), стрелка ∝ dW (етап 7)
    if (ctx.skinU) ctx.skinU.uW.value = clamp((S.bmi - 22.9) * 0.0042, -0.025, 0.07);
    ctx.muscU.value = 0.5 + 0.5 * Math.sin(t * 2.2 * tp);
    const A = ctx.arrow, show = i === 6 && Math.abs(S.dW) > 0.01; A.g.visible = show;
    if (show) { const Lr = clamp(Math.abs(S.dW) / 0.5, 0.12, 1) * 0.32; A.sh.scale.y = Lr; A.sh.position.y = Lr / 2; A.hd.position.y = Lr + 0.04; A.g.rotation.z = S.dW > 0 ? 0 : Math.PI; A.g.position.y = S.dW > 0 ? 0.12 : 0.12 + Lr + 0.09; }
  }

  // =====================================================================================
  // НИВО 2: СНОПЧЕ ОТ БЕДРЕНИЯ МУСКУЛ (1 единица = 20 µm; влакната по оста x)
  // =====================================================================================
  function buildMusc(ctx, T, G) {
    const g = new T.Group(); g.name = "lvMusc"; G.scene.add(g); ctx.LV.musc = { g, base: 1 }; const real = ctx.real, lo = ctx.low;
    const RF = 1.22, D = 2.62, LEN = 9, X0 = -LEN / 2;
    // напречни ивици (саркомер 2,5 µm = 0,125 ед.): Z, I, A, H, M
    const band = canvasTex(T, 8, 128, (c, w, h) => { const st = [[0, 0.03, 70], [0.03, 0.2, 235], [0.2, 0.42, 120], [0.42, 0.47, 160], [0.47, 0.53, 105], [0.53, 0.58, 160], [0.58, 0.8, 120], [0.8, 0.97, 235], [0.97, 1, 70]];
      st.forEach(([a, b, v]) => { c.fillStyle = `rgb(${v},${v},${v})`; c.fillRect(0, a * h, w, (b - a) * h + 1); }); }, [1, LEN / 0.125]);
    const fm = physMat(T, 0xa0303a, { map: band, bumpMap: band, bumpScale: 0.02, roughness: 0.5, clearcoat: real ? 0.5 : 0, clearcoatRoughness: 0.3 }, real);
    const capTex = canvasTex(T, 256, 256, (c, w, h) => { c.fillStyle = "#6a1a22"; c.fillRect(0, 0, w, h); const R0 = RNG(5);
      for (let k = 0; k < 4200; k++) { const a = R0() * 6.283, r = Math.sqrt(R0()) * 125, x = 128 + Math.cos(a) * r, y = 128 + Math.sin(a) * r, v = R0(); c.fillStyle = `rgba(${150 + v * 40 | 0},${48 + v * 20 | 0},${56 + v * 16 | 0},0.7)`; c.beginPath(); c.arc(x, y, 1.1 + R0() * 0.8, 0, 6.283); c.fill(); }
      for (let k = 0; k < 3; k++) { const a = k * 2.1 + 0.4; c.fillStyle = "rgba(74,30,52,0.85)"; c.beginPath(); c.ellipse(128 + Math.cos(a) * 116, 128 + Math.sin(a) * 116, 8, 4, a + 1.57, 0, 6.283); c.fill(); } });
    const cm = physMat(T, 0xffffff, { map: capTex, roughness: 0.6, clearcoat: real ? 0.4 : 0 }, real);
    // два слоя влакна (горен ред при y = 0, долен в пролуките); капилярите лежат в браздите между влакната
    const fibs = [[0, -D], [0, 0], [0, D], [-D * 0.866, -D * 1.5], [-D * 0.866, -D * 0.5], [-D * 0.866, D * 0.5], [-D * 0.866, D * 1.5]];
    const R0 = RNG(21), rad = (a, ph) => RF * (1 + 0.035 * Math.cos(6 * a + ph) + 0.02 * Math.cos(3 * a + 2 * ph));
    fibs.forEach(([cy, cz], fi) => {
      const ph = R0() * 6, ge = new T.CylinderGeometry(1, 1, LEN, lo ? 36 : 56, 1, true), p = ge.attributes.position;
      for (let i = 0; i < p.count; i++) { const x = p.getX(i), z = p.getZ(i), a = Math.atan2(z, x), r = rad(a, ph); p.setXYZ(i, Math.cos(a) * r, p.getY(i), Math.sin(a) * r); }
      ge.computeVertexNormals(); ge.rotateZ(-Math.PI / 2); const m = new T.Mesh(ge, fm); m.position.set(0, cy, cz); g.add(m);
      // срез (+x): миофибрили и периферни ядра
      const sg = new T.CircleGeometry(1, lo ? 36 : 56), q = sg.attributes.position;
      for (let i = 1; i < q.count; i++) { const x = q.getX(i), y = q.getY(i), a = Math.atan2(y, x), r = rad(-a, ph); q.setXY(i, Math.cos(a) * r, Math.sin(a) * r); }
      sg.rotateY(Math.PI / 2); const cap = new T.Mesh(sg, cm); cap.position.set(LEN / 2, cy, cz); g.add(cap);
      if (fi === 1) ctx.mFib = cap.position.clone();
    });
    // капиляри: 2 в горните бразди (видими) + 3 в триъгълните пролуки (видими по среза)
    const gaps = [[0.84, -D / 2, [0, 1]], [0.84, D / 2, [1, 2]], [-D * 0.29, -D, [0, 4]], [-D * 0.29, 0, [4, 5]], [-D * 0.29, D, [2, 5]]];
    const em = new T.MeshPhysicalMaterial({ color: lin(T, COL.endo), roughness: 0.4, transparent: true, opacity: 0.4, depthWrite: false, clearcoat: real ? 0.6 : 0, side: T.DoubleSide, envMapIntensity: 0.6 });
    ctx.caps = []; const rbcN = lo ? 12 : 18;
    ctx.mp = {
      rbc: pool(T, g, molGeo(T, "rbc"), physMat(T, COL.rbc, { roughness: 0.45, clearcoat: real ? 0.5 : 0, emissive: lin(T, 0x3a0709), emissiveIntensity: 0.2 }, real), gaps.length * rbcN, 0),
      glc: pool(T, g, molGeo(T, "glc"), pmat(T, COL.glc), 60, 1), fa: pool(T, g, molGeo(T, "fa"), pmat(T, COL.fa), 60, 1),
      o2: pool(T, g, molGeo(T, "o2"), pmat(T, COL.o2), 80, 1), co2: pool(T, g, molGeo(T, "co2"), pmat(T, COL.co2), 80, 1)
    };
    const upP = [], dnP = [], Rr = RNG(9);
    gaps.forEach(([cy, cz, fl], ci) => {
      const pts = []; for (let k = 0; k <= 8; k++) pts.push(new T.Vector3(X0 + 0.25 + k * (LEN - 0.3) / 8, cy + 0.05 * Math.sin(k * 1.3 + ci), cz + 0.07 * Math.cos(k * 1.1 + ci * 2)));
      const cur = new T.CatmullRomCurve3(pts), tb = new T.Mesh(new T.TubeGeometry(cur, 48, 0.19, lo ? 10 : 16, false), em); tb.renderOrder = 2; g.add(tb);
      const pa = mkPath(T, pts, 60); ctx.caps.push({ pa, cy, cz });
      if (ci > 1) return;
      // пътища капиляр → влакно (поглъщане) и обратно (CO₂): изчислени от геометрията (към оста на съседното влакно)
      fl.forEach(fk => { const [fy, fz] = fibs[fk], dy = fy - cy, dz = fz - cz, dl = Math.hypot(dy, dz) || 1, uy = dy / dl, uz = dz / dl;
        for (let r = 0; r < 6; r++) { const x = -1.2 + r * 1.0 + Rr() * 0.5, w0 = new T.Vector3(x - 0.3, cy, cz), w1 = new T.Vector3(x - 0.15, cy + uy * 0.17, cz + uz * 0.17),
          s0 = new T.Vector3(x, fy - uy * (RF - 0.02), fz - uz * (RF - 0.02)), s1 = new T.Vector3(x + 0.1, fy - uy * (RF - 0.3), fz - uz * (RF - 0.3));
          upP.push(mkPath(T, [w0, w1, s0, s1], 12)); dnP.push(mkPath(T, [s1.clone(), s0.clone(), w1.clone(), new T.Vector3(x + 0.6, cy, cz)], 12)); } });
    });
    ctx.mS = { glc: stream(ctx.mp.glc, upP, 60, { size: 0.12, jit: 0.04 }), fa: stream(ctx.mp.fa, upP, 60, { size: 0.11, jit: 0.04, seed: 77 }),
      o2: stream(ctx.mp.o2, upP, 80, { size: 0.1, jit: 0.05, seed: 78 }), co2: stream(ctx.mp.co2, dnP, 80, { size: 0.1, jit: 0.05, seed: 79 }) };
    ctx.rbcN = rbcN; ctx.rbcAcc = 0;
    const sc = scaleBar(T, 2.5, "50 µm", 0.32); if (sc) { sc.position.set(2.2, -3.6, 4.6); g.add(sc); }
    const c0 = ctx.caps[0], c1 = ctx.caps[1];
    ctx.mA = { cap: new T.Vector3(LEN / 2 + 0.15, c1.cy + 0.3, c1.cz), fib: ctx.mFib.clone().add(new T.Vector3(0.05, -0.5, 0)), glc: new T.Vector3(2.6, c1.cy + 0.5, c1.cz - 0.2), fa: new T.Vector3(-0.8, c0.cy + 0.5, c0.cz) };
  }
  function updMusc(ctx, S, dt, t) {
    const tp = S.tempo, fO = clamp(S.vo2 / 375, 0.2, 2.5), cb = clamp(S.carb / 100, 0, 1), rq = clamp(S.vco2 / Math.max(1, S.vo2), 0.6, 1.1), k = ctx.low ? 0.6 : 1;
    // еритроцити: кръвоток ∝ vo2 (поток в капилярите)
    ctx.rbcAcc += dt * 0.06 * fO * tp; const P = ctx.mp.rbc, v = _v[1], q = _q[1], ax = _v[3].set(0, 0, 1), fw = _v[4].set(1, 0, 0);
    q.setFromUnitVectors(_v[3].set(0, 1, 0), fw); void ax;
    ctx.caps.forEach((c, ci) => { for (let r = 0; r < ctx.rbcN; r++) { const u = (r / ctx.rbcN + ctx.rbcAcc + ci * 0.137) % 1; pathAt(c.pa, u, v); put(P, v, 0.17 * Math.min(1, u / 0.05, (1 - u) / 0.05), q); } });
    const nF = 34 * fO * k; runS(ctx.mS.glc, nF * cb, 0.16 * tp, dt, t); runS(ctx.mS.fa, nF * (1 - cb), 0.16 * tp, dt, t);
    runS(ctx.mS.o2, 44 * fO * k, 0.2 * tp, dt, t); runS(ctx.mS.co2, 44 * fO * rq * k, 0.2 * tp, dt, t);
  }

  // =====================================================================================
  // НИВО 3: МИТОХОНДРИЙ МЕЖДУ МИОФИБРИЛИТЕ (1 единица = 0,4 µm; оста x е по влакното; предната половина е срязана)
  // =====================================================================================
  function buildMito(ctx, T, G) {
    const g = new T.Group(); g.name = "lvMito"; G.scene.add(g); ctx.LV.mito = { g, base: 1 }; const real = ctx.real, lo = ctx.low;
    const A = 2.25, RO = 0.84, RI = 0.76, prof = (a, r, n) => { const pts = []; for (let k = 0; k <= n; k++) { const y = -a + 2 * a * k / n, e = Math.abs(y) - (a - r), rr = e > 0 ? Math.sqrt(Math.max(0, r * r - e * e)) : r; pts.push(new T.Vector2(Math.max(0.0005, rr), y)); } return pts; };
    const rAt = (x, a, r) => { const e = Math.abs(x) - (a - r); return e > 0 ? Math.sqrt(Math.max(0, r * r - e * e)) : r; };
    const NS = lo ? 40 : 64;
    const half = (a, r) => { const ge = new T.LatheGeometry(prof(a, r, NS), lo ? 24 : 40, Math.PI / 2, Math.PI); ge.rotateZ(-Math.PI / 2); return ge; };
    const om = physMat(T, COL.head[0], { roughness: 0.45, side: T.DoubleSide }, real), im = physMat(T, COL.head[3], { roughness: 0.5, side: T.FrontSide }, real);
    g.add(new T.Mesh(half(A, RO), om)); g.add(new T.Mesh(half(A - 0.06, RI), im));
    const gran = canvasTex(T, 256, 256, (c, w, h) => { c.fillStyle = "#3b2a33"; c.fillRect(0, 0, w, h); const R0 = RNG(3); for (let k = 0; k < 2600; k++) { const v = 60 + R0() * 60 | 0; c.fillStyle = `rgba(${v + 30},${v},${v + 14},0.55)`; c.beginPath(); c.arc(R0() * w, R0() * h, 1 + R0() * 2.2, 0, 6.283); c.fill(); } }, [3, 2]);
    const mx = physMat(T, 0xffffff, { map: gran, roughness: 0.85, side: T.BackSide, clearcoat: 0 }, real); g.add(new T.Mesh(half(A - 0.08, RI - 0.015), mx));
    // ръб на среза: двойна мембрана (външна и вътрешна) като тръби по контура при z = 0
    const rim = (a, r, rr, mt) => { const pts = []; const n = 90; for (let k = 0; k < n; k++) { const th = k / n * Math.PI * 2, x = Math.cos(th) * a, y = Math.sin(th) * rAt(x, a, r) * (Math.sin(th) >= 0 ? 1 : 1); pts.push(new T.Vector3(x, Math.sin(th) >= 0 ? rAt(x, a, r) * Math.min(1, Math.abs(Math.sin(th)) * 40) : -rAt(x, a, r) * Math.min(1, Math.abs(Math.sin(th)) * 40), 0)); void y; }
      g.add(new T.Mesh(new T.TubeGeometry(new T.CatmullRomCurve3(pts, true), 180, rr, 8, true), mt)); };
    rim(A, RO, 0.028, om); rim(A - 0.06, RI, 0.026, im);
    // кристи: ламели напречно на оста, от стената навътре, редуват се горе/долу (полусрязани елипсоиди)
    const xs = []; for (let x = -A + 0.55; x <= A - 0.5; x += 0.27) xs.push(x);
    const cpr = [new T.Vector2(0.001, 0.5)], ce = 0.05; for (let k = 0; k <= 10; k++) { const a = k / 10 * Math.PI; cpr.push(new T.Vector2(1 - ce + ce * Math.sin(a), 0.5 * Math.cos(a))); } cpr.push(new T.Vector2(0.001, -0.5));
    const cg = new T.LatheGeometry(cpr, lo ? 20 : 32, Math.PI / 2, Math.PI); cg.rotateZ(Math.PI / 2); const crm = physMat(T, COL.head[2], { roughness: 0.5, side: T.DoubleSide }, real);
    const cr = new T.InstancedMesh(cg, crm, xs.length); const M = new T.Matrix4(), Q = new T.Quaternion(), Sv = new T.Vector3(), Pv = new T.Vector3();
    ctx.cristae = [];
    xs.forEach((x, k) => { const ri = rAt(x, A - 0.06, RI) * 0.98, up = k % 2 ? 1 : -1, ry = ri * 0.8, y0 = up * (ri - ry + 0.02); Sv.set(0.05, ry, ri * 0.97); Pv.set(x + 0.02 * Math.sin(k * 2.1), y0, 0); M.compose(Pv, Q, Sv); cr.setMatrixAt(k, M); ctx.cristae.push([x, y0 - up * ry, ri]); });
    g.add(cr);
    // миофибрили (саркомер 2,5 µm = 6,25 ед.; Z-линия при x = 0, както при двойките митохондрии до Z-диска)
    const bt = canvasTex(T, 512, 8, (c, w, h) => { const st = [[0, 0.012, 60], [0.012, 0.18, 225], [0.18, 0.44, 110], [0.44, 0.49, 150], [0.49, 0.51, 90], [0.51, 0.56, 150], [0.56, 0.82, 110], [0.82, 0.988, 225], [0.988, 1, 60]];
      st.forEach(([a, b, v]) => { c.fillStyle = `rgb(${v},${v * 0.92 | 0},${v * 0.92 | 0})`; c.fillRect(a * w, 0, (b - a) * w + 1, h); }); }, [16 / 6.25, 1]);
    bt.offset.x = 1 - ((8 / 6.25) % 1);
    const fbm = physMat(T, 0xb03a44, { map: bt, bumpMap: bt, bumpScale: 0.03, roughness: 0.5, clearcoat: real ? 0.45 : 0 }, real);
    [[2.1, -0.35], [-2.1, -0.35], [0.2, -2.55]].forEach(([y, z]) => { const ge = new T.CylinderGeometry(1.12, 1.12, 16, lo ? 32 : 48, 1, true); ge.rotateZ(-Math.PI / 2);
      const uv = ge.attributes.uv, p = ge.attributes.position; for (let i = 0; i < uv.count; i++) uv.setX(i, (p.getX(i) + 8) / 16); uv.needsUpdate = true;
      const m = new T.Mesh(ge, fbm); m.position.set(0, y, z); g.add(m); });
    // соседен цял митохондрий (двойка до Z-диска)
    { const ge = new T.LatheGeometry(prof(1.9, 0.7, 40), lo ? 20 : 32); ge.rotateZ(-Math.PI / 2); const m = new T.Mesh(ge, om); m.position.set(5.6, 0.05, -0.7); g.add(m); }
    // облак от ензими на матрикса (цикъл на Кребс, β-окисление): малки неравни белтъци в пролуките между кристите
    const NE = lo ? 150 : 300, eg = lumpy(T, 1, 0, 0, 0, 3, 1, 0.85, 1, 0.16), en = new T.InstancedMesh(eg, physMat(T, COL.enz, { roughness: 0.6, clearcoat: 0 }, real), NE), RE = RNG(17);
    ctx.enz = []; const eq = new T.Quaternion(), ee = new T.Euler();
    for (let k = 0; k < NE; k++) { let x, y, z, ok = false; for (let tr = 0; tr < 20 && !ok; tr++) { x = (RE() * 2 - 1) * (A - 0.35); const ri = rAt(x, A - 0.08, RI) * 0.9; y = (RE() * 2 - 1) * ri; z = -RE() * Math.sqrt(Math.max(0, ri * ri - y * y)); ok = xs.every(c => Math.abs(c - x) > 0.07); }
      const s = 0.028 + RE() * 0.03; ee.set(RE() * 6, RE() * 6, RE() * 6); eq.setFromEuler(ee); M.compose(Pv.set(x, y, z), eq, Sv.set(s, s, s)); en.setMatrixAt(k, M); ctx.enz.push([x, y, z]); }
    g.add(en);
    ctx.xp = { glc: pool(T, g, molGeo(T, "glc"), pmat(T, COL.glc), 40, 1), fa: pool(T, g, molGeo(T, "fa"), pmat(T, COL.fa), 40, 1),
      nadh: pool(T, g, molGeo(T, "nadh"), pmat(T, COL.nadh, { emissiveIntensity: 0.25 }), 90, 1), co2: pool(T, g, molGeo(T, "co2"), pmat(T, COL.co2), 60, 1) };
    // пътища: гориво от цитозола през двете мембрани в матрикса; NADH от ензимите към най-близката криста; CO₂ навън
    const Rp = RNG(29), inP = [], nP = [], outP = [];
    for (let k = 0; k < 16; k++) { const x = (Rp() * 2 - 1) * (A - 0.9), s = k % 2 ? 1 : -1, ro = rAt(x, A, RO), z = -0.12 - Rp() * 0.25;
      inP.push(mkPath(T, [[x - 0.3, s * (ro + 0.45), 0.25], [x - 0.1, s * (ro + 0.05), z * 0.5], [x, s * (ro - 0.2), z], [x + 0.08, s * 0.25, z - 0.15]], 14));
      const xo = (Rp() * 2 - 1) * (A - 0.9), r2 = rAt(xo, A, RO), z2 = -0.15 - Rp() * 0.2;
      outP.push(mkPath(T, [[xo, -s * 0.2, z2 - 0.1], [xo + 0.05, -s * (r2 - 0.15), z2], [xo + 0.15, -s * (r2 + 0.1), z2 * 0.4], [xo + 0.4, -s * (r2 + 0.55), 0.3]], 14)); }
    for (let k = 0; k < 24; k++) { const e = ctx.enz[(k * 13) % ctx.enz.length]; let best = null, bd = 9; ctx.cristae.forEach(c => { const d = Math.abs(c[0] - e[0]); if (d < bd) { bd = d; best = c; } });
      const tx = best[0] + (e[0] > best[0] ? 0.05 : -0.05), ty = clamp(e[1], Math.min(best[1], 0) - 0.4, Math.max(best[1], 0) + 0.4);
      nP.push(mkPath(T, [[e[0], e[1], e[2]], [(e[0] + tx) / 2, (e[1] + ty) / 2 + 0.05, e[2] * 0.9], [tx, ty, Math.min(-0.05, e[2] * 0.8)]], 10)); }
    ctx.xS = { glc: stream(ctx.xp.glc, inP, 40, { size: 0.07, jit: 0.02 }), fa: stream(ctx.xp.fa, inP, 40, { size: 0.065, jit: 0.02, seed: 31 }),
      nadh: stream(ctx.xp.nadh, nP, 90, { size: 0.06, jit: 0.02, seed: 32 }), co2: stream(ctx.xp.co2, outP, 60, { size: 0.055, jit: 0.02, seed: 33 }) };
    const sc = scaleBar(T, 1.25, "0,5 µm", 0.2); if (sc) { sc.position.set(-1.2, -3.0, 0.6); g.add(sc); }
    const c3 = ctx.cristae[Math.floor(ctx.cristae.length * 0.65)];
    ctx.xA = { om: new T.Vector3(-0.6, RO + 0.05, 0), cr: new T.Vector3(c3[0], c3[1] * 0.4, 0), mx: new T.Vector3(-1.45, -0.15, -0.2), nadh: new T.Vector3(0.75, 0.1, -0.1) };
    ctx.xCr = new T.Vector3(c3[0], -0.2, 0);
  }
  function updMito(ctx, S, dt, t) {
    const tp = S.tempo, k = ctx.low ? 0.6 : 1, fO = clamp(S.vo2 / 375, 0.2, 2.5), cb = clamp(S.carb / 100, 0, 1), fN = clamp(S.o2mol / 24.1, 0.2, 2.5), rq = clamp(S.vco2 / Math.max(1, S.vo2), 0.6, 1.1);
    const nF = 22 * fO * k; runS(ctx.xS.glc, nF * cb, 0.22 * tp, dt, t); runS(ctx.xS.fa, nF * (1 - cb), 0.22 * tp, dt, t);
    runS(ctx.xS.nadh, 60 * fN * k, 0.28 * tp, dt, t); runS(ctx.xS.co2, 30 * fO * rq * k, 0.2 * tp, dt, t);
  }

  // =====================================================================================
  // НИВО 4: КРИСТА (вътрешни единици nm, × 0,1). Профил: плоска долна мембрана (y = 0), ръб (дъга R = 10 nm), горна мембрана (y = 20).
  // Вътре в U е интеркристалното пространство (H⁺), отвън е матриксът. Белтъците: +y на файла = към кристата.
  // =====================================================================================
  const MEM = { XL: -50, XT: 12, R: 10, XB: -26, ZB: -16, ZF: 3 };
  const LA = MEM.XT - MEM.XL, LC = Math.PI * MEM.R, LBn = MEM.XT - MEM.XB, LTOT = LA + LC + LBn;
  function prof(s, o) { // → [x, y, nx, ny, tx, ty]: нормалата сочи към кристата (интеркристалното пространство)
    if (s <= LA) { o[0] = MEM.XL + s; o[1] = 0; o[2] = 0; o[3] = 1; o[4] = 1; o[5] = 0; return o; }
    if (s <= LA + LC) { const a = -Math.PI / 2 + (s - LA) / MEM.R, c = Math.cos(a), sn = Math.sin(a); o[0] = MEM.XT + MEM.R * c; o[1] = MEM.R + MEM.R * sn; o[2] = -c; o[3] = -sn; o[4] = -sn; o[5] = c; return o; }
    const d = s - LA - LC; o[0] = MEM.XT - d; o[1] = 2 * MEM.R; o[2] = 0; o[3] = -1; o[4] = -1; o[5] = 0; return o;
  }
  function buildMem(ctx, T, G) {
    const g = new T.Group(); g.name = "lvMem"; G.scene.add(g); ctx.LV.mem = { g, base: 0.1 }; g.scale.setScalar(0.1); const real = ctx.real, lo = ctx.low;
    const pr = [0, 0, 0, 0, 0, 0];
    // --- двоен слой: коралови глави (InstancedMesh) + непрекъсната сърцевина с опашки по среза ---
    const sp = lo || !real ? 1.05 : 0.9, heads = []; const Rh = RNG(41);
    for (let s = 0.3; s < LTOT; s += sp) for (let z = MEM.ZB; z <= MEM.ZF; z += sp) for (const lf of [1, -1]) { prof(s + (Rh() - 0.5) * 0.25, pr); const zz = z + (Rh() - 0.5) * 0.25, o = 2.05 * lf; heads.push([pr[0] + pr[2] * o, pr[1] + pr[3] * o, zz, s, zz, lf]); }
    const hg = new T.IcosahedronGeometry(0.5, lo ? 0 : 1), hm = physMat(T, 0xffffff, { roughness: 0.45, clearcoat: real && !lo ? 0.35 : 0 }, real);
    const HI = new T.InstancedMesh(hg, hm, heads.length), M = new T.Matrix4(), V = new T.Vector3(), Q = new T.Quaternion(), S1 = new T.Vector3(1, 1, 1), c = new T.Color();
    heads.forEach((h, i) => { M.compose(V.set(h[0], h[1], h[2]), Q, S1); HI.setMatrixAt(i, M); c.copy(lin(T, COL.head[i % 5])); HI.setColorAt(i, c); });
    g.add(HI); ctx.heads = { I: HI, list: heads, M0: HI.instanceMatrix.array.slice() };
    // сърцевина (опашки): лента по профила с дебелина 3,1 nm
    { const NSg = Math.ceil(LTOT / 0.6), pos = [], nor = [], uv = [], idx = []; const addQ = (a, b, cc, d) => idx.push(a, b, cc, a, cc, d);
      const strip = (off, zA, zB, nz) => { const b0 = pos.length / 3; for (let k = 0; k <= NSg; k++) { prof(k / NSg * LTOT, pr); for (const z of [zA, zB]) { pos.push(pr[0] + pr[2] * off, pr[1] + pr[3] * off, z); if (nz) nor.push(0, 0, 1); else nor.push(pr[2] * Math.sign(off), pr[3] * Math.sign(off), 0); uv.push(k / NSg * LTOT / 3, (off + 1.55) / 3.1); } }
        for (let k = 0; k < NSg; k++) { const a = b0 + 2 * k; if (off > 0) addQ(a, a + 2, a + 3, a + 1); else addQ(a, a + 1, a + 3, a + 2); } };
      strip(1.55, MEM.ZB, MEM.ZF, false); strip(-1.55, MEM.ZB, MEM.ZF, false);
      const cg = new T.BufferGeometry(); cg.setAttribute("position", new T.Float32BufferAttribute(pos, 3)); cg.setAttribute("normal", new T.Float32BufferAttribute(nor, 3)); cg.setIndex(idx);
      g.add(new T.Mesh(cg, physMat(T, COL.core, { roughness: 0.8, clearcoat: 0, side: T.DoubleSide }, real)));
      // предният срез: опашки (вълнисти линии от всеки слой към средата)
      const tt = canvasTex(T, 64, 64, (cx, w, h) => { cx.fillStyle = "#6e4652"; cx.fillRect(0, 0, w, h); cx.strokeStyle = "#c48e8c"; cx.lineWidth = 3.2;
        for (let k = 0; k < 4; k++) { const x0 = 8 + k * 16; [[0, 30], [64, 34]].forEach(([y0, y1]) => { cx.beginPath(); cx.moveTo(x0, y0); cx.bezierCurveTo(x0 + 4, (y0 * 2 + y1) / 3, x0 - 4, (y0 + y1 * 2) / 3, x0 + 1, y1); cx.stroke(); cx.beginPath(); cx.moveTo(x0 + 6, y0); cx.bezierCurveTo(x0 + 10, (y0 * 2 + y1) / 3, x0 + 2, (y0 + y1 * 2) / 3, x0 + 7, y1); cx.stroke(); }); } }, [1, 1]);
      const fp = [], fu = [], fi = []; for (let k = 0; k <= NSg; k++) { prof(k / NSg * LTOT, pr); fp.push(pr[0] + pr[2] * 1.6, pr[1] + pr[3] * 1.6, MEM.ZF + 0.3, pr[0] - pr[2] * 1.6, pr[1] - pr[3] * 1.6, MEM.ZF + 0.3); fu.push(k / NSg * LTOT / 3.6, 1, k / NSg * LTOT / 3.6, 0); }
      for (let k = 0; k < NSg; k++) { const a = 2 * k; fi.push(a, a + 1, a + 3, a, a + 3, a + 2); }
      const fg = new T.BufferGeometry(); fg.setAttribute("position", new T.Float32BufferAttribute(fp, 3)); fg.setAttribute("uv", new T.Float32BufferAttribute(fu, 2)); fg.setIndex(fi); fg.computeVertexNormals();
      g.add(new T.Mesh(fg, physMat(T, 0xffffff, { map: tt, roughness: 0.85, clearcoat: 0, side: T.DoubleSide }, real))); }
    // --- белтъци: схематични (Опростен / докато PDB се зарежда), после истински (PDB) ---
    ctx.prot = {}; ctx.protL = [];
    const place = (key, s, z, sch, url, hex, o) => {
      o = o || {}; prof(s, pr); const grp = new T.Group(); grp.position.set(pr[0], pr[1], z); _m[1].makeBasis(V.set(pr[4], pr[5], 0), new T.Vector3(pr[2], pr[3], 0), new T.Vector3(0, 0, 1)); grp.quaternion.setFromRotationMatrix(_m[1]);
      if (o.ry) { const q2 = new T.Quaternion().setFromAxisAngle(new T.Vector3(0, 1, 0), o.ry); grp.quaternion.multiply(q2); }
      const mat = molM(T, real), sm = new T.Mesh(paintGeo(T, sch, hex), mat); grp.add(sm); g.add(grp);
      const P = { key, grp, mesh: sm, mat, s, z, hex }; ctx.prot[key] = P; ctx.protL.push(P);
      if (real && url) ld(ctx, T, url).then(ge => { if (!ge) return; recolor(T, ge, hex); if (o.dy) ge.translate(0, o.dy, 0); const old = sm.geometry; sm.geometry = ge; old.dispose(); cullLipids(ctx); }).catch(e => { if (!ctx.dead) console.warn("energy-3d:", url, e && e.message); });
      return P;
    };
    const Lm = (r, x, y, z, sd, sx, sy, sz) => lumpy(T, r, x, y, z, sd, sx, sy, sz, 0.12);
    const cI = merge(T, [Lm(2.6, -10, 0.6, 0, 1, 1.2, 0.9, 1), Lm(2.6, -5.5, 0.6, 0.4, 2, 1.1, 0.9, 1), Lm(2.6, -1, 0.6, 0, 3, 1, 0.9, 1), Lm(2.4, 3.2, 0.2, 0.2, 4), Lm(2.6, 4, -4.2, -1.5, 5), Lm(2.8, 4.6, -8.6, -2.6, 6), Lm(2.4, 4.4, -12.2, -3.5, 7)]);
    const cII = merge(T, [Lm(2.2, 0, -0.2, 0, 8), Lm(2.6, 0, -3.8, 0.4, 9), Lm(1.8, 1.6, -5.4, -1, 10)]);
    const cIII = merge(T, [-1, 1].flatMap(sx => [Lm(2.4, sx * 2.6, -6.5, 0, 11 + sx), Lm(2.2, sx * 2.2, -2.2, 0.3, 13 + sx), Lm(2.1, sx * 2.1, 1.4, -0.3, 15 + sx), Lm(1.6, sx * 2.5, 4.4, 0.2, 17 + sx)]));
    const cIV = merge(T, [Lm(2.4, 0, -3.6, 0, 19), Lm(2.6, 0.3, 0.2, 0.3, 20), Lm(2.1, -0.4, 4.1, -0.2, 21)]);
    // UCP1 (≈4 nm): 6 трансмембранни спирали около кухина, отворена към кристата (схема; PDB 8G8W)
    const cU = merge(T, [0, 1, 2, 3, 4, 5].map(k => { const a = k / 6 * Math.PI * 2 + 0.3, r = 1.45 + (k % 2) * 0.25; return lumpy(T, 1, Math.cos(a) * r, 0, Math.sin(a) * r, 30 + k, 0.62, 2.35 + (k % 2) * 0.3, 0.62, 0.1); }));
    place("c1", 15, -1.5, cI, "m/mol/mt_c1_x.txt", COL.chain);
    place("c2", 29.5, -1.2, cII, "m/mol/mt_c2_x.txt", 0x5c7cfa);
    place("c3", 39.5, -1.6, cIII, "m/mol/mt_c3_x.txt", 0x4263eb);
    place("c4", 50.5, -1.2, cIV, "m/mol/mt_c4_x.txt", 0x5c7cfa);
    place("ucp", 57.6, 2.3, cU, null, COL.ucp);
    ctx.prot.ucp.mat.emissive = lin(T, COL.ucp); ctx.prot.ucp.mat.emissiveIntensity = 0.1;
    // цитохром c: подвижен в кристата (между III и IV, по повърхността на мембраната)
    { const cg = paintGeo(T, lumpy(T, 1.4, 0, 0, 0, 40, 1, 1, 1, 0.12), 0x748ffc), mt = molM(T, real), m = new T.Mesh(cg, mt); m.position.set(-6, 6.4, -1.4); g.add(m); ctx.cyc = { m, mat: mt };
      if (real) ld(ctx, T, "m/mol/cytc.txt").then(ge => { if (!ge) return; recolor(T, ge, 0x748ffc); ge.computeBoundingBox(); const c0 = ge.boundingBox.getCenter(new T.Vector3()); ge.translate(-c0.x, -c0.y, -c0.z); ge.scale(1.45, 1.45, 1.45); const o = m.geometry; m.geometry = ge; o.dispose(); }).catch(() => {}); }
    // ATP-синтаза: димер на ръба на кристата (F₁ навън, в матрикса), втори димер по-назад по ръба; роторът (c-пръстен + γ) се върти
    ctx.syn = []; const SYN = real && !lo ? [[LA + LC * 0.29, 2.4], [LA + LC * 0.71, 2.4], [LA + LC * 0.29, -12], [LA + LC * 0.71, -12]] : [[LA + LC * 0.29, 2.4], [LA + LC * 0.71, 2.4]];
    // схема на ATP-синтазата (Опростен): α₃β₃ хексамер + δ, периферно стъбло b, субединица a; ротор = γ стъбло + c₈ пръстен
    const cyl = (r, h, x, y, z, rz) => { const ge = new T.CylinderGeometry(r, r, h, 14, 1); if (rz) ge.rotateZ(rz); ge.translate(x, y, z); return ge; };
    const stS = merge(T, [0, 1, 2, 3, 4, 5].map(k => { const a = k / 6 * Math.PI * 2; return lumpy(T, 2.35, Math.cos(a) * 2.35, -12.3 + (k % 2) * 0.5, Math.sin(a) * 2.35, 50 + k, 1, 1.15, 1, 0.06); })
      .concat([lumpy(T, 1.5, 0, -16.4, 0, 57, 1, 0.8, 1, 0.06), cyl(0.55, 12.5, 5.3, -8.2, 0.4, 0.04), lumpy(T, 1.5, 4.4, -1.0, 0.4, 59, 1, 1.6, 1, 0.06), sph(T, 0.8, 4.4, -14.6, 0.4, 12)]));
    const roS = merge(T, [cyl(0.85, 8.5, 0, -6.2, 0), sph(T, 1.2, 0, -10.2, 0, 12)].concat([0, 1, 2, 3, 4, 5, 6, 7].map(k => { const a = k / 8 * Math.PI * 2; return cyl(0.62, 4.8, Math.cos(a) * 2.5, -0.3, Math.sin(a) * 2.5); })));
    SYN.forEach(([s, z], k) => {
      prof(s, pr); const grp = new T.Group(); grp.position.set(pr[0], pr[1], z); _m[1].makeBasis(V.set(pr[4], pr[5], 0), new T.Vector3(pr[2], pr[3], 0), new T.Vector3(0, 0, 1)); grp.quaternion.setFromRotationMatrix(_m[1]); g.add(grp);
      const sm = molM(T, real, { emissive: lin(T, COL.atps), emissiveIntensity: 0 }), st = new T.Mesh(k ? stS : paintGeo(T, stS, COL.atps), sm); grp.add(st);
      const piv = new T.Group(); grp.add(piv); const rm = molM(T, real), ro = new T.Mesh(k ? roS : paintGeo(T, roS, COL.rotor), rm); piv.add(ro);
      const E = { grp, st, piv, ro, sm, rm, s, z, ang: k * 0.9 }; ctx.syn.push(E); ctx.protL.push({ key: "syn" + k, grp, mesh: st, s, z }); ctx.protL.push({ key: "rot" + k, grp, mesh: ro, s, z });
    });
    if (real) Promise.all([ld(ctx, T, "m/mol/mt_atp_stat.txt"), ld(ctx, T, "m/mol/mt_atp_rot.txt")]).then(([gs, gr]) => {
      if (!gs || !gr || ctx.dead) return; recolor(T, gs, COL.atps); recolor(T, gr, COL.rotor);
      // ос на ротора: центърът на c-пръстена (върховете в мембранния слой на файла)
      const p = gr.attributes.position; let cx = 0, cz = 0, n = 0; for (let i = 0; i < p.count; i++) { const y = p.getY(i); if (y > -5.5 && y < -0.5) { cx += p.getX(i); cz += p.getZ(i); n++; } } cx /= Math.max(1, n); cz /= Math.max(1, n);
      gs.translate(-cx, ATP_DY, -cz); gr.translate(-cx, ATP_DY, -cz);
      ctx.syn.forEach(E => { const o1 = E.st.geometry, o2 = E.ro.geometry; E.st.geometry = gs; E.ro.geometry = gr; if (o1 !== stS) o1.dispose(); if (o2 !== roS) o2.dispose(); });
      stS.dispose(); roS.dispose(); cullLipids(ctx);
    }).catch(e => { if (!ctx.dead) console.warn("energy-3d: ATP synthase", e && e.message); });
    cullLipids(ctx);
    // --- частици ---
    const k = lo ? 0.6 : 1;
    ctx.ep = {
      h: pool(T, g, molGeo(T, "h"), pmat(T, COL.h, { emissiveIntensity: 0.2 }), Math.round(260 * k), 1),
      e: pool(T, g, new T.SphereGeometry(0.55, 10, 8), glowMat(T, COL.nadh, 0.9), 40, 30),
      nadh: pool(T, g, molGeo(T, "nadh"), pmat(T, COL.nadh, { emissiveIntensity: 0.25 }), 30, 1),
      o2: pool(T, g, molGeo(T, "o2"), pmat(T, COL.o2), 24, 1),
      atp: pool(T, g, molGeo(T, "atp"), pmat(T, COL.atp, { emissiveIntensity: 0.2 }), 30, 1), adp: pool(T, g, molGeo(T, "adp"), pmat(T, COL.adp, { emissiveIntensity: 0.05, roughness: 0.75 }), 30, 1),
      heat: pool(T, g, new T.SphereGeometry(1, 10, 8), glowMat(T, COL.heat, 0.2), Math.round(70 * k), 5)
    };
    // локални точки → координати на нивото (по позицията и ориентацията на белтъка)
    const W = (P, x, y, z) => new T.Vector3(x, y, z).applyQuaternion(P.grp.quaternion).add(P.grp.position);
    const pI = ctx.prot.c1, pIII = ctx.prot.c3, pIV = ctx.prot.c4, pU = ctx.prot.ucp;
    const pump = (P, xs, n) => xs.map(x => mkPath(T, [W(P, x, -9, 2.5), W(P, x + 0.4, -3, 3.5), W(P, x, 0, 3.6), W(P, x - 0.3, 3.5, 3.5), W(P, x + 0.6, 9.5, 2.8)], n || 12));
    const hI = pump(pI, [-10, -6, -2, 2]), hIII = pump(pIII, [-3, 3, -1, 1]), hIV = pump(pIV, [-1.5, 1.5]);
    const synP = ctx.syn.slice(0, 2).map(E => { const P = { grp: E.grp }; return mkPath(T, [W(P, -1, 8, 3), W(P, 2.2, 3, 3.6), W(P, 3, 0, 3.4), W(P, 2.6, -3.2, 3.6), W(P, 5, -6, 4)], 14); });
    const synR = ctx.syn.slice(0, 2).map(E => { const P = { grp: E.grp }; return mkPath(T, [W(P, -2, 7.5, 2), W(P, -3, 2.5, 3.2), W(P, -2.8, -0.5, 3.4), W(P, -3.5, -3.5, 3), W(P, -6, -6.5, 3)], 14); });
    const ucpP = [mkPath(T, [W(pU, 0.5, 8.5, 1.5), W(pU, 0, 3, 0.6), W(pU, 0, 0, 0.5), W(pU, 0.2, -3.2, 0.6), W(pU, 1.2, -7.5, 1.5)], 14)];
    ctx.eS = {
      hI: stream(ctx.ep.h, hI, 60, { size: 1.0, jit: 0.3, seed: 51 }), hIII: stream(ctx.ep.h, hIII, 60, { size: 1.0, jit: 0.3, seed: 52 }), hIV: stream(ctx.ep.h, hIV, 30, { size: 1.0, jit: 0.3, seed: 53 }),
      hS: stream(ctx.ep.h, synP.concat(synR), 60, { size: 1.0, jit: 0.25, seed: 54 }), hU: stream(ctx.ep.h, ucpP, 40, { size: 1.0, jit: 0.3, seed: 55 }),
      nadh: stream(ctx.ep.nadh, [mkPath(T, [W(pI, 9, -22, 6), W(pI, 7, -17, 2), W(pI, 4.6, -13.5, 0.5)], 10), mkPath(T, [W(pI, -2, -21, 7), W(pI, 2, -16, 3), W(pI, 4.4, -13.8, 0.5)], 10)], 30, { size: 1.5, jit: 0.6, seed: 56 }),
      o2: stream(ctx.ep.o2, [mkPath(T, [W(pIV, 7, -15, 6), W(pIV, 3, -8, 4), W(pIV, 0.5, -4, 2.5)], 10), mkPath(T, [W(pIV, -6, -14, 7), W(pIV, -2, -8, 4), W(pIV, -0.3, -4, 2.5)], 10)], 24, { size: 1.3, jit: 0.6, seed: 57 })
    };
    // ADP + Pᵢ към главата F₁, ATP навън (матрикс)
    ctx.eS.adp = stream(ctx.ep.adp, ctx.syn.slice(0, 2).map(E => { const P = { grp: E.grp }; return mkPath(T, [W(P, 10, -19, 4), W(P, 7, -14, 4.5), W(P, 4.4, -11.5, 4.5)], 10); }), 30, { size: 2.1, jit: 0.6, seed: 58 });
    ctx.eS.atp = stream(ctx.ep.atp, ctx.syn.slice(0, 2).map(E => { const P = { grp: E.grp }; return mkPath(T, [W(P, -4.4, -12, 4.5), W(P, -7, -15.5, 4.5), W(P, -10, -20, 4)], 10); }), 30, { size: 2.1, jit: 0.6, seed: 59 });
    // път на електроните: NADH място (върха на матричното рамо на I) → рамото → Q в мембраната → III → (цитохром c) → IV → O₂
    ctx.e1 = mkPath(T, [W(pI, 4.5, -13, 1.5), W(pI, 4, -8, 1.8), W(pI, 3.6, -3, 1.6), W(pI, 2, 0.2, 1.4), W(pIII, -2.5, 0.2, 1.4), W(pIII, -1, 2.5, 1.6), W(pIII, 0, 5, 1.5)], 40);
    ctx.e3 = mkPath(T, [W(pIV, 0, 5.4, 1.5), W(pIV, 0.3, 2, 1.5), W(pIV, 0, -1, 1.5), W(pIV, 0, -3.5, 2)], 20);
    ctx.cycA = W(pIII, 1.0, 7.4, 0.4); ctx.cycB = W(pIV, -1.0, 7.2, 0.4);
    // облак H⁺ в кристата (градиент) и няколко в матрикса
    const Rq = RNG(61), cl = []; const NHc = Math.round(70 * k);
    for (let i = 0; i < NHc; i++) { let x, y; if (Rq() < 0.78) { x = MEM.XB + 2 + Rq() * (MEM.XT - MEM.XB - 2); y = 4.6 + Rq() * 10.8; } else { const a = (Rq() - 0.5) * Math.PI * 0.9; const r = Rq() * 5.2; x = MEM.XT + Math.cos(a) * r; y = MEM.R + Math.sin(a) * r; }
      if (x < MEM.XB + 2 && y > 4.5) y = 4.6 + Rq() * 3; cl.push(x, y, MEM.ZB + 1 + Rq() * (MEM.ZF - MEM.ZB + 3)); }
    for (let i = 0; i < 10; i++) cl.push(MEM.XL + 8 + Rq() * 50, -8 - Rq() * 10, MEM.ZB + Rq() * 18);
    ctx.hCloud = new Float32Array(cl);
    const sc = scaleBar(T, 10, "10 nm", 1.6); if (sc) { sc.position.set(-44, -21, 6); sc.scale.setScalar(1); g.add(sc); }
    ctx.eA = { c1: W(pI, -4, 7.5, 4), c3: W(pIII, 3.5, 9.5, 2), c4: W(pIV, 2.5, 9.5, 3), h: new T.Vector3(-18, 11, 1), syn: W({ grp: ctx.syn[0].grp }, 6.5, -12, 2), rot: W({ grp: ctx.syn[0].grp }, -4.5, -2.5, 3),
      atp: W({ grp: ctx.syn[0].grp }, -10, -21, 4), adp: W({ grp: ctx.syn[0].grp }, 8.5, -16.5, 4), ucp: W(pU, -3.5, -4.6, 3), heat: W(pU, 4.5, -12, 3), hU: W(pU, -1, 9.5, 2) };
  }
  const ATP_DY = 2.2;
  // липидите на мястото на белтъците се скриват: отпечатък от точките на белтъка в мембранния слой (|y| < 2,6 nm)
  function cullLipids(ctx) {
    const H = ctx.heads; if (!H || ctx.dead) return; const T = ctx.T, arr = H.I.instanceMatrix.array; arr.set(H.M0);
    const cell = 1.0, occ = new Set(), inv = new T.Matrix4(), M = new T.Matrix4(), v = new T.Vector3();
    ctx.LV.mem.g.updateMatrixWorld(true);
    ctx.protL.forEach(P => { const geo = P.mesh.geometry, p = geo.attributes.position; inv.copy(P.grp.matrixWorld).invert(); M.multiplyMatrices(inv, P.mesh.matrixWorld);
      const st = Math.max(1, Math.floor(p.count / 4000)); for (let i = 0; i < p.count; i += st) { v.fromBufferAttribute(p, i).applyMatrix4(M); if (Math.abs(v.y) > 2.7) continue;
        const s = P.s + v.x, z = P.z + v.z; for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) occ.add(Math.floor(s / cell + a * 0.5) * 4096 + Math.floor(z / cell + b * 0.5) + 2048); } });
    const Z = new T.Matrix4().makeScale(0, 0, 0).elements;
    H.list.forEach((h, i) => { if (occ.has(Math.floor(h[3] / cell) * 4096 + Math.floor(h[4] / cell) + 2048)) for (let k = 0; k < 16; k++) arr[16 * i + k] = Z[k]; });
    H.I.instanceMatrix.needsUpdate = true;
  }
  function updMem(ctx, S, dt, t, i, u) {
    const tp = S.tempo, k = ctx.low ? 0.6 : 1, fO = clamp(S.vo2 / 375, 0.2, 2.5), fA = clamp(S.atp_mol / 94.3, 0, 2.5), lk = clamp(S.leak, 0, 0.9), fHt = clamp(S.heat / 56.5, 0, 2), E = ctx.eS;
    // H⁺ помпи: 4 : 4 : 2 на NADH, темпо ∝ vo2
    const q = 9 * fO * k; runS(E.hI, 4 * q / 2, 0.3 * tp, dt, t); runS(E.hIII, 4 * q / 2, 0.3 * tp, dt, t); runS(E.hIV, 2 * q / 2, 0.3 * tp, dt, t);
    runS(E.nadh, 10 * fO * k, 0.2 * tp, dt, t); runS(E.o2, 6 * fO * k, 0.2 * tp, dt, t);
    // ATP-синтаза: H⁺ през c-пръстена ∝ atp_mol; ADP навътре, ATP навън
    runS(E.hS, 22 * fA * k, 0.32 * tp, dt, t); runS(E.adp, 9 * fA * k, 0.2 * tp, dt, t); runS(E.atp, 9 * fA * k, 0.2 * tp, dt, t);
    // изтичане през UCP1 ∝ p.leak (и темпото на веригата)
    runS(E.hU, 40 * lk * fO * k, 0.4 * tp, dt, t);
    // облак H⁺ (градиент), леко трептене
    const hc = ctx.hCloud, P = ctx.ep.h, v = _v[2]; for (let j = 0; j < hc.length; j += 3) { v.set(hc[j] + 0.5 * Math.sin(t * 1.3 + j), hc[j + 1] + 0.5 * Math.cos(t * 1.1 + j * 0.7), hc[j + 2] + 0.4 * Math.sin(t * 0.9 + j * 1.3)); put(P, v, 1.0, null); }
    // електрони: светлинки по пътя I → Q → III, после цитохром c совалка III → IV, после IV → O₂
    const ne = Math.round(clamp(5 * fO, 1, 12)), ea = ctx.eAcc = (ctx.eAcc || 0) + dt * 0.22 * fO * tp;
    for (let j = 0; j < ne; j++) { const u1 = (j / ne + ea) % 1; pathAt(ctx.e1, u1, v); put(ctx.ep.e, v, 0.9 * Math.min(1, u1 / 0.05, (1 - u1) / 0.05), null); }
    for (let j = 0; j < Math.max(1, ne >> 1); j++) { const u3 = (j / Math.max(1, ne >> 1) + ea * 1.6) % 1; pathAt(ctx.e3, u3, v); put(ctx.ep.e, v, 0.9 * Math.min(1, u3 / 0.06, (1 - u3) / 0.06), null); }
    const cy = ctx.cyc, cu = 0.5 - 0.5 * Math.cos(ctx.eAcc * Math.PI * 2 * 0.8), load = Math.sin(ctx.eAcc * Math.PI * 2 * 0.8) > 0;
    cy.m.position.lerpVectors(ctx.cycA, ctx.cycB, cu); cy.m.position.y += 1.2 * Math.sin(cu * Math.PI); cy.m.rotation.set(t * 0.7, t * 0.5, 0);
    cy.mat.emissive.setRGB(0.05, 0.12, 0.45); cy.mat.emissiveIntensity = load ? 0.9 : 0.15;
    // светене на помпите ∝ vo2 (лека пулсация)
    ["c1", "c3", "c4"].forEach((kk, j) => { const m = ctx.prot[kk].mat; m.emissive.setRGB(0.04, 0.08, 0.35); m.emissiveIntensity = 0.25 * Math.min(1.5, fO) * (0.6 + 0.4 * Math.sin(t * 3 * tp + j * 2)); });
    // ротор ∝ atp_mol (≈ 3 ATP на оборот; видимо забавено)
    ctx.syn.forEach((Sy, j) => { Sy.ang += dt * 2.4 * fA * tp; Sy.piv.rotation.y = Sy.ang + j * 0.9; Sy.sm.emissiveIntensity = 0.12 * Math.min(1.5, fA) * (i === 4 ? 1 : 0.5); });
    // UCP1 свети ∝ heat; топлина (частици) ∝ heat × leak
    const U = ctx.prot.ucp; U.mat.emissiveIntensity = 0.12 + 0.75 * clamp(fHt * lk / 0.2 * 0.5, 0, 1.4) * (0.75 + 0.25 * Math.sin(t * 5));
    const HP = ctx.ep.heat, nh = Math.min(HP.max, Math.round(HP.max * clamp(lk * 2.5 * fHt, 0, 1))), o = U.grp.position;
    for (let j = 0; j < nh; j++) { const a = ((j * 0.618) % 1 + t * 0.18 * tp) % 1; v.set(o.x + Math.sin(j * 2.4 + t * 0.8) * (1.5 + 7 * a), o.y - 3.5 - 11 * a, o.z + 2 + Math.cos(j * 1.7) * (1.5 + 4 * a)); put(HP, v, (0.5 + 1.0 * a) * Math.min(1, a * 8) * (1 - a), null); }
    void u;
  }

  // ---------- мащабна линийка (S1K.scale, ако е налична) ----------
  function scaleBar(T, len, label, size) {
    try { if (window.S1K && S1K.scale) { const s = S1K.scale(T, len, label, { size: size || 0.4, th: len * 0.012 }); return s; } } catch (e) { /* без линийка */ }
    return null;
  }

  // ---------- камера по етапи [x, y, z, r, th, phi] ----------
  const FOC = [[0, 0.1, 0, 8.1, -0.5, 1.45], [2.6, -0.3, 0.6, 8.4, 0.85, 1.08], [0.1, 0.05, 0, 6.2, 0.08, 1.42], [-2.0, -0.35, 0.2, 5.6, 0.12, 1.36], [2.35, 0.05, 0.2, 4.8, 0.3, 1.4], [0.75, -0.1, 0.2, 3.7, 0.05, 1.38], [0, 0.1, 0, 8.1, 0.55, 1.45]];
  const PH = [0.8, 0.95, 1.0, 1.0, 0.95, 1.0, 0.8];
  const narrow = () => typeof matchMedia === "function" && matchMedia("(max-width:700px)").matches;

  // ---------- изграждане ----------
  function build(G, T, ctx, H) {
    H.ctx = ctx; ctx.H = H; ctx.T = T; ctx.dead = false; ctx.real = isReal(); ctx.low = LOW(); tmp(T); ctx.LV = {}; ctx.si = -1; ctx.zt = 1; ctx.t = 0;
    ctx.muscU = { value: 0 };
    if (ctx.real && typeof MK !== "undefined" && MK.env) { try { G.scene.environment = MK.env(T, G.ren); } catch (e) { /* без среда */ } }
    G.ren.toneMappingExposure = ctx.real ? 1.0 : 1.1;
    const wrapEl = G.cv.parentElement, msg = document.createElement("div"); msg.style.cssText = "position:absolute;inset:0;display:flex;align-items:center;justify-content:center;color:var(--muted);pointer-events:none;z-index:1"; msg.textContent = TT(TX.load); wrapEl.appendChild(msg); ctx.msg = msg;
    buildBody(ctx, T, G); buildMusc(ctx, T, G); buildMito(ctx, T, G); buildMem(ctx, T, G);
    ctx.labP = []; for (let k = 0; k < 6; k++) ctx.labP.push(["", new T.Vector3()]); ctx.labOut = [];
    ctx.V = { intake: 2600, carb: 40, vo2: 375, vco2: 307, o2mol: 24, atp_mol: 94, heat: 56.5, pw: 126, leak: 0.2, bmi: 22.9, W: 70, dW: 0, bal: 0, tempo: 1, atp_kg: 48 };
    Object.keys(ctx.LV).forEach(k => { ctx.LV[k].g.visible = false; });
    if (window.__ENERGY_DBG) window.__energyDbg = { ctx, T };
  }
  function readState(ctx) {
    let s = null; try { s = ctx.H.get ? ctx.H.get() : null; } catch (e) { s = null; } if (!s || !isFinite(s.tee)) s = MOCK();
    const V = ctx.V, p = s.p || P0, f = (x, d) => (isFinite(x) ? +x : d);
    V.intake = f(p.intake, 2600); V.carb = f(p.carb, 40); V.leak = f(p.leak, 0.2); V.vo2 = f(s.vo2, 375); V.vco2 = f(s.vco2, 307); V.o2mol = f(s.o2mol, 24); V.atp_mol = f(s.atp_mol, 94);
    V.heat = f(s.heat, 56.5); V.pw = f(s.pw, 126); V.bmi = f(s.bmi, 22.9); V.W = f(s.W, 70); V.dW = f(s.dW, 0); V.bal = f(s.bal, 0); V.atp_kg = f(s.atp_kg, 48);
    V.tempo = Math.sqrt(clamp(f(p.thy, 1), 0.4, 2.5)); return V;
  }
  function setLevel(ctx, i) {
    const lv = LVL[i], prev = ctx.si >= 0 ? LVL[ctx.si] : null;
    Object.keys(ctx.LV).forEach(k => { ctx.LV[k].g.visible = k === lv; });
    if (prev && prev !== lv) { const deeper = DEPTH[lv] > DEPTH[prev]; ctx.z0 = deeper ? 0.3 : 2.4; ctx.zt = 0; } else if (!prev) { ctx.zt = 1; }
    ctx.zF = ctx.zF || new ctx.T.Vector3(); const f = FOC[i]; ctx.zF.set(f[0], f[1], f[2]);
    // легенда за етапа
    const el = ctx.G.cv.closest(".stage-card"), lg = el && el.querySelector(".legend");
    if (lg) lg.innerHTML = legRows(i).map(([c, l, sh]) => `<span><i class="${sh || "dot"}" style="background:${c}"></i>${TT(l)}</span>`).join("");
  }
  function label(ctx, txt, grp, local) { if (ctx.nl >= 5 || !local) return; const L0 = ctx.labP[ctx.nl++]; L0[0] = txt; L0[1].copy(local); grp.localToWorld(L0[1]); ctx.labOut.push(L0); }
  function update(ctx, i, u, dt) {
    if (!ctx.LV) return; const S = readState(ctx), t = (ctx.t += dt);
    if (i !== ctx.si) { setLevel(ctx, i); ctx.si = i; }
    const lv = ctx.LV[LVL[i]];
    // плавен зуум между нивата (заедно с наслагването на предишния кадър в stageViewer)
    if (ctx.zt < 1) { ctx.zt = Math.min(1, ctx.zt + dt / 1.25); const e = 1 - Math.pow(1 - ctx.zt, 3), kz = ctx.z0 + (1 - ctx.z0) * e; lv.g.scale.setScalar(lv.base * kz); lv.g.position.copy(ctx.zF).multiplyScalar(1 - kz); }
    else { lv.g.scale.setScalar(lv.base); lv.g.position.set(0, 0, 0); }
    const L0 = LVL[i];
    if (L0 === "body") { const P = ctx.bp; updBody(ctx, S, dt, t, i); endP(P.glc); endP(P.fa); endP(P.o2); endP(P.co2); endP(P.heat); }
    else if (L0 === "musc") { updMusc(ctx, S, dt, t); const P = ctx.mp; endP(P.rbc); endP(P.glc); endP(P.fa); endP(P.o2); endP(P.co2); }
    else if (L0 === "mito") { updMito(ctx, S, dt, t); const P = ctx.xp; endP(P.glc); endP(P.fa); endP(P.nadh); endP(P.co2); }
    else { updMem(ctx, S, dt, t, i, u); const P = ctx.ep; Object.keys(P).forEach(k => endP(P[k])); }
    // етикети (≤5; само когато зуумът е завършил)
    ctx.labOut.length = 0; ctx.nl = 0; if (ctx.zt < 0.92) return; lv.g.updateMatrixWorld(true);
    if (i === 0 && ctx.bA) { const g = ctx.bR, A = ctx.bA; label(ctx, TT(LB.intake), g, A.food); label(ctx, "O₂", g, A.o2); label(ctx, "CO₂", g, A.co2); label(ctx, TT(LB.heat), g, A.heat); }
    else if (i === 6 && ctx.bA) { const g = ctx.bR, A = ctx.bA; label(ctx, TT(LB.bal) + " " + sgn(S.bal, 0) + " " + TT(LB.day), g, A.bal); label(ctx, TT(LB.w) + " " + fx(S.W, 1) + " kg (" + sgn(S.dW, 2) + " " + TT(LB.wk) + ")", g, A.arrow); label(ctx, TT(LB.bmi) + " " + fx(S.bmi, 1), g, A.bmi); }
    else if (i === 1) { const g = lv.g, A = ctx.mA; label(ctx, TT(LB.cap), g, A.cap); label(ctx, TT(LB.fib), g, A.fib); if (S.carb > 2) label(ctx, TT(LB.glc), g, A.glc); if (S.carb < 98) label(ctx, TT(LB.fa), g, A.fa); }
    else if (i === 2) { const g = lv.g, A = ctx.xA; label(ctx, TT(LB.om), g, A.om); label(ctx, TT(LB.cr), g, A.cr); label(ctx, TT(LB.mx), g, A.mx); label(ctx, "NADH", g, A.nadh); }
    else if (i === 3) { const g = lv.g, A = ctx.eA; label(ctx, TT(LB.c1), g, A.c1); label(ctx, TT(LB.c3), g, A.c3); _v[0].copy(ctx.cyc.m.position); _v[0].y += 2.4; label(ctx, TT(LB.cyc), g, _v[0]); label(ctx, TT(LB.c4), g, A.c4); label(ctx, "H⁺", g, A.h); }
    else if (i === 4) { const g = lv.g, A = ctx.eA; label(ctx, TT(LB.atps), g, A.syn); label(ctx, TT(LB.rot), g, A.rot); label(ctx, "ATP", g, A.atp); label(ctx, "ADP", g, A.adp); }
    else if (i === 5) { const g = lv.g, A = ctx.eA; label(ctx, "UCP1", g, A.ucp); label(ctx, "H⁺", g, A.hU); label(ctx, TT(LB.heat), g, A.heat); label(ctx, TT(LB.atps), g, A.syn); }
  }
  function stats(ctx, i) {
    const V = ctx.V; if (!V) return [];
    if (i === 0 || i === 6) return [[TT(L("Прием", "Intake")), fx(V.intake, 0) + " kcal"], [TT(L("Баланс", "Balance")), sgn(V.bal, 0) + " kcal"], [TT(L("Топлина", "Heat")), fx(V.pw, 0) + " W"], [TT(LB.w), fx(V.W, 1) + " kg"]];
    if (i === 1 || i === 2) return [["V̇O₂", fx(V.vo2, 0) + " mL/min"], ["RQ", fx(V.vco2 / Math.max(1, V.vo2), 2)], [TT(L("Въглехидрати", "Carbohydrate")), fx(V.carb, 0) + " %"]];
    return [["ATP", fx(V.atp_mol, 0) + " mol/" + TT(L("ден", "day"))], ["ATP", fx(V.atp_kg, 0) + " kg/" + TT(L("ден", "day"))], [TT(L("Изтичане H⁺", "H⁺ leak")), fx(V.leak * 100, 0) + " %"], [TT(L("Топлина", "Heat")), fx(V.heat, 0) + " %"]];
  }
  function mkCfg(H, id, h) {
    const nw = narrow();
    return {
      id, title: TX.title, intro: isReal() ? TX.intro : TX.introS, h: h || 460, dur: 7,
      cam: { r: FOC[0][3], th: FOC[0][4], phi: FOC[0][5], target: [FOC[0][0], FOC[0][1], FOC[0][2]], min: 1.5, max: 40, fov: 38 },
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
      G.scene.traverse(o => { if (o.geometry && !seen.has(o.geometry)) { seen.add(o.geometry); o.geometry.dispose(); } if (o.material) (Array.isArray(o.material) ? o.material : [o.material]).forEach(m => { if (seen.has(m)) return; seen.add(m); ["map", "bumpMap", "normalMap", "roughnessMap"].forEach(k => { if (m[k] && !seen.has(m[k])) { seen.add(m[k]); m[k].dispose(); } }); m.dispose(); }); });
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
