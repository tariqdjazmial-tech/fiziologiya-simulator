/* ===== gfr-3d: Гломерулна филтрация — поетапна 3D сцена (макро → микро) =====
   Етапи: 1 бъбрек в разрез (cm) · 2 бъбречно телце (µm) · 3 филтърът (nm) · 4 силите на Старлинг · 5 ЮГА и симпатикус · 6 Ang II · 7 клиника.
   Само рендерира: чете getState() (GFR, RBF, Pgc, pb, piA, piE, nfpA, nfpE, prof, affTone, effTone, Kf, prot, p.pre…) по spec.visual_map.
   Модели: бъбрек — „Medicine: Organ - The human kidney“ (thepersonS, CC BY 4.0) вписан в BodyParts3D (© DBCLS, CC BY-SA 2.1 JP); бъбречна артерия, вена, уретер — BodyParts3D.
   Разрезите: клипинг равнина + „капачка“ от задните стени (шейдър рисува анатомията в равнината на среза). Гломерулът и филтърът са процедурни, в истински мащаб.
   SEC3D.gfr.mount(wrap, getState) → stop: заменя wrap с поетапен изглед (stageViewer). */
(function () {
  "use strict";
  const ID = "gfr";
  const EN = {}, L = (bg, en) => { EN[bg] = en; return bg; };
  const TT = s => (typeof window.T === "function" ? window.T(s) : s);
  const isEN = () => window.PHYS_LANG === "en";
  const fx = (x, d) => { const s = (isFinite(x) ? +x : 0).toFixed(d); return (isEN() ? s : s.replace(".", ",")).replace(/^-/, "−"); };
  const clamp = (x, a, b) => (x < a ? a : x > b ? b : x);
  const sm = x => (x <= 0 ? 0 : x >= 1 ? 1 : x * x * (3 - 2 * x));
  const num = (v, d) => (typeof v === "number" && isFinite(v) ? v : d);
  const LOW = () => (typeof LOWGPU !== "undefined" && !!LOWGPU) || (typeof navigator !== "undefined" && navigator.maxTouchPoints > 1);
  const isReal = () => !(typeof MK !== "undefined" && MK.real === false);
  const SP = x => ({ x, v: 0 });
  function spr(s, g, w, dt) { const y = s.x - g, c = s.v + w * y, e = Math.exp(-w * dt); s.x = g + (y + c * dt) * e; s.v = (s.v - w * c * dt) * e; return s.x; }
  const RNG = seed => { let s = seed >>> 0; return () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296); };
  const lin = (T, h) => (typeof LIN === "function" ? LIN(T, h) : new T.Color(h).convertSRGBToLinear());
  const now = () => performance.now() / 1000;

  // ---------- цветове (3D_API.md; без зелено, жълто, златисто, кремаво) ----------
  const C = {
    h2o: "#99e9f2", na: "#f76707", glc: "#f06595", urea: "#868e96", alb: "#9c36b5", rbc: "#9a1b24",
    art: "#b02a37", ven: "#4c5a9a", ctx: "#a5524c", pyr: "#7a2f3a", pel: "#e2c9cf", ure: "#d2aca4",
    arw: "#b8606c", tuft: "#c48fa6", podo: "#b585a6", caps: "#d2b2bb", pct: "#c98a96", dt: "#bf8597", gran: "#a14a64", md: "#fd7e14",
    pgc: "#e03131", pb: "#1c7ed6", pi: "#9c36b5",
    endo: "#e3c4c9", gbmR: "#d4bcc8", gbmD: "#9b7b93", feet: "#c7a2bf", feet2: "#b993b3", slit: "#6f4a78", chg: "#1c7ed6"
  };

  // ---------- текстове ----------
  const TX = {
    title: L("Гломерулна филтрация в 3D: от бъбрека до филтъра", "Glomerular filtration in 3D: from the kidney to the filter"),
    intro: L("Бъбрекът е реален модел в разрез; бъбречното телце (µm) и филтърът (nm) са в истински мащаб. Молекулите са увеличени, движението е забавено.",
      "The kidney is a real model cut open; the renal corpuscle (µm) and the filter (nm) are at true scale. Molecules are enlarged and motion is slowed."),
    introS: L("Опростен изглед: същите сцени без отражения от среда.", "Simplified view: the same scenes without environment reflections."),
    load: L("Зареждане на модела…", "Loading the model…"),
    credit: L("3D: бъбрек — thepersonS (CC BY 4.0); съдове и уретер — BodyParts3D © DBCLS (CC BY-SA 2.1 JP)", "3D: kidney — thepersonS (CC BY 4.0); vessels and ureter — BodyParts3D © DBCLS (CC BY-SA 2.1 JP)"),
    creditS: L("3D: BodyParts3D © DBCLS (CC BY-SA 2.1 JP)", "3D: BodyParts3D © DBCLS (CC BY-SA 2.1 JP)"),
    cortex: L("Кора", "Cortex"), pyr: L("Пирамида", "Pyramid"), pelvis: L("Легенче", "Pelvis"), renA: L("Бъбречна артерия", "Renal artery"), renV: L("Бъбречна вена", "Renal vein"), ureter: L("Уретер", "Ureter"),
    aff: L("Аферентна", "Afferent"), eff: L("Еферентна", "Efferent"), caps: L("Капсула на Боуман", "Bowman's capsule"), tuft: L("Капилярно кълбо", "Capillary tuft"), pct: L("Проксимален тубул", "Proximal tubule"),
    md: L("Macula densa", "Macula densa"), gran: L("Гранулирани клетки", "Granular cells"),
    fen: L("Фенестра", "Fenestra"), gbm: L("ГБМ", "GBM"), slit: L("Процепна диафрагма", "Slit diaphragm"), podo: L("Подоцит", "Podocyte"), lumen: L("Капилярен лумен", "Capillary lumen"), bs: L("Боуманово пространство", "Bowman's space"),
    lPgc: L("P_GC", "P_GC"), lPb: L("P_B", "P_B"), lPi: L("π", "π"),
    // HUD
    hRBF: L("кръвоток", "blood flow"), hFilt: L("филтрат", "filtrate"), hPerDay: L("L/ден", "L/day"), hMap: L("САН", "MAP"), hAff: L("аферентен тонус", "afferent tone"), hEff: L("еферентен тонус", "efferent tone"),
    hAuto: L("ауторегулацията е включена", "autoregulation on"), hNoAuto: L("без ауторегулация", "no autoregulation"),
    // статистики
    sGFR: L("GFR", "GFR"), sRBF: L("Бъбречен кръвоток", "Renal blood flow"), sRPF: L("Плазмоток RPF", "Plasma flow RPF"), sUfl: L("Първична урина", "Primary urine"), sFF: L("Филтрационна фракция", "Filtration fraction"),
    sAff: L("Аферентен тонус", "Afferent tone"), sEff: L("Еферентен тонус", "Efferent tone"), sKf: L("K_f", "K_f"), sNfp: L("Нетно налягане", "Net pressure"), sPgc: L("P_GC", "P_GC"),
    sPb: L("P_B", "P_B"), sPi: L("π начало → край", "π start → end"), sNet: L("NFP начало → край", "NFP start → end"), sMap: L("САН", "MAP"), sCin: L("Клирънс на инулин", "Inulin clearance"), sCpah: L("Клирънс на PAH", "PAH clearance")
  };

  // ---------- етапи (spec.json → t, short, badge, d) + английски ----------
  const SD = [
    ["Бъбрекът и кръвотокът му", "The kidney and its blood flow", "Бъбрек", "Kidney", "1",
      "Бъбреците получават ≈ 1,1 L/min кръв (≈ 22 % от сърдечния дебит), макар да са 0,4 % от телесната маса. От ≈ 600 mL/min плазма ≈ 125 mL/min се филтрират — ≈ 180 L първична урина на ден.",
      "The kidneys receive ≈ 1.1 L/min of blood (≈ 22 % of the cardiac output), although they are 0.4 % of body mass. Of ≈ 600 mL/min of plasma, ≈ 125 mL/min is filtered — ≈ 180 L of primary urine a day."],
    ["Нефронът и гломерулът", "The nephron and the glomerulus", "Нефрон", "Nephron", "2",
      "Около 1 милион нефрона на бъбрек. Всеки започва с гломерул: кълбо от капиляри между две артериоли — аферентна (входяща) и еферентна (изходяща), обвито от капсулата на Боуман.",
      "About 1 million nephrons per kidney. Each begins with a glomerulus: a tuft of capillaries between two arterioles — afferent (incoming) and efferent (outgoing), wrapped in Bowman's capsule."],
    ["Филтърът: ендотел, мембрана, подоцити", "The filter: endothelium, membrane, podocytes", "Филтър", "Filter", "3",
      "Три слоя: фенестриран ендотел (70–100 nm), гломерулна базална мембрана (отрицателно заредена) и процепни диафрагми между краченцата на подоцитите. Вода, Na⁺, глюкоза и урея минават; еритроцитите и албуминът (−, 3,6 nm) остават.",
      "Three layers: fenestrated endothelium (70–100 nm), the glomerular basement membrane (negatively charged) and slit diaphragms between the podocyte foot processes. Water, Na⁺, glucose and urea pass; red cells and albumin (−, 3.6 nm) stay."],
    ["Силите на Старлинг", "Starling forces", "Сили", "Forces", "4",
      "Навън тласка P_GC ≈ 60 mmHg; навътре — P_B ≈ 18 и онкотичното π ≈ 28 → 36 (белтъците се концентрират по дължината). Нетното налягане пада от ≈ 14 на ≈ 4 mmHg; GFR = K_f × NFP.",
      "P_GC ≈ 60 mmHg pushes outward; P_B ≈ 18 and the oncotic π ≈ 28 → 36 push inward (proteins concentrate along the length). The net pressure falls from ≈ 14 to ≈ 4 mmHg; GFR = K_f × NFP."],
    ["Ауторегулация и симпатикус", "Autoregulation and the sympathetic system", "Ауторег.", "Autoreg.", "5",
      "Между ≈ 75 и 160 mmHg миогенният отговор и macula densa (тубулогломерулна обратна връзка) свиват или разширяват аферентната артериола и GFR остава ≈ постоянна. Силният симпатикус (шок) свива артериолите и GFR пада.",
      "Between ≈ 75 and 160 mmHg the myogenic response and the macula densa (tubuloglomerular feedback) constrict or dilate the afferent arteriole and GFR stays ≈ constant. Strong sympathetic activity (shock) constricts the arterioles and GFR falls."],
    ["Ангиотензин II и еферентната артериола", "Angiotensin II and the efferent arteriole", "Ang II", "Ang II", "6",
      "Ang II свива предимно еферентната артериола: P_GC расте, GFR се запазва, а кръвотокът пада — FF расте. ACE инхибиторът прави обратното; при стеноза на бъбречната артерия GFR пада рязко.",
      "Ang II constricts mainly the efferent arteriole: P_GC rises, GFR is preserved and blood flow falls — FF rises. An ACE inhibitor does the opposite; with renal artery stenosis GFR falls sharply."],
    ["Болести на филтъра и клирънс", "Diseases of the filter and clearance", "Клиника", "Clinic", "7",
      "Гломерулонефритът намалява K_f (по-малко и по-дебели капиляри) и GFR. Обструкцията вдига P_B. GFR се измерва с клирънса на инулин (= GFR), а RPF — с PAH (≈ 90 % се изчиства).",
      "Glomerulonephritis lowers K_f (fewer and thicker capillaries) and GFR. Obstruction raises P_B. GFR is measured by inulin clearance (= GFR) and RPF by PAH (≈ 90 % is cleared)."]
  ];
  const STG = SD.map(a => { L(a[0], a[1]); L(a[2], a[3]); L(a[5], a[6]); EN["#. " + a[0]] = "#. " + a[1]; EN[a[4] + ". " + a[0]] = a[4] + ". " + a[1]; EN[a[4] + ". " + a[2]] = a[4] + ". " + a[3]; EN["<span>" + a[4] + "</span>" + a[2]] = "<span>" + a[4] + "</span>" + a[3]; return { t: a[0], short: a[2], badge: a[4], d: a[5] }; });

  // „В 3D:“ — какво се движи и кое е опростено
  const MZD = [
    L("В 3D: реален бъбрек, разрязан фронтално: кора, пирамиди с колони между тях, чашки и легенче, синус. Пулсът в артериите (интерлобарни, дъговидни, интерлобуларни) и кръвта в бъбречната артерия и вена текат ∝ RBF.",
      "In 3D: a real kidney cut in the frontal plane: cortex, pyramids with columns between them, calyces and pelvis, sinus. The pulse in the arteries (interlobar, arcuate, interlobular) and the blood in the renal artery and vein flow ∝ RBF."),
    L("В 3D: бъбречно телце в истински мащаб (Ø ≈ 200 µm, капсулата е отворена отпред). Еритроцитите (7,5 µm) текат в артериолите ∝ RBF; филтратът (вода) излиза от кълбото в Боумановото пространство и тубула ∝ GFR.",
      "In 3D: a renal corpuscle at true scale (Ø ≈ 200 µm, the capsule is opened at the front). Red cells (7.5 µm) flow in the arterioles ∝ RBF; the filtrate (water) leaves the tuft into Bowman's space and the tubule ∝ GFR."),
    L("В 3D: срез през стената на капиляра в nm. Отдолу е луменът, отгоре — Боумановото пространство. Вода, Na⁺, глюкоза и урея минават през фенестрите, ГБМ и процепите със скорост ∝ GFR/K_f; албуминът и еритроцитът се връщат. Молекулите са увеличени ≈ 10×.",
      "In 3D: a section through the capillary wall in nm. The lumen is below, Bowman's space above. Water, Na⁺, glucose and urea pass the fenestrae, the GBM and the slits at a rate ∝ GFR/K_f; albumin and the red cell bounce back. Molecules are enlarged ≈ 10×."),
    L("В 3D: една капилярна бримка, отворена надлъжно. Стрелките са в mmHg (дължина ∝ налягането): P_GC навън, P_B и π навътре — в началото и в края. Албуминът се сгъстява по дължината, а филтратът отслабва ∝ нетното налягане.",
      "In 3D: one capillary loop opened lengthwise. The arrows are in mmHg (length ∝ pressure): P_GC outward, P_B and π inward — at the start and at the end. Albumin concentrates along the length and the filtrate weakens ∝ the net pressure."),
    L("В 3D: съдовият полюс. Луменът на аферентната артериола е ∝ 1/√affTone (по Поазьой ∝ тонус^−¼; разликата е подчертана ×2), стената се удебелява. Macula densa свети ∝ доставката на NaCl (≈ GFR). При симпатикус артериолите се свиват и филтратът почти спира.",
      "In 3D: the vascular pole. The afferent lumen is ∝ 1/√affTone (by Poiseuille ∝ tone^−¼; the difference is doubled), the wall thickens. The macula densa glows ∝ NaCl delivery (≈ GFR). With sympathetic drive the arterioles constrict and filtrate almost stops."),
    L("В 3D: луменът на еферентната артериола е ∝ 1/√effTone, стрелката P_GC се удължава, еритроцитите текат ∝ RBF. Ang II: P_GC ↑, GFR се пази, RBF ↓.",
      "In 3D: the efferent lumen is ∝ 1/√effTone, the P_GC arrow lengthens, red cells flow ∝ RBF. Ang II: P_GC ↑, GFR is preserved, RBF ↓."),
    L("В 3D: гломерулонефрит — по-дебели и бледи бримки, част са затворени, подоцитите са сплескани, филтратът е слаб (∝ K_f). Обструкция — капсулата и тубулът са разтегнати (∝ P_B). Хипопротеинемия — π стрелките са по-къси. Ранен диабет — по-широка аферентна артериола.",
      "In 3D: glomerulonephritis — thicker, paler loops, some closed, flattened podocytes, weak filtrate (∝ K_f). Obstruction — the capsule and the tubule are distended (∝ P_B). Hypoproteinaemia — the π arrows are shorter. Early diabetes — a wider afferent arteriole.")
  ];

  // ---------- легенда по етап (3–7 реда; само цветове, които са в сцената) ----------
  const LR = {
    kCtx: [[C.ctx, C.pyr], L("кора и пирамиди (медула)", "cortex and pyramids (medulla)"), "box"],
    kPel: [C.pel, L("чашки, легенче, уретер", "calyces, pelvis, ureter"), "box"],
    kArt: [C.art, L("артерии: пулс и кръв ∝ RBF", "arteries: pulse and blood ∝ RBF")],
    kVen: [C.ven, L("бъбречна вена", "renal vein")],
    arw: [[C.arw, C.rbc], L("артериоли и еритроцити (∝ RBF)", "arterioles and red cells (∝ RBF)"), "box"],
    tuft: [[C.tuft, C.podo], L("капилярно кълбо, подоцити", "capillary tuft, podocytes"), "box"],
    caps: [[C.caps, C.pct], L("капсула на Боуман, проксимален тубул", "Bowman's capsule, proximal tubule"), "box"],
    filt: [C.h2o, L("филтрат ∝ GFR", "filtrate ∝ GFR")],
    jga: [[C.md, C.gran], L("macula densa (свети ∝ NaCl), гранулирани клетки", "macula densa (glows ∝ NaCl), granular cells"), "box"],
    wNa: [[C.h2o, C.na], L("вода и Na⁺: минават", "water and Na⁺: pass")],
    wGu: [[C.glc, C.urea], L("глюкоза и урея: минават", "glucose and urea: pass")],
    alb: [C.alb, L("албумин (−): отблъсква се", "albumin (−): repelled"), "box"],
    rbcF: [C.rbc, L("еритроцит: не минава", "red cell: does not pass")],
    endoF: [C.endo, L("фенестриран ендотел", "fenestrated endothelium"), "box"],
    gbm: [[C.gbmR, C.gbmD, C.chg], L("ГБМ: lamina rara и densa (−)", "GBM: lamina rara and densa (−)"), "box"],
    podF: [[C.feet, C.slit], L("краченца на подоцити, процепни диафрагми (нефрин)", "podocyte foot processes, slit diaphragms (nephrin)"), "box"],
    aPgc: [C.pgc, L("P_GC навън (mmHg)", "P_GC outward (mmHg)")],
    aPb: [C.pb, L("P_B навътре", "P_B inward")],
    aPi: [C.pi, L("π навътре; албумин", "π inward; albumin")]
  };
  const LEGS = [["kCtx", "kPel", "kArt", "kVen"], ["arw", "tuft", "caps", "filt", "jga"], ["wNa", "wGu", "alb", "rbcF", "endoF", "gbm", "podF"],
    ["aPgc", "aPb", "aPi", "filt", "tuft", "arw"], ["arw", "jga", "tuft", "caps", "filt"], ["arw", "aPgc", "aPb", "aPi", "tuft", "filt"], ["tuft", "caps", "aPgc", "aPb", "aPi", "filt", "arw"]];
  const sw = (c, sh) => (Array.isArray(c) ? c : [c]).map(x => `<i class="${sh || "dot"}" style="background:${x}"></i>`).join("");
  Object.keys(LR).forEach(k => { const [c, bg, sh] = LR[k], i = sw(c, sh); EN[i + bg] = i + EN[bg]; });
  const PN = { normal: L("Норма", "Normal"), hypo: L("Хипотония (САН 75)", "Hypotension (MAP 75)"), sym: L("Силен симпатикус (шок)", "Strong sympathetic drive (shock)"), ang: L("Ангиотензин II", "Angiotensin II"),
    stenACE: L("Стеноза + ACE инхибитор", "Stenosis + ACE inhibitor"), nsaid: L("НСПВС при хиповолемия", "NSAID in hypovolaemia"), obstr: L("Обструкция на уретера", "Ureteric obstruction"),
    lowprot: L("Хипопротеинемия", "Hypoproteinaemia"), gn: L("Гломерулонефрит", "Glomerulonephritis"), dm: L("Ранен диабет", "Early diabetes"), "": L("Собствени стойности", "Custom values") };

  // ---------- MOCK (spec.json → mock) + бавна вариация ----------
  const MOCKV = { GFR: 125, RBF: 1097, RPF: 603, FF: 0.21, Pgc: 60, piA: 26, piE: 37, pb: 18, nfpA: 16, nfpE: 5, nfp: 10.5, eqFrac: 1, Kf: 12.5, map: 100, affTone: 1, effTone: 1, autoOn: 1, prot: 7, Cin: 125, Cpah: 543, Ufl: 180 };
  const MPROF = []; for (let i = 0; i < 40; i++) { const x = i / 39, pi = 26 + 11 * x; MPROF.push([x, 60, 18 + pi, 60 - 18 - pi]); }
  function MOCK() { const o = Object.assign({}, MOCKV), w = Math.sin(now() * 0.3); o.GFR = 125 + 3 * w; o.RBF = 1097 + 20 * w; o.prof = MPROF; o.p = { map: 100, aff: 1, eff: 1, prot: 7, pb: 18, kf: 12.5, auto: 1, pre: "normal" }; return o; }
  function defGet() {
    try { const S = window.__S && window.__S[ID], M = window.__M && window.__M[ID]; if (S && S.s && M && M.derived) return Object.assign({}, S.s, M.derived(S.s, S.p), { p: S.p }); } catch (e) { /* MOCK */ }
    return MOCK();
  }

  // ---------- шейдъри ----------
  const NOISE = `float e3h(vec3 p){p=fract(p*.3183099+.1);p*=17.;return fract(p.x*p.y*p.z*(p.x+p.y+p.z));}
float e3n(vec3 x){vec3 i=floor(x),f=fract(x);f=f*f*(3.-2.*f);return mix(mix(mix(e3h(i),e3h(i+vec3(1,0,0)),f.x),mix(e3h(i+vec3(0,1,0)),e3h(i+vec3(1,1,0)),f.x),f.y),mix(mix(e3h(i+vec3(0,0,1)),e3h(i+vec3(1,0,1)),f.x),mix(e3h(i+vec3(0,1,1)),e3h(i+vec3(1,1,1)),f.x),f.y),f.z);}
float e3f(vec3 p){float a=.5,s=0.;for(int i=0;i<4;i++){s+=a*e3n(p);p*=2.07;a*=.5;}return s;}`;
  const VOR = `vec3 h33(vec3 p){p=vec3(dot(p,vec3(127.1,311.7,74.7)),dot(p,vec3(269.5,183.3,246.1)),dot(p,vec3(113.5,271.9,124.6)));return fract(sin(p)*43758.5453);}
vec3 vor(vec3 p){vec3 i=floor(p),f=fract(p);float d1=8.,d2=8.;for(int z=-1;z<=1;z++)for(int y=-1;y<=1;y++)for(int x=-1;x<=1;x++){vec3 b=vec3(float(x),float(y),float(z)),r=b+h33(i+b)*.85-f;float d=dot(r,r);if(d<d1){d2=d1;d1=d;}else if(d<d2){d2=d;}}return vec3(sqrt(d2)-sqrt(d1),0.,sqrt(d1));}`;
  const OUTF = "gl_FragColor = vec4( outgoingLight, diffuseColor.a );";   // r128

  // ---------- процедурен материал: шум, релеф, клетки (pat 1), пяна (2), набраздяване (5); edge — потъмняване по силуета ----------
  function pMat(ctx, hex, o) {
    o = o || {}; const T = ctx.T, REAL = ctx.real, low = ctx.low, bump = o.bump == null ? 0.2 : o.bump;
    const m = new T.MeshPhysicalMaterial({ color: lin(T, hex), roughness: o.ro != null ? o.ro : 0.55, metalness: 0, clearcoat: REAL && !low ? (o.cc != null ? o.cc : 0.3) : 0, clearcoatRoughness: 0.3,
      envMapIntensity: REAL ? (o.env != null ? o.env : 0.55) : 0.15, transparent: !!o.tr, opacity: o.op != null ? o.op : 1, depthWrite: o.dw != null ? o.dw : !o.tr, side: o.side || T.FrontSide });
    if (o.clip) m.clippingPlanes = o.clip;
    const U = m.userData.U = { uNs: { value: o.ns || 0.5 }, uNa: { value: o.na != null ? o.na : 0.2 }, uSss: { value: (o.sss != null ? o.sss : 0.12) * 0.45 }, uPs: { value: o.ps || 0.5 }, uC2: { value: lin(T, o.c2 || hex) }, uK: { value: o.k != null ? o.k : 1 },
      uCr: { value: o.crumple || 0 }, uCf: { value: o.cf || 3 } };
    const PAT = o.pat || 0, CR = o.crumple ? 1 : 0;
    m.onBeforeCompile = sh => {
      Object.assign(sh.uniforms, U);
      sh.vertexShader = sh.vertexShader.replace("#include <common>", "#include <common>\nvarying vec3 vMP;uniform float uCr,uCf;" + (CR ? NOISE : ""))
        .replace("#include <begin_vertex>", "#include <begin_vertex>\n" + (CR ? "transformed+=normal*uCr*(e3n(position*uCf)-.5)+normal*uCr*.35*(e3n(position*uCf*2.8)-.5);" : "") + "\n#ifdef USE_INSTANCING\nvMP=(instanceMatrix*vec4(position,1.)).xyz;\n#else\nvMP=position;\n#endif");
      let f = sh.fragmentShader.replace("#include <common>", "#include <common>\nuniform float uNs,uNa,uSss,uPs,uK;uniform vec3 uC2;varying vec3 vMP;\n" + NOISE + (PAT && PAT < 4 ? VOR : ""))
        .replace("#include <color_fragment>", `#include <color_fragment>
{float n=e3f(vMP*uNs),n2=e3f(vMP*uNs*.27+7.1);diffuseColor.rgb*=1.-uNa*.5+uNa*n;diffuseColor.rgb=mix(diffuseColor.rgb,diffuseColor.rgb*vec3(.72,.5,.6),smoothstep(.45,.85,n2)*.3);
${PAT === 1 ? "vec3 v=vor(vMP*uPs);float e=1.-smoothstep(0.,.09,v.x);diffuseColor.rgb*=1.-.3*e*uK;float nu=1.-smoothstep(.0,.2,v.z);diffuseColor.rgb=mix(diffuseColor.rgb,uC2,nu*.55*uK);" : ""}
${PAT === 2 ? "vec3 q=vMP*uPs+.3*e3n(vMP*uPs*.6);vec3 v=vor(q);float w=max(1.-smoothstep(.025,.075,v.x),smoothstep(.5,.62,v.z));vec3 wc=diffuseColor.rgb*(.85+.3*n);vec3 sp=uC2*(.55+.9*smoothstep(.0,.55,v.z))*(.85+.3*n);diffuseColor.rgb=mix(sp,wc,max(w,1.-uK));" : ""}
${PAT === 5 ? "float s=fract(vMP.y*uPs+.25*e3n(vMP*.7));diffuseColor.rgb*=.86+.18*smoothstep(.15,.3,s)*(1.-smoothstep(.62,.8,s));" : ""}
}`);
      f = f.replace("#include <roughnessmap_fragment>", "#include <roughnessmap_fragment>\nroughnessFactor=clamp(roughnessFactor*(.7+.6*e3f(vMP*uNs*1.7+3.3)),.06,1.);");
      if (bump > 0) f = f.replace("#include <normal_fragment_maps>", `#include <normal_fragment_maps>
{vec3 p=vMP*uNs*3.;float c=e3n(p),dx=e3n(p+vec3(.4,0.,0.))-c,dy=e3n(p+vec3(0.,.4,0.))-c;normal=normalize(normal-vec3(dx,dy,0.)*${bump.toFixed(2)});}`);
      f = f.replace(OUTF, "{float fr=1.-abs(dot(normal,normalize(vViewPosition)));outgoingLight+=diffuseColor.rgb*uSss*(.3+.7*fr*fr);" + (o.edge ? "outgoingLight*=1.-" + o.edge.toFixed(2) + "*fr*fr;" : "") + "}\n" + OUTF);
      sh.fragmentShader = f;
    };
    m.customProgramCacheKey = () => "gfM" + (REAL ? 1 : 0) + (low ? 1 : 0) + PAT + CR + (o.clip ? 1 : 0) + bump.toFixed(2) + (o.edge ? "e" + o.edge.toFixed(2) : "");
    return m;
  }
  // „Капачка“ на среза: задните стени на затворен обект се боядисват с анатомията в равнината на среза (P = пресечна точка на лъча с равнината).
  // tube: геометрията е с радиус 1 и атрибут aC (център); uRs мащабира радиуса; rr = разстояние до оста в равнината.
  function capPatch(m, key, U, glsl, tube) {
    const f0 = m.onBeforeCompile, k0 = m.customProgramCacheKey;
    m.onBeforeCompile = (sh, r) => {
      if (f0) f0.call(m, sh, r); Object.assign(sh.uniforms, U);
      sh.vertexShader = sh.vertexShader.replace("#include <common>", "#include <common>\nvarying vec3 vWq;" + (tube ? "attribute vec3 aC;varying vec3 vCq;uniform float uRs;" : ""))
        .replace("#include <begin_vertex>", "#include <begin_vertex>\n" + (tube ? "transformed=aC+(transformed-aC)*uRs;vCq=(modelMatrix*vec4(aC,1.)).xyz;" : ""))
        .replace("#include <project_vertex>", "#include <project_vertex>\nvWq=(modelMatrix*vec4(transformed,1.)).xyz;");
      if (tube) sh.vertexShader = sh.vertexShader.replace("#include <beginnormal_vertex>", "#include <beginnormal_vertex>");
      sh.fragmentShader = sh.fragmentShader.replace("#include <common>", "#include <common>\nvarying vec3 vWq;uniform vec3 uPn;uniform float uPd;" + (tube ? "varying vec3 vCq;" : "") + "\n" + glsl)
        .replace("#include <emissivemap_fragment>", "#include <emissivemap_fragment>\nif(!gl_FrontFacing){vec3 ro=cameraPosition,rd=normalize(vWq-ro);float tt=(uPd-dot(uPn,ro))/dot(uPn,rd);vec3 P=ro+rd*tt;float rf=.5;vec3 em=vec3(0.);diffuseColor.rgb=capCol(P,rf,em);roughnessFactor=rf;totalEmissiveRadiance+=em;}")
        .replace("#include <normal_fragment_maps>", "#include <normal_fragment_maps>\nif(!gl_FrontFacing){normal=normalize((viewMatrix*vec4(uPn,0.)).xyz);}");
    };
    m.customProgramCacheKey = () => (k0 ? k0.call(m) : "") + "|cap" + key;
    m.side = THREE.DoubleSide; return m;
  }
  // тръба с радиус 1 по крива + атрибут aC (центърът на пръстена) + затворени краища (за капачката)
  function tubeGeo(T, crv, seg, rs, ends) {
    const g = new T.TubeGeometry(crv, seg, 1, rs, false), P = g.attributes.position, n = P.count, A = new Float32Array(n * 3), c = new T.Vector3();
    for (let i = 0; i <= seg; i++) { crv.getPointAt(i / seg, c); for (let j = 0; j <= rs; j++) { const k = i * (rs + 1) + j; A[3 * k] = c.x; A[3 * k + 1] = c.y; A[3 * k + 2] = c.z; } }
    g.setAttribute("aC", new T.BufferAttribute(A, 3));
    if (!ends) return g;
    // крайни дискове: центърът + пръстенът (индексите към първия/последния пръстен)
    const pos = Array.from(P.array), nor = Array.from(g.attributes.normal.array), uv = Array.from(g.attributes.uv.array), aC = Array.from(A), idx = Array.from(g.index.array);
    [0, seg].forEach(i => { crv.getPointAt(i / seg, c); const t = crv.getTangentAt(i / seg).multiplyScalar(i ? 1 : -1), b = pos.length / 3; pos.push(c.x, c.y, c.z); nor.push(t.x, t.y, t.z); uv.push(0, 0); aC.push(c.x, c.y, c.z);
      for (let j = 0; j < rs; j++) { const k0 = i * (rs + 1) + j, k1 = k0 + 1; if (i) idx.push(b, k0, k1); else idx.push(b, k1, k0); } });
    const G = new T.BufferGeometry(); G.setAttribute("position", new T.Float32BufferAttribute(pos, 3)); G.setAttribute("normal", new T.Float32BufferAttribute(nor, 3)); G.setAttribute("uv", new T.Float32BufferAttribute(uv, 2));
    G.setAttribute("aC", new T.Float32BufferAttribute(aC, 3)); G.setIndex(idx); g.dispose(); return G;
  }
  function rbox(T, w, h, d, r, sx, sy, sz) {   // кутия със заоблени ръбове
    const g = new T.BoxGeometry(w, h, d, sx || 10, sy || 4, sz || 8), p = g.attributes.position, n = g.attributes.normal, v = new T.Vector3(), c = new T.Vector3();
    const hw = w / 2 - r, hh = h / 2 - r, hd = d / 2 - r;
    for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i); c.set(clamp(v.x, -hw, hw), clamp(v.y, -hh, hh), clamp(v.z, -hd, hd)); v.sub(c); if (v.lengthSq() > 1e-10) { v.normalize(); n.setXYZ(i, v.x, v.y, v.z); v.multiplyScalar(r); } v.add(c); p.setXYZ(i, v.x, v.y, v.z); }
    return g;
  }
  // col: цвят по инстанция — буферът се заделя за всички N преди count = 0 (setColorAt в r128 го заделя по текущия count)
  function mInst(ctx, geo, mat, N, g, col) { const T = ctx.T, m = new T.InstancedMesh(geo, mat, N); m.instanceMatrix.setUsage(T.DynamicDrawUsage);
    if (col) { const a = new Float32Array(N * 3); for (let k = 0; k < N; k++) col.toArray(a, 3 * k); m.instanceColor = new T.InstancedBufferAttribute(a, 3); m.instanceColor.setUsage(T.DynamicDrawUsage); }
    m.count = 0; m.frustumCulled = false; g.add(m); return m; }
  const MOLS = {
    h2o: [[0.5, 0, 0, 0], [0.3, 0.48, 0.36, 0], [0.3, -0.48, 0.36, 0]],
    na: [[0.62, 0, 0, 0]],
    glc: [[0.34, 0.6, 0, 0], [0.34, 0.3, 0.52, 0], [0.34, -0.3, 0.52, 0], [0.34, -0.6, 0, 0], [0.34, -0.3, -0.52, 0], [0.34, 0.3, -0.52, 0], [0.26, 0.95, 0.35, 0]],
    urea: [[0.4, 0, 0, 0], [0.32, 0, 0.62, 0], [0.34, 0.6, -0.36, 0], [0.34, -0.6, -0.36, 0]]
  };
  function molGeo(T, kind, size, seg) {
    const P = [], N = [];
    MOLS[kind].forEach(([r, x, y, z]) => { const g = new T.SphereGeometry(r * size, seg, Math.max(5, Math.round(seg * 0.7))).toNonIndexed(), p = g.attributes.position.array, n = g.attributes.normal.array;
      for (let i = 0; i < p.length; i += 3) { P.push(p[i] + x * size, p[i + 1] + y * size, p[i + 2] + z * size); N.push(n[i], n[i + 1], n[i + 2]); } g.dispose(); });
    const g = new T.BufferGeometry(); g.setAttribute("position", new T.Float32BufferAttribute(P, 3)); g.setAttribute("normal", new T.Float32BufferAttribute(N, 3)); return g;
  }
  function molMesh(ctx, kind, hex, N, size, g) {
    const T = ctx.T, m = new T.MeshPhysicalMaterial({ color: lin(T, hex), roughness: 0.5, metalness: 0, envMapIntensity: ctx.real ? 0.4 : 0.15 });
    return mInst(ctx, molGeo(T, kind, size, ctx.low ? 8 : 12), m, N, g);
  }
  function rbcGeo(T, D, seg) {
    if (typeof b3RbcGeo === "function") return b3RbcGeo(T, D, seg);
    const r = D / 2, pts = []; for (let i = 0; i <= 12; i++) { const q = i / 12, x = q * r, h = r * 0.42 * (0.35 + 1.3 * q * q - 1.1 * q * q * q * q) * Math.sqrt(Math.max(0, 1 - q * q)) + 0.004 * r; pts.push(new T.Vector2(x, h)); }
    for (let i = 12; i >= 0; i--) pts.push(new T.Vector2(pts[i].x, -pts[i].y)); return new T.LatheGeometry(pts, seg);
  }
  function rbcMat(ctx) {
    const T = ctx.T, m = typeof b3RbcMat === "function" ? b3RbcMat(T, { c: C.rbc }) : new T.MeshPhysicalMaterial({ color: lin(T, C.rbc), roughness: 0.55, vertexColors: true });
    if (!ctx.real) { m.clearcoat = 0; m.sheen = null; }
    m.emissiveIntensity = 0.1; m.envMapIntensity = ctx.real ? 0.25 : 0.1; m.roughness = 0.6; return m;
  }
  function PL(n, M) { return { P: new Float32Array(n * M * 3), cum: new Float32Array(n * M), np: new Uint8Array(n), len: new Float32Array(n), M }; }
  function plPut(pl, k, j, x, y, z) { const o = (k * pl.M + j) * 3; pl.P[o] = x; pl.P[o + 1] = y; pl.P[o + 2] = z; }
  function plFin(pl, k, np) { pl.np[k] = np; const b = k * pl.M, P = pl.P; let c = 0; pl.cum[b] = 0; for (let j = 1; j < np; j++) { const o = (b + j) * 3, q = o - 3; c += Math.hypot(P[o] - P[q], P[o + 1] - P[q + 1], P[o + 2] - P[q + 2]); pl.cum[b + j] = c; } pl.len[k] = Math.max(1e-6, c); }
  function plAt(pl, k, s, out) {
    const b = k * pl.M, np = pl.np[k], d = clamp(s, 0, 1) * pl.len[k], P = pl.P; let j = 0; while (j < np - 2 && pl.cum[b + j + 1] < d) j++;
    const a = pl.cum[b + j], e = pl.cum[b + j + 1], f = e > a ? (d - a) / (e - a) : 0, o = (b + j) * 3;
    out.set(P[o] + (P[o + 3] - P[o]) * f, P[o + 1] + (P[o + 4] - P[o + 1]) * f, P[o + 2] + (P[o + 5] - P[o + 2]) * f); return j;
  }
  function putMol(ctx, im, n, p, k, t, ax, sc) {
    ctx._v.set(ax[3 * k], ax[3 * k + 1], ax[3 * k + 2]); ctx._q.setFromAxisAngle(ctx._v, ax[3 * k] * 9 + t * 1.6);
    ctx._s.set(sc, sc, sc); ctx._m.compose(p, ctx._q, ctx._s); im.setMatrixAt(n, ctx._m);
  }
  function randAxes(R, n) { const a = new Float32Array(n * 3); for (let k = 0; k < n; k++) { const x = R() - 0.5, y = R() - 0.5, z = R() - 0.5, l = Math.hypot(x, y, z) || 1; a[3 * k] = x / l; a[3 * k + 1] = y / l; a[3 * k + 2] = z / l; } return a; }
  function spaced(T, pts, step) {
    const crv = new T.CatmullRomCurve3(pts, false, "centripetal"), Lc = crv.getLength(), N = Math.max(20, Math.round(Lc / step)), sp = crv.getSpacedPoints(N), A = new Float32Array((N + 1) * 3);
    sp.forEach((q, j) => { A[3 * j] = q.x; A[3 * j + 1] = q.y; A[3 * j + 2] = q.z; });
    return { P: A, N, L: Lc, crv };
  }
  function pathAt(pa, u, out) { const f0 = clamp(u, 0, 1) * pa.N, i = Math.min(pa.N - 1, Math.floor(f0)), f = f0 - i, P = pa.P, k = 3 * i; return out.set(P[k] + (P[k + 3] - P[k]) * f, P[k + 1] + (P[k + 4] - P[k + 1]) * f, P[k + 2] + (P[k + 5] - P[k + 2]) * f); }
  function taper(T, crv, r0, r1, seg, rs) {
    const g = new T.TubeGeometry(crv, seg, 1, rs, false), P = g.attributes.position, c = new T.Vector3(), v = new T.Vector3();
    for (let i = 0; i <= seg; i++) { crv.getPointAt(i / seg, c); const r = r0 + (r1 - r0) * i / seg; for (let j = 0; j <= rs; j++) { const k = i * (rs + 1) + j; v.fromBufferAttribute(P, k).sub(c).multiplyScalar(r).add(c); P.setXYZ(k, v.x, v.y, v.z); } }
    g.computeVertexNormals(); return g;
  }
  function fresA(m, U, key) {   // прозрачност по Френел (ръбовете плътни, лицето прозрачно)
    const f0 = m.onBeforeCompile, k0 = m.customProgramCacheKey; m.transparent = true; m.depthWrite = false;
    m.onBeforeCompile = (sh, r) => { if (f0) f0.call(m, sh, r); Object.assign(sh.uniforms, U);
      sh.fragmentShader = sh.fragmentShader.replace("#include <common>", "#include <common>\nuniform float uA0,uA1;").replace(OUTF, "{float fr=1.-abs(dot(normal,normalize(vViewPosition)));diffuseColor.a*=mix(uA0,uA1,fr*fr);}\n" + OUTF); };
    m.customProgramCacheKey = () => (k0 ? k0.call(m) : "") + "|" + key; return m;
  }
  // светъл фон за микросцените (без тоново картографиране — съвпада с мъглата)
  function lightBack(ctx, g, a, b, c, r, sc) {
    const T = ctx.T, m = new T.MeshBasicMaterial({ color: 0xffffff, side: T.BackSide, depthWrite: false, fog: false, toneMapped: false }), U = { uA: { value: lin(T, a) }, uB: { value: lin(T, b) }, uW: { value: lin(T, c) } };
    m.onBeforeCompile = sh => { Object.assign(sh.uniforms, U);
      sh.vertexShader = sh.vertexShader.replace("#include <common>", "#include <common>\nvarying vec3 vMP;").replace("#include <begin_vertex>", "#include <begin_vertex>\nvMP=normalize(position);");
      sh.fragmentShader = sh.fragmentShader.replace("#include <common>", "#include <common>\nvarying vec3 vMP;uniform vec3 uA,uB,uW;\n" + NOISE + VOR).replace("#include <color_fragment>",
        "#include <color_fragment>\n{vec3 q=vMP*" + sc.toFixed(1) + "+.6*e3n(vMP*3.);vec3 v=vor(q);float e=1.-smoothstep(.0,.3,v.x);vec3 c=mix(uA,uB,.5+.5*e3f(vMP*5.));c=mix(c,uW,e*.2);diffuseColor.rgb=c;}"); };
    m.customProgramCacheKey = () => "gfBk"; const s = new T.Mesh(new T.SphereGeometry(r, 32, 20), m); s.renderOrder = -1; g.add(s); return s;
  }
  function arrow(ctx, g, hex) {   // стрелка по +y: ствол (мащаб по y) + връх с постоянен размер
    const T = ctx.T, m = new T.MeshPhysicalMaterial({ color: lin(T, hex), roughness: 0.4, clearcoat: ctx.real && !ctx.low ? 0.4 : 0, emissive: lin(T, hex), emissiveIntensity: 0.18, envMapIntensity: ctx.real ? 0.5 : 0.15 });
    const a = new T.Group(), sh = new T.Mesh(ctx.arG[0], m), hd = new T.Mesh(ctx.arG[1], m); a.add(sh, hd); g.add(a); a.userData = { sh, hd }; return a;
  }
  function setArrow(a, base, dir, len, w, ctx) {   // без заемане на памет: ctx._q
    const h = Math.min(len * 0.45, 3.2 * w); a.position.copy(base); ctx._q.setFromUnitVectors(ctx.Y, dir); a.quaternion.copy(ctx._q);
    a.userData.sh.scale.set(w, Math.max(0.01, len - h), w); a.userData.hd.scale.set(w * 2.3, h, w * 2.3); a.userData.hd.position.y = Math.max(0.01, len - h); a.visible = len > 0.3;
  }

  // ================= КОНФИГУРАЦИЯ =================
  // камера по етап: [x, y, z, r, th, phi]; сцена 0 в cm, сцена 1 в µm, сцена 2 в единици по 10 nm
  const FOC = [[1.6, 0.2, 0, 25, 0.22, 1.5], [0, 15, 0, 330, 0.12, 1.47], [0, 22, -8, 230, 0.32, 1.38], [-24, 8, 34, 120, 0.08, 1.5],
    [-48, 108, 0, 150, 0.18, 1.48], [-14, 40, 10, 280, 0.12, 1.48], [8, 2, 0, 370, 0.15, 1.45]];
  const SCN = [0, 1, 2, 1, 1, 1, 1];   // етап → сцена (0 бъбрек, 1 бъбречно телце, 2 филтър)
  const CAMR = [[0.1, 600], [1, 3200], [1, 3200]];
  function mkCfg(H, id, h) {
    return {
      id, title: TX.title, intro: isReal() ? TX.intro : TX.introS, h: h || 460, dur: 9,
      cam: (f => ({ r: f[3], th: f[4], phi: f[5], target: [f[0], f[1], f[2]], min: 2, max: 900, fov: 38 }))(FOC[0]),
      foc: FOC, legend: LEGS[0].map(k => { const r = LR[k]; return [Array.isArray(r[0]) ? r[0][0] : r[0], r[1], r[2]]; }), stages: STG,
      build(G, T, ctx) { build(G, T, ctx, H); },
      update(ctx, i, u, dt, tAbs) { if (ctx.dead || H.dead) return; try { update(ctx, i, u, dt, tAbs); } catch (e) { if (!ctx.errLogged) { ctx.errLogged = 1; console.error("gfr-3d update:", e); } } },
      labels(ctx) { return ctx.dead || !ctx.labOut ? [] : ctx.labOut; },
      stats(ctx, i) { try { return ctx.dead || !ctx.S ? [] : stats(ctx, i); } catch (e) { return []; } }
    };
  }
  function build(G, T, ctx, H) {
    H.ctx = ctx; ctx.H = H; ctx.G = G; ctx.T = T; if (window.SEC3D && SEC3D[ID]) SEC3D[ID]._ctx = ctx;
    ctx.get = () => (H.get ? H.get() : defGet());
    (window.__cleanups = window.__cleanups || []).push(() => dispose(ctx));
    if (typeof MK !== "undefined") { try { MK.usedView = typeof curView !== "undefined" ? curView : location.hash; } catch (e) { /* */ } }
    const low = ctx.low = LOW(), REAL = ctx.real = isReal(), sc = G.scene;
    if (low && G.ren && G.ren.setPixelRatio) { const ph = Math.min(screen.width, screen.height) < 600; G.ren.setPixelRatio(Math.min(window.devicePixelRatio || 1, ph ? 1.25 : 1.5)); }
    G.ren.localClippingEnabled = true; G.ren.toneMappingExposure = 1.0; G.cam.near = CAMR[0][0]; G.cam.far = CAMR[0][1]; G.cam.updateProjectionMatrix();
    const V = (x, y, z) => new T.Vector3(x, y, z);
    Object.assign(ctx, { _a: V(0, 0, 0), _b: V(0, 0, 0), _c: V(0, 0, 0), _d: V(0, 0, 0), _e: V(0, 0, 0), _v: V(0, 0, 0), _s: V(1, 1, 1), _m: new T.Matrix4(), _q: new T.Quaternion(), _eu: new T.Euler(), Y: V(0, 1, 0), Z: V(0, 0, 1) });
    ctx.si = -1; ctx.cur = -1; ctx.fr = 0; ctx.tS = 0; ctx.sc = {};
    ctx.labP = []; for (let k = 0; k < 8; k++) ctx.labP.push(["", V(0, 0, 0)]); ctx.labOut = [];
    ctx.arG = [new T.CylinderGeometry(1, 1, 1, 10, 1).translate(0, 0.5, 0), new T.ConeGeometry(1, 1, 14, 1).translate(0, 0.5, 0)];
    { const cv = document.createElement("canvas"); cv.width = cv.height = 64; const c = cv.getContext("2d"), gr = c.createRadialGradient(32, 32, 0, 32, 32, 32);
      gr.addColorStop(0, "rgba(255,255,255,1)"); gr.addColorStop(0.3, "rgba(255,255,255,0.45)"); gr.addColorStop(1, "rgba(255,255,255,0)"); c.fillStyle = gr; c.fillRect(0, 0, 64, 64); ctx.glowT = new T.CanvasTexture(cv); }
    if (REAL && window.ORG && ORG.env) ORG.env(G).catch(() => {});
    { const k = new T.DirectionalLight(0xffffff, REAL ? 0.5 : 0.75); k.position.set(3, 5, 6); sc.add(k); }
    buildHud(ctx); buildChip(ctx);
    const wrapEl = G.cv.parentNode;
    { const c = document.createElement("div"); c.className = "credit3d gfc"; c.style.cssText = "font-size:9.5px;line-height:1.3;text-align:right"; ["top:48px", "bottom:auto", "max-width:46%"].forEach(q => { const [k, v] = q.split(":"); c.style.setProperty(k, v, "important"); }); c.textContent = TT(REAL ? TX.credit : TX.creditS); wrapEl.appendChild(c); ctx.credit = c; }
    const msg = document.createElement("div"); msg.style.cssText = "position:absolute;inset:0;display:flex;align-items:center;justify-content:center;color:var(--muted);pointer-events:none;z-index:1"; msg.textContent = TT(TX.load); wrapEl.appendChild(msg); ctx.msg = msg;
    const m0 = sKid(ctx); ctx.sc[0] = m0; sc.add(m0.g);
  }

  // ================= 1 · Бъбрек в разрез (cm, рамката на BodyParts3D, преместена в центъра на бъбрека) =================
  const KC = [-4.5, -7.3, -0.4];   // център на бъбрека (bp_kidR) → начало
  const KSEC = `uniform vec3 uKS,uKU,uKV;uniform float uKR,uKH,uKD,uT,uFl;uniform sampler2D uKT;
float kh(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
float kn(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(kh(i),kh(i+vec2(1,0)),f.x),mix(kh(i+vec2(0,1)),kh(i+vec2(1,1)),f.x),f.y);}
vec3 capCol(vec3 P,inout float rf,inout vec3 em){
 vec3 d=P-uKS;vec2 q=vec2(dot(d,uKU),dot(d,uKV));float rho=length(q),th=atan(q.y,q.x);
 float Rt=texture2D(uKT,vec2(th/6.2831853+.5,.5)).r*uKR;
 float rel=atan(sin(th-uKH),cos(th-uKH)),ar=abs(rel);
 float n=kn(q*7.)*.6+kn(q*19.)*.4;
 vec3 cCx=vec3(.38,.085,.07),cPy=vec3(.19,.035,.05),cPa=vec3(.48,.2,.21),cFat=vec3(.6,.43,.44),cPel=vec3(.74,.58,.62),cLum=vec3(.26,.15,.17),cA=vec3(.45,.02,.03),cV=vec3(.09,.1,.26);
 float dc=uKD,dS=Rt-rho;                       // глъбина от повърхността
 float rs=Rt*.46;                              // граница на синуса
 vec3 c=cCx*(.82+.36*n);rf=.42;
 float hil=1.-smoothstep(.36,.52,ar);           // хилусът: синусът стига до ръба
 if(dS<.06){c=vec3(.62,.42,.44)*(.9+.2*n);rf=.35;return c;}   // капсула
 // кортекс: гломерули (тъмни точки) и интерлобуларни съдове (радиални линии)
 vec2 gq=q*9.;vec2 gi=floor(gq);float gd=length(fract(gq)-.5-.3*(vec2(kh(gi),kh(gi+3.1))-.5));
 float span=6.2831853-1.5,a=mod(rel+6.2831853,6.2831853)-.75,u=a/span*8.,ph=fract(u)-.5;
 float Rc=Rt-dc,fq=(rho-rs)/max(Rc-rs,.1);
 bool sinus=rho<rs||(hil>.5&&rho<Rt-.35);
 if(!sinus&&a>0.&&a<span&&fq<1.04){
   float hw=.16+.27*clamp(fq,0.,1.);
   if(abs(ph)<hw&&fq>-.1){                       // пирамида: радиални ивици, по-светла папила
     float st=.5+.5*sin(ph*rho*95.+n*2.);c=mix(cPy,cPa,1.-smoothstep(0.,.45,fq))*(.85+.25*st)*(.9+.2*n);rf=.38;
     float ep=abs(abs(ph)-hw)*rho;if(fq>.96)c=mix(c,cCx*.8,smoothstep(.96,1.04,fq));
   } else {                                      // колона (кортекс между пирамидите) с интерлобарни съдове
     float dv=abs(abs(ph)-.5)*rho;float w=.07;
     if(dv<w){c=mix(cA,cV,step(0.,ph));float pl=.5+.5*sin(rho*9.-uT*uFl*7.);em+=cA*pl*.9*(1.-step(0.,ph));rf=.3;}
   }
   if(abs(fq-1.)*(Rc-rs)<.06&&abs(ph)<hw+.02){c=cA;float pl=.5+.5*sin(th*40.-uT*uFl*7.);em+=cA*pl*.8;rf=.3;}   // дъговидни артерии
   if(fq<0.&&fq>-.16&&abs(ph)<hw+.06){c=cPel*(.9+.2*n);rf=.3;if(fq>-.1&&abs(ph)<hw)c=cLum;}  // малка чашка около папилата
 }
 if(dS<dc&&!(hil>.5&&ar<.55)){
   c=cCx*(.8+.4*n);if(gd<.11)c=mix(c,vec3(.24,.03,.04),1.-smoothstep(.07,.11,gd));
   float il=abs(fract(th*38./6.2831853)-.5);if(il<.04){c=mix(c,cA,.75);float pl=.5+.5*sin(dS*30.+uT*uFl*7.);em+=cA*pl*.5;}
   rf=.45;
 }
 if(sinus){                                       // синус: мазнина, легенче и големи чашки, сегментни съдове
   c=cFat*(.88+.2*n);rf=.55;
   vec2 hd=vec2(cos(uKH),sin(uKH));float al=dot(q,hd),cr=abs(q.x*hd.y-q.y*hd.x);
   float pw=mix(Rt*.34,.42,clamp(al/max(Rt,.1),0.,1.));
   if(cr<pw&&al>-Rt*.32){c=cPel*(.9+.15*n);if(cr<pw-.18)c=cLum*(.9+.2*n);rf=.3;}
   float ia=abs(ph)*rho;if(a>0.&&a<span&&ia<.24&&rho>Rt*.2){c=cPel;if(ia<.12)c=cLum;}
   float va=abs(cr-pw-.22);if(va<.12&&al>0.){c=mix(cA,cV,step(.5,fract(al*.8)));float pl=.5+.5*sin(al*6.-uT*uFl*7.);em+=cA*pl*.6;}
 }
 return c;}`;
  function sKid(ctx) {
    const T = ctx.T, g = new T.Group(), low = ctx.low; g.position.set(-KC[0], -KC[1], -KC[2]);
    const st = { t: 0, ready: false };
    // фронтална равнина през центъра на бъбрека: z = 0 в световни координати (групата е преместена с −KC)
    const clip = [new T.Plane(new T.Vector3(0, 0, -1), 0)];
    const U = { uPn: { value: new T.Vector3(0, 0, 1) }, uPd: { value: 0 }, uKS: { value: new T.Vector3(0, 0, 0) }, uKU: { value: new T.Vector3(1, 0, 0) }, uKV: { value: new T.Vector3(0, 1, 0) },
      uKR: { value: 6 }, uKH: { value: 0 }, uKD: { value: 0.9 }, uT: { value: 0 }, uFl: { value: 1 }, uKT: { value: null } };
    const tex = new T.DataTexture(new Uint8Array(128 * 4), 128, 1, T.RGBAFormat); tex.wrapS = T.RepeatWrapping; tex.magFilter = tex.minFilter = T.LinearFilter; U.uKT.value = tex; ctx.kidTex = tex;
    const ld = (u, f) => (typeof MK !== "undefined" && MK.loadMesh ? MK.loadMesh(T, u).then(gg => { if (!ctx.dead) return f(gg.clone()); }).catch(e => { if (!ctx.dead) console.warn("gfr-3d:", u, e && e.message); }) : Promise.resolve());
    // съдове: френелова прозрачност → кръвта вътре се вижда; уретер
    const vM = (hex, key) => fresA(pMat(ctx, hex, { ns: 3, na: 0.2, bump: 0.2, ro: 0.4, cc: 0.4, sss: 0.15 }), { uA0: { value: 0.62 }, uA1: { value: 0.97 } }, key);
    const vess = {}, vMs = [];
    const center = (geo, axis) => {   // средна линия на съда: центроиди на върховете по x
      const P = geo.attributes.position.array, n = P.length / 3; let lo = 1e9, hi = -1e9; for (let i = 0; i < n; i++) { lo = Math.min(lo, P[3 * i]); hi = Math.max(hi, P[3 * i]); }
      const NB = 14, S = new Float32Array(NB * 4); for (let i = 0; i < n; i++) { const b = Math.min(NB - 1, Math.floor((P[3 * i] - lo) / (hi - lo + 1e-6) * NB)); S[4 * b] += P[3 * i]; S[4 * b + 1] += P[3 * i + 1]; S[4 * b + 2] += P[3 * i + 2]; S[4 * b + 3]++; }
      const pts = []; for (let b = 0; b < NB; b++) if (S[4 * b + 3] > 0) pts.push(new T.Vector3(S[4 * b] / S[4 * b + 3], S[4 * b + 1] / S[4 * b + 3], S[4 * b + 2] / S[4 * b + 3]));
      if (axis < 0) pts.reverse(); return spaced(T, pts, 0.1);
    };
    // BodyParts3D дава реалния ход на съдовете, но стената им е ≈3× по-дебела → тръба по средната им линия с истински радиус (a. renalis ≈5–6 mm, v. renalis ≈10–12 mm)
    const smooth = pa => { let q = []; for (let i = 0; i <= 24; i++) q.push(pa.crv.getPointAt(i / 24)); for (let it = 0; it < 4; it++) q = q.map((p, i) => i === 0 || i === q.length - 1 ? p : p.clone().add(q[i - 1]).add(q[i + 1]).multiplyScalar(1 / 3)); return spaced(T, q, 0.1); };
    ld("m/bp_renA.txt", gg => { const pa = smooth(center(gg, -1)); gg.dispose(); const m = new T.Mesh(taper(T, pa.crv, 0.3, 0.26, 64, 14), vM(C.art, "va")); m.renderOrder = 4; g.add(m); vMs.push(m.material); vess.a = pa; });
    ld("m/bp_renV.txt", gg => { const pa = smooth(center(gg, 1)); gg.dispose(); const m = new T.Mesh(taper(T, pa.crv, 0.48, 0.56, 64, 16), vM(C.ven, "vv")); m.renderOrder = 4; g.add(m); vMs.push(m.material); vess.v = pa; });
    const ureM = pMat(ctx, C.ure, { ns: 2, na: 0.25, bump: 0.3, ro: 0.5, cc: 0.3, sss: 0.2, edge: 0.25 }); ld("m/bp_ureR.txt", gg => { gg.computeVertexNormals(); g.add(new T.Mesh(gg, ureM)); });
    // кръв в артерията и вената: брой и скорост ∝ RBF
    const NB = low ? 26 : 40, bA = mInst(ctx, new T.SphereGeometry(0.11, 8, 6), new T.MeshPhysicalMaterial({ color: lin(T, "#c92a2a"), roughness: 0.5, emissive: lin(T, "#c92a2a"), emissiveIntensity: 0.25 }), NB, g);
    const bV = mInst(ctx, new T.SphereGeometry(0.11, 8, 6), new T.MeshPhysicalMaterial({ color: lin(T, "#7a1f35"), roughness: 0.5, emissive: lin(T, "#7a1f35"), emissiveIntensity: 0.2 }), NB, g);
    const R = RNG(5), bp = new Float32Array(NB * 3); for (let k = 0; k < NB; k++) { bp[3 * k] = R(); bp[3 * k + 1] = (R() - 0.5) * 0.5; bp[3 * k + 2] = (R() - 0.5) * 0.5; }
    // бъбрек: реален (ORG), вписан в bp_kidR; в опростения режим — bp_kidR с процедурен материал
    const onKid = (meshes, kp) => {
      meshes.forEach(m => { m.material.clippingPlanes = clip; capPatch(m.material, "kid", U, KSEC, false); m.material.needsUpdate = true; });
      g.updateMatrixWorld(true); const hx = profile(T, meshes, kp, U, tex, vess, lab, g.position);
      // съдовете и уретерът — само извън бъбрека (медиално от хилуса; уретерът и под долния полюс), за да не прозират през среза
      if (hx != null) { const pX = new T.Plane(new T.Vector3(1, 0, 0), -(hx - 0.25)); vMs.forEach(m => { m.clippingPlanes = [pX]; m.needsUpdate = true; });
        ureM.clippingPlanes = [pX, new T.Plane(new T.Vector3(0, -1, 0), U.uKS.value.y - U.uKR.value * 0.85)]; ureM.clipIntersection = true; ureM.needsUpdate = true; }
      st.ready = true; if (ctx.msg) { ctx.msg.remove(); ctx.msg = null; }
    };
    ld("m/bp_kidR.txt", gg => {
      gg.computeVertexNormals(); const base = new T.Mesh(gg, pMat(ctx, "#8a3a3a", { ns: 1.2, na: 0.3, bump: 0.35, ro: 0.55, cc: 0.35, sss: 0.15, edge: 0.2 })); g.add(base);
      const simple = () => onKid([base], false);
      if (!ctx.real || !window.ORG || typeof orgKidneyFit !== "function") return simple();
      return orgKidneyFit(T, base, { medial: 1, cutVes: true, cutAdr: true, mat: { clearcoat: 0.45, roughness: 0.66 } }).then(k => {
        if (ctx.dead) { k.userData.dispose(); return; } k.position.sub(g.position); g.add(k); base.visible = false; ctx.kidDispose = k.userData.dispose; const ms = []; k.traverse(o => { if (o.isMesh) ms.push(o); }); onKid(ms, true);
      }).catch(e => { if (!ctx.dead) { console.warn("gfr-3d: kidney", e && e.message); simple(); } });
    });
    const lab = { cortex: new T.Vector3(), pyr: new T.Vector3(), pelvis: new T.Vector3(), renA: new T.Vector3(), renV: new T.Vector3(), ureter: new T.Vector3(1.6, -9, 1) };   // световни координати
    return { g, st,
      upd(ctx, S, dt) {
        st.t += dt; const RBF = num(S.RBF, 1100), fl = clamp(RBF / 1100, 0, 2.2); U.uT.value = st.t; U.uFl.value = 0.25 + 0.75 * fl;
        const P = ctx._c, nb = Math.round(NB * clamp(fl, 0.08, 1.3) / 1.3);
        [[bA, vess.a], [bV, vess.v]].forEach(([im, pa]) => { if (!pa) { im.count = 0; return; } let n = 0;
          for (let k = 0; k < nb; k++) { const u = (bp[3 * k] + st.t * 0.12 * fl * (im === bA ? 1.4 : 1)) % 1; pathAt(pa, u, P); const sp = im === bA ? 0.42 : 0.9; P.y += bp[3 * k + 1] * sp; P.z += bp[3 * k + 2] * sp; ctx._s.set(1, 1, 1); ctx._m.compose(P, ctx._q.identity(), ctx._s); im.setMatrixAt(n++, ctx._m); }
          im.count = n; im.instanceMatrix.needsUpdate = true; });
      },
      lab(ctx) { if (!st.ready) return; const W = p => ctx._d.copy(p); label(ctx, TT(TX.cortex), W(lab.cortex)); label(ctx, TT(TX.pyr), W(lab.pyr)); label(ctx, TT(TX.pelvis), W(lab.pelvis));
        if (vess.a) label(ctx, TT(TX.renA), W(lab.renA)); if (vess.v) label(ctx, TT(TX.renV), W(lab.renV)); label(ctx, TT(TX.ureter), W(lab.ureter)); }
    };
  }
  // контур на среза (пресичане на триъгълниците с равнината z = zc) → радиус R(θ) от центъра на синуса; хилусът — от края на артерията
  function profile(T, meshes, kp, U, tex, vess, lab, off) {
    const seg = [], a = new T.Vector3(), b = new T.Vector3(), c = new T.Vector3(), V = [a, b, c];
    meshes.forEach(m => { const ge = m.geometry, P = ge.attributes.position, K = kp && ge.attributes.kpart ? ge.attributes.kpart.array : null, I = ge.index ? ge.index.array : null, n = I ? I.length : P.count, M = m.matrixWorld;
      for (let t = 0; t < n; t += 3) { const i0 = I ? I[t] : t, i1 = I ? I[t + 1] : t + 1, i2 = I ? I[t + 2] : t + 2; if (K && (K[i0] || K[i1] || K[i2])) continue;
        a.fromBufferAttribute(P, i0).applyMatrix4(M); b.fromBufferAttribute(P, i1).applyMatrix4(M); c.fromBufferAttribute(P, i2).applyMatrix4(M);
        const pts = []; for (let e = 0; e < 3; e++) { const p = V[e], q = V[(e + 1) % 3]; if ((p.z < 0) !== (q.z < 0)) { const f = p.z / (p.z - q.z); pts.push(p.x + (q.x - p.x) * f, p.y + (q.y - p.y) * f); } }
        if (pts.length === 4) seg.push(pts); } });
    if (seg.length < 8) return;
    let cx = 0, cy = 0, wt = 0; seg.forEach(s => { const l = Math.hypot(s[2] - s[0], s[3] - s[1]); cx += (s[0] + s[2]) / 2 * l; cy += (s[1] + s[3]) / 2 * l; wt += l; }); cx /= wt; cy /= wt;
    // хилус: най-медиалната точка на контура около височината на центъра (медиалното е +x); центърът на синуса е изместен към него
    let hx = -1e9, hy = cy; seg.forEach(s => { for (let e = 0; e < 4; e += 2) { if (Math.abs(s[e + 1] - cy) < 1.6 && s[e] > hx) { hx = s[e]; hy = s[e + 1]; } } });
    const Sx = cx + (hx - cx) * 0.32, Sy = cy + (hy - cy) * 0.32, N = 128, R = new Float32Array(N); let Rm = 0;
    for (let i = 0; i < N; i++) { const th = (i / N - 0.5) * Math.PI * 2, dx = Math.cos(th), dy = Math.sin(th); let best = 1e9, far = 0;
      for (const s of seg) { const ex = s[2] - s[0], ey = s[3] - s[1], den = dx * ey - dy * ex; if (Math.abs(den) < 1e-9) continue; const wx = s[0] - Sx, wy = s[1] - Sy, t = (wx * ey - wy * ex) / den, u = (wx * dy - wy * dx) / den; if (t > 0.05 && u >= 0 && u <= 1) { if (t < best) best = t; if (t > far) far = t; } }
      R[i] = kp ? (best < 1e8 ? best : 0) : far; /* bp_kidR (опростен) има кухина на синуса → външният контур е най-далечното пресичане */ Rm = Math.max(Rm, R[i]); }
    for (let i = 0; i < N; i++) if (!R[i]) R[i] = (R[(i + N - 1) % N] + R[(i + 1) % N]) / 2;
    const D = tex.image.data; for (let i = 0; i < N; i++) { const v = Math.round(255 * R[i] / Rm); D[4 * i] = D[4 * i + 1] = D[4 * i + 2] = v; D[4 * i + 3] = 255; } tex.needsUpdate = true;
    const thH = Math.atan2(hy - Sy, hx - Sx);
    U.uKR.value = Rm; U.uKS.value.set(Sx, Sy, 0); U.uKH.value = thH; U.uKD.value = clamp(Rm * 0.17, 0.5, 1.1);
    // етикети (световни координати)
    const ri = th => R[((Math.round((Math.atan2(Math.sin(th), Math.cos(th)) / (Math.PI * 2) + 0.5) * N) % N) + N) % N], th0 = thH + Math.PI, thP = thH + Math.PI - 0.9;
    lab.cortex.set(Sx + Math.cos(th0) * (ri(th0) - 0.45), Sy + Math.sin(th0) * (ri(th0) - 0.45), 0.05);
    lab.pyr.set(Sx + Math.cos(thP) * ri(thP) * 0.62, Sy + Math.sin(thP) * ri(thP) * 0.62, 0.05);
    lab.pelvis.set(Sx + (hx - Sx) * 0.3, Sy + (hy - Sy) * 0.3, 0.05);
    if (vess.a) { pathAt(vess.a, 0.3, lab.renA).add(off); } if (vess.v) { pathAt(vess.v, 0.7, lab.renV).add(off); }
    return hx;
  }

  // ================= 2, 4–7 · Бъбречно телце (µm): артериоли, кълбо, капсула, тубул, ЮГА, сили на Старлинг =================
  const GL = { R: 100, VP: [-0.35, 0.94, 0], UP: [0.45, -0.89, 0], ZF: 36, RA: 9, WA: 5.5, RE: 6, WE: 4.2, RC: 3.6 };
  const TUBE = `uniform float uRi,uRo,uTy,uMd;uniform vec2 uGx;
float th1(vec3 p){return fract(sin(dot(p,vec3(127.1,311.7,74.7)))*43758.5453);}
float tn(vec3 x){vec3 i=floor(x),f=fract(x);f=f*f*(3.-2.*f);return mix(mix(mix(th1(i),th1(i+vec3(1,0,0)),f.x),mix(th1(i+vec3(0,1,0)),th1(i+vec3(1,1,0)),f.x),f.y),mix(mix(th1(i+vec3(0,0,1)),th1(i+vec3(1,0,1)),f.x),mix(th1(i+vec3(0,1,1)),th1(i+vec3(1,1,1)),f.x),f.y),f.z);}
vec3 capCol(vec3 P,inout float rf,inout vec3 em){
 vec3 d=P-vCq;d-=uPn*dot(d,uPn);float rr=length(d),w=max(uRo-uRi,.01),s=(rr-uRi)/w;
 float n=tn(P*.35)*.6+tn(P*1.1)*.4;vec3 c;rf=.45;
 vec3 nu=vec3(.25,.12,.3);
 if(uTy<.5){                                        // артериола: ендотел, еластична ламина, гладка мускулатура с ядра
   c=vec3(.48,.17,.2)*(.85+.3*n);
   if(s<.12)c=vec3(.7,.48,.5);else if(s<.17)c=vec3(.85,.66,.7);
   float nd=tn(P*.55+vec3(0.,0.,3.));if(s>.22&&s<.95&&nd>.72)c=mix(c,nu,.75);
   float gz=smoothstep(uGx.x,uGx.x+6.,P.x)*(1.-smoothstep(uGx.y-6.,uGx.y,P.x));if(gz>0.&&s>.16){vec2 gq=P.xy*.32;float cd=length(fract(gq)-.5);vec3 gc=vec3(.42,.1,.2)*(.8+.4*tn(P*2.5));float gd=step(.62,tn(P*1.6));c=mix(c,mix(gc,vec3(.2,.04,.1),gd*.7),gz*(1.-smoothstep(.36,.46,cd)));}
 } else if(uTy<1.5){                                 // проксимален тубул: четков ръб, кубовиден епител, базални ядра
   c=vec3(.6,.3,.35)*(.85+.3*n);
   if(s<.16){c=vec3(.78,.55,.6)*(.85+.3*tn(P*3.));}
   float nd=length(fract(P.xy*.11+.5)-.5);if(s>.45&&s<.8&&nd<.17)c=mix(c,nu,.8);
   if(s>.95)c=vec3(.75,.6,.66);
 } else {                                            // дистален тубул / macula densa: гъсти високи ядра от страната на полюса
   c=vec3(.55,.28,.36)*(.85+.3*n);vec2 dd=normalize(d.xy+1e-4);float mdz=smoothstep(.55,.85,dot(dd,vec2(.0,-1.)));
   float nd=length(fract(P.xy*mix(.12,.24,mdz)+.5)-.5);if(s>mix(.35,.15,mdz)&&s<mix(.7,.85,mdz)&&nd<.2)c=mix(c,nu,.85);
   em+=vec3(1.,.42,.05)*uMd*mdz*.9;
 }
 return c;}`;
  function sGlom(ctx) {
    const T = ctx.T, g = new T.Group(), low = ctx.low, R = RNG(17), K = GL, V = (x, y, z) => new T.Vector3(x, y, z);
    g.add(new T.HemisphereLight(0xffffff, lin(T, "#9c8290"), 0.2)); { const d = new T.DirectionalLight(0xffffff, 0.85); d.position.set(-5, 7, 5); g.add(d); } { const d2 = new T.DirectionalLight(lin(T, "#ffe3ea"), 0.4); d2.position.set(4, -2, -6); g.add(d2); }
    lightBack(ctx, g, "#c9b3ba", "#b69ea8", "#9c808c", 1400, 4);
    ctx.fogG = new T.Fog(new T.Color("#c0a9b1"), 300, 800);
    const clip0 = [new T.Plane(new T.Vector3(0, 0, -1), 0)], VP = V(...K.VP), UPd = V(...K.UP);
    // кора около телцето: срязани тубули в дълбочина (извън фокус)
    { const m = pMat(ctx, "#c99aa5", { ns: 0.08, na: 0.3, bump: 0.3, ro: 0.6, cc: 0.05, sss: 0.2, edge: 0.3, pat: 1, ps: 0.06, c2: "#a37a8e", k: 0.5 });
      for (let k = 0; k < (low ? 7 : 11); k++) { const a = R() * 6.28, rr = 150 + 120 * R(), p = V(Math.cos(a) * rr, Math.sin(a) * rr * 0.8, -120 - 140 * R()), q = p.clone().add(V((R() - 0.5) * 200, (R() - 0.5) * 200, -150));
        g.add(new T.Mesh(new T.TubeGeometry(new T.CatmullRomCurve3([p, p.clone().lerp(q, 0.5).add(V(30 * R(), 30 * R(), 0)), q]), 24, 22 + 8 * R(), low ? 10 : 14, false), m)); } }
    // ---- капсула на Боуман: париетален слой (отворен отпред), отвори на полюсите ----
    const caps = new T.Group(); g.add(caps);
    { const m = pMat(ctx, C.caps, { ns: 0.08, na: 0.25, bump: 0.25, ro: 0.55, cc: 0.2, sss: 0.25, pat: 1, ps: 0.07, c2: "#b993a3", k: 0.5, clip: clip0, side: T.DoubleSide, edge: 0.2 }), U = { uV: { value: VP }, uU: { value: UPd } };
      const f0 = m.onBeforeCompile, k0 = m.customProgramCacheKey;
      m.onBeforeCompile = (sh, r) => { f0.call(m, sh, r); Object.assign(sh.uniforms, U);
        sh.vertexShader = sh.vertexShader.replace("#include <common>", "#include <common>\nvarying vec3 vDn;").replace("#include <begin_vertex>", "#include <begin_vertex>\nvDn=normalize(position);");
        sh.fragmentShader = sh.fragmentShader.replace("#include <common>", "#include <common>\nvarying vec3 vDn;uniform vec3 uV,uU;").replace("#include <clipping_planes_fragment>", "#include <clipping_planes_fragment>\nif(dot(vDn,uV)>.955||dot(vDn,uU)>.95)discard;"); };
      m.customProgramCacheKey = () => k0() + "|caps";
      caps.add(new T.Mesh(new T.SphereGeometry(K.R, low ? 48 : 72, low ? 32 : 48), m));
      const rim = new T.Mesh(new T.TorusGeometry(K.R + 1, 1.6, 8, low ? 96 : 140), pMat(ctx, "#c7a3ad", { ns: 0.3, na: 0.25, bump: 0.2, ro: 0.5, sss: 0.2 })); caps.add(rim); }
    // ---- трубни структури, срязани в z = 0 (капачка от задните стени) ----
    const tubes = [];
    const mkTube = (pts, ri, ro, ty, seg, inHex, clip, zP) => {
      const crv = new T.CatmullRomCurve3(pts, false, "centripetal"), geo = tubeGeo(T, crv, seg, low ? 14 : 20, true), U = { uPn: { value: V(0, 0, 1) }, uPd: { value: zP }, uRs: { value: ro }, uRi: { value: ri }, uRo: { value: ro }, uTy: { value: ty }, uMd: { value: 0 }, uGx: { value: new T.Vector2(1e4, 1e4) } };
      const mo = capPatch(pMat(ctx, ty === 0 ? C.arw : ty === 1 ? C.pct : C.dt, { ns: 0.15, na: 0.3, bump: 0.35, ro: 0.5, cc: 0.25, sss: 0.25, clip, edge: 0.25, pat: 5, ps: ty === 0 ? 0.5 : 0.12 }), "tb" + ty, U, TUBE, true);
      const om = new T.Mesh(geo, mo); om.frustumCulled = false; g.add(om);
      const Ui = { uPn: U.uPn, uPd: U.uPd, uRs: { value: ri }, uRi: U.uRi, uRo: U.uRo, uTy: U.uTy, uMd: U.uMd, uGx: U.uGx };
      const mi = pMat(ctx, inHex, { ns: 0.2, na: 0.25, bump: 0.3, ro: 0.4, cc: 0.3, sss: 0.2, clip, side: T.BackSide });
      { const f0 = mi.onBeforeCompile, k0 = mi.customProgramCacheKey; mi.onBeforeCompile = (sh, r) => { f0.call(mi, sh, r); Object.assign(sh.uniforms, Ui);
        sh.vertexShader = sh.vertexShader.replace("#include <common>", "#include <common>\nattribute vec3 aC;uniform float uRs;").replace("#include <begin_vertex>", "#include <begin_vertex>\ntransformed=aC+(transformed-aC)*uRs;"); };
        mi.customProgramCacheKey = () => k0() + "|tin"; }
      const im = new T.Mesh(tubeGeo(T, crv, seg, low ? 14 : 20, false), mi); im.frustumCulled = false; g.add(im);
      const t = { crv, U, Ui, ri0: ri, ro0: ro, pa: spaced(T, pts, 2) }; tubes.push(t); return t;
    };
    const Pv = VP.clone().multiplyScalar(K.R), Hi = VP.clone().multiplyScalar(70);
    const aff = mkTube([V(-230, 118, 0), V(-150, 112, 0), V(-90, 104, 0), V(-50, 96, 0), Pv.clone().add(V(-6, -4, 0)), Hi.clone().add(V(-10, 2, 0))], K.RA, K.RA + K.WA, 0, low ? 70 : 110, "#d9a3a8", clip0, 0);
    const eff = mkTube([Hi.clone().add(V(10, 4, 0)), Pv.clone().add(V(8, -2, 0)), V(-14, 112, 0), V(14, 142, 0), V(60, 172, 0), V(130, 196, 0)], K.RE, K.RE + K.WE, 0, low ? 70 : 110, "#d9a3a8", clip0, 0);
    const Pu = UPd.clone().multiplyScalar(K.R);
    const pct = mkTube([UPd.clone().multiplyScalar(86), Pu, V(60, -122, 0), V(82, -150, 0), V(128, -170, 0), V(200, -176, 0), V(270, -160, 0)], 11, 26, 1, low ? 80 : 120, "#e0b7bf", clip0, 0);
    const dtc = V(-34, 140, 0), dtb = mkTube([V(-34, 140, -170), V(-36, 139, -60), dtc.clone(), V(-34, 140, 30)], 8, 19, 2, 30, "#d8aab8", clip0, 0);
    aff.U.uGx.value.set(-78, -38);   // гранулирани (юкстагломерулни) клетки: в стената на аферентната артериола до полюса (в среза)
    // ---- капилярно кълбо: 5 лобула от бримки (фиби) между аферентния и еферентния край ----
    // лобули („карфиол“): всяка бримка тръгва от дръжката на лобула (към хилуса), криволичи по повърхността му и се връща по друг път
    const e1 = V(1, 0, 0).sub(VP.clone().multiplyScalar(VP.x)).normalize(), e2 = VP.clone().cross(e1).normalize();
    const loops = [], NLb = low ? 5 : 6, NLp = low ? 6 : 9, lobs = [];
    for (let lb = 0; lb < NLb; lb++) { const ph = lb / NLb * 6.283 + 0.3, d = VP.clone().negate().add(e1.clone().multiplyScalar(0.95 * Math.cos(ph))).add(e2.clone().multiplyScalar(0.95 * Math.sin(ph))).normalize();
      const rl = 30 + 6 * R(), Lc = d.clone().multiplyScalar(40 + 6 * R()); if (Lc.z > 18) Lc.z = 18; lobs.push([Lc, rl]);
      const S0 = Hi.clone().sub(Lc).normalize(), U0 = V(R() - 0.5, R() - 0.5, R() - 0.5).cross(S0).normalize(), W0 = S0.clone().cross(U0);
      for (let lp = 0; lp < NLp; lp++) { const b0 = lp / NLp * 6.283 + R() * 0.6, amp = 0.75 + 0.25 * R(), pts = [], N = 26, rr0 = rl * (0.82 + 0.18 * R()), ph2 = R() * 6.28;
        for (let i = 0; i <= N; i++) { const t = i / N, al = Math.PI * amp * Math.sin(Math.PI * t) * 0.92, be = b0 + 1.1 * Math.sin(2 * Math.PI * t) + 0.25 * Math.sin(7 * Math.PI * t + ph2);
          const dir = S0.clone().multiplyScalar(Math.cos(al)).add(U0.clone().multiplyScalar(Math.cos(be) * Math.sin(al))).add(W0.clone().multiplyScalar(Math.sin(be) * Math.sin(al)));
          const rr = rr0 * (1 + 0.08 * Math.sin(11 * Math.PI * t + lp)), p = Lc.clone().addScaledVector(dir, rr);
          if (t < 0.08 || t > 0.92) p.lerp(Hi, (t < 0.5 ? 0.08 - t : t - 0.92) / 0.08 * 0.9);
          if (p.length() > 86) p.multiplyScalar(86 / p.length()); if (p.z > 44) p.z = 44; pts.push(p); }
        loops.push(pts); } }
    // слети геометрии (едно рисуване); aL = номер на бримката (затворени при gn)
    const NLoop = loops.length, segL = low ? 56 : 90, rsL = low ? 6 : 8;
    const tuftGeo = (() => { const P = [], Nn = [], A = [], Lid = [], I = []; let base = 0;
      loops.forEach((pts, li) => { const tg = tubeGeo(T, new T.CatmullRomCurve3(pts, false, "centripetal"), segL, rsL, false), p = tg.attributes.position.array, n = tg.attributes.normal.array, a = tg.attributes.aC.array, ix = tg.index.array;
        for (let i = 0; i < p.length; i++) { P.push(p[i]); Nn.push(n[i]); A.push(a[i]); } for (let i = 0; i < p.length / 3; i++) Lid.push(li); for (let i = 0; i < ix.length; i++) I.push(ix[i] + base); base += p.length / 3; tg.dispose(); });
      const G0 = new T.BufferGeometry(); G0.setAttribute("position", new T.Float32BufferAttribute(P, 3)); G0.setAttribute("normal", new T.Float32BufferAttribute(Nn, 3)); G0.setAttribute("aC", new T.Float32BufferAttribute(A, 3)); G0.setAttribute("aL", new T.Float32BufferAttribute(Lid, 1)); G0.setIndex(I); return G0; })();
    const tU = { uRs: { value: K.RC + 0.6 }, uCl: { value: 0 }, uPale: { value: lin(T, "#e4d6dc") } };
    const tM = pMat(ctx, C.tuft, { ns: 0.22, na: 0.35, bump: 0.45, ro: 0.5, cc: 0.25, sss: 0.3, pat: 1, ps: 0.16, c2: "#7e5677", k: 0.6, edge: 0.4 });
    { const f0 = tM.onBeforeCompile, k0 = tM.customProgramCacheKey; tM.onBeforeCompile = (sh, r) => { f0.call(tM, sh, r); Object.assign(sh.uniforms, tU);
      sh.vertexShader = sh.vertexShader.replace("#include <common>", "#include <common>\nattribute vec3 aC;attribute float aL;uniform float uRs,uCl;varying float vCl;").replace("#include <begin_vertex>", "#include <begin_vertex>\nvCl=step(aL,uCl-.5);transformed=aC+(transformed-aC)*uRs*(1.+.25*vCl);");
      sh.fragmentShader = sh.fragmentShader.replace("#include <common>", "#include <common>\nvarying float vCl;uniform vec3 uPale;").replace("#include <roughnessmap_fragment>", "diffuseColor.rgb=mix(diffuseColor.rgb,uPale,vCl*.8);\n#include <roughnessmap_fragment>"); };
      tM.customProgramCacheKey = () => k0() + "|tuft"; }
    const tuft = new T.Mesh(tuftGeo, tM); tuft.frustumCulled = false; g.add(tuft);
    // подоцити: тела върху бримките (отвън спрямо центъра на кълбото); при gn се сплескват
    const NPo = low ? 34 : 56, podo = mInst(ctx, new T.SphereGeometry(1, 14, 10), pMat(ctx, C.podo, { ns: 0.45, na: 0.35, bump: 0.45, ro: 0.5, cc: 0.2, sss: 0.3, crumple: 0.3, cf: 0.7, edge: 0.3 }), NPo, g), poP = [];
    for (let k = 0; k < NPo; k++) { const pts = loops[k % NLoop], i = 2 + Math.floor(R() * (pts.length - 4)), c = pts[i].clone(), n = c.clone().sub(Hi.clone().multiplyScalar(0.3)).normalize(); poP.push([c.addScaledVector(n, K.RC + 2), n]); }
    // ---- бримката отпред (силите на Старлинг): фиба в равнината z = ZF, отворена надлъжно ----
    const fl = [Hi.clone().add(V(-8, 0, 4)), V(-42, 54, 20), V(-50, 30, K.ZF), V(-48, 2, K.ZF), V(-36, -26, K.ZF), V(-18, -38, K.ZF), V(0, -26, K.ZF), V(4, 2, K.ZF), V(-4, 32, K.ZF - 2), V(-10, 56, 16), Hi.clone().add(V(8, 0, 4))];
    const fLoop = mkTube(fl, K.RC, K.RC + 0.9, 0, low ? 120 : 180, "#e1b5bb", [new T.Plane(V(0, 0, -1), K.ZF)], K.ZF);
    const flA = fLoop.pa, flMid = V(-24, 6, K.ZF);
    // стрелки: P_GC навън от оста; P_B и π навътре от Боумановото пространство — при u = 0,3 (начало) и 0,7 (край)
    const AR = [0.3, 0.7].map(u => { const p = flA.crv.getPointAt(u), t = flA.crv.getTangentAt(u), n = t.clone().cross(ctx.Z).normalize(); if (n.dot(p.clone().sub(flMid)) < 0) n.negate();
      return { p, t, n, pgc: arrow(ctx, g, C.pgc), pb: arrow(ctx, g, C.pb), pi: arrow(ctx, g, C.pi) }; });
    // ---- частици ----
    const ax = randAxes(R, 200);
    const NRB = low ? 18 : 28, rbM = rbcMat(ctx), rbs = mInst(ctx, rbcGeo(T, 7.5, low ? 18 : 28), rbM, NRB, g), rbU = new Float32Array(NRB); for (let k = 0; k < NRB; k++) rbU[k] = R();
    const NF = low ? 70 : 110, wat = mInst(ctx, molGeo(T, "h2o", 2.4, low ? 7 : 10), new T.MeshPhysicalMaterial({ color: lin(T, C.h2o), roughness: 0.45, emissive: lin(T, C.h2o), emissiveIntensity: 0.15, envMapIntensity: ctx.real ? 0.4 : 0.15 }), NF + 40, g);
    // пътища на филтрата: повърхност на кълбото → Боуманово пространство → уринарен полюс → тубул
    const pf = PL(NF, 7), fU = new Float32Array(NF), Q = ctx._a;
    const pctPts = pct.pa;
    for (let k = 0; k < NF; k++) { const pts = loops[k % NLoop], i = 1 + Math.floor(R() * (pts.length - 2)), c = pts[i], n = c.clone().normalize(); Q.copy(c).addScaledVector(n, K.RC + 0.5);
      plPut(pf, k, 0, Q.x, Q.y, Q.z); Q.addScaledVector(n, 8 + 6 * R()); plPut(pf, k, 1, Q.x, Q.y, Q.z);
      const w = Q.clone().normalize().multiplyScalar(91 + 3 * R()); plPut(pf, k, 2, w.x, w.y, Math.min(w.z, -2)); const m2 = w.clone().lerp(Pu, 0.6).normalize().multiplyScalar(92); plPut(pf, k, 3, m2.x, m2.y, Math.min(m2.z, -2));
      const u0 = UPd.clone().multiplyScalar(90); plPut(pf, k, 4, u0.x + (R() - 0.5) * 8, u0.y, -2 - 4 * R()); pathAt(pctPts, 0.25, Q); plPut(pf, k, 5, Q.x + (R() - 0.5) * 10, Q.y + (R() - 0.5) * 10, -3 - 3 * R());
      pathAt(pctPts, 0.92, Q); plPut(pf, k, 6, Q.x + (R() - 0.5) * 10, Q.y + (R() - 0.5) * 10, -3 - 3 * R()); plFin(pf, k, 7); fU[k] = R(); }
    // филтрат от бримката отпред: ∝ нетното налягане по дължината (prof)
    const NFL = 40, fls = new Float32Array(NFL * 3).fill(-1);
    const NAl = 26, alb = mInst(ctx, new T.BoxGeometry(1.6, 1.1, 1.1), new T.MeshPhysicalMaterial({ color: lin(T, C.alb), roughness: 0.5, emissive: lin(T, C.alb), emissiveIntensity: 0.12 }), NAl, g), alU = new Float32Array(NAl * 3);
    for (let k = 0; k < NAl; k++) { alU[3 * k] = R(); alU[3 * k + 1] = R() * 6.28; alU[3 * k + 2] = R(); }
    const mdGlow = new T.Sprite(new T.SpriteMaterial({ map: ctx.glowT, color: lin(T, C.md), depthWrite: false, transparent: true, toneMapped: false, opacity: 0 })); mdGlow.position.set(dtc.x, dtc.y - 14, 2); mdGlow.scale.setScalar(40); mdGlow.renderOrder = 9; g.add(mdGlow);
    const st = { t: 0, ka: SP(1), ke: SP(1), kc: SP(1), kg: SP(0), fl: SP(1), md: SP(0.5) };
    const lab = { aff: V(-150, 128, 0), eff: V(60, 186, 0), caps: V(-74, -66, 0), tuft: V(18, 6, 30), pct: V(150, -150, 0), pct2: V(72, -128, 0), aff2: V(-108, 126, 0), md: V(-34, 116, 4), gran: V(-82, 84, 0),
      pgc: AR[0].p.clone().addScaledVector(AR[0].n, 22), pb: AR[1].p.clone().addScaledVector(AR[1].n, 14).addScaledVector(AR[1].t, 8), pi: AR[0].p.clone().addScaledVector(AR[0].n, 14).addScaledVector(AR[0].t, -9) };
    const tubeR = (t, ri) => { const wall = Math.sqrt(t.ro0 * t.ro0 - t.ri0 * t.ri0), ro = Math.sqrt(ri * ri + wall * wall); t.U.uRs.value = ro; t.U.uRo.value = ro; t.U.uRi.value = ri; t.Ui.uRs.value = ri; };
    return { g, st, fog: ctx.fogG,
      upd(ctx, S, dt, t, i) {
        st.t += dt; const tt = st.t, P = ctx._c, P2 = ctx._d;
        { const F = FOC[i] || FOC[1], fd = ctx.G.cam.position.distanceTo(ctx._e.set(F[0], F[1], F[2])); ctx.fogG.near = fd + 60; ctx.fogG.far = fd + 520; }
        const RBF = num(S.RBF, 1100), GFR = num(S.GFR, 125), Kf = num(S.Kf, 12.5), pb = num(S.pb, 18), kfr = clamp(Kf / 12.5, 0.1, 1.4);
        // диаметри (∝ тонус^−½, подчертано ×2 спрямо Поазьой); капсулата и тубулът — разтегнати ∝ P_B
        const ka = spr(st.ka, Math.pow(clamp(num(S.affTone, 1), 0.3, 4), -0.5), 5, dt), ke = spr(st.ke, Math.pow(clamp(num(S.effTone, 1), 0.3, 4), -0.5), 5, dt);
        tubeR(aff, K.RA * ka); tubeR(eff, K.RE * ke);
        const kc = spr(st.kc, 1 + 0.28 * clamp((pb - 18) / 22, 0, 1.3), 3, dt); caps.scale.setScalar(kc); tubeR(pct, 11 * (1 + 0.9 * (kc - 1) / 0.28 * 0.5));
        // gn: по-дебели стени, част от бримките затворени, сплескани подоцити
        const gn = spr(st.kg, clamp((1 - kfr) / 0.65, 0, 1), 3, dt); tU.uRs.value = K.RC + 0.6 + 1.6 * gn; tU.uCl.value = Math.round(NLoop * 0.45 * gn);
        for (let k = 0; k < NPo; k++) { const [c, n] = poP[k]; ctx._q.setFromUnitVectors(ctx.Y, n); ctx._s.set(4.2 * (1 + 0.35 * gn), 2.6 * (1 - 0.65 * gn), 3.4 * (1 + 0.3 * gn)); ctx._m.compose(P.copy(c).addScaledVector(n, -1.4 * gn), ctx._q, ctx._s); podo.setMatrixAt(k, ctx._m); }
        podo.count = NPo; podo.instanceMatrix.needsUpdate = true;
        // macula densa: свети ∝ доставката на NaCl (≈ GFR)
        const md = spr(st.md, clamp((GFR - 50) / 120, 0, 1), 2, dt); dtb.U.uMd.value = 0.25 + 1.1 * md; mdGlow.material.opacity = 0.15 + 0.55 * md;
        // еритроцити: аферентна → (кълбо) → еферентна и в бримката отпред; скорост и брой ∝ RBF
        const fr = clamp(RBF / 1100, 0, 2), nR = Math.round(NRB * clamp(0.25 + 0.75 * fr, 0.1, 1)); let n = 0;
        for (let k = 0; k < nR; k++) { rbU[k] = (rbU[k] + dt * 0.05 * (0.3 + fr)) % 1; const u = rbU[k], which = k % 3, pa = which === 0 ? aff.pa : which === 1 ? eff.pa : flA, sc = which === 2 ? 0.78 : which === 0 ? clamp(ka, 0.6, 1.2) : clamp(ke * 0.95, 0.55, 1.1);
          if (which === 2 && tU.uCl.value > 0 && gn > 0.7) continue;
          pathAt(pa, u, P); pathAt(pa, Math.min(1, u + 0.01), P2); P2.sub(P).normalize(); if (which !== 2) P.z = -2.5; else P.z -= 0.8;
          ctx._q.setFromUnitVectors(ctx.Y, P2); ctx._s.set(sc, sc * 1.1, sc); ctx._m.compose(P, ctx._q, ctx._s); rbs.setMatrixAt(n++, ctx._m); }
        rbs.count = n; rbs.instanceMatrix.needsUpdate = true;
        // филтрат (вода): брой и скорост ∝ GFR
        const gf = clamp(GFR / 125, 0, 1.6), nF = Math.round(NF * clamp(gf / 1.2, 0, 1)); let nw = 0;
        for (let k = 0; k < nF; k++) { fU[k] = (fU[k] + dt * 0.045 * (0.4 + 0.6 * gf)) % 1; const u = fU[k], e = sm(u * 12) * sm((1 - u) * 12); plAt(pf, k, u, P); putMol(ctx, wat, nw++, P, k, tt, ax, Math.max(1e-3, e)); }
        // бримката отпред: изтичане ∝ max(0, нетно налягане) в точката (prof)
        const pr = S.prof, np = pr && pr.length ? pr.length : 0;
        for (let k = 0; k < NFL; k++) { let s = fls[3 * k];
          if (s < 0) { if (Math.random() < dt * 6 * gf) { const u = 0.08 + 0.84 * Math.random(), x = u, j = np ? Math.min(np - 1, Math.round(x * (np - 1))) : 0, net = np ? Math.max(0, pr[j][3]) : 10;
            if (Math.random() < net / 18) { fls[3 * k] = 0; fls[3 * k + 1] = u; fls[3 * k + 2] = Math.random() * 6.28; } } continue; }
          s += dt * 0.6; if (s >= 1) { fls[3 * k] = -1; continue; } fls[3 * k] = s; const u = fls[3 * k + 1], a = fls[3 * k + 2];
          const ti = Math.min(1, u), pa = flA; pathAt(pa, ti, P); pathAt(pa, Math.min(1, ti + 0.01), P2); P2.sub(P).normalize(); ctx._e.copy(P2).cross(ctx.Z).normalize(); if (ctx._e.dot(ctx._a.copy(P).sub(flMid)) < 0) ctx._e.negate();
          P.addScaledVector(ctx._e, (K.RC + 1) + 14 * s).z -= 3 * Math.abs(Math.sin(a)) * s; putMol(ctx, wat, nw++, P, k + 120, tt, ax, sm(s * 8) * sm((1 - s) * 5)); }
        wat.count = nw; wat.instanceMatrix.needsUpdate = true;
        // албумин в бримката: по-гъст към еферентния край (∝ π)
        const piA = num(S.piA, 26), piE = num(S.piE, 36); let na = 0;
        for (let k = 0; k < NAl; k++) { alU[3 * k] = (alU[3 * k] + dt * 0.02 * (0.3 + fr)) % 1; const u = alU[3 * k], piu = piA + (piE - piA) * u; if (alU[3 * k + 2] > piu / 44) continue;
          pathAt(flA, u, P); const a = alU[3 * k + 1] + tt * 0.4; P.x += 1.6 * Math.cos(a); P.y += 1.6 * Math.sin(a); P.z -= 1.4; putMol(ctx, alb, na++, P, k + 150, tt, ax, 1); }
        alb.count = na; alb.instanceMatrix.needsUpdate = true;
        // стрелки на силите (mmHg → µm: 0,45 µm/mmHg); видими в етапи 4, 6, 7
        const show = i === 3 || i === 5 || i === 6, Pgc = num(S.Pgc, 60), k5 = 0.45;
        AR.forEach((A, j) => { A.pgc.visible = A.pb.visible = A.pi.visible = show; if (!show) return; const pi = j ? piE : piA, wd = 0.9;
          setArrow(A.pgc, A.p, A.n, Pgc * k5, wd, ctx);
          const Lb = pb * k5, Lp = pi * k5; ctx._e.copy(A.n).negate();
          setArrow(A.pb, ctx._a.copy(A.p).addScaledVector(A.t, 6).addScaledVector(A.n, K.RC + 1.2 + Lb), ctx._e, Lb, wd, ctx);
          setArrow(A.pi, ctx._a.copy(A.p).addScaledVector(A.t, -6).addScaledVector(A.n, K.RC + 1.2 + Lp), ctx._e, Lp, wd, ctx); });
        lab.pgc.copy(AR[0].p).addScaledVector(AR[0].n, Pgc * k5 + 4);
      },
      lab(ctx, S, i) { const W = p => ctx._d.copy(p);
        if (i === 1) { label(ctx, TT(TX.aff), W(lab.aff)); label(ctx, TT(TX.eff), W(lab.eff)); label(ctx, TT(TX.caps), W(lab.caps)); label(ctx, TT(TX.tuft), W(lab.tuft)); label(ctx, TT(TX.pct), W(lab.pct)); }
        else if (i === 3) { label(ctx, TT(TX.lPgc), W(lab.pgc)); label(ctx, TT(TX.lPb), W(lab.pb)); label(ctx, TT(TX.lPi), W(lab.pi)); }
        else if (i === 4) { label(ctx, TT(TX.md), W(lab.md)); label(ctx, TT(TX.gran), W(lab.gran)); label(ctx, TT(TX.aff), W(lab.aff2)); label(ctx, TT(TX.eff), W(lab.eff)); }
        else if (i === 5) { label(ctx, TT(TX.eff), W(lab.eff)); label(ctx, TT(TX.tuft), W(lab.tuft)); label(ctx, TT(TX.lPgc), W(lab.pgc)); }
        else { label(ctx, TT(TX.caps), W(lab.caps)); label(ctx, TT(TX.tuft), W(lab.tuft)); label(ctx, TT(TX.pct), W(lab.pct2)); label(ctx, TT(TX.lPi), W(lab.pi)); }
      }
    };
  }

  // ================= 3 · Филтърът (единици по 10 nm): ендотел с фенестри, ГБМ, краченца с процепни диафрагми, подоцит =================
  // y нагоре: лумен (y < 0) → ендотел 0…5 → ГБМ 5…38 (rara interna 5–10, densa 10–33, rara externa 33–38) → краченца 38…56 → Боуманово пространство
  const FW = 120, FD = 90, NFP = 9, FPW = 22, FSL = 4;   // половин ширина, дълбочина, брой краченца, ширина, процеп (×10 nm)
  const GBMS = `uniform float uG0,uG1;
float gh(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
float gn2(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(gh(i),gh(i+vec2(1,0)),f.x),mix(gh(i+vec2(0,1)),gh(i+vec2(1,1)),f.x),f.y);}
vec3 capCol(vec3 P,inout float rf,inout vec3 em){float y=(P.y-uG0)/max(uG1-uG0,.1);float n=gn2(P.xy*.6)*.5+gn2(P.xy*2.1)*.35+gn2(P.xy*5.)*.15;
 vec3 r=vec3(.66,.55,.62),d=vec3(.31,.2,.29);float k=smoothstep(.1,.2,y)*(1.-smoothstep(.82,.9,y));vec3 c=mix(r,d,k)*(.8+.4*n);rf=.6;return c;}`;
  function sFilt(ctx) {
    const T = ctx.T, g = new T.Group(), low = ctx.low, R = RNG(29), V = (x, y, z) => new T.Vector3(x, y, z);
    g.add(new T.HemisphereLight(0xffffff, lin(T, "#a8929c"), 0.26)); { const d = new T.DirectionalLight(0xffffff, 0.8); d.position.set(-5, 7, 5); g.add(d); } { const d2 = new T.DirectionalLight(lin(T, "#ffe3ea"), 0.4); d2.position.set(4, -2, -6); g.add(d2); }
    lightBack(ctx, g, "#d3c1c7", "#c2adb5", "#a98f99", 1400, 3);
    ctx.fogF = new T.Fog(new T.Color("#ccb9bf"), 200, 700);
    const clip = [new T.Plane(V(0, 0, -1), 0)];
    // плазма (лумен) отдолу и ликвороподобен филтрат горе: полупрозрачни обеми
    { const pl = new T.Mesh(new T.BoxGeometry(2 * FW + 60, 60, FD + 20), new T.MeshBasicMaterial({ color: lin(T, "#e8b9bd"), transparent: true, opacity: 0.22, depthWrite: false })); pl.position.set(0, -30.5, -FD / 2); pl.renderOrder = 3; g.add(pl); }
    // ендотел: лист с кръгли отвори (фенестри) + стени на отворите; предният ръб е на сегменти (срез през фенестрите)
    // решетка от фенестри (редове по z през 130 nm, отместени); радиус 36–49 (×10 nm → Ø 70–100 nm). Същата формула е в шейдъра.
    const fen = []; for (let j = 0; j * 13 < FD - 4; j++) for (let i = 0; i < 2 * FW / 13; i++) { const x = -FW + 6 + i * 13 + (j % 2) * 6.5; if (x > FW - 3) continue; fen.push([x, -j * 13, 3.6 + 1.3 * ((i * 0.37 + j * 0.61) % 1)]); }
    const eM = pMat(ctx, C.endo, { ns: 0.15, na: 0.25, bump: 0.3, ro: 0.5, cc: 0.2, sss: 0.25, clip, side: T.DoubleSide, edge: 0.2 });
    { const f0 = eM.onBeforeCompile, k0 = eM.customProgramCacheKey; eM.onBeforeCompile = (sh, r) => { f0.call(eM, sh, r);
      sh.vertexShader = sh.vertexShader.replace("#include <common>", "#include <common>\nvarying vec3 vWf;").replace("#include <project_vertex>", "#include <project_vertex>\nvWf=(modelMatrix*vec4(transformed,1.)).xyz;");
      sh.fragmentShader = sh.fragmentShader.replace("#include <common>", "#include <common>\nvarying vec3 vWf;").replace("#include <clipping_planes_fragment>",
        `#include <clipping_planes_fragment>\n{float j=floor(-vWf.z/13.+.5),i=floor((vWf.x+${FW.toFixed(1)}-6.-mod(j,2.)*6.5)/13.+.5);vec2 c=vec2(-${FW.toFixed(1)}+6.+i*13.+mod(j,2.)*6.5,-j*13.);float r=3.6+1.3*fract(i*.37+j*.61);if(j>=0.&&length(vWf.xz-c)<r)discard;}`); };
      eM.customProgramCacheKey = () => k0() + "|fen"; }
    const eSheet = new T.Mesh(new T.BoxGeometry(2 * FW, 5, FD, 1, 1, 1), eM); eSheet.position.set(0, 2.5, -FD / 2); g.add(eSheet);
    const fw = mInst(ctx, new T.CylinderGeometry(1, 1, 5, 18, 1, true), pMat(ctx, "#cfa9b0", { ns: 0.3, na: 0.2, bump: 0.2, ro: 0.5, sss: 0.2, clip, side: T.DoubleSide }), fen.length, g);
    fen.forEach((f, k) => { ctx._s.set(f[2], 1, f[2]); ctx._m.compose(V(f[0], 2.5, f[1]), ctx._q.identity(), ctx._s); fw.setMatrixAt(k, ctx._m); }); fw.count = fen.length; fw.instanceMatrix.needsUpdate = true;
    // ГБМ: кутия; предната страна (срез) показва lamina rara interna / densa / rara externa (капачка)
    const GU = { uPn: { value: V(0, 0, 1) }, uPd: { value: 0 }, uG0: { value: 5 }, uG1: { value: 38 } };
    const gbM = capPatch(pMat(ctx, "#b89bb0", { ns: 0.35, na: 0.35, bump: 0.4, ro: 0.6, cc: 0.1, sss: 0.2, clip, edge: 0.2 }), "gbm", GU, GBMS, false);
    const gbm = new T.Mesh(new T.BoxGeometry(2 * FW, 1, FD + 4, 1, 1, 1), gbM); gbm.position.set(0, 0, -FD / 2 + 2); g.add(gbm);
    // отрицателни заряди (хепарансулфат) в lamina rara
    const chg = []; { const cv = document.createElement("canvas"); cv.width = cv.height = 64; const c = cv.getContext("2d"); c.fillStyle = "#1c7ed6"; c.beginPath(); c.arc(32, 32, 26, 0, 6.3); c.fill(); c.fillStyle = "#fff"; c.fillRect(16, 28, 32, 8); ctx.chgT = new T.CanvasTexture(cv);
      const sm0 = new T.SpriteMaterial({ map: ctx.chgT, transparent: true, depthWrite: false }); for (let k = 0; k < (low ? 12 : 18); k++) { const s = new T.Sprite(sm0); s.scale.setScalar(3.2); s.userData = { x: -FW + 8 + (2 * FW - 16) * (k + R()) / (low ? 12 : 18), lay: k % 2 }; g.add(s); chg.push(s); } }
    // краченца на подоцитите: заоблени греди по z (от два подоцита — два тона); процепни диафрагми („цип“ от нефрин) между тях
    const fpG = rbox(T, 1, 1, FD, 0.42, 4, 4, 6), fpM = pMat(ctx, C.feet, { ns: 0.25, na: 0.3, bump: 0.35, ro: 0.5, cc: 0.2, sss: 0.3, clip, edge: 0.3 }), fpM2 = pMat(ctx, C.feet2, { ns: 0.25, na: 0.3, bump: 0.35, ro: 0.5, cc: 0.2, sss: 0.3, clip, edge: 0.3 });
    const fpA = mInst(ctx, fpG, fpM, NFP, g), fpB = mInst(ctx, fpG, fpM2, NFP, g);
    const NRg = Math.round(FD / 3), sdR = mInst(ctx, new T.CylinderGeometry(0.28, 0.28, 1, 5, 1), new T.MeshPhysicalMaterial({ color: lin(T, C.slit), roughness: 0.5 }), NFP * NRg, g), sdC = mInst(ctx, new T.CylinderGeometry(0.45, 0.45, FD, 6, 1), new T.MeshPhysicalMaterial({ color: lin(T, C.slit), roughness: 0.5 }), NFP, g);
    // подоцит: тяло и първични израстъци към краченцата
    const pdM = pMat(ctx, C.feet, { ns: 0.12, na: 0.3, bump: 0.4, ro: 0.5, cc: 0.2, sss: 0.3, crumple: 2.5, cf: 0.05, edge: 0.3 }), pdy = new T.Group(); g.add(pdy);
    { const b = new T.Mesh(new T.SphereGeometry(1, 40, 28), pdM); b.scale.set(52, 20, 30); b.position.set(-18, 88, -52); pdy.add(b);
      const nuc = new T.Mesh(new T.SphereGeometry(1, 28, 20), pMat(ctx, "#8c6a8a", { ns: 0.2, na: 0.3, bump: 0.3 })); nuc.scale.set(30, 12, 18); nuc.position.set(-18, 88, -40); nuc.visible = false; pdy.add(nuc);
      for (let k = 0; k < NFP; k += 2) { const x = -FW + FPW / 2 + 4 + k * (FPW + FSL); pdy.add(new T.Mesh(taper(T, new T.CatmullRomCurve3([V(-18 + (x + 18) * 0.3, 80, -52), V(x * 0.85, 66, -40), V(x, 57, -30)]), 6, 3.5, 24, 10), pdM)); }
      const b2 = new T.Mesh(new T.SphereGeometry(1, 32, 22), pMat(ctx, C.feet2, { ns: 0.12, na: 0.3, bump: 0.4, ro: 0.5, sss: 0.3, crumple: 2.5, cf: 0.05, edge: 0.3 })); b2.scale.set(40, 18, 26); b2.position.set(110, 84, -70); pdy.add(b2); }
    // молекули (увеличени ≈ 10×) и еритроцит
    const ax = randAxes(R, 200), NS = low ? 44 : 64, kinds = [["h2o", C.h2o, 2.6], ["na", C.na, 2.3], ["glc", C.glc, 2.4], ["urea", C.urea, 2.3]];
    const mm = kinds.map(([k, c, s]) => molMesh(ctx, k, c, NS, s, g));
    const NAl = low ? 8 : 12, alb = mInst(ctx, rbox(T, 7, 4.2, 4.2, 1.2, 3, 2, 2), new T.MeshPhysicalMaterial({ color: lin(T, C.alb), roughness: 0.5, emissive: lin(T, C.alb), emissiveIntensity: 0.12 }), NAl, g);
    const rb = new T.Mesh(rbcGeo(T, 750, low ? 48 : 72), rbcMat(ctx)); rb.rotation.z = 0.04; g.add(rb);
    // пътища: лумен → фенестра → ГБМ → процеп → Боуманово пространство (изчислени от геометрията)
    const ps = PL(NS * 4, 6), sU = new Float32Array(NS * 4), slitX = k => -FW + 4 + (k + 1) * (FPW + FSL) - FSL / 2, inner = fen.filter(f => f[1] < -6);
    for (let k = 0; k < NS * 4; k++) { const f = inner[Math.floor(R() * inner.length)], z = clamp(f[1], -FD + 4, -4), sx = slitX(Math.min(NFP - 2, Math.max(0, Math.round((f[0] + FW - 4) / (FPW + FSL)) - 1 + Math.round(R()))));
      plPut(ps, k, 0, f[0] + (R() - 0.5) * 30, -26 - 10 * R(), z + (R() - 0.5) * 10); plPut(ps, k, 1, f[0], -1, z); plPut(ps, k, 2, f[0] + (sx - f[0]) * 0.3 + (R() - 0.5) * 6, 20, z + (R() - 0.5) * 6);
      plPut(ps, k, 3, sx, 37, z); plPut(ps, k, 4, sx, 46, z); plPut(ps, k, 5, sx + (R() - 0.5) * 40, 80 + 20 * R(), z + (R() - 0.5) * 12); plFin(ps, k, 6); sU[k] = R(); }
    const pa = PL(NAl, 4), aU = new Float32Array(NAl); for (let k = 0; k < NAl; k++) { const f = inner[Math.floor(R() * inner.length)], z = clamp(f[1], -FD + 4, -4); plPut(pa, k, 0, f[0] + (R() - 0.5) * 30, -24 - 8 * R(), z); plPut(pa, k, 1, f[0], -2, z); plPut(pa, k, 2, f[0] + (R() - 0.5) * 4, 7.5, z); plPut(pa, k, 3, f[0] + (R() - 0.5) * 30, -26, z); plFin(pa, k, 4); aU[k] = R(); }
    const st = { t: 0, kg: SP(0), rb: 0 };
    const lab = { fen: V(fen[3][0], 1, 2), gbm: V(70, 22, 2), slit: V(slitX(5), 42, 2), podo: V(-18, 100, -40), lumen: V(-70, -30, 2) };
    return { g, st, fog: ctx.fogF,
      upd(ctx, S, dt) {
        st.t += dt; const t = st.t, P = ctx._c, GFR = num(S.GFR, 125), Kf = num(S.Kf, 12.5), kfr = clamp(Kf / 12.5, 0.1, 1.4);
        { const F = FOC[2], fd = ctx.G.cam.position.distanceTo(ctx._e.set(F[0], F[1], F[2])); ctx.fogF.near = fd + 20; ctx.fogF.far = fd + 260; }
        // gn: ГБМ се удебелява (до ×2,4), краченцата се сплескват и сливат (процепите изчезват)
        const gn = spr(st.kg, clamp((1 - kfr) / 0.65, 0, 1), 3, dt), th = 33 * (1 + 1.4 * gn), y1 = 5 + th, dY = th - 33;
        gbm.scale.y = th; gbm.position.y = 5 + th / 2; GU.uG1.value = y1;
        chg.forEach(s => { s.position.set(s.userData.x, s.userData.lay ? y1 - 2.5 : 7.5, 1.5); });
        const wF = FPW + FSL * 0.95 * gn, hF = 18 * (1 - 0.45 * gn), slitOpen = 1 - sm(gn * 1.4);
        let nA = 0, nB = 0, nr = 0;
        for (let k = 0; k < NFP; k++) { const x = -FW + 4 + FPW / 2 + k * (FPW + FSL); ctx._s.set(wF, hF, 1); ctx._m.compose(P.set(x, y1 + hF / 2, -FD / 2), ctx._q.identity(), ctx._s);
          if (k % 2) fpB.setMatrixAt(nB++, ctx._m); else fpA.setMatrixAt(nA++, ctx._m);
          if (k < NFP - 1 && slitOpen > 0.05) { const sx = x + (FPW + FSL) / 2, yz = y1 + 2.6; ctx._q.setFromUnitVectors(ctx.Y, ctx.Z); ctx._s.set(1, 1, 1); ctx._m.compose(P.set(sx, yz, -FD / 2), ctx._q, ctx._s); sdC.setMatrixAt(k, ctx._m);
            for (let j = 0; j < NRg; j++) { ctx._eu.set(0, 0, Math.PI / 2 + (j % 2 ? 0.35 : -0.35)); ctx._q.setFromEuler(ctx._eu); ctx._s.set(1, FSL * slitOpen + 0.6, 1); ctx._m.compose(P.set(sx, yz, -FD + 1.5 + j * 3), ctx._q, ctx._s); sdR.setMatrixAt(nr++, ctx._m); } } }
        fpA.count = nA; fpB.count = nB; sdC.count = slitOpen > 0.05 ? NFP - 1 : 0; sdR.count = nr; [fpA, fpB, sdC, sdR].forEach(m => { m.instanceMatrix.needsUpdate = true; });
        pdy.position.y = dY - 7 * gn;
        // малки молекули: брой ∝ GFR, скорост ∝ GFR/K_f (= средното нетно налягане)
        const nfp = clamp(GFR / Math.max(Kf, 0.5) / 10, 0.05, 2), nS = Math.round(NS * 4 * clamp(GFR / 125, 0.05, 1.3) / 1.3), cnt = [0, 0, 0, 0];
        for (let k = 0; k < nS; k++) { sU[k] = (sU[k] + dt * 0.06 * (0.25 + 0.75 * nfp) * (0.7 + 0.6 * ax[3 * k + 1] * ax[3 * k + 1])) % 1; const u = sU[k], j = k % 4; plAt(ps, k, u, P);
          if (P.y > 10) P.y += dY * clamp((P.y - 10) / 28, 0, 1); if (P.y > y1 - 0.5 && P.y < y1 + 10) P.x += 0; const e = sm(u * 10) * sm((1 - u) * 10); putMol(ctx, mm[j], cnt[j]++, P, k, t, ax, Math.max(1e-3, e)); }
        mm.forEach((m, j) => { m.count = cnt[j]; m.instanceMatrix.needsUpdate = true; });
        // албумин: стига до lamina rara interna и се връща (заряд и размер)
        let na = 0; for (let k = 0; k < NAl; k++) { aU[k] = (aU[k] + dt * 0.07) % 1; plAt(pa, k, aU[k], P); putMol(ctx, alb, na++, P, k + 100, t, ax, sm(aU[k] * 10) * sm((1 - aU[k]) * 10) + 0.001); }
        alb.count = na; alb.instanceMatrix.needsUpdate = true;
        // еритроцит: доближава ендотела и отскача (не минава през фенестрите)
        const b = 0.5 + 0.5 * Math.sin(t * 0.7); rb.position.set(-400 + 10 * Math.sin(t * 0.23), -12 - 110 - 22 * (1 - b), -60);
      },
      lab(ctx) { const W = p => ctx._d.copy(p); label(ctx, TT(TX.fen), W(lab.fen)); label(ctx, TT(TX.gbm), W(lab.gbm)); label(ctx, TT(TX.slit), W(ctx._e.copy(lab.slit).setY(lab.slit.y + gbm.scale.y - 33))); label(ctx, TT(TX.podo), W(ctx._a.copy(lab.podo).setY(lab.podo.y + pdy.position.y))); label(ctx, TT(TX.lumen), W(lab.lumen)); }
    };
  }

  // ================= обща логика =================
  const MB = [sKid, sGlom, sFilt];
  function label(ctx, txt, pos) { if (ctx.nl >= ctx.maxL) return; const L0 = ctx.labP[ctx.nl++]; L0[0] = txt; L0[1].copy(pos); ctx.labOut.push(L0); }
  function sceneOf(ctx, k) { let m = ctx.sc[k]; if (m) return m; m = MB[k](ctx); ctx.sc[k] = m; m.g.visible = false; ctx.G.scene.add(m.g); return m; }
  function swapTo(ctx, i) {
    const k = SCN[i]; sceneOf(ctx, k); ctx.cur = i;
    Object.keys(ctx.sc).forEach(q => { ctx.sc[q].g.visible = +q === k; });
    const cr = CAMR[k]; ctx.G.cam.near = cr[0]; ctx.G.cam.far = cr[1]; ctx.G.cam.updateProjectionMatrix();
    ctx.G.scene.fog = ctx.sc[k].fog || null;
    if (ctx.msg) ctx.msg.style.display = k === 0 ? "flex" : "none";
    clearTimeout(ctx.preT); const nk = SCN[(i + 1) % SCN.length]; if (!ctx.sc[nk]) ctx.preT = setTimeout(() => { if (!ctx.dead) try { sceneOf(ctx, nk); } catch (e) { console.warn("gfr-3d prebuild", e); } }, 1800);
  }
  function cvOp(ctx, o) { if (ctx.cvO === o) return; ctx.cvO = o; ctx.G.cv.style.opacity = o >= 1 ? "" : o.toFixed(3); }
  function update(ctx, i, u, dt) {
    const S = ctx.S = ctx.get() || {}; dt = Math.min(0.05, Math.max(0, dt)); ctx.fr++; ctx.tS += dt;
    if (i !== ctx.si) { ctx.si = i; ctx.sw = { t0: now(), t1: 0 }; legend(ctx, i); }
    const sw = ctx.sw;
    if (sw) {
      const k = SCN[i], same = ctx.cur >= 0 && SCN[ctx.cur] === k;
      if (ctx.cur !== i && (same || ctx.cur < 0 || now() - sw.t0 >= 0.2)) { swapTo(ctx, i); sw.t1 = now() - (same ? 1 : 0); }
      if (ctx.cur !== i) cvOp(ctx, 1 - clamp((now() - sw.t0) / 0.2, 0, 1));
      else { const t2 = now() - sw.t1; cvOp(ctx, clamp(t2 / 0.45, 0, 1)); if (t2 > 0.45) ctx.sw = null; }
    }
    const pk = S.p && S.p.pre != null ? String(S.p.pre) : ""; if (pk !== ctx.preL) { if (ctx.preL != null && ctx.chip) ctx.chip.t = 6; ctx.preL = pk; }
    const k = ctx.cur >= 0 ? SCN[ctx.cur] : 0, cur = ctx.cur >= 0 ? ctx.sc[k] : null;
    { const ex = k === 0 ? (ctx.real ? 0.95 : 1.05) : (ctx.real ? 0.78 : 0.88); if (ctx.G.ren.toneMappingExposure !== ex) ctx.G.ren.toneMappingExposure = ex; }
    if (cur) cur.upd(ctx, S, dt, ctx.tS, ctx.cur);
    if (ctx.credit) { const nar = ctx.G.cv.clientWidth < 520, key = k + "|" + nar + "|" + (window.PHYS_LANG || "");
      if (ctx.crK !== key) { ctx.crK = key; ctx.credit.style.display = k === 0 ? "" : "none"; ctx.credit.textContent = TT(nar || !ctx.real ? TX.creditS : TX.credit); const cs = ctx.credit.style; cs.setProperty("max-width", nar ? "60%" : "40%", "important"); cs.setProperty("top", nar ? "48px" : "auto", "important"); cs.setProperty("bottom", nar ? "auto" : "58px", "important"); } }
    hudUpd(ctx, S, i); chipUpd(ctx, S, i, dt);
    ctx.labOut.length = 0; ctx.nl = 0; ctx.maxL = ctx.G.cv.clientWidth < 520 ? 4 : 6;
    if (cur && ctx.cur === i && (ctx.cvO == null || ctx.cvO > 0.6)) cur.lab(ctx, S, i);
  }
  function legend(ctx, i) {
    const el = ctx.G.cv.closest(".stage-card"), lg = el && el.querySelector(".legend"); if (!lg) return;
    lg.innerHTML = `<div style="flex-basis:100%;width:100%;margin-bottom:4px;font-size:14px;line-height:1.4;color:var(--ink)">${TT(MZD[i])}</div>` + LEGS[i].map(k => LR[k]).slice(0, 7).map(([c, l, sh]) => `<span>${sw(c, sh)}${TT(l)}</span>`).join("");
  }
  function stats(ctx, i) {
    const S = ctx.S, f0 = v => fx(num(v, 0), 0), f1 = v => fx(num(v, 0), 1), mm = " mmHg", ml = " mL/min";
    if (i === 0) return [[TT(TX.sRBF), f0(S.RBF) + ml], [TT(TX.sRPF), f0(S.RPF) + ml], [TT(TX.sGFR), f0(S.GFR) + ml], [TT(TX.sUfl), f0(S.Ufl) + " " + TT(TX.hPerDay)]];
    if (i === 1) return [[TT(TX.sGFR), f0(S.GFR) + ml], [TT(TX.sAff), fx(num(S.affTone, 1), 2) + " ×"], [TT(TX.sEff), fx(num(S.effTone, 1), 2) + " ×"], [TT(TX.sFF), f0(100 * num(S.FF, 0)) + " %"]];
    if (i === 2) return [[TT(TX.sKf), f1(S.Kf) + " mL/min/mmHg"], [TT(TX.sGFR), f0(S.GFR) + ml], [TT(TX.sNfp), f1(S.nfp) + mm]];
    if (i === 3) return [[TT(TX.sPgc), f0(S.Pgc) + mm], [TT(TX.sPb), f0(S.pb) + mm], [TT(TX.sPi), f0(S.piA) + " → " + f0(S.piE) + mm], [TT(TX.sNet), f0(S.nfpA) + " → " + f0(S.nfpE) + mm]];
    if (i === 4) return [[TT(TX.sMap), f0(S.map) + mm], [TT(TX.sAff), fx(num(S.affTone, 1), 2) + " ×"], [TT(TX.sGFR), f0(S.GFR) + ml], [TT(TX.sRBF), f0(S.RBF) + ml]];
    if (i === 5) return [[TT(TX.sEff), fx(num(S.effTone, 1), 2) + " ×"], [TT(TX.sPgc), f0(S.Pgc) + mm], [TT(TX.sFF), f0(100 * num(S.FF, 0)) + " %"], [TT(TX.sRBF), f0(S.RBF) + ml]];
    return [[TT(TX.sKf), f1(S.Kf) + " mL/min/mmHg"], [TT(TX.sPb), f0(S.pb) + mm], [TT(TX.sCin), f0(S.Cin) + ml], [TT(TX.sCpah), f0(S.Cpah) + ml]];
  }
  function buildHud(ctx) {
    const w = ctx.G.cv.parentNode, d = document.createElement("div");
    d.style.cssText = "position:absolute;left:10px;bottom:10px;z-index:2;pointer-events:none;font-size:12.5px;font-weight:600;background:color-mix(in srgb,var(--panel) 88%,transparent);border:1px solid var(--line);border-radius:10px;padding:6px 9px;max-width:min(340px,64%);font-variant-numeric:tabular-nums";
    d.innerHTML = `<div data-k="t"></div><div data-k="s" style="font-weight:500;color:var(--muted);margin-top:2px"></div>`;
    w.appendChild(d); ctx.hud = { d, t: d.querySelector("[data-k=t]"), s: d.querySelector("[data-k=s]"), key: "" };
  }
  function hudUpd(ctx, S, i) {
    const H = ctx.hud; if (!H || ctx.fr % 6) return;
    const nar = ctx.G.cv.clientWidth < 520, f0 = v => fx(num(v, 0), 0), f1 = v => fx(num(v, 0), 1); let a = "", b = "";
    if (i === 0) { a = "RBF " + f0(S.RBF) + " · GFR " + f0(S.GFR) + " mL/min"; b = TT(TX.hFilt) + " " + f0(S.Ufl) + " " + TT(TX.hPerDay) + " · FF " + f0(100 * num(S.FF, 0)) + " %"; }
    else if (i === 1) { a = "GFR " + f0(S.GFR) + " mL/min · RBF " + f0(S.RBF) + " mL/min"; b = TT(TX.hAff) + " " + fx(num(S.affTone, 1), 2) + " · " + TT(TX.hEff) + " " + fx(num(S.effTone, 1), 2); }
    else if (i === 2) { a = "K_f " + f1(S.Kf) + " · GFR " + f0(S.GFR) + " mL/min"; b = "GFR/K_f = " + f1(num(S.GFR, 0) / Math.max(0.1, num(S.Kf, 12.5))) + " mmHg"; }
    else if (i === 3) { a = "P_GC " + f0(S.Pgc) + " − P_B " + f0(S.pb) + " − π " + f0(S.piA) + "→" + f0(S.piE) + " mmHg"; b = "NFP " + f0(S.nfpA) + " → " + f0(S.nfpE) + " mmHg · GFR " + f0(S.GFR) + " mL/min"; }
    else if (i === 4) { a = TT(TX.hMap) + " " + f0(S.map) + " mmHg · GFR " + f0(S.GFR) + " mL/min"; b = TT(TX.hAff) + " " + fx(num(S.affTone, 1), 2) + " · " + TT(num(S.autoOn, 1) > 0 ? TX.hAuto : TX.hNoAuto); }
    else if (i === 5) { a = "P_GC " + f0(S.Pgc) + " mmHg · FF " + f0(100 * num(S.FF, 0)) + " %"; b = TT(TX.hEff) + " " + fx(num(S.effTone, 1), 2) + " · RBF " + f0(S.RBF) + " mL/min"; }
    else { a = "GFR " + f0(S.GFR) + " · C_in " + f0(S.Cin) + " · C_PAH " + f0(S.Cpah) + " mL/min"; b = "K_f " + f1(S.Kf) + " · P_B " + f0(S.pb) + " · π " + f0(S.piA) + " mmHg"; }
    const k = a + "|" + b + "|" + nar; if (k !== H.key) { H.key = k; H.t.textContent = a; H.s.textContent = b; H.d.style.fontSize = nar ? "11.5px" : "12.5px"; }
  }
  function buildChip(ctx) {
    const w = ctx.G.cv.parentNode, d = document.createElement("div");
    d.style.cssText = "position:absolute;left:10px;top:54px;z-index:2;pointer-events:none;font-size:12.5px;font-weight:600;background:color-mix(in srgb,var(--panel) 88%,transparent);border:1px solid var(--line);border-radius:10px;padding:5px 9px;max-width:min(330px,70%);font-variant-numeric:tabular-nums;display:none";
    w.appendChild(d); ctx.chip = { d, t: 0, key: "", on: false };
  }
  function chipUpd(ctx, S, i, dt) {
    const c = ctx.chip; if (!c) return; c.t = Math.max(0, c.t - dt); const on = c.t > 0;
    if (on !== c.on) { c.on = on; c.d.style.display = on ? "" : "none"; c.d.style.top = ctx.G.cv.clientWidth < 520 ? "96px" : "54px"; }
    if (!on) return;
    const key = (ctx.preL || "") + "|" + Math.round(num(S.GFR, 0)) + "|" + (window.PHYS_LANG || "");
    if (key !== c.key) { c.key = key; c.d.textContent = TT(PN[ctx.preL] || PN[""]) + " · GFR " + fx(num(S.GFR, 0), 0) + " mL/min · RBF " + fx(num(S.RBF, 0), 0) + " mL/min"; }
  }
  function dispose(ctx) {
    if (!ctx || ctx.dead) return; ctx.dead = true; clearTimeout(ctx.preT);
    try {
      const G = ctx.G; if (!G) return;
      G.scene.traverse(o => { if (o.geometry) o.geometry.dispose(); if (o.material) (Array.isArray(o.material) ? o.material : [o.material]).forEach(m => { ["map", "normalMap", "roughnessMap", "metalnessMap", "aoMap"].forEach(k => { if (m[k]) m[k].dispose(); }); m.dispose(); }); });
      [ctx.glowT, ctx.chgT, ctx.kidTex, ctx.fenTex].forEach(t => { if (t) t.dispose(); }); (ctx.arG || []).forEach(q => q.dispose());
      if (G.scene.environment) { G.scene.environment.dispose(); G.scene.environment = null; }
      G.scene.fog = null;
      [ctx.msg, ctx.credit, ctx.hud && ctx.hud.d, ctx.chip && ctx.chip.d].forEach(el => { if (el) el.remove(); });
    } catch (e) { /* вече изчистено */ }
  }

  // ---------- регистрация ----------
  // първоначалната легенда на stageViewer се превежда като цял HTML на реда („box“ редове)
  Object.values(LR).forEach(([c, l, sh]) => { if (sh !== "box" || !EN[l]) return; const c0 = Array.isArray(c) ? c[0] : c, h = t => `<i class="box" style="background:${c0}"></i>${t}`; EN[h(l)] = h(EN[l]); });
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
    },
    _ctx: null
  };
})();
