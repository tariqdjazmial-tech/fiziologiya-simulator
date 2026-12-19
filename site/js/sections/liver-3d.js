/* liver-3d.js — 3D за темата „Черният дроб: кръвоток, жлъчка и синтез“ (SEC3D.liver).
   Пет нива, шест етапа; всички модели вече са в site/m (нищо ново не се добавя):
   • body   — тяло (MakeHuman, m/patient.txt) в стъкло с истински черен дроб (ORG „liver“),
              портална вена, чернодробна артерия, общ жлъчен проток, черво и чернодробни вени;
              при декомпенсация: асцит, колатерали и амоняк към главата (етапи 1 и 6);
   • lobule — шестоъгълно делче: шест портални триади в ъглите, централна вена в средата,
              срещуположни потоци кръв (навътре) и жлъчка (навън), плочи хепатоцити (етап 2);
   • cell   — хепатоцит между синусоида и каналикула: гликогенни гранули, GLUT2 (PDB glut1),
              ядро и митохондрии (етап 3);
   • bili   — пътят на билирубина: албумин (PDB alb_x) в синусоида, OATP, UGT1A1 (PDB enz_all)
              на ЕПР и MRP2 на каналикуларната мембрана (етап 4);
   • synth  — митохондрий с цикъла на уреята (PDB enz_all) и грапав ЕПР, който излива албумин
              и коагулационни фактори (PDB hs_f7) (етап 5).
   3D само чете getState(); не смята физиология. */
