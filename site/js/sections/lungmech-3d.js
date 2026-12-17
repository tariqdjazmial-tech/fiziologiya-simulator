/* ===== lungmech: 3D „Механика на дишането“ — макро → микро. САМО рендерира getState() (= {...s, ...derived, p}). =====
   Модели (истински мащаб, cm): бели дробове — HuBMAP HRA (CC BY 4.0, lglb1) през hraLungRaw() (резерва: lungRaw())
   от index.html (вписани в кутията на HRA: височина ≈ 23 cm); сърце — сърцето от ЕКГ (makeRealHeart, m/hglb3.txt, neshallads,
   CC BY 4.0) с материала от ЕКГ, ос връх–аортна клапа 9,5 cm; ребра и ребрени хрущяли — BodyParts3D (© DBCLS, CC BY-SA 2.1 JP,
   m/bp_bone.txt, m/bp_cart.txt), вписани по белите дробове на атласа (m/bp_lungs.txt); диафрагмата — процедурен купол под
   базалните повърхности на белите дробове (пресметнат от мрежата им).
   Рамка (cm): начало = центъра на кутията на белите дробове; x — наляво от пациента, y — нагоре, z — напред.
   Движение: обемът над FRC (V; на етап 6 — маневрата TLC → RV по tauF) спуска диафрагмата ≈ 2,6 cm/L и разширява белите дробове
   (деформация във вершинния шейдър); при пневмоторакс левият бял дроб се свива към хилуса (55 %).
   Микросцените са в µm (увеличение ≈ 300–600×) и стоят на анатомичното място; създават се при първото влизане в етапа, активна е само една.
   Входни променливи (spec.json): V, flow, Ppl, PplL, Palv, Ptp, insp, surf, ptx, rAw, R, TLC, FRC, RV, FVC, FEV1, ratio, tauF,
   tauE, rAlv, Tsurf, Plap, collapse, CL, RR, Vend.
   SEC3D.lungmech.mount(wrap, getState) → stop: заменя wrap с поетапен изглед (stageViewer) на същото място. */
