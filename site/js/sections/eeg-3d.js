/* ===== eeg: 3D — ЕЕГ, сън, висши функции. САМО рендерира getState(); не смята физиология. =====
   Един 3D прозорец, плавен зуум „макро → микро → макро“; всяко ниво е в свой мащаб:
     пациент в леглото: глава с текстура и затворени очи (org_eeg_head, Sketchfab CC BY — design/tools/eeg_head.py) върху тялото под одеялото
     (MakeHuman CC0, m/patient_supine.txt, без главата му; над одеялото — болнична риза), главата е на възглавница; 21 електрода 10–20,
     ЕОГ и ЕМГ на брадичката, монитор с живите следи и хипнограма; мозък в черепа (org_brain, Sketchfab CC BY)
     → колона на кората (1 ед. = 0,1 mm; пирамидни клетки: сома и базални дендрити = cell_neuron (Sketchfab CC BY), апикалният дендрит е процедурен, удебелен)
     → мозък ≈16 cm (таламус, ретикуларно ядро, таламокортикални аксони; сагитален срез със ствола, синьото петно и холинергичните ядра)
     → мембрана на TC неврона (1 ед. = 1 nm; T-канал = cm_cav_a (заместител на CaV3.1, само α1), K2P, Nav, M1 = gpcr_r) → обратно пациента.
   Мапване (spec.visual_map): eeg/amp → цвят и яркост на електродите и картата по скалпа, дипол; syn → фазите на пирамидните клетки;
     fdom → ритъм (над 2 Hz показан забавен); Vtc → цвят на таламуса и на вътрешния лист; hT·gTe (bT) → готови T-канали; brst/mode → 1 ПД или пачка;
     ACh/NA → частици от ствола, затворени K⁺ канали; spn → вретена в ретикуларното ядро; emg/rem/eye → брадичка, очи; hyp/stg → хипнограма; sz → 3 Hz по всички електроди.
   SEC3D.eeg.mount(wrap, getState) → stop. */