(function () {
  const ID = "liver";
  // превключвател „Реалистичен / Опростен“: в опростен режим PDB белтъците не се теглят
  // и остават схематичните тела от prot()
  if (typeof MK !== "undefined" && MK.SWT && MK.SW) {
    if (!MK.SWT.includes(ID)) MK.SWT.push(ID);
    MK.SW[ID] = ["w3liver"];
  }
  const EN = (window.__EN = window.__EN || {}), L = (bg, en) => { if (en) EN[bg] = en; return bg; };
  const tr = s => (window.PHYS_LANG === "en" && EN[s]) || s;
  const fx = (x, d) => (Number.isFinite(x) ? x.toFixed(d || 0) : "—").replace(".", window.PHYS_LANG === "en" ? "." : ",").replace("-", "−");
  const cl = (x, a, b) => Math.min(b, Math.max(a, x)), fr = x => x - Math.floor(x), mix = (a, b, u) => a + (b - a) * u;
  const LOW = () => typeof LOWGPU !== "undefined" && !!LOWGPU;
  const REAL = () => typeof MK === "undefined" || MK.real !== false;
  const RNG = seed => () => (seed = (seed * 1664525 + 1013904223) >>> 0) / 4294967296;
  const css = h => "#" + ("000000" + h.toString(16)).slice(-6);
  const lin = (T, h) => (typeof LIN === "function" ? LIN(T, h) : new T.Color(h).convertSRGBToLinear());
  const PI = Math.PI;
  const COL = { liv: 0xb4707e, pv: 0x1c7ed6, art: 0xc8102e, bile: 0xe8590c, bu: 0xff8a65, bc: 0xd9480f,
    glc: 0x74c0fc, gly: 0x1c7ed6, nh: 0x9c36b5, ur: 0x4dabf7, alb: 0xe08a9c, cell: 0xd8a0ac,
    nuc: 0x6b549e, mito: 0xb07a86, er: 0xc98f9c, memb: 0xc98f9c, sin: 0xcf6f7d, gut: 0xa8726e,
    fib: 0x8e97ad, skin: 0xe8c4cc, asc: 0x5c7cfa, prot: 0x5c7cfa, rbc: 0xc8102e, cv: 0x4dabf7 };

  const STAGES = [
    { badge: "27 %", short: L("Кръвоток", "Blood flow"), t: L("Двойно кръвоснабдяване", "A dual blood supply"),
      d: L("През черния дроб минават 1350 mL/min — четвърт от сърдечния дебит. Порталната вена носи 1050 mL/min обеднена на кислород кръв от цялото черво, артерията — 300 mL/min богата на кислород. Падне ли порталният поток, артерията се разширява и го замества.",
        "The liver receives 1350 mL/min — a quarter of the cardiac output. The portal vein brings 1050 mL/min of oxygen-poor blood from the whole gut, the artery 300 mL/min of oxygen-rich blood. If portal flow falls, the artery dilates and takes over.") },
    { badge: L("6 ъгъла", "6 corners"), short: L("Делче", "Lobule"), t: L("Чернодробното делче", "The hepatic lobule"),
      d: L("Делчето е шестоъгълна призма: в ъглите стоят порталните триади (вена, артерия, жлъчен проток), в средата — централната вена. Кръвта тече навътре по синусоида, а жлъчката — навън по каналикулите между хепатоцитите. Двата потока вървят един срещу друг.",
        "The lobule is a hexagonal prism: the portal triads (vein, artery, bile duct) sit at the corners and the central vein in the middle. Blood flows inwards along the sinusoid while bile flows outwards along the canaliculi between hepatocytes. The two streams run against each other.") },
    { badge: "100 g", short: L("Гликоген", "Glycogen"), t: L("Хепатоцитът и запасът гликоген", "The hepatocyte and its glycogen store"),
      d: L("След хранене порталната кръв носи глюкозата право тук: GLUT2 я пуска вътре, глюкокиназата я задържа и две трети се прибират като гликоген — до 100 g. Между храненията запасът се връща в кръвта, а след 24 часа глад го сменя глюконеогенезата.",
        "After a meal the portal blood brings glucose straight here: GLUT2 lets it in, glucokinase traps it and two thirds are stored as glycogen — up to 100 g. Between meals the store returns to the blood, and after 24 hours of fasting gluconeogenesis takes over.") },
    { badge: "300 µmol", short: L("Билирубин", "Bilirubin"), t: L("Билирубин: от хема до жлъчката", "Bilirubin: from haem to bile"),
      d: L("Остарелите еритроцити дават 300 µmol билирубин на ден. Неконюгираният пътува свързан с албумина; OATP го внася, UGT1A1 добавя две глюкуронови групи, MRP2 изхвърля водноразтворимия продукт в каналикула. Блокира ли се последната стъпка, конюгираният се връща в кръвта.",
        "Ageing red cells yield 300 µmol of bilirubin a day. The unconjugated form travels bound to albumin; OATP carries it in, UGT1A1 adds two glucuronic groups and MRP2 pumps the water-soluble product into the canaliculus. If that last step is blocked, the conjugated form returns to the blood.") },
    { badge: "27 g", short: L("Синтез", "Synthesis"), t: L("Амоняк, урея и синтез", "Ammonia, urea and synthesis"),
      d: L("В митохондрия и цитозола цикълът на уреята свързва два азота с въглероден диоксид: 27 g урея на ден са единственият изход за азота. На грапавия ендоплазмен ретикулум се правят 12–15 g албумин дневно и всички коагулационни фактори освен фактор VIII.",
        "In the mitochondrion and cytosol the urea cycle joins two nitrogens to carbon dioxide: 27 g of urea a day are the body's only outlet for nitrogen. The rough endoplasmic reticulum makes 12–15 g of albumin daily and every clotting factor except factor VIII.") },
    { badge: L("3 белега", "3 signs"), short: L("Клиника", "Clinical"), t: L("Когато черният дроб не смогва", "When the liver cannot keep up"),
      d: L("Трите белега на декомпенсацията: жълтеница (билирубин над 34 µmol/L), асцит (портално налягане над 12 mmHg заедно с нисък албумин) и енцефалопатия (амонякът минава през шънтовете и подува астроцитите). INR расте пръв, албуминът пада последен.",
        "The three signs of decompensation: jaundice (a bilirubin above 34 µmol/L), ascites (a portal pressure above 12 mmHg together with a low albumin) and encephalopathy (ammonia passing through the shunts and swelling the astrocytes). The INR rises first, albumin falls last.") }
  ];
  const LEVELS = ["body", "lobule", "cell", "bili", "synth", "body"];
  const TX = {
    liv: L("черен дроб", "liver"), pv: L("портална вена", "portal vein"), art: L("артерия", "artery"),
    bile: L("жлъчен проток", "bile duct"), gut: L("черво", "gut"), hv: L("чернодробни вени", "hepatic veins"),
    cv: L("централна вена", "central vein"), triad: L("портална триада", "portal triad"),
    sin: L("синусоид", "sinusoid"), can: L("каналикул", "canaliculus"), hep: L("хепатоцити", "hepatocytes"),
    cell: L("хепатоцит", "hepatocyte"), gly: L("гликоген", "glycogen"), glc: L("глюкоза", "glucose"),
    glut: "GLUT2", nuc: L("ядро", "nucleus"), mito: L("митохондрий", "mitochondrion"), er: L("ЕПР", "ER"),
    alb: L("албумин", "albumin"), bu: L("неконюгиран", "unconjugated"), bc: L("конюгиран", "conjugated"),
    oatp: "OATP", ugt: "UGT1A1", mrp: "MRP2", rbc: L("еритроцит", "red cell"),
    nh: L("амоняк", "ammonia"), ur: L("урея", "urea"), cps: L("цикъл на уреята", "urea cycle"),
    f7: L("фактор VII", "factor VII"), asc: L("асцит", "ascites"), coll: L("варици", "varices"),
    head: L("мозък", "brain"), jau: L("жълтеница", "jaundice"), fib: L("фиброза", "fibrosis"),
    sQt: L("Кръвоток", "Blood flow"), sPp: L("Портално налягане", "Portal pressure"),
    sBF: L("Жлъчка", "Bile"), sGLY: L("Гликоген", "Glycogen"), sBG: L("Кръвна захар", "Blood sugar"),
    sBIL: L("Общ билирубин", "Total bilirubin"), sFr: L("Конюгиран дял", "Conjugated fraction"),
    sNH: L("Амоняк", "Ammonia"), sUr: L("Урея", "Urea"), sALB: L("Албумин", "Albumin"),
    sINR: L("INR", "INR"), sDx: L("Картина", "Picture"),
    mm: " mmol/L", um: " µmol/L", gl: " g/L", gr: " g", pc: " %", mmin: " mL/min", mhg: " mmHg",
    gd: L(" g/ден", " g/day"), md: L(" mL/ден", " mL/day"),
    dx: [L("норма", "normal"), L("холестазна жълтеница", "cholestatic jaundice"), L("хемолитична жълтеница", "haemolytic jaundice"),
      L("чернодробна жълтеница", "hepatocellular jaundice"), L("асцит", "ascites"), L("чернодробна недостатъчност", "liver failure")]
  };
  const LEG = [
    [["liv", "liv", "box"], ["pv", "pv"], ["art", "art"], ["bile", "bile"], ["gut", "gut", "box"]],
    [["pv", "pv"], ["art", "art"], ["bile", "bile"], ["cv", "cv", "box"], ["cell", "hep", "box"], ["sin", "sin", "box"]],
    [["cell", "cell", "box"], ["gly", "gly"], ["glc", "glut", "box"], ["nuc", "nuc", "box"], ["mito", "mito", "box"]],
    [["rbc", "rbc", "box"], ["alb", "alb", "box"], ["bu", "bu"], ["bc", "bc"], ["prot", "ugt", "box"], ["bile", "can", "box"]],
    [["nh", "nh"], ["ur", "ur"], ["mito", "mito", "box"], ["er", "er", "box"], ["alb", "alb", "box"], ["prot", "cps", "box"]],
    [["liv", "liv", "box"], ["bc", "jau"], ["asc", "asc", "box"], ["nh", "nh"], ["pv", "coll"]]
  ];
  const legend = i => LEG[i].map(r => [css(COL[r[0]]), tr(TX[r[1]] || r[1]), r[2]]);
  //            x      y    z     r    th    phi
  const foc = [[0, -22, 0, 84, 0.10, 1.40], [0, 0.5, 0, 31, 0.46, 0.95], [0, 0, 0, 29, 0.20, 1.42],
    [0, 0.6, 0, 28, 0.18, 1.32], [0, 0, 0, 27, 0.22, 1.40], [0, -22, 0, 86, 0.10, 1.40]];
  const mobile = [1.14, 1.12, 1.14, 1.14, 1.14, 1.14], mobY = [0, 0, 0, 0, 0, 0];
  const MOCK = () => ({ p: { FUN: 100, OBS: 0, HEM: 100, PROT: 100, GLU: 8 },
    BG: 5.25, GLY: 85, Bu: 11.9, Bc: 3.3, NH: 30, ALB: 42, PTF: 100, t: 0,
    f: 1, R: 1, Pp: 8, sh: 0, feff: 1, Qp: 1050, Qa: 300, Qt: 1350, BIL: 15.2, Bfrac: 21.6,
    urea: 27, BF: 750, E: 0.75, ICG: 1012, INR: 1, ONC: 25, ASC: 0, enc: 0, dx: 0 });

  // ---------- общи помощници ----------
  function pool(T, geo, mat, n) {
    const im = new T.InstancedMesh(geo, mat, n); im.frustumCulled = false;
    const m = new T.Matrix4(), p = new T.Vector3(), s = new T.Vector3(), q = new T.Quaternion();
    let k = 0;
    im.count = 0; im.begin = () => { k = 0; };
    im.add = (x, y, z, sx, sy, sz, quat) => { if (k >= n || !(sx > 0.0005)) return; p.set(x, y, z); s.set(sx, sy == null ? sx : sy, sz == null ? sx : sz); m.compose(p, quat || q, s); im.setMatrixAt(k++, m); };
    im.end = () => { im.count = k; im.instanceMatrix.needsUpdate = true; };
    return im;
  }
  const V3 = (T, x, y, z) => new T.Vector3(x, y, z);
  function LB(ctx, lv, n, ax, ay, az, lx, ly, lz) {
    const T = ctx.T; let e = lv.lab[n];
    if (!e) e = lv.lab[n] = [new T.Vector3(), new T.Vector3()];
    e[0].set(ax, ay, az); e[1].set(lx, ly, lz);
  }
  function cellMat(T, hex, o) {
    o = o || {};
    return new T.MeshPhysicalMaterial({ color: lin(T, hex), roughness: o.rough != null ? o.rough : 0.56, metalness: 0,
      clearcoat: LOW() ? 0 : (o.cc != null ? o.cc : 0.35), clearcoatRoughness: 0.32, transparent: !!o.op, opacity: o.op || 1,
      depthWrite: o.op ? false : true, emissive: lin(T, o.em || 0x000000), emissiveIntensity: o.ei || 0, side: o.side || T.DoubleSide });
  }
  function orgKey(m, e) { const k = "lv" + JSON.stringify([!!e.vc, e.scale, e.tint, e.variation, e.deepen, e.dark]); m.customProgramCacheKey = () => k; return m; }
  function orgLoad(id, opt) {
    opt = opt || {};
    if (!(window.ORG && ORG.load)) return Promise.reject(new Error("no ORG"));
    return ORG.load(id, opt).then(o => { o.traverse(m => { if (m.isMesh && m.material) orgKey(m.material, Object.assign({ vc: !!m.geometry.attributes.color }, opt)); }); return o; });
  }
  // белтък от PDB: повърхността идва с vertexColors, затова material.color носи цвета от легендата;
  // userData.mat сочи истинския материал, за да работи светенето и в реалистичен режим
  function prot(ctx, parent, lv, url, hex, sc, px, py, pz, ny, spin) {
    const T = ctx.T, g = new T.Group();
    g.position.set(px, py, pz); if (ny < 0) g.rotation.x = PI;
    if (spin) g.rotation.y = spin;
    parent.add(g);
    const mat = cellMat(T, hex, { rough: 0.5, cc: 0.3, em: hex, ei: 0.12 });
    const geo = new T.CylinderGeometry(sc * 0.46, sc * 0.56, sc * 1.5, 14, 1);
    const stub = new T.Mesh(geo, mat); g.add(stub);
    lv.D.push(() => { geo.dispose(); mat.dispose(); });
    if (REAL() && typeof MK !== "undefined" && MK.loadMesh) {
      MK.loadMesh(T, url).then(src => {
        if (ctx.dead) return;
        const b = src.clone(); b.computeBoundingBox();
        const d = b.boundingBox.getSize(V3(T, 0, 0, 0)), k = sc * 1.7 / Math.max(d.x, d.y, d.z);
        const c = b.boundingBox.getCenter(V3(T, 0, 0, 0));
        b.translate(-c.x, -c.y, -c.z); b.scale(k, k, k);
        const mm = new T.MeshPhysicalMaterial({ vertexColors: true, color: lin(T, hex), roughness: 0.55, metalness: 0,
          emissive: lin(T, hex), emissiveIntensity: mat.emissiveIntensity,
          clearcoat: LOW() ? 0 : 0.3, clearcoatRoughness: 0.35, envMapIntensity: 0.6 });
        mm.customProgramCacheKey = () => "liv-prot";
        const me = new T.Mesh(b, mm); g.add(me); stub.visible = false;
        g.userData.mat = mm;
        lv.D.push(() => { b.dispose(); mm.dispose(); });
        ctx.dirty = 1;
      }).catch(e => { if (!ctx.dead) console.warn(ID, url, e && e.message); });
    }
    g.userData.mat = mat;
    return g;
  }
  // поток от частици по крива: броят, скоростта и размерът идват от модела
  function flow(T, pts, mat, n, r, closed) {
    const cur = new T.CatmullRomCurve3(pts.map(p => V3(T, p[0], p[1], p[2] || 0)), !!closed, "centripetal");
    const geo = new T.SphereGeometry(1, 8, 6), im = pool(T, geo, mat, n), ph = [], jt = [], rd = RNG(n * 17 + 3);
    for (let i = 0; i < n; i++) { ph.push(i / n + rd() * 0.03); jt.push([rd() - 0.5, rd() - 0.5, rd() - 0.5]); }
    const v = new T.Vector3();
    return { im, geo, cur,
      set(t, cnt, sp, size, jit) {
        im.begin(); const c = cl(cnt, 0, n);
        for (let i = 0; i < n; i++) {
          if (i >= c) break;
          const u = fr(ph[i] + t * sp); cur.getPointAt(u, v);
          const f = Math.min(1, u / 0.07, (1 - u) / 0.07, c - i), j = jit == null ? r * 1.2 : jit;
          im.add(v.x + jt[i][0] * j, v.y + jt[i][1] * j, v.z + jt[i][2] * j, (size || r) * f);
        }
        im.end();
      } };
  }
  function tube(T, pts, rad, hex, op, segs) {
    const cur = new T.CatmullRomCurve3(pts.map(p => V3(T, p[0], p[1], p[2] || 0)), false, "centripetal");
    const g = new T.TubeGeometry(cur, segs || 40, rad, 9, false);
    return new T.Mesh(g, cellMat(T, hex, { op: op, rough: 0.5, cc: 0.25 }));
  }
  function arrow(T, from, to, rad, hex) {
    const g = new T.Group(), a = V3(T, from[0], from[1], from[2] || 0), b = V3(T, to[0], to[1], to[2] || 0);
    const d = b.clone().sub(a), len = d.length(), m = cellMat(T, hex, { em: hex, ei: 0.3, rough: 0.42 });
    const sh = new T.Mesh(new T.CylinderGeometry(rad, rad, Math.max(0.01, len - rad * 4), 10), m);
    const hd = new T.Mesh(new T.ConeGeometry(rad * 2.1, rad * 4, 12), m);
    sh.position.y = (len - rad * 4) / 2; hd.position.y = len - rad * 2; g.add(sh, hd);
    g.position.copy(a); g.quaternion.setFromUnitVectors(V3(T, 0, 1, 0), d.normalize());
    g.userData.mat = m; return g;
  }
  // кубична клетка със заоблени ръбове (суперелипсоид) — не прав паралелепипед
  function roundBox(T, w, h, d, seg, n) {
    const g = new T.BoxGeometry(w, h, d, seg, seg, seg), p = g.attributes.position.array;
    const hx = w / 2, hy = h / 2, hz = d / 2, e = n || 5;
    for (let i = 0; i < p.length; i += 3) {
      const nx = p[i] / hx, ny = p[i + 1] / hy, nz = p[i + 2] / hz;
      const k = Math.pow(Math.pow(Math.abs(nx), e) + Math.pow(Math.abs(ny), e) + Math.pow(Math.abs(nz), e), -1 / e);
      p[i] *= k; p[i + 1] *= k; p[i + 2] *= k;
    }
    g.computeVertexNormals(); return g;
  }
  let _qa = null, _av = null;
  const qa = (T, ax, ay, az, a) => { if (!_qa) { _qa = new T.Quaternion(); _av = new T.Vector3(); } _av.set(ax, ay, az).normalize(); _qa.setFromAxisAngle(_av, a); return _qa; };

  // =========================================================================================
  // НИВО „тяло“ (етапи 1 и 6). Рамка: cm, начало — стерналният ъгъл; +y нагоре, +z напред.
  // Моделът е същият като в другите теми (MakeHuman, CC0); ръцете и краката се отрязват.
  // =========================================================================================
  const BODY_M = [0, 0.545, 0.108];
  const BP = { liv: [-3.4, -17.5, -1.5], gut: [0, -27, -2], head: [0, 20, 1] };
  function torsoOnly(T, g) {   // глава и труп без ръце и крака; aF дава плавно избледняване при срезовете
    const ss = (a, b, x) => { const t = cl((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
    const P = g.attributes.position.array, N = g.attributes.normal && g.attributes.normal.array, n = P.length / 3, I = g.index.array;
    const ok = new Uint8Array(n), fd = new Float32Array(n);
    let seed = 0, ym = -9;
    for (let i = 0; i < n; i++) {
      const x = Math.abs(P[3 * i]), y = P[3 * i + 1], z = P[3 * i + 2];
      const arm = x > 0.17 ? 1 - (1 - ss(0.47, 0.56, y)) * ss(0.17, 0.2, x) : 1;
      const leg = y < 0.27 ? 1 - ss(0.1, 0.31, z) * (1 - ss(0.2, 0.27, y)) : 1;
      fd[i] = arm * leg * ss(-0.05, 0.0, y); ok[i] = fd[i] > 0.002 ? 1 : 0; if (y > ym) { ym = y; seed = i; }
    }
    const par = new Int32Array(n); for (let i = 0; i < n; i++) par[i] = i;
    const find = v => { while (par[v] !== v) { par[v] = par[par[v]]; v = par[v]; } return v; };
    for (let f = 0; f < I.length; f += 3) { const a = I[f], b = I[f + 1], c = I[f + 2]; if (ok[a] && ok[b] && ok[c]) { const ra = find(a); par[find(b)] = ra; par[find(c)] = ra; } }
    const root = find(seed), map = new Int32Array(n).fill(-1), idx = []; let m = 0;
    for (let f = 0; f < I.length; f += 3) { const a = I[f], b = I[f + 1], c = I[f + 2];
      if (!(ok[a] && ok[b] && ok[c]) || find(a) !== root) continue;
      for (const v of [a, b, c]) { if (map[v] < 0) map[v] = m++; idx.push(map[v]); } }
    const out = new T.BufferGeometry(), po = new Float32Array(m * 3), no = new Float32Array(m * 3), fo = new Float32Array(m);
    for (let i = 0; i < n; i++) { const j = map[i]; if (j < 0) continue;
      for (let c = 0; c < 3; c++) { po[3 * j + c] = P[3 * i + c]; if (N) no[3 * j + c] = N[3 * i + c]; } fo[j] = fd[i]; }
    out.setAttribute("position", new T.BufferAttribute(po, 3)); out.setAttribute("normal", new T.BufferAttribute(no, 3));
    out.setAttribute("aF", new T.BufferAttribute(fo, 1)); out.setIndex(idx);
    return out;
  }
  function buildBody(ctx, T) {
    const g = new T.Group(), lv = { g, lab: {}, D: [], ready: false, need: { body: 0, liv: 0 } };
    const done = k => { lv.need[k] = 1; if (lv.need.body && lv.need.liv) lv.ready = true; };
    // кожа: стъкло, за да се вижда черният дроб вътре; цветът ѝ следва жълтеницата
    const skin = cellMat(T, COL.skin, { op: 0.13, rough: 0.72, cc: 0 });
    skin.side = T.FrontSide; skin.depthWrite = false;   // едностранна: наполовина по-малко прозрачни пиксели
    { skin.onBeforeCompile = sh => {
        sh.vertexShader = sh.vertexShader.replace("#include <common>", "#include <common>\nattribute float aF;varying float vF;")
          .replace("#include <begin_vertex>", "#include <begin_vertex>\nvF=aF;");
        sh.fragmentShader = sh.fragmentShader.replace("#include <common>", "#include <common>\nvarying float vF;")
          .replace("#include <dithering_fragment>", "#include <dithering_fragment>\ngl_FragColor.a*=vF;");
      };
      skin.customProgramCacheKey = () => "liver-skin-aF"; }
    lv.skin = skin; lv.D.push(() => skin.dispose());
    if (typeof MK !== "undefined" && MK.loadMesh) {
      MK.loadMesh(T, "m/patient.txt").then(g0 => {
        if (ctx.dead) return;
        const geo = torsoOnly(T, g0).applyMatrix4(new T.Matrix4().makeScale(100, 100, 100)
          .multiply(new T.Matrix4().makeTranslation(-BODY_M[0], -BODY_M[1], -BODY_M[2])));
        geo.computeVertexNormals();
        const me = new T.Mesh(geo, skin); me.renderOrder = 9; g.add(me);
        lv.D.push(() => geo.dispose());
      }).catch(e => { if (!ctx.dead) console.warn(ID, "body", e && e.message); }).then(() => done("body"));
    } else done("body");
    // черен дроб: истинският модел от атласа, иначе кутията на bd_liver
    const oOpt = ctx.real ? {} : { clearcoat: 0, env: 0.3 };
    orgLoad("liver", Object.assign({ tint: [1, 0.9, 0.92], variation: 0.18 }, oOpt)).then(o => {
      if (ctx.dead) { o.userData.dispose(); return; }
      lv.D.push(o.userData.dispose);
      const r = new T.Group(); r.rotation.set(PI / 2, 0, 0.1); r.add(o); r.updateMatrixWorld(true);
      ORG.fit(r, 24);
      const h = new T.Group(); h.add(r); h.position.set(BP.liv[0], BP.liv[1], BP.liv[2]); g.add(h);
      lv.liver = h; lv.livMats = [];
      o.traverse(m => { if (m.isMesh && m.material) lv.livMats.push(m.material); });
    }).catch(e => {
      if (ctx.dead) return;
      if (typeof MK !== "undefined" && MK.loadMesh) {   // резерва: кутията от BodyParts3D
        return MK.loadMesh(T, "m/bd_liver.txt").then(geo => {
          if (ctx.dead) return;
          const me = new T.Mesh(geo, cellMat(T, COL.liv, { rough: 0.7, cc: 0.3, op: 0.9 }));
          const h = new T.Group(); h.add(me); g.add(h); lv.liver = h; lv.livMats = [me.material];
          lv.D.push(() => { geo.dispose(); me.material.dispose(); });
        }).catch(() => { });
      }
      console.warn(ID, "liver", e && e.message);
    }).then(() => done("liv"));
    // черво: примка в долната част на корема (източникът на порталната кръв)
    const gutT = tube(T, [[-6.2, -21.5, -2.6], [-7.4, -27, -0.6], [-5.2, -32.5, 1.0], [0.4, -34.6, 0.2], [6.2, -31.4, -0.8], [7.0, -25.8, 0.4], [4.4, -22.2, 1.0], [2.2, -20.2, -0.4]], 1.25, COL.gut, 0.34, 60);
    gutT.renderOrder = 6; gutT.position.z = -1.6; g.add(gutT); lv.D.push(() => { gutT.geometry.dispose(); gutT.material.dispose(); });
    const duo = tube(T, [[1.0, -24.8, 0.2], [3.2, -25.6, -0.4], [4.4, -23.4, -1.0]], 1.0, COL.gut, 0.42, 22);
    duo.renderOrder = 6; g.add(duo); lv.D.push(() => { duo.geometry.dispose(); duo.material.dispose(); });
    // съдове: портална вена (от червото към хилуса), артерия (от аортата), чернодробни вени (към ДПВ)
    const PVP = [[2.2, -24.5, 0.4], [0.8, -22.4, -0.6], [-1.4, -20.4, -1.4], [-3.0, -18.8, -2.0]];
    const ARP = [[4.2, -23.2, 1.4], [1.6, -21.0, 0.6], [-1.2, -19.4, -0.6], [-2.6, -18.6, -1.4]];
    const HVP = [[-3.4, -16.2, -2.0], [-1.6, -13.6, -4.2], [0.6, -11.5, -5.6]];
    const BDP = [[-3.8, -19.6, -0.6], [-3.0, -22.6, 1.0], [-0.4, -25.0, 1.0], [1.2, -25.2, 0.4]];
    const pvT = tube(T, PVP, 0.82, COL.pv, 0.8, 30), arT = tube(T, ARP, 0.5, COL.art, 0.95, 26);
    const hvT = tube(T, HVP, 0.6, COL.cv, 0.6, 24), bdT = tube(T, BDP, 0.4, COL.bile, 0.9, 24);
    [pvT, arT, hvT, bdT].forEach(m => { m.renderOrder = 7; g.add(m); lv.D.push(() => { m.geometry.dispose(); m.material.dispose(); }); });
    lv.pvT = pvT; lv.bdT = bdT;
    const pvD = tube(T, PVP, 1.35, COL.pv, 0.0, 30); pvD.renderOrder = 7; g.add(pvD); lv.pvD = pvD;
    lv.D.push(() => { pvD.geometry.dispose(); pvD.material.dispose(); });
    // частици по трите пътя
    const mk = (hex, ei) => cellMat(T, hex, { em: hex, ei: ei == null ? 0.26 : ei, rough: 0.4, cc: 0 });
    const pvM = mk(COL.pv), arM = mk(COL.art), bdM = mk(COL.bile), nhM = mk(COL.nh, 0.4);
    lv.mats = [pvM, arM, bdM, nhM];
    lv.fpv = flow(T, PVP, pvM, 26, 0.42); lv.far = flow(T, ARP, arM, 16, 0.3);
    lv.fhv = flow(T, HVP, pvM, 16, 0.36); lv.fbd = flow(T, BDP, bdM, 18, 0.28);
    // етап 6: амоняк по шънта към главата
    lv.fnh = flow(T, [[1.5, -22, -2.4], [3.4, -14, -4], [3.0, -2, -3], [1.2, 12, 0], [0, 18.5, 0.6]], nhM, 22, 0.34);
    [lv.fpv, lv.far, lv.fhv, lv.fbd, lv.fnh].forEach(f => g.add(f.im));
    lv.D.push(() => { [lv.fpv, lv.far, lv.fhv, lv.fbd, lv.fnh].forEach(f => f.geo.dispose()); lv.mats.forEach(m => m.dispose()); });
    // етап 6: асцит (течност в корема) и колатерали (варици по хранопровода)
    const ascG = new T.SphereGeometry(1, 22, 16), ascM = cellMat(T, COL.asc, { op: 0.2, rough: 0.2, cc: 0.5 });
    const asc = new T.Mesh(ascG, ascM); asc.position.set(0, -29.5, 0.4); asc.scale.set(13, 6, 7);
    asc.renderOrder = 8; asc.visible = false; g.add(asc); lv.asc = asc;
    lv.D.push(() => { ascG.dispose(); ascM.dispose(); });
    const CLP = [[1.6, -21, -3], [2.6, -14, -4.6], [2.2, -6, -4.4], [1.4, 1, -3.2]];
    const col = tube(T, CLP, 0.3, COL.pv, 0.85, 26), colD = tube(T, CLP, 0.72, COL.pv, 0.0, 26);
    col.visible = colD.visible = false; g.add(col, colD); lv.coll = col; lv.collD = colD;
    lv.D.push(() => { [col, colD].forEach(m => { m.geometry.dispose(); m.material.dispose(); }); });
    LB(ctx, lv, "liv", BP.liv[0], BP.liv[1] + 3, BP.liv[2] + 4, -21, -11, 0);
    LB(ctx, lv, "pv", 0.8, -22.4, -0.6, 14, -25, 0);
    LB(ctx, lv, "art", 1.6, -21.0, 0.6, 16, -17, 0);
    LB(ctx, lv, "bile", -3.0, -22.6, 1.0, -18, -25, 0);
    LB(ctx, lv, "gut", 0, -35, 0, 4, -44, 0);
    LB(ctx, lv, "hv", 0.6, -11.5, -5.6, 16, -7, 0);
    LB(ctx, lv, "asc", -8, -28, 2, -22, -35, 0);
    LB(ctx, lv, "coll", 2.4, -6, -4.4, 16, -3, 0);
    LB(ctx, lv, "nh", 1.2, 12, 0, 14, 12, 0);
    LB(ctx, lv, "jau", BP.liv[0] - 6, BP.liv[1] - 4, BP.liv[2] + 4, -22, -20, 0);
    return lv;
  }
  function updBody(ctx, lv, i, dt) {
    const T = ctx.T, v = ctx.v, t = ctx.t, last = i === 5;
    const qp = (v.Qp || 1050) / 1050, qa2 = (v.Qa || 300) / 300, bf = (v.BF || 750) / 750;
    lv.fpv.set(t, 8 + 18 * cl(qp, 0, 1.2), 0.055 * cl(qp, 0.25, 1.3), 0.42);
    lv.far.set(t, 6 + 10 * cl(qa2, 0, 1.4), 0.075 * cl(qa2, 0.4, 1.5), 0.3);
    lv.fhv.set(t, 6 + 10 * cl((qp + qa2) / 2, 0, 1.2), 0.05, 0.36);
    lv.fbd.set(t, Math.round(18 * cl(bf, 0, 1)), 0.05 * cl(bf, 0.1, 1.2), 0.28);
    // порталната вена се разширява с налягането: показва се втора, по-широка тръба
    const pp = cl(((v.Pp || 8) - 8) / 12, 0, 1);
    if (lv.pvD) { lv.pvD.material.opacity = 0.55 * pp; lv.pvD.visible = pp > 0.02; }
    if (lv.bdT) lv.bdT.material.opacity = 0.25 + 0.6 * cl(bf, 0, 1);
    // жълтеницата оцветява кожата и самия черен дроб
    const jau = cl(((v.BIL || 15) - 20) / 120, 0, 1);
    lv.skin.color.copy(lin(T, COL.skin)).lerp(lin(T, COL.bu), jau * 0.75);
    lv.skin.opacity = 0.13 + 0.07 * jau;
    if (lv.livMats) { const sick = cl(1 - (v.f == null ? 1 : v.f), 0, 1);
      lv.livMats.forEach(m => { if (m.color) m.color.copy(lin(T, COL.liv)).lerp(lin(T, COL.fib), sick * 0.55); }); }
    // етап 6: асцит, варици, амоняк към главата
    const asc = cl(v.ASC || 0, 0, 1.2), sh = cl(v.sh || 0, 0, 0.8);
    lv.asc.visible = last && asc > 0.05;
    if (lv.asc.visible) { const k = 0.55 + 0.45 * Math.min(1, asc); lv.asc.scale.set(13 * k, 6 * k, 7 * k);
      lv.asc.material.opacity = 0.12 + 0.12 * Math.min(1, asc); }
    const pcol = cl(((v.Pp || 8) - 11) / 9, 0, 1);
    lv.coll.visible = last && (v.Pp || 8) > 11;
    lv.collD.visible = lv.coll.visible && pcol > 0.05;
    if (lv.collD.visible) lv.collD.material.opacity = 0.75 * pcol;
    lv.fnh.im.visible = last && sh > 0.02;
    if (lv.fnh.im.visible) lv.fnh.set(t, 4 + 18 * cl((v.NH || 30) / 150, 0, 1.2), 0.06, 0.34);
    void dt;
  }

  // =========================================================================================
  // НИВО „делче“ (етап 2). 1 единица ≈ 50 µm; делчето е шестоъгълна призма с радиус 10.
  // Кръвта тече от ъглите към центъра, жлъчката — от центъра към ъглите.
  // =========================================================================================
  const RHEX = 10;
  function buildLobule(ctx, T) {
    const g = new T.Group(), lv = { g, lab: {}, D: [], ready: true, tri: [], sins: [], cans: [] };
    const corner = k => [RHEX * 0.94 * Math.cos(k * PI / 3), 0, RHEX * 0.94 * Math.sin(k * PI / 3)];
    // плочи хепатоцити: шест клина около центъра
    const cellM = cellMat(T, COL.cell, { rough: 0.66, cc: 0.18, op: 0.62 });
    const cg = roundBox(T, 1.6, 1.1, 1.6, 5, 4);
    const plate = pool(T, cg, cellM, 420); plate.renderOrder = 1; g.add(plate); lv.plate = plate;
    lv.cellPos = [];
    { const rd = RNG(2024);
      for (let k = 0; k < 6; k++) for (let r = 2.5; r < RHEX - 0.9; r += 1.7) {
        const a0 = k * PI / 3, n = Math.max(1, Math.round(r / 1.7));
        for (let j = 0; j < n; j++) {
          const a = a0 + (j + 0.5) / n * PI / 3;
          for (const y of [-1.5, 0, 1.5]) lv.cellPos.push([r * Math.cos(a) + (rd() - 0.5) * 0.25, y + (rd() - 0.5) * 0.35,
            r * Math.sin(a) + (rd() - 0.5) * 0.25, 0.86 + 0.28 * rd()]);
        }
      } }
    lv.D.push(() => { cg.dispose(); cellM.dispose(); });
    // централна вена
    const cvG = new T.CylinderGeometry(1.4, 1.6, 6.0, 20, 1, true);
    const cvM = cellMat(T, COL.sin, { op: 0.55, rough: 0.5, cc: 0.3 });
    const cv = new T.Mesh(cvG, cvM); cv.position.y = 0; g.add(cv);
    lv.D.push(() => { cvG.dispose(); cvM.dispose(); });
    // шест портални триади: вена, артерия, проток
    const tv = [], ta = [], tb = [];
    const triM = [cellMat(T, COL.pv, { op: 0.7, rough: 0.5 }), cellMat(T, COL.art, { op: 0.75, rough: 0.45 }),
      cellMat(T, COL.bile, { op: 0.8, rough: 0.45 })];
    const tg2 = [new T.CylinderGeometry(0.46, 0.46, 5.0, 12, 1), new T.CylinderGeometry(0.26, 0.26, 5.0, 10, 1),
      new T.CylinderGeometry(0.2, 0.2, 5.0, 10, 1)];
    for (let k = 0; k < 6; k++) {
      const c = corner(k), a = Math.atan2(c[2], c[0]);
      const off = (dx, dz) => [c[0] + dx * Math.cos(a) - dz * Math.sin(a), 0, c[2] + dx * Math.sin(a) + dz * Math.cos(a)];
      [[0.3, 0], [-0.3, 0.52], [-0.3, -0.52]].forEach((o, m) => {
        const p = off(o[0], o[1]), me = new T.Mesh(tg2[m], triM[m]);
        me.position.set(p[0], 0, p[2]); g.add(me); (m === 0 ? tv : m === 1 ? ta : tb).push(me);
      });
    }
    lv.D.push(() => { tg2.forEach(x => x.dispose()); triM.forEach(x => x.dispose()); });
    void tv; void ta; void tb;
    // синусоиди: от всеки ъгъл към центъра (кръв навътре); каналикули: от центъра навън (жлъчка)
    const sinM = cellMat(T, COL.sin, { op: 0.3, rough: 0.6, cc: 0.2 });
    const bldM = cellMat(T, COL.pv, { em: COL.pv, ei: 0.3, rough: 0.4, cc: 0 });
    const bilM = cellMat(T, COL.bile, { em: COL.bile, ei: 0.35, rough: 0.4, cc: 0 });
    lv.mats = [sinM, bldM, bilM];
    for (let k = 0; k < 6; k++) {
      const c = corner(k), y = [-1.1, 1.3][k % 2];
      const pts = [[c[0] * 0.98, y, c[2] * 0.98], [c[0] * 0.6, y * 0.8, c[2] * 0.6], [c[0] * 0.22, y * 0.5, c[2] * 0.22]];
      const t2 = tube(T, pts, 0.5, COL.sin, 0.26, 18); t2.renderOrder = 2; g.add(t2);
      lv.D.push(() => { t2.geometry.dispose(); t2.material.dispose(); });
      lv.sins.push(flow(T, pts, bldM, 10, 0.26));
      const cp = [[c[0] * 0.26, y + 1.0, c[2] * 0.26], [c[0] * 0.62, y + 1.1, c[2] * 0.62], [c[0] * 0.99, y + 1.2, c[2] * 0.99]];
      lv.cans.push(flow(T, cp, bilM, 8, 0.17));
    }
    lv.sins.forEach(f => g.add(f.im)); lv.cans.forEach(f => g.add(f.im));
    lv.D.push(() => { lv.sins.concat(lv.cans).forEach(f => f.geo.dispose()); lv.mats.forEach(m => m.dispose()); });
    // фиброзни прегради (появяват се при цироза)
    const fibG = new T.BoxGeometry(0.45, 5.4, 2.0), fibM = cellMat(T, COL.fib, { op: 0.55, rough: 0.8, cc: 0 });
    const fib = pool(T, fibG, fibM, 36); fib.renderOrder = 3; g.add(fib); lv.fib = fib;
    lv.fibPos = [];
    for (let k = 0; k < 6; k++) { const a = (k + 0.5) * PI / 3;
      for (let r = 4; r < RHEX; r += 2.6) lv.fibPos.push([r * Math.cos(a), 0, r * Math.sin(a), a]); }
    lv.D.push(() => { fibG.dispose(); fibM.dispose(); });
    const c0 = corner(0);
    LB(ctx, lv, "triad", c0[0], 3.6, c0[2], 15, 9, 0);
    LB(ctx, lv, "cv", 0, 4.2, 0, 1, 11, 0);
    LB(ctx, lv, "sin", c0[0] * 0.6, -1.1, c0[2] * 0.6, 14, -6, 0);
    LB(ctx, lv, "can", corner(1)[0] * 0.7, 2.3, corner(1)[2] * 0.7, -6, 10, 0);
    LB(ctx, lv, "hep", corner(3)[0] * 0.65, 0.6, corner(3)[2] * 0.65, -16, 0, 0);
    LB(ctx, lv, "fib", corner(4)[0] * 0.8, 0, corner(4)[2] * 0.8, -14, -8, 0);
    return lv;
  }
  function updLobule(ctx, lv, i, dt) {
    const T = ctx.T, v = ctx.v, t = ctx.t, f = cl(v.f == null ? 1 : v.f, 0.05, 1);
    const n = Math.round(lv.cellPos.length * (0.35 + 0.65 * f) * (ctx.low ? 0.6 : 1));
    lv.plate.begin();
    for (let j = 0; j < n; j++) { const p = lv.cellPos[j];
      lv.plate.add(p[0], p[1] + 0.05 * Math.sin(t * 0.8 + j), p[2], p[3]); }
    lv.plate.end();
    const qp = cl((v.Qp || 1050) / 1050, 0.2, 1.3), bf = cl((v.BF || 750) / 750, 0, 1.2);
    lv.sins.forEach((s, k) => s.set(t + k * 0.11, 4 + 6 * qp, 0.10 * qp, 0.26));
    lv.cans.forEach((s, k) => s.set(t + k * 0.09, Math.round(8 * bf), 0.085 * Math.max(0.08, bf), 0.17));
    // фиброза: прегради между клиновете, когато функцията падне
    const sick = cl(1 - f, 0, 1), nf = Math.round(lv.fibPos.length * sick);
    lv.fib.begin();
    for (let j = 0; j < nf; j++) { const p = lv.fibPos[j];
      lv.fib.add(p[0], 0, p[2], 1, 1, 1, qa(T, 0, 1, 0, -p[3])); }
    lv.fib.end();
    void dt; void i;
  }

  // =========================================================================================
  // НИВО „хепатоцит“ (етап 3). 1 единица ≈ 1 µm. Синусоидът е горе (+y), каналикулът — долу (−y).
  // =========================================================================================
  function buildCell(ctx, T) {
    const g = new T.Group(), lv = { g, lab: {}, D: [], ready: true };
    // клетката
    const cyG = roundBox(T, 14, 10, 10, 10, 5), cyM = cellMat(T, COL.cell, { rough: 0.6, cc: 0.2, op: 0.34 });
    const cy = new T.Mesh(cyG, cyM); cy.material.depthWrite = false; cy.renderOrder = 1; g.add(cy);
    lv.D.push(() => { cyG.dispose(); cyM.dispose(); });
    // синусоид отгоре (с прекъснат ендотел) и каналикул отдолу
    const sG = new T.CylinderGeometry(2.1, 2.1, 16, 20, 1, true), sM = cellMat(T, COL.sin, { op: 0.3, rough: 0.55 });
    const sin = new T.Mesh(sG, sM); sin.rotation.z = PI / 2; sin.position.y = 6.9; g.add(sin);
    const kG = new T.CylinderGeometry(0.55, 0.55, 15, 14, 1), kM = cellMat(T, COL.bile, { op: 0.6, rough: 0.45 });
    const can = new T.Mesh(kG, kM); can.rotation.z = PI / 2; can.position.y = -5.6; g.add(can);
    lv.D.push(() => { sG.dispose(); sM.dispose(); kG.dispose(); kM.dispose(); });
    // ядро и митохондрии
    const nuG = new T.SphereGeometry(2.4, 20, 16), nuM = cellMat(T, COL.nuc, { rough: 0.55, cc: 0.2, op: 0.66 });
    const nu = new T.Mesh(nuG, nuM); nu.position.set(-3.6, -0.4, -0.8); nu.renderOrder = 2; g.add(nu);
    const miG = new T.SphereGeometry(1, 14, 10), miM = cellMat(T, COL.mito, { rough: 0.72, cc: 0.1, op: 0.8 });
    [[3.6, 1.2, 1.4, 0.5], [4.8, -2.2, -1.8, -0.7], [0.4, -2.8, 2.0, 0.2]].forEach(q => {
      const m = new T.Mesh(miG, miM); m.position.set(q[0], q[1], q[2]); m.scale.set(1.8, 0.7, 0.7);
      m.rotation.z = q[3]; m.renderOrder = 2; g.add(m);
    });
    lv.D.push(() => { nuG.dispose(); nuM.dispose(); miG.dispose(); miM.dispose(); });
    // GLUT2 на синусоидалната мембрана (PDB glut1) и MRP2 на каналикуларната
    lv.glut = [prot(ctx, g, lv, "m/mol/glut1_c.txt", COL.glc, 1.6, -2.2, 4.9, 1.0, 1, 0.3),
      prot(ctx, g, lv, "m/mol/glut1_n.txt", COL.glc, 1.6, 2.6, 4.9, -0.8, 1, 1.7)];
    // гликогенни гранули (розетки) — броят следва GLY
    const glG = new T.SphereGeometry(1, 8, 6), glM = cellMat(T, COL.gly, { em: COL.gly, ei: 0.2, rough: 0.5, cc: 0.1 });
    lv.gly = pool(T, glG, glM, 260); lv.gly.renderOrder = 3; g.add(lv.gly);
    lv.glyPos = new Float32Array(260 * 3);
    { const rd = RNG(777);
      for (let j = 0; j < 260; j++) { let x, y, z;
        do { x = (rd() - 0.5) * 12.4; y = (rd() - 0.5) * 8.4; z = (rd() - 0.5) * 8.4; }
        while (Math.hypot(x + 3.6, y + 0.4, z + 0.8) < 2.9);
        lv.glyPos[3 * j] = x; lv.glyPos[3 * j + 1] = y; lv.glyPos[3 * j + 2] = z; } }
    lv.D.push(() => { glG.dispose(); glM.dispose(); });
    // глюкоза в синусоида и през мембраната
    const gcM = cellMat(T, COL.glc, { em: COL.glc, ei: 0.32, rough: 0.4, cc: 0 });
    lv.fin = flow(T, [[-8, 6.9, 0], [0, 6.9, 0], [8, 6.9, 0]], gcM, 22, 0.3);
    lv.fdn = flow(T, [[-2.2, 6.2, 1.0], [-2.2, 3.6, 1.0], [-2.0, 1.4, 1.0]], gcM, 7, 0.26);
    lv.fup = flow(T, [[2.6, 1.4, -0.8], [2.6, 3.6, -0.8], [2.6, 6.2, -0.8]], gcM, 7, 0.26);
    g.add(lv.fin.im, lv.fdn.im, lv.fup.im);
    lv.D.push(() => { [lv.fin, lv.fdn, lv.fup].forEach(f => f.geo.dispose()); gcM.dispose(); });
    LB(ctx, lv, "cell", 0, -3.4, 4.6, -14, -8, 0);
    LB(ctx, lv, "sin", -6.5, 6.9, 1.4, -15, 11, 0);
    LB(ctx, lv, "can", 5.4, -5.6, 0.6, 15, -9, 0);
    LB(ctx, lv, "gly", 5.0, 3.2, 2.6, 15, 6, 0);
    LB(ctx, lv, "glc", -1.0, 8.2, 1.4, -4, 12, 0);
    LB(ctx, lv, "glut", -2.2, 5.4, 1.0, -15, 4, 0);
    LB(ctx, lv, "nuc", -3.6, -0.4, 2.2, -15, -1, 0);
    LB(ctx, lv, "mito", 4.8, -2.2, -1.8, 14, -3, 0);
    return lv;
  }
  function updCell(ctx, lv, i, dt) {
    const v = ctx.v, t = ctx.t, P = v.p || {};
    const gly = cl((v.GLY == null ? 85 : v.GLY) / 110, 0, 1);
    const n = Math.round(260 * gly);
    lv.gly.begin();
    for (let j = 0; j < n; j++) { const o = 3 * j;
      lv.gly.add(lv.glyPos[o], lv.glyPos[o + 1] + 0.05 * Math.sin(t * 0.9 + j), lv.glyPos[o + 2], 0.24 + 0.06 * Math.sin(t + j)); }
    lv.gly.end();
    const glu = cl((P.GLU == null ? 8 : P.GLU) / 40, 0, 1.5), bg = v.BG == null ? 5.25 : v.BG;
    lv.fin.set(t, 8 + 14 * cl(bg / 5.25, 0.4, 1.5), 0.08 + 0.05 * glu, 0.3);
    // след хранене глюкозата влиза, между храненията излиза
    const into = cl((glu - 0.3) * 1.6, 0, 1), outof = 1 - into;
    lv.fdn.set(t, Math.round(7 * into), 0.16, 0.26);
    lv.fup.set(t, Math.round(7 * outof), 0.16, 0.26);
    lv.glut.forEach((p, k) => { p.rotation.y = (k ? 1.7 : 0.3) + t * 0.25 * (k ? -1 : 1);
      if (p.userData.mat) p.userData.mat.emissiveIntensity = 0.1 + 0.3 * Math.max(into, outof); });
    void dt; void i;
  }

  // =========================================================================================
  // НИВО „билирубин“ (етап 4). 1 единица ≈ 0,4 µm. Горе синусоидът с албумина, долу каналикулът.
  // =========================================================================================
  function buildBili(ctx, T) {
    const g = new T.Group(), lv = { g, lab: {}, D: [], ready: true };
    // мембраната на хепатоцита: синусоидална горе, каналикуларна долу
    // двуслоен: две редици глави и по-тъмна опашкова сърцевина между тях
    const mg = new T.BoxGeometry(16, 0.34, 7), cg2 = new T.BoxGeometry(15.9, 0.42, 6.95);
    const mm1 = cellMat(T, COL.memb, { rough: 0.45, cc: 0.4, op: 0.95 });
    const cm2 = cellMat(T, 0x8a6a72, { rough: 0.9, cc: 0, op: 0.95 });
    [4.6, -4.6].forEach(y => {
      const a = new T.Mesh(mg, mm1), b = new T.Mesh(mg, mm1), c = new T.Mesh(cg2, cm2);
      a.position.y = y + 0.38; b.position.y = y - 0.38; c.position.y = y; g.add(a, b, c);
    });
    const cyG = roundBox(T, 15.8, 8.6, 6.9, 8, 5), cyM = cellMat(T, COL.cell, { rough: 0.62, cc: 0.18, op: 0.26 });
    const cy = new T.Mesh(cyG, cyM); cy.material.depthWrite = false; cy.renderOrder = 1; g.add(cy);
    lv.D.push(() => { mg.dispose(); cg2.dispose(); mm1.dispose(); cm2.dispose(); cyG.dispose(); cyM.dispose(); });
    // еритроцит и макрофаг горе вляво — източникът на хема
    const rbG = new T.SphereGeometry(1.5, 18, 14), rbM = cellMat(T, COL.rbc, { rough: 0.5, cc: 0.3, op: 0.9 });
    const rb = new T.Mesh(rbG, rbM); rb.scale.set(1, 0.42, 1); rb.position.set(-6.4, 7.4, 0.6); g.add(rb);
    lv.D.push(() => { rbG.dispose(); rbM.dispose(); });
    // албуминът носи неконюгирания билирубин (PDB alb_x)
    lv.alb = [prot(ctx, g, lv, "m/mol/alb_x.txt", COL.alb, 1.6, -2.6, 7.2, 1.2, 1, 0.4),
      prot(ctx, g, lv, "m/mol/alb_x.txt", COL.alb, 1.6, 2.2, 7.6, -1.0, 1, 2.2)];
    // OATP (внася), UGT1A1 на ЕПР (конюгира), MRP2 (изхвърля в каналикула)
    lv.oatp = prot(ctx, g, lv, "m/mol/glut1_c.txt", COL.bu, 1.5, -4.4, 4.6, 0.8, 1, 0.6);
    lv.ugt = prot(ctx, g, lv, "m/mol/enz_all.txt", COL.prot, 1.7, 1.0, 0.4, 0.6, 1, 1.1);
    lv.mrp = prot(ctx, g, lv, "m/mol/glut1_n.txt", COL.bc, 1.5, 4.2, -4.6, 0.6, 1, 1.9);
    // ЕПР под UGT1A1
    const erG = new T.TorusGeometry(2.9, 0.3, 8, 28), erM = cellMat(T, COL.er, { op: 0.5, rough: 0.6, cc: 0.2 });
    const er = new T.Mesh(erG, erM); er.position.set(1.0, 0.4, 0.4); er.rotation.x = 1.1; g.add(er);
    lv.D.push(() => { erG.dispose(); erM.dispose(); });
    // каналикулът
    const kG = new T.CylinderGeometry(0.95, 0.95, 15, 16, 1), kM = cellMat(T, COL.bile, { op: 0.5, rough: 0.45 });
    const can = new T.Mesh(kG, kM); can.rotation.z = PI / 2; can.position.set(0, -6.6, 2.1); g.add(can);
    lv.can = can; lv.D.push(() => { kG.dispose(); kM.dispose(); });
    // запушване: преграда в каналикула
    const blG = new T.CylinderGeometry(1.0, 1.0, 0.6, 14, 1), blM = cellMat(T, COL.bc, { rough: 0.6, cc: 0.2 });
    const blk = new T.Mesh(blG, blM); blk.rotation.z = PI / 2; blk.position.set(6.4, -6.6, 2.1); blk.visible = false;
    g.add(blk); lv.blk = blk; lv.D.push(() => { blG.dispose(); blM.dispose(); });
    // частици: неконюгиран (горе), вътре в клетката, конюгиран (долу) и връщане в кръвта
    const buM = cellMat(T, COL.bu, { em: COL.bu, ei: 0.34, rough: 0.4, cc: 0 });
    const bcM = cellMat(T, COL.bc, { em: COL.bc, ei: 0.34, rough: 0.4, cc: 0 });
    lv.mats = [buM, bcM];
    lv.fTop = flow(T, [[-8, 7.0, 0], [-2, 7.2, 0.4], [4, 7.0, -0.3], [8, 7.2, 0]], buM, 20, 0.26);
    lv.fIn = flow(T, [[-4.4, 4.2, 0.8], [-3.0, 2.0, 0.6], [0.4, 0.8, 0.5]], buM, 8, 0.22);
    lv.fOut = flow(T, [[1.6, 0.0, 0.3], [3.4, -2.4, 0.4], [4.2, -4.2, 0.6]], bcM, 8, 0.22);
    lv.fCan = flow(T, [[-7, -6.6, 2.1], [0, -6.6, 2.1], [7, -6.6, 2.1]], bcM, 16, 0.24);
    lv.fBack = flow(T, [[4.2, -4.6, 0.8], [2.6, 0.6, 1.4], [0.6, 5.2, 1.2], [-1.0, 7.4, 0.8]], bcM, 12, 0.22);
    [lv.fTop, lv.fIn, lv.fOut, lv.fCan, lv.fBack].forEach(f => g.add(f.im));
    lv.D.push(() => { [lv.fTop, lv.fIn, lv.fOut, lv.fCan, lv.fBack].forEach(f => f.geo.dispose()); lv.mats.forEach(m => m.dispose()); });
    LB(ctx, lv, "rbc", -6.4, 7.4, 1.6, -13, 10, 0);
    LB(ctx, lv, "alb", -2.6, 8.0, 1.2, -2, 10.6, 0);
    LB(ctx, lv, "bu", 5.0, 7.6, 0.6, 14, 11, 0);
    LB(ctx, lv, "oatp", -4.4, 5.2, 0.8, -16, 4, 0);
    LB(ctx, lv, "ugt", 1.0, 1.6, 0.6, 13, 2, 0);
    LB(ctx, lv, "mrp", 4.2, -4.0, 0.6, 15, -3, 0);
    LB(ctx, lv, "can", -3.0, -6.6, 2.6, -13, -9, 0);
    LB(ctx, lv, "bc", 1.0, -7.8, 2.4, 4, -10.6, 0);
    return lv;
  }
  function updBili(ctx, lv, i, dt) {
    const v = ctx.v, t = ctx.t, P = v.p || {};
    const hem = cl((P.HEM == null ? 100 : P.HEM) / 100, 0.4, 6), obs = cl((P.OBS || 0) / 100, 0, 1);
    const bu = v.Bu == null ? 11.9 : v.Bu, bc = v.Bc == null ? 3.3 : v.Bc, f = cl(v.f == null ? 1 : v.f, 0.05, 1);
    lv.fTop.set(t, 6 + 14 * cl(bu / 24, 0.3, 1.4), 0.07, 0.26);
    lv.fIn.set(t, Math.round(8 * cl(hem * f, 0.2, 1.2)), 0.19, 0.22);
    lv.fOut.set(t, Math.round(8 * cl(hem * f, 0.2, 1.2)), 0.19, 0.22);
    lv.fCan.set(t, Math.round(16 * (1 - obs) * f), 0.08 * Math.max(0.1, 1 - obs), 0.22);
    // при запушване конюгираният се връща в кръвта
    lv.fBack.im.visible = obs > 0.1 || bc > 12;
    if (lv.fBack.im.visible) lv.fBack.set(t, Math.round(12 * cl(bc / 60, 0.1, 1)), 0.09, 0.22);
    lv.blk.visible = obs > 0.1;
    if (lv.blk.visible) lv.blk.scale.set(1, Math.min(1.6, 0.4 + 1.2 * obs), 1);
    if (lv.can.material) lv.can.material.opacity = 0.2 + 0.4 * (1 - obs);
    if (lv.ugt.userData.mat) lv.ugt.userData.mat.emissiveIntensity = 0.08 + 0.4 * f;
    if (lv.mrp.userData.mat) lv.mrp.userData.mat.emissiveIntensity = 0.08 + 0.4 * (1 - obs) * f;
    lv.alb.forEach((p, k) => { p.rotation.y = (k ? 2.2 : 0.4) + t * 0.2 * (k ? -1 : 1); });
    void dt; void i;
  }

  // =========================================================================================
  // НИВО „синтез“ (етап 5). Митохондрий с цикъла на уреята и грапав ЕПР с албумин и фактор VII.
  // =========================================================================================
  function buildSynth(ctx, T) {
    const g = new T.Group(), lv = { g, lab: {}, D: [], ready: true };
    // очертанието на хепатоцита: всичко останало стои вътре в него
    const ceG = roundBox(T, 25, 13.4, 11, 8, 5), ceM = cellMat(T, COL.cell, { rough: 0.62, cc: 0.16, op: 0.17 });
    const ce = new T.Mesh(ceG, ceM); ce.material.depthWrite = false; ce.renderOrder = 1; g.add(ce);
    lv.D.push(() => { ceG.dispose(); ceM.dispose(); });
    // митохондрий: външна обвивка и кристи
    const moG = new T.SphereGeometry(1, 26, 18), moM = cellMat(T, COL.mito, { op: 0.42, rough: 0.6, cc: 0.25 });
    const mo = new T.Mesh(moG, moM); mo.scale.set(5.2, 3.0, 3.0); mo.position.set(-5.2, 0.6, 0);
    mo.material.depthWrite = false; mo.renderOrder = 1; g.add(mo);
    const crG = new T.TorusGeometry(1.9, 0.22, 7, 20, PI * 1.3), crM = cellMat(T, COL.er, { op: 0.75, rough: 0.6, cc: 0.2 });
    for (let k = 0; k < 5; k++) {
      const c = new T.Mesh(crG, crM); c.position.set(-8.2 + k * 1.6, 0.6, 0); c.rotation.set(0, 0.4 * k, PI / 2);
      c.renderOrder = 2; g.add(c);
    }
    lv.D.push(() => { moG.dispose(); moM.dispose(); crG.dispose(); crM.dispose(); });
    // ензимите на цикъла (CPS1 и OTC ≈ enz_all)
    lv.cps = [prot(ctx, g, lv, "m/mol/enz_all.txt", COL.prot, 1.7, -6.4, 0.8, 0.8, 1, 0.5),
      prot(ctx, g, lv, "m/mol/enz_all.txt", COL.prot, 1.5, -3.8, 0.2, -0.9, 1, 2.0)];
    // грапав ЕПР: два листа с рибозоми
    const shG = new T.BoxGeometry(7.4, 0.3, 5.4), shM = cellMat(T, COL.er, { op: 0.5, rough: 0.62, cc: 0.2 });
    [[5.2, 2.6, 0, 0.06], [5.2, -2.2, 0.4, -0.05]].forEach(q => {
      const s = new T.Mesh(shG, shM); s.position.set(q[0], q[1], q[2]); s.rotation.z = q[3]; s.renderOrder = 2; g.add(s);
    });
    const riG = new T.SphereGeometry(0.22, 8, 6), riM = cellMat(T, COL.nuc, { rough: 0.6, cc: 0.1 });
    const rib = pool(T, riG, riM, 90); g.add(rib); lv.rib = rib;
    lv.ribPos = [];
    { const rd = RNG(5150);
      for (let j = 0; j < 90; j++) { const sh2 = j % 2 ? -1.8 : 2.4;
        lv.ribPos.push([5.2 + (rd() - 0.5) * 7.0, sh2 + 0.3 * (rd() > 0.5 ? 1 : -1), (rd() - 0.5) * 5.0]); } }
    lv.D.push(() => { shG.dispose(); shM.dispose(); riG.dispose(); riM.dispose(); });
    // готовите белтъци: албумин и фактор VII
    lv.albP = prot(ctx, g, lv, "m/mol/alb_x.txt", COL.alb, 1.5, 9.2, 4.8, 0.6, 1, 0.8);
    lv.f7P = prot(ctx, g, lv, "m/mol/hs_f7.txt", COL.ur, 1.4, 9.4, -4.6, 0.4, 1, 2.3);
    // частици: амоняк навътре, урея навън, албумин навън
    const nhM = cellMat(T, COL.nh, { em: COL.nh, ei: 0.4, rough: 0.4, cc: 0 });
    const urM = cellMat(T, COL.ur, { em: COL.ur, ei: 0.34, rough: 0.4, cc: 0 });
    const alM = cellMat(T, COL.alb, { em: COL.alb, ei: 0.3, rough: 0.42, cc: 0 });
    lv.mats = [nhM, urM, alM];
    lv.fNH = flow(T, [[-11.6, 5.4, 1.2], [-9.2, 2.6, 0.8], [-6.6, 1.0, 0.6]], nhM, 12, 0.24);
    lv.fUR = flow(T, [[-3.4, -0.4, -2.6], [0.4, -3.4, -3.4], [4.6, -5.2, -3.6], [9.6, -5.8, -3.4], [13.5, -6.0, -3.0]], urM, 14, 0.24);
    lv.fSH = flow(T, [[-13.5, 8.2, -1.4], [-4.0, 8.6, -1.2], [4.0, 8.6, -1.0], [13.5, 8.2, -0.8]], nhM, 14, 0.24);
    lv.fAL = flow(T, [[6.4, 3.6, 0.8], [9.8, 5.4, 0.6], [13.4, 6.2, 0.4]], alM, 10, 0.24);
    [lv.fNH, lv.fUR, lv.fSH, lv.fAL].forEach(f => g.add(f.im));
    lv.D.push(() => { [lv.fNH, lv.fUR, lv.fSH, lv.fAL].forEach(f => f.geo.dispose()); lv.mats.forEach(m => m.dispose()); });
    LB(ctx, lv, "mito", -5.2, 4.2, 0, -15, 8, 0);
    LB(ctx, lv, "cps", -6.4, 1.8, 0.8, -16, 1, 0);
    LB(ctx, lv, "nh", -10.4, 4.8, 1.2, -15, 9.5, 0);
    LB(ctx, lv, "ur", 6.6, -5.4, -3.4, 11, -9, 0);
    LB(ctx, lv, "er", 5.2, 3.6, 1.2, 1, 11, 0);
    LB(ctx, lv, "alb", 9.2, 6.2, 0.6, 16, 9, 0);
    LB(ctx, lv, "f7", 9.4, -3.6, 0.4, 16, -3, 0);
    return lv;
  }
  function updSynth(ctx, lv, i, dt) {
    const v = ctx.v, t = ctx.t;
    const f = cl(v.f == null ? 1 : v.f, 0.05, 1), sh = cl(v.sh || 0, 0, 0.8);
    const ur = cl((v.urea == null ? 27 : v.urea) / 27, 0, 2.6), nh = cl((v.NH == null ? 30 : v.NH) / 30, 0.3, 6);
    const alb = cl((v.ALB == null ? 42 : v.ALB) / 42, 0.2, 1.1);
    lv.rib.begin();
    const n = Math.round(90 * (0.3 + 0.7 * f));
    for (let j = 0; j < n; j++) { const p = lv.ribPos[j]; lv.rib.add(p[0], p[1], p[2], 1); }
    lv.rib.end();
    lv.fNH.set(t, Math.round(12 * cl(nh * (1 - sh), 0.1, 1.3)), 0.2, 0.24);
    lv.fUR.set(t, Math.round(14 * cl(ur, 0, 1.2)), 0.11 * Math.max(0.1, ur), 0.24);
    lv.fSH.im.visible = sh > 0.02;
    if (lv.fSH.im.visible) lv.fSH.set(t, Math.round(14 * cl(sh / 0.6, 0, 1.2)), 0.09, 0.24);
    lv.fAL.set(t, Math.round(10 * alb * f), 0.13 * Math.max(0.1, f), 0.24);
    lv.cps.forEach((p, k) => { p.rotation.y = (k ? 2.0 : 0.5) + t * 0.3 * (k ? -1 : 1);
      if (p.userData.mat) p.userData.mat.emissiveIntensity = 0.06 + 0.4 * f * cl(ur, 0, 1.2); });
    if (lv.albP.userData.mat) lv.albP.userData.mat.emissiveIntensity = 0.06 + 0.34 * alb;
    if (lv.f7P.userData.mat) lv.f7P.userData.mat.emissiveIntensity = 0.06 + 0.34 * cl((v.PTF == null ? 100 : v.PTF) / 100, 0, 1);
    void dt; void i;
  }

  // =========================================================================================
  // сцена
  // =========================================================================================
  function build(ctx, H) {
    const { G, T } = ctx; H.ctx = ctx; ctx.low = LOW(); ctx.real = REAL(); ctx.get = H.get; ctx.wrap = G.cv.parentElement;
    ctx.si = -1; ctx.t = 0; ctx.v = {}; ctx.labels = []; ctx.T = T; ctx.G = G; ctx.small = !!H.small;
    S1K.env(G, { dim: 0.7, exposure: 0.95 });
    ctx.lead = S1K.leaders(T, 7); G.scene.add(ctx.lead.obj);
    ctx.LV = { body: buildBody(ctx, T), lobule: buildLobule(ctx, T), cell: buildCell(ctx, T),
      bili: buildBili(ctx, T), synth: buildSynth(ctx, T) };
    for (const k in ctx.LV) { ctx.LV[k].g.visible = false; G.scene.add(ctx.LV[k].g); }
  }
  const BL = [["liv", "pv", "art", "bile", "gut"],
    ["triad", "cv", "sin", "can", "hep"],
    ["cell", "sin", "can", "gly", "glut"],
    ["rbc", "alb", "oatp", "ugt", "mrp"],
    ["mito", "cps", "nh", "ur", "er", "alb"],
    ["liv", "asc", "coll", "nh", "jau"]];
  function setLabels(ctx, i) {
    const lv = ctx.LV[LEVELS[i]]; ctx.labels.length = 0; ctx.labDirty = false;
    const max = ctx.small ? 4 : 5;
    // етикет само за обект, който наистина се вижда на този етап
    const seen = { asc: () => lv.asc && lv.asc.visible, coll: () => lv.coll && lv.coll.visible,
      nh: () => lv.fnh && lv.fnh.im.visible, jau: () => (ctx.v.BIL || 15) > 34,
      fib: () => (ctx.v.f == null ? 1 : ctx.v.f) < 0.8 };
    const names = BL[i].filter(n => lv.lab[n] && (!seen[n] || seen[n]()));
    const extra = i === 5 ? ["pv", "bile", "gut"] : [];
    const list = names.concat(extra.filter(n => lv.lab[n] && names.indexOf(n) < 0))
      .slice(0, max).map(n => [tr(TX[n] || n), lv.lab[n][0], lv.lab[n][1]]);
    ctx.lead.set(list).forEach(x => ctx.labels.push(x));
  }
  function select(ctx, i) {
    ctx.si = i; for (const k in ctx.LV) ctx.LV[k].g.visible = k === LEVELS[i];
    const w = ctx.wrap, c = w.querySelector(".credit3d.org");
    if (LEVELS[i] === "body" && window.ORG && ORG.credit) ORG.credit(w, ["liver"]);
    else if (c) c.style.display = "none";
    setLabels(ctx, i);
    const card = ctx.wrap.closest(".stage-card"), lg = card && card.querySelector(".legend");
    if (lg) lg.innerHTML = legend(i).map(r => '<span><i class="' + (r[2] || "dot") + '" style="background:' + r[0] + '"></i>' + r[1] + "</span>").join("");
  }
  const SM = ["BG", "GLY", "Bu", "Bc", "NH", "ALB", "PTF", "f", "Pp", "sh", "Qp", "Qa", "Qt", "BIL", "Bfrac", "urea", "BF", "INR", "ONC", "ASC", "enc", "dx"];
  function update(ctx, i, dt) {
    const S = (ctx.state = ctx.get() || MOCK()), v = ctx.v, e = ctx.si < 0 ? 1 : 1 - Math.exp(-dt * 4);
    for (const k of SM) { const x = +S[k]; if (!Number.isFinite(x)) continue; v[k] = v[k] == null ? x : v[k] + (x - v[k]) * e; }
    v.p = S.p || {}; ctx.t += dt;
    if (ctx.si !== i) select(ctx, i);
    const k = LEVELS[i], lv = ctx.LV[k];
    if (k === "body") updBody(ctx, lv, i, dt);
    else if (k === "lobule") updLobule(ctx, lv, i, dt);
    else if (k === "cell") updCell(ctx, lv, i, dt);
    else if (k === "bili") updBili(ctx, lv, i, dt);
    else updSynth(ctx, lv, i, dt);
    ctx.ready = !!lv.ready;
    if (lv.ready && !lv.labOk) { lv.labOk = 1; ctx.labDirty = true; }
    if (!ctx.pre && ctx.G.ren && ctx.G.cam && ["body", "lobule", "cell", "bili", "synth"].every(n => ctx.LV[n].ready)) {
      ctx.pre = 1; const vis = {}; for (const n in ctx.LV) { vis[n] = ctx.LV[n].g.visible; ctx.LV[n].g.visible = true; }
      try { ctx.G.ren.compile(ctx.G.scene, ctx.G.cam); } catch (e) { /* само оптимизация */ }
      for (const n in ctx.LV) ctx.LV[n].g.visible = vis[n];
    }
    if ((ctx.fT = (ctx.fT || 0) + dt) > 0.25) { ctx.fT = 0; ctx.labDirty = true; }
    if (ctx.labDirty) setLabels(ctx, i);
  }
  function stats(ctx, i) {
    const s = ctx.state; if (!s) return [];
    if (i === 0) return [[tr(TX.sQt), fx(s.Qt) + tr(TX.mmin)], [tr(TX.sPp), fx(s.Pp, 1) + tr(TX.mhg)]];
    if (i === 1) return [[tr(TX.sQt), fx(s.Qt) + tr(TX.mmin)], [tr(TX.sBF), fx(s.BF) + tr(TX.md)]];
    if (i === 2) return [[tr(TX.sGLY), fx(s.GLY) + tr(TX.gr)], [tr(TX.sBG), fx(s.BG, 1) + tr(TX.mm)]];
    if (i === 3) return [[tr(TX.sBIL), fx(s.BIL) + tr(TX.um)], [tr(TX.sFr), fx(s.Bfrac) + tr(TX.pc)]];
    if (i === 4) return [[tr(TX.sNH), fx(s.NH) + tr(TX.um)], [tr(TX.sUr), fx(s.urea) + tr(TX.gd)]];
    return [[tr(TX.sDx), tr(TX.dx[cl(Math.round(s.dx || 0), 0, 5)])], [tr(TX.sINR), fx(s.INR, 2)]];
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
    _qa = _av = null;
  }
  (window.SEC3D = window.SEC3D || {})[ID] = {
    mount(wrap, get) {
      const H = { get, small: innerWidth <= 700 };
      const frames = foc.map((f, i) => (H.small ? [f[0], f[1] + mobY[i], f[2], f[3] * mobile[i], f[4], f[5]] : f));
      const first = frames[0], par = wrap.parentNode, next = wrap.nextSibling; wrap.remove();
      const sv = stageViewer(par, {
        id: wrap.id, title: tr(L("От порталната вена до жлъчката", "From the portal vein to the bile")),
        intro: tr(L("Шест етапа: двойното кръвоснабдяване, делчето със срещуположните потоци, хепатоцитът и гликогенът, пътят на билирубина, цикълът на уреята и синтезът, и накрая трите белега на декомпенсацията. Всичко следва модела.",
          "Six stages: the dual blood supply, the lobule with its opposing streams, the hepatocyte and its glycogen, the path of bilirubin, the urea cycle and synthesis, and finally the three signs of decompensation. Everything follows the model.")),
        h: parseInt(wrap.style.height, 10) || 460, dur: 9,
        cam: { target: first.slice(0, 3), r: first[3], th: first[4], phi: first[5], fov: 38, min: 4, max: 320 },
        foc: frames, legend: legend(0),
        stages: STAGES.map(s => ({ t: tr(s.t), d: tr(s.d), short: tr(s.short), badge: tr(s.badge) })),
        build(G, T, ctx) { if (!H.dead) build(ctx, H); },
        update(ctx, i, u, dt) { if (!H.dead) update(ctx, i, dt); },
        labels: ctx => ctx.labels, stats
      }, next);
      return () => { H.dead = true; dispose(H.ctx); sv.card.remove(); };
    }
  };
})();
