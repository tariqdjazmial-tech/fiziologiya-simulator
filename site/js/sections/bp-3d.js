/* ===== bp: 3D — измерване на артериалното налягане (метод на Коротков). САМО рендерира getState(); не смята физиология. =====
   Един 3D прозорец, плавен зуум „тяло → мишница (надлъжен разрез) → a. brachialis → тяло“ (както energy-3d/baro-3d).
     лявата ръка (подмрежа на MakeHuman CC0, m/patient.txt; без тяло и стол, подпряна на плот) с маншет (сфигмоманометър) на мишницата, анероиден
     манометър на стойка, слушалка в лакътната ямка → надлъжен разрез на мишницата (кожа, мазнина, мускул, раменна кост,
     a. brachialis, маншет отгоре) → сегмент на a. brachialis под маншета (стена със слоеве: ендотел, медия, адвентиция;
     лумен се отваря/затваря; еритроцити като двойновдлъбнати дискове; турбулентен джет; виолетови звукови вълни).
   За да е ясен всеки етап, налягането в маншета за ВИЗУАЛИЗАЦИЯТА се избира по етапа (помпане над систолно → при систолно →
   между S и D → под диастолно); отчетените SBPm/DBPm/PP/MAP и грешките идват от getState() за статистиките и маркерите.
   Мапване (spec.visual_map): Pcuff → стрелка на манометъра и притискане на маншета; Pceff → притискане на артерията;
     Part → пулсова вълна и пулсация; Ptm/openFrac → дял отворен лумен; korPh/toneAmp → виолетови звукови вълни и яркост;
     поток/турбуленция → скорост на еритроцитите и вихри след маншета; SBPm/DBPm/errS/errD → маркери на манометъра.
   SEC3D.bp.mount(wrap, getState) → stop: заменя wrap с поетапен изглед (stageViewer) на същото място. */
