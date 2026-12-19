/* male-3d.js — 3D за темата „Мъжка полова ос: регулация и сперматогенеза“ (SEC3D.male).
   Шест нива; клетките и тъканите са изваяни (design/tools/sculpt/male_cells.py), хипоталамусът и
   хипофизата са моделът на оста от темата hpaxis (org_hpaxis_pit):
   • axis    — оста в цял ръст: хипоталамус и хипофиза горе, тестисите долу, портални съдове с импулси
               GnRH (честота ∝ Gn), LH и FSH надолу, тестостерон, естрадиол и инхибин B нагоре (етапи 1, 7, 8);
   • gonad   — гонадотроф: GnRHR на мембраната, гранули LH и FSH, изхвърляне в капиляра (етап 2);
   • leydig  — клетка на Лайдиг до стената на каналче: LH рецептор, холестерол, митохондрии,
               гладък ЕР и тестостерон навън (етап 3);
   • itt     — срез на тестиса: каналчета и клетки на Лайдиг между тях; плътността на оранжевите
               молекули вътре в каналчето спрямо капиляра показва ITT срещу серумния T (етап 4);
   • tubule  — каналче в напречен разрез: клетки на Сертоли от базалната мембрана до лумена, три пласта
               зародишни клетки (S1, S2, S3) и сперматозоиди в лумена (∝ SC) (етап 5);
   • target  — прицелна клетка: 5α-редуктаза → DHT и ароматаза → естрадиол (етап 6).
   3D само чете getState(); не смята физиология. */
