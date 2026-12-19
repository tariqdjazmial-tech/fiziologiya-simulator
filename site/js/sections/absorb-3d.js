/* ===== absorb-3d: 3D сцена за „Смилане и всмукване: ентероцитът“ =====
   Договор: SEC3D.absorb = { mount(wrap, getState) → stop }. Сцената само рендерира getState() (design/topics/absorb/spec.json, visual_map).
   Нива (всяко е отделна група в началото на координатите; вижда се само това на текущия етап):
     villus  — поле от въси, една в разрез с капиляри и лактеал (1 единица = 100 µm)        етапи 1 и 7
     carb    — нишесте, α-амилаза (PDB 1HNY) и ензими на четковидната граница (2QMJ)          етап 2   (1 единица = 1 nm)
     apical  — SGLT1 (m/mol/sglt_*) и PepT1 (7PMX) в апикалната мембрана                     етап 3
     baso    — GLUT2 (по структурата на GLUT1) и Na⁺/K⁺-ATP-аза в базолатералната мембрана   етап 4
     fat     — мастна капка, жлъчни соли, липаза–колипаза (1LPB), мицели                      етап 5
     cell    — срязан ентероцит: гладък ЕР, Голджи, хиломикрони, капиляр и лактеал (1 = 1 µm) етап 6
   Опростявания: молекулите са уголемени за четимост (както йоните в S1K); пренасяните частици минават пред белтъка, не през него;
   лактазата е показана със структурата на малтаза-гликоамилазата. Без човешка фигура (решение от 12.2026). */