(function () {
  "use strict";
  const ID = "eeg";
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
  const TAU = Math.PI * 2;

  // ---------- цветове (3D_API.md; без зелено, жълто, златисто, кремаво, бяло) ----------
  const COL = { brain: 0xb08a94, skin: 0xc2a093, elec: 0xadb5bd, pos: 0xe03131, neg: 0x1c7ed6, bed: 0x868e96, pyr: 0xe64980, gm: 0x9a7480, glu: 0x9c36b5,
    na: 0xf76707, cur: 0x4dabf7, tcA: 0x1864ab, tcB: 0x4dabf7, rt: 0x9c36b5, ctx: 0xe64980, imp: 0x4dabf7, ca: 0x74c0fc, k: 0x7950f2, m1: 0x4c6ef5,
    ach: 0x4c6ef5, nad: 0xc92a2a, eth: 0xced4da, chin: 0xb5523b, eye: 0x4dabf7, mark: 0xe03131, wire: 0xadb5bd, dark: 0x2b2f36, gown: 0x7d8aa0, lid: 0xb59a90 };

  // ---------- текстове ----------
  const TX = {
    title: L("ЕЕГ: от електрода до T-канала", "EEG: from the electrode to the T channel"),
    intro: L("Зуум от пациента в леглото до кората, таламуса, ствола и мембраната на таламокортикалния неврон. Истински модели: тяло MakeHuman (CC0), мозък и неврон (Sketchfab, CC BY), белтъци от PDB (CaV-канал като заместител на CaV3.1, K2P, Nav, мускаринов рецептор). Дендритите са удебелени ≈3 пъти, йоните не са в мащаб, ритъмът над 2 Hz е забавен.",
      "A zoom from the patient in bed to the cortex, thalamus, brainstem and the membrane of a thalamocortical neuron. Real models: MakeHuman body (CC0), brain and neuron (Sketchfab, CC BY), PDB proteins (a CaV channel standing in for CaV3.1, K2P, Nav, muscarinic receptor). Dendrites are thickened ≈3 times, ions are not to scale, rhythms above 2 Hz are slowed."),
    introS: L("Опростен изглед: същите нива със схематични белтъци и клетки, без отражения от среда.", "Simplified view: the same levels with schematic proteins and cells, without environment reflections."),
    load: L("Зареждане на модела…", "Loading the model…")
  };
  const SD = [
    ["ЕЕГ: електроди по системата 10–20", "EEG: electrodes in the 10–20 system", "Общ план", "Overview", "1",
      "Електродите стоят на <b>10 или 20 %</b> от разстоянията назион–инион и между ушите. Записват разлики от десетки µV. При спокойна будност със затворени очи тилните O1 и O2 показват <b>α-ритъм</b> ≈10 Hz, ≈50 µV.",
      "Electrodes sit at <b>10 or 20 %</b> of the nasion–inion and ear-to-ear distances. They record differences of tens of µV. In relaxed wakefulness with eyes closed, the occipital O1 and O2 show an <b>α rhythm</b> ≈10 Hz, ≈50 µV."],
    ["Откъде идва сигналът: дипол в кората", "Where the signal comes from: a dipole", "Дипол", "Dipole", "2",
      "ЕЕГ не са акционни потенциали, а сумата от <b>постсинаптичните потенциали</b> по апикалните дендрити на пирамидните клетки. Те са успоредни и перпендикулярни на повърхността, затова токовете им образуват <b>дипол</b>. Високи вълни има само при <b>синхронна</b> работа.",
      "The EEG is not action potentials but the sum of <b>postsynaptic potentials</b> on the apical dendrites of pyramidal cells. They lie parallel and perpendicular to the surface, so their currents form a <b>dipole</b>. Large waves appear only when cells work <b>in synchrony</b>."],
    ["Таламус ↔ кора: кой задава ритъма", "Thalamus ↔ cortex: who sets the rhythm", "Таламус", "Thalamus", "3",
      "<b>Таламокортикалните</b> (TC) неврони възбуждат кората, а тя — тях. <b>Ретикуларното ядро</b> (GABA) обвива таламуса и ритмично ги задържа. В N2 веригата дава <b>сънни вретена</b> 12–14 Hz, а при по-дълбока хиперполяризация — δ ≈1,5 Hz.",
      "<b>Thalamocortical</b> (TC) neurons excite the cortex and it excites them. The <b>reticular nucleus</b> (GABA) wraps the thalamus and inhibits them rhythmically. In N2 the loop makes <b>sleep spindles</b> of 12–14 Hz; with deeper hyperpolarisation, δ ≈1.5 Hz."],
    ["T-каналът: тоничен или пачков режим", "The T channel: tonic or burst mode", "T-канал", "T channel", "4",
      "В будност TC невронът е на <b>−60 mV</b>: T-тип Ca²⁺ каналите са инактивирани и той предава <b>единични импулси</b>. В N3 пада до <b>−74 mV</b>, каналите се деинактивират (hT ≈0,15) и всяка деполяризация дава Ca²⁺ шип с <b>пачка</b> импулси.",
      "Awake, the TC neuron sits at <b>−60 mV</b>: T-type Ca²⁺ channels are inactivated and it relays <b>single spikes</b>. In N3 it falls to <b>−74 mV</b>, the channels de-inactivate (hT ≈0.15) and any depolarisation gives a Ca²⁺ spike with a <b>burst</b> of spikes."],
    ["РАС: ацетилхолин и норадреналин", "RAS: acetylcholine and noradrenaline", "РАС", "RAS", "5",
      "<b>Ретикуларната активираща система</b> на моста и средния мозък — холинергичните ядра (ACh) и синьото петно (NA) — затваря K⁺ каналите на TC невроните и ги държи на −60 mV. Кората е десинхронизирана. При двустранна увреда — <b>кома</b> с δ-вълни.",
      "The <b>reticular activating system</b> of the pons and midbrain — the cholinergic nuclei (ACh) and the locus coeruleus (NA) — closes K⁺ channels of TC neurons and holds them at −60 mV. The cortex is desynchronised. Bilateral damage causes <b>coma</b> with δ waves."],
    ["Сън: NREM → REM на всеки 90 min", "Sleep: NREM → REM every 90 min", "Сън", "Sleep", "6",
      "За 8 h има ≈5 цикъла по <b>90 min</b>. N3 (δ ≈1,5 Hz, ≈140 µV) е в първата третина, а <b>REM</b> расте към сутринта (10 → 30 min, ≈22 %). В REM ACh е висок, NA ≈0: ЕЕГ е като будност, очите правят сакади, ЕМГ ≈0.",
      "In 8 h there are ≈5 cycles of <b>90 min</b>. N3 (δ ≈1.5 Hz, ≈140 µV) fills the first third, while <b>REM</b> grows towards morning (10 → 30 min, ≈22 %). In REM ACh is high and NA ≈0: the EEG looks awake, the eyes make saccades, EMG ≈0."],
    ["Абсанс: цялата кора в ритъм 3 Hz", "Absence: the whole cortex at 3 Hz", "Абсанс", "Absence", "7",
      "При <b>абсанс</b> прекомерният T-ток кара таламокортикалната верига да трепти с <b>3 Hz</b> в будност: шип–вълна ≈250 µV по всички електроди, съзнанието прекъсва за ≈8 s, тонусът остава. <b>Етосуксимидът</b> блокира T-каналите и пристъпите спират.",
      "In <b>absence</b> epilepsy an excess T current makes the thalamocortical loop oscillate at <b>3 Hz</b> while awake: ≈250 µV spike-wave on every electrode, consciousness lapses for ≈8 s, tone is kept. <b>Ethosuximide</b> blocks T channels and the seizures stop."]
  ];
  const STG = SD.map(a => { L(a[0], a[1]); L(a[2], a[3]); L(a[5], a[6]); EN["#. " + a[0]] = "#. " + a[1]; EN[a[4] + ". " + a[0]] = a[4] + ". " + a[1]; EN[a[4] + ". " + a[2]] = a[4] + ". " + a[3]; EN["<span>" + a[4] + "</span>" + a[2]] = "<span>" + a[4] + "</span>" + a[3]; return { t: a[0], short: a[2], badge: a[4], d: a[5] }; });
  const LVL = ["body", "ctx", "brain", "mem", "brain", "body", "body"];
  const DEPTH = { body: 0, brain: 1, ctx: 2, mem: 3 };

  // ---------- легенда по етап (3–7 реда; само цветовете в кадъра) ----------
  const LIPC = window.S1K && S1K.C ? hx(S1K.C.head[0]) : "#f0a39b";
  const VMG = "linear-gradient(90deg,#7f8fc9,#c98a84 45%,#e03131)", TCG = "linear-gradient(90deg,#1864ab,#4dabf7)";
  const LR = {
    brain: [hx(COL.brain), L("мозък", "brain"), "box"], skin: [hx(COL.skin), L("кожа (прозрачна)", "skin (see-through)"), "box"],
    elec: [hx(COL.elec), L("електроди", "electrodes"), "box"], pos: [hx(COL.pos), L("+ потенциал", "+ potential")], neg: [hx(COL.neg), L("− потенциал", "− potential")],
    bed: [hx(COL.bed), L("легло", "bed"), "box"], pyr: [hx(COL.pyr), L("пирамидна клетка", "pyramidal cell"), "box"], gm: [hx(COL.gm), L("сиво вещество", "grey matter"), "box"],
    glu: [hx(COL.glu), L("глутамат", "glutamate")], na: [hx(COL.na), L("Na⁺ (ВПСП)", "Na⁺ (EPSP)")], cur: [hx(COL.cur), L("извънклетъчен ток", "extracellular current")],
    dp: [hx(COL.pos), L("дипол +", "dipole +")], dn: [hx(COL.neg), L("дипол −", "dipole −")],
    tc: [TCG, L("TC неврони (Vm)", "TC neurons (Vm)"), "box"], rt: [hx(COL.rt), L("ретикуларно ядро", "reticular nucleus"), "box"], ctx: [hx(COL.ctx), L("кора (активност)", "cortex (activity)"), "box"],
    imp: [hx(COL.imp), L("импулс", "impulse")], sec: [hx(COL.brain), L("мозък (срез)", "brain (section)"), "box"], ach: [hx(COL.ach), "ACh"], nad: [hx(COL.nad), L("NA (синьо петно)", "NA (locus coeruleus)")],
    thal: [TCG, L("таламус", "thalamus"), "box"], lip: [LIPC, L("двуслой", "bilayer"), "box"], vm: [VMG, L("Vm (вътрешен лист)", "Vm (inner leaflet)"), "box"],
    tch: [hx(COL.ca), L("T-канал / Ca²⁺", "T channel / Ca²⁺")], kch: [hx(COL.k), L("K⁺ канал / K⁺", "K⁺ channel / K⁺")], nav: [hx(COL.na), "Nav / Na⁺"],
    m1: [hx(COL.m1), L("рецептор за ACh", "ACh receptor"), "box"], eth: [hx(COL.eth), L("етосуксимид", "ethosuximide")],
    chin: [hx(COL.chin), L("мускул на брадичката", "chin muscle"), "box"], eye: [hx(COL.eye), L("очи (ЕОГ)", "eyes (EOG)")], mark: [hx(COL.mark), L("маркер на хипнограмата", "hypnogram marker")]
  };
  Object.keys(LR).forEach(k => { const [c, l, sh] = LR[k], i = `<i class="${sh || "dot"}" style="background:${c}"></i>`; if (EN[l]) EN[i + l] = i + EN[l]; });
  const LEGS = [["brain", "skin", "elec", "pos", "neg", "bed"], ["pyr", "gm", "glu", "na", "cur", "dp", "dn"], ["tc", "rt", "ctx", "imp", "brain"],
    ["lip", "vm", "tch", "kch", "nav", "m1", "eth"], ["sec", "ach", "nad", "thal", "ctx"], ["chin", "elec", "eye", "bed", "mark"], ["brain", "elec", "pos", "neg", "thal", "eth", "bed"]];
  const legRows = i => LEGS[i].map(k => LR[k]);
  const LB = {
    fp1: "Fp1", cz: "Cz", o12: "O1, O2", ni: L("назион–инион", "nasion–inion"),
    pyr: L("пирамидна клетка", "pyramidal cell"), apic: L("апикален дендрит", "apical dendrite"), dip: L("дипол", "dipole"), l1: L("слой I", "layer I"),
    thal: L("таламус", "thalamus"), rt: L("ретикуларно ядро", "reticular nucleus"), ctx: L("кора", "cortex"), spn: L("вретена", "spindles"),
    tch: L("T-канал", "T channel"), kch: L("K⁺ канал", "K⁺ channel"), ca: "Ca²⁺", brst: L("пачка", "burst"), one: L("единичен ПД", "single spike"),
    lc: L("синьо петно", "locus coeruleus"), ppt: L("холинергични ядра", "cholinergic nuclei"),
    eeg: L("ЕЕГ", "EEG"), eog: L("ЕОГ", "EOG"), emg: L("ЕМГ брадичка", "chin EMG"), hyp: L("хипнограма", "hypnogram"),
    sw: L("шип–вълна 3 Hz", "3 Hz spike-wave"), eth: L("етосуксимид", "ethosuximide")
  };
  const STN = [L("будност", "wake"), "N1", "N2", "N3", "REM", L("абсанс", "absence")];
  const BND = ["δ", "θ", "α", "β"];

  // ---------- макет (докато моделът липсва): референтният модел с пресет по етап, иначе таблица ----------
  const PRE = [{}, {}, { ach: 30, na: 40 }, { ach: 10, na: 20 }, {}, { night0: 1, tn0: 0, nsp: 8 }, { gT: 200 }];
  //            Vtc    hT    ACh  NA   gTe  bT    brst act  syn   fdom  amp  spn  emg  atn rem stg
  const SYN = [[-60, 0.005, 100, 100, 100, 0.03, 0, 0, 0.27, 10, 50, 0, 100, 0, 0, 0], [-60, 0.005, 100, 100, 100, 0.03, 0, 0, 0.27, 10, 50, 0, 100, 0, 0, 0],
    [-70.7, 0.07, 30, 40, 100, 0.39, 0.72, 0, 0.36, 4.2, 63, 0.98, 58, 0, 0, 2], [-73.9, 0.15, 10, 20, 100, 0.8, 1, 0, 0.93, 1.5, 142, 0.03, 44, 0, 0, 3],
    [-60, 0.005, 100, 100, 100, 0.03, 0, 0, 0.27, 10, 50, 0, 100, 0, 0, 0], [-63.4, 0.012, 110, 5, 100, 0.07, 0, 1, 0.06, 16.5, 21, 0, 0.1, 1, 1, 4],
    [-68, 0.04, 100, 100, 200, 0.37, 0.67, 0, 1, 3, 250, 0, 100, 0, 0, 5]];
  const SK = ["Vtc", "hT", "ACh", "NA", "gTe", "bT", "brst", "act", "syn", "fdom", "amp", "spn", "emg", "atn", "rem", "stg"];
  function MOCK(ctx) {
    const now = (typeof performance !== "undefined" ? performance.now() : Date.now()) / 1000, M = window.__M && window.__M[ID], st = (ctx && ctx.mk) || (MOCK._s = MOCK._s || {}), si = ctx ? Math.max(0, ctx.si) : 0;
    if (M && M.params0 && M.init && M.step && M.derived) {
      if (!st.s || st.pre !== si) { st.p = Object.assign(M.params0(), PRE[si]); st.s = M.init(st.p); if (PRE[si].night0 && M.night) M.night(st.s); st.pre = si; st.tl = now; st.t0 = now; }
      st.s = M.step(st.s, st.p, clamp(now - st.tl, 0, 0.1)); st.tl = now;
      return Object.assign({}, st.s, M.derived(st.s, st.p), { p: st.p, t: now - st.t0 });
    }
    const r = SYN[si], o = { p: { ach: r[2], na: r[3], gT: r[4], eth: 0, att: 0 }, t: now, sz: si === 6 ? 1 : 0, nsz: 0, tn: -1, hyp: -1, cyc: 0, mode: r[6] > 0.5 ? 1 : 0 };
    SK.forEach((k, j) => { o[k] = r[j]; });
    o.eeg = 0.5 * r[10] * Math.sin(TAU * r[9] * now); o.eye = r[14] > 0.5 ? 12 * Math.sin(now * 1.7) * (Math.sin(now * 0.6) > 0 ? 1 : 0) : 0; o.emgv = r[12] * 0.2 * Math.sin(now * 91);
    return o;
  }

  // ---------- общи помощници (без заделяне на памет в кадъра) ----------
  let T_ = null; const _v = [], _q = [], _m = [];
  function tmp(T) { if (T_ === T) return; T_ = T; for (let k = 0; k < 8; k++) { _v[k] = new T.Vector3(); _q[k] = new T.Quaternion(); _m[k] = new T.Matrix4(); } _v.e = new T.Euler(); _v.s = new T.Vector3(); _v.c = new T.Color(); _v.c2 = new T.Color(); }
  const V3 = (T, a) => (a.isVector3 ? a.clone() : new T.Vector3(a[0], a[1], a[2]));
  function mkPath(T, pts, n) {
    let P = pts.map(p => V3(T, p));
    if (n && P.length > 2) P = new T.CatmullRomCurve3(P, false, "centripetal").getPoints(n);
    const N = P.length, a = new Float32Array(N * 3), c = new Float32Array(N); let L0 = 0;
    P.forEach((p, i) => { a[3 * i] = p.x; a[3 * i + 1] = p.y; a[3 * i + 2] = p.z; if (i) L0 += p.distanceTo(P[i - 1]); c[i] = L0; });
    return { a, c, L: L0, N, pts: P };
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
  const tube = (T, pts, r, segs, rs) => new T.TubeGeometry(new T.CatmullRomCurve3(pts.map(p => V3(T, p)), false, "centripetal"), segs || 24, r, rs || 6, false);
  // стесняваща се тръба (дендрит): радиус r0 → r1
  function taper(T, pts, r0, r1, segs, rs) {
    const g = tube(T, pts, 1, segs, rs), p = g.attributes.position, n = g.attributes.normal, S = (segs || 24) + 1, R = (rs || 6) + 1, cv = new T.CatmullRomCurve3(pts.map(q => V3(T, q)), false, "centripetal"), c = new T.Vector3();
    for (let i = 0; i < S; i++) { cv.getPointAt(i / (S - 1), c); const r = r0 + (r1 - r0) * i / (S - 1); for (let j = 0; j < R; j++) { const k = i * R + j; p.setXYZ(k, c.x + n.getX(k) * r, c.y + n.getY(k) * r, c.z + n.getZ(k) * r); } }
    g.computeVertexNormals(); return g;
  }
  function lumpy(T, r, x, y, z, seed, sx, sy, sz, amp, seg) {
    const lo = LOW(), s0 = seg || (lo ? 16 : 22), g = new T.SphereGeometry(1, s0, Math.round(s0 * 0.72)), p = g.attributes.position, f = 2.3, ph = seed * 1.7, a = amp == null ? 0.1 : amp;
    for (let i = 0; i < p.count; i++) { const X = p.getX(i), Y = p.getY(i), Z = p.getZ(i), d = 1 + a * (Math.sin(X * f + ph) * Math.cos(Y * f * 1.3 - Z * f) + 0.6 * Math.sin(Y * f * 2.3 + Z * f * 1.9 + ph) + 0.4 * Math.cos(X * f * 3.1 - Y * f * 2.7 + Z * f * 3.7 + ph));
      p.setXYZ(i, X * d * r * (sx || 1) + x, Y * d * r * (sy || 1) + y, Z * d * r * (sz || 1) + z); }
    g.computeVertexNormals(); return g;
  }
  function glowMat(T, hex, op) { return new T.MeshBasicMaterial({ color: lin(T, hex), transparent: true, opacity: op || 0.5, blending: T.AdditiveBlending, depthWrite: false, toneMapped: false }); }
  function pool(T, par, geo, mat, max, ro) {
    const m = new T.InstancedMesh(geo, mat, Math.max(1, max)); m.count = 0; m.frustumCulled = false; m.instanceMatrix.setUsage(T.DynamicDrawUsage); if (ro != null) m.renderOrder = ro; par.add(m);
    return { m, k: 0, max: Math.max(1, max) };
  }
  function put(P, pos, s, q, sy) { if (!P || P.k >= P.max || s <= 0.0001) return; _v.s.set(s, sy || s, s); _m[0].compose(pos, q || _q[7], _v.s); P.m.setMatrixAt(P.k++, _m[0]); }
  function endP(P) { if (!P) return; P.m.count = P.k; P.m.instanceMatrix.needsUpdate = true; P.k = 0; }
  function pulsePool(T, par, max, ro, hex) { const g = new T.SphereGeometry(1, 12, 8); return { core: pool(T, par, g, new T.MeshBasicMaterial({ color: lin(T, hex || COL.imp), toneMapped: false }), max, (ro || 6) + 0.1), halo: pool(T, par, g, glowMat(T, hex || COL.imp, 0.4), max, ro || 6) }; }
  function putPulse(PP, pos, dir, s, a) { _q[6].setFromUnitVectors(_v[7].set(0, 1, 0), dir); put(PP.core, pos, s * 0.55 * a, _q[6], s * 1.6 * a); put(PP.halo, pos, s * 1.5 * a, _q[6], s * 3.2 * a); }
  function endPulse(PP) { endP(PP.core); endP(PP.halo); }
  function canvasTex(T, w, h, draw) { const c = document.createElement("canvas"); c.width = w; c.height = h; const g = c.getContext("2d"); draw(g, w, h); const t = new T.CanvasTexture(c); t.anisotropy = 4; t.encoding = T.sRGBEncoding; t.userData = { cv: c }; return t; }
  function stdOnly(o) { const r = Object.assign({}, o); ["clearcoat", "clearcoatRoughness", "sheen", "transmission"].forEach(k => delete r[k]); return r; }
  function physMat(T, hex, o, real) {
    o = o || {};
    if (!real) return new T.MeshStandardMaterial(Object.assign({ color: lin(T, hex), roughness: 0.7, metalness: 0 }, stdOnly(o)));
    return new T.MeshPhysicalMaterial(Object.assign({ color: lin(T, hex), roughness: 0.55, metalness: 0, clearcoat: LOW() ? 0.3 : 0.55, clearcoatRoughness: 0.3, envMapIntensity: 0.8 }, o));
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
  // PDB: оттенъци на един цвят (яркостта на оригиналните цветове по вериги → вариация по субединици)
  function recolor(T, g, hex) {
    const c = g.attributes.color, b = lin(T, hex); if (!c) return paintGeo(T, g, hex);
    for (let i = 0; i < c.count; i++) { const l = Math.pow(0.2126 * c.getX(i) + 0.7152 * c.getY(i) + 0.0722 * c.getZ(i), 1 / 2.2), f = 0.62 + 0.5 * l; c.setXYZ(i, b.r * f, b.g * f, b.b * f); }
    c.needsUpdate = true; return g;
  }
  const ld = (ctx, T, url) => (typeof MK !== "undefined" && MK.loadMesh ? MK.loadMesh(T, url).then(g => (ctx.dead ? null : g.clone())) : Promise.reject(new Error("MK")));
  function patch(m, key, U, vs, fs) {
    const prev = m.onBeforeCompile, pk = m.customProgramCacheKey ? String(m.customProgramCacheKey.call(m)).slice(0, 80) : "";
    m.onBeforeCompile = function (sh, r) { if (typeof prev === "function") prev.call(this, sh, r); Object.keys(U || {}).forEach(k => { sh.uniforms[k] = U[k]; }); if (vs) sh.vertexShader = vs(sh.vertexShader); if (fs) sh.fragmentShader = fs(sh.fragmentShader); };
    m.customProgramCacheKey = () => pk + "|eeg_" + key; m.needsUpdate = true; return m;
  }
  let VC = null;
  function vcol(T, v, out) {
    if (!VC) VC = ["#7f8fc9", "#c98a84", "#ff6b6b", "#c8102e"].map(h => new T.Color(h).convertSRGBToLinear());
    const t = clamp((v + 90) / 120, 0, 1);
    if (t < 0.25) out.copy(VC[0]).lerp(VC[1], t / 0.25); else if (t < 0.6) out.copy(VC[1]).lerp(VC[2], (t - 0.25) / 0.35); else out.copy(VC[2]).lerp(VC[3], (t - 0.6) / 0.4);
    return out;
  }
  function tcCol(T, v, out) { return out.copy(lin(T, COL.tcA)).lerp(_v.c2.copy(lin(T, COL.tcB)), clamp((v + 76) / 18, 0, 1)); }
  function scaleBar(T, len, label, size) { try { if (window.S1K && S1K.scale) return S1K.scale(T, len, label, { size: size || 0.4, th: len * 0.012 }); } catch (e) { /* без линийка */ } return null; }
  function txt(T, s, size, color) { try { if (window.S1K && S1K.text) return S1K.text(T, s, { size, color }); } catch (e) { /* без надпис */ } return null; }
  function lvl(ctx, G, key) { const g = new ctx.T.Group(); g.name = "lv_" + key; G.scene.add(g); ctx.LV[key] = { g, base: 1 }; return g; }
  function orgCredit(ctx, lv) {
    const ids = (ctx.org && ctx.org[lv]) || [], wrap = ctx.G && ctx.G.cv.parentElement; if (!wrap) return;
    if (ids.length && window.ORG && ORG.credit) { try { ORG.credit(wrap, ids); } catch (e) { /* без надпис */ } }
    const cr = wrap.querySelector(".credit3d.org"); if (cr) cr.style.display = ids.length ? "" : "none";
  }
  function orgUse(ctx, lv, id) { ctx.org = ctx.org || {}; const a = ctx.org[lv] = ctx.org[lv] || []; if (a.indexOf(id) < 0) a.push(id); if (ctx.si >= 0 && LVL[ctx.si] === lv) orgCredit(ctx, lv); }
  // мозък (Sketchfab): ориентация по ствола; отпред = +z, лявата хемисфера = +x, горе = +y
  function brainPts(T, root) { const pts = [], v = new T.Vector3(); root.updateMatrixWorld(true); root.traverse(m => { if (!m.isMesh) return; const a = m.geometry.attributes.position, st = Math.max(1, Math.floor(a.count / 3000)); for (let i = 0; i < a.count; i += st) pts.push(v.fromBufferAttribute(a, i).applyMatrix4(m.matrixWorld).clone()); }); return pts; }
  function orientBrain(T, o) {
    const h = new T.Group(); h.add(o); h.rotation.y = 0.888; ORG.fit(h, 1);
    const B = new T.Group(); B.add(h); B.updateMatrixWorld(true);
    let pts = brainPts(T, h), bb = new T.Box3().setFromPoints(pts); const Hh = bb.max.y - bb.min.y;
    let sx = 0, c = 0; pts.forEach(p => { if (p.y < bb.min.y + 0.2 * Hh) { sx += p.x; c++; } }); const xb = c ? sx / c : 0;
    if (xb < (bb.min.x + bb.max.x) / 2) { h.rotation.y += Math.PI; h.position.x = -h.position.x; h.position.z = -h.position.z; }
    const W = new T.Group(); B.rotation.y = Math.PI / 2; W.add(B); W.updateMatrixWorld(true);
    pts = brainPts(T, W); bb = new T.Box3().setFromPoints(pts); const ce = bb.getCenter(new T.Vector3()); B.position.sub(ce); W.updateMatrixWorld(true);
    return W;   // центрирана, дължина (z) ≈ 1
  }
  function brainMarks(T, root, par) {
    par.updateMatrixWorld(true); const inv = new T.Matrix4().copy(par.matrixWorld).invert(), pts = brainPts(T, root).map(p => p.applyMatrix4(inv));
    const bb = new T.Box3().setFromPoints(pts), H = bb.max.y - bb.min.y, Lz = bb.max.z - bb.min.z, W = bb.max.x - bb.min.x, cx = (bb.min.x + bb.max.x) / 2;
    let bx = 0, bz = 0, c = 0; pts.forEach(p => { if (p.y < bb.min.y + 0.1 * H) { bx += p.x; bz += p.z; c++; } }); if (c) { bx /= c; bz /= c; } else { bx = cx; bz = (bb.min.z + bb.max.z) / 2; }
    const th = new T.Vector3(cx + 0.09 * W, bb.min.y + 0.5 * H, bb.min.z + 0.47 * Lz);
    return { bb, H, Lz, W, cx, bs: new T.Vector3(bx, bb.min.y + 0.02 * H, bz), th, pts };
  }
  // шейдър на мозъка: прозрачност по Френел, светене на кората (глобално + петна), срез (задните страни = плътна тъкан)
  function brainPatch(ctx, T, o, U, key) {
    o.traverse(m => { if (!m.isMesh) return; const mt = m.material; mt.transparent = true; mt.side = T.DoubleSide; m.renderOrder = 1.2; if (!ctx.real) { mt.clearcoat = 0; mt.envMapIntensity = 0.35; }
      patch(mt, key, U, null, fs => fs.replace("#include <common>", "#include <common>\nuniform float uOp; uniform float uSec; uniform vec3 uSecC; uniform vec3 uHC; uniform float uGI; uniform vec3 uHP[8]; uniform float uHI[8]; uniform float uHR;")
        .replace("#include <emissivemap_fragment>", "#include <emissivemap_fragment>\n{float hs=uGI; for(int i=0;i<8;i++){float hd=distance(vOP,uHP[i])/uHR; hs+=uHI[i]*exp(-hd*hd);} totalEmissiveRadiance += uHC*hs;}")
        .replace("#include <dithering_fragment>", "#include <dithering_fragment>\n{float fr=pow(1.0-abs(dot(normalize(vNormal),normalize(vViewPosition))),2.0); gl_FragColor.a=mix(uOp,min(0.95,uOp*2.4+0.22),fr);\n if(uSec>0.5 && !gl_FrontFacing){float nn=fract(sin(dot(floor(vOP*60.0),vec3(12.9898,78.233,37.719)))*43758.5453); float n2=fract(sin(dot(floor(vOP*9.0),vec3(41.3,12.9,77.1)))*24634.6); gl_FragColor=vec4(uSecC*(0.8+0.1*nn+0.12*n2),1.0);} }")); });
  }
  function brainU(T, op) { const U = { uOp: { value: op }, uSec: { value: 0 }, uSecC: { value: lin(T, 0xa88892) }, uHC: { value: lin(T, COL.ctx) }, uGI: { value: 0 }, uHP: { value: [] }, uHI: { value: new Float32Array(8) }, uHR: { value: 0.05 } }; for (let i = 0; i < 8; i++) U.uHP.value.push(new T.Vector3(0, 1e3, 0)); return U; }

  // =====================================================================================
  // НИВО 1: ПАЦИЕНТ В ЛЕГЛОТО (1 ед. = 1/3 m; лице нагоре (+y), главата към −z, лявата страна = +x)
  // =====================================================================================
  const BS = 3, FLEX = 0.2, PIV = [0.6, -0.03], YCUT = 0.588;
  // 10–20: [име, θ от темето (°), азимут от челото към лявото ухо (°)]
  const E1020 = [["Fp1", 72, 18], ["Fp2", 72, -18], ["F7", 72, 54], ["F8", 72, -54], ["F3", 50, 40], ["F4", 50, -40], ["Fz", 36, 0], ["T3", 72, 90], ["T4", 72, -90], ["C3", 36, 90], ["C4", 36, -90],
    ["Cz", 0, 0], ["T5", 72, 126], ["T6", 72, -126], ["P3", 50, 140], ["P4", 50, -140], ["Pz", 36, 180], ["O1", 72, 162], ["O2", 72, -162], ["A1", 100, 92], ["A2", 100, -92]];
  const NE = E1020.length;
  // пространствено тегло по стадий (α тилно, δ челно, вретена централно, абсанс генерализиран)
  function eW(name, kind) {
    const c = name[0], o = c === "O" ? 1 : c === "P" ? 0.75 : c === "T" ? 0.55 : c === "C" ? 0.45 : c === "A" ? 0.15 : 0.3;
    if (kind === 0) return o; if (kind === 1) return 0.45 + 0.1 * (c === "F" ? 1 : 0); if (kind === 2) return c === "F" ? 1 : c === "C" ? 0.85 : c === "A" ? 0.2 : 0.65;
    if (kind === 3) return c === "C" ? 1 : c === "F" || c === "P" ? 0.7 : c === "A" ? 0.15 : 0.5; return c === "F" ? 1 : c === "A" ? 0.3 : c === "C" ? 0.95 : 0.8;
  }
  function buildBody(ctx, T, G) {
    const g = lvl(ctx, G, "body"), real = ctx.real, R = new T.Group(); R.rotation.x = -Math.PI / 2; R.scale.setScalar(BS); R.position.set(0, 0.14 * BS + 0.015, 0); g.add(R); ctx.bR = R;
    // легло: дюшек, рамка, крака, възглавница; под — мека сянка
    const MT = 0, bw = 1.15 * BS * 0.5 * 2, bl = 2.05 * BS, z0 = -2.95, zc = z0 + bl / 2;
    const rr = (w, h, r) => { const s = new T.Shape(), x = -w / 2, y = -h / 2; s.moveTo(x + r, y); s.lineTo(x + w - r, y); s.quadraticCurveTo(x + w, y, x + w, y + r); s.lineTo(x + w, y + h - r); s.quadraticCurveTo(x + w, y + h, x + w - r, y + h); s.lineTo(x + r, y + h); s.quadraticCurveTo(x, y + h, x, y + h - r); s.lineTo(x, y + r); s.quadraticCurveTo(x, y, x + r, y); return s; };
    const fab = physMat(T, 0x5c636b, { roughness: 0.92, clearcoat: 0 }, real), frm = physMat(T, 0x9aa1a8, { roughness: 0.35, metalness: 0.75 }, real), dk = physMat(T, 0x495057, { roughness: 0.6 }, real);
    const mat = new T.Mesh(new T.ExtrudeGeometry(rr(bw, bl, 0.16), { depth: 0.48, bevelEnabled: true, bevelThickness: 0.06, bevelSize: 0.06, bevelSegments: 4, curveSegments: 8 }), fab);
    mat.rotation.x = -Math.PI / 2; mat.position.set(0, MT - 0.54, zc); g.add(mat);
    const base = new T.Mesh(new T.BoxGeometry(bw + 0.1, 0.16, bl + 0.1), dk); base.position.set(0, MT - 0.68, zc); g.add(base);
    const lgG = new T.CylinderGeometry(0.05, 0.045, 1.0, 14); [[-1, -1], [1, -1], [-1, 1], [1, 1]].forEach(([sx, sz]) => { const l = new T.Mesh(lgG, frm); l.position.set(sx * (bw / 2 - 0.08), MT - 1.26, zc + sz * (bl / 2 - 0.1)); g.add(l); });
    const hb = new T.Mesh(new T.ExtrudeGeometry(rr(bw + 0.1, 1.1, 0.12), { depth: 0.07, bevelEnabled: true, bevelThickness: 0.02, bevelSize: 0.02, bevelSegments: 2 }), dk); hb.position.set(0, MT - 0.42, z0 - 0.12); g.add(hb);
    const pil = new T.Mesh(lumpy(T, 1, 0, 0, 0, 3, 0.95, 0.17, 0.56, 0.04, 28), physMat(T, 0x6c737c, { roughness: 0.95, clearcoat: 0 }, real)); pil.position.set(0, MT + 0.12, -2.35); g.add(pil); ctx.pil = pil;
    const flo = new T.Mesh(new T.CircleGeometry(7, 48), new T.MeshBasicMaterial({ map: canvasTex(T, 256, 256, (c, w, h) => { const gr = c.createRadialGradient(w / 2, h / 2, 4, w / 2, h / 2, w / 2); gr.addColorStop(0, "rgba(10,11,13,0.75)"); gr.addColorStop(0.55, "rgba(14,15,18,0.35)"); gr.addColorStop(1, "rgba(20,21,24,0)"); c.fillStyle = gr; c.fillRect(0, 0, w, h); }), transparent: true, depthWrite: false }));
    flo.rotation.x = -Math.PI / 2; flo.position.set(0, MT - 1.76, zc - 0.5); g.add(flo);
    ctx.yMat = MT;
    buildMonitor(ctx, T, g);
    const hd = window.ORG && ORG.warm ? ORG.warm("eeg_head").then(gl => { let m = null; gl.scene.traverse(o => { if (o.isMesh && !m) m = o; }); return m; }) : Promise.reject(new Error("ORG"));
    Promise.all([ld(ctx, T, "m/patient_supine.txt"), hd]).then(([gm, hm]) => { if (ctx.dead || !gm || !hm) return; onBody(ctx, T, gm, hm); orgUse(ctx, "body", "eeg_head"); }).catch(e => { if (!ctx.dead) console.warn("eeg-3d: body", e && e.message); });
  }
  function onBody(ctx, T, g, hm) {
    if (ctx.dead) return; const R = ctx.bR, real = ctx.real, BP = g.attributes.position.array, bn = BP.length / 3, V = (x, y, z) => new T.Vector3(x, y, z);
    // глава: текстуриран модел (design/tools/eeg_head.py), вече в координатите на тялото; ориентирите са записани във файла
    const hg = hm.geometry, P = hg.attributes.position.array, NR = hg.attributes.normal.array, n = P.length / 3, LM = hm.userData || {};
    let top = LM.top; if (!(top > 0)) { top = -9; for (let i = 0; i < n; i++) if (P[3 * i + 1] > top) top = P[3 * i + 1]; }
    const zB = LM.zB != null ? LM.zB : -0.053, zF = LM.zF != null ? LM.zF : 0.146, C = V(0, top - 0.115, (zB + zF) / 2 - 0.004);
    // точки по скалпа: лъч от центъра на главата, най-далечният връх в конус 5°; нормалата е тази на върха
    const hv = []; for (let i = 0; i < n; i++) { const y = P[3 * i + 1], z = P[3 * i + 2], x = P[3 * i]; if (y > top - 0.27 && Math.abs(x) < 0.12 && z > zB - 0.03) hv.push(i); }
    const onScalp = (th, az, out) => { const t = th * Math.PI / 180, a = az * Math.PI / 180, d = V(Math.sin(t) * Math.sin(a), Math.cos(t), Math.sin(t) * Math.cos(a)); let best = -1, bd = -1;
      for (let lim of [0.996, 0.985, 0.95]) { for (const i of hv) { const dx = P[3 * i] - C.x, dy = P[3 * i + 1] - C.y, dz = P[3 * i + 2] - C.z, L0 = Math.hypot(dx, dy, dz) || 1, cs = (dx * d.x + dy * d.y + dz * d.z) / L0; if (cs > lim && L0 > bd) { bd = L0; best = i; } } if (best >= 0) break; }
      const p = best >= 0 ? V(P[3 * best], P[3 * best + 1], P[3 * best + 2]) : C.clone().addScaledVector(d, 0.1); if (best >= 0) out.set(NR[3 * best], NR[3 * best + 1], NR[3 * best + 2]).add(d).normalize(); else out.copy(d); return p; };
    // най-близкият връх от кожата до дадена точка (за електродите по лицето)
    const snap = q => { let b = 0, bd = 9; for (let i = 0; i < n; i++) { const dx = P[3 * i] - q.x, dy = P[3 * i + 1] - q.y, dz = P[3 * i + 2] - q.z, dd = dx * dx + dy * dy + dz * dz; if (dd < bd) { bd = dd; b = i; } } const nn = V(NR[3 * b], NR[3 * b + 1], NR[3 * b + 2]).normalize(); return [V(P[3 * b], P[3 * b + 1], P[3 * b + 2]).addScaledVector(nn, 0.0025), nn]; };
    const EP = [], EN0 = [];
    E1020.forEach(e => { const nn = V(0, 1, 0), p = onScalp(e[1], e[2], nn); EP.push(p.addScaledVector(nn, 0.003)); EN0.push(nn); });
    const eyes = (LM.eyes || [[0.033, top - 0.124, zF - 0.019], [-0.033, top - 0.124, zF - 0.019]]).map(e => V(e[0], e[1], e[2])), yE = eyes[0].y, eyeZ = eyes[0].z;
    const chin = LM.chin ? V(LM.chin[0], LM.chin[1], LM.chin[2]) : V(0, top - 0.2, zF - 0.008);
    // тяло: главата и шията на манекена се махат (новата шия ги обхваща); над одеялото се вижда болнична риза
    if (g.index) { const ia = g.index.array, kp = []; for (let k = 0; k < ia.length; k += 3) { const a = ia[k], b = ia[k + 1], c = ia[k + 2]; if (BP[3 * a + 1] > YCUT || BP[3 * b + 1] > YCUT || BP[3 * c + 1] > YCUT) continue; kp.push(a, b, c); } g.setIndex(kp); }
    g.computeVertexNormals(); g.computeBoundingSphere();
    const gown = physMat(T, COL.gown, { roughness: 0.94, clearcoat: 0 }, real), bodyM = new T.Mesh(g, gown); R.add(bodyM);
    const HG = new T.Group(); HG.position.set(0, PIV[0], PIV[1]); HG.rotation.x = FLEX; const HI = new T.Group(); HI.position.set(0, -PIV[0], -PIV[1]); HG.add(HI); R.add(HG); ctx.bHI = HI;
    // възглавницата се наглася под тила (най-ниската точка на главата след сгъването)
    { let lo = 9, ly = 0; const c = Math.cos(FLEX), s = Math.sin(FLEX); for (let i = 0; i < n; i++) { const y = P[3 * i + 1]; if (y < top - 0.2) continue; const dy = y - PIV[0], dz = P[3 * i + 2] - PIV[1], z2 = PIV[1] + dy * s + dz * c; if (z2 < lo) { lo = z2; ly = PIV[0] + dy * c - dz * s; } }
      if (ctx.pil) ctx.pil.position.set(0, R.position.y + BS * lo - 0.17 * 0.72, -BS * ly - 0.12); }
    // кожа: текстура + прозрачност по Френел над темето (мозъкът се вижда), карта на потенциала по скалпа, светене на брадичката (ЕМГ)
    const U = ctx.skinU = { uOp: { value: 0.3 }, uEP: { value: EP.map(p => p.clone()) }, uEV: { value: new Float32Array(NE) }, uER: { value: 0.0016 }, uEC: { value: 0.0 },
      uCP: { value: V(0, 0, 0) }, uCI: { value: 0 }, uHCn: { value: C.clone() }, uHUp: { value: V(0, 1, 0) }, uHFr: { value: V(0, 0, 1) }, uCC: { value: lin(T, COL.chin) }, uPC: { value: lin(T, COL.pos) }, uNC: { value: lin(T, COL.neg) } };
    const pre = new T.Mesh(hg, new T.MeshBasicMaterial({ colorWrite: false, depthWrite: true, transparent: true, polygonOffset: true, polygonOffsetFactor: 1, polygonOffsetUnits: 2 })); pre.renderOrder = 2.5; HI.add(pre);
    const tx = hm.material || {}, nsc = new T.Vector2(0.75, 0.75);
    const smat = real ? new T.MeshPhysicalMaterial({ map: tx.map || null, normalMap: tx.normalMap || null, normalScale: nsc, roughness: 0.6, clearcoat: ctx.low ? 0 : 0.08, clearcoatRoughness: 0.55, envMapIntensity: 0.45, transparent: true, depthWrite: true })
      : new T.MeshStandardMaterial({ map: tx.map || null, roughness: 0.8, envMapIntensity: 0.2, transparent: true, depthWrite: true });
    if (!tx.map) smat.color.copy(lin(T, COL.skin));
    patch(smat, "skin", U, vs => vs.replace("#include <common>", "#include <common>\nvarying vec3 vSP;").replace("#include <begin_vertex>", "#include <begin_vertex>\nvSP=position;"),
      fs => fs.replace("#include <common>", "#include <common>\nvarying vec3 vSP; uniform float uOp; uniform vec3 uEP[" + NE + "]; uniform float uEV[" + NE + "]; uniform float uER; uniform float uEC; uniform vec3 uCP; uniform float uCI; uniform vec3 uCC; uniform vec3 uPC; uniform vec3 uNC; uniform vec3 uHCn; uniform vec3 uHUp; uniform vec3 uHFr;")
        .replace("#include <emissivemap_fragment>", "#include <emissivemap_fragment>\n{float s=0.0,w=0.0; for(int i=0;i<" + NE + ";i++){vec3 d=vSP-uEP[i]; float g=exp(-dot(d,d)/uER); s+=uEV[i]*g; w+=g;} float v=s/max(w,0.35)*smoothstep(0.02,0.4,w)*uEC; totalEmissiveRadiance += (v>0.0?uPC:uNC)*abs(v);\n vec3 dc=vSP-uCP; totalEmissiveRadiance += uCC*uCI*exp(-dot(dc,dc)/0.0005);}")
        .replace("#include <dithering_fragment>", "#include <dithering_fragment>\n{float fr=pow(1.0-abs(dot(normalize(vNormal),normalize(vViewPosition))),1.7);vec3 hd=vSP-uHCn; float cr=smoothstep(-0.005,0.03,dot(hd,uHUp)-0.35*max(dot(hd,uHFr),0.0))*(1.0-smoothstep(0.15,0.17,length(hd))); gl_FragColor.a=mix(1.0,mix(uOp,0.97,fr*step(uOp,0.99)),cr);}"));
    smat.depthFunc = T.LessEqualDepth; const skin = new T.Mesh(hg, smat); skin.renderOrder = 3; HI.add(skin); ctx.skin = skin;
    // одеяло: височинна карта по тялото (от гърдите надолу), висящи краища
    { const NX = ctx.low ? 34 : 48, NZ = ctx.low ? 46 : 64, x0 = -0.7, x1 = 0.7, yA = 0.43, yB = -0.98, hm = new Float32Array(NX * NZ).fill(-1), half = 0.615;
      for (let i = 0; i < bn; i++) { const x = BP[3 * i], y = BP[3 * i + 1], z = BP[3 * i + 2]; if (y > yA + 0.04 || y < yB) continue; const ix = Math.round((x - x0) / (x1 - x0) * (NX - 1)), iz = Math.round((yA - y) / (yA - yB) * (NZ - 1)); if (ix < 0 || ix >= NX || iz < 0 || iz >= NZ) continue; const k = iz * NX + ix; if (z > hm[k]) hm[k] = z; }
      const h2 = new Float32Array(NX * NZ); for (let it = 0; it < 3; it++) { for (let iz = 0; iz < NZ; iz++) for (let ix = 0; ix < NX; ix++) { let s = 0, c = 0; for (let a = -2; a <= 2; a++) for (let b = -2; b <= 2; b++) { const X = ix + a, Z = iz + b; if (X < 0 || X >= NX || Z < 0 || Z >= NZ) continue; s += Math.max(hm[Z * NX + X], -0.12); c++; } h2[iz * NX + ix] = Math.max(hm[iz * NX + ix], s / c); } hm.set(h2); }
      const geo = new T.PlaneGeometry(1, 1, NX - 1, NZ - 1), pp = geo.attributes.position;
      for (let iz = 0; iz < NZ; iz++) for (let ix = 0; ix < NX; ix++) { const k = iz * NX + ix, xm = x0 + (x1 - x0) * ix / (NX - 1), ym = yA - (yA - yB) * iz / (NZ - 1); let h = Math.max(hm[k] + 0.025, -0.13), xx = xm;
        if (Math.abs(xm) > half - 0.02) { const o = Math.abs(xm) - (half - 0.02); xx = Math.sign(xm) * (half - 0.02 + Math.min(o, 0.02)); h = -0.13 - o * 1.6; }
        const e = iz < 3 ? (3 - iz) * 0.004 : 0; pp.setXYZ(k, xx, ym, h - e); }
      geo.computeVertexNormals(); const bl = new T.Mesh(geo, physMat(T, 0x4a5563, { roughness: 0.96, clearcoat: 0, side: T.DoubleSide }, real)); bl.renderOrder = 3.2; R.add(bl); }
    // мозък в черепа + таламус (абсанс)
    ctx.hBU = brainU(T, 0.9);
    if (window.ORG && ORG.load) ORG.load("brain", { clearcoat: 0.3, tint: [0.9, 0.86, 0.9], deepen: -0.45 }).then(o => { if (ctx.dead) { o.userData.dispose(); return; } ctx.brD = o.userData.dispose;
      const W = orientBrain(T, o), Lb = clamp(0.8 * (zF - zB), 0.14, 0.18); W.scale.setScalar(Lb); W.position.set(0, top - 0.014 - Lb * 0.36, (zB + zF) / 2 - 0.004); HI.add(W); W.updateMatrixWorld(true);
      brainPatch(ctx, T, o, ctx.hBU, "hb"); orgUse(ctx, "body", "brain"); ctx.hBrain = W;
      const mk = brainMarks(T, W, HI), tg = new T.Group(); HI.add(tg); ctx.hTh = tg; ctx.hThM = physMat(T, COL.tcA, { roughness: 0.45, emissive: lin(T, COL.tcB), emissiveIntensity: 0.1 }, real);
      [1, -1].forEach(sx => { const m = new T.Mesh(lumpy(T, 1, 0, 0, 0, 5 + sx, 0.0075, 0.0085, 0.0145, 0.08, 18), ctx.hThM); m.position.set(mk.cx + sx * (mk.th.x - mk.cx), mk.th.y, mk.th.z); m.renderOrder = 1.1; tg.add(m); });
      ctx.hThP = V(mk.th.x, mk.th.y, mk.th.z); ctx.hEthP = pool(T, HI, new T.SphereGeometry(0.0016, 8, 6), physMat(T, COL.eth, { roughness: 0.5 }, real), 24, 4); }).catch(() => {});
    // електроди (сребърни чашки) + ореол в цвета на потенциала; кабели към снопа зад темето
    const eg = new T.CylinderGeometry(0.0062, 0.0068, 0.0032, ctx.low ? 14 : 20), em = physMat(T, COL.elec, { roughness: 0.28, metalness: 0.85 }, real);
    const NX2 = NE + 4, EI = new T.InstancedMesh(eg, em, NX2), q = new T.Quaternion(), up = V(0, 1, 0), M4 = new T.Matrix4(), one = V(1, 1, 1);
    // ЕОГ (2, до външните ъгли на очите: едната над, другата под нивото им) и ЕМГ (2, под брадичката)
    const extra = [snap(V(0.052, yE - 0.011, eyeZ - 0.02)), snap(V(-0.052, yE + 0.011, eyeZ - 0.02)), snap(V(0.015, chin.y - 0.02, chin.z - 0.024)), snap(V(-0.015, chin.y - 0.02, chin.z - 0.024))];
    const ALL = EP.map((p, i) => [p, EN0[i]]).concat(extra);
    ALL.forEach(([p, nn], i) => { q.setFromUnitVectors(up, nn); M4.compose(p, q, one); EI.setMatrixAt(i, M4); }); EI.renderOrder = 3.5; HI.add(EI);
    ctx.eHalo = pool(T, HI, new T.CircleGeometry(1, 24), glowMat(T, 0xffffff, 0.55), NE, 3.6); ctx.eHalo.m.material.color.set(0xffffff);
    for (let i = 0; i < NE; i++) ctx.eHalo.m.setColorAt(i, lin(T, COL.pos)); ctx.eQ = ALL.slice(0, NE).map(([p, nn]) => { const qq = new T.Quaternion().setFromUnitVectors(V(0, 0, 1), nn); return { p: p.clone().addScaledVector(nn, 0.0022), q: qq }; });
    const bun = V(0, top - 0.035, zB - 0.06), wires = ALL.map(([p, nn]) => tube(T, [p.clone(), p.clone().addScaledVector(nn, 0.025), bun.clone().lerp(p, 0.35).addScaledVector(nn, 0.03), bun], 0.0011, ctx.low ? 12 : 18, 4));
    const wm = new T.Mesh(merge(T, wires), physMat(T, COL.wire, { roughness: 0.4, transparent: true, opacity: 0.85 }, real)); wm.renderOrder = 3.4; HI.add(wm);
    // линия назион–инион (по средата на скалпа)
    { const ln = []; for (let k = 0; k <= 20; k++) { const th = -90 + 9 * k, nn = V(0, 1, 0), p = onScalp(Math.abs(th), th < 0 ? 0 : 180, nn); ln.push(p.addScaledVector(nn, 0.0015)); }
      const lm = new T.Mesh(tube(T, ln, 0.0009, 60, 4), new T.MeshBasicMaterial({ color: lin(T, COL.elec), transparent: true, opacity: 0.55, depthWrite: false })); lm.renderOrder = 3.45; HI.add(lm); ctx.nLine = lm; ctx.nMid = ln[7].clone(); }
    // очи: клепачите са затворени в самия модел; „издутината“ на роговицата под клепача се мести със сакадите (ЕОГ)
    ctx.eyeM = physMat(T, COL.lid, { roughness: 0.62, emissive: lin(T, COL.eye), emissiveIntensity: 0.25 }, real);
    ctx.eyes = eyes.map(p => { const c = new T.Mesh(new T.SphereGeometry(0.0046, 16, 12), ctx.eyeM); c.renderOrder = 3.31; HI.add(c); return { p: p.clone().add(V(0, 0, -0.0029)), c }; });
    U.uCP.value.copy(chin).add(V(0, -0.012, -0.016));
    // котви за етикети (в рамката HI)
    const ix = nm => E1020.findIndex(e => e[0] === nm);
    ctx.bA = { fp1: EP[ix("Fp1")].clone().addScaledVector(EN0[ix("Fp1")], 0.02), cz: EP[ix("Cz")].clone().addScaledVector(EN0[ix("Cz")], 0.02), o12: EP[ix("O1")].clone().lerp(EP[ix("O2")], 0.5).addScaledVector(EN0[ix("O1")], 0.02),
      ni: ctx.nMid.clone().add(V(0.01, 0.012, 0)), eog: extra[0][0].clone().add(V(0.02, 0, 0.01)), emg: chin.clone().add(V(0, -0.03, 0.0)), th: ctx.hThP ? ctx.hThP.clone() : C.clone(), c: C.clone() };
    { R.updateMatrixWorld(true); const gL = R.parent, bw = gL.worldToLocal(HI.localToWorld(bun.clone())), aw = gL.worldToLocal(ctx.ampBox.localToWorld(V(0, 0, 0))), m1 = bw.clone().lerp(aw, 0.35).add(V(0, -0.35, 0)), m2 = bw.clone().lerp(aw, 0.75).add(V(0, -0.5, 0));
      const cb = new T.Mesh(tube(T, [bw, bw.clone().add(V(0, -0.12, -0.25)), m1, m2, aw], 0.03, 40, 8), physMat(T, 0x343a40, { roughness: 0.5 }, real)); gL.add(cb); }
    ctx.bun = bun; ctx.bReady = true; if (ctx.msg) { ctx.msg.remove(); ctx.msg = null; }
  }
  // монитор до леглото: живи следи (ЕЕГ, ЕОГ, ЕМГ) и хипнограма
  const NTR = 200;
  function buildMonitor(ctx, T, g) {
    const real = ctx.real, M = new T.Group(); M.position.set(-1.75, 1.0, -3.3); M.rotation.set(-0.16, 1.05, 0, "YXZ"); g.add(M); ctx.mon = M;
    const dk = physMat(T, 0x25282d, { roughness: 0.45, metalness: 0.3 }, real), frm = physMat(T, 0x9aa1a8, { roughness: 0.35, metalness: 0.75 }, real);
    const box = new T.Mesh(new T.BoxGeometry(1.7, 1.12, 0.08), dk); M.add(box);
    const W = 1.6, H = 1.02, tx = canvasTex(T, 640, 408, () => {}); ctx.hTex = tx;
    const scr = new T.Mesh(new T.PlaneGeometry(W, H), new T.MeshBasicMaterial({ map: tx, toneMapped: false })); scr.position.z = 0.041; M.add(scr);
    const pole = new T.Mesh(new T.CylinderGeometry(0.035, 0.035, 2.2, 12), frm); pole.position.set(0, -1.66, -0.1); pole.rotation.x = 0.12; M.add(pole);
    const ft = new T.Mesh(new T.CylinderGeometry(0.4, 0.45, 0.05, 28), dk); ft.position.set(-1.75 - 0.09, -1.74, -3.3 - 0.05); g.add(ft);
    const amp = new T.Mesh(new T.BoxGeometry(0.5, 0.22, 0.34), dk); amp.position.set(0, -0.95, 0.12); M.add(amp); ctx.ampBox = amp;
    // следи: 3 линии в горната половина
    ctx.tr = [COL.elec, COL.eye, COL.chin].map((c, k) => { const a = new Float32Array(NTR * 3), gg = new T.BufferGeometry(); for (let i = 0; i < NTR; i++) { a[3 * i] = -0.62 + 1.36 * i / (NTR - 1); a[3 * i + 1] = 0.36 - 0.15 * k; a[3 * i + 2] = 0.046; }
      gg.setAttribute("position", new T.BufferAttribute(a, 3)); const l = new T.Line(gg, new T.LineBasicMaterial({ color: lin(T, c), toneMapped: false })); M.add(l); return { a, gg, buf: new Float32Array(NTR), y0: 0.36 - 0.15 * k }; });
    ctx.trK = 0; ctx.trAcc = 0;
    ctx.hMark = new T.Mesh(new T.SphereGeometry(0.03, 14, 10), new T.MeshBasicMaterial({ color: lin(T, COL.mark), toneMapped: false })); ctx.hMark.position.z = 0.05; M.add(ctx.hMark);
    ctx.hRec = new Int8Array(240).fill(-1); ctx.hDirty = true; ctx.hT = 0; ctx.hLastTn = -1;
  }
  const HROW = [0, 2, 3, 4, 1, 0]; // stg → ред (W, REM, N1, N2, N3)
  const HX0 = -0.62, HX1 = 0.74, HY0 = -0.06, HY1 = -0.44;
  function drawHyp(ctx) {
    const t = ctx.hTex, c = t.userData.cv.getContext("2d"), w = 640, h = 408, px = x => (x / 1.6 + 0.5) * w, py = y => (0.5 - y / 1.02) * h;
    c.fillStyle = "#14161a"; c.fillRect(0, 0, w, h); c.strokeStyle = "rgba(173,181,189,0.12)"; c.lineWidth = 1;
    for (let k = 0; k <= 8; k++) { const x = px(HX0 + (HX1 - HX0) * k / 8); c.beginPath(); c.moveTo(x, py(HY0) - 4); c.lineTo(x, py(HY1) + 4); c.stroke(); }
    c.font = "600 17px Commissioner, system-ui, sans-serif"; c.fillStyle = "#adb5bd"; c.textBaseline = "middle";
    [TT(LB.eeg), TT(LB.eog), TT(L("ЕМГ", "EMG"))].forEach((s, k) => c.fillText(s, 10, py(0.36 - 0.15 * k)));
    ["W", "REM", "N1", "N2", "N3"].forEach((s, k) => c.fillText(s, 10, py(HY0 + (HY1 - HY0) * k / 4)));
    c.fillText("0 h", px(HX0) - 8, py(HY1) + 22); c.fillText("8 h", px(HX1) - 20, py(HY1) + 22);
    c.strokeStyle = "#adb5bd"; c.lineWidth = 3; c.beginPath(); let on = false;
    for (let b = 0; b < 240; b++) { const r = ctx.hRec[b]; if (r < 0) { on = false; continue; } const x = px(HX0 + (HX1 - HX0) * b / 240), y = py(HY0 + (HY1 - HY0) * r / 4); if (!on) { c.moveTo(x, y); on = true; } else c.lineTo(x, y); c.lineTo(px(HX0 + (HX1 - HX0) * (b + 1) / 240), y); }
    c.stroke(); t.needsUpdate = true;
  }
  function updBody(ctx, V, dt, t, i) {
    const U = ctx.skinU, head = i === 0 || i === 6; if (!U) return;
    const sk = ctx.skin; U.uOp.value += ((head ? 0.3 : 1) - U.uOp.value) * Math.min(1, dt * 3); if (sk) sk.material.depthWrite = true;
    if (ctx.hBrain) ctx.hBrain.visible = U.uOp.value < 0.95; if (ctx.hTh) ctx.hTh.visible = head && U.uOp.value < 0.95;
    // потенциали на електродите: фаза на ритъма × пространствено тегло; при абсанс — синхронно навсякъде
    const kind = V.zz > 0.4 ? 4 : V.stg === 2 && V.spn > 0.3 ? 3 : V.stg >= 2 && V.stg <= 3 ? 2 : V.act > 0.5 || V.stg === 4 ? 1 : 0, an = clamp(V.amp / 250, 0.04, 1), lag = (1 - V.syn) * 0.9;
    const hq = ctx.eHalo; let o12 = 0;
    for (let k = 0; k < NE; k++) { const e = E1020[k], wv = Math.sin(ctx.ph - lag * (e[1] * Math.cos(e[2] * Math.PI / 180)) / 72), w = V.zz > 0.4 ? V.wave : (1 - V.zz) * wv + V.zz * V.wave, v = -w * eW(e[0], kind) * an;
      ctx.eV[k] += (v - ctx.eV[k]) * Math.min(1, dt * 20); U.uEV.value[k] = ctx.eV[k]; if (e[0] === "O1") o12 = ctx.eV[k];
      if (ctx.eQ) { const Q = ctx.eQ[k], a = Math.abs(ctx.eV[k]); hq.m.setColorAt(hq.k, ctx.eV[k] > 0 ? ctx.cPos : ctx.cNeg); put(hq, Q.p, 0.006 + 0.012 * a, Q.q); } }
    endP(hq); if (hq.m.instanceColor) hq.m.instanceColor.needsUpdate = true; U.uEC.value = head ? 1.6 : 1.0;
    if (ctx.nLine) ctx.nLine.visible = i === 0;
    // ЕМГ на брадичката, очи (ЕОГ)
    U.uCI.value = (i === 5 ? 1.4 : 0.6) * clamp(V.emg / 100, 0, 1.2) * (0.75 + 0.25 * Math.abs(Math.sin(t * 37) * Math.sin(t * 23)));
    if (ctx.eyes) { const a = clamp(V.eye, -35, 35) * Math.PI / 180; ctx.eyes.forEach(E => { E.c.position.set(E.p.x + Math.sin(a) * 0.0075, E.p.y, E.p.z - (1 - Math.cos(a)) * 0.006); }); ctx.eyeM.emissiveIntensity = 0.15 + 0.6 * clamp(Math.abs(V.eye) / 15, 0, 1) * (i === 5 ? 1 : 0.4); }
    // таламус в главата (абсанс) и етосуксимид
    if (ctx.hThM) { tcCol(ctx.T, V.Vtc, ctx.hThM.color); ctx.hThM.emissiveIntensity = 0.1 + 0.9 * V.zz * Math.max(0, V.wave); }
    if (ctx.hBU) ctx.hBU.uGI.value = (head ? 0.5 : 0) * V.zz * Math.max(0, V.wave) + (head ? 0.04 : 0);
    if (ctx.hEthP && ctx.hThP) { const ne = head ? Math.round(18 * clamp(V.eth / 80, 0, 1)) : 0, v = _v[1]; for (let k = 0; k < ne; k++) { const a = k * 2.399 + t * 0.4, r = 0.012 + 0.006 * Math.sin(k * 1.7 + t), s = k % 2 ? 1 : -1; v.set(ctx.hThP.x * s + r * Math.cos(a) * 0.6, ctx.hThP.y + r * Math.sin(a) * 0.7, ctx.hThP.z + 0.008 * Math.sin(a * 1.3)); if (s < 0) v.x = ctx.bA.c.x * 2 - ctx.hThP.x + r * Math.cos(a) * 0.6; put(ctx.hEthP, v, 1); } endP(ctx.hEthP); }
    // монитор: следи от eeg, eye, emgv (вземани всеки кадър), хипнограма
    ctx.trAcc += dt; if (ctx.trAcc > 1 / 45) { ctx.trAcc = 0; const k = ctx.trK = (ctx.trK + 1) % NTR; ctx.tr[0].buf[k] = V.eeg / 160; ctx.tr[1].buf[k] = V.eye / 40; ctx.tr[2].buf[k] = V.emgv / 50;
      for (let j = 0; j < 3; j++) { const Tr = ctx.tr[j]; for (let m = 0; m < NTR; m++) Tr.a[3 * m + 1] = Tr.y0 + 0.065 * clamp(Tr.buf[(k + 1 + m) % NTR], -1.3, 1.3); Tr.gg.attributes.position.needsUpdate = true; } }
    if (V.tn >= 0 && V.hyp >= 0) { if (V.tn < ctx.hLastTn - 1) { ctx.hRec.fill(-1); ctx.hDirty = true; } const b = Math.min(239, Math.floor(V.tn / 2)); const hr = HROW[clamp(Math.round(V.hyp), 0, 4)]; if (ctx.hRec[b] !== hr) { ctx.hRec[b] = hr; ctx.hDirty = true; } ctx.hLastTn = V.tn; }
    ctx.hT += dt; if (ctx.hDirty && ctx.hT > 0.4) { ctx.hT = 0; ctx.hDirty = false; drawHyp(ctx); }
    const row = V.tn >= 0 && V.hyp >= 0 ? HROW[V.hyp] : HROW[clamp(Math.round(V.stg), 0, 5)], xm = V.tn >= 0 ? HX0 + (HX1 - HX0) * clamp(V.tn / 480, 0, 1) : HX1;
    ctx.hMark.position.set(xm, HY0 + (HY1 - HY0) * row / 4, 0.05);
    void o12;
  }

  // =====================================================================================
  // НИВО 2: КОЛОНА НА КОРАТА (1 ед. = 0,1 mm; повърхността (пиа) горе, y = +12,5; бяло вещество долу)
  // =====================================================================================
  const CW = 30, CH = 25, CD = 9, CY = 12.5, LAY = [0, 0.1, 0.45, 0.55, 0.8, 1];
  function layTex(T) {
    return canvasTex(T, 256, 512, (c, w, h) => {
      const gr = c.createLinearGradient(0, 0, 0, h); gr.addColorStop(0, "#8f6c77"); gr.addColorStop(0.1, "#86636e"); gr.addColorStop(0.8, "#7d5c67"); gr.addColorStop(0.86, "#a8919a"); gr.addColorStop(1, "#b39ca4");
      c.fillStyle = gr; c.fillRect(0, 0, w, h); const R0 = RNG(7), dens = [6, 60, 26, 70, 18, 34], sz = [1.2, 1.5, 2.4, 1.4, 3.6, 2.0];
      for (let L0 = 0; L0 < 5; L0++) { const y0 = LAY[L0] * h * 0.86, y1 = LAY[L0 + 1] * h * 0.86, nn = dens[L0 + (L0 > 1 ? 1 : 0)] * (y1 - y0) / 18; for (let k = 0; k < nn; k++) { const x = R0() * w, y = y0 + R0() * (y1 - y0), r = sz[L0 + (L0 > 1 ? 1 : 0)] * (0.6 + 0.8 * R0()); c.fillStyle = `rgba(74,44,56,${0.35 + 0.35 * R0()})`; c.beginPath(); if (L0 === 3 && R0() < 0.5) { c.moveTo(x, y - r * 1.8); c.lineTo(x + r, y + r); c.lineTo(x - r, y + r); } else c.arc(x, y, r, 0, TAU); c.fill(); } }
      c.strokeStyle = "rgba(60,36,46,0.25)"; for (let k = 0; k < 40; k++) { const x = R0() * w; c.lineWidth = 0.6; c.beginPath(); c.moveTo(x, h * 0.1); c.lineTo(x + (R0() - 0.5) * 6, h * 0.8); c.stroke(); }
    });
  }
  function pyrSch(T, s, R0) { // схематична пирамидна сома и базални дендрити (Опростен и докато моделът се зарежда)
    const parts = [lumpy(T, 1, 0, 0, 0, R0() * 9, 0.26 * s, 0.4 * s, 0.26 * s, 0.08, 14)];
    for (let k = 0; k < 5; k++) { const a = k / 5 * TAU + R0(), L0 = (1.2 + 0.8 * R0()) * s; parts.push(taper(T, [[0, -0.1 * s, 0], [Math.cos(a) * L0 * 0.45, -0.35 * L0, Math.sin(a) * L0 * 0.45], [Math.cos(a) * L0, -0.55 * L0 - 0.3 * R0(), Math.sin(a) * L0]], 0.07 * s, 0.025 * s, 10, 5)); }
    return merge(T, parts);
  }
  function buildCtx(ctx, T, G) {
    const g = lvl(ctx, G, "ctx"), real = ctx.real, lo = ctx.low, R0 = RNG(31), yOf = f => CY - CH * f;
    const lt = layTex(T), wall = physMat(T, 0xffffff, { map: lt, roughness: 0.8, clearcoat: 0.25 }, real);
    const back = new T.Mesh(new T.PlaneGeometry(CW, CH / 0.86, 1, 1), wall); back.position.set(0, CY - CH / 0.86 / 2, -CD / 2); g.add(back);
    const side = new T.Mesh(new T.PlaneGeometry(CD, CH / 0.86), wall); side.rotation.y = Math.PI / 2; side.position.set(-CW / 2, CY - CH / 0.86 / 2, 0); g.add(side);
    const wmY = yOf(1), wmB = new T.Mesh(new T.BoxGeometry(CW, 3.5, CD), physMat(T, 0xb39ca4, { roughness: 0.75 }, real)); wmB.position.set(0, wmY - 1.75, 0); g.add(wmB);
    const pia = new T.Mesh(new T.BoxGeometry(CW, 0.12, CD), physMat(T, 0x9e7a86, { roughness: 0.4, transparent: true, opacity: 0.35, depthWrite: false }, real)); pia.position.y = CY + 0.06; g.add(pia);
    { const vs = []; for (let k = 0; k < 4; k++) { const z = -CD / 2 + 1 + k * 2.2, pts = []; for (let j = 0; j <= 8; j++) pts.push([-CW / 2 + CW * j / 8, CY + 0.35, z + 0.7 * Math.sin(j * 1.3 + k)]); vs.push(tube(T, pts, 0.16 + 0.06 * (k % 2), 40, 8)); }
      g.add(new T.Mesh(merge(T, vs), physMat(T, 0x8a1c24, { roughness: 0.35, clearcoat: 0.6 }, real))); }
    // клетки: 2 реда (слой V с дълги апикални дендрити, слой III с по-къси)
    const NP = lo ? 7 : 11; ctx.cCells = []; ctx.cRoot = g;
    const nmat = () => physMat(T, COL.pyr, { roughness: 0.42, emissive: lin(T, COL.pyr), emissiveIntensity: 0.08, clearcoat: 0.45 }, real);
    for (let k = 0; k < NP; k++) {
      const deep = k < Math.ceil(NP * 0.6), j = deep ? k : k - Math.ceil(NP * 0.6), nr = deep ? Math.ceil(NP * 0.6) : NP - Math.ceil(NP * 0.6);
      const x = -CW / 2 + 3 + (CW - 6) * (j + 0.5) / nr + (R0() - 0.5) * 1.2, z = (deep ? 0.8 : -1.8) + (R0() - 0.5) * 1.6, y = deep ? yOf(0.67) + (R0() - 0.5) * 1.2 : yOf(0.3) + (R0() - 0.5) * 1.5, s = deep ? 1.25 : 0.85;
      const m = nmat(), grp = new T.Group(); grp.position.set(x, y, z); g.add(grp);
      const topY = yOf(0.04) - y, pts = [[0, 0.3 * s, 0], [0.2 * (R0() - 0.5), topY * 0.4, 0.2 * (R0() - 0.5)], [0.4 * (R0() - 0.5), topY * 0.8, 0.3 * (R0() - 0.5)], [0, topY, 0]], parts = [taper(T, pts, 0.11 * s, 0.05, 40, 6)];
      for (let b = 0; b < 3; b++) { const yb = topY * (0.25 + 0.2 * b), a = R0() * TAU, L0 = 1.4 + R0(); parts.push(taper(T, [[0, yb, 0], [Math.cos(a) * L0 * 0.5, yb + 0.6, Math.sin(a) * L0 * 0.5], [Math.cos(a) * L0, yb + 1.3, Math.sin(a) * L0]], 0.05, 0.02, 10, 5)); }
      const tuft = []; for (let b = 0; b < 5; b++) { const a = b / 5 * TAU + R0(), L0 = 2.2 + 1.4 * R0(), p0 = [0, topY - 0.2, 0], p2 = [Math.cos(a) * L0, topY + 0.5 + 0.3 * R0(), Math.sin(a) * L0 * 0.6]; parts.push(taper(T, [p0, [p2[0] * 0.5, topY + 0.35, p2[2] * 0.5], p2], 0.05, 0.018, 12, 5)); tuft.push(p2); }
      parts.push(taper(T, [[0, -0.3 * s, 0], [0.3 * (R0() - 0.5), -(y - wmY) * 0.5, 0], [0.2, -(y - wmY) - 1.2, 0.2 * (R0() - 0.5)]], 0.04, 0.03, 24, 5));
      grp.add(new T.Mesh(merge(T, parts), m));
      const sch = new T.Mesh(pyrSch(T, s, R0), m); grp.add(sch);
      ctx.cCells.push({ grp, m, sch, off: (R0() - 0.5) * 2, topY, tuft, deep, a: 0, x, y, z });
    }
    if (real && window.ORG && ORG.load) ORG.load("neuron", {}).then(o => { if (ctx.dead) { o.userData.dispose(); return; } ctx.nrD = o.userData.dispose; let mesh = null; o.traverse(m => { if (m.isMesh && !mesh) mesh = m; }); if (!mesh) return;
      o.updateMatrixWorld(true); const ge = mesh.geometry.clone().applyMatrix4(mesh.matrixWorld), p = ge.attributes.position, nV = p.count;
      // сома = връх с най-много съседи; апикалният израстък = най-далечният връх
      let best = 0, bc = -1; const st = Math.max(1, Math.floor(nV / 600)), v = new T.Vector3(), w = new T.Vector3();
      for (let i = 0; i < nV; i += st) { v.fromBufferAttribute(p, i); let c = 0; for (let j = 0; j < nV; j += st * 2) { w.fromBufferAttribute(p, j); if (v.distanceToSquared(w) < 0.03) c++; } if (c > bc) { bc = c; best = i; } }
      const so = new T.Vector3().fromBufferAttribute(p, best); let far = 0; const tip = new T.Vector3(); for (let i = 0; i < nV; i++) { v.fromBufferAttribute(p, i); const d = v.distanceTo(so); if (d > far) { far = d; tip.copy(v); } }
      ge.translate(-so.x, -so.y, -so.z); ge.applyQuaternion(new T.Quaternion().setFromUnitVectors(tip.sub(so).normalize(), new T.Vector3(0, 1, 0))); ge.scale(2.4 / far, 2.4 / far, 2.4 / far); ge.computeVertexNormals();
      ctx.cCells.forEach(C => { const me = new T.Mesh(ge, C.m); me.scale.setScalar(C.deep ? 1.1 : 0.75); me.rotation.y = C.off * 3; C.grp.add(me); C.sch.visible = false; });
      orgUse(ctx, "ctx", "neuron"); }).catch(() => {});
    // аферентни влакна в слой I с бутони (глутамат)
    { const fl = []; for (let k = 0; k < 3; k++) { const z = -2.5 + 2.5 * k, y = yOf(0.05) + 0.4 * k - 0.4, pts = []; for (let j = 0; j <= 10; j++) pts.push([-CW / 2 + CW * j / 10, y + 0.3 * Math.sin(j * 0.9 + k), z + 0.5 * Math.cos(j * 0.7 + k)]); fl.push(tube(T, pts, 0.05, 60, 5)); }
      g.add(new T.Mesh(merge(T, fl), physMat(T, 0x8c6f82, { roughness: 0.5 }, real))); }
    // дипол: стрелка от − към + и полюси; полеви (токови) линии на два точкови източника
    const yS = yOf(0.67) + 0.6, yK = yOf(0.04), zA = CD / 2 + 1.2; ctx.cSrc = new T.Vector3(0, yS, 0); ctx.cSnk = new T.Vector3(0, yK, 0);
    ctx.cArr = window.S1K && S1K.arrow ? S1K.arrow(T, COL.pos, { w: 0.32, head: 1.6 }) : null; if (ctx.cArr) { ctx.cArr.position.z = zA; g.add(ctx.cArr); }
    ctx.cPl = [0, 1].map(k => { const m = new T.Mesh(new T.SphereGeometry(0.8, 20, 14), new T.MeshStandardMaterial({ color: lin(T, k ? COL.neg : COL.pos), emissive: lin(T, k ? COL.neg : COL.pos), emissiveIntensity: 0.6, roughness: 0.4 })); m.renderOrder = 21; g.add(m); return m; });
    ctx.cSg = [txt(T, "+", 1.6, "#ff8787"), txt(T, "−", 1.6, "#74c0fc")]; ctx.cSg.forEach(s => { if (s) g.add(s); });
    const NL = lo ? 4 : 6, planes = lo ? [0, 1.57] : [0, 1.05, 2.1], lines = [], src = new T.Vector2(0, yS), snk = new T.Vector2(0, yK);
    planes.forEach(ph => { for (let s = -1; s <= 1; s += 2) for (let k = 1; k <= NL; k++) { const a0 = (k / (NL + 1)) * Math.PI * 0.92, p = new T.Vector2(src.x + s * Math.sin(a0) * 0.6, src.y + Math.cos(a0) * 0.6), pts = [];
      for (let it = 0; it < 900 && pts.length < 400; it++) { const d1 = p.clone().sub(src), d2 = p.clone().sub(snk), e = d1.multiplyScalar(1 / Math.pow(d1.length(), 3)).sub(d2.multiplyScalar(1 / Math.pow(d2.length(), 3))).normalize(); p.addScaledVector(e, 0.12);
        if (it % 3 === 0) pts.push(new T.Vector3(p.x * Math.cos(ph), p.y, p.x * Math.sin(ph))); if (p.distanceTo(snk) < 0.7 || Math.abs(p.x) > CW / 2 + 4) break; }
      if (pts.length > 4) lines.push(mkPath(T, pts)); } });
    ctx.cLines = lines; const lg = lines.map(pa => tube(T, pa.pts, 0.035, Math.min(80, pa.N), 4));
    ctx.cLM = new T.MeshBasicMaterial({ color: lin(T, COL.cur), transparent: true, opacity: 0.18, depthWrite: false, toneMapped: false }); const lm = new T.Mesh(merge(T, lg), ctx.cLM); lm.renderOrder = 5; g.add(lm);
    ctx.cCur = pool(T, g, new T.SphereGeometry(1, 10, 8), new T.MeshBasicMaterial({ color: lin(T, COL.cur), toneMapped: false }), lo ? 90 : 160, 6);
    ctx.cNa = pool(T, g, new T.SphereGeometry(0.2, 10, 8), physMat(T, COL.na, { roughness: 0.9, clearcoat: 0 }, real), lo ? 60 : 110, 4);
    ctx.cGlu = pool(T, g, new T.SphereGeometry(0.15, 8, 6), physMat(T, COL.glu, { roughness: 0.6, emissive: lin(T, COL.glu), emissiveIntensity: 0.3 }, real), lo ? 70 : 120, 4);
    // слоеве (римски числа) и мащаб
    [["I", 0.05], ["II–III", 0.27], ["IV", 0.5], ["V", 0.67], ["VI", 0.9]].forEach(([s, f]) => { const sp = txt(T, s, 0.9, "#ced4da"); if (sp) { sp.position.set(-CW / 2 - 1.4, yOf(f), CD / 2); g.add(sp); } });
    const sc = scaleBar(T, 5, "500 µm", 1.0); if (sc) { sc.position.set(CW / 2 - 3, wmY - 4.6, CD / 2); g.add(sc); }
    const C0 = ctx.cCells[0];
    ctx.cA = { pyr: new T.Vector3(C0.x + 1.0, C0.y - 0.4, C0.z + 1), apic: new T.Vector3(ctx.cCells[1].x + 0.4, yOf(0.33), ctx.cCells[1].z), dip: new T.Vector3(1.2, (yS + yK) / 2, zA), l1: new T.Vector3(CW / 2 - 4, yOf(0.03), CD / 2) };
  }
  function updCtx(ctx, V, dt, t) {
    if (!ctx.cCells) return; const v = _v[1], w = V.wave, an = clamp(V.amp / 60, 0.15, 1.4);
    // клетки: фаза = ритъм + отместване ∝ (1 − syn)
    ctx.cCells.forEach((C, k) => { const a = Math.max(0, Math.sin(ctx.ph + C.off * Math.PI * (1 - V.syn))); C.a = a; C.m.emissiveIntensity = 0.06 + 0.55 * a * clamp(V.amp / 60, 0.3, 1.4);
      // Na⁺ навътре в кичура, глутамат от бутоните (при възходящата фаза)
      if (a > 0.15) for (let j = 0; j < C.tuft.length; j++) { const tp = C.tuft[j], u = (ctx.ph / TAU * 1.7 + j * 0.37 + k * 0.11) % 1, r = 1 - u;
        v.set(C.x + tp[0] * (0.55 + 0.45 * r) + 0.35 * r, C.y + tp[1] + 0.6 * r, C.z + tp[2] * (0.55 + 0.45 * r)); put(ctx.cNa, v, a * sm(Math.min(u / 0.2, r / 0.2) * 1.5));
        v.set(C.x + tp[0] * 0.8, C.y + tp[1] + 0.25 + 0.9 * u, C.z + tp[2] * 0.8 + 0.3); put(ctx.cGlu, v, a * (1 - u)); } });
    endP(ctx.cNa); endP(ctx.cGlu);
    // дипол: дължина ∝ amp·вълна; горе „−“ при ВПСП в дендритите (повърхността става отрицателна)
    const D = w * an, s = D >= 0 ? 1 : -1, cy = (ctx.cSrc.y + ctx.cSnk.y) / 2, hl = (ctx.cSnk.y - ctx.cSrc.y) / 2 * clamp(Math.abs(D), 0.12, 1);
    const yP = cy - s * hl, yN = cy + s * hl, zA = CD / 2 + 1.2;
    if (ctx.cArr) { ctx.cArr.set(_v[2].set(0, yN, zA), _v[3].set(0, yP, zA)); if (ctx.cArr.fit && ctx.G) ctx.cArr.fit(ctx.G.cam, ctx.G.cv.clientHeight || 460, 4); }
    ctx.cPl[0].position.set(0, yP, zA); ctx.cPl[1].position.set(0, yN, zA); ctx.cPl.forEach(m => m.scale.setScalar(0.5 + 0.5 * clamp(Math.abs(D), 0, 1)));
    if (ctx.cSg[0]) ctx.cSg[0].position.set(1.3, yP, zA); if (ctx.cSg[1]) ctx.cSg[1].position.set(1.3, yN, zA);
    // извънклетъчен ток по полевите линии: от източника (сома) към понора (кичура), обръща се с фазата
    ctx.cLM.opacity = 0.16 + 0.3 * clamp(Math.abs(D), 0, 1); ctx.cAcc = (ctx.cAcc || 0) + dt * 0.25 * s * (0.3 + Math.abs(D));
    const NLs = ctx.cLines.length, per = Math.max(2, Math.floor(ctx.cCur.max / NLs)), nShow = Math.round(per * clamp(Math.abs(D) * 1.3, 0.15, 1));
    for (let l = 0; l < NLs; l++) for (let j = 0; j < nShow; j++) { const u = (((j / per + ctx.cAcc + l * 0.13) % 1) + 1) % 1; pathAt(ctx.cLines[l], u, v); put(ctx.cCur, v, 0.15 * sm(Math.min(u / 0.1, (1 - u) / 0.1)) + 0.03); }
    endP(ctx.cCur);
  }

  // =====================================================================================
  // НИВО 3: МОЗЪК (1 ед. = 1 cm): таламус, ретикуларно ядро, аксони към кората; сагитален срез със ствола
  // =====================================================================================
  const BL = 16;
  function buildBrain(ctx, T, G) {
    const g = lvl(ctx, G, "brain"), real = ctx.real; ctx.brG = g; ctx.bU = brainU(T, 0.18); ctx.bU.uHR.value = 0.11;
    ctx.clip = new T.Plane(new T.Vector3(1, 0, 0), 100); G.ren.localClippingEnabled = true;
    ctx.pPP = pulsePool(T, g, ctx.low ? 40 : 70, 6);
    ctx.pACh = pool(T, g, new T.SphereGeometry(0.11, 10, 8), physMat(T, COL.ach, { roughness: 0.5, emissive: lin(T, COL.ach), emissiveIntensity: 0.35 }, real), ctx.low ? 50 : 90, 5);
    ctx.pNA = pool(T, g, new T.SphereGeometry(0.11, 10, 8), physMat(T, COL.nad, { roughness: 0.5, emissive: lin(T, COL.nad), emissiveIntensity: 0.35 }, real), ctx.low ? 50 : 90, 5);
    if (!(window.ORG && ORG.load)) return;
    ORG.load("brain", { clearcoat: 0.35, tint: [0.92, 0.84, 0.88], deepen: -0.35 }).then(o => { if (ctx.dead) { o.userData.dispose(); return; } ctx.brD2 = o.userData.dispose;
      const W = orientBrain(T, o); W.scale.setScalar(BL); g.add(W); W.updateMatrixWorld(true); brainPatch(ctx, T, o, ctx.bU, "bb"); o.traverse(m => { if (m.isMesh) { m.material.clippingPlanes = [ctx.clip]; m.material.depthWrite = false; ctx.bMesh = m; } });
      ctx.bW = W; orgUse(ctx, "brain", "brain"); onBrain(ctx, T, g, brainMarks(T, W, g)); }).catch(e => { if (!ctx.dead) console.warn("eeg-3d: brain", e && e.message); });
  }
  function onBrain(ctx, T, g, mk) {
    const real = ctx.real, V = (x, y, z) => new T.Vector3(x, y, z), cx = mk.cx, th = mk.th, R0 = RNG(77);
    // таламуси (≈3 × 1,5 × 2 cm) и ретикуларното ядро (тънка обвивка отстрани и отпред)
    ctx.thM = physMat(T, COL.tcA, { roughness: 0.6, emissive: lin(T, COL.tcB), emissiveIntensity: 0.05, clearcoat: 0.3 }, real);
    ctx.rtM = physMat(T, COL.rt, { roughness: 0.4, transparent: true, opacity: 0.3, emissive: lin(T, COL.rt), emissiveIntensity: 0.1, side: T.DoubleSide, depthWrite: false }, real);
    ctx.thS = []; ctx.thC = [];
    [1, -1].forEach(sx => { const c = V(cx + sx * Math.max(0.9, th.x - cx), th.y, th.z), m = new T.Mesh(lumpy(T, 1, 0, 0, 0, 4 + sx, 0.75, 0.95, 1.55, 0.07, 26), ctx.thM); m.position.copy(c); m.rotation.y = sx * 0.25; m.renderOrder = 1; g.add(m);
      const rg = new T.SphereGeometry(1, 30, 20, sx > 0 ? -Math.PI * 0.15 : Math.PI * 0.15, Math.PI * 1.0); rg.scale(0.98, 1.12, 1.78); const r = new T.Mesh(rg, ctx.rtM); r.position.copy(c); r.rotation.y = sx * 0.25 + (sx > 0 ? 0 : Math.PI); r.renderOrder = 1.15; g.add(r);
      ctx.thS.push(m, r); ctx.thC.push(c); });
    // таламокортикални аксони: през вътрешната капсула към кората (крайни точки = върхове по повърхността)
    const ends = [], pts = mk.pts, bb = mk.bb; ctx.axP = []; const axG = [];
    [[0.25, 0.92], [0.55, 0.97], [0.8, 0.85], [0.12, 0.7]].forEach(([fz, fy], k) => { [1, -1].forEach(sx => { let best = null, bd = 1e9; const tz = bb.min.z + fz * mk.Lz, ty = bb.min.y + fy * mk.H;
      pts.forEach(p => { if ((p.x - cx) * sx < 0.15 * mk.W) return; const d = Math.abs(p.z - tz) + Math.abs(p.y - ty) * 0.7; if (d < bd) { bd = d; best = p; } }); if (!best) return;
      const e = best.clone().lerp(V(cx, best.y, best.z), 0.06), c = ctx.thC[sx > 0 ? 0 : 1], mid = V(c.x + sx * 1.3, c.y + 1.6, c.z + (e.z - c.z) * 0.35);
      const pa = mkPath(T, [c.clone().add(V(sx * 0.5, 0.5, 0)), mid, e.clone().lerp(mid, 0.25), e], 40); ctx.axP.push(pa); axG.push(tube(T, pa.pts, 0.07, 40, 5)); ends.push(e); }); });
    ctx.axM = physMat(T, COL.tcA, { roughness: 0.5, transparent: true, opacity: 0.55, emissive: lin(T, COL.tcB), emissiveIntensity: 0.15 }, real);
    if (axG.length) { const am = new T.Mesh(merge(T, axG), ctx.axM); am.renderOrder = 1.05; g.add(am); ctx.axMesh = am; }
    if (ctx.bMesh) { ctx.bMesh.updateMatrixWorld(true); ends.slice(0, 8).forEach((e, k) => { ctx.bU.uHP.value[k].copy(ctx.bMesh.worldToLocal(g.localToWorld(e.clone()))); }); const sc = new T.Vector3(); ctx.bMesh.getWorldScale(sc); ctx.bU.uHR.value = 1.3 / Math.max(1e-6, sc.x); }
    ctx.axE = ends;
    // ствол: ос от дъното към таламуса; синьо петно (дорзален мост), холинергични ядра (PPT/LDT, мостово-мезенцефална граница)
    const S0 = mk.bs.clone(), S1 = V(cx, th.y - 0.9, th.z - 0.2), ax = S1.clone().sub(S0), lc = S0.clone().addScaledVector(ax, 0.42).add(V(0.35, 0, -1.0)), pp = S0.clone().addScaledVector(ax, 0.62).add(V(0.5, 0, -0.85));
    ctx.lcM = physMat(T, COL.nad, { roughness: 0.4, emissive: lin(T, COL.nad), emissiveIntensity: 0.3 }, real); ctx.ppM = physMat(T, COL.ach, { roughness: 0.4, emissive: lin(T, COL.ach), emissiveIntensity: 0.3 }, real);
    const lcm = new T.Mesh(lumpy(T, 1, 0, 0, 0, 11, 0.22, 0.75, 0.22, 0.12, 16), ctx.lcM); lcm.position.copy(lc); lcm.rotation.x = -0.3; g.add(lcm);
    const ppm = new T.Mesh(lumpy(T, 1, 0, 0, 0, 12, 0.32, 0.55, 0.42, 0.12, 16), ctx.ppM); ppm.position.copy(pp); g.add(ppm); ctx.stemN = [lcm, ppm];
    const thL = ctx.thC[0], ctxF = ends[3] || V(cx + 2, bb.max.y - 2, bb.max.z - 3), ctxP = ends[0] || V(cx + 2, bb.max.y - 2, bb.min.z + 4);
    const mfb = V(cx + 0.6, th.y - 1.6, th.z + 3.2), cing = V(cx + 0.6, bb.min.y + 0.78 * mk.H, th.z + 1.0);
    ctx.achP = [mkPath(T, [pp, pp.clone().add(V(0.1, 1.0, 0.3)), thL.clone().add(V(-0.1, -0.6, -0.4)), thL], 30), mkPath(T, [pp, pp.clone().add(V(0.2, 0.9, 1.0)), V(cx + 0.9, th.y - 1.2, th.z + 2.4), V(cx + 1.0, th.y + 0.4, bb.max.z - 4), ctxF], 40)];
    ctx.naP = [mkPath(T, [lc, lc.clone().add(V(0.1, 1.4, 0.5)), thL.clone().add(V(0.2, -0.5, -0.6)), thL], 30), mkPath(T, [lc, lc.clone().add(V(0.1, 1.2, 1.4)), mfb, V(cx + 0.7, th.y + 0.6, bb.max.z - 3.5), cing, ctxP], 50)];
    const pg = ctx.achP.concat(ctx.naP).map(pa => tube(T, pa.pts, 0.05, 40, 4)); ctx.pathM = new T.MeshBasicMaterial({ color: lin(T, 0x9aa0b4), transparent: true, opacity: 0.25, depthWrite: false }); const pm = new T.Mesh(merge(T, pg), ctx.pathM); pm.renderOrder = 4; g.add(pm); ctx.pathMesh = pm;
    const sc = scaleBar(T, 2, "2 cm", 0.8); if (sc) { sc.position.set(cx - 4, bb.min.y - 0.6, bb.max.z - 2); g.add(sc); ctx.bScale = sc; }
    ctx.vol = { t: new Float64Array(10), n: new Uint8Array(10), h: 0, c: 0 }; ctx.lastCyc = Math.floor(ctx.ph / TAU);
    ctx.brA = { thal: thL.clone().add(V(1.3, 0.9, 0.3)), rt: thL.clone().add(V(1.5, -0.5, 1.2)), ctx: (ends[1] || V(cx + 4, bb.max.y - 1, 0)).clone().add(V(0.4, 0.4, 0)), spn: thL.clone().add(V(1.2, 1.4, -1.4)),
      lc: lc.clone().add(V(0.4, -0.5, -0.4)), ppt: pp.clone().add(V(0.4, 0.4, 0.3)), thal5: thL.clone().add(V(0.3, 1.2, 0)), ctx5: ctxF.clone().add(V(0.3, 0.5, 0.3)) };
  }
  function updBrain(ctx, V, dt, t, i) {
    const sag = i === 4, U = ctx.bU; if (!U) return;
    // прозрачен мозък (етап 3) или плътен сагитален срез (етап 5)
    ctx.clip.constant = sag && ctx.thC ? -((ctx.thC[0].x + ctx.thC[1].x) / 2 + 0.08) : 100;
    U.uOp.value += ((sag ? 1 : 0.18) - U.uOp.value) * Math.min(1, dt * 4); U.uSec.value = sag ? 1 : 0; if (ctx.bMesh) ctx.bMesh.material.depthWrite = U.uOp.value > 0.9;
    if (!ctx.thM) return; if (ctx.thS) ctx.thS.forEach((m, k) => { m.visible = !(sag && k >= 2); });
    tcCol(ctx.T, V.Vtc, ctx.thM.color); if (ctx.axMesh) ctx.axMesh.visible = !sag; ctx.pathMesh.visible = sag; ctx.stemN.forEach(m => { m.visible = sag; }); if (ctx.bScale) ctx.bScale.visible = !sag;
    // залпове TC → кора на всеки цикъл на ритъма (пачка 3–5 при пачков режим); светване на кората при пристигане
    const cyc = Math.floor(ctx.ph / TAU), Vv = ctx.vol; if (cyc !== ctx.lastCyc) { ctx.lastCyc = cyc; const k = Vv.h = (Vv.h + 1) % 10; Vv.t[k] = t; Vv.n[k] = V.brst > 0.5 ? 3 + Math.round(2 * V.brst) : 1; Vv.c = Math.min(10, Vv.c + 1); }
    const PP = ctx.pPP, v = _v[1], w = _v[2], dir = _v[3], TR = 0.55, hit = ctx.hitA = ctx.hitA || new Float32Array(8); hit.fill(0);
    if (!sag) for (let j = 0; j < Vv.c; j++) { const k = (Vv.h - j + 10) % 10, age = t - Vv.t[k]; if (age > TR + 0.6 || age < 0) continue;
      for (let b = 0; b < Vv.n[k]; b++) { const u = (age - b * 0.06) / TR; if (u < 0) continue; for (let a = 0; a < ctx.axP.length; a++) { if (u <= 1) { pathAt(ctx.axP[a], u, v); pathAt(ctx.axP[a], Math.min(1, u + 0.02), w); dir.subVectors(w, v); if (dir.lengthSq() < 1e-12) dir.set(0, 1, 0); dir.normalize(); putPulse(PP, v, dir, 0.14, 1); } else if (a < 8) hit[a] = Math.max(hit[a], Math.exp(-(u - 1) * 4)); } } }
    endPulse(PP);
    const act = clamp(V.act, 0, 1); for (let k = 0; k < 8; k++) U.uHI.value[k] += ((sag ? 0 : 1.6 * hit[k] * clamp(V.amp / 80, 0.4, 1.5)) - U.uHI.value[k]) * Math.min(1, dt * 10);
    U.uGI.value = sag ? 0.05 + 0.45 * act * (0.8 + 0.2 * Math.sin(t * 7)) : 0.03;
    ctx.thM.emissiveIntensity = 0.04 + 0.32 * Math.max(0, Math.sin(ctx.ph)) * (sag ? 0.4 : 1); ctx.thM.color.multiplyScalar(0.8); ctx.axM.emissiveIntensity = 0.1 + 0.3 * Math.max(0, Math.sin(ctx.ph));
    // вретена: пачки трептене в ретикуларното ядро (≈1 s на ≈5 s, ∝ spn)
    const u5 = t % 5.3, env = V.spn * (u5 < 1.2 ? Math.sin(Math.PI * u5 / 1.2) : 0); ctx.spEnv = env;
    ctx.rtM.emissiveIntensity = 0.08 + 1.3 * env * (0.5 + 0.5 * Math.sin(t * TAU * 3.3)) + 0.15 * (V.brst > 0.5 ? Math.max(0, -Math.sin(ctx.ph)) : 0); ctx.rtM.opacity = 0.28 + 0.3 * env;
    // ACh и NA от ствола (плътност ∝ ниво)
    if (sag) { const flow = (P, paths, lvl0, sp) => { const nn = Math.round(P.max * clamp(lvl0 / 110, 0, 1)); for (let j = 0; j < nn; j++) { const pa = paths[j % paths.length], u = ((j * 0.618 + t * sp / pa.L * 3) % 1); pathAt(pa, u, v); v.x += 0.12 * Math.sin(j * 2.1); v.z += 0.12 * Math.cos(j * 1.7); put(P, v, sm(Math.min(u / 0.08, (1 - u) / 0.08))); } endP(P); };
      flow(ctx.pACh, ctx.achP, V.ACh, 0.9); flow(ctx.pNA, ctx.naP, V.NA, 0.8); ctx.lcM.emissiveIntensity = 0.15 + 0.6 * clamp(V.NA / 100, 0, 1.2); ctx.ppM.emissiveIntensity = 0.15 + 0.6 * clamp(V.ACh / 100, 0, 1.2); }
    else { endP(ctx.pACh); endP(ctx.pNA); }
  }

  // =====================================================================================
  // НИВО 4: МЕМБРАНА НА TC НЕВРОНА (1 ед. = 1 nm; отвън горе)
  // =====================================================================================
  const PROT = [["t", -28, 4], ["k", -18, -7], ["n", -12, 7], ["t", -1, -5], ["m", 7, 8], ["n", 14, -6], ["t", 25, 5], ["k", 31, -8]];
  const PURL = { t: ["m/mol/cm_cav_a.txt"], k: ["m/mol/k2p_a.txt", "m/mol/k2p_b.txt"], n: ["m/mol/cm_nav_x.txt"], m: ["m/mol/gpcr_r.txt"] };
  const PHEX = { t: COL.ca, k: COL.k, n: COL.na, m: COL.m1 };
  function protSch(T, k) {
    if (k === "t" || k === "n") { const L0 = []; for (let j = 0; j < 4; j++) { const a = j * TAU / 4 + 0.4; L0.push(lumpy(T, 1, Math.cos(a) * 2.9, 0.2, Math.sin(a) * 2.9, j + (k === "t" ? 3 : 7), 2.3, 3.4, 2.3, 0.12, 18)); } L0.push(lumpy(T, 1, 0, -4.2, 0, 9, 3.2, 1.3, 3.2, 0.15, 16)); return merge(T, L0); }
    if (k === "k") return merge(T, [lumpy(T, 1, -1.3, 0, 0, 2, 1.5, 3.0, 1.6, 0.12, 16), lumpy(T, 1, 1.3, 0, 0, 5, 1.5, 3.0, 1.6, 0.12, 16), lumpy(T, 1, 0, 4.2, 0, 6, 2.2, 1.2, 1.8, 0.12, 14)]);
    return merge(T, [lumpy(T, 1, 0, 0, 0, 8, 2.1, 3.2, 1.9, 0.14, 18), lumpy(T, 1, 0.6, -3.6, 0.3, 9, 1.4, 1.0, 1.3, 0.15, 12)]);
  }
  function buildMem(ctx, T, G) {
    const g = lvl(ctx, G, "mem"), real = ctx.real, lo = ctx.low, S1 = window.S1K;
    if (S1 && S1.membrane) { const mem = S1.membrane(T, { w: 74, d: 30, sp: lo ? 1.12 : 0.98 }); g.add(mem); const hm = mem.userData.heads; if (hm && hm.instanceColor) { const n = hm.count, idx = [], m = new T.Matrix4(); for (let i = 0; i < n; i++) { hm.getMatrixAt(i, m); if (m.elements[13] < 0) idx.push(i); } ctx.mIn = { hm, idx: Uint32Array.from(idx), base: Float32Array.from(hm.instanceColor.array), v: 1e9 }; } }
    else { const b = new T.Mesh(new T.BoxGeometry(74, 4, 30), physMat(T, 0xe9958d, { roughness: 0.6 }, real)); g.add(b); }
    ctx.mP = PROT.map(([k, x, z], j) => { const grp = new T.Group(); grp.position.set(x, 0, z); grp.rotation.y = j * 1.3; g.add(grp);
      const mt = molM(T, real, { emissive: lin(T, PHEX[k]), emissiveIntensity: 0.1 }), sch = new T.Mesh(paintGeo(T, protSch(T, k), PHEX[k]), mt); grp.add(sch);
      const pr = k === "m" ? null : new T.Mesh(new T.CylinderGeometry(k === "k" ? 0.55 : 0.75, k === "k" ? 0.5 : 0.6, 6.5, 16, 1, true), new T.MeshBasicMaterial({ color: lin(T, PHEX[k]), transparent: true, opacity: 0.15, depthWrite: false, side: T.DoubleSide, toneMapped: false }));
      if (pr) { pr.renderOrder = 6; grp.add(pr); }
      if (real) Promise.all(PURL[k].map(u => ld(ctx, T, u))).then(gs => { if (ctx.dead || gs.some(x => !x)) return; gs.forEach(ge => { recolor(T, ge, PHEX[k]); ge.computeVertexNormals(); grp.add(new T.Mesh(ge, mt)); }); sch.visible = false; }).catch(e => { if (!ctx.dead) console.warn("eeg-3d: pdb", e && e.message); });
      return { k, x, z, grp, mt, pr, on: 0 }; });
    const ion = (k, n, hex) => (S1 && S1.ions ? (() => { const m = S1.ions(T, k, n); m.frustumCulled = false; m.instanceMatrix.setUsage(T.DynamicDrawUsage); g.add(m); return { m, k: 0, max: n }; })() : pool(T, g, new T.SphereGeometry(0.4, 10, 8), physMat(T, hex, { roughness: 0.9 }, real), n, 4));
    ctx.iCa = ion("ca", lo ? 50 : 80, COL.ca); ctx.iNa = ion("na", lo ? 60 : 100, COL.na); ctx.iK = ion("k", lo ? 40 : 60, COL.k);
    ctx.iACh = pool(T, g, merge(T, [lumpy(T, 0.45, 0, 0, 0, 3, 1, 1, 1, 0.1, 10), lumpy(T, 0.32, 0.6, 0.2, 0, 4, 1, 1, 1, 0.1, 8)]), physMat(T, COL.ach, { roughness: 0.6, emissive: lin(T, COL.ach), emissiveIntensity: 0.2 }, real), 24, 4);
    ctx.iEth = pool(T, g, merge(T, [lumpy(T, 0.5, 0, 0, 0, 5, 1, 0.8, 1, 0.12, 10), lumpy(T, 0.3, -0.55, 0.15, 0.1, 6, 1, 1, 1, 0.1, 8)]), physMat(T, COL.eth, { roughness: 0.55 }, real), 24, 7);
    // след на Vm (осцилоскоп) зад мембраната, цвят по Vm
    const NT = 160, a = new Float32Array(NT * 3), c = new Float32Array(NT * 3), tg = new T.BufferGeometry(); for (let i = 0; i < NT; i++) { a[3 * i] = -34 + 68 * i / (NT - 1); a[3 * i + 1] = 0; a[3 * i + 2] = -16; }
    tg.setAttribute("position", new T.BufferAttribute(a, 3)); tg.setAttribute("color", new T.BufferAttribute(c, 3)); const tl = new T.Line(tg, new T.LineBasicMaterial({ vertexColors: true, toneMapped: false })); tl.position.y = 0; g.add(tl);
    ctx.vTr = { a, c, tg, buf: new Float32Array(NT).fill(-60), k: 0, acc: 0, NT };
    const pnl = new T.Mesh(new T.PlaneGeometry(72, 13), new T.MeshBasicMaterial({ color: 0x15171b, transparent: true, opacity: 0.55, depthWrite: false })); pnl.position.set(0, 16.5, -16.4); pnl.renderOrder = -1; g.add(pnl); ctx.vPnl = pnl;
    const sc = scaleBar(T, 10, "10 nm", 1.3); if (sc) { sc.position.set(-27, -19, 15); g.add(sc); }
    ctx.mA = { tch: new T.Vector3(-1, 9, -5), kch: new T.Vector3(-18, 8, -7), ca: new T.Vector3(-28, -10, 4), brst: new T.Vector3(18, 21, -16), one: new T.Vector3(18, 21, -16) };
    ctx.mSp = { cyc: -1, n: 1, t0: 0 };
  }
  function vmVis(ctx, V, u) { // видимо Vm в цикъла: тоничен — 1 ПД; пачков — Ca²⁺ шип (LTS) с 3–6 ПД
    const b = V.Vtc, burst = V.brst > 0.5, ns = ctx.mSp.n; let v = b;
    if (burst) { const lts = u > 0.05 && u < 0.5 ? Math.sin(Math.PI * (u - 0.05) / 0.45) : 0; v = b + (-48 - b) * lts; for (let j = 0; j < ns; j++) { const d = (u - 0.12 - j * 0.045) / 0.012; if (d > -1 && d < 1.5) v = Math.max(v, 30 - 70 * Math.abs(d)); } }
    else { const d = (u - 0.2) / 0.015; if (d > -1 && d < 1.5) v = Math.max(v, 30 - 80 * Math.abs(d)); if (u > 0.22 && u < 0.35) v = Math.min(v, b - 6 * Math.sin(Math.PI * (u - 0.22) / 0.13)); }
    return v;
  }
  function updMem(ctx, V, dt, t) {
    if (!ctx.mP) return; const T = ctx.T, burst = V.brst > 0.5, per = burst ? 2.0 : 1.4, u = (t % per) / per, cyc = Math.floor(t / per), v = _v[1];
    if (cyc !== ctx.mSp.cyc) { ctx.mSp.cyc = cyc; ctx.mSp.n = burst ? 3 + Math.round(3 * clamp((V.brst - 0.5) * 2, 0, 1)) : 1; }
    const vm = vmVis(ctx, V, u), nT = 3, ready = Math.round(nT * clamp(V.bT, 0, 1)), nEth = Math.round(nT * clamp(V.eth / 100, 0, 1)), kOpen = clamp(1 - 0.75 * clamp((0.7 * V.ACh + 0.3 * V.NA) / 100, 0, 1.2), 0.1, 1);
    // вътрешен лист: цвят по Vm
    const I = ctx.mIn; if (I && Math.abs(vm - I.v) > 0.8) { I.v = vm; const c = vcol(T, vm, _v.c), a = I.hm.instanceColor.array, b = I.base; for (let j = 0; j < I.idx.length; j++) { const q = 3 * I.idx[j]; a[q] = b[q] + (c.r * 0.9 - b[q]) * 0.6; a[q + 1] = b[q + 1] + (c.g * 0.9 - b[q + 1]) * 0.6; a[q + 2] = b[q + 2] + (c.b * 0.9 - b[q + 2]) * 0.6; } I.hm.instanceColor.needsUpdate = true; }
    // белтъци: готови T-канали светят, блокираните — с етосуксимид; K2P по-малко отворени при ACh/NA; Nav при ПД; M1 — ACh
    let ti = 0; const lts = burst && u > 0.05 && u < 0.5, spk = vm > -20;
    ctx.mP.forEach(P => { let on = 0; if (P.k === "t") { const r = ti < ready, blk = ti >= nT - nEth; P.rdy = r && !blk; P.blk = blk; on = P.rdy ? (lts ? 1 : 0.45) : 0.05; ti++; } else if (P.k === "k") on = kOpen; else if (P.k === "n") on = spk ? 1 : 0.08; else on = clamp(V.ACh / 100, 0, 1.2);
      P.on += (on - P.on) * Math.min(1, dt * 12); P.mt.emissiveIntensity = 0.06 + 0.5 * P.on; if (P.pr) P.pr.material.opacity = 0.08 + 0.4 * P.on; });
    // Ca²⁺ през готовите T-канали по време на LTS
    const CaP = ctx.iCa, NaP = ctx.iNa, KP = ctx.iK; let j = 0;
    ctx.mP.forEach(P => { if (P.k !== "t") return; const nn = P.rdy && lts ? 9 : 0; for (let q = 0; q < nn; q++) { const w = ((q / nn + t * 0.9) % 1); v.set(P.x + 0.4 * Math.sin(q * 2.3), 13 - 28 * w, P.z + 0.4 * Math.cos(q * 1.9)); if (w < 0.35) { v.x += (1 - w / 0.35) * 5 * Math.cos(q * 1.3); v.z += (1 - w / 0.35) * 5 * Math.sin(q * 1.3); } put(CaP, v, sm(Math.min(w / 0.08, (1 - w) / 0.08))); j++; } });
    for (let q = 0; q < 16; q++) { v.set(-34 + (q * 4.37 % 68), 9 + 6 * ((q * 0.37) % 1) + 0.5 * Math.sin(t + q), -13 + (q * 7.1 % 26)); put(CaP, v, 1); }
    endP(CaP);
    // Na⁺ през Nav при всеки ПД
    ctx.mP.forEach(P => { if (P.k !== "n") return; const nn = spk ? 10 : 0; for (let q = 0; q < nn; q++) { const w = ((q / nn + t * 2.2) % 1); v.set(P.x + 0.4 * Math.sin(q * 2.1), 12 - 26 * w, P.z + 0.4 * Math.cos(q * 1.7)); put(NaP, v, sm(Math.min(w / 0.1, (1 - w) / 0.1))); } });
    for (let q = 0; q < 34; q++) { v.set(-35 + (q * 5.71 % 70), 8 + 9 * ((q * 0.61) % 1) + 0.4 * Math.sin(t * 0.8 + q), -14 + (q * 9.3 % 28)); put(NaP, v, 1); }
    endP(NaP);
    // K⁺ навън през K2P (теч ∝ отвореност)
    ctx.mP.forEach(P => { if (P.k !== "k") return; const nn = Math.round(6 * P.on); for (let q = 0; q < nn; q++) { const w = ((q / 6 + t * 0.5) % 1); v.set(P.x + 0.3 * Math.sin(q * 2.7), -13 + 27 * w, P.z + 0.3 * Math.cos(q * 2.1)); put(KP, v, sm(Math.min(w / 0.1, (1 - w) / 0.1))); } });
    for (let q = 0; q < 26; q++) { v.set(-35 + (q * 6.13 % 70), -8 - 9 * ((q * 0.53) % 1) + 0.4 * Math.sin(t * 0.7 + q), -14 + (q * 8.7 % 28)); put(KP, v, 1); }
    endP(KP);
    // ACh към M1; етосуксимид в порите на блокираните T-канали
    const M1 = ctx.mP[4], na = Math.round(10 * clamp(V.ACh / 110, 0, 1)); for (let q = 0; q < na; q++) { const a = q * 2.4 + t * 0.3, r = q === 0 ? 0 : 3 + 5 * ((q * 0.37) % 1); v.set(M1.x + r * Math.cos(a), q === 0 ? 3.6 : 6 + 4 * ((q * 0.53) % 1), M1.z + r * Math.sin(a)); put(ctx.iACh, v, 1); } endP(ctx.iACh);
    ctx.mP.forEach(P => { if (P.k === "t" && P.blk) { v.set(P.x, 1.5, P.z); put(ctx.iEth, v, 1.1); } }); if (V.eth > 0) for (let q = 0; q < Math.round(8 * V.eth / 80); q++) { v.set(-30 + q * 7.7, 12 + 2 * Math.sin(t * 0.6 + q), -10 + (q * 5.3 % 20)); put(ctx.iEth, v, 1); }
    endP(ctx.iEth);
    // след на Vm
    const Tr = ctx.vTr; Tr.acc += dt; if (Tr.acc > per / Tr.NT) { Tr.acc = 0; Tr.k = (Tr.k + 1) % Tr.NT; Tr.buf[Tr.k] = vm;
      for (let m = 0; m < Tr.NT; m++) { const vv = Tr.buf[(Tr.k + 1 + m) % Tr.NT]; Tr.a[3 * m + 1] = 12 + (vv + 90) / 120 * 10; vcol(T, vv, _v.c2); Tr.c[3 * m] = _v.c2.r * 1.4; Tr.c[3 * m + 1] = _v.c2.g * 1.4; Tr.c[3 * m + 2] = _v.c2.b * 1.4; }
      Tr.tg.attributes.position.needsUpdate = true; Tr.tg.attributes.color.needsUpdate = true; }
    ctx.mBurst = burst;
  }

  // ---------- камера по етапи [x, y, z, r, th, phi] ----------
  const FOC = [[0, 0.6, -2.15, 2.7, 1.75, 0.82], [0, -2, 0, 55, 0.32, 1.42], [0, 0.4, 0, 30, 0.62, 1.18], [0, 1, 0, 66, 0.3, 1.14], [0, -1.5, -0.5, 24, -1.45, 1.42], [-0.5, 0.5, -2.3, 3.9, 0.95, 1.08], [0, 0.6, -2.15, 2.6, 1.45, 0.86]];
  const PH = [0.95, 0.8, 0.85, 0.95, 0.85, 1.05, 0.95];

  // ---------- изграждане ----------
  function build(G, T, ctx, H) {
    H.ctx = ctx; ctx.H = H; ctx.T = T; ctx.dead = false; ctx.real = isReal(); ctx.low = LOW(); tmp(T); ctx.LV = {}; ctx.si = -1; ctx.zt = 1; ctx.t = 0; ctx.mk = {}; ctx.ph = 0;
    if (ctx.real && typeof MK !== "undefined" && MK.env) { try { G.scene.environment = MK.env(T, G.ren); } catch (e) { /* без среда */ } }
    G.ren.toneMappingExposure = ctx.real ? 1.0 : 1.1; G.cam.near = 0.02; G.cam.far = 900; G.cam.updateProjectionMatrix();
    const wrapEl = G.cv.parentElement, msg = document.createElement("div"); msg.style.cssText = "position:absolute;inset:0;display:flex;align-items:center;justify-content:center;color:var(--muted);pointer-events:none;z-index:1"; msg.textContent = TT(TX.load); wrapEl.appendChild(msg); ctx.msg = msg;
    ctx.eV = new Float32Array(NE); ctx.cPos = lin(T, COL.pos); ctx.cNeg = lin(T, COL.neg);
    [buildBody, buildCtx, buildBrain, buildMem].forEach(f => { try { f(ctx, T, G); } catch (e) { console.error("eeg-3d:", f.name, e); } });
    ctx.labP = []; for (let k = 0; k < 6; k++) ctx.labP.push(["", new T.Vector3()]); ctx.labOut = []; ctx.nmax = narrow() ? 4 : 5;
    ctx.V = { Vtc: -60, hT: 0, ACh: 100, NA: 100, gTe: 100, bT: 0, brst: 0, act: 0, syn: 0.27, fdom: 10, amp: 50, spn: 0, emg: 100, atn: 0, rem: 0, stg: 0, sz: 0, nsz: 0, tn: -1, hyp: -1, cyc: 0, eeg: 0, eye: 0, emgv: 0, eth: 0, gT: 100, zz: 0, wave: 0, mode: 0 };
    Object.keys(ctx.LV).forEach(k => { ctx.LV[k].g.visible = false; });
    setTimeout(() => { if (ctx.msg && !ctx.dead) { ctx.msg.remove(); ctx.msg = null; } }, 9000);
    if (window.__EEG_DBG) window.__eegDbg = { ctx, T };
  }
  function readState(ctx) {
    let s = null; try { s = ctx.H.get ? ctx.H.get() : null; } catch (e) { s = null; } if (!s || !isFinite(s.Vtc) || !isFinite(s.fdom)) s = MOCK(ctx);
    const V = ctx.V, p = s.p || {}, f = (x, d) => (isFinite(x) ? +x : d);
    ["Vtc", "hT", "ACh", "NA", "gTe", "bT", "brst", "act", "syn", "fdom", "amp", "spn", "emg", "atn", "rem", "stg", "sz", "nsz", "tn", "hyp", "cyc", "eeg", "eye", "emgv", "mode"].forEach(k => { V[k] = f(s[k], V[k]); });
    V.eth = f(p.eth, 0); V.gT = f(p.gT, 100); V.zz = clamp((V.sz - 0.1) / 0.8, 0, 1);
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
  function label(ctx, txt0, grp, local) { if (ctx.nl >= ctx.nmax || !local || !grp) return; const L0 = ctx.labP[ctx.nl++]; L0[0] = txt0; L0[1].copy(local); grp.localToWorld(L0[1]); ctx.labOut.push(L0); }
  function update(ctx, i, u, dt) {
    if (!ctx.LV) return; const V = readState(ctx), t = (ctx.t += dt);
    if (i !== ctx.si) { setLevel(ctx, i); ctx.si = i; }
    // обща фаза на ритъма: над 2 Hz — забавена (показва се в статистиката)
    const fd = Math.max(0.2, V.fdom); V.fdisp = fd <= 2 ? fd : 2 + 0.12 * (fd - 2); V.slow = fd / V.fdisp; ctx.ph += TAU * V.fdisp * dt;
    const x = (ctx.ph / TAU) % 1, swv = x < 0.08 ? Math.sin(Math.PI * x / 0.08) : x > 0.15 ? -0.55 * Math.sin(Math.PI * (x - 0.15) / 0.85) : 0;
    V.wave = (1 - V.zz) * Math.sin(ctx.ph) + V.zz * swv;
    const lv = ctx.LV[LVL[i]]; if (!lv) return;
    if (ctx.zt < 1) { ctx.zt = Math.min(1, ctx.zt + dt / 1.25); const e = 1 - Math.pow(1 - ctx.zt, 3), kz = ctx.z0 + (1 - ctx.z0) * e; lv.g.scale.setScalar(lv.base * kz); lv.g.position.copy(ctx.zF).multiplyScalar(1 - kz); }
    else { lv.g.scale.setScalar(lv.base); lv.g.position.set(0, 0, 0); }
    const L0 = LVL[i];
    if (L0 === "body") updBody(ctx, V, dt, t, i); else if (L0 === "ctx") updCtx(ctx, V, dt, t); else if (L0 === "brain") updBrain(ctx, V, dt, t, i); else updMem(ctx, V, dt, t);
    ctx.labOut.length = 0; ctx.nl = 0; if (ctx.zt < 0.92) return; lv.g.updateMatrixWorld(true);
    const g = lv.g, nw = ctx.nmax < 5;
    if ((i === 0 || i === 6) && ctx.bA && ctx.bHI) { const A = ctx.bA, h = ctx.bHI;
      if (i === 0) { label(ctx, LB.fp1, h, A.fp1); label(ctx, LB.cz, h, A.cz); label(ctx, LB.o12, h, A.o12); label(ctx, TT(LB.ni), h, A.ni); }
      else { if (V.zz > 0.05) label(ctx, TT(LB.sw), h, A.cz); else label(ctx, LB.cz, h, A.cz); if (ctx.hThP) label(ctx, TT(LB.thal), h, A.th); if (V.eth > 1) label(ctx, TT(LB.eth), h, _v[6].copy(A.th).add(_v[5].set(-0.03, 0.015, 0))); } }
    else if (i === 5 && ctx.bA && ctx.bHI) { const A = ctx.bA, h = ctx.bHI; label(ctx, TT(LB.eeg), h, A.cz); label(ctx, TT(LB.eog), h, A.eog); label(ctx, TT(LB.emg), h, A.emg); if (ctx.mon) label(ctx, TT(LB.hyp), ctx.mon, _v[4].set(0.1, -0.62, 0.05)); }
    else if (i === 1 && ctx.cA) { const A = ctx.cA; label(ctx, TT(LB.pyr), g, A.pyr); label(ctx, TT(LB.apic), g, A.apic); label(ctx, TT(LB.dip), g, A.dip); label(ctx, TT(LB.l1), g, A.l1); }
    else if ((i === 2 || i === 4) && ctx.brA) { const A = ctx.brA;
      if (i === 2) { label(ctx, TT(LB.thal), g, A.thal); label(ctx, TT(LB.rt), g, A.rt); label(ctx, TT(LB.ctx), g, A.ctx); if (V.spn > 0.2 && !nw) label(ctx, TT(LB.spn), g, A.spn); }
      else { label(ctx, TT(LB.lc), g, A.lc); label(ctx, TT(LB.ppt), g, A.ppt); label(ctx, TT(LB.thal), g, A.thal5); label(ctx, TT(LB.ctx), g, A.ctx5); } }
    else if (i === 3 && ctx.mA) { const A = ctx.mA; label(ctx, TT(LB.tch), g, A.tch); label(ctx, TT(LB.kch), g, A.kch); if (ctx.mBurst) { label(ctx, LB.ca, g, A.ca); label(ctx, TT(LB.brst), g, A.brst); } else label(ctx, TT(LB.one), g, A.one); }
  }
  function stats(ctx, i) {
    const V = ctx.V; if (!V) return []; const mV = " mV", pc = " %", Hz = " Hz";
    const rh = [TT(L("Ритъм", "Rhythm")), BND[clamp(V.fdom < 4 ? 0 : V.fdom < 8 ? 1 : V.fdom < 13 ? 2 : 3, 0, 3)] + " " + fx(V.fdom, 1) + Hz], am = [TT(L("Амплитуда", "Amplitude")), fx(V.amp, 0) + " µV"];
    const sl = V.slow > 1.05 ? [TT(L("Забавено", "Slowed")), "×" + fx(V.slow, 1)] : null, st = [TT(L("Стадий", "Stage")), TT(STN[clamp(Math.round(V.stg), 0, 5)])];
    const md = [TT(L("Режим на TC", "TC mode")), TT(V.brst > 0.5 ? L("пачков", "burst") : L("тоничен", "tonic"))], vt = ["Vtc", fx(V.Vtc, 1) + mV];
    const out = (a) => a.filter(Boolean);
    if (i === 0) return out([rh, am, st, sl]);
    if (i === 1) return out([[TT(L("Синхронност", "Synchrony")), fx(V.syn * 100, 0) + pc], am, rh, sl]);
    if (i === 2) return out([vt, md, rh, [TT(L("Вретена", "Spindles")), fx(V.spn * 100, 0) + pc], sl]);
    if (i === 3) return out([vt, ["hT", fx(V.hT, 3)], [TT(L("T-ток (gT)", "T current (gT)")), fx(V.gTe, 0) + pc], md]);
    if (i === 4) return out([["ACh", fx(V.ACh, 0) + pc], ["NA", fx(V.NA, 0) + pc], vt, [TT(L("Активация", "Activation")), fx(V.act * 100, 0) + pc]]);
    if (i === 5) return out([st, [TT(L("ЕМГ (тонус)", "EMG (tone)")), fx(V.emg, 0) + pc], [TT(L("Очи", "Eyes")), fx(V.eye, 0) + "°"], V.tn >= 0 ? [TT(L("Нощ", "Night")), fx(V.tn, 0) + " min"] : null, rh]);
    return out([rh, am, [TT(L("Пристъпи", "Seizures")), fx(V.nsz, 0)], [TT(L("T-ток (gT)", "T current (gT)")), fx(V.gTe, 0) + pc], sl]);
  }
  function mkCfg(H, id, h) {
    const nw = narrow();
    return {
      id, title: TX.title, intro: isReal() ? TX.intro : TX.introS, h: h || 460, dur: 7,
      cam: { r: FOC[0][3], th: FOC[0][4], phi: FOC[0][5], target: [FOC[0][0], FOC[0][1], FOC[0][2]], min: 0.6, max: 300, fov: 38 },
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
      [ctx.brD, ctx.brD2, ctx.nrD].forEach(f => { if (typeof f === "function") try { f(); } catch (e) { /* вече */ } });
      const G = ctx.G; if (!G) return; const seen = new Set();
      G.scene.traverse(o => { if (o.geometry && !seen.has(o.geometry)) { seen.add(o.geometry); o.geometry.dispose(); } if (o.material) (Array.isArray(o.material) ? o.material : [o.material]).forEach(m => { if (seen.has(m)) return; seen.add(m); ["map", "bumpMap", "normalMap", "roughnessMap", "aoMap"].forEach(k => { if (m[k] && !seen.has(m[k]) && !(m[k].userData && m[k].userData.shared === false && 0)) { seen.add(m[k]); m[k].dispose(); } }); m.dispose(); }); });
      if (G.scene.environment) { G.scene.environment.dispose(); G.scene.environment = null; if (G.ren) G.ren._env = null; }
      if (G.ren) G.ren.localClippingEnabled = false;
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
