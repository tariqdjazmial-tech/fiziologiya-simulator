/* ===== senses: 3D — зрение, слух и равновесие. САМО рендерира getState(); не смята физиология. =====
   Един 3D прозорец, плавен зуум между нива, всяко в свой мащаб:
     глава (MakeHuman CC0, m/patient.txt — седнало → със стол; таблица на dist, говорител, очи, лабиринт — процедурно)
     → око в разрез (1 ед. = 1 mm: склера, хориоидея, ретина, роговица, ирис, леща, цилиарно тяло, зонули, очила; лъчи)
     → преден сегмент (същото око, по-близо) → ретина (1 ед. = 5 µm: пигментен епител, пръчици, колбички L/M/S, биполярни,
     ганглийни, фовея) → външен сегмент на пръчица (1 ед. = 1 nm: дискове, плазмена мембрана, родопсин gpcr_r, трансдуцин
     gpcr_ga/gb/gg — заместители; PDE6, GC, CNG — процедурни) → сферула (1 ед. = 50 nm: лента, везикули, ON-биполярна, хоризонтални)
     → вътрешно ухо (1 ед. = 0,5 mm: охлюв в разрез, развита базиларна мембрана с бягаща вълна, космена клетка, полукръгли канали, купула).
   Мапване (spec.visual_map): dz, def, blur → фокус и кръг на разсейване; A, cil → леща, цилиарен мускул, зонули; pup → зеница;
     Jeff, Bl → фотони, избелване; Rh, PDE → светене; cG → брой cGMP; Icng, opn, Ca → Na⁺/Ca²⁺ през CNG, GC; Vm → цвят на сферулата;
     glu, onB → глутамат, ON-биполярна; xBM → пик на вълната; drvK → K⁺; cup, vor, fVest → купула, нистагъм, импулси; p.G, Rx → очила.
   SEC3D.senses.mount(wrap, getState) → stop. */
