/* ===== gisec: 3D — секреция и регулация в ГИТ (гастрин, секретин, CCK). САМО рендерира getState() по spec.visual_map. =====
   Нива: тяло (patient.txt + стол, bd_stom/bd_duo, черен дроб, мозък, сърце; панкреас и вагус процедурно) → стомах + дуоденум в разрез (1 ед. = 1 cm)
   → оксинтични жлези (1 ед. = 10 µm) → париетална клетка (1 ед. = 1 µm) → дуоденум → ацинус + каналче (1 ед. = 5 µm) → тяло.
   PDB: H⁺/K⁺-ATP-аза ≈ Na⁺/K⁺-ATP-аза (cm_nka_x, хомолог), H₂/M₃/CCK₂/секретинов р-р ≈ β2AR–Gs, KCNQ1, Cl⁻ канал/AE2/CFTR ≈ chan_all, CA ≈ enz_all.
   SEC3D.gisec.mount(wrap, getState) → stop. */
(function () {
  "use strict";
  const ID = "gisec";
  const EN = {}, L = (bg, en) => { EN[bg] = en; if (en) (window.__EN = window.__EN || {})[bg] = en; return bg; };
  const TT = s => (typeof window.T === "function" ? window.T(s) : s);
  const isEN = () => window.PHYS_LANG === "en";
  const fx = (x, d) => { const s = (isFinite(x) ? +x : 0).toFixed(d); return isEN() ? s : s.replace(".", ","); };
  const LOW = () => (typeof LOWGPU !== "undefined" && !!LOWGPU) || (typeof navigator !== "undefined" && navigator.maxTouchPoints > 1);
  const isReal = () => !(typeof MK !== "undefined" && MK.real === false);
  const clamp = (x, a, b) => (x < a ? a : x > b ? b : x);
  const sm = x => (x <= 0 ? 0 : x >= 1 ? 1 : x * x * (3 - 2 * x));
  const lin = (T, h) => new T.Color(h).convertSRGBToLinear();
  const RNG = seed => { let s = seed >>> 0; return () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296); };
  const narrow = () => typeof matchMedia === "function" && matchMedia("(max-width:700px)").matches;
  const PI = Math.PI;

  // ---------- цветове (spec.scene3d.legend; без зелено, жълто, златисто, кремаво) ----------
  const COL = {
    ach: 0x4c6ef5, gas: 0x9c36b5, sst: 0x868e96, h: 0xe03131, hco: 0x1c7ed6, sec: 0xd6336c, cck: 0xf783ac, cl: 0x4dabf7, k: 0x7950f2, his: 0xf06595,
    chief: 0xa61e4d, zym: 0xe8590c, food: 0xff8a65, stom: 0xc0727a, panc: 0xa8675f, liver: 0xc0705a, vein: 0x7b2d52, rbc: 0x7a1414, mem: 0xe9958d,
    nrv: 0x4a4f78, mito: 0x9a4356, cap: 0x7b2d52
  };
  const hx = c => "#" + c.toString(16).padStart(6, "0");

  // ---------- текстове ----------
  const TX = {
    title: L("Секреция и регулация: гастрин, секретин, CCK", "Secretion and regulation: gastrin, secretin, CCK"),
    intro: L("Зуум от тялото до стомаха, жлезата, париеталната клетка, дуоденума и панкреаса. Модели: тяло MakeHuman (CC0), стомах и дуоденум BodyParts3D, черен дроб и мозък (Sketchfab, CC BY), белтъци от PDB; H⁺/K⁺-ATP-азата е показана с хомоложната Na⁺/K⁺-ATP-аза, рецепторите — с β2AR–Gs, Cl⁻ каналите и CFTR — с обща структура. Жлезите, ендокринните клетки и панкреасът са схематични; белтъците са уголемени.",
      "A zoom from the body to the stomach, the gland, the parietal cell, the duodenum and the pancreas. Models: MakeHuman body (CC0), BodyParts3D stomach and duodenum, liver and brain (Sketchfab, CC BY), PDB proteins; the H⁺/K⁺-ATPase is shown with the homologous Na⁺/K⁺-ATPase, the receptors with β2AR–Gs, Cl⁻ channels and CFTR with a generic structure. Glands, endocrine cells and the pancreas are schematic; proteins are enlarged."),
    introS: L("Опростен изглед: същите нива със схематични белтъци (без PDB), без отражения от среда.", "Simplified view: the same levels with schematic proteins (no PDB), without environment reflections."),
    load: L("Зареждане на модела…", "Loading the model…")
  };
  const SD = [
    ["Храненето започва още в мозъка", "Eating starts in the brain", "Цефална фаза", "Cephalic phase", "≈30 %", "Видът и мирисът на храната активират <b>вагуса</b>: ACh расте ×2,4 и HCl се качва от ≈2 до ≈7 mmol/h още преди първата хапка. После 500 mL храна влизат в <b>стомаха</b>, а химусът продължава към <b>дуоденума</b>.", "The sight and smell of food activate the <b>vagus</b>: ACh rises ×2.4 and HCl climbs from ≈2 to ≈7 mmol/h before the first bite. Then 500 mL of food enter the <b>stomach</b>, and chyme moves on to the <b>duodenum</b>."],
    ["Стомашна фаза: разтягане и гастрин", "Gastric phase: distension and gastrin", "Гастрин", "Gastrin", "≈60 %", "Фундусът се разтяга (≈40 → 540 mL). Белтъците буферират киселината и pH се качва до ≈6. Пептидите и разтягането будят <b>G клетките</b> в антрума: <b>гастринът</b> расте 20 → 83 pmol/L и по кръвта стига до корпуса.", "The fundus stretches (≈40 → 540 mL). Proteins buffer the acid and pH rises to ≈6. Peptides and distension wake the antral <b>G cells</b>: <b>gastrin</b> rises 20 → 83 pmol/L and reaches the corpus through the blood."],
    ["Жлезата: гастрин → ECL → хистамин", "The gland: gastrin → ECL → histamine", "ECL, хистамин", "ECL, histamine", "×3", "В оксинтичната жлеза <b>гастринът</b> (CCK₂) и <b>ACh</b> карат <b>ECL клетките</b> да отделят <b>хистамин</b> (×3). Трите сигнала стигат до <b>париеталната клетка</b>. Главните клетки отделят пепсиноген. D клетката мълчи, докато pH > 3.", "In the oxyntic gland <b>gastrin</b> (CCK₂) and <b>ACh</b> make <b>ECL cells</b> release <b>histamine</b> (×3). All three signals reach the <b>parietal cell</b>. Chief cells secrete pepsinogen. The D cell stays silent while pH > 3."],
    ["Париетална клетка: H⁺/K⁺-ATP-аза", "Parietal cell: H⁺/K⁺-ATPase", "Протонна помпа", "Proton pump", "1 : 1", "Тубуловезикулите се сливат с <b>каналикулите</b> и вкарват помпите в мембраната (7 → 55 %). <b>H⁺/K⁺-ATP-азата</b> изнася H⁺ срещу K⁺; K⁺ и Cl⁻ излизат през канали. HCO₃⁻ отива в кръвта срещу Cl⁻ — <b>алкален прилив</b>. HCl: 2 → 16 mmol/h.", "Tubulovesicles fuse with the <b>canaliculi</b> and insert pumps into the membrane (7 → 55 %). The <b>H⁺/K⁺-ATPase</b> exports H⁺ for K⁺; K⁺ and Cl⁻ leave through channels. HCO₃⁻ enters the blood in exchange for Cl⁻ — the <b>alkaline tide</b>. HCl: 2 → 16 mmol/h."],
    ["Дуоденум: секретин и CCK", "Duodenum: secretin and CCK", "Секретин, CCK", "Secretin, CCK", "pH < 4,5", "Пилорът пропуска химус (≈5 mL/min). Киселината сваля pH в дуоденума до ≈5 и <b>S клетките</b> отделят <b>секретин</b> (×2). Мазнините и пептидите карат <b>I клетките</b> да отделят <b>CCK</b> (1 → 7,6 pmol/L), а той забавя изпразването на стомаха.", "The pylorus lets chyme through (≈5 mL/min). Acid lowers duodenal pH to ≈5 and <b>S cells</b> release <b>secretin</b> (×2). Fat and peptides make <b>I cells</b> release <b>CCK</b> (1 → 7.6 pmol/L), which slows gastric emptying."],
    ["Панкреас: HCO₃⁻ и ензими", "Pancreas: HCO₃⁻ and enzymes", "Панкреас", "Pancreas", "до 145 mmol/L", "<b>Секретинът</b> → cAMP → отваря <b>CFTR</b> в каналчетата: Cl⁻ излиза и се връща срещу HCO₃⁻. Бикарбонатът расте 1 → 5 mmol/h (≈95 mmol/L, максимум 145). <b>CCK</b> и ACh изпразват зимогенните гранули на ацинусите: ензими 10 → 80 %.", "<b>Secretin</b> → cAMP → opens <b>CFTR</b> in the ducts: Cl⁻ leaves and returns in exchange for HCO₃⁻. Bicarbonate rises 1 → 5 mmol/h (≈95 mmol/L, maximum 145). <b>CCK</b> and ACh empty the acinar zymogen granules: enzymes 10 → 80 %."],
    ["Спирачките: соматостатин и край", "The brakes: somatostatin and the end", "Обратна връзка", "Feedback", "pH < 3", "След ≈2 h буферът свършва и pH пада под 3: <b>D клетките</b> отделят <b>соматостатин</b> и гастринът се връща 83 → 21 pmol/L. HCl спада до ≈3 mmol/h. Стомахът се изпразва (≈160 mL на 3-тия час), а pH в дуоденума се връща над 5.", "After ≈2 h the buffer is used up and pH falls below 3: <b>D cells</b> release <b>somatostatin</b> and gastrin returns 83 → 21 pmol/L. HCl drops to ≈3 mmol/h. The stomach empties (≈160 mL at 3 h) and duodenal pH returns above 5."]
  ];
  const BADGE_EN = { "pH < 4,5": "pH < 4.5", "до 145 mmol/L": "up to 145 mmol/L" };
  const STG = SD.map((a, i) => { L(a[0], a[1]); L(a[2], a[3]); L(a[5], a[6]); if (BADGE_EN[a[4]]) L(a[4], BADGE_EN[a[4]]); EN["#. " + a[0]] = "#. " + a[1];
    [a[4], String(i + 1)].forEach(n => { const ne = BADGE_EN[n] || n; [[n + ". " + a[0], ne + ". " + a[1]], [n + ". " + a[2], ne + ". " + a[3]], ["<span>" + n + "</span>" + a[2], "<span>" + ne + "</span>" + a[3]]].forEach(([b, e]) => L(b, e)); });
    return { t: a[0], short: a[2], badge: a[4], d: a[5] }; });
  const LVL = ["body", "stom", "gland", "par", "stom", "panc", "body"];
  const DEPTH = { body: 0, stom: 1, gland: 2, par: 3, panc: 2 };

  // ---------- легенда по етап (3–7 реда; само цветовете в кадъра) ----------
  const LR = {
    vag: [hx(COL.ach), L("вагус (ACh)", "vagus (ACh)")], food: [hx(COL.food), L("храна / химус", "food / chyme")], hS: [hx(COL.h), "H⁺ (HCl)"],
    gut: ["#b56b67", L("стомах и дуоденум", "stomach and duodenum"), "box"], panc: [hx(COL.panc), L("панкреас", "pancreas"), "box"],
    gG: [hx(COL.gas), L("G клетки / гастрин", "G cells / gastrin"), "box"], sst: [hx(COL.sst), L("соматостатин", "somatostatin")],
    foodP: [hx(COL.food), L("храна (белтъци, мазнини)", "food (proteins, fat)")],
    par: [hx(COL.h), L("париетална клетка / H⁺", "parietal cell / H⁺"), "box"], chief: [hx(COL.chief), L("главна клетка / пепсиноген", "chief cell / pepsinogen"), "box"],
    ecl: [hx(COL.his), L("ECL / хистамин", "ECL / histamine"), "box"], dc: [hx(COL.sst), L("D клетка / соматостатин", "D cell / somatostatin"), "box"],
    gasB: [hx(COL.gas), L("гастрин (от кръвта)", "gastrin (from blood)")], achD: [hx(COL.ach), "ACh"],
    pump: [hx(COL.h), L("H⁺ / H⁺/K⁺-ATP-аза", "H⁺ / H⁺/K⁺-ATPase"), "box"], kK: [hx(COL.k), L("K⁺ / K⁺ канал", "K⁺ / K⁺ channel")], clC: [hx(COL.cl), L("Cl⁻ / Cl⁻ канал", "Cl⁻ / Cl⁻ channel")],
    ae2: [hx(COL.hco), L("HCO₃⁻ / AE2", "HCO₃⁻ / AE2")], recs: [[hx(COL.his), hx(COL.ach), hx(COL.gas)], L("H₂ · M₃ · CCK₂ рецептори", "H₂ · M₃ · CCK₂ receptors"), "box"],
    canal: [hx(COL.mem), L("мембрана на каналикула", "canalicular membrane"), "box"], drug: [hx(COL.sst), L("блокер (ИПП, H₂, атропин)", "blocker (PPI, H₂, atropine)"), "box"],
    hA: [hx(COL.h), L("H⁺ (кисел химус)", "H⁺ (acid chyme)")], fat: [hx(COL.food), L("мазнини, пептиди", "fat, peptides")],
    sC: [hx(COL.sec), L("S клетка / секретин", "S cell / secretin"), "box"], iC: [hx(COL.cck), L("I клетка / CCK", "I cell / CCK"), "box"], hco: [hx(COL.hco), "HCO₃⁻"],
    cftr: [hx(COL.cl), L("Cl⁻ / CFTR", "Cl⁻ / CFTR"), "box"], secP: [hx(COL.sec), L("секретин", "secretin")], cckP: [hx(COL.cck), "CCK"],
    zym: [hx(COL.zym), L("зимогенни гранули / ензими", "zymogen granules / enzymes")], gasP: [hx(COL.gas), L("гастрин", "gastrin")]
  };
  const sw = (c, sh) => (Array.isArray(c) ? c : [c]).map(x => `<i class="${sh || "dot"}" style="background:${x}"></i>`).join("");
  Object.keys(LR).forEach(k => { const [c, l, sh] = LR[k], i = sw(c, sh); if (EN[l]) EN[i + l] = i + EN[l]; });
  const LEGS = [["vag", "food", "hS", "gut", "panc"], ["gG", "sst", "hS", "foodP"], ["par", "chief", "ecl", "dc", "gasB", "achD"],
    ["pump", "kK", "clC", "ae2", "recs", "canal"], ["hA", "fat", "sC", "iC", "hco"], ["hco", "cftr", "secP", "cckP", "achD", "zym"], ["sst", "gasP", "hS", "hco", "cckP", "gut", "panc"]];
  const legRows = (i, drug) => LEGS[i].concat(i === 3 && drug ? ["drug"] : []).map(k => LR[k]);
  const LB = {
    brain: L("мозък", "brain"), vagus: L("вагус", "vagus"), stom: L("стомах", "stomach"), duo: L("дуоденум", "duodenum"), panc: L("панкреас", "pancreas"),
    fund: L("фундус", "fundus"), corp: L("корпус", "corpus"), antr: L("антрум", "antrum"), gcell: L("G клетки", "G cells"), gas: L("гастрин", "gastrin"),
    par: L("париетална", "parietal"), chief: L("главна", "chief"), ecl: "ECL", dcell: L("D клетка", "D cell"), cap: L("капиляр", "capillary"),
    canal: L("каналикул", "canaliculus"), pump: L("H⁺/K⁺-ATP-аза", "H⁺/K⁺-ATPase"), clch: L("Cl⁻ канал", "Cl⁻ channel"), ae2: "AE2", blood: L("кръв", "blood"),
    pyl: L("пилор", "pylorus"), scell: L("S клетка", "S cell"), icell: L("I клетка", "I cell"), sec: L("секретин", "secretin"), cck: "CCK",
    acin: L("ацинус", "acinus"), duct: L("каналче", "duct"), cftr: "CFTR", hco: "HCO₃⁻", enz: L("ензими", "enzymes")
  };

  // ---------- макет (докато моделът липсва) ----------
  const FIX = { t: 30, Vg: 410, Ag: 2, Pg: 19.7, Fg: 16.4, ceph: 0.3, ach: 2.76, sst: 0.1, gas: 83, his: 2.98, fus: 0.55, Ad: -0.3, sec: 1.4, cck: 7.6, HCO3p: 3.4, enz: 81,
    pH: 5.3, Hfree: 0.005, HCl: 16.3, tide: 16.3, act: 0.55, pumps: 0.55, Qg: 160, GE: 5.3, brake: 0.43, aS: 0, dist: 0.55, achM: 2.76, gpg: 175, pHd: 5.2, aD: 0.1,
    Jacid: 4.1, Jfat: 12.7, Qpj: 40, cHCO3: 84, cCl: 71, kE: 0.013, p: { ppi: 0, h2b: 0, atr: 0, gtum: 0, pm: 100 } };
  const MK_ = { s: null, p: null, t: 0, w: 0 };
  function MOCK() {
    const M = window.__M && window.__M[ID], now = (typeof performance !== "undefined" ? performance.now() : Date.now()) / 1000;
    if (!M || !M.init || !M.step || !M.derived) return FIX;
    try {
      if (!MK_.s || MK_.t > 200) { MK_.p = Object.assign(M.params0(), { m0: 1 }); MK_.s = M.init(MK_.p); MK_.t = 0; MK_.w = now; }
      let dt = clamp((now - MK_.w) * 1.5, 0, 3); MK_.w = now; while (dt > 0) { const h = Math.min(0.2, dt); MK_.s = Object.assign({}, MK_.s, M.step(MK_.s, MK_.p, h)); MK_.t += h; dt -= h; }
      return Object.assign({}, MK_.s, M.derived(MK_.s, MK_.p), { p: MK_.p, t: MK_.t });
    } catch (e) { return FIX; }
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
  /* клетка: суперелипсоид (u,v,w ∈ [−1,1]) → f(u,v,w,out) (клин в цилиндрични/сферични координати); e — „ъгловатост“, bl — изпъкване на базалната страна */
  function cellG(T, f, seed, e, bl, seg, col) {
    const s0 = seg || 14, g = new T.SphereGeometry(1, s0, Math.max(8, (s0 * 0.72) | 0)), p = g.attributes.position, ph = (seed || 1) * 2.13, o = [0, 0, 0], E = e || 0.4;
    const pw = v => Math.sign(v) * Math.pow(Math.abs(v), E);
    for (let i = 0; i < p.count; i++) { const X = p.getX(i), Y = p.getY(i), Z = p.getZ(i), u = pw(X) * 0.97, v = pw(Y) * 0.96, d = 0.035 * Math.sin(X * 3.1 + ph) * Math.cos(Y * 2.7 - Z * 2.3 + ph);
      let w = pw(Z) * 0.97 + d; if (bl && w > 0) w += bl * w * (1 - u * u) * (1 - v * v); f(u, v, w, o); p.setXYZ(i, o[0], o[1], o[2]); }
    g.computeVertexNormals();
    if (col) { const n = p.count, c = new Float32Array(n * 3); for (let i = 0; i < n; i++) { c[3 * i] = col.r; c[3 * i + 1] = col.g; c[3 * i + 2] = col.b; } g.setAttribute("color", new T.BufferAttribute(c, 3)); }
    return g;
  }
  // клин около оста y
  const cylW = (a0, a1, y0, y1, r0, r1) => (u, v, w, o) => { const a = (a0 + a1) / 2 + u * (a1 - a0) / 2, r = (r0 + r1) / 2 + w * (r1 - r0) / 2; o[0] = r * Math.cos(a); o[1] = (y0 + y1) / 2 + v * (y1 - y0) / 2; o[2] = r * Math.sin(a); };
  // клин около оста x (каналче)
  const cylX = (a0, a1, x0, x1, r0, r1, cy) => (u, v, w, o) => { const a = (a0 + a1) / 2 + u * (a1 - a0) / 2, r = (r0 + r1) / 2 + w * (r1 - r0) / 2; o[0] = (x0 + x1) / 2 + v * (x1 - x0) / 2; o[1] = (cy || 0) + r * Math.cos(a); o[2] = r * Math.sin(a); };
  // клин в сферични координати около c
  const sphW = (c, a0, a1, p0, p1, r0, r1) => (u, v, w, o) => { const a = (a0 + a1) / 2 + u * (a1 - a0) / 2, q = (p0 + p1) / 2 + v * (p1 - p0) / 2, r = (r0 + r1) / 2 + w * (r1 - r0) / 2, s = Math.sin(q);
    o[0] = c[0] + r * s * Math.cos(a); o[1] = c[1] + r * s * Math.sin(a); o[2] = c[2] - r * Math.cos(q); };
  function molGeo(T, k) {
    const bead = (pts, r) => merge(T, pts.map(p => sph(T, r, p[0], p[1], p[2], 8)));
    if (k === "pep") return bead([[-0.5, 0, 0], [-0.18, 0.12, 0.05], [0.15, -0.04, -0.05], [0.47, 0.1, 0]], 0.22);
    if (k === "his") return merge(T, [new T.TorusGeometry(0.24, 0.1, 5, 5), sph(T, 0.15, 0.42, 0.05, 0, 8), sph(T, 0.13, 0.66, -0.05, 0, 6)]);
    if (k === "ach") return bead([[-0.3, 0, 0], [0.0, 0.1, 0], [0.3, 0, 0]], 0.2);
    if (k === "hco") return merge(T, [sph(T, 0.26, 0, 0, 0, 8), sph(T, 0.17, 0.36, 0, 0, 6), sph(T, 0.17, -0.18, 0.31, 0, 6), sph(T, 0.17, -0.18, -0.31, 0, 6)]);
    if (k === "rbc") { const pr = []; for (let j = 0; j <= 12; j++) { const r = j / 12, h = 0.5 * Math.sqrt(Math.max(0, 1 - r * r)) * (0.207 + 2.003 * r * r - 1.123 * r * r * r * r); pr.push(new T.Vector2(Math.max(0.001, r), h)); }
      for (let j = 12; j >= 0; j--) { const r = j / 12, h = 0.5 * Math.sqrt(Math.max(0, 1 - r * r)) * (0.207 + 2.003 * r * r - 1.123 * r * r * r * r); pr.push(new T.Vector2(Math.max(0.001, r), -h)); }
      const g = new T.LatheGeometry(pr, 18); g.computeVertexNormals(); return g; }
    if (k === "chunk") return lumpy(T, 0.5, 0, 0, 0, 4, 1.2, 0.8, 0.9, 0.22, 10);
    if (k === "drop") return sph(T, 0.45, 0, 0, 0, 12);
    if (k === "enz") return lumpy(T, 0.42, 0, 0, 0, 7, 1, 0.85, 0.9, 0.16, 8);
    return sph(T, 0.4, 0, 0, 0, 10);
  }
  function pmat(T, hex, o) { return new T.MeshStandardMaterial(Object.assign({ color: lin(T, hex), roughness: 0.45, metalness: 0, emissive: lin(T, hex), emissiveIntensity: 0.16, envMapIntensity: 0.6 }, o || {})); }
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
  function runS(S, cnt, speed, dt, t, np) {
    if (!S || !S.paths.length) return; S.acc += dt * speed; const n = Math.min(S.n, Math.round(cnt)), v = _v[1], q = _q[1], e = _v.e, NP = np ? clamp(np, 1, S.paths.length) : S.paths.length;
    for (let i = 0; i < n; i++) {
      const u = (S.ph[i] + S.acc * S.sp[i]) % 1, pa = S.paths[i % NP]; pathAt(pa, u, v);
      if (S.jit) { const w = Math.sin(u * PI); v.x += S.jit * S.j[3 * i] * w; v.y += S.jit * S.j[3 * i + 1] * w; v.z += S.jit * S.j[3 * i + 2] * w; }
      const f = S.fade > 0 ? Math.min(1, u / S.fade, (1 - u) / S.fade) : 1;
      e.set(S.j[3 * i] * 3 + t * S.spin * S.j[3 * i + 1], S.j[3 * i + 1] * 3 + t * S.spin * 0.7, S.j[3 * i + 2] * 3); q.setFromEuler(e);
      put(S.P, v, S.size * f, q);
    }
  }
  function canvasTex(T, w, h, draw, rep) {
    const c = document.createElement("canvas"); c.width = w; c.height = h; const g = c.getContext("2d"); draw(g, w, h);
    const t = new T.CanvasTexture(c); t.wrapS = t.wrapT = T.RepeatWrapping; if (rep) t.repeat.set(rep[0], rep[1]); t.anisotropy = 4; return t;
  }
  const grainTex = (T, base, seed, rep, n) => canvasTex(T, 256, 256, (c, w, h) => { c.fillStyle = base; c.fillRect(0, 0, w, h); const R0 = RNG(seed);
    for (let k = 0; k < (n || 2400); k++) { const v = R0(), a = 0.08 + 0.18 * R0(); c.fillStyle = v < 0.5 ? `rgba(30,10,20,${a})` : `rgba(255,220,225,${a * 0.6})`; c.beginPath(); c.arc(R0() * w, R0() * h, 0.8 + R0() * 2.6, 0, 6.283); c.fill(); } }, rep);
  // строма: колагенови влакна (светли и тъмни щрихи) върху тъмен фон
  const fibTex = (T, base, seed, rep) => canvasTex(T, 512, 512, (c, w, h) => { c.fillStyle = base; c.fillRect(0, 0, w, h); const R0 = RNG(seed); c.lineCap = "round";
    for (let k = 0; k < 700; k++) { const x = R0() * w, y = R0() * h, a = R0() * 6.283, l = 20 + 70 * R0(); c.strokeStyle = R0() < 0.55 ? `rgba(225,170,185,${0.05 + 0.08 * R0()})` : `rgba(15,4,10,${0.12 + 0.15 * R0()})`; c.lineWidth = 0.8 + 2.2 * R0();
      c.beginPath(); c.moveTo(x, y); c.quadraticCurveTo(x + Math.cos(a + 0.6) * l * 0.5, y + Math.sin(a + 0.6) * l * 0.5, x + Math.cos(a) * l, y + Math.sin(a) * l); c.stroke(); }
    for (let k = 0; k < 900; k++) { c.fillStyle = `rgba(60,20,40,${0.2 + 0.3 * R0()})`; c.beginPath(); c.ellipse(R0() * w, R0() * h, 1 + 2.5 * R0(), 0.8 + 1.2 * R0(), R0() * 3, 0, 6.283); c.fill(); } }, rep);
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
  function orgMat(T, hex, o, real) {
    if (real && window.ORG && ORG.material) { try { return ORG.material({ color: lin(T, hex) }, Object.assign({ roughness: 0.7, clearcoat: 0.5, variation: 0.2, scale: 60, tint: [0.95, 0.82, 0.84], dark: 0.3 }, o || {})); } catch (e) { /* обикновен */ } }
    return physMat(T, hex, { roughness: 0.62 }, real);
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
  // инстанции на белтък
  function protInst(ctx, T, par, slots, hex, size, urls, o) {
    o = o || {}; const g0 = paintGeo(T, o.sch || lumpy(T, size * 0.5, 0, o.dy || 0, 0, o.seed || 3, o.sx || 0.8, o.sy || 1.1, o.sz || 0.8, 0.13), hex);
    const mat = molM(T, ctx.real, { emissive: lin(T, hex), emissiveIntensity: o.em || 0.08 }), m = new T.InstancedMesh(g0, mat, Math.max(1, slots.length)); m.renderOrder = o.ro || 0;
    slots.forEach((s, i) => { _q[0].setFromUnitVectors(_v[0].set(0, 1, 0), _v[1].copy(s.n)); _q[1].setFromAxisAngle(_v[0].set(0, 1, 0), i * 2.1); _q[0].multiply(_q[1]); _v.s.setScalar(1); _m[0].compose(s.p, _q[0], _v.s); m.setMatrixAt(i, _m[0]); });
    m.instanceMatrix.needsUpdate = true; m.frustumCulled = false; par.add(m);
    if (ctx.real && urls) Promise.all([].concat(urls).map(u => ld(ctx, T, u))).then(gs => { if (ctx.dead || gs.some(x => !x)) return; const g = gs.length > 1 ? merge(T, gs.map(x => (x.index ? x.toNonIndexed() : x))) : gs[0];
      if (!g.attributes.color) paintGeo(T, g, hex); else recolor(T, g, hex); normMol(T, g, size * (o.pk || 1), !!o.mem); if (o.dy2) g.translate(0, o.dy2 * size, 0); const old = m.geometry; m.geometry = g; old.dispose(); }).catch(e => { if (!ctx.dead) console.warn("gisec-3d:", urls, e && e.message); });
    return m;
  }
  const GPCR = ["m/mol/gpcr_r.txt", "m/mol/gpcr_ga.txt", "m/mol/gpcr_gb.txt", "m/mol/gpcr_gg.txt"];
  function scaleBar(T, len, label, size) {
    try { if (window.S1K && S1K.scale) return S1K.scale(T, len, label, { size: size || 0.4, th: len * 0.012 }); } catch (e) { /* без линийка */ }
    return null;
  }
  function lvl(ctx, G, key) { const g = new ctx.T.Group(); g.name = "lv_" + key; G.scene.add(g); ctx.LV[key] = { g, base: 1 }; return g; }
  const rbcMat = (T, real) => physMat(T, COL.rbc, { roughness: 0.5, clearcoat: real ? 0.4 : 0, clearcoatRoughness: 0.35 }, real);
  function vessel(ctx, T, par, pts, r, nR, op) {
    const pa = mkPath(T, pts, 60), m = new T.Mesh(tube(T, pts, r, 64, ctx.low ? 12 : 18), shellMat(T, COL.cap, op || 0.16, { roughness: 0.35 }, ctx.real)); m.renderOrder = 3; par.add(m);
    return { pa, r, nR: nR || 0 };
  }
  function runRBC(P, ves, acc, sz) {
    const v = _v[1], q = _q[1], a = _v[2], b = _v[3];
    ves.forEach((c, ci) => { for (let r = 0; r < c.nR; r++) { const u = (r / c.nR + acc + ci * 0.137) % 1; pathAt(c.pa, Math.min(1, u + 0.01), a); pathAt(c.pa, u, v); b.subVectors(a, v).normalize(); q.setFromUnitVectors(_v[4].set(0, 1, 0), b);
      v.x += 0.18 * c.r * Math.sin(r * 2.3); v.z += 0.18 * c.r * Math.cos(r * 1.7); put(P, v, sz * Math.min(1, u / 0.04, (1 - u) / 0.04), q); } });
  }
  function orgCredit(ctx, lv) {
    const ids = (ctx.org && ctx.org[lv]) || [], wrap = ctx.G && ctx.G.cv.parentElement; if (!wrap) return;
    if (ids.length && window.ORG && ORG.credit) { try { ORG.credit(wrap, ids); } catch (e) { /* без надпис */ } }
    const cr = wrap.querySelector(".credit3d.org"); if (cr) cr.style.display = ids.length ? "" : "none";
    wrap.querySelectorAll(".credit3d:not(.org)").forEach(e => { e.style.display = lv === "body" ? "" : "none"; });
  }
  function orgUse(ctx, lv, id) { ctx.org = ctx.org || {}; const a = ctx.org[lv] = ctx.org[lv] || []; if (a.indexOf(id) < 0) a.push(id); if (ctx.si >= 0 && LVL[ctx.si] === lv) orgCredit(ctx, lv); }
  // ядра/гранули върху равнината на среза: сплескани сфери (InstancedMesh с цвят)
  function flatDots(ctx, T, par, list, hex, flat, mat) {
    const m = new T.InstancedMesh(new T.SphereGeometry(1, 12, 8), mat || physMat(T, 0xffffff, { roughness: 0.6, clearcoat: ctx.real ? 0.2 : 0 }, ctx.real), Math.max(1, list.length)), c0 = lin(T, hex), cc = new T.Color(), R = RNG(list.length + 3);
    list.forEach((n, i) => { _v.e.set(0, 0, R() * 3); _q[0].setFromEuler(_v.e); _v.s.set(n[3], n[3] * (0.75 + 0.2 * R()), n[3] * (flat || 0.3)); _m[0].compose(_v[0].set(n[0], n[1], n[2]), _q[0], _v.s); m.setMatrixAt(i, _m[0]); cc.copy(c0).multiplyScalar(0.8 + 0.35 * R()); m.setColorAt(i, cc); });
    m.instanceMatrix.needsUpdate = true; if (m.instanceColor) m.instanceColor.needsUpdate = true; par.add(m); return m;
  }
  // НИВО 1: ТЯЛО (1 ед. = 1 m × 3; седнало, лице към +z, лявата страна при x > 0)
  const BS = 3, BD = [0.044, 0.0035, 0.309, -0.027];
  // водещи линии на стомаха и дуоденума в суровата рамка на BodyParts3D
  const RG_ST = [[1.5, 1.25], [1.5, 0.6], [1.4, 0.0], [1.05, -0.45], [0.5, -0.55], [0.0, -0.42], [-0.38, -0.3]];
  const RG_DU = [[-0.45, -0.3], [-0.85, -0.1], [-1.15, -0.5], [-1.2, -1.2], [-0.95, -1.8], [-0.2, -1.65], [0.5, -1.2], [0.95, -1.0]];
  function buildBody(ctx, T, G) {
    const g = lvl(ctx, G, "body"), R = new T.Group(); R.scale.setScalar(BS); R.position.set(0, -0.19 * BS, -0.18 * BS); g.add(R); ctx.bR = R;
    const pm = (h, e) => pmat(T, h, { emissiveIntensity: e || 0.25 });
    ctx.bp = { pul: pool(T, R, sph(T, 0.5, 0, 0, 0, 10), pmat(T, COL.ach, { emissiveIntensity: 0.9 }), 50, 5), food: pool(T, R, molGeo(T, "chunk"), physMat(T, COL.food, { roughness: 0.6, emissive: lin(T, COL.food), emissiveIntensity: 0.12 }, ctx.real), 60, 5),
      h: pool(T, R, sph(T, 0.4, 0, 0, 0, 8), pm(COL.h, 0.4), 60, 5), sst: pool(T, R, molGeo(T, "pep"), pm(COL.sst, 0.3), 40, 5), gas: pool(T, R, molGeo(T, "pep"), pm(COL.gas, 0.35), 40, 5),
      hco: pool(T, R, molGeo(T, "hco"), pm(COL.hco, 0.35), 40, 5), cck: pool(T, R, molGeo(T, "pep"), pm(COL.cck, 0.35), 40, 5) };
    ctx.bdM = new T.Matrix4().makeTranslation(BD[1], BD[2], BD[3]).multiply(new T.Matrix4().makeScale(BD[0], BD[0], BD[0]));
    const U = ["m/patient.txt", "m/bd_stom.txt", "m/bd_duo.txt", "m/bd_liver.txt", "m/bd_spleen.txt"];
    Promise.all(U.map(u => ld(ctx, T, u))).then(gs => { if (ctx.dead || gs.some(x => !x)) return; for (let i = 1; i < gs.length; i++) gs[i].applyMatrix4(ctx.bdM); onBody(ctx, T, gs); })
      .catch(e => { if (!ctx.dead) console.warn("gisec-3d: body", e && e.message); });
  }
  function skinShader(m, U) {
    m.onBeforeCompile = sh => { Object.assign(sh.uniforms, U);
      sh.fragmentShader = sh.fragmentShader.replace("#include <common>", "#include <common>\nuniform float uOp;")
        .replace("#include <dithering_fragment>", "#include <dithering_fragment>\n{float fr=pow(1.0-abs(dot(normalize(vNormal),normalize(vViewPosition))),1.7);gl_FragColor.a=mix(uOp,0.96,fr);}"); };
  }
  const cen = (T, g) => { const p = g.attributes.position, c = new T.Vector3(); for (let i = 0; i < p.count; i++) { c.x += p.getX(i); c.y += p.getY(i); c.z += p.getZ(i); } return c.multiplyScalar(1 / Math.max(1, p.count)); };
  function onBody(ctx, T, gs) {
    if (ctx.dead) return; const [g, gSt, gDu, gLi, gSp] = gs, R = ctx.bR, real = ctx.real, V = (x, y, z) => new T.Vector3(x, y, z);
    g.computeVertexNormals(); const P = g.attributes.position.array, n = P.length / 3;
    let top = -9; for (let i = 0; i < n; i++) if (P[3 * i + 1] > top) top = P[3 * i + 1];
    let zB = 9, zF = -9; for (let i = 0; i < n; i++) { const x = P[3 * i], y = P[3 * i + 1], z = P[3 * i + 2]; if (Math.abs(x) < 0.03 && y > top - 0.12 && y < top - 0.06) { if (z < zB) zB = z; if (z > zF) zF = z; } }
    // кожа: полупрозрачна по Френел
    const U = ctx.skinU = { uOp: { value: real ? 0.24 : 0.3 } };
    const pre = new T.Mesh(g, new T.MeshBasicMaterial({ colorWrite: false, depthWrite: true, transparent: true, polygonOffset: true, polygonOffsetFactor: 1, polygonOffsetUnits: 2 })); pre.renderOrder = 2.5; R.add(pre);
    const skm = real ? new T.MeshPhysicalMaterial({ vertexColors: true, roughness: 0.56, clearcoat: ctx.low ? 0 : 0.14, clearcoatRoughness: 0.5, envMapIntensity: 0.5, transparent: true, depthWrite: true })
      : new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.8, envMapIntensity: 0.2, transparent: true, depthWrite: true });
    skinShader(skm, U); skm.depthFunc = T.LessEqualDepth; const skin = new T.Mesh(g, skm); skin.renderOrder = 3; R.add(skin);
    // стол (моделът е седнал)
    {
      let yb = 9, yf = 9, zb = 9, zk = -9;
      for (let i = 0; i < n; i++) { const x = P[3 * i], y = P[3 * i + 1], z = P[3 * i + 2]; if (y < yf) yf = y; if (Math.abs(x) < 0.2 && z > -0.16 && z < 0.14 && y < 0.15 && y < yb) yb = y;
        if (Math.abs(x) < 0.12 && y > 0.2 && y < 0.45 && z < zb) zb = z; if (Math.abs(x) < 0.25 && y > -0.05 && y < 0.25 && z > zk) zk = z; }
      const z0 = zb - 0.02, z1 = Math.min(zk - 0.05, z0 + 0.48), wS = 0.48, tS = 0.045, yS = yb - 0.004;
      const rr = (w, h, r) => { const s = new T.Shape(), x = -w / 2, y = -h / 2; s.moveTo(x + r, y); s.lineTo(x + w - r, y); s.quadraticCurveTo(x + w, y, x + w, y + r); s.lineTo(x + w, y + h - r); s.quadraticCurveTo(x + w, y + h, x + w - r, y + h); s.lineTo(x + r, y + h); s.quadraticCurveTo(x, y + h, x, y + h - r); s.lineTo(x, y + r); s.quadraticCurveTo(x, y, x + r, y); return s; };
      const ex = { depth: tS, bevelEnabled: true, bevelThickness: 0.012, bevelSize: 0.012, bevelSegments: 3, curveSegments: 6 };
      const cm = physMat(T, 0x3d4248, { roughness: 0.78, transparent: true }, real), lm = physMat(T, 0x9aa1a8, { roughness: 0.32, metalness: 0.85, transparent: true }, real), ch = new T.Group();
      const seat = new T.Mesh(new T.ExtrudeGeometry(rr(wS, z1 - z0, 0.05), ex), cm); seat.rotation.x = PI / 2; seat.position.set(0, yS, (z0 + z1) / 2); ch.add(seat);
      const bH = 0.42, back = new T.Mesh(new T.ExtrudeGeometry(rr(wS * 0.92, bH, 0.05), Object.assign({}, ex, { depth: 0.035 })), cm); back.position.set(0, yS + 0.06 + bH / 2, z0 - 0.07); back.rotation.x = -0.12; ch.add(back);
      const lg = new T.CylinderGeometry(0.013, 0.011, 1, 12), hL = yS - tS - yf;
      [[-1, z0 + 0.04], [1, z0 + 0.04], [-1, z1 - 0.04], [1, z1 - 0.04]].forEach(([sx, z]) => { const l = new T.Mesh(lg, lm); l.scale.y = hL; l.position.set(sx * (wS / 2 - 0.04), yf + hL / 2, z); ch.add(l); });
      [-1, 1].forEach(sx => { const p = new T.Mesh(lg, lm); p.scale.y = 0.5; p.position.set(sx * (wS / 2 - 0.06), yS + 0.18, z0 - 0.055); ch.add(p); });
      ch.traverse(o => { if (o.isMesh) o.renderOrder = 2.6; }); R.add(ch);
    }
    const add = (geo, mat, ro, par) => { const m = new T.Mesh(geo, mat); m.renderOrder = ro == null ? 0.5 : ro; (par || R).add(m); return m; };
    gSt.computeVertexNormals(); gDu.computeVertexNormals();
    const cS = cen(T, gSt), cD = cen(T, gDu), cSp = cen(T, gSp); gSp.dispose();
    const mp = (r, dz) => V(BD[0] * r[0] + BD[1], BD[0] * r[1] + BD[2], cS.z + (dz || 0));
    // стомах (обем ∝ Vg около кардията) + химус вътре (цвят ∝ pH); дуоденум
    ctx.stG = new T.Group(); ctx.stG.position.copy(cS); R.add(ctx.stG);
    ctx.stM = shellMat(T, COL.stom, real ? 0.3 : 0.36, { roughness: 0.5 }, real); const ms = add(gSt, ctx.stM, 2, ctx.stG); ms.position.copy(cS).negate();
    ctx.chB = physMat(T, COL.food, { roughness: 0.6, transparent: true, opacity: 0.72, emissive: lin(T, COL.food), emissiveIntensity: 0.06 }, real);
    const mc = add(gSt, ctx.chB, 1.9, ctx.stG); mc.position.copy(cS).negate().multiplyScalar(0.84); mc.scale.setScalar(0.84);
    add(gDu, shellMat(T, 0xb9716f, real ? 0.3 : 0.36, { roughness: 0.5 }, real), 2);
    // панкреас
    const head = cD.clone().add(V(0.012, 0.0, -0.006)), tail = cSp.clone().add(V(-0.028, -0.012, 0.01)), neck = head.clone().add(V(0.03, 0.014, 0.004)), body = neck.clone().lerp(tail, 0.5).add(V(0, 0.01, 0.012));
    {
      const cur = new T.CatmullRomCurve3([head, neck, body, tail], false, "centripetal"), segs = 60, rs = 20, tg = new T.TubeGeometry(cur, segs, 1, rs, false), pa = tg.attributes.position, c = new T.Vector3();
      const rad = u => (u < 0.25 ? 0.021 - 0.03 * u : 0.0135 - 0.004 * (u - 0.25));
      for (let i = 0; i <= segs; i++) { const u = i / segs; cur.getPointAt(u, c); for (let j = 0; j <= rs; j++) { const k = i * (rs + 1) + j, x = pa.getX(k) - c.x, y = pa.getY(k) - c.y, z = pa.getZ(k) - c.z, lob = 1 + 0.09 * Math.sin(i * 1.9 + j * 2.3) * Math.cos(j * 1.3 - i * 0.7), r = rad(u) * lob * (Math.abs(y) > Math.abs(z) ? 0.8 : 1);
        pa.setXYZ(k, c.x + x * r, c.y + y * r * 0.85, c.z + z * r); } }
      tg.computeVertexNormals();
      ctx.pcM = orgMat(T, COL.panc, { tint: [0.96, 0.84, 0.86], variation: 0.28, scale: 180 }, real); ctx.pcM.emissive = lin(T, COL.hco); ctx.pcM.emissiveIntensity = 0;
      add(merge(T, [tg, sph(T, 0.02, head.x, head.y, head.z, 16), sph(T, 0.0095, tail.x, tail.y, tail.z, 12)]), ctx.pcM, 0.6);
    }
    // черен дроб (Sketchfab) в кутията на bd_liver, приглушен; резерва — bd_liver
    gLi.computeBoundingBox(); const lb = gLi.boundingBox, lC = lb.getCenter(V(0, 0, 0)), lW = lb.max.x - lb.min.x;
    const livFb = () => { gLi.computeVertexNormals(); add(gLi, orgMat(T, COL.liver, {}, real), 0.4); };
    if (window.ORG && ORG.load) ORG.load("liver").then(o => { if (ctx.dead) { o.userData.dispose(); return; } const h = new T.Group(); o.rotation.x = PI / 2; h.add(o); ORG.fit(h, lW * 1.02); h.position.add(lC); R.add(h); ctx.livD = o.userData.dispose; gLi.dispose();
      o.traverse(m => { if (m.isMesh) { m.renderOrder = 0.4; m.material.transparent = true; m.material.opacity = 0.8; if (!real) { m.material.clearcoat = 0; m.material.envMapIntensity = 0.3; } } }); orgUse(ctx, "body", "liver"); })
      .catch(() => { if (!ctx.dead) livFb(); }); else livFb();
    // мозък (Sketchfab) в черепа; светва ∝ ceph
    ctx.brM = [];
    if (window.ORG && ORG.load) ORG.load("brain", { clearcoat: 0.3 }).then(o => { if (ctx.dead) { o.userData.dispose(); return; } ctx.brD = o.userData.dispose; placeBrain(ctx, T, R, o, { top, zB, zF }); orgUse(ctx, "body", "brain"); }).catch(() => {});
    // сърце от ЕКГ
    const hrt = V(0.02, 0.49, 0.03);
    if (typeof makeRealHeart === "function") makeRealHeart(ctx.G).then(Hh => {
      if (ctx.dead) return; const hw = new T.Group(); hw.position.copy(hrt); hw.scale.setScalar(0.115 / 5.6); hw.rotation.set(-0.3, 0, 0.49); hw.add(Hh.root); R.add(hw);
      Hh.root.traverse(o => { if (o.isMesh) o.renderOrder = 0.8; }); if (!ctx.real && ctx.G.scene.environment) { ctx.G.scene.environment.dispose(); ctx.G.scene.environment = null; }
    }).catch(e => { if (!(e && e.dead) && !ctx.dead) console.warn("gisec-3d: heart", e && e.message); });
    // --- вагус
    const zM = (zB + zF) / 2 - 0.012, cardia = V(cS.x - 0.025, cS.y + 0.05, cS.z - 0.01), duD = RG_DU.map(r => V(BD[0] * r[0] + BD[1], BD[0] * r[1] + BD[2], cD.z));
    const vag = [1, -1].map(s => { const p0 = V(0.006 * s, top - 0.155, zM - 0.012), p2 = V(0.03 * s, 0.62, 0.004);
      return [p0, V(0.027 * s, (p0.y + p2.y) / 2, zM * 0.4), p2, V(0.02 * s, 0.53, -0.022), V(0.011 * s, 0.44, -0.03), cardia.clone().add(V(0.004 * s, 0.03, -0.006 * s)), cardia.clone().add(V(0, 0, 0.006 * s)),
        mp([0.9, 0.05], 0.022 * s), mp([0.25, -0.38], 0.024 * s)]; });
    ctx.vagM = physMat(T, COL.nrv, { roughness: 0.5, emissive: lin(T, COL.ach), emissiveIntensity: 0.1 }, real);
    ctx.vagN = add(merge(T, vag.map(p => tube(T, p, 0.0028, 70, 6))), ctx.vagM, 0.9);
    // --- пътища (изчислени от геометрията) ---
    const mouth = V(0, top - 0.175, zF - 0.02), eso = [mouth, V(0, top - 0.2, zM - 0.01), V(0.0, 0.62, -0.004), V(0.006, 0.5, -0.028), V(0.012, 0.42, -0.03), cardia];
    const food = mkPath(T, eso.concat([cS]), 60), chy = mkPath(T, [cS, mp([0.5, -0.45], 0.005), mp(RG_ST[6], 0.005)].concat(duD.slice(0, 6)), 60);
    const R0 = RNG(7), pa = gSt.attributes.position, inn = () => { const k = (R0() * pa.count) | 0; return V(pa.getX(k), pa.getY(k), pa.getZ(k)).lerp(cS, 0.45 + 0.3 * R0()); };
    const hLoops = []; for (let k = 0; k < 5; k++) { const a = inn(), b = inn(), c = inn(); hLoops.push(mkPath(T, [a, b, c, a], 30)); }
    const antr = mp([0.5, -0.5], 0.012), sLoops = []; for (let k = 0; k < 4; k++) { const j = k * 1.7; sLoops.push(mkPath(T, [antr.clone().add(V(0.01 * Math.cos(j), 0.008 * Math.sin(j), 0.012)), antr.clone().add(V(-0.012 * Math.sin(j), 0.01, 0.0)), antr.clone().add(V(0.006, -0.008 * Math.cos(j), -0.01)), antr.clone().add(V(0.01 * Math.cos(j), 0.008 * Math.sin(j), 0.012))], 24)); }
    const gasP = [mkPath(T, [antr, mp([0.6, -0.8], 0.015), mp([1.25, -0.62], 0.015), mp([1.7, 0.0], 0.012), mp([1.62, 0.55], 0.0)], 40), mkPath(T, [antr, mp([0.9, -0.75], -0.01), mp([1.6, -0.3], -0.01), mp([1.55, 0.3], -0.008)], 40)];
    const amp = duD[3].clone().lerp(duD[2], 0.4), hcoP = [mkPath(T, [head.clone().add(V(0.004, 0.004, 0.004)), amp.clone().lerp(head, 0.5), amp, duD[2], duD[1], duD[0]], 30), mkPath(T, [neck, head, amp, duD[4], duD[5]], 30)];
    const cckP = [mkPath(T, [duD[2], duD[1].clone().add(V(0.01, 0.03, 0.02)), mp([0.0, -0.25], 0.02), mp([0.6, -0.3], 0.012)], 40), mkPath(T, [duD[3], head.clone().add(V(0, -0.01, 0.01)), neck, body], 40)];
    const k = ctx.low ? 0.6 : 1, Bp = ctx.bp;
    ctx.bS = { pul: stream(Bp.pul, vag.map(p => mkPath(T, p, 80)), Math.round(30 * k), { size: 0.0045, fade: 0.04, seed: 3 }), food: stream(Bp.food, [food], Math.round(26 * k), { size: 0.012, jit: 0.003, seed: 4 }),
      chy: stream(Bp.food, [chy], Math.round(24 * k), { size: 0.008, jit: 0.002, seed: 5 }), h: stream(Bp.h, hLoops, Math.round(50 * k), { size: 0.0065, jit: 0.004, seed: 6, fade: 0 }),
      sst: stream(Bp.sst, sLoops, Math.round(36 * k), { size: 0.011, jit: 0.003, seed: 7, fade: 0 }), gas: stream(Bp.gas, gasP, Math.round(36 * k), { size: 0.011, jit: 0.002, seed: 8 }),
      hco: stream(Bp.hco, hcoP, Math.round(36 * k), { size: 0.011, jit: 0.002, seed: 9 }), cck: stream(Bp.cck, cckP, Math.round(34 * k), { size: 0.011, jit: 0.002, seed: 10 }) };
    ctx.bA = { brain: V(0.0, top - 0.04, zF - 0.02), vagus: vag[0][2].clone().add(V(0.012, 0, 0.01)), stom: mp([1.25, 0.6], 0.03), antr: mp([0.55, -0.55], 0.03), duo: duD[3].clone().add(V(-0.012, 0, 0.012)), panc: body.clone().add(V(0.02, -0.006, 0.014)) };
    if (ctx.msg) { ctx.msg.remove(); ctx.msg = null; }
  }
  // мозък: ориентация по мозъчния ствол, вписан в черепа
  function placeBrain(ctx, T, R, o, head) {
    const h = new T.Group(); h.add(o); h.rotation.y = 0.888; ORG.fit(h, 1);
    o.traverse(m => { if (m.isMesh) { m.material.transparent = true; m.material.opacity = 0.85; m.renderOrder = 1.2; m.material.emissive = lin(T, COL.ach); m.material.emissiveIntensity = 0; ctx.brM.push(m.material); if (!ctx.real) { m.material.clearcoat = 0; m.material.envMapIntensity = 0.3; } } });
    const B = new T.Group(); B.add(h); B.updateMatrixWorld(true);
    const pts = [], v = new T.Vector3();
    h.traverse(m => { if (!m.isMesh) return; m.updateMatrixWorld(true); const a = m.geometry.attributes.position, st = Math.max(1, Math.floor(a.count / 3000)); for (let i = 0; i < a.count; i += st) pts.push(v.fromBufferAttribute(a, i).applyMatrix4(m.matrixWorld).clone()); });
    let bb = new T.Box3().setFromPoints(pts); const Hh = bb.max.y - bb.min.y;
    let sx = 0, c = 0; pts.forEach(p => { if (p.y < bb.min.y + 0.2 * Hh) { sx += p.x; c++; } }); const xb = c ? sx / c : 0;
    if (xb < (bb.min.x + bb.max.x) / 2) { h.rotation.y += PI; h.position.x = -h.position.x; h.position.z = -h.position.z; pts.forEach(p => { p.x = -p.x; p.z = -p.z; }); bb = new T.Box3().setFromPoints(pts); }
    const Lx = bb.max.x - bb.min.x, zc = (bb.min.z + bb.max.z) / 2, Lb = clamp(0.8 * (head.zF - head.zB), 0.14, 0.18), k = Lb / Lx; B.rotation.y = PI / 2; B.scale.setScalar(k);
    const cy = (bb.min.y + bb.max.y) / 2, cz = (head.zB + head.zF) / 2 - 0.006, yTop = head.top - 0.014, ccx = (bb.min.x + bb.max.x) / 2;
    B.position.set(-k * zc, yTop - k * (bb.max.y - cy) - k * cy, cz + k * ccx); R.add(B);
  }
  const chyCol = (ctx, pH, out) => out.copy(ctx.cFood).lerp(ctx.cAcid, clamp((6 - pH) / 4.5, 0, 1));
  function updBody(ctx, S, dt, t, i) {
    const B = ctx.bS; if (!B) return; const k = ctx.low ? 0.6 : 1, last = i === 6;
    if (ctx.stG) ctx.stG.scale.setScalar(0.84 + 0.24 * Math.sqrt(clamp(S.Vg / 600, 0, 1.4)));
    if (ctx.chB) { chyCol(ctx, S.pH, ctx.chB.color); ctx.chB.opacity = 0.35 + 0.45 * clamp(S.Vg / 300, 0, 1); }
    if (ctx.vagN) ctx.vagN.visible = !last;
    if (!last) runS(B.pul, (3 + 22 * S.nAch) * k, 0.22, dt, t);
    ctx.vagM.emissiveIntensity = last ? 0 : 0.1 + 0.5 * S.nAch;
    ctx.brM.forEach(m => { m.emissiveIntensity = last ? 0 : 0.35 * clamp(S.ceph, 0, 1) * (0.8 + 0.2 * Math.sin(t * 4)); });
    runS(B.h, (4 + 40 * S.nHCl) * k, 0.05, dt, t);
    if (!last) { runS(B.food, 24 * S.nFood * k, 0.09, dt, t); runS(B.chy, (2 + 20 * S.nGE) * k, 0.06, dt, t); }
    else { runS(B.sst, (2 + 30 * S.nSst) * k, 0.06, dt, t); runS(B.gas, (2 + 30 * S.nGas) * k, 0.07, dt, t); runS(B.hco, (3 + 30 * S.nHco) * k, 0.07, dt, t); runS(B.cck, (2 + 28 * S.nCck) * k, 0.06, dt, t); }
    if (ctx.pcM) ctx.pcM.emissiveIntensity = last ? 0.35 * S.nHco * (0.8 + 0.2 * Math.sin(t * 3)) : 0;
  }
  // НИВО 2: СТОМАХ + ДУОДЕНУМ В РАЗРЕЗ (1 ед. = 1 cm)
  // процедурен материал и „капачка“ на среза — както в одобрения gimot-3d.js
  const NOISE = `float e3h(vec3 p){p=fract(p*.3183099+.1);p*=17.;return fract(p.x*p.y*p.z*(p.x+p.y+p.z));}
float e3n(vec3 x){vec3 i=floor(x),f=fract(x);f=f*f*(3.-2.*f);return mix(mix(mix(e3h(i),e3h(i+vec3(1,0,0)),f.x),mix(e3h(i+vec3(0,1,0)),e3h(i+vec3(1,1,0)),f.x),f.y),mix(mix(e3h(i+vec3(0,0,1)),e3h(i+vec3(1,0,1)),f.x),mix(e3h(i+vec3(0,1,1)),e3h(i+vec3(1,1,1)),f.x),f.y),f.z);}
float e3f(vec3 p){float a=.5,s=0.;for(int i=0;i<4;i++){s+=a*e3n(p);p*=2.07;a*=.5;}return s;}`;
  const OUTF = "gl_FragColor = vec4( outgoingLight, diffuseColor.a );";
  let MID = 0;
  function pMat(ctx, hex, o) {
    o = o || {}; const T = ctx.T, REAL = ctx.real, low = ctx.low, bump = o.bump == null ? 0.25 : o.bump, id = ++MID;
    const m = new T.MeshPhysicalMaterial({ color: lin(T, hex).multiplyScalar(o.k != null ? o.k : 0.3), roughness: o.ro != null ? o.ro : 0.55, metalness: 0, clearcoat: REAL && !low ? (o.cc != null ? o.cc : 0.35) : 0, clearcoatRoughness: 0.28,
      envMapIntensity: REAL ? (o.env != null ? o.env : 0.55) : 0.15, transparent: !!o.tr, opacity: o.op != null ? o.op : 1, depthWrite: o.dw != null ? o.dw : !o.tr, side: o.side || T.FrontSide });
    if (o.clip) m.clippingPlanes = o.clip;
    const a = o.ani || [1, 1, 1];
    const U = m.userData.U = Object.assign({ uNs: { value: o.ns || 0.5 }, uNa: { value: o.na != null ? o.na : 0.25 }, uSss: { value: (o.sss != null ? o.sss : 0.14) * 0.45 }, uVes: { value: o.ves || 0 }, uAni: { value: new T.Vector3(a[0], a[1], a[2]) } }, o.U || {});
    m.onBeforeCompile = sh => {
      Object.assign(sh.uniforms, U);
      sh.vertexShader = sh.vertexShader.replace("#include <common>", "#include <common>\nvarying vec3 vMP;\n" + (o.vd || ""))
        .replace("#include <begin_vertex>", "#include <begin_vertex>\nvMP=position;\n" + (o.vt || ""));
      let f = sh.fragmentShader.replace("#include <common>", "#include <common>\nuniform float uNs,uNa,uSss,uVes;uniform vec3 uAni;varying vec3 vMP;\n" + NOISE + "\n" + (o.fd || ""))
        .replace("#include <color_fragment>", "#include <color_fragment>\n{vec3 q=vMP*uAni*uNs;float n=e3f(q),n2=e3f(q*.27+7.1);diffuseColor.rgb*=1.-uNa*.5+uNa*n;diffuseColor.rgb=mix(diffuseColor.rgb,diffuseColor.rgb*vec3(.72,.5,.6),smoothstep(.45,.85,n2)*.3);"
          + "if(uVes>0.){float v=abs(e3f(vMP*uNs*.42+11.3)-.47),v2=abs(e3f(vMP*uNs*1.1+3.7)-.47);diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.2,.02,.04),clamp((1.-smoothstep(.0,.02,v))*uVes+(1.-smoothstep(.0,.012,v2))*uVes*.45,0.,1.));}"
          + (o.fc || "") + "}")
        .replace("#include <roughnessmap_fragment>", "#include <roughnessmap_fragment>\nroughnessFactor=clamp(roughnessFactor*(.7+.6*e3f(vMP*uAni*uNs*1.7+3.3)),.06,1.);");
      if (bump > 0) f = f.replace("#include <normal_fragment_maps>", `#include <normal_fragment_maps>
{vec3 p=vMP*uAni*uNs*3.;float c=e3n(p),dx=e3n(p+vec3(.4,0.,0.))-c,dy=e3n(p+vec3(0.,.4,0.))-c;normal=normalize(normal-vec3(dx,dy,0.)*${bump.toFixed(2)});}`);
      f = f.replace(OUTF, "{float fr=1.-abs(dot(normal,normalize(vViewPosition)));outgoingLight+=diffuseColor.rgb*uSss*(.3+.7*fr*fr);}\n" + OUTF);
      sh.fragmentShader = f;
    };
    const key = "gsM" + (o.key || "u" + id) + (REAL ? 1 : 0) + (low ? 1 : 0) + (o.clip ? o.clip.length : 0) + bump.toFixed(2);
    m.customProgramCacheKey = () => key;
    return m;
  }
  // „капачка“ на среза
  function capPatch(m, key, U, glsl) {
    const f0 = m.onBeforeCompile, k0 = m.customProgramCacheKey;
    m.onBeforeCompile = (sh, r) => { f0.call(m, sh, r); Object.assign(sh.uniforms, U);
      sh.vertexShader = sh.vertexShader.replace("#include <common>", "#include <common>\nvarying vec3 vWq;").replace("#include <project_vertex>", "#include <project_vertex>\nvWq=(modelMatrix*vec4(transformed,1.)).xyz;");
      sh.fragmentShader = sh.fragmentShader.replace("#include <common>", "#include <common>\nvarying vec3 vWq;uniform vec3 uPn;uniform float uPd;\n").replace("void main() {", glsl + "\nvoid main() {")
        .replace("#include <emissivemap_fragment>", "#include <emissivemap_fragment>\nif(!gl_FrontFacing){vec3 ro=cameraPosition,rd=normalize(vWq-ro);float tt=(uPd-dot(uPn,ro))/dot(uPn,rd);vec3 P=ro+rd*tt;float rf=.5;diffuseColor.rgb=capCol(P,rf);roughnessFactor=rf;normal=normalize((viewMatrix*vec4(uPn,0.)).xyz);}"); };
    m.customProgramCacheKey = () => k0.call(m) + "|cap" + key; m.side = THREE.DoubleSide; m.needsUpdate = true; return m;
  }
  const CAPW = "vec3 capCol(vec3 P,inout float rf){float n=e3f(P*1.1),s=e3n(P*5.);rf=.85;return mix(vec3(.12,.022,.028),vec3(.26,.065,.065),n)*(.8+.4*s);}";
  const CAPC = "vec3 capCol(vec3 P,inout float rf){float n=e3f(P*1.7),s=e3n(P*6.);rf=.8+.15*s;return uChC*(.45+.6*n)*(.8+.4*s);}";
  const ST_OFF = [0.45, -0.25, 1.45], ST_WALL = 0.42;
  const gd = a => a.map(p => [(p[0] - ST_OFF[0]) * 5, (p[1] - ST_OFF[1]) * 5]);
  const G_ST = gd(RG_ST), G_DU = gd(RG_DU);
  // ос на орган
  function axisLite(T, g, guide, nb) {
    const P = g.attributes.position, n = P.count, cum = [0];
    for (let i = 1; i < guide.length; i++) cum.push(cum[i - 1] + Math.hypot(guide[i][0] - guide[i - 1][0], guide[i][1] - guide[i - 1][1]));
    const Lt = cum[cum.length - 1], U = new Float32Array(n), S = new Float64Array(nb * 4), A = new Float32Array(nb * 3), Rr = new Float32Array(nb), Rc = new Float32Array(nb);
    for (let i = 0; i < n; i++) { const x = P.getX(i), y = P.getY(i); let bd = 1e9, bu = 0;
      for (let k = 1; k < guide.length; k++) { const ax = guide[k - 1][0], ay = guide[k - 1][1], bx = guide[k][0] - ax, by = guide[k][1] - ay, t = clamp(((x - ax) * bx + (y - ay) * by) / (bx * bx + by * by), 0, 1), dx = x - ax - bx * t, dy = y - ay - by * t, d = dx * dx + dy * dy;
        if (d < bd) { bd = d; bu = (cum[k - 1] + t * (cum[k] - cum[k - 1])) / Lt; } }
      U[i] = bu; const b = Math.min(nb - 1, (bu * nb) | 0); S[4 * b] += x; S[4 * b + 1] += y; S[4 * b + 2] += P.getZ(i); S[4 * b + 3]++; }
    for (let b = 0; b < nb; b++) { if (S[4 * b + 3] > 0) for (let j = 0; j < 3; j++) A[3 * b + j] = S[4 * b + j] / S[4 * b + 3]; else if (b) for (let j = 0; j < 3; j++) A[3 * b + j] = A[3 * b - 3 + j]; }
    for (let b = nb - 2; b >= 0; b--) if (!(S[4 * b + 3] > 0)) for (let j = 0; j < 3; j++) A[3 * b + j] = A[3 * b + 3 + j];
    for (let it = 0; it < 8; it++) { const c = A.slice(); for (let b = 1; b < nb - 1; b++) for (let j = 0; j < 3; j++) A[3 * b + j] = (c[3 * b - 3 + j] + 2 * c[3 * b + j] + c[3 * b + 3 + j]) / 4; }
    const ax = { a: A, R: Rr, n: nb, U };
    const aC = new Float32Array(n * 3), o = new T.Vector3();
    for (let i = 0; i < n; i++) { axAt(ax, U[i], o); aC[3 * i] = o.x; aC[3 * i + 1] = o.y; aC[3 * i + 2] = o.z; const b = Math.min(nb - 1, (U[i] * nb) | 0); Rr[b] += Math.hypot(P.getX(i) - o.x, P.getY(i) - o.y, P.getZ(i) - o.z); Rc[b]++; }
    for (let b = 0; b < nb; b++) Rr[b] = Rc[b] ? Rr[b] / Rc[b] : (b ? Rr[b - 1] : 1);
    g.setAttribute("aU", new T.BufferAttribute(U, 1)); g.setAttribute("aC", new T.BufferAttribute(aC, 3));
    let cx = 0, cy = 0, cz = 0; for (let b = 0; b < nb; b++) { cx += A[3 * b]; cy += A[3 * b + 1]; cz += A[3 * b + 2]; } ax.c = new T.Vector3(cx / nb, cy / nb, cz / nb);
    return ax;
  }
  // плоскост на среза: z = a + b·x + c·y по точките на оста (МНК) → n·p = d
  function fitPlane(T, ax) { const A = ax.a; let n = 0, sx = 0, sy = 0, sxx = 0, sxy = 0, syy = 0, sz = 0, sxz = 0, syz = 0;
    for (let i = 0; i < ax.n; i++) { const x = A[3 * i], y = A[3 * i + 1], z = A[3 * i + 2]; n++; sx += x; sy += y; sxx += x * x; sxy += x * y; syy += y * y; sz += z; sxz += x * z; syz += y * z; }
    const r = new T.Vector3(sz, sxz, syz).applyMatrix3(new T.Matrix3().set(n, sx, sy, sx, sxx, sxy, sy, sxy, syy).invert()), N = new T.Vector3(-r.y, -r.z, 1), L = N.length(); return { n: N.divideScalar(L), d: r.x / L }; }
  const prj = (p, f, dz) => p.addScaledVector(f.n, (dz || 0) - (f.n.dot(p) - f.d));
  function axAt(ax, u, o) { const f = clamp(u * ax.n - 0.5, 0, ax.n - 1.001), i = f | 0, w = f - i, a = ax.a, j = 3 * i; return o.set(a[j] + (a[j + 3] - a[j]) * w, a[j + 1] + (a[j + 4] - a[j + 1]) * w, a[j + 2] + (a[j + 5] - a[j + 2]) * w); }
  const rAx = (ax, u) => { const f = clamp(u * ax.n - 0.5, 0, ax.n - 1.001), i = f | 0; return ax.R[i] + (ax.R[i + 1] - ax.R[i]) * (f - i); };
  // външна нормала в равнината xy
  function nOut(T, ax, u) { const a = axAt(ax, Math.max(0, u - 0.03), new T.Vector3()), b = axAt(ax, Math.min(1, u + 0.03), new T.Vector3()), t = b.sub(a), n = new T.Vector3(-t.y, t.x, 0).normalize(), p = axAt(ax, u, new T.Vector3()); if (n.dot(p.sub(ax.c)) < 0) n.negate(); return n; }
  // малка и голяма кривина от мрежата
  function curv(T, ax, g) { const P = g.attributes.position, nb = ax.n, lo = new Float32Array(nb * 2), hi = new Float32Array(nb * 2), dl = new Float32Array(nb).fill(1e9), dh = new Float32Array(nb).fill(-1e9), N = [];
    for (let b = 0; b < nb; b++) N.push(nOut(T, ax, (b + 0.5) / nb));
    for (let i = 0; i < P.count; i++) { const b = Math.min(nb - 1, (ax.U[i] * nb) | 0), x = P.getX(i), y = P.getY(i), d = (x - ax.a[3 * b]) * N[b].x + (y - ax.a[3 * b + 1]) * N[b].y;
      if (d < dl[b]) { dl[b] = d; lo[2 * b] = x; lo[2 * b + 1] = y; } if (d > dh[b]) { dh[b] = d; hi[2 * b] = x; hi[2 * b + 1] = y; } }
    [[lo, dl], [hi, dh]].forEach(([A, D]) => { for (let b = 1; b < nb; b++) if (Math.abs(D[b]) > 1e8) { A[2 * b] = A[2 * b - 2]; A[2 * b + 1] = A[2 * b - 1]; } for (let b = nb - 2; b >= 0; b--) if (Math.abs(D[b]) > 1e8) { A[2 * b] = A[2 * b + 2]; A[2 * b + 1] = A[2 * b + 3]; }
      for (let it = 0; it < 4; it++) { const c = A.slice(); for (let b = 1; b < nb - 1; b++) for (let j = 0; j < 2; j++) A[2 * b + j] = (c[2 * b - 2 + j] + 2 * c[2 * b + j] + c[2 * b + 2 + j]) / 4; } });
    ax.lo = lo; ax.hi = hi; ax.N = N; }
  const cvAt = (ax, A, u, off, sg, o) => { const f = clamp(u * ax.n - 0.5, 0, ax.n - 1.001), i = f | 0, w = f - i, n = ax.N[i]; return o.set(A[2 * i] + (A[2 * i + 2] - A[2 * i]) * w + sg * n.x * off, A[2 * i + 1] + (A[2 * i + 3] - A[2 * i + 1]) * w + sg * n.y * off, 0); };
  const ST_VD = "attribute float aU;attribute vec3 aC;uniform float uIn;uniform vec4 uSt;varying float vU;float gsK(float u){return 1.+uSt.x*smoothstep(.8,.15,u)-uSt.y*smoothstep(.9,.985,u);}";
  const ST_VT = "vU=aU;transformed-=objectNormal*uIn;transformed=aC+(transformed-aC)*gsK(aU);";
  function buildStom(ctx, T, G) {
    const g = lvl(ctx, G, "stom"), real = ctx.real, low = ctx.low, st = ctx.st = { ready: 0, lv: 0, clo: 0 }, V = (x, y, z) => new T.Vector3(x, y, z);
    const Ust = { uSt: { value: new T.Vector4(0, 0, 0, 0) } }, uG = { value: 0 }, uSs = { value: 0 }, uHc = { value: 0 }, uS = { value: 0 }, uI = { value: 0 }, uAc = { value: 0 }, uChC = { value: new T.Color(0.3, 0.12, 0.08) };
    st.u = { Ust, uG, uSs, uHc, uS, uI, uAc, uChC };
    const plS0 = new T.Plane(V(0, 0, -1), 0), plD0 = new T.Plane(V(0, 0, -1), 0), plL0 = new T.Plane(V(0, -1, 0), 0), plS = plS0.clone(), plD = plD0.clone(), plL = plL0.clone();
    const capS = { uPn: { value: V(0, 0, 1) }, uPd: { value: 0 } }, capD = { uPn: { value: V(0, 0, 1) }, uPd: { value: 0 } }; Object.assign(st, { plS0, plD0, plL0, plS, plD, plL, capS, capD });
    const prep = (g0, k, off) => { const c = g0.clone(); c.deleteAttribute("color"); c.translate(-off[0], -off[1], -off[2]); c.scale(k, k, k); c.computeVertexNormals(); c.computeBoundingBox(); return c; };
    const useBp = real && !low;
    const k = low ? 0.6 : 1;
    st.P = { food: pool(T, g, molGeo(T, "chunk"), physMat(T, 0xa85a3c, { roughness: 0.8, clearcoat: 0, emissive: lin(T, COL.food), emissiveIntensity: 0.03 }, real), 60, 4),
      drop: pool(T, g, molGeo(T, "drop"), physMat(T, 0xe07650, { roughness: 0.45, clearcoat: real ? 0.25 : 0, emissive: lin(T, COL.food), emissiveIntensity: 0.08 }, real), 40, 4),
      h: pool(T, g, sph(T, 0.4, 0, 0, 0, 8), pmat(T, COL.h, { emissiveIntensity: 0.4 }), 70, 5), gas: pool(T, g, molGeo(T, "pep"), pmat(T, COL.gas, { emissiveIntensity: 0.35 }), 40, 5),
      sst: pool(T, g, molGeo(T, "pep"), pmat(T, COL.sst, { emissiveIntensity: 0.3 }), 30, 5),
      sec: pool(T, g, molGeo(T, "pep"), pmat(T, COL.sec, { emissiveIntensity: 0.35 }), 36, 5), cck: pool(T, g, molGeo(T, "pep"), pmat(T, COL.cck, { emissiveIntensity: 0.35 }), 40, 5),
      hco: pool(T, g, molGeo(T, "hco"), pmat(T, COL.hco, { emissiveIntensity: 0.35 }), 50, 5) };
    Promise.all([MK.loadMesh(T, useBp ? "m/bp_stomach.txt" : "m/bd_stom.txt"), MK.loadMesh(T, "m/bd_duo.txt")]).then(([g0, g1]) => {
      if (ctx.dead) return;
      const gS = useBp ? prep(g0, 100, [ST_OFF[0] / 20, 1.1 + ST_OFF[1] / 20, 0.06 + ST_OFF[2] / 20]) : prep(g0, 5, ST_OFF), gD = prep(g1, 5, ST_OFF), bz = (gS.boundingBox.min.z + gS.boundingBox.max.z) / 2;
      gS.translate(0, 0, -bz); gD.translate(0, 0, -bz); gS.computeBoundingBox();
      const aS = st.aS = axisLite(T, gS, G_ST, 40), aD = st.aD = axisLite(T, gD, G_DU, 32);
      const fS = fitPlane(T, aS), fD = fitPlane(T, aD), zS = aS.c.z, zD = aD.c.z; st.fS = fS; plS0.normal.copy(fS.n).negate(); plS0.constant = fS.d; plD0.normal.copy(fD.n).negate(); plD0.constant = fD.d; st.yLo = gS.boundingBox.min.y; st.yHi = gS.boundingBox.max.y;
      const base = { vd: ST_VD, vt: ST_VT, fd: "varying float vU;uniform float uG,uSs,uHc;uniform vec3 uChC;" };
      const outM = capPatch(pMat(ctx, "#b56b67", Object.assign({ U: Object.assign({ uIn: { value: 0 } }, Ust), ns: 0.55, na: 0.34, bump: 0.3, ro: 0.46, cc: 0.65, sss: 0.3, ves: 0.5, clip: [plS], key: "stO" }, base)), "w", capS, CAPW);
      const inM = pMat(ctx, "#c67a80", Object.assign({ U: Object.assign({ uIn: { value: ST_WALL }, uG, uSs, uHc }, Ust), ns: 1.3, na: 0.3, bump: 0.5, ro: 0.42, cc: 0.7, sss: 0.4, side: T.BackSide, clip: [plS], key: "stI",
        fc: "{float rg=sin(dot(vMP,vec3(.55,1.25,.3))*2.4+3.*e3n(vMP*.32)),kk=smoothstep(-.55,.6,rg);diffuseColor.rgb*=mix(1.,.45+.55*kk,.85*smoothstep(.05,.25,vU));"
          + "float an=smoothstep(.64,.78,vU)*(1.-smoothstep(.95,1.,vU)),gm=smoothstep(.62,.78,e3n(vMP*2.4+1.7))*an,dm=smoothstep(.7,.84,e3n(vMP*2.4+9.3))*an,pm=smoothstep(.1,.22,vU)*(1.-smoothstep(.58,.7,vU))*smoothstep(.45,.8,e3n(vMP*1.6+4.1));"
          + "diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.3,.07,.4),gm*uG*.75);diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.38,.4,.43),dm*uSs*.7);"
          + "totalEmissiveRadiance+=vec3(.42,.08,.62)*gm*uG*.9+vec3(.55,.04,.04)*pm*uHc*.4+vec3(.25,.27,.3)*dm*uSs*.5;}" }, base));
      const chM = capPatch(pMat(ctx, "#ffffff", Object.assign({ U: Object.assign({ uIn: { value: ST_WALL + 0.07 }, uChC }, Ust), ns: 1.6, na: 0.5, bump: 0.6, ro: 0.7, cc: 0.12, env: 0.2, sss: 0.1, clip: [plS, plL], key: "stC", k: 1,
        fc: "diffuseColor.rgb=uChC*(.7+.5*e3f(vMP*.9));" }, base)), "c", capS, CAPC);
      const mS = new T.Mesh(gS, outM), mI = new T.Mesh(gS, inM), mC = new T.Mesh(gS, chM); mS.frustumCulled = mI.frustumCulled = mC.frustumCulled = false; g.add(mS, mI, mC); st.mC = mC;
      // дуоденум
      const dv = { vd: "attribute float aU;uniform float uIn;varying float vU;", vt: "vU=aU;transformed-=objectNormal*uIn;", fd: "varying float vU;uniform float uS,uI,uAc;" };
      const dO = capPatch(pMat(ctx, "#b9716f", Object.assign({ U: { uIn: { value: 0 } }, ns: 0.6, na: 0.34, bump: 0.3, ro: 0.48, cc: 0.6, sss: 0.3, ves: 0.45, clip: [plD], key: "duO" }, dv)), "w", capD, CAPW);
      const dI = pMat(ctx, "#c67a80", Object.assign({ U: { uIn: { value: 0.3 }, uS, uI, uAc }, ns: 3.2, na: 0.4, bump: 0.7, ro: 0.5, cc: 0.5, sss: 0.4, side: T.BackSide, clip: [plD], key: "duI",
        fc: "{float s=smoothstep(.7,.82,e3n(vMP*4.5+1.7))*(1.-smoothstep(.45,.7,vU)),ic=smoothstep(.72,.84,e3n(vMP*4.5+7.7))*smoothstep(.12,.3,vU)*(1.-smoothstep(.85,1.,vU));"
          + "diffuseColor.rgb=mix(diffuseColor.rgb,diffuseColor.rgb*vec3(1.3,.55,.55),uAc*(1.-smoothstep(.15,.55,vU)));"
          + "diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.4,.03,.15),s*uS*.7);diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.6,.15,.28),ic*uI*.7);totalEmissiveRadiance+=vec3(.3,.02,.11)*s*uS+vec3(.35,.08,.16)*ic*uI;}" }, dv));
      g.add(new T.Mesh(gD, dO), new T.Mesh(gD, dI));
      // хранопровод от кардията
      { const P = gS.attributes.position; let cx = 0, cy = 0, cz = 0, n = 0; const yT = gS.boundingBox.max.y; for (let j = 0; j < P.count; j++) { if (P.getX(j) < 0.4 && P.getY(j) > yT - 1.7) { cx += P.getX(j); cy += P.getY(j); cz += P.getZ(j); n++; } }
        if (n) { cx /= n; cy /= n; cz /= n; st.eso = V(cx - 0.6, cy + 3, cz - 0.3);
          const eM = capPatch(pMat(ctx, "#b06a66", { ns: 0.6, na: 0.3, bump: 0.3, ro: 0.5, cc: 0.55, sss: 0.3, ves: 0.3, ani: [1, 0.3, 1], clip: [plS], key: "eso" }), "w", capS, CAPW);
          const em = new T.Mesh(tube(T, [V(cx + 0.5, cy - 1.1, cz), V(cx - 0.1, cy + 0.6, cz - 0.1), V(cx - 0.6, cy + 3, cz - 0.3), V(cx - 0.8, cy + 5.5, cz - 0.8)], 0.95, 20, low ? 10 : 16), eM); g.add(em); } }
      // панкреас
      const dc = V(0, 0, 0); { let n = 0; G_DU.forEach(p => { dc.x += p[0]; dc.y += p[1]; n++; }); dc.multiplyScalar(1 / n); dc.z = zD - 0.6; }
      const ph = dc.clone().add(V(0.9, 0.5, 0)), pn = V(-0.6, -2.4, zS - 2.4), pb = V(3.4, -1.6, zS - 3.6), pt = V(8.2, 0.6, zS - 4.4);
      { const cur = new T.CatmullRomCurve3([ph, pn, pb, pt], false, "centripetal"), segs = 60, rs = low ? 14 : 20, tg = new T.TubeGeometry(cur, segs, 1, rs, false), pa = tg.attributes.position, c = V(0, 0, 0);
        const rad = u => (u < 0.2 ? 2.3 - 4 * u : 1.5 - 0.6 * (u - 0.2));
        for (let i = 0; i <= segs; i++) { const u = i / segs; cur.getPointAt(u, c); for (let j = 0; j <= rs; j++) { const kk = i * (rs + 1) + j, x = pa.getX(kk) - c.x, y = pa.getY(kk) - c.y, z = pa.getZ(kk) - c.z, lob = 1 + 0.08 * Math.sin(i * 2.3 + j * 2.9) * Math.cos(j * 1.7 - i * 1.1), r = rad(u) * lob;
          pa.setXYZ(kk, c.x + x * r, c.y + y * r * 0.8, c.z + z * r); } }
        tg.computeVertexNormals(); st.pcM = orgMat(T, COL.panc, { tint: [0.96, 0.84, 0.86], variation: 0.3, scale: 6 }, real); st.pcM.emissive = lin(T, COL.hco); st.pcM.emissiveIntensity = 0;
        g.add(new T.Mesh(merge(T, [tg, lumpy(T, 1.9, ph.x, ph.y, ph.z, 3, 1, 1.1, 0.9, 0.14, 20), lumpy(T, 0.95, pt.x, pt.y, pt.z, 5, 1, 1, 1, 0.14, 12)]), st.pcM)); }
      // пътища от геометрията
      const pS = (u, lat, dz) => { const o = axAt(aS, u, V(0, 0, 0)); return prj(o.addScaledVector(nOut(T, aS, u), lat * rAx(aS, u)), fS, dz); };
      curv(T, aS, gS); const pL = (u, off, dz) => prj(cvAt(aS, aS.lo, u, off, -1, V(0, 0, 0)), fS, dz), pG = (u, off, dz) => prj(cvAt(aS, aS.hi, u, off, 1, V(0, 0, 0)), fS, dz);
      const pD = (u, lat, dz) => { const o = axAt(aD, u, V(0, 0, 0)); return prj(o.addScaledVector(nOut(T, aD, u), lat * rAx(aD, u)), fD, dz); };
      const R0 = RNG(11);
      // H⁺
      const hP = []; for (let j = 0; j < 10; j++) { const u = 0.14 + 0.5 * R0(), sd = j % 2 ? 1 : -1, a = pS(u, sd * 0.78, -0.4 - R0() * 0.5); hP.push(mkPath(T, [a, a.clone().lerp(pS(u + 0.04, sd * 0.3, -0.6), 0.6), pS(u + 0.08, sd * 0.05, -0.7)], 16)); }
      st.fd = []; for (let j = 0; j < 60; j++) { const uu = 0.2 + 0.72 * R0(), lat = (R0() - 0.5) * 1.4, r = Math.max(0.3, rAx(aS, uu) - ST_WALL - 0.5), q = axAt(aS, uu, V(0, 0, 0)).addScaledVector(nOut(T, aS, uu), lat * r * 0.6); prj(q, fS, -0.3 - R0() * 1.1); st.fd.push([q, R0()]); }
      const sP = []; for (let j = 0; j < 6; j++) { const u = 0.74 + 0.18 * R0(), sd = j % 2 ? 1 : -1, a = pS(u, sd * 0.8, -0.5); sP.push(mkPath(T, [a, pS(u + 0.03, sd * 0.6, -0.8), pS(u - 0.03, sd * 0.7, -0.4), a], 16)); }
      // гастрин
      const vs = []; for (let j = 0; j <= 10; j++) vs.push(pG(0.86 - 0.58 * j / 10, 0.55, -0.3)); st.gV = vessel(ctx, T, g, vs, 0.22, 0, 0.22);
      const gP = [0, 1, 2].map(j => { const u0 = 0.8 + 0.05 * j; return mkPath(T, [pS(u0, 0.75, -0.5), pG(u0, -0.1, -0.45), pG(u0 - 0.04, 0.45, -0.35)].concat(vs.slice(2 + j, 10)).concat([pG(0.3 - 0.05 * j, 0.1, -0.4), pS(0.3 - 0.05 * j, 0.75, -0.5)]), 40); });
      // дуоденум
      const out = [pS(0.82, 0, -0.6), pS(0.93, 0, -0.6), pS(1, 0, -0.5)]; for (let j = 0; j <= 10; j++) out.push(pD(0.03 + 0.94 * j / 10, (j % 2 ? 0.12 : -0.12), -0.4));
      const outH = out.slice(0, 9);
      const amp = pD(0.42, -0.95, -0.4), sideP = ph.clone().sub(axAt(aD, 0.42, V(0, 0, 0))).dot(nOut(T, aD, 0.42)) > 0 ? 1 : -1;
      const secP = [0.18, 0.26, 0.34].map(u => mkPath(T, [pD(u, sideP * 0.75, -0.4), pD(u, sideP * 1.05, -0.5), pD(u + 0.05, sideP * 1.4, -0.8), ph.clone().add(V(0.3 * R0(), 0.4, 1.2))], 24));
      const cckP = [0.4, 0.5, 0.58].map((u, j) => j < 2 ? mkPath(T, [pD(u, sideP * 0.75, -0.4), pD(u, sideP * 1.1, -0.5), ph.clone().add(V(0.8, -0.6, 1.3)), pn.clone().add(V(0, 0.6, 1.6))], 26)
        : mkPath(T, [pD(u, -sideP * 0.75, -0.4), pD(u, -sideP * 1.2, -0.3), pS(0.92, 1.3, -0.3), pS(0.8, 1.15, -0.4), pS(0.72, 0.8, -0.5)], 30));
      const hcoP = [0, 1].map(j => mkPath(T, [ph.clone().add(V(0.4, 0.2 * j, 0.6)), pD(0.42, sideP * 1.25, -0.5), pD(0.42, sideP * 0.7, -0.45), pD(0.48 + 0.05 * j, 0, -0.5), pD(0.62 + 0.05 * j, -0.1, -0.5), pD(0.85, 0.1, -0.5)], 30));
      st.S = { h: stream(st.P.h, hP, Math.round(60 * k), { size: 0.17, jit: 0.1, seed: 31 }), sst: stream(st.P.sst, sP, Math.round(26 * k), { size: 0.24, jit: 0.1, seed: 32, fade: 0 }),
        gas: stream(st.P.gas, gP, Math.round(36 * k), { size: 0.26, jit: 0.04, seed: 33 }),
        chy: stream(st.P.food, [mkPath(T, out, 60)], Math.round(26 * k), { size: 0.4, jit: 0.25, seed: 35 }), hD: stream(st.P.h, [mkPath(T, outH, 40)], Math.round(40 * k), { size: 0.17, jit: 0.3, seed: 36 }),
        drop: stream(st.P.drop, [mkPath(T, out, 60)], Math.round(26 * k), { size: 0.36, jit: 0.3, seed: 37 }), sec: stream(st.P.sec, secP, Math.round(30 * k), { size: 0.24, jit: 0.05, seed: 38 }),
        cck: stream(st.P.cck, cckP, Math.round(36 * k), { size: 0.24, jit: 0.05, seed: 39 }), hco: stream(st.P.hco, hcoP, Math.round(44 * k), { size: 0.2, jit: 0.15, seed: 40 }) };
      st.L = { fund: pS(0.03, 0, 0), corp: pS(0.38, 0.4, 0), antr: pS(0.78, 0, 0), gcell: pS(0.82, 0.72, -0.4), gas: vs[5].clone(), pyl: pS(0.99, 0, 0), scell: pD(0.26, sideP * 0.72, -0.4), icell: pD(0.55, -sideP * 0.72, -0.4),
        sec: V(0, 0, 0), cck: V(0, 0, 0) }; pathAt(secP[1], 0.62, st.L.sec); pathAt(cckP[2], 0.5, st.L.cck);
      const sc = scaleBar(T, 5, "5 cm", 0.9); if (sc) { sc.position.copy(prj(V(4.5, -8.5, 0), fS, 1.5)); g.add(sc); }
      st.ready = 1;
    }).catch(e => { if (!ctx.dead) { console.error("gisec-3d stomach:", e); st.ready = -1; } });
  }
  function updStom(ctx, S, dt, t, i) {
    const st = ctx.st; if (!st || st.ready !== 1) return; const u = st.u, k = ctx.low ? 0.6 : 1, g = ctx.LV.stom.g, duo = i === 4, v = _v[2];
    // обем ∝ Vg (фундус и корпус), пилор ∝ brake (+ антрални вълни ≈3/min, ускорени)
    const pul = 0.5 + 0.5 * Math.sin(t * 1.6), open = clamp(S.brake, 0, 1) * (0.45 + 0.55 * pul);
    st.clo += (0.85 * (1 - open) - st.clo) * Math.min(1, dt * 4);
    u.Ust.uSt.value.set(0.26 * clamp((S.Vg - 60) / 600, -0.15, 1.2), st.clo, 0, 0);
    chyCol(ctx, S.pH, u.uChC.value).multiplyScalar(0.42);
    const fl = 0.1 + 0.62 * Math.pow(clamp(S.Vg / 800, 0, 1.2), 0.6); st.lv = st.yLo + fl * (st.yHi - st.yLo); st.mC.visible = S.Vg > 20;
    u.uG.value = duo ? 0 : 0.15 + 0.85 * S.nGas; u.uSs.value = duo ? 0 : S.nSst; u.uHc.value = duo ? 0 : S.nHCl;
    u.uS.value = duo ? 0.15 + 0.85 * S.nSec : 0; u.uI.value = duo ? 0.15 + 0.85 * S.nCck : 0; u.uAc.value = clamp((6.5 - S.pHd) / 2.5, 0, 1);
    if (st.pcM) st.pcM.emissiveIntensity = duo ? 0.12 * S.nHco * (0.8 + 0.2 * Math.sin(t * 3)) : 0;
    // равнините на среза (локални → световни; групата се мащабира при зуум)
    g.updateMatrixWorld(true); const M = g.matrixWorld;
    st.plS.copy(st.plS0).applyMatrix4(M); st.plD.copy(st.plD0).applyMatrix4(M); st.plL0.constant = st.lv; st.plL.copy(st.plL0).applyMatrix4(M);
    st.capS.uPn.value.copy(st.plS.normal).negate(); st.capS.uPd.value = st.plS.constant; st.capD.uPn.value.copy(st.plD.normal).negate(); st.capD.uPd.value = st.plD.constant;
    const SS = st.S;
    if (!duo) {
      runS(SS.h, (6 + 52 * S.nHCl) * k, 0.12, dt, t); runS(SS.sst, (2 + 24 * S.nSst) * k, 0.08, dt, t); runS(SS.gas, (3 + 32 * S.nGas) * k, 0.07, dt, t);
      const nf = Math.min(st.fd.length, Math.round(clamp(S.Pg / 25 + S.Fg / 40, 0, 1.2) * 50 * k));
      for (let j = 0; j < nf; j++) { const f = st.fd[j]; v.copy(f[0]); v.x += 0.12 * Math.sin(t * 0.5 + j); v.y += 0.1 * Math.cos(t * 0.4 + j * 1.3);
        if (v.y < st.lv - 0.2) { _v.e.set(j, j * 1.7 + t * 0.1, 0); _q[1].setFromEuler(_v.e); put(st.P.food, v, 0.5 + 0.4 * f[1], _q[1]); } }
    } else {
      runS(SS.chy, (3 + 22 * S.nGE) * k, 0.05 * (0.5 + open), dt, t); runS(SS.hD, (3 + 36 * S.nJac) * k, 0.06 * (0.5 + open), dt, t); runS(SS.drop, (2 + 22 * S.nJfat) * k, 0.05 * (0.5 + open), dt, t);
      runS(SS.sec, (2 + 26 * S.nSec) * k, 0.07, dt, t); runS(SS.cck, (2 + 32 * S.nCck) * k, 0.06, dt, t); runS(SS.hco, (3 + 40 * S.nHco) * k, 0.05 + 0.08 * S.nQpj, dt, t);
    }
    Object.keys(st.P).forEach(kk => endP(st.P[kk]));
  }
  // НИВО 3: ОКСИНТИЧНИ ЖЛЕЗИ (1 ед. = 10 µm; надлъжен разрез)
  // клетките са клинове около лумена
  const GRL = 0.5, GX = 8.2;
  function glandCells(T, ox, R, sink, main, seg) {
    const B = [-8.6, -6.93, -5.26, -3.6, -1.35, 0.9, 2.73, 4.56, 6.4, 8.0, 9.6], TY = ["chief", "chief", "chief", "mix", "mix", "par", "par", "par", "neck", "neck"], rows = [];
    for (let k = 1; k < B.length - 1; k++) B[k] += (R() - 0.5) * 0.4;
    TY.forEach((ty, k) => rows.push([B[k], B[k + 1], ty === "par" ? 3 + (R() < 0.5 ? 1 : 0) : ty === "mix" ? 4 + (R() < 0.5 ? 1 : 0) : ty === "chief" ? 5 + (R() < 0.4 ? 1 : 0) : 6, ty, (ty === "par" ? 3.0 : ty === "mix" ? 2.9 : ty === "chief" ? 2.6 : 2.5) + (R() - 0.5) * 0.5, ty === "par" ? 0.32 : ty === "mix" ? 0.2 : 0.08]));
    rows.reverse();
    const BAS = main ? { "3:1": "ecl", "4:0": "ecl", "5:1": "d", "6:0": "ecl" } : { "3:0": "ecl", "6:1": "ecl" };
    rows.forEach((rw, ri) => {
      const [y0, y1, n, ty, ro, bl] = rw, w = PI / n, off = ri % 2 ? w / 2 : 0, cuts = [PI];
      for (let a = PI + (off || w); a < 2 * PI - 0.05; a += w) cuts.push(a); cuts.push(2 * PI);
      for (let c = 0; c < cuts.length - 1; c++) {
        const a0 = cuts[c], a1 = cuts[c + 1], edge = c === 0 ? 0 : c === cuts.length - 2 ? 1 : -1, t0 = ty === "mix" ? (c % 2 ? "chief" : "par") : ty, bk = BAS[ri + ":" + edge];
        const r1 = bk ? ro - 0.95 : ro, seed = R() * 9 + 1, yy0 = y0 + 0.03, yy1 = y1 - 0.03;
        const ym = (yy0 + yy1) / 2, hh = (yy1 - yy0) / 2, tp = (ri % 2 ? -1 : 1) * (t0 === "par" ? 0.3 : 0.2), rr = r1 - GRL;
        sink(t0, cellG(T, (u, v, w2, o) => { cylW(a0 + 0.012, a1 - 0.012, yy0, yy1, GRL + 0.05, r1)(u, v, w2, o); const wr = (Math.hypot(o[0], o[2]) - GRL) / rr * 2 - 1; o[1] = ym + v * hh * (1 + tp * clamp(wr, -1, 1.3)); o[0] += ox; }, seed, t0 === "par" ? 0.5 : 0.38, bk ? 0.05 : bl, seg), edge, { a0, a1, y: ym, r0: GRL, r1, ox, ri });
        if (bk) sink(bk, cellG(T, (u, v, w2, o) => { cylW(a0 + 0.02, edge ? a1 : a0 + (a1 - a0) * 0.9, y0 + 0.25, y1 - 0.25, r1 + 0.03, ro + 0.05)(u, v, w2, o); o[1] = ym + v * (hh - 0.22) * (1 + tp); o[0] += ox; }, seed + 3, 0.45, 0.12, 12), edge, { a0, a1, y: ym, r0: r1, r1: ro, ox, ri });
      }
    });
    // основа
    [[0, 0.75, 2], [0.75, PI / 2, 5]].forEach(([q0, q1, n]) => { for (let c = 0; c < n; c++) { const a0 = PI + c * PI / n, a1 = a0 + PI / n;
      sink("chief", cellG(T, (u, v, w2, o) => { const a = (a0 + a1) / 2 + u * (a1 - a0) / 2 * 0.97, q = (q0 + q1) / 2 + v * (q1 - q0) / 2 * 0.96, r = (GRL + 2.6) / 2 + w2 * (2.6 - GRL) / 2, s = Math.sin(q);
        o[0] = ox + r * s * Math.cos(a); o[1] = -8.6 - r * Math.cos(q); o[2] = r * s * Math.sin(a); }, R() * 9, 0.4, 0.1, 12), c === 0 ? 0 : c === n - 1 ? 1 : -1, { a0, a1, y: -8.6 - 1.3 * Math.cos((q0 + q1) / 2), r0: GRL, r1: 2.6, ox, ri: 10 }); } });
    for (let c = 0; c < 6; c++) { const a0 = PI + c * PI / 6, a1 = a0 + PI / 6;
      sink("neck", cellG(T, (u, v, w2, o) => { const a = (a0 + a1) / 2 + u * (a1 - a0) / 2 * 0.97, fv = (v + 1) / 2, r0 = GRL + 1.2 * fv * fv, r1 = 2.5 + 0.9 * fv, r = (r0 + r1) / 2 + w2 * (r1 - r0) / 2;
        o[0] = ox + r * Math.cos(a); o[1] = 9.63 + fv * 1.5; o[2] = r * Math.sin(a); }, R() * 9, 0.38, 0.05, 12), c === 0 ? 0 : c === 5 ? 1 : -1, { a0, a1, y: 10.4, r0: GRL + 0.6, r1: 2.9, ox, ri: 11 }); }
  }
  function buildGland(ctx, T, G) {
    const g = lvl(ctx, G, "gland"), real = ctx.real, lo = ctx.low, V = (x, y, z) => new T.Vector3(x, y, z);
    const TC = { par: 0xb0606f, chief: 0x6a3a66, neck: 0x9a7088, ecl: 0xa8507a, d: 0x7a6e7c }, GE = { par: [], chief: [], neck: [], ecl: [], d: [] }, nuc = [], zy = [], A = ctx.gA = { par: null, chief: null, ecl: [], d: null };
    const offs = [0, -GX, GX];
    offs.forEach((ox, gi) => { const R = RNG(17 + gi * 11);
      glandCells(T, ox, R, (ty, geo, edge, inf) => {
        const c = lin(T, TC[ty]).multiplyScalar(0.86 + 0.26 * R()), p = geo.attributes.position, cc = new Float32Array(p.count * 3); for (let i = 0; i < p.count; i++) { cc[3 * i] = c.r; cc[3 * i + 1] = c.g; cc[3 * i + 2] = c.b; } geo.setAttribute("color", new T.BufferAttribute(cc, 3));
        GE[ty].push(geo); if (edge < 0) return;
        // срезът
        const sx = edge ? 1 : -1, rn = ty === "par" ? (inf.r0 + inf.r1) / 2 : ty === "ecl" || ty === "d" ? (inf.r0 + inf.r1) / 2 : inf.r0 + 0.72 * (inf.r1 - inf.r0), x = ox + sx * rn;
        nuc.push([x, inf.y + (R() - 0.5) * 0.3, 0.02, ty === "par" ? 0.42 : ty === "chief" ? 0.3 : 0.25]);
        if (ty === "chief") for (let q = 0; q < (lo ? 4 : 7); q++) zy.push([ox + sx * (GRL + 0.25 + 0.8 * R()), inf.y + (R() - 0.5) * 0.9, 0.03, 0.08 + 0.03 * R()]);
        if (gi === 0) { const P0 = V(x, inf.y, 0.05);
          if (ty === "par" && !A.par && edge === 0 && inf.ri === 3) A.par = P0; if (ty === "chief" && !A.chief && edge === 1 && inf.ri === 8) A.chief = P0;
          if (ty === "ecl") A.ecl.push(P0); if (ty === "d") A.d = P0; }
      }, gi === 0, lo ? 10 : 14);
    });
    const gt = grainTex(T, "#d0bcc4", 43, [1.2, 1.2], 3400), cm = (o) => physMat(T, 0xffffff, Object.assign({ vertexColors: true, map: gt, roughness: 0.72, clearcoat: real ? 0.25 : 0, clearcoatRoughness: 0.45 }, o), real);
    ctx.gM = { par: cm({ emissive: lin(T, COL.h), emissiveIntensity: 0 }), chief: cm({ emissive: lin(T, COL.chief), emissiveIntensity: 0.03 }), neck: cm({}), ecl: cm({ emissive: lin(T, COL.his), emissiveIntensity: 0 }), d: cm({ emissive: lin(T, COL.sst), emissiveIntensity: 0 }) };
    Object.keys(GE).forEach(k => { if (GE[k].length) g.add(new T.Mesh(merge(T, GE[k]), ctx.gM[k])); });
    flatDots(ctx, T, g, nuc, 0x4a3050, 0.25); flatDots(ctx, T, g, zy, COL.chief, 0.5, physMat(T, 0xffffff, { roughness: 0.4, clearcoat: real ? 0.4 : 0, emissive: lin(T, COL.chief), emissiveIntensity: 0.2 }, real));
    // ламина проприа (строма) зад жлезите
    const bp = new T.Mesh(new T.PlaneGeometry(80, 80), physMat(T, 0x8a6a78, { map: fibTex(T, "#4a2a38", 44, [5, 5]), roughness: 0.9, clearcoat: 0 }, real)); bp.position.set(0, 0, -3.9); g.add(bp);
    // капиляр вдясно (с еритроцити), нерв вляво (варикозности с ACh)
    const cx = 3.0 + (GX - 6) / 2, cp = []; for (let j = 0; j <= 12; j++) { const y = -11.5 + j * 1.9; cp.push([cx + 0.18 * Math.sin(y * 0.7), y, -0.3]); }
    ctx.gVes = [vessel(ctx, T, g, cp, 0.38, lo ? 7 : 11, 0.2)];
    const nx = -cx, np = []; for (let j = 0; j <= 10; j++) { const y = -11 + j * 2.2; np.push(V(nx + 0.12 * Math.sin(y), y, 0.05)); }
    const vk = [4.2, 0.4, -2.6].map(y => V(nx + 0.12 * Math.sin(y), y, 0.05));
    g.add(new T.Mesh(merge(T, [tube(T, np, 0.08, 60, 6)].concat(vk.map(p => lumpy(T, 0.2, p.x, p.y, p.z, 2, 1, 1.4, 1, 0.1, 10)))), physMat(T, COL.nrv, { roughness: 0.55, emissive: lin(T, COL.ach), emissiveIntensity: 0.05 }, real)));
    // пътища (в равнината на среза, пред срязаните клетки)
    const z = 0.16, ecl = A.ecl, eR = ecl.filter(p => p.x > 0), eL = ecl.filter(p => p.x < 0), Pr = (x, y) => V(x, y, z);
    const capAt = y => V(cx + 0.18 * Math.sin(y * 0.7), y, z);
    const gasP = [].concat(eR.map(e => mkPath(T, [capAt(e.y + 0.6), Pr(cx - 0.5, e.y + 0.3), Pr(e.x + 0.2, e.y)], 12)), [5.4, 1.8, -0.4, -2.0].map(y => mkPath(T, [capAt(y + 0.5), Pr(cx - 0.55, y + 0.2), Pr(2.6, y), Pr(2.2, y - 0.2)], 12)));
    const hisP = []; ecl.forEach(e => { const s = e.x > 0 ? 1 : -1; [1.8, -1.6, 3.3].forEach(dy => hisP.push(mkPath(T, [Pr(e.x, e.y), Pr(e.x + 0.15 * s, e.y + dy * 0.5), Pr(s * 1.6, e.y + dy)], 14))); });
    const achP = []; vk.forEach(p => { [0.9, -0.8].forEach(dy => achP.push(mkPath(T, [Pr(p.x + 0.2, p.y), Pr(p.x + 0.7, p.y + dy * 0.5), Pr(-1.9, p.y + dy)], 12))); }); eL.forEach(e => achP.push(mkPath(T, [Pr(vk[1].x + 0.2, vk[1].y), Pr(e.x - 0.3, (vk[1].y + e.y) / 2), Pr(e.x, e.y)], 12)));
    const dC = A.d || V(2.4, -2.5, z), sstP = eR.map(e => mkPath(T, [Pr(dC.x, dC.y), Pr(dC.x + 0.25, (dC.y + e.y) / 2), Pr(e.x, e.y - 0.2)], 16)).concat([mkPath(T, [Pr(dC.x, dC.y), Pr(1.8, dC.y + 1.2), Pr(1.4, dC.y + 2.3)], 12)]);
    const hP = []; [6.0, 4.6, 3.6, 2.0, 1.2, 0.0, -1.0, 5.2].forEach((y, j) => { const s = j % 2 ? 1 : -1; hP.push(mkPath(T, [Pr(s * (GRL + 0.45), y), Pr(s * 0.2, y + 0.4), Pr(0, y + 2.2), Pr(0, 11.4)], 30)); });
    const pgP = [-7.6, -6.2, -4.8, -3.0].map((y, j) => { const s = j % 2 ? 1 : -1; return mkPath(T, [Pr(s * (GRL + 0.35), y), Pr(s * 0.15, y + 0.5), Pr(0, y + 2.5), Pr(0, 11.4)], 30); });
    const k = lo ? 0.6 : 1, pm = (h, e) => pmat(T, h, { emissiveIntensity: e || 0.3 });
    ctx.gp = { rbc: pool(T, g, molGeo(T, "rbc"), rbcMat(T, real), 14, 1), gas: pool(T, g, molGeo(T, "pep"), pm(COL.gas), 50, 5), his: pool(T, g, molGeo(T, "his"), pm(COL.his, 0.35), 60, 5),
      ach: pool(T, g, molGeo(T, "ach"), pm(COL.ach, 0.4), 40, 5), sst: pool(T, g, molGeo(T, "pep"), pm(COL.sst), 30, 5), h: pool(T, g, sph(T, 0.4, 0, 0, 0, 8), pm(COL.h, 0.45), 70, 5),
      pg: pool(T, g, sph(T, 0.4, 0, 0, 0, 8), physMat(T, COL.chief, { roughness: 0.4, emissive: lin(T, COL.chief), emissiveIntensity: 0.3 }, real), 30, 5) };
    const P = ctx.gp;
    ctx.gS = { gas: stream(P.gas, gasP, Math.round(40 * k), { size: 0.26, jit: 0.08, seed: 51 }), his: stream(P.his, hisP, Math.round(56 * k), { size: 0.3, jit: 0.1, seed: 52 }),
      ach: stream(P.ach, achP, Math.round(34 * k), { size: 0.26, jit: 0.06, seed: 53 }), sst: stream(P.sst, sstP, Math.round(26 * k), { size: 0.26, jit: 0.06, seed: 54 }),
      h: stream(P.h, hP, Math.round(64 * k), { size: 0.17, jit: 0.1, seed: 55 }), pg: stream(P.pg, pgP, Math.round(26 * k), { size: 0.14, jit: 0.06, seed: 56 }) };
    ctx.gAcc = 0; A.cap = capAt(-6.5).add(V(0.3, 0, 0)); A.nrv = vk[0];
    const sc = scaleBar(T, 5, "50 µm", 0.55); if (sc) { sc.position.set(-11.8, -12.2, 0.4); g.add(sc); }
  }
  function updGland(ctx, S, dt, t) {
    const k = ctx.low ? 0.6 : 1, P = ctx.gp, G = ctx.gS; ctx.gAcc += dt * 0.05;
    runRBC(P.rbc, ctx.gVes, ctx.gAcc, 0.36);
    runS(G.gas, (2 + 34 * S.nGas) * k, 0.12, dt, t); runS(G.his, (3 + 50 * S.nHis) * k, 0.12, dt, t); runS(G.ach, (2 + 30 * S.nAchM) * k, 0.16, dt, t);
    runS(G.sst, (1 + 24 * S.nSst) * k, 0.1, dt, t); runS(G.h, (4 + 58 * S.nHCl) * k, 0.07, dt, t); runS(G.pg, (2 + 20 * S.nAchM) * k, 0.05, dt, t);
    const pul = 0.8 + 0.2 * Math.sin(t * 3);
    ctx.gM.par.emissiveIntensity = 0.03 + 0.3 * S.nHCl * pul; ctx.gM.ecl.emissiveIntensity = 0.05 + 0.5 * S.nHis * pul; ctx.gM.d.emissiveIntensity = 0.03 + 0.5 * S.nSst * pul;
    Object.keys(P).forEach(kk => endP(P[kk]));
  }
  // НИВО 4: ПАРИЕТАЛНА КЛЕТКА (1 ед. = 1 µm; белтъците са уголемени)
  const PAX = 12, PAY = 10, PAZ = 8;
  // тръба с атрибут aC
  function tubeC(T, pts, r, seg, rs) { const cur = new T.CatmullRomCurve3(pts, false, "centripetal"), g = new T.TubeGeometry(cur, seg, r, rs, false), n = g.attributes.position.count, aC = new Float32Array(n * 3), c = new T.Vector3();
    for (let i = 0; i <= seg; i++) { cur.getPointAt(i / seg, c); for (let j = 0; j <= rs; j++) { const k = i * (rs + 1) + j; aC[3 * k] = c.x; aC[3 * k + 1] = c.y; aC[3 * k + 2] = c.z; } } g.setAttribute("aC", new T.BufferAttribute(aC, 3)); return { g, cur }; }
  function buildPar(ctx, T, G) {
    const g = lvl(ctx, G, "par"), real = ctx.real, lo = ctx.low, R = RNG(61), V = (x, y, z) => new T.Vector3(x, y, z);
    const cg = new T.SphereGeometry(1, 48, 32, PI, PI); cg.scale(PAX, PAY, PAZ);
    g.add(new T.Mesh(cg, physMat(T, 0xa08890, { map: grainTex(T, "#7d4656", 8, [3, 3], 3200), roughness: 0.7, clearcoat: 0, side: T.BackSide }, real)));
    const mem = []; for (let s = 0; s <= 120; s++) { const a = s / 120 * PI * 2; mem.push(V(PAX * Math.cos(a), PAY * Math.sin(a), 0.05)); }
    g.add(new T.Mesh(new T.TubeGeometry(new T.CatmullRomCurve3(mem, true), 200, 0.2, 10, true), physMat(T, COL.mem, { roughness: 0.45 }, real)));
    const NC = [0, -4.4, -1.8], ng = new T.SphereGeometry(3, 36, 24, PI, PI); ng.scale(1.1, 0.9, 0.9); ng.translate(NC[0], NC[1], NC[2]);
    g.add(new T.Mesh(ng, physMat(T, 0xffffff, { map: grainTex(T, "#4a3050", 9, [2, 2], 1800), roughness: 0.65, side: T.DoubleSide }, real)));
    // интрацелуларен каналикул
    const BR = [[[0, PAY + 1.4], [0, PAY - 1], [0, 6.4], [0, 4.6]], [[0, 4.6], [-2.6, 3.7], [-5.6, 2.4], [-7.7, -0.2], [-8.4, -3.2]], [[0, 4.6], [2.6, 3.7], [5.6, 2.4], [7.7, -0.2], [8.4, -3.2]], [[-5.6, 2.4], [-6.2, 5.0], [-5.2, 7.2]], [[5.6, 2.4], [6.2, 5.0], [5.2, 7.2]]];
    const U = ctx.pU = { uK: { value: 1 } }, cm = physMat(T, COL.mem, { transparent: true, opacity: 0.5, depthWrite: false, side: T.DoubleSide, roughness: 0.4, emissive: lin(T, COL.h), emissiveIntensity: 0 }, real);
    cm.onBeforeCompile = sh => { sh.uniforms.uK = U.uK; sh.vertexShader = sh.vertexShader.replace("#include <common>", "#include <common>\nattribute vec3 aC;uniform float uK;").replace("#include <begin_vertex>", "#include <begin_vertex>\ntransformed=aC+(transformed-aC)*uK;"); }; ctx.pCM = cm;
    const curs = BR.map((b, j) => { const t = tubeC(T, b.map(p => V(p[0], p[1], -0.8)), j ? 0.85 : 1.1, 40, lo ? 8 : 12); const m = new T.Mesh(t.g, cm); m.renderOrder = 4; g.add(m); return t.cur; });
    // митохондрии (≈35 % обема на париеталната клетка)
    const lg = []; for (let s = 0; s <= 12; s++) { const a = s / 12 * PI; lg.push(new T.Vector2(0.55 * Math.sin(a), -1.1 * Math.cos(a))); }
    const MI = []; for (let tr = 0; MI.length < (lo ? 14 : 22) && tr < 4000; tr++) { const x = (R() * 2 - 1) * PAX * 0.85, y = (R() * 2 - 1) * PAY * 0.85, z = -1.2 - R() * 4; if (x * x / (PAX * PAX) + y * y / (PAY * PAY) + z * z / (PAZ * PAZ) > 0.75) continue;
      if (Math.hypot(x - NC[0], (y - NC[1]) / 0.9) < 3.8 || curs.some(c => { for (let q = 0; q <= 10; q++) { const p = c.getPointAt(q / 10); if (Math.hypot(p.x - x, p.y - y) < 1.9) return true; } return false; })) continue; MI.push([x, y, z, R() * 3]); }
    ctx.mitM = physMat(T, 0x7a3444, { roughness: 0.55, emissive: lin(T, COL.h), emissiveIntensity: 0.03 }, real);
    const mm = new T.InstancedMesh(new T.LatheGeometry(lg, 14), ctx.mitM, MI.length); MI.forEach((p, i) => { _v.e.set(0.4, 0.2, p[3]); _q[0].setFromEuler(_v.e); _v.s.setScalar(1); _m[0].compose(_v[0].set(p[0], p[1], p[2]), _q[0], _v.s); mm.setMatrixAt(i, _m[0]); }); g.add(mm);
    // слотове по каналикула (n → към лумена на каналикула = извънклетъчно)
    const cs = (c, u, side) => { const p = c.getPointAt(u), t = c.getTangentAt(u), s = V(-t.y, t.x, 0).normalize().multiplyScalar(side), r = c === curs[0] ? 1.1 : 0.85; if (side === 0) s.set(0, 0, 1); return slot(T, p.clone().addScaledVector(s, r), s.clone().negate()); };
    const pS = []; for (let j = 0; j < (lo ? 18 : 30); j++) { const b = 1 + (j % 4), u = 0.15 + 0.75 * R(), sd = [1, -1, 0][j % 3]; pS.push(cs(curs[b], u, sd)); }
    const kS = [cs(curs[1], 0.35, -1), cs(curs[2], 0.55, 1), cs(curs[0], 0.6, 1)], cS = [cs(curs[1], 0.62, 1), cs(curs[2], 0.3, -1), cs(curs[0], 0.4, -1)];
    ctx.pumpM = protInst(ctx, T, g, pS, COL.h, 1.5, "m/mol/cm_nka_x.txt", { mem: true, seed: 3, sx: 0.9, sy: 1.2, em: 0.15, ro: 5 });
    protInst(ctx, T, g, kS, COL.k, 1.3, "m/mol/cm_kcnq1_x.txt", { mem: true, seed: 4, em: 0.15, ro: 5 }); protInst(ctx, T, g, cS, COL.cl, 1.3, "m/mol/chan_all.txt", { mem: true, seed: 5, em: 0.15, ro: 5 });
    // базолатерално: AE2, H₂, M₃, CCK₂ (+ G белтък), карбоанхидраза в цитозола
    const bA = a => slot(T, [PAX * Math.cos(a), PAY * Math.sin(a), -0.3], [Math.cos(a) / PAX, Math.sin(a) / PAY, 0]);
    const aS = [-0.62, -0.5, -0.38].map(f => bA(f * PI)), hS = [bA(-0.86 * PI), bA(-0.14 * PI)], mS = [bA(-0.76 * PI)], gS = [bA(-0.24 * PI)];
    protInst(ctx, T, g, aS, COL.hco, 1.0, "m/mol/chan_all.txt", { mem: true, seed: 6, em: 0.15 });
    [[hS, COL.his], [mS, COL.ach], [gS, COL.gas]].forEach(([s, c], j) => protInst(ctx, T, g, s, c, 1.5, GPCR, { mem: true, seed: 7 + j, sy: 1.4, em: 0.15, dy: -0.2 }));
    const caP = [V(-2.2, -7.2, -0.9), V(2.4, -7.3, -0.9)]; protInst(ctx, T, g, caP.map(p => slot(T, p, [0, 1, 0])), COL.hco, 0.9, "m/mol/enz_all.txt", { seed: 9, em: 0.1 });
    // капиляр под клетката
    ctx.pVes = [vessel(ctx, T, g, [[-18, -PAY - 3.6, -2.4], [-6, -PAY - 3.2, -2.0], [6, -PAY - 3.3, -2.0], [18, -PAY - 3.8, -2.4]], 2.6, lo ? 5 : 8, 0.14)];
    // тубуловезикули
    const NV = lo ? 28 : 46; ctx.tv = [];
    for (let tr = 0; ctx.tv.length < NV && tr < 5000; tr++) { const x = (R() * 2 - 1) * PAX * 0.8, y = -2 + R() * (PAY + 1), z = -0.5 - R() * 2.5; if (x * x / (PAX * PAX) + y * y / (PAY * PAY) > 0.7 || Math.hypot(x - NC[0], y - NC[1]) < 3.6) continue;
      const tg = pS[ctx.tv.length % pS.length].p.clone(); if (Math.hypot(tg.x - x, tg.y - y) < 1.4) continue; ctx.tv.push({ h: V(x, y, z), tg, ph: R(), r: R() * 3 }); }
    ctx.tvP = pool(T, g, (() => { const l2 = []; for (let s = 0; s <= 10; s++) { const a = s / 10 * PI; l2.push(new T.Vector2(0.26 * Math.sin(a), -0.55 * Math.cos(a))); } return new T.LatheGeometry(l2, 10); })(), physMat(T, COL.mem, { roughness: 0.4, emissive: lin(T, COL.h), emissiveIntensity: 0.25 }, real), NV + 4, 3);
    ctx.pS = pS; ctx.drP = pool(T, g, sph(T, 0.32, 0, 0, 0, 10), physMat(T, COL.sst, { roughness: 0.5 }, real), 36, 6); ctx.hS = hS; ctx.mS = mS;
    // пътища
    const exit = j => { const b = 1 + (j % 4), out = [curs[b].getPointAt(0.1)]; if (b > 2) out.push(curs[b === 3 ? 1 : 2].getPointAt(0.45)); out.push(V(0, 4.6, -0.8), V(0, 7.5, -0.8), V(0, PAY + 2.5, -0.6)); return out; };
    const hP = pS.map((s, j) => mkPath(T, [s.p.clone().addScaledVector(s.n, -1.8), s.p, s.p.clone().addScaledVector(s.n, 0.6)].concat(exit(j)), 40));
    const kP = pS.slice(0, 8).map((s, j) => { const c = kS[j % 3]; return mkPath(T, [s.p.clone().addScaledVector(s.n, 0.6), s.p, s.p.clone().addScaledVector(s.n, -1.3), c.p.clone().addScaledVector(c.n, -1.3), c.p, c.p.clone().addScaledVector(c.n, 0.7)], 30); });
    const blood = (x) => V(x, -PAY - 3.3, -1.2);
    const clP = []; aS.forEach((a, j) => { const c = cS[j % 3]; clP.push(mkPath(T, [blood(a.p.x - 1), a.p.clone().addScaledVector(a.n, 0.8), a.p, a.p.clone().addScaledVector(a.n, -1.5), c.p.clone().addScaledVector(c.n, -1.4), c.p, c.p.clone().addScaledVector(c.n, 0.7)], 36)); });
    const hcoP = []; aS.forEach((a, j) => { const c = caP[j % 2]; hcoP.push(mkPath(T, [c.clone().add(V(0, 0.6, 0.6)), a.p.clone().addScaledVector(a.n, -1.2), a.p, a.p.clone().addScaledVector(a.n, 1.0), blood(a.p.x + 1.5 * (j - 1)), blood(a.p.x + 6 + 2 * j)], 30)); });
    const lig = (s, from) => s.map(x => mkPath(T, [from, x.p.clone().addScaledVector(x.n, 2.4).add(V(0, 0, 0.4)), x.p.clone().addScaledVector(x.n, 0.9)], 16));
    const k = lo ? 0.6 : 1, pm = (h, e) => pmat(T, h, { emissiveIntensity: e || 0.3 });
    ctx.ppP = { rbc: pool(T, g, molGeo(T, "rbc"), rbcMat(T, real), 10, 1), h: pool(T, g, sph(T, 0.4, 0, 0, 0, 8), pm(COL.h, 0.45), 80, 6), k: pool(T, g, sph(T, 0.4, 0, 0, 0, 10), pm(COL.k), 40, 6),
      cl: pool(T, g, sph(T, 0.4, 0, 0, 0, 10), pm(COL.cl), 40, 6), hco: pool(T, g, molGeo(T, "hco"), pm(COL.hco), 40, 6), his: pool(T, g, molGeo(T, "his"), pm(COL.his, 0.35), 20, 6),
      ach: pool(T, g, molGeo(T, "ach"), pm(COL.ach, 0.4), 16, 6), gas: pool(T, g, molGeo(T, "pep"), pm(COL.gas), 16, 6) };
    const P = ctx.ppP;
    ctx.ppS = { h: stream(P.h, hP, Math.round(80 * k), { size: 0.34, jit: 0.15, seed: 71 }), k: stream(P.k, kP, Math.round(36 * k), { size: 0.44, jit: 0.1, seed: 72 }), cl: stream(P.cl, clP, Math.round(36 * k), { size: 0.46, jit: 0.15, seed: 73 }),
      hco: stream(P.hco, hcoP, Math.round(36 * k), { size: 0.42, jit: 0.15, seed: 74 }), his: stream(P.his, lig(hS, V(-14, -PAY - 2, -0.5)), Math.round(18 * k), { size: 0.5, jit: 0.3, seed: 75 }),
      ach: stream(P.ach, lig(mS, V(-16, -6, 0.5)), Math.round(14 * k), { size: 0.5, jit: 0.3, seed: 76 }), gas: stream(P.gas, lig(gS, V(13, -PAY - 2.5, -0.5)), Math.round(14 * k), { size: 0.5, jit: 0.3, seed: 77 }) };
    ctx.pAcc = 0;
    const sc = scaleBar(T, 5, "5 µm", 0.7); if (sc) { sc.position.set(-15.5, 8.5, 1); g.add(sc); }
    ctx.pA = { canal: curs[0].getPointAt(0.25).add(V(1.6, 0, 1.2)), pump: (pS.find(q => q.p.x > 3 && q.p.y < 2) || pS[0]).p.clone().add(V(0.6, -0.4, 1.4)), clch: cS[0].p.clone().add(V(0, 0, 1.2)), ae2: aS[1].p.clone().addScaledVector(aS[1].n, 1.2).setZ(0.8), blood: V(9, -PAY - 3.4, 0.8) };
  }
  function updPar(ctx, S, dt, t) {
    const k = ctx.low ? 0.6 : 1, P = ctx.ppP, Q = ctx.ppS, v = _v[2], fus = clamp(S.fus, 0, 1), NP = ctx.pS.length, nP = Math.max(1, Math.round(NP * fus)); ctx.pAcc += dt * 0.05;
    runRBC(P.rbc, ctx.pVes, ctx.pAcc, 3.2);
    ctx.pumpM.count = nP; ctx.pU.uK.value = 0.55 + 0.6 * fus; ctx.pCM.emissiveIntensity = 0.05 + 0.25 * S.nHCl;
    ctx.pumpM.material.emissiveIntensity = 0.06 + 0.4 * clamp(S.pumps / Math.max(0.05, fus), 0, 1) * S.nHCl; ctx.mitM.emissiveIntensity = 0.02 + 0.12 * S.nHCl;
    runS(Q.h, (3 + 74 * S.nHCl) * k, 0.06, dt, t, nP); runS(Q.k, (2 + 34 * S.nHCl) * k, 0.07, dt, t, Math.min(8, nP)); runS(Q.cl, (2 + 34 * S.nHCl) * k, 0.06, dt, t);
    runS(Q.hco, (2 + 34 * clamp(S.tide / 16, 0, 1.3)) * k, 0.06, dt, t); runS(Q.his, (2 + 16 * S.nHis) * k, 0.1, dt, t); runS(Q.ach, (2 + 12 * S.nAchM) * k, 0.1, dt, t); runS(Q.gas, (2 + 12 * S.nGas) * k, 0.1, dt, t);
    // тубуловезикули
    const rate = (0.04 + 0.4 * clamp(S.act, 0, 1));
    ctx.tv.forEach((q, j) => { const thr = j / ctx.tv.length; if (thr < fus * 0.9) return; q.ph += dt * rate * (0.7 + 0.6 * ((j * 0.37) % 1)); if (q.ph >= 1) q.ph -= 1;
      const u = j % 3 === 0 ? q.ph : 0, w = sm(u / 0.8); v.copy(q.h).lerp(q.tg, w); v.x += 0.08 * Math.sin(t + j); v.y += 0.08 * Math.cos(t * 0.8 + j);
      _v.e.set(q.r, q.r * 0.7, q.r * 1.3); _q[1].setFromEuler(_v.e); put(ctx.tvP, v, u > 0.8 ? 1 - (u - 0.8) / 0.2 : 1, _q[1]); });
    // лекарства
    const p = S.p || {}, dr = (s, f) => { if (f > 0.01) put(ctx.drP, v.copy(s.p).addScaledVector(s.n, 0.75), 1, null); };
    const nB = Math.round(nP * clamp((p.ppi || 0) / 100, 0, 1)); for (let j = 0; j < nB; j++) dr(ctx.pS[j], 1);
    ctx.hS.forEach(s => dr(s, (p.h2b || 0) / 100)); ctx.mS.forEach(s => dr(s, (p.atr || 0) / 100));
    Object.keys(P).forEach(kk => endP(P[kk])); endP(ctx.tvP); endP(ctx.drP);
  }
  // НИВО 5
  const AC = [-5.5, 0.8, 0], ARo = 4.4, ARl = 0.45, DX1 = 13;
  function buildPanc(ctx, T, G) {
    const g = lvl(ctx, G, "panc"), real = ctx.real, lo = ctx.low, R = RNG(81), V = (x, y, z) => new T.Vector3(x, y, z), cy = AC[1];
    const PG = { ac: [], du: [] }, nuc = [], zy = [], gap = 0.42;
    // ацинарни клетки
    [[0, 0.55, 3, 0], [0.55, 1.05, 6, gap], [1.05, PI / 2, 9, gap]].forEach(([q0, q1, n, gp], ri) => { const w = (2 * PI - 2 * gp) / n;
      for (let c = 0; c < n; c++) { const a0 = gp + c * w + (ri === 0 ? c * 0.2 : 0), a1 = a0 + w;
        PG.ac.push(cellG(T, sphW(AC, a0 + 0.01, a1 - 0.01, q0 + 0.01, q1 - (ri === 2 ? 0 : 0.01), ARl + 0.05, ARo), R() * 9, 0.42, 0.16, 14, lin(T, 0x9a5a78).multiplyScalar(0.85 + 0.3 * R())));
        if (ri === 2) { const am = (a0 + a1) / 2, ca = Math.cos(am), sa = Math.sin(am), rn = ARl + 0.78 * (ARo - ARl);
          nuc.push([AC[0] + rn * ca, AC[1] + rn * sa, 0.02, 0.42]);
          for (let q = 0; q < (lo ? 5 : 9); q++) { const rr = ARl + 0.3 + 1.6 * R(), aa = am + (R() - 0.5) * w * (0.75 - 0.2 * rr / 2); zy.push([AC[0] + rr * Math.cos(aa), AC[1] + rr * Math.sin(aa), 0.04, 0.15 + 0.06 * R()]); } } } });
    // каналче: кубични клетки около оста x (горният и долният ред са срязани)
    const dX0 = AC[0] + 0.4, dS = 8, dL = (DX1 - dX0) / dS, rA = f => [0.36 + 0.36 * f, 1.3 + 0.5 * f], CF = [], SR = [];
    for (let s = 0; s < dS; s++) { const x0 = dX0 + s * dL, f = (s + 0.5) / dS, [r0, r1] = rA(f), n = 3; if (x0 + dL < AC[0] + ARo - 0.6) continue;
      for (let c = 0; c < n; c++) { const a0 = PI + c * PI / n, a1 = a0 + PI / n;
        PG.du.push(cellG(T, cylX(a0 + 0.01, a1 - 0.01, x0 + 0.04, x0 + dL - 0.04, r0 + 0.04, r1, cy), R() * 9, 0.4, 0.08, 12, lin(T, 0xa77d92).multiplyScalar(0.85 + 0.3 * R())));
        if (c !== 1) nuc.push([x0 + dL / 2, cy + (c ? 1 : -1) * (r0 + r1) / 2, 0.02, 0.3]); }
      if (s % 2 === 0) { const xm = x0 + dL / 2; CF.push(slot(T, [xm, cy, -r0], [0, 0, 1])); CF.push(slot(T, [xm + 0.5, cy + r0 * Math.cos(PI * 1.3), r0 * Math.sin(PI * 1.3)], [0, -Math.cos(PI * 1.3), -Math.sin(PI * 1.3)])); }
      if (s % 3 === 1) SR.push(slot(T, [x0 + dL / 2, cy + r1, -0.3], [0, 1, 0])); }
    const gt = grainTex(T, "#d0bcc4", 47, [1.2, 1.2], 3400), cm = o => physMat(T, 0xffffff, Object.assign({ vertexColors: true, map: gt, roughness: 0.72, clearcoat: real ? 0.25 : 0, clearcoatRoughness: 0.45 }, o), real);
    ctx.acM = cm({ emissive: lin(T, COL.zym), emissiveIntensity: 0 }); ctx.duM = cm({ emissive: lin(T, COL.hco), emissiveIntensity: 0 });
    g.add(new T.Mesh(merge(T, PG.ac), ctx.acM), new T.Mesh(merge(T, PG.du), ctx.duM));
    flatDots(ctx, T, g, nuc, 0x4a3050, 0.25); ctx.zyM = physMat(T, COL.zym, { roughness: 0.35, clearcoat: real ? 0.5 : 0, emissive: lin(T, COL.zym), emissiveIntensity: 0.12 }, real); flatDots(ctx, T, g, zy, 0xffffff, 0.6, ctx.zyM);
    const bp = new T.Mesh(new T.PlaneGeometry(80, 80), physMat(T, 0x8a6a78, { map: fibTex(T, "#4a2a38", 48, [5, 5]), roughness: 0.9, clearcoat: 0 }, real)); bp.position.set(0, 0, -5); g.add(bp);
    ctx.cfM = protInst(ctx, T, g, CF, COL.cl, 0.55, "m/mol/chan_all.txt", { mem: true, seed: 5, em: 0.15, ro: 5 });
    protInst(ctx, T, g, SR, COL.sec, 0.8, GPCR, { mem: true, seed: 6, sy: 1.4, em: 0.15 });
    // капиляр (горе) и нервно влакно (долу)
    const cp = [[-16, 6.6, -1.2], [-5.5, 6.3, -1.4], [2, 4.4, -1.1], [9, 4.2, -1.1], [16, 4.6, -1.3]]; ctx.aVes = [vessel(ctx, T, g, cp, 0.9, lo ? 6 : 10, 0.2)];
    const np = [V(-16, -5.6, 0.1), V(-9, -5.4, 0.1), V(-5.5, -5.1, 0.1), V(0, -4.4, 0.1), V(6, -4.8, 0.1)];
    g.add(new T.Mesh(merge(T, [tube(T, np, 0.1, 40, 6), lumpy(T, 0.26, -5.5, -5.1, 0.1, 2, 1.4, 1, 1, 0.1, 10)]), physMat(T, COL.nrv, { roughness: 0.55, emissive: lin(T, COL.ach), emissiveIntensity: 0.05 }, real)));
    // пътища
    const z = 0.18, Pz = (x, y, zz) => V(x, y, zz == null ? z : zz), capAt = x => Pz(x, x < 2 ? 6.3 - (x + 5.5) * 0.25 : 4.3, z), lum = [Pz(AC[0], cy, -0.15)];
    for (let s = 0; s <= 10; s++) lum.push(Pz(AC[0] + 1.2 + s * (DX1 - AC[0] - 1.2) / 10, cy + 0.08 * Math.sin(s), -0.25));
    const enzP = [mkPath(T, lum, 50)], sAc = a => Pz(AC[0] + (ARo - 0.3) * Math.cos(a), cy + (ARo - 0.3) * Math.sin(a));
    const hcoP = CF.map(c => { const o = [c.p.clone().addScaledVector(c.n, -0.6), c.p, c.p.clone().addScaledVector(c.n, 0.25).setZ(-0.25)]; for (let x = c.p.x + 1; x < DX1; x += 1.5) o.push(Pz(x, cy + 0.05 * Math.sin(x), -0.25)); return mkPath(T, o, 30); });
    const clP = CF.map(c => mkPath(T, [c.p.clone().addScaledVector(c.n, -0.6), c.p, c.p.clone().addScaledVector(c.n, 0.4).add(V(0.25, 0, 0)), c.p.clone().addScaledVector(c.n, 0.4).add(V(0.6, 0, 0)), c.p.clone().add(V(0.7, 0, 0)), c.p.clone().addScaledVector(c.n, -0.6).add(V(0.7, 0, 0))], 20));
    const secP = SR.map(s => mkPath(T, [capAt(s.p.x - 1.2), Pz(s.p.x - 0.6, s.p.y + 1.6), s.p.clone().addScaledVector(s.n, 0.6).setZ(z)], 14));
    const cckP = [0.35, 0.75, 1.15, 1.55, 1.95].map(f => { const a = PI * (0.25 + f * 0.33); return mkPath(T, [capAt(AC[0] + 2.2 * Math.cos(a) + 1), Pz(AC[0] + (ARo + 0.6) * Math.cos(a), cy + (ARo + 0.6) * Math.sin(a)), sAc(a)], 14); });
    const achP = [-0.35, -0.55, -0.75].map(f => { const a = PI * (1 + f); return mkPath(T, [Pz(-5.5, -4.8), Pz(AC[0] + (ARo + 0.5) * Math.cos(a), cy + (ARo + 0.5) * Math.sin(a)), sAc(a)], 12); });
    const k = lo ? 0.6 : 1, pm = (h, e) => pmat(T, h, { emissiveIntensity: e || 0.3 });
    ctx.aP = { rbc: pool(T, g, molGeo(T, "rbc"), rbcMat(T, real), 12, 1), hco: pool(T, g, molGeo(T, "hco"), pm(COL.hco, 0.35), 60, 6), cl: pool(T, g, sph(T, 0.4, 0, 0, 0, 10), pm(COL.cl), 30, 6),
      sec: pool(T, g, molGeo(T, "pep"), pm(COL.sec), 24, 6), cck: pool(T, g, molGeo(T, "pep"), pm(COL.cck), 30, 6), ach: pool(T, g, molGeo(T, "ach"), pm(COL.ach, 0.4), 20, 6),
      enz: pool(T, g, molGeo(T, "enz"), pm(COL.zym, 0.25), 50, 6), gr: pool(T, g, sph(T, 1, 0, 0, 0, 12), ctx.zyM.clone(), 16, 6) };
    const P = ctx.aP;
    ctx.aS = { hco: stream(P.hco, hcoP, Math.round(56 * k), { size: 0.22, jit: 0.12, seed: 91 }), cl: stream(P.cl, clP, Math.round(26 * k), { size: 0.2, jit: 0.04, seed: 92, fade: 0.1 }),
      sec: stream(P.sec, secP, Math.round(20 * k), { size: 0.24, jit: 0.1, seed: 93 }), cck: stream(P.cck, cckP, Math.round(26 * k), { size: 0.24, jit: 0.1, seed: 94 }),
      ach: stream(P.ach, achP, Math.round(16 * k), { size: 0.24, jit: 0.1, seed: 95 }), enz: stream(P.enz, enzP, Math.round(46 * k), { size: 0.3, jit: 0.3, seed: 96 }) };
    // екзоцитоза: гранули от апекса към лумена
    ctx.gq = []; for (let j = 0; j < (lo ? 8 : 14); j++) { const zz = zy[(j * 7) % zy.length]; ctx.gq.push({ s: V(zz[0], zz[1], 0.06), e: V(AC[0] + 0.15 * Math.cos(j), cy + 0.15 * Math.sin(j), -0.1), ph: j / 14, r: zz[3] }); }
    ctx.aAcc = 0;
    const sc = scaleBar(T, 4, "20 µm", 0.6); if (sc) { sc.position.set(6.5, -7.6, 0.5); g.add(sc); }
    ctx.aA = { acin: V(AC[0] - 2.2, cy + ARo + 0.3, 0.3), duct: V(7.6, cy - 2.0, 0.3), cftr: CF[2] ? CF[2].p.clone().add(V(0, 0, 0.8)) : V(2, cy, 0), hco: V(10.8, cy + 0.1, 0.2), enz: V(AC[0] + 0.4, cy - 1.0, 0.3) };
  }
  function updPanc(ctx, S, dt, t) {
    const k = ctx.low ? 0.6 : 1, P = ctx.aP, Q = ctx.aS, v = _v[2]; ctx.aAcc += dt * 0.05;
    runRBC(P.rbc, ctx.aVes, ctx.aAcc, 0.85);
    runS(Q.hco, (3 + 52 * S.nHco) * k, 0.03 + 0.07 * S.nQpj, dt, t); runS(Q.cl, (2 + 24 * S.nSec) * k, 0.12, dt, t); runS(Q.sec, (2 + 18 * S.nSec) * k, 0.1, dt, t);
    runS(Q.cck, (2 + 24 * S.nCck) * k, 0.1, dt, t); runS(Q.ach, (2 + 14 * S.nAchM) * k, 0.12, dt, t); runS(Q.enz, (2 + 44 * S.nEnz) * k, 0.025 + 0.05 * S.nQpj, dt, t);
    ctx.cfM.material.emissiveIntensity = 0.08 + 0.5 * S.nSec * (0.8 + 0.2 * Math.sin(t * 4)); ctx.duM.emissiveIntensity = 0.02 + 0.12 * S.nHco; ctx.acM.emissiveIntensity = 0.02 + 0.1 * S.nEnz;
    const rate = 0.05 + 0.45 * S.nEnz;
    ctx.gq.forEach(q => { q.ph += dt * rate; if (q.ph >= 1) q.ph -= 1; const u = q.ph; if (u > 0.85) return; const w = sm(u / 0.7); v.copy(q.s).lerp(q.e, w); put(P.gr, v, q.r * (u > 0.7 ? 1 - (u - 0.7) / 0.15 : 1), null); });
    Object.keys(P).forEach(kk => endP(P[kk]));
  }
  // ---------- камера по етапи [x, y, z, r, th, phi] ----------
  const FOC = [[0, 1.12, 0.1, 3.9, -0.3, 1.45], [1.2, 1.8, 1.0, 38, 0.1, 1.15], [0, -0.5, 0, 34, 0.18, 1.45], [0, -1.5, 0, 44, 0.12, 1.5], [-3.6, -3.9, 0.5, 25, 0.1, 1.2], [1.0, 0.5, 0, 30, 0.15, 1.48], [0.06, 0.5, -0.3, 1.7, 0.3, 1.45]];
  const PH = [1.0, 1.35, 1.25, 1.35, 1.3, 1.35, 1.1];
  function build(G, T, ctx, H) {
    H.ctx = ctx; ctx.H = H; ctx.T = T; ctx.dead = false; ctx.real = isReal(); ctx.low = LOW(); tmp(T); ctx.LV = {}; ctx.si = -1; ctx.zt = 1; ctx.t = 0; ctx.drug = false;
    if (ctx.real && typeof MK !== "undefined" && MK.env) { try { G.scene.environment = MK.env(T, G.ren); } catch (e) { /* без среда */ } }
    G.ren.toneMappingExposure = ctx.real ? 1.0 : 1.1; G.ren.localClippingEnabled = true;
    ctx.cFood = lin(T, 0xc0603e); ctx.cAcid = lin(T, 0xb4202a);
    const wrapEl = G.cv.parentElement, msg = document.createElement("div"); msg.style.cssText = "position:absolute;inset:0;display:flex;align-items:center;justify-content:center;color:var(--muted);pointer-events:none;z-index:1"; msg.textContent = TT(TX.load); wrapEl.appendChild(msg); ctx.msg = msg;
    buildBody(ctx, T, G); buildStom(ctx, T, G); buildGland(ctx, T, G); buildPar(ctx, T, G); buildPanc(ctx, T, G);
    ctx.labP = []; for (let k = 0; k < 6; k++) ctx.labP.push(["", new T.Vector3()]); ctx.labOut = []; ctx.nmax = narrow() ? 4 : 5;
    ctx.V = Object.assign({}, FIX);
    Object.keys(ctx.LV).forEach(k => { ctx.LV[k].g.visible = false; });
    if (window.__GISEC_DBG) window.__gisecDbg = { ctx, T };
  }
  const KS = ["Vg", "Pg", "Fg", "ceph", "ach", "sst", "gas", "his", "fus", "sec", "cck", "HCO3p", "enz", "pH", "HCl", "tide", "act", "pumps", "GE", "brake", "achM", "pHd", "Jacid", "Jfat", "Qpj", "cHCO3"];
  function readState(ctx) {
    let s = null; try { s = ctx.H.get ? ctx.H.get() : null; } catch (e) { s = null; } if (!s || !isFinite(s.Vg) || !isFinite(s.HCl)) s = MOCK();
    const V = ctx.V, f = (x, d) => (isFinite(x) ? +x : d);
    KS.forEach(k => { V[k] = f(s[k], V[k]); }); V.p = s.p || FIX.p;
    V.nAch = clamp((V.ach - 1) / 1.8, 0, 1.3); V.nAchM = clamp((V.achM - 1) / 1.8, 0, 1.3); V.nFood = clamp(V.Pg / 20 + V.Fg / 30, 0, 1); V.nGE = clamp(V.GE / 8, 0, 1.5); V.nHCl = clamp(V.HCl / 16, 0, 1.3);
    V.nGas = clamp((V.gas - 15) / 70, 0, 1.3); V.nHis = clamp((V.his - 0.9) / 2.1, 0, 1.3); V.nSst = clamp(V.sst / 1.1, 0, 1.3); V.nSec = clamp((V.sec - 0.8) / 1.7, 0, 1.3); V.nCck = clamp((V.cck - 0.8) / 7, 0, 1.3);
    V.nHco = clamp(V.HCO3p / 5, 0, 1.3); V.nJac = clamp(V.Jacid / 10, 0, 1.3); V.nJfat = clamp(V.Jfat / 15, 0, 1.3); V.nQpj = clamp(V.Qpj / 50, 0, 1.5); V.nEnz = clamp(V.enz / 100, 0, 1);
    return V;
  }
  function legendHTML(ctx, i) { return legRows(i, ctx.drug).map(([c, l, sh]) => `<span>${sw(c, sh)}${TT(l)}</span>`).join(""); }
  function setLevel(ctx, i) {
    const lv = LVL[i], prev = ctx.si >= 0 ? LVL[ctx.si] : null;
    Object.keys(ctx.LV).forEach(k => { ctx.LV[k].g.visible = k === lv; });
    if (prev && (prev !== lv || i !== ctx.si)) { const deeper = DEPTH[lv] > DEPTH[prev] || (DEPTH[lv] === DEPTH[prev] && i > ctx.si); ctx.z0 = prev === lv ? 1 : deeper ? 0.3 : 2.4; ctx.zt = prev === lv ? 1 : 0; } else if (!prev) { ctx.zt = 1; }
    ctx.zF = ctx.zF || new ctx.T.Vector3(); const f = FOC[i]; ctx.zF.set(f[0], f[1], f[2]);
    const el = ctx.G.cv.closest(".stage-card"), lg = el && el.querySelector(".legend"); if (lg) lg.innerHTML = legendHTML(ctx, i);
    orgCredit(ctx, lv);
  }
  function label(ctx, txt, grp, local) { if (ctx.nl >= ctx.nmax || !local) return; const L0 = ctx.labP[ctx.nl++]; L0[0] = txt; L0[1].copy(local); grp.localToWorld(L0[1]); ctx.labOut.push(L0); }
  function update(ctx, i, u, dt) {
    if (!ctx.LV) return; const S = readState(ctx), t = (ctx.t += dt);
    if (i !== ctx.si) { setLevel(ctx, i); ctx.si = i; }
    const p = S.p || {}, dr = i === 3 && ((p.ppi || 0) > 0 || (p.h2b || 0) > 0 || (p.atr || 0) > 0);
    if (dr !== ctx.drug) { ctx.drug = dr; const el = ctx.G.cv.closest(".stage-card"), lg = el && el.querySelector(".legend"); if (lg) lg.innerHTML = legendHTML(ctx, i); }
    const lv = ctx.LV[LVL[i]];
    if (ctx.zt < 1) { ctx.zt = Math.min(1, ctx.zt + Math.min(dt, 0.1) / 0.9); const e = 1 - Math.pow(1 - ctx.zt, 3), kz = ctx.z0 + (1 - ctx.z0) * e; lv.g.scale.setScalar(lv.base * kz); lv.g.position.copy(ctx.zF).multiplyScalar(1 - kz); }
    else { lv.g.scale.setScalar(lv.base); lv.g.position.set(0, 0, 0); }
    const L0 = LVL[i];
    if (L0 === "body") { updBody(ctx, S, dt, t, i); const P = ctx.bp; Object.keys(P).forEach(k => endP(P[k])); }
    else if (L0 === "stom") updStom(ctx, S, dt, t, i); else if (L0 === "gland") updGland(ctx, S, dt, t); else if (L0 === "par") updPar(ctx, S, dt, t); else updPanc(ctx, S, dt, t);
    ctx.labOut.length = 0; ctx.nl = 0; if (ctx.zt < 0.85) return; lv.g.updateMatrixWorld(true);
    const g = lv.g;
    if (i === 0 || i === 6) { const A = ctx.bA; if (!A) return; const r = ctx.bR;
      (i === 0 ? ["stom", "brain", "vagus", "panc", "duo"] : ["stom", "antr", "duo", "panc"]).forEach(k => label(ctx, TT(LB[k]), r, A[k])); }
    else if (i === 1 || i === 4) { const st = ctx.st; if (!st || st.ready !== 1) return; const A = st.L;
      (i === 1 ? ["fund", "corp", "antr", "gcell", "gas"] : ["pyl", "scell", "icell", "sec", "cck"]).forEach(k => label(ctx, TT(LB[k]), g, A[k])); }
    else if (i === 2) { const A = ctx.gA; label(ctx, TT(LB.par), g, A.par); label(ctx, TT(LB.chief), g, A.chief); label(ctx, LB.ecl, g, A.ecl[0]); label(ctx, TT(LB.dcell), g, A.d); label(ctx, TT(LB.cap), g, A.cap); }
    else if (i === 3) { const A = ctx.pA; ["canal", "pump", "clch", "ae2", "blood"].forEach(k => label(ctx, TT(LB[k]), g, A[k])); }
    else if (i === 5) { const A = ctx.aA; ["acin", "duct", "cftr", "hco", "enz"].forEach(k => label(ctx, TT(LB[k]), g, A[k])); }
  }
  const U_ = { mh: "mmol/h", pm: "pmol/L", ml: "mL", mm: "mL/min" };
  function stats(ctx, i) {
    const V = ctx.V; if (!V) return []; const x = TT(L("× гладно", "× fasting")), N = (b, e) => TT(L(b, e));
    if (i === 0) return [["ACh", fx(V.ach, 1) + " " + x], ["HCl", fx(V.HCl, 1) + " " + U_.mh], [N("Обем на стомаха", "Gastric volume"), fx(V.Vg, 0) + " " + U_.ml]];
    if (i === 1) return [[N("Обем", "Volume"), fx(V.Vg, 0) + " " + U_.ml], ["pH", fx(V.pH, 1)], [N("Гастрин", "Gastrin"), fx(V.gas, 0) + " " + U_.pm]];
    if (i === 2) return [[N("Гастрин", "Gastrin"), fx(V.gas, 0) + " " + U_.pm], [N("Хистамин", "Histamine"), fx(V.his, 1) + " " + x], [N("Соматостатин", "Somatostatin"), fx(V.sst, 2) + " " + x]];
    if (i === 3) return [[N("Помпи в мембраната", "Pumps in membrane"), fx(V.fus * 100, 0) + " %"], ["HCl", fx(V.HCl, 1) + " " + U_.mh], [N("Алкален прилив", "Alkaline tide"), fx(V.tide, 1) + " " + U_.mh]];
    if (i === 4) return [[N("Изпразване", "Emptying"), fx(V.GE, 1) + " " + U_.mm], [N("pH в дуоденума", "Duodenal pH"), fx(V.pHd, 1)], [N("Секретин", "Secretin"), fx(V.sec, 2) + " " + U_.pm], ["CCK", fx(V.cck, 1) + " " + U_.pm]];
    if (i === 5) return [["HCO₃⁻", fx(V.HCO3p, 1) + " " + U_.mh], ["[HCO₃⁻]", fx(V.cHCO3, 0) + " mmol/L"], [N("Ензими", "Enzymes"), fx(V.enz, 0) + " %"]];
    return [["pH", fx(V.pH, 1)], [N("Соматостатин", "Somatostatin"), fx(V.sst, 2) + " " + x], [N("Гастрин", "Gastrin"), fx(V.gas, 0) + " " + U_.pm], [N("Обем на стомаха", "Gastric volume"), fx(V.Vg, 0) + " " + U_.ml]];
  }
  function mkCfg(H, id, h) {
    const nw = narrow();
    return {
      id, title: TX.title, intro: isReal() ? TX.intro : TX.introS, h: h || 460, dur: 7,
      cam: { r: FOC[0][3], th: FOC[0][4], phi: FOC[0][5], target: [FOC[0][0], FOC[0][1], FOC[0][2]], min: 1.2, max: 90, fov: 38 },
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
      [ctx.livD, ctx.brD].forEach(f => { if (typeof f === "function") try { f(); } catch (e) { /* уже */ } });
      const G = ctx.G; if (!G) return; const seen = new Set();
      G.scene.traverse(o => { if (o.geometry && !seen.has(o.geometry)) { seen.add(o.geometry); o.geometry.dispose(); } if (o.material) (Array.isArray(o.material) ? o.material : [o.material]).forEach(m => { if (seen.has(m)) return; seen.add(m); ["map", "bumpMap", "normalMap", "roughnessMap", "aoMap"].forEach(k => { if (m[k] && !seen.has(m[k])) { seen.add(m[k]); m[k].dispose(); } }); m.dispose(); }); });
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