(function () {
  "use strict";
  const ID = "bp";
  const EN = {}, L = (bg, en) => { EN[bg] = en; if (en) (window.__EN = window.__EN || {})[bg] = en; return bg; };
  const TT = s => (typeof window.T === "function" ? window.T(s) : s);
  const isEN = () => window.PHYS_LANG === "en";
  const fx = (x, d) => { const s = (isFinite(x) ? +x : 0).toFixed(d); return isEN() ? s : s.replace(".", ","); };
  const sgn = (x, d) => (x > 0.0005 ? "+" : x < -0.0005 ? "−" : "") + fx(Math.abs(x), d);
  const LOW = () => (typeof LOWGPU !== "undefined" && !!LOWGPU) || (typeof navigator !== "undefined" && navigator.maxTouchPoints > 1);
  const isReal = () => !(typeof MK !== "undefined" && MK.real === false);
  const clamp = (x, a, b) => (x < a ? a : x > b ? b : x);
  const sstep = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
  const lin = (T, h) => new T.Color(h).convertSRGBToLinear();
  const RNG = seed => { let s = seed >>> 0; return () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296); };
  const hx = c => "#" + c.toString(16).padStart(6, "0");

  // ---------- цветове (3D_API.md; без зелено, жълто, златисто, кремаво) ----------
  const COL = {
    blood: 0xc8102e, bloodD: 0xb3262e, rbc: 0xe0505a, wall: 0xff8a65, skin: 0xff8a65, fat: 0xf4a98d,
    muscle: 0xa84a42, bone: 0xced4da, boneHi: 0xe4e8ec, cuff: 0x40454b, cuffHi: 0x6b7178, seam: 0x2b2f34,
    press: 0x1c7ed6, tone: 0x7950f2, gear: 0x9aa1a8, gearDk: 0x565b61, needle: 0x1d1d1f,
    endo: 0xd98f86, media: 0xc07a6e, adv: 0xa8655a, floor: 0x15171b, tube: 0x3a3e44
  };

  // ---------- текстове ----------
  const TX = {
    title: L("Измерване на артериалното налягане: метод на Коротков", "Blood pressure measurement: the Korotkoff method"),
    intro: L("Зуум от мишницата до a. brachialis под маншета и обратно. Модели: тяло MakeHuman (CC0); маншет, анероиден манометър, слушалка и разрезът са процедурни; еритроцитите са двойновдлъбнати дискове. Налягането за всеки етап е нагласено, за да се види фазата; отчетените стойности идват от модела.",
      "A zoom from the upper arm to the brachial artery under the cuff and back. Models: MakeHuman body (CC0); the cuff, aneroid manometer, stethoscope and the section are procedural; erythrocytes are biconcave discs. The cuff pressure per stage is set to show the phase; the read values come from the model."),
    introS: L("Опростен изглед: същите нива с матови материали, без отражения от среда.", "Simplified view: the same levels with matte materials, without environment reflections."),
    load: L("Зареждане на модела…", "Loading the model…")
  };
  // [bgT, enT, bgShort, enShort, bgBadge, enBadge, bgD, enD]
  const SD = [
    ["Мишница, маншет и a. brachialis", "Upper arm, cuff and brachial artery", "Подготовка", "Setup", "1", "1",
      "Пациентът седи, ръката е подпряна на плот на нивото на сърцето. Маншетът е на мишницата над <b>a. brachialis</b>, а слушалката — в лакътната ямка. Анероидният манометър показва налягането в маншета.",
      "The patient sits with the arm resting on a table at heart level. The cuff is on the upper arm over the <b>brachial artery</b>, the stethoscope in the cubital fossa. The aneroid manometer shows cuff pressure."],
    ["Помпане: артерията се затваря", "Inflation: the artery closes", "Помпане", "Inflate", "помпа", "pump",
      "Крушата помпа маншета над систолното. Трансмуралното налягане става отрицателно и <b>a. brachialis</b> се затваря през целия цикъл — няма кръвоток и няма тон.",
      "The bulb pumps the cuff above systolic. Transmural pressure turns negative and the <b>brachial artery</b> closes through the whole cycle — no flow, no sound."],
    ["Първи тон = систолно", "First tone = systolic", "Систолно", "Systolic", "I", "I",
      "Вентилът изпуска 2–3 mmHg/s. Щом налягането в маншета падне малко под <b>систолното</b>, на върха на пулса артерията се отваря за миг: турбулентна струя дава <b>първия тон</b> (фаза I) = систолно.",
      "The valve releases 2–3 mmHg/s. As cuff pressure drops just below <b>systolic</b>, the artery snaps open for an instant at the pulse peak: a turbulent jet makes the <b>first tone</b> (phase I) = systolic."],
    ["Между систолно и диастолно", "Between systolic and diastolic", "Тонове", "Tones", "II–IV", "II–IV",
      "Между систолното и диастолното артерията се отваря и затваря с всеки удар. Прекъснатата турбулентна струя дава тонове, които се усилват (фаза III) и после приглушават (фаза IV).",
      "Between systolic and diastolic the artery opens and closes with each beat. The intermittent turbulent jet makes tones that grow louder (phase III) then muffle (phase IV)."],
    ["Изчезване = диастолно", "Disappearance = diastolic", "Диастолно", "Diastolic", "V", "V",
      "Когато маншетът падне под <b>диастолното</b>, артерията остава отворена през целия цикъл. Потокът е ламинарен и тих — <b>тоновете изчезват</b> (фаза V) = диастолно при възрастни.",
      "When the cuff falls below <b>diastolic</b>, the artery stays open through the whole cycle. Flow becomes laminar and silent — the <b>tones disappear</b> (phase V) = diastolic in adults."],
    ["Грешки при измерването", "Measurement errors", "Грешки", "Errors", "±", "±",
      "Тесен маншет надценява, широк подценява; бързо изпускане подценява систолното; ръка под сърцето добавя ≈0,77 mmHg/cm. Разрезът показва ширината на маншета и ъгъла на ръката.",
      "A narrow cuff overestimates, a wide one underestimates; fast deflation lowers systolic; an arm below the heart adds ≈0.77 mmHg/cm. The section shows the cuff width and the arm angle."],
    ["Отчетен резултат", "The reading", "Резултат", "Result", "mmHg", "mmHg",
      "Отчиташ <b>систолно/диастолно</b> в mmHg. Пулсовото налягане = систолно − диастолно (≈40). Средното артериално = диастолно + пулсово/3 ≈ 93 mmHg при 120/80.",
      "You read <b>systolic/diastolic</b> in mmHg. Pulse pressure = systolic − diastolic (≈40). Mean arterial pressure = diastolic + pulse/3 ≈ 93 mmHg at 120/80."]
  ];
  const STG = SD.map((a, idx) => {
    const bt = a[0], et = a[1], bs = a[2], es = a[3], bb = a[4], eb = a[5], bd = a[6], ed = a[7], nn = idx + 1;
    L(bt, et); L(bs, es); L(bb, eb); L(bd, ed);
    EN["#. " + bt] = "#. " + et; EN[bb + ". " + bt] = eb + ". " + et; EN[bb + ". " + bs] = eb + ". " + es;
    EN["<span>" + bb + "</span>" + bs] = "<span>" + eb + "</span>" + es;
    // заглавието на етапа ползва поредния номер (а не badge), затова регистрираме и него
    EN[nn + ". " + bt] = nn + ". " + et; EN[nn + ". " + bs] = nn + ". " + es;
    EN["<span>" + nn + "</span>" + bs] = "<span>" + nn + "</span>" + es;
    return { t: bt, short: bs, badge: bb, d: bd };
  });
  const LVL = ["body", "arm", "arty", "arty", "arty", "arm", "body"];
  const DEPTH = { body: 0, arm: 1, arty: 2 };

  // ---------- легенда по етап (3–7 реда; само цветовете в кадъра) ----------
  const LR = {
    skin: [hx(COL.skin), L("ръка (кожа)", "arm (skin)"), "box"], skin2: [hx(COL.skin), L("кожа и мускул", "skin and muscle"), "box"],
    artP: [hx(COL.blood), L("артериална кръв", "arterial blood")], artA: [hx(COL.blood), L("a. brachialis", "brachial artery")],
    rbc: [hx(COL.rbc), L("еритроцити", "erythrocytes")], cuffB: [hx(COL.press), L("маншет и налягане", "cuff and pressure"), "box"],
    cuffBa: [hx(COL.press), L("маншет", "cuff"), "box"], press: [hx(COL.press), L("налягане на маншета", "cuff pressure")],
    toneT: [hx(COL.tone), L("тон на Коротков", "Korotkoff tone")], gear: [hx(COL.gear), L("манометър, слушалка", "manometer, stethoscope"), "box"],
    bone: [hx(COL.bone), L("раменна кост", "humerus"), "box"], wall: [hx(COL.wall), L("стена на артерията", "artery wall"), "box"]
  };
  Object.keys(LR).forEach(k => { const [c, l, sh] = LR[k], i = `<i class="${sh || "dot"}" style="background:${c}"></i>`; if (EN[l]) EN[i + l] = i + EN[l]; });
  const LEGS = [["artP", "cuffB", "gear", "skin"], ["skin2", "artA", "cuffBa", "bone"], ["artA", "rbc", "press", "toneT", "wall"],
    ["artA", "rbc", "press", "toneT", "wall"], ["artA", "rbc", "press", "wall"], ["skin2", "artA", "cuffBa", "bone"], ["artP", "press", "gear", "skin"]];
  const legRows = i => LEGS[i].map(k => LR[k]);

  // ---------- етикети (1–3 думи) ----------
  const LB = {
    cuff: L("маншет", "cuff"), art: L("a. brachialis", "brachial artery"), mano: L("манометър", "manometer"), steth: L("слушалка", "stethoscope"),
    closed: L("затворена артерия", "closed artery"), nosound: L("няма тон", "no sound"), cuffHi: L("маншет > систолно", "cuff > systolic"),
    syst: L("систолно", "systolic"), first: L("първи тон", "first tone"), opens: L("отваря се", "snaps open"),
    tones: L("тонове", "tones"), turb: L("турбуленция", "turbulence"), partial: L("частично отваряне", "partial opening"),
    dia: L("диастолно", "diastolic"), silence: L("тишина", "silence"), laminar: L("ламинарен поток", "laminar flow"),
    narrow: L("тесен маншет", "narrow cuff"), fast: L("бързо изпускане", "fast deflation"), hyd: L("хидростатика", "hydrostatics"),
    bone: L("раменна кост", "humerus"), sd: L("систолно/диастолно", "systolic/diastolic"), pp: L("пулсово", "pulse"), map: L("средно (MAP)", "mean (MAP)")
  };

  // ---------- макет (докато/ако моделът липсва) ----------
  const P0 = { Strue: 120, Dtrue: 80, HR: 70, rate: 2.5, cuffK: 1, armH: 0, kOpen: 18 };
  function mockDerived(p) {
    const strE = p.Strue + 0.77 * p.armH, dtrE = Math.min(p.Dtrue + 0.77 * p.armH, strE - 10);
    const SBPm = Math.round(strE / p.cuffK), DBPm = Math.round(dtrE / p.cuffK), PP = SBPm - DBPm;
    return { strE, dtrE, SBPm, DBPm, PP, MAPm: Math.round(DBPm + PP / 3), errS: SBPm - p.Strue, errD: DBPm - p.Dtrue, korPh: 5, openFrac: 1, Pceff: 0, Ptm: 10, Part: 85, toneAmp: 0, heard: 2, rising: 0, Pcuff: 0 };
  }
  function MOCK() {
    const t = (typeof performance !== "undefined" ? performance.now() : Date.now()) / 1000, p = Object.assign({}, P0);
    return Object.assign({ t }, mockDerived(p), { p });
  }

  // ---------- общи помощници (без заделяне на памет в кадъра) ----------
  let T_ = null; const _v = [], _q = [], _m = [];
  function tmp(T) { if (T_ === T) return; T_ = T; for (let k = 0; k < 6; k++) { _v[k] = new T.Vector3(); _q[k] = new T.Quaternion(); _m[k] = new T.Matrix4(); } _v.e = new T.Euler(); _v.s = new T.Vector3(); }
  function mkPath(T, pts, n) {
    let P = pts.map(p => (p.isVector3 ? p.clone() : new T.Vector3(p[0], p[1], p[2])));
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
  const sph = (T, r, x, y, z, s) => { const g = new T.SphereGeometry(r, s || 12, Math.max(6, ((s || 12) * 0.7) | 0)); g.translate(x || 0, y || 0, z || 0); return g; };
  function rbcGeo(T) { const pr = []; for (let j = 0; j <= 10; j++) { const r = j / 10, h = 0.5 * Math.sqrt(Math.max(0, 1 - r * r)) * (0.207 + 2.003 * r * r - 1.123 * r * r * r * r); pr.push(new T.Vector2(Math.max(0.001, r), h)); }
    for (let j = 10; j >= 0; j--) { const r = j / 10, h = 0.5 * Math.sqrt(Math.max(0, 1 - r * r)) * (0.207 + 2.003 * r * r - 1.123 * r * r * r * r); pr.push(new T.Vector2(Math.max(0.001, r), -h)); }
    const g = new T.LatheGeometry(pr, 14); g.computeVertexNormals(); return g; }
  function rrShape(T, w, h, r) { const s = new T.Shape(), x = -w / 2, y = -h / 2; s.moveTo(x + r, y); s.lineTo(x + w - r, y); s.quadraticCurveTo(x + w, y, x + w, y + r); s.lineTo(x + w, y + h - r); s.quadraticCurveTo(x + w, y + h, x + w - r, y + h); s.lineTo(x + r, y + h); s.quadraticCurveTo(x, y + h, x, y + h - r); s.lineTo(x, y + r); s.quadraticCurveTo(x, y, x + r, y); return s; }
  function physMat(T, hex, o, real) {
    o = o || {};
    if (!real) { const m = new T.MeshStandardMaterial(Object.assign({ color: lin(T, hex), roughness: 0.7, metalness: 0 }, o)); delete m.clearcoat; return m; }
    return new T.MeshPhysicalMaterial(Object.assign({ color: lin(T, hex), roughness: 0.55, metalness: 0, clearcoat: LOW() ? 0.3 : 0.55, clearcoatRoughness: 0.3, envMapIntensity: 0.8 }, o));
  }
  function pmat(T, hex, o) { return new T.MeshStandardMaterial(Object.assign({ color: lin(T, hex), roughness: 0.55, metalness: 0, emissive: lin(T, hex), emissiveIntensity: 0.12 }, o || {})); }
  function glowMat(T, hex, op) { return new T.MeshBasicMaterial({ color: lin(T, hex), transparent: true, opacity: op || 0.5, blending: T.AdditiveBlending, depthWrite: false, toneMapped: false }); }
  // тъкан с лек шум по позиция (да не е плоска), отделна програма заради вградените константи
  function noiseMat(T, hex, real, o, sc, amp) {
    const m = physMat(T, hex, o, real), k = (sc || 1).toFixed(3), a = (amp == null ? 0.12 : amp).toFixed(3);
    m.customProgramCacheKey = () => "nz" + k + "_" + a + "_" + ((o && o.side) || 0);
    m.onBeforeCompile = sh => {
      sh.vertexShader = sh.vertexShader.replace("#include <common>", "#include <common>\nvarying vec3 vP;").replace("#include <begin_vertex>", "#include <begin_vertex>\nvP=position;");
      sh.fragmentShader = sh.fragmentShader.replace("#include <common>", "#include <common>\nvarying vec3 vP;")
        .replace("#include <color_fragment>", "#include <color_fragment>\n{vec3 q=vP*" + k + ";float nz=0.6*sin(dot(q,vec3(1.9,1.1,-0.7)))+0.3*sin(dot(q,vec3(-0.6,2.3,1.4))*1.7)+0.2*sin(dot(q,vec3(1.3,-0.9,2.6))*2.9);diffuseColor.rgb*=1.0+" + a + "*nz;}");
    };
    return m;
  }
  function pool(T, par, geo, mat, max, ro) {
    const m = new T.InstancedMesh(geo, mat, Math.max(1, max)); m.count = 0; m.frustumCulled = false; m.instanceMatrix.setUsage(T.DynamicDrawUsage); if (ro != null) m.renderOrder = ro; par.add(m);
    return { m, k: 0, max: Math.max(1, max) };
  }
  function put(P, pos, s, q) { if (P.k >= P.max || s <= 0.0001) return; _v.s.set(s, s, s); _m[0].compose(pos, q || _q[5], _v.s); P.m.setMatrixAt(P.k++, _m[0]); }
  function endP(P) { P.m.count = P.k; P.m.instanceMatrix.needsUpdate = true; P.k = 0; }
  const ld = (ctx, T, url) => (typeof MK !== "undefined" && MK.loadMesh ? MK.loadMesh(T, url).then(g => (ctx.dead ? null : g.clone())) : Promise.reject(new Error("MK")));
  function scaleBar(T, len, label, size) { try { if (window.S1K && S1K.scale) return S1K.scale(T, len, label, { size: size || 0.4, th: len * 0.012 }); } catch (e) { /* без линийка */ } return null; }

  // пулсова вълна: бърз възход, връх, инцизура, спадане; връща 0 (диастола) … 1 (връх)
  function pulse(ph) {
    ph -= Math.floor(ph);
    if (ph < 0.12) return Math.sin(ph / 0.12 * 1.5708);
    if (ph < 0.34) { const x = (ph - 0.12) / 0.22; return 1 - 0.62 * x * x; }
    if (ph < 0.44) { const x = (ph - 0.34) / 0.10; return 0.38 + 0.12 * Math.sin(x * 3.1416); }
    const x = (ph - 0.44) / 0.56; return 0.38 * (1 - x) * (1 - 0.3 * x);
  }

  // стена на съд с дебелина: вътрешна/външна повърхност + лъчеви и крайни срезове (ъглов отвор отпред) — по baro-3d
  function wallGeo(T, r0, r1, x0, x1, a0, a1, nx, na) {
    const P = [], I = [], L0 = []; const cyl = (r, out) => { const b = P.length / 3; for (let i = 0; i <= nx; i++) for (let j = 0; j <= na; j++) { const x = x0 + (x1 - x0) * i / nx, a = a0 + (a1 - a0) * j / na; P.push(x, r * Math.cos(a), r * Math.sin(a)); L0.push(r === r0 ? 0 : 1); }
      for (let i = 0; i < nx; i++) for (let j = 0; j < na; j++) { const a = b + i * (na + 1) + j, c = a + na + 1; if (out) I.push(a, c, a + 1, a + 1, c, c + 1); else I.push(a, a + 1, c, a + 1, c + 1, c); } };
    cyl(r1, true); cyl(r0, false);
    const nr = 6, cut = (a, flip) => { const b = P.length / 3; for (let i = 0; i <= nx; i++) for (let k = 0; k <= nr; k++) { const x = x0 + (x1 - x0) * i / nx, r = r0 + (r1 - r0) * k / nr; P.push(x, r * Math.cos(a), r * Math.sin(a)); L0.push(k / nr); }
      for (let i = 0; i < nx; i++) for (let k = 0; k < nr; k++) { const p = b + i * (nr + 1) + k, c = p + nr + 1; if (flip) I.push(p, p + 1, c, p + 1, c + 1, c); else I.push(p, c, p + 1, p + 1, c, c + 1); } };
    cut(a0, false); cut(a1, true);
    const ring = (x, flip) => { const b = P.length / 3; for (let j = 0; j <= na; j++) for (let k = 0; k <= nr; k++) { const a = a0 + (a1 - a0) * j / na, r = r0 + (r1 - r0) * k / nr; P.push(x, r * Math.cos(a), r * Math.sin(a)); L0.push(k / nr); }
      for (let j = 0; j < na; j++) for (let k = 0; k < nr; k++) { const p = b + j * (nr + 1) + k, c = p + nr + 1; if (flip) I.push(p, c, p + 1, p + 1, c, c + 1); else I.push(p, p + 1, c, p + 1, c + 1, c); } };
    ring(x0, false); ring(x1, true);
    const g = new T.BufferGeometry(); g.setAttribute("position", new T.Float32BufferAttribute(P, 3)); g.setAttribute("lay", new T.Float32BufferAttribute(L0, 1)); g.setIndex(I); g.computeVertexNormals(); return g;
  }
  // материал на артерията: слоеве (ендотел|медия|адвентиция), вертикално притискане под маншета (uOpen) и пулсация (uPart)
  function artMat(T, real, U, cx) {
    const m = physMat(T, 0xffffff, { roughness: 0.52, clearcoat: real ? 0.4 : 0, clearcoatRoughness: 0.3, envMapIntensity: 0.6, side: T.DoubleSide }, real);
    m.customProgramCacheKey = () => "artm" + cx.toFixed(2);
    m.onBeforeCompile = sh => {
      Object.assign(sh.uniforms, U, { uE: { value: lin(T, COL.endo) }, uM: { value: lin(T, COL.media) }, uA: { value: lin(T, COL.adv) } });
      sh.vertexShader = sh.vertexShader.replace("#include <common>", "#include <common>\nattribute float lay;varying float vLay;varying vec3 vOP;uniform float uOpen;")
        .replace("#include <begin_vertex>", "#include <begin_vertex>\n{float pz=1.0-smoothstep(" + (cx * 0.68).toFixed(2) + "," + cx.toFixed(2) + ",abs(position.x));float sc=1.0-pz*(1.0-uOpen);transformed.y*=sc;transformed.z*=1.0+pz*(1.0-uOpen)*0.24;}vLay=lay;vOP=position;");
      sh.fragmentShader = sh.fragmentShader.replace("#include <common>", "#include <common>\nuniform vec3 uE,uM,uA;uniform float uPart;varying float vLay;varying vec3 vOP;")
        .replace("#include <color_fragment>", "#include <color_fragment>\n{float nz=0.9+0.1*sin(vOP.x*9.0+vOP.y*6.0)*sin(vOP.z*7.0-vOP.x*4.0);vec3 c=vLay<0.14?mix(uE,vec3(0.62,0.09,0.11),uPart*0.55):(vLay<0.80?uM:uA);diffuseColor.rgb=c*nz;}");
    };
    return m;
  }
  // обемна стрелка надолу (налягане на маншета)
  function arrowDown(T, mat) {
    const g = new T.Group(), sh = new T.Mesh(new T.CylinderGeometry(0.11, 0.11, 1, 10), mat), hd = new T.Mesh(new T.ConeGeometry(0.26, 0.42, 14), mat);
    sh.position.y = 0.72; hd.position.y = 0.21; hd.rotation.x = Math.PI; g.add(sh, hd); return g;
  }

  // =====================================================================================
  // НИВО 1: ТЯЛО (1 единица = 1 m × 3; седнала поза, лице към +z; лявата ръка на пациента е при x > 0)
  // =====================================================================================
  const BS = 3;
  function armOnly(T, g, path, D, s0, s1) {
    const P = g.attributes.position.array, n = P.length / 3, I = g.index ? g.index.array : null, nt = (I ? I.length : n) / 3, vi = k => (I ? I[k] : k);
    const cum = [0]; for (let k = 0; k + 1 < path.length; k++) cum.push(cum[k] + path[k].distanceTo(path[k + 1]));
    const w = new Float32Array(n), inn = new Uint8Array(n), canon = new Int32Array(n), map = new Map(), sm = x => (x <= 0 ? 0 : x >= 1 ? 1 : x * x * (3 - 2 * x));
    let seed = -1, sd = 1e9;
    for (let i = 0; i < n; i++) {
      const x = P[3 * i], y = P[3 * i + 1], z = P[3 * i + 2]; let bd = 1e9, bs = 0, bx = 0;
      for (let k = 0; k + 1 < path.length; k++) { const a = path[k], b = path[k + 1], ex = b.x - a.x, ey = b.y - a.y, ez = b.z - a.z, L2 = ex * ex + ey * ey + ez * ez, t = Math.max(0, Math.min(1, ((x - a.x) * ex + (y - a.y) * ey + (z - a.z) * ez) / L2)),
        dx = x - a.x - t * ex, dy = y - a.y - t * ey, dz = z - a.z - t * ez, d = dx * dx + dy * dy + dz * dz; if (d < bd) { bd = d; bs = cum[k] + t * (cum[k + 1] - cum[k]); bx = a.x + t * ex; } }
      bd = Math.sqrt(bd); inn[i] = bd < D && bs < s1 && !(bs > 0.45 && x < bx - 0.058) ? 1 : 0; w[i] = (1 - sm((bd - D * 0.8) / (D * 0.2))) * (1 - sm((bs - s0) / (s1 - s0))); if (bs > 0.45) w[i] *= 1 - sm((bx - x - 0.026) / 0.032);   /* мек ръб към гръдната стена */
      const key = Math.round(x * 2e4) + "," + Math.round(y * 2e4) + "," + Math.round(z * 2e4), c = map.get(key); if (c === undefined) { map.set(key, i); canon[i] = i; } else canon[i] = c;
      const q = path[0], ds = (x - q.x) * (x - q.x) + (y - q.y) * (y - q.y) + (z - q.z) * (z - q.z); if (ds < sd) { sd = ds; seed = i; }
    }
    const par = new Int32Array(n); for (let i = 0; i < n; i++) par[i] = i; const find = a => { while (par[a] !== a) { par[a] = par[par[a]]; a = par[a]; } return a; };
    for (let t = 0; t < nt; t++) { const a = vi(3 * t), b = vi(3 * t + 1), c = vi(3 * t + 2); if (inn[a] && inn[b] && inn[c]) { const ra = find(canon[a]); par[find(canon[b])] = ra; par[find(canon[c])] = ra; } }
    const root = find(canon[seed]), remap = new Int32Array(n).fill(-1), pos = [], nor = [], col = [], aw = [], idx = [], N = g.attributes.normal.array, C = g.attributes.color ? g.attributes.color.array : null, cs = C ? g.attributes.color.itemSize : 3;
    for (let t = 0; t < nt; t++) { const a = vi(3 * t), b = vi(3 * t + 1), c = vi(3 * t + 2); if (!(inn[a] && inn[b] && inn[c]) || find(canon[a]) !== root) continue;
      [a, b, c].forEach(v => { if (remap[v] < 0) { remap[v] = pos.length / 3; pos.push(P[3 * v], P[3 * v + 1], P[3 * v + 2]); nor.push(N[3 * v], N[3 * v + 1], N[3 * v + 2]); if (C) col.push(C[cs * v], C[cs * v + 1], C[cs * v + 2]); aw.push(w[v]); } idx.push(remap[v]); }); }
    const o = new T.BufferGeometry(); o.setAttribute("position", new T.Float32BufferAttribute(pos, 3)); o.setAttribute("normal", new T.Float32BufferAttribute(nor, 3)); if (C) o.setAttribute("color", new T.Float32BufferAttribute(col, 3));
    o.setAttribute("aArm", new T.Float32BufferAttribute(aw, 1)); o.setIndex(idx); o.computeBoundingSphere(); return o;
  }
  function buildBody(ctx, T, G) {
    const g = new T.Group(); g.name = "lvBody"; G.scene.add(g); ctx.LV.body = { g, base: 1 };
    const R = new T.Group(); R.scale.setScalar(BS); R.position.set(0, -0.19 * BS, -0.18 * BS); g.add(R); ctx.bR = R;
    ld(ctx, T, "m/patient.txt").then(geo => { if (geo) onBody(ctx, T, geo); }).catch(e => { if (!ctx.dead) console.warn("bp-3d: body", e && e.message); });
  }
  function onBody(ctx, T, g) {
    if (ctx.dead) return; const R = ctx.bR, real = ctx.real, V = (x, y, z) => new T.Vector3(x, y, z);
    g.computeVertexNormals(); const P = g.attributes.position.array, n = P.length / 3;
    // само лявата ръка (без тяло и стол): подмрежа по оста пръсти → китка → лакът → рамо; при рамото кожата избледнява
    let tip = V(0.225, 0.12, 0.44), tz = -9; for (let i = 0; i < n; i++) { const x = P[3 * i], y = P[3 * i + 1], z = P[3 * i + 2]; if (x > 0.17 && y > 0.05 && y < 0.3 && z > tz) { tz = z; tip.set(x, y, z); } }
    const path = [tip, V(tip.x + 0.008, tip.y + 0.03, tip.z - 0.05), V(0.25, 0.12, 0.33), V(0.25, 0.2, 0.24), V(0.245, 0.25, 0.12), V(0.235, 0.29, 0.025), V(0.228, 0.42, 0.0), V(0.19, 0.55, -0.01), V(0.08, 0.635, -0.035)];
    const ag = armOnly(T, g, path, 0.1, 0.72, 0.86);
    const sm = real ? new T.MeshPhysicalMaterial({ vertexColors: true, roughness: 0.58, clearcoat: ctx.low ? 0 : 0.14, clearcoatRoughness: 0.5, envMapIntensity: 0.5, transparent: true, depthWrite: true })
      : new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.82, envMapIntensity: 0.22, transparent: true, depthWrite: true });
    sm.color.setRGB(1, 0.9, 0.86);
    sm.onBeforeCompile = sh => {
      sh.vertexShader = sh.vertexShader.replace("#include <common>", "#include <common>\nattribute float aArm;varying float vArm;").replace("#include <begin_vertex>", "#include <begin_vertex>\nvArm=aArm;");
      sh.fragmentShader = sh.fragmentShader.replace("#include <common>", "#include <common>\nvarying float vArm;").replace("#include <dithering_fragment>", "#include <dithering_fragment>\ngl_FragColor.a*=vArm;"); };
    sm.customProgramCacheKey = () => "bpArm" + (real ? 1 : 0);
    const skin = new T.Mesh(ag, sm); skin.renderOrder = 3; R.add(skin); ctx.skin = skin;
    // плот, на който е подпряна ръката (мек графитен кръг); върху него стои и стойката на манометъра
    { let yb = 9; const pa = ag.attributes.position.array; for (let i = 0; i < pa.length; i += 3) if (pa[i + 2] > 0.1 && pa[i + 1] < yb) yb = pa[i + 1];
      ctx.floorY = yb - 0.004;
      const c = document.createElement("canvas"); c.width = c.height = 128; const x = c.getContext("2d"), gr = x.createRadialGradient(64, 64, 0, 64, 64, 64); gr.addColorStop(0, "#fff"); gr.addColorStop(0.55, "#aaa"); gr.addColorStop(1, "#000"); x.fillStyle = gr; x.fillRect(0, 0, 128, 128);
      const fl = new T.Mesh(new T.CircleGeometry(0.5, 48), new T.MeshStandardMaterial({ color: lin(T, 0x2f3338), roughness: 0.9, metalness: 0, transparent: true, alphaMap: new T.CanvasTexture(c), depthWrite: false }));
      fl.rotation.x = -Math.PI / 2; fl.position.set(0.32, ctx.floorY - 0.002, 0.2); fl.renderOrder = 0; R.add(fl); }
    // мишница на пациента (лява, x > 0): ос рамо → лакът (координати от calcium-3d, същ. модел и рамка)
    const S0 = V(0.262, 0.6, 0.0), E = V(0.267, 0.30, 0.07), ax = E.clone().sub(S0), aL = ax.length(); ax.normalize();
    // радиус на мишницата от повърхността на модела
    let sr = 0, sc = 0, q = V(0, 0, 0); for (let i = 0; i < n; i++) { const x = P[3 * i]; if (x < 0.2) continue; const y = P[3 * i + 1], z = P[3 * i + 2], tt = ((x - S0.x) * ax.x + (y - S0.y) * ax.y + (z - S0.z) * ax.z) / aL; if (tt < 0.28 || tt > 0.72) continue; q.copy(S0).addScaledVector(ax, tt * aL); const rd = Math.hypot(x - q.x, y - q.y, z - q.z); if (rd < 0.1) { sr += rd; sc++; } }
    const armR = sc > 8 ? sr / sc : 0.052;
    const mid = S0.clone().addScaledVector(ax, aL * 0.45), elbow = E.clone(); ctx.bArm = { S0, E, ax, mid, armR };
    // перпендикуляри за ориентация на апарата
    const up = Math.abs(ax.y) > 0.9 ? V(1, 0, 0) : V(0, 1, 0), side = up.clone().cross(ax).normalize(), fwd = ax.clone().cross(side).normalize();
    // ---- маншет (сфигмоманометър): широк платнен колан + шев + конектор ----
    const cuffR = armR * 1.26, cuffH = aL * 0.5, cm1 = noiseMat(T, COL.cuff, real, { roughness: 0.82, side: T.DoubleSide }, 60, 0.16);
    const cuff = new T.Group(); cuff.position.copy(mid); cuff.quaternion.setFromUnitVectors(V(0, 1, 0), ax); R.add(cuff); ctx.cuff = cuff; ctx.cuffBase = cuffR;
    const band = new T.Mesh(new T.CylinderGeometry(cuffR, cuffR, cuffH, 30, 1, true), cm1); band.renderOrder = 2; cuff.add(band);
    const band2 = new T.Mesh(new T.CylinderGeometry(cuffR * 1.005, cuffR * 1.005, cuffH * 0.5, 30, 1, true), physMat(T, COL.cuffHi, { roughness: 0.7, side: T.DoubleSide }, real)); cuff.add(band2);
    const seam = new T.Mesh(new T.TorusGeometry(cuffR * 1.004, cuffR * 0.07, 6, 30), physMat(T, COL.seam, { roughness: 0.6 }, real)); seam.rotation.x = Math.PI / 2; seam.position.y = cuffH * 0.28; cuff.add(seam);
    // конектори за двете тръби
    const conn = new T.Mesh(new T.CylinderGeometry(armR * 0.14, armR * 0.14, armR * 0.5, 10), physMat(T, COL.gearDk, { roughness: 0.5, metalness: 0.5 }, real)); conn.rotation.z = Math.PI / 2; conn.position.set(cuffR * 0.98, -cuffH * 0.1, 0); cuff.add(conn);
    // ---- тръба към крушата (помпа) ----
    const bulbPos = mid.clone().addScaledVector(fwd, 0.14).addScaledVector(ax, aL * 0.55).add(V(0, -0.02, 0));
    const connW = mid.clone().addScaledVector(side, cuffR * 1.05);
    const tubeMat = physMat(T, COL.tube, { roughness: 0.6 }, real);
    const tube1 = new T.Mesh(new T.TubeGeometry(new T.CatmullRomCurve3([connW, connW.clone().addScaledVector(fwd, 0.08), bulbPos.clone().add(V(0, 0.06, 0)), bulbPos]), 24, armR * 0.07, 6), tubeMat); tube1.renderOrder = 2; R.add(tube1);
    const bulb = new T.Mesh(merge(T, [sph(T, armR * 0.5, 0, 0, 0, 14), sph(T, armR * 0.33, 0, armR * 0.5, 0, 12)]), physMat(T, 0x2b2f34, { roughness: 0.55 }, real)); bulb.position.copy(bulbPos); R.add(bulb);
    // ---- анероиден манометър на стойка (+x от ръката) ----
    const gpos = S0.clone().addScaledVector(side, armR + 0.13).add(V(0, -0.02, 0.04)); gpos.x = Math.max(gpos.x, 0.42);
    ctx.gauge = buildGauge(ctx, T, real); ctx.gauge.g.position.copy(gpos); ctx.gauge.g.scale.setScalar(0.085); ctx.gauge.g.rotation.y = 0.55; R.add(ctx.gauge.g);
    const pole = new T.Mesh(new T.CylinderGeometry(0.009, 0.011, 1, 10), physMat(T, COL.gearDk, { roughness: 0.4, metalness: 0.7 }, real)); const ph = gpos.y - ctx.floorY - 0.06; pole.scale.y = Math.max(0.1, ph); pole.position.set(gpos.x + 0.01, ctx.floorY + ph / 2, gpos.z - 0.02); R.add(pole);
    const foot = new T.Mesh(new T.CylinderGeometry(0.05, 0.055, 0.012, 16), physMat(T, COL.gearDk, { roughness: 0.5, metalness: 0.6 }, real)); foot.position.set(gpos.x + 0.01, ctx.floorY + 0.006, gpos.z - 0.02); R.add(foot);
    const tube2 = new T.Mesh(new T.TubeGeometry(new T.CatmullRomCurve3([connW, connW.clone().addScaledVector(side, 0.04).add(V(0, 0.02, 0)), gpos.clone().add(V(-0.02, -0.05, 0.01)), gpos.clone().add(V(0, -0.07, 0))]), 24, armR * 0.06, 6), tubeMat); tube2.renderOrder = 2; R.add(tube2);
    // ---- слушалка в лакътната ямка ----
    const bellPos = elbow.clone().addScaledVector(fwd, armR * 0.85).add(V(0, 0.01, 0.015)); ctx.bellPos = bellPos.clone();
    const bell = new T.Group(); bell.position.copy(bellPos); bell.quaternion.setFromUnitVectors(V(0, 0, 1), fwd); R.add(bell);
    const disc = new T.Mesh(new T.CylinderGeometry(armR * 0.42, armR * 0.46, armR * 0.18, 20), physMat(T, COL.gear, { roughness: 0.3, metalness: 0.75 }, real)); disc.rotation.x = Math.PI / 2; bell.add(disc);
    const rim = new T.Mesh(new T.TorusGeometry(armR * 0.44, armR * 0.07, 6, 20), physMat(T, COL.gearDk, { roughness: 0.4, metalness: 0.6 }, real)); rim.position.z = armR * 0.08; bell.add(rim);
    const stub = new T.Mesh(new T.TubeGeometry(new T.CatmullRomCurve3([bellPos, bellPos.clone().addScaledVector(fwd, 0.05).add(V(0.02, 0.06, 0)), bellPos.clone().add(V(0.04, 0.18, 0.02))]), 16, armR * 0.07, 6), tubeMat); R.add(stub);
    // пулс при слушалката (червен) + звукови пръстени (виолетови)
    ctx.pulseDot = new T.Mesh(new T.SphereGeometry(1, 12, 10), glowMat(T, COL.blood, 0.5)); ctx.pulseDot.position.copy(bellPos); ctx.pulseDot.scale.setScalar(0.001); R.add(ctx.pulseDot);
    ctx.bodyRings = buildRings(T, R, bellPos.clone().addScaledVector(fwd, 0.02), 0.055, fwd);
    // налягане (сини стрелки) над маншета
    const pm = pmat(T, COL.press, { emissiveIntensity: 0.3 }); ctx.bPress = new T.Group();
    [-1, 0, 1].forEach(j => { const a = arrowDown(T, pm); a.scale.setScalar(armR * 0.5); a.position.copy(mid).addScaledVector(side, cuffR * 1.2).addScaledVector(ax, j * cuffH * 0.3); a.quaternion.setFromUnitVectors(V(0, 1, 0), side.clone().negate()); ctx.bPress.add(a); });
    R.add(ctx.bPress);
    ctx.bA = { cuff: mid.clone().addScaledVector(side, cuffR + 0.03).add(V(0, 0.03, 0)), art: elbow.clone().addScaledVector(ax, -0.04).addScaledVector(fwd, armR * 0.6), mano: gpos.clone().add(V(0.06, 0.08, 0)), steth: bellPos.clone().addScaledVector(fwd, 0.02).add(V(-0.04, -0.03, 0)) };
    if (window.__BP_DBG) { [[S0, 0xff0000], [mid, 0x00ffff], [E, 0x0000ff], [bellPos, 0xff00ff]].forEach(([p, c]) => { const d = new T.Mesh(new T.SphereGeometry(0.02, 10, 8), new T.MeshBasicMaterial({ color: c })); d.position.copy(p); d.renderOrder = 9; R.add(d); }); }
    if (ctx.msg) { ctx.msg.remove(); ctx.msg = null; }
  }
  // анероиден манометър: циферблат, рамка, стрелка, маркери за SBPm/DBPm
  function buildGauge(ctx, T, real) {
    const g = new T.Group();
    const face = new T.Mesh(new T.CircleGeometry(1, 48), physMat(T, 0xeef1f3, { roughness: 0.45 }, real)); g.add(face);
    const rim = new T.Mesh(new T.TorusGeometry(1.02, 0.1, 8, 48), physMat(T, COL.gearDk, { roughness: 0.4, metalness: 0.7 }, real)); g.add(rim);
    const back = new T.Mesh(new T.CylinderGeometry(1.04, 1.04, 0.12, 36), physMat(T, COL.gear, { roughness: 0.4, metalness: 0.6 }, real)); back.rotation.x = Math.PI / 2; back.position.z = -0.08; g.add(back);
    // тикове
    const tg = new T.Group(); const tm = physMat(T, COL.gearDk, { roughness: 0.6 }, real);
    for (let k = 0; k <= 12; k++) { const a = angFor(k * 25); const t = new T.Mesh(new T.BoxGeometry(0.03, k % 3 === 0 ? 0.18 : 0.1, 0.02), tm); t.position.set(Math.cos(a) * 0.82, Math.sin(a) * 0.82, 0.04); t.rotation.z = a - Math.PI / 2; tg.add(t); }
    g.add(tg);
    const hub = new T.Mesh(new T.CylinderGeometry(0.09, 0.09, 0.08, 14), tm); hub.rotation.x = Math.PI / 2; hub.position.z = 0.06; g.add(hub);
    const needle = new T.Mesh(new T.BoxGeometry(0.86, 0.035, 0.02), physMat(T, COL.needle, { roughness: 0.5 }, real)); needle.geometry.translate(0.33, 0, 0); needle.position.z = 0.05; g.add(needle);
    // маркери SBPm/DBPm (етап 7)
    const mkMk = hex => { const m = new T.Mesh(new T.BoxGeometry(0.26, 0.05, 0.02), pmat(T, hex, { emissiveIntensity: 0.4 })); m.geometry.translate(0.7, 0, 0); m.position.z = 0.055; m.visible = false; g.add(m); return m; };
    return { g, needle, mSys: mkMk(COL.blood), mDia: mkMk(COL.press) };
  }
  function angFor(p) { return Math.PI * 0.75 - clamp(p, 0, 300) / 300 * Math.PI * 1.5; }
  // пръстени-звукови вълни (виолетови), разширяват се; яркост ∝ toneEnv
  function buildRings(T, par, pos, baseR, normal) {
    const g = new T.Group(); g.position.copy(pos); if (normal) g.quaternion.setFromUnitVectors(new T.Vector3(0, 0, 1), normal); par.add(g);
    const N = LOW() ? 3 : 5, rings = []; const geo = new T.TorusGeometry(1, 0.06, 6, 28), mat = glowMat(T, COL.tone, 0.6);
    for (let k = 0; k < N; k++) { const m = new T.Mesh(geo, mat); m.renderOrder = 6; m.scale.setScalar(0.001); g.add(m); rings.push(m); }
    return { g, rings, geo, mat, baseR, N };
  }
  function updRings(R, env, t, speed) {
    for (let k = 0; k < R.N; k++) { const ph = (t * (speed || 0.9) + k / R.N) % 1, rad = R.baseR * (0.25 + ph * 1.35); R.rings[k].scale.set(rad, rad, rad * 0.6); R.rings[k].material = R.mat; }
    R.mat.opacity = clamp(env, 0, 1) * 0.75;
    R.g.visible = env > 0.02;
  }
  function updBody(ctx, S, D, dt, t, i) {
    const A = ctx.bArm; if (!A) return;
    // манометър
    const gg = ctx.gauge; gg.needle.rotation.z = angFor(D.Pc);
    const showMk = i === 6; gg.mSys.visible = showMk; gg.mDia.visible = showMk;
    if (showMk) { gg.mSys.rotation.z = angFor(S.SBPm); gg.mDia.rotation.z = angFor(S.DBPm); }
    // притискане на маншета ∝ Pcuff (лека пулсация на обема)
    const infl = clamp(D.Pc / 200, 0, 1); ctx.cuff.scale.set(1 + infl * 0.06, 1, 1 + infl * 0.06);
    // налягане (сини стрелки) видими при помпане/високо
    const pv = clamp((D.Pc - 40) / 160, 0, 1); ctx.bPress.visible = i === 1 || (i === 0 && pv > 0.3); ctx.bPress.children.forEach((a, j) => { a.scale.setScalar(A.armR * 0.5 * (0.6 + 0.6 * pv + 0.1 * Math.sin(t * 4 + j))); });
    // пулс при слушалката (червен) ∝ Part когато артерията пропуска
    const pf = D.of * D.part / 140; ctx.pulseDot.scale.setScalar(A.armR * (0.12 + 0.5 * clamp(pf, 0, 1)));
    ctx.pulseDot.material.opacity = 0.2 + 0.5 * clamp(D.of, 0, 1);
    updRings(ctx.bodyRings, D.tone, t, 0.9);
  }

  // =====================================================================================
  // НИВО 2: МИШНИЦА — НАДЛЪЖЕН РАЗРЕЗ (1 ед. ≈ 0,9 cm; кожа, мазнина, мускул, раменна кост, a. brachialis, маншет)
  // =====================================================================================
  const AW = 8, AH = 3.6, AD = 2.0, ACUT = 1.6; // дължина, височина, дебелина, полудължина на маншета
  function buildArm(ctx, T, G) {
    const g = new T.Group(); g.name = "lvArm"; G.scene.add(g); ctx.LV.arm = { g, base: 1 };
    const inner = new T.Group(); g.add(inner); ctx.armG = inner; const real = ctx.real, V = (x, y, z) => new T.Vector3(x, y, z);
    // слаб (надлъжен срез): закръглен правоъгълник, екструдиран назад; срезната равнина е z=0 (гледаме отпред)
    const slab = new T.Mesh(new T.ExtrudeGeometry(rrShape(T, AW, AH, 1.2), { depth: AD, bevelEnabled: true, bevelThickness: 0.18, bevelSize: 0.18, bevelSegments: 2, curveSegments: 10 }), armSlabMat(T, real));
    slab.geometry.translate(0, 0, -AD); slab.renderOrder = 0; inner.add(slab);
    // раменна кост (хумерус) — процедурна, долу, върху срезната равнина
    const boneMat = noiseMat(T, COL.bone, real, { roughness: 0.6, clearcoat: real ? 0.2 : 0 }, 3, 0.07);
    const bone = new T.Mesh(boneGeo(T, AW * 0.84, 0.6), boneMat); bone.position.set(0, -AH * 0.25, 0); bone.renderOrder = 1; inner.add(bone);
    // a. brachialis — тръба по x, горна трета; притиска се под маншета (uOpen)
    const aU = ctx.armAU = { uOpen: { value: 1 }, uPart: { value: 0 } };
    const aGeo = wallGeo(T, 0.5, 0.74, -AW * 0.46, AW * 0.5, 1.5, Math.PI * 2 + 0.3, ctx.low ? 36 : 56, ctx.low ? 22 : 34);
    const art = new T.Mesh(aGeo, artMat(T, real, aU, ACUT)); art.position.set(0, AH * 0.2, 0.1); art.renderOrder = 2; inner.add(art); ctx.armArt = art;
    // лумен-пълнеж (кръв), за да не е кух срезът
    const lum = new T.Mesh(new T.CylinderGeometry(0.46, 0.46, AW * 0.96, 18, 1, true), pmat(T, COL.bloodD, { emissiveIntensity: 0.2, side: T.DoubleSide })); lum.rotation.z = Math.PI / 2; lum.position.copy(art.position); lum.renderOrder = 1.5; ctx.armLum = lum; inner.add(lum);
    // маншет отгоре (сив платнен блок върху ръката), притиска надолу ∝ Pceff — не закрива срезната равнина
    const cuffMat = noiseMat(T, COL.cuff, real, { roughness: 0.84 }, 16, 0.14);
    const cuff = new T.Mesh(new T.BoxGeometry(ACUT * 2, AH * 0.42, AD * 1.05), cuffMat); cuff.position.set(0, AH * 0.5 + AH * 0.18, -AD * 0.38); cuff.renderOrder = 3; ctx.armCuff = cuff; inner.add(cuff);
    const cuffEdge = new T.Mesh(new T.BoxGeometry(ACUT * 2.04, AH * 0.1, AD * 1.08), physMat(T, COL.seam, { roughness: 0.6 }, real)); cuffEdge.position.set(0, AH * 0.5, -AD * 0.38); ctx.armCuffEdge = cuffEdge; inner.add(cuffEdge);
    // налягане (сини стрелки) над маншета
    const pm = pmat(T, COL.press, { emissiveIntensity: 0.3 }); ctx.armPress = new T.Group();
    [-1, 0, 1].forEach(j => { const a = arrowDown(T, pm); a.scale.setScalar(0.7); a.position.set(j * ACUT * 0.55, AH * 0.68, -AD * 0.1); ctx.armPress.add(a); }); inner.add(ctx.armPress);
    // слушалка в лакътната ямка (десен край = лакът)
    const bellMat = physMat(T, COL.gear, { roughness: 0.3, metalness: 0.7 }, real);
    const bell = new T.Mesh(new T.CylinderGeometry(0.58, 0.64, 0.28, 20), bellMat); bell.rotation.x = Math.PI / 2; bell.position.set(AW * 0.42, AH * 0.2, 0.42); bell.renderOrder = 3; inner.add(bell);
    const bRim = new T.Mesh(new T.TorusGeometry(0.6, 0.08, 6, 20), physMat(T, COL.gearDk, { roughness: 0.4, metalness: 0.6 }, real)); bRim.position.set(AW * 0.42, AH * 0.2, 0.56); inner.add(bRim);
    ctx.armRings = buildRings(T, inner, V(AW * 0.42, AH * 0.2, 0.7), 0.5, V(0, 0, 1));
    const sc = scaleBar(T, 1.6, "2 cm", 0.6); if (sc) { sc.position.set(-AW * 0.44, -AH * 0.48, 0.3); inner.add(sc); }
    ctx.aA = { cuff: V(0, AH * 0.62, -AD * 0.1), art: V(-AW * 0.3, AH * 0.2, 0.3), bone: V(AW * 0.28, -AH * 0.3, 0.2), steth: V(AW * 0.42, AH * 0.46, 0.4) };
  }
  function armSlabMat(T, real) {
    const m = physMat(T, 0xffffff, { roughness: 0.62, clearcoat: real ? 0.12 : 0, clearcoatRoughness: 0.5 }, real); m.customProgramCacheKey = () => "armslab";
    m.onBeforeCompile = sh => {
      sh.uniforms.uSkin = { value: lin(T, COL.skin) }; sh.uniforms.uFat = { value: lin(T, COL.fat) }; sh.uniforms.uMus = { value: lin(T, COL.muscle) }; sh.uniforms.uHH = { value: AH };
      sh.vertexShader = sh.vertexShader.replace("#include <common>", "#include <common>\nvarying vec3 vP;").replace("#include <begin_vertex>", "#include <begin_vertex>\nvP=position;");
      sh.fragmentShader = sh.fragmentShader.replace("#include <common>", "#include <common>\nvarying vec3 vP;uniform vec3 uSkin,uFat,uMus;uniform float uHH;")
        .replace("#include <color_fragment>", "#include <color_fragment>\n{float ty=vP.y/uHH+0.5;float e=min(ty,1.0-ty);vec3 c=e<0.07?uSkin:(e<0.15?mix(uSkin,uFat,smoothstep(0.07,0.15,e)):uMus);float st=0.86+0.14*sin(vP.x*2.2+2.0*sin(vP.y*1.3));float nz=0.92+0.08*sin(vP.x*8.0+vP.y*6.0)*sin(vP.z*5.0-vP.x*3.0);diffuseColor.rgb=c*st*nz;}");
    };
    return m;
  }
  function boneGeo(T, len, r) {
    const sh = new T.CylinderGeometry(r * 0.72, r * 0.72, len * 0.8, 18, 1); sh.rotateZ(Math.PI / 2);
    const e1 = new T.SphereGeometry(r, 16, 12); e1.scale(1.1, 1, 1); e1.translate(len * 0.4, 0, 0);
    const e2 = new T.SphereGeometry(r, 16, 12); e2.scale(1.1, 1, 1); e2.translate(-len * 0.4, 0, 0);
    return merge(T, [sh, e1, e2]);
  }
  function updArm(ctx, S, D, dt, t, i) {
    const of = D.of; ctx.armAU.uOpen.value = of; ctx.armAU.uPart.value = clamp((D.part - 60) / 70, 0, 1);
    // лумен-пълнеж също се сплесква под маншета (y ∝ of)
    ctx.armLum.scale.set(1, of < 1 ? 0.3 + 0.7 * of : 1, 1 + (1 - of) * 0.22);
    // маншет слиза ∝ Pceff
    const comp = clamp(D.Pceff / 200, 0, 1), dy = comp * AH * 0.14, y0 = AH * 0.5 + AH * 0.18;
    ctx.armCuff.position.y = y0 - dy; ctx.armCuffEdge.position.y = AH * 0.5 - dy;
    const pv = clamp((D.Pc - 40) / 160, 0, 1); ctx.armPress.visible = D.Pc > 50; ctx.armPress.children.forEach((a, j) => { a.scale.setScalar(0.7 * (0.7 + 0.5 * pv)); a.position.y = AH * 0.68 - dy + 0.14 * Math.sin(t * 4 + j); });
    // етап „грешки“: наклон на ръката (хидростатика) + ширина на маншета (cuffK)
    if (i === 5) { const p = S.p; ctx.armG.rotation.z = -clamp(p.armH / 40, -0.5, 1) * 0.4; const wsc = clamp(1 / p.cuffK, 0.74, 1.3); ctx.armCuff.scale.x = wsc; ctx.armCuffEdge.scale.x = wsc; ctx.armPress.scale.x = wsc; }
    else { ctx.armG.rotation.z = 0; ctx.armCuff.scale.x = 1; ctx.armCuffEdge.scale.x = 1; ctx.armPress.scale.x = 1; }
    updRings(ctx.armRings, D.tone, t, 1.0);
  }

  // =====================================================================================
  // НИВО 3: СЕГМЕНТ НА A. BRACHIALIS ПОД МАНШЕТА (1 ед. ≈ 0,7 mm; еритроцити, джет, турбуленция, тон)
  // =====================================================================================
  const YR0 = 1.4, YR1 = 2.0, YX = 4.5, YCUT = 1.7;
  function buildArty(ctx, T, G) {
    const g = new T.Group(); g.name = "lvArty"; G.scene.add(g); ctx.LV.arty = { g, base: 1 };
    const real = ctx.real, lo = ctx.low, V = (x, y, z) => new T.Vector3(x, y, z);
    const U = ctx.artU = { uOpen: { value: 1 }, uPart: { value: 0 } };
    const wall = new T.Mesh(wallGeo(T, YR0, YR1, -YX, YX, 1.5, Math.PI * 2 + 0.3, lo ? 48 : 80, lo ? 30 : 48), artMat(T, real, U, YCUT)); wall.renderOrder = 1; g.add(wall); ctx.artWall = wall;
    // еритроцити в лумена
    ctx.rbcPool = pool(T, g, rbcGeo(T), physMat(T, COL.rbc, { roughness: 0.5, clearcoat: real ? 0.3 : 0 }, real), Math.round((lo ? 46 : 90)), 2);
    const NR = ctx.rbcPool.max, R0 = RNG(31), RB = new Float32Array(NR * 4);
    for (let i = 0; i < NR; i++) { RB[4 * i] = R0(); RB[4 * i + 1] = Math.sqrt(R0()) * 0.9; RB[4 * i + 2] = R0() * 6.28; RB[4 * i + 3] = R0() * 6.28; }
    ctx.rbcData = RB; ctx.rbcAcc = 0;
    // маншет отгоре (притиска ∝ Pceff) — над артерията, не закрива отвора
    const cuff = new T.Mesh(new T.BoxGeometry(YCUT * 2, YR1 * 0.8, YR1 * 1.3), noiseMat(T, COL.cuff, real, { roughness: 0.84 }, 6, 0.12)); cuff.position.set(0, YR1 * 1.3, -YR1 * 0.3); cuff.renderOrder = 3; ctx.artCuff = cuff; g.add(cuff);
    const pm = pmat(T, COL.press, { emissiveIntensity: 0.3 }); ctx.artPress = new T.Group();
    [-1, 0, 1].forEach(j => { const a = arrowDown(T, pm); a.scale.setScalar(0.85); a.position.set(j * YCUT * 0.55, YR1 * 2.1, 0); ctx.artPress.add(a); }); g.add(ctx.artPress);
    // звукови вълни от слушалката (след маншета)
    ctx.artRings = buildRings(T, g, V(YCUT + 1.2, YR1 * 1.2, YR1 * 0.9), 1.3, V(0.1, 0.5, 1).normalize());
    const sc = scaleBar(T, 1.8, "2 mm", 0.7); if (sc) { sc.position.set(-YX + 0.8, -YR1 * 1.5, YR1 * 0.6); g.add(sc); }
    ctx.yA = {};
  }
  function updArty(ctx, S, D, dt, t, i) {
    const of = D.of; ctx.artU.uOpen.value = of; ctx.artU.uPart.value = clamp((D.part - 60) / 70, 0, 1);
    const comp = clamp(D.Pceff / 200, 0, 1); ctx.artCuff.position.y = YR1 * 1.42 - comp * YR1 * 0.45;
    const pv = clamp((D.Pc - 40) / 160, 0, 1); ctx.artPress.visible = D.Pc > 50; ctx.artPress.children.forEach((a, j) => { a.scale.setScalar(0.85 * (0.6 + 0.6 * pv)); a.position.y = YR1 * 2.1 + 0.25 * Math.sin(t * 4 + j); });
    // поток: скорост ∝ отвореност, джет при частично отваряне
    const jet = of > 0.05 && of < 0.6 ? 1.8 : 1; ctx.rbcAcc += dt * (0.1 + 0.12 * of) * jet;
    const P = ctx.rbcPool, RB = ctx.rbcData, v = _v[2], q = _q[1], e = _v.e, lum = YR0 * 0.84, cx = YCUT;
    const turbA = (1 - of) * Math.max(D.tone, of < 0.85 && of > 0.05 ? 0.4 : 0);
    for (let n0 = 0; n0 < P.max; n0++) { const u = (RB[4 * n0] + ctx.rbcAcc * (1.2 - 0.5 * RB[4 * n0 + 1])) % 1, x = -YX + 2 * YX * u, inC = Math.abs(x) < cx, rr = RB[4 * n0 + 1];
      if (inC && rr > Math.max(0.04, of)) continue; // блокирани при затворен лумен
      const rad = rr * lum * (inC ? of : 1), ang = RB[4 * n0 + 2]; let y = rad * Math.cos(ang), z = rad * Math.sin(ang);
      if (x > cx - 0.4 && x < cx + 4 && turbA > 0.02) { const w = turbA * 0.85 * sstep(cx + 4, cx - 0.4, x); y += w * Math.sin(x * 2.0 + t * 14 + n0); z += w * Math.cos(x * 1.7 + t * 12 + n0 * 1.3); }
      v.set(x, y, z); e.set(RB[4 * n0 + 3] + t * 0.6, ang, 0.3); q.setFromEuler(e); put(P, v, 0.36, q); }
    endP(P);
    updRings(ctx.artRings, Math.max(D.tone, D.toneS || 0), t, 1.1);
  }

  // ---------- камера по етапи [x, y, z, r, th, phi] ----------
  const FOC = [[0.92, 0.5, -0.05, 3.5, 0.62, 1.4], [0, 0.3, 0.2, 10.6, 0.68, 1.33], [0.2, 0.25, 0.25, 9.8, 0.82, 1.28],
    [0.2, 0.25, 0.25, 9.6, 0.82, 1.28], [0.2, 0.25, 0.25, 9.8, 0.82, 1.28], [0, 0.1, 0.2, 10.8, 0.9, 1.3], [0.95, 0.52, -0.1, 3.4, 0.66, 1.4]];
  const PH = [1.06, 1.34, 1.34, 1.34, 1.34, 1.34, 1.14];
  const narrow = () => typeof matchMedia === "function" && matchMedia("(max-width:700px)").matches;

  // ---------- изграждане ----------
  function build(G, T, ctx, H) {
    H.ctx = ctx; ctx.H = H; ctx.T = T; ctx.dead = false; ctx.real = isReal(); ctx.low = LOW(); tmp(T); ctx.LV = {}; ctx.si = -1; ctx.zt = 1; ctx.t = 0; ctx.beatPh = 0;
    if (ctx.real && typeof MK !== "undefined" && MK.env) { try { G.scene.environment = MK.env(T, G.ren); } catch (e) { /* без среда */ } }
    if (G.ren) G.ren.toneMappingExposure = ctx.real ? 1.0 : 1.1;
    const wrapEl = G.cv.parentElement, msg = document.createElement("div"); msg.style.cssText = "position:absolute;inset:0;display:flex;align-items:center;justify-content:center;color:var(--muted);pointer-events:none;z-index:1"; msg.textContent = TT(TX.load); wrapEl.appendChild(msg); ctx.msg = msg;
    buildBody(ctx, T, G); buildArm(ctx, T, G); buildArty(ctx, T, G);
    ctx.labP = []; for (let k = 0; k < 6; k++) ctx.labP.push(["", new T.Vector3()]); ctx.labOut = [];
    ctx.maxL = narrow() ? 4 : 5;
    ctx.V = { p: Object.assign({}, P0) };
    Object.keys(ctx.LV).forEach(k => { ctx.LV[k].g.visible = false; });
  }
  function readState(ctx) {
    let s = null, live = 1; try { s = ctx.H.get ? ctx.H.get() : null; } catch (e) { s = null; } if (!s || !isFinite(s.Part) && !isFinite(s.SBPm)) { s = MOCK(); live = 0; }
    const V = ctx.V, p = s.p || P0, f = (x, d) => (isFinite(x) ? +x : d), vp = V.p;
    vp.Strue = f(p.Strue, 120); vp.Dtrue = f(p.Dtrue, 80); vp.HR = f(p.HR, 70); vp.cuffK = f(p.cuffK, 1); vp.armH = f(p.armH, 0); vp.rate = f(p.rate, 2.5); vp.kOpen = f(p.kOpen, 18);
    const strE = V.p.Strue + 0.77 * V.p.armH, dtrE = Math.min(V.p.Dtrue + 0.77 * V.p.armH, strE - 10);
    V.strE = f(s.strE, strE); V.dtrE = f(s.dtrE, dtrE);
    V.SBPm = s && s.SBPm > 0 ? Math.round(s.SBPm) : Math.round(strE / V.p.cuffK);
    V.DBPm = s && s.DBPm > 0 ? Math.round(s.DBPm) : Math.round(dtrE / V.p.cuffK);
    V.PP = V.SBPm - V.DBPm; V.MAPm = Math.round(V.DBPm + V.PP / 3);
    V.errS = V.SBPm - V.p.Strue; V.errD = V.DBPm - V.p.Dtrue; V.korPh = f(s.korPh, 5);
    // живият манометър от модела (NaN, ако няма модел): общият план и „Резултат“ го следват
    V.livePc = live && isFinite(s.Pcuff) ? +s.Pcuff : NaN; V.livePart = live && isFinite(s.Part) ? +s.Part : NaN;
    return V;
  }
  function computeD(ctx, V, i, dt) {
    const p = V.p, Sr = p.Strue, Dr = p.Dtrue;
    ctx.beatPh = (ctx.beatPh + dt * clamp(p.HR, 40, 150) / 60) % 1;
    let part = Dr + (Sr - Dr) * pulse(ctx.beatPh);
    const hasL = isFinite(V.livePc) && isFinite(V.livePart), follow = hasL && (i === 0 || (i === 6 && V.livePc > 1));
    let Pc;
    if (i === 0) Pc = Sr + 20; else if (i === 1) Pc = Sr + 28; else if (i === 2) Pc = Sr - 3;
    else if (i === 3) Pc = Dr + 0.55 * (Sr - Dr); else if (i === 4) Pc = Math.max(8, Dr - 12); else if (i === 5) Pc = Dr + 0.5 * (Sr - Dr);
    else { ctx.pc7 = ctx.pc7 == null ? Sr + 20 : Math.max(0, ctx.pc7 - dt * 32); Pc = ctx.pc7; }
    if (follow) { Pc = V.livePc; part = V.livePart; if (i === 6) ctx.pc7 = 0; }   // след истинско измерване учебното изпускане не тръгва отново
    const Pceff = Pc * p.cuffK, ptm = part - Pceff, of = clamp(ptm / 18, 0, 1);
    if (ctx.prevOf == null) ctx.prevOf = of;
    if (ctx.prevOf < 0.05 && of >= 0.05) ctx.toneEnv = 1;
    ctx.prevOf = of; ctx.toneEnv = (ctx.toneEnv || 0) * Math.pow(0.0009, dt);
    const D = ctx.D || (ctx.D = {}); // без алокации в кадъра
    D.Pc = Pc; D.Pceff = Pceff; D.part = part; D.of = of; D.tone = ctx.toneEnv; D.toneS = i === 2 || i === 3 ? 0.34 : 0;
    return D;
  }
  function setLevel(ctx, i) {
    const lv = LVL[i], prev = ctx.si >= 0 ? LVL[ctx.si] : null;
    Object.keys(ctx.LV).forEach(k => { ctx.LV[k].g.visible = k === lv; });
    if (prev && prev !== lv) { const deeper = DEPTH[lv] > DEPTH[prev]; ctx.z0 = deeper ? 0.3 : 2.4; ctx.zt = 0; } else if (!prev) { ctx.zt = 1; }
    ctx.zF = ctx.zF || new ctx.T.Vector3(); const f = FOC[i]; ctx.zF.set(f[0], f[1], f[2]);
    ctx.prevOf = null; ctx.toneEnv = 0; ctx.pc7 = null;
    const el = ctx.G.cv.closest(".stage-card"), lg = el && el.querySelector(".legend");
    if (lg) lg.innerHTML = legRows(i).map(([c, l, sh]) => `<span><i class="${sh || "dot"}" style="background:${c}"></i>${TT(l)}</span>`).join("");
  }
  function label(ctx, txt, grp, local) { if (ctx.nl >= ctx.maxL || !local || !grp) return; const L0 = ctx.labP[ctx.nl++]; L0[0] = txt; L0[1].copy(local); grp.localToWorld(L0[1]); ctx.labOut.push(L0); }
  function update(ctx, i, u, dt) {
    if (!ctx.LV) return; const S = readState(ctx), t = (ctx.t += dt), D = computeD(ctx, S, i, dt);
    if (i !== ctx.si) { setLevel(ctx, i); ctx.si = i; }
    const lv = ctx.LV[LVL[i]];
    if (ctx.zt < 1) { ctx.zt = Math.min(1, ctx.zt + dt / 1.25); const e = 1 - Math.pow(1 - ctx.zt, 3), kz = ctx.z0 + (1 - ctx.z0) * e; lv.g.scale.setScalar(lv.base * kz); lv.g.position.copy(ctx.zF).multiplyScalar(1 - kz); }
    else { lv.g.scale.setScalar(lv.base); lv.g.position.set(0, 0, 0); }
    const L0 = LVL[i];
    if (L0 === "body") { if (ctx.bArm) updBody(ctx, S, D, dt, t, i); }
    else if (L0 === "arm") { if (ctx.armG) updArm(ctx, S, D, dt, t, i); }
    else { if (ctx.artWall) updArty(ctx, S, D, dt, t, i); }
    // етикети
    ctx.labOut.length = 0; ctx.nl = 0; if (ctx.zt < 0.92) return; lv.g.updateMatrixWorld(true);
    if ((i === 0 || i === 6) && ctx.bA) { const grp = ctx.bR, A = ctx.bA;
      if (i === 0) { label(ctx, TT(LB.cuff), grp, A.cuff); label(ctx, TT(LB.art), grp, A.art); label(ctx, TT(LB.mano), grp, A.mano); label(ctx, TT(LB.steth), grp, A.steth); }
      else { label(ctx, TT(LB.sd) + " " + S.SBPm + "/" + S.DBPm, grp, A.mano); label(ctx, TT(LB.pp) + " " + S.PP, grp, A.cuff); label(ctx, TT(LB.map) + " " + S.MAPm, grp, A.art); } }
    else if (L0 === "arm" && ctx.aA) { const grp = lv.g, A = ctx.aA;
      if (i === 5) { label(ctx, TT(LB.narrow), grp, A.cuff); label(ctx, TT(LB.fast), grp, A.steth); label(ctx, TT(LB.hyd), grp, A.art); }
      else { label(ctx, TT(LB.cuffHi), grp, A.cuff); label(ctx, TT(LB.closed), grp, A.art); label(ctx, TT(LB.nosound), grp, A.steth); label(ctx, TT(LB.bone), grp, A.bone); } }
    else if (L0 === "arty") { const grp = lv.g, V = ctx.T.Vector3, a = p => new ctx.T.Vector3(p[0], p[1], p[2]);
      if (i === 2) { label(ctx, TT(LB.syst), grp, a([0, YR1 * 1.9, 0])); label(ctx, TT(LB.first), grp, a([YCUT + 1.4, YR1 * 1.6, YR1 * 1.2])); label(ctx, TT(LB.opens), grp, a([0, -YR1 * 1.5, 0])); }
      else if (i === 3) { label(ctx, TT(LB.tones), grp, a([YCUT + 1.4, YR1 * 1.6, YR1 * 1.2])); label(ctx, TT(LB.turb), grp, a([YCUT + 2.6, 0, YR1 * 0.6])); label(ctx, TT(LB.partial), grp, a([-1, -YR1 * 1.5, 0])); }
      else { label(ctx, TT(LB.dia), grp, a([0, YR1 * 1.9, 0])); label(ctx, TT(LB.silence), grp, a([YCUT + 1.4, YR1 * 1.6, YR1 * 1.2])); label(ctx, TT(LB.laminar), grp, a([-YX + 3, -YR1 * 1.4, 0])); } }
  }
  function stats(ctx, i) {
    const V = ctx.V; if (!V || !V.p) return []; const mm = TT(L("mmHg", "mmHg"));
    if (i === 0) return [[TT(L("Маншет", "Cuff")), fx(ctx.D ? ctx.D.Pc : V.p.Strue + 20, 0) + " " + mm], [TT(L("Истинско С", "True S")), fx(V.strE, 0)], [TT(L("Истинско Д", "True D")), fx(V.dtrE, 0)]];
    if (i === 1) return [[TT(L("Маншет", "Cuff")), fx(ctx.D ? ctx.D.Pc : 150, 0) + " " + mm], [TT(L("Отваряне", "Opening")), "0 %"], [TT(L("Фаза", "Phase")), "—"]];
    if (i === 2) return [[TT(L("Маншет", "Cuff")), fx(ctx.D ? ctx.D.Pc : V.p.Strue, 0) + " " + mm], [TT(L("Фаза", "Phase")), "I"], [TT(L("Систолно", "Systolic")), V.SBPm + " " + mm]];
    if (i === 3) return [[TT(L("Маншет", "Cuff")), fx(ctx.D ? ctx.D.Pc : 100, 0) + " " + mm], [TT(L("Фаза", "Phase")), "II–IV"], [TT(L("Пулс", "Heart rate")), fx(V.p.HR, 0) + "/min"]];
    if (i === 4) return [[TT(L("Маншет", "Cuff")), fx(ctx.D ? ctx.D.Pc : V.p.Dtrue, 0) + " " + mm], [TT(L("Фаза", "Phase")), "V"], [TT(L("Диастолно", "Diastolic")), V.DBPm + " " + mm]];
    if (i === 5) return [[TT(L("Грешка С", "Error S")), sgn(V.errS, 0) + " " + mm], [TT(L("Грешка Д", "Error D")), sgn(V.errD, 0) + " " + mm], [TT(L("Маншет", "Cuff")), fx(V.p.cuffK, 2) + "×"]];
    return [[TT(L("Систолно", "Systolic")), V.SBPm + " " + mm], [TT(L("Диастолно", "Diastolic")), V.DBPm + " " + mm], [TT(L("Пулсово", "Pulse")), V.PP + " " + mm], [TT(L("MAP", "MAP")), V.MAPm + " " + mm]];
  }
  function mkCfg(H, id, h) {
    const nw = narrow();
    return {
      id, title: TX.title, intro: isReal() ? TX.intro : TX.introS, h: h || 460, dur: 7,
      cam: { r: FOC[0][3], th: FOC[0][4], phi: FOC[0][5], target: [FOC[0][0], FOC[0][1], FOC[0][2]], min: 1.5, max: 40, fov: 38 },
      foc: FOC.map((f, k) => (nw ? [f[0], f[1], f[2], f[3] * PH[k], f[4], f[5]] : f)),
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