(function () {
  "use strict";
  const ID = "senses";
  const EN = (window.__EN = window.__EN || {});
  const L = (bg, en) => { if (en) (window.__EN = window.__EN || {})[bg] = en; return bg; };
  const TT = s => (typeof window.T === "function" ? window.T(s) : s);
  const isEN = () => window.PHYS_LANG === "en";
  const fx = (x, d) => { const s = (isFinite(x) ? +x : 0).toFixed(d); return (isEN() ? s : s.replace(".", ",")).replace(/^-/, "−"); };
  const sgn = (x, d) => (x > 0.0005 ? "+" : "") + fx(x, d);
  const LOW = () => (typeof LOWGPU !== "undefined" && !!LOWGPU) || (typeof navigator !== "undefined" && navigator.maxTouchPoints > 1);
  const isReal = () => !(typeof MK !== "undefined" && MK.real === false);
  const clamp = (x, a, b) => (x < a ? a : x > b ? b : x);
  const sstep = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
  const lin = (T, h) => (typeof LIN === "function" ? LIN(T, h) : new T.Color(h).convertSRGBToLinear());
  const RNG = seed => { let s = seed >>> 0; return () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296); };
  const narrow = () => typeof matchMedia === "function" && matchMedia("(max-width:700px)").matches;
  const hx = c => "#" + c.toString(16).padStart(6, "0");
  const lg10 = x => Math.log10(Math.max(1e-9, x));

  // ---------- цветове (без зелено, жълто, златисто, кремаво, бяло) ----------
  const COL = { cornea: 0xa5d8ff, lens: 0xd0ebff, iris: 0x7a4b35, retina: 0xc0393b, choroid: 0x5a1e24, sclera: 0xb7a3a9, light: 0xd0bfff, focus: 0xe64980,
    cil: 0x8c2f39, zon: 0xb6a8c6, rod: 0x5e3c66, coneL: 0xe03131, coneM: 0xf783ac, coneS: 0x4dabf7, bip: 0x4a6fa5, gang: 0xadb5bd, rpe: 0x4a2c2a,
    rho: 0x9c36b5, gt: 0xe64980, pde: 0x3b5bdb, cgmp: 0xff8787, na: 0xf76707, ca: 0x74c0fc, mem: 0xff8a65, ribbon: 0xe64980, glu: 0x4c6ef5,
    hor: 0x868e96, bone: 0x8f8088, bm: 0xe64980, peak: 0xe03131, hair: 0xf783ac, k: 0x7950f2, cup: 0xa5d8ff, imp: 0x1c7ed6, ear: 0xe64980, snd: 0x1c7ed6, body: 0xb9838a };

  // ---------- текстове ----------
  const TX = {
    title: L("Зрение, слух и равновесие: от фотона и звука до сигнала", "Vision, hearing and balance: from photon and sound to signal"),
    intro: L("Зуум от главата до окото, ретината, диска на пръчицата и синапса ѝ, после до вътрешното ухо. Тяло MakeHuman (CC0). Родопсинът и трансдуцинът са заместители: GPCR и хетеротример G от PDB (gpcr_r, gpcr_ga/gb/gg), а не истинските 1F88/1GOT; PDE6, гуанилатциклазата и CNG каналът са схематични. Окото, ретината и лабиринтът са процедурни, в истински мащаб; ширината на базиларната мембрана е ×3, а вълната и импулсите са забавени.",
      "A zoom from the head to the eye, the retina, a rod disc and its synapse, then to the inner ear. MakeHuman body (CC0). Rhodopsin and transducin are stand-ins: a GPCR and a G heterotrimer from the PDB (gpcr_r, gpcr_ga/gb/gg), not the true 1F88/1GOT; PDE6, guanylate cyclase and the CNG channel are schematic. The eye, retina and labyrinth are procedural, at true scale; basilar membrane width is ×3, and the wave and impulses are slowed down."),
    introS: L("Опростен изглед: същите нива със схематични белтъци (без PDB), без отражения от среда.", "Simplified view: the same levels with schematic proteins (no PDB), without environment reflections."),
    load: L("Зареждане на модела…", "Loading the model…")
  };
  const SD = [
    ["Око и ухо: две сетива на главата", "Eye and ear: two senses in the head", "Общ план", "Overview", "1", "1", "Окото превръща фотоните, а ухото — звука и ускорението в сигнал за мозъка. И в двете <b>специализирана клетка</b> променя отделянето на глутамат: пръчица или колбичка в ретината, космена клетка във вътрешното ухо. Предметът е на 6 m, затова лъчите стигат почти успоредни.", "The eye turns photons, and the ear turns sound and acceleration, into a signal for the brain. In both, a <b>specialised cell</b> changes its glutamate release: a rod or cone in the retina, a hair cell in the inner ear. The object is 6 m away, so its rays arrive almost parallel."],
    ["Пречупване: роговица 43 D + леща 16 D", "Refraction: cornea 43 D + lens 16 D", "Пречупване", "Refraction", "59 D", "59 D", "Най-силно пречупва <b>роговицата</b> (≈43 D, на границата с въздуха); <b>лещата</b> добавя ≈16 D. Око от 24 mm иска 59 D. При 25,2 mm е <b>миопия</b> −3 D: фокусът е 1,1 mm пред ретината. Очила −3 D го връщат върху нея; при късо око (+3 D) трябва плюс леща.", "The <b>cornea</b> bends light the most (≈43 D, at the air boundary); the <b>lens</b> adds ≈16 D. A 24 mm eye needs 59 D. At 25.2 mm it is <b>myopic</b>, −3 D: the focus lies 1.1 mm in front of the retina. −3 D glasses put it back; a short eye (+3 D) needs a plus lens."],
    ["Акомодация, зеница и пресбиопия", "Accommodation, pupil and presbyopia", "Акомодация", "Accommodation", "+A D", "+A D", "За близо <b>цилиарният мускул</b> (парасимпатикус) се съкращава, зонулните влакна се отпускат и лещата изпъква: +3 D за 33 cm. На 20 г. резервът е 10 D (близка точка 10 cm), на 60 г. ≈0 — <b>пресбиопия</b>, нужни са +3 D. Тясната зеница удължава дълбочината на рязкост.", "For near vision the <b>ciliary muscle</b> (parasympathetic) contracts, the zonular fibres slacken and the lens bulges: +3 D for 33 cm. At 20 the reserve is 10 D (near point 10 cm); at 60 it is ≈0 — <b>presbyopia</b>, +3 D is needed. A narrow pupil extends the depth of focus."],
    ["Ретина: светлината минава през слоевете", "Retina: light crosses the layers", "Ретина", "Retina", "3 неврона", "3 neurons", "Светлината минава през ганглийните и биполярните клетки, докато стигне <b>фоторецепторите</b> до пигментния епител. <b>Пръчиците</b> (≈100 млн.) работят на здрач, без цвят. <b>Колбичките</b> (≈3 млн.) дават цвят и острота; във <b>фовеята</b> има само колбички.", "Light passes through the ganglion and bipolar cells before reaching the <b>photoreceptors</b> next to the pigment epithelium. <b>Rods</b> (≈100 million) work in dim light, without colour. <b>Cones</b> (≈3 million) give colour and acuity; the <b>fovea</b> has cones only."],
    ["Пръчица: фотон → трансдуцин → cGMP ↓", "Rod: photon → transducin → cGMP ↓", "Каскада", "Cascade", "cGMP ↓", "cGMP ↓", "Фотонът изправя 11-цис-ретинала и <b>родопсинът</b> активира десетки <b>трансдуцини</b>; те включват <b>PDE</b>, която разгражда cGMP. На тъмно 4 µM cGMP държат CNG каналите отворени: Na⁺ и Ca²⁺ влизат (−35 pA). Спадът на Ca²⁺ ускорява гуанилатциклазата — адаптация.", "A photon straightens 11-cis-retinal and <b>rhodopsin</b> activates dozens of <b>transducins</b>; they switch on <b>PDE</b>, which breaks down cGMP. In the dark, 4 µM cGMP keeps CNG channels open: Na⁺ and Ca²⁺ enter (−35 pA). Falling Ca²⁺ speeds guanylate cyclase — adaptation."],
    ["Хиперполяризация: по-малко глутамат", "Hyperpolarisation: less glutamate", "Синапс", "Synapse", "−70 mV", "−70 mV", "Каналите се затварят и пръчицата се <b>хиперполяризира</b> от −40 към −70 mV — светлината не възбужда, а „заглушава“ рецептора. В терминала Ca²⁺ каналите се затварят и <b>глутаматът</b> пада от 100 % до ≈1 %. ON-биполярната клетка (mGluR6) се деполяризира.", "The channels close and the rod <b>hyperpolarises</b> from −40 to −70 mV — light does not excite the receptor, it “silences” it. In the terminal Ca²⁺ channels close and <b>glutamate</b> falls from 100 % to ≈1 %. The ON bipolar cell (mGluR6) depolarises."],
    ["Ухо: тонотопия, K⁺ и равновесие", "Ear: tonotopy, K⁺ and balance", "Ухо", "Ear", "Hz → mm", "Hz → mm", "Всяка честота люлее <b>базиларната мембрана</b> най-силно на свое място: 20 kHz при основата, 1 kHz на 21 mm, ниските — при върха. Огънатите стереоцилии отварят канали и <b>K⁺</b> от ендолимфата (+80 mV) влиза. Същите клетки в <b>полукръглите канали</b> отчитат въртенето.", "Each frequency shakes the <b>basilar membrane</b> most at its own place: 20 kHz at the base, 1 kHz at 21 mm, low tones at the apex. Bent stereocilia open channels and <b>K⁺</b> from the endolymph (+80 mV) flows in. The same cells in the <b>semicircular canals</b> sense rotation."]
  ];
  const STG = SD.map((a, k) => { const n = k + 1; L(a[0], a[1]); L(a[2], a[3]); L(a[4], a[5]); L(a[6], a[7]); EN["#. " + a[0]] = "#. " + a[1]; EN[n + ". " + a[0]] = n + ". " + a[1]; EN[n + ". " + a[2]] = n + ". " + a[3]; EN["<span>" + n + "</span>" + a[2]] = "<span>" + n + "</span>" + a[3]; return { t: a[0], short: a[2], badge: a[4], d: a[6] }; });
  const LVL = ["head", "eye", "eye", "ret", "rod", "syn", "ear"];
  const DEPTH = { head: 0, eye: 1, ret: 2, rod: 3, syn: 2.5, ear: 1 };

  // ---------- легенда по етап (3–7 реда; само цветовете в кадъра) ----------
  const GRAD = "linear-gradient(90deg,#7f8fc9,#c98a84 50%,#e03131)", CONES = "linear-gradient(90deg,#e03131,#f783ac 50%,#4dabf7)";
  const LIPC = window.S1K && S1K.C ? hx(S1K.C.head[0]) : hx(COL.mem);
  const LR = {
    body: [hx(COL.body), L("тяло", "body"), "box"], eyeH: [hx(COL.sclera), L("око", "eye"), "box"], ear: [hx(COL.ear), L("вътрешно ухо", "inner ear"), "box"],
    light: [hx(COL.light), L("светлина", "light")], snd: [hx(COL.snd), L("звук (вълнови фронтове)", "sound (wave fronts)")],
    cornea: [hx(COL.cornea), L("роговица, очила", "cornea, glasses"), "box"], lens: [hx(COL.lens), L("леща", "lens"), "box"], iris: [hx(COL.iris), L("ирис", "iris"), "box"],
    sclera: [hx(COL.sclera), L("склера", "sclera"), "box"], retina: [hx(COL.retina), L("ретина, хориоидея", "retina, choroid"), "box"],
    rays: [hx(COL.light), L("лъчи", "rays")], focus: [hx(COL.focus), L("фокус, кръг на разсейване", "focus, blur circle")],
    cil: [hx(COL.cil), L("цилиарен мускул", "ciliary muscle"), "box"], zon: [hx(COL.zon), L("зонулни влакна", "zonular fibres"), "box"], corn1: [hx(COL.cornea), L("роговица", "cornea"), "box"],
    rod: [hx(COL.rod), L("пръчица", "rod"), "box"], cones: [CONES, L("колбички L / M / S", "cones L / M / S"), "box"], bip: [hx(COL.bip), L("биполярна клетка", "bipolar cell"), "box"],
    gang: [hx(COL.gang), L("ганглийна клетка", "ganglion cell"), "box"], rpe: [hx(COL.rpe), L("пигментен епител", "pigment epithelium"), "box"],
    mem: [LIPC, L("мембрана на диска", "disc membrane"), "box"], rho: [hx(COL.rho), L("родопсин", "rhodopsin"), "box"], gt: [hx(COL.gt), L("трансдуцин", "transducin"), "box"],
    pde: [hx(COL.pde), "PDE / GC", "box"], cgmp: [hx(COL.cgmp), "cGMP"], na: [hx(COL.na), L("Na⁺ / CNG канал", "Na⁺ / CNG channel")], ca: [hx(COL.ca), "Ca²⁺"],
    vm: [GRAD, L("пръчица: цвят = Vm", "rod: colour = Vm"), "box"], ribbon: [hx(COL.ribbon), L("лента", "ribbon"), "box"], glu: [hx(COL.glu), L("глутамат (везикули)", "glutamate (vesicles)")],
    onb: [hx(COL.bip), L("ON-биполярна", "ON bipolar"), "box"], hor: [hx(COL.hor), L("хоризонтална клетка", "horizontal cell"), "box"], opl: ["#4a3c4a", L("външен плексиформен слой", "outer plexiform layer"), "box"],
    bone: [hx(COL.bone), L("костен лабиринт", "bony labyrinth"), "box"], bm: [hx(COL.bm), L("базиларна мембрана", "basilar membrane"), "box"], peak: [hx(COL.peak), L("пик на вълната", "wave peak")],
    hair: [hx(COL.hair), L("космена клетка", "hair cell"), "box"], k: [hx(COL.k), "K⁺"], cup: [hx(COL.cup), L("купула", "cupula"), "box"], imp: [hx(COL.imp), L("импулси (вестибуларен нерв)", "impulses (vestibular nerve)")]
  };
  Object.keys(LR).forEach(k => { const [c, l, sh] = LR[k], i = `<i class="${sh || "dot"}" style="background:${c}"></i>`; if (EN[l]) EN[i + l] = i + EN[l]; });
  const LEGS = [["body", "eyeH", "ear", "light", "snd"], ["cornea", "lens", "iris", "sclera", "retina", "rays", "focus"], ["cil", "zon", "lens", "iris", "corn1", "rays"],
    ["light", "rod", "cones", "bip", "gang", "rpe"], ["mem", "rho", "gt", "pde", "cgmp", "na", "ca"], ["vm", "ribbon", "glu", "ca", "onb", "hor", "opl"], ["bone", "bm", "peak", "hair", "k", "cup", "imp"]];
  const legRows = i => LEGS[i].map(k => LR[k]);
  const LB = {
    eye: L("око", "eye"), obj: L("предмет", "object"), ear: L("вътрешно ухо", "inner ear"), snd: L("звук", "sound"),
    cornea: L("роговица", "cornea"), lens: L("леща", "lens"), retina: L("ретина", "retina"), focus: L("фокус", "focus"), glasses: L("очила", "glasses"),
    cil: L("цилиарен мускул", "ciliary muscle"), zon: L("зонулни влакна", "zonular fibres"), pupil: L("зеница", "pupil"),
    gang: L("ганглийна клетка", "ganglion cell"), bip: L("биполярна клетка", "bipolar cell"), rod: L("пръчица", "rod"), cones: L("колбички", "cones"),
    rho: L("родопсин", "rhodopsin"), gt: L("трансдуцин", "transducin"), cng: L("CNG канал", "CNG channel"),
    glu: L("глутамат", "glutamate"), onb: L("ON-биполярна", "ON bipolar"), ribbon: L("лента", "ribbon"),
    coch: L("охлюв", "cochlea"), bm: L("базиларна мембрана", "basilar membrane"), scc: L("полукръгли канали", "semicircular canals"), hair: L("космена клетка", "hair cell")
  };

  // ---------- макет (докато моделът липсва): пуска референтния модел, ако е зареден; иначе стойностите от spec (еметропия, здрач) ----------
  const P0 = { dist: 6, AL: 24, age: 20, G: 0, lgI: 2, fHz: 1000, rot: 0, Pc: 43, EP: 80 };
  const S0 = { A: 0.167, pup: 5.55, Rh: 8.0, PDE: 320, cG: 3.25, Ca: 276, Bl: 0.04, tad: 0, cup: 0, Amax: 10, Pl: 16.17, Peye: 59.17, Preq: 59, Rx: 0, def: 0, dz: 0, blur: 0,
    dof: 0.36, farP: 999, nearP: 0.1, cil: 1.7, Jeff: 100, Icng: -23.5, Vm: -49.8, opn: 0.43, glu: 37.8, onB: 62.2, sens: 29.5, xBM: 21.0, drvK: 150, vor: 0, fVest: 90 };
  function MOCK(ctx) {
    const now = (typeof performance !== "undefined" ? performance.now() : Date.now()) / 1000, M = window.__M && window.__M[ID], st = (ctx && ctx.mk) || (MOCK._s = MOCK._s || {});
    if (M && M.params0 && M.init && M.step && M.derived) {
      if (!st.s) { st.p = M.params0(); st.s = M.init(st.p); st.t = now; }
      M.step(st.s, st.p, clamp(now - st.t, 0, 0.1)); st.t = now;
      return Object.assign({}, st.s, M.derived(st.s, st.p), { p: st.p, t: now });
    }
    return Object.assign({}, S0, { p: Object.assign({}, P0), t: now });
  }

  // ---------- общи помощници (без заделяне на памет в кадъра) ----------
  let T_ = null; const _v = [], _q = [], _m = [];
  function tmp(T) { if (T_ === T) return; T_ = T; for (let k = 0; k < 12; k++) { _v[k] = new T.Vector3(); _q[k] = new T.Quaternion(); _m[k] = new T.Matrix4(); } _v.e = new T.Euler(); _v.s = new T.Vector3(); _v.c = new T.Color(); _v.c2 = new T.Color(); }
  const V3 = (T, p) => (p.isVector3 ? p.clone() : new T.Vector3(p[0], p[1], p[2]));
  function merge(T, list) {
    let n = 0; const gs = list.map(g => { const q = g.index ? g.toNonIndexed() : g; if (!q.attributes.normal) q.computeVertexNormals(); n += q.attributes.position.count; return q; });
    const P = new Float32Array(n * 3), N = new Float32Array(n * 3); let o = 0;
    gs.forEach((q, i) => { P.set(q.attributes.position.array, o * 3); N.set(q.attributes.normal.array, o * 3); o += q.attributes.position.count; if (q !== list[i]) q.dispose(); list[i].dispose(); });
    const g = new T.BufferGeometry(); g.setAttribute("position", new T.BufferAttribute(P, 3)); g.setAttribute("normal", new T.BufferAttribute(N, 3)); return g;
  }
  const sph = (T, r, x, y, z, s) => { const g = new T.SphereGeometry(r, s || 10, Math.max(6, ((s || 10) * 0.7) | 0)); g.translate(x || 0, y || 0, z || 0); return g; };
  const tube = (T, pts, r, segs, rs) => new T.TubeGeometry(new T.CatmullRomCurve3(pts.map(p => V3(T, p)), false, "centripetal"), segs || 40, r, rs || 8, false);
  const cyl = (T, a, b, r0, r1, s) => { const A = V3(T, a), B = V3(T, b), d = B.clone().sub(A), g = new T.CylinderGeometry(r1 == null ? r0 : r1, r0, d.length(), s || 8, 1, false); g.translate(0, d.length() / 2, 0); g.applyMatrix4(new T.Matrix4().makeRotationFromQuaternion(new T.Quaternion().setFromUnitVectors(new T.Vector3(0, 1, 0), d.normalize()))); g.translate(A.x, A.y, A.z); return g; };
  function lumpy(T, r, x, y, z, seed, sx, sy, sz, amp, seg) {
    const lo = LOW(), g = new T.SphereGeometry(1, seg || (lo ? 16 : 22), Math.max(8, ((seg || (lo ? 16 : 22)) * 0.7) | 0)), p = g.attributes.position, f = 2.3, ph = seed * 1.7, a = amp == null ? 0.1 : amp;
    for (let i = 0; i < p.count; i++) { const X = p.getX(i), Y = p.getY(i), Z = p.getZ(i), d = 1 + a * (Math.sin(X * f + ph) * Math.cos(Y * f * 1.3 - Z * f) + 0.6 * Math.sin(Y * f * 2.3 + Z * f * 1.9 + ph) + 0.4 * Math.cos(X * f * 3.1 - Y * f * 2.7 + Z * f * 3.7 + ph));
      p.setXYZ(i, X * d * r * (sx || 1) + x, Y * d * r * (sy || 1) + y, Z * d * r * (sz || 1) + z); }
    g.computeVertexNormals(); return g;
  }
  function glowMat(T, hex, op) { return new T.MeshBasicMaterial({ color: lin(T, hex), transparent: true, opacity: op || 0.5, blending: T.AdditiveBlending, depthWrite: false, toneMapped: false }); }
  function pool(T, par, geo, mat, max, ro) {
    const m = new T.InstancedMesh(geo, mat, Math.max(1, max)); m.count = 0; m.frustumCulled = false; m.instanceMatrix.setUsage(T.DynamicDrawUsage); if (ro != null) m.renderOrder = ro; par.add(m);
    return { m, k: 0, max: Math.max(1, max) };
  }
  function put(P, pos, s, q, sy) { if (P.k >= P.max || s <= 0.0001) return; _v.s.set(s, sy || s, s); _m[0].compose(pos, q || _q[11], _v.s); P.m.setMatrixAt(P.k++, _m[0]); }
  function endP(P) { P.m.count = P.k; P.m.instanceMatrix.needsUpdate = true; P.k = 0; }
  // лъч/отсечка: единичен цилиндър (ос y, височина 1) между a и b
  function putB(P, a, b, r) {
    if (P.k >= P.max) return; const d = _v[9].subVectors(b, a), L0 = d.length(); if (L0 < 1e-6) return; d.multiplyScalar(1 / L0);
    _q[9].setFromUnitVectors(_v[10].set(0, 1, 0), d); _v[8].addVectors(a, b).multiplyScalar(0.5); _v.s.set(r, L0, r); _m[0].compose(_v[8], _q[9], _v.s); P.m.setMatrixAt(P.k++, _m[0]);
  }
  function canvasTex(T, w, h, draw) { const c = document.createElement("canvas"); c.width = w; c.height = h; const g = c.getContext("2d"); draw(g, w, h); const t = new T.CanvasTexture(c); t.anisotropy = 4; t.encoding = T.sRGBEncoding; return t; }
  function stdOnly(o) { const r = Object.assign({}, o); ["clearcoat", "clearcoatRoughness", "sheen", "transmission"].forEach(k => delete r[k]); return r; }
  function physMat(T, hex, o, real) {
    o = o || {};
    if (!real) return new T.MeshStandardMaterial(Object.assign({ color: lin(T, hex), roughness: 0.7, metalness: 0 }, stdOnly(o)));
    return new T.MeshPhysicalMaterial(Object.assign({ color: lin(T, hex), roughness: 0.55, metalness: 0, clearcoat: LOW() ? 0.3 : 0.55, clearcoatRoughness: 0.3, envMapIntensity: 0.8 }, o));
  }
  function molM(T, real, o) {
    o = o || {};
    if (!real) return new T.MeshStandardMaterial(Object.assign({ color: 0xffffff, roughness: 0.6, metalness: 0, vertexColors: true }, stdOnly(o)));
    return new T.MeshPhysicalMaterial(Object.assign({ color: 0xffffff, vertexColors: true, roughness: 0.5, metalness: 0, clearcoat: 0.35, clearcoatRoughness: 0.4, envMapIntensity: 0.7 }, o));
  }
  function paintGeo(T, g, hex) {
    const p = g.attributes.position, n = p.count, c = new Float32Array(n * 3), b = lin(T, hex);
    for (let i = 0; i < n; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i), f = 0.8 + 0.18 * Math.sin(x * 1.9 + y * 1.3) * Math.cos(z * 1.7 - y * 1.1) + 0.06 * Math.sin(x * 5.3 - z * 4.1 + y * 3.7); c[3 * i] = b.r * f; c[3 * i + 1] = b.g * f; c[3 * i + 2] = b.b * f; }
    g.setAttribute("color", new T.BufferAttribute(c, 3)); return g;
  }
  function recolor(T, g, hex) {
    const c = g.attributes.color, b = lin(T, hex); if (!c) return paintGeo(T, g, hex);
    for (let i = 0; i < c.count; i++) { const l = Math.pow(0.2126 * c.getX(i) + 0.7152 * c.getY(i) + 0.0722 * c.getZ(i), 1 / 2.2), f = 0.7 + 0.55 * l; c.setXYZ(i, b.r * f, b.g * f, b.b * f); }
    c.needsUpdate = true; return g;
  }
  const ld = (ctx, T, url) => (typeof MK !== "undefined" && MK.loadMesh ? MK.loadMesh(T, url).then(g => (ctx.dead ? null : g.clone())) : Promise.reject(new Error("MK")));
  function patch(m, key, U, vs, fs) {
    const prev = m.onBeforeCompile, pk = m.customProgramCacheKey ? String(m.customProgramCacheKey.call(m)).slice(0, 80) : "";
    m.onBeforeCompile = function (sh, r) { if (typeof prev === "function") prev.call(this, sh, r); Object.keys(U || {}).forEach(k => { sh.uniforms[k] = U[k]; }); if (vs) sh.vertexShader = vs(sh.vertexShader); if (fs) sh.fragmentShader = fs(sh.fragmentShader); };
    m.customProgramCacheKey = () => pk + "|se_" + key; m.needsUpdate = true; return m;
  }
  let VC = null;
  function vcol(T, v, out) {
    if (!VC) VC = ["#7f8fc9", "#c98a84", "#e03131"].map(h => lin(T, h));
    const t = clamp((v + 75) / 40, 0, 1);
    return t < 0.5 ? out.copy(VC[0]).lerp(VC[1], t / 0.5) : out.copy(VC[1]).lerp(VC[2], (t - 0.5) / 0.5);
  }
  function scaleBar(T, len, label, size) { try { if (window.S1K && S1K.scale) return S1K.scale(T, len, label, { size: size || 0.4, th: len * 0.012 }); } catch (e) { /* без линийка */ } return null; }
  function txt(T, s, size) { try { if (window.S1K && S1K.text) return S1K.text(T, s, { size: size || 1 }); } catch (e) { /* без надпис */ } return null; }
  function lvl(ctx, G, key) { const g = new ctx.T.Group(); g.name = "lv_" + key; G.scene.add(g); ctx.LV[key] = { g, base: 1 }; return g; }
  function tintP(T, g, hex) { const U = g.userData; if (!U || !U.schema) return; U.schema.traverse(o => { if (!o.isMesh) return; const m = o.material, c = lin(T, hex), k = 1.4 / Math.max(0.35, c.r, c.g, c.b); c.multiplyScalar(k).lerp(new T.Color(1, 1, 1), 0.12); m.color.copy(c); if (m.vertexColors) { m.vertexColors = false; m.needsUpdate = true; } m.emissive = lin(T, hex); m.emissiveIntensity = 0.12; }); }
  // закрит профил [r, x] → половин въртене около оста x (z ≤ 0) + два капака в среза z = 0
  function revHalf(T, pr, seg) {
    const pts = pr.map(p => new T.Vector2(Math.max(0, p[0]), p[1])); pts.push(pts[0].clone());
    const lg = new T.LatheGeometry(pts, seg || 48, Math.PI / 2, Math.PI); lg.rotateZ(-Math.PI / 2);
    const caps = [1, -1].map(s => { const sh = new T.Shape(); pr.forEach((p, i) => (i ? sh.lineTo(p[1], s * p[0]) : sh.moveTo(p[1], s * p[0]))); return new T.ShapeGeometry(sh); });
    return merge(T, [lg, caps[0], caps[1]]);
  }
  const arcPr = (R1, R2, a0, a1, n, cx) => { const o = []; for (let i = 0; i <= n; i++) { const a = a0 + (a1 - a0) * i / n; o.push([R2 * Math.sin(a), (cx || 0) + R2 * Math.cos(a)]); } for (let i = n; i >= 0; i--) { const a = a0 + (a1 - a0) * i / n; o.push([R1 * Math.sin(a), (cx || 0) + R1 * Math.cos(a)]); } return o; };
  // точка по начупена линия (Float32Array x,y,z; n точки) при дял u по дължината
  function polyAt(A, off, n, len, u, out) {
    let d = clamp(u, 0, 1) * len;
    for (let i = 0; i < n - 1; i++) { const j = off + 3 * i, dx = A[j + 3] - A[j], dy = A[j + 4] - A[j + 1], dz = A[j + 5] - A[j + 2], s = Math.sqrt(dx * dx + dy * dy + dz * dz);
      if (d <= s || i === n - 2) { const w = s > 1e-9 ? clamp(d / s, 0, 1) : 0; return out.set(A[j] + dx * w, A[j + 1] + dy * w, A[j + 2] + dz * w); } d -= s; }
    return out.set(A[off], A[off + 1], A[off + 2]);
  }
  // лабиринт (1 ед. = 0,5 mm): охлюв (ос +z), преддверие, три полукръгли канала
  function cochPts(T, n) { const a = []; for (let i = 0; i <= n; i++) { const u = i / n, an = 0.6 + u * 2.6 * 2 * Math.PI, rr = 8 - 5.9 * Math.pow(u, 0.8); a.push(new T.Vector3(rr * Math.cos(an), rr * Math.sin(an), 6.5 * u)); } return a; }
  const cochR = u => 2.3 - 1.3 * u;
  const VEST = [13.5, 4.5, -3];
  const CAN = [ // [центрове, ос на равнината, радиус, начален ъгъл] — латерален (хоризонтален), преден, заден
    { c: [21, 5.5, -3.5], ax: [0, 1, 0], r: 6.2, a0: Math.PI }, { c: [16.5, 13.5, -5.5], ax: [0.7, 0, 0.7], r: 6.6, a0: -Math.PI / 2 }, { c: [22, 12, -9], ax: [0.7, 0, -0.7], r: 6.4, a0: -2.4 }];
  function canPts(T, C, n) {
    const ax = new T.Vector3().fromArray(C.ax).normalize(), u = Math.abs(ax.y) > 0.9 ? new T.Vector3(1, 0, 0) : new T.Vector3(0, 1, 0), e1 = u.clone().sub(ax.clone().multiplyScalar(u.dot(ax))).normalize(), e2 = ax.clone().cross(e1), c = new T.Vector3().fromArray(C.c), o = [];
    for (let i = 0; i <= n; i++) { const a = C.a0 + i / n * 1.72 * Math.PI; o.push(c.clone().addScaledVector(e1, C.r * Math.cos(a)).addScaledVector(e2, C.r * Math.sin(a))); }
    return o;
  }
  function taperTube(T, pts, segs, rs, rf) { const cv = new T.CatmullRomCurve3(pts, false, "centripetal"), g = new T.TubeGeometry(cv, segs, 1, rs, false), p = g.attributes.position, c = new T.Vector3();
    for (let i = 0; i <= segs; i++) { cv.getPointAt(i / segs, c); const f = rf(i / segs); for (let j = 0; j <= rs; j++) { const k = i * (rs + 1) + j; p.setXYZ(k, c.x + (p.getX(k) - c.x) * f, c.y + (p.getY(k) - c.y) * f, c.z + (p.getZ(k) - c.z) * f); } }
    g.computeVertexNormals(); return g; }
  function labGeo(T, lo) {
    const parts = [taperTube(T, cochPts(T, 90), lo ? 90 : 150, lo ? 10 : 14, cochR)];
    parts.push(lumpy(T, 1, VEST[0], VEST[1], VEST[2], 4, 3.6, 2.9, 2.8, 0.05, 20));
    CAN.forEach(C => { const P = canPts(T, C, 40); parts.push(tube(T, P, 0.75, lo ? 60 : 90, lo ? 8 : 10)); parts.push(sph(T, 1.7, P[0].x, P[0].y, P[0].z, 16)); });
    return merge(T, parts);
  }

  // =====================================================================================
  // НИВО 1: ГЛАВА И ТЯЛО (1 единица = 1 m × 3; седнала поза, лице към +z; дясната страна е при x < 0)
  // =====================================================================================
  const BS = 3, EYE_R = [-0.032, 0.808, 0.098], EYE_L = [0.032, 0.808, 0.098], EAR_I = [-0.046, 0.8, 0.004];
  const objZ = d => EYE_R[2] + 0.012 + (d <= 0.6 ? d : 0.6 + (d - 0.6) * 0.185);   // предметът: истинско разстояние до 0,6 m, после сгъстено (6 m → 1,6 m)
  function buildHead(ctx, T, G) {
    const g = lvl(ctx, G, "head"), R = new T.Group(), real = ctx.real; R.scale.setScalar(BS); R.position.set(0, -0.19 * BS, -0.18 * BS); g.add(R); ctx.hR = R;
    // очи (склера, роговица, ирис, зеница ∝ pup)
    ctx.hEyes = [EYE_R, EYE_L].map(p => {
      const e = new T.Group(); e.position.fromArray(p); R.add(e);
      const sc = new T.Mesh(new T.SphereGeometry(0.0118, 32, 24), physMat(T, COL.sclera, { roughness: 0.35, clearcoat: 0.8 }, real)); e.add(sc);
      const ir = new T.Mesh(new T.RingGeometry(0.0006, 0.0058, 40, 1), physMat(T, COL.iris, { roughness: 0.6, side: T.DoubleSide }, real)); ir.position.z = 0.0106; e.add(ir);
      const pu = new T.Mesh(new T.CircleGeometry(1, 32), new T.MeshBasicMaterial({ color: 0x050405 })); pu.position.z = 0.01065; e.add(pu); e.userData.pu = pu;
      const co = new T.Mesh(new T.SphereGeometry(0.0078, 32, 16, 0, Math.PI * 2, 0, 0.85), physMat(T, COL.cornea, { roughness: 0.05, transparent: true, opacity: 0.18, clearcoat: 1, depthWrite: false }, real));
      co.rotation.x = Math.PI / 2; co.position.z = 0.0118 - 0.0078 + 0.0006 - 0.0024; e.add(co);
      return e;
    });
    // вътрешно ухо (истински размер ≈ 2 cm) в слепоочната кост
    const lab = new T.Mesh(labGeo(T, true), physMat(T, COL.ear, { roughness: 0.4, emissive: lin(T, COL.ear), emissiveIntensity: 0.35 }, real)); lab.scale.setScalar(0.0005); lab.rotation.set(0.2, -1.2, 0); lab.position.fromArray(EAR_I); lab.renderOrder = 1; R.add(lab);
    // говорител на стойка (вдясно отзад) и вълнови фронтове към ухото
    const spk = new T.Group(), gm = physMat(T, 0x2f3338, { roughness: 0.6 }, real), mm = physMat(T, 0x9aa1a8, { roughness: 0.3, metalness: 0.8 }, real);
    const box = new T.Mesh(new T.BoxGeometry(0.16, 0.24, 0.14), gm); spk.add(box);
    const cone = new T.Mesh(new T.CylinderGeometry(0.05, 0.022, 0.03, 24, 1, true), physMat(T, 0x1d1f22, { roughness: 0.8, side: T.DoubleSide }, real)); cone.rotation.x = Math.PI / 2; cone.position.z = 0.07; spk.add(cone);
    spk.position.set(-0.62, 0.86, -0.12); spk.lookAt(EAR_I[0], EAR_I[1] - 0.06, EAR_I[2]); R.add(spk); ctx.spk = spk;
    ctx.spkSrc = new T.Vector3(-0.62, 0.86, -0.12).add(new T.Vector3(EAR_I[0] + 0.62, EAR_I[1] - 0.86, EAR_I[2] + 0.12).normalize().multiplyScalar(0.08));
    ctx.waves = [];
    for (let k = 0; k < 4; k++) { const w = new T.Mesh(new T.SphereGeometry(1, 28, 12, 0, Math.PI * 2, 0, 0.42), new T.MeshBasicMaterial({ color: lin(T, COL.snd), transparent: true, opacity: 0.2, side: T.DoubleSide, depthWrite: false, blending: T.AdditiveBlending, toneMapped: false }));
      w.position.copy(ctx.spkSrc); w.quaternion.setFromUnitVectors(new T.Vector3(0, 1, 0), new T.Vector3(EAR_I[0], EAR_I[1], EAR_I[2]).sub(ctx.spkSrc).normalize()); w.renderOrder = 5; R.add(w); ctx.waves.push(w); }
    // предмет: таблица на Снелен на стойка (разстояние ∝ dist)
    const tex = canvasTex(T, 256, 340, (c, w, h) => { c.fillStyle = "#b9b1b7"; c.fillRect(0, 0, w, h); c.fillStyle = "#2b2326"; c.textAlign = "center"; c.textBaseline = "middle";
      [["E", 92], ["F P", 58], ["T O Z", 40], ["L P E D", 28], ["P E C F D", 20], ["E D F C Z P", 14]].forEach(([s, f], i) => { c.font = "600 " + f + "px Commissioner, sans-serif"; c.fillText(s, w / 2, 58 + i * 52 - (i ? 0 : 6)); }); });
    const ch = new T.Group(), brd = new T.Mesh(new T.BoxGeometry(0.3, 0.4, 0.012), [gm, gm, gm, gm, physMat(T, 0xffffff, { map: tex, roughness: 0.8, clearcoat: 0 }, real), gm]);
    brd.rotation.y = Math.PI; ch.add(brd); ctx.chart = ch; R.add(ch); ctx.chartPole = new T.Mesh(new T.CylinderGeometry(0.008, 0.008, 1, 12), mm); R.add(ctx.chartPole);
    ctx.chartFoot = new T.Mesh(new T.CylinderGeometry(0.11, 0.12, 0.015, 24), gm); R.add(ctx.chartFoot);
    // лъчи от таблицата към дясното око + фотони ∝ lgI
    ctx.hRay = pool(T, R, new T.CylinderGeometry(1, 1, 1, 6, 1, true), glowMat(T, COL.light, 0.22), 9, 6);
    ctx.hPh = pool(T, R, new T.SphereGeometry(1, 8, 6), glowMat(T, COL.light, 0.75), 40, 7);
    ctx.hA = { eye: new T.Vector3(EYE_R[0] - 0.01, EYE_R[1] + 0.07, EYE_R[2] + 0.05), ear: new T.Vector3(EAR_I[0] - 0.05, EAR_I[1] - 0.11, EAR_I[2] - 0.06), snd: new T.Vector3(-0.62, 1.0, -0.12), obj: new T.Vector3() };
    ctx.nyst = 0;
    ld(ctx, T, "m/patient.txt").then(gm2 => { if (ctx.dead || !gm2) return; onBody(ctx, T, gm2); }).catch(e => { if (!ctx.dead) console.warn("senses-3d: body", e && e.message); });
  }
  function onBody(ctx, T, g) {
    if (ctx.dead) return; const R = ctx.hR, real = ctx.real;
    g.computeVertexNormals(); const P = g.attributes.position.array, n = P.length / 3;
    const U = { uOp: { value: real ? 0.3 : 0.36 } };
    const pre = new T.Mesh(g, new T.MeshBasicMaterial({ colorWrite: false, depthWrite: true, transparent: true, polygonOffset: true, polygonOffsetFactor: 1, polygonOffsetUnits: 2 })); pre.renderOrder = 2.5; R.add(pre);
    const sm = real ? new T.MeshPhysicalMaterial({ vertexColors: true, roughness: 0.56, clearcoat: ctx.low ? 0 : 0.14, clearcoatRoughness: 0.5, envMapIntensity: 0.5, transparent: true, depthWrite: true })
      : new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.8, envMapIntensity: 0.2, transparent: true, depthWrite: true });
    patch(sm, "skin", U, null, fs => fs.replace("#include <common>", "#include <common>\nuniform float uOp;").replace("#include <dithering_fragment>", "#include <dithering_fragment>\n{float fr=pow(1.0-abs(dot(normalize(vNormal),normalize(vViewPosition))),1.7);gl_FragColor.a=mix(uOp,0.96,fr);}"));
    sm.depthFunc = T.LessEqualDepth; const skin = new T.Mesh(g, sm); skin.renderOrder = 3; R.add(skin);
    // стол (моделът е седнал)
    let yb = 9, yf = 9, zb = 9, zk = -9;
    for (let i = 0; i < n; i++) { const x = P[3 * i], y = P[3 * i + 1], z = P[3 * i + 2]; if (y < yf) yf = y; if (Math.abs(x) < 0.2 && z > -0.16 && z < 0.14 && y < 0.15 && y < yb) yb = y;
      if (Math.abs(x) < 0.12 && y > 0.2 && y < 0.45 && z < zb) zb = z; if (Math.abs(x) < 0.25 && y > -0.05 && y < 0.25 && z > zk) zk = z; }
    const z0 = zb - 0.02, z1 = Math.min(zk - 0.05, z0 + 0.48), wS = 0.48, tS = 0.045, yS = yb - 0.004;
    const rr = (w, h, r) => { const s = new T.Shape(), x = -w / 2, y = -h / 2; s.moveTo(x + r, y); s.lineTo(x + w - r, y); s.quadraticCurveTo(x + w, y, x + w, y + r); s.lineTo(x + w, y + h - r); s.quadraticCurveTo(x + w, y + h, x + w - r, y + h); s.lineTo(x + r, y + h); s.quadraticCurveTo(x, y + h, x, y + h - r); s.lineTo(x, y + r); s.quadraticCurveTo(x, y, x + r, y); return s; };
    const ex = { depth: tS, bevelEnabled: true, bevelThickness: 0.012, bevelSize: 0.012, bevelSegments: 3, curveSegments: 6 };
    const cm = physMat(T, 0x3d4248, { roughness: 0.78, transparent: true }, real), lm = physMat(T, 0x9aa1a8, { roughness: 0.32, metalness: 0.85, transparent: true }, real), ch = new T.Group();
    const seat = new T.Mesh(new T.ExtrudeGeometry(rr(wS, z1 - z0, 0.05), ex), cm); seat.rotation.x = Math.PI / 2; seat.position.set(0, yS, (z0 + z1) / 2); ch.add(seat);
    const bH = 0.42, back = new T.Mesh(new T.ExtrudeGeometry(rr(wS * 0.92, bH, 0.05), Object.assign({}, ex, { depth: 0.035 })), cm); back.position.set(0, yS + 0.06 + bH / 2, z0 - 0.07); back.rotation.x = -0.12; ch.add(back);
    const lg = new T.CylinderGeometry(0.013, 0.011, 1, 12), hL = yS - tS - yf;
    [[-1, z0 + 0.04], [1, z0 + 0.04], [-1, z1 - 0.04], [1, z1 - 0.04]].forEach(([sx, z]) => { const l = new T.Mesh(lg, lm); l.scale.y = hL; l.position.set(sx * (wS / 2 - 0.04), yf + hL / 2, z); ch.add(l); });
    [-1, 1].forEach(sx => { const p = new T.Mesh(lg, lm); p.scale.y = 0.5; p.position.set(sx * (wS / 2 - 0.06), yS + 0.18, z0 - 0.055); ch.add(p); });
    ch.traverse(o => { if (o.isMesh) o.renderOrder = 2.6; }); R.add(ch);
    ctx.yFloor = yf; ctx.bodyOK = true;
    // стойка на говорителя
    const st = new T.Mesh(new T.CylinderGeometry(0.008, 0.008, 0.86 - 0.12 - yf, 12), physMat(T, 0x9aa1a8, { roughness: 0.3, metalness: 0.8 }, real)); st.position.set(-0.62, (0.86 - 0.12 + yf) / 2, -0.12); R.add(st);
    const ft = new T.Mesh(new T.CylinderGeometry(0.1, 0.11, 0.015, 24), physMat(T, 0x2f3338, { roughness: 0.6 }, real)); ft.position.set(-0.62, yf + 0.0075, -0.12); R.add(ft);
    if (ctx.msg) { ctx.msg.remove(); ctx.msg = null; }
  }
  function updHead(ctx, V, dt, t) {
    const R = ctx.hR, zO = objZ(V.dist), yf = ctx.yFloor != null ? ctx.yFloor : -0.54;
    ctx.chart.position.set(EYE_R[0], EYE_R[1] + 0.02, zO); ctx.chartPole.scale.y = Math.max(0.01, EYE_R[1] - 0.18 - yf); ctx.chartPole.position.set(EYE_R[0], (EYE_R[1] - 0.18 + yf) / 2, zO + 0.02); ctx.chartFoot.position.set(EYE_R[0], yf + 0.0075, zO + 0.02);
    ctx.hA.obj.set(EYE_R[0], EYE_R[1] + 0.26, zO);
    // зеница ∝ pup (mm); нистагъм: бавна фаза ∝ vor (забавено ×4), бърза фаза при ±14°
    const pr = clamp(V.pup, 1, 9) * 0.0005; ctx.nyst += V.vor * dt * 0.25 * Math.PI / 180; if (Math.abs(ctx.nyst) > 0.24) ctx.nyst = -Math.sign(ctx.nyst) * 0.05; if (Math.abs(V.vor) < 1) ctx.nyst *= Math.exp(-dt * 2);
    ctx.hEyes.forEach(e => { e.userData.pu.scale.setScalar(pr); e.rotation.y = ctx.nyst; });
    // лъчи: от 9 точки на таблицата към зеницата на дясното око
    const eye = _v[0].set(EYE_R[0], EYE_R[1], EYE_R[2] + 0.0118), a = _v[1], b = _v[2], nI = clamp((V.lgI + 2) / 8, 0, 1), P = ctx.hRay, PP = ctx.hPh;
    P.m.material.opacity = 0.08 + 0.25 * nI;
    for (let k = 0; k < 9; k++) { a.set(EYE_R[0] + ((k % 3) - 1) * 0.11, EYE_R[1] + 0.02 + (((k / 3) | 0) - 1) * 0.15, zO - 0.008); b.set(eye.x + ((k % 3) - 1) * pr * 0.6, eye.y + (((k / 3) | 0) - 1) * pr * 0.6, eye.z); putB(P, a, b, 0.0012); }
    const nP = Math.round(4 + 36 * nI);
    for (let k = 0; k < nP; k++) { const r = k % 9, u = (k * 0.618 + t * 0.35) % 1; a.set(EYE_R[0] + ((r % 3) - 1) * 0.11, EYE_R[1] + 0.02 + (((r / 3) | 0) - 1) * 0.15, zO - 0.008); b.set(eye.x, eye.y, eye.z); a.lerp(b, u); put(PP, a, 0.004 * (1 - 0.6 * u)); }
    endP(P); endP(PP);
    // звук: 4 фронта от говорителя към ухото, честотата се вижда като гъстота (логаритмично, забавено)
    const D = _v[3].set(EAR_I[0], EAR_I[1], EAR_I[2]).sub(ctx.spkSrc).length(), sp = 0.25 + 0.12 * clamp(lg10(V.fHz / 20) / 3, 0, 1);
    ctx.waves.forEach((w, k) => { const u = (t * sp + k / 4) % 1; w.scale.setScalar(Math.max(0.001, u * D)); w.material.opacity = 0.22 * Math.sin(Math.PI * u); });
  }

  // =====================================================================================
  // НИВО 2–3: ОКО В РАЗРЕЗ (1 ед. = 1 mm; оптичната ос е +x, светлината идва отляво; срез z = 0, виждаме задната половина)
  // =====================================================================================
  const XA = -13.12, XR = 11.0, XG = XA - 12, XL = -7.6, RLEN = 7;
  function buildEye(ctx, T, G) {
    const g = lvl(ctx, G, "eye"), E = new T.Group(), real = ctx.real, lo = ctx.low, sg = lo ? 40 : 64; g.add(E); ctx.eE = E;
    const wet = (hex, o) => physMat(T, hex, Object.assign({ roughness: 0.5, clearcoat: real ? 0.6 : 0, clearcoatRoughness: 0.25, side: T.DoubleSide }, o || {}), real);
    // склера, хориоидея, ретина (сферични слоеве с дебелина в среза)
    const scl = new T.Mesh(revHalf(T, arcPr(11.3, 12, 0, 2.632, 40), sg), wet(COL.sclera, { roughness: 0.45 })); E.add(scl);
    const chd = new T.Mesh(revHalf(T, arcPr(11.08, 11.3, 0, 2.24, 36), sg), wet(COL.choroid, { roughness: 0.6 })); E.add(chd);
    const rtx = canvasTex(T, 512, 256, (c, w, h) => { c.fillStyle = "#a83a32"; c.fillRect(0, 0, w, h); const r = RNG(9);
      for (let i = 0; i < 900; i++) { c.fillStyle = "rgba(" + (r() < 0.5 ? "120,30,28," : "190,80,60,") + (0.08 + 0.12 * r()) + ")"; c.beginPath(); c.arc(r() * w, r() * h, 2 + r() * 7, 0, 6.3); c.fill(); }
      const br = (x, y, a, wd, n) => { if (n <= 0 || wd < 0.4) return; const L1 = 18 + r() * 30, x2 = x + Math.cos(a) * L1, y2 = y + Math.sin(a) * L1; c.strokeStyle = "rgba(92,14,18,0.75)"; c.lineWidth = wd; c.beginPath(); c.moveTo(x, y); c.quadraticCurveTo((x + x2) / 2 + (r() - 0.5) * 8, (y + y2) / 2 + (r() - 0.5) * 8, x2, y2); c.stroke(); br(x2, y2, a + (r() - 0.5) * 0.6, wd * 0.82, n - 1); if (r() < 0.45) br(x2, y2, a + (r() < 0.5 ? 0.7 : -0.7), wd * 0.6, n - 2); };
      for (let k = 0; k < 6; k++) br(w * 0.04, h * (0.2 + 0.12 * k), (k - 2.5) * 0.25, 3.2, 9); });
    rtx.wrapS = rtx.wrapT = T.RepeatWrapping;
    ctx.eRetM = wet(0xffffff, { roughness: 0.5, map: rtx, emissive: lin(T, 0x7a1f1f), emissiveIntensity: 0.06 });
    const ret = new T.Mesh(revHalf(T, arcPr(10.8, 11.08, 0, 2.17, 36), sg), ctx.eRetM); E.add(ret);
    // зрителен нерв (назално, долу в среза)
    const on = new T.Mesh(tube(T, [[11.3 * Math.cos(0.26), -11.3 * Math.sin(0.26), -0.2], [14.5, -3.6, -0.5], [19, -4.6, -0.8]], 1.5, 24, 16), wet(0xb8959c, { roughness: 0.55 })); E.add(on);
    // роговица: менискус, център 0,55 mm, ръб 0,75 mm
    const cpr = [], bL = 0.848, xc = -5.32; for (let i = 0; i <= 24; i++) { const b = bL * i / 24; cpr.push([7.8 * Math.sin(b), xc - 7.8 * Math.cos(b)]); }
    for (let i = 24; i >= 0; i--) { const b = bL * i / 24, R2 = 7.8 - 0.55 - 0.2 * i / 24; cpr.push([R2 * Math.sin(b), xc - R2 * Math.cos(b)]); }
    const corM = physMat(T, COL.cornea, { roughness: 0.06, transparent: true, opacity: 0.32, clearcoat: 1, clearcoatRoughness: 0.05, side: T.DoubleSide, depthWrite: false, envMapIntensity: 1.2 }, real);
    const cor = new T.Mesh(revHalf(T, cpr, sg), corM); cor.renderOrder = 4; E.add(cor);
    // леща: двойноизпъкнала (предна R 10, задна R 6; екватор r 4,8); акомодацията я удебелява (мащаб)
    const lpr = [], Ra = 10, Rb = 6, xf = -9.4, xb = -5.8, req = 4.79;
    for (let i = 0; i <= 20; i++) { const r = req * i / 20; lpr.push([r, xf + Ra - Math.sqrt(Ra * Ra - r * r)]); }
    for (let i = 20; i >= 0; i--) { const r = req * i / 20; lpr.push([r, xb - Rb + Math.sqrt(Rb * Rb - r * r)]); }
    const lg = revHalf(T, lpr, sg); lg.translate(-XL, 0, 0);
    ctx.eLensM = physMat(T, COL.lens, { roughness: 0.08, transparent: true, opacity: 0.42, clearcoat: 1, clearcoatRoughness: 0.08, side: T.DoubleSide, depthWrite: false, emissive: lin(T, 0x9c8fd9), emissiveIntensity: 0.08 }, real);
    const lens = new T.Mesh(lg, ctx.eLensM); lens.position.x = XL; lens.renderOrder = 4; E.add(lens); ctx.eLens = lens;
    const nuc = new T.Mesh(revHalf(T, lpr.map(p => [p[0] * 0.62, XL + (p[1] - XL) * 0.6]), sg), physMat(T, 0xbac8e8, { roughness: 0.2, transparent: true, opacity: 0.3, side: T.DoubleSide, depthWrite: false }, real)); nuc.geometry.translate(-XL, 0, 0); lens.add(nuc); nuc.renderOrder = 4.1;
    // ирис: пръстен от зеничния ръб до корена (5,75 mm); отворът ∝ pup (шейдър)
    const ipr = [[0, -9.62], [0.5, -9.82], [1, -9.84], [1, -9.6], [0.5, -9.48], [0.02, -9.5]];
    const itex = canvasTex(T, 256, 64, (c, w, h) => { const gr = c.createLinearGradient(0, 0, 0, h); gr.addColorStop(0, "#5a3424"); gr.addColorStop(0.4, "#7a4b35"); gr.addColorStop(1, "#4d2c1f"); c.fillStyle = gr; c.fillRect(0, 0, w, h); const r = RNG(5); for (let i = 0; i < 260; i++) { c.strokeStyle = "rgba(" + (r() < 0.5 ? "30,16,10," : "150,105,80,") + (0.15 + 0.3 * r()) + ")"; c.lineWidth = 0.6 + r(); const x = r() * w; c.beginPath(); c.moveTo(x, 0); c.lineTo(x + (r() - 0.5) * 8, h); c.stroke(); } });
    ctx.eIrU = { uRin: { value: 2.8 }, uRout: { value: 5.75 } };
    const irM = physMat(T, COL.iris, { roughness: 0.62, side: T.DoubleSide, bumpMap: itex, bumpScale: 0.04, clearcoat: real ? 0.3 : 0 }, real);
    patch(irM, "iris", ctx.eIrU, vs => vs.replace("#include <common>", "#include <common>\nuniform float uRin; uniform float uRout;").replace("#include <begin_vertex>", "#include <begin_vertex>\n{float l=length(transformed.yz); vec2 d=l>1e-4?transformed.yz/l:vec2(1.0,0.0); transformed.yz=d*(uRin+(uRout-uRin)*l);}"), null);
    const irG = revHalf(T, ipr, sg); { const p = irG.attributes.position, uv = new Float32Array(p.count * 2); for (let i = 0; i < p.count; i++) { uv[2 * i] = Math.atan2(p.getZ(i), p.getY(i)) * 3; uv[2 * i + 1] = Math.hypot(p.getY(i), p.getZ(i)); } irG.setAttribute("uv", new T.BufferAttribute(uv, 2)); }
    const iris = new T.Mesh(irG, irM); E.add(iris);
    // цилиарно тяло (мускул + израстъци); свиване ∝ cil
    const cprf = [[5.75, -9.75], [5.4, -9.0], [5.3, -8.2], [5.55, -7.5], [6.6, -6.4], [8.2, -5.2], [10.25, -3.4], [10.6, -3.75], [9.3, -5.6], [7.5, -7.4], [6.35, -8.9], [5.9, -9.6]];
    ctx.eCilM = wet(COL.cil, { roughness: 0.5, emissive: lin(T, COL.cil), emissiveIntensity: 0.05 });
    const cil = new T.Mesh(revHalf(T, cprf, sg), ctx.eCilM); E.add(cil); ctx.eCil = cil;
    // зонули: 14 ъгъла × 3 влакна × 2 отсечки
    ctx.eZon = pool(T, E, new T.CylinderGeometry(1, 1, 1, 5, 1, true), physMat(T, COL.zon, { roughness: 0.4, transparent: true, opacity: 0.75 }, real), 14 * 3 * 2, 3);
    // очила (тънка леща на 12 mm пред роговицата): минус и плюс; видими при G ≠ 0 (или бледи при нужда Rx)
    const glM = physMat(T, COL.cornea, { roughness: 0.05, transparent: true, opacity: 0.35, clearcoat: 1, side: T.DoubleSide, depthWrite: false, envMapIntensity: 1.2 }, real);
    const mkG = s => { const o = []; for (let i = 0; i <= 16; i++) { const r = 9 * i / 16, k = 0.012 * r * r; o.push([r, -0.5 - (s > 0 ? 1 - k * 1 : k)]); } for (let i = 16; i >= 0; i--) { const r = 9 * i / 16, k = 0.012 * r * r; o.push([r, 0.5 + (s > 0 ? 1 - k * 1 : k)]); } return o; };
    ctx.eGl = [-1, 1].map(s => { const m = new T.Mesh(revHalf(T, mkG(s), sg), glM); m.position.x = XG; m.visible = false; m.renderOrder = 4; E.add(m); return m; }); ctx.eGlM = glM;
    // лъчи (7 височини × 4 отсечки), фотони, фокус, кръг на разсейване
    ctx.eRay = pool(T, E, new T.CylinderGeometry(1, 1, 1, 6, 1, true), glowMat(T, COL.light, 0.3), 7 * 4, 6);
    ctx.ePh = pool(T, E, new T.SphereGeometry(1, 8, 6), glowMat(T, COL.light, 0.9), 70, 7);
    ctx.eFoc = new T.Mesh(new T.SphereGeometry(0.22, 16, 12), glowMat(T, COL.focus, 0.9)); ctx.eFoc.renderOrder = 8; E.add(ctx.eFoc);
    ctx.eBlur = new T.Mesh(new T.CircleGeometry(1, 32), glowMat(T, COL.focus, 0.55)); ctx.eBlur.rotation.y = -Math.PI / 2; ctx.eBlur.renderOrder = 8; E.add(ctx.eBlur);
    ctx.eRP = new Float32Array(7 * 15); ctx.eRL = new Float32Array(7);
    const sc = scaleBar(T, 5, "5 mm", 1.3); if (sc) { sc.position.set(4, -15.5, 1); g.add(sc); }
    ctx.eA = { cornea: new T.Vector3(XA + 0.3, 5.2, 0.3), lens: new T.Vector3(XL, -3.2, 0.3), retina: new T.Vector3(10.2, 4.2, 0.3), focus: new T.Vector3(), glasses: new T.Vector3(XG, 9.5, 0.3),
      cil: new T.Vector3(-6.2, 7.0, 0.3), zon: new T.Vector3(-7.4, 5.0, 0.3), pupil: new T.Vector3(-9.8, 2.2, 0.3), lens3: new T.Vector3(-7.0, 1.0, 0.3) };
  }
  function updEye(ctx, V, dt, t) {
    const E = ctx.eE, sx = clamp(V.AL / 24, 0.85, 1.15); E.scale.set(sx, 1, 1);
    // леща ∝ A (изпъква, по-дебела, по-малък диаметър), цилиарен мускул ∝ cil, зеница ∝ pup
    const A = clamp(V.A, 0, 14), c = clamp(V.cil / 100, 0, 1), lens = ctx.eLens; lens.scale.set(1 + 0.022 * A, 1 - 0.008 * A, 1 - 0.008 * A); lens.position.x = XL - 0.03 * A;
    ctx.eCil.scale.set(1, 1 - 0.035 * c, 1 - 0.035 * c); ctx.eCil.position.x = -0.25 * c; ctx.eCilM.emissiveIntensity = 0.04 + 0.25 * c;
    ctx.eIrU.uRin.value = clamp(V.pup, 1, 9) / 2;
    // зонули: опънати (прави) при отпуснат мускул, хлабави (провиснали) при свит
    const Z = ctx.eZon, a = _v[0], b = _v[1], m = _v[2], req = 4.79 * (1 - 0.008 * A), xq = XL - 0.03 * A + (-8.17 - XL) * (1 + 0.022 * A);
    for (let i = 0; i < 14; i++) { const th = Math.PI + Math.PI * (i + 0.5) / 14, cy = Math.cos(th), cz = Math.sin(th);
      for (let f = 0; f < 3; f++) { const rC = (5.42 + 0.12 * f) * (1 - 0.035 * c), xC = -8.6 + 0.85 * f - 0.25 * c, xE = xq + (f - 1) * 0.55, rE = req - 0.18 * Math.abs(f - 1);
        a.set(xC, rC * cy, rC * cz); b.set(xE, rE * cy, rE * cz); m.addVectors(a, b).multiplyScalar(0.5); const sag = 0.18 * c; m.x += sag * (f - 1 || 0.6); m.y *= 1 + 0.025 * c; m.z *= 1 + 0.025 * c;
        putB(Z, a, m, 0.025); putB(Z, m, b, 0.025); } }
    endP(Z);
    // очила
    const Gp = V.G, need = Math.abs(Gp) < 0.05 && Math.abs(V.Rx) > 0.5, sgn0 = Math.abs(Gp) >= 0.05 ? Math.sign(Gp) : Math.sign(V.Rx);
    ctx.eGl.forEach((gm, k) => { gm.visible = (Math.abs(Gp) >= 0.05 || need) && (k === 0 ? sgn0 < 0 : sgn0 > 0); gm.scale.x = clamp(0.35 + Math.abs(Math.abs(Gp) >= 0.05 ? Gp : V.Rx) / 4, 0.4, 2.4); });
    ctx.eGlM.opacity = need ? 0.12 : 0.36; ctx.eHasGl = Math.abs(Gp) >= 0.05 || need;
    // лъчи: геометрия по височина в зеницата; фокусът е на XR + dz (от модела); след фокуса лъчите се разминават до ретината
    const P = ctx.eRay, RP = ctx.eRP, RL = ctx.eRL, hp = clamp(V.pup, 1, 9) / 2 * 0.92, d = Math.max(0.1, V.dist), V0 = -1 / d, V1 = V0 + Gp, FX = XR + V.dz / sx;
    for (let i = 0; i < 7; i++) {
      const hc = (i / 3 - 1) * hp, gl = Math.abs(Gp) >= 0.05, dm = Math.min(d * 1000, 1e6), o = 15 * i, hG = hc / (1 - 0.012 * V1);
      const hl = hc * (1 - 5.5 * (V1 + (V.p && V.p.Pc ? V.p.Pc : 43)) / 1336);
      if (gl) { RP[o] = XG - 13; RP[o + 1] = hG * (1 - 13 / dm); RP[o + 3] = XG; RP[o + 4] = hG; }
      else { RP[o] = XA - 25; RP[o + 1] = hc * (1 - 25 / dm); RP[o + 3] = XA - 6; RP[o + 4] = hc * (1 - 6 / dm); }
      RP[o + 2] = RP[o + 5] = 0.05;
      RP[o + 6] = XA + 0.064 * hc * hc; RP[o + 7] = hc; RP[o + 8] = 0.05;
      RP[o + 9] = XL - 1.8; RP[o + 10] = hl; RP[o + 11] = 0.05;
      // от лещата към фокуса и до пресичането с ретината (сфера R = XR)
      const px = XL - 1.8, py = hl, dx = FX - px, dy = -py, A2 = dx * dx + dy * dy, B2 = 2 * (px * dx + py * dy), C2 = px * px + py * py - XR * XR, disc = B2 * B2 - 4 * A2 * C2, tt = disc > 0 ? (-B2 + Math.sqrt(disc)) / (2 * A2) : 1;
      RP[o + 12] = px + dx * tt; RP[o + 13] = py + dy * tt; RP[o + 14] = 0.05;
      let Ls = 0; for (let k = 0; k < 4; k++) { const j = o + 3 * k; Ls += Math.hypot(RP[j + 3] - RP[j], RP[j + 4] - RP[j + 1]); } RL[i] = Ls;
      for (let k = 0; k < 4; k++) { const j = o + 3 * k; a.set(RP[j], RP[j + 1], RP[j + 2]); b.set(RP[j + 3], RP[j + 4], RP[j + 5]); putB(P, a, b, 0.075); }
    }
    endP(P);
    const nI = clamp((V.lgI + 2) / 8, 0, 1), nP = Math.round(14 + 56 * nI);
    for (let k = 0; k < nP; k++) { const i = k % 7, u = (k * 0.381966 + t * 0.12) % 1; polyAt(RP, 15 * i, 5, RL[i], u, a); put(ctx.ePh, a, 0.09); }
    endP(ctx.ePh);
    // фокус и кръг на разсейване (радиус = разпръскване на лъчите по ретината)
    let ymax = 0; for (let i = 0; i < 7; i++) ymax = Math.max(ymax, Math.abs(RP[15 * i + 13]));
    ctx.eRay.m.material.opacity = ctx.si === 2 ? 0.14 : 0.3; ctx.ePh.m.material.opacity = ctx.si === 2 ? 0.4 : 0.9;
    ctx.eFoc.position.set(FX, 0, 0.06); ctx.eFoc.visible = FX < XR + 6;
    ctx.eBlur.position.set(Math.sqrt(Math.max(0, XR * XR - ymax * ymax)) - 0.06, 0, 0.0); ctx.eBlur.scale.setScalar(Math.max(0.12, ymax)); ctx.eBlur.material.opacity = 0.25 + 0.45 * clamp(V.blur / 60, 0, 1);
    ctx.eA.focus.set(FX, 0.9, 0.3); ctx.eRetM.emissiveIntensity = 0.04 + 0.1 * nI;
  }

  // =====================================================================================
  // НИВО 4: РЕТИНА (1 ед. = 5 µm; светлината идва отгоре; долу пигментен епител; вдясно склонът на фовеята — само колбички)
  // =====================================================================================
  const RY = { rpe: 0, os: 3.1, is: 8.5, onl: 12.6, opl: 22, inl: 26, ipl: 33, gcl: 40, nfl: 44, ilm: 47.5 }, XF = 8.5;
  function buildRet(ctx, T, G) {
    const g = lvl(ctx, G, "ret"), lo = ctx.low, real = ctx.real, R = RNG(41), X0 = -18, X1 = 15, D = lo ? 6 : 10, pitch = lo ? 0.62 : 0.5;
    const m = (hex, o) => physMat(T, hex, Object.assign({ roughness: 0.5, clearcoat: real ? 0.45 : 0, clearcoatRoughness: 0.3 }, o || {}), real);
    // позиции на фоторецепторите
    const rods = [], cones = [];
    for (let x = X0 + 0.3; x < X1 - 0.2; x += pitch) for (let z = -D / 2 + 0.3; z < D / 2 - 0.2; z += pitch) {
      const px = x + (R() - 0.5) * 0.12, pz = z + (R() - 0.5) * 0.12, fov = px > XF;
      if (fov || R() < 0.085) { const r = R(); cones.push([px, pz, fov ? (r < 0.62 ? 0 : 1) : (r < 0.6 ? 0 : r < 0.92 ? 1 : 2)]); } else rods.push([px, pz]);
    }
    // пръчица: външен сегмент (отделно, за цвета/избелването), вътрешен сегмент + влакно + сферула
    const osG = merge(T, [cyl(T, [0, RY.os + 0.2, 0], [0, RY.is, 0], 0.17, 0.17, 7), sph(T, 0.17, 0, RY.os + 0.2, 0, 7)]);
    const rbG = merge(T, [cyl(T, [0, RY.is, 0], [0, RY.onl, 0], 0.2, 0.14, 7), cyl(T, [0, RY.onl, 0], [0, RY.opl + 0.6, 0], 0.045, 0.045, 4), sph(T, 0.3, 0, RY.opl + 0.9, 0, 7)]);
    ctx.rOsM = m(COL.rod, { roughness: 0.72, clearcoat: 0, envMapIntensity: 0.45, emissive: lin(T, COL.rod), emissiveIntensity: 0.03 });
    const inst = (geo, mat, list, f) => { const im = new T.InstancedMesh(geo, mat, list.length); list.forEach((p, i) => { f(p, i); im.setMatrixAt(i, _m[0]); }); im.instanceMatrix.needsUpdate = true; g.add(im); return im; };
    const at = (x, y, z, s, ry) => { _q[0].setFromAxisAngle(_v[0].set(0, 1, 0), ry || 0); _v.s.set(s || 1, s || 1, s || 1); _m[0].compose(_v[1].set(x, y, z), _q[0], _v.s); };
    inst(osG, ctx.rOsM, rods, p => at(p[0], 0, p[1]));
    inst(rbG, m(0x75617a, { roughness: 0.7, clearcoat: 0, envMapIntensity: 0.5 }), rods, p => at(p[0], 0, p[1]));
    // колбички: конусен външен сегмент (цвят по тип), широк вътрешен сегмент, влакно, педикул
    const coG = merge(T, [cyl(T, [0, RY.os + 1.1, 0], [0, RY.is - 0.6, 0], 0.08, 0.3, 8)]);
    const cbG = merge(T, [lumpy(T, 1, 0, RY.is + 1.4, 0, 2, 0.42, 2.1, 0.42, 0.03, 12), cyl(T, [0, RY.is + 3.2, 0], [0, RY.opl + 0.4, 0], 0.06, 0.06, 4), sph(T, 0.5, 0, RY.opl + 0.8, 0, 8)]);
    const cCol = [COL.coneL, COL.coneM, COL.coneS].map(h => lin(T, h));
    const coM = m(0xffffff, { roughness: 0.5, clearcoat: 0.2, emissive: lin(T, 0x30121c), emissiveIntensity: 0.25 });
    const atF = (p) => { at(p[0], 0, p[1]); if (p[0] > XF) { _v.s.set(0.78, 1, 0.78); _m[0].compose(_v[1], _q[0], _v.s); } };
    const coI = inst(coG, coM, cones, atF); cones.forEach((p, i) => coI.setColorAt(i, cCol[p[2]])); coI.instanceColor.needsUpdate = true;
    inst(cbG, m(0x9a7d93, { roughness: 0.55 }), cones, atF);
    // ядра във външния ядрен слой (по едно на фоторецептор, на различна височина)
    const all = rods.concat(cones);
    inst(new T.SphereGeometry(0.34, 8, 6), m(0x5c4a6b, { roughness: 0.7 }), all, p => at(p[0], RY.onl + 0.6 + R() * 8.4, p[1], 1, R() * 6));
    // пигментен епител (шестоъгълни клетки) и хориоидея
    const rpe = []; for (let x = X0 + 1.2; x < X1; x += 2.5) for (let z = -D / 2 + 1.2; z < D / 2; z += 2.2) rpe.push([x + ((Math.round(z / 2.2) % 2) ? 1.25 : 0), z]);
    inst(new T.CylinderGeometry(1.42, 1.42, 2.6, 6, 1), m(COL.rpe, { roughness: 0.75, clearcoat: 0 }), rpe, p => at(p[0], 1.3, p[1], 1, Math.PI / 6));
    const ch = new T.Mesh(new T.BoxGeometry(X1 - X0, 2.4, D), m(COL.choroid, { roughness: 0.6 })); ch.position.y = -1.2; g.add(ch);
    // биполярни (само извън фовеята): тяло в INL, дендрити към OPL, аксон към IPL
    const bips = []; for (let i = 0, nB = lo ? 40 : 75; i < nB; i++) bips.push([X0 + 0.8 + R() * (XF + 0.5 - X0), -D / 2 + 0.8 + R() * (D - 1.6), R()]);
    // вретеновидно тяло в INL; дендрити към фоторецепторите (OPL, надолу — светлината идва отгоре), аксон към ганглийните (IPL, нагоре)
    const bG = merge(T, [lumpy(T, 1, 0, 29.6, 0, 7, 0.5, 2.0, 0.5, 0.05, 12), cyl(T, [0, 27.8, 0], [0, 26.2, 0], 0.22, 0.09, 6),
      cyl(T, [0, 26.3, 0], [-0.8, RY.opl + 0.9, 0.3], 0.07, 0.035, 4), cyl(T, [0, 26.3, 0], [0.7, RY.opl + 0.8, -0.4], 0.07, 0.035, 4), cyl(T, [0, 26.3, 0], [0.15, RY.opl + 0.7, 0.7], 0.07, 0.035, 4), cyl(T, [0, 26.3, 0], [-0.3, RY.opl + 0.9, -0.7], 0.06, 0.03, 4),
      cyl(T, [0, 31.4, 0], [0.15, 36.2, 0.05], 0.14, 0.07, 6), cyl(T, [0.15, 36.2, 0.05], [-0.5, 37.6, 0.3], 0.07, 0.04, 4), cyl(T, [0.15, 36.2, 0.05], [0.7, 37.4, -0.3], 0.07, 0.04, 4), cyl(T, [0.15, 36.2, 0.05], [0.2, 38.2, -0.1], 0.07, 0.04, 4)]);
    ctx.rBipM = m(COL.bip, { roughness: 0.62, clearcoat: 0.15, emissive: lin(T, COL.bip), emissiveIntensity: 0.03 });
    inst(bG, ctx.rBipM, bips, p => at(p[0], (p[2] - 0.5) * 2.4, p[1], 1, p[2] * 6));
    // ганглийни: тяло в GCL, дендрити в IPL, аксон извива в слоя на нервните влакна към диска (−x)
    const gp = []; for (let i = 0, nG = lo ? 9 : 14; i < nG; i++) { const x = X0 + 2 + R() * (XF - 1 - X0 - 2), z = -D / 2 + 1.2 + R() * (D - 2.4), y = 41.8 + R() * 0.8;
      gp.push(lumpy(T, 1, x, y, z, i, 1.25, 1.1, 1.2, 0.05, 14)); for (let k = 0; k < 4; k++) { const a = k * 1.6 + R(); gp.push(cyl(T, [x, y - 0.8, z], [x + 1.6 * Math.cos(a), 35.5 + R() * 2, z + 1.4 * Math.sin(a)], 0.14, 0.05, 4)); }
      gp.push(tube(T, [[x, y + 1, z], [x - 0.8, 45, z], [x - 3, 45.6, z], [X0, 45.8 + R() * 0.6, z]], 0.12, 16, 5)); }
    g.add(new T.Mesh(merge(T, gp), m(0x98a0aa, { roughness: 0.65, clearcoat: 0.15 })));
    // нервопил (IPL, OPL) и вътрешна гранична мембрана с ямката на фовеята — полупрозрачни
    const np = m(0xb48a98, { transparent: true, opacity: 0.1, depthWrite: false, roughness: 0.8, clearcoat: 0 });
    [[RY.opl, RY.inl], [RY.ipl, RY.gcl]].forEach(([y0, y1]) => { const b = new T.Mesh(new T.BoxGeometry(XF + 1 - X0, y1 - y0, D), np); b.position.set((XF + 1 + X0) / 2, (y0 + y1) / 2, 0); b.renderOrder = 2; g.add(b); });

    // фотони (отгоре надолу, поглъщат се във външните сегменти)
    ctx.rPh = pool(T, g, new T.SphereGeometry(1, 8, 6), glowMat(T, COL.light, 0.85), 90, 7); ctx.rPhS = []; for (let i = 0; i < 90; i++) ctx.rPhS.push([X0 + 1 + R() * 28, -D / 2 + 0.5 + R() * (D - 1), R()]);
    const sc = scaleBar(T, 10, "50 µm", 1.1); if (sc) { sc.position.set(X0 + 1, -4.5, D / 2 + 0.5); g.add(sc); }
    ctx.rA = { gang: new T.Vector3(-6, 42.5, D / 2), bip: new T.Vector3(-9.5, 29.5, D / 2), rod: new T.Vector3(-3, 6, D / 2), cones: new T.Vector3(12, 8.5, D / 2) };
  }
  function updRet(ctx, V, dt, t) {
    const bl = clamp(V.Bl / 100, 0, 1), nJ = clamp(lg10(V.Jeff + 1) / 5, 0, 1);
    ctx.rOsM.color.copy(lin(ctx.T, COL.rod)).lerp(_v.c.setRGB(0.32, 0.27, 0.33), bl * 0.85); ctx.rOsM.emissiveIntensity = 0.02 + 0.07 * nJ * (1 - bl);
    ctx.rBipM.emissiveIntensity = 0.02 + 0.14 * clamp(V.onB / 100, 0, 1);
    const n = Math.round(6 + 84 * nJ), P = ctx.rPh, v = _v[0];
    for (let i = 0; i < n; i++) { const s = ctx.rPhS[i], u = (s[2] + t * 0.45) % 1; v.set(s[0], 56 - u * (56 - RY.os - 3 - s[2] * 2), s[1]); put(P, v, 0.2, null, 0.55); }
    endP(P);
  }

  // =====================================================================================
  // НИВО 5: ВЪНШЕН СЕГМЕНТ НА ПРЪЧИЦА (1 ед. = 1 nm). Плазмената мембрана е хоризонтална (отвън е горе);
  // дисковете са вертикални двойни мембрани (оста на пръчицата е x), ръбовете им са на 11 nm под плазмената мембрана.
  // =====================================================================================
  const DX = [-32, 0, 32], LUM = 4.4, YR = -20, YB = -64, DDp = 36, CNG = [[-16, 3], [16, -8], [47, 4]];
  function buildRod(ctx, T, G) {
    const g = lvl(ctx, G, "rod"), real = ctx.real, lo = ctx.low, S1 = window.S1K, R = RNG(77);
    ctx.oU = { uGlow: { value: 0 } };
    if (S1) { const pm = S1.membrane(T, { w: 118, d: DDp, sp: lo ? 1.3 : 1.05, holes: CNG.map(c => [c[0], c[1], 3.3]) }); g.add(pm); }
    // родопсин: в двете мембрани на всеки диск, цитоплазмената страна към междудисковото пространство
    const slots = []; DX.forEach((x, di) => [-1, 1].forEach(s => { const ny = lo ? 3 : 4, nz = lo ? 2 : 3; for (let a = 0; a < ny; a++) for (let b = 0; b < nz; b++) {
      const y = YR - 8 - a * (YR - YB - 15) / (ny - 1) + (R() - 0.5) * 3, z = -DDp / 2 + 6 + b * (DDp - 12) / Math.max(1, nz - 1) + (R() - 0.5) * 3;
      if (di === 0 && s > 0 && Math.abs(y + 36) < 7 && z > 2) continue; slots.push([x + s * LUM, y, z, s, di]); } }));
    // отвори в двуслоя под всеки родопсин (и под R*): иначе белтъкът се вижда на парчета между липидните глави.
    // Мембраната е завъртяна на ±90° около z: локалното x = s·(y − средата), локалното z = z.
    const YM = (YR + YB) / 2, holesOf = (di, sd) => slots.filter(p => p[4] === di && p[3] === sd).map(p => [sd * (p[1] - YM), p[2], 2.3]).concat(di === 0 && sd > 0 ? [[-36 - YM, 8, 2.5]] : []);
    // дискове: две мембрани + ръб (полуцилиндър)
    const rimSh = new T.Shape(); rimSh.absarc(0, 0, LUM + 2.35, 0, Math.PI, false); rimSh.absarc(0, 0, LUM - 2.35, Math.PI, 0, true);
    const rimG = new T.ExtrudeGeometry(rimSh, { depth: DDp, bevelEnabled: false, curveSegments: 18 }); rimG.translate(0, 0, -DDp / 2);
    const rimM = S1 && S1.wet ? S1.wet(T, S1.C.head[1], { roughness: 0.6 }) : physMat(T, COL.mem, {}, real);
    ctx.discM = [];
    DX.forEach((x, di) => { const rim = new T.Mesh(rimG, rimM); rim.position.set(x, YR, 0); g.add(rim);
      [-1, 1].forEach(s => { if (!S1) return; const mm = S1.membrane(T, { w: YR - YB, d: DDp, sp: lo ? 1.35 : 1.12, holes: holesOf(di, s) }); mm.rotation.z = s * Math.PI / 2; mm.position.set(x + s * LUM, (YR + YB) / 2, 0); g.add(mm); ctx.discM.push(mm); }); });
    const rhoM = molM(T, real, { emissive: lin(T, COL.rho), emissiveIntensity: 0.1 });
    const rho = new T.InstancedMesh(paintGeo(T, lumpy(T, 1, 0, 0, 0, 3, 2.1, 3.6, 2.0, 0.12), COL.rho), rhoM, slots.length);
    slots.forEach((p, i) => { _q[0].setFromAxisAngle(_v[0].set(0, 0, 1), p[3] > 0 ? Math.PI / 2 : -Math.PI / 2); _q[1].setFromAxisAngle(_v[0].set(0, 1, 0), i * 2.3); _q[0].multiply(_q[1]); _v.s.set(1, 1, 1); _m[0].compose(_v[1].set(p[0], p[1], p[2]), _q[0], _v.s); rho.setMatrixAt(i, _m[0]); });
    rho.instanceMatrix.needsUpdate = true; g.add(rho); ctx.rhoI = rho;
    // активен комплекс R*·Gt на дясната мембрана на първия диск (цитозолът е към +x → файловото −y сочи към +x)
    const cx = DX[0] + LUM, cy = -36, cz = 8, cpx = new T.Group(); cpx.position.set(cx, cy, cz); cpx.rotation.z = Math.PI / 2; g.add(cpx); ctx.cpx = cpx;
    ctx.rStarM = molM(T, real, { emissive: lin(T, COL.rho), emissiveIntensity: 0.2 });
    const gtM = molM(T, real, { emissive: lin(T, COL.gt), emissiveIntensity: 0.08 });
    const rs = new T.Mesh(paintGeo(T, lumpy(T, 1, -0.7, -0.4, -1.2, 3, 2.1, 3.6, 2.0, 0.12), COL.rho), ctx.rStarM); cpx.add(rs);
    const gts = [lumpy(T, 1, 1.3, -4.2, -0.8, 5, 3.2, 2.6, 3.4, 0.1), lumpy(T, 1, -0.2, -5.6, 1.8, 6, 2.9, 2.4, 2.4, 0.1), lumpy(T, 1, -0.8, -5.6, 2.8, 7, 1.2, 2.6, 1.0, 0.1)].map(ge => new T.Mesh(paintGeo(T, ge, COL.gt), gtM));
    gts.forEach(m => cpx.add(m));
    // свободни Gα*·GTP (брой ∝ PDE*) по повърхността на диска към PDE; PDE6 и GC — процедурни
    const gaG = paintGeo(T, lumpy(T, 1, 0, 0, 0, 5, 3.0, 2.4, 3.2, 0.1), COL.gt);
    ctx.gaP = pool(T, g, gaG, gtM, 8, 0);
    const pdeM = molM(T, real, { emissive: lin(T, COL.pde), emissiveIntensity: 0.1 }); ctx.pdeM = pdeM;
    const pdeGeo = () => paintGeo(T, merge(T, [lumpy(T, 1, 0, 3.6, 0, 11, 2.2, 3.4, 2.4, 0.1), lumpy(T, 1, 0.4, -3.4, 0.6, 12, 2.3, 3.3, 2.3, 0.1), lumpy(T, 1, -1.2, 0, -1.5, 13, 1.1, 1.6, 1.1, 0.1)]), COL.pde);
    ctx.pdes = [[DX[0] + LUM + 2.35 + 2.6, -54, -3], [DX[1] - LUM - 2.35 - 2.6, -44, 7]].map(p => { const m = new T.Mesh(pdeGeo(), pdeM); m.position.set(p[0], p[1], p[2]); m.rotation.x = 0.4; g.add(m); return m; });
    ctx.gcM = molM(T, real, { emissive: lin(T, COL.pde), emissiveIntensity: 0.1 });
    const gc = new T.Mesh(paintGeo(T, merge(T, [lumpy(T, 1, 0, 0, -1.4, 21, 1.4, 2.6, 1.4, 0.1), lumpy(T, 1, 0, 0, 1.4, 22, 1.4, 2.6, 1.4, 0.1), lumpy(T, 1, -4.4, 0, 0, 23, 2.6, 2.4, 3.2, 0.1)]), COL.pde), ctx.gcM);
    gc.position.set(DX[1] - LUM, -27, -9); g.add(gc); ctx.gcPos = gc.position;
    // PDB (Реалистичен): родопсин = gpcr_r, трансдуцин = gpcr_ga/gb/gg (заместители)
    if (real) {
      ld(ctx, T, "m/mol/gpcr_r.txt").then(ge => { if (!ge || ctx.dead) return; recolor(T, ge, COL.rho); ge.computeVertexNormals(); const old = rho.geometry; rho.geometry = ge; old.dispose(); const g2 = ge.clone(); const o2 = rs.geometry; rs.geometry = g2; o2.dispose(); }).catch(() => {});
      Promise.all(["gpcr_ga", "gpcr_gb", "gpcr_gg"].map(n => ld(ctx, T, "m/mol/" + n + ".txt"))).then(gs => { if (ctx.dead || gs.some(x => !x)) return;
        gs.forEach((ge, k) => { recolor(T, ge, COL.gt); ge.computeVertexNormals(); const o = gts[k].geometry; gts[k].geometry = ge; o.dispose(); });
        const ga = gs[0].clone(); ga.computeBoundingBox(); const c = ga.boundingBox.getCenter(new T.Vector3()); ga.translate(-c.x, -c.y, -c.z); const o = ctx.gaP.m.geometry; ctx.gaP.m.geometry = ga; o.dispose(); }).catch(() => {});
    }
    // CNG канали (тетрамер, пора в цвета на Na⁺; отворени ∝ opn)
    ctx.cng = CNG.map(c => { const p = S1 && S1.protein ? S1.protein(T, null, { pore: { ion: "na", r: 0.9, y0: -2.6, y1: 2.6 }, open: 0.6, fallback: { r: 2.9, h: 7.6, n: 4, lump: 0.16 } }) : new T.Group(); p.position.set(c[0], 0.6, c[1]); g.add(p); if (S1) tintP(T, p, COL.na); return p; });
    // йони и cGMP
    ctx.ioN = S1 ? S1.ions(T, "na", 70) : null; ctx.ioC = S1 ? S1.ions(T, "ca", 24) : null; [ctx.ioN, ctx.ioC].forEach(o => o && g.add(o));
    const home = (n, ca) => { const a = []; for (let i = 0; i < n; i++) a.push({ x: -56 + R() * 112, y: 5 + R() * 13, z: -DDp / 2 + 2 + R() * (DDp - 4), s: 1, bx: 0, by: 0, bz: 0, ph: R() * 6.28 }); a.forEach(o => { o.bx = o.x; o.by = o.y; o.bz = o.z; }); void ca; return a; };
    ctx.nH = home(lo ? 30 : 44); ctx.cH = home(8);
    ctx.nSt = []; ctx.cSt = []; for (let i = 0; i < 24; i++) ctx.nSt.push({ c: i % 3, ph: R(), j: R() * 6.28, x: 0, y: 0, z: 0, s: 0 }); for (let i = 0; i < 12; i++) ctx.cSt.push({ c: i % 3, ph: R(), j: R() * 6.28, x: 0, y: 0, z: 0, s: 0 });
    ctx.nBuf = ctx.nH.concat(ctx.nSt); ctx.cBuf = ctx.cH.concat(ctx.cSt);
    const cg = merge(T, [sph(T, 0.55, -0.35, 0, 0, 8), sph(T, 0.42, 0.4, 0.15, 0, 8), sph(T, 0.3, 0.75, -0.25, 0, 6)]);
    ctx.cgP = pool(T, g, cg, physMat(T, COL.cgmp, { roughness: 0.55, emissive: lin(T, COL.cgmp), emissiveIntensity: 0.15 }, real), 90, 1);
    ctx.cgS = []; const gaps = [[-25, -7], [7, 25], [-56, -39], [39, 56]];
    for (let i = 0; i < 90; i++) { const gp = gaps[i % 4], top = R() < 0.3; ctx.cgS.push([gp[0] + R() * (gp[1] - gp[0]), top ? -5 - R() * 9 : -16 - R() * 44, -DDp / 2 + 2 + R() * (DDp - 4), R() * 6.28]); }
    // фотон по оста на пръчицата → R*
    ctx.phM = new T.Mesh(new T.SphereGeometry(1, 10, 8), glowMat(T, COL.light, 0.9)); ctx.phM.scale.set(3, 0.5, 0.5); ctx.phM.renderOrder = 8; g.add(ctx.phM);
    const sc = scaleBar(T, 10, "10 nm", 1.4); if (sc) { sc.position.set(-56, YB - 6, DDp / 2); g.add(sc); }
    ctx.oA = { rho: new T.Vector3(DX[1] + LUM + 3, -50, 12), gt: new T.Vector3(cx + 7.5, cy + 1, cz + 3), pde: new T.Vector3(DX[0] + LUM + 7, -60, -3), cgmp: new T.Vector3(16, -38, 8), cng: new T.Vector3(-16, 7.5, 3) };
  }
  function updRod(ctx, V, dt, t) {
    const T = ctx.T, nR = clamp(lg10(V.Rh + 1) / 4, 0, 1), nP = clamp(lg10(V.PDE + 1) / 6, 0, 1), opn = clamp(V.opn / 0.794, 0, 1.2), fI = clamp(Math.abs(V.Icng) / 35, 0, 1.2), v = _v[0];
    ctx.rStarM.emissiveIntensity = 0.12 + 0.9 * nR * (0.6 + 0.4 * Math.sin(t * 6)); ctx.pdeM.emissiveIntensity = 0.08 + 0.7 * nP; ctx.gcM.emissiveIntensity = 0.06 + 0.6 * clamp((400 - V.Ca) / 380, 0, 1);
    ctx.cng.forEach(c => c.userData.setGate && c.userData.setGate(clamp(opn, 0, 1)));
    // фотон: честота ∝ log Jeff
    const per = clamp(3.2 - 0.5 * lg10(V.Jeff + 1), 0.35, 3.2), u = (t % per) / per; ctx.phM.visible = V.Jeff > 0.05 && u < 0.5; ctx.phM.position.set(-62 + (DX[0] + LUM + 2 + 62) * (u / 0.5), -36, 8);
    // Gα* от комплекса към PDE (брой ∝ log PDE*)
    const nG = Math.round(1 + 6 * nP), Pd = ctx.pdes[0].position;
    for (let i = 0; i < nG; i++) { const w = ((i / nG) + t * 0.12) % 1; v.set(DX[0] + LUM + 2.35 + 2.8, -40 + (Pd.y + 3 - -40) * w, 7 + (Pd.z + 2 - 7) * w + Math.sin(w * 6 + i) * 1.2); _q[0].setFromAxisAngle(_v[1].set(0, 0, 1), Math.PI / 2); put(ctx.gaP, v, 1, _q[0]); }
    endP(ctx.gaP);
    // cGMP: брой ∝ cG (4 µM на тъмно = пълен брой); част са на CNG устията ∝ opn
    const nC = Math.round(clamp(V.cG / 4, 0, 1.2) * 75), P = ctx.cgP;
    for (let i = 0; i < nC; i++) { const s = ctx.cgS[i]; v.set(s[0] + 1.5 * Math.sin(t * 0.7 + s[3]), s[1] + 1.5 * Math.cos(t * 0.6 + s[3] * 1.3), s[2] + 1.5 * Math.sin(t * 0.5 + s[3] * 0.7)); _q[0].setFromAxisAngle(_v[1].set(0.3, 1, 0.2).normalize(), t + s[3]); put(P, v, 1, _q[0]); }
    const nB = Math.round(4 * clamp(opn, 0, 1)); for (let k = 0; k < 3; k++) for (let j = 0; j < nB; j++) { const c = CNG[k], a = j * 1.57 + 0.4; v.set(c[0] + 2.4 * Math.cos(a), -4.6, c[1] + 2.4 * Math.sin(a)); put(P, v, 0.9); }
    endP(P);
    // Na⁺ и Ca²⁺: отвън (горе) през порите надолу в цитозола; брой ∝ |Icng|
    const flow = (St, nOn, Hm, sp) => { for (let i = 0; i < St.length; i++) { const s = St[i]; if (i >= nOn) { s.s = 0; continue; } const c = CNG[s.c], w = (s.ph + t * sp) % 1;
      if (w < 0.35) { const k = w / 0.35; s.x = c[0] + 6 * Math.cos(s.j) * (1 - k); s.y = 14 - 11 * k; s.z = c[1] + 6 * Math.sin(s.j) * (1 - k); }
      else if (w < 0.6) { const k = (w - 0.35) / 0.25; s.x = c[0]; s.y = 3 - 9 * k; s.z = c[1]; }
      else { const k = (w - 0.6) / 0.4; s.x = c[0] + 9 * Math.cos(s.j) * k; s.y = -6 - 8 * k; s.z = c[1] + 7 * Math.sin(s.j) * k; }
      s.s = Math.min(1, (1 - w) * 6); }
      for (let i = 0; i < Hm.length; i++) { const h = Hm[i]; h.x = h.bx + 1.2 * Math.sin(t * 0.8 + h.ph); h.y = h.by + 0.8 * Math.cos(t * 0.7 + h.ph); h.z = h.bz + 1.2 * Math.sin(t * 0.6 + h.ph * 1.3); } };
    flow(ctx.nSt, Math.round(24 * fI), ctx.nH, 0.32); flow(ctx.cSt, Math.round(10 * fI), ctx.cH, 0.27);
    if (ctx.ioN) ctx.ioN.put(ctx.nBuf); if (ctx.ioC) ctx.ioC.put(ctx.cBuf);
  }

  // =====================================================================================
  // НИВО 6: СФЕРУЛА НА ПРЪЧИЦАТА (1 ед. = 50 nm; срез z = 0). Джобът е отгоре; в него — ON-биполярен дендрит и два хоризонтални израстъка
  // =====================================================================================
  function buildSyn(ctx, T, G) {
    const g = lvl(ctx, G, "syn"), real = ctx.real, lo = ctx.low, R = RNG(19), sg = lo ? 40 : 64;
    // профил на сферулата [r, y] (затворен): аксон отдолу, издутина, джоб отгоре
    const pr = [[0.01, -52], [3.2, -52], [3.4, -36], [9, -30], [20, -24], [27, -14], [29, -4], [27.5, 6], [22, 14], [14, 18.5], [10.5, 17.5], [8.6, 13], [7.6, 6], [6.2, 2.2], [3, 1.2], [0.01, 1.0]];
    ctx.sU = { uV: { value: 0 } };
    const grain = canvasTex(T, 256, 256, (c, w, h) => { c.fillStyle = "#cfc6d0"; c.fillRect(0, 0, w, h); const r = RNG(23); for (let i = 0; i < 2600; i++) { c.fillStyle = "rgba(" + (r() < 0.55 ? "70,52,72," : "236,226,236,") + (0.1 + 0.25 * r()) + ")"; c.beginPath(); c.arc(r() * w, r() * h, 0.5 + r() * 1.8, 0, 6.3); c.fill(); } });
    grain.wrapS = grain.wrapT = T.RepeatWrapping; grain.repeat.set(6, 5);
    ctx.sphM = physMat(T, 0x8f87b4, { map: grain, bumpMap: grain, bumpScale: 0.25, roughness: 0.62, side: T.DoubleSide, clearcoat: real ? 0.35 : 0, emissive: lin(T, 0x3b2a4a), emissiveIntensity: 0.2 }, real);
    // мембрана с дебелина (≈ 20 nm, ×4 за четимост): външен контур + отместване навътре; разрезът показва вътрешността
    const shp = pr.slice(), inn = []; for (let i = 0; i < pr.length; i++) { const a = pr[Math.max(0, i - 1)], b = pr[Math.min(pr.length - 1, i + 1)], dx = b[0] - a[0], dy = b[1] - a[1], l = Math.hypot(dx, dy) || 1; inn.push([Math.max(0.01, pr[i][0] - 0.45 * dy / l), pr[i][1] + 0.45 * dx / l]); }
    for (let i = inn.length - 1; i >= 0; i--) shp.push(inn[i]);
    const geo = revHalf(T, shp, sg); geo.rotateZ(Math.PI / 2); // ос x → ос y
    { const q = geo.attributes.position; for (let i = 0; i < q.count; i++) { const x = q.getX(i), y = q.getY(i), z = q.getZ(i), a = Math.atan2(z, x), w = sstep(3, -9, y), f = 1 + w * (0.045 * Math.sin(3 * a + y * 0.21) + 0.03 * Math.sin(5 * a - y * 0.34 + 1.3)); q.setX(i, x * f); q.setZ(i, z * f); }
      const uv = new Float32Array(q.count * 2); for (let i = 0; i < q.count; i++) { uv[2 * i] = (Math.atan2(q.getZ(i), q.getX(i)) + Math.PI) / Math.PI * 1.6; uv[2 * i + 1] = q.getY(i) / 30; } geo.setAttribute("uv", new T.BufferAttribute(uv, 2)); }
    const spm = new T.Mesh(geo, ctx.sphM); g.add(spm);
    // отрязан фон: външен плексиформен слой (нервопил) със съседни сферули и срязани израстъци
    const ntx = canvasTex(T, 256, 256, (c, w, h) => { c.fillStyle = "#4a3c4a"; c.fillRect(0, 0, w, h); const r = RNG(31); for (let i = 0; i < 1500; i++) { c.fillStyle = "rgba(" + (r() < 0.5 ? "128,104,128," : "28,20,28,") + (0.15 + 0.3 * r()) + ")"; c.beginPath(); c.arc(r() * w, r() * h, 0.6 + r() * 2.4, 0, 6.3); c.fill(); } });
    ntx.wrapS = ntx.wrapT = T.RepeatWrapping; ntx.repeat.set(4, 2.6);
    const bk = new T.Mesh(new T.BoxGeometry(300, 190, 8), physMat(T, 0xffffff, { map: ntx, bumpMap: ntx, bumpScale: 0.4, roughness: 0.85, clearcoat: 0 }, real)); bk.position.set(0, -10, -44); g.add(bk);
    [[-62, -24, -38, 17], [60, 2, -38, 15], [34, -82, -39, 13]].forEach(([x, y, z, r], k) => { const n = new T.Mesh(lumpy(T, 1, 0, 0, 0, 40 + k, r, r * 0.92, r * 0.5, 0.05, 28), ctx.sphM); n.position.set(x, y, z); g.add(n); });
    { const R2 = RNG(57), bipM2 = physMat(T, COL.bip, { roughness: 0.75, clearcoat: 0, color: lin(T, 0x3a5684) }, real), horM2 = physMat(T, COL.hor, { roughness: 0.75, clearcoat: 0, color: lin(T, 0x6c7078) }, real), cs = [[], []];
      for (let k = 0; k < 60; k++) { let x, y; do { x = -140 + R2() * 280; y = -95 + R2() * 170; } while (Math.hypot(x / 1.1, (y + 14) / 1.35) < 36); const r = 0.8 + R2() * 1.6; cs[k % 2].push(cyl(T, [x, y, -41], [x, y, -39.6], r, r, 14)); }
      g.add(new T.Mesh(merge(T, cs[0]), bipM2), new T.Mesh(merge(T, cs[1]), horM2)); }
    // лента: плоча 30 nm × 400 nm, перпендикулярна на среза, закотвена в дъното на джоба; везикули по двете страни
    const rib = new T.Mesh(new T.BoxGeometry(0.7, 8.4, 9), physMat(T, COL.ribbon, { roughness: 0.4, emissive: lin(T, COL.ribbon), emissiveIntensity: 0.12 }, real)); rib.position.set(0, -4.4, -4.6); g.add(rib);
    const arc = new T.Mesh(new T.BoxGeometry(1.6, 0.8, 9.2), physMat(T, 0x7a2a4a, { roughness: 0.5 }, real)); arc.position.set(0, 0.2, -4.6); g.add(arc);
    const vesG = new T.SphereGeometry(0.46, 12, 9), vesM = physMat(T, 0x8d9be6, { roughness: 0.25, transparent: true, opacity: 0.75, clearcoat: 0.6, emissive: lin(T, COL.glu), emissiveIntensity: 0.15 }, real);
    const ves = []; for (let y = -8; y < -0.6; y += 1.0) for (let z = -8.6; z < -0.6; z += 1.0) [-1, 1].forEach(s => ves.push([s * 0.85, y + (R() - 0.5) * 0.2, z + (R() - 0.5) * 0.2]));
    for (let i = 0; i < (lo ? 60 : 120); i++) { const a = R() * Math.PI * 2, r = 3 + R() * 18, y = -26 + R() * 22; ves.push([r * Math.cos(a), y, -Math.abs(r * Math.sin(a)) - 0.6]); }
    const vI = new T.InstancedMesh(vesG, vesM, ves.length); ves.forEach((p, i) => { _m[0].makeTranslation(p[0], p[1], p[2]); vI.setMatrixAt(i, _m[0]); }); vI.instanceMatrix.needsUpdate = true; g.add(vI); ctx.vesM = vesM;
    // Ca²⁺ канали (Cav1.4) от двете страни на основата на лентата
    const cavM = physMat(T, COL.ca, { roughness: 0.45, emissive: lin(T, COL.ca), emissiveIntensity: 0.15 }, real);
    [[-1.4, -2.5], [1.4, -2.5], [-1.4, -6.2], [1.4, -6.2]].forEach(p => { const c = new T.Mesh(lumpy(T, 1, 0, 0, 0, p[1] * 7, 0.45, 0.55, 0.45, 0.12, 12), cavM); c.position.set(p[0], 1.35, p[1]); g.add(c); });
    // ON-биполярен дендрит (централен, най-дълбоко в джоба) и два хоризонтални израстъка (странично, до лентата)
    ctx.onM = physMat(T, COL.bip, { roughness: 0.45, emissive: lin(T, COL.bip), emissiveIntensity: 0.1 }, real);
    g.add(new T.Mesh(merge(T, [tube(T, [[0.5, 46, -3.5], [0.4, 30, -3.2], [0, 16, -3.2], [0, 7.2, -3.4]], 1.1, 30, 12), lumpy(T, 1, 0, 6.4, -3.4, 4, 1.7, 1.9, 1.7, 0.05, 18)]), ctx.onM));
    const hM = physMat(T, COL.hor, { roughness: 0.5 }, real);
    [-1, 1].forEach(s => g.add(new T.Mesh(merge(T, [tube(T, [[s * 34, 26, -6], [s * 20, 21, -5], [s * 9.5, 13, -4], [s * 3.6, 4.2, -3.2]], 1.15, 30, 12), lumpy(T, 1, s * 3.4, 3.6, -3.2, 6 + s, 1.9, 1.6, 2.2, 0.05, 18)]), hM)));
    // глутамат (частици) и Ca²⁺ (през каналите при деполяризация)
    ctx.gluP = pool(T, g, new T.SphereGeometry(0.17, 8, 6), physMat(T, COL.glu, { roughness: 0.5, emissive: lin(T, COL.glu), emissiveIntensity: 0.35 }, real), 140, 6); ctx.gluS = [];
    for (let i = 0; i < 140; i++) ctx.gluS.push([R() * 2 - 1, R(), -1 - R() * 7, R() * 6.28]);
    ctx.caP = pool(T, g, new T.SphereGeometry(0.22, 10, 8), physMat(T, COL.ca, { roughness: 0.6 }, real), 30, 6);
    const sc = scaleBar(T, 20, "1 µm", 2.2); if (sc) { sc.position.set(-62, -56, 2); g.add(sc); }
    ctx.yA = { rod: new T.Vector3(-20, -18, 0.5), ribbon: new T.Vector3(0, -8.6, 0.5), glu: new T.Vector3(1.8, 4.2, 0.5), onb: new T.Vector3(1.4, 22, -2) };
  }
  function updSyn(ctx, V, dt, t) {
    const gl = clamp(V.glu / 100, 0, 1.2), v = _v[0];
    vcol(ctx.T, V.Vm, _v.c); ctx.sphM.color.copy(_v.c); ctx.sphM.emissive.copy(_v.c).multiplyScalar(0.35);
    ctx.onM.emissiveIntensity = 0.06 + 0.7 * clamp(V.onB / 100, 0, 1); ctx.vesM.emissiveIntensity = 0.08 + 0.3 * gl;
    // глутамат: от основата на лентата нагоре в джоба към дендритите
    const n = Math.round(140 * clamp(gl, 0, 1)), P = ctx.gluP;
    for (let i = 0; i < n; i++) { const s = ctx.gluS[i], u = (s[1] + t * 0.25) % 1; v.set(s[0] * (0.6 + 3.2 * u) + 0.4 * Math.sin(t * 3 + s[3]), 1.6 + 5.2 * u, s[2] * (1 - 0.3 * u) - 0.4); put(P, v, Math.min(1, (1 - u) * 4, u * 10)); }
    endP(P);
    const nc = Math.round(30 * clamp(gl, 0, 1)), C = ctx.caP;
    for (let i = 0; i < nc; i++) { const u = ((i * 0.37) + t * 0.5) % 1, sd = i % 2 ? 1 : -1; v.set(sd * (1.4 + 0.5 * Math.sin(i)), 2.6 - 4.6 * u, -2.5 - 3.7 * ((i * 0.61) % 1)); put(C, v, Math.min(1, (1 - u) * 5)); }
    endP(C);
  }

  // =====================================================================================
  // НИВО 7: ВЪТРЕШНО УХО (1 ед. = 0,5 mm). Охлюв в разрез с базиларна мембрана; развита мембрана (35 mm, ширина ×3) с бягаща вълна;
  // космена клетка в увеличение над пика; полукръгли канали с купула
  // =====================================================================================
  const XB0 = -15, YE = -21;
  // костен лабиринт ORG "labyr" (mr_wang, CC BY) в собствените му единици: охлюв с ос +x (връх при x ≈ 0,1), център (y, z) = (1,068; 0,014);
  // базалният завой започва при θ ≈ −0,8 (θ = atan2(Δy, Δz)) и върви към върха с намаляващ θ; ампулата на латералния канал ≈ (0,3; 1,52; 1,27)
  const LS = 9.0, LROT = [0.18, Math.PI / 2 - 0.42, 0], COC_C = [-0.45, 1.068, 0.014], LABP = [-26, 0, 0], AMP = [0.3, 1.52, 1.27], AMPN = [0.83, 0, 0.56];
  function cochM(u, o) { const th = -0.8 - u * 2.6 * 2 * Math.PI, r = 0.68 - 0.56 * Math.pow(u, 0.8); return o.set(-0.8 + 0.88 * Math.pow(u, 0.9), 1.068 + r * Math.sin(th), 0.014 + r * Math.cos(th)); }
  function labFb(T, lo) { // резервна процедурна кост в рамката на модела (ако GLB не се зареди)
    const pts = []; for (let i = 0; i <= 90; i++) pts.push(cochM(i / 90, new T.Vector3()));
    const parts = [taperTube(T, pts, lo ? 90 : 150, lo ? 10 : 14, u => 0.27 - 0.16 * u), lumpy(T, 1, -0.36, 1.4, 1.0, 4, 0.5, 0.42, 0.4, 0.05, 20)];
    [{ c: [-0.305, 1.53, 2.144], ax: [0, 1, 0], r: 0.83, a0: -1.2 }, { c: [-0.38, 2.822, 0.878], ax: [0, 0, 1], r: 0.906, a0: -1.6 }, { c: [-0.995, 2.03, 2.058], ax: [1, 0, 0], r: 1.0, a0: 2.6 }]
      .forEach(C => parts.push(tube(T, canPts(T, C, 40), 0.08, lo ? 60 : 90, lo ? 8 : 10)));
    return merge(T, parts);
  }
  const WAVE_VS = (dirY) => vs => vs.replace("#include <common>", "#include <common>\nuniform float uP; uniform float uT; uniform float uA; attribute float aS; varying float vEnv;")
    .replace("#include <begin_vertex>", "#include <begin_vertex>\n{float env = aS < uP ? exp(-pow((uP - aS) / 10.0, 2.0)) : exp(-pow((aS - uP) / 1.4, 2.0)); float ph = 6.2832 * 3.0 * pow(clamp(aS / max(uP, 0.6), 0.0, 1.5), 1.6); float d = uA * env * sin(uT - ph); transformed." + dirY + " += d; vEnv = env;}");
  const WAVE_FS = fs => fs.replace("#include <common>", "#include <common>\nvarying float vEnv;").replace("#include <emissivemap_fragment>", "#include <emissivemap_fragment>\n{float e = vEnv * vEnv; diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.75, 0.05, 0.05), 0.6 * e); totalEmissiveRadiance += vec3(0.75, 0.04, 0.04) * 0.55 * e;}");
  function buildEar(ctx, T, G) {
    const g = lvl(ctx, G, "ear"), real = ctx.real, lo = ctx.low, R = RNG(13);
    ctx.wU = { uP: { value: 21 }, uT: { value: 0 }, uA: { value: 2.4 } }; ctx.wU2 = { uP: ctx.wU.uP, uT: ctx.wU.uT, uA: { value: 0.05 } };
    const lab = new T.Group(); lab.scale.setScalar(LS); lab.rotation.fromArray(LROT); g.add(lab); ctx.lab = lab;
    lab.position.fromArray(LABP).sub(new T.Vector3().fromArray(COC_C).multiplyScalar(LS).applyEuler(lab.rotation));
    const boneM = (real && window.S1K && S1K.wet ? S1K.wet(T, COL.bone, { transparent: true, opacity: 0.4, depthWrite: false, side: T.DoubleSide, roughness: 0.55, rep: 1.6 }) : null)
      || physMat(T, COL.bone, { roughness: 0.6, transparent: true, opacity: 0.4, depthWrite: false, side: T.DoubleSide }, real);
    ctx.boneM = boneM;
    const fb = () => { if (ctx.dead || ctx.labBone) return; const m = new T.Mesh(labFb(T, lo), boneM); m.renderOrder = 5; lab.add(m); ctx.labBone = m; };
    if (window.ORG && ORG.load) ORG.load("labyr").then(o => { if (ctx.dead) { o.userData.dispose(); return; }
      o.traverse(m => { if (!m.isMesh) return; const om = m.material; ["map", "normalMap", "roughnessMap", "aoMap"].forEach(k => om[k] && om[k].dispose()); om.dispose(); m.material = boneM; m.renderOrder = 5; });
      ctx.labD = () => o.traverse(m => { if (m.isMesh) m.geometry.dispose(); });
      if (ctx.labBone) { lab.remove(ctx.labBone); ctx.labBone.geometry.dispose(); } ctx.labBone = o; lab.add(o); ctx.labOK = true; if (ctx.si >= 0 && LVL[ctx.si] === "ear") setLevel(ctx, ctx.si, true);
    }).catch(e => { if (!ctx.dead) { console.warn("senses-3d: labyr", e && e.message); fb(); } }); else fb();
    // базиларна мембрана в охлюва (лента по спиралата; вълната е по оста +x на модела)
    { const n = lo ? 160 : 260, P = [], S = [], I = [], c = new T.Vector3();
      for (let i = 0; i <= n; i++) { const u = i / n, th = -0.8 - u * 2.6 * 2 * Math.PI, w = 0.2 * (1 - 0.45 * u); cochM(u, c); for (let j = 0; j < 3; j++) { const k = j - 1; P.push(c.x, c.y + Math.sin(th) * k * w, c.z + Math.cos(th) * k * w); S.push(35 * u); } }
      for (let i = 0; i < n; i++) for (let j = 0; j < 2; j++) { const a = i * 3 + j, b = a + 3; I.push(a, b, a + 1, b, b + 1, a + 1); }
      const bg = new T.BufferGeometry(); bg.setAttribute("position", new T.Float32BufferAttribute(P, 3)); bg.setAttribute("aS", new T.Float32BufferAttribute(S, 1)); bg.setIndex(I); bg.computeVertexNormals();
      const bm = physMat(T, COL.bm, { roughness: 0.45, side: T.DoubleSide, emissive: lin(T, COL.bm), emissiveIntensity: 0.12 }, real); patch(bm, "bmc", ctx.wU2, WAVE_VS("x"), WAVE_FS);
      const mm = new T.Mesh(bg, bm); mm.renderOrder = 4; lab.add(mm); }
    // купула в ампулата на латералния канал (огъване ∝ cup); криста с космени клетки
    { const p = new T.Vector3().fromArray(AMP), tg = new T.Vector3().fromArray(AMPN).normalize();
      ctx.cU = { uB: { value: 0 } };
      const cg = new T.SphereGeometry(1.45, 24, 12); cg.scale(1, 0.14, 1);
      const cm = physMat(T, COL.cup, { roughness: 0.2, transparent: true, opacity: 0.65, side: T.DoubleSide, depthWrite: false, emissive: lin(T, COL.cup), emissiveIntensity: 0.25 }, real);
      patch(cm, "cup", ctx.cU, vs => vs.replace("#include <common>", "#include <common>\nuniform float uB;").replace("#include <begin_vertex>", "#include <begin_vertex>\n{float q = dot(transformed.xz, transformed.xz) / 2.1; transformed.y += uB * max(0.0, 1.0 - q);}"), null);
      const cup = new T.Mesh(cg, cm); cup.position.copy(p); cup.quaternion.setFromUnitVectors(new T.Vector3(0, 1, 0), tg); cup.scale.setScalar(0.12); cup.renderOrder = 6; lab.add(cup);
      const cr = new T.Mesh(lumpy(T, 1, 0, 0, 0, 3, 1.0, 0.45, 0.6, 0.08, 14), physMat(T, COL.hair, { roughness: 0.45 }, real)); cr.scale.setScalar(0.12); cr.position.copy(p); cr.position.y -= 0.15; cr.quaternion.copy(cup.quaternion); lab.add(cr);
      // вестибуларен нерв от ампулата медиално към вътрешния слухов канал; импулси ∝ fVest
      const nv = [p.clone().add(new T.Vector3(0, -0.14, 0)), new T.Vector3(0.05, 1.22, 0.92), new T.Vector3(-0.55, 1.12, 0.45), new T.Vector3(-1.1, 1.08, 0.1), new T.Vector3(-1.7, 1.05, -0.2)];
      lab.add(new T.Mesh(tube(T, nv, 0.05, 40, 10), physMat(T, 0x8c7f99, { roughness: 0.5 }, real)));
      ctx.nvPath = new T.CatmullRomCurve3(nv); ctx.nvPts = ctx.nvPath.getSpacedPoints(60); ctx.cupP = p.clone();
      ctx.impP = pool(T, lab, new T.SphereGeometry(1, 10, 8), physMat(T, COL.imp, { roughness: 0.4, emissive: lin(T, COL.imp), emissiveIntensity: 0.6 }, real), 16, 7); }
    // развита базиларна мембрана: 35 mm (70 ед.), ширина 0,1 → 0,5 mm (×3), основа вляво
    { const nx = lo ? 160 : 280, P = [], S = [], I = [];
      for (let i = 0; i <= nx; i++) { const s = 35 * i / nx, w = (0.1 + 0.4 * s / 35) * 3 * 2 / 2; for (let j = 0; j < 4; j++) { P.push(XB0 + 2 * s, YE, (j / 3 - 0.5) * 2 * w); S.push(s); } }
      for (let i = 0; i < nx; i++) for (let j = 0; j < 3; j++) { const a = i * 4 + j, b = a + 4; I.push(a, a + 1, b, b, a + 1, b + 1); }
      const bg = new T.BufferGeometry(); bg.setAttribute("position", new T.Float32BufferAttribute(P, 3)); bg.setAttribute("aS", new T.Float32BufferAttribute(S, 1)); bg.setIndex(I); bg.computeVertexNormals();
      const bm = physMat(T, COL.bm, { roughness: 0.42, side: T.DoubleSide, emissive: lin(T, COL.bm), emissiveIntensity: 0.1 }, real); patch(bm, "bmu", ctx.wU, WAVE_VS("y"), WAVE_FS);
      g.add(new T.Mesh(bg, bm));
      // костни ръбове (спирална ламина отвътре, лигамент отвън) — тънки
      const lim = physMat(T, COL.bone, { roughness: 0.6 }, real);
      [-1, 1].forEach(s => { const pts = []; for (let i = 0; i <= 20; i++) { const sx = 35 * i / 20, w = (0.1 + 0.4 * sx / 35) * 3; pts.push([XB0 + 2 * sx, YE - 0.15, s * (w + 0.35)]); } g.add(new T.Mesh(tube(T, pts, 0.35, 60, 8), lim)); });
      // тонотопни марки: 20 kHz при основата, 1 kHz на 21 mm, 20 Hz при върха
      [["20 kHz", 0], ["1 kHz", 21], ["20 Hz", 35]].forEach(([s, mm]) => { const tx = txt(T, s, 2.2); if (tx) { tx.position.set(XB0 + 2 * mm, YE - 3.2, 2.5); g.add(tx); } const tk = new T.Mesh(new T.BoxGeometry(0.18, 1.4, 0.18), lim); tk.position.set(XB0 + 2 * mm, YE - 1.1, 2.2); g.add(tk); });
      const sc = scaleBar(T, 10, "5 mm", 1.6); if (sc) { sc.position.set(XB0 + 52, YE - 7.5, 2); g.add(sc); } }
    // космена клетка (увеличение ≈ ×170; 1 ед. ≈ 3 µm): тяло, кутикуларна плочка, стереоцилии на стъпала, K⁺
    { const hc = new T.Group(); hc.scale.setScalar(1.7); g.add(hc); ctx.hc = hc;
      const hm = physMat(T, COL.hair, { roughness: 0.42, clearcoat: real ? 0.5 : 0, emissive: lin(T, COL.hair), emissiveIntensity: 0.06 }, real); ctx.hcM = hm;
      const pr = []; for (let i = 0; i <= 18; i++) { const y = i / 18 * 9; pr.push(new T.Vector2(Math.max(0.02, 1.9 * Math.sin(Math.min(1, (y + 0.3) / 3.6) * Math.PI / 2) * (1 - 0.32 * sstep(3, 9, y)) + 0.05), y)); } pr.push(new T.Vector2(0.01, 9));
      const body = new T.Mesh(new T.LatheGeometry(pr, 28), hm); hc.add(body);
      const nuc = new T.Mesh(new T.SphereGeometry(0.85, 16, 12), physMat(T, 0x7c3a5c, { roughness: 0.6 }, real)); nuc.position.y = 2.6; hc.add(nuc);
      const bun = new T.Group(); bun.position.y = 9; hc.add(bun); ctx.bun = bun;
      const scM = physMat(T, 0xe8a0c0, { roughness: 0.35 }, real), parts = [];
      [1.0, 1.8, 2.8].forEach((h, r) => { for (let k = -3; k <= 3; k++) { const x = k * 0.32, z = (r - 1) * 0.42 - 0.06 * k * k; parts.push(cyl(T, [x, 0, z], [x, h, z], 0.1, 0.09, 6)); } });
      bun.add(new T.Mesh(merge(T, parts), scM));
      const sc = scaleBar(T, 3.3, "10 µm", 0.9); if (sc) { sc.position.set(3, 0, 0); hc.add(sc); }
      ctx.kI = window.S1K ? S1K.ions(T, "k", 24, { scale: 0.9 }) : null; if (ctx.kI) hc.add(ctx.kI);
      ctx.kS = []; for (let i = 0; i < 24; i++) ctx.kS.push({ ph: R(), j: (R() - 0.5) * 1.8, x: 0, y: 0, z: 0, s: 0 });
      ctx.lead = new T.Mesh(new T.CylinderGeometry(1, 1, 1, 6, 1, true), new T.MeshBasicMaterial({ color: lin(T, COL.hair), transparent: true, opacity: 0.35, depthWrite: false })); g.add(ctx.lead); }
    ctx.xPk = XB0 + 42;
    ctx.aA = { coch: new T.Vector3(-8, 4, 2), scc: new T.Vector3(14, 22, -5), bm: new T.Vector3(XB0 + 62, YE + 1.5, 1), hair: new T.Vector3(), k: new T.Vector3() };
  }
  function updEar(ctx, V, dt, t) {
    const U = ctx.wU, pk = clamp(V.xBM, 0, 35); U.uP.value += (pk - U.uP.value) * Math.min(1, dt * 3); U.uT.value = t * 2 * Math.PI * 0.9;
    // купула ∝ cup (°/s): огъване в посоката на ендолимфния поток
    ctx.cU.uB.value = clamp(V.cup / 120, -1, 1) * 0.9;
    // импулси по вестибуларния нерв ∝ fVest
    const ni = Math.round(clamp(V.fVest / 25, 0, 16)), v = _v[0], N = ctx.nvPts.length - 1;
    for (let i = 0; i < ni; i++) { const u = ((i / Math.max(1, ni)) + t * 0.22) % 1, f = u * N, k = Math.floor(f), w = f - k, a = ctx.nvPts[k], b = ctx.nvPts[Math.min(N, k + 1)]; v.set(a.x + (b.x - a.x) * w, a.y + (b.y - a.y) * w, a.z + (b.z - a.z) * w); put(ctx.impP, v, 0.045, null, 0.045); }
    endP(ctx.impP);
    // космена клетка над пика: огъване на снопчето ∝ вълната на това място; K⁺ влиза през върховете ∝ drvK
    const xp = XB0 + 2 * U.uP.value, cxp = clamp(xp, XB0 + 18, XB0 + 64), hc = ctx.hc; ctx.xPk = xp;
    hc.position.set(cxp, YE + 5.5, 0); const ph = Math.sin(U.uT.value - 6.2832 * 3.0), defl = 0.28 * ph; ctx.bun.rotation.z = -defl;
    const a = _v[1].set(xp, YE + 0.6, 0), b = _v[2].set(cxp, YE + 5.4, 0), d = _v[3].subVectors(b, a), L0 = d.length(); ctx.lead.position.addVectors(a, b).multiplyScalar(0.5); ctx.lead.quaternion.setFromUnitVectors(_v[4].set(0, 1, 0), d.normalize()); ctx.lead.scale.set(0.07, L0, 0.07);
    const open = clamp(0.15 + ph, 0, 1), sp = 0.25 * clamp(V.drvK / 150, 0.1, 1.5), nk = Math.round(24 * open);
    for (let i = 0; i < ctx.kS.length; i++) { const s = ctx.kS[i]; if (i >= nk) { s.s = 0; continue; } const u = (s.ph + t * sp) % 1;
      if (u < 0.4) { s.x = s.j + 1.4 * Math.sin(-defl); s.y = 9 + 4.6 - 4.2 * (u / 0.4); s.z = 0.3; } else { const k = (u - 0.4) / 0.6; s.x = s.j * (1 - k) * 0.8; s.y = 9 - 6 * k; s.z = 0.4 + 0.6 * Math.sin(i); } s.s = Math.min(1, (1 - u) * 5); }
    if (ctx.kI) ctx.kI.put(ctx.kS);
    ctx.hcM.emissiveIntensity = 0.05 + 0.25 * open;
    ctx.aA.hair.set(cxp + 4.5, YE + 10, 1); ctx.aA.k.set(cxp - 3, YE + 30, 0.5);
  }

  // ---------- камера по етапи [x, y, z, r, th, phi] ----------
  const FOC = [[0.05, 0.3, 1.9, 9.6, -1.0, 1.42], [-9, 0.5, 0, 62, 0.3, 1.45], [-8.6, 4.2, 0, 18, 0.22, 1.42], [0, 22.5, 0, 88, 0.5, 1.38], [-4, -27, 0, 128, 0.45, 1.3], [0, -12, 0, 132, 0.3, 1.42], [6, 3, 0, 112, 0.1, 1.3]];
  const PH = [1.12, 1.1, 1.15, 1.0, 1.15, 1.0, 1.0];

  // ---------- изграждане ----------
  function build(G, T, ctx, H) {
    H.ctx = ctx; ctx.H = H; ctx.T = T; ctx.dead = false; ctx.real = isReal(); ctx.low = LOW(); tmp(T); ctx.LV = {}; ctx.si = -1; ctx.zt = 1; ctx.t = 0; ctx.mk = {};
    if (ctx.real && typeof MK !== "undefined" && MK.env) { try { G.scene.environment = MK.env(T, G.ren); } catch (e) { /* без среда */ } }
    G.ren.toneMappingExposure = ctx.real ? 1.0 : 1.1; G.cam.near = 0.05; G.cam.far = 1200; G.cam.updateProjectionMatrix();
    const wrapEl = G.cv.parentElement, msg = document.createElement("div"); msg.style.cssText = "position:absolute;inset:0;display:flex;align-items:center;justify-content:center;color:var(--muted);pointer-events:none;z-index:1"; msg.textContent = TT(TX.load); wrapEl.appendChild(msg); ctx.msg = msg;
    [buildHead, buildEye, buildRet, buildRod, buildSyn, buildEar].forEach(f => { try { f(ctx, T, G); } catch (e) { console.error("senses-3d:", f.name, e); } });
    ctx.labP = []; for (let k = 0; k < 6; k++) ctx.labP.push(["", new T.Vector3()]); ctx.labOut = []; ctx.nmax = narrow() ? 4 : 5;
    ctx.V = Object.assign({}, S0, P0);
    Object.keys(ctx.LV).forEach(k => { ctx.LV[k].g.visible = false; });
    if (window.__SE_DBG) window.__seDbg = { ctx, T };
  }
  function readState(ctx) {
    let s = null; try { s = ctx.H.get ? ctx.H.get() : null; } catch (e) { s = null; } if (!s || !isFinite(s.dz) || !isFinite(s.cG)) s = MOCK(ctx);
    const V = ctx.V, p = s.p || P0, f = (x, d) => (isFinite(x) ? +x : d);
    Object.keys(S0).forEach(k => { V[k] = f(s[k], V[k]); });
    Object.keys(P0).forEach(k => { V[k] = f(p[k], V[k]); }); V.p = p;
    return V;
  }
  function setLevel(ctx, i, credOnly) {
    const lv = LVL[i], prev = credOnly ? lv : ctx.si >= 0 ? LVL[ctx.si] : null;
    Object.keys(ctx.LV).forEach(k => { ctx.LV[k].g.visible = k === lv; });
    if (credOnly) { /* само кредит */ } else if (prev && prev !== lv) { const deeper = DEPTH[lv] > DEPTH[prev] || (DEPTH[lv] === DEPTH[prev] && i > ctx.si); ctx.z0 = deeper ? 0.3 : 2.4; ctx.zt = 0; } else if (!prev) { ctx.zt = 1; }
    ctx.zF = ctx.zF || new ctx.T.Vector3(); const f = FOC[i]; ctx.zF.set(f[0], f[1], f[2]);
    const el = ctx.G.cv.closest(".stage-card"), lg = el && el.querySelector(".legend");
    if (lg) lg.innerHTML = legRows(i).map(([c, l, sh]) => `<span><i class="${sh || "dot"}" style="background:${c}"></i>${TT(l)}</span>`).join("");
    const wrap = ctx.G.cv.parentElement; if (wrap) { if (lv === "ear" && ctx.labOK && window.ORG && ORG.credit) { try { ORG.credit(wrap, ["labyr"]); } catch (e) { /* без кредит */ } }
      wrap.querySelectorAll(".credit3d:not(.org)").forEach(e => { e.style.display = lv === "head" ? "" : "none"; }); wrap.querySelectorAll(".credit3d.org").forEach(e => { e.style.display = lv === "ear" ? "" : "none"; }); }
  }
  function label(ctx, txt0, grp, local) { if (ctx.nl >= ctx.nmax || !local) return; const L0 = ctx.labP[ctx.nl++]; L0[0] = txt0; L0[1].copy(local); grp.localToWorld(L0[1]); ctx.labOut.push(L0); }
  function update(ctx, i, u, dt) {
    if (!ctx.LV) return; const V = readState(ctx), t = (ctx.t += dt);
    if (i !== ctx.si) { setLevel(ctx, i); ctx.si = i; }
    const lv = ctx.LV[LVL[i]]; if (!lv) return;
    if (ctx.zt < 1) { ctx.zt = Math.min(1, ctx.zt + dt / 1.25); const e = 1 - Math.pow(1 - ctx.zt, 3), kz = ctx.z0 + (1 - ctx.z0) * e; lv.g.scale.setScalar(lv.base * kz); lv.g.position.copy(ctx.zF).multiplyScalar(1 - kz); }
    else { lv.g.scale.setScalar(lv.base); lv.g.position.set(0, 0, 0); }
    const L0 = LVL[i];
    try { if (L0 === "head") updHead(ctx, V, dt, t); else if (L0 === "eye") updEye(ctx, V, dt, t); else if (L0 === "ret") updRet(ctx, V, dt, t); else if (L0 === "rod") updRod(ctx, V, dt, t); else if (L0 === "syn") updSyn(ctx, V, dt, t); else updEar(ctx, V, dt, t); }
    catch (e) { if (!ctx.err) { ctx.err = 1; console.warn("senses-3d: update", e && e.message); } }
    ctx.labOut.length = 0; ctx.nl = 0; if (ctx.zt < 0.92) return; lv.g.updateMatrixWorld(true);
    const g = lv.g, nw = ctx.nmax < 5;
    if (i === 0 && ctx.hA) { const A = ctx.hA, r = ctx.hR; label(ctx, TT(LB.eye), r, A.eye); label(ctx, TT(LB.obj) + " · " + fx(V.dist, V.dist < 1 ? 2 : 0) + " m", r, A.obj); label(ctx, TT(LB.ear), r, A.ear); label(ctx, TT(LB.snd) + " " + fx(V.fHz, 0) + " Hz", r, A.snd); }
    else if (i === 1 && ctx.eA) { const A = ctx.eA, e = ctx.eE; label(ctx, TT(LB.cornea), e, A.cornea); label(ctx, TT(LB.lens), e, A.lens); if (ctx.eHasGl) label(ctx, TT(LB.glasses) + " " + sgn(V.G, 2) + " D", e, A.glasses); label(ctx, TT(LB.focus), e, A.focus); if (!nw || !ctx.eHasGl) label(ctx, TT(LB.retina), e, A.retina); }
    else if (i === 2 && ctx.eA) { const A = ctx.eA, e = ctx.eE; label(ctx, TT(LB.cil), e, A.cil); label(ctx, TT(LB.zon), e, A.zon); label(ctx, TT(LB.lens) + " +" + fx(V.A, 1) + " D", e, A.lens3); label(ctx, TT(LB.pupil) + " " + fx(V.pup, 1) + " mm", e, A.pupil); }
    else if (i === 3 && ctx.rA) { const A = ctx.rA; label(ctx, TT(LB.gang), g, A.gang); label(ctx, TT(LB.bip), g, A.bip); label(ctx, TT(LB.rod), g, A.rod); label(ctx, TT(LB.cones), g, A.cones); }
    else if (i === 4 && ctx.oA) { const A = ctx.oA; label(ctx, TT(LB.rho), g, A.rho); label(ctx, TT(LB.gt), g, A.gt); label(ctx, "PDE", g, A.pde); label(ctx, TT(LB.cng), g, A.cng); if (!nw) label(ctx, "cGMP", g, A.cgmp); }
    else if (i === 5 && ctx.yA) { const A = ctx.yA; label(ctx, TT(LB.rod) + " " + fx(V.Vm, 0) + " mV", g, A.rod); label(ctx, TT(LB.ribbon), g, A.ribbon); label(ctx, TT(LB.glu), g, A.glu); label(ctx, TT(LB.onb), g, A.onb); }
    else if (i === 6 && ctx.aA) { const A = ctx.aA; label(ctx, TT(LB.coch), ctx.lab, _v[5].set(-0.3, 0.12, 0.3)); label(ctx, TT(LB.bm), g, A.bm); label(ctx, TT(LB.scc), ctx.lab, _v[6].set(-0.38, 3.78, 0.88)); label(ctx, TT(LB.hair), g, A.hair); if (!nw) label(ctx, "K⁺", g, A.k); }
  }
  function stats(ctx, i) {
    const V = ctx.V; if (!V) return []; const D = " D", mm = " mm";
    if (i === 0) return [[TT(L("Предмет", "Object")), fx(V.dist, 2) + " m"], [TT(L("Зеница", "Pupil")), fx(V.pup, 1) + mm], [TT(L("Тон", "Tone")), fx(V.fHz, 0) + " Hz"], [TT(L("Дефокус", "Defocus")), fx(V.def, 2) + D]];
    if (i === 1) return [[TT(L("Сила на окото", "Eye power")), fx(V.Peye, 1) + D], [TT(L("Нужна сила", "Required power")), fx(V.Preq, 1) + D], [TT(L("Фокус спрямо ретината", "Focus vs retina")), fx(V.dz, 2) + mm], [TT(L("Корекция", "Correction")), sgn(V.Rx, 2) + D], [TT(L("Очила", "Glasses")), sgn(V.G, 2) + D]];
    if (i === 2) return [[TT(L("Акомодация", "Accommodation")), fx(V.A, 2) + D], [TT(L("Резерв", "Reserve")), fx(V.Amax, 1) + D], [TT(L("Цилиарен мускул", "Ciliary muscle")), fx(V.cil, 0) + " %"], [TT(L("Близка точка", "Near point")), V.nearP > 99 ? "∞" : fx(V.nearP * 100, 0) + " cm"], [TT(L("Размазване", "Blur")), fx(V.blur, 0) + "′"]];
    if (i === 3) return [[TT(L("Уловени фотони", "Photons caught")), fx(V.Jeff, 0) + " R*/s"], [TT(L("Избелен родопсин", "Bleached rhodopsin")), fx(V.Bl, 1) + " %"], [TT(L("Глутамат", "Glutamate")), fx(V.glu, 0) + " %"], ["ON", fx(V.onB, 0) + " %"]];
    if (i === 4) return [["R*", fx(V.Rh, 1)], ["PDE*", fx(V.PDE, 0)], ["cGMP", fx(V.cG, 2) + " µM"], ["Ca²⁺", fx(V.Ca, 0) + " nM"], [TT(L("Ток през CNG", "CNG current")), fx(V.Icng, 1) + " pA"]];
    if (i === 5) return [["Vm", fx(V.Vm, 1) + " mV"], [TT(L("Глутамат", "Glutamate")), fx(V.glu, 0) + " %"], [TT(L("ON-биполярна", "ON bipolar")), fx(V.onB, 0) + " %"], [TT(L("Ток през CNG", "CNG current")), fx(V.Icng, 1) + " pA"]];
    return [[TT(L("Тон", "Tone")), fx(V.fHz, 0) + " Hz"], [TT(L("Място на пика", "Peak place")), fx(V.xBM, 1) + mm], [TT(L("Сила за K⁺", "K⁺ driving force")), fx(V.drvK, 0) + " mV"], [TT(L("Купула", "Cupula")), fx(V.cup, 0) + " °/s"], [TT(L("Вестибуларен нерв", "Vestibular nerve")), fx(V.fVest, 0) + " " + TT(L("имп./s", "imp/s"))]];
  }
  function mkCfg(H, id, h) {
    const nw = narrow();
    return {
      id, title: TX.title, intro: isReal() ? TX.intro : TX.introS, h: h || 460, dur: 7,
      cam: { r: FOC[0][3], th: FOC[0][4], phi: FOC[0][5], target: [FOC[0][0], FOC[0][1], FOC[0][2]], min: 1.5, max: 400, fov: 38 },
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
      if (typeof ctx.labD === "function") try { ctx.labD(); } catch (e) { /* вече */ }
      const G = ctx.G; if (!G) return; const seen = new Set();
      G.scene.traverse(o => { if (o.geometry && !seen.has(o.geometry)) { seen.add(o.geometry); o.geometry.dispose(); } if (o.material) (Array.isArray(o.material) ? o.material : [o.material]).forEach(m => { if (seen.has(m)) return; seen.add(m); ["map", "bumpMap", "normalMap", "roughnessMap"].forEach(k => { if (m[k] && !seen.has(m[k])) { seen.add(m[k]); m[k].dispose(); } }); m.dispose(); }); });
      if (G.scene.environment) { G.scene.environment.dispose(); G.scene.environment = null; if (G.ren) G.ren._env = null; }
      if (ctx.msg) ctx.msg.remove();
    } catch (e) { /* вече изчистено */ }
  }

  // ---------- регистрация ----------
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