(function () {
  "use strict";
  const ID = "absorb";
  if (typeof MK !== "undefined" && MK.SWT && MK.SW) { if (!MK.SWT.includes(ID)) MK.SWT.push(ID); MK.SW[ID] = ["w3absorb"]; }   // превключвател „Реалистичен / Опростен“ (белтъци от PDB или схематични тела)
  const EN = (window.__EN = window.__EN || {}), L = (bg, en) => { if (en) EN[bg] = en; return bg; };
  ["SGLT1", "PepT1", "GLUT2"].forEach(k => (EN[k] = EN[k] || k));
  const tr = s => (window.PHYS_LANG === "en" && EN[s]) || s;
  const fx = (x, d) => (Number.isFinite(x) ? x.toFixed(d || 0) : "—").replace(".", window.PHYS_LANG === "en" ? "." : ",").replace("-", "−");
  const cl = (x, a, b) => Math.min(b, Math.max(a, x)), fr = x => x - Math.floor(x), mix = (a, b, u) => a + (b - a) * u, ez = u => u * u * (3 - 2 * u);
  const LOW = () => typeof LOWGPU !== "undefined" && !!LOWGPU;
  const RNG = seed => () => (seed = (seed * 1664525 + 1013904223) >>> 0) / 4294967296;
  const css = h => "#" + ("000000" + h.toString(16)).slice(-6);
  const COL = { glc: 0xf06595, gal: 0xfcc2d7, na: 0xf76707, k: 0x7950f2, h: 0xe03131, pep: 0xb197fc, fat: 0xff8a65, bile: 0x1c7ed6, prot: 0x9a92a6, amy: 0x4c8fd6, maltase: 0x8a63d2, lactase: 0xa3476f, sglt: 0x5477d8, pept1: 0xa3476f, glut: 0x4aa3df, nka: 0xa3476f, lipase: 0x8a63d2,   /* всеки ензим и преносител със свой цвят (без зелено и жълто) */ lymph: 0xcfd4e6, blood: 0xb3262e, lipid: 0xf0a39b, cellc: 0xdcaab5 };

  const title = L("От химуса до кръвта и лимфата", "From chyme to blood and lymph");
  const intro = L("Седем етапа: въсите, смилането на нишестето, преносителите в двете мембрани на ентероцита, мицелите и хиломикроните. Плъзгачите долу променят сцената.", "Seven stages: the villi, starch digestion, the carriers in both enterocyte membranes, micelles and chylomicrons. The sliders below change the scene.");
  const STAGES = [
    { badge: "1", short: L("Въси", "Villi"), t: L("Въси: повърхност ≈ 250 m²", "Villi: a surface of ≈ 250 m²"),
      d: L("Лигавицата на йеюнума е нагъната във <b>въси</b>, а всеки ентероцит носи микровъси. Химусът тече над тях. Във всяка въс има капилярна мрежа и лимфен съд. При атрофия (целиакия) въсите се скъсяват и повърхността намалява.", "The jejunal mucosa is folded into <b>villi</b>, and every enterocyte carries microvilli. Chyme flows over them. Each villus holds a capillary network and a lymph vessel. In atrophy (coeliac disease) the villi shorten and the surface shrinks.") },
    { badge: "2", short: L("Въглехидрати", "Carbohydrate"), t: L("Нишесте → малтоза → глюкоза", "Starch → maltose → glucose"),
      d: L("<b>α-амилазата</b> на панкреаса реже нишестето до малтоза и декстрини. Ензимите на четковидната граница (малтаза, захараза-изомалтаза, <b>лактаза</b>) ги разцепват до глюкоза и галактоза точно над мембраната. Без лактаза лактозата остава цяла.", "Pancreatic <b>α-amylase</b> cuts starch into maltose and dextrins. The brush-border enzymes (maltase, sucrase-isomaltase, <b>lactase</b>) split them into glucose and galactose right above the membrane. Without lactase, lactose stays intact.") },
    { badge: "3", short: "SGLT1", t: L("SGLT1: 2 Na⁺ теглят глюкозата", "SGLT1: 2 Na⁺ pull glucose in"),
      d: L("Апикалната мембрана. <b>SGLT1</b> свързва 2 Na⁺ и една глюкоза (или галактоза) и ги внася заедно: градиентът на Na⁺ тегли захарта срещу нейния градиент. До него <b>PepT1</b> внася ди- и трипептиди с H⁺.", "The apical membrane. <b>SGLT1</b> binds 2 Na⁺ and one glucose (or galactose) and carries them in together: the Na⁺ gradient pulls the sugar against its own gradient. Next to it <b>PepT1</b> brings in di- and tripeptides with H⁺.") },
    { badge: "4", short: L("Към кръвта", "To blood"), t: L("Изход към кръвта: GLUT2 и помпата", "Exit to blood: GLUT2 and the pump"),
      d: L("Базолатералната мембрана. Глюкозата излиза по градиента си през <b>GLUT2</b> към капиляра и порталната вена. <b>Na⁺/K⁺-ATP-азата</b> изхвърля 3 Na⁺ срещу 2 K⁺ и поддържа ниския вътреклетъчен Na⁺, който задвижва SGLT1.", "The basolateral membrane. Glucose leaves down its gradient through <b>GLUT2</b> towards the capillary and the portal vein. The <b>Na⁺/K⁺-ATPase</b> expels 3 Na⁺ for 2 K⁺ and keeps intracellular Na⁺ low, which drives SGLT1.") },
    { badge: "5", short: L("Мазнини", "Fat"), t: L("Мазнини: жлъчка, липаза, мицели", "Fat: bile, lipase, micelles"),
      d: L("<b>Жлъчните соли</b> покриват мастната капка и я раздробяват. Панкреасната <b>липаза</b> с колипаза отцепва две мастни киселини и остава 2-моноглицерид. Продуктите влизат в <b>мицели</b>, които ги пренасят през водния слой до мембраната; там те дифундират в клетката.", "<b>Bile salts</b> coat the fat droplet and break it up. Pancreatic <b>lipase</b> with colipase splits off two fatty acids, leaving a 2-monoglyceride. The products enter <b>micelles</b>, which ferry them across the water layer to the membrane; there they diffuse into the cell.") },
    { badge: "6", short: L("Хиломикрони", "Chylomicrons"), t: L("Хиломикрони: към лимфата", "Chylomicrons: off to the lymph"),
      d: L("В гладкия ЕР мастните киселини и моноглицеридът отново стават триглицериди. Апаратът на Голджи ги опакова с ApoB-48 в <b>хиломикрони</b>. Те излизат с екзоцитоза, твърде едри са за капиляра и влизат в лимфния съд (лактеал).", "In the smooth ER the fatty acids and the monoglyceride become triglycerides again. The Golgi apparatus packs them with ApoB-48 into <b>chylomicrons</b>. They leave by exocytosis, are too large for the capillary and enter the lymph vessel (lacteal).") },
    { badge: "7", short: L("Баланс", "Balance"), t: L("Баланс: кръв, лимфа или колон", "Balance: blood, lymph or colon"),
      d: L("Захарите и аминокиселините влизат в капилярите и отиват в порталната вена, мазнините — в лактеала. Невсмуканото продължава по лумена към колона. Там бактериите го ферментират до H₂, а задържаната вода дава диария: виж числата под сцената.", "Sugars and amino acids enter the capillaries and go to the portal vein; fat enters the lacteal. What is not absorbed moves along the lumen to the colon. There bacteria ferment it to H₂ and the retained water causes diarrhoea: see the numbers below the scene.") }
  ];
  const REAL = () => typeof MK === "undefined" || MK.real !== false;
  const LEVELS = ["villus", "carb", "apical", "baso", "fat", "cell", "villus"];
  const TX = {
    villus: L("въс", "villus"), cap: L("капиляри", "capillaries"), lact: L("лактеал", "lacteal"), chyme: L("химус", "chyme"), colon: L("към колона", "to the colon"), portal: L("към порталната вена", "to the portal vein"), lymph: L("към лимфата", "to the lymph"),
    starch: L("нишесте", "starch"), amy: L("α-амилаза", "α-amylase"), malt: L("малтоза", "maltose"), maltase: L("малтаза", "maltase"), lactase: L("лактаза", "lactase"), lactose: L("лактоза", "lactose"), glc: L("глюкоза", "glucose"), gal: L("галактоза", "galactose"),
    dipep: L("дипептид", "dipeptide"), pump: L("Na⁺/K⁺-ATP-аза", "Na⁺/K⁺-ATPase"), tocap: L("към капиляра", "to the capillary"), cyto: L("цитозол", "cytosol"), lumen: L("лумен", "lumen"),
    drop: L("мастна капка", "fat droplet"), bile: L("жлъчни соли", "bile salts"), lip: L("липаза + колипаза", "lipase + colipase"), mic: L("мицела", "micelle"), fa: L("мастни киселини", "fatty acids"),
    mv: L("микровъси", "microvilli"), ser: L("гладък ЕР", "smooth ER"), golgi: L("Голджи", "Golgi"), chy: L("хиломикрони", "chylomicrons"), capil: L("капиляр", "capillary"),
    carbs: L("въглехидрати", "carbohydrate"), prots: L("белтък и пептиди", "protein and peptides"), fats: L("мазнини", "fat"), blood: L("капиляри (кръв)", "capillaries (blood)"), lymphv: L("лимфен съд", "lymph vessel"),
    enz: L("ензим (белтък)", "enzyme (protein)"), carrier: L("преносител (белтък)", "carrier (protein)"), lipid: L("липиди (мембрана)", "lipids (membrane)"), pept: L("пептид", "peptide"), ent: L("ентероцит", "enterocyte"), lipids: L("мазнини и липиди", "fat and lipids"),
    surf: L("Повърхност", "Surface"), inlum: L("В лумена", "In the lumen"), stl: L("Нишесте в лумена", "Starch in the lumen"), lal: L("Лактоза в лумена", "Lactose in the lumen"), fsg: L("Поток през SGLT1", "Flux through SGLT1"), fpe: L("Поток през PepT1", "Flux through PepT1"),
    tob: L("Към порталната кръв", "To the portal blood"), ratio: L("Помпа, Na⁺ : K⁺", "Pump, Na⁺ : K⁺"), upt: L("Поемане от мицелите", "Uptake from micelles"), flum: L("Мазнини в лумена", "Fat in the lumen"), inent: L("В ентероцитите", "In the enterocytes"),
    toly: L("Към лимфата", "To the lymph"), absd: L("Всмукана енергия", "Energy absorbed"), tocol: L("Към колона", "To the colon"), gmin: L("g/мин", "g/min"), mm: L("0,5 mm", "0.5 mm"), norm: L("от нормата", "of normal")
  };
  const LEG = [
    [["glc", "carbs"], ["pep", "prots"], ["fat", "fats"], ["blood", "blood"], ["lymph", "lymphv"]],
    [["glc", "glc"], ["gal", "gal"], ["amy", "amy", "box"], ["maltase", "maltase", "box"], ["lactase", "lactase", "box"], ["lipid", "lipid"]],
    [["na", "Na⁺"], ["glc", "glc"], ["h", "H⁺"], ["pep", "pept"], ["sglt", "SGLT1", "box"], ["pept1", "PepT1", "box"], ["lipid", "lipid"]],
    [["na", "Na⁺"], ["k", "K⁺"], ["glc", "glc"], ["glut", "GLUT2", "box"], ["nka", "pump", "box"], ["lipid", "lipid"]],
    [["fat", "lipids"], ["bile", "bile"], ["lipase", "lip", "box"]],
    [["fat", "chy"], ["cellc", "ent", "box"], ["blood", "capil"], ["lymph", "lymphv"]],
    [["glc", "carbs"], ["pep", "prots"], ["fat", "fats"], ["blood", "blood"], ["lymph", "lymphv"]]
  ];
  const legend = i => LEG[i].map(r => [css(COL[r[0]]), TX[r[1]] ? tr(TX[r[1]]) : r[1], r[2]]);
  //            x    y     z   r    th    phi
  const foc = [[0, 1.6, 0.5, 26, 0.5, 1.12], [0, 8.4, 0, 47, 0.14, 1.47], [0, 0.5, 6, 36, 0.12, 1.45], [0, 0.5, 6, 36, 0.12, 1.45], [1, 10.2, 0, 56, 0.16, 1.47], [0.5, -5.4, 0, 63, 0.2, 1.47], [0, 0.9, 3.4, 29, 0.2, 1.4]];
  const mobile = [1.25, 1.25, 1.4, 1.4, 1.12, 0.8, 1.15], mobX = [0, 0.5, 0.2, 0.6, -3, 0.5, 0];   // телефон (портрет): ширината ограничава кадъра
  const MOCK = () => ({ p: { panc: 100, bile: 100, lact: 100, area: 100, sglt: 100 }, Ra: 0.6, Raa: 0.2, Jf: 0.09, Jly: 0.08, E: 6, G: 1.2, A: 0.6, Fm: 0.5, T: 0.4, S: 1.5, M: 1.2, Lc: 0.5, lumC: 4, lumP: 2, lumF: 2, carbAbs: 50, kcal: 400, carbLost: 1, fecFat: 1, h2: 6, osmW: 2 });

  // ---------- общи помощници ----------
  function pool(T, geo, hex, n, o) { // InstancedMesh с begin/add/end; без заделяне на памет в кадъра
    const im = new T.InstancedMesh(geo, S1K.mat(T, hex, Object.assign({ roughness: 0.78, envMapIntensity: 0.22 }, o || {})), n);
    im.frustumCulled = false; im.count = 0;
    const m = new T.Matrix4(), q = new T.Quaternion(), e = new T.Euler(), p = new T.Vector3(), s = new T.Vector3(); let k = 0;
    im.begin = () => { k = 0; };
    im.add = (x, y, z, sc, rx, ry, rz) => { if (k >= n || !(sc > 0.001)) return; e.set(rx || 0, ry || 0, rz || 0); q.setFromEuler(e); p.set(x, y, z); s.set(sc, sc, sc); m.compose(p, q, s); im.setMatrixAt(k++, m); };
    im.end = () => { im.count = k; im.instanceMatrix.needsUpdate = true; };
    return im;
  }
  const seeds = (n, seed) => { const r = RNG(seed), a = new Float32Array(n * 4); for (let i = 0; i < a.length; i++) a[i] = r(); return a; };
  const GEO = {};
  function geos(T, low) {
    GEO.ring = new T.TorusGeometry(0.42, 0.17, 6, 6);                                       // хексоза: шестоъгълен пръстен
    GEO.sph = new T.SphereGeometry(1, low ? 10 : 16, low ? 8 : 12);
    GEO.pep = new T.SphereGeometry(1, low ? 10 : 14, low ? 6 : 10); GEO.pep.scale(0.62, 0.34, 0.34);   // дипептид: удължено зрънце
    GEO.rod = new T.CylinderGeometry(0.17, 0.09, 1.7, 6); GEO.rod.translate(0, -0.6, 0);    // мастна киселина: глава горе, опашка надолу
    GEO.bile = new T.SphereGeometry(1, low ? 8 : 12, low ? 6 : 8); GEO.bile.scale(0.55, 0.2, 0.36);    // жлъчна сол: плоска молекула
  }
  function tube(T, pts, r, mat, seg) { return new T.Mesh(new T.TubeGeometry(new T.CatmullRomCurve3(pts.map(p => new T.Vector3(p[0], p[1], p[2]))), seg || 24, r, 8, false), mat); }
  function lerp3(o, a, b, u) { o[0] = mix(a[0], b[0], u); o[1] = mix(a[1], b[1], u); o[2] = mix(a[2], b[2], u); return o; }
  function path(o, pts, u) { // частица по начупена линия; u 0..1
    const n = pts.length - 1, f = cl(u, 0, 0.9999) * n, i = Math.floor(f); return lerp3(o, pts[i], pts[i + 1], ez(f - i));
  }
  const TMP = [0, 0, 0];

  // ---------- ниво „въси“ ----------
  function buildVillus(ctx, T) {
    const g = new T.Group(), low = ctx.low, H = 6, R0 = 0.85, CZ = 3.4, rnd = RNG(11), lv = { g, H, CZ, sy: -1, XW: 12, y0: { cap: 2, lact: 4.2, acap: 2.4, alact: 4.6 } }, zs = CZ + 0.1;
    const simple = () => {   // опростен режим (и резерва, ако моделът не се зареди): въси от примитиви
    const prof = (r0, h, n) => { const a = [], cap = r0 * 1.05 / h; for (let i = 0; i <= n; i++) { const t = i / n; let r = r0 * (1 + 0.34 * Math.exp(-t * 9)) * (0.95 + 0.05 * Math.sin(t * 7 + 1)); if (t > 1 - cap) r *= Math.sqrt(Math.max(0, 1 - Math.pow((t - 1 + cap) / cap, 2))); a.push(new T.Vector2(Math.max(0.002, r), t * h)); } return a; };
    const P = prof(R0, H, low ? 20 : 28), tis = S1K.wet(T, 0xc4636f, { rep: 1.3, bumpScale: 0.035, roughness: 0.52 });
    // лигавица и подлигавица: предната стена е равнината на среза (z = CZ)
    const D = CZ + 5.9, floor = new T.Mesh(new T.BoxGeometry(25, 1.6, D), S1K.wet(T, 0xb3545f, { rep: 0.4, bumpScale: 0.05 })); floor.position.set(0, -0.8, CZ - D / 2); g.add(floor);
    const mm = new T.Mesh(new T.BoxGeometry(25, 0.14, D), S1K.mat(T, 0x7c3443, { roughness: 0.7 })); mm.position.set(0, -1.67, CZ - D / 2); g.add(mm);
    const sub = new T.Mesh(new T.BoxGeometry(25, 1.5, D), S1K.wet(T, 0xdb9c9b, { rep: 0.4, bumpScale: 0.04, roughness: 0.7 })); sub.position.set(0, -2.49, CZ - D / 2); g.add(sub);
    const pos = [];
    for (let iz = 0; iz < 4; iz++) for (let ix = 0; ix < 11; ix++) { const x = -11.2 + ix * 2.18 + (iz % 2) * 1.09, z = -4.7 + iz * 2.05; if (Math.abs(x) > 11.5 || (iz === 3 && Math.abs(x) < 2.2)) continue; pos.push(x + (rnd() - 0.5) * 0.5, z + (rnd() - 0.5) * 0.4, 0.84 + rnd() * 0.3, (rnd() - 0.5) * 0.26, (rnd() - 0.5) * 0.26); }
    const nv = pos.length / 5, vil = new T.InstancedMesh(new T.LatheGeometry(P, low ? 12 : 18), tis, nv); vil.frustumCulled = false; g.add(vil);
    // крипти между въсите
    const cr = new T.InstancedMesh(new T.CircleGeometry(0.3, 12), S1K.mat(T, 0x73303f, { roughness: 0.9 }), nv), m4 = new T.Matrix4(), q = new T.Quaternion(), e = new T.Euler(), pv = new T.Vector3(), sv = new T.Vector3();
    for (let i = 0; i < nv; i++) { e.set(-Math.PI / 2, 0, 0); q.setFromEuler(e); pv.set(pos[i * 5] + 1.09, 0.012, Math.min(CZ - 0.5, pos[i * 5 + 1] + 1.0)); sv.set(1, 1, 1); m4.compose(pv, q, sv); cr.setMatrixAt(i, m4); } g.add(cr);
    // въс в разрез: задната половина + капачка на среза (епител и строма) + съдове
    const cut = new T.Group(); cut.position.set(0, 0, CZ); g.add(cut);
    cut.add(new T.Mesh(new T.LatheGeometry(P, low ? 12 : 20, Math.PI / 2, Math.PI), tis));
    const capShape = (pp) => { const s = new T.Shape(); s.moveTo(-pp[0].x, 0); for (let i = 0; i < pp.length; i++) s.lineTo(-pp[i].x, pp[i].y); for (let i = pp.length - 1; i >= 0; i--) s.lineTo(pp[i].x, pp[i].y); s.closePath(); return new T.ShapeGeometry(s, 8); };
    cut.add(new T.Mesh(capShape(P), S1K.mat(T, 0x9f4553, { roughness: 0.7 })));
    const Pi = prof(R0 - 0.17, H - 0.16, low ? 22 : 36), stroma = new T.Mesh(capShape(Pi), S1K.wet(T, 0xe0a09f, { rep: 1.6, bumpScale: 0.02, roughness: 0.7 })); stroma.position.z = 0.012; cut.add(stroma);
    const lym = S1K.mat(T, COL.lymph, { roughness: 0.45 }), bl = S1K.mat(T, COL.blood, { roughness: 0.42 });
    cut.add(tube(T, [[0, 0, 0.17], [0.05, 1.5, 0.17], [-0.05, 3.2, 0.17], [0, 4.85, 0.17]], 0.17, lym, 28));
    const tip = new T.Mesh(GEO.sph, lym); tip.scale.setScalar(0.17); tip.position.set(0, 4.85, 0.17); cut.add(tip);
    cut.add(tube(T, [[-0.47, 0, 0.1], [-0.5, 1.5, 0.1], [-0.46, 3.5, 0.1], [-0.3, 4.95, 0.1], [0, 5.4, 0.1], [0.3, 4.95, 0.1], [0.46, 3.5, 0.1], [0.5, 1.5, 0.1], [0.47, 0, 0.1]], 0.062, bl, 60));
    lv.rung = [1.1, 2.3, 3.5, 4.5];
    lv.rung.forEach(y => cut.add(tube(T, [[-0.48, y, 0.1], [-0.2, y + 0.12, 0.33], [0.2, y + 0.16, 0.33], [0.48, y + 0.05, 0.1]], 0.042, bl, 14)));
    lv.cut = cut;
    // съдовете продължават в подлигавицата: венула наляво (към порталната вена), артериола отдясно, лимфен съд надясно
    const zs = CZ + 0.1;
    g.add(tube(T, [[-0.47, 0, zs], [-0.47, -1.6, zs], [-0.75, -2.1, zs], [-2, -2.2, zs], [-12.3, -2.2, zs]], 0.1, bl, 40));
    g.add(tube(T, [[0.47, 0, zs], [0.47, -1.5, zs], [0.8, -1.95, zs], [2.2, -2.02, zs], [12.3, -2.02, zs]], 0.075, bl, 40));
    g.add(tube(T, [[0, 0, zs + 0.07], [0, -2.2, zs + 0.07], [0.35, -2.75, zs + 0.07], [1.6, -2.85, zs + 0.07], [12.3, -2.85, zs + 0.07]], 0.19, lym, 40));
    lv.setArea = sy => { // височината на въсите следва area: при атрофия са къси и широки
      const w = 1 + 0.25 * (1 - sy);
      for (let i = 0; i < nv; i++) { const s = pos[i * 5 + 2]; e.set(pos[i * 5 + 3], i * 1.3, pos[i * 5 + 4]); q.setFromEuler(e); pv.set(pos[i * 5], 0, pos[i * 5 + 1]); sv.set(s * w, s * sy, s * w); m4.compose(pv, q, sv); vil.setMatrixAt(i, m4); }
      vil.instanceMatrix.needsUpdate = true; cut.scale.set(1, sy, 1);
    };
    lv.sy = -1;
    };
    // химус в лумена и всмукани частици в срязаната въс
    const NL = low ? 36 : 60;
    lv.pc = pool(T, GEO.ring, COL.glc, NL + 18); lv.pp = pool(T, GEO.pep, COL.pep, NL + 12); lv.pf = pool(T, GEO.sph, COL.fat, NL + 12);
    lv.sd = seeds(NL * 3, 5); lv.NL = NL; g.add(lv.pc, lv.pp, lv.pf);
    const bar = S1K.scale(T, 5, tr(TX.mm), { size: 0.5, th: 0.05 }); bar.position.set(-8.6, -4.3, CZ + 0.4); g.add(bar); lv.bar = bar;
    lv.pA = [[0, 0, 0], [0, 0, 0], [0, 0, 0], [0, 0, 0], [0, 0, 0]]; lv.pB = [[0, 0, 0], [0, 0, 0], [0, 0, 0], [0, 0, 0]];
    lv.lab = { villus: new T.Vector3(-3.4, 6.3, 1.8), cap: new T.Vector3(-0.5, 2, CZ + 0.2), lact: new T.Vector3(0, 4.2, CZ + 0.3), chyme: new T.Vector3(5.5, 8.4, 0), colon: new T.Vector3(8.6, 7.6, 2), portal: new T.Vector3(-5.2, -2.2, zs), lymph: new T.Vector3(5.2, -2.85, zs) };
    lv.anc = { cap: new T.Vector3(-2.3, 2.4, CZ + 0.6), lact: new T.Vector3(2.0, 4.6, CZ + 0.6), portal: new T.Vector3(-5.6, -3.5, zs + 0.4), lymph: new T.Vector3(5.6, -4.0, zs + 0.4) };
    if (REAL() && window.ORG && ORG.load) villiReal(ctx, T, lv, simple); else simple();
    return lv;
  }
  /* Реалистичен режим: лигавицата е изваяна офлайн (design/tools/sculpt/villi.py): обемно поле → мрежа с цвят по върхове и
     изпечено засенчване; срезовете са хистологични текстури (епител с ядрен ред, капиляри, лактеал, слоеве).
     VJ (mm): c = срезове [u0, u1, y0, y1, равнина]; lac/cap = оси на лактеалите и капилярните примки в срязаните въси. */
  const VJ = {"c":{"f":[-0.95,0.961,-0.47,0.93,0.2965],"l":[-0.56,0.371,-0.47,0.93,-0.9255],"r":[-0.56,0.371,-0.47,0.93,0.9255]},"box":[-0.929,0.929,-0.456,-0.539,0.3],"yve":-0.298,"yly":-0.338,"lac":[[[-0.709,0.647],[-0.687,0.506],[-0.673,0.366],[-0.671,0.225],[-0.678,0.084],[-0.684,-0.057],[-0.684,-0.197],[-0.684,-0.338],[-0.684,-0.338]],[[-0.43,0.625],[-0.428,0.488],[-0.42,0.35],[-0.407,0.212],[-0.395,0.075],[-0.392,-0.063],[-0.392,-0.2],[-0.392,-0.338],[-0.392,-0.338]],[[-0.105,0.526],[-0.108,0.403],[-0.117,0.28],[-0.132,0.156],[-0.143,0.033],[-0.144,-0.091],[-0.144,-0.214],[-0.144,-0.338],[-0.144,-0.338]],[[0.076,0.685],[0.086,0.539],[0.099,0.393],[0.107,0.247],[0.106,0.101],[0.1,-0.046],[0.1,-0.192],[0.1,-0.338],[0.1,-0.338]],[[0.4,0.547],[0.399,0.42],[0.394,0.294],[0.395,0.168],[0.403,0.041],[0.407,-0.085],[0.407,-0.212],[0.407,-0.338],[0.407,-0.338]],[[0.602,0.482],[0.614,0.365],[0.633,0.248],[0.65,0.131],[0.656,0.013],[0.656,-0.104],[0.656,-0.221],[0.656,-0.338],[0.656,-0.338]]],"cap":[[[-0.737,-0.298],[-0.74,-0.182],[-0.742,-0.066],[-0.738,0.05],[-0.727,0.166],[-0.72,0.282],[-0.722,0.398],[-0.734,0.514],[-0.755,0.63],[-0.766,0.689],[-0.747,0.712],[-0.722,0.721],[-0.704,0.717],[-0.676,0.698],[-0.655,0.669],[-0.637,0.553],[-0.625,0.437],[-0.621,0.321],[-0.625,0.205],[-0.632,0.089],[-0.635,-0.027],[-0.632,-0.143],[-0.628,-0.259],[-0.63,-0.298]],[[-0.447,-0.298],[-0.444,-0.185],[-0.441,-0.071],[-0.441,0.042],[-0.448,0.156],[-0.46,0.269],[-0.473,0.383],[-0.482,0.496],[-0.486,0.609],[-0.474,0.667],[-0.456,0.691],[-0.429,0.7],[-0.41,0.696],[-0.39,0.676],[-0.375,0.647],[-0.372,0.534],[-0.367,0.42],[-0.358,0.307],[-0.348,0.194],[-0.341,0.08],[-0.341,-0.033],[-0.343,-0.147],[-0.345,-0.26],[-0.337,-0.298]],[[-0.216,-0.298],[-0.214,-0.198],[-0.213,-0.098],[-0.212,0.002],[-0.205,0.102],[-0.194,0.202],[-0.183,0.301],[-0.177,0.401],[-0.176,0.501],[-0.177,0.558],[-0.148,0.585],[-0.105,0.595],[-0.076,0.59],[-0.04,0.568],[-0.036,0.535],[-0.035,0.435],[-0.039,0.335],[-0.048,0.235],[-0.058,0.135],[-0.066,0.035],[-0.066,-0.065],[-0.066,-0.165],[-0.065,-0.265],[-0.073,-0.298]],[[0.045,-0.298],[0.046,-0.178],[0.05,-0.059],[0.059,0.06],[0.065,0.18],[0.059,0.299],[0.046,0.419],[0.031,0.538],[0.023,0.658],[0.034,0.717],[0.046,0.739],[0.075,0.747],[0.096,0.743],[0.115,0.725],[0.119,0.698],[0.129,0.578],[0.145,0.459],[0.158,0.339],[0.162,0.22],[0.155,0.1],[0.145,-0.019],[0.144,-0.139],[0.147,-0.258],[0.155,-0.298]],[[0.355,-0.298],[0.355,-0.195],[0.354,-0.093],[0.353,0.01],[0.344,0.112],[0.339,0.215],[0.339,0.318],[0.342,0.42],[0.344,0.523],[0.345,0.579],[0.363,0.605],[0.397,0.614],[0.421,0.61],[0.45,0.589],[0.452,0.557],[0.452,0.454],[0.449,0.352],[0.447,0.249],[0.45,0.147],[0.458,0.044],[0.463,-0.059],[0.463,-0.161],[0.464,-0.264],[0.459,-0.298]],[[0.605,-0.298],[0.604,-0.203],[0.605,-0.108],[0.607,-0.013],[0.609,0.082],[0.602,0.177],[0.589,0.272],[0.574,0.367],[0.561,0.462],[0.555,0.511],[0.57,0.532],[0.598,0.539],[0.618,0.536],[0.642,0.519],[0.644,0.493],[0.656,0.398],[0.673,0.303],[0.691,0.208],[0.704,0.114],[0.706,0.018],[0.703,-0.076],[0.699,-0.171],[0.697,-0.266],[0.707,-0.298]]],"vil":[[-0.675,0.7712,0.0791],[-0.4038,0.7499,0.0795],[-0.1329,0.6446,0.0731],[0.097,0.7969,0.0667],[0.4081,0.6642,0.0723],[0.6444,0.5893,0.0623]]};
  function villiReal(ctx, T, lv, simple) {
    const g = lv.g, K = 10, CZ = lv.CZ, ZO = CZ - VJ.box[4] * K, zf = CZ + 0.12;   // mm → единици на сцената (0,5 mm = 5); срезът застава при z = CZ
    ctx.ready = false;   // ЕКГ капакът чака модела и текстурите
    if (!ORG.meta.absorb_villi) ORG.meta.absorb_villi = { f: "org_absorb_villi", n: "Intestinal villi", a: "PhysioNova", u: "" };
    const tex = k => new Promise((res, rej) => new T.TextureLoader().load("m/absorb_cut_" + k + ".webp", res, undefined, rej));
    Promise.all([ORG.load("absorb_villi", { tint: [1, 0.95, 0.96], clearcoat: ctx.low ? 0 : 0.6, dark: 0.12 }), tex("f"), tex("l"), tex("r")]).then(([o, tf, tl, tr2]) => {
      const tx = [tf, tl, tr2];
      if (ctx.dead) { o.userData.dispose(); tx.forEach(t => t.dispose()); return; }
      const R = new T.Group(); R.scale.setScalar(K); R.position.z = ZO; g.add(R); R.add(o);
      let mesh = null; o.traverse(m => { if (m.isMesh) mesh = m; });
      mesh.geometry = mesh.geometry.clone(); mesh.frustumCulled = false;
      const pa = mesh.geometry.attributes.position, base = pa.array.slice(), caps = [];
      ["f", "l", "r"].forEach((k, n) => {   // срез = правоъгълник с прозрачност извън тъканта; ред върхове при y = 0, за да се скъсяват само въсите
        const t = tx[n], c = VJ.c[k], geo = new T.BufferGeometry(), P = new Float32Array(18), UV = new Float32Array(12), ys = [c[2], 0, c[3]], e = 0.004;
        t.encoding = T.sRGBEncoding; t.anisotropy = 4;
        for (let r = 0; r < 3; r++) for (let q = 0; q < 2; q++) { const u = q ? c[1] : c[0], a = (r * 2 + q) * 3, b = (r * 2 + q) * 2;
          if (k === "f") { P[a] = u; P[a + 2] = c[4] + e; } else { P[a] = c[4] + (k === "r" ? e : -e); P[a + 2] = u; }
          P[a + 1] = ys[r]; UV[b] = q; UV[b + 1] = (ys[r] - c[2]) / (c[3] - c[2]); }
        geo.setAttribute("position", new T.BufferAttribute(P, 3)); geo.setAttribute("uv", new T.BufferAttribute(UV, 2)); geo.setIndex([0, 1, 3, 0, 3, 2, 2, 3, 5, 2, 5, 4]); geo.computeVertexNormals();
        const m = new T.Mesh(geo, new T.MeshPhysicalMaterial({ map: t, alphaTest: 0.5, side: T.DoubleSide, roughness: 0.62, metalness: 0, clearcoat: ctx.low ? 0 : 0.28, clearcoatRoughness: 0.4, envMapIntensity: 0.55 }));
        m.frustumCulled = false; R.add(m); caps.push(m);
      });
      lv.setArea = sy => { // атрофия: въсите (y > 0) се скъсяват; криптите и дълбоките слоеве остават
        const a = pa.array; for (let i = 1; i < a.length; i += 3) a[i] = base[i] > 0 ? base[i] * sy : base[i]; pa.needsUpdate = true;
        caps.forEach(m => { const q = m.geometry.attributes.position; q.array[13] = q.array[16] = VJ.c.f[3] * sy; q.needsUpdate = true; });
      };
      // пътища на всмуканото по среза: епител → капиляр → венула (наляво, към порталната вена); епител → лактеал → лимфен съд (надясно)
      const X = x => x * K, rt = { b: [], f: [] };
      VJ.cap.forEach(p => { const h = p.length >> 1; [0.4, 0.75].forEach(q => [0, 1].forEach(sd => {
        const limb = sd ? p.slice(h).reverse() : p.slice(0, h), k0 = Math.round(q * (limb.length - 1)), pts = [[X(limb[k0][0] + (sd ? 0.05 : -0.05)), X(limb[k0][1]), zf]];
        for (let j = k0; j >= 0; j--) pts.push([X(limb[j][0]), X(limb[j][1]), zf]);
        for (let x = X(limb[0][0]) - 1.5; x > X(VJ.box[0]); x -= 1.5) pts.push([x, X(VJ.yve), zf]);
        pts.push([X(VJ.box[0]), X(VJ.yve), zf]); rt.b.push(pts); })); });
      VJ.lac.forEach((p, vi) => [0.2, 0.5].forEach((q, n) => {
        const k0 = Math.round(q * (p.length - 1)), sg = (vi + n) % 2 ? 1 : -1, pts = [[X(p[k0][0] + sg * (VJ.vil[vi][2] + 0.03)), X(p[k0][1]), zf]];
        for (let j = k0; j < p.length; j++) pts.push([X(p[j][0]), X(p[j][1]), zf]);
        for (let x = X(p[p.length - 1][0]) + 1.5; x < X(VJ.box[1]); x += 1.5) pts.push([x, X(VJ.yly), zf]);
        pts.push([X(VJ.box[1]), X(VJ.yly), zf]); rt.f.push(pts); }));
      lv.routes = rt; lv.H = 7.3; lv.XW = 9.3; lv.sy = -1;
      // етикети: средната срязана въс
      const c = 3, cp = VJ.cap[c][4], lp = VJ.lac[c][1], lb = lv.lab, an = lv.anc;
      lb.cap.set(X(cp[0]), X(cp[1]), zf); an.cap.set(X(cp[0]) - 2.6, X(cp[1]) + 0.9, zf + 0.5); lb.lact.set(X(lp[0]), X(lp[1]), zf); an.lact.set(X(lp[0]) + 2.6, X(lp[1]) + 0.8, zf + 0.5);
      lv.y0 = { cap: lb.cap.y, lact: lb.lact.y, acap: an.cap.y, alact: an.lact.y };
      lb.portal.set(-5.6, X(VJ.yve), zf); an.portal.set(-6, -6.1, zf + 0.4); lb.lymph.set(3.2, X(VJ.yly), zf); an.lymph.set(2.6, -6.1, zf + 0.4);
      lb.villus.set(-7, 0, 0.5); lv.bar.position.set(-8.6, -7.4, CZ + 0.4);
      lv.disp = () => { o.userData.dispose(); mesh.geometry.dispose(); caps.forEach(m => { m.geometry.dispose(); m.material.dispose(); }); tx.forEach(t => t.dispose()); };
    }).catch(e => { if (!ctx.dead) { console.warn("absorb: въсите не се заредиха, опростен модел", e); simple(); } }).then(() => { ctx.ready = true; });
  }
  function updVillus(ctx, lv, i) {
    const v = ctx.v, t = ctx.t, sy = 0.2 + 0.8 * v.area, top = lv.H * sy, sd = lv.sd, NL = lv.NL, CZ = lv.CZ, o = TMP, A = lv.pA, B = lv.pB;
    if (lv.setArea && Math.abs(sy - lv.sy) > 0.002) { lv.sy = sy; lv.setArea(sy); }
    const XW = lv.XW, RT = lv.routes;
    const kinds = [[lv.pc, cl(Math.round(v.lumC * 2.4), 0, NL), 0.3, 0], [lv.pp, cl(Math.round(v.lumP * 4), 0, NL), 0.42, 1], [lv.pf, cl(Math.round(v.lumF * 4), 0, NL), 0.2, 2]];
    for (const K of kinds) {
      const im = K[0], off = K[3] * NL * 4; im.begin();
      for (let j = 0; j < K[1]; j++) { const a = off + j * 4, x = fr(sd[a] + t * 0.035 * (0.6 + sd[a + 3] * 0.8)) * 2 * XW - XW; im.add(x, top + 0.45 + sd[a + 1] * 2.5 + 0.12 * Math.sin(t * 1.3 + j), -4.6 + sd[a + 2] * (CZ + 3.6), K[2], t * 0.4 + j, j * 1.7, 0.6 * j); }
      if (i === 6) { // всмуканото: захари и аминокиселини → капиляр → венула; мазнини → лактеал → лимфен съд
        const fat = K[3] === 2, n = K[3] === 0 ? cl(Math.round(v.Ra * 14), 0, 16) : K[3] === 1 ? cl(Math.round(v.Raa * 40), 0, 10) : cl(Math.round(v.Jly * 95), 0, 10), z = CZ + 0.45, sc = K[2] * 0.75;
        for (let j = 0; j < n; j++) { const u = fr(t * 0.11 + j / Math.max(1, n) + K[3] * 0.31), sg = (j + K[3]) % 2 ? 1 : -1, ys = lv.rung ? (lv.rung[j % 4] + 0.1) * sy : 0;
          if (RT) { const pts = fat ? RT.f[(j * 5 + 1) % RT.f.length] : RT.b[(j * 7 + K[3] * 3) % RT.b.length]; path(o, pts, u); if (o[1] > 0) o[1] *= sy; im.add(o[0], o[1], o[2], sc * 1.7 * (u > 0.93 ? (1 - u) / 0.07 : Math.min(1, u / 0.05)), t + j, j, 0); continue; }
          if (fat) { B[0][0] = sg * 0.95; B[0][1] = ys; B[1][0] = 0; B[1][1] = ys; B[2][0] = 0; B[2][1] = -2.75; B[3][0] = 9; B[3][1] = -2.85; path(o, B, u); }
          else { A[0][0] = sg * 0.95; A[0][1] = ys; A[1][0] = sg * 0.48; A[1][1] = ys; A[2][0] = -0.48; A[2][1] = ys; A[3][0] = -0.47; A[3][1] = -2.1; A[4][0] = -9; A[4][1] = -2.2; path(o, A, u); }
          im.add(o[0], o[1], z, sc * (u > 0.93 ? (1 - u) / 0.07 : Math.min(1, u / 0.05)), t + j, j, 0); }
      }
      im.end();
    }
    const lb = lv.lab; lb.villus.y = top + 0.5; lb.chyme.y = top + 2.6; lb.colon.y = top + 1.5; lb.cap.y = lv.y0.cap * sy; lb.lact.y = lv.y0.lact * sy; lv.anc.cap.y = lv.y0.acap * sy; lv.anc.lact.y = lv.y0.alact * sy;
    ctx.labels.length = 0;
    if (i === 0) ctx.lead.set([[tr(TX.villus), lb.villus, lb.villus], [tr(TX.cap), lb.cap, lv.anc.cap], [tr(TX.lact), lb.lact, lv.anc.lact], [tr(TX.chyme), lb.chyme, lb.chyme]]).forEach(x => ctx.labels.push(x));
    else ctx.lead.set([[tr(TX.portal), lb.portal, lv.anc.portal], [tr(TX.lymph), lb.lymph, lv.anc.lymph], [tr(TX.cap), lb.cap, lv.anc.cap], [tr(TX.lact), lb.lact, lv.anc.lact], [tr(TX.colon), lb.colon, lb.colon]]).forEach(x => ctx.labels.push(x));
  }

  // ---------- общо за мембранните нива ----------
  function patch(ctx, T, holes) { const low = ctx.low; return S1K.membrane(T, { w: low ? 30 : 36, d: low ? 12 : 15, holes }); }   // две общи парчета: без отвори (етапи 2 и 5) и с отвори за преносителите (3 и 4)
  const HOLES = zf => [[-8, zf, 2.7], [8.5, zf, 2.9]];
  const ZP = low => (low ? 12 : 15) / 2 - 1.3;                    // белтъците са на предния срез на мембраната
  function bar5(T, low) { const b = S1K.scale(T, 5, "5 nm", { size: 1.5, th: 0.16 }); b.position.set(-(low ? 30 : 36) / 2 + 4.5, -8.5, (low ? 12 : 15) / 2 + 1); return b; }
  function wander(im, sd, o, n, t, x0, x1, y0, y1, z0, z1, sc, rot) {
    for (let j = 0; j < n; j++) { const a = (o + j) * 4; im.add(mix(x0, x1, sd[a]) + 0.9 * Math.sin(t * 0.6 + j * 2.1), mix(y0, y1, sd[a + 1]) + 0.7 * Math.sin(t * 0.8 + j * 1.3), mix(z0, z1, sd[a + 2]) + 0.5 * Math.sin(t * 0.5 + j), sc, rot ? t * 0.5 + j : 0, rot ? j * 1.9 : 0, rot ? t * 0.3 : 0); }
  }

  // ---------- ниво „въглехидрати“ (етап 2) ----------
  const RS = 1.5;                                                  // хексозите са уголемени 1,5× за четимост
  function buildCarb(ctx, T) {
    const g = new T.Group(), low = ctx.low, lv = { g }, zf = ZP(low);
    const enz = (x, site, hex) => { const stalk = S1K.mat(T, hex, { roughness: 0.7 }), p = S1K.protein(T, "m/mol/ab_mga_x.txt", { hex, sites: [[1.6, -2.2, 2.6, site, 0.8]], fallback: { r: 3.4, h: 6.6, n: 3, lump: 0.22 } }); p.position.set(x, 8.2, zf - 1.5); g.add(p);
      const s = new T.Mesh(new T.CylinderGeometry(0.42, 0.5, 4.4, 10), stalk); s.position.set(x, 3.2, zf - 1.5); g.add(s); return p; };
    lv.maltase = enz(-8, COL.glc, COL.maltase); lv.lactase = enz(9.5, COL.glc, COL.lactase);
    lv.amy = [[-3.4, 17.4, zf - 3.4], [10, 18.6, -3], [-23, 13, -5]].map((p, k) => { const a = S1K.protein(T, "m/mol/ab_amy_x.txt", { hex: COL.amy, ry: k * 1.9, fallback: { r: 3, h: 5.6, n: 3, lump: 0.22 } }); a.position.set(p[0], p[1], p[2]); a.userData.y0 = p[1]; g.add(a); return a; });
    lv.rg = pool(T, GEO.ring, COL.glc, 48); lv.rl = pool(T, GEO.ring, COL.gal, 6); g.add(lv.rg, lv.rl);
    lv.sd = seeds(12, 21); lv.ph = 0; lv.pl = 0;
    lv.C = [-5, 14.4, zf + 0.6]; lv.Ms = [-6.4, 6.2, zf + 1.3]; lv.Ls = [11.1, 6.2, zf + 1.3]; lv.L0 = [23, 19, zf + 1.3]; lv.L1 = [27, 8, zf + 3];
    lv.lab = { starch: new T.Vector3(-16, 18.6, zf), amy: new T.Vector3(-3.4, 21.8, zf - 3), malt: new T.Vector3(-1.8, 10.6, zf + 1), maltase: new T.Vector3(-13, 10.2, zf), lactase: new T.Vector3(14.6, 10.2, zf), glc: new T.Vector3(1.6, 4.4, zf + 1.5), lactose: new T.Vector3(19.5, 12.5, zf + 1.3) };
    return lv;
  }
  function updCarb(ctx, lv, dt) {
    const v = ctx.v, t = ctx.t, C = lv.C, Ms = lv.Ms, Ls = lv.Ls, D = 1.18 * RS, h = 0.42 * RS, rg = lv.rg, rl = lv.rl, o = TMP;
    const nAmy = v.panc > 0.6 ? 3 : v.panc > 0.25 ? 2 : v.panc > 0.02 ? 1 : 0, nCh = v.S > 0.04 ? cl(Math.round(4 + v.S * 4), 4, 12) : 0;
    lv.amy.forEach((a, k) => { a.visible = k < nAmy; a.position.y = a.userData.y0 + 0.4 * Math.sin(t * 0.5 + k * 2); a.rotation.z = 0.1 * Math.sin(t * 0.4 + k); });
    lv.lactase.userData.setSite(0, v.lact); lv.maltase.userData.setSite(0, v.area > 0.3 ? 1 : v.area / 0.3);
    if (nCh) lv.ph += dt * 0.42 * (nAmy ? 0.3 + 0.7 * v.panc : 0);
    const ph = fr(lv.ph), gen = Math.floor(lv.ph);
    rg.begin(); rl.begin();
    // нишестена верига: плъзга се към амилазата; двете предни звена се отцепват като малтоза
    for (let k = 0; k < nCh; k++) { const s = k * D + 2 * D * (1 - ph); rg.add(C[0] - s, C[1] + 0.1 * s + 0.8 * Math.sin(s * 0.6), C[2] + 0.8 * Math.cos(s * 0.6) - 0.6, RS, 0.45, 0.5 * Math.sin(s * 0.6), 0.3 + s * 0.2); }
    if (nCh && gen > 0) { // малтоза към малтазата, после две глюкози към мембраната
      const k1 = ez(ph); lerp3(o, C, Ms, k1); rg.add(o[0] - h, o[1], o[2], RS, 0.4, 0.4 * Math.sin(t * 0.8), 0.2); rg.add(o[0] + h, o[1], o[2], RS, 0.4, 0.4 * Math.sin(t * 0.8), 0.2);
      if (gen > 1) { const sc = RS * (ph > 0.85 ? (1 - ph) / 0.15 : 1); rg.add(Ms[0] - 1 - 3 * ph, mix(Ms[1], 3.1, k1), Ms[2] + 0.6, sc, t, 1, 0); rg.add(Ms[0] + 1.4 + 4 * ph, mix(Ms[1], 3.1, k1), Ms[2] + 0.6, sc, 1, t, 0); }
    }
    // лактоза: разцепва се само ако лактазата работи; иначе отминава цяла
    let lac = false;
    if (v.Lc > 0.03) { lv.pl += dt * 0.3; const u = fr(lv.pl), j = Math.floor(lv.pl), split = fr(j * 0.618 + 0.11) < v.lact * 0.98; lac = true;
      if (u < 0.5) { lerp3(o, lv.L0, Ls, ez(u / 0.5)); rg.add(o[0] - h, o[1], o[2], RS, 0.4, 0.4 * Math.sin(t * 0.7), 0.2); rl.add(o[0] + h, o[1], o[2], RS, 0.4, 0.4 * Math.sin(t * 0.7), 0.2); }
      else { const k = (u - 0.5) / 0.5;
        if (split) { const sc = RS * (k > 0.8 ? (1 - k) / 0.2 : 1), y = mix(Ls[1], 3.1, ez(k)); rg.add(Ls[0] - 1 - 3 * k, y, Ls[2] + 0.6, sc, t, 1, 0); rl.add(Ls[0] + 1.4 + 3 * k, y, Ls[2] + 0.6, sc, 1, t, 0); }
        else { lerp3(o, Ls, lv.L1, ez(k)); rg.add(o[0] - h, o[1], o[2], RS, 0.4, 0.4 * Math.sin(t * 0.7), 0.2); rl.add(o[0] + h, o[1], o[2], RS, 0.4, 0.4 * Math.sin(t * 0.7), 0.2); } }
    }
    wander(rg, lv.sd, 0, cl(Math.round(v.G * 3), 0, 10), t, -14, 15, 3.4, 5.4, C[2] - 2, C[2] + 1.5, RS, true);
    rg.end(); rl.end();
    const lb = lv.lab; ctx.labels.length = 0;
    const a = [[tr(TX.maltase), lb.maltase, lb.maltase], [tr(TX.lactase), lb.lactase, lb.lactase]];
    if (nCh) a.push([tr(TX.starch), lb.starch, lb.starch]); if (nAmy) a.push([tr(TX.amy), lb.amy, lb.amy]); if (nCh && gen > 0) a.push([tr(TX.malt), lb.malt, lb.malt]); if (lac) a.push([tr(TX.lactose), lb.lactose, lb.lactose]); else if (v.G > 0.15) a.push([tr(TX.glc), lb.glc, lb.glc]);
    ctx.lead.set(a).forEach(x => ctx.labels.push(x));
  }

  // ---------- ниво „апикална мембрана“ (етап 3) ----------
  function buildApical(ctx, T) {
    const g = new T.Group(), low = ctx.low, zf = ZP(low), lv = { g, zf, a: 0, b: 0 };
    lv.sglt = S1K.protein(T, ["m/mol/sglt_c.txt", "m/mol/sglt_n.txt"], { hex: COL.sglt, sites: [[0, 0.8, 2.2, COL.glc, 1.0]], fallback: { r: 2.8, h: 6.6, n: 4, lump: 0.2 } }); lv.sglt.position.set(-8, 0, zf); g.add(lv.sglt);
    lv.pept = S1K.protein(T, "m/mol/ab_pept_x.txt", { hex: COL.pept1, sites: [[0, 0.8, 2.2, COL.pep, 1.0]], fallback: { r: 2.6, h: 6.6, n: 4, lump: 0.2 } }); lv.pept.position.set(8.5, 0, zf); g.add(lv.pept);
    lv.na = pool(T, GEO.sph, COL.na, 26, { roughness: 1 }); lv.h = pool(T, GEO.sph, COL.h, 12, { roughness: 1 }); lv.gl = pool(T, GEO.ring, COL.glc, 34); lv.pe = pool(T, GEO.pep, COL.pep, 18); g.add(lv.na, lv.h, lv.gl, lv.pe);
    lv.sd = seeds(90, 31); const z = zf + 3.4;
    lv.lab = { sglt: new T.Vector3(-12.8, 3.3, zf), na: new T.Vector3(-11.6, 8.8, z), glc: new T.Vector3(-4.2, 9.6, z), pept: new T.Vector3(14.8, 4.6, zf), h: new T.Vector3(5, 8.4, z), dip: new T.Vector3(12, 10.2, z) };
    return lv;
  }
  function updApical(ctx, lv, dt) {
    const v = ctx.v, t = ctx.t, z = lv.zf + 3.4, na = lv.na, h = lv.h, gl = lv.gl, pe = lv.pe, sd = lv.sd, o = TMP;
    lv.a += dt * 0.5 * cl(v.Ra / 0.9, 0, 1.3); lv.b += dt * 0.45 * cl(v.Raa / 0.28, 0, 1.3);
    lv.sglt.userData.setSite(0, v.sglt); lv.pept.userData.setSite(0, cl(v.Raa / 0.2, 0.2, 1));
    na.begin(); h.begin(); gl.begin(); pe.begin();
    wander(na, sd, 0, 13, t, -16, 4, 5, 12, z - 4, z, 0.36); wander(na, sd, 14, 2, t, -15, 0, -11, -6, z - 4, z, 0.36);            // Na⁺: много отвън, малко вътре
    wander(gl, sd, 20, cl(Math.round(2 + v.G * 2.2), 2, 22), t, -16, 3, 5, 12, z - 4.5, z, 1.3, true); wander(gl, sd, 44, cl(Math.round(v.Ra * 6), 0, 6), t, -15, 0, -11.5, -6, z - 4, z, 1.3, true);
    wander(h, sd, 52, 6, t, 4, 15, 4.6, 9, z - 4, z, 0.24); wander(pe, sd, 60, cl(Math.round(1 + v.A * 5), 1, 12), t, 3, 16, 6, 12, z - 4.5, z, 1, true); wander(pe, sd, 74, cl(Math.round(v.Raa * 12), 0, 4), t, 3, 15, -11.5, -6, z - 4, z, 1, true);
    if (v.Ra > 0.004) { const u = fr(lv.a), X = -8; // 2 Na⁺ + глюкоза минават заедно
      [[-1.1, 0.36, na, 0], [1.1, 0.36, na, 0], [0, 1.3, gl, 1]].forEach((q, k) => { path(o, [[X + (k - 1) * 3.4, 10.5, z], [X + q[0], 5, z], [X + q[0] * 0.5, 0, z], [X + q[0], -5, z], [X + (k - 1) * 3, -10.5, z]], u); q[2].add(o[0], o[1] + (q[3] ? 0.9 : 0), o[2], q[1], q[3] ? 1.3 : 0, 0, 0); }); }
    if (v.Raa > 0.002) { const u = fr(lv.b), X = 8.5; // H⁺ + дипептид
      path(o, [[X - 2.5, 9.5, z], [X - 0.9, 5, z], [X - 0.4, 0, z], [X - 0.9, -5, z], [X - 2.5, -10, z]], u); h.add(o[0], o[1], o[2], 0.24);
      path(o, [[X + 2.5, 11, z], [X + 0.5, 5.6, z], [X + 0.3, 0.4, z], [X + 0.5, -4.6, z], [X + 2.5, -10, z]], u); pe.add(o[0], o[1], o[2], 1, 0, 0, 1.2); }
    na.end(); h.end(); gl.end(); pe.end();
    const lb = lv.lab; ctx.labels.length = 0;
    ctx.lead.set([["SGLT1", lb.sglt, lb.sglt], ["2 Na⁺", lb.na, lb.na], [tr(TX.glc), lb.glc, lb.glc], ["PepT1", lb.pept, lb.pept], ["H⁺", lb.h, lb.h], [tr(TX.dipep), lb.dip, lb.dip]]).forEach(x => ctx.labels.push(x));
  }

  // ---------- ниво „базолатерална мембрана“ (етап 4): цитозолът е горе, интерстициумът долу ----------
  function buildBaso(ctx, T) {
    const g = new T.Group(), low = ctx.low, zf = ZP(low), lv = { g, zf, a: 0, b: 0 };
    const flip = new T.Group(); flip.rotation.x = Math.PI; g.add(flip);                                  // извънклетъчната страна на белтъците сочи надолу
    lv.glut = S1K.protein(T, ["m/mol/glut1_c.txt", "m/mol/glut1_n.txt"], { hex: COL.glut, sites: [[0, 0.4, -2.1, COL.glc, 1.0]], fallback: { r: 2.6, h: 6.4, n: 4, lump: 0.2 } }); lv.glut.position.set(-8, 0, -zf); flip.add(lv.glut);
    lv.nka = S1K.protein(T, "m/mol/cm_nka_x.txt", { hex: COL.nka, sites: [[0, 0.4, -2.4, COL.na, 1.0]], fallback: { r: 3, h: 9, n: 3, lump: 0.25 } }); lv.nka.position.set(8.5, 0, -zf); flip.add(lv.nka);
    lv.na = pool(T, GEO.sph, COL.na, 24, { roughness: 1 }); lv.k = pool(T, GEO.sph, COL.k, 24, { roughness: 1 }); lv.gl = pool(T, GEO.ring, COL.glc, 30); g.add(lv.na, lv.k, lv.gl);
    lv.sd = seeds(80, 41); const z = zf + 3.6;
    lv.lab = { glut: new T.Vector3(-13.4, 4.6, zf), glc: new T.Vector3(-4.2, -8.6, z), pump: new T.Vector3(15.2, 8.2, zf), na: new T.Vector3(5.2, -8.8, z), k: new T.Vector3(12.6, -6.4, z), cap: new T.Vector3(1.5, -11, zf) };
    return lv;
  }
  function updBaso(ctx, lv, dt) {
    const v = ctx.v, t = ctx.t, z = lv.zf + 3.6, na = lv.na, k = lv.k, gl = lv.gl, sd = lv.sd, o = TMP;
    lv.a += dt * 0.55 * cl(v.Ra / 0.9, 0, 1.3); lv.b += dt * (0.16 + 0.2 * cl(v.Ra / 0.9, 0, 1));
    lv.glut.userData.setSite(0, cl(v.Ra / 0.5, 0.15, 1));
    na.begin(); k.begin(); gl.begin();
    wander(na, sd, 0, 2, t, 0, 15, 6, 11, z - 4, z, 0.36); wander(na, sd, 4, 11, t, -4, 16, -11.5, -5.5, z - 4, z, 0.36);          // Na⁺: малко вътре, много отвън
    wander(k, sd, 20, 11, t, -2, 16, 5.5, 11.5, z - 4, z, 0.46); wander(k, sd, 34, 2, t, 2, 15, -11, -6, z - 4, z, 0.46);          // K⁺: обратно
    wander(gl, sd, 40, cl(Math.round(2 + v.Ra * 9), 2, 12), t, -16, -1, 5.5, 11.5, z - 4.5, z, 1.3, true); wander(gl, sd, 56, cl(Math.round(v.Ra * 6), 0, 6), t, -16, -1, -11.5, -6.5, z - 4, z, 1.3, true);
    if (v.Ra > 0.004) { const u = fr(lv.a), X = -8; path(o, [[X + 2.2, 10.5, z], [X + 0.4, 5, z], [X, 0, z], [X + 0.4, -5, z], [X - 1.6, -11, z]], u); gl.add(o[0], o[1], o[2], 1.3, 1.3, 0, 0); }
    { const u = fr(lv.b), X = 8.5; // първа половина: 3 Na⁺ навън; втора: 2 K⁺ навътре
      if (u < 0.5) for (let j = 0; j < 3; j++) { path(o, [[X + (j - 1) * 2.6, 10.5, z], [X + (j - 1) * 0.9, 5.2, z], [X + (j - 1) * 0.5, 0, z], [X + (j - 1) * 0.9, -5, z], [X + (j - 1) * 2.8, -10.5, z]], u / 0.5); na.add(o[0], o[1], o[2], 0.36); }
      else for (let j = 0; j < 2; j++) { path(o, [[X + (j - 0.5) * 3.4, -10.5, z], [X + (j - 0.5) * 1.3, -5, z], [X + (j - 0.5) * 0.9, 0, z], [X + (j - 0.5) * 1.3, 5.2, z], [X + (j - 0.5) * 3.6, 10.5, z]], (u - 0.5) / 0.5); k.add(o[0], o[1], o[2], 0.46); } }
    na.end(); k.end(); gl.end();
    const lb = lv.lab; ctx.labels.length = 0;
    ctx.lead.set([["GLUT2", lb.glut, lb.glut], [tr(TX.glc), lb.glc, lb.glc], [tr(TX.pump), lb.pump, lb.pump], ["3 Na⁺", lb.na, lb.na], ["2 K⁺", lb.k, lb.k], [tr(TX.tocap), lb.cap, lb.cap]]).forEach(x => ctx.labels.push(x));
  }

  // ---------- ниво „мазнини“ (етап 5) ----------
  function buildFat(ctx, T) {
    const g = new T.Group(), low = ctx.low, zf = ZP(low), lv = { g, zf, ph: 0 }, RD = 15, DC = [-12, 27, -3], rnd = RNG(51);
    const drop = new T.Mesh(new T.SphereGeometry(RD, low ? 36 : 56, low ? 24 : 36), S1K.wet(T, 0xf28b68, { rep: 0.1, bumpScale: 0.1, roughness: 0.34, clearcoat: low ? 0.4 : 0.8 })); drop.position.set(DC[0], DC[1], DC[2]); g.add(drop);
    // реалистичен режим: повърхността е плътно наредени липидни молекули (design/tools/sculpt/lipidtex.py); полюсите на сферата са извън кадъра
    if (REAL()) new T.TextureLoader().load("m/absorb_fat.webp", t => {
      if (ctx.dead) { t.dispose(); return; }
      t.encoding = T.sRGBEncoding; t.wrapS = t.wrapT = T.RepeatWrapping; t.repeat.set(8, 4); t.anisotropy = 4;
      const old = drop.material; drop.material = new T.MeshPhysicalMaterial({ map: t, bumpMap: t, bumpScale: 0.22, roughness: 0.42, metalness: 0, clearcoat: low ? 0 : 0.45, clearcoatRoughness: 0.35, envMapIntensity: 0.7 });
      old.dispose(); drop.quaternion.setFromUnitVectors(new T.Vector3(0, 1, 0), new T.Vector3(1, 1, 0).normalize());
      lv.disp = () => { t.dispose(); };
    });
    const dir = (th, ph) => [Math.sin(ph) * Math.cos(th), -Math.cos(ph), Math.sin(ph) * Math.sin(th)];   // ph = ъгъл от долния полюс
    const NB = low ? 80 : 130; lv.bs = new Float32Array(NB * 5); lv.NB = NB;
    for (let i = 0; i < NB; i++) { const d = dir(-1.2 + rnd() * 2.6, 0.08 + rnd() * 1.25), r = RD + 0.22; lv.bs.set([DC[0] + d[0] * r, DC[1] + d[1] * r, DC[2] + d[2] * r, Math.atan2(d[0], -d[1]), rnd() * 6.3], i * 5); }
    lv.lip = [[0.75, 0.62], [-0.35, 0.95]].map((a, k) => { const d = dir(a[0], a[1]), p = S1K.protein(T, "m/mol/ab_lip_x.txt", { hex: COL.lipase, ry: k * 2.2, fallback: { r: 3, h: 5.8, n: 3, lump: 0.22 } }); p.position.set(DC[0] + d[0] * (RD + 2.6), DC[1] + d[1] * (RD + 2.6), DC[2] + d[2] * (RD + 2.6)); p.rotation.z = Math.atan2(d[0], -d[1]); g.add(p); return p; });
    lv.src = lv.lip.map(p => [p.position.x + 1.8, p.position.y - 2.4, zf + 0.8]);
    const NM = 5; lv.NM = NM; lv.end = []; for (let i = 0; i < NM; i++) lv.end.push([-5 + i * 4.6, 5.2, zf + 0.9 - (i % 2) * 1.6]);
    lv.unit = []; for (let i = 0; i < 12; i++) { const y = 1 - (i + 0.5) / 6, r = Math.sqrt(1 - y * y), a = i * 2.39996; lv.unit.push([Math.cos(a) * r, y, Math.sin(a) * r]); }
    lv.pb = pool(T, GEO.bile, COL.bile, NB + NM * 12, { roughness: 0.6 }); lv.pfa = pool(T, GEO.rod, COL.fat, 70); g.add(lv.pb, lv.pfa);
    lv.sd = seeds(40, 61);
    lv.lab = { drop: new T.Vector3(-17.5, 21.5, zf), bile: new T.Vector3(-3.8, 17.2, zf + 2), lip: new T.Vector3(1.5, 24.5, zf), mic: new T.Vector3(11.5, 10.2, zf + 2), fa: new T.Vector3(13.5, -3.8, zf + 2) };
    lv.anc = { bile: new T.Vector3(2.6, 16.2, zf + 3) };
    return lv;
  }
  function updFat(ctx, lv, dt) {
    const v = ctx.v, t = ctx.t, pb = lv.pb, pf = lv.pfa, bs = lv.bs, o = TMP, U = lv.unit, sd = lv.sd;
    const nLip = v.panc > 0.4 ? 2 : v.panc > 0.02 ? 1 : 0, lum = cl((v.T + v.Fm) / 0.6, 0, 1), nB = Math.round(lv.NB * v.bile), nM = lum > 0.03 && nLip ? Math.round(lv.NM * cl(v.bile * 1.2, 0, 1) * cl(v.Fm * 3 + 0.25, 0, 1)) : 0;
    lv.lip.forEach((p, k) => (p.visible = k < nLip));
    lv.ph += dt * 0.09 * cl(v.Jf / 0.08, 0.15, 1.4);
    pb.begin(); pf.begin();
    for (let i = 0; i < nB; i++) pb.add(bs[i * 5], bs[i * 5 + 1], bs[i * 5 + 2], 1, 0, bs[i * 5 + 4], bs[i * 5 + 3]);
    for (let i = 0; i < nM; i++) { // мицела: жлъчни соли отвън, мастни киселини вътре; пътува от капката до мембраната и се разтоварва
      const u = fr(lv.ph + i / lv.NM), s0 = lv.src[i % Math.max(1, nLip)], e0 = lv.end[i], k = cl(u / 0.72, 0, 1), sc = u > 0.94 ? (1 - u) / 0.06 : Math.min(1, u / 0.08);
      lerp3(o, s0, e0, ez(k)); const cx = o[0], cy = o[1] + 2.2 * Math.sin(k * Math.PI), cz = o[2], rot = t * 0.3 + i;
      for (let j = 0; j < 12; j++) { const a = U[j], ca = Math.cos(rot), sa = Math.sin(rot), ux = a[0] * ca - a[2] * sa, uz = a[0] * sa + a[2] * ca; pb.add(cx + ux * 2.3 * sc, cy + a[1] * 2.3 * sc, cz + uz * 2.3 * sc, sc, 0, rot + j, Math.atan2(ux, a[1])); }
      for (let j = 0; j < 5; j++) { const a = U[j * 2 + 1], w = u < 0.74 ? 0 : cl((u - 0.74 - j * 0.035) / 0.1, 0, 1);    // при мембраната излизат една по една и потъват в нея
        if (w >= 1) continue; pf.add(cx + a[0] * 0.9 * (1 - w) + (j - 2) * 0.9 * w, mix(cy + a[1] * 0.9, -4.5, ez(w)), cz + a[2] * 0.9, sc * (w > 0.8 ? (1 - w) / 0.2 : 1), a[2] * (1 - w), 0, -a[0] * (1 - w)); }
    }
    // свободни мастни киселини до липазата (трупат се, ако няма мицели) и вече всмуканите под мембраната
    const nFree = nLip ? cl(Math.round(2 + v.Fm * 2.5 * (1.15 - v.bile)), 2, 16) : 0;
    for (let j = 0; j < nFree; j++) { const s0 = lv.src[j % nLip], a = j * 4; pf.add(s0[0] + (sd[a] - 0.4) * 7 + 0.5 * Math.sin(t * 0.5 + j), s0[1] - 1 - sd[a + 1] * 6 + 0.5 * Math.sin(t * 0.7 + j * 2), s0[2] + (sd[a + 2] - 0.5) * 3, 1, sd[a + 3] * 3, 0, sd[a] * 3 + t * 0.2); }
    const nIn = cl(Math.round(v.Jf * 60), 0, 7);
    for (let j = 0; j < nIn; j++) { const u = fr(t * 0.12 + j / 7); pf.add(-8 + j * 2.6 + Math.sin(j * 3) * 0.8, mix(-3, -6.6, u), lv.zf + 1.2, u > 0.85 ? (1 - u) / 0.15 : 1, 0.5 * Math.sin(j), 0, 0.4 * Math.cos(j * 2)); }
    pb.end(); pf.end();
    const lb = lv.lab, a = [[tr(TX.drop), lb.drop, lb.drop]]; ctx.labels.length = 0;
    if (nB > 6) a.push([tr(TX.bile), lv.anc.bile, lb.bile]); if (nLip) a.push([tr(TX.lip), lb.lip, lb.lip]); if (nM) a.push([tr(TX.mic), lb.mic, lb.mic]); if (nFree || nIn) a.push([tr(TX.fa), lb.fa, lb.fa]);
    ctx.lead.set(a).forEach(x => ctx.labels.push(x));
  }

  // ---------- ниво „ентероцит“ (етап 6) ----------
  function buildCell(ctx, T) {
    const g = new T.Group(), low = ctx.low, lv = { g }, W = 4.1, HH = 11, rnd = RNG(71);
    const rr = (w, h, r) => { const s = new T.Shape(); s.moveTo(-w + r, -h); s.lineTo(w - r, -h); s.quadraticCurveTo(w, -h, w, -h + r); s.lineTo(w, h - r); s.quadraticCurveTo(w, h, w - r, h); s.lineTo(-w + r, h); s.quadraticCurveTo(-w, h, -w, h - r); s.lineTo(-w, -h + r); s.quadraticCurveTo(-w, -h, -w + r, -h); return s; };
    // срязаната клетка: мембраната е по-тъмен ръб, цитоплазмата е по-светла; съседите са цели, със заоблени ръбове
    const mid = new T.ExtrudeGeometry(rr(W, HH, 1.1), { depth: 5.5, bevelEnabled: false, curveSegments: 8 }); mid.translate(0, 0, -5.5);
    g.add(new T.Mesh(mid, S1K.wet(T, 0xa9667a, { rep: 0.22, bumpScale: 0.03, roughness: 0.6 })));
    const cyt = new T.Mesh(new T.ShapeGeometry(rr(W - 0.24, HH - 0.24, 0.9), 8), S1K.wet(T, COL.cellc, { rep: 0.5, bumpScale: 0.012, roughness: 0.75 })); cyt.position.z = 0.012; cyt.userData.flat = 1; g.add(cyt);
    const nbM = S1K.wet(T, 0xbf8494, { rep: 0.22, bumpScale: 0.035, roughness: 0.55 });
    [-8.45, 8.45].forEach(x => { const ge = new T.ExtrudeGeometry(rr(W - 0.4, HH - 0.4, 0.9), { depth: 5.4, bevelEnabled: true, bevelSize: 0.4, bevelThickness: 0.4, bevelSegments: low ? 2 : 4, curveSegments: 8 }); ge.translate(x, 0, -5.9); g.add(new T.Mesh(ge, nbM)); });
    // микровъси по върха на трите клетки
    const mvn = [], dx = low ? 0.42 : 0.3; for (let c = -1; c <= 1; c++) for (let x = -W + 0.6; x <= W - 0.6; x += dx) for (let z = -5; z <= -0.25 + (c ? -0.4 : 0); z += low ? 0.6 : 0.42) mvn.push(c * 8.45 + x + (rnd() - 0.5) * 0.1, z + (rnd() - 0.5) * 0.1, 1.05 + rnd() * 0.35);
    const mv = new T.InstancedMesh(new T.CylinderGeometry(0.1, 0.11, 1, 6), S1K.wet(T, 0xdba0ad, { rep: 3, bumpScale: 0.01, roughness: 0.5 }), mvn.length / 3), m4 = new T.Matrix4();
    for (let i = 0; i < mvn.length / 3; i++) { m4.makeScale(1, mvn[i * 3 + 2], 1); m4.setPosition(mvn[i * 3], HH + mvn[i * 3 + 2] / 2 - 0.05, mvn[i * 3 + 1]); mv.setMatrixAt(i, m4); } mv.frustumCulled = false; g.add(mv);
    // органели пред среза
    const f0 = g.children.length;
    const nuc = new T.Mesh(GEO.sph, S1K.wet(T, 0x6f5f96, { rep: 0.6, bumpScale: 0.05, roughness: 0.55 })); nuc.scale.set(2.3, 2.7, 0.9); nuc.position.set(-0.2, -5.6, 0.25); g.add(nuc);
    const nl = new T.Mesh(GEO.sph, S1K.mat(T, 0x4a3f6b, { roughness: 0.6 })); nl.scale.setScalar(0.6); nl.position.set(0.3, -5.1, 1.0); g.add(nl);
    const erM = S1K.wet(T, 0xa9749c, { rep: 1.5, bumpScale: 0.02, roughness: 0.5 }); lv.er = [];
    for (let k = 0; k < 5; k++) { const y = 8.6 - k * 1.25, pts = []; for (let j = 0; j <= 6; j++) { const x = -3.1 + j * 1.03; pts.push([x, y + 0.42 * Math.sin(j * 1.6 + k * 1.1), 0.42 + 0.12 * Math.cos(j + k)]); if (j % 2 === 1 && j < 6) lv.er.push([x, y + 0.42 * Math.sin(j * 1.6 + k * 1.1), 0.72]); } g.add(tube(T, pts, 0.2, erM, 26)); }
    const goM = S1K.wet(T, 0x96609a, { rep: 1.5, bumpScale: 0.02, roughness: 0.5 });
    for (let k = 0; k < 4; k++) { const a = new T.Mesh(new T.TorusGeometry(2.6 + k * 0.44, 0.17, 6, low ? 14 : 22, 1.25), goM); a.rotation.z = Math.PI / 2 - 0.62; a.scale.set(1, 1, 2.2); a.position.set(-0.2, -3.2, 0.6); g.add(a); }
    const miM = S1K.wet(T, 0xb5536c, { rep: 1.2, bumpScale: 0.04, roughness: 0.5 });
    [[-2.6, 2.6, 0.5], [2.7, 1.2, 0.4], [-2.5, -9.2, -0.6], [2.4, 3.4, -0.3]].forEach(p => { const m = new T.Mesh(GEO.sph, miM); m.scale.set(1.0, 0.42, 0.42); m.rotation.z = p[2]; m.position.set(p[0], p[1], 0.5); g.add(m); });
    for (let k = f0; k < g.children.length; k++) g.children[k].userData.flat = 1;
    // базална мембрана; капиляр и лактеал, срязани по дължина (вижда се луменът)
    const bm = new T.Mesh(new T.BoxGeometry(26.5, 0.35, 5.5), S1K.mat(T, 0x8a6480, { roughness: 0.8 })); bm.position.set(0, -HH - 0.45, -3.2); g.add(bm);
    const vessel = (x0, x1, y, r, hex) => { const m = new T.Mesh(new T.CylinderGeometry(r, r, x1 - x0, low ? 20 : 32, 1, true, Math.PI / 2, Math.PI), S1K.wet(T, hex, { rep: 0.5, bumpScale: 0.03, roughness: 0.5, side: T.DoubleSide })); m.rotation.z = Math.PI / 2; m.position.set((x0 + x1) / 2, y, -0.3); return m; };
    lv.capY = -15.6; lv.lacY = -18.9;
    g.add(vessel(-13.2, -2.2, lv.capY, 2.7, 0xc7545c), vessel(0.2, 13.2, lv.lacY, 4.6, COL.lymph)); g.children[g.children.length - 1].userData.flat = g.children[g.children.length - 2].userData.flat = 1;
    GEO.rbc = new T.SphereGeometry(1, low ? 12 : 18, low ? 8 : 12); GEO.rbc.scale(2.3, 1.75, 1.5);                              // еритроцит, сплеснат в тесния капиляр
    lv.rbc = pool(T, GEO.rbc, COL.blood, 4, { roughness: 0.45 });
    lv.ch = pool(T, GEO.sph, COL.fat, 44, { roughness: 0.5 }); lv.fa = pool(T, GEO.rod, COL.fat, 12); g.add(lv.rbc, lv.ch, lv.fa);
    const bar = S1K.scale(T, 5, "5 µm", { size: 1.4, th: 0.14 }); bar.position.set(-10.5, -23.6, 1.5); g.add(bar);
    lv.route = [[-0.2, -3.2, 1.1], [2.5, -6.4, 1.1], [3.4, -9.4, 1.1], [3.5, -11.6, 0.9], [4.4, -13.6, 0.4], [5.6, -16.6, -0.3], [9, -18.4, -0.3], [13, -18.8, -0.3]];
    lv.lab = { mv: new T.Vector3(6.4, 13.6, -2), ser: new T.Vector3(-3.1, 6.6, 0.6), golgi: new T.Vector3(-2.6, -2.2, 0.8), chy: new T.Vector3(3.6, -12.2, 1.2), capil: new T.Vector3(-8.5, -17, 0.4), lact: new T.Vector3(9.6, -21.6, 0.4) };
    lv.anc = { ser: new T.Vector3(-7.8, 6.6, 2.6), golgi: new T.Vector3(-8, -1.4, 2.6), chy: new T.Vector3(9.4, -11.4, 2.6), capil: new T.Vector3(-9.5, -19.9, 1.5) };
    lv.zr = -0.6;
    /* Реалистичен режим: срезът е рисунка в стил оцветена електронна микрография (design/tools/sculpt/enterocyte.py);
       плоските органели от примитиви се скриват, частиците минават пред среза. Зареждането се брои от L3 (TextureLoader). */
    if (REAL()) new T.TextureLoader().load("m/absorb_cell.webp", t => {
      if (ctx.dead) { t.dispose(); return; }
      t.encoding = T.sRGBEncoding; t.anisotropy = 4;
      g.children.forEach(o => { if (o.userData.flat) o.visible = false; });
      const pl = new T.Mesh(new T.PlaneGeometry(26.6, 37), new T.MeshPhysicalMaterial({ map: t, alphaTest: 0.5, roughness: 0.62, metalness: 0, clearcoat: low ? 0 : 0.25, clearcoatRoughness: 0.4, envMapIntensity: 0.5 }));
      pl.position.set(0, -5.7, 0.03); g.add(pl);
      const lp = new T.Mesh(new T.BoxGeometry(26.6, 12.7, 5.5), S1K.mat(T, 0xd9b3b8, { roughness: 0.8 })); lp.position.set(0, -17.85, -2.75); g.add(lp);   // тяло на lamina propria зад среза
      lv.zr = 0.5; lv.route.forEach(q => { q[2] = Math.max(q[2], 0.55); });
      lv.disp = () => { t.dispose(); pl.geometry.dispose(); pl.material.dispose(); };
    });
    return lv;
  }
  function updCell(ctx, lv) {
    const v = ctx.v, t = ctx.t, ch = lv.ch, fa = lv.fa, rbc = lv.rbc, o = TMP, er = lv.er;
    ch.begin(); fa.begin(); rbc.begin();
    for (let j = 0; j < 2; j++) { const u = fr(t * 0.05 + j / 2); rbc.add(mix(-12, -3.4, u), lv.capY + 0.1 * Math.sin(t + j), lv.zr, u < 0.1 ? u / 0.1 : u > 0.9 ? (1 - u) / 0.1 : 1, 0, 0, 0.2 * Math.sin(j * 2 + t * 0.3)); }   // еритроцити в капиляра
    const nE = cl(Math.round(v.E * 1.3), 0, er.length);                                              // триглицеридни капки в гладкия ЕР
    for (let j = 0; j < nE; j++) ch.add(er[j][0], er[j][1], er[j][2], 0.32 + 0.05 * Math.sin(t * 1.4 + j));
    const nC = cl(Math.round(v.Jly * 130), 0, 14);                                                   // хиломикрони: Голджи → екзоцитоза → лактеал
    for (let j = 0; j < nC; j++) { const u = fr(t * 0.085 + j / Math.max(1, nC)); path(o, lv.route, u); ch.add(o[0] + 0.3 * Math.sin(j * 2.3), o[1] + 0.3 * Math.cos(j * 1.7 + t * 0.6), o[2], (u < 0.06 ? u / 0.06 : u > 0.95 ? (1 - u) / 0.05 : 1) * 0.42); }
    const nF = cl(Math.round(v.Jf * 75), 0, 9);                                                      // мастни киселини влизат през микровъсите
    for (let j = 0; j < nF; j++) { const u = fr(t * 0.16 + j / 9); fa.add(-3.2 + j * 0.8, mix(14.5, 8.6, u), 0.8, (u > 0.85 ? (1 - u) / 0.15 : 1) * 0.6, 0, 0, 0.3 * Math.sin(j)); }
    ch.end(); fa.end(); rbc.end();
    const lb = lv.lab, an = lv.anc, a = [[tr(TX.mv), lb.mv, lb.mv], [tr(TX.ser), lb.ser, an.ser], [tr(TX.golgi), lb.golgi, an.golgi], [tr(TX.capil), lb.capil, an.capil], [tr(TX.lact), lb.lact, lb.lact]]; ctx.labels.length = 0;
    if (nC) a.push([tr(TX.chy), lb.chy, an.chy]);
    ctx.lead.set(a).forEach(x => ctx.labels.push(x));
  }

  // ---------- сглобяване ----------
  function build(ctx, H) {
    const { G, T } = ctx; H.ctx = ctx; ctx.low = LOW(); ctx.small = H.small; ctx.get = H.get; ctx.wrap = G.cv.parentElement; ctx.si = -1; ctx.t = 0; ctx.v = {}; ctx.labels = [];
    S1K.env(G, { dim: 0.62, exposure: 0.92 });
    geos(T, ctx.low);
    ctx.lead = S1K.leaders(T, 8); G.scene.add(ctx.lead.obj);
    ctx.LV = { villus: buildVillus(ctx, T), carb: buildCarb(ctx, T), apical: buildApical(ctx, T), baso: buildBaso(ctx, T), fat: buildFat(ctx, T), cell: buildCell(ctx, T) };
    for (const k in ctx.LV) { ctx.LV[k].g.visible = false; G.scene.add(ctx.LV[k].g); }
    ctx.memA = patch(ctx, T, []); ctx.memB = patch(ctx, T, HOLES(ZP(ctx.low))); ctx.bar = bar5(T, ctx.low);
    [ctx.memA, ctx.memB, ctx.bar].forEach(o => { o.visible = false; G.scene.add(o); });
  }
  function select(ctx, i) {
    ctx.si = i; for (const k in ctx.LV) ctx.LV[k].g.visible = k === LEVELS[i];
    ctx.memA.visible = i === 1 || i === 4; ctx.memB.visible = i === 2 || i === 3; ctx.bar.visible = i >= 1 && i <= 4; ctx.bar.position.y = i === 1 ? -5.2 : i === 4 ? -6.6 : -8.5;
    const card = ctx.wrap.closest(".stage-card"), lg = card && card.querySelector(".legend");
    if (lg) lg.innerHTML = legend(i).map(r => '<span><i class="' + (r[2] || "dot") + '" style="background:' + r[0] + '"></i>' + r[1] + "</span>").join("");
  }
  const SM = ["Ra", "Raa", "Jf", "Jly", "E", "G", "A", "Fm", "T", "S", "Lc", "lumC", "lumP", "lumF"];
  function update(ctx, i, dt) {
    const S = (ctx.state = ctx.get() || MOCK()), P = S.p || {}, v = ctx.v, e = ctx.si < 0 ? 1 : 1 - Math.exp(-dt * 5);
    for (const k of ["panc", "bile", "lact", "area", "sglt"]) { const x = cl((P[k] == null ? 100 : P[k]) / 100, 0, 1); v[k] = v[k] == null ? x : v[k] + (x - v[k]) * e; }
    for (const k of SM) { const x = +S[k] || 0; v[k] = v[k] == null ? x : v[k] + (x - v[k]) * e; }
    ctx.t += dt;
    if (ctx.si !== i) select(ctx, i);
    const lv = ctx.LV[LEVELS[i]];
    if (i === 0 || i === 6) updVillus(ctx, lv, i); else if (i === 1) updCarb(ctx, lv, dt); else if (i === 2) updApical(ctx, lv, dt); else if (i === 3) updBaso(ctx, lv, dt); else if (i === 4) updFat(ctx, lv, dt); else updCell(ctx, lv);
  }
  function stats(ctx, i) {
    const s = ctx.state; if (!s) return []; const gm = " " + tr(TX.gmin), P = s.p || {};
    if (i === 0) return [[tr(TX.surf), fx(P.area) + " % " + tr(TX.norm)], [tr(TX.inlum), fx((s.lumC || 0) + (s.lumP || 0) + (s.lumF || 0), 1) + " g"]];
    if (i === 1) return [[tr(TX.stl), fx(s.S, 1) + " g"], [tr(TX.lal), fx(s.Lc, 1) + " g"]];
    if (i === 2) return [[tr(TX.fsg), fx(s.Ra, 2) + gm], [tr(TX.fpe), fx(s.Raa, 2) + gm]];
    if (i === 3) return [[tr(TX.tob), fx((s.Ra || 0) + (s.Raa || 0), 2) + gm], [tr(TX.ratio), "3 : 2"]];
    if (i === 4) return [[tr(TX.upt), fx(s.Jf, 2) + gm], [tr(TX.flum), fx(s.lumF, 1) + " g"]];
    if (i === 5) return [[tr(TX.inent), fx(s.E, 1) + " g"], [tr(TX.toly), fx(s.Jly, 2) + gm]];
    return [[tr(TX.absd), fx(s.kcal) + " kcal"], [tr(TX.tocol), fx(s.carbLost, 1) + " % · H₂ " + fx(s.h2) + " ppm"]];
  }
  function dispose(ctx) {
    if (!ctx || ctx.dead) return; ctx.dead = true;
    const sc = ctx.G.scene; if (ctx.LV) for (const k in ctx.LV) if (ctx.LV[k].disp) ctx.LV[k].disp(); S1K.dispose(sc);
    sc.traverse(o => { if (o.isInstancedMesh && o.dispose) o.dispose(); });
    if (sc.environment && sc.environment.dispose && !(sc.environment.userData && sc.environment.userData.shared)) { try { sc.environment.dispose(); } catch (e) { } } sc.environment = null;
    for (const k in GEO) delete GEO[k];
  }
  (window.SEC3D = window.SEC3D || {})[ID] = {
    mount(wrap, get) {
      const H = { get, small: innerWidth <= 700 };
      const frames = foc.map((f, i) => (H.small ? [mobX[i], f[1], f[2], f[3] * mobile[i], f[4], f[5]] : f));
      const first = frames[0], par = wrap.parentNode, next = wrap.nextSibling; wrap.remove();
      const sv = stageViewer(par, {
        id: wrap.id, title: tr(title), intro: tr(intro), h: parseInt(wrap.style.height, 10) || 460, dur: 9,
        cam: { target: first.slice(0, 3), r: first[3], th: first[4], phi: first[5], fov: 38, min: 4, max: 140 },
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
