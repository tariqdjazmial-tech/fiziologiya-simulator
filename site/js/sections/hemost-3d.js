/* ===== hemost: 3D — хемостаза и коагулационна каскада. САМО рендерира getState(); не смята физиология. =====
   Един 3D прозорец, плавен зуум „макро → микро → нано → микро → общ план“; всяко ниво е в свой мащаб:
     предмишница (1 ед. = 1 m × 3; подмрежа на MakeHuman CC0, m/patient.txt — без тяло и стол): порезна рана на лявата предмишница; капки ∝ скоростта на
       кървене (Δloss/Δt на модела), локва ∝ loss, струпей ∝ clotStr
     → артериола в надлъжен разрез с прорез в стената (1 ед. = 5 µm; ⌀ 30 µm в покой): ендотел, медия (2 реда гладкомускулни клетки),
       адвентиция, колагенови снопове на дермата; TF в среза; лумен ∝ (1 − 0,55·spasm), площта на медията е постоянна; еритроцит m/cell_rbc
       (_Bonehead14, CC BY 4.0) — изтичат ∝ кървенето; тапа ∝ plugPct; фибрин ∝ fibPct; хванати еритроцити ∝ clotStr
     → тромбоцити върху колаген (1 ед. = 1 µm): покой — гладък диск ⌀3 × 1 µm; активиран — сфера ⌀2 µm с филоподии, при адхезия —
       ламелиподия (морф във върховия шейдър ∝ активиране); vWF–GPIb, GPIIb/IIIa мостове, ADP/TXA₂
     → мембрани (1 ед. = 2 nm): клетка с TF (TF·VIIa, Xa, IXa, TFPI) и активиран тромбоцит с PS и Ca²⁺ (теназа IXa·VIIIa,
       протромбиназа Xa·Va — процедурни домени Gla/EGF/протеаза); тромбин PDB 1PPB
     → фибриноген PDB 3GHG (вериги Aα, Bβ, γ; 45 nm, D–E–D; 1 ед. = 5 nm): тромбинът отцепва фибринопептиди → мономерът ляга с
       полуприпокриване D:E (22,5 nm) в двунишкова протофибрила с усукване; XIIIa γ–γ връзки ∝ X13Pct
     → фибринова мрежа (1 ед. = 1 µm): влакна ⌀0,16–0,32 µm с усукване и ивичестост 22,5 nm (вижда се при близък план); плътност ∝ fibPct,
       възли ∝ X13Pct, хванати еритроцити и ретракция ∝ clotStr
     → общ план: съсирекът в артериолата; плазмин ∝ plsPct реже фибрина, D-димери ∝ ddimer (символно уголемени).
   SEC3D.hemost.mount(wrap, getState) → stop. */
