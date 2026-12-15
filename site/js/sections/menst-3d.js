/* ===== menst: 3D — женска полова ос и менструален цикъл. САМО рендерира getState(); не смята физиология. =====
   Един 3D прозорец, плавен зуум между нива, всяко в свой мащаб:
     тяло (MakeHuman CC0, m/patient_f.txt — женски вариант от design/tools/posehuman.py: POSE=patient HIPS=0.09 WAIST=0.05 TOP=1, седнала поза със стол; мозък ORG "brain", CC BY; матка, тръби, яйчници — процедурни, 1 ед. = 1 cm)
     → гонадотроф в предния дял на хипофизата (1 ед. = 1 µm) → яйчник в разрез (1 ед. = 1 mm) → стена на доминантния фоликул
     (1 ед. = 10 µm: тека, базална мембрана, гранулоза, cumulus, ооцит) → жълто тяло и фимбрии (яйчникът отблизо)
     → ендометриум върху миометриума (1 ед. = 0,5 mm) → цялото тяло.
   PDB („Реалистичен“): GPCR + хетеротример G (gpcr_r + gpcr_ga/gb/gg) като модел на GnRHR–Gq, LHR–Gs и FSHR–Gs. Молекулите не са в мащаб.
   Мапване (spec.visual_map): gnf → честота на вълните GnRH; FSH, LH, E2, P4, InhA, InhB → брой частици; arom, thec, A4 → светене на гранулозата
     и теката, андростендион; Dfol, sel, afc → диаметър на водещия, брой антрални, атрезия; surge, ov → ореол LH, разкъсване и ооцит към фимбриите;
     CL → размер на жълтото тяло; endo, shed, flow → дебелина, лющене, кръв; P4 → извиване на жлезите и спиралните артерии;
     BBT → топлина; hCG → поток hCG към жълтото тяло; pill → таблетка; ph → фаза.
   SEC3D.menst.mount(wrap, getState) → stop */