(function () {
  "use strict";
  const ID = "lungmech";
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

  // ---------- цветове (ZC / 3D_API.md; без зелено, жълто, златисто, кремаво) ----------
  const C = {
    lung: "#c4566a", aw: "#a27c86", muc: "#a4505e", memb: "#94606b", emph: "#d2aab3", fib: "#c4a3ab", atel: "#6e1f2a", bulla: "#e6d5dc", pleu: "#4dabf7", dia: "#8f3a33", tendon: "#c9bcc3", heart: "#8e2f35", peri: "#b79aa3", bone: "#8c868c", cart: "#99a6b4",
    airIn: "#74c0fc", airOut: "#adb5bd", cav: "#d0ebff",
    tis: "#b46a76", tisD: "#3b1820", meso: "#c48a94", fluid: "#99e9f2", lymph: "#9d86b5", conn: "#b9868f", mus: "#94404a",
    recL: "#c2566b", recW: "#1c7ed6", alv: "#bf7c86", capil: "#a3202c", elast: "#9c36b5", bron: "#c08890",
    t1: "#c48a93", t2: "#9e4a5a", nuc: "#5a2a48", surf: "#e58f88", rbc: "#8a1a22", mucus: "#aaa3ad", smc: "#8f3a44", epi: "#c08890",
    pHi: "#e03131", pLo: "#1c7ed6", ppl: "#9c36b5", hud: "#1c7ed6"
  };

  // ---------- текстове ----------
  const TX = {
    title: L("Механика на дишането в 3D: от гръдния кош до алвеолата", "Mechanics of breathing in 3D: from the chest to the alveolus"),
    intro: L("Белите дробове, сърцето, ребрата и диафрагмата са в истински мащаб (белите дробове ≈ 23 cm). Всеки етап първо показва гръдния кош, после се приближава до микроскопично ниво. Частиците въздух показват посоката на потока (не са в мащаб).",
      "The lungs, heart, ribs and diaphragm are at true scale (lungs ≈ 23 cm). Each stage first shows the chest, then zooms to the microscopic level. Air particles show the direction of flow (not to scale)."),
    introS: L("Опростен изглед: същите модели без отражения от среда и с матови материали.", "Simplified view: the same models without environment reflections and with matte materials."),
    load: L("Зареждане на белите дробове…", "Loading the lungs…"),
    credit: L("3D: бели дробове — HuBMAP HRA (CC BY 4.0), сърце — neshallads (CC BY 4.0); ребра, бронхи — BodyParts3D © DBCLS (CC BY-SA 2.1 JP)",
      "3D: lungs — HuBMAP HRA (CC BY 4.0), heart — neshallads (CC BY 4.0); ribs, bronchi — BodyParts3D © DBCLS (CC BY-SA 2.1 JP)"),
    zMa: L("Макро", "Macro"), zMi: L("Микро", "Micro"),
    dia: L("Диафрагма", "Diaphragm"), trach: L("Трахея", "Trachea"), heart: L("Сърце", "Heart"), ribs: L("Ребра", "Ribs"), pleura: L("Плевра", "Pleura"),
    lungL: L("Ляв бял дроб", "Left lung"), lungR: L("Десен бял дроб", "Right lung"), lungs: L("Бели дробове", "Lungs"), bron: L("Бронхи", "Bronchi"),
    cav: L("Въздух в плеврата", "Air in pleura"), rBreath: L("Десният диша", "Right lung breathes"), left: L("вляво", "left"), forced: L("Форсирано издишване", "Forced expiration"), toTLC: L("Вдишване до TLC", "Inhale to TLC"),
    // микро
    mTis: L("Белодробна тъкан", "Lung tissue"), mVis: L("Висцерален лист", "Visceral pleura"), mPar: L("Париетален лист", "Parietal pleura"), mFl: L("Течност", "Fluid"),
    mLy: L("Лимфен съд", "Lymph vessel"), mMus: L("Междуребрен мускул", "Intercostal muscle"), mTear: L("Разкъсване", "Tear"), mAir: L("Въздух", "Air"),
    mBr: L("Респираторна бронхиола", "Respiratory bronchiole"), mDuct: L("Алвеоларен канал", "Alveolar duct"), mSac: L("Алвеоларна торбичка", "Alveolar sac"), mEl: L("Еластин", "Elastin"),
    mT1: L("Пневмоцит I", "Type I cell"), mT2: L("Пневмоцит II", "Type II cell"), mSurf: L("Сурфактант", "Surfactant"), mCol: L("Колабирала алвеола", "Collapsed alveolus"),
    mLum: L("Лумен", "Lumen"), mMuc: L("Слуз", "Mucus"), mSmc: L("Гладка мускулатура", "Smooth muscle"), mEpi: L("Епител", "Epithelium"),
    mAlvS: L("Към алвеолите", "To alveoli"), mMouth: L("Към устата", "To the mouth"), mEPP: L("Равно налягане", "Equal pressure"),
    // статистики
    sPpl: L("Плеврално налягане", "Pleural pressure"), sPtp: L("Транспулмонално", "Transpulmonary"), sFRC: L("FRC", "FRC"), sV: L("Обем над FRC", "Volume above FRC"),
    sFlow: L("Поток", "Flow"), sPalv: L("Алвеоларно налягане", "Alveolar pressure"), sTauE: L("τ на издишването", "Expiratory τ"),
    sSurf: L("Сурфактант", "Surfactant"), sT: L("Повърхностно напрежение", "Surface tension"), sR: L("Радиус на алвеола", "Alveolar radius"), sPlap: L("P = 2T/r", "P = 2T/r"),
    sCol: L("Колабирали алвеоли", "Collapsed alveoli"), sCL: L("Комплайънс (бял дроб)", "Lung compliance"), sRaw: L("Съпротивление R", "Resistance R"), sRr: L("Радиус на бронхиолите", "Bronchiolar radius"),
    sVend: L("Задържан въздух", "Trapped air"), sTLC: L("TLC / RV", "TLC / RV"), sFVC: L("FVC", "FVC"), sFEV: L("FEV₁", "FEV₁"), sRatio: L("FEV₁/FVC", "FEV₁/FVC"),
    sPtx: L("Пневмоторакс вляво", "Left pneumothorax"), sPplL: L("Плеврално вляво", "Left pleural"), sPplR: L("Плеврално вдясно", "Right pleural"), yes: L("да", "yes"), no: L("не", "no"),
    hIn: L("Вдишване до TLC", "Inhale to TLC"), hHold: L("Задържане при TLC", "Hold at TLC"), hOut: L("Форсирано издишване", "Forced expiration"), hBack: L("Връщане към FRC", "Back to FRC"),
    hExp: L("издишани", "exhaled")
  };

  // ---------- етапи (spec.json → t, short, badge, d) + английски ----------
  const SD = [
    ["Покой: равновесие при FRC", "Rest: equilibrium at FRC", "Покой", "Rest", "1",
      "В края на издишването белите дробове се стремят да спаднат, а гръдният кош — да се разшири. Двете сили се уравновесяват при FRC ≈ 2,3 L; плевралното налягане е ≈ −5 cmH₂O и държи белия дроб разпънат.",
      "At the end of expiration the lungs tend to collapse and the chest wall tends to spring out. The two forces balance at FRC ≈ 2.3 L; pleural pressure is ≈ −5 cmH₂O and keeps the lung expanded."],
    ["Вдишване: диафрагмата слиза", "Inspiration: the diaphragm descends", "Вдишване", "Inspiration", "2",
      "Диафрагмата се свива и слиза, външните междуребрени мускули повдигат ребрата. Плевралното налягане пада до ≈ −7,5 cmH₂O, алвеоларното до ≈ −1 cmH₂O и за 2 s влизат ≈ 0,5 L въздух.",
      "The diaphragm contracts and descends, the external intercostals lift the ribs. Pleural pressure falls to ≈ −7.5 cmH₂O, alveolar pressure to ≈ −1 cmH₂O, and ≈ 0.5 L of air enters in 2 s."],
    ["Издишване: пасивен еластичен откат", "Expiration: passive elastic recoil", "Издишване", "Expiration", "3",
      "Мускулите се отпускат. Еластичните влакна и повърхностното напрежение връщат белия дроб, алвеоларното налягане става ≈ +1 cmH₂O и въздухът излиза. Спокойното издишване не изисква мускулна работа.",
      "The muscles relax. Elastic fibres and surface tension pull the lung back, alveolar pressure becomes ≈ +1 cmH₂O and air flows out. Quiet expiration needs no muscle work."],
    ["Сурфактант и закон на Лаплас", "Surfactant and the law of Laplace", "Сурфактант", "Surfactant", "4",
      "Течността по алвеолите има повърхностно напрежение, което ги свива: P = 2T/r. Сурфактантът от пневмоцитите тип II го намалява няколко пъти. Без него (недоносени) малките алвеоли спадат и комплайънсът пада.",
      "The fluid lining the alveoli has a surface tension that makes them shrink: P = 2T/r. Surfactant from type II pneumocytes lowers it several-fold. Without it (premature infants) small alveoli collapse and compliance falls."],
    ["Съпротивление: тесните бронхи", "Resistance: narrow bronchi", "Бронхи", "Bronchi", "5",
      "Съпротивлението зависи от радиуса на четвърта степен (Поазьой): двойно по-тесен бронх има 16 пъти по-голямо съпротивление. При астма гладката мускулатура се свива и има слуз; за същия поток е нужно много по-голямо налягане.",
      "Resistance depends on the fourth power of the radius (Poiseuille): a bronchus half as wide has 16 times the resistance. In asthma the smooth muscle contracts and there is mucus; the same flow needs a much larger pressure."],
    ["Спирометрия: обеми и FEV₁", "Spirometry: volumes and FEV₁", "Спирометрия", "Spirometry", "6",
      "При максимално вдишване до TLC и форсирано издишване до RV за първата секунда излизат ≈ 80 % от FVC. Обструкцията забавя издишването (FEV₁/FVC < 70 %), рестрикцията намалява всички обеми.",
      "After a maximal inspiration to TLC and a forced expiration to RV, about 80 % of the FVC leaves in the first second. Obstruction slows expiration (FEV₁/FVC < 70 %); restriction reduces all volumes."],
    ["Пневмоторакс: левият бял дроб колабира", "Pneumothorax: the left lung collapses", "Пневмоторакс", "Pneumothorax", "7",
      "Въздух влиза в лявата плеврална кухина и налягането там става 0. Нищо не противодейства на еластичния откат и левият бял дроб спада към хилуса; диша само десният.",
      "Air enters the left pleural cavity and the pressure there becomes 0. Nothing opposes the elastic recoil, so the left lung shrinks towards the hilum; only the right lung breathes."]
  ];
  const STG = SD.map((a, k) => { L(a[0], a[1]); L(a[2], a[3]); L(a[5], a[6]); EN["#. " + a[0]] = "#. " + a[1]; EN[a[4] + ". " + a[0]] = a[4] + ". " + a[1]; EN[a[4] + ". " + a[2]] = a[4] + ". " + a[3]; EN["<span>" + a[4] + "</span>" + a[2]] = "<span>" + a[4] + "</span>" + a[3]; return { t: a[0], short: a[2], badge: a[4], d: a[5], dm: k === 5 ? 1.6 : 1 }; });

  // „Микро:“ изречение към етапа — над легендата само в микро режим
  const MZD = [
    L("Микро: висцералният и париеталният лист са разделени от ≈ 15 µm течност; лимфата я изтегля и налягането в цепката е отрицателно (стрелките ∝ −Ppl). Плъзгането на листовете при дишане е умалено.",
      "Micro: the visceral and parietal layers are separated by ≈ 15 µm of fluid; lymphatics drain it, so the pressure in the gap is negative (arrows ∝ −Ppl). The sliding of the layers during breathing is scaled down."),
    L("Микро: при вдишване въздухът влиза през респираторната бронхиола и алвеоларната торбичка се раздува ∝ V (движението е увеличено 4×).",
      "Micro: during inspiration air enters through the respiratory bronchiole and the alveolar sac inflates ∝ V (motion magnified 4×)."),
    L("Микро: еластиновите влакна в устията на алвеолите се разпъват при вдишване, а при издишване се скъсяват като пружини и изтласкват въздуха (дебелината им е увеличена).",
      "Micro: elastin fibres at the alveolar mouths are stretched during inspiration and shorten like springs during expiration, pushing the air out (their thickness is magnified)."),
    L("Микро: пневмоцитите тип II отделят ламеларни телца, които се разстилат като филм ∝ surf. Без сурфактант T расте, P = 2T/r надделява и малките алвеоли спадат (радиусът е увеличен 4×).",
      "Micro: type II cells release lamellar bodies that spread as a film ∝ surf. Without surfactant T rises, P = 2T/r wins and small alveoli collapse (radius change magnified 4×)."),
    L("Микро: напречен срез на бронхиола — гладкомускулният пръстен се свива, лигавицата се нагъва и слузта стеснява лумена ∝ rAw; R расте ∝ 1/r⁴.",
      "Micro: cross-section of a bronchiole — the smooth-muscle ring contracts, the mucosa folds and mucus narrows the lumen ∝ rAw; R rises ∝ 1/r⁴."),
    L("Микро: при форсирано издишване плевралното налягане е положително и притиска малкия бронх; след точката на равно налягане той се стеснява и ограничава потока.",
      "Micro: during forced expiration pleural pressure is positive and squeezes the small airway; beyond the equal pressure point it narrows and limits flow."),
    L("Микро: през разкъсания париетален лист влиза въздух, течният слой се разкъсва и белият дроб се отдръпва от гръдната стена.",
      "Micro: air enters through the torn parietal layer, the fluid film breaks and the lung pulls away from the chest wall.")
  ];

  // ---------- легенда по етап (3–7 реда; само цветове, които са в сцената) ----------
  const LR = {
    lung: [C.lung, L("бели дробове: раздуване ∝ V", "lungs: inflation ∝ V"), "box"],
    lungS: [C.lung, L("бели дробове: по-тъмни при колапс", "lungs: darker when collapsed"), "box"],
    lungT: [C.lung, L("бели дробове (частично прозрачни)", "lungs (partly see-through)"), "box"],
    lungP: [C.lung, L("левият бял дроб спада към хилуса", "left lung shrinks to the hilum"), "box"],
    pleu: [C.pleu, L("париетална плевра: синьо ∝ −Ppl", "parietal pleura: blue ∝ −Ppl")],
    dia: [C.dia, L("диафрагма: слиза ∝ V", "diaphragm: descends ∝ V"), "box"],
    heart: [C.heart, L("сърце в перикарда", "heart in the pericardium"), "box"],
    bone: [C.bone, L("ребра: повдигат се ∝ V", "ribs: lift ∝ V"), "box"],
    airIn: [C.airIn, L("въздух навътре ∝ поток", "air in ∝ flow")],
    airOut: [C.airOut, L("въздух навън ∝ поток", "air out ∝ flow")],
    aw: [C.aw, L("трахея (С-хрущяли) и бронхи", "trachea (C-rings) and bronchi"), "box"],
    // активна патология (ред само когато пресетът не е норма)
    p_asthma: [C.mucus, L("астма: тесни бронхи, слуз, задържан въздух", "asthma: narrow bronchi, mucus, air trapping"), "box"],
    p_emph: [C.emph, L("емфизем: големи бели дробове, були, плоска диафрагма", "emphysema: large lungs, bullae, flat diaphragm"), "box"],
    p_fib: [C.fib, L("фиброза: малки, плътни, ретикуларни (базално)", "fibrosis: small, dense, reticular (basal)"), "box"],
    p_rds: [C.atel, L("без сурфактант: тъмни ателектази", "no surfactant: dark atelectasis"), "box"],
    p_ptx: [C.cav, L("пневмоторакс: въздух в лявата кухина", "pneumothorax: air in the left cavity")],
    p_exer: [C.airIn, L("натоварване: дълбоки, бързи вдишвания", "exercise: deep, fast breaths")],
    p_shallow: [C.airIn, L("повърхностно: малки, бързи вдишвания", "shallow: small, fast breaths")],
    cav: [C.cav, L("въздух в лявата плеврална кухина", "air in the left pleural cavity")],
    // микро
    tis: [C.tis, L("белодробна тъкан (алвеоли)", "lung tissue (alveoli)"), "box"],
    meso: [C.meso, L("мезотел: висцерален и париетален лист", "mesothelium: visceral and parietal layer"), "box"],
    fluid: [C.fluid, L("плеврална течност → лимфа", "pleural fluid → lymph")],
    lymph: [C.lymph, L("лимфен съд в париеталния лист", "lymph vessel in the parietal layer"), "box"],
    recL: [C.recL, L("откат на белия дроб ∝ −Ppl", "lung recoil ∝ −Ppl")],
    recW: [C.recW, L("откат на гръдната стена ∝ −Ppl", "chest-wall recoil ∝ −Ppl")],
    mus: [C.mus, L("междуребрен мускул", "intercostal muscle"), "box"],
    bub: [C.airIn, L("въздух: мехурчета ∝ ptx", "air: bubbles ∝ ptx")],
    alv: [C.alv, L("стена на алвеолите", "alveolar walls"), "box"],
    capil: [C.capil, L("капилярна мрежа", "capillary network")],
    elast: [C.elast, L("еластин: скъсява се при издишване", "elastin: shortens in expiration")],
    bronW: [C.bron, L("респираторна бронхиола", "respiratory bronchiole"), "box"],
    t1: [C.t1, L("пневмоцити тип I (тънки)", "type I pneumocytes (thin)"), "box"],
    t2: [C.t2, L("пневмоцити тип II", "type II pneumocytes"), "box"],
    surf: [C.surf, L("ламеларни телца и филм ∝ surf", "lamellar bodies and film ∝ surf")],
    rbc: [C.rbc, L("еритроцити в капилярите", "red cells in capillaries")],
    epi: [C.epi, L("епител (нагъва се)", "epithelium (folds)"), "box"],
    mucus: [C.mucus, L("слуз", "mucus"), "box"],
    smc: [C.smc, L("гладка мускулатура ∝ 1 − rAw", "smooth muscle ∝ 1 − rAw"), "box"],
    pHi: [C.pHi, L("налягане в лумена: високо (алвеоли)", "lumen pressure: high (alveoli)")],
    pLo: [C.pLo, L("ниско (към устата)", "low (towards the mouth)")],
    ppl: [C.ppl, L("Ppl > 0 притиска бронха", "Ppl > 0 squeezes the airway")],
    wall: [C.bron, L("стена на малкия бронх", "small airway wall"), "box"]
  };
  const LEGS = [["lung", "pleu", "dia", "heart", "bone"], ["lung", "dia", "bone", "airIn", "pleu"], ["lung", "dia", "airOut", "pleu", "heart"], ["lungS", "airIn", "airOut", "dia", "heart"],
    ["aw", "lungT", "airIn", "airOut"], ["lung", "dia", "bone", "airIn", "airOut"], ["cav", "lungP", "pleu", "dia", "airIn"]];
  const LEGM = [["tis", "meso", "fluid", "lymph", "recL", "recW", "mus"], ["alv", "capil", "airIn", "airOut", "elast", "bronW"], ["elast", "alv", "capil", "airOut", "bronW"],
    ["t1", "t2", "surf", "rbc", "alv"], ["epi", "mucus", "smc", "tis", "airIn", "airOut"], ["wall", "tis", "pHi", "pLo", "ppl", "airOut"], ["tis", "meso", "bub", "fluid", "mus"]];
  Object.keys(LR).forEach(k => { const [c, bg, sh] = LR[k], i = `<i class="${sh || "dot"}" style="background:${c}"></i>`; EN[i + bg] = i + EN[bg]; });
  const legRows = (i, mi) => (mi ? LEGM : LEGS)[i].map(k => LR[k]);

  // ---------- MOCK: само докато моделът липсва (spec.json → mock) + бавно дишане ----------
  const MOCKV = { V: 0.25, flow: 0.3, Palv: -0.75, Ppl: -6.25, Ptp: 6.25, insp: 1, surf: 100, ptx: 0, rAw: 1, TLC: 5.8, FRC: 2.3, RV: 1.2, FVC: 4.6, FEV1: 3.67, ratio: 80, tauF: 0.62, rAlv: 103, Tsurf: 12, Plap: 2.4, collapse: 0, CL: 0.2, RR: 12 };
  function MOCK() {
    const t = now(), w = 2 * Math.PI * 12 / 60, o = Object.assign({}, MOCKV);
    o.V = 0.25 - 0.25 * Math.cos(w * t); o.flow = 0.25 * w * Math.sin(w * t); o.insp = o.flow > 0 ? 1 : 0;
    o.Palv = -2.5 * o.flow; o.Ptp = 5 + o.V / 0.2; o.Ppl = o.Palv - o.Ptp; o.PplL = o.Ppl; o.rAlv = 100 * Math.cbrt((2.3 + o.V) / 2.3);
    o.p = { C: 0.2, R: 2.5, surf: 100, VT: 0.5, RR: 12, VD: 0.15, ptx: 0 };
    return o;
  }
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
  // деформация на белите дробове (рамка cm): FRC-мащаб около върха, спускане ∝ uDd, разширение ∝ uEx, колапс вляво към хилуса
  // деформация: md = uSide: 1 ляв, −1 десен бял дроб; 0 дихателни пътища (ORG); 2 диафрагма (следва основите, без колапс); 3 бронхи в паренхима (BodyParts3D)
  const DEF = `uniform float uTop,uH,uMx,uZb,uDd,uEx,uGlob,uColL,uAmpL,uHilY,uSide,uColK,uFlat,uHw,uColS,uImpM,uImpW,uImpOn,uHoy;uniform vec3 uHilL,uHilR,uHc;uniform vec2 uFc,uFr;uniform sampler2D uImp;
vec3 lmDef(vec3 p){vec3 q0=p;float md=uSide,aw=step(abs(md),.5);float sL=md>2.5?smoothstep(uMx+1.2,uMx+3.,p.x):(md>1.5?step(uMx,p.x):(md>.5?1.:(md<-.5?0.:smoothstep(uMx+1.2,uMx+3.,p.x))));
 float col=uColL*sL*uColK,f=mix(1.,uAmpL,sL*uColK);
 float pv=md>2.5?mix(uMx,mix(uHilR.x,uHilL.x,sL),smoothstep(2.5,5.5,abs(p.x-uMx))):(md>1.5?mix(uHilR.x,uHilL.x,smoothstep(uMx-2.,uMx+2.,p.x)):(aw>.5?uMx:mix(uHilR.x,uHilL.x,sL)));
 p.x=pv+(p.x-pv)*uGlob;p.z*=uGlob;p.y=uTop-(uTop-p.y)*uGlob;
 float w=clamp((uTop-p.y)/uH,0.,1.),mv=aw>.5?(p.y<uHilY?1.:0.):(md>2.5?1.-smoothstep(uHilY-.5,uHilY+2.5,p.y):1.),ww=aw>.5?.3:w;
 float rr=clamp(abs(abs(p.x-uMx)-uHw*.5)/(uHw*.5),0.,1.);
 p.y-=(uDd*pow(ww,1.6)*f+uFlat*ww*ww*(1.-.6*rr))*mv;p.x=uMx+(p.x-uMx)*(1.+uEx*(.4+.6*ww)*f*mv);p.z+=(p.z-uZb)*uEx*.8*ww*f*mv;
 vec3 h=mix(uHilR,uHilL,sL);p=h+(p-h)*(1.-uColS*col);
 if(uImpM>-.5&&uImpOn>.5){vec3 v=p-uHc;float r=max(length(v),1e-3);vec3 n=v/r;vec4 tx=texture2D(uImp,vec2(atan(n.z,n.x)*.1591549+.5,acos(clamp(n.y,-1.,1.))*.3183099));
  float R=(tx.r*65280.+tx.g*255.)/65535.*16.+uImpM,hh=clamp(.5+.5*(r-R)/uImpW,0.,1.);p=uHc+n*(mix(R,r,hh)+uImpW*hh*(1.-hh));}
 if(md>1.5&&md<2.5&&uImpOn>.5){float fw=1.-smoothstep(1.,1.6,length((q0.xz-uFc)/uFr));p.y=mix(p.y,min(p.y,q0.y+uHoy),fw);}
 return p;}`;

  // ================= МАКРО =================
  const FOC = [[0, 1, 0, 48, 0.35, 1.42], [0, -3, 1, 44, 0.6, 1.62], [0, 2, 0, 46, -0.4, 1.38], [4, -2, 2, 42, 0.75, 1.42], [0, 2, -1, 44, 0.15, 1.45], [0, 0, 0, 48, 0.3, 1.42], [4, 0, 0, 44, 0.6, 1.42]];
  function mkCfg(H, id, h) {
    return {
      id, title: TX.title, intro: isReal() ? TX.intro : TX.introS, h: h || 460, dur: 12,
      cam: (f => ({ r: f[3], th: f[4], phi: f[5], target: [f[0], f[1], f[2]], min: 8, max: 220, fov: 38 }))(FOC[0]),
      foc: FOC, legend: legRows(0), stages: STG,
      build(G, T, ctx) { build(G, T, ctx, H); },
      update(ctx, i, u, dt, tAbs) { if (ctx.dead || H.dead) return; try { update(ctx, i, u, dt, tAbs); } catch (e) { if (!ctx.errLogged) { ctx.errLogged = 1; console.error("lungmech-3d update:", e); } } },
      labels(ctx) { return ctx.dead || !ctx.labOut ? [] : ctx.labOut; },
      stats(ctx, i) { try { return ctx.dead || !ctx.S ? [] : stats(ctx, i); } catch (e) { return []; } }
    };
  }

  function build(G, T, ctx, H) {
    H.ctx = ctx; ctx.H = H; ctx.G = G; ctx.T = T; if (window.SEC3D && SEC3D[ID]) SEC3D[ID]._ctx = ctx;
    ctx.get = () => (H.get ? H.get() : defGet());
    (window.__cleanups = window.__cleanups || []).push(() => dispose(ctx));
    if (typeof MK !== "undefined") { try { MK.usedView = typeof curView !== "undefined" ? curView : location.hash; } catch (e) { /* без превключвател */ } }
    const low = ctx.low = LOW(), REAL = ctx.real = isReal(), sc = G.scene;
    if (low && G.ren && G.ren.setPixelRatio) { const ph = Math.min(screen.width, screen.height) < 600; G.ren.setPixelRatio(Math.min(window.devicePixelRatio || 1, ph ? 1.25 : 1.5)); }
    G.ren.toneMappingExposure = 0.92; G.cam.near = 0.3; G.cam.far = 900; G.cam.updateProjectionMatrix();
    const V = (x, y, z) => new T.Vector3(x, y, z);
    Object.assign(ctx, { _a: V(0, 0, 0), _b: V(0, 0, 0), _c: V(0, 0, 0), _d: V(0, 0, 0), _e: V(0, 0, 0), _s: V(1, 1, 1), _m: new T.Matrix4(), _q: new T.Quaternion(), _q2: new T.Quaternion(), tc: new T.Color(), Y: V(0, 1, 0), Z: V(0, 0, 1) });
    ctx.si = -1; ctx.fr = 0; ctx.ok = { lungs: false }; ctx.t0 = now(); ctx.tS = 0; ctx.beatT = -9; ctx.beats = [];
    ctx.labP = []; for (let k = 0; k < 8; k++) ctx.labP.push(["", V(0, 0, 0)]); ctx.labOut = [];
    ctx.op = { lung: SP(0), ribs: SP(0), pleu: SP(1), ptx: SP(0), heart: SP(1), hyp: SP(0), glob: SP(1), emph: SP(0), fib: SP(0), atel: SP(0), obs: SP(0) };
    ctx.man = { t: 0, V: 0, flow: 0, ex: 0, ph: 0, Vp: null, on: false };
    ctx.gM = new T.Group(); ctx.gX = new T.Group(); sc.add(ctx.gM, ctx.gX);
    ctx.mL = [new T.DirectionalLight(0xfff1ea, 0), new T.DirectionalLight(0xb4c4ff, 0)]; ctx.mL.forEach(l => { sc.add(l); sc.add(l.target); });
    sc.fog = new T.FogExp2(0x231a1d, 0); ctx.fogT = 0;   // мъглата е само в микросцените
    G.ren.localClippingEnabled = true; ctx.clipP = new T.Plane(new T.Vector3(0, 0, -1), 1e6);   // срез на микросцената (иначе изключен)
    // споделени униформи на деформацията (рамка cm); стойности по подразбиране — кутията на HRA
    ctx.LU = { uTop: { value: 11.5 }, uH: { value: 23 }, uMx: { value: 0 }, uZb: { value: -9.5 }, uDd: { value: 0 }, uEx: { value: 0 }, uGlob: { value: 1 }, uColL: { value: 0 }, uAmpL: { value: 1 },
      uHilY: { value: 0 }, uHilL: { value: V(5, 0, 0) }, uHilR: { value: V(-5, 0, 0) }, uFlat: { value: 0 }, uHw: { value: 13 }, uColS: { value: 0.72 }, uImpM: { value: -1 }, uImpW: { value: 0.6 }, uImpOn: { value: 0 }, uHoy: { value: 0 }, uFc: { value: new T.Vector2(0, 0) }, uFr: { value: new T.Vector2(1, 1) }, uHc: { value: V(0, 0, 0) }, uImp: { value: null },
      uEmph: { value: 0 }, uFib: { value: 0 }, uAtel: { value: 0 }, uObs: { value: 0 }, uXr: { value: 0 } };
    if (REAL && window.ORG && ORG.env) ORG.env(G).catch(() => {});
    buildTog(ctx); buildHud(ctx); buildChip(ctx);
    const wrapEl = G.cv.parentNode;
    { const c = document.createElement("div"); c.className = "credit3d lmc"; c.style.cssText = "max-width:62%;font-size:9.5px;line-height:1.3;text-align:right"; c.textContent = TT(TX.credit); wrapEl.appendChild(c); ctx.credit = c; }   // преди makeRealHeart → той не добавя втори ред
    const msg = document.createElement("div"); msg.style.cssText = "position:absolute;inset:0;display:flex;align-items:center;justify-content:center;color:var(--muted);pointer-events:none;z-index:1"; msg.textContent = TT(TX.load); wrapEl.appendChild(msg); ctx.msg = msg;
    const fail = e => { if (!ctx.dead) { console.warn("lungmech-3d: lungs", e && e.message); ctx.ok.lungs = true; if (ctx.msg) { ctx.msg.remove(); ctx.msg = null; } } };
    const src = typeof hraLungRaw === "function" ? hraLungRaw().catch(() => typeof lungRaw === "function" ? lungRaw() : Promise.reject(new Error("no lungs"))) : typeof lungRaw === "function" ? lungRaw() : null;
    if (src) src.then(raw => { if (ctx.dead) return; try { onLungs(ctx, T, raw); } catch (e) { console.error(e); } ctx.ok.lungs = true; if (ctx.msg) { ctx.msg.remove(); ctx.msg = null; } }).catch(fail);
    else fail(new Error("no lungRaw"));
  }

  // ---------- материал с деформацията на белите дробове ----------
  // pat: паренхим с патология (были/бледи петна — емфизем, ретикулация — фиброза, ателектази — без сурфактант) и „рентгенов“ ръб (uXr, етап 5)
  function defMat(ctx, m, side, colK, key, pat) {
    const f0 = m.onBeforeCompile, U = Object.assign({}, ctx.LU, { uSide: { value: side }, uColK: { value: colK }, uImpM: { value: Math.abs(side) === 1 ? (key[0] === "p" ? 0.25 : 0) : side === 3 ? -0.2 : -1 } }); m.userData.LU = U;
    if (pat) Object.assign(U, { uPale: { value: lin(ctx.T, C.emph) }, uRet: { value: lin(ctx.T, C.fib) } });
    m.onBeforeCompile = (sh, r) => {
      if (f0) f0.call(m, sh, r); Object.assign(sh.uniforms, U);
      const hasRest = /attribute vec3 rest;/.test(sh.vertexShader);
      sh.vertexShader = sh.vertexShader.replace("#include <common>", "#include <common>\n" + DEF + (pat ? "\n" + (hasRest ? "" : "attribute vec3 rest;") + "varying vec3 vR;uniform float uEmph;\n" + NOISE : ""))
        .replace("#include <begin_vertex>", "#include <begin_vertex>\n" + (pat ? "vR=rest;transformed+=normal*uEmph*.8*smoothstep(.66,.82,e3n(rest*.3))*clamp(1.2-1.4*(uTop-rest.y)/uH,0.,1.);" : "") + "transformed=lmDef(transformed);");
      if (pat) sh.fragmentShader = sh.fragmentShader.replace("#include <common>", "#include <common>\nvarying vec3 vR;uniform float uEmph,uFib,uAtel,uXr,uObs,uTop,uH;uniform vec3 uPale,uRet,uHilL,uHilR;\n" + NOISE + VOR)
        .replace("#include <emissivemap_fragment>", `#include <emissivemap_fragment>
float lmMat=.35;
{float wb=clamp((uTop-vR.y)/uH,0.,1.),n1=e3n(vR*.35);
 // естествена петнистост (по-тъмно в зависимите задно-базални и медиални части), за да не е еднотонно розово
 {float mo=e3f(vR*.55+1.3),dpd=clamp(wb*.6+(1.-smoothstep(-8.,4.,vR.z))*.5,0.,1.);diffuseColor.rgb*=.8+.32*mo;diffuseColor.rgb=mix(diffuseColor.rgb,diffuseColor.rgb*vec3(.78,.55,.6),dpd*.35);}
 if(uEmph>.01){float up=clamp(1.15-1.3*wb,0.,1.),bl=smoothstep(.66,.82,e3n(vR*.3))*up,pa=smoothstep(.55,.78,e3f(vR*1.1+3.1))*(.35+.65*up);
  float lm=dot(diffuseColor.rgb,vec3(.3,.59,.11));diffuseColor.rgb=mix(diffuseColor.rgb,mix(vec3(lm),diffuseColor.rgb,.6)*1.06+.02,uEmph*.5);diffuseColor.rgb=mix(diffuseColor.rgb,uPale,uEmph*clamp(.08+pa*.4+bl*.8,0.,.7));}
 if(uFib>.01){vec3 v=vor(vR*1.05);float rt=1.-smoothstep(.05,.15,v.x),cy=smoothstep(.12,.42,v.z),bs=.1+.9*smoothstep(.3,.85,wb+.15*(1.-smoothstep(-7.,0.,vR.z))),hc=smoothstep(.45,.8,wb);
  float lm=dot(diffuseColor.rgb,vec3(.3,.59,.11));diffuseColor.rgb=mix(diffuseColor.rgb,mix(vec3(lm),diffuseColor.rgb,.4)*vec3(.86,.79,.83),uFib*.72);
  diffuseColor.rgb=mix(diffuseColor.rgb,diffuseColor.rgb*vec3(.6,.5,.56),uFib*hc*cy*.7);diffuseColor.rgb=mix(diffuseColor.rgb,uRet,uFib*bs*rt*.7);
  float hgt=uFib*bs*(.55*rt-.7*cy*hc-.25*cy)*.1;vec3 dpx=dFdx(-vViewPosition),dpy=dFdy(-vViewPosition);vec2 dh=vec2(dFdx(hgt),dFdy(hgt));
  vec3 fR1=cross(dpy,normal),fR2=cross(normal,dpx);float det=dot(dpx,fR1);normal=normalize(abs(det)*normal-sign(det)*(dh.x*fR1+dh.y*fR2));}
 float atl=clamp(uAtel*smoothstep(.25,.5,wb+.35*(e3f(vR*.45+5.)-.45)+.1*(1.-smoothstep(-6.,2.,vR.z)))/.35,0.,1.);diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.14,.016,.028)*(.75+.5*n1),atl*.92);diffuseColor.rgb*=1.-.25*uAtel;
 lmMat=max(lmMat,max(atl,uFib*.6));roughnessFactor=mix(roughnessFactor,.85,lmMat);}`)
        .replace("#include <lights_physical_fragment>", "#include <lights_physical_fragment>\n#ifdef CLEARCOAT\nmaterial.clearcoat*=1.-.9*lmMat;\n#endif")
        .replace(OUTF, "{float fr=1.-abs(dot(normal,normalize(vViewPosition)));float hm=max(1.-smoothstep(4.,8.5,distance(vR.xy,uHilL.xy)),1.-smoothstep(4.,8.5,distance(vR.xy,uHilR.xy)));diffuseColor.a*=mix(1.,.3+.7*pow(fr,1.6),max(uXr,uObs*(.85-.5*uEmph)*hm));}\n" + OUTF);
    };
    if (pat) m.extensions = Object.assign(m.extensions || {}, { derivatives: true });
    m.customProgramCacheKey = () => "lmDef" + key + (pat ? "P" : "") + (ctx.real ? 1 : 0) + (ctx.low ? 1 : 0);
    return m;
  }
  // материалът на белите дробове от стария изглед (orgLungMat), с мащаба на шума за рамка в cm (там височината е 7 единици)
  function lungMatOrg(T, om, aw, sc) {
    const m = ORG.material(om, aw ? { tint: [0.98, 0.86, 0.86], scale: sc } : { transparent: false, opacity: 1, tint: [0.97, 0.85, 0.87], variation: 0.08, dark: 0.14, deepen: 0, clearcoat: 0.5, roughness: 0.8, scale: sc });
    m.depthWrite = true; m.userData.u = { uSurf: { value: 1 } }; const f = m.onBeforeCompile;
    m.onBeforeCompile = (sh, r) => { f.call(m, sh, r); Object.assign(sh.uniforms, m.userData.u);
      sh.fragmentShader = sh.fragmentShader.replace("#include <common>", "#include <common>\nuniform float uSurf;").replace("#include <color_fragment>", "#include <color_fragment>\n diffuseColor.rgb=mix(diffuseColor.rgb,diffuseColor.rgb*vec3(0.62,0.24,0.32),(1.0-uSurf)*0.6);"); };
    return m;
  }
  // същата деформация на процесора (пътища на частиците, етикети)
  function defCPU(ctx, p, side, out, colK, impM, noFoot) {
    const U = ctx.LU, mx = U.uMx.value, top = U.uTop.value, g = U.uGlob.value, ck = colK == null ? 1 : colK; let x = p.x, y = p.y, z = p.z; const x0 = x, y0 = y, z0 = z;
    const md = side, aw = Math.abs(md) < 0.5;
    const sL = md > 2.5 ? sm((x - mx - 1.2) / 1.8) : md > 1.5 ? (x > mx ? 1 : 0) : md > 0.5 ? 1 : md < -0.5 ? 0 : sm((x - mx - 1.2) / 1.8);
    const col = U.uColL.value * sL * ck, f = 1 + (U.uAmpL.value - 1) * sL * ck;
    const hR = U.uHilR.value.x, hL = U.uHilL.value.x, pv = md > 2.5 ? mx + (hR + (hL - hR) * sL - mx) * sm((Math.abs(x - mx) - 2.5) / 3) : md > 1.5 ? hR + (hL - hR) * sm((x - mx + 2) / 4) : aw ? mx : hR + (hL - hR) * sL;
    x = pv + (x - pv) * g; z *= g; y = top - (top - y) * g;
    const w = clamp((top - y) / U.uH.value, 0, 1), mv = aw ? (y < U.uHilY.value ? 1 : 0) : md > 2.5 ? 1 - sm((y - U.uHilY.value + 0.5) / 3) : 1, ww = aw ? 0.3 : w;
    const hw = U.uHw.value, rr = clamp(Math.abs(Math.abs(x - mx) - hw * 0.5) / (hw * 0.5), 0, 1);
    y -= (U.uDd.value * Math.pow(ww, 1.6) * f + U.uFlat.value * ww * ww * (1 - 0.6 * rr)) * mv; x = mx + (x - mx) * (1 + U.uEx.value * (0.4 + 0.6 * ww) * f * mv); z += (z - U.uZb.value) * U.uEx.value * 0.8 * ww * f * mv;
    const h = sL > 0.5 ? U.uHilL.value : U.uHilR.value, k = 1 - U.uColS.value * col;
    out.set(h.x + (x - h.x) * k, h.y + (y - h.y) * k, h.z + (z - h.z) * k);
    if ((Math.abs(md) === 1 || md === 3) && ctx.imp && U.uImpOn.value > 0.5) impCPU(ctx, out, md === 3 ? -0.2 : impM || 0);
    if (md === 2 && !noFoot && U.uImpOn.value > 0.5) { const fw = 1 - sm((Math.hypot((x0 - U.uFc.value.x) / U.uFr.value.x, (z0 - U.uFc.value.y) / U.uFr.value.y) - 1) / 0.6); out.y += (Math.min(out.y, y0 + U.uHoy.value) - out.y) * fw; }
    return out;
  }

  // ---------- бели дробове, дихателни пътища, плевра, диафрагма, сърце, ребра ----------
  function onLungs(ctx, T, raw0) {
    const REAL = ctx.real, low = ctx.low, gM = ctx.gM;
    const raw = raw0.map(r => Object.assign({}, r, { P: r.P.slice() }));
    const isLung = r => r.lb !== "AW" && r.lb !== "CA";
    const bb = new T.Box3(), v = new T.Vector3();
    // единици на модела → cm (HRA е в метри; ако височината не е 15–40 cm, мащабира се до 24 cm)
    { const b0 = new T.Box3(); raw.forEach(r => { if (isLung(r)) for (let i = 0; i < r.P.length; i += 3) b0.expandByPoint(v.set(r.P[i], r.P[i + 1], r.P[i + 2])); });
      const h0 = Math.max(1e-6, b0.max.y - b0.min.y), k = h0 * 100 >= 15 && h0 * 100 <= 40 ? 100 : 24 / h0; ctx.unitK = k;
      raw.forEach(r => { for (let i = 0; i < r.P.length; i++) r.P[i] *= k; if (isLung(r)) for (let i = 0; i < r.P.length; i += 3) bb.expandByPoint(v.set(r.P[i], r.P[i + 1], r.P[i + 2])); }); }
    const c0 = bb.getCenter(new T.Vector3());
    raw.forEach(r => { for (let i = 0; i < r.P.length; i += 3) { r.P[i] -= c0.x; r.P[i + 1] -= c0.y; r.P[i + 2] -= c0.z; } });
    const lb = ctx.lb = bb.clone().translate(c0.clone().negate()), Hh = lb.max.y - lb.min.y, u = ctx.u = Hh / 7;   // u = старата единица (височина 7)
    // хилус: средата на медиалната повърхност на всеки бял дроб (вътрешните 18 % по x, средната трета по височина)
    const hil = { L: new T.Vector3(3.5, -1, 0), R: new T.Vector3(-3.5, -1, 0) };
    const sideOfR = r => r.lb[0] === "L" ? "L" : "R";
    ["L", "R"].forEach(s => { const rs = raw.filter(q => isLung(q) && sideOfR(q) === s); if (!rs.length) return; let x0 = 1e9, x1 = -1e9, y0 = 1e9, y1 = -1e9;
      rs.forEach(r => { const P = r.P; for (let i = 0; i < P.length; i += 3) { x0 = Math.min(x0, P[i]); x1 = Math.max(x1, P[i]); y0 = Math.min(y0, P[i + 1]); y1 = Math.max(y1, P[i + 1]); } });
      const m = [0, 0, 0, 0]; rs.forEach(r => { const P = r.P; for (let i = 0; i < P.length; i += 3) { const q = s === "L" ? (P[i] - x0) / (x1 - x0) : (x1 - P[i]) / (x1 - x0), h = (P[i + 1] - y0) / (y1 - y0); if (q < 0.18 && h > 0.33 && h < 0.66) { m[0] += P[i]; m[1] += P[i + 1]; m[2] += P[i + 2]; m[3]++; } } });
      if (m[3]) hil[s].set(m[0] / m[3], m[1] / m[3], m[2] / m[3]); });
    // HRA: отделни мрежи на хилусите → центърът им е по-точен от медиалната повърхност
    ["L", "R"].forEach(s => { const m = [0, 0, 0, 0]; raw.forEach(r => { if (!/hilum/i.test(r.nm || "") || sideOfR(r) !== s) return; for (let i = 0; i < r.P.length; i += 3) { m[0] += r.P[i]; m[1] += r.P[i + 1]; m[2] += r.P[i + 2]; m[3]++; } }); if (m[3] > 20) hil[s].set(m[0] / m[3], m[1] / m[3], m[2] / m[3]); });
    ctx.hil = hil;
    const LU = ctx.LU; LU.uTop.value = lb.max.y; LU.uH.value = Hh; LU.uMx.value = (hil.L.x + hil.R.x) / 2; LU.uZb.value = lb.min.z; LU.uHilY.value = hil.R.y; LU.uHilL.value.copy(hil.L); LU.uHilR.value.copy(hil.R); LU.uHw.value = Math.max(4, lb.max.x - LU.uMx.value);
    // ---- около сърцето: дългите ръбове (>0,9 cm) се разделят, за да следва повърхността отпечатъка без хорди през перикарда ----
    { const hc = new T.Vector3(LU.uMx.value + HP.B[0] + 1.1, HP.B[1] - 0.45, HP.B[2] + 0.1); raw.forEach(r => { if (isLung(r) && r.idx) subdiv(r, hc, 10.5, 0.9, low ? 2 : 3); }); }
    // ---- мрежи ----
    ctx.lungM = { L: [], R: [] }; ctx.awM = []; ctx.pleM = []; const awV = [];
    raw.forEach(r => {
      const g = new T.BufferGeometry(); g.setAttribute("position", new T.BufferAttribute(r.P, 3)); if (r.uv) g.setAttribute("uv", new T.BufferAttribute(r.uv, 2)); if (r.idx) g.setIndex(new T.BufferAttribute(r.idx, 1));
      if (r.N) g.setAttribute("normal", new T.BufferAttribute(r.N.slice(), 3)); else g.computeVertexNormals();
      const aw = !isLung(r), side = aw ? 0 : sideOfR(r) === "L" ? 1 : -1;
      if (!aw) g.setAttribute("rest", new T.BufferAttribute(r.P.slice(), 3));
      let m;
      if (r.om && window.ORG && ORG.material) m = lungMatOrg(T, r.om, aw, 21 / Hh);
      else if (r.om && typeof orgLungMat === "function") m = orgLungMat(T, r.om, aw ? { aw: true } : {});
      else if (aw && typeof airwayMaterial === "function") { m = airwayMaterial(T, r.lb === "CA"); m.color.copy(lin(T, r.lb === "CA" ? C.aw : C.memb)); }   // без кремаво
      else if (typeof lungMaterial === "function") m = lungMaterial(T, { sc: 7 / Hh, y0: lb.min.y, y1: lb.max.y });
      else m = new T.MeshPhysicalMaterial({ color: lin(T, aw ? C.aw : C.lung), roughness: 0.6, transparent: !aw });
      if (!aw) { m.transparent = false; m.depthWrite = true; m.opacity = 1; }
      if (!REAL) { m.clearcoat = 0; m.envMapIntensity = 0.3; }
      defMat(ctx, m, side, 1, (aw ? "a" : "l") + (r.om ? "o" : "h") + (r.lb === "CA" ? "c" : ""), !aw);
      const mesh = new T.Mesh(g, m); mesh.renderOrder = aw ? 1 : 4; gM.add(mesh);
      if (aw) { ctx.awM.push(mesh); for (let i = 0; i < r.P.length; i += 9) awV.push(r.P[i], r.P[i + 1], r.P[i + 2]); }
      else {
        ctx.lungM[side > 0 ? "L" : "R"].push(mesh);
        // париетална плевра: обвивка на 0,3 cm над белия дроб в покой; следва гръдната стена (без колапс)
        const N = g.attributes.normal.array, Q = new Float32Array(r.P.length); for (let i = 0; i < Q.length; i++) Q[i] = r.P[i] + N[i] * 0.3;
        const pg = new T.BufferGeometry(); pg.setAttribute("position", new T.BufferAttribute(Q, 3)); pg.setAttribute("normal", g.attributes.normal); if (r.idx) pg.setIndex(g.index);
        const pm = pleuMat(ctx, T, false); defMat(ctx, pm, side, 0, "p"); const pl = new T.Mesh(pg, pm); pl.renderOrder = 6; gM.add(pl);
        const pb = pleuMat(ctx, T, true); defMat(ctx, pb, side, 0, "pb"); const plb = new T.Mesh(pg, pb); plb.renderOrder = 3; plb.visible = false; gM.add(plb);
        ctx.pleM.push({ side, f: pl, b: plb });
      }
    });
    // ---- трахея: централна линия (средни точки на мрежата по височина) → пътища до лобовете ----
    const bins = new Map();
    for (let i = 0; i < awV.length; i += 3) { const y = awV[i + 1]; if (y < hil.R.y + 2 * u * 0.33 || Math.abs(awV[i] - LU.uMx.value) > 3.5) continue; const k = Math.round(y * 2); let b = bins.get(k); if (!b) bins.set(k, b = [0, 0, 0, 0]); b[0] += awV[i]; b[1] += y; b[2] += awV[i + 2]; b[3]++; }
    const tr = [...bins.values()].filter(b => b[3] > 3).map(b => [b[0] / b[3], b[1] / b[3], b[2] / b[3]]).sort((a, b) => b[1] - a[1]);
    ctx.trach = tr.length > 2 ? tr.map(p => new T.Vector3(p[0], p[1], p[2])) : [new T.Vector3(LU.uMx.value, lb.max.y + 6, -1), new T.Vector3(LU.uMx.value, hil.R.y + 2, -1)];
    buildPaths(ctx, T);
    buildDia(ctx, T, u);
    buildBullae(ctx, T);
    buildAir(ctx, T);
    // ---- сърце (от ЕКГ) ----
    if (typeof makeRealHeart === "function") makeRealHeart(ctx.G).then(Hh2 => { if (!ctx.dead) onHeart(ctx, T, Hh2); }).catch(e => { if (!(e && e.dead) && !ctx.dead) console.warn("lungmech-3d: heart", e && e.message); });
    // ---- ребра и хрущяли (BodyParts3D), вписани по белите дробове на атласа ----
    if (typeof MK !== "undefined" && MK.loadMesh) {
      const pL = MK.loadMesh(T, "m/bp_lungs.txt");
      Promise.all([pL, MK.loadMesh(T, "m/bp_bone.txt"), MK.loadMesh(T, "m/bp_cart.txt")]).then(([gL, gB, gC]) => { if (!ctx.dead) onRibs(ctx, T, gL, gB, gC, u); }).catch(e => { if (!ctx.dead) console.warn("lungmech-3d: ribs", e && e.message); });
      // трахея и бронхиално дърво (BodyParts3D) на мястото на дихателните пътища от HRA модела
      Promise.all([pL, MK.loadMesh(T, "m/bp_airway.txt"), MK.loadMesh(T, "m/bp_bronch.txt")]).then(([gL, gA, gB]) => { if (!ctx.dead) try { onAirways(ctx, T, gL, gA, gB); } catch (e) { console.warn("lungmech-3d: airways", e && e.message); } }).catch(e => { if (!ctx.dead) console.warn("lungmech-3d: airways", e && e.message); });
    }
    // ---- места на микросцените (от мрежата): плевра вдясно латерално, алвеоли вляво базално, бронх вдясно долу, лява кухина ----
    const pick = (side, sc) => { let best = -1e9; const o = new T.Vector3(); raw.forEach(r => { if (!isLung(r) || sideOfR(r) !== side) return; for (let i = 0; i < r.P.length; i += 3) { const s = sc(r.P[i], r.P[i + 1], r.P[i + 2]); if (s > best) { best = s; o.set(r.P[i], r.P[i + 1], r.P[i + 2]); } } }); return o; };
    const y35 = lb.min.y + 0.35 * Hh, y5 = lb.min.y + 0.5 * Hh, y3 = lb.min.y + 0.28 * Hh;
    const sPl = pick("R", (x, y, z) => -x - 0.6 * Math.abs(y - y35) - 0.3 * Math.abs(z)), sAl = pick("L", (x, y, z) => 0.7 * x + 0.5 * z - 0.8 * Math.abs(y - y3)), sCv = pick("L", (x, y, z) => x - 0.6 * Math.abs(y - y5) - 0.3 * Math.abs(z));
    const sBr = hil.R.clone().add(new T.Vector3(-2.2, -3.2, -0.6)), sBr2 = hil.R.clone().add(new T.Vector3(-4.5, -5, 0.4));
    ctx.site = [sPl, sAl, sAl, sAl.clone().add(new T.Vector3(-1.2, 1.2, 0)), sBr, sBr2, sCv];
    ctx.sideOf = [-1, 1, 1, 1, -1, -1, 1];
  }
  function subdiv(r, c, rad, Lmax, passes) {   // конформно разделяне по ръбове (1, 2 или 3 ръба на триъгълник), интерполира P, N, uv
    for (let ps = 0; ps < passes; ps++) {
      const P = Array.from(r.P), N = r.N ? Array.from(r.N) : null, UV = r.uv ? Array.from(r.uv) : null, I = r.idx, mid = new Map(); let any = 0;
      const near = (a, b) => { const x = (P[3 * a] + P[3 * b]) / 2 - c.x, y = (P[3 * a + 1] + P[3 * b + 1]) / 2 - c.y, z = (P[3 * a + 2] + P[3 * b + 2]) / 2 - c.z; return x * x + y * y + z * z < rad * rad; };
      const len = (a, b) => Math.hypot(P[3 * a] - P[3 * b], P[3 * a + 1] - P[3 * b + 1], P[3 * a + 2] - P[3 * b + 2]);
      const m = (a, b) => { const k = a < b ? a + "_" + b : b + "_" + a; let v = mid.get(k); if (v != null) return v; if (!(len(a, b) > Lmax && near(a, b))) { mid.set(k, -1); return -1; }
        v = P.length / 3; for (let j = 0; j < 3; j++) P.push((P[3 * a + j] + P[3 * b + j]) / 2);
        if (N) { const nx = N[3 * a] + N[3 * b], ny = N[3 * a + 1] + N[3 * b + 1], nz = N[3 * a + 2] + N[3 * b + 2], l = Math.hypot(nx, ny, nz) || 1; N.push(nx / l, ny / l, nz / l); }
        if (UV) UV.push((UV[2 * a] + UV[2 * b]) / 2, (UV[2 * a + 1] + UV[2 * b + 1]) / 2); mid.set(k, v); any = 1; return v; };
      const O = [];
      for (let t = 0; t < I.length; t += 3) { const a = I[t], b = I[t + 1], cc = I[t + 2], ab = m(a, b), bc = m(b, cc), ca = m(cc, a), n = (ab >= 0) + (bc >= 0) + (ca >= 0);
        if (!n) O.push(a, b, cc);
        else if (n === 3) O.push(a, ab, ca, ab, b, bc, ca, bc, cc, ab, bc, ca);
        else if (n === 1) { if (ab >= 0) O.push(a, ab, cc, ab, b, cc); else if (bc >= 0) O.push(a, b, bc, a, bc, cc); else O.push(a, b, ca, b, cc, ca); }
        else { if (ab < 0) O.push(a, b, bc, a, bc, ca, ca, bc, cc); else if (bc < 0) O.push(a, ab, ca, ab, b, ca, b, cc, ca); else O.push(a, ab, bc, a, bc, cc, ab, b, bc); } }
      if (!any) break;
      r.P = new Float32Array(P); if (N) r.N = new Float32Array(N); if (UV) r.uv = new Float32Array(UV); r.idx = (P.length / 3 > 65535 ? Uint32Array : Uint16Array).from(O);
    }
  }
  function pleuMat(ctx, T, back) {
    const m = new T.MeshPhysicalMaterial({ color: 0xffffff, roughness: 0.25, metalness: 0, clearcoat: ctx.real && !ctx.low ? 0.6 : 0, clearcoatRoughness: 0.2, envMapIntensity: ctx.real ? 0.8 : 0.3, transparent: true, depthWrite: false, side: back ? ctx.T.BackSide : ctx.T.FrontSide });
    const U = m.userData.U = { uP: { value: 0.6 }, uOp: { value: 1 }, uAir: { value: 0 }, uGr: { value: lin(T, "#e3d2d7") }, uBl: { value: lin(T, C.pleu) }, uCv: { value: lin(T, C.cav) } };
    m.onBeforeCompile = sh => {
      Object.assign(sh.uniforms, U);
      sh.fragmentShader = sh.fragmentShader.replace("#include <common>", "#include <common>\nuniform float uP,uOp,uAir;uniform vec3 uGr,uBl,uCv;")
        .replace("#include <color_fragment>", "#include <color_fragment>\ndiffuseColor.rgb=mix(mix(uGr,uBl,uP),uCv,uAir);")
        .replace(OUTF, back ? "diffuseColor.a=uOp*uAir*.32;\n" + OUTF : "{float fr=1.-abs(dot(normal,normalize(vViewPosition)));diffuseColor.a=uOp*(.2*pow(fr,4.)+.12*uAir);}\n" + OUTF);
    };
    m.customProgramCacheKey = () => "lmPl" + (back ? 1 : 0);
    return m;
  }
  // пътища на въздуха: трахея → карина → хилус → точки в лобовете (от върховете на белия дроб, свити към хилуса)
  function buildPaths(ctx, T) {
    const tr = ctx.trach, car = tr[tr.length - 1], R = RNG(7); ctx.paths = [];
    ["R", "L"].forEach(s => {
      const h = ctx.hil[s], meshes = ctx.lungM[s]; if (!meshes.length) return;
      for (let k = 0; k < 6; k++) {
        let best = null, P = null; for (let t = 0; t < 60; t++) { const A = meshes[Math.floor(R() * meshes.length)].geometry.attributes.rest.array, i = Math.floor(R() * A.length / 3) * 3, y = A[i + 1]; const want = k < 3 ? (y < h.y) : (y > h.y - 1); if (want || t === 59) { best = i; P = A; break; } }
        const tg = new T.Vector3(P[best], P[best + 1], P[best + 2]).sub(h).multiplyScalar(0.62).add(h);
        const pts = tr.filter((p, j) => j % 2 === 0 || j === tr.length - 1).map(p => p.clone());
        pts.push(car.clone().lerp(h, 0.5).add(new T.Vector3(0, -0.6, 0)), h.clone(), h.clone().lerp(tg, 0.5), tg);
        const crv = new T.CatmullRomCurve3(pts, false, "centripetal"), Lc = crv.getLength(), N = Math.max(16, Math.round(Lc / 0.6)), sp = crv.getSpacedPoints(N), A = new Float32Array((N + 1) * 3);
        sp.forEach((q, j) => { A[3 * j] = q.x; A[3 * j + 1] = q.y; A[3 * j + 2] = q.z; });
        ctx.paths.push({ P: A, N, L: Lc, side: s === "L" ? 1 : -1 });
      }
    });
  }
  function pathAt(pa, u, out) { const f0 = clamp(u, 0, 1) * pa.N, i = Math.min(pa.N - 1, Math.floor(f0)), f = f0 - i, P = pa.P, k = 3 * i; return out.set(P[k] + (P[k + 3] - P[k]) * f, P[k + 1] + (P[k + 4] - P[k + 1]) * f, P[k + 2] + (P[k + 5] - P[k + 2]) * f); }
  function buildAir(ctx, T) {
    const NP = ctx.low ? 40 : 64, g = new T.SphereGeometry(0.2, 8, 6); g.scale(1, 1, 2.6);
    const m = new T.MeshPhysicalMaterial({ color: lin(T, C.airIn), roughness: 0.35, metalness: 0, transparent: true, opacity: 0.72, depthWrite: false, envMapIntensity: 0.6 });
    const im = new T.InstancedMesh(g, m, NP); im.instanceMatrix.setUsage(T.DynamicDrawUsage); im.count = 0; im.frustumCulled = false; im.renderOrder = 5; ctx.gM.add(im);
    const R = RNG(3), A = { im, NP, s: new Float32Array(NP), pi: new Uint8Array(NP), j: new Float32Array(NP * 2), R };
    for (let k = 0; k < NP; k++) { A.s[k] = R(); A.pi[k] = Math.floor(R() * Math.max(1, ctx.paths.length)); A.j[2 * k] = R() - 0.5; A.j[2 * k + 1] = R() - 0.5; }
    ctx.air = A;
  }
  function airUpd(ctx, flow, dt, rightOnly) {
    const A = ctx.air, P = ctx.paths; if (!A || !P.length) return;
    const af = Math.abs(flow), n = Math.round(A.NP * clamp(Math.sqrt(af / 0.5), 0, 1)), dir = flow >= 0 ? 1 : -1, sp = clamp(10 * af / 0.4, 0, 26);   // бавен поток: частиците остават видими, но пълзят
    const M = ctx._m, p = ctx._a, q = ctx._b, Q = ctx._q;
    A.im.material.color.copy(dir > 0 ? ctx.cAirIn : ctx.cAirOut);
    for (let k = 0; k < n; k++) {
      let pa = P[A.pi[k]];
      if (rightOnly && pa.side > 0) { A.pi[k] = A.pi[k] % 6; pa = P[A.pi[k]]; }
      A.s[k] += dir * sp * dt / pa.L;
      if (A.s[k] > 1 || A.s[k] < 0) { A.pi[k] = Math.floor(A.R() * P.length); if (rightOnly && P[A.pi[k]].side > 0) A.pi[k] %= 6; A.s[k] = dir > 0 ? A.R() * 0.05 : 1 - A.R() * 0.05; pa = P[A.pi[k]]; }
      pathAt(pa, A.s[k], p); pathAt(pa, A.s[k] + 0.6 / pa.L, q);
      p.x += A.j[2 * k] * 0.7; p.z += A.j[2 * k + 1] * 0.7; q.x += A.j[2 * k] * 0.7; q.z += A.j[2 * k + 1] * 0.7;
      defCPU(ctx, p, pa.side * (p.y < ctx.LU.uHilY.value ? 1 : 0) || 0, p); defCPU(ctx, q, pa.side * (q.y < ctx.LU.uHilY.value ? 1 : 0) || 0, q);
      q.sub(p); if (q.lengthSq() < 1e-8) q.set(0, 1, 0); q.normalize(); Q.setFromUnitVectors(ctx.Z, q);
      const e = sm(Math.min(A.s[k], 1 - A.s[k]) * 12); M.compose(p, Q, ctx._s.set(e, e, e)); A.im.setMatrixAt(k, M);
    }
    A.im.count = n; A.im.instanceMatrix.needsUpdate = true;
  }
  // ---- диафрагма: купол под базалните повърхности (от мрежата), мускул с радиални влакна + сухожилен център ----
  function buildDia(ctx, T, u) {
    const lb = ctx.lb, hil = ctx.hil, low = ctx.low, NX = low ? 36 : 48, NZ = low ? 28 : 36;
    const x0 = lb.min.x - 0.4 * u, x1 = lb.max.x + 0.4 * u, z0 = lb.min.z - 0.3 * u, z1 = lb.max.z + 0.4 * u, grid = new Float32Array(NX * NZ).fill(NaN);
    ["L", "R"].forEach(s => ctx.lungM[s].forEach(m => { const B = m.geometry.attributes.rest.array; for (let i = 0; i < B.length; i += 3) { const gx = Math.round((B[i] - x0) / (x1 - x0) * (NX - 1)), gz = Math.round((B[i + 2] - z0) / (z1 - z0) * (NZ - 1)); if (gx < 0 || gz < 0 || gx >= NX || gz >= NZ) continue; const k = gz * NX + gx; if (isNaN(grid[k]) || B[i + 1] < grid[k]) grid[k] = B[i + 1]; } }));
    for (let k = 0; k < grid.length; k++) if (grid[k] > hil.R.y - 0.6 * u) grid[k] = NaN;
    // консервативна долна обвивка: минимум в 3×3 клетки (билинейната интерполация не се качва над основата)
    const ero = new Float32Array(NX * NZ).fill(NaN);
    for (let gz = 0; gz < NZ; gz++) for (let gx = 0; gx < NX; gx++) { let m = NaN; for (let b = -1; b <= 1; b++) for (let a = -1; a <= 1; a++) { const X = gx + a, Z = gz + b; if (X < 0 || Z < 0 || X >= NX || Z >= NZ) continue; const vv = grid[Z * NX + X]; if (!isNaN(vv) && !(vv >= m)) m = vv; } ero[gz * NX + gx] = m; }
    // стъпка на сърцето (най-ниските точки на обвивката му по колони, ерозия 2×3×3) → сухожилният център е под него
    let foot = null, fc = null; if (ctx.hFoot) { const F = new Float32Array(NX * NZ).fill(NaN), E = ctx.hFoot; let sx = 0, sz = 0, sn = 0;
      for (let i = 0; i < E.length; i += 3) { const gx = Math.round((E[i] - x0) / (x1 - x0) * (NX - 1)), gz = Math.round((E[i + 2] - z0) / (z1 - z0) * (NZ - 1)); if (gx < 0 || gz < 0 || gx >= NX || gz >= NZ) continue; const k = gz * NX + gx; if (isNaN(F[k]) || E[i + 1] < F[k]) F[k] = E[i + 1]; }
      for (let pass = 0; pass < 2; pass++) { const G2 = F.slice(); for (let gz = 0; gz < NZ; gz++) for (let gx = 0; gx < NX; gx++) { let m = NaN; for (let b = -1; b <= 1; b++) for (let a = -1; a <= 1; a++) { const X = gx + a, Z = gz + b; if (X < 0 || Z < 0 || X >= NX || Z >= NZ) continue; const vv = F[Z * NX + X]; if (!isNaN(vv) && !(vv >= m)) m = vv; } G2[gz * NX + gx] = m; } F.set(G2); }
      for (let k = 0; k < F.length; k++) if (!isNaN(F[k])) { sx += k % NX; sz += (k / NX) | 0; sn++; }
      foot = F; if (sn) fc = [x0 + sx / sn / (NX - 1) * (x1 - x0), z0 + sz / sn / (NZ - 1) * (z1 - z0)]; }
    const mx = ctx.LU.uMx.value; for (let gz = 0; gz < NZ; gz++) for (let gx = 0; gx < NX; gx++) { const x = x0 + gx / (NX - 1) * (x1 - x0), z = z0 + gz / (NZ - 1) * (z1 - z0), k = gz * NX + gx; if (isNaN(ero[k]) && foot && !isNaN(foot[k])) grid[k] = foot[k] - 0.15; else if (isNaN(ero[k]) && x > mx - 3 && x < mx + 8 && z > -1.3 && z < 8.7) grid[k] = lb.min.y + 0.36 * (lb.max.y - lb.min.y) - 0.1 * u; }
    for (let it = 0; it < 60; it++) { const g2 = grid.slice(); for (let gz = 0; gz < NZ; gz++) for (let gx = 0; gx < NX; gx++) { const k = gz * NX + gx; let s = 0, n = 0; for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const X = gx + a, Z = gz + b; if (X < 0 || Z < 0 || X >= NX || Z >= NZ) continue; const vv = grid[Z * NX + X]; if (!isNaN(vv)) { s += vv; n++; } } if (n && (isNaN(grid[k]) || it > 40)) g2[k] = isNaN(grid[k]) ? s / n : grid[k] * 0.5 + 0.5 * s / n; } grid.set(g2); }
    for (let k = 0; k < grid.length; k++) { if (!isNaN(ero[k]) && ero[k] < grid[k]) grid[k] = ero[k]; if (foot && !isNaN(foot[k]) && foot[k] - 0.15 < grid[k]) grid[k] = foot[k] - 0.15; }
    if (foot) { const ub = grid.slice(); for (let it = 0; it < 30; it++) { const g2 = grid.slice(); for (let gz = 1; gz < NZ - 1; gz++) for (let gx = 1; gx < NX - 1; gx++) { const k = gz * NX + gx, av = (grid[k - 1] + grid[k + 1] + grid[k - NX] + grid[k + NX]) / 4; g2[k] = Math.min(ub[k], 0.5 * grid[k] + 0.5 * av); } grid.set(g2); } }   // плавна вдлъбнатина под сърцето (само надолу от границите)
    const samp = (x, z) => { const fx = clamp((x - x0) / (x1 - x0) * (NX - 1), 0, NX - 1.001), fz = clamp((z - z0) / (z1 - z0) * (NZ - 1), 0, NZ - 1.001), ix = Math.floor(fx), iz = Math.floor(fz), tx = fx - ix, tz = fz - iz, g = (a, b) => { const vv = grid[b * NX + a]; return isNaN(vv) ? lb.min.y : vv; };
      return g(ix, iz) * (1 - tx) * (1 - tz) + g(ix + 1, iz) * tx * (1 - tz) + g(ix, iz + 1) * (1 - tx) * tz + g(ix + 1, iz + 1) * tx * tz; };
    const cx = (x0 + x1) / 2, cz = (z0 + z1) / 2, ex = (x1 - x0) / 2, ez = (z1 - z0) / 2;
    const NR = low ? 14 : 20, NA = low ? 48 : 72, np = 1 + NR * NA, dB = new Float32Array(np * 3), dcol = new Float32Array(np * 3), idx = [];
    const cM = lin(T, C.dia), cT = lin(T, C.tendon), tc = new T.Color(), tcx = fc ? fc[0] : cx + 0.12 * ex, tcz = fc ? fc[1] - 1.5 : cz + 0.05 * ez;   // сухожилният център под сърцето
    const put = (i, r, a) => { const x = cx + ex * 0.97 * r * Math.cos(a), z = cz + ez * 0.97 * r * Math.sin(a), y = samp(x, z) - 0.25 - Math.pow(Math.max(0, r - 0.75) / 0.25, 2) * 0.8 * u;   // 2,5 mm под основата (плевра)
      dB[3 * i] = x; dB[3 * i + 1] = y; dB[3 * i + 2] = z;
      const ten = Math.max(0, 1 - Math.hypot((x - tcx) / (ex * 0.3), (z - tcz) / (ez * 0.4))); tc.copy(cM).lerp(cT, Math.min(1, ten * 1.6)); dcol[3 * i] = tc.r; dcol[3 * i + 1] = tc.g; dcol[3 * i + 2] = tc.b; };
    put(0, 0, 0); for (let r = 1; r <= NR; r++) for (let a = 0; a < NA; a++) put(1 + (r - 1) * NA + a, r / NR, a / NA * Math.PI * 2);
    for (let a = 0; a < NA; a++) { const a2 = (a + 1) % NA; idx.push(0, 1 + a2, 1 + a); for (let r = 1; r < NR; r++) { const p = 1 + (r - 1) * NA, q = 1 + r * NA; idx.push(p + a, p + a2, q + a, p + a2, q + a2, q + a); } }
    const dg = new T.BufferGeometry(); dg.setAttribute("position", new T.BufferAttribute(dB, 3)); dg.setAttribute("color", new T.BufferAttribute(dcol, 3)); dg.setIndex(idx); dg.computeVertexNormals();
    const m = new T.MeshPhysicalMaterial({ vertexColors: true, roughness: 0.55, clearcoat: ctx.real && !low ? 0.45 : 0, clearcoatRoughness: 0.3, envMapIntensity: ctx.real ? 0.8 : 0.3, side: T.DoubleSide });
    const U = { uC: { value: new T.Vector2(cx, cz) } };
    m.onBeforeCompile = sh => { Object.assign(sh.uniforms, U);
      sh.vertexShader = sh.vertexShader.replace("#include <common>", "#include <common>\nvarying vec3 vRest;").replace("#include <begin_vertex>", "#include <begin_vertex>\nvRest=position;");
      sh.fragmentShader = sh.fragmentShader.replace("#include <common>", "#include <common>\nvarying vec3 vRest;uniform vec2 uC;\n" + NOISE).replace("#include <color_fragment>", "#include <color_fragment>\nfloat ang=atan(vRest.z-uC.y,vRest.x-uC.x);float fib=.5+.5*sin(ang*140.+sin(ang*9.)*3.);float rr=length(vRest.xz-uC);diffuseColor.rgb*=mix(.8,1.06,fib*smoothstep(2.,6.5,rr))*(.9+.2*e3n(vRest*.6));"); };
    defMat(ctx, m, 2, 0, "dia");   // същата деформация като основите на белите дробове → куполът следва основите без пресичане
    const dia = new T.Mesh(dg, m); dia.renderOrder = 2; ctx.gM.add(dia); ctx.dia = dia; ctx.diaTop = lb.min.y + 0.3 * (lb.max.y - lb.min.y);
  }
  // ---- були (емфизем): полупрозрачни субплеврални мехури по върховете, следват деформацията ----
  function buildBullae(ctx, T) {
    // субплеврални були (Ø 2–4 cm): ~60 % по върховете, ~40 % по предните и долните ръбове
    const lb = ctx.lb, H = lb.max.y - lb.min.y, cA = [], cM = [], R = RNG(11), c = lb.getCenter(new T.Vector3()), mx = ctx.LU.uMx.value, hw = Math.max(4, lb.max.x - mx);
    ["L", "R"].forEach(s => ctx.lungM[s].forEach(m => { const B = m.geometry.attributes.rest.array, N = m.geometry.attributes.normal.array;
      for (let i = 0; i < B.length; i += 3) { const q = [B[i], B[i + 1], B[i + 2], N[i], N[i + 1], N[i + 2], s === "L" ? 1 : -1], dx = B[i] - c.x, dz = B[i + 2] - c.z, ax = Math.abs(B[i] - mx);
        if (B[i + 1] >= lb.max.y - 0.33 * H) { if (N[i] * dx + N[i + 2] * dz + N[i + 1] * 3 > 0.5) cA.push(q); }
        else if ((B[i + 2] > 0.5 * lb.max.z && N[i + 2] > 0.35 && ax < 0.6 * hw && B[i + 1] > ctx.hil.L.y + 1.5) || (B[i + 1] < lb.min.y + 0.3 * H && ax > 0.72 * hw && N[i] * Math.sign(B[i] - mx) > 0.5)) cM.push(q); } }));
    const pts = [], NB = ctx.low ? 10 : 14, nA = Math.round(NB * 0.6);
    for (let t = 0; t < 900 && pts.length < NB; t++) { const L = pts.length < nA ? cA : cM.length ? cM : cA; if (!L.length) break; const q = L[Math.floor(R() * L.length)]; if (pts.every(o => Math.hypot(o[0] - q[0], o[1] - q[1], o[2] - q[2]) > 3)) pts.push(q.concat([1 + R() * 1.0])); }
    const mat = mMat(ctx, C.bulla, { tr: 1, op: 0.8, ro: 0.12, sss: 0.2, bump: 0, cc: 1, env: 1, fr: 1, a0: 0.12, ns: 0.3, na: 0.15 });   // тънкостенни, прозрачни в средата, ясен ръб
    const im = mInst(ctx, new T.SphereGeometry(1, 20, 14), mat, pts.length, ctx.gM); im.renderOrder = 5;
    ctx.bul = { im, pts, p: new T.Vector3(), q: new T.Vector3() };
  }
  function bullaeUpd(ctx) {
    const B = ctx.bul; if (!B) return; const e = ctx.LU.uEmph.value; if (e < 0.03) { B.im.count = 0; return; }
    const M = ctx._m, Q = ctx._q.identity();
    B.pts.forEach((o, k) => { B.q.set(o[0], o[1], o[2]); defCPU(ctx, B.q, o[6], B.p); let r = o[7] * e; B.p.x += o[3] * r * 0.3; B.p.y += o[4] * r * 0.3; B.p.z += o[5] * r * 0.3;
      if (ctx.imp) { const hc = ctx.LU.uHc.value, d = Math.max(1e-3, B.p.distanceTo(hc)), R = mapR(ctx.imp.imp, Math.atan2((B.p.z - hc.z) / d, (B.p.x - hc.x) / d) / (2 * Math.PI) + 0.5, Math.acos(clamp((B.p.y - hc.y) / d, -1, 1)) / Math.PI); r = Math.min(r, Math.max(0, d - R)); }   /* не навлиза в перикарда */ M.compose(B.p, Q, ctx._s.set(r, r * 0.8, r)); B.im.setMatrixAt(k, M); });
    B.im.count = B.pts.length; B.im.instanceMatrix.needsUpdate = true;
  }
  // ---- сърце: среден медиастинум. Поза, вписана в медиастиналната кухина на HRA белите дробове (числено, извън сайта):
  // основа→връх ≈12 cm, ширина ≈9 cm, дълбочина ≈6,5 cm; дълга ос напред-наляво-надолу; ≈2/3 вляво от средата; лежи на сухожилния център.
  const HP = { s: 2.55, kx: 0.87, kz: 0.85, dir: [0.634, -0.684, 0.361], roll: -46.2, B: [0.88, -2.32, 3.25] };   // B: AV-равнината (x спрямо средната линия)
  const NU = 64, NV = 32;   // радиална карта на перикарда (равноъгълна проекция около центъра на сърцето)
  function impCPU(ctx, p, m) {   // огледало на lmImp от шейдъра (същата билинейна интерполация като текстурата)
    const I = ctx.imp, U = ctx.LU, c = U.uHc.value, vx = p.x - c.x, vy = p.y - c.y, vz = p.z - c.z, r = Math.max(1e-3, Math.hypot(vx, vy, vz)), nx = vx / r, ny = vy / r, nz = vz / r;
    const R = mapR(I.imp, Math.atan2(nz, nx) / (2 * Math.PI) + 0.5, Math.acos(clamp(ny, -1, 1)) / Math.PI) + m, w = U.uImpW.value, hh = clamp(0.5 + 0.5 * (r - R) / w, 0, 1), r2 = R + (r - R) * hh + w * hh * (1 - hh);
    return p.set(c.x + nx * r2, c.y + ny * r2, c.z + nz * r2);
  }
  function mapR(A, u, v) {   // A: Float32Array NU×NV (cm), wrapS = повтаряне, wrapT = до ръба, текселни центрове
    let fx = u * NU - 0.5, fy = clamp(v * NV - 0.5, 0, NV - 1); const ix = Math.floor(fx), iy = Math.min(NV - 2, Math.floor(fy)), tx = fx - ix, ty = fy - iy, x0 = ((ix % NU) + NU) % NU, x1 = (x0 + 1) % NU;
    return (A[iy * NU + x0] * (1 - tx) + A[iy * NU + x1] * tx) * (1 - ty) + (A[(iy + 1) * NU + x0] * (1 - tx) + A[(iy + 1) * NU + x1] * tx) * ty;
  }
  function radMap(P, c, sel) {   // максимален радиус по посока; всеки връх вдига 4-те съседни тексела → билинейната стойност е ≥ радиуса му
    const A = new Float32Array(NU * NV);
    for (let i = 0; i < P.length; i += 3) { if (sel && !sel(i / 3)) continue; const vx = P[i] - c.x, vy = P[i + 1] - c.y, vz = P[i + 2] - c.z, r = Math.hypot(vx, vy, vz); if (r < 1e-4) continue;
      const fx = (Math.atan2(vz / r, vx / r) / (2 * Math.PI) + 0.5) * NU - 0.5, fy = clamp(Math.acos(clamp(vy / r, -1, 1)) / Math.PI * NV - 0.5, 0, NV - 1), ix = Math.floor(fx), iy = Math.min(NV - 2, Math.floor(fy));
      for (let b = 0; b < 2; b++) for (let a = 0; a < 2; a++) { const k = (iy + b) * NU + (((ix + a) % NU) + NU) % NU; if (r > A[k]) A[k] = r; } }
    for (let it = 0; it < 40; it++) { let hole = 0; for (let k = 0; k < A.length; k++) if (!A[k]) { hole = 1; const x = k % NU, y = (k / NU) | 0; let s = 0, n = 0; for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const Y = y + b; if (Y < 0 || Y >= NV) continue; const q = A[Y * NU + (x + a + NU) % NU]; if (q) { s += q; n++; } } if (n) A[k] = s / n; } if (!hole) break; }
    // гладко, но консервативно: разширяване (max 3×3) → размазване → max с оригинала
    const D = new Float32Array(A.length), B = new Float32Array(A.length);
    for (let y = 0; y < NV; y++) for (let x = 0; x < NU; x++) { let m = 0; for (let b = -1; b <= 1; b++) for (let a = -1; a <= 1; a++) { const Y = clamp(y + b, 0, NV - 1); m = Math.max(m, A[Y * NU + (x + a + NU) % NU]); } D[y * NU + x] = m; }
    for (let y = 0; y < NV; y++) for (let x = 0; x < NU; x++) { let s = 0, n = 0; for (let b = -1; b <= 1; b++) for (let a = -1; a <= 1; a++) { const Y = clamp(y + b, 0, NV - 1), w = (2 - Math.abs(a)) * (2 - Math.abs(b)); s += w * D[Y * NU + (x + a + NU) % NU]; n += w; } B[y * NU + x] = Math.max(A[y * NU + x], s / n); }
    poles(B); return B;
  }
  function poles(B) { for (const y of [0, NV - 1]) { let m = 0; for (let x = 0; x < NU; x++) m = Math.max(m, B[y * NU + x]); for (let x = 0; x < NU; x++) B[y * NU + x] = m; } }   // полюсите: една стойност (без „прищипване“)
  function minkR(A, m) {   // радиалната функция на сбора на Минковски (повърхност ⊕ сфера m): евклидов отстъп, не само радиален
    const B = new Float32Array(A.length), dir = k => { const th = ((k % NU) + 0.5) / NU * 2 * Math.PI - Math.PI, ph = (((k / NU) | 0) + 0.5) / NV * Math.PI; return [Math.sin(ph) * Math.cos(th), Math.cos(ph), Math.sin(ph) * Math.sin(th)]; };
    const Dd = []; for (let k = 0; k < A.length; k++) Dd.push(dir(k));
    for (let k = 0; k < A.length; k++) { const u = Dd[k]; let best = A[k] + m;
      for (let q = 0; q < A.length; q++) { const w = Dd[q], c = u[0] * w[0] + u[1] * w[1] + u[2] * w[2]; if (c < 0.9) continue; const r = A[q], disc = m * m - r * r * (1 - c * c); if (disc < 0) continue; best = Math.max(best, r * c + Math.sqrt(disc)); }
      B[k] = best; }
    poles(B); return B;
  }
  function onHeart(ctx, T, H) {
    ctx.Hh = H; H.actOn = false; ctx.gM.add(H.root);
    if (!ctx.real && ctx.G.scene.environment) { ctx.G.scene.environment.dispose(); ctx.G.scene.environment = null; }   // опростен: без отражения от среда
    const mx = ctx.LU.uMx.value, dir = new T.Vector3().fromArray(HP.dir).normalize();
    const ax = H.apex.clone().sub(H.avC).multiply(new T.Vector3(HP.kx, 1, HP.kz)).normalize();
    const q = new T.Quaternion().setFromAxisAngle(dir, HP.roll * Math.PI / 180).multiply(new T.Quaternion().setFromUnitVectors(ax, dir));
    const sc = new T.Vector3(HP.s * HP.kx, HP.s, HP.s * HP.kz), B = new T.Vector3(mx + HP.B[0], HP.B[1], HP.B[2]);
    H.root.quaternion.copy(q); H.root.scale.copy(sc); H.root.position.copy(B).sub(H.avC.clone().multiply(sc).applyQuaternion(q)); H.root.updateMatrix();
    ctx.hPos = H.root.position.clone();
    // обвивка при най-голямото разширение: H.deform при крайни стойности на пружините → максимален радиус по посока
    const it = H.items[0], n = it.B.length / 3, Mx = H.root.matrix, v = new T.Vector3(), W = new Float32Array(n * 3).fill(NaN), cen = new T.Vector3();
    for (let i = 0; i < n; i++) { if (it.d[i] > 1.55) continue; cen.add(v.set(it.B[3 * i], it.B[3 * i + 1], it.B[3 * i + 2]).applyMatrix4(Mx)); } let nb = 0; for (let i = 0; i < n; i++) if (it.d[i] <= 1.55) nb++; cen.multiplyScalar(1 / Math.max(1, nb));
    const allP = [], pos = it.mesh.geometry.attributes.position;
    for (const Es of [0, 0.6, 1.15]) for (const Ks of [0, 1.15]) for (const Ss of [0, 1.15]) for (const Ts of [0, 1.15]) {
      H.deform({ Es, Ks, Ss, Ts, Amp: 1.2, P0: [0.6, 0.6, 0.6, 0.6] }); const P = pos.array; const Q = new Float32Array(n * 3);
      for (let i = 0; i < n; i++) { v.set(P[3 * i], P[3 * i + 1], P[3 * i + 2]).applyMatrix4(Mx); Q[3 * i] = v.x; Q[3 * i + 1] = v.y; Q[3 * i + 2] = v.z; } allP.push(Q); }
    H.deform({ Es: 0, Ks: 0, Ss: 0, Ts: 0, Amp: 1.2, P0: [0.6, 0.6, 0.6, 0.6] });
    const ENV = new Float32Array(n * 3); for (let i = 0; i < n; i++) { let best = -1; allP.forEach(Q => { const r = Math.hypot(Q[3 * i] - cen.x, Q[3 * i + 1] - cen.y, Q[3 * i + 2] - cen.z); if (r > best) { best = r; ENV[3 * i] = Q[3 * i]; ENV[3 * i + 1] = Q[3 * i + 1]; ENV[3 * i + 2] = Q[3 * i + 2]; } }); }
    ctx.hEnv = ENV; ctx.hCen = cen.clone();
    const sac = radMap(ENV, cen, i => it.d[i] <= 2.3), im0 = radMap(ENV, cen); const PAD = 0.25;   // перикард: +2,5 mm над сърцето и корените на съдовете
    for (let k = 0; k < sac.length; k++) { sac[k] += PAD; im0[k] = Math.max(im0[k] + PAD, sac[k]); }
    const imp = minkR(im0, 0.42);   // белите дробове: ≥4 mm (евклидово) от перикарда и съдовете
    ctx.imp = { imp, sac };
    // текстура за шейдъра: 16 бита в R (старши) и G (младши) байт, 0–16 cm → билинейна интерполация, без float текстури (iPad)
    const tb = new Uint8Array(NU * NV * 4); for (let k = 0; k < imp.length; k++) { const q16 = Math.round(clamp(imp[k] / 16, 0, 1) * 65535); tb[4 * k] = q16 >> 8; tb[4 * k + 1] = q16 & 255; tb[4 * k + 3] = 255; }
    const tex = new T.DataTexture(tb, NU, NV, T.RGBAFormat); tex.wrapS = T.RepeatWrapping; tex.wrapT = T.ClampToEdgeWrapping; tex.magFilter = tex.minFilter = T.LinearFilter; tex.generateMipmaps = false; tex.needsUpdate = true;
    for (let k = 0; k < imp.length; k++) imp[k] = (tb[4 * k] * 256 + tb[4 * k + 1]) / 65535 * 16;   // CPU = същите квантувани стойности
    ctx.LU.uImp.value = tex; ctx.impTex = tex; ctx.LU.uHc.value.copy(cen); ctx.LU.uImpOn.value = 1;
    // перикард: тънка полупрозрачна матова обвивка (сфера, изтеглена до радиалната карта)
    { const g = new T.SphereGeometry(1, ctx.low ? 48 : 72, ctx.low ? 28 : 40), P = g.attributes.position.array;
      for (let i = 0; i < P.length; i += 3) { const x = P[i], y = P[i + 1], z = P[i + 2], r = mapR(sac, Math.atan2(z, x) / (2 * Math.PI) + 0.5, Math.acos(clamp(y, -1, 1)) / Math.PI); P[i] = cen.x + x * r; P[i + 1] = cen.y + y * r; P[i + 2] = cen.z + z * r; }
      g.computeVertexNormals();
      const m = new T.MeshPhysicalMaterial({ color: lin(T, C.peri), roughness: 0.9, metalness: 0, clearcoat: 0, transparent: true, opacity: 1, depthWrite: false, envMapIntensity: 0.3 });
      m.onBeforeCompile = sh => { sh.fragmentShader = sh.fragmentShader.replace(OUTF, "{float fr=1.-abs(dot(normal,normalize(vViewPosition)));diffuseColor.a=.1+.5*pow(fr,2.5);}\n" + OUTF); };
      m.customProgramCacheKey = () => "lmPeri";
      const pm = new T.Mesh(g, m); pm.renderOrder = 5; ctx.gM.add(pm); ctx.peri = pm; }
    // точка на опора (най-ниската част на диафрагмалната повърхност) → сърцето следва сухожилния център
    let lo = null; for (let i = 0; i < n; i++) if (!lo || ENV[3 * i + 1] < lo.y) lo = new T.Vector3(ENV[3 * i], ENV[3 * i + 1], ENV[3 * i + 2]);
    ctx.hAnc = new T.Vector3(cen.x, lo.y, cen.z); ctx.hOff = new T.Vector3();
    { const pp = ctx.peri.geometry.attributes.position.array; let a0 = 1e9, a1 = -1e9, b0 = 1e9, b1 = -1e9; for (let i = 0; i < pp.length; i += 3) { a0 = Math.min(a0, pp[i]); a1 = Math.max(a1, pp[i]); b0 = Math.min(b0, pp[i + 2]); b1 = Math.max(b1, pp[i + 2]); }
      ctx.LU.uFc.value.set((a0 + a1) / 2, (b0 + b1) / 2); ctx.LU.uFr.value.set((a1 - a0) / 2, (b1 - b0) / 2); }   // отпечатък на перикарда върху диафрагмата (елипса в xz)
    ctx.heartW0 = cen.clone().add(new T.Vector3(3.2, -1.5, 3)); ctx.heartW = ctx.heartW0.clone();
    // диафрагмата под сърцето: стъпка (най-ниските точки на обвивката по колони) → нова мрежа
    { const pp = ctx.peri.geometry.attributes.position.array, F = new Float32Array(ENV.length + pp.length); F.set(ENV); F.set(pp, ENV.length); ctx.hFoot = F; }   // перикардът е сраснат със сухожилния център
    if (ctx.dia) { ctx.gM.remove(ctx.dia); ctx.dia.geometry.dispose(); ctx.dia.material.dispose(); ctx.dia = null; buildDia(ctx, T, ctx.u); }
    ctx.hsp = typeof heartSprings === "function" ? heartSprings() : null;
  }
  function heartUpd(ctx, dt) {
    const H = ctx.Hh; if (!H || !ctx.hsp || typeof vtAt !== "function") return;
    const HR = 72; ctx.tS += dt; if (ctx.tS - ctx.beatT >= 60 / HR) { ctx.beatT = ctx.tS; ctx.beats.push(ctx.tS); if (ctx.beats.length > 5) ctx.beats.shift(); }
    let Ev = 0, ph = 0; for (const b of ctx.beats) { const x = ctx.tS - b - 0.2; if (x < 0 || x > 1.2) continue; const r = vtAt(x); if (r.E > Ev) { Ev = r.E; ph = r.ph; } }
    const lb2 = ctx.beats[ctx.beats.length - 1]; let K = 0; if (lb2 != null) { const x = ctx.tS - lb2 - 0.07; if (x > 0 && x < 0.13) K = Math.pow(Math.sin(Math.PI * x / 0.13), 2); }
    ctx.hsp.step({ E: Ev, K, S: 0, T: ph === 2 ? Ev : 0 }, dt); const sp = ctx.hsp.sp; H.deform({ Es: sp.E.x, Ks: sp.K.x, Ss: sp.S.x, Ts: sp.T.x, Amp: 1.2, P0: [0.6, 0.6, 0.6, 0.6] });
  }
  function onRibs(ctx, T, gL0, gB0, gC0, u) {
    const lb = ctx.lb, gL = gL0.clone(); gL.computeBoundingBox(); const bl = gL.boundingBox, bc = bl.getCenter(new T.Vector3()), lc = lb.getCenter(new T.Vector3()); gL.dispose();
    const kx = (lb.max.x - lb.min.x) / (bl.max.x - bl.min.x) * 1.1, ky = (lb.max.y - lb.min.y) / (bl.max.y - bl.min.y) * 1.03, kz = (lb.max.z - lb.min.z) / (bl.max.z - bl.min.z) * 1.1;
    const piv = new T.Group(); piv.position.set(ctx.LU.uMx.value, lb.max.y, lb.min.z - 0.2 * u); ctx.gM.add(piv); const inner = new T.Group(); inner.position.copy(piv.position).negate(); piv.add(inner);   // ос: горе отзад (мащабът на белите дробове е около върха)
    const U = ctx.ribU = { uOp: { value: 1 }, uZ0: { value: lb.min.z + 0.35 * (lb.max.z - lb.min.z) }, uZ1: { value: lb.max.z - 1 } };
    const mk = (g0, hx, ro, cc, key) => {
      const g = g0.clone(); g.translate(-bc.x, -bc.y, -bc.z); g.scale(kx, ky, kz); g.translate(lc.x, lc.y, lc.z); g.computeVertexNormals();
      const m = new T.MeshPhysicalMaterial({ color: lin(T, hx), roughness: ro, clearcoat: ctx.low || !ctx.real ? 0 : cc, clearcoatRoughness: 0.35, envMapIntensity: ctx.real ? 0.55 : 0.25, transparent: true, depthWrite: true });
      m.onBeforeCompile = sh => { Object.assign(sh.uniforms, U);
        sh.vertexShader = sh.vertexShader.replace("#include <common>", "#include <common>\nvarying vec3 vOP;").replace("#include <begin_vertex>", "#include <begin_vertex>\nvOP=position;");
        sh.fragmentShader = sh.fragmentShader.replace("#include <common>", "#include <common>\nvarying vec3 vOP;uniform float uOp,uZ0,uZ1;\n" + NOISE)
          .replace("#include <color_fragment>", "#include <color_fragment>\n{float n=e3f(vOP*.55),f=e3n(vOP*3.1);diffuseColor.rgb*=.82+.3*n-.06*step(.8,f);diffuseColor.a=uOp*mix(1.,.05,smoothstep(uZ0,uZ1,vOP.z));}")
          .replace("#include <normal_fragment_maps>", "#include <normal_fragment_maps>\n{vec3 p=vOP*2.3;float c=e3n(p),dx=e3n(p+vec3(.4,0.,0.))-c,dy=e3n(p+vec3(0.,.4,0.))-c;normal=normalize(normal-vec3(dx,dy,0.)*.12);}"); };
      m.customProgramCacheKey = () => "lmBone" + key;
      const me = new T.Mesh(g, m); me.renderOrder = 7; inner.add(me); return me;
    };
    mk(gB0, C.bone, 0.6, 0.15, "b"); mk(gC0, C.cart, 0.4, 0.45, "c"); ctx.ribs = piv;
  }

  // ---- трахея (≈18 С-образни хрущяла, мембранозна задна стена), карина, главни/лобарни/сегментни бронхи (BodyParts3D, DBCLS) ----
  function onAirways(ctx, T, gL0, gA0, gB0) {
    const lb = ctx.lb, hil = ctx.hil, mx = ctx.LU.uMx.value, gL = gL0.clone(); gL.computeBoundingBox(); const bl = gL.boundingBox, bc = bl.getCenter(new T.Vector3()), lc = lb.getCenter(new T.Vector3()); gL.dispose();
    const kx = (lb.max.x - lb.min.x) / (bl.max.x - bl.min.x), ky = (lb.max.y - lb.min.y) / (bl.max.y - bl.min.y), kz = (lb.max.z - lb.min.z) / (bl.max.z - bl.min.z);
    // ширина на трахеята в атласа (средната трета по височина) → мащаб по x за ⌀ ≈ 1,8 cm; встрани от средната линия — мащабът на белите дробове
    const PA = gA0.attributes.position; let y0 = 1e9, y1 = -1e9; for (let i = 0; i < PA.count; i++) { const y = PA.getY(i); y0 = Math.min(y0, y); y1 = Math.max(y1, y); }
    let x0 = 1e9, x1 = -1e9; for (let i = 0; i < PA.count; i++) { const y = PA.getY(i); if (y > y0 + 0.35 * (y1 - y0) && y < y0 + 0.65 * (y1 - y0)) { x0 = Math.min(x0, PA.getX(i)); x1 = Math.max(x1, PA.getX(i)); } }
    const sxT = 1.8 / Math.max(1e-3, x1 - x0), cxA = (x0 + x1) / 2, v = new T.Vector3();
    const fit = (g0, br) => { const g = g0.clone(), P = g.attributes.position;
      for (let i = 0; i < P.count; i++) { v.fromBufferAttribute(P, i); const dx = (v.x - cxA) * 100, sx = sxT + (kx - sxT) * sm((Math.abs(dx) - 1.6) / 2.9);
        v.set(mx + (v.x - cxA) * sx, lc.y + (v.y - bc.y) * ky, lc.z + (v.z - bc.z) * kz);
        if (br && Math.abs(v.x - mx) > 2.2) { const h = v.x > mx ? hil.L : hil.R, d = v.distanceTo(h), f = 1 - 0.36 * clamp((d - 2.5) / 6.5, 0, 1); v.sub(h).multiplyScalar(f).add(h); }   // периферните клонове остават в паренхима
        P.setXYZ(i, v.x, v.y, v.z); }
      g.computeVertexNormals(); g.computeBoundingSphere(); return g; };
    const gA = fit(gA0, false), gB = fit(gB0, true);
    // централна линия на трахеята → пътища на въздуха; карина = най-ниската точка
    const bins = new Map(), P = gA.attributes.position; for (let i = 0; i < P.count; i++) { const k = Math.round(P.getY(i) * 2); let b = bins.get(k); if (!b) bins.set(k, b = [0, 0, 0, 0]); b[0] += P.getX(i); b[1] += P.getY(i); b[2] += P.getZ(i); b[3]++; }
    const tr = [...bins.values()].filter(b => b[3] > 3).map(b => new T.Vector3(b[0] / b[3], b[1] / b[3], b[2] / b[3])).sort((a, b) => b.y - a.y);
    if (tr.length > 3) { tr.pop(); ctx.trach = tr; buildPaths(ctx, T); }
    const car = ctx.trach[ctx.trach.length - 1].clone(), top = ctx.trach[0];
    const m = awMat(ctx, T, car, Math.max(0.4, (top.y - car.y) / 18));
    ctx.awM.forEach(o => { ctx.gM.remove(o); o.geometry.dispose(); o.material.dispose(); }); ctx.awM = [];
    [gA, gB].forEach((g, k) => { const me = new T.Mesh(g, m); me.renderOrder = 1; ctx.gM.add(me); ctx.awM.push(me); });
    ctx.car = car; ctx.bp = true;
  }
  function awMat(ctx, T, car, pitch) {
    const REAL = ctx.real, m = new T.MeshPhysicalMaterial({ color: 0xffffff, roughness: 0.6, metalness: 0, clearcoat: REAL && !ctx.low ? 0.3 : 0, clearcoatRoughness: 0.35, envMapIntensity: REAL ? 0.5 : 0.25, side: T.DoubleSide });
    const U = { uCar: { value: car }, uPit: { value: pitch }, uCa: { value: lin(T, C.aw) }, uMe: { value: lin(T, C.memb) }, uMu: { value: lin(T, C.muc) }, uSl: { value: lin(T, C.mucus) } };
    m.onBeforeCompile = sh => { Object.assign(sh.uniforms, U);
      sh.vertexShader = sh.vertexShader.replace("#include <common>", "#include <common>\nvarying vec3 vA,vNo;uniform vec3 uCar;uniform float uObs;")
        .replace("#include <begin_vertex>", "#include <begin_vertex>\nvA=position;vNo=normal;transformed-=normal*uObs*.16*smoothstep(1.5,4.,distance(position,uCar))*step(position.y,uCar.y+.3);");
      sh.fragmentShader = sh.fragmentShader.replace("#include <common>", "#include <common>\nvarying vec3 vA,vNo;uniform vec3 uCar,uCa,uMe,uMu,uSl;uniform float uPit,uObs;\n" + NOISE +
        "\nfloat rg(float s){float f=fract(s);return smoothstep(.1,.28,f)*(1.-smoothstep(.62,.8,f));}\nvec3 rDir(){return vA.y>uCar.y+.2?vec3(0.,1.,0.):normalize(vA-uCar+vec3(0.,.001,0.));}\nfloat rS(){float j=.22*e3n(vA*vec3(2.2,.6,2.2))+.12*e3n(vA*5.1);return (vA.y>uCar.y+.2?vA.y/uPit:distance(vA,uCar)/(uPit*.85))+j;}\nfloat rMask(){float d=distance(vA,uCar),pl=vA.y>uCar.y+.2?1.:mix(1.,step(.38,e3n(vA*1.4)),smoothstep(3.,6.,d));float mb=(1.-smoothstep(-.5,-.22,normalize(vNo).z))*(1.-smoothstep(4.,7.,d));return pl*(1.-mb);}")
        .replace("#include <color_fragment>", `#include <color_fragment>
{float s=rS(),r=rg(s)*rMask()*(.75+.25*e3n(vec3(floor(s)*1.7,vA.x*.8,vA.z*.8))),mb=(1.-smoothstep(-.5,-.22,normalize(vNo).z))*(1.-smoothstep(4.,7.,distance(vA,uCar))),n=e3n(vA*2.3);
 vec3 c=mix(uMe*vec3(1.04,.9,.93),uCa*1.06,r);c=mix(c,uMe*(.9+.15*sin(vA.x*60.+3.*e3n(vA*2.))),mb);c*=.86+.24*e3f(vA*3.1);
 float br=step(vA.y,uCar.y+.3)*smoothstep(1.5,4.,distance(vA,uCar));c=mix(c,c*vec3(1.03,.82,.86),uObs*br*.6);c=mix(c,uSl,uObs*br*.9*smoothstep(.48,.7,e3n(vA*1.1+2.)));
 if(!gl_FrontFacing)c=uMu*(.85+.25*n);diffuseColor.rgb=c;}`)
        .replace("#include <roughnessmap_fragment>", "#include <roughnessmap_fragment>\n{float r=rg(rS())*rMask();roughnessFactor=clamp(mix(.72,.42,r)+.12*(e3n(vA*4.)-.5),.2,1.);}")
        .replace("#include <normal_fragment_maps>", `#include <normal_fragment_maps>
if(gl_FrontFacing){float s=rS(),k=rMask(),e=.04;float db=(rg(s+e)-rg(s-e))/(2.*e);vec3 dv=normalize((viewMatrix*vec4(rDir(),0.)).xyz);normal=normalize(normal-dv*db*.045*k);}`);
    };
    defMat(ctx, m, 3, 1, "aw");
    m.customProgramCacheKey = () => "lmAw" + (REAL ? 1 : 0) + (ctx.low ? 1 : 0);
    return m;
  }

  // ================= КАДЪР =================
  function label(ctx, txt, pos) { if (ctx.nl >= ctx.maxL) return; const L0 = ctx.labP[ctx.nl++]; L0[0] = txt; L0[1].copy(pos); ctx.labOut.push(L0); }
  // маневрата на етап 6 (същият ход като спирометъра в изгледа): FRC → TLC за 2,5 s, задържане 0,5 s, форсирано до RV по tauF, връщане
  function maneuver(ctx, S, dt) {
    const m = ctx.man, TLC = num(S.TLC, 5.8), FRC = num(S.FRC, 2.3), FVC = num(S.FVC, 4.6), tauF = Math.max(0.1, num(S.tauF, 0.62));
    m.t += dt; const u = m.t % 11; let Va;
    if (u < 2.5) { Va = FRC + (TLC - FRC) * Math.sin(u / 2.5 * Math.PI / 2); m.ph = 0; }
    else if (u < 3) { Va = TLC; m.ph = 1; }
    else if (u < 9) { Va = TLC - FVC * (1 - Math.exp(-(u - 3) / tauF)); m.ph = 2; }
    else { const e9 = TLC - FVC * (1 - Math.exp(-6 / tauF)); Va = e9 + (FRC - e9) * (u - 9) / 2; m.ph = 3; }
    const Vr = Va - FRC; m.flow = m.Vp == null || dt <= 0 ? 0 : (Vr - m.Vp) / dt; m.Vp = Vr; m.V = Vr; m.u = u; m.ex = m.ph === 2 ? TLC - Va : m.ph === 3 ? FVC : 0; m.Va = Va;
    m.eff = m.ph === 2 ? Math.exp(-(u - 3) / 2.5) * 0.6 + 0.4 : 0;
  }
  function update(ctx, i, u, dt, tAbs) {
    const T = ctx.T, S = ctx.S = ctx.get() || {}; dt = Math.min(0.05, Math.max(0, dt)); ctx.fr++;
    if (!ctx.cAirIn) { ctx.cAirIn = lin(T, C.airIn); ctx.cAirOut = lin(T, C.airOut); }
    if (i !== ctx.si) { ctx.si = i; mzEnter(ctx, i); legend(ctx, i); ctx.man.t = 0; ctx.man.Vp = null; hudShow(ctx, i === 5); }
    mzUpd(ctx, i); const micro = !!ctx.mz.show;
    { // отражения от среда само в микросцените; макро = осветлението на стария изглед (без среда, експозиция 0,92)
      const sc = ctx.G.scene; if (sc.environment && sc.environment !== ctx.envTex) { if (ctx.envTex) ctx.envTex.dispose(); ctx.envTex = sc.environment; }
      const want = micro && ctx.real ? ctx.envTex || null : null; if (sc.environment !== want) sc.environment = want; }
    ctx.gM.visible = !micro; if (ctx.mcur) ctx.mcur.g.visible = micro && ctx.mcur.i === i;
    if (ctx.credit) { const nar = ctx.G.cv.clientWidth < 520, on = !micro && (!nar || i === 0); if (ctx.crOn !== on) { ctx.crOn = on; ctx.credit.style.display = on ? "" : "none"; if (nar) { ctx.credit.style.setProperty("top", "auto", "important"); ctx.credit.style.setProperty("bottom", "6px", "important"); } else { ctx.credit.style.removeProperty("top"); ctx.credit.style.removeProperty("bottom"); } } }
    // ---- обем и поток за визията: модела (V, flow) или маневрата на етап 6 ----
    let Vr = clamp(num(S.V, 0), -3, 4), flow = num(S.flow, 0);
    if (i === 5) { maneuver(ctx, S, dt); Vr = ctx.man.V; flow = ctx.man.flow; }
    const FRC = num(S.FRC, 2.3), ptx = num(S.ptx, 0) > 0.5 ? 1 : 0, collapse = clamp(num(S.collapse, 0), 0, 1);
    const pS = spr(ctx.op.ptx, ptx, 2.2, dt);
    // патология (плавно, пружини): размер от FRC, хиперинфлация → плоска диафрагма, емфизем/фиброза/ателектази → вид на паренхима, обструкция → бронхи
    const O = ctx.op, hyp = spr(O.hyp, clamp(num(S.hyperK, 0), 0, 1), 2.5, dt), g0 = ptx ? 1 : Math.cbrt(FRC / 2.3), glob = spr(O.glob, clamp(g0 >= 1 ? 1 + 1.6 * (g0 - 1) : 1 - 2 * (1 - g0), 0.76, 1.22), 2.5, dt);   // размерът ∝ ∛FRC, подчертан ×1,6–2 за видимост
    const pk = S.pre && S.pre !== "normal" ? String(S.pre) : ""; if (pk !== ctx.preL) { if (ctx.preL != null && ctx.chip) ctx.chip.t = 6; ctx.preL = pk; legend(ctx, i); }
    const LU = ctx.LU; LU.uDd.value = 2.6 * Vr * (1 - 0.45 * hyp); LU.uEx.value = 0.016 * Vr * (1 + 0.6 * hyp); LU.uGlob.value = glob; LU.uColL.value = clamp(pS, 0, 1); LU.uAmpL.value = 1 - 0.92 * clamp(pS, 0, 1);   // плоската диафрагма се движи по-малко
    LU.uEmph.value = spr(O.emph, clamp(num(S.emphK, 0), 0, 1), 2.5, dt); LU.uFib.value = spr(O.fib, clamp(num(S.fibK, 0), 0, 1), 2.5, dt);
    LU.uFlat.value = 4.6 * hyp - 2.2 * LU.uFib.value - 2.0 * LU.uAtel.value;   // хиперинфлация: ниска плоска диафрагма; фиброза: по-високо стояща
    LU.uAtel.value = spr(O.atel, collapse, 2.5, dt); LU.uObs.value = spr(O.obs, clamp(num(S.obsK, 0), 0, 1), 2.5, dt);
    if (!micro && ctx.ok.lungs && ctx.lb) {
      // видимост по етап (пружини)
      // непрозрачни; само на етап 5 — частично „рентгенов“ паренхим (центърът прозира, ръбът остава), за да се види бронхиалното дърво
      const xr = spr(O.lung, i === 4 ? 1 : 0, 5, dt), rop = spr(O.ribs, Math.max(i === 1 ? 0.6 : i === 6 ? 0.35 : 0, 0.55 * hyp), 4, dt), pop = spr(O.pleu, i === 0 || i === 6 ? 1 : i === 4 ? 0 : 0.3, 4, dt);
      LU.uXr.value = xr; const tr = xr > 0.01 || LU.uObs.value > 0.01;   // при обструкция: локален прозорец около хилусите (бронхите със слуз)
      ["L", "R"].forEach(s => ctx.lungM[s].forEach(m => { const mt = m.material; if (mt.transparent !== tr) mt.transparent = tr; const us = mt.userData.u && mt.userData.u.uSurf; if (us) us.value = 1 - Math.min(1, 0.15 * collapse + (s === "L" ? 0.45 * pS : 0)); }));
      const Ppl = num(S.Ppl, -5), PplL = num(S.PplL, Ppl);
      ctx.pleM.forEach(p => { const U = p.f.material.userData.U, pp = p.side > 0 ? PplL : Ppl; U.uP.value = clamp(-pp / 8, 0, 1); U.uOp.value = pop; U.uAir.value = p.side > 0 ? pS : 0; p.f.visible = pop > 0.02; const Ub = p.b.material.userData.U; Ub.uAir.value = U.uAir.value; Ub.uOp.value = 1; p.b.visible = p.side > 0 && pS > 0.02; });
      if (ctx.ribs) { const al = 0.024 * Vr; ctx.ribs.rotation.x = -al * 0.5 - 0.12 * hyp; ctx.ribs.scale.set((0.37 + 0.63 * glob) * (1 + al * 0.14 + 0.06 * hyp), glob, glob * (1 + al * 0.2 + 0.3 * hyp)); ctx.ribU.uOp.value = rop; ctx.ribs.visible = rop > 0.02 && !ctx.hideRibs; }   // „бъчвовиден“ кош при хиперинфлация
      const hop = spr(ctx.op.heart, i === 4 || i === 6 ? 0 : 1, 6, dt);
      if (ctx.Hh && ctx.hAnc) {   // сърцето лежи на сухожилния център (следва диафрагмата); при пневмоторакс медиастинумът се измества леко надясно
        const o = defCPU(ctx, ctx.hAnc, 2, ctx.hOff, 0, 0, true).sub(ctx.hAnc); o.x -= 1.1 * clamp(pS, 0, 1); o.y = Math.min(o.y, 1.5); LU.uHoy.value = o.y;   // нагоре най-много 1,5 cm (високата диафрагма при фиброза); сухожилният център под сърцето следва сърцето
        ctx.Hh.root.position.copy(ctx.hPos).add(o); ctx.peri.position.copy(o); LU.uHc.value.copy(ctx.hCen).add(o); ctx.heartW.copy(ctx.heartW0).add(o);
        ctx.Hh.root.visible = ctx.peri.visible = hop > 0.5; heartUpd(ctx, dt); }
      airUpd(ctx, flow, dt, pS > 0.5); bullaeUpd(ctx);
    } else if (micro && ctx.mcur && ctx.mcur.i === i) ctx.mcur.upd(ctx, S, dt, Vr, flow);
    if (i === 5) hudUpd(ctx, S); chipUpd(ctx, S, i, dt, micro);
    ctx.labOut.length = 0; ctx.nl = 0; ctx.maxL = ctx.G.cv.clientWidth < 520 ? 4 : 6; labels(ctx, i, S, Vr);
  }
  function labels(ctx, i, S, Vr) {
    if (ctx.cvOp != null && ctx.cvOp < 0.6) return;
    if (ctx.mz && ctx.mz.show) { if (ctx.mcur && ctx.mcur.i === i) ctx.mcur.lab(ctx, S); return; }
    if (!ctx.lb) return;
    const lb = ctx.lb, p = ctx._d, dd = 2.6 * Vr, Ppl = num(S.Ppl, -5), PplL = num(S.PplL, Ppl), Palv = num(S.Palv, 0);
    const dia = () => label(ctx, TT(TX.dia), p.set(lb.min.x * 0.5, ctx.diaTop - dd - 3, lb.max.z * 0.7));
    const tra = () => { const t = ctx.trach[0]; label(ctx, TT(TX.trach), p.set(t.x + 2.2, t.y - 1.5, t.z)); };
    const ppl = (v, s) => label(ctx, "Ppl " + (s ? TT(s) + " " : "") + fx(v, 1) + " cmH₂O", p.set(lb.min.x - 0.5, lb.min.y + 0.55 * (lb.max.y - lb.min.y), 1));
    const palv = () => label(ctx, "Palv " + fx(Palv, 1) + " cmH₂O", p.set(lb.max.x * 0.55, lb.min.y + 0.62 * (lb.max.y - lb.min.y), lb.max.z * 0.6));
    if (i === 0) { label(ctx, TT(TX.pleura), p.set(lb.min.x - 0.3, lb.min.y + 0.35 * (lb.max.y - lb.min.y), 0)); ppl(Ppl); dia(); tra(); if (ctx.heartW) label(ctx, TT(TX.heart), ctx.heartW); }
    else if (i === 1) { dia(); if (ctx.ribs) label(ctx, TT(TX.ribs), p.set(lb.min.x - 1.5, lb.max.y - 6, 3)); tra(); palv(); ppl(Ppl); }
    else if (i === 2) { tra(); palv(); dia(); label(ctx, TT(TX.lungL), p.set(lb.max.x * 0.62, lb.max.y - 7, lb.max.z * 0.5)); }
    else if (i === 3) { label(ctx, TT(TX.lungs), p.set(lb.max.x * 0.6, lb.max.y - 7, lb.max.z * 0.5)); label(ctx, "CL " + fx(num(S.CL, 0.2), 2) + " L/cmH₂O", p.set(lb.min.x * 0.6, lb.min.y + 0.5 * (lb.max.y - lb.min.y), lb.max.z)); dia(); }
    else if (i === 4) { tra(); label(ctx, TT(TX.bron), p.copy(ctx.hil.R).add(ctx._c.set(-3, -3, 2))); palv(); label(ctx, "R " + fx(num(S.R, (S.p && S.p.R) || 2.5), 1) + " cmH₂O·s/L", p.copy(ctx.hil.L).add(ctx._c.set(4, -6, 3))); }
    else if (i === 5) { label(ctx, TT(TX.dia), p.set(lb.max.x * 0.95, ctx.diaTop - dd * 0.6, lb.max.z * 0.4)); tra(); }
    else { label(ctx, TT(TX.cav), p.set(lb.max.x + 0.5, lb.min.y + 0.55 * (lb.max.y - lb.min.y), 1)); label(ctx, TT(TX.lungL), defCPU(ctx, ctx._c.copy(ctx.hil.L).add(ctx._e.set(1.5, 2, 2)), 1, p)); label(ctx, TT(TX.rBreath), p.set(lb.min.x * 0.55, lb.max.y - 2.5, lb.max.z * 0.4)); ppl(PplL, TX.left); }
  }
  function legend(ctx, i) {
    const el = ctx.G.cv.closest(".stage-card"), lg = el && el.querySelector(".legend"); if (!lg) return;
    const mic = !!(ctx.mz && ctx.mz.show);
    const pr = !mic && ctx.preL && LR["p_" + ctx.preL] ? [LR["p_" + ctx.preL]] : [];
    lg.innerHTML = (mic && MZD[i] ? `<div style="flex-basis:100%;width:100%;margin-bottom:4px;font-size:14px;line-height:1.4;color:var(--ink)">${TT(MZD[i])}</div>` : "") + pr.concat(legRows(i, mic)).slice(0, 7).map(([c, l, sh]) => `<span><i class="${sh || "dot"}" style="background:${c}"></i>${TT(l)}</span>`).join("");
  }
  function stats(ctx, i) {
    const S = ctx.S, f1 = v => fx(num(v, 0), 1), f2 = v => fx(num(v, 0), 2), cm = " cmH₂O";
    if (i === 0) return [[TT(TX.sPpl), f1(S.Ppl) + cm], [TT(TX.sPtp), f1(S.Ptp) + cm], [TT(TX.sFRC), f1(S.FRC) + " L"], [TT(TX.sV), f2(S.V) + " L"]];
    if (i === 1) return [[TT(TX.sV), f2(S.V) + " L"], [TT(TX.sFlow), f2(S.flow) + " L/s"], [TT(TX.sPpl), f1(S.Ppl) + cm], [TT(TX.sPalv), f1(S.Palv) + cm]];
    if (i === 2) return [[TT(TX.sV), f2(S.V) + " L"], [TT(TX.sFlow), f2(S.flow) + " L/s"], [TT(TX.sPalv), f1(S.Palv) + cm], [TT(TX.sTauE), f2(S.tauE) + " s"]];
    if (i === 3) return [[TT(TX.sSurf), fx(num(S.surf, 100), 0) + " %"], [TT(TX.sT), fx(num(S.Tsurf, 0), 0) + " mN/m"], [TT(TX.sR), fx(num(S.rAlv, 100), 0) + " µm"], [TT(TX.sPlap), f1(S.Plap) + cm], [TT(TX.sCol), fx(100 * num(S.collapse, 0), 0) + " %"], [TT(TX.sCL), f2(S.CL) + " L/cmH₂O"]];
    if (i === 4) return [[TT(TX.sRaw), f1(num(S.R, S.p && S.p.R)) + " cmH₂O·s/L"], [TT(TX.sRr), fx(100 * num(S.rAw, 1), 0) + " %"], [TT(TX.sPalv), f1(S.Palv) + cm], [TT(TX.sVend), fx(1000 * num(S.Vend, 0), 0) + " mL"]];
    if (i === 5) return [[TT(TX.sTLC), f1(S.TLC) + " / " + f1(S.RV) + " L"], [TT(TX.sFVC), f2(S.FVC) + " L"], [TT(TX.sFEV), f2(S.FEV1) + " L"], [TT(TX.sRatio), fx(num(S.ratio, 80), 0) + " %"], ["τF", f2(S.tauF) + " s"]];
    return [[TT(TX.sPtx), TT(num(S.ptx, 0) > 0.5 ? TX.yes : TX.no)], [TT(TX.sPplL), f1(num(S.PplL, S.Ppl)) + cm], [TT(TX.sPplR), f1(S.Ppl) + cm], [TT(TX.sCL), f2(S.CL) + " L/cmH₂O"]];
  }
  // ---------- лента на спирометрията (етап 6): издишан обем / FVC, черта на FEV₁ ----------
  function buildHud(ctx) {
    const w = ctx.G.cv.parentNode, d = document.createElement("div");
    d.style.cssText = "position:absolute;left:10px;bottom:10px;z-index:2;pointer-events:none;font-size:12.5px;font-weight:600;background:color-mix(in srgb,var(--panel) 88%,transparent);border:1px solid var(--line);border-radius:10px;padding:6px 9px;width:min(250px,52%);font-variant-numeric:tabular-nums;display:none";
    d.innerHTML = `<div data-k="t"></div><div style="position:relative;height:8px;border-radius:4px;background:var(--chip);margin-top:5px;overflow:visible"><div data-k="f" style="position:absolute;left:0;top:0;bottom:0;width:0;border-radius:4px;background:${C.hud}"></div><i data-k="m" style="position:absolute;top:-3px;bottom:-3px;width:2px;background:var(--ink)"></i></div><div data-k="s" style="font-weight:500;color:var(--muted);margin-top:3px"></div>`;
    w.appendChild(d); ctx.hud = { d, t: d.querySelector("[data-k=t]"), f: d.querySelector("[data-k=f]"), m: d.querySelector("[data-k=m]"), s: d.querySelector("[data-k=s]"), key: "" };
  }
  // ---- лента при смяна на пресета (≈6 s): име · VT · RR · FEV₁/FVC ----
  const PN = { "": L("Норма", "Normal"), asthma: L("Астма", "Asthma"), emph: L("Емфизем", "Emphysema"), fib: L("Фиброза", "Fibrosis"), rds: L("Без сурфактант", "No surfactant"), ptx: L("Пневмоторакс", "Pneumothorax"), exer: L("Натоварване", "Exercise"), shallow: L("Плитко дишане", "Shallow breathing") };
  function buildChip(ctx) {
    const w = ctx.G.cv.parentNode, d = document.createElement("div");
    d.style.cssText = "position:absolute;left:10px;top:54px;z-index:2;pointer-events:none;font-size:12.5px;font-weight:600;background:color-mix(in srgb,var(--panel) 88%,transparent);border:1px solid var(--line);border-radius:10px;padding:5px 9px;max-width:min(330px,70%);font-variant-numeric:tabular-nums;display:none;transition:opacity .4s";
    w.appendChild(d); ctx.chip = { d, t: 0, key: "", on: false };
  }
  function chipUpd(ctx, S, i, dt, micro) {
    const c = ctx.chip; if (!c) return; c.t = Math.max(0, c.t - dt); const on = c.t > 0 && i !== 5 && !micro;
    if (on !== c.on) { c.on = on; c.d.style.display = on ? "" : "none"; c.d.style.top = ctx.G.cv.clientWidth < 520 ? "104px" : "54px"; }
    if (!on) return;
    const VT = num(S.VT, 0.5), RR = num(S.RR, 12), ra = num(S.ratio, 80), key = (ctx.preL || "") + "|" + VT.toFixed(2) + "|" + Math.round(RR) + "|" + Math.round(ra);
    if (key !== c.key) { c.key = key; c.d.textContent = TT(PN[ctx.preL || ""] || PN[""]) + " · VT " + fx(VT, 2) + " L · RR " + Math.round(RR) + "/min · FEV₁/FVC " + Math.round(ra) + " %"; }
  }
  function hudShow(ctx, on) { if (!ctx.hud) return; const d = ctx.hud.d, nar = ctx.G.cv.clientWidth < 520; d.style.display = on ? "" : "none"; d.style.bottom = nar ? "60px" : "10px"; d.style.fontSize = nar ? "11.5px" : "12.5px"; d.style.width = nar ? "min(230px,62%)" : "min(250px,52%)"; }
  function hudUpd(ctx, S) {
    const H = ctx.hud, m = ctx.man; if (!H || ctx.fr % 4) return;
    const FVC = Math.max(0.1, num(S.FVC, 4.6)), FEV1 = num(S.FEV1, 3.67);
    H.f.style.width = clamp(m.ex / FVC * 100, 0, 100).toFixed(1) + "%"; H.m.style.left = clamp(FEV1 / FVC * 100, 0, 100).toFixed(1) + "%";
    const k = (m.ph || 0) + "|" + (window.PHYS_LANG || "") + "|" + fx(FEV1, 2) + fx(FVC, 2);
    if (k !== H.key) { H.key = k; H.t.textContent = "FEV₁ " + fx(FEV1, 2) + " L · FVC " + fx(FVC, 2) + " L · " + fx(num(S.ratio, 80), 0) + " %"; }
    H.s.textContent = TT([TX.hIn, TX.hHold, TX.hOut, TX.hBack][m.ph || 0]) + (m.ph === 2 ? " · t = " + fx(m.u - 3, 1) + " s · " + fx(m.ex, 2) + " L " + TT(TX.hExp) : "");
  }
  function dispose(ctx) {
    if (!ctx || ctx.dead) return; ctx.dead = true;
    try {
      const G = ctx.G; if (!G) return; mzFree(ctx);
      G.scene.traverse(o => { if (o.geometry) o.geometry.dispose(); if (o.material) (Array.isArray(o.material) ? o.material : [o.material]).forEach(m => { ["map", "normalMap", "roughnessMap", "metalnessMap", "aoMap"].forEach(k => { if (m[k]) m[k].dispose(); }); m.dispose(); }); });
      if (G.scene.environment) { G.scene.environment.dispose(); G.scene.environment = null; }
      if (ctx.envTex) { ctx.envTex.dispose(); ctx.envTex = null; }
      if (ctx.impTex) { ctx.impTex.dispose(); ctx.impTex = null; }
      [ctx.msg, ctx.credit, ctx.tog, ctx.hud && ctx.hud.d, ctx.chip && ctx.chip.d].forEach(el => { if (el) el.remove(); });
    } catch (e) { /* вече изчистено */ }
  }

  // ================= МИКРОСЦЕНИ: макро кадър (≈2,6 s) → полет към мястото (≈1,25 s) → преливане =================
  const MZ = { hold: 2.6, fly: 1.25, out: 0.35, inn: 0.5, rC: 13 };
  const HOLD = [2.6, 2.6, 2.6, 2.6, 3.2, 10.6, 3.6];   // етап 6: цялата маневра в макро, после микро
  function mzOp(ctx, o) { if (ctx.cvOp === o) return; ctx.cvOp = o; ctx.G.cv.style.opacity = o >= 1 ? "" : o.toFixed(3); }
  function mzEnter(ctx, i) { const was = !!(ctx.mz && ctx.mz.show); ctx.mz = { st: was ? "bin" : "macro", t0: now(), auto: true, show: false }; ctx.fogT = 0; mzOp(ctx, was ? 0 : 1); syncTog(ctx, 0); }
  function sitePos(ctx, i, out) { const s = ctx.site ? ctx.site[i] : null; if (!s) return out.set(FOC[i][0], FOC[i][1], FOC[i][2]); return defCPU(ctx, s, ctx.sideOf[i], out); }
  function mzGo(ctx, i) {
    const f = ctx.mzF || (ctx.mzF = { p: new ctx.T.Vector3() }), foc = FOC[i]; sitePos(ctx, i, f.p); f.th = foc[4]; f.phi = foc[5];
    ctx.G.flyTo(f.p.x, f.p.y, f.p.z, MZ.rC, f.th, f.phi); ctx.mz.st = "fly"; ctx.mz.t0 = now(); syncTog(ctx, 1);
  }
  function mzSwap(ctx, i, on) {
    const z = ctx.mz, G = ctx.G, f = ctx.mzF; z.show = on; z.t0 = now();
    if (on) { const m = mzGet(ctx, i); placeMicro(ctx, m, f); G.flyTo(f.p.x, f.p.y, f.p.z, m.r, f.th, f.phi); z.st = "in"; ctx.fogT = 1; }
    else { const foc = FOC[i]; G.flyTo(foc[0], foc[1], foc[2], foc[3], foc[4], foc[5]); z.st = "bin"; z.auto = false; ctx.fogT = 0; }
    legend(ctx, i); syncTog(ctx, on ? 1 : 0);
  }
  function mzUpd(ctx, i) {
    const z = ctx.mz, t = now() - z.t0;
    if (z.st === "macro") { if (z.auto && (ctx.ok.lungs || t > 8) && t > (window.__LM_HOLD || HOLD[i])) mzGo(ctx, i); }
    else if (z.st === "fly") { if (t > MZ.fly && (ctx.G.cam.position.distanceTo(ctx.mzF.p) < MZ.rC * 1.7 || t > 6)) { z.st = "out"; z.t0 = now(); const f = ctx.mzF; ctx.G.flyTo(f.p.x, f.p.y, f.p.z, MZ.rC * 0.8, f.th, f.phi); } }
    else if (z.st === "out") { mzOp(ctx, 1 - clamp(t / MZ.out, 0, 1)); if (t >= MZ.out) mzSwap(ctx, i, true); }
    else if (z.st === "in" || z.st === "bin") { mzOp(ctx, clamp(t / MZ.inn, 0, 1)); if (t >= MZ.inn) z.st = z.st === "in" ? "micro" : "macro"; }
    else if (z.st === "bout") { mzOp(ctx, 1 - clamp(t / MZ.out, 0, 1)); if (t >= MZ.out) mzSwap(ctx, i, false); }
    const fg = ctx.G.scene.fog; if (fg) fg.density = ctx.fogT && ctx.mzF ? 0.32 / Math.max(1, ctx.G.cam.position.distanceTo(ctx.mzF.p)) : 0;
    const on = z.show ? 1 : 0, cam = ctx.G.cam, f = ctx.mzF; ctx.mL[0].intensity = 0.7 * on; ctx.mL[1].intensity = 0.3 * on; ctx.G.ren.toneMappingExposure = on ? 0.8 : 0.92;
    if (on && f) { ctx.mL[0].position.copy(cam.position).addScaledVector(cam.up, 6).add(ctx._c.set(0, 6, 0)); ctx.mL[0].target.position.copy(f.p); ctx.mL[1].position.copy(f.p).multiplyScalar(2).sub(cam.position).add(ctx._c.set(0, 8, 0)); ctx.mL[1].target.position.copy(f.p); }
  }
  // микросцената се ориентира към камерата: локалната +z сочи към зрителя, +y — нагоре в кадъра
  function placeMicro(ctx, m, f) {
    const T = ctx.T, sp = Math.sin(f.phi), d = new T.Vector3(sp * Math.sin(f.th), Math.cos(f.phi), sp * Math.cos(f.th)).normalize();
    const x = new T.Vector3(d.z, 0, -d.x).normalize(), y = new T.Vector3().crossVectors(d, x), M = new T.Matrix4().makeBasis(x, y, d);
    m.k = 8.5 / m.vh; m.g.position.copy(f.p); m.g.quaternion.setFromRotationMatrix(M); m.g.scale.setScalar(m.k); m.g.updateMatrixWorld(true);
    m.r = 8.5 / 0.69 * 1.1;
    ctx.clipP.normal.copy(d).negate(); ctx.clipP.constant = m.clip != null ? d.dot(f.p) + m.clip * m.k : 1e6;   // пази z_лок ≤ clip
  }
  function mzGet(ctx, i) {
    if (ctx.mcur && ctx.mcur.i === i) return ctx.mcur;
    mzFree(ctx);
    const m = MB[i](ctx); m.i = i; ctx.gX.add(m.g); m.g.visible = false; ctx.mcur = m; return m;
  }
  function mzFree(ctx) {
    const m = ctx.mcur; if (!m) return; ctx.mcur = null; if (m.g.parent) m.g.parent.remove(m.g);
    m.g.traverse(o => { if (o.geometry) o.geometry.dispose(); if (o.material) (Array.isArray(o.material) ? o.material : [o.material]).forEach(q => { if (q.map) q.map.dispose(); q.dispose(); }); });
  }
  function buildTog(ctx) {
    const w = ctx.G.cv.parentNode, d = document.createElement("div"); d.className = "toggle lm-mz";
    d.style.cssText = "position:absolute;top:54px;right:10px;z-index:3;pointer-events:auto";
    d.innerHTML = `<button type="button" data-z="0" class="on">${TT(TX.zMa)}</button><button type="button" data-z="1">${TT(TX.zMi)}</button>`;
    d.addEventListener("click", e => {
      const b = e.target.closest("button"), z = ctx.mz; if (!b || !z || ctx.dead) return; const want = b.dataset.z === "1", i = ctx.si;
      if (want) { if (!z.show && (z.st === "macro" || z.st === "bin")) mzGo(ctx, i); }
      else if (z.show && (z.st === "micro" || z.st === "in")) { z.st = "bout"; z.t0 = now(); }
      else if (z.st === "fly" || z.st === "out") { z.st = "macro"; z.auto = false; mzOp(ctx, 1); const f = FOC[i]; ctx.G.flyTo(f[0], f[1], f[2], f[3], f[4], f[5]); }
      syncTog(ctx, want ? 1 : 0);
    });
    w.appendChild(d); ctx.tog = d;
  }
  function syncTog(ctx, v) { if (ctx.tog) ctx.tog.querySelectorAll("button").forEach(b => b.classList.toggle("on", +b.dataset.z === v)); }

  // ---------- материали за микросцените: шум, релеф, клетъчни граници/алвеоларна пяна/капиляри/набраздяване, мек ореол ----------
  // pat: 1 клетки (граници + ядро), 2 пяна (срез на белодробна тъкан), 3 капилярна мрежа, 4 набраздяване по x
  function mMat(ctx, hex, o) {
    o = o || {}; const T = ctx.T, REAL = ctx.real, low = ctx.low, bump = o.bump == null ? 0.22 : o.bump;
    const m = new T.MeshPhysicalMaterial({ color: lin(T, hex), roughness: o.ro != null ? o.ro : 0.6, metalness: 0, clearcoat: REAL && !low ? (o.cc != null ? o.cc : 0.25) * 0.8 : 0, clearcoatRoughness: 0.32,
      envMapIntensity: REAL ? (o.env != null ? o.env : 0.45) * 0.6 : 0.2, transparent: !!o.tr, opacity: o.op != null ? o.op : 1, depthWrite: o.dw != null ? o.dw : !o.tr, side: o.side || T.FrontSide });
    if (o.clip) m.clippingPlanes = [ctx.clipP];
    const U = m.userData.U = { uNs: { value: o.ns || 0.05 }, uNa: { value: o.na != null ? o.na : 0.2 }, uSss: { value: (o.sss != null ? o.sss : 0.2) * 0.45 }, uPs: { value: o.ps || 0.05 }, uC2: { value: lin(T, o.c2 || hex) }, uK: { value: o.k != null ? o.k : 1 },
      uF: { value: o.fr || 0 }, uW: { value: 0 }, uCr: { value: 0 }, uCf: { value: o.cf || 3 }, uMs: { value: o.ms || 1 }, uTint: { value: lin(T, o.tint || hex) }, uTa: { value: 0 }, uA0: { value: o.a0 != null ? o.a0 : 0.25 } };
    if (o.cut) { U.uCn = { value: new T.Vector3(o.cut.n[0], o.cut.n[1], o.cut.n[2]) }; U.uCk = { value: o.cut.k }; U.uC3 = { value: lin(T, o.cut.hex) }; }
    const PAT = o.pat || 0, FR = o.fr ? 1 : 0, WV = o.wave ? 1 : 0, CR = o.crumple ? 1 : 0, CUT = o.cut ? 1 : 0;
    m.onBeforeCompile = sh => {
      Object.assign(sh.uniforms, U);
      sh.vertexShader = sh.vertexShader.replace("#include <common>", "#include <common>\nvarying vec3 vMP;uniform float uW,uCr,uCf,uMs;" + (WV ? "attribute vec3 wdir;attribute float wth;" : "") + (CR ? NOISE : ""))
        .replace("#include <begin_vertex>", "#include <begin_vertex>\n" + (WV ? "transformed+=wdir*uW*sin(wth);" : "") + (CR ? "transformed+=normal*uCr*(e3n(position*uCf)-.5)+normal*uCr*.35*(e3n(position*uCf*2.8)-.5);" : "") + "\n#ifdef USE_INSTANCING\nvMP=(instanceMatrix*vec4(position,1.)).xyz;\n#else\nvMP=position*uMs;\n#endif");
      let f = sh.fragmentShader.replace("#include <common>", "#include <common>\nuniform float uNs,uNa,uSss,uPs,uK,uF,uTa,uA0;uniform vec3 uC2,uTint;varying vec3 vMP;\n" + (CUT ? "uniform vec3 uCn,uC3;uniform float uCk;\n" : "") + NOISE + (PAT && PAT < 4 ? VOR : ""))
        .replace("#include <color_fragment>", `#include <color_fragment>
{float n=e3f(vMP*uNs),n2=e3f(vMP*uNs*.27+7.1);diffuseColor.rgb*=1.-uNa*.5+uNa*n;diffuseColor.rgb=mix(diffuseColor.rgb,diffuseColor.rgb*vec3(.62,.36,.42),smoothstep(.45,.85,n2)*.4);
${PAT === 1 ? "vec3 v=vor(vMP*uPs);float e=1.-smoothstep(0.,.09,v.x);diffuseColor.rgb*=1.-.3*e*uK;float nu=1.-smoothstep(.0,.2,v.z);diffuseColor.rgb=mix(diffuseColor.rgb,uC2,nu*.6*uK);" : ""}
${PAT === 2 ? "vec3 q=vMP*uPs+.3*e3n(vMP*uPs*.6);vec3 v=vor(q);float w=max(1.-smoothstep(.025,.075,v.x),smoothstep(.5,.62,v.z));float rb=step(.72,e3n(vMP*.35))*(1.-smoothstep(.0,.05,v.x));vec3 wc=diffuseColor.rgb*(.85+.3*n);wc=mix(wc,wc*vec3(.75,.32,.34),rb*.8);vec3 sp=uC2*(.55+.9*smoothstep(.0,.55,v.z))*(.85+.3*n);diffuseColor.rgb=mix(sp,wc,max(w,1.-uK));" : ""}
${PAT === 3 ? "vec3 v=vor(vMP*uPs);float c=1.-smoothstep(.03,.1,v.x);diffuseColor.rgb=mix(diffuseColor.rgb,uC2,c*.85*uK);" : ""}
${PAT === 4 ? "float s=sin(vMP.x*uPs*6.283+1.6*e3n(vMP*.05));diffuseColor.rgb*=.84+.16*smoothstep(-.4,.6,s);diffuseColor.rgb*=.92+.08*e3n(vec3(vMP.x*.02,vMP.y*.4,vMP.z*.4));" : ""}
diffuseColor.rgb=mix(diffuseColor.rgb,uTint,uTa);
${CUT ? "diffuseColor.rgb=mix(diffuseColor.rgb,uC3*(.9+.2*n),.62*(1.-smoothstep(.6,2.2,abs(dot(vMP,uCn)-uCk))));" : ""}}`);
      f = f.replace("#include <roughnessmap_fragment>", "#include <roughnessmap_fragment>\nroughnessFactor=clamp(roughnessFactor*(.7+.6*e3f(vMP*uNs*1.7+3.3)),.04,1.);");
      if (bump > 0) f = f.replace("#include <normal_fragment_maps>", `#include <normal_fragment_maps>
{vec3 p=vMP*uNs*3.;float c=e3n(p),dx=e3n(p+vec3(.4,0.,0.))-c,dy=e3n(p+vec3(0.,.4,0.))-c;normal=normalize(normal-vec3(dx,dy,0.)*${bump.toFixed(2)});}`);
      f = f.replace(OUTF, "{float fr=1.-abs(dot(normal,normalize(vViewPosition)));outgoingLight+=diffuseColor.rgb*uSss*(.3+.7*fr*fr);" + (FR ? "diffuseColor.a*=mix(1.,uA0+(1.-uA0)*pow(fr,1.6),uF);" : "") + "}\n" + OUTF);
      sh.fragmentShader = f;
    };
    m.customProgramCacheKey = () => "lmM" + (REAL ? 1 : 0) + (low ? 1 : 0) + PAT + FR + WV + CR + CUT + (o.clip ? 1 : 0) + bump.toFixed(2);
    return m;
  }
  function mBack(ctx, g, hex, r) {   // размит фон от тъкан (извън фокус)
    const T = ctx.T, m = new T.MeshBasicMaterial({ color: lin(T, hex), side: T.BackSide, depthWrite: false });
    m.onBeforeCompile = sh => {
      sh.vertexShader = sh.vertexShader.replace("#include <common>", "#include <common>\nvarying vec3 vMP;").replace("#include <begin_vertex>", "#include <begin_vertex>\nvMP=position;");
      sh.fragmentShader = sh.fragmentShader.replace("#include <common>", "#include <common>\nvarying vec3 vMP;\n" + NOISE).replace("#include <color_fragment>", "#include <color_fragment>\ndiffuseColor.rgb*=.35+1.1*e3f(vMP*.006);");
    };
    m.customProgramCacheKey = () => "lmBk";
    const s = new T.Mesh(new T.SphereGeometry(r, 24, 16), m); s.renderOrder = -1; g.add(s); return s;
  }
  function rbox(T, w, h, d, r, sx, sy, sz) {   // кутия със заоблени ръбове
    const g = new T.BoxGeometry(w, h, d, sx || 10, sy || 4, sz || 8), p = g.attributes.position, n = g.attributes.normal, v = new T.Vector3(), c = new T.Vector3();
    const hw = w / 2 - r, hh = h / 2 - r, hd = d / 2 - r;
    for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i); c.set(clamp(v.x, -hw, hw), clamp(v.y, -hh, hh), clamp(v.z, -hd, hd)); v.sub(c); if (v.lengthSq() > 1e-10) { v.normalize(); n.setXYZ(i, v.x, v.y, v.z); v.multiplyScalar(r); } v.add(c); p.setXYZ(i, v.x, v.y, v.z); }
    return g;
  }
  function mInst(ctx, geo, mat, N, g) { const T = ctx.T, m = new T.InstancedMesh(geo, mat, N); m.instanceMatrix.setUsage(T.DynamicDrawUsage); m.count = 0; m.frustumCulled = false; g.add(m); return m; }
  function mArrow(ctx, hex, g) {   // стрела: ствол + връх, ос +y; setLen(L, w)
    const T = ctx.T, a = new T.Group(), mt = mMat(ctx, hex, { ro: 0.4, sss: 0.15, na: 0.05, bump: 0, cc: 0.4 });
    const sg = new T.CylinderGeometry(1, 1, 1, 12); sg.translate(0, 0.5, 0); const hg = new T.ConeGeometry(1, 1, 16); hg.translate(0, 0.5, 0);
    const s = new T.Mesh(sg, mt), h = new T.Mesh(hg, mt); a.add(s, h); g.add(a);
    a.setLen = (Ln, w) => { const vis = Ln > w * 3.2; a.visible = vis; if (!vis) return; s.scale.set(w, Ln - 3 * w, w); h.position.y = Ln - 3 * w; h.scale.set(2.3 * w, 3 * w, 2.3 * w); };
    return a;
  }
  const mLab = (ctx, txt, obj, x, y, z) => label(ctx, txt, obj.localToWorld(ctx._d.set(x, y, z)));
  function rbcGeo(T, r) {   // двойновдлъбнат диск, ос y
    const pts = []; for (let i = 0; i <= 10; i++) { const q = i / 10, x = q * r, h = r * 0.42 * (0.35 + 1.3 * q * q - 1.1 * q * q * q * q) * Math.sqrt(Math.max(0, 1 - q * q)) + 0.004 * r; pts.push(new T.Vector2(x, h)); }
    for (let i = 10; i >= 0; i--) pts.push(new T.Vector2(pts[i].x, -pts[i].y)); return new T.LatheGeometry(pts, 14);
  }
  // частици по прави отсечки (въздух в микросцените): s ∈ [0,1] от a към b, посока ∝ поток
  function segFlow(ctx, im, F, flow, dt, sp, sc) {
    const M = ctx._m, p = ctx._a, Q = ctx._q, d = ctx._b, n = Math.round(F.N * clamp(Math.abs(flow) / 0.5, 0, 1)), dir = flow >= 0 ? 1 : -1;
    for (let k = 0; k < n; k++) {
      F.s[k] += dir * sp * dt / F.len[k]; if (F.s[k] > 1) F.s[k] -= 1; if (F.s[k] < 0) F.s[k] += 1;
      const a = 3 * k, s = F.s[k]; p.set(F.a[a] + (F.b[a] - F.a[a]) * s, F.a[a + 1] + (F.b[a + 1] - F.a[a + 1]) * s, F.a[a + 2] + (F.b[a + 2] - F.a[a + 2]) * s);
      d.set(F.b[a] - F.a[a], F.b[a + 1] - F.a[a + 1], F.b[a + 2] - F.a[a + 2]).normalize(); Q.setFromUnitVectors(ctx.Z, d);
      const e = sm(Math.min(s, 1 - s) * 8) * (sc || 1); M.compose(p, Q, ctx._s.set(e, e, e)); im.setMatrixAt(k, M);
    }
    im.count = n; im.instanceMatrix.needsUpdate = true; im.material.color.copy(dir > 0 ? ctx.cAirIn : ctx.cAirOut);
  }
  function airGeo(T, r) { const g = new T.SphereGeometry(r, 10, 8); g.scale(1, 1, 2.4); return g; }
  function airMat(ctx) { return new ctx.T.MeshPhysicalMaterial({ color: lin(ctx.T, C.airIn), roughness: 0.3, metalness: 0, transparent: true, opacity: 0.75, depthWrite: false, envMapIntensity: 0.6 }); }

  // ---------- 1 и 7 · Плевра: висцерален и париетален лист, течност, лимфа; при tear — разкъсване и въздух ----------
  function mPleura(ctx, tear) {
    const T = ctx.T, g = new T.Group(), low = ctx.low, R = RNG(tear ? 71 : 17), c = new T.Group(); g.add(c); c.rotation.set(0.42, -0.5, 0.02);
    mBack(ctx, g, "#3a1d22", 1500);
    const W = 560, D = 240, gap0 = 16;
    // бял дроб (под висцералния лист): срез с алвеоларна пяна
    const lungG = new T.Group(); c.add(lungG);
    const lung = new T.Mesh(rbox(T, W + 120, 170, D, 6, 12, 4, 8), mMat(ctx, C.tis, { pat: 2, ps: 0.022, c2: C.tisD, ns: 0.02, na: 0.25, bump: 0.15, cc: 0.2 })); lung.position.set(0, -95, 0); lungG.add(lung);
    const mesoM = mMat(ctx, C.meso, { pat: 1, ps: 0.045, c2: C.nuc, k: 0.55, ro: 0.4, sss: 0.15, ns: 0.08, na: 0.2, bump: 0.3, cc: 0.35 });
    const vis = new T.Mesh(rbox(T, W + 120, 4, D, 1.5, 24, 1, 10), mesoM); vis.position.y = -8; lungG.add(vis);
    const parL = [];
    (tear ? [[-W / 2 - 60, -30], [30, W / 2 + 60]] : [[-W / 2 - 60, W / 2 + 60]]).forEach(([a0, b0]) => { const pm = new T.Mesh(rbox(T, b0 - a0, 4, D, 1.5, 24, 1, 10), mesoM); pm.position.set((a0 + b0) / 2, gap0 - 10 + 1, 0); c.add(pm); parL.push(pm); });
    // течност
    const flM = mMat(ctx, C.fluid, { tr: 1, op: 0.32, ro: 0.08, sss: 0.15, ns: 0.03, na: 0.1, bump: 0, cc: 0.9, env: 1, fr: 1, a0: 0.55, tint: C.recW });
    const fl = new T.Mesh(new T.BoxGeometry(W, gap0 - 6, D), flM); fl.position.y = -1; fl.renderOrder = 3; c.add(fl);
    // париетален лист: съединителна тъкан + междуребрен мускул (при tear — две половини с назъбен ръб)
    const chest = new T.Group(); c.add(chest);
    const connM = mMat(ctx, C.conn, { pat: 4, ps: 0.06, ns: 0.04, na: 0.25, bump: 0.2 }), musM = mMat(ctx, C.mus, { pat: 4, ps: 0.12, ns: 0.03, na: 0.25, bump: 0.25, cc: 0.25 });
    const slab = (y, h, mat, x0, x1) => { const w = x1 - x0, gg = rbox(T, w, h, D, 4, 14, 3, 8); if (tear) { const p = gg.attributes.position; for (let k = 0; k < p.count; k++) { const x = p.getX(k) + (x0 + x1) / 2, ed = Math.min(Math.abs(x - 30), Math.abs(x + 30)); if (ed < 8) p.setX(k, p.getX(k) + Math.sign(x) * (8 * Math.sin(p.getY(k) * 0.21 + p.getZ(k) * 0.13) + 5 * Math.sin(p.getZ(k) * 0.4))); } gg.computeVertexNormals(); } const me = new T.Mesh(gg, mat); me.position.set((x0 + x1) / 2, y, 0); chest.add(me); return me; };
    const parts = tear ? [[-W / 2 - 60, -30], [30, W / 2 + 60]] : [[-W / 2 - 60, W / 2 + 60]];
    parts.forEach(([a, b]) => { slab(gap0 - 10 + 3 + 12, 24, connM, a, b); slab(gap0 - 10 + 3 + 24 + 55, 110, musM, a, b); });
    // лимфен съд в париеталния лист + стома
    const ly = new T.Mesh(new T.CylinderGeometry(10, 10, D + 20, 24, 1, true), mMat(ctx, C.lymph, { tr: 1, op: 0.55, ro: 0.3, sss: 0.3, bump: 0.1, side: T.DoubleSide, fr: 1, a0: 0.35 }));
    ly.rotation.x = Math.PI / 2; ly.position.set(150, gap0 - 10 + 3 + 12, 0); ly.renderOrder = 4; c.add(ly);
    // H₂O: из течността към стомата и по лимфния съд
    const hN = low ? 16 : 26, hm = mInst(ctx, new T.SphereGeometry(1.6, 8, 6), mMat(ctx, C.fluid, { ro: 0.2, sss: 0.3, bump: 0, cc: 0.6 }), hN, c);
    const hs = new Float32Array(hN), hz = new Float32Array(hN), hx = new Float32Array(hN); for (let k = 0; k < hN; k++) { hs[k] = R(); hz[k] = (R() - 0.5) * D * 0.8; hx[k] = -W / 2 + R() * (W / 2 + 150); }
    // стрелки: откат на белия дроб (надолу) и на гръдната стена (нагоре), дължина ∝ −Ppl
    const aL = [], aW = []; [-170, -20, 120].forEach(x => { const a1 = mArrow(ctx, C.recL, c); a1.position.set(x, -40, D / 2 + 4); a1.rotation.z = Math.PI; aL.push(a1); const a2 = mArrow(ctx, C.recW, c); a2.position.set(x + 50, 60, D / 2 + 4); aW.push(a2); });
    // мехурчета въздух (само при tear)
    let bub = null, bN = 0, bs, bx, bz, br;
    if (tear) {
      bN = low ? 22 : 36; bub = mInst(ctx, new T.SphereGeometry(1, 18, 12), mMat(ctx, C.airIn, { tr: 1, op: 0.9, ro: 0.06, sss: 0, bump: 0, cc: 1, env: 1, fr: 1, a0: 0.5 }), bN, c); bub.renderOrder = 5;
      bs = new Float32Array(bN); bx = new Float32Array(bN); bz = new Float32Array(bN); br = new Float32Array(bN); for (let k = 0; k < bN; k++) { bs[k] = R(); bx[k] = (R() - 0.5) * W * 0.9; bz[k] = (R() - 0.5) * D * 0.8; br[k] = 14 + R() * 22; }
    }
    let gapS = SP(0);
    return { g, vh: 330,
      upd(ctx, S, dt, Vr) {
        const pp = tear ? num(S.PplL, num(S.Ppl, -5)) : num(S.Ppl, -5), mag = clamp(-pp, 0, 12), pS = tear ? clamp(ctx.op.ptx.x, 0, 1) : 0;
        const slide = 28 * clamp(Vr, -1, 3);   // плъзгане на висцералния лист (умалено)
        const gex = spr(gapS, tear ? 120 * pS : 0, 1.6, dt);
        lungG.position.set(slide * (1 - pS), -gex, 0); fl.position.y = -1 - gex * 0.9; flM.opacity = 0.32 * (1 - 0.7 * pS);
        flM.userData.U.uTa.value = clamp(mag / 8, 0, 1) * 0.45;
        aL.forEach(a => a.setLen(8 * mag, 2.2)); aW.forEach(a => a.setLen(8 * mag, 2.2));
        // течност → лимфа
        const M2 = ctx._m, Q2 = ctx._q; Q2.identity();
        for (let k = 0; k < hN; k++) { hs[k] += dt * 0.12; if (hs[k] > 1) { hs[k] -= 1; hx[k] = -W / 2 + R() * (W / 2 + 150); hz[k] = (R() - 0.5) * D * 0.8; }
          const s = hs[k]; let x, y, z = hz[k];
          if (s < 0.6) { const q = s / 0.6; x = hx[k] + (150 - hx[k]) * q; y = -2 + 3 * Math.sin(q * 9 + k) - gex * 0.9; }
          else if (s < 0.7) { const q = (s - 0.6) / 0.1; x = 150; y = -2 + (gap0 - 10 + 15 + 2) * q; }
          else { const q = (s - 0.7) / 0.3; x = 150 + 3 * Math.sin(k); y = gap0 - 10 + 15; z = hz[k] + (D / 2 + 10 - hz[k]) * q; }
          M2.compose(ctx._a.set(x, y, z), Q2, ctx._s.set(1, 1, 1)); hm.setMatrixAt(k, M2); }
        hm.count = tear && pS > 0.5 ? 0 : hN; hm.instanceMatrix.needsUpdate = true;
        if (bub) {
          const n = Math.round(bN * clamp(pS * 1.2, 0, 1));
          for (let k = 0; k < n; k++) { bs[k] += dt * 0.08; if (bs[k] > 1) bs[k] -= 1; const s = bs[k], into = sm(s * 3), x = bx[k] * into, top = gap0 - 12, bot = -gex + 2;
            const y = s < 0.33 ? 60 - (60 - top) * (s / 0.33) : top - (top - bot - br[k]) * sm((s - 0.33) / 0.67) * 0.6 - 4 * Math.sin(s * 20 + k);
            const r = br[k] * (0.4 + 0.6 * into) * clamp((top - bot) / 30, 0.35, 1);
            M2.compose(ctx._a.set(x, y, bz[k] * into), Q2, ctx._s.set(r, r, r)); bub.setMatrixAt(k, M2); }
          bub.count = n; bub.instanceMatrix.needsUpdate = true;
        }
      },
      lab(ctx, S) {
        mLab(ctx, TT(TX.mPar), c, -200, gap0 + 6, D / 2); mLab(ctx, TT(TX.mVis), c, -200, -12 - gapS.x, D / 2);
        mLab(ctx, TT(TX.mTis), c, 40, -120 - gapS.x, D / 2); mLab(ctx, TT(TX.mMus), c, -60, 100, D / 2);
        if (tear) { mLab(ctx, TT(TX.mTear), c, 0, 70, D / 2); mLab(ctx, TT(TX.mAir), c, 90, -gapS.x * 0.5, D / 2); }
        else { mLab(ctx, TT(TX.mLy), c, 150, 40, D / 2); mLab(ctx, "Ppl " + fx(num(S.Ppl, -5), 1) + " cmH₂O", c, 200, -2, D / 2); }
      }
    };
  }

  // ---------- 2 и 3 · Алвеоларна торбичка (срязана наполовина): бронхиола → алвеоларен канал → торбичка; еластин в устията ----------
  // Пяна от алвеоли: общи прегради (септи) между съседните кухини, обща външна стена и отворени устия към лумена на канала.
  // Полето е < 0 в тъканта; срезът (n·p ≤ K0) е вграден → стените имат видима дебелина. Изоповърхнина с таблиците на THREE.MarchingCubes.
  function foamGeo(ctx, cells, lum, n, K0, t, h, box) {
    const T = ctx.T, TR = T.triTable, ED = T.edgeTable; if (!TR || !ED) return null;
    const x0 = box[0], y0 = box[2], z0 = box[4], nx = Math.ceil((box[1] - x0) / h) + 1, ny = Math.ceil((box[3] - y0) / h) + 1, nz = Math.ceil((box[5] - z0) / h) + 1, nxy = nx * ny, N = cells.length;
    const F = new Float32Array(nxy * nz), xa = lum.xa, xb = lum.xb, rl = lum.r, ax = lum.ax, ra = lum.ra, xc = lum.cap;
    for (let k = 0, o = 0; k < nz; k++) { const z = z0 + k * h; for (let j = 0; j < ny; j++) { const y = y0 + j * h, yz = y * y + z * z; for (let i = 0; i < nx; i++, o++) {
      const x = x0 + i * h, cut = n[0] * x + n[1] * y + n[2] * z - K0;
      if (cut > 2 * h || x < xc - 2 * h) { F[o] = 1; continue; }
      let d1 = 1e9, d2 = 1e9;
      for (let c = 0; c < N; c++) { const q = cells[c], dx = x - q[0]; if (dx > q[3] + 40 || -dx > q[3] + 40) continue; const dy = y - q[1], dz = z - q[2], d = Math.sqrt(dx * dx * q[4] + dy * dy * q[5] + dz * dz * q[6]) - q[3]; if (d < d1) { d2 = d1; d1 = d; } else if (d < d2) d2 = d; }
      const cx = x < xa ? xa : x > xb ? xb : x, dL = Math.min(Math.sqrt((x - cx) * (x - cx) + yz) - rl, Math.sqrt((x - ax) * (x - ax) + yz) - ra), dm = d1 < dL ? d1 : dL;
      const te = dL < 22 ? t * (1.9 - 0.9 * Math.max(0, dL) / 22) : t;   // свободният ръб на преградата (устието) е задебелен, както в хистологията
      let v = Math.min(Math.max(dm - t, -dm), Math.max(d2 - d1 - te, d2, -dL));   // външна стена ∪ преграда между две алвеоли (извън лумена)
      if (cut > v) v = cut; if (xc - x > v) v = xc - x; F[o] = v;
    } } }
    const pos = [], idx = [], ec = new Int32Array(3 * nxy * nz).fill(-1), EO = [0, 0, 0, 0, 1, 0, 0, 1, 0, 1, 0, 0, 0, 0, 0, 1, 0, 0, 1, 0, 1, 0, 1, 1, 0, 1, 1, 0, 0, 0, 1, 1, 0, 0, 0, 2, 1, 0, 0, 2, 1, 1, 0, 2, 0, 1, 0, 2], ev = new Int32Array(12);
    const vert = (i, j, k, a) => { const o = i + j * nx + k * nxy, key = 3 * o + a; let id = ec[key]; if (id >= 0) return id; const o2 = o + (a === 0 ? 1 : a === 1 ? nx : nxy), fa = F[o], fb = F[o2], u = fa / (fa - fb);
      id = pos.length / 3; pos.push(x0 + (i + (a === 0 ? u : 0)) * h, y0 + (j + (a === 1 ? u : 0)) * h, z0 + (k + (a === 2 ? u : 0)) * h); ec[key] = id; return id; };
    for (let k = 0; k < nz - 1; k++) for (let j = 0; j < ny - 1; j++) for (let i = 0; i < nx - 1; i++) {
      const o = i + j * nx + k * nxy; let ci = 0;
      if (F[o] > 0) ci |= 1; if (F[o + 1] > 0) ci |= 2; if (F[o + nx] > 0) ci |= 8; if (F[o + nx + 1] > 0) ci |= 4; if (F[o + nxy] > 0) ci |= 16; if (F[o + nxy + 1] > 0) ci |= 32; if (F[o + nxy + nx] > 0) ci |= 128; if (F[o + nxy + nx + 1] > 0) ci |= 64;
      const bits = ED[ci]; if (!bits) continue;
      for (let e = 0; e < 12; e++) if (bits & (1 << e)) ev[e] = vert(i + EO[4 * e], j + EO[4 * e + 1], k + EO[4 * e + 2], EO[4 * e + 3]);
      for (let q = ci << 4; TR[q] !== -1; q += 3) idx.push(ev[TR[q]], ev[TR[q + 1]], ev[TR[q + 2]]);
    }
    // изглаждане (Taubin λ/μ): маха стъпаловидните ръбове по свободните краища на преградите, без да изтънява стените
    { const nv = pos.length / 3, P = new Float32Array(pos), Q = new Float32Array(nv * 3), cnt = new Uint16Array(nv);
      for (let i = 0; i < idx.length; i++) cnt[idx[i]]++;
      const pass = w => { Q.fill(0); for (let i = 0; i < idx.length; i += 3) { const a = 3 * idx[i], b = 3 * idx[i + 1], c = 3 * idx[i + 2]; for (let d = 0; d < 3; d++) { const pa = P[a + d], pb = P[b + d], pc = P[c + d]; Q[a + d] += pb + pc; Q[b + d] += pa + pc; Q[c + d] += pa + pb; } }
        for (let v = 0; v < nv; v++) { const m = 2 * cnt[v]; if (!m) continue; for (let d = 0; d < 3; d++) { const o = 3 * v + d; P[o] += w * (Q[o] / m - P[o]); } } };
      for (let it = 0; it < 9; it++) { pass(0.6); pass(-0.55); } pass(0.45);
      const g = new T.BufferGeometry(); g.setAttribute("position", new T.BufferAttribute(P, 3)); g.setIndex(nv > 65535 ? new T.Uint32BufferAttribute(idx, 1) : idx); g.computeVertexNormals(); return g; }
  }
  function mSac(ctx, mode) {
    const T = ctx.T, g = new T.Group(), low = ctx.low, R = RNG(mode === 3 ? 33 : 22), c = new T.Group(); g.add(c); c.rotation.set(0.18, -0.42, 0.04);
    mBack(ctx, g, "#3a1d22", 3000);
    const x0 = -380, rDuct = 120, rA = 100;
    { const bk = new T.Mesh(rbox(T, 2600, 1800, 300, 40, 8, 6, 2), mMat(ctx, C.tis, { pat: 2, ps: 0.011, c2: C.tisD, ns: 0.01, bump: 0.12, cc: 0.15 })); bk.position.set(0, 0, -520); c.add(bk); }
    // респираторна бронхиола (кубичен епител), не се раздува
    const br = new T.Mesh(new T.CylinderGeometry(rDuct * 0.95, rDuct, 340, low ? 28 : 40, 1, true), mMat(ctx, C.bron, { pat: 1, ps: 0.08, c2: C.nuc, k: 0.45, ns: 0.03, bump: 0.25, side: T.DoubleSide, cc: 0.3, clip: 1 }));
    br.rotation.z = Math.PI / 2; br.position.set(x0 - 170, 0, 0); c.add(br);
    const cl = new T.Group(); cl.position.x = x0; c.add(cl);   // раздуваща се част (център на мащаба — входът на канала)
    const cen = [];
    [-272, -148, -24].forEach((x, ri) => { for (let k = 0; k < 5; k++) { const a = k / 5 * 6.283 + ri * 0.6; cen.push([x - x0 + (R() - 0.5) * 20, Math.cos(a) * (rDuct + rA * 0.55), Math.sin(a) * (rDuct + rA * 0.55), rA * (0.9 + 0.22 * R())]); } });
    const sc0 = [130 - x0, 0, 0]; for (let k = 0; k < 9; k++) { const y = 1 - 2 * (k + 0.5) / 9, rr = Math.sqrt(1 - y * y), th = k * 2.39996; const d = [Math.max(-0.2, rr * Math.cos(th)), y, rr * Math.sin(th)], l = Math.hypot(d[0], d[1], d[2]); cen.push([sc0[0] + d[0] / l * 150, d[1] / l * 150, d[2] / l * 150, rA * (0.9 + 0.2 * R())]); }
    cen.push([sc0[0] - 20, 0, 0, 125]);   // атриум
    // стени: непрозрачни, с капилярна мрежа; предната половина е изрязана (виждат се кухините и преградите)
    // срезът на микросцената (z ≤ 0 в рамката на g) в координатите на cl при st = 1: n·p ≤ K0
    c.updateMatrix(); const ce = c.matrix.elements, cutN = [ce[2], ce[6], ce[10]], K0 = -ce[2] * x0, RL = 104, atr = cen[cen.length - 1];
    const fg = foamGeo(ctx, cen.slice(0, -1).map(q => [q[0], q[1], q[2], q[3], 0.88 + 0.26 * R(), 0.88 + 0.26 * R(), 0.88 + 0.26 * R()]), { xa: -60, xb: atr[0], r: RL, ax: atr[0], ra: atr[3], cap: -6 }, cutN, K0, low ? 15 : 12, low ? 7.5 : 6, [-24, 800, -330, 330, -330, 220]);
    let foam = !!fg;
    if (fg) { const aM = mMat(ctx, C.alv, { pat: 3, ps: 0.085, c2: C.capil, k: 0.7, ns: 0.03, na: 0.22, bump: 0.25, cc: 0.3, crumple: 1, cf: 0.021, cut: { n: cutN, k: K0, hex: "#e9c3ca" } }); aM.userData.U.uCr.value = 1.4; cl.add(new T.Mesh(fg, aM)); }
    else { const aM = mMat(ctx, C.alv, { pat: 3, ps: 0.085, c2: C.capil, k: 0.7, ns: 0.03, na: 0.22, bump: 0.25, side: T.DoubleSide, cc: 0.3, clip: 1, crumple: 1, cf: 2.2 }); aM.userData.U.uCr.value = 0.08;
      const sg = new T.SphereGeometry(1, low ? 28 : 40, low ? 20 : 28), am = new T.InstancedMesh(sg, aM, cen.length);
      cen.forEach((q, k) => { ctx._m.compose(ctx._a.set(q[0], q[1], q[2]), ctx._q.setFromEuler(new T.Euler(R() * 6, R() * 6, 0)), ctx._s.set(q[3], q[3], q[3])); am.setMatrixAt(k, ctx._m); }); cl.add(am); }
    // еластин: пръстени в устията на алвеолите (свободните ръбове на преградите); вълнистост ∝ (1 − разтягане)
    const eA = { pos: [], wd: [], wt: [], idx: [] }, nr = 6;
    const ring = (cx, cy, cz, nx, ny, nz, rr, tube, waves) => {
      const n = new T.Vector3(nx, ny, nz).normalize(), a = new T.Vector3(1, 0, 0); if (Math.abs(n.x) > 0.9) a.set(0, 1, 0); const e1 = a.sub(n.clone().multiplyScalar(a.dot(n))).normalize(), e2 = n.clone().cross(e1);
      const NS = low ? 40 : 64, base = eA.pos.length / 3;
      for (let i = 0; i <= NS; i++) { const t = i / NS * 6.283, ct = Math.cos(t), st = Math.sin(t), px = cx + rr * (ct * e1.x + st * e2.x), py = cy + rr * (ct * e1.y + st * e2.y), pz = cz + rr * (ct * e1.z + st * e2.z), rx = ct * e1.x + st * e2.x, ry = ct * e1.y + st * e2.y, rz = ct * e1.z + st * e2.z;
        for (let j = 0; j <= nr; j++) { const b = j / nr * 6.283, cb = Math.cos(b), sb = Math.sin(b), ox = cb * rx + sb * n.x, oy = cb * ry + sb * n.y, oz = cb * rz + sb * n.z; eA.pos.push(px + tube * ox, py + tube * oy, pz + tube * oz); eA.wd.push(n.x, n.y, n.z); eA.wt.push(t * waves); } }
      for (let i = 0; i < NS; i++) for (let j = 0; j < nr; j++) { const p = base + i * (nr + 1) + j, q = p + nr + 1; eA.idx.push(p, q, p + 1, q, q + 1, p + 1); }
    };
    const tw = mode === 3 ? 2.6 : 1.8;
    cen.forEach(q => { if (q[3] > 120) return;
      if (q[0] > sc0[0] - 60) { const dx = sc0[0] - 20 - q[0], dy = -q[1], dz = -q[2], ll = Math.hypot(dx, dy, dz), am = foam ? clamp((ll * ll + q[3] * q[3] - atr[3] * atr[3]) / (2 * ll), 0, q[3] * 0.9) : q[3] * 0.72, rr = foam ? Math.sqrt(q[3] * q[3] - am * am) : q[3] * 0.6; ring(q[0] + dx / ll * am, q[1] + dy / ll * am, q[2] + dz / ll * am, dx, dy, dz, rr, tw, 9); }
      else { const l = Math.hypot(q[1], q[2]); if (l > 1) { const am = foam ? clamp(l - RL, 0, q[3] * 0.9) : q[3] * 0.72, rr = foam ? Math.sqrt(q[3] * q[3] - am * am) : q[3] * 0.6; ring(q[0], q[1] - q[1] / l * am, q[2] - q[2] / l * am, 0, -q[1], -q[2], rr, tw, 9); } } });
    const eg = new T.BufferGeometry(); eg.setAttribute("position", new T.Float32BufferAttribute(eA.pos, 3)); eg.setAttribute("wdir", new T.Float32BufferAttribute(eA.wd, 3)); eg.setAttribute("wth", new T.Float32BufferAttribute(eA.wt, 1)); eg.setIndex(eA.idx); eg.computeVertexNormals();
    const eM = mMat(ctx, C.elast, { ro: 0.45, sss: 0.2, na: 0.1, bump: 0, cc: 0.3, wave: 1, clip: 1 }); const el = new T.Mesh(eg, eM); cl.add(el);
    // въздух: от бронхиолата по оста към центровете на алвеолите (пътищата — от геометрията)
    const NF = low ? 36 : 56, F = { N: NF, a: new Float32Array(NF * 3), b: new Float32Array(NF * 3), s: new Float32Array(NF), len: new Float32Array(NF) };
    for (let k = 0; k < NF; k++) { const q = cen[Math.floor(R() * cen.length)]; F.a.set([-300 + (R() - 0.5) * 60, (R() - 0.5) * 80, -R() * 50], 3 * k); F.b.set([q[0], q[1] * 0.85, -Math.abs(q[2]) * 0.85 - 10], 3 * k); F.len[k] = Math.hypot(F.b[3 * k] - F.a[3 * k], F.b[3 * k + 1] - F.a[3 * k + 1], F.b[3 * k + 2] - F.a[3 * k + 2]); F.s[k] = R(); }
    const im = mInst(ctx, airGeo(T, 6), airMat(ctx), NF, cl);
    let st = 1, wv = SP(6);
    const self = { g, vh: 640, clip: 0,
      upd(ctx, S, dt, Vr, flow) {
        const FRC = num(S.FRC, 2.3), q = Math.cbrt(Math.max(0.2, FRC + Vr) / FRC); st = 1 + 4 * (q - 1); cl.scale.setScalar(st);
        if (foam) { const nc = K0 * (st - 1); if (self.k) ctx.clipP.constant += (nc - self.clip) * self.k; self.clip = nc; }   // вграденият срез се мащабира с ацинуса → равнината за останалите части го следва
        const stretch = clamp((st - 1) / 0.1, 0, 1); eM.userData.U.uW.value = spr(wv, (mode === 3 ? 6 : 4.5) * (1 - stretch) + 0.6, 6, dt);
        segFlow(ctx, im, F, flow, dt, 260 * clamp(Math.abs(flow) / 0.4, 0.3, 2.5), 1);
      },
      lab(ctx) {
        mLab(ctx, TT(TX.mBr), c, x0 - 200, rDuct + 30, 0);
        if (mode === 3) mLab(ctx, TT(TX.mEl), cl, 210, rDuct * 0.4, -40);
        else mLab(ctx, TT(TX.mDuct), cl, 210, -(rDuct + rA * 1.45), 0);
        mLab(ctx, TT(TX.mSac), cl, sc0[0] + 60, 260 * Math.min(1.1, st), 0);
        mLab(ctx, "V " + fx(num(ctx.S.V, 0), 2) + " L", cl, sc0[0] + 120, -230, 0);
      }
    };
    return self;
  }

  // ---------- 4 · Сурфактант: срязана алвеола (пневмоцити I и II, ламеларни телца, филм), съседни малки алвеоли колабират ----------
  function mAlv(ctx) {
    const T = ctx.T, g = new T.Group(), low = ctx.low, R = RNG(44), c = new T.Group(); g.add(c); c.rotation.set(0.12, -0.18, 0);
    mBack(ctx, g, "#3a1d22", 1500);
    const seg = low ? 36 : 56, hemi = new T.SphereGeometry(1, seg, Math.round(seg * 0.7), Math.PI, Math.PI), wall = 10;
    const cup = (r0, crum) => {
      const q = new T.Group();
      const oM = mMat(ctx, C.alv, { pat: 3, ps: 0.09, c2: C.capil, ns: 0.04, bump: 0.25, cc: 0.35, crumple: crum, ms: r0 + wall }), iM = mMat(ctx, C.t1, { pat: 1, ps: 0.022, c2: C.nuc, k: 0.7, ns: 0.05, na: 0.15, bump: 0.15, side: T.BackSide, cc: 0.45, crumple: crum, ms: r0 });
      const fM = mMat(ctx, C.surf, { tr: 1, op: 0.4, ro: 0.2, sss: 0.3, ns: 0.06, na: 0.35, bump: 0, side: T.BackSide, cc: 0.6, env: 0.8, crumple: crum, ms: r0 });
      const o = new T.Mesh(hemi, oM); o.scale.setScalar(r0 + wall); const i = new T.Mesh(hemi, iM); i.scale.setScalar(r0); const f = new T.Mesh(hemi, fM); f.scale.setScalar(r0 - 1.4); f.renderOrder = 3;
      const rim = new T.Mesh(new T.RingGeometry(r0, r0 + wall, seg * 2, 1), mMat(ctx, C.alv, { pat: 3, ps: 0.12, c2: C.capil, k: 0.5, ns: 0.08, na: 0.3, bump: 0.2, cc: 0.3 })); q.add(o, i, f, rim);
      // еритроцити в капилярите на стената (на среза)
      const NR = low ? 7 : 11, rb = new T.InstancedMesh(rbcGeo(T, 3.75), mMat(ctx, C.rbc, { ro: 0.45, sss: 0.15, bump: 0, cc: 0.2 }), NR);
      for (let k = 0; k < NR; k++) { const a = (k + 0.5) / NR * 6.283 + R() * 0.3; ctx._q.setFromEuler(new T.Euler(R() * 3, R() * 3, R() * 3)); ctx._m.compose(ctx._a.set(Math.cos(a) * (r0 + wall / 2), Math.sin(a) * (r0 + wall / 2), 0.5), ctx._q, ctx._s.set(1, 1, 1)); rb.setMatrixAt(k, ctx._m); } q.add(rb);
      return { q, oM, iM, fM, r0 };
    };
    const big = cup(100, 0); c.add(big.q);
    { const bk = new T.Mesh(rbox(T, 1400, 1000, 200, 30, 8, 6, 2), mMat(ctx, C.tis, { pat: 2, ps: 0.02, c2: C.tisD, ns: 0.02, bump: 0.12, cc: 0.15 })); bk.position.set(0, 0, -260); c.add(bk); }
    const nb = [[-1, -0.15], [0.92, 0.42], [0.25, -1]].map(([x, y]) => { const l = Math.hypot(x, y), cp = cup(58, 1); cp.q.position.set(x / l * (100 + 58 + wall + 6), y / l * (100 + 58 + wall + 6), 0); c.add(cp.q); return cp; });
    // пневмоцити тип II (кубични, микровили) — по вътрешната повърхност; ламеларни телца в тях
    const dirs = []; for (let k = 0; k < 6; k++) { const a = k / 6 * 6.283 + 0.4, b = 0.55 + 0.5 * R(); dirs.push(new T.Vector3(Math.cos(a) * Math.sin(b), Math.sin(a) * Math.sin(b), -Math.cos(b)).normalize()); }
    const t2M = mMat(ctx, C.t2, { ro: 0.5, sss: 0.3, ns: 0.4, na: 0.3, bump: 0.45, cc: 0.3 }), t2 = new T.InstancedMesh(new T.SphereGeometry(1, 18, 12), t2M, dirs.length); big.q.add(t2);
    const lbM = mMat(ctx, C.surf, { ro: 0.3, sss: 0.35, ns: 0.6, na: 0.3, bump: 0.3, cc: 0.6 }), NL = dirs.length * 3, lbm = mInst(ctx, new T.SphereGeometry(1, 12, 8), lbM, NL, big.q);
    const lbP = []; dirs.forEach((d, k) => { ctx._q.setFromUnitVectors(ctx.Z, ctx._b.copy(d).negate()); ctx._m.compose(ctx._a.copy(d).multiplyScalar(97), ctx._q, ctx._s.set(10, 10, 6.5)); t2.setMatrixAt(k, ctx._m);
      for (let j = 0; j < 3; j++) { const o = new T.Vector3((R() - 0.5) * 9, (R() - 0.5) * 9, 0).applyQuaternion(ctx._q); lbP.push(d.clone().multiplyScalar(92).add(o)); } });
    // секреция: телца от тип II по повърхността (сферична интерполация), брой ∝ surf
    const NS = low ? 18 : 30, sec = mInst(ctx, new T.SphereGeometry(1.7, 10, 8), lbM, NS, big.q), ss = new Float32Array(NS), sa = [], sb = [];
    for (let k = 0; k < NS; k++) { ss[k] = R(); sa.push(dirs[k % dirs.length]); const v = new T.Vector3(R() - 0.5, R() - 0.5, -R() - 0.2).normalize(); sb.push(v); }
    let rS = SP(100), cS = SP(0);
    return { g, vh: 330,
      upd(ctx, S, dt) {
        const surf = clamp(num(S.surf, 100), 0, 100) / 100, col = clamp(num(S.collapse, 0), 0, 1), rA = num(S.rAlv, 100), base = 100 * (1 - 0.35 * col), qv = rA / Math.max(1, base);
        const R0 = spr(rS, base * (1 + 4 * (qv - 1)), 5, dt), k = R0 / 100, cc = spr(cS, col, 2, dt);
        big.q.scale.setScalar(k); big.fM.opacity = 0.08 + 0.42 * surf;
        nb.forEach((n, j) => { const sN = (1 - 0.72 * cc * (j === 2 ? 0.8 : 1)) * (1 + 3 * (qv - 1)); n.q.scale.setScalar(sN); const l = n.q.position.length() || 1, want = 100 * k + (58 * sN + wall * sN) + 6; n.q.position.multiplyScalar(want / l);
          n.oM.userData.U.uCr.value = 0.3 * cc; n.iM.userData.U.uCr.value = 0.3 * cc; n.fM.userData.U.uCr.value = 0.3 * cc; n.fM.opacity = 0.08 + 0.42 * surf; });
        for (let j = 0; j < NL; j++) { const on = (j % 3) < Math.round(3 * surf); ctx._m.compose(on ? lbP[j] : ctx._a.set(0, 0, 9e3), ctx._q.identity(), ctx._s.setScalar(on ? 1.8 + (j % 2) * 0.6 : 0.001)); lbm.setMatrixAt(j, ctx._m); }
        lbm.count = NL; lbm.instanceMatrix.needsUpdate = true;
        const n = Math.round(NS * surf), p = ctx._a;
        for (let j = 0; j < n; j++) { ss[j] += dt * 0.12; if (ss[j] > 1) ss[j] -= 1; const s = ss[j]; p.copy(sa[j]).lerp(sb[j], sm(s)).normalize().multiplyScalar(96); ctx._m.compose(p, ctx._q.identity(), ctx._s.setScalar(sm(Math.min(s, 1 - s) * 6))); sec.setMatrixAt(j, ctx._m); }
        sec.count = n; sec.instanceMatrix.needsUpdate = true;
      },
      lab(ctx, S) {
        const k = rS.x / 100;
        mLab(ctx, TT(TX.mT1), c, -40 * k, 70 * k, -60 * k); mLab(ctx, TT(TX.mT2), big.q, dirs[0].x * 92, dirs[0].y * 92, dirs[0].z * 92);
        mLab(ctx, TT(TX.mSurf), c, 30 * k, -40 * k, -50 * k);
        mLab(ctx, "P = 2T/r = " + fx(num(S.Plap, 2.4), 1) + " cmH₂O", c, 0, -130 * k, 0); mLab(ctx, "T " + fx(num(S.Tsurf, 12), 0) + " mN/m · r " + fx(num(S.rAlv, 100), 0) + " µm", c, 0, 125 * k, 0);
        if (cS.x > 0.3) { const q = nb[0].q.position; mLab(ctx, TT(TX.mCol), c, q.x, q.y + 30, 0); }
      }
    };
  }

  // ---------- 5 · Бронхиола: напречен срез (слуз, епител, lamina propria, гладка мускулатура, адвентиция, паренхим) ----------
  function annMesh(T, mat, nt, Ln) {   // пръстен по z: преден срез (z = 0), вътрешна и външна стена до z = −Ln
    const n = nt + 1, P = new Float32Array(n * 6 * 3), N = new Float32Array(n * 6 * 3), idx = [];
    for (let i = 0; i < nt; i++) { const a = 2 * i, b = 2 * (i + 1), o1 = 2 * n, o2 = 4 * n;
      idx.push(a, a + 1, b, a + 1, b + 1, b);                                   // срез: нормала +z
      idx.push(o1 + a, o1 + b, o1 + a + 1, o1 + b, o1 + b + 1, o1 + a + 1);     // вътрешна стена: към оста
      idx.push(o2 + a, o2 + a + 1, o2 + b, o2 + b, o2 + a + 1, o2 + b + 1); }   // външна стена
    const g = new T.BufferGeometry(); g.setAttribute("position", new T.BufferAttribute(P, 3)); g.setAttribute("normal", new T.BufferAttribute(N, 3)); g.setIndex(idx);
    const mesh = new T.Mesh(g, mat);
    mesh.set = (rin, rout) => {
      for (let i = 0; i <= nt; i++) { const t = i / nt * 6.283, ct = Math.cos(t), st = Math.sin(t), ri = rin(t), ro = rout(t), k = 2 * i;
        const W = (o, x, y, z, nx, ny, nz) => { P[3 * o] = x; P[3 * o + 1] = y; P[3 * o + 2] = z; N[3 * o] = nx; N[3 * o + 1] = ny; N[3 * o + 2] = nz; };
        W(k, ri * ct, ri * st, 0, 0, 0, 1); W(k + 1, ro * ct, ro * st, 0, 0, 0, 1);
        W(2 * n + k, ri * ct, ri * st, 0, -ct, -st, 0); W(2 * n + k + 1, ri * ct, ri * st, -Ln, -ct, -st, 0);
        W(4 * n + k, ro * ct, ro * st, 0, ct, st, 0); W(4 * n + k + 1, ro * ct, ro * st, -Ln, ct, st, 0); }
      g.attributes.position.needsUpdate = true; g.attributes.normal.needsUpdate = true; g.computeBoundingSphere();
    };
    return mesh;
  }
  function mBronch(ctx) {
    const T = ctx.T, g = new T.Group(), low = ctx.low, R = RNG(55), c = new T.Group(); g.add(c); c.rotation.set(-0.35, 0.5, 0);
    mBack(ctx, g, "#3a1d22", 3000);
    const nt = low ? 96 : 160, Ln = 300;
    const mk = (hex, o) => { const m = annMesh(T, mMat(ctx, hex, Object.assign({ side: T.DoubleSide }, o)), nt, Ln); c.add(m); return m; };
    const muc = mk(C.mucus, { tr: 1, op: 0.78, ro: 0.12, sss: 0.3, ns: 0.03, na: 0.2, bump: 0.1, cc: 0.9, env: 1 }), epi = mk(C.epi, { pat: 1, ps: 0.09, c2: C.nuc, k: 0.55, ns: 0.05, bump: 0.25 }),
      lp = mk(C.conn, { pat: 4, ps: 0.05, ns: 0.03, bump: 0.2 }), smc = mk(C.smc, { pat: 4, ps: 0.16, ns: 0.03, bump: 0.3, cc: 0.25 }), adv = mk(C.conn, { ns: 0.03, na: 0.3, bump: 0.25 }),
      par = mk(C.tis, { pat: 2, ps: 0.018, c2: C.tisD, ns: 0.02, bump: 0.15, cc: 0.2 });
    muc.renderOrder = 3;
    // въздух в лумена: по оста z (вдишване — навътре, към алвеолите)
    const NF = low ? 30 : 46, F = { N: NF, a: new Float32Array(NF * 3), b: new Float32Array(NF * 3), s: new Float32Array(NF), len: new Float32Array(NF), r: new Float32Array(NF), t: new Float32Array(NF) };
    for (let k = 0; k < NF; k++) { F.r[k] = Math.sqrt(R()); F.t[k] = R() * 6.283; F.s[k] = R(); F.len[k] = Ln + 120; }
    const im = mInst(ctx, airGeo(T, 6), airMat(ctx), NF, c); im.renderOrder = 4;
    let last = -1, rS = SP(1);
    const setR = rAw => {
      const cn = clamp((1 - rAw) / 0.35, 0, 1), f = t => 1 + 0.1 * cn * Math.cos(10 * t), f2 = t => 1 + 0.03 * cn * Math.cos(10 * t);
      const rl = t => 150 * rAw * f(t), rm = t => rl(t) + (4 + 22 * cn) * (0.8 + 0.4 * (0.5 + 0.5 * Math.cos(10 * t + 3.1))), re = t => rm(t) + 28 * f(t) / f(0) * 0.9 + 3, rp = t => re(t) + 14 * f2(t), rs = t => rp(t) + 16 * (1 + 0.9 * cn) * f2(t), ra = t => rs(t) + 30;
      muc.set(rl, rm); epi.set(rm, re); lp.set(re, rp); smc.set(rp, rs); adv.set(rs, ra); par.set(ra, t => 470 / Math.max(Math.abs(Math.cos(t)), Math.abs(Math.sin(t))));
      smc.material.userData.U.uTa.value = 0.25 * cn; F.rl = 150 * rAw * 0.82;
      for (let k = 0; k < NF; k++) { const r = F.r[k] * F.rl, x = r * Math.cos(F.t[k]), y = r * Math.sin(F.t[k]); F.a.set([x, y, 80], 3 * k); F.b.set([x, y, -Ln - 40], 3 * k); }
    };
    return { g, vh: 600,
      upd(ctx, S, dt, Vr, flow) {
        const rAw = spr(rS, clamp(num(S.rAw, 1), 0.4, 1.2), 3, dt); if (Math.abs(rAw - last) > 0.002) { last = rAw; setR(rAw); }
        segFlow(ctx, im, F, flow, dt, 300 * clamp(Math.abs(flow) / 0.4, 0.2, 2) / (rAw * rAw), 1);   // скорост ∝ поток / площ
      },
      lab(ctx, S) {
        const r = rS.x * 150;
        mLab(ctx, TT(TX.mLum) + " " + fx(100 * num(S.rAw, 1), 0) + " %", c, 0, 0, 10); mLab(ctx, TT(TX.mMuc), c, -r * 0.92, -r * 0.2, 4);
        mLab(ctx, TT(TX.mEpi), c, r * 0.6, r * 0.95, 4); mLab(ctx, TT(TX.mSmc), c, r + 70, -r - 20, 4); mLab(ctx, TT(TX.mTis), c, -330, 330, 4);
      }
    };
  }

  // ---------- 6 · Динамична компресия: малък бронх, срязан надлъжно; след точката на равно налягане се сплесква ----------
  function mComp(ctx) {
    const T = ctx.T, g = new T.Group(), low = ctx.low, R = RNG(66), c = new T.Group(); g.add(c); c.rotation.set(0.36, -0.38, 0);
    mBack(ctx, g, "#3a1d22", 1800);
    const X0 = -420, X1 = 420, nx = low ? 56 : 90, nt = low ? 20 : 30, r0 = 70, w = 18, row = 2 * (nt + 1) + 4, n = (nx + 1) * row;
    // една геометрия: външна стена (група 0), вътрешна лигавица с цвят на налягането (група 1), срез на стената z = 0 (група 2)
    const P = new Float32Array(n * 3), N = new Float32Array(n * 3), Cc = new Float32Array(n * 3).fill(1), i0 = [], i1 = [], i2 = [];
    for (let i = 0; i < nx; i++) { const A = i * row, B = A + row;
      for (let j = 0; j < nt; j++) { const a = A + j, b = B + j; i0.push(a, a + 1, b, b, a + 1, b + 1); const ai = a + nt + 1, bi = b + nt + 1; i1.push(ai, bi, ai + 1, bi, bi + 1, ai + 1); }
      const s0 = A + 2 * (nt + 1), t0 = B + 2 * (nt + 1); i2.push(s0, t0, s0 + 1, s0 + 1, t0, t0 + 1); i2.push(s0 + 2, s0 + 3, t0 + 2, s0 + 3, t0 + 3, t0 + 2); }
    const gg = new T.BufferGeometry(); gg.setAttribute("position", new T.BufferAttribute(P, 3)); gg.setAttribute("normal", new T.BufferAttribute(N, 3)); gg.setAttribute("color", new T.BufferAttribute(Cc, 3));
    gg.setIndex(i0.concat(i1, i2)); gg.addGroup(0, i0.length, 0); gg.addGroup(i0.length, i1.length, 1); gg.addGroup(i0.length + i1.length, i2.length, 0);
    const wOut = mMat(ctx, C.bron, { pat: 4, ps: 0.05, ns: 0.03, na: 0.25, bump: 0.25, cc: 0.3, side: T.DoubleSide }), wIn = mMat(ctx, C.epi, { pat: 1, ps: 0.07, c2: C.nuc, k: 0.45, ns: 0.04, bump: 0.2, cc: 0.4, side: T.DoubleSide });
    wIn.vertexColors = true;
    const wall = new T.Mesh(gg, [wOut, wIn]); c.add(wall);
    const cA = lin(T, C.pHi), cB = lin(T, C.pLo), base = lin(T, C.epi);
    const W3 = (o, x, y, z, nx2, ny, nz) => { P[3 * o] = x; P[3 * o + 1] = y; P[3 * o + 2] = z; N[3 * o] = nx2; N[3 * o + 1] = ny; N[3 * o + 2] = nz; };
    // паренхим отзад (алвеоларна пяна)
    const bed = new T.Mesh(rbox(T, 1100, 700, 240, 30, 10, 6, 4), mMat(ctx, C.tis, { pat: 2, ps: 0.022, c2: C.tisD, ns: 0.02, bump: 0.15, cc: 0.2 })); bed.position.set(0, -20, -r0 - w - 140); c.add(bed);
    // точка на равно налягане: пръстен; стрелки Ppl отвън (горе и долу)
    const eppM = mMat(ctx, C.ppl, { ro: 0.4, sss: 0.2, na: 0.05, bump: 0, cc: 0.4 }), epp = new T.Mesh(new T.TorusGeometry(1, 0.045, 10, 48, Math.PI), eppM); c.add(epp);
    const ar = []; [-240, -60, 120, 300].forEach(x => { [1, -1].forEach(s => { const a = mArrow(ctx, C.ppl, c); a.position.set(x, s * (r0 + w + 95), 0); if (s > 0) a.rotation.z = Math.PI; ar.push(a); }); });
    const NF = low ? 30 : 46, ps = new Float32Array(NF), pr = new Float32Array(NF), pt = new Float32Array(NF); for (let k = 0; k < NF; k++) { ps[k] = R(); pr[k] = Math.sqrt(R()) * 0.75; pt[k] = Math.PI + R() * Math.PI; }
    const im = mInst(ctx, airGeo(T, 5), airMat(ctx), NF, c);
    let xE = 0, cm = 0, ef = SP(0);
    const cf = x => cm * sm((x - xE) / 120);
    const setGeo = e => {
      for (let i = 0; i <= nx; i++) { const x = X0 + (X1 - X0) * i / nx, cc = cf(x), A = i * row;
        const q = clamp(e > 0.05 ? 0.45 * sm((x - X0) / (xE - X0 + 1)) + 0.55 * sm((x - xE) / 160) : (x - X0) / (X1 - X0), 0, 1), tr = (cA.r + (cB.r - cA.r) * q) / base.r, tg = (cA.g + (cB.g - cA.g) * q) / base.g, tb = (cA.b + (cB.b - cA.b) * q) / base.b, kk = 0.22 + 0.25 * e;
        for (let L2 = 0; L2 < 2; L2++) { const rr = L2 ? r0 : r0 + w, ry = rr * (1 - cc * (L2 ? 1 : 0.8)), rz = rr * (1 - 0.3 * cc), sgn = L2 ? -1 : 1;
          for (let j = 0; j <= nt; j++) { const t = Math.PI + j / nt * Math.PI, ct = Math.cos(t), st = Math.sin(t), o = A + L2 * (nt + 1) + j, nyy = ct / Math.max(1, ry), nzz = st / Math.max(1, rz), l = Math.hypot(nyy, nzz) || 1;
            W3(o, x, ry * ct, rz * st, 0, sgn * nyy / l, sgn * nzz / l); if (L2) { Cc[3 * o] = 1 + (tr - 1) * kk; Cc[3 * o + 1] = 1 + (tg - 1) * kk; Cc[3 * o + 2] = 1 + (tb - 1) * kk; } } }
        const s0 = A + 2 * (nt + 1), ro = r0 + w, ryo = ro * (1 - cc * 0.8), ryi = r0 * (1 - cc);
        W3(s0, x, -ryo, 0, 0, 0, 1); W3(s0 + 1, x, -ryi, 0, 0, 0, 1); W3(s0 + 2, x, ryo, 0, 0, 0, 1); W3(s0 + 3, x, ryi, 0, 0, 0, 1); }
      gg.attributes.position.needsUpdate = true; gg.attributes.normal.needsUpdate = true; gg.attributes.color.needsUpdate = true; if (!gg.boundingSphere) gg.computeBoundingSphere();
    };
    return { g, vh: 400,
      upd(ctx, S, dt) {
        const m = ctx.man, e = spr(ef, m.eff || 0, 6, dt), TLC = num(S.TLC, 5.8), RV = num(S.RV, 1.2), rAw = clamp(num(S.rAw, 1), 0.4, 1.2), cn = clamp((1 - rAw) / 0.35, 0, 1);
        const vf = clamp(((m.Va || TLC) - RV) / Math.max(0.5, TLC - RV), 0, 1);
        xE = 260 - 420 * (1 - vf) * 0.8 - 160 * cn; cm = e * (0.38 + 0.32 * cn);   // ТРН се мести към периферията с намаляване на обема
        setGeo(e);
        epp.position.x = xE; epp.rotation.set(0, Math.PI / 2, -Math.PI / 2); epp.scale.setScalar((r0 + w) * (1 - 0.2 * cm) + 8); epp.visible = e > 0.05;
        ar.forEach(a => a.setLen(e > 0.05 ? 26 + 45 * e : 0, 3.2));
        // частици: издишване → към устата (+x); скорост ∝ поток / площ на сечението
        const fl = Math.max(0, -(m.flow || 0)), nn = Math.round(NF * clamp(fl / 1.5, 0, 1));
        ctx._q.setFromUnitVectors(ctx.Z, ctx._b.set(1, 0, 0));
        for (let k = 0; k < nn; k++) { const xa = X0 + ps[k] * (X1 - X0), a = 1 - cf(xa); ps[k] += dt * clamp(fl, 0, 6) * 60 / (X1 - X0) / Math.max(0.3, a); if (ps[k] > 1) ps[k] -= 1;
          const x = X0 + ps[k] * (X1 - X0), cc = cf(x), y = pr[k] * r0 * 0.9 * Math.cos(pt[k]) * (1 - cc), z = pr[k] * r0 * 0.9 * Math.sin(pt[k]) * (1 - 0.3 * cc);
          ctx._m.compose(ctx._a.set(x, y, z), ctx._q, ctx._s.setScalar(sm(Math.min(ps[k], 1 - ps[k]) * 10))); im.setMatrixAt(k, ctx._m); }
        im.count = nn; im.instanceMatrix.needsUpdate = true; im.material.color.copy(ctx.cAirOut);
      },
      lab(ctx) {
        mLab(ctx, TT(TX.mAlvS), c, X0 + 90, r0 + w + 40, 0); mLab(ctx, TT(TX.mMouth), c, X1 - 90, r0 + w + 40, 0);
        if (ef.x > 0.05) { mLab(ctx, TT(TX.mEPP), c, xE, -(r0 + w + 30), 0); mLab(ctx, "Ppl > 0", c, -150, r0 + w + 150, 0); }
        mLab(ctx, TT(TX.mTis), c, 0, -300, -r0 - w - 20);
      }
    };
  }
  const MB = [c => mPleura(c, false), c => mSac(c, 2), c => mSac(c, 3), mAlv, mBronch, mComp, c => mPleura(c, true)];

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
    },
    _ctx: null,
    _def: (ctx, p, side, out, colK) => defCPU(ctx, p, side, out, colK),   // за проверки (деформацията на процесора)
    _mapR: (A, u, v) => mapR(A, u, v)
  };
  if (typeof window.__lmHook === "function") { try { window.__lmHook(); } catch (e) { console.error(e); } }   // моделът е зареден преди 3D
})();
