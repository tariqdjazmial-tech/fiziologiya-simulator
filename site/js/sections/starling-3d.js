/* Starling. Променя се само изображението. Vif и потоците са общи за организма.
   GLB: Diana Liu (скан), yanosen (мрежа), XR Life Science (конфокална микроскопия),
   _Bonehead14 (еритроцит), CC BY 4.0. Олекотяване, срез, променени цветове и релеф.
   PDB: 1AO6, 1CAG, 2JCQ верига B, 1HPN (хепарин като структурна аналогия за ГАГ). */
(function () {
  "use strict";
  const ID = "starling";
  const EN = {},
    L = (bg, en) => {
      if (en) {
        EN[bg] = en;
        (window.__EN = window.__EN || {})[bg] = en;
      }
      return bg;
    };
  const TT = (s) => (typeof window.T === "function" ? window.T(s) : s);
  const isEN = () => window.PHYS_LANG === "en";
  const fx = (x, d) => {
    const s = (isFinite(x) ? +x : 0).toFixed(d);
    return isEN() ? s : s.replace(".", ",");
  };
  const sgn = (x, d) => (x > 0.0005 ? "+" : x < -0.0005 ? "−" : "") + fx(Math.abs(x), d);
  const LOW = () => (typeof LOWGPU !== "undefined" && !!LOWGPU) || (typeof navigator !== "undefined" && navigator.maxTouchPoints > 1);
  const isReal = () => !(typeof MK !== "undefined" && MK.real === false);
  const clamp = (x, a, b) => (x < a ? a : x > b ? b : x);
  const sstep = (a, b, x) => {
    const t = clamp((x - a) / (b - a), 0, 1);
    return t * t * (3 - 2 * t);
  };
  const lin = (T, h) => new T.Color(h).convertSRGBToLinear();
  const RNG = (seed) => {
    let s = seed >>> 0;
    return () => (s = (s * 1664525 + 1013904223) >>> 0) / 4294967296;
  };
  const fr = (x) => x - Math.floor(x);
  const TAU = Math.PI * 2;

  const TX = {
    title: L("От глезена до капилярната стена", "From ankle to capillary wall"),
    intro: L(
      "Обемите и потоците са за целия организъм. Промяната на глезена е илюстративна. Моделите са олекотени и преоцветени. Молекулите и отворите са увеличени.",
      "Volumes and flows are whole-body values. Ankle swelling is illustrative. Models are simplified and recoloured. Molecules and openings are enlarged."
    ),
    load: L("Зареждане на модела…", "Loading the model…"),
    error: L("Моделът не се зареди.", "Model could not be loaded."),
    pit: L("ямка", "pit"),
    protein: L("Белтък", "Protein"),
    flow: L("Кръвоток", "Blood flow"),
    mean: L("Средно", "Mean"),
    art: L("Артериола", "Arteriole"),
    vein: L("Венула", "Venule"),
    valve: L("Клапа", "Valve"),
    gap: L("Цепка", "Cleft")
  };
  const SD = [
    [
      "Глезенът и тъканната течност",
      "The ankle and tissue fluid",
      "Глезен",
      "Ankle",
      "Vif",
      "Vif",
      "Под кожата капилярите филтрират вода, а лимфата я отвежда. Когато нетната филтрация <b>Jv</b> надвиши лимфния поток <b>QL</b>, обемът <b>Vif</b> расте. Следете глезена при промяна на венозното налягане.",
      "Capillaries filter water under the skin and lymph drains it. When net filtration <b>Jv</b> exceeds lymph flow <b>QL</b>, interstitial volume <b>Vif</b> rises. Watch the ankle as venous pressure changes."
    ],
    [
      "От артериола до венула",
      "From arteriole to venule",
      "Капиляри",
      "Capillaries",
      "Pc",
      "Pc",
      "Проследете еритроцитите през разклоненията. Капилярното налягане <b>Pc</b> обикновено пада от 30 до 10 mmHg. Повишете венозното налягане и сравнете Pc в двата края.",
      "Follow red cells through the branches. Capillary pressure <b>Pc</b> normally falls from 30 to 10 mmHg. Raise venous pressure and compare Pc at both ends."
    ],
    [
      "Как гликокаликсът задържа албумина",
      "How the glycocalyx retains albumin",
      "Гликокаликс",
      "Glycocalyx",
      "σ",
      "σ",
      "Водата преминава през цепката между ендотелните клетки. При <b>σ ≈ 1</b> гликокаликсът задържа почти целия албумин. Изберете „Възпаление“ и проследете белтъка при по-ниско σ и по-високо Kf.",
      "Water crosses the cleft between endothelial cells. At <b>σ ≈ 1</b> the glycocalyx retains almost all albumin. Select Inflammation and follow the protein as σ falls and Kf rises."
    ],
    [
      "Четирите сили на Starling",
      "The four Starling forces",
      "Баланс",
      "Balance",
      "Jv",
      "Jv",
      "По класическия модел нетното налягане е <b>(Pc − Pif) − σ(πc − πif)</b>. Отрицателното Pif подпомага филтрацията. При всеки край стрелките отляво надясно са Pc, −Pif, σπif, −σπc. Сините показват резултата.",
      "In the classical model net pressure is <b>(Pc − Pif) − σ(πc − πif)</b>. Negative Pif favours filtration. At each end the arrows read Pc, −Pif, σπif, −σπc from left to right. Blue arrows show the net effect."
    ],
    [
      "Кога гелът задържа водата",
      "When the gel holds water",
      "Интерстициум",
      "Interstitium",
      "Pif",
      "Pif",
      "Между колагеновите снопове гелът задържа течност. Докато <b>Pif &lt; 0</b>, малка промяна в обема повишава налягането рязко. Над 0 mmHg влакната се раздалечават и между тях се събира свободна течност.",
      "Gel retains fluid between collagen bundles. While <b>Pif &lt; 0</b>, a small increase in volume raises pressure sharply. Above 0 mmHg the fibres separate and free fluid collects between them."
    ],
    [
      "Как лимфата поема течност",
      "How lymph takes up fluid",
      "Лимфа",
      "Lymph",
      "QL",
      "QL",
      "При покачване на <b>Pif</b> закотвящите нишки се опъват и отварят припокритите ръбове на ендотела. Течност и белтък навлизат в лимфния капиляр. Намалете лимфния капацитет и проследете потока към колектора.",
      "As <b>Pif</b> rises, anchoring filaments tighten and pull overlapping endothelial flaps open. Fluid and protein enter the lymphatic capillary. Reduce lymphatic capacity and watch flow towards the collector."
    ],
    [
      "Кога глезенът се подува",
      "When the ankle swells",
      "Оток",
      "Oedema",
      "Vif",
      "Vif",
      "Ниският комплайанс, усиленият лимфен отток и измиването на белтъка осигуряват общо около <b>17 mmHg</b> защита. Сравнете „Норма“ и „Сърдечна недостатъчност“. При оток проследете как ямката след натиск бавно се изглажда.",
      "Low compliance, increased lymph flow and protein washdown provide about <b>17 mmHg</b> of protection. Compare Normal with Heart failure. With oedema, watch the indentation left by pressure slowly disappear."
    ]
  ];
  const STG = SD.map((a, i) => {
    const n = i + 1;
    L(a[0], a[1]);
    L(a[2], a[3]);
    L(a[4], a[5]);
    L(a[6], a[7]);
    EN["#. " + a[0]] = "#. " + a[1];
    EN[n + ". " + a[0]] = n + ". " + a[1];
    EN[n + ". " + a[2]] = n + ". " + a[3];
    EN["<span>" + n + "</span>" + a[2]] = "<span>" + n + "</span>" + a[3];
    return { t: a[0], short: a[2], badge: a[4], d: a[6] };
  });
  const LVL = ["leg", "bed", "wall", "balance", "gel", "lym", "leg"];
  const LR = {
    skin: ["#bd8273", L("кожа", "skin")],
    ring: ["#bcdfff", L("контур на глезена", "ankle contour")],
    pit: ["#8a4851", L("ямка след натиск", "pressure indentation")],
    vol: ["#4dabf7", L("обем Vif", "volume Vif")],
    flow: ["#e47d81", L("нетна филтрация", "net filtration")],
    bed: ["linear-gradient(90deg,#c2464a,#763049)", L("капилярно налягане", "capillary pressure")],
    tissue: ["#8f5057", L("околна тъкан", "surrounding tissue")],
    rbc: ["#aa1f2e", L("еритроцити", "red cells")],
    endo: ["#d1807d", L("ендотел", "endothelium")],
    glyc: ["#d5547b", L("гликокаликс", "glycocalyx")],
    water: ["#88d6ff", L("вода", "water")],
    alb: ["#9b79d9", L("албумин", "albumin")],
    hyd: ["#e05158", L("Pc и −Pif", "Pc and −Pif")],
    onc: ["#a78bea", L("σπif и −σπc", "σπif and −σπc")],
    net: ["#4dabf7", L("нетно налягане", "net pressure")],
    col: ["#d3a09a", L("колаген", "collagen")],
    pg: ["#da6a87", L("протеогликанов гел", "proteoglycan gel")],
    free: ["#81c5f4", L("свободна течност", "free fluid")],
    lym: ["#b68398", L("лимфен капиляр", "lymphatic capillary")],
    lymph: ["#87ceff", L("лимфа", "lymph")],
    anc: ["#e3b5b0", L("закотвящи нишки", "anchoring filaments")]
  };
  // stageViewer превежда първоначалната легенда заедно с цветния маркер.
  Object.values(LR).forEach(([c, label]) => {
    const dot = `<i class="dot" style="background:${c}"></i>`;
    L(dot + label, dot + EN[label]);
  });
  const LEGS = [
    ["skin", "ring", "flow", "lymph", "vol"],
    ["bed", "rbc", "water", "tissue"],
    ["endo", "glyc", "alb", "water", "col"],
    ["endo", "rbc", "hyd", "onc", "net", "water", "lym"],
    ["col", "pg", "alb", "free", "tissue"],
    ["lym", "anc", "lymph", "alb", "tissue"],
    ["skin", "ring", "vol", "pit"]
  ];
  const legRows = (i, ed) => LEGS[i].filter((k) => ed || (k !== "pit" && k !== "free")).map((k) => LR[k]);
  const SL = {
    vif: L("Интерстициум", "Interstitium"),
    jv: L("Филтрация Jv", "Filtration Jv"),
    ql: L("Лимфа", "Lymph"),
    ed: L("Оток", "Oedema"),
    mlm: L("mL/min", "mL/min"),
    pca: L("Pc артериален", "Pc arterial"),
    pcv: L("Pc венозен", "Pc venous"),
    pcm: L("Pc средно", "Pc mean"),
    qc: L("Кръвоток", "Blood flow"),
    cp: L("Белтък в плазмата", "Plasma protein"),
    gdl: L("g/dL", "g/dL"),
    gh: L("g/h", "g/h"),
    jp: L("Белтък навън", "Protein out"),
    na: L("Нетно арт.", "Net arterial"),
    nm: L("Нетно средно", "Net mean"),
    nv: L("Нетно вен.", "Net venous"),
    cif: L("Белтък в ИТ", "ISF protein"),
    lrel: L("Лимфа / норма", "Lymph / normal"),
    sft: L("Изразходвана защита", "Safety used")
  };

  // ---------- макет (докато моделът липсва): норма от spec / model-ref ----------
  const MK0 = {
    Vif: 11,
    Mp: 330.6,
    PcA: 30,
    PcV: 10,
    Pcm: 17.3,
    Qc: 100,
    Pif: -3,
    piif: 8,
    Cif: 3.0,
    Cp: 7.41,
    NFPa: 13,
    NFPm: 0.3,
    NFPv: -7,
    JvA: 9.51,
    JvM: 6.0,
    JvV: -13.51,
    Jv: 2,
    QL: 2,
    Lrel: 1,
    Jp: 3.61,
    edema: 0,
    sfC: 0,
    sfL: 0,
    sfW: 0,
    sfT: 0,
    p: { Pv: 8, pic: 28, Kf: 6.67, sig: 1, Lmax: 50, MAP: 93, tone: 100 }
  };
  const KEYS = [
    "Vif",
    "Mp",
    "PcA",
    "PcV",
    "Pcm",
    "Qc",
    "Pif",
    "piif",
    "Cif",
    "Cp",
    "NFPa",
    "NFPm",
    "NFPv",
    "JvA",
    "JvM",
    "JvV",
    "Jv",
    "QL",
    "Lrel",
    "Jp",
    "edema",
    "sfC",
    "sfL",
    "sfW",
    "sfT"
  ];
  const PKEYS = ["Pv", "pic", "Kf", "sig", "Lmax", "MAP", "tone"];
  function MOCK() {
    const M = window.__M && window.__M[ID];
    if (M && M.params0 && M.init && M.derived) {
      try {
        const p = M.params0(),
          s = M.init(p);
        return Object.assign({}, s, M.derived(s, p), { p });
      } catch (e) {
        /* макет */
      }
    }
    return Object.assign({}, MK0, { p: Object.assign({}, MK0.p) });
  }

  // ---------- общи помощници (без заделяне на памет в кадъра) ----------
  let T_ = null;
  const _v = [],
    _q = [],
    _m = [];
  function tmp(T) {
    if (T_ === T) return;
    T_ = T;
    for (let k = 0; k < 8; k++) {
      _v[k] = new T.Vector3();
      _q[k] = new T.Quaternion();
      _m[k] = new T.Matrix4();
    }
    _v.e = new T.Euler();
    _v.s = new T.Vector3();
    _v.Y = new T.Vector3(0, 1, 0);
  }
  const VV = (T, p) => (p.isVector3 ? p.clone() : new T.Vector3(p[0], p[1], p[2]));
  function mkPath(T, pts, n) {
    let P = pts.map((p) => VV(T, p));
    if (n && P.length > 2) P = new T.CatmullRomCurve3(P, false, "centripetal").getPoints(n);
    const N = P.length,
      a = new Float32Array(N * 3),
      c = new Float32Array(N);
    let L0 = 0;
    P.forEach((p, i) => {
      a[3 * i] = p.x;
      a[3 * i + 1] = p.y;
      a[3 * i + 2] = p.z;
      if (i) L0 += p.distanceTo(P[i - 1]);
      c[i] = L0;
    });
    return { a, c, L: L0, N };
  }
  function pathAt(pa, u, o) {
    const d = clamp(u, 0, 1) * pa.L,
      c = pa.c;
    let i = 1;
    while (i < pa.N - 1 && c[i] < d) i++;
    const j = i - 1,
      w = clamp((d - c[j]) / Math.max(1e-9, c[i] - c[j]), 0, 1),
      a = pa.a;
    return o.set(
      a[3 * j] + (a[3 * i] - a[3 * j]) * w,
      a[3 * j + 1] + (a[3 * i + 1] - a[3 * j + 1]) * w,
      a[3 * j + 2] + (a[3 * i + 2] - a[3 * j + 2]) * w
    );
  }
  function lumpy(T, r, x, y, z, seed, sx, sy, sz, amp, seg) {
    const sgm = seg || (LOW() ? 16 : 22),
      g = new T.SphereGeometry(1, sgm, Math.max(8, (sgm * 0.72) | 0)),
      p = g.attributes.position,
      f = 2.3,
      ph = seed * 1.7,
      a = amp == null ? 0.1 : amp;
    for (let i = 0; i < p.count; i++) {
      const X = p.getX(i),
        Y = p.getY(i),
        Z = p.getZ(i),
        d =
          1 +
          a *
            (Math.sin(X * f + ph) * Math.cos(Y * f * 1.3 - Z * f) +
              0.6 * Math.sin(Y * f * 2.3 + Z * f * 1.9 + ph) +
              0.4 * Math.cos(X * f * 3.1 - Y * f * 2.7 + Z * f * 3.7 + ph));
      p.setXYZ(i, X * d * r * (sx || 1) + x, Y * d * r * (sy || 1) + y, Z * d * r * (sz || 1) + z);
    }
    g.computeVertexNormals();
    return g;
  }
  function pool(T, par, geo, mat, max, ro) {
    const m = new T.InstancedMesh(geo, mat, Math.max(1, max));
    m.count = 0;
    m.frustumCulled = false;
    m.instanceMatrix.setUsage(T.DynamicDrawUsage);
    if (ro != null) m.renderOrder = ro;
    par.add(m);
    return { m, k: 0, max: Math.max(1, max) };
  }
  function put(P, pos, s, q) {
    if (P.k >= P.max || s <= 0.0001) return;
    _v.s.set(s, s, s);
    _m[0].compose(pos, q || _q[5], _v.s);
    P.m.setMatrixAt(P.k++, _m[0]);
  }
  function putS(P, pos, sv, q) {
    if (P.k >= P.max) return;
    _m[0].compose(pos, q || _q[5], sv);
    P.m.setMatrixAt(P.k++, _m[0]);
  }
  function endP(P) {
    P.m.count = P.k;
    P.m.instanceMatrix.needsUpdate = true;
    P.k = 0;
  }
  function stream(P, paths, n, o) {
    o = o || {};
    const R = RNG(o.seed || n * 7 + paths.length * 13),
      ph = new Float32Array(n),
      j = new Float32Array(n * 3),
      sp = new Float32Array(n);
    for (let i = 0; i < n; i++) {
      ph[i] = R();
      j[3 * i] = R() * 2 - 1;
      j[3 * i + 1] = R() * 2 - 1;
      j[3 * i + 2] = R() * 2 - 1;
      sp[i] = 0.8 + 0.4 * R();
    }
    return {
      P,
      paths,
      n,
      ph,
      j,
      sp,
      acc: 0,
      jit: o.jit || 0,
      size: o.size || 1,
      fade: o.fade == null ? 0.12 : o.fade,
      spin: o.spin == null ? 1 : o.spin
    };
  }
  function runS(S, cnt, speed, dt, t) {
    S.acc += dt * speed;
    const n = Math.min(S.n, Math.ceil(cnt)),
      v = _v[1],
      q = _q[1],
      e = _v.e,
      NP = S.paths.length;
    for (let i = 0; i < n; i++) {
      const u = fr(S.ph[i] + S.acc * S.sp[i]),
        pa = S.paths[i % NP];
      pathAt(pa, u, v);
      if (S.jit) {
        const w = Math.sin(u * Math.PI);
        v.x += S.jit * S.j[3 * i] * w;
        v.y += S.jit * S.j[3 * i + 1] * w;
        v.z += S.jit * S.j[3 * i + 2] * w;
      }
      const f = S.fade > 0 ? Math.min(1, u / S.fade, (1 - u) / S.fade) : 1;
      e.set(S.j[3 * i] * 3 + t * S.spin * S.j[3 * i + 1], S.j[3 * i + 1] * 3 + t * S.spin * 0.7, S.j[3 * i + 2] * 3);
      q.setFromEuler(e);
      put(S.P, v, S.size * f * Math.min(1, cnt - i), q);
    }
  }
  function stdOnly(o) {
    const r = Object.assign({}, o);
    ["clearcoat", "clearcoatRoughness", "sheen", "transmission"].forEach((k) => delete r[k]);
    return r;
  }
  function physMat(T, hex, o, real) {
    o = o || {};
    if (!real) return new T.MeshStandardMaterial(Object.assign({ color: lin(T, hex), roughness: 0.7, metalness: 0 }, stdOnly(o)));
    return new T.MeshPhysicalMaterial(
      Object.assign({ color: lin(T, hex), roughness: 0.55, metalness: 0, clearcoat: LOW() ? 0 : 0.55, clearcoatRoughness: 0.3, envMapIntensity: 0.8 }, o)
    );
  }
  const ld = (ctx, T, url) =>
    typeof MK !== "undefined" && MK.loadMesh ? MK.loadMesh(T, url).then((g) => (ctx.dead ? null : g.clone())) : Promise.reject(new Error("MK"));
  function scaleBar(T, len, label, size) {
    try {
      if (window.S1K && S1K.scale) return S1K.scale(T, len, label, { size: size || 0.4, th: len * 0.012 });
    } catch (e) {
      /* без линийка */
    }
    return null;
  }
  function lvl(ctx, G, key, base) {
    const g = new ctx.T.Group();
    g.name = "lv_" + key;
    G.scene.add(g);
    ctx.LV[key] = { g, base };
    g.scale.setScalar(base);
    return g;
  }
  function rbcGeo(T) {
    const pr = [],
      h = (r) => 0.5 * Math.sqrt(Math.max(0, 1 - r * r)) * (0.207 + 2.003 * r * r - 1.123 * r * r * r * r);
    for (let j = 0; j <= 10; j++) pr.push(new T.Vector2(Math.max(0.001, j / 10), h(j / 10)));
    for (let j = 10; j >= 0; j--) pr.push(new T.Vector2(Math.max(0.001, j / 10), -h(j / 10)));
    const g = new T.LatheGeometry(pr, 16);
    g.computeVertexNormals();
    return g;
  }

  function mesh(parent, geo, mat) {
    const m = new THREE.Mesh(geo, mat);
    parent.add(m);
    return m;
  }
  // Параметрична повърхност с непрекъснати UV. За срезовете се моделират и двете лица и ръбът.
  function sheet(n, m, sample) {
    const T = THREE,
      p = [],
      uv = [],
      idx = [],
      colours = [];
    for (let i = 0; i <= n; i++)
      for (let j = 0; j <= m; j++) {
        const u = i / n,
          v = j / m,
          a = sample(u, v);
        p.push(a[0], a[1], a[2]);
        uv.push(u, v);
        if (a[3]) colours.push(a[3].r, a[3].g, a[3].b);
        if (i && j) {
          const k = i * (m + 1) + j;
          idx.push(k - m - 2, k - 1, k, k, k - m - 1, k - m - 2);
        }
      }
    const g = new T.BufferGeometry();
    g.setAttribute("position", new T.Float32BufferAttribute(p, 3));
    g.setAttribute("uv", new T.Float32BufferAttribute(uv, 2));
    if (colours.length) g.setAttribute("color", new T.Float32BufferAttribute(colours, 3));
    g.setIndex(idx);
    g.computeVertexNormals();
    return g;
  }
  // Една мраморна карта за цвят, грапавост и релеф. Периодични октави и фини влакна.
  function texture(T, cells) {
    const canvas = document.createElement("canvas"),
      n = 512,
      rnd = RNG(8902);
    canvas.width = canvas.height = n;
    const c = canvas.getContext("2d"),
      d = c.createImageData(n, n),
      field = new Float32Array(n * n);
    for (let step = 64; step >= 1; step /= 2) {
      const w = n / step,
        grid = Float32Array.from({ length: w * w }, () => rnd() - 0.5);
      for (let y = 0; y < n; y++) {
        const a = ((y / step) | 0) * w,
          b = (a + w) % (w * w),
          f = sstep(0, 1, fr(y / step));
        for (let x = 0; x < n; x++) {
          const i = (x / step) | 0,
            j = (i + 1) % w,
            h = sstep(0, 1, fr(x / step));
          field[y * n + x] +=
            ((grid[a + i] * (1 - h) + grid[a + j] * h) * (1 - f) + (grid[b + i] * (1 - h) + grid[b + j] * h) * f) * (step === 1 ? 40 : 57);
        }
      }
    }
    for (let i = 0; i < field.length; i++) {
      const k = 4 * i,
        v = field[i];
      d.data[k] = 221 + 0.7 * v;
      d.data[k + 1] = 202 + v;
      d.data[k + 2] = 207 + v;
      d.data[k + 3] = 255;
    }
    c.putImageData(d, 0, 0);
    if (cells) {
      // Издължени ядра по хода на ендотела и неравни междуклетъчни граници.
      for (let y = 0; y <= 8; y++) {
        const edge = (x) => 64 * y + 9 * Math.sin(x * 0.037 + y) + 4 * Math.sin(x * 0.074 - y);
        for (let j = 0; j < 4; j++) {
          const x = j * 128 + (y % 2) * 64;
          c.beginPath();
          c.moveTo(x, edge(x));
          c.bezierCurveTo(x - 22, edge(x) + 19, x + 21, edge(x) + 47, x, edge(x) + 64);
          c.lineWidth = 2;
          c.strokeStyle = "rgba(71,10,30,.32)";
          c.stroke();
          c.save();
          c.translate(x + 60 + rnd() * 12, edge(x + 64) + 29);
          c.rotate(0.37 * rnd() - 0.18);
          c.scale(2.2, 1);
          const g = c.createRadialGradient(0, 0, 1, 0, 0, 14);
          g.addColorStop(0, "rgba(78,25,70,.88)");
          g.addColorStop(0.61, "rgba(108,35,78,.7)");
          g.addColorStop(1, "rgba(108,35,78,0)");
          c.fillStyle = g;
          c.fillRect(-14, -14, 28, 28);
          c.restore();
        }
        c.beginPath();
        for (let x = 0; x <= 512; x += 2) c.lineTo(x, edge(x));
        c.lineWidth = 3;
        c.strokeStyle = "rgba(94,23,39,.45)";
        c.stroke();
      }
    }
    const map = new T.CanvasTexture(canvas);
    map.wrapS = map.wrapT = T.RepeatWrapping;
    return map;
  }
  function tissue(ctx, colour, cells, opt) {
    const T = ctx.T,
      map = cells ? ctx.endo : ctx.grain;
    return physMat(
      T,
      colour,
      Object.assign(
        {
          map,
          side: T.DoubleSide,
          roughness: 0.73,
          roughnessMap: map,
          bumpMap: ctx.real ? map : null,
          bumpScale: cells ? 0.013 : 0.009,
          clearcoat: ctx.low ? 0 : 0.5,
          envMapIntensity: 0.48
        },
        opt
      ),
      ctx.real
    );
  }
  function planar(g, scale) {
    const p = g.attributes.position,
      uv = new Float32Array(p.count * 2);
    for (let i = 0; i < p.count; i++) {
      uv[2 * i] = (p.getX(i) + p.getZ(i) * 0.72) * scale;
      uv[2 * i + 1] = (p.getY(i) + 0.25 * p.getZ(i)) * scale;
    }
    g.setAttribute("uv", new THREE.BufferAttribute(uv, 2));
    return g;
  }
  // Работим върху копие на скана, за да не деформираме кеша на ORG.
  function scan(ctx, id, apply) {
    ORG.load(id)
      .then((o) => {
        let geo;
        o.traverse((m) => {
          if (m.isMesh) {
            if (!ctx.dead && !geo) geo = m.geometry.clone();
            m.material.dispose();
          }
        });
        if (!geo) return;
        if (!geo.attributes.normal) geo.computeVertexNormals();
        const col = geo.attributes.color;
        if (col) {
          const rgb = new Float32Array(col.count * 3),
            c = new THREE.Color(),
            k = col.normalized ? 1 / 255 : 1;
          for (let i = 0; i < col.count; i++)
            c.setRGB(k * col.getX(i), k * col.getY(i), k * col.getZ(i))
              .convertSRGBToLinear()
              .toArray(rgb, 3 * i);
          geo.setAttribute("color", new THREE.BufferAttribute(rgb, 3));
        }
        apply(geo);
      })
      .catch((e) => {
        if (!ctx.dead) {
          console.warn(ID, id, e);
          if (id === "starling_leg") ctx.msg.textContent = TT(TX.error);
        }
      });
  }
  function proteins(ctx, T) {
    const models = {};
    // Схематични заместители само докато се зареждат повърхностите или при MK.real=false.
    for (const key of ["alb", "gag", "ha", "collagen", "rbc"]) {
      const blood = key === "rbc",
        alb = key === "alb";
      const url = "m/mol/" + (alb ? "alb_x" : "starling_" + key) + ".txt";
      const geo = blood
        ? rbcGeo(T)
        : alb
          ? lumpy(T, 4, 0, 0, 0, 3, 1, 0.8, 1.1, 0.1, 10)
          : sheet(10, 5, (u, v) => [(u - 0.5) * 6, Math.cos(v * TAU) * 0.6 + 0.22 * Math.sin(u * 15), Math.sin(v * TAU) * 0.6]);
      const colour = { rbc: 0xa31526, alb: 0x7547ad, gag: 0xb53358, collagen: 0xa4615f, ha: 0xb44f69 }[key];
      const mat = physMat(T, colour, { roughness: 0.71, side: blood ? T.FrontSide : T.DoubleSide, envMapIntensity: 0.55 }, ctx.real);
      const items = [];
      models[key] = (g, n) => {
        const p = pool(T, g, geo, mat, n);
        items.push(p);
        return p;
      };
      function replace(g) {
        if (!g || ctx.dead) return;
        g.center();
        g.computeVertexNormals();
        if (!alb) {
          const size = g.boundingBox.getSize(new T.Vector3()),
            s = blood ? 2 / Math.max(size.x, size.y, size.z) : 6 / size.x;
          if (blood && size.z < Math.min(size.x, size.y)) g.rotateX(Math.PI / 2);
          if (blood && size.x < Math.min(size.y, size.z)) g.rotateZ(Math.PI / 2);
          g.scale(s, s, s);
        }
        items.forEach((p) => {
          p.m.geometry = g;
        });
        geo.dispose();
      }
      if (ctx.real) {
        if (blood) scan(ctx, "rbc", replace);
        else
          ld(ctx, T, url)
            .then(replace)
            .catch((e) => console.warn(ID, url, e));
      }
    }
    ctx.models = models;
  }
  function water(ctx, g, n) {
    const T = ctx.T;
    return pool(
      T,
      g,
      new T.SphereGeometry(1, 8, 5),
      physMat(T, 0x73c9ff, { roughness: 0.25, transparent: true, opacity: 0.84, depthWrite: false }, ctx.real),
      n,
      4
    );
  }
  // Къси застъпени молекулярни сегменти по гладка пространствена крива.
  function chain(pool, points, n, w) {
    const T = THREE,
      curve = new T.CatmullRomCurve3(points.map((p) => VV(T, p))),
      axis = new T.Vector3(1, 0, 0);
    let a = curve.getPointAt(0);
    for (let i = 1; i <= n; i++) {
      const b = curve.getPointAt(i / n),
        d = b.clone().sub(a),
        l = d.length();
      putS(pool, a.add(b).multiplyScalar(0.5), _v.s.set(l * 0.195, w, w), _q[0].setFromUnitVectors(axis, d.normalize()));
      a = b;
    }
  }
  function scale(g, len, text, x, y, z) {
    const sc = scaleBar(THREE, len, text, len * 0.31);
    if (sc) {
      sc.position.set(x, y, z);
      g.add(sc);
    }
  }

  // Сканът е в mm, ходилото лежи върху y=0. Двете морф цели имат собствени нормали.
  function buildLeg(ctx, T, G) {
    const g = lvl(ctx, G, "leg", 0.014),
      foot = new T.Group();
    foot.position.set(-6, -181, -28);
    g.add(foot);
    const shade = document.createElement("canvas");
    shade.width = shade.height = 128;
    const c = shade.getContext("2d"),
      gradient = c.createRadialGradient(64, 64, 1, 64, 64, 64);
    gradient.addColorStop(0, "rgba(0,0,0,.95)");
    gradient.addColorStop(0.5, "rgba(0,0,0,.55)");
    gradient.addColorStop(1, "rgba(0,0,0,0)");
    c.fillStyle = gradient;
    c.fillRect(0, 0, 128, 128);
    const shadow = new T.MeshBasicMaterial({ map: new T.CanvasTexture(shade), transparent: true, depthWrite: false });
    for (const [x, z, w, h] of [
      [12, 54, 206, 392],
      [0, -29, 103, 160],
      [12, 104, 140, 179]
    ]) {
      const m = mesh(foot, new T.PlaneGeometry(w, h), shadow);
      m.position.set(x, -1, z);
      m.rotation.x = -Math.PI / 2;
    }
    scan(ctx, "starling_leg", (geo) => {
      planar(geo, 0.008);
      const p = geo.attributes.position,
        v = new T.Vector3(),
        target = new T.Vector3(),
        pit = new T.Vector3();
      let min = Infinity;
      for (let i = 0; i < p.count; i++) {
        v.fromBufferAttribute(p, i);
        const d = (v.x + 19) ** 2 + (v.y - 133) ** 2 + (v.z - 13) ** 2;
        if (d < min) {
          min = d;
          pit.copy(v);
        }
      }
      geo.morphAttributes.position = [];
      geo.morphAttributes.normal = [];
      for (let k = 0; k < 2; k++) {
        const surface = new T.BufferGeometry();
        surface.setIndex(geo.index);
        const a = p.clone();
        for (let i = 0; i < p.count; i++) {
          v.fromBufferAttribute(p, i);
          const lift = sstep(2, 65, v.y),
            shin = sstep(46, 105, v.y),
            lower = 1 - sstep(133, 315, v.y);
          const dx = v.x - 0.07 * (v.y - 90),
            dz = v.z + 10;
          if (k === 0) {
            const swell = lift * lower * (1 - sstep(49, 150, v.z));
            // Радиално разширяване и повдигане на гърба на стъпалото. Ходилото остава опряно.
            const taper = clamp(37 / Math.max(20, Math.hypot(dx, dz * 0.8)), 0.72, 1.33);
            target.set(dx * 0.66 * taper, (1 - shin) * 13, dz * 0.42 * taper * shin).multiplyScalar(swell);
          } else {
            const r = v.distanceToSquared(pit) / 155;
            target.set(7, 0, -8).multiplyScalar(Math.exp(-r) - 0.14 * Math.exp(-r * 0.25));
          }
          v.add(target);
          a.setXYZ(i, v.x, v.y, v.z);
        }
        surface.setAttribute("position", a);
        surface.computeVertexNormals();
        geo.morphAttributes.position.push(a);
        geo.morphAttributes.normal.push(surface.attributes.normal);
      }
      const mat = tissue(ctx, 0xfff6f3, false, {
        vertexColors: true,
        morphTargets: true,
        morphNormals: true,
        map: null,
        roughness: 0.81,
        bumpScale: 0.00063,
        clearcoat: 0,
        side: T.DoubleSide,
        envMapIntensity: 0.48
      });
      const rgb = geo.attributes.color,
        base = lin(T, 0xbf816f);
      for (let i = 0; i < rgb.count; i++) {
        const weight = 0.23 + 0.15 * sstep(6, 40, p.getY(i));
        rgb.setXYZ(
          i,
          rgb.getX(i) * (1 - weight) + base.r * weight,
          rgb.getY(i) * (1 - weight) + base.g * weight,
          rgb.getZ(i) * (1 - weight) + base.b * weight
        );
      }
      ctx.leg = mesh(foot, geo, mat);
      const pts = [];
      for (let j = 0; j <= 100; j++) pts.push(new T.Vector3(30 * Math.cos((TAU * j) / 100), 0, 46 * Math.sin((TAU * j) / 100)));
      const ring = (ctx.ring = new T.Line(
        new T.BufferGeometry().setFromPoints(pts),
        new T.LineDashedMaterial({ color: 0xbcdfff, dashSize: 5, gapSize: 2, transparent: true, opacity: 0.88 })
      ));
      ring.position.set(4, 121, -11);
      ring.computeLineDistances();
      foot.add(ring);
      ctx.msg.remove();
    });
  }
  function updLeg(ctx, S, t) {
    if (!ctx.leg) return;
    const sw = clamp((S.Vif - 11) * 0.018 + 0.86 * Math.sqrt(S.edema / 5.5), -0.03, 1.45),
      ph = fr(t / 5.5);
    ctx.leg.morphTargetInfluences[0] = sw;
    ctx.leg.morphTargetInfluences[1] = sstep(1, 3.5, S.edema) * sstep(0, 0.08, ph) * (1 - sstep(0.08, 0.92, ph));
    ctx.ring.scale.set(1 + sw * 0.88, 1, 1 + sw * 0.43);
  }

  // Проекция на централните линии от модела на yanosen, след завъртане на 45°.
  // prettier-ignore
  const ROUTES = [
    [[-10.12,-1.82],[-9.78,-1.6],[-9.22,-1.62],[-7.66,-0.78],[-6.48,-0.34],[-6.1,-0.68],[-4.62,-0.84],[-4.34,-0.6],[-2.86,-0.18],[-0.98,-0.16],[-0.82,-0.3],[0.52,-0.36],[0.6,-0.26],[1.8,0.18],[1.94,0.32],[2.66,0.32],[3.02,-0.02],[4.72,-0.3],[4.94,-0.52],[6.16,-0.34],[6.4,-0.14],[7.76,-0.44],[8.78,-0.94],[9.7,-1.66],[9.94,-1.82]],
    [[-10.12,-1.82],[-9.78,-1.6],[-9.26,-1.64],[-7.36,-0.64],[-6.46,-0.34],[-6.16,0.2],[-5.28,0.74],[-5.14,1.06],[-4.8,1.28],[-4.6,1.12],[-3.56,1.12],[-2.92,1.32],[-2.8,1.46],[-1.18,1.28],[-0.9,1.46],[-0.04,1.66],[0.14,1.78],[1.54,1.7],[1.72,1.54],[2.34,1.42],[2.94,1.42],[3.66,1.56],[3.84,1.46],[4.04,1.68],[4.8,1.5],[5.3,1.22],[5.96,0.66],[6.42,-0.14],[7.76,-0.44],[8.34,-0.68],[9.24,-1.28],[9.56,-1.64],[9.7,-1.66],[9.94,-1.82]],
    [[-10.12,-1.82],[-9.78,-1.6],[-9.22,-1.62],[-7.36,-0.64],[-6.44,-0.34],[-6.1,-0.68],[-4.62,-0.84],[-4.4,-1.14],[-3.68,-1.36],[-3.22,-1.24],[-2.1,-1.22],[-1.6,-1.04],[-0.64,-1.24],[0.94,-1.28],[1.28,-1.16],[1.54,-1.4],[2.28,-1.58],[2.5,-1.74],[3.2,-1.58],[4.14,-1.16],[4.7,-0.86],[4.96,-0.5],[6.16,-0.34],[6.44,-0.14],[7.76,-0.44],[8.34,-0.68],[9.7,-1.66],[9.94,-1.82]],
    [[-10.12,-1.82],[-9.78,-1.6],[-9.26,-1.64],[-7.36,-0.64],[-6.44,-0.34],[-6.16,0.2],[-5.32,0.74],[-4.98,0.52],[-2.66,0.42],[-2.36,0.26],[-0.32,0.8],[0.6,0.78],[0.82,1.08],[1.26,1.42],[1.36,1.68],[2.16,1.94],[2.72,2.26],[2.92,2.48],[3.04,2.48],[3.84,2.16],[4.08,1.68],[4.9,1.46],[5.46,1.1],[6.1,0.5],[6.42,-0.14],[7.76,-0.44],[8.34,-0.68],[9.24,-1.28],[9.56,-1.64],[9.7,-1.66],[9.94,-1.82]],
    [[-10.12,-1.82],[-9.78,-1.6],[-9.22,-1.62],[-7.36,-0.64],[-6.46,-0.34],[-6.1,-0.68],[-4.6,-0.84],[-4.46,-1.1],[-3.66,-1.36],[-3.52,-1.6],[-3.3,-1.74],[-2.28,-2.18],[-1.8,-2.26],[-1.12,-1.74],[-0.4,-1.94],[0.64,-1.74],[0.9,-1.28],[1.28,-1.16],[2.78,-0.26],[3.0,0.0],[4.72,-0.3],[4.92,-0.52],[6.16,-0.34],[6.4,-0.14],[7.26,-0.3],[8.52,-0.78],[9.7,-1.66],[9.94,-1.82]],
    [[-10.12,-1.82],[-9.78,-1.6],[-9.26,-1.64],[-7.36,-0.64],[-6.46,-0.34],[-6.28,0.08],[-5.8,0.46],[-5.26,0.74],[-5.14,1.06],[-4.76,1.28],[-4.62,1.54],[-3.92,1.94],[-3.58,2.0],[-3.44,2.22],[-3.0,2.44],[-1.84,2.86],[-1.3,2.92],[-0.9,3.12],[0.1,3.26],[0.9,3.26],[2.46,2.9],[2.82,2.72],[2.96,2.48],[3.28,2.44],[3.78,2.2],[4.06,1.68],[5.06,1.38],[5.86,0.76],[6.1,0.5],[6.42,-0.14],[7.76,-0.44],[8.34,-0.68],[9.24,-1.28],[9.56,-1.64],[9.7,-1.66],[9.94,-1.82]],
  ];
  const bend = (x, y) => 0.3 * Math.sin(x * 0.57 + y * 0.51) + 0.11 * Math.cos(1.42 * y - 0.6 * x);
  function buildBed(ctx, T, G) {
    const g = lvl(ctx, G, "bed", 0.43),
      paths = ROUTES.map((r) =>
        mkPath(
          T,
          r.map(([x, y]) => [x, -y * 1.36, bend(x, -y)]),
          90
        )
      );
    const b = (ctx.bed = {
      paths,
      rbc: ctx.models.rbc(g, 48),
      phase: 0,
      water: water(ctx, g, 78),
      streams: [],
      pa: { value: 30 },
      pv: { value: 10 },
      tone: { value: 1 }
    });
    scan(ctx, "starling_bed", (geo) => {
      geo.rotateZ(Math.PI / 4);
      geo.scale(2, 2, 2);
      geo.translate(1.4, 0, 0);
      const p = geo.attributes.position;
      for (let i = 0; i < p.count; i++) {
        const x = p.getX(i),
          y = p.getY(i);
        p.setXYZ(i, x, y * 1.36, p.getZ(i) * 1.16 + bend(x, y));
      }
      geo.computeVertexNormals();
      planar(geo, 0.15);
      const m = tissue(ctx, 0xc95254, true, { transparent: true, depthWrite: false, side: T.FrontSide, roughness: 0.63 });
      m.onBeforeCompile = (sh) => {
        Object.assign(sh.uniforms, { pa: b.pa, pv: b.pv, tone: b.tone });
        sh.vertexShader =
          "varying float vAlong;uniform float tone;\n" +
          sh.vertexShader.replace(
            "#include <begin_vertex>",
            `#include <begin_vertex>
          vAlong=smoothstep(-8.,8.,position.x);
          transformed+=normal*tone*(1.-smoothstep(-9.,-6.3,position.x));`
          );
        sh.fragmentShader =
          "varying float vAlong;uniform float pa,pv;\n" +
          sh.fragmentShader
            .replace(
              "#include <color_fragment>",
              `#include <color_fragment>
          float pc=clamp((mix(pa,pv,vAlong)-5.)/37.,0.,1.);
          diffuseColor.rgb*=mix(vec3(.32,.49,.94),vec3(1.48,.69,.57),pc);`
            )
            .replace(
              "#include <dithering_fragment>",
              `#include <dithering_fragment>
          gl_FragColor.a=.44+.55*pow(1.-abs(dot(normalize(vNormal),normalize(vViewPosition))),.7);`
            );
      };
      mesh(g, geo, m).renderOrder = 2;
    });
    const rnd = RNG(711);
    for (let j = 0; j < 3; j++) {
      const tracks = [];
      for (let k = 0; k < 26; k++) {
        const a = pathAt(paths[k % paths.length], 0.17 + 0.22 * (j + rnd()), new T.Vector3());
        tracks.push(mkPath(T, [a, [a.x + 0.18 * rnd(), a.y + (k % 2 ? 1 : -1) * (0.69 + rnd()), a.z + 0.55]], 0));
      }
      b.streams.push(stream(b.water, tracks, 26, { size: 0.071, seed: 26 + j }));
    }
    scale(g, 2, "20 µm", 5.2, -5.1, 0);
  }
  const flux = (S, j) => (j === 0 ? S.JvA : j === 1 ? S.JvM : S.JvV);
  function runWater(b, S, dt, t) {
    for (let j = 0; j < 3; j++) {
      const J = flux(S, j),
        n = b.streams[j].n;
      runS(b.streams[j], n * clamp(Math.abs(J) / 25, 0, 1), Math.sign(J) * (0.24 + 0.004 * Math.min(65, Math.abs(J))), dt, t);
    }
    endP(b.water);
  }
  function updBed(ctx, S, dt, t) {
    const b = ctx.bed;
    b.pa.value = S.PcA;
    b.pv.value = S.PcV;
    b.tone.value = clamp(1 - S.tone / 100, -0.7, 0.65) * 0.62;
    b.phase += dt * 0.00087 * S.Qc;
    for (let j = 0; j < 48; j++) {
      const u = fr(j / 48 + b.phase),
        v = pathAt(b.paths[j % 6], u, _v[0]);
      const r = 0.173 * (0.85 + 0.46 * sstep(5, 8, Math.abs(v.x))) * sstep(0, 0.05, Math.min(u, 1 - u));
      put(b.rbc, v, r, _q[1].setFromEuler(_v.e.set(0.78 + 0.28 * Math.sin(t + j), 0.6, j * 0.79)));
    }
    endP(b.rbc);
    runWater(b, S, dt, t);
  }

  // Сегментирана периваскуларна тъкан от конфокална микроскопия, зад фокалната равнина.
  function backdrop(ctx) {
    scan(ctx, "starling_isf", (geo) => {
      geo.translate(-7.87, -7.87, -2.5);
      planar(geo, 0.32);
      // Първо най-близкият срез в дълбочина, после цветът. Така алфата не се натрупва по триъгълниците.
      const depth = new THREE.MeshBasicMaterial({ side: THREE.DoubleSide, colorWrite: false });
      const m = tissue(ctx, 0xc2949f, false, { vertexColors: true, roughness: 0.88, transparent: true, opacity: 0.66, depthWrite: false });
      m.onBeforeCompile = (sh) => {
        sh.vertexShader = "varying vec2 vPos;\n" + sh.vertexShader.replace("#include <begin_vertex>", "#include <begin_vertex>\nvPos=position.xy;");
        sh.fragmentShader =
          "varying vec2 vPos;\n" +
          sh.fragmentShader.replace(
            "#include <dithering_fragment>",
            "#include <dithering_fragment>\ngl_FragColor.a*=1.-smoothstep(3.3,7.82,length(vPos));"
          );
      };
      for (const name of ["bed", "balance", "gel", "lym"]) {
        const layer = mesh(ctx.LV[name].g, geo, m);
        layer.renderOrder = -3;
        layer.scale.set(1.74, 0.94, 1);
        layer.position.z = -2.4;
        layer.rotation.z = -0.48;
        const pre = mesh(layer, geo, depth);
        pre.renderOrder = -4;
      }
    });
  }

  // Цепка в напречен срез. Една единица е 16 nm, луменът е отгоре.
  const centre = (y) => 0.29 * Math.sin(-y * 1.36 + 0.25);
  const neck = (y) => 0.57 - 0.35 * Math.exp(-Math.pow((y + 0.26) * 3, 2));
  const ridge = (x, z) => 0.24 * Math.sin(0.93 * x + 0.27 * z) + 0.115 * Math.sin(2.4 * x + z) + 0.075 * Math.sin(5 * z - 0.6 * x);
  function buildWall(ctx, T, G) {
    const g = lvl(ctx, G, "wall", 0.43),
      rnd = RNG(321);
    const w = (ctx.wall = { sides: [], alb: ctx.models.alb(g, 31), water: water(ctx, g, 42), brown: [] });
    const cyt = tissue(ctx, 0xbe655e, false, { bumpScale: 0.026 }),
      mem = tissue(ctx, 0xdf7969, false, { roughness: 0.58 });
    for (const sign of [-1, 1]) {
      const side = new T.Group();
      g.add(side);
      const pt = (u, v, z, extra) => {
        const x = sign * 10.4 * u,
          y = 1.14 - 3.86 * v,
          r = ridge(x, z) * sstep(0, 2, u * 10.4);
        return [
          x + centre(y) + sign * (neck(y) + extra + 0.18 * Math.cos(z * 1.2) * Math.sin(v * Math.PI) ** 2),
          y + r + (0.5 - v) * 0.45 * Math.sin(u * 4.2),
          z + 0.14 * Math.cos(u * 14 + v * 3)
        ];
      };
      const face = sheet(70, 40, (u, v) => {
        const p = pt(u, v, 1.65, 0.035),
          edge = Math.min(u * 10, v * 4, 4 - 4 * v);
        p[2] += (0.18 + 0.048 * Math.sin(p[0] * 3 + p[1] * 5)) * sstep(0, 0.29, edge);
        return [...p, lin(T, 0xffffff).multiplyScalar(0.48 + 0.6 * sstep(0, 0.65, edge))];
      });
      cyt.vertexColors = true;
      mesh(side, face, cyt);
      // Нагънати ръбове по цялата дълбочина на цепката.
      for (const v of [0, 1]) {
        mesh(
          side,
          sheet(70, 24, (u, k) => {
            const p = pt(u, v, -2.1 + 3.75 * k, 0.035);
            p[1] += (v === 1 ? -1 : 1) * (0.15 - 0.15 * sstep(0.94, 1, k));
            return p;
          }),
          mem
        );
      }
      mesh(
        side,
        sheet(40, 18, (v, k) => pt(0, v, -2.1 + 3.75 * k, 0.035)),
        mem
      );
      // Два реда коралови липидни глави по открития ръб на мембраната.
      const lipids = pool(T, side, new T.SphereGeometry(1, 6, 4), mem, 210);
      for (let j = 0; j < 105; j++)
        for (let k = 0; k < 2; k++) {
          const point = pt(j / 105, 0, 1.56 - 0.13 * k, 0.035);
          put(lipids, _v[1].set(point[0], point[1] + 0.09, point[2]), 0.061);
        }
      endP(lipids);
      const n = ctx.low ? 29 : 44,
        brush = ctx.models.gag(side, n * 7);
      for (let i = 0; i < n; i++) {
        const x = 0.15 + 9.55 * fr(0.618 * i + 0.04),
          a = pt(x / 10.4, 0, 1.33 - 3.2 * rnd(), 0);
        const h = 1.1 + 1.32 * rnd(),
          dx = 0.65 * (rnd() - 0.5),
          z = a[2];
        const b = [a[0] + dx, a[1] + h, z + 0.3 * (rnd() - 0.5)];
        chain(brush, [a, [a[0] - 0.13, a[1] + h * 0.57, z + 0.1], b], 3, 0.145);
        for (let j = 0; j < 4; j++) {
          const f = 0.43 + j * 0.17,
            p = [a[0] + dx * f - 0.08, a[1] + h * f, z];
          chain(brush, [p, [p[0] + (j % 2 ? 1 : -1) * (0.29 + 0.3 * rnd()), p[1] + 0.36, p[2] + rnd() - 0.5]], 1, 0.122);
        }
      }
      endP(brush);
      w.sides.push({ side, sign, brush, n });
    }
    const base = ctx.models.collagen(g, 84);
    for (let i = 0; i < 6; i++) {
      const pts = [];
      for (let j = -6; j <= 6; j++)
        pts.push([j * 1.78, -3.03 - 0.119 * i + ridge(j * 1.78, 1.33 - 0.39 * i) * 0.63 - 0.24 * Math.sin(j * 0.72 * 1.16), 1.33 - 0.39 * i]);
      chain(base, pts, 14, 0.22);
    }
    endP(base);
    const paths = [];
    for (let i = 0; i < 24; i++) {
      const z = 1.3 - rnd() * 1.4;
      w.brown.push([16 * (fr(0.618 * i) - 0.5), 4.2 + 0.93 * rnd(), rnd() * 3 - 1, rnd() * TAU]);
      const track = [
        [rnd() * 3 - 1.5, 5, z],
        [0.25, 2.1, z]
      ];
      for (let j = 0; j <= 11; j++) {
        const y = 1.14 - (3.86 * j) / 11;
        track.push([centre(y), y, z]);
      }
      track.push([-0.18, -4, z], [rnd() * 4 - 2, -5.8, z]);
      paths.push(mkPath(T, track, 48));
    }
    w.fluid = stream(w.water, paths, 42, { size: 0.115, seed: 121 });
    w.leak = stream(w.alb, paths, 7, { size: 0.065, seed: 48 });
    scale(g, 1.25, "20 nm", 6.3, -4.38, 1.25);
  }
  function updWall(ctx, S, dt, t) {
    const w = ctx.wall,
      leak = 1 - S.p.sig;
    const width = 7 * clamp(1 + 0.6 * (S.p.Kf / 6.67 - 1) + 6 * leak, 0.7, 4.5);
    for (let k = 0; k < 2; k++) {
      const a = w.sides[k];
      a.side.position.x = (a.sign * (width - 7)) / 32;
      a.brush.m.count = 7 * Math.round(a.n * clamp(1 - 2.8 * leak, 0.25, 1));
      a.brush.m.scale.y = 1 - 0.31 * leak;
      a.brush.m.position.y = 0.41 * leak;
    }
    const n = Math.min(24, (24 * S.Cp) / 7.4);
    for (let i = 0; i < n; i++) {
      const b = w.brown[i],
        ph = t * 0.83 + b[3],
        approach = Math.pow(0.5 + 0.5 * Math.cos(ph), 3);
      const v = _v[0].set(b[0] + 0.29 * Math.sin(ph), b[1] - (0.65 + leak * 2.4) * approach, b[2]);
      if (Math.abs(b[0]) < 1.8) v.y -= (1.7 + leak) * approach;
      put(w.alb, v, 0.071 * Math.min(1, n - i), _q[1].setFromEuler(_v.e.set(ph * 0.6, b[3], ph * 0.3)));
    }
    runS(w.leak, 7 * clamp(Math.abs(S.Jp) / 82, 0, 1) * sstep(7, 11, width), 0.17 * Math.sign(S.Jp), dt, t);
    endP(w.alb);
    runS(w.fluid, 42 * clamp(Math.abs(S.JvA) / 28, 0, 1), 0.22 * Math.sign(S.JvA), dt, t);
    endP(w.water);
  }

  // Периваскуларен матрикс. Молекулите на колагена и хиалуронана са уголемени.
  function fibres(ctx, g, seed, count, spread) {
    const rnd = RNG(seed),
      coll = ctx.models.collagen(g, count * 24),
      ha = ctx.models.ha(g, count * 16);
    for (let i = 0; i < count; i++) {
      const pts = [],
        sg = seed === 43 ? -1 : i % 2 ? 1 : -1,
        y = sg * (spread + (seed === 43 ? 0.52 : 1.25) * rnd()),
        a = (rnd() - 0.5) * 0.45,
        z = rnd() * 2 - 1.6;
      for (let j = -5; j <= 5; j++) pts.push([2.06 * j, y + a * 1.14 * j + 0.4 * Math.sin(j * 0.99 + i), z + 0.5 * Math.cos(i + j)]);
      chain(coll, pts, 12, 0.24);
      chain(
        coll,
        pts.map(([x, y, z]) => [x, y + 0.19, z + 0.09]),
        12,
        0.15
      );
      if (seed === 43) continue;
      const x = 8 * (rnd() - 0.5);
      chain(
        ha,
        [
          [x - 6, y, z],
          [x - 3, y * 0.45, z + 0.3],
          [x, 0.43 * y, z],
          [x + 3, y * 0.76, z + 0.32],
          [x + 6, y * 1.1, z]
        ],
        16,
        0.099
      );
    }
    endP(coll);
    endP(ha);
  }
  function buildGel(ctx, T, G) {
    const g = lvl(ctx, G, "gel", 0.42);
    const b = (ctx.gel = { banks: [], pools: [], alb: ctx.models.alb(g, 48), pos: [] }),
      rnd = RNG(508);
    for (const s of [-1, 1]) {
      const bank = new T.Group();
      g.add(bank);
      b.banks.push(bank);
      const count = ctx.low ? 4 : 6,
        coll = ctx.models.collagen(bank, count * 36);
      for (let j = 0; j < count; j++) {
        const path = [];
        for (let i = -6; i <= 6; i++)
          path.push([i * 1.64, s * (1.35 + j * 0.76 + 0.51 * Math.sin(i * 0.84 + j) + i * 0.13), 1.1 - j * 0.6 + 0.35 * Math.cos(i + j)]);
        for (let k = 0; k < 3; k++)
          chain(
            coll,
            path.map(([x, y, z]) => [x, y + 0.28 * Math.sin(k * 2 + x), z + 0.29 * Math.cos(k * 2 + x)]),
            12,
            0.32
          );
      }
      endP(coll);
    }
    const ha = ctx.models.ha(g, 192);
    for (let j = 0; j < 16; j++) {
      const x = (rnd() - 0.5) * 16,
        z = rnd() * 3 - 1.6;
      chain(
        ha,
        [
          [x - 1, -4, z],
          [x - 2, -2, z + 0.45],
          [x, 0, z],
          [x + 0.35, 2, z - 0.56],
          [x + 2, 4, z]
        ],
        12,
        0.115
      );
    }
    endP(ha);
    b.ha = ha.m;
    for (let j = 0; j < 48; j++) b.pos.push([16 * fr(j * 0.618) - 8, 6 * rnd() - 3, 2.6 * rnd() - 0.25, TAU * rnd()]);
    const film = tissue(ctx, 0x6fa9dd, false, { roughness: 0.24, transparent: true, opacity: 0.54, depthWrite: false, side: T.FrontSide });
    for (let j = 0; j < 4; j++) {
      const m = mesh(
        g,
        sheet(32, 22, (u, v) => {
          const r = v * (1 + 0.07 * Math.sin(5 * TAU * u + j)),
            x = r * Math.cos(u * TAU),
            y = -r * Math.sin(u * TAU);
          return [2.65 * x, 1.45 * y + 0.32 * Math.sin(x * 2 + j), 0.31 * Math.sin(4 * x + j) * Math.cos(4 * y) + 0.9 * Math.sqrt(1 - v * v)];
        }),
        film
      );
      m.position.set(-6 + j * 4, 0.49 * Math.cos(j), -0.22);
      b.pools.push(m);
    }
    scale(g, 2.5, "5 µm", 5.4, -5.15, 1.5);
  }
  function updGel(ctx, S, t) {
    const b = ctx.gel,
      spread = clamp((S.Vif - 11) / 6, 0, 1.45);
    b.banks[0].position.y = -spread * 1.49;
    b.banks[1].position.y = spread * 1.49;
    b.ha.scale.y = 1 + 0.45 * spread;
    b.ha.material.color.copy(ctx.dense).lerp(ctx.dilute, sstep(-3, 1, S.Pif));
    for (let j = 0; j < 4; j++) {
      const m = b.pools[j],
        f = clamp(Math.sqrt(S.edema / 5.5), 0, 1.5);
      m.visible = f > 0.01;
      m.scale.set(f, f * (1 + 0.05 * Math.sin(t + j)), f);
    }
    const n = clamp(S.Mp / 14, 0, 48);
    for (let i = 0; i < n; i++) {
      const a = b.pos[i],
        ph = 0.64 * t + a[3];
      put(
        b.alb,
        _v[1].set(a[0] + 0.33 * Math.sin(ph), a[1] * (1 + spread * 0.46) + 0.32 * Math.cos(ph), a[2]),
        0.085 * Math.min(1, n - i),
        _q[0].setFromEuler(_v.e.set(ph * 0.55, ph, a[3]))
      );
    }
    endP(b.alb);
  }

  // Един надлъжен разрез. Капилярът и лимфният съд са в един координатен мащаб.
  // Извитата вътрешна повърхност се връща през дебелия срез до външната стена.
  const axisY = (x, lymph) => (lymph ? -0.132 * x + 0.29 * Math.sin(x * 0.63) : 0.17 * Math.sin(0.66 * x));
  const radius = (x, lymph) =>
    lymph
      ? (2.07 + 0.22 * Math.cos(0.83 * x) + 0.12 * Math.cos(x * 1.56)) * Math.sqrt(clamp(1 - (Math.min(0, x + 7) / 2.65) ** 2, 0.002, 1))
      : 1.01 + 0.061 * Math.sin(1.43 * x);
  function cutWall(ctx, parent, lymph) {
    const inner = lin(THREE, lymph ? 0x743e55 : 0x701527),
      outer = lin(THREE, lymph ? 0xb97681 : 0xd86765),
      edge = lin(THREE, lymph ? 0xe39698 : 0xd9817a);
    const n = ctx.low ? 94 : 134,
      th = lymph ? 0.28 : 0.32,
      span = lymph ? 3.38 : 3.66;
    const surface = sheet(n, 52, (u, v) => {
      const x = (u - 0.5) * (lymph ? 19.3 : 20),
        k = v * 52;
      const innerFace = k <= 22,
        outerFace = k >= 26 && k <= 48;
      const a = span * 0.5 * (innerFace ? (2 * k) / 22 - 1 : outerFace ? 1 - (2 * (k - 26)) / 22 : k < 26 ? 1 : -1);
      const f = k < 25 ? clamp((k - 22) / 4, 0, 1) : clamp((52 - k) / 4, 0, 1);
      const r = radius(x, lymph) + th * f + 0.065 * Math.sin(x * 2.7 + a * 3) * Math.cos(x - a * 4);
      const rim = 0.14 * Math.sin(f * Math.PI),
        col = innerFace ? inner : outerFace ? outer : edge;
      return [x, axisY(x, lymph) + r * Math.sin(a), -r * Math.cos(a) + rim, col];
    });
    const m = tissue(ctx, 0xffffff, true, { vertexColors: true, bumpScale: 0.013 });
    if (lymph) {
      m.onBeforeCompile = (sh) => {
        sh.uniforms.pulse = ctx.lym.pulse;
        sh.vertexShader =
          "uniform vec2 pulse;\n" +
          sh.vertexShader.replace(
            "#include <begin_vertex>",
            `#include <begin_vertex>
          transformed.yz*=1.-smoothstep(1.,4.,position.x)*pulse.y*(.5+.5*sin(1.3*position.x-pulse.x));`
          );
      };
    }
    mesh(parent, surface, m);
  }
  function buildLym(ctx, T, G) {
    const g = lvl(ctx, G, "lym", 0.424),
      group = new T.Group();
    g.add(group);
    const b = (ctx.lym = {
      group,
      phase: 0,
      pulse: { value: new T.Vector2() },
      flaps: [],
      leaf: [],
      fluid: water(ctx, group, 84),
      alb: ctx.models.alb(group, 20)
    });
    cutWall(ctx, group, true);
    const flap = tissue(ctx, 0xb66c7b, true, { transparent: true, opacity: 0.82, depthWrite: true });
    const tie = ctx.models.collagen(group, 72),
      paths = [];
    for (const s of [-1, 1]) {
      // Гънките на първичните клапи се движат около прикрепения ръб.
      for (let j = 0; j < 3; j++) {
        const x = -7.64 + j * 3.09,
          y = axisY(x, true) + s * radius(x, true);
        const valve = mesh(
          group,
          sheet(24, 14, (u, v) => {
            const d = u * (3.55 + 0.21 * Math.sin(13 * v + j)) - 0.17 * Math.sin(3.14 * v),
              a = v * 1.33;
            const margin = Math.sin(Math.PI * u);
            return [
              d,
              axisY(x + d, true) -
                axisY(x, true) +
                s * ((radius(x + d, true) + 0.12) * Math.cos(a) - radius(x, true) - 0.19 * u + 0.09 * Math.sin(v * 13 + u * 6) * margin),
              0.14 + radius(x + d, true) * Math.sin(a) + 0.15 * u
            ];
          }),
          flap
        );
        valve.position.set(x, y, 0);
        valve.renderOrder = 2;
        b.flaps.push({ valve, s });
        const end = x + 2.69,
          h = axisY(end, true) + s * radius(end, true);
        paths.push(
          mkPath(
            T,
            [
              [end - 0.8, h + s * 2, 0.94],
              [end + 0.56, h + s * 0.23, 1.32],
              [end, h - 0.57 * s, 1.28],
              [end + 0.77, axisY(end, true) + s * 0.58, 0.31],
              [3, axisY(3, true) + s * 0.33, 0.45],
              [6, axisY(6, true), 0.54],
              [10, axisY(10, true) + s * 0.53, 0]
            ],
            72
          )
        );
        for (let k = 0; k < 3; k++) {
          const ax = x + 0.24 * k,
            h0 = axisY(ax, true) + s * radius(ax, true);
          const ax1 = ax + 0.62 * k - 1.04,
            y1 = s * (4.16 + 0.18 * Math.cos(ax1));
          chain(
            tie,
            [
              [ax, h0, 0.22],
              [ax - 0.35, (h0 + y1) * 0.5, 0.38],
              [ax1, y1, 0.31]
            ],
            4,
            0.094
          );
        }
      }
      // Две тънки платна с извит свободен край в колектора.
      const m = mesh(
        group,
        sheet(25, 16, (u, v) => {
          const z = 2 * v - 1,
            x = 2.88 * u * (1 - 0.23 * z * z),
            r = Math.sqrt(1 - 0.97 * z * z);
          return [x, axisY(x + 3, true) - axisY(3, true) + s * (1.95 * r * (1 - 0.99 * u ** 1.64) - 1.95), z * 1.78 + 0.28 * Math.sin(u * Math.PI)];
        }),
        tissue(ctx, 0xca8182, false, { transparent: true, opacity: 0.83, roughness: 0.54 })
      );
      m.position.set(3, axisY(3, true) + s * 1.95, 0);
      m.renderOrder = 2;
      b.leaf.push({ m, s });
    }
    endP(tie);
    b.tie = tie.m;
    b.flow = stream(b.fluid, paths, 84, { size: 0.117, jit: 0.13, seed: 95, fade: 0.055 });
    b.protein = stream(b.alb, paths, 20, { size: 0.058, jit: 0.13, seed: 103, fade: 0.055 });
    const matrix = ctx.models.collagen(g, 60);
    for (const s of [-1, 1])
      for (let k = 0; k < 2; k++) {
        const pts = [];
        for (let j = -5; j <= 5; j++)
          pts.push([2.01 * j, s * (4.22 + 0.26 * k + 0.18 * Math.cos(j * 2)) - 0.37 * Math.max(j, 0), 0.25 + 0.24 * Math.sin(j)]);
        chain(matrix, pts, 15, 0.215);
      }
    endP(matrix);
    scale(g, 2, "20 µm", 5.6, -5.03, 1);
  }
  function updLym(ctx, S, dt, t) {
    const b = ctx.lym,
      q = clamp(Math.log1p(S.QL) / 4, 0, 1),
      pressure = sstep(-3.5, 0.75, S.Pif);
    b.phase += dt * (0.95 + 1.85 * clamp(S.Lrel / 24, 0, 1));
    b.pulse.value.set(b.phase, 0.048 + 0.084 * q);
    for (let i = 0; i < b.flaps.length; i++) {
      const a = b.flaps[i];
      a.valve.rotation.z = -a.s * (0.036 + 0.25 * pressure) * (0.87 + 0.13 * Math.sin(b.phase + i));
    }
    b.tie.scale.y = 1 + 0.036 * pressure;
    for (let j = 0; j < 2; j++) {
      const a = b.leaf[j];
      a.m.rotation.z = a.s * (0.018 + 0.31 * q * (0.56 + 0.44 * Math.sin(b.phase)));
    }
    const v = (0.035 + 0.116 * q) * (1 + 0.36 * Math.sin(b.phase)) * Math.sign(S.QL);
    runS(b.flow, 84 * q, v, dt, t);
    endP(b.fluid);
    runS(b.protein, 20 * clamp(S.Cif / 4, 0, 1) * Math.sqrt(q), v, dt, t);
    endP(b.alb);
  }

  function buildBalance(ctx, T, G) {
    const g = lvl(ctx, G, "balance", 0.415);
    const b = (ctx.bal = { rbc: ctx.models.rbc(g, 10), phase: 0, water: water(ctx, g, 81), streams: [], arrows: [] });
    cutWall(ctx, g, false);
    fibres(ctx, g, 43, 2, 2.87);
    const rnd = RNG(77);
    for (let j = 0; j < 3; j++) {
      const paths = [];
      for (let k = 0; k < 27; k++) {
        const x = 6.33 * (j - 1.5 + rnd()),
          s = k % 2 ? 1 : -1,
          y = axisY(x, false);
        paths.push(
          mkPath(
            T,
            [
              [x, y + 0.71 * s, 0.47],
              [x, y + 1.29 * s, 0.51],
              [x + 0.44 * rnd(), y + s * 3.36, 1.04]
            ],
            20
          )
        );
      }
      b.streams.push(stream(b.water, paths, 27, { size: 0.089, seed: j + 105 }));
    }
    const arG = { sh: new T.CylinderGeometry(1, 1, 1, 9).translate(0, 0.5, 0), hd: new T.ConeGeometry(1, 1, 14).translate(0, 0.5, 0) };
    const mkA = (colour, r) => {
      const m = new T.MeshBasicMaterial({ color: lin(T, colour), toneMapped: false });
      const group = new T.Group();
      g.add(group);
      return { g: group, s: mesh(group, arG.sh, m), h: mesh(group, arG.hd, m), r };
    };
    for (let i = 0; i < 3; i++) {
      const list = [];
      if (i !== 1) for (let k = 0; k < 4; k++) list.push(mkA(k < 2 ? 0xe05158 : 0xa78bea, 0.078));
      list.push(mkA(0x4dabf7, 0.136));
      b.arrows.push(list);
    }
    scale(g, 2.45, "10 µm", 0.2, 3.9, 0);
  }
  function setArrow(A, x, y, z, up, len) {
    const r = A.r,
      hl = Math.min(len * 0.45, r * 4.5),
      sl = Math.max(0.001, len - hl);
    A.g.position.set(x, y, z);
    A.g.rotation.set(0, 0, up ? 0 : Math.PI);
    A.s.scale.set(r, sl, r);
    A.h.position.y = sl;
    A.h.scale.set(r * 2.4, Math.max(0.001, hl), r * 2.4);
    A.g.visible = len > 0.02;
  }
  function updBalance(ctx, S, dt, t) {
    const b = ctx.bal;
    b.phase += dt * 0.00085 * S.Qc;
    for (let i = 0; i < 10; i++) {
      const u = fr(i / 10 + b.phase),
        x = 19.6 * (u - 0.5),
        ph = t * 0.82 + i * 0.32;
      put(
        b.rbc,
        _v[0].set(x, axisY(x, false) + 0.08 * Math.sin(ph), -0.03),
        0.84 * sstep(0, 0.048, Math.min(u, 1 - u)),
        _q[1].setFromEuler(_v.e.set(0.45 * Math.cos(ph), 0.16 * Math.sin(ph), 1.14 + 0.23 * Math.sin(ph)))
      );
    }
    endP(b.rbc);
    runWater(b, S, dt, t);
    for (let j = 0; j < 3; j++) {
      const a = b.arrows[j],
        x = (j - 1) * 5.67,
        y = axisY(x, false);
      for (let k = 0; k < a.length; k++) {
        const net = k === a.length - 1;
        const force = net
          ? j === 0
            ? S.NFPa
            : j === 1
              ? S.NFPm
              : S.NFPv
          : k === 0
            ? j
              ? S.PcV
              : S.PcA
            : k === 1
              ? -S.Pif
              : k === 2
                ? S.p.sig * S.piif
                : -S.p.sig * S.p.pic;
        const length = Math.abs(force) < 0.001 ? 0 : 0.24 + 3.05 * Math.tanh(Math.abs(force) * (net ? 0.053 : 0.024));
        const up = net ? force < 0 : force > 0;
        setArrow(a[k], x + (net ? 0 : (k - 1.5) * 0.66), y + (net ? -1.39 : 1.39) + (force < 0 ? (net ? -length : length) : 0), 0.94, up, length);
      }
    }
  }

  // stageViewer прави плавното преливане, а flyTo сменя мащаб и ракурс.
  const narrow = () => matchMedia("(max-width:700px)").matches;
  const FOC = [
    [0, 0, 0, 9.55, -1.09, 1.32],
    [0, 0, 0, 9.38, -0.11, 1.14],
    [0, 0, 0, 9.52, 0.08, 1.33],
    [0, 0, 0, 9.36, 0.04, 1.45],
    [0, 0, 0, 9.48, -0.14, 1.32],
    [0, 0, 0, 9.35, 0.19, 1.29],
    [0, -0.42, 0, 8.67, -0.82, 1.29]
  ];
  const FOCN = FOC.map((f, i) => [f[0], f[1], f[2], i === 0 ? 6.18 : i === 6 ? 5.84 : 12.62, f[4], f[5]]);
  function build(G, T, ctx, H) {
    H.ctx = ctx;
    ctx.H0 = H;
    ctx.T = T;
    ctx.real = isReal();
    ctx.low = LOW();
    ctx.dead = false;
    ctx.si = -1;
    ctx.t = 0;
    ctx.LV = {};
    tmp(T);
    ctx.V = Object.assign({}, MK0, { p: Object.assign({}, MK0.p) });
    ctx.dense = lin(T, 0xac3c63);
    ctx.dilute = lin(T, 0xb68da2);
    ctx.labOut = [];
    ctx.labP = [];
    for (let j = 0; j < 4; j++) ctx.labP.push(["", new T.Vector3()]);
    const msg = (ctx.msg = document.createElement("div"));
    msg.style.cssText = "position:absolute;inset:0;display:grid;place-items:center;pointer-events:none";
    msg.textContent = TT(TX.load);
    G.cv.parentElement.appendChild(msg);
    G.scene.children.forEach((light) => {
      if (light.isLight) light.intensity *= ctx.real ? 0.23 : 0.78;
    });
    if (ctx.real) {
      ORG.env(G).then(() => {
        if (ctx.dead && G.scene.environment) {
          G.scene.environment.dispose();
          G.scene.environment = null;
        }
      });
      G.ren.toneMappingExposure = 0.92;
    }
    const fill = new T.DirectionalLight(0xffe9ef, 0.45);
    fill.position.set(-5, 4, 3);
    G.scene.add(fill);
    ctx.endo = texture(T, true);
    ctx.grain = texture(T, false);
    proteins(ctx, T);
    buildLeg(ctx, T, G);
    buildBed(ctx, T, G);
    buildWall(ctx, T, G);
    buildGel(ctx, T, G);
    buildLym(ctx, T, G);
    buildBalance(ctx, T, G);
    backdrop(ctx);
    Object.keys(ctx.LV).forEach((k) => {
      ctx.LV[k].g.visible = false;
    });
    if (window.__STARLING_DBG) window.__starDbg = { ctx, T };
  }
  function readState(ctx, dt) {
    let s = null;
    try {
      s = ctx.H0.get ? ctx.H0.get() : null;
    } catch (e) {
      s = null;
    }
    if (!s || !isFinite(s.PcA)) s = MOCK();
    const V = ctx.V,
      p = s.p || MK0.p,
      r = ctx.V0 ? Math.min(1, dt * 3) : 1;
    for (let k = 0; k < KEYS.length; k++) {
      const key = KEYS[k],
        x = isFinite(s[key]) ? +s[key] : MK0[key];
      V[key] += (x - V[key]) * r;
    }
    for (let k = 0; k < PKEYS.length; k++) {
      const key = PKEYS[k],
        x = isFinite(p[key]) ? +p[key] : MK0.p[key];
      V.p[key] += (x - V.p[key]) * r;
    }
    // Истински нулев поток не оставя движещи се частици от предходното състояние.
    if (s.QL === 0) {
      V.QL = 0;
      V.Lrel = 0;
    }
    if (s.JvA === 0) V.JvA = 0;
    if (s.JvM === 0) V.JvM = 0;
    if (s.JvV === 0) V.JvV = 0;
    if (s.Jp === 0) V.Jp = 0;
    V.tone = V.p.tone;
    ctx.V0 = true;
    return V;
  }
  function credits(ctx, lv) {
    const el = ctx.G.cv.parentElement;
    let line = el.querySelector(".credit3d.org");
    if (!line) {
      line = document.createElement("div");
      line.className = "credit3d org";
      el.appendChild(line);
    }
    const a = (url, name, title) => `<a target="_blank" rel="noopener" href="${url}" title="${title}">${name}</a>`;
    const ids = lv === "leg" ? ["starling_leg"] : lv === "wall" ? [] : ["starling_isf"];
    if (lv === "bed") ids.unshift("starling_bed");
    if (ctx.real && (lv === "bed" || lv === "balance")) ids.push("rbc");
    const by = ids.map((id) => {
      const m = ORG.meta[id];
      return a(m.u, m.a, m.n);
    });
    const pdb = ctx.real
      ? lv === "wall"
        ? ["1HPN", "1AO6", "1CAG"]
        : lv === "gel"
          ? ["1CAG", "2JCQ", "1AO6"]
          : lv === "lym" || lv === "balance"
            ? ["1CAG", "1AO6"]
            : []
      : [];
    if (by.length) by.push(a("https://creativecommons.org/licenses/by/4.0/", "CC BY 4.0", "Creative Commons"));
    if (pdb.length) by.push("PDB " + pdb.map((k) => a("https://www.rcsb.org/structure/" + k, k, k)).join(" "));
    line.innerHTML = by.join(" · ");
    line.style.display = by.length ? "" : "none";
    line.style.setProperty("top", "auto", "important");
    line.style.setProperty("bottom", "4px", "important");
    line.style.maxWidth = "94%";
    line.style.whiteSpace = "normal";
  }
  function legend(ctx, i, ed) {
    const lg = ctx.G.cv.closest(".stage-card").querySelector(".legend");
    if (lg)
      lg.innerHTML = legRows(i, ed)
        .map(([c, l]) => `<span><i class="dot" style="background:${c}"></i>${TT(l)}</span>`)
        .join("");
  }
  function reading(ctx, x, y, z, k, val, unit, d, signed, colour) {
    const item = ctx.labP[ctx.labOut.length],
      v = Math.round(val * 10 ** (d || 0));
    if (item.key !== k || item.val !== v || item.unit !== unit || item.colour !== colour) {
      item.key = k;
      item.val = v;
      item.colour = colour;
      item.unit = unit;
      const dot = colour
        ? '<i style="display:inline-block;width:7px;height:7px;border-radius:50%;margin-right:4px;background:' + LR[colour][0] + '"></i>'
        : "";
      item[0] = dot + TT(k) + (unit != null ? " " + (signed ? sgn(val, d) : fx(val, d)) + " " + unit : "");
    }
    item[1].set(x, y, z).multiplyScalar(ctx.LV[LVL[ctx.si]].base);
    ctx.labOut.push(item);
  }
  function update(ctx, i, u, dt) {
    const S = readState(ctx, dt),
      lv = LVL[i],
      t = (ctx.t += dt),
      ed = i === 6 ? S.edema > 1 : S.edema > 0.01;
    if (i !== ctx.si || ctx.edOn !== ed) {
      ctx.edOn = ed;
      legend(ctx, i, ed);
    }
    if (i !== ctx.si) {
      if (ctx.si >= 0) ctx.LV[LVL[ctx.si]].g.visible = false;
      ctx.si = i;
      ctx.LV[lv].g.visible = true;
      ctx.msg.style.display = lv === "leg" ? "grid" : "none";
      credits(ctx, lv);
      ctx.enter = t;
      if (lv === "balance" || lv === "lym") {
        const l = ctx.lym.group;
        ctx.LV[lv].g.add(l);
        l.position.set(0, i === 3 ? -4.73 : 0, 0);
        l.scale.set(1, i === 3 ? 0.38 : 1, i === 3 ? 0.42 : 1);
      }
    }
    ctx.labOut.length = 0;
    const mm = "mmHg",
      ml = "mL/min",
      show = t - ctx.enter > 0.48;
    if (lv === "leg") {
      updLeg(ctx, S, t);
      if (!ctx.leg || !show) return;
      if (i === 0) {
        reading(ctx, -99, 64, -73, "Jv", S.Jv, ml, 1, true, "flow");
        reading(ctx, 78, 26, 74, SL.ql, S.QL, ml, 1, false, "lymph");
      } else {
        reading(ctx, 51, 4, 64, "Pif", S.Pif, mm, 1, true);
        reading(ctx, -58, -27, -90, SL.ed, S.edema, "L", 1, false);
        if (ed) reading(ctx, -104, -56, -64, TX.pit);
      }
      reading(ctx, 55, -76, 62, "Vif", S.Vif, "L", 1, false, "vol");
    } else if (i === 1) {
      updBed(ctx, S, dt, t);
      if (!show) return;
      reading(ctx, -5.54, 3.34, 0.8, TX.art, S.PcA, mm, 1);
      reading(ctx, 5.54, 3.34, 0.8, TX.vein, S.PcV, mm, 1);
      reading(ctx, 0, -4.89, 0.24, TX.flow, S.Qc, "%", 0);
    } else if (i === 2) {
      updWall(ctx, S, dt, t);
      if (!show) return;
      reading(ctx, -5.1, 4.67, 1.7, TX.protein, S.Cp, "g/dL", 1);
      reading(ctx, 5.08, 2.18, 1.96, "σ", S.p.sig, "", 2);
      reading(ctx, -2.08, -0.76, 1.91, TX.gap);
      reading(ctx, 1.73, -4.66, 1.52, "Jp", S.Jp, "g/h", 1, true);
    } else if (i === 3) {
      updBalance(ctx, S, dt, t);
      updLym(ctx, S, dt, t);
      if (!show) return;
      reading(ctx, -5.88, -4.17, 1.21, "NFP", S.NFPa, mm, 1, true);
      reading(ctx, 0, -2.62, 1.25, TX.mean, S.NFPm, mm, 1, true);
      reading(ctx, 5.88, -4.17, 1.21, "NFP", S.NFPv, mm, 1, true);
    } else if (i === 4) {
      updGel(ctx, S, t);
      if (!show) return;
      reading(ctx, -5.41, 3.29, 1.43, LR.col[1]);
      reading(ctx, 4.7, 2.02, 1.4, TX.protein, S.Cif, "g/dL", 1);
      reading(ctx, -4.63, -2.04, 1.28, "Pif", S.Pif, mm, 1, true);
      if (ed) reading(ctx, 3.68, -1.3, 1.62, SL.ed, S.edema, "L", 1);
    } else {
      updLym(ctx, S, dt, t);
      if (!show) return;
      reading(ctx, -4.84, 4.41, 1.04, "Pif", S.Pif, mm, 1, true);
      reading(ctx, -4.33, -2.35, 1.28, LR.anc[1]);
      reading(ctx, 5.24, 2.36, 1.07, TX.valve);
      reading(ctx, 3.1, -3.46, 1.06, SL.ql, S.QL, ml, 1);
    }
  }
  function stats(ctx, i) {
    const V = ctx.V;
    if (!V) return [];
    const mm = " mmHg",
      ml = " " + TT(SL.mlm),
      gd = " " + TT(SL.gdl);
    if (i === 0)
      return [
        [TT(SL.vif), fx(V.Vif, 1) + " L"],
        [TT(SL.jv), fx(V.Jv, 1) + ml],
        [TT(SL.ql), fx(V.QL, 1) + ml],
        [TT(SL.ed), fx(V.edema, 1) + " L"]
      ];
    if (i === 1)
      return [
        [TT(SL.pca), fx(V.PcA, 1) + mm],
        [TT(SL.pcv), fx(V.PcV, 1) + mm],
        [TT(SL.pcm), fx(V.Pcm, 1) + mm],
        [TT(SL.qc), fx(V.Qc, 0) + " %"]
      ];
    if (i === 2)
      return [
        [TT(SL.cp), fx(V.Cp, 1) + gd],
        ["πc", fx(V.p.pic, 0) + mm],
        ["σ", fx(V.p.sig, 2)],
        ["K<sub>f</sub>", fx(V.p.Kf, 2) + " mL/min/mmHg"],
        [TT(SL.jp), fx(V.Jp, 1) + " " + TT(SL.gh)]
      ];
    if (i === 3)
      return [
        [TT(SL.na), sgn(V.NFPa, 1) + mm],
        [TT(SL.nm), sgn(V.NFPm, 1) + mm],
        [TT(SL.nv), sgn(V.NFPv, 1) + mm],
        ["Jv", sgn(V.Jv, 1) + ml]
      ];
    if (i === 4)
      return [
        ["Pif", sgn(V.Pif, 1) + mm],
        ["πif", fx(V.piif, 1) + mm],
        [TT(SL.cif), fx(V.Cif, 1) + gd],
        [TT(SL.vif), fx(V.Vif, 1) + " L"]
      ];
    if (i === 5)
      return [
        [TT(SL.ql), fx(V.QL, 1) + ml],
        [TT(SL.lrel), "×" + fx(V.Lrel, 1)],
        ["Pif", sgn(V.Pif, 1) + mm],
        [TT(SL.cif), fx(V.Cif, 1) + gd]
      ];
    return [
      [TT(SL.ed), fx(V.edema, 1) + " L"],
      ["Pif", sgn(V.Pif, 1) + mm],
      [TT(SL.sft), fx(V.sfT, 1) + mm],
      [TT(SL.lrel), "×" + fx(V.Lrel, 1)]
    ];
  }
  function mkCfg(H, id, h) {
    const nw = narrow(),
      F0 = (nw ? FOCN : FOC)[0];
    return {
      id,
      title: TX.title,
      intro: TX.intro,
      h: h || 460,
      dur: 7,
      cam: { r: F0[3], th: F0[4], phi: F0[5], target: [F0[0], F0[1], F0[2]], min: 1.5, max: 45, fov: 38 },
      foc: nw ? FOCN : FOC,
      legend: legRows(0, false),
      stages: STG,
      build(G, T, ctx) {
        ctx.G = G;
        build(G, T, ctx, H);
      },
      update(ctx, i, u, dt) {
        if (!ctx.dead && !H.dead) update(ctx, i, u, dt);
      },
      labels(ctx) {
        return ctx.dead || !ctx.labOut ? [] : ctx.labOut;
      },
      stats(ctx, i) {
        return ctx.dead ? [] : stats(ctx, i);
      }
    };
  }
  function dispose(ctx) {
    if (!ctx || ctx.dead) return;
    ctx.dead = true;
    try {
      const G = ctx.G;
      if (!G) return;
      const seen = new Set();
      G.scene.traverse((o) => {
        if (o.geometry && !seen.has(o.geometry)) {
          seen.add(o.geometry);
          o.geometry.dispose();
        }
        if (o.material)
          (Array.isArray(o.material) ? o.material : [o.material]).forEach((m) => {
            if (seen.has(m)) return;
            seen.add(m);
            ["map", "bumpMap", "normalMap", "roughnessMap", "metalnessMap", "alphaMap"].forEach((k) => {
              if (m[k] && !seen.has(m[k])) {
                seen.add(m[k]);
                m[k].dispose();
              }
            });
            m.dispose();
          });
      });
      if (G.scene.environment) {
        G.scene.environment.dispose();
        G.scene.environment = null;
        if (G.ren) G.ren._env = null;
      }
      if (ctx.msg) ctx.msg.remove();
      if (window.__starDbg && window.__starDbg.ctx === ctx) delete window.__starDbg;
    } catch (e) {
      /* вече изчистено */
    }
  }

  // ---------- регистрация ----------
  Object.assign((window.__EN = window.__EN || {}), EN);
  (window.SEC3D = window.SEC3D || {})[ID] = {
    MOCK,
    mount(wrap, getState) {
      const H = { get: typeof getState === "function" ? getState : null, dead: false, ctx: null };
      if (!wrap || !wrap.parentNode || typeof stageViewer !== "function") return () => {};
      const par = wrap.parentNode,
        next = wrap.nextSibling,
        id = wrap.id || "w3" + ID,
        hpx = parseInt(wrap.style.height, 10) || 460;
      wrap.remove();
      let sv = null;
      try {
        sv = stageViewer(par, mkCfg(H, id, hpx), next);
      } catch (e) {
        console.error(e);
      }
      return () => {
        H.dead = true;
        dispose(H.ctx);
        if (sv && sv.card && sv.card.parentNode) sv.card.remove();
      };
    }
  };
})();
