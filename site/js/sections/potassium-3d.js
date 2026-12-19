/* potassium-3d.js — 3D за темата „Калиев баланс: клетката, бъбрекът и сърцето“ (SEC3D.potassium).
   Четири нива, шест етапа; всички модели вече са в site/m (нищо ново не се добавя):
   • body    — тяло (MakeHuman, m/patient.txt) в стъкло: калият е облак точки, рядък под кожата
               (извънклетъчен) и гъст навътре (вътреклетъчен); бъбрек и сърце от ORG; потоци
               прием → урина и черво (етапи 1 и 6);
   • cell    — парче мембрана в равнината xz: навън е +y, навътре −y. Върху нея стоят истинските
               структури Na⁺/K⁺-ATP-аза (PDB 2ZXE, pump_all), калиев канал за изтичане (3UKM, k2p_a+b)
               и натриев канал (cm_nav_x); под нея е клетка от ORG (етапи 2 и 3);
   • nephron — главна клетка на събирателния канал: лумен горе, ENaC (6BQN) и ROMK (Kir 3JYC) на
               луменната мембрана, Na⁺/K⁺-ATP-аза базолатерално, рецептор за алдостерон до ядрото (етап 4);
   • heart   — сърце в разрез (ORG heart_a4c) и ЕКГ крива, чиито T, QRS, P и U идват от модела (етап 5).
   3D само чете getState(); не смята физиология. */