(function () {
  "use strict";
  const ID = "menst";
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
  const lg = x => Math.log10(1 + Math.max(0, x));

  // ---------- цветове (spec.scene3d.legend; без зелено, жълто, златисто, кремаво) ----------
  const COL = {
    gnrh: 0x4dabf7, fsh: 0x1c7ed6, lh: 0x7048e8, e2: 0xe64980, p4: 0xd9480f, inh: 0x868e96, hcg: 0x9c36b5, a4: 0xa61e4d, heat: 0xe8590c,
    org: 0xb5525c, blood: 0xa51d24, rbc: 0x7a1414, brain: 0xd9a3a3, ant: 0xb06a78, post: 0xc9a6ad, gon: 0xc27c88, nuc: 0x5d4868,
    strom: 0xb98a8e, antral: 0xd6a2ad, atr: 0x7a4b55, oo: 0xc6a6b3, theca: 0xa8505e, thecE: 0x8a4652, gran: 0xe0a3b0, cl: 0xf08a5d,
    myo: 0xb5525c, func: 0xd4737f, basal: 0x8f3f4a, gland: 0xe39aa6, art: 0xc92a2a, tube: 0xc48690, vesA: 0x9e3a46, vesV: 0x6b2a3a, pill: 0xadb5bd, bm: 0x7d3a48, cap: 0xb0707c
  };
  const hx = c => "#" + c.toString(16).padStart(6, "0");

  // ---------- текстове ----------
  const TX = {
    title: L("Женска полова ос и менструален цикъл", "Female reproductive axis and menstrual cycle"),
    intro: L("Зуум от тялото до хипофизата, яйчника, стената на фоликула и ендометриума и обратно. Модели: тяло MakeHuman (CC0), мозък (CC BY). Матката, тръбите, яйчниците, фоликулите, жълтото тяло и ендометриумът са процедурни, с размери от учебника. PDB: GPCR с G-белтък (модел на GnRHR, FSHR и LHR). Молекулите не са в мащаб.",
      "A zoom from the body to the pituitary, the ovary, the follicle wall and the endometrium and back. Models: MakeHuman body (CC0), brain (CC BY). The uterus, tubes, ovaries, follicles, corpus luteum and endometrium are procedural, with textbook dimensions. PDB: GPCR with G protein (model of GnRHR, FSHR and LHR). Molecules are not to scale."),
    introS: L("Опростен изглед: същите нива със схематични белтъци (без PDB), без отражения от среда.", "Simplified view: the same levels with schematic proteins (no PDB), without environment reflections."),
    load: L("Зареждане на модела…", "Loading the model…")
  };
  const SD = [
["Оста мозък–яйчник–матка", "The brain–ovary–uterus axis", "Общ план", "Overview", "1", "Хипоталамусът (<b>GnRH</b>) управлява хипофизата (<b>FSH, LH</b>), тя — яйчника (<b>естрадиол, прогестерон, инхибин</b>), а те — матката. Цикълът е ≈28 дни: ден 1 е първият ден на менструацията, овулацията е на ден ≈14.", "The hypothalamus (<b>GnRH</b>) drives the pituitary (<b>FSH, LH</b>), the pituitary drives the ovary (<b>estradiol, progesterone, inhibin</b>), and these drive the uterus. The cycle lasts ≈28 days: day 1 is the first day of menses, ovulation is on day ≈14."],
["Хипофиза: пулсове GnRH → FSH и LH", "Pituitary: GnRH pulses → FSH and LH", "Хипофиза", "Pituitary", "2", "GnRH идва на пулсове по порталните съдове: ≈1/h във фоликуларната фаза, ≈1 на 3–4 h в лутеалната (P4 ги забавя). Бавните пулсове предпочитат <b>FSH</b>, бързите — <b>LH</b>. Естрадиолът и инхибинът свалят отделянето им.", "GnRH arrives in pulses through the portal vessels: ≈1/h in the follicular phase, ≈1 per 3–4 h in the luteal phase (P4 slows them). Slow pulses favour <b>FSH</b>, fast pulses favour <b>LH</b>. Estradiol and inhibin reduce their release."],
["Яйчник: кохорта и доминантен фоликул", "Ovary: cohort and dominant follicle", "Яйчник", "Ovary", "3", "FSH (≈9 IU/L на ден 3) набира кохорта антрални фоликули 2–9 mm. Растящите естрадиол и инхибин B свалят FSH до ≈4; оцелява фоликулът с най-много FSH и LH рецептори — <b>доминантният</b>. Останалите атрезират.", "FSH (≈9 IU/L on day 3) recruits a cohort of 2–9 mm antral follicles. Rising estradiol and inhibin B lower FSH to ≈4; only the follicle with the most FSH and LH receptors survives — the <b>dominant</b> one. The rest undergo atresia."],
["Фоликул: тека + гранулоза = естрадиол", "Follicle: theca + granulosa = estradiol", "Фоликул", "Follicle", "4", "Двуклетъчен модел: <b>LH</b> кара теката да прави андростендион; той минава в гранулозата, където <b>FSH</b> включва ароматазата → <b>естрадиол</b>. Фоликул ≈18 mm дава E2 ≈225 pg/mL. Задържи ли се E2 над 200 ≈40 h, обратната връзка става положителна.", "Two-cell model: <b>LH</b> makes the theca produce androstenedione; it passes into the granulosa, where <b>FSH</b> switches on aromatase → <b>estradiol</b>. A follicle of ≈18 mm gives E2 ≈225 pg/mL. If E2 stays above 200 for ≈40 h, feedback becomes positive."],
["Пик на LH, овулация, жълто тяло", "LH surge, ovulation, corpus luteum", "Овулация", "Ovulation", "5", "Пикът на <b>LH</b> (≈59 IU/L, ≈10× над основата) е на ден 14. ≈16 h след върха фоликулът (≈20 mm) се разкъсва и ооцитът излиза към тръбата. Остатъкът става <b>жълто тяло</b>: на ден 21 P4 ≈15 ng/mL, E2 ≈140, инхибин A ≈54; FSH и LH падат.", "The <b>LH</b> surge (≈59 IU/L, ≈10× baseline) comes on day 14. ≈16 h after the peak the follicle (≈20 mm) ruptures and the oocyte leaves towards the tube. The remnant becomes the <b>corpus luteum</b>: on day 21 P4 ≈15 ng/mL, E2 ≈140, inhibin A ≈54; FSH and LH fall."],
["Ендометриум: растеж, секреция, отлепване", "Endometrium: growth, secretion, shedding", "Ендометриум", "Endometrium", "6", "Естрадиолът удебелява ендометриума (≈1 → ≈3,5 mm до овулацията), прогестеронът го прави секреторен (≈4,6 mm на ден 21). Без hCG жълтото тяло регресира ≈14 дни след овулацията; спадът на P4 свива спиралните артерии и слоят се отлепва за ≈5 дни.", "Estradiol thickens the endometrium (≈1 → ≈3.5 mm by ovulation); progesterone makes it secretory (≈4.6 mm on day 21). Without hCG the corpus luteum regresses ≈14 days after ovulation; the fall in P4 constricts the spiral arteries and the layer is shed over ≈5 days."],
["Тялото: температура, hCG, отклонения", "The body: temperature, hCG, disorders", "Общ план", "Overview", "7", "След овулацията P4 вдига базалната температура с ≈0,4 °C. При имплантация <b>hCG</b> (≈36 mIU/mL на ден 28) спасява жълтото тяло и менструация няма. ОК потискат FSH и LH; при PCOS LH/FSH > 2 без овулация; в менопаузата FSH > 40.", "After ovulation P4 raises basal body temperature by ≈0.4 °C. With implantation, <b>hCG</b> (≈36 mIU/mL on day 28) rescues the corpus luteum and there is no menses. The pill suppresses FSH and LH; in PCOS LH/FSH > 2 without ovulation; in menopause FSH > 40."]
  ];
  const STG = SD.map(a => { L(a[0], a[1]); L(a[2], a[3]); L(a[5], a[6]); EN["#. " + a[0]] = "#. " + a[1]; EN[a[4] + ". " + a[0]] = a[4] + ". " + a[1]; EN[a[4] + ". " + a[2]] = a[4] + ". " + a[3]; EN["<span>" + a[4] + "</span>" + a[2]] = "<span>" + a[4] + "</span>" + a[3]; return { t: a[0], short: a[2], badge: a[4], d: a[5] }; });
  const LVL = ["body", "pit", "ovary", "fol", "ovary", "endo", "body"];
  const DEPTH = { body: 0, pit: 1, ovary: 1, endo: 1, fol: 2 };

  // ---------- легенда (всеки цвят в сцената; кръг = молекула, квадрат = тъкан/белтък) ----------
  const LR = {
    gnrh: [hx(COL.gnrh), "GnRH"], gnrhR: [hx(COL.gnrh), L("GnRH и рецептор", "GnRH and receptor")], fsh: [hx(COL.fsh), "FSH"], lh: [hx(COL.lh), "LH"],
    fshR: [hx(COL.fsh), "FSH, FSHR"], lhR: [hx(COL.lh), "LH, LHR"], e2: [hx(COL.e2), L("естрадиол", "estradiol")], p4: [hx(COL.p4), L("прогестерон", "progesterone")],
    inh: [hx(COL.inh), L("инхибин", "inhibin")], inhA: [hx(COL.inh), L("инхибин A", "inhibin A")], inhB: [hx(COL.inh), L("инхибин B", "inhibin B")],
    hcg: [hx(COL.hcg), "hCG"], a4: [hx(COL.a4), L("андростендион", "androstenedione")], heat: [hx(COL.heat), L("температура", "temperature")],
    blood: [hx(COL.blood), L("кръв", "blood")], rbc: [hx(COL.rbc), L("еритроцити", "red cells")], pill: [hx(COL.pill), L("таблетка (ОК)", "pill (OC)"), "box"],
    org: [hx(COL.org), L("матка, яйчници", "uterus, ovaries"), "box"], gon: [hx(COL.gon), L("гонадотроф", "gonadotroph"), "box"],
    strom: [hx(COL.strom), L("строма", "stroma"), "box"], antral: [hx(COL.antral), L("антрален фоликул", "antral follicle"), "box"], atr: [hx(COL.atr), L("атрезирал", "atretic"), "box"],
    oo: [hx(COL.oo), L("ооцит", "oocyte"), "box"], theca: [hx(COL.theca), L("тека", "theca"), "box"], gran: [hx(COL.gran), L("гранулоза", "granulosa"), "box"],
    cl: [hx(COL.cl), L("жълто тяло", "corpus luteum"), "box"], myo: [hx(COL.myo), L("миометриум", "myometrium"), "box"], func: [hx(COL.func), L("функционален слой", "functional layer"), "box"],
    basal: [hx(COL.basal), L("базален слой", "basal layer"), "box"], gland: [hx(COL.gland), L("жлези", "glands"), "box"], art: [hx(COL.art), L("артерии, кръв", "arteries, blood")]
  };
  // stageViewer превежда реда на легендата заедно с цветната точка → регистрираме и съставния низ
  Object.keys(LR).forEach(k => { const [c, l, sh] = LR[k], en = EN[l]; if (!en) return; const pre = `<i class="${sh || "dot"}" style="background:${c}"></i>`; L(pre + l, pre + en); });
  const legKeys = (i, V) => {
    if (i === 0) return ["gnrh", "fsh", "lh", "e2", "p4", "org", "blood"];
    if (i === 1) return ["gnrhR", "fsh", "lh", "e2", "inh", "gon", "rbc"];
    if (i === 2) return ["strom", "antral", "atr", "oo", "fsh", "e2", "inhB"];
    if (i === 3) return ["theca", "gran", "lhR", "fshR", "a4", "e2", "oo"];
    if (i === 4) return ["lh", "cl", "p4", "e2", "inhA", "oo", V && V.hCG > 0.5 ? "hcg" : "strom"];
    if (i === 5) return ["myo", "func", "basal", "gland", "art", "e2", "p4"];
    return ["fsh", "lh", "e2", "p4", "heat", V && V.pill > 0.5 ? "pill" : "hcg", "org"];
  };
  const LB = {
    pit: L("хипофиза", "pituitary"), ov: L("яйчник", "ovary"), ut: L("матка", "uterus"), e2: L("естрадиол", "estradiol"), gp: L("GnRH пулс", "GnRH pulse"),
    gon: L("гонадотроф", "gonadotroph"), inh: L("инхибин", "inhibin"), ant: L("антрален фоликул", "antral follicle"), dom: L("доминантен", "dominant"), atr: L("атрезия", "atresia"),
    th: L("тека", "theca"), gr: L("гранулоза", "granulosa"), a4: L("андростендион", "androstenedione"), oo: L("ооцит", "oocyte"), surge: L("пик на LH", "LH surge"),
    ovu: L("овулация", "ovulation"), cl: L("жълто тяло", "corpus luteum"), p4: L("прогестерон", "progesterone"), fun: L("функционален слой", "functional layer"),
    sp: L("спирални артерии", "spiral arteries"), gl: L("жлези", "glands"), bas: L("базален слой", "basal layer"), bl: L("кървене", "bleeding"), temp: L("температура", "temperature"),
    fbN: L("обратна връзка ⊖", "feedback ⊖"), fbP: L("обратна връзка ⊕", "feedback ⊕"), pill: L("таблетка", "pill"), fim: L("фимбрии", "fimbriae")
  };
  const PHN = [L("менструация", "menses"), L("фоликуларна", "follicular"), L("овулация", "ovulation"), L("лутеална", "luteal"), L("бременност", "pregnancy"), L("ОК", "OC pill"), L("ановулация", "anovulation"), L("менопауза", "menopause")];

  // ---------- макет (докато моделът липсва): същите имена; цикълът се върти ден 1→28 за ≈30 s ----------
  const N0 = { cday: 0, FSH: 8, LH: 5, E2: 30, P4: 0.4, InhA: 4, InhB: 40, hCG: 0, Dfol: 3, CL: 0, ageCL: -1, endo: 4.5, BBT: 36.45, shed: 5, gnf: 1, surge: 0, arom: 0.7, thec: 0.7,
    sel: 0, afc: 8, A4: 1.2, LHFSH: 0.6, day: 1, ga: 0, flow: 0, pill: 0, ph: 0, pf: 0, ov: 0 };
  function MOCK() {
    const ga = (x, m, s) => Math.exp(-0.5 * Math.pow((x - m) / s, 2)), d = ((typeof performance !== "undefined" ? performance.now() : Date.now()) / 1000 % 30) / 30 * 28;
    const surge = ga(d, 13.3, 0.33), ageCL = d >= 14.3 ? d - 14.3 : -1, CL = ageCL >= 0 ? (1 - Math.exp(-ageCL / 2.2)) / (1 + Math.exp((ageCL - 11) / 1.3)) : 0;
    const FSH = 4.5 + 4 * ga(d, 2, 3) + 9 * ga(d, 13.3, 0.4) + 2 * ga(d, 27, 1.5), LH = 5 + 54 * ga(d, 13.3, 0.35), P4 = 0.4 + 15 * CL;
    const E2 = 35 + 190 * ga(d, 12.6, 1.9) + 105 * CL, Dfol = d < 14.3 ? 3 + 17 * sstep(3, 14, d) : 2 + 1.5 * sstep(23, 28, d), shed = d < 5 ? 5 - d : 0;
    const endo = d < 5 ? 4.5 - 3.5 * sstep(0, 5, d) : d < 14.3 ? 1 + 2.5 * sstep(5, 14.3, d) : 3.5 + 1.1 * sstep(14.3, 21, d);
    const s = { cday: d, FSH, LH, E2, P4, InhA: 4 + 50 * CL + 15 * ga(d, 13, 1), InhB: 40 + 55 * ga(d, 4, 3), hCG: 0, Dfol, CL, ageCL, endo, BBT: 36.45 + 0.4 * P4 * P4 / (P4 * P4 + 16), shed,
      gnf: 1.1 / (1 + P4 / 5), surge, arom: FSH / (FSH + 2.5), thec: LH / (LH + 2), sel: 1 / (1 + Math.exp(-(Dfol - 9) / 1.2)), afc: 8, A4: 1 + 0.8 * LH / (LH + 8), LHFSH: LH / FSH,
      day: Math.floor(d) + 1, ga: 0, flow: shed > 0 ? 40 * d * Math.exp(-d) : 0, pill: 0, pf: d < 13.6 ? sstep(11.4, 13.1, d) : 0, ov: ageCL >= 0 && ageCL < 1 ? 1 - ageCL : 0, p: {} };
    s.ph = shed > 0 ? 0 : surge > 0.05 && ageCL < 0 ? 2 : ageCL >= 0 ? 3 : 1; return s;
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
    const hasC = gs.every(q => q.attributes.color), P = new Float32Array(n * 3), N = new Float32Array(n * 3), C = hasC ? new Float32Array(n * 3) : null; let o = 0;
    gs.forEach((q, i) => { P.set(q.attributes.position.array, o * 3); N.set(q.attributes.normal.array, o * 3); if (C) C.set(q.attributes.color.array, o * 3); o += q.attributes.position.count; if (q !== list[i]) q.dispose(); list[i].dispose(); });
    const g = new T.BufferGeometry(); g.setAttribute("position", new T.BufferAttribute(P, 3)); g.setAttribute("normal", new T.BufferAttribute(N, 3)); if (C) g.setAttribute("color", new T.BufferAttribute(C, 3)); return g;
  }
  const sph = (T, r, x, y, z, s) => { const g = new T.SphereGeometry(r, s || 10, Math.max(6, ((s || 10) * 0.7) | 0)); g.translate(x || 0, y || 0, z || 0); return g; };
  function lumpy(T, r, x, y, z, seed, sx, sy, sz, amp, seg) {
    const lo = LOW(), sg = seg || (lo ? 16 : 22), g = new T.SphereGeometry(1, sg, Math.max(8, (sg * 0.72) | 0)), p = g.attributes.position, f = 2.3, ph = seed * 1.7, a = amp == null ? 0.1 : amp;
    for (let i = 0; i < p.count; i++) { const X = p.getX(i), Y = p.getY(i), Z = p.getZ(i), d = 1 + a * (Math.sin(X * f + ph) * Math.cos(Y * f * 1.3 - Z * f) + 0.6 * Math.sin(Y * f * 2.3 + Z * f * 1.9 + ph) + 0.4 * Math.cos(X * f * 3.1 - Y * f * 2.7 + Z * f * 3.7 + ph));
      p.setXYZ(i, X * d * r * (sx || 1) + x, Y * d * r * (sy || 1) + y, Z * d * r * (sz || 1) + z); }
    g.computeVertexNormals(); return g;
  }
  // задна полусфера (z ≤ 0) с гънки; ръбът при z = 0 съвпада с шейдъра на среза
  function hemi(T, seg, amp, fold) {
    const g = new T.SphereGeometry(1, seg, Math.max(8, seg >> 1), Math.PI, Math.PI), p = g.attributes.position;
    for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i), a = Math.atan2(y, x), f = 1 + fold * (0.05 * Math.sin(a * 9) + 0.025 * Math.sin(a * 19)) * (1 + 0.8 * z) + amp * -z * (Math.sin(x * 5.1 + 1) * Math.cos(y * 4.3) + 0.5 * Math.sin(z * 7 + y * 3)); p.setXYZ(i, x * f, y * f, z * f); }
    g.computeVertexNormals(); return g;
  }
  const tube = (T, pts, r, segs, rs) => new T.TubeGeometry(new T.CatmullRomCurve3(pts.map(p => V3(T, p)), false, "centripetal"), segs || 40, r, rs || 8, false);
  // тръба с променлив радиус и подвижна ос (жлези, спирални артерии, маточна тръба): нова форма без нова памет
  function flexTube(T, nU, nR) {
    const n = (nU + 1) * (nR + 1), P = new Float32Array(n * 3), idx = [];
    for (let i = 0; i < nU; i++) for (let j = 0; j < nR; j++) { const a = i * (nR + 1) + j, b = a + nR + 1; idx.push(a, b, a + 1, b, b + 1, a + 1); }
    const geo = new T.BufferGeometry(); geo.setAttribute("position", new T.BufferAttribute(P, 3)); geo.setAttribute("normal", new T.BufferAttribute(new Float32Array(n * 3), 3)); geo.setIndex(idx);
    const c = new T.Vector3(), c2 = new T.Vector3(), tg = new T.Vector3(), N = new T.Vector3(), B = new T.Vector3(), up = new T.Vector3(0, 0, 1);
    return { geo, set(fn, rf) {
      for (let i = 0; i <= nU; i++) { const u = i / nU; fn(u, c); if (u < 0.995) { fn(u + 0.005, c2); tg.subVectors(c2, c); } else { fn(u - 0.005, c2); tg.subVectors(c, c2); } tg.normalize();
        N.crossVectors(up, tg); if (N.lengthSq() < 1e-6) N.set(1, 0, 0); N.normalize(); B.crossVectors(tg, N); const r = rf(u);
        for (let j = 0; j <= nR; j++) { const a = j / nR * 6.2832, k = 3 * (i * (nR + 1) + j), ca = Math.cos(a) * r, sa = Math.sin(a) * r;
          P[k] = c.x + N.x * ca + B.x * sa; P[k + 1] = c.y + N.y * ca + B.y * sa; P[k + 2] = c.z + N.z * ca + B.z * sa; } }
      geo.attributes.position.needsUpdate = true; geo.computeVertexNormals(); geo.computeBoundingSphere(); } };
  }
  function staticTube(T, pts, rf, nU, nR) { const cv = new T.CatmullRomCurve3(pts.map(p => V3(T, p)), false, "centripetal"), ft = flexTube(T, nU || 40, nR || 10); ft.set((u, o) => cv.getPoint(u, o), rf); return ft.geo; }
  // молекулни форми: GnRH = декапептид, FSH/LH/hCG = гликопротеинов хетеродимер, стероид = четири кондензирани пръстена
  function molGeo(T, k) {
    if (k === "pep") return merge(T, [sph(T, 0.3, -0.55, 0, 0, 8), sph(T, 0.3, -0.12, 0.18, 0, 8), sph(T, 0.3, 0.33, 0, 0.1, 8), sph(T, 0.28, 0.7, 0.2, 0, 8)]);
    if (k === "gp") return merge(T, [lumpy(T, 0.5, -0.2, 0, 0, 3, 1, 0.8, 0.85, 0.16, 12), lumpy(T, 0.42, 0.3, 0.12, 0.05, 6, 0.9, 1, 0.85, 0.16, 12)]);
    if (k === "ster") { const L0 = []; [[-0.62, -0.1], [-0.14, 0.17], [0.34, -0.1], [0.76, 0.14]].forEach((p, i) => { const r = i === 3 ? 0.22 : 0.28, g = new T.CylinderGeometry(r, r, 0.2, 6); g.rotateX(Math.PI / 2); g.translate(p[0], p[1], 0); L0.push(g); }); return merge(T, L0); }
    if (k === "rbc") { const pr = []; for (let j = 0; j <= 10; j++) { const r = j / 10, h = 0.5 * Math.sqrt(Math.max(0, 1 - r * r)) * (0.207 + 2.003 * r * r - 1.123 * r * r * r * r); pr.push(new T.Vector2(Math.max(0.001, r), h)); }
      for (let j = 10; j >= 0; j--) { const r = j / 10, h = 0.5 * Math.sqrt(Math.max(0, 1 - r * r)) * (0.207 + 2.003 * r * r - 1.123 * r * r * r * r); pr.push(new T.Vector2(Math.max(0.001, r), -h)); }
      const g = new T.LatheGeometry(pr, 16); g.computeVertexNormals(); return g; }
    if (k === "drop") return lumpy(T, 0.5, 0, 0, 0, 2, 1, 1.15, 1, 0.08, 10);
    return sph(T, 0.42, 0, 0, 0, 10);
  }
  function pmat(T, hex, o) { return new T.MeshStandardMaterial(Object.assign({ color: lin(T, hex), roughness: 0.5, metalness: 0, emissive: lin(T, hex), emissiveIntensity: 0.14, envMapIntensity: 0.6 }, o || {})); }
  function glowMat(T, hex, op) { return new T.MeshBasicMaterial({ color: lin(T, hex), transparent: true, opacity: op || 0.5, blending: T.AdditiveBlending, depthWrite: false, toneMapped: false }); }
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
  function paintGeo(T, g, hex, k) {
    const p = g.attributes.position, n = p.count, c = new Float32Array(n * 3), b = lin(T, hex), s = k || 1;
    for (let i = 0; i < n; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i), f = s * (0.82 + 0.16 * Math.sin(x * 9.3 + y * 7.1) * Math.cos(z * 8.1 - y * 5.7)); c[3 * i] = b.r * f; c[3 * i + 1] = b.g * f; c[3 * i + 2] = b.b * f; }
    g.setAttribute("color", new T.BufferAttribute(c, 3)); return g;
  }
  const ld = (ctx, T, url) => (typeof MK !== "undefined" && MK.loadMesh ? MK.loadMesh(T, url).then(g => (ctx.dead ? null : g.clone())) : Promise.reject(new Error("MK")));
  // PDB → височина hgt по оста y; мембранните белтъци пазят y = 0 (средата на двуслоя)
  function normMol(T, g, hgt, keepY) { g.computeBoundingBox(); const b = g.boundingBox, c = b.getCenter(new T.Vector3()), sz = b.getSize(new T.Vector3()); g.translate(-c.x, keepY ? 0 : -c.y, -c.z); const k = hgt / Math.max(1e-6, keepY ? sz.y : Math.max(sz.x, sz.y, sz.z)); g.scale(k, k, k); g.computeVertexNormals(); return g; }
  // рецептор + G-белтък: схематичен веднага; PDB (GPCR и трите субединици на G) го заменя в „Реалистичен“; G е по-тъмен тон на рецептора
  const GPCR = ["m/mol/gpcr_r.txt", "m/mol/gpcr_ga.txt", "m/mol/gpcr_gb.txt", "m/mol/gpcr_gg.txt"];
  function protInst(ctx, T, par, slots, hex, size, urls, o) {
    o = o || {}; const g0 = merge(T, [paintGeo(T, lumpy(T, size * 0.32, 0, size * 0.05, 0, o.seed || 3, 0.8, 1.2, 0.8, 0.13, 14), hex), paintGeo(T, lumpy(T, size * 0.3, size * 0.08, -size * 0.42, 0.05 * size, (o.seed || 3) + 2, 1.1, 0.8, 1, 0.14, 14), hex, 0.62)]);
    const mat = molM(T, ctx.real, { emissive: lin(T, hex), emissiveIntensity: o.em || 0.08 }), m = new T.InstancedMesh(g0, mat, Math.max(1, slots.length)); m.renderOrder = o.ro || 0;
    slots.forEach((s, i) => { _q[0].setFromUnitVectors(_v[0].set(0, 1, 0), _v[1].copy(s.n)); _q[1].setFromAxisAngle(_v[0].set(0, 1, 0), i * 2.1); _q[0].multiply(_q[1]); _v.s.setScalar(1); _m[0].compose(s.p, _q[0], _v.s); m.setMatrixAt(i, _m[0]); });
    m.instanceMatrix.needsUpdate = true; m.frustumCulled = false; par.add(m);
    if (ctx.real && urls) Promise.all(urls.map(u => ld(ctx, T, u))).then(gs => { if (ctx.dead || gs.some(x => !x)) return;
      const dk = new T.Color(hex).multiplyScalar(0.62).getHex();
      gs.forEach((x, j) => { if (!x.attributes.normal) x.computeVertexNormals(); if (x.attributes.color) recolor(T, x, j ? dk : hex); else paintGeo(T, x, j ? dk : hex); });
      const g = merge(T, gs); normMol(T, g, size * (o.pk || 1.25), true); const old = m.geometry; m.geometry = g; old.dispose(); }).catch(e => { if (!ctx.dead) console.warn("menst-3d:", e && e.message); });
    return m;
  }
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
  // вълна (пулс GnRH): частиците тръгват заедно в началото на пулса и изминават пътя веднъж
  function burst(S, cnt, tp, sp) {
    const n = Math.min(S.n, Math.round(cnt)), v = _v[1], NP = S.paths.length;
    for (let i = 0; i < n; i++) { const u = tp * sp * S.sp[i] - S.ph[i] * 0.35; if (u <= 0 || u >= 1) continue; pathAt(S.paths[i % NP], u, v); const w = Math.sin(u * Math.PI);
      v.x += S.jit * S.j[3 * i] * w; v.y += S.jit * S.j[3 * i + 1] * w; v.z += S.jit * S.j[3 * i + 2] * w; put(S.P, v, S.size * Math.min(1, u / 0.08, (1 - u) / 0.08), null); }
  }
  function lvl(ctx, G, key, unit) { const T = ctx.T, g = new T.Group(); g.name = "lv_" + key; G.scene.add(g); const S = new T.Group(); S.scale.setScalar(unit); g.add(S); ctx.LV[key] = { g, S, base: 1 }; return S; }
  function scaleBar(T, len, label, size) {
    try { if (window.S1K && S1K.scale) return S1K.scale(T, len, label, { size: size || 0.4, th: len * 0.012 }); } catch (e) { /* без линийка */ }
    return null;
  }
  const slot = (T, p, n) => ({ p: V3(T, p), n: V3(T, n).normalize() });
  function canvasTex(T, w, h, draw, rep, srgb) {
    const c = document.createElement("canvas"); c.width = w; c.height = h; const g = c.getContext("2d"); draw(g, w, h);
    const t = new T.CanvasTexture(c); t.wrapS = t.wrapT = T.RepeatWrapping; if (rep) t.repeat.set(rep[0], rep[1]); t.anisotropy = 4; if (srgb) t.encoding = T.sRGBEncoding; return t;
  }
  // зърнеста текстура (тъмни и светли петна) — за грапавост и цвят на тъканта
  const grainTex = (T, base, seed, rep, n) => canvasTex(T, 256, 256, (c, w, h) => { c.fillStyle = base; c.fillRect(0, 0, w, h); const R0 = RNG(seed);
    for (let k = 0; k < (n || 2400); k++) { const v = R0(), a = 0.08 + 0.18 * R0(); c.fillStyle = v < 0.5 ? `rgba(30,10,20,${a})` : `rgba(255,220,225,${a * 0.6})`; c.beginPath(); c.arc(R0() * w, R0() * h, 0.8 + R0() * 2.6, 0, 6.283); c.fill(); } }, rep);
  // Вороной (полуравнини) и призми — клетки в хистологичен срез
  function clipH(P, nx, ny, c) {
    const o = []; for (let k = 0; k < P.length; k++) { const a = P[k], b = P[(k + 1) % P.length], da = nx * a[0] + ny * a[1] - c, db = nx * b[0] + ny * b[1] - c;
      if (da <= 0) o.push(a); if ((da < 0) !== (db < 0)) { const t = da / (da - db); o.push([a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t]); } }
    return o;
  }
  function voro(S, B) {
    return S.map((s, i) => { let P = [[s[0] - B, s[1] - B], [s[0] + B, s[1] - B], [s[0] + B, s[1] + B], [s[0] - B, s[1] + B]];
      for (let j = 0; j < S.length && P.length > 2; j++) { const q = S[j], dx = q[0] - s[0], dy = q[1] - s[1]; if (j === i || dx * dx + dy * dy > 4 * B * B) continue; P = clipH(P, dx, dy, (dx * (s[0] + q[0]) + dy * (s[1] + q[1])) / 2); }
      return P; });
  }
  function prism(T, P, ins, D, bev, col) {
    let cx = 0, cy = 0; P.forEach(p => { cx += p[0]; cy += p[1]; }); cx /= P.length; cy /= P.length;
    const sh = new T.Shape(P.map(p => { const dx = p[0] - cx, dy = p[1] - cy, l = Math.hypot(dx, dy) || 1, k = Math.max(0.3, 1 - ins / l); return new T.Vector2(cx + dx * k, cy + dy * k); }));
    const g = new T.ExtrudeGeometry(sh, { depth: D, bevelEnabled: true, bevelThickness: bev, bevelSize: bev * 0.7, bevelSegments: LOW() ? 1 : 2, curveSegments: 1 }); g.translate(0, 0, -D);
    const n = g.attributes.position.count, c = new Float32Array(n * 3); for (let i = 0; i < n; i++) { c[3 * i] = col.r; c[3 * i + 1] = col.g; c[3 * i + 2] = col.b; }
    g.setAttribute("color", new T.BufferAttribute(c, 3)); return g;
  }

  // =====================================================================================
  // НИВО ТЯЛО (1 единица = 1 m × 3; седнала поза, лице към +z; лявото на пациента е +x). Таз: 1 ед. = 1 cm
  // =====================================================================================
  const BS = 3, YI = 0.64, OVL = [5.3, 4.3, -1.6];
  function buildBody(ctx, T, G) {
    const g = new T.Group(); g.name = "lvBody"; G.scene.add(g);
    const R = new T.Group(); R.scale.setScalar(BS); R.position.set(0, -0.19 * BS, -0.18 * BS); g.add(R); ctx.bR = R; ctx.LV.body = { g, S: R, base: 1 };
    const k = ctx.low ? 0.55 : 1; ctx.bk = k;
    const mol = (key, hex, n) => pool(T, R, molGeo(T, key), pmat(T, hex, { emissiveIntensity: 0.25 }), n, 6);
    ctx.bp = { gn: mol("pep", COL.gnrh, 30), fsh: mol("gp", COL.fsh, 60), lh: mol("gp", COL.lh, 70), e2: mol("ster", COL.e2, 60), p4: mol("ster", COL.p4, 60), hcg: mol("gp", COL.hcg, 40),
      bl: pool(T, R, molGeo(T, "drop"), physMat(T, COL.blood, { roughness: 0.3, clearcoat: 0.7 }, ctx.real), 30, 6), heat: pool(T, R, new T.SphereGeometry(1, 10, 8), glowMat(T, COL.heat, 0.07), Math.round(150 * k), 5) };
    buildPelvis(ctx, T, R);
    const pill = new T.Mesh(new T.CylinderGeometry(0.0045, 0.0045, 0.0025, 24), physMat(T, COL.pill, { roughness: 0.6 }, ctx.real)); pill.visible = false; pill.renderOrder = 1; R.add(pill); ctx.pill = pill;
    ld(ctx, T, "m/patient_f.txt").then(geo => { if (geo) onBody(ctx, T, geo); }).catch(e => { if (!ctx.dead) console.warn("menst-3d: body", e && e.message); });
  }
  // матка (крушовидна, 7,5 × 5 × 2,5 cm, антефлексия), шийка, влагалище, тръби с фимбрии, яйчници 3 × 2 × 1 cm
  function uterusGeo(T, lo) {
    const pr = [[0.01, -0.25], [0.75, -0.2], [1.15, 0.2], [1.25, 1.1], [1.3, 2.1], [1.45, 2.8], [1.85, 3.5], [2.25, 4.4], [2.5, 5.4], [2.5, 6.2], [2.2, 6.9], [1.5, 7.35], [0.6, 7.55], [0.01, 7.6]];
    const g = new T.LatheGeometry(new T.SplineCurve(pr.map(p => new T.Vector2(p[0], p[1]))).getPoints(lo ? 28 : 44), lo ? 28 : 44), p = g.attributes.position;
    for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i); let z = p.getZ(i); z *= 0.85 - 0.33 * sstep(2.6, 4.2, y); if (y > 2.8) z += 0.045 * (y - 2.8) * (y - 2.8);
      const cx = x * (1 + 0.07 * sstep(5.6, 6.8, y) * Math.abs(x) / 2.5); p.setXYZ(i, cx, y + 0.04 * Math.sin(x * 3 + z * 2), z); }
    g.computeVertexNormals(); return g;
  }
  function buildPelvis(ctx, T, R) {
    const PG = new T.Group(); PG.scale.setScalar(0.01); PG.rotation.x = 0.85; PG.visible = false; R.add(PG); ctx.PG = PG; const real = ctx.real;
    const gt = grainTex(T, "#c8a0a6", 5, [3, 3], 2600);
    const om = physMat(T, COL.org, { roughness: 0.45, clearcoat: 0.6, clearcoatRoughness: 0.28, bumpMap: gt, bumpScale: 0.02, emissive: lin(T, COL.org), emissiveIntensity: 0.16 }, real);
    const ut = new T.Mesh(uterusGeo(T, ctx.low), om); ut.renderOrder = 1; PG.add(ut); ctx.utM = ut;
    const tb = [];
    [-1, 1].forEach(s => {
      tb.push(staticTube(T, [[s * 2.2, 6.6, 0], [s * 3.8, 7.15, -0.4], [s * 5.6, 7.25, -1.0], [s * 7.1, 6.4, -1.6], [s * 7.0, 5.2, -2.0]], u => 0.16 + 0.2 * sstep(0.25, 0.7, u) + 0.32 * sstep(0.86, 1, u), 40, 10));
      for (let f = 0; f < 6; f++) { const a = f / 6 * 6.283, d = [Math.cos(a) * 0.4, -0.5, Math.sin(a) * 0.4]; tb.push(staticTube(T, [[s * 7.0 + d[0] * 0.6, 5.15, -2.0 + d[2] * 0.6], [s * 7.0 + d[0] * 1.6, 4.7, -2.0 + d[2] * 1.6], [s * (6.8 + d[0] * 1.2), 4.0, -2.0 + d[2] * 2]], u => 0.11 * (1 - 0.7 * u), 10, 5)); }
      tb.push(staticTube(T, [[s * 2.1, 5.9, -0.4], [s * 3.4, 5.0, -1.0], [s * 4.5, 4.0, -1.45]], () => 0.18, 16, 8));     // собствена връзка на яйчника
      tb.push(lumpy(T, 1, s * OVL[0], OVL[1], OVL[2], 4 + s, 0.55, 1.5, 1.0, 0.07, 24));                                    // яйчник
    });
    const t = new T.Mesh(merge(T, tb), om); t.renderOrder = 1; PG.add(t);
  }
  function skinShader(m, U) {
    m.onBeforeCompile = sh => { sh.uniforms.uOp = U.uOp; sh.fragmentShader = sh.fragmentShader.replace("#include <common>", "#include <common>\nuniform float uOp;")
      .replace("#include <dithering_fragment>", "#include <dithering_fragment>\n{float fr=pow(1.0-abs(dot(normalize(vNormal),normalize(vViewPosition))),1.7);gl_FragColor.a=mix(uOp,0.96,fr);}"); };
  }
  function onBody(ctx, T, g) {
    if (ctx.dead) return; const R = ctx.bR, real = ctx.real;
    g.computeVertexNormals(); const P = g.attributes.position.array, n = P.length / 3;
    let top = -9, zNF = -9, zB = 9, zF = -9;
    for (let i = 0; i < n; i++) { const x = P[3 * i], y = P[3 * i + 1], z = P[3 * i + 2]; if (y > top) top = y;
      if (Math.abs(x) < 0.02 && Math.abs(y - YI) < 0.005 && z > zNF) zNF = z;
      if (Math.abs(x) < 0.03 && y > 0.83 && y < 0.87) { if (z < zB) zB = z; if (z > zF) zF = z; } }
    if (zNF < -1) zNF = 0.058; if (zB > 1) { zB = -0.09; zF = 0.115; }
    const zG = ctx.zG = zNF - 0.011;
    const axZ = (y0, wx) => { let a = 9, b = -9; for (let i = 0; i < n; i++) { const x = P[3 * i], y = P[3 * i + 1], z = P[3 * i + 2]; if (Math.abs(x) < wx && Math.abs(y - y0) < 0.012) { if (z < a) a = z; if (z > b) b = z; } } return a < b ? (a + b) / 2 : 0; };
    const z36 = axZ(0.36, 0.07), z48 = axZ(0.5, 0.07), z30 = axZ(0.3, 0.07);
    // --- кожа: полупрозрачна по Френел (учебен манекен) ---
    const U = ctx.skinU = { uOp: { value: 0.16 } };
    const pre = new T.Mesh(g, new T.MeshBasicMaterial({ colorWrite: false, depthWrite: true, transparent: true, polygonOffset: true, polygonOffsetFactor: 1, polygonOffsetUnits: 2 })); pre.renderOrder = 2.5; R.add(pre);
    const sm = real ? new T.MeshPhysicalMaterial({ vertexColors: true, roughness: 0.56, clearcoat: ctx.low ? 0 : 0.14, clearcoatRoughness: 0.5, envMapIntensity: 0.5, transparent: true, depthWrite: true })
      : new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.8, envMapIntensity: 0.2, transparent: true, depthWrite: true });
    skinShader(sm, U); sm.depthFunc = T.LessEqualDepth; const skin = new T.Mesh(g, sm); skin.renderOrder = 3; R.add(skin);
    // --- стол: моделът е в седнала поза ---
    let yb = 9, yf = 9, zb = 9, zk = -9;
    for (let i = 0; i < n; i++) { const x = P[3 * i], y = P[3 * i + 1], z = P[3 * i + 2];
      if (y < yf) yf = y;
      if (Math.abs(x) < 0.2 && z > -0.16 && z < 0.14 && y < 0.15 && y < yb) yb = y;
      if (Math.abs(x) < 0.12 && y > 0.2 && y < 0.45 && z < zb) zb = z;
      if (Math.abs(x) < 0.25 && y > -0.05 && y < 0.25 && z > zk) zk = z; }
    {
      const z0 = zb - 0.02, z1 = Math.min(zk - 0.05, z0 + 0.48), wS = 0.48, tS = 0.045, yS = yb - 0.004;
      const rr = (w, h, r) => { const s = new T.Shape(), x = -w / 2, y = -h / 2; s.moveTo(x + r, y); s.lineTo(x + w - r, y); s.quadraticCurveTo(x + w, y, x + w, y + r); s.lineTo(x + w, y + h - r); s.quadraticCurveTo(x + w, y + h, x + w - r, y + h); s.lineTo(x + r, y + h); s.quadraticCurveTo(x, y + h, x, y + h - r); s.lineTo(x, y + r); s.quadraticCurveTo(x, y, x + r, y); return s; };
      const ex = { depth: tS, bevelEnabled: true, bevelThickness: 0.012, bevelSize: 0.012, bevelSegments: 3, curveSegments: 6 };
      const cm = physMat(T, 0x3d4248, { roughness: 0.78 }, real), lm = physMat(T, 0x9aa1a8, { roughness: 0.32, metalness: 0.85 }, real), ch = new T.Group();
      const seat = new T.Mesh(new T.ExtrudeGeometry(rr(wS, z1 - z0, 0.05), ex), cm); seat.rotation.x = Math.PI / 2; seat.position.set(0, yS, (z0 + z1) / 2); ch.add(seat);
      const bH = 0.42, back = new T.Mesh(new T.ExtrudeGeometry(rr(wS * 0.92, bH, 0.05), Object.assign({}, ex, { depth: 0.035 })), cm); back.position.set(0, yS + 0.06 + bH / 2, z0 - 0.07); back.rotation.x = -0.12; ch.add(back);
      const lgG = new T.CylinderGeometry(0.013, 0.011, 1, 12), hL = yS - tS - yf;
      [[-1, z0 + 0.04], [1, z0 + 0.04], [-1, z1 - 0.04], [1, z1 - 0.04]].forEach(([sx, z]) => { const l = new T.Mesh(lgG, lm); l.scale.y = hL; l.position.set(sx * (wS / 2 - 0.04), yf + hL / 2, z); ch.add(l); });
      [-1, 1].forEach(sx => { const p = new T.Mesh(lgG, lm); p.scale.y = 0.5; p.position.set(sx * (wS / 2 - 0.06), yS + 0.18, z0 - 0.055); ch.add(p); });
      ch.traverse(o => { if (o.isMesh) o.renderOrder = 1; }); R.add(ch); ctx.chair = ch;
    }
    // --- таз: шийката над седалката, по средата между корема и кръста ---
    const yP = (yb < 1 ? yb : 0.02) + 0.12, zP = axZ(yP + 0.05, 0.025) - 0.006, PG = ctx.PG;
    PG.position.set(0, yP, zP); PG.visible = true; PG.updateMatrix();
    const toR = (a, b, c) => new T.Vector3(a, b, c).applyMatrix4(PG.matrix);
    const ovR = [toR(OVL[0], OVL[1], OVL[2]), toR(-OVL[0], OVL[1], OVL[2])], cerv = toR(0, -0.2, 0), fund = toR(0, 7.4, 0.9), body = toR(0, 4.8, 0.3);
    const vagE = cerv.clone().add(new T.Vector3(0, -0.05, 0.03));
    const vg = new T.Mesh(staticTube(T, [cerv.toArray(), [cerv.x, cerv.y - 0.026, cerv.z + 0.01], vagE.toArray()], u => 0.0085 * (0.85 + 0.15 * u), 20, 12), ctx.utM.material); vg.scale.set(1, 1, 1); vg.renderOrder = 1; R.add(vg);
    // --- мозък в черепа; хипоталамус и хипофиза от геометрията му ---
    const head = { top, zB, zF };
    const fin = Hp => { if (!ctx.dead) bodyAxis(ctx, T, Hp); };
    const fallback = () => { const m = new T.Mesh(lumpy(T, 1, 0, 0.84, (zB + zF) / 2 - 0.006, 3, 0.068, 0.06, 0.08, 0.05), shellMat(T, COL.brain, 0.2, {}, real)); m.renderOrder = 1.2; R.add(m); fin(new T.Vector3(0, 0.79, (zB + zF) / 2 + 0.012)); };
    ctx.bPa = { ovR, cerv, fund, body, zG, z48, z30, blood: [mkPath(T, [[cerv.x - 0.002, cerv.y, cerv.z], [cerv.x, cerv.y - 0.035, cerv.z + 0.014], vagE.toArray()], 20), mkPath(T, [[cerv.x + 0.002, cerv.y, cerv.z], [cerv.x + 0.002, cerv.y - 0.035, cerv.z + 0.01], [vagE.x + 0.003, vagE.y, vagE.z]], 20)] };
    ctx.bS = { blood: stream(ctx.bp.bl, ctx.bPa.blood, 30, { size: 0.0055, jit: 0.002, seed: 9, spin: 0.2 }) };
    const st = new T.Vector3(0.062, 0.375, z36 + 0.035); ctx.pill.position.copy(st); ctx.pill.rotation.set(0.4, 0.3, 0.2);
    const Nn = g.attributes.normal.array, Rn = RNG(11), cand = [];
    for (let i = 0; i < n; i += 7) if (Nn[3 * i + 1] > 0.25 && P[3 * i + 1] > 0.05) cand.push(i);
    const NH = ctx.bp.heat.max, hs = new Float32Array(NH * 4);
    for (let q = 0; q < NH; q++) { const i = cand[Math.floor(Rn() * cand.length)] || 0; hs[4 * q] = P[3 * i]; hs[4 * q + 1] = P[3 * i + 1]; hs[4 * q + 2] = P[3 * i + 2]; hs[4 * q + 3] = Rn(); }
    ctx.heatSrc = hs;
    ctx.bA = Object.assign(ctx.bA || {}, { ov: ovR[0].clone().add(new T.Vector3(0.022, -0.004, 0.012)), ut: fund.clone().add(new T.Vector3(-0.01, 0.022, 0.02)), heat: new T.Vector3(-0.1, top + 0.03, 0.0), pill: new T.Vector3(0.075, 0.37, z36 + 0.06),
      fl: new T.Vector3(0.052, 0.5, z48 + 0.01), e2: new T.Vector3(-0.045, 0.32, z30 + 0.01) });
    if (window.ORG && ORG.load) {
      ORG.load("brain", { transparent: true, opacity: real ? 0.3 : 0.34, clearcoat: 0.3 }).then(o => {
        if (ctx.dead) { if (o.userData.dispose) o.userData.dispose(); return; }
        fin(placeBrain(ctx, T, R, o, head)); orgUse(ctx, "body", "brain");
      }).catch(e => { if (!ctx.dead) { console.warn("menst-3d: brain", e && e.message); fallback(); } });
    } else fallback();
    if (ctx.msg) { ctx.msg.remove(); ctx.msg = null; }
  }
  // мозък: предната посока по мозъчния ствол, после завъртане към +z и вписване в черепа (както в hpaxis-3d)
  function placeBrain(ctx, T, R, o, head) {
    const h = new T.Group(); h.add(o); h.rotation.y = 0.888; ORG.fit(h, 1);
    o.traverse(m => { if (m.isMesh) { m.material.depthWrite = false; m.renderOrder = 1.2; } });
    const B = new T.Group(); B.add(h); B.updateMatrixWorld(true);
    const pts = [], v = new T.Vector3();
    h.traverse(m => { if (!m.isMesh) return; m.updateMatrixWorld(true); const a = m.geometry.attributes.position, st = Math.max(1, Math.floor(a.count / 3000)); for (let i = 0; i < a.count; i += st) pts.push(v.fromBufferAttribute(a, i).applyMatrix4(m.matrixWorld).clone()); });
    let bb = new T.Box3().setFromPoints(pts); const Hh = bb.max.y - bb.min.y;
    let sx = 0, c = 0; pts.forEach(p => { if (p.y < bb.min.y + 0.2 * Hh) { sx += p.x; c++; } }); const xb = c ? sx / c : 0;
    if (xb < (bb.min.x + bb.max.x) / 2) { h.rotation.y += Math.PI; h.position.x = -h.position.x; h.position.z = -h.position.z; pts.forEach(p => { p.x = -p.x; p.z = -p.z; }); bb = new T.Box3().setFromPoints(pts); }
    const Lx = bb.max.x - bb.min.x, zc = (bb.min.z + bb.max.z) / 2, hxp = bb.min.x + 0.43 * Lx;
    let yv = 9; pts.forEach(p => { if (Math.abs(p.x - hxp) < 0.04 * Lx && Math.abs(p.z - zc) < 0.06 * Lx && p.y < yv && p.y > bb.min.y + 0.18 * Hh) yv = p.y; });
    if (yv > 8) yv = bb.min.y + 0.33 * Hh;
    const Hf = new T.Vector3(hxp, yv + 0.035 * Lx, zc);
    const Lb = clamp(0.8 * (head.zF - head.zB), 0.14, 0.18), k = Lb / Lx; B.rotation.y = Math.PI / 2; B.scale.setScalar(k);
    const cy = (bb.min.y + bb.max.y) / 2, cz = (head.zB + head.zF) / 2 - 0.006, yTop = head.top - 0.014, ccx = (bb.min.x + bb.max.x) / 2;
    B.position.set(-k * zc, yTop - k * (bb.max.y - cy) - k * cy, cz + k * ccx);
    R.add(B); B.updateMatrixWorld(true);
    ctx.brain = B; return new T.Vector3(k * Hf.z, k * Hf.y, -k * Hf.x).add(B.position);
  }
  function bodyAxis(ctx, T, H) {
    const R = ctx.bR, real = ctx.real, P = H.clone().add(new T.Vector3(0, -0.013, 0.004)), A = ctx.bPa; if (!A) return; const zg = A.zG;
    ctx.hypM = new T.Mesh(lumpy(T, 0.0065, H.x, H.y, H.z, 5, 1.2, 0.8, 1.0, 0.08), physMat(T, COL.brain, { roughness: 0.45, emissive: lin(T, COL.gnrh), emissiveIntensity: 0.3 }, real)); ctx.hypM.renderOrder = 1; R.add(ctx.hypM);
    const pit = new T.Group(); pit.position.copy(P); R.add(pit);
    ctx.pitM = new T.Mesh(lumpy(T, 0.0048, 0, 0, 0.0016, 6, 1.25, 0.8, 0.85, 0.06), physMat(T, COL.ant, { roughness: 0.45, emissive: lin(T, COL.lh), emissiveIntensity: 0.3 }, real)); pit.add(ctx.pitM);
    pit.add(new T.Mesh(lumpy(T, 0.0035, 0, 0.0004, -0.0034, 7, 1, 0.85, 0.8, 0.06), physMat(T, COL.post, { roughness: 0.5 }, real)));
    R.add(new T.Mesh(tube(T, [[H.x, H.y - 0.004, H.z], [P.x, P.y + 0.005, P.z - 0.001], [P.x, P.y + 0.002, P.z - 0.002]], 0.0012, 8, 8), physMat(T, COL.post, { roughness: 0.5 }, real)));
    ctx.hypG = new T.Mesh(new T.SphereGeometry(0.012, 20, 14), glowMat(T, COL.gnrh, 0.1)); ctx.hypG.position.copy(H); ctx.hypG.renderOrder = 1.5; R.add(ctx.hypG);
    // пътища: GnRH (хипоталамус → хипофиза), FSH/LH (хипофиза → шия → гърди → корем → яйчници), E2/P4 (яйчници → хипоталамус и хипофиза; яйчници → матка)
    const down = (s, ov) => mkPath(T, [P.toArray(), [P.x + s * 0.008, P.y - 0.03, P.z - 0.018], [s * 0.022, YI + 0.01, zg - 0.03], [s * 0.05, 0.5, A.z48], [s * 0.06, 0.32, A.z30], [ov.x * 0.75, ov.y + 0.03, ov.z + 0.005], ov.toArray()], 80);
    const up = (s, ov, end) => mkPath(T, [ov.toArray(), [ov.x * 0.55, ov.y + 0.04, ov.z - 0.01], [s * 0.035, 0.3, A.z30 - 0.02], [s * 0.03, 0.5, A.z48 - 0.02], [s * 0.015, YI + 0.02, zg - 0.025], [end.x + s * 0.008, end.y - 0.022, end.z - 0.01], end.toArray()], 80);
    const [oL, oR] = A.ovR;
    A.gn = [mkPath(T, [H.toArray(), [H.x + 0.002, H.y - 0.007, H.z + 0.002], P.toArray()], 20), mkPath(T, [[H.x - 0.002, H.y, H.z], [H.x - 0.001, H.y - 0.008, H.z + 0.001], [P.x - 0.001, P.y + 0.001, P.z]], 20)];
    A.dn = [down(1, oL), down(-1, oR)]; A.up = [up(-1, oL, P), up(1, oR, H)]; A.ut = [mkPath(T, [oL.toArray(), [oL.x * 0.5, oL.y + 0.012, oL.z + 0.01], A.body.toArray()], 30), mkPath(T, [oR.toArray(), [oR.x * 0.5, oR.y + 0.012, oR.z + 0.01], A.body.toArray()], 30)];
    A.hcg = [mkPath(T, [A.fund.toArray(), [oL.x * 0.6, oL.y + 0.02, oL.z + 0.01], oL.toArray()], 30), mkPath(T, [A.fund.toArray(), [oR.x * 0.6, oR.y + 0.02, oR.z + 0.01], oR.toArray()], 30)];
    const B = ctx.bS, sz = 0.012;
    B.gn = stream(ctx.bp.gn, A.gn, 30, { size: 0.0045, jit: 0.0008, seed: 3 });
    B.fsh = stream(ctx.bp.fsh, A.dn, 60, { size: sz, jit: 0.004, seed: 4 }); B.lh = stream(ctx.bp.lh, A.dn, 70, { size: sz, jit: 0.004, seed: 5 });
    B.e2 = stream(ctx.bp.e2, A.up, 48, { size: sz, jit: 0.004, seed: 6 }); B.p4 = stream(ctx.bp.p4, A.up, 48, { size: sz, jit: 0.004, seed: 7 });
    B.e2u = stream(ctx.bp.e2, A.ut, 12, { size: 0.007, jit: 0.003, seed: 8 }); B.p4u = stream(ctx.bp.p4, A.ut, 12, { size: 0.007, jit: 0.003, seed: 10 });
    B.hcg = stream(ctx.bp.hcg, A.hcg, 40, { size: sz, jit: 0.003, seed: 12 });
    ctx.bA = Object.assign(ctx.bA || {}, { pit: new T.Vector3(P.x, P.y - 0.014, P.z + 0.014), fb: new T.Vector3(-0.03, P.y - 0.03, P.z + 0.01) });
  }
  function updBody(ctx, S, dt, t, i) {
    const k = ctx.bk, B = ctx.bS, P = ctx.bp, gp = ctx.gT;
    if (ctx.skinU) ctx.skinU.uOp.value += (0.16 - ctx.skinU.uOp.value) * Math.min(1, dt * 4);
    const env = Math.exp(-Math.pow(gp * 1.6, 2));
    if (ctx.hypM) { ctx.hypM.material.emissiveIntensity = 0.12 + 0.5 * env; ctx.hypG.material.opacity = 0.03 + 0.1 * env; ctx.pitM.material.emissiveIntensity = 0.12 + 0.25 * clamp(S.LH / 15, 0, 2); }
    if (B) {
      runS(B.blood, 12 * clamp(S.flow / 12, 0, 2.5) * k, 0.25, dt, t);
      if (B.gn) {
        burst(B.gn, 26 * k, gp, 0.9);
        runS(B.fsh, 12 * clamp(S.FSH / 8, 0, 4) * k, 0.07, dt, t); runS(B.lh, 9 * clamp(S.LH / 8, 0, 7.5) * k, 0.07, dt, t);
        runS(B.e2, 12 * clamp(S.E2 / 150, 0, 3) * k, 0.07, dt, t); runS(B.p4, 12 * clamp(S.P4 / 9, 0, 3) * k, 0.07, dt, t);
        runS(B.e2u, 6 * clamp(S.E2 / 150, 0, 2), 0.18, dt, t); runS(B.p4u, 6 * clamp(S.P4 / 9, 0, 2), 0.18, dt, t);
        runS(B.hcg, 14 * clamp(lg(S.hCG) / 2.5, 0, 2.8) * k, 0.1, dt, t);
      }
    }
    if (ctx.pill) ctx.pill.visible = S.pill > 0.5;
    const hs = ctx.heatSrc, H = P.heat;
    if (hs && i === 6) { const f = clamp((S.BBT - 36.25) / 0.6, 0.1, 1.6), nh = Math.min(H.max, Math.round(H.max * 0.5 * f)), v = _v[2];
      for (let q = 0; q < nh; q++) { const u = (hs[4 * q + 3] + t * 0.11) % 1; v.set(hs[4 * q] + 0.02 * Math.sin(q * 1.7 + t * 1.3), hs[4 * q + 1] + 0.02 + 0.3 * u, hs[4 * q + 2] + 0.02 * Math.cos(q * 2.3 + t)); put(H, v, 0.055 * (0.4 + u) * Math.min(1, u * 6) * (1 - u), null); } }
    Object.keys(P).forEach(key => endP(P[key]));
  }

  // =====================================================================================
  // НИВО ГОНАДОТРОФ (1 единица = 1 µm): клетка ≈12 µm, ядро, GnRH рецептори + Gq, гранули FSH и LH, капиляр на вторичния портален плексус
  // =====================================================================================
  const CC = [0, 0.6, 0], CR = 6, NUC = [-1.4, 1.6, -0.4];
  function buildPit(ctx, T, G) {
    const S = lvl(ctx, G, "pit", 0.3), real = ctx.real, k = ctx.low ? 0.6 : 1;
    const cell = new T.Mesh(lumpy(T, CR, CC[0], CC[1], CC[2], 9, 1.08, 0.95, 0.9, 0.035, 40), shellMat(T, COL.gon, 0.17, {}, real)); cell.renderOrder = 4; S.add(cell);
    const nb = new T.Mesh(lumpy(T, 5.2, -11.2, -1.5, -5, 4, 1, 0.9, 0.9, 0.04, 28), shellMat(T, COL.gon, 0.12, {}, real)); nb.renderOrder = 4; S.add(nb);
    const nb2 = new T.Mesh(lumpy(T, 4.6, 11.5, 2.5, -4.5, 7, 1, 0.95, 0.9, 0.04, 28), shellMat(T, COL.gon, 0.1, {}, real)); nb2.renderOrder = 4; S.add(nb2);
    ctx.nucM = physMat(T, COL.nuc, { roughness: 0.5, transparent: true, opacity: 0.92, emissive: lin(T, COL.e2), emissiveIntensity: 0.05 }, real);
    S.add(new T.Mesh(lumpy(T, 2.5, NUC[0], NUC[1], NUC[2], 4, 1, 0.92, 0.95, 0.05, 30), ctx.nucM));
    const er = tube(T, [[-4.5, -2.6, 1.0], [-3.4, -2.2, 1.3], [-1.5, -2.8, 1.2], [0.6, -1.6, 1.4], [1.7, -0.9, 1.4], [2.7, 0.9, 0.9], [2.4, 2.8, 0.4]], 0.16, 60, 6);
    const erM = new T.Mesh(er, physMat(T, COL.gon, { roughness: 0.5, transparent: true, opacity: 0.7 }, real)); erM.renderOrder = 1; S.add(erM);
    // GnRH рецептори (GPCR + Gq) по долната мембрана — към капиляра
    const rs = [], R = RNG(31); let tries = 0;
    while (rs.length < 8 && tries++ < 400) { const th = R() * Math.PI * 2, y = -0.95 + R() * 0.8, r = Math.sqrt(1 - y * y), d = new T.Vector3(r * Math.cos(th), y, r * Math.sin(th)); if (d.z < -0.2 || Math.abs(d.x) > 0.8) continue;
      rs.push(slot(T, [CC[0] + d.x * CR * 1.08, CC[1] + d.y * CR * 0.95, CC[2] + d.z * CR * 0.9], [d.x, d.y, d.z])); }
    ctx.rSl = rs; ctx.gR = protInst(ctx, T, S, rs, COL.gnrh, 1.2, GPCR, { seed: 8, em: 0.12 });
    // капиляр: фенестриран ендотел, еритроцити
    S.add(Object.assign(new T.Mesh(tube(T, [[-13, -9.6, 0], [0, -9.4, 0], [13, -9.6, 0]], 2.9, 40, 28), shellMat(T, COL.cap, 0.1, { envMapIntensity: 0.4 }, real)), { renderOrder: 5 }));
    const gm = hex => pmat(T, hex, { roughness: 0.38, emissiveIntensity: 0.2 });
    ctx.tp = { rbc: pool(T, S, molGeo(T, "rbc"), physMat(T, COL.rbc, { roughness: 0.62, clearcoat: 0.2, envMapIntensity: 0.4 }, real), 24, 1),
      gn: pool(T, S, molGeo(T, "pep"), pmat(T, COL.gnrh, { emissiveIntensity: 0.3 }), 70, 1), gF: pool(T, S, new T.SphereGeometry(1, 14, 10), gm(COL.fsh), 70, 1), gL: pool(T, S, new T.SphereGeometry(1, 14, 10), gm(COL.lh), 90, 1),
      e2: pool(T, S, molGeo(T, "ster"), pmat(T, COL.e2, { emissiveIntensity: 0.2 }), 30, 1), inh: pool(T, S, molGeo(T, "gp"), pmat(T, COL.inh, { emissiveIntensity: 0.1 }), 30, 1) };
    const rb = []; for (let j = 0; j < 3; j++) rb.push(mkPath(T, [[-13, -9.5 + (j - 1) * 0.9, (j - 1) * 0.7], [13, -9.5 + (j - 1) * 0.7, (1 - j) * 0.5]]));
    ctx.tsR = stream(ctx.tp.rbc, rb, 12, { size: 2.1, fade: 0.05, spin: 0.15, seed: 2 });
    ctx.tsG = stream(ctx.tp.gn, rs.map((s, j) => mkPath(T, [[-7 + j * 1.6, -9.5, 0.6], [s.p.x + s.n.x * 2.4, s.p.y + s.n.y * 2.4, s.p.z + s.n.z * 2.4], [s.p.x + s.n.x * 0.7, s.p.y + s.n.y * 0.7, s.p.z + s.n.z * 0.7]], 24)), Math.round(70 * k), { size: 0.34, jit: 0.25, seed: 4 });
    // секреция: FSH — от лявата половина, LH — от дясната (една клетка прави и двата хормона)
    const ex = (x0, j) => mkPath(T, [[x0 + j * 0.5, -1.4 + j * 0.3, 0.6], [x0 + 0.8 + j * 0.6, -4.0, 0.9], [x0 + 1.2 + j * 0.7, -5.4, 0.9], [x0 + 2 + j, -7.2, 0.8], [x0 + 3.5 + j, -8.8, 0.6], [13, -9.4, 0.4]], 40);
    ctx.tsF = stream(ctx.tp.gF, [ex(-3.6, 0), ex(-3.2, 1), ex(-2.6, 2)], Math.round(60 * k), { size: 0.22, jit: 0.25, seed: 6, fade: 0.05, spin: 0 });
    ctx.tsL = stream(ctx.tp.gL, [ex(0.6, 0), ex(1.1, 1), ex(1.6, 2)], Math.round(80 * k), { size: 0.22, jit: 0.25, seed: 7, fade: 0.05, spin: 0 });
    ctx.tsE = stream(ctx.tp.e2, [mkPath(T, [[-9, -9.0, 1.0], [-5.2, -6.0, 1.4], [-3.4, -1.8, 1.2], [NUC[0] - 0.6, NUC[1] - 1.6, NUC[2] + 1.2]], 30), mkPath(T, [[-5, -8.8, 1.0], [-2.4, -5.6, 1.6], [-0.8, -0.8, 1.5], [NUC[0] + 0.5, NUC[1] - 1.4, NUC[2] + 1.4]], 30)], Math.round(26 * k), { size: 0.34, jit: 0.15, seed: 8 });
    ctx.tsI = stream(ctx.tp.inh, [mkPath(T, [[4, -9.0, 1.2], [5.2, -6.6, 1.8], [5.6, -4.4, 2.0]], 20), mkPath(T, [[7, -8.8, 0.8], [6.6, -6.4, 1.2], [6.3, -3.4, 1.4]], 20)], Math.round(26 * k), { size: 0.3, jit: 0.12, seed: 9, fade: 0.2 });
    // запас гранули под мембраната
    const gs = [], R2 = RNG(41); for (let j = 0; j < 80; j++) { const left = j & 1, th = -Math.PI / 2 + (left ? -0.6 : 0.6) + (R2() - 0.5) * 1.3, r = CR * (0.62 + 0.28 * R2()); gs.push(new T.Vector3(CC[0] + r * Math.cos(th) * 1.05, CC[1] + r * Math.sin(th) * 0.9, (R2() - 0.3) * 3.4)); }
    ctx.grS = gs;
    const sc = scaleBar(T, 5, "5 µm", 0.7); if (sc) { sc.position.set(-11, -13.4, 2); S.add(sc); }
    ctx.tA = { cell: new T.Vector3(-4.8, 6.0, 1.5), gp: new T.Vector3(-5.2, -11.6, 2.4), fsh: new T.Vector3(-5.4, -3.2, 2.4), lh: new T.Vector3(5.0, -2.6, 2.4), inh: new T.Vector3(7.6, -6.0, 1.6) };
  }
  function updPit(ctx, S, dt, t) {
    const P = ctx.tp, nF = clamp(S.FSH / 8, 0, 4), nL = clamp(S.LH / 8, 0, 8), gp = ctx.gT, after = Math.exp(-Math.pow((gp - 0.9) * 1.5, 2));
    runS(ctx.tsR, 9, 0.05, dt, t); burst(ctx.tsG, 70, gp, 0.85);
    ctx.gR.material.emissiveIntensity = 0.06 + 0.4 * Math.exp(-Math.pow((gp - 0.95) * 2.4, 2));
    runS(ctx.tsF, 11 * nF, 0.07, dt, t); runS(ctx.tsL, 9 * nL * (0.55 + 0.45 * after) + 3 * clamp(S.surge, 0, 1), 0.07 + 0.05 * clamp(S.surge, 0, 1), dt, t);
    runS(ctx.tsE, 8 * clamp(S.E2 / 100, 0, 3.2), 0.1, dt, t); runS(ctx.tsI, 8 * clamp((S.InhA + S.InhB) / 70, 0, 3), 0.1, dt, t);
    ctx.nucM.emissiveIntensity = 0.04 + 0.12 * clamp(S.E2 / 150, 0, 2);
    const nG = Math.min(40, Math.round(6 * nF)), nLg = Math.min(40, Math.round(4 * nL));
    for (let j = 0; j < 80; j++) { const isL = !(j & 1), idx = j >> 1; if (isL ? idx < nLg : idx < nG) put(isL ? P.gL : P.gF, ctx.grS[j], 0.2, null); }
    Object.keys(P).forEach(key => endP(P[key]));
  }

  // =====================================================================================
  // НИВО ЯЙЧНИК (1 единица = 1 mm): 34 × 22 × 14 mm, разрез във фронталната равнина (остава задната половина);
  // кора с примордиални и антрални фоликули, медула със съдове, хилус; доминантен фоликул / жълто тяло; фуния на тръбата с фимбрии
  // =====================================================================================
  const OA = 17, OB = 11, OC = 7, OVA = 0.045, NHF = 14, SITES = [[7.5, 2.5], [5.5, -4.5], [-6, 3.5]], HIL = [-4, -10.6], FIMO = [20.5, 8.5, 1.0];
  const ovN = (x, y, z) => 0.5 * Math.sin(3.1 * x + 1.3) * Math.cos(2.7 * y - 0.4) + 0.3 * Math.sin(5.3 * y + 4.1 * z + 0.7) + 0.2 * Math.cos(7.1 * x - 3.3 * z) + 0.25 * Math.sin(13 * x + 11 * y + 0.5) * Math.sin(12 * z + 9 * y);
  const CUTGL = `{ vec2 p = vLP; vec2 en = vec2(p.x / ${OA.toFixed(1)}, p.y / ${OB.toFixed(1)}); float el = length(en); vec2 nn = en / max(el, 1e-4);
    float fr = 1.0 + ${OVA} * (0.5 * sin(3.1 * nn.x + 1.3) * cos(2.7 * nn.y - 0.4) + 0.3 * sin(5.3 * nn.y + 0.7) + 0.2 * cos(7.1 * nn.x) + 0.25 * sin(13.0 * nn.x + 11.0 * nn.y + 0.5) * sin(9.0 * nn.y));
    float io = el <= fr ? 1.0 : 0.0; vec3 col = diffuseColor.rgb;
    for (int i = 0; i < ${NHF}; i++) { vec4 h = uH[i]; if (h.w <= 0.0) continue; vec2 d = p - h.xy; float r = length(d); vec4 k = uK[i];
      if (k.x > 0.5) { float a = atan(d.y, d.x); float ro = h.w * (1.0 + 0.05 * sin(a * 9.0) + 0.025 * sin(a * 19.0)); if (r < ro) { io = 1.0; float q = r / ro;
          vec3 c = uCL * (0.9 + 0.07 * sin(a * 46.0 + q * 9.0) + 0.05 * sin(a * 13.0 - q * 20.0)); float fo = 0.46 + 0.05 * sin(a * 5.0 + 1.3) + 0.04 * sin(a * 13.0 + q * 6.0); c = mix(c, uCL * 0.56, smoothstep(fo + 0.03, fo - 0.1, q)); c *= 1.0 - 0.28 * smoothstep(0.86, 1.0, q); col = c; } }
      else { if (r < h.z) discard; if (r < h.w) { io = 1.0; float q = (r - h.z) / max(1e-3, h.w - h.z); vec3 c = q < 0.45 ? uGr : uTh; c *= 0.9 + 0.1 * sin(atan(d.y, d.x) * 31.0 + r * 7.0); col = mix(c, uAt, k.y); } }
    }
    if (io < 0.5) discard; diffuseColor.rgb = col; }`;
  function ovTex(T) {
    return canvasTex(T, 640, 500, (c, w, h) => {
      const X = x => (x + 28) / 56 * w, Y = y => (22 - y) / 44 * h, s = w / 56, R = RNG(77);
      c.fillStyle = "#b98a8e"; c.fillRect(0, 0, w, h);
      c.save(); c.translate(X(-2), Y(-3)); c.scale(1.7, 1); const gr = c.createRadialGradient(0, 0, 0, 0, 0, 8.5 * s); gr.addColorStop(0, "rgba(118,48,62,0.6)"); gr.addColorStop(0.7, "rgba(130,60,72,0.35)"); gr.addColorStop(1, "rgba(130,60,72,0)"); c.fillStyle = gr; c.beginPath(); c.arc(0, 0, 8.5 * s, 0, 6.283); c.fill(); c.restore();
      for (let k = 0; k < 2200; k++) { const x = X((R() - 0.5) * 40), y = Y((R() - 0.5) * 26), a = R() * 6.283, l = 2 + R() * 6; c.strokeStyle = R() < 0.5 ? `rgba(70,25,40,${0.08 + 0.1 * R()})` : `rgba(235,200,208,${0.06 + 0.08 * R()})`; c.lineWidth = 0.8 + R(); c.beginPath(); c.arc(x, y, l, a, a + 0.8 + R()); c.stroke(); }
      // медуларни съдове от хилуса: извити клонки и напречни срезове
      const vess = (x0, y0, dx, dy, n, wd) => { let x = x0, y = y0; c.beginPath(); c.moveTo(X(x), Y(y)); for (let j = 0; j < n; j++) { x += dx + (R() - 0.5) * 1.6; y += dy + (R() - 0.5) * 1.2; c.lineTo(X(x), Y(y)); } c.lineWidth = wd; c.stroke(); };
      for (let j = 0; j < 9; j++) { c.strokeStyle = j & 1 ? "rgba(84,26,40,0.75)" : "rgba(122,34,46,0.7)"; vess(HIL[0] + (R() - 0.5) * 2, HIL[1] + 0.6, (R() - 0.5) * 2.2, 1.3 + R() * 0.6, 7, 1.5 + R() * 2.5); }
      for (let j = 0; j < 26; j++) { const a = R() * 6.283, e = 0.15 + 0.45 * R(), x = X(-2 + Math.cos(a) * e * 13), y = Y(-3 + Math.sin(a) * e * 7), r = (0.25 + R() * 0.35) * s;
        c.fillStyle = "rgba(110,40,52,0.85)"; c.beginPath(); c.ellipse(x, y, r * 1.4, r, a, 0, 6.283); c.fill(); c.fillStyle = "rgba(50,12,22,0.9)"; c.beginPath(); c.ellipse(x, y, r * 0.7, r * 0.45, a, 0, 6.283); c.fill(); }
      // примордиални и първични фоликули в кората
      for (let j = 0; j < 220; j++) { const a = R() * 6.283, e = 0.8 + 0.15 * R(), x = X(OA * e * Math.cos(a)), y = Y(OB * e * Math.sin(a)), r = (0.18 + 0.16 * R()) * s;
        c.fillStyle = "rgba(214,176,186,0.85)"; c.beginPath(); c.arc(x, y, r, 0, 6.283); c.fill(); c.fillStyle = "rgba(96,58,82,0.85)"; c.beginPath(); c.arc(x, y, r * 0.38, 0, 6.283); c.fill(); }
      c.strokeStyle = "rgba(208,170,176,0.6)"; c.lineWidth = 0.5 * s; c.beginPath(); c.ellipse(X(0), Y(0), OA * 0.985 * s, OB * 0.985 * h / 44, 0, 0, 6.283); c.stroke();
      for (let k = 0; k < 5000; k++) { const v = R(), a = 0.05 + 0.12 * R(); c.fillStyle = v < 0.5 ? `rgba(40,12,24,${a})` : `rgba(250,215,222,${a * 0.6})`; c.beginPath(); c.arc(R() * w, R() * h, 0.6 + R() * 1.6, 0, 6.283); c.fill(); }
    }, null, true);
  }
  function buildOvary(ctx, T, G) {
    const S = lvl(ctx, G, "ovary", 0.25), real = ctx.real, lo = ctx.low, k = lo ? 0.6 : 1, R = RNG(53), O = ctx.ov = {};
    const gt = grainTex(T, "#d0a8ae", 13, [4, 4], 3000);
    // задна половина на яйчника: туника албугинея с неравна повърхност
    const sg = new T.SphereGeometry(1, lo ? 48 : 72, lo ? 30 : 44, Math.PI, Math.PI), sp = sg.attributes.position;
    for (let i = 0; i < sp.count; i++) { const X = sp.getX(i), Y = sp.getY(i), Z = sp.getZ(i), f = 1 + OVA * ovN(X, Y, Z); sp.setXYZ(i, OA * X * f, OB * Y * f, OC * Z * f); }
    sg.computeVertexNormals();
    S.add(new T.Mesh(sg, physMat(T, COL.strom, { roughness: 0.5, clearcoat: 0.55, clearcoatRoughness: 0.3, bumpMap: gt, bumpScale: 0.05 }, real)));
    // равнина на среза: строма (текстура) + фоликули (шейдър: кухина, гранулоза, тека; жълто тяло с гирлянда)
    const U = O.U = { uH: { value: [] }, uK: { value: [] }, uGr: { value: lin(T, COL.antral) }, uTh: { value: lin(T, 0xb47a86) }, uAt: { value: lin(T, COL.atr) }, uCL: { value: lin(T, COL.cl) } };
    for (let j = 0; j < NHF; j++) { U.uH.value.push(new T.Vector4()); U.uK.value.push(new T.Vector4()); }
    const cm = physMat(T, 0xffffff, { map: ovTex(T), bumpMap: gt, bumpScale: 0.03, roughness: 0.6, clearcoat: real ? 0.3 : 0, clearcoatRoughness: 0.4 }, real);
    cm.onBeforeCompile = sh => { Object.assign(sh.uniforms, U);
      sh.vertexShader = sh.vertexShader.replace("#include <common>", "#include <common>\nvarying vec2 vLP;").replace("#include <begin_vertex>", "#include <begin_vertex>\nvLP = position.xy;");
      sh.fragmentShader = sh.fragmentShader.replace("#include <common>", `#include <common>\nvarying vec2 vLP;\nuniform vec4 uH[${NHF}];\nuniform vec4 uK[${NHF}];\nuniform vec3 uGr;\nuniform vec3 uTh;\nuniform vec3 uAt;\nuniform vec3 uCL;`)
        .replace("#include <color_fragment>", "#include <color_fragment>\n" + CUTGL); };
    cm.customProgramCacheKey = () => "menstCut";
    const cut = new T.Mesh(new T.PlaneGeometry(56, 44, 1, 1), cm); cut.renderOrder = 1; S.add(cut);
    // кухини на фоликулите (вътрешна повърхност = гранулоза), изпъкнала стена на доминантния, жълто тяло отвън
    const hemG = new T.SphereGeometry(1, 28, 14, Math.PI, Math.PI);
    O.cav = new T.InstancedMesh(hemG, physMat(T, 0xffffff, { map: gt, bumpMap: gt, bumpScale: 0.06, roughness: 0.72, clearcoat: 0.25, clearcoatRoughness: 0.5, side: T.BackSide, emissive: lin(T, COL.antral), emissiveIntensity: 0.03, envMapIntensity: 0.25 }, real), NHF);
    O.cA = lin(T, COL.antral).multiplyScalar(0.62); O.cT = lin(T, COL.atr); O.cc = new T.Color(); O.cav.frustumCulled = false; O.cav.instanceMatrix.setUsage(T.DynamicDrawUsage); for (let j = 0; j < NHF; j++) O.cav.setColorAt(j, O.cA); S.add(O.cav);
    O.dfW = new T.Mesh(hemi(T, lo ? 36 : 56, 0.012, 0), physMat(T, 0xc08a95, { roughness: 0.38, clearcoat: 0.7, clearcoatRoughness: 0.22, bumpMap: gt, bumpScale: 0.02 }, real)); S.add(O.dfW);
    { O.clW = new T.Mesh(hemi(T, lo ? 40 : 64, 0.03, 1), physMat(T, COL.cl, { roughness: 0.45, clearcoat: 0.6, clearcoatRoughness: 0.25, emissive: lin(T, COL.cl), emissiveIntensity: 0.06, bumpMap: gt, bumpScale: 0.03 }, real)); S.add(O.clW); }
    O.halo = new T.Mesh(new T.SphereGeometry(1, 28, 18), glowMat(T, COL.lh, 0.1)); O.halo.renderOrder = 6; S.add(O.halo);
    // антрална кохорта: места в кората, раздалечени
    const coh = []; let tr = 0;
    while (coh.length < NHF - 2 && tr++ < 600) { const a = R() * 6.283, e = 0.5 + 0.32 * R(), x = OA * e * Math.cos(a), y = OB * e * Math.sin(a), d0 = 2 + 5.5 * R();
      if (Math.hypot(x - HIL[0], y - HIL[1]) < 5) continue; if (coh.some(c => Math.hypot(c[0] - x, c[1] - y) < (c[2] + d0) / 2 + 1.6)) continue; coh.push([x, y, d0, R() * 6]); }
    O.coh = coh;
    // хилус: яйчникова артерия и вена; собствена връзка на яйчника; маточна тръба с фуния и фимбрии
    const vm = (hex, rr) => physMat(T, hex, { roughness: 0.4, clearcoat: 0.6, clearcoatRoughness: 0.25 }, real);
    S.add(new T.Mesh(tube(T, [[HIL[0] + 0.8, HIL[1] + 0.8, -2.5], [HIL[0] - 1, HIL[1] - 4, -3], [-9, -20, -4], [-14, -27, -5]], 0.9, 30, 10), vm(COL.vesA)));
    S.add(new T.Mesh(tube(T, [[HIL[0] - 1, HIL[1] + 0.8, -3.5], [HIL[0] - 3.5, HIL[1] - 4, -4.2], [-12, -19, -5.5], [-18, -25, -6]], 1.3, 30, 10), vm(COL.vesV)));
    S.add(new T.Mesh(tube(T, [[-OA + 0.6, -1.2, -2.5], [-22, -2.4, -3], [-31, -4, -3.5]], 1.6, 20, 12), physMat(T, 0xa77a80, { roughness: 0.55, clearcoat: 0.4, bumpMap: gt, bumpScale: 0.03 }, real)));
    const tm = physMat(T, COL.tube, { roughness: 0.42, clearcoat: 0.6, clearcoatRoughness: 0.28, bumpMap: gt, bumpScale: 0.04 }, real);
    const amp = [[-34, 15, -7], [-16, 18, -7], [2, 18.5, -6], [13, 16.5, -4], [19, 12.5, -1.5], FIMO];
    const cv = new T.CatmullRomCurve3(amp.map(p => V3(T, p)), false, "centripetal"), ta = flexTube(T, 80, lo ? 14 : 20);
    ta.set((u, o) => cv.getPoint(u, o), u => 2.1 + 3.6 * Math.pow(sstep(0.8, 1, u), 1.6)); const tubeM = new T.Mesh(ta.geo, tm); tubeM.material.side = T.DoubleSide; S.add(tubeM);
    // фимбрии: пръстовидни, от ръба на фунията; най-дългата (fimbria ovarica) стига горния полюс на яйчника
    const end = cv.getPoint(1), tg = cv.getTangent(1).normalize(), Nn = new T.Vector3().crossVectors(new T.Vector3(0, 0, 1), tg).normalize(), Bn = new T.Vector3().crossVectors(tg, Nn), fg = [], RF = RNG(91), NF = lo ? 16 : 24;
    for (let j = 0; j < NF; j++) { const a = j / NF * 6.283, rim = end.clone().addScaledVector(Nn, Math.cos(a) * 5.5).addScaledVector(Bn, Math.sin(a) * 5.5), rd = rim.clone().sub(end).normalize(), Lf = 2.6 + 3 * RF();
      const p1 = rim.clone().addScaledVector(tg, Lf * 0.45).addScaledVector(rd, Lf * 0.5), p2 = p1.clone().addScaledVector(tg, Lf * 0.35).addScaledVector(rd, Lf * 0.25).add(new T.Vector3(0, -Lf * 0.3, 0));
      fg.push(staticTube(T, [rim.clone().addScaledVector(rd, -0.4), p1, p2], u => 0.5 * (1 - 0.7 * u) + 0.07 * Math.sin(u * 17 + j), 14, 7)); }
    const top = [OA * 0.62, OB * 0.84, -1.5]; fg.push(staticTube(T, [end.clone().addScaledVector(Bn, -5).toArray(), [16.5, 10.5, 0.5], [13.5, 10.6, -0.8], top], u => 0.95 - 0.35 * u, 24, 8));
    S.add(new T.Mesh(merge(T, fg), physMat(T, 0xc47480, { roughness: 0.5, clearcoat: 0.5, clearcoatRoughness: 0.3, bumpMap: gt, bumpScale: 0.05 }, real)));
    O.fim = end.clone(); O.fimIn = cv.getPoint(0.9);
    // cumulus–ооцит (≈1 mm с разширен cumulus; ооцит 0,12 mm)
    O.coc = new T.Group(); S.add(O.coc);
    const cuG = []; for (let j = 0; j < 22; j++) { const a = j * 2.4, b = Math.acos(1 - 2 * (j + 0.5) / 22), r = 0.38 + 0.12 * Math.sin(j * 3.1); cuG.push(sph(T, 0.11 + 0.04 * Math.sin(j), r * Math.sin(b) * Math.cos(a), r * Math.cos(b), r * Math.sin(b) * Math.sin(a), 8)); }
    O.coc.add(new T.Mesh(merge(T, cuG), physMat(T, COL.antral, { roughness: 0.5, transparent: true, opacity: 0.85 }, real)));
    O.coc.add(new T.Mesh(new T.SphereGeometry(0.2, 18, 12), physMat(T, COL.oo, { roughness: 0.3, clearcoat: 0.8, emissive: lin(T, COL.oo), emissiveIntensity: 0.1 }, real)));
    O.coc.visible = false;
    // частици: FSH и LH от хилуса към фоликулите; E2, инхибин, P4 от фоликулите/жълтото тяло към хилуса; hCG към жълтото тяло
    const mol = (key, hex, n) => pool(T, S, molGeo(T, key), pmat(T, hex, { emissiveIntensity: 0.22 }), n, 7);
    O.p = { fsh: mol("gp", COL.fsh, 60), lh: mol("gp", COL.lh, 80), e2: mol("ster", COL.e2, 60), p4: mol("ster", COL.p4, 60), inh: mol("gp", COL.inh, 50), hcg: mol("gp", COL.hcg, 40),
      fl: pool(T, S, new T.SphereGeometry(1, 8, 6), physMat(T, COL.antral, { roughness: 0.2, transparent: true, opacity: 0.75, clearcoat: 0.8 }, real), 24, 7) };
    const H0 = [HIL[0], HIL[1] + 0.4, 0.35];
    const toF = (c, r) => { const dx = H0[0] - c[0], dy = H0[1] - c[1], l = Math.hypot(dx, dy) || 1, ex = [c[0] + dx / l * r, c[1] + dy / l * r, 0.35], m = [(H0[0] + ex[0]) / 2 + dy / l * 1.5 * (R() - 0.5), (H0[1] + ex[1]) / 2 - dx / l * 1.5 * (R() - 0.5), 0.45]; return [H0, m, ex]; };
    const fin = (pts, out) => mkPath(T, out ? pts.slice().reverse() : pts, 30);
    const cohP = coh.map(c => fin(toF(c, c[2] * 0.4), false)), siteIn = SITES.map(s => fin(toF(s, 6.5), false)), siteOut = SITES.map(s => fin(toF(s, 3), true));
    O.sF = stream(O.p.fsh, cohP.concat(siteIn), Math.round(60 * k), { size: 0.5, jit: 0.2, seed: 21 });
    O.sIB = stream(O.p.inh, coh.map(c => fin(toF(c, c[2] * 0.3), true)), Math.round(50 * k), { size: 0.45, jit: 0.2, seed: 22 });
    O.sL = siteIn.map((pa, j) => stream(O.p.lh, [pa, fin(toF(SITES[j], 7), false)], Math.round(80 * k), { size: 0.5, jit: 0.25, seed: 23 + j }));
    O.sE = siteOut.map((pa, j) => stream(O.p.e2, [pa], Math.round(60 * k), { size: 0.5, jit: 0.25, seed: 26 + j }));
    O.sP = siteOut.map((pa, j) => stream(O.p.p4, [pa, fin(toF(SITES[j], 2), true)], Math.round(60 * k), { size: 0.5, jit: 0.25, seed: 29 + j }));
    O.sIA = siteOut.map((pa, j) => stream(O.p.inh, [pa], Math.round(40 * k), { size: 0.45, jit: 0.3, seed: 32 + j }));
    O.sH = siteIn.map((pa, j) => stream(O.p.hcg, [pa], Math.round(40 * k), { size: 0.5, jit: 0.25, seed: 35 + j }));
    // път на ооцита при овулация: кухина → стигма → фимбрии → ампула
    O.ovP = SITES.map(s => { const c = new T.Vector3(s[0], s[1], -2), dir = new T.Vector3(FIMO[0] - s[0], FIMO[1] - s[1], 0).normalize(), st = c.clone().addScaledVector(dir, 10).setZ(1.5);
      return mkPath(T, [c.toArray(), st.toArray(), st.clone().lerp(O.fim, 0.5).add(new T.Vector3(0, 0, 3)).toArray(), O.fim.toArray(), O.fimIn.toArray()], 60); });
    const sc = scaleBar(T, 10, "10 mm", 1.6); if (sc) { sc.position.set(-17, -19, 1); S.add(sc); }
    O.A = { hil: new T.Vector3(H0[0] - 3, H0[1] - 2, 1) };
  }
  function updOvary(ctx, S, dt, t, i) {
    const O = ctx.ov, U = O.U, H = U.uH.value, K = U.uK.value, k = ctx.low ? 0.6 : 1;
    const df = SITES[ctx.dfSite], cs = SITES[ctx.clSite], rD = ctx.ovOn ? 0 : clamp(S.Dfol / 2, 0, 13), wD = 0.3 + 0.06 * rD, rC = ctx.clR;
    // доминантен фоликул (0) и жълто тяло (1)
    if (rD > 0.9) { H[0].set(df[0], df[1], rD - wD, rD); K[0].set(0, 0, 0, 0); } else H[0].set(0, 0, 0, 0);
    if (rC > 0.35) { H[1].set(cs[0], cs[1], 0, rC); K[1].set(1, 0, 0, 0); } else H[1].set(0, 0, 0, 0);
    const fN = clamp((S.FSH - 3) / 6, 0, 1.3), atr = sstep(0.45, 0.95, S.sel), nC = Math.min(NHF - 2, Math.round(S.afc));
    O.atrIdx = -1; O.antIdx = -1;
    for (let j = 0; j < NHF - 2; j++) { const c = O.coh[j], h = H[j + 2]; if (!c) { h.set(0, 0, 0, 0); continue; } let r = c[2] / 2 * (0.55 + 0.45 * fN) * (1 - 0.5 * atr);
      if (j >= nC || (rD > 0.9 && Math.hypot(c[0] - df[0], c[1] - df[1]) < rD + r + 0.6) || (rC > 0.35 && Math.hypot(c[0] - cs[0], c[1] - cs[1]) < rC + r + 0.6)) r = 0;
      const a = j % 3 === 0 ? 0.3 * atr : atr * (0.7 + 0.3 * Math.sin(c[3]));
      if (r > 0) { const w = 0.25 + 0.08 * r * (1 + atr); h.set(c[0], c[1], Math.max(0.05, (r - w) * (1 - 0.45 * a)), r); K[j + 2].set(0, a * 0.9, 0, 0); if (a > 0.5 && O.atrIdx < 0) O.atrIdx = j; if (a < 0.4 && O.antIdx < 0 && r > 1.2) O.antIdx = j; }
      else h.set(0, 0, 0, 0); }
    // кухини (инстанции): размер = антрума
    for (let j = 0; j < NHF; j++) { const h = H[j], ra = j === 1 ? 0 : h.w > 0 ? h.z : 0; _q[0].identity(); _v.s.set(ra, ra, Math.max(1e-4, ra * (j === 0 ? 0.9 : 0.75)));
      _m[0].compose(_v[0].set(h.x, h.y, 0), _q[0], ra > 0 ? _v.s : _v[4].set(1e-4, 1e-4, 1e-4)); O.cav.setMatrixAt(j, _m[0]);
      if (j > 1) { O.cc.copy(O.cA).lerp(O.cT, K[j].y); O.cav.setColorAt(j, O.cc); } }
    O.cav.instanceMatrix.needsUpdate = true; if (O.cav.instanceColor) O.cav.instanceColor.needsUpdate = true;
    O.cav.material.emissiveIntensity = 0.03 + 0.15 * clamp(S.arom, 0, 1);
    O.dfW.visible = rD > 0.9; if (O.dfW.visible) { O.dfW.position.set(df[0], df[1], -0.02); O.dfW.scale.set(rD, rD, rD * 0.9); }
    O.clW.visible = rC > 0.35; if (O.clW.visible) { O.clW.position.set(cs[0], cs[1], -0.02); O.clW.scale.set(rC, rC, rC * 0.85); O.clW.material.emissiveIntensity = 0.04 + 0.16 * clamp(S.CL, 0, 1.2); }
    const sg = clamp(S.surge, 0, 1); O.halo.visible = i === 4 && rD > 3 && sg > 0.02; if (O.halo.visible) { O.halo.position.set(df[0], df[1], 0); O.halo.scale.setScalar(rD * 1.12); O.halo.material.opacity = 0.03 + 0.12 * sg * (0.8 + 0.2 * Math.sin(t * 4)); }
    // cumulus–ооцит: в стената на зрелия фоликул; при овулация — по пътя към фимбриите
    const P = O.p, v = _v[1];
    if (ctx.ovOn) { const u = sstep(0, 4.5, ctx.ovT); pathAt(O.ovP[ctx.clSite], u, v); O.coc.position.copy(v); O.coc.scale.setScalar(1.3); O.coc.visible = ctx.ovT < 9;
      if (ctx.ovT < 1.8) { const st = O.ovP[ctx.clSite], R0 = 0.35 + 3.2 * ctx.ovT; pathAt(st, 0.22, _v[2]); for (let j = 0; j < 22; j++) { const a = j * 2.39, b = (j % 5) / 5 - 0.4; v.set(_v[2].x + Math.cos(a) * R0 * 0.5 + b, _v[2].y + Math.sin(a) * R0 * 0.5, _v[2].z + R0 * (0.4 + 0.3 * Math.sin(j))); put(P.fl, v, 0.3 * (1 - ctx.ovT / 1.8), null); } } }
    else if (rD > 4) { const ra = rD - wD; O.coc.position.set(df[0] - 0.55 * ra, df[1] - 0.55 * ra, -0.55 * ra); O.coc.scale.setScalar(1); O.coc.visible = true; }
    else O.coc.visible = false;
    // потоци
    const nF = clamp(S.FSH / 8, 0, 4), nL = clamp(S.LH / 8, 0, 8), nE = clamp(S.E2 / 120, 0, 3.5), nP = clamp(S.P4 / 8, 0, 3);
    if (i === 2) { runS(O.sF, 13 * nF * k, 0.08, dt, t); runS(O.sE[ctx.dfSite], 14 * nE * k * (rD > 2 ? 1 : 0.3), 0.08, dt, t); runS(O.sIB, 16 * clamp(S.InhB / 70, 0, 2.5) * k, 0.07, dt, t); }
    else { runS(O.sL[ctx.dfSite], 9 * nL * k * (rD > 2 ? 1 : 0.4), 0.09 + 0.05 * sg, dt, t); if (rC > 0.35) { runS(O.sP[ctx.clSite], 16 * nP * k, 0.08, dt, t); runS(O.sIA[ctx.clSite], 14 * clamp(S.InhA / 50, 0, 2.5) * k, 0.07, dt, t); runS(O.sH[ctx.clSite], 14 * clamp(lg(S.hCG) / 2.5, 0, 2.8) * k, 0.08, dt, t); }
      runS(O.sE[rC > 0.35 && rD < 4 ? ctx.clSite : ctx.dfSite], 12 * nE * k, 0.08, dt, t); }
    Object.keys(P).forEach(key => endP(P[key]));
  }

  // =====================================================================================
  // НИВО ФОЛИКУЛ (1 единица = 10 µm): срез през стената на доминантния фоликул — тека externa и interna с капиляри,
  // базална мембрана, гранулоза, cumulus oophorus, corona radiata, zona pellucida, ооцит; антрумът е отгоре
  // =====================================================================================
  const FW = 15.5, BMY = -2.2, TIY = -7.6, TEY = -10.4, OO = [0, 15.2], ROO = 5.2, RZP = 6.0, RCR = 7.3;
  const cumTop = x => 4.0 + 7.2 * Math.exp(-(x * x) / 27);
  const curv = (x, y) => y - x * x / 180;
  const capY = [x => -5.0 + 0.45 * Math.sin(x * 0.35 + 0.5), x => -9.4 + 0.3 * Math.sin(x * 0.28 + 1.7)], capR = [0.6, 0.5];
  function buildFol(ctx, T, G) {
    const S = lvl(ctx, G, "fol", 0.3), real = ctx.real, lo = ctx.low, R = RNG(17), k = lo ? 0.6 : 1, bev = 0.09;
    const nearCap = (x, y) => { let best = 99, bc = 0, bx = 0; for (let c = 0; c < 2; c++) for (let xx = x - 2; xx <= x + 2; xx += 0.1) { const d = Math.hypot(x - xx, y - capY[c](xx)) - capR[c]; if (d < best) { best = d; bc = c; bx = xx; } } return [best, bc, bx]; };
    const Sd = [], ty = [], add = (x, y, tt) => { Sd.push([x, y]); ty.push(tt); };
    for (let y = TEY + 0.45, r = 0; y <= TIY - 0.3; y += 0.85, r++) for (let x = -FW - 2.5; x <= FW + 2.5; x += 2.5) { const px = x + (r & 1) * 1.25 + (R() - 0.5) * 0.5, py = y + (R() - 0.5) * 0.18; if (nearCap(px, py)[0] < 0.25) continue; add(px, py, "te"); }
    for (let y = TIY + 0.55, r = 0; y <= BMY - 0.45; y += 1.12, r++) for (let x = -FW - 1.4; x <= FW + 1.4; x += 1.32) { const px = x + (r & 1) * 0.66 + (R() - 0.5) * 0.6, py = y + (R() - 0.5) * 0.45; if (nearCap(px, py)[0] < 0.4) continue; add(px, py, "ti"); }
    for (let y = BMY + 0.42, r = 0; y <= 12; y += 0.8, r++) for (let x = -FW - 1; x <= FW + 1; x += 0.93) { const px = x + (r & 1) * 0.46 + (R() - 0.5) * 0.42, py = y + (R() - 0.5) * 0.36; if (py > cumTop(px) - 0.3 || Math.hypot(px - OO[0], py - OO[1]) < RCR + 0.4) continue; add(px, py, "gr"); }
    const nC = Math.round(2 * Math.PI * 6.65 / 0.92); for (let j = 0; j < nC; j++) { const a = j / nC * 6.2832; add(OO[0] + Math.cos(a) * 6.65, OO[1] + Math.sin(a) * 6.65, "co"); }
    for (let j = 0; j < 44; j++) { const a = j / 44 * 6.2832; add(OO[0] + Math.cos(a) * 5.35, OO[1] + Math.sin(a) * 5.35, null); }
    for (let j = 0; j < nC; j++) { const a = (j + 0.5) / nC * 6.2832, x = OO[0] + Math.cos(a) * 8.0, y = OO[1] + Math.sin(a) * 8.0; if (y > cumTop(x) + 0.25) add(x, y, null); }
    for (let x = -FW - 2; x <= FW + 2; x += 0.6) { const y = cumTop(x) + 0.55; if (Math.hypot(x - OO[0], y - OO[1]) > RCR + 0.7) add(x, y, null); }
    const PL = voro(Sd, 1.7), CL = { te: lin(T, COL.thecE), ti: lin(T, COL.theca), gr: lin(T, COL.gran), co: lin(T, COL.gran) }, GT = [], GG = [], nuc = [];
    Sd.forEach((s, i) => { const tt = ty[i]; if (!tt) return; let P = PL[i];
      P = clipH(P, 1, 0, FW); P = clipH(P, -1, 0, FW);
      if (tt === "te" || tt === "ti") P = clipH(P, 0, 1, BMY - 0.08); else P = clipH(P, 0, -1, -(BMY + 0.08));
      if (tt === "te") P = clipH(P, 0, -1, -TEY);
      if (tt === "te" || tt === "ti") { const [dc, c, bx] = nearCap(s[0], s[1]); if (dc < 1.8) { const by = capY[c](bx), ex = s[0] - bx, ey = s[1] - by, el = Math.hypot(ex, ey) || 1; P = clipH(P, -ex / el, -ey / el, -((ex * bx + ey * by) / el + capR[c] + 0.08)); } }
      if (P.length < 3) return;
      let cx = 0, cy = 0; P.forEach(p => { cx += p[0]; cy += p[1]; }); cx /= P.length; cy /= P.length;
      const Q = P.map(p => [p[0], curv(p[0], p[1])]);
      (tt === "te" || tt === "ti" ? GT : GG).push(prism(T, Q, tt === "te" ? 0.05 : 0.045, 1.3, bev, CL[tt].clone().multiplyScalar(0.84 + 0.26 * R())));
      const a = tt === "co" ? Math.atan2(cy - OO[1], cx - OO[0]) : tt === "te" ? (R() - 0.5) * 0.3 : R() * 3;
      nuc.push([cx, curv(cx, cy), tt === "te" ? 0.62 : tt === "co" ? 0.42 : tt === "ti" ? 0.36 : 0.3, tt === "te" ? 0.15 : tt === "co" ? 0.24 : 0.28, a]); });
    const gt = grainTex(T, "#ece4e8", 41, [0.7, 0.7], 3600);
    ctx.fTM = physMat(T, 0xffffff, { vertexColors: true, map: gt, roughness: 0.72, clearcoat: real ? 0.22 : 0, clearcoatRoughness: 0.45, emissive: lin(T, COL.theca), emissiveIntensity: 0.05 }, real);
    ctx.fGM = physMat(T, 0xffffff, { vertexColors: true, map: gt, roughness: 0.68, clearcoat: real ? 0.25 : 0, clearcoatRoughness: 0.45, emissive: lin(T, COL.gran), emissiveIntensity: 0.05 }, real);
    S.add(new T.Mesh(merge(T, GT), ctx.fTM)); S.add(new T.Mesh(merge(T, GG), ctx.fGM));
    const nm = new T.InstancedMesh(new T.SphereGeometry(1, 12, 8), physMat(T, 0xffffff, { roughness: 0.62, clearcoat: real ? 0.2 : 0 }, real), nuc.length), cN = lin(T, COL.nuc), cc = new T.Color();
    nuc.forEach((n, i) => { _v.e.set(0, 0, n[4]); _q[0].setFromEuler(_v.e); _v.s.set(n[2], n[3], 0.1); _m[0].compose(_v[0].set(n[0], n[1], bev - 0.04), _q[0], _v.s); nm.setMatrixAt(i, _m[0]); cc.copy(cN).multiplyScalar(0.8 + 0.35 * R()); nm.setColorAt(i, cc); });
    nm.instanceMatrix.needsUpdate = true; if (nm.instanceColor) nm.instanceColor.needsUpdate = true; S.add(nm);
    // базална мембрана (тънка, PAS+)
    { const g = new T.BoxGeometry(2 * FW, 0.12, 1.45, 80, 1, 1), p = g.attributes.position; for (let i = 0; i < p.count; i++) p.setXYZ(i, p.getX(i), curv(p.getX(i), BMY + p.getY(i)), p.getZ(i) - 0.6); g.computeVertexNormals();
      S.add(new T.Mesh(g, physMat(T, COL.bm, { roughness: 0.5 }, real))); }
    // ооцит (срез: цилиндър с дебелината на среза), зародишно мехурче, zona pellucida
    const oy = curv(OO[0], OO[1]);
    const ooT = canvasTex(T, 256, 256, (c, w, h) => { c.fillStyle = "#c6a6b3"; c.fillRect(0, 0, w, h); const R0 = RNG(9); for (let j = 0; j < 2600; j++) { c.fillStyle = R0() < 0.6 ? `rgba(90,80,100,${0.08 + 0.12 * R0()})` : `rgba(255,255,255,${0.1 + 0.2 * R0()})`; c.beginPath(); c.arc(R0() * w, R0() * h, 0.6 + R0() * 1.8, 0, 6.283); c.fill(); } }, null, true);
    const ooG = new T.CylinderGeometry(ROO, ROO, 1.3, 56, 1); ooG.rotateX(Math.PI / 2); ooG.translate(OO[0], oy, -0.65 + bev * 0.5);
    S.add(new T.Mesh(ooG, physMat(T, 0xffffff, { map: ooT, roughness: 0.45, clearcoat: 0.5, emissive: lin(T, COL.oo), emissiveIntensity: 0.04 }, real)));
    const gv = new T.Mesh(new T.CircleGeometry(1.7, 40), physMat(T, 0xc4c9cf, { roughness: 0.4, clearcoat: 0.6 }, real)); gv.position.set(OO[0] + 1.3, oy + 0.9, bev + 0.02); S.add(gv);
    const ncl = new T.Mesh(new T.CircleGeometry(0.45, 24), physMat(T, 0x868e96, { roughness: 0.5 }, real)); ncl.position.set(OO[0] + 1.6, oy + 1.1, bev + 0.03); S.add(ncl);
    { const sh = new T.Shape(); sh.absarc(0, 0, RZP, 0, Math.PI * 2, false); const ho = new T.Path(); ho.absarc(0, 0, ROO + 0.02, 0, Math.PI * 2, true); sh.holes.push(ho);
      const zg = new T.ExtrudeGeometry(sh, { depth: 1.3, bevelEnabled: false, curveSegments: 48 }); zg.translate(OO[0], oy, -1.3 + bev);
      const zm = new T.Mesh(zg, physMat(T, COL.oo, { transparent: true, opacity: 0.5, roughness: 0.15, clearcoat: 0.9, depthWrite: false }, real)); zm.renderOrder = 3; S.add(zm); }
    // капиляри в теката (гранулозата е безсъдова) и еритроцити
    const caps = capY.map((f, c) => { const pts = []; for (let x = -FW - 0.3; x <= FW + 0.3; x += 1) pts.push([x, curv(x, f(x)), -0.65]); return pts; });
    caps.forEach((pts, c) => { const m = new T.Mesh(tube(T, pts, capR[c], 64, lo ? 12 : 18), shellMat(T, COL.cap, 0.22, { roughness: 0.35 }, real)); m.renderOrder = 4; S.add(m); });
    const capP = caps.map(p => mkPath(T, p, 60));
    // рецептори (не в мащаб): LHR по теката към капиляра, FSHR по базалната гранулоза
    const lhX = [-8, -2, 5.5], fsX = [-10, -4.5, 9];
    const lhS = lhX.map(x => slot(T, [x, curv(x, capY[0](x) + capR[0] + 0.18), 0.12], [0, -1, 0])), fsS = fsX.map(x => slot(T, [x, curv(x, BMY + 0.16), 0.12], [0, -1, 0]));
    protInst(ctx, T, S, lhS, COL.lh, 0.62, GPCR, { seed: 5, em: 0.15, ro: 5 }); protInst(ctx, T, S, fsS, COL.fsh, 0.62, GPCR, { seed: 6, em: 0.15, ro: 5 });
    const mol = (key, hex, n) => pool(T, S, molGeo(T, key), pmat(T, hex, { emissiveIntensity: 0.22 }), n, 7);
    ctx.fp = { rbc: pool(T, S, molGeo(T, "rbc"), physMat(T, COL.rbc, { roughness: 0.55, clearcoat: 0.2 }, real), 40, 1), lh: mol("gp", COL.lh, 50), fsh: mol("gp", COL.fsh, 50), a4: mol("ster", COL.a4, 60), e2: mol("ster", COL.e2, 80) };
    const zf = 0.3, C = (x, y, z) => [x, curv(x, y), z == null ? zf : z];
    ctx.fsR = stream(ctx.fp.rbc, capP, 34, { size: 0.75, fade: 0.04, spin: 0.2, seed: 2 });
    ctx.fsL = stream(ctx.fp.lh, lhX.map(x => mkPath(T, [C(x - 3.5, capY[0](x - 3.5), -0.65), C(x - 1, capY[0](x - 1), -0.2), C(x, capY[0](x) + 0.3), C(x, capY[0](x) + capR[0] - 0.05)], 24)), Math.round(50 * k), { size: 0.38, jit: 0.1, seed: 3, fade: 0.08 });
    ctx.fsF = stream(ctx.fp.fsh, fsX.map(x => mkPath(T, [C(x - 2.5, capY[0](x - 2.5), -0.65), C(x - 1.6, capY[0](x - 1.6) + 1.4), C(x - 0.6, BMY - 1.2), C(x, BMY - 0.3)], 30)), Math.round(50 * k), { size: 0.38, jit: 0.12, seed: 4, fade: 0.08 });
    const a4P = []; lhX.forEach((x, j) => { for (let q = 0; q < 2; q++) { const x2 = x + 1.2 + q * 1.6; a4P.push(mkPath(T, [C(x + 0.3 * q, capY[0](x) + 1.3), C(x + 0.6 + q, BMY - 1.0), C(x2 - 0.2, BMY + 0.3), C(x2, BMY + 1.6 + 0.8 * q)], 30)); } });
    ctx.fsA = stream(ctx.fp.a4, a4P, Math.round(60 * k), { size: 0.38, jit: 0.1, seed: 5 });
    const e2P = []; for (let j = 0; j < 7; j++) { const x = -12 + j * 4 + (j === 3 ? 0.8 : 0), yb = BMY + 1.8 + (j & 1) * 1.1, yt = Math.max(cumTop(x), j === 3 ? 13 : 0) + 3.5;
      e2P.push(mkPath(T, [C(x, yb), C(x + 0.5, (yb + yt) / 2), C(x + 1.2, yt)], 24)); if (j % 2 === 0) e2P.push(mkPath(T, [C(x, yb - 0.6), C(x - 0.6, BMY - 1.2), C(x - 1.4, capY[0](x - 1.4) + 0.2), C(x - 2.4, capY[0](x - 2.4), -0.4)], 24)); }
    ctx.fsE = stream(ctx.fp.e2, e2P, Math.round(80 * k), { size: 0.38, jit: 0.15, seed: 6 });
    const sc = scaleBar(T, 5, "50 µm", 0.55); if (sc) { sc.position.set(FW - 6, curv(FW - 4, TEY) - 1.6, 1.0); S.add(sc); }
    ctx.fA = { th: new T.Vector3(-12.5, curv(-12.5, -6.6), 0.5), gr: new T.Vector3(-12.3, curv(-12.3, 1.6), 0.5), a4: new T.Vector3(-1.2, curv(-1.2, BMY - 0.6), 0.6), e2: new T.Vector3(9.5, curv(9.5, 8.6), 0.5), oo: new T.Vector3(-3.2, oy + 3.4, 0.5) };
  }
  function updFol(ctx, S, dt, t) {
    const P = ctx.fp, nL = clamp(S.LH / 8, 0, 6), nF = clamp(S.FSH / 8, 0, 4), th = clamp(S.thec, 0, 1), ar = clamp(S.arom, 0, 1), big = sstep(4, 14, S.Dfol);
    ctx.fTM.emissiveIntensity = 0.02 + 0.2 * th; ctx.fGM.emissiveIntensity = 0.02 + 0.22 * ar * (0.4 + 0.6 * big);
    runS(ctx.fsR, 34, 0.04, dt, t); runS(ctx.fsL, 8 * nL, 0.1, dt, t); runS(ctx.fsF, 11 * nF, 0.08, dt, t);
    runS(ctx.fsA, 24 * clamp(S.A4, 0, 3) * th, 0.08, dt, t); runS(ctx.fsE, 22 * clamp(S.E2 / 120, 0, 3.4), 0.07, dt, t);
    Object.keys(P).forEach(key => endP(P[key]));
  }

  // =====================================================================================
  // НИВО ЕНДОМЕТРИУМ (1 единица = 0,5 mm): миометриум (сноповe гладка мускулатура, съдове), базален слой, функционален слой
  // с дебелина = endo; жлези и спирални артерии (извиват се при P4); при shed — лющене и кръв
  // =====================================================================================
  const EW = 11, EZ = 6, MY0 = -9, BA0 = -2, ER = 40;
  const ecv = x => -x * x / (2 * ER);
  function myoTex(T) {
    return canvasTex(T, 512, 256, (c, w, h) => { const R = RNG(61); c.fillStyle = "#b5525c"; c.fillRect(0, 0, w, h);
      for (let j = 0; j < 46; j++) { const x = R() * w, y = R() * h, a = (R() < 0.5 ? 0.15 : 1.5) + (R() - 0.5) * 0.6, L0 = 40 + R() * 90, W = 10 + R() * 22;
        c.save(); c.translate(x, y); c.rotate(a); c.fillStyle = R() < 0.5 ? "rgba(150,52,64,0.55)" : "rgba(196,104,114,0.45)"; c.beginPath(); c.ellipse(0, 0, L0, W, 0, 0, 6.283); c.fill();
        c.strokeStyle = "rgba(225,170,178,0.35)"; c.lineWidth = 1.2; c.stroke();
        for (let q = 0; q < 26; q++) { c.fillStyle = "rgba(70,24,40,0.55)"; c.beginPath(); c.ellipse((R() - 0.5) * L0 * 1.5, (R() - 0.5) * W * 1.3, 3 + R() * 3, 0.8, 0, 0, 6.283); c.fill(); } c.restore(); }
      for (let j = 0; j < 9; j++) { const x = R() * w, y = 30 + R() * (h - 60), r = 4 + R() * 7; c.fillStyle = "#8f2f3a"; c.beginPath(); c.arc(x, y, r * 1.7, 0, 6.283); c.fill(); c.fillStyle = "#3d0f16"; c.beginPath(); c.arc(x, y, r * 0.8, 0, 6.283); c.fill(); }
      for (let k = 0; k < 4000; k++) { c.fillStyle = R() < 0.5 ? `rgba(40,12,24,${0.05 + 0.1 * R()})` : `rgba(250,210,220,${0.04 + 0.06 * R()})`; c.beginPath(); c.arc(R() * w, R() * h, 0.6 + R() * 1.4, 0, 6.283); c.fill(); } }, null, true);
  }
  function basTex(T) {
    return canvasTex(T, 512, 128, (c, w, h) => { const R = RNG(63); c.fillStyle = "#8f3f4a"; c.fillRect(0, 0, w, h);
      for (let k = 0; k < 2600; k++) { c.fillStyle = `rgba(52,18,40,${0.35 + 0.3 * R()})`; c.beginPath(); c.ellipse(R() * w, R() * h, 1.2 + R() * 1.4, 0.9 + R(), R() * 3, 0, 6.283); c.fill(); }
      for (let j = 0; j < 22; j++) { const x = R() * w, y = 12 + R() * (h - 24), r = 4 + R() * 4; c.fillStyle = "#d48a96"; c.beginPath(); c.ellipse(x, y, r * 1.4, r, R() * 3, 0, 6.283); c.fill(); c.fillStyle = "#4a1626"; c.beginPath(); c.ellipse(x, y, r * 0.6, r * 0.4, 0, 0, 6.283); c.fill(); } }, null, true);
  }
  function buildEndo(ctx, T, G) {
    const S = lvl(ctx, G, "endo", 0.4), real = ctx.real, lo = ctx.low, R = RNG(29), k = lo ? 0.6 : 1, E = ctx.en = {};
    const box = (y0, y1, sx, sy, sz) => { const g = new T.BoxGeometry(2 * EW, y1 - y0, EZ, sx, sy, sz); g.translate(0, (y0 + y1) / 2, -EZ / 2); const p = g.attributes.position;
      for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i); p.setY(i, y + ecv(x) + (y < y0 + 0.01 ? 0.25 * Math.sin(x * 1.3) + 0.15 * Math.sin(x * 3.7 + p.getZ(i)) : 0)); } g.computeVertexNormals(); return g; };
    const mt = myoTex(T), bt = basTex(T);
    S.add(new T.Mesh(box(MY0, BA0, 44, 14, 12), physMat(T, 0xffffff, { map: mt, bumpMap: mt, bumpScale: 0.05, roughness: 0.62, clearcoat: real ? 0.3 : 0, clearcoatRoughness: 0.4 }, real)));
    S.add(new T.Mesh(box(BA0, 0.02, 44, 4, 12), physMat(T, 0xffffff, { map: bt, bumpMap: bt, bumpScale: 0.04, roughness: 0.6, clearcoat: real ? 0.3 : 0, clearcoatRoughness: 0.4 }, real)));
    // функционален слой: полупрозрачна строма (оток в секреторната фаза); горната повърхност — луминален епител
    const fg = new T.BoxGeometry(2 * EW, 1, EZ, lo ? 44 : 66, 1, lo ? 12 : 18); fg.translate(0, 0.5, -EZ / 2); E.fB = new Float32Array(fg.attributes.position.array); E.fG = fg;
    E.fM = shellMat(T, COL.func, 0.3, { roughness: 0.5 }, real); const fm = new T.Mesh(fg, E.fM); fm.renderOrder = 6; S.add(fm); E.F = -1;
    // жлези и спирални артерии
    const NG = lo ? 6 : 8, NA = 4; E.gl = []; E.ar = [];
    const glM = physMat(T, COL.gland, { roughness: 0.42, clearcoat: 0.5, clearcoatRoughness: 0.3, emissive: lin(T, COL.gland), emissiveIntensity: 0.05 }, real);
    for (let j = 0; j < NG; j++) { const gd = { x0: -EW + (j + 0.5) * 2 * EW / NG + (R() - 0.5) * 0.8, z0: -1.1 - R() * 3.4, ph: R() * 6, A: 0, n: 2, r: 0.25, F: 1, tw: flexTube(T, 44, 8) };
      gd.fn = (u, o) => { const y = -1.6 + u * (gd.F + 1.55), w = sstep(0.0, 0.25, u), s = Math.sin(6.2832 * gd.n * u + gd.ph); const x = gd.x0 + gd.A * w * (s + 0.25 * Math.sin(6.2832 * gd.n * 3 * u)); o.set(x, y + ecv(x), gd.z0 + 0.6 * gd.A * w * Math.cos(6.2832 * gd.n * u + gd.ph)); };
      gd.rf = u => gd.r * Math.min(1, Math.sqrt(u / 0.05)) * (1 + gd.sac * 0.25 * Math.sin(u * 47 + gd.ph)); gd.sac = 0;
      const m = new T.Mesh(gd.tw.geo, glM); m.renderOrder = 2; S.add(m); E.gl.push(gd); }
    const arM = physMat(T, COL.art, { roughness: 0.38, clearcoat: 0.6, clearcoatRoughness: 0.25, emissive: lin(T, COL.art), emissiveIntensity: 0.05 }, real);
    for (let j = 0; j < NA; j++) { const ad = { x0: -8 + j * 5.3 + (R() - 0.5), z0: -2.1 - R() * 1.7, ph: R() * 6, Rc: 0.2, n: 3, r: 0.14, F: 1, tw: flexTube(T, lo ? 90 : 140, 8) };
      ad.fn = (u, o) => { const y = BA0 - 0.3 + u * (ad.F * 0.9 - BA0 + 0.3), w = sstep(-0.2, 0.8, y) * Math.min(1, ad.F / 2); const x = ad.x0 + ad.Rc * w * Math.cos(6.2832 * ad.n * u + ad.ph); o.set(x, y + ecv(x), ad.z0 + ad.Rc * w * Math.sin(6.2832 * ad.n * u + ad.ph)); };
      ad.rf = u => ad.r * (1 - 0.35 * u); const m = new T.Mesh(ad.tw.geo, arM); m.renderOrder = 2; S.add(m); E.ar.push(ad); }
    // частици
    const mol = (key, hex, n) => pool(T, S, molGeo(T, key), pmat(T, hex, { emissiveIntensity: 0.22 }), n, 7);
    E.p = { e2: mol("ster", COL.e2, 50), p4: mol("ster", COL.p4, 50), rbc: pool(T, S, molGeo(T, "drop"), physMat(T, COL.blood, { roughness: 0.3, clearcoat: 0.7 }, real), 120, 7),
      fr: pool(T, S, lumpy(T, 1, 0, 0, 0, 3, 1.3, 0.7, 1, 0.22, 12), physMat(T, COL.func, { roughness: 0.55, clearcoat: 0.3 }, real), 40, 7) };
    const NP = 50, hp = E.hp = new Float32Array(NP * 6); for (let j = 0; j < NP; j++) { const a = E.ar[j % NA]; hp[6 * j] = a.x0 + (R() - 0.5) * 0.6; hp[6 * j + 1] = a.z0; hp[6 * j + 2] = -EW + 0.8 + R() * (2 * EW - 1.6); hp[6 * j + 3] = 0.25 + 0.7 * R(); hp[6 * j + 4] = -0.4 - R() * 0.6; hp[6 * j + 5] = R(); }
    const NB = 120, bp = E.bp = new Float32Array(NB * 4); for (let j = 0; j < NB; j++) { bp[4 * j] = -EW + R() * 2 * EW; bp[4 * j + 1] = -R() * EZ * 0.9; bp[4 * j + 2] = R(); bp[4 * j + 3] = 0.6 + 0.8 * R(); }
    const sc = scaleBar(T, 2, "1 mm", 0.7); if (sc) { sc.position.set(EW - 4, MY0 - 1.6, 0.5); S.add(sc); }
    E.A = { fun: new T.Vector3(-EW + 2.2, 0, 0.3), sp: new T.Vector3(0, 0, 0), gl: new T.Vector3(0, 0, 0), bas: new T.Vector3(EW - 3.2, -1 + ecv(EW - 3.2), 0.4), bl: new T.Vector3(-2, 0, -2) };
  }
  function updEndo(ctx, S, dt, t) {
    const E = ctx.en, F = clamp((S.endo - 1) * 2, 0.15, 14.5), sec = clamp(S.P4, 0, 30) / (clamp(S.P4, 0, 30) + 3), sh = S.shed > 0 ? 1 : 0, rag = sh * sstep(0, 1.5, 5 - S.shed) * (1 - sstep(3.5, 5, 5 - S.shed));
    const con = Math.max(sh, sstep(11, 13, S.ageCL) * (S.hCG < 5 ? 1 : 0));
    const key = F * 10 + sec * 3 + rag * 7 + con;
    if (Math.abs(key - (E.key || -99)) > 0.04) { E.key = key;
      // функционален слой: височина F, леко вълниста повърхност; при лющене — разкъсана
      const p = E.fG.attributes.position.array, B = E.fB;
      for (let i = 0; i < p.length; i += 3) { const x = B[i], y01 = B[i + 1], z = B[i + 2], w = 0.22 * Math.sin(0.9 * x + 0.5 * z) + 0.12 * Math.sin(2.1 * x - 1.3 * z + 1) + 0.25 * sec * Math.sin(1.4 * x + 2.2 * z),
          rg = rag * (0.7 * Math.abs(Math.sin(1.7 * x + 0.9 * z)) + 0.5 * Math.abs(Math.sin(4.3 * x - 2.1 * z))); p[i + 1] = y01 * Math.max(0.1, F + w * Math.min(1, F / 1.5) - rg * Math.min(F * 0.8, 2.5)) + ecv(x); }
      E.fG.attributes.position.needsUpdate = true; E.fG.computeVertexNormals(); E.fG.computeBoundingSphere();
      E.gl.forEach(g => { g.F = F; g.A = 0.04 + 0.55 * sec * Math.min(1, F / 4); g.n = 1.5 + 2.5 * sec * Math.min(1, F / 5); g.r = 0.2 + 0.16 * sec; g.sac = sec; g.tw.set(g.fn, g.rf); });
      E.ar.forEach(a => { a.F = F; a.Rc = 0.12 + 0.5 * sec; a.n = 1.5 + F * (0.35 + 0.5 * sec); a.r = 0.15 * (1 - 0.45 * con); a.tw.set(a.fn, a.rf); }); }
    const P = E.p, v = _v[1], hp = E.hp, nE = clamp(S.E2 / 120, 0, 3), nP = clamp(S.P4 / 8, 0, 3);
    // E2 и P4: от спиралните артерии в стромата
    for (let j = 0, nE2 = Math.round(14 * nE), nP4 = Math.round(14 * nP); j < 50; j++) { const isP = j & 1, idx = j >> 1; if (isP ? idx >= nP4 : idx >= nE2) continue; const u = (hp[6 * j + 5] + t * 0.12) % 1;
      const x0 = hp[6 * j], x1 = hp[6 * j + 2], y1 = hp[6 * j + 3] * F; v.set(x0 + (x1 - x0) * u, (y1) * u + ecv(x0 + (x1 - x0) * u), hp[6 * j + 1] + (0.3 - hp[6 * j + 1]) * u); put(isP ? P.p4 : P.e2, v, 0.3 * Math.min(1, u / 0.1, (1 - u) / 0.1), null); }
    // лющене и кървене ∝ flow
    const fl = clamp(S.flow / 12, 0, 2.5), bp = E.bp;
    if (sh || S.flow > 0.05) { const nB = Math.round(45 * fl), nFr = Math.round(14 * fl * (0.4 + rag));
      for (let j = 0; j < nB; j++) { const life = (bp[4 * j + 2] + t * 0.18 * bp[4 * j + 3]) % 1, x = bp[4 * j] - 6 * life, y = F * (1 - rag * 0.3) + 0.2 + 2.2 * life * (0.4 + 0.6 * bp[4 * j + 3]); v.set(x < -EW ? x + 2 * EW : x, y + ecv(x), bp[4 * j + 1]); put(P.rbc, v, 0.16 * Math.min(1, life / 0.08, (1 - life) / 0.15), null); }
      for (let j = 0; j < nFr; j++) { const life = (bp[4 * j + 2] * 1.7 + t * 0.1) % 1, x = bp[4 * j] - 4 * life; _v.e.set(life * 3 + j, j, life * 2); _q[1].setFromEuler(_v.e);
        v.set(x < -EW ? x + 2 * EW : x, F * 0.8 + 3 * life + ecv(x), bp[4 * j + 1] * 0.8); put(P.fr, v, (0.35 + 0.25 * bp[4 * j + 3]) * Math.min(1, life / 0.1, (1 - life) / 0.2), _q[1]); } }
    // кръв в спиралните артерии (поток намалява при спазъм)
    for (let j = 0, nR = Math.round(10 * (1 - 0.7 * con)); j < E.ar.length * nR; j++) { const a = E.ar[j % E.ar.length], u = ((j / E.ar.length | 0) / nR + t * 0.08) % 1; a.fn(u, v); put(P.rbc, v, 0.09, null); }
    Object.keys(P).forEach(key2 => endP(P[key2]));
    const g = E.gl[E.gl.length - 2], a = E.ar[1]; if (g) { g.fn(0.55, E.A.gl); E.A.gl.x += 0.4; E.A.gl.z = 0.3; } if (a) { a.fn(0.6, E.A.sp); E.A.sp.x += 0.5; E.A.sp.z += 0.6; }
    E.A.fun.y = F * 0.55 + ecv(E.A.fun.x); E.A.bl.y = F + 2.6; E.Fv = F;
  }

  // ---------- камера по етапи [x, y, z, r, th, phi] ----------
  const FOC = [[0, 0.9, 0.05, 4.0, 0.5, 1.47], [0.2, -1.1, 0, 10.6, 0.35, 1.4], [1.0, 0.6, 0, 13, 0.3, 1.45], [0, 2.0, 0, 15.5, 0.22, 1.45],
    [1.5, 0.8, 0, 10.5, 0.4, 1.42], [0, -0.2, -0.8, 13.5, 0.42, 1.36], [0, 0.9, 0.05, 4.0, -0.45, 1.46]];
  const PH = [1.45, 1.15, 1.3, 1.35, 1.25, 1.35, 1.45];
  const narrow = () => typeof matchMedia === "function" && matchMedia("(max-width:700px)").matches;

  // ---------- изграждане ----------
  function build(G, T, ctx, H) {
    H.ctx = ctx; ctx.H = H; ctx.T = T; ctx.dead = false; ctx.real = isReal(); ctx.low = LOW(); tmp(T); ctx.LV = {}; ctx.si = -1; ctx.zt = 1; ctx.t = 0;
    ctx.gph = 0; ctx.gT = 9; ctx.dfSite = 0; ctx.clSite = 2; ctx.clR = 0; ctx.ovOn = 0; ctx.ovT = 0; ctx.pAge = -1; ctx.legK = -1;
    if (ctx.real && typeof MK !== "undefined" && MK.env) { try { G.scene.environment = MK.env(T, G.ren); } catch (e) { /* без среда */ } }
    G.ren.toneMappingExposure = ctx.real ? 1.0 : 1.1;
    const wrapEl = G.cv.parentElement, msg = document.createElement("div"); msg.style.cssText = "position:absolute;inset:0;display:flex;align-items:center;justify-content:center;color:var(--muted);pointer-events:none;z-index:1"; msg.textContent = TT(TX.load); wrapEl.appendChild(msg); ctx.msg = msg;
    buildBody(ctx, T, G); buildPit(ctx, T, G); buildOvary(ctx, T, G); buildFol(ctx, T, G); buildEndo(ctx, T, G);
    ctx.labP = []; for (let k = 0; k < 6; k++) ctx.labP.push(["", new T.Vector3()]); ctx.labOut = [];
    ctx.V = Object.assign({}, N0);
    const s0 = readState(ctx); ctx.clR = 7.5 * clamp(s0.CL, 0, 1.3); ctx.pAge = s0.ageCL;
    Object.keys(ctx.LV).forEach(k => { ctx.LV[k].g.visible = false; });
    if (window.__MENST_DBG) window.__menstDbg = { ctx, T };
  }
  function readState(ctx) {
    let s = null; try { s = ctx.H.get ? ctx.H.get() : null; } catch (e) { s = null; } if (!s || !isFinite(s.FSH) || !isFinite(s.Dfol)) s = MOCK();
    const V = ctx.V, f = (x, d) => (isFinite(x) ? +x : d);
    for (const k in N0) V[k] = f(s[k], N0[k]); return V;
  }
  function orgCredit(ctx, lv) {
    const ids = (ctx.org && ctx.org[lv]) || [], wrap = ctx.G && ctx.G.cv.parentElement; if (!wrap) return;
    if (ids.length && window.ORG && ORG.credit) { try { ORG.credit(wrap, ids); } catch (e) { /* без надпис */ } }
    const cr = wrap.querySelector(".credit3d.org"); if (cr) cr.style.display = ids.length ? "" : "none";
    const ch = [...wrap.querySelectorAll(".credit3d")].filter(c => !c.classList.contains("org")); ch.forEach(c => { c.style.display = lv === "body" ? "" : "none"; });
  }
  function orgUse(ctx, lv, id) { ctx.org = ctx.org || {}; const a = ctx.org[lv] = ctx.org[lv] || []; if (a.indexOf(id) < 0) a.push(id); if (ctx.si >= 0 && LVL[ctx.si] === lv) orgCredit(ctx, lv); }
  function setLegend(ctx, i, V) {
    const key = i * 4 + (V.hCG > 0.5 ? 1 : 0) + (V.pill > 0.5 ? 2 : 0); if (key === ctx.legK) return; ctx.legK = key; const ks = legKeys(i, V);
    const el = ctx.G.cv.closest(".stage-card"), lgd = el && el.querySelector(".legend");
    if (lgd) lgd.innerHTML = ks.map(k => LR[k]).map(([c, l, sh]) => `<span><i class="${sh || "dot"}" style="background:${c}"></i>${TT(l)}</span>`).join("");
  }
  function setLevel(ctx, i) {
    const lv = LVL[i], prev = ctx.si >= 0 ? LVL[ctx.si] : null;
    Object.keys(ctx.LV).forEach(k => { ctx.LV[k].g.visible = k === lv; });
    if (prev && prev !== lv) { const deeper = DEPTH[lv] >= DEPTH[prev]; ctx.z0 = deeper ? 0.3 : 2.4; ctx.zt = 0; } else if (!prev) { ctx.zt = 1; }
    ctx.zF = ctx.zF || new ctx.T.Vector3(); const f = FOC[i]; ctx.zF.set(f[0], f[1], f[2]);
    orgCredit(ctx, lv);
  }
  function label(ctx, txt, grp, local) { if (ctx.nl >= ctx.nmax || !local) return; const L0 = ctx.labP[ctx.nl++]; L0[0] = txt; L0[1].copy(local); grp.localToWorld(L0[1]); ctx.labOut.push(L0); }
  // овулация: събитие от състоянието (ov > 0 или ageCL премина през 0) → мястото на фоликула става жълто тяло, следващият водещ е на друго място
  function ovBook(ctx, S, dt) {
    const start = (S.ov > 0.001 || (S.ageCL >= 0 && ctx.pAge < 0 && S.ageCL < 3)) && !ctx.ovOn && S.ageCL >= 0 && S.ageCL < 3;
    if (start && ctx.pAge < 0) { ctx.ovOn = 1; ctx.ovT = 0; ctx.clSite = ctx.dfSite; ctx.dfSite = (ctx.dfSite + 1) % 3; ctx.clR = Math.max(ctx.clR, 0.7 * ctx.lastDF || 0); }
    if (ctx.ovOn) { ctx.ovT += dt; if (ctx.ovT > 9 || S.ageCL < 0) ctx.ovOn = 0; } else ctx.lastDF = clamp(S.Dfol / 2, 0, 13);
    ctx.pAge = S.ageCL;
    const tgt = 7.5 * clamp(S.CL, 0, 1.3); ctx.clR += (tgt - ctx.clR) * Math.min(1, dt * (tgt < ctx.clR ? 1.2 : 0.5)); if (S.CL <= 0 && S.ageCL < 0) ctx.clR = Math.max(0, ctx.clR - dt * 4);
  }
  function update(ctx, i, u, dt) {
    if (!ctx.LV) return; const S = readState(ctx), t = (ctx.t += dt);
    if (i !== ctx.si) { setLevel(ctx, i); ctx.si = i; }
    setLegend(ctx, i, S);
    ctx.gph += dt * clamp(S.gnf, 0.05, 3) * 0.42; ctx.gT += dt; if (ctx.gph >= 1) { ctx.gph -= 1; ctx.gT = 0; }
    ovBook(ctx, S, dt);
    const lv = ctx.LV[LVL[i]];
    if (ctx.zt < 1) { ctx.zt = Math.min(1, ctx.zt + dt / 1.25); const e = 1 - Math.pow(1 - ctx.zt, 3), kz = ctx.z0 + (1 - ctx.z0) * e; lv.g.scale.setScalar(lv.base * kz); lv.g.position.copy(ctx.zF).multiplyScalar(1 - kz); }
    else { lv.g.scale.setScalar(lv.base); lv.g.position.set(0, 0, 0); }
    const L0 = LVL[i];
    if (L0 === "body") updBody(ctx, S, dt, t, i); else if (L0 === "pit") updPit(ctx, S, dt, t); else if (L0 === "ovary") updOvary(ctx, S, dt, t, i); else if (L0 === "fol") updFol(ctx, S, dt, t); else updEndo(ctx, S, dt, t);
    // етикети (≤5; ≤4 на телефон; само след зуума)
    ctx.labOut.length = 0; ctx.nl = 0; ctx.nmax = narrow() ? 4 : 5; if (ctx.zt < 0.92) return; lv.g.updateMatrixWorld(true);
    const g = lv.S, A = ctx.bA;
    if ((i === 0 || i === 6) && A && A.ov) {
      if (i === 0) { if (A.pit) label(ctx, TT(LB.pit), g, A.pit); label(ctx, TT(LB.ov), g, A.ov); label(ctx, TT(LB.ut), g, A.ut); label(ctx, "FSH / LH", g, A.fl); label(ctx, TT(LB.e2), g, A.e2); }
      else { label(ctx, TT(LB.temp), g, A.heat); if (S.pill > 0.5) label(ctx, TT(LB.pill), g, A.pill); else if (S.hCG > 0.5) label(ctx, "hCG", g, A.ut); label(ctx, TT(LB.ov), g, A.ov); if (!(S.hCG > 0.5) || S.pill > 0.5) label(ctx, TT(LB.ut), g, A.ut);
        if (A.fb) label(ctx, TT(S.surge > 0.05 || S.pf > 0.5 ? LB.fbP : LB.fbN), g, A.fb); }
    } else if (i === 1) { const B = ctx.tA; label(ctx, TT(LB.gp), g, B.gp); label(ctx, TT(LB.gon), g, B.cell); label(ctx, "FSH", g, B.fsh); label(ctx, "LH", g, B.lh); label(ctx, TT(LB.inh), g, B.inh); }
    else if (i === 2) { const O = ctx.ov, H = O.U.uH.value, v = _v[5];
      if (H[0].w > 0) label(ctx, TT(LB.dom), g, v.set(H[0].x + H[0].w * 0.2, H[0].y + H[0].w + 1.2, 1));
      if (O.antIdx >= 0) { const h = H[O.antIdx + 2]; label(ctx, TT(LB.ant), g, _v[4].set(h.x, h.y - h.w - 1.4, 1)); }
      if (O.atrIdx >= 0) { const h = H[O.atrIdx + 2]; label(ctx, TT(LB.atr), g, _v[3].set(h.x, h.y + h.w + 1.2, 1)); }
      label(ctx, "FSH", g, O.A.hil); }
    else if (i === 4) { const O = ctx.ov, H = O.U.uH.value, v = _v[5];
      if (H[0].w > 3 && S.surge > 0.05) label(ctx, TT(LB.surge), g, v.set(H[0].x - H[0].w * 0.3, H[0].y + H[0].w + 1.2, 1));
      if (ctx.ovOn && ctx.ovT < 6) { pathAt(O.ovP[ctx.clSite], 0.3, _v[4]); _v[4].y += 2.5; label(ctx, TT(LB.ovu), g, _v[4]); }
      if (O.coc.visible) label(ctx, TT(LB.oo), g, _v[3].copy(O.coc.position).add(_v[2].set(-1.6, -1.6, 1)));
      if (H[1].w > 0) { label(ctx, TT(LB.cl), g, _v[1].set(H[1].x, H[1].y - H[1].w - 1.4, 1)); if (S.P4 > 2) label(ctx, TT(LB.p4), g, _v[0].set(HIL[0] - 3, HIL[1] - 1.5, 1)); }
      else label(ctx, TT(LB.fim), g, _v[0].copy(O.fim).add(_v[2].set(3, 3, 0))); }
    else if (i === 3) { const B = ctx.fA; label(ctx, TT(LB.th), g, B.th); label(ctx, TT(LB.gr), g, B.gr); label(ctx, TT(LB.oo), g, B.oo); label(ctx, TT(LB.e2), g, B.e2); label(ctx, TT(LB.a4), g, B.a4); }
    else if (i === 5) { const B = ctx.en.A; label(ctx, TT(LB.fun), g, B.fun); label(ctx, TT(LB.sp), g, B.sp); label(ctx, TT(LB.bas), g, B.bas); if (S.shed > 0 && S.flow > 0.5) label(ctx, TT(LB.bl), g, B.bl); label(ctx, TT(LB.gl), g, B.gl); }
  }
  function stats(ctx, i) {
    const V = ctx.V; if (!V) return [];
    const D = [TT(L("Ден", "Day")), fx(V.day, 0) + " · " + TT(PHN[clamp(Math.round(V.ph), 0, 7)])];
    if (i === 0) return [D, ["FSH", fx(V.FSH, 1) + " IU/L"], ["LH", fx(V.LH, 1) + " IU/L"], ["E₂", fx(V.E2, 0) + " pg/mL"], ["P₄", fx(V.P4, 1) + " ng/mL"]];
    if (i === 1) return [["GnRH", fx(V.gnf, 2) + " " + TT(L("пулса/h", "pulses/h"))], ["FSH", fx(V.FSH, 1) + " IU/L"], ["LH", fx(V.LH, 1) + " IU/L"], [TT(L("Инхибин B", "Inhibin B")), fx(V.InhB, 0) + " pg/mL"]];
    if (i === 2) return [D, ["FSH", fx(V.FSH, 1) + " IU/L"], [TT(L("Водещ фоликул", "Lead follicle")), fx(V.Dfol, 1) + " mm"], [TT(L("Антрални", "Antral")), fx(V.afc, 0)], [TT(L("Подбор", "Selection")), fx(V.sel * 100, 0) + " %"]];
    if (i === 3) return [["E₂", fx(V.E2, 0) + " pg/mL"], [TT(L("Андростендион", "Androstenedione")), fx(V.A4, 2) + " ng/mL"], [TT(L("Ароматаза", "Aromatase")), fx(V.arom * 100, 0) + " %"], [TT(L("E₂ > 200 (от 40 h)", "E₂ > 200 (of 40 h)")), fx(V.pf * 100, 0) + " %"]];
    if (i === 4) return [D, ["LH", fx(V.LH, 1) + " IU/L"], [TT(L("Жълто тяло", "Corpus luteum")), fx(V.CL * 100, 0) + " %"], ["P₄", fx(V.P4, 1) + " ng/mL"], ["hCG", fx(V.hCG, 0) + " mIU/mL"]];
    if (i === 5) return [D, [TT(L("Ендометриум", "Endometrium")), fx(V.endo, 1) + " mm"], ["P₄", fx(V.P4, 1) + " ng/mL"], [TT(L("Кървене", "Bleeding")), fx(V.flow, 1) + " " + TT(L("mL/ден", "mL/day"))]];
    return [D, [TT(L("Базална темп.", "Basal temp.")), fx(V.BBT, 2) + " °C"], ["hCG", fx(V.hCG, 0) + " mIU/mL"], ["LH/FSH", fx(V.LHFSH, 2)], ["FSH", fx(V.FSH, 1) + " IU/L"]];
  }
  function mkCfg(H, id, h) {
    const nw = narrow();
    return {
      id, title: TX.title, intro: isReal() ? TX.intro : TX.introS, h: h || 460, dur: 7,
      cam: { r: FOC[0][3] * (nw ? PH[0] : 1), th: FOC[0][4], phi: FOC[0][5], target: [FOC[0][0], FOC[0][1], FOC[0][2]], min: 0.8, max: 40, fov: 38 },
      foc: FOC.map((f, k) => (nw ? [f[0], f[1], f[2], f[3] * PH[k], f[4], f[5]] : f)),
      legend: legKeys(0).map(k => LR[k]), stages: STG,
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
      G.scene.traverse(o => { if (o.geometry && !seen.has(o.geometry)) { seen.add(o.geometry); o.geometry.dispose(); } if (o.material) (Array.isArray(o.material) ? o.material : [o.material]).forEach(m => { if (seen.has(m)) return; seen.add(m); ["map", "bumpMap", "normalMap", "roughnessMap", "aoMap", "metalnessMap"].forEach(k => { if (m[k] && !seen.has(m[k])) { seen.add(m[k]); m[k].dispose(); } }); m.dispose(); }); });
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
