/* ===== reflex: 3D — коленен рефлекс (рефлекс на разтягане). САМО рендерира getState(); не смята физиология. =====
   Един 3D прозорец, плавен зуум между нива, всяко в свой мащаб:
     тяло (MakeHuman CC0, m/patient.txt, седнало, стол; подбедрицата се отделя във vertex shader-а: тегло по геометрията
     около оста на коляното + обхождане по ръбовете от стъпалото → ръката върху коляното не се мести; бедрена кост BodyParts3D
     m/bd_femR.txt; капачка, сухожилие, тибия, фибула, чукче — процедурно) → снопчета на четириглавия (1 ед. = 1 mm; вретена
     успоредно, Голджи последователно) → вретено (1 ед. = 10 µm; ядрена торба ×2, верига ×4, анулоспирални Ia окончания, γ плочки;
     полюсите са скъсени по дължина) → заден корен, ганглий, гръбначен мозък L3–L4 (1 ед. = 1 mm; дебелината на влакната и
     невроните е преувеличена; α-МН = m/cell_neuron.txt) → нервно-мускулно съединение (1 ед. = 1 nm; nAChR = nachr_* тип Torpedo,
     AChE = ache_a/b, актин/миозин = xb_*) → тялото.
   Мапване (spec.visual_map): ham → чукче; th → ъгъл на подбедрицата; xs, vs → разтягане на мускула/вретеното; Ia, IaC → ПД по Ia;
     pIa, pA → залп по нерва; gHz → γ плочки; w·IaC → глутамат; V, Vh → vcolor на α-МН и сгъвачите; fa → ПД от α-МН;
     In, ipsp → интерневрон, глицин; sup → низходящ път; EPP, nmt, p.blk → nAChR, Na⁺, кураре; ca → Ca²⁺; F, Ib, emg → мостчета, Голджи, бедро.
   SEC3D.reflex.mount(wrap, getState) → stop. */
