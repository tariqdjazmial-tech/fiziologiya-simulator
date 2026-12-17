/* ===== bgroups: 3D — кръвни групи и хематологични показатели. САМО рендерира getState(); не смята физиология. =====
   Един 3D прозорец, плавен зуум „макро → микро → нано → макро“, всяко ниво в свой мащаб (както в energy-3d/hbcurve-3d):
     четирите групи (4 еритроцита A/B/AB/0 с антигени + IgM в плазмата; донорска клетка обикаля) →
     еритроцит (⌀ 7,8 µm; m/cell_rbc, _Bonehead14 CC BY 4.0) с гликокаликс и антигени A/B/H/D →
     антитела (IgG ≈10 nm; PDB igg.txt + процедурен IgM пентамер, 5 единици / 10 рамена) →
     аглутинация (агрегат ⌀ ≈50–100 µm; клетки + IgM мостове) → хемолиза (⌀ 7,8 µm; МАК пора PDB 6H04 mac_x,
     свободен Hb, макрофаг, бъбрек) → показатели (панел по MCV/MCH/MCHC + хистограма) → плочка за определяне (анти-A, анти-B, анти-D, кръстосана проба).
   Мапване (spec.visual_map): p.dA/dB/dD → брой антигени A/B/D по гликокаликса; igm/igg → IgM пентамер и IgG анти-D;
     agg → плътност на решетката и брой IgM мостове; hemoPct/ivShare → разкъсани клетки, вътре-/извънсъдово;
     fHb → свободен Hb в плазмата и потъмняване на урината; bili → билирубинови частици; aki → светене на бъбрека;
     MCV/anemClass → диаметър на еритроцитите; MCH/MCHC → наситеност и централно просветляване; p.RDW → широчина на хистограмата;
     p.retic → брой сини ретикулоцити; comp/compABO/compRh → син знак (съвместимо) / червен (несъвместимо).
   Модели с кредит: тяло MakeHuman (CC0); еритроцит „Red Blood Cells“ _Bonehead14 (CC BY 4.0, чрез ORG „rbc“);
     IgG igg.txt и МАК PDB 6H04, IgM пентамер — процедурен (IgM PDB 2RCJ е ориентир; RCSB, обществено достояние).
   SEC3D.bgroups.mount(wrap, getState) → stop: заменя wrap с поетапен изглед (stageViewer) на същото място. */
