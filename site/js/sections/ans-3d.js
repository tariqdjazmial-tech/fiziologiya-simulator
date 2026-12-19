/* ===== ans: 3D — вегетативна нервна система. САМО рендерира getState(); не смята физиология. =====
   Един 3D прозорец, плавен зуум „тяло → синапс → органи → медула → тяло“; всяко ниво в свой мащаб:
     тяло (MakeHuman CC0, m/patient.txt, седнала поза → стол; мозък ORG "brain" CC BY; сърцето от ЕКГ makeRealHeart;
       бели дробове и бронхи m/bp_lungs + m/bp_bronch, аорта m/bp_aorta, бъбрек и надбъбрек m/bp_kidR + m/bp_adrR,
       стомах и дуоденум m/bd_stom + m/bd_duo — BodyParts3D © DBCLS, CC BY-SA 2.1 JP). Гръбнак, гръбначен мозък,
       симпатикова верига (ганглии C–S, бели rami T1–L2), спланхнични нерви, вагус, III и S2–S4 — процедурно.
     → ганглийна синапса (1 ед. = 1 nm): nAChR = nachr_a1/a2/b/d/g (мускулен тип, заместител на невронния Nₙ), везикули 40 nm.
     → варикозитети (1 ед. = 1 nm): gpcr_r + gpcr_ga/gb/gg (един заместител за α₁/β₁/β₂/M₂/M₃), sm_plc_b (PLCβ), ache_a/b,
       NET процедурно; везикули с плътна сърцевина 50 nm (NE) и светли 40 nm (ACh).
     → органи: сърце (makeRealHeart), бронх в разрез, ирис (сфинктер + дилататор), черво и мехур — процедурно.
     → медула: m/bp_adrR (кора + медула) и хромафинни клетки около синусоиден капиляр (процедурно, ≈20 µm).
   Мапване (spec.visual_map): p.sym/p.vag → импулси по влакната; NE/ACh → брой молекули; b1,b2,a1,M → светене на рецептора и
     свързан лиганд; cAMP → cAMP; HR → сърдечен ритъм; pup → зеница; br → бронхиален лумен; gi → перисталтика; det → мехур;
     TPR → диаметър на артериите; Epi → адреналин; p.atr/prop/praz/neo/hex → блокер върху мишената.
   SEC3D.ans.mount(wrap, getState) → stop. */
