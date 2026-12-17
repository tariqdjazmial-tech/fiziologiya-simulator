/* ===== calcium: 3D — калциева и фосфатна хомеостаза (PTH, калцитриол, калцитонин). САМО рендерира getState(); не смята физиология. =====
   Плазма → паращитовидни жлези → главна клетка → кост → бъбрек → черво → нерв.
   Гранулите показват целта pthT, а хормонът в кръвта — текущата концентрация PTH.
   SEC3D.calcium.mount(wrap, getState) → stop. */
(function () {
  "use strict";
  const ID = "calcium";
  let resumeStage = -1;
  // Тази тема има PDB изгледи. Използваме общия превключвател и запазения избор.
  if (typeof MK !== "undefined" && MK.SWT && !MK.SWT.includes(ID)) MK.SWT.push(ID);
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
    ent: 0x9a5f6a, nuc: 0x5a3d5c, thy: 0xbe605e, art: 0xa3222c, vein: 0x5a1c3a
  };
  const hx = c => "#" + c.toString(16).padStart(6, "0");

  // ---------- текстове ----------
  const TX = {
    title: L("Калций и фосфат: PTH, калцитриол, калцитонин", "Calcium and phosphate: PTH, calcitriol, calcitonin"),
    intro: L("Проследете свободния Ca²⁺ от плазмата до CaSR и нервната мембрана. Белтъците и йоните са уголемени. Шия по „Thyroid in the neck“ (sophiewolfson, CC BY). Структури от PDB за албумин, Naᵥ, CaSR, Gq (по Gs), NCX1 и SERCA (вместо PMCA).",
      "Follow free Ca²⁺ from plasma to CaSR and the nerve membrane. Proteins and ions are enlarged. Neck adapted from “Thyroid in the neck” (sophiewolfson, CC BY). PDB structures for albumin, Naᵥ, CaSR, Gq (based on Gs), NCX1 and SERCA (standing in for PMCA)."),
    introS: L("Проследете свободния Ca²⁺ от плазмата до CaSR и нервната мембрана. Белтъците и йоните са схематични и уголемени. Шия по „Thyroid in the neck“ (sophiewolfson, CC BY).",
      "Follow free Ca²⁺ from plasma to CaSR and the nerve membrane. Proteins and ions are schematic and enlarged. Neck adapted from “Thyroid in the neck” (sophiewolfson, CC BY).")
  };
  const SD = [
    ["Свободен и свързан калций в плазмата", "Free and bound calcium in plasma", "Плазма", "Plasma", "1", "Лентата показва <b>общия калций</b>. Вляво е свободният Ca²⁺, вдясно е калцият върху албумина и в комплекси. Всяка частица означава 0,05 mmol/L. Повишете pH или добавете цитрат. Свободният Ca²⁺ спада, преди да се промени общият калций.", "The bar shows <b>total calcium</b>. Free Ca²⁺ is on the left. Calcium bound to albumin or in complexes is on the right. Each particle represents 0.05 mmol/L. Raise pH or add citrate. Free Ca²⁺ falls before total calcium changes."],
    ["Паращитовидните жлези отделят PTH", "The parathyroid glands secrete PTH", "PTH", "PTH", "2", "Отзад се виждат четирите светли <b>паращитовидни жлези</b>. Сините йони Ca²⁺ достигат до тях с кръвта. При нисък Ca²⁺ повече <b>PTH</b> навлиза във вените. При висок Ca²⁺ C-клетките на щитовидната жлеза отделят повече <b>калцитонин</b>.", "From behind, the four pale <b>parathyroid glands</b> are visible. Blue Ca²⁺ ions reach them in the blood. At low Ca²⁺ more <b>PTH</b> enters the veins. At high Ca²⁺ thyroid C cells release more <b>calcitonin</b>."],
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
    thy: [hx(COL.thy), L("щитовидна жлеза", "thyroid gland"), "box"], ptg: [hx(COL.pth), "PTH"], glands: ["#ffaf9a", L("паращитовидни жлези", "parathyroid glands"), "box"],
    ct: [hx(COL.ct), L("калцитонин (C-клетки)", "calcitonin (C cells)")], ves: [hx(COL.cap), L("кръвоносни съдове", "blood vessels"), "box"], cap: [hx(COL.cap), L("капиляр", "capillary"), "box"],
    casr: [hx(COL.casr), "CaSR", "box"], gq: [hx(COL.gq), "Gq", "box"], gran: [hx(COL.pth), L("гранули с PTH", "PTH granules")], mem: [hx(COL.mem), L("мембрана (липиди)", "membrane (lipids)"), "box"],
    bone2: [hx(COL.bone), L("кост (хидроксиапатит)", "bone (hydroxyapatite)"), "box"], ob: [hx(COL.casr), L("остеобласт / RANKL", "osteoblast / RANKL"), "box"],
    oc: [hx(COL.oc), L("остеокласт", "osteoclast"), "box"], hp: [hx(COL.hp), "H⁺"],
    caK: [hx(COL.ca), "Ca²⁺ / TRPV5, NCX1, PMCA"], phoK: [hx(COL.pho), L("фосфат / NaPi-IIa", "phosphate / NaPi-IIa")], d3K: [hx(COL.d3), L("калцитриол / 1α-хидроксилаза", "calcitriol / 1α-hydroxylase")],
    calb: [hx(COL.calb), L("калбиндин", "calbindin"), "box"], wall: [hx(COL.wall), L("тубулна стена", "tubule wall"), "box"],
    caG: [hx(COL.ca), "Ca²⁺ / TRPV6, PMCA1b"], d3G: [hx(COL.d3), L("калцитриол / VDR", "calcitriol / VDR")], ent: [hx(COL.ent), L("ентероцит", "enterocyte"), "box"]
  };
  Object.keys(LR).forEach(k => { const [c, l, sh] = LR[k], i = `<i class="${sh || "dot"}" style="background:${c}"></i>`; if (EN[l]) EN[i + l] = i + EN[l]; });
  const LEGS = [["ca", "bound", "pho", "ves"], ["thy", "glands", "ptg", "ct", "ca", "ves"], ["casr", "ca", "gq", "gran", "mem", "cap"],
    ["bone2", "ob", "oc", "pth", "hp", "ca", "pho"], ["caK", "phoK", "pth", "d3K", "calb", "wall", "cap"], ["caG", "calb", "d3G", "pho", "ent", "cap"], ["ca", "na", "mem", "threshold", "trace"]];
  const legRows = i => LEGS[i].map(k => LR[k]);
  const LB = {
    total: L("Общ Ca", "Total Ca"), bound: L("Свързан Ca", "Bound Ca"), phosphate: L("Фосфат", "Phosphate"),
    rest: L("покой", "rest"), threshold: L("праг", "threshold"),
    fusion: L("Сливания", "Fusions"), exc: L("Възбудимост", "Excitability"),
    thy: L("щитовидна", "thyroid"), ct: L("калцитонин", "calcitonin"),
    d3: L("Калцитриол", "Calcitriol"), balance: L("Баланс", "Balance"), ob: L("остеобласт", "osteoblast"), oc: L("остеокласт", "osteoclast"), lac: L("лакуна H⁺", "H⁺ lacuna"),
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
  function pmat(T, hex, o) { return new T.MeshStandardMaterial(Object.assign({ color: lin(T, hex), roughness: 0.5, metalness: 0, emissive: lin(T, hex), emissiveIntensity: 0.14, envMapIntensity: 0.6 }, o || {})); }
  function pool(T, par, geo, mat, max, ro) {
    const m = new T.InstancedMesh(geo, mat, Math.max(1, max)); m.count = 0; m.frustumCulled = false; m.instanceMatrix.setUsage(T.DynamicDrawUsage); if (ro != null) m.renderOrder = ro; par.add(m);
    return { m, k: 0, max: Math.max(1, max) };
  }
  function put(P, pos, s, q) { if (P.k >= P.max || s <= 0.0001) return; _v.s.set(s, s, s); _m[0].compose(pos, q || _q[5], _v.s); P.m.setMatrixAt(P.k++, _m[0]); }
  function endP(P) { P.m.count = P.k; P.m.instanceMatrix.needsUpdate = true; P.k = 0; }
  function stream(P, paths, n, o) {
    o = o || {}; const R = RNG(o.seed || (n * 7 + paths.length * 13)), ph = new Float32Array(n), j = new Float32Array(n * 3), sp = new Float32Array(n);
    for (let i = 0; i < n; i++) { ph[i] = R(); j[3 * i] = R() * 2 - 1; j[3 * i + 1] = R() * 2 - 1; j[3 * i + 2] = R() * 2 - 1; sp[i] = 0.8 + 0.4 * R(); }
    return { P, paths, n, ph, j, sp, strength: new Float32Array(paths.length).fill(1), amount: -1, acc: 0, jit: o.jit || 0, size: o.size || 1, fade: o.fade == null ? 0.12 : o.fade, spin: o.spin == null ? 1 : o.spin };
  }
  function runS(S, cnt, speed, dt, t, channels) {
    if (!S) return;
    S.acc += dt * speed;
    const count = Math.min(S.n, Math.round(cnt));
    S.amount = S.amount < 0 ? count : S.amount + (count - S.amount) * (1 - Math.exp(-dt * 11));
    if (channels) for (let i = 0; i < S.strength.length; i++) {
      S.strength[i] += ((i < channels.count ? 1 : 0) - S.strength[i]) * (1 - Math.exp(-12 * dt));
    }
    const n = Math.ceil(S.amount), v = _v[1], q = _q[1], e = _v.e, NP = S.paths.length;
    for (let i = 0; i < n; i++) {
      const u = (S.ph[i] + S.acc * S.sp[i]) % 1, pa = S.paths[i % NP]; pathAt(pa, u, v);
      if (S.jit) { const w = Math.sin(u * Math.PI); v.x += S.jit * S.j[3 * i] * w; v.y += S.jit * S.j[3 * i + 1] * w; v.z += S.jit * S.j[3 * i + 2] * w; }
      const f = S.fade > 0 ? Math.min(1, u / S.fade, (1 - u) / S.fade) : 1;
      e.set(S.j[3 * i] * 3 + t * S.spin * S.j[3 * i + 1], S.j[3 * i + 1] * 3 + t * S.spin * 0.7, S.j[3 * i + 2] * 3); q.setFromEuler(e);
      put(S.P, v, S.size * f * S.strength[i % NP] * Math.min(1, S.amount - i), q);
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
  function ld(ctx, T, url) {
    return MK.loadMesh(T, url).then(source => {
      if (ctx.dead) return null;
      const geo = source.clone();
      // Тези локални PDB повърхности са с обърната намотка. Анатомичните
      // мрежи от nk_* вече са ориентирани правилно.
      if (url.startsWith("m/mol/")) {
        const a = geo.index.array;
        for (let i = 0; i < a.length; i += 3) {
          const b = a[i + 1]; a[i + 1] = a[i + 2]; a[i + 2] = b;
        }
        geo.computeVertexNormals();
      }
      return geo;
    });
  }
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
    const pa = mkPath(T, pts, 60), mesh = tube(T, pts, r, 56, ctx.low ? 14 : 20);
    const p = mesh.attributes.position, uv = mesh.attributes.uv;
    for (let i = 0; i < p.count; i++) {
      const u = uv.getX(i), v = uv.getY(i) * Math.PI * 2;
      const d = r * (0.048 * Math.sin(16 * u + 3 * v) + 0.025 * Math.cos(33 * u - 4 * v));
      p.setY(i, p.getY(i) + d * Math.cos(v)); p.setZ(i, p.getZ(i) + d * Math.sin(v));
    }
    mesh.computeVertexNormals();
    const mat = shellMat(T, 0xa33544, op || 0.16, { map: grainTex(T, "#cf939c", 64, [4, 1]), roughness: 0.56 }, ctx.real);
    const m = new T.Mesh(mesh, mat); m.renderOrder = 3; par.add(m);
    return { pa, r, nR: nR || 0 };
  }
  function runRBC(P, ves, acc, sz) {
    const v = _v[1], q = _q[1], a = _v[2], b = _v[3];
    for (let ci = 0; ci < ves.length; ci++) { const c = ves[ci]; for (let r = 0; r < c.nR; r++) { const u = (r / c.nR + acc + ci * 0.137) % 1; pathAt(c.pa, Math.min(1, u + 0.01), a); pathAt(c.pa, u, v); b.subVectors(a, v).normalize(); q.setFromUnitVectors(_v[4].set(0, 1, 0), b);
      q.multiply(_q[2].setFromAxisAngle(_v[4].set(0, 0, 1), 0.56 * Math.sin(r * 5.2 + u * 9)));
      v.x += 0.12 * c.r * Math.sin(r * 2.3); v.z += 0.18 * c.r * Math.cos(r * 1.7); put(P, v, sz * Math.min(1, u / 0.04, (1 - u) / 0.04), q); } }
  }
  // CC BY кредит: само моделите от текущото ниво
  function orgCredit(ctx, lv) {
    const ids = (ctx.org && ctx.org[lv]) || [], wrap = ctx.G && ctx.G.cv.parentElement; if (!wrap) return;
    if (ids.length && window.ORG && ORG.credit) { try { ORG.credit(wrap, ids); } catch (e) { /* без надпис */ } }
    const cr = wrap.querySelector(".credit3d.org"); if (cr) {
      // Долу вдясно остава свободно място за избора на режим.
      cr.style.cssText = "left:8px;right:auto;top:auto;bottom:6px;max-width:68%;font-size:10px";
      cr.style.display = ids.length ? "" : "none";
    }
  }
  function orgUse(ctx, lv, id) { ctx.org = ctx.org || {}; const a = ctx.org[lv] = ctx.org[lv] || []; if (a.indexOf(id) < 0) a.push(id); if (ctx.si >= 0 && LVL[ctx.si] === lv) orgCredit(ctx, lv); }
  // Локалните GLB са вече олекотени и имат цветова и нормална карта.
  // Променяме само копията, тъй като ORG споделя изходните мрежи.
  function anatomy(ctx, level, id, buildMesh) {
    ORG.load(id, { clearcoat: ctx.low ? 0 : 0.62, env: 0.56 }).then(model => {
      if (ctx.dead) { model.userData.dispose(); return; }
      buildMesh(model);
      orgUse(ctx, level, id);
    }).catch(e => { if (!ctx.dead) console.warn("calcium:", id, e.message); });
  }
  function tissue(ctx, source, color, side) {
    const m = source.material;
    return physMat(ctx.T, color, { map: m.map, normalMap: ctx.real ? m.normalMap : null, normalScale: new ctx.T.Vector2(0.46, 0.46),
      roughness: 0.7, side: side || ctx.T.FrontSide, clearcoat: ctx.low ? 0 : 0.55,
      clearcoatRoughness: 0.25, envMapIntensity: 0.52 }, ctx.real);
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
  // =====================================================================================
  // 1. Надлъжен разрез на съд. Една частица означава 0,05 mmol/L.
  // Йонизираният и останалият Ca се броят от един общ запас.
  function buildPlasma(ctx, T, G) {
    const g = lvl(ctx, G, "plasma"), b = ctx.plasma = {};
    anatomy(ctx, "plasma", "hemo_artery", model => {
      const source = model.getObjectByName("geometry_0");
      const wall = source.geometry.clone(), p = wall.attributes.position;
      // Запазваме среза на трите слоя. Разтваряме лумена за наблюдение на плазмата.
      for (let i = 0; i < p.count; i++) {
        const x = p.getX(i), y = p.getY(i), z = p.getZ(i), r = Math.hypot(y, z);
        const k = (2.92 + 0.72 * (r - 1) + 0.08 * Math.sin(5 * x + y)) / r;
        p.setXYZ(i, x * 7.1, y * k + 0.18 * Math.cos(4 * x), z * k * 0.9);
      }
      wall.computeVertexNormals();
      g.add(new T.Mesh(wall, tissue(ctx, source, 0xc7a0b1, T.DoubleSide)));
    });
    b.rbc = pool(T, g, molGeo(T, "rbc"), rbcMat(T, ctx.real), 6);
    // При горните граници на модела (5 и 6 mmol/L) и стъпка 0,05 mmol/L.
    b.ca = pool(T, g, sph(T, 0.19, 0, 0, 0, ctx.low ? 10 : 16), pmat(T, COL.ca), 100);
    b.pho = pool(T, g, molGeo(T, "pho"), pmat(T, COL.pho), 120);
    // Един носител за четири маркера на свързания дял.
    b.sites = pool(T, g, lumpy(T, 0.7, 0, 0, 0, 3, 1.27, 0.76, 0.62, 0.15), physMat(T, COL.bound, { roughness: 0.66 }, ctx.real), 25);
    if (ctx.real) ld(ctx, T, "m/mol/alb_x.txt").then(geo => {
      if (!geo) return;
      normMol(T, geo, 1.84); geo.rotateY(1.5); geo.scale(1, 0.91, 0.65);
      b.sites.m.geometry.dispose(); b.sites.m.geometry = geo;
    });
    b.offsets = Array.from({ length: b.ca.max }, () => new T.Vector3());
    b.start = true;
    b.parts = [COL.ca, COL.bound].map(c => {
      const m = new T.Mesh(new T.BoxGeometry(1, 0.23, 0.22), pmat(T, c));
      g.add(m); return m;
    });
    b.total = new T.Vector3(0, 4.96, 0);
    b.free = new T.Vector3(-3.35, 2.65, 0.5);
    b.bound = new T.Vector3(3.35, 2.65, 0.5);
    b.p = new T.Vector3(0, -4.23, 0.5);
  }
  function updPlasma(ctx, S, dt, t) {
    const b = ctx.plasma, v = _v[0], q = _q[0], free = Math.round(S.Ca * 20), bound = Math.round(S.tCa * 20) - free;
    const width = Math.min(14, 4.5 * S.tCa), split = width * S.fion;
    b.parts[0].scale.x = split; b.parts[1].scale.x = width - split;
    b.parts[0].position.set((split - width) / 2, 4.16, 0);
    b.parts[1].position.set(split / 2, 4.16, 0);
    for (let i = 0; i < 6; i++) {
      const u = (i / 6 + t * 0.058) % 1;
      q.setFromEuler(_v.e.set(1.12, 0.2, 0.7 * Math.sin(t * 0.6 + i)));
      put(b.rbc, v.set(10.8 * u - 5.4, 0.94 * Math.sin(i * 4 + t * 0.5), -1.44), Math.min(0.78, 10 * u, 10 - 10 * u), q);
    }
    const ease = b.start ? 1 : 1 - Math.exp(-dt * 9);
    b.start = false;
    for (let i = 0; i < free; i++) {
      const x = -5.04 + i % 6 * 0.85, y = 1.7 - Math.floor(i / 6) * 3.65 / Math.ceil(free / 6);
      v.set(x + 0.32 * Math.cos(t + i * 5), y + 0.28 * Math.sin(t + i * 2), 0.38 * Math.cos(i + t));
      put(b.ca, b.offsets[i].lerp(v, ease), 0.86);
    }
    const groups = Math.ceil(bound / 4);
    for (let i = 0; i < groups; i++) {
      const x = 0.99 + i % 3 * 1.94 + 0.15 * Math.cos(i + t), y = 1.93 - (Math.floor(i / 3) + 0.5) * 3.52 / Math.ceil(groups / 3);
      const z = 0.23 * Math.sin(i * 3 + t);
      q.setFromEuler(_v.e.set(0.24 * Math.cos(t + i), 0.33 * Math.sin(t + i), 0.24 * Math.cos(i + t)));
      put(b.sites, v.set(x, y, z), 1, q);
      for (let j = 0; j < 4 && 4 * i + j < bound; j++) {
        v.set(j % 2 ? 0.32 : -0.32, j < 2 ? 0.23 : -0.23, 0.42).applyQuaternion(q);
        v.x += x; v.y += y; v.z += z;
        put(b.ca, b.offsets[free + bound - 1 - (4 * i + j)].lerp(v, ease), 0.86);
      }
    }
    const n = Math.min(b.pho.max, Math.round(S.P * 20));
    for (let i = 0; i < n; i++) {
      const u = (i / n + t * 0.04) % 1;
      q.setFromEuler(_v.e.set(i, t, 3 * u));
      put(b.pho, v.set(10.74 * u - 5.37, -2.18 + 0.18 * Math.cos(i * 2 + t), 0.4), 0.48 * Math.min(1, u * 20, 20 - u * 20), q);
    }
    endP(b.ca); endP(b.sites); endP(b.pho); endP(b.rbc);
  }

  // 7. Разрез на нервна мембрана, 1 ед. = 1 nm. Извънклетъчната страна е горе.
  function buildNerve(ctx, T, G) {
    const g = lvl(ctx, G, "nerve"), b = ctx.nerve = { phase: 0 };
    const low = ctx.low;
    for (const side of [-1, 1]) {
      const leaf = S1K.membrane(T, { w: 6.5, d: 6.8, z0: -3.45, sp: low ? 0.94 : 0.84 });
      leaf.position.set(side * 7.09, 2.04, 0); g.add(leaf);
    }
    // Предната половина на канала липсва, за да се вижда луменът.
    // Изместване на цитозолния край чрез морф-мишена, без смяна на мрежата.
    const mount = geo => {
      const p = geo.attributes.position, target = p.clone();
      for (let i = 0; i < p.count; i++) {
        const x = p.getX(i), y = p.getY(i), z = p.getZ(i);
        const a = Math.hypot(x, z);
        const gate = sstep(2.9, 0.4, a) * sstep(0.45, -1.1, y);
        target.setX(i, x + Math.sign(x) * 0.94 * gate);
      }
      geo.morphAttributes.position = [target];
      const m = molM(T, ctx.real, { side: T.DoubleSide, morphTargets: true });
      b.gate = new T.Mesh(geo, m); b.gate.position.y = 2.04;
      g.add(b.gate);
    };
    if (ctx.real) ld(ctx, T, "m/mol/cm_nav_x.txt").then(geo => {
      if (!geo) return;
      const p = geo.attributes.position, idx = geo.index.array, faces = [];
      const c = new Float32Array(3 * p.count), base = lin(T, 0xa16256), ion = lin(T, COL.na);
      for (let i = 0; i < p.count; i++) {
        const x = p.getX(i), z = p.getZ(i), r = Math.hypot(x, z);
        const f = 1 - sstep(0.82, 3.75, r);
        const color = base.clone().lerp(ion, f).multiplyScalar(0.5 + 0.13 * Math.sin(3.2 * x + 1.9 * p.getY(i) + z)); /* наситено оранжево, не златисто */
        color.toArray(c, i * 3);
      }
      for (let i = 0; i < idx.length; i += 3) {
        const a = idx[i], d = idx[i + 1], e = idx[i + 2];
        if (p.getZ(a) + p.getZ(d) + p.getZ(e) < 0.15) faces.push(a, d, e);
      }
      geo.setIndex(faces); geo.setAttribute("color", new T.BufferAttribute(c, 3)); geo.computeVertexNormals(); mount(geo);
    });
    else {
      const halves = [];
      for (const s of [-1, 1]) for (let i = 0; i < 8; i++) {
        const x = 0.62 + i % 4 * 1.04, z = -Math.floor(i / 4) * 1.4;
        const mesh = MK.helix(T, new T.Vector3(x * s, -2.9 + Math.sin(i) * 0.4, z), new T.Vector3((x + 0.52) * s, 2.52 + 0.4 * Math.cos(i), z - 0.38),
          { rad: 0.34, pitch: 0.54, tube: 0.21, color: COL.na });
        halves.push(mesh.geometry); mesh.material.dispose();
      }
      mount(paintGeo(T, merge(T, halves), COL.na));
    }
    b.ca = pool(T, g, sph(T, 0.29, 0, 0, 0, 12), pmat(T, COL.ca), 22);
    b.na = pool(T, g, sph(T, 0.21, 0, 0, 0, 10), pmat(T, COL.na, { toneMapped: false }), 24);
    const sc = scaleBar(T, 2, "2 nm", 0.52); if (sc) { sc.position.set(-9.3, -1.28, 0); g.add(sc); }
    // Осцилоскоп в относителни единици. Линията и прагът се преизползват.
    const ink = c => new T.MeshBasicMaterial({ color: lin(T, c), side: T.DoubleSide, toneMapped: false });
    const dash = [];
    for (let i = 0; i < 26; i++) dash.push(new T.BoxGeometry(0.38, 0.085, 0.04).translate(-6.3 + i * 0.6, 0, 0));
    b.threshold = new T.Mesh(merge(T, dash), ink(COL.pho)); g.add(b.threshold);
    const geo = new T.PlaneGeometry(15.6, 0.12, low ? 150 : 240, 1);
    geo.translate(1.2, 0, 0); b.trace = geo.attributes.position; b.trace.setUsage(T.DynamicDrawUsage);
    const wave = new T.Mesh(geo, ink(COL.trace)); wave.frustumCulled = false; g.add(wave);
    b.ion = new T.Vector3(0, 7.61, 0);
    b.channel = new T.Vector3(7.3, 2.2, 0.6);
    b.th = new T.Vector3(-8.3, 0, 0);
    b.rest = new T.Vector3(-8.3, -7.06, 0);
  }
  function updNerve(ctx, S, dt, t) {
    const b = ctx.nerve, v = _v[0], n = clamp(Math.round(20 * (S.Ca - 0.7)), 0, 22);
    for (let i = 0; i < n; i++) {
      const x = (i % 2 ? 1 : -1) * (4.84 + Math.floor(i / 2) * 5.25 / Math.ceil(n / 2));
      put(b.ca, v.set(x, 4.67 + 0.18 * Math.sin(t + i), 0.1), 1);
    }
    endP(b.ca);
    // Същият ориентир за свръхвъзбудимост като в предишната сцена.
    // Няма модел на Vm или честота в Hz. exc управлява само рисунката.
    const drive = clamp((S.exc - 1.4) * 2, 0, 1), cycles = drive > 0 ? 1.25 + drive * 3 : 0;
    b.phase = (b.phase + dt * (cycles ? cycles * 0.3 : 0.44)) % 1;
    const open = cycles ? sstep(0, 0.055, b.phase) * (1 - sstep(0.14, 0.24, b.phase)) : 0;
    if (b.gate) b.gate.morphTargetInfluences[0] = open;
    for (let j = 0; j < 8; j++) {
      put(b.na, v.set((j % 2 ? 1 : -1) * (0.48 + (j >> 1) * 0.82), 6.03 + 0.36 * Math.sin(j * 1.5 + t), -0.7), 1);
      const f = (b.phase - j * 0.012) * 6;
      if (cycles && f > 0 && f < 1) put(b.na, v.set(0, 6.15 - 9.4 * f, 0.68), Math.min(1.44, f * 14, 10 - f * 10));
    }
    endP(b.na);
    b.threshold.position.y = -7.06 + clamp(4.45 - S.exc * 2.1, 0.5, 3.62);
    b.th.y = Math.max(-5.05, b.threshold.position.y);
    const N = b.trace.count / 2;
    for (let i = 0; i < N; i++) {
      const u = i / (N - 1), a = (b.phase + (1 - u) * (5 - cycles)) % 1;
      const p = (b.phase + 5 - (1 - u) * cycles) % 1;
      const spike = cycles ? 3.72 * sstep(0, 0.075, p) * (1 - sstep(0.075, 0.2, p)) - 0.56 * sstep(0.16, 0.24, p) * (1 - sstep(0.24, 0.39, p)) : 0;
      const y = -7.06 + spike + 0.09 * Math.sin(a * Math.PI * 2);
      // Ширина по нормалата на кривата и при стръмната част на импулса.
      const slope = i ? (y - b.lastY) * (N - 1) / 15.6 : 0;
      const half = Math.min(0.4, 0.062 * Math.hypot(1, slope));
      b.lastY = y;
      b.trace.setY(i, y + half); b.trace.setY(i + N, y - half);
    }
    b.trace.needsUpdate = true;
  }

  // =====================================================================================
  function fiberTex(T) {
    const t = canvasTex(T, 128, 256, (c, w, h) => { c.fillStyle = "#94505a"; c.fillRect(0, 0, w, h); const R0 = RNG(77);
      for (let k = 0; k < 120; k++) { const x0 = R0() * w, dk = R0() < 0.55, ph = R0() * 6.283, cyc = 1 + ((R0() * 2) | 0), wide = k < 45; c.lineWidth = wide ? 4 + R0() * 7 : 0.8 + R0() * 1.6;
        c.strokeStyle = dk ? `rgba(62,20,30,${(wide ? 0.05 : 0.05) + 0.08 * R0()})` : `rgba(205,140,150,${0.03 + 0.06 * R0()})`;
        [-w, 0, w].forEach(dx => { c.beginPath(); for (let y = 0; y <= h; y += 16) { const x = x0 + dx + 2.4 * Math.sin(y * 0.02454 * cyc + ph); y ? c.lineTo(x, y) : c.moveTo(x, y); } c.stroke(); }); }
      for (let k = 0; k < 420; k++) { c.fillStyle = `rgba(60,20,30,${0.04 + 0.08 * R0()})`; c.beginPath(); c.arc(R0() * w, R0() * h, 0.6 + R0() * 1.8, 0, 6.283); c.fill(); } }, [3, 2]);
    t.encoding = T.sRGBEncoding; return t;
  }
  // 2. Заден изглед. 1 ед. = 1 cm. Големите съдове са отведени встрани.
  function buildPtg(ctx, T, G) {
    const g = lvl(ctx, G, "ptg"), neck = new T.Group();
    neck.rotation.y = Math.PI; g.add(neck);
    const V = (x, y, z) => new T.Vector3(x, y, z);
    const glands = [V(-1.30, -0.36, -0.87), V(1.15, -0.43, -1.14), V(-1.29, -1.73, -0.01), V(1.09, -1.80, -0.49)];
    // Разкриваме задната повърхност на долните полюси. Запазваме
    // индивидуалната форма и ориентацията на четирите мрежи от препарата.
    const centers = glands.map((c, i) => V(c.x, c.y, c.z - (i < 2 ? 0.14 : 0.24)));

    anatomy(ctx, "ptg", "hpaxis_thy", model => {
      const thy = model.getObjectByName("thyroid");
      ctx.thM = tissue(ctx, thy, COL.thy, T.DoubleSide);
      ctx.thM.normalScale.setScalar(0.24);
      ctx.thM.roughness = 0.55;
      const geo = thy.geometry.clone(), pos = geo.attributes.position;
      const ao = new Float32Array(3 * pos.count);
      for (let i = 0; i < pos.count; i++) {
        const v = _v[0].fromBufferAttribute(pos, i);
        let f = 1;
        for (const c of centers) f *= 0.44 + 0.56 * sstep(0.18, 0.44, v.distanceTo(c));
        ao.fill(f, 3 * i, 3 * i + 3);
      }
      geo.setAttribute("color", new T.BufferAttribute(ao, 3)); ctx.thM.vertexColors = true;
      const gland = new T.Mesh(geo, ctx.thM);
      neck.add(gland);
      // Малки разклонения по капсулата. Пресичането се търси веднъж
      // в локалните координати на GLB, преди завъртането на цялата група.
      const ray = new T.Raycaster(V(0, 0, -3), V(0, 0, 1)), vessels = [];
      const branch = (sign, points, radius) => {
        const surface = [];
        for (const pt of points) {
          ray.ray.origin.set(sign * pt[0], pt[1], -3);
          const hit = ray.intersectObject(gland)[0];
          if (hit && hit.point.z < 0.68) surface.push(hit.point);
        }
        if (surface.length < 3) return;
        vessels.push(tube(T, surface, radius, 24, 6));
      };
      if (ctx.real) for (const side of [-1, 1]) {
        branch(side, [[1.37,-0.38],[1.46,-0.55],[1.43,-0.78],[1.47,-0.94],[1.44,-1.12],[1.51,-1.32],[1.46,-1.52],[1.34,-1.68]],0.022);
        branch(side, [[1.47,-0.94],[1.64,-1.03],[1.73,-1.19],[1.84,-1.26]],0.013);
        branch(side, [[1.43,-0.78],[1.26,-0.83],[1.19,-0.94],[1.1,-1.16]],0.014);
        branch(side, [[1.31,-0.36],[1.38,-0.22],[1.35,-0.05],[1.41,0.14],[1.38,0.35],[1.46,0.46]],0.019);
        branch(side, [[1.35,-0.05],[1.56,0.03],[1.66,0.19],[1.79,0.25]],0.012);
        branch(side, [[1.28,-1.7],[1.42,-1.83],[1.49,-2.02],[1.57,-2.09]],0.014);
      }
      if (vessels.length) neck.add(new T.Mesh(merge(T, vessels), physMat(T, 0x861926, { roughness: 0.46 }, ctx.real)));
      ld(ctx, T, "m/nk_ptg.txt").then(pg => {
        if (!pg) return;
        const p = pg.attributes.position, uv = new Float32Array(2 * p.count);
        for (let i = 0; i < p.count; i++) {
          const v = _v[0].fromBufferAttribute(p, i);
          const j = (v.y < -1 ? 2 : 0) + (v.x > 0 ? 1 : 0);
          v.sub(glands[j]).multiplyScalar(1.43).add(centers[j]);
          p.setXYZ(i, v.x, v.y, v.z);
          uv[i * 2] = 0.25 + 0.12 * v.x + 0.035 * v.z; uv[i * 2 + 1] = 0.48 + 0.19 * v.y;
        }
        pg.setAttribute("uv", new T.BufferAttribute(uv, 2)); pg.computeVertexNormals();
        ctx.ptM = tissue(ctx, thy, 0xf7957e, T.DoubleSide);
        ctx.ptM.emissive = lin(T, COL.pth);
        neck.add(new T.Mesh(pg, ctx.ptM));
      });
    });
    const fiber = fiberTex(T);
    ld(ctx, T, "m/nk_vein.txt").then(geo => {
        if (!geo) return;
        const p = geo.attributes.position, uv = new Float32Array(p.count * 2);
        const tint = new Float32Array(p.count * 3);
        for (let i = 0; i < p.count; i++) {
          const x = p.getX(i), y = p.getY(i), z = p.getZ(i);
          tint.fill(0.9 * sstep(-3.45, -2.03, y) * sstep(1.45, 0.35, y), 3 * i, 3 * i + 3);
          uv[2 * i] = 0.18 * (x + 0.52 * z); uv[2 * i + 1] = y * 0.14;
          p.setXYZ(i, x + Math.sign(x) * 0.83, y, z + 0.23);
        }
        geo.setAttribute("uv", new T.BufferAttribute(uv, 2)); geo.setAttribute("color", new T.BufferAttribute(tint, 3));
        const m = physMat(T, 0xb7798f,
          { map: fiber, bumpMap: fiber, bumpScale: 0.03, roughness: 0.64, vertexColors: true, transparent: true }, ctx.real);
        // Избледняване само на срезовете извън оперативното поле.
        m.onBeforeCompile = sh => { sh.fragmentShader = sh.fragmentShader.replace("#include <dithering_fragment>",
          "#include <dithering_fragment>\n gl_FragColor.a *= smoothstep(0.03,0.55,vColor.r);"); };
        neck.add(new T.Mesh(geo, m));
    });
    const inflow = [], out = [], ct = [];
    centers.forEach((c, i) => {
      const s = Math.sign(c.x), y = c.y, z = c.z;
      inflow.push([V(s * 2.18, -3.12, -0.28), V(s * 2.29, -2.28, -0.73),
        V(s * 2.13, y - 0.27, -1.13), V(s * 1.74, y - 0.16, z - 0.22), c]);
      out.push([c, V(s * 1.65, y + 0.13, z - 0.21), V(s * 2.2, y + 0.11, -1.05),
        V(s * 2.88, y - 0.32, -0.31), V(s * 2.97, -2.44, -0.37), V(s * 3.01, -3.22, -0.12)]);
      if (i < 2) ct.push([V(s * 1.32, 0.47, 0.04), V(s * 1.95, 0.32, -0.99), V(s * 2.78, -0.13, -0.14),
        V(s * 2.92, -1.8, -0.93), V(s * 2.96, -3.22, -0.23)]);
    });
    [inflow, out, ct].forEach((paths, j) => {
      const branches = paths.map(p => {
        const branch = tube(T, j === 0 ? p : p.slice(0, j === 1 ? 4 : 3), j ? 0.048 : 0.042, 35, 8);
        const a = branch.attributes.position;
        for (let i = 0; i < a.count; i++) {
          const u = branch.attributes.uv.getX(i);
          const factor = Math.sin(u * Math.PI);
          a.setY(i, a.getY(i) + 0.043 * factor * Math.sin(16 * u + j));
          a.setZ(i, a.getZ(i) + 0.04 * factor * Math.sin(12 * u));
        }
        branch.computeVertexNormals(); return branch;
      });
      neck.add(new T.Mesh(merge(T, branches), physMat(T, j ? COL.vein : COL.art, { roughness: 0.58 }, ctx.real)));
    });
    const flow = (paths, name, hex, size, n) => {
      const particles = pool(T, neck, molGeo(T, name), pmat(T, hex, { emissiveIntensity: 0.47 }), n);
      return stream(particles, paths.map(p => mkPath(T, p, 42)), n, { size, jit: 0.03, seed: n, fade: 0.065 });
    };
    ctx.pS = { ca: flow(inflow, "x", COL.ca, 0.14, 48), pth: flow(out, "pth", COL.pth, 0.199, 72), ct: flow(ct, "x", COL.ct, 0.18, 34) };
    const sc = scaleBar(T, 1, "1 cm", 0.22); if (sc) { sc.position.set(-0.48, -3.29, 0.01); g.add(sc); }
    ctx.pA = { thy: V(1.65, 1.27, 0.6), ptg: V(-2.34, 1.15, 1.04), ves: V(-2.68, -2.77, 1.03), ct: V(2.86, -2.77, 1.02) };
  }
  function updPtg(ctx, S, dt, t) {
    const f = ctx.pS;
    runS(f.ca, 20 * S.nCa, 0.28, dt, t);
    runS(f.pth, 70 * S.sP * S.sP, 0.12 + 0.24 * S.sPt, dt, t);
    runS(f.ct, 32 * S.nCT, 0.18, dt, t);
    if (ctx.ptM) ctx.ptM.emissiveIntensity = S.sPt * (0.29 + 0.19 * Math.sin(t * 4));
    endP(f.ca.P); endP(f.pth.P); endP(f.ct.P);
  }

  // =====================================================================================
  // НИВО 3: ГЛАВНА КЛЕТКА (1 ед. = 1 µm; задната половина; отгоре капиляр). CaSR и Gq: 1 ед. = 10 nm (уголемени ×100)
  // =====================================================================================
  const CELL_COLOR = { cyto: 0xca8890, nucleus: 0x8d627f, er: 0xb17476, dots: 0x754359, mito: 0xae4956, golgi: 0xdf9389 };
  const BAX = 7.2, BAY = 5.6, BAZ = 5.2, KS = 0.107;
  const bArc = (T, a, dz) => slot(T, [BAX * Math.cos(a), BAY * Math.sin(a), dz || 0.25], [Math.cos(a) / BAX, Math.sin(a) / BAY, 0]);
  // схематичен CaSR (nm, мембраната при y = 0): 7TM + богат на цистеин домен; VFT — два лоба (LB1, LB2) около цепнатина
  function casrSch(T) {
    const tm = s => merge(T, [lumpy(T, 1, s * 2.3, 0, 0, 5 + s, 2.0, 2.9, 2.0, 0.1, 16), lumpy(T, 1, s * 2.1, 4.6, 0.2, 7 + s, 1.0, 1.9, 1.0, 0.12, 10)]);
    const vft = s => merge(T, [lumpy(T, 1, s * 2.9, 12.1, 0, 9 + s, 2.6, 1.9, 2.4, 0.13, 16), lumpy(T, 1, s * 2.5, 8.7, 0.1, 11 + s, 2.3, 1.8, 2.2, 0.13, 16)]);
    return { tA: tm(-1), tB: tm(1), vA: vft(-1), vB: vft(1), hA: [-2.5, 6.8, 0], hB: [2.5, 6.8, 0] };
  }
  function buildCasr(ctx, T, G) {
    const g = lvl(ctx, G, "casr"), real = ctx.real, lo = ctx.low, R = RNG(31), V = (x, y, z) => new T.Vector3(x, y, z);
    const NC = [-1.8, -0.45, -0.6];
    anatomy(ctx, "casr", "hpaxis_cell", model => {
      model.traverse(m => {
        if (!m.isMesh) return;
        m.material = tissue(ctx, m, CELL_COLOR[m.name], T.DoubleSide);
      });
      model.scale.set(7.66, 6.23, 5.55); model.position.z = -0.05;
      g.add(model);
    });
    // CaSR димери по горната дъга (към капиляра); Gq под единия протомер
    const AR = [0.29, 0.395, 0.5, 0.605, 0.71], sl = AR.map(f => bArc(T, f * Math.PI, 0.3)), sch = casrSch(T);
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
    ctx.cVes = [vessel(ctx, T, g, [[-13, BAY + 3.9, -2.6], [-4, BAY + 3.45, -2.2], [4, BAY + 3.75, -2.0], [13, BAY + 4.0, -2.6]], 1.68, lo ? 7 : 9, 0.2)];
    const NGr = lo ? 36 : 60; ctx.gr = [];
    for (let tr = 0; ctx.gr.length < NGr && tr < 3000; tr++) { const x = (R() * 2 - 1) * BAX * 0.85, y = (R() * 2 - 1) * BAY * 0.85, z = 0.24 + R() * 0.28; if ((x * x) / (BAX * BAX) + (y * y) / (BAY * BAY) + (z * z) / (BAZ * BAZ) > 0.72) continue;
      if (Math.hypot(x - NC[0], (y - NC[1]) / 0.9) < 2.8) continue; ctx.gr.push([x, y, z]); }
    ctx.grCore = pool(T, g, new T.SphereGeometry(0.21, 10, 8), physMat(T, 0x591474, { roughness: 0.4, emissive: lin(T, COL.pth), emissiveIntensity: 0.42 }, real), NGr + 12, 1);
    ctx.grHalo = pool(T, g, new T.SphereGeometry(0.28, 14, 10), physMat(T, 0xb7a3c4, { roughness: 0.3, transparent: true, opacity: 0.3, depthWrite: false }, real), NGr + 12, 2);
    const fs = [0.342, 0.447, 0.552, 0.657].map(f => bArc(T, f * Math.PI, 0.2)); ctx.fus = fs.map(s => s.p.clone().addScaledVector(s.n, -0.42));
    ctx.fusionPhase = 0.89;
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
    ctx.cA = { casr: V(5.35, 6.39, 0), ca: V(-4.8, 6.64, 0), gq: V(-1.18, 3.88, 0.5), gran: V(2.5, 1.54, 0.8) };
  }
  function updCasr(ctx, S, dt, t) {
    const lo = ctx.low, k = lo ? 0.6 : 1, P = ctx.cp, v = _v[2]; ctx.cAcc += dt * 0.05;
    runRBC(P.rbc, ctx.cVes, ctx.cAcc, 1.23);
    runS(ctx.cS.ca, 46 * clamp(S.nCa, 0.2, 1.4) * k, 0.1, dt, t);
    ctx.csCount = Math.round(S.occ * ctx.cs.length);
    for (let j = 0; j < ctx.cs.length; j++) {
      const o = ctx.cs[j], occupied = j < ctx.csCount;
      o.ion.scale.setScalar(o.ion.scale.x + ((occupied ? 1 : 0) - o.ion.scale.x) * (1 - Math.exp(-10 * dt)));
      const w = -0.36 + 0.52 * o.ion.scale.x;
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
        put(P.pth, v, 0.41 * Math.min(1, u * 12, 10 - 10 * u));
      }
    }
    endP(P.ca); endP(P.pth); endP(P.rbc); endP(ctx.grCore); endP(ctx.grHalo);
  }

  // =====================================================================================
  // НИВО 4: КОСТНА ПОВЪРХНОСТ (1 ед. = 10 µm; срез при z = 2): остеокласт в лакуна на Howship, остеобласти върху остеоид, RANKL
  // =====================================================================================
  const PX = -3, PZ = 2, PRX = 4.3, PRZ = 3.2, PD = 1.3;
  const pitQ = (x, z) => ((x - PX) / PRX) * ((x - PX) / PRX) + ((z - PZ) / PRZ) * ((z - PZ) / PRZ);
  const bh = (x, z) => { const q = pitQ(x, z), pit = q < 1 ? -PD * Math.pow(1 - q, 0.6) * (1 + 0.08 * Math.sin(x * 5.1) * Math.cos(z * 4.3)) : 0;
    return pit + 0.12 * Math.sin(x * 0.9 + 0.5) * Math.cos(z * 0.7) + 0.05 * Math.sin(x * 3.1 - z * 2.3) + 0.28 * sstep(3.3, 4.2, x); };
  function boneTex(T) {
    return canvasTex(T, 1024, 192, (c, w, h) => { c.fillStyle = hx(COL.bone); c.fillRect(0, 0, w, h); const R0 = RNG(77);
      for (let k = 0; k < 2600; k++) { const a = 0.05 + 0.12 * R0(); c.fillStyle = R0() < 0.5 ? `rgba(70,50,58,${a})` : `rgba(235,222,226,${a * 0.5})`; c.beginPath(); c.arc(R0() * w, R0() * h, 0.7 + R0() * 2, 0, 6.283); c.fill(); }
      for (let j = 0; j < 26; j++) { const y0 = 6 + j * h / 26 + R0() * 3; c.strokeStyle = `rgba(92,70,80,${0.12 + 0.14 * R0()})`; c.lineWidth = 1 + R0() * 1.6; c.beginPath(); for (let x = 0; x <= w; x += 16) c.lineTo(x, y0 + 3 * Math.sin(x * 0.011 + j) + 2 * Math.sin(x * 0.037 + j * 2.1)); c.stroke(); }
      for (let j = 0; j < 30; j++) { const x = R0() * w, y = 18 + R0() * (h - 30), L0 = 9 + R0() * 6; c.strokeStyle = "rgba(70,48,60,0.35)"; c.lineWidth = 0.7;
        for (let q = 0; q < 7; q++) { const a = R0() * 6.283; c.beginPath(); c.moveTo(x, y); c.lineTo(x + Math.cos(a) * (8 + R0() * 10), y + Math.sin(a) * (5 + R0() * 7)); c.stroke(); }
        c.fillStyle = "rgba(58,36,48,0.85)"; c.beginPath(); c.ellipse(x, y, L0, 3.2, (R0() - 0.5) * 0.3, 0, 6.283); c.fill(); } });
  }
  // Клетъчни срезове. Запазваме UV и органелите на Human Cell.
  // Една деформация за целия ред, различна ориентация и височина за всяка клетка.
  function cellRow(ctx, model, parent, transforms, color, shape, detail) {
    const T = ctx.T, cells = new T.Group(); parent.add(cells);
    for (const name of ["cyto", "nucleus", "mito", "er", "golgi"]) {
      if (detail === "tubule" && name !== "cyto" && name !== "nucleus") continue;
      if (name === "golgi" && (ctx.low || !ctx.real)) continue;
      const part = model.getObjectByName(name);
      const geo = part.geometry.clone(), p = geo.attributes.position;
      for (let i = 0; i < p.count; i++) {
        const v = _v[0].fromBufferAttribute(p, i);
        if (name === "nucleus") { v.x += 0.23; v.y += detail === "gut" ? -0.33 : 0.08; v.z += 0.06; }
        if (name === "cyto") {
          // От куполообразната обвивка към прилепнали странични мембрани.
          const r = Math.hypot(v.x, v.y, v.z);
          const a = Math.pow(Math.abs(v.x) ** shape + Math.abs(v.y) ** shape + Math.abs(v.z) ** shape, 1 / shape);
          v.multiplyScalar(1.065 * r / Math.max(0.01, a));
        }
        if (detail === "gut" && name === "er") v.y = v.y * 0.72 - 0.21;
        p.setXYZ(i, v.x, v.y, v.z);
      }
      geo.computeVertexNormals();
      const mat = tissue(ctx, part, name === "cyto" ? color : CELL_COLOR[name], T.DoubleSide);
      if (name === "nucleus" && detail === "gut") { ctx.gNM = mat; mat.emissive = lin(T, COL.d3); }
      const batch = new T.InstancedMesh(geo, mat, transforms.length);
      transforms.forEach((tr, i) => batch.setMatrixAt(i, tr));
      cells.add(batch);
    }
    return cells;
  }
  const pose = (T, x, y, z, w, h, d, angle) => new T.Matrix4().compose(
    new T.Vector3(x, y, z), new T.Quaternion().setFromEuler(new T.Euler(0, 0, angle || 0)), new T.Vector3(w, h, d));

  // Сетка по профила на трабекулата. Горният ръб следва лакуната,
  // долният преминава в мостчета от гъбесто вещество.
  function trabecula(T, low) {
    const n = low ? 105 : 165, rings = 44, pos = [], uv = [], index = [], colors = [];
    for (let i = 0; i <= n; i++) {
      const x = -13.4 + 26.8 * i / n;
      for (let j = 0; j <= rings; j++) {
        const a = j * Math.PI * 2 / rings;
        const z = PZ - 3.75 * (1 - Math.sign(Math.cos(a)) * Math.pow(Math.abs(Math.cos(a)), 0.48));
        const edge = Math.pow(Math.abs(Math.sin(a)), 0.54) * Math.sign(Math.sin(a));
        const bottom = -4.84 + 0.48 * Math.sin(x * 0.67 + 0.32 * z) + 0.28 * Math.sin(x * 1.34 - 0.58 * z)
          + 0.17 * Math.sin(2.7 * x + z) + 1.26 * Math.exp(-0.26 * (x + 6) ** 2);
        const top = bh(x, z), y = (top + bottom + edge * (top - bottom)) * 0.5;
        const xx = x * (1 - 0.022 * (1 - edge) + 0.016 * Math.cos(a * 2.0 + 0.36 * x));
        pos.push(xx, y, z); uv.push(i / n, (y + 7) / 8);
        const f = 0.53 + 0.24 * edge + 0.05 * Math.sin(x * 2.33 + 6 * z);
        colors.push(f, f, f);
        if (i && j) {
          const k = i * (rings + 1) + j, b = k - rings - 1;
          index.push(b - 1, k - 1, k, b - 1, k, b);
        }
      }
    }
    for (const end of [0, n]) for (let j = 1; j < rings - 1; j++) {
      const k = end * (rings + 1); index.push(k, k + j + (end ? 0 : 1), k + j + (end ? 1 : 0));
    }
    const geo = new T.BufferGeometry(); geo.setIndex(index);
    geo.setAttribute("position", new T.Float32BufferAttribute(pos, 3)); geo.setAttribute("uv", new T.Float32BufferAttribute(uv, 2));
    geo.setAttribute("color", new T.Float32BufferAttribute(colors, 3)); geo.computeVertexNormals();
    return geo;
  }
  function buildBone(ctx, T, G) {
    const g = lvl(ctx, G, "bone"), real = ctx.real, lo = ctx.low, R = RNG(51), V = (x, y, z) => new T.Vector3(x, y, z), k = lo ? 0.6 : 1;
    // костна плоча: горната повърхност следва bh(x, z) (лакуна, остеоиден шев вдясно); срез отпред с ламели и остеоцити
    const tex = boneTex(T);
    g.add(new T.Mesh(trabecula(T, lo), physMat(T, 0xbdaaa9, { vertexColors: true, side: T.DoubleSide, map: tex, bumpMap: tex, bumpScale: 0.12, roughness: 0.8 }, real)));
    const OBX = [5.0, 7.3, 9.6, 11.9];
    ctx.ocX = [];
    anatomy(ctx, "bone", "hpaxis_cell", model => {
      const part = model.getObjectByName("cyto"), oc = part.geometry.clone(), p = oc.attributes.position;
      for (let i = 0; i < p.count; i++) {
        const x = PX + 5.32 * p.getX(i), y = p.getY(i), z = PZ + 3.78 * p.getZ(i);
        const inn = Math.max(0, 1 - pitQ(x, z));
        const floor = bh(x, z) + 0.12 + inn * (0.74 + 0.18 * Math.sin(x * 11 + z * 8.2));
        p.setXYZ(i, x, floor + Math.max(0, y + 0.06) * 3.48, z);
      }
      oc.computeVertexNormals();
      ctx.ocM = tissue(ctx, part, 0xb35e74, T.DoubleSide); ctx.ocM.emissive = lin(T, COL.oc);
      const large = new T.Group(); g.add(large); large.add(new T.Mesh(oc, ctx.ocM));
      const nucleus = model.getObjectByName("nucleus"), nuclei = new T.InstancedMesh(nucleus.geometry, tissue(ctx, nucleus, COL.nuc, T.DoubleSide), 6);
      for (let j = 0; j < 6; j++) nuclei.setMatrixAt(j, pose(T, PX - 2.72 + 1.23 * j, 1.17 + 0.42 * Math.sin(j * 2.5), PZ + 0.06, 1.82, 1.57, 1.5, 0.39 * Math.cos(j * 3)));
      large.add(nuclei);
      const mito = model.getObjectByName("mito"), organelles = new T.Mesh(mito.geometry, tissue(ctx, mito, 0x9e4851, T.DoubleSide));
      organelles.scale.set(5.3, 1.95, 2.1); organelles.position.set(PX, 1.27, PZ + 0.22); large.add(organelles);
      for (const x of [-8.5, 8.6]) {
        const group = new T.Group(), copy = large.clone();
        copy.position.set(-PX, 0, -PZ); group.add(copy); group.position.set(x, 0.28, -3.9); g.add(group); ctx.ocX.push(group);
      }
      const row = OBX.map((x, j) => pose(T, x, bh(x, PZ) + 1, PZ, 1.18, 1 + 0.05 * Math.sin(j * 2), 1.6, Math.sin(j) * 0.07));
      cellRow(ctx, model, g, row, 0xc88c91, 4.5, "bone");
      cellRow(ctx, model, g, [pose(T, 2.75, 0.82, PZ, 0.94, 0.9, 1.15)], COL.oc, 2.5, "bone");
    });
    ctx.bnVes = [vessel(ctx, T, g, [[-12.8, 6.5, -2.4], [-3, 6.2, -1.7], [6.2, 6.4, -1.4], [13, 6.18, -1.8]], 1.19, 10, 0.24)];
    ctx.bnRbc = pool(T, g, molGeo(T, "rbc"), rbcMat(T, real), 10);
    const rk = []; for (let j = 0; j < 4; j++) for (let q = 0; q < 6; q++) { const a = Math.PI * (0.55 + 0.4 * q / 5), x = OBX[j] + 1.12 * Math.cos(a), y = bh(OBX[j], PZ) + 1.0 + 1.0 * Math.sin(a), z = PZ - 0.25 - 0.5 * R(); rk.push(slot(T, [x, y, z], [Math.cos(a), Math.sin(a), 0.3])); }
    ctx.rkl = protInst(ctx, T, g, rk, COL.rankl || COL.casr, 0.34, null, { seed: 21, sx: 0.8, sy: 1.2, sz: 0.8, em: 0.35 }); ctx.rklN = rk.length;
    // H⁺ в лакуната; Ca²⁺ и фосфат нагоре през остеокласта; PTH към остеобластите; минерал към остеоида
    ctx.hpP = []; for (let t = 0; ctx.hpP.length < 60 && t < 3000; t++) { const x = PX + (R() * 2 - 1) * PRX * 0.85, z = PZ - R() * PRZ * 0.85, q = pitQ(x, z); if (q > 0.75) continue; const inn = Math.pow(1 - q, 0.6); ctx.hpP.push([x, bh(x, z) + 0.12 + R() * 0.32 * inn, z, R() * 6.28]); }
    ctx.bnp = { hp: pool(T, g, sph(T, 0.5, 0, 0, 0, 8), pmat(T, COL.hp, { emissiveIntensity: 0.35 }), 60, 5), ca: pool(T, g, sph(T, 0.5, 0, 0, 0, 10), pmat(T, COL.ca, { emissiveIntensity: 0.3 }), 90, 5),
      pho: pool(T, g, molGeo(T, "pho"), pmat(T, COL.pho, { emissiveIntensity: 0.25 }), 70, 5), pth: pool(T, g, molGeo(T, "pth"), pmat(T, COL.pth, { emissiveIntensity: 0.3 }), 40, 5) };
    const up = [], dn = [], pt = [];
    for (let j = 0; j < 6; j++) { const x = PX - 2.4 + j * 0.95, z = PZ - 0.35 - 0.3 * (j % 2), y0 = bh(x, z) + 0.05; up.push(mkPath(T, [[x, y0, z], [x + 0.1, y0 + 0.4, z], [x + 0.2, 1.1, 2.62], [x + 0.35, 2.7, 2.42], [x + 0.8, 4.6, z - 0.8], [x + 1.5, 6.36, -1.63]], 30)); }
    for (let j = 0; j < 5; j++) { const x = 3.9 + j * 2.3 + 0.05, y0 = bh(x, PZ - 0.3); dn.push(mkPath(T, [[x + 0.42, 6.42, -1.41], [x + 0.6, 4.0, PZ - 0.8], [x, 2.2, PZ + 0.21], [x, y0 + 0.5, PZ + 0.21], [x - 0.1 + (j % 2) * 0.2, y0 + 0.05, PZ - 0.3]], 26)); }
    OBX.forEach((x, j) => { const y0 = bh(x, PZ) + 2.05; pt.push(mkPath(T, [[x + 0.93, 6.42, -1.41], [x + 0.6, 4.5, PZ - 0.6], [x + 0.1, y0 + 0.2, PZ - 0.35], [x, y0, PZ - 0.35]], 22)); });
    ctx.bnS = { ca: stream(ctx.bnp.ca, up, Math.round(46 * k), { size: 0.3, jit: 0.1, seed: 61 }), pho: stream(ctx.bnp.pho, up, Math.round(36 * k), { size: 0.3, jit: 0.12, seed: 62 }),
      caD: stream(ctx.bnp.ca, dn, Math.round(40 * k), { size: 0.3, jit: 0.1, seed: 63 }), phoD: stream(ctx.bnp.pho, dn, Math.round(30 * k), { size: 0.3, jit: 0.1, seed: 64 }),
      pth: stream(ctx.bnp.pth, pt, Math.round(34 * k), { size: 0.42, jit: 0.1, seed: 65 }) };
    const sc = scaleBar(T, 5, "50 µm", 0.55); if (sc) { sc.position.set(-11.7, -6.2, 2.2); g.add(sc); }
    const flux = ctx.boneFlux = new T.Group();
    const blue = pmat(T, COL.ca);
    const shaft = new T.Mesh(new T.CylinderGeometry(0.1, 0.1, 0.72, 10), blue);
    shaft.position.y = -0.14;
    const head = new T.Mesh(new T.ConeGeometry(0.31, 0.28, 12), blue);
    head.position.y = 0.36; flux.add(shaft, head); flux.position.set(-8.7, 2.7, 2.3); g.add(flux);
    ctx.bnA = { balance: V(-9.2, 4.46, 2.3), ob: V(8.9, 4.19, PZ), oc: V(PX + 0.5, 3.93, PZ - 0.4), rankl: V(3.54, 3.1, PZ), lac: V(PX - 1.7, -2.61, PZ + 0.1) };
  }
  function updBone(ctx, S, dt, t) {
    const lo = ctx.low, k = lo ? 0.6 : 1, P = ctx.bnp, v = _v[2];
    runS(ctx.bnS.ca, 34 * S.nRes * k, 0.17, dt, t); runS(ctx.bnS.pho, 24 * S.nRes * k, 0.17, dt, t);
    runS(ctx.bnS.caD, 30 * S.nDep * k, 0.155, dt, t); runS(ctx.bnS.phoD, 20 * S.nDep * k, 0.155, dt, t); runS(ctx.bnS.pth, 30 * S.sP * k, 0.16, dt, t);
    ctx.boneFlux.visible = Math.abs(S.bal * 40.08) >= 0.5;
    ctx.boneFlux.rotation.z = S.bal > 0 ? Math.PI : 0;
    ctx.boneFlux.scale.y = clamp(Math.abs(S.bal) * 1.55, 0.8, 4.6);
    const nH = Math.round(clamp(34 * S.nRes, 0, 60) * (lo ? 0.7 : 1));
    for (let j = 0; j < nH; j++) { const p = ctx.hpP[j]; v.set(p[0] + 0.06 * Math.sin(t * 2.1 + p[3]), p[1] + 0.05 * Math.sin(t * 2.7 + p[3] * 1.3), p[2] + 0.06 * Math.cos(t * 1.9 + p[3])); put(P.hp, v, 0.27, null); }
    ctx.rkl.count = Math.round(ctx.rklN * clamp(0.1 + 1.2 * S.sP, 0, 1));
    runRBC(ctx.bnRbc, ctx.bnVes, t * 0.072, 0.89); endP(ctx.bnRbc);
    for (let j = 0; j < ctx.ocX.length; j++) {
      const scale = 0.61 * sstep(1.04 + j * 0.23, 1.28 + j * 0.23, S.nOC);
      ctx.ocX[j].scale.setScalar(scale); ctx.ocX[j].visible = scale > 0.01;
    }
    if (ctx.ocM) ctx.ocM.emissiveIntensity = 0.03 + 0.12 * clamp(S.nRes - 0.5, 0, 1.5) * (0.8 + 0.2 * Math.sin(t * 3));
    for (const key in P) endP(P[key]);
  }

  // =====================================================================================
  // НИВО 5: БЪБРЕК (1 ед. = 5 µm): горе дистален тубул (TRPV5 → калбиндин → NCX1/PMCA), долу проксимален (NaPi-IIa, 1α-хидроксилаза);
  // двата са срязани надлъжно (остава задната половина); между тях перитубулен капиляр
  // =====================================================================================
  const KX0 = -9, KX1 = 9, TUB = { d: { y0: 4.6, ra: 1.7, ro: 3.5, Lc: 2.3 }, p: { y0: -4.8, ra: 1.55, ro: 4.2, Lc: 2.0 } };
  const tPy = (x, r, a, y0) => [x, y0 + r * Math.sin(a), -r * Math.cos(a)];
  // Непрекъсната тубулна стена. Гънките на апикалната повърхност се
  // разминават между редовете, а срезът минава през ядрата на крайния ред.
  function tubule(T, U, low) {
    const nx = low ? 90 : 152, na = low ? 26 : 42;
    const p = [], uv = [], c = [], faces = [];
    for (let i = 0; i <= nx; i++) {
      const x = KX0 + i * (KX1 - KX0) / nx;
      for (let j = 0; j <= na; j++) {
        const a = (j / na - 0.5) * Math.PI;
        const v = 6 * a + 0.32 * Math.sin(x * 3 + 2.4 * a);
        const u = x * Math.PI / U.Lc + 0.61 * Math.sin(v + 0.6 * x);
        const dome = Math.pow(Math.abs(Math.cos(v) * Math.sin(u)), 0.55);
        const radius = U.ra - 0.19 * dome + 0.054 * Math.sin(4.1 * x + a * 1.6);
        p.push(...tPy(x, radius, a, U.y0));
        const f = (0.47 + 0.46 * dome) * (1 - 0.28 * Math.cos(a));
        c.push(f, f, f); uv.push(i / nx * 3, j / na);
        if (i && j) {
          const k = i * (na + 1) + j, b = k - na - 1;
          faces.push(b - 1, k - 1, k, b - 1, k, b);
        }
      }
    }
    const geo = new T.BufferGeometry(); geo.setIndex(faces);
    geo.setAttribute("position", new T.Float32BufferAttribute(p, 3));
    geo.setAttribute("color", new T.Float32BufferAttribute(c, 3));
    geo.setAttribute("uv", new T.Float32BufferAttribute(uv, 2)); geo.computeVertexNormals();
    return geo;
  }
  function buildKid(ctx, T, G) {
    const g = lvl(ctx, G, "kid"), real = ctx.real, lo = ctx.low, R = RNG(91), V = (x, y, z) => new T.Vector3(x, y, z), k = lo ? 0.6 : 1;
    const rim = [], mvM = [], mitochondria = [];
    const wt = grainTex(T, "#e4c9cf", 23, [1, 1], 3400);
    const wall = physMat(T, COL.wall, { side: T.DoubleSide, vertexColors: true, map: wt, bumpMap: wt, bumpScale: 0.04, roughness: 0.65 }, real);
    for (const U of [TUB.d, TUB.p]) {
      g.add(new T.Mesh(tubule(T, U, lo), wall));
      const n = Math.round((KX1 - KX0) / U.Lc), dx = (KX1 - KX0) / n;
      for (const side of [-1, 1]) for (let j = 0; j < n; j++) {
        const xc = KX0 + (j + 0.5) * dx, y = U.y0 + side * (U.ra + U.ro) / 2;
        rim.push(pose(T, xc, y + (R() - 0.5) * 0.13, 0, dx * 0.515, (U.ro - U.ra) / 2, 1.36, 0.08 * (R() - 0.5)));
        if (U !== TUB.p) continue;
        if (side > 0) mitochondria.push(pose(T, xc, y + 0.36, 0.22, 0.91, 0.87, 0.9, R() - 0.5));
        for (let q = 0; q < (lo ? 30 : 55); q++) {
          const a = side * (Math.PI / 2 - R() * 0.86);
          const pos = tPy(xc + (R() - 0.5) * dx, U.ra - 0.28, a, U.y0);
          _v[0].set(...pos);
          _q[0].setFromUnitVectors(_v[1].set(0, 1, 0), _v[2].set(0, -Math.sin(a), Math.cos(a)));
          _v.s.set(1, 0.85 + 0.3 * R(), 1);
          mvM.push(new T.Matrix4().compose(_v[0], _q[0], _v.s));
        }
      }
    }
    anatomy(ctx, "kid", "hpaxis_cell", model => {
      cellRow(ctx, model, g, rim, 0xc6787e, 4.1, "tubule");
      const mito = model.getObjectByName("mito");
      ctx.miM = tissue(ctx, mito, 0x9c4758, T.DoubleSide);
      ctx.miM.emissive = lin(T, COL.d3);
      const batch = new T.InstancedMesh(mito.geometry, ctx.miM, mitochondria.length);
      mitochondria.forEach((m, i) => batch.setMatrixAt(i, m)); g.add(batch);
    });
    const brushBorder = new T.InstancedMesh(brush(T, 0.45), physMat(T, 0x9e5c6e, { roughness: 0.75, clearcoat: 0 }, real), mvM.length);
    mvM.forEach((m, i) => brushBorder.setMatrixAt(i, m)); g.add(brushBorder);
    // белтъци: апикално TRPV5 (дистален) и NaPi-IIa (проксимален); базолатерално NCX1 и PMCA (към капиляра)
    const sT = [], sX = [], sM = [], sN = [];
    for (let j = 0; j < 8; j++) {
      const x = -7.91 + j * 2.25;
      sT.push(slot(T, [x, TUB.d.y0 - TUB.d.ra + 0.05, 0.12], [0, 1, 0]));
      (j % 2 ? sM : sX).push(slot(T, [x + 0.39, TUB.d.y0 - TUB.d.ro, 0.12], [0, -1, 0]));
      sN.push(slot(T, [x, TUB.p.y0 + TUB.p.ra - 0.2, 0.12], [0, -1, 0]));
    }
    ctx.kT = protInst(ctx, T, g, sT, COL.ca, 0.7, null, { sch: chanGeo(T, 0.47, 3), em: 0.2 }); ctx.kTN = sT.length;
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
    const caR = sT.map((s, j) => { const pm = (j % 2 ? sM : sX)[j >> 1]; return mkPath(T, [o(s, 1.0).add(V(-1.6, 0, 0)), o(s, 0.4), s.p, o(s, -0.7), o(pm, -0.7), o(pm, -0.1), o(pm, 0.5), cAt(pm.p.x + 1.0)], 34); });
    const cbR = sT.map((s, j) => { const pm = (j % 2 ? sM : sX)[j >> 1]; return mkPath(T, [o(s, -0.55), o(s, -0.9).lerp(o(pm, -0.9), 0.5), o(pm, -0.75)], 16); });
    const lumen = (U, sh) => { const r = []; for (let j = 0; j < 5; j++) { const a = j / 5 * Math.PI - Math.PI / 2 + 0.3, rr = 0.25 + 0.6 * R() * U.ra * 0.6; r.push(mkPath(T, [tPy(KX0 + 0.2, rr, a, U.y0), tPy(0, rr * 0.9, a + 0.2 + sh, U.y0), tPy(KX1 - 0.2, rr, a + 0.1, U.y0)], 30)); } return r; };
    const phR = sN.map(s => { const b = V(s.p.x + 0.42, lumP.y0 + lumP.ro, 0.26); return mkPath(T, [o(s, 1.0).add(V(-1.6, 0, 0)), o(s, 0.4), s.p, o(s, -1.2), b, cAt(s.p.x + 1.2)], 30); });
    const d3R = mitochondria.map(m => { _v[0].setFromMatrixPosition(m); const p = _v[0].clone(); return mkPath(T, [p, p.clone().add(V(0.3, 0.6, -0.5)), cAt(p.x + 1.5)], 20); });
    const ptR = [[-6, TUB.d, -0.45], [-1.5, TUB.p, 0.45], [2.5, TUB.d, -0.5], [6, TUB.p, 0.5]].map(([x, U, a]) => mkPath(T, [cAt(x - 1.5), cAt(x).add(V(0, 0, 0.3)), tPy(x + 0.4, U.ro + 0.25, a, U.y0)], 18));
    ctx.kS = { ca: stream(ctx.kp.ca, caR, Math.round(64 * k), { size: 0.34, jit: 0.05, seed: 101 }), calb: stream(ctx.kp.calb, cbR, Math.round(36 * k), { size: 1, jit: 0.08, seed: 102, spin: 0.3 }),
      caL: stream(ctx.kp.ca, lumen(lumD, 0), Math.round(40 * k), { size: 0.35, jit: 0.12, seed: 103, fade: 0.05 }), pho: stream(ctx.kp.pho, phR, Math.round(46 * k), { size: 0.34, jit: 0.05, seed: 104 }),
      phL: stream(ctx.kp.pho, lumen(lumP, 0.1), Math.round(44 * k), { size: 0.35, jit: 0.12, seed: 105, fade: 0.05 }), d3: stream(ctx.kp.d3, d3R, Math.round(30 * k), { size: 0.36, jit: 0.05, seed: 106 }),
      pth: stream(ctx.kp.pth, ptR, Math.round(30 * k), { size: 0.36, jit: 0.05, seed: 107 }) };
    ctx.kAcc = 0;
    const sc = scaleBar(T, 2, "10 µm", 0.45); if (sc) { sc.position.set(-8.6, -10.2, 1.2); g.add(sc); }

    ctx.kA = { trpv5: V(-4.8, 4.47, 0), calb: V(4.83, 2.05, 0), ncx: V(-2.86, 1.52, 0), napi: V(-3.65, -5.67, 0), hyd: V(3.91, -1.36, 0) };
  }
  function updKid(ctx, S, dt, t) {
    const k = ctx.low ? 0.6 : 1, P = ctx.kp; ctx.kAcc += dt * 0.05;
    runRBC(P.rbc, ctx.kVes, ctx.kAcc, 0.7);
    runS(ctx.kS.ca, 26 * clamp(S.nReab, 0, 1.6) * k, 0.21, dt, t, ctx.kT); runS(ctx.kS.calb, 14 * clamp(S.nReab, 0, 1.5) * k, 0.21, dt, t, ctx.kT);
    runS(ctx.kS.caL, 22 * clamp(S.nU, 0, 1.8) * k, 0.17, dt, t);
    runS(ctx.kS.pho, 22 * clamp(S.nTmP, 0, 1.5) * k, 0.21, dt, t, ctx.kN); runS(ctx.kS.phL, 24 * clamp(S.nUP, 0, 1.8) * k, 0.17, dt, t);
    runS(ctx.kS.d3, 18 * clamp(S.nHyd, 0, 1.7) * k, 0.17, dt, t); runS(ctx.kS.pth, 22 * S.sP * k, 0.18, dt, t);
    ctx.kT.count = Math.round(ctx.kTN * clamp(0.25 + 0.6 * S.nReab, 0.1, 1)); ctx.kN.count = Math.round(ctx.kNN * clamp(0.15 + 0.75 * S.nTmP, 0, 1));
    if (ctx.miM) ctx.miM.emissiveIntensity = 0.12 + 0.7 * clamp(S.nHyd, 0, 2) * (0.8 + 0.2 * Math.sin(t * 3));
    for (const key in P) endP(P[key]);
  }

  // =====================================================================================
  // НИВО 6: ДУОДЕНУМ (1 ед. = 2 µm): ред цилиндрични ентероцити (срязани), четкова граница, TRPV6 → калбиндин → PMCA1b; VDR в ядрото
  // =====================================================================================
  function brush(T, length) {
    const points = [[0.01,-0.56],[0.078,-0.4],[0.064,0.26],[0.047,0.48],[0,0.55]];
    return new T.LatheGeometry(points.map(([x, y]) => new T.Vector2(x, y * length)), 6);
  }
  const GW = 3, GN = 7, GH = 5;
  function buildGut(ctx, T, G) {
    const g = lvl(ctx, G, "gut"), real = ctx.real, lo = ctx.low, R = RNG(61), V = (x, y, z) => new T.Vector3(x, y, z), k = lo ? 0.6 : 1;
    const row = [], mv = [], NMV = lo ? 46 : 76, XC = [];
    for (let i = 0; i < GN; i++) {
      const x = (i - (GN - 1) / 2) * GW, y = 0.15 * Math.sin(i * 2.48);
      XC.push(x);
      row.push(pose(T, x, y, -0.18, GW * 0.51, GH, 1.9, 0.017 * Math.sin(3 * i)));
      for (let q = 0; q < NMV; q++) {
        const a = 2 * R() - 1;
        mv.push(pose(T, x + a * 1.33, GH + y + 0.23 - 0.18 * a * a, -0.16 - R() * 1.1, 1, 0.93 + 0.28 * R(), 1, 0.18 * a));
      }
    }
    anatomy(ctx, "gut", "hpaxis_cell", model => cellRow(ctx, model, g, row, 0xc27a82, 7, "gut"));
    const mvI = new T.InstancedMesh(brush(T, 0.76), physMat(T, 0xa87488, { roughness: 0.75, side: T.DoubleSide }, real), mv.length); mv.forEach((m, i) => mvI.setMatrixAt(i, m)); mvI.instanceMatrix.needsUpdate = true; g.add(mvI);
    const basal = XC.map((x, i) => [x, -GH + 0.13 * Math.sin(i * 2.48), -0.91]);
    g.add(new T.Mesh(tube(T, basal, 0.18, 52, 8), physMat(T, 0x965061, { roughness: 0.7 }, real)));
    ctx.gVes = [vessel(ctx, T, g, [[-12, -7.6, -1.7], [0, -7.2, -1.4], [12, -7.6, -1.7]], 1.1, lo ? 6 : 10, 0.16)];
    const cap = ctx.gVes[0].pa, cAt = x => pathAt(cap, clamp((x + 12) / 24, 0, 1), new T.Vector3());
    // TRPV6 апикално (2 на клетка), PMCA1b базално (1 на клетка)
    const sT = [], sP = [];
    XC.forEach((x, i) => {
      sP.push(slot(T, [x + 0.35 * (i % 2 ? 1 : -1), -GH + 0.06, -0.15], [0, -1, 0]));
    });
    // При малко канали те остават разпределени по цялата четкова граница.
    for (const dx of [-0.55, 0.6]) for (const x of XC)
      sT.push(slot(T, [x + dx, GH - 0.06, -0.13], [0, 1, 0]));
    ctx.gT = protInst(ctx, T, g, sT, COL.ca, 0.7, null, { sch: chanGeo(T, 0.47, 9), em: 0.2 }); ctx.gTN = sT.length;
    protInst(ctx, T, g, sP, COL.ca, 0.95, "m/mol/cm_serca_x.txt", { mem: true, seed: 8, dy: -0.1, em: 0.14 });
    ctx.gp = { rbc: pool(T, g, molGeo(T, "rbc"), rbcMat(T, real), 14, 1), ca: pool(T, g, sph(T, 0.5, 0, 0, 0, 10), pmat(T, COL.ca, { emissiveIntensity: 0.3 }), 120, 5),
      calb: pool(T, g, lumpy(T, 0.42, 0, 0, 0, 19, 1, 0.8, 0.9, 0.16, 10), physMat(T, COL.calb, { roughness: 0.5, emissive: lin(T, COL.calb), emissiveIntensity: 0.18 }, real), 50, 4),
      d3: pool(T, g, molGeo(T, "d3"), pmat(T, COL.d3, { emissiveIntensity: 0.3 }), 40, 5), pho: pool(T, g, molGeo(T, "pho"), pmat(T, COL.pho, { emissiveIntensity: 0.25 }), 40, 5) };
    const o = (s, d) => s.p.clone().addScaledVector(s.n, d);
    const tr = sT.map((s, j) => { const pm = sP[j % GN], x = s.p.x; return mkPath(T, [V(x - 0.6, GH + 3.6, -0.6 - 0.4 * (j % 2)), o(s, 0.6), s.p, o(s, -0.7), V(x + 0.15, 0.6, 0.45), V(pm.p.x, -GH + 1.0, 0.38), o(pm, -0.2), o(pm, 0.6), cAt(pm.p.x + 0.8)], 40); });
    const cb = sT.map((s, j) => { const pm = sP[j % GN]; return mkPath(T, [o(s, -0.6), V(s.p.x + 0.15, 0.6, 0.4), V(pm.p.x, -GH + 1.0, 0.38)], 20); });
    const para = []; for (let i = 0; i < GN - 1; i++) { const xb = XC[i] + GW / 2; para.push(mkPath(T, [[xb - 0.4, GH + 3.2, -0.5], [xb, GH + 0.2, -0.15], [xb, 0, -0.12], [xb, -GH, -0.15], cAt(xb + 0.6)], 30)); }
    const d3P = XC.map((x, i) => mkPath(T, [cAt(x - 1.0), [x - 0.5, -GH - 0.4, -0.8], [x - 0.4, -GH + 0.6, -0.7], [x, -2.3, -0.3]], 20));
    const lumP = []; for (let j = 0; j < 4; j++) { const y = GH + 1.2 + j * 0.8, z = -0.4 - (j % 2) * 0.8; lumP.push(mkPath(T, [[-12, y, z], [0, y + 0.3 * Math.sin(j), z], [12, y, z]], 30)); }
    ctx.gS = { tr: stream(ctx.gp.ca, tr, Math.round(70 * k), { size: 0.36, jit: 0.05, seed: 201 }), cb: stream(ctx.gp.calb, cb, Math.round(40 * k), { size: 1, jit: 0.08, seed: 202, spin: 0.3 }),
      para: stream(ctx.gp.ca, para, Math.round(14 * k), { size: 0.22, jit: 0.03, seed: 203 }), lum: stream(ctx.gp.ca, lumP, Math.round(30 * k), { size: 0.22, jit: 0.3, seed: 204, fade: 0.05 }),
      d3: stream(ctx.gp.d3, d3P, Math.round(30 * k), { size: 0.39, jit: 0.04, seed: 205 }), pho: stream(ctx.gp.pho, tr, Math.round(30 * k), { size: 0.24, jit: 0.08, seed: 206 }) };
    ctx.gAcc = 0;
    const sc = scaleBar(T, 5, "10 µm", 0.5); if (sc) { sc.position.set(-10.2, -10.0, 0.6); g.add(sc); }
    ctx.gA = { ent: V(XC[0] - 0.2, 2.4, 0.2), trpv6: o(sT[3], 1.36), calb: V(XC[3] + 0.3, 1.6, -0.4), pmca: o(sP[4], 0.9), vdr: V(XC[1], -2.46, 0.2) };
  }
  function updGut(ctx, S, dt, t) {
    const k = ctx.low ? 0.6 : 1, P = ctx.gp; ctx.gAcc += dt * 0.05;
    runRBC(P.rbc, ctx.gVes, ctx.gAcc, 0.75);
    runS(ctx.gS.tr, 46 * clamp(S.nAbs, 0, 1.6) * k, 0.17, dt, t, ctx.gT); runS(ctx.gS.cb, 26 * clamp(S.nAbs, 0, 1.5) * k, 0.17, dt, t, ctx.gT);
    runS(ctx.gS.para, 10 * k, 0.145, dt, t); runS(ctx.gS.lum, 26 * k, 0.03, dt, t);
    runS(ctx.gS.d3, 20 * clamp(S.nD, 0, 1.5) * k, 0.21, dt, t); runS(ctx.gS.pho, 16 * clamp(S.nAP, 0, 1.5) * k, 0.165, dt, t);
    ctx.gT.count = Math.round(ctx.gTN * clamp(0.15 + 0.6 * S.nTr, 0.07, 1));
    if (ctx.gNM) ctx.gNM.emissiveIntensity = 0.28 * clamp(S.nD, 0, 1.8) * (0.8 + 0.2 * Math.sin(t * 2.5));
    for (const key in P) endP(P[key]);
  }

  // ---------- камера по етапи [x, y, z, r, th, phi] ----------
  const FOC = [[0, 0.18, 0, 19, 0.105, 1.45], [0, -0.64, 0.02, 10.13, 0.055, 1.69], [0, 3.73, 0, 19, 0.07, 1.5], [0.43, 0.55, 0, 29.5, 0.11, 1.36], [0, -0.2, -1.2, 35, 0.25, 1.45],
    [0, -0.25, -0.5, 31.8, 0.13, 1.47], [0, 0.12, 0, 29, 0.04, 1.36]];
  const PH = [1.27, 1.15, 1.37, 1.41, 1, 1.18, 1.22];

  // ---------- изграждане ----------
  const KEYS = ["Ca", "tCa", "fion", "P", "PTH", "pthT", "D", "CT", "OC", "occ", "hyd", "trpv6", "absCa", "fabs", "res", "dep", "bal", "reab", "FECa", "uCa", "absP", "TmP", "uP", "exc", "net"];
  function build(G, T, ctx, H) {
    H.ctx = ctx; ctx.H = H; ctx.T = T; ctx.dead = false; ctx.real = isReal(); ctx.low = LOW(); tmp(T); ctx.LV = {}; ctx.si = -1; ctx.zt = 1; ctx.t = 0;
    if (ctx.real) {
      G.scene.children.forEach(m => { if (m.isLight) m.intensity *= 0.48; });
      ORG.env(G).then(() => {
        if (ctx.dead && G.scene.environment) G.scene.environment.dispose();
      });
    }
    G.ren.toneMappingExposure = ctx.real ? 0.96 : 1.02;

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
    if (prev && prev !== lv) { const deeper = DEPTH[lv] > DEPTH[prev] || (DEPTH[lv] === DEPTH[prev] && i > ctx.si); ctx.z0 = deeper ? 0.84 : 1.14; ctx.zt = 0; } else if (!prev) { ctx.zt = 1; }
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
    if (r.n !== n) { r.n = n; r.text = TT(name) + " " + fx(n === 0 ? 0 : x, digits) + " " + unit; }
    return r.text;
  }
  function update(ctx, i, u, dt) {
    if (!ctx.LV) return; const S = readState(ctx), t = (ctx.t += dt);
    if (i !== ctx.si) { setLevel(ctx, i); ctx.si = i; }
    const lv = ctx.LV[LVL[i]];
    if (ctx.zt < 1) { ctx.zt = Math.min(1, ctx.zt + dt / 0.82); const e = 1 - Math.pow(1 - ctx.zt, 3), kz = ctx.z0 + (1 - ctx.z0) * e; lv.g.scale.setScalar(lv.base * kz); lv.g.position.copy(ctx.zF).multiplyScalar(1 - kz); }
    else { lv.g.scale.setScalar(lv.base); lv.g.position.set(0, 0, 0); }
    const L0 = LVL[i];
    if (L0 === "plasma") updPlasma(ctx, S, dt, t);
    else if (L0 === "nerve") updNerve(ctx, S, dt, t);
    else if (L0 === "ptg") updPtg(ctx, S, dt, t); else if (L0 === "casr") updCasr(ctx, S, dt, t); else if (L0 === "bone") updBone(ctx, S, dt, t); else if (L0 === "kid") updKid(ctx, S, dt, t); else updGut(ctx, S, dt, t);
    ctx.labOut.length = 0; ctx.nl = 0; if (ctx.zt < 0.72) return; lv.g.updateMatrixWorld(true);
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
    else if (i === 1) { const A = ctx.pA; label(ctx, reading(ctx, "PTH", "PTH", S.PTH, 1, "pmol/L"), g, A.ptg); label(ctx, TT(LB.thy), g, A.thy); label(ctx, reading(ctx, "ca", "Ca²⁺", S.Ca, 2, "mmol/L"), g, A.ves); label(ctx, reading(ctx, "CT", LB.ct, S.CT, 1, "pg/mL"), g, A.ct); }
    else if (i === 2) {
      const A = ctx.cA;
      label(ctx, reading(ctx, "occ", "CaSR", ctx.csCount, 0, "/ 5"), g, A.casr);
      label(ctx, reading(ctx, "ca", "Ca²⁺", S.Ca, 2, "mmol/L"), g, A.ca);
      label(ctx, "Gq", g, A.gq);
      label(ctx, reading(ctx, "gran", LB.fusion, Math.min(20, S.pthT / 3.5), 1, "×"), g, A.gran);
    }
    else if (i === 3) { const A = ctx.bnA; label(ctx, TT(LB.oc), g, A.oc); label(ctx, TT(LB.ob), g, A.ob); label(ctx, TT(LB.lac), g, A.lac); if (ctx.nmax > 4) label(ctx, "RANKL", g, A.rankl); label(ctx, reading(ctx, "bal", LB.balance, S.bal * 40.08, 0, MG()), g, A.balance); }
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
      if (typeof MK !== "undefined" && MK.SW) MK.SW[ID] = [id];
      wrap.remove();
      let sv = null; try { sv = stageViewer(par, mkCfg(H, id, hpx), next); } catch (e) { console.error(e); }
      if (sv && sv.card) {
        // Общият превключвател монтира нова сцена. Оставаме на текущия етап.
        if (resumeStage >= 0) { sv.go(resumeStage); resumeStage = -1; }
        sv.card.addEventListener("click", e => {
          if (e.target.closest(".mdl-sw button:not(.on)")) resumeStage = sv.st.i;
        }, true);
      }
      return () => { H.dead = true; dispose(H.ctx); if (sv && sv.card && sv.card.parentNode) sv.card.remove(); };
    }
  };
})();
