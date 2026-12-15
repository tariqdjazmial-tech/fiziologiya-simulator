/* ===== starling: 3D — микроциркулация, сили на Starling, лимфа и оток. САМО рендерира getState(); не смята физиология. =====
   Един 3D прозорец, плавен зуум „тяло → капилярно легло → стена (nm) → капиляр (баланс) → интерстициален гел → лимфен капиляр → тяло“:
     тяло (MakeHuman CC0, m/patient.txt — седнало) на стол; артерии, вени, лимфни съдове, възли, гръден канал — процедурно (1 ед. = 1 m × 3);
     → капилярно легло (1 ед. = 10 µm × 0,45): артериола с гладкомускулни пръстени, прекапилярни сфинктери, 4 капиляра (стена от
       ендотелни клетки с ядра и цепки — процедурна мозайка), венула, сляп лимфен капиляр; еритроцит m/cell_rbc (_Bonehead14, CC BY 4.0);
     → стена (1 ед. = 1 nm × 0,05): две ендотелни клетки с мембрана, междуклетъчна цепка, гликокаликс, базална мембрана; албумин
       m/mol/alb_x (PDB 1AO6, гаусова повърхност, nm);
     → интерстициум (1 ед. = 1 µm × 0,3): колагенови снопове, протеогликанови „четки“, фибробласт, езерца свободна течност;
     → лимфен капиляр (1 ед. = 10 µm × 0,42): застъпени дъбовидни клетки-клапи, закотвящи нишки към колагена, колектор с клапа и мускул.
   Мапване (spec.visual_map): Qc, p.tone → скорост на еритроцитите, пръстени на артериолата и сфинктерите; PcA/PcV → оттенък на стената по
     дължината; JvA/JvM/JvV → брой и посока на водата по третини; NFPa/m/v → нетни стрелки; Cp, Jp → албумин в плазмата и през цепката;
     p.Kf, p.sig → ширина на цепката и рядкост на гликокаликса; Pif → опън на нишките, отвор на клапите, плътност на гела; Vif, edema →
     раздалечаване на гела, езерца, обиколка на подбедриците (едностранно при p.Lmax < 10 — лимфедем); Mp, Cif → албумин в гела и лимфата;
     QL, Lrel → скорост и плътност на лимфата, ритъм на колектора, светене на лимфните съдове.
   SEC3D.starling.mount(wrap, getState) → stop. */