(function () {
  const ID = "potassium";
  // превключвател „Реалистичен / Опростен“: в опростен режим PDB белтъците не се теглят
  // и остават схематичните тела от prot()
  if (typeof MK !== "undefined" && MK.SWT && MK.SW) {
    if (!MK.SWT.includes(ID)) MK.SWT.push(ID);
    MK.SW[ID] = ["w3potassium"];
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
  const COL = { k: 0x7048e8, na: 0xf76707, h: 0x4dabf7, pump: 0x8491ad, enac: 0xc2410c, romk: 0xa98cd8,
    ald: 0xe64980, cell: 0xd8a0ac, nuc: 0x6b549e, memb: 0xc98f9c, lum: 0x8e97ad, nav: 0x5c7cfa,
    ecg: 0xc8102e, heart: 0xcf6f7d, kid: 0xb4707e, gut: 0xa8726e, neg: 0x4dabf7, ca: 0x74c0fc, skin: 0xe8c4cc };

  const STAGES = [
    { badge: "98 %", short: L("Разпределение", "Distribution"), t: L("Къде стои калият в тялото", "Where potassium sits in the body"),
      d: L("В тялото има около 3900 mmol калий: 98 % вътре в клетките (140 mmol/L) и 2 % извън тях — едва 59 mmol в 14 L. Затова плазменото ниво казва малко за запасите. Приемът 50–150 mmol/ден влиза право в извънклетъчната течност; без буфериране 100 mmol биха вдигнали нивото със 7 mmol/L.",
        "The body holds about 3900 mmol of potassium: 98 % inside cells (140 mmol/L) and 2 % outside — only 59 mmol in 14 L. That is why the plasma level says little about the stores. An intake of 50–150 mmol/day enters the extracellular fluid directly; unbuffered, 100 mmol would raise the level by 7 mmol/L.") },
    { badge: "3Na⁺/2K⁺", short: L("Помпа", "The pump"), t: L("Помпата и утечката", "The pump and the leak"),
      d: L("Na⁺/K⁺-ATP-азата вкарва 2 K⁺ и изхвърля 3 Na⁺ за една молекула ATP; калият се връща навън по градиента през каналите за изтичане. Отношението между двете скорости определя плазменото ниво. Инсулинът и β₂-стимулацията ускоряват помпата и свалят калия с 0,5–1,0 mmol/L.",
        "The Na⁺/K⁺-ATPase carries 2 K⁺ in and 3 Na⁺ out per ATP; potassium returns down its gradient through leak channels. The ratio of the two rates sets the plasma level. Insulin and β₂ stimulation speed the pump up and lower potassium by 0.5–1.0 mmol/L.") },
    { badge: "−94 mV", short: L("Потенциал", "Potential"), t: L("Калият прави потенциала на покой", "Potassium sets the resting potential"),
      d: L("EK = −61,5·log(K⁺ вътре / K⁺ вън); при 140 и 4,2 това е −94 mV. Хиперкалиемията вдига EK, деполяризира клетката, инактивира натриевите канали и бави провеждането. Хипокалиемията хиперполяризира и прави клетката по-трудна за възбуждане.",
        "EK = −61.5·log(K⁺ inside / K⁺ outside); at 140 and 4.2 that is −94 mV. Hyperkalaemia raises EK, depolarises the cell, inactivates sodium channels and slows conduction. Hypokalaemia hyperpolarises and makes the cell harder to excite.") },
    { badge: "ROMK", short: L("Нефрон", "Nephron"), t: L("Главната клетка на събирателния канал", "The principal cell of the collecting duct"),
      d: L("Бъбрекът изнася 90–95 % от приетия калий. Филтрираният се връща почти целият; решаващата стъпка е секрецията в събирателния канал. ENaC вкарва Na⁺ и прави лумена отрицателен, този заряд изтегля K⁺ през ROMK, а силният поток отваря и BK канала. Алдостеронът усилва и трите.",
        "The kidney removes 90–95 % of the potassium taken in. Almost all of the filtered load is reclaimed; the decisive step is secretion in the collecting duct. ENaC brings Na⁺ in and makes the lumen negative, that charge pulls K⁺ out through ROMK, and a brisk flow opens the BK channel as well. Aldosterone strengthens all three.") },
    { badge: "T · QRS", short: L("ЕКГ", "The ECG"), t: L("Сърцето: какво показва ЕКГ", "The heart: what the ECG shows"),
      d: L("Хиперкалиемията първо вдига и заостря Т вълната, после разширява QRS и изтрива P; над 8 mmol/L кривата става синусоида и спира сърцето. Хипокалиемията сплесква Т, сваля ST и показва U вълна. Бързата промяна е по-опасна от същата стойност, достигната бавно.",
        "Hyperkalaemia first raises and peaks the T wave, then widens the QRS and erases the P; above 8 mmol/L the trace becomes a sine wave and the heart stops. Hypokalaemia flattens the T, depresses the ST segment and brings out a U wave. A fast change is more dangerous than the same value reached slowly.") },
    { badge: L("3 хода", "3 moves"), short: L("Лечение", "Treatment"), t: L("Трите хода при висок калий", "Three separate moves against a high potassium"),
      d: L("Лечението има три отделни хода. Калциевият глюконат не мести калий — той връща прага на възбудимост и пази сърцето за 30–60 min. Инсулинът с глюкоза и β₂-агонистът местят калия в клетките за часове. Само диуретикът, свързващата смола и диализата го изкарват от тялото.",
        "Treatment has three separate moves. Calcium gluconate moves no potassium — it restores the threshold of excitability and protects the heart for 30–60 min. Insulin with glucose and a β₂ agonist move potassium into cells for hours. Only a diuretic, a binder or dialysis takes it out of the body.") }
  ];
  const LEVELS = ["body", "cell", "cell", "nephron", "heart", "body"];
  const TX = {
    k: "K⁺", na: "Na⁺", h: "H⁺", ecf: L("извънклетъчна течност", "extracellular fluid"), icf: L("вътре в клетките", "inside the cells"),
    kid: L("бъбрек", "kidney"), gut: L("черво", "gut"), body: L("тяло", "body"), mouth: L("прием", "intake"), heart: L("сърце", "heart"),
    pump: L("Na⁺/K⁺-ATP-аза", "Na⁺/K⁺-ATPase"), leak: L("канал за изтичане", "leak channel"), cell: L("клетка", "cell"),
    memb: L("мембрана", "membrane"), neg: L("отрицателен заряд", "negative charge"), nav: L("Na⁺ канал", "Na⁺ channel"),
    enac: "ENaC", romk: L("ROMK · BK", "ROMK · BK"), kch: L("K⁺ канал", "K⁺ channel"), ald: L("алдостерон", "aldosterone"), mr: L("рецептор", "receptor"),
    lum: L("лумен", "lumen"), nuc: L("ядро", "nucleus"), ecg: L("ЕКГ", "ECG"), ca: L("калций", "calcium"),
    shift: L("в клетките", "into the cells"), out: L("вън от тялото", "out of the body"),
    sKe: L("Калий в плазмата", "Plasma potassium"), sKi: L("В клетките", "Inside cells"), sTot: L("Общо в тялото", "Total in body"),
    sUK: L("С урината", "In the urine"), sFK: L("С изпражненията", "In the stool"), sVm: L("Потенциал на покой", "Resting potential"),
    sEK: L("Равновесен потенциал", "Equilibrium potential"), sT: L("Т вълна", "T wave"), sQ: L("QRS", "QRS"),
    sAld: L("Алдостерон", "Aldosterone"), sIns: L("Инсулин и β₂", "Insulin and β₂"), sDx: L("Картина", "Picture"),
    mm: " mmol/L", mmol: " mmol", mmd: L(" mmol/ден", " mmol/day"), mv: " mV", ms: " ms", pc: " %",
    dx: [L("норма", "normal"), L("лека хипокалиемия", "mild hypokalaemia"), L("тежка хипокалиемия", "severe hypokalaemia"),
      L("лека хиперкалиемия", "mild hyperkalaemia"), L("тежка хиперкалиемия", "severe hyperkalaemia"),
      L("животозастрашаваща", "life-threatening")]
  };
  const LEG = [
    [["k", "k"], ["skin", "body", "box"], ["kid", "kid", "box"], ["gut", "gut", "box"], ["heart", "heart", "box"]],
    [["k", "k"], ["na", "na"], ["h", "h"], ["pump", "pump", "box"], ["romk", "leak", "box"], ["cell", "cell", "box"]],
    [["k", "k"], ["na", "na"], ["neg", "neg"], ["nav", "nav", "box"], ["pump", "pump", "box"], ["romk", "leak", "box"], ["cell", "cell", "box"]],
    [["k", "k"], ["na", "na"], ["enac", "enac", "box"], ["romk", "romk", "box"], ["pump", "pump", "box"], ["ald", "ald"], ["lum", "lum", "box"]],
    [["ecg", "ecg"], ["heart", "heart", "box"], ["nav", "nav", "box"], ["romk", "kch", "box"]],
    [["k", "k"], ["h", "shift", "box"], ["ca", "ca"], ["romk", "out", "box"], ["kid", "kid", "box"]]
  ];
  const legend = i => LEG[i].map(r => [css(COL[r[0]]), tr(TX[r[1]] || r[1]), r[2]]);
  //            x      y    z     r    th    phi
  const foc = [[0, -12, 0, 136, 0.05, 1.50], [0, -1, 0, 31, 0.24, 1.40], [0, -2, 0, 25, 0.18, 1.44],
    [0, -3, 0, 35, 0.22, 1.40], [0, -2, 0, 34, 0.10, 1.50], [0, -12, 0, 136, 0.05, 1.50]];
  const mobile = [1.14, 1.14, 1.14, 1.12, 1.14, 1.14], mobY = [0, 0, 0, 0, 0, 0];
  const MOCK = () => ({ p: { IN: 100, GFR: 100, INS: 100, PH: 0, ALDX: 100, FLOW: 100, LYS: 0 },
    Ke: 4.2, Ki: 140, ALD: 1, AD: 1, t: 0, UK: 92, FK: 8, Ktot: 3979, Kdef: 0,
    EK: -93.7, Vm: -87.7, QRS: 90, Tamp: 0.958, Pamp: 1, Uamp: 0, bal: 0, Kep: 1.48, dx: 0 });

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
  // ORG.material няма собствен ключ за шейдъра: three.js кешира програмите по onBeforeCompile.toString()
  function orgKey(m, e) { const k = "pk" + JSON.stringify([!!e.vc, e.scale, e.tint, e.variation, e.deepen, e.dark]); m.customProgramCacheKey = () => k; return m; }
  function orgLoad(id, opt) {
    opt = opt || {};
    if (!(window.ORG && ORG.load)) return Promise.reject(new Error("no ORG"));
    return ORG.load(id, opt).then(o => { o.traverse(m => { if (m.isMesh && m.material) orgKey(m.material, Object.assign({ vc: !!m.geometry.attributes.color }, opt)); }); return o; });
  }
  // белтък от PDB: pdbsurf оставя мембранната нормала по +y, затова се върти по нормалата на мембраната.
  // Докато се зарежда (и в опростен режим, където /mol/ изобщо не се тегли), стои схематичен заместител.
  function prot(ctx, parent, lv, url, hex, sc, px, py, pz, ny, spin) {
    const T = ctx.T, g = new T.Group();
    g.position.set(px, py, pz); if (ny < 0) g.rotation.x = Math.PI;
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
        // vertexColors се умножава по material.color: така белтъкът пази релефа си,
        // но взима цвета от легендата (иначе всички PDB повърхности излизат бели)
        const mm = new T.MeshPhysicalMaterial({ vertexColors: true, color: lin(T, hex), roughness: 0.55, metalness: 0,
          emissive: lin(T, hex), emissiveIntensity: mat.emissiveIntensity,
          clearcoat: LOW() ? 0 : 0.3, clearcoatRoughness: 0.35, envMapIntensity: 0.6 });
        mm.customProgramCacheKey = () => "pot-prot";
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
    const geo = new T.SphereGeometry(1, 8, 6), im = pool(T, geo, mat, n), ph = [], jt = [], rd = RNG(n * 13 + 7);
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
  // Моделът е същият като в „Регулация на обема“ (MakeHuman, CC0); ръцете и краката се отрязват.
  // =========================================================================================
  const BODY_M = [0, 0.545, 0.108];
  const BP = { mouth: [0, 22.5, 2.0], heart: [1.5, -7, -7], kidR: [-6.6, -30, -13.5], kidL: [6.6, -30, -13.5],
    gut: [0, -27, -2], blad: [0, -50, -3] };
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
    const g = new T.Group(), lv = { g, lab: {}, D: [], ready: false, need: { body: 0, kid: 0, heart: 0 } };
    const done = k => { lv.need[k] = 1; if (lv.need.body && lv.need.kid && lv.need.heart) lv.ready = true; };
    // кожа: стъкло, за да се вижда калият вътре
    const skin = cellMat(T, COL.skin, { op: 0.13, rough: 0.72, cc: 0.12 });
    skin.side = T.DoubleSide; skin.depthWrite = false;
    { skin.onBeforeCompile = sh => {
        sh.vertexShader = sh.vertexShader.replace("#include <common>", "#include <common>\nattribute float aF;varying float vF;")
          .replace("#include <begin_vertex>", "#include <begin_vertex>\nvF=aF;");
        sh.fragmentShader = sh.fragmentShader.replace("#include <common>", "#include <common>\nvarying float vF;")
          .replace("#include <dithering_fragment>", "#include <dithering_fragment>\ngl_FragColor.a*=vF;");
      };
      skin.customProgramCacheKey = () => "potassium-skin-aF"; }
    lv.D.push(() => skin.dispose());
    // облаци калий: точките се вземат от върховете на тялото и се придърпват навътре
    const kGeo = new T.SphereGeometry(1, 7, 5);
    const kMat = cellMat(T, COL.k, { em: COL.k, ei: 0.25, rough: 0.4, cc: 0 });
    const inIm = pool(T, kGeo, kMat, 640), outIm = pool(T, kGeo, kMat, 190);
    g.add(inIm, outIm); lv.in = inIm; lv.out = outIm; lv.pts = null;
    lv.D.push(() => { kGeo.dispose(); kMat.dispose(); });
    if (typeof MK !== "undefined" && MK.loadMesh) {
      MK.loadMesh(T, "m/patient.txt").then(g0 => {
        if (ctx.dead) return;
        const geo = torsoOnly(T, g0).applyMatrix4(new T.Matrix4().makeScale(100, 100, 100)
          .multiply(new T.Matrix4().makeTranslation(-BODY_M[0], -BODY_M[1], -BODY_M[2])));
        geo.computeVertexNormals();
        const me = new T.Mesh(geo, skin); me.renderOrder = 9; g.add(me);
        lv.D.push(() => geo.dispose());
        // извадка, равномерна по височина: върховете са най-гъсти в главата, затова първо
        // се избира ниво, после връх около него; радиалният дял е √u, за да е равномерен по площ
        const P = geo.attributes.position.array, n = P.length / 3, rd = RNG(4711);
        const ord = new Int32Array(n); for (let i = 0; i < n; i++) ord[i] = i;
        const ys = Array.prototype.slice.call(ord).sort((a, b) => P[3 * a + 1] - P[3 * b + 1]);
        const yMin = P[3 * ys[0] + 1], yMax = P[3 * ys[n - 1] + 1];
        // двоично търсене: връх около зададена ВИСОЧИНА, не около зададен номер
        const at = y => { let lo = 0, hi = n - 1;
          while (lo < hi) { const m = (lo + hi) >> 1; if (P[3 * ys[m] + 1] < y) lo = m + 1; else hi = m; }
          return ys[cl(lo + ((rd() * 24) | 0) - 12, 0, n - 1)]; };
        const yA = mix(yMin, yMax, 0.02), yB = mix(yMin, yMax, 0.985);
        const A = new Float32Array(640 * 3), B = new Float32Array(190 * 3);
        for (let i = 0; i < 640; i++) { const j = at(mix(yA, yB, rd())), u = 0.90 * Math.sqrt(rd());
          A[3 * i] = P[3 * j] * u; A[3 * i + 1] = P[3 * j + 1]; A[3 * i + 2] = P[3 * j + 2] * u; }
        for (let i = 0; i < 190; i++) { const j = at(mix(yA, yB, rd())), u = 0.90 + 0.07 * rd();
          B[3 * i] = P[3 * j] * u; B[3 * i + 1] = P[3 * j + 1]; B[3 * i + 2] = P[3 * j + 2] * u; }
        lv.pts = { A, B };
      }).catch(e => { if (!ctx.dead) console.warn(ID, "body", e && e.message); }).then(() => done("body"));
    } else done("body");
    // бъбреци и сърце
    const oOpt = ctx.real ? {} : { clearcoat: 0, env: 0.3 };
    const org = (id, size, pos, rot, key, mo) => orgLoad(id, Object.assign({}, mo, oOpt)).then(o => {
      if (ctx.dead) { o.userData.dispose(); return; }
      lv.D.push(o.userData.dispose);
      const h = new T.Group();
      if (rot) { const r = new T.Group(); r.rotation.set(rot[0], rot[1], rot[2]); r.add(o); r.updateMatrixWorld(true); ORG.fit(r, size); h.add(r); }
      else { ORG.fit(o, size); h.add(o); }
      h.position.set(pos[0], pos[1], pos[2]); g.add(h); return h;
    }).catch(e => { if (!ctx.dead) console.warn(ID, id, e && e.message); }).then(h => { done(key); return h; });
    org("kidney", 11, BP.kidR, [0, 0.5, 0], "kid", { tint: [1, 0.9, 0.93], variation: 0.12 }).then(h => { if (h) lv.kidR = h; });
    org("kidney", 11, BP.kidL, [0, -0.5, 0], "kid2", { tint: [1, 0.9, 0.93], variation: 0.12 });
    org("heart_a4c", 12, BP.heart, [0, 0.35, 0], "heart", { tint: [1, 0.93, 0.95], variation: 0.1 }).then(h => { if (h) lv.heart = h; });
    // черво: примка в долната част на корема
    const gutT = tube(T, [[-6.5, -22, -3], [-6.8, -31, -1], [0, -35, 0], [6.8, -31, -1], [6.5, -22, -3], [2, -19.5, -2]], 1.3, COL.gut, 0.45, 48);
    gutT.renderOrder = 6; g.add(gutT); lv.D.push(() => { gutT.geometry.dispose(); gutT.material.dispose(); });
    // потоци: прием през устата, урина от бъбрека към мехура, калий през червото
    const fin = flow(T, [[0, 26, 3], [0, 14, 2], [0, 2, 1], [0, -10, 0]], kMat, 15, 0.58);
    const fur = flow(T, [[-6.6, -33, -11], [-3.5, -42, -7], [0, -49, -3.5], [0, -56, -2]], kMat, 28, 0.7);
    const fgu = flow(T, [[2, -19.5, -2], [-5, -24, -2], [-6, -33, 0], [2, -38, 0]], kMat, 18, 0.65);
    g.add(fin.im, fur.im, fgu.im); lv.fin = fin; lv.fur = fur; lv.fgu = fgu;
    lv.D.push(() => { fin.geo.dispose(); fur.geo.dispose(); fgu.geo.dispose(); });
    // етап 6: трите хода — щит върху сърцето, стрелка навътре, стрелка навън
    const t3 = new T.Group(); g.add(t3); lv.t3 = t3; t3.visible = false;
    const ring = new T.Mesh(new T.TorusGeometry(7.4, 0.5, 10, 36), cellMat(T, COL.ca, { em: COL.ca, ei: 0.5, rough: 0.35 }));
    ring.position.set(BP.heart[0], BP.heart[1], BP.heart[2]); ring.rotation.y = 0.4; t3.add(ring); lv.ring = ring;
    const aIn = arrow(T, [14, 6, 4], [5, -4, 2], 1.05, COL.h), aOut = arrow(T, [-12, -26, 0], [-21, -42, 0], 1.05, COL.romk);
    t3.add(aIn, aOut); lv.aIn = aIn; lv.aOut = aOut;
    lv.D.push(() => { ring.geometry.dispose(); ring.material.dispose();
      [aIn, aOut].forEach(a => a.traverse(o => { if (o.isMesh) o.geometry.dispose(); }));
      aIn.userData.mat.dispose(); aOut.userData.mat.dispose(); });
    LB(ctx, lv, "icf", 0, -12, 0, -17, 2, 0);
    LB(ctx, lv, "ecf", 11, 4, 6, 20, 14, 0);
    LB(ctx, lv, "kid", BP.kidR[0], BP.kidR[1], BP.kidR[2], -20, -30, 0);
    LB(ctx, lv, "gut", 0, -35, 0, 3, -45, 0);
    LB(ctx, lv, "mouth", 0, 22, 3, 12, 26, 0);
    LB(ctx, lv, "heart", BP.heart[0], BP.heart[1], BP.heart[2], 19, -9, 0);
    LB(ctx, lv, "ca", BP.heart[0], BP.heart[1] + 7, BP.heart[2], 19, 0, 0);
    LB(ctx, lv, "shift", 9, 0, 3, 22, 6, 0);
    LB(ctx, lv, "out", -17, -34, 0, -24, -44, 0);
    return lv;
  }
  function updBody(ctx, lv, i, dt) {
    const v = ctx.v, T = ctx.T;
    if (!lv.pts) return;
    const t = ctx.t, A = lv.pts.A, B = lv.pts.B;
    const nIn = Math.min(640, Math.round(640 * cl((v.Ki || 140) / 140, 0.3, 1.25)));
    const nOut = Math.min(190, Math.round(190 * cl((v.Ke || 4.2) / 4.2, 0.2, 1.9) * 0.6));
    lv.in.begin();
    for (let j = 0; j < nIn; j++) { const o = 3 * j, w = 0.30 + 0.06 * Math.sin(t * 1.3 + j);
      lv.in.add(A[o], A[o + 1], A[o + 2], w); }
    lv.in.end();
    lv.out.begin();
    for (let j = 0; j < nOut; j++) { const o = 3 * j, w = 0.40 + 0.07 * Math.sin(t * 1.7 + j * 0.7);
      lv.out.add(B[o], B[o + 1], B[o + 2], w); }
    lv.out.end();
    const P = v.p || {};
    lv.fin.set(t, 2 + 12 * cl((P.IN || 0) / 200, 0, 1.2), 0.08 + 0.07 * cl((P.IN || 0) / 200, 0, 1), 0.50);
    lv.fur.set(t, 2 + 24 * cl((v.UK || 0) / 200, 0, 1.2), 0.10 + 0.10 * cl((v.UK || 0) / 200, 0, 1), 0.6);
    lv.fgu.set(t, 1 + 16 * cl((v.FK || 0) / 30, 0, 1.2), 0.05 + 0.05 * cl((v.FK || 0) / 30, 0, 1), 0.55);
    if (lv.heart) { const b = 1 + 0.04 * Math.sin(t * 5.2); lv.heart.scale.setScalar(b); }
    const three = i === 5;
    if (lv.t3.visible !== three) lv.t3.visible = three;
    if (three) {
      const dx = Math.round(v.dx || 0), ins = (P.INS || 100) / 100;
      lv.ring.material.emissiveIntensity = dx >= 3 ? 0.35 + 0.45 * (0.5 + 0.5 * Math.sin(t * 4)) : 0.06;
      lv.ring.scale.setScalar(1 + (dx >= 3 ? 0.04 * Math.sin(t * 4) : 0));
      lv.aIn.userData.mat.emissiveIntensity = cl((ins - 1) * 1.4 + 0.1, 0.05, 0.75);
      lv.aOut.userData.mat.emissiveIntensity = cl(((v.UK || 92) - 92) / 160 + 0.1, 0.05, 0.75);
    }
  }

  // =========================================================================================
  // НИВО „клетка“ (етапи 2 и 3). Мембраната е в равнината xz при y = 0: навън +y, навътре −y.
  // 1 единица ≈ 1 µm. Етап 3 добавя слоя отрицателен заряд отвътре и натриевия канал.
  // =========================================================================================
  const MEMB_W = 18, MEMB_D = 9;
  function buildCell(ctx, T) {
    const g = new T.Group(), lv = { g, lab: {}, D: [], ready: true };
    // двоен липиден слой: два реда глави и по-тъмна опашкова сърцевина между тях
    const mg = new T.BoxGeometry(MEMB_W, 0.60, MEMB_D), cg = new T.BoxGeometry(MEMB_W * 0.995, 0.72, MEMB_D * 0.995);
    const mm = cellMat(T, COL.memb, { rough: 0.45, cc: 0.4, op: 0.95 });
    const cm = cellMat(T, 0x8a6a72, { rough: 0.9, cc: 0, op: 0.95 });
    const sUp = new T.Mesh(mg, mm), sDn = new T.Mesh(mg, mm), sCo = new T.Mesh(cg, cm);
    sUp.position.y = 0.64; sDn.position.y = -0.64; g.add(sUp, sDn, sCo);
    lv.D.push(() => { mg.dispose(); cg.dispose(); mm.dispose(); cm.dispose(); });
    // цитоплазма точно под мембраната: обем, ядро и две митохондрии (не далечен блок)
    const cyG = roundBox(T, MEMB_W * 1.02, 9.6, MEMB_D * 1.02, 8, 5);
    const cyM = cellMat(T, COL.cell, { rough: 0.7, cc: 0.15, op: 0.30 });
    const cy = new T.Mesh(cyG, cyM); cy.position.y = -5.9; cy.material.depthWrite = false; cy.renderOrder = 1; g.add(cy);
    const nuG = new T.SphereGeometry(2.6, 20, 16), nuM = cellMat(T, COL.nuc, { rough: 0.55, cc: 0.2, op: 0.62 });
    const nu = new T.Mesh(nuG, nuM); nu.position.set(-4.2, -6.2, -0.6); nu.renderOrder = 2; g.add(nu);
    const miG = new T.SphereGeometry(1, 14, 10), miM = cellMat(T, 0xb07a86, { rough: 0.75, cc: 0.1, op: 0.75 });
    [[4.6, -4.6, 1.2, 0.5], [6.6, -7.8, -1.6, -0.8]].forEach(q => {
      const m = new T.Mesh(miG, miM); m.position.set(q[0], q[1], q[2]); m.scale.set(1.9, 0.72, 0.72);
      m.rotation.z = q[3]; m.renderOrder = 2; g.add(m);
    });
    lv.D.push(() => { cyG.dispose(); cyM.dispose(); nuG.dispose(); nuM.dispose(); miG.dispose(); miM.dispose(); });
    // помпи и канали върху мембраната
    lv.pumps = [prot(ctx, g, lv, "m/mol/pump_all.txt", COL.pump, 3.2, -4.8, -0.2, 0.6, 1, 0.4),
      prot(ctx, g, lv, "m/mol/pump_all.txt", COL.pump, 3.2, 3.2, -0.2, -1.4, 1, 2.1)];
    lv.leaks = [prot(ctx, g, lv, "m/mol/k2p_a.txt", COL.romk, 2.8, -0.6, -0.2, 2.4, 1, 0.9),
      prot(ctx, g, lv, "m/mol/k2p_b.txt", COL.romk, 2.8, 7.0, -0.2, 1.0, 1, 1.9)];
    lv.nav = prot(ctx, g, lv, "m/mol/cm_nav_x.txt", COL.nav, 2.8, -7.9, -0.2, -2.0, 1, 0.3);
    // частици: K⁺ вън и вътре, Na⁺ вън, H⁺ вън (при ацидоза)
    const sph = new T.SphereGeometry(1, LOW() ? 7 : 9, LOW() ? 5 : 7);
    const kM = cellMat(T, COL.k, { em: COL.k, ei: 0.3, rough: 0.4 });
    const naM = cellMat(T, COL.na, { em: COL.na, ei: 0.25, rough: 0.4 });
    const hM = cellMat(T, COL.h, { em: COL.h, ei: 0.3, rough: 0.4 });
    const negM = cellMat(T, COL.neg, { em: COL.neg, ei: 0.5, rough: 0.35 });
    lv.kOut = pool(T, sph, kM, 90); lv.kIn = pool(T, sph, kM, 180);
    lv.naOut = pool(T, sph, naM, 70); lv.hOut = pool(T, sph, hM, 40);
    const negG = new T.BoxGeometry(0.80, 0.22, 0.22);
    lv.neg = pool(T, negG, negM, 32); lv.neg.renderOrder = 6;
    g.add(lv.kOut, lv.kIn, lv.naOut, lv.hOut, lv.neg);
    lv.D.push(() => { sph.dispose(); negG.dispose(); kM.dispose(); naM.dispose(); hM.dispose(); negM.dispose(); });
    lv.kMat = kM; lv.navMat = lv.nav.userData.mat;
    // разпръснати, но постоянни места (без заделяне в кадъра)
    const rd = RNG(90125);
    lv.pOut = new Float32Array(90 * 3); lv.pIn = new Float32Array(180 * 3);
    lv.pNa = new Float32Array(70 * 3); lv.pH = new Float32Array(40 * 3);
    const fill = (a, n, y0, y1) => { for (let i = 0; i < n; i++) { a[3 * i] = (rd() - 0.5) * MEMB_W * 0.94; a[3 * i + 1] = mix(y0, y1, rd()); a[3 * i + 2] = (rd() - 0.5) * MEMB_D * 0.88; } };
    fill(lv.pOut, 90, 1.9, 6.2); fill(lv.pIn, 180, -9.6, -1.9); fill(lv.pNa, 70, 1.9, 6.2); fill(lv.pH, 40, 1.8, 5.8);
    LB(ctx, lv, "pump", -4.8, 1.8, 0.6, -12, 6.5, 0);
    LB(ctx, lv, "leak", 7.0, 1.6, 1.0, 13, 5.5, 0);
    LB(ctx, lv, "k", 1.5, 4.2, 2, 4, 6.8, 0);
    LB(ctx, lv, "na", -2.5, 4.8, -2, -7, 7.3, 0);
    LB(ctx, lv, "h", 6, 4.0, -2.5, 12, 7.0, 0);
    LB(ctx, lv, "cell", -4.2, -6.2, 2.6, -13, -10, 0);
    LB(ctx, lv, "memb", 8.6, 0, 0, 15, 1, 0);
    LB(ctx, lv, "neg", 0, -1.95, 3.9, 10, -5.5, 0);
    LB(ctx, lv, "nav", -7.9, 1.6, -2.0, -14, 5, 0);
    return lv;
  }
  function updCell(ctx, lv, i, dt) {
    const T = ctx.T, v = ctx.v, P = v.p || {}, t = ctx.t;
    const ke = v.Ke || 4.2, ki = v.Ki || 140, pot = i === 2;
    const nOut = Math.min(90, Math.round(90 * cl(ke / 4.2, 0.2, 2.0) * 0.22));
    const nIn = Math.min(180, Math.round(180 * cl(ki / 140, 0.5, 1.2)));
    lv.kOut.begin();
    for (let j = 0; j < nOut; j++) { const o = 3 * j;
      lv.kOut.add(lv.pOut[o] + 0.25 * Math.sin(t * 1.4 + j), lv.pOut[o + 1] + 0.2 * Math.sin(t * 1.1 + j * 0.7), lv.pOut[o + 2], 0.30); }
    lv.kOut.end();
    lv.kIn.begin();
    for (let j = 0; j < nIn; j++) { const o = 3 * j;
      lv.kIn.add(lv.pIn[o] + 0.25 * Math.sin(t * 1.2 + j * 1.3), lv.pIn[o + 1] + 0.2 * Math.sin(t * 0.9 + j), lv.pIn[o + 2], 0.30); }
    lv.kIn.end();
    lv.naOut.begin();
    for (let j = 0; j < 70; j++) { const o = 3 * j;
      lv.naOut.add(lv.pNa[o] + 0.3 * Math.sin(t * 1.0 + j * 0.5), lv.pNa[o + 1] + 0.22 * Math.sin(t * 1.3 + j), lv.pNa[o + 2], 0.26); }
    lv.naOut.end();
    const ph = P.PH || 0, nH = Math.min(40, 6 + Math.round(34 * cl(-ph / 0.2, 0, 1)));
    lv.hOut.begin();
    for (let j = 0; j < nH; j++) { const o = 3 * j, y = lv.pH[o + 1] - fr(t * 0.35 + j * 0.11) * 6.0;
      lv.hOut.add(lv.pH[o], y, lv.pH[o + 2], 0.21); }
    lv.hOut.end();
    // отрицателният заряд отвътре: броят следва |Vm| (само на етап 3)
    const nN = pot ? Math.min(32, Math.round(cl((-(v.Vm || -88) - 70) / 32, 0, 1.3) * 32)) : 0;
    lv.neg.begin();
    for (let j = 0; j < nN; j++) {
      // две редици отпред, за да не се скриват зад белтъците
      const x = -MEMB_W * 0.42 + (j % 16) * (MEMB_W * 0.84 / 15), z = 3.9 - Math.floor(j / 16) * 1.5;
      lv.neg.add(x, -1.95 - 0.08 * Math.sin(t * 2 + j), z, 1, 1, 1, qa(T, 0, 0, 1, 0));
    }
    lv.neg.end();
    // помпите се въртят по-бързо при повече инсулин; натриевият канал угасва при деполяризация
    const sp = 0.6 + 1.6 * cl((P.INS || 100) / 100, 0, 2.2);
    lv.pumps.forEach((p, k) => { p.rotation.y = (k ? 2.1 : 0.4) + t * sp * (k ? -1 : 1) * 0.5; });
    const lk = cl(1 - 1.9 * ph, 0.4, 1.8);
    lv.leaks.forEach((p, k) => { p.scale.setScalar(0.9 + 0.12 * lk + 0.04 * Math.sin(t * 2 + k)); });
    const inact = cl((ke - 4.2) / 3.0, 0, 1);
    lv.navMat.emissiveIntensity = mix(0.42, 0.03, inact);
    lv.navMat.color.copy(lin(T, COL.nav)).lerp(lin(T, COL.memb), inact * 0.8);
    lv.nav.visible = pot;
    lv.neg.visible = pot;
    lv.hOut.visible = !pot;
  }

  // =========================================================================================
  // НИВО „нефрон“ (етап 4): главна клетка на събирателния канал. Лумен горе (+y), кръв долу (−y).
  // 1 единица ≈ 1 µm.
  // =========================================================================================
  function buildNephron(ctx, T) {
    const g = new T.Group(), lv = { g, lab: {}, D: [], ready: true };
    const cellM = cellMat(T, COL.cell, { rough: 0.58, cc: 0.3, op: 0.55 });
    const membM = cellMat(T, COL.memb, { rough: 0.62, cc: 0.22 });
    const lumM = cellMat(T, COL.lum, { rough: 0.5, cc: 0.2, op: 0.22 });
    lv.D.push(() => { cellM.dispose(); membM.dispose(); lumM.dispose(); });
    // три съседни кубични клетки: средната е главната, която гледаме
    const bodies = [];
    for (let k = -1; k <= 1; k++) {
      const w = k === 0 ? 9.0 : 6.2, hh = k === 0 ? 8.0 : 7.0;
      const bg = roundBox(T, w, hh, 7.4, 8, 6);
      const me = new T.Mesh(bg, cellM); me.position.set(k * 8.0, -4.3, 0);
      me.material.depthWrite = false; me.renderOrder = 2; g.add(me); bodies.push(me);
      lv.D.push(() => bg.dispose());
    }
    // луменна и базолатерална мембрана
    const lmG = new T.BoxGeometry(23, 0.75, 7.6), blG = new T.BoxGeometry(23, 0.75, 7.6);
    const lm = new T.Mesh(lmG, membM), bl = new T.Mesh(blG, membM);
    lm.position.y = -0.1; bl.position.y = -8.4; g.add(lm, bl);
    lv.D.push(() => { lmG.dispose(); blG.dispose(); });
    // лумен: прозрачна плоча над клетките
    const luG = new T.BoxGeometry(23, 5.2, 7.6), lu = new T.Mesh(luG, lumM);
    lu.position.y = 2.9; lu.renderOrder = 11; g.add(lu); lv.D.push(() => luG.dispose());
    // ядро на главната клетка + рецептор за алдостерон върху обвивката
    const nG = new T.SphereGeometry(2.1, 20, 16), nM = cellMat(T, COL.nuc, { rough: 0.5, cc: 0.25, op: 0.75 });
    const nu = new T.Mesh(nG, nM); nu.position.set(0.4, -5.0, 0.4); nu.renderOrder = 10; g.add(nu);
    lv.D.push(() => { nG.dispose(); nM.dispose(); });
    lv.mr = prot(ctx, g, lv, "m/mol/adrenal_gr.txt", COL.ald, 1.3, 2.3, -4.2, 1.4, 1, 0.8);
    // канали: ENaC и ROMK отгоре, помпа отдолу
    lv.enac = prot(ctx, g, lv, "m/mol/adrenal_enac.txt", COL.enac, 2.3, -2.6, 0, 1.2, 1, 0.5);
    lv.romk = [prot(ctx, g, lv, "m/mol/cm_kir_x.txt", COL.romk, 1.9, 1.6, 0, -1.6, 1, 1.2),
      prot(ctx, g, lv, "m/mol/cm_kir_x.txt", COL.romk, 1.9, 3.6, 0, 1.8, 1, 2.5)];
    lv.pump = prot(ctx, g, lv, "m/mol/pump_all.txt", COL.pump, 3.1, 0.2, -8.6, 0.0, -1, 0.6);
    // поток в лумена, калий навън, натрий навътре, алдостерон отдолу
    const sph = new T.SphereGeometry(1, 10, 8);
    const kM = cellMat(T, COL.k, { em: COL.k, ei: 0.3, rough: 0.4 });
    const naM = cellMat(T, COL.na, { em: COL.na, ei: 0.25, rough: 0.4 });
    const alM = cellMat(T, COL.ald, { em: COL.ald, ei: 0.35, rough: 0.4 });
    const negM = cellMat(T, COL.neg, { em: COL.neg, ei: 0.45, rough: 0.4 });
    lv.fl = flow(T, [[-11.5, 2.4, 0], [-4, 2.9, 1.2], [4, 2.9, -1.2], [11.5, 2.4, 0]], kM, 30, 0.42);
    lv.fsec = flow(T, [[1.6, -2.0, 0], [1.9, 0.6, 0.3], [2.4, 3.4, 0.6], [6.5, 4.0, 0.4]], kM, 16, 0.36);
    lv.fna = flow(T, [[-2.6, 3.6, 0.4], [-2.6, 0.6, 0.2], [-2.0, -3.0, 0], [0.0, -6.5, 0]], naM, 14, 0.34);
    lv.fald = flow(T, [[-8, -12.5, 2], [-3, -10.5, 1.5], [1.4, -7.0, 1.2], [2.3, -4.6, 1.4]], alM, 12, 0.34);
    lv.fbl = flow(T, [[-6, -11.5, -2], [-1, -10.2, -1], [0.2, -8.8, -0.2]], kM, 10, 0.32);
    g.add(lv.fl.im, lv.fsec.im, lv.fna.im, lv.fald.im, lv.fbl.im);
    lv.neg = pool(T, new T.BoxGeometry(0.6, 0.15, 0.15), negM, 26); g.add(lv.neg);
    lv.D.push(() => { sph.dispose(); kM.dispose(); naM.dispose(); alM.dispose(); negM.dispose();
      lv.fl.geo.dispose(); lv.fsec.geo.dispose(); lv.fna.geo.dispose(); lv.fald.geo.dispose(); lv.fbl.geo.dispose();
      lv.neg.geometry.dispose(); });
    lv.navMat = null; lv.cellM = cellM;
    LB(ctx, lv, "lum", 8.5, 3.0, 0, 15, 10, 0);
    LB(ctx, lv, "enac", -2.6, 1.6, 1.2, -12, 5, 0);
    LB(ctx, lv, "romk", 3.6, 1.6, 1.8, 12, 4, 0);
    LB(ctx, lv, "pump", 0.2, -9.6, 0, -7, -11, 0);
    LB(ctx, lv, "ald", -6, -11.0, 2, -13, -7.5, 0);
    LB(ctx, lv, "nuc", 0.4, -5.0, 2.5, 9, -6, 0);
    LB(ctx, lv, "k", -8.5, 2.6, 0.4, -13, 7.5, 0);
    return lv;
  }
  function updNephron(ctx, lv, i, dt) {
    const T = ctx.T, v = ctx.v, P = v.p || {}, t = ctx.t;
    const fl = cl((P.FLOW || 100) / 100, 0.2, 3), uk = cl((v.UK || 92) / 92, 0, 3.2), ald = cl(v.ALD || 1, 0, 4);
    lv.fl.set(t, 10 + 18 * cl(fl / 2.2, 0, 1), 0.10 + 0.22 * fl, 0.40);
    lv.fsec.set(t, 2 + 13 * cl(uk / 2.2, 0, 1), 0.12 + 0.16 * uk, 0.34);
    lv.fna.set(t, 3 + 10 * cl(ald / 2, 0, 1.1), 0.14 + 0.08 * ald, 0.32);
    lv.fald.set(t, 1 + 10 * cl((ald - 0.2) / 2, 0, 1.1), 0.10 + 0.08 * ald, 0.32);
    lv.fbl.set(t, 4 + 5 * cl(uk / 2, 0, 1), 0.16, 0.30);
    // отрицателният лумен: колкото повече Na⁺ влиза през ENaC, толкова повече знаци
    const nN = Math.min(26, Math.round(26 * cl(ald * 0.6 + 0.3, 0, 1.2)));
    lv.neg.begin();
    for (let j = 0; j < nN; j++) { const x = -10 + (j % 13) * 1.7, z = (Math.floor(j / 13) - 0.5) * 2.4;
      lv.neg.add(x, 1.5 + 0.1 * Math.sin(t * 2 + j), z, 1, 1, 1, qa(T, 0, 0, 1, 0)); }
    lv.neg.end();
    const gl = cl(0.12 + 0.5 * (ald - 0.4), 0.05, 0.75);
    lv.enac.userData.mat.emissiveIntensity = gl;
    lv.romk.forEach((r, k) => { r.userData.mat.emissiveIntensity = gl; r.scale.setScalar(0.92 + 0.1 * cl(fl, 0, 2) + 0.03 * Math.sin(t * 2.4 + k)); });
    lv.mr.userData.mat.emissiveIntensity = gl;
    lv.pump.rotation.y = 0.6 + t * 0.6;
  }

  // =========================================================================================
  // НИВО „сърце“ (етап 5): сърце в разрез и ЕКГ крива от модела. 1 единица ≈ 1 cm.
  // =========================================================================================
  const NPT = 300;
  function buildHeart(ctx, T) {
    const g = new T.Group(), lv = { g, lab: {}, D: [], ready: false, need: { heart: 0 } };
    const done = k => { lv.need[k] = 1; if (lv.need.heart) lv.ready = true; };
    orgLoad("heart_a4c", Object.assign({ tint: [1, 0.92, 0.94], variation: 0.12, env: 0.55 }, ctx.real ? {} : { clearcoat: 0, env: 0.3 }))
      .then(o => {
        if (ctx.dead) { o.userData.dispose(); return; }
        lv.D.push(o.userData.dispose); ORG.fit(o, 13);
        const h = new T.Group(); h.add(o); h.position.set(-9.5, 4.0, 0); h.rotation.y = 0.3; g.add(h); lv.heart = h;
      }).catch(e => { if (!ctx.dead) console.warn(ID, "heart_a4c", e && e.message); }).then(() => done("heart"));
    // ЕКГ: лента (две редици върхове) вместо линия от 1 px — пренаписва се всеки кадър
    const pos = new Float32Array(NPT * 6), ys = new Float32Array(NPT);
    const idx = new Uint16Array((NPT - 1) * 6);
    for (let j = 0; j < NPT - 1; j++) { const o = 6 * j, a = 2 * j;
      idx[o] = a; idx[o + 1] = a + 1; idx[o + 2] = a + 2; idx[o + 3] = a + 1; idx[o + 4] = a + 3; idx[o + 5] = a + 2; }
    const geo = new T.BufferGeometry();
    geo.setAttribute("position", new T.BufferAttribute(pos, 3));
    geo.setIndex(new T.BufferAttribute(idx, 1));
    geo.boundingSphere = new T.Sphere(new T.Vector3(0, 0, 0), 16);
    const mat = new T.MeshBasicMaterial({ color: lin(T, COL.ecg), side: T.DoubleSide, toneMapped: false });
    const line = new T.Mesh(geo, mat); line.position.set(6.0, -1.0, 0); line.renderOrder = 4; g.add(line);
    lv.ecg = { pos, ys, geo, line };
    lv.D.push(() => { geo.dispose(); mat.dispose(); });
    // базова линия на записа
    const bg = new T.BoxGeometry(13.4, 0.07, 0.07), bm = cellMat(T, COL.lum, { rough: 0.6, op: 0.5 });
    const base = new T.Mesh(bg, bm); base.position.set(6.0, -1.0, -0.12); g.add(base);
    lv.D.push(() => { bg.dispose(); bm.dispose(); });
    // парче мембрана под двата канала, за да не висят в празното
    const pg = roundBox(T, 10.4, 0.7, 4.6, 6, 6), pm = cellMat(T, COL.memb, { rough: 0.55, cc: 0.3, op: 0.92 });
    const patch = new T.Mesh(pg, pm); patch.position.set(6.0, -7.2, 0); g.add(patch);
    lv.D.push(() => { pg.dispose(); pm.dispose(); });
    // натриев канал и калиев канал върху парчето мембрана: светват и угасват с калия
    lv.nav = prot(ctx, g, lv, "m/mol/cm_nav_x.txt", COL.nav, 2.3, 3.0, -7.0, 0, 1, 0.4);
    lv.kir = prot(ctx, g, lv, "m/mol/cm_kir_x.txt", COL.romk, 2.2, 9.0, -7.0, 0, 1, 1.4);
    LB(ctx, lv, "heart", -9.5, 8.0, 0, -15, 9.2, 0);
    LB(ctx, lv, "ecg", 6.0, 0.8, 0, 14, 6, 0);
    LB(ctx, lv, "nav", 3.0, -5.4, 0, -3, -11.5, 0);
    LB(ctx, lv, "kch", 9.0, -5.4, 0, 13, -11.5, 0);
    return lv;
  }
  function ecgY(u, d) {
    // u ∈ [0,1) — един удар от 0,8 s; амплитудите и ширините идват от модела
    const qw = cl(d.QRS / 1000 / 0.8, 0.08, 0.45);
    if (u < 0.06) return 0;
    if (u < 0.16) return 0.26 * d.Pamp * Math.sin(Math.PI * (u - 0.06) / 0.10);
    if (u < 0.26) return 0;
    const q0 = 0.26;
    if (u < q0 + qw) {
      const w = (u - q0) / qw;
      if (w < 0.16) return -0.16 * (w / 0.16);
      if (w < 0.48) return mix(-0.16, 1.0, (w - 0.16) / 0.32);
      if (w < 0.80) return mix(1.0, -0.32, (w - 0.48) / 0.32);
      return mix(-0.32, 0, (w - 0.80) / 0.20);
    }
    const t0 = q0 + qw + 0.04;
    if (u < t0) return 0;
    if (u < t0 + 0.26) return 0.34 * d.Tamp * Math.sin(Math.PI * (u - t0) / 0.26);
    const u0 = t0 + 0.30;
    if (d.Uamp > 0.02 && u > u0 && u < u0 + 0.14) return 0.13 * d.Uamp * Math.sin(Math.PI * (u - u0) / 0.14);
    return 0;
  }
  function updHeart(ctx, lv, i, dt) {
    const T = ctx.T, v = ctx.v, t = ctx.t;
    const d = { QRS: v.QRS || 90, Tamp: v.Tamp || 1, Pamp: v.Pamp == null ? 1 : v.Pamp, Uamp: v.Uamp || 0 };
    const pos = lv.ecg.pos, ys = lv.ecg.ys, W = 13.0, beats = 2.2, sc = 4.4, th = 0.12;
    for (let j = 0; j < NPT; j++) { const f = j / (NPT - 1), u = fr(f * beats + t * 0.22); ys[j] = ecgY(u, d) * sc; }
    const dxs = W / (NPT - 1), dx2 = 2 * dxs;
    for (let j = 0; j < NPT; j++) {
      const x = -W / 2 + j * dxs, o = 6 * j;
      const dy = ys[j < NPT - 1 ? j + 1 : j] - ys[j > 0 ? j - 1 : j];
      const len = Math.sqrt(dx2 * dx2 + dy * dy) || 1, nx = -dy / len * th, ny = dx2 / len * th;
      pos[o] = x + nx; pos[o + 1] = ys[j] + ny; pos[o + 2] = 0;
      pos[o + 3] = x - nx; pos[o + 4] = ys[j] - ny; pos[o + 5] = 0;
    }
    lv.ecg.geo.attributes.position.needsUpdate = true;
    if (lv.heart) { const b = 1 + 0.035 * Math.sin(t * 5.4); lv.heart.scale.setScalar(b); }
    const inact = cl(((v.Ke || 4.2) - 4.2) / 3.0, 0, 1);
    lv.nav.userData.mat.emissiveIntensity = mix(0.45, 0.03, inact);
    lv.nav.userData.mat.color.copy(lin(T, COL.nav)).lerp(lin(T, COL.memb), inact * 0.8);
    lv.kir.userData.mat.emissiveIntensity = 0.1 + 0.4 * cl((v.Ke || 4.2) / 7, 0, 1);
  }

  // =========================================================================================
  // сцена
  // =========================================================================================
  function build(ctx, H) {
    const { G, T } = ctx; H.ctx = ctx; ctx.low = LOW(); ctx.real = REAL(); ctx.get = H.get; ctx.wrap = G.cv.parentElement;
    ctx.si = -1; ctx.t = 0; ctx.v = {}; ctx.labels = []; ctx.T = T; ctx.G = G; ctx.small = !!H.small;
    S1K.env(G, { dim: 0.7, exposure: 0.95 });
    ctx.lead = S1K.leaders(T, 7); G.scene.add(ctx.lead.obj);
    ctx.LV = { body: buildBody(ctx, T), cell: buildCell(ctx, T), nephron: buildNephron(ctx, T), heart: buildHeart(ctx, T) };
    for (const k in ctx.LV) { ctx.LV[k].g.visible = false; G.scene.add(ctx.LV[k].g); }
  }
  const BL = [["icf", "ecf", "kid", "gut", "mouth", "heart"],
    ["pump", "leak", "k", "na", "h", "cell"],
    ["neg", "nav", "memb", "cell"],
    ["lum", "enac", "romk", "pump", "ald", "k"],
    ["heart", "ecg", "nav", "kch"],
    ["ca", "shift", "out", "heart", "kid", "icf"]];
  function setLabels(ctx, i) {
    const lv = ctx.LV[LEVELS[i]]; ctx.labels.length = 0; ctx.labDirty = false;
    const list = BL[i].filter(n => lv.lab[n]).map(n => [tr(TX[n] || n), lv.lab[n][0], lv.lab[n][1]]);
    ctx.lead.set(list).forEach(x => ctx.labels.push(x));
  }
  function select(ctx, i) {
    ctx.si = i; for (const k in ctx.LV) ctx.LV[k].g.visible = k === LEVELS[i];
    const w = ctx.wrap, c = w.querySelector(".credit3d.org"), k = LEVELS[i];
    if (k === "body") ORG.credit(w, ["kidney", "heart_a4c"]);
    else if (k === "heart") ORG.credit(w, ["heart_a4c"]);
    else if (c) c.style.display = "none";
    setLabels(ctx, i);
    const card = ctx.wrap.closest(".stage-card"), lg = card && card.querySelector(".legend");
    if (lg) lg.innerHTML = legend(i).map(r => '<span><i class="' + (r[2] || "dot") + '" style="background:' + r[0] + '"></i>' + r[1] + "</span>").join("");
  }
  const SM = ["Ke", "Ki", "ALD", "AD", "UK", "FK", "Ktot", "Kdef", "EK", "Vm", "QRS", "Tamp", "Pamp", "Uamp", "dx"];
  function update(ctx, i, dt) {
    const S = (ctx.state = ctx.get() || MOCK()), v = ctx.v, e = ctx.si < 0 ? 1 : 1 - Math.exp(-dt * 4);
    for (const k of SM) { const x = +S[k]; if (!Number.isFinite(x)) continue; v[k] = v[k] == null ? x : v[k] + (x - v[k]) * e; }
    v.p = S.p || {}; ctx.t += dt;
    if (ctx.si !== i) select(ctx, i);
    const k = LEVELS[i], lv = ctx.LV[k];
    if (k === "body") updBody(ctx, lv, i, dt);
    else if (k === "cell") updCell(ctx, lv, i, dt);
    else if (k === "nephron") updNephron(ctx, lv, i, dt);
    else updHeart(ctx, lv, i, dt);
    ctx.ready = !!lv.ready;
    if (lv.ready && !lv.labOk) { lv.labOk = 1; ctx.labDirty = true; }
    if (!ctx.pre && ctx.G.ren && ctx.G.cam && ["body", "cell", "nephron", "heart"].every(n => ctx.LV[n].ready)) {
      ctx.pre = 1; const vis = {}; for (const n in ctx.LV) { vis[n] = ctx.LV[n].g.visible; ctx.LV[n].g.visible = true; }
      try { ctx.G.ren.compile(ctx.G.scene, ctx.G.cam); } catch (e) { /* само оптимизация */ }
      for (const n in ctx.LV) ctx.LV[n].g.visible = vis[n];
    }
    if ((ctx.fT = (ctx.fT || 0) + dt) > 0.25) { ctx.fT = 0; ctx.labDirty = true; }
    if (ctx.labDirty) setLabels(ctx, i);
  }
  function stats(ctx, i) {
    const s = ctx.state; if (!s) return [];
    if (i === 0) return [[tr(TX.sKe), fx(s.Ke, 2) + tr(TX.mm)], [tr(TX.sTot), fx(s.Ktot) + tr(TX.mmol)]];
    if (i === 1) return [[tr(TX.sKe), fx(s.Ke, 2) + tr(TX.mm)], [tr(TX.sKi), fx(s.Ki) + tr(TX.mm)]];
    if (i === 2) return [[tr(TX.sEK), fx(s.EK) + tr(TX.mv)], [tr(TX.sVm), fx(s.Vm) + tr(TX.mv)]];
    if (i === 3) return [[tr(TX.sUK), fx(s.UK) + tr(TX.mmd)], [tr(TX.sAld), fx(100 * (s.ALD || 1)) + tr(TX.pc)]];
    if (i === 4) return [[tr(TX.sT), fx(100 * (s.Tamp || 1)) + tr(TX.pc)], [tr(TX.sQ), fx(s.QRS) + tr(TX.ms)]];
    return [[tr(TX.sDx), tr(TX.dx[cl(Math.round(s.dx || 0), 0, 5)])], [tr(TX.sKe), fx(s.Ke, 2) + tr(TX.mm)]];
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
        id: wrap.id, title: tr(L("От тялото до Т вълната", "From the body to the T wave")),
        intro: tr(L("Шест етапа: къде стои калият, помпата и утечката, потенциалът на покой, главната клетка на събирателния канал, ЕКГ и трите хода при висок калий. Всичко следва модела.",
          "Six stages: where potassium sits, the pump and the leak, the resting potential, the principal cell of the collecting duct, the ECG and the three moves against a high potassium. Everything follows the model.")),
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
