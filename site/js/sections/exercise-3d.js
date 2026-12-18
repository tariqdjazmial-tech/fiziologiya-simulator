/* ===== exercise-3d: 3D сцена за „Физиология на натоварването“ =====
   Договор: SEC3D.exercise = { mount(wrap, getState) → stop }. Сцената само рендерира getState() (design/topics/exercise/spec.json, visual_map).
   Нива (всяко е отделна група; вижда се само това на текущия етап):
     muscle — сноп набраздени влакна, едното в надлъжен срез, с два капиляра (1 единица = 10 µm)          етапи 1, 5, 6
     organs — бели дробове от атласа HRA (RealLungs) и сърцето от ЕКГ (RealHeart)                          етапи 2, 3, 7
     tree   — схема: аорта, четири артериоли с гладкомускулни пръстени, капилярни легла, вена             етап 4
   Опростявания: креатинфосфатът, O₂ и лактатът са уголемени частици; в схемата радиусът на артериолата следва Q^(1/4) (Поазьой);
   коронарният кръвоток не е показан. Без човешка фигура (решение от 12.2026). */
(function () {
  "use strict";
  const ID = "exercise";
  if (typeof MK !== "undefined" && MK.SWT && MK.SW) { if (!MK.SWT.includes(ID)) MK.SWT.push(ID); MK.SW[ID] = ["w3exercise"]; }   // превключвател „Реалистичен / Опростен“
  const EN = (window.__EN = window.__EN || {}), L = (bg, en) => { if (en) EN[bg] = en; return bg; };
  const tr = s => (window.PHYS_LANG === "en" && EN[s]) || s;
  const fx = (x, d) => (Number.isFinite(x) ? x.toFixed(d || 0) : "—").replace(".", window.PHYS_LANG === "en" ? "." : ",").replace("-", "−");
  const cl = (x, a, b) => Math.min(b, Math.max(a, x)), fr = x => x - Math.floor(x), mix = (a, b, u) => a + (b - a) * u, ez = u => u * u * (3 - 2 * u);
  const LOW = () => typeof LOWGPU !== "undefined" && !!LOWGPU;
  const REAL = () => typeof MK === "undefined" || MK.real !== false;
  const RNG = seed => () => (seed = (seed * 1664525 + 1013904223) >>> 0) / 4294967296;
  const css = h => "#" + ("000000" + h.toString(16)).slice(-6);
  const lin = (T, h) => (typeof LIN === "function" ? LIN(T, h) : new T.Color(h).convertSRGBToLinear());
  const COL = { o2: 0xff6b6b, co2: 0xadb5bd, art: 0xe03131, ven: 0x1c7ed6, deox: 0x6d1f3a, muscle: 0xa8434f, mito: 0xe8590c, pcr: 0x74c0fc, la: 0xbe4bdb, sm: 0xc2566b, nuc: 0x6b5b95, cap: 0xe9a9b0 };

  const title = L("Кислородната верига при работа", "The oxygen chain during work");
  const intro = L("Седем етапа: мускулът, белите дробове, сърцето, разпределението на кръвта, екстракцията, лактатният праг и VO₂max. Плъзгачите долу променят сцената.", "Seven stages: muscle, the lungs, the heart, blood flow distribution, extraction, the lactate threshold and VO₂max. The sliders below change the scene.");
  const STAGES = [
    { badge: "1", short: L("Мускул", "Muscle"), t: L("Мускулът: АТФ от три източника", "Muscle: ATP from three sources"),
      d: L("Влакното се съкращава и харчи АТФ. В първите секунди го възстановява <b>креатинфосфатът</b>, после гликолизата, а след 1–2 минути почти всичко идва от митохондриите. Докато VO₂ догонва потребността, се трупа <b>кислороден дефицит</b>.", "The fibre contracts and spends ATP. In the first seconds <b>phosphocreatine</b> restores it, then glycolysis, and after 1–2 minutes almost everything comes from the mitochondria. While VO₂ catches up with demand, an <b>oxygen deficit</b> builds up.") },
    { badge: "2", short: L("Дишане", "Breathing"), t: L("Бели дробове: вентилацията расте", "Lungs: ventilation rises"),
      d: L("Дихателният обем и честотата растат и минутната вентилация минава 100 L/min. До прага тя следва VO₂ и PaCO₂ остава 40 mmHg. Артериалната кръв остава наситена: при здрав човек на морско равнище белите дробове не ограничават VO₂max.", "Tidal volume and rate increase and minute ventilation passes 100 L/min. Up to the threshold it follows VO₂ and PaCO₂ stays at 40 mmHg. Arterial blood stays saturated: in a healthy person at sea level the lungs do not limit VO₂max.") },
    { badge: "3", short: L("Сърце", "Heart"), t: L("Сърце: дебит = честота × ударен обем", "Heart: output = rate × stroke volume"),
      d: L("Сърдечният дебит расте линейно с VO₂: около 6 L/min на всеки литър кислород. Ударният обем стига плато при ≈ 45 % от VO₂max; нататък расте само честотата, до 208 − 0,7 × възрастта.", "Cardiac output rises linearly with VO₂: about 6 L/min for every litre of oxygen. Stroke volume plateaus at ≈ 45 % of VO₂max; beyond that only the rate rises, up to 208 − 0.7 × age.") },
    { badge: "4", short: L("Кръвоток", "Blood flow"), t: L("Кръвта се пренасочва към мускулите", "Blood is redirected to the muscles"),
      d: L("Метаболитите разширяват артериолите на работещия мускул, а симпатикусът свива съдовете на червата и бъбреците. Мускулите получават до 85 % от дебита вместо 20 %. Общото съпротивление пада три пъти, затова средното налягане расте малко.", "Metabolites dilate the arterioles of working muscle, while sympathetic nerves constrict the vessels of the gut and kidneys. Muscles receive up to 85 % of the output instead of 20 %. Total resistance falls three-fold, so mean pressure rises only a little.") },
    { badge: "5", short: L("Екстракция", "Extraction"), t: L("Екстракция: повече O₂ от всеки литър", "Extraction: more O₂ from every litre"),
      d: L("В капиляра хемоглобинът отдава повече кислород: PO₂ в мускула е ниско, а топлината, CO₂ и H⁺ изместват кривата надясно (ефект на Бор). Артерио-венозната разлика расте от 5 до 15 mL/dL и венозната кръв потъмнява.", "In the capillary haemoglobin gives up more oxygen: muscle PO₂ is low, and heat, CO₂ and H⁺ shift the curve to the right (Bohr effect). The arteriovenous difference rises from 5 to 15 mL/dL and venous blood darkens.") },
    { badge: "6", short: L("Праг", "Threshold"), t: L("Лактатен праг", "The lactate threshold"),
      d: L("Над прага гликолизата дава повече пируват, отколкото митохондриите поемат, и лактатът в кръвта расте стръмно. H⁺ се буферира от бикарбоната: отделя се допълнителен CO₂ и вентилацията расте по-бързо от VO₂. Работата вече не е устойчива.", "Above the threshold glycolysis yields more pyruvate than the mitochondria take up, and blood lactate rises steeply. H⁺ is buffered by bicarbonate: extra CO₂ is released and ventilation rises faster than VO₂. The work is no longer sustainable.") },
    { badge: "7", short: L("VO₂max", "VO₂max"), t: L("VO₂max: границата на веригата", "VO₂max: the limit of the chain"),
      d: L("VO₂max = максимален дебит × максимална артерио-венозна разлика (уравнение на Фик). При здрав човек ограничава сърцето. Тренировката увеличава ударния обем, а анемията и височината намаляват кислорода в артериалната кръв.", "VO₂max = maximal output × maximal arteriovenous difference (the Fick equation). In a healthy person the heart is the limit. Training raises stroke volume, while anaemia and altitude lower the oxygen in arterial blood.") }
  ];
  const LEVELS = ["muscle", "organs", "organs", "tree", "muscle", "muscle", "organs"];
  const TX = {
    fibre: L("мускулно влакно", "muscle fibre"), myo: L("миофибрили", "myofibrils"), mito: L("митохондрии", "mitochondria"), pcr: L("креатинфосфат", "phosphocreatine"), cap: L("капиляр", "capillary"), nuc: L("ядро", "nucleus"),
    aend: L("артериален край", "arterial end"), vend: L("венозен край", "venous end"), rbc: L("еритроцит", "red cell"), la: L("лактат", "lactate"),
    trachea: L("трахея", "trachea"), rl: L("десен бял дроб", "right lung"), ll: L("ляв бял дроб", "left lung"), aorta: L("аорта", "aorta"), lv: L("лява камера", "left ventricle"), rv: L("дясна камера", "right ventricle"),
    lungs: L("бели дробове", "lungs"), heart: L("сърце", "heart"), tomus: L("към мускулите", "to the muscles"),
    brain: L("мозък", "brain"), skin: L("кожа", "skin"), visc: L("вътрешни органи", "abdominal organs"), mus: L("мускули", "muscles"), arteriole: L("артериола", "arteriole"), vein: L("вена", "vein"),
    artb: L("артериална кръв", "arterial blood"), venb: L("венозна кръв", "venous blood"), smooth: L("гладък мускул", "smooth muscle"), capbed: L("капиляри", "capillaries"),
    rbcox: L("еритроцит с O₂", "red cell with O₂"), rbcde: L("еритроцит, отдал O₂", "red cell that gave up O₂"), fib: L("мускулно влакно", "muscle fibre"),
    sPcr: L("Креатинфосфат", "Phosphocreatine"), sVo2: L("VO₂ / потребност", "VO₂ / demand"), sVe: L("Вентилация", "Ventilation"), sVt: L("Обем × честота", "Volume × rate"), sCo: L("Сърдечен дебит", "Cardiac output"), sHr: L("Пулс × ударен обем", "Rate × stroke volume"),
    sQm: L("Мускули", "Muscles"), sQv: L("Вътрешни органи", "Abdominal organs"), sAv: L("a−v разлика", "a−v difference"), sSv: L("Венозна сатурация", "Venous saturation"), sLa: L("Лактат", "Lactate"), sFick: L("VO₂ = дебит × (a−v)", "VO₂ = output × (a−v)"), sPct: L("Дял от VO₂max", "Share of VO₂max"),
    um50: L("50 µm", "50 µm")
  };
  ["O₂", "CO₂", "pH"].forEach(k => (EN[k] = EN[k] || k));
  const LEG = [
    [["muscle", "fib", "box"], ["mito", "mito", "box"], ["pcr", "pcr"], ["o2", "O₂"]],
    [["o2", "O₂"], ["co2", "CO₂"], ["art", "artb"], ["ven", "venb"]],
    [["art", "artb"], ["ven", "venb"], ["o2", "O₂"], ["co2", "CO₂"]],
    [["art", "artb"], ["ven", "venb"], ["sm", "smooth", "box"], ["cap", "capbed", "box"]],
    [["art", "rbcox"], ["deox", "rbcde"], ["o2", "O₂"], ["muscle", "fib", "box"]],
    [["la", "la"], ["art", "rbc"], ["muscle", "fib", "box"], ["mito", "mito", "box"]],
    [["o2", "O₂"], ["co2", "CO₂"], ["art", "artb"], ["ven", "venb"]]
  ];
  const legend = i => LEG[i].map(r => [css(COL[r[0]]), TX[r[1]] ? tr(TX[r[1]]) : r[1], r[2]]);
  //            x    y    z    r    th    phi
  const foc = [[0, 0, 0, 22, 0.14, 1.4], [0, 0.2, 0, 7.8, 0.0, 1.5], [0.3, -0.75, 0.7, 5.0, 0.16, 1.5], [0, 0, 0, 27, 0.1, 1.47], [0, 2.55, 0.4, 9.5, 0.1, 1.45], [0, 0, 0, 22, -0.16, 1.4], [0, 0.1, 0, 8.4, 0.22, 1.42]];
  const mobile = [0.74, 0.78, 1.1, 0.96, 1.0, 0.74, 0.8], mobX = [0, 0, 0.25, 0, 0, 0, 0];   // телефон (портрет): ширината ограничава кадъра
  const MOCK = () => ({ p: { W: 150, sv: 110, hb: 15, alt: 0, lt: 55 }, W: 150, vo2: 2.1, dem: 2.1, VO2max: 3.1, pcr: 70, la: 2.4, def: 1, HR: 140, SV: 110, CO: 15.4, VE: 55, VT: 1.9, fb: 29, Qm: 11.5, Qvisc: 1.4, Qskin: 1.2, Qbrain: 0.75, SvO2: 38, SaO2: 97, ext: 68, avd: 13.6, pct: 68, pH: 7.38, CaO2: 19.8 });

  // ---------- общи помощници ----------
  function pool(T, geo, hex, n, o, colored) { // InstancedMesh с begin/add/end; без заделяне на памет в кадъра
    const im = new T.InstancedMesh(geo, S1K.mat(T, colored ? 0xffffff : hex, Object.assign({ roughness: 0.7, envMapIntensity: 0.25 }, o || {})), n);
    im.frustumCulled = false;
    const m = new T.Matrix4(), q = new T.Quaternion(), e = new T.Euler(), p = new T.Vector3(), s = new T.Vector3(), c = new T.Color(); let k = 0;
    if (colored) { c.copy(lin(T, hex)); for (let i = 0; i < n; i++) im.setColorAt(i, c); }   // instanceColor се заделя по текущия count → преди count = 0
    im.count = 0;
    im.begin = () => { k = 0; };
    im.add = (x, y, z, sc, rx, ry, rz) => { if (k >= n || !(sc > 0.001)) return; e.set(rx || 0, ry || 0, rz || 0); q.setFromEuler(e); p.set(x, y, z); s.set(sc, sc, sc); m.compose(p, q, s); im.setMatrixAt(k++, m); };
    im.col = (r, g, b) => { if (k < n) { c.setRGB(r, g, b); im.setColorAt(k, c); } };   // преди add()
    im.end = () => { im.count = k; im.instanceMatrix.needsUpdate = true; if (colored && im.instanceColor) im.instanceColor.needsUpdate = true; };
    return im;
  }
  const seeds = (n, seed) => { const r = RNG(seed), a = new Float32Array(n * 4); for (let i = 0; i < a.length; i++) a[i] = r(); return a; };
  const V3 = (T, x, y, z) => new T.Vector3(x, y, z);
  function tube(T, pts, r, mat, seg, rs) { return new T.Mesh(new T.TubeGeometry(new T.CatmullRomCurve3(pts.map(p => new T.Vector3(p[0], p[1], p[2]))), seg || 24, r, rs || 10, false), mat); }
  function lerp3(o, a, b, u) { o[0] = mix(a[0], b[0], u); o[1] = mix(a[1], b[1], u); o[2] = mix(a[2], b[2], u); return o; }
  function path(o, pts, u) { const n = pts.length - 1, f = cl(u, 0, 0.9999) * n, i = Math.floor(f); return lerp3(o, pts[i], pts[i + 1], f - i); }   // частица по начупена линия; u 0..1
  const TMP = [0, 0, 0];
  function canvasTex(T, w, h, draw, rx, ry) {
    const c = document.createElement("canvas"); c.width = w; c.height = h; draw(c.getContext("2d"), w, h);
    const t = new T.CanvasTexture(c); t.wrapS = t.wrapT = T.RepeatWrapping; t.repeat.set(rx || 1, ry || 1); t.encoding = T.sRGBEncoding; t.anisotropy = 4; return t;
  }

  // ---------- ниво „мускул“ (1 единица = 10 µm) ----------
  const LF = 40, RF = 2.4, CAPY = 2.72, CAPZ = 0.42;                    // дължина и радиус на влакното; място на капилярите
  function buildMuscle(ctx, T) {
    const g = new T.Group(), fib = new T.Group(), low = ctx.low, real = ctx.real, r = RNG(71); g.add(fib);
    const lv = { g, fib, ph: 0, rph: 0, lab: {} };
    const SAR = 0.25, nS = LF / SAR;                                    // саркомер 2,5 µm
    // надлъжен срез: миофибрили с A- и I-ивици и Z-линии; между тях саркоплазма
    const tLong = canvasTex(T, 1024, 512, (c, W, H) => {
      c.fillStyle = "#d3929a"; c.fillRect(0, 0, W, H);
      const nb = 20, bh = H / nb, per = 16;
      for (let b = 0; b < nb; b++) { const y = b * bh + 2.6, h = bh - 5.2;
        for (let x = 0; x <= W; x += per) {
          c.fillStyle = "#ecb6ba"; c.fillRect(x, y, per, h);
          c.fillStyle = "#a23d4e"; c.fillRect(x + 3.5, y, 9, h);
          c.fillStyle = "#b65665"; c.fillRect(x + 7, y, 2, h);
          c.fillStyle = "#7b2c3b"; c.fillRect(x - 0.7, y, 1.4, h);
        } }
      for (let i = 0; i < 2600; i++) { c.fillStyle = "rgba(60,10,20," + (0.03 + 0.05 * r()) + ")"; c.fillRect(r() * W, r() * H, 1 + r() * 2, 1 + r() * 2); }
    }, nS / 64, 1);
    // повърхност на цяло влакно: напречна набразденост под сарколемата
    const tSurf = canvasTex(T, 256, 512, (c, W, H) => {
      c.fillStyle = "#b14a59"; c.fillRect(0, 0, W, H);
      for (let y = 0; y < H; y += 16) { c.fillStyle = "#8f3446"; c.fillRect(0, y + 3.5, W, 9); c.fillStyle = "#c3606d"; c.fillRect(0, y - 1, W, 2); }
      for (let i = 0; i < 90; i++) { c.fillStyle = "rgba(40,8,16," + (0.05 + 0.08 * r()) + ")"; c.fillRect(r() * W, 0, 1 + r() * 1.5, H); }
    }, 3, nS / 32);
    // напречен срез (край на влакното): полета от миофибрили
    const tCross = canvasTex(T, 256, 256, (c, W, H) => {
      c.fillStyle = "#c8737e"; c.fillRect(0, 0, W, H); c.fillStyle = "#a23d4e";
      for (let y = 0; y < 22; y++) for (let x = 0; x < 20; x++) { c.beginPath(); c.arc(x * 13 + (y % 2 ? 6.5 : 0) + 3, y * 12 + 4, 4.6, 0, 6.3); c.fill(); }
    }, 1, 1);
    const mSurf = real ? new T.MeshPhysicalMaterial({ color: 0xffffff, map: tSurf, bumpMap: tSurf, bumpScale: 0.03, roughness: 0.5, metalness: 0, clearcoat: low ? 0.3 : 0.55, clearcoatRoughness: 0.3, envMapIntensity: 0.6 })
      : S1K.mat(T, COL.muscle, { roughness: 0.85, envMapIntensity: 0.2 });
    const mLong = new T.MeshStandardMaterial({ color: 0xffffff, map: tLong, roughness: real ? 0.62 : 0.9, metalness: 0, envMapIntensity: real ? 0.4 : 0.15 });
    const mCross = new T.MeshStandardMaterial({ color: 0xffffff, map: tCross, roughness: 0.7, metalness: 0, envMapIntensity: 0.3 });
    if (real) tSurf.userData = {}; else tSurf.dispose();
    /* Реалистичен режим: надлъжният срез и повърхността на влакното са рисувани офлайн (design/tools/sculpt/fibre.py) —
       саркомери с разместени миофибрили, митохондрии при Z-линиите, ядра под сарколемата. Зареждането се брои от L3. */
    if (real) { const ld = new T.TextureLoader(), prep = (t, rx, ry) => { t.encoding = T.sRGBEncoding; t.wrapS = t.wrapT = T.RepeatWrapping; t.repeat.set(rx, ry); t.anisotropy = 8; return t; };
      ld.load("m/exercise_fibre.webp", t => { if (ctx.dead) { t.dispose(); return; } const old = mLong.map; mLong.map = prep(t, nS / 64, 1); mLong.needsUpdate = true; old.dispose(); lv.painted = true; });
      ld.load("m/exercise_fsurf.webp", t => { if (ctx.dead) { t.dispose(); return; } const old = mSurf.map; mSurf.map = mSurf.bumpMap = prep(t, 3, nS / 32); mSurf.needsUpdate = true; old.dispose(); }); }
    const cyl = (th0, thL) => { const ge = new T.CylinderGeometry(RF, RF, LF, low ? 28 : 44, 1, true, th0, thL); ge.rotateZ(Math.PI / 2); return ge; };
    // срязаното влакно: задната половина + равнината на среза
    const half = new T.Mesh(cyl(Math.PI / 2, Math.PI), mSurf); fib.add(half);
    const cut = new T.Mesh(new T.PlaneGeometry(LF, 2 * RF), mLong); cut.position.z = 0.001; fib.add(cut);
    // две цели влакна зад среза
    [[4.72, -2.5, 0.37], [-4.72, -2.5, 0.61]].forEach((p, i) => { const m = new T.Mesh(cyl(0, Math.PI * 2), mSurf); m.position.set(0, p[0], p[1]); m.rotation.x = p[2] * 6; fib.add(m);
      [-1, 1].forEach(s => { const cap = new T.Mesh(new T.CircleGeometry(RF, 36), mCross); cap.position.set(s * LF / 2, p[0], p[1]); cap.rotation.y = s * Math.PI / 2; fib.add(cap); }); });
    // ядра по периферията (сплеснати, под сарколемата)
    const gN = new T.SphereGeometry(1, low ? 10 : 16, low ? 8 : 12); gN.scale(0.62, 0.16, 0.3);
    const nuc = pool(T, gN, COL.nuc, 16, { roughness: 0.5, envMapIntensity: 0.35 }); nuc.begin();
    for (let i = 0; i < 16; i++) { const top = i % 2 ? 1 : -1, x = -15 + (i % 8) * 4.1 + r() * 1.6;
      if (i < 8) { if (!real) nuc.add(x, top * (RF - 0.2), 0.06, 1, 0, 0, 0); }                    // срязаното влакно: по ръба на среза (в реалистичния режим ядрата са в рисунката)
      else { const a = r() * 0.5, ny = -top * Math.sin(a), nz = Math.cos(a); nuc.add(x + 2, top * 4.72 + ny * RF, -2.5 + nz * RF, 1, Math.atan2(nz, ny) , 0, 0); } }
    nuc.end(); fib.add(nuc);
    // митохондрии: редове между миофибрилите, при I-ивиците, и купчинки под сарколемата
    const NM = low ? 150 : 300, gM = new T.SphereGeometry(1, 8, 6); gM.scale(0.105, 0.05, 0.035);
    const mito = pool(T, gM, COL.mito, NM, { roughness: 0.55, emissive: lin(T, COL.mito), emissiveIntensity: 0.1, envMapIntensity: 0.2 }); mito.begin();
    for (let i = 0; i < NM; i++) { const sub = r() < 0.22, row = Math.floor(r() * 19) + 1, y = sub ? (r() < 0.5 ? 1 : -1) * (RF - 0.1 - r() * 0.16) : -RF + row * (2 * RF / 20), x = (Math.floor(r() * 72) - 36) * SAR + (r() < 0.5 ? -0.03 : 0.03); mito.add(x, y, 0.03, 1, 0, 0, sub ? 0 : (r() - 0.5) * 0.3); }
    mito.end(); fib.add(mito); lv.mito = mito;
    // капиляри в браздите между влакната: тънка прозрачна стена, еритроцити в колона по един
    const mWall = new T.MeshPhysicalMaterial({ color: lin(T, COL.cap), roughness: 0.35, metalness: 0, transparent: true, opacity: real ? 0.3 : 0.22, depthWrite: false, clearcoat: real ? 0.6 : 0, envMapIntensity: 0.5, side: T.DoubleSide });
    lv.capY = [CAPY, -CAPY];
    lv.capY.forEach((y, k) => { const pts = []; for (let i = 0; i <= 20; i++) { const x = -LF / 2 + i * LF / 20; pts.push([x, y + 0.07 * Math.sin(i * 1.3 + k), CAPZ + 0.06 * Math.cos(i * 0.9 + k * 2)]); } const m = tube(T, pts, 0.37, mWall, 80, 12); m.renderOrder = 4; g.add(m); });
    const gR = new T.SphereGeometry(1, low ? 12 : 18, low ? 8 : 12); gR.scale(0.2, 0.31, 0.31);                    // еритроцит 7 µm, сплеснат по посоката на тока
    lv.NR = low ? 26 : 40; lv.rbc = pool(T, gR, COL.art, lv.NR * 2, { roughness: 0.42, envMapIntensity: 0.4 }, true); lv.rbc.renderOrder = 3; g.add(lv.rbc);
    const gS = new T.SphereGeometry(1, low ? 8 : 12, low ? 6 : 8);
    lv.NP = low ? 70 : 120; lv.pcr = pool(T, gS, COL.pcr, lv.NP, { roughness: 0.4, emissive: lin(T, COL.pcr), emissiveIntensity: 0.25 }); g.add(lv.pcr);
    lv.NO = low ? 44 : 70; lv.o2 = pool(T, gS, COL.o2, lv.NO, { roughness: 0.4, emissive: lin(T, COL.o2), emissiveIntensity: 0.3 }); g.add(lv.o2);
    lv.NL = low ? 44 : 70; lv.lac = pool(T, gS, 0xda77f2, lv.NL, { roughness: 0.4, emissive: lin(T, COL.la), emissiveIntensity: 0.7 }); g.add(lv.lac);
    lv.sd = seeds(Math.max(lv.NP, lv.NO, lv.NL, lv.NR * 2), 913);
    lv.A = lin(T, COL.art); lv.D = lin(T, COL.deox);
    lv.bar = S1K.scale(T, 5, tr(TX.um50), { size: 0.62, th: 0.07 }); lv.bar.position.set(ctx.small ? -2.4 : -7.4, ctx.small ? -7.5 : -7.9, 1); g.add(lv.bar);
    const P = (x, y, z) => V3(T, x, y, z);
    lv.lab = { fibre: [P(6.8, 6.9, -1), P(5.6, 5.6, -0.3)], myo: [P(7.2, -0.6, 1.4), P(6.2, -0.6, 0.05)], mito: [P(-6.6, 1.3, 1.6), P(-5.5, 0.72, 0.06)], pcr: [P(1.2, -1.5, 1.6), P(0.6, -1.3, 0.2)], cap: [P(-6.8, 3.9, 1.6), P(-5.9, CAPY, CAPZ + 0.3)], nuc: [P(-2.6, -3.5, 1.4), P(-1.9, -2.25, 0.2)],
      aend: [P(-4.6, 3.75, 1), P(-4.4, CAPY, CAPZ + 0.3)], vend: [P(4.6, 3.75, 1), P(4.4, CAPY, CAPZ + 0.3)], rbc: [P(0.4, 3.85, 1), P(0.2, CAPY, CAPZ + 0.3)], o2: [P(1.8, 1.25, 1), P(1.2, 1.9, 0.3)],
      la: [P(1.4, 1.2, 1.6), P(0.7, 1.9, 0.3)], cap6: [P(-6.8, 3.9, 1.6), P(-5.9, CAPY, CAPZ + 0.3)], fib6: [P(6.6, -1.2, 1.4), P(5.6, -1.2, 0.05)] };
    return lv;
  }
  function updMuscle(ctx, lv, i, dt) {
    const v = ctx.v, t = ctx.t, sd = lv.sd, o = TMP;
    const act = Math.pow(cl(v.W / 250, 0, 1), 0.6); if (act > 0.01) lv.ph += dt * 7.3;                 // ≈ 70 оборота в минута
    const c = act * (0.5 - 0.5 * Math.cos(lv.ph)), sx = 1 - 0.06 * c, sy = 1 / Math.sqrt(sx); lv.fib.scale.set(sx, sy, sy);
    const x = cl(v.vo2 / Math.max(0.5, v.VO2max), 0, 1), flow = cl(v.Qm / 18, 0, 1);
    lv.mito.material.emissiveIntensity = 0.06 + 1.55 * x;
    // еритроцити: цветът следва сатурацията по дължината на капиляра
    lv.rph += dt * (0.5 + 3.2 * flow); const sa = cl(v.SaO2 / 100, 0.3, 1), sv = cl(v.SvO2 / 100, 0, 1), A = lv.A, D = lv.D, NR = lv.NR, im = lv.rbc; im.begin();
    for (let k = 0; k < 2; k++) for (let j = 0; j < NR; j++) { const a = (k * NR + j) * 4, u = fr((j + 0.25 * sd[a]) / NR + (k ? 0.013 : 0) + lv.rph / LF), s = cl((sa - (sa - sv) * u - 0.12) / 0.86, 0, 1), xx = -LF / 2 + u * LF, ii = u * 20;
      im.col(mix(D.r, A.r, s), mix(D.g, A.g, s), mix(D.b, A.b, s)); im.add(xx, lv.capY[k] + 0.07 * Math.sin(ii * 1.3 + k), CAPZ + 0.06 * Math.cos(ii * 0.9 + k * 2), 1, 0, 0, 0.25 * Math.sin(j * 2.1)); }
    im.end();
    // креатинфосфат: зрънца в саркоплазмата (етап 1)
    const pc = lv.pcr; pc.begin();
    if (i === 0) { const n = Math.round(lv.NP * cl(v.pcr / 100, 0, 1)); for (let j = 0; j < n; j++) { const a = j * 4; pc.add((sd[a] - 0.5) * 21 + 0.12 * Math.sin(t * 1.7 + j), (sd[a + 1] - 0.5) * 4.3 + 0.1 * Math.cos(t * 1.3 + j * 2), 0.13 + 0.05 * sd[a + 2], 0.1 + 0.03 * sd[a + 3], 0, 0, 0); } }
    pc.end();
    // O₂: от капиляра към митохондриите (етапи 1 и 5)
    const ox = lv.o2; ox.begin();
    if (i === 0 || i === 4) { const n = Math.round(lv.NO * (0.07 + 0.93 * x)); for (let j = 0; j < n; j++) { const a = j * 4, k = j % 2, sg = k ? -1 : 1, u = fr(t * 0.2 * (0.7 + 0.6 * sd[a + 3]) + sd[a + 2]), x0 = (sd[a] - 0.5) * (i === 4 ? 13 : 20), yc = lv.capY[i === 4 ? 0 : k], s2 = i === 4 ? (sd[a + 1] < 0.5 ? 1 : -0.25) : sg;
        const y1 = yc - s2 * (0.55 + sd[a + 1] * 1.9), e = ez(u); ox.add(x0 + 0.7 * e, mix(yc - s2 * 0.3, y1, e), mix(CAPZ, 0.14, e), 0.1 * (u < 0.1 ? u / 0.1 : u > 0.82 ? (1 - u) / 0.18 : 1), 0, 0, 0); } }
    ox.end();
    // лактат: от влакното към капиляра и нататък с кръвта (етап 6)
    const lc = lv.lac; lc.begin();
    if (i === 5) { const n = Math.max(3, Math.round(lv.NL * cl((v.la - 1) / 7, 0, 1))); for (let j = 0; j < n; j++) { const a = j * 4, k = j % 2, sg = k ? -1 : 1, u = fr(t * 0.13 * (0.7 + 0.6 * sd[a + 3]) + sd[a + 2]), x0 = (sd[a] - 0.5) * 17 - 2, yc = lv.capY[k], y0 = yc - sg * (0.5 + sd[a + 1] * 1.9);
        if (u < 0.45) { const e = ez(u / 0.45); lc.add(x0 + 0.5 * e, mix(y0, yc - sg * 0.1, e), mix(0.14, CAPZ + 0.1, e), 0.15 * Math.min(1, u / 0.06), 0, 0, 0); }
        else { const e = (u - 0.45) / 0.55; lc.add(x0 + 0.5 + 7 * e, yc - sg * 0.1 * (1 - e), CAPZ + 0.1, 0.15 * (e > 0.8 ? (1 - e) / 0.2 : 1), 0, 0, 0); } } }
    lc.end();
  }

  // ---------- ниво „съдово дърво“ (схема) ----------
  const ROWS = [{ k: "Qbrain", y: 5.4, h: 1.5, q0: 0.75, t: "brain" }, { k: "Qskin", y: 2.1, h: 1.5, q0: 0.4, t: "skin" }, { k: "Qvisc", y: -1.3, h: 1.8, q0: 2.6, t: "visc" }, { k: "Qm", y: -5.1, h: 2.5, q0: 1.0, t: "mus" }];
  const AX = -8, VX = 8, X1 = -3.4, X2 = 3.4, YB = -8.2;
  // капилярите на скулптурата (capbed.json): [дял от полувисочината, dz]; частиците вървят по същата формула
  const CBH = 1.9, CB = [[-0.957, 0.131], [-0.702, -0.417], [-0.571, 0.409], [-0.355, -0.363], [-0.192, -0.041], [0, -0.226], [0.174, -0.063], [0.361, -0.142], [0.561, 0.214], [0.758, 0.254], [0.863, 0.152]];
  function buildTree(ctx, T) {
    const g = new T.Group(), low = ctx.low, real = ctx.real, lv = { g, rows: [], ph: 0 }, bed = real && window.ORG && !!ORG.load;
    const wet = (hex, o) => real ? S1K.wet(T, hex, Object.assign({ rep: 0.3, bumpScale: 0.025 }, o || {})) : S1K.mat(T, hex, Object.assign({ roughness: 0.85, envMapIntensity: 0.15 }, o || {}));
    const mA = wet(0xb3262e), mV = wet(0x2b62b8), mC = wet(COL.cap, { roughness: 0.5 }), mS = wet(COL.sm, { roughness: 0.55 });
    if (!bed) { g.add(tube(T, [[AX + 3.2, YB - 1.2, 0], [AX + 0.9, YB - 0.4, 0], [AX, YB + 1.4, 0], [AX, 0, 0], [AX, 6.2, 0]], 0.62, mA, 60, 16));
      g.add(tube(T, [[VX - 3.2, YB - 1.2, 0], [VX - 0.9, YB - 0.4, 0], [VX, YB + 1.4, 0], [VX, 0, 0], [VX, 6.2, 0]], 0.72, mV, 60, 16));
      [[AX, mA, 0.62], [VX, mV, 0.72]].forEach(a => { const s = new T.Mesh(new T.SphereGeometry(a[2], 16, 12), a[1]); s.position.set(a[0], 6.2, 0); g.add(s); }); }
    const BR = bed ? 1.3 : 0;                                   // в реалистичния режим клонът на ствола е част от скулптурата; динамичната артериола започва след него
    const gA = new T.CylinderGeometry(1, 1, 1, low ? 14 : 22, 1, true); gA.rotateZ(Math.PI / 2);
    const gRing = new T.TorusGeometry(1, 0.2, low ? 8 : 12, low ? 18 : 28); gRing.rotateY(Math.PI / 2);
    ROWS.forEach((R, ri) => {
      const row = { R, k: 1, rings: [], caps: [] };
      row.art = new T.Mesh(gA, mA); row.art.position.set((AX + BR + X1) / 2, R.y, 0); row.art.scale.set(X1 - AX - BR, 0.3, 0.3); g.add(row.art);
      const tp = new T.Mesh(new T.ConeGeometry(1, 1, low ? 14 : 22, 1, true), mA); tp.geometry.rotateZ(-Math.PI / 2); tp.position.set(X1 + 0.35, R.y, 0); row.taper = tp; g.add(tp);
      for (let j = 0; j < 6; j++) { const m = new T.Mesh(gRing, mS); m.position.set(AX + 1.5 + j * 0.56, R.y, 0); row.rings.push(m); g.add(m); }
      const nc = low ? 7 : 11, rr = RNG(40 + ri * 7);
      if (bed) { row.caps = CB.map(c => [c[0] * R.h, c[1]]); }
      else for (let j = 0; j < nc; j++) { const f = (j / (nc - 1) * 2 - 1) * (0.86 + 0.14 * rr()), dy = f * R.h, dz = (rr() - 0.5) * 1.5 * (1 - Math.abs(f) * 0.4), w1 = (rr() - 0.5) * 0.36, w2 = (rr() - 0.5) * 0.36;
        g.add(tube(T, [[X1 + 0.5, R.y, 0], [X1 + 1.3, R.y + dy * 0.62, dz * 0.6], [X1 + 2.6, R.y + dy * 0.96 + w1, dz * 1.1], [0.4, R.y + dy + w2, dz * 1.2], [X2 - 2.6, R.y + dy * 0.96 - w1, dz * 1.1], [X2 - 1.3, R.y + dy * 0.62, dz * 0.6], [X2 - 0.5, R.y, 0]], 0.06, mC, 36, 6)); row.caps.push([dy, dz]); }
      if (!bed) for (let j = 0; j < nc - 1; j += 2) { const a0 = row.caps[j], a1 = row.caps[j + 1], x = -1.6 + rr() * 3.2;              // напречни връзки
        g.add(tube(T, [[x - 0.3, R.y + a0[0] * 0.98, a0[1] * 1.15], [x, R.y + (a0[0] + a1[0]) / 2, (a0[1] + a1[1]) * 0.58], [x + 0.3, R.y + a1[0] * 0.98, a1[1] * 1.15]], 0.045, mC, 10, 5)); }
      const ven = new T.Mesh(gA, mV); ven.position.set((X2 + VX - BR) / 2, R.y, 0); ven.scale.set(VX - X2 - BR, 0.36, 0.36); g.add(ven);
      const tv = new T.Mesh(new T.ConeGeometry(0.36, 0.9, low ? 14 : 22, 1, true), mV); tv.geometry.rotateZ(Math.PI / 2); tv.position.set(X2 - 0.05, R.y, 0); g.add(tv);
      lv.rows.push(row);
    });
    // реалистичен режим: капилярното легло е офлайн скулптура (design/tools/sculpt/capbed.py), едно за четирите органа, мащаб по y
    // и стволовете (аорта, вена) с плавните разклонения (trunk.py)
    if (bed) { ORG.meta.exercise_capbed = { f: "org_exercise_capbed", n: "Capillary bed", a: "PhysioNova", u: "" }; ORG.meta.exercise_trunk = { f: "org_exercise_trunk", n: "Aorta and vena cava", a: "PhysioNova", u: "" };
      const oo = { clearcoat: low ? 0 : 0.55, dark: 0.04 }; lv.rnd = true;
      Promise.all(ROWS.map(() => ORG.load("exercise_capbed", oo)).concat([ORG.load("exercise_trunk", oo)])).then(os => {
        if (ctx.dead) { os.forEach(o => o.userData.dispose()); return; }
        os.forEach((o, i) => { if (i < 4) { o.position.set(0, ROWS[i].y, 0); o.scale.set(1, ROWS[i].h / CBH, 1); } g.add(o); });
      }).catch(e => console.error(e)); }
    lv.NPt = low ? 120 : 200; const gS = new T.SphereGeometry(1, low ? 8 : 12, low ? 6 : 8);
    lv.pa = pool(T, gS, COL.art, lv.NPt, { roughness: 0.4, emissive: lin(T, COL.art), emissiveIntensity: 0.55 }); lv.pv = pool(T, gS, COL.ven, lv.NPt, { roughness: 0.4, emissive: lin(T, 0x4dabf7), emissiveIntensity: 0.5 });
    [lv.pa, lv.pv].forEach(p => { p.material.depthTest = false; p.material.transparent = true; p.renderOrder = 8; g.add(p); });
    lv.sd = seeds(lv.NPt, 377);
    const P = (x, y, z) => V3(T, x, y, z);
    lv.lab = ROWS.map(R => [P(5.7, R.y + 1.05, 0.4), P(5.7, R.y + 1.05, 0.4), R.t]);
    lv.lab.push(bed ? [P(AX - 0.5, 7.2, 0), P(AX + 0.1, 4.6, 0.5), "aorta"] : [P(AX - 0.2, 7.9, 0), P(AX, 6.6, 0), "aorta"], [P(AX + 3.1, ROWS[3].y - 1.75, 0.8), P(AX + 2.9, ROWS[3].y - 0.5, 0.3), "arteriole"]);
    return lv;
  }
  function updTree(ctx, lv, dt) {
    const v = ctx.v, sd = lv.sd, e = 1 - Math.exp(-dt * 3); let used = 0; lv.ph += dt;
    lv.pa.begin(); lv.pv.begin();
    for (let ri = 0; ri < 4; ri++) {
      const row = lv.rows[ri], R = row.R, Q = Math.max(0.05, v[R.k] || R.q0), kT = cl(Math.pow(Q / R.q0, 0.25), 0.62, 2.15); row.k += (kT - row.k) * e;
      const ra = 0.3 * row.k; row.art.scale.y = row.art.scale.z = ra; row.taper.scale.set(0.7, ra, ra);
      for (let j = 0; j < 6; j++) row.rings[j].scale.set(1, ra + 0.03, ra + 0.03);
      const n = Math.min(lv.NPt - used, cl(Math.round(Q * (ctx.low ? 5 : 7.5)), 2, ctx.low ? 80 : 135)), sp = 0.045 + 0.022 * Math.sqrt(Q), nc = row.caps.length, up = R.y - YB, tot = up + 16 + up;
      for (let j = 0; j < n; j++) { const a = (used + j) * 4, u = fr(lv.ph * sp + sd[a]), d = u * tot, cp = row.caps[Math.floor(sd[a + 1] * nc) % nc], wob = (sd[a + 2] - 0.5); let x, y, z = wob * 0.3, art = true;
        if (d < up) { x = AX + wob * 0.5; y = YB + d; }
        else if (d < up + (X1 - AX)) { x = AX + (d - up); y = R.y + wob * ra * 1.1; z = (sd[a + 3] - 0.5) * ra * 1.1; }
        else if (d < up + (X2 - AX)) { const f = (d - up - (X1 - AX)) / (X2 - X1), b = Math.sin(Math.PI * f); x = X1 + f * (X2 - X1); y = R.y + cp[0] * Math.pow(b, 0.55); z = cp[1] * 1.2 * Math.pow(b, 0.8); art = f < 0.5; }
        else if (d < up + 16) { x = X2 + (d - up - (X2 - AX)); y = R.y + wob * 0.4; art = false; }
        else { x = VX + wob * 0.55; y = R.y - (d - up - 16); art = false; }
        if (lv.rnd) { const c = 1.2, da = d - up, dv = d - up - 16;                                                                     // частиците следват извивката на скулптурата
          if (da > -c && da < c) { const t = (da + c) / (2 * c), q = 1 - t; x = AX + c * t * t + wob * 0.25; y = R.y - c * q * q + wob * 0.2; }
          else if (dv > -c && dv < c) { const t = (dv + c) / (2 * c), q = 1 - t; x = VX - c * q * q + wob * 0.25; y = R.y - c * t * t + wob * 0.2; }
          else if (y < YB + 1.5 && (d < up || d > up + 16)) { const b = 1 - (y - YB) / 1.5; x += (d < up ? 0.45 : -0.45) * b * b; } }
        (art ? lv.pa : lv.pv).add(x, y, z, 0.12, 0, 0, 0); }
      used += n;
    }
    lv.pa.end(); lv.pv.end();
  }

  // ---------- ниво „органи“: бели дробове (HRA) и сърце ----------
  function buildOrgans(ctx, T) {
    const g = new T.Group(), low = ctx.low, real = ctx.real, lv = { g, ready: false, bph: 0, ph: 0, amp: 1.2, pts: null, lab: null };
    const G0 = ctx.G, fake = Object.create(G0); fake.T = T; Object.defineProperty(fake, "dead", { get: () => !!ctx.dead || !!G0.dead });
    try { if (typeof RealHeart === "function") lv.RH = RealHeart(fake, g, new T.Box3(V3(T, -0.45, -1.65, 0.15), V3(T, 1.05, -0.2, 1.45)), { k: 1.2 }); } catch (e) { console.error(e); }
    try { if (typeof RealLungs === "function") lv.RL = RealLungs(T, g, new T.Box3(V3(T, -2.3, -2.05, -1.7), V3(T, 2.3, 1.1, 1.7)), { op: 0.5, G: { ren: ctx.G.ren } }); } catch (e) { console.error(e); }
    const gS = new T.SphereGeometry(1, low ? 8 : 12, low ? 6 : 8), N = low ? 40 : 64;
    const gD = new T.SphereGeometry(1, low ? 10 : 14, low ? 6 : 10); gD.scale(1, 1, 0.55);                       // кръв: сплеснати телца
    const mk = (geo, hex, em, ei) => { const p = pool(T, geo, hex, N, { roughness: 0.4, emissive: lin(T, em || hex), emissiveIntensity: ei }); p.material.depthTest = false; p.material.transparent = true; p.renderOrder = 9; g.add(p); return p; };
    lv.o2 = mk(gS, 0xffa8a8, COL.o2, 0.9); lv.co2 = mk(gS, COL.co2, 0, 0.55); lv.pa = mk(gD, 0xc92a2a, COL.art, 0.3); lv.pv = mk(gD, COL.ven, 0x4dabf7, 0.35); lv.N = N; lv.sd = seeds(N, 55); lv.pO = 0; lv.pC = 0;
    return lv;
  }
  function organsReady(ctx, lv, T) {       // точки за частиците и етикетите, след като и двата модела са заредени
    const RL = lv.RL, RH = lv.RH; if (!RL || !RL.ready || !RH || !RH.ready) return false;
    const H = RH.H; H.root.updateMatrixWorld(true);
    if (!ctx.real) lv.g.traverse(m => { if (m.isMesh && !m.isInstancedMesh && m.material && "clearcoat" in m.material) { m.material.clearcoat = 0; m.material.roughness = 0.9; m.material.envMapIntensity = 0.25; } });
    const d0 = H.deform; H.deform = o => { o.Amp = lv.amp; return d0.call(H, o); };                       // размахът на свиването следва ударния обем
    const w = p => { const q = p.clone(); H.root.localToWorld(q); return [q.x, q.y, q.z]; };
    const anc = j => { const a = H.anch && H.anch[j] && H.anch[j][1]; if (!a || a[1] == null) return null; const B = H.items[a[0]].B; return w(V3(T, B[a[1]], B[a[1] + 1], B[a[1] + 2])); };
    let top = [0, 1.1, 0], ty = -1e9; RL.items.forEach(it => { if (!it.aw) return; for (let i = 0; i < it.B.length; i += 3) if (it.B[i + 1] > ty) { ty = it.B[i + 1]; top = [it.B[i], it.B[i + 1], it.B[i + 2]]; } });
    const hL = [RL.hil.L.x, RL.hil.L.y, RL.hil.L.z], hR = [RL.hil.R.x, RL.hil.R.y, RL.hil.R.z], car = [(hL[0] + hR[0]) / 2, Math.max(hL[1], hR[1]) + 0.32, (hL[2] + hR[2]) / 2];
    const sL = Math.sign(hL[0] - hR[0]) || 1, ao = anc(0) || w(H.avC.clone()), base = w(H.avC.clone()), apex = w(H.apex.clone()), lvp = anc(2) || apex, rvp = anc(3) || apex;
    top[0] = car[0]; top[2] = car[2];
    const zf = Math.max(base[2], ao[2]) + 0.25;
    lv.pts = {
      airL: [[top[0], top[1] + 0.75, top[2]], top, car, hL, [hL[0] + sL * 0.85, hL[1] - 0.25, hL[2]]],
      airR: [[top[0], top[1] + 0.75, top[2]], top, car, hR, [hR[0] - sL * 0.85, hR[1] - 0.25, hR[2]]],
      paL: [[base[0], base[1] + 0.1, zf], [mix(base[0], hL[0], 0.5), hL[1] + 0.12, zf], [hL[0] + sL * 0.35, hL[1] + 0.05, hL[2] + 0.5]],
      paR: [[base[0], base[1] + 0.1, zf], [mix(base[0], hR[0], 0.5), hR[1] + 0.12, zf], [hR[0] - sL * 0.35, hR[1] + 0.05, hR[2] + 0.5]],
      pvL: [[hL[0] + sL * 0.35, hL[1] - 0.22, hL[2] + 0.5], [mix(base[0], hL[0], 0.5), hL[1] - 0.2, zf], [base[0] + sL * 0.1, base[1] - 0.12, zf]],
      pvR: [[hR[0] - sL * 0.35, hR[1] - 0.22, hR[2] + 0.5], [mix(base[0], hR[0], 0.5), hR[1] - 0.2, zf], [base[0] - sL * 0.1, base[1] - 0.12, zf]],
      ao: [[ao[0] - sL * 0.12, ao[1] - 0.35, ao[2]], ao, [ao[0] + sL * 0.42, ao[1] + 0.08, ao[2] - 0.45], [ao[0] + sL * 0.72, ao[1] - 0.55, ao[2] - 0.95], [ao[0] + sL * 0.78, ao[1] - 1.55, ao[2] - 1.05]]
    };
    const P = a => V3(T, a[0], a[1], a[2]), O = (a, x, y, z) => V3(T, a[0] + x, a[1] + y, a[2] + z);
    lv.lab = { trachea: [O(top, 1.0, 0.5, 0), P(top)], rl: [O(hR, -sL * 1.5, 1.55, 0.6), O(hR, -sL * 1.0, 0.7, 1.0)], ll: [O(hL, sL * 1.5, 1.55, 0.6), O(hL, sL * 1.0, 0.7, 1.0)],
      aorta: [O(ao, sL * 0.95, 0.55, 0.3), P(ao)], lv: [O(lvp, sL * 1.0, -0.35, 0.5), P(lvp)], rv: [O(rvp, -sL * 1.05, -0.45, 0.5), P(rvp)],
      lungs: [O(hR, -sL * 1.4, 1.6, 0.6), O(hR, -sL * 1.0, 0.7, 1.0)], heart: [O(apex, sL * 0.9, -0.5, 0.5), P(lvp)], tomus: [O(lv.pts.ao[4], sL * 1.0, 0.25, 0.9), P(lv.pts.ao[4])] };
    lv.ready = true; return true;
  }
  function stream(im, pts, n, sd, off, t, sp, sc) { const o = TMP; for (let j = 0; j < n; j++) { const a = ((off + j) % (sd.length / 4)) * 4, u = fr(t * sp * (0.8 + 0.4 * sd[a + 1]) + sd[a]); path(o, pts, u);
      im.add(o[0] + (sd[a + 2] - 0.5) * 0.07, o[1] + (sd[a + 3] - 0.5) * 0.07, o[2], sc * (u < 0.08 ? u / 0.08 : u > 0.9 ? (1 - u) / 0.1 : 1), sd[a] * 3, sd[a + 1] * 3 + t * 0.8, 0); } }
  function updOrgans(ctx, lv, i, dt) {
    const v = ctx.v, T = ctx.T;
    if (!lv.ready && !organsReady(ctx, lv, T)) { if (lv.RH && lv.RH.ready) lv.RH.update(dt, v.HR || 70); return; }
    if (ctx.labDirty) setLabels(ctx, i);
    const fb = cl(v.fb || 14, 6, 60), VT = cl(v.VT || 0.5, 0.3, 3.2); lv.bph += dt * fb / 60;
    const br = 0.5 - 0.5 * Math.cos(lv.bph * 2 * Math.PI), V = VT * br * 1.15;
    lv.RL.update({ V, dd: 0.085 * V });
    lv.amp = 0.75 + 0.75 * cl((v.SV || 70) / 110, 0.4, 1.5); lv.RH.update(dt, cl(v.HR || 70, 35, 200));
    lv.ph += dt; const t = lv.ph, P = lv.pts, sd = lv.sd, N = lv.N;
    const VE = v.VE || 7, nAir = i === 2 ? 0 : cl(Math.round(6 + VE / 3.2), 6, N / 2 | 0), sn = Math.sin(lv.bph * 2 * Math.PI), kA = dt * (0.5 + 0.012 * VE);
    lv.pO += kA * Math.max(0, sn); lv.pC += kA * Math.max(0, -sn);                              // приливен поток: O₂ напредва при вдишване, CO₂ при издишване
    lv.o2.begin(); lv.co2.begin();
    for (let j = 0; j < nAir; j++) { const a = j * 4, o = TMP, fo = fr(lv.pO + sd[a]), fc = fr(lv.pC + sd[a + 1]);
      path(o, j % 2 ? P.airL : P.airR, fo); lv.o2.add(o[0] + (sd[a + 2] - 0.5) * 0.1, o[1], o[2] + 0.04, 0.062 * Math.min(1, fo / 0.08, (1 - fo) / 0.1), 0, 0, 0);
      path(o, j % 2 ? P.airR : P.airL, 1 - fc); lv.co2.add(o[0] + (sd[a + 3] - 0.5) * 0.1, o[1], o[2] - 0.04, 0.056 * Math.min(1, fc / 0.1, (1 - fc) / 0.08), 0, 0, 0); }
    lv.o2.end(); lv.co2.end();
    const nB = i === 1 ? cl(Math.round((v.CO || 5) * 0.9), 3, 10) : cl(Math.round((v.CO || 5) * 1.5), 5, N / 3 | 0), spB = 0.1 + 0.02 * (v.CO || 5);
    lv.pa.begin(); lv.pv.begin();
    const sB = i === 2 ? 0.043 : 0.056;
    stream(lv.pv, P.paL, nB >> 1, sd, 0, t, spB, sB); stream(lv.pv, P.paR, nB >> 1, sd, 9, t, spB, sB);
    stream(lv.pa, P.pvL, nB >> 1, sd, 17, t, spB, sB); stream(lv.pa, P.pvR, nB >> 1, sd, 26, t, spB, sB);
    if (i !== 1) stream(lv.pa, P.ao, nB, sd, 33, t, spB * 0.9, sB * 1.1);
    lv.pa.end(); lv.pv.end();
  }

  // ---------- сглобяване ----------
  function build(ctx, H) {
    const { G, T } = ctx; H.ctx = ctx; ctx.low = LOW(); ctx.real = REAL(); ctx.small = H.small; ctx.get = H.get; ctx.wrap = G.cv.parentElement; ctx.si = -1; ctx.t = 0; ctx.v = {}; ctx.labels = []; ctx.T = T; ctx.G = G;
    S1K.env(G, { dim: 0.66, exposure: 0.95 });
    ctx.lead = S1K.leaders(T, 8); G.scene.add(ctx.lead.obj);
    ctx.LV = { muscle: buildMuscle(ctx, T), tree: buildTree(ctx, T), organs: buildOrgans(ctx, T) };
    for (const k in ctx.LV) { ctx.LV[k].g.visible = false; G.scene.add(ctx.LV[k].g); }
  }
  const LABS = [["fibre", "myo", "mito", "pcr", "cap", "nuc"], ["trachea", "rl", "ll"], ["aorta", "lv", "rv", "tomus"], null, ["aend", "vend", "rbc", "o2"], ["la", "cap6", "fib6"], ["lungs", "heart", "tomus"]];
  const LNAME = { o2: "O₂", cap6: "cap", fib6: "fibre" };
  function setLabels(ctx, i) {
    const lv = ctx.LV[LEVELS[i]]; ctx.labels.length = 0; ctx.labDirty = false; let list = [];
    if (i === 3) list = lv.lab.map(a => [tr(TX[a[2]]), a[1], a[0]]);
    else if (lv.lab) list = LABS[i].filter(k => lv.lab[k]).map(k => { const n = LNAME[k] || k; return [TX[n] ? tr(TX[n]) : n, lv.lab[k][1], lv.lab[k][0]]; });
    else ctx.labDirty = true;
    ctx.lead.set(list).forEach(x => ctx.labels.push(x));
  }
  function select(ctx, i) {
    ctx.si = i; for (const k in ctx.LV) ctx.LV[k].g.visible = k === LEVELS[i];
    setLabels(ctx, i);
    const cr = ctx.wrap.querySelectorAll(".credit3d");                                         // един общ ред с авторите; вижда се само при органите
    if (cr.length > 1 && !ctx.crOne) { ctx.crOne = 1; cr[0].innerHTML += " · " + cr[1].innerHTML; cr[0].style.bottom = ""; cr[1].remove(); }
    ctx.wrap.querySelectorAll(".credit3d").forEach(c => { c.style.display = LEVELS[i] === "organs" ? "" : "none"; });
    const card = ctx.wrap.closest(".stage-card"), lg = card && card.querySelector(".legend");
    if (lg) lg.innerHTML = legend(i).map(r => '<span><i class="' + (r[2] || "dot") + '" style="background:' + r[0] + '"></i>' + r[1] + "</span>").join("");
  }
  const SM = ["W", "vo2", "dem", "VO2max", "pcr", "la", "HR", "SV", "CO", "VE", "VT", "fb", "Qm", "Qvisc", "Qskin", "Qbrain", "SvO2", "SaO2", "ext", "avd", "pct"];
  function update(ctx, i, dt) {
    const S = (ctx.state = ctx.get() || MOCK()), v = ctx.v, e = ctx.si < 0 ? 1 : 1 - Math.exp(-dt * 4);
    for (const k of SM) { const x = +S[k]; if (!Number.isFinite(x)) continue; v[k] = v[k] == null ? x : v[k] + (x - v[k]) * e; }
    ctx.t += dt;
    if (ctx.si !== i) select(ctx, i);
    const k = LEVELS[i], lv = ctx.LV[k];
    if (k === "muscle") updMuscle(ctx, lv, i, dt); else if (k === "tree") updTree(ctx, lv, dt); else updOrgans(ctx, lv, i, dt);
  }
  function stats(ctx, i) {
    const s = ctx.state; if (!s) return []; const lm = " L/min";
    if (i === 0) return [[tr(TX.sPcr), fx(s.pcr) + " %"], [tr(TX.sVo2), fx(s.vo2, 2) + " / " + fx(s.dem, 2) + lm]];
    if (i === 1) return [[tr(TX.sVe), fx(s.VE) + lm], [tr(TX.sVt), fx(s.VT, 1) + " L × " + fx(s.fb) + "/min"]];
    if (i === 2) return [[tr(TX.sCo), fx(s.CO, 1) + lm], [tr(TX.sHr), fx(s.HR) + "/min × " + fx(s.SV) + " mL"]];
    if (i === 3) return [[tr(TX.sQm), fx(s.Qm, 1) + lm + " · " + fx(s.pQm) + " %"], [tr(TX.sQv), fx(s.Qvisc, 1) + lm]];
    if (i === 4) return [[tr(TX.sAv), fx(s.avd, 1) + " mL/dL"], [tr(TX.sSv), fx(s.SvO2) + " %"]];
    if (i === 5) return [[tr(TX.sLa), fx(s.la, 1) + " mmol/L"], ["pH", fx(s.pH, 2)]];
    return [[tr(TX.sFick), fx(s.vo2, 2) + " = " + fx(s.CO, 1) + " × " + fx(s.avd, 1) + " / 100"], [tr(TX.sPct), fx(s.pct) + " %"]];
  }
  function dispose(ctx) {
    if (!ctx || ctx.dead) return; ctx.dead = true;
    try {
      const sc = ctx.G.scene; S1K.dispose(sc);
      sc.traverse(o => { if (o.isInstancedMesh && o.dispose) o.dispose(); if (o.material) (Array.isArray(o.material) ? o.material : [o.material]).forEach(m => ["normalMap", "metalnessMap", "aoMap", "emissiveMap"].forEach(k => { if (m[k] && !(m[k].userData && m[k].userData.shared)) m[k].dispose(); })); });
      if (sc.environment && sc.environment.dispose && !(sc.environment.userData && sc.environment.userData.shared)) { try { sc.environment.dispose(); } catch (e) { } } sc.environment = null;
    } catch (e) { /* вече изчистено */ }
  }
  (window.SEC3D = window.SEC3D || {})[ID] = {
    mount(wrap, get) {
      const H = { get, small: innerWidth <= 700 };
      const frames = foc.map((f, i) => (H.small ? [mobX[i], f[1], f[2], f[3] * mobile[i], f[4], f[5]] : f));
      const first = frames[0], par = wrap.parentNode, next = wrap.nextSibling; wrap.remove();
      const sv = stageViewer(par, {
        id: wrap.id, title: tr(title), intro: tr(intro), h: parseInt(wrap.style.height, 10) || 460, dur: 9,
        cam: { target: first.slice(0, 3), r: first[3], th: first[4], phi: first[5], fov: 38, min: 2.5, max: 90 },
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