(function () {
  "use strict";
  const ID = "reflex";
  const EN = window.__EN = window.__EN || {};
  const L = (bg, en) => { if (en) (window.__EN = window.__EN || {})[bg] = en; return bg; };
  const TT = s => (typeof window.T === "function" ? window.T(s) : s);
  const isEN = () => window.PHYS_LANG === "en";
  const fx = (x, d) => { const s = (isFinite(x) ? +x : 0).toFixed(d); return isEN() ? s : s.replace(".", ","); };
  const LOW = () => (typeof LOWGPU !== "undefined" && !!LOWGPU) || (typeof navigator !== "undefined" && navigator.maxTouchPoints > 1);
  const isReal = () => !(typeof MK !== "undefined" && MK.real === false);
  const clamp = (x, a, b) => (x < a ? a : x > b ? b : x);
  const sstep = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
  const lin = (T, h) => new T.Color(h).convertSRGBToLinear();
  const RNG = seed => { let s = seed >>> 0; return () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296); };
  const D2R = Math.PI / 180;

  // ---------- цветове (spec.scene3d.legend; без зелено, жълто, златисто, кремаво) ----------
  const COL = { quad: 0xb5523b, bone: 0x9c8f93, ia: 0x1c7ed6, al: 0xe03131, cordB: 0xb08a94, wm: 0x8a9bb0, spin: 0xc0705a, ib: 0x4dabf7, gam: 0x7048e8,
    na: 0xf76707, caps: 0x868e96, myel: 0xadb5bd, inter: 0xe64980, glu: 0x9c36b5, desc: 0x7048e8, ach: 0x9c36b5, ache: 0x868e96, ca: 0x74c0fc, am: 0xc92a2a, lip: 0xe9958d };
  const hx = c => "#" + c.toString(16).padStart(6, "0");

  // ---------- текстове ----------
  const TX = {
    title: L("Коленен рефлекс: от чукчето до саркомера", "Knee jerk: from the hammer to the sarcomere"),
    intro: L("Зуум от тялото през мускулното вретено, задния корен и гръбначния мозък L3–L4 до нервно-мускулното съединение и обратно. Истински структури: тяло MakeHuman (CC0); бедрена кост BodyParts3D (CC BY-SA); α-мотоневрон — 3D модел на неврон (CC BY); nAChR (тип Torpedo, α2βγδ; при възрастен γ→ε), AChE и актомиозин — PDB. Вретеното, ганглият, гръбначният мозък и Голджи са процедурни; влакната и невроните в гръбначния мозък са уголемени, полюсите на вретеното — скъсени. В НМС юнкционалните гънки са скъсени (≈40 nm вместо 0,5–1 µm), а бутонът и митохондрията — смалени; везикулите (≈40–50 nm), цепнатината (50 nm) и белтъците са в истински мащаб.",
      "A zoom from the body through the muscle spindle, the dorsal root and spinal cord L3–L4 to the neuromuscular junction and back. Real structures: MakeHuman body (CC0); BodyParts3D femur (CC BY-SA); α-motoneuron — a 3D neuron model (CC BY); nAChR (Torpedo type, α2βγδ; adult γ→ε), AChE and actomyosin — PDB. The spindle, ganglion, spinal cord and Golgi organ are procedural; fibres and neurons in the cord are enlarged, the spindle poles shortened. At the NMJ the junctional folds are shortened (≈40 nm instead of 0.5–1 µm) and the bouton and mitochondrion are reduced; vesicles (≈40–50 nm), the cleft (50 nm) and proteins are to scale."),
    introS: L("Опростен изглед: същите нива със схематични белтъци (без PDB), без отражения от среда.", "Simplified view: the same levels with schematic proteins (no PDB), without environment reflections."),
    load: L("Зареждане на модела…", "Loading the model…")
  };
  // [t, tEn, short, shortEn, badge, d, dEn, badgeEn]
  const SD = [
    ["Коленен рефлекс: удар по сухожилието", "Knee jerk: a tap on the tendon", "Общ план", "Overview", "1",
      "Седнал човек, подбедрицата виси свободно. <b>Чукчето</b> удря сухожилието под капачката и разтяга <b>четириглавия мускул</b> с ≈1 mm за 4 ms. След ≈20 ms мускулът се съкращава и подбедрицата се изпъва с ≈26°.",
      "A seated person, lower leg hanging free. The <b>hammer</b> strikes the tendon below the kneecap and stretches the <b>quadriceps</b> by ≈1 mm in 4 ms. After ≈20 ms the muscle contracts and the lower leg extends by ≈26°."],
    ["Мускулът: вретена и орган на Голджи", "The muscle: spindles and Golgi organ", "Мускул", "Muscle", "2",
      "<b>Вретената</b> (3–10 mm) лежат <b>успоредно</b> на работните влакна и се разтягат заедно с мускула — мерят дължина и скорост. <b>Сухожилният орган на Голджи</b> е <b>последователно</b>, в сухожилието, и мери напрежението (Ib).",
      "<b>Spindles</b> (3–10 mm) lie <b>in parallel</b> with the working fibres and stretch with the muscle — they sense length and velocity. The <b>Golgi tendon organ</b> lies <b>in series</b>, in the tendon, and senses tension (Ib)."],
    ["Вретеното: Ia окончание и γ-влакна", "The spindle: Ia ending and γ fibres", "Вретено", "Spindle", "Ia",
      "Около средата на <b>интрафузалните влакна</b> (ядрена торба и верига) е навито <b>Ia окончанието</b>. Разтягането отваря механочувствителни канали, Na⁺ влиза и Ia скача от 8 до ≈210 Hz. <b>γ-влакната</b> свиват полюсите и държат вретеното опънато.",
      "The <b>Ia ending</b> coils around the middle of the <b>intrafusal fibres</b> (nuclear bag and chain). Stretch opens mechanosensitive channels, Na⁺ enters and Ia jumps from 8 to ≈210 Hz. <b>γ fibres</b> contract the poles and keep the spindle taut."],
    ["Ia влакно → заден корен L3–L4", "Ia fibre → dorsal root L3–L4", "Аферент", "Afferent", "70 m/s",
      "Импулсите скачат от възел към възел по дебелото миелинизирано <b>Ia влакно</b> (≈70 m/s): бедрен нерв, ганглий на задния корен, <b>заден корен L3–L4</b>. Пътят е ≈0,55 m, ≈8 ms. Демиелинизацията забавя и разсейва залпа.",
      "Impulses jump from node to node along the thick myelinated <b>Ia fibre</b> (≈70 m/s): femoral nerve, dorsal root ganglion, <b>dorsal root L3–L4</b>. The path is ≈0.55 m, ≈8 ms. Demyelination slows and disperses the volley."],
    ["Гръбначен мозък: синапс и инхибиране", "Spinal cord: synapse and inhibition", "Гр. мозък", "Cord", "1 синапс",
      "Ia терминалът отделя <b>глутамат</b> върху <b>α-мотоневрона</b> на същия мускул: след ≈0,7 ms EPSP го вдига от −64 до ≈ −42 mV и той изстрелва ПД. Колатерал възбужда <b>Ia интерневрон</b> → глицин → IPSP ≈3 mV на мотоневроните на сгъвачите.",
      "The Ia terminal releases <b>glutamate</b> onto the <b>α-motoneuron</b> of the same muscle: after ≈0.7 ms the EPSP lifts it from −64 to ≈ −42 mV and it fires. A collateral excites an <b>Ia interneuron</b> → glycine → an IPSP of ≈3 mV in flexor motoneurons.", "1 synapse"],
    ["α-аксон → НМС → съкращение", "α axon → NMJ → contraction", "НМС", "NMJ", "ACh",
      "ПД по <b>α-аксона</b> (≈60 m/s, ≈10 ms) стига до плочката. <b>Ацетилхолин</b> отваря nAChR: EPP ≈60 mV, ≈3× над прага. ПД в мускула освобождава <b>Ca²⁺</b> от SR и мостчетата актин–миозин дърпат. Кураре заема nAChR и EPP пада под прага.",
      "The AP runs down the <b>α axon</b> (≈60 m/s, ≈10 ms) to the end plate. <b>Acetylcholine</b> opens nAChR: EPP ≈60 mV, ≈3× threshold. The muscle AP releases <b>Ca²⁺</b> from the SR and actin–myosin cross-bridges pull. Curare occupies nAChR and the EPP falls below threshold."],
    ["Подбедрицата подскача", "The lower leg kicks", "Резултат", "Result", "≈26°",
      "Силата на четириглавия (≈370 N) изпъва подбедрицата с ≈26°, после тя се люлее като махало. Съкращението разтоварва вретената и Ia замлъква. Без низходящо инхибиране — по-силен рефлекс и <b>клонус</b>; при невропатия — слаб и закъснял.",
      "Quadriceps force (≈370 N) extends the lower leg by ≈26°, then it swings like a pendulum. The contraction unloads the spindles and Ia falls silent. Without descending inhibition — a stronger reflex and <b>clonus</b>; in neuropathy — weak and late."]
  ];
  const STG = SD.map((a, k) => { L(a[0], a[1]); L(a[2], a[3]); L(a[5], a[6]); const b = a[4], bE = a[7] || a[4]; if (a[7]) L(b, bE);
    const n = String(k + 1); EN[n + ". " + a[0]] = n + ". " + a[1]; EN[n + ". " + a[2]] = n + ". " + a[3]; EN["<span>" + n + "</span>" + a[2]] = "<span>" + n + "</span>" + a[3];
    EN["#. " + a[0]] = "#. " + a[1]; EN[b + ". " + a[0]] = bE + ". " + a[1]; EN[b + ". " + a[2]] = bE + ". " + a[3]; EN["<span>" + b + "</span>" + a[2]] = "<span>" + bE + "</span>" + a[3];
    return { t: a[0], short: a[2], badge: b, d: a[5] }; });
  const LVL = ["body", "musc", "spin", "cord", "cord", "nmj", "body"];
  const DEPTH = { body: 0, musc: 1, spin: 2, cord: 2, nmj: 3 };

  // ---------- легенда по етап (3–7 реда; само цветовете в кадъра) ----------
  const LR = {
    quad: [hx(COL.quad), L("четириглав мускул", "quadriceps"), "box"], bone: [hx(COL.bone), L("кост, сухожилие", "bone, tendon"), "box"],
    ia: [hx(COL.ia), L("Ia влакно", "Ia fibre")], al: [hx(COL.al), L("α-аксон", "α axon")], cordB: [hx(COL.cordB), L("гръбначен мозък", "spinal cord"), "box"],
    fib: [hx(COL.quad), L("работни влакна", "working fibres"), "box"], spinB: [hx(COL.spin), L("вретено", "spindle"), "box"], iaS: [hx(COL.ia), "Ia"],
    ib: [hx(COL.ib), L("Ib (Голджи)", "Ib (Golgi)")], gam: [hx(COL.gam), L("γ-влакно", "γ fibre")], ten: [hx(COL.bone), L("сухожилие", "tendon"), "box"],
    intra: [hx(COL.spin), L("интрафузални влакна", "intrafusal fibres"), "box"], spir: [hx(COL.ia), L("Ia спирала / ПД", "Ia spiral / AP")], gpl: [hx(COL.gam), L("γ плочки", "γ plates")],
    na: [hx(COL.na), "Na⁺"], caps: [hx(COL.caps), L("капсула", "capsule"), "box"],
    iaAP: [hx(COL.ia), L("Ia влакно / ПД", "Ia fibre / AP")], myel: [hx(COL.myel), L("миелин", "myelin"), "box"], naN: [hx(COL.na), L("Na⁺ във възлите", "Na⁺ at the nodes")],
    gang: [hx(COL.cordB), L("ганглий, сиво вещество", "ganglion, grey matter"), "box"], wm: [hx(COL.wm), L("бяло вещество, корени", "white matter, roots"), "box"],
    vr: [hx(COL.al), L("преден корен (α)", "ventral root (α)")], gray: [hx(COL.cordB), L("сиво вещество", "grey matter"), "box"],
    iaT: [hx(COL.ia), L("Ia терминал", "Ia terminal")], amn: [hx(COL.al), L("α-мотоневрон", "α-motoneuron")], inter: [hx(COL.inter), L("Ia интерневрон / глицин", "Ia interneuron / glycine")],
    glu: [hx(COL.glu), L("глутамат", "glutamate")], desc: [hx(COL.desc), L("низходящ път", "descending tract")],
    term: [hx(COL.al), L("α-терминал", "α terminal"), "box"], ach: [hx(COL.ach), L("ацетилхолин", "acetylcholine")], nachr: [hx(COL.na), L("nAChR, Nav / Na⁺", "nAChR, Nav / Na⁺"), "box"],
    ache: [hx(COL.ache), L("AChE, базална ламина", "AChE, basal lamina"), "box"], acheK: [hx(COL.ache), L("AChE, ламина, кураре", "AChE, lamina, curare"), "box"], ca: [hx(COL.ca), "Ca²⁺"],
    am: [hx(COL.am), L("актин–миозин", "actin–myosin"), "box"], lip: [hx(COL.lip), L("мембрани (липиди)", "membranes (lipids)"), "box"]
  };
  Object.keys(LR).forEach(k => { const [c, l, sh] = LR[k], i = `<i class="${sh || "dot"}" style="background:${c}"></i>`; if (EN[l]) EN[i + l] = i + EN[l]; });
  const LEGS = [["quad", "bone", "ia", "al", "cordB"], ["fib", "spinB", "iaS", "ib", "gam", "ten"], ["intra", "spir", "gpl", "na", "caps"],
    ["iaAP", "myel", "naN", "gang", "wm", "vr"], ["gray", "wm", "iaT", "amn", "inter", "glu", "desc"], ["term", "ach", "nachr", "ache", "ca", "am", "lip"], ["quad", "bone", "ia", "al", "cordB"]];
  const legRows = (i, blk) => LEGS[i].map(k => LR[k === "ache" && blk > 0.5 ? "acheK" : k]);
  const LB = {
    ham: L("чукче", "hammer"), ten: L("сухожилие", "tendon"), quad: L("четириглав мускул", "quadriceps"), leg: L("подбедрица", "lower leg"), lat: L("латентност", "latency"),
    spin: L("вретено", "spindle"), gto: L("орган на Голджи", "Golgi organ"), iaf: L("Ia влакно", "Ia fibre"), bag: L("ядрена торба", "nuclear bag"), chain: L("ядрена верига", "nuclear chain"),
    spir: L("Ia спирала", "Ia spiral"), gam: L("γ-влакно", "γ fibre"), node: L("възел на Ранвие", "node of Ranvier"), myel: L("миелин", "myelin"), gang: L("ганглий", "ganglion"),
    droot: L("заден корен", "dorsal root"), iat: L("Ia терминал", "Ia terminal"), amn: L("α-мотоневрон", "α-motoneuron"), inter: L("Ia интерневрон", "Ia interneuron"),
    flex: L("към сгъвачите", "to flexors"), term: L("α-терминал", "α terminal"), am: L("актин–миозин", "actin–myosin"), desc: L("низходящ път", "descending tract")
  };

  // ---------- макет (докато изгледът липсва): моделът от __M, удар на ≈4 s; иначе аналитично ----------
  const SLOW = 40, P0 = { hit: 60, gam: 50, sup: 100, cv: 100, blk: 0, ia: 100 };
  let mk = null;
  function MOCK() {
    const now = (typeof performance !== "undefined" ? performance.now() : Date.now()) / 1000, M = window.__M && window.__M[ID];
    if (M && M.init && M.step && M.derived && M.tap) {
      if (!mk || mk.M !== M) { const p = M.params0(); mk = { M, p, s: M.init(p), t0: now, last: now, cyc: -1 }; }
      const dt = clamp(now - mk.last, 0, 0.1); mk.last = now; const c = Math.floor((now - mk.t0) / 4);
      if (c !== mk.cyc) { mk.cyc = c; M.tap(mk.s); }
      M.step(mk.s, mk.p, dt * SLOW); return Object.assign({}, mk.s, M.derived(mk.s, mk.p), { p: mk.p });
    }
    const tt = ((now % 4) * SLOW * 4), u = tt / 4, xs = tt < 300 ? 1.2 * u * u * Math.exp(2 * (1 - u)) : 0, tau = tt - 25;
    const th = tau > 0 ? 37 * Math.exp(-tau / 300) * Math.sin(2 * Math.PI * tau / 480) : 0, F = tau > -5 ? 370 * ((tau + 5) / 30) * Math.exp(1 - (tau + 5) / 30) : 0;
    const Ia = clamp(8 + 4 * xs * 40, 0, 210), pI = (tt - 2) / 8.6, pA = (tt - 12) / 10, aM = clamp(1 - Math.abs(tt - 22) / 4, 0, 1);
    return { tt, th, xs, vs: 0, Ia, IaC: tt > 9 && tt < 20 ? 180 : 8, pIa: pI >= 0 && pI <= 1 ? pI : -1, pA: pA >= 0 && pA <= 1 ? pA : -1, ham: tt < 12 ? 1 - tt / 12 : 0,
      V: -64 + 22 * clamp(1 - Math.abs(tt - 12) / 4, 0, 1), fa: 100 * aM, Vh: -65 - 3 * aM, In: aM, ipsp: 3 * aM, w: 1, epsp: 22 * aM, aM, EPP: 60 * aM, nmt: 100, emg: aM, ca: F / 400, F, Ib: 0.2 * F,
      vIa: 70, vA: 60, dIa: 8.6, dA: 10, gHz: 20, lat: 25, pk: 26, nb: 1, p: P0 };
  }

  // ---------- общи помощници (без заделяне на памет в кадъра) ----------
  let T_ = null; const _v = [], _q = [], _m = [];
  function tmp(T) { if (T_ === T) return; T_ = T; for (let k = 0; k < 8; k++) { _v[k] = new T.Vector3(); _q[k] = new T.Quaternion(); _m[k] = new T.Matrix4(); } _v.s = new T.Vector3(); }
  function mkPath(T, pts, n) {
    let P = pts.map(p => (p.isVector3 ? p.clone() : new T.Vector3(p[0], p[1], p[2])));
    if (n && P.length > 2) P = new T.CatmullRomCurve3(P, false, "centripetal").getPoints(n);
    const N = P.length, a = new Float32Array(N * 3), c = new Float32Array(N); let Lg = 0;
    P.forEach((p, i) => { a[3 * i] = p.x; a[3 * i + 1] = p.y; a[3 * i + 2] = p.z; if (i) Lg += p.distanceTo(P[i - 1]); c[i] = Lg; });
    return { a, c, L: Lg, N, pts: P };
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
    const lo = LOW(), g = new T.SphereGeometry(1, seg || (lo ? 16 : 22), seg ? (seg * 0.7) | 0 : (lo ? 12 : 16)), p = g.attributes.position, f = 2.3, ph = seed * 1.7, a = amp == null ? 0.1 : amp;
    for (let i = 0; i < p.count; i++) { const X = p.getX(i), Y = p.getY(i), Z = p.getZ(i), d = 1 + a * (Math.sin(X * f + ph) * Math.cos(Y * f * 1.3 - Z * f) + 0.6 * Math.sin(Y * f * 2.3 + Z * f * 1.9 + ph) + 0.4 * Math.cos(X * f * 3.1 - Y * f * 2.7 + Z * f * 3.7 + ph));
      p.setXYZ(i, X * d * r * (sx || 1) + x, Y * d * r * (sy || 1) + y, Z * d * r * (sz || 1) + z); }
    g.computeVertexNormals(); return g;
  }
  // цилиндър между две точки (r0 при a, r1 при b)
  function cyl(T, a, b, r0, r1, seg) {
    const d = new T.Vector3().subVectors(b, a), Lg = d.length(), g = new T.CylinderGeometry(r1, r0, Lg, seg || 8, 1, true);
    g.translate(0, Lg / 2, 0); g.applyMatrix4(new T.Matrix4().makeRotationFromQuaternion(new T.Quaternion().setFromUnitVectors(new T.Vector3(0, 1, 0), d.normalize()))); g.translate(a.x, a.y, a.z); return g;
  }
  function tube(T, pts, r, seg, rs) { return new T.TubeGeometry(new T.CatmullRomCurve3(pts.map(p => (p.isVector3 ? p : new T.Vector3(p[0], p[1], p[2]))), false, "centripetal"), seg || 40, r, rs || 8, false); }
  function pmat(T, hex, o) { return new T.MeshStandardMaterial(Object.assign({ color: lin(T, hex), roughness: 0.5, metalness: 0, emissive: lin(T, hex), emissiveIntensity: 0.25, envMapIntensity: 0.6 }, o || {})); }
  function glowMat(T, hex, op) { return new T.MeshBasicMaterial({ color: lin(T, hex), transparent: true, opacity: op || 0.5, blending: T.AdditiveBlending, depthWrite: false, toneMapped: false }); }
  function physMat(T, hex, o, real) {
    o = o || {};
    if (!real) { const r = Object.assign({}, o); ["clearcoat", "clearcoatRoughness", "sheen", "transmission"].forEach(k => delete r[k]); return new T.MeshStandardMaterial(Object.assign({ color: lin(T, hex), roughness: 0.7, metalness: 0 }, r)); }
    return new T.MeshPhysicalMaterial(Object.assign({ color: lin(T, hex), roughness: 0.55, metalness: 0, clearcoat: LOW() ? 0.3 : 0.5, clearcoatRoughness: 0.3, envMapIntensity: 0.8 }, o));
  }
  function pool(T, par, geo, mat, max, ro) {
    const m = new T.InstancedMesh(geo, mat, Math.max(1, max)); m.count = 0; m.frustumCulled = false; m.instanceMatrix.setUsage(T.DynamicDrawUsage); if (ro != null) m.renderOrder = ro; par.add(m);
    return { m, k: 0, max: Math.max(1, max) };
  }
  function put(P, pos, s, q) { if (P.k >= P.max || s <= 0.0001) return; _v.s.set(s, s, s); _m[0].compose(pos, q || _q[7], _v.s); P.m.setMatrixAt(P.k++, _m[0]); }
  function endP(P) { P.m.count = P.k; P.m.instanceMatrix.needsUpdate = true; P.k = 0; }
  // поток по пътища: брой ∝ честота, движение ∝ скорост
  function stream(P, paths, n, o) {
    o = o || {}; const R = RNG(o.seed || (n * 7 + paths.length * 13)), ph = new Float32Array(n), j = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) { ph[i] = R(); j[3 * i] = R() * 2 - 1; j[3 * i + 1] = R() * 2 - 1; j[3 * i + 2] = R() * 2 - 1; }
    return { P, paths, n, ph, j, acc: 0, jit: o.jit || 0, size: o.size || 1, fade: o.fade == null ? 0.08 : o.fade };
  }
  function runS(S, cnt, speed, dt) {
    S.acc += dt * speed; const n = Math.min(S.n, Math.round(cnt)), v = _v[1], NP = S.paths.length;
    for (let i = 0; i < n; i++) {
      const u = (S.ph[i] + S.acc) % 1, pa = S.paths[i % NP]; pathAt(pa, u, v);
      if (S.jit) { const w = Math.sin(u * Math.PI); v.x += S.jit * S.j[3 * i] * w; v.y += S.jit * S.j[3 * i + 1] * w; v.z += S.jit * S.j[3 * i + 2] * w; }
      put(S.P, v, S.size * (S.fade > 0 ? Math.min(1, u / S.fade, (1 - u) / S.fade) : 1));
    }
  }
  function canvasTex(T, w, h, draw, rep) {
    const c = document.createElement("canvas"); c.width = w; c.height = h; const g = c.getContext("2d"); draw(g, w, h);
    const t = new T.CanvasTexture(c); t.wrapS = t.wrapT = T.RepeatWrapping; if (rep) t.repeat.set(rep[0], rep[1]); t.anisotropy = 4; return t;
  }
  function recolor(T, g, hex, k) {
    const c = g.attributes.color, b = lin(T, hex); if (!c) { paintGeo(T, g, hex); return g; }
    for (let i = 0; i < c.count; i++) { const l = Math.pow(0.2126 * c.getX(i) + 0.7152 * c.getY(i) + 0.0722 * c.getZ(i), 1 / 2.2), f = (k || 0.7) + 0.55 * l; c.setXYZ(i, b.r * f, b.g * f, b.b * f); }
    c.needsUpdate = true; return g;
  }
  function paintGeo(T, g, hex) {
    const p = g.attributes.position, n = p.count, c = new Float32Array(n * 3), b = lin(T, hex);
    for (let i = 0; i < n; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i), f = 0.8 + 0.18 * Math.sin(x * 1.3 + y * 0.9) * Math.cos(z * 1.1 - y * 0.7); c[3 * i] = b.r * f; c[3 * i + 1] = b.g * f; c[3 * i + 2] = b.b * f; }
    g.setAttribute("color", new T.BufferAttribute(c, 3)); return g;
  }
  function molM(T, real, o) {
    o = o || {};
    if (!real) return new T.MeshStandardMaterial(Object.assign({ color: 0xffffff, roughness: 0.6, metalness: 0, vertexColors: true }, o));
    return new T.MeshPhysicalMaterial(Object.assign({ color: 0xffffff, vertexColors: true, roughness: 0.5, metalness: 0, clearcoat: 0.3, clearcoatRoughness: 0.4, envMapIntensity: 0.7 }, o));
  }
  const ld = (ctx, T, url) => (typeof MK !== "undefined" && MK.loadMesh ? MK.loadMesh(T, url).then(g => (ctx.dead ? null : g.clone())) : Promise.reject(new Error("MK")));
  const warn = (ctx, w, e) => { if (!ctx.dead) console.warn("reflex-3d: " + w, e && e.message); };
  function scaleBar(T, len, label, size) {
    try { if (window.S1K && S1K.scale) return S1K.scale(T, len, label, { size: size || 0.4, th: len * 0.012 }); } catch (e) { /* без линийка */ }
    return null;
  }
  // напречна набразденост (Z, I, A, H, M) за влакна
  const bandTex = (T, rep) => canvasTex(T, 8, 128, (c, w, h) => { [[0, 0.03, 80], [0.03, 0.2, 230], [0.2, 0.42, 128], [0.42, 0.47, 160], [0.47, 0.53, 112], [0.53, 0.58, 160], [0.58, 0.8, 128], [0.8, 0.97, 230], [0.97, 1, 80]]
    .forEach(([a, b, v]) => { c.fillStyle = `rgb(${v},${v},${v})`; c.fillRect(0, a * h, w, (b - a) * h + 1); }); }, rep);
  // надлъжни влакна (снопчета, сухожилие)
  const grainTex = (T, seed, rep, lo, hi) => canvasTex(T, 128, 64, (c, w, h) => { const R = RNG(seed); c.fillStyle = `rgb(${hi},${hi},${hi})`; c.fillRect(0, 0, w, h);
    for (let k = 0; k < 90; k++) { const x = R() * w, v = lo + (hi - lo) * R(); c.fillStyle = `rgba(${v | 0},${v | 0},${v | 0},0.8)`; c.fillRect(x, 0, 0.6 + R() * 1.6, h); } }, rep);

  // =====================================================================================
  // НИВО 1: ТЯЛО (1 ед. = 1 m × 3; седнало, лице към +z; дясното бедро е при x < 0)
  // =====================================================================================
  const BS = 3;
  function buildBody(ctx, T, G) {
    const g = new T.Group(); g.name = "lvBody"; G.scene.add(g); ctx.LV.body = { g, base: 1 };
    const R = new T.Group(); R.scale.setScalar(BS); R.position.set(0, -0.19 * BS, -0.18 * BS); g.add(R); ctx.bR = R;
    const V = (x, y, z) => new T.Vector3(x, y, z), real = ctx.real;
    // коляно: ос през кондилите на бедрената кост (от срезовете на модела), бедрото сочи навън
    const K = ctx.K = V(-0.225, -0.03, 0.34), dT = ctx.dT = V(-0.363, 0, 0.932).normalize(), A = ctx.kA = V(0.932, 0, 0.363).normalize(), UP = V(0, 1, 0);
    const rel = (a, b) => K.clone().addScaledVector(dT, a).addScaledVector(UP, b);   // точка: a напред по бедрото, b нагоре
    ctx.skinU = { uTh: { value: 0 }, uK: { value: K.clone() }, uA: { value: A.clone() }, uOp: { value: real ? 0.46 : 0.5 } };
    const boneM = physMat(T, 0x968c86, { roughness: 0.62, clearcoat: real ? 0.15 : 0 }, real);
    // подбедрица (въртене около оста на коляното ∝ th): тибия, фибула
    const sh = new T.Group(); sh.position.copy(K); R.add(sh); ctx.shank = sh;
    {
      const pr = [[0.001, 0.0], [0.036, -0.002], [0.043, -0.012], [0.04, -0.028], [0.028, -0.055], [0.018, -0.09], [0.0145, -0.17], [0.0135, -0.28], [0.016, -0.345], [0.022, -0.37], [0.02, -0.38], [0.001, -0.383]].map(p => new T.Vector2(p[0], p[1]));
      const tg = new T.LatheGeometry(pr, 22); tg.scale(1, 1, 0.82); tg.rotateY(Math.atan2(dT.x, dT.z));
      const off = V(0, -0.022, 0).addScaledVector(A, 0.008).addScaledVector(dT, 0.008); tg.translate(off.x, off.y, off.z);
      const tib = new T.Mesh(tg, boneM); sh.add(tib);
      const f0 = V(0, -0.06, 0).addScaledVector(A, -0.034).addScaledVector(dT, -0.012), f1 = V(0, -0.385, 0).addScaledVector(A, -0.03).addScaledVector(dT, -0.006);
      sh.add(new T.Mesh(merge(T, [cyl(T, f0, f1, 0.009, 0.007, 10), sph(T, 0.011, f0.x, f0.y + 0.004, f0.z, 10), sph(T, 0.01, f1.x, f1.y, f1.z, 10)]), boneM));
    }
    // капачка (следва сухожилието наполовина), лигамент на капачката — между върха й и грапавината на тибията
    const pv = new T.Group(); pv.position.copy(K); R.add(pv); ctx.patP = pv;
    { const pg = lumpy(T, 1, 0, 0, 0, 3, 0.024, 0.028, 0.011, 0.05); pg.rotateY(Math.atan2(dT.x, dT.z)); const c = V(0, 0.012, 0).addScaledVector(dT, 0.054); pg.translate(c.x, c.y, c.z); pv.add(new T.Mesh(pg, boneM)); }
    ctx.apexL = V(0, -0.012, 0).addScaledVector(dT, 0.052); ctx.tubL = V(0, -0.072, 0).addScaledVector(dT, 0.044);
    {
      const tg = new T.CylinderGeometry(1, 1, 1, 14, 10, false);
      const tm = physMat(T, COL.bone, { roughness: 0.38, clearcoat: real ? 0.5 : 0 }, real); ctx.dentU = { value: 0 };
      tm.onBeforeCompile = s => { s.uniforms.uDent = ctx.dentU; s.vertexShader = s.vertexShader.replace("#include <common>", "#include <common>\nuniform float uDent;")
        .replace("#include <begin_vertex>", "#include <begin_vertex>\ntransformed.z-=uDent*cos(position.y*3.14159);transformed.x*=1.0+0.4*uDent*cos(position.y*3.14159);"); };
      const td = new T.Mesh(tg, tm); R.add(td); ctx.tend = td; td.scale.set(0.012, 0.06, 0.0045);
    }
    // чукче (Тейлър): гумена триъгълна глава + стоманена дръжка; люлее се около оста A в равнината на крака
    {
      const hg = new T.Group(), rub = physMat(T, 0x7a3b33, { roughness: 0.7, clearcoat: 0 }, real), st = physMat(T, 0x9aa1a8, { roughness: 0.3, metalness: 0.85 }, real);
      const s = new T.Shape(); s.moveTo(0, -0.026); s.quadraticCurveTo(0.004, -0.03, 0.008, -0.024); s.lineTo(0.03, 0.016); s.quadraticCurveTo(0.033, 0.024, 0.024, 0.024); s.lineTo(-0.024, 0.024); s.quadraticCurveTo(-0.033, 0.024, -0.03, 0.016); s.lineTo(-0.008, -0.024); s.quadraticCurveTo(-0.004, -0.03, 0, -0.026);
      const hd = new T.ExtrudeGeometry(s, { depth: 0.014, bevelEnabled: true, bevelThickness: 0.003, bevelSize: 0.003, bevelSegments: 3, curveSegments: 8 });
      hd.translate(0, 0, -0.007); hd.applyMatrix4(new T.Matrix4().set(0, 0, 1, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 1));   // триъгълникът в равнината на замаха, връхът към сухожилието
      hd.translate(0, -0.2, 0.0); const head = new T.Mesh(hd, rub); hg.add(head);
      hg.add(new T.Mesh(merge(T, [cyl(T, V(0, -0.19, 0), V(0, 0.03, 0), 0.0032, 0.0045, 12), sph(T, 0.006, 0, 0.032, 0, 10)]), st));
      const C = rel(0.064, -0.047); ctx.hitP = C.clone();
      const piv = C.clone().addScaledVector(UP, 0.2).addScaledVector(dT, 0.026);
      const box = new T.Group(); box.position.copy(piv); box.quaternion.setFromRotationMatrix(new T.Matrix4().makeBasis(A, UP, dT)); box.add(hg); R.add(box); ctx.hammer = hg;
      ctx.hamL = V(0, -0.2, 0.03);
    }
    // пулсове по нервите
    ctx.bp = { ia: pool(T, R, new T.SphereGeometry(1, 10, 8), glowMat(T, COL.ia, 0.85), 8, 6), al: pool(T, R, new T.SphereGeometry(1, 10, 8), glowMat(T, COL.al, 0.85), 8, 6) };
    ctx.PL.body = [ctx.bp.ia, ctx.bp.al];
    ld(ctx, T, "m/patient.txt").then(geo => { if (geo) onBody(ctx, T, geo); }).catch(e => warn(ctx, "body", e));
    ld(ctx, T, "m/bd_femR.txt").then(geo => { if (!geo || ctx.dead) return;
      // BodyParts3D: +x медиално, +y проксимално, +z напред → ос коляно–тазобедрена става
      const Hp = V(-0.095, 0.02, -0.03), Y = Hp.clone().sub(K), len = Y.length(); Y.normalize(); const X = A.clone().addScaledVector(Y, -A.dot(Y)).normalize(), Z = new T.Vector3().crossVectors(X, Y);
      geo.computeBoundingBox(); const bb = geo.boundingBox, s = len * 1.1 / (bb.max.y - bb.min.y);
      geo.translate(1.48, -(bb.min.y + 0.5), -0.2); geo.scale(s, s, s); geo.applyMatrix4(new T.Matrix4().makeBasis(X, Y, Z)); geo.translate(K.x, K.y, K.z); geo.computeVertexNormals();
      if (geo.attributes.color) geo.deleteAttribute("color");
      R.add(new T.Mesh(geo, boneM)); }).catch(e => warn(ctx, "femur", e));
  }
  function kneeShader(m, U, skin) {
    m.onBeforeCompile = s => {
      Object.assign(s.uniforms, U);
      s.vertexShader = s.vertexShader.replace("#include <common>", "#include <common>\nattribute float aW;attribute float aF;varying float vF;uniform float uTh;uniform vec3 uK;uniform vec3 uA;\nvec3 rotK(vec3 v,float a){float c=cos(a),s=sin(a);return v*c+cross(uA,v)*s+uA*dot(uA,v)*(1.0-c);}")
        .replace("#include <beginnormal_vertex>", "#include <beginnormal_vertex>\nobjectNormal=rotK(objectNormal,-uTh*aW);")
        .replace("#include <begin_vertex>", "#include <begin_vertex>\nvF=aF;transformed=uK+rotK(transformed-uK,-uTh*aW);");
      if (skin) s.fragmentShader = s.fragmentShader.replace("#include <common>", "#include <common>\nuniform float uOp;varying float vF;")
        .replace("#include <dithering_fragment>", "#include <dithering_fragment>\n{float fr=pow(1.0-abs(dot(normalize(vNormal),normalize(vViewPosition))),1.7);gl_FragColor.a=mix(uOp,0.95,fr)*vF;}");
    };
  }
  // тегло на подбедрицата: равнина през оста (бисектриса бедро/подбедрица) ± 3,5 cm + обхождане по ръбовете от стъпалото
  function kneeW(ctx, T, g) {
    const P = g.attributes.position.array, n = P.length / 3, I = g.index.array, K = ctx.K, nS = ctx.dT.clone().multiplyScalar(0.3).add(new T.Vector3(0, -1, 0)).normalize();
    const w0 = new Float32Array(n); for (let i = 0; i < n; i++) w0[i] = sstep(-0.035, 0.035, (P[3 * i] - K.x) * nS.x + (P[3 * i + 1] - K.y) * nS.y + (P[3 * i + 2] - K.z) * nS.z);
    const deg = new Int32Array(n + 1); for (let f = 0; f < I.length; f++) deg[I[f] + 1] += 2;
    for (let i = 0; i < n; i++) deg[i + 1] += deg[i];
    const adj = new Int32Array(deg[n]), fill = deg.slice(0, n);
    for (let f = 0; f < I.length; f += 3) { const a = I[f], b = I[f + 1], c = I[f + 2]; adj[fill[a]++] = b; adj[fill[a]++] = c; adj[fill[b]++] = a; adj[fill[b]++] = c; adj[fill[c]++] = a; adj[fill[c]++] = b; }
    let seed = 0, ym = 9; for (let i = 0; i < n; i++) if (P[3 * i] < -0.05 && P[3 * i + 1] < ym) { ym = P[3 * i + 1]; seed = i; }
    const vis = new Uint8Array(n), q = new Int32Array(n); let h = 0, t = 0; q[t++] = seed; vis[seed] = 1;
    while (h < t) { const v = q[h++]; for (let k = deg[v]; k < deg[v + 1]; k++) { const u = adj[k]; if (!vis[u] && w0[u] > 0) { vis[u] = 1; q[t++] = u; } } }
    const w = new Float32Array(n); for (let i = 0; i < n; i++) w[i] = vis[i] ? w0[i] : 0;
    g.setAttribute("aW", new T.BufferAttribute(w, 1));
  }
  // само изследваният крак: свързаната от стъпалото част на мрежата около оста на бедрото; към тазобедрената става кожата избледнява
  function legOnly(ctx, T, g, thA) {
    const P = g.attributes.position.array, n = P.length / 3, I = g.index.array, K = ctx.K, A = ctx.kA;
    // бедро: до 12 cm от оста му (по срезове на модела) и пред тазобедрената става; подбедрица и стъпало: всичко под коляното
    const al = new Float32Array(n), ok = new Uint8Array(n);
    for (let i = 0; i < n; i++) { const x = P[3 * i], y = P[3 * i + 1], z = P[3 * i + 2], l = (x - K.x) * A.x + (z - K.z) * A.z;
      if (z < 0.27) { const c = thA(z), r = Math.hypot(x - c[0], y - c[1]); ok[i] = z > 0.02 && r < 0.15 ? 1 : 0; al[i] = sstep(0.03, 0.16, z) * (1 - sstep(0.125, 0.15, r)); }
      else { ok[i] = Math.abs(l) < 0.16 && y < 0.3 ? 1 : 0; al[i] = 1; } }
    const par = new Int32Array(n); for (let i = 0; i < n; i++) par[i] = i;
    const find = v => { while (par[v] !== v) { par[v] = par[par[v]]; v = par[v]; } return v; };
    for (let f = 0; f < I.length; f += 3) { const a = I[f], b = I[f + 1], c = I[f + 2]; if (ok[a] && ok[b] && ok[c]) { const ra = find(a); par[find(b)] = ra; par[find(c)] = ra; } }
    let seed = 0, ym = 9; for (let i = 0; i < n; i++) if (ok[i] && P[3 * i] < -0.05 && P[3 * i + 1] < ym) { ym = P[3 * i + 1]; seed = i; }
    const root = find(seed), map = new Int32Array(n).fill(-1), idx = []; let m = 0;
    for (let f = 0; f < I.length; f += 3) { const a = I[f], b = I[f + 1], c = I[f + 2]; if (!(ok[a] && ok[b] && ok[c]) || find(a) !== root) continue;
      [a, b, c].forEach(v => { if (map[v] < 0) map[v] = m++; idx.push(map[v]); }); }
    const out = new T.BufferGeometry();
    ["position", "normal", "color", "aW"].forEach(k => { const at = g.attributes[k]; if (!at) return; const s = at.itemSize, src = at.array, dst = new Float32Array(m * s);
      for (let i = 0; i < n; i++) { const j = map[i]; if (j >= 0) for (let c = 0; c < s; c++) dst[j * s + c] = src[i * s + c]; }
      out.setAttribute(k, new T.BufferAttribute(dst, s)); });
    const fd = new Float32Array(m); for (let i = 0; i < n; i++) if (map[i] >= 0) fd[map[i]] = al[i];
    // моделът е с тъмно облекло под коляното → целият крак е в тона на кожата
    const cl = out.attributes.color;
    if (cl) { const c = cl.array; let r = 0, gg = 0, b = 0, k = 0;
      const sk = i => c[3 * i] + c[3 * i + 1] + c[3 * i + 2] > 0.9 && c[3 * i] > 1.2 * c[3 * i + 2];
      for (let i = 0; i < m; i++) if (sk(i)) { r += c[3 * i]; gg += c[3 * i + 1]; b += c[3 * i + 2]; k++; }
      if (k) { r /= k; gg /= k; b /= k; for (let i = 0; i < m; i++) if (!sk(i)) { c[3 * i] = r; c[3 * i + 1] = gg; c[3 * i + 2] = b; } } }
    out.setAttribute("aF", new T.BufferAttribute(fd, 1)); out.setIndex(idx);
    return out;
  }
  function onBody(ctx, T, g) {
    if (ctx.dead) return; const R = ctx.bR, real = ctx.real, V = (x, y, z) => new T.Vector3(x, y, z);
    g.computeVertexNormals(); kneeW(ctx, T, g); const P = g.attributes.position.array, n = P.length / 3;
    const U = ctx.skinU;
    // ос на дясното бедро по срезове
    const tx = [], ty = [], ZS = [0.08, 0.16, 0.24, 0.32];
    ZS.forEach(z0 => { let sx = 0, sy = 0, c = 0; for (let i = 0; i < n; i++) { const x = P[3 * i], y = P[3 * i + 1], z = P[3 * i + 2]; if (x < -0.03 && x > -0.22 && y > -0.02 && y < 0.24 && Math.abs(z - z0) < 0.02) { sx += x; sy += y; c++; } } tx.push(c ? sx / c : -0.11); ty.push(c ? sy / c : 0.11); });
    const thA = z => { const f = clamp((z - 0.08) / 0.24 * 3, 0, 2.999), i = Math.floor(f), w = f - i; return [tx[i] + (tx[i + 1] - tx[i]) * w, ty[i] + (ty[i + 1] - ty[i]) * w]; };
    const lg0 = legOnly(ctx, T, g, thA);
    const pre = new T.Mesh(lg0, new T.MeshBasicMaterial({ colorWrite: false, depthWrite: true, transparent: true, polygonOffset: true, polygonOffsetFactor: 1, polygonOffsetUnits: 2 })); kneeShader(pre.material, U, false); pre.renderOrder = 2.5; pre.frustumCulled = false; R.add(pre);
    const sm = real ? new T.MeshPhysicalMaterial({ vertexColors: true, roughness: 0.56, clearcoat: ctx.low ? 0 : 0.14, clearcoatRoughness: 0.5, envMapIntensity: 0.5, transparent: true, depthWrite: true })
      : new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.8, envMapIntensity: 0.2, transparent: true, depthWrite: true });
    kneeShader(sm, U, true); sm.depthFunc = T.LessEqualDepth; const skin = new T.Mesh(lg0, sm); skin.renderOrder = 3; skin.frustumCulled = false; R.add(skin);
    // височина на седалищната повърхност (за нивото на гръбначния мозък)
    let yb = 9;
    for (let i = 0; i < n; i++) { const x = P[3 * i], y = P[3 * i + 1], z = P[3 * i + 2]; if (Math.abs(x) < 0.2 && z > -0.16 && z < 0.14 && y < 0.15 && y < yb) yb = y; }
    // четириглав мускул: подмрежа на предната половина на бедрото, свита към оста (вретеновидно), с надлъжни влакна
    {
      const I = g.index.array, inR = i => { const x = P[3 * i], y = P[3 * i + 1], z = P[3 * i + 2]; return x < -0.035 && x > -0.24 && y > 0.0 && y < 0.225 && z > 0.1 && z < 0.37; };
      const map = new Int32Array(n).fill(-1), pos = [], idx = [];
      for (let f = 0; f < I.length; f += 3) { const a = I[f], b = I[f + 1], c = I[f + 2]; if (!(inR(a) && inR(b) && inR(c))) continue;
        [a, b, c].forEach(v => { if (map[v] < 0) { map[v] = pos.length / 3; const z = P[3 * v + 2], [cx, cy] = thA(z), s = 0.8 * Math.pow(Math.max(0.12, Math.sin(Math.PI * clamp((z - 0.1) / 0.27, 0, 1))), 0.45);
          pos.push(cx + (P[3 * v] - cx) * s, cy + 0.012 + (P[3 * v + 1] - cy) * s, z); } idx.push(map[v]); }); }
      if (idx.length) {
        const mg = new T.BufferGeometry(); mg.setAttribute("position", new T.Float32BufferAttribute(pos, 3)); mg.setIndex(idx); mg.computeVertexNormals();
        const mm = physMat(T, COL.quad, { roughness: 0.5, clearcoat: real ? 0.6 : 0, clearcoatRoughness: 0.25, emissive: lin(T, 0x8a1c12), emissiveIntensity: 0.0 }, real);
        mm.onBeforeCompile = sh => { sh.uniforms.uGl = ctx.muscU; sh.vertexShader = sh.vertexShader.replace("#include <common>", "#include <common>\nvarying vec3 vMP;").replace("#include <begin_vertex>", "#include <begin_vertex>\nvMP=position;");
          sh.fragmentShader = sh.fragmentShader.replace("#include <common>", "#include <common>\nvarying vec3 vMP;uniform float uGl;").replace("#include <color_fragment>", "#include <color_fragment>\n{float f=sin((vMP.x*0.8+vMP.y*1.1)*760.0+4.0*sin(vMP.z*48.0));diffuseColor.rgb*=0.8+0.14*f;diffuseColor.rgb+=vec3(0.32,0.06,0.03)*uGl;}"); };
        const me = new T.Mesh(mg, mm); me.renderOrder = 0; R.add(me);
      }
    }
    // гръбначен мозък по гърба (от задната повърхност на торса) и нерв: вретена в бедрото → бедрен нерв → лумбален сплит → корени L3–L4 → конус (≈L1)
    const back = y0 => { let zm = 9; for (let i = 0; i < n; i++) { const x = P[3 * i], y = P[3 * i + 1], z = P[3 * i + 2]; if (Math.abs(x) < 0.03 && Math.abs(y - y0) < 0.012 && z < zm && z > -0.2) zm = z; } return zm < 9 ? zm : -0.08; };
    const yCon = yb + 0.25, sp = [yCon, yCon + 0.08, yCon + 0.16, yCon + 0.26].map(y => V(0, y, back(y) + 0.05));
    const cordM = physMat(T, COL.cordB, { roughness: 0.5, emissive: lin(T, COL.cordB), emissiveIntensity: 0.15 }, real);
    { const cg = tube(T, sp, 0.0075, 60, 10), cn = sph(T, 0.0075, sp[0].x, sp[0].y, sp[0].z, 10), ce = sph(T, 0.0075, sp[3].x, sp[3].y, sp[3].z, 10); const cm = new T.Mesh(merge(T, [cg, cn, ce]), cordM); cm.renderOrder = 0; R.add(cm); }
    const zS = sp[0].z, [qx, qy] = thA(0.24);
    const nv = [V(qx + 0.01, qy + 0.035, 0.25), V(qx + 0.02, qy + 0.01, 0.16), V(-0.13, 0.03, 0.09), V(-0.1, 0.05, 0.03), V(-0.075, 0.1, zS + 0.09), V(-0.045, 0.16, zS + 0.035), V(-0.02, yCon - 0.04, zS + 0.005), V(-0.004, yCon, zS)];
    const nvA = nv.map(p => p.clone().add(V(0.006, -0.004, 0.003)));
    ctx.pIa = mkPath(T, nv, 90); ctx.pAl = mkPath(T, nvA.slice().reverse(), 90);
    R.add(new T.Mesh(tube(T, ctx.pIa.pts, 0.0026, 120, 6), pmat(T, COL.ia, { emissiveIntensity: 0.35 })));
    R.add(new T.Mesh(tube(T, ctx.pAl.pts, 0.0026, 120, 6), pmat(T, COL.al, { emissiveIntensity: 0.35 })));
    ctx.bA = { quad: V(qx, qy + 0.09, 0.22), leg: V(-0.25, -0.3, 0.37), cord: sp[2].clone(), lat: V(-0.2, 0.2, 0.4) };
    if (ctx.msg) { ctx.msg.remove(); ctx.msg = null; }
    ctx.bodyOK = true;
  }
  function updBody(ctx, S, dt, t) {
    const T = ctx.T, th = S.th * D2R;
    ctx.skinU.uTh.value = th;
    ctx.shank.quaternion.setFromAxisAngle(ctx.kA, -th); ctx.patP.quaternion.setFromAxisAngle(ctx.kA, -0.5 * th);
    // лигамент на капачката: между върха на капачката и грапавината на тибията; хлътва ∝ xs (×6 за видимост)
    const a = _v[2].copy(ctx.apexL).applyQuaternion(ctx.patP.quaternion).add(ctx.K), b = _v[3].copy(ctx.tubL).applyQuaternion(ctx.shank.quaternion).add(ctx.K);
    const td = ctx.tend, d = _v[4].subVectors(a, b), Lg = d.length(); td.position.addVectors(a, b).multiplyScalar(0.5); d.multiplyScalar(1 / Lg);
    const z = _v[5].copy(ctx.dT).addScaledVector(d, -ctx.dT.dot(d)).normalize(), x = _v[6].crossVectors(d, z); _m[3].makeBasis(x, d, z); td.quaternion.setFromRotationMatrix(_m[3]); td.scale.y = Lg;
    ctx.dentU.value = clamp(S.xs, 0, 3) * 0.006 / 0.0045;
    // чукче: в контакт при удара (ham = 1), после отскача; между ударите е вдигнато и леко се клати
    const up = S.tt > 3e4 ? 1 : sstep(0, 1, 1 - S.ham) * sstep(2, 160, S.tt);
    ctx.hammer.rotation.x = -(0.95 * clamp(up, 0, 1) + 0.025 * Math.sin(t * 1.7) * clamp(up, 0, 1));
    ctx.muscU.value = clamp(S.emg * 1.3, 0, 1) * 0.8 + 0.2 * clamp((S.Ia - 8) / 200, 0, 1);
    // залп по Ia (pIa) и по α (pA); разсейване ∝ dIa/dA при ниска проводимост
    if (!ctx.pIa) return; const v = _v[1], sI = clamp((S.dIa - 8.6) / 60, 0, 0.12), sA = clamp((S.dA - 10) / 60, 0, 0.12);
    if (S.pIa >= 0) for (let k = 0; k < 5; k++) { const o = (k - 2) * sI; put(ctx.bp.ia, pathAt(ctx.pIa, S.pIa + o, v), 0.008 * (1 - Math.abs(k - 2) * 0.22)); }
    if (S.pA >= 0) for (let k = 0; k < 5; k++) { const o = (k - 2) * sA; put(ctx.bp.al, pathAt(ctx.pAl, S.pA + o, v), 0.008 * (1 - Math.abs(k - 2) * 0.22)); }
    void T;
  }

  // =====================================================================================
  // НИВО 2: СНОПЧЕТА НА ЧЕТИРИГЛАВИЯ (1 ед. = 1 mm; влакната по x, сухожилието вляво)
  // =====================================================================================
  function buildMusc(ctx, T, G) {
    const g = new T.Group(); g.name = "lvMusc"; G.scene.add(g); ctx.LV.musc = { g, base: 0.36 }; const real = ctx.real, lo = ctx.low, V = (x, y, z) => new T.Vector3(x, y, z);
    const mg = new T.Group(); g.add(mg); ctx.mG = mg; const X0 = -5, X1 = 8, LEN = X1 - X0, RF = 1.0;
    const fm = physMat(T, COL.quad, { map: grainTex(T, 3, [5, 1], 120, 235), bumpMap: grainTex(T, 4, [5, 1], 90, 255), bumpScale: 0.02, roughness: 0.48, clearcoat: real ? 0.45 : 0, clearcoatRoughness: 0.3 }, real);
    const capTex = canvasTex(T, 256, 256, (c, w, h) => { c.fillStyle = "#5a1d16"; c.fillRect(0, 0, w, h); const R0 = RNG(5);
      for (let k = 0; k < 900; k++) { const a = R0() * 6.283, r = Math.sqrt(R0()) * 122, x = 128 + Math.cos(a) * r, y = 128 + Math.sin(a) * r, v = R0(); c.fillStyle = `rgb(${165 + v * 30 | 0},${70 + v * 18 | 0},${52 + v * 12 | 0})`; c.beginPath(); c.arc(x, y, 3.2 + R0() * 1.6, 0, 6.283); c.fill(); } });
    const cm = physMat(T, 0xffffff, { map: capTex, roughness: 0.6, clearcoat: real ? 0.4 : 0 }, real);
    const F = [[0, 0]]; for (let k = 0; k < 6; k++) { const a = k * Math.PI / 3; F.push([2.04 * Math.sin(a), 2.04 * Math.cos(a)]); }
    const R0 = RNG(21);
    F.forEach(([cy, cz], fi) => {
      const ph = R0() * 6, rad = a => RF * (1 + 0.05 * Math.cos(5 * a + ph) + 0.03 * Math.cos(3 * a + 2 * ph)), ge = new T.CylinderGeometry(1, 1, LEN, lo ? 36 : 56, 8, true), p = ge.attributes.position;
      for (let i = 0; i < p.count; i++) { const x = p.getX(i), z = p.getZ(i), y = p.getY(i), a = Math.atan2(z, x), tp = 1 - 0.32 * sstep(-LEN / 2 + 2.2, -LEN / 2, y), r = rad(a) * tp; p.setXYZ(i, Math.cos(a) * r, y, Math.sin(a) * r); }
      ge.computeVertexNormals(); ge.rotateZ(-Math.PI / 2); ge.translate(X0 + LEN / 2, cy, cz); mg.add(new T.Mesh(ge, fm));
      const sg = new T.CircleGeometry(1, lo ? 36 : 56), q = sg.attributes.position;
      for (let i = 1; i < q.count; i++) { const x = q.getX(i), y = q.getY(i), a = Math.atan2(y, x), r = rad(-a); q.setXY(i, Math.cos(a) * r, Math.sin(a) * r); }
      sg.rotateY(Math.PI / 2); sg.translate(X1, cy, cz); mg.add(new T.Mesh(sg, cm)); void fi;
    });
    // сухожилие: стеснява се наляво; снопчетата влизат в него
    { const pr = [[0.01, -14], [1.5, -13.6], [1.7, -11], [2.2, -8.5], [2.9, -6.2], [3.25, -4.6], [3.2, -4.1], [0.01, -4.0]].map(a => new T.Vector2(a[0], a[1]));
      const tg = new T.LatheGeometry(pr, lo ? 28 : 44); tg.rotateZ(-Math.PI / 2);
      tg.computeVertexNormals();
      const tm = physMat(T, 0x9a908a, { map: grainTex(T, 7, [1, 6], 120, 185), roughness: 0.45, clearcoat: real ? 0.35 : 0, side: T.DoubleSide }, real);
      const tn = new T.Mesh(tg, tm); mg.add(tn); }
    // вретена в браздите между снопчетата (успоредно), Ia от екватора, γ към полюсите; Голджи на прехода мускул–сухожилие (последователно)
    const spM = physMat(T, COL.spin, { roughness: 0.42, clearcoat: real ? 0.5 : 0, emissive: lin(T, COL.spin), emissiveIntensity: 0.08 }, real);
    const iaM = pmat(T, COL.ia, { emissiveIntensity: 0.3 }), ibM = pmat(T, COL.ib, { emissiveIntensity: 0.3 }), gM = pmat(T, COL.gam, { emissiveIntensity: 0.3 });
    ctx.mIaM = iaM; ctx.mIbM = ibM;
    const NX = V(0.6, 4.6, 2.2), NX2 = V(-4.5, 7.2, 2.6); ctx.mSp = []; const iaP = [], gP = [], spirG = [];
    [30, 90, -30].forEach((deg, k) => {
      const a = deg * D2R, rr = 2.32, cy = rr * Math.sin(a), cz = rr * Math.cos(a), xc = 1.2 + k * 0.6 - 0.6, hl = 3.4;
      const pr = []; for (let j = 0; j <= 24; j++) { const u = j / 24 * 2 - 1, r = 0.04 + 0.2 * Math.pow(1 - u * u, 1.2) + 0.05 * Math.exp(-u * u * 40); pr.push(new T.Vector2(Math.max(0.005, r), u * hl)); }
      const sg = new T.LatheGeometry(pr, 18); sg.rotateZ(-Math.PI / 2); sg.translate(xc, cy, cz); mg.add(new T.Mesh(sg, spM));
      // анулоспирала
      const hp = []; for (let j = 0; j <= 60; j++) { const u = j / 60, ang = u * Math.PI * 2 * 4; hp.push(V(xc - 0.35 + 0.7 * u, cy + 0.3 * Math.sin(ang), cz + 0.3 * Math.cos(ang))); }
      spirG.push(tube(T, hp, 0.035, 120, 5));
      const e0 = V(xc, cy + 0.3 * Math.sin(a), cz + 0.3 * Math.cos(a)), e1 = V(xc + 0.2, cy + 1.2 * Math.sin(a) + 0.6, cz + 1.0 * Math.cos(a));
      const pts = [e0, e1, V((xc + NX.x) / 2, (e1.y + NX.y) / 2 + 0.3, (e1.z + NX.z) / 2), NX, NX2]; iaP.push(mkPath(T, pts, 40));
      mg.add(new T.Mesh(tube(T, pts, 0.06, 60, 6), iaM));
      [-1, 1].forEach(sd => { const pp = V(xc + sd * 2.4, cy + 0.16 * Math.sin(a), cz + 0.16 * Math.cos(a)), m1 = V(xc + sd * 1.6, cy + 1.3 * Math.sin(a) + 0.5, cz + 1.2 * Math.cos(a) + 0.2);
        const gp = [NX2.clone().add(V(0.3, -0.25, 0.1)), NX.clone().add(V(0.15, -0.1, -0.15)), m1, pp]; gP.push(mkPath(T, gp, 30)); mg.add(new T.Mesh(tube(T, gp, 0.035, 40, 5), gM)); });
      ctx.mSp.push(V(xc, cy, cz));
    });
    mg.add(new T.Mesh(merge(T, spirG), iaM));
    // Голджи: капсула с колагенови снопчета и разклонени Ib окончания
    const GT = V(-4.9, 1.0, 1.75); ctx.mGT = GT;
    { const cg = lumpy(T, 1, GT.x, GT.y, GT.z, 5, 0.7, 0.16, 0.16, 0.06); mg.add(new T.Mesh(cg, physMat(T, COL.bone, { roughness: 0.3, transparent: true, opacity: 0.55, depthWrite: false, clearcoat: real ? 0.6 : 0 }, real)));
      const br = []; const Rb = RNG(8); for (let j = 0; j < 7; j++) { const x = GT.x - 0.5 + j * 0.16; br.push(tube(T, [V(GT.x, GT.y + 0.05, GT.z), V(x, GT.y + 0.08 * (Rb() - 0.5), GT.z + 0.1 * (Rb() - 0.5)), V(x - 0.1, GT.y + 0.1 * (Rb() - 0.5), GT.z + 0.1 * (Rb() - 0.5))], 0.022, 10, 4)); }
      mg.add(new T.Mesh(merge(T, br), ibM));
      const ip = [V(GT.x, GT.y + 0.1, GT.z), V(GT.x + 0.4, GT.y + 1.2, GT.z + 0.4), V(-1.5, 4.0, 2.4), NX2.clone().add(V(0.1, -0.12, 0.2))]; ctx.mIbP = mkPath(T, ip, 30); mg.add(new T.Mesh(tube(T, ip, 0.045, 40, 5), ibM)); }
    // ПД: Ia (нагоре към нерва), Ib, γ (към полюсите)
    const pg = new T.SphereGeometry(1, 8, 6);
    ctx.mp = { ia: pool(T, mg, pg, glowMat(T, COL.ia, 0.9), 60, 4), ib: pool(T, mg, pg, glowMat(T, COL.ib, 0.9), 20, 4), g: pool(T, mg, pg, glowMat(T, COL.gam, 0.9), 40, 4) };
    ctx.PL.musc = [ctx.mp.ia, ctx.mp.ib, ctx.mp.g];
    ctx.mS = { ia: stream(ctx.mp.ia, iaP, 60, { size: 0.11, seed: 3 }), ib: stream(ctx.mp.ib, [ctx.mIbP], 20, { size: 0.1, seed: 4 }), g: stream(ctx.mp.g, gP, 40, { size: 0.08, seed: 5 }) };
    const sc = scaleBar(T, 2, "2 mm", 0.5); if (sc) { sc.position.set(4.5, -3.6, 3.2); g.add(sc); }
    ctx.mA = { spin: ctx.mSp[0].clone().add(V(-1.5, 0.35, 0.3)), gto: GT.clone().add(V(0, 0.3, 0.2)), ia: V(-0.6, 4.6, 2.4), ten: V(-10, 1.6, 0.8) };
  }
  function updMusc(ctx, S, dt) {
    const st = clamp(S.xs, -1, 3), f = clamp(S.F / 370, 0, 1.6);
    ctx.mG.scale.set(1 + 0.03 * st - 0.025 * f, 1 + 0.05 * f, 1 + 0.05 * f);
    const ia = clamp(S.Ia / 210, 0, 1.4); ctx.mIaM.emissiveIntensity = 0.3 + 0.9 * ia; ctx.mIbM.emissiveIntensity = 0.3 + 0.9 * clamp(S.Ib / 74, 0, 1.4);
    runS(ctx.mS.ia, 3 + 50 * ia, 0.35 * clamp(S.vIa / 70, 0.1, 1.2), dt); runS(ctx.mS.ib, Math.min(20, 1 + 18 * clamp(S.Ib / 74, 0, 1)), 0.3, dt); runS(ctx.mS.g, 4 + 30 * clamp(S.gHz / 40, 0, 1), 0.3, dt);
  }

  // =====================================================================================
  // НИВО 3: ВРЕТЕНО (1 ед. = 10 µm; полюсите скъсени; предната част на капсулата е отворена)
  // =====================================================================================
  const FIB = [[1.25, -0.4, 1, 1.3], [-1.1, 0.5, 1, 1.25], [0.5, 2.1, 0, 0.6], [-0.5, -2.1, 0, 0.6], [2.55, 0.9, 0, 0.55], [-2.5, -0.9, 0, 0.55]];   // [y, z, торба?, r]
  function axShader(m, U, stri) {
    m.onBeforeCompile = s => {
      s.uniforms.uS = U.uS; s.uniforms.uP = U.uP; s.uniforms.uGl = U.uGl;
      s.vertexShader = s.vertexShader.replace("#include <common>", "#include <common>\nuniform float uS;uniform float uP;varying float vAx;\nfloat axM(float x){float a=abs(x);return a<6.0?x*(1.0+uS):sign(x)*(6.0*(1.0+uS)+(a-6.0)*(1.0-uP));}")
        .replace("#include <begin_vertex>", "#include <begin_vertex>\nvAx=position.x;transformed.x=axM(transformed.x);");
      s.fragmentShader = s.fragmentShader.replace("#include <common>", "#include <common>\nuniform float uGl;varying float vAx;")
        .replace("#include <color_fragment>", "#include <color_fragment>\n" + (stri ? "{float st=smoothstep(5.0,8.0,abs(vAx));float b=0.5+0.5*cos(vAx*12.566);diffuseColor.rgb*=1.0-st*0.3*b*b;}" : "{diffuseColor.rgb+=diffuseColor.rgb*uGl*(1.0-smoothstep(4.0,7.0,abs(vAx)));}"));
    };
  }
  function buildSpin(ctx, T, G) {
    const g = new T.Group(); g.name = "lvSpin"; G.scene.add(g); ctx.LV.spin = { g, base: 0.11 }; const real = ctx.real, lo = ctx.low, V = (x, y, z) => new T.Vector3(x, y, z);
    const U = ctx.spU = { uS: { value: 0 }, uP: { value: 0 }, uGl: { value: 0 } };
    const HL = 32, fibs = [], nucs = [], spirs = [], R0 = RNG(31);
    FIB.forEach(([y, z, bag, r], fi) => {
      const ge = new T.CylinderGeometry(1, 1, 2 * HL, lo ? 18 : 26, 96, true), p = ge.attributes.position;
      for (let i = 0; i < p.count; i++) { const X = p.getX(i), Y = p.getY(i), Z = p.getZ(i), a = Math.atan2(Z, X), u = Y / HL, rad = r * (1 + (bag ? 0.42 : 0.08) * Math.exp(-Math.pow(Y / (bag ? 3.6 : 5), 2))) * (1 - 0.45 * u * u) * (1 + 0.03 * Math.sin(3 * a + fi));
        p.setXYZ(i, Math.cos(a) * rad, Y, Math.sin(a) * rad); }
      ge.rotateZ(-Math.PI / 2); ge.translate(0, y, z); ge.computeVertexNormals(); fibs.push(ge);
      const rr = x => r * (1 + (bag ? 0.42 : 0.08) * Math.exp(-Math.pow(x / (bag ? 3.6 : 5), 2)));
      if (bag) for (let k = 0; k < 26; k++) { const x = (R0() - 0.5) * 6.4, a = R0() * 6.283, rq = rr(x) * 0.86; nucs.push(lumpy(T, 1, x, y + Math.sin(a) * rq, z + Math.cos(a) * rq, k, 0.62, 0.42, 0.42, 0.06, 10)); }
      else for (let k = 0; k < 9; k++) { const x = -4 + k; nucs.push(lumpy(T, 1, x, y + 0.2, z + 0.42 * (z > 0 ? 1 : -1), k, 0.48, 0.3, 0.3, 0.05, 10)); }
      // анулоспирала около екватора
      const hp = [], ph = fi * 1.3, turns = bag ? 4.5 : 3.5; for (let j = 0; j <= 90; j++) { const u = j / 90, x = -4.6 + 9.2 * u, ang = ph + u * Math.PI * 2 * turns, rq = rr(x) + 0.16; hp.push(V(x, y + Math.sin(ang) * rq, z + Math.cos(ang) * rq)); }
      spirs.push(tube(T, hp, bag ? 0.2 : 0.16, 180, 6));
    });
    const fM = physMat(T, COL.spin, { roughness: 0.45, clearcoat: real ? 0.5 : 0, emissive: lin(T, COL.spin), emissiveIntensity: 0.05 }, real); axShader(fM, U, true);
    g.add(new T.Mesh(merge(T, fibs), fM));
    const nM = physMat(T, 0x7f3b33, { roughness: 0.4, clearcoat: real ? 0.5 : 0 }, real); axShader(nM, U, false); g.add(new T.Mesh(merge(T, nucs), nM));
    const sM = pmat(T, COL.ia, { roughness: 0.35, emissiveIntensity: 0.3 }); axShader(sM, U, false); g.add(new T.Mesh(merge(T, spirs), sM)); ctx.spM = sM;
    // Ia аксон: от екватора нагоре (дебел, миелинизиран извън капсулата)
    const IA0 = V(0.6, 5.2, 0.8), IA1 = V(-2, 9.5, 1.2), IA2 = V(-9, 17, -1);
    const iaB = [], br = [];
    FIB.forEach(([y, z, bag, r]) => { const e = V(0.2, y + r * 1.25 * Math.sign(y + 0.01) * 0.4 + 0.6, z + 0.3); br.push(tube(T, [e, V(0.4, (e.y + IA0.y) / 2 + 0.5, (e.z + IA0.z) / 2), IA0], 0.13, 16, 6)); void bag; });
    iaB.push(tube(T, [IA0, IA1, IA2], 0.45, 30, 10)); g.add(new T.Mesh(merge(T, br.concat(iaB)), sM));
    ctx.sIaP = mkPath(T, [V(0, 1.2, 0.8), IA0, IA1, IA2], 40);
    // γ: аксони към плочки на полюсите (торби — плочки, вериги — „следи“)
    const gM = pmat(T, COL.gam, { roughness: 0.4, emissiveIntensity: 0.3 }); axShader(gM, U, false); ctx.gM = gM;
    const G0 = V(4, 12, -3), gt = [], gPaths = [], plates = [];
    FIB.forEach(([y, z, bag, r], fi) => { if (fi > 3) return; [-1, 1].forEach(sd => { const px = sd * (bag ? 19 : 15), rq = r * (1 - 0.45 * Math.pow(px / HL, 2)) + 0.08, top = V(px, y + rq, z);
      const pts = [G0.clone().add(V(sd * 1.5, 0, 0)), V(px * 0.6, 8.5, z - 1.5), V(px, y + rq + 2, z + 0.2), top]; gt.push(tube(T, pts, 0.16, 30, 5)); gPaths.push(mkPath(T, pts, 30));
      const pl = lumpy(T, 1, px, y + rq - 0.05, z, fi * 2 + sd, bag ? 1.3 : 0.9, 0.18, bag ? 0.7 : 0.45, 0.12, 12); plates.push(pl); }); });
    gt.push(tube(T, [G0.clone().add(V(-1.5, 0, 0)), G0, G0.clone().add(V(4, 6, -1))], 0.24, 12, 6));
    g.add(new T.Mesh(merge(T, gt), gM)); const pM = pmat(T, COL.gam, { roughness: 0.35, emissiveIntensity: 0.4 }); axShader(pM, U, false); g.add(new T.Mesh(merge(T, plates), pM)); ctx.gpM = pM;
    // капсула: вретеновидна, отворена към камерата
    { const pr = []; for (let j = 0; j <= 40; j++) { const u = j / 40 * 2 - 1, r = 0.55 + 5.4 * Math.pow(1 - u * u, 1.1); pr.push(new T.Vector2(r, u * 36)); }
      const cg = new T.LatheGeometry(pr, lo ? 36 : 56, 0.36 * Math.PI, 1.28 * Math.PI); cg.rotateZ(-Math.PI / 2);
      const cm = physMat(T, COL.caps, { roughness: 0.35, transparent: true, opacity: 0.13, depthWrite: false, side: T.DoubleSide, clearcoat: real ? 0.7 : 0 }, real); axShader(cm, U, false);
      const c = new T.Mesh(cg, cm); c.renderOrder = 5; g.add(c); }
    // Na⁺ навлиза в спиралите ∝ Ia; ПД по Ia ∝ Ia; ПД по γ ∝ gHz
    const ig = new T.SphereGeometry(1, 10, 8);
    ctx.sp = { na: pool(T, g, ig, physMat(T, COL.na, { roughness: 0.35, emissive: lin(T, COL.na), emissiveIntensity: 0.35 }, real), lo ? 50 : 90, 3),
      ap: pool(T, g, ig, glowMat(T, COL.ia, 0.9), 40, 6), gp: pool(T, g, ig, glowMat(T, COL.gam, 0.9), 40, 6) };
    ctx.PL.spin = [ctx.sp.na, ctx.sp.ap, ctx.sp.gp];
    ctx.sS = { ap: stream(ctx.sp.ap, [ctx.sIaP], 40, { size: 0.55, seed: 9 }), gp: stream(ctx.sp.gp, gPaths, 40, { size: 0.32, seed: 10 }) };
    const NN = ctx.sp.na.max, nd = ctx.naD = new Float32Array(NN * 5), Rn = RNG(17);
    for (let k = 0; k < NN; k++) { const f = FIB[k % FIB.length]; nd[5 * k] = (Rn() - 0.5) * 8.6; nd[5 * k + 1] = Rn() * 6.283; nd[5 * k + 2] = Rn(); nd[5 * k + 3] = f[0]; nd[5 * k + 4] = f[1]; }
    ctx.naR = FIB.map(f => f[3]);
    const sc = scaleBar(T, 5, "50 µm", 0.9); if (sc) { sc.position.set(14, -7.5, 4); g.add(sc); }
    ctx.sA = { bag: V(-8, FIB[0][0] + 1.6, FIB[0][1]), chain: V(10, FIB[4][0] + 0.7, FIB[4][1]), spir: V(2.5, FIB[2][0] + 1.3, FIB[2][1] + 0.3), gam: V(12, 7.5, -1.5), na: V(-3, -3.2, 2.6) };
  }
  function updSpin(ctx, S, dt, t) {
    const U = ctx.spU, ia = clamp((S.Ia - 8) / 200, 0, 1.4), gz = clamp(S.gHz / 40, 0, 1.2);
    U.uS.value = 0.03 * clamp(S.xs, -1, 3) + 0.05 * gz; U.uP.value = 0.07 * gz; U.uGl.value = 0.15 + 0.9 * ia;
    ctx.spM.emissiveIntensity = 0.3 + 1.1 * ia; ctx.gpM.emissiveIntensity = 0.3 + 1.0 * gz * (0.75 + 0.25 * Math.sin(t * 9));
    runS(ctx.sS.ap, 2 + 34 * clamp(S.Ia / 210, 0, 1), 0.45 * clamp(S.vIa / 70, 0.1, 1.2), dt); runS(ctx.sS.gp, 4 + 30 * gz, 0.35, dt);
    // Na⁺: от извънклетъчното пространство радиално към спиралата
    const n = Math.round(ctx.sp.na.max * clamp(0.08 + 0.92 * ia, 0, 1)), nd = ctx.naD, v = _v[1], ax = 1 + U.uS.value;
    for (let k = 0; k < n; k++) { const x = nd[5 * k], a = nd[5 * k + 1], ph = (nd[5 * k + 2] + t * 0.55) % 1, fi = k % FIB.length, r = ctx.naR[fi] * 1.35 + 0.2 + 2.2 * (1 - ph);
      v.set(x * ax, nd[5 * k + 3] + Math.sin(a) * r, nd[5 * k + 4] + Math.cos(a) * r); put(ctx.sp.na, v, 0.24 * Math.min(1, ph * 5) * Math.min(1, (1 - ph) * 8)); }
  }

  // =====================================================================================
  // НИВО 4: ЗАДЕН КОРЕН, ГАНГЛИЙ, ГРЪБНАЧЕН МОЗЪК L3–L4 (1 ед. = 1 mm; оста на мозъка е y, отпред +z, срезът е горе)
  // =====================================================================================
  const CY = 3;   // равнина на среза
  function butterfly() {   // дясната половина на сивото вещество (x < 0), [x, z], от задната комисура към предната
    return [[0, -0.55], [-0.45, -0.75], [-0.85, -1.5], [-1.25, -2.4], [-1.55, -3.05], [-1.9, -3.2], [-2.1, -2.9], [-1.75, -2.1], [-1.55, -1.25], [-1.85, -0.55], [-2.6, 0.15],
      [-3.05, 0.85], [-3.15, 1.65], [-2.75, 2.3], [-2.05, 2.45], [-1.35, 2.05], [-0.8, 1.35], [-0.35, 0.95], [0, 0.9]];
  }
  function buildCord(ctx, T, G) {
    const g = new T.Group(); g.name = "lvCord"; G.scene.add(g); ctx.LV.cord = { g, base: 0.45 }; const real = ctx.real, lo = ctx.low, V = (x, y, z) => new T.Vector3(x, y, z);
    const H = 8;
    // бяло вещество: елипса с предна фисура и отвор „пеперуда“; сиво вещество: „пеперуда“ (екструдирани по y)
    const B = butterfly(), BF = B.concat(B.slice(0, -1).reverse().map(([x, z]) => [-x, z]).slice(0, -1));
    const ell = new T.Shape(); { const N = 72; for (let k = 0; k <= N; k++) { const a = k / N * Math.PI * 2, x = 4.6 * Math.sin(a), z0 = 3.55 * Math.cos(a), fis = Math.exp(-Math.pow(x / 0.28, 2)) * (z0 > 0 ? 1.25 : 0.35), z = z0 - Math.sign(z0) * fis; if (k) ell.lineTo(x, -z); else ell.moveTo(x, -z); } }
    const hole = new T.Path(); BF.forEach(([x, z], k) => { if (k) hole.lineTo(x, -z); else hole.moveTo(x, -z); }); ell.holes.push(hole);
    const gs = new T.Shape(); BF.forEach(([x, z], k) => { if (k) gs.lineTo(x, -z); else gs.moveTo(x, -z); }); const cc = new T.Path(); cc.absarc(0, -0.15, 0.13, 0, Math.PI * 2, true); gs.holes.push(cc);
    const ex = { depth: H, bevelEnabled: false, curveSegments: 12 }, toY = ge => { ge.rotateX(-Math.PI / 2); ge.translate(0, CY - H, 0); return ge; };
    const dots = (bg, fg, n, r0, r1, seed) => canvasTex(T, 256, 256, (c, w, h) => { c.fillStyle = bg; c.fillRect(0, 0, w, h); const R = RNG(seed); for (let k = 0; k < n; k++) { c.fillStyle = fg[k % fg.length]; c.beginPath(); c.arc(R() * w, R() * h, r0 + R() * (r1 - r0), 0, 6.283); c.fill(); } }, [0.35, 0.35]);
    const wmCap = physMat(T, 0x8f98a3, { map: dots("#7d8ea3", ["#94a4b8", "#6f8096", "#a1b0c2"], 2600, 0.8, 1.9, 4), roughness: 0.55, clearcoat: real ? 0.45 : 0 }, real);
    const wmSide = physMat(T, COL.wm, { map: grainTex(T, 11, [8, 1], 120, 185), roughness: 0.5, clearcoat: real ? 0.4 : 0 }, real);
    const gmCap = physMat(T, 0xc4b3b8, { map: dots("#a57f8a", ["#8c6672", "#b893a0", "#7a5562"], 900, 0.8, 2.4, 6), roughness: 0.6, clearcoat: real ? 0.35 : 0 }, real);
    g.add(new T.Mesh(toY(new T.ExtrudeGeometry(ell, ex)), [wmCap, wmSide])); g.add(new T.Mesh(toY(new T.ExtrudeGeometry(gs, ex)), [gmCap, physMat(T, COL.cordB, { roughness: 0.6 }, real)]));
    // низходящ (латерален кортикоспинален) път: петно в страничното въже + влакно към предния рог, свети ∝ sup
    const dTex = canvasTex(T, 128, 128, (c, w, h) => { const gr = c.createRadialGradient(64, 64, 8, 64, 64, 62); gr.addColorStop(0, "rgba(255,255,255,0.75)"); gr.addColorStop(0.7, "rgba(255,255,255,0.45)"); gr.addColorStop(1, "rgba(255,255,255,0)"); c.fillStyle = gr; c.fillRect(0, 0, w, h);
      const R = RNG(3); c.globalCompositeOperation = "destination-out"; for (let k = 0; k < 160; k++) { c.fillStyle = "rgba(0,0,0,0.55)"; c.beginPath(); c.arc(R() * w, R() * h, 1.5 + R() * 2, 0, 6.283); c.fill(); } });
    const dM = ctx.dM = new T.MeshBasicMaterial({ color: lin(T, COL.desc), map: dTex, transparent: true, opacity: 0.45, depthWrite: false, toneMapped: false });
    { const dg = new T.CircleGeometry(0.85, 28); dg.scale(1, 0.75, 1); dg.rotateX(-Math.PI / 2); dg.translate(-3.25, CY + 0.012, -0.9); const dm = new T.Mesh(dg, dM); dm.renderOrder = 4; g.add(dm); }
    // корени: дясно — заден корен с ганглий, преден корен (червен), спинален нерв; ляво — само корени
    const rootM = physMat(T, COL.wm, { roughness: 0.4, transparent: true, opacity: 0.32, depthWrite: false, clearcoat: real ? 0.6 : 0 }, real), vrM = physMat(T, COL.al, { roughness: 0.4, transparent: true, opacity: 0.5, depthWrite: false, emissive: lin(T, 0x5a0f12), emissiveIntensity: 0.3 }, real);
    const DRG = V(-11, -2.2, -1.9), DJ = V(-7.2, -1.4, -2.8), VJ = V(-7.4, -2.6, 2.0), SN = V(-14.8, -3.2, 0.2), SN2 = V(-21, -4.2, 2.2);
    const rl = [], vl = [], RR = RNG(41);
    for (let s = -1; s <= 1; s += 2) for (let k = 0; k < 4; k++) { const y = -4.5 + k * 1.9, px = s * 2.25, pz = -2.95;
      rl.push(tube(T, [V(px, y, pz), V(px * 1.4 + s * 0.6 * RR(), y - 0.4, pz - 0.15), s < 0 ? DJ : V(-DJ.x, DJ.y, DJ.z)], 0.2, 16, 6));
      vl.push(tube(T, [V(s * 2.75, y + 0.4, 2.65), V(s * 3.8, y - 0.2, 2.9), s < 0 ? VJ : V(-VJ.x, VJ.y, VJ.z)], 0.17, 16, 6)); }
    rl.push(tube(T, [DJ, V(-9, -1.8, -2.5), DRG], 0.55, 20, 10), tube(T, [V(DJ.x * -1, DJ.y, DJ.z), V(9, -1.8, -2.5), V(11, -2.2, -1.9), V(15, -3.2, 0.2), V(20, -4.2, 2.2)], 0.55, 30, 10));
    rl.push(tube(T, [DRG, V(-13.2, -2.8, -0.6), SN, SN2], 0.85, 30, 12));
    g.add(new T.Mesh(merge(T, rl), rootM)); vl.push(tube(T, [VJ, V(-11, -3.2, 1.6), SN.clone().add(V(0, 0.1, 0.5))], 0.45, 20, 8), tube(T, [V(-VJ.x, VJ.y, VJ.z), V(11, -3.2, 1.6), V(15, -3.1, 0.7)], 0.45, 20, 8));
    g.add(new T.Mesh(merge(T, vl), vrM));
    // ганглий: полупрозрачна обвивка + тела на псевдоуниполярни неврони
    { const gm = physMat(T, COL.cordB, { roughness: 0.5, transparent: true, opacity: 0.55, depthWrite: false, clearcoat: real ? 0.4 : 0 }, real);
      const dg = lumpy(T, 1, DRG.x, DRG.y, DRG.z, 4, 2.3, 1.35, 1.35, 0.05); const dm = new T.Mesh(dg, gm); dm.renderOrder = 3; g.add(dm);
      const so = [], Rs = RNG(5); for (let k = 0; k < 46; k++) { const a = Rs() * 6.283, b = Rs() * 2 - 1, r = 0.85 * Math.sqrt(Rs()); so.push(lumpy(T, 0.15 + 0.08 * Rs(), DRG.x + (Rs() - 0.5) * 3.4, DRG.y + r * Math.sin(a) * Math.sqrt(1 - b * b), DRG.z + r * Math.cos(a), k, 1, 0.9, 1, 0.08, 10)); }
      g.add(new T.Mesh(merge(T, so), physMat(T, 0x7a5560, { roughness: 0.65, clearcoat: 0 }, real))); }
    // Ia влакно: от нерва през ганглия (Т-разклонение към тялото), заден корен, в задния рог → преден рог (по среза)
    const iaM = ctx.cIaM = pmat(T, COL.ia, { emissiveIntensity: 0.3 }); const Y1 = CY + 0.08;
    const AMN = ctx.AMN = V(-2.65, Y1, 1.3), INT = V(-1.1, Y1, 0.7), FMN = V(-1.5, Y1, 1.95);
    const ext = [SN2.clone().add(V(0, 0.2, 0)), SN.clone().add(V(0, 0.25, -0.15)), V(-13.2, -2.6, -0.7), DRG.clone().add(V(-0.6, 0.3, 0)), DRG.clone().add(V(1.3, 0.4, -0.2)), V(-9, -1.55, -2.5), DJ.clone().add(V(0.1, 0.1, 0)), V(-2.9, 0.6, -3.0), V(-2.05, 2.5, -2.85), V(-1.85, Y1, -2.6)];
    const inn = [V(-1.85, Y1, -2.6), V(-1.45, Y1, -1.6), V(-1.35, Y1, -0.4), V(-1.85, Y1, 0.5), V(-2.3, Y1, 0.95), AMN.clone().add(V(0.25, 0, -0.3))];
    const pE = ctx.cExt = mkPath(T, ext, 160), pI = ctx.cInn = mkPath(T, inn, 60);
    g.add(new T.Mesh(tube(T, pE.pts, 0.07, 240, 6), iaM)); g.add(new T.Mesh(tube(T, pI.pts, 0.06, 80, 6), iaM));
    const so = DRG.clone().add(V(0.2, 1.0, 0.3)); g.add(new T.Mesh(merge(T, [lumpy(T, 0.3, so.x, so.y, so.z, 2, 1, 0.9, 1, 0.06, 14), cyl(T, so, DRG.clone().add(V(0.25, 0.35, -0.1)), 0.08, 0.07, 6)]), iaM));
    // колатерал към Ia интерневрона; бутони върху α-МН
    const col = [V(-1.35, Y1, -0.4), V(-1.05, Y1, 0.15), INT.clone().add(V(0.05, 0, -0.2))]; g.add(new T.Mesh(tube(T, col, 0.04, 20, 5), iaM));
    const bt = []; [[0.1, -0.25], [0.32, -0.05], [-0.15, -0.3]].forEach(([dx, dz]) => bt.push(sph(T, 0.075, AMN.x + dx, Y1 + 0.02, AMN.z + dz, 10))); g.add(new T.Mesh(merge(T, bt), iaM));
    // миелин с възли на Ранвие по извънмозъчната част (≈1,5 mm; влакното е уголемено по дебелина)
    { const my = [], NODE = ctx.nodes = [], Lg = pE.L, v0 = new T.Vector3(), v1 = new T.Vector3(); let s = 0.6;
      while (s + 1.4 < Lg - 2.2) { const u0 = s / Lg, u1 = (s + 1.38) / Lg; const pts = []; for (let k = 0; k <= 8; k++) pts.push(pathAt(pE, u0 + (u1 - u0) * k / 8, new T.Vector3()));
        const tg = new T.TubeGeometry(new T.CatmullRomCurve3(pts), 12, 0.15, lo ? 8 : 12, false), p = tg.attributes.position;
        const ce = new T.Vector3(); for (let i = 0; i < p.count; i++) { const k = Math.floor(i / (lo ? 9 : 13)), fr = k / 12, tp = Math.min(1, Math.sin(Math.PI * fr) * 4); pathAt(pE, u0 + (u1 - u0) * fr, ce); v0.fromBufferAttribute(p, i).sub(ce).multiplyScalar(0.45 + 0.55 * tp); p.setXYZ(i, ce.x + v0.x, ce.y + v0.y, ce.z + v0.z); }
        tg.computeVertexNormals(); my.push(tg); NODE.push((s + 1.44) / Lg); s += 1.5; }
      void v1; g.add(new T.Mesh(merge(T, my), physMat(T, COL.myel, { roughness: 0.32, clearcoat: real ? 0.7 : 0, transparent: true, opacity: 0.8 }, real))); }
    // α-мотоневрон (модел на неврон; докато се зарежда — процедурен), интерневрон, МН на сгъвачите, α-аксон към предния корен
    const neur = (R, sz, seed, nd) => { const Rn = RNG(seed), L0 = [lumpy(T, sz, 0, 0, 0, seed, 1, 0.55, 1, 0.12, 14)];
      for (let k = 0; k < nd; k++) { const a = k / nd * 6.283 + Rn() * 0.6; let p = new T.Vector3(Math.cos(a) * sz * 0.8, 0, Math.sin(a) * sz * 0.8), r = sz * 0.32;
        for (let j = 0; j < 3; j++) { const q = p.clone().add(new T.Vector3(Math.cos(a + (Rn() - 0.5) * 0.9) * sz * 1.1, (Rn() - 0.5) * 0.05, Math.sin(a + (Rn() - 0.5) * 0.9) * sz * 1.1)); L0.push(cyl(T, p, q, r, r * 0.6, 6)); if (j === 1) { const b = q.clone().add(new T.Vector3(Math.cos(a + 1) * sz * 0.8, 0, Math.sin(a + 1) * sz * 0.8)); L0.push(cyl(T, q, b, r * 0.55, r * 0.2, 5)); } p = q; r *= 0.6; } }
      return merge(T, L0); };
    const aM = ctx.aMNm = physMat(T, COL.al, { roughness: 0.45, emissive: lin(T, COL.al), emissiveIntensity: 0.15, clearcoat: real ? 0.4 : 0 }, real);
    const aP = new T.Mesh(neur(0, 0.34, 3, 6), aM); aP.position.copy(AMN); g.add(aP); ctx.aProc = aP;
    const iM = ctx.intM = physMat(T, COL.inter, { roughness: 0.45, emissive: lin(T, COL.inter), emissiveIntensity: 0.1 }, real), iN = new T.Mesh(neur(0, 0.17, 7, 4), iM); iN.position.copy(INT); g.add(iN);
    const fM = ctx.flxM = physMat(T, 0xa8323a, { roughness: 0.5, emissive: lin(T, COL.al), emissiveIntensity: 0.1 }, real), fN = new T.Mesh(neur(0, 0.24, 11, 5), fM); fN.position.copy(FMN); g.add(fN);
    const inP = [INT.clone().add(V(-0.05, 0, 0.15)), V(-1.2, Y1, 1.35), FMN.clone().add(V(0.1, 0, -0.18))]; ctx.cGly = mkPath(T, inP, 20); g.add(new T.Mesh(tube(T, inP, 0.035, 20, 5), iM));
    const axP = [AMN.clone().add(V(-0.1, 0, 0.3)), V(-3.0, Y1, 2.3), V(-3.6, Y1 - 0.3, 2.95), V(-3.9, 1.5, 3.0), V(-4.4, -0.8, 2.9), VJ, V(-11, -3.15, 1.6), SN.clone().add(V(0, 0.15, 0.55)), SN2.clone().add(V(0, -0.1, 0.4))];
    ctx.cAx = mkPath(T, axP, 120); g.add(new T.Mesh(tube(T, ctx.cAx.pts, 0.07, 160, 6), physMat(T, COL.al, { roughness: 0.45, emissive: lin(T, COL.al), emissiveIntensity: 0.25 }, real)));
    const dP = [V(-3.25, Y1, -0.9), V(-3.05, Y1, 0.2), V(-2.85, Y1, 1.0), AMN.clone().add(V(-0.3, 0, -0.1))]; ctx.cDsc = mkPath(T, dP, 20); g.add(new T.Mesh(tube(T, dP, 0.03, 20, 5), dM));
    if (window.ORG && ORG.load) ORG.load("neuron").then(o => { if (ctx.dead) { if (o.userData.dispose) o.userData.dispose(); return; }
      o.updateMatrixWorld(true); const bb = new T.Box3().setFromObject(o), s = bb.getSize(new T.Vector3()); if (s.x <= s.y && s.x <= s.z) o.rotation.z = Math.PI / 2; else if (s.z <= s.x && s.z <= s.y) o.rotation.x = Math.PI / 2;
      ORG.fit(o, 2.3); o.updateMatrixWorld(true); const cen = new T.Vector3(), tv = new T.Vector3(); let nc = 0;   // тялото на неврона ≈ центроид на върховете (там са най-гъсти)
      o.traverse(m => { if (!m.isMesh) return; const pa = m.geometry.attributes.position; for (let i = 0; i < pa.count; i += 7) { cen.add(tv.fromBufferAttribute(pa, i).applyMatrix4(m.matrixWorld)); nc++; } }); if (nc) cen.multiplyScalar(1 / nc);
      const w = new T.Group(); w.add(o); w.position.copy(AMN).sub(cen).add(V(0, 0.08, 0)); g.add(w); ctx.aProc.visible = false;
      o.traverse(m => { if (m.isMesh) { m.material.color = lin(T, 0xd06a6a); m.material.emissive = lin(T, COL.al); m.material.emissiveIntensity = 0.15; ctx.aMNs = (ctx.aMNs || []).concat([m.material]); } });
      ctx.neuroOK = true; try { ORG.credit(ctx.G.cv.parentElement, ["neuron"]); } catch (e) { /* без кредит */ } }).catch(e => warn(ctx, "neuron", e));
    // частици: ПД (Ia, α, низходящ), Na⁺ във възлите, глутамат, глицин
    const pg = new T.SphereGeometry(1, 10, 8);
    ctx.cp = { ia: pool(T, g, pg, glowMat(T, COL.ia, 0.95), 40, 6), al: pool(T, g, pg, glowMat(T, COL.al, 0.95), 30, 6), ds: pool(T, g, pg, glowMat(T, COL.desc, 0.9), 12, 6),
      na: pool(T, g, pg, physMat(T, COL.na, { roughness: 0.35, emissive: lin(T, COL.na), emissiveIntensity: 0.4 }, real), 120, 3),
      glu: pool(T, g, pg, physMat(T, COL.glu, { roughness: 0.4, emissive: lin(T, COL.glu), emissiveIntensity: 0.3 }, real), 40, 3),
      gly: pool(T, g, pg, physMat(T, COL.inter, { roughness: 0.4, emissive: lin(T, COL.inter), emissiveIntensity: 0.3 }, real), 24, 3) };
    ctx.PL.cord = Object.keys(ctx.cp).map(k => ctx.cp[k]);
    ctx.cS = { al: stream(ctx.cp.al, [ctx.cAx], 30, { size: 0.12, seed: 21 }), ds: stream(ctx.cp.ds, [ctx.cDsc], 12, { size: 0.08, seed: 22 }), gly: stream(ctx.cp.gly, [ctx.cGly], 24, { size: 0.05, seed: 23, jit: 0.05 }) };
    ctx.iaAcc = 0; ctx.nFl = new Float32Array(ctx.nodes.length); ctx.cAcc = 0;
    const sc = scaleBar(T, 2, "2 mm", 0.55); if (sc) { sc.position.set(2.5, CY + 0.2, 4.5); g.add(sc); }
    const nk = ctx.nodes.reduce((b, u, k) => (Math.abs(u - 0.3) < Math.abs(ctx.nodes[b] - 0.3) ? k : b), 0);
    ctx.cA = { ia: pathAt(pE, 0.52, new T.Vector3()).add(V(0, 0.5, 0)), node: pathAt(pE, ctx.nodes[nk] || 0.2, new T.Vector3()).add(V(0, -0.4, 0.2)), myel: pathAt(pE, 0.24, new T.Vector3()).add(V(0, 0.45, 0)),
      gang: DRG.clone().add(V(0, -1.4, 0.4)), droot: V(-5.2, -0.4, -3.0), iat: V(-1.4, Y1 + 0.05, -1.6), amn: AMN.clone().add(V(-0.7, 0.1, 0.25)), inter: INT.clone().add(V(0.25, 0.1, 0)), flex: FMN.clone().add(V(0.4, 0.1, 0.3)), desc: V(-3.6, Y1, -1.4) };
  }
  function updCord(ctx, S, dt, t) {
    const v = _v[1], cv = clamp(S.vIa / 70, 0.1, 1.3), pE = ctx.cExt, NN = ctx.nodes.length;
    // ПД по Ia: брой ∝ IaC, скорост ∝ vIa; скачат от възел на възел (при демиелинизация — по-плавно, по-бавно и по-разсеяно)
    ctx.iaAcc += dt * 0.16 * cv; const nI = Math.min(ctx.cp.ia.max - 6, Math.round(1 + 22 * clamp(S.IaC / 210, 0, 1))), sal = clamp((cv - 0.25) / 0.6, 0, 1), jit = clamp((S.dIa - 8.6) / 40, 0, 1);
    for (let k = 0; k < ctx.nFl.length; k++) ctx.nFl[k] *= Math.exp(-dt * 6);
    for (let k = 0; k < nI; k++) { const u = (k / Math.max(1, nI) + ctx.iaAcc + 0.03 * jit * Math.sin(k * 7.3)) % 1, f = u * NN, i = Math.floor(f), w = f - i, uq = (i + sstep(0.7, 1, w)) / NN, uu = uq * sal + u * (1 - sal);
      if (uu < 0.97) { put(ctx.cp.ia, pathAt(pE, uu, v), 0.16 * (1 + 0.6 * jit)); const ni = Math.min(NN - 1, Math.round(uu * NN)); if (Math.abs(uu - ctx.nodes[ni]) < 0.01) ctx.nFl[ni] = 1; } }
    if (S.pIa >= 0) { const uu = clamp((S.pIa - 0.94) / 0.06, 0, 1); put(ctx.cp.ia, pathAt(pE, uu, v), 0.24); }
    // Na⁺ във възлите
    for (let k = 0; k < NN; k++) { const f = ctx.nFl[k]; if (f < 0.05) continue; pathAt(pE, ctx.nodes[k], _v[2]); for (let j = 0; j < 4; j++) { const a = j * 1.57 + t * 2; v.set(_v[2].x + Math.cos(a) * 0.24, _v[2].y + Math.sin(a) * 0.24, _v[2].z + Math.sin(a + 1) * 0.12); put(ctx.cp.na, v, 0.06 * f); } }
    // в мозъка: ПД по вътрешната част, глутамат ∝ IaC·w, α-МН ∝ V/fa, интерневрон ∝ In, глицин ∝ ipsp, сгъвачи ∝ Vh, низходящ път ∝ sup
    ctx.cAcc += dt * 0.5 * cv; const nIn = Math.round(nI * 0.4); for (let k = 0; k < nIn; k++) put(ctx.cp.ia, pathAt(ctx.cInn, (k / Math.max(1, nIn) + ctx.cAcc) % 1, v), 0.1);
    const ng = Math.round(ctx.cp.glu.max * clamp(S.IaC * S.w / 150, 0.05, 1)), A = ctx.AMN;
    for (let k = 0; k < ng; k++) { const ph = (k * 0.618 + t * 0.9) % 1, a = k * 2.4; v.set(A.x + 0.12 + Math.cos(a) * 0.25 * (0.4 + ph), A.y + 0.05 + 0.08 * Math.sin(k), A.z - 0.22 + Math.sin(a) * 0.18 * (0.4 + ph)); put(ctx.cp.glu, v, 0.035 * Math.min(1, (1 - ph) * 3)); }
    const ve = clamp((S.V + 66) / 26, 0, 1), fa = clamp(S.fa / 100, 0, 1), fl = fa * (0.6 + 0.4 * Math.sin(t * 22));
    ctx.aMNm.emissiveIntensity = 0.1 + 0.5 * ve + 0.9 * fl; if (ctx.aMNs) for (const m of ctx.aMNs) m.emissiveIntensity = 0.08 + 0.45 * ve + 0.9 * fl;
    ctx.intM.emissiveIntensity = 0.1 + 1.0 * clamp(S.In, 0, 1); ctx.flxM.emissiveIntensity = 0.12 * clamp(1 - (-65 - S.Vh) / 4, 0.1, 1);
    runS(ctx.cS.al, 1 + 26 * fa, 0.3 * clamp(S.vA / 60, 0.1, 1.3), dt); runS(ctx.cS.gly, 2 + 22 * clamp(S.ipsp / 3, 0, 1), 0.6, dt);
    const sp = clamp(S.p ? S.p.sup / 100 : 1, 0, 1); ctx.dM.opacity = 0.12 + 0.5 * sp; runS(ctx.cS.ds, 2 + 9 * sp, 0.3, dt);
  }

  // =====================================================================================
  // НИВО 5: НЕРВНО-МУСКУЛНО СЪЕДИНЕНИЕ (1 ед. = 1 nm). Разрез: всичко е зад равнината z = ZC, отпред се вижда срезът.
  // Бутон — капковидно тяло на въртене (задната половина), везикули ≈41–46 nm, митохондрия (двойна мембрана, кристи), активни
  // зони срещу устията на гънките; цепнатина 50 nm с базална ламина и AChE; постсинаптична мембрана с юнкционални гънки
  // (скъсени: ≈40 nm вместо 0,5–1 µm; бутонът и митохондрията са смалени), nAChR по гребените, Nav в дъната; саркоплазма:
  // триади (T-тубул + 2 терминални цистерни, по z) над актина/миозина. Мембраните са тристранни ленти (глави–сърцевина–глави).
  // =====================================================================================
  const NZ = { ZC: 12, ZB: -92, Y0: 22, Yw: -8, a: 7, rs: 3, XF: [-60, -30, 0, 30, 60], AZ: [-30, 0, 30], YT: -28, TR: [-45, 45], kz: 1.0, dS: -10 };
  // 2D полилиния от отсечки, дъги и функции → точки, нормали n = (-ty, tx) (вляво от посоката), дължина по дъгата
  function poly2() {
    const P = []; let cx = 0, cy = 0;
    const o = {
      mv(x, y) { P.push(x, y); cx = x; cy = y; return o; },
      ln(x, y) { const n = Math.max(1, Math.ceil(Math.hypot(x - cx, y - cy) / 1.2)); for (let i = 1; i <= n; i++) P.push(cx + (x - cx) * i / n, cy + (y - cy) * i / n); cx = x; cy = y; return o; },
      arc(ox, oy, r, a0, a1) { const n = Math.max(2, Math.ceil(Math.abs(a1 - a0) * r / 0.7)); for (let i = 1; i <= n; i++) { const a = a0 + (a1 - a0) * i / n; P.push(ox + r * Math.cos(a), oy + r * Math.sin(a)); } cx = ox + r * Math.cos(a1); cy = oy + r * Math.sin(a1); return o; },
      fn(f, x1) { const x0 = cx, n = Math.max(1, Math.ceil(Math.abs(x1 - x0) / 0.6)); for (let i = 1; i <= n; i++) { const x = x0 + (x1 - x0) * i / n; P.push(x, f(x)); } cx = x1; cy = f(x1); return o; },
      done() { return frame2(P); }
    };
    return o;
  }
  function frame2(P) {
    const N = P.length / 2, xy = new Float32Array(P), nn = new Float32Array(N * 2), s = new Float32Array(N);
    for (let i = 0; i < N; i++) { const a = Math.max(0, i - 1), b = Math.min(N - 1, i + 1), tx = xy[2 * b] - xy[2 * a], ty = xy[2 * b + 1] - xy[2 * a + 1], l = Math.hypot(tx, ty) || 1;
      nn[2 * i] = -ty / l; nn[2 * i + 1] = tx / l; if (i) s[i] = s[i - 1] + Math.hypot(xy[2 * i] - xy[2 * i - 2], xy[2 * i + 1] - xy[2 * i - 1]); }
    return { xy, nn, s, N };
  }
  // мрежа ni×nj от f(i, j, out[x,y,z,u,v]) → BufferGeometry (uv в nm/12)
  function gridGeo(T, ni, nj, f) {
    const P = new Float32Array(ni * nj * 3), U = new Float32Array(ni * nj * 2), I = [], o = [0, 0, 0, 0, 0];
    for (let i = 0; i < ni; i++) for (let j = 0; j < nj; j++) { f(i, j, o); const k = i * nj + j; P[3 * k] = o[0]; P[3 * k + 1] = o[1]; P[3 * k + 2] = o[2]; U[2 * k] = o[3] / 12; U[2 * k + 1] = o[4] / 12; }
    for (let i = 0; i < ni - 1; i++) for (let j = 0; j < nj - 1; j++) { const a = i * nj + j, b = a + nj; I.push(a, b, a + 1, b, b + 1, a + 1); }
    const g = new T.BufferGeometry(); g.setAttribute("position", new T.BufferAttribute(P, 3)); g.setAttribute("uv", new T.BufferAttribute(U, 2)); g.setIndex(I); g.computeVertexNormals(); return g;
  }
  // заоблена тръба (торбичка) по z: r, от z0 до z1, леко неравна
  function sac(T, r, x, y, z0, z1, seed, seg, open) {
    const L = z1 - z0, pts = [];
    for (let i = 0; i <= 28; i++) { const u = i / 28, h = u < 0.2 ? r * (1 - Math.cos(u / 0.2 * Math.PI / 2)) : u > 0.8 && !open ? L - r * (1 - Math.cos((1 - u) / 0.2 * Math.PI / 2)) : open ? r + (L - r) * (u - 0.2) / 0.8 : r + (L - 2 * r) * (u - 0.2) / 0.6,
      e = h < r ? Math.sqrt(Math.max(0, 1 - Math.pow((r - h) / r, 2))) : h > L - r && !open ? Math.sqrt(Math.max(0, 1 - Math.pow((h - L + r) / r, 2))) : 1;
      pts.push(new T.Vector2(r * e * (1 + (0.07 * Math.sin(h * 0.19 + seed) + 0.04 * Math.sin(h * 0.53 + 2 * seed)) * (open ? 1 - u : 1)), h)); }
    const g = new T.LatheGeometry(pts, seg || 18); g.rotateX(Math.PI / 2); g.translate(x, y, z0); return g;
  }
  function buildNmj(ctx, T, G) {
    const g = new T.Group(); g.name = "lvNmj"; G.scene.add(g); ctx.LV.nmj = { g, base: 0.045 }; const real = ctx.real, lo = ctx.low, V = (x, y, z) => new T.Vector3(x, y, z), S1 = window.S1K, Z = NZ, R = RNG(51);
    const wetOK = real && S1 && S1.wet, DS = T.DoubleSide;
    const memM = (hex, rp) => { if (!wetOK) return physMat(T, hex, { roughness: 0.6, side: DS }, real); const m = S1.wet(T, hex, { rep: rp || 0.8, roughness: 0.6, bumpScale: 0.06, side: DS });
      [m.bumpMap, m.roughnessMap].forEach(t => { if (t) { t.wrapS = t.wrapT = T.RepeatWrapping; t.needsUpdate = true; } }); return m; };
    const headM = memM(COL.lip), axoM = memM(0xd8645d), coreM = physMat(T, (S1 && S1.C && S1.C.core) || 0x7c525d, { roughness: 0.7, side: DS }, real);
    const LAY = [[1.0, 2.4, headM], [-1.0, 1.0, coreM], [-2.4, -1.0, headM]];
    // ---- постсинаптична мембрана: гребени (y = Y0) и юнкционални гънки (процепи 2a, дъно Yw − a); отстрани — улей около бутона
    const PC = (() => { const C = poly2().mv(-101, Z.Y0 + 56 * Math.pow(21 / 35, 2)).fn(x => Z.Y0 + 56 * Math.pow((-80 - x) / 35, 2), -80);
      Z.XF.forEach(xf => { C.ln(xf - Z.a - Z.rs, Z.Y0).arc(xf - Z.a - Z.rs, Z.Y0 - Z.rs, Z.rs, Math.PI / 2, 0).ln(xf - Z.a, Z.Yw).arc(xf, Z.Yw, Z.a, Math.PI, 2 * Math.PI)
        .ln(xf + Z.a, Z.Y0 - Z.rs).arc(xf + Z.a + Z.rs, Z.Y0 - Z.rs, Z.rs, Math.PI, Math.PI / 2); });
      return C.ln(80, Z.Y0).fn(x => Z.Y0 + 56 * Math.pow((x - 80) / 35, 2), 101).done(); })();
    const ext = off => gridGeo(T, PC.N, 2, (i, j, o) => { o[0] = PC.xy[2 * i] + off * PC.nn[2 * i]; o[1] = PC.xy[2 * i + 1] + off * PC.nn[2 * i + 1]; o[2] = j ? Z.ZC : Z.ZB; o[3] = PC.s[i]; o[4] = o[2]; });
    const cutP = (o0, o1) => gridGeo(T, PC.N, 2, (i, j, o) => { const f = j ? o1 : o0; o[0] = PC.xy[2 * i] + f * PC.nn[2 * i]; o[1] = PC.xy[2 * i + 1] + f * PC.nn[2 * i + 1]; o[2] = Z.ZC + 0.03; o[3] = o[0]; o[4] = o[1]; });
    g.add(new T.Mesh(ext(2.4), headM), new T.Mesh(ext(-2.4), headM)); LAY.forEach(([a, b, m]) => g.add(new T.Mesh(cutP(a, b), m)));
    // ---- α-терминал: капковиден бутон (тяло на въртене, задната половина; z сплескано ×kz), шийка към аксона горе
    const BP = [[0, 72], [18, 72.3], [36, 73.2], [52, 75], [65, 78.5], [75, 84], [82, 92], [86, 102], [88, 113], [88, 125], [86, 137], [81, 149], [73, 160], [62, 169], [49, 176], [36, 181], [25, 185], [17, 189], [13, 195], [12, 203], [12, 214]];
    const bArr = []; new T.CatmullRomCurve3(BP.map(p => new T.Vector3(p[0], p[1], 0)), false, "centripetal").getSpacedPoints(lo ? 80 : 120).forEach(p => bArr.push(p.x, p.y)); const PB = frame2(bArr);
    const nAng = lo ? 28 : 44;
    const rev = off => gridGeo(T, PB.N, nAng + 1, (i, j, o) => { const f = Math.PI / 2 + Math.PI * j / nAng, pr = Math.max(0, PB.xy[2 * i] - off * PB.nn[2 * i]); o[0] = pr * Math.sin(f); o[1] = PB.xy[2 * i + 1] - off * PB.nn[2 * i + 1]; o[2] = Z.ZC + Z.kz * pr * Math.cos(f); o[3] = PB.s[i]; o[4] = f * 40; });
    const cutB = (o0, o1, sx) => gridGeo(T, PB.N, 2, (i, j, o) => { const f = j ? o1 : o0; o[0] = sx * Math.max(0, PB.xy[2 * i] - f * PB.nn[2 * i]); o[1] = PB.xy[2 * i + 1] - f * PB.nn[2 * i + 1]; o[2] = Z.ZC + 0.03; o[3] = o[0]; o[4] = o[1]; });
    g.add(new T.Mesh(rev(2.4), headM), new T.Mesh(rev(-2.4), axoM)); [1, -1].forEach(sx => LAY.forEach(([a, b, m], k) => g.add(new T.Mesh(cutB(a, b, sx), k === 2 ? axoM : m))));
    // вътре в бутона: проверка с отстъп m (по профила; z сплескано)
    let im = 0; for (let i = 0; i < PB.N; i++) if (PB.xy[2 * i] > PB.xy[2 * im]) im = i;
    const yAt = (rr, i0, i1) => { for (let i = i0; i < i1; i++) { const r0 = PB.xy[2 * i], r1 = PB.xy[2 * i + 2]; if (r0 !== r1 && (rr - r0) * (rr - r1) <= 0) return PB.xy[2 * i + 1] + (rr - r0) / (r1 - r0) * (PB.xy[2 * i + 3] - PB.xy[2 * i + 1]); } return NaN; };
    const inB = (x, y, z, m) => { const rr = Math.hypot(x, (z - Z.ZC) / Z.kz); if (z > Z.ZC - 0.5 || rr > PB.xy[2 * im] - m) return false; const yb = yAt(rr, 0, im), yt = rr < 11 - m ? 1e9 : yAt(rr, im, PB.N - 1); return y > yb + m && y < yt - m; };
    const preY = (x, z) => yAt(Math.hypot(x, (z - Z.ZC) / Z.kz), 0, im) + 2.4;
    // митохондрия: двойна мембрана + кристи, разрязана по z = ZC
    const MC = [-40, 150, 27, 11.5];
    { const half = (sx, sy, sz, seg) => { const q = new T.SphereGeometry(1, seg, (seg * 0.6) | 0, Math.PI, Math.PI); const p = q.attributes.position; for (let i = 0; i < p.count; i++) { const X = p.getX(i); p.setXYZ(i, X * sx, p.getY(i) * sy * (1 + 0.05 * Math.sin(X * 6)), p.getZ(i) * sz); } q.computeVertexNormals(); return q; };
      const o = half(MC[2], MC[3], MC[3], lo ? 28 : 40), cr = [o]; for (let k = 0; k < 7; k++) { const dx = -19.5 + k * 6.5, hy = MC[3] * Math.sqrt(1 - Math.pow(dx / MC[2], 2)) * 0.8, c = half(1.3, hy, hy, 14); c.translate(dx, (k & 1 ? 1 : -1) * hy * 0.22, 0); cr.push(c); }
      const om = new T.Mesh(merge(T, cr), physMat(T, COL.lip, { roughness: 0.55, side: DS }, real)), imm = new T.Mesh(half(MC[2] * 0.9, MC[3] * 0.86, MC[3] * 0.86, lo ? 24 : 36), physMat(T, 0xb06a64, { roughness: 0.7, side: DS }, real));
      [om, imm].forEach(m => { m.position.set(MC[0], MC[1], Z.ZC - 0.05); m.rotation.z = -0.1; g.add(m); }); }
    // везикули 40–45 nm: първият слой е разрязан от равнината (полусфери: мембрана + ACh отвътре), отзад — цели; 3 прикрепени в
    // активните зони се сливат ∝ aM; запълване алчно, без застъпване, само вътре в бутона
    const VS = [], vesOK = (x, y, z, r, m) => { const cut = z > Z.ZC - r;
      for (let k = 0; k < 24; k++) { const cz = 1 - 2 * (k + 0.5) / 24, sz = Math.sqrt(1 - cz * cz), th = k * 2.39996, zz = z + r * sz * Math.sin(th); if (cut && zz > Z.ZC - 0.5) continue; if (!inB(x + r * sz * Math.cos(th), y + r * cz, zz, m)) return false; }
      const zc = Math.min(z, Z.ZC - 1); if (!inB(x, y - r, zc, m) || !inB(x, y + r, zc, m)) return false;
      if (Math.pow((x - MC[0]) / (MC[2] + r), 2) + Math.pow((y - MC[1]) / (MC[3] + r), 2) + Math.pow((z - Z.ZC) / (MC[3] + r), 2) < 1.05) return false;
      return VS.every(w => Math.hypot(x - w[0], y - w[1], z - w[2]) > r + w[3] + 1.2); };
    const vesM = memM(COL.lip, 0.6), achM = physMat(T, 0x5f3d6d, { roughness: 0.85, side: DS, envMapIntensity: 0.3 }, real); ctx.fuses = []; ctx.fuseY = [];
    const hemi = (r, sg) => new T.SphereGeometry(r, sg, (sg * 0.7) | 0, Math.PI, Math.PI);
    const mkVes = (w, k) => { const [x, y, z, r] = w; let m; if (z > Z.ZC - 1) { m = new T.Group(); m.add(new T.Mesh(hemi(r, lo ? 20 : 28), vesM), new T.Mesh(hemi(r - 4.4, lo ? 16 : 22), achM), new T.Mesh(new T.RingGeometry(r - 4.4, r, lo ? 24 : 36), vesM)); m.position.set(x, y, Z.ZC - 0.02); }
      else { m = new T.Mesh(lumpy(T, r, 0, 0, 0, k + 7, 1, 1, 1, 0.02, lo ? 16 : 22), vesM); m.position.set(x, y, z); } g.add(m); return m; };
    Z.AZ.forEach((x, k) => { const r = 21, z = k === 1 ? Z.ZC - 44 : Z.ZC, y = preY(x, z) + r + 0.4, w = [x, y, z, r]; VS.push(w); ctx.fuses.push(mkVes(w, k)); ctx.fuseY.push(y); });
    const vMax = lo ? 18 : 24;
    for (const z0 of [Z.ZC, Z.ZC - 44, Z.ZC - 66]) for (let y = 94; y < 190 && VS.length < vMax; y += 4) for (let x = -96; x < 96 && VS.length < vMax; x += 5) {
      const r = 20 + 2.5 * R(), xx = x + (R() - 0.5) * 3, zz = z0 === Z.ZC ? z0 : z0 + (R() - 0.5) * 4; if (vesOK(xx, y, zz, r, 2.7)) VS.push([xx, y, zz, r]); }
    VS.slice(ctx.fuses.length).forEach(mkVes);
    // активни зони (плътни проекции) срещу устията на гънките
    { const az = []; Z.XF.forEach((x, i) => { for (let z = Z.ZC - 8; z > Z.ZC - 60; z -= 13) { if (!inB(x, preY(x, z) + 4, z, 1)) continue; const q = lumpy(T, 1, x + 3.5 * Math.sin(z), preY(x, z) + 2.2, z, i * 5 + z, 3.4, 2.4, 3.6, 0.14, 12); az.push(q); } });
      if (az.length) { const ag = merge(T, az); paintGeo(T, ag, 0xa33a36); g.add(new T.Mesh(ag, molM(T, real, { roughness: 0.6 }))); } }
    // базална ламина: рехава мрежа от фибри по средата на цепнатината и в гънките (сиви, полупрозрачни)
    { const fb = [], nL = lo ? 150 : 240, fib = (x, y, z, dx, dy, dz, n) => { let p = V(x, y, z); for (let s = 0; s < n; s++) { const q = V(p.x + dx + (R() - 0.5) * 4, p.y + dy + (R() - 0.5) * 1.6, p.z + dz + (R() - 0.5) * 4); fb.push(cyl(T, p, q, 0.5, 0.5, 5)); p = q; } };
      for (let k = 0; k < nL; k++) { const a = R() * 6.283; fib(-88 + R() * 176, 44 + R() * 6, Z.ZB + 2 + R() * (Z.ZC - Z.ZB - 4), Math.cos(a) * 7, 0, Math.sin(a) * 7, 2); }
      Z.XF.forEach(xf => { for (let k = 0; k < (lo ? 10 : 16); k++) fib(xf + (R() - 0.5) * 3, Z.Y0 + 6 - R() * 6, Z.ZB + 2 + R() * (Z.ZC - Z.ZB - 4), (R() - 0.5) * 0.6, -7, (R() - 0.5) * 6, 3); });
      const bl = new T.Mesh(merge(T, fb), physMat(T, COL.ache, { roughness: 0.85, transparent: true, opacity: 0.5, depthWrite: false }, real)); bl.renderOrder = 5; g.add(bl); }
    // AChE (PDB ache_a/b), закотвена в ламината
    const AE = ctx.AE = [[-52, 46, Z.ZC - 12], [-16, 47, Z.ZC - 30], [16, 45, Z.ZC - 9], [50, 46, Z.ZC - 26], [78, 47, Z.ZC - 14]];
    const aeFb = merge(T, [lumpy(T, 3.2, -2.6, 0, 0, 2, 1.1, 0.9, 1), lumpy(T, 3.2, 2.6, 0.4, 0, 5, 1.1, 0.9, 1)]); paintGeo(T, aeFb, COL.ache);
    const aeM = molM(T, real, { emissive: lin(T, 0x2a2d31), emissiveIntensity: 0.3 }), aeI = new T.InstancedMesh(aeFb, aeM, AE.length); g.add(aeI); ctx.aeI = aeI;
    AE.forEach(([x, y, z], k) => { _m[1].compose(_v[0].set(x, y, z), _q[1].setFromAxisAngle(_v[1].set(0, 1, 0), k * 1.3), _v[2].set(1, 1, 1)); aeI.setMatrixAt(k, _m[1]); });
    Promise.all([ld(ctx, T, "m/mol/ache_a.txt"), ld(ctx, T, "m/mol/ache_b.txt")]).then(([a, b]) => { if (!a || !b || ctx.dead) return; recolor(T, a, COL.ache); recolor(T, b, COL.ache);
      const gm = merge2(T, [a, b]); aeI.geometry.dispose(); aeI.geometry = gm; }).catch(e => warn(ctx, "ache", e));
    // nAChR по гребените (плътно, на зиг-заг; извънклетъчният домейн нагоре в цепнатината)
    const CR = lo ? [-45, -15, 15, 45] : [-75, -45, -15, 15, 45, 75], NR = ctx.NR = [];
    for (let r = 0; r < (lo ? 3 : 4); r++) CR.forEach(c => NR.push([c + (r & 1 ? 2.3 : -2.3), Z.ZC - 5 - 9 * r])); const NRc = ctx.nR = NR.length;
    const nM = ctx.nachrM = molM(T, real, { emissive: lin(T, COL.na), emissiveIntensity: 0.1 });
    const fb = []; for (let k = 0; k < 5; k++) { const a = k / 5 * 6.283; fb.push(lumpy(T, 1, Math.cos(a) * 2.5, 3.2, Math.sin(a) * 2.5, k, 1.5, 6.2, 1.5, 0.1, 16)); fb.push(lumpy(T, 1, Math.cos(a) * 2.1, -2.6, Math.sin(a) * 2.1, k + 9, 1.1, 2.8, 1.1, 0.08, 12)); }
    const fbg = merge(T, fb); paintGeo(T, fbg, COL.na); const nI = ctx.nI = [new T.InstancedMesh(fbg, nM, NRc)]; g.add(nI[0]);
    const setR = im => NR.forEach(([x, z], k) => { _m[1].compose(_v[0].set(x, Z.Y0, z), _q[1].setFromAxisAngle(_v[1].set(0, 1, 0), k * 0.9), _v[2].set(1, 1, 1)); im.setMatrixAt(k, _m[1]); }); setR(nI[0]);
    Promise.all(["a1", "a2", "b", "d", "g"].map(s => ld(ctx, T, "m/mol/nachr_" + s + ".txt"))).then(gs => { if (ctx.dead || gs.some(x => !x)) return;
      const mats = _m[2].makeRotationX(Math.PI); g.remove(nI[0]); nI[0].geometry.dispose(); nI.length = 0;
      gs.forEach((ge, si) => { ge.applyMatrix4(mats); ge.translate(0, 1.8, 0); recolor(T, ge, COL.na, si < 2 ? 0.62 : 0.72); const im = new T.InstancedMesh(ge, nM, NRc); setR(im); g.add(im); nI.push(im); }); }).catch(e => warn(ctx, "nAChR", e));
    // Nav1.4 в дъната на гънките (процедурни псевдотетрамери в стените; извънклетъчната страна към процепа)
    { const pl = []; for (let k = 0; k < 4; k++) { const a = k * 1.571 + 0.4; pl.push(lumpy(T, 1, Math.cos(a) * 2.2, 0, Math.sin(a) * 2.2, k + 21, 1.9, 4.6, 1.9, 0.12, 12)); } pl.push(lumpy(T, 1, 0, 3.4, 0, 31, 2.6, 1.6, 2.6, 0.12, 12));
      const ng = merge(T, pl); paintGeo(T, ng, 0xd9581a); const NV = ctx.NV = [];
      Z.XF.forEach((xf, i) => { for (let r = 0; r < (lo ? 2 : 3); r++) { const zz = Z.ZC - 8 - 16 * r - (i & 1) * 5; NV.push([xf - Z.a, Z.Yw + 4 - (r & 1) * 7, zz, 1], [xf + Z.a, Z.Yw - (r & 1) * 5, zz - 8, -1]); } });
      const vm = ctx.navM = molM(T, real, { emissive: lin(T, COL.na), emissiveIntensity: 0.05 }), vI = new T.InstancedMesh(ng, vm, NV.length); g.add(vI);
      NV.forEach(([x, y, z, d], k) => { _q[1].setFromUnitVectors(_v[1].set(0, 1, 0), _v[3].set(d, 0, 0)); _m[1].compose(_v[0].set(x, y, z), _q[1], _v[2].set(1, 1, 1)); vI.setMatrixAt(k, _m[1]); }); }
    // кураре: заема местата на α-субединиците (∝ blk)
    ctx.np = { cur: pool(T, g, lumpy(T, 1, 0, 0, 0, 7, 1.2, 0.8, 1, 0.15, 10), physMat(T, 0x5c636b, { roughness: 0.6 }, real), NRc * 2, 3) };
    // триади: T-тубул (мембрана, продължение на сарколемата) + 2 терминални цистерни на SR, заоблени торбички по z
    { const trM = memM(COL.lip), tg = [], rg = []; Z.TR.forEach((xc, k) => [[0, 4.5], [-12.5, 7], [12.5, 7]].forEach(([dx, r], j) => { tg.push(sac(T, r, xc + dx, Z.YT, Z.ZB + 4, Z.ZC - 0.02, k * 3 + j, lo ? 14 : 20, true));
        const q = new T.RingGeometry(r - 1.6, r + 1.6, lo ? 20 : 28); q.translate(xc + dx, Z.YT, Z.ZC - 0.02); rg.push(q); }));
      tg.forEach(q => g.add(new T.Mesh(q, trM))); g.add(new T.Mesh(merge(T, rg), physMat(T, (S1 && S1.C && S1.C.core) || 0x7c525d, { roughness: 0.7, side: DS }, real))); }
    // саркомер: дебел филамент с миозинови глави, тънки (актин)
    const sg = new T.Group(); sg.position.y = Z.dS; g.add(sg); const amM = physMat(T, COL.am, { roughness: 0.45, clearcoat: real ? 0.45 : 0, emissive: lin(T, 0x3a0a0a), emissiveIntensity: 0.2 }, real);
    { const tk = new T.Mesh(new T.CylinderGeometry(5.5, 5.5, 92, 20, 1, false), amM); tk.rotation.z = Math.PI / 2; tk.position.set(0, -58, 0); sg.add(tk); }
    const ACT = ctx.ACT = [[-40, 3], [-40, -9]], nA = 34, aG = lumpy(T, 2.7, 0, 0, 0, 3, 1, 0.9, 0.95, 0.08, 12); paintGeo(T, aG, 0xd23a3a);
    const aI = ctx.aI = new T.InstancedMesh(aG, molM(T, real), ACT.length * nA * 2); aI.instanceMatrix.setUsage(T.DynamicDrawUsage); aI.frustumCulled = false; sg.add(aI);
    const hdG = merge(T, [lumpy(T, 1, 0, 0, 0, 2, 2.2, 1.6, 4.8, 0.08, 12), cyl(T, V(0, 0, 4.5), V(0, -0.5, 9.5), 0.9, 0.8, 6)]); hdG.rotateX(-Math.PI / 2); paintGeo(T, hdG, COL.am);
    const NH = ctx.NH = lo ? 12 : 16, hI = ctx.hI = new T.InstancedMesh(hdG, molM(T, real), NH); hI.instanceMatrix.setUsage(T.DynamicDrawUsage); hI.frustumCulled = false; sg.add(hI);
    Promise.all([ld(ctx, T, "m/mol/xb_actin.txt"), ld(ctx, T, "m/mol/xb_motor.txt"), ld(ctx, T, "m/mol/xb_lever.txt")]).then(([ac, mo, lv]) => { if (ctx.dead || !ac || !mo || !lv) return;
      const s = 5.5 / 2.0; ac.scale(s, s, s); recolor(T, ac, COL.am, 0.95); aI.geometry.dispose(); aI.geometry = ac;
      mo.scale(5, 5, 5); lv.scale(4.5, 4.5, 4.5); lv.translate(0, 0, 8.5); const hm = merge2(T, [mo, lv]); hm.rotateX(-Math.PI / 2); recolor(T, hm, COL.am); hI.geometry.dispose(); hI.geometry = hm; }).catch(e => warn(ctx, "xb", e));
    const ig = new T.SphereGeometry(1, 10, 8);
    ctx.np.ach = pool(T, g, merge(T, [sph(T, 0.5, 0, 0, 0, 8), sph(T, 0.42, 0.75, 0.2, 0, 8), sph(T, 0.36, -0.6, 0.35, 0.2, 8)]), physMat(T, COL.ach, { roughness: 0.4, emissive: lin(T, COL.ach), emissiveIntensity: 0.3 }, real), lo ? 70 : 120, 8);
    ctx.naA = lo ? 60 : 100; ctx.np.na = pool(T, g, ig, physMat(T, COL.na, { roughness: 0.35, emissive: lin(T, COL.na), emissiveIntensity: 0.35 }, real), ctx.naA + ctx.NV.length * 2, 3);
    ctx.np.ca = pool(T, g, ig, physMat(T, COL.ca, { roughness: 0.35, emissive: lin(T, COL.ca), emissiveIntensity: 0.3 }, real), lo ? 50 : 80, 3);
    ctx.PL.nmj = Object.keys(ctx.np).map(k => ctx.np[k]);
    const NA = ctx.np.ach.max, ad = ctx.achD = new Float32Array(NA * 4); for (let k = 0; k < NA; k++) { ad[4 * k] = (R() - 0.5) * 34; ad[4 * k + 1] = Z.ZC - 4 - R() * 42; ad[4 * k + 2] = R(); ad[4 * k + 3] = R(); }
    ctx.slide = 0; ctx.nmjT = 0; ctx.eu = new T.Euler();
    const sc = scaleBar(T, 20, "20 nm", 4); if (sc) { sc.position.set(64, -62, Z.ZC); g.add(sc); }
    ctx.nA = { term: V(-60, 174, Z.ZC), rec: V(-15, Z.Y0 + 14, Z.ZC - 5), ache: V(-52, 55, Z.ZC - 12), ca: V(-45, -38, Z.ZC), am: V(26, -60, 6) };
  }
  // сливане с цвят (за PDB с цветове по върхове)
  function merge2(T, list) {
    let n = 0; const gs = list.map(g => { const q = g.index ? g.toNonIndexed() : g; if (!q.attributes.normal) q.computeVertexNormals(); n += q.attributes.position.count; return q; });
    const P = new Float32Array(n * 3), N = new Float32Array(n * 3), C = new Float32Array(n * 3); let o = 0;
    gs.forEach((q, i) => { P.set(q.attributes.position.array, o * 3); N.set(q.attributes.normal.array, o * 3); if (q.attributes.color) C.set(q.attributes.color.array, o * 3); else C.fill(0.6, o * 3, (o + q.attributes.position.count) * 3); o += q.attributes.position.count; if (q !== list[i]) q.dispose(); list[i].dispose(); });
    const g = new T.BufferGeometry(); g.setAttribute("position", new T.BufferAttribute(P, 3)); g.setAttribute("normal", new T.BufferAttribute(N, 3)); g.setAttribute("color", new T.BufferAttribute(C, 3)); return g;
  }
  function updNmj(ctx, S, dt, t) {
    const v = _v[1], q = _q[1], Z = NZ, NR = ctx.NR, aM = clamp(S.aM * 4, 0, 1), blk = clamp(S.p ? S.p.blk / 100 : 0, 0, 1), open = clamp(S.EPP / 60, 0, 1) * clamp(S.nmt / 100, 0, 1);
    ctx.nmjT += dt;
    // 3 прикрепени везикули се сливат ∝ aM; ACh пада от активните зони през цепнатината към гребените, AChE го разгражда (изчезва над рецепторите)
    for (let i = 0; i < ctx.fuses.length; i++) { const f = ctx.fuses[i]; f.position.y = ctx.fuseY[i] - 9 * aM; f.scale.set(1 + 0.14 * aM, 1 - 0.32 * aM, 1 + 0.14 * aM); }
    const na = Math.round(ctx.np.ach.max * clamp(0.04 + aM, 0, 1)), ad = ctx.achD;
    for (let k = 0; k < na; k++) { const ph = (ad[4 * k + 2] + t * 0.45) % 1; v.set(Z.AZ[k % 3] + ad[4 * k] * (0.15 + 0.85 * ph), 68 - 40 * ph, ad[4 * k + 1]);
      q.setFromAxisAngle(_v[2].set(0.3, 1, 0.2).normalize(), ad[4 * k + 3] * 6 + t); put(ctx.np.ach, v, 1.6 * Math.min(1, ph * 6, (1 - ph) * 6), q); }
    // кураре на α-субединиците
    const nb = Math.round(ctx.nR * blk); for (let k = 0; k < nb; k++) { const r = NR[k]; for (let j = 0; j < 2; j++) { const a = k * 0.9 + j * 2.6; v.set(r[0] + Math.cos(a) * 4.3, Z.Y0 + 7.5, r[1] + Math.sin(a) * 4.3); put(ctx.np.cur, v, 1.4); } }
    // Na⁺ през отворените nAChR (∝ EPP·nmt) в гребена; над прага (≈20 mV) светват Nav в дъната и пускат Na⁺ навътре
    const nn = Math.round(ctx.naA * clamp(0.02 + 0.98 * open, 0, 1));
    for (let k = 0; k < nn; k++) { const r = NR[k % ctx.nR], ph = (k * 0.137 + t * 0.6) % 1, sp = ph > 0.5 ? (ph - 0.5) * 16 : 0, a = k * 2.39; v.set(r[0] + Math.cos(a) * Math.min(sp, 4), Z.Y0 + 12 - 34 * ph, r[1] + Math.sin(a) * sp); put(ctx.np.na, v, 0.95 * Math.min(1, ph * 8, (1 - ph) * 6)); }
    ctx.nachrM.emissiveIntensity = 0.1 + 0.6 * open;
    const nav = sstep(0.28, 0.42, open); ctx.navM.emissiveIntensity = 0.05 + 0.7 * nav;
    if (nav > 0.05) for (let k = 0; k < ctx.NV.length; k++) { const w = ctx.NV[k]; for (let j = 0; j < 2; j++) { const ph = (k * 0.31 + j * 0.5 + t * 0.8) % 1; v.set(w[0] + w[3] * (4 - 11 * ph), w[1] + 2 * Math.sin(k + j * 3), w[2] + 2 * Math.cos(k * 1.7 + j)); put(ctx.np.na, v, 0.9 * nav * Math.min(1, ph * 6, (1 - ph) * 6)); } }
    // Ca²⁺ от терминалните цистерни ∝ ca; мостчета ∝ F, актинът се плъзга
    const ca = clamp(S.ca, 0, 1), nc = Math.round(ctx.np.ca.max * clamp(0.03 + 1.2 * ca, 0, 1));
    for (let k = 0; k < nc; k++) { const ph = (k * 0.173 + t * 0.35) % 1, xc = Z.TR[k & 1] + ((k >> 1) & 1 ? 12.5 : -12.5); v.set(xc - Math.sign(xc) * 9 * ph + 3 * Math.sin(k), Z.YT - 7.5 - 9 * ph, Z.ZC - 6 - (k * 7.3) % 26); put(ctx.np.ca, v, 0.75 * Math.min(1, ph * 6, (1 - ph) * 5)); }
    const f = clamp(S.F / 370, 0, 1.5); ctx.slide = (ctx.slide + dt * 6 * f) % 5.5;
    let k = 0; const aI = ctx.aI, A = ctx.ACT, nA = 34;
    for (let fI = 0; fI < A.length; fI++) for (let j = 0; j < nA * 2; j++) { const s = j >> 1, st = j & 1, x = -46 + s * 2.75 - ctx.slide, a = s * 2.89 + st * Math.PI + fI;
      _v[0].set(x, A[fI][0] + Math.cos(a) * 2.3, A[fI][1] + Math.sin(a) * 2.3); _q[2].setFromAxisAngle(_v[3].set(1, 0, 0), a); _m[1].compose(_v[0], _q[2], _v[2].set(1, 1, 1)); aI.setMatrixAt(k++, _m[1]); }
    aI.count = k; aI.instanceMatrix.needsUpdate = true;
    const hI = ctx.hI; for (let h = 0; h < ctx.NH; h++) { const x = -42 + h * (84 / (ctx.NH - 1)), side = h & 1 ? 1 : -1, ph = (h * 0.37 + ctx.nmjT * (0.3 + 1.6 * f)) % 1, att = f > 0.05 && ph < 0.55, ang = att ? 0.55 - 1.0 * (ph / 0.55) : -0.45 + 1.0 * ((ph - 0.55) / 0.45);
      _v[0].set(x, -52, side * 3); ctx.eu.set(side * 0.35, 0, ang * (att ? 1 : 0.6) * f + (1 - f) * 0.3); _q[2].setFromEuler(ctx.eu); _m[1].compose(_v[0], _q[2], _v[2].set(1, 1, 1)); hI.setMatrixAt(h, _m[1]); }
    hI.instanceMatrix.needsUpdate = true;
  }

  // ---------- камера по етапи [x, y, z, r, th, phi] ----------
  const FOC = [[-0.4, -0.5, 0.3, 6.2, -1.0, 1.4], [-0.9, 0.3, 0.3, 6.6, 0.3, 1.2], [0, 0.3, 0.1, 3.5, 0.15, 1.25], [-4.6, -0.7, -0.3, 6.6, -0.5, 1.22], [-0.9, 1.35, 0.4, 3.7, -0.1, 0.58], [0, 3.1, -0.4, 21.5, 0.3, 1.38], [-0.45, -0.7, 0.4, 5.6, -1.38, 1.42]];
  const PH = [0.78, 1.2, 1.15, 1.2, 1.2, 0.95, 0.85];
  const narrow = () => typeof matchMedia === "function" && matchMedia("(max-width:700px)").matches;

  // ---------- изграждане ----------
  function build(G, T, ctx, H) {
    H.ctx = ctx; ctx.H = H; ctx.T = T; ctx.dead = false; ctx.real = isReal(); ctx.low = LOW(); tmp(T); ctx.LV = {}; ctx.PL = {}; ctx.si = -1; ctx.zt = 1; ctx.t = 0; ctx.legK = "";
    ctx.muscU = { value: 0 };
    if (ctx.real && typeof MK !== "undefined" && MK.env) { try { G.scene.environment = MK.env(T, G.ren); } catch (e) { /* без среда */ } }
    G.ren.toneMappingExposure = ctx.real ? 1.0 : 1.1;
    const wrapEl = G.cv.parentElement, msg = document.createElement("div"); msg.style.cssText = "position:absolute;inset:0;display:flex;align-items:center;justify-content:center;color:var(--muted);pointer-events:none;z-index:1"; msg.textContent = TT(TX.load); wrapEl.appendChild(msg); ctx.msg = msg;
    const parts = [buildBody, buildMusc, buildSpin, buildCord, buildNmj];
    parts.forEach(f => { try { f(ctx, T, G); } catch (e) { console.error("reflex-3d", f.name, e); } });
    ctx.labP = []; for (let k = 0; k < 6; k++) ctx.labP.push(["", new T.Vector3()]); ctx.labOut = [];
    ctx.V = { tt: 1e6, th: 0, xs: 0, vs: 0, Ia: 8, IaC: 8, pIa: -1, pA: -1, ham: 0, V: -64, fa: 0, Vh: -65, In: 0, ipsp: 0, w: 1, aM: 0, EPP: 0, nmt: 100, emg: 0, ca: 0, F: 0, Ib: 0, vIa: 70, vA: 60, dIa: 8.6, dA: 10, gHz: 20, lat: -1, pk: 0, nb: 0, p: P0 };
    Object.keys(ctx.LV).forEach(k => { ctx.LV[k].g.visible = false; });
    if (window.__REFLEX_DBG) window.__reflexDbg = { ctx, T };
  }
  const KEYS = ["tt", "th", "xs", "vs", "Ia", "IaC", "pIa", "pA", "ham", "V", "fa", "Vh", "In", "ipsp", "w", "aM", "EPP", "nmt", "emg", "ca", "F", "Ib", "vIa", "vA", "dIa", "dA", "gHz", "lat", "pk", "nb"];
  function readState(ctx) {
    let s = null; try { s = ctx.H.get ? ctx.H.get() : null; } catch (e) { s = null; } if (!s || !isFinite(s.th)) s = MOCK();
    const V = ctx.V; for (let k = 0; k < KEYS.length; k++) { const x = s[KEYS[k]]; if (isFinite(x)) V[KEYS[k]] = +x; }
    V.p = s.p || P0; return V;
  }
  function setLegend(ctx, i, blk) {
    const k = i + ":" + (blk > 0.5 ? 1 : 0); if (k === ctx.legK) return; ctx.legK = k;
    const el = ctx.G.cv.closest(".stage-card"), lg = el && el.querySelector(".legend");
    if (lg) lg.innerHTML = legRows(i, blk).map(([c, l, sh]) => `<span><i class="${sh || "dot"}" style="background:${c}"></i>${TT(l)}</span>`).join("");
  }
  function setLevel(ctx, i) {
    const lv = LVL[i], prev = ctx.si >= 0 ? LVL[ctx.si] : null;
    Object.keys(ctx.LV).forEach(k => { ctx.LV[k].g.visible = k === lv; });
    if (prev && prev !== lv) { const deeper = DEPTH[lv] > DEPTH[prev]; ctx.z0 = deeper ? 0.3 : 2.4; ctx.zt = 0; } else if (!prev) { ctx.zt = 1; }
    ctx.zF = ctx.zF || new ctx.T.Vector3(); const f = FOC[i]; ctx.zF.set(f[0], f[1], f[2]);
  }
  function label(ctx, txt, grp, local) { if (ctx.nl >= ctx.nlMax || !local) return; const L0 = ctx.labP[ctx.nl++]; L0[0] = txt; L0[1].copy(local); grp.localToWorld(L0[1]); ctx.labOut.push(L0); }
  function update(ctx, i, u, dt) {
    if (!ctx.LV) return; const S = readState(ctx), t = (ctx.t += dt); dt = Math.min(dt, 0.1);
    if (i !== ctx.si) { setLevel(ctx, i); ctx.si = i; ctx.legK = ""; }
    const blk = S.p && S.p.blk ? S.p.blk / 100 : 0; setLegend(ctx, i, i === 5 ? blk : 0);
    const key = LVL[i], lv = ctx.LV[key]; if (!lv) return;
    if (ctx.zt < 1) { ctx.zt = Math.min(1, ctx.zt + dt / 1.25); const e = 1 - Math.pow(1 - ctx.zt, 3), kz = ctx.z0 + (1 - ctx.z0) * e; lv.g.scale.setScalar(lv.base * kz); lv.g.position.copy(ctx.zF).multiplyScalar(1 - kz); }
    else { lv.g.scale.setScalar(lv.base); lv.g.position.set(0, 0, 0); }
    try {
      if (key === "body") { if (ctx.hammer) ctx.hammer.visible = i === 0; updBody(ctx, S, dt, t); } else if (key === "musc") updMusc(ctx, S, dt); else if (key === "spin") updSpin(ctx, S, dt, t); else if (key === "cord") updCord(ctx, S, dt, t); else updNmj(ctx, S, dt, t);
    } catch (e) { if (!ctx.errd) { ctx.errd = 1; console.error("reflex-3d update", e); } }
    (ctx.PL[key] || []).forEach(endP);
    // етикети (≤5, на телефон ≤4; само след зуума)
    ctx.labOut.length = 0; ctx.nl = 0; ctx.nlMax = narrow() ? 4 : 5; if (ctx.zt < 0.92) return; lv.g.updateMatrixWorld(true);
    const g = lv.g;
    if ((i === 0 || i === 6) && ctx.bA) { const R = ctx.bR, A = ctx.bA;
      if (i === 0) { label(ctx, TT(LB.ham), ctx.hammer, ctx.hamL); _v[6].copy(ctx.tend.position).addScaledVector(ctx.dT, 0.012); label(ctx, TT(LB.ten), R, _v[6]); label(ctx, TT(LB.quad), R, A.quad); label(ctx, TT(LB.leg), ctx.shank, _v[5].set(0, -0.26, 0.04)); }
      else { label(ctx, TT(LB.quad), R, A.quad); label(ctx, TT(LB.leg), ctx.shank, _v[5].set(0, -0.26, 0.04)); if (S.lat > 0) label(ctx, TT(LB.lat) + " " + fx(S.lat, 0) + " ms", R, A.lat); } }
    else if (i === 1 && ctx.mA) { const A = ctx.mA, m = ctx.mG; label(ctx, TT(LB.spin), m, A.spin); label(ctx, TT(LB.gto), m, A.gto); label(ctx, TT(LB.iaf), m, A.ia); label(ctx, TT(LB.ten), m, A.ten); }
    else if (i === 2 && ctx.sA) { const A = ctx.sA; label(ctx, TT(LB.bag), g, A.bag); label(ctx, TT(LB.chain), g, A.chain); label(ctx, TT(LB.spir), g, A.spir); label(ctx, TT(LB.gam), g, A.gam); label(ctx, "Na⁺", g, A.na); }
    else if (i === 3 && ctx.cA) { const A = ctx.cA; label(ctx, TT(LB.iaf), g, A.ia); label(ctx, TT(LB.gang), g, A.gang); label(ctx, TT(LB.node), g, A.node); label(ctx, TT(LB.droot), g, A.droot); label(ctx, TT(LB.myel), g, A.myel); }
    else if (i === 4 && ctx.cA) { const A = ctx.cA; label(ctx, TT(LB.iat), g, A.iat); label(ctx, TT(LB.amn), g, A.amn); label(ctx, TT(LB.inter), g, A.inter); label(ctx, TT(LB.flex), g, A.flex); label(ctx, TT(LB.desc), g, A.desc); }
    else if (i === 5 && ctx.nA) { const A = ctx.nA; label(ctx, TT(LB.term), g, A.term); label(ctx, "nAChR", g, A.rec); label(ctx, "AChE", g, A.ache); label(ctx, "Ca²⁺", g, A.ca); label(ctx, TT(LB.am), g, A.am); }
  }
  function stats(ctx, i) {
    const V = ctx.V; if (!V) return [];
    const ang = TT(L("Ъгъл", "Angle")), lat = TT(L("Латентност", "Latency"));
    if (i === 0 || i === 6) return [[ang, fx(V.th, 1) + "°"], [TT(L("Връх", "Peak")), fx(V.pk, 1) + "°"], [lat, V.lat > 0 ? fx(V.lat, 1) + " ms" : "—"], [TT(L("Сила", "Force")), fx(V.F, 0) + " N"]];
    if (i === 1) return [[TT(L("Разтягане", "Stretch")), fx(V.xs, 2) + " mm"], ["Ia", fx(V.Ia, 0) + " Hz"], ["Ib", fx(V.Ib, 0) + " Hz"], [TT(L("Сила", "Force")), fx(V.F, 0) + " N"]];
    if (i === 2) return [["Ia", fx(V.Ia, 0) + " Hz"], ["γ", fx(V.gHz, 0) + " Hz"], [TT(L("Разтягане", "Stretch")), fx(V.xs, 2) + " mm"]];
    if (i === 3) return [[TT(L("Скорост Ia", "Ia velocity")), fx(V.vIa, 0) + " m/s"], [TT(L("Закъснение", "Delay")), fx(V.dIa, 1) + " ms"], [TT(L("Ia в мозъка", "Ia at the cord")), fx(V.IaC, 0) + " Hz"]];
    if (i === 4) return [["Vm α", fx(V.V, 1) + " mV"], ["α", fx(V.fa, 0) + " %"], ["IPSP", fx(V.ipsp, 1) + " mV"], ["Vm " + TT(L("сгъвачи", "flexors")), fx(V.Vh, 1) + " mV"]];
    return [["EPP", fx(V.EPP, 0) + " mV"], ["nAChR", fx(V.nmt, 0) + " %"], ["Ca²⁺", fx(V.ca * 100, 0) + " %"], [TT(L("Сила", "Force")), fx(V.F, 0) + " N"]];
  }
  function mkCfg(H, id, h) {
    const nw = narrow();
    return {
      id, title: TX.title, intro: isReal() ? TX.intro : TX.introS, h: h || 460, dur: 7,
      cam: { r: FOC[0][3], th: FOC[0][4], phi: FOC[0][5], target: [FOC[0][0], FOC[0][1], FOC[0][2]], min: 1, max: 40, fov: 38 },
      foc: FOC.map((f, k) => (nw ? [f[0], f[1], f[2], f[3] * PH[k], f[4], f[5]] : f)),
      legend: legRows(0, 0), stages: STG,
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
      if (typeof MK !== "undefined" && MK._bil) MK._bil = MK._bil.filter(b => { let a = false; G.scene.traverse(o => { if (o === b) a = true; }); return !a; });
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