(function () {
  "use strict";
  const ID = "hemost";
  const EN = {}, L = (bg, en) => { if (en) { EN[bg] = en; (window.__EN = window.__EN || {})[bg] = en; } return bg; };
  const TT = s => (typeof window.T === "function" ? window.T(s) : s);
  const isEN = () => window.PHYS_LANG === "en";
  const fx = (x, d) => { const s = (isFinite(x) ? +x : 0).toFixed(d); return isEN() ? s : s.replace(".", ","); };
  const LOW = () => (typeof LOWGPU !== "undefined" && !!LOWGPU) || (typeof navigator !== "undefined" && navigator.maxTouchPoints > 1);
  const isReal = () => !(typeof MK !== "undefined" && MK.real === false);
  const clamp = (x, a, b) => (x < a ? a : x > b ? b : x);
  const sstep = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
  const fr = x => x - Math.floor(x);
  const lin = (T, h) => new T.Color(h).convertSRGBToLinear();
  const RNG = seed => { let s = seed >>> 0; return () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296); };
  const hash = k => fr(Math.sin(k * 12.9898 + 4.1) * 43758.5453);
  const TAU = Math.PI * 2;
  const narrow = () => typeof matchMedia === "function" && matchMedia("(max-width:700px)").matches;

  // ---------- цветове (без зелено, жълто, златисто, кремаво) ----------
  const COL = {
    blood: 0x8e1b22, scab: 0x4a1016, skin: 0xa9725d, endo: 0xc0705a, smc: 0xa1574a, adv: 0x94605a, nuc: 0x5e3442, col: 0xa8969c, sub: 0x86737a,
    tf: 0xe8590c, et: 0xe64980, rbc: 0x8a1a20, plt: 0xb197fc, vwf: 0x868e96, gp: 0x9c36b5, fib: 0xc9b2bd, node: 0xa67cc0, ca: 0x74c0fc,
    enz: 0x7950f2, cof: 0x3b5bdb, thr: 0xC8102E, tfpi: 0x9c36b5, ps: 0xb197fc, head: [0xf0a39b, 0xf3b6ad, 0xe58f88], tail: 0xc48e8c,
    pls: 0x1c7ed6, dd: 0x868e96, fp: 0x868e96
  };
  const FBC = [0xc9b2bd, 0xbba3b0, 0xd3c0c8];   // Aα, Bβ, γ — оттенъци на фибрина
  const hx = c => "#" + c.toString(16).padStart(6, "0");

  // ---------- текстове ----------
  const TX = {
    title: L("Хемостаза: от раната до фибриновата мрежа", "Haemostasis: from the wound to the fibrin mesh"),
    intro: L("Зуум от рана на предмишницата до молекулите и обратно: артериола в разрез → тромбоцити върху колаген → мембрани с теназа и протромбиназа → фибриноген → фибринова мрежа → фибринолиза. Модели: тяло MakeHuman (CC0); еритроцит „Red Blood Cells“ (_Bonehead14, CC BY 4.0); тромбин PDB 1PPB, фибриноген 3GHG, TF·VIIa 1DAN, протромбиназа Va·Xa 7TPQ; теназата е съставена от VIII (2R7E) и IXa (1PFX) по подобие на протромбиназата (RCSB PDB, обществено достояние). Тромбоцитите, съдът и мембраните са процедурни; плазминът и D-димерите в общия план са символно уголемени.",
      "A zoom from a forearm wound to the molecules and back: sectioned arteriole → platelets on collagen → membranes with tenase and prothrombinase → fibrinogen → fibrin mesh → fibrinolysis. Models: MakeHuman body (CC0); red cell “Red Blood Cells” (_Bonehead14, CC BY 4.0); thrombin PDB 1PPB, fibrinogen 3GHG, TF·VIIa 1DAN, prothrombinase Va·Xa 7TPQ; tenase is assembled from VIII (2R7E) and IXa (1PFX) by analogy with prothrombinase (RCSB PDB, public domain). Platelets, the vessel and membranes are procedural; plasmin and D-dimers in the overview are symbolically enlarged."),
    introS: L("Опростен изглед: същите нива със схематични белтъци (без PDB) и процедурни еритроцити.", "Simplified view: the same levels with schematic proteins (no PDB) and procedural red cells."),
    load: L("Зареждане на модела…", "Loading the model…")
  };
  const SD = [
    ["Нараняване на съда", "Vessel injury", "Рана", "Wound", "0 s", "0 s", "Срязан малък съд: кръвта изтича (<b>загубата</b> зависи от запушването). Оголват се <b>колаген</b> и <b>тъканен фактор (TF)</b> — пусковият сигнал.", "A small vessel is cut: blood escapes (<b>loss</b> depends on sealing). <b>Collagen</b> and <b>tissue factor (TF)</b> are exposed — the trigger."],
    ["Съдов спазъм: ендотелин и TXA₂", "Vascular spasm: endothelin and TXA₂", "Спазъм", "Spasm", "спазъм", "spasm", "За секунди съдът се свива: <b>миогенен рефлекс</b>, <b>ендотелин</b> и <b>тромбоксан A₂</b>. Стеснението пести кръв и сближава стените за тапата.", "Within seconds the vessel narrows: a <b>myogenic reflex</b>, <b>endothelin</b> and <b>thromboxane A₂</b>. Narrowing saves blood and aids the plug."],
    ["Тромбоцитна тапа", "Platelet plug", "Тапа", "Plug", "тромбоцити", "platelets", "Тромбоцитите полепват по колагена (<b>vWF–GPIb</b>, адхезия), активират се и секретират <b>ADP, TXA₂</b>, после се свързват чрез <b>GPIIb/IIIa–фибриноген</b> (агрегация).", "Platelets stick to collagen (<b>vWF–GPIb</b>, adhesion), activate and secrete <b>ADP, TXA₂</b>, then bind via <b>GPIIb/IIIa–fibrinogen</b> (aggregation)."],
    ["Иницииране: TF–VIIa → Xa → малко тромбин", "Initiation: TF–VIIa → Xa → a little thrombin", "Иницииране", "Initiation", "TF·VIIa", "TF·VIIa", "На клетката с тъканен фактор <b>TF–VIIa</b> активира <b>X → Xa</b> (и IX → IXa) и прави <b>малко тромбин</b>. <b>TFPI</b> бързо гаси старта — но искрата е дадена.", "On the tissue-factor cell, <b>TF–VIIa</b> activates <b>X → Xa</b> (and IX → IXa) and makes <b>a little thrombin</b>. <b>TFPI</b> soon quenches the start — but the spark is lit."],
    ["Усилване и изблик на тромбин", "Amplification and thrombin burst", "Изблик", "Burst", "~350 nM", "~350 nM", "Малкият тромбин активира <b>V, VIII, XI</b> и тромбоцитите. На <b>PS-мембраната</b> с <b>Ca²⁺</b> теназа и протромбиназа дават <b>тромбинов изблик</b> (~350 nM) — праг.", "The little thrombin activates <b>V, VIII, XI</b> and platelets. On the <b>PS membrane</b> with <b>Ca²⁺</b>, tenase and prothrombinase give a <b>thrombin burst</b> (~350 nM) — a threshold."],
    ["Фибринова мрежа и ретракция", "Fibrin mesh and retraction", "Фибрин", "Fibrin", "фибрин", "fibrin", "Тромбинът реже <b>фибриноген → фибрин</b>; <b>XIIIa</b> го омрежва здраво. Хващат се <b>еритроцити</b> (червен тромб); тромбоцитите дърпат нишките — <b>ретракция</b>.", "Thrombin cleaves <b>fibrinogen → fibrin</b>; <b>XIIIa</b> cross-links it firmly. <b>Red cells</b> are trapped (red thrombus); platelets pull the strands — <b>retraction</b>."],
    ["Фибринолиза и естествени спирачки", "Fibrinolysis and the natural brakes", "Фибринолиза", "Fibrinolysis", "tPA → плазмин", "tPA → plasmin", "<b>tPA</b> прави <b>плазмин</b>, който реже фибрина до <b>D-димери</b> — съсирекът се разтваря. Спирачки: <b>антитромбин (+хепарин)</b>, <b>протеин C/S</b>, <b>TFPI</b>.", "<b>tPA</b> makes <b>plasmin</b>, which cuts fibrin to <b>D-dimers</b> — the clot dissolves. Brakes: <b>antithrombin (+heparin)</b>, <b>protein C/S</b>, <b>TFPI</b>."]
  ];
  const STG = SD.map((a, i) => { const n = i + 1; L(a[0], a[1]); L(a[2], a[3]); L(a[4], a[5]); L(a[6], a[7]);
    EN["#. " + a[0]] = "#. " + a[1]; EN[n + ". " + a[0]] = n + ". " + a[1]; EN[n + ". " + a[2]] = n + ". " + a[3]; EN["<span>" + n + "</span>" + a[2]] = "<span>" + n + "</span>" + a[3];
    return { t: a[0], short: a[2], badge: a[4], d: a[6], dm: i === 5 ? 1.5 : 1 }; });
  const LVL = ["body", "art", "plt", "mem", "mem", "fbg", "art"], U6 = 0.42;   // етап 6: нано (фибриноген) → при u ≥ U6 микро (мрежа)
  const DEPTH = { body: 0, art: 1, plt: 2, fib: 2, mem: 3, fbg: 3 };

  // ---------- легенда по етап (3–7 реда = цветовете в кадъра) ----------
  const LR = {
    blood: [hx(COL.blood), L("кръв (изтича)", "blood (escaping)")], scab: [hx(COL.scab), L("съсирек в раната", "clot in the wound"), "box"], skin: [hx(COL.skin), L("кожа", "skin"), "box"],
    endo: [hx(COL.endo), L("ендотел", "endothelium"), "box"], smc: [hx(COL.smc), L("гладък мускул", "smooth muscle"), "box"], col: [hx(COL.col), L("колаген", "collagen"), "box"],
    tf: [hx(COL.tf), L("тъканен фактор", "tissue factor"), "box"], et: [hx(COL.et), L("ендотелин, TXA₂", "endothelin, TXA₂")], rbc: [hx(COL.rbc), L("еритроцити", "red cells")],
    plt: [hx(COL.plt), L("тромбоцити", "platelets"), "box"], vwf: [hx(COL.vwf), "vWF / GPIb", "box"], gp: [hx(COL.gp), "GPIIb/IIIa", "box"], adp: [hx(COL.et), "ADP, TXA₂"],
    lip: [hx(COL.head[0]), L("мембрана (липиди)", "membrane (lipids)"), "box"], ps: [hx(COL.ps), L("PS (фосфатидилсерин)", "PS (phosphatidylserine)"), "box"], ca: [hx(COL.ca), "Ca²⁺"],
    tfv: [hx(COL.tf), L("тъканен фактор (TF)", "tissue factor (TF)"), "box"], enz: [hx(COL.enz), L("ензими VIIa, Xa, IXa", "enzymes VIIa, Xa, IXa"), "box"], ten: [hx(COL.enz), L("ензими IXa, Xa", "enzymes IXa, Xa"), "box"],
    cof: [hx(COL.cof), L("кофактори VIIIa, Va", "cofactors VIIIa, Va"), "box"],
    thr: [hx(COL.thr), L("тромбин (PDB 1PPB)", "thrombin (PDB 1PPB)"), "box"], tfpi: [hx(COL.tfpi), "TFPI", "box"],
    fbg: [hx(COL.fib), L("фибриноген → фибрин (PDB 3GHG)", "fibrinogen → fibrin (PDB 3GHG)"), "box"], fp: [hx(COL.fp), L("фибринопептиди A, B", "fibrinopeptides A, B")],
    xl: [hx(COL.node), L("XIIIa омрежване", "XIIIa cross-links"), "box"], fib: [hx(COL.fib), L("фибрин", "fibrin"), "box"], clot: [hx(COL.fib), L("фибринов съсирек", "fibrin clot"), "box"],
    pls: [hx(COL.pls), L("tPA / плазмин", "tPA / plasmin")], dd: [hx(COL.dd), L("D-димери", "D-dimers")], wall: [hx(COL.endo), L("съдова стена", "vessel wall"), "box"]
  };
  Object.keys(LR).forEach(k => { const [c, l, sh] = LR[k], i = `<i class="${sh || "dot"}" style="background:${c}"></i>`; if (EN[l]) EN[i + l] = i + EN[l]; });
  const LEGS = [["blood", "scab", "skin"], ["endo", "smc", "col", "tf", "et", "rbc", "plt"], ["plt", "vwf", "gp", "adp", "col"], ["lip", "tfv", "enz", "tfpi", "thr", "ca"],
    ["ps", "lip", "ca", "cof", "ten", "thr"], ["fbg", "thr", "fp", "xl"], ["clot", "rbc", "plt", "pls", "dd", "wall"]];
  const LEG6B = ["fib", "xl", "rbc", "plt"];
  const legRows = (i, key) => (key === "fib" ? LEG6B : LEGS[i]).map(k => LR[k]);
  const LB = {
    wound: L("рана", "wound"), pool: L("кръвозагуба", "blood loss"), vc: L("вазоконстрикция", "vasoconstriction"), et: L("ендотелин, TXA₂", "endothelin, TXA₂"),
    col: L("колаген", "collagen"), tf: L("тъканен фактор", "tissue factor"), rbc: L("еритроцити", "red cells"), rbc1: L("еритроцит", "red cell"), plt: L("тромбоцит", "platelet"),
    act: L("активиран", "activated"), thr: L("тромбин", "thrombin"), ps: L("PS-мембрана", "PS membrane"), ten: L("теназа", "tenase"), pro: L("протромбиназа", "prothrombinase"),
    fbg: L("фибриноген", "fibrinogen"), mono: L("фибрин мономер", "fibrin monomer"), pf: L("протофибрила", "protofibril"), fpa: L("фибринопептиди", "fibrinopeptides"),
    fib: L("фибрин", "fibrin"), xl: L("XIIIa възли", "XIIIa nodes"), pls: L("плазмин", "plasmin"), dd: L("D-димери", "D-dimers"), clot: L("съсирек", "clot"),
    loss: L("Кръвозагуба", "Blood loss"), mlrel: L("отн. mL", "rel. mL"), bleed: L("Кървене сега", "Bleeding now"), clotS: L("Здравина на съсирека", "Clot strength"),
    ct: L("Време до съсирек", "Time to clot"), noclot: L("няма съсирек", "no clot"), spasm: L("Спазъм", "Spasm"), plug: L("Тромбоцитна тапа", "Platelet plug"),
    pltc: L("Тромбоцити", "Platelets"), min: L("мин", "min"), thrS: L("Тромбин IIa", "Thrombin IIa"), peak: L("Връх на изблика", "Burst peak"),
    fibS: L("Фибрин", "Fibrin"), plsS: L("Плазмин", "Plasmin"), ddS: L("D-димери", "D-dimers"), at: L("Антитромбин", "Antithrombin")
  };

  // ---------- макет (докато моделът липсва): същите имена, норма след нараняване ----------
  const P0 = { tf: 1, plt: 250, pf: 100, vwf: 100, fbg: 3, tpa: 100, hep: 0 };
  function MOCK() {
    const t = ((typeof performance !== "undefined" ? performance.now() : Date.now()) / 1000 * 6) % 300, E = x => 1 - Math.exp(-Math.max(0, x)), w = t / 40;
    const IIa = 357 * w * w * Math.exp(2 * (1 - w)), plug = E(t / 6), fib = 0.95 * sstep(10, 35, t), pls = 0.15 * E(t / 200), cs = 0.35 * plug + 0.65 * fib;
    return { t, IIa, Tpeak: t > 40 ? 357 : IIa, Xa: 4.5 * IIa / 357, IXa: 5 * IIa / 357, fibPct: 100 * fib, fibGL: 3 * fib, plugPct: 100 * plug, spasmPct: 90 * E(t / 4),
      X13Pct: 100 * sstep(15, 60, t), plsPct: 100 * pls, ddimer: 100 * pls, clotStr: 100 * cs, clotTime: cs > 0.5 ? 19 : NaN, loss: 6.6 * E(t / 8),
      PT: 12, INR: 1, aPTT: 30, TT: 16, BT: 2.5, ATact: 100, p: P0 };
  }

  // ---------- общи помощници (без заделяне на памет в кадъра) ----------
  let T_ = null; const _v = [], _q = [], _m = [];
  function tmp(T) { if (T_ === T) return; T_ = T; for (let k = 0; k < 10; k++) { _v[k] = new T.Vector3(); _q[k] = new T.Quaternion(); _m[k] = new T.Matrix4(); }
    _v.e = new T.Euler(); _v.s = new T.Vector3(); _v.y = new T.Vector3(0, 1, 0); _v.X = new T.Vector3(1, 0, 0); _q.i = new T.Quaternion(); }
  function merge(T, list) {
    let n = 0; const col = list.every(g => g.attributes.color);
    const gs = list.map(g => { const q = g.index ? g.toNonIndexed() : g; if (!q.attributes.normal) q.computeVertexNormals(); n += q.attributes.position.count; return q; });
    const P = new Float32Array(n * 3), N = new Float32Array(n * 3), C = col ? new Float32Array(n * 3) : null; let o = 0;
    gs.forEach((q, i) => { P.set(q.attributes.position.array, o * 3); N.set(q.attributes.normal.array, o * 3); if (C) C.set(q.attributes.color.array, o * 3); o += q.attributes.position.count; if (q !== list[i]) q.dispose(); list[i].dispose(); });
    const g = new T.BufferGeometry(); g.setAttribute("position", new T.BufferAttribute(P, 3)); g.setAttribute("normal", new T.BufferAttribute(N, 3)); if (C) g.setAttribute("color", new T.BufferAttribute(C, 3)); return g;
  }
  // неравна „белтъчна“ повърхност (домейн)
  function lumpy(T, r, x, y, z, seed, sx, sy, sz, amp) {
    const lo = LOW(), g = new T.SphereGeometry(1, lo ? 14 : 20, lo ? 10 : 14), p = g.attributes.position, f = 2.3, ph = seed * 1.7, a = amp == null ? 0.1 : amp;
    for (let i = 0; i < p.count; i++) { const X = p.getX(i), Y = p.getY(i), Z = p.getZ(i), d = 1 + a * (Math.sin(X * f + ph) * Math.cos(Y * f * 1.3 - Z * f) + 0.6 * Math.sin(Y * f * 2.3 + Z * f * 1.9 + ph) + 0.4 * Math.cos(X * f * 3.1 - Y * f * 2.7 + Z * f * 3.7 + ph));
      p.setXYZ(i, X * d * r * (sx || 1) + x, Y * d * r * (sy || 1) + y, Z * d * r * (sz || 1) + z); }
    g.computeVertexNormals(); return g;
  }
  function paintGeo(T, g, hex, k) {
    const p = g.attributes.position, n = p.count, c = new Float32Array(n * 3), b = lin(T, hex), s = k || 1;
    for (let i = 0; i < n; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i), f = 0.84 + 0.16 * Math.sin(x * 1.3 * s + y * 0.9 * s) * Math.cos(z * 1.1 * s - y * 0.7 * s); c[3 * i] = b.r * f; c[3 * i + 1] = b.g * f; c[3 * i + 2] = b.b * f; }
    g.setAttribute("color", new T.BufferAttribute(c, 3)); return g;
  }
  // белтък от домейни: [r, x, y, z, sx, sy, sz, hex, seed]
  const prot = (T, parts) => merge(T, parts.map(p => paintGeo(T, lumpy(T, p[0], p[1], p[2], p[3], p[8] || 1, p[4], p[5], p[6], 0.1), p[7], 1.6)));
  function recolor(T, g, hex) {
    const c = g.attributes.color, b = lin(T, hex); if (!c) return paintGeo(T, g, hex, 0.5);
    for (let i = 0; i < c.count; i++) { const l = Math.pow(0.2126 * c.getX(i) + 0.7152 * c.getY(i) + 0.0722 * c.getZ(i), 1 / 2.2), f = 0.72 + 0.5 * l; c.setXYZ(i, b.r * f, b.g * f, b.b * f); }
    c.needsUpdate = true; return g;
  }
  function physMat(T, hex, o, real) {
    o = o || {};
    if (!real) { const r = Object.assign({ color: lin(T, hex), roughness: 0.7, metalness: 0 }, o); ["clearcoat", "clearcoatRoughness", "sheen", "transmission"].forEach(k => delete r[k]); return new T.MeshStandardMaterial(r); }
    return new T.MeshPhysicalMaterial(Object.assign({ color: lin(T, hex), roughness: 0.55, metalness: 0, clearcoat: LOW() ? 0.3 : 0.55, clearcoatRoughness: 0.3, envMapIntensity: 0.8 }, o));
  }
  const molM = (T, real, o) => physMat(T, 0xffffff, Object.assign({ vertexColors: true, roughness: 0.5, clearcoat: real ? 0.35 : 0, clearcoatRoughness: 0.4, envMapIntensity: 0.7 }, o || {}), real);
  // onBeforeCompile с уникален ключ (r128 иначе споделя програмата)
  function obc(m, key, fn) { m.onBeforeCompile = fn; m.customProgramCacheKey = () => key; return m; }
  const F = x => (+x).toFixed(4);
  const v3 = c => `vec3(${F(c.r)},${F(c.g)},${F(c.b)})`;
  const NZ = "float nz=0.55*sin(dot(q,vec3(1.9,1.1,-0.7))+0.8*sin(dot(q,vec3(-0.6,2.3,1.4))))+0.3*sin(dot(q,vec3(1.3,-0.9,2.6))*1.7+0.7)+0.2*sin(dot(q,vec3(-2.1,0.4,1.7))*2.9+1.9);";
  function pool(T, par, geo, mat, max, ro) {
    const m = new T.InstancedMesh(geo, mat, Math.max(1, max)); m.count = 0; m.frustumCulled = false; m.instanceMatrix.setUsage(T.DynamicDrawUsage); if (ro != null) m.renderOrder = ro; par.add(m);
    return { m, k: 0, max: Math.max(1, max) };
  }
  function put(P, pos, s, q) { if (P.k >= P.max || s <= 0.0001) return false; _v.s.set(s, s, s); _m[0].compose(pos, q || _q.i, _v.s); P.m.setMatrixAt(P.k++, _m[0]); return true; }
  function putS(P, pos, sv, q) { if (P.k >= P.max) return false; _m[0].compose(pos, q || _q.i, sv); P.m.setMatrixAt(P.k++, _m[0]); return true; }
  function endP(P) { P.m.count = P.k; P.m.instanceMatrix.needsUpdate = true; if (P.ia) P.ia.needsUpdate = true; P.k = 0; }
  // цилиндър (ос y, дължина 1, радиус 1) между две точки
  function seg(P, a, b, r) { const d = _v[8].subVectors(b, a), l = d.length(); if (l < 1e-5) return; _q[8].setFromUnitVectors(_v.y, d.multiplyScalar(1 / l)); _v[9].addVectors(a, b).multiplyScalar(0.5); _v.s.set(r, l, r); putS(P, _v[9], _v.s, _q[8]); }
  const ld = (ctx, T, url) => (typeof MK !== "undefined" && MK.loadMesh ? MK.loadMesh(T, url).then(g => (ctx.dead ? null : g.clone())) : Promise.reject(new Error("MK")));
  function scaleBar(T, len, label, size) { try { if (window.S1K && S1K.scale) return S1K.scale(T, len, label, { size: size || 0.4, th: len * 0.012 }); } catch (e) { /* без линийка */ } return null; }
  function lvl(ctx, G, key) { const g = new ctx.T.Group(); g.name = "lv_" + key; g.visible = false; G.scene.add(g); ctx.LV[key] = { g }; return g; }
  function rbcGeo(T) { const pr = [], h = r => 0.5 * Math.sqrt(Math.max(0, 1 - r * r)) * (0.207 + 2.003 * r * r - 1.123 * r * r * r * r);
    for (let j = 0; j <= 10; j++) pr.push(new T.Vector2(Math.max(0.001, j / 10), h(j / 10)));
    for (let j = 10; j >= 0; j--) pr.push(new T.Vector2(Math.max(0.001, j / 10), -h(j / 10)));
    const g = new T.LatheGeometry(pr, LOW() ? 14 : 20); g.computeVertexNormals(); return g; }
  const rbcMat = (T, real) => physMat(T, COL.rbc, { roughness: 0.56, clearcoat: real ? 0.22 : 0, clearcoatRoughness: 0.5, envMapIntensity: 0.6 }, real);

  // много тънки нишки в ЕДНА геометрия (едно извикване за чертане): list = [{pts:[Vector3], r, c:яркост, e0, e1 — изтъняване на краищата}]
  function strandGeo(T, list, K, hex) {
    const POS = [], NRM = [], CLR = [], IDX = [], b = lin(T, hex), tg = new T.Vector3(), N = new T.Vector3(), B = new T.Vector3(), pt = new T.Vector3(), q = new T.Quaternion();
    list.forEach(f => { const P = f.pts, n = P.length, v0 = POS.length / 3, c = f.c == null ? 1 : f.c;
      for (let i = 0; i < n; i++) { tg.copy(P[Math.min(n - 1, i + 1)]).sub(P[Math.max(0, i - 1)]).normalize();
        if (i === 0) { N.set(0, 0, 1).cross(tg); if (N.lengthSq() < 1e-4) N.set(1, 0, 0).cross(tg); N.normalize(); } else { q.setFromUnitVectors(pt, tg); N.applyQuaternion(q); N.addScaledVector(tg, -N.dot(tg)).normalize(); }
        pt.copy(tg); B.copy(tg).cross(N); const rr = f.r * (f.e0 && i === 0 ? 0.35 : 1) * (f.e1 && i === n - 1 ? 0.35 : 1);
        for (let j = 0; j < K; j++) { const a = j / K * TAU, ca = Math.cos(a), sa = Math.sin(a), nx = ca * N.x + sa * B.x, ny = ca * N.y + sa * B.y, nz = ca * N.z + sa * B.z;
          POS.push(P[i].x + rr * nx, P[i].y + rr * ny, P[i].z + rr * nz); NRM.push(nx, ny, nz); CLR.push(b.r * c, b.g * c, b.b * c); } }
      for (let i = 0; i < n - 1; i++) for (let j = 0; j < K; j++) { const a = v0 + i * K + j, d = v0 + i * K + (j + 1) % K, e = a + K, h = d + K; IDX.push(a, d, e, d, h, e); } });
    const g = new T.BufferGeometry(); g.setAttribute("position", new T.Float32BufferAttribute(POS, 3)); g.setAttribute("normal", new T.Float32BufferAttribute(NRM, 3)); g.setAttribute("color", new T.Float32BufferAttribute(CLR, 3));
    g.setIndex(POS.length / 3 > 65535 ? new T.BufferAttribute(new Uint32Array(IDX), 1) : new T.BufferAttribute(new Uint16Array(IDX), 1)); return g;
  }
  // колагенов сноп: nf тънки фибрили около обща ос, леко усукани, с гофриране в една равнина (еднакво по фаза за целия сноп);
  // fray = 1/-1 → разнищен край в края/началото (срязан сноп)
  function colBundle(T, out, axis, Rb, nf, M, R, shade, fray) {
    const cu = new T.CatmullRomCurve3(axis, false, "centripetal"), L = cu.getLength(), A = cu.getSpacedPoints(M), up = new T.Vector3(0, 1, 0), t = new T.Vector3(), N = new T.Vector3(), B = new T.Vector3();
    const ph = R() * TAU, wl = 2.4 + 1.4 * R(), amp = 0.14 + 0.1 * R(), tw = (R() < 0.5 ? -1 : 1) * (0.25 + 0.3 * R());
    for (let j = 0; j < nf; j++) { const p0 = j / nf * TAU + R(), rho = Rb * (0.3 + 0.7 * R()), cut = fray ? Math.floor(R() * M * 0.09) : 0, pts = [];
      for (let i = fray < 0 ? cut : 0; i <= (fray > 0 ? M - cut : M); i++) { const u = i / M, s = u * L; t.copy(A[Math.min(M, i + 1)]).sub(A[Math.max(0, i - 1)]).normalize(); N.copy(up).addScaledVector(t, -up.dot(t)).normalize(); B.copy(t).cross(N);
        const a = p0 + tw * s, e = fray > 0 ? Math.max(0, u - 0.8) / 0.2 : fray < 0 ? Math.max(0, 0.2 - u) / 0.2 : 0, ro = rho * (1 + 1.6 * e * e), cr = amp * Math.sin(TAU * s / wl + ph + 0.25 * Math.sin(j * 2.3));
        pts.push(A[i].clone().addScaledVector(N, ro * Math.cos(a) + cr).addScaledVector(B, ro * Math.sin(a))); }
      out.push({ pts, r: 0.07 + 0.05 * R(), c: shade * (0.8 + 0.3 * R()), e0: fray < 0, e1: fray > 0 }); }
    return cu;
  }

  // ---------- материали с шейдъри ----------
  // тромбоцит: морф диск → сфера с филоподии (iA.x = активиране) и ламелиподия при адхезия (iA.y)
  function pltMat(T, real, fade) {
    const m = physMat(T, COL.plt, { roughness: 0.42, clearcoat: real ? 0.5 : 0, clearcoatRoughness: 0.3, envMapIntensity: 0.75, emissive: lin(T, COL.plt), emissiveIntensity: 0.05, transparent: !!fade }, real);
    return obc(m, "hsPlt", sh => {
      sh.vertexShader = sh.vertexShader.replace("#include <common>", "#include <common>\nattribute vec3 aP;attribute vec3 aN;attribute float kd;attribute vec2 iA;varying vec3 vPL;")
        .replace("#include <beginnormal_vertex>", "vec3 objectNormal=normalize(mix(normal,aN,kd>1.5?iA.y:iA.x));if(kd<1.5){objectNormal.y*=1.0+iA.y;objectNormal=normalize(objectNormal);}")
        .replace("#include <begin_vertex>", "vec3 transformed=mix(position,aP,kd>1.5?iA.y:iA.x);if(kd<1.5){transformed.y=mix(transformed.y,transformed.y*0.5-0.18,iA.y);transformed.xz*=1.0+0.2*iA.y;}vPL=transformed;");
      sh.fragmentShader = sh.fragmentShader.replace("#include <common>", "#include <common>\nvarying vec3 vPL;")
        .replace("#include <color_fragment>", `#include <color_fragment>\n{vec3 q=vPL*4.0;${NZ}diffuseColor.rgb*=0.9+0.1*nz;}`);
    });
  }
  function pltGeo(T) {
    const lo = LOW(), P = [], A = [], N = [], AN = [], K = [], I = [], R = RNG(77);
    const V = (p, a, n, an, k) => { P.push(p[0], p[1], p[2]); A.push(a[0], a[1], a[2]); N.push(n[0], n[1], n[2]); AN.push(an[0], an[1], an[2]); K.push(k); };
    const nm = (x, y, z) => { const l = Math.hypot(x, y, z) || 1; return [x / l, y / l, z / l]; };
    const ns = lo ? 20 : 28, nt = lo ? 12 : 18;
    for (let j = 0; j <= nt; j++) { const th = j / nt * Math.PI, st = Math.sin(th), ct = Math.cos(th);
      for (let i = 0; i <= ns; i++) { const ph = i / ns * TAU, dx = st * Math.cos(ph), dy = ct, dz = st * Math.sin(ph);
        const k = 1 + 0.04 * Math.sin(dx * 5.1 + dy * 3.3) * Math.cos(dz * 4.7 - dy * 2.1) + 0.02 * Math.sin(dx * 11 + dz * 9 + dy * 7), k2 = 1 + 1.8 * (k - 1);
        V([1.5 * dx * k, 0.5 * dy * k, 1.5 * dz * k], [dx * k2, dy * k2, dz * k2], nm(dx / 1.5, dy / 0.5, dz / 1.5), [dx, dy, dz], 0); } }
    for (let j = 0; j < nt; j++) for (let i = 0; i < ns; i++) { const a = j * (ns + 1) + i, b = a + ns + 1; I.push(a, a + 1, b, a + 1, b + 1, b); }
    // филоподии: при покой са прибрани в диска
    const NF = lo ? 6 : 8, fs = 5, fl = 4;
    for (let f = 0; f < NF; f++) {
      const dy = (R() * 2 - 1) * 0.55, an = R() * TAU, s = Math.sqrt(1 - dy * dy), d = [s * Math.cos(an), dy, s * Math.sin(an)], Lf = 0.6 + 1.2 * R();
      const u = nm(-d[2], 0, d[0]), w = [d[1] * u[2] - d[2] * u[1], d[2] * u[0] - d[0] * u[2], d[0] * u[1] - d[1] * u[0]], bd = [(R() - 0.5) * 0.5, (R() - 0.5) * 0.3, (R() - 0.5) * 0.5];
      const rs = [1.3 * d[0], 0.38 * d[1], 1.3 * d[2]], b0 = K.length;
      for (let j = 0; j <= fl; j++) { const t = j / fl, rr = 0.085 + (0.035 - 0.085) * t, c = [0, 1, 2].map(m => d[m] * (0.9 + Lf * t) + bd[m] * t * t);
        for (let i = 0; i <= fs; i++) { const q = i / fs * TAU, cq = Math.cos(q), sq = Math.sin(q), n = [u[0] * cq + w[0] * sq, u[1] * cq + w[1] * sq, u[2] * cq + w[2] * sq];
          V([rs[0] + n[0] * 0.01, rs[1] + n[1] * 0.01, rs[2] + n[2] * 0.01], [c[0] + n[0] * rr, c[1] + n[1] * rr, c[2] + n[2] * rr], n, n, 1); } }
      for (let j = 0; j < fl; j++) for (let i = 0; i < fs; i++) { const a = b0 + j * (fs + 1) + i, b = a + fs + 1; I.push(a, a + 1, b, a + 1, b + 1, b); }
    }
    // ламелиподия (тънка набрана „пола“ около основата)
    const nr = 3, nq = lo ? 28 : 40;
    for (let side = 0; side < 2; side++) { const b1 = K.length, yo = side ? -0.035 : 0.035, ny = side ? -1 : 1;
      for (let j = 0; j <= nr; j++) for (let i = 0; i <= nq; i++) { const q = i / nq * TAU, ro = 2.2 * (1 + 0.1 * Math.sin(q * 5 + 1.3) + 0.06 * Math.sin(q * 11)), h = j / nr, r = 0.8 + (ro - 0.8) * h;
        V([0.55 * Math.cos(q), -0.05 + yo, 0.55 * Math.sin(q)], [r * Math.cos(q), -0.64 + yo * (1 - 0.6 * h) + 0.05 * h * h * Math.sin(q * 7), r * Math.sin(q)], [0, ny, 0], [0, ny, 0], 2); }
      for (let j = 0; j < nr; j++) for (let i = 0; i < nq; i++) { const a = b1 + j * (nq + 1) + i, b = a + nq + 1; if (side) I.push(a, b, a + 1, a + 1, b, b + 1); else I.push(a, a + 1, b, a + 1, b + 1, b); } }
    const g = new T.BufferGeometry(); g.setAttribute("position", new T.Float32BufferAttribute(P, 3)); g.setAttribute("normal", new T.Float32BufferAttribute(N, 3));
    g.setAttribute("aP", new T.Float32BufferAttribute(A, 3)); g.setAttribute("aN", new T.Float32BufferAttribute(AN, 3)); g.setAttribute("kd", new T.Float32BufferAttribute(K, 1)); g.setIndex(I); return g;
  }
  function pltPool(ctx, T, par, max, ro, mat) {
    const b = ctx.pltBase, g = new T.BufferGeometry(); Object.keys(b.attributes).forEach(k => g.setAttribute(k, b.attributes[k])); g.setIndex(b.index);
    const ia = new T.InstancedBufferAttribute(new Float32Array(max * 2), 2); ia.setUsage(T.DynamicDrawUsage); g.setAttribute("iA", ia);
    const P = pool(T, par, g, mat || ctx.pltM, max, ro); P.ia = ia; return P;
  }
  function putP(P, pos, s, q, a, sp) { if (P.k >= P.max) return; P.ia.array[2 * P.k] = a; P.ia.array[2 * P.k + 1] = sp; put(P, pos, s, q); }
  // стена на артериолата: дял от дебелината — интима до AL1, медия до AL2, после адвентиция
  const AL1 = 0.1, AL2 = 0.82;
  function wallMat(T, real, U) {
    const m = physMat(T, 0xffffff, { roughness: 0.64, clearcoat: real ? 0.16 : 0, clearcoatRoughness: 0.55, envMapIntensity: 0.5, side: T.DoubleSide }, real);
    const cI = lin(T, COL.endo), cM = lin(T, COL.smc), cA = lin(T, COL.adv), NU = lin(T, COL.nuc), TF = lin(T, COL.tf), GL = lin(T, 0xc8655a);
    return obc(m, "hsWall", sh => {
      Object.assign(sh.uniforms, U);
      sh.vertexShader = sh.vertexShader.replace("#include <common>", "#include <common>\nattribute float lay;attribute float fc;varying float vLay;varying float vFc;varying vec3 vOP;uniform vec4 uRad;")
        .replace("#include <begin_vertex>", `#include <begin_vertex>
{float rr=length(position.yz);float r=lay<${F(AL1)}?mix(uRad.x,uRad.y,lay/${F(AL1)}):(lay<${F(AL2)}?mix(uRad.y,uRad.z,(lay-${F(AL1)})/${F(AL2 - AL1)}):mix(uRad.z,uRad.w,(lay-${F(AL2)})/${F(1 - AL2)}));
 transformed.yz=position.yz/max(rr,1e-4)*r;}vLay=lay;vFc=fc;vOP=transformed;`);
      sh.fragmentShader = sh.fragmentShader.replace("#include <common>", `#include <common>
uniform float uTF,uGl,uG;varying float vLay;varying float vFc;varying vec3 vOP;float gT;float gC;
vec2 hsH(vec2 p){p=vec2(dot(p,vec2(127.1,311.7)),dot(p,vec2(269.5,183.3)));return fract(sin(p)*43758.5453);}
vec3 hsVor(vec2 p){vec2 ip=floor(p);vec2 fp=fract(p);float d1=8.0;float d2=8.0;float id=0.0;
 for(int j=-1;j<=1;j++)for(int i=-1;i<=1;i++){vec2 g=vec2(float(i),float(j));vec2 o=hsH(ip+g);vec2 r=g+0.15+0.7*o-fp;float d=dot(r,r);if(d<d1){d2=d1;d1=d;id=o.x;}else if(d<d2){d2=d;}}
 return vec3(sqrt(d1),sqrt(d2)-sqrt(d1),id);}`)
        .replace("#include <color_fragment>", `#include <color_fragment>
{float an=atan(vOP.z,vOP.y);vec3 q=vOP*3.0;${NZ}vec3 b;gT=0.0;gC=0.0;float rr0=length(vOP.yz);
 if(vLay<${F(AL1 * 0.999)}){
  if(vFc<0.5){vec3 vo=hsVor(vec2(vOP.x/2.6+0.12*nz,an*rr0/1.05));float jn=1.0-smoothstep(0.03,0.12,vo.y);float nu=1.0-smoothstep(0.1,0.3,vo.x);
   b=${v3(cI)}*(0.84+0.1*vo.z+0.05*nz);b=mix(b,${v3(cI)}*1.12,0.5*jn);b=mix(b,${v3(cI)}*0.62,0.6*nu);}
  else{b=${v3(cI)}*(0.84+0.08*nz);}}
 else if(vLay<${F(AL2 * 0.999)}){float mm=(vLay-${F(AL1)})/${F(AL2 - AL1)};
  vec2 pc=vFc>1.5?vec2(an*rr0/1.9,mm*3.1):vec2(vOP.x/0.52,mm*3.1);vec3 vo=hsVor(pc+0.07*nz);
  float jn=1.0-smoothstep(0.0,0.16,vo.y);float nu=(1.0-smoothstep(0.11,0.24,vo.x))*step(0.42,vo.z);
  b=${v3(cM)}*(0.84+0.24*vo.z+0.05*nz)*(1.0-0.26*jn);b=mix(b,${v3(NU)},0.7*nu);gC=1.0-jn;
  float el=clamp((1.0-smoothstep(0.02,0.075,mm+0.012*sin(vOP.x*5.0+an*9.0)))+(1.0-smoothstep(0.02,0.06,1.0-mm+0.012*sin(vOP.x*4.0+an*7.0))),0.0,1.0);b=mix(b,${v3(NU)},0.55*el);}
 else{float la=(vLay-${F(AL2)})/${F(1 - AL2)};
  if(vFc<0.5){float fb=0.5+0.5*sin(an*rr0*5.5+2.4*sin(vOP.x*0.7+an*2.0)+1.6*nz);float f2=0.5+0.5*sin(an*rr0*13.0+vOP.x*1.1+3.0*nz);b=${v3(cA)}*(0.8+0.17*fb+0.07*f2+0.06*nz);}
  else{float w=vFc>1.5?an*rr0:vOP.x;float fb=0.5+0.5*sin(la*17.0+1.8*sin(w*1.7)+2.0*nz);b=${v3(cA)}*(0.78+0.2*fb+0.05*nz);
   vec3 vo=hsVor(vec2(w/1.5,la*1.6));float nu=(1.0-smoothstep(0.05,0.12,vo.x))*step(0.6,vo.z);b=mix(b,${v3(NU)},0.5*nu);}}
 float inG=1.0-smoothstep(uG,uG+1.1,abs(vOP.x));float top=smoothstep(-1.3,-1.0,an)*(1.0-smoothstep(0.05,0.3,an));
 float spt=smoothstep(0.58,0.84,0.5+0.5*sin(q.x*2.3+nz*2.0)*sin(q.y*2.1-nz)*sin(q.z*2.7+1.0));gT=uTF*step(${F(AL1)},vLay)*inG*top*spt;b=mix(b,${v3(TF)},0.6*gT);
 diffuseColor.rgb=b;}`)
        .replace("#include <emissivemap_fragment>", `#include <emissivemap_fragment>\ntotalEmissiveRadiance+=${v3(TF)}*0.12*gT+${v3(GL)}*uGl*gC*0.28;`);
    });
  }
  function wallGeo(T, x0, x1, a0, a1, nx, na, lays) {
    const P = [], I = [], LA = [], FC = [], nr = lays.length - 1, rb = l => 1 + l;
    const cyl = (l, out) => { const b = P.length / 3; for (let i = 0; i <= nx; i++) for (let j = 0; j <= na; j++) { const x = x0 + (x1 - x0) * i / nx, a = a0 + (a1 - a0) * j / na; P.push(x, rb(l) * Math.cos(a), rb(l) * Math.sin(a)); LA.push(l); FC.push(0); }
      for (let i = 0; i < nx; i++) for (let j = 0; j < na; j++) { const a = b + i * (na + 1) + j, c = a + na + 1; if (out) I.push(a, c, a + 1, a + 1, c, c + 1); else I.push(a, a + 1, c, a + 1, c + 1, c); } };
    cyl(1, true); cyl(0, false);
    const cut = (a, flip) => { const b = P.length / 3; for (let i = 0; i <= nx; i++) for (let k = 0; k <= nr; k++) { const x = x0 + (x1 - x0) * i / nx; P.push(x, rb(lays[k]) * Math.cos(a), rb(lays[k]) * Math.sin(a)); LA.push(lays[k]); FC.push(1); }
      for (let i = 0; i < nx; i++) for (let k = 0; k < nr; k++) { const p = b + i * (nr + 1) + k, c = p + nr + 1; if (flip) I.push(p, p + 1, c, p + 1, c + 1, c); else I.push(p, c, p + 1, p + 1, c, c + 1); } };
    cut(a0, false); cut(a1, true);
    const ring = (x, flip) => { const b = P.length / 3; for (let j = 0; j <= na; j++) for (let k = 0; k <= nr; k++) { const a = a0 + (a1 - a0) * j / na; P.push(x, rb(lays[k]) * Math.cos(a), rb(lays[k]) * Math.sin(a)); LA.push(lays[k]); FC.push(2); }
      for (let j = 0; j < na; j++) for (let k = 0; k < nr; k++) { const p = b + j * (nr + 1) + k, c = p + nr + 1; if (flip) I.push(p, c, p + 1, p + 1, c, c + 1); else I.push(p, p + 1, c, p + 1, c + 1, c); } };
    ring(x0, false); ring(x1, true);
    const g = new T.BufferGeometry(); g.setAttribute("position", new T.Float32BufferAttribute(P, 3)); g.setAttribute("lay", new T.Float32BufferAttribute(LA, 1)); g.setAttribute("fc", new T.Float32BufferAttribute(FC, 1)); g.setIndex(I); g.computeVertexNormals(); return g;
  }
  // общ модел на еритроцита (CC BY) — само в „Реалистичен“: сменя геометрията на всички пулове с еритроцити
  function loadRbc(ctx, T) {
    if (!ctx.real || !(window.ORG && ORG.load)) return;
    ORG.load("rbc").then(o => {
      if (ctx.dead || !o) return; let mesh = null; o.traverse(x => { if (x.isMesh && !mesh) mesh = x; }); if (!mesh) return;
      const geo = mesh.geometry.clone(); geo.computeBoundingBox(); geo.center(); const sz = new T.Vector3(); geo.boundingBox.getSize(sz);
      if (sz.x < sz.y && sz.x <= sz.z) geo.rotateZ(Math.PI / 2); else if (sz.z < sz.y && sz.z <= sz.x) geo.rotateX(Math.PI / 2);
      geo.computeBoundingBox(); geo.boundingBox.getSize(sz); const s = 2 / Math.max(1e-6, Math.max(sz.x, sz.z)); geo.scale(s, s, s); if (!geo.attributes.normal) geo.computeVertexNormals();
      const om = mesh.material, nm = om && om.normalMap ? om.normalMap : null; if (nm) nm.userData.keep = 1;
      ctx.rbcPools.forEach(P => { P.m.geometry = geo; if (nm && P.m.material.isMeshStandardMaterial) { P.m.material.normalMap = nm; P.m.material.normalScale.set(0.7, 0.7); P.m.material.needsUpdate = true; } });
      ctx.rbcGeo.dispose(); ctx.rbcGeo = geo; o.traverse(x => { if (x.isMesh && x.material && x.material.normalMap !== nm) x.material.dispose(); });
      if (ctx.G && ORG.credit) { ORG.credit(ctx.G.cv.parentElement, ["rbc"]); creditVis(ctx); }
    }).catch(e => { if (!ctx.dead) console.warn("hemost-3d: rbc", e && e.message); });
  }
  function creditVis(ctx) { const w = ctx.G && ctx.G.cv.parentElement; if (!w) return; const on = ctx.lk === "art" || ctx.lk === "plt" || ctx.lk === "fib"; w.querySelectorAll(".credit3d.org").forEach(e => { e.style.display = on ? "" : "none"; }); }

  // =====================================================================================
  // НИВО 1: ТЯЛО (1 ед. = 1 m × 3; седнала поза, лице +z, лявата страна x > 0). Рана на дорзолатералната страна на лявата предмишница.
  // =====================================================================================
  const BS = 3, WND = [0.2845, 0.2515, 0.19], DRP = [0.2838, 0.2075, 0.1925];
  function buildBody(ctx, T, G) {
    const g = lvl(ctx, G, "body"), R = new T.Group(); R.scale.setScalar(BS); R.position.set(0, -0.19 * BS, -0.18 * BS); g.add(R); ctx.bR = R;
    ctx.bMat = physMat(T, COL.blood, { roughness: 0.2, clearcoat: ctx.real ? 0.9 : 0, clearcoatRoughness: 0.08, envMapIntensity: 1.0 }, ctx.real);
    ctx.bDrop = pool(T, R, new T.SphereGeometry(1, 10, 8), ctx.bMat, 16, 4);
    ld(ctx, T, "m/patient.txt").then(geo => { if (geo) onBody(ctx, T, geo); }).catch(e => { if (!ctx.dead) console.warn("hemost-3d: body", e && e.message); });
  }
  // само лявата предмишница с китката (подмрежа на m/patient.txt по разстояние до оста на ръката); aArm = избледняване над лакътя
  function armOnly(T, g, path, D, s0, s1) {
    const P = g.attributes.position.array, n = P.length / 3, I = g.index ? g.index.array : null, nt = (I ? I.length : n) / 3, vi = k => (I ? I[k] : k);
    const cum = [0]; for (let k = 0; k + 1 < path.length; k++) cum.push(cum[k] + path[k].distanceTo(path[k + 1]));
    const w = new Float32Array(n), inn = new Uint8Array(n), canon = new Int32Array(n), map = new Map(), sm = x => (x <= 0 ? 0 : x >= 1 ? 1 : x * x * (3 - 2 * x));
    let seed = -1, sd = 1e9;
    for (let i = 0; i < n; i++) {
      const x = P[3 * i], y = P[3 * i + 1], z = P[3 * i + 2]; let bd = 1e9, bs = 0, bx = 0;
      for (let k = 0; k + 1 < path.length; k++) { const a = path[k], b = path[k + 1], ex = b.x - a.x, ey = b.y - a.y, ez = b.z - a.z, L2 = ex * ex + ey * ey + ez * ez, t = Math.max(0, Math.min(1, ((x - a.x) * ex + (y - a.y) * ey + (z - a.z) * ez) / L2)),
        dx = x - a.x - t * ex, dy = y - a.y - t * ey, dz = z - a.z - t * ez, d = dx * dx + dy * dy + dz * dz; if (d < bd) { bd = d; bs = cum[k] + t * (cum[k + 1] - cum[k]); bx = a.x + t * ex; } }
      bd = Math.sqrt(bd); inn[i] = bd < D && bs < s1 && !(bs > 0.45 && x < bx - 0.058) ? 1 : 0; w[i] = (1 - sm((bd - D * 0.8) / (D * 0.2))) * (1 - sm((bs - s0) / (s1 - s0)));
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
  function onBody(ctx, T, g) {
    if (ctx.dead) return; const R = ctx.bR, real = ctx.real, V = (x, y, z) => new T.Vector3(x, y, z);
    g.computeVertexNormals(); const P = g.attributes.position.array, n = P.length / 3;
    // предмишницата: връх на лявата ръка (x > 0) → длан → китка → предмишница → лакът → мишница; над лакътя кожата избледнява
    let tip = V(0.225, 0.12, 0.44), tz = -9; for (let i = 0; i < n; i++) { const x = P[3 * i], y = P[3 * i + 1], z = P[3 * i + 2]; if (x > 0.17 && y > 0.05 && y < 0.3 && z > tz) { tz = z; tip.set(x, y, z); } }
    const path = [tip, V(tip.x + 0.008, tip.y + 0.03, tip.z - 0.05), V(0.25, 0.12, 0.33), V(0.25, 0.2, 0.24), V(0.245, 0.25, 0.12), V(0.235, 0.29, 0.025), V(0.228, 0.42, 0.0), V(0.19, 0.55, -0.01)];
    const ag = armOnly(T, g, path, 0.1, 0.5, 0.63);
    const sm = real ? new T.MeshPhysicalMaterial({ vertexColors: true, roughness: 0.55, clearcoat: ctx.low ? 0 : 0.15, clearcoatRoughness: 0.5, envMapIntensity: 0.55, transparent: true })
      : new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.8, envMapIntensity: 0.25, transparent: true });
    sm.color.setRGB(1, 0.9, 0.86);
    obc(sm, "hemArm" + (real ? 1 : 0), sh => {
      sh.vertexShader = sh.vertexShader.replace("#include <common>", "#include <common>\nattribute float aArm;varying float vArm;").replace("#include <begin_vertex>", "#include <begin_vertex>\nvArm=aArm;");
      sh.fragmentShader = sh.fragmentShader.replace("#include <common>", "#include <common>\nvarying float vArm;").replace("#include <dithering_fragment>", "#include <dithering_fragment>\ngl_FragColor.a*=vArm;"); });
    const skin = new T.Mesh(ag, sm); skin.renderOrder = 1; R.add(skin);
    // плот под ръката (без тяло и стол): мек графитен кръг, върху който пада кръвта
    const yf = DRP[1] - 0.2;
    { const c = document.createElement("canvas"); c.width = c.height = 128; const x = c.getContext("2d"), gr = x.createRadialGradient(64, 64, 0, 64, 64, 64); gr.addColorStop(0, "#fff"); gr.addColorStop(0.5, "#aaa"); gr.addColorStop(1, "#000"); x.fillStyle = gr; x.fillRect(0, 0, 128, 128);
      const fl = new T.Mesh(new T.CircleGeometry(0.42, 48), new T.MeshStandardMaterial({ color: lin(T, 0x2f3338), roughness: 0.9, metalness: 0, transparent: true, alphaMap: new T.CanvasTexture(c), depthWrite: false }));
      fl.rotation.x = -Math.PI / 2; fl.position.set(0.27, yf - 0.002, 0.22); fl.renderOrder = 0; R.add(fl); }
    // рана: цепка с кръв + струпей ∝ clotStr; ориентация по повърхността на предмишницата
    const wp = V(WND[0], WND[1], WND[2]), wn = V(0.866, 0.5, 0).normalize(), ax = V(0, -0.3, 1).normalize();
    const t1 = ax.clone().addScaledVector(wn, -ax.dot(wn)).normalize().applyAxisAngle(wn, 0.55), t2 = t1.clone().cross(wn).normalize();
    const qw = new T.Quaternion().setFromRotationMatrix(new T.Matrix4().makeBasis(t1, wn, t2)), sg = new T.SphereGeometry(1, 20, 10);
    const lip = new T.Mesh(sg, physMat(T, 0x9c4a45, { roughness: 0.5, clearcoat: real ? 0.5 : 0 }, real)); lip.scale.set(0.029, 0.003, 0.0095); lip.position.copy(wp); lip.quaternion.copy(qw); R.add(lip);
    const gash = new T.Mesh(sg, ctx.bMat); gash.scale.set(0.026, 0.0036, 0.0052); gash.position.copy(wp).addScaledVector(wn, 0.0006); gash.quaternion.copy(qw); R.add(gash);
    const scab = new T.Mesh(sg, physMat(T, COL.scab, { roughness: 0.75, clearcoat: real ? 0.2 : 0 }, real)); scab.position.copy(wp).addScaledVector(wn, 0.0012); scab.quaternion.copy(qw); R.add(scab); ctx.scab = scab;
    const smear = new T.Mesh(sg, ctx.bMat); smear.scale.set(0.034, 0.0022, 0.011); smear.position.copy(wp).addScaledVector(t2, -0.006).addScaledVector(wn, -0.0008); smear.quaternion.copy(qw); R.add(smear); ctx.smear = smear;
    // стекла кръв по латералната страна до мястото на капене
    const riv = new T.Mesh(new T.TubeGeometry(new T.CatmullRomCurve3([V(0.2852, 0.2505, 0.19), V(0.2884, 0.2375, 0.1905), V(0.2879, 0.2262, 0.191), V(0.2856, 0.2158, 0.1918), V(DRP[0], DRP[1] + 0.002, DRP[2])]), 24, 0.0026, 6, false), ctx.bMat); R.add(riv); ctx.riv = riv;
    // локва на пода (неравен ръб); радиус от обема при дебелина ≈1,5 mm
    const pg = new T.CircleGeometry(1, 48), pa = pg.attributes.position;
    for (let i = 1; i < pa.count; i++) { const x = pa.getX(i), y = pa.getY(i), a = Math.atan2(y, x), k = 1 + 0.12 * Math.sin(a * 3 + 1) + 0.07 * Math.sin(a * 7 + 2) + 0.04 * Math.sin(a * 13); pa.setXY(i, x * k, y * k); }
    const pm = new T.Mesh(pg, ctx.bMat); pm.rotation.x = -Math.PI / 2; pm.position.set(0.292, yf + 0.0015, 0.2); pm.renderOrder = 1; R.add(pm); ctx.bPool = pm;
    ctx.bFloor = yf; ctx.bA = { wound: wp.clone().add(V(0.03, 0.045, -0.03)), pool: V(0.3, yf - 0.02, 0.33) };
    if (ctx.msg) { ctx.msg.remove(); ctx.msg = null; }
  }
  function updBody(ctx, V, dt, t) {
    const P = ctx.bDrop; if (!ctx.bPool) { endP(P); return; }
    const bl = V.bl, n = Math.round(9 * bl), y0 = DRP[1], H = y0 - ctx.bFloor, Tf = Math.sqrt(2 * H / 9.81) / 0.45, v = _v[2];   // падане, забавено ×0,45
    for (let k = 0; k < n; k++) { const u = fr(t / Tf + k / Math.max(1, n)), y = y0 - 0.006 - H * u * u; v.set(DRP[0] + 0.0012 * Math.sin(k * 2.1), y, DRP[2]); _v.s.set(0.0036, 0.0036 + 0.018 * u, 0.0036); putS(P, v, _v.s, null); }
    if (bl > 0.02) { const h = fr(t * (0.5 + 1.8 * bl)); v.set(DRP[0], DRP[1] - 0.0035 - 0.003 * h, DRP[2]); _v.s.set(0.0026 + 0.0014 * h, 0.003 + 0.0028 * h, 0.0026 + 0.0014 * h); putS(P, v, _v.s, null); }
    endP(P);
    const r = clamp(Math.sqrt(Math.max(0, V.loss) / (Math.PI * 0.15)) / 100, 0.003, 0.3); ctx.bPool.scale.set(r, r * 0.85, 1); ctx.bPool.visible = V.loss > 0.02;
    const c = clamp(V.clotStr / 100, 0, 1); ctx.scab.visible = c > 0.04; ctx.scab.scale.set(0.028 * (0.35 + 0.65 * c), 0.0038, 0.0075 * (0.4 + 0.6 * c));
    ctx.riv.visible = ctx.smear.visible = V.loss > 0.05;
  }

  // =====================================================================================
  // НИВО 2: АРТЕРИОЛА В РАЗРЕЗ (1 ед. = 5 µm; R0 = 3 = 15 µm). Прорез в горната стена при |x| < G. Ос x, гледаме отпред (+z).
  // =====================================================================================
  const ART = { X: 10, R0: 4.2, E: 0.14, AM: 11, AD: 0.75, G: 1.25, AG: Math.PI * 1.75 };
  function artRad(ctx, V) { const s = clamp(V.spasmPct / 100, 0, 1), R = ART.R0 * (1 - 0.4 * s), re = R + ART.E, rm = Math.sqrt(re * re + ART.AM); ctx.aR = R; ctx.aRe = re; ctx.aRm = rm; ctx.aRo = rm + ART.AD; }
  // точка по „координати на прореза“: x, радиален дял f (< 0 в лумена, 0..1 в стената, > 1 вън), ъгъл a
  function gapPt(ctx, x, f, a, o) { const r = f < 0 ? ctx.aR * (1 + 0.9 * f) : f <= 1 ? ctx.aR + (ctx.aRo - ctx.aR) * f : ctx.aRo + (f - 1) * 3.2; return o.set(x, r * Math.cos(a), r * Math.sin(a)); }
  function buildArt(ctx, T, G) {
    const g = lvl(ctx, G, "art"), real = ctx.real, lo = ctx.low, R = RNG(31), V = (x, y, z) => new T.Vector3(x, y, z), X = ART.X, Gp = ART.G, AG = ART.AG;
    const U = ctx.aU = { uRad: { value: new T.Vector4(3, 3.14, 4.57, 5.3) }, uTF: { value: 1 }, uGl: { value: 0 }, uG: { value: Gp } };
    const wm = wallMat(T, real, U), lays = [0, AL1, 0.34, 0.58, AL2, 1];
    [[-X, X, Math.PI, AG, lo ? 44 : 70, lo ? 18 : 28], [-X, -Gp, AG, TAU, lo ? 26 : 40, lo ? 6 : 10], [Gp, X, AG, TAU, lo ? 26 : 40, lo ? 6 : 10]]
      .forEach(a => { const w = new T.Mesh(wallGeo(T, a[0], a[1], a[2], a[3], a[4], a[5], lays), wm); w.renderOrder = 1; g.add(w); });
    // колаген на дермата: снопове от тънки гофрирани фибрили (зад и под съда) + срязани, разнищени снопове над прореза
    const CL = [], M = lo ? 44 : 64, nfb = () => (lo ? 6 : 9) + Math.floor(R() * 3);
    for (let k = 0; k < (lo ? 12 : 17); k++) { const z0 = -6.2 - 3.4 * R(), y0 = -9.5 + 19 * R(), sl = (R() - 0.5) * (k % 5 === 4 ? 1.5 : 0.5), pts = [];
      for (let j = 0; j <= 6; j++) { const x = -17 + 34 * j / 6; pts.push(V(x, y0 + sl * x + 0.7 * Math.sin(j * 1.9 + k), z0 + 0.8 * Math.cos(j * 1.3 + k * 2))); } colBundle(T, CL, pts, 0.3 + 0.3 * R(), nfb(), M, R, 0.5 + 0.36 * sstep(-9.6, -6.2, z0), 0); }
    for (let k = 0; k < 4; k++) { const y0 = -6.4 - 0.8 * k, pts = []; for (let j = 0; j <= 6; j++) pts.push(V(-17 + 5.7 * j, y0 + 0.4 * Math.sin(j * 1.7 + k), -3.6 + 2.2 * k + 0.6 * Math.cos(j * 1.1 + k)));
      colBundle(T, CL, pts, 0.3 + 0.22 * R(), nfb(), M, R, 0.74 + 0.05 * k, 0); }
    ctx.aCol = null;
    [-1, 1].forEach((sd, j) => { for (let k = 0; k < 2; k++) { const y0 = 6.3 + 1.0 * k + 0.5 * j, z0 = -1.2 - 1.6 * k - 0.6 * j, pts = [];
      for (let m = 0; m <= 4; m++) { const x = sd * (16 - 3.4 * m); pts.push(V(x, y0 + 0.35 * Math.sin(m * 1.9 + k), z0 + 0.4 * Math.cos(m * 1.4 + j))); }
      const cu = colBundle(T, CL, pts, 0.36 + 0.1 * k, nfb() + 1, M >> 1, R, 0.86, 1); if (!ctx.aCol && sd > 0) ctx.aCol = cu.getPointAt(0.93).clone(); } });
    const cmesh = new T.Mesh(strandGeo(T, CL, lo ? 3 : 4, COL.col), physMat(T, 0xffffff, { vertexColors: true, roughness: 0.7, clearcoat: 0, envMapIntensity: 0.45 }, real)); cmesh.frustumCulled = false; g.add(cmesh);
    // пулове
    const rg = ctx.rbcGeo, nF = lo ? 64 : 120, nL = lo ? 20 : 36, nT = 7;   /* гъста кръв: хематокритът се вижда */
    ctx.aRbc = pool(T, g, rg, rbcMat(T, real), nF + nL + nT, 2); ctx.rbcPools.push(ctx.aRbc); ctx.aNF = nF; ctx.aNL = nL;
    const A = ctx.aRf = new Float32Array(nF * 5); for (let i = 0; i < nF; i++) { A[5 * i] = R(); A[5 * i + 1] = Math.sqrt(R()); A[5 * i + 2] = Math.PI * (0.9 + 1.2 * R()); A[5 * i + 3] = R() * TAU; A[5 * i + 4] = R(); }
    const B = ctx.aRl = new Float32Array(nL * 4); for (let i = 0; i < nL * 4; i++) B[i] = R();
    // тапа: места (x, f, a, ъгли) — първо по ръбовете на среза, после в средата
    const NS = lo ? 96 : 150, sl = [];
    for (let k = 0; k < NS; k++) { const x = (R() * 2 - 1) * (Gp + 0.9); let f; if (Math.abs(x) > Gp - 0.15) f = R() < 0.5 ? -0.05 - 0.3 * R() : 1.05 + 0.4 * R(); else f = -0.35 + 1.8 * R();
      const a = AG + 0.04 + (TAU - AG + 0.03) * R(); sl.push([x, f, a, R() * TAU, R() * TAU, R() * TAU, Math.abs(Math.abs(x) - Gp) * 0.8 + Math.abs(f - 0.45) * 1.1 + 0.5 * R()]); }
    sl.sort((p, q) => p[6] - q[6]); ctx.aSl = new Float32Array(NS * 6); sl.forEach((s, k) => ctx.aSl.set(s.slice(0, 6), k * 6));
    ctx.aPlt = pltPool(ctx, T, g, NS, 3);
    // фибрин в тапата: възли + 3 най-близки съседа
    const NN = lo ? 34 : 52, Nd = ctx.aNd = new Float32Array(NN * 3), seg0 = [], pt = [];
    for (let k = 0; k < NN; k++) { const x = (R() * 2 - 1) * (Gp + 1.2), f = Math.abs(x) > Gp - 0.1 ? (R() < 0.5 ? -0.1 - 0.35 * R() : 1.02 + 0.45 * R()) : -0.4 + 1.9 * R(), a = AG + 0.02 + (TAU - AG + 0.05) * R();
      Nd[3 * k] = x; Nd[3 * k + 1] = f; Nd[3 * k + 2] = a; ctx.aR = 3; ctx.aRo = 5.3; pt.push(gapPt(ctx, x, f, a, V(0, 0, 0))); }
    for (let k = 0; k < NN; k++) { const d = pt.map((p, j) => [p.distanceTo(pt[k]), j]).sort((p, q) => p[0] - q[0]); for (let m = 1; m <= 3; m++) { const j = d[m][1]; if (d[m][0] < 3.2 && !seg0.some(s => (s[0] === j && s[1] === k))) seg0.push([k, j]); } }
    for (let k = seg0.length - 1; k > 0; k--) { const j = Math.floor(R() * (k + 1)); const tmp0 = seg0[k]; seg0[k] = seg0[j]; seg0[j] = tmp0; }
    ctx.aSg = new Uint16Array(seg0.length * 2); seg0.forEach((s, k) => { ctx.aSg[2 * k] = s[0]; ctx.aSg[2 * k + 1] = s[1]; });
    ctx.aFib = pool(T, g, new T.CylinderGeometry(1, 1, 1, lo ? 6 : 8, 1, true), physMat(T, COL.fib, { roughness: 0.45, clearcoat: real ? 0.4 : 0, emissive: lin(T, COL.fib), emissiveIntensity: 0.05 }, real), seg0.length, 3);
    ctx.aTr = new Float32Array(nT * 6); for (let k = 0; k < nT; k++) { ctx.aTr.set([(R() * 2 - 1) * Gp * 0.8, -0.1 + 1.1 * R(), AG + 0.08 + (TAU - AG - 0.1) * R(), R() * 3, R() * 3, R() * 3], k * 6); }
    // ендотелин / TXA₂ (частици в медията по срезовете), плазмин и D-димери (символно уголемени)
    const NE = lo ? 26 : 44; ctx.aEt = pool(T, g, new T.SphereGeometry(1, 8, 6), physMat(T, COL.et, { roughness: 0.4, emissive: lin(T, COL.et), emissiveIntensity: 0.35 }, real), NE, 4);
    ctx.aEtA = new Float32Array(NE * 3); for (let k = 0; k < NE; k++) { ctx.aEtA[3 * k] = R(); const s = R() < 0.5 ? -1 : 1; ctx.aEtA[3 * k + 1] = s * (R() < 0.6 ? Gp + 0.3 + 3.5 * R() : Gp + 0.3 + 8 * R()); ctx.aEtA[3 * k + 2] = R(); }
    const NP = lo ? 16 : 26;
    ctx.aPls = pool(T, g, paintGeo(T, lumpy(T, 1, 0, 0, 0, 3, 1.2, 0.9, 1, 0.14), COL.pls), molM(T, real, { emissive: lin(T, COL.pls), emissiveIntensity: 0.18 }), NP, 4);
    ctx.aDd = pool(T, g, prot(T, [[0.55, -0.5, 0, 0, 1, 0.85, 0.9, COL.dd, 2], [0.55, 0.5, 0.05, 0, 1, 0.85, 0.9, COL.dd, 5], [0.28, 0, -0.05, 0, 1.4, 0.8, 0.8, COL.dd, 8]]), molM(T, real), NP, 4);
    ctx.aPh = new Float32Array(NP * 3); for (let k = 0; k < NP * 3; k++) ctx.aPh[k] = R();
    const sc = scaleBar(T, 2, "10 µm", 0.55); if (sc) { sc.position.set(-8.6, -6.2, 1.2); g.add(sc); }
    ctx.aA = { vc: V(), et: V(), col: ctx.aCol || V(6, 6.5, -1.5), tf: V(), rbc: V(), plug: V(), pls: V(), dd: V() };
  }
  function updArt(ctx, V, dt, t, i) {
    artRad(ctx, V); const U = ctx.aU, R = ctx.aR, re = ctx.aRe, rm = ctx.aRm, v = _v[2], q = _q[2], e = _v.e, A = ctx.aA, Gp = ART.G, AG = ART.AG;
    U.uRad.value.set(R, re, rm, ctx.aRo); U.uGl.value = 0.1 + 0.9 * clamp(V.spasmPct / 100, 0, 1) * (0.85 + 0.15 * Math.sin(t * 3));
    // кръвоток в лумена: брой ∝ сечение, скорост ∝ R² (визуално забавена)
    const RB = ctx.aRbc, F0 = ctx.aRf, kR = R / ART.R0, nF = Math.round(ctx.aNF * clamp(kR * kR * 1.1, 0.12, 1)), vis = 2.6 * kR * kR, rl = Math.max(0, R - 0.8);
    for (let k = 0; k < nF; k++) { const rho = F0[5 * k + 1]; F0[5 * k] = fr(F0[5 * k] + dt * vis * (1 - 0.6 * rho * rho) / (2 * ART.X)); F0[5 * k + 3] += dt * 1.2 * rho * vis;
      const r = rho * rl, th = F0[5 * k + 2]; v.set(-ART.X + 0.6 + (2 * ART.X - 1.2) * F0[5 * k], r * Math.cos(th), Math.min(r * Math.sin(th), 0.2 * R));
      e.set(F0[5 * k + 4] * 3, 0.4, F0[5 * k + 3]); q.setFromEuler(e); put(RB, v, 0.78, q); }
    // кървене през прореза ∝ скоростта на загубата
    const nL = Math.round(ctx.aNL * V.bl), B = ctx.aRl;
    for (let k = 0; k < nL; k++) { const u = fr(B[4 * k] + t * 0.2 * (0.7 + 0.6 * B[4 * k + 1])), x0 = (B[4 * k + 2] * 2 - 1) * Gp * 0.75, a = AG + 0.12 + (TAU - AG - 0.22) * B[4 * k + 3];
      if (u < 0.35) { const w = u / 0.35; gapPt(ctx, -7 + (x0 + 7) * w, -0.55 + 0.45 * w, a, v); }
      else if (u < 0.6) gapPt(ctx, x0, -0.1 + 1.25 * (u - 0.35) / 0.25, a, v);
      else { const w = (u - 0.6) / 0.4; gapPt(ctx, x0 + (B[4 * k + 1] - 0.5) * 5 * w, 1.15 + 1.6 * w, a + (B[4 * k + 3] - 0.5) * 0.5 * w, v); }
      e.set(t * 0.8 + k, k * 1.3, t * 0.5 * (k % 3)); q.setFromEuler(e); put(RB, v, 0.78, q); }
    // хванати в съсирека еритроцити ∝ clotStr
    const nT = Math.round(7 * clamp(V.clotStr / 100, 0, 1) * clamp(V.fibPct / 40, 0, 1)), Tr = ctx.aTr;
    for (let k = 0; k < nT; k++) { gapPt(ctx, Tr[6 * k], Tr[6 * k + 1], Tr[6 * k + 2], v); e.set(Tr[6 * k + 3], Tr[6 * k + 4], Tr[6 * k + 5]); q.setFromEuler(e); put(RB, v, 0.74, q); }
    endP(RB);
    // тромбоцитна тапа ∝ plugPct (форма ∝ функцията p.pf)
    const act = clamp(V.pf / 100, 0, 1), S = ctx.aSl, nP = Math.round(ctx.aPlt.max * clamp(V.plugPct / 100, 0, 1));
    for (let k = 0; k < nP; k++) { gapPt(ctx, S[6 * k], S[6 * k + 1], S[6 * k + 2], v); e.set(S[6 * k + 3], S[6 * k + 4], S[6 * k + 5]); q.setFromEuler(e); putP(ctx.aPlt, v, 0.235, q, 0.55 + 0.45 * act, 0); }
    endP(ctx.aPlt);
    // фибрин ∝ fibPct
    const Nd = ctx.aNd, Sg = ctx.aSg, nS = Math.round(Sg.length / 2 * clamp(V.fibPct / 100, 0, 1));
    for (let k = 0; k < nS; k++) { const a0 = Sg[2 * k], b0 = Sg[2 * k + 1]; gapPt(ctx, Nd[3 * a0], Nd[3 * a0 + 1], Nd[3 * a0 + 2], _v[3]); gapPt(ctx, Nd[3 * b0], Nd[3 * b0 + 1], Nd[3 * b0 + 2], _v[4]); seg(ctx.aFib, _v[3], _v[4], 0.03); }
    endP(ctx.aFib);
    // ендотелин / TXA₂ — от ендотела към гладкия мускул (етап 2)
    if (i === 1) { const nE = Math.round(ctx.aEt.max * clamp(V.spasmPct / 85, 0.15, 1)), E = ctx.aEtA;
      for (let k = 0; k < nE; k++) { const u = fr(E[3 * k] + t * 0.3), x = E[3 * k + 1], top = E[3 * k + 2] > 0.5 && Math.abs(x) > Gp + 0.25, r = re + (rm - re) * (0.05 + 0.9 * u);
        v.set(x + 0.25 * Math.sin(t * 0.7 + k), top ? r : -r, 0.06); put(ctx.aEt, v, 0.085 * Math.min(1, u * 6, (1 - u) * 6), null); } }
    endP(ctx.aEt);
    // фибринолиза (етап 7): плазмин по фибриновите нишки, D-димери се отделят към лумена ∝ ddimer
    if (i === 6 && nS > 0) { const Ph = ctx.aPh, np = Math.round(ctx.aPls.max * clamp(V.plsPct / 18, 0, 1)), nd = Math.round(ctx.aDd.max * clamp(V.ddimer / 18, 0, 1));
      for (let k = 0; k < np; k++) { const s = (k * 7 + 3) % nS, a0 = Sg[2 * s], b0 = Sg[2 * s + 1], w = 0.5 + 0.35 * Math.sin(t * 0.6 + k * 2.1);
        gapPt(ctx, Nd[3 * a0], Nd[3 * a0 + 1], Nd[3 * a0 + 2], _v[3]); gapPt(ctx, Nd[3 * b0], Nd[3 * b0 + 1], Nd[3 * b0 + 2], _v[4]); v.lerpVectors(_v[3], _v[4], w); v.z += 0.08;
        e.set(Ph[3 * k] * 6 + t * 0.4, Ph[3 * k + 1] * 6, t * 0.3); q.setFromEuler(e); put(ctx.aPls, v, 0.22, q); } gapPt(ctx, Gp + 0.8, 1.35, AG + 0.3, A.pls);
      for (let k = 0; k < nd; k++) { const u = fr(Ph[3 * k + 2] + t * 0.09), s = (k * 5 + 1) % nS, a0 = Sg[2 * s]; gapPt(ctx, Nd[3 * a0], Math.min(Nd[3 * a0 + 1], 0.2) - 0.45 * u, Nd[3 * a0 + 2], v);
        v.x += 7 * u * u; e.set(t * 0.7 + k, k, t * 0.5); q.setFromEuler(e); put(ctx.aDd, v, 0.2 * Math.min(1, u * 8, (1 - u) * 6), q); } A.dd.set(4.2, 0.2, -0.3 * R); }
    endP(ctx.aPls); endP(ctx.aDd);
    A.vc.set(-6.5, -(re + rm) / 2, 0.1); A.et.set(5.6, (re + rm) / 2, 0.1); A.tf.set(Gp + 0.15, 0, 0); gapPt(ctx, Gp + 0.05, 0.55, AG + 0.12, A.tf); A.rbc.set(-6, 0, -0.4 * R); gapPt(ctx, -Gp - 0.6, 1.25, AG + 0.25, A.plug);
  }

  // =====================================================================================
  // НИВО 3: ТРОМБОЦИТИ ВЪРХУ КОЛАГЕН (1 ед. = 1 µm). Ендотел при x < XE, оголен субендотел и колаген при x > XE; потокът е по +x.
  // =====================================================================================
  const PL = { XE: -3, DZ: 4.4, DX: 0.4 };
  function buildPlt(ctx, T, G) {
    const g = lvl(ctx, G, "plt"), real = ctx.real, lo = ctx.low, R = RNG(53), V = (x, y, z) => new T.Vector3(x, y, z);
    const nx = lo ? 84 : 128, nz = lo ? 44 : 64, fg = new T.PlaneGeometry(36, 18, nx, nz); fg.rotateX(-Math.PI / 2); fg.translate(0, 0, -2);
    const pa = fg.attributes.position, col = new Float32Array(pa.count * 3), cE = lin(T, COL.endo), cS = lin(T, COL.sub), cN = lin(T, COL.nuc), seeds = [];
    for (let k = 0; k < 16; k++) seeds.push([-19 + (PL.XE + 18.5) * R(), -11.5 + 19 * R()]);
    for (let k = 0; k < pa.count; k++) { const x = pa.getX(k), z = pa.getZ(k); let h, c0, c1, c2;
      if (x < PL.XE) { let d1 = 99, d2 = 99; seeds.forEach(s => { const d = Math.hypot(x - s[0], (z - s[1]) * 1.25); if (d < d1) { d2 = d1; d1 = d; } else if (d < d2) d2 = d; });
        const ed = clamp((d2 - d1) / 0.6, 0, 1), nu = Math.exp(-d1 * d1 / 1.8), lift = sstep(PL.XE - 1.6, PL.XE, x);
        h = 0.22 + 0.8 * nu * (1 - 0.4 * lift) - 0.1 * (1 - ed) + 0.45 * lift * (0.6 + 0.4 * Math.sin(z * 1.3)); const f = (0.82 + 0.18 * ed) * (0.95 + 0.05 * Math.sin(x * 3 + z * 2)), m = 0.45 * nu;
        c0 = (cE.r * (1 - m) + cN.r * m) * f; c1 = (cE.g * (1 - m) + cN.g * m) * f; c2 = (cE.b * (1 - m) + cN.b * m) * f; }
      else { h = -0.25 + 0.05 * Math.sin(x * 2.1 + z * 1.3) * Math.cos(z * 1.7); const f = 0.88 + 0.1 * Math.sin(x * 4.3 + z * 3.1) * Math.cos(z * 2.7 - x); c0 = cS.r * f; c1 = cS.g * f; c2 = cS.b * f; }
      pa.setY(k, h); col[3 * k] = c0; col[3 * k + 1] = c1; col[3 * k + 2] = c2; }
    fg.setAttribute("color", new T.BufferAttribute(col, 3)); fg.computeVertexNormals();
    const fm = new T.Mesh(fg, physMat(T, 0xffffff, { vertexColors: true, roughness: 0.6, clearcoat: real ? 0.35 : 0, clearcoatRoughness: 0.4, envMapIntensity: 0.6 }, real)); fm.renderOrder = 0; g.add(fm);
    // колагенови влакна върху субендотела
    const CL = [], nb = lo ? 10 : 15;
    for (let k = 0; k < nb; k++) { const r = 0.3 + 0.3 * R(), cx = PL.XE + 1.4 + 15.5 * (k + R() * 0.6) / nb, sl = (R() - 0.5) * 0.9, pts = [];
      for (let j = 0; j <= 6; j++) { const z = -11.5 + 19 * j / 6; pts.push(V(Math.max(PL.XE + 0.6, cx + sl * z * 0.35 + 0.35 * Math.sin(j * 1.6 + k)), -0.2 + r * 0.6 + 0.06 * Math.sin(j * 2.3 + k), z)); }
      colBundle(T, CL, pts, r, (lo ? 5 : 7) + Math.floor(R() * 3), lo ? 36 : 56, R, 0.72 + 0.22 * R(), 0); }
    const cmesh = new T.Mesh(strandGeo(T, CL, lo ? 3 : 4, COL.col), physMat(T, 0xffffff, { vertexColors: true, roughness: 0.7, clearcoat: 0, envMapIntensity: 0.45 }, real)); cmesh.frustumCulled = false; g.add(cmesh);
    // тромбоцити: агрегат (слоеве), течащи, демонстрационен (адхезия → активиране → разстилане)
    const SL = [], cx = 5, cz = -1.5, ring = (n, r, y, a0) => { for (let k = 0; k < n; k++) { const a = a0 + k / n * TAU; SL.push([cx + r * Math.cos(a), y, cz + r * Math.sin(a) * 0.85]); } };
    SL.push([cx, 0.43, cz]); ring(lo ? 5 : 6, 3.3, 0.43, 0.3); if (!lo) ring(4, 6.2, 0.43, 0.9);
    SL.push([cx + 0.3, 1.95, cz + 0.2]); ring(lo ? 5 : 6, 2.35, 1.9, 0.6); SL.push([cx - 0.2, 3.3, cz]); ring(lo ? 4 : 5, 2.25, 3.25, 0.1); ring(3, 1.2, 4.55, 0.5);
    const NS = SL.length; ctx.pSl = new Float32Array(NS * 7);
    SL.forEach((s, k) => ctx.pSl.set([s[0] + (R() - 0.5) * 0.3, s[1], s[2] + (R() - 0.5) * 0.3, R() * TAU, R() * TAU, R() * TAU, s[1] < 1 ? 1 : 0], k * 7)); ctx.pNS = NS;
    const pr = []; for (let a = 0; a < NS; a++) for (let b = a + 1; b < NS; b++) { const d = Math.hypot(SL[a][0] - SL[b][0], SL[a][1] - SL[b][1], SL[a][2] - SL[b][2]); if (d < 2.9 && (SL[a][1] > 1 || SL[b][1] > 1)) pr.push(a, b); }
    ctx.pPr = new Uint8Array(pr); ctx.pGp = pool(T, g, new T.CylinderGeometry(1, 1, 1, 6, 1), physMat(T, COL.gp, { roughness: 0.4, emissive: lin(T, COL.gp), emissiveIntensity: 0.25 }, real), pr.length / 2, 3);
    const NF = lo ? 10 : 16; ctx.pNF = NF; ctx.pP = pltPool(ctx, T, g, NS + NF, 3);
    ctx.pFl = new Float32Array(NF * 4); for (let k = 0; k < NF; k++) { const back = k % 5 < 3; ctx.pFl.set(back ? [1.3 + 4.2 * R(), -10 + 3.8 * R(), R(), R()] : [5.7 + 1.4 * R(), -5 + 5.5 * R(), R(), R()], k * 4); }
    ctx.pDm = pltMat(T, real, true); ctx.pD = pltPool(ctx, T, g, 1, 3, ctx.pDm);
    // vWF: мултимери, опънати от потока; единият държи демонстрационния тромбоцит (GPIb)
    ctx.pV = pool(T, g, new T.CylinderGeometry(1, 1, 1, 5, 1, true), physMat(T, COL.vwf, { roughness: 0.4, emissive: lin(T, COL.vwf), emissiveIntensity: 0.32 }, real), 5 * 10, 3);
    ctx.pVa = [[PL.XE + 1.1, 0.1, cz + PL.DZ + 0.2], [PL.XE + 1.4, 0.15, -7.2], [10.5, 0.2, 3.2], [1.2, 0.15, -8.4], [12.5, 0.15, -6]];
    // ADP, TXA₂ от гранулите
    const NG = lo ? 30 : 50; ctx.pAd = pool(T, g, new T.SphereGeometry(1, 8, 6), physMat(T, COL.et, { roughness: 0.4, emissive: lin(T, COL.et), emissiveIntensity: 0.35 }, real), NG, 4);
    ctx.pAh = new Float32Array(NG * 4); for (let k = 0; k < NG * 4; k++) ctx.pAh[k] = R();
    const sc = scaleBar(T, 2, "2 µm", 0.42); if (sc) { sc.position.set(-11, 0.9, 5.6); g.add(sc); }
    ctx.pA = { plt: V(), vwf: V(), gp: V(), adp: V(), col: V(PL.XE + 4.2, 0.6, 5.3), act: V() };
  }
  function updPlt(ctx, V, dt, t) {
    const P = ctx.pP, act = clamp(V.pf / 100, 0, 1), S = ctx.pSl, v = _v[2], q = _q[2], e = _v.e, A = ctx.pA;
    const nA = Math.round(ctx.pNS * clamp(V.plugPct / 100, 0, 1));
    for (let k = 0; k < nA; k++) { v.set(S[7 * k], S[7 * k + 1], S[7 * k + 2]); const bot = S[7 * k + 6] > 0.5; e.set(bot ? 0 : S[7 * k + 3], S[7 * k + 4], bot ? 0 : S[7 * k + 5]); q.setFromEuler(e); putP(P, v, 1, q, act * (bot ? 0.8 : 1), bot ? act : 0); }
    if (nA > 7) A.act.set(S[7 * 7], S[7 * 7 + 1] + 1.2, S[7 * 7 + 2]);
    // течащи тромбоцити (дискове се преобръщат в срязващия поток); брой ∝ p.plt
    const nF = clamp(Math.round(ctx.pNF * V.plt / 300), 1, ctx.pNF), Fl = ctx.pFl;
    for (let k = 0; k < nF; k++) { const y = Fl[4 * k], z = Fl[4 * k + 1], x = -19 + fr(Fl[4 * k + 2] + t * 0.05 * y / 3) * 38; v.set(x, y, z); e.set(0.25, Fl[4 * k + 3] * 6, t * 0.35 * y / 3 + k); q.setFromEuler(e); putP(P, v, 1, q, 0, 0); }
    endP(P);
    // GPIIb/IIIa–фибриноген мостове между активирани съседи
    const Pr = ctx.pPr; if (act > 0.1) for (let k = 0; k < Pr.length; k += 2) { const a = Pr[k], b = Pr[k + 1]; if (a >= nA || b >= nA) continue;
      _v[3].set(S[7 * a], S[7 * a + 1], S[7 * a + 2]); _v[4].set(S[7 * b], S[7 * b + 1], S[7 * b + 2]); _v[5].subVectors(_v[4], _v[3]); const d = _v[5].length(); _v[5].multiplyScalar(1 / d);
      const r0 = S[7 * a + 6] > 0.5 ? 0.75 : 1.0, r1 = S[7 * b + 6] > 0.5 ? 0.75 : 1.0; if (d - r0 - r1 < 0.08) continue; _v[6].copy(_v[3]).addScaledVector(_v[5], r0 - 0.08); _v[7].copy(_v[4]).addScaledVector(_v[5], -r1 + 0.08);
      seg(ctx.pGp, _v[6], _v[7], 0.065); if (k === 4) A.gp.lerpVectors(_v[6], _v[7], 0.5); }
    endP(ctx.pGp);
    // демонстрационен тромбоцит: поток → улавяне от vWF (GPIb), търкаляне → активиране (форма) → разстилане (ламелиподия)
    const f = fr(t / 7.5 + 0.12), D = ctx.pD, z0 = ctx.pVa[0][2], X1 = PL.XE + 3.4; let x, y, a = 0, s = 0, rz;
    if (f < 0.3) { x = -19 + (PL.XE - 2 + 19) * f / 0.3; y = 1.5; rz = t * 1.1; }
    else if (f < 0.5) { const w = sstep(0.3, 0.5, f); x = PL.XE - 2 + (X1 - PL.XE + 2) * w; y = 1.5 + (0.95 - 1.5) * w; rz = -x * 1.4; }
    else { x = X1; s = act * sstep(0.74, 0.94, f); y = 0.95 + (0.43 - 0.95) * sstep(0.72, 0.92, f); a = act * sstep(0.5, 0.72, f); rz = -X1 * 1.4; }
    e.set(0.15, 0.4, rz); q.setFromEuler(e); q.slerp(_q.i, sstep(0.5, 0.74, f)); v.set(x, y, z0); putP(D, v, 1, q, a, s); endP(D); if (f > 0.08 && f < 0.92) A.plt.set(x, y + 2.0, z0); ctx.pDm.opacity = 1 - sstep(0.94, 1, f);
    // vWF: нишки от колагена; №0 държи демонстрационния тромбоцит
    const VW = ctx.pVa, w0 = _v[3], w1 = _v[4];
    for (let n = 0; n < VW.length; n++) { const ax = VW[n][0], ay = VW[n][1], az = VW[n][2], held = n === 0 && f > 0.3 && f < 0.97, Ls = 3.4 + 0.6 * Math.sin(n * 1.7);
      let ex, ey, ez; if (held) { ex = x - 0.35; ey = y - 0.42; ez = z0; } else { ex = ax + Ls; ey = ay + 0.45 + 0.25 * Math.sin(t * 1.3 + n); ez = az + 0.5 * Math.sin(t * 0.9 + n * 2); }
      w0.set(ax, ay, az);
      for (let j = 1; j <= 10; j++) { const u = j / 10, sag = held ? 0.25 * Math.sin(Math.PI * u) : 0.3 * Math.sin(Math.PI * u + t * 1.7 + n) * u;
        w1.set(ax + (ex - ax) * u, ay + (ey - ay) * u + sag * 0.6, az + (ez - az) * u + sag * 0.5); seg(ctx.pV, w0, w1, 0.07); w0.copy(w1); if (n === 0 && j === 3) A.vwf.copy(w1).y += 0.9; } }
    endP(ctx.pV);
    // ADP, TXA₂: облачета от активираните тромбоцити (∝ тапа · функция)
    const Ah = ctx.pAh, nG = Math.round(ctx.pAd.max * clamp(V.plugPct / 100, 0, 1) * act);
    for (let k = 0; k < nG; k++) { const u = fr(Ah[4 * k] + t * 0.22), src = Math.floor(Ah[4 * k + 1] * Math.max(1, nA)); let sx, sy, sz;
      if (nA > 0 && k % 5) { sx = S[7 * src]; sy = S[7 * src + 1]; sz = S[7 * src + 2]; } else { sx = x; sy = y; sz = z0; if (a < 0.2) continue; }
      const th = Ah[4 * k + 2] * TAU, ph = 0.25 + 1.1 * Ah[4 * k + 3], d = 1.05 + 2.6 * u; v.set(sx + d * Math.sin(ph) * Math.cos(th) + 2.4 * u * u, sy + Math.abs(d * Math.cos(ph)), sz + d * Math.sin(ph) * Math.sin(th));
      put(ctx.pAd, v, 0.12 * Math.min(1, u * 6, (1 - u) * 4), null); if (k === 1) A.adp.copy(v); }
    endP(ctx.pAd);
  }

  // =====================================================================================
  // НИВО 4: МЕМБРАНИ (1 ед. = 2 nm): клетка с TF (x < 0) и активиран тромбоцит с PS (x > 0). Отвън (плазма) е горе.
  // =====================================================================================
  const MEM = { XT: [-29, -5.5], XP: [5.5, 31], Z: [-10, 5], Y: 1.05 };
  function bilayer(ctx, T, g, x0, x1, psF, seed) {
    const lo = ctx.low, sp = lo ? 0.52 : 0.44, R = RNG(seed), H = [], TL = [];
    for (let iz = 0; ; iz++) { const z = MEM.Z[0] + iz * sp * 0.866; if (z > MEM.Z[1]) break;
      for (let ix = 0; ; ix++) { const x = x0 + ix * sp + (iz % 2) * sp / 2; if (x > x1) break; const jx = (R() - 0.5) * 0.08, jz = (R() - 0.5) * 0.08;
        H.push([x + jx, MEM.Y + (R() - 0.5) * 0.12, z + jz, R() < psF ? 1 : 0]); if (z > MEM.Z[1] - 1.4 || x < x0 + 0.9 || x > x1 - 0.9) { H.push([x + jx, -MEM.Y + (R() - 0.5) * 0.12, z + jz, 0]); TL.push([x, z]); } } }
    const hm = new T.InstancedMesh(new T.SphereGeometry(0.235, lo ? 6 : 8, lo ? 5 : 6), physMat(T, 0xffffff, { roughness: 0.38, clearcoat: ctx.real ? 0.45 : 0, clearcoatRoughness: 0.3 }, ctx.real), H.length);
    const m = _m[1], c = new T.Color(), cs = COL.head.map(h => lin(T, h)), cp = lin(T, COL.ps);
    H.forEach((h, i) => { m.makeTranslation(h[0], h[1], h[2]); hm.setMatrixAt(i, m); c.copy(h[3] ? cp : cs[i % 3]); hm.setColorAt(i, c); }); g.add(hm);
    const tm = new T.InstancedMesh(new T.CylinderGeometry(0.075, 0.06, 0.74, lo ? 4 : 5, 1, true), physMat(T, COL.tail, { roughness: 0.7 }, ctx.real), TL.length * 4);
    let k = 0; TL.forEach(p => [-1, 1].forEach(sy => [-0.09, 0.09].forEach(dx => { m.makeTranslation(p[0] + dx, sy * 0.52, p[1] + dx * 0.5); tm.setMatrixAt(k++, m); }))); g.add(tm);
  }
  // домейни: Gla (в мембраната, с Ca²⁺), EGF1, EGF2, серинова протеаза
  const ENZ = (c, s) => [[0.7, 0, 1.62, 0, 1.15, 0.75, 1, c, s], [0.45, 0.15, 2.45, 0.05, 1, 1, 1, c, s + 1], [0.45, 0.05, 3.2, -0.05, 1, 1, 1, c, s + 2], [1.3, 0.25, 4.6, 0, 1, 0.9, 1.05, c, s + 3]];
  const COF = (c, s) => [[0.75, 0, 1.75, 0, 1.2, 0.8, 1, c, s], [0.75, 1.3, 1.75, 0.35, 1.2, 0.8, 1, c, s + 1], [1.1, 0.65, 3.15, 0.1, 1.1, 0.95, 1, c, s + 2], [1.1, -0.2, 4.45, 0.45, 1.1, 0.95, 1, c, s + 3], [1.05, 1.0, 4.85, -0.55, 1.1, 0.95, 1, c, s + 4]];
  const sh = (parts, dx, dy, dz) => parts.map(p => [p[0], p[1] + dx, p[2] + dy, p[3] + dz, p[4], p[5], p[6], p[7], p[8]]);
  function buildMem(ctx, T, G) {
    const g = lvl(ctx, G, "mem"), real = ctx.real, lo = ctx.low, R = RNG(91), V = (x, y, z) => new T.Vector3(x, y, z);
    bilayer(ctx, T, g, MEM.XT[0], MEM.XT[1], 0.02, 5); bilayer(ctx, T, g, MEM.XP[0], MEM.XP[1], 0.32, 9);
    const mm = molM(T, real), add = (geo, x, z, ry) => { const m = new T.Mesh(geo, mm); m.position.set(x, 0, z); m.rotation.y = ry || 0; m.renderOrder = 2; g.add(m); return m; };
    // TF·VIIa (TF — трансмембранен, 2 FN-III домейна; VIIa — Gla/EGF/протеаза)
    const tfv = merge(T, [prot(T, sh(ENZ(COL.tf, 3), -1.0, 0, 0)), prot(T, [[0.8, 0.95, 2.1, 0, 0.85, 1.15, 0.85, COL.tf, 11], [0.8, 0.8, 3.55, 0.2, 0.85, 1.15, 0.85, COL.tf, 12]]),
      paintGeo(T, new T.CylinderGeometry(0.22, 0.22, 2.6, 8).translate(0.9, 0.05, 0), COL.tf)]);
    const enz = prot(T, ENZ(COL.enz, 21)), ten = merge(T, [prot(T, COF(COL.cof, 31)), prot(T, sh(ENZ(COL.enz, 41), -1.9, 0, 0.3))]), ptase = merge(T, [prot(T, COF(COL.cof, 51)), prot(T, sh(ENZ(COL.enz, 61), -1.9, 0, -0.3))]);
    const tfpi = prot(T, [[0.55, 0, 0, 0, 1, 0.9, 1, COL.tfpi, 71], [0.55, 1.0, 0.35, 0.2, 1, 0.9, 1, COL.tfpi, 72], [0.55, 1.9, 0.1, -0.2, 1, 0.9, 1, COL.tfpi, 73], [0.32, 2.6, -0.3, 0, 1.3, 0.8, 0.8, COL.tfpi, 74]]);
    ctx.mGeo = [tfv, enz, ten, ptase, tfpi];
    ctx.mTF = [[-22.5, -3.5], [-15.5, 1.8], [-10, -5.8]].map(p => ({ p, c: add(tfv, p[0], p[1], R() * 0.6), xa: add(enz, p[0] + 4.1, p[1] + 1.3, 0.4), ti: add(tfpi, p[0] + 1.1, p[1] + 1.4, 0.2) }));
    ctx.mTF.forEach(o => { o.ti.position.y = 4.9; });
    ctx.mTen = [[9, -6.5], [15.5, 0.3], [28.5, -6.5]].map(p => ({ p, m: add(ten, p[0], p[1], R() * TAU) }));
    ctx.mPro = [[9, 0.6], [22, 0.6], [15.5, -6.8], [22, -7.2], [28.5, 0.8]].map(p => ({ p, m: add(ptase, p[0], p[1], R() * TAU) }));
    // подвижни Xa/IXa (дифузия от TF-клетката към тромбоцита), тромбин (PDB 1PPB), Ca²⁺
    ctx.mE = pool(T, g, enz.clone(), mm, 8, 2);
    const tg = paintGeo(T, lumpy(T, 2.8, 0, 0, 0, 4, 1.05, 0.95, 1, 0.12), COL.thr, 0.6); ctx.thrGeo = tg;
    ctx.mThr = pool(T, g, tg, molM(T, real, { emissive: lin(T, COL.thr), emissiveIntensity: 0.06 }), lo ? 26 : 40, 2); ctx.thrPools.push(ctx.mThr);
    ctx.mTh = new Float32Array(ctx.mThr.max * 4); for (let k = 0; k < ctx.mThr.max * 4; k++) ctx.mTh[k] = R();
    ctx.mCa = pool(T, g, new T.SphereGeometry(0.2, 10, 8), physMat(T, COL.ca, { roughness: 0.25, emissive: lin(T, COL.ca), emissiveIntensity: 0.25 }, real), 70, 3);
    ctx.mCh = new Float32Array(24 * 3); for (let k = 0; k < 72; k++) ctx.mCh[k] = R();
    const sc = scaleBar(T, 5, "10 nm", 0.6); if (sc) { sc.position.set(-27, -2.2, 5.6); g.add(sc); }
    const sc2 = scaleBar(T, 5, "10 nm", 0.6); if (sc2) { sc2.position.set(7, -2.2, 5.6); g.add(sc2); }
    ctx.mA = { tfv: V(-15.5 + 0.6, 7.2, 1.8), xa: V(), ixa: V(), thr: V(), tfpi: V(), ps: V(8.5, 1.6, 4.6), ca: V(), ten: V(), pro: V(), thr2: V() };
  }
  // Истински структури (1 nm = 0,5 ед.; дъното на Gla/C-домейните лежи върху главите на липидите): TF·VIIa 1DAN, протромбиназа Va·Xa 7TPQ,
  // Xa от 7TPQ, теназа = VIII 2R7E + IXa 1PFX, подредени по подобие на протромбиназата (design/tools/pdbsurf.py ORIENT=none).
  const HSF = { tfv: ["hs_tf", "hs_f7"], xa: ["hs_xa"], ten: ["hs_f8", "hs_f9"], pro: ["hs_f5", "hs_f10"] };
  function realFactors(ctx, T) {
    const one = k => Promise.all(HSF[k].map(f => ld(ctx, T, "m/mol/" + f + ".txt"))).then(gs => { if (ctx.dead || gs.some(g => !g)) { gs.forEach(g => g && g.dispose()); return null; }
      if (k === "ten" || k === "pro") recolor(T, gs[0], COL.cof);   /* кофакторът (VIIIa, Va) е индигов, ензимът — виолетов */
      const g = merge(T, gs); g.scale(0.5, 0.5, 0.5); g.translate(0, MEM.Y - 0.2, 0); return g; });
    Promise.all(["tfv", "xa", "ten", "pro"].map(one)).then(([tfv, xa, ten, pro]) => {
      if (ctx.dead || !tfv || !xa || !ten || !pro) { [tfv, xa, ten, pro].forEach(g => g && g.dispose()); return; }
      const old = ctx.mGeo.slice(0, 4);
      ctx.mTF.forEach(o => { o.c.geometry = tfv; o.xa.geometry = xa; }); ctx.mTen.forEach(o => { o.m.geometry = ten; }); ctx.mPro.forEach(o => { o.m.geometry = pro; });
      const og = ctx.mE.m.geometry; ctx.mE.m.geometry = xa; if (old.indexOf(og) < 0) og.dispose();
      old.forEach(g => g.dispose()); ctx.mGeo = [tfv, xa, ten, pro, ctx.mGeo[4]]; ctx.mReal = true;
    }).catch(e => { if (!ctx.dead) console.warn("hemost-3d: factors", e && e.message); });
  }
  function updMem(ctx, V, dt, t, i) {
    const v = _v[2], q = _q[2], e = _v.e, A = ctx.mA, nXa = Math.sqrt(clamp(V.Xa / 4, 0, 1)), nIX = Math.sqrt(clamp(V.IXa / 4, 0, 1)), Ca = ctx.mCa;
    // TF-клетка: Xa до комплексите ∝ Xa; TFPI гаси ∝ Xa (TFPI–Xa–TF–VIIa)
    const nX = clamp(Math.ceil(3 * Math.max(nXa, 0.25)), 1, 3), nTi = clamp(Math.round(3 * clamp(V.Xa / 2.5, 0, 1)), 0, 3);
    ctx.mTF.forEach((o, k) => { o.xa.visible = k < nX; o.ti.visible = k < nTi; o.c.position.y = 0.04 * Math.sin(t * 1.3 + k); _v[3].set(o.p[0] - (ctx.mReal ? 0.1 : 1.0), 1.25, o.p[1]); put(Ca, _v[3], 1, null); _v[3].x += 0.5; _v[3].z += 0.3; put(Ca, _v[3], 1, null); });
    { const o = ctx.mTF[Math.min(1, nX - 1)].p; A.xa.set(o[0] + 4.1, 6.6, o[1] + 1.3); } A.tfpi.set(ctx.mTF[0].p[0] + 2.2, 6.4, ctx.mTF[0].p[1] + 1.4);
    // тромбоцит: теназа ∝ IXa, протромбиназа ∝ Xa (с Ca²⁺ под Gla домейните)
    const nT = clamp(Math.ceil(3 * nIX), 1, 3), nP = clamp(Math.ceil(5 * nXa), 1, 5);
    const gla = (o, gx, gz) => { const c = Math.cos(o.m.rotation.y), sn = Math.sin(o.m.rotation.y); _v[3].set(o.p[0], 1.25, o.p[1]); put(Ca, _v[3], 1, null); _v[3].set(o.p[0] + gx * c + gz * sn, 1.25, o.p[1] - gx * sn + gz * c); put(Ca, _v[3], 1, null); }, rl = ctx.mReal;
    ctx.mTen.forEach((o, k) => { o.m.visible = k < nT; if (k < nT) gla(o, rl ? -2.5 : -1.9, rl ? -1.78 : 0); });
    ctx.mPro.forEach((o, k) => { o.m.visible = k < nP; if (k < nP) gla(o, rl ? -1.73 : -1.9, rl ? -1.23 : 0); });
    A.ten.set(ctx.mTen[1].p[0], 7.6, ctx.mTen[1].p[1]); A.pro.set(ctx.mPro[0].p[0], 7.4, ctx.mPro[0].p[1]); A.ca.set(ctx.mPro[0].p[0] + 0.4, 1.4, ctx.mPro[0].p[1] + 0.8);
    // свободни Ca²⁺ над мембраните
    const Ch = ctx.mCh; for (let k = 0; k < 24; k++) { const u = fr(Ch[3 * k] + t * 0.03); v.set(-28 + 58 * fr(Ch[3 * k + 1] + 0.03 * Math.sin(t * 0.4 + k)), 2 + 9 * Ch[3 * k + 2] + 0.6 * Math.sin(t * 0.7 + k * 2), -9 + 14 * u); put(Ca, v, 1, null); }
    endP(Ca);
    // подвижни IXa (от TF-клетката към тромбоцита) и Xa (по мембраната на TF-клетката)
    const E = ctx.mE, nI = Math.round(4 * nIX);
    for (let k = 0; k < nI; k++) { const u = fr(t * 0.07 + k / Math.max(1, nI)), s0 = ctx.mTF[k % 3].p, s1 = ctx.mTen[k % nT].p;
      v.set(s0[0] + (s1[0] - s0[0]) * u, 1.0 + 9 * Math.sin(Math.PI * u) * (1 - 0.5 * u), s0[1] + (s1[1] - s0[1]) * u + 2 * Math.sin(Math.PI * u)); e.set(t * 0.5 + k, k, Math.sin(t + k) * 0.6 * Math.sin(Math.PI * u)); q.setFromEuler(e); put(E, v, 0.9, q); if (k === 0) A.ixa.copy(v).setY(v.y + 5.6); }
    for (let k = 0; k < Math.round(2 * nXa); k++) { const o = ctx.mTF[(k + 1) % 3].p, a = t * 0.12 + k * 2.4; v.set(o[0] + 3.4 + 2.2 * Math.cos(a), 0, o[1] - 3.2 + 1.6 * Math.sin(a)); e.set(0, a, 0); q.setFromEuler(e); put(E, v, 1, q); }
    endP(E);
    // тромбин: малко от TF-клетката, изблик от протромбиназите ∝ IIa (Tpeak ≈ 350 nM)
    const Th = ctx.mTh, TP = ctx.mThr, nS = clamp(Math.round(V.IIa / 70), V.IIa > 1 ? 1 : 0, 3), nB = Math.round((TP.max - 3) * clamp(V.IIa / 360, 0, 1));
    for (let k = 0; k < nS + nB; k++) { const u = fr(Th[4 * k] + t * 0.05 * (0.7 + 0.6 * Th[4 * k + 1])), small = k < nS, o = small ? ctx.mTF[2].p : ctx.mPro[k % 5].p, an = Th[4 * k + 2] * TAU, d = 1.5 + 7.5 * u;
      v.set(o[0] + 0.3 + d * Math.cos(an) * (small ? 0.6 : 1) + (small ? 9 * u : 0), (ctx.mReal ? 7.9 : 5.2) + 5.2 * u + 1.0 * Math.sin(t * 0.8 + k), o[1] + d * Math.sin(an) * 0.7);
      e.set(t * 0.4 + k * 1.3, Th[4 * k + 3] * 6 + t * 0.3, k); q.setFromEuler(e); put(TP, v, 0.5 * Math.min(1, u * 8, (1 - u) * 5), q); if (k === 0) A.thr.copy(v); if (k === nS) A.thr2.copy(v); }
    endP(TP);
  }

  // =====================================================================================
  // НИВО 5: ФИБРИНОГЕН → ПРОТОФИБРИЛА (1 ед. = 5 nm). 45 nm молекула; полуприпокриване 22,5 nm; две нишки, усукване ≈490 nm/оборот.
  // =====================================================================================
  const FB = { NS: 12, DX: 4.5, X0: 4, YO: 0.46, S: 0.2, PITCH: 98 };
  function slotPos(k, c, s, o, q) { const x = FB.X0 - FB.DX * (k + s), st = ((k + c) & 1) ? 1 : -1, tw = x * TAU / FB.PITCH; o.set(x, st * FB.YO * Math.cos(tw), st * FB.YO * Math.sin(tw)); q.setFromAxisAngle(_v.X, tw + (st > 0 ? 0 : Math.PI)); return st; }
  function buildFbg(ctx, T, G) {
    const g = lvl(ctx, G, "fbg"), real = ctx.real, R = RNG(17);
    // процедурна трилобарна молекула (nm, ос x): D–(спирала)–E–(спирала)–D
    const pg = merge(T, [paintGeo(T, lumpy(T, 3.3, -18.5, 0, 0, 2, 1.25, 0.95, 1.05, 0.12), FBC[0], 0.6), paintGeo(T, lumpy(T, 3.3, 18.5, 0, 0, 5, 1.25, 0.95, 1.05, 0.12), FBC[0], 0.6),
      paintGeo(T, lumpy(T, 2.5, 0, 0, 0, 8, 1.35, 0.9, 1, 0.1), FBC[0], 0.6), paintGeo(T, new T.CylinderGeometry(0.85, 0.85, 12, 8).rotateZ(Math.PI / 2).translate(-8.6, 0, 0), FBC[0]),
      paintGeo(T, new T.CylinderGeometry(0.85, 0.85, 12, 8).rotateZ(Math.PI / 2).translate(8.6, 0, 0), FBC[0])]);
    ctx.fbProc = pg; const mm = molM(T, real), n = FB.NS + 4;
    ctx.fbP = [0, 1, 2].map(j => pool(T, g, pg, mm, n, 2));
    if (real) Promise.all(["a", "b", "g"].map(c => ld(ctx, T, "m/mol/fbg_" + c + ".txt"))).then(gs => {
      if (ctx.dead || gs.some(x => !x)) { gs.forEach(x => x && x.dispose()); return; }
      gs.forEach((geo, j) => { geo.rotateY(0.31); geo.computeVertexNormals(); recolor(T, geo, FBC[j]); ctx.fbP[j].m.geometry = geo; }); ctx.fbProc.dispose(); ctx.fbProc = null; ctx.fbReal = true;
    }).catch(e => { if (!ctx.dead) console.warn("hemost-3d: fibrinogen", e && e.message); });
    ctx.fbThr = pool(T, g, ctx.thrGeo, ctx.mThr.m.material, 4, 2); ctx.thrPools.push(ctx.fbThr);
    ctx.fbFp = pool(T, g, paintGeo(T, lumpy(T, 0.32, 0, 0, 0, 6, 1.3, 0.9, 0.9, 0.15), COL.fp), mm, 4, 3);
    ctx.fbX = pool(T, g, merge(T, [paintGeo(T, lumpy(T, 0.3, -0.28, 0, 0, 3, 1, 1, 1, 0.12), COL.node), paintGeo(T, lumpy(T, 0.3, 0.28, 0, 0, 7, 1, 1, 1, 0.12), COL.node)]),
      molM(T, real, { emissive: lin(T, COL.node), emissiveIntensity: 0.25 }), FB.NS, 3);
    ctx.fbT = 0.05; ctx.fbC = 0; ctx.fbQ0 = new T.Quaternion().setFromEuler(new T.Euler(0.6, 0.9, 0.4)); ctx.fbFr = new Float32Array(12); for (let k = 0; k < 12; k++) ctx.fbFr[k] = R();
    const sc = scaleBar(T, 4.5, TT(L("22,5 nm", "22.5 nm")), 0.5); if (sc) { sc.position.set(-4.5, -3.4, 2); g.add(sc); }
    ctx.fbA = { mono: new T.Vector3(), thr: new T.Vector3(), pf: new T.Vector3(), xl: new T.Vector3(), fp: new T.Vector3() };
  }
  function putFb(ctx, pos, q) { const n = ctx.fbReal ? 3 : 1; for (let j = 0; j < n; j++) put(ctx.fbP[j], pos, FB.S, q); }
  function updFbg(ctx, V, dt, t) {
    const v = _v[2], q = _q[2], e = _v.e, A = ctx.fbA;
    ctx.fbT += dt * (0.3 + 0.7 * clamp(V.IIa / 120, 0, 1)) / 6.5; if (ctx.fbT >= 1) { ctx.fbT -= 1; ctx.fbC++; }
    const f = ctx.fbT, c = ctx.fbC, s = sstep(0.86, 1, f), nV = clamp(Math.round((FB.NS - 1) * clamp(V.fibPct / 60, 0, 1)), 0, FB.NS - 1), x13 = clamp(V.X13Pct / 100, 0, 1);
    for (let k = 1; k <= nV; k++) { slotPos(k, c, s, v, q); putFb(ctx, v, q); if (k === 3) A.pf.copy(v).setY(v.y + 2.2); }
    // мономерът на демонстрацията: свободен фибриноген → тромбинът отцепва FpA/FpB → ляга в слот 0 (D:E)
    slotPos(0, c, s, _v[3], _q[3]); const P0v = _v[4].set(FB.X0 + 12, 2.6, 2.4), Ap = _v[5].set(FB.X0 + 2.4, 2.0, 1.0);
    if (f < 0.35) { v.lerpVectors(P0v, Ap, sstep(0, 0.35, f)); q.copy(ctx.fbQ0).slerp(_q[3], 0.25 * sstep(0, 0.35, f)); }
    else if (f < 0.55) { v.copy(Ap); v.y += 0.12 * Math.sin(t * 2); q.copy(ctx.fbQ0).slerp(_q[3], 0.25); }
    else if (f < 0.82) { const w = sstep(0.55, 0.82, f); v.lerpVectors(Ap, _v[3], w); q.copy(ctx.fbQ0).slerp(_q[3], 0.25 + 0.75 * w); }
    else { v.copy(_v[3]); q.copy(_q[3]); }
    putFb(ctx, v, q); A.mono.copy(v).setY(v.y - 1.6);
    for (let j = 0; j < 3; j++) endP(ctx.fbP[j]);
    // фибринопептиди A и B (при E-домейна; отлитат след отцепване)
    for (let k = 0; k < 4; k++) { const off = _v[6].set((k & 1 ? 0.7 : -0.7), k < 2 ? 0.7 : -0.6, k < 2 ? 0.3 : -0.3).applyQuaternion(q), w = sstep(0.42, 0.75, f);
      _v[7].copy(v).add(off).addScaledVector(off.normalize(), 7 * w); _v[7].y += 2.5 * w; if (f < 0.8) put(ctx.fbFp, _v[7], 1 - sstep(0.62, 0.8, f) * 0.99, null); if (k === 0) A.fp.copy(_v[7]); }
    endP(ctx.fbFp);
    // тромбин: идва към E-домейна, остава ~1 s, отплава
    const TP = ctx.fbThr; _v[6].copy(v).add(_v[7].set(0, 1.45, 0.5));
    if (f < 0.35) v.lerpVectors(_v[8].set(FB.X0 + 6, 5.2, -2.5), _v[6], sstep(0, 0.35, f)); else if (f < 0.55) v.copy(_v[6]); else v.lerpVectors(_v[6], _v[8].set(FB.X0 - 3, 9, 5), sstep(0.55, 0.86, f));
    e.set(t * 0.3, 1 + t * 0.2, 0.4); q.setFromEuler(e); if (f < 0.86) put(TP, v, 0.2, q); A.thr.copy(v).setY(v.y + 1.1);
    for (let k = 0; k < Math.round(2 * clamp(V.IIa / 200, 0, 1)); k++) { v.set(-10 + 22 * fr(ctx.fbFr[k] + t * 0.012), -5 + 2 * k + 0.5 * Math.sin(t * 0.5 + k), -5 - 2 * k); e.set(t * 0.3 + k, k, 0); q.setFromEuler(e); put(TP, v, 0.2, q); }
    endP(TP);
    // свободен фибриноген в плазмата ∝ p.fbg
    for (let k = 0; k < Math.round(2 * clamp(V.fbg / 3, 0, 1.5)); k++) { v.set(-12 + 26 * fr(ctx.fbFr[4 + k] + t * 0.01 * (k + 1)), -6.5 + 13 * ctx.fbFr[7 + k], -7 - 3 * k); e.set(t * 0.1 + k * 2, k * 1.4 + t * 0.07, 0.3 * k); q.setFromEuler(e); putFb(ctx, v, q); }
    // XIIIa γ–γ връзки между D-краищата на съседни мономери в една нишка (идентичност на мономера = c − k)
    const X = ctx.fbX; for (let k = 0; k + 2 <= nV; k++) { if (k === 0 && f <= 0.82) continue; if (hash(c - k) > x13) continue;
      const st = slotPos(k, c, s, v, q); v.x -= FB.DX; v.y += st * 0.15; put(X, v, 1, q); if (A.xl.lengthSq() < 1e-6 || k === 1) A.xl.copy(v).setY(v.y + st * 1.2); }
    endP(X);
  }

  // =====================================================================================
  // НИВО 6: ФИБРИНОВА МРЕЖА (1 ед. = 1 µm), по образец на СЕМ снимка на съсирек: дълги извити влакна ⌀0,1–0,3 µm с разклонения,
  // нишки по повърхността на хванатите еритроцити, опънати нишки към тромбоцитите (ретракция).
  // =====================================================================================
  function buildFib(ctx, T, G) {
    const g = new T.Group(), real = ctx.real, lo = ctx.low, R = RNG(71), V3 = (x, y, z) => new T.Vector3(x, y, z); g.scale.setScalar(0.66); lvl(ctx, G, "fib").add(g); ctx.xG = g;
    const RC = [], PC = [], far = (L, p, d) => L.every(c => Math.hypot(c[0] - p[0], c[1] - p[1], c[2] - p[2]) > d);
    for (let tr = 0; RC.length < (lo ? 10 : 13) && tr < 3000; tr++) { const p = RC.length < 4 ? [-9 + 18 * R(), -6 + 12 * R(), -7 + 4.5 * R()] : [-15 + 30 * R(), -13.5 + 27 * R(), -9.5 + 7 * R()]; if (far(RC, p, 7.4)) RC.push(p); }
    for (let tr = 0; PC.length < 7 && tr < 3000; tr++) { const p = PC.length < 3 ? [-8 + 16 * R(), -5 + 10 * R(), -3.5 + 4 * R()] : [-13 + 26 * R(), -12 + 24 * R(), -5 + 5.5 * R()]; if (far(RC, p, 5.2) && far(PC, p, 6)) PC.push(p); }
    const RCv = RC.map(c => V3(c[0], c[1], c[2])), RQ = RC.map(() => new T.Quaternion().setFromEuler(new T.Euler(R() * 3, R() * 3, R() * 3))), RQi = RQ.map(q => q.clone().invert());
    const PCv = ctx.xPCv = PC.map(c => V3(c[0], c[1], c[2])), w0 = V3(0, 0, 0);
    // влакното не минава през еритроцит: точките вътре се изтласкват върху повърхността му (нишките „обличат“ клетката)
    const pushOut = p => { for (let k = 0; k < RCv.length; k++) { w0.copy(p).sub(RCv[k]).applyQuaternion(RQi[k]); const rr = Math.hypot(w0.x, w0.z); if (Math.abs(w0.y) >= 1.3 || rr >= 4.1) continue;
      if (1.3 - Math.abs(w0.y) < 4.1 - rr) w0.y = (w0.y >= 0 ? 1 : -1) * 1.34; else { const s = 4.14 / Math.max(rr, 1e-3); w0.x *= s; w0.z *= s; } p.copy(w0).applyQuaternion(RQ[k]).add(RCv[k]); } };
    const relax = pts => { for (let it = 0; it < 3; it++) { pts.forEach(pushOut); for (let i = 1; i < pts.length - 1; i++) pts[i].multiplyScalar(0.5).addScaledVector(pts[i - 1], 0.25).addScaledVector(pts[i + 1], 0.25); } pts.forEach(pushOut); return pts; };
    const curve = (ctrl, m) => relax(new T.CatmullRomCurve3(ctrl, false, "centripetal").getSpacedPoints(m - 1)), step = lo ? 1.0 : 0.7, fibs = [], prim = [];
    // 1) дълги носещи влакна през целия кадър (⌀0,1–0,3 µm; малко дебели снопове) + заден слой от фини нишки
    const long = (k, back) => { const p0 = V3(-17 + 34 * R(), -15 + 30 * R(), back ? -13 + 6 * R() : -10 + 11.5 * R()), d = V3(R() - 0.5, R() - 0.5, 0.36 * (R() - 0.5)).normalize(), L = 16 + 18 * R(), ctrl = [];
      const n1 = V3(R() - 0.5, R() - 0.5, R() - 0.5).cross(d).normalize(), n2 = d.clone().cross(n1), a1 = 0.8 + 2.2 * R(), a2 = 0.5 + 1.6 * R(), f1 = 2.2 + 3.5 * R(), f2 = 3 + 5 * R();
      for (let j = 0; j <= 7; j++) { const s = j / 7 - 0.5; ctrl.push(p0.clone().addScaledVector(d, s * L).addScaledVector(n1, a1 * Math.sin(s * f1 + k)).addScaledVector(n2, a2 * Math.sin(s * f2 + 2.1 * k))); }
      return { pts: curve(ctrl, clamp(Math.round(L / step), 14, 50)), r: back ? 0.035 + 0.025 * R() : R() < 0.1 ? 0.13 + 0.04 * R() : 0.05 + 0.1 * R() * R(), kind: 0, K: back ? (lo ? 3 : 4) : 0 }; };
    for (let k = 0; k < (lo ? 104 : 124); k++) { const f = long(k, false); fibs.push(f); prim.push(f); }
    for (let k = 0; k < (lo ? 50 : 90); k++) fibs.push(long(k + 300, true));
    // 2) нишки по повърхността на всеки еритроцит (хванатата клетка)
    RCv.forEach((c, k) => { for (let m = 0; m < (lo ? 2 : 3); m++) { const ph = R() * TAU, o = (R() * 2 - 1) * 2.4, sd = m % 2 ? -1 : 1, cs = Math.cos(ph), sn = Math.sin(ph), ctrl = [];
      const P = (s, y, ex) => V3(s * 4.4 * cs - o * sn + ex * cs, y, s * 4.4 * sn + o * cs + ex * sn).applyQuaternion(RQ[k]).add(c);
      ctrl.push(P(-1.2, sd * 0.2 - 3 * R(), -(6 + 6 * R())), P(-1.22, sd * 0.5, 0)); for (let j = -3; j <= 3; j++) ctrl.push(P(j / 3.3, sd * 1.36, 0)); ctrl.push(P(1.22, sd * 0.5, 0), P(1.2, sd * 0.2 + 3 * R(), 6 + 6 * R()));
      const f = { pts: curve(ctrl, lo ? 22 : 34), r: 0.07 + 0.05 * R(), kind: 0 }; fibs.push(f); prim.push(f); } });
    const all = []; prim.forEach((f, fi) => f.pts.forEach((p, si) => { if (si > 0 && si < f.pts.length - 1) all.push([p, fi, si]); }));
    // 3) опънати нишки от тромбоцитите (те дърпат мрежата — ретракция)
    PCv.forEach(c => { for (let m = 0, tr = 0; m < (lo ? 7 : 10) && tr < 600; tr++) { const a = all[Math.floor(R() * all.length)], d = a[0].distanceTo(c); if (d < 2.6 || d > 9.5) continue; m++;
      const dir = a[0].clone().sub(c).normalize(), mid = c.clone().lerp(a[0], 0.55).add(V3(R() - 0.5, R() - 0.5, R() - 0.5).multiplyScalar(0.5)); fibs.push({ pts: curve([c.clone().addScaledVector(dir, 0.55), mid, a[0].clone()], clamp(Math.round(d / step), 6, 14)), r: 0.05 + 0.04 * R(), kind: 0, fl: 1 }); } });
    // случаен ред на появяване; разклоненията идват след носещите влакна
    for (let j = fibs.length - 1; j > 0; j--) { const m = Math.floor(R() * (j + 1)), s0 = fibs[j]; fibs[j] = fibs[m]; fibs[m] = s0; }
    // 4) разклонения: къси нишки между съседни влакна (тройни възли); там XIIIa омрежва
    const XL = ctx.xXL = [], up = V3(0, 1, 0);
    for (let k = 0, tr = 0; k < (lo ? 150 : 250) && tr < 9000; tr++) { const a = all[Math.floor(R() * all.length)]; let b = null; for (let q = 0; q < 30 && !b; q++) { const c = all[Math.floor(R() * all.length)], d = c[0].distanceTo(a[0]); if (c[1] !== a[1] && d > 1.4 && d < 5.5) b = c; } if (!b) continue; k++;
      const mid = a[0].clone().lerp(b[0], 0.5).add(V3(R() - 0.5, R() - 0.5, R() - 0.5).multiplyScalar(0.9)), f = { pts: curve([a[0].clone(), mid, b[0].clone()], clamp(Math.round(a[0].distanceTo(b[0]) / step) + 2, 6, 12)), r: 0.035 + 0.04 * R(), kind: 1, fl: 1 }; fibs.push(f);
      const pf = prim[a[1]], tg = pf.pts[a[2] + 1].clone().sub(pf.pts[a[2] - 1]).normalize(); XL.push({ p: a[0].clone(), q: new T.Quaternion().setFromUnitVectors(up, tg), r: pf.r * 1.9 + 0.05, f }); }
    // тръби → една геометрия; индексите са подредени по влакна и по дължината им (растежът е setDrawRange)
    const K0 = lo ? 5 : 7, POS = [], NRM = [], CLR = [], PUL = [], IDX = [], base = lin(T, COL.fib), tg = V3(0, 0, 0), N = V3(0, 0, 0), B = V3(0, 0, 0), pv = V3(0, 0, 0), q0 = new T.Quaternion(), pt = V3(0, 0, 0);
    const pull = ctx.xPull = (p, o) => { let bd = 1e9, bc = PCv[0]; for (let m = 0; m < PCv.length; m++) { const d = PCv[m].distanceToSquared(p); if (d < bd) { bd = d; bc = PCv[m]; } } return o.copy(bc).sub(p).multiplyScalar(0.38 * Math.exp(-bd / 26)); };
    fibs.forEach((f, fi) => { const P = f.pts, n = P.length, v0 = POS.length / 3, K = f.K || K0, dz = 0.6 + 0.3 * hash(fi * 3 + 1);
      for (let i = 0; i < n; i++) { tg.copy(P[Math.min(n - 1, i + 1)]).sub(P[Math.max(0, i - 1)]).normalize();
        if (i === 0) { N.set(0, 0, 1).cross(tg); if (N.lengthSq() < 1e-4) N.set(1, 0, 0).cross(tg); N.normalize(); } else { q0.setFromUnitVectors(pt, tg); N.applyQuaternion(q0); N.addScaledVector(tg, -N.dot(tg)).normalize(); }
        pt.copy(tg); B.copy(tg).cross(N); pull(P[i], pv);
        const e = Math.min(i, n - 1 - i), rr = f.r * (0.86 + 0.26 * Math.sin(i * 0.9 + fi * 1.7) * Math.sin(i * 0.37 + fi)) * (f.fl ? 1 + 0.7 * Math.exp(-e / 1.1) : 1);
        for (let j = 0; j < K; j++) { const a = j / K * TAU, ca = Math.cos(a), sa = Math.sin(a), nx = ca * N.x + sa * B.x, ny = ca * N.y + sa * B.y, nz = ca * N.z + sa * B.z;
          POS.push(P[i].x + rr * nx, P[i].y + rr * ny, P[i].z + rr * nz); NRM.push(nx, ny, nz); CLR.push(base.r * dz, base.g * dz, base.b * dz); PUL.push(pv.x, pv.y, pv.z); } }
      for (let i = 0; i < n - 1; i++) for (let j = 0; j < K; j++) { const a = v0 + i * K + j, b = v0 + i * K + (j + 1) % K, c = a + K, d = b + K; IDX.push(a, b, c, b, d, c); }
      f.end = IDX.length; });
    XL.forEach(x => { x.at = x.f.end; x.f = null; });
    const geo = new T.BufferGeometry(); geo.setAttribute("position", new T.Float32BufferAttribute(POS, 3)); geo.setAttribute("normal", new T.Float32BufferAttribute(NRM, 3)); geo.setAttribute("color", new T.Float32BufferAttribute(CLR, 3));
    geo.setAttribute("aPull", new T.Float32BufferAttribute(PUL, 3)); geo.setIndex(POS.length / 3 > 65535 ? new T.BufferAttribute(new Uint32Array(IDX), 1) : new T.BufferAttribute(new Uint16Array(IDX), 1));
    // дълбочина: далечните влакна и клетки потъмняват (като при СЕМ) — мери се спрямо средата на съсирека
    const U = ctx.xU = { uC: { value: 0 } }, cue = (m, key, pull) => obc(m, key + (real ? 1 : 0), sh => { sh.uniforms.uC = U.uC;
      sh.vertexShader = "attribute vec3 aPull;\nuniform float uC;\nvarying float vDz;\n" + sh.vertexShader.replace("#include <begin_vertex>", "#include <begin_vertex>\n" + (pull ? " transformed += aPull * uC;" : "")).replace("#include <project_vertex>", "#include <project_vertex>\n vDz = (modelViewMatrix * vec4(0.0, 0.0, -4.0, 1.0)).z - mvPosition.z;");
      sh.fragmentShader = "varying float vDz;\n" + sh.fragmentShader.replace("#include <color_fragment>", "#include <color_fragment>\n diffuseColor.rgb *= 1.0 - 0.8 * smoothstep(-3.2, 5.2, vDz);"); });
    const fm = cue(physMat(T, 0xffffff, { vertexColors: true, roughness: 0.74, clearcoat: 0, envMapIntensity: 0.45 }, real), "hsNet", true);
    const net = ctx.xNet = new T.Mesh(geo, fm); net.frustumCulled = false; net.renderOrder = 2; g.add(net); ctx.xNI = IDX.length;
    ctx.xNx = pool(T, g, new T.SphereGeometry(1, 12, 8), cue(physMat(T, COL.node, { roughness: 0.5, clearcoat: 0, emissive: lin(T, COL.node), emissiveIntensity: 0.18 }, real), "hsXl"), XL.length, 2);
    ctx.xRbc = pool(T, g, ctx.rbcGeo, cue(physMat(T, COL.rbc, { roughness: 0.66, clearcoat: real ? 0.1 : 0, clearcoatRoughness: 0.6, envMapIntensity: 0.45 }, real), "hsXr"), RC.length, 2); ctx.rbcPools.push(ctx.xRbc); ctx.xRC = RCv; ctx.xRQ = RQ;
    // активирани тромбоцити: неправилни телца ⌀2–3 µm на групи; опънатите нишки излизат от тях
    const PL = ctx.xPL = []; PC.forEach(c => { const n = 2 + (R() < 0.5 ? 1 : 0); for (let m = 0; m < n; m++) { const s = m ? 0.62 + 0.3 * R() : 1; PL.push({ p: V3(c[0] + (m ? (R() - 0.5) * 1.9 : 0), c[1] + (m ? (R() - 0.5) * 1.9 : 0), c[2] + (m ? (R() - 0.5) * 1.3 : 0)), s: V3(1.25 * s, (0.7 + 0.25 * R()) * s, 1.05 * s), q: new T.Quaternion().setFromEuler(new T.Euler(R() * 3, R() * 3, R() * 3)) }); } });
    ctx.xP = pool(T, g, paintGeo(T, lumpy(T, 1, 0, 0, 0, 5, 1, 1, 1, 0.2), COL.plt, 2.6), cue(physMat(T, 0xffffff, { vertexColors: true, roughness: 0.62, clearcoat: real ? 0.12 : 0, clearcoatRoughness: 0.6, envMapIntensity: 0.5 }, real), "hsXp"), PL.length, 3);
    const sc = scaleBar(T, 2, "2 µm", 0.45); if (sc) { sc.position.set(-11.5, -7.6, 4); g.add(sc); }
    let fa = prim[0].pts[1], fd = 1e9; prim.forEach(f => f.pts.forEach(p => { const d = Math.hypot(p.x - 5.5, p.y - 5) + (p.z < -3 ? 9 : 0); if (d < fd) { fd = d; fa = p; } }));
    const near = (L, x, y) => L.reduce((b, c) => Math.hypot(c[0] - x, c[1] - y) - 0.6 * c[2] < Math.hypot(b[0] - x, b[1] - y) - 0.6 * b[2] ? c : b), ra = near(RC, -5, 2.5), pa = near(PC, 2, -2.5);
    ctx.xA = { fib: fa.clone().add(V3(0, 0.5, 0.3)), xl: V3(0, 0, 0), rbc: V3(ra[0], ra[1] + 1.6, ra[2] + 2), plt: V3(pa[0], pa[1] + 1.4, pa[2] + 0.6) };
  }
  function updFib(ctx, V, dt, t) {
    const c = clamp(V.clotStr / 100, 0, 1), f = clamp(V.fibPct / 100, 0, 1), cc = c * (0.95 + 0.05 * Math.sin(t * 0.8)), v = _v[2], A = ctx.xA, nd = 3 * Math.round(ctx.xNI / 3 * f);
    // мрежата расте влакно по влакно ∝ fibPct; ретракцията (∝ clotStr) дърпа всичко към тромбоцитите
    ctx.xU.uC.value = cc; ctx.xNet.geometry.setDrawRange(0, nd); ctx.xNet.visible = nd > 0;
    // XIIIa: маншети на тройните възли, дял ∝ X13Pct
    const x13 = clamp(V.X13Pct / 100, 0, 1), XL = ctx.xXL; let first = true;
    for (let k = 0; k < XL.length; k++) { const x = XL[k]; if (x.at > nd || hash(k) >= x13) continue; ctx.xPull(x.p, v).multiplyScalar(cc).add(x.p); _v.s.set(x.r, 0.2, x.r); putS(ctx.xNx, v, _v.s, x.q); if (first) { A.xl.copy(v); A.xl.y += 0.5; first = false; } }
    endP(ctx.xNx);
    // хванати еритроцити; при ретракция са леко сплескани (∝ clotStr)
    const kR = sstep(0.02, 0.3, Math.max(f, c));
    if (kR > 0.01) for (let k = 0; k < ctx.xRC.length; k++) { const p = ctx.xRC[k]; ctx.xPull(p, v).multiplyScalar(cc).add(p); const s = 3.9 * kR; _v.s.set(s, s * (1 - 0.12 * c), s * (1 - 0.05 * c)); putS(ctx.xRbc, v, _v.s, ctx.xRQ[k]); }
    endP(ctx.xRbc);
    const kP = sstep(0, 0.12, Math.max(f, c)); if (kP > 0.01) for (let k = 0; k < ctx.xPL.length; k++) { const o = ctx.xPL[k]; _v.s.copy(o.s).multiplyScalar(kP); putS(ctx.xP, o.p, _v.s, o.q); }
    endP(ctx.xP);
  }

  // ---------- камера по етапи [x, y, z, r, th, phi] ----------
  const FOC = [[0.78, -0.16, 0.14, 2.85, 1.0, 1.25], [0, 1.4, 0, 22, 0.5, 1.2], [2.5, 2.4, -0.8, 17, 0.22, 1.1], [-16.5, 3.4, -1.8, 20.5, 0.16, 1.1],
    [18.5, 4.2, -1.8, 25, -0.16, 1.1], [3, 1.0, 0, 15.5, 0.3, 1.36], [0, 1.6, 0, 21, -0.45, 1.16]];
  const PH = [1.0, 1.02, 1.25, 1.4, 1.4, 1.25, 1.02], PHT = { 1: 0.98, 6: -0.95 };   // телефон: съдът се гледа по-откъм края, за да запълни високия кадър

  // ---------- изграждане ----------
  function build(G, T, ctx, H) {
    H.ctx = ctx; ctx.H = H; ctx.T = T; ctx.dead = false; ctx.real = isReal(); ctx.low = LOW(); tmp(T); ctx.LV = {}; ctx.si = -1; ctx.lk = null; ctx.zt = 1; ctx.t = 0; ctx.zF = new T.Vector3();
    if (ctx.real && typeof MK !== "undefined" && MK.env) { try { G.scene.environment = MK.env(T, G.ren); } catch (e) { /* без среда */ } }
    G.ren.toneMappingExposure = ctx.real ? 1.05 : 1.12;
    const wrapEl = G.cv.parentElement, msg = document.createElement("div"); msg.style.cssText = "position:absolute;inset:0;display:flex;align-items:center;justify-content:center;color:var(--muted);pointer-events:none;z-index:1"; msg.textContent = TT(TX.load); wrapEl.appendChild(msg); ctx.msg = msg;
    ctx.rbcPools = []; ctx.thrPools = []; ctx.rbcGeo = rbcGeo(T); ctx.pltBase = pltGeo(T); ctx.pltM = pltMat(T, ctx.real, false);
    buildBody(ctx, T, G); buildArt(ctx, T, G); buildPlt(ctx, T, G); buildMem(ctx, T, G); buildFbg(ctx, T, G); buildFib(ctx, T, G);
    loadRbc(ctx, T);
    if (ctx.real) ld(ctx, T, "m/mol/thr_x.txt").then(geo => { if (!geo) return; if (ctx.dead) { geo.dispose(); return; } geo.computeVertexNormals(); recolor(T, geo, COL.thr); ctx.thrPools.forEach(P => { P.m.geometry = geo; }); ctx.thrGeo.dispose(); ctx.thrGeo = geo; })
      .catch(e => { if (!ctx.dead) console.warn("hemost-3d: thrombin", e && e.message); });
    if (ctx.real) realFactors(ctx, T);
    ctx.labP = []; for (let k = 0; k < 6; k++) ctx.labP.push(["", new T.Vector3()]); ctx.labOut = [];
    ctx.V = { IIa: 0, Tpeak: 0, Xa: 0, IXa: 0, fibPct: 0, fibGL: 0, plugPct: 0, spasmPct: 0, X13Pct: 0, plsPct: 0, ddimer: 0, clotStr: 0, clotTime: NaN, loss: 0, PT: 12, INR: 1, aPTT: 30, TT: 16, BT: 2.5, ATact: 100,
      plt: 250, pf: 100, fbg: 3, rate: 0, bl: 0, t0: null, l0: 0 };
    if (window.__HEMOST_DBG) window.__hemostDbg = { ctx, T };
  }
  function readState(ctx) {
    let s = null; try { s = ctx.H.get ? ctx.H.get() : null; } catch (e) { s = null; } if (!s || !isFinite(s.plugPct)) s = MOCK();
    const V = ctx.V, p = s.p || P0, f = (x, d) => (isFinite(x) ? +x : d);
    V.IIa = f(s.IIa, 0); V.Tpeak = f(s.Tpeak, 0); V.Xa = f(s.Xa, 0); V.IXa = f(s.IXa, 0); V.fibPct = f(s.fibPct, 0); V.fibGL = f(s.fibGL, 0); V.plugPct = f(s.plugPct, 0); V.spasmPct = f(s.spasmPct, 0);
    V.X13Pct = f(s.X13Pct, 0); V.plsPct = f(s.plsPct, 0); V.ddimer = f(s.ddimer, 0); V.clotStr = f(s.clotStr, 0); V.clotTime = s.clotTime; V.loss = f(s.loss, 0);
    V.PT = f(s.PT, 12); V.INR = f(s.INR, 1); V.aPTT = f(s.aPTT, 30); V.TT = f(s.TT, 16); V.BT = f(s.BT, 2.5); V.ATact = f(s.ATact, 100); V.plt = f(p.plt, 250); V.pf = f(p.pf, 100); V.fbg = f(p.fbg, 3);
    // скорост на кървене (само за визията): Δloss/Δt между отчитанията на модела, изгладена
    const t = f(s.t, NaN);
    if (isFinite(t)) { if (V.t0 == null || t < V.t0 - 1e-6 || V.loss < V.l0 - 1e-6) { V.t0 = t; V.l0 = V.loss; } else if (t - V.t0 > 0.25) { const r = (V.loss - V.l0) / (t - V.t0); V.rate += (r - V.rate) * 0.6; V.t0 = t; V.l0 = V.loss; } }
    V.bl = clamp(V.rate / 0.45, 0, 1); return V;
  }
  function setLevel(ctx, i, key) {
    const prev = ctx.lk; Object.keys(ctx.LV).forEach(k => { ctx.LV[k].g.visible = k === key; });
    if (prev && prev !== key) { const dp = DEPTH[key] - DEPTH[prev]; ctx.z0 = dp > 0 ? 0.3 : dp < 0 ? 2.4 : 0.6; ctx.zt = 0; } else if (!prev) ctx.zt = 1;
    ctx.lk = key; ctx.si = i; const f = FOC[i]; ctx.zF.set(f[0], f[1], f[2]);
    const el = ctx.G.cv.closest(".stage-card"), lg = el && el.querySelector(".legend");
    if (lg) lg.innerHTML = legRows(i, key).map(([c, l, sh0]) => `<span><i class="${sh0 || "dot"}" style="background:${c}"></i>${TT(l)}</span>`).join("");
    creditVis(ctx);
  }
  function label(ctx, txt, grp, local) { if (ctx.nl >= ctx.nlMax || !local) return; const L0 = ctx.labP[ctx.nl++]; L0[0] = txt; L0[1].copy(local); grp.localToWorld(L0[1]); ctx.labOut.push(L0); }
  function update(ctx, i, u, dt) {
    if (!ctx.LV) return; const V = readState(ctx), t = (ctx.t += dt), key = i === 5 && u >= U6 ? "fib" : LVL[i];
    if (i !== ctx.si || key !== ctx.lk) setLevel(ctx, i, key);
    const lv = ctx.LV[key];
    if (ctx.zt < 1) { ctx.zt = Math.min(1, ctx.zt + dt / 1.25); const e = 1 - Math.pow(1 - ctx.zt, 3), kz = ctx.z0 + (1 - ctx.z0) * e; lv.g.scale.setScalar(kz); lv.g.position.copy(ctx.zF).multiplyScalar(1 - kz); }
    else { lv.g.scale.setScalar(1); lv.g.position.set(0, 0, 0); }
    if (key === "body") updBody(ctx, V, dt, t); else if (key === "art") updArt(ctx, V, dt, t, i); else if (key === "plt") updPlt(ctx, V, dt, t);
    else if (key === "mem") updMem(ctx, V, dt, t, i); else if (key === "fbg") updFbg(ctx, V, dt, t); else updFib(ctx, V, dt, t);
    // етикети (≤5, на телефон ≤4; само след края на зуума)
    ctx.labOut.length = 0; ctx.nl = 0; ctx.nlMax = narrow() ? 4 : 5; if (ctx.zt < 0.92) return; lv.g.updateMatrixWorld(true); const g = lv.g;
    if (key === "body") { if (ctx.bA) { label(ctx, TT(LB.wound), ctx.bR, ctx.bA.wound); if (V.loss > 0.05) label(ctx, TT(LB.pool), ctx.bR, ctx.bA.pool); } }
    else if (key === "art" && i === 1) { const A = ctx.aA; label(ctx, TT(LB.vc), g, A.vc); label(ctx, TT(LB.et), g, A.et); label(ctx, TT(LB.tf), g, A.tf); label(ctx, TT(LB.col), g, A.col); label(ctx, TT(LB.rbc), g, A.rbc); }
    else if (key === "art") { const A = ctx.aA; if (V.fibPct > 5) label(ctx, TT(LB.clot), g, A.plug); if (V.plsPct > 1) label(ctx, TT(LB.pls), g, A.pls); if (V.ddimer > 1) label(ctx, TT(LB.dd), g, A.dd); label(ctx, TT(LB.rbc), g, A.rbc); label(ctx, TT(LB.col), g, A.col); }
    else if (key === "plt") { const A = ctx.pA; label(ctx, TT(LB.plt), g, A.plt); label(ctx, "vWF", g, A.vwf); if (V.plugPct > 25) label(ctx, "GPIIb/IIIa", g, A.gp); if (V.plugPct > 5) label(ctx, "ADP, TXA₂", g, A.adp); label(ctx, TT(LB.col), g, A.col); }
    else if (key === "mem" && i === 3) { const A = ctx.mA; label(ctx, "TF·VIIa", g, A.tfv); label(ctx, "Xa", g, A.xa); if (V.IXa > 0.05) label(ctx, "IXa", g, A.ixa); if (V.Xa > 0.3) label(ctx, "TFPI", g, A.tfpi); if (V.IIa > 1) label(ctx, TT(LB.thr), g, A.thr); }
    else if (key === "mem") { const A = ctx.mA; label(ctx, TT(LB.ps), g, A.ps); label(ctx, TT(LB.ten), g, A.ten); label(ctx, TT(LB.pro), g, A.pro); if (V.IIa > 1) label(ctx, TT(LB.thr), g, A.thr2); label(ctx, "Ca²⁺", g, A.ca); }
    else if (key === "fbg") { const A = ctx.fbA, f = ctx.fbT; label(ctx, TT(f < 0.45 ? LB.fbg : LB.mono), g, A.mono); if (f < 0.86) label(ctx, TT(LB.thr), g, A.thr); label(ctx, TT(LB.pf), g, A.pf); if (V.X13Pct > 10) label(ctx, "XIIIa", g, A.xl); if (f > 0.42 && f < 0.75) label(ctx, TT(LB.fpa), g, A.fp); }
    else { const A = ctx.xA, g = ctx.xG; label(ctx, TT(LB.fib), g, A.fib); if (V.X13Pct > 10) label(ctx, TT(LB.xl), g, A.xl); if (V.clotStr > 10) label(ctx, TT(LB.rbc1), g, A.rbc); label(ctx, TT(LB.plt), g, A.plt); }
  }
  function stats(ctx, i) {
    const V = ctx.V; if (!V) return [];
    const ct = isFinite(V.clotTime) ? fx(V.clotTime, 0) + " s" : TT(LB.noclot), pc = x => fx(x, 0) + " %";
    if (i === 0) return [[TT(LB.loss), fx(V.loss, 1) + " " + TT(LB.mlrel)], [TT(LB.bleed), pc(V.bl * 100)], [TT(LB.clotS), pc(V.clotStr)], [TT(LB.ct), ct]];
    if (i === 1) return [[TT(LB.spasm), pc(V.spasmPct)], [TT(LB.plug), pc(V.plugPct)], [TT(LB.loss), fx(V.loss, 1) + " " + TT(LB.mlrel)]];
    if (i === 2) return [[TT(LB.plug), pc(V.plugPct)], [TT(LB.pltc), fx(V.plt, 0) + " ×10⁹/L"], ["BT", fx(V.BT, 1) + " " + TT(LB.min)]];
    if (i === 3) return [["Xa", fx(V.Xa, 2)], ["IXa", fx(V.IXa, 2)], [TT(LB.thrS), fx(V.IIa, 0) + " nM"]];
    if (i === 4) return [[TT(LB.thrS), fx(V.IIa, 0) + " nM"], [TT(LB.peak), fx(V.Tpeak, 0) + " nM"], [TT(LB.at), pc(V.ATact)]];
    if (i === 5) return [[TT(LB.fibS), fx(V.fibGL, 2) + " g/L (" + pc(V.fibPct) + ")"], ["XIIIa", pc(V.X13Pct)], [TT(LB.clotS), pc(V.clotStr)], [TT(LB.ct), ct]];
    return [[TT(LB.plsS), pc(V.plsPct)], [TT(LB.ddS), fx(V.ddimer, 1)], ["PT / INR", fx(V.PT, 1) + " s / " + fx(V.INR, 2)], ["aPTT", fx(V.aPTT, 0) + " s"], ["TT", fx(V.TT, 0) + " s"]];
  }
  function mkCfg(H, id, h) {
    const nw = narrow();
    return {
      id, title: TX.title, intro: isReal() ? TX.intro : TX.introS, h: h || 460, dur: 7,
      cam: { r: FOC[0][3], th: FOC[0][4], phi: FOC[0][5], target: [FOC[0][0], FOC[0][1], FOC[0][2]], min: 1.5, max: 60, fov: 38 },
      foc: FOC.map((f, k) => (nw ? [f[0] + (k === 3 ? 1.5 : k === 4 ? -1 : 0), f[1], f[2], f[3] * PH[k], k === 3 || k === 4 ? 0 : PHT[k] != null ? PHT[k] : f[4], f[5]] : f)),
      legend: legRows(0, "body"), stages: STG,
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
      G.scene.traverse(o => { if (o.geometry && !seen.has(o.geometry)) { seen.add(o.geometry); o.geometry.dispose(); } if (o.material) (Array.isArray(o.material) ? o.material : [o.material]).forEach(m => { if (seen.has(m)) return; seen.add(m);
        ["map", "alphaMap", "bumpMap", "normalMap", "roughnessMap"].forEach(k => { const x = m[k]; if (x && !seen.has(x) && !(x.userData && x.userData.keep)) { seen.add(x); x.dispose(); } }); m.dispose(); }); });
      [ctx.pltBase, ctx.rbcGeo, ctx.thrGeo, ctx.fbProc].concat(ctx.mGeo || []).forEach(x => { if (x && !seen.has(x)) x.dispose(); });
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
