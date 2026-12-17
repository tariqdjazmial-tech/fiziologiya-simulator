/* Надбъбречна кора. Моделът е в adrenal.js. Сцената само чете getState(). */
(function () {
  "use strict";
  const ID = "adrenal";
  const EN = {},
    L = (bg, en) => {
      EN[bg] = en;
      if (en) (window.__EN = window.__EN || {})[bg] = en;
      return bg;
    };
  const TT = (s) => (typeof window.T === "function" ? window.T(s) : s);
  const isEN = () => window.PHYS_LANG === "en";
  const fx = (x, d) => {
    const s = (isFinite(x) ? +x : 0).toFixed(d);
    return isEN() ? s : s.replace(".", ",");
  };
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
  // Свързване със стандартния превключвател на stageViewer за тази тема.
  if (typeof MK !== "undefined" && MK.SWT && MK.SW) {
    if (!MK.SWT.includes(ID)) MK.SWT.push(ID);
    MK.SW[ID] = ["w3adrenal"];
  }
  const TX = {
    title: L("Надбъбречна кора: кортизол и алдостерон", "Adrenal cortex: cortisol and aldosterone"),
    intro: L(
      "Проследете сигналите от хипофизата до кората и бъбрека. Молекулите са увеличени. Дължината и гъстотата на следите показват силата на сигнала.",
      "Follow signals from pituitary to cortex and kidney. Molecules are enlarged. Trail length and density indicate signal strength.",
    ),
  };
  const SD = [
    [
      "ACTH и кортизол през денонощието",
      "ACTH and cortisol over the day",
      "Ритъм",
      "Daily rhythm",
      "48 h",
      "Синият поток носи <b>ACTH</b> до жлезата, оранжевият показва отделянето на кортизол. Кривите пазят до 48 часа. Сивото отбелязва нощта, пунктирът — типичните стойности в 08:00. Сравнете нощния минимум при здрав човек и при болест на Кушинг.",
      "Blue marks <b>ACTH</b> arriving at the gland, orange marks cortisol secretion. The traces retain up to 48 hours. Shading marks night and dashed lines show typical 08:00 values. Compare the night-time low in health and in Cushing’s disease.",
    ],
    [
      "Хипоталамус и хипофиза: CRH → ACTH",
      "Hypothalamus and pituitary: CRH → ACTH",
      "CRH → ACTH",
      "CRH → ACTH",
      "CRH",
      "<b>CRH</b> стига от хипоталамуса до хипофизата по порталните съдове. Хипофизата отделя ACTH. Връщащият се поток показва общия потискащ ефект на кортизола и дексаметазона. Сравнете стрес и дексаметазон.",
      "<b>CRH</b> travels from the hypothalamus to the pituitary via portal vessels. The pituitary releases ACTH. The returning flow shows the combined inhibitory effect of cortisol and dexamethasone. Compare stress with dexamethasone.",
    ],
    [
      "Надбъбречна жлеза: три зони на кората",
      "Adrenal gland: three cortical zones",
      "Зони",
      "Zones",
      "3 зони",
      "Отвън навътре виждате <b>гломерулоза</b> (алдостерон), <b>фасцикулата</b> (кортизол), <b>ретикуларис</b> (андрогени) и медула. Следете потоците към вената. Сравнете дебелината на кората при болест на Адисон и болест на Кушинг.",
      "From outside in, find the <b>glomerulosa</b> (aldosterone), <b>fasciculata</b> (cortisol), <b>reticularis</b> (androgens) and medulla. Follow the flows to the vein. Compare cortical thickness in Addison’s and Cushing’s diseases.",
    ],
    [
      "Стероидогенеза при блок на CYP21",
      "Steroid synthesis with a CYP21 block",
      "Стероидогенеза",
      "Steroid synth.",
      "CYP21",
      "ACTH активира <b>MC2R</b>. StAR внася холестерол в митохондрията. От прегненолон се образува 17-OHP. <b>CYP21</b> го превръща в 11-дезоксикортизол, а CYP11B1 довършва кортизола. При CYP21 2 % се натрупва 17-OHP и повече прекурсори отиват към андрогени.",
      "ACTH activates <b>MC2R</b>. StAR imports cholesterol into mitochondria. Pregnenolone gives rise to 17-OHP. <b>CYP21</b> converts it to 11-deoxycortisol, then CYP11B1 makes cortisol. At 2% CYP21, 17-OHP builds up and more precursors go towards androgens.",
    ],
    [
      "Клетка-мишена: кортизолът и GR",
      "Target cell: cortisol and GR",
      "GR в ядрото",
      "GR in nucleus",
      "часове",
      "Кортизолът навлиза в клетката и се свързва с <b>GR</b>. HSP90 се отделя. Активираният GR влиза в ядрото и чрез участъци от ДНК (GRE) променя транскрипцията. Сравнете движението на рецептора и потока иРНК при стрес и при Адисон.",
      "Cortisol enters the cell and binds <b>GR</b>. HSP90 dissociates. Activated GR enters the nucleus and regulates transcription via DNA response elements (GREs). Compare receptor movement and mRNA flow in stress and Addison’s disease.",
    ],
    [
      "Алдостерон и транспорт на Na⁺ и K⁺",
      "Aldosterone and Na⁺ and K⁺ transport",
      "Алдостерон",
      "Aldosterone",
      "Na⁺/K⁺",
      "Алдостеронът активира <b>MR</b> в главните клетки. Виждате апикалната мембрана. Na⁺ навлиза от лумена през <b>ENaC</b>, а K⁺ излиза през ROMK (показан с Kir2.2). Сравнете активността на ENaC и отделянето на K⁺ при Адисон и Кон.",
      "Aldosterone activates <b>MR</b> in principal cells. This is the apical membrane. Na⁺ enters from the lumen via <b>ENaC</b> and K⁺ exits via ROMK (represented by Kir2.2). Compare ENaC activity and K⁺ excretion in Addison’s and Conn’s syndromes.",
    ],
    [
      "Обратни връзки: двата контура",
      "Feedback: the two loops",
      "Баланс",
      "Balance",
      "7",
      "<b>ACTH</b> стимулира кората, а кортизолът и дексаметазонът потискат оста. Сравнете и бъбречния контур. При синдром на Кон алдостеронът остава висок въпреки ниския ангиотензин II. Как се променят K⁺ и средното артериално налягане (MAP)?",
      "<b>ACTH</b> stimulates the cortex. Cortisol and dexamethasone suppress the axis. Compare the renal loop too. In Conn’s syndrome, aldosterone stays high despite low angiotensin II. How do K⁺ and mean arterial pressure (MAP) change?",
    ],
  ];
  L("3 зони", "3 zones");
  L("часове", "hours");
  const STG = SD.map((a) => {
    L(a[0], a[1]);
    L(a[2], a[3]);
    L(a[5], a[6]);
    EN["#. " + a[0]] = "#. " + a[1];
    EN[a[4] + ". " + a[0]] = a[4] + ". " + a[1];
    EN[a[4] + ". " + a[2]] = a[4] + ". " + a[3];
    EN["<span>" + a[4] + "</span>" + a[2]] = "<span>" + a[4] + "</span>" + a[3];
    return { t: a[0], short: a[2], badge: a[4], d: a[5] };
  });
  SD.forEach((a, k) => {
    const n = k + 1;
    EN[n + ". " + a[0]] = n + ". " + a[1];
    EN[n + ". " + a[2]] = n + ". " + a[3];
    EN["<span>" + n + "</span>" + a[2]] = "<span>" + n + "</span>" + a[3];
  });
  const N0 = {
    clk: 8,
    CRH: 1,
    ACTH: 38,
    Ax: 0,
    Dx: 0,
    Cort: 14.3,
    Ald: 6,
    K: 4.2,
    AngII: 1,
    Vol: 1,
    OHP: 1,
    And: 1,
    Mass: 1,
    hod: 8,
    circ: 0.96,
    Aeff: 38,
    eA: 0.21,
    stero: 1.6,
    FB: 14.3,
    GR: 0.59,
    CortN: 395,
    secF: 27,
    MR: 0.5,
    ENaC: 1,
    UK: 100,
    MAP: 95,
  };
  const P0 = { str: 0, dex: 0, kin: 100, res: 100, e21: 100, pit: 0, aden: 0, conn: 0, dexK: 30 };
  function MOCK() {
    const M = window.__M && window.__M[ID];
    if (M && M.params0 && M.derived) {
      const p = Object.assign(M.params0(), { eq: 0, h0: 8 }),
        s = M.base ? M.base(p) : M.init(p);
      return Object.assign({ t: 0 }, s, M.derived(s, p), { p });
    }
    return Object.assign({ t: 0 }, N0, { p: Object.assign({}, P0) });
  }
  // =====================================================================================
  // Хронограмата записва само видени състояния, включително докато гледаме друг етап.
  // Една точка на 5 моделни минути, без измислена предистория при смяна на пресета.
  const SAMPLES = 48 * 12 + 1;
  function record(H, S) {
    const bin = Math.floor(S.clk * 12);
    if (S.clk < H.last) {
      H.n = 0;
      H.dex = H.ax = 0;
    }
    if (!H.n || H.bin !== bin) {
      H.i = (H.i + 1) % SAMPLES;
      H.n = Math.min(SAMPLES, H.n + 1);
      H.bin = bin;
      H.events[H.i] = 0;
    }
    if (S.p.dex > H.dex) H.events[H.i] = 1;
    if (S.Ax > H.ax) H.events[H.i] = 2;
    H.dex = S.p.dex;
    H.ax = S.Ax;
    H.last = H.time[H.i] = S.clk;
    H.rows[0].data[H.i] = S.ACTH;
    H.rows[1].data[H.i] = S.Cort;
    // Когато изгледът е бил извън екрана, между две точки може да са минали часове.
    while (H.n > 1 && S.clk - H.time[(H.i - H.n + 1 + SAMPLES) % SAMPLES] > 48) H.n--;
  }
  const hourText = (v) =>
    String(((Math.floor(v) % 24) + 24) % 24).padStart(2, "0") + ":" + String(Math.floor((v - Math.floor(v)) * 60)).padStart(2, "0");
  const day = L("mg/ден", "mg/day"),
    kday = L("mmol/ден", "mmol/day");
  const LR = {
    acth: ["#80acff", "ACTH"],
    crh: ["#c8a6ff", "CRH"],
    cort: ["#ff874f", L("кортизол", "cortisol")],
    night: ["#868e96", L("нощ", "night")],
    dex: ["#ef82ad", L("дексаметазон", "dexamethasone")],
    syn: ["#c8a6ff", L("синактен", "Synacthen")],
    ald: ["#5bbcff", L("алдостерон", "aldosterone")],
    fb: ["#ff874f", L("потискане", "inhibition")],
    ang: ["#ff7fa9", "Ang II"],
    k: ["#9775fa", "K⁺"],
    androgen: ["#e18ff3", L("андрогени", "androgens")],
    oh: ["#d5dce5", "17-OHP"],
    star: ["#ffada1", L("холестерол", "cholesterol")],
    gr: ["#bc567c", "GR"],
    hsp: ["#a1a1bc", "HSP90"],
    rna: ["#81c5ff", L("иРНК", "mRNA")],
    na: ["#f76707", "Na⁺ / ENaC"],
    romk: ["#7950f2", "K⁺ / ROMK"],
    mem: ["#e89487", L("мембрана", "membrane")],
    artery: ["#cf454c", L("артериално налягане", "arterial pressure")],
  };
  const legs = [
    ["acth", "cort", "night", "dex", "syn"],
    ["crh", "acth", "fb"],
    ["ald", "cort", "androgen"],
    ["acth", "star", "oh", "androgen", "cort"],
    ["cort", "gr", "hsp", "rna"],
    ["ald", "na", "romk", "mem"],
    ["acth", "fb", "ang", "ald", "k", "artery"],
  ].map((row) => row.map((k) => LR[k]));
  // При първото построяване stageViewer превежда целия HTML на реда.
  for (const [color, name] of Object.values(LR)) {
    const dot = '<i class="dot" style="background:' + color + '"></i>';
    if (EN[name]) L(dot + name, dot + EN[name]);
  }
  const assets = [
    ["kidney"],
    ["hpaxis_pit"],
    [],
    ["hpaxis_cell", "energy_mito", "adrenal_cyp"],
    ["hpaxis_cell", "adrenal_gr", "adrenal_hsp"],
    ["adrenal_enac", "adrenal_kir"],
    ["hpaxis_pit", "kidney"],
  ];
  function credit(C, i) {
    const el = C.credit;
    if (i === 2) {
      el.innerHTML =
        '<a href="https://lifesciencedb.jp/bp3d/" target="_blank" rel="noopener">BodyParts3D © DBCLS</a> · <a href="https://creativecommons.org/licenses/by-sa/2.1/jp/" target="_blank" rel="noopener">CC BY-SA 2.1 JP</a>';
      return;
    }
    el.innerHTML = assets[i]
      .map((id) => {
        const m = ORG.meta[id];
        return (
          '<a title="' +
          m.n +
          '" href="' +
          m.u +
          '" target="_blank" rel="noopener">' +
          m.a +
          '</a> <a href="' +
          (m.lu || "https://creativecommons.org/licenses/by/4.0/") +
          '" target="_blank" rel="noopener">' +
          (m.lic ? "CC0" : "CC BY 4.0") +
          "</a>"
        );
      })
      .join(" · ");
  }

  // Анатомията остава в WebGL. Сигналите и измерванията са в един прозрачен слой,
  // проектиран през същата камера. При орбита пътищата следват тъканта.
  function group(C, root, x = 0, y = 0, z = 0) {
    const g = new C.T.Group();
    root.add(g);
    g.position.set(x, y, z);
    return g;
  }
  function organ(C, root, id, size, x, y, z, angle = 0) {
    const g = group(C, root, x, y, z);
    g.rotation.y = angle;
    ORG.load(id, { clearcoat: 0.64, roughness: 0.63, env: 0.68 })
      .then((o) => {
        if (C.dead) {
          o.userData.dispose();
          return;
        }
        ORG.fit(o, size);
        o.traverse((m) => {
          if (!m.isMesh) return;
          const a = m.material;
          if (id === "hpaxis_pit") a.color.copy(lin(C.T, 0xcb8078));
          if (id === "hpaxis_cell") {
            const hues = { cyto: 0x96595a, nucleus: 0x996681, er: 0xd08178, mito: 0xc47570, golgi: 0xa46763, dots: 0xc07971 };
            a.color.copy(lin(C.T, hues[m.name] || 0xc68174));
            if (root === C.views[3]) a.color.multiplyScalar(0.29);
            else a.color.multiplyScalar(0.58);
          }
          if (id === "kidney") a.color.multiplyScalar(2.5);
          if (!C.real) {
            a.normalScale.setScalar(0);
            a.clearcoat = 0;
            a.roughness = 0.88;
          }
        });
        g.add(o);
        C.dirty = true;
      })
      .catch((e) => console.error("adrenal", id, e));
    return g;
  }
  // Олекотените мрежи са от същите PDB структури. Нулата на каналите
  // е средната равнина на липидния слой, извънклетъчната страна е +Y.
  function protein(C, root, key, size, x, y, z, channel = false) {
    const T = C.T,
      g = group(C, root, x, y, z),
      id = "adrenal_" + key;
    const file = C.real ? ORG.meta[id].f : id + "_lo";
    MK.loadMesh(T, "m/" + file + ".txt")
      .then((src) => {
        if (C.dead) return;
        const b = src.clone();
        if (key === "kir" && C.real) {
          const f = b.index.array;
          for (let j = 0; j < f.length; j += 3) {
            const t = f[j];
            f[j] = f[j + 2];
            f[j + 2] = t;
          }
          b.computeVertexNormals();
        }
        if (!channel) {
          b.center();
          b.computeBoundingBox();
          const d = b.boundingBox.getSize(new T.Vector3()),
            k = size / Math.max(d.x, d.y, d.z);
          b.scale(k, k, k);
        }
        const mat = new T.MeshPhysicalMaterial({
          vertexColors: true,
          roughness: C.real ? 0.59 : 0.84,
          clearcoat: C.real ? 0.33 : 0,
          clearcoatRoughness: 0.36,
          envMapIntensity: 0.6,
        });
        const m = new T.Mesh(b, mat);
        g.add(m);
        g.userData.mat = mat;
        C.dirty = true;
      })
      .catch((e) => console.error("adrenal", key, e));
    return g;
  }

  const BG = L("хипоталамус", "hypothalamus"),
    NUC = L("ядро · GRE", "nucleus · GRE"),
    MASS = L("маса", "mass");
  // Позициите на етикетите са в относителни екранни координати, краят
  // на водещата линия е триизмерна точка в локалната система на обекта.
  function tag(C, i, obj, xyz, u, v, key, name, read, digits = 0, unit = "") {
    C.tags[i].push({
      obj,
      at: new C.T.Vector3(...xyz),
      u,
      v,
      color: LR[key][0],
      name: TT(name),
      read,
      digits,
      unit: TT(unit),
      last: NaN,
    });
  }
  function flow(C, i, obj, key, points, rate, style = "arrow") {
    const curve = new C.T.CatmullRomCurve3(points.map((p) => new C.T.Vector3(...p)));
    const a = curve.getSpacedPoints(48);
    C.paths[i].push({ obj, a, screen: new Float32Array(98), color: LR[key][0], rate, style, t: 0, amp: null });
  }
  function screen(C, obj, p) {
    const q = C.q.copy(p).applyMatrix4(obj.matrixWorld).project(C.G.cam);
    q.x = (1 + q.x) * C.w * 0.5;
    q.y = (1 - q.y) * C.h * 0.5;
    return q;
  }
  function drawFlow(C, f, S, dt) {
    const b = C.pen,
      a = f.screen,
      r = f.rate(S);
    const amp = Math.min(3.7, Math.log2(1 + Math.abs(r)));
    f.amp = f.amp === null ? amp : f.amp + (amp - f.amp) * (1 - Math.exp(-dt * 5));
    const m = f.amp;
    if (m < 0.001) return;
    for (let j = 0; j <= 48; j++) {
      const q = screen(C, f.obj, f.a[j]);
      if (q.z > 1) return;
      a[j * 2] = q.x;
      a[j * 2 + 1] = q.y;
    }
    const k = C.small ? 0.84 : 1,
      width = (1.3 + 1.8 * m) * k,
      rev = r < 0;
    b.lineCap = "round";
    b.lineJoin = "round";
    b.beginPath();
    b.moveTo(a[0], a[1]);
    for (let j = 2; j <= 96; j += 2) b.lineTo(a[j], a[j + 1]);
    b.strokeStyle = "#210f19";
    b.lineWidth = width + 2;
    b.globalAlpha = 0.38 * Math.min(1, m * 4);
    b.stroke();
    b.strokeStyle = f.color;
    b.lineWidth = width;
    b.globalAlpha = 0.55 * Math.min(1, m * 4);
    b.stroke();
    const j = rev ? 0 : 96,
      step = rev ? 2 : -2;
    const dir = Math.atan2(a[j + 1] - a[j + step + 1], a[j] - a[j + step]);
    b.save();
    b.translate(a[j], a[j + 1]);
    b.rotate(dir);
    b.fillStyle = f.color;
    b.globalAlpha = Math.min(1, m * 5);
    const h = k * (4 + 1.6 * m);
    if (f.style === "stop") b.fillRect(-2, -h * 1.6, 4, h * 3.2);
    else {
      b.beginPath();
      b.moveTo(2, 0);
      b.lineTo(-h * 1.6, -h);
      b.lineTo(-h, 0);
      b.lineTo(-h * 1.6, h);
      b.fill();
    }
    b.restore();
    f.t = (f.t + dt * (0.27 + 0.16 * m)) % 1;
    const count = (C.low ? 5 : 6) * m + 1;
    for (let l = 0; l < count; l++) {
      const u = (f.t + l * 0.618034) % 1,
        x = (rev ? 1 - u : u) * 47.999,
        n = Math.floor(x) * 2,
        t = x - n / 2;
      const dx = a[n + 2] - a[n],
        dy = a[n + 3] - a[n + 1],
        len = Math.hypot(dx, dy) || 1;
      const px = a[n] + dx * t,
        py = a[n + 1] + dy * t,
        tail = ((rev ? -1 : 1) * k * (3 + 3.5 * m)) / len;
      b.globalAlpha = Math.min(1, m * 6, count - l, u * 10, (1 - u) * 10);
      b.beginPath();
      b.moveTo(px - dx * tail, py - dy * tail);
      b.lineTo(px, py);
      b.lineWidth = k * (4 + m);
      b.strokeStyle = f.color;
      b.stroke();
      b.lineWidth = k * 1.6;
      b.strokeStyle = "#fff5fa";
      b.stroke();
    }
    b.globalAlpha = 1;
  }
  function drawTag(C, a, S) {
    const b = C.pen,
      value = a.read ? a.read(S) : null,
      scale = a.digits === 2 ? 100 : a.digits ? 10 : 1,
      v = value == null ? null : Math.round(value * scale) / scale;
    const name = a.dynamic ? a.dynamic(S) : a.name;
    if (a.last !== v || a.size !== C.small || a.prevName !== name) {
      a.prevName = name;
      a.last = v;
      a.size = C.small;
      a.text = name + (v === null ? "" : " " + fx(v, a.digits) + " " + a.unit);
      a.w = b.measureText(a.text).width + 23;
    }
    const p = screen(C, a.obj, a.at);
    if (p.z > 1) return;
    const w = a.w,
      x = clamp(C.w * a.u, w / 2 + 5, C.w - w / 2 - 5),
      y = clamp(C.h * a.v, 62, C.h - 59);
    b.beginPath();
    b.moveTo(p.x, p.y);
    b.lineTo(x, y);
    b.lineWidth = 2.6;
    b.strokeStyle = "rgba(15,12,25,.5)";
    b.stroke();
    b.lineWidth = 1;
    b.strokeStyle = a.color;
    b.stroke();
    b.beginPath();
    b.arc(p.x, p.y, 3, 0, 7);
    b.fillStyle = a.color;
    b.fill();
    b.beginPath();
    b.roundRect(x - w / 2, y - 11, w, 22, 7);
    b.fillStyle = "rgba(21,20,29,.91)";
    b.fill();
    b.strokeStyle = "#ffffff47";
    b.stroke();
    b.fillStyle = a.color;
    b.beginPath();
    b.arc(x - w / 2 + 9, y, 3, 0, 7);
    b.fill();
    b.fillStyle = "#f8f9fa";
    b.fillText(a.text, x + 3, y + 0.5);
  }

  function graph(C, S) {
    const H = C.history,
      b = C.pen,
      ph = C.small,
      w = C.w,
      h = C.h;
    const first = (H.i - H.n + 1 + SAMPLES) % SAMPLES,
      start = H.time[first],
      span = clamp(S.clk - start, 12, 48);
    const left = ph ? 34 : w * 0.54,
      right = w - 23,
      top = h * (ph ? 0.59 : 0.24),
      height = h * (ph ? 0.096 : 0.195),
      gap = ph ? 34 : 56;
    const dx = (right - left) / span,
      midnight = S.clk - S.hod;
    b.textAlign = "center";
    b.font = "600 13px Commissioner,sans-serif";
    b.fillStyle = "#f1f3f5";
    b.fillText(hourText(S.hod), ph ? w / 2 : (left + right) / 2, top - (ph ? 34 : 55));
    for (let r = 0; r < 2; r++) {
      const row = H.rows[r],
        data = row.data,
        y = top + r * (height + gap),
        base = y + height;
      let max = row.range;
      for (let i = 0; i < H.n; i++) max = Math.max(max, data[(first + i) % SAMPLES]);
      max = Math.ceil(max / row.range) * row.range;
      b.textAlign = "left";
      b.fillStyle = row.color;
      b.font = ph ? "600 12px Commissioner,sans-serif" : "600 15px Commissioner,sans-serif";
      b.fillText(row.name, left, y - 14);
      b.textAlign = "right";
      b.fillStyle = "#f1f3f5";
      b.fillText(fx(data[H.i], 1) + " " + row.unit, right, y - 14);
      b.font = "500 10px Commissioner,sans-serif";
      b.fillStyle = "#c8c8d0";
      b.fillText(max, left - 5, y + 3);
      b.fillText("0", left - 5, base);
      b.textAlign = "center";
      for (let j = Math.floor(start - midnight); j <= start - midnight + span; j++) {
        const hour = (j + 72) % 24,
          x = left + (j + midnight - start) * dx;
        if (hour >= 22 || hour < 6) {
          b.fillStyle = "#b9c6d425";
          b.fillRect(Math.max(left, x), y, Math.min(right, x + dx) - Math.max(left, x), height);
        }
        if (x >= left && hour % (span > 26 ? 12 : span > 14 ? 6 : 3) === 0) {
          b.fillStyle = "#ffffff28";
          b.fillRect(x, y, 1, height);
          if (r) {
            b.fillStyle = "#cccdd5";
            b.fillText(hourText(hour), x, base + 13);
          }
        }
      }
      b.fillStyle = "#ffffff52";
      b.fillRect(left, base, right - left, 1);
      for (let x = left; x < right; x += 7) b.fillRect(x, base - (height * row.ref) / max, 3, 1);
      b.strokeStyle = row.color;
      b.lineWidth = 2.4;
      b.beginPath();
      let px,
        py,
        prev = -Infinity;
      for (let j = 0; j < H.n; j++) {
        const idx = (first + j) % SAMPLES,
          tm = H.time[idx];
        px = left + (tm - start) * dx;
        py = base - (height * data[idx]) / max;
        if (tm - prev > 0.5) b.moveTo(px, py);
        else b.lineTo(px, py);
        if (H.events[idx]) {
          b.fillStyle = H.events[idx] === 1 ? LR.dex[0] : LR.syn[0];
          b.fillRect(px - 1, y, 2, height);
        }
        prev = tm;
      }
      b.stroke();
      b.fillStyle = row.color;
      b.beginPath();
      b.arc(px, py, 3.5, 0, 7);
      b.fill();
    }
  }
  function rhythm(C, g) {
    const ph = C.small;
    const kidney = organ(C, g, "kidney", ph ? 6.15 : 8.4, ph ? 0 : -3.95, ph ? 3.15 : 0.18, 0, -0.15);
    const s = ph ? 0.73 : 1;
    const a = group(C, g, kidney.position.x, kidney.position.y, 0);
    a.scale.setScalar(s);
    flow(
      C,
      0,
      a,
      "acth",
      [
        [-3.32, 1.14, 1],
        [-3, 2.46, 1.3],
        [-2, 2.92, 1.4],
        [-0.86, 2.57, 1.55],
      ],
      (v) => v.ACTH / 28,
    );
    flow(
      C,
      0,
      a,
      "cort",
      [
        [-0.45, 2.46, 1.57],
        [0.55, 1.68, 1.82],
        [0.07, 0.42, 2.1],
        [-1.48, -0.22, 1.85],
        [-2.52, -0.36, 1.32],
      ],
      (v) => v.secF / 16,
    );
    tag(C, 0, a, [-3, 2.46, 1.3], ph ? 0.13 : 0.09, ph ? 0.155 : 0.22, "acth", "ACTH");
    tag(C, 0, a, [-0.46, 2.75, 1.54], ph ? 0.8 : 0.39, ph ? 0.15 : 0.17, "cort", L("секреция", "secretion"), (v) => v.secF, 1, day);
  }
  function pituitary(C, g) {
    organ(C, g, "hpaxis_pit", 8.55, 0, 0.03, 0, -0.28);
    flow(
      C,
      1,
      g,
      "crh",
      [
        [0.3, 2, 2.07],
        [-0.13, 0.85, 1.47],
        [-0.35, -0.4, 1.18],
        [-0.25, -2.3, 1.4],
      ],
      (s) => s.CRH / 0.65,
    );
    flow(
      C,
      1,
      g,
      "acth",
      [
        [0.3, -2.65, 1.6],
        [1.9, -2.93, 1.85],
        [3.16, -2.43, 1.6],
        [3.99, -1.18, 0.77],
      ],
      (s) => s.ACTH / 32,
    );
    flow(
      C,
      1,
      g,
      "fb",
      [
        [4.03, -0.51, 0.77],
        [4.13, 1.18, 0.65],
        [3.43, 2.25, 0.83],
        [2.05, 2.63, 1.35],
      ],
      (s) => s.FB / 13,
      "stop",
    );
    flow(
      C,
      1,
      g,
      "fb",
      [
        [4.03, -0.51, 0.77],
        [3, -0.55, 1.25],
        [1.9, -1.36, 1.73],
        [1.1, -2.07, 1.63],
      ],
      (s) => s.FB / 13,
      "stop",
    );
    tag(C, 1, g, [-1.3, 2.4, 1.9], 0.17, 0.23, "crh", BG);
    tag(C, 1, g, [-0.29, -0.06, 1.1], 0.18, 0.5, "crh", "CRH", (s) => s.CRH, 2, "×");
    tag(C, 1, g, [1.69, -2.92, 1.84], 0.8, 0.81, "acth", "ACTH", (s) => s.ACTH, 0, "pg/mL");
    tag(C, 1, g, [4, 1, 0.7], 0.83, 0.28, "fb", LR.fb[1], (s) => s.FB, 1, "µg/dL");
  }
  // Разрез по контура на дясната жлеза от BodyParts3D (cm).
  // prettier-ignore
  const ADR_SEC = [[0.3,1.502],[0.362,1.466],[0.424,1.431],[0.483,1.392],[0.544,1.356],[0.6,1.312],[0.651,1.263],[0.7,1.211],[0.746,1.157],[0.788,1.099],[0.828,1.04],[0.863,0.979],[0.897,0.916],[0.926,0.851],[0.954,0.786],[0.98,0.719],[1.002,0.652],[1.023,0.584],[1.044,0.516],[1.059,0.446],[1.074,0.377],[1.088,0.307],[1.104,0.238],[1.125,0.17],[1.147,0.102],[1.166,0.033],[1.181,-0.036],[1.195,-0.106],[1.202,-0.177],[1.206,-0.248],[1.204,-0.319],[1.196,-0.389],[1.182,-0.459],[1.164,-0.528],[1.14,-0.595],[1.115,-0.662],[1.088,-0.727],[1.066,-0.795],[1.044,-0.862],[1.02,-0.929],[0.996,-0.996],[0.971,-1.063],[0.946,-1.129],[0.92,-1.195],[0.892,-1.261],[0.857,-1.323],[0.817,-1.382],[0.773,-1.437],[0.72,-1.484],[0.657,-1.517],[0.589,-1.536],[0.519,-1.548],[0.449,-1.561],[0.379,-1.575],[0.31,-1.593],[0.246,-1.623],[0.19,-1.666],[0.14,-1.717],[0.094,-1.771],[0.056,-1.831],[0.023,-1.894],[0.0,-1.962],[-0.022,-2.029],[-0.051,-2.094],[-0.098,-2.145],[-0.168,-2.151],[-0.232,-2.12],[-0.294,-2.086],[-0.359,-2.057],[-0.425,-2.031],[-0.489,-2.0],[-0.548,-1.961],[-0.607,-1.921],[-0.66,-1.874],[-0.712,-1.825],[-0.76,-1.773],[-0.807,-1.72],[-0.853,-1.665],[-0.898,-1.61],[-0.944,-1.556],[-0.99,-1.501],[-1.036,-1.448],[-1.087,-1.398],[-1.14,-1.35],[-1.193,-1.303],[-1.228,-1.241],[-1.249,-1.173],[-1.258,-1.103],[-1.264,-1.032],[-1.275,-0.962],[-1.295,-0.893],[-1.326,-0.829],[-1.357,-0.765],[-1.388,-0.702],[-1.407,-0.633],[-1.403,-0.563],[-1.392,-0.493],[-1.387,-0.422],[-1.38,-0.351],[-1.369,-0.281],[-1.356,-0.211],[-1.336,-0.143],[-1.316,-0.074],[-1.291,-0.008],[-1.262,0.057],[-1.228,0.119],[-1.192,0.181],[-1.161,0.244],[-1.134,0.31],[-1.113,0.378],[-1.101,0.448],[-1.089,0.518],[-1.076,0.588],[-1.059,0.657],[-1.028,0.721],[-0.994,0.783],[-0.956,0.843],[-0.928,0.906],[-0.924,0.977],[-0.91,1.046],[-0.892,1.115],[-0.864,1.18],[-0.826,1.24],[-0.781,1.295],[-0.729,1.344],[-0.675,1.39],[-0.62,1.435],[-0.564,1.479],[-0.501,1.512],[-0.436,1.539],[-0.369,1.564],[-0.302,1.589],[-0.236,1.615],[-0.168,1.637],[-0.098,1.643],[-0.027,1.636],[0.042,1.618],[0.108,1.594],[0.174,1.567],[0.238,1.535]];
  function section(C, root) {
    const T = C.T,
      g = group(C, root, C.small ? 1.46 : 1, 0.14, 0);
    g.scale.setScalar(C.sectionScale);
    const gland = group(C, g);
    const OP = ADR_SEC,
      NP = OP.length,
      seg = [];
    let per = 0;
    for (let i = 0; i < NP; i++) {
      const a = OP[i],
        b = OP[(i + 1) % NP],
        l = Math.hypot(b[0] - a[0], b[1] - a[1]);
      seg.push([a[0], a[1], b[0], b[1], per, l]);
      per += l;
    }
    const near = (x, y) => {
      let best = 1e9,
        pp = 0;
      for (const [ax, ay, bx, by, p0, l] of seg) {
        const dx = bx - ax,
          dy = by - ay,
          u = clamp(((x - ax) * dx + (y - ay) * dy) / (l * l), 0, 1),
          qx = ax + u * dx - x,
          qy = ay + u * dy - y,
          d = qx * qx + qy * qy;
        if (d < best) {
          best = d;
          pp = p0 + u * l;
        }
      }
      return [Math.sqrt(best), pp];
    };
    let X0 = 1e9,
      X1 = -1e9,
      Y0 = 1e9,
      Y1 = -1e9;
    OP.forEach(([x, y]) => {
      X0 = Math.min(X0, x);
      X1 = Math.max(X1, x);
      Y0 = Math.min(Y0, y);
      Y1 = Math.max(Y1, y);
    });
    X0 -= 0.05;
    X1 += 0.05;
    Y0 -= 0.05;
    Y1 += 0.05;
    // Карта на дълбочината под капсулата, радиалните снопчета и фината зърнистост.
    const n = C.real ? 256 : 128,
      texels = new Uint8Array(n * n * 4),
      rnd = RNG(87);
    for (let j = 0; j < n; j++)
      for (let i = 0; i < n; i++) {
        const x = X0 + ((i + 0.5) / n) * (X1 - X0),
          y = Y0 + ((j + 0.5) / n) * (Y1 - Y0),
          k = 4 * (j * n + i);
        const [d, p] = near(x, y),
          grain = rnd() - 0.5;
        const folds = Math.sin(22 * x + Math.sin(17 * y)) + Math.cos(28 * y + Math.sin(33 * x));
        texels[k] = clamp(115 + 55 * grain + 13 * folds + 13 * Math.sin(66 * p + d * 4), 0, 255);
        texels[k + 1] = Math.round(170 * d);
        texels[k + 2] = Math.round(127 + 89 * Math.sin(p * 119 + d * 5 + folds) + 30 * grain);
        texels[k + 3] = 255;
      }
    const tex = new T.DataTexture(texels, n, n, T.RGBAFormat);
    tex.minFilter = tex.magFilter = T.LinearFilter;
    tex.needsUpdate = true;
    const thickness = { value: 0.6 },
      pale = { value: 0 };
    const mat = new T.MeshPhysicalMaterial({
      map: tex,
      bumpMap: tex,
      bumpScale: 0.028,
      roughness: 0.72,
      clearcoat: 0.47,
      clearcoatRoughness: 0.3,
    });
    mat.onBeforeCompile = (sh) => {
      sh.uniforms.thickness = thickness;
      sh.uniforms.pale = pale;
      sh.fragmentShader =
        "uniform float thickness,pale;\n" +
        sh.fragmentShader.replace(
          "#include <map_fragment>",
          `
        vec3 t=texture2D(map,vUv).rgb;
        float d=t.g*1.5+.045*(t.r-.46);
        float u=(d-.035)/thickness;
        vec3 c=mix(vec3(.56,.22,.19),vec3(.29,.051,.047),smoothstep(-.015,.025,u));
        c=mix(c,vec3(.6,.19,.13)*(.64+.5*t.b),smoothstep(.14,.19,u));
        c=mix(c,vec3(.245,.045,.066),smoothstep(.795,.85,u));
        c=mix(c,vec3(.64,.43,.39),pale);
        c=mix(c,vec3(.26,.072,.085),smoothstep(.975,1.02,u));
        float v=length((vUv-vec2(.533,.49))*vec2(1.,1.3));
        c*=.22+.78*smoothstep(.03,.046,v);
        diffuseColor.rgb=c*(.45+1.17*t.r);`,
        );
    };
    const face = new T.ShapeGeometry(new T.Shape(OP.map((p) => new T.Vector2(...p))));
    const pos = face.attributes.position,
      uv = face.attributes.uv;
    for (let i = 0; i < pos.count; i++) uv.setXY(i, (pos.getX(i) - X0) / (X1 - X0), (pos.getY(i) - Y0) / (Y1 - Y0));
    gland.add(new T.Mesh(face, mat));
    C.G.ren.localClippingEnabled = true;
    function tissue(file, par, color, clip) {
      MK.loadMesh(T, "m/bp_" + file + ".txt")
        .then((src) => {
          if (C.dead) return;
          const geo = src.clone(),
            p = geo.attributes.position;
          const attr = new T.BufferAttribute(new Float32Array(p.count * 2), 2);
          for (let i = 0; i < p.count; i++) attr.setXY(i, 0.5 + 0.104 * p.getX(i) + 0.05 * p.getZ(i), 0.5 + 0.085 * p.getY(i));
          geo.setAttribute("uv", attr);
          const m = ORG.material({ color: lin(T, color) }, { scale: 5, variation: 0.44, roughness: 0.68 });
          m.bumpMap = tex;
          m.bumpScale = 0.018;
          if (clip) m.clippingPlanes = [new T.Plane(new T.Vector3(0, 0, -1), 0)];
          par.add(new T.Mesh(geo, m));
          C.dirty = true;
        })
        .catch((e) => console.error("adrenal", file, e));
    }
    tissue("adrR", gland, 0xe19784, true);
    tissue("kidR", g, 0x943d39, false);
    const vein = [
      [0.02, -0.26, 0.04],
      [0.93, -0.29, 0.1],
      [1.63, -0.39, 0.28],
      [2.2, -0.61, 0.53],
      [2.6, -1.5, 1.1],
      [2.8, -3.2, 1.55],
    ];
    const curve = new T.CatmullRomCurve3(vein.map((p) => new T.Vector3(...p)));
    gland.add(
      MK.ptube(T, curve, (u) => 0.077 + 0.045 * u + 0.009 * Math.sin(21 * u), {
        mat: ORG.material({ color: lin(T, 0x844c63) }, { scale: 8 }),
      }),
    );
    const branch = (key, start, mid, rate, dy) => {
      const path = [start, mid, ...vein.slice(0, 4).map(([x, y, z]) => [x, y + dy, z + 0.11])];
      flow(C, 2, gland, key, path, rate);
    };
    branch("ald", [-0.44, 1.488, 0.1], [-0.3, 0.72, 0.13], (s) => s.Ald / 6, 0.056);
    branch("cort", [-0.98, -0.08, 0.1], [-0.49, -0.03, 0.12], (s) => s.Cort / 12, 0);
    branch("androgen", [0.11, -1.2, 0.09], [-0.11, -0.6, 0.1], (s) => s.And, -0.056);
    tag(C, 2, gland, [-0.44, 1.488, 0.1], 0.17, 0.2, "ald", L("гломерулоза", "glomerulosa"), (s) => s.Ald, 1, "ng/dL");
    tag(
      C,
      2,
      gland,
      [-0.98, -0.08, 0.1],
      0.16,
      C.small ? 0.41 : 0.48,
      "cort",
      L("фасцикулата", "fasciculata"),
      (s) => s.Cort,
      1,
      "µg/dL",
    );
    tag(C, 2, gland, [0.11, -1.2, 0.1], 0.2, 0.8, "androgen", L("ретикуларис", "reticularis"), (s) => s.And, 1, "×");
    tag(C, 2, gland, [0.18, 0.04, 0.1], 0.82, C.small ? 0.32 : 0.36, "oh", L("медула", "medulla"));
    tag(C, 2, gland, [0.81, -0.92, 0.1], 0.83, 0.73, "star", MASS, (s) => s.Mass, 2, "×");
    // Точките на произход се местят заедно с границите на зоните.
    const zDepth = [0.075, 0.46, 0.915],
      edge = [
        [-0.44, 1.56],
        [-1.34, -0.08],
        [0.11, -1.86],
      ];
    const bases = C.paths[2].map((f) => f.a.slice(0, 19).map((v) => v.clone()));
    C.animate[2] = (s, dt) => {
      const res = s.p.res / 100,
        goal = 0.6 * Math.sqrt(Math.max(0.05, s.Mass * res)),
        a = 1 - Math.exp(-dt * 5);
      if (Math.abs(thickness.value - goal) + Math.abs(pale.value - 0.68 * (1 - res)) > 0.0005) {
        thickness.value += (goal - thickness.value) * a;
        pale.value += (0.68 * (1 - res) - pale.value) * a;
        C.dirty = true;
      }
      for (let j = 0; j < 3; j++) {
        const t = C.tags[2][j].at,
          d = 0.035 + thickness.value * zDepth[j];
        t.set(edge[j][0] + (j === 1 ? d : 0), edge[j][1] + (j === 1 ? 0 : j === 0 ? -d : d), 0.1);
        const path = C.paths[2][j].a,
          org = bases[j];
        C.temp.copy(t).sub(org[0]);
        for (let n = 0; n < 19; n++) path[n].copy(org[n]).addScaledVector(C.temp, 1 - sstep(0, 19, n));
      }
    };
  }

  function synthesis(C, g) {
    const cell = organ(C, g, "hpaxis_cell", 15.6, -0.8, -3.5, -2.7, 0.12);
    cell.rotation.z = 0.46;
    const mito = organ(C, g, "energy_mito", 5.15, -2.4, 1, 0.28, 0.15);
    mito.rotation.z = 0.25;
    const cyp = protein(C, g, "cyp", 3.55, 1.96, -0.57, 1.03);
    flow(
      C,
      3,
      g,
      "acth",
      [
        [-4.72, 3.16, 1],
        [-4.36, 2.72, 1.4],
        [-3.93, 2.13, 1.66],
      ],
      (s) => s.eA * 6,
    );
    flow(
      C,
      3,
      g,
      "star",
      [
        [-3.91, 2.08, 1.68],
        [-3.07, 1.53, 1.97],
        [-2.27, 0.66, 2.04],
        [-1.23, -0.47, 2.14],
      ],
      (s) => s.stero,
    );
    flow(
      C,
      3,
      g,
      "oh",
      [
        [-1.23, -0.47, 2.14],
        [-0.68, -0.78, 2.33],
        [0.94, -0.52, 2.54],
        [1.85, -0.36, 2.64],
      ],
      (s) => s.p.e21 / 100,
    );
    flow(
      C,
      3,
      g,
      "cort",
      [
        [2.07, -0.35, 2.54],
        [3.45, 0.41, 2.26],
        [4.3, 1.5, 1.58],
        [4.62, 2.54, 0.93],
      ],
      (s) => s.secF / 16,
    );
    flow(
      C,
      3,
      g,
      "androgen",
      [
        [-1.31, -0.51, 2.1],
        [-2.19, -1.8, 2.04],
        [-3.71, -2.32, 1.42],
        [-4.82, -2.76, 0.85],
      ],
      (s) => s.And,
    );
    tag(C, 3, g, [-4.07, 2.39, 1.6], 0.12, 0.185, "acth", "MC2R", (s) => 100 * s.eA, 0, "%");
    tag(C, 3, g, [-2.91, 1.45, 1.96], 0.48, 0.22, "star", "StAR", (s) => s.stero, 2, "×");
    tag(C, 3, g, [-0.7, -0.92, 2.37], 0.38, 0.7, "oh", "17-OHP", (s) => s.OHP, 1, "×");
    tag(C, 3, cyp, [0.6, -0.12, 1.31], 0.82, 0.7, "star", "CYP21", (s) => s.p.e21, 0, "%");
    tag(C, 3, g, [4.23, 1.47, 1.69], 0.83, 0.34, "cort", LR.cort[1], (s) => s.secF, 1, day);
    tag(C, 3, g, [-3.84, -2.33, 1.4], 0.18, 0.84, "androgen", LR.androgen[1], (s) => s.And, 1, "×");
    const rnd = RNG(431),
      n = C.low ? 64 : 96,
      offsets = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) {
      const a = rnd() * 6.28,
        r = Math.sqrt(rnd());
      offsets.set([r * Math.cos(a), r * Math.sin(a), rnd()], 3 * i);
    }
    // Облак от междинни продукти непосредствено пред активния център.
    let count = 0,
      phase = 0;
    C.animate[3] = (s, dt) => {
      phase += dt * s.p.e21 * 0.027;
      cyp.rotation.y = 0.18 + 0.22 * Math.sin(phase);
      if (cyp.userData.mat) cyp.userData.mat.color.setScalar(0.25 + (0.75 * s.p.e21) / 100);
      count += (Math.min(n, (Math.sqrt(s.OHP) * n) / 8) - count) * (1 - Math.exp(-dt * 5));
      C.dirty = true;
    };
    C.extra[3] = () => {
      const b = C.pen,
        q = C.temp;
      for (let j = 0; j < count; j++) {
        const f = offsets[j * 3 + 2],
          a = C.time + f * 17;
        q.set(-0.6 + offsets[j * 3] * 1.06 + 0.09 * Math.sin(a), -0.68 + offsets[j * 3 + 1] * 0.91 + 0.1 * Math.cos(a), 2.22 + f * 0.51);
        const p = screen(C, g, q);
        b.globalAlpha = 0.9 * Math.min(1, count - j);
        b.fillStyle = LR.oh[0];
        b.strokeStyle = "#545666";
        b.lineWidth = 1;
        b.beginPath();
        b.ellipse(p.x, p.y, 2 + 2.4 * f, 1.7 + f, a, 0, 7);
        b.fill();
        b.stroke();
      }
      b.globalAlpha = 1;
    };
  }
  function target(C, g) {
    const cell = organ(C, g, "hpaxis_cell", 9.14, -0.17, 0.04, -0.7, 0.16);
    cell.rotation.z = -0.15;
    const gr = protein(C, g, "gr", 1.68, 2.02, 0.3, 1.85),
      hsp = protein(C, g, "hsp", 2.37, 2.31, 0.4, 1.16);
    flow(
      C,
      4,
      g,
      "cort",
      [
        [4.96, 2.73, 0.31],
        [3.54, 2.37, 1.2],
        [2.71, 1.21, 2.11],
        [1.88, 0.25, 2.41],
      ],
      (s) => s.Cort / 11,
    );
    flow(
      C,
      4,
      g,
      "rna",
      [
        [-1.54, -0.58, 1.32],
        [-1.61, -1.26, 1.44],
        [-0.33, -1.97, 1.5],
        [0.87, -2.73, 1.1],
      ],
      (s) => s.GR * 2.2,
    );
    tag(C, 4, g, [3.89, 2.54, 1.15], 0.82, 0.19, "cort", LR.cort[1], (s) => s.Cort, 1, "µg/dL");
    tag(C, 4, hsp, [0.68, 0.18, 0.92], 0.87, 0.61, "hsp", "HSP90");
    tag(C, 4, gr, [0, 0.1, 0.67], 0.53, 0.27, "gr", "GR", (s) => 100 * s.GR, 0, "%");
    tag(C, 4, g, [-1.88, -0.22, 1.03], 0.15, 0.51, "rna", NUC);
    tag(C, 4, g, [0.81, -2.71, 1.13], 0.72, 0.82, "rna", LR.rna[1]);
    let phase = 0;
    C.animate[4] = (s, dt) => {
      phase = (phase + dt * (0.47 * Math.sqrt(s.GR))) % 1;
      const move = sstep(0.16, 0.62, phase),
        reset = sstep(0.82, 0.99, phase);
      gr.position.set(1.88 - 3.46 * move, 0.25 + 0.63 * Math.sin(Math.PI * move) - 0.56 * move, 2.03 - 0.22 * move);
      gr.rotation.y = 0.7 + phase * 2.3;
      gr.scale.setScalar((0.89 - 0.24 * move) * (0.05 + 0.95 * sstep(0, 0.1, phase) * (1 - reset)));
      const off = sstep(0.09, 0.34, phase) * (1 - sstep(0.72, 1, phase));
      hsp.position.set(2.08 + 0.16 * off, 0.56 - 1.41 * off, 1.24);
      hsp.rotation.z = 0.6 * off;
      C.dirty = true;
    };
  }
  function channels(C, g) {
    const T = C.T,
      a = group(C, g, 0, -0.31, 0);
    a.scale.setScalar(C.channelScale);
    const bil = MK.bilayer(T, {
      w: C.small ? 36 : 50,
      d: C.low ? 7 : 9,
      z0: -2.7,
      holes: [
        [-6, 0, 2.31],
        [6, 0, 3.91],
      ],
      sp: C.low ? 1.02 : 0.87,
      pal: [
        [0xe5887e, 0xdb756f, 0xf5a693],
        [0xcc7971, 0xf29f97, 0xdf816a],
      ],
      tail: 0xa16062,
    });
    a.add(bil);
    // Интензитетът на светлината в сърцевината намалява навътре от полярните глави.
    const core = bil.userData.core;
    if (core) {
      const patch = core.material.onBeforeCompile;
      core.material.onBeforeCompile = (sh) => {
        patch(sh);
        sh.vertexShader =
          "varying float tailDepth;\n" +
          sh.vertexShader.replace("#include <begin_vertex>", "#include <begin_vertex>\n tailDepth=position.y;");
        sh.fragmentShader =
          "varying float tailDepth;\n" +
          sh.fragmentShader.replace(
            "#include <color_fragment>",
            "#include <color_fragment>\n diffuseColor.rgb*=.46+.42*abs(tailDepth)+.11*sin(vBx.x*28.0+sin(8.*vBx.x+tailDepth*1.4));",
          );
      };
      core.material.customProgramCacheKey = () => "adrenalBilayer";
    }
    const na = protein(C, a, "enac", 1, -6, 0, 0, true),
      k = protein(C, a, "kir", 1, 6, 0, 0, true);
    flow(
      C,
      5,
      a,
      "na",
      [
        [-8, 10, 2],
        [-6.4, 7.6, 4],
        [-6, 1, 3.5],
        [-6, -5, 2.48],
        [-4.7, -8, 2],
      ],
      (s) => s.ENaC,
    );
    flow(
      C,
      5,
      a,
      "romk",
      [
        [5, -10, 2.5],
        [6, -6, 4.68],
        [6, 0.7, 4.55],
        [6.2, 6, 3.5],
        [8.1, 9, 2],
      ],
      (s) => s.UK / 95,
    );
    flow(
      C,
      5,
      a,
      "ald",
      [
        [-12, -5, 1],
        [-9, -8, 2],
        [-6, -9, 2],
        [-1.9, -8.86, 1],
      ],
      (s) => s.Ald / 6,
    );
    tag(C, 5, a, [-6.25, 5.55, 3.63], 0.18, 0.25, "na", "ENaC", (s) => s.ENaC, 2, "×");
    tag(C, 5, a, [7.3, 1.8, 3.55], 0.83, 0.41, "romk", "ROMK");
    tag(C, 5, a, [7.28, 8.25, 3], 0.83, 0.19, "romk", "K⁺", (s) => s.UK, 0, kday);
    tag(C, 5, a, [-9, -8, 2], 0.18, 0.74, "ald", LR.ald[1], (s) => s.Ald, 1, "ng/dL");
    tag(C, 5, a, [-1.9, -8.86, 1], 0.52, 0.84, "ald", "MR", (s) => s.MR * 100, 0, "%");
    C.animate[5] = (s, dt) => {
      na.rotation.y = 0.07 * Math.sin(C.time * 2.2);
      k.rotation.y = 0.05 * Math.cos(C.time * 1.7);
      if (na.userData.mat) na.userData.mat.color.setScalar(0.26 + 0.25 * Math.min(1.65, s.ENaC));
      C.dirty = true;
    };
  }
  function loops(C, g) {
    const ph = C.small;
    const pit = group(C, g, ph ? -2.37 : -4.02, ph ? 2.69 : 0.66, 0);
    const kid = group(C, g, ph ? 1.34 : 2.92, ph ? -1.68 : -0.16, 0);
    if (ph) {
      pit.scale.setScalar(0.83);
      kid.scale.setScalar(0.92);
    }
    organ(C, pit, "hpaxis_pit", 6.08, 0, 0, 0, 0.28);
    organ(C, kid, "kidney", 7.61, 0, 0, 0, -0.15);
    const start = [pit.position.x + 0.68, pit.position.y - 1.86, 1.46],
      stop = [kid.position.x - 0.52, kid.position.y + 2.48, 1.53];
    flow(
      C,
      6,
      g,
      "acth",
      [start, ph ? [-1, 0.26, 1.6] : [-1.55, -0.76, 1.73], ph ? [-0.39, 0.71, 1.7] : [-0.63, 1.23, 1.5], stop],
      (s) => s.Aeff / 34,
    );
    flow(
      C,
      6,
      g,
      "fb",
      [
        stop,
        ph ? [1.55, 3.5, 1.3] : [1.49, 3.41, 1.1],
        ph ? [0.2, 4.47, 1.5] : [-0.32, 3.57, 1.35],
        [pit.position.x + 1.33, pit.position.y + 1.51, 1.5],
      ],
      (s) => s.FB / 10,
      "stop",
    );
    flow(
      C,
      6,
      kid,
      "ang",
      [
        [0.1, -0.21, 1.94],
        [-0.9, 0.1, 1.87],
        [-1.34, 1.14, 1.8],
        [-0.78, 2.15, 1.54],
      ],
      (s) => s.AngII,
    );
    flow(
      C,
      6,
      kid,
      "ald",
      [
        [0.29, 2.54, 1.7],
        [1.64, 2.03, 1.95],
        [2.17, 1.13, 1.89],
        [1.52, -0.31, 2.11],
      ],
      (s) => s.Ald / 7,
    );
    flow(
      C,
      6,
      kid,
      "k",
      [
        [0.16, -0.18, 2.05],
        [-0.29, -1.27, 1.62],
        [-0.37, -2.45, 1.21],
        [-0.26, -3.69, 0.75],
      ],
      (s) => s.UK / 100,
    );
    flow(
      C,
      6,
      kid,
      "artery",
      [
        [-2.69, 0.65, 0.71],
        [-2.53, 0.06, 0.77],
        [-2.02, -0.41, 0.97],
        [-0.64, -0.41, 1.08],
      ],
      (s) => (s.MAP / 93) * (1 + 0.43 * Math.sin(C.time * 5)),
    );
    tag(C, 6, g, start, 0.16, ph ? 0.48 : 0.74, "acth", "ACTH", (s) => s.Aeff, 0, "pg/mL");
    C.tags[6][0].dynamic = (s) => (s.Ax >= 0.5 ? "ACTH + Ax" : "ACTH");
    tag(C, 6, g, stop, ph ? 0.78 : 0.5, ph ? 0.18 : 0.15, "fb", LR.fb[1], (s) => s.FB, 1, "µg/dL");
    tag(C, 6, kid, [-1.19, 0.86, 1.82], ph ? 0.2 : 0.49, ph ? 0.61 : 0.46, "ang", "Ang II", (s) => s.AngII, 2, "×");
    tag(C, 6, kid, [1.88, 1.77, 1.91], 0.86, ph ? 0.35 : 0.28, "ald", LR.ald[1], (s) => s.Ald, 1, "ng/dL");
    tag(C, 6, kid, [-0.31, -2.94, 1.12], 0.82, 0.81, "k", "K⁺", (s) => s.UK, 0, kday);
    tag(C, 6, kid, [-2.55, -0.12, 0.86], ph ? 0.19 : 0.45, 0.78, "artery", "MAP", (s) => s.MAP, 0, "mmHg");
  }
  function paint(C) {
    const { G, cv, pen: b, si: i, V: S } = C;
    const w = G.cv.clientWidth,
      h = G.cv.clientHeight;
    if (!w || !h) return;
    if (w !== C.w || h !== C.h) {
      C.w = w;
      C.h = h;
      C.dirty = true;
      const k = Math.min(window.devicePixelRatio || 1, C.low ? 1.5 : 2);
      cv.width = w * k;
      cv.height = h * k;
      b.setTransform(k, 0, 0, k, 0, 0);
    }
    // Статичните тъкани не изискват ново осветяване за всяка движеща се частица.
    // При flyTo продължаваме до установяване на камерата.
    if (C.dirty || !G.cam.position.equals(C.eye) || !G.cam.quaternion.equals(C.orientation)) {
      C.eye.copy(G.cam.position);
      C.orientation.copy(G.cam.quaternion);
      C.renderScene();
      C.dirty = false;
    }
    b.clearRect(0, 0, w, h);
    b.textBaseline = "middle";
    b.textAlign = "center";
    if (C.elapsed < 0.09) return;
    if (C.elapsed < 0.56) cv.style.opacity = String(sstep(0.09, 0.5, C.elapsed));
    for (let j = 0; j < C.paths[i].length; j++) drawFlow(C, C.paths[i][j], S, C.dt);
    if (C.extra[i]) C.extra[i]();
    b.font = C.small ? "600 11px Commissioner,sans-serif" : "600 13px Commissioner,sans-serif";
    if (C.elapsed > 0.3) for (let j = 0; j < C.tags[i].length; j++) drawTag(C, C.tags[i][j], S);
    if (i === 0) graph(C, S);
    if (i === 2 || i === 5) {
      const d = G.cam.position.length(),
        length = (h * (i === 2 ? C.sectionScale : C.channelScale * 5)) / (0.68865 * d);
      const x = 14,
        y = h - 63;
      b.fillStyle = "#f0f0f4";
      b.fillRect(x, y, length, 1.5);
      b.fillRect(x, y - 3, 1, 7);
      b.fillRect(x + length, y - 3, 1, 7);
      b.font = "600 10px Commissioner,sans-serif";
      b.fillText(i === 2 ? "1 cm" : "5 nm", x + length * 0.5, y - 10);
    }
  }
  function build(G, T, C, H) {
    H.ctx = C;
    C.H = H;
    C.real = isReal();
    C.low = LOW();
    C.si = -1;
    C.time = 0;
    C.small = G.cv.clientWidth < 520 || G.cv.clientWidth / G.cv.clientHeight < 1.23;
    C.V = Object.assign({}, N0, { p: Object.assign({}, P0) });
    C.history = {
      n: 0,
      i: -1,
      time: new Float64Array(SAMPLES),
      events: new Uint8Array(SAMPLES),
      ax: 0,
      dex: 0,
      rows: [
        { data: new Float32Array(SAMPLES), name: "ACTH", unit: "pg/mL", range: 50, ref: 38, color: LR.acth[0] },
        { data: new Float32Array(SAMPLES), name: TT(LR.cort[1]), unit: "µg/dL", range: 20, ref: 14, color: LR.cort[0] },
      ],
    };
    C.eye = new T.Vector3();
    C.orientation = new T.Quaternion();
    C.temp = new T.Vector3();
    C.q = new T.Vector3();
    C.cv = document.createElement("canvas");
    C.cv.style.cssText = "position:absolute;inset:0;width:100%;height:100%;pointer-events:none";
    C.pen = C.cv.getContext("2d");
    C.credit = document.createElement("div");
    C.credit.className = "credit3d org";
    C.credit.style.cssText =
      "left:7px!important;right:auto!important;bottom:6px!important;top:auto!important;max-width:" +
      (C.small ? "94%" : "62%") +
      "!important;font-size:10px;line-height:1.35";
    G.cv.parentNode.append(C.cv, C.credit);
    G.scene.children.forEach((l) => {
      if (l.isLight) l.intensity *= 0.4;
    });
    ORG.env(G).then(() => {
      if (C.dead) {
        G.scene.environment?.dispose();
        return;
      }
      C.dirty = true;
    });
    C.views = [];
    C.tags = [];
    C.paths = [];
    C.animate = [];
    C.extra = [];
    C.channelScale = C.small ? 0.412 : 0.367;
    C.sectionScale = C.small ? 2.09 : 2.32;
    [rhythm, pituitary, section, synthesis, target, channels, loops].forEach((fn, i) => {
      C.tags.push([]);
      C.paths.push([]);
      const g = group(C, G.scene);
      C.views.push(g);
      g.visible = false;
      fn(C, g);
    });
    // При по-тясна колона в пейзажен режим оставяме място за графиката.
    if (!C.small) {
      const fit = clamp(G.cv.clientWidth / G.cv.clientHeight / 1.62, 0.75, 1);
      C.views[0].scale.setScalar(fit);
      C.views[6].scale.setScalar(fit);
    }
    C.renderScene = G.render;
    G.render = () => {
      if (!C.dead) paint(C);
    };
    if (window.__ADRENAL_DBG) window.__adrenalDbg = { ctx: C, T };
  }
  function update(C, i, dt) {
    const S = readState(C);
    record(C.history, S);
    C.time += dt;
    C.dt = dt;
    if (i !== C.si) {
      if (C.si >= 0) C.views[C.si].visible = false;
      C.views[i].visible = true;
      C.elapsed = C.si < 0 ? 1 : 0;
      C.si = i;
      C.dirty = true;
      const el = C.G.cv.closest(".stage-card")?.querySelector(".legend");
      if (el)
        el.innerHTML = legs[i].map(([c, l]) => '<span><i class="dot" style="background:' + c + '"></i>' + TT(l) + "</span>").join("");
      credit(C, i);
    }
    C.elapsed += dt;
    if (C.animate[i]) C.animate[i](S, dt);
  }
  function readState(ctx) {
    let s = null;
    try {
      s = ctx.H.get ? ctx.H.get() : null;
    } catch (e) {
      s = null;
    }
    if (!s || !isFinite(s.Cort)) s = MOCK();
    const V = ctx.V,
      p = s.p || P0;
    for (const k in N0) V[k] = isFinite(s[k]) ? +s[k] : N0[k];
    for (const k in P0) V.p[k] = isFinite(p[k]) ? +p[k] : P0[k];
    return V;
  }
  function stats(ctx, i) {
    const V = ctx.V;
    if (!V) return [];
    const hh = hourText(V.hod);
    const cl = TT(L("Час", "Time")),
      co = TT(L("Кортизол", "Cortisol")),
      al = TT(L("Алдостерон", "Aldosterone")),
      nrm = " " + TT(L("× норма", "× normal"));
    if (i === 0)
      return [
        [cl, hh],
        ["ACTH", fx(V.ACTH, 1) + " pg/mL"],
        [co, fx(V.Cort, 1) + " µg/dL"],
        [TT(LR.dex[1]), fx(V.Dx, 2) + " mg"],
        [TT(L("Синактен", "Synacthen")), fx(V.Ax, 0) + " pg/mL"],
      ];
    if (i === 1)
      return [
        [cl, hh],
        ["CRH", fx(V.CRH, 2) + nrm],
        ["ACTH", fx(V.ACTH, 0) + " pg/mL"],
        [TT(L("Обратна връзка", "Feedback")), fx(V.FB, 1) + " µg/dL"],
      ];
    if (i === 2)
      return [
        [TT(L("Маса на кората", "Cortex mass")), fx(V.Mass, 2) + nrm],
        [co, fx(V.Cort, 1) + " µg/dL"],
        [al, fx(V.Ald, 1) + " ng/dL"],
        [TT(L("Андрогени", "Androgens")), fx(V.And, 2) + nrm],
      ];
    if (i === 3)
      return [
        ["MC2R", fx(V.eA * 100, 0) + " %"],
        ["StAR", fx(V.stero, 2) + nrm],
        ["17-OHP", fx(V.OHP, 1) + nrm],
        [TT(L("Секреция", "Secretion")), fx(V.secF, 0) + " " + TT(L("mg/ден", "mg/day"))],
      ];
    if (i === 4)
      return [
        [co, fx(V.Cort, 1) + " µg/dL"],
        [co, fx(V.CortN, 0) + " nmol/L"],
        [TT(L("GR активен", "GR active")), fx(V.GR * 100, 0) + " %"],
      ];
    if (i === 5)
      return [
        ["Ang II", fx(V.AngII, 2) + nrm],
        ["K⁺", fx(V.K, 2) + " mmol/L"],
        [al, fx(V.Ald, 1) + " ng/dL"],
        ["MR", fx(V.MR * 100, 0) + " %"],
        [TT(L("K⁺ в урината", "Urine K⁺")), fx(V.UK, 0) + " " + TT(L("mmol/ден", "mmol/day"))],
      ];
    return [
      [V.Ax > 0 ? "ACTH + Ax" : "ACTH", fx(V.Aeff, 0) + " pg/mL"],
      [co, fx(V.Cort, 1) + " µg/dL"],
      ["Ang II", fx(V.AngII, 2) + nrm],
      ["K⁺", fx(V.K, 2) + " mmol/L"],
      ["MAP", fx(V.MAP, 0) + " mmHg"],
    ];
  }
  function mkCfg(H, id, h) {
    const foc = [
      [-0.04, 1.51],
      [0.15, 1.51],
      [-0.36, 1.41],
      [0.08, 1.5],
      [-0.13, 1.45],
      [0.1, 1.37],
      [-0.08, 1.5],
    ].map(([th, phi]) => [0, 0, 0, 14.52, th, phi]);
    return {
      id,
      title: TX.title,
      intro: TX.intro,
      h,
      dur: 7,
      cam: { r: 14.52, th: -0.04, phi: 1.51, min: 6, max: 32, fov: 38 },
      foc,
      legend: legs[0],
      stages: STG,
      build(G, T, C) {
        build(G, T, C, H);
      },
      update(C, i, u, dt) {
        if (!C.dead && !H.dead) update(C, i, dt);
      },
      stats(C, i) {
        return C.dead ? [] : stats(C, i);
      },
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
            ["map", "bumpMap", "normalMap", "roughnessMap", "aoMap", "metalnessMap"].forEach((k) => {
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
      ctx._wm?.rt?.dispose();
      ctx._wm?.geo?.dispose();
      ctx.cv.remove();
      ctx.credit.remove();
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
    },
  };
})();