(function () {
  "use strict";
  const ID = "starling";
  const EN = {}, L = (bg, en) => { if (en) { EN[bg] = en; (window.__EN = window.__EN || {})[bg] = en; } return bg; };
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
  const fr = x => x - Math.floor(x);
  const TAU = Math.PI * 2;

  // ---------- цветове (3D_API.md; без зелено, жълто, златисто, кремаво) ----------
  const COL = {
    skin: 0xc08a78, art: 0xb3262e, vein: 0x7a1f2b, lym: 0x7a3a8c, lymph: 0x74c0fc, isf: 0x4dabf7, chair: 0x868e96, floor: 0x2a2d31,
    rbc: 0xa3202a, endo: 0xc0705a, nuc: 0x5e3442, smc: 0xb0604a, water: 0x4dabf7, lymE: 0x8f6a9c,
    hyd: 0xe03131, onc: 0x7950f2, net: 0x1c7ed6, glyc: 0xc8507e, alb: 0x7950f2, memb: 0xe8846a, cyto: 0xc98a7c, bm: 0x868e96,
    col: 0x857680, pg: 0xe64980, fib: 0xc0705a, plum: 0x6a2a4a, red: 0xe03131
  };
  const hx = c => "#" + c.toString(16).padStart(6, "0");

  // ---------- текстове ----------
  const TX = {
    title: L("Микроциркулация: от тялото до цепката и лимфата", "Microcirculation: from the body to the cleft and the lymph"),
    intro: L("Зуум от тялото до капилярното легло, стената на капиляра, интерстициалния гел и лимфния капиляр. Модели: тяло MakeHuman (CC0); еритроцит „Red Blood Cells (Erythrocytes)“ (_Bonehead14, CC BY 4.0); албумин — повърхност от PDB 1AO6. Съдовете, клетките, гелът и клапите са процедурни; капилярът е скъсен (≈150 µm вместо 0,5–1 mm); водата и белтъците в гела и лимфата не са в мащаб.",
      "A zoom from the body to the capillary bed, the capillary wall, the interstitial gel and the lymphatic capillary. Models: MakeHuman body (CC0); red cell “Red Blood Cells (Erythrocytes)” (_Bonehead14, CC BY 4.0); albumin — a surface from PDB 1AO6. Vessels, cells, gel and valves are procedural; the capillary is shortened (≈150 µm instead of 0.5–1 mm); water and the proteins in the gel and lymph are not to scale."),
    introS: L("Опростен изглед: същите нива със схематичен еритроцит и албумин (без външни модели) и без отражения от среда.", "Simplified view: the same levels with a schematic red cell and albumin (no external models) and without environment reflections."),
    load: L("Зареждане на модела…", "Loading the model…")
  };

  // ---------- етапи (spec.stages) ----------
  const SD = [
    ["Тъкан: капиляри, интерстициум, лимфа", "Tissue: capillaries, interstitium, lymph", "Тъкан", "Tissue", "11 L", "11 L",
      "Плазмата непрекъснато се филтрира през стената на капилярите в <b>интерстициума</b> (≈11 L течност в гел между клетките). По-голямата част се връща на венозния край, а остатъкът ≈2 mL/min се връща в кръвта по <b>лимфните съдове</b>.",
      "Plasma is continuously filtered through the capillary wall into the <b>interstitium</b> (≈11 L of fluid held in a gel between cells). Most of it returns at the venous end; the remaining ≈2 mL/min goes back to the blood through the <b>lymphatics</b>."],
    ["Капилярът: Pc пада от 30 на 10 mmHg", "Capillary: Pc falls from 30 to 10 mmHg", "Pc по дължина", "Pc along it", "30 → 10", "30 → 10",
      "Артериолата поема най-големия спад на налягането. В капиляра (⌀ 4–9 µm) <b>Pc</b> пада от ≈30 mmHg на артериалния до ≈10 mmHg на венозния край. Средното функционално Pc е <b>17,3 mmHg</b>: венозният край е с по-голяма площ и по-пропусклив.",
      "The arteriole takes the largest pressure drop. Inside the capillary (⌀ 4–9 µm) <b>Pc</b> falls from ≈30 mmHg at the arterial end to ≈10 mmHg at the venous end. Mean functional Pc is <b>17.3 mmHg</b>: the venous end has more area and is more permeable."],
    ["Стената: цепки, гликокаликс, албумин", "The wall: clefts, glycocalyx, albumin", "Стена", "Wall", "πc 28", "πc 28",
      "Водата минава през <b>междуклетъчните цепки</b> (≈6–7 nm). <b>Албуминът</b> почти не минава (σ ≈ 1), а гликокаликсът го отблъсква. Плазмените белтъци създават <b>πc ≈28 mmHg</b> (19 от белтъците + 9 от ефекта на Донан), което задържа водата в съда.",
      "Water passes through the <b>intercellular clefts</b> (≈6–7 nm). <b>Albumin</b> barely passes (σ ≈ 1) and the glycocalyx repels it. Plasma proteins create <b>πc ≈28 mmHg</b> (19 from the proteins + 9 from the Donnan effect), which holds water in the vessel."],
    ["Баланс: +13 mmHg навън, −7 навътре", "Balance: +13 mmHg out, −7 in", "Баланс", "Balance", "+0,3 mmHg", "+0.3 mmHg",
      "Нетно = (Pc − Pif) − σ(πc − πif). Артериален край: (30 + 3) − (28 − 8) = <b>+13 → филтрация</b>; венозен: (10 + 3) − 20 = <b>−7 → реабсорбция</b>. При средното Pc 17,3 остават +0,3 mmHg × K<sub>f</sub> 6,67 ≈ <b>2 mL/min</b>.",
      "Net = (Pc − Pif) − σ(πc − πif). Arterial end: (30 + 3) − (28 − 8) = <b>+13 → filtration</b>; venous end: (10 + 3) − 20 = <b>−7 → reabsorption</b>. At the mean Pc of 17.3, +0.3 mmHg × K<sub>f</sub> 6.67 ≈ <b>2 mL/min</b> remains."],
    ["Интерстициум: гел и Pif ≈ −3 mmHg", "Interstitium: gel and Pif ≈ −3 mmHg", "Интерстициум", "Interstitium", "Pif −3", "Pif −3",
      "Между колагеновите снопове <b>протеогликановият гел</b> (хиалуронан) задържа течността; свободна течност почти няма. Лимфата я изсмуква, затова Pif е <b>≈ −3 mmHg</b>. Белтъкът е ≈3 g/dL → <b>πif ≈8 mmHg</b>. Докато Pif < 0, малко течност рязко вдига налягането.",
      "Between collagen bundles a <b>proteoglycan gel</b> (hyaluronan) holds the fluid; there is almost no free fluid. Lymph drains it, so Pif is <b>≈ −3 mmHg</b>. Protein is ≈3 g/dL → <b>πif ≈8 mmHg</b>. While Pif < 0, a little fluid raises the pressure sharply."],
    ["Лимфният капиляр: клапи и помпа", "Lymphatic capillary: valves and pump", "Лимфа", "Lymph", "2 mL/min", "2 mL/min",
      "Ендотелните клетки на лимфния капиляр се застъпват като <b>клапи</b>; закотвящи нишки ги отварят, когато интерстициумът набъбне. Колекторите с гладък мускул и клапи помпат. Потокът ≈2 mL/min расте <b>≈20 пъти</b> при Pif ≈ 0 и връща белтъка в кръвта.",
      "Endothelial cells of the lymphatic capillary overlap as <b>flap valves</b>; anchoring filaments pull them open when the interstitium swells. Collectors with smooth muscle and valves pump. Flow of ≈2 mL/min rises <b>≈20-fold</b> at Pif ≈ 0 and returns protein to the blood."],
    ["Оток: факторите на безопасност свършват", "Oedema: the safety factors run out", "Оток", "Oedema", "17 mmHg", "17 mmHg",
      "Срещу оток пазят ≈17 mmHg: нисък комплайанс при Pif < 0 (≈3), ↑ лимфа (≈7) и <b>измиване на белтъка</b> (≈7). Венозно 28 mmHg (сърдечна недостатъчност) ги изчерпва: Pif > 0, гелът не задържа и се трупат ≈5,5 L свободна течност — <b>оток с ямка</b>.",
      "≈17 mmHg protects against oedema: low compliance at Pif < 0 (≈3), ↑ lymph (≈7) and <b>protein washdown</b> (≈7). Venous pressure of 28 mmHg (heart failure) exhausts them: Pif > 0, the gel no longer holds and ≈5.5 L of free fluid gathers — <b>pitting oedema</b>."]
  ];
  const STG = SD.map((a, i) => { const n = i + 1; L(a[0], a[1]); L(a[2], a[3]); L(a[4], a[5]); L(a[6], a[7]); EN["#. " + a[0]] = "#. " + a[1]; EN[n + ". " + a[0]] = n + ". " + a[1]; EN[n + ". " + a[2]] = n + ". " + a[3]; EN["<span>" + n + "</span>" + a[2]] = "<span>" + n + "</span>" + a[3]; return { t: a[0], short: a[2], badge: a[4], d: a[6] }; });
  const LVL = ["body", "cap", "wall", "cap", "gel", "lym", "body"];
  const DEPTH = { body: 0, cap: 1, lym: 1, gel: 2, wall: 3 };

  // ---------- легенда по етап (3–7 реда; само цветовете в кадъра) ----------
  const GRAD = "linear-gradient(90deg," + hx(COL.red) + "," + hx(COL.plum) + ")";
  const LR = {
    skin: [hx(COL.skin), L("кожа (полупрозрачна)", "skin (translucent)"), "box"], art: [hx(COL.art), L("артерии", "arteries")], vein: [hx(COL.vein), L("вени", "veins")],
    lym: [hx(COL.lym), L("лимфни съдове, възли", "lymphatics, nodes")], lymph: [hx(COL.lymph), L("лимфа", "lymph")], isf: [hx(COL.isf), L("интерстициална течност (оток)", "interstitial fluid (oedema)")],
    chair: [hx(COL.chair), L("стол", "chair"), "box"],
    rbc: [hx(COL.rbc), L("еритроцити", "red cells")], endo: [hx(COL.endo), L("ендотел (клетки, ядра)", "endothelium (cells, nuclei)"), "box"], smc: [hx(COL.smc), L("гладък мускул", "smooth muscle"), "box"],
    pc: [GRAD, L("Pc: високо → ниско", "Pc: high → low")], water: [hx(COL.water), L("вода", "water")], lymC: [hx(COL.lymE), L("лимфен капиляр", "lymphatic capillary"), "box"],
    hyd: [hx(COL.hyd), L("хидростатично (Pc, Pif)", "hydrostatic (Pc, Pif)")], onc: [hx(COL.onc), L("онкотично (πc, πif)", "oncotic (πc, πif)")], net: [hx(COL.net), L("нетен поток", "net flow")],
    cell: [hx(COL.endo), L("ендотелна клетка", "endothelial cell"), "box"], memb: [hx(COL.memb), L("мембрана (липиди)", "membrane (lipids)"), "box"], glyc: [hx(COL.glyc), L("гликокаликс", "glycocalyx")],
    alb: [hx(COL.alb), L("албумин", "albumin"), "box"], bm: [hx(COL.bm), L("базална мембрана", "basement membrane"), "box"],
    col: [hx(COL.col), L("колагенови снопове", "collagen bundles"), "box"], pg: [hx(COL.pg), L("протеогликанов гел", "proteoglycan gel")], free: [hx(COL.water), L("свободна течност", "free fluid")],
    fib: [hx(COL.fib), L("фибробласт", "fibroblast"), "box"], lymE: [hx(COL.lymE), L("лимфен ендотел", "lymphatic endothelium"), "box"], anc: [hx(COL.col), L("колаген, закотвящи нишки", "collagen, anchoring filaments")]
  };
  Object.keys(LR).forEach(k => { const [c, l, sh] = LR[k], i = `<i class="${sh || "dot"}" style="background:${c}"></i>`; if (EN[l]) EN[i + l] = i + EN[l]; });
  const LEGS = [["skin", "art", "vein", "lym", "lymph", "isf", "chair"], ["rbc", "endo", "smc", "pc", "water", "lymC"], ["cell", "memb", "glyc", "alb", "water", "bm"],
    ["rbc", "endo", "smc", "hyd", "onc", "net", "water"], ["col", "pg", "free", "alb", "fib"], ["lymE", "anc", "lymph", "alb", "smc"], ["skin", "art", "vein", "lym", "lymph", "isf", "chair"]];
  const legRows = (i, ed) => LEGS[i].filter(k => ed || (k !== "isf" && k !== "free")).map(k => LR[k]);   // оток/свободна течност — само ако се виждат
  const LB = {
    bed: L("капилярно легло", "capillary bed"), isf: L("интерстициум", "interstitium"), lymv: L("лимфни съдове", "lymphatics"), duct: L("гръден канал", "thoracic duct"),
    arl: L("артериола", "arteriole"), rbc: L("еритроцит", "red cell"), aEnd: L("артериален край", "arterial end"), vEnd: L("венозен край", "venous end"), vnl: L("венула", "venule"),
    glyc: L("гликокаликс", "glycocalyx"), cleft: L("цепка", "cleft"), alb: L("албумин", "albumin"), water: L("вода", "water"), endo: L("ендотел", "endothelium"),
    filt: L("филтрация", "filtration"), reab: L("реабсорбция", "reabsorption"),
    col: L("колаген", "collagen"), pg: L("протеогликанов гел", "proteoglycan gel"), free: L("свободна течност", "free fluid"),
    valv: L("клапи", "valves"), anc: L("закотвящи нишки", "anchoring filaments"), coll: L("колектор", "collector"), lymph: L("лимфа", "lymph"),
    ank: L("оток на глезена", "ankle oedema"), ankN: L("глезен", "ankle"), pit: L("ямка", "pit")
  };
  const SL = {
    vif: L("Интерстициум", "Interstitium"), jv: L("Филтрация Jv", "Filtration Jv"), ql: L("Лимфа", "Lymph"), ed: L("Оток", "Oedema"), mlm: L("mL/min", "mL/min"),
    pca: L("Pc артериален", "Pc arterial"), pcv: L("Pc венозен", "Pc venous"), pcm: L("Pc средно", "Pc mean"), qc: L("Кръвоток", "Blood flow"),
    cp: L("Белтък в плазмата", "Plasma protein"), gdl: L("g/dL", "g/dL"), gh: L("g/h", "g/h"), jp: L("Белтък навън", "Protein out"),
    na: L("Нетно арт.", "Net arterial"), nm: L("Нетно средно", "Net mean"), nv: L("Нетно вен.", "Net venous"), cif: L("Белтък в ИТ", "ISF protein"),
    lrel: L("Лимфа / норма", "Lymph / normal"), sft: L("Изразходвана защита", "Safety used")
  };

  // ---------- макет (докато моделът липсва): норма от spec / model-ref ----------
  const MK0 = { Vif: 11, Mp: 330.6, PcA: 30, PcV: 10, Pcm: 17.3, Qc: 100, Pif: -3, piif: 8, Cif: 3.0, Cp: 7.41, NFPa: 13, NFPm: 0.3, NFPv: -7, JvA: 9.51, JvM: 6.0, JvV: -13.51, Jv: 2,
    QL: 2, Lrel: 1, Jp: 3.61, edema: 0, sfC: 0, sfL: 0, sfW: 0, sfT: 0, p: { Pv: 8, pic: 28, Kf: 6.67, sig: 1, Lmax: 50, MAP: 93, tone: 100 } };
  const KEYS = ["Vif", "Mp", "PcA", "PcV", "Pcm", "Qc", "Pif", "piif", "Cif", "Cp", "NFPa", "NFPm", "NFPv", "JvA", "JvM", "JvV", "Jv", "QL", "Lrel", "Jp", "edema", "sfC", "sfL", "sfW", "sfT"];
  const PKEYS = ["Pv", "pic", "Kf", "sig", "Lmax", "MAP", "tone"];
  function MOCK() {
    const M = window.__M && window.__M[ID];
    if (M && M.params0 && M.init && M.derived) { try { const p = M.params0(), s = M.init(p); return Object.assign({}, s, M.derived(s, p), { p }); } catch (e) { /* макет */ } }
    return Object.assign({}, MK0, { p: Object.assign({}, MK0.p) });
  }

  // ---------- общи помощници (без заделяне на памет в кадъра) ----------
  let T_ = null; const _v = [], _q = [], _m = [];
  function tmp(T) { if (T_ === T) return; T_ = T; for (let k = 0; k < 8; k++) { _v[k] = new T.Vector3(); _q[k] = new T.Quaternion(); _m[k] = new T.Matrix4(); } _v.e = new T.Euler(); _v.s = new T.Vector3(); _v.Y = new T.Vector3(0, 1, 0); }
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
  // сливане на геометрии със запазени атрибути (names: допълнителни атрибути, напр. ["al","an"])
  function mergeG(T, list, names) {
    list = list.filter(Boolean); names = names || []; let n = 0;
    const gs = list.map(g => { const q = g.index ? g.toNonIndexed() : g; if (!q.attributes.normal) q.computeVertexNormals(); n += q.attributes.position.count; return q; });
    const P = new Float32Array(n * 3), N = new Float32Array(n * 3), X = names.map(k => new Float32Array(n * gs[0].attributes[k].itemSize)); let o = 0;
    gs.forEach((q, i) => { P.set(q.attributes.position.array, o * 3); N.set(q.attributes.normal.array, o * 3); names.forEach((k, j) => X[j].set(q.attributes[k].array, o * q.attributes[k].itemSize)); o += q.attributes.position.count; if (q !== list[i]) q.dispose(); list[i].dispose(); });
    const g = new T.BufferGeometry(); g.setAttribute("position", new T.BufferAttribute(P, 3)); g.setAttribute("normal", new T.BufferAttribute(N, 3));
    names.forEach((k, j) => g.setAttribute(k, new T.BufferAttribute(X[j], gs[0].attributes[k] ? gs[0].attributes[k].itemSize : 1))); return g;
  }
  function lumpy(T, r, x, y, z, seed, sx, sy, sz, amp, seg) {
    const sgm = seg || (LOW() ? 16 : 22), g = new T.SphereGeometry(1, sgm, Math.max(8, (sgm * 0.72) | 0)), p = g.attributes.position, f = 2.3, ph = seed * 1.7, a = amp == null ? 0.1 : amp;
    for (let i = 0; i < p.count; i++) { const X = p.getX(i), Y = p.getY(i), Z = p.getZ(i), d = 1 + a * (Math.sin(X * f + ph) * Math.cos(Y * f * 1.3 - Z * f) + 0.6 * Math.sin(Y * f * 2.3 + Z * f * 1.9 + ph) + 0.4 * Math.cos(X * f * 3.1 - Y * f * 2.7 + Z * f * 3.7 + ph));
      p.setXYZ(i, X * d * r * (sx || 1) + x, Y * d * r * (sy || 1) + y, Z * d * r * (sz || 1) + z); }
    g.computeVertexNormals(); return g;
  }
  function pool(T, par, geo, mat, max, ro) {
    const m = new T.InstancedMesh(geo, mat, Math.max(1, max)); m.count = 0; m.frustumCulled = false; m.instanceMatrix.setUsage(T.DynamicDrawUsage); if (ro != null) m.renderOrder = ro; par.add(m);
    return { m, k: 0, max: Math.max(1, max) };
  }
  function put(P, pos, s, q) { if (P.k >= P.max || s <= 0.0001) return; _v.s.set(s, s, s); _m[0].compose(pos, q || _q[5], _v.s); P.m.setMatrixAt(P.k++, _m[0]); }
  function putS(P, pos, sv, q) { if (P.k >= P.max) return; _m[0].compose(pos, q || _q[5], sv); P.m.setMatrixAt(P.k++, _m[0]); }
  function endP(P) { P.m.count = P.k; P.m.instanceMatrix.needsUpdate = true; P.k = 0; }
  function stream(P, paths, n, o) {
    o = o || {}; const R = RNG(o.seed || (n * 7 + paths.length * 13)), ph = new Float32Array(n), j = new Float32Array(n * 3), sp = new Float32Array(n);
    for (let i = 0; i < n; i++) { ph[i] = R(); j[3 * i] = R() * 2 - 1; j[3 * i + 1] = R() * 2 - 1; j[3 * i + 2] = R() * 2 - 1; sp[i] = 0.8 + 0.4 * R(); }
    return { P, paths, n, ph, j, sp, acc: 0, jit: o.jit || 0, size: o.size || 1, fade: o.fade == null ? 0.12 : o.fade, spin: o.spin == null ? 1 : o.spin };
  }
  function runS(S, cnt, speed, dt, t) {
    S.acc += dt * speed; const n = Math.min(S.n, Math.round(cnt)), v = _v[1], q = _q[1], e = _v.e, NP = S.paths.length;
    for (let i = 0; i < n; i++) {
      const u = fr(S.ph[i] + S.acc * S.sp[i]), pa = S.paths[i % NP]; pathAt(pa, u, v);
      if (S.jit) { const w = Math.sin(u * Math.PI); v.x += S.jit * S.j[3 * i] * w; v.y += S.jit * S.j[3 * i + 1] * w; v.z += S.jit * S.j[3 * i + 2] * w; }
      const f = S.fade > 0 ? Math.min(1, u / S.fade, (1 - u) / S.fade) : 1;
      e.set(S.j[3 * i] * 3 + t * S.spin * S.j[3 * i + 1], S.j[3 * i + 1] * 3 + t * S.spin * 0.7, S.j[3 * i + 2] * 3); q.setFromEuler(e);
      put(S.P, v, S.size * f, q);
    }
  }
  function stdOnly(o) { const r = Object.assign({}, o); ["clearcoat", "clearcoatRoughness", "sheen", "transmission"].forEach(k => delete r[k]); return r; }
  function physMat(T, hex, o, real) {
    o = o || {};
    if (!real) return new T.MeshStandardMaterial(Object.assign({ color: lin(T, hex), roughness: 0.7, metalness: 0 }, stdOnly(o)));
    return new T.MeshPhysicalMaterial(Object.assign({ color: lin(T, hex), roughness: 0.55, metalness: 0, clearcoat: LOW() ? 0.3 : 0.55, clearcoatRoughness: 0.3, envMapIntensity: 0.8 }, o));
  }
  function recolor(T, g, hex) {
    const c = g.attributes.color, b = lin(T, hex); if (!c) return paint(T, g, hex);
    for (let i = 0; i < c.count; i++) { const l = Math.pow(0.2126 * c.getX(i) + 0.7152 * c.getY(i) + 0.0722 * c.getZ(i), 1 / 2.2), f = 0.72 + 0.5 * l; c.setXYZ(i, b.r * f, b.g * f, b.b * f); }
    c.needsUpdate = true; return g;
  }
  function paint(T, g, hex) {
    const p = g.attributes.position, n = p.count, c = new Float32Array(n * 3), b = lin(T, hex);
    for (let i = 0; i < n; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i), f = 0.82 + 0.16 * Math.sin(x * 1.3 + y * 0.9) * Math.cos(z * 1.1 - y * 0.7); c[3 * i] = b.r * f; c[3 * i + 1] = b.g * f; c[3 * i + 2] = b.b * f; }
    g.setAttribute("color", new T.BufferAttribute(c, 3)); return g;
  }
  function molM(T, real) {
    if (!real) return new T.MeshStandardMaterial({ color: 0xffffff, roughness: 0.6, metalness: 0, vertexColors: true });
    return new T.MeshPhysicalMaterial({ color: 0xffffff, vertexColors: true, roughness: 0.5, metalness: 0, clearcoat: 0.35, clearcoatRoughness: 0.4, envMapIntensity: 0.7 });
  }
  const ld = (ctx, T, url) => (typeof MK !== "undefined" && MK.loadMesh ? MK.loadMesh(T, url).then(g => (ctx.dead ? null : g.clone())) : Promise.reject(new Error("MK")));
  function scaleBar(T, len, label, size) {
    try { if (window.S1K && S1K.scale) return S1K.scale(T, len, label, { size: size || 0.4, th: len * 0.012 }); } catch (e) { /* без линийка */ }
    return null;
  }
  // onBeforeCompile с уникален ключ: различни константи в GLSL → отделни програми (иначе r128 ги споделя по текста на функцията)
  function obc(m, key, fn) { m.onBeforeCompile = fn; m.customProgramCacheKey = () => key; return m; }
  const NZ = "float nz=0.55*sin(dot(q,vec3(1.9,1.1,-0.7))+0.8*sin(dot(q,vec3(-0.6,2.3,1.4))))+0.3*sin(dot(q,vec3(1.3,-0.9,2.6))*1.7+0.7)+0.2*sin(dot(q,vec3(-2.1,0.4,1.7))*2.9+1.9);";
  const F = x => (+x).toFixed(4);
  // тъкан: шум по позиция; c.dil (uDil — разширяване по нормалата), c.win (прозорец по ос), c.rf (радиално избледняване), c.fres, c.op (uOp), c.gl (uGl/uGc)
  function tisM(T, hex, real, o, c) {
    c = c || {}; const m = physMat(T, hex, o, real), U = c.U || {};
    if (c.win || c.rf || c.fres || c.op) { m.transparent = true; if (c.fres || c.op) m.depthWrite = !!c.dw; }
    const key = "tis" + JSON.stringify([c.ms || 1, c.mot == null ? 0.1 : c.mot, c.win || 0, c.rf || 0, c.fres || 0, c.op ? 1 : 0, c.gl ? 1 : 0, c.dil ? 1 : 0, c.dw ? 1 : 0]);
    return obc(m, key, sh => {
      Object.assign(sh.uniforms, U);
      sh.vertexShader = sh.vertexShader.replace("#include <common>", "#include <common>\nvarying vec3 vOP;" + (c.dil ? "uniform float uDil;" : ""))
        .replace("#include <begin_vertex>", "#include <begin_vertex>\n" + (c.dil ? "transformed+=normal*uDil;" : "") + "vOP=position;");
      sh.fragmentShader = sh.fragmentShader.replace("#include <common>", "#include <common>\nvarying vec3 vOP;" + (c.op ? "uniform float uOp;" : "") + (c.gl ? "uniform float uGl;uniform vec3 uGc;" : ""))
        .replace("#include <color_fragment>", `#include <color_fragment>\n{vec3 q=vOP*${F(c.ms || 1)};${NZ}diffuseColor.rgb*=1.0+${F(c.mot == null ? 0.1 : c.mot)}*nz;}`);
      if (c.gl) sh.fragmentShader = sh.fragmentShader.replace("#include <emissivemap_fragment>", "#include <emissivemap_fragment>\ntotalEmissiveRadiance+=uGc*uGl;");
      let dd = "";
      if (c.win) { const w = c.win; dd += `gl_FragColor.a*=smoothstep(${F(w[1])},${F(w[2])},vOP.${w[0]})*(1.0-smoothstep(${F(w[3])},${F(w[4])},vOP.${w[0]}));`; }
      if (c.rf) dd += `gl_FragColor.a*=1.0-smoothstep(${F(c.rf[0])},${F(c.rf[1])},length(vOP));`;
      if (c.fres) dd += `{float fr=pow(1.0-abs(dot(normalize(vNormal),normalize(vViewPosition))),2.0);gl_FragColor.a*=mix(${F(c.fres[0])},${F(c.fres[1])},fr);}`;
      if (c.op) dd += "gl_FragColor.a*=uOp;";
      if (dd) sh.fragmentShader = sh.fragmentShader.replace("#include <dithering_fragment>", "#include <dithering_fragment>\n" + dd);
    });
  }
  // съдова стена от ендотелни клетки: мозайка по (al — дължина, an — ъгъл 0..1), цепки (тъмни линии), ядра (изпъкнали, по-тъмни);
  // c: {na — клетки по обиколката, lc — дължина на клетка, circ — обиколка, nl/nw — полуоси на ядрото, nb — изпъкване, a0 — прозрачност, pc — оттенък по Pc, fe — избледняващи краища, pump}
  function cellMat(T, hex, real, U, c) {
    const m = physMat(T, hex, { roughness: 0.5, clearcoat: real ? 0.5 : 0, clearcoatRoughness: 0.3, side: T.DoubleSide, envMapIntensity: 0.75 }, real);
    m.transparent = true; m.depthWrite = false;
    const key = "cell" + [c.na, c.lc, c.circ.toFixed(3), c.nl, c.nw, c.nb, c.a0, c.pc ? 1 : 0, c.fe ? 1 : 0, c.pump ? 1 : 0, c.nuc, c.dim ? 1 : 0].join("_");
    const NU = lin(T, c.nuc), RE = lin(T, COL.red), PL = lin(T, COL.plum), v3 = k => `vec3(${F(k.r)},${F(k.g)},${F(k.b)})`;
    const MOS = `float h21(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
vec3 mos(float al,float an){float a2=an+0.025*sin(al*1.9);float rw=floor(a2*${F(c.na)});float fa=fract(a2*${F(c.na)});
float s=al/${F(c.lc)}+0.5*rw+0.12*sin(a2*12.566+rw*1.7);float ci=floor(s);float fs=fract(s);float h=h21(vec2(ci,rw+3.0));
float bd=min(min(fs,1.0-fs)*${F(c.lc)},min(fa,1.0-fa)*${F(c.circ / c.na)});
vec2 d=vec2((fs-0.5-0.16*(h-0.5))*${F(c.lc / c.nl)},(fa-0.5-0.24*(fract(h*7.31)-0.5))*${F(c.circ / c.na / c.nw)});
return vec3(bd,1.0-smoothstep(0.55,1.0,length(d)),h);}`;
    const DEF = { uPA: { value: 30 }, uPV: { value: 10 }, uPcT: { value: 0 }, uPh: { value: 0 }, uC: { value: 0 }, uDil: { value: 0 }, uDim: { value: 1 } };
    return obc(m, key, sh => {
      Object.assign(sh.uniforms, DEF, U);
      sh.vertexShader = sh.vertexShader.replace("#include <common>", "#include <common>\nattribute float al;attribute float an;attribute float ux;varying float vAl;varying float vAn;varying float vU;uniform float uPh,uC,uDil;\n" + MOS)
        .replace("#include <begin_vertex>", `#include <begin_vertex>\nvAl=al;vAn=an;vU=ux;{vec3 mm=mos(al,an);transformed+=normal*(${F(c.nb)}*mm.y+uDil${c.pump ? "-uC*(0.5+0.5*sin(al*0.9-uPh))" : ""});}`);
      sh.fragmentShader = sh.fragmentShader.replace("#include <common>", "#include <common>\nuniform float uPA,uPV,uPcT,uDim;varying float vAl;varying float vAn;varying float vU;float gNu;float gLn;\n" + MOS)
        .replace("#include <color_fragment>", `#include <color_fragment>
{vec3 mm=mos(vAl,vAn);gLn=1.0-smoothstep(0.012,0.05,mm.x);gNu=mm.y;vec3 b=diffuseColor.rgb*(0.86+0.26*mm.z);
 float ch=0.82+0.18*sin(vAl*37.0+vAn*53.0)*sin(vAl*23.0-vAn*71.0);b=mix(b,${v3(NU)}*ch,0.82*gNu);b*=1.0-0.42*gLn;
 ${c.pc ? `float pc=mix(uPA,uPV,vU);vec3 tc=mix(${v3(PL)},${v3(RE)},clamp((pc-5.0)/38.0,0.0,1.0));b=mix(b,tc,0.7*uPcT);` : ""}diffuseColor.rgb=b;}`);
      if (c.pc) sh.fragmentShader = sh.fragmentShader.replace("#include <emissivemap_fragment>", `#include <emissivemap_fragment>\n{float pc=mix(uPA,uPV,vU);totalEmissiveRadiance+=mix(${v3(PL)},${v3(RE)},clamp((pc-5.0)/38.0,0.0,1.0))*0.34*uPcT;}`);
      sh.fragmentShader = sh.fragmentShader.replace("#include <dithering_fragment>", `#include <dithering_fragment>
{float fr=pow(1.0-abs(dot(normalize(vNormal),normalize(vViewPosition))),1.6);gl_FragColor.a=clamp(mix(${F(c.a0)},0.92,fr)+0.5*gNu+0.3*gLn,0.0,1.0)${c.fe ? "*smoothstep(0.0,0.1,vU)*(1.0-smoothstep(0.88,1.0,vU))" : ""}${c.dim ? "*uDim" : ""};}`);
    });
  }
  // тръба с атрибути al (дължина), an (ъгъл 0..1), ux (0..1); rF(u, l) — радиус
  function tubeA(T, pts, n, rs, rF) {
    const cur = new T.CatmullRomCurve3(pts.map(p => VV(T, p)), false, "centripetal"), Fr = cur.computeFrenetFrames(n, false), Lc = cur.getLength();
    const P = [], A = [], AN = [], UX = [], I = [], p = new T.Vector3(), d = new T.Vector3();
    for (let i = 0; i <= n; i++) { const u = i / n; cur.getPointAt(u, p); const Nn = Fr.normals[i], Bn = Fr.binormals[i], r = rF(u, u * Lc);
      for (let j = 0; j <= rs; j++) { const a = j / rs * TAU; d.set(0, 0, 0).addScaledVector(Nn, Math.cos(a)).addScaledVector(Bn, Math.sin(a));
        P.push(p.x + d.x * r, p.y + d.y * r, p.z + d.z * r); A.push(u * Lc); AN.push(j / rs); UX.push(u); } }
    for (let i = 0; i < n; i++) for (let j = 0; j < rs; j++) { const a = i * (rs + 1) + j, b = a + rs + 1; I.push(a, a + 1, b, b, a + 1, b + 1); }
    const g = new T.BufferGeometry(); g.setAttribute("position", new T.Float32BufferAttribute(P, 3)); g.setAttribute("al", new T.Float32BufferAttribute(A, 1));
    g.setAttribute("an", new T.Float32BufferAttribute(AN, 1)); g.setAttribute("ux", new T.Float32BufferAttribute(UX, 1)); g.setIndex(I); g.computeVertexNormals();
    return { g, cur, Fr, L: Lc, n, rF };
  }
  // гладкомускулен слой: вретеновидни клетки, увити по обиколката (редове по оста, разминати с половин клетка), удължени ядра;
  // c: {circ — обиколка, hc — височина на реда, nc — клетки в ред, pump — перисталтика (uC, uPh)}; uDil — разширяване
  function smcMat(T, real, U, c) {
    const m = physMat(T, COL.smc, { roughness: 0.55, clearcoat: real ? 0.35 : 0, clearcoatRoughness: 0.35, side: T.DoubleSide, envMapIntensity: 0.7 }, real);
    m.transparent = true; m.depthWrite = false;
    const NUc = lin(T, 0x5a2a22), key = "smc" + [c.circ.toFixed(3), c.hc, c.nc, c.pump ? 1 : 0].join("_");
    const SP = `float h21(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
vec3 spc(float al,float an){float r=al/${F(c.hc)};float rw=floor(r);float fy=fract(r)-0.5;float s=an*${F(c.nc)}+0.5*mod(rw,2.0)+0.2*h21(vec2(rw,1.0));float ci=floor(s);float fa=fract(s);
float tp=pow(max(sin(3.14159*fa),0.0),0.6);float w=abs(fy)/(0.44*tp+1e-3);float cell=1.0-smoothstep(0.72,1.0,w);
vec2 d=vec2((fa-0.5)*${F(c.circ / c.nc)}/0.5,fy*${F(c.hc)}/0.12);float nu=(1.0-smoothstep(0.6,1.0,length(d)))*cell;return vec3(cell,nu,h21(vec2(ci,rw)));}`;
    const DEF = { uDil: { value: 0 }, uPh: { value: 0 }, uC: { value: 0 } };
    return obc(m, key, sh => {
      Object.assign(sh.uniforms, DEF, U);
      sh.vertexShader = sh.vertexShader.replace("#include <common>", "#include <common>\nattribute float al;attribute float an;varying float vAl;varying float vAn;uniform float uDil,uPh,uC;\n" + SP)
        .replace("#include <begin_vertex>", `#include <begin_vertex>\nvAl=al;vAn=an;{vec3 sc=spc(al,an);transformed+=normal*(0.05*sc.x+uDil${c.pump ? "-uC*(0.5+0.5*sin(al*0.9-uPh))" : ""});}`);
      sh.fragmentShader = sh.fragmentShader.replace("#include <common>", "#include <common>\nvarying float vAl;varying float vAn;float gC;\n" + SP)
        .replace("#include <color_fragment>", `#include <color_fragment>
{vec3 sc=spc(vAl,vAn);gC=sc.x;float st=0.9+0.1*sin(fract(vAl/${F(c.hc)})*60.0+sc.z*6.0);vec3 b=diffuseColor.rgb*(0.82+0.3*sc.z)*st;
 b=mix(b,vec3(${F(NUc.r)},${F(NUc.g)},${F(NUc.b)}),0.75*sc.y);diffuseColor.rgb=b*mix(0.55,1.0,gC);}`)
        .replace("#include <dithering_fragment>", "#include <dithering_fragment>\n{float fr=pow(1.0-abs(dot(normalize(vNormal),normalize(vViewPosition))),1.5);gl_FragColor.a=clamp(mix(0.05,0.82,gC)+0.2*fr*gC,0.0,1.0);}");
    });
  }
  // точка на тръбата: u (0..1), ъгъл an (0..1), радиус r
  function tubePt(tb, u, an, r, o) {
    const i = clamp(Math.round(u * tb.n), 0, tb.n), Nn = tb.Fr.normals[i], Bn = tb.Fr.binormals[i], a = an * TAU; tb.cur.getPointAt(clamp(u, 0, 1), o);
    return o.addScaledVector(Nn, Math.cos(a) * r).addScaledVector(Bn, Math.sin(a) * r);
  }
  function lvl(ctx, G, key, base) { const g = new ctx.T.Group(); g.name = "lv_" + key; G.scene.add(g); ctx.LV[key] = { g, base }; g.scale.setScalar(base); return g; }
  function rrShape(T, w, h, r) { const s = new T.Shape(), x = -w / 2, y = -h / 2; s.moveTo(x + r, y); s.lineTo(x + w - r, y); s.quadraticCurveTo(x + w, y, x + w, y + r); s.lineTo(x + w, y + h - r); s.quadraticCurveTo(x + w, y + h, x + w - r, y + h); s.lineTo(x + r, y + h); s.quadraticCurveTo(x, y + h, x, y + h - r); s.lineTo(x, y + r); s.quadraticCurveTo(x, y, x + r, y); return s; }
  function rbcGeo(T) { const pr = [], h = r => 0.5 * Math.sqrt(Math.max(0, 1 - r * r)) * (0.207 + 2.003 * r * r - 1.123 * r * r * r * r);
    for (let j = 0; j <= 10; j++) pr.push(new T.Vector2(Math.max(0.001, j / 10), h(j / 10)));
    for (let j = 10; j >= 0; j--) pr.push(new T.Vector2(Math.max(0.001, j / 10), -h(j / 10)));
    const g = new T.LatheGeometry(pr, 16); g.computeVertexNormals(); return g; }
  // колагенов сноп: nf фибрила, усукани около вълнообразна ос
  function bundle(T, pts, rB, nf, seed, seg) {
    const cur = new T.CatmullRomCurve3(pts.map(p => VV(T, p)), false, "centripetal"), n = seg || 60, Fr = cur.computeFrenetFrames(n, false), Lc = cur.getLength(), R = RNG(seed), out = [], p = new T.Vector3();
    for (let k = 0; k < nf; k++) { const a0 = k / nf * TAU + R() * 0.4, rr = rB * (0.45 + 0.2 * R()), tw = 0.35 + 0.15 * R(), P = [];
      for (let i = 0; i <= n; i++) { const u = i / n; cur.getPointAt(u, p); const a = a0 + tw * u * Lc / rB * 0.25; P.push(p.clone().addScaledVector(Fr.normals[i], Math.cos(a) * rr).addScaledVector(Fr.binormals[i], Math.sin(a) * rr)); }
      out.push(new T.TubeGeometry(new T.CatmullRomCurve3(P), n, rB * (0.3 + 0.1 * R()), LOW() ? 6 : 8, false)); }
    return out;
  }

  // =====================================================================================
  // НИВО 1: ТЯЛО (1 ед. = 1 m × 3; седнала поза, лице +z, глава +y, лявата страна x > 0)
  // =====================================================================================
  const BS = 3;
  function buildBody(ctx, T, G) {
    const g = lvl(ctx, G, "body", 1);
    const R = new T.Group(); R.scale.setScalar(BS); R.position.set(0, -0.19 * BS, -0.18 * BS); g.add(R); ctx.bR = R;
    const k = ctx.low ? 0.55 : 1; ctx.bk = k;
    ctx.bp = { lymph: pool(T, R, new T.SphereGeometry(1, 8, 6), physMat(T, COL.lymph, { roughness: 0.3, transparent: true, opacity: 0.85, emissive: lin(T, COL.lymph), emissiveIntensity: 0.25 }, ctx.real), Math.round(160 * k), 4) };
    ctx.skU = { uE: { value: 0 }, uUni: { value: 0 }, uPit: { value: 0 }, uEn: { value: 0 }, uPC: { value: new T.Vector3(-0.26, -0.32, 0.4) }, uOp: { value: ctx.real ? 0.3 : 0.38 }, uSk: { value: new T.Color(0.62, 0.38, 0.28) } };
    ctx.lymU = { uGl: { value: 0.2 }, uGc: { value: lin(T, COL.lym) } };
    ld(ctx, T, "m/patient.txt").then(geo => { if (geo) onBody(ctx, T, geo); }).catch(e => { if (!ctx.dead) console.warn("starling-3d: body", e && e.message); });
  }
  // оток: подбедриците и стъпалата набъбват по нормалата (∝ uE); ямка от пръст (uPit) — вдлъбнатина с наклонена нормала
  function skinShader(m, U, full) {
    const EW = "float ew=smoothstep(0.03,-0.30,position.y)*smoothstep(0.13,0.19,abs(position.x))*smoothstep(-0.85,-0.25,normal.y)*mix(1.0,position.x<0.0?1.5:0.12,uUni);vec3 dq=position-uPC;float pg=exp(-dot(dq,dq)/0.00018);";
    return obc(m, "skin" + (full ? 1 : 0), sh => {
      Object.assign(sh.uniforms, U);
      let vs = sh.vertexShader.replace("#include <common>", "#include <common>\nuniform float uE,uUni,uPit;uniform vec3 uPC;varying vec3 vOP;varying float vEw;");
      if (full) vs = vs.replace("#include <beginnormal_vertex>", "#include <beginnormal_vertex>\n{" + EW + "objectNormal=normalize(objectNormal-uPit*11111.0*pg*(dq-normal*dot(dq,normal)));}");
      sh.vertexShader = vs.replace("#include <begin_vertex>", "#include <begin_vertex>\n{" + EW + "transformed+=normal*(uE*ew-uPit*pg);vEw=ew;vOP=position;}");
      if (full) sh.fragmentShader = sh.fragmentShader.replace("#include <common>", "#include <common>\nuniform float uOp,uEn;uniform vec3 uSk;varying vec3 vOP;varying float vEw;")
        .replace("#include <color_fragment>", "#include <color_fragment>\n{float bl=smoothstep(0.005,-0.045,vOP.y)*smoothstep(0.1,0.14,abs(vOP.x));diffuseColor.rgb=mix(diffuseColor.rgb,uSk*(0.9+0.1*sin(vOP.y*90.0)),bl);float e=clamp(vEw*uEn,0.0,1.0);diffuseColor.rgb=mix(diffuseColor.rgb,vec3(0.22,0.42,0.68),0.24*e);}")
        .replace("#include <dithering_fragment>", "#include <dithering_fragment>\n{float fr=pow(1.0-abs(dot(normalize(vNormal),normalize(vViewPosition))),1.7);gl_FragColor.a=clamp(mix(uOp,0.95,fr)+0.22*clamp(vEw*uEn,0.0,1.0),0.0,1.0);}");
    });
  }
  function onBody(ctx, T, g) {
    if (ctx.dead) return; const R = ctx.bR, real = ctx.real, V = (x, y, z) => new T.Vector3(x, y, z);
    g.computeVertexNormals(); const P = g.attributes.position.array, n = P.length / 3;
    const sl = f => { let sx = 0, sy = 0, sz = 0, mz = -9, c = 0; for (let i = 0; i < n; i++) { const x = P[3 * i], y = P[3 * i + 1], z = P[3 * i + 2]; if (f(x, y, z)) { sx += x; sy += y; sz += z; if (z > mz) mz = z; c++; } } return c ? [sx / c, sy / c, sz / c, mz] : null; };
    const shin = (s, y0) => sl((x, y, z) => s * x > 0.12 && s * x < 0.36 && Math.abs(y - y0) < 0.015 && z > 0.2) || [s * 0.26, y0, 0.37, 0.41];
    const thigh = (s, z0) => sl((x, y, z) => s * x > 0.03 && s * x < 0.24 && y > -0.02 && y < 0.24 && Math.abs(z - z0) < 0.02) || [s * 0.12, 0.11, z0, z0];
    const tor = y0 => { let a = 9, b = -9; for (let i = 0; i < n; i++) { const x = P[3 * i], y = P[3 * i + 1], z = P[3 * i + 2]; if (Math.abs(x) < 0.06 && Math.abs(y - y0) < 0.012) { if (z < a) a = z; if (z > b) b = z; } } return a < b ? [a, b] : [-0.08, 0.12]; };
    let yf = 9; for (let i = 0; i < n; i++) if (P[3 * i + 1] < yf) yf = P[3 * i + 1];
    // голи подбедрици: цвят на кожата от стъпалата (крачолите свършват под коляното)
    { const C = g.attributes.color; if (C) { let r = 0, gg = 0, b = 0, c = 0; for (let i = 0; i < n; i++) if (P[3 * i + 1] < yf + 0.03 && P[3 * i + 1] > yf + 0.01) { r += C.getX(i); gg += C.getY(i); b += C.getZ(i); c++; } if (c) ctx.skU.uSk.value.setRGB(r / c, gg / c, b / c); } }
    // ямка: най-предната точка на дясната пищял (x < 0) при y ≈ −0,32
    { let bz = -9, bi = -1; for (let i = 0; i < n; i++) { const x = P[3 * i], y = P[3 * i + 1], z = P[3 * i + 2]; if (x < -0.12 && x > -0.36 && Math.abs(y + 0.32) < 0.008 && z > bz) { bz = z; bi = i; } }
      if (bi >= 0) ctx.skU.uPC.value.set(P[3 * bi], P[3 * bi + 1], P[3 * bi + 2]); }
    // --- кожа: полупрозрачна по Френел; дълбочина отпред (pre), за да не се виждат задните стени ---
    const pre = new T.Mesh(g, skinShader(new T.MeshBasicMaterial({ colorWrite: false, depthWrite: true, transparent: true, polygonOffset: true, polygonOffsetFactor: 1, polygonOffsetUnits: 2 }), ctx.skU, false)); pre.renderOrder = 2.5; R.add(pre);
    const sm = real ? new T.MeshPhysicalMaterial({ vertexColors: true, roughness: 0.56, clearcoat: ctx.low ? 0 : 0.14, clearcoatRoughness: 0.5, envMapIntensity: 0.5, transparent: true, depthWrite: true })
      : new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.8, envMapIntensity: 0.2, transparent: true, depthWrite: true });
    skinShader(sm, ctx.skU, true); sm.depthFunc = T.LessEqualDepth; const skin = new T.Mesh(g, sm); skin.renderOrder = 3; R.add(skin);
    // --- под и стол (моделът е седнал) ---
    {
      const fl = new T.Mesh(new T.CircleGeometry(0.95, 48), new T.MeshStandardMaterial({ color: lin(T, COL.floor), roughness: 0.92, metalness: 0, transparent: true, opacity: 0.85 }));
      obc(fl.material, "floor", sh => { sh.vertexShader = sh.vertexShader.replace("#include <common>", "#include <common>\nvarying vec2 vQ;").replace("#include <begin_vertex>", "#include <begin_vertex>\nvQ=position.xy;"); sh.fragmentShader = sh.fragmentShader.replace("#include <common>", "#include <common>\nvarying vec2 vQ;").replace("#include <dithering_fragment>", "#include <dithering_fragment>\ngl_FragColor.a*=1.0-smoothstep(0.55,0.95,length(vQ));"); });
      fl.rotation.x = -Math.PI / 2; fl.position.set(0, yf - 0.002, 0.15); fl.renderOrder = 0; R.add(fl);
      let yb = 9, zb = 9, zk = -9;
      for (let i = 0; i < n; i++) { const x = P[3 * i], y = P[3 * i + 1], z = P[3 * i + 2];
        if (Math.abs(x) < 0.2 && z > -0.16 && z < 0.14 && y < 0.15 && y < yb) yb = y;
        if (Math.abs(x) < 0.12 && y > 0.2 && y < 0.45 && z < zb) zb = z;
        if (Math.abs(x) < 0.25 && y > -0.05 && y < 0.25 && z > zk) zk = z; }
      const z0 = zb - 0.02, z1 = Math.min(zk - 0.05, z0 + 0.48), wS = 0.48, tS = 0.045, yS = yb - 0.004;
      const ex = { depth: tS, bevelEnabled: true, bevelThickness: 0.012, bevelSize: 0.012, bevelSegments: 3, curveSegments: 6 };
      const cm = physMat(T, 0x3d4248, { roughness: 0.78 }, real), lm = physMat(T, COL.chair, { roughness: 0.32, metalness: 0.85 }, real), ch = new T.Group();
      const seat = new T.Mesh(new T.ExtrudeGeometry(rrShape(T, wS, z1 - z0, 0.05), ex), cm); seat.rotation.x = Math.PI / 2; seat.position.set(0, yS, (z0 + z1) / 2); ch.add(seat);
      const bH = 0.42, back = new T.Mesh(new T.ExtrudeGeometry(rrShape(T, wS * 0.92, bH, 0.05), Object.assign({}, ex, { depth: 0.035 })), cm); back.position.set(0, yS + 0.06 + bH / 2, z0 - 0.07); back.rotation.x = -0.12; ch.add(back);
      const lg = new T.CylinderGeometry(0.013, 0.011, 1, 12), hL = yS - tS - yf;
      [[-1, z0 + 0.04], [1, z0 + 0.04], [-1, z1 - 0.04], [1, z1 - 0.04]].forEach(([sx, z]) => { const l = new T.Mesh(lg, lm); l.scale.y = hL; l.position.set(sx * (wS / 2 - 0.04), yf + hL / 2, z); ch.add(l); });
      [-1, 1].forEach(sx => { const p = new T.Mesh(lg, lm); p.scale.y = 0.5; p.position.set(sx * (wS / 2 - 0.06), yS + 0.18, z0 - 0.055); ch.add(p); });
      ch.traverse(o => { if (o.isMesh) o.renderOrder = 1; }); R.add(ch);
    }
    // --- опорни точки: оси на подбедриците, бедрата, торса ---
    const SY = [-0.46, -0.4, -0.32, -0.24, -0.16, -0.08], TZ = [0.32, 0.24, 0.16, 0.08];
    const SH = { 1: SY.map(y => shin(1, y)), "-1": SY.map(y => shin(-1, y)) }, TH = { 1: TZ.map(z => thigh(1, z)), "-1": TZ.map(z => thigh(-1, z)) };
    const spZ = y => { const [a, b] = tor(y); return a + 0.3 * (b - a); }, mdZ = y => { const [a, b] = tor(y); return a + 0.45 * (b - a); };
    const knee = s => { const t = TH[s][0], h = SH[s][SH[s].length - 1]; return [(t[0] + h[0]) / 2, 0.06, Math.max(t[2], h[2]) + 0.02]; };
    // --- съдове (артерии, вени) — по осите на крайниците; не в мащаб по дебелина ---
    const art = s => [[0.012, 0.5, mdZ(0.5)], [0.014, 0.3, mdZ(0.3)], [s * 0.05, 0.17, mdZ(0.17) + 0.02], [s * 0.085, 0.12, 0.07]].concat(TH[s].slice().reverse().map(p => [p[0] - s * 0.025, p[1] - 0.012, p[2]]))
      .concat([knee(s).map((v, j) => j === 2 ? v - 0.05 : v)]).concat(SH[s].slice().reverse().map(p => [p[0], p[1], p[2] - 0.012]));
    const vein = s => [[-0.02, 0.5, mdZ(0.5) + 0.01], [-0.016, 0.3, mdZ(0.3) + 0.01], [s * 0.04, 0.17, mdZ(0.17) + 0.035], [s * 0.075, 0.12, 0.085]].concat(TH[s].slice().reverse().map(p => [p[0] - s * 0.04, p[1] - 0.005, p[2]]))
      .concat([knee(s).map((v, j) => j === 0 ? v - s * 0.03 : j === 2 ? v - 0.04 : v)]).concat(SH[s].slice().reverse().map(p => [p[0] - s * 0.022, p[1], p[2] + 0.006]));
    const aG = [], vG = [];
    [-1, 1].forEach(s => { aG.push(new T.TubeGeometry(new T.CatmullRomCurve3(art(s).map(p => VV(T, p))), 90, 0.004, 8, false)); vG.push(new T.TubeGeometry(new T.CatmullRomCurve3(vein(s).map(p => VV(T, p))), 90, 0.005, 8, false)); });
    const mA = new T.Mesh(mergeG(T, aG), physMat(T, COL.art, { roughness: 0.42, clearcoat: real ? 0.5 : 0 }, real)), mV = new T.Mesh(mergeG(T, vG), physMat(T, COL.vein, { roughness: 0.5, clearcoat: real ? 0.4 : 0 }, real));
    mA.renderOrder = 1.1; mV.renderOrder = 1.1; R.add(mA, mV);
    // --- капилярно легло на подбедрицата: фина мрежа (артериален → венозен край) ---
    {
      const Rn = RNG(31), list = [], ca = lin(T, COL.art), cv = lin(T, COL.vein);
      [-1, 1].forEach(s => { const c = SH[s][2]; for (let k = 0; k < 9; k++) {
        const y0 = c[1] + 0.09 * (Rn() - 0.5), a0 = (Rn() - 0.5) * 1.6, r0 = 0.032, pts = [];
        for (let j = 0; j < 5; j++) { const a = a0 + (j - 2) * 0.2 + 0.08 * (Rn() - 0.5), y = y0 + (j - 2) * 0.012 + 0.006 * (Rn() - 0.5); pts.push(V(c[0] + Math.sin(a) * r0 * s * -1, y, c[2] + Math.cos(a) * r0)); }
        const tg = new T.TubeGeometry(new T.CatmullRomCurve3(pts), 16, 0.0016, 5, false), uv = tg.attributes.uv, col = new Float32Array(uv.count * 3);
        for (let i = 0; i < uv.count; i++) { const w = uv.getX(i); col[3 * i] = ca.r + (cv.r - ca.r) * w; col[3 * i + 1] = ca.g + (cv.g - ca.g) * w; col[3 * i + 2] = ca.b + (cv.b - ca.b) * w; }
        tg.setAttribute("color", new T.BufferAttribute(col, 3)); list.push(tg); } });
      const geo = mergeG(T, list, ["color"]), m = new T.Mesh(geo, physMat(T, 0xffffff, { vertexColors: true, roughness: 0.45 }, real)); m.renderOrder = 1.1; R.add(m);
    }
    // --- лимфни съдове: стъпало → предно-медиално по подбедрицата → медиално по бедрото → ингвинални възли → cisterna chyli → гръден канал → ляв венозен ъгъл ---
    const cis = [0.008, 0.33, spZ(0.33)], ductPts = [cis, [0.006, 0.42, spZ(0.42)], [0.004, 0.52, spZ(0.52)], [0.01, 0.61, spZ(0.61) + 0.01], [0.032, 0.66, mdZ(0.66) - 0.005], [0.05, 0.645, mdZ(0.645) + 0.015]];
    const lymLeg = s => { const f = SH[s][0], out = [[f[0] - s * 0.012, f[1] - 0.03, f[2] + 0.075]];
      SH[s].forEach(p => out.push([p[0] - s * 0.018, p[1], p[2] + 0.62 * (p[3] - p[2])]));
      const kn = knee(s); out.push([kn[0] - s * 0.045, kn[1], kn[2] - 0.03]);
      TH[s].forEach(p => out.push([p[0] - s * 0.045, p[1] + 0.012, p[2]]));
      out.push([s * 0.085, 0.125, 0.075], [s * 0.045, 0.2, mdZ(0.2)], [0.012 * s, 0.29, spZ(0.29) + 0.01], cis); return out; };
    const lgs = [lymLeg(-1), lymLeg(1)], lymG = lgs.map(pts => new T.TubeGeometry(new T.CatmullRomCurve3(pts.map(p => VV(T, p)), false, "centripetal"), 110, 0.0035, 6, false));
    lymG.push(new T.TubeGeometry(new T.CatmullRomCurve3(ductPts.map(p => VV(T, p)), false, "centripetal"), 50, 0.0048, 8, false));
    [-1, 1].forEach(s => { lymG.push(lumpy(T, 0.009, s * 0.088, 0.128, 0.076, 3 + s, 1.4, 0.8, 1, 0.12, 12), lumpy(T, 0.007, s * 0.07, 0.115, 0.09, 5 + s, 1.3, 0.8, 1, 0.12, 12)); });
    lymG.push(lumpy(T, 0.011, cis[0], cis[1], cis[2], 9, 0.9, 1.6, 0.9, 0.1, 12));
    const lm = tisM(T, COL.lym, real, { roughness: 0.5, clearcoat: real ? 0.4 : 0, emissive: lin(T, 0), emissiveIntensity: 1 }, { U: ctx.lymU, gl: true, mot: 0.08, ms: 80 });
    const mL = new T.Mesh(mergeG(T, lymG), lm); mL.renderOrder = 1.2; R.add(mL);
    const paths = lgs.map(pts => mkPath(T, pts.concat(ductPts.slice(1)), 160));
    ctx.bS = stream(ctx.bp.lymph, paths, ctx.bp.lymph.max, { size: 0.0042, jit: 0.0008, seed: 7, fade: 0.03, spin: 0.2 });
    const c2 = SH[-1][2], a3 = SH[-1][1];
    ctx.bA = { bed: V(c2[0] + 0.02, c2[1], c2[3] - 0.005), isf: V(SH[1][1][0], SH[1][1][1], SH[1][1][3]), lymv: V(TH[-1][1][0] + 0.045, TH[-1][1][1] + 0.012, TH[-1][1][2]), duct: V(0.004, 0.5, spZ(0.5)),
      ank: V(a3[0] - 0.03, a3[1], a3[3] - 0.01), pit: ctx.skU.uPC.value.clone().add(V(0, 0, 0.01)) };
    ctx.bodyReady = true; if (ctx.msg) { ctx.msg.remove(); ctx.msg = null; }
  }
  function updBody(ctx, S, dt, t) {
    if (!ctx.bodyReady) return;
    const U = ctx.skU, e = clamp(S.edema / 5.5, 0, 1.3), uni = sstep(12, 4, S.Lmax);
    U.uE.value = 0.019 * Math.sqrt(e); U.uEn.value = Math.min(1, e * 1.2); U.uUni.value = uni;
    // ямка: натиск ≈0,3 s, после бавно изглаждане (само при оток > 1 L)
    const ph = fr(t / 5.5), D = 0.0065 * sstep(1, 3.5, S.edema); U.uPit.value = D * (ph < 0.06 ? ph / 0.06 : Math.exp(-(ph - 0.06) * 3.2));
    ctx.lymU.uGl.value = 0.01 + 0.2 * clamp(Math.log(1 + S.Lrel) / Math.log(24), 0, 1);
    const lr = clamp(Math.log(1 + S.Lrel) / Math.log(24), 0, 1);
    runS(ctx.bS, ctx.bp.lymph.max * (0.18 + 0.82 * lr), 0.012 * (0.55 + 0.45 * Math.sqrt(clamp(S.Lrel, 0.2, 25)) / 2), dt, t); endP(ctx.bp.lymph);
  }

  // =====================================================================================
  // НИВО 2: КАПИЛЯРНО ЛЕГЛО (1 ед. = 10 µm × 0,45; леглото в равнината xz)
  // =====================================================================================
  const CS = 0.45, CR = 0.36, RA0 = 0.85, RV = 1.3, RL = 1.0;
  const ART = [[-8.6, 0.05, 7.8], [-8.7, 0.15, 3.5], [-8.5, -0.05, 0], [-8.65, 0.05, -3.5], [-8.6, 0, -7.8]];
  const VEN = [[8.6, 0, -7.8], [8.7, -0.1, -3.5], [8.5, 0.05, 0], [8.7, -0.05, 3.5], [8.6, 0, 7.8]];
  const CAPS = [[[-8.0, 0.1, -4.6], [-4, 0.55, -4.9], [0, -0.25, -4.2], [4, 0.45, -4.75], [7.6, 0.0, -4.4]],
    [[-7.9, -0.1, -1.6], [-4, -0.5, -1.15], [0, 0.35, -1.8], [4, -0.35, -1.25], [7.5, 0.1, -1.6]],
    [[-7.9, 0.0, 1.4], [-4, 0.45, 1.85], [0, -0.3, 1.25], [4, 0.35, 1.8], [7.5, -0.1, 1.5]],
    [[-7.8, 0.0, 4.2], [-4, 0.12, 4.35], [0, 0.0, 4.2], [4, 0.12, 4.32], [7.4, 0.0, 4.2]]];
  const LYMB = [[-3.6, -1.5, 0.1], [-1, -1.6, 0.0], [2, -1.85, 0.3], [5, -2.6, -0.2], [8.6, -3.6, -0.6], [12, -4.3, -1]];
  const MAINC = 3, KF = 0.075;   // главният капиляр (най-отпред); 0,075 ед. (0,75 µm) на mmHg
  function buildCap(ctx, T, G) {
    const g = lvl(ctx, G, "cap", CS), real = ctx.real, lo = ctx.low, k = lo ? 0.6 : 1, V = (x, y, z) => new T.Vector3(x, y, z), Rn = RNG(41);
    const U = ctx.cU = { uPA: { value: 30 }, uPV: { value: 10 }, uPcT: { value: 1 } }, aU = ctx.aU = { uDil: { value: 0 } };
    // капиляри: стена от ендотелни клетки (по 2 по обиколката, ≈34 µm дълги), ядра, цепки
    const tubes = CAPS.map(p => tubeA(T, p, lo ? 64 : 96, lo ? 14 : 20, () => CR)); ctx.capT = tubes; ctx.dimU = { value: 1 };
    const cc = { na: 3, lc: 3.0, circ: TAU * CR, nl: 0.6, nw: 0.26, nb: 0.09, a0: 0.28, pc: true, nuc: COL.nuc };
    const cmM = new T.Mesh(tubes[MAINC].g, cellMat(T, COL.endo, real, U, cc)); cmM.renderOrder = 3; g.add(cmM);
    const cmO = new T.Mesh(mergeG(T, tubes.filter((x, j) => j !== MAINC).map(t => t.g), ["al", "an", "ux"]), cellMat(T, COL.endo, real, { uPA: U.uPA, uPV: U.uPV, uPcT: U.uPcT, uDim: ctx.dimU }, Object.assign({ dim: true }, cc)));
    cmO.renderOrder = 3; g.add(cmO);
    // артериола (≈17 µm) с ендотел; гладкомускулни пръстени; венула (≈26 µm)
    const at = tubeA(T, ART, lo ? 50 : 70, lo ? 20 : 28, () => RA0), vt = tubeA(T, VEN, lo ? 50 : 70, lo ? 22 : 32, () => RV);
    const am = new T.Mesh(at.g, cellMat(T, COL.endo, real, aU, { na: 4, lc: 2.6, circ: TAU * RA0, nl: 0.5, nw: 0.28, nb: 0.05, a0: 0.3, fe: true, nuc: COL.nuc })); am.renderOrder = 3; g.add(am);
    const vm = new T.Mesh(vt.g, cellMat(T, COL.endo, real, {}, { na: 5, lc: 2.8, circ: TAU * RV, nl: 0.55, nw: 0.3, nb: 0.05, a0: 0.24, fe: true, nuc: COL.nuc })); vm.renderOrder = 3; g.add(vm);
    ctx.artT = at; ctx.venT = vt;
    // гладък мускул: непрекъснат слой вретеновидни клетки около артериолата; прекапилярни сфинктери — къс маншет в началото на всеки капиляр
    const st = tubeA(T, ART, lo ? 50 : 70, lo ? 24 : 32, () => RA0 + 0.14), sm = new T.Mesh(st.g, smcMat(T, real, aU, { circ: TAU * (RA0 + 0.14), hc: 0.3, nc: 3 })); sm.renderOrder = 3.5; g.add(sm);
    ctx.sU = { uDil: { value: 0 } };
    const sp = mergeG(T, tubes.map(tb => { const pts = []; for (let j = 0; j <= 6; j++) pts.push(tb.cur.getPointAt(0.035 + 0.05 * j / 6)); return tubeA(T, pts, 10, 14, () => CR + 0.09).g; }), ["al", "an"]);
    const spm = new T.Mesh(sp, smcMat(T, real, ctx.sU, { circ: TAU * (CR + 0.09), hc: 0.2, nc: 1 })); spm.renderOrder = 3.5; g.add(spm);
    // сляп лимфен капиляр между капилярите
    const lt = tubeA(T, LYMB, lo ? 44 : 60, lo ? 18 : 24, (u, l) => RL * Math.sqrt(Math.max(0.02, 1 - Math.pow(1 - Math.min(1, l / RL), 2))));
    const lmm = new T.Mesh(lt.g, cellMat(T, COL.lymE, real, { uDim: ctx.dimU }, { na: 3, lc: 3.2, circ: TAU * RL, nl: 0.55, nw: 0.3, nb: 0.05, a0: 0.36, fe: true, dim: true, nuc: 0x4a2a52 })); lmm.renderOrder = 3; g.add(lmm); ctx.lymT = lt;
    // еритроцити (процедурни; в „Реалистичен“ се сменят с модела)
    const NA = Math.round(26 * k), NV = Math.round(32 * k), NC = 6;
    ctx.rbcP = pool(T, g, rbcGeo(T), physMat(T, COL.rbc, { roughness: 0.5 }, real), NA + NV + NC * CAPS.length, 1);
    ctx.rbcA = new Float32Array(NA * 4); ctx.rbcV = new Float32Array(NV * 4);
    for (let i = 0; i < NA; i++) { ctx.rbcA[4 * i] = Rn(); ctx.rbcA[4 * i + 1] = Math.sqrt(Rn()) * 0.5; ctx.rbcA[4 * i + 2] = Rn() * TAU; ctx.rbcA[4 * i + 3] = Rn() * TAU; }
    for (let i = 0; i < NV; i++) { ctx.rbcV[4 * i] = Rn(); ctx.rbcV[4 * i + 1] = Math.sqrt(Rn()) * 0.85; ctx.rbcV[4 * i + 2] = Rn() * TAU; ctx.rbcV[4 * i + 3] = Rn() * TAU; }
    ctx.rbcC = new Float32Array(NC * CAPS.length); for (let i = 0; i < ctx.rbcC.length; i++) ctx.rbcC[i] = (i % NC) / NC + 0.05 * Rn();
    ctx.capPa = tubes.map(t => mkPath(T, t.cur.getSpacedPoints(80), 0)); ctx.artPa = mkPath(T, at.cur.getSpacedPoints(60), 0); ctx.venPa = mkPath(T, vt.cur.getSpacedPoints(60), 0);
    ctx.cAcc = 0;
    // вода: през цепките (по границите на клетките) навън/навътре по третини
    const wm = physMat(T, COL.water, { roughness: 0.15, transparent: true, opacity: 0.8, clearcoat: real ? 0.8 : 0 }, real);
    ctx.wP = pool(T, g, new T.SphereGeometry(1, 10, 8), wm, Math.round(260 * k), 4);
    const KP = lo ? 6 : 9; ctx.wS = [];
    tubes.forEach((tb, ci) => { for (let s = 0; s < 3; s++) { const out = [], inn = [];
      for (let j = 0; j < KP; j++) { const u = (s + 0.08 + 0.84 * Rn()) / 3, row = Math.floor(Rn() * 3) / 3, an = row - 0.025 * Math.sin(u * tb.L * 1.9) / 1 + 0.004 * (Rn() - 0.5);
        const a = tubePt(tb, u, an, 0.12, V(0, 0, 0)), b = tubePt(tb, u, an, CR, V(0, 0, 0)), c = tubePt(tb, u + 0.01 * (Rn() - 0.5), an + 0.03 * (Rn() - 0.5), CR + 0.9 + 0.6 * Rn(), V(0, 0, 0));
        out.push(mkPath(T, [a, b, c], 0)); inn.push(mkPath(T, [c, b, a], 0)); }
      ctx.wS.push({ ci, s, o: stream(ctx.wP, out, KP, { size: 0.085, fade: 0.15, seed: 50 + ci * 3 + s }), i: stream(ctx.wP, inn, KP, { size: 0.085, fade: 0.15, seed: 70 + ci * 3 + s }) }); } });
    // стрелки на силите (етап 4): над главния капиляр — Pc, −Pif, πif, πc; отдолу — нетна
    const arG = { sh: new T.CylinderGeometry(1, 1, 1, 12).translate(0, 0.5, 0), hd: new T.ConeGeometry(1, 1, 18).translate(0, 0.5, 0) };
    const mat = h => physMat(T, h, { roughness: 0.4, clearcoat: real ? 0.5 : 0, emissive: lin(T, h), emissiveIntensity: 0.18 }, real);
    const mH = mat(COL.hyd), mO = mat(COL.onc), mN = mat(COL.net), arr = new T.Group(); g.add(arr); ctx.arrG = arr; arr.visible = false;
    const mkA = (m, r) => { const a = new T.Group(), s = new T.Mesh(arG.sh, m), h = new T.Mesh(arG.hd, m); s.renderOrder = 5; h.renderOrder = 5; a.add(s, h); arr.add(a); return { g: a, s, h, r }; };
    const tm = tubes[MAINC], U3 = [0.17, 0.5, 0.83];
    ctx.arr = U3.map(u => { const p = tm.cur.getPointAt(u, V(0, 0, 0)); return { p, f: [mkA(mH, 0.07), mkA(mH, 0.07), mkA(mO, 0.07), mkA(mO, 0.07)], n: mkA(mN, 0.11) }; });
    ctx.arr[1].f.forEach(a => { a.g.visible = false; });
    const sc = scaleBar(T, 2, "20 µm", 0.8); if (sc) { sc.position.set(5.6, -2.8, 6.6); g.add(sc); ctx.capSc = sc; }
    ctx.cA = { arl: V(-8.6, 1.1, 6.2), vnl: V(8.6, 1.5, 6.4), aEnd: tm.cur.getPointAt(0.15, V(0, 0, 0)).add(V(0, 0.55, 0)), vEnd: tm.cur.getPointAt(0.85, V(0, 0, 0)).add(V(0, 0.55, 0)), rbc: V(0, 0, 0) };
    // модел на еритроцита (CC BY) — само в „Реалистичен“
    if (real && window.ORG && ORG.load) ORG.load("rbc").then(o => {
      if (ctx.dead || !o) return; let mesh = null; o.traverse(x => { if (x.isMesh && !mesh) mesh = x; }); if (!mesh) return;
      const geo = mesh.geometry.clone(); geo.computeBoundingSphere(); const s = 1 / Math.max(0.5, geo.boundingSphere.radius * 0.99); geo.center(); geo.scale(s, s, s);
      const om = mesh.material, m = new T.MeshPhysicalMaterial({ color: lin(T, COL.rbc), roughness: 0.48, metalness: 0, clearcoat: ctx.low ? 0.2 : 0.45, clearcoatRoughness: 0.35, envMapIntensity: 0.8, normalMap: om && om.normalMap ? om.normalMap : null });
      if (m.normalMap) m.normalScale.set(0.8, 0.8);
      const P = ctx.rbcP.m, og = P.geometry, omt = P.material; P.geometry = geo; P.material = m; og.dispose(); omt.dispose();
      o.traverse(x => { if (x.isMesh && x.material) x.material.dispose(); });
    }).catch(e => { if (!ctx.dead) console.warn("starling-3d: rbc", e && e.message); });
  }
  function setArrow(A, x, y, z, up, len) {
    const r = A.r, hl = Math.min(len * 0.45, r * 4.5), sl = Math.max(0.001, len - hl);
    A.g.position.set(x, y, z); A.g.rotation.set(0, 0, up ? 0 : Math.PI); A.s.scale.set(r, sl, r); A.h.position.y = sl; A.h.scale.set(r * 2.4, Math.max(0.001, hl), r * 2.4); A.g.visible = len > 0.02;
  }
  function updCap(ctx, S, dt, t, i) {
    const U = ctx.cU; U.uPA.value = S.PcA; U.uPV.value = S.PcV; U.uPcT.value += ((i === 1 ? 1 : 0) - U.uPcT.value) * Math.min(1, dt * 3);
    // артериола: тонус → радиус (∝ 1/тонус, визуално), пръстени и сфинктери
    const tn = clamp(S.tone / 100, 0.3, 1.6), rA = RA0 * clamp(1 + 0.55 * (1 - tn), 0.7, 1.3); ctx.aU.uDil.value = rA - RA0;
    const v = _v[2], q = _q[2], sv = _v.s, at = ctx.artPa, foc = i === 3;
    ctx.sU.uDil.value = -0.05 * clamp(tn - 0.7, -0.3, 0.6);
    ctx.dimU.value += ((foc ? 0.1 : 1) - ctx.dimU.value) * Math.min(1, dt * 3);
    // еритроцити: скорост ∝ Qc
    const qc = clamp(S.Qc / 100, 0.2, 2); ctx.cAcc += dt * 0.055 * qc;
    const P = ctx.rbcP, e = _v.e, NC = 6;
    for (let c = 0; c < ctx.capPa.length; c++) { const pa = ctx.capPa[c]; if (foc && c !== MAINC) continue;
      for (let j = 0; j < NC; j++) { const u = fr(ctx.rbcC[c * NC + j] + ctx.cAcc * 0.9), u0 = Math.min(u, 0.985); pathAt(pa, u, v); pathAt(pa, u0 + 0.012, _v[3]); pathAt(pa, u0, _v[4]);
        _v[3].sub(_v[4]).normalize(); q.setFromUnitVectors(_v.Y, _v[3]); const f = Math.min(1, u / 0.04, (1 - u) / 0.04); sv.set(0.33 * f, 0.36 * f, 0.33 * f); putS(P, v, sv, q);
        if (c === MAINC && j === 2) ctx.cA.rbc.copy(v); } }
    const A = ctx.rbcA; for (let j = 0; j < A.length / 4; j++) { const u = fr(A[4 * j] + ctx.cAcc * 0.7 * (1.3 - A[4 * j + 1])), r = A[4 * j + 1] * (rA - 0.35); pathAt(at, u, v); v.x += r * Math.cos(A[4 * j + 2]); v.y += r * Math.sin(A[4 * j + 2]);
      e.set(A[4 * j + 3] + t * 0.5, A[4 * j + 2], 0.3); q.setFromEuler(e); const f = Math.min(1, u / 0.05, (1 - u) / 0.05); put(P, v, 0.37 * f, q); }
    const B = ctx.rbcV, vp = ctx.venPa; for (let j = 0; j < B.length / 4; j++) { const u = fr(B[4 * j] + ctx.cAcc * 0.45 * (1.3 - B[4 * j + 1])), r = B[4 * j + 1] * (RV - 0.4); pathAt(vp, u, v); v.x += r * Math.cos(B[4 * j + 2]); v.y += r * Math.sin(B[4 * j + 2]);
      e.set(B[4 * j + 3] + t * 0.35, B[4 * j + 2], 0.3); q.setFromEuler(e); const f = Math.min(1, u / 0.05, (1 - u) / 0.05); put(P, v, 0.37 * f, q); }
    endP(P);
    // вода по третини: брой ∝ |Jv|, посока по знака
    for (let k = 0; k < ctx.wS.length; k++) { if (foc && ctx.wS[k].ci !== MAINC) continue; const W = ctx.wS[k], J = W.s === 0 ? S.JvA : W.s === 1 ? S.JvM : S.JvV, n = W.o.n * clamp(Math.abs(J) / 16, 0, 1);
      runS(J >= 0 ? W.o : W.i, n, 0.32, dt, t); }
    endP(ctx.wP);
    // стрелки (етап 4)
    const on = i === 3; ctx.arrG.visible = on;
    if (on) { const sg = S.p.sig, ends = [[S.PcA, S.NFPa], [S.Pcm, S.NFPm], [S.PcV, S.NFPv]];
      for (let k = 0; k < 3; k++) { const a = ctx.arr[k], p = a.p, top = p.y + CR, bot = p.y - CR, Pc = ends[k][0], N = ends[k][1];
        if (k !== 1) { setArrow(a.f[0], p.x - 0.72, top, p.z, true, KF * Math.max(0, Pc));
          const pif = -S.Pif; setArrow(a.f[1], p.x - 0.24, pif >= 0 ? top : top + KF * Math.abs(pif), p.z, pif >= 0, KF * Math.abs(pif));
          setArrow(a.f[2], p.x + 0.24, top, p.z, true, KF * sg * Math.max(0, S.piif));
          const pc = sg * S.p.pic; setArrow(a.f[3], p.x + 0.72, top + KF * pc, p.z, false, KF * pc); }
        const ln = KF * 1.3 * Math.abs(N); setArrow(a.n, p.x, N >= 0 ? bot : bot - ln, p.z, N < 0, ln); } }
  }

  // =====================================================================================
  // НИВО 3: СТЕНА В РАЗРЕЗ (1 ед. = 1 nm × 0,05): лумен горе, цепка, гликокаликс, базална мембрана
  // =====================================================================================
  const WS = 0.05, WH = 100, WX = 230, WD = 52;
  const CLX = [[0, -5], [-22, -3], [-45, 6], [-70, 10], [-100, 4]];   // ос на цепката: [y, x]
  const clx = y => { for (let k = 1; k < CLX.length; k++) if (y >= CLX[k][0]) { const a = CLX[k - 1], b = CLX[k], w = (y - a[0]) / (b[0] - a[0]); return a[1] + (b[1] - a[1]) * w; } return CLX[CLX.length - 1][1]; };
  const chw = y => 9 - 5.5 * Math.exp(-Math.pow((y + 45) / 7, 2));   // полуширина: 18 nm, в зоната на плътните връзки 7 nm
  function buildWall(ctx, T, G) {
    const g = lvl(ctx, G, "wall", WS), real = ctx.real, lo = ctx.low, k = lo ? 0.6 : 1, Rn = RNG(77), V = (x, y, z) => new T.Vector3(x, y, z);
    const NY = 40, edge = (s, ins) => { const o = []; for (let j = 0; j <= NY; j++) { const y = -WH * j / NY, yy = clamp(y, -WH + ins, -ins); o.push([clx(yy) + s * (chw(yy) + ins), yy]); } return o; };
    const cellShape = (s, ins) => { const sh = new T.Shape(), E = edge(s, ins), X = s * (WX - ins);
      if (s < 0) { sh.moveTo(X, -ins); E.forEach(p => sh.lineTo(p[0], p[1])); sh.lineTo(X, -WH + ins); }
      else { sh.moveTo(E[0][0], E[0][1]); sh.lineTo(X, -ins); sh.lineTo(X, -WH + ins); for (let j = E.length - 1; j >= 1; j--) sh.lineTo(E[j][0], E[j][1]); }
      sh.closePath(); return sh; };
    const memM = tisM(T, COL.memb, real, { roughness: 0.5, clearcoat: real ? 0.4 : 0 }, { mot: 0.08, ms: 0.25 });
    const cytM = tisM(T, COL.cyto, real, { roughness: 0.7, clearcoat: 0 }, { mot: 0.1, ms: 0.33 });
    ctx.cells = [-1, 1].map(s => { const cg = new T.Group(); g.add(cg);
      const sh = new T.Mesh(new T.ExtrudeGeometry(cellShape(s, 0), { depth: 2 * WD, bevelEnabled: false }), memM); sh.position.z = -WD; cg.add(sh);
      const ci = new T.Mesh(new T.ExtrudeGeometry(cellShape(s, 4.5), { depth: 2 * WD + 0.8, bevelEnabled: false }), cytM); ci.position.z = -WD - 0.4; cg.add(ci);
      // везикули (кавеоли) по срезната повърхност
      for (let j = 0; j < 3; j++) { const x = s * (55 + 60 * j + 12 * Rn()), y = j % 2 ? -WH + 19 : -19, ve = new T.Mesh(ctx.vesR || (ctx.vesR = new T.RingGeometry(10.5, 13.5, 28)), memM), vi = new T.Mesh(ctx.vesC || (ctx.vesC = new T.CircleGeometry(10.6, 28)), ctx.vesM || (ctx.vesM = physMat(T, 0xd9a596, { roughness: 0.8 }, real)));
        ve.position.set(x, y, WD + 1.0); vi.position.set(x, y, WD + 0.9); cg.add(ve, vi); }
      // гликокаликс: стъбла (синдекани) с GAG вериги; rk — ранг за разреждане ∝ σ
      const list = [], NS = Math.round(95 * k);
      for (let j = 0; j < NS; j++) { let x = s * (6 + Rn() * (WX - 30)); const z = (Rn() * 2 - 1) * (WD - 4), x0 = clx(0) + s * (chw(0) + 3); if (s * (x - x0) < 2) x = x0 + s * 2;
        const h = 28 + 26 * Rn(), lean = (Rn() - 0.5) * 12, pts = []; for (let m = 0; m <= 5; m++) { const f = m / 5; pts.push(V(x + lean * f + (m ? 3.5 * (Rn() - 0.5) : 0), h * f, z + (m ? 3.5 * (Rn() - 0.5) : 0))); }
        const cur = new T.CatmullRomCurve3(pts), rk = Rn(), parts = [new T.TubeGeometry(cur, 12, 0.8, 4, false)];
        for (let b = 0; b < 6; b++) { const p0 = cur.getPoint(0.25 + 0.12 * b), dir = V(Rn() - 0.5, 0.35 + 0.6 * Rn(), Rn() - 0.5).normalize(), ln = 7 + 9 * Rn(), cw = V(Rn() - 0.5, 0, Rn() - 0.5).multiplyScalar(4);
          parts.push(new T.TubeGeometry(new T.CatmullRomCurve3([p0, p0.clone().addScaledVector(dir, ln * 0.35).add(cw), p0.clone().addScaledVector(dir, ln * 0.7).sub(cw), p0.clone().addScaledVector(dir, ln).add(cw.multiplyScalar(0.5))]), 5, 0.45, 3, false)); }
        parts.forEach(pg => { const r = new Float32Array(pg.attributes.position.count).fill(rk); pg.setAttribute("rk", new T.BufferAttribute(r, 1)); list.push(pg); }); }
      const gm = new T.Mesh(mergeG(T, list, ["rk"]), ctx.glyM || (ctx.glyM = obc(physMat(T, COL.glyc, { roughness: 0.8, clearcoat: 0, envMapIntensity: 0.45, transparent: true, opacity: 0.8 }, real), "glyc", sh => {
        sh.uniforms.uDen = ctx.glyU; sh.vertexShader = sh.vertexShader.replace("#include <common>", "#include <common>\nattribute float rk;varying float vRk;").replace("#include <begin_vertex>", "#include <begin_vertex>\nvRk=rk;");
        sh.fragmentShader = sh.fragmentShader.replace("#include <common>", "#include <common>\nuniform float uDen;varying float vRk;").replace("#include <clipping_planes_fragment>", "#include <clipping_planes_fragment>\nif(vRk>uDen)discard;"); })));
      cg.add(gm); return cg; });
    ctx.glyU = { value: 1 };
    // базална мембрана (≈30 nm): влакнеста, леко прозрачна
    const bm = new T.Mesh(new T.BoxGeometry(2 * WX, 30, 2 * WD, 40, 3, 8), tisM(T, COL.bm, real, { roughness: 0.85, clearcoat: 0, transparent: true, opacity: 0.88 }, { mot: 0.22, ms: 0.35 }));
    bm.position.y = -WH - 15; g.add(bm);
    // албумин (PDB 1AO6 в nm; в „Опростен“ — гладка буца със същите размери)
    ctx.albGeo = lumpy(T, 4.2, 0, 0, 0, 3, 0.95, 0.76, 1.1, 0.12, 16); paint(T, ctx.albGeo, COL.alb); ctx.albPools = [];
    const albP = (par, max, ro) => { const P = pool(T, par, ctx.albGeo, ctx.albM || (ctx.albM = molM(T, real)), max, ro); ctx.albPools.push(P); return P; };
    const NAl = Math.round(40 * k); ctx.wAl = albP(g, NAl + 8, 2); ctx.wAlB = new Float32Array(NAl * 6);
    for (let j = 0; j < NAl; j++) { const b = ctx.wAlB; b[6 * j] = (Rn() * 2 - 1) * 125; b[6 * j + 1] = 64 + Rn() * 30; b[6 * j + 2] = (Rn() * 2 - 1) * (WD - 6); b[6 * j + 3] = Rn() * TAU; b[6 * j + 4] = Rn() * TAU; b[6 * j + 5] = 0.6 + 0.8 * Rn(); }
    // пътища през цепката (вода, албумин): лумен → гликокаликс → цепката по оста → базална мембрана → интерстициум
    const cpath = (x0, y0, z, jx) => { const p = [V(x0, y0, z), V(clx(0) + jx, 14, z * 0.6), V(clx(0), -1, z * 0.5)]; for (let j = 1; j < CLX.length; j++) p.push(V(CLX[j][1] + (j === 2 ? 0 : jx * 0.15), CLX[j][0], z * 0.5)); p.push(V(clx(-100) + jx, -WH - 18, z * 0.5), V(clx(-100) + jx * 3, -WH - 48, z * 0.6)); return mkPath(T, p, 60); };
    const wpa = [], apa = []; for (let j = 0; j < 12; j++) wpa.push(cpath((Rn() * 2 - 1) * 60, 40 + 30 * Rn(), (Rn() * 2 - 1) * 40, (Rn() - 0.5) * 6));
    for (let j = 0; j < 6; j++) apa.push(cpath((Rn() * 2 - 1) * 40, 75 + 20 * Rn(), (Rn() * 2 - 1) * 30, 0));
    ctx.wwP = pool(T, g, new T.SphereGeometry(1, 10, 8), physMat(T, COL.water, { roughness: 0.15, transparent: true, opacity: 0.8, clearcoat: real ? 0.8 : 0 }, real), Math.round(70 * k), 4);
    ctx.wwS = stream(ctx.wwP, wpa, ctx.wwP.max, { size: 3, fade: 0.06, seed: 81 }); ctx.wwR = stream(ctx.wwP, wpa.map(pa => { const N = pa.N, a = new Float32Array(N * 3), c = new Float32Array(N); for (let i = 0; i < N; i++) { a.set(pa.a.subarray(3 * (N - 1 - i), 3 * (N - i)), 3 * i); c[i] = pa.L - pa.c[N - 1 - i]; } return { a, c, L: pa.L, N }; }), ctx.wwP.max, { size: 3, fade: 0.06, seed: 82 });
    ctx.waS = stream(ctx.wAl, apa, 6, { size: 1, fade: 0.05, seed: 83, spin: 0.3 });
    const sc = scaleBar(T, 20, "20 nm", 7); if (sc) { sc.position.set(95, -WH - 44, WD + 2); g.add(sc); }
    ctx.wA = { glyc: V(-95, 40, WD - 8), cleft: V(clx(-45) + 0, -45, WD + 2), alb: V(0, 0, 0), water: V(0, 0, 0), endo: V(120, -50, WD + 2) };
    // истинската повърхност на албумина
    if (real) ld(ctx, T, "m/mol/alb_x.txt").then(geo => { if (!geo || ctx.dead) return; geo.computeVertexNormals(); geo.center(); recolor(T, geo, COL.alb); const old = ctx.albGeo; ctx.albGeo = geo; ctx.albPools.forEach(P => { P.m.geometry = geo; }); old.dispose(); })
      .catch(e => { if (!ctx.dead) console.warn("starling-3d: albumin", e && e.message); });
  }
  function updWall(ctx, S, dt, t) {
    const p = S.p, kf = clamp(p.Kf / 6.67, 0.3, 4), s1 = clamp(1 - p.sig, 0, 1);
    const wJ = 7 * clamp(1 + 0.6 * (kf - 1) + 6 * s1, 0.7, 4.5), sh = (wJ - 7) / 2; ctx.wJ = wJ;   // ширина на цепката при плътните връзки, nm
    ctx.cells[0].position.x += (-sh - ctx.cells[0].position.x) * Math.min(1, dt * 3); ctx.cells[1].position.x = -ctx.cells[0].position.x;
    ctx.glyU.value = clamp(1 - 2.6 * s1, 0.35, 1);
    // албумин в плазмата ∝ Cp; брауново движение над гликокаликса
    const B = ctx.wAlB, n = Math.min(B.length / 6, Math.round(B.length / 6 * clamp(S.Cp / 7.4, 0.15, 1.3))), v = _v[2], q = _q[2], e = _v.e;
    for (let j = 0; j < n; j++) { const w = B[6 * j + 5]; v.set(B[6 * j] + 6 * Math.sin(t * 0.4 * w + B[6 * j + 3]), B[6 * j + 1] + 5 * Math.sin(t * 0.33 * w + B[6 * j + 4]), B[6 * j + 2] + 5 * Math.cos(t * 0.37 * w + B[6 * j + 3]));
      e.set(B[6 * j + 3] + t * 0.3 * w, B[6 * j + 4], t * 0.2); q.setFromEuler(e); put(ctx.wAl, v, 1, q); if (j === 3) ctx.wA.alb.copy(v); }
    // албумин през цепката ∝ Jp (само ако цепката е по-широка от молекулата)
    runS(ctx.waS, clamp((S.Jp - 3) / 13, 0, 6) * sstep(7.5, 10, wJ), 0.05, dt, t); endP(ctx.wAl);
    // вода през цепката ∝ JvA (артериалният край)
    const J = S.JvA; runS(J >= 0 ? ctx.wwS : ctx.wwR, ctx.wwP.max * clamp(Math.abs(J) / 22, 0.05, 1), 0.09, dt, t);
    if (ctx.wwP.k > 2) ctx.wwP.m.getMatrixAt(2, _m[1]), ctx.wA.water.setFromMatrixPosition(_m[1]); else ctx.wA.water.set(clx(-22), -22, WD * 0.25);
    endP(ctx.wwP);
  }

  // =====================================================================================
  // НИВО 4: ИНТЕРСТИЦИУМ (1 ед. = 1 µm × 0,3): колаген, протеогликанов гел, фибробласт, свободна течност
  // =====================================================================================
  const GS = 0.3;
  const GB = [[[-19, -3, -5], [-8, -1.5, -3], [0, -3.5, 0], [9, -2, 2], [19, -3, 4]], [[-5, 6, -19], [-3, 4.5, -8], [1, 6, 1], [3, 4, 10], [4, 5.5, 19]],
    [[-19, 4, 9], [-9, 2, 5], [0, 3.5, 2], [10, 1.5, -2], [19, 3, -7]], [[11, -8, -19], [7, -6.5, -9], [3, -8, 0], [-1, -6.5, 9], [-4, -8, 19]], [[-18, 8, -6], [-6, 9, -1], [6, 7.5, 3], [18, 9, 6]]];
  function buildGel(ctx, T, G) {
    const g = lvl(ctx, G, "gel", GS), real = ctx.real, lo = ctx.low, k = lo ? 0.6 : 1, Rn = RNG(91), V = (x, y, z) => new T.Vector3(x, y, z);
    const cG = new T.Group(); g.add(cG); ctx.gC = cG; const sG = new T.Group(); g.add(sG); ctx.gS = sG;
    // колагенови снопове (≈2–3 µm, от фибрили), избледняват към краищата на пробата
    const bl = []; GB.forEach((p, j) => bundle(T, p, [1.5, 1.2, 1.1, 1.3, 0.9][j], lo ? 7 : 12, 100 + j, lo ? 50 : 70).forEach(x => bl.push(x)));
    const cm = new T.Mesh(mergeG(T, bl), tisM(T, COL.col, real, { roughness: 0.85, clearcoat: real ? 0.1 : 0, envMapIntensity: 0.35 }, { mot: 0.22, ms: 3.5, rf: [13, 18] })); cm.renderOrder = 2; cG.add(cm);
    // протеогликанови „четки“: хиалуронан с агрекан (не в мащаб по дебелина)
    const pl = [], NB = lo ? 10 : 18;
    for (let j = 0; j < NB; j++) { const a = V(Rn() - 0.5, Rn() - 0.5, Rn() - 0.5).normalize().multiplyScalar(15), b = a.clone().multiplyScalar(-1).add(V(6 * (Rn() - 0.5), 6 * (Rn() - 0.5), 6 * (Rn() - 0.5)));
      const pts = [a]; for (let m = 1; m < 4; m++) pts.push(a.clone().lerp(b, m / 4).add(V(7 * (Rn() - 0.5), 7 * (Rn() - 0.5), 7 * (Rn() - 0.5)))); pts.push(b);
      const cur = new T.CatmullRomCurve3(pts, false, "centripetal"), Lc = cur.getLength(), nb = Math.round(Lc / (lo ? 0.9 : 0.6)), Fr = cur.computeFrenetFrames(nb, false);
      pl.push(new T.TubeGeometry(cur, Math.round(Lc * 1.5), 0.05, 4, false));
      for (let m = 1; m < nb; m++) { const p0 = cur.getPointAt(m / nb), d = V(0, 0, 0).addScaledVector(Fr.normals[m], Math.cos(m * 2.4)).addScaledVector(Fr.binormals[m], Math.sin(m * 2.4)), ln = 0.7 + 0.5 * Rn();
        const cy = new T.CylinderGeometry(0.018, 0.03, ln, 3, 1, true); cy.translate(0, ln / 2, 0); _q[6].setFromUnitVectors(_v.Y.set(0, 1, 0), d); _m[6].compose(p0, _q[6], _v.s.set(1, 1, 1)); cy.applyMatrix4(_m[6]); pl.push(cy); } }
    ctx.pgU = { uOp: { value: 1 } };
    const pm = new T.Mesh(mergeG(T, pl), tisM(T, COL.pg, real, { roughness: 0.7, clearcoat: 0, envMapIntensity: 0.5 }, { U: ctx.pgU, op: true, dw: true, mot: 0.1, ms: 0.5, rf: [12, 17] })); pm.renderOrder = 3; sG.add(pm);
    // фибробласт с ядро
    const fbG = new T.Group(); fbG.position.set(-3.5, -6.2, -6); fbG.rotation.set(0.15, 0.7, 0.12); g.add(fbG);
    const fbM = tisM(T, COL.fib, real, { roughness: 0.55, clearcoat: real ? 0.4 : 0, transparent: true, opacity: 0.82 }, { mot: 0.12, ms: 0.8 });
    const body = mergeG(T, [lumpy(T, 1, 0, 0, 0, 4, 6.5, 1.25, 1.9, 0.08, lo ? 18 : 26), new T.TubeGeometry(new T.CatmullRomCurve3([V(5.5, 0, 0), V(9, 0.6, 1), V(13, 0.4, 2.5)]), 16, 0.35, 6), new T.TubeGeometry(new T.CatmullRomCurve3([V(-5.5, 0, 0), V(-9, -0.4, -1.2), V(-12.5, 0.3, -2.8)]), 16, 0.3, 6)]);
    const fb = new T.Mesh(body, fbM); fb.renderOrder = 2; fbG.add(fb);
    const nu = new T.Mesh(lumpy(T, 1, 0, 0, 0, 7, 2.3, 0.95, 1.25, 0.05, 18), physMat(T, COL.nuc, { roughness: 0.6 }, real)); nu.renderOrder = 1; fbG.add(nu);
    // езерца свободна течност (∝ оток)
    ctx.lakes = []; const lkM = tisM(T, COL.water, real, { roughness: 0.12, clearcoat: real ? 0.9 : 0, transparent: true, opacity: 0.42 }, { fres: [0.45, 1], mot: 0.05 });
    [[2, 0.5, 3, 1], [-5, 1.5, -2, 0.85], [6, -3, -4, 0.75], [-2, -3.5, 6, 0.8], [-8, -0.5, 5, 0.65], [5, 3, -7, 0.7], [0, -1, -3, 0.6]].forEach((p, j) => {
      const m = new T.Mesh(lumpy(T, 1, 0, 0, 0, 11 + j, 1.25, 0.8, 1, 0.16, 18), lkM); m.position.set(p[0], p[1], p[2]); m.userData.s = p[3]; m.renderOrder = 4; m.visible = false; sG.add(m); ctx.lakes.push(m); });
    // албумин (не в мащаб)
    const NAl = Math.round(80 * k); ctx.gAl = pool(T, sG, ctx.albGeo, ctx.albM, NAl, 2); ctx.albPools.push(ctx.gAl); ctx.gAlB = new Float32Array(NAl * 6);
    for (let j = 0; j < NAl; j++) { const b = ctx.gAlB, r = 12 * Math.cbrt(Rn()), th = Rn() * TAU, ph = Math.acos(2 * Rn() - 1); b[6 * j] = r * Math.sin(ph) * Math.cos(th); b[6 * j + 1] = r * Math.cos(ph) * 0.8; b[6 * j + 2] = r * Math.sin(ph) * Math.sin(th); b[6 * j + 3] = Rn() * TAU; b[6 * j + 4] = Rn() * TAU; b[6 * j + 5] = 0.6 + 0.8 * Rn(); }
    const sc = scaleBar(T, 5, "5 µm", 1.6); if (sc) { sc.position.set(7, -11.5, 8); g.add(sc); }
    ctx.gA = { col: V(-9, -1.5, -3), pg: V(0, 0, 0), alb: V(0, 0, 0), free: V(2, 0.5, 3) };
    { const pg0 = pm.geometry.attributes.position; ctx.gA.pg.set(pg0.getX(40), pg0.getY(40), pg0.getZ(40)); }
  }
  function updGel(ctx, S, dt, t) {
    const sw = clamp(Math.cbrt(S.Vif / 11), 0.9, 1.35); ctx.gS.scale.setScalar(sw); ctx.gC.scale.setScalar(1 + (sw - 1) * 0.45);
    ctx.pgU.uOp.value = 0.85 - 0.4 * clamp((S.Pif + 3) / 4, 0, 1);
    const e = clamp(S.edema / 5.5, 0, 1.3), ls = 3.4 * Math.sqrt(e);
    ctx.lakes.forEach((m, j) => { const s = ls * m.userData.s * (1 + 0.04 * Math.sin(t * 0.7 + j)); m.visible = s > 0.15; m.scale.setScalar(Math.max(0.01, s)); });
    const B = ctx.gAlB, n = Math.min(B.length / 6, Math.round(B.length / 6 * clamp(S.Mp / 700, 0.03, 1))), v = _v[2], q = _q[2], E = _v.e;
    for (let j = 0; j < n; j++) { const w = B[6 * j + 5]; v.set(B[6 * j] + 0.8 * Math.sin(t * 0.3 * w + B[6 * j + 3]), B[6 * j + 1] + 0.7 * Math.sin(t * 0.27 * w + B[6 * j + 4]), B[6 * j + 2] + 0.8 * Math.cos(t * 0.31 * w + B[6 * j + 3]));
      E.set(B[6 * j + 3] + t * 0.4 * w, B[6 * j + 4], 0); q.setFromEuler(E); put(ctx.gAl, v, 0.075, q); if (j === 5) ctx.gA.alb.copy(v); }
    endP(ctx.gAl);
  }

  // =====================================================================================
  // НИВО 5: ЛИМФЕН КАПИЛЯР (1 ед. = 10 µm × 0,42): дъбовидни клетки-клапи, закотвящи нишки, колектор
  // =====================================================================================
  const LS = 0.42, LR0 = 2.0, ROWS = [[-8.0, -4.4], [-4.6, -1.0], [-1.2, 2.4]], NPN = 5, LSPAN = TAU / NPN + 0.3, XC0 = 2.2, XC1 = 12.5, XV = 6.8, RCAGE = 4.4;
  const colR = x => { const a = x < XV ? (x - XC0) / (XV - XC0) : (x - XV) / (11.6 - XV); return 2.05 + 0.32 * Math.sin(Math.PI * clamp(a, 0, 1)); };
  function panelGeo(T, x0, x1, a0, seed, H) {
    const nu = 14, nv = 10, th = 0.08, P = [], Q = [], I = [];
    const pt = (u, v, sd) => { const lobe = 0.2 * Math.pow(Math.sin(Math.PI * u * 3 + seed), 2) + 0.06 * Math.sin(Math.PI * u), a = a0 + 0.03 * Math.sin(TAU * u + seed) + v * (LSPAN + lobe);
      const x = x0 + (x1 - x0) * u + 0.32 * Math.sin(5.3 * v + seed) * (1 - 4 * u * (1 - u)), r = LR0 + 0.05 - 0.14 * Math.pow(v, 1.2) + sd * th / 2; return [x - H[0], r * Math.cos(a) - H[1], r * Math.sin(a) - H[2]]; };
    for (let sd = 0; sd < 2; sd++) for (let i = 0; i <= nu; i++) for (let j = 0; j <= nv; j++) { P.push(...pt(i / nu, j / nv, sd ? -1 : 1)); Q.push(i / nu, j / nv); }
    const id = (sd, i, j) => sd * (nu + 1) * (nv + 1) + i * (nv + 1) + j;
    for (let i = 0; i < nu; i++) for (let j = 0; j < nv; j++) { const a = id(0, i, j), b = id(0, i + 1, j), c = id(0, i, j + 1), d = id(0, i + 1, j + 1); I.push(a, c, b, b, c, d);
      const a2 = id(1, i, j), b2 = id(1, i + 1, j), c2 = id(1, i, j + 1), d2 = id(1, i + 1, j + 1); I.push(a2, b2, c2, b2, d2, c2); }
    const loop = []; for (let i = 0; i <= nu; i++) loop.push([i, 0]); for (let j = 1; j <= nv; j++) loop.push([nu, j]); for (let i = nu - 1; i >= 0; i--) loop.push([i, nv]); for (let j = nv - 1; j >= 0; j--) loop.push([0, j]);
    for (let m = 0; m < loop.length - 1; m++) { const [i0, j0] = loop[m], [i1, j1] = loop[m + 1]; I.push(id(0, i0, j0), id(0, i1, j1), id(1, i0, j0), id(1, i0, j0), id(0, i1, j1), id(1, i1, j1)); }
    const g = new T.BufferGeometry(); g.setAttribute("position", new T.Float32BufferAttribute(P, 3)); g.setAttribute("pq", new T.Float32BufferAttribute(Q, 2)); g.setIndex(I); g.computeVertexNormals(); return g;
  }
  function buildLym(ctx, T, G) {
    const g = lvl(ctx, G, "lym", LS), real = ctx.real, lo = ctx.low, k = lo ? 0.6 : 1, Rn = RNG(121), V = (x, y, z) => new T.Vector3(x, y, z);
    const lg = new T.Group(); lg.position.x = -2.2; g.add(lg); ctx.lG = lg;
    // клетки-клапи: ядро в средата (pq), леко прозрачни
    const NU = lin(T, 0x4a2a52), pmat = obc(physMat(T, COL.lymE, { roughness: 0.5, clearcoat: real ? 0.5 : 0, clearcoatRoughness: 0.3, side: T.DoubleSide, transparent: true, opacity: 0.74, depthWrite: false }, real), "lymP", sh => {
      sh.vertexShader = sh.vertexShader.replace("#include <common>", "#include <common>\nattribute vec2 pq;varying vec2 vPq;varying vec3 vOP;").replace("#include <begin_vertex>", "#include <begin_vertex>\nvPq=pq;vOP=position;");
      sh.fragmentShader = sh.fragmentShader.replace("#include <common>", "#include <common>\nvarying vec2 vPq;varying vec3 vOP;").replace("#include <color_fragment>", `#include <color_fragment>
{vec3 q=vOP*2.0;${NZ}diffuseColor.rgb*=1.0+0.08*nz;vec2 d=(vPq-vec2(0.5,0.42))/vec2(0.13,0.085);float nu=1.0-smoothstep(0.6,1.0,length(d));
 diffuseColor.rgb=mix(diffuseColor.rgb,vec3(${F(NU.r)},${F(NU.g)},${F(NU.b)})*(0.85+0.15*nz),0.8*nu);diffuseColor.rgb*=0.62+0.38*smoothstep(0.0,0.06,vPq.y)*smoothstep(1.0,0.86,vPq.y)*smoothstep(0.0,0.05,vPq.x)*smoothstep(1.0,0.95,vPq.x);}`); });
    ctx.pan = [];
    ROWS.forEach((rw, ri) => { for (let j = 0; j < NPN; j++) { const a0 = j * TAU / NPN + ri * 0.63 + 0.2, ah = a0 + 0.3 * LSPAN, H = [0, LR0 * Math.cos(ah), LR0 * Math.sin(ah)], seed = ri * 5 + j;
      const m = new T.Mesh(panelGeo(T, rw[0], rw[1], a0, seed, H), pmat); m.position.set(H[0], H[1], H[2]); m.renderOrder = 3; lg.add(m);
      const xa = (rw[0] + rw[1]) / 2 + 0.6 * (Rn() - 0.5), aa = a0 + 0.08 * LSPAN, ra = LR0 + 0.09, att = [xa, ra * Math.cos(aa) - H[1], ra * Math.sin(aa) - H[2]];
      const am = ((Math.round((aa / TAU - 0.06) * 5) % 5) + 5) % 5, ab = (am / 5) * TAU + 0.06 * TAU, anc = V(xa + 0.8 * (Rn() - 0.5), (RCAGE - 0.45) * Math.cos(ab), (RCAGE - 0.45) * Math.sin(ab));
      const fe = a0 + LSPAN + 0.05, xm = (rw[0] + rw[1]) / 2;
      ctx.pan.push({ m, H, att, anc, ph: Rn() * TAU, fe, xm }); } });
    // слепият край
    const cap = new T.Mesh(new T.SphereGeometry(LR0 + 0.02, 24, 12, 0, TAU, 0, Math.PI / 2), tisM(T, COL.lymE, real, { roughness: 0.5, side: T.DoubleSide, transparent: true, opacity: 0.86 }, { mot: 0.1, ms: 1.2 }));
    cap.rotation.z = Math.PI / 2; cap.position.x = ROWS[0][0] + 0.15; cap.renderOrder = 3; lg.add(cap);
    // колектор (лимфангиони между клапите), гладкомускулни пръстени, двуплатнена клапа
    ctx.kU = { uPh: { value: 0 }, uC: { value: 0 } };
    const ct = tubeA(T, [[XC0, 0, 0], [7, 0, 0], [XC1, 0, 0]], lo ? 60 : 90, lo ? 22 : 30, (u, l) => colR(XC0 + l));
    const cm = new T.Mesh(ct.g, cellMat(T, COL.lymE, real, ctx.kU, { na: 4, lc: 3, circ: TAU * 2.1, nl: 0.6, nw: 0.38, nb: 0.05, a0: 0.34, fe: true, pump: true, nuc: 0x4a2a52 })); cm.renderOrder = 3; lg.add(cm);
    const smt = tubeA(T, [[XC0 + 0.6, 0, 0], [7, 0, 0], [XC1 - 0.6, 0, 0]], lo ? 56 : 84, lo ? 26 : 36, (u, l) => colR(XC0 + 0.6 + l) + 0.13);
    { const al = smt.g.attributes.al; for (let i = 0; i < al.count; i++) al.setX(i, al.getX(i) + 0.6); }   // al = x − XC0, като при стената (същата перисталтична вълна)
    const smm = new T.Mesh(smt.g, smcMat(T, real, ctx.kU, { circ: TAU * 2.3, hc: 0.34, nc: 4, pump: true })); smm.renderOrder = 3.5; lg.add(smm);
    const vm = tisM(T, COL.lymE, real, { roughness: 0.45, side: T.DoubleSide, transparent: true, opacity: 0.6, depthWrite: false }, { mot: 0.06 });
    ctx.leaf = [0, 1].map(s => { const cg = new T.ConeGeometry(colR(XV - 1) - 0.08, 1.9, 22, 1, true, s ? Math.PI : 0, Math.PI); cg.rotateZ(-Math.PI / 2); cg.translate(0.95, 0, 0); const m = new T.Mesh(cg, vm); m.position.x = XV - 1; m.renderOrder = 4; lg.add(m); return m; });
    // колагенова „клетка“ около капиляра (котви на нишките)
    const cb = []; for (let j = 0; j < 5; j++) { const ab = j / 5 * TAU + 0.06 * TAU, pts = []; for (let m = 0; m <= 6; m++) { const x = -10.5 + m * 2.3, a = ab + 0.05 * Math.sin(x * 0.5 + j); pts.push([x, RCAGE * Math.cos(a), RCAGE * Math.sin(a)]); }
      bundle(T, pts, 0.42, lo ? 4 : 5, 200 + j, lo ? 40 : 56).forEach(x => cb.push(x)); }
    const ccm = new T.Mesh(mergeG(T, cb), tisM(T, COL.col, real, { roughness: 0.62, clearcoat: real ? 0.3 : 0 }, { mot: 0.14, ms: 2.2, win: ["x", -10.4, -8.6, 1.2, 3.4] })); ccm.renderOrder = 2; lg.add(ccm);
    // закотвящи нишки: 3 отсечки на нишка (инстанции)
    ctx.fil = new T.InstancedMesh(new T.CylinderGeometry(1, 1, 1, 5, 1, true), physMat(T, COL.col, { roughness: 0.5 }, real), ctx.pan.length * 3); ctx.fil.renderOrder = 2; lg.add(ctx.fil);
    // лимфа и албумин: отвън → през процепа под свободния ръб → по лумена → колектора → навън
    const lp = []; ctx.pan.forEach((p, j) => { if (j % 5 === 4 && lo) return; const a = p.fe, x = p.xm + 0.4 * (Rn() - 0.5), b = Rn() * TAU, dirA = (aa, r) => V(x, r * Math.cos(aa), r * Math.sin(aa));
      lp.push(mkPath(T, [dirA(a + 0.22, LR0 + 1.7), dirA(a + 0.06, LR0 + 0.14), dirA(a - 0.08, LR0 - 0.35), V(x + 1.2, 1.0 * Math.cos(b), 1.0 * Math.sin(b)), V(XC0 + 0.5, 0.7 * Math.cos(b + 1), 0.7 * Math.sin(b + 1)), V(XV, 0.12 * Math.cos(b), 0.12 * Math.sin(b)), V(9.4, 0.8 * Math.cos(b + 2), 0.8 * Math.sin(b + 2)), V(XC1 + 0.4, 0.6 * Math.cos(b), 0.6 * Math.sin(b))], 90)); });
    ctx.lp = pool(T, lg, new T.SphereGeometry(1, 10, 8), physMat(T, COL.lymph, { roughness: 0.2, transparent: true, opacity: 0.85, clearcoat: real ? 0.7 : 0 }, real), Math.round(110 * k), 4);
    ctx.lS = stream(ctx.lp, lp, ctx.lp.max, { size: 0.15, jit: 0.15, fade: 0.05, seed: 131 });
    ctx.lAl = pool(T, lg, ctx.albGeo, ctx.albM, Math.round(30 * k), 4); ctx.albPools.push(ctx.lAl); ctx.lAS = stream(ctx.lAl, lp, ctx.lAl.max, { size: 0.022, jit: 0.2, fade: 0.05, seed: 132, spin: 0.5 });
    ctx.lph = 0;
    const sc = scaleBar(T, 2, "20 µm", 0.8); if (sc) { sc.position.set(9, -4.6, 3.6); lg.add(sc); }
    ctx.lA = { valv: V(0, 0, 0), anc: V(0, 0, 0), coll: V(9.2, colR(9.2) + 0.3, 0.6), lymph: V(XC0 + 1.4, 0.2, 0.9) };
  }
  function updLym(ctx, S, dt, t) {
    const lr = clamp(Math.log(1 + S.Lrel) / Math.log(24), 0, 1), ten = clamp((S.Pif + 3) / 3.5, 0, 1.15);
    // помпа на колектора: честота ∝ Lrel (визуално забавена), перисталтична вълна
    const fq = 0.22 * (0.6 + 1.6 * lr); ctx.lph += dt * fq * TAU; const ph = ctx.lph, C = 0.18 + 0.12 * lr; ctx.kU.uPh.value = ph; ctx.kU.uC.value = C;
    const v = _v[2], q = _q[2], sv = _v.s; _q[5].identity();
    const op = 0.5 + 0.5 * Math.sin((XV - 1 - XC0) * 0.9 - ph + 1.2); ctx.leaf[0].rotation.z = -(0.06 + 0.32 * op); ctx.leaf[1].rotation.z = 0.06 + 0.32 * op;
    // клапи: отвор ∝ Lrel и опъна на нишките; нишки: опън ∝ Pif + 3 (отпуснати → провиснали)
    const phi0 = 0.12 + 0.34 * clamp(0.45 * ten + 0.55 * lr, 0, 1.1), sag = 1 - clamp(ten, 0, 1), a = _v[3], b = _v[4], d = _v[5];
    for (let k = 0; k < ctx.pan.length; k++) { const P = ctx.pan[k], f = phi0 * (0.78 + 0.22 * Math.sin(ph * 0.5 + P.ph)); P.m.rotation.x = f;
      const c = Math.cos(f), s = Math.sin(f), A = P.att; a.set(A[0], P.H[1] + A[1] * c - A[2] * s, P.H[2] + A[1] * s + A[2] * c);
      for (let m = 0; m < 3; m++) { const u0 = m / 3, u1 = (m + 1) / 3, w0 = sag * 0.55 * Math.sin(Math.PI * u0), w1 = sag * 0.55 * Math.sin(Math.PI * u1);
        b.copy(a).lerp(P.anc, u0); b.x += w0; d.copy(a).lerp(P.anc, u1); d.x += w1; v.copy(b).add(d).multiplyScalar(0.5); d.sub(b); const len = d.length(); d.normalize();
        q.setFromUnitVectors(_v.Y.set(0, 1, 0), d); sv.set(0.035, len, 0.035); _m[0].compose(v, q, sv); ctx.fil.setMatrixAt(k * 3 + m, _m[0]); }
      if (k === 7) { ctx.lA.anc.copy(a).lerp(P.anc, 0.5); ctx.lA.anc.x += sag * 0.55; } if (k === 2) { const fe = P.fe; ctx.lA.valv.set(P.xm, (LR0 - 0.1) * Math.cos(fe) , (LR0 - 0.1) * Math.sin(fe)); } }
    ctx.fil.instanceMatrix.needsUpdate = true;
    // лимфа: плътност и скорост ∝ QL (Lrel), с тласъци от помпата; албумин ∝ Cif
    const sp = 0.03 * (0.55 + 0.45 * Math.sqrt(clamp(S.Lrel, 0.2, 25)) / 2) * (1 + 0.5 * Math.max(0, Math.sin(ph)));
    runS(ctx.lS, ctx.lp.max * (0.16 + 0.84 * lr), sp, dt, t); endP(ctx.lp);
    runS(ctx.lAS, ctx.lAl.max * clamp(S.Cif / 4, 0.04, 1) * (0.3 + 0.7 * lr), sp, dt, t); endP(ctx.lAl);
  }

  // ---------- камера по етапи [x, y, z, r, th, phi] ----------
  const FOC = [[0, -0.05, 0.1, 8.3, -0.55, 1.42], [0, -0.25, 0.2, 12.8, 0.28, 0.98], [0.1, -0.1, 0.6, 18.5, 0.32, 1.16], [0, 0.2, 1.9, 7.6, 0.0, 1.46],
    [0, 0, 0, 12.2, 0.6, 1.14], [0, 0, 0, 11.6, 0.42, 1.2], [0, -0.3, 0.1, 8.3, -0.85, 1.42]];
  const FOCN = [[0, 0.0, 0.1, 4.9, -0.55, 1.42], [0, -0.25, 0.2, 15, 0.28, 0.98], [0.1, -0.1, 0.6, 16, 0.32, 1.16], [0, 0.2, 1.9, 13, 0.0, 1.46],
    [0, 0, 0, 13, 0.6, 1.14], [0, 0, 0, 14, 0.42, 1.2], [0, -0.1, 0.1, 5.4, -0.85, 1.42]];
  const narrow = () => typeof matchMedia === "function" && matchMedia("(max-width:700px)").matches;

  // ---------- изграждане ----------
  function build(G, T, ctx, H) {
    H.ctx = ctx; ctx.H0 = H; ctx.T = T; ctx.dead = false; ctx.real = isReal(); ctx.low = LOW(); tmp(T); ctx.LV = {}; ctx.si = -1; ctx.zt = 1; ctx.t = 0;
    if (ctx.real && typeof MK !== "undefined" && MK.env) { try { G.scene.environment = MK.env(T, G.ren); } catch (e) { /* без среда */ } }
    G.ren.toneMappingExposure = ctx.real ? 1.0 : 1.1;
    const wrapEl = G.cv.parentElement, msg = document.createElement("div"); msg.style.cssText = "position:absolute;inset:0;display:flex;align-items:center;justify-content:center;color:var(--muted);pointer-events:none;z-index:1"; msg.textContent = TT(TX.load); wrapEl.appendChild(msg); ctx.msg = msg;
    buildBody(ctx, T, G); buildCap(ctx, T, G); buildWall(ctx, T, G); buildGel(ctx, T, G); buildLym(ctx, T, G);
    ctx.labP = []; for (let k = 0; k < 6; k++) ctx.labP.push(["", new T.Vector3()]); ctx.labOut = []; ctx.maxL = narrow() ? 4 : 5;
    ctx.V = Object.assign({}, MK0, { p: Object.assign({}, MK0.p) }); ctx.V0 = false;
    Object.keys(ctx.LV).forEach(k => { ctx.LV[k].g.visible = false; });
    if (window.__STARLING_DBG) window.__starDbg = { ctx, T };
  }
  function readState(ctx, dt) {
    let s = null; try { s = ctx.H0.get ? ctx.H0.get() : null; } catch (e) { s = null; } if (!s || !isFinite(s.PcA)) s = MOCK();
    const V = ctx.V, p = s.p || MK0.p, r = ctx.V0 ? Math.min(1, dt * 3) : 1;
    for (let k = 0; k < KEYS.length; k++) { const key = KEYS[k], x = isFinite(s[key]) ? +s[key] : MK0[key]; V[key] += (x - V[key]) * r; }
    for (let k = 0; k < PKEYS.length; k++) { const key = PKEYS[k], x = isFinite(p[key]) ? +p[key] : MK0.p[key]; V.p[key] += (x - V.p[key]) * r; }
    V.tone = V.p.tone; V.Lmax = V.p.Lmax; ctx.V0 = true; return V;
  }
  function setLevel(ctx, i) {
    const lv = LVL[i], prev = ctx.si >= 0 ? LVL[ctx.si] : null;
    Object.keys(ctx.LV).forEach(k => { ctx.LV[k].g.visible = k === lv; });
    if (prev && prev !== lv) { const deeper = DEPTH[lv] >= DEPTH[prev]; ctx.z0 = deeper ? 0.3 : 2.4; ctx.zt = 0; } else if (!prev) { ctx.zt = 1; }
    ctx.zF = ctx.zF || new ctx.T.Vector3(); const f = FOC[i]; ctx.zF.set(f[0], f[1], f[2]);
    const wrap = ctx.G.cv.parentElement;
    if (wrap) { const on = lv === "cap" && ctx.real && window.ORG && ORG.credit; if (on) { try { ORG.credit(wrap, ["rbc"]); } catch (e) { /* без надпис */ } } const cr = wrap.querySelector(".credit3d.org"); if (cr) cr.style.display = on ? "" : "none"; }
    ctx.legK = i + ":" + ctx.edOn; const el = ctx.G.cv.closest(".stage-card"), lg = el && el.querySelector(".legend");
    if (lg) lg.innerHTML = legRows(i, ctx.edOn).map(([c, l, sh]) => `<span><i class="${sh || "dot"}" style="background:${c}"></i>${TT(l)}</span>`).join("");
  }
  function label(ctx, txt, grp, local) { if (ctx.nl >= ctx.maxL || !local || !grp) return; const L0 = ctx.labP[ctx.nl++]; L0[0] = txt; L0[1].copy(local); grp.localToWorld(L0[1]); ctx.labOut.push(L0); }
  function update(ctx, i, u, dt) {
    if (!ctx.LV) return; const S = readState(ctx, dt), t = (ctx.t += dt);
    const eo = S.edema > 0.1; if (i !== ctx.si) { ctx.edOn = eo; setLevel(ctx, i); ctx.si = i; } else if (eo !== ctx.edOn) { ctx.edOn = eo; const el = ctx.G.cv.closest(".stage-card"), lg = el && el.querySelector(".legend"); if (lg) lg.innerHTML = legRows(i, eo).map(([c, l, sh]) => `<span><i class="${sh || "dot"}" style="background:${c}"></i>${TT(l)}</span>`).join(""); }
    const L0 = LVL[i], lv = ctx.LV[L0];
    if (ctx.zt < 1) { ctx.zt = Math.min(1, ctx.zt + dt / 1.25); const e = 1 - Math.pow(1 - ctx.zt, 3), kz = ctx.z0 + (1 - ctx.z0) * e; lv.g.scale.setScalar(lv.base * kz); lv.g.position.copy(ctx.zF).multiplyScalar(1 - kz); }
    else { lv.g.scale.setScalar(lv.base); lv.g.position.set(0, 0, 0); }
    if (L0 === "body") updBody(ctx, S, dt, t);
    else if (L0 === "cap") updCap(ctx, S, dt, t, i);
    else if (L0 === "wall") updWall(ctx, S, dt, t);
    else if (L0 === "gel") updGel(ctx, S, dt, t);
    else updLym(ctx, S, dt, t);
    // етикети (≤5, на телефон ≤4; само когато зуумът е завършил)
    ctx.labOut.length = 0; ctx.nl = 0; if (ctx.zt < 0.92) return; lv.g.updateMatrixWorld(true);
    if (L0 === "body") { if (!ctx.bodyReady) return; const g = ctx.bR, A = ctx.bA;
      if (i === 0) { label(ctx, TT(LB.bed), g, A.bed); label(ctx, TT(LB.lymv), g, A.lymv); label(ctx, TT(LB.duct), g, A.duct); label(ctx, TT(LB.isf), g, A.isf); }
      else { label(ctx, TT(S.edema > 0.3 ? LB.ank : LB.ankN), g, A.ank); label(ctx, TT(LB.lymv), g, A.lymv); if (S.edema > 1) label(ctx, TT(LB.pit), g, A.pit); } }
    else if (i === 1) { const g = lv.g, A = ctx.cA; label(ctx, TT(LB.arl), g, A.arl); label(ctx, TT(LB.vnl), g, A.vnl); label(ctx, TT(LB.aEnd), g, A.aEnd); label(ctx, TT(LB.vEnd), g, A.vEnd); label(ctx, TT(LB.rbc), g, A.rbc); }
    else if (i === 3) { const g = lv.g, a = ctx.arr[0], c = ctx.arr[2];
      if (a.f[0].g.visible) label(ctx, "Pc", g, _v[6].set(a.p.x - 0.72, a.p.y + CR + KF * Math.max(0, S.PcA) + 0.3, a.p.z));
      if (a.f[3].g.visible) label(ctx, "πc", g, _v[7].set(a.p.x + 0.72, a.p.y + CR + KF * S.p.sig * S.p.pic + 0.3, a.p.z));
      label(ctx, TT(S.NFPa >= 0 ? LB.filt : LB.reab), g, _v[5].set(a.p.x + 0.55, a.p.y - CR - KF * 1.3 * Math.abs(S.NFPa) - 0.2, a.p.z));
      label(ctx, TT(S.NFPv >= 0 ? LB.filt : LB.reab), g, _v[4].set(c.p.x - 0.55, c.p.y - CR - KF * 1.3 * Math.abs(S.NFPv) - 0.2, c.p.z)); }
    else if (i === 2) { const g = lv.g, A = ctx.wA; label(ctx, TT(LB.cleft), g, A.cleft); label(ctx, TT(LB.glyc), g, A.glyc); label(ctx, TT(LB.alb), g, A.alb); label(ctx, TT(LB.water), g, A.water); label(ctx, TT(LB.endo), g, A.endo); }
    else if (i === 4) { const A = ctx.gA; label(ctx, TT(LB.col), ctx.gC, A.col); label(ctx, TT(LB.pg), ctx.gS, A.pg); label(ctx, TT(LB.alb), ctx.gS, A.alb); if (ctx.lakes[0].visible) label(ctx, TT(LB.free), ctx.gS, A.free); }
    else if (i === 5) { const g = ctx.lG, A = ctx.lA; label(ctx, TT(LB.valv), g, A.valv); label(ctx, TT(LB.anc), g, A.anc); label(ctx, TT(LB.coll), g, A.coll); label(ctx, TT(LB.lymph), g, A.lymph); }
  }
  function stats(ctx, i) {
    const V = ctx.V; if (!V) return [];
    const mm = " mmHg", ml = " " + TT(SL.mlm), gd = " " + TT(SL.gdl);
    if (i === 0) return [[TT(SL.vif), fx(V.Vif, 1) + " L"], [TT(SL.jv), fx(V.Jv, 1) + ml], [TT(SL.ql), fx(V.QL, 1) + ml], [TT(SL.ed), fx(V.edema, 1) + " L"]];
    if (i === 1) return [[TT(SL.pca), fx(V.PcA, 1) + mm], [TT(SL.pcv), fx(V.PcV, 1) + mm], [TT(SL.pcm), fx(V.Pcm, 1) + mm], [TT(SL.qc), fx(V.Qc, 0) + " %"]];
    if (i === 2) return [[TT(SL.cp), fx(V.Cp, 1) + gd], ["πc", fx(V.p.pic, 0) + mm], ["σ", fx(V.p.sig, 2)], ["K<sub>f</sub>", fx(V.p.Kf, 2)], [TT(SL.jp), fx(V.Jp, 1) + " " + TT(SL.gh)]];
    if (i === 3) return [[TT(SL.na), sgn(V.NFPa, 1) + mm], [TT(SL.nm), sgn(V.NFPm, 1) + mm], [TT(SL.nv), sgn(V.NFPv, 1) + mm], ["Jv", sgn(V.Jv, 1) + ml]];
    if (i === 4) return [["Pif", sgn(V.Pif, 1) + mm], ["πif", fx(V.piif, 1) + mm], [TT(SL.cif), fx(V.Cif, 1) + gd], [TT(SL.vif), fx(V.Vif, 1) + " L"]];
    if (i === 5) return [[TT(SL.ql), fx(V.QL, 1) + ml], [TT(SL.lrel), "×" + fx(V.Lrel, 1)], ["Pif", sgn(V.Pif, 1) + mm], [TT(SL.cif), fx(V.Cif, 1) + gd]];
    return [[TT(SL.ed), fx(V.edema, 1) + " L"], ["Pif", sgn(V.Pif, 1) + mm], [TT(SL.sft), fx(V.sfT, 1) + mm], [TT(SL.lrel), "×" + fx(V.Lrel, 1)]];
  }
  function mkCfg(H, id, h) {
    const nw = narrow(), F0 = (nw ? FOCN : FOC)[0];
    return {
      id, title: TX.title, intro: isReal() ? TX.intro : TX.introS, h: h || 460, dur: 7,
      cam: { r: F0[3], th: F0[4], phi: F0[5], target: [F0[0], F0[1], F0[2]], min: 1.5, max: 45, fov: 38 },
      foc: nw ? FOCN : FOC,
      legend: legRows(0, false), stages: STG,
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
      if (ctx.albGeo && !seen.has(ctx.albGeo)) ctx.albGeo.dispose();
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
