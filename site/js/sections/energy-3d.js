/* Energy · indirect calorimetry → oxidative phosphorylation → fat stores.
   The animation clock only moves tracers. All readings come from getState(). */
(function () {
  "use strict";
  const ID = "energy",
    EN = (window.__EN = window.__EN || {});
  // Use the common viewer switch for this topic only, including on a
  // direct visit in simplified mode, where MK.loadMesh is not called.
  if (typeof MK !== "undefined" && MK.SWT && MK.SW) {
    if (!MK.SWT.includes(ID)) MK.SWT.push(ID);
    MK.SW[ID] = ["w3energy"];
  }
  const L = (bg, en) => {
    EN[bg] = en;
    return bg;
  };
  const en = () => window.PHYS_LANG === "en";
  const tr = (s) => (en() && EN[s]) || s;
  const fx = (x, d = 0) => {
    const s = x.toFixed(d);
    return en() ? s : s.replace(".", ",");
  };
  const signed = (x, d) => (Math.abs(x) < 0.5 * 10 ** -d ? "" : x > 0 ? "+" : "−") + fx(Math.abs(x), d);
  const clamp = (x, a, b) => Math.min(b, Math.max(a, x));
  const LOW = () => typeof LOWGPU !== "undefined" && LOWGPU;
  const lin = (T, h) => new T.Color(h).convertSRGBToLinear();
  const RNG = (seed) => () => (seed = (seed * 1664525 + 1013904223) >>> 0) / 4294967296;
  const COL = {
    chain: 0x5969ac,
    atps: 0x984d9e,
    rotor: 0xe09ae2,
    ucp: 0xc14c29,
    head: [0xd07675, 0xb86770, 0xd48781, 0xa95860, 0xcd777b],
    core: 0x713b4b,
  };
  const title = L("От кислорода до енергийния баланс", "From oxygen uptake to energy balance");
  const intro = L(
    "Променяйте активността, горивото и изтичането на H⁺. Стойностите са за целия организъм. Стрелките показват посока и относителен поток.",
    "Change activity, fuel mix and H⁺ leak. Readings are for the whole organism. Arrows show direction and relative flow."
  );
  const STAGES = [
    {
      t: L("Колко енергия струва кислородът?", "How much energy per litre of oxygen?"),
      short: L("Газообмен", "Gas exchange"),
      badge: "1",
      d: L(
        "Сравнете двата наклона за една минута. Отделеният CO₂, разделен на поетия O₂, дава <b>RQ</b> при установено състояние. Умножете литрите O₂ за ден по калорийния еквивалент при този RQ, за да получите дневния разход.",
        "Compare the slopes over one minute. At steady state, CO₂ output divided by O₂ uptake gives the <b>RQ</b>. Multiply the litres of O₂ used per day by the caloric equivalent at this RQ to find daily expenditure."
      ),
    },
    {
      t: L("Как горивото променя RQ?", "How does fuel change RQ?"),
      short: L("Гориво", "Fuel mix"),
      badge: "2",
      d: L(
        "Променете дела на въглехидратите. Когато клетката окислява само мазнини, на 10 молекули O₂ се отделят около 7 CO₂. При глюкоза се отделят 10. Проследете как се променят <b>RQ</b> и енергията от литър O₂.",
        "Change the carbohydrate fraction. When the cell oxidises fat alone, it releases about 7 CO₂ molecules per 10 O₂ molecules consumed. With glucose it releases 10. Watch the <b>RQ</b> and the energy per litre of O₂ change."
      ),
    },
    {
      t: L("Къде се отделя CO₂?", "Where is CO₂ released?"),
      short: L("Окисление", "Oxidation"),
      badge: "3",
      d: L(
        "Проследете въглерода от горивото до CO₂ в матрикса. <b>NADH</b> пренася електрони към дихателната верига по кристите. Увеличете активността и вижте как двата потока се ускоряват.",
        "Trace carbon from fuel to CO₂ in the matrix. <b>NADH</b> carries electrons to the respiratory chain on the cristae. Increase activity and watch both flows speed up."
      ),
    },
    {
      t: L("Електроните задвижват помпите", "Electrons drive the pumps"),
      short: L("Помпи", "Pumps"),
      badge: "4",
      d: L(
        "Една двойка електрони от NADH стига през I, Q, III и цитохром c до IV, където O₂ се редуцира до вода. Вижте колко H⁺ преминават от матрикса към лумена на кристата при I, III и IV.",
        "An electron pair from NADH travels via I, Q, III and cytochrome c to IV, where O₂ is reduced to water. Count the H⁺ transferred from the matrix into the crista lumen at I, III and IV."
      ),
    },
    {
      t: L("Потокът на H⁺ върти ротора", "H⁺ flow turns the rotor"),
      short: L("Синтез на ATP", "ATP synthesis"),
      badge: "5",
      d: L(
        "H⁺ се връщат към матрикса през ATP-синтазата. Завъртането на ротора променя формата на каталитичните места, където от ADP и фосфат се образува ATP. Сравнете оборота на ATP при ниска и висока активност.",
        "H⁺ flow back into the matrix through ATP synthase. Rotor motion changes the shape of catalytic sites where ADP and phosphate form ATP. Compare ATP turnover at low and high activity."
      ),
    },
    {
      t: L("Каква е цената на изтичането?", "What does a proton leak cost?"),
      short: L("Разпрягане", "Uncoupling"),
      badge: "6",
      d: L(
        "В кафявата мастна тъкан H⁺ могат да заобиколят синтазата през <b>UCP1</b>. Увеличете изтичането от 20% на 50%. При същото търсене на ATP се изразходва повече O₂ и по-голям дял от енергията става топлина.",
        "In brown fat, H⁺ can bypass ATP synthase via <b>UCP1</b>. Raise the leak from 20% to 50%. With ATP demand unchanged, more O₂ is used and a larger fraction of the energy is released as heat."
      ),
    },
    {
      t: L("Запасяване или разграждане?", "Store or mobilise fat?"),
      short: L("Запаси", "Fat stores"),
      badge: "7",
      d: L(
        "Сравнете преяждането с нискокалорийната диета. При излишък мастната тъкан складира енергия, при дефицит освобождава гориво. С промяната на теглото се променя и разходът. Вижте как седмичната промяна намалява при доближаване до равновесие.",
        "Compare overeating with the low-calorie diet. Adipose tissue stores energy in surplus and releases fuel in deficit. Expenditure changes with weight. Watch the weekly change shrink as intake and expenditure approach equilibrium."
      ),
    },
  ];
  STAGES.forEach((s, i) => {
    EN[i + 1 + ". " + s.t] = i + 1 + ". " + EN[s.t];
    EN["#. " + s.t] = "#. " + EN[s.t];
  });
  const day = L("ден", "day"),
    week = L("седм.", "wk");
  const lab = {
    tee: L("Разход", "Expenditure"),
    bmr: L("Основна обмяна", "Basal metabolism"),
    carb: L("Въглехидрати", "Carbohydrate"),
    fat: L("Мазнини", "Fat"),
    crista: L("Криста", "Crista"),
    matrix: L("Матрикс", "Matrix"),
    rotor: L("Ротор", "Rotor"),
    heat: L("Топлина", "Heat"),
    intake: L("Прием", "Intake"),
    store: L("Запасяване", "Storage"),
    release: L("Разграждане", "Mobilisation"),
    balance: L("Баланс", "Balance"),
    weight: L("Тегло", "Weight"),
  };
  const KEY = {
    lungs: ["#bb5666", L("бял дроб", "lung")],
    cell: ["#ae7279", L("цитоплазма", "cytoplasm")],
    mito: ["#ba535e", L("митохондрий", "mitochondrion")],
    tissue: ["#dd957f", L("мастна тъкан", "adipose tissue")],
    carb: ["#ff73b3", L("въглехидрати", "carbohydrate")],
    fat: ["#ff926f", L("мастни киселини", "fatty acids")],
    co2: ["#c2cedd", "CO₂"],
    o2: ["#ff696d", "O₂"],
    nadh: ["#62bcff", "NADH"],
    e: ["#62bcff", "e⁻"],
    h: ["#fc444a", "H⁺"],
    pump: ["#7383c2", L("дихателна верига", "respiratory chain")],
    syn: ["#b36dbb", L("ATP-синтаза", "ATP synthase")],
    leak: ["#ed622b", "UCP1"],
    atp: ["#ff9494", "ATP"],
    adp: ["#eddaef", "ADP + Pᵢ"],
    membrane: ["#ce7777", L("вътрешна мембрана", "inner membrane")],
    warm: ["#ff895f", lab.heat],
    weight: ["#8cc8ff", lab.weight],
  };
  const rows = [
    ["o2", "co2", "lungs"],
    ["carb", "fat", "cell", "mito"],
    ["carb", "fat", "nadh", "co2", "mito"],
    ["e", "h", "o2", "pump", "membrane"],
    ["h", "adp", "atp", "syn", "membrane"],
    ["h", "leak", "syn", "atp", "warm", "membrane", "adp"],
    ["fat", "tissue", "weight"],
  ];
  const levels = ["lungs", "cell", "mito", "mem", "mem", "mem", "fat"];
  const foc = [
    [-1.25, 0.04, 0, 8.25, 0.15, 1.5],
    [0, 0, 0, 7.8, -0.21, 1.35],
    [0, 0, 0, 6.5, 0.14, 1.37],
    [-2.46, -0.23, 0, 6.55, 0.1, 1.32],
    [2.55, -0.31, 0.2, 4.54, 0.18, 1.39],
    [1.88, -0.15, 0.1, 5.32, 0.12, 1.37],
    [0, 0.03, 0, 6.9, -0.13, 1.28],
  ];
  const mobile = [0.905, 0.92, 1.1, 1.13, 0.94, 1.01, 1.08];
  const legend = (i) => rows[i].map((k) => [KEY[k][0], tr(KEY[k][1])]);

  // A tapered arrow is drawn in the local frame of a curved strip. Moving its
  // phase keeps particles continuous when a slider changes or flow reverses.
  function lane(ctx, root, key, pts, width, count, phase = 0) {
    const T = ctx.T,
      spline = new T.CatmullRomCurve3(pts.map((p) => new T.Vector3(...p)));
    const pos = [],
      uv = [],
      index = [],
      seg = 48;
    for (let i = 0; i <= seg; i++) {
      const t = i / seg,
        p = spline.getPointAt(t),
        v = spline.getTangentAt(t);
      for (const side of [-1, 1]) {
        pos.push(p.x - v.y * side * width, p.y + v.x * side * width, p.z);
        uv.push(t, side);
      }
      const a = 2 * i;
      if (i) index.push(a - 2, a - 1, a, a, a - 1, a + 1);
    }
    const geo = new T.BufferGeometry();
    geo.setAttribute("position", new T.Float32BufferAttribute(pos, 3));
    geo.setAttribute("uv", new T.Float32BufferAttribute(uv, 2));
    geo.setIndex(index);
    const u = {
      ink: { value: new T.Color(KEY[key][0]) },
      phase: { value: phase },
      count: { value: count },
      power: { value: 1 },
      dir: { value: 1 },
    };
    const proton = key === "h",
      heat = key === "warm";
    const mat = new T.ShaderMaterial({
      uniforms: u,
      transparent: true,
      depthWrite: false,
      side: T.DoubleSide,
      toneMapped: false,
      vertexShader: "varying vec2 coord;void main(){coord=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}",
      fragmentShader: `
        varying vec2 coord;
        uniform vec3 ink;
        uniform float phase, count, power, dir;
        void main(){
          float x = coord.x, y = abs(coord.y), f = fract(dir*(x*count-phase));
          float w = (f<.77 ? .11 + .24*f : 3.6*(1.-f)) * min(1.,.45+.55*power);
          float edge = 1.-smoothstep(w-.055,w+.055,y);
          float core = 1.-smoothstep(w-.28,w-.11,y);
          float opacity = smoothstep(0.,.10,min(x,1.-x))*min(1.,power*2.);
          vec3 c = mix(ink*.44,mix(ink,vec3(1.),.19*core),core);
          ${
            heat
              ? "gl_FragColor=vec4(ink,opacity*(1.-smoothstep(0.,.98,y))*(.4+.5*sin(f*6.283)));"
              : proton
                ? `
          float d=length(vec2((f-.76)*${(spline.getLength() / count / width).toFixed(2)},y));
          float symbol=1.-smoothstep(.54,.75,d);
          vec3 red=mix(ink*.27,ink,1.-smoothstep(.33,.57,d));
          gl_FragColor=vec4(red,opacity*max(symbol,.65*edge*smoothstep(.34,.76,f)*(1.-step(.76,f))));
          `
                : "gl_FragColor=vec4(c,opacity*edge*smoothstep(.15,.66,f));"
          }
        }`,
    });
    const mesh = new T.Mesh(geo, mat);
    mesh.frustumCulled = false;
    mesh.renderOrder = 4;
    root.add(mesh);
    return u;
  }
  function move(u, dt, rate, power = 1) {
    u.phase.value = (u.phase.value + dt * rate) % 1;
    if (rate) u.dir.value = Math.sign(rate);
    u.power.value = power;
  }

  // Smooth normals across UV seams without welding or editing the cached GLB.
  function smoothSurface(T, mesh) {
    const g = (mesh.geometry = mesh.geometry.clone()),
      p = g.attributes.position;
    const tmp = new T.Vector3(),
      normals = new Map(),
      keys = [],
      normal = g.attributes.normal;
    for (let i = 0; i < p.count; i++) {
      const key = [p.getX(i), p.getY(i), p.getZ(i)].join(",");
      keys.push(key);
      if (!normals.has(key)) normals.set(key, new T.Vector3());
      normals.get(key).add(tmp.fromBufferAttribute(normal, i));
    }
    for (let i = 0; i < p.count; i++) {
      const n = normals.get(keys[i]).normalize();
      normal.setXYZ(i, n.x, n.y, n.z);
    }
  }
  // Remove small disconnected fragments at the edge of the tissue scan.
  // Preserve the original vertex data and the cached asset.
  function connectedTissue(mesh) {
    const geo = (mesh.geometry = mesh.geometry.clone());
    const indices = geo.index.array;
    const parent = Int32Array.from({ length: geo.attributes.position.count }, (_, i) => i);
    function root(i) {
      while (parent[i] !== i) i = parent[i] = parent[parent[i]];
      return i;
    }
    for (let j = 0; j < indices.length; j += 3) {
      const a = root(indices[j]);
      parent[root(indices[j + 1])] = a;
      parent[root(indices[j + 2])] = a;
    }
    const sizes = new Uint32Array(parent.length);
    for (let j = 0; j < parent.length; j++) sizes[root(j)]++;
    geo.setIndex(Array.from(indices.filter((i) => sizes[root(i)] > parent.length / 2)));
  }
  function tissue(ctx, name, id, size) {
    const T = ctx.T,
      g = new T.Group(),
      model = new T.Group();
    g.add(model);
    ctx.G.scene.add(g);
    g.visible = false;
    const level = (ctx.LV[name] = { g, model, id, ready: false });
    if (name === "lungs" && typeof RealLungs === "function") {
      // по искане на потребителя (17.12.2026): само старият модел на белите дробове от атласа HRA (както в „Механика на дишането“)
      level.id = null;
      level.hra = true;
      try {
        const RL = RealLungs(T, model, new T.Box3(new T.Vector3(-2.3, -2.05, -1.7), new T.Vector3(2.3, 1.1, 1.7)), { G: { ren: { domElement: { parentElement: null } } } });
        (RL.onReady = RL.onReady || []).push(() => {
          if (!ctx.real) RL.group.traverse((m) => { if (m.isMesh) { m.material.clearcoat = 0; m.material.roughness = 0.9; } });
          level.ready = true;
        });
        return level;
      } catch (e) {
        console.warn("energy lungs", e);
        level.id = id;
        level.hra = false;
      }
    }
    ORG.load(id, { env: 0.56, roughness: 0.69, clearcoat: 0.55, variation: 0.16, scale: name === "lungs" ? 4 : 17 })
      .then((o) => {
        if (ctx.dead) {
          o.userData.dispose();
          return;
        }
        o.traverse((m) => {
          if (!m.isMesh) return;
          const mat = m.material;
          if (name === "lungs") {
            if (m.geometry.attributes.position.count < 5000) smoothSurface(T, m);
            mat.color.multiplyScalar(0.7);
          } else if (name === "fat") {
            connectedTissue(m);
            if (ctx.real) mat.color.setRGB(1.18, 2.35, 2.0); else mat.color.setRGB(0.8, 0.74, 0.62); /* по-светла коралова мастна тъкан, не кървавочервена */
          } else if (name === "cell") {
            const tint = { cyto: 0xc6929a, nucleus: 0x8e6d83, er: 0xb97179, mito: 0xda5355, dots: 0x93475a, golgi: 0xc58a84 };
            mat.color.copy(lin(T, tint[m.name] || 0xba858a));
            if (m.name === "mito") level.mito = mat;
          }
          if (mat.map && !mat.normalMap && ctx.real) {
            mat.bumpMap = mat.map;
            mat.bumpScale = name === "lungs" ? 0.014 : 0.004;
          }
          if (!ctx.real) {
            mat.clearcoat = 0;
            mat.roughness = 0.91;
            mat.onBeforeCompile = simpleMaterial;
            mat.normalMap = null;
            mat.roughnessMap = null;
          }
        });
        model.add(ORG.fit(o, size));
        level.ready = true;
      })
      .catch((e) => {
        level.failed = true;
        console.warn("energy GLB", id, e);
      });
    return level;
  }
  function simpleMaterial() {}
  function buildOrgans(ctx) {
    const l = tissue(ctx, "lungs", "lungs", 4.15);
    l.air = [];
    for (const sign of [-1, 1]) {
      for (const branch of [-1, 1]) {
        const pts = [
          [branch * 1.12, 2.05, 0.31],
          [branch * 0.48, 2.01, 0.32],
          [branch * 0.065, 1.62, 0.32],
          [branch * 0.08, 0.89, 0.39],
          [branch * 0.64, 0.42, 1.12],
          [branch * 1.04, -0.17, 1.23],
          [branch * 1.38, -1.24, 1.16],
        ];
        const key = sign < 0 ? "o2" : "co2";
        if (sign > 0) pts.reverse();
        l.air.push(lane(ctx, l.model, key, pts, 0.129, 4, branch * 0.09));
      }
    }
    const c = tissue(ctx, "cell", "hpaxis_cell", 4.05);
    c.glucose = lane(
      ctx,
      c.g,
      "carb",
      [
        [-2.65, 0.72, 0.7],
        [-1.68, 0.48, 0.95],
        [-1.1, 0.77, 0.97],
        [-0.82, 1.25, 0.75],
      ],
      0.158,
      2.8
    );
    c.fat = lane(
      ctx,
      c.g,
      "fat",
      [
        [2.67, -0.14, 0.56],
        [1.85, 0.15, 0.82],
        [1.38, 0.81, 0.92],
        [0.7, 1.23, 0.8],
      ],
      0.158,
      3.1
    );
    const m = tissue(ctx, "mito", "energy_mito", 5.1);
    m.model.rotation.z = 0.12;
    m.glucose = lane(
      ctx,
      m.g,
      "carb",
      [
        [-2.71, 1.45, 0.54],
        [-1.9, 1.5, 0.91],
        [-1.12, 0.9, 1.48],
        [-0.81, 0.27, 1.38],
      ],
      0.128,
      3
    );
    m.fat = lane(
      ctx,
      m.g,
      "fat",
      [
        [-2.74, -0.91, 0.5],
        [-1.98, -0.81, 1.32],
        [-1.29, -0.33, 1.48],
        [-0.81, 0.27, 1.38],
      ],
      0.1,
      3
    );
    m.nadh = lane(
      ctx,
      m.g,
      "nadh",
      [
        [-0.8, 0.26, 1.38],
        [-0.16, 0.14, 1.03],
        [0.47, 0.46, 1.01],
        [1.2, 0.58, 0.9],
      ],
      0.124,
      2.5
    );
    m.co2 = lane(
      ctx,
      m.g,
      "co2",
      [
        [-0.8, 0.26, 1.38],
        [-0.1, -0.49, 1.04],
        [0.28, -1.32, 1],
        [1.5, -1.53, 0.5],
      ],
      0.12,
      3
    );
    const f = tissue(ctx, "fat", "energy_fat", 4.96);
    f.model.rotation.set(0.72, 0, Math.PI);
    f.model.position.y = -0.33;
    f.input = lane(
      ctx,
      f.g,
      "fat",
      [
        [-2.18, 1.74, 0.42],
        [-2.22, 1.2, 0.78],
        [-2, 0.83, 1.14],
        [-1.59, 0.14, 1.64],
      ],
      0.124,
      2.2
    );
    f.output = lane(
      ctx,
      f.g,
      "fat",
      [
        [1.59, 0.14, 1.64],
        [2, 0.83, 1.14],
        [2.22, 1.2, 0.78],
        [2.18, 1.74, 0.42],
      ],
      0.124,
      2.2
    );
    f.delta = lane(
      ctx,
      f.g,
      "weight",
      [
        [2.24, -1.17, 1.32],
        [2.31, -0.44, 1.32],
        [2.24, 0.31, 1.32],
      ],
      0.14,
      1.45
    );
    f.bands = [];
    for (let j = -3; j <= 3; j++)
      f.bands.push(
        lane(
          ctx,
          f.g,
          "fat",
          [
            [j * 0.4, 1.55, 1.1],
            [j * 0.45, 1, 1.36],
            [j * 0.48, 0.47, 1.58],
            [j * 0.49, -0.32 + 0.09 * Math.cos(j), 1.61],
          ],
          0.144,
          2,
          j * 0.38
        )
      );
  }
  function updateOrgan(ctx, lv, S, dt) {
    const q = ctx.oxygen,
      mix = ctx.mix;
    if (lv === ctx.LV.lungs) {
      // Schematic ventilation, anchored near the trachea. Readouts are net gas exchange.
      const a = ctx.breath,
        depth = (1 - Math.cos(a)) * 0.5,
        stroke = Math.sin(a);
      lv.model.scale.set(1 + 0.066 * depth, 1 + 0.079 * depth, 1 + 0.1 * depth);
      lv.model.position.y = -0.126 * depth;
      for (let k = 0; k < 4; k++) {
        const r = k < 2 ? q : ctx.carbon,
          w = k < 2 ? stroke : -stroke;
        move(lv.air[k], dt, 1.6 * r, Math.max(w, 0) * r);
      }
    } else if (lv === ctx.LV.fat) {
      move(lv.input, dt, S.p.intake / 2100, S.p.intake / 2800);
      move(lv.output, dt, S.tee / 2100, S.tee / 2800);
      const flow = ctx.balance / 450;
      move(lv.delta, dt, clamp(S.dW * 2, -2, 2), Math.min(1, Math.abs(S.dW) * 3));
      for (let k = 0; k < 7; k++)
        move(lv.bands[k], dt, clamp(flow, -2.7, 2.7), clamp(Math.abs(flow) * 4 - Math.abs(k - 3), 0, 1));
      const size = lv.model.scale.x;
      lv.model.scale.setScalar(size + (clamp(Math.cbrt(S.W / S.p.W0), 0.74, 1.16) - size) * (1 - Math.exp(-dt * 6)));
    } else {
      move(lv.glucose, dt, q * 1.25, mix * 1.6);
      move(lv.fat, dt, q * 1.25, (1 - mix) * 1.6);
      if (lv === ctx.LV.mito) {
        move(lv.nadh, dt, S.o2mol / 20, q);
        move(lv.co2, dt, ctx.carbon * 1.3, ctx.carbon);
      } else if (lv.mito) {
        lv.mito.emissive.setRGB(0.44, 0.048, 0.041);
        lv.mito.emissiveIntensity = 0.25 * (1 + Math.sin(ctx.pump * 6.28)) * q;
      }
    }
  }
  function canvasTex(T, w, h, draw, rep) {
    const c = document.createElement("canvas");
    c.width = w;
    c.height = h;
    const g = c.getContext("2d");
    draw(g, w, h);
    const t = new T.CanvasTexture(c);
    t.wrapS = t.wrapT = T.RepeatWrapping;
    if (rep) t.repeat.set(rep[0], rep[1]);
    t.anisotropy = 4;
    return t;
  }
  function physMat(T, hex, o, real) {
    o = o || {};
    if (!real) {
      const m = new T.MeshStandardMaterial(Object.assign({ color: lin(T, hex), roughness: 0.7, metalness: 0 }, stdOnly(o)));
      return m;
    }
    return new T.MeshPhysicalMaterial(
      Object.assign(
        {
          color: lin(T, hex),
          roughness: 0.55,
          metalness: 0,
          clearcoat: LOW() ? 0.3 : 0.55,
          clearcoatRoughness: 0.3,
          envMapIntensity: 0.8,
        },
        o
      )
    );
  }
  function stdOnly(o) {
    const r = Object.assign({}, o);
    ["clearcoat", "clearcoatRoughness", "sheen", "transmission"].forEach((k) => delete r[k]);
    return r;
  }
  // PDB: повърхност с оттенъци на един цвят (яркостта на оригиналните цветове по вериги → вариация по субединици)
  function recolor(T, g, hex) {
    const c = g.attributes.color,
      b = lin(T, hex);
    if (!c) return g;
    for (let i = 0; i < c.count; i++) {
      const l = Math.pow(0.2126 * c.getX(i) + 0.7152 * c.getY(i) + 0.0722 * c.getZ(i), 1 / 2.2),
        f = 0.7 + 0.55 * l;
      c.setXYZ(i, b.r * f, b.g * f, b.b * f);
    }
    c.needsUpdate = true;
    return g;
  }
  // =====================================================================================
  // НИВО 4: КРИСТА (вътрешни единици nm, × 0,1). Профил: плоска долна мембрана (y = 0), ръб (дъга R = 10 nm), горна мембрана (y = 20).
  // Вътре в U е интеркристалното пространство (H⁺), отвън е матриксът. Белтъците: +y на файла = към кристата.
  // =====================================================================================
  const MEM = { XL: -78, XT: 12, R: 10, XB: -78, ZB: -10, ZF: 3 };
  const LA = MEM.XT - MEM.XL,
    LC = Math.PI * MEM.R,
    LBn = MEM.XT - MEM.XB,
    LTOT = LA + LC + LBn;
  function prof(s, o) {
    // → [x, y, nx, ny, tx, ty]: нормалата сочи към кристата (интеркристалното пространство)
    if (s <= LA) {
      o[0] = MEM.XL + s;
      o[1] = 0;
      o[2] = 0;
      o[3] = 1;
      o[4] = 1;
      o[5] = 0;
      return o;
    }
    if (s <= LA + LC) {
      const a = -Math.PI / 2 + (s - LA) / MEM.R,
        c = Math.cos(a),
        sn = Math.sin(a);
      o[0] = MEM.XT + MEM.R * c;
      o[1] = MEM.R + MEM.R * sn;
      o[2] = -c;
      o[3] = -sn;
      o[4] = -sn;
      o[5] = c;
      return o;
    }
    const d = s - LA - LC;
    o[0] = MEM.XT - d;
    o[1] = 2 * MEM.R;
    o[2] = 0;
    o[3] = -1;
    o[4] = -1;
    o[5] = 0;
    return o;
  }
  function buildMem(ctx, T, G) {
    const g = new T.Group();
    g.name = "lvMem";
    G.scene.add(g);
    ctx.LV.mem = { g };
    g.scale.setScalar(0.1);
    const real = ctx.real,
      lo = ctx.low;
    const pr = [0, 0, 0, 0, 0, 0];
    // --- двоен слой: коралови глави (InstancedMesh) + непрекъсната сърцевина с опашки по среза ---
    const sp = !real ? 1.34 : lo ? 1.03 : 0.94,
      heads = [];
    const Rh = RNG(41);
    for (let s = 0.3; s < LTOT; s += sp)
      for (let z = MEM.ZB; z <= MEM.ZF; z += sp)
        for (const lf of [1, -1]) {
          prof(s + (Rh() - 0.5) * 0.25, pr);
          const zz = z + (Rh() - 0.5) * 0.25,
            o = 2.05 * lf;
          heads.push([pr[0] + pr[2] * o, pr[1] + pr[3] * o, zz, s, zz, lf]);
        }
    const hg = new T.IcosahedronGeometry(0.5, lo ? 0 : 1),
      hm = physMat(T, 0xffffff, { roughness: 0.72, clearcoat: real && !lo ? 0.35 : 0 }, real);
    const HI = new T.InstancedMesh(hg, hm, heads.length),
      M = new T.Matrix4(),
      V = new T.Vector3(),
      Q = new T.Quaternion(),
      S1 = new T.Vector3(1, 1, 1),
      c = new T.Color();
    heads.forEach((h, i) => {
      M.compose(V.set(h[0], h[1], h[2]), Q, S1);
      HI.setMatrixAt(i, M);
      c.copy(lin(T, COL.head[i % 5])).multiplyScalar(0.63);
      HI.setColorAt(i, c);
    });
    g.add(HI);
    ctx.heads = { I: HI, list: heads, M0: HI.instanceMatrix.array.slice() };
    // сърцевина (опашки): лента по профила с дебелина 3,1 nm
    {
      const NSg = Math.ceil(LTOT / 0.6),
        pos = [],
        nor = [],
        uv = [],
        idx = [];
      const addQ = (a, b, cc, d) => idx.push(a, b, cc, a, cc, d);
      const strip = (off, zA, zB, nz) => {
        const b0 = pos.length / 3;
        for (let k = 0; k <= NSg; k++) {
          prof((k / NSg) * LTOT, pr);
          for (const z of [zA, zB]) {
            pos.push(pr[0] + pr[2] * off, pr[1] + pr[3] * off, z);
            if (nz) nor.push(0, 0, 1);
            else nor.push(pr[2] * Math.sign(off), pr[3] * Math.sign(off), 0);
            uv.push(((k / NSg) * LTOT) / 3, (off + 1.55) / 3.1);
          }
        }
        for (let k = 0; k < NSg; k++) {
          const a = b0 + 2 * k;
          if (off > 0) addQ(a, a + 2, a + 3, a + 1);
          else addQ(a, a + 1, a + 3, a + 2);
        }
      };
      strip(1.55, MEM.ZB, MEM.ZF, false);
      strip(-1.55, MEM.ZB, MEM.ZF, false);
      const cg = new T.BufferGeometry();
      cg.setAttribute("position", new T.Float32BufferAttribute(pos, 3));
      cg.setAttribute("normal", new T.Float32BufferAttribute(nor, 3));
      cg.setIndex(idx);
      g.add(new T.Mesh(cg, physMat(T, COL.core, { roughness: 0.8, clearcoat: 0, side: T.DoubleSide }, real)));
      // предният срез: опашки (вълнисти линии от всеки слой към средата)
      const tt = canvasTex(
        T,
        64,
        64,
        (cx, w, h) => {
          cx.fillStyle = "#6e4652";
          cx.fillRect(0, 0, w, h);
          cx.strokeStyle = "#c48e8c";
          cx.lineWidth = 3.2;
          for (let k = 0; k < 4; k++) {
            const x0 = 8 + k * 16;
            [
              [0, 30],
              [64, 34],
            ].forEach(([y0, y1]) => {
              cx.beginPath();
              cx.moveTo(x0, y0);
              cx.bezierCurveTo(x0 + 4, (y0 * 2 + y1) / 3, x0 - 4, (y0 + y1 * 2) / 3, x0 + 1, y1);
              cx.stroke();
              cx.beginPath();
              cx.moveTo(x0 + 6, y0);
              cx.bezierCurveTo(x0 + 10, (y0 * 2 + y1) / 3, x0 + 2, (y0 + y1 * 2) / 3, x0 + 7, y1);
              cx.stroke();
            });
          }
        },
        [1, 1]
      );
      tt.encoding = T.sRGBEncoding;
      const fp = [],
        fu = [],
        fi = [];
      for (let k = 0; k <= NSg; k++) {
        prof((k / NSg) * LTOT, pr);
        fp.push(pr[0] + pr[2] * 1.6, pr[1] + pr[3] * 1.6, MEM.ZF + 0.3, pr[0] - pr[2] * 1.6, pr[1] - pr[3] * 1.6, MEM.ZF + 0.3);
        fu.push(((k / NSg) * LTOT) / 3.6, 1, ((k / NSg) * LTOT) / 3.6, 0);
      }
      for (let k = 0; k < NSg; k++) {
        const a = 2 * k;
        fi.push(a, a + 1, a + 3, a, a + 3, a + 2);
      }
      const fg = new T.BufferGeometry();
      fg.setAttribute("position", new T.Float32BufferAttribute(fp, 3));
      fg.setAttribute("uv", new T.Float32BufferAttribute(fu, 2));
      fg.setIndex(fi);
      fg.computeVertexNormals();
      g.add(new T.Mesh(fg, physMat(T, 0xffffff, { map: tt, roughness: 0.85, clearcoat: 0, side: T.DoubleSide }, real)));
    }
    g.visible = false;
    loadProteins(ctx, g).catch((err) => {
      ctx.LV.mem.failed = true;
      console.warn("energy", err);
    });
  }
  // липидите на мястото на белтъците се скриват: отпечатък от точките на белтъка в мембранния слой (|y| < 2,6 nm)
  function cullLipids(ctx) {
    const H = ctx.heads;
    if (!H || ctx.dead) return;
    const T = ctx.T,
      arr = H.I.instanceMatrix.array;
    arr.set(H.M0);
    const cell = 1.0,
      occ = new Set(),
      inv = new T.Matrix4(),
      M = new T.Matrix4(),
      v = new T.Vector3();
    ctx.LV.mem.g.updateMatrixWorld(true);
    ctx.protL.forEach((P) => {
      const geo = P.mesh.geometry,
        p = geo.attributes.position;
      inv.copy(P.grp.matrixWorld).invert();
      M.multiplyMatrices(inv, P.mesh.matrixWorld);
      const st = Math.max(1, Math.floor(p.count / 4000));
      for (let i = 0; i < p.count; i += st) {
        v.fromBufferAttribute(p, i).applyMatrix4(M);
        if (Math.abs(v.y) > 2.7) continue;
        const s = P.s + v.x,
          z = P.z + v.z;
        for (let a = -1; a <= 1; a++)
          for (let b = -1; b <= 1; b++) occ.add(Math.floor(s / cell + a * 0.5) * 4096 + Math.floor(z / cell + b * 0.5) + 2048);
      }
    });
    const Z = new T.Matrix4().makeScale(0, 0, 0).elements;
    H.list.forEach((h, i) => {
      if (occ.has(Math.floor(h[3] / cell) * 4096 + Math.floor(h[4] / cell) + 2048))
        for (let k = 0; k < 16; k++) arr[16 * i + k] = Z[k];
    });
    H.I.instanceMatrix.needsUpdate = true;
  }

  // MK skips molecular downloads in simple mode. Retain the actual silhouettes
  // there, smoothing the packed surface and omitting chain colours and gloss.
  function relax(p, idx, passes) {
    const sum = new Float32Array(p.length),
      degree = new Float32Array(p.length / 3);
    for (let k = 0; k < idx.length; k++) degree[idx[k]]++;
    for (let pass = 0; pass < passes; pass++) {
      sum.fill(0);
      for (let k = 0; k < idx.length; k++) {
        const a = 3 * idx[k],
          b = 3 * idx[k % 3 === 2 ? k - 2 : k + 1];
        for (let j = 0; j < 3; j++) sum[a + j] += p[b + j];
      }
      for (let k = 0; k < p.length; k++) p[k] = 0.55 * p[k] + (0.45 * sum[k]) / (degree[Math.floor(k / 3)] || 1);
    }
  }
  async function surface(ctx, file, hex) {
    const T = ctx.T,
      url = "m/mol/" + file + ".txt";
    if (ctx.real) {
      const source = await MK.loadMesh(T, url);
      if (ctx.dead) return;
      const geo = source.clone();
      relax(geo.attributes.position.array, geo.index.array, 2);
      geo.computeVertexNormals();
      return recolor(T, geo, hex);
    }
    const response = await fetch(url);
    if (!response.ok) throw Error(url);
    const bytes = Uint8Array.from(atob((await response.text()).trim()), (c) => c.charCodeAt(0));
    if (ctx.dead) return;
    const buf = bytes.buffer,
      [n, f] = new Uint32Array(buf, 0, 2);
    const box = new Float32Array(buf, 8, 6),
      xyz = new Uint16Array(buf, 32, 3 * n);
    const idx = new Uint32Array(buf, (35 + 6 * n) & ~3, 3 * f);
    const p = new Float32Array(3 * n);
    for (let k = 0; k < p.length; k++) p[k] = box[k % 3] + (box[3 + (k % 3)] * xyz[k]) / 65535;
    relax(p, idx, 6);
    const g = new T.BufferGeometry();
    g.setAttribute("position", new T.BufferAttribute(p, 3));
    g.setIndex(new T.BufferAttribute(idx, 1));
    g.computeVertexNormals();
    return g;
  }
  async function loadProteins(ctx, g) {
    const T = ctx.T,
      lv = ctx.LV.mem;
    const files = ["mt_c1_x", "mt_c3_x", "mt_c4_x", "cytc", "energy_ucp", "mt_atp_stat", "mt_atp_rot"];
    const colors = [COL.chain, 0x5360a6, 0x6976b6, 0x829eff, COL.ucp, COL.atps, 0xe4a3d7];
    const geo = await Promise.all(files.map((file, i) => surface(ctx, file, colors[i])));
    if (ctx.dead) {
      geo.forEach((a) => a && a.dispose());
      return;
    }
    // Align the shaft with local Y. In the deposited meshes it is tilted
    // towards -Z with respect to the membrane normal.
    geo[5].rotateX(0.63);
    geo[6].rotateX(0.63);
    ctx.protL = [];
    function protein(i, x, y, z, angle = 0) {
      const mat = new T.MeshPhysicalMaterial({
        vertexColors: ctx.real,
        color: ctx.real ? 0xffffff : lin(T, colors[i]),
        roughness: ctx.real ? 0.69 : 0.92,
        envMapIntensity: 0.52,
        clearcoat: ctx.real && !ctx.low ? 0.28 : 0,
        clearcoatRoughness: 0.38,
      });
      mat.color.multiplyScalar(0.64);
      const mesh = new T.Mesh(geo[i], mat);
      mesh.position.set(x, y, z);
      mesh.rotation.z = angle;
      g.add(mesh);
      if (i !== 3) ctx.protL.push({ mesh, grp: mesh, s: i >= 5 ? lv.arc : x - MEM.XL, z });
      return mesh;
    }
    // Keep the three proton pumps and their carriers on one continuous crista.
    protein(0, -35, 0, 3.4);
    protein(1, -15, 0, 3.6);
    protein(2, -3, 0, 3.6);
    geo[3].center().scale(1.5, 1.5, 1.5);
    lv.cyt = protein(3, -10, 7, 3);
    lv.ucp = protein(4, 8, 0, 4.55);
    lv.ucp.material.emissive.copy(lin(T, COL.ucp));
    const angle = 0.83,
      xy = [];
    lv.arc = LA + MEM.R * angle;
    prof(lv.arc, xy);
    // Centre both halves on the c-ring, leaving the stator fixed.
    const p = geo[6].attributes.position;
    let cx = 0,
      cz = 0,
      n = 0;
    for (let k = 0; k < p.count; k++)
      if (p.getY(k) > 0 && p.getY(k) < 5) {
        cx += p.getX(k);
        cz += p.getZ(k);
        n++;
      }
    for (let i = 5; i <= 6; i++) geo[i].translate(-cx / n, -0.75, -cz / n);
    lv.stat = protein(5, xy[0], xy[1], 4.25, angle);
    lv.rotor = protein(6, xy[0], xy[1], 4.25, angle);
    lv.rotor.rotation.order = "ZYX";
    lv.rotor.material.emissive.copy(lin(T, COL.rotor));
    lv.rotor.material.emissiveIntensity = 0.065;
    // A darker sector on the c-ring makes a full turn visible even in profile.
    const ring = geo[6],
      pos = ring.attributes.position;
    if (!ring.attributes.color) {
      const rgb = new Float32Array(pos.count * 3);
      rgb.fill(1);
      ring.setAttribute("color", new T.BufferAttribute(rgb, 3));
      lv.rotor.material.vertexColors = true;
    }
    const colorsAt = ring.attributes.color;
    for (let i = 0; i < pos.count; i++) {
      if (pos.getX(i) > 0.76 * Math.hypot(pos.getX(i), pos.getZ(i))) colorsAt.setXYZ(i, 0.37, 0.064, 0.21);
    }
    lv.stat.material.emissive.copy(lin(T, COL.atps));
    cullLipids(ctx);
    lv.protons = [];
    // One wave per electron pair, four, four and two simultaneous tracks.
    for (const [x, num, delay] of [
      [-36, 4, 0],
      [-15, 4, 0.33],
      [-3, 2, 0.66],
    ]) {
      for (let j = 0; j < num; j++) {
        const a = x + 2.05 * (j - (num - 1) * 0.5);
        lv.protons.push(
          lane(
            ctx,
            g,
            "h",
            [
              [a, -8, 13],
              [a, -2, 13],
              [a, 3, 13],
              [a, 10, 10],
            ],
            0.94,
            1,
            -delay
          )
        );
      }
    }
    lv.electrons = lane(
      ctx,
      g,
      "e",
      [
        [-41, -14, 14],
        [-39, -7, 14],
        [-32, -2, 13],
        [-23, 0, 9],
        [-15, 1, 11],
        [-12, 6, 9],
        [-8, 8, 9],
        [-3, 5, 9],
        [-3, 0, 11],
      ],
      0.86,
      7
    );
    lv.o2 = lane(
      ctx,
      g,
      "o2",
      [
        [3, -14, 6],
        [-1, -11, 7],
        [-3, -5, 8],
        [-3, -1, 8],
      ],
      0.96,
      2
    );
    lv.synth = lane(
      ctx,
      g,
      "h",
      [
        [10, 13, 9],
        [15, 8, 10],
        [19, 4, 10],
        [21, 0, 10],
        [19, -5, 10],
      ],
      1,
      3
    );
    lv.adp = lane(
      ctx,
      g,
      "adp",
      [
        [17, -11, 9],
        [22, -10, 11],
        [26, -7, 13],
        [29, -5, 13],
      ],
      0.93,
      2
    );
    lv.atp = lane(
      ctx,
      g,
      "atp",
      [
        [29, -5, 13],
        [32, -4, 13],
        [35, -1, 11],
        [39, 1, 8],
      ],
      0.98,
      2
    );
    lv.leak = [];
    for (let j = -1; j <= 1; j++)
      lv.leak.push(
        lane(
          ctx,
          g,
          "h",
          [
            [8 + 4 * j, 13, 6],
            [8 + 1.3 * j, 5, 7],
            [8 + 1.3 * j, -2, 7],
            [8 + 3 * j, -6, 6],
          ],
          0.78,
          2,
          j * 0.4
        )
      );
    lv.thermal = [];
    for (let j = -1; j <= 1; j++)
      lv.thermal.push(
        lane(
          ctx,
          g,
          "warm",
          [
            [8 + j * 1.6, -3, 7],
            [8 + j * 2.4 - 0.7, -5, 7],
            [8 + j * 3 + 0.7, -7.3, 7],
            [8 + j * 3.6, -10, 7],
          ],
          0.68,
          1.4,
          j * 0.26
        )
      );
    lv.ready = true;
  }
  function updateMem(ctx, lv, S, dt) {
    const a = ctx.atp,
      q = ctx.oxygen,
      phase = ctx.pump * Math.PI * 2;
    lv.cyt.position.set(-9 - 4.4 * Math.cos(phase), 7.6 + 1.5 * Math.sin(phase) ** 2, 5);
    lv.cyt.rotation.y = phase;
    lv.cyt.material.emissive.setRGB(0.04, 0.25, 0.6);
    lv.cyt.material.emissiveIntensity = Math.max(0, Math.sin(phase));
    for (let j = 0; j < lv.protons.length; j++) move(lv.protons[j], dt, q * 0.77);
    move(lv.electrons, dt, q * 2.4);
    move(lv.o2, dt, q * 1.1);
    lv.rotor.rotation.y += dt * a * 2.8;
    lv.stat.material.emissiveIntensity = 0.03 + 0.08 * (1 + Math.cos(3 * lv.rotor.rotation.y));
    move(lv.synth, dt, a * 1.95);
    move(lv.adp, dt, a * 1.34);
    move(lv.atp, dt, a * 1.34);
    const bypass = ctx.leak * q;
    for (let j = 0; j < 3; j++) {
      move(lv.leak[j], dt, bypass * 4.5, j === 1 ? 1 : clamp((ctx.leak - 0.2) * 12, 0, 1));
      move(lv.thermal[j], dt, 0.7 + bypass, clamp((S.heat - 40) / 45, 0, 1));
    }
    lv.ucp.material.emissiveIntensity = (S.heat / 100) * ctx.leak * (2 + 0.65 * Math.sin(phase * 2));
  }

  const minute = L("1 мин", "1 min"),
    loading = L("Зареждане…", "Loading…");
  const missing = L("Моделът не се зареди.", "The model could not be loaded.");
  const perDay = () => " kcal/" + tr(day);
  // One-minute projection at the current mean rates. Both axes start at zero.
  function meter(ctx, S) {
    const c = ctx.chart,
      small = ctx.small,
      g = c.getContext("2d");
    const w = small ? 306 : 240,
      h = small ? 112 : 218;
    const x = 8,
      y = small ? 86 : 145,
      dx = small ? 116 : 211,
      dy = y - (small ? 8 : 58);
    const max = Math.max(500, Math.ceil(S.vo2 / 250) * 250);
    g.clearRect(0, 0, w, h);
    g.font = "600 13px Commissioner,sans-serif";
    g.strokeStyle = "#ffffff30";
    g.lineWidth = 1;
    g.beginPath();
    for (let j = 0; j <= 4; j++) {
      g.moveTo(x + (j * dx) / 4, y);
      g.lineTo(x + (j * dx) / 4, y - dy);
      g.moveTo(x, y - (j * dy) / 4);
      g.lineTo(x + dx, y - (j * dy) / 4);
    }
    g.stroke();
    g.fillStyle = "#cbd0db";
    g.fillText(max + " mL", x + 3, y - dy + 12);
    g.fillText("0", x - 3, y + 16);
    g.fillText(tr(minute), x + dx - 33, y + 16);
    const left = small ? 142 : x;
    for (let j = 0; j < 2; j++) {
      const v = j ? S.vco2 : S.vo2,
        height = (v / max) * dy;
      g.strokeStyle = g.fillStyle = KEY[j ? "co2" : "o2"][0];
      g.setLineDash(j ? ctx.dashes : ctx.solid);
      g.lineWidth = 2.5;
      g.beginPath();
      g.moveTo(x, y);
      g.lineTo(x + dx, y - height);
      g.stroke();
      g.setLineDash(ctx.solid);
      const u = (ctx.t / 5) % 1;
      g.beginPath();
      g.arc(x + dx * u, y - height * u, 3.4, 0, Math.PI * 2);
      g.fill();
      g.fillText((j ? "CO₂  " : "O₂    ") + fx(v) + " mL/min", left, 18 + 21 * j);
    }
    g.fillStyle = "#e1e5ea";
    g.font = "500 12px Commissioner,sans-serif";
    g.fillText("RQ " + fx(S.rq, 2) + "  ·  " + fx(S.eq, 3) + " kcal/L O₂", left, h - 32, w - left - 1);
    g.font = small ? "700 12px Commissioner,sans-serif" : "700 14px Commissioner,sans-serif";
    g.fillText(tr(lab.tee) + " " + fx(S.tee) + perDay(), left, h - 10, w - left - 1);
  }
  function build(ctx, H) {
    const { G, T } = ctx,
      wrap = G.cv.parentElement;
    H.ctx = ctx;
    ctx.real = MK.real;
    ctx.low = LOW();
    ctx.small = H.small;
    ctx.get = H.get;
    ctx.wrap = wrap;
    ctx.LV = {};
    ctx.si = -1;
    ctx.t = ctx.pump = ctx.breath = 0;
    ctx.anchors = Array.from({ length: 5 }, () => ["", new T.Vector3()]);
    ctx.focus = new T.Vector3();
    ctx.labels = [];
    ctx.dashes = [5, 4];
    ctx.solid = [];
    const chart = (ctx.chart = document.createElement("canvas"));
    const w = ctx.small ? 306 : 240,
      h = ctx.small ? 112 : 218;
    chart.width = 2 * w;
    chart.height = 2 * h;
    chart.getContext("2d").scale(2, 2);
    chart.style.cssText =
      "position:absolute;pointer-events:none;width:" +
      w +
      "px;max-width:95%;height:auto;" +
      (ctx.small ? "bottom:35px;left:50%;transform:translateX(-50%)" : "left:4%;top:49%;transform:translateY(-50%)");
    wrap.appendChild(chart);
    ctx.scale = document.createElement("div");
    ctx.scale.style.cssText =
      "position:absolute;bottom:36px;left:14px;font:600 11px Commissioner,sans-serif;text-align:center;white-space:nowrap;color:#d5dae1;text-shadow:0 1px 3px #111;border-bottom:2px solid currentColor;pointer-events:none";
    wrap.appendChild(ctx.scale);
    ctx.msg = document.createElement("div");
    ctx.msg.style.cssText = "position:absolute;inset:48% 0 auto;text-align:center;color:#dee2e6;pointer-events:none";
    wrap.appendChild(ctx.msg);
    G.scene.children.forEach((o) => {
      if (o.isLight) o.intensity *= 0.38;
    });
    if (ctx.real)
      ORG.env(G).then(() => {
        if (ctx.dead) {
          if (G.scene.environment) G.scene.environment.dispose();
          return;
        }
        G.ren.toneMappingExposure = 0.86;
      });
    else
      G.scene.children.forEach((o) => {
        if (o.isLight) o.intensity *= 2.7;
      });
    buildOrgans(ctx);
    buildMem(ctx, T, G);
    ctx.keys = Object.keys(ctx.LV);
  }
  function select(ctx, i, lv) {
    ctx.si = i;
    ctx.elapsed = 0;
    ctx.length = 0;
    ctx.labels.length = 0;
    ctx.refresh = 0;
    for (const key of ctx.keys) ctx.LV[key].g.visible = false;
    const wrap = ctx.wrap,
      card = wrap.closest(".stage-card");
    card.querySelector(".legend").innerHTML = legend(i)
      .map(([color, name]) => '<span><i class="dot" style="background:' + color + '"></i>' + name + "</span>")
      .join("");
    const id = lv.id || (i === 5 ? "energy_ucp" : null);
    if (id) ORG.credit(wrap, [id]);
    if (lv.hra && typeof lungCredit === "function") lungCredit(wrap);
    const lc = wrap.querySelector(".credit3d.lc");
    if (lc) {
      lc.style.display = lv.hra ? "" : "none";
      lc.style.setProperty("top", "auto", "important");
      lc.style.setProperty("bottom", "3px", "important");
      if (!ctx.small) { lc.style.setProperty("left", "8px", "important"); lc.style.setProperty("right", "auto", "important"); }
    }
    const cr = wrap.querySelector(".credit3d.org");
    if (cr) {
      cr.style.display = id ? "" : "none";
      if (!ctx.small) {
        cr.style.setProperty("left", "8px", "important");
        cr.style.setProperty("right", "auto", "important");
      }
      cr.style.setProperty("top", "auto", "important");
      cr.style.setProperty("bottom", "3px", "important");
    }
    ctx.chart.hidden = i !== 0;
    ctx.scale.hidden = i === 0 || i === 6;
  }
  function label(ctx, text, x, y, z) {
    const pair = ctx.anchors[ctx.labels.length];
    pair[0] = text;
    pair[1].set(x, y, z);
    ctx.labels.push(pair);
  }
  function annotate(ctx, i, S) {
    const d = perDay();
    if (i === 1) {
      label(ctx, tr(lab.carb) + " " + fx(S.p.carb) + " %", -2.36, 1.07, 0.6);
      label(ctx, tr(lab.fat) + " " + fx(100 - S.p.carb) + " %", 2.14, -0.55, 0.7);
      label(ctx, "RQ " + fx(S.rq, 2), -0.84, -2.27, 0.1);
      label(ctx, fx(S.eq, 3) + " kcal/L O₂", 0.92, -2.27, 0.1);
    } else if (i === 2) {
      label(ctx, tr(lab.matrix), -1.24, 0.07, 1);
      label(ctx, tr(lab.crista), 1.52, 0.95, 0.65);
      label(ctx, "NADH", 0.15, 0.9, 1);
      label(ctx, "CO₂ " + fx(S.vco2) + " mL/min", 1.81, -1.35, 0.42);
    } else if (i === 3) {
      label(ctx, "I · 4 H⁺", -3.6, 1.27, 0.54);
      label(ctx, "III · 4 H⁺", -1.5, 1.27, 0.54);
      label(ctx, "IV · 2 H⁺", -0.3, 1.27, 0.54);
      label(ctx, "O₂ " + fx(S.vo2) + " mL/min", -0.62, -1.42, 0.51);
    } else if (i === 4) {
      label(ctx, "H⁺", 1.52, 0.67, 0.62);
      label(ctx, tr(lab.rotor), 2.4, 0.47, 0.67);
      label(ctx, "ADP + Pᵢ", 1.92, -1.37, 0.7);
      label(ctx, "ATP " + fx(S.atp_mol) + " mol/" + tr(day), 3.64, 0.37, 0.54);
    } else if (i === 5) {
      label(ctx, "UCP1 · " + fx(S.p.leak * 100) + " %", 0.62, 0.73, 0.52);
      label(ctx, tr(lab.heat) + " " + fx(S.heat) + " %", 0.93, -1.28, 0.51);
      label(ctx, "ATP " + fx(S.atp_mol) + " mol/" + tr(day), 3.02, -1.15, 0.61);
      label(ctx, "O₂ " + fx(S.vo2) + " mL/min", 2.85, 0.85, 0.55);
    } else if (i === 6) {
      label(ctx, tr(lab.intake) + " " + fx(S.p.intake) + d, -2.04, 1.66, 0.24);
      label(ctx, tr(lab.tee) + " " + fx(S.tee) + d, 2.04, 1.66, 0.24);
      label(
        ctx,
        tr(Math.abs(S.bal) < 0.5 ? lab.balance : S.bal > 0 ? lab.store : lab.release) + " " + signed(S.bal, 0) + d,
        0,
        1.18,
        0.76
      );
      label(ctx, fx(S.W, 1) + " kg  ·  " + signed(S.dW, Math.abs(S.dW) < 0.01 ? 3 : 2) + " kg/" + tr(week), 0, -1.61, 0.61);
    }
  }
  function update(ctx, i, dt) {
    const S = (ctx.state = ctx.get()),
      lv = ctx.LV[levels[i]];
    const ease = ctx.si < 0 ? 1 : 1 - Math.exp(-dt * 6);
    ctx.oxygen = (ctx.oxygen || 0) * (1 - ease) + clamp(S.vo2 / 375, 0.1, 3) * ease;
    ctx.carbon = (ctx.carbon || 0) * (1 - ease) + clamp(S.vco2 / 307, 0.1, 3) * ease;
    ctx.mix = (ctx.mix || 0) * (1 - ease) + (S.p.carb / 100) * ease;
    ctx.atp = (ctx.atp || 0) * (1 - ease) + (S.atp_mol / 94) * ease;
    ctx.leak = (ctx.leak || 0) * (1 - ease) + S.p.leak * ease;
    ctx.balance = (ctx.balance || 0) * (1 - ease) + S.bal * ease;
    ctx.t += dt;
    ctx.pump += ctx.oxygen * 0.77 * dt;
    ctx.breath += 1.64 * Math.sqrt(ctx.oxygen) * dt;
    if (ctx.si !== i) select(ctx, i, lv);
    if (i > 0 && i < 6) {
      const cam = ctx.G.cam,
        dist = cam.position.distanceTo(ctx.focus.set(foc[i][0], foc[i][1], foc[i][2]));
      const pixels = (ctx.G.cv.clientHeight * cam.projectionMatrix.elements[5]) / (2 * dist);
      const length = i === 1 ? 1 : i === 2 ? 1.275 : pixels > 100 ? 0.5 : 1;
      const width = Math.round(pixels * length);
      if (ctx.width !== width) {
        ctx.width = width;
        ctx.scale.style.width = width + "px";
      }
      if (ctx.length !== length) {
        ctx.length = length;
        ctx.scale.textContent = i === 1 ? "≈ 5 µm" : i === 2 ? "≈ " + fx(0.5, 1) + " µm" : fx(length * 10) + " nm";
      }
    }
    if (ctx.msg.hidden !== !!lv.ready) ctx.msg.hidden = !!lv.ready;
    if (!lv.ready) {
      ctx.msg.textContent = tr(lv.failed ? missing : loading);
      return;
    }
    lv.g.visible = true;
    ctx.elapsed += dt;
    if (lv === ctx.LV.mem) updateMem(ctx, lv, S, dt);
    else updateOrgan(ctx, lv, S, dt);
    if (i === 0) meter(ctx, S);
    else if (ctx.elapsed > 0.56 && ctx.elapsed >= ctx.refresh) {
      ctx.refresh = ctx.elapsed + 0.12;
      ctx.labels.length = 0;
      annotate(ctx, i, S);
    }
  }
  function stats(ctx, i) {
    const s = ctx.state;
    if (!s) return [];
    if (i === 0)
      return [
        [tr(lab.bmr), fx(s.bmr) + perDay()],
        ["O₂ · " + tr(lab.bmr), fx(s.vo2b) + " mL/min"],
      ];
    if (i <= 3)
      return [
        ["O₂", fx(s.o2mol, 1) + " mol/" + tr(day)],
        ["CO₂", fx(s.vco2) + " mL/min"],
      ];
    if (i === 4)
      return [
        ["ATP", fx(s.atp_kg, 1) + " kg/" + tr(day)],
        ["P/O", fx(s.po, 2) + " ATP/O"],
      ];
    if (i === 5)
      return [
        ["ATP", fx(s.eff, 1) + " %"],
        [tr(lab.heat), fx(s.heat, 1) + " %"],
      ];
    return [
      [tr(lab.balance), signed(s.bal, 0) + perDay()],
      [tr(lab.weight), fx(s.W, 1) + " kg"],
    ];
  }
  function dispose(ctx) {
    if (!ctx || ctx.dead) return;
    ctx.dead = true;
    const sc = ctx.G.scene,
      seen = new Set();
    function free(o) {
      if (o && !seen.has(o)) {
        seen.add(o);
        o.dispose();
      }
    }
    sc.traverse((o) => {
      free(o.geometry);
      if (o.material) {
        for (const k of ["map", "normalMap", "roughnessMap", "aoMap", "bumpMap"]) free(o.material[k]);
        free(o.material);
      }
      if (o.isInstancedMesh && o.dispose) free(o);
    });
    free(sc.environment);
    sc.environment = null;
    ctx.scale.remove();
    ctx.chart.remove();
    ctx.msg.remove();
  }
  (window.SEC3D = window.SEC3D || {})[ID] = {
    mount(wrap, get) {
      const H = { get, small: innerWidth <= 700 };
      const frames = foc.map((f, i) =>
        H.small ? [i === 0 ? 0 : f[0], i === 0 ? -0.82 : f[1], f[2], f[3] * mobile[i], f[4], f[5]] : f
      );
      const first = frames[0],
        par = wrap.parentNode,
        next = wrap.nextSibling;
      wrap.remove();
      const sv = stageViewer(
        par,
        {
          id: wrap.id,
          title: tr(title),
          intro: tr(intro),
          h: parseInt(wrap.style.height, 10) || 460,
          dur: 9,
          cam: { target: first.slice(0, 3), r: first[3], th: first[4], phi: first[5], fov: 38, min: 1.5, max: 35 },
          foc: frames,
          legend: legend(0),
          stages: STAGES.map((s) => ({ t: tr(s.t), d: tr(s.d), short: tr(s.short), badge: s.badge })),
          build(G, T, ctx) {
            if (!H.dead) build(ctx, H);
          },
          update(ctx, i, u, dt) {
            if (!H.dead) update(ctx, i, dt);
          },
          labels: (ctx) => ctx.labels,
          stats,
        },
        next
      );
      return () => {
        H.dead = true;
        dispose(H.ctx);
        sv.card.remove();
      };
    },
  };
})();