(function () {
  const ID = "male";
  const EN = (window.__EN = window.__EN || {}), L = (bg, en) => { if (en) EN[bg] = en; return bg; };
  const tr = s => (window.PHYS_LANG === "en" && EN[s]) || s;
  const fx = (x, d) => (Number.isFinite(x) ? x.toFixed(d || 0) : "—").replace(".", window.PHYS_LANG === "en" ? "." : ",").replace("-", "−");
  const cl = (x, a, b) => Math.min(b, Math.max(a, x)), fr = x => x - Math.floor(x), mix = (a, b, u) => a + (b - a) * u;
  const LOW = () => typeof LOWGPU !== "undefined" && !!LOWGPU;
  const REAL = () => typeof MK === "undefined" || MK.real !== false;
  const RNG = seed => () => (seed = (seed * 1664525 + 1013904223) >>> 0) / 4294967296;
  const css = h => "#" + ("000000" + h.toString(16)).slice(-6);
  const lin = (T, h) => (typeof LIN === "function" ? LIN(T, h) : new T.Color(h).convertSRGBToLinear());
  const COL = { gnrh: 0x4dabf7, lh: 0x7048e8, fsh: 0x1c7ed6, t: 0xe8590c, dht: 0xc2410c, e2: 0xe64980, inh: 0x868e96,
    germ: 0xd4a0ac, sert: 0x9d7fa8, ley: 0xc4707e, tub: 0xd4a0a8, spz: 0xcbb8d8, vas: 0xc8102e, nuc: 0x6b549e,
    chol: 0xf08a7a, mito: 0xb5667a, ser: 0xa98cd8, rec: 0x9aa0b4, cell: 0xd8b0bc, pit: 0xe8c4cc, tes: 0xdba8b0,
    cyt: 0xb49ad8, a5: 0xc2410c, ar: 0xe64980 };
  const STAGES = [
    { badge: "GnRH", short: L("Оста", "Axis"), t: L("Оста: хипоталамус, хипофиза, тестис", "The axis: hypothalamus, pituitary, testis"),
      d: L("GnRH невроните в аркуатното ядро отделят GnRH на импулси — по един на 90–120 min. Хормонът не влиза в общото кръвообращение: по портални съдове стига право до предния дял на хипофизата. Само импулсното отделяне работи; постоянното ниво сваля рецепторите и спира оста.",
        "GnRH neurons in the arcuate nucleus release GnRH in pulses — one every 90–120 min. The hormone does not enter the general circulation: portal vessels carry it straight to the anterior pituitary. Only pulsatile release works; a constant level downregulates the receptors and shuts the axis down.") },
    { badge: "LH · FSH", short: L("Гонадотроф", "Gonadotroph"), t: L("Гонадотрофът: LH и FSH", "The gonadotroph: LH and FSH"),
      d: L("Гонадотрофът е 10 % от клетките на предния дял. Всеки импулс GnRH отваря Gq пътя и клетката изхвърля LH и FSH в кръвта. Норма: LH 1,5–9 IU/L, FSH 1,5–12 IU/L. LH върви към клетките на Лайдиг, FSH — към клетките на Сертоли. Полуживотът на LH е 20–60 min, на FSH — 3–4 h, затова LH е по-вълнист в кръвта.",
        "Gonadotrophs are 10 % of the anterior pituitary cells. Each GnRH pulse opens the Gq pathway and the cell releases LH and FSH into the blood. Normal: LH 1.5–9 IU/L, FSH 1.5–12 IU/L. LH goes to the Leydig cells, FSH to the Sertoli cells. LH has a half-life of 20–60 min, FSH of 3–4 h, so LH is the more pulsatile of the two in blood.") },
    { badge: "T", short: L("Лайдиг", "Leydig"), t: L("Клетката на Лайдиг прави тестостерон", "The Leydig cell makes testosterone"),
      d: L("Клетките на Лайдиг са в съединителната тъкан между каналчетата. LH се свързва с Gs рецептор, цАМФ вдига протеин киназа A и тя фосфорилира StAR, който внася холестерола в митохондрията. Оттам CYP11A1 и 3β-HSD, 17α-хидроксилазата и 17β-HSD правят тестостерона: 6–7 mg на ден. Полуживотът в кръвта е само 10–20 min.",
        "Leydig cells sit in the connective tissue between the tubules. LH binds a Gs receptor, cAMP raises protein kinase A, and it phosphorylates StAR, which carries cholesterol into the mitochondrion. There CYP11A1 and 3β-HSD, 17α-hydroxylase and 17β-HSD make testosterone: 6–7 mg a day. Its half-life in blood is only 10–20 min.") },
    { badge: "×50–100", short: L("Вътре в тестиса", "Inside the testis"), t: L("Интратестикуларният тестостерон е 50–100× серумния", "Intratesticular testosterone is 50–100× the serum level"),
      d: L("В каналчетата тестостеронът е 400–600 nmol/L — петдесет до сто пъти повече, отколкото в кръвта. Толкова високо ниво е нужно на мейозата и на зреенето. Той идва само от съседните клетки на Лайдиг, тоест само от LH. Андроген, внесен отвън, вдига серумното ниво, но спира LH — и вътре в тестиса нивото пада до няколко процента.",
        "Inside the tubules testosterone is 400–600 nmol/L — fifty to a hundred times the blood level. Meiosis and maturation need it that high. It comes only from the neighbouring Leydig cells, that is, only from LH. An androgen taken from outside raises the serum level but shuts LH down — and inside the testis the level falls to a few per cent.") },
    { badge: "74 дни", short: L("Сертоли", "Sertoli"), t: L("Клетката на Сертоли и сперматогенезата", "The Sertoli cell and spermatogenesis"),
      d: L("Клетката на Сертоли стига от базалната мембрана до лумена и носи 30–50 зародишни клетки. Плътните връзки между съседни Сертоли клетки правят кръвно-тестикуларната бариера: мейозата върви от вътрешната ѝ страна, скрита от имунната система. FSH и високият вътрешен тестостерон карат клетката да храни зреещите клетки. Пътят сперматогония → сперматозоид трае 74 дни, плюс 10–14 дни в епидидима.",
        "A Sertoli cell spans from the basement membrane to the lumen and carries 30–50 germ cells. Tight junctions between neighbouring Sertoli cells form the blood–testis barrier: meiosis runs on its inner side, hidden from the immune system. FSH and the high internal testosterone make the cell feed the maturing cells. The path from spermatogonium to spermatozoon takes 74 days, plus 10–14 days in the epididymis.") },
    { badge: "5α · CYP19", short: L("DHT · E2", "DHT · E2"), t: L("DHT и естрадиол: два различни края на пътя", "DHT and oestradiol: two different ends of the path"),
      d: L("В прицелните тъкани тестостеронът се превръща: 5α-редуктазата го прави дихидротестостерон (DHT), който се свързва със същия рецептор, но три пъти по-здраво. Ароматазата (CYP19) го превръща в естрадиол. DHT отговаря за простатата, окосмяването и плешивостта; естрадиолът — за затварянето на растежните зони, костната плътност и част от обратната връзка.",
        "In the target tissues testosterone is converted: 5α-reductase makes dihydrotestosterone (DHT), which binds the same receptor three times more tightly. Aromatase (CYP19) turns it into oestradiol. DHT is responsible for the prostate, body hair and male-pattern baldness; oestradiol for closing the growth plates, bone density and part of the feedback.") },
    { badge: "−", short: L("Обратна връзка", "Feedback"), t: L("Обратната връзка: тестостерон, естрадиол, инхибин B", "Feedback: testosterone, oestradiol, inhibin B"),
      d: L("Тестостеронът забавя честотата на GnRH импулсите; естрадиолът (от ароматизирания тестостерон) действа най-силно на самия гонадотроф. Инхибин B от клетките на Сертоли потиска избирателно FSH — затова при увредени каналчета FSH се вдига пръв, още преди тестостеронът да падне. Така FSH измерва състоянието на сперматогенезата, а LH — на клетките на Лайдиг.",
        "Testosterone slows the GnRH pulse frequency; oestradiol (from aromatised testosterone) acts most strongly on the gonadotroph itself. Inhibin B from the Sertoli cells selectively suppresses FSH — so when the tubules are damaged FSH rises first, before testosterone falls. FSH therefore measures the state of spermatogenesis, and LH that of the Leydig cells.") },
    { badge: "dx", short: L("Къде", "Where"), t: L("Къде е повредата: горе или долу", "Where the fault is: above or below"),
      d: L("Два показателя разделят случаите. Нисък тестостерон с високи LH и FSH значи, че командата стига, но тестисът не отговаря — повредата е в него. Нисък тестостерон с ниски или неадекватно нормални LH и FSH значи, че командата не тръгва — повредата е над тестиса. Висок общ тестостерон с потиснати LH и FSH и малки тестиси значи андроген, внесен отвън.",
        "Two numbers separate the cases. A low testosterone with high LH and FSH means the command arrives but the testis does not answer — the fault is in it. A low testosterone with low or inappropriately normal LH and FSH means the command never starts — the fault is above the testis. A high total testosterone with suppressed LH and FSH and small testes means an androgen taken from outside.") }
  ];  const LEVELS = ["axis", "gonad", "leydig", "itt", "tubule", "target", "axis", "axis"];
  const TX = {
    hyp: L("хипоталамус", "hypothalamus"), pit: L("хипофиза", "pituitary"), port: L("портални съдове", "portal vessels"),
    tes: L("тестис", "testis"), epi: L("епидидим", "epididymis"), gnrh: "GnRH", lh: "LH", fsh: "FSH",
    t: L("тестостерон", "testosterone"), dht: "DHT", e2: L("естрадиол", "oestradiol"), inh: L("инхибин B", "inhibin B"),
    gon: L("гонадотроф", "gonadotroph"), rec: L("рецептор", "receptor"), gran: L("гранули", "granules"),
    nuc: L("ядро", "nucleus"), cap: L("капиляр", "capillary"), ley: L("клетка на Лайдиг", "Leydig cell"),
    chol: L("холестерол", "cholesterol"), mito: L("митохондрии", "mitochondria"), ser: L("гладък ЕР", "smooth ER"),
    camp: "cAMP", tub: L("каналче", "tubule"), wall: L("стена на каналчето", "tubule wall"), itt: L("вътре в каналчето", "inside the tubule"),
    sert: L("Сертоли", "Sertoli"), germ: L("зародишни клетки", "germ cells"), spz: L("сперматозоиди", "spermatozoa"),
    btb: L("плътни връзки", "tight junctions"), lum: L("лумен", "lumen"), spg: L("сперматогонии", "spermatogonia"),
    spc: L("сперматоцити", "spermatocytes"), spd: L("сперматиди", "spermatids"), cell: L("прицелна клетка", "target cell"),
    a5: L("5α-редуктаза", "5α-reductase"), ar: L("ароматаза", "aromatase"), arec: L("андрогенен рецептор", "androgen receptor"),
    sGn: L("Импулси GnRH", "GnRH pulses"), sLH: "LH", sFSH: "FSH", sT: L("Тестостерон", "Testosterone"),
    sITT: L("Вътретестикуларен T", "Intratesticular T"), sSupp: L("Спрямо нормата", "Of normal"), sSC: L("Концентрация", "Concentration"),
    sVt: L("Обем на тестиса", "Testicular volume"), sDHT: "DHT", sE2: L("Естрадиол", "Oestradiol"), sInh: L("Инхибин B", "Inhibin B"),
    sDx: L("Картина", "Picture"), sFT: L("Свободен T", "Free T"),
    dx: [L("норма", "normal"), L("първичен: тестисът не отговаря", "primary: the testis does not respond"),
      L("вторичен: командата не тръгва", "secondary: the command does not start"),
      L("андроген отвън", "exogenous androgen"), L("нарушена сперматогенеза", "impaired spermatogenesis")],
    nm: " nmol/L", iu: " IU/L", pg: " pg/mL", ml: " mL", mio: L(" млн/mL", " M/mL"), pm: " pmol/L", h: " /24 h"
  };
  const LEG = [
    [["gnrh", "gnrh"], ["lh", "lh"], ["fsh", "fsh"], ["t", "t"], ["pit", "pit", "box"], ["tes", "tes", "box"]],
    [["gnrh", "gnrh"], ["rec", "rec", "box"], ["lh", "lh"], ["fsh", "fsh"], ["nuc", "nuc"], ["vas", "cap"]],
    [["lh", "lh"], ["rec", "rec", "box"], ["chol", "chol"], ["mito", "mito"], ["t", "t"], ["ley", "ley", "box"]],
    [["tub", "wall", "box"], ["ley", "ley"], ["t", "t"], ["vas", "cap"], ["germ", "germ"]],
    [["sert", "sert", "box"], ["germ", "germ"], ["spz", "spz"], ["t", "itt"], ["fsh", "fsh"], ["tub", "wall", "box"]],
    [["t", "t"], ["a5", "a5", "box"], ["dht", "dht"], ["ar", "ar", "box"], ["e2", "e2"], ["nuc", "nuc"]],
    [["t", "t"], ["e2", "e2"], ["inh", "inh"], ["lh", "lh"], ["fsh", "fsh"], ["gnrh", "gnrh"]],
    [["lh", "lh"], ["fsh", "fsh"], ["t", "t"], ["pit", "pit", "box"], ["tes", "tes", "box"]]
  ];
  const legend = i => LEG[i].map(r => [css(COL[r[0]]), tr(TX[r[1]] || r[1]), r[2]]);
  //            x     y     z     r    th    phi
  const foc = [[0, 0, 0, 42, 0.05, 1.50], [0, 0, 0, 27, 0.20, 1.42], [-3, 0, 0, 38, 0.18, 1.40], [0, -2, 0, 68, 0.06, 1.52],
    [0, 0, 0, 265, 0.05, 1.52], [1, 0, 0, 27, 0.16, 1.44], [1.2, 0, 0, 45, 0.05, 1.50], [1.0, 0, 0, 45, 0.05, 1.50]];
  const mobile = [1.16, 1.14, 1.12, 1.12, 1.08, 1.14, 1.16, 1.16], mobY = [0, 0, 0, 0, 0, 0, 0, 0];
  const MOCK = () => ({ p: { GNRH: 100, LEY: 100, SER: 100, AAS: 0, HCG: 0, ARI: 0, FIN: 0 },
    Gn: 0.136, LH: 4.0, FSH: 4.0, T: 20, ITT: 560, InhB: 200, S1: 1, S2: 1, S3: 1, t: 0,
    Ttot: 20, Tngdl: 576, FT: 420, DHT: 1.9, E2: 130, SC: 78, Vt: 20, supp: 100, fert: 1, dx: 0, SCp: 100 });

  // ---------- общи помощници ----------
  function pool(T, geo, mat, n) {
    const im = new T.InstancedMesh(geo, mat, n); im.frustumCulled = false;
    const m = new T.Matrix4(), q = new T.Quaternion(), p = new T.Vector3(), s = new T.Vector3(); let k = 0;
    im.count = 0; im.begin = () => { k = 0; };
    im.add = (x, y, z, sx, sy, sz, quat) => { if (k >= n || !(sx > 0.0005)) return; p.set(x, y, z); s.set(sx, sy == null ? sx : sy, sz == null ? sx : sz); m.compose(p, quat || q, s); im.setMatrixAt(k++, m); };
    im.end = () => { im.count = k; im.instanceMatrix.needsUpdate = true; };
    return im;
  }
  const V3 = (T, x, y, z) => new T.Vector3(x, y, z);
  // етикет: котва върху обекта + място на надписа (двата вектора се пазят, без заделяне в кадъра)
  function LB(ctx, lv, n, ax, ay, az, lx, ly, lz) {
    const T = ctx.T; let e = lv.lab[n];
    if (!e) e = lv.lab[n] = [new T.Vector3(), new T.Vector3()];
    e[0].set(ax, ay, az); e[1].set(lx, ly, lz);
  }

  function cellMat(T, hex, o) {
    o = o || {};
    return new T.MeshPhysicalMaterial({ color: lin(T, hex), roughness: o.rough != null ? o.rough : 0.56, metalness: 0,
      clearcoat: LOW() ? 0 : (o.cc != null ? o.cc : 0.4), clearcoatRoughness: 0.32, transparent: !!o.op, opacity: o.op || 1,
      depthWrite: o.op ? false : true, emissive: lin(T, o.em || 0x000000), emissiveIntensity: o.ei || 0, side: o.side || T.DoubleSide });
  }
  // белтък от PDB: моделите на pdbsurf стоят с мембранната нормала по +y, затова се завъртат по нормалата на мембраната
  function protAt(T, geo, mat, sc, px, py, pz, nx, ny, nz, spin) {
    const m = new T.Mesh(geo, mat); m.scale.setScalar(sc); m.position.set(px, py, pz);
    const up = V3(T, 0, 1, 0), n = V3(T, nx, ny, nz).normalize();
    m.quaternion.setFromUnitVectors(up, n);
    if (spin) m.rotateOnAxis(up, spin);
    return m;
  }
  const PROT = { gnrhr: 0.30, lhcgr: 0.30, hcg: 0.30, srd5: 0.50, arom: 0.50, ar: 0.34, star: 0.30 };
  function grab(src, names) { const out = {}; src.traverse(o => { if (o.isMesh && names.indexOf(o.name) >= 0) out[o.name] = o.geometry; }); return out; }
  // ORG.material няма собствен ключ за шейдъра: three.js кешира програмите по onBeforeCompile.toString(), еднакво
  // за всички органни материали, и оттенъкът на втората част се губи. Ключ по действителните константи.
  function orgKey(m, e) { const k = "ml" + JSON.stringify([!!e.vc, e.scale, e.tint, e.variation, e.deepen, e.dark]); m.customProgramCacheKey = () => k; return m; }
  function orgLoad(id, opt) {
    opt = opt || {};
    return ORG.load(id, opt).then(o => { o.traverse(m => { if (m.isMesh && m.material) orgKey(m.material, Object.assign({ vc: !!m.geometry.attributes.color }, opt[m.name] || {}, opt)); }); return o; });
  }
  // поток от частици по крива: броят, скоростта и размерът идват от модела
  function flow(T, pts, mat, n, r, closed) {
    const cur = new T.CatmullRomCurve3(pts.map(p => V3(T, p[0], p[1], p[2] || 0)), !!closed, "centripetal");
    const geo = new T.SphereGeometry(1, 8, 6), im = pool(T, geo, mat, n), ph = [], jt = [], rd = RNG(n * 7 + 3);
    for (let i = 0; i < n; i++) { ph.push(i / n + rd() * 0.02); jt.push([rd() - 0.5, rd() - 0.5, rd() - 0.5]); }
    const v = new T.Vector3();
    return { im, geo, cur,
      set(t, cnt, sp, size, jit) {
        im.begin(); const c = cl(cnt, 0, n);
        for (let i = 0; i < n; i++) {
          if (i >= c) break;
          const u = fr(ph[i] + t * sp); cur.getPointAt(u, v);
          const f = Math.min(1, u / 0.07, (1 - u) / 0.07, c - i), j = jit == null ? r * 1.1 : jit;
          im.add(v.x + jt[i][0] * j, v.y + jt[i][1] * j, v.z + jt[i][2] * j, (size || r) * f);
        }
        im.end();
      } };
  }
  function tube(T, pts, rad, hex, op, segs) {
    const cur = new T.CatmullRomCurve3(pts.map(p => V3(T, p[0], p[1], p[2] || 0)), false, "centripetal");
    const g = new T.TubeGeometry(cur, segs || 48, rad, 9, false);
    return new T.Mesh(g, cellMat(T, hex, { op: op, rough: 0.5, cc: 0.3 }));
  }
  function arrow(T, from, to, rad, hex) {   // стрелка на обратната връзка: ствол + връх
    const g = new T.Group(), a = V3(T, from[0], from[1], from[2] || 0), b = V3(T, to[0], to[1], to[2] || 0);
    const d = b.clone().sub(a), len = d.length(), m = cellMat(T, hex, { em: hex, ei: 0.25, rough: 0.42 });
    const sh = new T.Mesh(new T.CylinderGeometry(rad, rad, Math.max(0.01, len - rad * 4), 10), m);
    const hd = new T.Mesh(new T.ConeGeometry(rad * 2.2, rad * 4, 12), m);
    sh.position.y = (len - rad * 4) / 2; hd.position.y = len - rad * 2; g.add(sh, hd);
    g.position.copy(a); g.quaternion.setFromUnitVectors(V3(T, 0, 1, 0), d.normalize());
    g.userData.mat = m; return g;
  }

  // =========================================================================================
  // НИВО „ос“ — хипоталамус и хипофиза горе, тестисите долу (1 единица ≈ 1 cm; хипофизата е
  // показана уголемена, за да се вижда порталното русло). Етапи 1, 7 и 8.
  // =========================================================================================
  const AX = { pitY: 9.0, pitH: 9.2, tesY: -9.6, tesX: 3.5, tesS: 1.15,
    down: [[0, 6.2, 1.1], [-1.1, 2.0, 0.9], [-2.7, -2.6, 0.7], [-3.4, -7.4, 0.5]],
    up: [[3.4, -7.6, 0.5], [2.9, -2.2, 0.7], [1.9, 3.4, 0.9], [1.0, 11.4, 1.1]],
    port: [[0.5, 11.6, 1.6], [1.15, 9.9, 1.75], [0.35, 7.9, 1.6]] };
  function buildAxis(ctx, T) {
    const g = new T.Group(), lv = { g, lab: {}, D: [], ready: false };
    // кръвоносното русло: низходящо вляво (LH, FSH) и възходящо вдясно (T, E2, инхибин B)
    const vd = tube(T, AX.down, 0.5, COL.vas, 0.5), vu = tube(T, AX.up, 0.5, COL.vas, 0.5);
    const vp = tube(T, AX.port, 0.32, COL.vas, 0.62, 28);
    g.add(vd, vu, vp); lv.D.push(() => { [vd, vu, vp].forEach(m => { m.geometry.dispose(); m.material.dispose(); }); });
    const F = (pts, hex, n, r, em) => {
      const m = cellMat(T, hex, { em: em === false ? 0 : hex, ei: em === false ? 0 : 0.45, rough: 0.35 });
      const f = flow(T, pts, m, n, r); g.add(f.im); lv.D.push(() => { f.geo.dispose(); m.dispose(); }); return f;
    };
    lv.fGn = F(AX.port, COL.gnrh, 16, 0.2);
    lv.fLH = F(AX.down, COL.lh, 26, 0.26);
    lv.fFSH = F(AX.down, COL.fsh, 26, 0.24);
    lv.fT = F(AX.up, COL.t, 30, 0.26);
    lv.fE2 = F(AX.up, COL.e2, 14, 0.2);
    lv.fIn = F(AX.up, COL.inh, 14, 0.2);
    // андроген, внесен отвън: влива се в руслото отстрани
    lv.fAAS = F([[-7.5, -3.0, 1.4], [-5.6, -2.8, 1.1], [-3.6, -2.9, 0.8], [-2.8, -2.6, 0.7]], COL.t, 12, 0.3);
    // стрелките на обратната връзка (етапи 7 и 8)
    const fb = lv.fb = new T.Group(); g.add(fb);
    lv.aT = arrow(T, [4.8, -8.4, 0.6], [2.6, 11.4, 0.9], 0.17, COL.t);
    lv.aE2 = arrow(T, [5.9, -8.0, 0.4], [3.9, 7.4, 0.7], 0.17, COL.e2);
    lv.aIn = arrow(T, [7.0, -8.6, 0.2], [5.4, 6.8, 0.5], 0.15, COL.inh);
    [lv.aT, lv.aE2, lv.aIn].forEach(a => { fb.add(a); a.traverse(o => { if (o.isMesh) lv.D.push(() => o.geometry.dispose()); }); lv.D.push(() => a.userData.mat.dispose()); });
    // ореол: кой етаж е засегнат (етап 8)
    const halo = (x, y, r) => {
      const m = new T.MeshBasicMaterial({ color: lin(T, COL.vas), transparent: true, opacity: 0, side: T.BackSide, depthWrite: false, toneMapped: false });
      const s = new T.Mesh(new T.SphereGeometry(r, 18, 14), m); s.position.set(x, y, 0); g.add(s);
      lv.D.push(() => { s.geometry.dispose(); m.dispose(); }); return s;
    };
    lv.hPit = halo(0, AX.pitY - 1.4, 3.4); lv.hTes = halo(0, AX.tesY - 0.3, 6.2);
    // модели: оста (хипоталамус + хипофиза) и двата тестиса
    let left = 2;
    const done = () => { if (--left <= 0) lv.ready = true; };
    orgLoad("hpaxis_pit", { tint: [1.0, 0.93, 0.95], variation: 0.05, env: 0.58 }).then(root => {
      if (ctx.dead) { root.userData.dispose(); return; }
      const b = new T.Box3().setFromObject(root), sz = new T.Vector3(); b.getSize(sz);
      const s = AX.pitH / Math.max(0.001, sz.y); root.scale.setScalar(s);
      const c = new T.Vector3(); b.getCenter(c); root.position.set(-c.x * s, AX.pitY - c.y * s, -c.z * s);
      root.traverse(o => { if (o.isMesh && o.material) { o.material.normalScale.setScalar(ctx.real ? 0.42 : 0); if (ctx.low || !ctx.real) o.material.clearcoat = 0; } });
      g.add(root); lv.pit = root; lv.D.push(() => root.userData.dispose()); done();
    }).catch(e => { done(); if (!ctx.dead) console.warn("male-3d: pit", e); });
    orgLoad("male_cells", { tint: [1, 1, 1], variation: 0.06, scale: 1.4, env: 0.5 }).then(root => {
      if (ctx.dead) { root.userData.dispose(); return; }
      const G2 = grab(root, ["tes", "epi"]), mt = cellMat(T, COL.tes, { rough: 0.5 }), me = cellMat(T, COL.ley, { rough: 0.52 });
      const tg = lv.tes = new T.Group(); g.add(tg);
      [[-AX.tesX, AX.tesY, 0.16], [AX.tesX, AX.tesY - 0.7, -0.16]].forEach(([x, y, rz], k) => {
        const h = new T.Group(); h.position.set(x, y, 0); h.rotation.z = rz; h.scale.setScalar(AX.tesS);
        if (k) h.scale.x *= -1;
        if (G2.tes) h.add(new T.Mesh(G2.tes, mt));
        if (G2.epi) h.add(new T.Mesh(G2.epi, me));
        tg.add(h);
      });
      lv.tMat = mt; lv.D.push(() => { mt.dispose(); me.dispose(); root.userData.dispose(); }); done();
    }).catch(e => { done(); if (!ctx.dead) console.warn("male-3d: cells", e); });
    return lv;
  }
  function updAxis(ctx, lv, i, dt) {
    const v = ctx.v, p = v.p || {}, t = ctx.t;
    const puls = 0.5 + 0.5 * Math.sin(t * Math.PI * 2 / Math.max(0.9, 3.4 - 20 * (v.Gn || 0)));   // честота ∝ Gn
    lv.fGn.set(t, 4 + 12 * cl((v.Gn || 0) / 0.14, 0, 1.2) * puls, 0.22, 0.2);
    lv.fLH.set(t, 2 + 22 * cl((v.LH || 0) / 9, 0, 1.3), 0.1, 0.26);
    lv.fFSH.set(t + 0.5, 2 + 22 * cl((v.FSH || 0) / 12, 0, 1.3), 0.085, 0.24);
    const fb = i >= 6;
    lv.fT.set(t, 2 + 26 * cl((v.Ttot || 0) / 26, 0, 1.3), 0.1, 0.26);
    lv.fE2.set(t + 0.3, fb ? 14 * cl((v.E2 || 0) / 190, 0, 1.2) : 0, 0.09, 0.2);
    lv.fIn.set(t + 0.6, fb ? 14 * cl((v.InhB || 0) / 250, 0, 1.2) : 0, 0.08, 0.2);
    lv.fAAS.set(t, cl((p.AAS || 0) / 3, 0, 12), 0.22, 0.3);
    lv.fb.visible = fb;
    if (fb) {
      const se = (a, x) => { a.userData.mat.opacity = 1; a.userData.mat.emissiveIntensity = 0.12 + 0.5 * cl(x, 0, 1); a.scale.setScalar(0.55 + 0.45 * cl(x, 0, 1.2)); };
      se(lv.aT, (v.Ttot || 0) / 22); se(lv.aE2, (v.E2 || 0) / 170); se(lv.aIn, (v.InhB || 0) / 230);
    }
    const dx = Math.round(ctx.state ? ctx.state.dx || 0 : 0), bl = 0.16 + 0.14 * Math.sin(t * 3.4);
    lv.hPit.material.opacity = i === 7 && (dx === 2 || dx === 3) ? bl : 0;
    lv.hTes.material.opacity = i === 7 && (dx === 1 || dx === 4) ? bl : 0;
    if (lv.tes) { const sc = AX.tesS * Math.cbrt(cl((v.Vt || 20) / 20, 0.25, 1.3)); lv.tes.children.forEach((h, k) => { h.scale.set(k ? -sc : sc, sc, sc); }); }
    const B = (n, a, b) => LB(ctx, lv, n, a[0], a[1], a[2], b[0], b[1], b[2]);
    B("hyp", [0, AX.pitY + 2.6, 1.2], [-4.6, AX.pitY + 4.0, 1.2]);
    B("pit", [0, AX.pitY - 2.2, 1.2], [4.8, AX.pitY - 2.8, 1.2]);
    B("port", [1.1, AX.pitY + 0.3, 1.8], [-4.4, AX.pitY + 0.4, 1.8]);
    B("tes", [-AX.tesX, AX.tesY, 2.2], [-8.0, AX.tesY - 3.6, 2.2]);
    B("lh", [-2.0, 0.8, 0.9], [-5.6, 2.6, 0.9]);
    B("fsh", [-2.7, -2.6, 0.8], [-6.2, -4.0, 0.8]);
    B("t", [2.5, 0.8, 0.9], [5.8, 2.4, 0.9]);
    B("inh", [6.2, -1.0, 0.4], [8.8, -3.2, 0.4]);
    B("e2", [4.4, 4.2, 0.6], [7.6, 5.6, 0.6]);
    B("gnrh", [0.9, AX.pitY + 1.5, 1.8], [4.0, AX.pitY + 1.8, 1.8]);
  }

  // =========================================================================================
  // НИВО „гонадотроф“ — 1 единица = 1 µm. Порталният съд горе, капилярът долу. Етап 2.
  // =========================================================================================
  function buildGonad(ctx, T) {
    const g = new T.Group(), lv = { g, lab: {}, D: [], ready: false }, rd = RNG(31);
    const keep = o => { lv.D.push(() => { o.geometry.dispose(); o.material.dispose(); }); return o; };
    const vp = keep(tube(T, [[-14, 9.4, -1], [0, 9.0, 0], [14, 9.4, 1]], 2.1, COL.vas, 0.42, 26));
    const vc = keep(tube(T, [[-15, -9.6, -1], [0, -9.2, 0], [15, -9.6, 1]], 2.6, COL.vas, 0.42, 26));
    g.add(vp, vc);
    const cell = keep(new T.Mesh(new T.SphereGeometry(5.6, 40, 28), cellMat(T, COL.cell, { rough: 0.45, cc: 0.6, op: 0.34 })));
    cell.scale.set(1.08, 0.94, 0.9); cell.renderOrder = 12; g.add(cell); lv.cell = cell;
    const nuc = keep(new T.Mesh(new T.SphereGeometry(2.35, 28, 20), cellMat(T, COL.nuc, { rough: 0.6 })));
    nuc.position.set(-1.3, -0.9, 0.4); g.add(nuc);
    // гранули: два вида, разпределени в периферната цитоплазма
    const gr = new T.SphereGeometry(1, 10, 8);
    const mLH = cellMat(T, COL.lh, { rough: 0.42, em: COL.lh, ei: 0.12 }), mFS = cellMat(T, COL.fsh, { rough: 0.42, em: COL.fsh, ei: 0.12 });
    const pLH = pool(T, gr, mLH, 34), pFS = pool(T, gr, mFS, 34); g.add(pLH, pFS);
    lv.D.push(() => { gr.dispose(); mLH.dispose(); mFS.dispose(); });
    const GP = []; for (let i = 0; i < 68; i++) { const a = rd() * 6.283, b = Math.acos(2 * rd() - 1), r = 3.2 + rd() * 1.9; GP.push([r * Math.sin(b) * Math.cos(a), r * Math.sin(b) * Math.sin(a) * 0.85, r * Math.cos(b) * 0.8, 0.3 + rd() * 0.16, rd()]); }
    lv.pLH = pLH; lv.pFS = pFS; lv.GP = GP;
    // GnRHR на горния полюс: истинската структура на рецептора (PDB 7BR3)
    const mr = cellMat(T, COL.rec, { rough: 0.44, em: COL.gnrh, ei: 0, side: T.FrontSide });
    lv.recM = mr; lv.rec = [];
    lv.D.push(() => mr.dispose());
    orgLoad("male_cells", { tint: [1, 1, 1], variation: 0.04, scale: 0.4, env: 0.5 }).then(root => {
      if (ctx.dead) { root.userData.dispose(); return; }
      const G2 = grab(root, ["gnrhr"]);
      if (G2.gnrhr) for (let k = 0; k < 5; k++) {
        const a = (k - 2) * 0.36, nx = Math.sin(a), ny = Math.cos(a), nz = Math.sin(a * 1.7) * 0.3;
        const d = 1 / Math.sqrt(nx * nx + ny * ny + nz * nz);
        const m = protAt(T, G2.gnrhr, mr, PROT.gnrhr, nx * d * 5.9, ny * d * 5.1, nz * d * 4.9, nx, ny, nz, k * 1.3);
        g.add(m); lv.rec.push(m);
      }
      lv.D.push(() => root.userData.dispose()); lv.ready = true;
    }).catch(e => { lv.ready = true; if (!ctx.dead) console.warn("male-3d: gnrhr", e); });
    const F = (pts, hex, n, r) => { const m = cellMat(T, hex, { em: hex, ei: 0.4, rough: 0.35 }); const f = flow(T, pts, m, n, r); g.add(f.im); lv.D.push(() => { f.geo.dispose(); m.dispose(); }); return f; };
    lv.fGn = F([[-13, 9.0, 0.6], [-5, 8.4, 0.8], [0.4, 6.2, 1.0], [1.4, 5.2, 0.9]], COL.gnrh, 14, 0.3);
    lv.fLH = F([[-1.6, -5.0, 0.8], [-2.6, -7.4, 0.6], [-6, -9.2, 0.3], [-14, -9.4, 0]], COL.lh, 16, 0.34);
    lv.fFS = F([[1.8, -5.0, 0.8], [3.0, -7.4, 0.6], [7, -9.2, 0.3], [15, -9.4, 0]], COL.fsh, 16, 0.32);
    return lv;
  }
  function updGonad(ctx, lv, i, dt) {
    const v = ctx.v, t = ctx.t, T = ctx.T;
    const per = Math.max(1.1, 3.6 - 19 * (v.Gn || 0)), ph = fr(t / per), hit = Math.exp(-Math.pow((ph - 0.42) / 0.12, 2));
    lv.fGn.set(t, 3 + 11 * cl((v.Gn || 0) / 0.14, 0, 1.2), 0.3, 0.3);
    lv.recM.emissiveIntensity = 0.1 + 0.9 * hit;
    lv.cell.scale.set(1.08 + 0.03 * hit, 0.94 + 0.03 * hit, 0.9 + 0.03 * hit);
    // гранулите се движат към мембраната в такт с импулса; изхвърлените пътуват в капиляра
    const nL = cl(28 * cl((v.LH || 0) / 6, 0.2, 1.25), 0, 34), nF = cl(28 * cl((v.FSH || 0) / 7, 0.2, 1.25), 0, 34);
    lv.pLH.begin(); lv.pFS.begin();
    for (let k = 0; k < lv.GP.length; k++) {
      const p = lv.GP[k], lh = k % 2 === 0, lim = lh ? nL : nF;
      if ((k >> 1) >= lim) continue;
      const u = 1 + 0.14 * hit * (0.4 + 0.6 * p[4]), w = 1 + 0.06 * Math.sin(t * 1.5 + k);
      (lh ? lv.pLH : lv.pFS).add(p[0] * u * w, p[1] * u * w, p[2] * u * w, p[3]);
    }
    lv.pLH.end(); lv.pFS.end();
    lv.fLH.set(t, 2 + 14 * cl((v.LH || 0) / 9, 0, 1.3), 0.26, 0.34);
    lv.fFS.set(t + 0.4, 2 + 14 * cl((v.FSH || 0) / 12, 0, 1.3), 0.22, 0.32);
    const B = (n, a, b) => LB(ctx, lv, n, a[0], a[1], a[2], b[0], b[1], b[2]);
    B("gon", [-4.0, 3.6, 1.4], [-8.6, 5.8, 1.4]);
    B("nuc", [-1.3, -0.9, 2.4], [-5.8, -3.8, 1.0]);
    B("rec", [1.0, 5.3, 0.8], [5.0, 7.4, 0.8]);
    B("gnrh", [-6.0, 8.2, 0.8], [-9.8, 6.4, 0.8]);
    B("gran", [4.2, 1.6, 1.4], [8.0, 2.4, 1.0]);
    B("cap", [6.0, -9.2, 0.4], [10.6, -7.0, 0.4]);
    B("lh", [-5.0, -8.4, 0.3], [-9.4, -6.2, 0.3]);
    B("fsh", [5.0, -8.4, 0.3], [9.4, -6.2, 0.3]);
  }


  // =========================================================================================
  // НИВО „клетка на Лайдиг“ — 1 единица = 1 µm. Клетката е вляво, стената на каналчето вдясно. Етап 3.
  // =========================================================================================
  function buildLeydig(ctx, T) {
    const g = new T.Group(), lv = { g, lab: {}, D: [], ready: false }, rd = RNG(57);
    const keep = o => { lv.D.push(() => { o.geometry.dispose(); o.material.dispose(); }); return o; };
    g.add(keep(tube(T, [[-22, -13, -2], [-10, -11.5, 0], [4, -12.5, 2]], 3.0, COL.vas, 0.4, 24)));
    // митохондрии (стероидогенезата започва вътре в тях) и гладкият ЕР
    const sg = new T.SphereGeometry(1, 12, 9), mM = cellMat(T, COL.mito, { rough: 0.5 }), mS = cellMat(T, COL.ser, { rough: 0.45, op: 0.9 });
    const pM = pool(T, sg, mM, 6); g.add(pM); lv.pM = pM;
    lv.MP = []; for (let k = 0; k < 6; k++) lv.MP.push([-10.5 + rd() * 9, -4 + rd() * 8, -2.6 + rd() * 5.2, rd() * 6.283, rd()]);
    const tg = new T.TorusGeometry(1, 0.26, 7, 22), pS = pool(T, tg, mS, 7); g.add(pS); lv.pS = pS;
    lv.SP = []; for (let k = 0; k < 7; k++) lv.SP.push([-9 + rd() * 9, -4.5 + rd() * 9, -2 + rd() * 4, rd() * 6.283, 1.4 + rd() * 1.1]);
    lv.D.push(() => { sg.dispose(); tg.dispose(); mM.dispose(); mS.dispose(); });
    // холестеролови капки
    const mC = cellMat(T, COL.chol, { rough: 0.3, cc: 0.7 }), pC = pool(T, sg, mC, 8); g.add(pC); lv.pC = pC;
    lv.CP = []; for (let k = 0; k < 8; k++) lv.CP.push([-11 + rd() * 9, -5.5 + rd() * 10, -2.4 + rd() * 4.8, 1.15 + rd() * 0.6]);
    lv.D.push(() => mC.dispose());
    // cAMP в цитоплазмата
    const mY = cellMat(T, COL.cyt, { em: COL.cyt, ei: 0.3, rough: 0.4 }), pY = pool(T, sg, mY, 26); g.add(pY); lv.pY = pY;
    lv.YP = []; for (let k = 0; k < 26; k++) lv.YP.push([rd(), rd(), rd(), rd()]);
    lv.D.push(() => mY.dispose());
    // LH/hCG рецептор на мембраната (PDB 7FII) и StAR до митохондриите (3P0L)
    const mr = cellMat(T, COL.rec, { rough: 0.44, em: COL.lh, ei: 0, side: T.FrontSide }); lv.recM = mr;
    const mh = cellMat(T, COL.lh, { rough: 0.44, em: COL.lh, ei: 0.2, side: T.FrontSide });
    const ms = cellMat(T, COL.ser, { rough: 0.46, side: T.FrontSide });
    lv.D.push(() => { mr.dispose(); mh.dispose(); ms.dispose(); });
    const F = (pts, hex, n, r) => { const m = cellMat(T, hex, { em: hex, ei: 0.4, rough: 0.35 }); const f = flow(T, pts, m, n, r); g.add(f.im); lv.D.push(() => { f.geo.dispose(); m.dispose(); }); return f; };
    lv.fLH = F([[-24, 7.5, -1], [-19, 5.6, 0], [-14.4, 3.0, 0.6]], COL.lh, 12, 0.36);
    lv.fTt = F([[-2, 5.6, 1], [5, 6.2, 0.6], [11, 5.0, 0.2]], COL.t, 16, 0.3);          // към каналчето
    lv.fTb = F([[-5, -5.0, 1], [-9, -9.0, 0.5], [-14, -12.0, 0]], COL.t, 14, 0.3);      // към капиляра
    orgLoad("male_cells", { tint: [1, 1, 1], variation: 0.06, scale: 2.2, env: 0.5 }).then(root => {
      if (ctx.dead) { root.userData.dispose(); return; }
      const G2 = grab(root, ["ley", "leyn", "tub", "lhcgr", "hcg", "star"]);
      const mL = cellMat(T, COL.ley, { rough: 0.44, cc: 0.6, op: 0.36 }), mN = cellMat(T, COL.nuc, { rough: 0.6 }), mT = cellMat(T, COL.tub, { rough: 0.55 });
      if (G2.ley) { const m = new T.Mesh(G2.ley, mL); m.scale.setScalar(9); m.position.set(-5.5, 0, 0); m.renderOrder = 12; g.add(m); lv.cell = m; }
      if (G2.leyn) { const m = new T.Mesh(G2.leyn, mN); m.scale.setScalar(7.6); m.position.set(-5.5, 0, 0); g.add(m); }
      if (G2.tub) { const m = new T.Mesh(G2.tub, mT); m.scale.set(4, 4, 2.6); m.position.set(45, 0, 0); g.add(m); }
      if (G2.lhcgr) [2.05, 2.62, 3.58, 4.15].forEach((a, k) => {
        const nx = Math.cos(a), ny = Math.sin(a), nz = 0.16 * (k % 2 ? 1 : -1);
        g.add(protAt(T, G2.lhcgr, mr, PROT.lhcgr, -5.5 + nx * 9.2, ny * 7.5, nz * 6, nx, ny, nz, k * 1.1));
      });
      if (G2.hcg) {   // hCG се свързва с ектодомейна; видим само когато е добавен
        const hg = lv.hcgG = new T.Group(); g.add(hg);
        [2.05, 3.58].forEach((a, k) => {
          const nx = Math.cos(a), ny = Math.sin(a);
          hg.add(protAt(T, G2.hcg, mh, PROT.hcg, -5.5 + nx * 13.6, ny * 11.0, (k ? 1 : -1) * 1.3, nx, ny, 0, k * 2.1));
        });
      }
      if (G2.star) [[-7.6, 3.4, 1.6], [-3.2, -3.8, -1.2]].forEach(([x, y, z], k) => {
        const m = new T.Mesh(G2.star, ms); m.scale.setScalar(PROT.star); m.position.set(x, y, z); m.rotation.set(0.6 + k, 1.1 * k, 0.3); g.add(m);
      });
      lv.D.push(() => { mL.dispose(); mN.dispose(); mT.dispose(); root.userData.dispose(); }); lv.ready = true;
    }).catch(e => { lv.ready = true; if (!ctx.dead) console.warn("male-3d: leydig", e); });
    return lv;
  }
  function updLeydig(ctx, lv, i, dt) {
    const v = ctx.v, t = ctx.t, T = ctx.T, lh = cl((v.LH || 0) / 6, 0, 1.4), act = cl((v.T || 0) / 22, 0, 1.3);
    lv.recM.emissiveIntensity = 0.08 + 0.7 * lh;
    if (lv.hcgG) lv.hcgG.visible = (v.p && v.p.HCG || 0) > 1;
    lv.pM.begin(); lv.MP.forEach((p, k) => { const w = 1 + 0.05 * Math.sin(t * 1.3 + k); lv.pM.add(p[0], p[1], p[2], 2.8 * w, 1.15 * w, 1.15 * w, qz(T, p[3] + 0.08 * Math.sin(t * 0.4 + k))); }); lv.pM.end();
    lv.pS.begin(); lv.SP.forEach((p, k) => { const s = p[4] * (0.8 + 0.4 * act); lv.pS.add(p[0], p[1], p[2], s, s, s * 0.5, qz(T, p[3] + t * 0.1)); }); lv.pS.end();
    lv.pC.begin(); lv.CP.forEach((p, k) => { if (k >= Math.round(3 + 5 * (1 - 0.4 * lh))) return; lv.pC.add(p[0], p[1], p[2], p[3] * (1 + 0.04 * Math.sin(t + k))); }); lv.pC.end();
    lv.pY.begin(); lv.YP.forEach((p, k) => { if (k >= Math.round(26 * lh / 1.4)) return;
      const a = p[0] * 6.283 + t * 0.6 * (0.5 + p[3]), r = 2.5 + p[1] * 6.5;
      lv.pY.add(-5.5 + Math.cos(a) * r, Math.sin(a) * r * 0.8, (p[2] - 0.5) * 4, 0.3); }); lv.pY.end();
    lv.fLH.set(t, 2 + 10 * lh, 0.24, 0.36);
    lv.fTt.set(t, 2 + 14 * act, 0.2, 0.3);
    lv.fTb.set(t + 0.4, 1 + 13 * cl((v.Ttot || 0) / 24, 0, 1.3), 0.2, 0.3);
    if (lv.cell) { const s = 9 * (0.86 + 0.16 * cl(lh, 0, 1.2)); lv.cell.scale.setScalar(s); }
    const B = (n, a, b) => LB(ctx, lv, n, a[0], a[1], a[2], b[0], b[1], b[2]);
    B("ley", [-5.5, 7.8, 1], [-8.6, 12.4, 1]);
    B("rec", [-13.0, 1.0, 0.8], [-18.6, 3.4, 0.8]);
    B("chol", [-8.0, -4.0, 1], [-13.2, -9.6, 1]);
    B("mito", [-3.0, 1.8, 1], [1.8, -7.2, 1]);
    B("t", [6.0, 5.8, 0.6], [9.6, 9.6, 0.6]);
    B("wall", [8.0, -6.0, 0.4], [13.0, -11.4, 0.4]);
    B("lh", [-17.0, 5.0, 0.4], [-20.6, 9.6, 0.4]);
  }

  // един кватернион за всички завъртания около z: без заемане на памет в кадъра
  let _qz = null, _az = null;
  const qz = (T, a) => { if (!_qz) { _qz = new T.Quaternion(); _az = new T.Vector3(0, 0, 1); } _qz.setFromAxisAngle(_az, a); return _qz; };
  let _qa = null, _av = null;
  const qa = (T, ax, ay, az, a) => { if (!_qa) { _qa = new T.Quaternion(); _av = new T.Vector3(); } _av.set(ax, ay, az).normalize(); _qa.setFromAxisAngle(_av, a); return _qa; };

  // =========================================================================================
  // НИВО „срез на тестиса“ — 1 единица = 10 µm. Каналчета и клетки на Лайдиг между тях. Етап 4.
  // =========================================================================================
  const TUBS = [[-26, 15, 1.05, 0.2], [24, 19, 0.95, -0.4], [1, -5, 1.1, 0.7], [-28, -24, 0.88, 0.1], [29, -21, 0.98, -0.2]];
  function buildItt(ctx, T) {
    const g = new T.Group(), lv = { g, lab: {}, D: [], ready: false }, rd = RNG(91);
    const keep = o => { lv.D.push(() => { o.geometry.dispose(); o.material.dispose(); }); return o; };
    g.add(keep(tube(T, [[-46, -2, -4], [-18, 6, -3], [4, 20, -3], [26, 4, -3], [44, -12, -4]], 1.6, COL.vas, 0.5, 44)));
    g.add(keep(tube(T, [[-40, -34, -4], [-12, -22, -3], [14, -30, -3], [42, -36, -4]], 1.4, COL.vas, 0.5, 34)));
    const sg = new T.SphereGeometry(1, 8, 6);
    const mI = cellMat(T, COL.t, { em: COL.t, ei: 0.45, rough: 0.35 }), pI = pool(T, sg, mI, 420); g.add(pI); lv.pI = pI;
    const mB = cellMat(T, COL.t, { em: COL.t, ei: 0.45, rough: 0.35 }), pB = pool(T, sg, mB, 60); g.add(pB); lv.pB = pB;
    const mG = cellMat(T, 0xcfa9b3, { rough: 0.62 }), pG = pool(T, sg, mG, 260); g.add(pG); lv.pG = pG;
    lv.D.push(() => { sg.dispose(); mI.dispose(); mB.dispose(); mG.dispose(); });
    lv.IP = []; for (let k = 0; k < 420; k++) lv.IP.push([rd(), rd(), rd(), rd()]);
    lv.BP = []; for (let k = 0; k < 60; k++) lv.BP.push([rd(), rd()]);
    lv.GP = [];
    TUBS.forEach((tb, ti) => { for (let k = 0; k < 52; k++) { const a = rd() * 6.283, r = (3.6 + rd() * 4.2) * tb[2]; lv.GP.push([tb[0] + Math.cos(a) * r, tb[1] + Math.sin(a) * r, (rd() - 0.5) * 2.4, 0.36 + rd() * 0.22, ti]); } }
    );
    orgLoad("male_cells", { tint: [1, 1, 1], variation: 0.07, scale: 0.9, env: 0.5 }).then(root => {
      if (ctx.dead) { root.userData.dispose(); return; }
      const G2 = grab(root, ["tub", "ley", "leyn"]);
      const mT = cellMat(T, COL.tub, { rough: 0.55 }), mL = cellMat(T, COL.ley, { rough: 0.46, cc: 0.55 }), mN = cellMat(T, COL.nuc, { rough: 0.6 });
      if (G2.tub) TUBS.forEach(tb => { const m = new T.Mesh(G2.tub, mT); m.position.set(tb[0], tb[1], 0); m.scale.setScalar(tb[2]); m.rotation.z = tb[3]; g.add(m); });
      if (G2.ley) {
        const lg = lv.leyG = new T.Group(); g.add(lg);
        [[-7, 8], [10, 7], [-14, -12], [15, -10], [-2, 22], [33, 1], [-37, -2], [6, -31], [-18, 30]].forEach(([x, y], k) => {
          const h = new T.Group(); h.position.set(x, y, (k % 3 - 1) * 1.2); h.rotation.z = k * 1.1;
          h.add(new T.Mesh(G2.ley, mL)); if (G2.leyn) h.add(new T.Mesh(G2.leyn, mN)); lg.add(h);
        });
      }
      lv.D.push(() => { mT.dispose(); mL.dispose(); mN.dispose(); root.userData.dispose(); }); lv.ready = true;
    }).catch(e => { lv.ready = true; if (!ctx.dead) console.warn("male-3d: itt", e); });
    return lv;
  }
  function updItt(ctx, lv, i, dt) {
    const v = ctx.v, t = ctx.t, T = ctx.T;
    const sup = cl((v.ITT || 0) / 560, 0, 1.25), ser = cl((v.Ttot || 0) / 22, 0, 1.4);
    lv.pI.begin();
    const nI = Math.min(lv.IP.length, Math.round(420 * sup));
    for (let k = 0; k < nI; k++) {
      const p = lv.IP[k], tb = TUBS[k % TUBS.length], a = p[0] * 6.283 + t * 0.14 * (0.4 + p[3]), r = (1.0 + p[1] * 7.0) * tb[2];
      lv.pI.add(tb[0] + Math.cos(a) * r, tb[1] + Math.sin(a) * r, (p[2] - 0.5) * 3.0, 0.42);
    }
    lv.pI.end();
    lv.pB.begin();
    const nB = Math.min(lv.BP.length, Math.round(60 * cl(ser / 2.2, 0, 1)));
    for (let k = 0; k < nB; k++) { const p = lv.BP[k], u = fr(p[0] + t * 0.05); const x = -46 + u * 90, y = 6 * Math.sin(u * 4.2) + 4 + (p[1] - 0.5) * 3; lv.pB.add(x, y, -3, 0.42); }
    lv.pB.end();
    lv.pG.begin();
    const sS = cl(((v.S1 || 0) + (v.S2 || 0) + (v.S3 || 0)) / 3, 0, 1.1);
    for (let k = 0; k < lv.GP.length; k++) { const p = lv.GP[k]; if (k % 52 >= Math.round(52 * sS)) continue; lv.pG.add(p[0], p[1], p[2], p[3]); }
    lv.pG.end();
    if (lv.leyG) { const s = 1.35 + 0.4 * cl((v.LH || 0) / 6, 0, 1.3); lv.leyG.children.forEach(h => h.scale.setScalar(s)); }
    const B = (n, a, b) => LB(ctx, lv, n, a[0], a[1], a[2], b[0], b[1], b[2]);
    B("wall", [-26, 25, 0], [-29, 32, 0]);
    B("itt", [1, -5, 2.4], [15, -8, 2.4]);
    B("ley", [10, 7, 2], [19, 14, 2]);
    B("cap", [-40, 1, -3], [-46, 8, -3]);
    B("germ", [-5, -9, 1.4], [-24, -17, 1.4]);
    B("t", [26, 10, -3], [37, 15, -3]);
  }


  // =========================================================================================
  // НИВО „каналче в напречен разрез“ — 1 единица = 1 µm (⌀ 200 µm). Етап 5.
  // =========================================================================================
  const NS = 11;                                     // клетки на Сертоли по обиколката
  function buildTubule(ctx, T) {
    const g = new T.Group(), lv = { g, lab: {}, D: [], ready: false }, rd = RNG(113);
    const sg = new T.SphereGeometry(1, 12, 9);
    const mG1 = cellMat(T, COL.germ, { rough: 0.55 }), mG2 = cellMat(T, 0xc98f9e, { rough: 0.55 }), mG3 = cellMat(T, 0xe0b7c0, { rough: 0.5 });
    lv.p1 = pool(T, sg, mG1, 26); lv.p2 = pool(T, sg, mG2, 26); lv.p3 = pool(T, sg, mG3, 26);
    g.add(lv.p1, lv.p2, lv.p3);
    const mI = cellMat(T, COL.t, { em: COL.t, ei: 0.45, rough: 0.35 }), pI = pool(T, sg, mI, 150); g.add(pI); lv.pI = pI;
    lv.IP = []; for (let k = 0; k < 150; k++) lv.IP.push([rd(), rd(), rd(), rd()]);
    lv.D.push(() => { sg.dispose(); mG1.dispose(); mG2.dispose(); mG3.dispose(); mI.dispose(); });
    // плътните връзки: тънък светъл пръстен в основата на Сертоли клетките
    const tg = new T.TorusGeometry(78, 1.5, 6, 96), mt = cellMat(T, 0xe6dcea, { em: 0xe6dcea, ei: 0.3, rough: 0.4 });
    const tj = new T.Mesh(tg, mt); g.add(tj); lv.tj = tj; lv.D.push(() => { tg.dispose(); mt.dispose(); });
    const F = (pts, hex, n, r) => { const m = cellMat(T, hex, { em: hex, ei: 0.4, rough: 0.35 }); const f = flow(T, pts, m, n, r); g.add(f.im); lv.D.push(() => { f.geo.dispose(); m.dispose(); }); return f; };
    lv.fF = F([[-180, 120, 0], [-130, 104, 0], [-96, 86, 0]], COL.fsh, 10, 3.4);
    orgLoad("male_cells", { tint: [1, 1, 1], variation: 0.05, scale: 0.12, env: 0.5 }).then(root => {
      if (ctx.dead) { root.userData.dispose(); return; }
      const G2 = grab(root, ["tub", "sert", "spz"]);
      const mT = cellMat(T, COL.tub, { rough: 0.55 }), mS = cellMat(T, COL.sert, { rough: 0.5, cc: 0.5 }), mZ = cellMat(T, COL.spz, { rough: 0.4, cc: 0.6 });
      if (G2.tub) { const m = new T.Mesh(G2.tub, mT); m.scale.setScalar(10); g.add(m); }
      if (G2.sert) {
        const sgp = lv.sertG = new T.Group(); g.add(sgp);
        for (let k = 0; k < NS; k++) { const m = new T.Mesh(G2.sert, mS); m.scale.setScalar(10); m.rotation.z = k * 6.283 / NS; sgp.add(m); }
      }
      if (G2.spz) { lv.pZ = pool(T, G2.spz, mZ, 18); g.add(lv.pZ); }
      lv.D.push(() => { mT.dispose(); mS.dispose(); mZ.dispose(); root.userData.dispose(); }); lv.ready = true;
    }).catch(e => { lv.ready = true; if (!ctx.dead) console.warn("male-3d: tubule", e); });
    lv.ZP = []; for (let k = 0; k < 18; k++) lv.ZP.push([rd() * 6.283, 4 + rd() * 14, rd() * 6.283, 0.6 + rd() * 0.8, rd()]);
    return lv;
  }
  function updTubule(ctx, lv, i, dt) {
    const v = ctx.v, t = ctx.t, T = ctx.T;
    const s1 = cl(v.S1 || 0, 0, 1.1), s2 = cl(v.S2 || 0, 0, 1.1), s3 = cl(v.S3 || 0, 0, 1.1);
    // трите пласта лежат в нишите на клетките на Сертоли (моделът е построен с ниши при x 6,6 / 5,2 / 3,6)
    const lay = (p, n, R, r, dz, lim, ph) => {
      p.begin();
      for (let k = 0; k < n; k++) {
        if (k >= Math.round(n * lim)) break;
        const a = (k + ph) * 6.283 / n, w = 1 + 0.04 * Math.sin(t * 0.8 + k);
        p.add(Math.cos(a) * R, Math.sin(a) * R, dz * (k % 2 ? 1 : -1), r * w);
      }
      p.end();
    };
    lay(lv.p1, 26, 88, 5.2, 3, s1, 0.0);
    lay(lv.p2, 26, 62, 8.4, 4, s2, 0.5);
    lay(lv.p3, 26, 36, 4.6, 3, s3, 0.25);
    lv.pI.begin();
    const sup = cl((v.ITT || 0) / 560, 0, 1.25), nI = Math.min(lv.IP.length, Math.round(150 * sup));
    for (let k = 0; k < nI; k++) { const p = lv.IP[k], a = p[0] * 6.283 + t * 0.2 * (0.4 + p[3]), r = 10 + p[1] * 76; lv.pI.add(Math.cos(a) * r, Math.sin(a) * r, (p[2] - 0.5) * 16, 1.9); }
    lv.pI.end();
    if (lv.pZ) {
      const nZ = Math.min(lv.ZP.length, Math.round(18 * cl((v.SCp || 0) / 100, 0, 1.1)));
      lv.pZ.begin();
      for (let k = 0; k < nZ; k++) {
        const p = lv.ZP[k], a = p[0] + t * 0.22 * (0.6 + p[4]), r = p[1] * (0.9 + 0.1 * Math.sin(t + k));
        lv.pZ.add(Math.cos(a) * r, Math.sin(a) * r, Math.sin(p[2] + t * 0.7) * 9, 10 * p[3] * 0.85, null, null, qa(T, 0.2, 0.3, 1, a + 1.57));
      }
      lv.pZ.end();
    }
    lv.fF.set(t, 2 + 8 * cl((v.FSH || 0) / 9, 0, 1.3), 0.14, 3.4);
    if (lv.sertG) { const s = 10 * (0.92 + 0.12 * cl((v.S2 || 0), 0, 1.2)); lv.sertG.children.forEach(m => m.scale.setScalar(s)); }
    const B = (n, a, b) => LB(ctx, lv, n, a[0], a[1], a[2], b[0], b[1], b[2]);
    B("sert", [-44, -44, 8], [-76, -74, 8]);
    B("germ", [44, 44, 8], [78, 72, 8]);
    B("spz", [0, 14, 10], [8, 34, 10]);
    B("itt", [-52, 34, 8], [-88, 54, 8]);
    B("btb", [55, -55, 4], [86, -60, 4]);
    B("wall", [0, -95, 0], [-12, -118, 0]);
    B("fsh", [-110, 92, 0], [-136, 106, 0]);
  }


  // =========================================================================================
  // НИВО „прицелна клетка“ — 1 единица = 1 µm. 5α-редуктаза → DHT, ароматаза → естрадиол. Етап 6.
  // =========================================================================================
  function buildTarget(ctx, T) {
    const g = new T.Group(), lv = { g, lab: {}, D: [], ready: false }, rd = RNG(173);
    const keep = o => { lv.D.push(() => { o.geometry.dispose(); o.material.dispose(); }); return o; };
    const cell = keep(new T.Mesh(new T.SphereGeometry(9, 44, 30), cellMat(T, COL.cell, { rough: 0.45, op: 0.3, cc: 0.6 })));
    cell.scale.set(1.1, 0.95, 0.9); cell.renderOrder = 12; g.add(cell);
    const nuc = keep(new T.Mesh(new T.SphereGeometry(3.4, 30, 22), cellMat(T, COL.nuc, { rough: 0.6 })));
    nuc.position.set(0, -1.4, 0); g.add(nuc); lv.nuc = nuc;
    const m5 = cellMat(T, COL.a5, { rough: 0.44, em: COL.a5, ei: 0, side: T.FrontSide });
    const mA = cellMat(T, COL.ar, { rough: 0.44, em: COL.ar, ei: 0, side: T.FrontSide });
    const mr = cellMat(T, COL.rec, { rough: 0.44, em: COL.dht, ei: 0, side: T.FrontSide });
    lv.m5 = m5; lv.mA = mA; lv.recM = mr;
    lv.D.push(() => { m5.dispose(); mA.dispose(); mr.dispose(); });
    // 5α-редуктазата и ароматазата са мембранни ензими на ендоплазмения ретикулум, андрогенният рецептор е в ядрото
    orgLoad("male_cells", { tint: [1, 1, 1], variation: 0.04, scale: 0.4, env: 0.5 }).then(root => {
      if (ctx.dead) { root.userData.dispose(); return; }
      const G2 = grab(root, ["srd5", "arom", "ar"]);
      const place = (geo, mat, sc, list) => { if (!geo) return; list.forEach(([x, y, z, nx, ny, sp], k) => g.add(protAt(T, geo, mat, sc, x, y, z, nx, ny, 0.3, sp))); };
      place(G2.srd5, m5, PROT.srd5, [[-5.6, 2.8, 1.4, -0.9, 0.4, 0.4], [-4.2, -0.8, -1.8, -1, -0.1, 1.9], [-6.2, -3.0, 0.6, -0.8, -0.6, 3.1]]);
      place(G2.arom, mA, PROT.arom, [[5.6, 2.8, 1.4, 0.9, 0.4, 2.2], [4.2, -0.8, -1.8, 1, -0.1, 0.7], [6.2, -3.0, 0.6, 0.8, -0.6, 4.0]]);
      place(G2.ar, mr, PROT.ar, [[-2.6, -0.3, 2.4, -0.6, 0.5, 1.2], [2.4, -3.3, 1.9, 0.6, -0.6, 2.6], [0.3, 1.9, 2.8, 0.1, 0.8, 0.3]]);
      lv.D.push(() => root.userData.dispose()); lv.ready = true;
    }).catch(e => { lv.ready = true; if (!ctx.dead) console.warn("male-3d: target", e); });
    const F = (pts, hex, n, r) => { const m = cellMat(T, hex, { em: hex, ei: 0.4, rough: 0.35 }); const f = flow(T, pts, m, n, r); g.add(f.im); lv.D.push(() => { f.geo.dispose(); m.dispose(); }); return f; };
    lv.fT = F([[-1.0, 17, 1], [-0.6, 10, 1], [-2.0, 5.0, 1], [-4.4, 3.4, 1.2]], COL.t, 14, 0.46);
    lv.fT2 = F([[1.0, 17, 1], [0.8, 10, 1], [2.2, 5.0, 1], [4.4, 3.4, 1.2]], COL.t, 14, 0.46);
    lv.fD = F([[-5.0, 0.8, 0.8], [-3.4, -0.8, 0.8], [-1.6, -1.4, 0.9]], COL.dht, 10, 0.4);
    lv.fE = F([[5.0, 0.8, 0.8], [7.6, 1.6, 0.6], [12.0, 3.4, 0.4], [17.0, 5.2, 0.2]], COL.e2, 12, 0.4);
    return lv;
  }
  function updTarget(ctx, lv, i, dt) {
    const v = ctx.v, t = ctx.t, T = ctx.T;
    const tt = cl((v.Ttot || 0) / 22, 0, 1.4), dh = cl((v.DHT || 0) / 2.1, 0, 1.4), e2 = cl((v.E2 || 0) / 150, 0, 1.4);
    lv.fT.set(t, 2 + 12 * tt, 0.24, 0.46); lv.fT2.set(t + 0.5, 2 + 12 * tt, 0.24, 0.46);
    lv.fD.set(t, 1 + 9 * dh, 0.3, 0.4); lv.fE.set(t + 0.3, 1 + 11 * e2, 0.2, 0.4);
    lv.m5.emissiveIntensity = 0.08 + 0.5 * dh; lv.mA.emissiveIntensity = 0.08 + 0.5 * e2;
    lv.recM.emissiveIntensity = 0.06 + 0.6 * cl((3 * (v.DHT || 0) + (v.Ttot || 0)) / 26, 0, 1.2);
    lv.nuc.scale.setScalar(1 + 0.04 * Math.sin(t * 1.6));
    const B = (n, a, b) => LB(ctx, lv, n, a[0], a[1], a[2], b[0], b[1], b[2]);
    B("t", [0, 9.6, 1], [0, 14.8, 1]);
    B("a5", [-5.4, 2.6, 1.4], [-11.6, 5.8, 1.4]);
    B("dht", [-3.0, -1.0, 1], [-8.8, -6.8, 1]);
    B("ar", [5.4, 2.6, 1.4], [11.6, 5.8, 1.4]);
    B("e2", [10.0, 2.8, 0.4], [15.8, -1.6, 0.4]);
    B("nuc", [0, -1.4, 3.6], [4.6, -7.4, 1]);
    B("cell", [-8.0, 5.2, 0], [-11.8, 9.8, 0]);
  }


  // =========================================================================================
  // сцена
  // =========================================================================================
  function build(ctx, H) {
    const { G, T } = ctx; H.ctx = ctx; ctx.low = LOW(); ctx.real = REAL(); ctx.get = H.get; ctx.wrap = G.cv.parentElement;
    ctx.si = -1; ctx.t = 0; ctx.v = {}; ctx.labels = []; ctx.T = T; ctx.G = G; ctx.small = !!H.small;
    S1K.env(G, { dim: 0.7, exposure: 0.95 });
    if (!ORG.meta.male_cells) ORG.meta.male_cells = { f: "org_male_cells", n: "Male gonadal cells", a: "PhysioNova", u: "#", lic: "" };
    ctx.lead = S1K.leaders(T, 7); G.scene.add(ctx.lead.obj);
    ctx.LV = { axis: buildAxis(ctx, T), gonad: buildGonad(ctx, T), leydig: buildLeydig(ctx, T),
      itt: buildItt(ctx, T), tubule: buildTubule(ctx, T), target: buildTarget(ctx, T) };
    for (const k in ctx.LV) { ctx.LV[k].g.visible = false; G.scene.add(ctx.LV[k].g); }
  }
  const BL = [["hyp", "pit", "port", "tes", "lh", "fsh"], ["gon", "rec", "gnrh", "gran", "cap"],
    ["ley", "rec", "chol", "mito", "t", "wall"], ["wall", "itt", "ley", "cap", "t"],
    ["sert", "germ", "spz", "itt", "wall"], ["t", "a5", "dht", "ar", "e2"],
    ["hyp", "pit", "tes", "t", "inh"], ["pit", "tes", "lh", "t"]];
  function setLabels(ctx, i) {
    const lv = ctx.LV[LEVELS[i]]; ctx.labels.length = 0; ctx.labDirty = false;
    const list = BL[i].filter(n => lv.lab[n]).map(n => [tr(TX[n] || n), lv.lab[n][0], lv.lab[n][1]]);
    ctx.lead.set(list).forEach(x => ctx.labels.push(x));
  }
  function select(ctx, i) {
    ctx.si = i; for (const k in ctx.LV) ctx.LV[k].g.visible = k === LEVELS[i];
    const w = ctx.wrap, c = w.querySelector(".credit3d.org");
    if (LEVELS[i] === "axis") ORG.credit(w, ["hpaxis_pit"]); else if (c) c.style.display = "none";
    setLabels(ctx, i);
    const card = ctx.wrap.closest(".stage-card"), lg = card && card.querySelector(".legend");
    if (lg) lg.innerHTML = legend(i).map(r => '<span><i class="' + (r[2] || "dot") + '" style="background:' + r[0] + '"></i>' + r[1] + "</span>").join("");
  }
  const SM = ["Gn", "LH", "FSH", "T", "ITT", "InhB", "S1", "S2", "S3", "Ttot", "DHT", "E2", "SC", "SCp", "Vt", "supp", "FT"];
  function update(ctx, i, dt) {
    const S = (ctx.state = ctx.get() || MOCK()), v = ctx.v, e = ctx.si < 0 ? 1 : 1 - Math.exp(-dt * 5);
    for (const k of SM) { const x = +S[k]; if (!Number.isFinite(x)) continue; v[k] = v[k] == null ? x : v[k] + (x - v[k]) * e; }
    v.p = S.p || {}; ctx.t += dt;
    if (ctx.si !== i) select(ctx, i);
    const k = LEVELS[i], lv = ctx.LV[k];
    if (k === "axis") updAxis(ctx, lv, i, dt);
    else if (k === "gonad") updGonad(ctx, lv, i, dt);
    else if (k === "leydig") updLeydig(ctx, lv, i, dt);
    else if (k === "itt") updItt(ctx, lv, i, dt);
    else if (k === "tubule") updTubule(ctx, lv, i, dt);
    else updTarget(ctx, lv, i, dt);
    ctx.ready = !!lv.ready;
    if (lv.ready && !lv.labOk) { lv.labOk = 1; ctx.labDirty = true; }
    // всички шейдъри наведнъж, щом всичко е заредено: без насичане при първото показване на всеки етап
    if (!ctx.pre && ctx.G.ren && ctx.G.cam && ["axis", "gonad", "leydig", "itt", "tubule", "target"].every(n => ctx.LV[n].ready)) {
      ctx.pre = 1; const vis = {}; for (const n in ctx.LV) { vis[n] = ctx.LV[n].g.visible; ctx.LV[n].g.visible = true; }
      try { ctx.G.ren.compile(ctx.G.scene, ctx.G.cam); } catch (e) { /* само оптимизация */ }
      for (const n in ctx.LV) ctx.LV[n].g.visible = vis[n];
    }
    if ((ctx.fT = (ctx.fT || 0) + dt) > 0.25) { ctx.fT = 0; ctx.labDirty = true; }
    if (ctx.labDirty) setLabels(ctx, i);
  }
  function stats(ctx, i) {
    const s = ctx.state; if (!s) return [];
    if (i === 0) return [[tr(TX.sGn), fx(100 * (s.Gn || 0) / 0.136) + " %"], [tr(TX.sLH), fx(s.LH, 1) + tr(TX.iu)]];
    if (i === 1) return [[tr(TX.sLH), fx(s.LH, 1) + tr(TX.iu)], [tr(TX.sFSH), fx(s.FSH, 1) + tr(TX.iu)]];
    if (i === 2) return [[tr(TX.sLH), fx(s.LH, 1) + tr(TX.iu)], [tr(TX.sT), fx(s.Ttot, 1) + tr(TX.nm)]];
    if (i === 3) return [[tr(TX.sITT), fx(s.ITT) + tr(TX.nm)], [tr(TX.sSupp), fx(s.supp) + " %"]];
    if (i === 4) return [[tr(TX.sSC), fx(s.SC) + tr(TX.mio)], [tr(TX.sVt), fx(s.Vt, 1) + tr(TX.ml)]];
    if (i === 5) return [[tr(TX.sDHT), fx(s.DHT, 2) + tr(TX.nm)], [tr(TX.sE2), fx(s.E2) + tr(TX.pm)]];
    if (i === 6) return [[tr(TX.sT), fx(s.Ttot, 1) + tr(TX.nm)], [tr(TX.sInh), fx(s.InhB) + tr(TX.pg)]];
    return [[tr(TX.sDx), tr(TX.dx[cl(Math.round(s.dx || 0), 0, 4)])], ["LH · FSH", fx(s.LH, 1) + " · " + fx(s.FSH, 1) + tr(TX.iu)]];
  }
  function dispose(ctx) {
    if (!ctx || ctx.dead) return; ctx.dead = true;
    try {
      for (const k in ctx.LV || {}) (ctx.LV[k].D || []).forEach(f => { try { f(); } catch (e) { } });
      const sc = ctx.G.scene; S1K.dispose(sc);
      sc.traverse(o => { if (o.isInstancedMesh && o.dispose) o.dispose(); });
      if (sc.environment && sc.environment.dispose && !(sc.environment.userData && sc.environment.userData.shared)) { try { sc.environment.dispose(); } catch (e) { } }
      sc.environment = null;
    } catch (e) { /* вече изчистено */ }
    _qz = _az = _qa = _av = null;
  }
  (window.SEC3D = window.SEC3D || {})[ID] = {
    mount(wrap, get) {
      const H = { get, small: innerWidth <= 700 };
      const frames = foc.map((f, i) => (H.small ? [f[0], f[1] + mobY[i], f[2], f[3] * mobile[i], f[4], f[5]] : f));
      const first = frames[0], par = wrap.parentNode, next = wrap.nextSibling; wrap.remove();
      const sv = stageViewer(par, {
        id: wrap.id, title: tr(L("От хипоталамуса до сперматозоида", "From the hypothalamus to the spermatozoon")),
        intro: tr(L("Осем етапа: оста и импулсите GnRH, гонадотрофът, клетката на Лайдиг, вътретестикуларният тестостерон, каналчето със Сертоли клетките, DHT и естрадиолът, обратната връзка и къде е повредата. Всичко следва модела.",
          "Eight stages: the axis and its GnRH pulses, the gonadotroph, the Leydig cell, intratesticular testosterone, the tubule with its Sertoli cells, DHT and oestradiol, the feedback and where the fault lies. Everything follows the model.")),
        h: parseInt(wrap.style.height, 10) || 460, dur: 9,
        cam: { target: first.slice(0, 3), r: first[3], th: first[4], phi: first[5], fov: 38, min: 4, max: 320 },
        foc: frames, legend: legend(0),
        stages: STAGES.map(s => ({ t: tr(s.t), d: tr(s.d), short: tr(s.short), badge: s.badge })),
        build(G, T, ctx) { if (!H.dead) build(ctx, H); },
        update(ctx, i, u, dt) { if (!H.dead) update(ctx, i, dt); },
        labels: ctx => ctx.labels, stats
      }, next);
      return () => { H.dead = true; dispose(H.ctx); sv.card.remove(); };
    }
  };
})();
