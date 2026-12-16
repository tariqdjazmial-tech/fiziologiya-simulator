/* ===== calcium: 3D — калциева и фосфатна хомеостаза (PTH, калцитриол, калцитонин). САМО рендерира getState(); не смята физиология. =====
   Плазма → паращитовидни жлези → главна клетка → кост → бъбрек → черво → нерв.
   Гранулите показват целта pthT, а хормонът в кръвта — текущата концентрация PTH.
   SEC3D.calcium.mount(wrap, getState) → stop. */
(function () {
  "use strict";
  const ID = "calcium";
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
  const narrow = () => typeof matchMedia === "function" && matchMedia("(max-width:700px)").matches;

  // ---------- цветове (без зелено, жълто, златисто, кремаво; костта — сиво-бежово-розова) ----------
  const COL = {
    ca: 0x74c0fc, pth: 0x9c36b5, d3: 0x4c6ef5, pho: 0xf06595, bone: 0xa99b98, bound: 0x8055b5, na: 0xf76707, trace: 0xbac8ff, ct: 0xe8590c, cap: 0xe03131,
    casr: 0x1c7ed6, gq: 0xe64980, mem: 0xff8a65, hp: 0xe03131, calb: 0x1c7ed6, rbc: 0x7a1414, oc: 0x8f5a6c, ob: 0x4a5f96, wall: 0xa06c7c,
    ent: 0x9a5f6a, nuc: 0x5a3d5c, ptT: 0x8a4a62, thy: 0x8c2f3f, art: 0xa3222c, vein: 0x5a1c3a, eso: 0x94505a
  };
  const hx = c => "#" + c.toString(16).padStart(6, "0");

  // ---------- текстове ----------
  const TX = {
    title: L("Калций и фосфат: PTH, калцитриол, калцитонин", "Calcium and phosphate: PTH, calcitriol, calcitonin"),
    intro: L("Проследете свободния Ca²⁺ от плазмата до CaSR и нервната мембрана. Белтъците и йоните са уголемени. Шия по „Thyroid in the neck“ (sophiewolfson, CC BY). Структури от PDB за CaSR, Gq (по Gs), NCX1 и SERCA (вместо PMCA).",
      "Follow free Ca²⁺ from plasma to CaSR and the nerve membrane. Proteins and ions are enlarged. Neck adapted from “Thyroid in the neck” (sophiewolfson, CC BY). PDB structures for CaSR, Gq (based on Gs), NCX1 and SERCA (standing in for PMCA)."),
    introS: L("Проследете свободния Ca²⁺ от плазмата до CaSR и нервната мембрана. Белтъците и йоните са схематични и уголемени. Шия по „Thyroid in the neck“ (sophiewolfson, CC BY).",
      "Follow free Ca²⁺ from plasma to CaSR and the nerve membrane. Proteins and ions are schematic and enlarged. Neck adapted from “Thyroid in the neck” (sophiewolfson, CC BY).")
  };
  const SD = [
    ["Свободен и свързан калций в плазмата", "Free and bound calcium in plasma", "Плазма", "Plasma", "1", "Лентата показва <b>общия калций</b>. Вляво е свободният Ca²⁺, вдясно е калцият върху албумина и в комплекси. Всяка частица означава 0,05 mmol/L. Повишете pH или добавете цитрат. Свободният Ca²⁺ спада, преди да се промени общият калций.", "The bar shows <b>total calcium</b>. Free Ca²⁺ is on the left. Calcium bound to albumin or in complexes is on the right. Each particle represents 0.05 mmol/L. Raise pH or add citrate. Free Ca²⁺ falls before total calcium changes."],
    ["Паращитовидните жлези отделят PTH", "The parathyroid glands secrete PTH", "PTH", "PTH", "2", "Четири жлези (≈5 mm) лежат зад <b>щитовидната</b>. Главните клетки отделят <b>PTH</b> (≈3,5 pmol/L), който живее в кръвта минути. При спад на Ca²⁺ секрецията расте за секунди. C-клетките на щитовидната отделят <b>калцитонин</b> при висок Ca²⁺.", "Four glands (≈5 mm) lie behind the <b>thyroid</b>. Chief cells secrete <b>PTH</b> (≈3.5 pmol/L), which lasts minutes in blood. When Ca²⁺ falls, secretion rises within seconds. Thyroid C cells release <b>calcitonin</b> when Ca²⁺ is high."],
    ["Как CaSR потиска секрецията на PTH", "How CaSR inhibits PTH secretion", "CaSR", "CaSR", "3", "Пребройте колко от петте рецептора <b>CaSR</b> свързват Ca²⁺. Чрез Gq те потискат сливането на гранули с мембраната. При здрав човек повишете pH до 7,60. Когато Ca²⁺ спадне от 1,20 на 1,10 mmol/L, сливанията зачестяват около пет пъти.", "Count how many of the five <b>CaSR</b> receptors bind Ca²⁺. They inhibit granule fusion via Gq. In the healthy preset raise pH to 7.60. As Ca²⁺ falls from 1.20 to 1.10 mmol/L, granules fuse with the membrane about five times as often."],
    ["Кост: остеобласт → RANKL → остеокласт", "Bone: osteoblast → RANKL → osteoclast", "Кост", "Bone", "4", "PTH се свързва с <b>остеобласта</b> (PTH1R), а той показва <b>RANKL</b> и активира <b>остеокласта</b>. Остеокластът подкиселява лакуната (H⁺) и разтваря хидроксиапатита: Ca²⁺ и фосфат излизат в кръвта. Остеобластите отлагат нов минерал.", "PTH binds the <b>osteoblast</b> (PTH1R), which displays <b>RANKL</b> and activates the <b>osteoclast</b>. The osteoclast acidifies the lacuna (H⁺) and dissolves hydroxyapatite: Ca²⁺ and phosphate enter the blood. Osteoblasts lay down new mineral."],
    ["Бъбрек: Ca²⁺ задържа, фосфат изхвърля", "Kidney: keeps Ca²⁺, dumps phosphate", "Бъбрек", "Kidney", "5", "В <b>дисталния тубул</b> PTH отваря TRPV5: Ca²⁺ влиза, <b>калбиндин</b> го пренася, NCX1 и PMCA го връщат в кръвта. В <b>проксималния тубул</b> PTH и FGF23 махат NaPi-IIa — фосфатът отива в урината — и PTH пуска <b>1α-хидроксилазата</b>.", "In the <b>distal tubule</b> PTH opens TRPV5: Ca²⁺ enters, <b>calbindin</b> carries it, NCX1 and PMCA return it to blood. In the <b>proximal tubule</b> PTH and FGF23 remove NaPi-IIa — phosphate goes to urine — and PTH turns on <b>1α-hydroxylase</b>."],
    ["Черво: калцитриолът отваря пътя", "Gut: calcitriol opens the way", "Черво", "Gut", "6", "<b>Калцитриолът</b> (≈100 pmol/L) влиза в ентероцита на дуоденума и чрез VDR в ядрото увеличава TRPV6, калбиндина и PMCA1b. Активният поток расте. При дефицит на витамин D се всмукват ≈23 % вместо 35 %; остава пасивният път между клетките.", "<b>Calcitriol</b> (≈100 pmol/L) enters the duodenal enterocyte and, via nuclear VDR, increases TRPV6, calbindin and PMCA1b. The active flux rises. In vitamin D deficiency ≈23 % instead of 35 % is absorbed; the passive path between cells remains."],
    ["Нисък Ca²⁺ и нервна възбудимост", "Low Ca²⁺ and nerve excitability", "Тетания", "Tetany", "7", "Ca²⁺ екранира заряди по външната повърхност на мембраната. При нисък Ca²⁺ прагът се доближава до потенциала на покой. Na⁺ каналите се отварят по-лесно и спонтанни импулси могат да предизвикат <b>тетания</b>. Записът е схематичен.", "Ca²⁺ screens charges on the outer membrane surface. At low Ca²⁺ the threshold approaches the resting potential. Na⁺ channels open more easily and spontaneous impulses can cause <b>tetany</b>. The trace is schematic."]
  ];
  const STG = SD.map(a => { L(a[0], a[1]); L(a[2], a[3]); L(a[5], a[6]); EN["#. " + a[0]] = "#. " + a[1]; EN[a[4] + ". " + a[0]] = a[4] + ". " + a[1]; EN[a[4] + ". " + a[2]] = a[4] + ". " + a[3]; EN["<span>" + a[4] + "</span>" + a[2]] = "<span>" + a[4] + "</span>" + a[3]; return { t: a[0], short: a[2], badge: a[4], d: a[5] }; });
  const LVL = ["plasma", "ptg", "casr", "bone", "kid", "gut", "nerve"];
  const DEPTH = { plasma: 0, nerve: 2, ptg: 1, casr: 2, bone: 1, kid: 1, gut: 1 };

  // ---------- легенда по етап (3–7 реда; само цветовете в кадъра) ----------
  const LR = {
    ca: [hx(COL.ca), "Ca²⁺"], pth: [hx(COL.pth), "PTH"], d3: [hx(COL.d3), L("калцитриол", "calcitriol")], pho: [hx(COL.pho), L("фосфат", "phosphate")],
    bound: [hx(COL.bound), L("албумин и комплекси", "albumin and complexes"), "box"],
    na: [hx(COL.na), L("Na⁺ и канал", "Na⁺ and channel")], trace: [hx(COL.trace), L("мембранен потенциал", "membrane potential"), "box"],
    threshold: [hx(COL.pho), L("праг", "threshold"), "box"],
    thy: [hx(COL.thy), L("щитовидна жлеза", "thyroid gland"), "box"], ptg: [hx(COL.pth), L("паращитовидни / PTH", "parathyroids / PTH"), "box"],
    ct: [hx(COL.ct), L("калцитонин (C-клетки)", "calcitonin (C cells)")], ves: [hx(COL.cap), L("кръвоносни съдове", "blood vessels"), "box"], air: [hx(COL.eso), L("трахея, хранопровод", "trachea, esophagus"), "box"], cap: [hx(COL.cap), L("капиляр", "capillary"), "box"],
    casr: [hx(COL.casr), "CaSR", "box"], gq: [hx(COL.gq), "Gq", "box"], gran: [hx(COL.pth), L("гранули с PTH", "PTH granules")], mem: [hx(COL.mem), L("мембрана (липиди)", "membrane (lipids)"), "box"],
    bone2: [hx(COL.bone), L("кост (хидроксиапатит)", "bone (hydroxyapatite)"), "box"], ob: [hx(COL.casr), L("остеобласт / RANKL", "osteoblast / RANKL"), "box"],
    oc: [hx(COL.oc), L("остеокласт", "osteoclast"), "box"], hp: [hx(COL.hp), "H⁺"],
    caK: [hx(COL.ca), "Ca²⁺ / TRPV5, NCX1, PMCA"], phoK: [hx(COL.pho), L("фосфат / NaPi-IIa", "phosphate / NaPi-IIa")], d3K: [hx(COL.d3), L("калцитриол / 1α-хидроксилаза", "calcitriol / 1α-hydroxylase")],
    calb: [hx(COL.calb), L("калбиндин", "calbindin"), "box"], wall: [hx(COL.wall), L("тубулна стена", "tubule wall"), "box"],
    caG: [hx(COL.ca), "Ca²⁺ / TRPV6, PMCA1b"], d3G: [hx(COL.d3), L("калцитриол / VDR", "calcitriol / VDR")], ent: [hx(COL.ent), L("ентероцит", "enterocyte"), "box"]
  };
  Object.keys(LR).forEach(k => { const [c, l, sh] = LR[k], i = `<i class="${sh || "dot"}" style="background:${c}"></i>`; if (EN[l]) EN[i + l] = i + EN[l]; });
  const LEGS = [["ca", "bound", "pho", "ves"], ["thy", "ptg", "ct", "ca", "ves", "air"], ["casr", "ca", "gq", "gran", "mem", "cap"],
    ["bone2", "ob", "oc", "pth", "hp", "ca", "pho"], ["caK", "phoK", "pth", "d3K", "calb", "wall", "cap"], ["caG", "calb", "d3G", "pho", "ent", "cap"], ["ca", "na", "mem", "threshold", "trace"]];
  const legRows = i => LEGS[i].map(k => LR[k]);
  const LB = {
    total: L("Общ Ca", "Total Ca"), bound: L("Свързан Ca", "Bound Ca"), phosphate: L("Фосфат", "Phosphate"),
    rest: L("покой", "rest"), threshold: L("праг", "threshold"),
    fusion: L("Сливания", "Fusions"), exc: L("Възбудимост", "Excitability"),
    thy: L("щитовидна", "thyroid"), ptg1: L("паращитовидна", "parathyroid"), ves: L("кръвоносен съд", "blood vessel"), ct: L("калцитонин", "calcitonin"),
    d3: L("Калцитриол", "Calcitriol"), balance: L("Баланс", "Balance"), ob: L("остеобласт", "osteoblast"), oc: L("остеокласт", "osteoclast"), lac: L("лакуна H⁺", "H⁺ lacuna"), hap: L("хидроксиапатит", "hydroxyapatite"),
    calb: L("калбиндин", "calbindin"), hyd: L("1α-хидроксилаза", "1α-hydroxylase"), ent: L("ентероцит", "enterocyte")
  };

  // ---------- макет (докато моделът липсва): имена от spec, норма ↔ хипокалциемия (бавно) ----------
  const P0 = { pt: 100, vd: 100, intake: 1000, kid: 100, pH: 7.4 };
  const N0 = { tCa: 2.4, P: 1.02, PTH: 3.5, D: 100, CT: 5, FGF: 1, OC: 1, PTHa: 1, Bc: 0, inf: 0, cit: 0, Ca: 1.2, fion: 0.5, occ: 0.925, eP: 1, pthT: 3.5, c25: 75, hyd: 1, trpv6: 1,
    absCa: 8.75, fabs: 35, res: 12.5, dep: 12.5, bal: 0, reab: 1, FECa: 0.97, uCa: 2.5, absP: 25.2, TmP: 0.11, uP: 25.2, CaP: 1.22, gfr: 125, net: 0, exc: 1 };
  function MOCK() {
    const t = (typeof performance !== "undefined" ? performance.now() : Date.now()) / 1000, w = 0.5 - 0.5 * Math.cos(t * 0.15);
    return Object.assign({}, N0, { t, Ca: 1.2 - 0.3 * w, tCa: 2.4 - 0.6 * w, PTH: 3.5 + 20 * w, pthT: 3.5 + 20 * w, occ: 0.925 - 0.9 * w, exc: 1 + 1.6 * w, res: 12.5 + 5 * w,
      reab: 1 + 0.4 * w, hyd: 1 + 0.5 * w, D: 100 + 40 * w, uCa: 2.5 - 1.4 * w, uP: 25 + 3 * w, TmP: 0.11 - 0.03 * w, OC: 1 + 0.5 * w, p: P0 });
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
      if (!g.attributes.color) paintGeo(T, g, hex); else recolor(T, g, hex); normMol(T, g, size * (o.pk || 1), !!o.mem); if (o.dy2) g.translate(0, o.dy2 * size, 0); const old = m.geometry; m.geometry = g; old.dispose(); }).catch(e => { if (!ctx.dead) console.warn("calcium-3d:", urls, e && e.message); });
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
    for (let ci = 0; ci < ves.length; ci++) { const c = ves[ci]; for (let r = 0; r < c.nR; r++) { const u = (r / c.nR + acc + ci * 0.137) % 1; pathAt(c.pa, Math.min(1, u + 0.01), a); pathAt(c.pa, u, v); b.subVectors(a, v).normalize(); q.setFromUnitVectors(_v[4].set(0, 1, 0), b);
      v.x += 0.18 * c.r * Math.sin(r * 2.3); v.z += 0.18 * c.r * Math.cos(r * 1.7); put(P, v, sz * Math.min(1, u / 0.04, (1 - u) / 0.04), q); } }
  }
  // CC BY кредит: само моделите от текущото ниво
  function orgCredit(ctx, lv) {
    const ids = (ctx.org && ctx.org[lv]) || [], wrap = ctx.G && ctx.G.cv.parentElement; if (!wrap) return;
    if (ids.length && window.ORG && ORG.credit) { try { ORG.credit(wrap, ids); } catch (e) { /* без надпис */ } }
    const cr = wrap.querySelector(".credit3d.org"); if (cr) cr.style.display = ids.length ? "" : "none";
  }
  function orgUse(ctx, lv, id) { ctx.org = ctx.org || {}; const a = ctx.org[lv] = ctx.org[lv] || []; if (a.indexOf(id) < 0) a.push(id); if (ctx.si >= 0 && LVL[ctx.si] === lv) orgCredit(ctx, lv); }
  // ---------- шия (1 ед. = 1 cm; задната страна е −z, лявото на пациента +x): процедурна анатомия ----------
  const ZT = -1.2;                                           // ос на трахеята по z
  const CART = 0x755a62, LIG = 0x62343f, TMUS = 0x74363f;    // хиалинен хрущял (приглушено розово-сив), пръстеновидни връзки, m. trachealis
  const smax = (a, b, k) => 0.5 * (a + b + Math.sqrt((a - b) * (a - b) + k * k));
  const spw = (v, e) => (v < 0 ? -1 : 1) * Math.pow(Math.abs(v), e);
  // параметрична повърхност (u, v ∈ [0,1], затворени или отворени) → индексирана геометрия с гладки нормали, навън по знака на обема
  function gridGeo(T, nu, nv, wu, wv, fn, uv) {
    const cu = wu ? nu : nu + 1, cv = wv ? nv : nv + 1, n = cu * cv, P = new Float32Array(n * 3), C = new Float32Array(n * 3), U = uv ? new Float32Array(n * 2) : null, o = [0, 0, 0, 1, 1, 1], ix = [];
    for (let j = 0; j < cv; j++) for (let i = 0; i < cu; i++) { const k = j * cu + i; o[3] = o[4] = o[5] = 1; fn(i / nu, j / nv, o);
      for (let e = 0; e < 3; e++) { P[3 * k + e] = o[e]; C[3 * k + e] = o[3 + e]; } if (U) { U[2 * k] = i / nu; U[2 * k + 1] = j / nv; } }
    for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) { const i1 = wu ? (i + 1) % nu : i + 1, j1 = wv ? (j + 1) % nv : j + 1, a = j * cu + i, b = j * cu + i1, c = j1 * cu + i, d = j1 * cu + i1; ix.push(a, c, b, b, c, d); }
    let mx = 0, my = 0, mz = 0, vol = 0; for (let k = 0; k < n; k++) { mx += P[3 * k]; my += P[3 * k + 1]; mz += P[3 * k + 2]; } mx /= n; my /= n; mz /= n;
    for (let t = 0; t < ix.length; t += 3) { const a = 3 * ix[t], b = 3 * ix[t + 1], c = 3 * ix[t + 2], ax = P[a] - mx, ay = P[a + 1] - my, az = P[a + 2] - mz, bx = P[b] - mx, by = P[b + 1] - my, bz = P[b + 2] - mz, qx = P[c] - mx, qy = P[c + 1] - my, qz = P[c + 2] - mz;
      vol += ax * (by * qz - bz * qy) + ay * (bz * qx - bx * qz) + az * (bx * qy - by * qx); }
    if (vol < 0) for (let t = 0; t < ix.length; t += 3) { const s = ix[t + 1]; ix[t + 1] = ix[t + 2]; ix[t + 2] = s; }
    const g = new T.BufferGeometry(); g.setAttribute("position", new T.BufferAttribute(P, 3)); g.setAttribute("color", new T.BufferAttribute(C, 3)); if (U) g.setAttribute("uv", new T.BufferAttribute(U, 2));
    g.setIndex(ix); g.computeVertexNormals(); return g;
  }
  const tint = (o, c, f) => { o[3] = c.r * f; o[4] = c.g * f; o[5] = c.b * f; };
  // щитовидна: два обемни дяла ≈5×2×2 cm (по-дебели в долната третина, заострен горен полюс), вдлъбнати медиално по трахеята; истмус пред 2–4 пръстен
  function glandGeo(T) {
    const lo = LOW(), parts = [];
    [-1, 1].forEach(s => {
      const g = new T.SphereGeometry(1, lo ? 40 : 64, lo ? 30 : 48), p = g.attributes.position;
      for (let i = 0; i < p.count; i++) {
        const x = p.getX(i), y = p.getY(i), z = p.getZ(i), n = 1 + 0.035 * Math.sin(x * 5.1 + y * 3.3 + s) * Math.cos(z * 4.7 - y * 2.9) + 0.02 * Math.sin(y * 9.3 + x * 6.1) + 0.012 * Math.sin(x * 11.3 + y * 8.7 + s * 2) * Math.cos(z * 10.1 - y * 9.4);
        const k = (1 - 0.26 * y) * (1 - 0.34 * Math.max(0, y) * Math.max(0, y)), Y = y * 2.45 - 0.05, cx = s * (1.78 + 0.08 * Y), cz = ZT + 0.12 - 0.1 * Y;
        let X = cx + x * k * n, Z = cz + z * (z > 0 ? 0.86 : 1.02) * k * n;
        const Rm = 1.13 + 0.17 * sstep(0.9, 1.8, Y), dz = Z - ZT; if (Math.abs(dz) < Rm) X = s * smax(s * X, Math.sqrt(Rm * Rm - dz * dz), 0.14);
        p.setXYZ(i, X, Y, Z);
      }
      g.computeVertexNormals(); parts.push(g);
    });
    const ist = new T.SphereGeometry(1, lo ? 30 : 48, lo ? 12 : 18), q = ist.attributes.position;
    for (let i = 0; i < q.count; i++) { const qx = q.getX(i), x = qx * 1.85, y = q.getY(i) * 0.66 * (1 + 0.3 * Math.pow(Math.abs(qx), 3)), z = q.getZ(i) * 0.24, a = x / 1.36, r = 1.37 + z; q.setXYZ(i, r * Math.sin(a), y - 0.05, ZT + r * Math.cos(a)); }
    ist.computeVertexNormals(); parts.push(ist);
    return merge(T, parts);
  }
  // трахея: D-образно сечение, C-пръстени отпред и встрани (≈0,55 cm стъпка), задната мембранозна стена (m. trachealis) без хрущял
  function tracheaGeo(T) {
    const lo = LOW(), top = 1.5, bot = -9, cA = lin(T, CART), cL = lin(T, LIG), cM = lin(T, TMUS), c = new T.Color();
    return gridGeo(T, lo ? 40 : 64, lo ? 140 : 210, true, false, (u, v, o) => {
      const a = u * 6.2832, an = a > Math.PI ? a - 6.2832 : a, sa = Math.sin(a), ca = Math.cos(a), y = top + (bot - top) * v;
      const cm = 1 - sstep(1.95, 2.35, Math.abs(an)), yy = top - 0.15 - y + 0.035 * Math.sin(a + y * 0.9), fr = yy / 0.55 - Math.floor(yy / 0.55);
      const h = sstep(0, 0.13, fr) * (1 - sstep(0.64, 0.78, fr)) * cm, dr = 0.065 * h - 0.012 * cm;
      let x = 1.0 * sa, z = 0.88 * ca; z = smax(z, -0.66, 0.16) - 0.06 * (1 - sa * sa) * sstep(-0.4, -0.75, 0.88 * ca);
      x += dr * sa; z += dr * ca; const e = sstep(bot + 0.5, bot, y), kk = Math.sqrt(Math.max(0, 1 - e * e)); x *= kk; z *= kk;
      c.copy(cL).lerp(cA, h).lerp(cM, 1 - cm); o[0] = x; o[1] = y; o[2] = ZT + z;
      tint(o, c, 0.93 + 0.07 * Math.sin(x * 6.1 + y * 4.3) * Math.cos(z * 7.7 - y * 2.9) + 0.03 * Math.sin(y * 23 + a * 5));
    });
  }
  // пръстеновиден хрущял: тясна предна дъга, висока задна пластина (≈2 cm) с медиален гребен
  function cricoidGeo(T) {
    const lo = LOW(), cA = lin(T, CART);
    return gridGeo(T, lo ? 56 : 84, lo ? 16 : 24, true, true, (u, v, o) => {
      const a = u * 6.2832, an = a > Math.PI ? a - 6.2832 : a, P = sstep(1.5, 2.6, Math.abs(an)), ph = v * 6.2832, md = Math.exp(-(Math.PI - Math.abs(an)) * (Math.PI - Math.abs(an)) / 0.025);
      const ri = 1.0 - 0.04 * P, ro = 1.18 + 0.06 * P, yb = 1.3, yt = 1.9 + 1.5 * P - 0.09 * P * md, cp = Math.cos(ph);
      const r = 0.5 * (ri + ro) + 0.5 * (ro - ri) * spw(cp, 0.6) + Math.max(0, cp) * 0.05 * P * md, y = 0.5 * (yb + yt) + 0.5 * (yt - yb) * spw(Math.sin(ph), 0.6);
      o[0] = r * Math.sin(a); o[1] = y; o[2] = ZT + r * Math.cos(a); tint(o, cA, 0.95 + 0.06 * Math.sin(y * 7.3 + a * 3.1) * Math.cos(a * 5.3 - y * 4.1));
    });
  }
  // щитовиден хрущял: две пластинки под ъгъл ≈100° (изпъкнали, със заоблени ръбове), горна вдлъбнатина, горни и долни рога
  function thyCartGeo(T) {
    const lo = LOW(), cA = lin(T, CART), th = 0.84, L = 2.4, z0 = ZT + 1.32, ep = 0.07, sT = Math.sin(th), cT = Math.cos(th);
    return gridGeo(T, lo ? 64 : 100, lo ? 14 : 20, false, true, (u, v, o) => {
      const q = 2 * u - 1, aq = Math.abs(q), sg = q < 0 ? -1 : 1, rq = Math.sqrt(q * q + ep * ep);
      let tx = L * sT, tz = -L * cT * q / rq; const tl = Math.hypot(tx, tz); tx /= tl; tz /= tl; const nx = -tz, nz = tx, bl = 0.14 * Math.sin(Math.PI * aq);
      const cx = L * sT * q + nx * bl, cz = z0 - L * cT * (rq - ep) + nz * bl, horn = sstep(0.8, 0.88, aq), hs = sstep(0.84, 0.93, aq), cf = Math.sqrt(Math.max(0, 1 - Math.pow(sstep(0.9, 1.0, aq), 2)));
      const yb = 2.42 + 0.1 * Math.sin(Math.PI * aq) - 0.55 * horn, yt = 4.62 - 0.45 * Math.exp(-q * q / 0.012) + 0.08 * Math.sin(2.4 * Math.PI * aq) - 0.32 * sstep(0.45, 0.84, aq) + 1.3 * hs - 0.2 * sstep(0.95, 1, aq), thk = (0.19 + 0.06 * horn) * cf
      const ph = v * 6.2832, off = 0.5 * thk * spw(Math.cos(ph), 0.55), y = 0.5 * (yb + yt) + 0.5 * (yt - yb) * spw(Math.sin(ph), 0.55), ih = sstep(2.4, 1.9, y) * horn;
      const sh = sstep(4.4, 5.7, y) * hs; o[0] = cx + nx * off - sg * (0.6 * ih + 0.22 * sh); o[1] = y; o[2] = cz + nz * off - 0.25 * ih - 0.12 * sh; tint(o, cA, 0.95 + 0.06 * Math.sin(y * 5.3 + q * 9.1) * Math.cos(q * 13.7 - y * 3.3));
    });
  }
  // хранопровод: сплескана мускулна тръба (≈2,2 × 0,9 cm) зад трахеята, леко вляво; горе се прикрепя към пластината на пръстеновидния хрущял
  function esoGeo(T) {
    const lo = LOW(), top = 2.45, bot = -9;
    return gridGeo(T, lo ? 32 : 48, lo ? 80 : 120, true, false, (u, v, o) => {
      const a = u * 6.2832, sa = Math.sin(a), ca = Math.cos(a), y = top + (bot - top) * v, e = sstep(bot + 0.5, bot, y), kk = Math.sqrt(Math.max(0, 1 - e * e));
      const W = (1.04 - 0.1 * sstep(1.7, top, y)) * kk, Dp = (0.92 * (1 - sstep(1.45, top, y)) + 0.015) * kk, xc = 0.16 * (1 - sstep(-1.5, 1.6, y)), x = xc + W * spw(sa, 0.85);
      const R = 1.28 - 0.12 * sstep(1.95, top, y), zF = ZT - 0.76 + (ZT - Math.sqrt(Math.max(0.04, R * R - x * x)) - (ZT - 0.76)) * sstep(0.2, 1.6, y) - 0.01 * x * x;
      o[0] = x; o[1] = y; o[2] = ca > 0 ? zF + 0.08 * Dp * ca : zF - Dp * Math.pow(-ca, 0.85);
    }, true);
  }
  // надлъжни мускулни влакна (безшевна текстура)
  function fiberTex(T) {
    const t = canvasTex(T, 128, 256, (c, w, h) => { c.fillStyle = "#94505a"; c.fillRect(0, 0, w, h); const R0 = RNG(77);
      for (let k = 0; k < 120; k++) { const x0 = R0() * w, dk = R0() < 0.55, ph = R0() * 6.283, cyc = 1 + ((R0() * 2) | 0), wide = k < 45; c.lineWidth = wide ? 4 + R0() * 7 : 0.8 + R0() * 1.6;
        c.strokeStyle = dk ? `rgba(62,20,30,${(wide ? 0.05 : 0.05) + 0.08 * R0()})` : `rgba(205,140,150,${0.03 + 0.06 * R0()})`;
        [-w, 0, w].forEach(dx => { c.beginPath(); for (let y = 0; y <= h; y += 16) { const x = x0 + dx + 2.4 * Math.sin(y * 0.02454 * cyc + ph); y ? c.lineTo(x, y) : c.moveTo(x, y); } c.stroke(); }); }
      for (let k = 0; k < 420; k++) { c.fillStyle = `rgba(60,20,30,${0.04 + 0.08 * R0()})`; c.beginPath(); c.arc(R0() * w, R0() * h, 0.6 + R0() * 1.8, 0, 6.283); c.fill(); } }, [3, 2]);
    t.encoding = T.sRGBEncoding; return t;
  }
  function glandMat(T, real) {
    if (real && window.ORG && ORG.material) { try { return ORG.material({ color: lin(T, 0x8c2f3f) }, { roughness: 0.72, clearcoat: 0.45, variation: 0.24, scale: 2.6, tint: [0.92, 0.72, 0.72], dark: 0.4, env: 0.5 }); } catch (e) { /* обикновен */ } }
    return physMat(T, 0x8a2a3c, { roughness: 0.7, clearcoat: 0.4, clearcoatRoughness: 0.3 }, real);
  }
  // ---------- малки молекули (уголемени): PTH — пептид (верига), калцитриол — секостероид, фосфат — тетраедър ----------
  function molGeo(T, k) {
    if (k === "pth") return merge(T, [0, 1, 2, 3].map(j => sph(T, 0.24, -0.54 + j * 0.36, 0.07 * Math.sin(j * 2.1), 0.06 * Math.cos(j * 1.7), 8)));
    if (k === "d3") return merge(T, [sph(T, 0.27, -0.42, 0, 0, 8), sph(T, 0.25, -0.05, 0.13, 0, 8), sph(T, 0.23, 0.3, -0.02, 0.05, 8), sph(T, 0.15, 0.58, 0.13, 0, 6)]);
    if (k === "pho") { const g = new T.TetrahedronGeometry(0.5, 0); return merge(T, [g, sph(T, 0.27, 0, 0, 0, 8)]); }
    if (k === "rbc") { const pr = []; for (let j = 0; j <= 12; j++) { const r = j / 12, h = 0.5 * Math.sqrt(Math.max(0, 1 - r * r)) * (0.207 + 2.003 * r * r - 1.123 * r * r * r * r); pr.push(new T.Vector2(Math.max(0.001, r), h)); }
      for (let j = 12; j >= 0; j--) { const r = j / 12, h = 0.5 * Math.sqrt(Math.max(0, 1 - r * r)) * (0.207 + 2.003 * r * r - 1.123 * r * r * r * r); pr.push(new T.Vector2(Math.max(0.001, r), -h)); }
      const g = new T.LatheGeometry(pr, 18); g.computeVertexNormals(); return g; }
    return sph(T, 0.42, 0, 0, 0, 10);
  }
  // йонен канал (TRPV5/6): тетрамер от 4 субединици около пора
  function chanGeo(T, s, seed) { return merge(T, [0, 1, 2, 3].map(j => { const a = j * Math.PI / 2 + 0.4; return lumpy(T, s, Math.cos(a) * 0.36 * s, 0, Math.sin(a) * 0.36 * s, seed + j, 0.42, 0.95, 0.42, 0.12, 12); })); }
  const ptgMat = (T, real) => physMat(T, COL.ptT, { roughness: 0.55, clearcoat: real ? 0.45 : 0, clearcoatRoughness: 0.3, emissive: lin(T, COL.pth), emissiveIntensity: 0.2 }, real);

  // =====================================================================================
  // 1. Надлъжен разрез на съд. Една частица означава 0,05 mmol/L.
  // Йонизираният и останалият Ca се броят от един общ запас.
  function buildPlasma(ctx, T, G) {
    const g = lvl(ctx, G, "plasma"), b = ctx.plasma = {}, R = RNG(123);
    const wall = new T.CylinderGeometry(3.6, 3.6, 14, ctx.low ? 32 : 60, 1, true, Math.PI / 2, Math.PI);
    wall.rotateZ(Math.PI / 2); wall.scale(1, 1, 0.76);
    const tex = grainTex(T, "#853344", 41, [2, 3]);
    tex.encoding = T.sRGBEncoding;
    g.add(new T.Mesh(wall, physMat(T, 0xffffff, { side: T.DoubleSide, map: tex, bumpMap: tex, bumpScale: 0.035, roughness: 0.74 }, ctx.real)));
    const rim = [];
    for (const sign of [-1, 1]) {
      const edge = new T.CylinderGeometry(0.16, 0.16, 14, 10);
      edge.rotateZ(Math.PI / 2); edge.translate(0, sign * 3.6, 0); rim.push(edge);
      const arc = new T.TorusGeometry(3.6, 0.16, 8, 32, Math.PI);
      arc.rotateY(Math.PI / 2); arc.rotateX(-Math.PI / 2); arc.scale(1, 1, 0.76); arc.translate(7 * sign, 0, 0); rim.push(arc);
    }
    g.add(new T.Mesh(merge(T, rim), physMat(T, COL.art, { roughness: 0.6 }, ctx.real)));
    b.rbc = pool(T, g, molGeo(T, "rbc"), rbcMat(T, ctx.real), 6);
    b.ca = pool(T, g, sph(T, 0.19, 0, 0, 0, ctx.low ? 10 : 16), pmat(T, COL.ca), 96);
    b.pho = pool(T, g, molGeo(T, "pho"), pmat(T, COL.pho), 64);
    // Схематични места за свързване, общи за албумина и комплексите.
    const lobes = [];
    for (let i = 0; i < 10; i++) {
      const a = i * 2.4, r = Math.sqrt(i / 10);
      lobes.push(lumpy(T, 0.33, r * 0.56 * Math.cos(a), r * 0.24 * Math.sin(a), -0.14 * R(), i, 1.2, 0.95, 1, 0.17, ctx.low ? 8 : 14));
    }
    b.sites = pool(T, g, merge(T, lobes), physMat(T, COL.bound, { roughness: 0.65 }, ctx.real), 16);
    b.parts = [COL.ca, COL.bound].map(c => {
      const m = new T.Mesh(new T.BoxGeometry(1, 0.23, 0.22), pmat(T, c));
      g.add(m); return m;
    });
    b.total = new T.Vector3(0, 5, 0);
    b.free = new T.Vector3(-3.35, 2.65, 0.5);
    b.bound = new T.Vector3(3.35, 2.65, 0.5);
    b.p = new T.Vector3(0, -3.1, 0.5);
  }
  function updPlasma(ctx, S, t) {
    const b = ctx.plasma, v = _v[0], q = _q[0], free = Math.round(S.Ca * 20), bound = Math.round(S.tCa * 20) - free;
    const width = Math.min(14, 4.5 * S.tCa), split = width * S.fion;
    b.parts[0].scale.x = split; b.parts[1].scale.x = width - split;
    b.parts[0].position.set((split - width) / 2, 4.16, 0);
    b.parts[1].position.set(split / 2, 4.16, 0);
    for (let i = 0; i < 6; i++) {
      const u = (i / 6 + t * 0.028) % 1;
      q.setFromEuler(_v.e.set(0.9, 0.2, 0.7 * Math.sin(t * 0.6 + i)));
      put(b.rbc, v.set(12.6 * u - 6.3, 0.94 * Math.sin(i * 4 + t * 0.5), -1.44), Math.min(0.87, 10 * u, 10 - 10 * u), q);
    }
    for (let i = 0; i < free; i++) {
      const x = -5.43 + i % 6 * 0.91, y = 1.9 - Math.floor(i / 6) * 3.6 / Math.ceil(free / 6);
      put(b.ca, v.set(x + 0.27 * Math.cos(t + i * 5), y + 0.23 * Math.sin(t + i * 2), 0.36 * Math.cos(i + t)), 1);
    }
    const groups = Math.ceil(bound / 4);
    for (let i = 0; i < groups; i++) {
      const x = 1.1 + i % 3 * 1.88 + 0.12 * Math.cos(i + t), y = 2.2 - (Math.floor(i / 3) + 0.5) * 3.9 / Math.ceil(groups / 3);
      const z = 0.23 * Math.sin(i * 3 + t);
      put(b.sites, v.set(x, y, z), 1);
      for (let j = 0; j < 4 && 4 * i + j < bound; j++)
        put(b.ca, v.set(x + (j % 2 ? 0.34 : -0.34), y + (j < 2 ? 0.25 : -0.25), z + 0.28), 1);
    }
    const n = Math.min(b.pho.max, Math.round(S.P * 20));
    for (let i = 0; i < n; i++) {
      const u = (i / n + t * 0.04) % 1;
      q.setFromEuler(_v.e.set(i, t, 3 * u));
      put(b.pho, v.set(11.36 * u - 5.68, -2.18 + 0.18 * Math.cos(i * 2 + t), 0.4), 0.52, q);
    }
    endP(b.ca); endP(b.sites); endP(b.pho); endP(b.rbc);
  }

  // 7. Разрез на нервна мембрана, 1 ед. = 1 nm. Извънклетъчната страна е горе.
  function buildNerve(ctx, T, G) {
    const g = lvl(ctx, G, "nerve"), b = ctx.nerve = { phase: 0 }, R = RNG(492);
    const lipids = [], tails = [], low = ctx.low;
    for (const s of [-1, 1]) {
      for (let i = 0; i < 11; i++) for (let j = 0; j < (low ? 5 : 8); j++) {
        const x = s * (2.8 + 0.65 * i), z = -j * (low ? 1.05 : 0.68);
        for (const side of [-1, 1]) {
          const y = 2.2 + side * (1.7 + R() * 0.16);
          lipids.push(sph(T, 0.33, x, y, z, low ? 7 : 10));
          if (j === 0 || i === 10) for (const offset of [-0.13, 0.13]) {
            const a = x + offset;
            tails.push(tube(T, [[a, y, z], [a + 0.08, y - side * 0.68, z], [a - 0.07, y - side * 1.15, z], [a, 2.2 + side * 0.18, z]], 0.096, 6, 5));
          }
        }
      }
      const core = new T.Mesh(new T.BoxGeometry(7.1, 3.48, 4.4), physMat(T, 0x873e42, { roughness: 0.75 }, ctx.real));
      core.position.set(6 * s, 2.2, -2.45); g.add(core);
    }
    g.add(new T.Mesh(merge(T, lipids), physMat(T, COL.mem, { roughness: 0.68 }, ctx.real)),
      new T.Mesh(merge(T, tails), physMat(T, 0xb35548, { roughness: 0.75 }, ctx.real)));
    // Два срещуположни среза на NaV. Вътрешните краища се раздалечават при импулс.
    b.gate = [-1, 1].map(s => {
      const parts = [];
      for (let k = 0; k < (low ? 15 : 24); k++) {
        const u = k / (low ? 15 : 24), a = k * 2.4, r = 0.63 + 0.23 * R();
        parts.push(lumpy(T, r, s * (1.48 + 0.54 * Math.cos(a) - 0.58 * u), -5.1 * u, 0.52 * Math.sin(a), k + s, 1, 1.25, 1, 0.15, low ? 10 : 16));
      }
      const me = new T.Mesh(merge(T, parts), physMat(T, COL.na, { emissive: lin(T, COL.na), emissiveIntensity: 0.08, roughness: 0.64 }, ctx.real));
      me.position.set(0, 4.65, -0.55); g.add(me); return me;
    });
    b.ca = pool(T, g, sph(T, 0.29, 0, 0, 0, 12), pmat(T, COL.ca), 22);
    b.na = pool(T, g, sph(T, 0.21, 0, 0, 0, 10), pmat(T, COL.na, { toneMapped: false }), 24);
    const sc = scaleBar(T, 2, "2 nm", 0.52); if (sc) { sc.position.set(-8.9, -0.76, 0); g.add(sc); }
    // Осцилоскоп в относителни единици. Линията и прагът се преизползват.
    const ink = c => new T.MeshBasicMaterial({ color: lin(T, c), side: T.DoubleSide, toneMapped: false });
    const dash = [];
    for (let i = 0; i < 26; i++) dash.push(new T.BoxGeometry(0.38, 0.085, 0.04).translate(-6.3 + i * 0.6, 0, 0));
    b.threshold = new T.Mesh(merge(T, dash), ink(COL.pho)); g.add(b.threshold);
    const geo = new T.PlaneGeometry(15.6, 0.12, low ? 150 : 240, 1);
    geo.translate(1.2, 0, 0); b.trace = geo.attributes.position; b.trace.setUsage(T.DynamicDrawUsage);
    const wave = new T.Mesh(geo, ink(COL.trace)); wave.frustumCulled = false; g.add(wave);
    b.ion = new T.Vector3(0, 6.5, 0);
    b.channel = new T.Vector3(5.8, 2.2, 0.6);
    b.th = new T.Vector3(-8.3, 0, 0);
    b.rest = new T.Vector3(-8.3, -5.86, 0);
  }
  function updNerve(ctx, S, dt, t) {
    const b = ctx.nerve, v = _v[0], n = clamp(Math.round(20 * (S.Ca - 0.7)), 0, 22);
    for (let i = 0; i < n; i++) {
      const x = (i % 2 ? 1 : -1) * (2.55 + Math.floor(i / 2) * 6.35 / Math.ceil(n / 2));
      put(b.ca, v.set(x, 4.67 + 0.08 * Math.sin(t + i), -0.14), 1);
    }
    endP(b.ca);
    // Същият ориентир за свръхвъзбудимост като в предишната сцена.
    // Няма модел на Vm или честота в Hz. exc управлява само рисунката.
    const drive = clamp((S.exc - 1.4) * 2, 0, 1), cycles = drive > 0 ? 1.25 + drive * 3 : 0;
    b.phase = (b.phase + dt * cycles * 0.36) % 1;
    const open = cycles ? sstep(0, 0.055, b.phase) * (1 - sstep(0.14, 0.24, b.phase)) : 0;
    b.gate[0].rotation.z = -0.18 * open; b.gate[1].rotation.z = 0.18 * open;
    for (let j = 0; j < 8; j++) {
      put(b.na, v.set((j % 2 ? 1 : -1) * (0.48 + (j >> 1) * 0.82), 5.54 + 0.29 * Math.sin(j * 1.5 + t), -0.7), 1);
      const f = (b.phase - j * 0.018) * 6;
      if (cycles && f > 0 && f < 1) put(b.na, v.set(0, 5.45 - 7.15 * f, 0.16), Math.min(1, f * 10, 10 - f * 10));
    }
    endP(b.na);
    b.threshold.position.y = -5.86 + clamp(4.45 - S.exc * 2.1, 0.5, 3.62);
    b.th.y = Math.max(-4.45, b.threshold.position.y);
    const N = b.trace.count / 2;
    for (let i = 0; i < N; i++) {
      const u = i / (N - 1), a = (b.phase + (1 - u) * (5 - cycles)) % 1;
      const p = (b.phase + 5 - (1 - u) * cycles) % 1;
      const spike = cycles ? 3.72 * sstep(0, 0.075, p) * (1 - sstep(0.075, 0.2, p)) - 0.56 * sstep(0.16, 0.24, p) * (1 - sstep(0.24, 0.39, p)) : 0;
      const y = -5.86 + spike + 0.045 * Math.sin(a * Math.PI * 2);
      b.trace.setY(i, y + 0.07); b.trace.setY(i + N, y - 0.07);
    }
    b.trace.needsUpdate = true;
  }

  // НИВО 2: ШИЯ ОТЗАД (1 ед. = 1 cm): щитовидна, ларинкс, трахея, хранопровод, 4 паращитовидни, съдове
  // =====================================================================================
  function buildPtg(ctx, T, G) {
    const g = lvl(ctx, G, "ptg"), real = ctx.real, k = ctx.low ? 0.6 : 1;
    ctx.thM = glandMat(T, real); ctx.thM.emissive = lin(T, COL.ct); ctx.thM.emissiveIntensity = 0; ctx.ptM = ptgMat(T, real);
    // Шия от „Thyroid in the neck“ (sophiewolfson, Sketchfab, CC BY 4.0) — design/tools/neck_sketchfab.py: части в cm,
    // начало = оста на трахеята на средата на щитовидната по височина → тук z + ZT. Отзад: хранопровод, отстрани — дяловете с 4-те паращитовидни.
    const nk = new T.Group(); nk.position.z = ZT; g.add(nk);
    const cartM = physMat(T, CART, { roughness: 0.6, clearcoat: real ? 0.25 : 0, clearcoatRoughness: 0.32, envMapIntensity: 0.35 }, real),
      esoM = physMat(T, 0x8c4f57, { roughness: 0.55, clearcoat: real ? 0.35 : 0, clearcoatRoughness: 0.3, envMapIntensity: 0.5 }, real),
      artM = physMat(T, COL.art, { roughness: 0.42, clearcoat: real ? 0.45 : 0, clearcoatRoughness: 0.28, transparent: true, opacity: 0.55 }, real),
      veinM = physMat(T, COL.vein, { roughness: 0.48, clearcoat: real ? 0.35 : 0, clearcoatRoughness: 0.32, transparent: true, opacity: 0.45 }, real);   // каротида и v. jugularis int. полупрозрачни — иначе закриват дяловете отзад
    // долните краища (y < −3 cm) избледняват плавно — моделът свършва с отрязан ръб
    const fadeY = m => { const pre = m.onBeforeCompile; m.transparent = true; m.onBeforeCompile = (sh, r) => { if (pre) pre.call(m, sh, r);
      sh.vertexShader = sh.vertexShader.replace("#include <common>", "#include <common>\nvarying float vOY;").replace("#include <begin_vertex>", "#include <begin_vertex>\nvOY=position.y;");
      sh.fragmentShader = sh.fragmentShader.replace("#include <common>", "#include <common>\nvarying float vOY;").replace("#include <dithering_fragment>", "#include <dithering_fragment>\ngl_FragColor.a*=smoothstep(-4.0,-2.9,vOY);"); }; return m; };
    [cartM, esoM, artM, veinM].forEach(fadeY);
    const NK = [["thy", ctx.thM], ["ptg", ctx.ptM], ["tra", cartM], ["lar", cartM], ["eso", esoM], ["art", artM], ["vein", veinM]];
    const fallback = () => { const tg = glandGeo(T); g.add(new T.Mesh(tg, ctx.thM));
      const cm = physMat(T, 0xffffff, { vertexColors: true, roughness: 0.62, clearcoat: real ? 0.25 : 0 }, real); g.add(new T.Mesh(merge(T, [cricoidGeo(T), thyCartGeo(T)]), cm), new T.Mesh(tracheaGeo(T), cm));
      ctx.ptP.forEach((q, j) => { const m = new T.Mesh(lumpy(T, 1, 0, 0, 0, 3 + j, 0.32, 0.22, 0.13, 0.12, 22), ctx.ptM); m.position.copy(q.p); g.add(m); }); };
    Promise.all(NK.map(([f]) => ld(ctx, T, "m/nk_" + f + ".txt"))).then(gs => { if (ctx.dead) return;
      gs.forEach((geo, i) => { if (!geo) return; geo.computeVertexNormals(); const m = new T.Mesh(geo, NK[i][1]); m.renderOrder = i > 4 ? 3 : 1; nk.add(m); }); orgUse(ctx, "ptg", "neck"); })
      .catch(() => { if (!ctx.dead) fallback(); });
    // общи каротиди и вътрешни югуларни вени
    const vgA = [], vgV = [];
        // паращитовидни: 4 жлези ≈6×4 mm по задната повърхност; артерии към тях и вени от тях
    const V = (x, y, z) => new T.Vector3(x, y, z), aP = [], vP = [], cP = [];
    // центровете на 4-те паращитовидни от модела (cm): горни ляво/дясно, долни ляво/дясно; нормала — назад и встрани
    const pg = ctx.ptP = [[-1.3, -0.36, -0.87], [1.15, -0.43, -1.14], [-1.29, -1.73, -0.01], [1.09, -1.8, -0.49]].map(([x, y, z]) => ({ p: V(x, y, z + ZT), n: V(Math.sign(x) * 0.5, 0, -1).normalize(), s: Math.sign(x) }));
    const R = (x, y, z) => V(x, y, z + ZT);   // спрямо оста на трахеята; v. jugularis int. ≈ x ±2,0, z −0,3; a. carotis ≈ x ±1,6, z −0,7
    [-1, 1].forEach(s => { const inf = pg[s < 0 ? 2 : 3], sup = pg[s < 0 ? 0 : 1], o = (q, d) => q.p.clone().addScaledVector(q.n, d);
      aP.push([R(s * 1.6, -4.2, -0.3), R(s * 1.65, -3.0, -0.75), R(s * 1.5, -2.3, -1.05), o(inf, 0.3), o(inf, 0.12)]);       // a. thyroidea inf. → долна
      aP.push([o(inf, 0.32), R(s * 1.42, -1.1, -1.35), o(sup, 0.32), o(sup, 0.12)]);                                            // клон нагоре → горна
      [inf, sup].forEach(q => vP.push([o(q, 0.12), o(q, 0.38), R(s * 1.95, q.p.y - 0.45, -0.45), R(s * 2.05, -2.5, -0.25), R(s * 2.1, -4.3, 0.5)]));   // → v. jugularis int. → надолу
      cP.push([R(s * 1.8, 0.6, 0.15), R(s * 1.98, 0.25, -0.2), R(s * 2.0, -0.5, -0.45), R(s * 2.05, -2.5, -0.25), R(s * 2.1, -4.3, 0.5)]); });   // калцитонин: дял → вената
    aP.forEach(p => vgA.push(tube(T, p, 0.055, 24, 8))); vP.forEach(p => vgV.push(tube(T, p.slice(0, 3), 0.05, 12, 8)));   // клончетата; големите съдове са от модела
    g.add(new T.Mesh(merge(T, vgA), physMat(T, COL.art, { roughness: 0.45, clearcoat: real ? 0.4 : 0, clearcoatRoughness: 0.3 }, real)));
    g.add(new T.Mesh(merge(T, vgV), physMat(T, COL.vein, { roughness: 0.5, clearcoat: real ? 0.3 : 0, clearcoatRoughness: 0.35 }, real)));
    ctx.pp = { ca: pool(T, g, sph(T, 0.5, 0, 0, 0, 10), pmat(T, COL.ca, { emissiveIntensity: 0.3 }), 70, 3), pth: pool(T, g, molGeo(T, "pth"), pmat(T, COL.pth, { emissiveIntensity: 0.3 }), 70, 3),
      ct: pool(T, g, molGeo(T, "x"), pmat(T, COL.ct, { emissiveIntensity: 0.3 }), 40, 3) };
    ctx.pS = { ca: stream(ctx.pp.ca, aP.map(p => mkPath(T, p, 30)), Math.round(60 * k), { size: 0.13, jit: 0.02, seed: 21 }), pth: stream(ctx.pp.pth, vP.map(p => mkPath(T, p, 30)), Math.round(64 * k), { size: 0.16, jit: 0.02, seed: 22 }),
      ct: stream(ctx.pp.ct, cP.map(p => mkPath(T, p, 30)), Math.round(36 * k), { size: 0.15, jit: 0.03, seed: 23 }) };
    const sc = scaleBar(T, 1, "1 cm", 0.4); if (sc) { sc.rotation.y = Math.PI; sc.position.set(3.28, -3.62, -3.2); g.add(sc); }
    const sup = pg[1];
    ctx.pA = { thy: V(1.85, 1.7, ZT - 0.3), ptg: sup.p.clone().addScaledVector(sup.n, 0.45), ves: V(-1.55, -2.2, ZT - 1.0), ct: V(-2.0, -0.9, ZT - 0.4) };   // вляво на екрана: щитовидна, паращитовидна; вдясно: калцитонин (във вената), съд
  }
  function updPtg(ctx, S, dt, t) {
    const pul = 0.8 + 0.2 * Math.sin(t * 3);
    runS(ctx.pS.ca, 34 * S.nCa, 0.07, dt, t); runS(ctx.pS.pth, 60 * S.sP, 0.06, dt, t); runS(ctx.pS.ct, 34 * S.nCT, 0.05, dt, t);
    ctx.ptM.emissiveIntensity = 0.04 + 0.32 * S.sPt * pul; ctx.thM.emissiveIntensity = 0.07 * S.nCT * pul;
    endP(ctx.pp.ca); endP(ctx.pp.pth); endP(ctx.pp.ct);
  }

  // =====================================================================================
  // НИВО 3: ГЛАВНА КЛЕТКА (1 ед. = 1 µm; задната половина; отгоре капиляр). CaSR и Gq: 1 ед. = 10 nm (уголемени ×100)
  // =====================================================================================
  const BAX = 7.2, BAY = 5.6, BAZ = 5.2, KS = 0.1;
  const bArc = (T, a, dz) => slot(T, [BAX * Math.cos(a), BAY * Math.sin(a), dz || 0.25], [Math.cos(a) / BAX, Math.sin(a) / BAY, 0]);
  // схематичен CaSR (nm, мембраната при y = 0): 7TM + богат на цистеин домен; VFT — два лоба (LB1, LB2) около цепнатина
  function casrSch(T) {
    const tm = s => merge(T, [lumpy(T, 1, s * 2.3, 0, 0, 5 + s, 2.0, 2.9, 2.0, 0.1, 16), lumpy(T, 1, s * 2.1, 4.6, 0.2, 7 + s, 1.0, 1.9, 1.0, 0.12, 10)]);
    const vft = s => merge(T, [lumpy(T, 1, s * 2.9, 12.1, 0, 9 + s, 2.6, 1.9, 2.4, 0.13, 16), lumpy(T, 1, s * 2.5, 8.7, 0.1, 11 + s, 2.3, 1.8, 2.2, 0.13, 16)]);
    return { tA: tm(-1), tB: tm(1), vA: vft(-1), vB: vft(1), hA: [-2.5, 6.8, 0], hB: [2.5, 6.8, 0] };
  }
  function buildCasr(ctx, T, G) {
    const g = lvl(ctx, G, "casr"), real = ctx.real, lo = ctx.low, R = RNG(31), V = (x, y, z) => new T.Vector3(x, y, z);
    const cg = new T.SphereGeometry(1, 48, 32, Math.PI, Math.PI); cg.scale(BAX, BAY, BAZ);
    g.add(new T.Mesh(cg, physMat(T, 0xffffff, { map: grainTex(T, "#6e4552", 7, [3, 3], 3000), roughness: 0.7, clearcoat: 0, side: T.BackSide }, real)));
    const mem = []; for (let s = 0; s <= 120; s++) { const a = s / 120 * Math.PI * 2; mem.push([BAX * Math.cos(a), BAY * Math.sin(a), 0.05]); }
    g.add(new T.Mesh(new T.TubeGeometry(new T.CatmullRomCurve3(mem.map(p => V3(T, p)), true), 200, 0.2, 10, true), physMat(T, COL.mem, { roughness: 0.45 }, real)));
    const NC = [0.4, -2.0, -0.6], ng = new T.SphereGeometry(2.3, 36, 24, Math.PI, Math.PI); ng.scale(1, 0.9, 0.9); ng.translate(NC[0], NC[1], NC[2]);
    g.add(new T.Mesh(ng, physMat(T, 0xffffff, { map: grainTex(T, "#4a3050", 9, [2, 2], 1800), roughness: 0.65, side: T.DoubleSide }, real)));
    const er = []; for (let j = 0; j < 4; j++) { const p = []; for (let s = 0; s <= 16; s++) { const a = 0.2 * Math.PI + s / 16 * 0.75 * Math.PI, r = 2.9 + j * 0.42; p.push([NC[0] + r * Math.cos(a + j * 0.1), NC[1] + r * 0.9 * Math.sin(a + j * 0.1) - 0.2, -0.9 - j * 0.3]); } er.push(tube(T, p, 0.07, 40, 5)); }
    g.add(new T.Mesh(merge(T, er), physMat(T, 0x9a6878, { roughness: 0.55 }, real)));
    [[-4.4, -0.9, -1.4, 0.4], [4.2, -1.2, -1.5, -0.5], [-2.6, -3.9, -1.6, 1.2]].forEach(p => { const lg = []; for (let s = 0; s <= 14; s++) { const a = s / 14 * Math.PI; lg.push(new T.Vector2(0.5 * Math.sin(a), -1.1 * Math.cos(a))); }
      const me = new T.Mesh(new T.LatheGeometry(lg, 16), physMat(T, 0x9a4356, { roughness: 0.6 }, real)); me.position.set(p[0], p[1], p[2]); me.rotation.set(0.4, 0, 1.2 + p[3]); g.add(me); });
    // CaSR димери по горната дъга (към капиляра); Gq под единия протомер
    const AR = [0.3, 0.41, 0.52, 0.63, 0.74], sl = AR.map(f => bArc(T, f * Math.PI, 0.3)), sch = casrSch(T);
    const cM = molM(T, real, { emissive: lin(T, COL.casr), emissiveIntensity: 0.1 }), gM = ctx.gqM = molM(T, real, { emissive: lin(T, COL.gq), emissiveIntensity: 0.1 });
    const geo = { tA: paintGeo(T, sch.tA, COL.casr), tB: paintGeo(T, sch.tB, COL.casr), vA: paintGeo(T, sch.vA, COL.casr), vB: paintGeo(T, sch.vB, COL.casr),
      gq: paintGeo(T, merge(T, [lumpy(T, 1, 3.4, -5.0, 0.8, 13, 2.6, 2.1, 2.4, 0.13, 16), lumpy(T, 1, 5.6, -4.4, -1.2, 15, 2.1, 1.8, 2.0, 0.12, 14)]), COL.gq) };
    sch.vA.translate(-sch.hA[0], -sch.hA[1], -sch.hA[2]); sch.vB.translate(-sch.hB[0], -sch.hB[1], -sch.hB[2]);
    const ionG = sph(T, 1.65, 0, 0, 0, 10), ionM = pmat(T, COL.ca, { emissiveIntensity: 0.35 });
    ctx.cs = sl.map((s, j) => { const D = new T.Group(); D.position.copy(s.p); D.quaternion.setFromUnitVectors(V(0, 1, 0), s.n); D.rotateY(0.28 * Math.sin(j * 2)); D.scale.setScalar(KS); g.add(D);
      const mk = (gg, m, par) => { const me = new T.Mesh(gg, m); (par || D).add(me); return me; };
      const pA = new T.Group(), pB = new T.Group(); pA.position.set(...sch.hA); pB.position.set(...sch.hB); D.add(pA); D.add(pB);
      const o = { D, pA, pB, tA: mk(geo.tA, cM), tB: mk(geo.tB, cM), vA: mk(geo.vA, cM, pA), vB: mk(geo.vB, cM, pB), gq: mk(geo.gq, gM) };
      const ion = new T.Mesh(ionG, ionM);
      ion.position.set(0, 10.6, 3.1); D.add(ion); o.ion = ion;
      return o; });
    ctx.csCount = 0;
    if (real) {
      Promise.all(["casr_vfta", "casr_vftb", "casr_tma", "casr_tmb"].map(f => ld(ctx, T, "m/mol/" + f + ".txt"))).then(gs => { if (ctx.dead || gs.some(x => !x)) return;
        gs.forEach(x => { if (!x.attributes.color) paintGeo(T, x, COL.casr); else recolor(T, x, COL.casr); x.computeBoundingBox(); });
        const bc = x => x.boundingBox.getCenter(new T.Vector3()), cx = (bc(gs[2]).x + bc(gs[3]).x) / 2, cz = (bc(gs[2]).z + bc(gs[3]).z) / 2;
        gs.forEach(x => { x.translate(-cx, 0, -cz); x.computeBoundingBox(); });
        const hg = x => { const b = x.boundingBox, c = bc(x); return [c.x, b.min.y + 0.6, c.z]; }, hA = hg(gs[0]), hB = hg(gs[1]);
        gs[0].translate(-hA[0], -hA[1], -hA[2]); gs[1].translate(-hB[0], -hB[1], -hB[2]); gs.forEach(x => x.computeVertexNormals());
        const sw = (key, ng) => { const old = geo[key]; ctx.cs.forEach(o => { o[key].geometry = ng; }); geo[key] = ng; old.dispose(); };
        ctx.cs.forEach(o => { o.pA.position.set(...hA); o.pB.position.set(...hB); });
        sw("vA", gs[0]); sw("vB", gs[1]); sw("tA", gs[2]); sw("tB", gs[3]);
        const tB = bc(gs[3]);
        return Promise.all(["gpcr_ga", "gpcr_gb", "gpcr_gg"].map(f => ld(ctx, T, "m/mol/" + f + ".txt"))).then(qs => { if (ctx.dead || qs.some(x => !x)) return;
          const m = merge(T, qs.map(x => (x.index ? x.toNonIndexed() : x))); if (!m.attributes.color) paintGeo(T, m, COL.gq); else recolor(T, m, COL.gq);
          m.translate(tB.x + 1.1 + 0.6, -0.4, tB.z + 1.05); m.computeVertexNormals(); sw("gq", m); }); })
        .catch(e => { if (!ctx.dead) console.warn("calcium-3d: CaSR", e && e.message); });
    }
    // капиляр над клетката (с еритроцити); гранули с PTH и екзоцитоза между сензорите
    ctx.cVes = [vessel(ctx, T, g, [[-13, BAY + 4.6, -2.6], [-4, BAY + 4.1, -2.2], [4, BAY + 4.2, -2.0], [13, BAY + 4.8, -2.6]], 3.0, lo ? 5 : 7, 0.12)];
    const NGr = lo ? 36 : 60; ctx.gr = [];
    for (let tr = 0; ctx.gr.length < NGr && tr < 3000; tr++) { const x = (R() * 2 - 1) * BAX * 0.85, y = (R() * 2 - 1) * BAY * 0.85, z = -0.3 - R() * 3.6; if ((x * x) / (BAX * BAX) + (y * y) / (BAY * BAY) + (z * z) / (BAZ * BAZ) > 0.72) continue;
      if (Math.hypot(x - NC[0], (y - NC[1]) / 0.9) < 2.8) continue; ctx.gr.push([x, y, z]); }
    ctx.grCore = pool(T, g, new T.SphereGeometry(0.21, 10, 8), physMat(T, 0x591474, { roughness: 0.4, emissive: lin(T, COL.pth), emissiveIntensity: 0.42 }, real), NGr + 12, 1);
    ctx.grHalo = pool(T, g, new T.SphereGeometry(0.28, 14, 10), physMat(T, 0xb7a3c4, { roughness: 0.3, transparent: true, opacity: 0.3, depthWrite: false }, real), NGr + 12, 2);
    const fs = [0.355, 0.465, 0.575, 0.685].map(f => bArc(T, f * Math.PI, 0.2)); ctx.fus = fs.map(s => s.p.clone().addScaledVector(s.n, -0.42));
    ctx.fusionPhase = 0;
    ctx.fusionNext = 0;
    ctx.fusionAge = new Float32Array(32).fill(3);
    ctx.cp = { rbc: pool(T, g, molGeo(T, "rbc"), rbcMat(T, real), 12, 1), ca: pool(T, g, sph(T, 0.5, 0, 0, 0, 10), pmat(T, COL.ca, { emissiveIntensity: 0.3 }), 60, 5),
      pth: pool(T, g, molGeo(T, "pth"), pmat(T, COL.pth, { emissiveIntensity: 0.3 }), 100, 5) };
    const capAt = x => pathAt(ctx.cVes[0].pa, clamp((x + 13) / 26, 0, 1), new T.Vector3());
    const caP = sl.map((s, j) => { const top = s.p.clone().addScaledVector(s.n, 1.9), c = capAt(s.p.x + (j % 2 ? 1.5 : -1.5)); return mkPath(T, [c, c.clone().lerp(top, 0.5).add(V(0.4, 0, 0.8)), top, top.clone().add(V(-0.5, 0.4, 0.5)), capAt(s.p.x - 2)], 30); });
    const pP = ctx.fus.map(f => { const nn = f.clone().setZ(0).normalize(); return mkPath(T, [f.clone().addScaledVector(nn, 0.5), f.clone().addScaledVector(nn, 1.6).setZ(-0.4), V(f.x * 0.9, BAY + 3.2, -1.6), V(f.x * 0.9 + 4, BAY + 4.0, -1.9)], 24); });
    const k = lo ? 0.6 : 1;
    ctx.cS = { ca: stream(ctx.cp.ca, caP, Math.round(50 * k), { size: 0.17, jit: 0.25, seed: 41 }), pth: pP };
    ctx.cAcc = 0;
    const sc = scaleBar(T, 2, "2 µm", 0.4); if (sc) { sc.position.set(-6.4, 1.2, 1); g.add(sc); }
    ctx.cA = { casr: V(4.9, 7.1, 0), ca: V(-4.6, 8.1, 0), gq: V(0, 4.3, 0.5), gran: V(1.8, 1.95, 0.8) };
  }
  function updCasr(ctx, S, dt, t) {
    const lo = ctx.low, k = lo ? 0.6 : 1, P = ctx.cp, v = _v[2]; ctx.cAcc += dt * 0.05;
    runRBC(P.rbc, ctx.cVes, ctx.cAcc, 3.3);
    runS(ctx.cS.ca, 46 * clamp(S.nCa, 0.2, 1.4) * k, 0.1, dt, t);
    ctx.csCount = Math.round(S.occ * ctx.cs.length);
    for (let j = 0; j < ctx.cs.length; j++) {
      const o = ctx.cs[j], occupied = j < ctx.csCount;
      o.ion.visible = occupied;
      const w = occupied ? 0.16 : -0.36;
      o.pA.rotation.z = -w; o.pB.rotation.z = w;
      o.tA.position.x = 0.35 * S.occ; o.tB.position.x = -0.35 * S.occ;
    }
    ctx.gqM.emissiveIntensity = 0.04 + 0.45 * S.occ * (0.8 + 0.2 * Math.sin(t * 4));
    for (let j = 0; j < ctx.gr.length; j++) {
      const p = ctx.gr[j];
      v.set(p[0] + 0.05 * Math.sin(t * 0.8 + j), p[1] + 0.05 * Math.cos(t * 0.7 + j * 1.3), p[2]);
      put(ctx.grCore, v, 1); put(ctx.grHalo, v, 1);
    }
    // Четири места, разпределени във времето. При норма едно сливане
    // за две екранни секунди. Всяка гранула освобождава свой пакет PTH.
    // Започналите сливания завършват независимо от промяната на целта.
    const ages = ctx.fusionAge;
    ctx.fusionPhase += dt * Math.min(10, S.pthT / 7);
    if (ctx.fusionPhase >= 1) {
      ctx.fusionPhase -= 1;
      ages[ctx.fusionNext] = 0;
      ctx.fusionNext = (ctx.fusionNext + 1) % ages.length;
    }
    for (let slot = 0; slot < ages.length; slot++) {
      if (ages[slot] > 2.6) continue;
      const age = ages[slot] += dt, j = slot % 4, f = ctx.fus[j];
      if (age < 1.15) {
        const u = sstep(0, 0.96, age), w = sstep(0.96, 1.15, age);
        v.set(f.x * (0.68 + 0.32 * u), f.y - 3.5 * (1 - u) + 0.24 * w, 0.45);
        put(ctx.grCore, v, 1.35 * (1 - w)); put(ctx.grHalo, v, 1.26 + 0.38 * w);
      }
      for (let a = 0; a < 6; a++) {
        const u = (age - 0.98 - 0.058 * a) / 1.32;
        if (u <= 0 || u >= 1) continue;
        pathAt(ctx.cS.pth[j], u, v); v.x += 0.18 * Math.sin(a * 4);
        v.z += 0.9 * Math.sin(Math.PI * u);
        put(P.pth, v, 0.37 * Math.min(1, u * 12, 10 - 10 * u));
      }
    }
    endP(P.ca); endP(P.pth); endP(P.rbc); endP(ctx.grCore); endP(ctx.grHalo);
  }

  // =====================================================================================
  // НИВО 4: КОСТНА ПОВЪРХНОСТ (1 ед. = 10 µm; срез при z = 2): остеокласт в лакуна на Howship, остеобласти върху остеоид, RANKL
  // =====================================================================================
  const PX = -3, PZ = 2, PRX = 4.3, PRZ = 3.2, PD = 1.3, OCR = [5.0, 2.9, 3.5];
  const pitQ = (x, z) => ((x - PX) / PRX) * ((x - PX) / PRX) + ((z - PZ) / PRZ) * ((z - PZ) / PRZ);
  const bh = (x, z) => { const q = pitQ(x, z), pit = q < 1 ? -PD * Math.pow(1 - q, 0.6) * (1 + 0.08 * Math.sin(x * 5.1) * Math.cos(z * 4.3)) : 0;
    return pit + 0.12 * Math.sin(x * 0.9 + 0.5) * Math.cos(z * 0.7) + 0.05 * Math.sin(x * 3.1 - z * 2.3) + 0.28 * sstep(3.3, 4.2, x); };
  function boneTex(T, front) {
    return canvasTex(T, front ? 1024 : 512, front ? 192 : 512, (c, w, h) => { c.fillStyle = hx(COL.bone); c.fillRect(0, 0, w, h); const R0 = RNG(front ? 77 : 78);
      for (let k = 0; k < 2600; k++) { const a = 0.05 + 0.12 * R0(); c.fillStyle = R0() < 0.5 ? `rgba(70,50,58,${a})` : `rgba(235,222,226,${a * 0.5})`; c.beginPath(); c.arc(R0() * w, R0() * h, 0.7 + R0() * 2, 0, 6.283); c.fill(); }
      if (!front) return;
      for (let j = 0; j < 26; j++) { const y0 = 6 + j * h / 26 + R0() * 3; c.strokeStyle = `rgba(92,70,80,${0.12 + 0.14 * R0()})`; c.lineWidth = 1 + R0() * 1.6; c.beginPath(); for (let x = 0; x <= w; x += 16) c.lineTo(x, y0 + 3 * Math.sin(x * 0.011 + j) + 2 * Math.sin(x * 0.037 + j * 2.1)); c.stroke(); }
      for (let j = 0; j < 30; j++) { const x = R0() * w, y = 18 + R0() * (h - 30), L0 = 9 + R0() * 6; c.strokeStyle = "rgba(70,48,60,0.35)"; c.lineWidth = 0.7;
        for (let q = 0; q < 7; q++) { const a = R0() * 6.283; c.beginPath(); c.moveTo(x, y); c.lineTo(x + Math.cos(a) * (8 + R0() * 10), y + Math.sin(a) * (5 + R0() * 7)); c.stroke(); }
        c.fillStyle = "rgba(58,36,48,0.85)"; c.beginPath(); c.ellipse(x, y, L0, 3.2, (R0() - 0.5) * 0.3, 0, 6.283); c.fill(); } });
  }
  function halfCell(T, rx, ry, rz, x, y, z, seed, base) { const gg = sbox(T, rx, ry, rz, 0.55, seed, true); gg.translate(x, y + (base || 0), z); return gg; }
  function buildBone(ctx, T, G) {
    const g = lvl(ctx, G, "bone"), real = ctx.real, lo = ctx.low, R = RNG(51), V = (x, y, z) => new T.Vector3(x, y, z), k = lo ? 0.6 : 1;
    // костна плоча: горната повърхност следва bh(x, z) (лакуна, остеоиден шев вдясно); срез отпред с ламели и остеоцити
    const bx = new T.BoxGeometry(30, 5, 11, lo ? 100 : 160, 4, lo ? 40 : 64); bx.translate(0, -2.5, -3.5);
    const bp = bx.attributes.position, cc = new Float32Array(bp.count * 3), b0 = lin(T, COL.bone), bO = lin(T, 0xc9b9bd), bE = lin(T, 0x9e8c92);
    for (let i = 0; i < bp.count; i++) { const x = bp.getX(i), y = bp.getY(i), z = bp.getZ(i), tt = (y + 5) / 5, h = bh(x, z); bp.setY(i, y + h * tt);
      const q = pitQ(x, z), ost = sstep(3.3, 4.2, x) * sstep(-0.6, 0, y), etch = q < 1 ? (1 - q) * 0.8 * sstep(-0.4, 0, y) : 0, f = 0.92 + 0.08 * Math.sin(x * 2.3 + z * 1.7);
      const c = b0.clone().lerp(bO, ost * 0.8).lerp(bE, etch); cc[3 * i] = c.r * f; cc[3 * i + 1] = c.g * f; cc[3 * i + 2] = c.b * f; }
    bx.setAttribute("color", new T.BufferAttribute(cc, 3)); bx.computeVertexNormals();
    const fT = boneTex(T, true), tT = boneTex(T, false); tT.repeat.set(3, 1.2);
    const bm = o => physMat(T, 0xffffff, Object.assign({ vertexColors: true, roughness: 0.66, clearcoat: real ? 0.2 : 0, clearcoatRoughness: 0.5 }, o), real);
    g.add(new T.Mesh(bx, [bm({}), bm({}), bm({ map: tT, bumpMap: tT, bumpScale: 0.04 }), bm({}), bm({ map: fT, bumpMap: fT, bumpScale: 0.03 }), bm({})]));
    // остеокласт: гигантска многоядрена клетка (срязана), набраздена граница над лакуната, уплътняваща зона (актинов пръстен)
    const oc = new T.SphereGeometry(1, lo ? 44 : 72, lo ? 26 : 40, Math.PI, Math.PI), op = oc.attributes.position;
    for (let i = 0; i < op.count; i++) { const x = op.getX(i), y = op.getY(i), z = op.getZ(i), X = PX + OCR[0] * x * (1 + 0.04 * Math.sin(y * 5 + z * 3)), Z = PZ + OCR[2] * z, q = pitQ(X, Z), inn = q < 1 ? Math.pow(1 - q, 0.6) : 0;
      const base = bh(X, Z) + 0.06 + 0.5 * inn + inn * 0.16 * Math.sin(X * 8.3) * Math.sin(Z * 7.1 + 1.3);
      op.setXYZ(i, X, y >= 0 ? 0.25 + OCR[1] * y * (1 + 0.06 * Math.sin(x * 7 + z * 5)) + 0.1 * Math.sin(X * 1.7) : Math.min(base + 0.15 * y, 0.2 + OCR[1] * 0.05), Z); }
    oc.computeVertexNormals();
    ctx.ocM = physMat(T, 0xb4a4ac, { map: grainTex(T, "#7a4458", 13, [3, 2], 3200), roughness: 0.62, side: T.DoubleSide, emissive: lin(T, COL.oc), emissiveIntensity: 0.04 }, real);
    g.add(new T.Mesh(oc, ctx.ocM));
    const nu = []; for (let j = 0; j < 6; j++) { const ng = new T.SphereGeometry(0.5, 16, 12, Math.PI, Math.PI); ng.scale(1.25, 0.8, 1); ng.translate(PX - 3.2 + j * 1.3, 1.25 + 0.35 * Math.sin(j * 2.3), PZ - 0.02); nu.push(ng); }
    g.add(new T.Mesh(merge(T, nu), physMat(T, COL.nuc, { roughness: 0.55, side: T.DoubleSide }, real)));
    const ring = []; for (let s = 0; s <= 40; s++) { const a = Math.PI + s / 40 * Math.PI, x = PX + 0.97 * PRX * Math.cos(a), z = PZ + 0.97 * PRZ * Math.sin(a); ring.push([x, bh(x, z) + 0.1, z]); }
    g.add(new T.Mesh(tube(T, ring, 0.13, 60, 8), physMat(T, 0x4a2a3a, { roughness: 0.6 }, real)));
    // предшественик на остеокласт (RANK) и остеобласти (PTH1R, RANKL)
    const pre = halfCell(T, 0.85, 0.75, 0.9, 2.75, bh(2.75, PZ) + 0.75, PZ, 3); g.add(new T.Mesh(pre, physMat(T, 0xb4a4ac, { map: grainTex(T, "#84506a", 14, [1, 1], 900), roughness: 0.6, side: T.DoubleSide }, real)));
    const OBX = [5.0, 7.3, 9.6, 11.9], obG = [], obN = [];
    OBX.forEach((x, j) => { const y0 = bh(x, PZ); obG.push(halfCell(T, 1.12, 1.0, 1.2, x, y0 + 1.0, PZ, 5 + j)); const ng = new T.SphereGeometry(0.46, 14, 10, Math.PI, Math.PI); ng.scale(1, 0.9, 1); ng.translate(x + 0.1, y0 + 1.35, PZ - 0.02); obN.push(ng); });
    g.add(new T.Mesh(merge(T, obG), physMat(T, 0xa6acc0, { map: grainTex(T, "#3c4f86", 15, [2, 1], 1600), roughness: 0.6, side: T.DoubleSide }, real)));
    g.add(new T.Mesh(merge(T, obN), physMat(T, 0x34284a, { roughness: 0.55, side: T.DoubleSide }, real)));
    const rk = []; for (let j = 0; j < 4; j++) for (let q = 0; q < 6; q++) { const a = Math.PI * (0.55 + 0.4 * q / 5), x = OBX[j] + 1.12 * Math.cos(a), y = bh(OBX[j], PZ) + 1.0 + 1.0 * Math.sin(a), z = PZ - 0.25 - 0.5 * R(); rk.push(slot(T, [x, y, z], [Math.cos(a), Math.sin(a), 0.3])); }
    ctx.rkl = protInst(ctx, T, g, rk, COL.rankl || COL.casr, 0.34, null, { seed: 21, sx: 0.8, sy: 1.2, sz: 0.8, em: 0.35 }); ctx.rklN = rk.length;
    // допълнителни остеокласти (зад среза) ∝ OC
    ctx.ocX = [[-11, -4.2, 0.62], [9.2, -6.2, 0.55]].map(([x, z, s], j) => { const m = new T.Mesh(lumpy(T, 1, 0, 0, 0, 31 + j, 2.7 * s / 0.6, 1.3 * s / 0.6, 2.1 * s / 0.6, 0.12, 22), ctx.ocM); m.position.set(x, bh(x, z) + 0.3, z); m.visible = false; g.add(m); return m; });
    // H⁺ в лакуната; Ca²⁺ и фосфат нагоре през остеокласта; PTH към остеобластите; минерал към остеоида
    ctx.hpP = []; for (let t = 0; ctx.hpP.length < 60 && t < 3000; t++) { const x = PX + (R() * 2 - 1) * PRX * 0.85, z = PZ - R() * PRZ * 0.85, q = pitQ(x, z); if (q > 0.75) continue; const inn = Math.pow(1 - q, 0.6); ctx.hpP.push([x, bh(x, z) + 0.12 + R() * 0.32 * inn, z, R() * 6.28]); }
    ctx.bnp = { hp: pool(T, g, sph(T, 0.5, 0, 0, 0, 8), pmat(T, COL.hp, { emissiveIntensity: 0.35 }), 60, 5), ca: pool(T, g, sph(T, 0.5, 0, 0, 0, 10), pmat(T, COL.ca, { emissiveIntensity: 0.3 }), 90, 5),
      pho: pool(T, g, molGeo(T, "pho"), pmat(T, COL.pho, { emissiveIntensity: 0.25 }), 70, 5), pth: pool(T, g, molGeo(T, "pth"), pmat(T, COL.pth, { emissiveIntensity: 0.3 }), 40, 5) };
    const up = [], dn = [], pt = [];
    for (let j = 0; j < 6; j++) { const x = PX - 2.4 + j * 0.95, z = PZ - 0.35 - 0.3 * (j % 2), y0 = bh(x, z) + 0.05; up.push(mkPath(T, [[x, y0, z], [x + 0.1, y0 + 0.4, z], [x + 0.2, 1.1, z - 0.1], [x + 0.35, 2.7, z - 0.3], [x + 0.8, 4.6, z - 0.8], [x + 1.5, 7.5, z - 1.5]], 30)); }
    for (let j = 0; j < 5; j++) { const x = 3.9 + j * 2.3 + 0.05, y0 = bh(x, PZ - 0.3); dn.push(mkPath(T, [[x + 1.2, 7.5, PZ - 1.4], [x + 0.6, 4.0, PZ - 0.8], [x, 2.2, PZ - 0.35], [x, y0 + 0.5, PZ - 0.3], [x - 0.1 + (j % 2) * 0.2, y0 + 0.05, PZ - 0.3]], 26)); }
    OBX.forEach((x, j) => { const y0 = bh(x, PZ) + 2.05; pt.push(mkPath(T, [[x + 1.4, 7.5, PZ - 1.2], [x + 0.6, 4.5, PZ - 0.6], [x + 0.1, y0 + 0.2, PZ - 0.35], [x, y0, PZ - 0.35]], 22)); });
    ctx.bnS = { ca: stream(ctx.bnp.ca, up, Math.round(46 * k), { size: 0.17, jit: 0.1, seed: 61 }), pho: stream(ctx.bnp.pho, up, Math.round(36 * k), { size: 0.17, jit: 0.12, seed: 62 }),
      caD: stream(ctx.bnp.ca, dn, Math.round(40 * k), { size: 0.17, jit: 0.1, seed: 63 }), phoD: stream(ctx.bnp.pho, dn, Math.round(30 * k), { size: 0.17, jit: 0.1, seed: 64 }),
      pth: stream(ctx.bnp.pth, pt, Math.round(34 * k), { size: 0.24, jit: 0.1, seed: 65 }) };
    const sc = scaleBar(T, 5, "50 µm", 0.55); if (sc) { sc.position.set(-13.5, -6.2, 2.2); g.add(sc); }
    const flux = ctx.boneFlux = new T.Group();
    const blue = pmat(T, COL.ca);
    const shaft = new T.Mesh(new T.CylinderGeometry(0.1, 0.1, 0.72, 10), blue);
    shaft.position.y = -0.14;
    const head = new T.Mesh(new T.ConeGeometry(0.31, 0.28, 12), blue);
    head.position.y = 0.36; flux.add(shaft, head); flux.position.set(-8.7, 2.7, 2.3); g.add(flux);
    ctx.bnA = { balance: V(-8.7, 5.7, 2.3), ob: V(7.3, bh(7.3, PZ) + 2.3, PZ), oc: V(PX + 1.0, 3.4, PZ - 0.4), rankl: V(3.9, bh(3.9, PZ) + 1.6, PZ), lac: V(PX - 0.6, bh(PX, PZ) + 0.3, PZ + 0.1), hap: V(8.5, -2.6, PZ + 0.05) };
  }
  function updBone(ctx, S, dt, t) {
    const lo = ctx.low, k = lo ? 0.6 : 1, P = ctx.bnp, v = _v[2];
    runS(ctx.bnS.ca, 34 * S.nRes * k, 0.06, dt, t); runS(ctx.bnS.pho, 24 * S.nRes * k, 0.06, dt, t);
    runS(ctx.bnS.caD, 30 * S.nDep * k, 0.05, dt, t); runS(ctx.bnS.phoD, 20 * S.nDep * k, 0.05, dt, t); runS(ctx.bnS.pth, 30 * S.sP * k, 0.06, dt, t);
    ctx.boneFlux.visible = Math.abs(S.bal * 40.08) >= 0.5;
    ctx.boneFlux.rotation.z = S.bal > 0 ? Math.PI : 0;
    ctx.boneFlux.scale.y = clamp(Math.abs(S.bal) * 1.55, 0.8, 4.6);
    const nH = Math.round(clamp(34 * S.nRes, 0, 60) * (lo ? 0.7 : 1));
    for (let j = 0; j < nH; j++) { const p = ctx.hpP[j]; v.set(p[0] + 0.06 * Math.sin(t * 2.1 + p[3]), p[1] + 0.05 * Math.sin(t * 2.7 + p[3] * 1.3), p[2] + 0.06 * Math.cos(t * 1.9 + p[3])); put(P.hp, v, 0.15, null); }
    ctx.rkl.count = Math.round(ctx.rklN * clamp(0.1 + 1.2 * S.sP, 0, 1));
    ctx.ocX[0].visible = S.nOC > 1.12; ctx.ocX[1].visible = S.nOC > 1.35;
    ctx.ocM.emissiveIntensity = 0.03 + 0.12 * clamp(S.nRes - 0.5, 0, 1.5) * (0.8 + 0.2 * Math.sin(t * 3));
    for (const key in P) endP(P[key]);
  }

  // =====================================================================================
  // НИВО 5: БЪБРЕК (1 ед. = 5 µm): горе дистален тубул (TRPV5 → калбиндин → NCX1/PMCA), долу проксимален (NaPi-IIa, 1α-хидроксилаза);
  // двата са срязани надлъжно (остава задната половина); между тях перитубулен капиляр
  // =====================================================================================
  const KX0 = -9, KX1 = 9, TUB = { d: { y0: 4.6, ra: 1.7, ro: 3.5, Lc: 2.3, NA: 8 }, p: { y0: -4.8, ra: 1.55, ro: 4.2, Lc: 2.0, NA: 8 } };
  const tPy = (x, r, a, y0) => [x, y0 + r * Math.sin(a), -r * Math.cos(a)];
  // клетка на стената: заоблен блок в цилиндрични координати → клин в напречния срез, купол към лумена
  function tubCell(T, o) {
    const g = new T.SphereGeometry(1, o.lo ? 14 : 20, o.lo ? 10 : 14), p = g.attributes.position, n = p.count, c = new Float32Array(n * 3), pw = v => Math.sign(v) * Math.pow(Math.abs(v), 0.45);
    for (let i = 0; i < n; i++) { const X = pw(p.getX(i)), Y = pw(p.getY(i)), Z = pw(p.getZ(i));
      let a = (o.a0 + o.a1) / 2 + X * (o.a1 - o.a0) / 2, x = (o.x0 + o.x1) / 2 - Z * (o.x1 - o.x0) / 2, r = (o.ra + o.ro) / 2 + Y * (o.ro - o.ra) / 2 - (Y < 0 ? 0.24 * (1 - X * X) * (1 - Z * Z) * -Y : 0);
      r += 0.05 * Math.sin(x * 4.1 + o.sd) * Math.cos(a * 11 + o.sd); a = clamp(a, -Math.PI / 2, Math.PI / 2); x = clamp(x, KX0, KX1);
      p.setXYZ(i, ...tPy(x, r, a, o.y0)); const f = 0.8 + 0.14 * Y + 0.06 * Math.sin(o.sd * 3.7); c[3 * i] = o.col.r * f; c[3 * i + 1] = o.col.g * f; c[3 * i + 2] = o.col.b * f; }
    g.setAttribute("color", new T.BufferAttribute(c, 3)); g.computeVertexNormals(); return g;
  }
  function buildKid(ctx, T, G) {
    const g = lvl(ctx, G, "kid"), real = ctx.real, lo = ctx.low, R = RNG(91), col = lin(T, COL.wall), V = (x, y, z) => new T.Vector3(x, y, z), k = lo ? 0.6 : 1;
    const cells = [], nu = [], mvM = [], miM = [], CE = { d: [], p: [] }, NMV = lo ? 30 : 64;
    ["d", "p"].forEach(key => { const U = TUB[key], wA = Math.PI / (U.NA - 1), ga = 0.022, gx = 0.05;
      for (let i = 0; i < U.NA; i++) { const ac = -Math.PI / 2 + i * wA, off = (i & 1) * U.Lc * 0.5;
        for (let j = 0; ; j++) { const xc = KX1 - off - j * U.Lc; if (xc + U.Lc / 2 < KX0) break; const sd = i * 13 + j + (key === "p" ? 500 : 0);
          cells.push(tubCell(T, { a0: ac - wA / 2 + ga, a1: ac + wA / 2 - ga, x0: xc - U.Lc / 2 + gx, x1: xc + U.Lc / 2 - gx, ra: U.ra, ro: U.ro, y0: U.y0, lo, sd, col })); CE[key].push([ac, xc]);
          const edA = i === 0 || i === U.NA - 1, edX = Math.abs(xc - KX1) < 0.3, ng = new T.SphereGeometry(1, 12, 9), xn = edX ? KX1 : clamp(xc + (R() - 0.5) * 0.5, KX0 + 0.4, KX1 - 0.4);
          ng.scale(edX ? 0.28 : 0.52, 0.46, edA ? 0.28 : 0.46); ng.rotateX(ac - Math.PI / 2); ng.translate(...tPy(xn, U.ra + (key === "p" ? 0.42 : 0.5) * (U.ro - U.ra), ac, U.y0)); nu.push(ng);
          if (key !== "p") continue;
          for (let q = 0; q < NMV; q++) { const X = (R() * 2 - 1) * 0.85, Z = (R() * 2 - 1) * 0.82, a = ac + X * (wA / 2 - ga), x = xc - Z * (U.Lc / 2 - gx); if (Math.abs(a) > Math.PI / 2 || x < KX0 || x > KX1) continue;
            const r = U.ra - 0.24 * (1 - X * X) * (1 - Z * Z) - 0.2; _v[0].set(...tPy(x, r, a, U.y0)); _q[0].setFromUnitVectors(_v[1].set(0, 1, 0), _v[2].set(0, -Math.sin(a), Math.cos(a))); _v.s.set(1, 0.8 + 0.4 * R(), 1); _m[0].compose(_v[0], _q[0], _v.s); mvM.push(_m[0].clone()); }
          // базални митохондрии (палисада) — тук е 1α-хидроксилазата
          if (Math.abs(ac) < 1.25 && !edX) for (let q = 0; q < (lo ? 3 : 5); q++) { const a = ac + (q / 4 - 0.5) * wA * 0.7, x = xc + (R() - 0.5) * U.Lc * 0.6, r = U.ra + 0.78 * (U.ro - U.ra);
            _v[0].set(...tPy(x, r, a, U.y0)); _q[0].setFromUnitVectors(_v[1].set(0, 1, 0), _v[2].set(0, Math.sin(a), -Math.cos(a))); _v.s.set(1, 0.9 + 0.3 * R(), 1); _m[0].compose(_v[0], _q[0], _v.s); miM.push(_m[0].clone()); }
        } } });
    const wt = grainTex(T, "#e4d6dc", 23, [1.5, 1.5], 3400);
    g.add(new T.Mesh(merge(T, cells), physMat(T, 0xffffff, { vertexColors: true, map: wt, bumpMap: wt, bumpScale: 0.02, roughness: 0.62, clearcoat: real ? 0.3 : 0, clearcoatRoughness: 0.4 }, real)));
    g.add(new T.Mesh(merge(T, nu), physMat(T, COL.nuc, { roughness: 0.6, clearcoat: real ? 0.2 : 0 }, real)));
    const inst = (geo, mat, list) => { const m = new T.InstancedMesh(geo, mat, Math.max(1, list.length)); list.forEach((x, i) => m.setMatrixAt(i, x)); m.instanceMatrix.needsUpdate = true; g.add(m); return m; };
    inst(new T.CylinderGeometry(0.045, 0.05, 0.4, 5, 1, true), physMat(T, 0xa87488, { roughness: 0.75, side: T.DoubleSide, clearcoat: 0 }, real), mvM);
    const mg = new T.SphereGeometry(1, 10, 8); mg.scale(0.14, 0.55, 0.14);
    ctx.miM = physMat(T, 0x8a4a5e, { roughness: 0.55, emissive: lin(T, COL.d3), emissiveIntensity: 0.1 }, real); inst(mg, ctx.miM, miM);
    // белтъци: апикално TRPV5 (дистален) и NaPi-IIa (проксимален); базолатерално NCX1 и PMCA (към капиляра)
    const back = key => CE[key].filter(c => c[0] > -0.75 && c[0] < 0.85 && c[1] > KX0 + 1.5 && c[1] < KX1 - 1.2), sT = [], sX = [], sM = [], sN = [];
    { const U = TUB.d, b = back("d"); for (let j = 0; j < 8; j++) { const [ac, xc] = b[Math.floor(j * b.length / 8)], a = ac + (R() - 0.5) * 0.15; sT.push(slot(T, tPy(xc, U.ra - 0.05, a, U.y0), [0, -Math.sin(a), Math.cos(a)])); }
      for (let j = 0; j < 8; j++) { const x = KX0 + 2 + j * 2.0, a = -0.62 + 0.2 * (j % 2); (j % 2 ? sM : sX).push(slot(T, tPy(x, U.ro + 0.02, a, U.y0), [0, Math.sin(a), -Math.cos(a)])); } }
    { const U = TUB.p, b = back("p"); for (let j = 0; j < 8; j++) { const [ac, xc] = b[Math.floor(j * b.length / 8)], a = ac + (R() - 0.5) * 0.15; sN.push(slot(T, tPy(xc, U.ra - 0.3, a, U.y0), [0, -Math.sin(a), Math.cos(a)])); } }
    ctx.kT = protInst(ctx, T, g, sT, COL.ca, 0.7, null, { sch: chanGeo(T, 0.62, 3), em: 0.2 }); ctx.kTN = sT.length;
    protInst(ctx, T, g, sX, COL.ca, 0.75, "m/mol/cm_ncx_x.txt", { mem: true, seed: 5, em: 0.14 });
    protInst(ctx, T, g, sM, COL.ca, 0.85, "m/mol/cm_serca_x.txt", { mem: true, seed: 6, dy: -0.1, em: 0.14 });
    ctx.kN = protInst(ctx, T, g, sN, COL.pho, 0.6, null, { seed: 7, sx: 0.75, sy: 1.25, sz: 0.75, em: 0.18 }); ctx.kNN = sN.length;
    // перитубулен капиляр между двата тубула (отзад)
    ctx.kVes = [vessel(ctx, T, g, [[KX0, -0.3, -3.1], [0, -0.1, -2.9], [KX1, -0.3, -3.1]], 1.0, lo ? 10 : 16, 0.18)];
    const cap = ctx.kVes[0].pa, cAt = x => pathAt(cap, clamp((x - KX0) / (KX1 - KX0), 0, 1), new T.Vector3());
    ctx.kp = { rbc: pool(T, g, molGeo(T, "rbc"), rbcMat(T, real), 20, 1), ca: pool(T, g, sph(T, 0.5, 0, 0, 0, 10), pmat(T, COL.ca, { emissiveIntensity: 0.3 }), 110, 5),
      calb: pool(T, g, lumpy(T, 0.42, 0, 0, 0, 17, 1, 0.8, 0.9, 0.16, 10), physMat(T, COL.calb, { roughness: 0.5, emissive: lin(T, COL.calb), emissiveIntensity: 0.18 }, real), 50, 4),
      pho: pool(T, g, molGeo(T, "pho"), pmat(T, COL.pho, { emissiveIntensity: 0.25 }), 90, 5), d3: pool(T, g, molGeo(T, "d3"), pmat(T, COL.d3, { emissiveIntensity: 0.3 }), 40, 5),
      pth: pool(T, g, molGeo(T, "pth"), pmat(T, COL.pth, { emissiveIntensity: 0.3 }), 40, 5) };
    const o = (s, d) => s.p.clone().addScaledVector(s.n, d), lumD = TUB.d, lumP = TUB.p;
    const caR = sT.map((s, j) => { const pm = (j % 2 ? sM : sX)[j % 4]; return mkPath(T, [o(s, 1.0).add(V(-1.6, 0, 0)), o(s, 0.4), s.p, o(s, -0.7), o(pm, -0.7), o(pm, -0.1), o(pm, 0.5), cAt(pm.p.x + 1.0)], 34); });
    const cbR = sT.map((s, j) => { const pm = (j % 2 ? sM : sX)[j % 4]; return mkPath(T, [o(s, -0.55), o(s, -0.9).lerp(o(pm, -0.9), 0.5), o(pm, -0.75)], 16); });
    const lumen = (U, sh) => { const r = []; for (let j = 0; j < 5; j++) { const a = j / 5 * Math.PI - Math.PI / 2 + 0.3, rr = 0.25 + 0.6 * R() * U.ra * 0.6; r.push(mkPath(T, [tPy(KX0 + 0.2, rr, a, U.y0), tPy(0, rr * 0.9, a + 0.2 + sh, U.y0), tPy(KX1 - 0.2, rr, a + 0.1, U.y0)], 30)); } return r; };
    const phR = sN.map(s => { const a = Math.atan2(s.p.y - lumP.y0, -s.p.z), b = tPy(s.p.x + 0.4, lumP.ro + 0.1, a, lumP.y0); return mkPath(T, [o(s, 1.0).add(V(-1.6, 0, 0)), o(s, 0.4), s.p, o(s, -1.2), b, cAt(s.p.x + 1.2)], 30); });
    const d3R = miM.filter((m, j) => j % 3 === 0).slice(0, 8).map(m => { _v[0].setFromMatrixPosition(m); const p = _v[0].clone(); return mkPath(T, [p, p.clone().add(V(0.3, 0.6, -0.5)), cAt(p.x + 1.5)], 20); });
    const ptR = [[-6, TUB.d, -0.45], [-1.5, TUB.p, 0.45], [2.5, TUB.d, -0.5], [6, TUB.p, 0.5]].map(([x, U, a]) => mkPath(T, [cAt(x - 1.5), cAt(x).add(V(0, 0, 0.3)), tPy(x + 0.4, U.ro + 0.25, a, U.y0)], 18));
    ctx.kS = { ca: stream(ctx.kp.ca, caR, Math.round(64 * k), { size: 0.24, jit: 0.05, seed: 101 }), calb: stream(ctx.kp.calb, cbR, Math.round(36 * k), { size: 1, jit: 0.08, seed: 102, spin: 0.3 }),
      caL: stream(ctx.kp.ca, lumen(lumD, 0), Math.round(40 * k), { size: 0.22, jit: 0.12, seed: 103, fade: 0.05 }), pho: stream(ctx.kp.pho, phR, Math.round(46 * k), { size: 0.24, jit: 0.05, seed: 104 }),
      phL: stream(ctx.kp.pho, lumen(lumP, 0.1), Math.round(44 * k), { size: 0.22, jit: 0.12, seed: 105, fade: 0.05 }), d3: stream(ctx.kp.d3, d3R, Math.round(30 * k), { size: 0.26, jit: 0.05, seed: 106 }),
      pth: stream(ctx.kp.pth, ptR, Math.round(30 * k), { size: 0.26, jit: 0.05, seed: 107 }) };
    ctx.kAcc = 0;
    const sc = scaleBar(T, 2, "10 µm", 0.45); if (sc) { sc.position.set(-8.6, -10.2, 1.2); g.add(sc); }
    const mi0 = miM.length ? _v[0].setFromMatrixPosition(miM[Math.floor(miM.length * 0.55)]).clone() : V(0, -1.5, -3);
    ctx.kA = { trpv5: o(sT[2], 0.9), calb: o(sT[4], -0.95).add(V(0.4, 0, 0.3)), ncx: o(sX[1], 0.7), napi: o(sN[3], 0.9), hyd: mi0.add(V(0, 0, 0.6)) };
  }
  function updKid(ctx, S, dt, t) {
    const k = ctx.low ? 0.6 : 1, P = ctx.kp; ctx.kAcc += dt * 0.05;
    runRBC(P.rbc, ctx.kVes, ctx.kAcc, 0.7);
    runS(ctx.kS.ca, 40 * clamp(S.nReab, 0, 1.6) * k, 0.07, dt, t); runS(ctx.kS.calb, 24 * clamp(S.nReab, 0, 1.5) * k, 0.07, dt, t);
    runS(ctx.kS.caL, 22 * clamp(S.nU, 0.05, 1.8) * k, 0.06, dt, t);
    runS(ctx.kS.pho, 30 * clamp(S.nTmP, 0, 1.5) * k, 0.07, dt, t); runS(ctx.kS.phL, 24 * clamp(S.nUP, 0, 1.8) * k, 0.06, dt, t);
    runS(ctx.kS.d3, 18 * clamp(S.nHyd, 0, 1.7) * k, 0.05, dt, t); runS(ctx.kS.pth, 22 * S.sP * k, 0.06, dt, t);
    ctx.kT.count = Math.round(ctx.kTN * clamp(0.25 + 0.6 * S.nReab, 0.1, 1)); ctx.kN.count = Math.round(ctx.kNN * clamp(0.15 + 0.75 * S.nTmP, 0, 1));
    ctx.miM.emissiveIntensity = 0.12 + 0.7 * clamp(S.nHyd, 0, 2) * (0.8 + 0.2 * Math.sin(t * 3));
    for (const key in P) endP(P[key]);
  }

  // =====================================================================================
  // НИВО 6: ДУОДЕНУМ (1 ед. = 2 µm): ред цилиндрични ентероцити (срязани), четкова граница, TRPV6 → калбиндин → PMCA1b; VDR в ядрото
  // =====================================================================================
  const GW = 3, GN = 7, GH = 5;
  function buildGut(ctx, T, G) {
    const g = lvl(ctx, G, "gut"), real = ctx.real, lo = ctx.low, R = RNG(61), V = (x, y, z) => new T.Vector3(x, y, z), k = lo ? 0.6 : 1;
    const cells = [], nus = [], mv = [], NMV = lo ? 26 : 56, XC = [];
    for (let i = 0; i < GN; i++) { const x = (i - (GN - 1) / 2) * GW; XC.push(x); const c = sbox(T, GW / 2 - 0.07, GH, 1.45, 0.42, i + 1, true); c.translate(x, 0, 0); cells.push(c);
      const ng = new T.SphereGeometry(1, 20, 14, Math.PI, Math.PI); ng.scale(0.82, 1.6, 0.8); ng.translate(x + (R() - 0.5) * 0.3, -2.3, -0.02); nus.push(ng);
      for (let q = 0; q < NMV; q++) { const X = x + (R() * 2 - 1) * (GW / 2 - 0.3), Z = -0.08 - R() * 1.25; _v[0].set(X, GH - 0.12 + 0.25, Z); _q[0].identity(); _v.s.set(1, 0.85 + 0.3 * R(), 1); _m[0].compose(_v[0], _q[0], _v.s); mv.push(_m[0].clone()); } }
    g.add(new T.Mesh(merge(T, cells), physMat(T, 0xb8a4a8, { map: grainTex(T, "#7a4250", 17, [1, 3], 2600), roughness: 0.64, side: T.DoubleSide, clearcoat: real ? 0.15 : 0 }, real)));
    ctx.gNM = physMat(T, COL.nuc, { roughness: 0.55, side: T.DoubleSide, emissive: lin(T, COL.d3), emissiveIntensity: 0 }, real); g.add(new T.Mesh(merge(T, nus), ctx.gNM));
    const mvI = new T.InstancedMesh(new T.CylinderGeometry(0.05, 0.055, 0.5, 5, 1, true), physMat(T, 0xa87488, { roughness: 0.75, side: T.DoubleSide }, real), mv.length); mv.forEach((m, i) => mvI.setMatrixAt(i, m)); mvI.instanceMatrix.needsUpdate = true; g.add(mvI);
    const bmg = new T.BoxGeometry(GN * GW, 0.14, 1.7); bmg.translate(0, -GH - 0.2, -0.85);
    const bmm = new T.Mesh(bmg, physMat(T, 0xa06c7c, { transparent: true, opacity: 0.35, depthWrite: false, roughness: 0.6 }, real)); bmm.renderOrder = 2; g.add(bmm);
    ctx.gVes = [vessel(ctx, T, g, [[-12, -7.6, -1.7], [0, -7.2, -1.4], [12, -7.6, -1.7]], 1.1, lo ? 6 : 10, 0.16)];
    const cap = ctx.gVes[0].pa, cAt = x => pathAt(cap, clamp((x + 12) / 24, 0, 1), new T.Vector3());
    // TRPV6 апикално (2 на клетка), PMCA1b базално (1 на клетка)
    const sT = [], sP = []; XC.forEach((x, i) => { sT.push(slot(T, [x - 0.55, GH - 0.06, -0.8], [0, 1, 0]), slot(T, [x + 0.6, GH - 0.06, -0.55], [0, 1, 0])); sP.push(slot(T, [x + 0.35 * (i % 2 ? 1 : -1), -GH + 0.06, -0.75], [0, -1, 0])); });
    ctx.gT = protInst(ctx, T, g, sT, COL.ca, 0.7, null, { sch: chanGeo(T, 0.62, 9), em: 0.2 }); ctx.gTN = sT.length;
    protInst(ctx, T, g, sP, COL.ca, 0.95, "m/mol/cm_serca_x.txt", { mem: true, seed: 8, dy: -0.1, em: 0.14 });
    ctx.gp = { rbc: pool(T, g, molGeo(T, "rbc"), rbcMat(T, real), 14, 1), ca: pool(T, g, sph(T, 0.5, 0, 0, 0, 10), pmat(T, COL.ca, { emissiveIntensity: 0.3 }), 120, 5),
      calb: pool(T, g, lumpy(T, 0.42, 0, 0, 0, 19, 1, 0.8, 0.9, 0.16, 10), physMat(T, COL.calb, { roughness: 0.5, emissive: lin(T, COL.calb), emissiveIntensity: 0.18 }, real), 50, 4),
      d3: pool(T, g, molGeo(T, "d3"), pmat(T, COL.d3, { emissiveIntensity: 0.3 }), 40, 5), pho: pool(T, g, molGeo(T, "pho"), pmat(T, COL.pho, { emissiveIntensity: 0.25 }), 40, 5) };
    const o = (s, d) => s.p.clone().addScaledVector(s.n, d);
    const tr = sT.map((s, j) => { const pm = sP[Math.floor(j / 2)], x = s.p.x; return mkPath(T, [V(x - 0.6, GH + 3.6, -0.6 - 0.4 * (j % 2)), o(s, 0.6), s.p, o(s, -0.7), V(x + 0.15, 0.6, -0.9), V(pm.p.x, -GH + 1.0, -0.85), o(pm, -0.2), o(pm, 0.6), cAt(pm.p.x + 0.8)], 40); });
    const cb = sT.map((s, j) => { const pm = sP[Math.floor(j / 2)]; return mkPath(T, [o(s, -0.6), V(s.p.x + 0.15, 0.6, -0.9), V(pm.p.x, -GH + 1.0, -0.85)], 20); });
    const para = []; for (let i = 0; i < GN - 1; i++) { const xb = XC[i] + GW / 2; para.push(mkPath(T, [[xb - 0.4, GH + 3.2, -0.5], [xb, GH + 0.2, -0.15], [xb, 0, -0.12], [xb, -GH, -0.15], cAt(xb + 0.6)], 30)); }
    const d3P = XC.map((x, i) => mkPath(T, [cAt(x - 1.0), [x - 0.5, -GH - 0.4, -0.8], [x - 0.4, -GH + 0.6, -0.7], [x, -2.3, -0.3]], 20));
    const lumP = []; for (let j = 0; j < 4; j++) { const y = GH + 1.2 + j * 0.8, z = -0.4 - (j % 2) * 0.8; lumP.push(mkPath(T, [[-12, y, z], [0, y + 0.3 * Math.sin(j), z], [12, y, z]], 30)); }
    ctx.gS = { tr: stream(ctx.gp.ca, tr, Math.round(70 * k), { size: 0.24, jit: 0.05, seed: 201 }), cb: stream(ctx.gp.calb, cb, Math.round(40 * k), { size: 1, jit: 0.08, seed: 202, spin: 0.3 }),
      para: stream(ctx.gp.ca, para, Math.round(14 * k), { size: 0.22, jit: 0.03, seed: 203 }), lum: stream(ctx.gp.ca, lumP, Math.round(30 * k), { size: 0.22, jit: 0.3, seed: 204, fade: 0.05 }),
      d3: stream(ctx.gp.d3, d3P, Math.round(30 * k), { size: 0.26, jit: 0.04, seed: 205 }), pho: stream(ctx.gp.pho, tr, Math.round(30 * k), { size: 0.24, jit: 0.08, seed: 206 }) };
    ctx.gAcc = 0;
    const sc = scaleBar(T, 5, "10 µm", 0.5); if (sc) { sc.position.set(-10.2, -10.0, 0.6); g.add(sc); }
    ctx.gA = { ent: V(XC[0] - 0.2, 2.4, 0.2), trpv6: o(sT[6], 1.0), calb: V(XC[3] + 0.3, 1.6, -0.4), pmca: o(sP[4], 0.9), vdr: V(XC[2], -2.3, 0.2) };
  }
  function updGut(ctx, S, dt, t) {
    const k = ctx.low ? 0.6 : 1, P = ctx.gp; ctx.gAcc += dt * 0.05;
    runRBC(P.rbc, ctx.gVes, ctx.gAcc, 0.75);
    runS(ctx.gS.tr, 46 * clamp(S.nAbs, 0, 1.6) * k, 0.06, dt, t); runS(ctx.gS.cb, 26 * clamp(S.nAbs, 0, 1.5) * k, 0.06, dt, t);
    runS(ctx.gS.para, 10 * k, 0.05, dt, t); runS(ctx.gS.lum, 26 * k, 0.03, dt, t);
    runS(ctx.gS.d3, 20 * clamp(S.nD, 0, 1.5) * k, 0.05, dt, t); runS(ctx.gS.pho, 16 * clamp(S.nAP, 0, 1.5) * k, 0.06, dt, t);
    ctx.gT.count = Math.round(ctx.gTN * clamp(0.15 + 0.6 * S.nTr, 0.07, 1));
    ctx.gNM.emissiveIntensity = 0.28 * clamp(S.nD, 0, 1.8) * (0.8 + 0.2 * Math.sin(t * 2.5));
    for (const key in P) endP(P[key]);
  }

  // ---------- камера по етапи [x, y, z, r, th, phi] ----------
  const FOC = [[0, 0.42, 0, 19, 0.035, 1.5], [0.55, 0.34, -1.8, 17.3, 2.78, 1.45], [0, 5, 0, 15, 0.08, 1.4], [0.56, 0.6, 0, 32, 0.12, 1.3], [0, -0.2, -1.2, 35, 0.59, 1.36],
    [0, -0.45, -0.5, 32, 0.25, 1.36], [0, 0, 0, 25, 0.035, 1.44]];
  const PH = [1.06, 0.79, 1.16, 1.28, 0.95, 1.04, 1.1];

  // ---------- изграждане ----------
  const KEYS = ["Ca", "tCa", "fion", "P", "PTH", "pthT", "D", "CT", "OC", "occ", "hyd", "trpv6", "absCa", "fabs", "res", "dep", "bal", "reab", "FECa", "uCa", "absP", "TmP", "uP", "exc", "net"];
  function build(G, T, ctx, H) {
    H.ctx = ctx; ctx.H = H; ctx.T = T; ctx.dead = false; ctx.real = isReal(); ctx.low = LOW(); tmp(T); ctx.LV = {}; ctx.si = -1; ctx.zt = 1; ctx.t = 0;
    if (ctx.real && typeof MK !== "undefined" && MK.env) { try { G.scene.environment = MK.env(T, G.ren); } catch (e) { /* без среда */ } }
    G.ren.toneMappingExposure = ctx.real ? 1.0 : 1.1;

    buildPlasma(ctx, T, G); buildNerve(ctx, T, G); buildPtg(ctx, T, G); buildCasr(ctx, T, G); buildBone(ctx, T, G); buildKid(ctx, T, G); buildGut(ctx, T, G);
    ctx.labP = []; for (let k = 0; k < 6; k++) ctx.labP.push(["", new T.Vector3()]); ctx.labOut = []; ctx.numbers = {}; ctx.nmax = narrow() ? 4 : 5;
    ctx.V = Object.assign({}, N0);
    Object.keys(ctx.LV).forEach(k => { ctx.LV[k].g.visible = false; });
    if (window.__CA_DBG) window.__caDbg = { ctx, T };
  }
  function readState(ctx) {
    let s = null; try { s = ctx.H.get ? ctx.H.get() : null; } catch (e) { s = null; } if (!s || !isFinite(s.Ca) || !isFinite(s.PTH)) s = MOCK();
    const V = ctx.V;
    for (let i = 0; i < KEYS.length; i++) { const k = KEYS[i]; if (isFinite(s[k])) V[k] = +s[k]; }
    V.nCa = clamp(V.Ca / 1.2, 0.3, 1.8); V.sP = clamp(V.PTH / (V.PTH + 3.5), 0, 1); V.sPt = clamp(V.pthT / (V.pthT + 3.5), 0, 1);
    V.nAbs = clamp(V.absCa / 8.75, 0, 2.5); V.nRes = clamp(V.res / 12.5, 0, 2.5); V.nDep = clamp(V.dep / 12.5, 0, 2.5); V.nU = clamp(V.uCa / 2.5, 0, 3);
    V.nReab = clamp(V.reab, 0, 2); V.nTmP = clamp(V.TmP / 0.11, 0, 2.2); V.nUP = clamp(V.uP / 25, 0, 2.5); V.nHyd = clamp(V.hyd, 0, 2.5); V.nD = clamp(V.D / 100, 0, 2.5);
    V.nTr = clamp(V.trpv6, 0, 2); V.nOC = clamp(V.OC, 0, 3); V.nCT = clamp(V.CT / (V.CT + 5), 0, 1); V.nAP = clamp(V.absP / 25, 0, 2);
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
  // Стойностите се форматират само при промяна на изписаната точност.
  function reading(ctx, key, name, x, digits, unit) {
    const n = Math.round(x * (digits === 2 ? 100 : digits === 1 ? 10 : 1));
    const r = ctx.numbers[key] || (ctx.numbers[key] = {});
    if (r.n !== n) { r.n = n; r.text = TT(name) + " " + fx(x, digits) + " " + unit; }
    return r.text;
  }
  function update(ctx, i, u, dt) {
    if (!ctx.LV) return; const S = readState(ctx), t = (ctx.t += dt);
    if (i !== ctx.si) { setLevel(ctx, i); ctx.si = i; }
    const lv = ctx.LV[LVL[i]];
    if (ctx.zt < 1) { ctx.zt = Math.min(1, ctx.zt + dt / 1.25); const e = 1 - Math.pow(1 - ctx.zt, 3), kz = ctx.z0 + (1 - ctx.z0) * e; lv.g.scale.setScalar(lv.base * kz); lv.g.position.copy(ctx.zF).multiplyScalar(1 - kz); }
    else { lv.g.scale.setScalar(lv.base); lv.g.position.set(0, 0, 0); }
    const L0 = LVL[i];
    if (L0 === "plasma") updPlasma(ctx, S, t);
    else if (L0 === "nerve") updNerve(ctx, S, dt, t);
    else if (L0 === "ptg") updPtg(ctx, S, dt, t); else if (L0 === "casr") updCasr(ctx, S, dt, t); else if (L0 === "bone") updBone(ctx, S, dt, t); else if (L0 === "kid") updKid(ctx, S, dt, t); else updGut(ctx, S, dt, t);
    ctx.labOut.length = 0; ctx.nl = 0; if (ctx.zt < 0.92) return; lv.g.updateMatrixWorld(true);
    const g = lv.g;
    if (L0 === "plasma") {
      const b = ctx.plasma;
      label(ctx, reading(ctx, "total", LB.total, S.tCa, 2, "mmol/L"), g, b.total);
      label(ctx, reading(ctx, "ca", "Ca²⁺", S.Ca, 2, "mmol/L"), g, b.free);
      label(ctx, reading(ctx, "bound", LB.bound, S.tCa - S.Ca, 2, "mmol/L"), g, b.bound);
      label(ctx, reading(ctx, "p", LB.phosphate, S.P, 2, "mmol/L"), g, b.p);
    } else if (L0 === "nerve") {
      const b = ctx.nerve;
      label(ctx, reading(ctx, "ca", "Ca²⁺", S.Ca, 2, "mmol/L"), g, b.ion);
      label(ctx, reading(ctx, "exc", LB.exc, S.exc, 2, "×"), g, b.channel);
      label(ctx, TT(LB.threshold), g, b.th);
      label(ctx, TT(LB.rest), g, b.rest);
    }
    else if (i === 1) { const A = ctx.pA; label(ctx, reading(ctx, "PTH", "PTH", S.PTH, 1, "pmol/L"), g, A.ptg); label(ctx, TT(LB.thy), g, A.thy); label(ctx, TT(LB.ves), g, A.ves); label(ctx, reading(ctx, "CT", LB.ct, S.CT, 1, "pg/mL"), g, A.ct); }
    else if (i === 2) {
      const A = ctx.cA;
      label(ctx, reading(ctx, "occ", "CaSR", ctx.csCount, 0, "/ 5"), g, A.casr);
      label(ctx, reading(ctx, "ca", "Ca²⁺", S.Ca, 2, "mmol/L"), g, A.ca);
      label(ctx, "Gq", g, A.gq);
      label(ctx, reading(ctx, "gran", LB.fusion, Math.min(20, S.pthT / 3.5), 1, "×"), g, A.gran);
    }
    else if (i === 3) { const A = ctx.bnA; label(ctx, TT(LB.oc), g, A.oc); label(ctx, TT(LB.ob), g, A.ob); label(ctx, TT(LB.lac), g, A.lac); if (!ctx.boneFlux.visible || ctx.nmax > 4) label(ctx, "RANKL", g, A.rankl); if (ctx.boneFlux.visible) label(ctx, reading(ctx, "bal", LB.balance, S.bal * 40.08, 0, MG()), g, A.balance);
      else label(ctx, TT(LB.hap), g, A.hap); }
    else if (i === 4) { const A = ctx.kA; label(ctx, reading(ctx, "reab", "TRPV5", S.reab, 2, "×"), g, A.trpv5); label(ctx, TT(LB.calb), g, A.calb); label(ctx, reading(ctx, "tm", "NaPi-IIa", S.TmP, 2, "mmol/min"), g, A.napi); label(ctx, TT(LB.hyd), g, A.hyd); label(ctx, "NCX1", g, A.ncx); }
    else if (i === 5) { const A = ctx.gA; label(ctx, reading(ctx, "tr", "TRPV6", S.trpv6, 2, "×"), g, A.trpv6); label(ctx, TT(LB.calb), g, A.calb); label(ctx, "PMCA1b", g, A.pmca); label(ctx, reading(ctx, "D", LB.d3, S.D, 0, "pmol/L"), g, A.vdr); label(ctx, TT(LB.ent), g, A.ent); }
  }
  const MG = () => " " + TT(L("mg/ден", "mg/day")), BAS = () => TT(L("× норма", "× normal"));
  function stats(ctx, i) {
    const V = ctx.V; if (!V) return [];
    const ca = ["Ca²⁺", fx(V.Ca, 2) + " mmol/L"], pth = ["PTH", fx(V.PTH, 1) + " pmol/L"], d3 = [TT(L("Калцитриол", "Calcitriol")), fx(V.D, 0) + " pmol/L"];
    if (i === 0) return [ca, [TT(L("Общ калций", "Total calcium")), fx(V.tCa, 2) + " mmol/L"], [TT(L("Йонизиран дял", "Ionized fraction")), fx(V.fion * 100, 1) + " %"], [TT(LB.phosphate), fx(V.P, 2) + " mmol/L"]];
    if (i === 1) return [pth, [TT(L("Калцитонин", "Calcitonin")), fx(V.CT, 1) + " pg/mL"], ca];
    if (i === 2) return [ca, [TT(L("Заетост на CaSR", "CaSR occupancy")), fx(V.occ * 100, 0) + " %"], [TT(L("Цел за PTH", "PTH target")), fx(V.pthT, 1) + " pmol/L"], pth];
    if (i === 3) return [[TT(L("Остеокласти", "Osteoclasts")), fx(V.OC, 2) + " " + BAS()], [TT(L("Резорбция", "Resorption")), fx(V.res * 40.08, 0) + MG()], [TT(L("Отлагане", "Formation")), fx(V.dep * 40.08, 0) + MG()], [TT(L("Баланс на костта", "Bone balance")), (V.bal >= 0 ? "+" : "−") + fx(Math.abs(V.bal * 40.08), 0) + MG()]];
    if (i === 4) return [[TT(L("Реабсорбция на Ca²⁺", "Ca²⁺ reabsorption")), fx(V.reab, 2) + " " + BAS()], [TT(L("Ca²⁺ в урината", "Urine Ca²⁺")), fx(V.uCa * 40.08, 0) + MG()], [TT(L("Фосфат в урината", "Urine phosphate")), fx(V.uP, 1) + " " + TT(L("mmol/ден", "mmol/day"))], [TT(L("1α-хидроксилаза", "1α-hydroxylase")), fx(V.hyd, 2) + " " + BAS()]];
    if (i === 5) return [d3, [TT(L("Всмукване", "Absorption")), fx(V.fabs, 0) + " %"], [TT(L("Ca²⁺ от червото", "Ca²⁺ from the gut")), fx(V.absCa * 40.08, 0) + MG()]];
    return [ca, [TT(LB.exc), fx(V.exc, 2) + " " + BAS()]];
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
      const G = ctx.G; if (!G) return; const seen = new Set();
      G.scene.traverse(o => { if (o.geometry && !seen.has(o.geometry)) { seen.add(o.geometry); o.geometry.dispose(); } if (o.material) (Array.isArray(o.material) ? o.material : [o.material]).forEach(m => { if (seen.has(m)) return; seen.add(m); ["map", "bumpMap", "normalMap", "roughnessMap", "aoMap"].forEach(k => { if (m[k] && !seen.has(m[k])) { seen.add(m[k]); m[k].dispose(); } }); m.dispose(); }); });
      if (G.scene.environment) { G.scene.environment.dispose(); G.scene.environment = null; if (G.ren) G.ren._env = null; }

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
