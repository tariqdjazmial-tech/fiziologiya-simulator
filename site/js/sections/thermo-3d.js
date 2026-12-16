/* Терморегулация. Един общ разрез за етапи 1, 6 и 7, отделни увеличения за 2–5.
   SEC3D.thermo.mount(wrap, getState) чете състоянието на модела и връща stop. */
(function () {
  "use strict";
  const ID = "thermo";
  const EN = {}, L = (bg, en) => { EN[bg] = en; if (en) (window.__EN = window.__EN || {})[bg] = en; return bg; };
  const TT = s => (typeof window.T === "function" ? window.T(s) : s);
  const isEN = () => window.PHYS_LANG === "en";
  const fx = (x, d) => { const s = (isFinite(x) ? +x : 0).toFixed(d); return isEN() ? s : s.replace(".", ","); };
  const sgn = (x, d) => (x > 0.0005 ? "+" : x < -0.0005 ? "−" : "") + fx(Math.abs(x), d);
  const LOW = () => (typeof LOWGPU !== "undefined" && !!LOWGPU) || (typeof navigator !== "undefined" && navigator.maxTouchPoints > 1);
  const isReal = () => !(typeof MK !== "undefined" && MK.real === false);
  const clamp = (x, a, b) => (x < a ? a : x > b ? b : x);
  const lin = (T, h) => LIN(T, h);
  const RNG = seed => { let s = seed >>> 0; return () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296); };

  // ---------- цветове (3D_API.md; без зелено, жълто, златисто, кремаво) ----------
  const COL = {
    heat: 0xe8590c, warm: 0xe03131, cold: 0x1c7ed6, vap: 0xa5d8ff, sweat: 0x74c0fc, rbc: 0xc92a2a, art: 0xc2566b, vein: 0x3b5bdb,
    na: 0xf76707, ach: 0xcc5de8, gland: 0xd0788a, il1: 0x9c36b5, cox: 0xd6336c, pge: 0xf783ac, ep3: 0x4c6ef5, asp: 0x495057,
    fib: 0xa61e4d, nor: 0xf06595, h: 0xe03131, ucp: 0xe8590c, fat: 0xff8a65, mito: 0x7a2e2e, setm: 0xdee2e6, nerve: 0xadb5bd,
    mac: 0x8c6f82, neur: 0xb48a9b, hyp: 0xc2566b
  };
  const hx = c => "#" + c.toString(16).padStart(6, "0");

  // ---------- текстове (етапите са от spec.json) ----------
  const TX = {
    title: L("Терморегулация и топлообмен", "Thermoregulation and heat exchange"),
    intro: L("Сравни температурите на ядрото, кожата и средата. Стрелките сочат накъде преминава топлината. Разрезът е схематичен, съдовете и капките са увеличени.",
      "Compare core, skin and ambient temperatures. The arrows show which way heat flows. The cross-section is schematic, with enlarged vessels and drops.")
  };
  const SD = [
    ["Ядро, кожа и въздух", "Core, skin and air", "Топлообмен", "Heat exchange", "1",
      "Кръвта пренася топлина от ядрото към кожата. При студ съдовете се свиват и мускулите треперят. Когато въздухът е по-топъл от кожата, <b>радиацията</b> и <b>конвекцията</b> я затоплят. Тогава охлажда само изпарената пот.",
      "Blood carries heat from the core to the skin. In the cold, vessels narrow and muscles shiver. When air is warmer than skin, <b>radiation</b> and <b>convection</b> warm the skin. Only sweat that evaporates provides cooling then."],
    ["Кожата: артериоли и AV анастомози", "The skin: arterioles and AV anastomoses", "Кожен съд", "Skin vessel", "2",
      "Зуум в кожата. Симпатикусът свива <b>артериолите</b> и <b>AV анастомозите</b>: при студ кръвта не стига до <b>венозния плексус</b> и кожата изолира. При топло съдовете се разширяват и кръвта носи топлина от ядрото към повърхността.",
      "Zoom into the skin. Sympathetic tone narrows <b>arterioles</b> and <b>AV anastomoses</b>: in the cold, blood does not reach the <b>venous plexus</b> and the skin insulates. When warm, vessels dilate and blood carries core heat to the surface."],
    ["Потната жлеза: изпарение и влажност", "Sweat gland: evaporation and humidity", "Пот", "Sweat", "3",
      "Холинергично симпатиково влакно (ACh) кара <b>еккринната жлеза</b> да секретира. В канала Na⁺ се реабсорбира. На повърхността всеки грам изпарена пот отнема <b>0,58 kcal</b>, но при влажен въздух потта не се изпарява и капе.",
      "A cholinergic sympathetic fibre (ACh) drives the <b>eccrine gland</b> to secrete. Na⁺ is reabsorbed in the duct. Each gram of sweat that evaporates removes <b>0.58 kcal</b>, but in humid air sweat cannot evaporate and drips off."],
    ["Хипоталамусът: термостатът", "The hypothalamus: the thermostat", "Хипоталамус", "Hypothalamus", "4",
      "<b>Преоптичната област</b> съдържа топлочувствителни неврони, чиято честота расте с температурата на кръвта. Хипоталамусът сравнява ядрото със <b>зададената точка</b>: над нея включва вазодилатация и потене, под нея — вазоконстрикция и треперене.",
      "The <b>preoptic area</b> holds warm-sensitive neurons whose firing rises with blood temperature. The hypothalamus compares the core with the <b>set point</b>: above it, vasodilation and sweating; below it, vasoconstriction and shivering."],
    ["Студ: треперене и кафява мазнина", "Cold: shivering and brown fat", "Треперене", "Shivering", "5",
      "Под зададената точка мускулният тонус расте до <b>треперене</b>: топлопродукцията се увеличава до 4–5 пъти. До мускула <b>кафявата мастна клетка</b> получава норадреналин и през <b>UCP1</b> връща H⁺ без ATP — чиста топлина.",
      "Below the set point muscle tone rises into <b>shivering</b>: heat production increases up to 4–5-fold. Next to the muscle a <b>brown fat cell</b> receives noradrenaline and lets H⁺ back through <b>UCP1</b> without ATP — pure heat."],
    ["Треска от втрисането до кризата", "Fever from chills to crisis", "Треска", "Fever", "6",
      "IL-1 активира COX-2 в ендотела. <b>PGE₂</b> се свързва с EP3 на преоптичния неврон и Tset расте. Под Tset съдовете се свиват и мускулите треперят. На платото Tc ≈ Tset. <b>Антипиретикът</b> блокира COX-2, Tset спада и започва потене. Грешката отчита и температурата на кожата.",
      "IL-1 activates endothelial COX-2. <b>PGE₂</b> binds to EP3 on the preoptic neuron and raises Tset. Below Tset, vessels narrow and muscles shiver. At the plateau Tc ≈ Tset. An <b>antipyretic</b> blocks COX-2, Tset falls and sweating starts. Error includes skin temperature."],
    ["Топлопродукция, загуби и баланс", "Heat production, losses and balance", "Баланс", "Balance", "7",
      "<b>Балансът</b> е топлопродукцията минус загубите. Стрелка към кожата означава приток. При влажна жега тялото може да се загрява без промяна на Tset. В студена вода губи топлина дори при треперене. Скоростта в °C/h е средна за ядрото и кожата.",
      "<b>Heat balance</b> is production minus losses. An arrow towards the skin means heat gain. In humid heat the body can store heat with no rise in Tset. In cold water losses can exceed production even with shivering. The rate in °C/h is averaged over core and skin."]
  ];
  const STG = SD.map(a => { L(a[0], a[1]); L(a[2], a[3]); L(a[5], a[6]); EN["#. " + a[0]] = "#. " + a[1]; EN[a[4] + ". " + a[0]] = a[4] + ". " + a[1]; EN[a[4] + ". " + a[2]] = a[4] + ". " + a[3]; EN["<span>" + a[4] + "</span>" + a[2]] = "<span>" + a[4] + "</span>" + a[3]; return { t: a[0], short: a[2], badge: a[4], d: a[5] }; });
  const LVL = ["body", "skin", "skin", "hypo", "musc", "fever", "balance"];
  const DEPTH = { body: 0, balance: 0, skin: 1, hypo: 1, musc: 1, fever: 2 };

  // ---------- легенда по етап (3–7 реда; само цветовете, които са в кадъра) ----------
  const LR = {
    hot: [hx(COL.warm), L("топло", "warm")], cool: [hx(COL.cold), L("студено", "cold")],
    rad: [hx(COL.heat), L("радиация", "radiation")], conv: ["#7950f2", L("конвекция", "convection")],
    flow: ["#b3262e", L("артериола и AV връзка", "arteriole and AV shunt")],
    mist: [hx(COL.sweat), L("пот и пара", "sweat and vapour")],

    core: [hx(COL.warm), L("топло / над точката", "warm / above set point")], cold: [hx(COL.cold), L("студено / под точката", "cold / below set point")],
    heat: [hx(COL.heat), L("топлина", "heat")], vap: [hx(COL.vap), L("водна пара", "water vapour")], sweat: [hx(COL.sweat), L("пот", "sweat")],
    rbc: [hx(COL.rbc), L("еритроцити", "red blood cells")], art: [hx(COL.art), L("артериола, AV анастомоза", "arteriole, AV anastomosis"), "box"],
    vein: [hx(COL.vein), L("венозен плексус", "venous plexus"), "box"], na: [hx(COL.na), "Na⁺"], ach: [hx(COL.ach), L("ацетилхолин", "acetylcholine")],
    gland: [hx(COL.gland), L("потна жлеза", "sweat gland"), "box"], imp: [hx(COL.heat), L("нервен импулс", "nerve impulse")],
    setm: [hx(COL.setm), L("зададена точка", "set point"), "box"], hyp: [hx(COL.hyp), L("хипоталамус", "hypothalamus"), "box"],
    fib: [hx(COL.fib), L("мускулно влакно", "muscle fibre"), "box"], nor: [hx(COL.nor), L("норадреналин", "noradrenaline")], h: [hx(COL.h), "H⁺"],
    ucp: [hx(COL.ucp), L("UCP1 / топлина", "UCP1 / heat"), "box"], fat: [hx(COL.fat), L("мастна капка", "lipid droplet")],
    mito: [hx(COL.mito), L("митохондрии", "mitochondria"), "box"], il1: [hx(COL.il1), "IL-1β", "box"], cox: [hx(COL.cox), "COX-2", "box"],
    pge: [hx(COL.pge), "PGE₂"], ep3: [hx(COL.ep3), L("EP3 рецептор", "EP3 receptor"), "box"], asp: [hx(COL.asp), L("аспирин", "aspirin")],
    tc: ["#ff8a80", L("ядро (Tc)", "core (Tc)")],
    prod: ["#ff8a65", L("топлопродукция", "heat production")],
    cond: ["#adb5bd", L("кондукция", "conduction")],
    evap: [hx(COL.sweat), L("изпарение", "evaporation")],
    store: [hx(COL.warm), L("натрупване", "storage")],
    deficit: [hx(COL.cold), L("охлаждане", "cooling")]
  };
  Object.keys(LR).forEach(k => { const [c, l, sh] = LR[k], i = `<i class="${sh || "dot"}" style="background:${c}"></i>`; if (EN[l]) EN[i + l] = i + EN[l]; });
  const LEGS = [["hot", "cool", "flow", "vein", "rad", "conv", "mist"], ["rbc", "art", "vein", "heat", "vap", "gland"], ["sweat", "vap", "na", "ach", "gland", "heat"],
    ["core", "cold", "imp", "setm", "hyp"], ["fib", "mito", "fat", "nor", "h", "ucp"], ["il1", "cox", "pge", "ep3", "tc", "setm", "mist"], ["prod", "rad", "conv", "evap", "cond", "store", "deficit"]];
  const legRows = i => LEGS[i].map(k => LR[k]);
  const LB = {
    core: L("ядро", "core"), skin: L("кожа", "skin"), air: L("въздух", "air"), water: L("вода", "water"), shiv: L("треперене", "shivering"), nst: L("кафява мазнина", "brown fat"),
    art: L("артериола", "arteriole"), ava: L("AV анастомоза", "AV anastomosis"), vp: L("венозен плексус", "venous plexus"), epi: L("епидермис", "epidermis"),
    gl: L("потна жлеза", "sweat gland"), duct: L("канал", "duct"), vap: L("пара", "vapour"), poa: L("преоптична област", "preoptic area"),
    neu: L("неврон", "neuron"), set: L("зададена точка", "set point"), fib: L("мускулни влакна", "muscle fibres"), bat: L("кафява мазнина", "brown fat"),
    normal: L("Комфорт", "Comfort"), chills: L("Втрисане", "Chills"), plateau: L("Плато", "Plateau"),
    crisis: L("Криза", "Crisis"), hyper: L("Хипертермия", "Hyperthermia"), cold: L("Студ", "Cold"),
    heat: L("Затопляне", "Warming"), cool: L("Охлаждане", "Cooling"), steady: L("Равновесие", "Equilibrium"),
    blocked: L("COX-2 блокирана", "COX-2 blocked"), err: L("Грешка", "Error"),
    base: L("Обмяна", "Basal"), work: L("Работа", "Work"), mean: L("средно", "mean"),
    loss: L("Загуби", "Losses"), prod: L("Продукция", "Production"), blood: L("Кръвоток", "Blood flow")
  };

  // ---------- общи помощници (без заделяне на памет в кадъра) ----------
  let T_ = null; const _v = [], _q = [], _m = [];
  const TCS = [];
  function tmp(T) {
    if (T_ === T) return; T_ = T; for (let k = 0; k < 6; k++) { _v[k] = new T.Vector3(); _q[k] = new T.Quaternion(); _m[k] = new T.Matrix4(); } _v.e = new T.Euler(); _v.s = new T.Vector3(); _v.up = new T.Vector3(0, 1, 0);
    TCS.length = 0; [[20, COL.cold], [33, 0x488aca], [34, 0x958ba1], [35, 0xdb655c], [37, COL.warm], [41, 0xff5c5c]].forEach(([x, c]) => TCS.push([x, lin(T, c), new T.Color(c)]));
  }
  // температура → цвят (синьо → неутрално → червено); lin=1 → линеен (материали), 0 → sRGB (шейдър след тонмапинга)
  function tcol(out, Tv, li) { const k = li ? 1 : 2; if (Tv <= TCS[0][0]) return out.copy(TCS[0][k]); for (let i = 1; i < TCS.length; i++) if (Tv <= TCS[i][0]) return out.copy(TCS[i - 1][k]).lerp(TCS[i][k], (Tv - TCS[i - 1][0]) / (TCS[i][0] - TCS[i - 1][0])); return out.copy(TCS[TCS.length - 1][k]); }
  function mkPath(T, pts, n) {
    let P = pts.map(p => (p.isVector3 ? p.clone() : new T.Vector3(p[0], p[1], p[2])));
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
  function lumpy(T, r, x, y, z, seed, sx, sy, sz, amp) {
    const lo = LOW(), g = new T.SphereGeometry(1, lo ? 16 : 22, lo ? 12 : 16), p = g.attributes.position, f = 2.3, ph = seed * 1.7, a = amp == null ? 0.1 : amp;
    for (let i = 0; i < p.count; i++) { const X = p.getX(i), Y = p.getY(i), Z = p.getZ(i), d = 1 + a * (Math.sin(X * f + ph) * Math.cos(Y * f * 1.3 - Z * f) + 0.6 * Math.sin(Y * f * 2.3 + Z * f * 1.9 + ph) + 0.4 * Math.cos(X * f * 3.1 - Y * f * 2.7 + Z * f * 3.7 + ph));
      p.setXYZ(i, X * d * r * (sx || 1) + x, Y * d * r * (sy || 1) + y, Z * d * r * (sz || 1) + z); }
    g.computeVertexNormals(); return g;
  }
  function pmat(T, hex, o) { return new T.MeshStandardMaterial(Object.assign({ color: lin(T, hex), roughness: 0.55, metalness: 0, emissive: lin(T, hex), emissiveIntensity: 0.15, envMapIntensity: 0.6 }, o || {})); }
  function glowMat(T, hex, op) { return new T.MeshBasicMaterial({ color: lin(T, hex), transparent: true, opacity: op || 0.5, blending: T.AdditiveBlending, depthWrite: false, toneMapped: false }); }
  function pool(T, par, geo, mat, max, ro) {
    const m = new T.InstancedMesh(geo, mat, Math.max(1, max)); m.count = 0; m.frustumCulled = false; m.instanceMatrix.setUsage(T.DynamicDrawUsage); if (ro != null) m.renderOrder = ro; par.add(m);
    return { m, k: 0, max: Math.max(1, max) };
  }
  function put(P, pos, s, q) { if (P.k >= P.max || s <= 0.0001) return; _v.s.set(s, s, s); _m[0].compose(pos, q || _q[5], _v.s); P.m.setMatrixAt(P.k++, _m[0]); }
  function endP(P) { P.m.count = P.k; P.m.instanceMatrix.needsUpdate = true; P.k = 0; }
  function endAll(o) { for (const k in o) endP(o[k]); }
  function stream(P, paths, n, o) {
    o = o || {}; const R = RNG(o.seed || (n * 7 + paths.length * 13)), ph = new Float32Array(n), j = new Float32Array(n * 3), sp = new Float32Array(n);
    for (let i = 0; i < n; i++) { ph[i] = R(); j[3 * i] = R() * 2 - 1; j[3 * i + 1] = R() * 2 - 1; j[3 * i + 2] = R() * 2 - 1; sp[i] = 0.8 + 0.4 * R(); }
    return { P, paths, n, ph, j, sp, acc: 0, jit: o.jit || 0, size: o.size || 1, fade: o.fade == null ? 0.12 : o.fade, spin: o.spin == null ? 1 : o.spin };
  }
  // rev = обратна посока (знакът на потока)
  function runS(S, cnt, speed, dt, t, rev) {
    S.acc += dt * speed; const n = Math.min(S.n, Math.round(cnt)), v = _v[1], q = _q[1], e = _v.e, NP = S.paths.length;
    for (let i = 0; i < n; i++) {
      let u = (S.ph[i] + S.acc * S.sp[i]) % 1; if (rev) u = 1 - u; const pa = S.paths[i % NP]; pathAt(pa, u, v);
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
  function physMat(T, hex, o, real) {
    o = o || {};
    if (!real) { const r = Object.assign({ color: lin(T, hex), roughness: 0.7, metalness: 0 }, o); ["clearcoat", "clearcoatRoughness", "sheen", "transmission"].forEach(k => delete r[k]); return new T.MeshStandardMaterial(r); }
    return new T.MeshPhysicalMaterial(Object.assign({ color: lin(T, hex), roughness: 0.55, metalness: 0, clearcoat: LOW() ? 0.3 : 0.55, clearcoatRoughness: 0.3, envMapIntensity: 0.8 }, o));
  }
  // тръба с променлив радиус (без нова геометрия в кадъра): позиция = ос + (единична нормала)·r
  function dynTube(T, par, pts, mat, segs, rs, ro) {
    const P = pts.map(p => (p.isVector3 ? p : new T.Vector3(p[0], p[1], p[2])));
    const cur = new T.CatmullRomCurve3(P, false, "centripetal"), geo = new T.TubeGeometry(cur, segs, 1, rs, false), pa = geo.attributes.position, B = new Float32Array(pa.array), C = new Float32Array(pa.count * 3), v = new T.Vector3();
    for (let i = 0; i <= segs; i++) { cur.getPointAt(i / segs, v); for (let j = 0; j <= rs; j++) { const k = 3 * (i * (rs + 1) + j); C[k] = v.x; C[k + 1] = v.y; C[k + 2] = v.z; } }
    const m = new T.Mesh(geo, mat); m.renderOrder = ro == null ? 3 : ro; m.frustumCulled = false; par.add(m);
    return { m, r: -1, set(r) { if (Math.abs(r - this.r) < 0.002) return; this.r = r; const a = pa.array; for (let k = 0; k < a.length; k++) a[k] = C[k] + (B[k] - C[k]) * r; pa.needsUpdate = true; } };
  }
  const radTex = T => canvasTex(T, 128, 128, (c, w, h) => { const g = c.createRadialGradient(w / 2, h / 2, 0, w / 2, h / 2, w / 2); g.addColorStop(0, "rgba(255,255,255,1)"); g.addColorStop(0.45, "rgba(255,255,255,0.35)"); g.addColorStop(1, "rgba(255,255,255,0)"); c.fillStyle = g; c.fillRect(0, 0, w, h); });
  const rbcGeo = T => { const pr = []; for (let j = 0; j <= 12; j++) { const r = j / 12, h = 0.5 * Math.sqrt(Math.max(0, 1 - r * r)) * (0.207 + 2.003 * r * r - 1.123 * r * r * r * r); pr.push(new T.Vector2(Math.max(0.001, r), h)); }
    for (let j = 12; j >= 0; j--) { const r = j / 12, h = 0.5 * Math.sqrt(Math.max(0, 1 - r * r)) * (0.207 + 2.003 * r * r - 1.123 * r * r * r * r); pr.push(new T.Vector2(Math.max(0.001, r), -h)); }
    const g = new T.LatheGeometry(pr, 18); g.computeVertexNormals(); return g; };
  // реален еритроцит (ORG "rbc", CC BY): заменя диска в пуловете, когато се зареди (радиус 1, ос Y — като rbcGeo)
  function useRbc(ctx, T, lv, pools) {
    if (!(window.ORG && ORG.load && ORG.meta && ORG.meta.rbc)) return;
    ORG.load("rbc").then(o => {
      if (ctx.dead) { if (o.userData.dispose) o.userData.dispose(); return; } let src = null; o.updateMatrixWorld(true); o.traverse(m => { if (m.isMesh && !src) src = m; }); if (!src) return;
      const geo = src.geometry.clone(); geo.applyMatrix4(src.matrixWorld); geo.computeBoundingBox();
      let b = geo.boundingBox, sz = b.getSize(new T.Vector3()); if (sz.x < sz.y && sz.x < sz.z) geo.rotateZ(Math.PI / 2); else if (sz.z < sz.y && sz.z < sz.x) geo.rotateX(Math.PI / 2);
      geo.computeBoundingBox(); b = geo.boundingBox; sz = b.getSize(new T.Vector3()); const c = b.getCenter(new T.Vector3()); geo.translate(-c.x, -c.y, -c.z); const k = 2 / Math.max(sz.x, sz.z); geo.scale(k, k, k);
      const mat = physMat(T, COL.rbc, { roughness: 0.42, normalMap: src.material.normalMap || null, clearcoat: ctx.real ? 0.45 : 0, emissive: lin(T, 0x3a0709), emissiveIntensity: 0.15 }, ctx.real);
      if (mat.normalMap) mat.normalScale = new T.Vector2(0.8, 0.8);
      pools.forEach(P => { const og = P.m.geometry, om = P.m.material; P.m.geometry = geo; P.m.material = mat; og.dispose(); om.dispose(); });
      if (src.material.dispose) src.material.dispose(); orgUse(ctx, lv, "rbc");
    }).catch(() => { /* остава процедурният диск */ });
  }
  // ---------- термометър: Tc (стълбче) и зададена точка (пръстен), скала 34–42 °C ----------
  function mkGauge(ctx, T, par, h) {
    const g = new T.Group(); par.add(g); const real = ctx.real;
    const glass = new T.Mesh(new T.CylinderGeometry(0.15, 0.15, h + 0.2, 28, 1, true), real ? new T.MeshPhysicalMaterial({ color: lin(T, 0xffffff), roughness: 0.06, metalness: 0, transparent: true, opacity: 0.18, depthWrite: false, clearcoat: 1, envMapIntensity: 1.2 })
      : new T.MeshStandardMaterial({ color: lin(T, 0xffffff), roughness: 0.2, transparent: true, opacity: 0.16, depthWrite: false }));
    glass.renderOrder = 7; g.add(glass);
    const fm = physMat(T, COL.warm, { roughness: 0.3, emissive: lin(T, COL.warm), emissiveIntensity: 0.35 }, real);
    const fg = new T.CylinderGeometry(0.085, 0.085, 1, 20); fg.translate(0, 0.5, 0); const fill = new T.Mesh(fg, fm); fill.position.y = -h / 2 - 0.1; g.add(fill);
    const bulb = new T.Mesh(new T.SphereGeometry(0.26, 24, 16), fm); bulb.position.y = -h / 2 - 0.3; g.add(bulb);
    const rm = physMat(T, COL.setm, { roughness: 0.3, emissive: lin(T, COL.setm), emissiveIntensity: 0.25 }, real), ring = new T.Mesh(new T.TorusGeometry(0.22, 0.04, 10, 36), rm); ring.rotation.x = Math.PI / 2; g.add(ring);
    const ph = h * 1.22, tex = canvasTex(T, 128, 640, (c, w, H) => { c.clearRect(0, 0, w, H); c.fillStyle = "rgba(222,226,230,0.92)"; c.textBaseline = "middle"; c.font = "600 34px Commissioner, sans-serif";
      for (let d = 34; d <= 42; d += 0.5) { const y = H * (1 - ((d - 34) / 8 * h + 0.06 * h) / ph), maj = d % 1 === 0; c.fillRect(0, y - (maj ? 2 : 1), maj ? 26 : 14, maj ? 4 : 2); if (maj && d % 2 === 0) c.fillText(String(d), 34, y); }
      c.font = "600 28px Commissioner, sans-serif"; c.fillText("°C", 34, 22); });
    tex.wrapS = tex.wrapT = T.ClampToEdgeWrapping;
    const pl = new T.Mesh(new T.PlaneGeometry(ph * 128 / 640, ph), new T.MeshBasicMaterial({ map: tex, transparent: true, depthWrite: false, toneMapped: false })); pl.position.set(0.24 + ph * 64 / 640, 0.05 * h, 0); pl.renderOrder = 7; g.add(pl);
    return { g, fill, fm, ring, h, yT: Tv => -h / 2 + (clamp(Tv, 34, 42) - 34) / 8 * h };
  }
  function updGauge(G0, S, t) {
    G0.fill.scale.y = Math.max(0.01, G0.yT(S.Tc) + G0.h / 2 + 0.1); tcol(G0.fm.color, S.Tc, 1); G0.fm.emissive.copy(G0.fm.color);
    G0.fm.emissiveIntensity = S.Tc > 41 ? 0.45 + 0.35 * Math.sin(t * 6) : 0.35; G0.ring.position.y = G0.yT(S.Tset);
  }

  // =====================================================================================
  // НИВО 1: ядро → мускул → кожа → среда. Увеличен лумен с обща скала за двата изгледа.
  function vesselWidth(vaso) {
    return clamp((vaso - 0.26) / 0.56, 0, 1);
  }

  // Температурата е полупрозрачен слой върху осветената тъкан.
  function tintTissue(mat, tint, amount) {
    mat.onBeforeCompile = shader => {
      shader.uniforms.thermal = { value: tint };
      shader.fragmentShader = "uniform vec3 thermal;\n" + shader.fragmentShader.replace(
        "#include <dithering_fragment>",
        "#include <dithering_fragment>\ngl_FragColor.rgb=mix(gl_FragColor.rgb,thermal*(0.18+gl_FragColor.g*1.16),"+amount+");"
      );
    };
    mat.customProgramCacheKey = () => "thermal" + amount;
    return mat;
  }

  // Стрелките имат общ мащаб за двата потока и постоянен връх, видим и при малки мощности.
  function heatArrow(T, g, x, radiation) {
    const arrow = new T.Group(), mat = new T.MeshBasicMaterial({
      color: lin(T, radiation ? COL.heat : 0x7950f2), toneMapped: false
    });
    const pts = [];
    for (let i = 0; i <= 32; i++) {
      const u = i / 32;
      pts.push(new T.Vector3(radiation ? 0.07 * Math.sin(4 * Math.PI * u) : 0, u, 0));
    }
    const neck = new T.Mesh(new T.CylinderGeometry(0.056, 0.056, 0.24, 10), mat);
    neck.position.y = 0.12;
    const stem = new T.Mesh(new T.TubeGeometry(new T.CatmullRomCurve3(pts), 40, 0.058, 8), mat);
    const head = new T.Mesh(new T.ConeGeometry(0.21, 0.38, 20), mat);
    stem.position.y = 0.24; arrow.add(neck, stem, head); arrow.position.set(x, 0, 0.8); g.add(arrow);
    return function (power, scale) {
      arrow.visible = power !== 0;
      const h = Math.abs(power) * scale;
      stem.scale.y = h; head.position.y = h + 0.42;
      arrow.rotation.z = power < 0 ? Math.PI : 0;
      arrow.position.y = 1.88 + (power < 0 ? h + 0.61 : 0);
    };
  }

  function buildBody(ctx, T, G) {
    const g = new T.Group(), lo = ctx.low, real = ctx.real;
    // Един комплект геометрии и пулове се премества между трите изгледа.
    for (const name of ["body", "balance"]) {
      const root = new T.Group(); G.scene.add(root); ctx.LV[name] = { g: root, base: 1 };
    }
    ctx.LV.body.g.add(g);
    const b = ctx.cut = { g, pale: new T.Color(0xb9d3ed), cool: new T.Color(COL.cold), hot: new T.Color(0xff8a65), core: new T.Color(), skin: new T.Color(), arteries: [], veins: [] };
    const { tEpi, tDer, tSurf } = ctx.maps;
    const grain = canvasTex(T, lo ? 512 : 1024, 256, (c, w, h) => {
      const rnd = RNG(29);
      c.fillStyle = "#812c40"; c.fillRect(0, 0, w, h);
      for (let i = 0; i < 950; i++) {
        const x = rnd() * w - 150, y = rnd() * h, len = 45 + 230 * rnd();
        c.strokeStyle = i % 3 ? "rgba(255,166,166,0.14)" : "rgba(66,8,28,0.25)";
        c.lineWidth = 1.8 + rnd() * 6; c.beginPath(); c.moveTo(x, y);
        c.bezierCurveTo(x + 40, y - 12, x + 75, y + 14, x + len, y - 9); c.stroke();
      }
    });
    grain.encoding = T.sRGBEncoding;
    // На мобилни устройства тъканта ползва директното осветление без скъпите
    // отражения от средата и тройното семплиране на една и съща карта.
    const tissue = (tex, tint, mix) => tintTissue(lo ? new T.MeshPhongMaterial({
      map: tex, shininess: real ? 22 : 8, specular: lin(T, 0x41404a)
    }) : physMat(T, 0xffffff, {
      map: tex, bumpMap: real ? tex : null, bumpScale: 0.029, roughness: 0.76,
      roughnessMap: real ? tex : null, clearcoat: lo ? 0 : 0.64, clearcoatRoughness: 0.27
    }, real), tint, mix);
    const muscle = tissue(grain, b.core, 0.32), dermis = tissue(tDer, b.skin, 0.62);
    const epi = tissue(tEpi, b.skin, 0.52), surface = tissue(tSurf, b.skin, 0.58);
    const top = (x, z) => skTop(x, z) - 1, ridge = (x, z) => 1.2 + 0.5 * (skDej(x, z) - 1.95);
    const base = (x, z) => skHyp(x, z) + 0.72, n = lo ? 48 : 128, depth = lo ? 10 : 20;
    g.add(slab(T, top, ridge, n, depth, [epi, epi, surface, epi, epi, epi]));
    g.add(slab(T, ridge, base, n, depth, dermis));
    g.add(slab(T, base, () => -2.88, n, depth, muscle));

    // Напречнонабраздени снопове по предния срез. Фазите се различават.
    b.bundles = [];
    for (let j = 0; j < 5; j++) {
      const path = [];
      for (let k = 0; k <= 16; k++) path.push(new T.Vector3(-3.98 + k * 0.4975,
        -1.13 - j * 0.378 + 0.065 * Math.sin(k * 0.6 + j), 1.905));
      const fibre = new T.Mesh(new T.TubeGeometry(new T.CatmullRomCurve3(path), lo ? 28 : 48, 0.22, lo ? 10 : 16), muscle);
      g.add(fibre); b.bundles.push(fibre);
    }
    // Топъл/студен въздух над свободната повърхност, с преливане към графита.
    const paths = b.paths = new T.Group(); g.add(paths);
    const haze = new T.SpriteMaterial({ map: radTex(T), transparent: true, opacity: 0.72, depthWrite: false, toneMapped: false });
    const air = new T.Sprite(haze); air.position.set(0, 2.7, -1.6); air.scale.set(15, 5.6, 1);
    paths.add(air); b.air = haze;
    b.rad1 = heatArrow(T, paths, -2.65, true); b.rad2 = heatArrow(T, paths, -1.47, true);
    b.conv1 = heatArrow(T, paths, 1.47, false); b.conv2 = heatArrow(T, paths, 2.65, false);

    // Съдове на среза. Две артериални разклонения, директен AV шънт и повърхностен плексус.
    const blood = (color, opacity) => physMat(T, color, { roughness: 0.46, transparent: true, opacity, depthWrite: false }, real);
    const red = blood(0xb3262e, 0.8), blue = blood(COL.vein, 0.87);
    const path = a => a.map(p => new T.Vector3(p[0], p[1], p[2] == null ? 2.03 : p[2]));
    const vessels = [];
    const tube = (a, mat) => {
      const points = path(a);
      vessels.push(new T.CatmullRomCurve3(points));
      return dynTube(T, g, points, mat, lo ? 48 : 88, lo ? 10 : 16);
    };
    const feed = [[-3.35,-2.8,2.13],[-3.2,-1.74,2.13],[-2.65,-0.86,2.1],[-1.53,-0.55]];
    const av = [[-1.53,-0.55],[-1.04,-0.29],[-0.78,0.11],[-0.21,0.03],[0.12,0.49],[0.75,0.72]];
    const drain = [[0.75,0.72],[1.85,0.66],[2.7,0.34],[3.04,-0.68,2.08],[3.18,-1.8,2.13],[3.5,-2.8,2.13]];
    b.arteries.push(tube(feed, red), tube(av, red));
    b.veins.push(tube(drain, blue), tube([[-3.55,0.58],[-2.6,0.74],[-1.54,0.64],[-0.51,0.81],[0.75,0.72]], blue));
    b.branch = tube([[-1.53,-0.55],[-0.18,-0.65],[0.85,-0.46],[1.53,-0.32],[2.14,0.54]], red);
    // Меката сянка на съдовете се рисува веднъж в текстурата на среза.
    if (real) {
      const tex = canvasTex(T, lo ? 512 : 1024, lo ? 128 : 256, (c, w, h) => {
        for (let j = 0; j < 3; j++) c.drawImage(tDer.image, j * w / 3, 0, w / 3 + 1, h);
        const depth = c.createLinearGradient(0, 0, 0, h);
        depth.addColorStop(0, "rgba(64,17,40,0.58)");
        depth.addColorStop(0.33, "rgba(64,17,40,0.04)");
        depth.addColorStop(1, "rgba(64,17,40,0.42)");
        c.fillStyle = depth; c.fillRect(0, 0, w, h);
        c.filter = "blur(" + w / 65 + "px)";
        c.lineWidth = w / 26; c.strokeStyle = "rgba(48,8,24,0.7)";
        for (const curve of vessels) {
          c.beginPath();
          for (const p of curve.getPoints(64)) c.lineTo((p.x + 3.95) * w / 8, (1.29 - p.y) * h / 2.08);
          c.stroke();
        }
      });
      tex.encoding = T.sRGBEncoding;
      dermis.map = tex;
      if (!lo) dermis.bumpMap = dermis.roughnessMap = tex;
    }
    const twigs = [];
    for (let j = 0; j < 8; j++) {
      const x = -3.4 + j * 0.73;
      const y = 0.69 + 0.06 * Math.sin(j * 2), tip = 1.06 + 0.069 * Math.sin(j * 11);
      const arc = [[x,y],[x+0.06,0.94],[x+0.25,tip],[x+0.34,0.93],[x+0.46,y]];
      twigs.push(new T.TubeGeometry(new T.CatmullRomCurve3(path(arc)), 18, 0.032, 6));
    }
    g.add(new T.Mesh(merge(T, twigs), blue));
    const route = mkPath(T, path(feed.concat(av.slice(1), drain.slice(1))), 150);
    b.cells = pool(T, g, rbcGeo(T), physMat(T, 0x7a1414, { roughness: 0.64 }, real), lo ? 52 : 90);
    b.flow = stream(b.cells, [route], b.cells.max, { seed: 37, jit: 0.015, fade: 0.03 });

    // Капката израства върху кожата. При ограничено изпарение преминава през ръба.
    const wet = physMat(T, COL.sweat, { roughness: 0.1, clearcoat: lo ? 0 : 0.85,
      emissive: lin(T, COL.sweat), emissiveIntensity: 0.22, transparent: true, opacity: 0.91 }, real);
    b.drops = pool(T, g, new T.SphereGeometry(1, 16, 12), wet, lo ? 13 : 23, 6);
    b.mist = pool(T, g, new T.SphereGeometry(1, 8, 6), new T.MeshBasicMaterial({
      color: lin(T, COL.vap), transparent: true, opacity: 0.43, depthWrite: false, toneMapped: false
    }), lo ? 45 : 88, 7);
    b.phase = 0;
    b.anchors = {
      air: new T.Vector3(0, 3.6, 0.8), skin: new T.Vector3(-2.92, 1.42, 2.1),
      flow: new T.Vector3(1.67, -0.9, 2.2), core: new T.Vector3(0, -2.33, 2.33)
    };
  }

  function updBody(ctx, S, dt, t) {
    const b = ctx.cut, va = vesselWidth(S.vaso);
    tcol(b.core, S.Tc, 0); tcol(b.skin, S.Ts, 0); tcol(b.air.color, S.p.ta, 1);
    if (ctx.si === 5) {
      // При втрисане бледата кожа издава свития съд дори когато Ts още не е спаднала.
      b.skin.lerp(b.pale, clamp(1 - S.sbf / 0.19, 0, 1));
    } else if (ctx.si === 6) {
      b.core.lerp(S.bal < 0 ? b.cool : b.hot, clamp(Math.abs(S.bal) / 110, 0, 1));
    } else {
      const scale = Math.min(0.022, 1.74 / Math.max(Math.abs(S.rad), Math.abs(S.conv)));
      b.rad1(S.rad, scale); b.rad2(S.rad, scale); b.conv1(S.conv, scale); b.conv2(S.conv, scale);
    }
    b.arteries[0].set(0.043 + 0.24 * va); b.arteries[1].set(0.034 + 0.207 * va);
    b.branch.set(0.023 + 0.104 * va);
    b.veins[0].set(0.074 + 0.15 * va); b.veins[1].set(0.042 + 0.093 * va);
    const flow = clamp(Math.sqrt(S.sbf / 1.1), 0, 1);
    b.flow.size = 0.024 + va * 0.074;
    runS(b.flow, b.cells.max * flow, 0.018 + flow * 0.31, dt, t); endP(b.cells);
    for (let k = 0; k < b.bundles.length; k++) {
      const f = b.bundles[k], tr = S.tremor * Math.sin(t * (36 + k) + k * 1.53);
      f.position.y = 0.18 * tr; f.scale.x = 1 - 0.032 * Math.abs(tr);
    }
    const sw = S.p.water ? 0 : clamp(S.sweat / 0.48, 0, 1), v = _v[2];
    const n = Math.ceil(b.drops.max * Math.sqrt(sw));
    b.phase += dt * (0.21 + 0.26 * sw);
    for (let k = 0; k < n; k++) {
      const u = (b.phase + 0.618 * k) % 1, x = 7.38 * ((k * 0.38197 + 0.39) % 1) - 3.69;
      const runoff = S.drip > 0 && (k * 0.75488) % 1 < S.drip / S.sweat;
      const fall = runoff ? Math.max(0, (u - 0.42) / 0.58) : 0;
      const z = runoff ? 1.26 + 0.78 * Math.min(1, u / 0.42) : 1.8 - (k % 5) * 0.54;
      const r = (0.087 + 0.075 * sw) * Math.min(1, 5 * u, runoff ? 1 : 2 * (1 - u));
      v.set(x, skTop(x, z) - 1 + r * 0.29 - 4.65 * fall * fall, z + Math.min(0.27, fall * 0.62));
      _v.s.set(r * (fall ? 0.65 : 1), r * (fall ? 1.8 : 0.72), r);
      _m[0].compose(v, _q[5], _v.s); b.drops.m.setMatrixAt(b.drops.k++, _m[0]);
    }
    endP(b.drops);
    const vap = b.mist.max * clamp(S.ev / 210, 0, 1);
    for (let k = 0; k < vap; k++) {
      const u = (t * 0.55 + k * 0.618) % 1;
      v.set(7.38 * ((k * 0.38197 + 0.39) % 1) - 3.69 + u * 0.17 * Math.sin(5 * u + k),
        1.65 + u * (0.76 + Math.min(1, S.emax / 150)), 1.8 - (k % 5) * 0.54);
      put(b.mist, v, 0.057 * Math.sin(Math.PI * u));
    }
    endP(b.mist);
  }

  const gaugePos = temp => clamp((temp - 3400) / 8, 1, 99).toFixed(1) + "%";
  function bodyLabels(ctx, S) {
    const g = ctx.cut.g, b = ctx.cut, A = b.anchors;
    // Кеширане до промяна на видимите стойности.
    if (b.ta !== S.p.ta || b.water !== S.p.water) {
      b.ta = S.p.ta; b.water = S.p.water;
      b.airText = TT(b.water ? LB.water : LB.air) + " " + fx(b.ta, 1) + " °C";
    }
    if (b.ts !== Math.round(S.Ts * 10)) {
      b.ts = Math.round(S.Ts * 10); b.skinText = TT(LB.skin) + " " + fx(S.Ts, 1) + " °C";
    }
    if (b.sbf !== Math.round(S.sbf * 100)) {
      b.sbf = Math.round(S.sbf * 100); b.flowText = fx(S.sbf, 2) + " L/min";
    }
    const tc = Math.round(S.Tc * 100), set = Math.round(S.Tset * 100), warm = S.err > 0;
    const shiv = Math.round(S.shiv), nst = Math.round(S.nst * 10);
    if (b.tc !== tc || b.set !== set || b.warm !== warm || b.shiv !== shiv || b.nst !== nst) {
      b.tc = tc; b.set = set; b.warm = warm; b.shiv = shiv; b.nst = nst;
      b.coreText = TT(LB.core) + " " + fx(S.Tc, 1) + " °C · " + TT(LB.set) + " " + fx(S.Tset, 1) + " °C" +
        '<div style="position:relative;margin:8px 3px 5px;height:3px;background:var(--muted)">' +
        '<i style="position:absolute;top:-7px;margin-left:-4px;border:4px solid transparent;border-top:6px solid var(--ink);left:' + gaugePos(set) + '"></i>' +
        '<i style="position:absolute;top:-3px;width:9px;height:9px;border-radius:50%;margin-left:-4px;left:' + gaugePos(tc) +
        ';background:' + hx(warm ? COL.warm : COL.cold) + '"></i></div>' +
        TT(LB.shiv) + " " + shiv + " W · " + TT(LB.nst) + " " + fx(S.nst, 1) + " W";
    }
    label(ctx, b.airText, g, A.air); label(ctx, b.skinText, g, A.skin);
    label(ctx, b.flowText, g, A.flow); label(ctx, b.coreText, g, A.core);
  }

  // =====================================================================================
  // НИВО 2: РАЗРЕЗ НА КОЖАТА (1 единица = 150 µm; блок 1,2 × 0,6 mm; предната стена z = 2 е срезът)
  // =====================================================================================
  const ZV = 2.0;
  const skTop = (x, z) => 2.6 + 0.025 * Math.sin(x * 9 + z * 2) + 0.02 * Math.sin(z * 7 - x * 3);
  const skDej = (x, z) => 1.95 + 0.17 * Math.sin(4.5 * x) * Math.cos(4.5 * (z - 2));
  const skHyp = (x, z) => -1.6 + 0.08 * Math.sin(x * 1.7 + z);
  function slab(T, fT, fB, sx, sz, mats) {
    const g = new T.BoxGeometry(8, 1, 4, sx, 1, sz), p = g.attributes.position;
    for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i); p.setY(i, y > 0 ? fT(x, z) : fB(x, z)); }
    g.computeVertexNormals(); return new T.Mesh(g, mats);
  }
  function tissueMaps(T) {
    // --- срезови текстури: епидермис (рогов слой, бодлив, базален), дерма (колаген), подкожие (адипоцити) ---
    const tEpi = canvasTex(T, 256, 128, (c, w, h) => { const R0 = RNG(3); c.fillStyle = "#d29a95"; c.fillRect(0, 0, w, h);
      for (let k = 0; k < 220; k++) { const x = R0() * w, y = h * 0.22 + R0() * h * 0.62; c.strokeStyle = "rgba(140,72,80,0.35)"; c.beginPath(); c.ellipse(x, y, 6 + R0() * 3, 4 + R0() * 2, 0, 0, 6.283); c.stroke(); c.fillStyle = "rgba(110,52,66,0.55)"; c.beginPath(); c.arc(x, y, 1.4, 0, 6.283); c.fill(); }
      c.fillStyle = "#a36a66"; c.fillRect(0, 0, w, h * 0.16); c.strokeStyle = "rgba(235,190,186,0.35)"; for (let k = 0; k < 6; k++) { c.beginPath(); c.moveTo(0, 3 + k * 3.2); for (let x = 0; x <= w; x += 16) c.lineTo(x, 3 + k * 3.2 + Math.sin(x * 0.1 + k) * 0.8); c.stroke(); }
      c.fillStyle = "#8a4a52"; c.fillRect(0, h * 0.16, w, h * 0.04);
      for (let x = 2; x < w; x += 5) { c.fillStyle = "rgba(96,40,58,0.85)"; c.beginPath(); c.ellipse(x, h * 0.9, 2, 3.6, 0, 0, 6.283); c.fill(); } }, [4, 1]);
    const tDer = canvasTex(T, 256, 256, (c, w, h) => { const R0 = RNG(7); c.fillStyle = "#c9858d"; c.fillRect(0, 0, w, h);
      for (let k = 0; k < 140; k++) { const y = R0() * h, x = R0() * w, L0 = 40 + R0() * 80; c.strokeStyle = `rgba(${232 + R0() * 16 | 0},${176 + R0() * 20 | 0},${182 + R0() * 18 | 0},${0.25 + R0() * 0.25})`; c.lineWidth = 1.5 + R0() * 3; c.beginPath(); c.moveTo(x, y); for (let s = 0; s <= L0; s += 8) c.lineTo(x + s, y + 5 * Math.sin(s * 0.12 + k)); c.stroke(); }
      for (let k = 0; k < 70; k++) { c.fillStyle = "rgba(100,44,62,0.7)"; c.beginPath(); c.ellipse(R0() * w, R0() * h, 3.5, 1.4, R0() * 0.6, 0, 6.283); c.fill(); } }, [3, 1.4]);
    const tHyp = canvasTex(T, 256, 256, (c, w, h) => { const R0 = RNG(9); c.fillStyle = "#b9777b"; c.fillRect(0, 0, w, h);
      for (let k = 0; k < 95; k++) { const x = R0() * w, y = R0() * h, r = 12 + R0() * 10, gr = c.createRadialGradient(x - 3, y - 3, 1, x, y, r); gr.addColorStop(0, "#f6c4b4"); gr.addColorStop(1, "#e3a294"); c.fillStyle = gr; c.beginPath(); c.arc(x, y, r, 0, 6.283); c.fill(); c.strokeStyle = "rgba(150,80,88,0.6)"; c.lineWidth = 1.2; c.stroke(); } }, [3, 1]);
    const tSurf = canvasTex(T, 256, 256, (c, w, h) => { const R0 = RNG(13); c.fillStyle = "#c98f8a"; c.fillRect(0, 0, w, h); c.strokeStyle = "rgba(120,62,66,0.35)"; c.lineWidth = 1.2;
      for (let k = 0; k < 26; k++) { const a = k % 2 ? 0.6 : -0.6, x0 = R0() * w, y0 = R0() * h; c.beginPath(); c.moveTo(x0 - 160 * Math.cos(a), y0 - 160 * Math.sin(a)); c.lineTo(x0 + 160 * Math.cos(a), y0 + 160 * Math.sin(a)); c.stroke(); }
      for (let k = 0; k < 30; k++) { c.fillStyle = "rgba(90,40,48,0.5)"; c.beginPath(); c.arc(R0() * w, R0() * h, 1.6, 0, 6.283); c.fill(); } }, [3, 1.5]);
    [tEpi, tDer, tHyp, tSurf].forEach(x => { x.encoding = T.sRGBEncoding; });
    return { tEpi, tDer, tHyp, tSurf };
  }
  function buildSkin(ctx, T, G) {
    const g = new T.Group(); g.name = "lvSkin"; G.scene.add(g); ctx.LV.skin = { g, base: 1 }; const real = ctx.real, lo = ctx.low, V = (x, y, z) => new T.Vector3(x, y, z == null ? ZV : z);
    const { tEpi, tDer, tHyp, tSurf } = ctx.maps;
    const sec = (tex, o) => physMat(T, 0xffffff, Object.assign({ map: tex, roughness: 0.62, clearcoat: real ? 0.3 : 0, clearcoatRoughness: 0.4, envMapIntensity: 0.5 }, o || {}), real);
    const mEpi = sec(tEpi), mSurf = sec(tSurf, { bumpMap: tSurf, bumpScale: 0.015, roughness: 0.5 }), mDer = sec(tDer), mHyp = sec(tHyp);
    g.add(slab(T, skTop, skDej, lo ? 64 : 128, lo ? 16 : 32, [mEpi, mEpi, mSurf, mEpi, mEpi, mEpi]));
    g.add(slab(T, skDej, skHyp, lo ? 64 : 128, lo ? 8 : 16, mDer));
    g.add(slab(T, skHyp, () => -3.0, 24, 4, mHyp));
    ctx.skinTint = [mEpi, mSurf]; ctx.tintC = new T.Color();
    // --- съдове (оста на срезовата равнина: половината стърчи от среза) ---
    const am = physMat(T, COL.art, { roughness: 0.35, transparent: true, opacity: 0.5, depthWrite: false, emissive: lin(T, 0x3a0b16), emissiveIntensity: 0.2 }, real);
    const vm = physMat(T, COL.vein, { roughness: 0.4, transparent: true, opacity: 0.45, depthWrite: false, emissive: lin(T, 0x0b1440), emissiveIntensity: 0.2 }, real);
    const A = [[-4.2, -1.3], [-3.2, -1.22], [-2.5, -1.32], [-1.6, -1.38], [-1.0, -1.3], [-0.3, -1.22], [0.3, -1.3], [0.7, -1.35, 1.3]];
    const ASC = [[-1.0, -1.3], [-1.06, -0.5], [-0.94, 0.3], [-1.0, 1.02]];
    const AP2 = [[-2.75, 1.0], [-1.9, 1.05], [-1.0, 1.02], [-0.2, 1.06], [0.55, 1.0]];
    const AVA = []; for (let k = 0; k <= 14; k++) { const a = k * 1.25; AVA.push([-2.5 + 0.13 * Math.sin(a), -1.22 + k * 0.12, ZV + 0.05 + 0.08 * Math.cos(a)]); } AVA.push([-2.52, 0.55]);
    const V1 = [[-2.52, 0.55], [-2.0, 0.64], [-1.4, 0.58], [-0.8, 0.66], [-0.42, 0.95], [-0.3, 1.3]];
    const V2 = [[-3.75, 1.3], [-3.0, 1.36], [-2.2, 1.28], [-1.4, 1.35], [-0.6, 1.3], [0.2, 1.34], [0.65, 1.28]];
    const D = [[-3.75, 1.3], [-3.88, 0.6], [-3.8, -0.4], [-3.9, -1.48], [-4.2, -1.52]];
    const XP = [-2.443, -1.047, 0.349], ZL = ZV + 0.08, loop = xp => [[xp - 0.07, 1.04], [xp - 0.08, 1.5, ZL], [xp - 0.05, 1.92, ZL], [xp, 2.03, ZL], [xp + 0.05, 1.92, ZL], [xp + 0.09, 1.5, ZL], [xp + 0.12, 1.33]];
    const vv = a => a.map(p => V(p[0], p[1], p[2]));
    const rs = lo ? 8 : 12;
    ctx.ves = { A: dynTube(T, g, vv(A), am, 80, rs), ASC: dynTube(T, g, vv(ASC), am, 30, rs), AP2: dynTube(T, g, vv(AP2), am, 40, rs), AVA: dynTube(T, g, vv(AVA), am, 90, rs),
      V1: dynTube(T, g, vv(V1), vm, 50, rs), V2: dynTube(T, g, vv(V2), vm, 70, rs), D: dynTube(T, g, vv(D), vm, 50, rs) };
    ctx.caps = XP.map(xp => { const t0 = dynTube(T, g, vv(loop(xp)), am, 36, lo ? 6 : 8); t0.set(0.032); return t0; });
    // маршрути на еритроцитите (от свързаните съдове)
    const v2L = x => V2.filter(p => p[0] < x).reverse(), ap2To = xp => (xp < -1 ? AP2.filter(p => p[0] < -1.0 && p[0] > xp).reverse() : AP2.filter(p => p[0] > -1.0 && p[0] < xp));
    const rA = mkPath(T, vv(A), 90);
    const rAVA = mkPath(T, vv([].concat(A.slice(0, 2), AVA, V1.slice(1), v2L(-0.35), D.slice(1))), 160);
    const rCap = XP.map(xp => mkPath(T, vv([].concat(A.slice(0, 4), ASC.slice(1), ap2To(xp), loop(xp), v2L(xp + 0.1), D.slice(1))), 170));
    const rbcN = lo ? 90 : 150;
    ctx.sp = {
      rbc: pool(T, g, rbcGeo(T), physMat(T, COL.rbc, { roughness: 0.45, clearcoat: real ? 0.5 : 0, emissive: lin(T, 0x3a0709), emissiveIntensity: 0.2 }, real), rbcN, 4),
      heat: pool(T, g, new T.SphereGeometry(1, 10, 8), glowMat(T, COL.heat, 0.22), lo ? 60 : 100, 6),
      sweat: pool(T, g, new T.SphereGeometry(1, 10, 8), pmat(T, COL.sweat, { emissiveIntensity: 0.35 }), lo ? 60 : 90, 6),
      na: pool(T, g, new T.SphereGeometry(1, 10, 8), pmat(T, COL.na, { emissiveIntensity: 0.3 }), 60, 6),
      ach: pool(T, g, new T.SphereGeometry(1, 8, 6), pmat(T, COL.ach, { emissiveIntensity: 0.35 }), 40, 6),
      drop: pool(T, g, (() => { const s = new T.SphereGeometry(1, 16, 12); s.scale(1, 0.6, 1); return s; })(), physMat(T, COL.sweat, { roughness: 0.05, clearcoat: 1, clearcoatRoughness: 0.03, transparent: true, opacity: 0.78, emissive: lin(T, COL.sweat), emissiveIntensity: 0.12 }, real), 12, 6),
      drip: pool(T, g, new T.SphereGeometry(1, 12, 9), physMat(T, COL.sweat, { roughness: 0.05, clearcoat: 1, transparent: true, opacity: 0.8, emissive: lin(T, COL.sweat), emissiveIntensity: 0.12 }, real), 40, 6),
      vap: pool(T, g, new T.SphereGeometry(1, 8, 6), new T.MeshBasicMaterial({ color: lin(T, COL.vap), transparent: true, opacity: 0.3, depthWrite: false }), lo ? 80 : 130, 7)
    };
    ctx.sS = { A: stream(ctx.sp.rbc, [rA], 60, { size: 0.05, jit: 0.03, seed: 31 }), AVA: stream(ctx.sp.rbc, [rAVA], 50, { size: 0.05, jit: 0.025, seed: 32 }), cap: stream(ctx.sp.rbc, rCap, 45, { size: 0.042, jit: 0.006, seed: 33 }) };
    useRbc(ctx, T, "skin", [ctx.sp.rbc]);
    // топлина от венозния плексус към повърхността (∝ qcs)
    const hp = [], Rh = RNG(41); for (let k = 0; k < 12; k++) { const x = -3.6 + k * 0.36 + Rh() * 0.15, y0 = 1.32 + 0.04 * Math.sin(x * 2); hp.push(mkPath(T, [V(x, y0, ZV + 0.05), V(x + 0.1, 2.0, ZV + 0.04), V(x + 0.05, skTop(x, ZV) + 0.05, ZV - 0.1), V(x - 0.1, 3.3, ZV - 0.3)], 24)); }
    ctx.sS.heat = stream(ctx.sp.heat, hp, ctx.sp.heat.max, { size: 0.075, jit: 0.06, seed: 42, fade: 0.25 });
    // --- еккринна потна жлеза: навито кълбо в дълбоката дерма, канал през дермата, спирала през епидермиса до пората ---
    const gm = physMat(T, COL.gland, { roughness: 0.4, transparent: true, opacity: 0.62, depthWrite: false, emissive: lin(T, 0x3a1020), emissiveIntensity: 0.15 }, real);
    const GC = [2.3, -1.9, ZV - 0.1], coil = []; for (let k = 0; k <= 90; k++) { const tt = k / 90 * 2 * Math.PI * 0.94, r = 0.46 + 0.2 * Math.cos(5 * tt); coil.push([GC[0] + r * Math.cos(2 * tt), GC[1] + 0.22 * Math.sin(5 * tt), GC[2] + r * 0.72 * Math.sin(2 * tt)]); }
    const ce = coil[coil.length - 1], duct = [[ce[0], ce[1], ce[2]], [2.35, -1.45, ZV], [2.25, -0.8], [2.32, -0.1], [2.22, 0.6], [2.3, 1.3], [2.27, 1.86]];
    const spi = []; for (let k = 1; k <= 22; k++) { const a = k * 0.75; spi.push([2.27 + 0.07 * Math.cos(a), 1.86 + k * (skTop(2.27, ZV) - 1.86) / 22, ZV + 0.07 * Math.sin(a)]); }
    const tc = dynTube(T, g, vv(coil), gm, lo ? 160 : 260, lo ? 8 : 10); tc.set(0.15);
    const td = dynTube(T, g, vv(duct.concat(spi)), gm, 120, lo ? 6 : 8); td.set(0.085);
    const pore = V(2.27 + 0.07 * Math.cos(22 * 0.75), skTop(2.27, ZV), ZV + 0.07 * Math.sin(22 * 0.75));
    const sweatP = mkPath(T, vv(coil.concat(duct.slice(1), spi)), 220);
    ctx.sS.sweat = stream(ctx.sp.sweat, [sweatP], ctx.sp.sweat.max, { size: 0.055, jit: 0.02, seed: 51, fade: 0.04 });
    const naP = [], Rn = RNG(52); for (let k = 0; k < 10; k++) { const y = -0.8 + k * 0.26, x = 2.28 + 0.04 * Math.sin(y * 3), s = k % 2 ? 1 : -1; naP.push(mkPath(T, [V(x, y, ZV + 0.04), V(x + s * 0.25, y + 0.05, ZV + 0.06), V(x + s * 0.55, y + 0.12 + Rn() * 0.1, ZV + 0.02)], 10)); }
    ctx.sS.na = stream(ctx.sp.na, naP, 60, { size: 0.06, jit: 0.02, seed: 53 });
    // холинергично симпатиково влакно до кълбото
    const nm = physMat(T, COL.nerve, { roughness: 0.5, emissive: lin(T, 0x222428), emissiveIntensity: 0.2 }, real);
    const NV = [[3.95, -2.75], [3.45, -2.45], [3.12, -2.12], [2.98, -1.95]]; const tn = dynTube(T, g, vv(NV), nm, 30, 6); tn.set(0.04);
    const term = new T.Mesh(new T.SphereGeometry(0.075, 12, 9), nm); term.position.copy(V(2.98, -1.95)); g.add(term);
    const achP = []; for (let k = 0; k < 5; k++) { const a = -0.6 + k * 0.4; achP.push(mkPath(T, [V(2.98, -1.95), V(2.98 - 0.18 * Math.cos(a), -1.95 + 0.18 * Math.sin(a), ZV + 0.05)], 6)); }
    ctx.sS.ach = stream(ctx.sp.ach, achP, 40, { size: 0.045, jit: 0.03, seed: 54, fade: 0.2 });
    // пори на повърхността: капки ∝ sweat, пара ∝ ev, стичане ∝ drip (по повърхността към ръба и надолу)
    const PO = [[pore.x, pore.z], [0.9, 1.7], [1.6, 1.35], [3.1, 1.55], [3.6, 1.85], [2.9, 0.95], [1.2, 0.9]];
    ctx.pores = PO.map(([x, z]) => V(x, skTop(x, z), z));
    const dp = [], vp = [], Rv = RNG(61);
    ctx.pores.forEach((p, k) => { if (k > 4) return; dp.push(mkPath(T, [p.clone(), V(p.x + 0.05, skTop(p.x, 1.98) + 0.02, 1.98), V(p.x + 0.06, skTop(p.x, 1.98) - 0.1, 2.12), V(p.x + 0.07, -3.2, 2.2)], 30)); });
    for (let k = 0; k < 14; k++) { const p = k < 7 ? ctx.pores[k] : V(-3.6 + Rv() * 7.4, 0, 0.6 + Rv() * 1.3); if (k >= 7) p.y = skTop(p.x, p.z); vp.push(mkPath(T, [p.clone(), V(p.x + 0.15, p.y + 0.6, p.z), V(p.x - 0.1, p.y + 1.3, p.z - 0.2)], 12)); }
    ctx.sS.drip = stream(ctx.sp.drip, dp, 40, { size: 0.097, seed: 62, fade: 0.06 }); ctx.sS.vap = stream(ctx.sp.vap, vp, ctx.sp.vap.max, { size: 0.04, jit: 0.12, seed: 63, fade: 0.3 });
    const sc = scaleBar(T, 2, "300 µm", 0.3); if (sc) { sc.position.set(-3.9, -3.45, ZV + 0.1); g.add(sc); }
    ctx.sA = { art: V(-1.7, -1.75, ZV + 0.1), ava: V(-2.85, -0.35, ZV + 0.1), vp: V(-3.0, 1.55, ZV + 0.15), epi: V(-3.3, 2.35, ZV + 0.05), gl: V(2.3, -2.55, ZV + 0.35), duct: V(2.12, 0.54, ZV + 0.1), na: V(3.1, -0.48, ZV + 0.1), vap: V(2.2, 3.47, ZV - 0.1) };
  }
  function updSkin(ctx, S, dt, t) {
    const vs = ctx.ves, va = vesselWidth(S.vaso), fb = clamp(S.sbf / 0.24, 0.1, 6);
    // диаметри ∝ vaso: артериола 10–54 µm, AVA 8–45 µm, плексус 21–57 µm
    vs.A.set(0.033 + 0.147 * va); vs.ASC.set(0.04 + 0.05 * va); vs.AP2.set(0.035 + 0.035 * va); vs.AVA.set(0.026 + 0.124 * va); vs.V1.set(0.05 + 0.12 * va); vs.V2.set(0.07 + 0.12 * va); vs.D.set(0.12 + 0.05 * va);
    // кожа: оттенък ∝ Ts (бледа/синкава при студ, зачервена при топло)
    const dT = S.Ts - 33.5, kk = clamp(dT < 0 ? -dT / 9 : dT / 3.5, 0, 1) * 0.45, tg = ctx.tintC;
    tcol(tg, dT < 0 ? 33 : 38, 1); for (let k = 0; k < ctx.skinTint.length; k++) ctx.skinTint[k].color.setRGB(1, 1, 1).lerp(tg, kk);
    // еритроцити: артериолата ∝ sbf; AVA само при отворени анастомози; капилярите — почти постоянно (хранителен кръвоток)
    const sp = 0.045 * clamp(Math.sqrt(fb), 0.35, 2.2);
    runS(ctx.sS.A, 60 * clamp(0.25 + 0.3 * fb, 0.15, 1), sp, dt, t); runS(ctx.sS.AVA, 50 * clamp((va - 0.3) / 0.55, 0, 1), sp * 0.8, dt, t); runS(ctx.sS.cap, 45 * clamp(0.45 + 0.55 * va, 0, 1), sp * 0.4, dt, t);
    runS(ctx.sS.heat, ctx.sp.heat.max * clamp(Math.abs(S.qcs) / 170, 0, 1), 0.12, dt, t, S.qcs < 0);
    // пот
    const sw = S.p.water ? 0 : clamp(S.sweat / 0.75, 0, 1);
    runS(ctx.sS.sweat, ctx.sp.sweat.max * sw, 0.03 + 0.05 * sw, dt, t); runS(ctx.sS.na, 60 * sw, 0.25, dt, t); runS(ctx.sS.ach, 40 * sw, 0.6, dt, t);
    const P = ctx.sp.drop, v = _v[2];
    if (sw > 0) for (let k = 0; k < ctx.pores.length; k++) {
      const u = (t * 0.35 + k * 0.618) % 1;
      const r = (0.085 + 0.16 * sw) * (S.drip > 0 ? 1 : Math.sin(Math.PI * u));
      v.copy(ctx.pores[k]); v.y += r * 0.25; put(P, v, r);
    }
    runS(ctx.sS.drip, 40 * clamp(S.drip, 0, 1), 0.18, dt, t);
    runS(ctx.sS.vap, ctx.sp.vap.max * clamp(S.ev / 200, 0, 1), 0.1, dt, t);
  }

  // =====================================================================================
  // НИВО 3: МОЗЪК И ХИПОТАЛАМУС (мозъкът ≈16 cm = 6 ед.; хипоталамусът ≈1 cm е схематичен)
  // =====================================================================================
  function buildHypo(ctx, T, G) {
    const g = new T.Group(); g.name = "lvHypo"; G.scene.add(g); ctx.LV.hypo = { g, base: 1 };
    ctx.gH = mkGauge(ctx, T, g, 4.2); ctx.gH.g.position.set(4.1, -0.1, 0);
    ctx.hp = { imp: pool(T, g, new T.SphereGeometry(1, 10, 8), pmat(T, COL.heat, { emissiveIntensity: 0.7 }), 60, 8), neu: pool(T, g, new T.SphereGeometry(1, 10, 8), pmat(T, COL.heat, { emissiveIntensity: 0.8 }), 12, 8) };
    const done = holder => { if (ctx.dead) return; placeHypo(ctx, T, g, holder); };
    const fallback = () => { const m = new T.Mesh(lumpy(T, 1, 0, 0, 0, 3, 3, 2.3, 2.4, 0.06), physMat(T, 0xd9a3a3, { transparent: true, opacity: 0.25, depthWrite: false, roughness: 0.6 }, ctx.real)); const h = new T.Group(); h.add(m); done(h); };
    if (window.ORG && ORG.load) {
      ORG.load("brain", { transparent: true, opacity: ctx.real ? 0.22 : 0.26, clearcoat: 0.3 }).then(o => {
        if (ctx.dead) { if (o.userData.dispose) o.userData.dispose(); return; }
        const h = new T.Group(); h.add(o); h.rotation.y = 0.888; ORG.fit(h, 6);
        o.traverse(m => { if (m.isMesh) { m.material.depthWrite = false; m.renderOrder = 6; } }); done(h);
      }).catch(e => { if (!ctx.dead) { console.warn("thermo-3d: brain", e && e.message); fallback(); } });
    } else fallback();
  }
  function placeHypo(ctx, T, g, h) {
    h.updateMatrixWorld(true); const pts = [], v = new T.Vector3();
    h.traverse(m => { if (!m.isMesh) return; const a = m.geometry.attributes.position, st = Math.max(1, Math.floor(a.count / 4000)); for (let i = 0; i < a.count; i += st) pts.push(v.fromBufferAttribute(a, i).applyMatrix4(m.matrixWorld).clone()); });
    const bb = new T.Box3().setFromPoints(pts), mn = bb.min, mx = bb.max, Hh = mx.y - mn.y, Lx = mx.x - mn.x, zc = (mn.z + mx.z) / 2;
    // предна посока: долните 20 % (мозъчен ствол, малък мозък) са зад центъра
    let sx = 0, c = 0; pts.forEach(p => { if (p.y < mn.y + 0.2 * Hh) { sx += p.x; c++; } }); const xb = c ? sx / c : 0, ant = xb > (mn.x + mx.x) / 2 ? -1 : 1;
    if (ant > 0) { h.rotation.y += Math.PI; h.position.x = -h.position.x; h.position.z = -h.position.z; h.updateMatrixWorld(true); pts.forEach(p => { p.x = -p.x; p.z = -p.z; }); bb.setFromPoints(pts); }
    g.add(h); ctx.brain = h;
    const xa = bb.min.x, hx = xa + 0.43 * (bb.max.x - bb.min.x);
    // вентрална повърхност по средната линия при hx → дъно на хипоталамуса
    let yv = 9; pts.forEach(p => { if (Math.abs(p.x - hx) < 0.25 && Math.abs(p.z - zc) < 0.35 && p.y < yv && p.y > bb.min.y + 0.18 * Hh) yv = p.y; });
    if (yv > 8) yv = bb.min.y + 0.33 * Hh;
    const hy = yv + 0.2, H = new T.Vector3(hx, hy, zc);
    let bx = 0, bz = 0, bn = 0; pts.forEach(p => { if (p.y < bb.min.y + 0.06 * Hh) { bx += p.x; bz += p.z; bn++; } }); const bot = new T.Vector3(bn ? bx / bn : hx + 0.8, bb.min.y, bn ? bz / bn : zc);
    const real = ctx.real, hm = physMat(T, COL.hyp, { roughness: 0.45, emissive: lin(T, 0x40101c), emissiveIntensity: 0.2 }, real);
    const hyp = new T.Mesh(lumpy(T, 0.2, hx + 0.02, hy, zc, 5, 1.25, 0.85, 0.75, 0.08), hm); hyp.renderOrder = 4; g.add(hyp);
    const pm = physMat(T, COL.warm, { roughness: 0.4, emissive: lin(T, COL.warm), emissiveIntensity: 0.4 }, real), poaP = new T.Vector3(hx - 0.2, hy + 0.06, zc);
    const poa = new T.Mesh(lumpy(T, 0.11, poaP.x, poaP.y, poaP.z, 6, 1.1, 1, 0.8, 0.1), pm); poa.renderOrder = 4; g.add(poa);
    const pg = glowMat(T, COL.warm, 0.3), pgl = new T.Mesh(new T.SphereGeometry(0.36, 20, 14), pg); pgl.position.copy(poaP); pgl.renderOrder = 8; g.add(pgl);
    // хипофиза, оптична хиазма, мамиларни тела — анатомични ориентири
    const nm = physMat(T, 0xced4da, { roughness: 0.5 }, real), pit = physMat(T, 0xb06a78, { roughness: 0.5 }, real);
    const stalk = new T.Mesh(new T.CylinderGeometry(0.03, 0.04, 0.26, 10), pit); stalk.position.set(hx - 0.04, hy - 0.27, zc); stalk.rotation.z = 0.2; g.add(stalk);
    const hyph = new T.Mesh(lumpy(T, 0.1, hx - 0.07, hy - 0.45, zc, 7, 1.2, 0.8, 1.1, 0.06), pit); g.add(hyph);
    [-1, 1].forEach(s => { const o = new T.Mesh(new T.CylinderGeometry(0.035, 0.035, 0.5, 10), nm); o.position.set(hx - 0.36, hy - 0.16, zc); o.rotation.set(Math.PI / 2, 0, 0); o.rotation.y = s * 0.7; g.add(o);
      const mb = new T.Mesh(new T.SphereGeometry(0.055, 12, 9), pit); mb.position.set(hx + 0.24, hy - 0.14, zc + s * 0.06); g.add(mb); });
    [hyp, poa, stalk, hyph].forEach(m => { m.renderOrder = 4; });
    // топлочувствителни неврони в преоптичната област
    const R0 = RNG(71); ctx.neuP = []; for (let k = 0; k < 8; k++) ctx.neuP.push(new T.Vector3(poaP.x + (R0() - 0.5) * 0.2, poaP.y + (R0() - 0.5) * 0.14, poaP.z + (R0() - 0.5) * 0.16));
    // изходни пътища: предна (топлоотдаване) и задна (треперене) част → мозъчен ствол → гръбначен мозък
    const post = new T.Vector3(hx + 0.2, hy - 0.02, zc), mid = new T.Vector3((hx + bot.x) / 2 + 0.15, (hy + bot.y) / 2, (zc + bot.z) / 2);
    ctx.impA = mkPath(T, [poaP, new T.Vector3(hx, hy - 0.05, zc + 0.04), new T.Vector3(mid.x, mid.y, mid.z + 0.05), new T.Vector3(bot.x, bot.y, bot.z + 0.05), new T.Vector3(bot.x, bot.y - 0.8, bot.z + 0.05)], 60);
    ctx.impB = mkPath(T, [post, new T.Vector3(mid.x + 0.06, mid.y, mid.z - 0.05), new T.Vector3(bot.x + 0.04, bot.y, bot.z - 0.05), new T.Vector3(bot.x + 0.04, bot.y - 0.8, bot.z - 0.05)], 60);
    ctx.sImpA = stream(ctx.hp.imp, [ctx.impA], 30, { size: 0.06, seed: 72, fade: 0.05 }); ctx.sImpB = stream(ctx.hp.imp, [ctx.impB], 30, { size: 0.06, seed: 73, fade: 0.05 });
    ctx.poaM = pm; ctx.poaG = pg; ctx.hA = { poa: poaP.clone().add(new T.Vector3(-0.45, 0.5, 0)), neu: poaP.clone().add(new T.Vector3(0.5, -0.32, 0)), set: null };
    ctx.gH.g.position.set(bb.max.x + 0.9, (bb.min.y + bb.max.y) / 2, zc);
    if (ctx.brain && ctx.brain.children[0] && ctx.brain.children[0].userData.org) orgUse(ctx, "hypo", "brain");
  }
  function updHypo(ctx, S, dt, t) {
    updGauge(ctx.gH, S, t); if (!ctx.poaM) return;
    const e = S.err, a = clamp(Math.abs(e) / 1.0, 0, 1);
    tcol(ctx.poaM.color, e >= 0 ? 38 : 33, 1); ctx.poaM.emissive.copy(ctx.poaM.color); ctx.poaM.emissiveIntensity = 0.2 + 0.9 * a; ctx.poaG.color.copy(ctx.poaM.color); ctx.poaG.opacity = 0.05 + 0.35 * a * (0.8 + 0.2 * Math.sin(t * 4));
    // честота на топлочувствителните неврони ∝ Tc (светкавици)
    const fr = clamp(1 + 1.6 * (S.Tc - 36), 0.2, 9), P = ctx.hp.neu, v = _v[2];
    for (let k = 0; k < ctx.neuP.length; k++) { const ph = (t * fr * (0.8 + 0.05 * k) + k * 0.37) % 1, s = ph < 0.15 ? 0.05 * (1 - ph / 0.15) : 0.012; v.copy(ctx.neuP[k]); put(P, v, s, null); }
    runS(ctx.sImpA, 30 * clamp(e / 1.0, 0, 1), 0.35, dt, t); runS(ctx.sImpB, 30 * clamp(-e / 1.0, 0, 1), 0.35, dt, t);
  }

  // =====================================================================================
  // НИВО 4: СКЕЛЕТЕН МУСКУЛ + КАФЯВА МАСТНА КЛЕТКА (1 единица = 20 µm; лупа: митохондрий с UCP1)
  // =====================================================================================
  function buildMusc(ctx, T, G) {
    const g = new T.Group(); g.name = "lvMusc"; G.scene.add(g); ctx.LV.musc = { g, base: 1 }; const real = ctx.real, lo = ctx.low;
    const RF = 1.25, LEN = 9;
    const band = canvasTex(T, 8, 128, (c, w, h) => { const st = [[0, 0.03, 70], [0.03, 0.2, 235], [0.2, 0.42, 120], [0.42, 0.47, 160], [0.47, 0.53, 105], [0.53, 0.58, 160], [0.58, 0.8, 120], [0.8, 0.97, 235], [0.97, 1, 70]];
      st.forEach(([a, b, v]) => { c.fillStyle = `rgb(${v},${v},${v})`; c.fillRect(0, a * h, w, (b - a) * h + 1); }); }, [1, LEN / 0.125]);
    const fm = physMat(T, 0xa0303a, { map: band, bumpMap: band, bumpScale: 0.008, roughness: 0.5, clearcoat: real ? 0.5 : 0, clearcoatRoughness: 0.3, emissive: lin(T, COL.heat), emissiveIntensity: 0 }, real);
    const capTex = canvasTex(T, 256, 256, (c, w, h) => { c.fillStyle = "#6a1a22"; c.fillRect(0, 0, w, h); const R0 = RNG(5);
      for (let k = 0; k < 4200; k++) { const a = R0() * 6.283, r = Math.sqrt(R0()) * 125, x = 128 + Math.cos(a) * r, y = 128 + Math.sin(a) * r, v = R0(); c.fillStyle = `rgba(${150 + v * 40 | 0},${48 + v * 20 | 0},${56 + v * 16 | 0},0.7)`; c.beginPath(); c.arc(x, y, 1.1 + R0() * 0.8, 0, 6.283); c.fill(); }
      for (let k = 0; k < 3; k++) { const a = k * 2.1 + 0.4; c.fillStyle = "rgba(74,30,52,0.85)"; c.beginPath(); c.ellipse(128 + Math.cos(a) * 116, 128 + Math.sin(a) * 116, 8, 4, a + 1.57, 0, 6.283); c.fill(); } });
    const cm = physMat(T, 0xffffff, { map: capTex, roughness: 0.6, clearcoat: real ? 0.4 : 0 }, real); ctx.fibM = fm;
    const fibs = [[1.9, -1.8], [-0.75, -1.8], [0.6, -4.0], [-2.0, -4.0]], R0 = RNG(21), rad = (a, ph) => RF * (1 + 0.035 * Math.cos(6 * a + ph) + 0.02 * Math.cos(3 * a + 2 * ph));
    ctx.fibG = []; const hp = [];
    fibs.forEach(([cy, cz]) => {
      const fg = new T.Group(); fg.position.set(0, cy, cz); g.add(fg); ctx.fibG.push({ g: fg, y: cy, ph: R0() * 6 });
      const ph = R0() * 6, ge = new T.CylinderGeometry(1, 1, LEN, lo ? 36 : 56, 1, true), p = ge.attributes.position;
      for (let i = 0; i < p.count; i++) { const x = p.getX(i), z = p.getZ(i), a = Math.atan2(z, x), r = rad(a, ph); p.setXYZ(i, Math.cos(a) * r, p.getY(i), Math.sin(a) * r); }
      ge.computeVertexNormals(); ge.rotateZ(-Math.PI / 2); fg.add(new T.Mesh(ge, fm));
      const sg = new T.CircleGeometry(1, lo ? 36 : 56), q = sg.attributes.position;
      for (let i = 1; i < q.count; i++) { const x = q.getX(i), y = q.getY(i), a = Math.atan2(y, x), r = rad(-a, ph); q.setXY(i, Math.cos(a) * r, Math.sin(a) * r); }
      sg.rotateY(Math.PI / 2); const cap = new T.Mesh(sg, cm); cap.position.x = LEN / 2; fg.add(cap);
      if (cz > -2) for (let k = 0; k < 8; k++) { const x = -3.8 + k * 1.05; hp.push(mkPath(T, [[x, cy + RF * 0.8, cz + RF * 0.5], [x + 0.2, cy + RF + 0.8, cz + RF * 0.4], [x - 0.1, cy + RF + 2.2, cz + 0.2]], 12)); }
    });
    ctx.mp = { heat: pool(T, g, new T.SphereGeometry(1, 10, 8), glowMat(T, COL.heat, 0.16), lo ? 60 : 100, 7),
      nor: pool(T, g, new T.SphereGeometry(1, 8, 6), pmat(T, COL.nor, { emissiveIntensity: 0.35 }), 40, 6), h: pool(T, g, new T.SphereGeometry(1, 8, 6), pmat(T, COL.h, { emissiveIntensity: 0.4 }), 60, 9) };
    ctx.mS = { heat: stream(ctx.mp.heat, hp, ctx.mp.heat.max, { size: 0.28, jit: 0.2, seed: 81, fade: 0.3 }) };
    // --- кафява мастна клетка: многокапкова, централно ядро, много митохондрии ---
    const CC = new T.Vector3(-1.9, -2.35, 2.7), RC = 1.0;
    const mem = new T.Mesh(lumpy(T, RC, CC.x, CC.y, CC.z, 9, 1, 0.95, 1, 0.03), physMat(T, 0x8a4a44, { roughness: 0.3, transparent: true, opacity: 0.3, depthWrite: false, clearcoat: real ? 0.6 : 0 }, real)); mem.renderOrder = 5; g.add(mem);
    const nuc = new T.Mesh(lumpy(T, 0.27, CC.x + 0.15, CC.y - 0.05, CC.z - 0.05, 10, 1, 0.9, 1, 0.05), physMat(T, 0x6b5560, { roughness: 0.5 }, real)); g.add(nuc);
    const Rl = RNG(91), nL = lo ? 14 : 22, fat = new T.InstancedMesh(new T.SphereGeometry(1, 16, 12), physMat(T, COL.fat, { roughness: 0.18, clearcoat: real ? 0.8 : 0, emissive: lin(T, 0x3a1206), emissiveIntensity: 0.2 }, real), nL);
    let kL = 0; for (let tries = 0; tries < 400 && kL < nL; tries++) { const r = 0.09 + Rl() * 0.14, d = Math.cbrt(Rl()) * (RC - r - 0.08), u = Rl() * 2 - 1, a = Rl() * 6.283, s = Math.sqrt(1 - u * u);
      _v[0].set(CC.x + d * s * Math.cos(a), CC.y + d * u, CC.z + d * s * Math.sin(a)); if (_v[0].distanceTo(nuc.position.set(CC.x + 0.15, CC.y - 0.05, CC.z - 0.05)) < 0.27 + r) continue;
      _v.s.set(r, r, r); _m[0].compose(_v[0], _q[5], _v.s); fat.setMatrixAt(kL++, _m[0]); }
    nuc.position.set(0, 0, 0); fat.count = kL; g.add(fat);
    const mg = new T.SphereGeometry(1, 10, 8); mg.scale(0.13, 0.055, 0.055);
    const mm = physMat(T, COL.mito, { roughness: 0.45, emissive: lin(T, COL.heat), emissiveIntensity: 0 }, real), nM = lo ? 45 : 75, mi = new T.InstancedMesh(mg, mm, nM);
    for (let k = 0; k < nM; k++) { const d = 0.35 + Rl() * 0.55, u = Rl() * 2 - 1, a = Rl() * 6.283, s = Math.sqrt(1 - u * u); _v[0].set(CC.x + d * s * Math.cos(a), CC.y + d * u, CC.z + d * s * Math.sin(a));
      _v.e.set(Rl() * 6, Rl() * 6, Rl() * 6); _q[0].setFromEuler(_v.e); _v.s.set(1, 1, 1); _m[0].compose(_v[0], _q[0], _v.s); mi.setMatrixAt(k, _m[0]); }
    g.add(mi); ctx.mitoM = mm;
    // симпатиково влакно → норадреналин към β₃ рецепторите на мембраната
    const nm = physMat(T, COL.nerve, { roughness: 0.5 }, real), NV = [[-4.9, -4.35, 3.3], [-3.75, -3.7, 3.1], [-2.85, -3.1, 2.85]].map(p => new T.Vector3(p[0], p[1], p[2]));
    const tn = dynTube(T, g, NV, nm, 30, 6, 2); tn.set(0.07); const term = new T.Mesh(new T.SphereGeometry(0.13, 12, 9), nm); term.position.copy(NV[2]); g.add(term);
    const norP = []; for (let k = 0; k < 6; k++) { const a = -0.5 + k * 0.2; _v[0].copy(NV[2]).sub(CC).normalize(); _v[0].applyAxisAngle(_v.up, a * 0.8); _v[0].y += (k % 3 - 1) * 0.25; _v[0].normalize().multiplyScalar(RC).add(CC); norP.push(mkPath(T, [NV[2].clone(), _v[0].clone()], 6)); }
    ctx.mS.nor = stream(ctx.mp.nor, norP, 40, { size: 0.06, jit: 0.08, seed: 92, fade: 0.2 });
    // лупа: митохондрий на кафява мазнина (плътни напречни кристи) с UCP1 в тях
    const LC = new T.Vector3(2.2, -2.15, 2.9), LX = 1.35;
    const om = new T.Mesh((() => { const s = new T.SphereGeometry(1, 32, 20); s.scale(LX, 0.62, 0.62); s.translate(LC.x, LC.y, LC.z); return s; })(), physMat(T, COL.mito, { roughness: 0.35, transparent: true, opacity: 0.3, depthWrite: false, clearcoat: real ? 0.6 : 0, side: T.DoubleSide }, real)); om.renderOrder = 5; g.add(om); const lensOld = [om];
    const crm = physMat(T, 0xa04a4a, { roughness: 0.45, transparent: true, opacity: 0.75, emissive: lin(T, COL.heat), emissiveIntensity: 0 }, real), um = physMat(T, COL.ucp, { roughness: 0.4, emissive: lin(T, COL.ucp), emissiveIntensity: 0.3 }, real);
    const ug = new T.CylinderGeometry(0.05, 0.05, 0.14, 12); ug.rotateZ(Math.PI / 2); const hP = []; ctx.crM = crm; ctx.ucpM = um;
    for (let k = 0; k < 7; k++) { const dx = -0.96 + k * 0.32, rr = 0.52 * Math.sqrt(Math.max(0.05, 1 - (dx / LX) * (dx / LX))); const d = new T.Mesh(new T.CylinderGeometry(rr, rr, 0.05, 28), crm); d.rotation.z = Math.PI / 2; d.position.set(LC.x + dx, LC.y, LC.z); g.add(d); lensOld.push(d);
      [[0.22, 0.12], [-0.2, -0.16]].forEach(([y, z]) => { const u = new T.Mesh(ug, um); u.position.set(LC.x + dx, LC.y + y * rr / 0.5, LC.z + z * rr / 0.5); g.add(u); lensOld.push(u); hP.push(mkPath(T, [[u.position.x - 0.16, u.position.y + 0.05, u.position.z], [u.position.x, u.position.y, u.position.z], [u.position.x + 0.16, u.position.y - 0.05, u.position.z]], 8)); }); }
    ctx.mS.h = stream(ctx.mp.h, hP, 60, { size: 0.045, seed: 93, fade: 0.2 });
    // реален митохондрий (ORG "mito", CC BY) с разрез към камерата; UCP1 — върху кристите (лъч + розов цвят на текстурата), H⁺ минава през тях
    if (window.ORG && ORG.load && ORG.meta && ORG.meta.mito) ORG.load("mito", { roughness: 0.55, clearcoat: real ? 0.4 : 0, tint: [0.8, 0.62, 0.66], dark: 0.35 }).then(o => {
      if (ctx.dead) { if (o.userData.dispose) o.userData.dispose(); return; } let ins = null; o.traverse(m => { if (m.isMesh && /insides/i.test((m.material && m.material.name) || m.name)) ins = m; });
      const h = new T.Group(); h.add(o); ORG.fit(o, 2 * LX * 1.05);
      const f = FOC[4], d = new T.Vector3(Math.sin(f[5]) * Math.sin(f[4]), Math.cos(f[5]) + 0.35, Math.sin(f[5]) * Math.cos(f[4])).normalize(), rt = new T.Vector3(d.z, 0, -d.x).normalize(), up = new T.Vector3().crossVectors(d, rt);
      h.quaternion.setFromRotationMatrix(new T.Matrix4().makeBasis(up, d, rt)); h.position.copy(LC); g.add(h); g.updateMatrixWorld(true);
      lensOld.forEach(m => { m.visible = false; });
      o.traverse(m => { if (m.isMesh) { m.material.emissive = lin(T, COL.heat); m.material.emissiveIntensity = 0; m.renderOrder = 4; if (m !== ins) m.material.color.multiplyScalar(0.72); } });
      if (ins) ctx.crM = ins.material;
      // точки за UCP1: лъчи по решетка срещу разреза; пази само розовите (криста), не синия матрикс
      const img = ins && ins.material.map && ins.material.map.image; let px = null;
      if (img) { try { const cv = document.createElement("canvas"); cv.width = cv.height = 64; const c2 = cv.getContext("2d"); c2.drawImage(img, 0, 0, 64, 64); px = c2.getImageData(0, 0, 64, 64).data; } catch (e) { px = null; } }
      const rc = new T.Raycaster(), pts = [], o0 = new T.Vector3(), dW = d.clone().negate(), nW = new T.Vector3();
      for (let a = -1; a <= 1.001 && ins; a += 0.1) for (let b = -0.5; b <= 0.501; b += 0.1) {
        o0.copy(LC).addScaledVector(rt, a * LX).addScaledVector(up, b * 1.1).addScaledVector(d, 3); g.localToWorld(o0); rc.set(o0, dW.clone().transformDirection(g.matrixWorld));
        const hit = rc.intersectObject(ins, false)[0]; if (!hit || !hit.uv) continue;
        if (px) { const ix = (Math.min(63, Math.max(0, Math.floor(hit.uv.x * 63))) + 64 * Math.min(63, Math.max(0, Math.floor(hit.uv.y * 63)))) * 4; if (!(px[ix] > px[ix + 2] + 25)) continue; }
        const lp = g.worldToLocal(hit.point.clone()); if (pts.some(q => q.p.distanceTo(lp) < 0.32)) continue;
        nW.copy(hit.face.normal).transformDirection(ins.matrixWorld); pts.push({ p: lp, n: nW.clone() }); if (pts.length >= 12) break;
      }
      if (pts.length >= 3) {
        const hP2 = []; pts.forEach(q => { const u = new T.Mesh(ug, um); u.position.copy(q.p); u.quaternion.setFromUnitVectors(new T.Vector3(1, 0, 0), q.n); u.scale.setScalar(1.7); g.add(u);
          hP2.push(mkPath(T, [q.p.clone().addScaledVector(q.n, 0.3), q.p.clone(), q.p.clone().addScaledVector(q.n, -0.25)], 8)); });
        ctx.mS.h = stream(ctx.mp.h, hP2, 60, { size: 0.045, seed: 93, fade: 0.2 });
      }
      orgUse(ctx, "musc", "mito");
    }).catch(() => { /* остава процедурният митохондрий */ });
    const lg = glowMat(T, COL.heat, 0), lgm = new T.Mesh((() => { const s = new T.SphereGeometry(1, 24, 16); s.scale(LX * 1.12, 0.78, 0.78); s.translate(LC.x, LC.y, LC.z); return s; })(), lg); lgm.renderOrder = 8; g.add(lgm); ctx.lensG = lg;
    const cg = glowMat(T, COL.heat, 0), cgm = new T.Mesh(new T.SphereGeometry(RC * 1.12, 24, 16), cg); cgm.position.copy(CC); cgm.renderOrder = 8; g.add(cgm); ctx.cellG = cg;
    // линии на лупата: от един митохондрий в клетката към увеличения
    const mp0 = new T.Vector3(CC.x + 0.6, CC.y + 0.35, CC.z + 0.4), lgeo = new T.BufferGeometry().setFromPoints([mp0, new T.Vector3(LC.x - LX, LC.y + 0.05, LC.z), mp0, new T.Vector3(LC.x - 0.3, LC.y - 0.6, LC.z)]);
    g.add(new T.LineSegments(lgeo, new T.LineBasicMaterial({ color: lin(T, 0xadb5bd), transparent: true, opacity: 0.55 })));
    const sc = scaleBar(T, 2, "40 µm", 0.3); if (sc) { sc.position.set(2.6, -3.9, 3.2); g.add(sc); }
    ctx.mA = { fib: new T.Vector3(0.5, 1.9 + RF + 0.1, -1.4), bat: new T.Vector3(CC.x - 0.3, CC.y + RC + 0.15, CC.z), ucp: new T.Vector3(LC.x + 0.4, LC.y + 0.75, LC.z) };
  }
  function updMusc(ctx, S, dt, t) {
    const tr = clamp(S.tremor, 0, 1), nst = clamp(S.nst / 12.75, 0, 1);
    // треперене: несинхронни съкращения ≈ 8–10 Hz (видимо по-бавно), амплитуда ∝ tremor
    for (let k = 0; k < ctx.fibG.length; k++) { const f = ctx.fibG[k], w = Math.sin(t * 2 * Math.PI * (7 + k * 0.7) + f.ph); f.g.position.y = f.y + 0.08 * tr * w; f.g.scale.x = 1 - 0.012 * tr * (0.5 + 0.5 * w); }
    ctx.fibM.emissiveIntensity = 0.12 * tr;
    runS(ctx.mS.heat, ctx.mp.heat.max * clamp(0.06 + S.shiv / 350, 0, 1), 0.12 + 0.2 * tr, dt, t);
    ctx.mitoM.emissiveIntensity = 0.5 * nst; ctx.crM.emissiveIntensity = 0.35 * nst; ctx.ucpM.emissiveIntensity = 0.3 + 0.7 * nst; ctx.lensG.opacity = 0.16 * nst; ctx.cellG.opacity = 0.12 * nst;
    runS(ctx.mS.nor, 40 * nst, 0.5, dt, t); runS(ctx.mS.h, 60 * clamp(0.05 + nst, 0, 1), 0.5 + 0.6 * nst, dt, t);
  }

  // =====================================================================================
  // НИВО 5: КАПИЛЯР В ПРЕОПТИЧНАТА ОБЛАСТ (1 единица = 1 µm; предната половина на стената е срязана)
  // =====================================================================================
  const NEU = { x: 1.0, y: 6.8, z: -1.6, a: 0.55, s: 4.6 };
  function buildFever(ctx, T, G) {
    const g = new T.Group(), root = new T.Group(); G.scene.add(root); root.add(g);
    ctx.LV.fever = { g: root, base: 1 }; ctx.capillary = g; const real = ctx.real, lo = ctx.low;
    const RI = 2.45, RO = 2.8, LEN = 12;
    const tEndo = canvasTex(T, 256, 256, (c, w, h) => { const R0 = RNG(101); c.fillStyle = "#b8606f"; c.fillRect(0, 0, w, h); c.strokeStyle = "rgba(90,30,48,0.55)"; c.lineWidth = 2;
      for (let k = 0; k < 7; k++) { const y0 = k * h / 6 + R0() * 10; c.beginPath(); c.moveTo(0, y0); for (let x = 0; x <= w; x += 16) c.lineTo(x, y0 + 8 * Math.sin(x * 0.03 + k * 2)); c.stroke(); }
      for (let k = 0; k < 160; k++) { c.fillStyle = `rgba(${200 + R0() * 30 | 0},${120 + R0() * 30 | 0},${135 + R0() * 25 | 0},0.25)`; c.beginPath(); c.arc(R0() * w, R0() * h, 2 + R0() * 4, 0, 6.283); c.fill(); } }, [3, 1]);
    tEndo.encoding = T.sRGBEncoding; const em = physMat(T, 0xffffff, { map: tEndo, roughness: 0.45, side: T.DoubleSide, clearcoat: real ? 0.5 : 0 }, real), eo = physMat(T, COL.art, { roughness: 0.5 }, real);
    const half = (r, m) => { const c = new T.CylinderGeometry(r, r, LEN, lo ? 36 : 64, 1, true, Math.PI / 2, Math.PI); c.rotateZ(Math.PI / 2); const me = new T.Mesh(c, m); g.add(me); return me; };
    half(RI, em); half(RO, eo);
    [-1, 1].forEach(s => { const rim = new T.Mesh(new T.PlaneGeometry(LEN, RO - RI), eo); rim.position.set(0, s * (RI + RO) / 2, 0); g.add(rim); });
    // ендотелни ядра + COX-2 около тях (в ендоплазмения ретикулум)
    const nm = physMat(T, 0x7d4a5a, { roughness: 0.5 }, real), cxm = physMat(T, COL.cox, { roughness: 0.45, emissive: lin(T, COL.cox), emissiveIntensity: 0.1 }, real); ctx.coxM = cxm;
    const NU = [[-3.4, 0.05], [0.6, 0.75], [3.9, -0.6]], coxW = []; ctx.aspW = [];
    NU.forEach(([x, a], ni) => { const pv = new T.Group(); pv.rotation.x = a; g.add(pv); const n0 = new T.Mesh(lumpy(T, 0.55, 0, 0, 0, 11 + ni, 1.9, 0.95, 0.45, 0.06), nm); n0.position.set(x, 0, -RI + 0.05); pv.add(n0);
      [[-1.25, 0.55], [1.2, -0.45], [-0.3, -0.85], [0.5, 0.85]].forEach(([dx, dy], k) => { const c = new T.Mesh(lumpy(T, 0.2, 0, 0, 0, 20 + k + ni * 4, 1.2, 0.9, 0.8, 0.12), cxm); c.position.set(x + dx, dy, -RI + 0.12); pv.add(c);
        pv.updateMatrix(); const w = c.position.clone().applyMatrix4(pv.matrix); coxW.push(w); for (let j = 0; j < 2; j++) ctx.aspW.push(new T.Vector3(x + dx + (j ? 0.16 : -0.14), dy + (j ? 0.1 : -0.06), -RI + 0.3).applyMatrix4(pv.matrix)); }); });

    // перивазален макрофаг (извън стената)
    const mac = new T.Mesh(merge(T, [lumpy(T, 1, -4.0, 3.4, -1.7, 31, 1.9, 0.85, 1.2, 0.12), lumpy(T, 0.35, -5.6, 3.0, -1.3, 32, 2, 0.6, 0.7, 0.1), lumpy(T, 0.3, -2.4, 3.9, -2.0, 33, 1.8, 0.6, 0.7, 0.1)]), physMat(T, COL.mac, { roughness: 0.5 }, real)); g.add(mac);
    // неврон (топлочувствителен) с дендрити към капиляра и аксон
    const neuM = physMat(T, COL.neur, { roughness: 0.5, emissive: lin(T, COL.heat), emissiveIntensity: 0 }, real); ctx.neuM = neuM;
    const SO = new T.Vector3(1.6, 6.4, -1.6), neuOld = [new T.Mesh(lumpy(T, 1.45, SO.x, SO.y, SO.z, 41, 1, 0.85, 1, 0.08), neuM)]; g.add(neuOld[0]);
    const DD = [[[1.6, 6.0, -1.5], [0.4, 4.8, -1.5], [-0.5, 3.55, -1.4]], [[1.9, 5.9, -1.5], [2.9, 4.9, -1.4], [3.4, 3.6, -1.2]], [[1.4, 7.4, -1.7], [0.8, 8.4, -1.9], [0.2, 9.2, -2.0]]];
    DD.forEach(d => { const t0 = dynTube(T, g, d.map(p => new T.Vector3(p[0], p[1], p[2])), neuM, 24, 8, 3); t0.set(0.2); neuOld.push(t0.m); });
    const AX = [[2.7, 6.9, -1.7], [4.2, 7.6, -1.8], [5.6, 8.3, -2.0], [6.8, 9.3, -2.2]].map(p => new T.Vector3(p[0], p[1], p[2]));
    const ta = dynTube(T, g, AX, neuM, 30, 8, 3); ta.set(0.13); neuOld.push(ta.m);
    const epm = physMat(T, COL.ep3, { roughness: 0.45, emissive: lin(T, COL.ep3), emissiveIntensity: 0.2 }, real), epW = [], epMs = [];
    [[-0.5, 3.55, -1.4], [3.4, 3.6, -1.2]].forEach((e, j) => { for (let k = 0; k < 3; k++) { const p = new T.Vector3(e[0] + (k - 1) * 0.28 * (j ? -1 : 1), e[1] + 0.25 * k - 0.1, e[2] + 0.2); const m = new T.Mesh(lumpy(T, 0.13, p.x, p.y, p.z, 50 + k + 3 * j, 1, 1.3, 1, 0.1), epm); g.add(m); epW.push(p); epMs.push(m); } });
    // пулове
    const ilg = merge(T, [sph(T, 0.5, -0.4, 0, 0, 10), sph(T, 0.5, 0.4, 0.05, 0, 10), sph(T, 0.45, 0, 0.6, 0.1, 10)]);
    const pgg = merge(T, [sph(T, 0.35, -0.5, 0, 0, 8), sph(T, 0.3, 0, 0.18, 0, 8), sph(T, 0.3, 0.45, -0.05, 0, 8), sph(T, 0.25, 0.85, 0.15, 0, 8)]);
    ctx.fp = { il1: pool(T, g, ilg, pmat(T, COL.il1, { emissiveIntensity: 0.3 }), 70, 6), pge: pool(T, g, pgg, pmat(T, COL.pge, { emissiveIntensity: 0.65 }), 30, 6),
      asp: pool(T, g, new T.SphereGeometry(1, 10, 8), physMat(T, COL.asp, { roughness: 0.4, emissive: lin(T, 0x1a1d20), emissiveIntensity: 0.2 }, real), ctx.aspW.length, 6),
      imp: pool(T, g, new T.SphereGeometry(1, 10, 8), pmat(T, COL.heat, { emissiveIntensity: 0.7 }), 20, 8) };
    // IL-1β: по кръвта в лумена и към рецепторите на ендотела; от макрофага към стената
    const ilP = [], Ri = RNG(111); for (let k = 0; k < 6; k++) { const y = (Ri() - 0.5) * 2.6, z = -Ri() * 1.6 + 0.3; ilP.push(mkPath(T, [[-6.6, y, z], [-2, y + 0.3 * Math.sin(k), z], [2, y - 0.2, z + 0.2], [6.6, y, z]], 20)); }
    coxW.forEach((w, k) => { if (k % 2) return; const y = (Ri() - 0.5) * 1.5; ilP.push(mkPath(T, [[-6.6, y, -0.3], [w.x - 1.5, w.y * 0.5, w.z * 0.5], [w.x, w.y * 0.88, w.z * 0.88]], 16)); });
    [[-4.0, 2.7, -1.6], [-3.0, 2.9, -1.9]].forEach(p => ilP.push(mkPath(T, [p, [p[0] + 0.3, 2.4, p[2] * 0.9], [p[0] + 0.5, 1.6, -1.9]], 8)));
    ctx.fS = { il1: stream(ctx.fp.il1, ilP, 70, { size: 0.29, jit: 0.15, seed: 112 }) };
    // PGE₂: из ендотела навън към EP3 на дендритите
    const mkPg = () => {
      const pgP = coxW.map((w, k) => {
        const e = epW[k % epW.length];
        return mkPath(T, [w, [w.x, RO + 0.35, 0.3],
          [(w.x + e.x) / 2, RO + 0.85, 0.1], e], 24);
      });
      return stream(ctx.fp.pge, pgP, 30, { size: 0.49, jit: 0.23, seed: 113, fade: 0 });
    };
    ctx.fS.pge = mkPg();
    ctx.fS.imp = stream(ctx.fp.imp, [mkPath(T, [SO.clone()].concat(AX), 40)], 20, { size: 0.16, seed: 114, fade: 0.05 });
    // реален неврон (ORG "neuron", CC BY; нормализиран: сома в 0, аксон по +X с дължина 1, userData.axon/tips)
    // EP3 отиват на двата най-ниски върха на дендритите над капиляра, импулсите вървят по аксона
    if (window.ORG && ORG.load && ORG.meta && ORG.meta.neuron) ORG.load("neuron", { roughness: 0.5 }).then(o => {
      if (ctx.dead) { if (o.userData.dispose) o.userData.dispose(); return; } let ex = null; o.traverse(m => { if (m.userData && m.userData.axon) ex = m.userData; if (m.isMesh) { m.material.dispose(); m.material = neuM; m.renderOrder = 3; } });
      if (!ex) return;
      const h = new T.Group(); h.add(o); h.position.set(NEU.x, NEU.y, NEU.z); h.rotation.z = NEU.a; h.scale.setScalar(NEU.s); g.add(h); h.updateMatrix();
      const W = q => new T.Vector3(q[0], q[1], q[2]).applyMatrix4(h.matrix);
      neuOld.forEach(m => { m.visible = false; });
      const tips = ex.tips.map(W).filter(q => q.y > RO + 0.2).sort((a, b) => a.y - b.y), pick = tips.length ? [tips[0]] : [];
      for (const q of tips) if (pick.length < 2 && Math.abs(q.x - pick[0].x) > 1.5) pick.push(q);
      if (pick.length === 2) { pick.sort((a, b) => a.x - b.x);
        pick.forEach((q, j) => { const c0 = epW[3 * j + 1].clone(), dl = q.clone().sub(c0); for (let k = 0; k < 3; k++) { epW[3 * j + k].add(dl); epMs[3 * j + k].position.add(dl); } });
        ctx.fS.pge = mkPg(); }
      const ax = ex.axon.filter(q => Math.abs(q[2]) < 0.1).map(W); if (ax.length > 3) ctx.fS.imp = stream(ctx.fp.imp, [mkPath(T, ax, 40)], 20, { size: 0.16, seed: 114, fade: 0.05 });
      orgUse(ctx, "fever", "neuron");
    }).catch(() => { /* остава процедурният неврон */ });
    const sc = scaleBar(T, 5, "5 µm", 0.9); if (sc) { sc.position.set(-6.2, -3.9, 0.5); g.add(sc); }
  }
  function updFever(ctx, S, dt, t) {
    const py = clamp(S.p.pyro / 3, 0, 1), an = clamp(S.p.anti, 0, 1), act = py * (1 - an);
    ctx.coxM.emissiveIntensity = 0.08 + 0.9 * act;
    runS(ctx.fS.il1, (ctx.low ? 32 : 54) * py, 0.07, dt, t);
    // Схематични частици, а не концентрация. Блокадата е незабавна,
    // докато Tset и Tc продължават да се изменят според модела.
    runS(ctx.fS.pge, 30 * act, 0.24, dt, t);
    const P = ctx.fp.asp, v = _v[2]; if (an > 0.02) for (let k = 0; k < ctx.aspW.length; k++) { v.copy(ctx.aspW[k]); v.x += 0.02 * Math.sin(t * 5 + k); put(P, v, 0.24 * an, null); }
    // топлочувствителният неврон: импулси ∝ err (PGE₂ го потиска → импулсите оредяват)
    const fr = clamp(0.55 + 0.6 * S.err, 0.06, 1.6); runS(ctx.fS.imp, 20 * clamp(fr, 0.1, 1), 0.25 * fr + 0.05, dt, t);
    ctx.neuM.emissiveIntensity = 0.05 + 0.12 * clamp(fr, 0, 1.2);
    updBody(ctx, S, dt, t);
  }

  function scaleBar(T, len, label, size) {
    try { if (window.S1K && S1K.scale) return S1K.scale(T, len, label, { size: size || 0.4, th: len * 0.012 }); } catch (e) { /* без линийка */ }
    return null;
  }

  // Измервателен слой над разреза. Скалите остават четими при завъртане.
  const signed = (x, d) => Math.abs(x) < 0.5 * Math.pow(10, -d) ? fx(0, d) : sgn(x, d);
  const ink = "#f1f3f5", muted = "#ced4da", ice = "#74c0fc", coral = "#ff8a65";
  function buildReadout(ctx) {
    const panel = ctx.panel = document.createElement("canvas");
    panel.style.cssText = "position:absolute;inset:0;width:100%;height:100%;pointer-events:none";
    panel.hidden = true;
    ctx.G.cv.parentElement.appendChild(panel);
    const c = ctx.pen = panel.getContext("2d");
    ctx.write = (text, x, y, size, color, width) => {
      c.font = "600 " + size + "px Commissioner, sans-serif";
      c.fillStyle = color; c.fillText(text, x, y, width);
    };
    ctx.sources = [TT(LB.base), TT(LB.shiv), "UCP1", TT(LB.work)];
    ctx.losses = [TT(LR.rad[1]), TT(LR.conv[1]), TT(LR.evap[1]), TT(LR.cond[1])];
    ctx.watts = new Float64Array(8);
  }

  function layoutReadout(ctx, w, h, fever) {
    const dpr = Math.min(window.devicePixelRatio || 1, ctx.low ? 1.5 : 2);
    ctx.panel.width = Math.round(w * dpr); ctx.panel.height = Math.round(h * dpr);
    ctx.pen.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.pen.textAlign = "center"; ctx.pen.textBaseline = "middle";
    // Размерът на равнината през фокуса при началния ракурс на make3D.
    const unit = 40 * Math.tan(ctx.G.cam.fov * Math.PI / 360) * Math.max(1, Math.pow(1.3 * h / w, 0.8)) / h;
    const span = ctx.span = Math.min(w - 12, h * (fever ? 1.37 : 1.06)), cut = ctx.cut.g;
    cut.rotation.set(0.21, -0.17, 0);
    if (fever) {
      const k = Math.min(span * 0.034, h * 0.031), cap = ctx.capillary;
      cap.scale.setScalar(k * unit);
      cap.position.set(-span * 0.253 * unit, -3.1 * k * unit, 0);
      cut.scale.setScalar(Math.min(span * 0.047, h * 0.061) * unit);
      cut.position.set(span * 0.234 * unit, -0.008 * h * unit, 0);
    } else {
      cut.scale.set(span * 0.091 * unit, h * 0.063 * unit, h * 0.063 * unit);
      cut.position.set(0, 0.032 * h * unit, 0);
    }
  }
  function updateReadout(ctx, S, i) {
    const w = ctx.G.cv.clientWidth, h = ctx.G.cv.clientHeight;
    if (!w || !h) return;
    if (ctx.panelStage !== i || ctx.pw !== w || ctx.ph !== h) {
      layoutReadout(ctx, w, h, i === 5);
      ctx.panelStage = i; ctx.pw = w; ctx.ph = h; ctx.lastDraw = -1;
    }
    if (ctx.lastDraw >= 0 && (ctx.t - ctx.lastDraw < 0.1 ||
      (ctx.lastTime === S.t && ctx.lastState === S.p && ctx.lastBal === S.bal && ctx.lastAnti === S.p.anti && ctx.lastPyro === S.p.pyro))) return;
    ctx.lastDraw = ctx.t; ctx.lastTime = S.t; ctx.lastState = S.p; ctx.lastBal = S.bal;
    ctx.lastAnti = S.p.anti; ctx.lastPyro = S.p.pyro;
    ctx.pen.clearRect(0, 0, w, h);
    if (i === 5) drawFever(ctx, S, w, h);
    else drawBalance(ctx, S, w, h);
  }

  function drawFever(ctx, S, w, h) {
    const c = ctx.pen, write = ctx.write, mid = w / 2, span = ctx.span, small = w < 520;
    const fever = S.Tset > 37.05;
    const phase = fever ? (S.Tc < S.Tset && S.err < -0.2 ? LB.chills :
      S.Tc > S.Tset && S.err > 0.1 ? LB.crisis : LB.plateau) :
      S.err < -0.2 ? LB.cold : S.err > 0.1 ? LB.hyper : LB.normal;
    const tone = S.err < -0.2 ? ice : S.err > 0.1 ? coral : ink;
    const left = mid - span * 0.25, right = mid + span * 0.25, col = span * 0.48;
    const font = small ? 12 : 15;
    write(TT(phase) + " · " + fx(S.t, 0) + " min", mid, 27, font + 3, tone, w - 184);
    write("Tc  " + fx(S.Tc, 2) + " °C", left, 0.137 * h, font + 1, LR.tc[0], col);
    write("Tset  " + fx(S.Tset, 2) + " °C", right, 0.137 * h, font + 1, ink, col);
    // Отделни маркери дори при съвпадение. err включва и поправката от кожата.
    const lo = Math.min(36, Math.floor(S.Tc)), hi = Math.max(40, Math.ceil(S.Tc));
    const start = mid - span * 0.43, scale = span * 0.86 / (hi - lo), y = h * 0.19;
    const tc = start + (S.Tc - lo) * scale, set = start + (S.Tset - lo) * scale;
    c.fillStyle = "#868e96"; c.fillRect(start, y - 1, span * 0.86, 2);
    for (let d = lo; d <= hi; d++) c.fillRect(start + (d - lo) * scale - 1, y - 4, 2, 8);
    c.fillStyle = tone; c.fillRect(tc, y - 3, set - tc, 6);
    c.fillStyle = LR.tc[0]; c.beginPath(); c.arc(tc, y + 2, 6, 0, 2 * Math.PI); c.fill();
    c.fillStyle = ink; c.beginPath(); c.moveTo(set, y); c.lineTo(set - 7, y - 11); c.lineTo(set + 7, y - 11); c.fill();
    write("Tc − Tset  " + signed(S.Tc - S.Tset, 2) + " °C", left, h * 0.24, font, muted, col);
    write(TT(LB.err) + "  " + signed(S.err, 2) + " °C", right, h * 0.24, font, tone, col);
    // Връзка между двата мащаба на разреза.
    const dx = small ? 7 : 26, cy = h * 0.51;
    c.strokeStyle = tone; c.lineWidth = 2; c.beginPath(); c.moveTo(mid - dx, cy);
    c.lineTo(mid + dx, cy); c.moveTo(mid + dx - 6, cy - 5);
    c.lineTo(mid + dx, cy); c.lineTo(mid + dx - 6, cy + 5); c.stroke();
    const count = ctx.fp.pge.m.count;
    write("IL-1  +" + fx(S.p.pyro, 1) + " °C", left, 0.78 * h, font, muted, col);
    write(S.p.anti ? TT(LB.blocked) : "COX-2 → PGE₂", left, 0.835 * h, font, S.p.anti ? coral : ink, col);
    write("PGE₂ × " + count + " → EP3", left, 0.89 * h, font, count ? LR.pge[0] : muted, col);
    write(TT(LB.blood) + "  " + fx(S.sbf, 2) + " L/min", right, 0.78 * h, font, ink, col);
    write(TT(LB.shiv) + "  " + fx(S.shiv, 0) + " W", right, 0.835 * h, font, S.shiv > 0 ? ice : muted, col);
    write(TT(LR.sweat[1]) + "  " + fx(S.sweat, 2) + " L/h · " + TT(LR.evap[1]) + " " + fx(S.ev, 0) + " W", right, 0.89 * h, font, S.sweat > 0 ? ice : muted, col);
  }

  // Стъблата имат общ линеен мащаб във W. Върхът пази посоката при малки потоци.
  const fluxColors = [LR.rad[0], LR.conv[0], LR.evap[0], LR.cond[0]];
  function drawFlux(ctx, x, width, h, k, scale, font) {
    const c = ctx.pen, write = ctx.write, value = ctx.watts[k], loss = k < 4;
    const y = h * (loss ? 0.332 : 0.697), len = Math.abs(value) * scale;
    const color = loss ? fluxColors[k] : coral;
    write(loss ? ctx.losses[k] : ctx.sources[k - 4], x, h * (loss ? 0.131 : 0.896), font, muted, width);
    write((value < 0 ? signed(value, 1) : fx(value, 1)) + " W", x, h * (loss ? 0.175 : 0.852), font + 1, ink, width);
    if (!value) return;
    const tip = y + (loss ? 0 : 10 + len) - (value < 0 ? 0 : 10 + len);
    const base = tip + (value < 0 ? -10 : 10);
    c.fillStyle = color; c.fillRect(x - 4, base, 8, value < 0 ? -len : len);
    c.beginPath(); c.moveTo(x, tip); c.lineTo(x - 9, base); c.lineTo(x + 9, base); c.fill();
  }
  function drawBalance(ctx, S, w, h) {
    const c = ctx.pen, write = ctx.write, span = ctx.span, mid = w / 2, a = ctx.watts;
    const font = w < 520 ? 12 : 14, n = S.p.act ? 4 : 3;
    a[0] = S.rad; a[1] = S.conv; a[2] = S.ev; a[3] = S.cond;
    a[4] = S.M - S.shiv - S.nst - S.p.act; a[5] = S.shiv; a[6] = S.nst; a[7] = S.p.act;
    let peak = 100;
    for (let k = 0; k < 8; k++) peak = Math.max(peak, Math.abs(a[k]));
    write(TT(LB.loss) + "  " + signed(S.loss, 1) + " W", mid, 27, font + 2, ink, w - 194);
    write(TT(LB.prod) + "  " + fx(S.M, 1) + " W", mid, 0.956 * h, font + 2, coral, span);
    const scale = (h * 0.122 - 10) / peak;
    for (let k = 0; k < 4 + n; k++) {
      const width = span / (k < 4 ? 4 : n);
      drawFlux(ctx, mid - span / 2 + ((k % 4) + 0.5) * width, width - 4, h, k, scale, font);
    }
    // bal е за цялото тяло. Еквивалентът в °C/h ползва Cc + Cs от spec, не dTc/dt.
    const rate = S.bal * 3600 / (194000 + 48600), zero = Math.abs(S.bal) < 0.05;
    const tone = zero ? ink : S.bal < 0 ? ice : coral;
    const title = zero ? LB.steady : S.bal < 0 ? LB.cool : LB.heat;
    const width = Math.min(span * 0.69, 236), y = h * 0.596;
    c.fillStyle = "rgba(22,23,28,0.91)";
    c.fillRect(mid - width / 2, y - 25, width, 50);
    write(TT(title) + "  " + signed(S.bal, 1) + " W", mid, y - 10, font + 2, tone, width - 10);
    write(TT(LB.mean) + "  " + signed(rate, 2) + " °C/h", mid, y + 10, font, ink, width - 10);
    c.fillStyle = "#868e96"; c.fillRect(mid - width / 2, y + 23, width, 3);
    c.fillStyle = tone; c.fillRect(mid, y + 22, zero ? 0 : width * 0.5 * clamp(S.bal / 300, -1, 1), 5);
    c.fillStyle = ink; c.fillRect(mid - 1, y + 20, 2, 9);
  }

  // ---------- камера по етапи [x, y, z, r, th, phi] ----------
  const OVERVIEW = [0, 0.36, 0.45, 14.1, 0.27, 1.27];
  const FOC = [OVERVIEW, [-0.55, 0.18, 1.65, 11.9, 0.12, 1.27], [0.86, 0.46, 1.85, 12.9, 0.24, 1.29], [1.0, -0.3, 0, 10, 0.0, 1.5],
    [0.1, -1.0, 1.1, 16, 0.55, 1.15], [0, 0, 0, 20, 0, Math.PI / 2], [0, 0, 0, 20, 0, Math.PI / 2]];
  const PH = [0.86, 1.1, 1.07, 1.18, 1.12, 1, 1];
  const narrow = () => typeof matchMedia === "function" && matchMedia("(max-width:700px)").matches;

  // ---------- изграждане ----------
  function build(G, T, ctx, H) {
    H.ctx = ctx; ctx.H = H; ctx.T = T; ctx.dead = false; ctx.real = isReal(); ctx.low = LOW(); tmp(T); ctx.LV = {}; ctx.si = -1; ctx.zt = 1; ctx.t = 0;
    if (ctx.real && typeof MK !== "undefined" && MK.env) { try { G.scene.environment = MK.env(T, G.ren); } catch (e) { /* без среда */ } }
    G.ren.toneMappingExposure = ctx.real ? 1.0 : 1.1;
    G.cv.parentElement.style.background = "radial-gradient(ellipse at 50% 45%, #333438, #17181b 80%)";
    ctx.maps = tissueMaps(T);
    buildBody(ctx, T, G); buildSkin(ctx, T, G); buildHypo(ctx, T, G); buildMusc(ctx, T, G); buildFever(ctx, T, G);
    buildReadout(ctx);
    ctx.labP = []; for (let k = 0; k < 6; k++) ctx.labP.push(["", new T.Vector3()]); ctx.labOut = [];
    Object.keys(ctx.LV).forEach(k => { ctx.LV[k].g.visible = false; });
    if (window.__THERMO_DBG) window.__thermoDbg = { ctx, T };
  }
  function setLevel(ctx, i) {
    const lv = LVL[i], prev = ctx.si >= 0 ? LVL[ctx.si] : null;
    Object.keys(ctx.LV).forEach(k => { ctx.LV[k].g.visible = k === lv; });
    if (prev && prev !== lv) { const deeper = DEPTH[lv] > DEPTH[prev] || (DEPTH[lv] === DEPTH[prev] && i > ctx.si); ctx.z0 = deeper ? 0.3 : 2.4; ctx.zt = 0; } else if (!prev) { ctx.zt = 1; }
    ctx.zF = ctx.zF || new ctx.T.Vector3(); const f = FOC[i]; ctx.zF.set(f[0], f[1], f[2]);
    const el = ctx.G.cv.closest(".stage-card"), lg = el && el.querySelector(".legend");
    if (lg) lg.innerHTML = legRows(i).map(([c, l, sh]) => `<span><i class="${sh || "dot"}" style="background:${c}"></i>${TT(l)}</span>`).join("");
    if (lv === "body" || lv === "fever" || lv === "balance") {
      ctx.LV[lv].g.add(ctx.cut.g);
      ctx.cut.paths.visible = i === 0;
      ctx.cut.g.scale.setScalar(1); ctx.cut.g.position.set(0, 0, 0); ctx.cut.g.rotation.set(0, 0, 0);
    }
    ctx.panel.hidden = i < 5;
    ctx.panelStage = -1;
    orgCredit(ctx, lv);
  }
  // кредити по CC BY: само моделите от текущото ниво
  function orgCredit(ctx, lv) {
    const ids = (ctx.org && ctx.org[lv]) || [], wrap = ctx.G && ctx.G.cv.parentElement; if (!wrap) return;
    if (ids.length && window.ORG && ORG.credit) { try { ORG.credit(wrap, ids); } catch (e) { /* без надпис */ } }
    const cr = wrap.querySelector(".credit3d.org"); if (cr) {
      cr.style.display = ids.length ? "" : "none";
      cr.style.setProperty("top", lv === "fever" ? "auto" : "", "important");
      cr.style.setProperty("bottom", lv === "fever" ? "6px" : "", "important");
    }
  }
  function orgUse(ctx, lv, id) { ctx.org = ctx.org || {}; const a = ctx.org[lv] = ctx.org[lv] || []; if (a.indexOf(id) < 0) a.push(id); if (ctx.si >= 0 && LVL[ctx.si] === lv) orgCredit(ctx, lv); }
  function label(ctx, txt, grp, local) { if (ctx.nl >= 5 || !local) return; const L0 = ctx.labP[ctx.nl++]; L0[0] = txt; L0[1].copy(local); grp.localToWorld(L0[1]); ctx.labOut.push(L0); }
  function update(ctx, i, u, dt) {
    if (!ctx.LV) return;
    const S = ctx.V = ctx.H.get(), t = (ctx.t += dt);
    if (i !== ctx.si) { setLevel(ctx, i); ctx.si = i; }
    const lv = ctx.LV[LVL[i]];
    if (ctx.zt < 1) { ctx.zt = Math.min(1, ctx.zt + dt / 1.25); const e = 1 - Math.pow(1 - ctx.zt, 3), kz = ctx.z0 + (1 - ctx.z0) * e; lv.g.scale.setScalar(lv.base * kz); lv.g.position.copy(ctx.zF).multiplyScalar(1 - kz); }
    else { lv.g.scale.setScalar(lv.base); lv.g.position.set(0, 0, 0); }
    const L0 = LVL[i];
    if (L0 === "body" || L0 === "balance") { updBody(ctx, S, dt, t); }
    else if (L0 === "skin") { updSkin(ctx, S, dt, t); endAll(ctx.sp); }
    else if (L0 === "hypo") { updHypo(ctx, S, dt, t); endAll(ctx.hp); }
    else if (L0 === "musc") { updMusc(ctx, S, dt, t); endAll(ctx.mp); }
    else { updFever(ctx, S, dt, t); endAll(ctx.fp); }
    ctx.labOut.length = 0; ctx.nl = 0;
    if (i >= 5) { updateReadout(ctx, S, i); return; }
    if (ctx.zt < 0.92) return; lv.g.updateMatrixWorld(true);
    if (L0 === "body") bodyLabels(ctx, S);
    else if (i === 1) { const g = lv.g, A = ctx.sA; label(ctx, TT(LB.art), g, A.art); label(ctx, TT(LB.ava), g, A.ava); label(ctx, TT(LB.vp), g, A.vp); label(ctx, TT(LB.epi), g, A.epi); }
    else if (i === 2) { const g = lv.g, A = ctx.sA; label(ctx, TT(LB.gl), g, A.gl); label(ctx, TT(LB.duct), g, A.duct); if (S.sweat > 0.03 && !S.p.water) label(ctx, "Na⁺", g, A.na); if (S.ev > 0) label(ctx, TT(LB.vap), g, A.vap); }
    else if (i === 3 && ctx.hA) { const g = lv.g, A = ctx.hA; label(ctx, TT(LB.poa), g, A.poa); label(ctx, TT(LB.neu), g, A.neu); _v[0].copy(ctx.gH.ring.position).applyMatrix4(ctx.gH.g.matrix); _v[0].x -= 0.1; _v[0].y += 0.25; label(ctx, TT(LB.set), g, _v[0]); }
    else if (i === 4) { const g = lv.g, A = ctx.mA; label(ctx, TT(LB.fib), g, A.fib); label(ctx, TT(LB.bat), g, A.bat); label(ctx, "UCP1", g, A.ucp); }
  }
  function stats(ctx, i) {
    const V = ctx.V; if (!V) return []; const W = " W";
    if (i === 6) return [["Tc", fx(V.Tc, 2) + " °C"], ["Tset", fx(V.Tset, 2) + " °C"], [TT(LB.prod), fx(V.M, 1) + W], [TT(LB.loss), fx(V.loss, 1) + W], [TT(L("Баланс", "Balance")), signed(V.bal, 1) + W]];
    if (i === 0) return [[TT(LR.rad[1]), sgn(V.rad, 1) + W], [TT(LR.conv[1]), sgn(V.conv, 1) + W], [TT(L("Изпарение", "Evaporation")), fx(V.ev, 0) + W], [TT(L("Продукция", "Production")), fx(V.M, 0) + W], [TT(L("Загуби", "Losses")), fx(V.loss, 0) + W], [TT(L("Баланс", "Balance")), sgn(V.bal, 0) + W]];
    if (i === 1) return [[TT(L("Кожен кръвоток", "Skin blood flow")), fx(V.sbf, 2) + " L/min"], [TT(L("Ядро → кожа", "Core → skin")), fx(V.qcs, 0) + W], ["Ts", fx(V.Ts, 1) + " °C"]];
    if (i === 2) return [[TT(L("Пот", "Sweat")), fx(V.sweat, 2) + " L/h"], [TT(L("Изпарение", "Evaporation")), fx(V.ev, 0) + W], [TT(L("Макс. изпарение", "Max evaporation")), fx(V.emax, 0) + W], [TT(L("Капе", "Drips")), fx(V.drip, 2) + " L/h"]];
    if (i === 3) return [["Tc", fx(V.Tc, 2) + " °C"], [TT(L("Зададена точка", "Set point")), fx(V.Tset, 2) + " °C"], [TT(L("Грешка", "Error")), signed(V.err, 2) + " °C"]];
    if (i === 4) return [[TT(L("Треперене", "Shivering")), fx(V.shiv, 0) + W], [TT(L("Кафява мазнина", "Brown fat")), fx(V.nst, 1) + W], [TT(L("Продукция", "Production")), fx(V.M, 0) + W]];
    return [[TT(L("Пироген", "Pyrogen")), "+" + fx(V.p.pyro, 1) + " °C"], [TT(L("Зададена точка", "Set point")), fx(V.Tset, 1) + " °C"], ["Tc", fx(V.Tc, 1) + " °C"], [TT(L("Антипиретик", "Antipyretic")), V.p.anti > 0.5 ? TT(L("да", "yes")) : TT(L("не", "no"))]];
  }
  function mkCfg(H, id, h) {
    const nw = narrow();
    return {
      id, title: TX.title, intro: TX.intro, h: h || 460, dur: 7,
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
    if (ctx.panel) ctx.panel.remove();
    try {
      const G = ctx.G; if (!G) return; const seen = new Set();
      G.scene.traverse(o => { if (o.isInstancedMesh && o.dispose) o.dispose(); if (o.geometry && !seen.has(o.geometry)) { seen.add(o.geometry); o.geometry.dispose(); } if (o.material) (Array.isArray(o.material) ? o.material : [o.material]).forEach(m => { if (seen.has(m)) return; seen.add(m); ["map", "bumpMap", "normalMap", "roughnessMap", "aoMap"].forEach(k => { if (m[k] && !seen.has(m[k])) { seen.add(m[k]); m[k].dispose(); } }); m.dispose(); }); });
      if (G.scene.environment) { G.scene.environment.dispose(); G.scene.environment = null; if (G.ren) G.ren._env = null; }
      if (window.__thermoDbg && window.__thermoDbg.ctx === ctx) delete window.__thermoDbg;
    } catch (e) { /* вече изчистено */ }
  }

  // ---------- регистрация ----------
  Object.assign(window.__EN = window.__EN || {}, EN);
  (window.SEC3D = window.SEC3D || {})[ID] = {
    mount(wrap, getState) {
      const H = { get: typeof getState === "function" ? getState : null, dead: false, ctx: null };
      if (!H.get || !wrap || !wrap.parentNode || typeof stageViewer !== "function") return () => {};
      const par = wrap.parentNode, next = wrap.nextSibling, id = wrap.id || "w3" + ID, hpx = parseInt(wrap.style.height, 10) || 460;
      wrap.remove();
      const cleanups = window.__cleanups = window.__cleanups || [], start = cleanups.length;
      let sv = null; try { sv = stageViewer(par, mkCfg(H, id, hpx), next); } catch (e) { console.error(e); }
      const stops = cleanups.slice(start); // Наблюдателят за размер и цикълът на stageViewer.
      return () => {
        if (H.dead) return;
        H.dead = true;
        dispose(H.ctx);
        for (const stop of stops) stop();
        if (sv && sv.card) sv.card.remove();
      };
    }
  };
})();
