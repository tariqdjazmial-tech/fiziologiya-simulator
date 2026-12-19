/* ===== baro: 3D — барорефлекс и регулация на артериалното налягане. САМО рендерира getState(); не смята физиология. =====
   Един 3D прозорец, плавен зуум „тяло → шия → окончание → продълговат мозък → сърце → съдове → тяло“; всяко ниво в свой мащаб:
     MakeHuman CC0 (patient_supine) с артикулирани крайници, легло и сърце от ЕКГ.
     → шия (1 ед. = 1 cm × 0,55): „Thyroid in the neck“ (sophiewolfson, CC BY 4.0) — m/nk_art (общи каротиди), nk_vein, nk_thy, nk_tra, nk_lar.
       Моделът няма бифуркация (над ≈y 2 cm a. thyroidea sup. се влива в ствола) → стволът е срязан при y 1,7 cm и продължен процедурно:
       бифуркация на ниво C4, каротиден синус = разширение в началото на a. carotis interna (≈1,4 × ствола, по-изпъкнал постеролатерално),
       a. carotis externa с a. thyroidea sup.; окончания, нерв на Hering, n. IX, n. X и аортна дъга — процедурно.
     → окончание (1 ед. = 1 nm × 0,12): Piezo (m/mol/piezo_a/b/c — тример с извити лопати, оста = y, извънклетъчно горе) в куполообразен
       двуслой, който следва лопатите; Nav (m/mol/cm_nav_x). Отварянето сплесква купола.
     → продълговат мозък (1 ед. = 1 cm × 1,6): процедурен ствол (гръбначен мозък, медула с олива и пирамиди, мост) + NTS, CVLM, RVLM, n. ambiguus.
     → сърце (hglb3, ≈12 cm): SA възел, вагус и симпатикус. → артериола ≈50 µm и венула в разрез (стена със слоеве), варикозитети.
   SEC3D.baro.mount(wrap, getState) → stop. */
