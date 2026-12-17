/* ===== receptor: 3D — сетивни рецептори: рецепторен потенциал и кодиране. САМО рендерира getState(); не смята физиология. =====
   Един 3D прозорец, плавен зуум между нива, всяко в свой мащаб:
     тяло (MakeHuman CC0, m/patient.txt — седнало → със стол; дясната ръка виси, показалецът е в сонда на стойка; нервът по ръката,
     гръбначният мозък и пътят до кората — процедурно; мозък org_brain, Sketchfab CC BY)
     → кожа на пръста в разрез (1 ед. = 0,1 mm: рогов слой, епидермис с кератиноцити, папили, дерма, подкожие; Майснер, Меркел,
       Руфини, Пачини, свободни окончания — процедурно) → телце на Пачини (1 ед. = 50 µm, 30 ламели в разрез, окончание, миелин, първи възел)
     → мембрана на окончанието (1 ед. = 1 nm; Piezo2 = piezo_a/b/c — три перки, сплескват се ∝ Po; K2P = k2p_a/b)
     → първи възел на Ранвие (1 ед. = 1 nm; Nav = cm_nav_x, Kv = cm_kv4_x, Na⁺/K⁺-ATPase = cm_nka_x; паранодални бримки на миелина)
     → гръбначен мозък и мозък (1 ед. = 1 cm; задни стълбове, лемниск, таламус VPL, S1) → тялото.
   Мапване (spec.visual_map): stim → вдлъбване/сонда, ламели; def → деформация на окончанието; Po → сплескване и отваряне на Piezo2, Na⁺, Ca²⁺;
     Vt → цвят на окончанието/мембраната; Vn, Vth → цвят на възела, пръстен на прага; ново nT → ПД (Nav, Na⁺, K⁺, импулс);
     fPC, fRA, fSA1, fSA2 → импулси по 4 аферента; p.lido → лидокаин в Nav; p.myel, cv, fC → миелин, скорост, отпаднали импулси;
     nf → светещи влакна (от 20); ctx → светене на S1.
   SEC3D.receptor.mount(wrap, getState) → stop. */
