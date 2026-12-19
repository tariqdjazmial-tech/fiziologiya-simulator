/* Хемодинамика — седем изгледа на getState(), без промени в модела. */
(function () {
  "use strict";
  const ID = "hemo";
  const EN = {}, L = (bg, en) => { if (en) { EN[bg] = en; (window.__EN = window.__EN || {})[bg] = en; } return bg; };
  const TT = s => (typeof window.T === "function" ? window.T(s) : s);
  const isEN = () => window.PHYS_LANG === "en";
  const fx = (x, d) => { const s = (isFinite(x) ? +x : 0).toFixed(d); return isEN() ? s : s.replace(".", ","); };
  const LOW = () => (typeof LOWGPU !== "undefined" && !!LOWGPU) || (typeof navigator !== "undefined" && navigator.maxTouchPoints > 1);
  const isReal = () => !(typeof MK !== "undefined" && MK.real === false);
  const clamp = (x, a, b) => (x < a ? a : x > b ? b : x);
  const sstep = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
  const lin = (T, h) => new T.Color(h).convertSRGBToLinear();
  const RNG = seed => { let s = seed >>> 0; return () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296); };
  const fr = x => x - Math.floor(x);
  const TAU = Math.PI * 2;

  // ---------- цветове (3D_API.md; без зелено, жълто, златисто, кремаво) ----------
  const COL = {
    skin: 0xc0705a, heart: 0xC8102E, art: 0xe03131, vein: 0x7a1f2b,
    rbcA: 0x8e1b22, rbcV: 0x561520, rbcC: 0x7a1922, norm: 0x868e96,
    prof: 0x4dabf7, eddy: 0x9c36b5, smc: 0xb4607a,
    endo: 0xc0705a, valve: 0xc994a2,
    vr: 0x4dabf7, co: 0xd891f5, eq: 0xff885c
  };
  const hx = c => "#" + c.toString(16).padStart(6, "0");

  // ---------- текстове ----------
  const TX = {
    title: L("Хемодинамика: от сърцето до капиляра и обратно", "Haemodynamics: from the heart to the capillary and back"),

    intro: L("Проследи кръвта от аортата до вените. Движението е забавено, а еритроцитите в големите съдове са увеличени.",
      "Follow blood from the aorta to the veins. Motion is slowed and red cells in large vessels are enlarged."),
    introS: L("Опростено осветление. Движението е забавено, а еритроцитите в големите съдове са увеличени.",
      "Simplified lighting. Motion is slowed and red cells in large vessels are enlarged."),
    credit: L("3D модели", "3D models"),
    systemic: L("Голям кръг", "Systemic circuit"),
    adapted: L("Адаптирани разрези и текстури", "Adapted sections and textures"),
    load: L("Зареждане на модела…", "Loading the model…")
  };
  const SD = [
    ["Кръвообращението: Q = ΔP/R", "The circulation: Q = ΔP/R", "Кръг", "Circuit", "5 L/min", "5 L/min", "Около сърцето се разклоняват белодробните съдове. Проследи <b>големия кръг</b> на графиката от аортата до дясното предсърдие. Къде налягането спада най-много? Промени радиуса на артериолите и сравни при новото равновесие <b>Q = ΔP/R</b>.", "Pulmonary vessels branch around the heart. Follow the <b>systemic circuit</b> on the graph from the aorta to the right atrium. Where is the pressure drop greatest? Change arteriolar radius and compare <b>Q = ΔP/R</b> at the new equilibrium."],
    ["Аорта: ламинарен профил и Re", "Aorta: laminar profile and Re", "Аорта", "Aorta", "33 cm/s", "33 cm/s", "Кръвта в аортата (2,5 cm²) тече средно с <b>33 cm/s</b> на ламинарни слоеве: в оста 2× по-бързо, до стената ≈0 — параболичен профил. <b>Re = ρvD/η</b> ≈2000 е на прага; при ↑ скорост или ↓ вискозитет потокът става турбулентен и се чува шум.", "Aortic blood (2.5 cm²) flows at a mean <b>33 cm/s</b> in laminar layers: twice as fast at the axis, ≈0 at the wall — a parabolic profile. <b>Re = ρvD/η</b> ≈2000 is at the threshold; higher velocity or lower viscosity makes flow turbulent and audible as a murmur."],
    ["Артериола: радиусът на 4-та степен", "Arteriole: radius to the 4th power", "Артериола", "Arteriole", "r⁴", "r⁴", "Артериолите (⌀ 4–25 µm) дават ≈2/3 от ОПС. По Поазьой <b>R = 8ηL/πr⁴</b>: радиус +19% → поток 2× при същото ΔP. Радиусът зависи от тонуса на гладкия мускул в стената; тук налягането пада от ≈88 на ≈31 mmHg.", "Arterioles (⌀ 4–25 µm) carry ≈2/3 of TPR. By Poiseuille <b>R = 8ηL/πr⁴</b>: radius +19% → flow 2× at the same ΔP. Radius is set by the tone of the smooth muscle in the wall; pressure falls here from ≈88 to ≈31 mmHg."],
    ["Капилярно легло: паралелни пътища", "Capillary bed: parallel paths", "Капиляри", "Capillaries", "0,3 mm/s", "0.3 mm/s", "Милиарди капиляри са свързани <b>паралелно</b> (1/R = Σ1/Rᵢ), затова общото им съпротивление е умерено. Сечението ≈2500 cm² е 1000× аортното, така че скоростта пада до <b>≈0,3 mm/s</b> — 1–3 s за обмен. Pc пада от ≈31 на ≈9 mmHg.", "Billions of capillaries are connected <b>in parallel</b> (1/R = Σ1/Rᵢ), so their total resistance is moderate. The ≈2500 cm² cross-section is 1000× the aorta, so velocity falls to <b>≈0.3 mm/s</b> — 1–3 s for exchange. Pc falls from ≈31 to ≈9 mmHg."],
    ["Вени: разтегливият резервоар", "Veins: the distensible reservoir", "Вени", "Veins", "64 %", "64 %", "Вените съдържат около <b>64%</b> от кръвта в покой. Сравни кръвозагуба и трансфузия. При по-малък обем вената се сплесква. Увеличи симпатиковия тонус и проследи как се променят Psf и венозното връщане през клапите.", "Veins contain about <b>64%</b> of the blood at rest. Compare haemorrhage with transfusion. The vein flattens at lower volumes. Increase sympathetic tone and watch Psf and venous return through the valves change."],
    ["Сърцето и равновесието по Guyton", "The heart and Guyton's equilibrium", "Guyton", "Guyton", "Pra 0 mmHg", "Pra 0 mmHg", "При повишаване на Pra сърцето се пълни повече, но градиентът за венозното връщане намалява. <b>VR = (Psf − Pra)/RVR</b> до платото под −2 mmHg. При Pra = Psf връщането спира. Проследи точката (Pra, CO) до пресичането на кривите, където <b>CO = VR</b>.", "Raising Pra increases cardiac filling but reduces the pressure gradient driving venous return. <b>VR = (Psf − Pra)/RVR</b> until the plateau below −2 mmHg. Return stops when Pra = Psf. Follow (Pra, CO) to the intersection where <b>CO = VR</b>."],
    ["Резултат: CO, MAP и ОПС", "Result: CO, MAP and TPR", "Резултат", "Result", "93 mmHg", "93 mmHg", "<b>MAP = Pra + CO·ОПС</b>. Обемът и симпатикусът местят кривата на VR (Psf), контрактилитетът — кривата на CO, а радиусът и вискозитетът — ОПС и RVR. Сравни пресетите: кръвозагуба, трансфузия, усилие, сърдечна недостатъчност.", "<b>MAP = Pra + CO·TPR</b>. Volume and sympathetic tone move the VR curve (Psf), contractility moves the CO curve, and radius and viscosity change TPR and RVR. Compare the presets: haemorrhage, transfusion, exercise, heart failure."],
  ];
  const STG = SD.map((a, i) => { const n = i + 1; L(a[0], a[1]); L(a[2], a[3]); L(a[4], a[5]); L(a[6], a[7]); EN["#. " + a[0]] = "#. " + a[1]; EN[n + ". " + a[0]] = n + ". " + a[1]; EN[n + ". " + a[2]] = n + ". " + a[3]; EN["<span>" + n + "</span>" + a[2]] = "<span>" + n + "</span>" + a[3]; return { t: a[0], short: a[2], badge: a[4], d: a[6] }; });
  const LVL = ["circuit", "aorta", "arl", "cap", "vein", "heart", "circuit"];
  const DEPTH = { circuit: 0, aorta: 1, vein: 1, heart: 1, arl: 2, cap: 3 };

  // ---------- легенда по етап (3–7 реда = цветовете в кадъра) ----------
  const LR = {

    heart: [hx(COL.heart), L("сърце", "heart"), "box"],
    art: [hx(COL.art), L("аорта", "aorta")], vein: [hx(COL.vein), L("куха вена", "vena cava")],
    branches: ["#bd7176", L("белодробни съдове", "pulmonary vessels")],
    tissue: ["#893f4d", L("околна тъкан", "surrounding tissue")],
    aoW: [hx(COL.skin), L("аортна стена", "aortic wall"), "box"], rbc: [hx(COL.art), L("еритроцити", "red cells")], prof: [hx(COL.prof), L("профил на скоростта", "velocity profile")],
    eddy: [hx(COL.eddy), L("вихри", "eddies")], endo: [hx(COL.endo), L("ендотел", "endothelium"), "box"], smc: [hx(COL.smc), L("гладък мускул", "smooth muscle"), "box"],
    flow: [hx(COL.prof), L("поток Q ∝ r⁴", "flow Q ∝ r⁴")], norm: [hx(COL.norm), L("норма (r, Q)", "normal (r, Q)")],
    vW: [hx(COL.skin), L("венозна стена", "venous wall"), "box"], vBl: [hx(COL.vein), L("венозна кръв", "venous blood")], valve: [hx(COL.valve), L("клапи", "valves"), "box"],
    vrC: [hx(COL.vr), L("крива VR", "VR curve")], coC: [hx(COL.co), L("крива CO", "CO curve")], eq: [hx(COL.eq), L("текуща точка", "current point")]
  };
  Object.keys(LR).forEach(k => { const [c, l, sh] = LR[k], i = `<i class="${sh || "dot"}" style="background:${c}"></i>`; if (EN[l]) EN[i + l] = i + EN[l]; });

  const LEGS = [["heart", "art", "vein", "branches"], ["aoW", "rbc", "prof", "eddy"],
    ["endo", "smc", "rbc", "flow", "norm"], ["endo", "tissue", "rbc"],
    ["vW", "vBl", "valve"], ["heart", "vrC", "coC", "eq"], ["heart", "art", "vein", "branches", "vrC", "coC", "eq"]];
  const legRows = i => LEGS[i].map(k => LR[k]);
  const LB = {
    aorta: L("аорта", "aorta"), smc: L("гладък мускул", "smooth muscle"),
    arl1: L("артериола", "arteriole"), vnl: L("венула", "venule"),
    valve: L("клапа", "valve"), ra: L("дясно предсърдие", "right atrium")
  };
  const SL = {
    co: L("Сърдечен дебит", "Cardiac output"), vr: L("Венозно връщане", "Venous return"), map: "MAP", pra: "Pra", tpr: L("ОПС", "TPR"), lmin: "L/min", pru: "PRU",
    vao: L("v в аортата", "v in the aorta"), re: "Re", turb: L("Турбулентност", "Turbulence"), eta: L("Вискозитет η", "Viscosity η"), xw: L("× вода", "× water"),
    r: L("Радиус r", "Radius r"), rarl: L("R артериоли", "R arterioles"), farl: L("Поток Q ∝ r⁴", "Flow Q ∝ r⁴"), varl: L("v в артериолата", "v in the arteriole"), parl: L("P артериола → капиляр", "P arteriole → capillary"),
    vcap: L("v в капиляра", "v in the capillary"), pc: L("Pc арт. → вен. край", "Pc arterial → venous end"), ratio: L("v аорта / v капиляр", "v aorta / v capillary"), oor: L("извън обхвата на модела", "outside the model's range"),
    vven: L("Обем във вените", "Venous volume"), fven: L("Дял от кръвта", "Share of blood"), psf: "Psf", rvr: "RVR", comax: L("Плато на CO", "CO plateau"), sym: L("Симпатикус", "Sympathetic")
  };


  const MODEL = () => window.__M[ID];
  function MOCK() {
    const m = MODEL(), p = m.params0(), s = m.init(p);
    return Object.assign({ t: 0, p }, s, m.derived(s, p));
  }
  const KEYS = ["Pra", "MAP", "CO", "VR", "Psf", "RVR", "TPR", "eta", "Rarl", "Farl", "vAo", "vArl", "vCap", "Re", "turb", "Parl", "PcA", "PcV", "Vven", "fVen", "COmax"];
  const PKEYS = ["ra", "Hct", "Vb", "contr", "sym"];

  // ---------- общи помощници (без заделяне на памет в кадъра) ----------
  let T_ = null; const _v = [], _q = [], _m = [];
  function tmp(T) { if (T_ === T) return; T_ = T; for (let k = 0; k < 8; k++) { _v[k] = new T.Vector3(); _q[k] = new T.Quaternion(); _m[k] = new T.Matrix4(); } _v.e = new T.Euler(); _v.s = new T.Vector3(); _v.y = new T.Vector3(0, 1, 0); }
  const VV = (T, p) => (p.isVector3 ? p.clone() : new T.Vector3(p[0], p[1], p[2]));
  function mkPath(T, pts, n) {
    let P = pts.map(p => VV(T, p));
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
    const P = new Float32Array(n * 3), N = new Float32Array(n * 3); let o = 0;
    gs.forEach((q, i) => { P.set(q.attributes.position.array, o * 3); N.set(q.attributes.normal.array, o * 3); o += q.attributes.position.count; if (q !== list[i]) q.dispose(); list[i].dispose(); });
    const g = new T.BufferGeometry(); g.setAttribute("position", new T.BufferAttribute(P, 3)); g.setAttribute("normal", new T.BufferAttribute(N, 3)); return g;
  }
  function lumpy(T, r, sx, sy, sz, seed, amp, seg) {
    const sg = seg || (LOW() ? 14 : 20), g = new T.SphereGeometry(1, sg, Math.max(8, (sg * 0.72) | 0)), p = g.attributes.position, f = 2.3, ph = seed * 1.7, a = amp == null ? 0.1 : amp;
    for (let i = 0; i < p.count; i++) { const X = p.getX(i), Y = p.getY(i), Z = p.getZ(i), d = 1 + a * (Math.sin(X * f + ph) * Math.cos(Y * f * 1.3 - Z * f) + 0.6 * Math.sin(Y * f * 2.3 + Z * f * 1.9 + ph));
      p.setXYZ(i, X * d * r * sx, Y * d * r * sy, Z * d * r * sz); }
    g.computeVertexNormals(); return g;
  }
  function pool(T, par, geo, mat, max, ro) {
    const m = new T.InstancedMesh(geo, mat, Math.max(1, max)); m.count = 0; m.frustumCulled = false; m.instanceMatrix.setUsage(T.DynamicDrawUsage); if (ro != null) m.renderOrder = ro; par.add(m);
    return { m, k: 0, max: Math.max(1, max) };
  }
  function put(P, pos, s, q) { if (P.k >= P.max || s <= 0.0001) return; _v.s.set(s, s, s); _m[0].compose(pos, q || _q[7], _v.s); P.m.setMatrixAt(P.k++, _m[0]); }
  function putS(P, pos, sv, q) { if (P.k >= P.max) return; _m[0].compose(pos, q || _q[7], sv); P.m.setMatrixAt(P.k++, _m[0]); }
  function endP(P) { P.m.count = P.k; P.m.instanceMatrix.needsUpdate = true; P.k = 0; }
  function physMat(T, hex, o, real) {
    o = o || {};
    if (!real) { const r = stdOnly(o); return new T.MeshStandardMaterial(Object.assign({ color: lin(T, hex), roughness: 0.7, metalness: 0 }, r)); }
    return new T.MeshPhysicalMaterial(Object.assign({ color: lin(T, hex), roughness: 0.55, metalness: 0, clearcoat: LOW() ? 0.3 : 0.55, clearcoatRoughness: 0.3, envMapIntensity: 0.8 }, o));
  }
  function stdOnly(o) { const r = Object.assign({}, o); ["clearcoat", "clearcoatRoughness", "sheen", "transmission"].forEach(k => delete r[k]); return r; }
  const ld = (ctx, T, url) => (typeof MK !== "undefined" && MK.loadMesh ? MK.loadMesh(T, url).then(g => (ctx.dead ? null : g.clone())) : Promise.reject(new Error("MK")));
  function scaleBar(T, len, label, size) {
    try { if (window.S1K && S1K.scale) return S1K.scale(T, len, label, { size: size || 0.4, th: len * 0.012 }); } catch (e) { /* без линийка */ }
    return null;
  }
  // onBeforeCompile + собствен ключ на програмата (иначе three.js преизползва чужда програма със същия тип материал)
  function obc(m, key, fn) { m.onBeforeCompile = fn; m.customProgramCacheKey = () => key; return m; }
  function lvl(ctx, G, key, base) { const g = new ctx.T.Group(); g.name = "lv_" + key; G.scene.add(g); ctx.LV[key] = { g, base }; g.scale.setScalar(base); return g; }

  // Един и същ двояковдлъбнат модел за всички инстанции, включително на телефон.
  const edge = u => sstep(.025, .081, Math.min(u, 1 - u));
  function loadRbc(ctx) {
    ORG.load("rbc").then(root => {
      if (ctx.dead) return;
      const m = root.getObjectByProperty("isMesh", true), geo = m.geometry.clone(), size = new ctx.T.Vector3();
      geo.center(); geo.boundingBox.getSize(size);
      const s = 2 / size.x;
      geo.scale(s, s, s);
      ctx.rbcPools.forEach(p => {
        p.m.geometry = geo;
        const mat = p.m.material;
        if (ctx.real) {
          mat.normalMap = m.material.normalMap;
          mat.normalScale.set(0.67, 0.67);
          mat.roughnessMap = m.material.roughnessMap;
        }
        mat.clearcoat = ctx.low ? 0 : 0.32;
        mat.roughness = 0.72;
        mat.needsUpdate = true;
      });
      m.material.dispose();
    }).catch(console.warn);
  }

  // В двата GLB оста е x, луменът е при ρ ≈ 1, адвентицията при ρ ≈ 2.
  // Местим радиално върховете на разреза. Стената и луменът се променят независимо.
  function section(ctx, parent, id, length, radius, thickness) {
    const T = ctx.T, vein = id === "hemo_vein";
    const U = { radius: { value: radius }, thickness: { value: thickness }, pressure: { value: new T.Vector2() } };
    ORG.load(id, { roughness: 0.65, clearcoat: ctx.real && !ctx.low ? 0.49 : 0,
      tint: vein ? [0.47, 0.52, 0.72] : [0.65, 0.65, 0.68], scale: 7 }).then(root => {
      if (ctx.dead) return;
      const wall = root.getObjectByProperty("isMesh", true), m = wall.material;
      wall.frustumCulled = false;
      wall.scale.x = length;
      if (!ctx.real) m.normalMap = null;
      m.normalScale.set(1.5, 1.5);
      const shade = m.onBeforeCompile;
      obc(m, id, sh => {
        shade(sh);
        Object.assign(sh.uniforms, U);
        sh.vertexShader = 'uniform float radius, thickness;\n' + sh.vertexShader.replace("#include <begin_vertex>", `
          #include <begin_vertex>
          float depth = length(position.yz)-1.;
          float relief = .014*sin(13.*position.x+position.y)*cos(8.*position.y-5.*position.z);
          transformed.yz = normalize(position.yz)*(radius + thickness*depth + relief);
        `);
        sh.fragmentShader = 'uniform vec2 pressure;\n' + sh.fragmentShader.replace("#include <roughnessmap_fragment>", `
          #include <roughnessmap_fragment>
          float d = length(vOP.yz)-1.;
          float layer = smoothstep(.04,.13,d)*(1.-smoothstep(.75,.86,d));
          float fiber = sin(102.*d+2.*sin(11.*vOP.x)+.7*sin(26.*vOP.x));
          fiber += .7*cos(174.*d+sin(54.*vOP.x)+.4*cos(33.*vOP.x));
          float red = diffuseColor.r;
          diffuseColor.rgb = mix(diffuseColor.rgb,vec3(.74,.36,.33)*red,.44);
          diffuseColor.rgb *= mix(vec3(.67,.49,.51),vec3(1.08,.99,1.),smoothstep(.0,.055,d));
          diffuseColor.rgb *= mix(vec3(1.),vec3(.73,.56,.58)+.09*fiber,layer);
          float p = mix(pressure.x,pressure.y,.5+.5*vOP.x);
          diffuseColor.rgb *= mix(vec3(1.),vec3(1.35,.88,.76),clamp(p/120.,0.,1.));
          roughnessFactor *= .84+.16*layer;
        `);
      });
      parent.add(root);
    }).catch(console.warn);
    return U;
  }
  function credits(ctx, lv) {
    const wrap = ctx.G.cv.parentElement;
    if (!ctx.credit) {
      const el = document.createElement("details"), summary = document.createElement("summary");
      el.style.cssText = "position:absolute;bottom:6px;right:8px;z-index:3;max-width:90%;border-radius:9px;background:#191a1eee;color:#eee;padding:5px 9px;font-size:11px";
      summary.textContent = TT(TX.credit); summary.style.cursor = "pointer";
      el.appendChild(summary); wrap.appendChild(el); ctx.credit = el;
      ctx.source = document.createElement("div"); el.appendChild(ctx.source);
      const h = wrap.querySelector(".credit3d");
      ctx.heartCredit = h ? h.innerHTML.replace("3D сърце", "3D") : "";
      if (h) h.remove();
    }
    ctx.credit.open = false;
    const a = ctx.source;
    if (lv === "circuit" || lv === "heart") {
      a.innerHTML = ctx.heartCredit + (lv === "circuit" ? '<br>BodyParts3D © DBCLS · <a href="https://creativecommons.org/licenses/by-sa/2.1/jp/" target="_blank" rel="noopener">CC BY-SA 2.1 JP</a>' : "");
    } else {
      const ids = lv === "cap" ? ["starling_bed", "starling_isf"] : [lv === "vein" ? "hemo_vein" : "hemo_artery", "hemo_wall"];
      ids.push("rbc");
      ORG.credit(a, ids);
      a.innerHTML = (lv === "cap" ? "" : TT(TX.adapted) + "<br>") + a.firstElementChild.innerHTML;
    }
    a.querySelectorAll("a").forEach(link => { link.style.color = "#a5d8ff"; });
  }
  // =====================================================================================
  // НИВО 2: АОРТА В НАДЛЪЖЕН РАЗРЕЗ (1 ед. = 5,6 mm; лумен R = 1,6 = 9 mm; предната половина е махната)
  // =====================================================================================
  const AOR = 1.6, AOX = 6.4, XP = -1.6, NPF = 15;
  function arrowGeo(T, r, seg) { const s = new T.CylinderGeometry(r, r, 1, seg); s.rotateZ(-Math.PI / 2); s.translate(0.5, 0, 0); return s; }
  function coneGeo(T, seg) { const c = new T.ConeGeometry(1, 1, seg); c.rotateZ(-Math.PI / 2); c.translate(0.5, 0, 0); return c; }
  function buildAorta(ctx, T, G) {
    const g = lvl(ctx, G, "aorta", 1), real = ctx.real, lo = ctx.low, k = lo ? 0.55 : 1;
    ctx.aoWall = section(ctx, g, "hemo_artery", AOX, AOR, 0.57);
    // профил на скоростта: стрелки (инстанции) + полупрозрачна „платно“ между основата и параболата
    const pm = physMat(T, COL.prof, { roughness: 0.4, emissive: lin(T, COL.prof), emissiveIntensity: 0.25, clearcoat: real ? 0.4 : 0 }, real);
    ctx.pfS = pool(T, g, arrowGeo(T, 1, 10), pm, NPF, 4); ctx.pfH = pool(T, g, coneGeo(T, 14), pm, NPF, 4);
    const NS = 41, sp = new Float32Array(NS * 2 * 3), si = []; for (let j = 0; j < NS - 1; j++) { const a = 2 * j; si.push(a, a + 2, a + 1, a + 1, a + 2, a + 3); }
    const sg = new T.BufferGeometry(); sg.setAttribute("position", new T.BufferAttribute(sp, 3).setUsage(T.DynamicDrawUsage)); sg.setIndex(si);
    const sheet = new T.Mesh(sg, new T.MeshBasicMaterial({ color: lin(T, COL.prof), transparent: true, opacity: 0.16, side: T.DoubleSide, depthWrite: false })); sheet.frustumCulled = false; sheet.renderOrder = 3; g.add(sheet);
    const lg = new T.BufferGeometry(), lp = new Float32Array(NS * 3); lg.setAttribute("position", new T.BufferAttribute(lp, 3).setUsage(T.DynamicDrawUsage));
    const line = new T.Line(lg, new T.LineBasicMaterial({ color: lin(T, COL.prof), transparent: true, opacity: 0.9 })); line.frustumCulled = false; line.renderOrder = 4; g.add(line);
    // основа на профила (тънка линия през лумена)
    const base = new T.Mesh(new T.CylinderGeometry(0.018, 0.018, 2 * AOR, 8), pm); base.position.set(XP, 0, 0.02); base.renderOrder = 4; g.add(base);
    ctx.pf = { sg, sp, lg, lp, NS };
    // еритроцити: брой ∝ Hct; радиална позиция ρ, ъгъл θ (задната половина и средната равнина)
    const NR = Math.round(300 * k), Rn = RNG(17), rg = ctx.cell;
    ctx.aoP = pool(T, g, rg, physMat(T, COL.rbcA, { roughness: 0.45 }, real), NR, 2); ctx.rbcPools.push(ctx.aoP);
    const A = ctx.aoR = new Float32Array(NR * 6);
    for (let i = 0; i < NR; i++) { A[6 * i] = Rn(); A[6 * i + 1] = Math.sqrt(Rn()) * 0.9; A[6 * i + 2] = Math.PI * (0.92 + 1.16 * Rn()); A[6 * i + 3] = Rn() * TAU; A[6 * i + 4] = Rn() * TAU; A[6 * i + 5] = Rn(); }
    // вихри (при turb > 0): продълговати полупрозрачни „нишки“, които кръжат около вихрови центрове близо до стената
    const em = new T.MeshStandardMaterial({ color: lin(T, COL.eddy), roughness: 0.55, transparent: true, opacity: 0.5, emissive: lin(T, COL.eddy), emissiveIntensity: 0.12, depthWrite: false });
    ctx.edP = pool(T, g, lumpy(T, 1, 2.8, 0.3, 0.3, 3, 0.04, 10), em, Math.round(160 * k), 3);
    const NE = ctx.edP.max, E = ctx.edA = new Float32Array(NE * 5); for (let i = 0; i < NE; i++) { E[5 * i] = Rn(); E[5 * i + 1] = Rn() < 0.5 ? -1 : 1; E[5 * i + 2] = 0.22 + 0.22 * Rn(); E[5 * i + 3] = Rn() * TAU; E[5 * i + 4] = Rn(); }
    ctx.edAcc = 0;
    const sc = scaleBar(T, 1.786, "1 cm", 0.5); if (sc) { sc.position.set(3.3, -AOR - 1.25, 0.6); g.add(sc); }
  }
  // профил на скоростта (v/v̄): ламинарен 2(1−ρ²) → турбулентен (1−ρ)^(1/7)·1,224 при turb
  function prof(r, tb) { const a = Math.abs(r); return (1 - tb) * 2 * (1 - a * a) + tb * 1.224 * Math.pow(Math.max(0, 1 - a), 1 / 7); }
  function updAorta(ctx, S, dt, t) {
    const sign = Math.sign(S.vAo), R = AOR, vA = clamp(Math.abs(S.vAo), 0, 160), tb = clamp(S.turb, 0, 1);
    const kL = 3.1 / 66 / Math.max(1, Math.sqrt(2 * vA / 66)), q = _q[2], v = _v[2], sv = _v[3];
    for (let j = 0; j < NPF; j++) { const y = -1 + 2 * (j + 0.5) / NPF, Lr = prof(y, tb) * vA * kL, hl = Math.min(0.32, Lr * 0.5);
      v.set(XP, y * R, 0.03); if (Lr - hl > 0.01) { sv.set(sign * (Lr - hl), 0.028, 0.028); putS(ctx.pfS, v, sv, null); }
      if (Lr > 0.02) { v.x = XP + sign * Math.max(0, Lr - hl); sv.set(sign * hl, 0.1 * Math.min(1, Lr / 0.3), 0.1 * Math.min(1, Lr / 0.3)); putS(ctx.pfH, v, sv, null); } }
    endP(ctx.pfS); endP(ctx.pfH);
    const pf = ctx.pf, sp = pf.sp, lp = pf.lp;
    for (let j = 0; j < pf.NS; j++) { const y = -1 + 2 * j / (pf.NS - 1), Lr = prof(y, tb) * vA * kL; sp[6 * j] = XP; sp[6 * j + 1] = y * R; sp[6 * j + 2] = 0.02; sp[6 * j + 3] = XP + sign * Lr; sp[6 * j + 4] = y * R; sp[6 * j + 5] = 0.02; lp[3 * j] = XP + sign * Lr; lp[3 * j + 1] = y * R; lp[3 * j + 2] = 0.03; }
    pf.sg.attributes.position.needsUpdate = true; pf.lg.attributes.position.needsUpdate = true;
    // еритроцити: скорост по профила; въртене ∝ срязване (по-бързо до стената); при turb — радиално разбъркване
    const N = Math.round(ctx.aoP.max * clamp(S.Hct / 62, 0.2, 1)), A = ctx.aoR, vis = 1.15 * S.vAo / 33, e = _v.e;
    ctx.aoWall.radius.value = R + 0.05 * ctx.beat * clamp(S.CO / 5, 0, 2);
    for (let i = 0; i < N; i++) { const rho = A[6 * i + 1], th = A[6 * i + 2], w = prof(rho, tb) * vis, sh = 4 * rho * vis * (1 - tb) + 2.5 * tb * vis;
      A[6 * i] = fr(A[6 * i] + dt * w / (2 * AOX)); A[6 * i + 3] += dt * sh * 0.9;
      let r = rho * (R - 0.25), y = r * Math.cos(th), z = r * Math.sin(th);
      if (tb > 0) { const ph = A[6 * i + 4] + t * (2.2 + 2 * A[6 * i + 5]); y += tb * 0.28 * R * Math.sin(ph) * (0.4 + rho); z += tb * 0.2 * R * Math.cos(ph * 1.3) * (0.4 + rho); }
      const x = -AOX + 0.3 + (2 * AOX - 0.6) * A[6 * i];
      v.set(x, clamp(y, -R + 0.22, R - 0.22), Math.min(z, 0.45 * R)); e.set(A[6 * i + 4], 0.3 * A[6 * i + 5], A[6 * i + 3]); q.setFromEuler(e);
      put(ctx.aoP, v, 0.21 * edge(A[6 * i]), q); }
    endP(ctx.aoP);
    // вихри
    const NE = Math.round(ctx.edP.max * sstep(0.02, 0.6, tb)), E = ctx.edA; ctx.edAcc += dt * vis;
    for (let i = 0; i < NE; i++) { const cx = -AOX + 0.6 + (2 * AOX - 1.2) * fr(E[5 * i] + ctx.edAcc * 0.08), sgn = E[5 * i + 1], cy = sgn * 0.62 * R, rr = E[5 * i + 2] * R, ph = E[5 * i + 3] + t * (2.5 + 3 * tb) * sgn;
      v.set(cx + rr * Math.cos(ph), cy + rr * Math.sin(ph) * 0.8, -0.35 * R * E[5 * i + 4]); e.set(0, 0, ph + Math.PI / 2); q.setFromEuler(e); put(ctx.edP, v, 0.09 + 0.05 * E[5 * i + 4], q); }
    endP(ctx.edP);
  }

  // =====================================================================================
  // НИВО 3: АРТЕРИОЛА (1 ед. = 5 µm; R = 2 = 10 µm × ra/100; площта на медията е постоянна → стената се удебелява при свиване)
  // =====================================================================================
  const ARL = { R0: 2.0, E: 0.16, AM: 5.6, AD: 0.2, X: 6.0, GX: 8.8, GY: -3.5, GH: 7.2 };
  function buildArl(ctx, T, G) {
    const g = lvl(ctx, G, "arl", 1), real = ctx.real;

    ctx.alWall = section(ctx, g, "hemo_artery", ARL.X, ARL.R0, 1.4);
    // стълбче на потока ∝ Farl (норма = 1): стъклена тръбичка + синя течност + отметка на нормата
    const gG = new T.Group(); g.add(gG); ctx.alG = gG;
    if (narrow()) { gG.position.set(-4.4, -6.1, 0); gG.rotation.z = -Math.PI / 2; } else gG.position.set(ARL.GX, ARL.GY, 0);
    const gl = new T.Mesh(new T.CylinderGeometry(0.05, 0.05, ARL.GH, 8), new T.MeshBasicMaterial({ color: lin(T, COL.prof), transparent: true, opacity: 0.3, depthWrite: false })); gl.position.set(0, ARL.GH / 2, 0); gl.renderOrder = 5; gG.add(gl);
    const bm = physMat(T, COL.prof, { roughness: 0.3, emissive: lin(T, COL.prof), emissiveIntensity: 0.2, clearcoat: real ? 0.6 : 0, transparent: true, opacity: 0.88 }, real);
    const fill = new T.Mesh(new T.CylinderGeometry(0.34, 0.34, 1, 28).translate(0, 0.5, 0), bm); fill.renderOrder = 4; gG.add(fill); ctx.alFill = fill;
    const cap = new T.Mesh(new T.CylinderGeometry(0.5, 0.5, 0.12, 28), physMat(T, 0x495057, { roughness: 0.4, metalness: 0.6 }, real)); cap.position.set(0, -0.06, 0); gG.add(cap);
    const tick = new T.Mesh(new T.CylinderGeometry(0.5, 0.5, 0.05, 28, 1, true), new T.MeshBasicMaterial({ color: lin(T, COL.norm), transparent: true, opacity: 0.9, side: T.DoubleSide, depthWrite: false })); tick.position.set(0, 1.2, 0); tick.renderOrder = 6; gG.add(tick);
    // нормален радиус (ra = 100 %): пунктир по срезовете — показва колко се е свил/разширил луменът
    { const ds = []; for (let j = 0; j < 22; j++) [-1, 1].forEach(sy => { const c = new T.CylinderGeometry(0.035, 0.035, 0.3, 6); c.rotateZ(Math.PI / 2); c.translate(-ARL.X + 0.3 + j * (2 * ARL.X - 0.6) / 21, sy * ARL.R0, 0.06); ds.push(c); });
      const dm = new T.Mesh(merge(T, ds), new T.MeshBasicMaterial({ color: lin(T, COL.norm), transparent: true, opacity: 0.85, depthWrite: false })); dm.renderOrder = 6; g.add(dm); }
    // еритроцити (7,5 µm = 1,5 ед.)
    const NR = 30, Rn = RNG(23), rg = ctx.cell;
    ctx.alP = pool(T, g, rg, physMat(T, COL.rbcA, { roughness: 0.45 }, real), NR, 2); ctx.rbcPools.push(ctx.alP);
    const A = ctx.alR = new Float32Array(NR * 5);
    // Разминаваме редовете по дължина, за да не се пресичат съседните дискове.
    for (let i = 0; i < NR; i++) {
      const j = i % 3;
      A[5*i] = fr(Math.floor(i / 3) * .618 + j * .37);
      A[5*i+1] = j === 1 ? .32 : .82;
      A[5*i+2] = Math.PI * (1.05 + j * .45 + Rn() * .02);
      A[5*i+3] = Rn() * TAU; A[5*i+4] = Rn();
    }
    const sc = scaleBar(T, 2, "10 µm", 0.55); if (sc) { if (narrow()) sc.position.set(2.6, -7.8, 0.5); else sc.position.set(-4.2, -4.8, 0.8); g.add(sc); }
    ctx.alA = { smc: new T.Vector3(), r4: new T.Vector3() };
  }
  function updArl(ctx, S, dt) {
    const R = ARL.R0 * clamp(S.ra / 100, 0.4, 1.6), re = R + ARL.E, rm = Math.sqrt(re * re + ARL.AM), U = ctx.alWall;

    U.radius.value = R; U.thickness.value = rm + ARL.AD - R;
    U.pressure.value.set(S.Parl, Math.min(S.PcA, 45));
    ctx.alFill.scale.y = Math.max(0.02, clamp(S.Farl, 0, 5.6) * 1.2);
    ctx.alA.smc.set(-3.4, (re + rm) / 2, 0.02); ctx.alA.r4.set(0, Math.max(0.3, ctx.alFill.scale.y) + 0.55, 0);
    // брой ∝ Hct · сечение; скорост ∝ vArl (визуално сгъстена)
    const N = Math.round(ctx.alP.max * clamp(S.Hct / 62, 0.2, 1) * clamp(Math.pow(R / ARL.R0, 2), 0.2, 1.6) / 1.6), A = ctx.alR, vis = 1.5 * Math.sign(S.vArl) * Math.pow(clamp(Math.abs(S.vArl) / 20.8, 0, 8), 0.6), q = _q[2], v = _v[2], e = _v.e;
    const rl = Math.max(0, R - 0.62);
    for (let i = 0; i < N; i++) { const rho = A[5 * i + 1], w = vis * 1.5 * (1 - 0.66 * rho * rho);
      A[5 * i] = fr(A[5 * i] + dt * w / (2 * ARL.X)); A[5 * i + 3] += dt * 1.4 * rho * vis;
      const r = rho * rl, th = A[5 * i + 2]; v.set(-ARL.X + 0.4 + (2 * ARL.X - 0.8) * A[5 * i], r * Math.cos(th), r * Math.sin(th));
      e.set(A[5 * i + 4] * 3, 0.4, A[5 * i + 3]); q.setFromEuler(e); put(ctx.alP, v, 0.72 * edge(A[5 * i]), q); }
    endP(ctx.alP);
  }

  // Осеви линии от скелетизацията на проекцията на Capillary network (yanosen).
  const ROUTES = [
    [-490, 97, -463, 98, -373, 50, -328, 35, -301, 51, -238, 58, -140, 26, -50, 25, -41, 31, 22, 33, 101, 0, 128, 0, 151, 17, 232, 32, 250, 41, 304, 33, 322, 24, 367, 33, 421, 53, 474, 94],
    [-490, 97, -463, 98, -373, 50, -328, 35, -313, 10, -268, -20, -240, -48, -231, -40, -186, -39, -141, -56, -60, -48, 3, -71, 75, -68, 120, -55, 192, -58, 208, -66, 244, -56, 298, -15, 317, 21, 415, 50, 477, 97],
    [-490, 97, -463, 98, -373, 50, -328, 35, -301, 51, -238, 58, -225, 71, -189, 83, -108, 77, -81, 69, -27, 78, 63, 76, 126, 102, 189, 82, 234, 59, 247, 42, 310, 32, 319, 24, 409, 47, 471, 91],
    [-490, 97, -463, 98, -373, 50, -328, 35, -314, 11, -269, -19, -251, -10, -134, -4, -117, 3, -18, -23, 27, -23, 69, -68, 114, -84, 149, -108, 185, -95, 201, -70, 263, -45, 299, -14, 318, 22, 407, 46, 470, 89],
    [-490, 97, -463, 98, -373, 50, -328, 35, -313, 10, -268, -20, -228, -63, -183, -83, -160, -101, -53, -138, 10, -147, 91, -138, 136, -122, 149, -108, 193, -88, 201, -70, 197, -61, 179, -36, 135, -5, 134, 4, 149, 17, 230, 31, 248, 42, 302, 34, 320, 24, 374, 35, 428, 57, 472, 92],
    [-490, 97, -463, 98, -373, 50, -328, 35, -301, 51, -238, 58, -225, 71, -189, 83, -157, 108, -94, 129, -59, 105, -101, 84, -103, 75, -79, 64, -29, 9, 32, -23, 94, -1, 130, 0, 181, -38, 190, -56, 206, -67, 242, -57, 269, -41, 296, -17, 323, 24, 413, 49, 475, 95],
    [-490, 97, -463, 98, -373, 50, -328, 35, -313, 10, -268, -20, -250, -10, -134, -4, -125, 1, -126, 10, -141, 24, -133, 28, -52, 24, -43, 30, 20, 33, 54, 73, 31, 102, 74, 127, 101, 121, 123, 103, 204, 75, 231, 61, 244, 44, 325, 25, 415, 50, 477, 97],
    [-490, 97, -463, 98, -373, 50, -328, 35, -302, 51, -230, 56, -213, 45, -141, 24, -119, 4, -20, -22, -53, -40, -59, -49, -50, -55, 4, -72, 76, -68, 147, -108, 183, -96, 207, -67, 243, -57, 270, -40, 297, -16, 324, 25, 423, 54, 476, 96],
    [-490, 97, -463, 98, -373, 50, -328, 35, -313, 10, -268, -20, -236, -57, -182, -83, -141, -56, -60, -48, -17, -23, 28, -23, 91, -5, 93, 4, 30, 30, 28, 38, 54, 73, 63, 74, 150, 17, 231, 31, 249, 42, 303, 34, 321, 24, 411, 48, 473, 93]
  ];
  function buildCap(ctx, T, G) {
    const g = lvl(ctx, G, "cap", 1);
    const paths = ROUTES.map(route => {
      const points = [];
      for (let i = 0; i < route.length; i += 2) points.push([route[i] / 100, route[i + 1] / 100, 0]);
      return mkPath(T, points, 100);
    });
    const P = pool(T, g, ctx.cell, physMat(T, COL.rbcC, {}, ctx.real), 108, 1);
    ctx.rbcPools.push(P);
    const pressure = { value: new T.Vector2() };
    ctx.bed = { paths, P, pressure, distance: 0 };
    ORG.load("starling_bed", { clearcoat: ctx.real && !ctx.low ? 0.55 : 0, variation: 0.34, scale: 13 }).then(root => {
      if (ctx.dead) return;
      const m = root.getObjectByProperty("isMesh", true), mat = m.material;
      m.geometry = m.geometry.clone().rotateZ(Math.PI / 4).center();
      m.scale.y = 1.21;
      m.renderOrder = 2;
      mat.transparent = true; mat.depthWrite = false; mat.side = T.FrontSide;
      const shade = mat.onBeforeCompile;
      obc(mat, "hemoBed", sh => {
        shade(sh);
        sh.uniforms.pressure = pressure;
        sh.fragmentShader = "uniform vec2 pressure;\n" + sh.fragmentShader.replace("#include <roughnessmap_fragment>", `
          #include <roughnessmap_fragment>
          float p = mix(pressure.x,pressure.y,smoothstep(-3.,3.,vOP.x));
          float lum = dot(diffuseColor.rgb, vec3(.3,.59,.11));
          float grain = .083*sin(84.*vOP.x+sin(44.*vOP.y))*cos(67.*vOP.y+sin(122.*vOP.z+vOP.x*39.));
          diffuseColor.rgb = (.19+lum+grain)*mix(vec3(.58,.12,.18),vec3(.98,.26,.21),clamp(p/42.,0.,1.));
          roughnessFactor *= .66+grain;
          diffuseColor.a = .45+.55*pow(max(0.,1.-abs(dot(normalize(vNormal),normalize(vViewPosition)))),.72);
        `);
      });
      g.add(root);
    }).catch(console.warn);
    ORG.load("starling_isf", { clearcoat: 0, roughness: 0.97, tint: [.45,.26,.31] }).then(root => {
      if (ctx.dead) return;
      const m = root.getObjectByProperty("isMesh", true);
      m.geometry = m.geometry.clone().center();
      m.scale.set(.81,.5,.51); m.position.z = -1.02;
      const shade = m.material.onBeforeCompile;
      m.material.transparent = true; m.material.side = T.FrontSide; m.renderOrder = -1;
      obc(m.material, "hemoStroma", sh => {
        shade(sh);
        sh.fragmentShader = sh.fragmentShader.replace("#include <dithering_fragment>", `
          #include <dithering_fragment>
          gl_FragColor.a *= .81*(1.-smoothstep(3.,8.,length(vOP.xy))); `);
      });
      g.add(root);
    }).catch(console.warn);
  }
  function updCap(ctx, S, dt) {
    const b = ctx.bed;
    b.pressure.value.set(Math.min(45, S.PcA), S.PcV);
    b.distance += dt * S.vCap * 2.6;
    const count = S.Hct / 5.6;
    for (let c = 0; c < b.paths.length; c++) {
      const path = b.paths[c];
      for (let k = 0; k < count; k++) {
        const u = fr(b.distance / path.L + c * 0.197 + k * 0.618);
        const v = pathAt(path, u, _v[1]), dir = pathAt(path, u + 0.005, _v[2]).sub(v).normalize();
        v.y *= 1.21; dir.y *= 1.21; dir.normalize();
        const scale = edge(u) * Math.min(1, count - k);
        _q[1].setFromUnitVectors(_v.y, dir);
        putS(b.P, v, _v[3].set(.061, .125, .061).multiplyScalar(scale), _q[1]);
      }
    }
    endP(b.P);
  }

  // =====================================================================================
  // НИВО 5: ВЕНА (1 ед. = 1 mm; ⌀ ≈5 mm): тънка стена, клапи, снопчета гладък мускул; лумен ∝ √(Vven/3,2), сплескан при малък обем
  // =====================================================================================
  const VN = { R: 2.5, X: 7, VX: [-2.6, 3.8] };
  function cuspGeo(T, x0, ac, R, open) { // платно на клапа: s — по обиколката (−1..1), t — от прикрепването до свободния ръб
    const ns = 18, nt = 10, P = [];
    for (let i = 0; i <= nt; i++) for (let j = 0; j <= ns; j++) { const s = -1 + 2 * j / ns, t = i / nt, a = ac + s * Math.PI / 2 * 0.97, att = x0 - 2.0 * (1 - s * s), xe = x0 + 0.25;
      const x = att + (xe - att) * t, rEdge = R * (0.06 + 0.72 * open), rf = R * 0.97 + (rEdge - R * 0.97) * (1 - s * s), r = R * 0.97 + (rf - R * 0.97) * Math.pow(t, 0.8) - 0.29 * (1 - open) * Math.sin(Math.PI * t) * (1 - s * s);
      P.push(x, r * Math.cos(a), r * Math.sin(a)); }
    const I = []; for (let i = 0; i < nt; i++) for (let j = 0; j < ns; j++) { const a = i * (ns + 1) + j, b = a + ns + 1; I.push(a, b, a + 1, a + 1, b, b + 1); }
    const g = new T.BufferGeometry(); g.setAttribute("position", new T.Float32BufferAttribute(P, 3)); g.setIndex(I); g.computeVertexNormals(); return g;
  }
  function buildVein(ctx, T, G) {
    const g = lvl(ctx, G, "vein", 1), real = ctx.real, lo = ctx.low, k = lo ? 0.55 : 1;
    const S = new T.Group(); g.add(S); ctx.vnG = S;   // мащабът y/z на групата = пълнене/сплескване
    ctx.vnWall = section(ctx, S, "hemo_vein", VN.X, VN.R, 0.41);
    // клапи: задното платно на всяка двойка (предното е махнато заедно с предната стена); morph: отворено → затворено
    const vm = physMat(T, COL.valve, { roughness: 0.35, clearcoat: real ? 0.7 : 0, clearcoatRoughness: 0.2, transparent: true, opacity: 0.61, side: T.DoubleSide, depthWrite: false, envMapIntensity: 0.9 }, real); vm.morphTargets = true; vm.morphNormals = true;
    ctx.valves = []; ctx.vnTrash = [];
    VN.VX.forEach(x0 => { const go = cuspGeo(T, x0, -Math.PI / 2, VN.R, 1), gc = cuspGeo(T, x0, -Math.PI / 2, VN.R, 0);
      go.morphAttributes.position = [gc.attributes.position]; go.morphAttributes.normal = [gc.attributes.normal];
      const me = new T.Mesh(go, vm); me.renderOrder = 2.6; me.morphTargetInfluences = [0]; S.add(me); ctx.valves.push(me); ctx.vnTrash.push(gc); });
    // венозна кръв: тъмни еритроцити, бавно
    const NR = Math.round(260 * k), Rn = RNG(57), rg = ctx.cell;
    ctx.vnP = pool(T, S, rg, physMat(T, COL.rbcV, { roughness: 0.5 }, real), NR, 2); ctx.rbcPools.push(ctx.vnP);
    const A = ctx.vnR = new Float32Array(NR * 5); for (let i = 0; i < NR; i++) { A[5 * i] = Rn(); A[5 * i + 1] = Math.sqrt(Rn()) * 0.83; A[5 * i + 2] = Math.PI * (0.9 + 1.2 * Rn()); A[5 * i + 3] = Rn() * TAU; A[5 * i + 4] = Rn(); }
    const sc = scaleBar(T, 2, "2 mm", 0.5); if (sc) { sc.position.set(3.2, -VN.R - 1.5, 0.6); g.add(sc); }
    ctx.valveAnchor = new T.Vector3(VN.VX[1] - .9, -.9, -1.4);
  }
  function updVein(ctx, S, dt, t) {
    const fill = clamp(S.Vven / 3.2, 0.3, 1.8), d = Math.sqrt(fill), ky = clamp(0.5 + 0.32 * fill, 0.5, 1.05) * d, kz = clamp(1.18 - 0.1 * fill, 0.98, 1.16) * d;
    const G = ctx.vnG; G.scale.y += (ky - G.scale.y) * Math.min(1, dt * 3); G.scale.z += (kz - G.scale.z) * Math.min(1, dt * 3);
    const sy = clamp((S.sym - 50) / 150, 0, 1); ctx.vnWall.thickness.value = 0.36 + 0.16 * sy;
    // клапите: отварят се с тласъците на кръвта (мускулна помпа), затварят се между тях
    const pump = 0.5 + 0.5 * Math.sin(t * 1.6), op = clamp((0.46 + 0.44 * pump) * clamp(S.VR / 5, 0, 1.5), 0, 1);
    for (let i = 0; i < ctx.valves.length; i++) ctx.valves[i].morphTargetInfluences[0] = 1 - clamp(op - 0.08 * i, 0, 1);
    const N = Math.round(ctx.vnP.max * clamp(S.Hct / 55, 0.25, 1)), A = ctx.vnR, vis = 0.75 * clamp(S.VR / 5, -3, 3) / (G.scale.y * G.scale.z) * (0.55 + 0.45 * pump), q = _q[2], v = _v[2], e = _v.e;
    for (let i = 0; i < N; i++) { const rho = A[5 * i + 1], w = vis * (1.4 - 0.7 * rho * rho); A[5 * i] = fr(A[5 * i] + dt * w / (2 * VN.X)); A[5 * i + 3] += dt * 0.6 * rho;
      const r = rho * (VN.R - 0.3), th = A[5 * i + 2]; v.set(-VN.X + 0.3 + (2 * VN.X - 0.6) * A[5 * i], r * Math.cos(th), Math.min(r * Math.sin(th), 0.35 * VN.R));
      e.set(A[5 * i + 4] * 3, 0.5, A[5 * i + 3]); q.setFromEuler(e); put(ctx.vnP, v, 0.207 * edge(A[5 * i]), q); }
    endP(ctx.vnP);
  }


  // Общата координатна рамка на BodyParts3D е в метри. Подравняваме
  // кухата вена от bd към bp и оставяме само гръдния участък.
  function buildHeart(ctx, T, G) {
    const scene = lvl(ctx, G, "circuit", 1);
    lvl(ctx, G, "heart", 1);
    ctx.heart = new T.Group();
    const tree = ctx.tree = new T.Group();
    scene.add(tree, ctx.heart);
    tree.scale.setScalar(35);
    tree.position.set(-0.55, -17.3, -0.97);
    const U = ctx.pulse = {
      stroke: { value: 0 }, filling: { value: 0 }, venous: { value: 0 },
      outflow: { value: 0 }, inflow: { value: 0 }
    };
    for (const id of ["bp_aorta", "bd_ivc", "bp_partery", "bp_pvein"]) {
      ld(ctx, T, "m/" + id + ".txt").then(geo => {
        if (!geo || ctx.dead) return;
        const ao = id === "bp_aorta", ivc = id === "bd_ivc";
        if (ivc) geo.scale(.044,.044,.044).translate(.001,.393,-.041);
        if (!ivc && !ao) geo.translate(-.014,0,-.046);
        geo.computeVertexNormals();
        const color = ao ? 0xb84038 : ivc ? 0x763344 : id === "bp_partery" ? 0x94434e : 0xc66560;
        const m = physMat(T, color, { roughness: .62, clearcoat: ctx.low ? 0 : .44 }, ctx.real);
        obc(m, ao || ivc ? id : "hemoBranches", sh => {
          Object.assign(sh.uniforms, U);
          sh.vertexShader = 'varying vec3 pt; uniform float stroke, venous;\n' + sh.vertexShader.replace("#include <begin_vertex>", `
            #include <begin_vertex>
            pt=position;
            transformed+=normal*${ao ? "stroke*.0008" : ivc ? "venous*.004" : "0."};
          `);
          sh.fragmentShader = 'varying vec3 pt; uniform float outflow, inflow;\n' + sh.fragmentShader.replace("#include <color_fragment>", `
            #include <color_fragment>
            if(pt.y < .386) discard;
            float grain = sin(pt.x*720.+sin(pt.y*540.))*sin(pt.z*620.+pt.y*352.);
            float pass = ${ao ? "sin(170.*pt.y+outflow)" : ivc ? "sin(175.*pt.y-inflow)" : "0."};
            float mottling = sin(pt.x*284.+pt.z*71.)*cos(239.*pt.y-pt.z*95.);
            diffuseColor.rgb *= (.87+.19*grain+.21*mottling+.26*pass)*smoothstep(.381,.41,pt.y);
            diffuseColor.rgb *= mix(.49,1.,smoothstep(-.09,.015,pt.z));
          `);
        });
        tree.add(new T.Mesh(geo, m));
      }).catch(console.warn);
    }
    makeRealHeart(G).then(H => {
      if (ctx.dead) return;
      ctx.H = H; ctx.msg.style.display = "none";
      ctx.heart.add(H.root);
      H.root.rotation.set(-0.04,0,0.25);
      if (!ctx.real && G.scene.environment) { G.scene.environment.dispose(); G.scene.environment = null; }
      // Деформация по върхове с неподвижна основа на големите съдове.
      for (const it of H.items) {
        const m = it.mesh.material, B = it.B, weights = new Float32Array(2 * it.d.length);
        for (let j = 0; j < it.d.length; j++) {
          weights[2*j] = 1 - sstep(-1.8, .52, it.d[j] - it.bd[j]);
          weights[2*j+1] = 1 - sstep(.25, 1.36, Math.hypot(B[j*3]+1.38, B[j*3+1]-.52, B[j*3+2]));
        }
        it.mesh.geometry.setAttribute("deform", new T.BufferAttribute(weights, 2));
        if (ctx.low || !ctx.real) m.clearcoat = 0;
        m.side = T.FrontSide;
        if (!ctx.real) { m.normalMap = null; m.roughnessMap = null; }
        obc(m, "hemoECG", sh => {
          Object.assign(sh.uniforms, U);
          sh.vertexShader = 'attribute vec2 deform; uniform float stroke, filling;\n' + sh.vertexShader.replace("#include <begin_vertex>", `
            #include <begin_vertex>
            transformed.xz *= 1.-.095*stroke*deform.x;
            transformed.y += .18*stroke*deform.x;
            transformed += normal*deform.y*filling;
          `);
        });
      }
    }).catch(e => { if (!ctx.dead) console.warn("hemo", e); });
  }
  function updHeart(ctx, S, dt) {
    const u = ctx.pulse;
    u.stroke.value = ctx.beat * clamp(S.CO / 5 / ctx.hrK, 0, 2.1) * Math.sqrt(S.contr / 100);
    u.filling.value = .042 * clamp(S.Pra, -4, 9) - .06 * ctx.abeat;
    u.venous.value = clamp(S.Vven / 3.2 - 1, -.84, 1);
    u.outflow.value += dt * S.CO * (1 + 1.6 * ctx.beat);
    u.inflow.value += dt * S.VR * 1.2;
  }
  // Уредите остават четливи и при завъртане на анатомичния модел.
  function buildPanel(ctx, wrap) {
    const c = document.createElement("canvas");
    c.style.cssText = "position:absolute;pointer-events:none;right:3%;border-radius:14px;background:rgba(16,18,23,.91);border:1px solid #ffffff21;transition:opacity .35s";
    wrap.appendChild(c);
    ctx.pan = { c, g: c.getContext("2d"), badge: wrap.querySelector(".cap-r"), tt: 0,
      trail: new Float32Array(100), start: 0, count: 0 };
  }
  function placePanel(ctx, i) {
    const pn = ctx.pan, c = pn.c, profile = i === 0, small = narrow();
    c.style.opacity = profile || i >= 5 ? "1" : "0";
    pn.tt = 0; pn.lastProfile = null;
    if (i > 0 && i < 5) return;
    pn.w = profile ? 300 : 360;
    pn.h = profile ? 126 : 238;
    c.width = pn.w * 2; c.height = pn.h * 2;
    c.style.width = small ? (profile ? "91%" : "86%") : profile ? "34%" : i === 5 ? "53%" : "42%";
    c.style.right = small ? (profile ? "4.5%" : "7%") : "3%";
    c.style.maxWidth = profile ? "320px" : "490px";
    c.style.bottom = small || profile ? "9%" : "auto";
    c.style.top = small || profile ? "auto" : "50%";
    c.style.transform = small || profile ? "" : "translateY(-50%)";
    pn.g.scale(2,2);
  }
  function profile(g, V) {
    g.fillStyle = "#f4f5f7"; g.font = "bold 13px sans-serif"; g.textAlign = "left";
    g.fillText(TT(TX.systemic) + " · mmHg", 13, 20);
    const vals = [V.MAP, V.Parl, V.PcA, V.PcV, V.Pra], names = ["MAP","Parl","PcA","PcV","Pra"];
    const colors = g.createLinearGradient(20,0,280,0);
    colors.addColorStop(0,"#ff897a"); colors.addColorStop(1,"#c6a0e4");
    g.strokeStyle = colors; g.lineWidth = 3; g.textAlign = "center";
    const max = Math.max(100, ...vals), min = Math.min(0, ...vals);
    let prev = 0;
    for (let j = 0; j < 5; j++) {
      const x = 25 + j * 62, y = 92 - 43 * (vals[j]-min)/(max-min);
      const valid = V.PcA <= 45 || (j !== 2 && j !== 3);
      if (j && valid && !(j === 4 && V.PcA > 45)) {
        g.beginPath(); g.moveTo(x-62,prev); g.bezierCurveTo(x-31,prev,x-31,y,x,y); g.stroke();
      }
      if (valid) {
        g.fillStyle = colors; g.beginPath(); g.arc(x,y,4,0,TAU); g.fill();
      }
      g.fillStyle = "#fff"; g.fillText(valid ? fx(vals[j], j===4?1:0) : "—",x,y-10);
      g.fillStyle = "#c3c6cd"; g.fillText(names[j],x,115); prev = y;
    }
  }
  function drawPanel(ctx, V) {
    const pn = ctx.pan, g = pn.g, p = ctx.p, M = MODEL();
    g.clearRect(0,0,pn.w,pn.h);
    if (ctx.si === 0) return profile(g, V);
    const lo = Math.min(-4, Math.floor(V.Pra/4)*4), hi = Math.max(12, Math.ceil((V.Psf+1)/4)*4, Math.ceil(V.Pra/4)*4);
    const ymax = Math.ceil(Math.max(V.COmax, M.vr(lo,p), 8)/5)*5;
    const x = a => 39 + 299*(a-lo)/(hi-lo), y = q => 197 - 147*q/ymax;
    g.font = "bold 14px sans-serif"; g.textAlign = "left";
    g.fillStyle = hx(COL.co); g.fillText("CO  " + fx(V.CO,1),14,23);
    g.fillStyle = hx(COL.vr); g.fillText("VR  " + fx(V.VR,1) + " L/min",101,23);
    g.fillStyle = "#fff"; g.textAlign = "right"; g.fillText("Psf  " + fx(V.Psf,1) + " mmHg",346,23);
    g.lineWidth = 1; g.font = "13px sans-serif"; g.fillStyle = "#d7dae1";
    for (let j = 0; j <= 4; j++) {
      const q = ymax*j/4, a = lo+(hi-lo)*j/4;
      g.strokeStyle = "#ffffff23"; g.beginPath();
      g.moveTo(x(a),50); g.lineTo(x(a),197); g.moveTo(39,y(q)); g.lineTo(338,y(q)); g.stroke();
      g.textAlign = "right"; g.fillText(fx(q,q%1?2:0),35,y(q)+4);
      g.textAlign = "center"; g.fillText(fx(a,0),x(a),213);
    }
    g.fillText("Pra (mmHg)",188,231);
    g.save(); g.beginPath(); g.rect(34,42,311,162); g.clip();
    g.lineWidth = 3;
    for (const fn of [M.vr, M.co]) {
      g.strokeStyle = hx(fn === M.vr ? COL.vr : COL.co);
      g.beginPath();
      for (let j = 0; j <= 200; j++) {
        const a = lo+(hi-lo)*j/200;
        g.lineTo(x(a), y(fn(a,p)));
      }
      g.stroke();
    }
    g.strokeStyle = "#ffb29a"; g.lineWidth = 1.5; g.beginPath();
    for (let j = 0; j < pn.count; j++) {
      const k = 2*((pn.start+j)%50);
      g.lineTo(x(pn.trail[k]), y(pn.trail[k+1]));
    }
    g.stroke();
    g.beginPath(); g.arc(x(V.Pra),y(V.CO),5,0,TAU); g.fillStyle = hx(COL.eq); g.fill();
    g.strokeStyle = "#fff"; g.stroke(); g.restore();
  }
  function instruments(ctx, i, dt) {
    const pn = ctx.pan, V = ctx.V;
    pn.tt -= dt;
    if (pn.tt > 0) return;
    pn.tt = .14;
    const k = ((pn.start+pn.count)%50)*2;
    pn.trail[k] = V.Pra; pn.trail[k+1] = V.CO;
    if (pn.count < 50) pn.count++; else pn.start = (pn.start+1)%50;
    if (i === 0) {
      const key = [V.MAP, V.Parl, V.PcA, V.PcV, V.Pra].join("/");
      if (key !== pn.lastProfile) { pn.lastProfile = key; drawPanel(ctx, V); }
    } else if (i >= 5) drawPanel(ctx, V);
    const text = i === 0 ? "CO " + fx(V.CO,1) + " L/min" : i === 1 ? "Re " + fx(V.Re,0) :
      i === 2 ? "r " + fx(V.ra,0) + " %" : i === 3 ? fx(V.vCap,2) + " mm/s" : i === 4 ?
      fx(V.fVen,0) + " %" : i === 5 ? "Pra " + fx(V.Pra,1) + " mmHg" : "MAP " + fx(V.MAP,0) + " mmHg";
    if (pn.badge.textContent !== text) pn.badge.textContent = text;
  }

  const FOC = [[1,.16,0,12.9,.33,1.48], [.6,-.12,0,13.55,.31,1.22], [1.78,-.35,0,17.4,.27,1.24],
    [0,0,0,9.5,.05,1.28], [.65,-.1,0,15.35,.3,1.26], [2.75,0,-1,11,.42,1.49], [3.25,.15,0,16.2,-.26,1.44]];
  const FOCN = [[0,-1.92,0,14.2,.27,1.46], [.65,0,0,17.4,.34,1.24], [.55,-1.15,0,17.25,.28,1.22],
    [0,0,0,13.5,.06,1.25], [.75,0,0,19,.34,1.22], [0,-3.3,0,13.6,.29,1.46], [0,-4.35,0,18.4,.15,1.47]];
  const narrow = () => typeof matchMedia === "function" && matchMedia("(max-width:700px)").matches;
  function build(G, T, ctx, H) {
    H.ctx = ctx; ctx.H0 = H; ctx.T = T; ctx.dead = false; ctx.real = isReal(); ctx.low = LOW(); tmp(T); ctx.LV = {}; ctx.si = -1; ctx.zt = 1; ctx.t = 0; ctx.hph = 0; ctx.beat = 0; ctx.abeat = 0; ctx.hrK = 1;

    ctx.slowFrames = 0;
    ctx.cell = new T.BufferGeometry();
    ctx.rbcPools = [];
    if (ctx.real) {
      for (const o of G.scene.children.slice()) {
        if (o.isDirectionalLight || o.isAmbientLight) G.scene.remove(o);
        else if (o.isHemisphereLight) o.intensity = .61;
      }
      ORG.env(G).then(() => { if (ctx.dead && G.scene.environment) G.scene.environment.dispose(); });
    }
    const wrapEl = G.cv.parentElement, msg = document.createElement("div"); msg.style.cssText = "position:absolute;inset:0;display:flex;align-items:center;justify-content:center;color:var(--muted);pointer-events:none;z-index:1"; msg.textContent = TT(TX.load); wrapEl.appendChild(msg); ctx.msg = msg;
    buildAorta(ctx, T, G); buildArl(ctx, T, G); buildCap(ctx, T, G); buildVein(ctx, T, G); buildHeart(ctx, T, G); buildPanel(ctx, wrapEl);
    ctx.labP = []; for (let k = 0; k < 6; k++) ctx.labP.push(["", new T.Vector3()]); ctx.labOut = []; ctx.maxL = narrow() ? 4 : 5;
    const s0 = MOCK(); ctx.V = {}; KEYS.forEach(k => { ctx.V[k] = s0[k]; }); PKEYS.forEach(k => { ctx.V[k] = s0.p[k]; }); ctx.mock = s0; ctx.Vs = Object.assign({}, ctx.V);
    Object.keys(ctx.LV).forEach(k => { ctx.LV[k].g.visible = false; });
    loadRbc(ctx);
    if (window.__HEMO_DBG) window.__hemoDbg = { ctx, T };
  }
  function readState(ctx, dt) {
    let s = null; try { s = ctx.H0.get ? ctx.H0.get() : null; } catch (e) { s = null; } if (!s || !isFinite(s.CO)) s = ctx.mock;
    const V = ctx.V, Vs = ctx.Vs, p = s.p || ctx.mock.p, r = Math.min(1, dt * 3);
    for (let j = 0; j < KEYS.length; j++) { const k = KEYS[j], x = s[k]; V[k] = isFinite(x) ? +x : ctx.mock[k]; Vs[k] += (V[k] - Vs[k]) * r; }
    for (let j = 0; j < PKEYS.length; j++) { const k = PKEYS[j], x = p[k]; V[k] = isFinite(x) ? +x : ctx.mock.p[k]; Vs[k] += (V[k] - Vs[k]) * r; }
    if (s.t < ctx.lastT) ctx.pan.start = ctx.pan.count = 0;
    ctx.lastT = s.t;
    ctx.p = p; return Vs;   // геометрията следва плавно (тонусът на мускула се променя за части от секундата)
  }
  function setLevel(ctx, i) {
    const lv = LVL[i], prev = ctx.si >= 0 ? LVL[ctx.si] : null;
    Object.keys(ctx.LV).forEach(k => { ctx.LV[k].g.visible = k === lv; });
    if (prev && prev !== lv) { const deeper = DEPTH[lv] > DEPTH[prev]; ctx.z0 = deeper ? 0.74 : 1.22; ctx.zt = 0; } else if (!prev) { ctx.zt = 1; }
    ctx.zF = ctx.zF || new ctx.T.Vector3(); const f = (narrow() ? FOCN : FOC)[i]; ctx.zF.set(f[0], f[1], f[2]);

    ctx.si = i;
    ctx.tree.visible = lv === "circuit";
    if (lv === "heart" || lv === "circuit") ctx.LV[lv].g.add(ctx.heart);
    ctx.msg.style.display = ctx.H || (lv !== "circuit" && lv !== "heart") ? "none" : "";
    credits(ctx, lv);
    placePanel(ctx, i);
    const el = ctx.G.cv.closest(".stage-card"), lg = el && el.querySelector(".legend");
    if (lg) lg.innerHTML = legRows(i).map(([c, l, sh]) => `<span><i class="${sh || "dot"}" style="background:${c}"></i>${TT(l)}</span>`).join("");
  }
  function label(ctx, txt, grp, local) { if (ctx.nl >= ctx.maxL || !local || !grp) return; const L0 = ctx.labP[ctx.nl++]; L0[0] = txt; L0[1].copy(local); grp.localToWorld(L0[1]); ctx.labOut.push(L0); }
  function update(ctx, i, u, dt) {
    if (!ctx.LV) return; const S = readState(ctx, dt), t = (ctx.t += dt);
    // При продължително бавен WebGL намаляваме само буфера за 3D.
    // Уредът и надписите остават с пълната си резолюция.
    if (ctx.low && ctx.H) {
      ctx.slowFrames = dt > .041 ? ctx.slowFrames + 1 : Math.max(0, ctx.slowFrames - 2);
      if (ctx.slowFrames >= 15) {
        const ren = ctx.G.ren, ratio = ren.getPixelRatio();
        if (ratio > .85) ren.setPixelRatio(Math.max(.85, ratio * .8));
        ctx.slowFrames = 0;
      }
    }
    // темп на удара (визуален, ∝ симпатикус) и фаза; амплитуда ∝ CO/темп (ударен обем)
    ctx.hrK = 0.8 + 0.2 * clamp(S.sym / 100, 0, 2.5); ctx.hph += dt * 1.15 * ctx.hrK;
    { const x = fr(ctx.hph); ctx.beat = x < 0.36 ? Math.sin(Math.PI * x / 0.36) : 0; const xa = fr(ctx.hph + 0.16); ctx.abeat = xa < 0.14 ? Math.sin(Math.PI * xa / 0.14) : 0; }
    if (i !== ctx.si) setLevel(ctx, i);
    const L0 = LVL[i], lv = ctx.LV[L0];
    if (ctx.zt < 1) { ctx.zt = Math.min(1, ctx.zt + dt / 0.72); const e = 1 - Math.pow(1 - ctx.zt, 3), kz = ctx.z0 + (1 - ctx.z0) * e; lv.g.scale.setScalar(lv.base * kz); lv.g.position.copy(ctx.zF).multiplyScalar(1 - kz); }
    else { lv.g.scale.setScalar(lv.base); lv.g.position.set(0, 0, 0); }
    if (L0 === "aorta") updAorta(ctx, S, dt, t);
    else if (L0 === "arl") updArl(ctx, S, dt);
    else if (L0 === "cap") updCap(ctx, S, dt);
    else if (L0 === "vein") updVein(ctx, S, dt, t);
    else updHeart(ctx, S, dt);
    instruments(ctx, i, dt);
    ctx.labOut.length = 0; ctx.nl = 0;
    if (ctx.zt < .92) return;
    const V = ctx.V, g = lv.g, v = _v[0];
    if (i === 0) {
      label(ctx, TT(LB.aorta) + " " + fx(V.MAP,0) + " mmHg", g, v.set(.65,2.98,0));
      label(ctx, "VR " + fx(V.VR,1) + " L/min", g, v.set(-1.65,-2.55,0));
    } else if (i === 1) {
      label(ctx, fx(V.vAo,1) + " cm/s", g, v.set(-1.15,2.52,0));
      label(ctx, "Hct " + fx(V.Hct,0) + " %", g, v.set(-4,-2.6,0));
    } else if (i === 2) {
      label(ctx, TT(LB.smc), g, ctx.alA.smc);
      label(ctx, "Q ×" + fx(V.Farl,2), ctx.alG, ctx.alA.r4);
      label(ctx, fx(V.vArl,1) + " mm/s", g, v.set(2.5,-S.ra/50-.4,0));
    } else if (i === 3) {
      const ok = V.PcA <= 45;
      label(ctx, TT(LB.arl1) + (ok ? " " + fx(V.PcA,0) + " mmHg" : ""), g, v.set(-3.05,1.85,0));
      label(ctx, TT(LB.vnl) + (ok ? " " + fx(V.PcV,0) + " mmHg" : ""), g, v.set(3.05,1.85,0));
    } else if (i === 4) {
      label(ctx, fx(V.Vven,2) + " L", ctx.vnG, v.set(-3.35,3.1,0));
      label(ctx, TT(LB.valve), ctx.vnG, ctx.valveAnchor);
      label(ctx, "VR " + fx(V.VR,1) + " L/min", ctx.vnG, v.set(-3.4,-3.2,0));
    } else if (i === 5) label(ctx, TT(LB.ra), g, v.set(-1.7,.38,0));
    else label(ctx, TT(SL.tpr) + " " + fx(V.TPR,2) + " PRU", g, v.set(-1.5,-2.9,0));
  }
  function stats(ctx, i) {
    const V = ctx.V; if (!V) return [];
    const mm = " mmHg", lm = " L/min";
    if (i === 0 || i === 6) return [[TT(SL.co), fx(V.CO, 1) + lm], [SL.map, fx(V.MAP, 0) + mm], [SL.pra, fx(V.Pra, 1) + mm], [TT(SL.tpr), fx(V.TPR, 2) + " PRU"]];
    if (i === 1) return [[TT(SL.vao), fx(V.vAo, 0) + " cm/s"], ["Re", fx(V.Re, 0)], [TT(SL.turb), fx(V.turb * 100, 0) + " %"], [TT(SL.eta), fx(V.eta, 1) + " " + TT(SL.xw)]];
    if (i === 2) return [[TT(SL.r), fx(V.ra, 0) + " %"], [TT(SL.farl), "×" + fx(V.Farl, 2)], [TT(SL.rarl), "×" + fx(V.Rarl, 2)], [TT(SL.varl), fx(V.vArl, 1) + " mm/s"], [TT(SL.parl), fx(V.Parl, 0) + " → " + (V.PcA <= 45 ? fx(V.PcA, 0) + mm : TT(SL.oor))]];
    if (i === 3) return [[TT(SL.vcap), fx(V.vCap, 2) + " mm/s"], [TT(SL.ratio), "×" + fx(V.vAo * 10 / Math.max(1e-3, V.vCap), 0)], [TT(SL.pc), V.PcA <= 45 ? fx(V.PcA, 0) + " → " + fx(V.PcV, 0) + mm : TT(SL.oor)]];
    if (i === 4) return [[TT(SL.vven), fx(V.Vven, 2) + " L"], [TT(SL.fven), fx(V.fVen, 0) + " %"], [SL.psf, fx(V.Psf, 1) + mm], [TT(SL.sym), fx(V.sym, 0) + " %"]];
    return [[TT(SL.vr), fx(V.VR, 1) + lm], [TT(SL.co), fx(V.CO, 1) + lm], [SL.pra, fx(V.Pra, 1) + mm], [SL.psf, fx(V.Psf, 1) + mm], [TT(SL.comax), fx(V.COmax, 1) + lm]];
  }
  function mkCfg(H, id, h) {
    const nw = narrow(), foc = nw ? FOCN : FOC;
    return {
      id, title: TX.title, intro: isReal() ? TX.intro : TX.introS, h: h || 460, dur: 7,
      cam: { r: foc[0][3], th: foc[0][4], phi: foc[0][5], target: [foc[0][0], foc[0][1], foc[0][2]], min: 1.5, max: 45, fov: 38 },
      foc, legend: legRows(0), stages: STG,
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
      G.scene.traverse(o => { if (o.geometry && !seen.has(o.geometry)) { seen.add(o.geometry); o.geometry.dispose(); } if (o.material) (Array.isArray(o.material) ? o.material : [o.material]).forEach(m => { if (seen.has(m)) return; seen.add(m); ["map", "bumpMap", "normalMap", "roughnessMap", "metalnessMap", "alphaMap"].forEach(k => { if (m[k] && !seen.has(m[k])) { seen.add(m[k]); m[k].dispose(); } }); m.dispose(); }); });
      (ctx.vnTrash || []).forEach(g => g.dispose());
      if (ctx.cell) ctx.cell.dispose();
      if (ctx.pan) { ctx.pan.c.remove(); ctx.pan.c.width = ctx.pan.c.height = 0; }
      if (G.scene.environment) { G.scene.environment.dispose(); G.scene.environment = null; if (G.ren) G.ren._env = null; }
      if (ctx.msg) ctx.msg.remove();
      if (ctx.credit) ctx.credit.remove();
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