(function () {
  "use strict";
  const ID = "baro";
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

  // ---------- цветове (3D_API.md; без зелено, жълто, златисто, кремаво, бяло) ----------
  const COL = {
    art: 0xb3262e, artW: 0xa8323a, vein: 0x7a1f2b, imp: 0x9c36b5, end: 0xe64980, vessel: 0xc0705a, table: 0x868e96, pad: 0x2f3338,
    na: 0xf76707, ca: 0x74c0fc, mem: 0xff8a65, memT: 0xd9826a, nts: 0x9c36b5, cvlm: 0xc2566b, rvlm: 0xe8590c, amb: 0x4c6ef5,
    stem: 0xa58891, pz: 0x9a92a6, vag: 0x4c6ef5, sym: 0xe8590c, sa: 0xff8787, myo: 0xe03131, thy: 0x7a2730, cart: 0x6f5a62, jug: 0x5a1c3a, thy0: 0, floor: 0x2a2d31
  };
  const hx = c => "#" + c.toString(16).padStart(6, "0");

  // ---------- текстове ----------
  const TX = {
    title: L("Барорефлекс при ставане от леглото", "Baroreflex when getting out of bed"),
    intro: L("Стани от леглото и сравни налягането в каротидния синус с MAP при сърцето. Виолетовите черти показват импулсите в забавен мащаб. Фигурата е от MakeHuman (CC0).",
      "Get out of bed and compare carotid sinus pressure with MAP at heart level. Violet ticks show slowed nerve impulses. Figure from MakeHuman (CC0)."),
    load: L("Зареждане на модела…", "Loading the model…")
  };
  const SD = [
    ["Ставане от леглото","Getting out of bed","Ставане","Getting up","1","Натисни „Стани от леглото“. Човекът сяда и се изправя. Във <b>вените на краката</b> се събира кръв. Синусът се оказва над сърцето, налягането в него пада и барорецепторите изпращат по-малко импулси. Проследи как се променят пулсът и MAP.","Press “Get out of bed”. The person sits up and stands. Blood pools in the <b>leg veins</b>. As the carotid sinus rises above the heart, its pressure falls and baroreceptors fire less often. Watch how heart rate and MAP change."],
    ["Каротиден синус и аортна дъга","Carotid sinus and aortic arch","Синус","Sinus","IX · X","Барорецепторите са разклонени окончания в стената на <b>каротидния синус</b> и <b>аортната дъга</b>. По-ниското налягане разтяга стената по-слабо и импулсите намаляват (≈50 → 25 imp/s). От синуса те тръгват по <b>нерва на Hering</b> към n. IX, от дъгата — по n. X.","Baroreceptors are branched endings in the wall of the <b>carotid sinus</b> and <b>aortic arch</b>. Lower pressure stretches the wall less and firing falls (≈50 → 25 imp/s). Sinus impulses travel in <b>Hering's nerve</b> to CN IX, arch impulses in CN X."],
    ["Piezo: разтягане → импулси","Piezo: stretch → impulses","Piezo","Piezo","Piezo1/2","Разтягането на мембраната на окончанието отваря механочувствителните катионни канали <b>Piezo1/Piezo2</b>. Влизат Na⁺ и Ca²⁺, рецепторният потенциал деполяризира първия възел и той генерира акционни потенциали. Честотата следва налягането и още повече — скоростта му (dP/dt).","Stretch of the ending's membrane opens the mechanosensitive cation channels <b>Piezo1/Piezo2</b>. Na⁺ and Ca²⁺ enter; the receptor potential depolarises the first node, which fires action potentials. Firing follows pressure and, even more, its rate of change (dP/dt)."],
    ["Продълговат мозък: NTS, CVLM, RVLM","Medulla: NTS, CVLM, RVLM","Мозъчен ствол","Brainstem","NTS","Аферентите отделят глутамат в <b>NTS</b>. NTS възбужда <b>CVLM</b>, чиито GABA неврони потискат <b>RVLM</b> — вазомоторния център на симпатиковия тонус — и възбужда <b>n. ambiguus</b> (вагус). При изправяне входът спада: RVLM се освобождава, вагусът отслабва.","Afferents release glutamate in the <b>NTS</b>. The NTS excites the <b>CVLM</b>, whose GABA neurons inhibit the <b>RVLM</b> (the sympathetic vasomotor centre), and the <b>nucleus ambiguus</b> (vagus). On standing the input falls: the RVLM is released, the vagus weakens."],
    ["Сърцето: честота и сила","The heart: rate and force","Сърце","Heart","M₂ · β₁","Вагусът (ACh → M₂) забавя <b>SA възела</b> за под 1 s; при изправяне той отслабва. Симпатикусът (NE → β₁) ускорява за ≈5 s и усилва съкращението. Пулсът расте от 70 на ≈90/min и отчасти компенсира по-малкия ударен обем: дебитът пада само с ≈10 %.","The vagus (ACh → M₂) slows the <b>SA node</b> within 1 s; on standing it weakens. The sympathetic system (NE → β₁) speeds it within ≈5 s and strengthens contraction. HR rises from 70 to ≈90/min and partly offsets the smaller stroke volume: cardiac output falls only ≈10%."],
    ["Артериоли и вени се свиват","Arterioles and veins constrict","Съдове","Vessels","α₁","Норадреналинът на <b>α₁</b> рецепторите свива <b>артериолите</b>: периферното съпротивление расте с ≈13 %. Свиват се и <b>вените</b>: част от ненапрегнатия обем се връща в кръвообращението и поддържа преднатоварването. При масаж на синуса е обратното — вазодилатация.","Noradrenaline on <b>α₁</b> receptors constricts the <b>arterioles</b>: peripheral resistance rises ≈13%. The <b>veins</b> constrict too: part of the unstressed volume returns to the circulation and supports preload. Carotid sinus massage does the opposite — vasodilation."],
    ["Как рефлексът поддържа MAP","How the reflex maintains MAP","Резултат","Result","MAP","След изправяне пулсът се ускорява и периферното съпротивление расте. MAP се връща близо до 93 mmHg, а налягането в синуса остава по-ниско. Легни, изключи рефлекса (G = 0 %) и стани отново. До колко спада MAP?","After standing, heart rate and peripheral resistance rise. MAP returns to around 93 mmHg while sinus pressure stays lower. Lie down, turn off the reflex (G = 0%) and stand up again. How far does MAP fall?"]
  ];
  const STG = SD.map((a, i) => { const n = i + 1; L(a[0], a[1]); L(a[2], a[3]); L(a[5], a[6]); EN["#. " + a[0]] = "#. " + a[1]; EN[n + ". " + a[0]] = n + ". " + a[1]; EN[n + ". " + a[2]] = n + ". " + a[3]; EN["<span>" + n + "</span>" + a[2]] = "<span>" + n + "</span>" + a[3]; return { t: a[0], short: a[2], badge: a[4], d: a[5] }; });
  STG[0].dm=2.5; // време за натрупване на кръв във вените
  const LVL = ["body", "neck", "end", "med", "heart", "ves", "body"];
  const DEPTH = { body: 0, neck: 1, heart: 1, med: 2, ves: 2, end: 3 };

  // ---------- легенда по етап (3–7 реда; само цветовете, които са в кадъра) ----------
  const LR = {
    art: [hx(COL.art), L("артериална кръв", "arterial blood")], vein: [hx(COL.vein), L("венозна кръв", "venous blood")],
    imp: [hx(COL.imp), L("барорецепторни импулси", "baroreceptor impulses")], heart: [hx(COL.vessel), L("сърце, съдове", "heart, vessels"), "box"],
    pool: ["#a5c8ff", L("задържана кръв", "pooled blood")],
    car: [hx(COL.vessel), L("a. carotis, синус", "carotid artery, sinus"), "box"], end: [hx(COL.end), L("барорецепторни окончания", "baroreceptor endings")],
    imp2: [hx(COL.imp), L("импулси (IX, X)", "impulses (CN IX, X)")], blood: [hx(COL.art), L("кръв", "blood")],
    thy: [hx(COL.thy), L("щитовидна жлеза", "thyroid gland"), "box"], cart: [hx(COL.cart), L("ларинкс, трахея", "larynx, trachea"), "box"], jug: [hx(COL.jug), "v. jugularis int."],
    mem: [hx(COL.mem), L("мембрана (липиди)", "membrane (lipids)"), "box"], pz: [hx(COL.pz), "Piezo / Nav", "box"], na: [hx(COL.na), "Na⁺"], ca: [hx(COL.ca), "Ca²⁺"],
    ap: [hx(COL.imp), L("акционен потенциал", "action potential")],
    nts: [hx(COL.nts), L("NTS, аференти", "NTS, afferents")], cvlm: [hx(COL.cvlm), "CVLM (GABA)"], rvlm: [hx(COL.rvlm), L("RVLM → симпатикус", "RVLM → sympathetic")],
    amb: [hx(COL.amb), L("n. ambiguus → вагус", "nucleus ambiguus → vagus")], stem: [hx(COL.stem), L("мозъчен ствол", "brainstem"), "box"],
    vag: [hx(COL.vag), L("вагус (ACh → M₂)", "vagus (ACh → M₂)")], sym: [hx(COL.sym), L("симпатикус (NE → β₁)", "sympathetic (NE → β₁)")],
    sa: [hx(COL.sa), L("SA възел", "SA node")], myo: [hx(COL.myo), L("миокард", "myocardium"), "box"],
    var: [hx(COL.sym), L("варикозитети (NE)", "varicosities (NE)")], smc: [hx(COL.vessel), L("гладък мускул (α₁)", "smooth muscle (α₁)"), "box"]
  };
  Object.keys(LR).forEach(k => { const [c, l, sh] = LR[k], i = `<i class="${sh || "dot"}" style="background:${c}"></i>`; if (EN[l]) EN[i + l] = i + EN[l]; });
  const LEGS = [["art", "vein", "imp", "heart", "pool"], ["car", "end", "imp2", "blood", "thy", "cart", "jug"], ["mem", "pz", "na", "ca", "ap"],
    ["nts", "cvlm", "rvlm", "amb", "stem"], ["vag", "sym", "sa", "myo"], ["var", "smc", "art", "vein"], ["art", "vein", "imp", "heart", "pool"]];
  const legRows = i => LEGS[i].map(k => LR[k]);
  const LB = {
    legv: L("вени на краката", "leg veins"), heart: L("сърце", "heart"), sinus: L("каротиден синус", "carotid sinus"),
    hering: L("нерв на Hering", "Hering's nerve"), n9: L("n. IX", "CN IX"), n10: L("n. X", "CN X"), arch: L("аортна дъга", "aortic arch"),
    mem: L("мембрана", "membrane"), ap: L("акционен потенциал", "action potential"), amb: L("n. ambiguus", "nucleus ambiguus"),
    sa: L("SA възел", "SA node"), vag: L("вагус", "vagus"), sym: L("симпатикус", "sympathetic"), vent: L("камери", "ventricles"),
    arl: L("артериола", "arteriole"), vn: L("вена", "vein"), aorta: L("аорта", "aorta")
  };
  const SL = {
    map: "MAP", hr: L("Пулс", "Heart rate"), pm: L("/min", "/min"), sv: L("УО", "SV"), tilt: L("Наклон", "Tilt"),
    pool: L("В краката", "In the legs"), pcs: L("P в синуса", "Sinus P"), imp: L("имп/s", "imp/s"), fcs: L("Синус", "Sinus"), fao: L("Дъга", "Arch"),
    pz: L("Отворени Piezo", "Open Piezo"), dp: "dP/dt", co: L("Дебит", "Output"), tpr: L("ОПС", "TPR"), sym: L("Симпатикус", "Sympathetic"),
    vag: L("Вагус", "Vagus"), pmsf: "Pmsf", lmin: L("L/min", "L/min"), tu: L("mmHg·min/L", "mmHg·min/L"), mmhs: L("mmHg/s", "mmHg/s")
  };

  // Самостоятелен преглед без симулатор — начално състояние на същия модел.
  function MOCK() {
    const M=window.__M[ID], p=M.params0(), s=M.init(p);
    return Object.assign(s,M.derived(s,p),{p,t:0});
  }

  // ---------- общи помощници (без заделяне на памет в кадъра) ----------
  let T_ = null; const _v = [], _q = [], _m = [];
  function tmp(T) { if (T_ === T) return; T_ = T; for (let k = 0; k < 6; k++) { _v[k] = new T.Vector3(); _q[k] = new T.Quaternion(); _m[k] = new T.Matrix4(); } _v.e = new T.Euler(); _v.s = new T.Vector3(); }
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
    list = list.filter(Boolean); let n = 0; const extra = list.length && list.every(g => g.attributes.al) ? "al" : null;
    const gs = list.map(g => { const q = g.index ? g.toNonIndexed() : g; if (!q.attributes.normal) q.computeVertexNormals(); n += q.attributes.position.count; return q; });
    const P = new Float32Array(n * 3), N = new Float32Array(n * 3), A = extra ? new Float32Array(n) : null; let o = 0;
    gs.forEach((q, i) => { P.set(q.attributes.position.array, o * 3); N.set(q.attributes.normal.array, o * 3); if (A) A.set(q.attributes.al.array, o); o += q.attributes.position.count; if (q !== list[i]) q.dispose(); list[i].dispose(); });
    const g = new T.BufferGeometry(); g.setAttribute("position", new T.BufferAttribute(P, 3)); g.setAttribute("normal", new T.BufferAttribute(N, 3)); if (A) g.setAttribute("al", new T.BufferAttribute(A, 1)); return g;
  }
  const sph = (T, r, x, y, z, s) => { const g = new T.SphereGeometry(r, s || 10, Math.max(6, ((s || 10) * 0.7) | 0)); g.translate(x || 0, y || 0, z || 0); return g; };
  function lumpy(T, r, x, y, z, seed, sx, sy, sz, amp, seg) {
    const lo = LOW(), sg = seg || (lo ? 16 : 22), g = new T.SphereGeometry(1, sg, Math.max(8, (sg * 0.72) | 0)), p = g.attributes.position, f = 2.3, ph = seed * 1.7, a = amp == null ? 0.1 : amp;
    for (let i = 0; i < p.count; i++) { const X = p.getX(i), Y = p.getY(i), Z = p.getZ(i), d = 1 + a * (Math.sin(X * f + ph) * Math.cos(Y * f * 1.3 - Z * f) + 0.6 * Math.sin(Y * f * 2.3 + Z * f * 1.9 + ph) + 0.4 * Math.cos(X * f * 3.1 - Y * f * 2.7 + Z * f * 3.7 + ph));
      p.setXYZ(i, X * d * r * (sx || 1) + x, Y * d * r * (sy || 1) + y, Z * d * r * (sz || 1) + z); }
    g.computeVertexNormals(); return g;
  }
  // тръба с атрибут al (дължина по оста) — за импулсите по нервите
  function tubeG(T, pts, r, seg, rs) {
    const cur = new T.CatmullRomCurve3(pts.map(p => VV(T, p)), false, "centripetal"), g = new T.TubeGeometry(cur, seg || 32, r, rs || 8, false), uv = g.attributes.uv, n = uv.count, al = new Float32Array(n), Lc = cur.getLength();
    for (let i = 0; i < n; i++) al[i] = uv.getX(i) * Lc;
    g.setAttribute("al", new T.BufferAttribute(al, 1)); return g;
  }
  // тръба с променлив радиус rF(u, посока, дължина) и тегло w (податливост на стената)
  function vtube(T, pts, n, rs, rF, wF) {
    const cur = new T.CatmullRomCurve3(pts.map(p => VV(T, p)), false, "centripetal"), Fr = cur.computeFrenetFrames(n, false), Lc = cur.getLength();
    const P = [], W = [], A = [], I = [], p = new T.Vector3(), d = new T.Vector3();
    for (let i = 0; i <= n; i++) { const u = i / n; cur.getPointAt(u, p); const Nn = Fr.normals[i], Bn = Fr.binormals[i];
      for (let j = 0; j <= rs; j++) { const a = j / rs * Math.PI * 2; d.set(0, 0, 0).addScaledVector(Nn, Math.cos(a)).addScaledVector(Bn, Math.sin(a)); const r = rF(u, d, u * Lc);
        P.push(p.x + d.x * r, p.y + d.y * r, p.z + d.z * r); W.push(wF ? wF(u, d, u * Lc) : 0); A.push(u * Lc); } }
    for (let i = 0; i < n; i++) for (let j = 0; j < rs; j++) { const a = i * (rs + 1) + j, b = a + rs + 1; I.push(a, a + 1, b, b, a + 1, b + 1); }
    const g = new T.BufferGeometry(); g.setAttribute("position", new T.Float32BufferAttribute(P, 3)); g.setAttribute("w", new T.Float32BufferAttribute(W, 1)); g.setAttribute("al", new T.Float32BufferAttribute(A, 1)); g.setIndex(I); g.computeVertexNormals();
    return { g, cur, Fr, L: Lc, n, rF };
  }
  function pmat(T, hex, o) { return new T.MeshStandardMaterial(Object.assign({ color: lin(T, hex), roughness: 0.55, metalness: 0, emissive: lin(T, hex), emissiveIntensity: 0.12, envMapIntensity: 0.6 }, o || {})); }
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
    S.acc += dt * speed; const n = Math.min(S.n, Math.round(cnt)), v = _v[1], q = _q[1], e = _v.e, NP = S.paths.length;
    for (let i = 0; i < n; i++) {
      const u = (S.ph[i] + S.acc * S.sp[i]) % 1, pa = S.paths[i % NP]; pathAt(pa, u, v);
      if (S.jit) { const w = Math.sin(u * Math.PI); v.x += S.jit * S.j[3 * i] * w; v.y += S.jit * S.j[3 * i + 1] * w; v.z += S.jit * S.j[3 * i + 2] * w; }
      const f = S.fade > 0 ? Math.min(1, u / S.fade, (1 - u) / S.fade) : 1;
      e.set(S.j[3 * i] * 3 + t * S.spin * S.j[3 * i + 1], S.j[3 * i + 1] * 3 + t * S.spin * 0.7, S.j[3 * i + 2] * 3); q.setFromEuler(e);
      put(S.P, v, S.size * f, q);
    }
  }
  function physMat(T, hex, o, real) {
    o = o || {};
    if (!real) { const m = new T.MeshStandardMaterial(Object.assign({ color: lin(T, hex), roughness: 0.7, metalness: 0 }, stdOnly(o))); return m; }
    return new T.MeshPhysicalMaterial(Object.assign({ color: lin(T, hex), roughness: 0.55, metalness: 0, clearcoat: LOW() ? 0.3 : 0.55, clearcoatRoughness: 0.3, envMapIntensity: 0.8 }, o));
  }
  function stdOnly(o) { const r = Object.assign({}, o); ["clearcoat", "clearcoatRoughness", "sheen", "transmission"].forEach(k => delete r[k]); return r; }
  function recolor(T, g, hex, k) {
    const c = g.attributes.color, b = lin(T, hex); if (!c) return g;
    for (let i = 0; i < c.count; i++) { const l = Math.pow(0.2126 * c.getX(i) + 0.7152 * c.getY(i) + 0.0722 * c.getZ(i), 1 / 2.2), f = (0.84 + 0.26 * l) * (k || 1); c.setXYZ(i, b.r * f, b.g * f, b.b * f); }
    c.needsUpdate = true; return g;
  }
  function paintGeo(T, g, hex) {
    const p = g.attributes.position, n = p.count, c = new Float32Array(n * 3), b = lin(T, hex);
    for (let i = 0; i < n; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i), f = 0.82 + 0.16 * Math.sin(x * 1.3 + y * 0.9) * Math.cos(z * 1.1 - y * 0.7); c[3 * i] = b.r * f; c[3 * i + 1] = b.g * f; c[3 * i + 2] = b.b * f; }
    g.setAttribute("color", new T.BufferAttribute(c, 3)); return g;
  }
  function molM(T, real, o) {
    o = o || {};
    if (!real) return new T.MeshStandardMaterial(Object.assign({ color: 0xffffff, roughness: 0.6, metalness: 0, vertexColors: true, emissive: new T.Color(0), emissiveIntensity: 1 }, stdOnly(o)));
    return new T.MeshPhysicalMaterial(Object.assign({ color: 0xffffff, vertexColors: true, roughness: 0.5, metalness: 0, clearcoat: 0.35, clearcoatRoughness: 0.4, envMapIntensity: 0.7, emissive: new T.Color(0), emissiveIntensity: 1 }, o));
  }
  const ld = (ctx, T, url) => (typeof MK !== "undefined" && MK.loadMesh ? MK.loadMesh(T, url).then(g => (ctx.dead ? null : g.clone())) : Promise.reject(new Error("MK")));
  function scaleBar(T, len, label, size) {
    try { if (window.S1K && S1K.scale) return S1K.scale(T, len, label, { size: size || 0.4, th: len * 0.012 }); } catch (e) { /* без линийка */ }
    return null;
  }
  // тъкан: шум по позиция, пръстени (трахея), податлива стена (атрибут w), избледняване по y, Френел (полупрозрачна обвивка)
  function tissueMat(T, hex, real, o, c) {
    c = c || {}; const m = physMat(T, hex, o, real), U = c.U || {};
    const fade = c.fade, fres = c.fres;
    const key = "tm" + JSON.stringify([c.disp ? 1 : 0, c.mot, c.ms, c.ring || 0, fade || 0, fres || 0, c.glowU ? 1 : 0, c.front ? 1 : 0, c.wa || 0]); m.customProgramCacheKey = () => key;   // различни константи в GLSL → отделни програми
    if (fade || fres) { m.transparent = true; if (fres) { m.depthWrite = false; m.side = c.front ? T.FrontSide : T.DoubleSide; } }
    m.onBeforeCompile = sh => {
      Object.assign(sh.uniforms, U);
      let vh = "varying vec3 vOP;", vb = "vOP=position;";
      if (c.disp) { vh += "attribute float w;uniform float uDil,uPul;" + (c.wa ? "varying float vW;" : ""); vb = "transformed+=normal*w*(uDil+uPul);" + (c.wa ? "vW=w;" : "") + vb; }
      sh.vertexShader = sh.vertexShader.replace("#include <common>", "#include <common>\n" + vh).replace("#include <begin_vertex>", "#include <begin_vertex>\n" + vb);
      let fh = "varying vec3 vOP;" + (c.glowU ? "uniform float uGl;uniform vec3 uGc;" : "") + (c.wa && c.disp ? "varying float vW;" : ""), fc = "";
      const k = (c.ms || 1).toFixed(3), mo = (c.mot == null ? 0.1 : c.mot).toFixed(3);
      fc += `{vec3 q=vOP*${k};float nz=0.55*sin(dot(q,vec3(1.9,1.1,-0.7))+0.8*sin(dot(q,vec3(-0.6,2.3,1.4))))+0.3*sin(dot(q,vec3(1.3,-0.9,2.6))*1.7+0.7)+0.2*sin(dot(q,vec3(-2.1,0.4,1.7))*2.9+1.9);diffuseColor.rgb*=1.0+${mo}*nz;`;
      if (c.ring) fc += `float rg=smoothstep(0.22,0.4,abs(fract(vOP.y/${c.ring.toFixed(3)})-0.5));diffuseColor.rgb*=mix(1.0,0.66,rg);`;
      fc += "}";
      sh.fragmentShader = sh.fragmentShader.replace("#include <common>", "#include <common>\n" + fh).replace("#include <color_fragment>", "#include <color_fragment>\n" + fc);
      if (c.glowU) sh.fragmentShader = sh.fragmentShader.replace("#include <emissivemap_fragment>", "#include <emissivemap_fragment>\ntotalEmissiveRadiance+=uGc*uGl;");
      let dd = "";
      if (fade) dd += `gl_FragColor.a*=smoothstep(${fade[0].toFixed(2)},${fade[1].toFixed(2)},vOP.y)*(1.0-smoothstep(${fade[2].toFixed(2)},${fade[3].toFixed(2)},vOP.y));`;
      if (fres) dd += `{float fr=pow(1.0-abs(dot(normalize(vNormal),normalize(vViewPosition))),2.0);gl_FragColor.a*=mix(${fres[0].toFixed(3)},${fres[1].toFixed(3)},fr);}`;
      if (c.wa && c.disp) dd += `gl_FragColor.a*=mix(1.0,${c.wa.toFixed(3)},clamp(vW,0.0,1.0));`;   // податливата стена на синуса — по-тънка, по-прозрачна
      if (dd) sh.fragmentShader = sh.fragmentShader.replace("#include <dithering_fragment>", "#include <dithering_fragment>\n" + dd);
    };
    return m;
  }
  function nU() { return { ph: { value: 0 }, den: { value: 1 }, amp: { value: 1 }, base: { value: 0.12 } }; }
  // нервно влакно: импулси по дължината (al); скорост v (ед./s), честота rate (имп/s, визуално забавена)
  const NBASE = { [0x9c36b5]: 0x857890, [0xe64980]: 0x95707e, [0x4c6ef5]: 0x737d9a, [0xe8590c]: 0x977265, [0xc2566b]: 0x8e7078 };
  function nerveMat(T, hex, real, U, o) {
    const m = physMat(T, NBASE[hex] || hex, Object.assign({ roughness: 0.5, emissive: lin(T, hex), emissiveIntensity: 1, clearcoat: real ? 0.3 : 0, clearcoatRoughness: 0.4 }, o || {}), real);
    m.onBeforeCompile = sh => {
      sh.uniforms.uPh = U.ph; sh.uniforms.uDen = U.den; sh.uniforms.uAmp = U.amp; sh.uniforms.uBase = U.base;
      sh.vertexShader = sh.vertexShader.replace("#include <common>", "#include <common>\nattribute float al;varying float vAl;").replace("#include <begin_vertex>", "#include <begin_vertex>\nvAl=al;");
      sh.fragmentShader = sh.fragmentShader.replace("#include <common>", "#include <common>\nuniform float uPh,uDen,uAmp,uBase;varying float vAl;")
        .replace("#include <emissivemap_fragment>", "#include <emissivemap_fragment>\n{float x=fract(vAl*uDen-uPh);float pl=exp(-pow((x-0.5)*7.0,2.0));totalEmissiveRadiance*=uBase+uAmp*pl;}");
    };
    return m;
  }
  function fire(U, rate, v, dt, amp, base) { const r = Math.max(0.05, rate); U.den.value += (r / v - U.den.value) * Math.min(1, dt * 2); U.ph.value = (U.ph.value + dt * r) % 1000; U.amp.value = amp; U.base.value = base == null ? 0.04 : base * 0.3; }
  function beat(ph) { const x = fr(ph); return x < 0.34 ? Math.sin(Math.PI * x / 0.34) : 0; }
  function lvl(ctx, G, key, base) { const g = new ctx.T.Group(); g.name = "lv_" + key; G.scene.add(g); ctx.LV[key] = { g, base }; g.scale.setScalar(base); return g; }
  function rrShape(T, w, h, r) { const s = new T.Shape(), x = -w / 2, y = -h / 2; s.moveTo(x + r, y); s.lineTo(x + w - r, y); s.quadraticCurveTo(x + w, y, x + w, y + r); s.lineTo(x + w, y + h - r); s.quadraticCurveTo(x + w, y + h, x + w - r, y + h); s.lineTo(x + r, y + h); s.quadraticCurveTo(x, y + h, x, y + h - r); s.lineTo(x, y + r); s.quadraticCurveTo(x, y, x + r, y); return s; }
  function rbcGeo(T) { const pr = []; for (let j = 0; j <= 10; j++) { const r = j / 10, h = 0.5 * Math.sqrt(Math.max(0, 1 - r * r)) * (0.207 + 2.003 * r * r - 1.123 * r * r * r * r); pr.push(new T.Vector2(Math.max(0.001, r), h)); }
    for (let j = 10; j >= 0; j--) { const r = j / 10, h = 0.5 * Math.sqrt(Math.max(0, 1 - r * r)) * (0.207 + 2.003 * r * r - 1.123 * r * r * r * r); pr.push(new T.Vector2(Math.max(0.001, r), -h)); }
    const g = new T.LatheGeometry(pr, 14); g.computeVertexNormals(); return g; }

  // =====================================================================================
  // MakeHuman CC0, в метри. Началото на мрежата е между тазобедрените стави.
  const BS = 3, HC = [0.022, 0.40, 0.035], KNEE = 0.422, SOLE = 0.923;
  function bed(ctx, T, R) {
    // Мека тапицерия и обкантване. Един и същ десен за калъфките и чаршафа.
    const rand = RNG(52), pix = new Uint8Array(128 * 128 * 3);
    for (let i = 0; i < pix.length; i += 3) {
      const a = 180 + rand() * 52 + (i % 2) * 12;
      pix[i] = pix[i + 1] = pix[i + 2] = a;
    }
    const weave = new T.DataTexture(pix, 128, 128, T.RGBFormat);
    weave.wrapS = weave.wrapT = T.RepeatWrapping; weave.repeat.set(9, 9);
    weave.generateMipmaps = true; weave.minFilter = T.LinearMipMapLinearFilter;
    weave.magFilter = T.LinearFilter; weave.needsUpdate = true;
    const cloth = h => ctx.low
      ? new T.MeshLambertMaterial({color:lin(T,h),map:weave})
      : new T.MeshStandardMaterial({color:lin(T,h),roughness:.93,map:weave,envMapIntensity:.35});
    const base = cloth(0x485369), sheet = cloth(0x8b99b6), edge = cloth(0x76849e);
    sheet.onBeforeCompile=sh=>{
      sh.vertexShader="varying vec3 vSheet;\n"+sh.vertexShader.replace("#include <begin_vertex>","#include <begin_vertex>\nvSheet=position;");
      sh.fragmentShader="varying vec3 vSheet;\n"+sh.fragmentShader.replace("#include <color_fragment>",`#include <color_fragment>
        vec3 q=vSheet;
        float f=sin(50.*q.z+13.*q.x+sin(16.*q.x))*.5+sin(28.*q.z-21.*q.x);
        float fold=sin(77.*q.z+9.*sin(q.x*6.)+f);
        diffuseColor.rgb*=.89+.06*f+.06*fold*smoothstep(.15,.42,abs(q.x));`);
    };
    const pad = (w, d, h, bevel, x, y, z, mat, back) => {
      const geo = new T.ExtrudeGeometry(rrShape(T,w,d,Math.min(.04,d/3)), {
        depth: h, bevelThickness: bevel, bevelSize: bevel, bevelSegments: 4, curveSegments: 5
      });
      if (!back) geo.rotateX(-Math.PI/2);
      const m = new T.Mesh(geo,mat); m.position.set(x,y,z); R.add(m);
    };
    pad(.83,1.96,.15,.023,0,.084,.05,base);
    pad(.84,1.96,.104,.025,0,.257,.05,sheet);
    pad(.88,2,.004,.006,0,.337,.05,edge);
    pad(.88,.71,.056,.032,0,.42,-1.02,base,true);
    for (const x of [-.34,.34]) for (const z of [-.82,.91])
      pad(.064,.072,.088,.004,x,0,z,base);
    // Възглавница с прищипан шев, гънки и вдлъбнатина под тила.
    const cushion = new T.PlaneGeometry(.66,.4,42,32), p = cushion.attributes.position;
    for (let j=0;j<p.count;j++) {
      const x=p.getX(j), z=p.getY(j), u=x/.33, v=z/.2;
      const h=Math.max(0,(1-u*u)*(1-v*v));
      const tuck=.008*Math.sin(87*x+9*v)*Math.cos(75*z+4*u)*Math.pow(1-h,3);
      p.setXYZ(j,x*(1-.05*v*v),.387+.094*Math.pow(h,.38)+tuck-.039*Math.exp(-48*x*x-93*z*z),-z-.70);
    }
    cushion.computeVertexNormals();
    R.add(new T.Mesh(cushion,cloth(0xd6dcec)));
    // Меки контактни сенки, вкл. под тялото и стъпалата.
    const cv=document.createElement("canvas"); cv.width=cv.height=96;
    const c=cv.getContext("2d"), grad=c.createRadialGradient(48,48,0,48,48,48);
    grad.addColorStop(0,"#0f111aff"); grad.addColorStop(.57,"#0f111a88"); grad.addColorStop(1,"#0f111a00");
    c.fillStyle=grad; c.fillRect(0,0,96,96);
    const tex=new T.CanvasTexture(cv), plane=new T.PlaneGeometry(1,1);
    const shade=(x,y,z,w,d,a)=>{
      const m=new T.Mesh(plane,new T.MeshBasicMaterial({map:tex,transparent:true,opacity:a,depthWrite:false}));
      m.rotation.x=-Math.PI/2; m.position.set(x,y,z); m.scale.set(w,d,1); R.add(m); return m;
    };
    shade(0,0,.05,1.8,3.15,.95); shade(0,.387,-.7,.95,.63,.62);
    ctx.backShadow=shade(0,.388,0,.87,1.98,.68);
    ctx.feetShadow=shade(.73,0,0,.57,.71,0);
  }
  function buildBody(ctx,T,G) {
    const g=lvl(ctx,G,"body",1), R=ctx.bR=new T.Group();
    g.add(R); bed(ctx,T,R);
    const B=ctx.bB=new T.Group(); R.add(B);
    ctx.torso=new T.Group(); B.add(ctx.torso);
    ctx.hgB=new T.Group(); ctx.torso.add(ctx.hgB);
    ctx.bU={dil:{uDil:{value:0},uPul:{value:0}},art:{uDil:{value:0},uPul:{value:0}},
      car:{uGl:{value:0},uGc:{value:lin(T,COL.art)}}};
    ctx.n9U=nU(); ctx.rig=[];
    ld(ctx,T,"m/patient_supine.txt").then(g=>{if(g) onBody(ctx,T,g);}).catch(e=>{
      if(!ctx.dead){ctx.msg.textContent=TT(L("Грешка при зареждане на фигурата","Unable to load figure")); console.warn(e);}
    });
  }

  // Първоначалната поза е с отведени встрани ръце. Прибираме ги към тялото
  // преди сгъването в лакътя. Същите тежести на бедрото и подбедрицата
  // се ползват за кожата, съдовете и точката за надписа на вените.
  function bindBody(ctx,T,g,skin) {
    const p=g.attributes.position, rest=p.array.slice(), w=new Float32Array(p.count*3);
    for (let j=0,k=0;j<p.count;j++,k+=3) {
      let x=rest[k], y=rest[k+1], z=rest[k+2];
      const side=Math.sign(x), ax=Math.abs(x);
      const arm=skin ? sstep(.14,.195,ax-Math.max(0,.37-y)*.14)*(1-sstep(.46,.55,y)) : 0;
      if (arm>0) {
        const dx=ax-.166, dy=y-.477, angle=side>0?-.46:-.185;
        const down=Math.hypot(dx,dy), f=sstep(0,.16,down);
        x+=side*arm*(dx*(Math.cos(angle)-1)+dy*Math.sin(-angle))*f;
        y-=arm*f*(down+dy);
        z+=arm*(.087*sstep(0,.29,down)+.046*sstep(.29,.59,down));
        // Въртене на дланта около надлъжната ос на предмишницата.
        const roll=(side>0?-.98:.55)*sstep(.32,.52,down);
        const rx=x-side*.224;
        x+=rx*(Math.cos(roll)-1)-z*Math.sin(roll);
        z=z*Math.cos(roll)+rx*Math.sin(roll);
        // Ръцете висят покрай бедрата, с леко свити пръсти.
        const wrist=sstep(.47,.62,down);
        x-=side*wrist*(side>0?.044:.015);
        z-=wrist*.052;
      }
      z+=.056*sstep(0,.43,-y)*(1-arm);
      x-=side*.047*sstep(0,.58,-y)*(1-arm);
      rest[k]=x; rest[k+1]=y; rest[k+2]=z;
      w[k]=arm;
      w[k+1]=arm>0 ? sstep(.24,.16,y) : sstep(.07,-.105,y);
      w[k+2]=sstep(-KNEE+.057,-KNEE-.057,y);
    }
    if(skin) {
      g.setAttribute("rest",new T.BufferAttribute(rest,3));
      g.setAttribute("joint",new T.BufferAttribute(w,3));
    }
    ctx.rig.push({g,p,rest,w});
  }
  function pose(ctx,u) {
    if(ctx.pose===u) return;
    ctx.pose=u;
    const up=sstep(0,.43,u), turn=sstep(.18,.49,u), sit=sstep(.39,.5,u);
    const rise=sstep(.63,1,u), lean=sstep(.52,.69,u)*(1-sstep(.69,1,u));
    const trunk=-Math.PI/2*(1-up)+.53*lean+.06*(up-rise);
    const thigh=-Math.PI/2*(1-rise), shin=-Math.PI/2*(1-sit)+.31*lean;
    const st=Math.sin(trunk), ct=Math.cos(trunk), sf=Math.sin(thigh), cf=Math.cos(thigh);
    const ss=Math.sin(shin), cs=Math.cos(shin), ky=-KNEE*cf, kz=-KNEE*sf;
    // След сядането ходилата остават на пода, тазът преминава над тях.
    const hipY=SOLE-KNEE-ky-.42*(1-Math.cos(.31*lean))+.018*Math.sin(Math.PI*turn);
    const hipX=.247*turn+(KNEE-kz)+.42*Math.sin(.31*lean);
    ctx.bB.position.set(hipX,hipY,0); ctx.bB.rotation.y=turn*Math.PI/2;
    ctx.torso.rotation.x=trunk;
    ctx.backShadow.position.x=hipX; ctx.backShadow.scale.y=1.98-1.42*turn;
    ctx.backShadow.material.opacity=.72*(1-rise); ctx.feetShadow.material.opacity=sit*.8;
    const arm=trunk-.24*(up-rise)-lean*.37, fore=arm-.87*(up-rise);
    const ca=Math.cos(arm),sa=Math.sin(arm),ce=Math.cos(fore),se=Math.sin(fore);
    const sy=.477*ct, sz=.477*st;
    for (let n=0;n<ctx.rig.length;n++) {
      const {g,p,rest,w}=ctx.rig[n];
      for(let k=0;k<rest.length;k+=3) {
        const x=rest[k],y=rest[k+1],z=rest[k+2], a=w[k], m=w[k+1], b=w[k+2];
        let Y=ct*y-st*z, Z=st*y+ct*z;
        if(a>0) {
          const ay=sy+ca*(y-.477)-sa*z, az=sz+sa*(y-.477)+ca*z;
          Y+=a*(ay-Y+m*((ce-ca)*(y-.19)-(se-sa)*z));
          Z+=a*(az-Z+m*((se-sa)*(y-.19)+(ce-ca)*z));
        } else if(m>0) {
          const fy=cf*y-sf*z, fz=sf*y+cf*z;
          Y+=m*(fy-Y+b*(ky+cs*(y+KNEE)-ss*z-fy));
          Z+=m*(fz-Z+b*(kz+ss*(y+KNEE)+cs*z-fz));
        }
        // При лягане отпускане върху матрака. При ставане завъртането
        // на подбедрицата спира в глезена, стъпалото е плоско на пода.
        Y-=(1-turn)*(.068*sstep(.13,.83,-y)+a*.05*m);
        const foot=b*sstep(.76,.835,-y);
        if(foot>0 && lean>0) {
          Y+=foot*((1-cs)*(y+KNEE+.42)+ss*z);
          Z+=foot*((1-cs)*z-ss*(y+KNEE+.42));
        }
        p.array[k]=x*(1-a*m*(.2*(up-rise)-.3*lean)); p.array[k+1]=Y; p.array[k+2]=Z;
      }
      p.needsUpdate=true; g.computeVertexNormals();
    }
    ctx.calf.set(-.13,ky-.19*cs,kz-.19*ss);
  }
  function onBody(ctx,T,g) {
    const B=ctx.bB, real=ctx.real, V=(x,y,z)=>new T.Vector3(x,y,z);
    bindBody(ctx,T,g,true);
    const U=ctx.skinU={uHd:{value:0},uPool:{value:0}};
    const sm=physMat(T,0xffffff,{vertexColors:true,roughness:.75,envMapIntensity:.42,transparent:true,clearcoat:0},real && !ctx.low);
    sm.onBeforeCompile=sh=>{
      Object.assign(sh.uniforms,U);
      sh.vertexShader="attribute vec3 rest,joint; varying vec4 vSkin;\n"+sh.vertexShader.replace("#include <begin_vertex>",
        "#include <begin_vertex>\nvSkin=vec4(rest,joint.x);");
      sh.fragmentShader="uniform float uHd,uPool; varying vec4 vSkin;\n"+sh.fragmentShader.replace("#include <color_fragment>",`#include <color_fragment>
        vec3 p=vSkin.xyz;
        float y=p.y, arm=vSkin.w, x=abs(p.x);
        float grain=sin(431.*p.y+39.*p.x)*sin(385.*p.x+277.*p.z);
        float folds=.93+.08*sin(147.*y+24.*p.x+2.*sin(54.*p.z))+.04*grain;
        float collar=.54-.05*exp(-160.*x*x)*smoothstep(.0,.08,p.z);
        if(arm<.5 && y<.1 && y>-.27) diffuseColor.rgb=vec3(.028,.042,.084)*folds;
        else if(y<collar && y>=mix(.1,.335,step(.5,arm))) diffuseColor.rgb=vec3(.14,.22,.34)*folds;
        else {
          diffuseColor.rgb*=vec3(.86,.7,.69)*(1.+.035*grain);
          if(y>.6 && p.z>.10){
            vec2 eye=vec2((x-.032)/.019,(y-.699)/.008);
            float socket=exp(-dot(eye,eye));
            eye.y-=1.75;
            float brow=exp(-dot(eye,eye));
            diffuseColor.rgb*=1.-.87*socket-.68*brow;
            diffuseColor.rgb*=1.-vec3(.13,.43,.35)*exp(-pow(abs(y-.631)/.006,2.))*step(x,.024);
          }
          if(y>.6)diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.41,.31,.32),.55*uHd*smoothstep(.08,.25,diffuseColor.r));
          if(y<-.31)diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.23,.048,.078),.39*uPool);
        }
        float windowLeg=(1.-smoothstep(-.09,.05,y))*smoothstep(-.88,-.80,y);
        float windowChest=smoothstep(.055,.27,y)*(1.-smoothstep(.59,.65,y));
        float rim=1.-abs(dot(normalize(vNormal),normalize(vViewPosition)));
        diffuseColor.a=1.-(1.-smoothstep(.35,.97,rim))*(1.-arm)*max((.54+.18*uPool)*windowLeg,.55*windowChest);`);
    };
    // Отделен проход за дълбочината, за да не прозира далечната ръка през гърдите.
    const pre=new T.Mesh(g,new T.MeshBasicMaterial({colorWrite:false,transparent:true}));
    pre.frustumCulled=false; pre.renderOrder=2; B.add(pre);
    const skin=new T.Mesh(g,sm); skin.renderOrder=3; skin.frustumCulled=false; B.add(skin);
    const LA={};
    for(const s of [-1,1]) LA[s]=[[.109,-.06,0],[.12,-.16,-.005],[.131,-.26,-.011],[.15,-.36,-.03],
      [.155,-.425,-.054],[.16,-.51,-.065],[.17,-.61,-.073],[.172,-.73,-.055],[.16,-.83,-.046]].map(p=>[s*p[0],p[1],p[2]]);
    // --- съдове ---
    const aM = tissueMat(T, COL.artW, real, { roughness: 0.42, clearcoat: real ? 0.5 : 0, clearcoatRoughness: 0.3 }, { U: ctx.bU.art, disp: true, mot: 0.06, ms: 60 });
    const cM = tissueMat(T, COL.artW, real, { roughness: 0.42, clearcoat: real ? 0.5 : 0, clearcoatRoughness: 0.3 }, { U: Object.assign({}, ctx.bU.art, ctx.bU.car), disp: true, mot: 0.06, ms: 60, glowU: true });
    const vM = tissueMat(T, COL.vein, real, { roughness: 0.5, clearcoat: real ? 0.4 : 0, clearcoatRoughness: 0.35 }, { U: ctx.bU.dil, disp: true, mot: 0.08, ms: 60 });
    const one = () => 1, cst = r => () => r;
    const aorta = [[0.012, 0.42, 0.05], [0.004, 0.475, 0.045], [0.004, 0.495, 0.02], [0.014, 0.485, -0.012], [0.018, 0.45, -0.03], [0.016, 0.33, -0.035], [0.01, 0.18, -0.03], [0.002, 0.07, -0.012]];
    const CB = s => V(s * 0.027, 0.605, 0.045);
    const cca = s => [s > 0 ? [0.008, 0.497, 0.025] : [-0.004, 0.493, 0.03], [s * 0.02, 0.53, 0.035], [s * 0.026, 0.57, 0.042], CB(s)];
    const ica = s => [CB(s), V(s * 0.029, 0.63, 0.03), V(s * 0.031, 0.665, 0.012), V(s * 0.028, 0.7, 0.0)];
    const eca = s => [CB(s), V(s * 0.03, 0.625, 0.062), V(s * 0.036, 0.655, 0.08)];
    const legA = s => [[0.002, 0.07, -0.012], [s * 0.03, 0.02, 0.005]].concat(LA[s].map(p => [p[0] - s * 0.01, p[1], p[2] + 0.012]));
    const legV = s => LA[s].slice().reverse().map(p => [p[0] + s * 0.01, p[1], p[2] - 0.01]).concat([[s * 0.03, 0.01, -0.012], [0.0, 0.07, -0.022]]);
    const ivc = [[0.0, 0.07, -0.022], [-0.008, 0.2, -0.028], [-0.012, 0.33, -0.012], [-0.01, 0.39, 0.03]];
    const arts = [vtube(T, aorta, 60, 10, cst(0.011), one).g];
    [-1, 1].forEach(s => { arts.push(vtube(T, legA(s), 70, 8, (u) => 0.0055 - 0.0022 * u, one).g); });
    const cars = []; [-1, 1].forEach(s => { cars.push(vtube(T, cca(s), 30, 8, cst(0.0036), one).g, vtube(T, ica(s), 20, 8, (u, d, l) => 0.0028 + 0.0018 * Math.exp(-Math.pow((l - 0.008) / 0.007, 2)), one).g, vtube(T, eca(s), 14, 8, cst(0.0024), one).g); });
    const veins = []; [-1, 1].forEach(s => veins.push(vtube(T, legV(s), 80, 8, cst(0.0054), u => Math.pow(1 - clamp((u - 0.05) / 0.85, 0, 1), 0.8)).g));
    for(const s of [-1,1]) {
      // Повърхностен клон и връзки с дълбоките вени.
      const line=legV(s), branch=line.slice(0,8).map((p,j)=>[p[0]-s*.044*Math.sin(j*Math.PI/7),p[1],p[2]+.025*Math.sin(j*Math.PI/7)]);
      veins.push(vtube(T,branch,38,7,u=>.002+.001*u,u=>.53*Math.sin(Math.PI*u)).g);
      for(const j of [1,2,4,6]) veins.push(vtube(T,[branch[j],line[j+1]],8,6,cst(.0018),()=>.19).g);
    }
    veins.push(vtube(T, ivc, 40, 10, cst(0.0085), () => 0.15).g);
    const mA = new T.Mesh(mergeW(T, arts), aM), mC = new T.Mesh(mergeW(T, cars), cM), mV = new T.Mesh(mergeW(T, veins), vM);
    [mA,mC,mV].forEach(m=>{
      bindBody(ctx,T,m.geometry,false); m.frustumCulled=false; B.add(m);
    });
    // Материалът следи координатата в покой, за да не прескача потокът при сгъване.
    mV.geometry.setAttribute("rest",new T.BufferAttribute(ctx.rig[ctx.rig.length-1].rest,3));
    const buildVein=vM.onBeforeCompile;
    vM.customProgramCacheKey=()=>"baroVein";
    ctx.flow={value:0};
    vM.onBeforeCompile=sh=>{
      buildVein(sh); sh.uniforms.uFlow=ctx.flow;
      sh.vertexShader="attribute vec3 rest; varying float vHeight;\n"+sh.vertexShader.replace("#include <begin_vertex>","#include <begin_vertex>\nvHeight=rest.y;");
      sh.fragmentShader="uniform float uFlow; varying float vHeight;\n"+sh.fragmentShader.replace("#include <color_fragment>",`#include <color_fragment>
        float stripe=fract(vHeight*7.-uFlow);
        diffuseColor.rgb*=.55+1.35*exp(-64.*(stripe-.5)*(stripe-.5));`);
    };
    // n. IX: от синуса до продълговатия мозък (виолетови импулси ∝ fCS)
    { const nm = nerveMat(T, COL.imp, real, ctx.n9U), gs = [-1, 1].map(s => tubeG(T, [CB(s).add(V(s * 0.004, 0.004, -0.006)), V(s * 0.026, 0.645, -0.004), V(s * 0.016, 0.69, -0.012), V(s * 0.006, 0.712, -0.016)], 0.003, 24, 5));
      const m = new T.Mesh(merge(T, gs), nm); ctx.torso.add(m); }
    ctx.calf=V(0,0,0);
    ctx.bA={sinus:CB(-1),heart:V(...HC)};
    ctx.bodyReady = true; if (ctx.msg) { ctx.msg.remove(); ctx.msg = null; }
  }
  function mergeW(T, list) { // сливане със запазен атрибут w (податливост)
    let n = 0; const gs = list.map(g => { const q = g.index ? g.toNonIndexed() : g; n += q.attributes.position.count; return q; });
    const P = new Float32Array(n * 3), N = new Float32Array(n * 3), W = new Float32Array(n); let o = 0;
    gs.forEach((q, i) => { P.set(q.attributes.position.array, o * 3); N.set(q.attributes.normal.array, o * 3); W.set(q.attributes.w.array, o); o += q.attributes.position.count; if (q !== list[i]) q.dispose(); list[i].dispose(); });
    const g = new T.BufferGeometry(); g.setAttribute("position", new T.BufferAttribute(P, 3)); g.setAttribute("normal", new T.BufferAttribute(N, 3)); g.setAttribute("w", new T.BufferAttribute(W, 1)); return g;
  }
  function updBody(ctx,S,dt) {
    if(!ctx.bodyReady) return;
    const U=ctx.bU, b=beat(ctx.hph), vp=clamp(S.Vpool/500,0,1);
    pose(ctx,S.pose);
    // Кадриране около таза при сядане и около изправения човек след ставане.
    const R=ctx.bR, up=sstep(0,.45,S.pose), rise=sstep(.62,1,S.pose);
    const portrait=clamp((1.28-ctx.G.cam.aspect)/.55,0,1);
    const zoom=BS*(1.05+.082*up-.222*rise)*(1+portrait*(.015+.39*up));
    R.scale.setScalar(zoom);
    R.position.set(-zoom*(.09+.29*up+.17*rise),-zoom*(.42+.235*up+.22*rise),0);
    R.rotation.y=portrait*.16*(1-up);
    U.dil.uDil.value=.014*vp;
    ctx.flow.value=fr(ctx.flow.value+dt*S.CO*.26*(1-.65*vp));
    U.art.uPul.value=.001*b*clamp(S.PP/40,.3,1.6);
    U.art.uDil.value=.0025*clamp((S.MAP-93)/30,-1,1);
    U.car.uGl.value=.07+.45*clamp((S.Pcs+S.mass-60)/60,0,1.2)*(.7+.3*b);
    ctx.skinU.uHd.value=clamp((82-S.MAP)/22,0,1);
    ctx.skinU.uPool.value=vp;
    fire(ctx.n9U,S.fCS/12,.08,dt,1.6*Math.sqrt(clamp(S.fCS/50,0,2)),.15);
  }

  // =====================================================================================
  // НИВО 2: ШИЯ (1 ед. = 1 cm; начало = оста на трахеята в средата на щитовидната; отпред +z, лявата страна x > 0)
  // =====================================================================================
  const NS = 0.55, NOFF = [0, -1.6, 0.9], YCUT = 1.7;
  function cutGeo(T, g, yMax) { const P = g.attributes.position.array, I = g.index.array, J = [];
    for (let f = 0; f < I.length; f += 3) { const a = I[f], b = I[f + 1], c = I[f + 2]; if (P[3 * a + 1] < yMax && P[3 * b + 1] < yMax && P[3 * c + 1] < yMax) J.push(a, b, c); }
    g.setIndex(J); g.computeVertexNormals(); return g; }
  function buildNeck(ctx, T, G) {
    const g = lvl(ctx, G, "neck", NS), real = ctx.real, V = (x, y, z) => new T.Vector3(x, y, z), k = ctx.low ? 0.6 : 1;
    const nk = new T.Group(); nk.position.set(NOFF[0], NOFF[1], NOFF[2]); g.add(nk); ctx.nk = nk;
    const U = ctx.nU = { car: { uDil: { value: 0 }, uPul: { value: 0 } }, endU: nU(), herU: nU(), n9U: nU(), n10U: nU() };
    // --- материали: стена на артерията (полупрозрачна по Френел, за да се вижда кръвта), ориентири ---
    const artO = { roughness: 0.4, clearcoat: real ? 0.6 : 0, clearcoatRoughness: 0.24, envMapIntensity: 0.9 };
    const aM = tissueMat(T, 0xad565b, real, artO, { U: U.car, disp: true, mot: 0.24, ms: 11, fres: [0.89, 1.0], front: true, fade: [-99, -98, 7.6, 8.6], wa: 0.65 });
    const aMesh = tissueMat(T, 0xad565b, real, artO, { mot: 0.18, ms: 10, fres: [0.91, 1.0], front: true });
    const thM = tissueMat(T, COL.thy, real, { roughness: 0.62, clearcoat: real ? 0.5 : 0, clearcoatRoughness: 0.3, envMapIntensity: 0.45 }, { mot: 0.16, ms: 3.2, fade: [-3.6, -2.6, 99, 100] });
    const caM = tissueMat(T, COL.cart, real, { roughness: 0.5, clearcoat: real ? 0.5 : 0, clearcoatRoughness: 0.3, envMapIntensity: 0.35 }, { mot: 0.1, ms: 2.2, ring: 0.42, fade: [-4.0, -3.0, 99, 100] });
    const laM = tissueMat(T, COL.cart, real, { roughness: 0.5, clearcoat: real ? 0.5 : 0, clearcoatRoughness: 0.3, envMapIntensity: 0.35 }, { mot: 0.1, ms: 2.2, fres: [0.81, 0.98], front: true });   // ларинксът — на заден план, полупрозрачен
    const jM = tissueMat(T, COL.jug, real, { roughness: 0.45, clearcoat: real ? 0.4 : 0, clearcoatRoughness: 0.3 }, { mot: 0.06, ms: 3, fres: [0.13, 0.43], front: true, fade: [-4.2, -3.2, 3.6, 4.6] });
    const NK = [["tra", caM, 1], ["lar", laM, 1], ["thy", thM, 1], ["art", aMesh, 4], ["vein", jM, 5]];
    Promise.all(NK.map(([f]) => ld(ctx, T, "m/nk_" + f + ".txt").catch(() => null))).then(gs => { if (ctx.dead) return;
      gs.forEach((geo, i) => { if (!geo) return; if (NK[i][0] === "art") cutGeo(T, geo, YCUT); else geo.computeVertexNormals(); const m = new T.Mesh(geo, NK[i][1]); m.renderOrder = NK[i][2]; nk.add(m); if (NK[i][0] === "art") ctx.nkArt = geo; });
      if (gs[3]) onNeckArt(ctx, T, gs[3]); ctx.neckOrg = true; if (ctx.si >= 0 && LVL[ctx.si] === "neck") neckCredit(ctx, true); });
    // --- бифуркация и синус (процедурно) — двете страни; стволът продължава срязания модел ---
    const sideD = {}; ctx.sinusSurf = {};
    [-1, 1].forEach(s => {
      const C0 = V(s * 1.82, 1.55, s > 0 ? -1.71 : -1.55), dir = V(s * 0.17, 1, -0.12).normalize(), Bf = C0.clone().addScaledVector(dir, 1.3);
      const post = V(s * 0.55, 0, -0.84).normalize();
      const cc = vtube(T, [C0.clone().addScaledVector(dir, -0.45), C0, Bf.clone().addScaledVector(dir, 0.25)], 16, 18, cst2(0.255), () => 0.12);
      // a. carotis interna: синусът е разширение в началото ѝ, по-изпъкнало постеролатерално
      const icaP = [Bf.clone().addScaledVector(dir, -0.1), Bf.clone().add(V(s * 0.08, 0.6, -0.22)), Bf.clone().add(V(s * 0.16, 1.5, -0.42)), Bf.clone().add(V(s * 0.2, 3.0, -0.45)), Bf.clone().add(V(s * 0.16, 4.6, -0.3)), Bf.clone().add(V(s * 0.1, 5.8, -0.2))];
      const bump = l => Math.exp(-Math.pow((l - 0.58) / 0.5, 2));
      const rI = (u, d, l) => { const b = bump(l), a = d.dot(post); return 0.2 + (0.25 - 0.2) * Math.exp(-l * 3) + b * (0.13 + 0.1 * Math.max(0, a) + 0.03 * a); };
      const ic = vtube(T, icaP, ctx.low ? 50 : 80, ctx.low ? 18 : 26, rI, (u, d, l) => 0.06 + 0.94 * bump(l) * (0.75 + 0.25 * Math.max(0, d.dot(post))));
      const ecaP = [Bf.clone().addScaledVector(dir, -0.08), Bf.clone().add(V(-s * 0.1, 0.55, 0.3)), Bf.clone().add(V(-s * 0.2, 1.4, 0.72)), Bf.clone().add(V(-s * 0.24, 2.7, 1.0)), Bf.clone().add(V(-s * 0.2, 4.2, 1.12))];
      const ec = vtube(T, ecaP, 40, 16, (u) => 0.19 - 0.05 * u, () => 0.05);
      const sta = vtube(T, [V(s * 1.84, YCUT - 0.35, s > 0 ? -0.69 : -0.57), V(s * 1.86, YCUT + 0.1, s > 0 ? -0.62 : -0.52), ecaP[1].clone().add(V(0, -0.05, 0.02))], 16, 8, cst2(0.095), () => 0.02);
      const tap = r0 => u => r0 * (1 - 0.94 * u * u), lng = vtube(T, [ec.cur.getPointAt(0.34), ec.cur.getPointAt(0.34).add(V(-s * 0.4, 0.15, 0.6)), ec.cur.getPointAt(0.34).add(V(-s * 0.9, 0.05, 1.5))], 14, 8, tap(0.085), () => 0.02);
      const fac = vtube(T, [ec.cur.getPointAt(0.52), ec.cur.getPointAt(0.52).add(V(-s * 0.15, 0.3, 0.6)), ec.cur.getPointAt(0.52).add(V(-s * 0.05, 1.1, 1.5))], 14, 8, tap(0.09), () => 0.02);
      const m = new T.Mesh(mergeW(T, [cc.g, ic.g, ec.g, sta.g, lng.g, fac.g]), aM); m.renderOrder = 4; nk.add(m);
      const surf = (l, ang, off, o) => { const u = clamp(l / ic.L, 0, 1), j = Math.round(u * ic.n), Nn = ic.Fr.normals[j], Bn = ic.Fr.binormals[j]; ic.cur.getPointAt(u, o); _v[4].set(0, 0, 0).addScaledVector(Nn, Math.cos(ang)).addScaledVector(Bn, Math.sin(ang)); const r = rI(u, _v[4], l) + off; return o.addScaledVector(_v[4], r); };
      // ъгъл на постеролатералната посока в рамката на синуса
      const j0 = Math.round(0.6 / ic.L * ic.n), a0 = Math.atan2(post.dot(ic.Fr.binormals[j0]), post.dot(ic.Fr.normals[j0]));
      sideD[s] = { C0, Bf, dir, ic, ec, surf, a0, icaP, ecaP }; ctx.sinusSurf[s] = sideD[s];
    });
    // --- барорецепторни окончания: разклонени влакна в адвентицията на синуса (импулси ∝ fCS) → нерв на Hering → n. IX ---
    const endG = [], herG = [], n9G = [], n10G = [], R0 = RNG(17);
    [-1, 1].forEach(s => {
      const D = sideD[s], o = new T.Vector3(), hc = D.surf(0.2, D.a0, 0.04, new T.Vector3());
      const nE = s > 0 ? (ctx.low ? 9 : 14) : 6;
      for (let e = 0; e < nE; e++) {
        const l0 = 0.25 + 0.95 * R0(), a = D.a0 + (R0() * 2 - 1) * 1.7, pts = [];
        for (let q = 0; q < 4; q++) { pts.push(D.surf(l0 + (q - 1.5) * 0.12 * (0.6 + R0()), a + (q - 1.5) * 0.22 * (R0() * 2 - 1), 0.035, new T.Vector3())); }
        endG.push(tubeG(T, [hc].concat(pts.slice().reverse().map(p => p)).reverse(), 0.016, 24, 4));
        const br = D.surf(l0 + 0.1, a + 0.35 * (R0() > 0.5 ? 1 : -1), 0.035, new T.Vector3()); endG.push(tubeG(T, [br, pts[2]], 0.011, 6, 4));
      }
      const J = D.Bf.clone().add(V(s * 0.05, 1.55, -0.85)), top = D.Bf.clone().add(V(s * 0.12, 5.6, -0.95));
      herG.push(tubeG(T, [hc, D.Bf.clone().add(V(s * 0.08, 0.25, -0.55)), D.Bf.clone().add(V(s * 0.02, 0.9, -0.78)), J], 0.04, 30, 6));
      n9G.push(tubeG(T, [J, D.Bf.clone().add(V(s * 0.1, 2.6, -0.95)), D.Bf.clone().add(V(s * 0.14, 4.0, -1.0)), top], 0.065, 40, 7));
      // дистална част на IX: напред между ICA и ECA към езика (без барорецепторни импулси)
      ctx["n9d" + s] = tubeG(T, [D.Bf.clone().add(V(-s * 0.35, 1.0, 1.0)), D.Bf.clone().add(V(-s * 0.05, 1.25, 0.15)), D.Bf.clone().add(V(s * 0.1, 1.45, -0.55)), J], 0.05, 24, 6);
      // n. X в каротидното влагалище (между артерията и вената, отзад); аферентите от дъгата → импулси ∝ fAo
      ctx["xPts" + s] = [V(s * 0.55, -6.2, 0.9), V(s * 1.2, -4.6, 0.6), V(s * 1.45, -3.0, -0.2), V(s * 1.62, -1.6, -1.55), V(s * 1.86, 0.0, -1.95), V(s * 2.08, 1.6, -2.15), D.Bf.clone().add(V(s * 0.2, 0.6, -0.55)), D.Bf.clone().add(V(s * 0.3, 2.6, -0.8)), D.Bf.clone().add(V(s * 0.3, 5.4, -0.95))];
      n10G.push(tubeG(T, ctx["xPts" + s], 0.085, 90, 8));
    });
    const endM = nerveMat(T, COL.end, real, U.endU, { roughness: 0.4 }), impM = nerveMat(T, COL.imp, real, U.herU), n9M = nerveMat(T, COL.imp, real, U.n9U), n10M = nerveMat(T, COL.imp, real, U.n10U);
    const addN = (list, mt, ro) => { const m = new T.Mesh(merge(T, list), mt); m.renderOrder = ro; nk.add(m); return m; };
    addN(endG, endM, 4.5); addN(herG, impM, 3); addN(n9G, n9M, 3); ctx["n9d1"].dispose(); ctx["n9d-1"].dispose(); addN(n10G, n10M, 3);
    // --- аортна дъга (процедурно) с truncus brachiocephalicus, левите a. carotis comm. и a. subclavia ---
    {
      const one = () => 0.04, ar = [V(-0.7, -11.5, 2.2), V(-0.5, -8.4, 2.0), V(-0.2, -7.2, 1.3), V(0.5, -6.95, 0.3), V(1.1, -7.4, -1.0), V(1.25, -8.6, -2.0), V(1.15, -11.5, -2.4)];
      const arch = vtube(T, ar, 60, 24, cst2(1.15), one);
      const bct = vtube(T, [V(-0.35, -7.6, 1.3), V(-0.9, -6.0, 1.35), V(-1.25, -5.0, 1.3)], 16, 14, cst2(0.5), one);
      const rcc = vtube(T, [V(-1.2, -5.3, 1.32), V(-1.3, -4.6, 1.28), V(-1.3, -4.05, 1.25)], 10, 12, cst2(0.27), one);
      const rsc = vtube(T, [V(-1.2, -5.2, 1.25), V(-2.2, -5.2, 0.9), V(-3.4, -5.8, 0.4)], 14, 12, cst2(0.38), one);
      const lcc = vtube(T, [V(0.35, -7.4, 0.8), V(0.9, -5.6, 1.0), V(1.22, -4.6, 1.1), V(1.24, -4.05, 1.1)], 16, 12, cst2(0.27), one);
      const lsc = vtube(T, [V(0.95, -7.5, -0.3), V(1.8, -6.2, -0.4), V(3.2, -6.0, -0.4)], 14, 12, cst2(0.38), one);
      const am = tissueMat(T, COL.vessel, real, artO, { mot: 0.07, ms: 2, fres: [0.75, 1.0], front: true, fade: [-11.0, -9.8, 99, 100] });
      const m = new T.Mesh(mergeW(T, [arch.g, bct.g, rcc.g, rsc.g, lcc.g, lsc.g]), am); m.renderOrder = 4; nk.add(m);
      // аферентни окончания в стената на дъгата → n. X (импулси ∝ fAo)
      const ae = []; for (let e = 0; e < 7; e++) { const u = 0.32 + e * 0.05, p = arch.cur.getPointAt(u); p.y += 1.1; p.z += 0.1; ae.push(tubeG(T, [p, V(0.55 + 0.15 * e, -6.2, 0.9 - 0.1 * e), V(0.55, -6.2, 0.9)], 0.014, 10, 4)); }
      addN(ae, endM, 4.5);
      ctx.nA = { arch: V(0.4, -5.8, 0.4) };
    }
    // --- кръв в лявата каротида (ствол → ICA / ECA) ---
    ctx.np = { b: pool(T, nk, rbcGeo(T), physMat(T, COL.art, { roughness: 0.5 }, real), Math.round(95 * k), 2) };
    ctx.nkSide = sideD;
    const D = sideD[1]; ctx.nA = Object.assign(ctx.nA || {}, { sinus: D.surf(0.6, D.a0 + 0.5, 1.09, new T.Vector3()), hering: D.Bf.clone().add(V(0.55, 1.35, -2.05)), n9: D.Bf.clone().add(V(0.14, 3.6, -1.0)), n10: V(1.62, -1.6, -1.55) });
    const sc = scaleBar(T, 1, "1 cm", 0.4); if (sc) { sc.position.set(3.6, -3.5, 1.0); nk.add(sc); }
  }
  const cst2 = r => () => r;
  function onNeckArt(ctx, T, geo) { // осова линия на срязания ствол (от модела) → пътища на кръвта
    const P = geo.attributes.position.array, n = P.length / 3, V = (x, y, z) => new T.Vector3(x, y, z), cl = [];
    for (let y0 = -4.1; y0 <= 1.45; y0 += 0.5) { let sx = 0, sy = 0, sz = 0, c = 0; for (let i = 0; i < n; i++) { const x = P[3 * i], y = P[3 * i + 1], z = P[3 * i + 2]; if (x > 0.5 && Math.abs(y - y0) < 0.16 && (y0 < 0.1 || z < -1.15)) { sx += x; sy += y; sz += z; c++; } } if (c > 3) cl.push(V(sx / c, sy / c, sz / c)); }
    const D = ctx.nkSide[1]; if (!D || cl.length < 3) return;
    const base = cl.slice(-3).concat([D.C0.clone(), D.Bf.clone()]);
    ctx.nPaths = [mkPath(T, base.concat(D.icaP.slice(1, 5)), 80), mkPath(T, base.concat(D.ecaP.slice(1, 5)), 80)];
    ctx.nS = stream(ctx.np.b, ctx.nPaths, ctx.np.b.max, { size: 0.064, jit: 0.042, seed: 21, fade: 0.04 });
  }
  function neckCredit(ctx, on) {
    const wrap = ctx.G && ctx.G.cv.parentElement; if (!wrap) return;
    if (on && ctx.neckOrg && window.ORG && ORG.credit) { try { ORG.credit(wrap, ["neck"]); } catch (e) { /* без надпис */ } }
    const cr = wrap.querySelector(".credit3d.org"); if (cr) cr.style.display = on ? "" : "none";
  }
  function updNeck(ctx, S, dt, t) {
    const U = ctx.nU, b = beat(ctx.hph), Pe = S.Pcs + S.mass;
    // среден радиус ∝ разтягащото налягане (Pcs + масаж), пулсация ∝ пулсовото налягане
    U.car.uDil.value = 0.085 * clamp((Pe - 93) / 30, -1.2, 1.6); U.car.uPul.value = 0.06 * b * clamp(S.PP / 40, 0.2, 1.8);
    const fc = S.fCS / 12, fa = S.fAo / 12;
    // Средната честота е от модела. Систолата подчертава залпа.
    const burst=.45+.95*b;
    fire(U.endU, fc, 2.0, dt, burst * 2.2 * Math.sqrt(clamp(S.fCS / 50, 0, 2)), 0.18); fire(U.herU, fc, 2.5, dt, burst * 2.4 * Math.sqrt(clamp(S.fCS / 50, 0, 2)), 0.14);
    fire(U.n9U, fc, 2.8, dt, burst * 2.4 * Math.sqrt(clamp(S.fCS / 50, 0, 2)), 0.14); fire(U.n10U, fa, 3.0, dt, 2.2 * Math.sqrt(clamp(S.fAo / 50, 0, 2)), 0.14);
    if (ctx.nS) { const co = clamp(S.CO / 5, 0.3, 2); runS(ctx.nS, ctx.np.b.max * clamp(0.6 * co, 0.2, 1), 0.11 * co * (0.4 + 1.1 * b), dt, t); }
    endP(ctx.np.b);
  }

  // =====================================================================================
  // НИВО 3: ОКОНЧАНИЕ (1 ед. = 1 nm; извънклетъчно горе). Piezo (тример) в куполообразен двуслой; Nav встрани
  // =====================================================================================
  const ES = 0.12, PZ = [[0, 0], [-30, -12]], NAVP = [32, -4], MY = 5.8;
  const domeF = (x, z) => { let d = 0; for (let k = 0; k < PZ.length; k++) d += 1 - sstep(3.5, 12, Math.hypot(x - PZ[k][0], z - PZ[k][1])); return MY - 4.8 * Math.min(1, d); };
  function sheetGeo(T, f, x0, x1, z0, z1, nx, nz, th) {
    const P = [], N = [], D = [], I = [], n = new T.Vector3(), e = 0.05;
    const nrm = (x, z) => n.set(-(f(x + e, z) - f(x - e, z)) / (2 * e), 1, -(f(x, z + e) - f(x, z - e)) / (2 * e)).normalize();
    const vtx = (x, z, d, ox, oz) => { nrm(x, z); const y = f(x, z); P.push(x + n.x * d * th / 2, y + n.y * d * th / 2, z + n.z * d * th / 2); if (ox == null) N.push(n.x * Math.sign(d), n.y * Math.sign(d), n.z * Math.sign(d)); else N.push(ox, 0, oz); D.push(d); };
    [-1, 1].forEach(sd => { const b = P.length / 3;   // долният слой първи: през полупрозрачния горен над Piezo се вижда той, не фонът
     
      for (let j = 0; j <= nz; j++) for (let i = 0; i <= nx; i++) vtx(x0 + (x1 - x0) * i / nx, z0 + (z1 - z0) * j / nz, sd);
      for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) { const a = b + j * (nx + 1) + i, bb = a + 1, c = a + nx + 1, d = c + 1; if (sd > 0) I.push(a, c, bb, bb, c, d); else I.push(a, bb, c, bb, d, c); } });
    const RW = [1, 0.62, -0.62, -1];
    const wall = (pts, ox, oz) => { const b = P.length / 3; pts.forEach(([x, z]) => RW.forEach(d => vtx(x, z, d, ox, oz)));
      for (let k = 0; k < pts.length - 1; k++) for (let r = 0; r < 3; r++) { const a = b + k * 4 + r, c = a + 4; I.push(a, c, a + 1, a + 1, c, c + 1); } };
    const ex = [], ez = []; for (let i = 0; i <= nx; i++) ex.push(x0 + (x1 - x0) * i / nx); for (let j = 0; j <= nz; j++) ez.push(z0 + (z1 - z0) * j / nz);
    wall(ex.map(x => [x, z0]), 0, -1); wall(ex.map(x => [x, z1]), 0, 1); wall(ez.map(z => [x0, z]), -1, 0); wall(ez.map(z => [x1, z]), 1, 0);
    const g = new T.BufferGeometry(); g.setAttribute("position", new T.Float32BufferAttribute(P, 3)); g.setAttribute("normal", new T.Float32BufferAttribute(N, 3)); g.setAttribute("dep", new T.Float32BufferAttribute(D, 1)); g.setIndex(I); return g;
  }
  const FLAT = "float dm=0.0;for(int k=0;k<2;k++){vec2 c=k==0?uC0:uC1;dm+=1.0-smoothstep(3.5,12.0,length(position.xz-c));}transformed.y+=uFl*2.2*min(dm,1.0);";
  function memMat(T, real, U) {
    const m = physMat(T, COL.mem, { roughness: 0.5, side: T.DoubleSide, clearcoat: real ? 0.3 : 0, clearcoatRoughness: 0.45, envMapIntensity: 0.5 }, real);
    m.onBeforeCompile = sh => {
      Object.assign(sh.uniforms, U);
      sh.vertexShader = sh.vertexShader.replace("#include <common>", "#include <common>\nattribute float dep;varying float vDep;varying vec3 vLP;uniform float uFl;uniform vec2 uC0,uC1;")
        .replace("#include <begin_vertex>", "#include <begin_vertex>\nvDep=dep;vLP=position;" + FLAT);
      sh.fragmentShader = sh.fragmentShader.replace("#include <common>", "#include <common>\nuniform vec3 uH,uTl,uAc;uniform float uAP,uAPa;uniform vec2 uC0,uC1;varying float vDep;varying vec3 vLP;")
        .replace("#include <color_fragment>", `#include <color_fragment>
{float d=abs(vDep);vec2 q=vLP.xz/1.45;q.x+=0.5*floor(q.y);vec2 c=fract(q)-0.5;float hb=smoothstep(0.5,0.12,length(c));
 float s=(vLP.x+vLP.z)/1.45;float wb=smoothstep(0.5,0.1,abs(fract(s)-0.5)+0.25*abs(fract(vDep*1.3)-0.5));
 float face=step(0.985,d);vec3 col;
 if(d>0.6){col=uH*(0.62+0.45*mix(wb,hb,face));}else{col=uTl*(0.72+0.22*sin(s*9.4));}
 float ap=uAPa*exp(-pow((vLP.x-uAP)/5.0,2.0));diffuseColor.rgb=mix(col,uAc,0.8*ap);}`)
        .replace("#include <emissivemap_fragment>", "#include <emissivemap_fragment>\ntotalEmissiveRadiance+=uAc*0.55*uAPa*exp(-pow((vLP.x-uAP)/5.0,2.0));")
        .replace("#include <dithering_fragment>", "#include <dithering_fragment>\nif(vDep>0.9){float rw=min(length(vLP.xz-uC0),length(vLP.xz-uC1));gl_FragColor.a*=mix(0.24,1.0,smoothstep(9.0,14.5,rw));}");
    };
    m.transparent = true; return m;
  }
  function piezoFallback(T) { // схематичен тример: 3 извити лопати, капачка, лъч; неутрален цвят на белтък
    const L0 = []; for (let k = 0; k < 3; k++) { const a = Math.PI / 2 + k * Math.PI * 2 / 3, g = lumpy(T, 1, 0, 0, 0, 3 + k, 6.2, 1.2, 2.0, 0.05); g.rotateZ(0.42); g.translate(7.8, 3.6, 0); g.rotateY(a); L0.push(g); }
    L0.push(lumpy(T, 1, 0, 6.2, 0, 9, 3.3, 2.1, 3.3, 0.05), lumpy(T, 1, 0, 1.0, 0, 7, 2.4, 2.6, 2.4, 0.04), lumpy(T, 1, 0, -3.6, 0, 5, 2.2, 1.8, 2.2, 0.05));
    return paintGeo(T, merge(T, L0), COL.pz);
  }
  // PDB повърхност: сваряване на върховете + Таубин (λ/μ, без свиване) → гладка, индексирана, с гладки нормали
  function smoothMol(T, g, it) {
    const p = g.attributes.position, c = g.attributes.color, n = p.count, key = new Map(), id = new Int32Array(n), U = [], C = [];
    for (let i = 0; i < n; i++) { const k = Math.round(p.getX(i) * 40) + "," + Math.round(p.getY(i) * 40) + "," + Math.round(p.getZ(i) * 40); let j = key.get(k);
      if (j == null) { j = U.length / 3; key.set(k, j); U.push(p.getX(i), p.getY(i), p.getZ(i)); if (c) C.push(c.getX(i), c.getY(i), c.getZ(i)); } id[i] = j; }
    const m = U.length / 3, I0 = g.index ? g.index.array : null, nT = I0 ? I0.length : n, J = [], nb = [];
    for (let v = 0; v < m; v++) nb.push([]);
    const link = (a, b) => { if (nb[a].indexOf(b) < 0) nb[a].push(b); };
    for (let f = 0; f < nT; f += 3) { const a = id[I0 ? I0[f] : f], b = id[I0 ? I0[f + 1] : f + 1], d = id[I0 ? I0[f + 2] : f + 2]; if (a === b || b === d || a === d) continue; J.push(a, b, d); link(a, b); link(a, d); link(b, a); link(b, d); link(d, a); link(d, b); }
    const Q = new Float32Array(U), D = new Float32Array(m * 3);
    for (let s = 0; s < it * 2; s++) { const lam = s % 2 ? -0.53 : 0.5;
      for (let v = 0; v < m; v++) { const L0 = nb[v], k = L0.length; let x = 0, y = 0, z = 0; for (let q = 0; q < k; q++) { const u = L0[q]; x += Q[3 * u]; y += Q[3 * u + 1]; z += Q[3 * u + 2]; }
        if (k) { D[3 * v] = x / k - Q[3 * v]; D[3 * v + 1] = y / k - Q[3 * v + 1]; D[3 * v + 2] = z / k - Q[3 * v + 2]; } else D[3 * v] = D[3 * v + 1] = D[3 * v + 2] = 0; }
      for (let k = 0; k < m * 3; k++) Q[k] += lam * D[k]; }
    const o = new T.BufferGeometry(); o.setAttribute("position", new T.BufferAttribute(Q, 3)); if (c) o.setAttribute("color", new T.Float32BufferAttribute(C, 3)); o.setIndex(J); o.computeVertexNormals(); g.dispose(); return o;
  }
  // завърта тримера така, че лопатите да сочат 90°, 210°, 330° (една назад, две напред-встрани) — цялото „витло“ се вижда отгоре
  function alignTri(T, list) {
    let sc = 0, ss = 0; list.forEach(g => { const p = g.attributes.position; for (let i = 0; i < p.count; i++) { const x = p.getX(i) - 0.1, z = p.getZ(i), r = Math.hypot(x, z); if (r < 6 || r > 12) continue; const f = Math.atan2(-z, x); sc += Math.cos(3 * f); ss += Math.sin(3 * f); } });
    if (Math.hypot(sc, ss) < 1e-6) return; const a = Math.PI / 2 - Math.atan2(ss, sc) / 3; list.forEach(g => g.rotateY(a));
  }
  function buildEnd(ctx, T, G) {
    const g = lvl(ctx, G, "end", ES), real = ctx.real, lo = ctx.low, k = lo ? 0.55 : 1, V = (x, y, z) => new T.Vector3(x, y, z);
    const U = ctx.eU = { uH: { value: lin(T, COL.mem) }, uTl: { value: lin(T, COL.memT) }, uAc: { value: lin(T, COL.imp) }, uAP: { value: -99 }, uAPa: { value: 0 }, uFl: { value: 0 }, uC0: { value: new T.Vector2(PZ[0][0], PZ[0][1]) }, uC1: { value: new T.Vector2(PZ[1][0], PZ[1][1]) } };
    const mem = new T.Mesh(sheetGeo(T, domeF, -46, 48, -26, 6.5, lo ? 64 : 104, lo ? 26 : 40, 4.0), memMat(T, real, U)); mem.renderOrder = 1; g.add(mem);   // разрез през оста на първия Piezo mem.renderOrder = 1; g.add(mem);
    // Piezo: PDB в реалистичен режим, схематичен иначе; лопатите следват купола, отварянето го сплесква
    ctx.pzM = []; const pzU = { uFl: U.uFl };
    const mkPz = (geo, x, z, sc) => { const mt = molM(T, real, { emissive: lin(T, COL.pz), emissiveIntensity: 0.05, roughness: 0.37, clearcoat: 0.6, clearcoatRoughness: 0.3 }); mt.onBeforeCompile = sh => { Object.assign(sh.uniforms, pzU);
        sh.vertexShader = sh.vertexShader.replace("#include <common>", "#include <common>\nuniform float uFl;").replace("#include <begin_vertex>", "#include <begin_vertex>\ntransformed.y+=uFl*2.2*(1.0-smoothstep(3.5,12.0,length(position.xz-vec2(0.1,0.0))));"); };
      const m = new T.Mesh(geo, mt); m.position.set(x - 0.1, 0, z); m.scale.setScalar(sc || 1); m.renderOrder = 2; g.add(m); ctx.pzM.push(mt); return m; };
    const fb = PZ.map(([x, z]) => mkPz(piezoFallback(T), x, z));
    const nf = new T.Mesh(paintGeo(T, lumpy(T, 1, 0, 0, 0, 11, 5.6, 4.4, 5.6, 0.05), COL.pz), molM(T, real, { emissive: lin(T, COL.pz), emissiveIntensity: 0.05, roughness: 0.46, clearcoat: 0.2, clearcoatRoughness: 0.5 })); nf.position.set(NAVP[0], MY - 0.6, NAVP[1]); nf.renderOrder = 2; g.add(nf); ctx.navM = nf.material;
    if (real) {
      Promise.all(["a", "b", "c"].map(c => ld(ctx, T, "m/mol/piezo_" + c + ".txt"))).then(gs => { if (ctx.dead || gs.some(x => !x)) return;
        const sh = [0.82, 0.8, 0.78]; const sm = gs.map((x, j) => recolor(T, smoothMol(T, x, ctx.low ? 8 : 14), COL.pz, sh[j])); alignTri(T, sm); const mg = smoothMol(T, mergeColor(T, sm), ctx.low ? 3 : 5);
        PZ.forEach(([x, z], j) => { fb[j].visible = false; mkPz(mg, x, z); }); }).catch(e => { if (!ctx.dead) console.warn("baro-3d: piezo", e && e.message); });
      ld(ctx, T, "m/mol/cm_nav_x.txt").then(x => { if (!x || ctx.dead) return; x = recolor(T, smoothMol(T, x, ctx.low ? 3 : 5), COL.pz, 0.82); const m = new T.Mesh(x, ctx.navM); m.position.set(NAVP[0] - 0.2, MY, NAVP[1]); m.renderOrder = 2; g.add(m); nf.visible = false; }).catch(() => {});
    }
    // йони: Na⁺ (много отвън) и Ca²⁺ през порите на Piezo; Na⁺ през Nav при всеки АП
    const ion = (hex, n) => pool(T, g, new T.SphereGeometry(1, 12, 9), physMat(T, hex, { roughness: 0.35, emissive: lin(T, hex), emissiveIntensity: 0.1 }, real), n, 3);
    ctx.ep = { na: ion(COL.na, Math.round(150 * k)), ca: ion(COL.ca, Math.round(40 * k)) };
    const R0 = RNG(31), pzPaths = [];
    PZ.forEach(([x, z], j) => { for (let q = 0; q < 6; q++) { const a = q * 1.047 + R0(), r = 4 + 6 * R0(), b = a + 2.1;
      pzPaths.push(mkPath(T, [V(x + r * Math.cos(a), 17 + 4 * R0(), z + r * Math.sin(a)), V(x + 4.2 * Math.cos(a), 9.5, z + 4.2 * Math.sin(a)), V(x + 3.0 * Math.cos(a), 4.6, z + 3.0 * Math.sin(a)), V(x + 0.4 * Math.cos(b), 1.2, z + 0.4 * Math.sin(b)), V(x + 0.8 * Math.cos(b), -4.0, z + 0.8 * Math.sin(b)), V(x + 9 * R0() - 4.5, -12, z + 9 * R0() - 4.5)], 40)); } });
    ctx.pz1 = pzPaths.slice(0, 6); ctx.pz2 = pzPaths.slice(6);
    const navPaths = []; for (let q = 0; q < 4; q++) { const a = q * 1.57 + 0.5; navPaths.push(mkPath(T, [V(NAVP[0] + 6 * Math.cos(a), 15, NAVP[1] + 6 * Math.sin(a)), V(NAVP[0] + 1.2 * Math.cos(a), MY + 3.5, NAVP[1] + 1.2 * Math.sin(a)), V(NAVP[0], MY, NAVP[1]), V(NAVP[0] + 6 * Math.cos(a + 2), -6, NAVP[1] + 6 * Math.sin(a + 2))], 30)); }
    ctx.eS = { na1: stream(ctx.ep.na, ctx.pz1, Math.round(36 * k), { size: 0.55, jit: 0.4, seed: 41, fade: 0.08 }), na2: stream(ctx.ep.na, ctx.pz2, Math.round(20 * k), { size: 0.55, jit: 0.4, seed: 42, fade: 0.08 }),
      ca1: stream(ctx.ep.ca, ctx.pz1, Math.round(14 * k), { size: 0.55, jit: 0.4, seed: 43, fade: 0.08 }), ca2: stream(ctx.ep.ca, ctx.pz2, Math.round(8 * k), { size: 0.55, jit: 0.4, seed: 44, fade: 0.08 }),
      nav: stream(ctx.ep.na, navPaths, Math.round(16 * k), { size: 0.55, jit: 0.5, seed: 45, fade: 0.08 }) };
    // фонов Na⁺ отвън (висока концентрация), бавно дрейфира
    const NB = Math.round(46 * k), bg = new Float32Array(NB * 4); for (let q = 0; q < NB; q++) { bg[4 * q] = -42 + 86 * R0(); bg[4 * q + 1] = 11 + 12 * R0(); bg[4 * q + 2] = -24 + 32 * R0(); bg[4 * q + 3] = R0() * 6.28; } ctx.naBg = bg;
    ctx.apAcc = 0; ctx.apT = 9;
    ctx.eA = { pz: V(PZ[0][0] + 2, 9.5, PZ[0][1] - 8), na: V(-12, 16, -6), mem: V(-26, MY - 1, 6.5), ap: V(NAVP[0] - 12, MY - 2.5, 6.5) };
    const sc = scaleBar(T, 10, "10 nm", 3.2); if (sc) { sc.position.set(26, -12, 2); g.add(sc); }
  }
  function mergeColor(T, list) {
    let n = 0; const gs = list.map(g => { const q = g.index ? g.toNonIndexed() : g; n += q.attributes.position.count; return q; });
    const P = new Float32Array(n * 3), N = new Float32Array(n * 3), C = new Float32Array(n * 3); let o = 0;
    gs.forEach((q, i) => { P.set(q.attributes.position.array, o * 3); N.set(q.attributes.normal.array, o * 3); C.set(q.attributes.color.array, o * 3); o += q.attributes.position.count; if (q !== list[i]) q.dispose(); list[i].dispose(); });
    const g = new T.BufferGeometry(); g.setAttribute("position", new T.BufferAttribute(P, 3)); g.setAttribute("normal", new T.BufferAttribute(N, 3)); g.setAttribute("color", new T.BufferAttribute(C, 3)); return g;
  }
  function updEnd(ctx, S, dt, t) {
    const U = ctx.eU, op = clamp(S.piezo / 100, 0, 1), b = beat(ctx.hph);
    U.uFl.value += (op * (0.75 + 0.25 * b) - U.uFl.value) * Math.min(1, dt * 6);
    ctx.pzM.forEach(m => { m.emissiveIntensity = 0.05 + 0.55 * op; });
    // АП: честота ∝ fCS (забавена ×10 за окото); вълна от Piezo към Nav
    ctx.apAcc += dt * S.fCS / 10; if (ctx.apAcc >= 1) { ctx.apAcc -= Math.floor(ctx.apAcc); ctx.apT = 0; } ctx.apT += dt;
    const xa = -44 + 260 * ctx.apT; U.uAP.value = xa; U.uAPa.value = ctx.apT < 0.4 ? 1 : 0;
    const nv = U.uAPa.value * Math.exp(-Math.pow((xa - NAVP[0]) / 9, 2)); ctx.navM.emissiveIntensity = 0.06 + 0.9 * nv;
    const fl = 0.07 * (0.4 + op);
    runS(ctx.eS.na1, ctx.eS.na1.n * op, fl, dt, t); runS(ctx.eS.na2, ctx.eS.na2.n * op, fl, dt, t);
    runS(ctx.eS.ca1, ctx.eS.ca1.n * op, fl * 0.8, dt, t); runS(ctx.eS.ca2, ctx.eS.ca2.n * op, fl * 0.8, dt, t);
    runS(ctx.eS.nav, ctx.eS.nav.n * clamp(nv * 1.6, 0, 1), 0.35, dt, t);
    const bg = ctx.naBg, P = ctx.ep.na, v = _v[2]; for (let q = 0; q < bg.length / 4; q++) { const a = bg[4 * q + 3] + t * 0.3; v.set(bg[4 * q] + 1.5 * Math.sin(a), bg[4 * q + 1] + 1.2 * Math.cos(a * 1.3), bg[4 * q + 2] + 1.5 * Math.sin(a * 0.7)); put(P, v, 0.55, null); }
    endP(ctx.ep.na); endP(ctx.ep.ca);
  }

  // =====================================================================================
  // НИВО 4: ПРОДЪЛГОВАТ МОЗЪК (1 ед. = 1 cm; рострално +y, вентрално +z, лявата страна x > 0)
  // =====================================================================================
  const MS = 1.6, MOFF = -1.45;
  function stemGeo(T, ny, na) {
    const y0 = -1.4, y1 = 5.3, P = [], A = [], I = [];
    for (let j = 0; j <= ny; j++) { const y = y0 + (y1 - y0) * j / ny, pn = sstep(2.7, 3.4, y) * (1 - sstep(4.9, 5.6, y)), md = sstep(-0.6, 0.6, y);
      const a = 0.5 + 0.42 * md + 0.32 * pn, b = 0.4 + 0.24 * md + 0.38 * pn, zc = 0.42 * pn;
      for (let i = 0; i <= na; i++) { const f = i / na * Math.PI * 2, c = Math.cos(f), s = Math.sin(f), sp = (v, e) => Math.sign(v) * Math.pow(Math.abs(v), e);
        let x = a * sp(c, 0.8), z = zc + b * sp(s, 0.8);
        const ol = md * (1 - sstep(2.2, 2.8, y)) * sstep(0.5, 1.0, y) * Math.exp(-Math.pow((Math.abs(c) - 0.62) / 0.16, 2)) * Math.max(0, s) * 0.2;
        const py = (1 - pn) * md * Math.exp(-Math.pow((Math.abs(c) - 0.24) / 0.12, 2)) * Math.max(0, s) * 0.09;
        const fis = -0.05 * Math.exp(-Math.pow(c / 0.05, 2)) * Math.max(0, s);
        const v4 = -0.32 * sstep(1.6, 2.5, y) * (1 - sstep(4.6, 5.3, y)) * Math.exp(-Math.pow(c / 0.42, 2)) * Math.max(0, -s);
        const rr = 1 + ol + py + fis + v4; x *= rr; z = zc + (z - zc) * rr;
        P.push(x, y, z); A.push(y); } }
    for (let j = 0; j < ny; j++) for (let i = 0; i < na; i++) { const a = j * (na + 1) + i, b = a + na + 1; I.push(a, b, a + 1, b, b + 1, a + 1); }
    const g = new T.BufferGeometry(); g.setAttribute("position", new T.Float32BufferAttribute(P, 3)); g.setIndex(I); g.computeVertexNormals(); return g;
  }
  function buildMed(ctx, T, G) {
    const g = lvl(ctx, G, "med", MS), real = ctx.real, lo = ctx.low, V = (x, y, z) => new T.Vector3(x, y, z);
    const m0 = new T.Group(); m0.position.y = MOFF; g.add(m0); ctx.m0 = m0;
    const old = new T.Group(); old.visible = false; m0.add(old); ctx.mOld = old;   // резервна процедурна сцена (ако атласът липсва)
    const sh = new T.Mesh(stemGeo(T, lo ? 60 : 90, lo ? 48 : 72), tissueMat(T, COL.stem, real, { roughness: 0.55, clearcoat: real ? 0.4 : 0, clearcoatRoughness: 0.35, envMapIntensity: 0.35 }, { mot: 0.1, ms: 4, fres: [0.24, 0.7], front: true, fade: [-1.4, -0.9, 4.9, 5.3] }));
    sh.renderOrder = 4; old.add(sh);
    // ядра (двустранно; пътищата — само отляво, към камерата)
    const NUC = { nts: [0.27, 1.45, -0.4, 0.15, 0.95, 0.13, COL.nts], cvlm: [0.62, 0.9, 0.2, 0.15, 0.34, 0.13, COL.cvlm], rvlm: [0.62, 2.35, 0.26, 0.16, 0.34, 0.14, COL.rvlm], amb: [0.53, 1.65, 0.0, 0.075, 0.78, 0.075, COL.amb] };
    ctx.nucM = {};
    Object.keys(NUC).forEach((key, j) => { const [x, y, z, sx, sy, sz, c] = NUC[key];
      const mt = physMat(T, 0, { roughness: 0.6, emissive: lin(T, c), emissiveIntensity: 0.22, clearcoat: real ? 0.15 : 0, clearcoatRoughness: 0.55 }, real); mt.color.copy(lin(T, COL.stem)).lerp(lin(T, c), 0.44); ctx.nucM[key] = mt;
      [-1, 1].forEach(s => { const m = new T.Mesh(lumpy(T, 1, 0, 0, 0, 3 + j * 2 + s, sx, sy, sz, 0.12, lo ? 14 : 18), mt); m.position.set(s * x, y, z); m.renderOrder = 1; old.add(m); }); });
    const NU = ctx.mU = { aff: nU(), n2c: nU(), c2r: nU(), r2s: nU(), n2a: nU(), a2v: nU() };
    const fib = (pts, r, hex, U0) => { const m = new T.Mesh(tubeG(T, pts.map(p => V(p[0], p[1], p[2])), r, 40, 6), nerveMat(T, hex, real, U0)); m.renderOrder = 2; old.add(m); return m; };
    fib([[2.9, 0.75, 0.3], [1.7, 1.2, 0.08], [0.92, 1.5, -0.05], [0.5, 1.55, -0.32], [0.3, 1.3, -0.42]], 0.045, COL.nts, NU.aff);
    fib([[2.9, 1.65, 0.35], [1.7, 1.95, 0.12], [0.92, 2.05, -0.05], [0.5, 1.9, -0.32], [0.3, 1.7, -0.42]], 0.04, COL.nts, NU.aff);
    fib([[0.3, 1.0, -0.4], [0.47, 0.95, -0.12], [0.6, 0.9, 0.12]], 0.03, COL.nts, NU.n2c);
    fib([[0.63, 1.1, 0.22], [0.7, 1.7, 0.27], [0.63, 2.15, 0.27]], 0.03, COL.cvlm, NU.c2r);
    fib([[0.66, 2.3, 0.2], [0.76, 1.6, 0.12], [0.6, 0.3, 0.02], [0.4, -0.6, -0.04], [0.36, -1.35, -0.04]], 0.035, COL.rvlm, NU.r2s);
    fib([[0.3, 1.75, -0.4], [0.44, 1.8, -0.2], [0.53, 1.75, -0.03]], 0.03, COL.nts, NU.n2a);
    fib([[0.55, 1.55, 0.02], [0.86, 1.4, 0.02], [1.7, 1.12, 0.2], [2.9, 0.62, 0.38]], 0.04, COL.amb, NU.a2v);
    ctx.mA = { nts: V(0.3, 2.45, -0.5), cvlm: V(0.78, 0.75, 0.3), rvlm: V(0.8, 2.5, 0.35), amb: V(0.62, 1.45, 0.05) };
    const sc = scaleBar(T, 1, "1 cm", 0.3); if (sc) { sc.position.set(1.6, -1.2, 0.6); old.add(sc); }
    arcLoad().then(A => { if (!ctx.dead) buildArcMed(ctx, T, A); }).catch(e => { if (ctx.dead) return; console.warn("baro-3d: ствол от атласа", e && e.message); old.visible = true; });
  }
  function updMed(ctx, S, dt, t) {
    const NU = ctx.mU, a = x => 2.4 * Math.sqrt(clamp(x / 50, 0, 2));
    fire(NU.aff, S.fb / 12, 1.2, dt, a(S.fb)); fire(NU.n2c, S.nts / 12, 0.7, dt, a(S.nts)); fire(NU.n2a, S.nts / 12, 0.7, dt, a(S.nts));
    fire(NU.c2r, S.cvlm / 12, 0.7, dt, a(S.cvlm)); fire(NU.r2s, S.rvlm / 8, 1.4, dt, a(S.rvlm * 1.6)); fire(NU.a2v, S.amb / 12, 1.2, dt, a(S.amb));
    const M = ctx.nucM, p = 0.85 + 0.15 * Math.sin(t * 6);
    M.nts.emissiveIntensity = 0.07 + 0.55 * clamp(S.nts / 55, 0, 1.4) * p; M.cvlm.emissiveIntensity = 0.07 + 0.55 * clamp(S.cvlm / 55, 0, 1.4) * p;
    M.rvlm.emissiveIntensity = 0.07 + 0.68 * clamp(S.rvlm / 32, 0, 1.5) * p; M.amb.emissiveIntensity = 0.07 + 0.55 * clamp(S.amb / 55, 0, 1.4) * p;
    if (ctx.capU) ctx.capU.uN.value.set(0.62 * clamp(S.nts / 55, 0, 1.4) * p, 0.62 * clamp(S.cvlm / 55, 0, 1.4) * p, 0.62 * clamp(S.amb / 55, 0, 1.4) * p, 0);
  }
  // ---------- ствол от атласа (loadArcBin: medulla + pons + горен cordC; м → cm; разрез на нивото на оливите) ----------
  const ARC_Y = 0.7684, ARC_Z = -0.00625, ARC_CX = [[0.726, -0.0047], [0.744, -0.0032], [0.752, -0.0021], [0.76, -0.0012], [0.768, -0.001], [0.78, -0.0009], [0.792, -0.0004], [0.806, 0], [0.822, 0.0004]];
  function arcCx(y) { const C = ARC_CX; if (y <= C[0][0]) return C[0][1]; for (let k = 1; k < C.length; k++) if (y <= C[k][0]) return C[k - 1][1] + (C[k][1] - C[k - 1][1]) * (y - C[k - 1][0]) / (C[k][0] - C[k - 1][0]); return C[C.length - 1][1]; }
  function arcLoad() {
    try { if (window.__ARC) return Promise.resolve(window.__ARC); if (typeof loadArcBin !== "function") return Promise.reject(new Error("loadArcBin")); if (document.querySelector("#arcbin")) return Promise.resolve(loadArcBin()); } catch (e) { return Promise.reject(e); }   // querySelector: getElementById тук прави синхронна заявка за файла
    if (!window.fetch) return Promise.reject(new Error("fetch"));
    return (window.L3 ? L3.track : p => p)(fetch("m/arcbin.txt").then(r => (r.ok ? r.text() : Promise.reject(new Error("arcbin " + r.status))))).then(s => {
      if (window.__ARC) return window.__ARC;
      if (!document.querySelector("#arcbin")) { const el = document.createElement("script"); el.type = "text/plain"; el.id = "arcbin"; el.textContent = s; document.body.appendChild(el); }
      return loadArcBin();
    });
  }
  // група от атласа → индексирана геометрия (1 ед. = 1 cm; рострално +y, вентрално +z, ляво +x); средната линия се изправя; groove = дъно на IV вентрикул
  function arcGeo(T, A, name, y0, groove) {
    const G0 = A[name]; if (!G0 || !G0.P) throw new Error("arc " + name);
    const P = G0.P, I = G0.I, n = P.length / 3, map = new Int32Array(n).fill(-1), Q = [];
    for (let i = 0; i < n; i++) { const y = P[3 * i + 1]; if (y < y0) continue; map[i] = Q.length / 3;
      const X = (P[3 * i] - arcCx(y)) * 100, Y = (y - ARC_Y) * 100; let Z = (P[3 * i + 2] - ARC_Z) * 100;
      if (groove && Z < -0.1) Z += 0.22 * sstep(-0.75, -0.15, Y) * (1 - sstep(1.0, 1.4, Y)) * clamp((-Z - 0.1) / 0.55, 0, 1) * Math.exp(-Math.pow(X / 0.42, 2));
      Q.push(X, Y, Z); }
    const J = []; for (let f = 0; f < I.length; f += 3) { const a = map[I[f]], b = map[I[f + 1]], c = map[I[f + 2]]; if (a >= 0 && b >= 0 && c >= 0) J.push(a, b, c); }
    const g = new T.BufferGeometry(); g.setAttribute("position", new T.Float32BufferAttribute(Q, 3)); g.setIndex(J); g.computeVertexNormals();
    const N = g.attributes.normal.array; let sd = 0; for (let i = 0; i < Q.length; i += 3) sd += N[i] * Q[i] + N[i + 2] * Q[i + 2];
    if (sd < 0) { for (let f = 0; f < J.length; f += 3) { const t = J[f + 1]; J[f + 1] = J[f + 2]; J[f + 2] = t; } g.setIndex(J); g.computeVertexNormals(); }   // нормали навън
    return g;
  }
  // срязване с равнината y = y0 → [под, над] (без индекси; нормалите се интерполират); cut ← точките на сечението (x, z)
  function splitY(T, g, y0, cut) {
    const P = g.attributes.position.array, N = g.attributes.normal.array, I = g.index.array, O = [[], []], ON = [[], []];
    const pv = i => [[P[3 * i], P[3 * i + 1], P[3 * i + 2]], [N[3 * i], N[3 * i + 1], N[3 * i + 2]]];
    const mid = (i, j) => { const w = (y0 - P[3 * i + 1]) / (P[3 * j + 1] - P[3 * i + 1]), r = [0, y0, 0], m = [0, 0, 0];
      for (let c = 0; c < 3; c++) { if (c !== 1) r[c] = P[3 * i + c] + (P[3 * j + c] - P[3 * i + c]) * w; m[c] = N[3 * i + c] + (N[3 * j + c] - N[3 * i + c]) * w; }
      const l = Math.hypot(m[0], m[1], m[2]) || 1; return [r, [m[0] / l, m[1] / l, m[2] / l]]; };
    const emit = (k, v) => { O[k].push(v[0][0], v[0][1], v[0][2]); ON[k].push(v[1][0], v[1][1], v[1][2]); };
    for (let f = 0; f < I.length; f += 3) {
      const t = [I[f], I[f + 1], I[f + 2]], b = t.map(i => P[3 * i + 1] < y0), nb = b[0] + b[1] + b[2];
      if (nb === 3 || nb === 0) { t.forEach(i => emit(nb === 3 ? 0 : 1, pv(i))); continue; }
      for (let k = 0; k < 2; k++) { const poly = [];
        for (let e = 0; e < 3; e++) { const ii = b[e] === (k === 0), jj = b[(e + 1) % 3] === (k === 0);
          if (ii) poly.push(pv(t[e]));
          if (ii !== jj) { const q = mid(t[e], t[(e + 1) % 3]); poly.push(q); if (k === 0) cut.push(q[0][0], q[0][2]); } }
        for (let e = 1; e + 1 < poly.length; e++) { emit(k, poly[0]); emit(k, poly[e]); emit(k, poly[e + 1]); } } }
    return O.map((p, k) => { const q = new T.BufferGeometry(); q.setAttribute("position", new T.Float32BufferAttribute(p, 3)); q.setAttribute("normal", new T.Float32BufferAttribute(ON[k], 3)); return q; });
  }
  function capGeo(T, cut) { // сечението: звездообразен контур около центъра → концентрични пръстени (нормала +y)
    const n0 = cut.length / 2; let cx = 0, cz = 0; for (let i = 0; i < n0; i++) { cx += cut[2 * i]; cz += cut[2 * i + 1]; } cx /= n0; cz /= n0;
    const pts = []; for (let i = 0; i < n0; i++) pts.push([Math.atan2(cut[2 * i + 1] - cz, cut[2 * i] - cx), cut[2 * i], cut[2 * i + 1]]);
    pts.sort((a, b) => a[0] - b[0]); const R = []; pts.forEach(p => { const q = R[R.length - 1]; if (!q || Math.hypot(p[1] - q[1], p[2] - q[2]) > 0.006) R.push(p); });
    const F = [0.3, 0.6, 0.85, 1], m = R.length, Pp = [cx, 0, cz], Nn = [0, 1, 0], I = [];
    F.forEach(f => R.forEach(p => { Pp.push(cx + (p[1] - cx) * f, 0, cz + (p[2] - cz) * f); Nn.push(0, 1, 0); }));
    for (let k = 0; k < m; k++) I.push(0, 1 + (k + 1) % m, 1 + k);
    for (let r = 0; r < F.length - 1; r++) for (let k = 0; k < m; k++) { const a = 1 + r * m + k, b = 1 + r * m + (k + 1) % m; I.push(a, b, b + m, a, b + m, a + m); }
    const g = new T.BufferGeometry(); g.setAttribute("position", new T.Float32BufferAttribute(Pp, 3)); g.setAttribute("normal", new T.Float32BufferAttribute(Nn, 3)); g.setIndex(I); return g;
  }
  // разрезна повърхност: бяло вещество, сиво (дорзално ядрено поле, ретикуларна формация, нагъната долна олива) и срезовете на ядрата (светят ∝ активност)
  const CAPN = { nts: [0.27, -0.47, 0.1, 0.075], cvlm: [0.6, 0.17, 0.1, 0.08], amb: [0.5, -0.03, 0.055, 0.055] };
  function capMat(T, real, U) {
    const m = physMat(T, 0xffffff, { roughness: 0.6, clearcoat: real ? 0.3 : 0, clearcoatRoughness: 0.45, envMapIntensity: 0.3 }, real);
    m.customProgramCacheKey = () => "baroCap";
    const el = (k, s) => { const c = CAPN[k]; return `(1.0-smoothstep(${s},1.0,length((p-vec2(${c[0].toFixed(3)},${c[1].toFixed(3)}))/vec2(${c[2].toFixed(3)},${c[3].toFixed(3)}))))`; };
    m.onBeforeCompile = sh => { Object.assign(sh.uniforms, U);
      sh.vertexShader = sh.vertexShader.replace("#include <common>", "#include <common>\nvarying vec3 vOP;").replace("#include <begin_vertex>", "#include <begin_vertex>\nvOP=position;");
      sh.fragmentShader = sh.fragmentShader.replace("#include <common>", "#include <common>\nvarying vec3 vOP;uniform vec4 uN;uniform vec3 uWm,uGm,uCn,uCc,uCa;")
        .replace("#include <color_fragment>", `#include <color_fragment>
vec3 nucW=vec3(0.0);{vec2 p=vec2(abs(vOP.x),vOP.z);
 float g1=1.0-smoothstep(0.55,1.0,length((p-vec2(0.2,-0.43))/vec2(0.42,0.2)));
 float g2=1.0-smoothstep(0.4,1.0,length((p-vec2(0.36,-0.1))/vec2(0.33,0.27)));
 vec2 q=(p-vec2(0.47,0.4))/vec2(0.21,0.13);float rq=length(q),aq=atan(q.y,q.x),rr=rq+0.1*sin(aq*7.0);
 float g3=0.8*smoothstep(0.66,0.74,rr)*(1.0-smoothstep(0.84,0.92,rr))*(1.0-smoothstep(0.3,0.7,-q.x/max(rq,0.001)));
 float nz=sin(dot(vOP.xz,vec2(37.0,23.0)))*sin(dot(vOP.xz,vec2(-19.0,41.0)));
 vec3 c=mix(uWm,uGm,clamp(max(max(0.8*g1,0.55*g2),g3),0.0,1.0))*(0.97+0.05*nz);
 nucW=vec3(${el("nts", 0.6)},${el("cvlm", 0.6)},${el("amb", 0.55)});
 c=mix(c,uCn,0.6*nucW.x);c=mix(c,uCc,0.6*nucW.y);c=mix(c,uCa,0.6*nucW.z);diffuseColor.rgb=c;}`)
        .replace("#include <emissivemap_fragment>", "#include <emissivemap_fragment>\ntotalEmissiveRadiance+=uCn*nucW.x*uN.x+uCc*nucW.y*uN.y+uCa*nucW.z*uN.z;");
    };
    return m;
  }
  function buildArcMed(ctx, T, A) {
    const real = ctx.real, V = (x, y, z) => new T.Vector3(x, y, z), g = new T.Group(); g.position.y = -MOFF;
    const med = arcGeo(T, A, "medulla", 0, true), pons = arcGeo(T, A, "pons", 0, false), cord = arcGeo(T, A, "cordC", 0.738, false);
    const cut = [], mp = splitY(T, med, 0, cut); med.dispose(); if (cut.length < 40) throw new Error("arc cut");
    const tO = { roughness: 0.5, clearcoat: real ? 0.35 : 0, clearcoatRoughness: 0.4, envMapIntensity: 0.35 };
    const opM = tissueMat(T, COL.stem, real, tO, { mot: 0.06, ms: 5, fade: [-3.0, -2.3, 99, 100] });
    const ghM = tissueMat(T, COL.stem, real, tO, { mot: 0.05, ms: 5, fres: [0.04, 0.36], front: true, fade: [-99, -98, 3.0, 4.4] });
    [[mp[0], opM, 1], [cord, opM, 1], [mp[1], ghM, 6], [pons, ghM, 6]].forEach(([q, mt, ro]) => { const m = new T.Mesh(q, mt); m.renderOrder = ro; g.add(m); });
    // разрезът на нивото на оливите
    const U = ctx.capU = { uN: { value: new T.Vector4() }, uWm: { value: lin(T, 0xb4979e) }, uGm: { value: lin(T, 0x7a5560) }, uCn: { value: lin(T, COL.nts) }, uCc: { value: lin(T, COL.cvlm) }, uCa: { value: lin(T, COL.amb) } };
    const cap = new T.Mesh(capGeo(T, cut), capMat(T, real, U)); cap.renderOrder = 0; g.add(cap);
    // ядрата като колони (рострокаудално): NTS и n. ambiguus пресичат разреза; RVLM е краниално над него, CVLM — каудално под него (личи срезът му)
    const NUC = { nts: [0.27, 0.28, -0.47, 0.095, 0.32, 0.07], cvlm: [0.6, -0.3, 0.17, 0.1, 0.28, 0.08], rvlm: [0.6, 0.47, 0.17, 0.105, 0.27, 0.085], amb: [0.5, 0.38, -0.03, 0.05, 0.42, 0.05] }, nucM = {};
    Object.keys(NUC).forEach((key, j) => { const [x, y, z, sx, sy, sz] = NUC[key], c = COL[key];
      const mt = physMat(T, 0, { roughness: 0.7, emissive: lin(T, c), emissiveIntensity: 0.22, clearcoat: real ? 0.12 : 0, clearcoatRoughness: 0.58 }, real); mt.color.copy(lin(T, COL.stem)).lerp(lin(T, c), 0.42); nucM[key] = mt;
      [-1, 1].forEach(s => { const q = lumpy(T, 1, s * x, y - sy * 0.2, z, 7 + j * 3 + (s > 0 ? 1 : 0), sx, sy * 0.68, sz, 0.07, ctx.low ? 14 : 18); const m = new T.Mesh(q, mt); m.renderOrder = 1; g.add(m); }); });
    // пътища (само отляво, към камерата): аференти IX/X влизат латерално (ретрооливарно) → tractus solitarius → NTS; NTS → CVLM ⊣ RVLM → гръбначен мозък; NTS → n. ambiguus → вагус
    const NU = ctx.mU, fib = (pts, r, hex, U0) => { const m = new T.Mesh(tubeG(T, pts.map(p => V(p[0], p[1], p[2])), r, 48, 6), nerveMat(T, hex, real, U0)); m.renderOrder = 2; g.add(m); return m; };
    fib([[2.6, 0.32, -0.02], [1.6, 0.12, -0.2], [0.98, 0.035, -0.3], [0.7, 0.03, -0.34], [0.46, 0.03, -0.42], [0.3, 0.03, -0.47]], 0.034, COL.nts, NU.aff);
    fib([[2.6, 1.15, 0.05], [1.6, 0.82, -0.14], [0.98, 0.52, -0.27], [0.7, 0.44, -0.34], [0.46, 0.4, -0.42], [0.3, 0.36, -0.47]], 0.034, COL.nts, NU.aff);
    fib([[0.24, 0.028, -0.39], [0.32, 0.028, -0.16], [0.45, 0.028, 0.06], [0.56, 0.028, 0.13]], 0.026, COL.nts, NU.n2c);
    fib([[0.64, 0.02, 0.2], [0.67, 0.12, 0.21], [0.63, 0.24, 0.19]], 0.026, COL.cvlm, NU.c2r);
    fib([[0.68, 0.42, 0.12], [0.74, 0.25, 0.04], [0.72, 0.02, -0.01], [0.64, -0.8, -0.03], [0.56, -2.0, -0.05]], 0.03, COL.rvlm, NU.r2s);
    fib([[0.32, 0.2, -0.43], [0.41, 0.2, -0.22], [0.5, 0.2, -0.05]], 0.026, COL.nts, NU.n2a);
    fib([[0.52, 0.1, -0.02], [0.66, 0.12, -0.15], [0.86, 0.15, -0.3], [1.6, 0.16, -0.12], [2.6, -0.02, 0.12]], 0.034, COL.amb, NU.a2v);
    const sc = scaleBar(T, 1, "1 cm", 0.3); if (sc) { sc.position.set(-1.3, -0.9, 1.0); g.add(sc); }
    const o = -MOFF; ctx.mA = { nts: V(0.22, 0.72 + o, -0.52), cvlm: V(0.72, 0.0 + o, 0.42), rvlm: V(0.7, 0.82 + o, 0.3), amb: V(1.05, 0.2 + o, -0.28) };
    ctx.nucM = nucM; ctx.mOld.visible = false; ctx.m0.add(g); ctx.mArc = g;
  }

  // =====================================================================================
  // НИВО 5: СЪРЦЕ (hglb3 от ЕКГ, ≈5,6 ед. = 12 cm) + SA възел, вагус, симпатикус
  // =====================================================================================
  function buildHeart(ctx, T, G) {
    const g = lvl(ctx, G, "heart", 1); ctx.hgO = new T.Group(); g.add(ctx.hgO);
    ctx.hU = { vag: nU(), sym: nU() };
    const k = ctx.low ? 0.55 : 1;
    ctx.hp = { ach: pool(T, ctx.hgO, new T.SphereGeometry(1, 10, 8), pmat(T, COL.vag, { emissiveIntensity: 0.35, roughness: 0.4 }), Math.round(60 * k), 5), ne: pool(T, ctx.hgO, new T.SphereGeometry(1, 10, 8), pmat(T, COL.sym, { emissiveIntensity: 0.35, roughness: 0.4 }), Math.round(80 * k), 5) };
    if (typeof makeRealHeart !== "function") return;
    makeRealHeart(G).then(H => {
      if (ctx.dead) return; ctx.H = H; const real = ctx.real, V = (x, y, z) => new T.Vector3(x, y, z);
      if (!real && G.scene.environment) { G.scene.environment.dispose(); G.scene.environment = null; }
      H.items.forEach(it => { if (!real) { it.mesh.material.clearcoat = 0; it.mesh.material.envMapIntensity = 0.3; } });
      const bb = new T.Box3(), v = new T.Vector3(); H.items.forEach(it => { for (let j = 0; j < it.B.length; j += 3) bb.expandByPoint(v.set(it.B[j], it.B[j + 1], it.B[j + 2])); });
      const c = bb.getCenter(new T.Vector3()); ctx.hC = c; H.root.position.copy(c).multiplyScalar(-1);
      ctx.hsB = 0.115 / Math.max(1e-6, H.avC.distanceTo(H.apex)); ctx.hgB.position.set(HC[0], HC[1], HC[2]); ctx.hgB.quaternion.setFromEuler(new T.Euler(-0.1, 0, 0.36, "XYZ"));
      // влакна и SA възел в рамката на модела (hF = −център)
      const hF = new T.Group(); hF.position.copy(H.root.position); ctx.hgO.add(hF); ctx.hF = hF;
      const sgn = H.apex.x > H.avC.x ? 1 : -1, sa = H.sa ? H.sa.clone() : V(H.avC.x - sgn * 0.95, H.avC.y + 1.25, H.avC.z + 0.35);
      const out = (p, d) => { const q = p.clone().sub(c); q.y *= 0.4; return p.clone().addScaledVector(q.normalize(), d); };
      const anc = j => { const a = H.anch && H.anch[j] && H.anch[j][1]; if (!a || a[1] == null) return null; const B = H.items[a[0]].B; return V(B[a[1]], B[a[1] + 1], B[a[1] + 2]); };
      const lv = anc(2) || H.apex.clone().lerp(H.avC, 0.5), rv = anc(3) || H.apex.clone().lerp(H.avC, 0.4);
      ctx.saP = sa; const real2 = real;
      // влакната слизат отгоре (от шията) и после следват повърхността (като коронарните съдове)
      const VS0 = []; H.items.forEach(it => { for (let j = 0; j < it.B.length; j += 24) VS0.push(it.B[j], it.B[j + 1], it.B[j + 2], it.N[j], it.N[j + 1], it.N[j + 2]); });
      const near = (p, off) => { let bd = 1e9, bi = 0; for (let q = 0; q < VS0.length; q += 6) { const dx = VS0[q] - p.x, dy = VS0[q + 1] - p.y, dz = VS0[q + 2] - p.z, d = dx * dx + dy * dy + dz * dz; if (d < bd) { bd = d; bi = q; } } return V(VS0[bi] + VS0[bi + 3] * off, VS0[bi + 1] + VS0[bi + 4] * off, VS0[bi + 2] + VS0[bi + 5] * off); };
      const sp = (a, b, n, off) => { const o = []; for (let q = 0; q <= n; q++) o.push(near(a.clone().lerp(b, q / n), off)); return o; };
      const up = (p, d) => p.clone().add(V(0, d, 0));
      const vagP = [V(sa.x - 0.2, c.y + 7, sa.z - 1.1), up(near(up(sa, 1.0), 0.3), 0.5)].concat(sp(up(sa, 1.0), sa, 3, 0.07));
      const vagP2 = [V(sa.x - 0.6, c.y + 7, sa.z - 1.5), up(near(up(H.avC, 1.2), 0.3), 0.5)].concat(sp(up(H.avC, 1.2), H.avC, 4, 0.07));
      const symP = [V(sa.x + 1.0, c.y + 7, sa.z - 1.4), up(near(up(sa, 1.1), 0.35), 0.4)].concat(sp(up(sa, 1.1), sa, 3, 0.09));
      const base = near(up(H.avC, 0.5), 0.1), symL = [symP[0], up(base, 0.6)].concat(sp(base, lv, 7, 0.08)), symR = [symP[0], up(base, 0.6)].concat(sp(base, rv, 7, 0.08));
      const vm = new T.Mesh(merge(T, [tubeG(T, vagP, 0.045, 50, 6), tubeG(T, vagP2, 0.04, 50, 6)]), nerveMat(T, COL.vag, real2, ctx.hU.vag)); vm.renderOrder = 2; hF.add(vm);
      const sm = new T.Mesh(merge(T, [tubeG(T, symP, 0.045, 50, 6), tubeG(T, symL, 0.04, 70, 6), tubeG(T, symR, 0.04, 70, 6)]), nerveMat(T, COL.sym, real2, ctx.hU.sym)); sm.renderOrder = 2; hF.add(sm);
      const sam = new T.Mesh(lumpy(T, 0.2, 0, 0, 0, 4, 1.5, 0.75, 0.75, 0.12, 14), glowMat(T, COL.sa, 0.2)); sam.position.copy(sa); sam.renderOrder = 6; hF.add(sam); ctx.saM = sam;
      ctx.hPaths = { vag: [mkPath(T, vagP.slice(1), 30), mkPath(T, vagP2.slice(1), 30)], sym: [mkPath(T, symP.slice(1), 30), mkPath(T, symL.slice(1), 40), mkPath(T, symR.slice(1), 40)] };
      ctx.hS = { ach: stream(ctx.hp.ach, ctx.hPaths.vag, ctx.hp.ach.max, { size: 0.055, jit: 0.06, seed: 51, fade: 0.1 }), ne: stream(ctx.hp.ne, ctx.hPaths.sym, ctx.hp.ne.max, { size: 0.055, jit: 0.06, seed: 52, fade: 0.1 }) };
      ctx.hA = { sa: out(sa, 0.5), vag: vagP2[2].clone(), sym: symL[4].clone(), vent: near(lv.clone().lerp(rv, 0.5), 0.3) };
      ctx.hParent = null; placeHeart(ctx, ctx.si >= 0 ? LVL[ctx.si] : "body");
    }).catch(e => { if (!(e && e.dead) && !ctx.dead) console.warn("baro-3d: heart", e && e.message); });
  }
  function placeHeart(ctx, lv) {
    if (!ctx.H) return; const tgt = lv === "heart" ? ctx.hgO : ctx.hgB;
    if (ctx.hParent !== tgt) { tgt.add(ctx.H.root); ctx.hParent = tgt; }
    if (ctx.hF) ctx.hF.visible = lv === "heart";
  }
  function updHeart(ctx, S, dt, t, lv) {
    if (!ctx.H) return; const b = beat(ctx.hph), amp = clamp(S.SV / 71, 0.4, 1.6) * clamp(S.contr, 0.6, 1.6);
    if (lv === "heart") { ctx.hgO.scale.setScalar(1 - 0.05 * b * amp);
      const f0 = fr(ctx.hph); ctx.saM.material.opacity = 0.12 + 0.75 * Math.exp(-f0 * 14); ctx.saM.scale.setScalar(1 + 0.3 * Math.exp(-f0 * 10));
      fire(ctx.hU.vag, S.vag / 15, 1.5, dt, 2.4 * Math.sqrt(clamp(S.vag / 45, 0, 2))); fire(ctx.hU.sym, S.sym / 6, 1.5, dt, 2.4 * Math.sqrt(clamp(S.sym / 15, 0, 3)) * 0.7);
      if (ctx.hS) { runS(ctx.hS.ach, ctx.hp.ach.max * clamp(S.vag / 70, 0.05, 1), 0.25, dt, t); runS(ctx.hS.ne, ctx.hp.ne.max * clamp(S.sym / 45, 0.05, 1), 0.2, dt, t); }
      endP(ctx.hp.ach); endP(ctx.hp.ne); }
    else if (ctx.hsB) ctx.hgB.scale.setScalar(ctx.hsB * (1 - 0.045 * b * amp));
  }

  // =====================================================================================
  // НИВО 6: АРТЕРИОЛА ≈50 µm И ВЕНУЛА В РАЗРЕЗ (1 ед. = 10 µm × 0,55)
  // =====================================================================================
  const VS = 0.55, AR0 = 1.55, AR1 = 2.5, VR0 = 2.7, VR1 = 3.0;
  function wallGeo(T, r0, r1, x0, x1, a0, a1, nx, na) { // стена с дебелина: вътрешна/външна повърхност + срезове (лъчеви и в краищата)
    const P = [], I = [], L0 = []; const cyl = (r, out) => { const b = P.length / 3; for (let i = 0; i <= nx; i++) for (let j = 0; j <= na; j++) { const x = x0 + (x1 - x0) * i / nx, a = a0 + (a1 - a0) * j / na; P.push(x, r * Math.cos(a), r * Math.sin(a)); L0.push(r === r0 ? 0 : 1); }
      for (let i = 0; i < nx; i++) for (let j = 0; j < na; j++) { const a = b + i * (na + 1) + j, c = a + na + 1; if (out) I.push(a, c, a + 1, a + 1, c, c + 1); else I.push(a, a + 1, c, a + 1, c + 1, c); } };
    cyl(r1, true); cyl(r0, false);
    const nr = 6, cut = (a, flip) => { const b = P.length / 3; for (let i = 0; i <= nx; i++) for (let k = 0; k <= nr; k++) { const x = x0 + (x1 - x0) * i / nx, r = r0 + (r1 - r0) * k / nr; P.push(x, r * Math.cos(a), r * Math.sin(a)); L0.push(k / nr); }
      for (let i = 0; i < nx; i++) for (let k = 0; k < nr; k++) { const p = b + i * (nr + 1) + k, c = p + nr + 1; if (flip) I.push(p, p + 1, c, p + 1, c + 1, c); else I.push(p, c, p + 1, p + 1, c, c + 1); } };
    cut(a0, false); cut(a1, true);
    const ring = (x, flip) => { const b = P.length / 3; for (let j = 0; j <= na; j++) for (let k = 0; k <= nr; k++) { const a = a0 + (a1 - a0) * j / na, r = r0 + (r1 - r0) * k / nr; P.push(x, r * Math.cos(a), r * Math.sin(a)); L0.push(k / nr); }
      for (let j = 0; j < na; j++) for (let k = 0; k < nr; k++) { const p = b + j * (nr + 1) + k, c = p + nr + 1; if (flip) I.push(p, c, p + 1, p + 1, c, c + 1); else I.push(p, p + 1, c, p + 1, c + 1, c); } };
    ring(x0, false); ring(x1, true);
    const g = new T.BufferGeometry(); g.setAttribute("position", new T.Float32BufferAttribute(P, 3)); g.setAttribute("lay", new T.Float32BufferAttribute(L0, 1)); g.setIndex(I); g.computeVertexNormals(); return g;
  }
  function wallMat(T, real, U, cols, r0, r1) { // слоеве: ендотел | медия (гладък мускул, кръгови ивици) | адвентиция; вътрешният радиус ∝ uK
    const m = physMat(T, 0xffffff, { roughness: 0.5, clearcoat: real ? 0.45 : 0, clearcoatRoughness: 0.3, envMapIntensity: 0.6, side: T.DoubleSide }, real), key = "wm" + r0 + "_" + r1; m.customProgramCacheKey = () => key;
    m.onBeforeCompile = sh => { Object.assign(sh.uniforms, U, { uE: { value: lin(T, cols[0]) }, uM: { value: lin(T, cols[1]) }, uA: { value: lin(T, cols[2]) } });
      sh.vertexShader = sh.vertexShader.replace("#include <common>", "#include <common>\nattribute float lay;varying float vLay;varying vec3 vOP;uniform float uK;")
        .replace("#include <begin_vertex>", `#include <begin_vertex>
{float rr=length(position.yz);float ri=${r0.toFixed(3)}*uK;float nr=mix(ri,${r1.toFixed(3)},lay);transformed.yz=position.yz/max(rr,1e-4)*nr;}vLay=lay;vOP=position;`);
      sh.fragmentShader = sh.fragmentShader.replace("#include <common>", "#include <common>\nuniform vec3 uE,uM,uA;varying float vLay;varying vec3 vOP;")
        .replace("#include <color_fragment>", `#include <color_fragment>
{float st=0.86+0.14*sin(vOP.x*7.5+2.0*sin(atan(vOP.z,vOP.y)*3.0));float nz=0.94+0.06*sin(vOP.x*23.0+vOP.y*17.0)*sin(vOP.z*19.0-vOP.x*11.0);
 vec3 c=vLay<0.12?uE:(vLay<0.78?uM*st:uA);diffuseColor.rgb=c*nz;}`); };
    return m;
  }
  function buildVes(ctx, T, G) {
    const g = lvl(ctx, G, "ves", VS), real = ctx.real, lo = ctx.low, k = lo ? 0.55 : 1, V = (x, y, z) => new T.Vector3(x, y, z);
    const U = ctx.vU = { a: { uK: { value: 1 } }, v: { uK: { value: 1 } } };
    const nx = lo ? 40 : 70, na = lo ? 30 : 48, cut0 = 1.75, cut1 = Math.PI * 2 + 0.15;   // открита е предно-горната четвърт (ъгъл 0,15…1,75)
    const aw = new T.Mesh(wallGeo(T, AR0, AR1, -10, 10, cut0, cut1, nx, na), wallMat(T, real, U.a, [0xd98f86, COL.vessel, 0x9a6a62], AR0, AR1)); aw.renderOrder = 1; g.add(aw);
    const vg = new T.Group(); vg.position.set(-1.0, 0.4, -7.4); g.add(vg);
    const vw = new T.Mesh(wallGeo(T, VR0, VR1, -11, 11, cut0, cut1, nx, na), wallMat(T, real, U.v, [0xc98a86, 0x8a4a52, 0x7a4a50], VR0, VR1)); vw.renderOrder = 1; vg.add(vw); ctx.vgV = vg;
    // симпатикови влакна с варикозитети по адвентицията (светят ∝ sym) и NE към медията
    const R0 = RNG(61), fpts = [], varP = [];
    [2.15, 2.95].forEach((a0, f) => { const pts = []; for (let i = 0; i <= 24; i++) { const x = -10 + 20 * i / 24, a = a0 + 0.25 * Math.sin(x * 0.4 + f), r = AR1 + 0.12; pts.push(V(x, r * Math.cos(a), r * Math.sin(a))); if (i % 2 === 1) varP.push(V(x, (r + 0.05) * Math.cos(a), (r + 0.05) * Math.sin(a))); } fpts.push(pts); });
    ctx.vfU = nU(); const fm = new T.Mesh(merge(T, fpts.map(p => tubeG(T, p, 0.07, 60, 6))), nerveMat(T, COL.sym, real, ctx.vfU)); fm.renderOrder = 2; g.add(fm);
    const vm = physMat(T, COL.sym, { roughness: 0.4, emissive: lin(T, COL.sym), emissiveIntensity: 0.3 }, real), vi = new T.InstancedMesh(lumpy(T, 1, 0, 0, 0, 5, 1, 0.8, 0.85, 0.1, 12), vm, varP.length);
    varP.forEach((p, i) => { _v.s.setScalar(0.2 + 0.05 * R0()); _m[0].compose(p, _q[5], _v.s); vi.setMatrixAt(i, _m[0]); }); vi.instanceMatrix.needsUpdate = true; vi.renderOrder = 2; g.add(vi); ctx.varM = vm;
    const neP = varP.map(p => { const q = p.clone().multiplyScalar((AR0 + AR1) / 2 / p.length()); q.x = p.x; return mkPath(T, [p, p.clone().lerp(q, 0.5).add(V(0.3, 0, 0)), q], 10); });
    ctx.vp = { ne: pool(T, g, new T.SphereGeometry(1, 8, 6), pmat(T, COL.sym, { emissiveIntensity: 0.4 }), Math.round(90 * k), 3),
      ra: pool(T, g, rbcGeo(T), physMat(T, COL.art, { roughness: 0.5 }, real), Math.round(70 * k), 1), rv: pool(T, vg, rbcGeo(T), physMat(T, COL.vein, { roughness: 0.55 }, real), Math.round(90 * k), 1) };
    ctx.vS = { ne: stream(ctx.vp.ne, neP, ctx.vp.ne.max, { size: 0.07, jit: 0.15, seed: 62, fade: 0.2 }) };
    // еритроцити: равномерно в лумена (радиус ∝ сегашния лумен), движение по x
    const NA = ctx.vp.ra.max, NV = ctx.vp.rv.max, ra = new Float32Array(NA * 4), rv = new Float32Array(NV * 4);
    for (let i = 0; i < NA; i++) { ra[4 * i] = R0(); ra[4 * i + 1] = Math.sqrt(R0()) * 0.62; ra[4 * i + 2] = R0() * 6.28; ra[4 * i + 3] = R0() * 6.28; }
    for (let i = 0; i < NV; i++) { rv[4 * i] = R0(); rv[4 * i + 1] = Math.sqrt(R0()) * 0.72; rv[4 * i + 2] = R0() * 6.28; rv[4 * i + 3] = R0() * 6.28; }
    ctx.rbcA = ra; ctx.rbcV = rv; ctx.vAcc = 0;
    ctx.vA = { arl: V(4, 2.4, 1.0), vn: V(4.5, 3.6, -6.4), a1: V(-6.5, 2.0 * Math.cos(1.75), 2.0 * Math.sin(1.75)), sym: varP[5].clone().add(V(0, 0.5, 0.3)) };
    const sc = scaleBar(T, 2, "20 µm", 0.9); if (sc) { sc.position.set(6, -4.2, 3.2); g.add(sc); }
  }
  function updVes(ctx, S, dt, t) {
    const kA = Math.pow(18.4 / clamp(S.TPR, 5, 60), 0.25), kV = 1 - 0.12 * clamp((S.sym - 15) / 30, -0.5, 1);
    ctx.vU.a.uK.value = kA; ctx.vU.v.uK.value = kV;
    const sy = clamp(S.sym / 15, 0, 4); ctx.varM.emissiveIntensity = 0.15 + 0.5 * sy * (0.8 + 0.2 * Math.sin(t * 8));
    fire(ctx.vfU, S.sym / 8, 3.0, dt, 2.2 * Math.sqrt(sy) * 0.7);
    runS(ctx.vS.ne, ctx.vp.ne.max * clamp(S.sym / 50, 0.04, 1), 0.3, dt, t);
    const co = clamp(S.CO / 5, 0.3, 2), b = beat(ctx.hph); ctx.vAcc += dt * co * (0.08 + 0.05 * b);
    const v = _v[2], q = _q[1], e = _v.e, rA = AR0 * kA - 0.45, rV = VR0 * kV - 0.45;
    for (let i = 0; i < ctx.vp.ra.max; i++) { const A = ctx.rbcA, u = (A[4 * i] + ctx.vAcc * (1.3 - A[4 * i + 1])) % 1, r = A[4 * i + 1] * rA; v.set(-9.5 + 19 * u, r * Math.cos(A[4 * i + 2]), r * Math.sin(A[4 * i + 2])); e.set(A[4 * i + 3] + t * 0.6, A[4 * i + 2], 0.3); q.setFromEuler(e); put(ctx.vp.ra, v, 0.38, q); }
    for (let i = 0; i < ctx.vp.rv.max; i++) { const A = ctx.rbcV, u = (A[4 * i] + ctx.vAcc * 0.55 * (1.3 - A[4 * i + 1])) % 1, r = A[4 * i + 1] * rV; v.set(10.5 - 21 * u, r * Math.cos(A[4 * i + 2]), r * Math.sin(A[4 * i + 2])); e.set(A[4 * i + 3] + t * 0.4, A[4 * i + 2], 0.3); q.setFromEuler(e); put(ctx.vp.rv, v, 0.38, q); }
    endP(ctx.vp.ne); endP(ctx.vp.ra); endP(ctx.vp.rv);
  }

  // ---------- камера по етапи [x, y, z, r, th, phi] ----------
  const FOC = [[0,0,0,9.3,.99,1.16], [1.15, 0.8, -0.74, 4.0, 1.45, 1.42], [0.15, 0.35, -0.2, 5.3, 0.3, 0.64], [0.7, 0.4, 0.15, 5.9, 0.95, 0.9], [0, 0.2, 0, 9.5, -0.35, 1.38], [0, 0.2, -2.4, 11, 0.5, 1.12], [0,0,0,9.3,1.06,1.2]];
  const FOCN = [[0,0,0,9.4,.99,1.16], [1.15, 0.85, -0.74, 5.4, 1.45, 1.42], [0.15, 0.35, -0.2, 7.4, 0.3, 0.64], [0.8, 0.45, 0.15, 7.4, 0.95, 0.9], [0, 0.2, 0, 11, -0.35, 1.38], [0, 0.2, -2.4, 13.5, 0.5, 1.12], [0,0,0,9.4,1.06,1.2]];
  const narrow = () => typeof matchMedia === "function" && matchMedia("(max-width:700px)").matches;

  // ---------- изграждане ----------
  function build(G, T, ctx, H) {
    H.ctx = ctx; ctx.H0 = H; ctx.T = T; ctx.dead = false; ctx.real = isReal(); ctx.low = LOW(); tmp(T); ctx.LV = {}; ctx.si = -1; ctx.zt = 1; ctx.t = 0; ctx.hph = 0;
    if (ctx.real && window.ORG && ORG.env) ORG.env(G).then(()=>{
      // make3D вече има ключова и контражурна светлина.
      for(const light of G.scene.userData.orgLights || []) G.scene.remove(light);
    });
    else if (ctx.real && typeof MK !== "undefined" && MK.env) { try { G.scene.environment = MK.env(T, G.ren); } catch (e) { /* без среда */ } }
    G.ren.toneMappingExposure = ctx.real ? 1.0 : 1.1;
    const wrapEl = G.cv.parentElement, msg = document.createElement("div"); msg.style.cssText = "position:absolute;inset:0;display:flex;align-items:center;justify-content:center;color:var(--muted);pointer-events:none;z-index:1"; msg.textContent = TT(TX.load); wrapEl.appendChild(msg); ctx.msg = msg;
    buildBody(ctx, T, G); buildNeck(ctx, T, G); buildEnd(ctx, T, G); buildMed(ctx, T, G); buildHeart(ctx, T, G); buildVes(ctx, T, G);
    instrument(ctx);
    ctx.labP = []; for (let k = 0; k < 6; k++) ctx.labP.push(["", new T.Vector3()]); ctx.labOut = []; ctx.maxL = narrow() ? 4 : 5;
    ctx.V = {pose:0};
    Object.keys(ctx.LV).forEach(k => { ctx.LV[k].g.visible = false; });
    if (window.__BARO_DBG) window.__baroDbg = { ctx, T };
  }
  function readState(ctx,dt) {
    const s=ctx.H0.get ? ctx.H0.get() : MOCK(), V=ctx.V;
    Object.assign(V,s);
    V.tilt=s.p.tilt; V.mass=s.p.mass;
    // tilt е стъпков вход при избор на пресет. Изглаждаме само позата,
    // без да подменяме нито една измерена стойност. При 45° човекът седи.
    const target=clamp(V.tilt/90,0,1), delta=dt/3.6;
    V.pose+=clamp(target-V.pose,-delta,delta);
    V.time=s.t;
    return V;
  }
  function setLevel(ctx, i) {
    const lv = LVL[i], prev = ctx.si >= 0 ? LVL[ctx.si] : null;
    Object.keys(ctx.LV).forEach(k => { ctx.LV[k].g.visible = k === lv; });
    if (prev && prev !== lv) { const deeper = DEPTH[lv] > DEPTH[prev]; ctx.z0 = deeper ? 0.3 : 2.4; ctx.zt = 0; } else if (!prev) { ctx.zt = 1; }
    ctx.zF = ctx.zF || new ctx.T.Vector3(); const f = FOC[i]; ctx.zF.set(f[0], f[1], f[2]);
    placeHeart(ctx, lv); neckCredit(ctx, lv === "neck");
    const wrap = ctx.G.cv.parentElement;
    if (wrap) wrap.querySelectorAll(".credit3d").forEach(e => {
      if(!matchMedia("(max-width:600px)").matches) {
        e.style.left="7px"; e.style.right="auto"; e.style.maxWidth="52%";
      }
      e.style.setProperty("top","auto","important"); e.style.setProperty("bottom","5px","important");
      if(!e.classList.contains("org")) e.style.display = lv === "body" || lv === "heart" ? "" : "none";
    });
    const el = ctx.G.cv.closest(".stage-card"), lg = el && el.querySelector(".legend");
    if (lg) lg.innerHTML = legRows(i).map(([c, l, sh]) => `<span><i class="${sh || "dot"}" style="background:${c}"></i>${TT(l)}</span>`).join("");
  }
  function label(ctx, txt, grp, local) { if (ctx.nl >= ctx.maxL || !local || !grp) return; const L0 = ctx.labP[ctx.nl++]; L0[0] = txt; L0[1].copy(local); grp.localToWorld(L0[1]); ctx.labOut.push(L0); }
  function update(ctx, i, u, dt) {
    if (!ctx.LV) return; const S = readState(ctx,dt), t = (ctx.t += dt);
    ctx.hph += dt * clamp(S.HR, 30, 200) / 60;
    if (i !== ctx.si) { setLevel(ctx, i); ctx.si = i; }
    const L0 = LVL[i], lv = ctx.LV[L0];
    if (ctx.zt < 1) { ctx.zt = Math.min(1, ctx.zt + dt / 1.25); const e = 1 - Math.pow(1 - ctx.zt, 3), kz = ctx.z0 + (1 - ctx.z0) * e; lv.g.scale.setScalar(lv.base * kz); lv.g.position.copy(ctx.zF).multiplyScalar(1 - kz); }
    else { lv.g.scale.setScalar(lv.base); lv.g.position.set(0, 0, 0); }
    if (L0 === "body") { updBody(ctx, S, dt); updHeart(ctx, S, dt, t, L0); }
    else if (L0 === "neck") updNeck(ctx, S, dt, t);
    else if (L0 === "end") updEnd(ctx, S, dt, t);
    else if (L0 === "med") updMed(ctx, S, dt, t);
    else if (L0 === "heart") updHeart(ctx, S, dt, t, L0);
    else updVes(ctx, S, dt, t);
    display(ctx,S,L0);
    // етикети (≤5, на телефон ≤4; само когато зуумът е завършил)
    ctx.labOut.length = 0; ctx.nl = 0; if (ctx.zt < 0.72 || L0==="body") return; lv.g.updateMatrixWorld(true);
    if (i === 1 && ctx.nA && ctx.nA.sinus) { const g = ctx.nk, A = ctx.nA; label(ctx, TT(SL.fcs)+" "+fx(S.Pcs,0)+" mmHg", g, A.sinus); label(ctx, TT(LB.hering)+" "+fx(S.fCS,0)+" "+TT(SL.imp), g, A.hering); label(ctx, TT(LB.n9), g, A.n9); label(ctx, TT(LB.n10), g, A.n10); label(ctx, TT(LB.arch), g, A.arch); }
    else if (i === 2) { const g = lv.g, A = ctx.eA; label(ctx, "Piezo", g, A.pz); label(ctx, "Na⁺", g, A.na); label(ctx, TT(LB.ap), g, A.ap); label(ctx, TT(LB.mem), g, A.mem); }
    else if (i === 3) { const g = ctx.m0, A = ctx.mA; label(ctx, "NTS", g, A.nts); label(ctx, "CVLM", g, A.cvlm); label(ctx, "RVLM", g, A.rvlm); label(ctx, TT(LB.amb), g, A.amb); }
    else if (i === 4 && ctx.hA && ctx.hF) { const g = ctx.hF, A = ctx.hA; label(ctx, TT(LB.sa), g, A.sa); label(ctx, TT(LB.vag), g, A.vag); label(ctx, TT(LB.sym), g, A.sym); label(ctx, TT(LB.vent), g, A.vent); }
    else if (i === 5) { const g = lv.g, A = ctx.vA; label(ctx, TT(LB.arl), g, A.arl); label(ctx, TT(LB.vn), g, A.vn); label(ctx, "α₁", g, A.a1); label(ctx, TT(LB.sym), g, A.sym); }
  }
  function stats(ctx, i) {
    const V = ctx.V; if (!V) return [];
    const mm = " mmHg", ip = " " + TT(SL.imp), pc = " %";
    if (i === 6) return [[SL.map, fx(V.MAP, 0) + mm], [TT(SL.co),fx(V.CO,1)+" L/min"],[TT(SL.tpr),fx(V.TPR,1)+" "+TT(SL.tu)],["P₀",fx(V.P0,0)+mm]];
    if (i === 0) return [[SL.map, fx(V.MAP, 0) + mm], [TT(SL.hr), fx(V.HR, 0) + " " + TT(SL.pm)], [TT(SL.sv), fx(V.SV, 0) + " mL"], [TT(SL.tilt), fx(V.tilt, 0) + "°"], [TT(SL.pool), fx(V.Vpool, 0) + " mL"]];
    if (i === 1) return [[TT(SL.pcs), fx(V.Pcs, 0) + mm], [TT(SL.fcs), fx(V.fCS, 0) + ip], [TT(SL.fao), fx(V.fAo, 0) + ip], ["SBP/DBP", fx(V.SBP, 0) + "/" + fx(V.DBP, 0) + mm]];
    if (i === 2) return [[TT(SL.pz), fx(V.piezo, 0) + pc], [TT(SL.fcs), fx(V.fCS, 0) + ip], [SL.dp, fx(V.dPdt, 1) + " " + TT(SL.mmhs)]];
    if (i === 3) return [["NTS", fx(V.nts, 0) + pc], ["CVLM", fx(V.cvlm, 0) + pc], ["RVLM", fx(V.rvlm, 0) + pc], [TT(LB.amb), fx(V.amb, 0) + pc]];
    if (i === 4) return [[TT(SL.hr), fx(V.HR, 0) + " " + TT(SL.pm)], [TT(SL.sv), fx(V.SV, 0) + " mL"], [TT(SL.co), fx(V.CO, 1) + " " + TT(SL.lmin)], [TT(SL.sym), fx(V.sym, 0) + pc], [TT(SL.vag), fx(V.vag, 0) + pc]];
    return [[TT(SL.tpr), fx(V.TPR, 1) + " " + TT(SL.tu)], [TT(SL.sym), fx(V.sym, 0) + pc], [SL.pmsf, fx(V.Pmsf, 1) + mm], [TT(SL.co), fx(V.CO, 1) + " " + TT(SL.lmin)]];
  }
  // Краткият път до съществуващия плъзгач запазва G и останалите настройки.
  function controls(el,st,go,H) {
    const input=el.closest(".stage-card").parentNode.querySelector('#zc1 input[type="range"]');
    if(!input || input.max!=="90") return;
    const add=(text,value)=>{
      const b=document.createElement("button"); b.className=value?"b primary":"b"; b.textContent=TT(text);
      b.onclick=()=>{
        // Само по команда от потребителя. Преместваме плъзгача с по
        // една стъпка. Нов пресет или ръчна промяна прекратява движението.
        cancelAnimationFrame(H.pending);
        go(0);
        let prev=+input.value, next=st.t, lastTime=H.ctx?.V.time;
        const advance=()=>{
          if(H.dead || !input.isConnected || prev!==+input.value || H.ctx?.V.time<lastTime) return;
          lastTime=H.ctx?.V.time;
          if(st.t>=next) {
            prev+=clamp(value-prev,-5,5);
            input.value=prev;
            input.dispatchEvent(new Event("input",{bubbles:true}));
            next+=.2;
          }
          if(prev!==value) H.pending=requestAnimationFrame(advance);
        };
        advance();
      };
      el.appendChild(b);
    };
    add(L("Стани от леглото","Get out of bed"),90);
    add(L("Легни","Lie down"),0);
  }

  // Запис на двете налягания от текущия опит. Само записани проби от getState().
  function instrument(ctx) {
    const cv=ctx.scope=document.createElement("canvas");
    cv.style.cssText="position:absolute;inset:0;width:100%;height:100%;pointer-events:none";
    ctx.G.cv.parentElement.appendChild(cv);
    ctx.pen=cv.getContext("2d"); ctx.projected=new ctx.T.Vector3();
    ctx.hist=new Float32Array(240); ctx.samples=0; ctx.last=-1;
    ctx.units=[TT(SL.fcs), TT(SL.imp), TT(SL.pool), TT(SL.hr)];
  }
  function trace(ctx,col,x,y,w,base,k) {
    const c=ctx.pen, history=ctx.hist;
    c.beginPath();
    for(let j=Math.max(0,ctx.samples-120);j<ctx.samples;j++) {
      const h=history[(j%120)*2+col];
      c.lineTo(x+w*(1-(ctx.samples-1-j)/119),y-clamp((h-base)*k,-10,10));
    }
    c.lineWidth=1.6; c.stroke();
  }
  function lead(ctx,group,point,x,y,color) {
    const c=ctx.pen, v=ctx.projected.copy(point).applyMatrix4(group.matrixWorld).project(ctx.G.cam);
    const X=ctx.scopeW*(v.x+1)/2,Y=ctx.scopeH*(1-v.y)/2;
    if(v.z>1 || X<0 || X>ctx.scopeW || Y<0 || Y>ctx.scopeH) return;
    c.lineWidth=1; c.strokeStyle=color; c.beginPath(); c.moveTo(x,y); c.lineTo(X,Y); c.stroke();
    c.fillStyle=color; c.beginPath(); c.arc(X,Y,2.4,0,Math.PI*2); c.fill();
  }
  function display(ctx,S,lv) {
    if(S.time<ctx.last) {ctx.samples=0;ctx.last=-1;}
    if(S.time-ctx.last>=.1) {
      const j=2*(ctx.samples++%120);
      ctx.hist[j]=S.Pcs; ctx.hist[j+1]=S.MAP; ctx.last=S.time;
    }
    const cv=ctx.scope, show=lv==="body" && ctx.bodyReady && ctx.zt>.9;
    if(cv.hidden===show) cv.hidden=!show;
    if(!show) return;
    ctx.bB.updateWorldMatrix(true,false); ctx.torso.updateWorldMatrix(false,false);
    const c=ctx.pen,w=ctx.G.cv.clientWidth,h=ctx.G.cv.clientHeight,small=w<500;
    if(ctx.scopeW!==w || ctx.scopeH!==h) {
      const d=Math.min(2,window.devicePixelRatio||1);
      cv.width=w*d; cv.height=h*d; c.scale(d,d);
      ctx.scopeW=w; ctx.scopeH=h;
    }
    c.clearRect(0,0,w,h);
    const names=ctx.units, size=small?11:13, box=small?119:150;
    const right=w-box-12, top=62, bottom=h-83;
    const red="#ff8787", violet="#d5adff", blue="#a5c8ff";
    lead(ctx,ctx.torso,ctx.bA.sinus,box,top+27,violet);
    lead(ctx,ctx.torso,ctx.bA.heart,right+4,top+27,red);
    lead(ctx,ctx.bB,ctx.calf,box,bottom+9,blue);
    c.fillStyle="rgba(25,27,35,.93)";
    c.beginPath();
    c.roundRect(10,top-8,box,74,9); c.roundRect(right,top-8,box,74,9); c.roundRect(10,bottom-8,box,37,9); c.fill();
    c.font="600 "+size+"px Commissioner,sans-serif";
    c.fillStyle="#f3f5ff"; c.textBaseline="middle";
    c.fillText(names[0]+" "+Math.round(S.Pcs)+" mmHg",17,top+5,box-12);
    c.fillText("MAP "+Math.round(S.MAP)+" mmHg",right+8,top+5);
    c.fillText(names[2]+" "+Math.round(S.Vpool)+" mL",17,bottom+5,box-12);
    c.fillStyle="#4b5162"; c.fillRect(17,bottom+17,box-15,4);
    c.fillStyle=blue; c.fillRect(17,bottom+17,(box-15)*clamp(S.Vpool/500,0,1),4);
    c.strokeStyle=red; trace(ctx,0,17,top+25,box-15,85,.47);
    trace(ctx,1,right+8,top+25,box-16,93,.88);
    c.fillStyle=red; c.fillText(names[3]+" "+Math.round(S.HR)+"/min",right+8,top+49);
    c.fillStyle=violet; c.fillText(Math.round(S.fCS)+" "+names[1],17,top+49);
    // Сгъстяване на импулсите по нерва. Фазата е обща с влакното в шията.
    const spacing=230/Math.max(.1,S.fCS);
    if(S.fCS>0) for(let x=box-fr(ctx.n9U.ph.value)*spacing;x>box*.6;x-=spacing)
      c.fillRect(x,top+42,1.5,14);
  }

  function mkCfg(H, id, h) {
    const nw = narrow();
    return {
      id, title: TX.title, intro: TX.intro, h: h || 460, dur: 7,
      cam: { r: (nw ? FOCN : FOC)[0][3], th: FOC[0][4], phi: FOC[0][5], target: [FOC[0][0], FOC[0][1], FOC[0][2]], min: 1.5, max: 40, fov: 38 },
      foc: nw ? FOCN : FOC,
      legend: legRows(0), stages: STG, extra: (el,st,go)=>controls(el,st,go,H),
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
      if (G.scene.environment) { G.scene.environment.dispose(); G.scene.environment = null; if (G.ren) G.ren._env = null; }
      if (ctx.scope) ctx.scope.remove();
      if (ctx.msg) ctx.msg.remove();
    } catch (e) { /* вече изчистено */ }
  }

  // ---------- регистрация ----------
  // Регистрираме само този изглед при общия превключвател за PDB моделите.
  if (typeof MK!=="undefined" && MK.SWT && MK.SW) {
    if (!MK.SWT.includes(ID)) MK.SWT.push(ID);
    MK.SW[ID]=["w3baro"];
  }
  Object.assign(window.__EN = window.__EN || {}, EN);
  (window.SEC3D = window.SEC3D || {})[ID] = {
    MOCK,
    mount(wrap, getState) {
      const H = { get: typeof getState === "function" ? getState : null, dead: false, ctx: null };
      if (!wrap || !wrap.parentNode || typeof stageViewer !== "function") return () => {};
      const par = wrap.parentNode, next = wrap.nextSibling, id = wrap.id || "w3" + ID, hpx = parseInt(wrap.style.height, 10) || 460;
      wrap.remove();
      let sv = null; try { sv = stageViewer(par, mkCfg(H, id, hpx), next); } catch (e) { console.error(e); }
      return () => { H.dead = true; cancelAnimationFrame(H.pending); dispose(H.ctx); if (sv && sv.card && sv.card.parentNode) sv.card.remove(); };
    }
  };
})();