(function () {
  "use strict";
  const ID = "receptor";
  const EN = (window.__EN = window.__EN || {});
  const L = (bg, en) => { if (en) (window.__EN = window.__EN || {})[bg] = en; return bg; };
  const TT = s => (typeof window.T === "function" ? window.T(s) : s);
  const isEN = () => window.PHYS_LANG === "en";
  const fx = (x, d) => { const s = (isFinite(x) ? +x : 0).toFixed(d); return (isEN() ? s : s.replace(".", ",")).replace(/^-/, "−"); };
  const LOW = () => (typeof LOWGPU !== "undefined" && !!LOWGPU) || (typeof navigator !== "undefined" && navigator.maxTouchPoints > 1);
  const isReal = () => !(typeof MK !== "undefined" && MK.real === false);
  const clamp = (x, a, b) => (x < a ? a : x > b ? b : x);
  const sm = x => (x <= 0 ? 0 : x >= 1 ? 1 : x * x * (3 - 2 * x));
  const num = (v, d) => (typeof v === "number" && isFinite(v) ? v : d);
  const lin = (T, h) => (typeof LIN === "function" ? LIN(T, h) : new T.Color(h).convertSRGBToLinear());
  const RNG = seed => { let s = seed >>> 0; return () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296); };
  const narrow = () => typeof matchMedia === "function" && matchMedia("(max-width:700px)").matches;
  const hx = c => "#" + c.toString(16).padStart(6, "0");

  // ---------- цветове (без зелено, жълто, златисто, кремаво) ----------
  const COL = { skin: 0xc0705a, mei: 0xc2566b, mer: 0x9c36b5, ruf: 0x4c6ef5, pac: 0x9a6f7c, free: 0xe03131, imp: 0x1c7ed6, myel: 0x5c6f8f, cord: 0x868e96,
    s1: 0xe03131, end: 0xc2566b, probe: 0x868e96, pz: 0xe8590c, na: 0xf76707, ca: 0x74c0fc, k: 0x7950f2, nka: 0xc2566b, lido: 0x868e96, dc: 0x9c36b5, thal: 0x4c6ef5 };

  // ---------- текстове ----------
  const TX = {
    title: L("Сетивни рецептори: от пръста до кората", "Sensory receptors: from the finger to the cortex"),
    intro: L("Зуум от тялото до кожата на пръста, телцето на Пачини, мембраната на окончанието, първия възел на Ранвие и кората. Истински модели: тяло MakeHuman (CC0), мозък (Sketchfab, CC BY), белтъци от PDB (Piezo2, K2P, Nav, Kv, Na⁺/K⁺-ATP-аза). Кожата, телцата и миелинът са процедурни, в истински мащаб; импулсите са забавени ≈20 пъти.",
      "A zoom from the body to the fingertip skin, the Pacinian corpuscle, the ending membrane, the first node of Ranvier and the cortex. Real models: MakeHuman body (CC0), brain (Sketchfab, CC BY), PDB proteins (Piezo2, K2P, Nav, Kv, Na⁺/K⁺-ATPase). Skin, corpuscles and myelin are procedural, at true scale; impulses are slowed ≈20 times."),
    introS: L("Опростен изглед: същите нива със схематични белтъци (без PDB), без отражения от среда.", "Simplified view: the same levels with schematic proteins (no PDB), without environment reflections."),
    load: L("Зареждане на модела…", "Loading the model…")
  };
  const SD = [
    ["Допирът: от пръста до мозъка", "Touch: from the finger to the brain", "Общ план", "Overview", "1", "Пръстът натиска повърхност. Механорецепторите в кожата превръщат деформацията в <b>ПД</b>, а дебелите <b>Aβ</b> влакна (30–70 m/s) ги носят за ≈20 ms до гръбначния мозък и нагоре до кората. На пръста различаваме две точки на 1–2 mm, на гърба — на 30–70 mm.", "The finger presses a surface. Skin mechanoreceptors turn the deformation into <b>APs</b>, and thick <b>Aβ</b> fibers (30–70 m/s) carry them in ≈20 ms to the spinal cord and up to the cortex. On a fingertip we tell two points apart at 1–2 mm, on the back only at 30–70 mm."],
    ["Кожата: четири механорецептора", "The skin: four mechanoreceptors", "Рецептори", "Receptors", "2", "<b>Майснер</b> (папилите) и <b>Пачини</b> (подкожието) се адаптират бързо — съобщават за промяната. <b>Меркел</b> и <b>Руфини</b> се адаптират бавно — стрелят, докато трае натискът. Плъзгачът „Тип рецептор“ избира кое влакно записваме.", "<b>Meissner</b> (papillae) and <b>Pacinian</b> (subcutis) adapt fast — they report change. <b>Merkel</b> and <b>Ruffini</b> adapt slowly — they fire as long as the pressure lasts. The 'Receptor type' slider picks the recorded fiber."],
    ["Телцето на Пачини: ламелите филтрират", "Pacinian corpuscle: lamellae filter", "Пачини", "Pacinian", "3", "Натискът сплесква ламелите. Течността между тях се преразпределя за милисекунди и окончанието се изправя, макар натискът да продължава — ПД има само при <b>натискане</b> и <b>отпускане</b>. При вибрация 250 Hz телцето дава ≈1 ПД на цикъл.", "Pressure flattens the lamellae. Fluid between them redistributes within milliseconds and the ending recovers although the pressure persists — APs appear only on <b>press</b> and <b>release</b>. At 250 Hz vibration the corpuscle gives ≈1 AP per cycle."],
    ["Piezo2 се отваря: Na⁺ и Ca²⁺ влизат", "Piezo2 opens: Na⁺ and Ca²⁺ enter", "Piezo2", "Piezo2", "4", "Опъването на мембраната сплесква перките на тримера <b>Piezo2</b> и порът се отваря: влизат Na⁺ и Ca²⁺. Така възниква <b>рецепторният потенциал</b> — степенуван, без праг, с насищане: 3 % → ≈7 mV, 20 % → ≈28 mV, 90 % → ≈46 mV.", "Membrane tension flattens the blades of the <b>Piezo2</b> trimer and the pore opens: Na⁺ and Ca²⁺ enter. This is the <b>receptor potential</b> — graded, without threshold, saturating: 3 % → ≈7 mV, 20 % → ≈28 mV, 90 % → ≈46 mV."],
    ["Първи възел на Ранвие: праг и ПД", "First node of Ranvier: threshold, AP", "Възел", "Node", "5", "Токът стига електротонично до първия възел. Щом деполяризацията достигне прага (−55 mV), <b>Nav</b> се отварят и тръгва ПД с еднаква амплитуда. По-голям рецепторен потенциал → <b>по-чести</b> ПД: 20 % → ≈55 Hz, 90 % → ≈130 Hz. Лидокаинът запушва Nav.", "Current spreads electrotonically to the first node. When depolarization reaches threshold (−55 mV), <b>Nav</b> channels open and an AP of constant amplitude starts. Larger receptor potential → <b>more frequent</b> APs: 20 % → ≈55 Hz, 90 % → ≈130 Hz. Lidocaine plugs Nav."],
    ["Гръбначен мозък и кора: популационен код", "Spinal cord and cortex: population code", "Кора", "Cortex", "6", "Силата се кодира и с <b>броя</b> на активните влакна: при лек допир ≈13 от 20, при силен ≈19. Сигналът се качва по задните стълбове, кръстосва се в продълговатия мозък и през таламуса стига до <b>S1</b> в постцентралната гънка.", "Strength is also coded by the <b>number</b> of active fibers: ≈13 of 20 with light touch, ≈19 with strong pressure. The signal ascends in the dorsal columns, crosses in the medulla and reaches <b>S1</b> in the postcentral gyrus via the thalamus."],
    ["Клиника: анестезия и невропатия", "Clinic: anesthesia and neuropathy", "Клиника", "Clinic", "7", "Лидокаинът спира ПД, но рецепторният потенциал остава. При диабетна невропатия дебелите миелинизирани влакна страдат: скоростта пада до ≈21 m/s и честоти над ≈50 Hz не се провеждат — вибрацията (камертон 128 Hz) изчезва първа.", "Lidocaine stops APs, but the receptor potential remains. In diabetic neuropathy thick myelinated fibers suffer: velocity falls to ≈21 m/s and rates above ≈50 Hz are not conducted — vibration (128 Hz tuning fork) is lost first."]
  ];
  const STG = SD.map(a => { L(a[0], a[1]); L(a[2], a[3]); L(a[5], a[6]); EN["#. " + a[0]] = "#. " + a[1]; EN[a[4] + ". " + a[0]] = a[4] + ". " + a[1]; EN[a[4] + ". " + a[2]] = a[4] + ". " + a[3]; EN["<span>" + a[4] + "</span>" + a[2]] = "<span>" + a[4] + "</span>" + a[3]; return { t: a[0], short: a[2], badge: a[4], d: a[5] }; });
  const LVL = ["body", "skin", "pac", "mem", "node", "ctx", "body"];
  const DEPTH = { body: 0, skin: 1, pac: 2, mem: 3, node: 3, ctx: 1 };

  // ---------- легенда по етап (3–7 реда; само цветовете в кадъра) ----------
  const LIPC = window.S1K && S1K.C ? hx(S1K.C.head[0]) : "#f0a39b";
  const GRAD = "linear-gradient(90deg,#7f8fc9,#c98a84 45%,#e03131)";
  const LR = {
    skinB: [hx(COL.skin), L("кожа, тъкани", "skin, tissues"), "box"], imp: [hx(COL.imp), L("импулси (ПД)", "impulses (APs)")],
    nerve: [hx(COL.myel), L("нерв (миелин)", "nerve (myelin)"), "box"], cord: [hx(COL.cord), L("гръбначен мозък, мозък", "spinal cord, brain"), "box"],
    s1: [hx(COL.s1), L("S1 — активност", "S1 — activity"), "box"], skin: [hx(COL.skin), L("кожа и подкожие", "skin and subcutis"), "box"],
    mei: [hx(COL.mei), L("Майснер", "Meissner"), "box"], mer: [hx(COL.mer), L("Меркел", "Merkel"), "box"], ruf: [hx(COL.ruf), L("Руфини", "Ruffini"), "box"],
    pac: [hx(COL.pac), L("Пачини (ламели)", "Pacinian (lamellae)"), "box"], free: [hx(COL.free), L("свободни окончания", "free nerve endings")],
    lam: [hx(COL.pac), L("ламели", "lamellae"), "box"], end: [hx(COL.end), L("нервно окончание (Vm)", "nerve ending (Vm)"), "box"],
    myel: [hx(COL.myel), L("миелин", "myelin"), "box"], probe: [hx(COL.probe), L("сонда (натиск)", "probe (pressure)"), "box"],
    fat: ["#a8665c", L("подкожие (мастни клетки)", "subcutis (fat cells)"), "box"],
    lip: [LIPC, L("двуслой (липиди)", "bilayer (lipids)")], vm: [GRAD, L("вътрешен лист: цвят = Vm", "inner leaflet: colour = Vm"), "box"],
    pz: [hx(COL.pz), "Piezo2", "box"], na: [hx(COL.na), "Na⁺"], ca: [hx(COL.ca), "Ca²⁺"], kk: [hx(COL.k), L("K⁺ / K2P", "K⁺ / K2P")],
    nav: [hx(COL.na), L("Nav / Na⁺", "Nav / Na⁺")], kv: [hx(COL.k), L("Kv / K⁺", "Kv / K⁺")], nka: [hx(COL.nka), L("Na⁺/K⁺-ATP-аза", "Na⁺/K⁺-ATPase"), "box"],
    impN: [hx(COL.imp), L("импулс (ток напред)", "impulse (forward current)")], lido: [hx(COL.lido), L("лидокаин", "lidocaine")],
    dc: [hx(COL.dc), L("задни стълбове, лемниск", "dorsal columns, lemniscus"), "box"], thal: [hx(COL.thal), L("таламус (VPL)", "thalamus (VPL)"), "box"]
  };
  Object.keys(LR).forEach(k => { const [c, l, sh] = LR[k], i = `<i class="${sh || "dot"}" style="background:${c}"></i>`; if (EN[l]) EN[i + l] = i + EN[l]; });
  const LEGS = [["skinB", "nerve", "imp", "cord", "s1"], ["skin", "mei", "mer", "ruf", "pac", "free", "imp"], ["lam", "end", "myel", "imp", "probe", "fat"],
    ["lip", "vm", "pz", "na", "ca", "kk"], ["vm", "nav", "kv", "nka", "myel", "impN", "lido"], ["cord", "dc", "thal", "s1", "imp"], ["skinB", "nerve", "imp", "cord", "s1"]];
  const legRows = i => LEGS[i].map(k => LR[k]);
  const LB = {
    finger: L("пръст", "finger"), armN: L("нерв на ръката", "arm nerve"), cord: L("гръбначен мозък", "spinal cord"), s1: L("кора (S1)", "cortex (S1)"),
    nerve: L("нерв", "nerve"), myel: L("миелин", "myelin"), S1: "S1",
    mei: L("Майснер", "Meissner"), mer: L("Меркел", "Merkel"), ruf: L("Руфини", "Ruffini"), pac: L("Пачини", "Pacinian"), free: L("свободни окончания", "free endings"),
    lam: L("ламели", "lamellae"), end: L("нервно окончание", "nerve ending"), node1: L("първи възел", "first node"),
    pz: "Piezo2", na: "Na⁺", ca: "Ca²⁺", k2p: "K2P", bil: L("двуслой", "bilayer"),
    nav: "Nav", kv: "Kv", thr: L("праг", "threshold"),
    dc: L("задни стълбове", "dorsal columns"), med: L("продълговат мозък", "medulla"), thal: L("таламус", "thalamus")
  };

  // ---------- макет (докато моделът липсва): пуска референтния модел, ако е зареден; иначе синтетичен цикъл ----------
  const P0 = { S: 20, rt: 3, fv: 0, lido: 0, myel: 100, pz: 100 };
  function MOCK(ctx) {
    const now = (typeof performance !== "undefined" ? performance.now() : Date.now()) / 1000, M = window.__M && window.__M[ID], st = (ctx && ctx.mk) || (MOCK._s = MOCK._s || {});
    if (M && M.params0 && M.init && M.step && M.derived) {
      if (!st.s) { st.p = Object.assign(M.params0(), { rt: 1 }); st.s = M.init(st.p); st.t0 = now; }
      const goal = (now - st.t0) * 50; let n = 0;
      while (st.s.tm < goal && n++ < 600) st.s = M.step(st.s, st.p, 0.05);
      if (st.s.tm < goal - 40) st.t0 = now - st.s.tm / 50;
      return Object.assign({}, st.s, M.derived(st.s, st.p), { p: st.p, t: st.s.tm });
    }
    const tm = now * 50, ph = tm % 1000, on = ph >= 100 && ph < 600 ? 1 : 0, A = 0.2, u = ph - 100, def = on ? 100 * A * Math.exp(-u / 8) : (ph >= 600 ? -50 * A * Math.exp(-(ph - 600) / 8) : 0);
    const e = Math.abs(def) / 100, Po = e / (e + 0.5), RP = 70 * 4 * Po / (1 + 4 * Po), fr = RP > 19 ? 60 * (RP - 18) / 10 : 0;
    st.nT = (st.nT || 0) + (fr > 0 && Math.random() < fr * 0.05 / 60 ? 1 : 0);
    return { tm, a: 0, xl: e, RP, env: RP * 0.8, Vn: -70 + 0.8 * RP, h: 0, ref: 0, fr, nT: st.nT, nOn: 0, nOff: 0, cyc: Math.floor(tm / 1000), stim: 100 * A * on, on, def, Po, Vt: -70 + RP, Vth: -55,
      follow: 0, fC: fr, nf: on ? 13 : 0, pop: fr * 13, cv: 50, lat: 20, ctx: on ? 40 : 0, fPC: 0, fRA: on && u < 60 ? 40 : 0, fSA1: on ? 55 : 0, fSA2: on ? 25 : 0, p: Object.assign({}, P0), t: tm };
  }

  // ---------- общи помощници (без заделяне на памет в кадъра) ----------
  let T_ = null; const _v = [], _q = [], _m = [];
  function tmp(T) { if (T_ === T) return; T_ = T; for (let k = 0; k < 8; k++) { _v[k] = new T.Vector3(); _q[k] = new T.Quaternion(); _m[k] = new T.Matrix4(); } _v.e = new T.Euler(); _v.s = new T.Vector3(); _v.c = new T.Color(); }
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
    const hasC = gs.every(q => q.attributes.color), hasU = gs.every(q => q.attributes.uv), hasJ = gs.every(q => q.attributes.aJ), P = new Float32Array(n * 3), N = new Float32Array(n * 3), C = hasC ? new Float32Array(n * 3) : null, UV = hasU ? new Float32Array(n * 2) : null, J = hasJ ? new Float32Array(n) : null; let o = 0;
    gs.forEach((q, i) => { const c = q.attributes.position.count; P.set(q.attributes.position.array, o * 3); N.set(q.attributes.normal.array, o * 3); if (C) C.set(q.attributes.color.array.subarray(0, c * 3), o * 3); if (UV) UV.set(q.attributes.uv.array.subarray(0, c * 2), o * 2); if (J) J.set(q.attributes.aJ.array.subarray(0, c), o); o += c; if (q !== list[i]) q.dispose(); list[i].dispose(); });
    const g = new T.BufferGeometry(); g.setAttribute("position", new T.BufferAttribute(P, 3)); g.setAttribute("normal", new T.BufferAttribute(N, 3)); if (C) g.setAttribute("color", new T.BufferAttribute(C, 3)); if (UV) g.setAttribute("uv", new T.BufferAttribute(UV, 2)); if (J) g.setAttribute("aJ", new T.BufferAttribute(J, 1)); return g;
  }
  const sph = (T, r, x, y, z, s) => { const g = new T.SphereGeometry(r, s || 10, Math.max(6, ((s || 10) * 0.7) | 0)); g.translate(x || 0, y || 0, z || 0); return g; };
  const tube = (T, pts, r, segs, rs) => new T.TubeGeometry(new T.CatmullRomCurve3(pts.map(p => V3(T, p)), false, "centripetal"), segs || 40, r, rs || 8, false);
  function lumpy(T, r, x, y, z, seed, sx, sy, sz, amp, seg) {
    const lo = LOW(), s0 = seg || (lo ? 16 : 22), g = new T.SphereGeometry(1, s0, Math.max(8, (s0 * 0.72) | 0)), p = g.attributes.position, f = 2.3, ph = seed * 1.7, a = amp == null ? 0.1 : amp;
    for (let i = 0; i < p.count; i++) { const X = p.getX(i), Y = p.getY(i), Z = p.getZ(i), d = 1 + a * (Math.sin(X * f + ph) * Math.cos(Y * f * 1.3 - Z * f) + 0.6 * Math.sin(Y * f * 2.3 + Z * f * 1.9 + ph) + 0.4 * Math.cos(X * f * 3.1 - Y * f * 2.7 + Z * f * 3.7 + ph));
      p.setXYZ(i, X * d * r * (sx || 1) + x, Y * d * r * (sy || 1) + y, Z * d * r * (sz || 1) + z); }
    g.computeVertexNormals(); return g;
  }
  // половин елипсоид (z ≤ 0), отворен към камерата — стена на разреза
  function halfEll(T, rx, ry, rz, ws, hs) { const g = new T.SphereGeometry(1, ws || 36, hs || 22, Math.PI, Math.PI); g.scale(rx, ry, rz); return g; }
  function quartEll(T, rx, ry, rz, ws, hs) { const g = new T.SphereGeometry(1, ws || 24, hs || 12, 0, Math.PI, Math.PI / 2, Math.PI / 2); g.scale(rx, ry, rz); return g; }   // преден-долен квадрант (z > 0, y < 0)
  function setA(g, name, v) { const n = g.attributes.position.count, a = new Float32Array(n).fill(v); g.setAttribute(name, new T_.BufferAttribute(a, 1)); return g; }
  function colorGeo(T, g, hex, k) { const n = g.attributes.position.count, c = new Float32Array(n * 3), b = lin(T, hex), f = k || 1; for (let i = 0; i < n; i++) { c[3 * i] = b.r * f; c[3 * i + 1] = b.g * f; c[3 * i + 2] = b.b * f; } g.setAttribute("color", new T.BufferAttribute(c, 3)); return g; }
  function glowMat(T, hex, op) { return new T.MeshBasicMaterial({ color: lin(T, hex), transparent: true, opacity: op || 0.5, blending: T.AdditiveBlending, depthWrite: false, toneMapped: false }); }
  function pool(T, par, geo, mat, max, ro) {
    const m = new T.InstancedMesh(geo, mat, Math.max(1, max)); m.count = 0; m.frustumCulled = false; m.instanceMatrix.setUsage(T.DynamicDrawUsage); if (ro != null) m.renderOrder = ro; par.add(m);
    return { m, k: 0, max: Math.max(1, max) };
  }
  function put(P, pos, s, q, sy) { if (P.k >= P.max || s <= 0.0001) return; _v.s.set(s, sy || s, s); _m[0].compose(pos, q || _q[7], _v.s); P.m.setMatrixAt(P.k++, _m[0]); }
  function endP(P) { P.m.count = P.k; P.m.instanceMatrix.needsUpdate = true; P.k = 0; }
  // импулс (ПД): ярко ядро + мек ореол, удължен по посоката на влакното
  function pulsePool(T, par, max, ro) { const g = new T.SphereGeometry(1, 12, 8); return { core: pool(T, par, g, new T.MeshBasicMaterial({ color: lin(T, 0x4dabf7), toneMapped: false }), max, (ro || 6) + 0.1), halo: pool(T, par, g, glowMat(T, COL.imp, 0.42), max, ro || 6) }; }
  function putPulse(PP, pos, dir, s, a) { _q[6].setFromUnitVectors(_v[7].set(0, 1, 0), dir); put(PP.core, pos, s * 0.55 * a, _q[6], s * 1.6 * a); put(PP.halo, pos, s * 1.5 * a, _q[6], s * 3.2 * a); }
  function endPulse(PP) { endP(PP.core); endP(PP.halo); }
  function canvasTex(T, w, h, draw) { const c = document.createElement("canvas"); c.width = w; c.height = h; const g = c.getContext("2d"); draw(g, w, h); const t = new T.CanvasTexture(c); t.anisotropy = 4; t.encoding = T.sRGBEncoding; return t; }
  function stdOnly(o) { const r = Object.assign({}, o); ["clearcoat", "clearcoatRoughness", "sheen", "transmission"].forEach(k => delete r[k]); return r; }
  function physMat(T, hex, o, real) {
    o = o || {};
    if (!real) return new T.MeshStandardMaterial(Object.assign({ color: lin(T, hex), roughness: 0.7, metalness: 0 }, stdOnly(o)));
    return new T.MeshPhysicalMaterial(Object.assign({ color: lin(T, hex), roughness: 0.55, metalness: 0, clearcoat: LOW() ? 0.3 : 0.55, clearcoatRoughness: 0.3, envMapIntensity: 0.8 }, o));
  }
  function shellMat(T, hex, op, o, real) {
    const m = physMat(T, hex, Object.assign({ transparent: true, depthWrite: false, roughness: 0.42, side: T.DoubleSide }, o || {}), real), U = { uOp: { value: op } }; m.userData.U = U;
    patch(m, "shell", U, null, fs => fs.replace("#include <common>", "#include <common>\nuniform float uOp;")
      .replace("#include <dithering_fragment>", "#include <dithering_fragment>\n{float fr=pow(1.0-abs(dot(normalize(vNormal),normalize(vViewPosition))),2.0);gl_FragColor.a=mix(uOp,min(0.92,uOp*2.4+0.25),fr);}"));
    return m;
  }
  function molM(T, real, o) {
    o = o || {};
    if (!real) return new T.MeshStandardMaterial(Object.assign({ color: 0xffffff, roughness: 0.6, metalness: 0, vertexColors: true }, stdOnly(o)));
    return new T.MeshPhysicalMaterial(Object.assign({ color: 0xffffff, vertexColors: true, roughness: 0.5, metalness: 0, clearcoat: 0.35, clearcoatRoughness: 0.4, envMapIntensity: 0.7 }, o));
  }
  function paintGeo(T, g, hex) {
    const p = g.attributes.position, n = p.count, c = new Float32Array(n * 3), b = lin(T, hex);
    for (let i = 0; i < n; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i), f = 0.8 + 0.18 * Math.sin(x * 1.9 + y * 1.3) * Math.cos(z * 1.7 - y * 1.1) + 0.06 * Math.sin(x * 5.3 - z * 4.1 + y * 3.7); c[3 * i] = b.r * f; c[3 * i + 1] = b.g * f; c[3 * i + 2] = b.b * f; }
    g.setAttribute("color", new T.BufferAttribute(c, 3)); return g;
  }
  const ld = (ctx, T, url) => (typeof MK !== "undefined" && MK.loadMesh ? MK.loadMesh(T, url).then(g => (ctx.dead ? null : g.clone())) : Promise.reject(new Error("MK")));
  // шейдърни добавки: верига от onBeforeCompile + отделен ключ на програмата (иначе three.js споделя програми между различни добавки)
  function patch(m, key, U, vs, fs) {
    const prev = m.onBeforeCompile, pk = m.customProgramCacheKey ? String(m.customProgramCacheKey.call(m)).slice(0, 80) : "";
    m.onBeforeCompile = function (sh, r) { if (typeof prev === "function") prev.call(this, sh, r); Object.keys(U || {}).forEach(k => { sh.uniforms[k] = U[k]; }); if (vs) sh.vertexShader = vs(sh.vertexShader); if (fs) sh.fragmentShader = fs(sh.fragmentShader); };
    m.customProgramCacheKey = () => pk + "|rc_" + key; m.needsUpdate = true; return m;
  }
  // позиция след инстанцията → поле на преместване f(p) в рамката на нивото (обектите са без собствена трансформация)
  const projVS = (decl, body) => vs => vs.replace("#include <common>", "#include <common>\n" + decl).replace("#include <project_vertex>",
    "vec4 mvPosition = vec4( transformed, 1.0 );\n#ifdef USE_INSTANCING\nmvPosition = instanceMatrix * mvPosition;\n#endif\n" + body + "\nmvPosition = modelViewMatrix * mvPosition;\ngl_Position = projectionMatrix * mvPosition;");
  // Vm → цвят (опорни точки като vcolor: покой синкаво-сиво → деполяризация червено)
  let VC = null;
  function vcol(T, v, out) {
    if (!VC) VC = ["#7f8fc9", "#c98a84", "#ff6b6b", "#c8102e"].map(h => new T.Color(h));
    const t = clamp((v + 90) / 120, 0, 1);
    if (t < 0.25) out.copy(VC[0]).lerp(VC[1], t / 0.25); else if (t < 0.6) out.copy(VC[1]).lerp(VC[2], (t - 0.25) / 0.35); else out.copy(VC[2]).lerp(VC[3], (t - 0.6) / 0.4);
    return out;
  }
  function scaleBar(T, len, label, size) { try { if (window.S1K && S1K.scale) return S1K.scale(T, len, label, { size: size || 0.4, th: len * 0.012 }); } catch (e) { /* без линийка */ } return null; }
  function lvl(ctx, G, key) { const g = new ctx.T.Group(); g.name = "lv_" + key; G.scene.add(g); ctx.LV[key] = { g, base: 1 }; return g; }
  function orgCredit(ctx, lv) {
    const ids = (ctx.org && ctx.org[lv]) || [], wrap = ctx.G && ctx.G.cv.parentElement; if (!wrap) return;
    if (ids.length && window.ORG && ORG.credit) { try { ORG.credit(wrap, ids); } catch (e) { /* без надпис */ } }
    const cr = wrap.querySelector(".credit3d.org"); if (cr) cr.style.display = ids.length ? "" : "none";
    wrap.querySelectorAll(".credit3d:not(.org)").forEach(e => { e.style.display = lv === "body" ? "" : "none"; });
  }
  function orgUse(ctx, lv, id) { ctx.org = ctx.org || {}; const a = ctx.org[lv] = ctx.org[lv] || []; if (a.indexOf(id) < 0) a.push(id); if (ctx.si >= 0 && LVL[ctx.si] === lv) orgCredit(ctx, lv); }

  // ---------- ПД: пръстен буфер с моделното време на всеки нов nT (+ съдба: проведен / отпаднал по пътя) ----------
  function spikeIn(ctx, V, dtm) {
    const S = ctx.spk;
    if (V.nT < S.lastN || V.tm < S.lastTm - 0.5) { S.n = 0; S.lastN = V.nT; S.lastTm = V.tm; return; }
    const dn = Math.min(6, V.nT - S.lastN);
    for (let j = 0; j < dn; j++) { const k = S.h = (S.h + 1) % S.N; S.t[k] = S.lastTm + dtm * (j + 1) / dn; S.f[k] = (V.fr > 1 && ctx.rnd() > V.fC / V.fr) ? 0.3 + 0.35 * ctx.rnd() : 1; S.n = Math.min(S.N, S.n + 1); }
    if (dn > 0) S.last = S.t[S.h];
    S.lastN = V.nT; S.lastTm = V.tm;
  }
  // аферентите в кожата: честота fPC…fSA2 → собствени импулси (натрупване на фаза в моделно време)
  function affIn(ctx, V, dtm) {
    const A = ctx.aff, f = [V.fRA, V.fSA1, V.fSA2, V.fPC];
    for (let k = 0; k < 4; k++) { const a = A[k]; a.ph += Math.max(0, num(f[k], 0)) * dtm / 1000; if (a.ph >= 1) { a.ph -= Math.floor(a.ph); a.h = (a.h + 1) % 8; a.t[a.h] = V.tm; a.n = Math.min(8, a.n + 1); } }
  }

  // =====================================================================================
  // НИВО 1: ТЯЛО (1 ед. = 1/3 m; седнало, лице към +z, дясната страна при x < 0)
  // =====================================================================================
  const BS = 3;
  function buildBody(ctx, T, G) {
    const g = lvl(ctx, G, "body"), R = new T.Group(); R.scale.setScalar(BS); R.position.set(0, -0.19 * BS, -0.18 * BS); g.add(R); ctx.bR = R;
    ctx.bPP = pulsePool(T, R, 24, 6);
    ld(ctx, T, "m/patient.txt").then(gm => { if (ctx.dead || !gm) return; onBody(ctx, T, gm); }).catch(e => { if (!ctx.dead) console.warn("receptor-3d: body", e && e.message); });
  }
  function skinShader(m, U) {
    patch(m, "skinF", U, vs => vs.replace("#include <common>", "#include <common>\nattribute float aArm;varying float vArm;").replace("#include <begin_vertex>", "#include <begin_vertex>\nvArm=aArm;"),
      fs => fs.replace("#include <common>", "#include <common>\nuniform float uOp;varying float vArm;")
      .replace("#include <dithering_fragment>", "#include <dithering_fragment>\n{float fr=pow(1.0-abs(dot(normalize(vNormal),normalize(vViewPosition))),1.7);gl_FragColor.a=mix(uOp,0.96,fr)*vArm;}"));
  }
  // Само дясната ръка (без цялото тяло): върховете до D от пътя на нерва, свързани по мрежата с върха на пръста
  // (бедрото до дланта отпада, защото не е свързано с ръката в този радиус). aArm избледнява към рамото и към ръба.
  function armOnly(T, g, path, D, s0, s1) {
    const P = g.attributes.position.array, n = P.length / 3, I = g.index ? g.index.array : null, nt = (I ? I.length : n) / 3, vi = k => (I ? I[k] : k);
    const cum = [0]; for (let k = 0; k + 1 < path.length; k++) cum.push(cum[k] + path[k].distanceTo(path[k + 1]));
    const w = new Float32Array(n), inn = new Uint8Array(n), canon = new Int32Array(n), map = new Map(), sm = x => (x <= 0 ? 0 : x >= 1 ? 1 : x * x * (3 - 2 * x));
    let seed = -1, sd = 1e9;
    for (let i = 0; i < n; i++) {
      const x = P[3 * i], y = P[3 * i + 1], z = P[3 * i + 2]; let bd = 1e9, bs = 0, bx = 0;
      for (let k = 0; k + 1 < path.length; k++) { const a = path[k], b = path[k + 1], ex = b.x - a.x, ey = b.y - a.y, ez = b.z - a.z, L2 = ex * ex + ey * ey + ez * ez, t = Math.max(0, Math.min(1, ((x - a.x) * ex + (y - a.y) * ey + (z - a.z) * ez) / L2)),
        dx = x - a.x - t * ex, dy = y - a.y - t * ey, dz = z - a.z - t * ez, d = dx * dx + dy * dy + dz * dz; if (d < bd) { bd = d; bs = cum[k] + t * (cum[k + 1] - cum[k]); bx = a.x + t * ex; } }
      bd = Math.sqrt(bd); inn[i] = bd < D && bs < s1 && !(bs > 0.45 && x > bx + 0.058) ? 1 : 0; /* над лакътя: без гръдната стена (медиално от ръката) */ w[i] = (1 - sm((bd - D * 0.8) / (D * 0.2))) * (1 - sm((bs - s0) / (s1 - s0))); if (bs > 0.45) w[i] *= 1 - sm((x - bx - 0.026) / 0.032);
      const key = Math.round(x * 2e4) + "," + Math.round(y * 2e4) + "," + Math.round(z * 2e4), c = map.get(key); if (c === undefined) { map.set(key, i); canon[i] = i; } else canon[i] = c;
      const q = path[0], ds = (x - q.x) * (x - q.x) + (y - q.y) * (y - q.y) + (z - q.z) * (z - q.z); if (ds < sd) { sd = ds; seed = i; }
    }
    const par = new Int32Array(n); for (let i = 0; i < n; i++) par[i] = i; const find = a => { while (par[a] !== a) { par[a] = par[par[a]]; a = par[a]; } return a; };
    for (let t = 0; t < nt; t++) { const a = vi(3 * t), b = vi(3 * t + 1), c = vi(3 * t + 2); if (inn[a] && inn[b] && inn[c]) { const ra = find(canon[a]); par[find(canon[b])] = ra; par[find(canon[c])] = ra; } }
    const root = find(canon[seed]), remap = new Int32Array(n).fill(-1), pos = [], nor = [], col = [], aw = [], idx = [], N = g.attributes.normal.array, C = g.attributes.color ? g.attributes.color.array : null, cs = C ? g.attributes.color.itemSize : 3;
    for (let t = 0; t < nt; t++) { const a = vi(3 * t), b = vi(3 * t + 1), c = vi(3 * t + 2); if (!(inn[a] && inn[b] && inn[c]) || find(canon[a]) !== root) continue;
      [a, b, c].forEach(v => { if (remap[v] < 0) { remap[v] = pos.length / 3; pos.push(P[3 * v], P[3 * v + 1], P[3 * v + 2]); nor.push(N[3 * v], N[3 * v + 1], N[3 * v + 2]); if (C) col.push(C[cs * v], C[cs * v + 1], C[cs * v + 2]); aw.push(w[v]); } idx.push(remap[v]); }); }
    const o = new T.BufferGeometry(); o.setAttribute("position", new T.Float32BufferAttribute(pos, 3)); o.setAttribute("normal", new T.Float32BufferAttribute(nor, 3)); if (C) o.setAttribute("color", new T.Float32BufferAttribute(col, 3));
    o.setAttribute("aArm", new T.Float32BufferAttribute(aw, 1)); o.setIndex(idx); o.computeBoundingSphere(); return o;
  }
  function onBody(ctx, T, g) {
    if (ctx.dead) return; const R = ctx.bR, real = ctx.real, V = (x, y, z) => new T.Vector3(x, y, z);
    g.computeVertexNormals(); const P = g.attributes.position.array, n = P.length / 3;
    let top = -9; for (let i = 0; i < n; i++) if (P[3 * i + 1] > top) top = P[3 * i + 1];
    let zB = 9, zF = -9; for (let i = 0; i < n; i++) { const x = P[3 * i], y = P[3 * i + 1], z = P[3 * i + 2]; if (Math.abs(x) < 0.03 && y > top - 0.12 && y < top - 0.06) { if (z < zB) zB = z; if (z > zF) zF = z; } }
    // кожа: полупрозрачна по Френел (нервът и гръбначният мозък се виждат през нея)
    const U = ctx.skinU = { uOp: { value: real ? 0.5 : 0.55 } };
    const pre = new T.Mesh(g, new T.MeshBasicMaterial({ colorWrite: false, depthWrite: true, transparent: true, polygonOffset: true, polygonOffsetFactor: 1, polygonOffsetUnits: 2 })); pre.renderOrder = 2.5; R.add(pre);
    const smat = real ? new T.MeshPhysicalMaterial({ vertexColors: true, roughness: 0.56, clearcoat: ctx.low ? 0 : 0.14, clearcoatRoughness: 0.5, envMapIntensity: 0.5, transparent: true, depthWrite: true, emissive: lin(T, COL.s1), emissiveIntensity: 0 })
      : new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.8, envMapIntensity: 0.2, transparent: true, depthWrite: true });
    skinShader(smat, U); smat.depthFunc = T.LessEqualDepth; const skin = new T.Mesh(g, smat); skin.renderOrder = 3; R.add(skin);
    // връх на показалеца (дясната ръка виси до бедрото): най-предната точка на пръстите
    let tip = V(-0.239, 0.068, 0.423), bz = -9;
    for (let i = 0; i < n; i++) { const x = P[3 * i], y = P[3 * i + 1], z = P[3 * i + 2]; if (x < -0.15 && x > -0.32 && y > -0.04 && y < 0.12 && z > 0.3 && z > bz) { bz = z; tip.set(x, y, z); } }
    // ос на пръста: от средата на близките върхове към върха
    const ax = V(0, 0, 0); { let c = 0; for (let i = 0; i < n; i++) { const dx = P[3 * i] - tip.x, dy = P[3 * i + 1] - tip.y, dz = P[3 * i + 2] - tip.z; if (dx * dx + dy * dy + dz * dz < 0.035 * 0.035) { ax.x += P[3 * i]; ax.y += P[3 * i + 1]; ax.z += P[3 * i + 2]; c++; } } if (c) ax.multiplyScalar(1 / c); ax.subVectors(tip, ax).normalize(); if (!(ax.lengthSq() > 0.5)) ax.set(0, -0.5, 0.86).normalize(); }
    ctx.bTip = tip.clone(); ctx.bAx = ax.clone();
    // сонда на стойка (тактилен стимулатор): върхът опира във възглавничката на пръста по оста му
    {
      const pm = physMat(T, 0x9aa1a8, { roughness: 0.3, metalness: 0.8 }, real), dm = physMat(T, 0x495057, { roughness: 0.5, metalness: 0.3 }, real), pg = new T.Group();
      const body = new T.Mesh(new T.CylinderGeometry(0.009, 0.009, 0.06, 16), dm); body.position.y = 0.045; pg.add(body);
      const rod = new T.Mesh(new T.CylinderGeometry(0.0025, 0.0025, 0.03, 10), pm); rod.position.y = 0.012; pg.add(rod);
      const tp = new T.Mesh(new T.SphereGeometry(0.0034, 14, 10), pm); tp.position.y = -0.003; pg.add(tp);
      pg.quaternion.setFromUnitVectors(V(0, 1, 0), ax); R.add(pg); ctx.bProbe = pg;
      ctx.bProbeBase = tip.clone();
    }
    // гръбначен мозък: средна линия, ≈5 cm пред кожата на гърба (от формата на тялото)
    const cordY = [0.71, 0.64, 0.56, 0.48, 0.4, 0.33, 0.27], cordP = cordY.map(y => { let zm = 9; for (let i = 0; i < n; i++) { const x = P[3 * i], yy = P[3 * i + 1], z = P[3 * i + 2]; if (Math.abs(x) < 0.04 && Math.abs(yy - y) < 0.02 && z < zm) zm = z; } return V(0, y, (zm < 8 ? zm : -0.08) + (y > 0.62 ? 0.04 : 0.05)); });
    ctx.cordM = physMat(T, COL.cord, { roughness: 0.5, transparent: true, opacity: 0.85 }, real);
    const cordG = tube(T, cordP, 0.0055, 48, 12); const cordMesh = new T.Mesh(cordG, ctx.cordM); cordMesh.renderOrder = 1; R.add(cordMesh);
    // нерв на ръката: показалец → длан → китка → предмишница → лакът → мишница → аксила → плексус → C7 (точки по формата на ръката)
    const d = V(tip.x, tip.y, tip.z), hand = [d, V(tip.x - 0.008, tip.y + 0.03, tip.z - 0.05), V(-0.25, 0.12, 0.33), V(-0.25, 0.2, 0.24), V(-0.245, 0.25, 0.12), V(-0.235, 0.29, 0.025), V(-0.228, 0.42, 0.0), V(-0.19, 0.55, -0.01), V(-0.08, 0.635, -0.035), V(-0.012, cordP[1].y - 0.01, cordP[1].z)];
    ctx.nerveM = physMat(T, COL.myel, { roughness: 0.42, emissive: lin(T, COL.myel), emissiveIntensity: 0.12 }, real);
    const nG = tube(T, hand, 0.0042, 90, 8), nm = new T.Mesh(nG, ctx.nerveM); nm.renderOrder = 1; R.add(nm); ctx.bNerve = nm;
    { const aG = armOnly(T, g, hand.slice(0, 8), 0.1, 0.63, 0.76); pre.geometry = aG; skin.geometry = aG; g.dispose(); }   // остава само ръката; тялото и столът ги няма
    // мозък (Sketchfab) в черепа; пътят продължава по гръбначния мозък → продълговат мозък → таламус → S1
    const per = mkPath(T, hand, 80); ctx.bPer = per;
    const finish = marks => {
      const upC = [cordP[1], cordP[0]].concat(marks ? [marks.bs, marks.med, marks.th, marks.s1] : [V(0, top - 0.12, (zB + zF) / 2)]);
      ctx.bCen = mkPath(T, upC, 60);
      if (marks && !ctx.bCordUp) { const cu = new T.Mesh(tube(T, [cordP[1], cordP[0], marks.bs.clone().lerp(cordP[0], 0.5), marks.bs, marks.med], 0.0055, 24, 12), ctx.cordM); cu.renderOrder = 1; R.add(cu); ctx.bCordUp = cu; }   // гръбначният мозък стига до ствола (без празнина)
      ctx.bA = { finger: tip.clone().add(V(-0.03, -0.01, 0.02)), armN: hand[4].clone().add(V(-0.04, -0.01, 0.02)), cord: cordP[3].clone().add(V(0.0, 0, -0.06)), s1: marks ? marks.s1.clone().add(V(0.03, 0.03, 0)) : V(0.05, top - 0.03, 0), myel: hand[6].clone().add(V(-0.05, 0, 0)) };
    };
    finish(null);
    if (window.ORG && ORG.load) ORG.load("brain", { clearcoat: 0.3, tint: [0.9, 0.86, 0.9], deepen: -0.45 }).then(o => { if (ctx.dead) { o.userData.dispose(); return; } ctx.brD = o.userData.dispose; const B = placeBrain(ctx, T, R, o, { top, zB, zF }); const mk = brainMarks(T, B, R); finish(mk); hotSpot(ctx, T, B, mk.s1, 0.026, "bH"); orgUse(ctx, "body", "brain"); }).catch(() => {});
    if (ctx.msg) { ctx.msg.remove(); ctx.msg = null; }
  }
  // мозък: ориентация по мозъчния ствол (както в hpaxis-3d), вписан в черепа; отпред = +z, лявата хемисфера = +x
  function placeBrain(ctx, T, R, o, head) {
    const h = new T.Group(); h.add(o); h.rotation.y = 0.888; ORG.fit(h, 1);
    o.traverse(m => { if (m.isMesh) { m.material.transparent = true; m.material.opacity = 0.88; m.renderOrder = 1.2; m.material.color.multiply(new T.Color(0.86, 0.8, 0.84)); if (!ctx.real) { m.material.clearcoat = 0; m.material.envMapIntensity = 0.3; } } });
    const B = new T.Group(); B.add(h); B.updateMatrixWorld(true);
    const pts = brainPts(T, h); let bb = new T.Box3().setFromPoints(pts); const Hh = bb.max.y - bb.min.y;
    let sx = 0, c = 0; pts.forEach(p => { if (p.y < bb.min.y + 0.2 * Hh) { sx += p.x; c++; } }); const xb = c ? sx / c : 0;
    if (xb < (bb.min.x + bb.max.x) / 2) { h.rotation.y += Math.PI; h.position.x = -h.position.x; h.position.z = -h.position.z; pts.forEach(p => { p.x = -p.x; p.z = -p.z; }); bb = new T.Box3().setFromPoints(pts); }
    const Lx = bb.max.x - bb.min.x, zc = (bb.min.z + bb.max.z) / 2, Lb = clamp(0.8 * (head.zF - head.zB), 0.14, 0.18), k = Lb / Lx; B.rotation.y = Math.PI / 2; B.scale.setScalar(k);
    const cy = (bb.min.y + bb.max.y) / 2, cz = (head.zB + head.zF) / 2 - 0.006, yTop = head.top - 0.014, ccx = (bb.min.x + bb.max.x) / 2;
    B.position.set(-k * zc, yTop - k * (bb.max.y - cy) - k * cy, cz + k * ccx); R.add(B); return B;
  }
  function brainPts(T, root) { const pts = [], v = new T.Vector3(); root.updateMatrixWorld(true); root.traverse(m => { if (!m.isMesh) return; const a = m.geometry.attributes.position, st = Math.max(1, Math.floor(a.count / 3000)); for (let i = 0; i < a.count; i += st) pts.push(v.fromBufferAttribute(a, i).applyMatrix4(m.matrixWorld).clone()); }); return pts; }
  // ориентири в рамката par (отпред +z, ляво +x): дъно на ствола, продълговат мозък, ляв таламус (VPL), S1 за ръката (ляво, постцентрално)
  function brainMarks(T, B, par) {
    par.updateMatrixWorld(true); const inv = new T.Matrix4().copy(par.matrixWorld).invert(), pts = brainPts(T, B).map(p => p.applyMatrix4(inv));
    const bb = new T.Box3().setFromPoints(pts), H = bb.max.y - bb.min.y, Lz = bb.max.z - bb.min.z, W = bb.max.x - bb.min.x, cx = (bb.min.x + bb.max.x) / 2;
    let bx = 0, bz = 0, c = 0; pts.forEach(p => { if (p.y < bb.min.y + 0.1 * H) { bx += p.x; bz += p.z; c++; } }); if (c) { bx /= c; bz /= c; } else { bx = cx; bz = (bb.min.z + bb.max.z) / 2; }
    const bs = new T.Vector3(bx, bb.min.y + 0.01 * H, bz), med = new T.Vector3(bx, bb.min.y + 0.17 * H, bz + 0.02 * Lz);
    const th = new T.Vector3(cx + 0.09 * W, bb.min.y + 0.5 * H, bb.min.z + 0.47 * Lz);
    const ty = bb.min.y + 0.84 * H, tz = bb.min.z + 0.44 * Lz; let s1 = null, mx = -1e9;
    pts.forEach(p => { if (Math.abs(p.y - ty) < 0.05 * H && Math.abs(p.z - tz) < 0.05 * Lz && p.x > mx) { mx = p.x; s1 = p; } });
    if (!s1) s1 = new T.Vector3(cx + 0.4 * W, ty, tz);
    return { bs, med, th, s1: s1.clone(), bb, H, Lz, W, cx };
  }
  // светене на S1 върху самата кора (емисия по разстояние в обектните координати на всяка мрежа)
  function hotSpot(ctx, T, B, pW, rW, key) {
    const par = B.parent; par.updateMatrixWorld(true); const wp = pW.clone().applyMatrix4(par.matrixWorld), U = ctx[key] = { uHI: { value: 0 }, uHC: { value: lin(T, COL.s1) } }, sc = new T.Vector3();
    B.traverse(m => { if (!m.isMesh) return; m.updateMatrixWorld(true); const lp = m.worldToLocal(wp.clone()); m.getWorldScale(sc); const r = rW * par.getWorldScale(new T.Vector3()).x / Math.max(1e-6, sc.x);
      const Um = { uHP: { value: lp }, uHR: { value: r }, uHI: U.uHI, uHC: U.uHC };
      patch(m.material, "hot", Um, null, fs => fs.replace("#include <common>", "#include <common>\nuniform vec3 uHP; uniform float uHR; uniform float uHI; uniform vec3 uHC;")
        .replace("#include <emissivemap_fragment>", "#include <emissivemap_fragment>\n{float hd=distance(vOP,uHP)/uHR; totalEmissiveRadiance += uHC*uHI*exp(-hd*hd);}")
        .replace("#include <dithering_fragment>", "#include <dithering_fragment>\n{float hd=distance(vOP,uHP)/uHR; gl_FragColor.a=max(gl_FragColor.a,min(0.95,0.45*uHI*exp(-hd*hd)));}")); });
  }
  function updBody(ctx, V, dt, t, i) {
    const R = ctx.bR; if (!R || !ctx.bPer) return; const last = i === 6, PP = ctx.bPP, S = ctx.spk, v = _v[1], w = _v[2], dir = _v[3];
    // сонда: натиск ∝ stim (уголемен 4× за да се вижда в мащаба на тялото)
    if (ctx.bProbe) ctx.bProbe.position.copy(ctx.bProbeBase).addScaledVector(ctx.bAx, 0.004 - 0.012 * V.nS);
    if (ctx.skinU && ctx.skinU.uOp) { /* кожата остава полупрозрачна */ }
    if (ctx.nerveM) { ctx.nerveM.emissiveIntensity = 0.1 + 0.25 * clamp(V.fC / 120, 0, 1); }
    // миелин: при невропатия по-тънък нерв
    if (ctx.bNerve) { const k = 0.55 + 0.45 * V.nMy; ctx.bNerve.scale.setScalar(1); ctx.bNerve.material.opacity = 1; ctx.nerveM.color.copy(lin(ctx.T, COL.myel)).multiplyScalar(0.75 + 0.35 * k); }
    // импулси: периферия със скорост cv (истинско време ×20 забавяне), център — 50 m/s; отпадналите угасват по пътя
    const Lp = ctx.bPer.L, Lc = ctx.bCen ? ctx.bCen.L : 0, cv = Math.max(1, V.cv), sz = 0.015 * (last ? 1.1 : 1);
    for (let j = 0; j < S.n; j++) { const k = (S.h - j + S.N) % S.N, age = V.tm - S.t[k]; if (age < 0) continue;
      const s = cv * age / 1000 * 1, sp = s / Lp; let a = 1;
      if (sp < 1) { if (sp > S.f[k]) continue; a = S.f[k] < 1 ? clamp((S.f[k] - sp) / 0.12, 0, 1) : 1; pathAt(ctx.bPer, sp, v); pathAt(ctx.bPer, Math.min(1, sp + 0.01), w); }
      else { if (S.f[k] < 1 || !ctx.bCen) continue; const sc = (age - Lp / cv * 1000) * 50 / 1000 / Lc; if (sc > 1.05) continue; a = clamp((1.05 - sc) / 0.08, 0, 1); pathAt(ctx.bCen, sc, v); pathAt(ctx.bCen, Math.min(1, sc + 0.01), w); }
      dir.subVectors(w, v); if (dir.lengthSq() < 1e-12) dir.set(0, 1, 0); dir.normalize(); putPulse(PP, v, dir, sz, a); }
    endPulse(PP);
    if (ctx.bH) ctx.bH.uHI.value = 3.2 * V.nCtx * (0.85 + 0.15 * Math.sin(t * 5));
  }

  // =====================================================================================
  // НИВО 2: КОЖА НА ВЪЗГЛАВНИЧКАТА НА ПРЪСТА В РАЗРЕЗ (1 ед. = 0,1 mm; срезът е при z = ZF, отгоре е повърхността)
  // =====================================================================================
  const SX0 = -15, SX1 = 15, SY0 = -27.5, SY1 = 1.25, SZ0 = -5, ZF = 5, RP_ = 4.6;
  const gB = (x, c, w) => Math.exp(-((x - c) * (x - c)) / (w * w));
  const wrapR = x => { const m = ((x % RP_) + RP_) % RP_; return m > RP_ / 2 ? m - RP_ : m; };   // −2,3…2,3 около гребена
  const ySurf = x => 0.32 * Math.cos(2 * Math.PI * x / RP_);                                           // папиларни гребени (пръстов отпечатък)
  const yCorn = x => ySurf(x) - 2.6;                                                                    // рогов слой ≈0,26 mm
  const yJun = x => { const m = wrapR(x); return -5.6 - 1.2 * gB(m, 0, 0.55) - 0.6 * (gB(m, 2.3, 0.5) + gB(m, -2.3, 0.5)) + 0.95 * (gB(m, 1.15, 0.42) + gB(m, -1.15, 0.42)); };
  const yDer = x => -17 + 0.5 * Math.sin(x * 0.7 + 0.4);
  // холове в предната стена (телцата са разрязани: виждат се отвътре)
  const SHOLE = [[1.15, -5.85, 0.48, 1.1], [-8, -13.5, 3.62, 0.63], [6.5, -22.3, 4.7, 2.8]];
  function skinTex(T) {
    const CW = LOW() ? 768 : 1024, CH = Math.round(CW * (SY1 - SY0) / (SX1 - SX0)), kx = CW / (SX1 - SX0), ky = CH / (SY1 - SY0);
    const X = x => (x - SX0) * kx, Y = y => (SY1 - y) * ky, R = RNG(7);
    return canvasTex(T, CW, CH, (c) => {
      // подкожие: мастни клетки (Вороной), тънки септи
      c.fillStyle = "#8a4a46"; c.fillRect(0, 0, CW, CH);
      const S = []; for (let y = SY0 - 1; y < -16; y += 0.78) for (let x = SX0 - 1; x < SX1 + 1; x += 0.9) S.push([x + (R() - 0.5) * 0.55 + ((Math.round(y / 0.78) & 1) ? 0.45 : 0), y + (R() - 0.5) * 0.4]);
      const B = 1.1;
      S.forEach((s, i) => { let Pp = [[s[0] - B, s[1] - B], [s[0] + B, s[1] - B], [s[0] + B, s[1] + B], [s[0] - B, s[1] + B]];
        for (let j = 0; j < S.length && Pp.length > 2; j++) { const q = S[j], dx = q[0] - s[0], dy = q[1] - s[1]; if (j === i || dx * dx + dy * dy > 4 * B * B) continue; Pp = clipH(Pp, dx, dy, (dx * (s[0] + q[0]) + dy * (s[1] + q[1])) / 2); }
        if (Pp.length < 3) return; let cx = 0, cy = 0; Pp.forEach(p => { cx += p[0]; cy += p[1]; }); cx /= Pp.length; cy /= Pp.length;
        c.beginPath(); Pp.forEach((p, k) => { const px = X(cx + (p[0] - cx) * 0.93), py = Y(cy + (p[1] - cy) * 0.93); k ? c.lineTo(px, py) : c.moveTo(px, py); }); c.closePath();
        const gr = c.createRadialGradient(X(cx), Y(cy), 1, X(cx), Y(cy), 0.6 * kx); const l = 0.9 + 0.12 * R();
        gr.addColorStop(0, `rgb(${Math.round(214 * l)},${Math.round(150 * l)},${Math.round(140 * l)})`); gr.addColorStop(1, `rgb(${Math.round(186 * l)},${Math.round(118 * l)},${Math.round(110 * l)})`);
        c.fillStyle = gr; c.fill(); c.strokeStyle = "rgba(110,52,50,.55)"; c.lineWidth = 1; c.stroke();
        if (R() < 0.12) { c.fillStyle = "#4f3558"; c.beginPath(); c.ellipse(X(Pp[0][0] * 0.9 + cx * 0.1), Y(Pp[0][1] * 0.9 + cy * 0.1), 2.2, 1.2, R() * 3, 0, 6.283); c.fill(); } });
      // септи на лобулите
      c.strokeStyle = "rgba(120,58,56,.9)"; c.lineWidth = 3; for (let k = 0; k < 7; k++) { c.beginPath(); let x = SX0 + 4 * k + R() * 2, y = -17.5; c.moveTo(X(x), Y(y)); for (let s = 0; s < 12; s++) { x += (R() - 0.5) * 2.2; y -= 1.4; c.lineTo(X(x), Y(y)); } c.stroke(); }
      // дерма: папиларна (фина, по-светла) и ретикуларна (груби вълнисти снопове колаген)
      const path = (f, x0, x1, st) => { for (let x = x0; x <= x1 + 1e-6; x += st) c.lineTo(X(x), Y(f(x))); };
      c.beginPath(); c.moveTo(X(SX0), Y(yDer(SX0))); path(yDer, SX0, SX1, 0.2); path(yJun, SX1, SX0, -0.05); c.closePath();
      const gd = c.createLinearGradient(0, Y(-5), 0, Y(-18)); gd.addColorStop(0, "#c47a74"); gd.addColorStop(0.22, "#ad6159"); gd.addColorStop(1, "#8e4b47"); c.fillStyle = gd; c.fill();
      c.save(); c.clip();
      for (let k = 0; k < 520; k++) { const x = SX0 - 2 + R() * 34, y = -18 + R() * 10, a = (R() - 0.5) * 0.5, L0 = 2 + R() * 4; c.strokeStyle = "rgba(74,24,32,.55)"; c.lineWidth = 3; c.beginPath(); for (let s = 0; s <= 10; s++) { const u = s / 10, px = x + Math.cos(a) * L0 * u, py = y + Math.sin(a) * L0 * u + 0.18 * Math.sin(u * 8 + k); s ? c.lineTo(X(px), Y(py)) : c.moveTo(X(px), Y(py)); } c.stroke(); }
      for (let k = 0; k < 1500; k++) { const x = SX0 + R() * 30, y = -18 + R() * 13.5, deep = y < -8, L0 = deep ? 1.6 + R() * 3 : 0.3 + R() * 0.5, a = deep ? (R() - 0.5) * 0.6 : R() * 6.28;
        c.strokeStyle = R() < 0.5 ? `rgba(226,156,146,${deep ? 0.6 : 0.42})` : `rgba(96,36,40,${deep ? 0.5 : 0.3})`; c.lineWidth = deep ? 5 + R() * 6 : 2.5; c.beginPath();
        for (let s = 0; s <= 6; s++) { const u = s / 6, px = x + Math.cos(a) * L0 * u, py = y + Math.sin(a) * L0 * u + 0.12 * Math.sin(u * 9 + k); s ? c.lineTo(X(px), Y(py)) : c.moveTo(X(px), Y(py)); } c.stroke(); }
      for (let k = 0; k < 260; k++) { c.fillStyle = "rgba(79,53,88,.8)"; c.beginPath(); c.ellipse(X(SX0 + R() * 30), Y(-18 + R() * 13), 2.4, 1, (R() - 0.5) * 0.6, 0, 6.283); c.fill(); }
      // капилярни бримки в папилите
      for (let x0 = -RP_ * 3; x0 < 16; x0 += RP_) [-1.15, 1.15].forEach(o => { const xc = x0 + o; if (xc < SX0 + 0.5 || xc > SX1 - 0.5) return; c.strokeStyle = "rgba(120,30,34,.55)"; c.lineWidth = 2; c.beginPath(); c.moveTo(X(xc - 0.12), Y(-7.6)); c.quadraticCurveTo(X(xc), Y(yJun(xc) - 0.1), X(xc + 0.12), Y(-7.6)); c.stroke(); });
      c.restore();
      // жив епидермис: редове кератиноцити, следващи границата (базален → бодлив → зърнест), споделени ъгли
      c.beginPath(); c.moveTo(X(SX0), Y(yJun(SX0))); path(yJun, SX0, SX1, 0.05); path(yCorn, SX1, SX0, -0.1); c.closePath(); c.fillStyle = "#b9787a"; c.fill();
      const W0 = [1.3, 1, 1, 1, 1, 1, 1, 1, 0.55, 0.5, 0.45], cum = [0]; W0.forEach(w => cum.push(cum[cum.length - 1] + w)); const tot = cum[cum.length - 1];
      const yRow = (k, x) => yJun(x) + (yCorn(x) - yJun(x)) * cum[k] / tot;
      for (let k = 0; k < W0.length; k++) {
        const cw = k === 0 ? 0.1 : k < 8 ? 0.17 : 0.24, gran = k >= 8; let x = SX0 - R() * cw;
        while (x < SX1) { const w = cw * (0.8 + 0.4 * R()), xa = x, xb = x + w, ja = (R() - 0.5) * cw * 0.25, jb = (R() - 0.5) * cw * 0.25; x = xb;
          c.beginPath(); c.moveTo(X(xa), Y(yRow(k, xa))); c.lineTo(X((xa + xb) / 2), Y(yRow(k, (xa + xb) / 2))); c.lineTo(X(xb), Y(yRow(k, xb))); c.lineTo(X(xb + jb), Y(yRow(k + 1, xb + jb))); c.lineTo(X((xa + xb) / 2), Y(yRow(k + 1, (xa + xb) / 2))); c.lineTo(X(xa + ja), Y(yRow(k + 1, xa + ja))); c.closePath();
          const l = 0.88 + 0.2 * R(); c.fillStyle = k === 0 ? `rgb(${Math.round(150 * l)},${Math.round(92 * l)},${Math.round(112 * l)})` : gran ? `rgb(${Math.round(190 * l)},${Math.round(122 * l)},${Math.round(122 * l)})` : `rgb(${Math.round(196 * l)},${Math.round(132 * l)},${Math.round(134 * l)})`;
          c.fill(); c.strokeStyle = "rgba(96,46,62,.55)"; c.lineWidth = 0.8; c.stroke();
          const xm = (xa + xb) / 2, ym = (yRow(k, xm) + yRow(k + 1, xm)) / 2, hh = Math.abs(yRow(k + 1, xm) - yRow(k, xm)) * ky;
          c.fillStyle = k === 0 ? "#3f2a52" : "#5a3d66"; c.beginPath(); c.ellipse(X(xm), Y(ym), k === 0 ? 1.3 : gran ? 1.9 : 1.6, Math.max(0.6, k === 0 ? hh * 0.32 : gran ? hh * 0.18 : hh * 0.26), 0, 0, 6.283); c.fill();
          if (gran) { c.fillStyle = "rgba(70,30,60,.8)"; for (let q = 0; q < 3; q++) c.fillRect(X(xa + R() * w), Y(ym + (R() - 0.5) * 0.06), 1.4, 1.4); } }
      }
      // рогов слой: плътни ламели без ядра, вълнисти; спирален потен канал през гребена
      c.beginPath(); c.moveTo(X(SX0), Y(yCorn(SX0))); path(yCorn, SX0, SX1, 0.1); path(ySurf, SX1, SX0, -0.1); c.closePath(); c.fillStyle = "#c48a80"; c.fill();
      c.save(); c.clip(); for (let k = 1; k < 26; k++) { const f = k / 26; c.strokeStyle = k % 3 ? "rgba(150,82,78,.35)" : "rgba(226,170,160,.35)"; c.lineWidth = 1; c.beginPath(); for (let x = SX0; x <= SX1; x += 0.15) { const y = yCorn(x) + (ySurf(x) - yCorn(x)) * f + 0.03 * Math.sin(x * 7 + k); x === SX0 ? c.moveTo(X(x), Y(y)) : c.lineTo(X(x), Y(y)); } c.stroke(); }
      [0, RP_ * 2].forEach(xc => { c.strokeStyle = "rgba(120,60,64,.8)"; c.lineWidth = 2; c.beginPath(); for (let s = 0; s <= 40; s++) { const u = s / 40, y = yCorn(xc) - 0.6 + (ySurf(xc) - yCorn(xc) + 0.6) * u, x = xc + 0.18 * Math.sin(u * 6 * Math.PI); s ? c.lineTo(X(x), Y(y)) : c.moveTo(X(x), Y(y)); } c.stroke(); });
      c.restore();
      // тъмен ръб около разрязаните телца (сянка на кухината)
      SHOLE.forEach(h => { c.strokeStyle = "rgba(60,24,30,.55)"; c.lineWidth = 5; c.beginPath(); c.ellipse(X(h[0]), Y(h[1]), h[2] * kx, h[3] * ky, 0, 0, 6.283); c.stroke(); });
    });
  }
  function clipH(P, nx, ny, c) {
    const o = []; for (let k = 0; k < P.length; k++) { const a = P[k], b = P[(k + 1) % P.length], da = nx * a[0] + ny * a[1] - c, db = nx * b[0] + ny * b[1] - c;
      if (da <= 0) o.push(a); if ((da < 0) !== (db < 0)) { const t = da / (da - db); o.push([a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t]); } }
    return o;
  }
  // мрежа на блока: предна стена (срез), странични стени, горна повърхност (гребени)
  function gridGeo(T, nu, nv, fn) {
    const P = new Float32Array((nu + 1) * (nv + 1) * 3), UV = new Float32Array((nu + 1) * (nv + 1) * 2), I = [], o = [0, 0, 0, 0, 0];
    for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) { fn(i / nu, j / nv, o); const k = j * (nu + 1) + i; P[3 * k] = o[0]; P[3 * k + 1] = o[1]; P[3 * k + 2] = o[2]; UV[2 * k] = o[3]; UV[2 * k + 1] = o[4]; }
    for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) { const a = j * (nu + 1) + i, b = a + 1, c = a + nu + 1, d = c + 1; I.push(a, b, d, a, d, c); }
    const g = new T.BufferGeometry(); g.setAttribute("position", new T.BufferAttribute(P, 3)); g.setAttribute("uv", new T.BufferAttribute(UV, 2)); g.setIndex(I); g.computeVertexNormals(); return g;
  }
  const DENT = "uniform float uInd; uniform vec2 uIC; uniform float uIW; uniform float uTop; uniform float uLam;";
  const DENTB = "{vec2 dd=mvPosition.xz-uIC; mvPosition.y -= uInd*exp(-dot(dd,dd)/uIW)*exp(min(0.0,mvPosition.y-uTop)/uLam);}";
  function dentMat(ctx, m, key) { return patch(m, "dent" + key, ctx.sU, projVS(DENT, DENTB), null); }
  function buildSkin(ctx, T, G) {
    const g = lvl(ctx, G, "skin"), real = ctx.real, lo = ctx.low;
    ctx.sU = { uInd: { value: 0 }, uIC: { value: new T.Vector2(0.6, 1.6) }, uIW: { value: 16 }, uTop: { value: 0.3 }, uLam: { value: 9 } };
    const tex = skinTex(T), UH = { uHole: { value: SHOLE.map(h => new T.Vector4(h[0], h[1], h[2], h[3])) } };
    const fm = dentMat(ctx, physMat(T, 0xffffff, { map: tex, roughness: 0.62, clearcoat: real ? 0.25 : 0, clearcoatRoughness: 0.4, envMapIntensity: 0.45 }, real), "f");
    patch(fm, "hole", UH, vs => vs.replace("#include <common>", "#include <common>\nvarying vec2 vQ;").replace("#include <begin_vertex>", "#include <begin_vertex>\nvQ=position.xy;"),
      fs => fs.replace("#include <common>", "#include <common>\nvarying vec2 vQ; uniform vec4 uHole[3];").replace("void main() {", "void main() {\nfor(int i=0;i<3;i++){vec2 e=(vQ-uHole[i].xy)/uHole[i].zw; if(dot(e,e)<1.0) discard;}"));
    const nu = lo ? 110 : 160, nv = lo ? 70 : 100;
    const front = gridGeo(T, nu, nv, (u, v, o) => { const x = SX0 + u * (SX1 - SX0), yt = ySurf(x), y = SY0 + (yt - SY0) * v; o[0] = x; o[1] = y; o[2] = ZF; o[3] = u; o[4] = (y - SY0) / (SY1 - SY0); });
    g.add(new T.Mesh(front, fm));
    const sideM = dentMat(ctx, physMat(T, 0xffffff, { map: tex, roughness: 0.65, clearcoat: 0, envMapIntensity: 0.4 }, real), "s");
    [SX0, SX1].forEach((xs, si) => { const sg = gridGeo(T, 24, nv, (u, v, o) => { const z = si ? ZF - u * (ZF - SZ0) : SZ0 + u * (ZF - SZ0), yt = ySurf(xs), y = SY0 + (yt - SY0) * v; o[0] = xs; o[1] = y; o[2] = z; o[3] = si ? 0.66 + 0.33 * (ZF - z) / 10 : 0.01 + 0.33 * (z - SZ0) / 10; o[4] = (y - SY0) / (SY1 - SY0); }); g.add(new T.Mesh(sg, sideM)); });
    // повърхност: гребени на отпечатъка (по-светли върхове, тъмни бразди), потни пори по гребените
    const topG = gridGeo(T, nu, 36, (u, v, o) => { const x = SX0 + u * (SX1 - SX0), z = ZF - v * (ZF - SZ0); o[0] = x; o[1] = ySurf(x) + 0.03 * Math.sin(z * 2.1 + x * 0.7); o[2] = z; o[3] = u; o[4] = v; });
    { const p = topG.attributes.position, c = new Float32Array(p.count * 3), b = lin(T, 0xc98676), d = lin(T, 0x8f5048); for (let i = 0; i < p.count; i++) { const x = p.getX(i), z = p.getZ(i), r = 0.5 + 0.5 * Math.cos(2 * Math.PI * x / RP_), pore = Math.abs(wrapR(x)) < 0.12 && Math.abs(((z * 1.6) % 1 + 1) % 1 - 0.5) < 0.09 ? 0.55 : 1, f = (0.72 + 0.32 * r) * pore; c[3 * i] = (b.r * r + d.r * (1 - r)) * f; c[3 * i + 1] = (b.g * r + d.g * (1 - r)) * f; c[3 * i + 2] = (b.b * r + d.b * (1 - r)) * f; } topG.setAttribute("color", new T.BufferAttribute(c, 3)); }
    g.add(new T.Mesh(topG, dentMat(ctx, physMat(T, 0xffffff, { vertexColors: true, roughness: 0.5, clearcoat: real ? 0.35 : 0, clearcoatRoughness: 0.45, envMapIntensity: 0.5 }, real), "t")));
    // --- рецептори (в разреза; отворените половини показват вътрешността) ---
    const RM = ctx.recM = {};
    const mk = (key, hex, op, o) => { const m = dentMat(ctx, shellMat(T, hex, op, Object.assign({ emissive: lin(T, hex), emissiveIntensity: 0.05 }, o || {}), real), key); RM[key] = m; return m; };
    const solid = (key, hex, o) => dentMat(ctx, physMat(T, hex, Object.assign({ roughness: 0.5, emissive: lin(T, hex), emissiveIntensity: 0.06 }, o || {}), real), key);
    // Майснер: капсула в папилата, стек от сплескани ламеларни клетки, аксон на зигзаг между тях
    { const cx = 1.15, cy = -5.85, cap = halfEll(T, 0.46, 1.06, 0.46); cap.translate(cx, cy, ZF); g.add(new T.Mesh(cap, mk("mei", COL.mei, 0.5))); g.add(backWall(T, 0.48, 1.08, 0.48, cx, cy, 0x6e3c4a, real));
      const dl = []; for (let k = 0; k < 9; k++) { const y = cy - 0.84 + k * 0.21, w = 0.4 * Math.sqrt(Math.max(0.05, 1 - Math.pow((y - cy) / 1.08, 2))); const d = lumpy(T, 1, cx + (k % 2 ? 0.03 : -0.03), y, ZF - 0.12, k + 2, w, 0.065, 0.2, 0.08, 14); dl.push(d); }
      g.add(new T.Mesh(merge(T, dl), RM.meiS = solid("meiS", 0xb77a86, { emissiveIntensity: 0.03 })));
      const zz = []; for (let k = 0; k <= 10; k++) zz.push([cx + (k % 2 ? 0.24 : -0.24), cy - 0.92 + k * 0.185, ZF - 0.05]); zz.push([cx, cy - 1.2, ZF - 0.05]); zz.reverse();
      g.add(new T.Mesh(tube(T, zz, 0.035, 60, 6), RM.meiA = solid("meiA", COL.mei, { emissiveIntensity: 0.2 }))); ctx.sMei = [cx, cy]; }
    // Меркел: клетки в базалния слой на върха на ретния гребен + дисковидни окончания под тях
    { const ms = [], ds = []; for (let k = 0; k < 6; k++) { const x = -0.4 + k * 0.16, y = yJun(x) + 0.1; ms.push(lumpy(T, 0.075, x, y, ZF - 0.04, k + 9, 1.1, 0.85, 0.9, 0.08, 12)); const d = new T.SphereGeometry(0.075, 12, 6); d.scale(1, 0.32, 1); d.translate(x, y - 0.085, ZF - 0.03); ds.push(d); }
      g.add(new T.Mesh(merge(T, ms), RM.mer = solid("mer", COL.mer, { emissiveIntensity: 0.12 }))); g.add(new T.Mesh(merge(T, ds), RM.merD = solid("merD", 0xb05ec2, { emissiveIntensity: 0.25 }))); }
    // Руфини: вретено в дълбоката дерма, колагенови снопове и разклонени окончания вътре
    { const cx = -8, cy = -13.5, pr = []; for (let k = 0; k <= 16; k++) { const u = k / 16, r = 0.6 * Math.pow(Math.sin(Math.PI * u), 0.8) + 0.02; pr.push(new T.Vector2(r, (u - 0.5) * 7.2)); }
      const lg = new T.LatheGeometry(pr, 28, Math.PI / 2, Math.PI); lg.rotateZ(Math.PI / 2); lg.translate(cx, cy, ZF); g.add(new T.Mesh(lg, mk("ruf", COL.ruf, 0.42)));
      const lb = new T.LatheGeometry(pr.map(q => new T.Vector2(q.x * 1.04 + 0.01, q.y * 1.01)), 28, Math.PI / 2, Math.PI); lb.rotateZ(Math.PI / 2); lb.translate(cx, cy, ZF); g.add(new T.Mesh(lb, physMat(T, 0x3d3f6e, { roughness: 0.6, side: T.DoubleSide }, real)));
      const col = [], br = []; for (let k = 0; k < 5; k++) col.push(tube(T, [[cx - 4.2, cy - 0.3 + k * 0.15, ZF - 0.2], [cx, cy - 0.32 + k * 0.16, ZF - 0.25], [cx + 4.2, cy - 0.3 + k * 0.15, ZF - 0.2]], 0.05, 24, 5));
      g.add(new T.Mesh(merge(T, col), RM.rufC = solid("rufC", 0xb98a86, { emissiveIntensity: 0 })));
      const R0 = RNG(3); for (let k = 0; k < 9; k++) { const x1 = cx - 2.6 + k * 0.65, y1 = cy + (R0() - 0.5) * 0.6; br.push(tube(T, [[cx - 0.2, cy - 0.55, ZF - 0.08], [(cx + x1) / 2, cy - 0.3 + (R0() - 0.5) * 0.3, ZF - 0.1], [x1, y1, ZF - 0.12]], 0.028, 12, 5)); }
      g.add(new T.Mesh(merge(T, br), RM.rufA = solid("rufA", COL.ruf, { emissiveIntensity: 0.25 }))); }
    // Пачини в подкожието: концентрични ламели (разрязани), вътрешна сърцевина, окончание
    { const cx = 6.5, cy = -22.3, nl = lo ? 11 : 15, sh = []; for (let j = 0; j < nl; j++) { const f = Math.pow((j + 1) / nl, 1.35), rx = 1.1 + 3.6 * f, ry = 0.42 + 2.38 * f, gg = halfEll(T, rx, ry, ry, 30, 18); gg.translate(cx, cy, ZF); sh.push(gg); }
      g.add(new T.Mesh(merge(T, sh), mk("pac", COL.pac, 0.16, { emissiveIntensity: 0.06 }))); g.add(backWall(T, 4.72, 2.82, 2.82, cx, cy, 0x4e3a42, real));
      const core = halfEll(T, 1.2, 0.4, 0.4, 24, 12); core.translate(cx, cy, ZF); g.add(new T.Mesh(core, solid("pacC", 0x7a5060, { emissiveIntensity: 0.02 })));
      g.add(new T.Mesh(tube(T, [[cx - 4.9, cy - 0.05, ZF - 0.05], [cx - 3, cy, ZF - 0.06], [cx + 1.1, cy, ZF - 0.06]], 0.07, 24, 6), RM.pacA = solid("pacA", COL.end, { emissiveIntensity: 0.15 }))); }
    // свободни окончания: тънки влакна, разклонени в епидермиса (до зърнестия слой)
    { const fr = [], R0 = RNG(11); [-4.6, 10.2].forEach(x0 => { const yTop = yCorn(x0) - 0.35, b0 = [x0 + 0.3, -9, ZF - 0.02], b1 = [x0, yJun(x0) - 0.3, ZF - 0.02];
        fr.push(tube(T, [[x0 - 1.4, -17.6, ZF - 0.03], [x0 + 0.6, -13, ZF - 0.03], b0, b1], 0.04, 30, 5));
        for (let k = 0; k < 3; k++) { const xe = x0 + (k - 1) * 0.5 + (R0() - 0.5) * 0.2; fr.push(tube(T, [b1, [(b1[0] + xe) / 2, (b1[1] + yTop) / 2, ZF - 0.02], [xe, yTop - R0() * 0.4, ZF - 0.02]], 0.028, 12, 5)); } });
      g.add(new T.Mesh(merge(T, fr), RM.free = solid("free", COL.free, { emissiveIntensity: 0.25 }))); }
    // аференти (миелинизирани, в цвета на рецептора) → нервен сноп в дълбоката дерма → извън блока вляво
    const AP = [[[1.15, -6.4], [1.0, -8], [0.4, -11], [-1.5, -15], [-4, -18.2], [-9, -18.6], [-15.5, -18.6]], [[0, -7.15], [-0.3, -9], [-1, -13], [-3, -17.4], [-6, -18.4], [-15.5, -18.45]],
      [[-8.2, -14.1], [-8.4, -15.5], [-9, -17.6], [-11, -18.5], [-15.5, -18.5]], [[1.85, -22.3], [0.5, -21.9], [-1.5, -20.6], [-4, -19.4], [-7, -18.85], [-15.5, -18.75]]];
    const AC = [COL.mei, COL.mer, COL.ruf, COL.end]; ctx.sAff = []; ctx.sAffM = [];
    AP.forEach((pp, k) => { const pts = pp.map(q => [q[0], q[1], ZF - 0.04]), m = solid("aff" + k, AC[k], { emissiveIntensity: 0.08 }); g.add(new T.Mesh(tube(T, pts, 0.075, 60, 7), m)); ctx.sAffM.push(m); ctx.sAff.push(mkPath(T, pts, 60)); });
    const bun = new T.Mesh(tube(T, [[-15.6, -18.6, ZF - 0.35], [-9, -18.6, ZF - 0.38], [-5, -18.4, ZF - 0.4]], 0.42, 30, 14), dentMat(ctx, shellMat(T, 0xa0645e, 0.32, {}, real), "bun")); g.add(bun);
    // сонда отгоре (тактилен стимулатор, Ø 1 mm), вдлъбва кожата ∝ stim
    { const pm = physMat(T, 0x9aa1a8, { roughness: 0.28, metalness: 0.85 }, real), pg = new T.Group(); const rod = new T.Mesh(new T.CylinderGeometry(2.2, 2.2, 14, 32), pm); rod.position.y = 7.6 + 2.2 * 0.0; pg.add(rod);
      const tp = new T.Mesh(new T.SphereGeometry(2.2, 32, 16, 0, Math.PI * 2, 0, Math.PI / 2), pm); tp.rotation.x = Math.PI; tp.scale.y = 0.35; tp.position.y = 0.6; pg.add(tp); rod.position.y = 7.6; pg.position.set(0.6, ySurf(0.6) + 0.2, 1.6); g.add(pg); ctx.sProbe = pg; }
    ctx.sPP = pulsePool(T, g, 48, 6);
    const sc = scaleBar(T, 10, "1 mm", 0.9); if (sc) { sc.position.set(-9, SY0 - 2.2, ZF + 1); g.add(sc); }
    ctx.sA = { mei: new T.Vector3(3.0, -5.6, ZF + 0.3), mer: new T.Vector3(-1.9, -7.6, ZF + 0.3), ruf: new T.Vector3(-8, -12.0, ZF + 0.3), pac: new T.Vector3(6.5, -18.9, ZF + 0.3), free: new T.Vector3(10.6, -10.5, ZF + 0.3) };
  }
  function backWall(T, rx, ry, rz, cx, cy, hex, real) { const g = halfEll(T, rx, ry, rz, 28, 16); g.translate(cx, cy, ZF - 0.01); return new T.Mesh(g, physMat(T, hex, { roughness: 0.65, side: T.DoubleSide, clearcoat: 0 }, real)); }
  function dentAt(ctx, p) { const U = ctx.sU, dx = p.x - U.uIC.value.x, dz = p.z - U.uIC.value.y; p.y -= U.uInd.value * Math.exp(-(dx * dx + dz * dz) / U.uIW.value) * Math.exp(Math.min(0, p.y - U.uTop.value) / U.uLam.value); return p; }
  function updSkin(ctx, V, dt, t) {
    const ind = 3.0 * V.nS; ctx.sU.uInd.value = ind; if (ctx.sProbe) ctx.sProbe.position.y = ySurf(0.6) + 0.15 - ind;
    const rt = V.rt, RM = ctx.recM, hi = k => (rt === k ? 1 : 0), pul = 0.7 + 0.3 * Math.sin(t * 5), rates = [V.fRA, V.fSA1, V.fSA2, V.fPC], rk = [2, 3, 4, 1];
    if (RM.mei) RM.mei.emissiveIntensity = 0.05 + 0.45 * hi(2) * pul; if (RM.meiA) RM.meiA.emissiveIntensity = 0.15 + 0.5 * clamp(V.fRA / 80, 0, 1);
    if (RM.mer) RM.mer.emissiveIntensity = 0.08 + 0.5 * hi(3) * pul; if (RM.merD) RM.merD.emissiveIntensity = 0.15 + 0.5 * clamp(V.fSA1 / 80, 0, 1);
    if (RM.ruf) RM.ruf.emissiveIntensity = 0.05 + 0.4 * hi(4) * pul; if (RM.rufA) RM.rufA.emissiveIntensity = 0.15 + 0.5 * clamp(V.fSA2 / 80, 0, 1);
    if (RM.pac) RM.pac.emissiveIntensity = 0.02 + 0.3 * hi(1) * pul; if (RM.pacA) RM.pacA.emissiveIntensity = 0.12 + 0.6 * clamp(V.fPC / 80, 0, 1);
    ctx.sAffM.forEach((m, k) => { m.emissiveIntensity = 0.06 + (rk[k] === rt ? 0.35 : 0) + 0.25 * clamp(rates[k] / 100, 0, 1); });
    // импулси: 4 аферента, всеки със своята честота; пътят ≈30 ms моделно време (по-бавно при тънък миелин)
    const PP = ctx.sPP, v = _v[1], w = _v[2], dir = _v[3], Tt = 26 * 50 / Math.max(5, V.cv);
    for (let k = 0; k < 4; k++) { const A = ctx.aff[k], pa = ctx.sAff[k], big = rk[k] === rt ? 1.25 : 0.9;
      for (let j = 0; j < A.n; j++) { const q = (A.h - j + 8) % 8, u = (V.tm - A.t[q]) / Tt; if (u < 0 || u > 1) continue; pathAt(pa, u, v); pathAt(pa, Math.min(1, u + 0.01), w); dentAt(ctx, v); dentAt(ctx, w); dir.subVectors(w, v); if (dir.lengthSq() < 1e-12) dir.set(1, 0, 0); dir.normalize(); v.z += 0.12; putPulse(PP, v, dir, 0.16 * big, clamp(Math.min(u / 0.05, (1 - u) / 0.08), 0, 1)); } }
    endPulse(PP);
  }

  // =====================================================================================
  // НИВО 3: ТЕЛЦЕ НА ПАЧИНИ (1 ед. = 50 µm; ≈1 × 0,6 mm; разрязано надлъжно — ламелите се виждат като концентрични дъги)
  // =====================================================================================
  const PRX = 10, PRY = 6, PNODE = -16;
  function buildPac(ctx, T, G) {
    const g = lvl(ctx, G, "pac"), real = ctx.real, lo = ctx.low, NL = lo ? 20 : 30;
    ctx.pU = { uCo: { value: 0 }, uCi: { value: 0 } };
    const CMP = vs => vs.replace("#include <common>", "#include <common>\nattribute float aJ; uniform float uCo; uniform float uCi;")
      .replace("#include <begin_vertex>", "#include <begin_vertex>\n{float c=mix(uCi,uCo,pow(aJ,0.7)); transformed.y*=1.0-c; transformed.xz*=1.0+0.42*c;}");
    // ламели като в хистологичен срез: розово-сиво-мов тон, навътре по-плътни и по-тъмни; между тях течност (тъмна основа отзад)
    const cIn = new T.Color(0x56313f), cOut = new T.Color(COL.pac), cc = new T.Color(), shc = (a, k) => cc.copy(cIn).lerp(cOut, Math.pow(a, 0.75)).multiplyScalar(k).getHex();
    const fl = halfEll(T, PRX + 0.06, PRY + 0.06, PRY + 0.06, lo ? 30 : 40, lo ? 16 : 22); setA(fl, "aJ", 1);
    const flm = physMat(T, 0x3b2430, { roughness: 0.9, clearcoat: 0, envMapIntensity: 0.05, side: T.BackSide }, real); patch(flm, "cmpF", ctx.pU, CMP, null); g.add(new T.Mesh(fl, flm));
    const sh = []; for (let j = NL - 1; j >= 0; j--) { const f = Math.pow((j + 1) / NL, 1.25), a = j / (NL - 1), gg = halfEll(T, 6.7 + (PRX - 6.7) * f, 1.0 + (PRY - 1.0) * Math.pow(f, 0.92), 1.0 + (PRY - 1.0) * Math.pow(f, 0.92), lo ? 30 : 40, lo ? 16 : 22); setA(gg, "aJ", a); colorGeo(T, gg, shc(a, 0.85), 1); sh.push(gg);
      if (j % 2 === 0 && j < NL - 1) { const rxx = 6.7 + (PRX - 6.7) * f, ryy = 1.0 + (PRY - 1.0) * Math.pow(f, 0.92), q4 = quartEll(T, rxx, ryy, ryy, lo ? 20 : 28, lo ? 8 : 12); setA(q4, "aJ", a); colorGeo(T, q4, shc(a, 0.85), 1); sh.push(q4); } }
    const lm = shellMat(T, 0xffffff, lo ? 0.2 : 0.15, { vertexColors: true, roughness: 0.85, clearcoat: 0, envMapIntensity: 0.05 }, real); patch(lm, "cmp", ctx.pU, CMP, null);
    const lam = new T.Mesh(merge(T, sh), lm); lam.renderOrder = 4; g.add(lam);
    const rims = [];
    // срезани ръбове на ламелите, както в хистологичен срез: неравни разстояния (навътре по-гъсто), леко вълнисти,
    // различна дебелина и сплескани ядра на ламеларните клетки. Равните еднакви елипси изглеждаха като грамофонна плоча.
    { const NR = lo ? 14 : 18, R = RNG(41), up = new T.Vector3(1, 0, 0), tv = new T.Vector3(), q = new T.Quaternion(), mq = new T.Matrix4();
      for (let j = 0; j < NR; j++) { const f = Math.pow((j + 1 + (j < NR - 1 ? (R() - 0.5) * 0.5 : 0)) / NR, 1.2), rx = 6.7 + (PRX - 6.7) * f, ry = 1.0 + (PRY - 1.0) * Math.pow(f, 0.92), aJ = clamp((NL * Math.pow(f, 0.8) - 1) / (NL - 1), 0, 1),
          p1 = R() * 6.283, p2 = R() * 6.283, w = j < NR - 1 ? 1 : 0, rr = a => 1 + w * (0.011 * Math.sin(3 * a + p1) + 0.006 * Math.sin(7 * a + p2)), P = [];
        for (let k = 0; k < 64; k++) { const a = k / 64 * Math.PI * 2, m = rr(a); P.push(new T.Vector3(rx * m * Math.cos(a), ry * m * Math.sin(a), 0)); }
        const tg = new T.TubeGeometry(new T.CatmullRomCurve3(P, true), 128, (0.045 + 0.06 * f) * (0.8 + 0.5 * R()), 5, true); setA(tg, "aJ", aJ); colorGeo(T, tg, shc(aJ, 0.62), 1); rims.push(tg);
        const nn = j < 2 ? 0 : 1 + Math.round(f * 3 * R() + 0.6);
        for (let k = 0; k < nn; k++) { const a = R() * 6.283, m = rr(a), ng = new T.SphereGeometry(1, 10, 6); ng.scale(0.2 + 0.1 * R(), 0.055 + 0.03 * f, 0.09);
          tv.set(-rx * Math.sin(a), ry * Math.cos(a), 0).normalize(); q.setFromUnitVectors(up, tv); ng.applyMatrix4(mq.makeRotationFromQuaternion(q)); ng.translate(rx * m * Math.cos(a), ry * m * Math.sin(a), 0.03);
          setA(ng, "aJ", aJ); colorGeo(T, ng, shc(aJ, 0.4), 1); rims.push(ng); } } }
    // телцето е обемно: отрязан е само предният-горен квадрант. Долу отпред се вижда изпъкналата капсула,
    // а по хоризонталния срез (y = 0, z > 0) — същите ламели като дъги.
    { const R2 = RNG(43), NR2 = lo ? 12 : 16;
      for (let j = 0; j < NR2; j++) { const f = Math.pow((j + 1 + (j < NR2 - 1 ? (R2() - 0.5) * 0.5 : 0)) / NR2, 1.2), rx = 6.7 + (PRX - 6.7) * f, ry = 1.0 + (PRY - 1.0) * Math.pow(f, 0.92), aJ = clamp((NL * Math.pow(f, 0.8) - 1) / (NL - 1), 0, 1), p1 = R2() * 6.283, P = [];
        for (let k = 0; k <= 40; k++) { const a = k / 40 * Math.PI, m = 1 + (j < NR2 - 1 ? 0.011 * Math.sin(3 * a + p1) : 0); P.push(new T.Vector3(rx * m * Math.cos(a), 0, ry * m * Math.sin(a))); }
        const tg = new T.TubeGeometry(new T.CatmullRomCurve3(P, false), 80, (0.045 + 0.06 * f) * (0.8 + 0.5 * R2()), 5, false); setA(tg, "aJ", aJ); colorGeo(T, tg, shc(aJ, 0.62), 1); rims.push(tg); }
      const cap = quartEll(T, PRX + 0.02, PRY + 0.02, PRY + 0.02, lo ? 36 : 56, lo ? 14 : 22); setA(cap, "aJ", 1);
      const capM = physMat(T, shc(1, 0.78), { roughness: 0.62, clearcoat: real && !lo ? 0.25 : 0, clearcoatRoughness: 0.5, envMapIntensity: 0.25 }, real);
      patch(capM, "cmpK", ctx.pU, CMP, fs => fs.replace("#include <common>", "#include <common>\nvarying vec3 vOPk;").replace("#include <color_fragment>", "#include <color_fragment>\n{float l=sin(vOPk.y*9.+1.7*sin(vOPk.x*.9))*.5+.5;diffuseColor.rgb*=.88+.14*l;}"));
      const pk = capM.onBeforeCompile; capM.onBeforeCompile = function (sh2, r) { pk.call(this, sh2, r); sh2.vertexShader = sh2.vertexShader.replace("#include <common>", "#include <common>\nvarying vec3 vOPk;").replace("#include <begin_vertex>", "vOPk=position;\n#include <begin_vertex>"); };
      const capMesh = new T.Mesh(cap, capM); capMesh.renderOrder = 2; g.add(capMesh);
      const fl2 = quartEll(T, PRX + 0.05, PRY + 0.05, PRY + 0.05, lo ? 24 : 36, lo ? 10 : 14); setA(fl2, "aJ", 1); g.add(new T.Mesh(fl2, flm)); }
    const rm = physMat(T, 0xffffff, { vertexColors: true, roughness: 0.75, clearcoat: 0, envMapIntensity: 0.08 }, real); patch(rm, "cmpR", ctx.pU, CMP, null); g.add(new T.Mesh(merge(T, rims), rm));
    // вътрешна сърцевина (хемиламели, най-плътна) и окончанието в нея; деформацията на окончанието ∝ def
    const core = halfEll(T, 6.5, 0.95, 0.95, 32, 14); setA(core, "aJ", 0); const cm = physMat(T, 0x5e3a49, { roughness: 0.8, clearcoat: 0, envMapIntensity: 0.05, transparent: true, opacity: 0.75, depthWrite: false, side: T.DoubleSide }, real); patch(cm, "cmpC", ctx.pU, CMP, null);
    const cmesh = new T.Mesh(core, cm); cmesh.renderOrder = 3; g.add(cmesh);
    ctx.pEndM = physMat(T, COL.end, { roughness: 0.4, emissive: lin(T, 0xe03131), emissiveIntensity: 0 }, real);
    const term = new T.Mesh(tube(T, [[-10.6, 0, 0], [-6, 0, 0], [0, 0.02, 0], [5.9, 0, 0]], 0.2, 48, 10), ctx.pEndM); g.add(term); ctx.pTerm = term;
    const tipC = new T.Mesh(new T.SphereGeometry(0.2, 12, 8), ctx.pEndM); tipC.position.set(5.9, 0, 0); term.add(tipC);
    // миелинизиран аксон: първо междувъзлие, първи възел (стеснение), второ междувъзлие извън кадъра
    ctx.pMyM = physMat(T, COL.myel, { roughness: 0.45, clearcoat: real ? 0.5 : 0, emissive: lin(T, COL.myel), emissiveIntensity: 0.06 }, real);
    const mA = new T.Mesh(new T.CylinderGeometry(0.34, 0.34, 9.2, 20, 1, false), ctx.pMyM); mA.rotation.z = Math.PI / 2; mA.position.set(-6.6 - 4.6 - 0.1, 0, 0); g.add(mA);
    const mB = new T.Mesh(new T.CylinderGeometry(0.34, 0.34, 26, 20, 1, false), ctx.pMyM); mB.rotation.z = Math.PI / 2; mB.position.set(PNODE - 0.32 - 13, 0, 0); g.add(mB);
    const pr = []; for (let k = 0; k <= 10; k++) { const u = k / 10; pr.push(new T.Vector2(0.34 - 0.24 * Math.sin(Math.PI * u) * (u > 0.2 && u < 0.8 ? 1 : 0.8), (u - 0.5) * 0.64)); }
    [mA, mB].forEach((m, k) => { const cap = new T.Mesh(new T.SphereGeometry(0.34, 16, 8, 0, Math.PI * 2, 0, Math.PI / 2), ctx.pMyM); cap.scale.y = 0.5; m.add(cap); cap.position.y = k ? 13 : -4.6; if (!k) cap.rotation.x = Math.PI; });
    ctx.pMy = [mA, mB];
    const ax = new T.Mesh(new T.CylinderGeometry(0.11, 0.11, 34, 10), physMat(T, COL.end, { roughness: 0.45 }, real)); ax.rotation.z = Math.PI / 2; ax.position.set(-23, 0, 0); g.add(ax);
    ctx.pNodeM = physMat(T, COL.end, { roughness: 0.4, emissive: lin(T, COL.imp), emissiveIntensity: 0 }, real);
    const nd = new T.Mesh(new T.LatheGeometry(pr, 18), ctx.pNodeM); nd.rotation.z = Math.PI / 2; nd.position.set(PNODE, 0, 0); g.add(nd);
    ctx.pGlow = new T.Mesh(new T.SphereGeometry(1, 16, 12), glowMat(T, COL.imp, 0.5)); ctx.pGlow.position.set(PNODE, 0, 0); ctx.pGlow.renderOrder = 8; g.add(ctx.pGlow);
    ctx.pAx = mkPath(T, [[PNODE, 0, 0], [-30, 0, 0], [-44, 0, 0]], 0);
    // подкожие отзад: срез през мастна тъкан (Вороной адипоцити ≈100 µm, септи), приглушен
    { const pg = new T.PlaneGeometry(96, 60, 32, 20), pp = pg.attributes.position; for (let i = 0; i < pp.count; i++) { const x = pp.getX(i), y = pp.getY(i); pp.setZ(i, -2.2 * (x * x / 2304 + y * y / 900)); } pg.computeVertexNormals(); pg.translate(-6, 0, -14);
      // краищата на среза избледняват в тъмния фон (иначе ръбът на плоскостта се вижда като черен клин)
      const am = canvasTex(T, 128, 128, c => { const gr = c.createRadialGradient(64, 64, 0, 64, 64, 64); gr.addColorStop(0, "#fff"); gr.addColorStop(0.5, "#fff"); gr.addColorStop(1, "#000"); c.fillStyle = "#000"; c.fillRect(0, 0, 128, 128); c.fillStyle = gr; c.fillRect(0, 0, 128, 128); });
      const fm = physMat(T, 0xffffff, { map: fatTex(T), alphaMap: am, transparent: true, depthWrite: false, roughness: 0.72, clearcoat: real ? 0.2 : 0, envMapIntensity: 0.3 }, real); fm.color.setScalar(0.24); const bk = new T.Mesh(pg, fm); bk.renderOrder = -1; g.add(bk); }
    // сонда отгоре: натиск ∝ stim, трептене при вибрация
    { const pm = physMat(T, 0x9aa1a8, { roughness: 0.28, metalness: 0.85 }, real), pg = new T.Group(); const rod = new T.Mesh(new T.CylinderGeometry(3, 3, 16, 32), pm); rod.position.y = 8 + 1.0; pg.add(rod);
      const tp = new T.Mesh(new T.SphereGeometry(3, 32, 12, 0, Math.PI * 2, 0, Math.PI / 2), pm); tp.rotation.x = Math.PI; tp.scale.y = 0.35; tp.position.y = 1.0; pg.add(tp); g.add(pg); ctx.pProbe = pg; }
    ctx.pPP = pulsePool(T, g, 16, 7);
    const sc = scaleBar(T, 10, "0,5 mm", 0.9); if (sc) { sc.position.set(-28, -9, 2); g.add(sc); }
    ctx.pA = { lam: new T.Vector3(-5.6, 4.3, 0.6), end: new T.Vector3(1.5, -1.2, 1.2), myel: new T.Vector3(-30, 1.2, 0.5), node: new T.Vector3(PNODE, -1.4, 0.5) };
  }
  function fatTex(T) {
    const CW = 512, CH = Math.round(CW * 60 / 96), k = CW / 96, R = RNG(19), S = [];
    for (let y = -31; y < 31; y += 2.1) for (let x = -49; x < 49; x += 2.3) S.push([x + (R() - 0.5) * 1.3 + ((Math.round(y / 2.1) & 1) ? 1.1 : 0), y + (R() - 0.5) * 1.0]);
    return canvasTex(T, CW, CH, c => { c.fillStyle = "#7a3f3d"; c.fillRect(0, 0, CW, CH); const B = 2.8;
      S.forEach((s, i) => { let P = [[s[0] - B, s[1] - B], [s[0] + B, s[1] - B], [s[0] + B, s[1] + B], [s[0] - B, s[1] + B]];
        for (let j = 0; j < S.length && P.length > 2; j++) { const q = S[j], dx = q[0] - s[0], dy = q[1] - s[1]; if (j === i || dx * dx + dy * dy > 4 * B * B) continue; P = clipH(P, dx, dy, (dx * (s[0] + q[0]) + dy * (s[1] + q[1])) / 2); }
        if (P.length < 3) return; let cx = 0, cy = 0; P.forEach(p => { cx += p[0]; cy += p[1]; }); cx /= P.length; cy /= P.length;
        c.beginPath(); P.forEach((p, m) => { const px = (cx + (p[0] - cx) * 0.94 + 48) * k, py = (30 - (cy + (p[1] - cy) * 0.94)) * k; m ? c.lineTo(px, py) : c.moveTo(px, py); }); c.closePath();
        const gx = (cx + 48) * k, gy = (30 - cy) * k, gr = c.createRadialGradient(gx, gy, 1, gx, gy, 1.4 * k), l = 0.88 + 0.14 * R(); gr.addColorStop(0, `rgb(${Math.round(206 * l)},${Math.round(140 * l)},${Math.round(132 * l)})`); gr.addColorStop(1, `rgb(${Math.round(170 * l)},${Math.round(104 * l)},${Math.round(100 * l)})`);
        c.fillStyle = gr; c.fill(); c.strokeStyle = "rgba(100,44,46,.7)"; c.lineWidth = 1.5; c.stroke(); if (R() < 0.15) { c.fillStyle = "#4f3558"; c.beginPath(); c.ellipse((P[0][0] * 0.88 + cx * 0.12 + 48) * k, (30 - (P[0][1] * 0.88 + cy * 0.12)) * k, 3, 1.5, R() * 3, 0, 6.283); c.fill(); } });
      c.strokeStyle = "rgba(110,50,50,.9)"; c.lineWidth = 5; for (let q = 0; q < 5; q++) { c.beginPath(); let x = R() * CW, y = 0; c.moveTo(x, y); while (y < CH) { x += (R() - 0.5) * 60; y += 40; c.lineTo(x, y); } c.stroke(); } });
  }
  function updPac(ctx, V, dt, t) {
    const cO = 0.3 * Math.sqrt(V.nS), cI = 0.42 * Math.sqrt(V.nDef); ctx.pU.uCo.value = cO; ctx.pU.uCi.value = Math.min(cO, cI);
    if (ctx.pProbe) ctx.pProbe.position.set(1.5, PRY * (1 - cO) + 0.05, 0);
    if (ctx.pTerm) ctx.pTerm.scale.set(1, 1 - 0.45 * Math.min(1, cI * 2.2), 1 + 0.2 * Math.min(1, cI * 2.2));
    ctx.pEndM.emissiveIntensity = 0.9 * clamp((V.Vt + 70) / 50, 0, 1);
    const k = 0.35 + 0.65 * V.nMy; ctx.pMy.forEach(m => m.scale.set(k, 1, k)); ctx.pMyM.color.copy(lin(ctx.T, COL.myel)).multiplyScalar(0.8 + 0.3 * V.nMy);
    const S = ctx.spk, age = V.tm - S.last, fl = S.n && age >= 0 ? Math.exp(-age / 5) : 0;
    ctx.pNodeM.emissiveIntensity = 1.6 * fl; ctx.pGlow.scale.setScalar(0.45 + 0.6 * fl); ctx.pGlow.material.opacity = 0.45 * fl; ctx.pGlow.visible = fl > 0.02;
    const PP = ctx.pPP, v = _v[1], dir = _v[3].set(-1, 0, 0), Tt = 24 * 50 / Math.max(5, V.cv);
    for (let j = 0; j < S.n; j++) { const q = (S.h - j + S.N) % S.N, u = (V.tm - S.t[q]) / Tt; if (u < 0 || u > 1 || u > S.f[q] + 0.4) continue; const a = S.f[q] < 1 ? clamp((S.f[q] + 0.4 - u) / 0.15, 0, 1) : clamp((1 - u) / 0.1, 0, 1); pathAt(ctx.pAx, u, v); putPulse(PP, v, dir, 0.5, a); }
    endPulse(PP);
  }

  // =====================================================================================
  // НИВО 4: МЕМБРАНА НА ОКОНЧАНИЕТО (1 ед. = 1 nm; отвън е горе). Piezo2 огъва двуслоя в купол; опънът го изправя ∝ Po
  // =====================================================================================
  const DA0 = 8.6, DS2 = 100, KX = 27;
  function domeMem(ctx, T, mem, w, d, key) {
    const U = ctx.dU; const co = mem.userData.core;
    if (co) { const old = co.geometry, bg = new T.BoxGeometry(w, 3.5, d, ctx.low ? 56 : 84, 1, ctx.low ? 22 : 34); co.geometry = bg; old.dispose(); }
    [co && co.material, mem.userData.heads && mem.userData.heads.material, mem.userData.fringe && mem.userData.fringe.material].forEach((m, k) => { if (m) patch(m, key + k, U, projVS("uniform float uDA; uniform float uDS2;", "mvPosition.y -= uDA*exp(-dot(mvPosition.xz,mvPosition.xz)/(2.0*uDS2));"), null); });
  }
  function innerIdx(T, mem) { const hm = mem.userData.heads, n = hm.count, ic = hm.instanceColor, idx = [], m = new T.Matrix4(); for (let i = 0; i < n; i++) { hm.getMatrixAt(i, m); if (m.elements[13] < 0) idx.push(i); } return { hm, idx: Uint32Array.from(idx), base: ic ? Float32Array.from(ic.array) : null, v: 1e9 }; }
  function tintInner(T, I, v, k) { if (!I || !I.base || Math.abs(v - I.v) < 0.8) return; I.v = v; const c = vcol(T, v, _v.c), a = I.hm.instanceColor.array, b = I.base;
    for (let j = 0; j < I.idx.length; j++) { const i = 3 * I.idx[j]; a[i] = b[i] + (c.r * 0.9 - b[i]) * k; a[i + 1] = b[i + 1] + (c.g * 0.9 - b[i + 1]) * k; a[i + 2] = b[i + 2] + (c.b * 0.9 - b[i + 2]) * k; } I.hm.instanceColor.needsUpdate = true; }
  // процедурен Piezo2 (Опростен и докато PDB се зарежда): три извити перки, шапка (CED), централен пор, лъчи (beam)
  function piezoSch(T) {
    const parts = [], R = RNG(5);
    for (let k = 0; k < 3; k++) { const a0 = k * 2 * Math.PI / 3; for (let s = 0; s < 12; s++) { const r = 4 + s * 0.85, a = a0 + 0.045 * s * s * 0.55, y = DA0 * (1 - Math.exp(-r * r / (2 * DS2))), w = 1.7 - 0.04 * s;
        parts.push(lumpy(T, 1, r * Math.cos(a), y + 0.3, r * Math.sin(a), k * 13 + s, w, 1.25, w * 0.9, 0.12, 12)); }
      const ba = a0 + 0.5; parts.push(tube(T, [[9 * Math.cos(ba), -1.5, 9 * Math.sin(ba)], [5 * Math.cos(ba - 0.3), -3.2, 5 * Math.sin(ba - 0.3)], [1.6 * Math.cos(ba - 0.5), -4.2, 1.6 * Math.sin(ba - 0.5)]], 0.75, 20, 8)); }
    parts.push(lumpy(T, 1, 0, 0, 0, 3, 3.2, 2.6, 3.2, 0.1, 18)); parts.push(lumpy(T, 1, 0, 6, 0, 4, 3.4, 1.9, 3.4, 0.12, 18)); parts.push(lumpy(T, 1, 0, -5, 0, 6, 2.2, 1.6, 2.2, 0.12, 16));
    void R; return merge(T, parts.map(p => (p.index ? p.toNonIndexed() : p)));
  }
  // Липидните глави над и под белтъка се махат по неговия отпечатък: иначе белтъкът се вижда на парчета между тях.
  // items: [{P, M}] — върхове и матрица към координатите на мембраната (null = същите); hf(x, y, z) → височина спрямо средната равнина.
  function clearHeads(T, mem, items, hf) {
    const hm = mem && mem.userData.heads; if (!hm) return; const CS = 0.7, top = new Set(), bot = new Set(), v = new T.Vector3();
    items.forEach(it => { const P = it.P; for (let i = 0; i < P.length; i += 3) { v.set(P[i], P[i + 1], P[i + 2]); if (it.M) v.applyMatrix4(it.M); const h = hf(v.x, v.y, v.z), k = Math.round(v.x / CS) * 4096 + Math.round(v.z / CS); if (h > 1.2 && h < 3.2) top.add(k); else if (h < -1.2 && h > -3.2) bot.add(k); } });
    const m = new T.Matrix4(), e = m.elements;
    for (let i = 0; i < hm.count; i++) { hm.getMatrixAt(i, m); const S = e[13] > 0 ? top : bot, kx = Math.round(e[12] / CS), kz = Math.round(e[14] / CS); let hit = false;
      for (let a = -1; a <= 1 && !hit; a++) for (let b = -1; b <= 1; b++) if (S.has((kx + a) * 4096 + kz + b)) { hit = true; break; }
      if (hit) { e[0] = e[1] = e[2] = e[4] = e[5] = e[6] = e[8] = e[9] = e[10] = 0; hm.setMatrixAt(i, m); } }
    hm.instanceMatrix.needsUpdate = true;
  }
  // отвор в сърцевината по отпечатъка на белтъка (маска отгоре, 1 канал): вградената в двуслоя част се вижда направо,
  // с истинска дълбочина и осветление (преди: плосък полупрозрачен силует върху всичко)
  function coreMask(T, mem, w, d, key, U2, sc, rd) {
    const co = mem && mem.userData.core; if (!co) return null; const W = 512, H = Math.max(8, Math.round(W * d / w)), cv = document.createElement("canvas"); cv.width = W; cv.height = H;
    const c2 = cv.getContext("2d"); c2.fillStyle = "#000"; c2.fillRect(0, 0, W, H); c2.fillStyle = "#fff";
    const tx = new T.CanvasTexture(cv); tx.minFilter = tx.magFilter = T.LinearFilter; tx.generateMipmaps = false;
    const U = Object.assign({ uMk: { value: tx }, uMkS: { value: new T.Vector2(w, d) } }, U2 || {});
    patch(co.material, key, U, vs => vs.replace("#include <common>", "#include <common>\nvarying vec2 vMk;").replace("#include <begin_vertex>", "#include <begin_vertex>\nvMk=position.xz;"),
      fs => fs.replace("#include <common>", "#include <common>\nuniform sampler2D uMk;uniform vec2 uMkS;varying vec2 vMk;" + (sc ? "uniform float uPF;" : "")).replace("#include <clipping_planes_fragment>", "#include <clipping_planes_fragment>\nif(texture2D(uMk,vMk" + (sc ? "/(1.0+0.07*uPF)" : "") + "/uMkS+0.5).r>0.5)discard;"));
    const v = new T.Vector3(), r = (rd || 0.45) * W / w;
    const M = mem.userData.mask = { tx, add(P, Mx, hf) { for (let i = 0; i < P.length; i += 3) { v.set(P[i], P[i + 1], P[i + 2]); if (Mx) v.applyMatrix4(Mx); if (Math.abs(hf(v.x, v.y, v.z)) < 3) c2.fillRect((v.x / w + 0.5) * W - r, (0.5 - v.z / d) * H - r, 2 * r, 2 * r); } tx.needsUpdate = true; }, dispose() { tx.dispose(); } };
    return M;
  }
  // S1K.protein → onReady: чисти главите на нивото на белтъка и отваря сърцевината по отпечатъка му
  function embed(T, mem, g) {
    const parts = (g.userData && g.userData.parts) || []; if (!parts.length) return; g.updateMatrix(); const hf = (x, y) => y;
    clearHeads(T, mem, parts.map(me => ({ P: me.geometry.attributes.position.array, M: g.matrix })), hf);
    if (mem.userData.mask) parts.forEach(me => mem.userData.mask.add(me.geometry.attributes.position.array, g.matrix, hf));
  }
  function buildMem(ctx, T, G) {
    const g = lvl(ctx, G, "mem"), real = ctx.real, lo = ctx.low, S1 = window.S1K;
    ctx.dU = { uDA: { value: DA0 }, uDS2: { value: DS2 } };
    if (S1) { const mem = S1.membrane(T, { w: 76, d: 30, sp: lo ? 1.12 : 0.98 }); g.add(mem); domeMem(ctx, T, mem, 76, 30, "dm"); ctx.mIn = innerIdx(T, mem); ctx.memG = mem; }
    ctx.pzU = { uPF: { value: 0 }, uDA0: { value: DA0 }, uDS2: { value: DS2 } };
    const mk = ctx.mMk = ctx.memG ? coreMask(T, ctx.memG, 76, 30, "mk", { uPF: ctx.pzU.uPF }, true) : null, pzH = (x, y, z) => y - 0.6 - DA0 * (1 - Math.exp(-(x * x + z * z) / (2 * DS2)));
    // Piezo2: PDB (три вериги = три перки) или схема; сплескване в шейдъра ∝ Po, групата се вдига с купола
    const pzm = molM(T, real, { emissive: lin(T, COL.pz), emissiveIntensity: 0.12 }); ctx.pzM = pzm;
    const pzVS = vs => vs.replace("#include <common>", "#include <common>\nuniform float uPF; uniform float uDA0; uniform float uDS2;").replace("#include <begin_vertex>", "#include <begin_vertex>\n{float r2=dot(transformed.xz,transformed.xz); transformed.y -= uPF*uDA0*(1.0-exp(-r2/(2.0*uDS2))); transformed.xz *= 1.0+0.07*uPF;}");
    patch(pzm, "pz", ctx.pzU, pzVS, null);
    const pz = ctx.pz = new T.Group(); g.add(pz); const schM = new T.Mesh(paintGeo(T, piezoSch(T), COL.pz), pzm); pz.add(schM);
    if (!real && ctx.memG) { const sh0 = (x, y, z) => y - DA0 * (1 - Math.exp(-(x * x + z * z) / (2 * DS2))), SP = schM.geometry.attributes.position.array; if (mk) mk.add(SP, null, sh0); clearHeads(T, ctx.memG, [{ P: SP, M: null }], sh0); }
    if (real) Promise.all(["piezo_a", "piezo_b", "piezo_c"].map(n => ld(ctx, T, "m/mol/" + n + ".txt"))).then(gs => { if (ctx.dead || gs.some(x => !x)) return; gs.forEach(ge => { if (ge.attributes.color) ge.deleteAttribute("color"); paintGeo(T, ge, COL.pz); ge.computeVertexNormals(); pz.add(new T.Mesh(ge, pzm)); if (mk) mk.add(ge.attributes.position.array, null, pzH); }); schM.visible = false; ctx.pzPDB = true; clearHeads(T, ctx.memG, gs.map(ge => ({ P: ge.attributes.position.array, M: null })), pzH); }).catch(e => { if (!ctx.dead) console.warn("receptor-3d: piezo", e && e.message); });
    // пора (светла ос, отваря се ∝ Po): полупрозрачен канал в цвета на Na⁺
    ctx.pzPore = new T.Mesh(new T.CylinderGeometry(0.9, 0.7, 10, 18, 1, true), new T.MeshStandardMaterial({ color: lin(T, COL.na), transparent: true, opacity: 0.1, emissive: lin(T, COL.na), emissiveIntensity: 0.3, depthWrite: false, side: T.DoubleSide })); ctx.pzPore.renderOrder = 6; pz.add(ctx.pzPore);
    // K2P (теч на K⁺, покой), в плоската част на мембраната
    if (S1) { const k2 = ctx.k2p = S1.protein(T, ["m/mol/k2p_a.txt", "m/mol/k2p_b.txt"], { pore: { ion: "k", r: 0.62, y0: -2.3, y1: 2.3 }, open: 0.8, fallback: { r: 2.3, h: 7.4, n: 2, rad: 0.85, off: 0.6, a0: 0, lump: 0.15 } }); k2.position.set(KX, 0, 2); g.add(k2); tintP(T, k2, COL.k); }
    // йони
    const io = (k, n) => (S1 ? S1.ions(T, k, n) : null);
    ctx.mI = { na: io("na", 70), ca: io("ca", 26), k: io("k", 34) }; Object.keys(ctx.mI).forEach(k => { if (ctx.mI[k]) g.add(ctx.mI[k]); });
    const R0 = RNG(23), home = (n, side, avoid) => { const a = []; for (let i = 0; i < n; i++) { let x, y, z; for (let tr = 0; tr < 40; tr++) { x = -36 + R0() * 72; z = -13 + R0() * 26; y = side > 0 ? 5 + R0() * 10 : -7 - R0() * 9; if (Math.hypot(x, z) > (side > 0 ? 13 : 11) && Math.hypot(x - KX, z - 2) > 4) break; } a.push({ x, y, z, s: 1, bx: x, by: y, bz: z, ph: R0() * 6.28 }); } return a; };
    ctx.mH = { na: home(44, 1), ca: home(10, 1), k: home(24, -1) };
    ctx.mSt = { na: [], ca: [], k: [] };
    for (let i = 0; i < 26; i++) { const a = R0() * 6.28, r0 = 10 + R0() * 4; ctx.mSt.na.push({ a, r0, ph: R0(), x: 0, y: 0, z: 0, s: 0 }); }
    for (let i = 0; i < 16; i++) { const a = R0() * 6.28, r0 = 10 + R0() * 4; ctx.mSt.ca.push({ a, r0, ph: R0(), x: 0, y: 0, z: 0, s: 0 }); }
    for (let i = 0; i < 10; i++) ctx.mSt.k.push({ ph: R0(), j: R0() * 6.28, x: 0, y: 0, z: 0, s: 0 });
    ctx.mBuf = { na: ctx.mH.na.concat(ctx.mSt.na), ca: ctx.mH.ca.concat(ctx.mSt.ca), k: ctx.mH.k.concat(ctx.mSt.k) };
    const sc = scaleBar(T, 10, "10 nm", 1.4); if (sc) { sc.position.set(-28, -19, 14); g.add(sc); }
    ctx.mA = { pz: new T.Vector3(0, 11, 0), na: new T.Vector3(-17, 12, 6), ca: new T.Vector3(17, 13, -4), k2p: new T.Vector3(KX, 7.5, 2), bil: new T.Vector3(-30, -1, 15) };
  }
  function tintP(T, g, hex) { const U = g.userData; if (!U || !U.schema) return; const m = U.schema.children[0].material, c = lin(T, hex), k = 1.55 / Math.max(0.35, c.r, c.g, c.b); c.multiplyScalar(k).lerp(new T.Color(1, 1, 1), 0.18); m.color.copy(c); m.emissive = lin(T, hex); m.emissiveIntensity = 0.12; return m; }
  // път на йон през Piezo2: от банята към страничния портал под шапката, по оста на пората, в цитозола
  function pzPath(o, a, r0, u, dy) {
    let x, y, z, r;
    if (u < 0.35) { const w = u / 0.35; r = r0 + (3.2 - r0) * w; y = 13 - 9 * w; x = r * Math.cos(a); z = r * Math.sin(a); }
    else if (u < 0.65) { const w = (u - 0.35) / 0.3; r = 3.2 * (1 - w); y = 4 - 10 * w + dy * Math.sin(Math.PI * w); x = r * Math.cos(a); z = r * Math.sin(a); y += dy * (1 - Math.abs(2 * w - 1)) * 0; }
    else { const w = (u - 0.65) / 0.35; r = 7 * w; y = -6 - 9 * w; x = r * Math.cos(a + 1.2); z = r * Math.sin(a + 1.2); }
    if (u > 0.3 && u < 0.7) y += dy; o.x = x; o.y = y; o.z = z; return o;
  }
  function updMem(ctx, V, dt, t) {
    const f = clamp(V.Po, 0, 1), dA = (1 - f) * DA0; ctx.dU.uDA.value = dA; ctx.pzU.uPF.value = f;
    if (ctx.pz) ctx.pz.position.y = -dA + (ctx.pzPDB ? -0.6 : 0);
    if (ctx.pzPore) { ctx.pzPore.material.opacity = 0.06 + 0.3 * f; ctx.pzPore.position.y = -0.5; }
    if (ctx.pzM) ctx.pzM.emissiveIntensity = 0.1 + 0.3 * f;
    tintInner(ctx.T, ctx.mIn, V.Vt, 0.55);
    const ph = ctx.mPh = (ctx.mPh || 0) + dt, dy = -dA;
    ["na", "ca", "k"].forEach(k => { const H = ctx.mH[k]; for (let i = 0; i < H.length; i++) { const p = H[i]; p.x = p.bx + 0.6 * Math.sin(ph * 0.7 + p.ph); p.y = p.by + 0.5 * Math.sin(ph * 0.9 + p.ph * 1.3); p.z = p.bz + 0.6 * Math.cos(ph * 0.6 + p.ph); } });
    const st = (L0, n, sp) => { for (let i = 0; i < L0.length; i++) { const q = L0[i]; if (i >= n) { q.s = 0; continue; } const u = (q.ph + ph * sp) % 1; pzPath(q, q.a, q.r0, u, dy); q.s = sm(Math.min(u / 0.08, (1 - u) / 0.08)); } };
    st(ctx.mSt.na, Math.round(26 * f), 0.32); st(ctx.mSt.ca, Math.round(14 * f), 0.28);
    const KS = ctx.mSt.k, nk = Math.round(3 + 6 * clamp((V.Vt + 70) / 40, 0, 1)); for (let i = 0; i < KS.length; i++) { const q = KS[i]; if (i >= nk) { q.s = 0; continue; } const u = (q.ph + ph * 0.3) % 1; q.x = KX + 0.4 * Math.sin(q.j); q.z = 2 + 0.4 * Math.cos(q.j); q.y = -12 + 26 * u; q.s = sm(Math.min(u / 0.1, (1 - u) / 0.1)); }
    Object.keys(ctx.mI).forEach(k => { if (ctx.mI[k]) ctx.mI[k].put(ctx.mBuf[k]); });
    if (ctx.k2p && ctx.k2p.userData.setGate) ctx.k2p.userData.setGate(0.8);
  }

  // =====================================================================================
  // НИВО 5: ПЪРВИ ВЪЗЕЛ НА РАНВИЕ (1 ед. = 1 nm; аксолема на възела, паранодални бримки на миелина вдясно)
  // =====================================================================================
  const NAVX = [-24, -12, 0], KVX = 10, NKAX = -36, PNX = 18;
  // паранода в надлъжен разрез (1 ед. = 1 nm): 3 цитоплазмени бримки (≈8 × 10 nm) една до друга върху аксолемата, септатни връзки
  // в процепа ≈2,5 nm; над тях компактен миелин (период 12 nm), който слиза стъпаловидно към възела — всяка ламела завършва в своя бримка.
  const PKY = 4.0, PKH = 10, PKW = 8.3, PKC = [20.4, 29.3, 38.2], MPD = 12, MX1 = 42.6, MYB = PKY + PKH - 0.2;
  const MY_X0 = 15, MY_X1 = 44, MY_Y0 = 4, MY_Y1 = 41;
  // профил на бримката: суперелипса, сплескана отдолу (притисната към аксолемата), леко наклонена към своята ламела
  function pocketXY(cx, n, k) {
    const a = PKW / 2 * (1 + 0.035 * Math.sin(k * 2.3)), b = PKH / 2 * (1 - 0.03 * Math.cos(k * 1.7)), cy = PKY + b, P = [];
    for (let i = 0; i < n; i++) { const t = i / n * Math.PI * 2, c = Math.cos(t), s = Math.sin(t), e = s < 0 ? 0.5 : 0.92, y = b * Math.sign(s) * Math.pow(Math.abs(s), e);
      P.push([cx + a * Math.sign(c) * Math.pow(Math.abs(c), 0.82) + (0.06 + 0.02 * k) * (y + b), cy + y]); }
    return P;
  }
  // горен ръб на компактния миелин: стъпало от 12 nm над всяка граница между бримките (s1 над бримка 0→1, s2 над 1→2)
  const myTop = x => MYB + MPD * (sm((x - 18.0) / 9.4) + sm((x - 32.3) / 5.0));
  function myelTex(T) {
    const k = 16, CW = Math.round((MY_X1 - MY_X0) * k), CH = Math.round((MY_Y1 - MY_Y0) * k), R = RNG(57);
    const X = x => (x - MY_X0) * k, Y = y => (MY_Y1 - y) * k;
    return canvasTex(T, CW, CH, c => {
      c.fillStyle = "#7d859c"; c.fillRect(0, 0, CW, CH);
      for (let i = 0; i < 900; i++) { c.fillStyle = R() < 0.5 ? "rgba(70,78,104,.10)" : "rgba(150,140,170,.08)"; c.fillRect(R() * CW, R() * CH, 2 + R() * 4, 2 + R() * 3); }
      const line = (off, w, col) => { c.strokeStyle = col; c.lineWidth = w * k; c.lineJoin = c.lineCap = "round"; c.beginPath(); for (let x = MY_X0 - 1; x <= MY_X1 + 1; x += 0.2) { const px = X(x), py = Y(myTop(x) - off); x <= MY_X0 - 1 ? c.moveTo(px, py) : c.lineTo(px, py); } c.stroke(); };
      // интрапериодни линии (сляти външни листове, тънки) и главни плътни линии (сляти цитоплазмени листове, дебели), период 12 nm
      for (let j = 1; j <= 3; j++) line(j * MPD, 0.5, "#586079");
      for (let j = 0; j < 3; j++) line((j + 0.5) * MPD, 1.0, "#363b52");
      line(0.35, 0.8, "#4d5572");
      // бримките: цитоплазма с гранули, обвита от мембраната (тъмен контур)
      PKC.forEach((cx, i) => { const P = pocketXY(cx, 72, i), path = () => { c.beginPath(); P.forEach((p, m) => (m ? c.lineTo(X(p[0]), Y(p[1])) : c.moveTo(X(p[0]), Y(p[1])))); c.closePath(); };
        path(); c.fillStyle = "#8a7d96"; c.fill();
        const cy = PKY + PKH / 2, gr = c.createRadialGradient(X(cx), Y(cy), 1, X(cx), Y(cy), 5 * k); gr.addColorStop(0, "rgba(160,146,172,.35)"); gr.addColorStop(1, "rgba(60,52,78,.25)"); c.fillStyle = gr; path(); c.fill();
        for (let q = 0; q < 26; q++) { const gx = cx + (R() - 0.5) * PKW * 0.6, gy = cy + (R() - 0.5) * PKH * 0.62; c.fillStyle = R() < 0.6 ? "rgba(74,64,96,.55)" : "rgba(118,98,128,.6)"; c.beginPath(); c.arc(X(gx), Y(gy), (0.25 + 0.3 * R()) * k, 0, 6.283); c.fill(); }
        c.save(); path(); c.clip(); c.lineJoin = "round"; c.strokeStyle = "#323750"; c.lineWidth = 2.0 * k; path(); c.stroke(); c.strokeStyle = "#6a7088"; c.lineWidth = 0.8 * k; path(); c.stroke(); c.restore(); void i; });
    });
  }
  function buildNode(ctx, T, G) {
    const g = lvl(ctx, G, "node"), real = ctx.real, lo = ctx.low, S1 = window.S1K, W = 86, D = 24;
    let nMem = null; if (S1) { const mem = nMem = S1.membrane(T, { w: W, d: D, sp: lo ? 1.12 : 1.0 }); g.add(mem); ctx.nIn = innerIdx(T, mem); ctx.nMk = coreMask(T, mem, W, D, "nk", null, false, 0.4); }
    const emb = () => p => { if (!ctx.dead && nMem) embed(T, nMem, p); };
    // Nav (на възела), Kv, Na⁺/K⁺-ATP-аза
    ctx.nav = []; if (S1) NAVX.forEach((x, k) => { const p = S1.protein(T, "m/mol/cm_nav_x.txt", { onReady: emb(COL.na), pore: { ion: "na", r: 0.75, y0: -2.9, y1: 3.0 }, open: 0, fallback: { r: 2.6, h: 7.8, n: 4, rad: 0.5, off: 0.86, a0: Math.PI / 4, lump: 0.15 } }); p.position.set(x, 1.4, k === 1 ? -4 : 3); p.rotation.y = k * 1.3; g.add(p); tintP(T, p, COL.na); ctx.nav.push(p); });
    if (S1) { const kv = ctx.kv = S1.protein(T, "m/mol/cm_kv4_x.txt", { onReady: emb(COL.k), pore: { ion: "k", r: 0.7, y0: -2.6, y1: 2.6 }, open: 0, fallback: { r: 2.7, h: 6.4, n: 4, rad: 0.5, off: 0.86, a0: Math.PI / 4, lump: 0.15 } }); kv.position.set(KVX, 1.8, 2); g.add(kv); tintP(T, kv, COL.k);
      const nka = ctx.nka = S1.protein(T, "m/mol/cm_nka_x.txt", { onReady: emb(COL.nka), fallback: { r: 3.2, h: 9, n: 3, lump: 0.15 } }); nka.position.set(NKAX, -1.2, 0); g.add(nka); tintP(T, nka, COL.nka); }
    // лидокаин: малки молекули във вътрешния вестибюл на Nav (отдолу)
    ctx.lid = []; const lm = physMat(T, COL.lido, { roughness: 0.5, emissive: lin(T, COL.lido), emissiveIntensity: 0.15 }, real);
    NAVX.forEach((x, k) => { const l = new T.Mesh(merge(T, [sph(T, 0.55, -0.5, 0, 0, 10), sph(T, 0.5, 0.35, 0.25, 0.1, 10), sph(T, 0.4, 0.95, -0.15, 0.2, 8)]), lm); l.position.set(x, -2.0, k === 1 ? -4 : 3); l.visible = false; g.add(l); ctx.lid.push(l); });
    // паранодални бримки и компактен миелин: тела с отрязан преден край (z = +D/2 — равнина на среза с хистологичен рисунък)
    const mm = physMat(T, COL.myel, { roughness: 0.78, clearcoat: 0, envMapIntensity: 0.15 }, real), lp = physMat(T, 0x5c5878, { roughness: 0.72, clearcoat: 0, envMapIntensity: 0.3 }, real);
    mm.color.multiplyScalar(0.7); lp.color.multiplyScalar(0.7);
    const mt = myelTex(T); mt.repeat.set(1 / (MY_X1 - MY_X0), 1 / (MY_Y1 - MY_Y0)); mt.offset.set(-MY_X0 / (MY_X1 - MY_X0), -MY_Y0 / (MY_Y1 - MY_Y0));
    const cutM = physMat(T, 0xffffff, { map: mt, roughness: 0.85, clearcoat: 0, envMapIntensity: 0.15 }, real); cutM.color.setScalar(0.8);
    const pks = PKC.map((cx, i) => new T.Shape(pocketXY(cx, lo ? 40 : 56, i).map(p => new T.Vector2(p[0], p[1]))));
    const pkG = new T.ExtrudeGeometry(pks, { depth: D, bevelEnabled: false, curveSegments: 4 }); pkG.translate(0, 0, -D / 2); g.add(new T.Mesh(pkG, [cutM, lp]));
    const PO = []; PO.push(new T.Vector2(MX1, MYB)); for (let x = MX1; x >= 18.0 - 1e-6; x -= 0.4) PO.push(new T.Vector2(x, myTop(x)));
    const pkS = new T.Shape(PO), paG = new T.ExtrudeGeometry(pkS, { depth: D, bevelEnabled: false, curveSegments: 4 }); paG.translate(0, -MYB, -D / 2);
    const pack = new T.Mesh(paG, [cutM, mm]); pack.position.y = MYB; g.add(pack);
    // септатни връзки: тънки тъмни черти в процепа ≈2,5 nm между бримките и аксолемата (редове по z)
    { const sp = [], nz = lo ? 4 : 7; PKC.forEach(cx => { for (let a = -1; a <= 1; a++) for (let q = 0; q < nz; q++) { const c = new T.CylinderGeometry(0.18, 0.18, 2.8, 5); c.translate(cx + a * 2.3, PKY - 1.25, -D / 2 + 1.5 + q * (D - 2.5) / (nz - 1)); sp.push(c); } });
      g.add(new T.Mesh(merge(T, sp), physMat(T, 0x2c3044, { roughness: 0.6, clearcoat: 0 }, real))); }
    ctx.nMyM = mm; ctx.nMyC = mm.color.clone(); ctx.nMyG = lin(T, 0x7a7c84).multiplyScalar(0.8); ctx.nPack = pack; ctx.nCutM = cutM;
    // уред за Vm: вертикална скала, пръстен на прага, топче = Vn
    const GX = -47, GZ = 12, gy = v => -14 + (clamp(v, -90, 40) + 90) / 130 * 34;
    const bar = new T.Mesh(new T.CylinderGeometry(0.35, 0.35, 34, 10), physMat(T, 0x495057, { roughness: 0.5 }, real)); bar.position.set(GX, 3, GZ); g.add(bar);
    ctx.gRing = new T.Mesh(new T.TorusGeometry(1.5, 0.32, 10, 28), physMat(T, 0xdee2e6, { roughness: 0.4, emissive: lin(T, 0xdee2e6), emissiveIntensity: 0.2 }, real)); ctx.gRing.rotation.x = Math.PI / 2; ctx.gRing.position.set(GX, gy(-55), GZ); g.add(ctx.gRing);
    ctx.gBeadM = physMat(T, 0xffffff, { roughness: 0.35, emissive: lin(T, 0xffffff), emissiveIntensity: 0.25 }, real); ctx.gBead = new T.Mesh(new T.SphereGeometry(1.1, 18, 12), ctx.gBeadM); ctx.gBead.position.set(GX, gy(-70), GZ); g.add(ctx.gBead); ctx.gy = gy;
    // йони и импулс
    const io = (k, n) => (S1 ? S1.ions(T, k, n) : null);
    ctx.nI = { na: io("na", 60), k: io("k", 40) }; Object.keys(ctx.nI).forEach(k => { if (ctx.nI[k]) g.add(ctx.nI[k]); });
    const R0 = RNG(31), home = (n, side) => { const a = []; for (let i = 0; i < n; i++) { let x, y, z; for (let tr = 0; tr < 40; tr++) { x = -42 + R0() * 84; z = -11 + R0() * 22; y = side > 0 ? 5 + R0() * 13 : -6 - R0() * 10; if (side < 0 || x < PNX - 4) break; } a.push({ x, y, z, s: 1, bx: x, by: y, bz: z, ph: R0() * 6.28 }); } return a; };
    ctx.nH = { na: home(36, 1), k: home(28, -1) }; ctx.nSt = { na: [], k: [] };
    for (let i = 0; i < 24; i++) ctx.nSt.na.push({ c: i % 3, j: R0() * 6.28, d: R0(), x: 0, y: 0, z: 0, s: 0 }); for (let i = 0; i < 12; i++) ctx.nSt.k.push({ j: R0() * 6.28, d: R0(), x: 0, y: 0, z: 0, s: 0 });
    ctx.nBuf = { na: ctx.nH.na.concat(ctx.nSt.na), k: ctx.nH.k.concat(ctx.nSt.k) };
    ctx.nPP = pulsePool(T, g, 40, 7); ctx.nCur = []; for (let i = 0; i < 22; i++) ctx.nCur.push([R0(), -7 - R0() * 6, -9 + R0() * 18]);
    const sc = scaleBar(T, 10, "10 nm", 1.4); if (sc) { sc.position.set(-30, -19, 13); g.add(sc); }
    ctx.nA = { node: new T.Vector3(-12, -7.5, 13), nav: new T.Vector3(-24, 7.5, 3), kv: new T.Vector3(KVX, 6.5, 2), myel: new T.Vector3(31, MYB + MPD + 2.5, 8), thr: new T.Vector3(GX + 4.5, gy(-55), GZ) };
  }
  function updNode(ctx, V, dt, t) {
    const S = ctx.spk, age = S.n ? V.tm - S.last : 1e9, ap = age >= 0 ? Math.exp(-age / 1.6) : 0, lid = clamp(V.lido / 100, 0, 1);
    // Vm на възела: Vn, а при нов ПД кратък пик към +30 mV (Nav отворени ≈1 ms)
    const vm = V.Vn + (30 - V.Vn) * ap; tintInner(ctx.T, ctx.nIn, vm, 0.6);
    if (ctx.gBead) { ctx.gBead.position.y = ctx.gy(vm); vcol(ctx.T, vm, ctx.gBeadM.color); ctx.gBeadM.emissive.copy(ctx.gBeadM.color); ctx.gRing.position.y = ctx.gy(V.Vth); }
    const open = age >= 0 && age < 1.2 ? 1 : 0, kOpen = age >= 0.5 && age < 3.5 ? 1 : 0;
    ctx.nav.forEach((p, k) => { if (p.userData.setGate) p.userData.setGate(open && k >= Math.round(lid * 3) ? 1 : 0); });
    if (ctx.kv && ctx.kv.userData.setGate) ctx.kv.userData.setGate(kOpen ? 1 : 0.1);
    ctx.lid.forEach((l, k) => { l.visible = k < Math.round(lid * 3 + (lid > 0.02 ? 0.49 : 0)); l.rotation.y = t * 0.3 + k; });
    const ph = ctx.nPh = (ctx.nPh || 0) + dt;
    ["na", "k"].forEach(k => { const H = ctx.nH[k]; for (let i = 0; i < H.length; i++) { const p = H[i]; p.x = p.bx + 0.6 * Math.sin(ph * 0.7 + p.ph); p.y = p.by + 0.5 * Math.sin(ph * 0.9 + p.ph * 1.3); p.z = p.bz + 0.6 * Math.cos(ph * 0.6 + p.ph); } });
    // Na⁺ навътре през Nav (0–2 ms след ПД), K⁺ навън през Kv (0,5–4 ms)
    ctx.nSt.na.forEach(q => { const u = (age - q.d * 0.8) / 1.6; if (!(u >= 0 && u <= 1) || q.c < Math.round(lid * 3)) { q.s = 0; return; } const nx = NAVX[q.c], nz = q.c === 1 ? -4 : 3; q.x = nx + 0.5 * Math.sin(q.j); q.z = nz + 0.5 * Math.cos(q.j); q.y = 11 - 22 * u; q.s = sm(Math.min(u / 0.1, (1 - u) / 0.1)); });
    ctx.nSt.k.forEach(q => { const u = (age - 0.5 - q.d * 1.2) / 2.2; if (!(u >= 0 && u <= 1)) { q.s = 0; return; } q.x = KVX + 0.5 * Math.sin(q.j); q.z = 2 + 0.5 * Math.cos(q.j); q.y = -11 + 22 * u; q.s = sm(Math.min(u / 0.1, (1 - u) / 0.1)); });
    Object.keys(ctx.nI).forEach(k => { if (ctx.nI[k]) ctx.nI[k].put(ctx.nBuf[k]); });
    // импулс: локален ток напред в аксоплазмата (към следващия възел, под миелина)
    const PP = ctx.nPP, v = _v[1], dir = _v[3].set(1, 0, 0);
    if (age >= 0 && age < 6) for (let i = 0; i < ctx.nCur.length; i++) { const c = ctx.nCur[i], u = age / 6 + c[0] * 0.3; if (u > 1) continue; v.set(-14 + 62 * u, c[1], c[2]); putPulse(PP, v, dir, 0.42, clamp(Math.min(u / 0.08, (1 - u) / 0.15), 0, 1)); }
    endPulse(PP);
    // миелин ∝ p.myel: по-тънък пакет и по-блед (обезцветен) при невропатия
    ctx.nMyM.color.copy(ctx.nMyC).lerp(ctx.nMyG, 0.6 * (1 - V.nMy)); ctx.nPack.scale.y = 0.4 + 0.6 * V.nMy; ctx.nCutM.color.setScalar(0.8 + 0.1 * (1 - V.nMy));
  }

  // =====================================================================================
  // НИВО 6: ГРЪБНАЧЕН МОЗЪК → МОЗЪК (1 ед. = 1 cm; отпред +z, лявата страна +x). Задни стълбове → n. cuneatus → лемниск → VPL → S1
  // =====================================================================================
  const NF = 20;
  function buildCtx(ctx, T, G) {
    const g = lvl(ctx, G, "ctx"), real = ctx.real;
    ctx.cFibA = physMat(T, COL.dc, { roughness: 0.4, emissive: lin(T, COL.dc), emissiveIntensity: 0.55 }, real);
    ctx.cFibI = physMat(T, 0x6c5a78, { roughness: 0.6, transparent: true, opacity: 0.55, emissive: lin(T, 0x000000) }, real);
    ctx.cPP = pulsePool(T, g, 180, 7);
    const go = mk => { if (ctx.dead || ctx.cBuilt) return; ctx.cBuilt = 1; buildPathway(ctx, T, g, mk, real); };
    const fb = () => go({ bs: new T.Vector3(0, -5.6, -1.8), med: new T.Vector3(0, -3.6, -1.6), th: new T.Vector3(1.3, 0.6, -0.6), s1: new T.Vector3(5.3, 4.8, -1.6), H: 12.5, Lz: 16.5, W: 13.5, cx: 0 });
    if (window.ORG && ORG.load) ORG.load("brain", { clearcoat: 0.25, tint: [0.9, 0.86, 0.9], deepen: -0.45 }).then(o => { if (ctx.dead) { o.userData.dispose(); return; } ctx.brD2 = o.userData.dispose;
      const h = new T.Group(); h.add(o); h.rotation.y = 0.888; ORG.fit(h, 1);
      const B = new T.Group(); B.add(h); g.add(B); B.updateMatrixWorld(true);
      let pts = brainPts(T, h), bb = new T.Box3().setFromPoints(pts); const Hh = bb.max.y - bb.min.y;
      let sx = 0, c = 0; pts.forEach(p => { if (p.y < bb.min.y + 0.2 * Hh) { sx += p.x; c++; } });
      if ((c ? sx / c : 0) < (bb.min.x + bb.max.x) / 2) { h.rotation.y += Math.PI; h.position.x = -h.position.x; h.position.z = -h.position.z; }
      B.rotation.y = Math.PI / 2; B.updateMatrixWorld(true); pts = brainPts(T, B); g.updateMatrixWorld(true); const inv = new T.Matrix4().copy(g.matrixWorld).invert(); pts.forEach(p => p.applyMatrix4(inv)); bb = new T.Box3().setFromPoints(pts);
      const k = 16.5 / Math.max(1e-6, bb.max.z - bb.min.z), cc = bb.getCenter(new T.Vector3()); B.scale.setScalar(k); B.position.set(-k * cc.x, -k * cc.y + 0.5, -k * cc.z);
      o.traverse(m => { if (m.isMesh) { m.material.transparent = true; m.material.opacity = 0.42; m.material.depthWrite = false; m.renderOrder = 5; m.material.color.multiply(new T.Color(0.84, 0.8, 0.84)); if (!real) { m.material.clearcoat = 0; m.material.envMapIntensity = 0.3; } } });
      const mk = brainMarks(T, B, g); hotSpot(ctx, T, B, mk.s1, 2.0, "cH"); go(mk); orgUse(ctx, "ctx", "brain"); }).catch(() => { if (!ctx.dead) fb(); }); else fb();
  }
  function buildPathway(ctx, T, g, mk, real) {
    const V = (x, y, z) => new T.Vector3(x, y, z), bs = mk.bs, R0 = RNG(41), yC7 = bs.y - 6.8; ctx.cMk = mk;
    // гръбначен мозък (шиен, ≈11 cm), полупрозрачен; сив цвят
    const cp = [V(bs.x, bs.y + 1.2, bs.z + 0.15), V(bs.x, bs.y - 2.5, bs.z - 0.25), V(bs.x, bs.y - 6.5, bs.z - 0.55), V(bs.x, bs.y - 11.5, bs.z - 0.45)];
    const cord = new T.Mesh(tube(T, cp, 0.62, 60, 20), physMat(T, COL.cord, { roughness: 0.45, transparent: true, opacity: 0.38, depthWrite: false, clearcoat: real ? 0.4 : 0 }, real)); cord.scale.set(1, 1, 1); cord.renderOrder = 4; g.add(cord);
    // заден корен (C7) отдясно и 20 влакна на fasciculus cuneatus до ядрото в продълговатия мозък
    const entry = V(bs.x - 0.42, yC7 + 0.2, bs.z - 0.95), nuc = V(mk.med.x - 0.3, mk.med.y, mk.med.z - 0.55);
    ctx.cFib = []; ctx.cFibP = [];
    for (let i = 0; i < NF; i++) { const jx = (R0() - 0.5) * 0.28, jz = (R0() - 0.5) * 0.2, jr = (R0() - 0.5) * 0.5;
      const pts = [V(bs.x - 6.5 + jr, yC7 - 2.4 + jr * 0.6, bs.z - 1.6 + jz), V(bs.x - 2.2 + jr * 0.5, yC7 - 0.8 + jx, bs.z - 1.35 + jz), entry.clone().add(V(jx * 0.5, jz, jz * 0.5)),
        V(bs.x - 0.3 + jx, yC7 + 2.5, bs.z - 0.86 + jz), V(bs.x - 0.3 + jx, bs.y - 2.5, bs.z - 0.62 + jz), nuc.clone().add(V(jx * 0.6, (R0() - 0.5) * 0.3, jz * 0.6))];
      const m = new T.Mesh(tube(T, pts, 0.035, 80, 5), ctx.cFibI); g.add(m); ctx.cFib.push(m); ctx.cFibP.push(mkPath(T, pts, 80)); }
    const nm = new T.Mesh(lumpy(T, 1, nuc.x, nuc.y, nuc.z, 7, 0.3, 0.5, 0.3, 0.1, 14), physMat(T, COL.dc, { roughness: 0.5, emissive: lin(T, COL.dc), emissiveIntensity: 0.2 }, real)); g.add(nm);
    // вътрешни дъговидни влакна (кръстосване) → медиален лемниск (ляво) → VPL на левия таламус → радиация към S1
    const lem = [nuc, V(mk.med.x + 0.1, mk.med.y + 0.25, mk.med.z - 0.2), V(mk.med.x + 0.45, mk.med.y + 0.9, mk.med.z + 0.05), V(bs.x + 0.55, (mk.med.y + mk.th.y) / 2, (mk.med.z + mk.th.z) / 2 + 0.2), mk.th.clone().add(V(0, -0.4, 0))];
    const rad = [mk.th.clone().add(V(0.2, 0.3, 0)), mk.th.clone().lerp(mk.s1, 0.4).add(V(0.4, 0.6, 0)), mk.s1.clone().add(V(-0.6, -0.3, 0))];
    g.add(new T.Mesh(tube(T, lem, 0.11, 60, 8), physMat(T, COL.dc, { roughness: 0.45, emissive: lin(T, COL.dc), emissiveIntensity: 0.25 }, real)));
    g.add(new T.Mesh(tube(T, rad, 0.09, 40, 8), physMat(T, COL.dc, { roughness: 0.45, emissive: lin(T, COL.dc), emissiveIntensity: 0.2, transparent: true, opacity: 0.8 }, real)));
    ctx.cLem = mkPath(T, lem, 50); ctx.cRad = mkPath(T, rad, 30);
    // таламуси (двата; левият — целевият VPL)
    ctx.cThM = physMat(T, COL.thal, { roughness: 0.45, emissive: lin(T, COL.thal), emissiveIntensity: 0.1 }, real);
    const thl = lumpy(T, 1, mk.th.x, mk.th.y, mk.th.z + 0.2, 3, 0.85, 0.9, 1.5, 0.08, 18), thr = lumpy(T, 1, 2 * mk.cx - mk.th.x, mk.th.y, mk.th.z + 0.2, 4, 0.85, 0.9, 1.5, 0.08, 18);
    g.add(new T.Mesh(thl, ctx.cThM)); g.add(new T.Mesh(thr, physMat(T, COL.thal, { roughness: 0.5, transparent: true, opacity: 0.6 }, real)));
    const sc = scaleBar(T, 5, "5 cm", 0.8); if (sc) { sc.position.set(bs.x + 3.5, bs.y - 10.5, bs.z); sc.rotation.y = 1.2; g.add(sc); }
    ctx.cA = { dc: V(bs.x - 0.3, bs.y - 4.6, bs.z - 1.8), med: mk.med.clone().add(V(0.4, -0.6, 1.2)), thal: mk.th.clone().add(V(0.9, 0.2, 0.4)), s1: mk.s1.clone().add(V(0.5, 1.4, 0.4)) };
    if (ctx.msg && ctx.si === 5) { /* нищо */ }
  }
  function updCtx(ctx, V, dt, t) {
    if (!ctx.cFib) return; const nf = Math.round(clamp(V.nf, 0, NF)), on = V.fC > 0.5;
    ctx.cFib.forEach((m, i) => { m.material = i < nf ? ctx.cFibA : ctx.cFibI; });
    ctx.cFibA.emissiveIntensity = 0.25 + 0.5 * clamp(V.fC / 100, 0, 1);
    const S = ctx.spk, PP = ctx.cPP, v = _v[1], w = _v[2], dir = _v[3], TF = 22, TL = 14, TR = 9;
    for (let j = 0; j < S.n; j++) { const q = (S.h - j + S.N) % S.N, age = V.tm - S.t[q]; if (age < 0 || S.f[q] < 1) continue;
      for (let i = 0; i < nf; i++) { const u = (age - ((i * 3.7) % 1) * 4) / TF; if (u < 0 || u > 1) continue; pathAt(ctx.cFibP[i], u, v); pathAt(ctx.cFibP[i], Math.min(1, u + 0.01), w); dir.subVectors(w, v); if (dir.lengthSq() < 1e-12) dir.set(0, 1, 0); dir.normalize(); putPulse(PP, v, dir, 0.09, clamp((1 - u) / 0.06, 0, 1)); }
      const u2 = (age - TF - 1.5) / TL, u3 = (age - TF - TL - 3) / TR;
      if (nf > 0 && u2 >= 0 && u2 <= 1) { pathAt(ctx.cLem, u2, v); pathAt(ctx.cLem, Math.min(1, u2 + 0.01), w); dir.subVectors(w, v).normalize(); putPulse(PP, v, dir, 0.2, 1); }
      if (nf > 0 && u3 >= 0 && u3 <= 1) { pathAt(ctx.cRad, u3, v); pathAt(ctx.cRad, Math.min(1, u3 + 0.01), w); dir.subVectors(w, v).normalize(); putPulse(PP, v, dir, 0.18, clamp((1 - u3) / 0.1, 0, 1)); } }
    endPulse(PP);
    const ageL = S.n ? V.tm - S.last : 1e9; ctx.cThM.emissiveIntensity = 0.1 + (on ? 0.35 + 0.4 * Math.exp(-Math.max(0, ageL - TF - TL) / 8) : 0);
    if (ctx.cH) ctx.cH.uHI.value = 3.6 * V.nCtx * (0.85 + 0.15 * Math.sin(t * 5));
  }

  // ---------- камера по етапи [x, y, z, r, th, phi] ----------
  const FOC = [[-0.33, 0.72, -0.2, 5.3, -0.28, 1.32], [0, -13.8, 0, 64, 0.16, 1.3], [-7, 0, 0, 40, 0.3, 1.28], [0, -2, 0, 74, 0.3, 1.15], [4, 8, 0, 108, 0.22, 1.26], [0, -3, -0.5, 34, 1.8, 1.3], [-0.33, 0.72, -0.2, 5.3, -0.38, 1.3]];
  const PH = [0.92, 0.72, 1.0, 0.95, 1.0, 0.85, 0.92];

  // ---------- изграждане ----------
  function build(G, T, ctx, H) {
    H.ctx = ctx; ctx.H = H; ctx.T = T; ctx.dead = false; ctx.real = isReal(); ctx.low = LOW(); tmp(T); ctx.LV = {}; ctx.si = -1; ctx.zt = 1; ctx.t = 0; ctx.mk = {};
    if (ctx.real && typeof MK !== "undefined" && MK.env) { try { G.scene.environment = MK.env(T, G.ren); } catch (e) { /* без среда */ } }
    G.ren.toneMappingExposure = ctx.real ? 1.0 : 1.1; G.cam.near = 0.05; G.cam.far = 900; G.cam.updateProjectionMatrix();
    const wrapEl = G.cv.parentElement, msg = document.createElement("div"); msg.style.cssText = "position:absolute;inset:0;display:flex;align-items:center;justify-content:center;color:var(--muted);pointer-events:none;z-index:1"; msg.textContent = TT(TX.load); wrapEl.appendChild(msg); ctx.msg = msg;
    const rr = RNG(99); ctx.rnd = rr;
    ctx.spk = { N: 24, t: new Float64Array(24), f: new Float32Array(24), h: 0, n: 0, lastN: -1, lastTm: 0, last: -1e9 };
    ctx.aff = [0, 1, 2, 3].map(() => ({ ph: 0, t: new Float64Array(8), h: 0, n: 0 }));
    [buildBody, buildSkin, buildPac, buildMem, buildNode, buildCtx].forEach(f => { try { f(ctx, T, G); } catch (e) { console.error("receptor-3d:", f.name, e); } });
    ctx.labP = []; for (let k = 0; k < 6; k++) ctx.labP.push(["", new T.Vector3()]); ctx.labOut = []; ctx.nmax = narrow() ? 4 : 5;
    ctx.V = { stim: 0, def: 0, Po: 0, Vt: -70, Vn: -70, Vth: -55, RP: 0, fr: 0, fC: 0, nT: 0, nOn: 0, nOff: 0, cv: 50, lat: 20, nf: 0, pop: 0, ctx: 0, fPC: 0, fRA: 0, fSA1: 0, fSA2: 0, tm: 0, follow: 0, on: 0, rt: 3, lido: 0, myel: 100, fv: 0, S: 20 };
    Object.keys(ctx.LV).forEach(k => { ctx.LV[k].g.visible = false; });
    if (window.__RC_DBG) window.__rcDbg = { ctx, T };
  }
  function readState(ctx) {
    let s = null; try { s = ctx.H.get ? ctx.H.get() : null; } catch (e) { s = null; } if (!s || !isFinite(s.tm) || !isFinite(s.Vn)) s = MOCK(ctx);
    const V = ctx.V, p = s.p || P0, f = (x, d) => (isFinite(x) ? +x : d);
    ["stim", "def", "Po", "Vt", "Vn", "Vth", "RP", "fr", "fC", "nT", "nOn", "nOff", "cv", "lat", "nf", "pop", "ctx", "fPC", "fRA", "fSA1", "fSA2", "tm", "follow", "on"].forEach(k => { V[k] = f(s[k], V[k]); });
    V.rt = Math.round(f(p.rt, 3)); V.lido = f(p.lido, 0); V.myel = f(p.myel, 100); V.fv = f(p.fv, 0); V.S = f(p.S, 20);
    V.nS = clamp(V.stim / 100, 0, 1); V.nDef = clamp(Math.abs(V.def) / 100, 0, 1); V.nMy = clamp(V.myel / 100, 0, 1); V.nCtx = clamp(V.ctx / 100, 0, 1);
    const dtm = ctx.lastTm == null ? 0 : clamp(V.tm - ctx.lastTm, 0, 200); if (ctx.lastTm == null || V.tm < ctx.lastTm - 0.5) { ctx.spk.lastN = V.nT; ctx.spk.lastTm = V.tm; ctx.spk.n = 0; ctx.aff.forEach(a => { a.n = 0; }); }
    ctx.lastTm = V.tm; spikeIn(ctx, V, dtm); affIn(ctx, V, dtm);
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
    if (!ctx.LV) return; const V = readState(ctx), t = (ctx.t += dt);
    if (i !== ctx.si) { setLevel(ctx, i); ctx.si = i; }
    const lv = ctx.LV[LVL[i]]; if (!lv) return;
    if (ctx.zt < 1) { ctx.zt = Math.min(1, ctx.zt + dt / 1.25); const e = 1 - Math.pow(1 - ctx.zt, 3), kz = ctx.z0 + (1 - ctx.z0) * e; lv.g.scale.setScalar(lv.base * kz); lv.g.position.copy(ctx.zF).multiplyScalar(1 - kz); }
    else { lv.g.scale.setScalar(lv.base); lv.g.position.set(0, 0, 0); }
    const L0 = LVL[i];
    if (L0 === "body") updBody(ctx, V, dt, t, i); else if (L0 === "skin") updSkin(ctx, V, dt, t); else if (L0 === "pac") updPac(ctx, V, dt, t); else if (L0 === "mem") updMem(ctx, V, dt, t); else if (L0 === "node") updNode(ctx, V, dt, t); else updCtx(ctx, V, dt, t);
    ctx.labOut.length = 0; ctx.nl = 0; if (ctx.zt < 0.92) return; lv.g.updateMatrixWorld(true);
    const g = lv.g, nw = ctx.nmax < 5;
    if ((i === 0 || i === 6) && ctx.bA) { const A = ctx.bA, r = ctx.bR; label(ctx, TT(LB.finger), r, A.finger); label(ctx, TT(i ? LB.nerve : LB.armN), r, A.armN); if (i) label(ctx, TT(LB.myel), r, A.myel); else label(ctx, TT(LB.cord), r, A.cord); label(ctx, TT(i ? LB.S1 : LB.s1), r, A.s1); }
    else if (i === 1 && ctx.sA) { const A = ctx.sA; label(ctx, TT(LB.mei), g, A.mei); label(ctx, TT(LB.mer), g, A.mer); label(ctx, TT(LB.ruf), g, A.ruf); label(ctx, TT(LB.pac), g, A.pac); if (!nw) label(ctx, TT(LB.free), g, A.free); }
    else if (i === 2 && ctx.pA) { const A = ctx.pA; label(ctx, TT(LB.lam), g, A.lam); label(ctx, TT(LB.end), g, A.end); label(ctx, TT(LB.myel), g, A.myel); label(ctx, TT(LB.node1), g, A.node); }
    else if (i === 3 && ctx.mA) { const A = ctx.mA; label(ctx, LB.pz, g, A.pz); if (V.Po > 0.04) { label(ctx, LB.na, g, A.na); label(ctx, LB.ca, g, A.ca); } label(ctx, LB.k2p, g, A.k2p); if (!nw) label(ctx, TT(LB.bil), g, A.bil); }
    else if (i === 4 && ctx.nA) { const A = ctx.nA; label(ctx, TT(LB.node1), g, A.node); label(ctx, LB.nav, g, A.nav); label(ctx, TT(LB.thr), g, A.thr); label(ctx, TT(LB.myel), g, A.myel); if (!nw) label(ctx, LB.kv, g, A.kv); }
    else if (i === 5 && ctx.cA) { const A = ctx.cA; label(ctx, TT(LB.dc), g, A.dc); label(ctx, TT(LB.med), g, A.med); label(ctx, TT(LB.thal), g, A.thal); label(ctx, LB.S1, g, A.s1); }
  }
  const TYN = [L("Пачини", "Pacinian"), L("Майснер", "Meissner"), L("Меркел", "Merkel"), L("Руфини", "Ruffini")];
  function stats(ctx, i) {
    const V = ctx.V; if (!V) return []; const Hz = " Hz", mV = " mV";
    const st = [TT(L("Натиск", "Pressure")), fx(V.stim, 0) + " %"], fc = [TT(L("Честота към ЦНС", "Rate to CNS")), fx(V.fC, 0) + Hz], cv = [TT(L("Скорост", "Velocity")), fx(V.cv, 0) + " m/s"];
    if (i === 0) return [st, fc, cv, [TT(L("Латентност", "Latency")), fx(V.lat, 0) + " ms"], ["S1", fx(V.ctx, 0) + " %"]];
    if (i === 1) return [[TT(L("Записваме", "Recording")), TT(TYN[clamp(V.rt, 1, 4) - 1])], [TT(L("Пачини", "Pacinian")), fx(V.fPC, 0) + Hz], [TT(L("Майснер", "Meissner")), fx(V.fRA, 0) + Hz], [TT(L("Меркел", "Merkel")), fx(V.fSA1, 0) + Hz], [TT(L("Руфини", "Ruffini")), fx(V.fSA2, 0) + Hz]];
    if (i === 2) return [st, [TT(L("Деформация на окончанието", "Ending deformation")), fx(V.def, 0) + " %"], [TT(L("ПД при натиск", "APs on press")), fx(V.nOn, 0)], [TT(L("ПД след отпускане", "APs after release")), fx(V.nOff, 0)]].concat(V.fv > 0 ? [[TT(L("ПД на цикъл", "APs per cycle")), fx(V.follow, 2)]] : []);
    if (i === 3) return [[TT(L("Отворени Piezo2", "Open Piezo2")), fx(V.Po * 100, 0) + " %"], [TT(L("Рецепторен потенциал", "Receptor potential")), fx(V.RP, 1) + mV], [TT(L("Vm на окончанието", "Ending Vm")), fx(V.Vt, 0) + mV]];
    if (i === 4) return [[TT(L("Vm на възела", "Node Vm")), fx(V.Vn, 0) + mV], [TT(L("Праг", "Threshold")), fx(V.Vth, 0) + mV], [TT(L("Честота на ПД", "AP rate")), fx(V.fr, 0) + Hz], [TT(L("ПД общо", "Total APs")), fx(V.nT, 0)]];
    if (i === 5) return [[TT(L("Активни влакна", "Active fibers")), fx(V.nf, 0) + " / 20"], [TT(L("Популационна честота", "Population rate")), fx(V.pop, 0) + Hz], ["S1", fx(V.ctx, 0) + " %"]];
    return [fc, cv, [TT(L("Латентност", "Latency")), fx(V.lat, 0) + " ms"], [TT(L("Активни влакна", "Active fibers")), fx(V.nf, 0) + " / 20"], ["S1", fx(V.ctx, 0) + " %"]];
  }
  function mkCfg(H, id, h) {
    const nw = narrow();
    return {
      id, title: TX.title, intro: isReal() ? TX.intro : TX.introS, h: h || 460, dur: 7,
      cam: { r: FOC[0][3], th: FOC[0][4], phi: FOC[0][5], target: [FOC[0][0], FOC[0][1], FOC[0][2]], min: 1.5, max: 300, fov: 38 },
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
      [ctx.brD, ctx.brD2].forEach(f => { if (typeof f === "function") try { f(); } catch (e) { /* вече */ } });
      const G = ctx.G; if (!G) return; const seen = new Set();
      G.scene.traverse(o => { if (o.userData && o.userData.pore !== undefined) o.userData.dead = true; if (o.geometry && !seen.has(o.geometry)) { seen.add(o.geometry); o.geometry.dispose(); } if (o.material) (Array.isArray(o.material) ? o.material : [o.material]).forEach(m => { if (seen.has(m)) return; seen.add(m); ["map", "bumpMap", "normalMap", "roughnessMap", "aoMap"].forEach(k => { if (m[k] && !seen.has(m[k]) && !(m[k].userData && m[k].userData.shared === false && 0)) { seen.add(m[k]); m[k].dispose(); } }); m.dispose(); }); });
      [ctx.cFibA, ctx.cFibI].forEach(m => { if (m && !seen.has(m)) m.dispose(); });
      [ctx.mMk, ctx.nMk].forEach(m => { if (m) m.dispose(); });
      if (G.scene.environment) { G.scene.environment.dispose(); G.scene.environment = null; if (G.ren) G.ren._env = null; }
      if (ctx.msg) ctx.msg.remove();
    } catch (e) { /* вече изчистено */ }
  }

  // ---------- регистрация ----------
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