(function () {
  "use strict";
  const ID = "bgroups";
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

  // ---------- цветове (3D_API.md; без зелено, жълто, златисто, кремаво) ----------
  const COL = {
    body: 0xc0705a, spleen: 0x9c36b5, liver: 0x7a1f4b, donor: 0xff8a65, chair: 0x868e96,
    rbc: 0xe03131, rbcPale: 0xff8a65, memb: 0xff8a65,
    agH: 0x74c0fc, agA: 0x1c7ed6, agB: 0x9c36b5, agD: 0xe8590c,
    igm: 0x7950f2, igg: 0xe64980, bridge: 0x7950f2, aggr: 0xc8102e,
    mac: 0x868e96, fhb: 0xc8102e, macro: 0x9c36b5, bili: 0xe8590c, kidney: 0x4dabf7, urine: 0x7a1414,
    hist: 0x1c7ed6, retic: 0x4dabf7, comp: 0x1c7ed6, inc: 0xc8102e, plasma: 0x6a2530, tile: 0x5f6f82, serum: 0xd7827a, okW: 0xced4da, don: 0xf0603f
  };
  const hx = c => "#" + c.toString(16).padStart(6, "0");

  // ---------- текстове ----------
  const TX = {
    title: L("Кръвни групи: антигени, антитела и съвместимост", "Blood groups: antigens, antibodies and compatibility"),
    intro: L("От четирите групи ABO през антигена и антитялото до плочката за определяне на група. Истински структури: еритроцит „Red Blood Cells“ (_Bonehead14, CC BY 4.0); IgG и МАК пора на комплемента (PDB 6H04) от RCSB. IgM пентамерът и антигените A/B/H/D са процедурни. Молекулите са уголемени спрямо клетката, за да се виждат.",
      "From the four ABO groups through the antigen and antibody to the blood-typing tile. Real structures: red cell “Red Blood Cells” (_Bonehead14, CC BY 4.0); IgG and the complement MAC pore (PDB 6H04) from RCSB. The IgM pentamer and the A/B/H/D antigens are procedural. Molecules are enlarged relative to the cell so they can be seen."),
    introS: L("Опростен изглед: същите нива със схематични структури, без отражения от среда.", "Simplified view: the same levels with schematic structures, without environment reflections."),
    load: L("Зареждане на модела…", "Loading the model…")
  };
  // [t_bg, t_en, short_bg, short_en, badge_bg, badge_en, d_bg, d_en]
  const SD = [
    ["Четирите групи: антиген и антитяло", "The four groups: antigen and antibody", "Групи", "Groups", "A B AB 0", "A B AB 0",
      "Групата е <b>антигенът</b> върху еритроцита, а в плазмата има <b>антитела срещу липсващия антиген</b>: A → анти-B, B → анти-A, AB → без, 0 → и двете. Донорска клетка отива при реципиента: ако антителата му я разпознаят, се закачат за нея.",
      "The group is the <b>antigen</b> on the red cell, and plasma holds <b>antibodies against the missing antigen</b>: A → anti-B, B → anti-A, AB → none, 0 → both. A donor cell goes to the recipient: if their antibodies recognise it, they bind to it."],
    ["Еритроцитът и неговите антигени", "The red cell and its antigens", "Антигени", "Antigens", "A B H D", "A B H D",
      "Върху мембраната стърчат захарни вериги с обща основа <b>антиген H</b>; гликозилтрансферази добавят захар и правят <b>A</b> или <b>B</b>. Група 0 няма ензима (само H). <b>D</b> (Rh) е отделен белтък.",
      "Sugar chains on the membrane share the base <b>antigen H</b>; glycosyltransferases add a sugar to make <b>A</b> or <b>B</b>. Group 0 lacks the enzyme (H only). <b>D</b> (Rh) is a separate protein."],
    ["Антитела: IgM пентамер и IgG", "Antibodies: IgM pentamer and IgG", "Антитела", "Antibodies", "IgM 10×", "IgM 10×",
      "<b>Естествените IgM</b> анти-A/анти-B се появяват в кърмаческа възраст без контакт с чужда кръв; IgM е пентамер с 10 рамена. <b>Анти-D</b> е <b>IgG</b> мономер и се появява едва след контакт с D⁺ кръв (сенсибилизация).",
      "<b>Natural IgM</b> anti-A/anti-B appear in infancy without exposure to foreign blood; IgM is a pentamer with 10 arms. <b>Anti-D</b> is an <b>IgG</b> monomer, appearing only after contact with D⁺ blood (sensitisation)."],
    ["Аглутинация: решетка от клетки", "Agglutination: a lattice of cells", "Аглутинация", "Agglutination", "решетка", "lattice",
      "Всяко рамо на IgM свързва антиген на различна клетка → еритроцитите се слепват в <b>решетка</b> (аглутинация). Така се чете групата на плочка и се прави <b>кръстосана проба</b>. IgG е твърде малък за това в солена среда.",
      "Each IgM arm binds an antigen on a different cell, so they clump into a <b>lattice</b> (agglutination). This is how a group is read on a tile and a <b>cross-match</b> done. IgG is too small for this in saline."],
    ["Хемолиза: комплемент и слезка", "Haemolysis: complement and spleen", "Хемолиза", "Haemolysis", "fHb ↑", "fHb ↑",
      "ABO-несъвместимите IgM активират <b>комплемента</b>: МАК пробива мембраната → <b>вътресъдова хемолиза</b>, свободен Hb в урината, риск от ОБН. Анти-D IgG дава бавна <b>извънсъдова</b> хемолиза в слезката → билирубин.",
      "ABO-incompatible IgM activate <b>complement</b>: the MAC punctures the membrane → <b>intravascular haemolysis</b>, free Hb in urine, AKI risk. Anti-D IgG gives slow <b>extravascular</b> haemolysis in the spleen → bilirubin."],
    ["Показатели: MCV, MCH, анемии", "Indices: MCV, MCH, anaemias", "ПКК", "CBC", "MCV 90", "MCV 90",
      "От Hb, Hct и RBC се смятат <b>MCV</b> (размер), <b>MCH/MCHC</b> (хемоглобин в клетката) и <b>RDW</b>. По MCV анемиите са <b>микроцитни</b> (желязо), <b>нормоцитни</b> или <b>макроцитни</b> (B12/фолат). Ретикулоцитите показват продукцията.",
      "From Hb, Hct and RBC we compute <b>MCV</b> (size), <b>MCH/MCHC</b> (haemoglobin per cell) and <b>RDW</b>. By MCV, anaemias are <b>microcytic</b> (iron), <b>normocytic</b> or <b>macrocytic</b> (B12/folate). Reticulocytes show production."],
    ["Определяне на група и кръстосана проба", "Blood typing and cross-match", "Плочка", "Tile", "0⁻ / AB⁺", "0⁻ / AB⁺",
      "Кръвта на реципиента се смесва с <b>анти-A</b>, <b>анти-B</b> и <b>анти-D</b>: където има антиген, клетките се слепват на зрънца. Четвъртата капка е <b>кръстосаната проба</b> (донорски клетки + плазма на реципиента). <b>0⁻</b> е универсален донор, <b>AB⁺</b> — универсален реципиент.",
      "The recipient's blood is mixed with <b>anti-A</b>, <b>anti-B</b> and <b>anti-D</b>: where the antigen is present, cells clump into grains. The fourth drop is the <b>cross-match</b> (donor cells + recipient plasma). <b>0⁻</b> is the universal donor, <b>AB⁺</b> the universal recipient."]
  ];
  const STG = SD.map((a, k) => { L(a[0], a[1]); L(a[2], a[3]); L(a[4], a[5]); L(a[6], a[7]); const n = k + 1;
    EN["#. " + a[0]] = "#. " + a[1]; EN[n + ". " + a[0]] = n + ". " + a[1]; EN[n + ". " + a[2]] = n + ". " + a[3]; EN["<span>" + n + "</span>" + a[2]] = "<span>" + n + "</span>" + a[3];
    return { t: a[0], short: a[2], badge: a[4], d: a[6] }; });
  const LVL = ["groups", "rbc", "antibody", "lattice", "hemolysis", "indices", "tile"];
  const DEPTH = { groups: 1, rbc: 2, antibody: 4, lattice: 2, hemolysis: 2, indices: 1, tile: 0 };

  // ---------- легенда по етап (3–7 реда; само цветовете в кадъра; "box" за белтък/антитяло) ----------
  const LR = {
    gA: [hx(COL.agA), L("A и анти-A", "A and anti-A")], gB: [hx(COL.agB), L("B и анти-B", "B and anti-B")],
    wA: [hx(COL.agA), L("анти-A серум", "anti-A serum")], wB: [hx(COL.agB), L("анти-B серум", "anti-B serum")], wD: [hx(COL.agD), L("анти-D серум", "anti-D serum")],
    okW: [hx(COL.okW), L("съвместимо", "compatible")], tile: [hx(COL.tile), L("стъклена плочка", "glass tile"), "box"], serum: [hx(COL.serum), L("избистрена плазма", "cleared plasma")],
    rbcred: [hx(COL.rbc), L("еритроцити", "red cells")], spleen: [hx(COL.spleen), L("слезка", "spleen"), "box"],
    liver: [hx(COL.liver), L("черен дроб", "liver"), "box"], donor: [hx(COL.don), L("донорски еритроцит", "donor red cell")],
    memb: [hx(COL.memb), L("мембрана", "membrane"), "box"], agH: [hx(COL.agH), L("антиген H", "antigen H")],
    agA: [hx(COL.agA), L("антиген A", "antigen A")], agB: [hx(COL.agB), L("антиген B", "antigen B")], agD: [hx(COL.agD), L("фактор D", "D factor")],
    igm: [hx(COL.igm), L("IgM пентамер", "IgM pentamer"), "box"], igg: [hx(COL.igg), L("IgG (анти-D)", "IgG (anti-D)"), "box"],
    bridge: [hx(COL.bridge), L("IgM мост", "IgM bridge"), "box"], aggr: [hx(COL.aggr), L("агрегат", "aggregate")],
    mac: [hx(COL.mac), L("МАК пора", "MAC pore"), "box"], fhb: [hx(COL.fhb), L("свободен Hb", "free Hb")],
    macro: [hx(COL.macro), L("макрофаг (слезка)", "macrophage (spleen)"), "box"], bili: [hx(COL.bili), L("билирубин", "bilirubin")],
    kidney: [hx(COL.kidney), L("бъбрек/урина", "kidney/urine")],
    normo: [hx(COL.rbc), L("нормоцит", "normocyte")], hypo: [hx(COL.rbcPale), L("хипохромен център", "hypochromic centre")],
    hist: [hx(COL.hist), L("хистограма", "histogram")], retic: [hx(COL.retic), L("ретикулоцит", "reticulocyte")],
    comp: [hx(COL.comp), L("съвместимо", "compatible")], inc: [hx(COL.inc), L("несъвместимо", "incompatible")]
  };
  Object.keys(LR).forEach(k => { const [c, l, sh] = LR[k], i = `<i class="${sh || "dot"}" style="background:${c}"></i>`; if (EN[l]) EN[i + l] = i + EN[l]; });
  const LEGS = [
    ["rbcred", "donor", "agH", "gA", "gB"],
    ["memb", "agH", "agA", "agB", "agD"],
    ["igm", "igg", "agA", "agB", "agD"],
    ["rbcred", "bridge", "aggr"],
    ["memb", "mac", "fhb", "macro", "bili", "kidney"],
    ["normo", "hypo", "hist", "retic"],
    ["rbcred", "serum", "wA", "wB", "wD", "okW", "inc"]
  ];
  const legRows = i => LEGS[i].map(k => LR[k]);
  const LB = {
    donor: L("донор", "donor"), recip: L("реципиент", "recipient"), spleen: L("слезка", "spleen"), liver: L("черен дроб", "liver"), sample: L("проба", "sample"),
    memb: L("мембрана", "membrane"), antiA: L("анти-A", "anti-A"), antiD: L("анти-D", "anti-D"), bridge: L("IgM мост", "IgM bridge"),
    rbcs: L("еритроцити", "red cells"), aggr: L("агрегат", "aggregate"), mac: L("МАК пора", "MAC pore"), fhb: L("свободен Hb", "free Hb"),
    macro: L("макрофаг", "macrophage"), bili: L("билирубин", "bilirubin"), kidney: L("бъбрек", "kidney"),
    micro: L("микроцит", "microcyte"), normo: L("нормоцит", "normocyte"), macro2: L("макроцит", "macrocyte"), retic: L("ретикулоцит", "reticulocyte"), hist: L("хистограма", "histogram"),
    comp: L("съвместимо", "compatible"), inc: L("несъвместимо", "incompatible"),
    ig: L("IgM пентамер", "IgM pentamer"), igg: L("IgG", "IgG"),
    gr: [L("A: анти-B", "A: anti-B"), L("B: анти-A", "B: anti-A"), L("AB: без антитела", "AB: no antibodies"), L("0: анти-A, анти-B", "0: anti-A, anti-B")],
    well: [L("анти-A", "anti-A"), L("анти-B", "anti-B"), L("анти-D", "anti-D"), L("кръстосана проба", "cross-match")]
  };

  // ---------- макет (докато/ако моделът липсва): сценарий „ABO A→0“ + prog→1 ----------
  function mockDerived(s, p) {
    const sat = (x, K) => (x <= 0 ? 0 : x / (x + K)), g = clamp(s.prog, 0, 1);
    const mmA = p.dA * (p.rA ? 0 : 1), mmB = p.dB * (p.rB ? 0 : 1), mmRh = p.dD * (p.rD ? 0 : 1);
    const igm = p.titer * (mmA + mmB), igg = p.titer * mmRh * p.antiD;
    const fIV = sat(igm, 16), fEV = sat(igg, 32), sum = fIV + fEV, hemoFrac = Math.min(1, sum), ivShare = sum > 1e-9 ? fIV / sum : 0;
    const mTx = p.Vtx * 15 / 100, mHemo = mTx * hemoFrac, mIV = mHemo * ivShare, Vp = 50 * (1 - p.Hct / 100), fHbMax = Math.max(0, mIV * 1000 - 100 * Vp) / Vp;
    const MCV = p.RBC > 0 ? p.Hct * 10 / p.RBC : 0, fHb = fHbMax * g;
    return { MCV, MCH: p.RBC > 0 ? p.Hb * 10 / p.RBC : 0, MCHC: p.Hct > 0 ? p.Hb * 100 / p.Hct : 0, anemClass: MCV < 80 ? -1 : MCV > 100 ? 1 : 0,
      compABO: (!p.dA || p.rA) && (!p.dB || p.rB) ? 1 : 0, compRh: !p.dD || p.rD ? 1 : 0, comp: ((!p.dA || p.rA) && (!p.dB || p.rB) && (!p.dD || p.rD)) ? 1 : 0,
      agg: sat(igm + 0.5 * igg, 8) * g, hemoPct: 100 * hemoFrac * g, fHb, bili: 0.6 + 0.09 * mHemo * g, aki: sat(fHb, 400), ivShare, igm, igg };
  }
  function MOCK() {
    const t = (typeof performance !== "undefined" ? performance.now() : Date.now()) / 1000;
    const p = { Hb: 15, RBC: 5.0, Hct: 45, RDW: 13, retic: 1.0, WBC: 7, PLT: 250, Vtx: 300, titer: 128, antiD: 0, prod: 0, dA: 1, dB: 0, dD: 1, rA: 0, rB: 0, rD: 1 };
    const s = { prog: Math.min(1, 0.15 + t * 0.12) };
    return Object.assign({ t }, s, mockDerived(s, p), { p }); // самодостатъчно (p няма модела константи)
  }

  // ---------- общи помощници (без заделяне на памет в кадъра) ----------
  let T_ = null; const _v = [], _q = [], _m = [];
  function tmp(T) { if (T_ === T) return; T_ = T; for (let k = 0; k < 10; k++) { _v[k] = new T.Vector3(); _q[k] = new T.Quaternion(); _m[k] = new T.Matrix4(); } _v.e = new T.Euler(); _v.s = new T.Vector3(); _v.Y = new T.Vector3(0, 1, 0); _v.c = new T.Color(); }
  function mkPath(T, pts, n) {
    let P = pts.map(p => (p.isVector3 ? p.clone() : new T.Vector3(p[0], p[1], p[2])));
    if (n && P.length > 2) P = new T.CatmullRomCurve3(P, false, "centripetal").getPoints(n);
    const N = P.length, a = new Float32Array(N * 3), c = new Float32Array(N); let LL = 0;
    P.forEach((p, i) => { a[3 * i] = p.x; a[3 * i + 1] = p.y; a[3 * i + 2] = p.z; if (i) LL += p.distanceTo(P[i - 1]); c[i] = LL; });
    return { a, c, L: LL, N };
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
    const lo = LOW(), s0 = seg || (lo ? 16 : 22), g = new T.SphereGeometry(1, s0, Math.round(s0 * 0.72)), p = g.attributes.position, f = 2.3, ph = seed * 1.7, a = amp == null ? 0.1 : amp;
    for (let i = 0; i < p.count; i++) { const X = p.getX(i), Y = p.getY(i), Z = p.getZ(i), d = 1 + a * (Math.sin(X * f + ph) * Math.cos(Y * f * 1.3 - Z * f) + 0.6 * Math.sin(Y * f * 2.3 + Z * f * 1.9 + ph) + 0.4 * Math.cos(X * f * 3.1 - Y * f * 2.7 + Z * f * 3.7 + ph));
      p.setXYZ(i, X * d * r * (sx || 1) + x, Y * d * r * (sy || 1) + y, Z * d * r * (sz || 1) + z); }
    g.computeVertexNormals(); return g;
  }
  // двойновдлъбнат еритроцит (ос y), нормализиран до радиус 1
  function rbcGeo(T, seg) { const pr = [], h = r => 0.5 * Math.sqrt(Math.max(0, 1 - r * r)) * (0.207 + 2.003 * r * r - 1.123 * r * r * r * r);
    for (let j = 0; j <= 12; j++) { const r = Math.sin(j / 12 * Math.PI / 2); pr.push(new T.Vector2(Math.max(0.001, r), h(r))); }
    for (let j = 11; j >= 0; j--) { const r = Math.sin(j / 12 * Math.PI / 2); pr.push(new T.Vector2(Math.max(0.001, r), -h(r))); }
    const g = new T.LatheGeometry(pr, seg || 20); g.computeVertexNormals(); return g; }
  function pool(T, par, geo, mat, max, ro) {
    const m = new T.InstancedMesh(geo, mat, Math.max(1, max)); m.count = 0; m.frustumCulled = false; m.instanceMatrix.setUsage(T.DynamicDrawUsage); if (ro != null) m.renderOrder = ro; par.add(m);
    return { m, k: 0, max: Math.max(1, max) };
  }
  function put(P, pos, s, q) { if (P.k >= P.max || s <= 0.0001) return; _v.s.set(s, s, s); _m[0].compose(pos, q || _q[9], _v.s); P.m.setMatrixAt(P.k++, _m[0]); }
  function putS(P, pos, sv, q) { if (P.k >= P.max) return; _m[0].compose(pos, q || _q[9], sv); P.m.setMatrixAt(P.k++, _m[0]); }
  function endP(P) { P.m.count = P.k; P.m.instanceMatrix.needsUpdate = true; P.k = 0; }
  // мост/пръчка между две точки (инстанция на цилиндър по +y)
  function seg(P, a, b, r) { const d = _v[8].subVectors(b, a), l = d.length(); if (l < 1e-5) return; _q[8].setFromUnitVectors(_v.Y, d.multiplyScalar(1 / l)); _v[7].addVectors(a, b).multiplyScalar(0.5); _v.s.set(r, l, r); putS(P, _v[7], _v.s, _q[8]); }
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
  function stdOnly(o) { const r = Object.assign({}, o); ["clearcoat", "clearcoatRoughness", "sheen", "transmission"].forEach(k => delete r[k]); return r; }
  function physMat(T, hex, o, real) {
    o = o || {};
    if (!real) return new T.MeshStandardMaterial(Object.assign({ color: lin(T, hex), roughness: 0.7, metalness: 0 }, stdOnly(o)));
    return new T.MeshPhysicalMaterial(Object.assign({ color: lin(T, hex), roughness: 0.55, metalness: 0, clearcoat: LOW() ? 0.3 : 0.55, clearcoatRoughness: 0.3, envMapIntensity: 0.8 }, o));
  }
  // onBeforeCompile с уникален ключ (r128 иначе споделя програмата по текста на функцията)
  function obc(m, key, fn) { m.onBeforeCompile = fn; m.customProgramCacheKey = () => key; return m; }
  const NZ = "float nz=0.55*sin(dot(q,vec3(1.9,1.1,-0.7))+0.8*sin(dot(q,vec3(-0.6,2.3,1.4))))+0.3*sin(dot(q,vec3(1.3,-0.9,2.6))*1.7+0.7);";
  const F = x => (+x).toFixed(4);
  // тъкан с шум по позиция (ms — мащаб, mot — сила); c.fres=[a0,a1] Френел-прозрачност; c.op uOp
  function tisM(T, hex, real, o, c) {
    c = c || {}; const m = physMat(T, hex, o, real), U = c.U || {};
    if (c.fres || c.op) { m.transparent = true; m.depthWrite = !!c.dw; }
    const key = "bgt" + JSON.stringify([c.ms || 1, c.mot == null ? 0.1 : c.mot, c.fres || 0, c.op ? 1 : 0, c.gl ? 1 : 0]);
    return obc(m, key, sh => {
      Object.assign(sh.uniforms, U);
      sh.vertexShader = sh.vertexShader.replace("#include <common>", "#include <common>\nvarying vec3 vOP;").replace("#include <begin_vertex>", "#include <begin_vertex>\nvOP=position;");
      sh.fragmentShader = sh.fragmentShader.replace("#include <common>", "#include <common>\nvarying vec3 vOP;" + (c.op ? "uniform float uOp;" : "") + (c.gl ? "uniform float uGl;uniform vec3 uGc;" : ""))
        .replace("#include <color_fragment>", "#include <color_fragment>\n{vec3 q=vOP*" + F(c.ms || 1) + ";" + NZ + "diffuseColor.rgb*=1.0+" + F(c.mot == null ? 0.1 : c.mot) + "*nz;}");
      if (c.gl) sh.fragmentShader = sh.fragmentShader.replace("#include <emissivemap_fragment>", "#include <emissivemap_fragment>\ntotalEmissiveRadiance+=uGc*uGl;");
      let dd = "";
      if (c.fres) dd += "{float fr=pow(1.0-abs(dot(normalize(vNormal),normalize(vViewPosition))),2.0);gl_FragColor.a*=mix(" + F(c.fres[0]) + "," + F(c.fres[1]) + ",fr);}";
      if (c.op) dd += "gl_FragColor.a*=uOp;";
      if (dd) sh.fragmentShader = sh.fragmentShader.replace("#include <dithering_fragment>", "#include <dithering_fragment>\n" + dd);
    });
  }
  function paintGeo(T, g, hex) { const p = g.attributes.position, n = p.count, c = new Float32Array(n * 3), b = lin(T, hex);
    for (let i = 0; i < n; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i), f = 0.82 + 0.16 * Math.sin(x * 1.3 + y * 0.9) * Math.cos(z * 1.1 - y * 0.7); c[3 * i] = b.r * f; c[3 * i + 1] = b.g * f; c[3 * i + 2] = b.b * f; }
    g.setAttribute("color", new T.BufferAttribute(c, 3)); return g; }
  function molM(T, real, o) {
    o = o || {};
    if (!real) return new T.MeshStandardMaterial(Object.assign({ color: 0xffffff, roughness: 0.6, metalness: 0, vertexColors: true }, stdOnly(o)));
    return new T.MeshPhysicalMaterial(Object.assign({ color: 0xffffff, vertexColors: true, roughness: 0.5, metalness: 0, clearcoat: 0.35, clearcoatRoughness: 0.4, envMapIntensity: 0.7 }, o));
  }
  const ld = (ctx, T, url) => (typeof MK !== "undefined" && MK.loadMesh ? MK.loadMesh(T, url).then(g => (ctx.dead ? null : g.clone())) : Promise.reject(new Error("MK")));
  function scaleBar(T, len, label, size) { try { if (window.S1K && S1K.scale) return S1K.scale(T, len, label, { size: size || 0.4, th: len * 0.012 }); } catch (e) { /* без линийка */ } return null; }
  function lvl(ctx, G, key) { const g = new ctx.T.Group(); g.name = "lv_" + key; g.visible = false; G.scene.add(g); ctx.LV[key] = { g, base: 1 }; return g; }
  function rrShape(T, w, h, r) { const s = new T.Shape(), x = -w / 2, y = -h / 2; s.moveTo(x + r, y); s.lineTo(x + w - r, y); s.quadraticCurveTo(x + w, y, x + w, y + r); s.lineTo(x + w, y + h - r); s.quadraticCurveTo(x + w, y + h, x + w - r, y + h); s.lineTo(x + r, y + h); s.quadraticCurveTo(x, y + h, x, y + h - r); s.lineTo(x, y + r); s.quadraticCurveTo(x, y, x + r, y); return s; }
  // еритроцитна мембрана с радиално просветляване на центъра (хипохромия ∝ uPallor)
  function cellMat(T, real, hex) {
    const m = physMat(T, hex || COL.rbc, { roughness: 0.46, clearcoat: real ? 0.42 : 0, clearcoatRoughness: 0.35, envMapIntensity: 0.8 }, real);
    m.userData.uPallor = { value: 0 };
    return obc(m, "bgcell", sh => { sh.uniforms.uPallor = m.userData.uPallor;
      sh.vertexShader = sh.vertexShader.replace("#include <common>", "#include <common>\nvarying vec3 vLP;").replace("#include <begin_vertex>", "#include <begin_vertex>\nvLP=position;");
      sh.fragmentShader = sh.fragmentShader.replace("#include <common>", "#include <common>\nuniform float uPallor;varying vec3 vLP;")
        .replace("#include <color_fragment>", "#include <color_fragment>\n{float rr=length(vLP.xz);float pale=smoothstep(0.66,0.04,rr);diffuseColor.rgb*=0.9+0.12*sin(vLP.x*5.1+vLP.z*3.7)*cos(vLP.y*5.9+1.3)+0.05*sin(vLP.z*9.0);diffuseColor.rgb=mix(diffuseColor.rgb,vec3(1.0,0.55,0.42),pale*uPallor);}"); });
  }

  // =====================================================================================
  // НИВО 1: ЧЕТИРИТЕ ГРУПИ ABO — еритроцит с антигени, антитела в плазмата; донорска клетка отива при реципиента
  // (клетка ⌀ 7,8 µm; IgM ≈30 nm е силно уголемен, за да се вижда — виж бележката във въведението)
  // =====================================================================================
  const grpIdx = (a, b) => (a && b ? 2 : a ? 0 : b ? 1 : 3);   // колони: A, B, AB, 0
  const GAB = [[["B", -0.66, -2.0], ["B", 0.66, -2.0], ["B", 0, -3.15]], [["A", -0.66, -2.0], ["A", 0.66, -2.0], ["A", 0, -3.15]], [],
    [["A", -0.66, -2.0], ["B", 0.66, -2.0], ["B", -0.66, -3.25], ["A", 0.66, -3.25]]];   // антитела под всяка колона: [срещу кой антиген, dx, dy]
  function igmGeo(T) {   // IgM пентамер: 5 Y-единици около обща сърцевина, 10 рамена навън
    const mono = igMonomer(T, 1.5, 4), parts = [];
    for (let k = 0; k < 5; k++) { const a = k / 5 * Math.PI * 2, m = mono.clone(); m.rotateZ(a); m.translate(Math.cos(a + Math.PI / 2), Math.sin(a + Math.PI / 2), 0); parts.push(m); }
    parts.push(sph(T, 0.42, 0, 0, 0, 12)); mono.dispose();
    const g = merge(T, parts); g.computeVertexNormals(); return g;
  }
  function buildGroups(ctx, T, G) {
    const g = lvl(ctx, G, "groups"), real = ctx.real, low = ctx.low, nw = narrow(), V = (x, y, z) => new T.Vector3(x, y, z), CS = 1.15;
    const cols = ctx.gCols = nw ? [V(-1.9, 4.0, 0), V(1.9, 4.0, 0), V(-1.9, -2.4, 0), V(1.9, -2.4, 0)] : [V(-4.8, 1.3, 0), V(-1.6, 1.3, 0), V(1.6, 1.3, 0), V(4.8, 1.3, 0)];
    const cg = rbcGeo(T, low ? 24 : 36), anchors = cellAnchors(T, cg, low ? 44 : 70, 51);
    const gH = glycanGeo(T, "H"), gA = glycanGeo(T, "A");
    const am = k => physMat(T, COL["ag" + k], { roughness: 0.5, emissive: lin(T, COL["ag" + k]), emissiveIntensity: 0.16 }, real), mats = { H: am("H"), A: am("A"), B: am("B") };
    // клетка: H е основата върху всяка верига; A/B са допълнителна захар върху H (по-едра шапка в цвета на антигена)
    const mkCell = (a, b, mat) => { const cgp = new T.Group(), me = new T.Mesh(cg, mat); me.renderOrder = 2; cgp.add(me);
      const P = { H: pool(T, cgp, gH, mats.H, anchors.length, 2.2), A: pool(T, cgp, gA, mats.A, anchors.length, 2.2), B: pool(T, cgp, gA, mats.B, anchors.length, 2.2) }, q = new T.Quaternion();
      anchors.forEach((an, idx) => { const m = idx % 10; q.setFromUnitVectors(_v.Y, an.n); _v[2].copy(an.p).addScaledVector(an.n, -0.02);
        _v.s.set(0.4, 0.4, 0.4); _m[0].compose(_v[2], q, _v.s); P.H.m.setMatrixAt(P.H.k++, _m[0]);
        const k = a && b ? (m < 3 ? "A" : m < 6 ? "B" : null) : a ? (m < 6 ? "A" : null) : b ? (m < 6 ? "B" : null) : null;
        if (k) { _v.s.set(0.54, 0.54, 0.54); _m[0].compose(_v[2], q, _v.s); P[k].m.setMatrixAt(P[k].k++, _m[0]); } });
      ["H", "A", "B"].forEach(k => { P[k].m.count = P[k].set = P[k].k; P[k].m.instanceMatrix.needsUpdate = true; P[k].k = 0; });
      g.add(cgp); return { g: cgp, P }; };
    const cm = cellMat(T, real, COL.rbc); cm.userData.uPallor.value = 0.1;
    ctx.gTilt = new T.Quaternion().setFromEuler(new T.Euler(1.0, 0, 0.1));
    ctx.gCells = [[1, 0], [0, 1], [1, 1], [0, 0]].map(([a, b], c) => { const o = mkCell(a, b, cm); o.g.position.copy(cols[c]); o.g.scale.setScalar(CS); return o; });
    // донорска клетка (корал): носи антигените на донора; тръгва от неговата колона към плазмата на реципиента
    const dm = cellMat(T, real, COL.don); dm.userData.uPallor.value = 0;
    ctx.gDon = mkCell(1, 1, dm); ctx.gDon.g.visible = false;
    // антитела в плазмата: анти-A в цвета на A, анти-B в цвета на B (IgM пентамери)
    const ig = igmGeo(T), abm = k => physMat(T, COL["ag" + k], { roughness: 0.5, clearcoat: real ? 0.35 : 0, emissive: lin(T, COL["ag" + k]), emissiveIntensity: 0.12 }, real);
    ctx.gAbP = { A: pool(T, g, ig, abm("A"), 6, 2.4), B: pool(T, g, ig, abm("B"), 6, 2.4) };
    ctx.gAb = []; GAB.forEach((list, c) => list.forEach(([k, dx, dy], n) => ctx.gAb.push({ c, k, home: V(cols[c].x + dx, cols[c].y + dy, 0.25), ph: c * 1.7 + n * 2.3, pos: V(cols[c].x + dx, cols[c].y + dy, 0.25) })));
    ctx.gA = { cols: cols.map(c => V(c.x, c.y + 1.5, 0)), res: V(0, 0, 0) }; ctx.gT = 0; ctx.gPh = 0;
  }
  function updGroups(ctx, S, dt, t) {
    const p = S.p, cols = ctx.gCols, dI = grpIdx(p.dA, p.dB), rI = grpIdx(p.rA, p.rB), q = _q[2];
    ctx.gCells.forEach((o, c) => { q.setFromAxisAngle(_v.Y, t * 0.16 + c * 1.3); o.g.quaternion.copy(ctx.gTilt).multiply(q); o.g.position.y = cols[c].y + 0.07 * Math.sin(t * 0.7 + c * 1.9);
      const on = c === dI || c === rI ? 1.15 : 1.04; o.g.scale.setScalar(o.g.scale.x + (on - o.g.scale.x) * Math.min(1, dt * 3)); });
    // цикъл 8 s: поява при донора → път → среща с плазмата на реципиента → изчезване
    const PER = 8, u = (ctx.gT = (ctx.gT + dt) % PER) / PER, D = ctx.gDon, hitA = p.dA && !p.rA ? 1 : 0, hitB = p.dB && !p.rB ? 1 : 0, hit = hitA || hitB;
    const sc = sstep(0.0, 0.07, u) * (1 - sstep(0.93, 1.0, u)) * 0.92, mv = sstep(0.08, 0.4, u), bind = sstep(0.42, 0.58, u) * (1 - sstep(0.9, 0.97, u));
    const a = _v[4].copy(cols[dI]), b = _v[5].copy(cols[rI]); a.z += 1.3; a.y -= 0.2; b.y -= 2.55; b.z += 0.55;
    const tp = _v[6].lerpVectors(a, b, mv); tp.z += 0.9 * Math.sin(Math.PI * mv);
    if (hit && bind > 0.3) { tp.x += 0.04 * Math.sin(t * 31); tp.y += 0.04 * Math.cos(t * 27); }   // аглутинираната клетка трепти
    D.g.visible = sc > 0.01; D.g.position.copy(tp); D.g.scale.setScalar(Math.max(0.001, sc)); q.setFromAxisAngle(_v.Y, t * 0.5); D.g.quaternion.copy(ctx.gTilt).multiply(q);
    D.P.A.m.count = p.dA ? D.P.A.set : 0; D.P.B.m.count = p.dB ? D.P.B.set : 0;
    ctx.gA.res.set(tp.x, tp.y - 1.25, tp.z); ctx.gShow = u > 0.44 && u < 0.92; ctx.gComp = !hit;
    // антитела: плуват под своята колона; тези на реципиента, които разпознават донорски антиген, се закачат за клетката
    const PA = ctx.gAbP.A, PB = ctx.gAbP.B; PA.k = 0; PB.k = 0; let nb = 0;
    ctx.gAb.forEach(o => { const mine = o.c === rI && ((o.k === "A" && hitA) || (o.k === "B" && hitB)), w = mine ? bind : 0;
      _v[3].set(o.home.x + 0.12 * Math.sin(t * 0.6 + o.ph), o.home.y + 0.1 * Math.cos(t * 0.5 + o.ph * 1.4), o.home.z);
      if (w > 0) { const an = nb++ * 2.2 + 0.4; _v[7].set(tp.x + Math.cos(an) * 1.18, tp.y + Math.sin(an) * 0.92, tp.z + 0.2); _v[3].lerp(_v[7], w); }
      else if (o.c === rI && sc > 0.01) { const dx = _v[3].x - tp.x, dy = _v[3].y - tp.y, d = Math.hypot(dx, dy) || 1, need = 1.75 * sstep(0.25, 0.45, u) * (1 - sstep(0.9, 0.97, u)); if (d < need) { _v[3].x = tp.x + dx / d * need; _v[3].y = tp.y + dy / d * need; } }   // останалите се отместват
      o.pos.lerp(_v[3], Math.min(1, dt * 5)); q.setFromAxisAngle(_v[8].set(0, 0, 1), t * 0.3 + o.ph); put(o.k === "A" ? PA : PB, o.pos, 0.25, q); });
    endP(PA); endP(PB);
  }

  // =====================================================================================
  // НИВО 7: ПЛОЧКА ЗА ОПРЕДЕЛЯНЕ НА ГРУПА — кръвта на реципиента с анти-A, анти-B, анти-D + кръстосана проба
  // (ямка ⌀ ≈2 cm; еритроцитите са уголемени, за да се виждат зрънцата на аглутинацията)
  // =====================================================================================
  function buildTile(ctx, T, G) {
    const g = lvl(ctx, G, "tile"), real = ctx.real, low = ctx.low, nw = narrow(), R = RNG(977), V = (x, y, z) => new T.Vector3(x, y, z), RW = 1.12;
    const tg = new T.Group(); g.add(tg); ctx.tileG = tg;
    const W = ctx.tW = nw ? [V(-1.6, 0, -1.6), V(1.6, 0, -1.6), V(-1.6, 0, 1.6), V(1.6, 0, 1.6)] : [V(-4.5, 0, 0), V(-1.5, 0, 0), V(1.5, 0, 0), V(4.5, 0, 0)];
    // стъклена плочка
    const slab = new T.Mesh(new T.ExtrudeGeometry(rrShape(T, nw ? 6.8 : 12.6, nw ? 6.8 : 3.7, 0.4), { depth: 0.16, bevelEnabled: true, bevelThickness: 0.04, bevelSize: 0.04, bevelSegments: 3, curveSegments: 8 }),
      physMat(T, COL.tile, { roughness: 0.12, transparent: true, opacity: 0.4, depthWrite: false, clearcoat: real ? 1 : 0, clearcoatRoughness: 0.08 }, real));
    slab.rotation.x = -Math.PI / 2; slab.position.y = -0.25; slab.renderOrder = 1; tg.add(slab);
    // пръстени на ямките: цветът на серума (анти-A, анти-B, анти-D); четвъртата (кръстосана проба) показва резултата
    ctx.compU = { value: 1 };
    const ringG = new T.TorusGeometry(RW + 0.03, 0.05, 10, low ? 36 : 56); ringG.rotateX(Math.PI / 2);
    const rm = hex => physMat(T, hex, { roughness: 0.4, emissive: lin(T, hex), emissiveIntensity: 0.25 }, real);
    const xm = obc(physMat(T, 0xffffff, { roughness: 0.4 }, real), "bgring", sh => { sh.uniforms.uC = ctx.compU;
      sh.fragmentShader = sh.fragmentShader.replace("#include <common>", "#include <common>\nuniform float uC;")
        .replace("#include <color_fragment>", "#include <color_fragment>\n{diffuseColor.rgb=mix(vec3(0.56,0.0,0.03),vec3(0.62,0.66,0.7),uC);}")
        .replace("#include <emissivemap_fragment>", "#include <emissivemap_fragment>\ntotalEmissiveRadiance+=mix(vec3(0.56,0.0,0.03),vec3(0.62,0.66,0.7),uC)*0.3;"); });
    [rm(COL.agA), rm(COL.agB), rm(COL.agD), xm].forEach((m, w) => { const r = new T.Mesh(ringG, m); r.position.copy(W[w]); r.position.y = -0.02; r.renderOrder = 1.4; tg.add(r); });
    // капка: плазма/серум; хомогенно червена без реакция, избистря се при аглутинация
    const dg = new T.SphereGeometry(RW * 0.985, low ? 24 : 40, 10, 0, Math.PI * 2, 0, Math.PI / 2); dg.scale(1, 0.085, 1);
    ctx.tDrop = W.map(w => { const m = physMat(T, 0x8f1a1e, { roughness: 0.12, transparent: true, opacity: 0.8, depthWrite: false, clearcoat: real ? 1 : 0, clearcoatRoughness: 0.06 }, real), d = new T.Mesh(dg, m); d.position.copy(w); d.position.y = -0.03; d.renderOrder = 1.6; tg.add(d); return m; });
    ctx.tC0 = new T.Color(0x8f1a1e).convertSRGBToLinear(); ctx.tC1 = new T.Color(COL.serum).convertSRGBToLinear();
    // еритроцити: равномерна суспензия ↔ зрънца (клъстери)
    const N = ctx.tN = low ? 64 : 112, K = 7, cgeo = rbcGeo(T, low ? 8 : 10); ctx.tSc = low ? 0.105 : 0.082;
    ctx.tPool = pool(T, tg, cgeo, physMat(T, COL.rbc, { roughness: 0.5, clearcoat: real ? 0.3 : 0 }, real), 4 * N, 2);
    ctx.tU = []; ctx.tCl = []; ctx.tQ = []; ctx.tPh = [];
    for (let w = 0; w < 4; w++) { const cen = []; for (let k = 0; k < K; k++) { const rr = k ? 0.62 * RW : 0, an = k * 2 * Math.PI / (K - 1) + w * 0.7; cen.push([Math.cos(an) * rr, Math.sin(an) * rr]); }
      for (let n = 0; n < N; n++) { const rr = 0.9 * RW * Math.sqrt((n + 0.5) / N), an = n * 2.39996 + w;
        ctx.tU.push(V(W[w].x + Math.cos(an) * rr, 0.03 + 0.02 * R(), W[w].z + Math.sin(an) * rr));
        const c = cen[n % K], cr = 0.2 * Math.sqrt(R()), ca = R() * 6.283;
        ctx.tCl.push(V(W[w].x + c[0] + Math.cos(ca) * cr, 0.04 + 0.16 * R(), W[w].z + c[1] + Math.sin(ca) * cr));
        ctx.tQ.push(new T.Quaternion().setFromEuler(new T.Euler((R() - 0.5) * 0.9, R() * 6.283, (R() - 0.5) * 0.9))); ctx.tPh.push(R() * 6.283); } }
    ctx.tA = [0, 0, 0, 0];
    ctx.tL = { w: W.map(w => V(w.x, 0.3, w.z - RW - 0.3)), res: V(W[3].x, 0.3, W[3].z + RW + 0.45) };
  }
  function updTile(ctx, S, dt, t) {
    const p = S.p, N = ctx.tN, P = ctx.tPool, tgt = [p.rA ? 1 : 0, p.rB ? 1 : 0, p.rD ? 1 : 0, S.comp ? 0 : clamp(S.agg * 1.3, 0, 1)]; P.k = 0;
    ctx.tileG.rotation.z = 0.03 * Math.sin(t * 0.8); ctx.tileG.rotation.x = 0.02 * Math.sin(t * 0.63 + 1);   // плочката се поклаща, както при четене
    for (let w = 0; w < 4; w++) { const a = (ctx.tA[w] += (tgt[w] - ctx.tA[w]) * Math.min(1, dt * 1.3)), e = sstep(0, 1, a), m = ctx.tDrop[w];
      m.opacity = 0.82 - 0.5 * e; m.color.copy(ctx.tC0).lerp(ctx.tC1, e);
      for (let n = 0; n < N; n++) { const k = w * N + n, ph = ctx.tPh[k], jg = 0.03 * (1 - 0.6 * e);
        _v[3].lerpVectors(ctx.tU[k], ctx.tCl[k], e); _v[3].x += jg * Math.sin(t * 1.7 + ph); _v[3].z += jg * Math.cos(t * 1.3 + ph * 1.7);
        put(P, _v[3], ctx.tSc, ctx.tQ[k]); } }
    endP(P);
    if (ctx.compU) ctx.compU.value += (clamp(S.comp, 0, 1) - ctx.compU.value) * Math.min(1, dt * 4);
  }

  // =====================================================================================
  // НИВО 2: ЕРИТРОЦИТ С ГЛИКОКАЛИКС И АНТИГЕНИ (⌀ 7,8 µm; радиус 3 ед.)
  // =====================================================================================
  const CR = 3;
  function glycanGeo(T, kind) {
    // стълбче (стъбло) по +y + разклонени захари на върха
    const stalk = new T.CylinderGeometry(0.05, 0.06, 0.42, 7); stalk.translate(0, 0.21, 0);
    const parts = [stalk, sph(T, 0.1, 0, 0.46, 0, 9)];
    if (kind === "A" || kind === "B") { parts.push(sph(T, 0.085, 0.11, 0.54, 0.02, 9), sph(T, 0.085, -0.1, 0.55, -0.03, 9)); }
    else parts.push(sph(T, 0.07, 0.07, 0.53, 0, 8));
    const g = merge(T, parts); g.computeVertexNormals(); return g;
  }
  function dProtGeo(T) { const g = lumpy(T, 0.14, 0, 0.14, 0, 9, 0.85, 1.35, 0.85, 0.12, LOW() ? 14 : 20); g.computeVertexNormals(); return g; }
  // равномерно разпределени котви по повърхността на двойновдлъбнатия диск (с нормала навън)
  function cellAnchors(T, geo, N, seed) {
    const pos = geo.attributes.position, nrm = geo.attributes.normal, cnt = pos.count, R = RNG(seed), out = [];
    for (let k = 0; k < N; k++) {
      const i = Math.floor(R() * cnt), x = pos.getX(i), y = pos.getY(i), z = pos.getZ(i), rr = Math.hypot(x, z);
      if (rr < 0.33 && Math.abs(y) < 0.14) { k--; continue; } // пропусни дъното на ямката
      out.push({ p: new T.Vector3(x, y, z), n: new T.Vector3(nrm.getX(i), nrm.getY(i), nrm.getZ(i)).normalize() });
    }
    return out;
  }
  function buildRbc(ctx, T, G) {
    const g = lvl(ctx, G, "rbc"), real = ctx.real;
    const geo = rbcGeo(T, ctx.low ? 28 : 44); geo.scale(CR, CR, CR); geo.computeVertexNormals();
    ctx.rbcMat = cellMat(T, real, COL.rbc); ctx.rbcMat.userData.uPallor.value = 0.12;
    const cell = new T.Mesh(geo, ctx.rbcMat); cell.renderOrder = 2; g.add(cell); ctx.rbcCell = cell;
    // гликокаликс: тънък размазан слой върху мембраната (лек Френел)
    const gcM = physMat(T, COL.memb, { roughness: 0.7, transparent: true, opacity: 0.16, depthWrite: false }, real);
    const gc = new T.Mesh(geo.clone().scale(1.04, 1.12, 1.04), gcM); gc.renderOrder = 1.6; g.add(gc);
    // антигени: H винаги; A/B/D по групата
    const anchors = cellAnchors(T, geo, ctx.low ? 120 : 220, 77);
    const kinds = { H: COL.agH, A: COL.agA, B: COL.agB, D: COL.agD };
    ctx.ag = {}; const assign = { H: [], A: [], B: [], D: [] };
    anchors.forEach((a, idx) => { const m = idx % 10; if (m < 5) assign.H.push(a); else if (m < 7) assign.A.push(a); else if (m < 9) assign.B.push(a); else assign.D.push(a); });
    ["H", "A", "B", "D"].forEach(k => {
      const geoK = k === "D" ? dProtGeo(T) : glycanGeo(T, k), mat = physMat(T, kinds[k], { roughness: 0.5, emissive: lin(T, kinds[k]), emissiveIntensity: 0.14, clearcoat: real && k === "D" ? 0.4 : 0 }, real);
      const P = pool(T, g, geoK, mat, assign[k].length, 2.2), q = new T.Quaternion(), asc = k === "D" ? 1.7 : 1.5;
      assign[k].forEach(a => { q.setFromUnitVectors(_v.Y, a.n); _v[2].copy(a.p).addScaledVector(a.n, 0.08); _v.s.set(asc, asc, asc); _m[0].compose(_v[2], q, _v.s); P.m.setMatrixAt(P.k++, _m[0]); });
      P.m.count = P.k; P.m.instanceMatrix.needsUpdate = true; P.set = P.k; P.k = 0; ctx.ag[k] = P;
    });
    const sc = scaleBar(T, CR, "2 µm", 0.7); if (sc) { sc.position.set(0, -CR - 0.7, 0); g.add(sc); }
    ctx.rA = { memb: new T.Vector3(CR * 0.7, 0.2, CR * 0.4), H: anchors.find(() => true).p.clone().multiplyScalar(1.3), A: null, B: null, D: null };
    const pick = kset => { for (let m = 0; m < anchors.length; m++) { const idx = m % 10; if ((kset === "A" && idx >= 5 && idx < 7) || (kset === "B" && idx >= 7 && idx < 9) || (kset === "D" && idx >= 9)) return anchors[m].p.clone().multiplyScalar(1.35); } return anchors[0].p.clone(); };
    ctx.rA.A = pick("A"); ctx.rA.B = pick("B"); ctx.rA.D = pick("D");
    // по-реалистична геометрия от модела cell_rbc (ORG "rbc", CC BY)
    if (real && window.ORG && ORG.load) ORG.load("rbc").then(o => {
      if (ctx.dead || !o) return; let mesh = null; o.traverse(x => { if (x.isMesh && !mesh) mesh = x; }); if (!mesh) return;
      const mg = mesh.geometry.clone(); mg.computeBoundingBox(); const sz = new T.Vector3(); mg.boundingBox.getSize(sz);
      if (sz.x < sz.y * 0.7) mg.rotateZ(Math.PI / 2); else if (sz.z < sz.y * 0.7) mg.rotateX(Math.PI / 2);
      mg.center(); mg.computeBoundingBox(); mg.boundingBox.getSize(sz); const s = 2 * CR / Math.max(sz.x, sz.z); mg.scale(s, s, s); mg.computeVertexNormals();
      const nm = mesh.material && mesh.material.normalMap ? mesh.material.normalMap : null; if (nm && !real) nm.dispose();
      const og = cell.geometry; cell.geometry = mg; if (nm && ctx.rbcMat.isMeshPhysicalMaterial) { ctx.rbcMat.normalMap = nm; ctx.rbcMat.normalScale.set(0.6, 0.6); ctx.rbcMat.needsUpdate = true; }
      og.dispose(); o.traverse(x => { if (x.isMesh && x.material && x.material.normalMap !== nm) x.material.dispose(); });
      if (ORG.credit) { try { ORG.credit(G.cv.parentElement, ["rbc"]); } catch (e) { } }
    }).catch(e => { if (!ctx.dead) console.warn("bgroups-3d: rbc", e && e.message); });
  }
  function updRbc(ctx, S, dt, t) {
    const p = S.p; const show = { H: 1, A: p.dA ? 1 : 0, B: p.dB ? 1 : 0, D: p.dD ? 1 : 0 };
    ["H", "A", "B", "D"].forEach(k => { const P = ctx.ag[k]; if (P) P.m.count = show[k] ? P.set : 0; });
    if (ctx.rbcMat) ctx.rbcMat.userData.uPallor.value = 0.12;
    if (ctx.rbcCell) ctx.rbcCell.rotation.y = t * 0.12;
  }

  // =====================================================================================
  // НИВО 3: АНТИТЕЛА — IgM пентамер (процедурен) + IgG мономер (PDB igg.txt)
  // =====================================================================================
  function igMonomer(T, armLen, seed) {
    // Y-форма: Fc стъбло + 2 Fab рамена
    const parts = [new T.CylinderGeometry(0.16, 0.2, 0.7, 9)]; parts[0].translate(0, -0.35, 0);
    [-1, 1].forEach(s => { const fab = lumpy(T, 0.2, 0, 0, 0, seed + s * 2, 0.62, 1.5, 0.62, 0.1, LOW() ? 12 : 16); const g2 = fab.clone();
      g2.rotateZ(s * 0.5); g2.translate(s * armLen * 0.4, armLen * 0.55, 0); parts.push(g2); fab.dispose();
      const link = new T.CylinderGeometry(0.1, 0.12, armLen * 0.5, 7); link.rotateZ(-s * 0.5); link.translate(s * armLen * 0.2, armLen * 0.28, 0); parts.push(link); });
    const g = merge(T, parts); g.computeVertexNormals(); return g;
  }
  function buildAntibody(ctx, T, G) {
    const g = lvl(ctx, G, "antibody"), real = ctx.real, V = (x, y, z) => new T.Vector3(x, y, z);
    // --- IgM пентамер: 5 единици радиално в плоскост, обща сърцевина (J-верига), 10 рамена навън ---
    const pg = new T.Group(); pg.position.set(-1.6, 0, 0); g.add(pg); ctx.igmG = pg;
    const im = physMat(T, COL.igm, { roughness: 0.5, clearcoat: real ? 0.4 : 0, emissive: lin(T, COL.igm), emissiveIntensity: 0.1 }, real);
    const mono = igMonomer(T, 1.5, 4); ctx.igmArms = [];
    for (let j = 0; j < 5; j++) { const u = new T.Mesh(mono.clone(), im), a = j / 5 * Math.PI * 2;
      u.rotation.z = a; u.position.set(Math.cos(a + Math.PI / 2) * 1.0, Math.sin(a + Math.PI / 2) * 1.0, 0); u.renderOrder = 2; pg.add(u);
      ctx.igmArms.push({ u, a }); }
    mono.dispose();
    const hub = new T.Mesh(sph(T, 0.42, 0, 0, 0, 14), physMat(T, 0x5b2a86, { roughness: 0.5 }, real)); hub.renderOrder = 2.2; pg.add(hub);
    // антигени, които рамената хващат (A, D) по върховете
    const agm = { A: physMat(T, COL.agA, { emissive: lin(T, COL.agA), emissiveIntensity: 0.18 }, real), D: physMat(T, COL.agD, { emissive: lin(T, COL.agD), emissiveIntensity: 0.18 }, real) };
    ctx.igmTips = [];
    for (let j = 0; j < 5; j++) { const a = j / 5 * Math.PI * 2 + Math.PI / 2, rr = 2.5, col = j % 2 ? agm.D : agm.A;
      const tip = new T.Mesh(glycanGeo(T, "A"), col); tip.scale.setScalar(0.8); tip.position.set(Math.cos(a) * rr - 1.6, Math.sin(a) * rr, 0);
      const q = new T.Quaternion().setFromUnitVectors(_v.Y, V(-Math.cos(a), -Math.sin(a), 0)); tip.quaternion.copy(q); tip.renderOrder = 2.2; g.add(tip); ctx.igmTips.push(tip); }
    // --- IgG мономер (PDB) отдясно, по-малък; анти-D #e64980 ---
    const ig = new T.Group(); ig.position.set(2.9, 0.2, 0); g.add(ig); ctx.iggG = ig;
    const iggMat = physMat(T, COL.igg, { roughness: 0.5, clearcoat: real ? 0.4 : 0, emissive: lin(T, COL.igg), emissiveIntensity: 0.1 }, real);
    const fallback = new T.Mesh(igMonomer(T, 1.2, 9), iggMat); fallback.scale.setScalar(0.62); fallback.renderOrder = 2; ig.add(fallback); ctx.iggMesh = fallback;
    if (real) ld(ctx, T, "m/mol/igg.txt").then(geo => { if (!geo || ctx.dead) return; geo.computeBoundingBox(); const c = new T.Vector3(); geo.boundingBox.getCenter(c); const sz = new T.Vector3(); geo.boundingBox.getSize(sz);
      const k = 2.2 / Math.max(sz.x, sz.y, sz.z); geo.translate(-c.x, -c.y, -c.z); geo.scale(k, k, k); geo.computeVertexNormals(); paintGeo(T, geo, COL.igg);
      const mm = molM(T, real, { emissive: lin(T, COL.igg), emissiveIntensity: 0.08 }); const me = new T.Mesh(geo, mm); me.renderOrder = 2; ig.add(me);
      fallback.visible = false; ctx.iggMesh = me; }).catch(e => { if (!ctx.dead) console.warn("bgroups-3d: igg", e && e.message); });
    const sc = scaleBar(T, 1, "10 nm", 0.5); if (sc) { sc.position.set(-1.6, -3.0, 0); g.add(sc); }
    ctx.abA = { igm: V(-1.6, 3.1, 0), igg: V(2.9, 1.9, 0), A: V(0.8, 0.4, 0), D: V(-1.6, 2.6, 0.2) };
  }
  function updAntibody(ctx, S, dt, t) {
    // рамената леко „дишат“ към антигените
    if (ctx.igmArms) ctx.igmArms.forEach((o, j) => { o.u.rotation.z = o.a + 0.08 * Math.sin(t * 1.4 + j); });
    if (ctx.igmG) ctx.igmG.rotation.z = 0.12 * Math.sin(t * 0.3);
    if (ctx.iggG) { ctx.iggG.rotation.y = t * 0.4; const on = S.p.antiD > 0; if (ctx.iggMesh) ctx.iggMesh.visible = true; ctx.iggG.scale.setScalar(on ? 1 : 0.92); }
  }

  // =====================================================================================
  // НИВО 4: АГЛУТИНАЦИЯ — клетки в решетка + IgM мостове
  // =====================================================================================
  function buildLattice(ctx, T, G) {
    const g = lvl(ctx, G, "lattice"), real = ctx.real, R = RNG(131);
    const N = ctx.low ? 14 : 22, home = [], spread = [];
    // 2–3 подклъстера → изглежда като струпвания, не каша
    const centers = [new T.Vector3(-1.4, 0.4, 0), new T.Vector3(1.5, -0.3, 0.3), new T.Vector3(0.1, 1.2, -0.6)];
    for (let i = 0; i < N; i++) {
      const c = centers[i % centers.length], hp = new T.Vector3(c.x + (R() * 2 - 1) * 1.1, c.y + (R() * 2 - 1) * 1.1, c.z + (R() * 2 - 1) * 1.0);
      home.push(hp); spread.push(new T.Vector3((R() * 2 - 1) * 3.7, (R() * 2 - 1) * 3.0, (R() * 2 - 1) * 3.2));
    }
    ctx.latN = N; ctx.latHome = home; ctx.latSpread = spread; ctx.latPos = home.map(p => p.clone());
    ctx.latRot = []; for (let i = 0; i < N; i++) ctx.latRot.push(new T.Euler(R() * 6, R() * 6, R() * 6));
    const cell = rbcGeo(T, ctx.low ? 16 : 24); cell.scale(0.85, 0.85, 0.85); cell.computeVertexNormals();
    ctx.latPool = pool(T, g, cell, cellMat(T, real, COL.rbc), N, 2);
    ctx.latPool.m.material.userData.uPallor.value = 0.1;
    // мостове (IgM)
    ctx.brPool = pool(T, g, new T.CylinderGeometry(1, 1, 1, 7), physMat(T, COL.bridge, { roughness: 0.5, emissive: lin(T, COL.bridge), emissiveIntensity: 0.3 }, real), ctx.low ? 40 : 80, 2.5);
    // двойки съседи за мостове (по разстояние в home)
    const pairs = []; for (let i = 0; i < N; i++) for (let j = i + 1; j < N; j++) { const d = home[i].distanceTo(home[j]); if (d < 2.1) pairs.push([i, j, d]); }
    pairs.sort((a, b) => a[2] - b[2]); ctx.latPairs = pairs.slice(0, ctx.low ? 36 : 72);
    const sc = scaleBar(T, 4, "20 µm", 0.9); if (sc) { sc.position.set(0, -4.2, 0); g.add(sc); }
    ctx.lA = { rbc: new T.Vector3(1.5, -0.3, 0.3), bridge: new T.Vector3(0, 0.2, 0), aggr: new T.Vector3(-1.4, 0.4, 0) };
  }
  function updLattice(ctx, S, dt, t) {
    const a = clamp(S.agg, 0, 1), N = ctx.latN, q = _q[2], e = _v.e, P = ctx.latPool; P.k = 0;
    // колкото по-голяма аглутинация, толкова по-плътна решетка (от разпръснато към струпано)
    const pull = sstep(0.05, 0.9, a);
    for (let i = 0; i < N; i++) {
      _v[3].lerpVectors(ctx.latSpread[i], ctx.latHome[i], pull);
      _v[3].x += 0.1 * Math.sin(t * 0.6 + i); _v[3].y += 0.1 * Math.cos(t * 0.5 + i * 1.3);
      ctx.latPos[i].copy(_v[3]); const r = ctx.latRot[i]; e.set(r.x + t * 0.08, r.y + t * 0.05, r.z); q.setFromEuler(e); put(P, _v[3], 1, q);
    }
    endP(P);
    // мостове: показват се с аглутинацията; дебелина ∝ igm
    const B = ctx.brPool; B.k = 0; const nb = Math.round(ctx.latPairs.length * pull), rw = clamp(0.06 + S.igm / 256 * 0.08, 0.06, 0.16);
    for (let k = 0; k < nb; k++) { const [i, j] = ctx.latPairs[k]; seg(B, ctx.latPos[i], ctx.latPos[j], rw); }
    endP(B);
  }

  // =====================================================================================
  // НИВО 5: ХЕМОЛИЗА — МАК пори (вътресъдово) / макрофаг (извънсъдово), свободен Hb, бъбрек
  // =====================================================================================
  function buildHemolysis(ctx, T, G) {
    const g = lvl(ctx, G, "hemolysis"), real = ctx.real, V = (x, y, z) => new T.Vector3(x, y, z);
    // централен еритроцит (вътресъдова хемолиза)
    const geo = rbcGeo(T, ctx.low ? 26 : 40); geo.scale(2.4, 2.4, 2.4); geo.computeVertexNormals();
    ctx.hCellMat = cellMat(T, real, COL.rbc); ctx.hCellMat.userData.uPallor.value = 0.12;
    const cell = new T.Mesh(geo, ctx.hCellMat); cell.renderOrder = 2; g.add(cell); ctx.hCell = cell;
    // МАК пори по мембраната (fallback — къса „гъбка“; реално — PDB 6H04 mac_x)
    const anchors = cellAnchors(T, geo, ctx.low ? 5 : 7, 201);
    ctx.macMat = physMat(T, COL.mac, { roughness: 0.55, metalness: 0.1, clearcoat: real ? 0.3 : 0 }, real);
    ctx.macMeshes = []; ctx.macAnchors = anchors;
    const fb = macFallbackGeo(T);
    anchors.forEach(a => { const me = new T.Mesh(fb.clone(), ctx.macMat); const q = new T.Quaternion().setFromUnitVectors(_v.Y, a.n);
      me.quaternion.copy(q); me.position.copy(a.p).addScaledVector(a.n, -0.05); me.scale.setScalar(0.0001); me.renderOrder = 2.3; g.add(me); ctx.macMeshes.push(me); });
    if (real) ld(ctx, T, "m/mol/mac_x.txt").then(mg => { if (!mg || ctx.dead) return;
      mg.computeBoundingBox(); const c = new T.Vector3(); mg.boundingBox.getCenter(c); const sz = new T.Vector3(); mg.boundingBox.getSize(sz);
      // най-дългата ос → по +y (оста на порьата); извънклетъчната част нагоре, мембраната при y≈0
      const ax = sz.x > sz.y && sz.x > sz.z ? "x" : sz.z > sz.y ? "z" : "y";
      if (ax === "x") mg.rotateZ(Math.PI / 2); else if (ax === "z") mg.rotateX(-Math.PI / 2);
      mg.translate(-c.x, -c.y, -c.z); mg.computeBoundingBox(); mg.boundingBox.getSize(sz); const k = 0.95 / Math.max(sz.x, sz.z); mg.scale(k, k, k);
      mg.translate(0, 0.9 * (0.5 * sz.y * k) - 0.1, 0); mg.computeVertexNormals();
      ctx.macMeshes.forEach(me => { const og = me.geometry; me.geometry = mg.clone(); og.dispose(); }); mg.dispose();
    }).catch(e => { if (!ctx.dead) console.warn("bgroups-3d: mac", e && e.message); });
    // свободен Hb (тъмночервени капки от порите)
    ctx.hbPool = pool(T, g, sph(T, 0.2, 0, 0, 0, 9), physMat(T, COL.fhb, { roughness: 0.5, emissive: lin(T, 0x4a0808), emissiveIntensity: 0.25 }, real), ctx.low ? 60 : 130, 1.5);
    ctx.hbSrc = new Float32Array((ctx.low ? 60 : 130) * 4); const Rn = RNG(303);
    for (let i = 0; i < ctx.hbPool.max; i++) { const a = anchors[i % anchors.length]; ctx.hbSrc[4 * i] = a.p.x; ctx.hbSrc[4 * i + 1] = a.p.y; ctx.hbSrc[4 * i + 2] = a.p.z; ctx.hbSrc[4 * i + 3] = Rn(); }
    // макрофаг (извънсъдова хемолиза, слезка) отляво, който поглъща клетка
    const mg2 = new T.Group(); mg2.position.set(-4.5, 0.2, -0.3); g.add(mg2); ctx.macroG = mg2;
    const macro = new T.Mesh(lumpy(T, 2.4, 0, 0, 0, 7, 1, 0.9, 1, 0.16, LOW() ? 18 : 26), tisM(T, COL.macro, real, { roughness: 0.6, clearcoat: real ? 0.4 : 0 }, { ms: 2.2, mot: 0.16 })); macro.renderOrder = 2; mg2.add(macro);
    const eaten = new T.Mesh(rbcGeo(T, 16), cellMat(T, real, COL.rbc)); eaten.geometry.scale(1.1, 1.1, 1.1); eaten.position.set(0.6, 0.3, 1.2); eaten.renderOrder = 2.2; mg2.add(eaten); ctx.hEaten = eaten;
    // билирубин (оранжеви частици от макрофага)
    ctx.biliPool = pool(T, g, sph(T, 0.22, 0, 0, 0, 8), physMat(T, COL.bili, { roughness: 0.5, emissive: lin(T, COL.bili), emissiveIntensity: 0.3 }, real), ctx.low ? 30 : 60, 1.5);
    ctx.biliSrc = new Float32Array(ctx.biliPool.max * 4); const Rb = RNG(404);
    for (let i = 0; i < ctx.biliPool.max; i++) { ctx.biliSrc[4 * i] = Rb() * 2 - 1; ctx.biliSrc[4 * i + 1] = Rb() * 2 - 1; ctx.biliSrc[4 * i + 2] = Rb() * 2 - 1; ctx.biliSrc[4 * i + 3] = Rb(); }
    // бъбрек + урина (вдясно долу)
    const kg = new T.Group(); kg.position.set(3.9, -1.3, -0.2); g.add(kg); ctx.kidG = kg;
    ctx.kidMat = tisM(T, COL.kidney, real, { roughness: 0.55, clearcoat: real ? 0.45 : 0, emissive: lin(T, 0x0a2a4a), emissiveIntensity: 0, gl: true, U: (ctx.kidU = { uGl: { value: 0 }, uGc: { value: lin(T, 0x2a6aa0) } }) }, { ms: 2.4, mot: 0.14, gl: true });
    const kidney = new T.Mesh(lumpy(T, 1.5, 0, 0, 0, 5, 0.72, 1.1, 0.55, 0.1, LOW() ? 16 : 24), ctx.kidMat); kidney.renderOrder = 2; kg.add(kidney);
    ctx.urineMat = physMat(T, COL.urine, { roughness: 0.4, transparent: true, opacity: 0.85, depthWrite: false, emissive: lin(T, 0x1a0404), emissiveIntensity: 0.15 }, real);
    const ur = new T.Mesh(new T.CylinderGeometry(0.22, 0.3, 1.4, 16), ctx.urineMat); ur.position.set(0.1, -1.5, 0); ur.renderOrder = 1.4; kg.add(ur); ctx.urine = ur;
    const sc = scaleBar(T, 2.4, "2 µm", 0.6); if (sc) { sc.position.set(0, -2.6, 0); g.add(sc); }
    ctx.hA = { mac: anchors[0].p.clone().multiplyScalar(1.4), fhb: V(1.6, 1.3, 0.6), macro: V(-4.5, 1.9, 0), bili: V(-4.5, 2.7, 0.6), kidney: V(3.9, 0.3, 0) };
  }
  function macFallbackGeo(T) { const stem = new T.CylinderGeometry(0.22, 0.3, 0.6, 14, 1, true); stem.translate(0, 0.3, 0);
    const rim = new T.TorusGeometry(0.28, 0.08, 10, 18); rim.rotateX(Math.PI / 2); rim.translate(0, 0.58, 0);
    const g = merge(T, [stem, rim]); g.computeVertexNormals(); return g; }
  function updHemolysis(ctx, S, dt, t) {
    const iv = clamp(S.ivShare, 0, 1), hemo = clamp(S.hemoPct / 100, 0, 1), fHb = clamp(S.fHb / 1400, 0, 1), bili = clamp((S.bili - 0.6) / 6, 0, 1), aki = clamp(S.aki, 0, 1);
    // вътресъдово: пори порастват и клетката бледнее (призрак)
    const ivOn = iv * hemo; ctx.macMeshes.forEach((me, i) => { const sc = 1.1 * sstep(0.05, 0.6, ivOn) * (0.8 + 0.2 * Math.sin(t * 2 + i)); me.scale.setScalar(Math.max(0.0001, sc)); });
    if (ctx.hCellMat) ctx.hCellMat.userData.uPallor.value = 0.12 + 0.7 * ivOn;
    if (ctx.hCell) { ctx.hCell.rotation.y = t * 0.1; ctx.hCell.scale.setScalar(1 - 0.12 * ivOn); }
    // свободен Hb от порите ∝ fHb·ivShare
    const HP = ctx.hbPool; HP.k = 0; const nH = Math.round(HP.max * Math.min(1, fHb * iv + 0.02 * ivOn)); const src = ctx.hbSrc, v = _v[4];
    for (let i = 0; i < nH; i++) { const a = (src[4 * i + 3] + t * 0.22) % 1, gr = 2.6 * a;
      v.set(src[4 * i] * (1 + a * 0.8) + 0.5 * Math.sin(i * 1.7 + t), src[4 * i + 1] * (1 + a) + gr * 0.3, src[4 * i + 2] * (1 + a * 0.8) + 0.4 * Math.cos(i * 2.1 + t));
      put(HP, v, 0.9 * (1 - a) * (0.4 + a * 6 > 1 ? 1 : a * 6), null); }
    endP(HP);
    // извънсъдово: макрофагът поглъща клетка (при нисък ivShare) + билирубин
    const exOn = (1 - iv) * hemo; if (ctx.macroG) ctx.macroG.visible = exOn > 0.05;
    if (ctx.hEaten) { ctx.hEaten.scale.setScalar(Math.max(0.05, 1 - 0.7 * exOn)); ctx.hEaten.position.set(0.6 - 0.4 * exOn, 0.3 - 0.2 * exOn, 1.2 - 0.9 * exOn); }
    const BP = ctx.biliPool; BP.k = 0; const nB = Math.round(BP.max * Math.min(1, bili)); const bs = ctx.biliSrc, bc = ctx.macroG ? ctx.macroG.position : _v[5].set(0, 0, 0);
    for (let i = 0; i < nB; i++) { const a = (bs[4 * i + 3] + t * 0.15) % 1; v.set(bc.x + bs[4 * i] * 3 * (0.4 + a), bc.y + 1.2 + bs[4 * i + 1] * 2 + a * 3, bc.z + bs[4 * i + 2] * 2.5 * (0.4 + a)); put(BP, v, 0.85 * (1 - a * 0.7), null); }
    endP(BP);
    // бъбрек свети ∝ aki; урина потъмнява ∝ fHb
    if (ctx.kidU) ctx.kidU.uGl.value = aki * (0.4 + 0.3 * Math.sin(t * 3));
    if (ctx.urineMat) { const dark = fHb; _v.c.setRGB(0.5 - 0.42 * dark, 0.12 - 0.1 * dark, 0.12 - 0.08 * dark); ctx.urineMat.color.copy(_v.c).convertSRGBToLinear(); ctx.urineMat.opacity = 0.35 + 0.55 * dark; }
  }

  // =====================================================================================
  // НИВО 6: ПОКАЗАТЕЛИ — панел с референтни клетки + хистограма (фронтален)
  // =====================================================================================
  const NBAR = 24, HX0 = -3.4, HX1 = 3.4, HY0 = -2.2, HBARW = (HX1 - HX0) / NBAR;
  function buildIndices(ctx, T, G) {
    const g = lvl(ctx, G, "indices"), real = ctx.real, V = (x, y, z) => new T.Vector3(x, y, z);
    // референтни клетки: микроцит (бледа), нормоцит, макроцит, ретикулоцит — с диаметър по MCV
    const geo = rbcGeo(T, ctx.low ? 22 : 34);
    const refs = [["micro", 0.62, COL.rbc, 0.8, -2.6], ["normo", 0.9, COL.rbc, 0.12, -0.6], ["macro", 1.25, COL.rbc, 0.1, 1.7], ["retic", 1.0, COL.retic, 0.1, 3.6]];
    ctx.refCells = []; refs.forEach(([k, sc, col, pal, x]) => { const mat = cellMat(T, real, col); mat.userData.uPallor.value = pal;
      const me = new T.Mesh(geo.clone().scale(sc, sc, sc), mat); me.rotation.x = Math.PI / 2 - 0.5; me.rotation.z = 0.2; me.position.set(x, 1.9, 0); me.renderOrder = 2; g.add(me); ctx.refCells.push({ k, me, mat }); });
    // хистограма: стълбчета (височина по гаусиана MCV±RDW)
    ctx.histPool = pool(T, g, new T.BoxGeometry(HBARW * 0.72, 1, 0.3), physMat(T, COL.hist, { roughness: 0.5, emissive: lin(T, COL.hist), emissiveIntensity: 0.12 }, real), NBAR, 2);
    for (let i = 0; i < NBAR; i++) { _m[0].identity(); ctx.histPool.m.setMatrixAt(i, _m[0]); } ctx.histPool.m.count = NBAR;
    // оси и зони (микро | нормо | макро) — тънки линии
    const axM = physMat(T, 0x495057, { roughness: 0.7 }, real);
    const axis = new T.Mesh(new T.BoxGeometry(HX1 - HX0 + 0.3, 0.04, 0.1), axM); axis.position.set((HX0 + HX1) / 2, HY0 - 0.05, 0); g.add(axis);
    // граници на зоните микро(<80) | нормо | макро(>100) — тънки вертикални маркери
    [80, 100].forEach(v => { const mk = new T.Mesh(new T.BoxGeometry(0.03, 2.8, 0.08), axM); mk.position.set(volToX(v), HY0 + 1.4, 0); g.add(mk); });
    ctx.iA = { micro: V(-2.6, 2.7, 0), normo: V(-0.6, 2.8, 0), macro: V(1.7, 3.0, 0), retic: V(3.6, 2.8, 0), hist: V(0, HY0 + 2.6, 0) };
  }
  const volToX = v => HX0 + (clamp(v, 55, 125) - 55) / 70 * (HX1 - HX0);
  function updIndices(ctx, S, dt, t) {
    const MCV = isFinite(S.MCV) ? S.MCV : 90, RDW = isFinite(S.p.RDW) ? S.p.RDW : 13, sigma = Math.max(3.5, MCV * RDW / 100 * 0.9);
    const P = ctx.histPool, peak = 2.4;
    for (let i = 0; i < NBAR; i++) { const x = HX0 + (i + 0.5) * HBARW, v = 55 + (i + 0.5) / NBAR * 70, z = (v - MCV) / sigma, h = peak * Math.exp(-0.5 * z * z) + 0.04;
      _v[3].set(x, HY0 + h / 2, 0); _v.s.set(1, h, 1); _m[0].compose(_v[3], _q[9], _v.s); P.m.setMatrixAt(i, _m[0]); }
    P.m.instanceMatrix.needsUpdate = true;
    // референтните клетки леко се въртят; „нормоцит“ отбелязва текущия клас чрез лек пулс
    if (ctx.refCells) ctx.refCells.forEach((c, j) => { c.me.rotation.z = 0.2 + 0.1 * Math.sin(t * 0.5 + j);
      const cls = S.anemClass, hit = (c.k === "micro" && cls < 0) || (c.k === "normo" && cls === 0) || (c.k === "macro" && cls > 0);
      c.me.scale.setScalar((hit ? 1.08 + 0.05 * Math.sin(t * 3) : 1) * (c.k === "micro" ? 1 : 1)); });
    // ретикулоцитна бледост/наситеност по MCHC
    const pal = clamp((34 - (isFinite(S.MCHC) ? S.MCHC : 33)) / 6, 0, 1);
    if (ctx.refCells) { const m = ctx.refCells.find(c => c.k === "micro"); if (m) m.mat.userData.uPallor.value = 0.55 + 0.35 * pal; }
  }

  // ---------- камера по етапи [x, y, z, r, th, phi] ----------
  const FOC = [
    [0, 0.1, 0, 12.8, 0.0, 1.5], [0, 0.1, 0, 10.4, 0.34, 1.26], [0.4, 0.1, 0, 9.4, 0.2, 1.42],
    [0, 0.2, 0, 9.6, 0.45, 1.3], [0.2, 0, 0, 10.6, 0.3, 1.34], [0, 0.6, 0, 8.4, 0.0, 1.5], [0, 0, 0.2, 13.4, 0.0, 0.78]
  ];
  const PH = [1, 0.95, 0.95, 0.95, 0.92, 0.95, 1], FOCN = { 0: [0, -0.5, 0, 17.6, 0.0, 1.5], 6: [0, 0, 0.3, 17, 0.0, 0.62] };   // телефон: решетка 2×2
  const narrow = () => typeof matchMedia === "function" && matchMedia("(max-width:700px)").matches;

  // ---------- изграждане ----------
  function build(G, T, ctx, H) {
    H.ctx = ctx; ctx.H = H; ctx.T = T; ctx.G = G; ctx.dead = false; ctx.real = isReal(); ctx.low = LOW(); tmp(T); ctx.LV = {}; ctx.si = -1; ctx.zt = 1; ctx.t = 0;
    if (window.SEC3D && SEC3D[ID]) SEC3D[ID]._ctx = ctx;
    if (ctx.real && typeof MK !== "undefined" && MK.env) { try { G.scene.environment = MK.env(T, G.ren); } catch (e) { /* без среда */ } }
    G.ren.toneMappingExposure = ctx.real ? 1.0 : 1.1;
    const wrapEl = G.cv.parentElement, msg = document.createElement("div"); msg.style.cssText = "position:absolute;inset:0;display:flex;align-items:center;justify-content:center;color:var(--muted);pointer-events:none;z-index:1"; msg.textContent = TT(TX.load); wrapEl.appendChild(msg); ctx.msg = msg;
    buildGroups(ctx, T, G); buildTile(ctx, T, G); buildRbc(ctx, T, G); buildAntibody(ctx, T, G); buildLattice(ctx, T, G); buildHemolysis(ctx, T, G); buildIndices(ctx, T, G);
    ctx.labP = []; for (let k = 0; k < 6; k++) ctx.labP.push(["", new T.Vector3()]); ctx.labOut = [];
    ctx.V = MOCK();
    Object.keys(ctx.LV).forEach(k => { ctx.LV[k].g.visible = false; });
    if (ctx.msg) { ctx.msg.remove(); ctx.msg = null; }
  }
  function readState(ctx) {
    let s = null; try { s = ctx.H.get ? ctx.H.get() : null; } catch (e) { s = null; }
    if (window.__BG_MOCK || !s || !s.p || !isFinite(s.MCV)) s = MOCK();
    ctx.V = s; return s;
  }
  function setLevel(ctx, i) {
    const lv = LVL[i], prev = ctx.si >= 0 ? LVL[ctx.si] : null;
    Object.keys(ctx.LV).forEach(k => { ctx.LV[k].g.visible = k === lv; });
    if (prev && prev !== lv) { const deeper = DEPTH[lv] > DEPTH[prev]; ctx.z0 = deeper ? 0.3 : 2.4; ctx.zt = 0; } else if (!prev) { ctx.zt = 1; }
    ctx.zF = ctx.zF || new ctx.T.Vector3(); const f = FOC[i]; ctx.zF.set(f[0], f[1], f[2]);
    const el = ctx.G.cv.closest(".stage-card"), lg = el && el.querySelector(".legend");
    if (lg) lg.innerHTML = legRows(i).map(([c, l, sh]) => `<span><i class="${sh || "dot"}" style="background:${c}"></i>${TT(l)}</span>`).join("");
  }
  function label(ctx, txt, grp, local) { if (!local || ctx.nl >= ctx.labMax) return; const L0 = ctx.labP[ctx.nl++]; L0[0] = txt; L0[1].copy(local); grp.localToWorld(L0[1]); ctx.labOut.push(L0); }
  function update(ctx, i, u, dt) {
    if (!ctx.LV) return; const S = readState(ctx), t = (ctx.t += dt);
    if (i !== ctx.si) { setLevel(ctx, i); ctx.si = i; }
    const lv = ctx.LV[LVL[i]];
    if (ctx.zt < 1) { ctx.zt = Math.min(1, ctx.zt + dt / 1.25); const e = 1 - Math.pow(1 - ctx.zt, 3), kz = ctx.z0 + (1 - ctx.z0) * e; lv.g.scale.setScalar(lv.base * kz); lv.g.position.copy(ctx.zF).multiplyScalar(1 - kz); }
    else { lv.g.scale.setScalar(lv.base); lv.g.position.set(0, 0, 0); }
    const L0 = LVL[i];
    if (L0 === "groups") updGroups(ctx, S, dt, t);
    else if (L0 === "tile") updTile(ctx, S, dt, t);
    else if (L0 === "rbc") updRbc(ctx, S, dt, t);
    else if (L0 === "antibody") updAntibody(ctx, S, dt, t);
    else if (L0 === "lattice") updLattice(ctx, S, dt, t);
    else if (L0 === "hemolysis") updHemolysis(ctx, S, dt, t);
    else if (L0 === "indices") updIndices(ctx, S, dt, t);
    // етикети (≤5, телефон ≤4; само когато зуумът е завършил)
    ctx.labOut.length = 0; ctx.nl = 0; ctx.labMax = narrow() && i !== 0 && i !== 6 ? 4 : 5; if (ctx.zt < 0.92) return; lv.g.updateMatrixWorld(true);
    if (i === 0 && ctx.gA) { const gg = lv.g, r = ctx.gA; for (let c = 0; c < 4; c++) label(ctx, TT(LB.gr[c]), gg, r.cols[c]); if (ctx.gShow) label(ctx, TT(ctx.gComp ? LB.comp : LB.inc), gg, r.res); }
    else if (i === 6 && ctx.tL) { const gg = ctx.tileG, r = ctx.tL; for (let w = 0; w < 4; w++) label(ctx, TT(LB.well[w]), gg, r.w[w]); label(ctx, TT(S.comp ? LB.comp : LB.inc), gg, r.res); }
    else if (i === 1 && ctx.rA) { const gg = lv.g, r = ctx.rA; label(ctx, TT(LB.memb), gg, r.memb); label(ctx, "H", gg, r.H); if (S.p.dA) label(ctx, "A", gg, r.A); if (S.p.dB) label(ctx, "B", gg, r.B); if (S.p.dD) label(ctx, "D", gg, r.D); }
    else if (i === 2 && ctx.abA) { const gg = lv.g, r = ctx.abA; label(ctx, TT(LB.ig), gg, r.igm); label(ctx, TT(LB.igg), gg, r.igg); label(ctx, TT(LB.antiA), gg, r.A); label(ctx, TT(LB.antiD), gg, r.D); }
    else if (i === 3 && ctx.lA) { const gg = lv.g, r = ctx.lA; label(ctx, TT(LB.rbcs), gg, r.rbc); if (S.agg > 0.12) { label(ctx, TT(LB.bridge), gg, r.bridge); label(ctx, TT(LB.aggr), gg, r.aggr); } }
    else if (i === 4 && ctx.hA) { const gg = lv.g, r = ctx.hA, ivR = S.ivShare * S.hemoPct, exR = (1 - S.ivShare) * S.hemoPct;
      if (ivR > 4) { label(ctx, TT(LB.mac), gg, r.mac); label(ctx, TT(LB.fhb), gg, r.fhb); }
      if (exR > 4) label(ctx, TT(LB.macro), gg, r.macro); if (S.bili > 1.3) label(ctx, TT(LB.bili), gg, r.bili); label(ctx, TT(LB.kidney), gg, r.kidney); }
    else if (i === 5 && ctx.iA) { const gg = lv.g, r = ctx.iA; label(ctx, TT(LB.micro), gg, r.micro); label(ctx, TT(LB.normo), gg, r.normo); label(ctx, TT(LB.macro2), gg, r.macro); label(ctx, TT(LB.retic), gg, r.retic); label(ctx, TT(LB.hist), gg, r.hist); }
  }
  function groupStr(a, b, d) { const g = a && b ? "AB" : a ? "A" : b ? "B" : "0"; return g + (d ? "⁺" : "⁻"); }
  function stats(ctx, i) {
    const S = ctx.V; if (!S || !S.p) return []; const p = S.p;
    if (i === 0 || i === 6) return [[TT(LB.donor), groupStr(p.dA, p.dB, p.dD)], [TT(LB.recip), groupStr(p.rA, p.rB, p.rD)], [TT(L("Съвместимо", "Compatible")), S.comp ? TT(L("да", "yes")) : TT(L("не", "no"))], [TT(L("Хемолиза", "Haemolysis")), fx(S.hemoPct, 0) + " %"]];
    if (i === 1) return [[TT(LB.donor), groupStr(p.dA, p.dB, p.dD)], ["ABO", p.dA || p.dB ? (p.dA && p.dB ? "A,B" : p.dA ? "A" : "B") : "H"], ["Rh (D)", p.dD ? TT(L("да", "yes")) : TT(L("не", "no"))]];
    if (i === 2) return [["IgM", fx(S.igm, 0)], ["IgG", fx(S.igg, 0)], [TT(L("Титър", "Titre")), "1:" + fx(p.titer, 0)]];
    if (i === 3) return [[TT(L("Аглутинация", "Agglutination")), fx(S.agg * 100, 0) + " %"], ["IgM", fx(S.igm, 0)], [TT(L("Съвместимо", "Compatible")), S.comp ? TT(L("да", "yes")) : TT(L("не", "no"))]];
    if (i === 4) return [[TT(L("Хемолиза", "Haemolysis")), fx(S.hemoPct, 0) + " %"], [TT(L("Свободен Hb", "Free Hb")), fx(S.fHb, 0) + " mg/dL"], [TT(L("Билирубин", "Bilirubin")), fx(S.bili, 1) + " mg/dL"], [TT(L("ОБН риск", "AKI risk")), fx(S.aki * 100, 0) + " %"]];
    return [["MCV", fx(S.MCV, 0) + " fL"], ["MCH", fx(S.MCH, 0) + " pg"], ["MCHC", fx(S.MCHC, 0) + " g/dL"], ["RDW", fx(p.RDW, 0) + " %"]];
  }
  function mkCfg(H, id, h) {
    const nw = narrow();
    return {
      id, title: TX.title, intro: isReal() ? TX.intro : TX.introS, h: h || 460, dur: 7,
      cam: { r: FOC[0][3], th: FOC[0][4], phi: FOC[0][5], target: [FOC[0][0], FOC[0][1], FOC[0][2]], min: 1.5, max: 48, fov: 38 },
      foc: FOC.map((f, k) => (nw ? FOCN[k] || [f[0], f[1], f[2], f[3] * PH[k], f[4], f[5]] : f)),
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
      G.scene.traverse(o => { if (o.geometry && !seen.has(o.geometry)) { seen.add(o.geometry); o.geometry.dispose(); } if (o.material) (Array.isArray(o.material) ? o.material : [o.material]).forEach(m => { if (seen.has(m)) return; seen.add(m); ["map", "normalMap", "roughnessMap"].forEach(k => { if (m[k] && !seen.has(m[k])) { seen.add(m[k]); m[k].dispose(); } }); m.dispose(); }); });
      if (G.scene.environment) { G.scene.environment.dispose(); G.scene.environment = null; if (G.ren) G.ren._env = null; }
      if (ctx.msg) ctx.msg.remove();
      if (window.SEC3D && SEC3D[ID] && SEC3D[ID]._ctx === ctx) SEC3D[ID]._ctx = null;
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