(function () {
  "use strict";
  const ID = "ans";
  const EN = {}, L = (bg, en) => { if (en) { EN[bg] = en; (window.__EN = window.__EN || {})[bg] = en; } return bg; };
  const TT = s => (typeof window.T === "function" ? window.T(s) : s);
  const isEN = () => window.PHYS_LANG === "en";
  const fx = (x, d) => { const s = (isFinite(x) ? +x : 0).toFixed(d); return isEN() ? s : s.replace(".", ","); };
  const LOW = () => (typeof LOWGPU !== "undefined" && !!LOWGPU) || (typeof navigator !== "undefined" && navigator.maxTouchPoints > 1);
  const isReal = () => !(typeof MK !== "undefined" && MK.real === false);
  const clamp = (x, a, b) => (x < a ? a : x > b ? b : x);
  const lin = (T, h) => new T.Color(h).convertSRGBToLinear();
  const RNG = seed => { let s = seed >>> 0; return () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296); };
  const fr = x => x - Math.floor(x);
  const hsh = (i, k) => fr(Math.sin(i * 127.1 + k * 311.7) * 43758.5453);

  // ---------- цветове (без зелено, жълто, златисто, кремаво) ----------
  const COL = {
    sym: 0xe8590c, vag: 0x4c6ef5, gang: 0xa8456a, cns: 0xb8aead, heart: 0xb02a30, visc: 0xc0705a, epi: 0xe03131,
    na: 0xf76707, mem: 0xff8a65, memT: 0xb35a45, post: 0x868e96, rec: 0x9c36b5, ache: 0x868e96, camp: 0xff8787, drug: 0xadb5bd,
    iris: 0x5f6f96, gut: 0xc0705a, chro: 0x9a5262, cortex: 0xb8705e, rbc: 0x7a1a22, ne: 0xe8590c, ach: 0x4c6ef5, bone: 0x9d908e
  };
  const hx = c => "#" + c.toString(16).padStart(6, "0");

  // ---------- текстове ----------
  const TX = {
    title: L("Вегетативна нервна система: от тялото до рецептора", "Autonomic nervous system: from the body to the receptor"),
    intro: L("Зуум от тялото до синапсите и обратно. Реални модели: тяло MakeHuman (CC0), мозък (CC BY), сърцето от ЕКГ, органи BodyParts3D (© DBCLS, CC BY-SA 2.1 JP); белтъци от PDB: nAChR (мускулен тип — заместител на невронния Nₙ), GPCR с G-белтък (един заместител за α₁/β₁/β₂/M₂/M₃), PLCβ, AChE. Верига, вагус, варикозитети, NET, ирис и хромафинни клетки са процедурни; нервите и молекулите са увеличени.",
      "A zoom from the body to the synapses and back. Real models: MakeHuman body (CC0), brain (CC BY), the ECG heart, BodyParts3D organs (© DBCLS, CC BY-SA 2.1 JP); PDB proteins: nAChR (muscle type — stand-in for the neuronal Nₙ), a GPCR with its G protein (one stand-in for α₁/β₁/β₂/M₂/M₃), PLCβ, AChE. Chain, vagus, varicosities, NET, iris and chromaffin cells are procedural; nerves and molecules are enlarged."),
    introS: L("Опростен изглед: същите нива със схематични белтъци (без PDB), без отражения от среда.", "Simplified view: the same levels with schematic proteins (no PDB), without environment reflections."),
    load: L("Зареждане на модела…", "Loading the model…")
  };
  const SD = [
    ["Два дяла, едни и същи органи", "Two divisions, the same organs", "Общ план", "Overview", "1", "1",
      "Вегетативната система управлява за секунди всичко, за което не мислим. <b>Симпатикусът</b> (оранжево) и <b>парасимпатикусът</b> (синьо) достигат до сърце, бели дробове, очи, черва, мехур, съдове. В покой вагусът преобладава: пулс ≈70.",
      "The autonomic system controls in seconds everything we do not think about. The <b>sympathetic</b> (orange) and <b>parasympathetic</b> (blue) divisions reach the heart, lungs, eyes, gut, bladder and vessels. At rest the vagus dominates: HR ≈70."],
    ["Симпатикова верига и вагус", "Sympathetic chain and vagus", "Пътищата", "Pathways", "T1–L2 · X", "T1–L2 · X",
      "<b>Симпатикусът</b> излиза от T1–L2 и прави синапс в <b>паравертебралната верига</b> (къс преганглионарен, дълъг постганглионарен неврон). <b>Парасимпатикусът</b> върви с III, VII, IX и <b>X (вагус, ≈75%)</b> и от S2–S4; ганглиите му са в органа.",
      "The <b>sympathetic</b> division leaves T1–L2 and synapses in the <b>paravertebral chain</b> (short preganglionic, long postganglionic neuron). The <b>parasympathetic</b> runs with III, VII, IX and <b>X (vagus, ≈75%)</b> and from S2–S4; its ganglia sit in the organ."],
    ["Ганглийна синапса: ACh → N_N", "Ganglionic synapse: ACh → N_N", "Ганглий", "Ganglion", "nAChR", "nAChR",
      "Всички <b>преганглионарни</b> неврони (симпатикови и парасимпатикови) отделят <b>ацетилхолин</b> върху <b>никотинови N_N рецептори</b> — йонни канали. Влиза Na⁺, постганглионарният неврон се деполяризира. Хексаметоний блокира тук.",
      "All <b>preganglionic</b> neurons (sympathetic and parasympathetic) release <b>acetylcholine</b> onto <b>nicotinic N_N receptors</b> — ion channels. Na⁺ enters and the postganglionic neuron depolarises. Hexamethonium blocks here."],
    ["Окончание: NE → α/β, ACh → M", "Terminal: NE → α/β, ACh → M", "Варикозитети", "Varicosities", "α β M", "α β M",
      "Постганглионарните <b>симпатикови</b> варикозитети пускат <b>норадреналин</b> върху <b>α₁/β₁/β₂</b> (Gq/Gs); 50–80% се връща през <b>NET</b>. <b>Парасимпатиковите</b> пускат <b>ACh</b> върху <b>M₂/M₃</b>; <b>AChE</b> го разгражда бързо.",
      "Postganglionic <b>sympathetic</b> varicosities release <b>noradrenaline</b> onto <b>α₁/β₁/β₂</b> (Gq/Gs); 50–80% returns via <b>NET</b>. <b>Parasympathetic</b> terminals release <b>ACh</b> onto <b>M₂/M₃</b>; <b>AChE</b> breaks it down fast."],
    ["Ефекти в органите", "Effects in the organs", "Органи", "Organs", "мишени", "targets",
      "В <b>SA възела</b> β₁ вдига cAMP (ускорява), M₂→Gi го сваля (забавя). <b>β₂</b> разширява бронхите, <b>M₃</b> ги свива. <b>α₁</b> разширява зеницата, <b>M₃</b> я свива. Симпатикусът спира перисталтиката, парасимпатикусът я усилва.",
      "In the <b>SA node</b> β₁ raises cAMP (speeds up), M₂→Gi lowers it (slows down). <b>β₂</b> widens the bronchi, <b>M₃</b> narrows them. <b>α₁</b> dilates the pupil, <b>M₃</b> constricts it. Sympathetic stops peristalsis; parasympathetic drives it."],
    ["Надбъбречна медула → адреналин", "Adrenal medulla → adrenaline", "Медула", "Medulla", "80% адреналин", "80% adrenaline",
      "Преганглионарните влакна стигат направо до <b>хромафинните клетки</b> — „ганглий без аксони“. Те изливат <b>адреналин</b> (≈80%) и норадреналин в кръвта. Хормонът достига и клетки без инервация и удължава ефекта 5–10 пъти.",
      "Preganglionic fibres reach the <b>chromaffin cells</b> directly — a 'ganglion without axons'. They pour <b>adrenaline</b> (≈80%) and noradrenaline into the blood. The hormone reaches even non-innervated cells and prolongs the effect 5–10×."],
    ["Балансът на тялото и лекарствата", "Whole-body balance and drugs", "Баланс", "Balance", "7", "7",
      "И двата дяла имат постоянен <b>тонус</b>, затова единият може и да усили, и да отслаби органа. Атропин (M), пропранолол (β), празозин (α₁), неостигмин (AChE) и хексаметоний (ганглий) местят този баланс — цялото тяло отговаря наведнъж.",
      "Both divisions keep a steady <b>tone</b>, so one division can both raise and lower an organ. Atropine (M), propranolol (β), prazosin (α₁), neostigmine (AChE) and hexamethonium (ganglion) shift this balance — the whole body responds at once."]
  ];
  const STG = SD.map((a, i) => {
    L(a[0], a[1]); L(a[2], a[3]); L(a[4], a[5]); L(a[6], a[7]); EN["#. " + a[0]] = "#. " + a[1];
    [[a[4], a[5]], [String(i + 1), String(i + 1)]].forEach(([b, be]) => { EN[b + ". " + a[0]] = be + ". " + a[1]; EN[b + ". " + a[2]] = be + ". " + a[3]; EN["<span>" + b + "</span>" + a[2]] = "<span>" + be + "</span>" + a[3]; });
    return { t: a[0], short: a[2], badge: a[4], d: a[6] };
  });
  const LVL = ["body", "body", "gang", "var", "org", "med", "body"];
  const DEPTH = { body: 0, org: 1, med: 1, gang: 2, var: 2 };

  // ---------- легенда (3–7 реда; само цветовете в кадъра) ----------
  const LR = {
    sym: [hx(COL.sym), L("симпатикус", "sympathetic")], vag: [hx(COL.vag), L("парасимпатикус (вагус)", "parasympathetic (vagus)")],
    gang: [hx(COL.gang), L("ганглии", "ganglia"), "box"], heart: [hx(COL.heart), L("сърце, съдове", "heart, vessels"), "box"],
    visc: [hx(COL.visc), L("бели дробове, черва, бъбрек", "lungs, gut, kidney"), "box"], cns: [hx(COL.cns), L("мозък, гръбначен мозък", "brain, spinal cord"), "box"],
    epi: [hx(COL.epi), L("адреналин в кръвта", "adrenaline in blood")],
    chainS: [hx(COL.sym), L("симпатикова верига (T1–L2)", "sympathetic chain (T1–L2)")], vagS: [hx(COL.vag), L("вагус, III, сакрален (S2–S4)", "vagus, III, sacral (S2–S4)")],
    spine: [hx(COL.bone), L("гръбнак, гръбначен мозък", "spine, spinal cord"), "box"],
    ach: [hx(COL.ach), L("ацетилхолин (ACh)", "acetylcholine (ACh)")], nachr: [hx(COL.gang), "nAChR (Nₙ)", "box"], na: [hx(COL.na), "Na⁺"],
    mem: [hx(COL.mem), L("мембрана (липиди)", "membrane (lipids)"), "box"], post: [hx(COL.post), L("постганглионарен неврон", "postganglionic neuron"), "box"],
    hex: [hx(COL.drug), L("хексаметоний в порите", "hexamethonium in the pores")],
    ne: [hx(COL.ne), L("норадреналин (NE)", "noradrenaline (NE)")], rec: [hx(COL.rec), L("α/β/M рецептор + G-белтък", "α/β/M receptor + G protein"), "box"],
    ache: [hx(COL.ache), "AChE / NET", "box"], camp: [hx(COL.camp), "cAMP"], drug: [hx(COL.drug), L("лекарство на мишената", "drug on its target")],
    fS: [hx(COL.sym), L("симпатикови влакна (NE)", "sympathetic fibres (NE)")], fV: [hx(COL.vag), L("парасимпатикови влакна (ACh)", "parasympathetic fibres (ACh)")],
    campO: [hx(COL.camp), L("SA възел: cAMP", "SA node: cAMP")], tisR: [hx(COL.heart), L("сърце, бронх", "heart, bronchus"), "box"],
    iris: [hx(COL.iris), L("око (ирис)", "eye (iris)"), "box"], gut: [hx(COL.gut), L("черво, пикочен мехур", "gut, bladder"), "box"],
    pre: [hx(COL.sym), L("преганглионарно влакно", "preganglionic fibre")], achN: [hx(COL.ach), "ACh → Nₙ"], epiM: [hx(COL.epi), L("адреналин", "adrenaline")],
    chro: [hx(COL.chro), L("хромафинни клетки, медула", "chromaffin cells, medulla"), "box"], cortex: [hx(COL.cortex), L("кора на надбъбрека", "adrenal cortex"), "box"],
    rbc: [hx(COL.rbc), L("капиляр с еритроцити", "capillary with RBCs")]
  };
  Object.keys(LR).forEach(k => { const [c, l, sh] = LR[k], i = `<i class="${sh || "dot"}" style="background:${c}"></i>`; if (EN[l]) EN[i + l] = i + EN[l]; });
  const LEGS = [["sym", "vag", "gang", "heart", "visc", "cns"], ["chainS", "vagS", "gang", "spine", "heart", "visc"], ["ach", "nachr", "na", "mem", "post"],
    ["ne", "ach", "rec", "ache", "camp", "mem"], ["fS", "fV", "campO", "tisR", "iris", "gut"], ["pre", "achN", "epiM", "chro", "cortex", "rbc"],
    ["sym", "vag", "gang", "heart", "visc", "cns", "epi"]];
  const LB = {
    brain: L("мозък", "brain"), heart: L("сърце", "heart"), lungs: L("бели дробове", "lungs"), gut: L("черва", "gut"), eyes: L("очи", "eyes"), vess: L("съдове", "vessels"),
    lh: L("страничен рог", "lateral horn"), chain: L("верига", "chain"), vagus: L("вагус", "vagus"), sacral: L("сакрален", "sacral"),
    post: L("постганглионарен", "postganglionic"), sa: L("SA възел", "SA node"), bron: L("бронх", "bronchus"), pupil: L("зеница", "pupil"), gutO: L("черво", "gut"),
    blad: L("мехур", "bladder"), adr: L("надбъбрек", "adrenal"), chro: L("хромафинни кл.", "chromaffin cells"), epi: L("адреналин", "adrenaline"), cap: L("капиляр", "capillary")
  };

  // ---------- макет (докато моделът липсва): копие на model-ref.js, същите имена ----------
  const MREF = (function () {
    const cl = (x, a, b) => Math.max(a, Math.min(b, x));
    const M = {
      params0: () => ({ sym: 15, vag: 45, atr: 0, prop: 0, epiInf: 0, neo: 0, praz: 0, hex: 0, NEmax: 100, AChmax: 100, EpiAdr: 45, kinf: 0.6, kneo: 3, kswn: 1.5,
        Kb1: 55, Kb2: 60, Ka: 45, Km: 45, Sh: 65, Vh: 97, HR0: 100, tNE: 2, tACh: 0.3, tEpi: 120, tHR: 3, tPup: 2, tBr: 4, tGi: 6, tDet: 4 }),
      core(s, p) {
        const gg = 1 - 0.95 * (p.hex || 0) / 100, fS = (p.sym / 100) * gg, fV = (p.vag / 100) * gg;
        const NEt = p.NEmax * fS, ACht = p.AChmax * fV * (1 + p.kneo * (p.neo || 0) / 100), Epit = p.EpiAdr * fS + p.kinf * (p.epiInf || 0);
        const NE = Math.max(0, s.NE), ACh = Math.max(0, s.ACh), Epi = Math.max(0, s.Epi), bp = 1 - (p.prop || 0) / 100, ba = 1 - (p.atr || 0) / 100, bz = 1 - (p.praz || 0) / 100;
        const Ab1 = NE + Epi, Ab2 = 0.3 * NE + Epi, Aa = NE + 0.5 * Epi;
        const b1 = Ab1 / (Ab1 + p.Kb1) * bp, b2 = Ab2 / (Ab2 + p.Kb2) * bp, a1 = Aa / (Aa + p.Ka) * bz, m = ACh / (ACh + p.Km) * ba;
        const cAMP = (0.3 + b1 + 0.3 * b2) * (1 - 0.6 * m), HRt = cl(p.HR0 + p.Sh * b1 - p.Vh * m, 35, 210), pupt = cl(6.0 - 4.2 * m + 2.6 * a1, 1.5, 9);
        const brt = cl(100 + 40 * b2 - 45 * m, 45, 150), git = cl(100 * (0.3 + 1.4 * m) * (1 - 0.6 * fS), 3, 220), dett = cl(0.1 + 0.9 * m, 0, 1);
        const SV = 70 * (1 + 0.6 * b1), CO = s.HR * SV / 1000, TPR = cl(1 + 1.3 * a1 - 0.35 * b2, 0.3, 3.5), MAP = cl(93 * Math.pow(CO / 5.24, 0.2) * Math.pow(TPR / 1.196, 0.8), 40, 200);
        return { NEt, ACht, Epit, HRt, pupt, brt, git, dett, b1: 100 * b1, b2: 100 * b2, a1: 100 * a1, M: 100 * m, cAMP, CO, SV, MAP, TPR };
      },
      derived(s, p) { const d = M.core(s, p); return { b1: d.b1, b2: d.b2, a1: d.a1, M: d.M, cAMP: d.cAMP, CO: d.CO, SV: d.SV, MAP: d.MAP, TPR: d.TPR }; },
      init(p) { const gg = 1 - 0.95 * (p.hex || 0) / 100, fS = (p.sym / 100) * gg, fV = (p.vag / 100) * gg;
        const s = { NE: p.NEmax * fS, ACh: p.AChmax * fV * (1 + p.kneo * (p.neo || 0) / 100), Epi: p.EpiAdr * fS + p.kinf * (p.epiInf || 0), HR: 70, pup: 4, br: 100, gi: 100, det: 0.5 };
        const d = M.core(s, p); s.HR = d.HRt; s.pup = d.pupt; s.br = d.brt; s.gi = d.git; s.det = d.dett; return s; }
    };
    return M;
  })();
  function MOCK() {
    const t = (typeof performance !== "undefined" ? performance.now() : Date.now()) / 1000, M = (window.__M && window.__M[ID]) || MREF;
    const p = Object.assign(M.params0(), { sym: 15 + 8 * Math.sin(t * 0.11), vag: 45 + 12 * Math.sin(t * 0.07) }), s = M.init(p);
    return Object.assign({ t }, s, M.derived(s, p), { p });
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
    let n = 0; const gs = list.map(g => { const q = g.index ? g.toNonIndexed() : g; if (!q.attributes.normal) q.computeVertexNormals(); n += q.attributes.position.count; return q; });
    const P = new Float32Array(n * 3), N = new Float32Array(n * 3), A = new Float32Array(n); let o = 0, hasA = false;
    gs.forEach((q, i) => { P.set(q.attributes.position.array, o * 3); N.set(q.attributes.normal.array, o * 3); if (q.attributes.al) { A.set(q.attributes.al.array, o); hasA = true; } o += q.attributes.position.count; if (q !== list[i]) q.dispose(); list[i].dispose(); });
    const g = new T.BufferGeometry(); g.setAttribute("position", new T.BufferAttribute(P, 3)); g.setAttribute("normal", new T.BufferAttribute(N, 3)); if (hasA) g.setAttribute("al", new T.BufferAttribute(A, 1)); return g;
  }
  const sph = (T, r, x, y, z, s) => { const g = new T.SphereGeometry(r, s || 10, Math.max(6, ((s || 10) * 0.7) | 0)); g.translate(x || 0, y || 0, z || 0); return g; };
  function lumpy(T, r, x, y, z, seed, sx, sy, sz, amp, seg) {
    const lo = LOW(), g = new T.SphereGeometry(1, seg || (lo ? 16 : 22), seg ? Math.round(seg * 0.75) : (lo ? 12 : 16)), p = g.attributes.position, f = 2.3, ph = seed * 1.7, a = amp == null ? 0.1 : amp;
    for (let i = 0; i < p.count; i++) { const X = p.getX(i), Y = p.getY(i), Z = p.getZ(i), d = 1 + a * (Math.sin(X * f + ph) * Math.cos(Y * f * 1.3 - Z * f) + 0.6 * Math.sin(Y * f * 2.3 + Z * f * 1.9 + ph) + 0.4 * Math.cos(X * f * 3.1 - Y * f * 2.7 + Z * f * 3.7 + ph));
      p.setXYZ(i, X * d * r * (sx || 1) + x, Y * d * r * (sy || 1) + y, Z * d * r * (sz || 1) + z); }
    g.computeVertexNormals(); return g;
  }
  // тръба по точки + атрибут al (дължина по оста, за импулсите)
  function tubeG(T, pts, r, seg, rs, alK) {
    const cur = new T.CatmullRomCurve3(pts.map(p => VV(T, p)), false, "centripetal"), g = new T.TubeGeometry(cur, seg || 32, r, rs || 8, false), uv = g.attributes.uv, n = uv.count, al = new Float32Array(n), Lc = cur.getLength() * (alK || 1);
    for (let i = 0; i < n; i++) al[i] = uv.getX(i) * Lc;
    g.setAttribute("al", new T.BufferAttribute(al, 1)); return g;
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
    for (let i = 0; i < n; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i), f = 0.82 + 0.16 * Math.sin(x * 1.3 + y * 0.9) * Math.cos(z * 1.1 - y * 0.7); c[3 * i] = b.r * f; c[3 * i + 1] = b.g * f; c[3 * i + 2] = b.b * f; }
    g.setAttribute("color", new T.BufferAttribute(c, 3)); return g;
  }
  const ld = (ctx, T, url) => (typeof MK !== "undefined" && MK.loadMesh ? MK.loadMesh(T, url).then(g => (ctx.dead ? null : g.clone())) : Promise.reject(new Error("MK")));
  function scaleBar(T, len, label, size) {
    try { if (window.S1K && S1K.scale) return S1K.scale(T, len, label, { size: size || 0.4, th: len * 0.012 }); } catch (e) { /* без линийка */ }
    return null;
  }
  // полупрозрачна обвивка (Френел): везикули, капиляр, кора
  function shellMat(T, hex, op, o, real) {
    const m = physMat(T, hex, Object.assign({ transparent: true, depthWrite: false, side: T.DoubleSide, roughness: 0.35 }, o || {}), real);
    m.onBeforeCompile = sh => { sh.fragmentShader = sh.fragmentShader.replace("#include <dithering_fragment>", `#include <dithering_fragment>
{float fr=pow(1.0-abs(dot(normalize(vNormal),normalize(vViewPosition))),2.0);gl_FragColor.a=mix(${op.toFixed(3)},min(1.0,${op.toFixed(3)}*3.2+0.25),fr);}`); };
    return m;
  }
  // нервно влакно: импулси по дължината (al), гъстота ∝ честота
  function nerveMat(T, hex, real, U, o) {
    const m = physMat(T, hex, Object.assign({ roughness: 0.42, emissive: lin(T, hex), emissiveIntensity: 1, clearcoat: real ? 0.35 : 0 }, o || {}), real);
    m.onBeforeCompile = sh => {
      sh.uniforms.uPh = U.ph; sh.uniforms.uDen = U.den; sh.uniforms.uAmp = U.amp; sh.uniforms.uBase = U.base;
      sh.vertexShader = sh.vertexShader.replace("#include <common>", "#include <common>\nattribute float al;varying float vAl;").replace("#include <begin_vertex>", "#include <begin_vertex>\nvAl=al;");
      sh.fragmentShader = sh.fragmentShader.replace("#include <common>", "#include <common>\nuniform float uPh,uDen,uAmp,uBase;varying float vAl;")
        .replace("#include <emissivemap_fragment>", "#include <emissivemap_fragment>\n{float x=fract(vAl*uDen-uPh);float pl=exp(-pow((x-0.5)*6.0,2.0));totalEmissiveRadiance*=uBase+uAmp*pl;}");
    };
    return m;
  }
  // мембрана с дебелина: горна/долна повърхност (глави) + стени в разрез (глави | опашки | глави)
  function sheetGeo(T, f, x0, x1, z0, z1, nx, nz, th) {
    const P = [], N = [], D = [], I = [], n = new T.Vector3(), e = 0.05;
    const nrm = (x, z) => n.set(-(f(x + e, z) - f(x - e, z)) / (2 * e), 1, -(f(x, z + e) - f(x, z - e)) / (2 * e)).normalize();
    const vtx = (x, z, d, ox, oz) => { nrm(x, z); const y = f(x, z); P.push(x + n.x * d * th / 2, y + n.y * d * th / 2, z + n.z * d * th / 2); if (ox == null) N.push(n.x * Math.sign(d), n.y * Math.sign(d), n.z * Math.sign(d)); else N.push(ox, 0, oz); D.push(d); };
    [1, -1].forEach(sd => { const b = P.length / 3;
      for (let j = 0; j <= nz; j++) for (let i = 0; i <= nx; i++) vtx(x0 + (x1 - x0) * i / nx, z0 + (z1 - z0) * j / nz, sd);
      for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) { const a = b + j * (nx + 1) + i, bb = a + 1, c = a + nx + 1, d = c + 1; if (sd > 0) I.push(a, c, bb, bb, c, d); else I.push(a, bb, c, bb, d, c); } });
    const RW = [1, 0.62, -0.62, -1];
    const wall = (pts, ox, oz) => { const b = P.length / 3; pts.forEach(([x, z]) => RW.forEach(d => vtx(x, z, d, ox, oz)));
      for (let k = 0; k < pts.length - 1; k++) for (let r = 0; r < 3; r++) { const a = b + k * 4 + r, c = a + 4; I.push(a, c, a + 1, a + 1, c, c + 1); } };
    const ex = [], ez = []; for (let i = 0; i <= nx; i++) ex.push(x0 + (x1 - x0) * i / nx); for (let j = 0; j <= nz; j++) ez.push(z0 + (z1 - z0) * j / nz);
    wall(ex.map(x => [x, z0]), 0, -1); wall(ex.map(x => [x, z1]), 0, 1); wall(ez.map(z => [x0, z]), -1, 0); wall(ez.map(z => [x1, z]), 1, 0);
    const g = new T.BufferGeometry(); g.setAttribute("position", new T.Float32BufferAttribute(P, 3)); g.setAttribute("normal", new T.Float32BufferAttribute(N, 3)); g.setAttribute("dep", new T.Float32BufferAttribute(D, 1)); g.setIndex(I); return g;
  }
  // двуслой на лист: липидните глави са релефни (нормалата се огъва по височината на всяка глава), с разместване и различен тон;
  // holes = брой отвори (x, z, r в координатите на средната повърхност): там минава вграден белтък и той се вижда направо;
  // notch = отворът продължава до предния срез (белтъкът се вижда в профил, както в учебник)
  function memMat(T, real, tint, tk, holes, notch) {
    const m = physMat(T, COL.mem, { roughness: 0.5, side: T.DoubleSide, clearcoat: real ? 0.3 : 0, clearcoatRoughness: 0.45, envMapIntensity: 0.5 }, real), NH = holes || 0;
    const U = { uH: { value: lin(T, COL.mem) }, uTl: { value: lin(T, COL.memT) }, uTint: { value: lin(T, tint || COL.mem) }, uTk: { value: tk || 0 } };
    if (NH) { U.uHo = { value: [] }; for (let i = 0; i < NH; i++) U.uHo.value.push(new T.Vector3(0, 0, 0)); m.userData.holes = U.uHo.value; }
    m.extensions = { derivatives: true };
    m.onBeforeCompile = sh => {
      Object.assign(sh.uniforms, U);
      sh.vertexShader = sh.vertexShader.replace("#include <common>", "#include <common>\nattribute float dep;varying float vDep;varying vec3 vLP;varying vec2 vMP;").replace("#include <begin_vertex>", "#include <begin_vertex>\nvDep=dep;vLP=position;vMP=position.xz-normal.xz*2.1;");
      sh.fragmentShader = sh.fragmentShader.replace("#include <common>", "#include <common>\nuniform vec3 uH,uTl,uTint;uniform float uTk;varying float vDep;varying vec3 vLP;varying vec2 vMP;" + (NH ? "uniform vec3 uHo[" + NH + "];" : ""))
        .replace("#include <clipping_planes_fragment>", "#include <clipping_planes_fragment>" + (NH ? "\nfor(int i=0;i<" + NH + ";i++){vec3 ho=uHo[i];vec2 dd=vMP-ho.xy;" + (notch ? "if(dd.y>0.0)dd.y=0.0;" : "") + "if(ho.z>0.0&&dot(dd,dd)<ho.z*ho.z)discard;}" : ""))
        .replace("#include <color_fragment>", `#include <color_fragment>
float mHb=0.0;
{float d=abs(vDep);vec2 q=vLP.xz/1.45;q.x+=0.5*floor(q.y);vec2 id=floor(q);float ja=fract(sin(dot(id,vec2(12.9898,78.233)))*43758.5453),jb=fract(ja*61.7);
 vec2 c=fract(q)-0.5-0.14*(vec2(ja,jb)-0.5);float hb=smoothstep(0.42,0.06,length(c));
 float s=(vLP.x+vLP.z)/1.45;float wb=smoothstep(0.5,0.1,abs(fract(s)-0.5)+0.25*abs(fract(vDep*1.3)-0.5));
 float face=step(0.985,d);vec3 col;
 if(d>0.6){col=uH*(0.6+0.42*mix(wb,hb,face))*(1.0+face*0.3*(jb-0.5));}else{col=uTl*(0.72+0.22*sin(s*9.4));}
 mHb=hb*face;
 diffuseColor.rgb=mix(col,uTint,uTk);}`)
        .replace("#include <normal_fragment_maps>", `#include <normal_fragment_maps>
{vec3 sp=-vViewPosition;vec3 sx=dFdx(sp),sy=dFdy(sp);float kb=0.5*length(sx)/max(1e-6,length(dFdx(vLP)));float hx=dFdx(mHb)*kb,hy=dFdy(mHb)*kb;
 vec3 Ra=cross(sy,normal),Rb=cross(normal,sx);float det=dot(sx,Ra);vec3 gr=sign(det)*(hx*Ra+hy*Rb);normal=normalize(abs(det)*normal-gr);}`);
    };
    m.customProgramCacheKey = () => "ansMem" + NH + (notch ? "n" : "");
    return m;
  }
  // център и радиус на вградената в двуслоя част на белтъка (|y| < 2 nm в неговите координати) → отвор (x, z, r) в листа
  function holeAt(mesh, out, pad) {
    const P = mesh.geometry.attributes.position.array; let cx = 0, cz = 0, n = 0, r2 = 0;
    for (let i = 0; i < P.length; i += 3) if (Math.abs(P[i + 1]) < 2) { cx += P[i]; cz += P[i + 2]; n++; }
    if (!n) { out.set(mesh.position.x, mesh.position.z, 2.3); return; } cx /= n; cz /= n;
    for (let i = 0; i < P.length; i += 3) if (Math.abs(P[i + 1]) < 2) { const dx = P[i] - cx, dz = P[i + 2] - cz; r2 += dx * dx + dz * dz; }
    _v[4].set(cx, 0, cz).applyQuaternion(mesh.quaternion).add(mesh.position); out.set(_v[4].x, _v[4].z, Math.sqrt(r2 / n) * 1.12 + (pad == null ? 0.25 : pad));
  }
  // =====================================================================================
  // НИВО 1: ТЯЛО (рамка R: модел в метри × 3; седнала поза, лице към +z; дясната страна е x < 0)
  // =====================================================================================
  const FW = 1.45, BS = 3, BD = [0.044, 0.0035, 0.309, -0.027], HEART = [0.022, 0.48, 0.024];
  function nU() { return { ph: { value: 0 }, den: { value: 8 }, amp: { value: 1 }, base: { value: 0.12 } }; }
  function buildBody(ctx, T, G) {
    const g = new T.Group(); g.name = "lvBody"; G.scene.add(g); ctx.LV.body = { g, base: 1 };
    const R = new T.Group(); R.scale.setScalar(BS); R.position.set(0, -0.19 * BS, -0.18 * BS); g.add(R); ctx.bR = R;
    const k = ctx.low ? 0.55 : 1; ctx.bk = k; ctx.bA = {};
    ctx.bp = { epi: pool(T, R, new T.SphereGeometry(1, 10, 8), pmat(T, COL.epi, { emissiveIntensity: 0.25, roughness: 0.4 }), 90, 4) };
    ctx.hgB = new T.Group(); R.add(ctx.hgB);
    ld(ctx, T, "m/patient.txt").then(geo => { if (geo) onBody(ctx, T, geo); }).catch(e => { if (!ctx.dead) console.warn("ans-3d: body", e && e.message); });
    // сърцето от ЕКГ (един модел за тялото и за органите)
    if (typeof makeRealHeart === "function") makeRealHeart(G).then(H => {
      if (ctx.dead) return; ctx.H = H;
      if (!ctx.real && G.scene.environment) { G.scene.environment.dispose(); G.scene.environment = null; }
      H.items.forEach(it => { if (!ctx.real) { it.mesh.material.clearcoat = 0; it.mesh.material.envMapIntensity = 0.3; } });
      const bb = new T.Box3(), v = new T.Vector3(); H.items.forEach(it => { for (let j = 0; j < it.B.length; j += 3) bb.expandByPoint(v.set(it.B[j], it.B[j + 1], it.B[j + 2])); });
      ctx.hBB = bb; const c = bb.getCenter(new T.Vector3()); H.root.position.copy(c).multiplyScalar(-1);
      const sgn = H.apex.x > H.avC.x ? 1 : -1; ctx.saLoc = new T.Vector3(H.avC.x - sgn * 0.95, H.avC.y + 1.25, H.avC.z + 0.35).sub(c);
      const s = 0.095 / Math.max(1e-6, H.avC.distanceTo(H.apex)); ctx.hsB = s; ctx.hgB.position.set(HEART[0], HEART[1], HEART[2]); ctx.hgB.quaternion.setFromEuler(new T.Euler(-0.1, 0, 0.36, "XYZ"));
      if (ctx.hgO) ctx.hgO.userData.s = 1.55 / Math.max(1e-6, bb.max.y - bb.min.y);
      ctx.hgB.add(H.root); ctx.hParent = ctx.hgB; if (ctx.si >= 0) placeHeart(ctx, LVL[ctx.si]);
      const sa = new T.Mesh(lumpy(T, 0.22, 0, 0, 0, 4, 1.5, 0.7, 0.7, 0.12, 14), glowMat(T, COL.camp, 0.35)); sa.position.copy(ctx.saLoc); sa.renderOrder = 6; H.root.parent.add(sa); ctx.saM = sa;
    }).catch(e => { if (!(e && e.dead) && !ctx.dead) console.warn("ans-3d: heart", e && e.message); });
  }
  function placeHeart(ctx, lv) {
    if (!ctx.H) return; const tgt = lv === "org" && ctx.hgO ? ctx.hgO : ctx.hgB;
    if (ctx.hParent !== tgt) { tgt.add(ctx.H.root); if (ctx.saM) tgt.add(ctx.saM); ctx.hParent = tgt; }
  }
  function skinShader(m, U) {
    m.onBeforeCompile = sh => { sh.uniforms.uOp = U.uOp;
      sh.vertexShader = sh.vertexShader.replace("#include <common>", "#include <common>\nattribute float aF;varying float vF;").replace("#include <begin_vertex>", "#include <begin_vertex>\nvF=aF;");
      sh.fragmentShader = sh.fragmentShader.replace("#include <common>", "#include <common>\nuniform float uOp;varying float vF;")
      .replace("#include <dithering_fragment>", "#include <dithering_fragment>\n{float fr=pow(1.0-abs(dot(normalize(vNormal),normalize(vViewPosition))),1.7);gl_FragColor.a=mix(uOp,0.96*min(1.0,uOp*6.0),fr)*vF;}"); };
  }
  // височина на седалището (моделът е в седнала поза) — опорна точка за таза; столът е махнат
  function seatY(P, n) {
    let yb = 9;
    for (let i = 0; i < n; i++) { const x = P[3 * i], y = P[3 * i + 1], z = P[3 * i + 2]; if (Math.abs(x) < 0.2 && z > -0.16 && z < 0.14 && y < 0.15 && y < yb) yb = y; }
    return yb;
  }
  // само глава и труп: частта на мрежата, свързана с темето, без ръцете (под раменете) и краката; срезовете избледняват
  function torsoOnly(T, g) {
    const sstep = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
    const P = g.attributes.position.array, n = P.length / 3, I = g.index.array, ok = new Uint8Array(n), fd = new Float32Array(n);
    let seed = 0, ym = -9;
    for (let i = 0; i < n; i++) { const x = Math.abs(P[3 * i]), y = P[3 * i + 1], z = P[3 * i + 2];
      const arm = x > 0.17 ? 1 - (1 - sstep(0.47, 0.56, y)) * sstep(0.17, 0.2, x) : 1, leg = y < 0.27 ? 1 - sstep(0.105, 0.165, z) * (1 - sstep(0.2, 0.27, y)) : 1, low = sstep(-0.02, 0.03, y);
      fd[i] = arm * leg * low; ok[i] = fd[i] > 0.002 ? 1 : 0; if (y > ym) { ym = y; seed = i; } }
    const par = new Int32Array(n); for (let i = 0; i < n; i++) par[i] = i;
    const find = v => { while (par[v] !== v) { par[v] = par[par[v]]; v = par[v]; } return v; };
    for (let f = 0; f < I.length; f += 3) { const a = I[f], b = I[f + 1], c = I[f + 2]; if (ok[a] && ok[b] && ok[c]) { const ra = find(a); par[find(b)] = ra; par[find(c)] = ra; } }
    const root = find(seed), map = new Int32Array(n).fill(-1), idx = []; let m = 0;
    for (let f = 0; f < I.length; f += 3) { const a = I[f], b = I[f + 1], c = I[f + 2]; if (!(ok[a] && ok[b] && ok[c]) || find(a) !== root) continue;
      [a, b, c].forEach(v => { if (map[v] < 0) map[v] = m++; idx.push(map[v]); }); }
    const out = new T.BufferGeometry();
    ["position", "normal", "color"].forEach(k => { const at = g.attributes[k]; if (!at) return; const sz = at.itemSize, src = at.array, dst = new Float32Array(m * sz);
      for (let i = 0; i < n; i++) { const j = map[i]; if (j >= 0) for (let c = 0; c < sz; c++) dst[j * sz + c] = src[i * sz + c]; }
      out.setAttribute(k, new T.BufferAttribute(dst, sz)); });
    const fo = new Float32Array(m); for (let i = 0; i < n; i++) if (map[i] >= 0) fo[map[i]] = fd[i];
    // тъмното облекло и косата на модела → в тона на кожата (иначе остават тъмни ивици при срезовете)
    const cl = out.attributes.color;
    if (cl) { const c = cl.array; let r = 0, gg = 0, b = 0, k = 0;
      const sk = i => c[3 * i] + c[3 * i + 1] + c[3 * i + 2] > 0.9 && c[3 * i] > 1.2 * c[3 * i + 2];
      for (let i = 0; i < m; i++) if (sk(i)) { r += c[3 * i]; gg += c[3 * i + 1]; b += c[3 * i + 2]; k++; }
      if (k) { r /= k; gg /= k; b /= k; for (let i = 0; i < m; i++) if (!sk(i)) { c[3 * i] = r; c[3 * i + 1] = gg; c[3 * i + 2] = b; } } }
    out.setAttribute("aF", new T.BufferAttribute(fo, 1)); out.setIndex(idx);
    return out;
  }
  function placeBrain(ctx, T, R, o, head) {
    const h = new T.Group(); h.add(o); h.rotation.y = 0.888; ORG.fit(h, 1);
    o.traverse(m => { if (m.isMesh) { m.material.depthWrite = false; m.renderOrder = 1.2; } });
    const B = new T.Group(); B.add(h); B.updateMatrixWorld(true);
    const pts = [], v = new T.Vector3();
    h.traverse(m => { if (!m.isMesh) return; m.updateMatrixWorld(true); const a = m.geometry.attributes.position, st = Math.max(1, Math.floor(a.count / 3000)); for (let i = 0; i < a.count; i += st) pts.push(v.fromBufferAttribute(a, i).applyMatrix4(m.matrixWorld).clone()); });
    let bb = new T.Box3().setFromPoints(pts); const Hh = bb.max.y - bb.min.y;
    let sx = 0, c = 0; pts.forEach(p => { if (p.y < bb.min.y + 0.2 * Hh) { sx += p.x; c++; } }); const xb = c ? sx / c : 0;
    if (xb < (bb.min.x + bb.max.x) / 2) { h.rotation.y += Math.PI; h.position.x = -h.position.x; h.position.z = -h.position.z; pts.forEach(p => { p.x = -p.x; p.z = -p.z; }); bb = new T.Box3().setFromPoints(pts); }
    const Lx = bb.max.x - bb.min.x, zc = (bb.min.z + bb.max.z) / 2;
    const Lb = clamp(0.8 * (head.zF - head.zB), 0.14, 0.18), k = Lb / Lx; B.rotation.y = Math.PI / 2; B.scale.setScalar(k);
    const cy = (bb.min.y + bb.max.y) / 2, cz = (head.zB + head.zF) / 2 - 0.006, yTop = head.top - 0.014, ccx = (bb.min.x + bb.max.x) / 2;
    B.position.set(-k * zc, yTop - k * (bb.max.y - cy) - k * cy, cz + k * ccx);
    R.add(B); return B;
  }
  function onBody(ctx, T, g) {
    if (ctx.dead) return; const R = ctx.bR, real = ctx.real, V = (x, y, z) => new T.Vector3(x, y, z), lo = ctx.low;
    g.computeVertexNormals(); const P = g.attributes.position.array, n = P.length / 3;
    // --- опорни точки от геометрията ---
    let top = -9, zB = 9, zF = -9, mz = -9, my = 0.75;
    for (let i = 0; i < n; i++) { const x = P[3 * i], y = P[3 * i + 1], z = P[3 * i + 2]; if (y > top) top = y;
      if (Math.abs(x) < 0.03 && y > 0.83 && y < 0.87) { if (z < zB) zB = z; if (z > zF) zF = z; }
      if (Math.abs(x) < 0.02 && y > 0.735 && y < 0.775 && z > mz) { mz = z; my = y; } }
    if (zB > 1) { zB = -0.09; zF = 0.115; }
    const BZ = []; for (let k = 0; k <= 44; k++) { const y0 = 0.02 + k * 0.02; let m = 9; for (let i = 0; i < n; i++) { const x = P[3 * i], y = P[3 * i + 1], z = P[3 * i + 2]; if (Math.abs(x) < 0.03 && Math.abs(y - y0) < 0.011 && z < m) m = z; } BZ.push(m > 1 ? null : m); }
    for (let k = 0; k < BZ.length; k++) if (BZ[k] == null) { let a = k, b = k; while (a > 0 && BZ[a] == null) a--; while (b < BZ.length - 1 && BZ[b] == null) b++; BZ[k] = BZ[a] != null ? BZ[a] : BZ[b] != null ? BZ[b] : -0.12; }
    const BS2 = BZ.map((z, k) => (BZ[Math.max(0, k - 1)] + 2 * z + BZ[Math.min(BZ.length - 1, k + 1)]) / 4);
    const backZ = y => { const f = clamp((y - 0.02) / 0.02, 0, 43.999), i = Math.floor(f), w = f - i; return BS2[i] + (BS2[i + 1] - BS2[i]) * w; };
    const dzS = y => (y > 0.66 ? 0.045 : y > 0.6 ? 0.045 + (0.66 - y) / 0.06 * 0.025 : y > 0.34 ? 0.07 : y > 0.14 ? 0.075 : 0.055);
    const colZ = y => backZ(y) + dzS(y); ctx.colZ = colZ;
    // глаза
    const ye = my + 0.062; let zE = -9; for (let i = 0; i < n; i++) { const x = P[3 * i], y = P[3 * i + 1], z = P[3 * i + 2]; if (Math.abs(Math.abs(x) - 0.032) < 0.01 && Math.abs(y - ye) < 0.01 && z > zE) zE = z; }
    if (zE < -1) zE = zF - 0.005; const eyeZ = zE - 0.013;
    // --- кожа ---
    const U = ctx.skinU = { uOp: { value: 0.14 } };
    const tg = torsoOnly(T, g);
    const pre = new T.Mesh(tg, new T.MeshBasicMaterial({ colorWrite: false, depthWrite: true, transparent: true, polygonOffset: true, polygonOffsetFactor: 1, polygonOffsetUnits: 2 })); pre.renderOrder = 2.5; R.add(pre);
    const sm = real ? new T.MeshPhysicalMaterial({ vertexColors: true, roughness: 0.56, clearcoat: lo ? 0 : 0.14, clearcoatRoughness: 0.5, envMapIntensity: 0.5, transparent: true, depthWrite: true })
      : new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.8, envMapIntensity: 0.2, transparent: true, depthWrite: true });
    skinShader(sm, U); sm.depthFunc = T.LessEqualDepth; const skin = new T.Mesh(tg, sm); skin.renderOrder = 3; R.add(skin);
    const yb = seatY(P, n);
    // --- мозък ---
    const head = { top, zB, zF }, Hp = V(0, top - 0.09, (zB + zF) / 2 + 0.006);
    const fallback = () => { const m = new T.Mesh(lumpy(T, 1, 0, Hp.y + 0.035, Hp.z - 0.01, 3, 0.068, 0.06, 0.08, 0.05), physMat(T, COL.cns, { roughness: 0.6, transparent: true, opacity: 0.5, depthWrite: false }, real)); m.renderOrder = 1.2; R.add(m); };
    if (window.ORG && ORG.load) ORG.load("brain", { transparent: true, opacity: real ? 0.42 : 0.5, clearcoat: 0.3 }).then(o => { if (ctx.dead) { if (o.userData.dispose) o.userData.dispose(); return; } (ctx.orgD = ctx.orgD || []).push(o.userData.dispose); placeBrain(ctx, T, R, o, head); try { ORG.credit(ctx.G.cv.parentElement, ["brain"]); credVis(ctx, LVL[Math.max(0, ctx.si)]); } catch (e) { /* без кредит */ } }).catch(e => { if (!ctx.dead) { console.warn("ans-3d: brain", e && e.message); fallback(); } });
    else fallback();
    // --- гръбнак (процедурен): C1–L5 + кръстец ---
    const yC1 = my + 0.012, yL5 = yb + 0.13, NV = 24, hb = [], seg = []; for (let k = 0; k < NV; k++) hb.push(k < 7 ? 1.5 : k < 19 ? 2.2 : 2.9);
    const tot = hb.reduce((a, b) => a + b * 1.25, 0), ks = (yC1 - yL5) / tot; let yy = yC1; const vt = [];
    for (let k = 0; k < NV; k++) { const h = hb[k] * ks, d = h * 0.25; vt.push({ y: yy - h / 2, h, r: k < 7 ? 0.0085 : k < 19 ? 0.0115 + 0.004 * (k - 7) / 12 : 0.017 + 0.002 * (k - 19) / 5 }); yy -= h + d; }
    ctx.vt = vt; const vy = k => vt[clamp(k, 0, NV - 1)].y;
    { const prof = []; for (let j = 0; j <= 10; j++) { const u = j / 10, w = 1 - 0.13 * Math.sin(Math.PI * u); prof.push(new T.Vector2(Math.max(0.001, w * (j === 0 || j === 10 ? 0.92 : 1)), u - 0.5)); }
      const vg = new T.LatheGeometry(prof, lo ? 14 : 20), bm = physMat(T, COL.bone, { roughness: 0.62, clearcoat: real ? 0.2 : 0 }, real), im = new T.InstancedMesh(vg, bm, NV + 2);
      vt.forEach((o, k) => { _v[0].set(0, o.y, colZ(o.y)); _v.s.set(o.r, o.h, o.r * 0.82); _m[0].compose(_v[0], _q[5], _v.s); im.setMatrixAt(k, _m[0]); });
      const ys = yL5 - 0.02; _v[0].set(0, ys - 0.03, colZ(ys - 0.03) - 0.005); _q[0].setFromEuler(_v.e.set(-0.5, 0, 0)); _v.s.set(0.022, 0.07, 0.012); _m[0].compose(_v[0], _q[0], _v.s); im.setMatrixAt(NV, _m[0]);
      _v[0].set(0, ys - 0.075, colZ(ys - 0.075) + 0.004); _v.s.set(0.01, 0.025, 0.007); _m[0].compose(_v[0], _q[0], _v.s); im.setMatrixAt(NV + 1, _m[0]);
      im.instanceMatrix.needsUpdate = true; im.renderOrder = 1; R.add(im); ctx.spine = im; }
    // --- нервни материали (общи за всички нива) ---
    const NM = ctx.NM;
    const cordZ = y => colZ(y) - 0.028, tw = y => (y > 0.6 ? 0.024 : y > 0.34 ? 0.032 : y > 0.14 ? 0.026 : 0.014), tz = y => colZ(y) + (y > 0.6 ? 0.014 : y > 0.34 ? -0.004 : 0.012);
    const fib = (list, mat, ro) => { if (!list.length) return null; const m = new T.Mesh(merge(T, list), mat); m.renderOrder = ro || 2; R.add(m); return m; };
    // гръбначен мозък (полупрозрачен) с интермедиолатералните колони T1–L2
    { const cp = []; for (let y = Hp.y - 0.05; y > vy(20); y -= 0.02) cp.push(V(0, y, cordZ(y))); cp.unshift(V(0, Hp.y - 0.02, Hp.z - 0.035));
      const cm = physMat(T, COL.cns, { roughness: 0.55, transparent: true, opacity: 0.55, depthWrite: false }, real), cg = tubeG(T, cp, 0.0058, 60, 10); const c = new T.Mesh(cg, cm); c.renderOrder = 1.4; R.add(c);
      const cq = [V(0, vy(20), cordZ(vy(20))), V(0, vy(22), cordZ(vy(22)) + 0.004), V(0, yL5 - 0.06, colZ(yL5 - 0.06) - 0.012)]; R.add(new T.Mesh(tubeG(T, cq, 0.0028, 20, 8), cm));
      const lh = [-1, 1].map(s => { const pts = []; for (let k = 7; k <= 20; k++) pts.push(V(s * 0.0042, vy(k), cordZ(vy(k)) + 0.001)); return tubeG(T, pts, 0.0024, 40, 6); });
      fib(lh, NM.sPre, 1.5); ctx.bA.lh = V(0.004, vy(11), cordZ(vy(11))); }
    // симпатикови стволове с ганглиите (C2, C6, звездовиден, T2–L5, S1–S4, impar)
    const gy = [vy(1) - 0.004, vy(5), (vy(6) + vy(7)) / 2]; for (let k = 8; k < NV; k++) gy.push(vy(k)); for (let k = 1; k <= 4; k++) gy.push(yL5 - 0.012 - k * 0.019);
    const gP = (s, y) => V(s * tw(y), y, tz(y)), gangPos = [];
    const trunks = [-1, 1].map(s => { const pts = [V(s * 0.022, vy(1) + 0.02, tz(vy(1)) + 0.004)]; gy.forEach(y => { const p = gP(s, y); pts.push(p); gangPos.push([p, y === gy[0] ? 2.4 : y === gy[2] ? 1.6 : 1, s]); }); pts.push(V(0, yL5 - 0.1, colZ(yL5 - 0.1) + 0.01)); return tubeG(T, pts, 0.0034, 140, 8); });
    gangPos.push([V(0, yL5 - 0.1, colZ(yL5 - 0.1) + 0.01), 1, 0]);
    fib(trunks, NM.sPre, 2);
    // бели rami T1–L2 (преганглионарни)
    const wr = []; [-1, 1].forEach(s => { for (let k = 7; k <= 20; k++) { const y = vy(k), gpp = gP(s, y - 0.006); wr.push(tubeG(T, [V(s * 0.0045, y, cordZ(y) + 0.002), V(s * 0.013, y - 0.003, cordZ(y) + 0.009), V(s * 0.022, y - 0.005, (cordZ(y) + gpp.z) / 2 + 0.004), gpp], 0.0019 * FW, 10, 5)); } });
    fib(wr, NM.sPre, 2);
    // предни органни точки
    const HC = V(HEART[0], HEART[1], HEART[2]), SA = V(HEART[0] - 0.035, HEART[1] + 0.03, HEART[2] + 0.01), CP = V(0.0, 0.545, colZ(0.545) + 0.06);
    const hil = s => V(s * 0.055, 0.505, colZ(0.505) + 0.065), eyeP = s => V(s * 0.032, ye, eyeZ), stP = V(0.05, 0.34, 0.045), duP = V(0.0, 0.265, 0.05);
    const zK = backZ(0.34) + 0.07, adrP = s => V(s * 0.052, 0.335, zK + 0.012), BL = V(0, yb + 0.07, Math.min(0.078, backZ(0.12) + 0.2));
    const CG = V(0, 0.315, colZ(0.315) + 0.045); ctx.bPts = { HC, SA, CP, BL, CG };
    gangPos.push([CG, 2.2, 0], [V(0, yb + 0.12, colZ(yb + 0.12) + 0.06), 1.4, 0]);
    // постганглионарни симпатикови: сърце, бели дробове, око, черва, мехур
    const sp = [];
    [-1, 1].forEach(s => {
      [gy[0], gy[1], gy[2]].forEach((y, k) => { const a = gP(s, y); sp.push(tubeG(T, [a, V(s * 0.03, y - 0.03, a.z + 0.03), V(s * 0.012, (y + CP.y) / 2 - 0.02, CP.z - 0.005), CP, V(SA.x * 0.5 + CP.x * 0.5, (SA.y + CP.y) / 2, SA.z), SA.clone().add(V(0.004 * k, 0, 0))], 0.0024 * FW, 50, 6)); });
      const a3 = gP(s, vy(9)); sp.push(tubeG(T, [a3, V(s * 0.045, vy(9) - 0.01, a3.z + 0.03), hil(s)], 0.0022 * FW, 20, 6));
      const a0 = gP(s, gy[0]), e = eyeP(s); sp.push(tubeG(T, [a0, V(s * 0.03, gy[0] + 0.03, a0.z + 0.02), V(s * 0.03, ye - 0.025, e.z - 0.06), V(s * 0.032, ye - 0.006, e.z - 0.03), e.clone().add(V(0, 0, -0.012))], 0.0022 * FW, 40, 6));
    });
    sp.push(tubeG(T, [CG, V(0.03, 0.33, CG.z + 0.02), stP], 0.0022 * FW, 16, 6), tubeG(T, [CG, V(0.0, 0.29, CG.z + 0.02), duP], 0.0022 * FW, 16, 6));
    sp.push(tubeG(T, [gP(1, vy(20)), V(0.012, vy(21), colZ(vy(21)) + 0.05), V(0.0, yb + 0.12, colZ(yb + 0.12) + 0.06), BL.clone().add(V(0, 0.02, -0.02))], 0.0022 * FW, 30, 6));
    fib(sp, NM.sPost, 2);
    // спланхнични (преганглионарни, минават през веригата) → цьолиачен ганглий и надбъбречна медула
    const spl = []; [-1, 1].forEach(s => { [12, 13, 14, 15].forEach(k => { const a = gP(s, vy(k)); spl.push(tubeG(T, [a, V(s * 0.024, vy(k) - 0.03, a.z + 0.012), V(s * 0.016, 0.36, colZ(0.36) + 0.03), CG.clone().add(V(s * 0.008, 0.004, 0))], 0.0018 * FW, 24, 5)); });
      spl.push(tubeG(T, [gP(s, vy(15)), V(s * 0.03, 0.37, colZ(0.37) + 0.035), adrP(s)], 0.0022 * FW, 20, 6)); });
    fib(spl, NM.sPre, 2);
    // парасимпатикус: вагус (X), окуломоторен (III), сакрален S2–S4
    const vg = [], VO = s => V(s * 0.006, Hp.y - 0.045, Hp.z - 0.035);
    [-1, 1].forEach(s => {
      const main = [VO(s), V(s * 0.026, Hp.y - 0.07, Hp.z - 0.025), V(s * 0.028, 0.68, colZ(0.68) + 0.045), V(s * 0.026, 0.6, colZ(0.6) + 0.055), V(s * 0.02, 0.52, colZ(0.52) + 0.05),
        V(s * 0.012, 0.44, colZ(0.44) + 0.045), V(0.008 + s * 0.008, 0.39, colZ(0.39) + 0.05), stP.clone().add(V(-0.012, 0.012, s * 0.012))];
      vg.push(tubeG(T, main, 0.0038, 100, 8));
      vg.push(tubeG(T, [V(s * 0.026, 0.6, colZ(0.6) + 0.055), V(s * 0.015, 0.56, CP.z + 0.01), CP.clone().add(V(0, -0.005, 0.008)), SA.clone().add(V(-0.004, -0.004, 0.004))], 0.0024 * FW, 30, 6));
      vg.push(tubeG(T, [V(s * 0.02, 0.52, colZ(0.52) + 0.05), hil(s)], 0.0022 * FW, 10, 6));
      const e = eyeP(s); vg.push(tubeG(T, [V(s * 0.006, Hp.y - 0.008, Hp.z - 0.012), V(s * 0.018, ye - 0.004, e.z - 0.05), V(s * 0.03, ye, e.z - 0.028), e.clone().add(V(0, -0.003, -0.012))], 0.0022 * FW, 24, 6));
      const s3 = V(s * 0.012, yL5 - 0.05, colZ(yL5 - 0.05) + 0.012); vg.push(tubeG(T, [V(s * 0.006, yL5 - 0.045, colZ(yL5 - 0.045) - 0.01), s3, V(s * 0.028, BL.y + 0.01, BL.z - 0.045), BL.clone().add(V(s * 0.012, 0.0, -0.02))], 0.0024 * FW, 24, 6));
      if (s > 0) ctx.bA.sac = s3.clone().lerp(BL, 0.45);
    });
    vg.push(tubeG(T, [stP.clone().add(V(-0.012, 0.012, 0.012)), V(0.02, 0.3, 0.06), duP], 0.0024 * FW, 20, 6));
    fib(vg, NM.vPre, 2);
    gangPos.push([SA.clone().add(V(0.006, 0.01, 0.006)), 0.9, 0], [stP.clone().add(V(-0.01, 0.014, 0.014)), 0.9, 0], [BL.clone().add(V(0.01, 0.01, -0.025)), 0.9, 0],
      [eyeP(1).add(V(0, 0, -0.028)), 0.7, 0], [eyeP(-1).add(V(0, 0, -0.028)), 0.7, 0]);
    { const gg = lumpy(T, 1, 0, 0, 0, 5, 0.55, 1.25, 0.55, 0.08, 12), gm = physMat(T, COL.gang, { roughness: 0.5, emissive: lin(T, COL.gang), emissiveIntensity: 0.18 }, real), im = new T.InstancedMesh(gg, gm, gangPos.length);
      gangPos.forEach(([p, k], i) => { _v.s.setScalar(0.0052 * k); _m[0].compose(p, _q[5], _v.s); im.setMatrixAt(i, _m[0]); }); im.instanceMatrix.needsUpdate = true; im.renderOrder = 2.2; R.add(im); }
    ctx.bA.chain = gP(1, vy(13)); ctx.bA.vagus = V(0.028, 0.64, colZ(0.64) + 0.05);
    // --- органи ---
    const lungM = physMat(T, 0xc4786e, { roughness: 0.6, transparent: true, opacity: 0.4, depthWrite: false, clearcoat: real ? 0.35 : 0 }, real); ctx.lungM = lungM;
    const brU = ctx.brU = { uD: { value: 0 } }, gU = ctx.gU = { uA: { value: 0 }, uPh: { value: 0 } }, vU = ctx.vU = { uD: { value: 0 } };
    const disp = (m, U, glsl) => { m.onBeforeCompile = sh => { Object.assign(sh.uniforms, U); sh.vertexShader = sh.vertexShader.replace("#include <common>", "#include <common>\n" + Object.keys(U).map(k => "uniform float " + k + ";").join("")).replace("#include <begin_vertex>", "#include <begin_vertex>\n" + glsl); }; return m; };
    const brM = disp(physMat(T, 0xc98478, { roughness: 0.5, clearcoat: real ? 0.4 : 0 }, real), brU, "transformed+=normal*uD;");
    const stM = disp(physMat(T, COL.visc, { roughness: 0.55, clearcoat: real ? 0.45 : 0, clearcoatRoughness: 0.3 }, real), gU, "transformed+=normal*uA*sin(position.y*90.0+position.x*40.0-uPh);");
    const vM = disp(physMat(T, 0xa3242c, { roughness: 0.42, clearcoat: real ? 0.5 : 0 }, real), vU, "transformed+=normal*uD;");
    const bdM = new T.Matrix4().makeTranslation(BD[1], BD[2], BD[3]).multiply(new T.Matrix4().makeScale(BD[0], BD[0], BD[0]));
    const add = (url, mat, ro, f) => ld(ctx, T, url).then(x => { if (!x || ctx.dead) return; if (f) f(x); if (!x.attributes.normal) x.computeVertexNormals(); const m = new T.Mesh(x, mat); m.renderOrder = ro; R.add(m); return m; }).catch(e => { if (!ctx.dead) console.warn("ans-3d:", url, e && e.message); });
    add("m/bp_lungs.txt", lungM, 1.3); add("m/bp_bronch.txt", brM, 1.1); add("m/bp_aorta.txt", vM, 1.1);
    add("m/bd_stom.txt", stM, 1.1, x => { x.applyMatrix4(bdM); x.computeVertexNormals(); }); add("m/bd_duo.txt", stM, 1.1, x => { x.applyMatrix4(bdM); x.computeVertexNormals(); });
    Promise.all(["m/bp_adrR.txt", "m/bp_kidR.txt"].map(u => ld(ctx, T, u).catch(() => null))).then(gs => {
      if (ctx.dead || !gs[0] || !gs[1]) return; gs.forEach(x => { if (!x.attributes.normal) x.computeVertexNormals(); x.computeBoundingBox(); });
      const kb = gs[1].boundingBox, s = 0.11 / Math.max(1e-6, kb.max.y - kb.min.y), kc = kb.getCenter(new T.Vector3());
      const mA = physMat(T, COL.cortex, { roughness: 0.5, emissive: lin(T, COL.epi), emissiveIntensity: 0.05 }, real), mK = physMat(T, 0x8f463c, { roughness: 0.55 }, real); ctx.mAdB = mA;
      [-1, 1].forEach(sd => { const gr = new T.Group(), sx = sd < 0 ? s : -s, yk = sd < 0 ? 0.285 : 0.3; gr.scale.set(sx, s, s); gr.position.set(sd * 0.062 - kc.x * sx, yk - kc.y * s, zK - kc.z * s);
        const a = new T.Mesh(gs[0], mA), k = new T.Mesh(gs[1], mK); a.renderOrder = k.renderOrder = 1; gr.add(a, k); R.add(gr); });
    });
    // мехур (процедурен), очи (ирис със зеница), артерии (каротиди, бедрени) ∝ TPR
    { const bl = new T.Mesh(lumpy(T, 0.03, 0, 0, 0, 7, 1.15, 0.85, 1, 0.06), physMat(T, 0xb9786a, { roughness: 0.55, clearcoat: real ? 0.35 : 0 }, real)); bl.position.copy(BL); bl.renderOrder = 1.1; R.add(bl); ctx.blB = bl; }
    [-1, 1].forEach(s => { const e = eyeP(s), eg = new T.Group(); eg.position.copy(e); eg.scale.setScalar(0.0125); R.add(eg); buildEye(ctx, T, eg, 2); });
    const thA = sd => { const tx = [], ty = []; [0.08, 0.16, 0.24, 0.32].forEach(z0 => { let sx = 0, sy = 0, c = 0; for (let i = 0; i < n; i++) { const x = P[3 * i] * sd, y = P[3 * i + 1], z = P[3 * i + 2]; if (x > 0.03 && x < 0.22 && y > -0.02 && y < 0.24 && Math.abs(z - z0) < 0.02) { sx += x; sy += y; c++; } } tx.push(c ? sx / c * sd : 0.11 * sd); ty.push(c ? sy / c : 0.11); }); return [tx, ty]; };
    const arts = [], epiP = [];
    const arch = V(0.004, 0.565, colZ(0.565) + 0.06), dA = y => V(0.01, y, colZ(y) + 0.032);
    [-1, 1].forEach(s => { const [tx, ty] = thA(s), fem = [dA(0.21), V(s * 0.04, 0.16, colZ(0.16) + 0.075), V(s * 0.075, 0.12, 0.06), V(tx[0], ty[0] + 0.035, 0.08), V(tx[1], ty[1] + 0.035, 0.15)];   // бедрената артерия свършва при среза на бедрото
      arts.push(tubeG(T, fem.slice(1), 0.0042, 40, 8)); const car = [arch, V(s * 0.022, 0.62, colZ(0.62) + 0.06), V(s * 0.03, 0.7, colZ(0.7) + 0.05), V(s * 0.034, my + 0.02, colZ(my) + 0.04)]; arts.push(tubeG(T, car, 0.0036, 30, 8));
      if (s > 0) ctx.bA.vess = V(tx[1], ty[1] + 0.035, 0.14);
      epiP.push(mkPath(T, [adrP(s), V(s * 0.02, 0.33, colZ(0.33) + 0.06), V(-0.016, 0.4, colZ(0.4) + 0.07), V(-0.02, 0.46, HC.z), HC], 40));
      epiP.push(mkPath(T, [HC, arch, dA(0.45), dA(0.3)].concat(fem), 70), mkPath(T, [HC].concat(car), 40)); });
    { const m = new T.Mesh(merge(T, arts), vM); m.renderOrder = 1.1; R.add(m); }
    ctx.bS = { epi: stream(ctx.bp.epi, epiP, Math.round(80 * ctx.bk), { size: 0.0042, jit: 0.002, seed: 9, fade: 0.06 }) };
    // опорни точки на етикетите
    Object.assign(ctx.bA, { brain: V(0, top - 0.02, (zB + zF) / 2), heart: HC.clone().add(V(0.05, 0.0, 0.04)), lungs: V(-0.085, 0.56, 0.02), gut: duP.clone().add(V(-0.02, -0.01, 0.03)), eyes: eyeP(-1).add(V(-0.01, 0.01, 0.01)) });
    ctx.bodyReady = true; if (ctx.msg) { ctx.msg.remove(); ctx.msg = null; }
  }
  function beat(ph) { const x = fr(ph); return x < 0.34 ? Math.sin(Math.PI * x / 0.34) : 0; }
  function updBody(ctx, S, dt, t, i) {
    if (ctx.skinU) { const to = i === 1 ? 0.06 : 0.14; ctx.skinU.uOp.value += (to - ctx.skinU.uOp.value) * Math.min(1, dt * 3); }
    if (ctx.lungM) { const to = i === 1 ? 0.16 : 0.4; ctx.lungM.opacity += (to - ctx.lungM.opacity) * Math.min(1, dt * 3); }
    const b = beat(ctx.hph); if (ctx.hgB && ctx.hsB) ctx.hgB.scale.setScalar(ctx.hsB * (1 - 0.045 * b));
    if (ctx.brU) ctx.brU.uD.value = 0.0016 * clamp((S.br - 100) / 50, -1, 1);
    if (ctx.gU) { ctx.gU.uA.value = 0.0022 * clamp(S.gi / 100, 0, 2.2); ctx.gU.uPh.value = ctx.gph; }
    if (ctx.vU) ctx.vU.uD.value = 0.0026 * clamp(0.25 - 0.22 * (S.TPR - 1.2), -0.9, 0.6);
    if (ctx.blB) ctx.blB.scale.setScalar(1 - 0.22 * clamp(S.det, 0, 1));
    if (ctx.mAdB) ctx.mAdB.emissiveIntensity = 0.03 + 0.25 * clamp(S.Epi / 45, 0, 3) * (0.85 + 0.15 * Math.sin(t * 2));
    if (ctx.bS && (i === 0 || i === 6)) runS(ctx.bS.epi, 26 * ctx.bk * clamp(S.Epi / 7, 0, 3.2), 0.05 * clamp(S.HR / 70, 0.5, 2.6), dt, t);
  }

  // ---------- око: склера, ирис (сфинктер + дилататор), зеница, роговица (единичен радиус) ----------
  function irisMat(T, real, U) {
    const m = physMat(T, COL.iris, { roughness: 0.55, side: T.DoubleSide, clearcoat: 0 }, real);
    m.onBeforeCompile = sh => {
      Object.assign(sh.uniforms, U);
      sh.vertexShader = sh.vertexShader.replace("#include <common>", "#include <common>\nvarying vec3 vLP;").replace("#include <begin_vertex>", "#include <begin_vertex>\nvLP=position;");
      sh.fragmentShader = sh.fragmentShader.replace("#include <common>", "#include <common>\nuniform float uP,uS,uDl;varying vec3 vLP;")
        .replace("#include <color_fragment>", `#include <color_fragment>
{float r=length(vLP.xy);if(r<uP)discard;float a=atan(vLP.y,vLP.x);float u=(r-uP)/max(0.01,1.0-uP);
 float rad=0.82+0.18*sin(a*58.0+3.0*sin(a*7.0+r*9.0))*smoothstep(0.0,0.2,u);
 float col=smoothstep(0.3,0.36,u)*(1.0-smoothstep(0.36,0.44,u));float sph=1.0-smoothstep(0.0,0.2,u);float rim=smoothstep(0.88,1.0,r);
 vec3 c=diffuseColor.rgb*rad*(1.0-0.35*col)*(1.0-0.55*rim);c*=1.0-0.25*sph*(0.5+0.5*sin(r*160.0));
 c+=vec3(0.03,0.05,0.16)*uS*sph+vec3(0.2,0.06,0.0)*uDl*smoothstep(0.2,0.6,u)*(0.5+0.5*sin(a*58.0));diffuseColor.rgb=c;}`);
    };
    return m;
  }
  function buildEye(ctx, T, g, seg) {
    const real = ctx.real, lo = ctx.low;
    if (!ctx.eyeM) { ctx.irU = { uP: { value: 0.33 }, uS: { value: 0 }, uDl: { value: 0 } }; ctx.eyeM = { sc: physMat(T, 0x8c7479, { roughness: 0.5, clearcoat: real ? 0.35 : 0, clearcoatRoughness: 0.4 }, real), ir: irisMat(T, real, ctx.irU),
      pu: new T.MeshBasicMaterial({ color: 0x050407 }), co: physMat(T, 0x9fb4d6, { roughness: 0.05, transparent: true, opacity: 0.12, depthWrite: false, clearcoat: real ? 1 : 0, clearcoatRoughness: 0.05 }, real) }; }
    const M = ctx.eyeM, q = seg || 1;
    const sc = new T.Mesh(new T.SphereGeometry(1, lo ? 24 : 40, lo ? 18 : 30, 0, Math.PI * 2, 0.5, Math.PI - 0.5), M.sc); sc.rotation.x = Math.PI / 2; g.add(sc);
    const ir = new T.Mesh(new T.RingGeometry(0.02, 1, 72 / q | 0, 6), M.ir); ir.position.z = 0.83; ir.scale.setScalar(0.5); g.add(ir);
    const pu = new T.Mesh(new T.CircleGeometry(0.5, 32), M.pu); pu.position.z = 0.8; g.add(pu);
    const co = new T.Mesh(new T.SphereGeometry(0.56, 32, 16, 0, Math.PI * 2, 0, 0.95), M.co); co.rotation.x = Math.PI / 2; co.position.z = 0.5; co.renderOrder = 5; g.add(co);
    return g;
  }

  // =====================================================================================
  // НИВО 3: ГАНГЛИЙНА СИНАПСА (1 ед. = 1 nm; цепнатина ≈20 nm, везикули 40 nm, nAChR ≈16 × 8 nm)
  // =====================================================================================
  const GS = 0.05, RG = [[-15, -6], [-5, 7], [5, -5], [15, 6], [-25, 5], [25, -7], [0, 16]];
  function nachrGeo(T) { // процедурен петамер: 5 удължени субединици около порите, по-широк извънклетъчен домен
    const L0 = []; for (let k = 0; k < 5; k++) { const a = k * Math.PI * 2 / 5, g = lumpy(T, 1, 0, 0, 0, 3 + k, 1.25, 7.6, 1.25, 0.12, 14), p = g.attributes.position;
      for (let i = 0; i < p.count; i++) { const y = p.getY(i), w = y > 1.5 ? 1.35 : y < -2.5 ? 0.75 : 1; const r = 2.4 * w; p.setX(i, p.getX(i) * w + Math.cos(a) * r); p.setZ(i, p.getZ(i) * w + Math.sin(a) * r); p.setY(i, y + 1.2); }
      g.computeVertexNormals(); L0.push(g); }
    return merge(T, L0);
  }
  function lvl(ctx, G, key, base) { const g = new ctx.T.Group(); g.name = "lv_" + key; G.scene.add(g); ctx.LV[key] = { g, base }; g.scale.setScalar(base); return g; }
  function vesicle(ctx, T, par, r, core, cargoHex, n) {
    const g = new T.Group(); par.add(g);
    const sh = new T.Mesh(new T.SphereGeometry(r, ctx.low ? 20 : 32, ctx.low ? 14 : 22), ctx.vesM); sh.renderOrder = 4; g.add(sh);
    if (core) { const c = new T.Mesh(lumpy(T, r * 0.4, 0, -r * 0.08, 0, 9, 1, 0.92, 1, 0.08, 14), physMat(T, 0x5e2a1c, { roughness: 0.75, emissive: lin(T, COL.ne), emissiveIntensity: 0.04 }, ctx.real)); g.add(c); }
    const R = RNG(n * 13 + r * 7), im = new T.InstancedMesh(ctx.molG, ctx.cargo[cargoHex], n); im.frustumCulled = false;
    for (let i = 0; i < n; i++) { const u = R() * 2 - 1, a = R() * 6.283, rr = r * (core ? 0.62 + 0.25 * R() : 0.15 + 0.7 * Math.cbrt(R())), s = Math.sqrt(1 - u * u); _v[0].set(rr * s * Math.cos(a), rr * u, rr * s * Math.sin(a)); _q[0].setFromEuler(_v.e.set(R() * 6, R() * 6, 0)); _v.s.setScalar(1.25); _m[0].compose(_v[0], _q[0], _v.s); im.setMatrixAt(i, _m[0]); }
    g.add(im); return g;
  }
  function molShape(T, k) {
    if (k === "ne") return merge(T, [new T.TorusGeometry(0.42, 0.15, 6, 6), sph(T, 0.2, 0.7, 0.25, 0, 8), sph(T, 0.18, 1.0, 0.0, 0, 8)]);
    if (k === "ach") return merge(T, [sph(T, 0.42, 0, 0, 0, 10), sph(T, 0.24, 0.55, 0.15, 0, 8), sph(T, 0.24, 0.95, -0.05, 0, 8), sph(T, 0.2, 1.25, 0.18, 0, 8)]);
    if (k === "camp") return merge(T, [new T.TorusGeometry(0.4, 0.14, 6, 5), sph(T, 0.24, -0.62, 0.1, 0, 8), new T.TorusGeometry(0.3, 0.12, 6, 6).translate(0.62, 0.05, 0)]);
    if (k === "hex") return merge(T, [sph(T, 0.55, 0, 1.2, 0, 10), sph(T, 0.55, 0, -1.2, 0, 10), new T.CylinderGeometry(0.2, 0.2, 2.2, 8)]);
    if (k === "drug") return merge(T, [new T.TorusGeometry(0.5, 0.18, 6, 6), new T.TorusGeometry(0.45, 0.16, 6, 6).translate(1.0, 0.3, 0), sph(T, 0.28, -0.8, -0.3, 0, 8), sph(T, 0.22, 1.7, 0.4, 0, 8)]);
    return sph(T, 0.5, 0, 0, 0, 10);
  }
  function synCommon(ctx, T) {
    if (ctx.vesM) return;
    ctx.vesM = shellMat(T, COL.mem, 0.18, { roughness: 0.4, clearcoat: ctx.real ? 0.5 : 0 }, ctx.real);
    ctx.molG = molShape(T, "ach");
    ctx.cargo = { ach: pmat(T, COL.ach, { emissiveIntensity: 0.25 }), ne: pmat(T, COL.ne, { emissiveIntensity: 0.25 }) };
    ctx.recGeo = null;
  }
  function orient(m, sx, spin) { _v[0].set(0, 1, 0); _v[1].set(sx, Math.sqrt(Math.max(0, 1 - sx * sx)), 0); m.quaternion.setFromUnitVectors(_v[0], _v[1]); _q[3].setFromAxisAngle(_v[0], spin); m.quaternion.multiply(_q[3]); }
  function dendr(T, r, len, hex) { // цитоплазма на дендрита (полупрозрачна, избледнява навътре)
    const g = new T.CylinderGeometry(r, r, len, 72, 1, false); g.rotateX(Math.PI / 2); g.translate(0, -r - 2.2, 0);
    const m = new T.ShaderMaterial({ transparent: true, depthWrite: false, side: T.DoubleSide, uniforms: { c: { value: lin(T, hex) }, r: { value: r } },
      vertexShader: "varying vec3 vP;void main(){vP=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0);}",
      fragmentShader: "uniform vec3 c;uniform float r;varying vec3 vP;void main(){float d=r-length(vP.xy-vec2(0.0,-r-2.2));float a=0.38*(1.0-smoothstep(0.0,26.0,d));gl_FragColor=vec4(c*0.6,a);}" });
    const o = new T.Mesh(g, m); o.renderOrder = 1; return o;
  }
  function buildGang(ctx, T, G) {
    const g = lvl(ctx, G, "gang", GS), real = ctx.real, lo = ctx.low, V = (x, y, z) => new T.Vector3(x, y, z); synCommon(ctx, T);
    const RD = 95, fM = (x, z) => Math.sqrt(RD * RD - x * x) - RD + 0.6 * Math.sin(x * 0.07 + 0.5) * Math.cos(z * 0.09); ctx.gfM = fM;
    const post = new T.Mesh(sheetGeo(T, fM, -66, 66, -24, 24, lo ? 44 : 66, lo ? 20 : 30, 4.2), memMat(T, real)); g.add(post);
    const fB = (x, z) => 26 + (x * x + 1.6 * z * z) / 120;
    const preM = memMat(T, real), pre = new T.Mesh(sheetGeo(T, fB, -66, 66, -24, 24, lo ? 44 : 66, lo ? 20 : 30, 4.2), preM); g.add(pre);
    g.add(dendr(T, RD - 2.2, 48, COL.post));
    // nAChR
    const pg = nachrGeo(T); paintGeo(T, pg, COL.gang);
    ctx.gR = RG.map(([x, z], k) => { const m = new T.Mesh(pg, molM(T, real, { emissive: lin(T, COL.gang), emissiveIntensity: 0.1 })); m.position.set(x, fM(x, z), z); orient(m, x / RD, k * 1.3); m.renderOrder = 2; g.add(m); return m; });
    if (real) Promise.all(["nachr_a1", "nachr_a2", "nachr_b", "nachr_d", "nachr_g"].map(f => ld(ctx, T, "m/mol/" + f + ".txt"))).then(gs => {
      if (ctx.dead || gs.some(x => !x)) return; const mg = merge(T, gs.map(x => { recolor(T, x, COL.gang); const q = x.toNonIndexed(); q.setAttribute("normal", q.attributes.normal || new T.BufferAttribute(new Float32Array(q.attributes.position.count * 3), 3)); return q; }));
      const cols = []; gs.forEach(x => { const c = x.attributes.color, n = x.index ? x.index.count : c.count; for (let i = 0; i < n; i++) { const j = x.index ? x.index.getX(i) : i; cols.push(c.getX(j), c.getY(j), c.getZ(j)); } });
      mg.setAttribute("color", new T.Float32BufferAttribute(cols, 3)); mg.rotateX(Math.PI); mg.translate(-0.1, -0.5, 0.01); mg.computeVertexNormals();
      ctx.gR.forEach(m => { m.geometry = mg; }); pg.dispose(); }).catch(e => { if (!ctx.dead) console.warn("ans-3d: nAChR", e && e.message); });
    // светене в порите, частици
    ctx.gGlow = RG.map(([x, z]) => { const m = new T.Mesh(new T.SphereGeometry(2.2, 14, 10), glowMat(T, COL.na, 0.0)); m.position.set(x, fM(x, z) + 1.5, z); m.renderOrder = 6; g.add(m); return m; });
    const k = lo ? 0.6 : 1;
    ctx.gp = { ach: pool(T, g, ctx.molG, ctx.cargo.ach, 120, 5), na: pool(T, g, sph(T, 0.6, 0, 0, 0, 10), pmat(T, COL.na, { emissiveIntensity: 0.35 }), 80, 5), hex: pool(T, g, molShape(T, "hex"), pmat(T, COL.drug, { emissiveIntensity: 0.1 }), RG.length, 5) };
    const aP = [], nP = [];
    RG.forEach(([x, z], j) => { const y0 = fM(x, z); for (let s = 0; s < 3; s++) { const a = j * 1.3 + s * 2.1 + 0.4; aP.push(mkPath(T, [[(j - 3) * 2.2, 23.5, (s - 1) * 3], [x * 0.55 + 3 * Math.cos(a * 3), 15, z * 0.55 + 3 * Math.sin(a * 2)], [x + 3.4 * Math.cos(a), y0 + 6.5, z + 3.4 * Math.sin(a)], [x + 3.0 * Math.cos(a), y0 + 4.5, z + 3.0 * Math.sin(a)]], 24)); }
      nP.push(mkPath(T, [[x + 4, y0 + 16, z - 3], [x + 1, y0 + 9, z], [x, y0 + 1, z], [x, y0 - 8, z], [x - 3, y0 - 17, z + 2]], 30)); });
    for (let s = 0; s < 6; s++) aP.push(mkPath(T, [[s * 2 - 5, 23.5, 0], [s * 9 - 24, 14, (s % 2 ? 1 : -1) * 12], [s * 18 - 48, 5, (s % 2 ? -1 : 1) * 20]], 20));
    ctx.gS = { ach: stream(ctx.gp.ach, aP, Math.round(110 * k), { size: 1.25, jit: 1.2, seed: 21, fade: 0.1 }), na: stream(ctx.gp.na, nP, Math.round(70 * k), { size: 1.55, jit: 0.4, seed: 22, fade: 0.15 }) };
    // везикули: една скачена (екзоцитоза), останалите в резерва
    ctx.gV = [[0, 51, 0, 1], [-38, 64, -6, 0], [34, 62, 7, 0], [-6, 86, 10, 0], [56, 92, -8, 0]].map(([x, y, z, d]) => { const v = vesicle(ctx, T, g, 20, false, "ach", 18); v.position.set(x, y, z); v.userData = { y, d }; return v; });
    ctx.gPh = 0;
    const sc = scaleBar(T, 20, "20 nm", 3.2); if (sc) { sc.position.set(-30, -19, 24); g.add(sc); }
    ctx.gA = { ach: V(9, 17, 6), rec: V(16, 10, 7), na: V(-5, -11, 7), post: V(-40, -30, 14) };
  }
  function updGang(ctx, S, dt, t) {
    const f = clamp((S.p.sym + S.p.vag) / 120, 0, 1.6), hx_ = clamp((S.p.hex || 0) / 100, 0, 1), open = f * (1 - 0.95 * hx_);
    ctx.gPh += dt * (0.18 + 0.55 * f); const ph = fr(ctx.gPh);
    ctx.gV.forEach((v, k) => { const u = v.userData; if (!u.d) { v.position.y = u.y + 0.8 * Math.sin(t * 0.7 + k); return; }
      if (ph < 0.55) { v.position.y = u.y; v.scale.set(1, 1, 1); v.visible = true; }
      else if (ph < 0.82) { const w = (ph - 0.55) / 0.27; v.position.y = u.y - 15 * w; v.scale.set(1 - 0.3 * w, 1 - 0.85 * w, 1 - 0.3 * w); }
      else { const w = (ph - 0.82) / 0.18; v.position.y = u.y + 14 * (1 - w); v.scale.setScalar(Math.max(0.05, w)); } });
    ctx.gR.forEach((m, k) => { const o = open * (0.6 + 0.4 * Math.sin(t * 3.1 + k * 1.7)); m.material.emissiveIntensity = 0.05 + 0.22 * clamp(o, 0, 1.2); ctx.gGlow[k].material.opacity = 0.32 * clamp(o, 0, 1.3); });
    runS(ctx.gS.ach, 95 * clamp(f, 0, 1.2) * (ctx.low ? 0.6 : 1), 0.32 * (0.6 + 0.6 * f), dt, t);
    runS(ctx.gS.na, 60 * clamp(open, 0, 1.2) * (ctx.low ? 0.6 : 1), 0.38, dt, t);
    const nh = Math.round(RG.length * hx_), v = _v[2];
    for (let k = 0; k < nh; k++) { const [x, z] = RG[(k * 3) % RG.length]; v.set(x, ctx.gfM(x, z) + 3.6 + 0.3 * Math.sin(t * 2 + k), z); put(ctx.gp.hex, v, 1, null); }
    Object.keys(ctx.gp).forEach(k => endP(ctx.gp[k]));
  }

  // =====================================================================================
  // НИВО 4: ВАРИКОЗИТЕТИ (1 ед. = 1 nm): симпатиков (NE → α₁, β₁, β₂; NET) и парасимпатиков (ACh → M₂, M₃; AChE)
  // =====================================================================================
  const RV = [["a1", -62, 0.5, "praz"], ["b1", -42, 1.5, "prop"], ["b2", -22, 0.5, "prop"], ["M", 24, 1.5, "atr"], ["M", 49, 0.5, "atr"]], VZ1 = 4.5;   // рецепторите са на предния срез (z ≈ 1): виждат се в профил през двуслоя
  const ACHE = [[33, 3.5, -13], [60, -2.5, -10]], NETP = [-64, -17], RVM = 120, vfM = (x, z) => Math.sqrt(RVM * RVM - x * x) - RVM + 0.6 * Math.sin(x * 0.06) * Math.cos(z * 0.08);
  function gpcrGeo(T) { // процедурен 7-TM рецептор + хетеротримерен G-белтък отдолу
    const L0 = []; for (let k = 0; k < 7; k++) { const a = k * Math.PI * 2 / 7; L0.push(lumpy(T, 1, Math.cos(a) * 1.5, 0, Math.sin(a) * 1.5, k + 2, 0.55, 3.6, 0.55, 0.08, 10)); }
    L0.push(lumpy(T, 2.6, 0.5, -6.5, 0.3, 11, 1.2, 0.95, 1.1, 0.12, 14), lumpy(T, 2.1, -2.2, -8.2, -0.8, 12, 1, 1, 1, 0.1, 12), lumpy(T, 1.0, -1.0, -5.6, 2.3, 13, 1.4, 0.8, 0.8, 0.1, 10));
    return merge(T, L0);
  }
  function buildVar(ctx, T, G) {
    const g = lvl(ctx, G, "var", GS), real = ctx.real, lo = ctx.low, V = (x, y, z) => new T.Vector3(x, y, z); synCommon(ctx, T);
    const fM = vfM, nx = lo ? 60 : 90, nz = lo ? 18 : 26;
    const tM = memMat(T, real, null, 0, RV.length, true); g.add(new T.Mesh(sheetGeo(T, fM, -84, 84, -24, VZ1, nx, nz, 4.2), tM));
    const fS = (x, z) => 15 + ((x + 40) * (x + 40) + 1.5 * z * z) / 120, fP = (x, z) => 15 + ((x - 40) * (x - 40) + 1.5 * z * z) / 120;
    const bm = memMat(T, real, null, 0, NETP.length); g.add(new T.Mesh(sheetGeo(T, fS, -84, -7, -24, 24, nx / 2, nz, 4.2), bm), new T.Mesh(sheetGeo(T, fP, 7, 84, -24, 24, nx / 2, nz, 4.2), bm));
    ctx.cargo.ne = ctx.cargo.ne || pmat(T, COL.ne, { emissiveIntensity: 0.25 });
    // везикули: с плътна сърцевина (NE, 50 nm) и светли (ACh, 40 nm)
    ctx.vV = [[-40, 42.5, 0, 1, 25, 1], [-64, 61, -6, 0, 25, 1], [-18, 63, 8, 0, 25, 1], [40, 37.5, 0, 1, 20, 0], [62, 51, -5, 0, 20, 0], [20, 53, 8, 0, 20, 0]].map(([x, y, z, d, r, ne]) => {
      const v = vesicle(ctx, T, g, r, !!ne, ne ? "ne" : "ach", ne ? 14 : 18); v.position.set(x, y, z); v.userData = { y, d, ne }; return v; });
    // рецептори (GPCR + G-белтък), PLCβ под Gq, AChE с колагенова опашка, NET в мембраната на варикозитета
    // вградената в двуслоя част се вижда през отвор в листа по мярка на белтъка (holeAt), с истинска дълбочина
    const holes = () => ctx.vR.forEach((m, i) => holeAt(m, tM.userData.holes[i]));
    const rg = gpcrGeo(T); paintGeo(T, rg, COL.rec);
    ctx.vR = RV.map(([k, x, z], i) => { const m = new T.Mesh(rg, molM(T, real, { emissive: lin(T, COL.rec), emissiveIntensity: 0.1 })); m.position.set(x, fM(x, z), z); orient(m, x / RVM, i * 1.7); m.renderOrder = 2; g.add(m); return m; }); holes();
    const plc = paintGeo(T, lumpy(T, 4, 0, 0, 0, 17, 1.1, 0.55, 1.2, 0.12, 16), 0xb15fc7), plcM = molM(T, real, { emissive: lin(T, COL.rec), emissiveIntensity: 0.05 });
    const plcs = [0, 4].map(i => { const m = new T.Mesh(plc, plcM); m.position.set(RV[i][1] + 7, fM(RV[i][1] + 7, 0) - 13, RV[i][2] + 2); g.add(m); return m; });
    const ag = merge(T, [lumpy(T, 3.6, -2.6, 0, 0, 21, 1, 0.8, 1, 0.12, 14), lumpy(T, 3.6, 2.6, 0.4, 0.5, 22, 1, 0.8, 1, 0.12, 14)]); paintGeo(T, ag, COL.ache);
    const aM = molM(T, real, { emissive: lin(T, COL.ache), emissiveIntensity: 0.06 }); ctx.aM = aM;
    const aches = ACHE.map(([x, y, z], i) => { const m = new T.Mesh(ag, aM); m.position.set(x, y, z); m.rotation.y = i * 2; g.add(m); g.add(new T.Mesh(tubeG(T, [[x, y - 2.5, z], [x + 1.5, y - 5, z + 1], [x + 0.5, fM(x, z) + 2.2, z + 0.5]], 0.35, 10, 5), physMat(T, COL.ache, { roughness: 0.6 }, real))); return m; });
    const ng = paintGeo(T, lumpy(T, 2.8, 0, 0, 0, 31, 0.9, 1.55, 0.9, 0.12, 14), COL.ache), nM = molM(T, real, { emissive: lin(T, COL.ache), emissiveIntensity: 0.06 });
    ctx.netP = NETP.map(x => { const y = fS(x, 0), e = 0.05, n = V(-(fS(x + e, 0) - fS(x - e, 0)) / (2 * e), 1, 0).normalize(), m = new T.Mesh(ng, nM); m.position.set(x, y, 0); m.quaternion.setFromUnitVectors(V(0, 1, 0), n); g.add(m); holeAt(m, bm.userData.holes[ctx.netI = (ctx.netI || 0)], 0.2); ctx.netI++; return { p: V(x, y, 0), n }; });
    if (real) {
      Promise.all(["gpcr_r", "gpcr_ga", "gpcr_gb", "gpcr_gg"].map(f => ld(ctx, T, "m/mol/" + f + ".txt"))).then(gs => { if (ctx.dead || gs.some(x => !x)) return;
        const mg = merge(T, gs.map(x => x.toNonIndexed())), cols = []; gs.forEach(x => { recolor(T, x, COL.rec); const c = x.attributes.color, n = x.index ? x.index.count : c.count; for (let i = 0; i < n; i++) { const j = x.index ? x.index.getX(i) : i; cols.push(c.getX(j), c.getY(j), c.getZ(j)); } });
        mg.setAttribute("color", new T.Float32BufferAttribute(cols, 3)); mg.computeBoundingBox(); const c0 = mg.boundingBox.getCenter(new T.Vector3()); mg.translate(-c0.x, 0.7, -c0.z); mg.computeVertexNormals(); ctx.vR.forEach(m => { m.geometry = mg; }); holes(); rg.dispose(); }).catch(() => {});
      ld(ctx, T, "m/mol/sm_plc_b.txt").then(x => { if (!x || ctx.dead) return; recolor(T, x, 0xb15fc7); x.computeBoundingBox(); const c0 = x.boundingBox.getCenter(new T.Vector3()); x.translate(-c0.x, -c0.y, -c0.z); x.computeVertexNormals(); plcs.forEach(m => { m.geometry = x; }); plc.dispose(); }).catch(() => {});
      Promise.all(["ache_a", "ache_b"].map(f => ld(ctx, T, "m/mol/" + f + ".txt"))).then(gs => { if (ctx.dead || gs.some(x => !x)) return;
        const mg = merge(T, gs.map(x => x.toNonIndexed())), cols = []; gs.forEach(x => { recolor(T, x, COL.ache); const c = x.attributes.color, n = x.index ? x.index.count : c.count; for (let i = 0; i < n; i++) { const j = x.index ? x.index.getX(i) : i; cols.push(c.getX(j), c.getY(j), c.getZ(j)); } });
        mg.setAttribute("color", new T.Float32BufferAttribute(cols, 3)); mg.computeBoundingBox(); const c0 = mg.boundingBox.getCenter(new T.Vector3()); mg.translate(-c0.x, -c0.y, -c0.z); mg.computeVertexNormals(); aches.forEach(m => { m.geometry = mg; }); ag.dispose(); }).catch(() => {});
    }
    // пътища на медиаторите
    const k = lo ? 0.6 : 1, nP = [], uP = [], aP = [], hP = [];
    [0, 1, 2].forEach(i => { const [, x, z] = RV[i]; const y0 = fM(x, z); for (let s = 0; s < 3; s++) nP.push(mkPath(T, [[-40 + (s - 1) * 3, 13, s - 1], [(x - 40) / 2 + 3 * s, (13 + y0) / 2 + 2, z / 2], [x + 1.5 * Math.cos(s * 2), y0 + 6.5, z + 1.5 * Math.sin(s * 2)], [x, y0 + 4.6, z]], 20)); });
    ctx.netP.forEach((o, i) => { for (let s = 0; s < 3; s++) uP.push(mkPath(T, [[-40 + (s - 1) * 4, 12.5, (s - 1) * 3], [(o.p.x - 40) / 2 + 2 * s, 6 - s, (s - 1) * 5], [o.p.x - o.n.x * 6, o.p.y - o.n.y * 6, 0], [o.p.x, o.p.y, 0], [o.p.x + o.n.x * 10, o.p.y + o.n.y * 10, s - 1]], 24)); });
    [3, 4].forEach(i => { const [, x, z] = RV[i]; const y0 = fM(x, z); for (let s = 0; s < 3; s++) aP.push(mkPath(T, [[40 + (s - 1) * 3, 12.5, s - 1], [(x + 40) / 2 + 2 * s, (12.5 + y0) / 2 + 2, z / 2], [x + 1.4 * Math.cos(s * 2), y0 + 6.5, z + 1.4 * Math.sin(s * 2)], [x, y0 + 4.6, z]], 20)); });
    ACHE.forEach(([x, y, z]) => { for (let s = 0; s < 3; s++) hP.push(mkPath(T, [[40 + (s - 1) * 3, 12.5, (s - 1) * 2], [(x + 40) / 2 + 2 * s, 9, z / 2 + s], [x + 2 * Math.cos(s * 2.1), y + 3.5, z + 2 * Math.sin(s * 2.1)], [x, y + 1.5, z]], 20)); });
    const cP = []; for (let s = 0; s < 8; s++) { const R = RNG(40 + s), pts = []; for (let j = 0; j < 6; j++) pts.push([-34 + (R() - 0.5) * 32, -16 - R() * 14, (R() - 0.5) * 40]); pts.push(pts[0]); cP.push(mkPath(T, pts, 40)); }
    ctx.vp = { ne: pool(T, g, molShape(T, "ne"), ctx.cargo.ne, 130, 5), ach: pool(T, g, ctx.molG, ctx.cargo.ach, 150, 5), camp: pool(T, g, molShape(T, "camp"), pmat(T, COL.camp, { emissiveIntensity: 0.3 }), 60, 5),
      drug: pool(T, g, molShape(T, "drug"), pmat(T, COL.drug, { emissiveIntensity: 0.1 }), 12, 5) };
    ctx.vS = { ne: stream(ctx.vp.ne, nP, Math.round(60 * k), { size: 1.5, jit: 1.2, seed: 31 }), net: stream(ctx.vp.ne, uP, Math.round(60 * k), { size: 1.5, jit: 0.8, seed: 32 }),
      ach: stream(ctx.vp.ach, aP, Math.round(60 * k), { size: 1.3, jit: 1.2, seed: 33 }), hyd: stream(ctx.vp.ach, hP, Math.round(80 * k), { size: 1.3, jit: 1.0, seed: 34, fade: 0.25 }),
      camp: stream(ctx.vp.camp, cP, Math.round(55 * k), { size: 1.4, jit: 0.5, seed: 35, fade: 0.05 }) };
    ctx.vPh = [0, 0];
    const sc = scaleBar(T, 20, "20 nm", 3.2); if (sc) { sc.position.set(-50, -34, 22); g.add(sc); }
    ctx.vA = { ne: V(-31, 7, 2), rec: V(-42, fM(-42, 0) - 9, 2), ach: V(30, 7, 2), m: V(49, fM(49, 0) - 9, 1), ache: V(46, 8.5, -11) };
  }
  function updVar(ctx, S, dt, t) {
    const p = S.p, ne = clamp(S.NE / 100, 0, 1.2), ac = clamp(S.ACh / 100, 0, 4), neo = clamp((p.neo || 0) / 100, 0, 1);
    ctx.vPh[0] += dt * (0.1 + 0.6 * ne); ctx.vPh[1] += dt * (0.1 + 0.5 * Math.min(1, ac));
    ctx.vV.forEach((v, k) => { const u = v.userData; if (!u.d) { v.position.y = u.y + 0.8 * Math.sin(t * 0.6 + k); return; }
      const ph = fr(ctx.vPh[u.ne ? 0 : 1]);
      if (ph < 0.55) { v.position.y = u.y; v.scale.set(1, 1, 1); } else if (ph < 0.82) { const w = (ph - 0.55) / 0.27; v.position.y = u.y - 15 * w; v.scale.set(1 - 0.3 * w, 1 - 0.85 * w, 1 - 0.3 * w); }
      else { const w = (ph - 0.82) / 0.18; v.position.y = u.y + 14 * (1 - w); v.scale.setScalar(Math.max(0.05, w)); } });
    const occ = { a1: S.a1 / 100, b1: S.b1 / 100, b2: S.b2 / 100, M: S.M / 100 }, dr = { praz: (p.praz || 0) / 100, prop: (p.prop || 0) / 100, atr: (p.atr || 0) / 100 }, v = _v[2];
    ctx.vR.forEach((m, i) => { const [k, x, z, d] = RV[i], o = clamp(occ[k], 0, 1); m.material.emissiveIntensity = 0.06 + 0.7 * o * (0.85 + 0.15 * Math.sin(t * 4 + i));
      const y0 = vfM(x, z); if (fr(0.37 * i + t * 0.12) < o) { v.set(x + 0.6, y0 + 4.8, z); put(k === "M" ? ctx.vp.ach : ctx.vp.ne, v, 1.5, null); }
      if (fr(0.53 * i + t * 0.07 + 0.5) < dr[d]) { v.set(x - 0.8, y0 + 5.4, z + 0.6); _q[2].setFromEuler(_v.e.set(0.4, i, 0.2)); put(ctx.vp.drug, v, 1.3, _q[2]); } });
    ctx.aM.emissiveIntensity = 0.06 + 0.25 * (1 - neo);
    ACHE.forEach(([x, y, z], i) => { if (fr(0.41 * i + t * 0.09) < neo) { v.set(x + 1, y + 3.2, z); put(ctx.vp.drug, v, 1.2, null); } });
    const kL = ctx.low ? 0.6 : 1;
    runS(ctx.vS.ne, 40 * Math.sqrt(ne) * kL, 0.3, dt, t); runS(ctx.vS.net, 50 * Math.sqrt(ne) * kL, 0.22, dt, t);
    runS(ctx.vS.ach, 26 * Math.sqrt(ac) * kL, 0.32, dt, t); runS(ctx.vS.hyd, 34 * Math.sqrt(ac) * kL, 0.42 * (1 - 0.75 * neo), dt, t);
    runS(ctx.vS.camp, 22 * clamp(S.cAMP / 0.44, 0, 2.5) * kL, 0.05, dt, t);
    Object.keys(ctx.vp).forEach(k => endP(ctx.vp[k]));
  }

  // =====================================================================================
  // НИВО 5: ОРГАНИ (свят; всеки панел в свой мащаб): сърце/SA възел, бронх, ирис, черво и мехур
  // =====================================================================================
  function buildOrg(ctx, T, G) {
    const g = lvl(ctx, G, "org", 1), real = ctx.real, lo = ctx.low, V = (x, y, z) => new T.Vector3(x, y, z), NM = ctx.NM;
    // сърце (същият модел; премества се тук при етап 5)
    const hO = new T.Group(); hO.position.set(-1.15, 0.92, 0); hO.quaternion.setFromEuler(new T.Euler(-0.1, 0.25, 0.36, "XYZ")); g.add(hO); ctx.hgO = hO; hO.userData.s = 0.27;
    // бронх в разрез: стена (лигавица → гладък мускул → адвентиция); луменът ∝ br, гънки при свиване
    { const na = lo ? 40 : 64, nl = lo ? 10 : 16, Lb = 1.3, P = [], N = [], W = [], I = [];
      const ring = (y, w, nsg) => { const b = P.length / 3; for (let a = 0; a <= na; a++) { const t = a / na * Math.PI * 2, c = Math.cos(t), s = Math.sin(t); P.push(c, y, s); N.push(c * nsg, 0, s * nsg); W.push(w); } return b; };
      const strip = (b0, b1) => { for (let a = 0; a < na; a++) I.push(b0 + a, b1 + a, b0 + a + 1, b0 + a + 1, b1 + a, b1 + a + 1); };
      [[1, 1], [0, -1]].forEach(([w, ns]) => { let pb = ring(-Lb / 2, w, ns); for (let j = 1; j <= nl; j++) { const b = ring(-Lb / 2 + Lb * j / nl, w, ns); strip(pb, b); pb = b; } });
      [-Lb / 2, Lb / 2].forEach(y => { let pb = null; for (let j = 0; j <= 4; j++) { const b = P.length / 3; for (let a = 0; a <= na; a++) { const t = a / na * Math.PI * 2; P.push(Math.cos(t), y, Math.sin(t)); N.push(0, Math.sign(y), 0); W.push(j / 4); } if (pb != null) strip(pb, b); pb = b; } });
      const bg = new T.BufferGeometry(); bg.setAttribute("position", new T.Float32BufferAttribute(P, 3)); bg.setAttribute("normal", new T.Float32BufferAttribute(N, 3)); bg.setAttribute("w", new T.Float32BufferAttribute(W, 1)); bg.setIndex(I);
      const U = ctx.bU = { uRi: { value: 0.27 }, uRo: { value: 0.46 }, uFo: { value: 0 }, uMu: { value: 0 } };
      const m = physMat(T, COL.heart, { roughness: 0.5, side: T.DoubleSide, clearcoat: real ? 0.5 : 0, clearcoatRoughness: 0.3 }, real);
      m.onBeforeCompile = sh => { Object.assign(sh.uniforms, U);
        sh.vertexShader = sh.vertexShader.replace("#include <common>", "#include <common>\nattribute float w;uniform float uRi,uRo,uFo;varying float vW;varying vec3 vLP;").replace("#include <begin_vertex>", `#include <begin_vertex>
{float a=atan(position.z,position.x);float ri=uRi*(1.0+uFo*0.16*sin(a*9.0));float r=mix(ri,uRo*(1.0+0.06*w*smoothstep(0.22,0.05,abs(fract(position.y*4.4)-0.5))),w);transformed=vec3(position.x*r,position.y,position.z*r);vW=w;vLP=vec3(a,position.y,r);}`);
        sh.fragmentShader = sh.fragmentShader.replace("#include <common>", "#include <common>\nuniform float uMu;varying float vW;varying vec3 vLP;").replace("#include <color_fragment>", `#include <color_fragment>
{float w=vW;vec3 muc=vec3(0.45,0.08,0.1),mus=vec3(0.3,0.04,0.06),adv=vec3(0.42,0.16,0.13)*(0.85+0.25*smoothstep(0.2,0.05,abs(fract(vLP.y*4.4)-0.5)));float st=0.85+0.15*sin(vLP.y*120.0+sin(vLP.x*3.0));
 vec3 c=w<0.2?muc*(0.9+0.1*sin(vLP.x*40.0)):w<0.5?mus*st*(1.0+0.5*uMu):adv*(0.9+0.1*sin(vLP.x*17.0+vLP.y*31.0));diffuseColor.rgb=c;}`); };
      const br = new T.Mesh(bg, m); br.position.set(1.15, 0.92, 0); br.rotation.set(1.05, 0.55, 0.15); g.add(br); ctx.bro = br; }
    // око
    { const eg = new T.Group(); eg.position.set(-1.15, -1.0, 0.1); eg.scale.setScalar(0.72); eg.rotation.y = 0.2; g.add(eg); buildEye(ctx, T, eg, 1); }
    // черво (перисталтична вълна) и мехур (детрузор)
    { const cp = [V(0.25, -0.6, 0.1), V(0.7, -0.4, 0.0), V(1.2, -0.62, 0.15), V(1.65, -0.45, 0.0), V(2.05, -0.62, 0.1)], tg = tubeG(T, cp, 0.17, lo ? 60 : 100, lo ? 14 : 22);
      const U = ctx.giU = { uA: { value: 0 }, uPh: { value: 0 } }, m = physMat(T, COL.gut, { roughness: 0.5, clearcoat: real ? 0.5 : 0, clearcoatRoughness: 0.3 }, real);
      m.onBeforeCompile = sh => { Object.assign(sh.uniforms, U);
        sh.vertexShader = sh.vertexShader.replace("#include <common>", "#include <common>\nattribute float al;uniform float uA,uPh;varying float vAl;").replace("#include <begin_vertex>", "#include <begin_vertex>\n{float x=fract(al*0.9-uPh);float k=exp(-pow((x-0.5)*7.0,2.0));transformed-=normal*0.17*uA*k;vAl=al;}");
        sh.fragmentShader = sh.fragmentShader.replace("#include <common>", "#include <common>\nvarying float vAl;").replace("#include <color_fragment>", "#include <color_fragment>\ndiffuseColor.rgb*=0.86+0.14*sin(vAl*70.0);"); };
      const gm = new T.Mesh(tg, m); g.add(gm);
      const bl = new T.Mesh(lumpy(T, 0.36, 0, 0, 0, 7, 1.1, 0.92, 1, 0.07), physMat(T, 0xb9786a, { roughness: 0.5, clearcoat: real ? 0.5 : 0, emissive: lin(T, COL.vag), emissiveIntensity: 0 }, real)); bl.position.set(1.25, -1.45, 0); g.add(bl); ctx.blO = bl; }
    // влакна към всеки орган (оранжево — постганглионарен симпатиков, синьо — парасимпатиков)
    const sF = [], vF = [], aK = 0.12;
    sF.push(tubeG(T, [V(-1.85, 2.05, -0.2), V(-1.6, 1.75, 0.1), V(-1.38, 1.42, 0.3)], 0.022, 20, 8, aK), tubeG(T, [V(0.55, 2.05, -0.1), V(0.85, 1.55, 0.2), V(1.0, 1.22, 0.3)], 0.022, 20, 8, aK),
      tubeG(T, [V(-2.25, -0.25, -0.3), V(-1.85, -0.65, -0.3), V(-1.5, -0.95, -0.45)], 0.02, 20, 8, aK), tubeG(T, [V(0.4, 0.05, -0.2), V(0.75, -0.2, -0.1), V(0.95, -0.38, 0.0)], 0.02, 20, 8, aK));
    vF.push(tubeG(T, [V(-0.55, 2.05, -0.2), V(-0.8, 1.7, 0.1), V(-1.08, 1.4, 0.3)], 0.022, 20, 8, aK), tubeG(T, [V(1.75, 2.05, -0.1), V(1.5, 1.55, 0.2), V(1.32, 1.22, 0.3)], 0.022, 20, 8, aK),
      tubeG(T, [V(-0.1, -0.25, -0.3), V(-0.55, -0.6, -0.35), V(-0.9, -0.92, -0.45)], 0.02, 20, 8, aK), tubeG(T, [V(1.75, 0.05, -0.2), V(1.5, -0.2, -0.1), V(1.4, -0.4, 0.0)], 0.02, 20, 8, aK),
      tubeG(T, [V(0.45, -1.95, -0.2), V(0.8, -1.7, -0.1), V(1.0, -1.55, 0.05)], 0.02, 20, 8, aK));
    [[sF, NM.sPost], [vF, NM.vPost]].forEach(([l, mt]) => { const m = new T.Mesh(merge(T, l), mt); g.add(m); });
    ctx.oA = { sa: V(-1.4, 1.35, 0.3), bron: V(1.15, 1.55, 0), pupil: V(-1.15, -1.0, 0.75), gut: V(1.65, -0.3, 0.1), blad: V(1.55, -1.45, 0.2) };
  }
  function updOrg(ctx, S, dt, t) {
    if (ctx.hgO && ctx.H && ctx.hParent === ctx.hgO) ctx.hgO.scale.setScalar(ctx.hgO.userData.s * (1 - 0.05 * beat(ctx.hph)));
    if (ctx.saM) { const c = clamp(S.cAMP / 0.44, 0, 3); ctx.saM.material.opacity = (0.12 + 0.16 * c) * (0.55 + 0.45 * Math.exp(-Math.pow(fr(ctx.hph) * 6, 2))); }
    const U = ctx.bU; if (U) { const r = clamp(S.br / 100, 0.45, 1.5); U.uRi.value = 0.27 * Math.sqrt(r) * (r > 1 ? 1.05 : 1); U.uFo.value = clamp((100 - S.br) / 55, 0, 1); U.uMu.value = clamp(S.M / 100, 0, 1); }
    if (ctx.giU) { ctx.giU.uA.value = clamp(S.gi / 220, 0, 1) * 0.75; ctx.giU.uPh.value = ctx.gph * 0.08; }
    if (ctx.blO) { const d = clamp(S.det, 0, 1); ctx.blO.scale.setScalar(1 - 0.18 * d * (0.9 + 0.1 * Math.sin(t * 1.5))); ctx.blO.material.emissiveIntensity = 0.08 * d; }
  }

  // =====================================================================================
  // НИВО 6: НАДБЪБРЕЧНА МЕДУЛА: жлеза (BodyParts3D, вляво) и хромафинни клетки около синусоид (≈20 µm, вдясно)
  // =====================================================================================
  function wedgeCell(T, a0, a1, r0, r1, z0, z1, seed, seg) {
    const g = new T.SphereGeometry(1, seg || 18, Math.round((seg || 18) * 0.75)), p = g.attributes.position, se = v => Math.sign(v) * Math.pow(Math.abs(v), 0.72);
    for (let i = 0; i < p.count; i++) { const u = se(p.getX(i)), v = se(p.getY(i)), w = se(p.getZ(i)), a = a0 + (u + 1) / 2 * (a1 - a0), r = r0 + (v + 1) / 2 * (r1 - r0) + 0.04 * Math.sin(a * 23 + seed) * Math.cos(w * 3 + seed) + 0.025 * Math.sin(w * 5 + v * 4 + seed * 1.3), z = z0 + (w + 1) / 2 * (z1 - z0);
      p.setXYZ(i, r * Math.cos(a), r * Math.sin(a), z); }
    g.computeVertexNormals(); return g;
  }
  function buildMed(ctx, T, G) {
    const g = lvl(ctx, G, "med", 1), real = ctx.real, lo = ctx.low, V = (x, y, z) => new T.Vector3(x, y, z), NM = ctx.NM;
    // жлеза: кора (полупрозрачна) и медула вътре, светене ∝ Epi
    const nw = narrow(), gl = new T.Group(); gl.position.set(nw ? -0.35 : -1.45, nw ? 1.3 : 0.05, 0); gl.rotation.set(0.15, -0.5, 0); g.add(gl); ctx.glG = gl;
    ctx.corM = shellMat(T, COL.cortex, 0.42, { roughness: 0.55, clearcoat: real ? 0.4 : 0 }, real); ctx.medM = physMat(T, COL.chro, { roughness: 0.55, emissive: lin(T, COL.epi), emissiveIntensity: 0.05 }, real);
    const setG = x => { x.computeBoundingBox(); const b = x.boundingBox, c = b.getCenter(new T.Vector3()), s = 2.1 / Math.max(1e-6, b.max.y - b.min.y); x.translate(-c.x, -c.y, -c.z); x.scale(s, s, s); x.computeVertexNormals(); return x; };
    const glFb = () => { const x = lumpy(T, 1, 0, 0, 0, 5, 0.75, 1.0, 0.35, 0.12); return x; };
    const glAdd = x => { const o = new T.Mesh(x, ctx.corM); o.renderOrder = 3; gl.add(o); const md = new T.Mesh(x.clone(), ctx.medM); md.scale.set(0.5, 0.55, 0.42); md.renderOrder = 2; gl.add(md); };
    ld(ctx, T, "m/bp_adrR.txt").then(x => { if (x && !ctx.dead) glAdd(setG(x)); }).catch(() => { if (!ctx.dead) glAdd(glFb()); });
    { const o = gl.position; g.add(new T.Mesh(tubeG(T, [V(o.x - 1.15, o.y + 1.45, -0.3), V(o.x - 0.75, o.y + 0.9, -0.1), V(o.x - 0.3, o.y + 0.4, 0.05), V(o.x - 0.05, o.y + 0.05, 0.05)], 0.03, 30, 8, 0.12), NM.sPre)); }
    // кордон от хромафинни клетки около синусоиден капиляр (ос z); предният сектор е отворен (разрез)
    const cl = new T.Group(); cl.position.set(nw ? 0.05 : 1.25, nw ? -0.55 : 0, 0); cl.rotation.set(-0.3, Math.PI / 2 - 0.8, 0); g.add(cl); ctx.clG = cl;
    const cap = new T.Mesh(new T.CylinderGeometry(0.24, 0.24, 2.9, lo ? 20 : 32, 1, true), shellMat(T, 0xc26a76, 0.16, { roughness: 0.35 }, real)); cap.rotation.x = Math.PI / 2; cap.renderOrder = 4; cl.add(cap);
    const cM = physMat(T, COL.chro, { roughness: 0.55, clearcoat: real ? 0.45 : 0, clearcoatRoughness: 0.35, emissive: lin(T, COL.epi), emissiveIntensity: 0.04 }, real); ctx.chM = cM;
    const cells = [], gran = [], NC = 7, A0 = Math.PI + 0.95, span = Math.PI * 2 - 1.9, R = RNG(77);
    for (let ring = 0; ring < 2; ring++) for (let c = 0; c < NC; c++) { const a0 = A0 + span * c / NC + 0.03 + (ring ? span / NC / 2 : 0), a1 = a0 + span / NC - 0.06; if (a1 > A0 + span + (ring ? span / NC / 2 : 0)) continue;
      const z0 = ring ? 0.05 : -1.15, z1 = ring ? 1.15 : -0.05, m = new T.Mesh(wedgeCell(T, a0, a1, 0.29, 0.95 + 0.06 * R(), z0, z1, c * 3 + ring, lo ? 14 : 20), cM); cells.push({ m, a: (a0 + a1) / 2, z: (z0 + z1) / 2 }); cl.add(m);
      for (let j = 0; j < (lo ? 10 : 18); j++) { const a = a0 + (a1 - a0) * (0.15 + 0.7 * R()), r = 0.36 + 0.5 * R(), z = z0 + (z1 - z0) * (0.12 + 0.76 * R()); gran.push(V(r * Math.cos(a), r * Math.sin(a), z)); } }
    { const im = new T.InstancedMesh(new T.SphereGeometry(0.03, 8, 6), physMat(T, 0x5c1f28, { roughness: 0.4 }, real), gran.length); gran.forEach((p, i) => { _v.s.setScalar(0.8 + 0.5 * hsh(i, 3)); _m[0].compose(p, _q[5], _v.s); im.setMatrixAt(i, _m[0]); }); im.instanceMatrix.needsUpdate = true; cl.add(im); }
    // преганглионарно влакно с окончания (бутони) по клетките
    const fp = [V(1.7 * Math.cos(A0), 1.7 * Math.sin(A0), -1.9)]; for (let j = 0; j < 48; j++) { const u = j / 47, a = A0 + span * u; fp.push(V(1.06 * Math.cos(a), 1.06 * Math.sin(a), -1.25 + 2.5 * u + 0.25 * Math.sin(j * 0.9))); }
    cl.add(new T.Mesh(tubeG(T, fp, 0.028, 120, 8, 0.12), NM.sPre));
    const bt = cells.map(c => V(0.97 * Math.cos(c.a), 0.97 * Math.sin(c.a), c.z)); ctx.mBt = bt;
    { const im = new T.InstancedMesh(new T.SphereGeometry(0.055, 12, 8), pmat(T, COL.sym, { emissiveIntensity: 0.3 }), bt.length); bt.forEach((p, i) => { _v.s.setScalar(1); _m[0].compose(p, _q[5], _v.s); im.setMatrixAt(i, _m[0]); }); im.instanceMatrix.needsUpdate = true; cl.add(im); }
    // частици: ACh при бутоните, адреналин от клетките в капиляра → по течението, еритроцити
    const ePs = cells.map((c, k) => mkPath(T, [V(0.34 * Math.cos(c.a), 0.34 * Math.sin(c.a), c.z), V(0.12 * Math.cos(c.a), 0.12 * Math.sin(c.a), c.z + 0.25), V(0.02, 0.0, c.z + 0.8), V(0, 0, 1.45)], 30));
    const rbcG = (() => { const pr = []; for (let j = 0; j <= 12; j++) { const r = j / 12, h = 0.5 * Math.sqrt(Math.max(0, 1 - r * r)) * (0.207 + 2.003 * r * r - 1.123 * r * r * r * r); pr.push(new T.Vector2(Math.max(0.001, r), h)); }
      for (let j = 12; j >= 0; j--) { const r = j / 12, h = 0.5 * Math.sqrt(Math.max(0, 1 - r * r)) * (0.207 + 2.003 * r * r - 1.123 * r * r * r * r); pr.push(new T.Vector2(Math.max(0.001, r), -h)); } const x = new T.LatheGeometry(pr, 18); x.computeVertexNormals(); return x; })();
    ctx.mp = { ach: pool(T, cl, ctx.molG || molShape(T, "ach"), pmat(T, COL.ach, { emissiveIntensity: 0.3 }), 70, 5), epi: pool(T, cl, new T.SphereGeometry(1, 10, 8), pmat(T, COL.epi, { emissiveIntensity: 0.25, roughness: 0.4 }), 120, 5),
      rbc: pool(T, cl, rbcG, physMat(T, COL.rbc, { roughness: 0.5, clearcoat: real ? 0.4 : 0 }, real), 8, 3) };
    ctx.mS = { epi: stream(ctx.mp.epi, ePs, lo ? 70 : 110, { size: 0.03, jit: 0.04, seed: 51, fade: 0.08 }) };
    const sc = scaleBar(T, 0.9, "20 µm", 0.13); if (sc) { sc.position.set(cl.position.x - 0.35, cl.position.y - 1.45, 0.6); g.add(sc); }
    const sc2 = scaleBar(T, 0.7, "1 cm", 0.13); if (sc2) { sc2.position.set(gl.position.x + (nw ? 1.1 : 0), gl.position.y - (nw ? 0.6 : 1.5), 0.6); g.add(sc2); }
    ctx.mA = { adr: nw ? V(gl.position.x + 0.7, gl.position.y + 0.45, 0) : V(gl.position.x, gl.position.y + 1.15, 0), chro: V(0.93 * Math.cos(cells[0].a), 0.93 * Math.sin(cells[0].a), cells[0].z), epi: V(-0.1, 0.0, 1.38), cap: V(-0.26, 0.05, -0.95) };
  }
  function updMed(ctx, S, dt, t) {
    const e = clamp(S.Epi / 7, 0, 4), sy = clamp(S.p.sym / 100, 0, 1), hx_ = clamp((S.p.hex || 0) / 100, 0, 1), v = _v[2];
    ctx.medM.emissiveIntensity = 0.04 + 0.12 * Math.min(2, e) * (0.85 + 0.15 * Math.sin(t * 2));
    ctx.chM.emissiveIntensity = 0.03 + 0.06 * Math.min(2, e);
    const na = Math.round(ctx.mBt.length * 4 * Math.sqrt(sy) * (ctx.low ? 0.6 : 1));
    for (let k = 0; k < na; k++) { const b = ctx.mBt[k % ctx.mBt.length], u = fr(hsh(k, 7) + t * (0.6 + 0.4 * hsh(k, 9))), s = 0.04 + 0.12 * u; v.set(b.x * (1 - 0.12 * u) + s * (hsh(k, 1) - 0.5), b.y * (1 - 0.12 * u) + s * (hsh(k, 2) - 0.5), b.z + s * (hsh(k, 3) - 0.5)); put(ctx.mp.ach, v, 0.05 * (1 - u) * (1 - 0.6 * hx_), null); }
    runS(ctx.mS.epi, 22 * e * (ctx.low ? 0.6 : 1), 0.11, dt, t);
    for (let k = 0; k < 6; k++) { const u = fr(k / 6 + t * 0.08); v.set(0.05 * Math.sin(k * 2.1), 0.05 * Math.cos(k * 1.7), -1.45 + 2.9 * u); _q[2].setFromEuler(_v.e.set(1.3 + 0.3 * Math.sin(k), t * 0.4 + k, 0)); put(ctx.mp.rbc, v, 0.16, _q[2]); }
    Object.keys(ctx.mp).forEach(k => endP(ctx.mp[k]));
  }

  // ---------- камера по етапи [x, y, z, r, th, phi] ----------
  const FOC = [[0, 0.82, 0, 5.0, -0.45, 1.45], [0.05, 0.86, -0.7, 4.4, 1.95, 1.45], [0, 0.42, 0, 4.7, 0.3, 1.5], [0, 0.18, 0, 6.3, 0.22, 1.5],
    [0.1, -0.05, 0, 6.4, 0.12, 1.5], [0.1, 0, 0, 5.6, 0.2, 1.42], [0, 0.82, 0, 5.0, 0.5, 1.45]];
  const PH = [1.05, 1.2, 1.55, 1.75, 1.38, 1, 1.05], FOCN = { 0: [0, 1.0, 0, 4.1, -0.45, 1.45], 2: [0, 0.75, 0, 6.3, 0.3, 1.5], 3: [0, 0.45, 0, 8.0, 0.22, 1.5], 4: [0.1, -0.05, 0, 6.4, 0.12, 1.5], 5: [0, 0.3, 0, 6.6, 0.2, 1.42], 6: [0, 1.0, 0, 4.1, 0.5, 1.45] };
  const narrow = () => typeof matchMedia === "function" && matchMedia("(max-width:700px)").matches;

  // ---------- изграждане ----------
  function build(G, T, ctx, H) {
    H.ctx = ctx; ctx.H_ = H; ctx.T = T; ctx.dead = false; ctx.real = isReal(); ctx.low = LOW(); tmp(T); ctx.LV = {}; ctx.si = -1; ctx.zt = 1; ctx.t = 0; ctx.hph = 0; ctx.gph = 0;
    if (ctx.real && typeof MK !== "undefined" && MK.env) { try { G.scene.environment = MK.env(T, G.ren); } catch (e) { /* без среда */ } }
    G.ren.toneMappingExposure = ctx.real ? 1.0 : 1.1;
    const wrapEl = G.cv.parentElement, msg = document.createElement("div"); msg.style.cssText = "position:absolute;inset:0;display:flex;align-items:center;justify-content:center;color:var(--muted);pointer-events:none;z-index:1"; msg.textContent = TT(TX.load); wrapEl.appendChild(msg); ctx.msg = msg;
    ctx.NU = { sPre: nU(), sPost: nU(), vPre: nU(), vPost: nU() };
    ctx.NM = { sPre: nerveMat(T, COL.sym, ctx.real, ctx.NU.sPre), sPost: nerveMat(T, COL.sym, ctx.real, ctx.NU.sPost), vPre: nerveMat(T, COL.vag, ctx.real, ctx.NU.vPre), vPost: nerveMat(T, COL.vag, ctx.real, ctx.NU.vPost) };
    buildBody(ctx, T, G); buildGang(ctx, T, G); buildVar(ctx, T, G); buildOrg(ctx, T, G); buildMed(ctx, T, G);
    ctx.labP = []; for (let k = 0; k < 6; k++) ctx.labP.push(["", new T.Vector3()]); ctx.labOut = [];
    ctx.V = { p: Object.assign({}, MREF.params0()), NE: 15, ACh: 45, Epi: 6.75, HR: 70, pup: 4, br: 100, gi: 100, det: 0.5, b1: 28, b2: 16, a1: 32, M: 50, cAMP: 0.44, MAP: 93, TPR: 1.2, CO: 5.2 };
    Object.keys(ctx.LV).forEach(k => { ctx.LV[k].g.visible = false; });
    if (window.__ANS3D_DBG) window.__ans3dDbg = { ctx, T };
  }
  function readState(ctx) {
    let s = null; try { s = ctx.H_.get ? ctx.H_.get() : null; } catch (e) { s = null; } if (!s || !isFinite(s.HR) || !s.p) s = MOCK();
    const V = ctx.V, f = (x, d) => (isFinite(x) ? +x : d), p = s.p, q = V.p;
    ["sym", "vag", "atr", "prop", "praz", "neo", "hex", "epiInf"].forEach(k => { q[k] = f(p[k], 0); });
    V.NE = f(s.NE, 15); V.ACh = f(s.ACh, 45); V.Epi = f(s.Epi, 6.75); V.HR = f(s.HR, 70); V.pup = f(s.pup, 4); V.br = f(s.br, 100); V.gi = f(s.gi, 100); V.det = f(s.det, 0.5);
    V.b1 = f(s.b1, 28); V.b2 = f(s.b2, 16); V.a1 = f(s.a1, 32); V.M = f(s.M, 50); V.cAMP = f(s.cAMP, 0.44); V.MAP = f(s.MAP, 93); V.TPR = f(s.TPR, 1.2); V.CO = f(s.CO, 5.2);
    return V;
  }
  function legRows(ctx, i) {
    const rows = LEGS[i].slice(), p = ctx && ctx.V ? ctx.V.p : null;
    if (p && i === 2 && p.hex > 0.5) rows.push("hex");
    if (p && i === 3 && (p.atr > 0.5 || p.prop > 0.5 || p.praz > 0.5 || p.neo > 0.5)) rows.push("drug");
    return rows.map(k => LR[k]);
  }
  function setLegend(ctx, i) {
    const el = ctx.G.cv.closest(".stage-card"), lg = el && el.querySelector(".legend"), rows = legRows(ctx, i), key = i + ":" + rows.length;
    if (lg && key !== ctx.legK) { ctx.legK = key; lg.innerHTML = rows.map(([c, l, sh]) => `<span><i class="${sh || "dot"}" style="background:${c}"></i>${TT(l)}</span>`).join(""); }
  }
  function setLevel(ctx, i) {
    const lv = LVL[i], prev = ctx.si >= 0 ? LVL[ctx.si] : null;
    Object.keys(ctx.LV).forEach(k => { ctx.LV[k].g.visible = k === lv; });
    if (prev && prev !== lv) { const deeper = DEPTH[lv] > DEPTH[prev]; ctx.z0 = deeper ? 0.3 : 2.4; ctx.zt = 0; } else if (!prev) { ctx.zt = 1; }
    ctx.zF = ctx.zF || new ctx.T.Vector3(); const f = FOC[i]; ctx.zF.set(f[0], f[1], f[2]);
    placeHeart(ctx, lv); ctx.legK = null; credVis(ctx, lv);
  }
  // кредитите се показват само където моделът е в кадър (мозък: общ план; сърце: общ план и органи); двата не се застъпват
  function credVis(ctx, lv) {
    const w = ctx.G && ctx.G.cv.parentElement; if (!w) return; const org = w.querySelector(".credit3d.org"), hrt = w.querySelector(".credit3d:not(.org)"), body = lv === "body";
    if (org) org.style.display = body ? "" : "none";
    if (hrt) { hrt.style.display = body || lv === "org" ? "" : "none"; const h = body && org ? org.offsetHeight + 4 : 0; hrt.style.transform = h ? "translateY(" + (window.matchMedia && window.matchMedia("(max-width:700px)").matches ? h : -h) + "px)" : ""; }
  }
  function label(ctx, txt, grp, local) { if (ctx.nl >= ctx.maxL || !local) return; const L0 = ctx.labP[ctx.nl++]; L0[0] = txt; L0[1].copy(local); grp.localToWorld(L0[1]); ctx.labOut.push(L0); }
  function firing(U, f, dt) { const den = 4 + 26 * f; U.den.value = den; U.ph.value = (U.ph.value + dt * 0.22 * den) % 1000; U.amp.value = 2.6 * Math.sqrt(Math.max(0, f)); U.base.value = 0.14; }
  function update(ctx, i, u, dt) {
    if (!ctx.LV) return; const S = readState(ctx), t = (ctx.t += dt), p = S.p;
    if (i !== ctx.si) { setLevel(ctx, i); ctx.si = i; } else if ((ctx.fc = (ctx.fc || 0) + 1) % 45 === 0) credVis(ctx, LVL[i]);
    setLegend(ctx, i);
    const lv = ctx.LV[LVL[i]], base = lv.base;
    if (ctx.zt < 1) { ctx.zt = Math.min(1, ctx.zt + dt / 1.25); const e = 1 - Math.pow(1 - ctx.zt, 3), kz = ctx.z0 + (1 - ctx.z0) * e; lv.g.scale.setScalar(base * kz); lv.g.position.copy(ctx.zF).multiplyScalar(1 - kz); }
    else { lv.g.scale.setScalar(base); lv.g.position.set(0, 0, 0); }
    // общи ритми: импулси (∝ p.sym / p.vag; хексаметоний спира постганглионарните), сърце ∝ HR, перисталтика ∝ gi
    const hb = 1 - 0.95 * clamp(p.hex / 100, 0, 1), fs = clamp(p.sym / 100, 0, 1), fv = clamp(p.vag / 100, 0, 1), N = ctx.NU;
    firing(N.sPre, fs, dt); firing(N.sPost, fs * hb, dt); firing(N.vPre, fv, dt); firing(N.vPost, fv * hb, dt);
    ctx.hph += dt * S.HR / 60; ctx.gph += dt * (0.4 + 2.2 * clamp(S.gi / 100, 0, 2.2));
    if (ctx.irU) { ctx.irU.uP.value = clamp(S.pup / 2 / 6, 0.1, 0.8); ctx.irU.uS.value = clamp(S.M / 100, 0, 1); ctx.irU.uDl.value = clamp(S.a1 / 100, 0, 1); }
    const L0 = LVL[i];
    if (L0 === "body") { updBody(ctx, S, dt, t, i); endP(ctx.bp.epi); }
    else if (L0 === "gang") updGang(ctx, S, dt, t);
    else if (L0 === "var") updVar(ctx, S, dt, t);
    else if (L0 === "org") updOrg(ctx, S, dt, t);
    else updMed(ctx, S, dt, t);
    // етикети (≤5, на телефон ≤4; само след края на зуума)
    ctx.labOut.length = 0; ctx.nl = 0; ctx.maxL = narrow() ? 4 : 5; if (ctx.zt < 0.92) return; lv.g.updateMatrixWorld(true);
    if (L0 === "body" && ctx.bodyReady) { const g = ctx.bR, A = ctx.bA;
      if (i === 0) { label(ctx, TT(LB.brain), g, A.brain); label(ctx, TT(LB.heart), g, A.heart); label(ctx, TT(LB.lungs), g, A.lungs); label(ctx, TT(LB.gut), g, A.gut); }
      else if (i === 1) { label(ctx, TT(LB.lh), g, A.lh); label(ctx, TT(LB.chain), g, A.chain); label(ctx, TT(LB.vagus), g, A.vagus); label(ctx, TT(LB.sacral), g, A.sac); }
      else { label(ctx, TT(LB.heart), g, A.heart); label(ctx, TT(LB.eyes), g, A.eyes); label(ctx, TT(LB.lungs), g, A.lungs); label(ctx, TT(LB.vess), g, A.vess); } }
    else if (L0 === "gang") { const g = lv.g, A = ctx.gA; label(ctx, "ACh", g, A.ach); label(ctx, "nAChR (Nₙ)", g, A.rec); if (p.hex < 90) label(ctx, "Na⁺", g, A.na); label(ctx, TT(LB.post), g, A.post); }
    else if (L0 === "var") { const g = lv.g, A = ctx.vA; label(ctx, "NE", g, A.ne); label(ctx, "α₁ / β", g, A.rec); label(ctx, "ACh", g, A.ach); label(ctx, "M₂ / M₃", g, A.m); label(ctx, "AChE", g, A.ache); }
    else if (L0 === "org") { const g = lv.g, A = ctx.oA; label(ctx, TT(LB.sa), g, A.sa); label(ctx, TT(LB.bron), g, A.bron); label(ctx, TT(LB.pupil), g, A.pupil); label(ctx, TT(LB.gutO), g, A.gut); label(ctx, TT(LB.blad), g, A.blad); }
    else if (L0 === "med") { const g = lv.g, A = ctx.mA; label(ctx, TT(LB.adr), g, A.adr); label(ctx, TT(LB.chro), ctx.clG, A.chro); label(ctx, TT(LB.epi), ctx.clG, A.epi); label(ctx, TT(LB.cap), ctx.clG, A.cap); }
  }
  const SL = { hr: L("Пулс", "Heart rate"), bpm: L("уд/мин", "bpm"), pup: L("Зеница", "Pupil"), br: L("Бронхи", "Bronchi"), sym: L("Симпатикус", "Sympathetic"), vag: L("Вагус", "Vagus"),
    nn: L("Ганглиен блок", "Ganglion block"), occ: L("Заетост", "Occupancy"), gi: L("Перисталтика", "Peristalsis"), epi: L("Адреналин", "Adrenaline") };
  function stats(ctx, i) {
    const V = ctx.V; if (!V) return []; const p = V.p;
    if (i === 0 || i === 6) return [[TT(SL.hr), fx(V.HR, 0) + " " + TT(SL.bpm)], ["MAP", fx(V.MAP, 0) + " mmHg"], [TT(SL.pup), fx(V.pup, 1) + " mm"], [TT(SL.br), fx(V.br, 0) + " %"]];
    if (i === 1) return [[TT(SL.sym), fx(p.sym, 0) + " %"], [TT(SL.vag), fx(p.vag, 0) + " %"], [TT(SL.hr), fx(V.HR, 0) + " " + TT(SL.bpm)]];
    if (i === 2) return [["ACh", fx(V.ACh, 0) + " nM"], [TT(SL.nn), fx(p.hex, 0) + " %"], [TT(SL.sym) + " / " + TT(SL.vag), fx(p.sym, 0) + " / " + fx(p.vag, 0) + " %"]];
    if (i === 3) return [["NE", fx(V.NE, 0) + " nM"], ["ACh", fx(V.ACh, 0) + " nM"], ["β₁ / α₁", fx(V.b1, 0) + " / " + fx(V.a1, 0) + " %"], ["M", fx(V.M, 0) + " %"]];
    if (i === 4) return [[TT(SL.hr), fx(V.HR, 0) + " " + TT(SL.bpm)], ["cAMP", fx(V.cAMP, 2)], [TT(SL.pup), fx(V.pup, 1) + " mm"], [TT(SL.gi), fx(V.gi, 0) + " %"]];
    return [[TT(SL.epi), fx(V.Epi, 1) + " nM"], [TT(SL.sym), fx(p.sym, 0) + " %"], [TT(SL.hr), fx(V.HR, 0) + " " + TT(SL.bpm)]];
  }
  function mkCfg(H, id, h) {
    const nw = narrow();
    return {
      id, title: TX.title, intro: isReal() ? TX.intro : TX.introS, h: h || 460, dur: 7,
      cam: { r: FOC[0][3], th: FOC[0][4], phi: FOC[0][5], target: [FOC[0][0], FOC[0][1], FOC[0][2]], min: 1.5, max: 40, fov: 38 },
      foc: FOC.map((f, k) => (nw ? FOCN[k] || [f[0], f[1], f[2], f[3] * PH[k], f[4], f[5]] : f)),
      legend: legRows(null, 0), stages: STG,
      build(G, T, ctx) { ctx.G = G; build(G, T, ctx, H); },
      update(ctx, i, u, dt) { if (!ctx.dead && !H.dead) update(ctx, i, u, dt); },
      labels(ctx) { return ctx.dead || !ctx.labOut ? [] : ctx.labOut; },
      stats(ctx, i) { return ctx.dead ? [] : stats(ctx, i); }
    };
  }
  function dispose(ctx) {
    if (!ctx || ctx.dead) return; ctx.dead = true;
    try {
      (ctx.orgD || []).forEach(f => { try { if (f) f(); } catch (e) { /* */ } });
      const G = ctx.G; if (!G) return; const seen = new Set();
      G.scene.traverse(o => { if (o.geometry && !seen.has(o.geometry)) { seen.add(o.geometry); o.geometry.dispose(); } if (o.material) (Array.isArray(o.material) ? o.material : [o.material]).forEach(m => { if (seen.has(m)) return; seen.add(m); ["map", "bumpMap", "normalMap", "roughnessMap", "metalnessMap"].forEach(k => { if (m[k] && !seen.has(m[k])) { seen.add(m[k]); m[k].dispose(); } }); m.dispose(); }); });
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
