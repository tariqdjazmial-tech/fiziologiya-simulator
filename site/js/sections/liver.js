/* ===== liver: черният дроб — кръвоток, жлъчка, билирубин, обмяна и синтез (нова тема) =====
   Спецификация: design/topics/liver/spec.json. Източници: Guyton & Hall, 14 изд., гл. 71
   (черният дроб като орган) и гл. 68–70; Boron & Boulpaep, 3 изд., гл. 46;
   Rodés, Textbook of Hepatology; EASL 2018 (декомпенсирана цироза).
   Модел: функция на хепатоцитите и портално съпротивление → кръвоток, жлъчка, билирубин
   (неконюгиран и конюгиран), глюкоза и гликоген, амоняк и урея, албумин и коагулация.
   Време в часове. */
(function () {
  "use strict";
  const ID = "liver";
  // ---------- МОДЕЛ (чист JS; тест: node design/tools/spec-test.mjs liver) ----------
  const K = {
    Ve: 14,                 // разпределителен обем за билирубина, L
    Vg: 2.52,               // g глюкоза, които вдигат кръвната захар с 1 mmol/L (14 L)
    BIL: 300,               // продукция на билирубин, µmol/ден (≈4 mg/kg/ден)
    CJ: 3000, CJk: 110,     // конюгация (UGT1A1): Vmax µmol/ден и Km µmol/L (резерв ≈10 пъти)
    EX: 6000, EXk: 65,      // жлъчна екскреция (MRP2): Vmax µmol/ден и Km µmol/L;
                            // зависи от f^1,8 — ATP-зависимата помпа страда първа
    kAlt: 0.0015,           // алтернативно отстраняване на неконюгирания, 1/h
    kRen: 0.004,            // конюгираният се излива в урината, 1/h
    QP: 1050, QA: 300,      // портален и артериален кръвоток, mL/min
    PP: 8,                  // портално налягане при нормално съпротивление, mmHg
    NH0: 15, NHk: 15,       // амоняк: база и дял, който зависи от приема, µmol/L
    GNG: 2.2, GNGk: 2.6,    // глюконеогенеза, g/h: база и добавка при изчерпан гликоген
    GLYk: 6, GLY0: 80,      // гликогенолиза, g/h при пълен запас; запас в норма, g
    UPT: 10,                // чернодробно усвояване от системната кръв, g/h на 1 mmol/L над 5,0
    EXT: 0.35,              // дял от порталната глюкоза, уловен при първото преминаване
    PER: 8.2,               // периферно усвояване в норма, g/h
    ALB0: 42, tALB: 480,    // албумин в норма, g/L; време на полуобмяна ≈20 дни
    tPTF: 12, tNH: 1,       // коагулационни фактори (фактор VII) и амоняк, h
    BF: 750,                // жлъчна секреция, mL/ден
    UN: 900,                // азотен товар при нормален прием, mmol N/ден
    sub: 0.05               // вътрешна стъпка, h
  };
  const cl = (x, a, b) => Math.min(b, Math.max(a, x));

  const M = {
    params0() { return { FUN: 100, OBS: 0, HEM: 100, PROT: 100, GLU: 8 }; },

    init(p) {
      const f = cl((p && p.FUN != null ? p.FUN : 100) / 100, 0.02, 1.1);
      return { BG: 5.25, GLY: 72, Bu: 11.9, Bc: 3.3, NH: 30, ALB: K.ALB0, PTF: 100 * Math.min(1, f), t: 0 };
    },

    step(s, p, dt) { if (dt > 0) one(s, p, dt); return s; },

    derived(s, p) {
      const f = cl(p.FUN / 100, 0.02, 1.1), o = cl(p.OBS / 100, 0, 1);
      const R = 1 + 2.4 * Math.pow(1 - Math.min(1, f), 1.5);          // съдово съпротивление в делчето
      const Pp = K.PP * R;                                            // портално налягане, mmHg
      const sh = cl((Pp - 12) / 16, 0, 0.75);                         // порто-системни шънтове
      const feff = f * (1 - sh);                                      // функция, която кръвта наистина среща
      const Qp = K.QP / Math.pow(R, 0.6);
      const Qa = K.QA * (1 + 0.8 * (K.QP - Qp) / K.QP);               // артериален буферен отговор
      const Qt = Qp + Qa;
      const BIL = s.Bu + s.Bc;
      const esc = cl(sh + (1 - sh) * (1 - f) * 0.6, 0, 0.9);          // азот, който подминава цикъла
      const urea = K.UN * (p.PROT / 100) * (1 - esc) / 2 * 0.060;     // g урея/ден (2 N на молекула)
      const BF = K.BF * f * Math.pow(1 - o, 1.2);                     // жлъчка, mL/ден
      const E = cl(0.75 * feff, 0, 0.95), ICG = Qt * E;               // чернодробен клирънс, mL/min
      const INR = cl(Math.pow(Math.max(0.05, s.PTF / 100), -0.75), 1, 9);
      const ONC = 25 * Math.pow(Math.max(0.1, s.ALB / K.ALB0), 1.1);   // онкотично налягане, mmHg
      const ASC = cl((Pp - 12) / 6, 0, 1) * cl((26 - ONC) / 7, 0, 1.2);
      const enc = s.NH > 150 ? 3 : s.NH > 100 ? 2 : s.NH > 60 ? 1 : 0;
      const dx = (INR >= 2 && enc >= 2) ? 5 : ASC > 0.3 ? 4
        : (BIL > 34 && f < 0.6) ? 3
          : (BIL > 34 && s.Bu / Math.max(1, BIL) > 0.75) ? 2
            : BIL > 34 ? 1 : 0;
      return { f, R, Pp, sh, feff, Qp, Qa, Qt, BIL, urea, BF, E, ICG, INR, ONC, ASC, enc, dx,
        Bfrac: 100 * s.Bc / Math.max(1, BIL) };
    }
  };

  // една крачка: вътрешни подстъпки, за да е стабилна при всяко dt
  function one(s, p, dt) {
    const n = Math.max(1, Math.ceil(dt / K.sub)), h = dt / n;
    const f = cl(p.FUN / 100, 0.02, 1.1), o = cl(p.OBS / 100, 0, 1);
    const R = 1 + 2.4 * Math.pow(1 - Math.min(1, f), 1.5);
    const sh = cl((K.PP * R - 12) / 16, 0, 0.75), feff = f * (1 - sh);
    const load = K.BIL * (p.HEM / 100) / 24;                   // µmol/h
    const pr = cl(0.4 + 0.6 * p.PROT / 100, 0.4, 1.15);
    const NHt = K.NH0 + K.NHk * (p.PROT / 100) * (1 + 7 * sh + 1.8 * Math.pow(1 - Math.min(1, f), 2));
    const rA = 1 - Math.exp(-h / K.tALB), rP = 1 - Math.exp(-h / K.tPTF), rN = 1 - Math.exp(-h / K.tNH);
    for (let i = 0; i < n; i++) {
      // --- билирубин ---
      const conj = K.CJ * f * s.Bu / (K.CJk + s.Bu) / 24;
      const excr = K.EX * Math.pow(f, 1.8) * Math.pow(1 - o, 2.2) * s.Bc / (K.EXk + s.Bc) / 24;
      s.Bu = Math.max(0.2, s.Bu + h * ((load - conj) / K.Ve - K.kAlt * s.Bu));
      s.Bc = Math.max(0.1, s.Bc + h * ((conj - excr) / K.Ve - K.kRen * s.Bc));
      // --- глюкоза и гликоген ---
      const dem = cl(1 + 1.2 * (5.0 - s.BG), 0, 3.0);           // сигналът „трябва глюкоза“ (глюкагон/инсулин)
      const gn = K.GNG + K.GNGk * Math.max(0, (K.GLY0 - s.GLY) / K.GLY0);
      const rel = f * (gn + K.GLYk * (s.GLY / K.GLY0)) * dem;   // глюконеогенеза + гликогенолиза, g/h
      const ext = f * K.EXT * p.GLU * cl(s.BG / 5.0, 0.3, 1.4); // улов при първото преминаване, g/h
      const upt = f * K.UPT * Math.max(0, s.BG - 5.0);          // усвояване от системната кръв, g/h
      const per = K.PER * (0.25 + 0.75 * s.BG / 5.0);           // периферно усвояване, g/h
      s.BG = Math.max(1.5, s.BG + h * (p.GLU - ext + rel - upt - per) / K.Vg);
      const dG = f * (ext / Math.max(0.02, f) * f + 0.6 * upt) - f * (K.GLYk * (s.GLY / K.GLY0)) * dem;
      s.GLY = cl(s.GLY + h * dG, 0, 110);
      // --- амоняк, албумин, коагулация ---
      s.NH += (NHt - s.NH) * rN;
      s.ALB += (K.ALB0 * (0.25 + 0.75 * f) * pr - s.ALB) * rA;
      s.PTF += (100 * Math.min(1, f) - s.PTF) * rP;
      s.t += h;
    }
    void feff;
  }
  (window.__M = window.__M || {})[ID] = M;
  if (typeof zRegister !== "function") return;                 // в Node спираме тук
  const T_ = x => (window.T ? window.T(x) : x), EN = (window.__EN = window.__EN || {}), L = (bg, en) => { if (en) EN[bg] = en; return bg; };
  const f2 = (v, d) => (Number.isFinite(v) ? (typeof fmt === "function" ? fmt(v, d) : v.toFixed(d)) : "—").replace("-", "−");
  const C = { bu: "#ff8a65", bc: "#d9480f", bile: "#e8590c", art: "#c8102e", pv: "#1c7ed6", sin: "#cf6f7d",
    cell: "#d8a0ac", nuc: "#6b549e", glc: "#74c0fc", gly: "#1c7ed6", nh: "#9c36b5", ur: "#4dabf7",
    alb: "#c2566b", warn: "#e8590c", ok: "#4dabf7", ink: "rgba(255,255,255," };

  // ---------- СЪСТОЯНИЕ: единственият източник за 3D и 2D ----------
  const S = (window.__S = window.__S || {})[ID] = { p: M.params0(), s: null, t: 0 };
  S.s = M.init(S.p);
  const PRE = {
    norm: { n: L("Здрав черен дроб между храненията", "Healthy liver between meals"), set: {},
      info: L("Между храненията черният дроб изнася около 8 g глюкоза на час — първо от гликогена, после от глюконеогенезата — и така държи кръвната захар постоянна. Едновременно конюгира билирубина, прави жлъчка, превръща амоняка в урея и синтезира албумина.",
        "Between meals the liver exports about 8 g of glucose an hour — first from glycogen, then from gluconeogenesis — and so holds blood sugar steady. At the same time it conjugates bilirubin, makes bile, turns ammonia into urea and synthesises albumin.") },
    fed: { n: L("Два часа след хранене", "Two hours after a meal"), set: { GLU: 40 },
      info: L("От червото пристигат 40 g глюкоза на час право по порталната вена. Черният дроб улавя около две трети от тях още при първото преминаване и ги прибира като гликоген — затова кръвната захар в системното кръвообращение се вдига само до 6–7 mmol/L.",
        "Forty grams of glucose an hour arrive from the gut straight down the portal vein. The liver takes up about two thirds on the first pass and stores it as glycogen — which is why systemic blood sugar rises only to 6–7 mmol/L.") },
    chol: { n: L("Запушен жлъчен път", "An obstructed bile duct"), set: { OBS: 88 },
      info: L("Камък или тумор в общия жлъчен проток. Конюгацията върви, но конюгираният билирубин няма накъде да излезе: връща се в кръвта, оцветява кожата и — понеже е водноразтворим — потъмнява урината. Изпражненията избледняват, защото жлъчка не стига до червото.",
        "A stone or a tumour in the common bile duct. Conjugation continues, but the conjugated bilirubin has nowhere to go: it returns to the blood, colours the skin and, being water-soluble, darkens the urine. The stools turn pale because no bile reaches the gut.") },
    hemo: { n: L("Хемолиза", "Haemolysis"), set: { HEM: 420 },
      info: L("Разпадът на еритроцити дава четирикратен товар билирубин. Черният дроб конюгира каквото може, затова расте неконюгираният дял: жълтеница с бистра урина и нормални изпражнения.",
        "A breakdown of red cells delivers four times the bilirubin load. The liver conjugates what it can, so the unconjugated fraction rises: jaundice with clear urine and normal stools.") },
    cirr: { n: L("Декомпенсирана цироза", "Decompensated cirrhosis"), set: { FUN: 26, PROT: 130 },
      info: L("Остават около четвърт от работещите хепатоцити, а фиброзата вдига порталното налягане над 18 mmHg и отваря шънтове. Албуминът пада, INR расте, амонякът минава покрай цикъла на уреята — асцит и енцефалопатия.",
        "About a quarter of the working hepatocytes remain, while fibrosis raises portal pressure above 18 mmHg and opens shunts. Albumin falls, the INR rises and ammonia bypasses the urea cycle — ascites and encephalopathy.") }
  };
  const KEYS = ["FUN", "OBS", "HEM", "PROT", "GLU"];
  const full = p => { const o = Object.assign(M.params0(), (PRE[p.pre] || {}).set || {}); KEYS.forEach(k => { if (p[k] != null) o[k] = p[k]; }); return o; };

  // ---------- ИЗГЛЕД ----------
  const SL = [
    { k: "FUN", label: L("Работещи хепатоцити", "Working hepatocytes"), min: 5, max: 100, step: 1, value: 100, unit: "%", hint: L("цирозата сваля и функцията, и кръвотока", "cirrhosis lowers both function and flow") },
    { k: "OBS", label: L("Запушване на жлъчния път", "Bile duct obstruction"), min: 0, max: 100, step: 1, value: 0, unit: "%", hint: L("камък или тумор", "a stone or a tumour") },
    { k: "HEM", label: L("Товар с билирубин", "Bilirubin load"), min: 50, max: 600, step: 10, value: 100, unit: "%", hint: L("100 % = 300 µmol/ден", "100 % = 300 µmol/day") },
    { k: "PROT", label: L("Белтък в храната", "Protein in the diet"), min: 0, max: 250, step: 5, value: 100, unit: "%", hint: L("източникът на амоняка", "the source of the ammonia") },
    { k: "GLU", label: L("Глюкоза от червото", "Glucose from the gut"), min: 0, max: 60, step: 2, value: 8, unit: L("g/час", "g/hour"), hint: L("0 = гладуване, 8 = между храненията", "0 = fasting, 8 = between meals") }
  ];
  const TX = {
    pv: L("портална вена", "portal vein"), art: L("чернодробна артерия", "hepatic artery"), sin: L("синусоид", "sinusoid"),
    bile: L("жлъчка", "bile"), bu: L("неконюгиран", "unconjugated"), bc: L("конюгиран", "conjugated"),
    glc: L("глюкоза", "glucose"), gly: L("гликоген", "glycogen"), nh: L("амоняк", "ammonia"), ur: L("урея", "urea"),
    alb: L("албумин", "albumin"), th: "h", mm: "mmol/L", um: "µmol/L", gl: "g/L", mmin: "mL/min", mhg: "mmHg",
    gd: L("g/ден", "g/day"), md: L("mL/ден", "mL/day"), gr: "g", pc: "%",
    flow: L("Кръвоток", "Blood flow"), stores: L("Запас и захар", "Store and sugar"),
    tbil: L("Общ билирубин", "Total bilirubin"),
    dx: [L("нормална чернодробна функция", "normal liver function"), L("холестазна жълтеница", "cholestatic jaundice"),
      L("хемолитична жълтеница", "haemolytic jaundice"), L("чернодробна жълтеница", "hepatocellular jaundice"),
      L("портална хипертония с асцит", "portal hypertension with ascites"), L("чернодробна недостатъчност", "liver failure")]
  };

  // ---------- информационна графика: кръвоток и делче вляво, показатели вдясно ----------
  function draw(g) {
    const s = S.s, P = S.p, d = M.derived(s, P), W = C.ink;
    g.fillStyle = "#16181c"; g.fillRect(0, 0, 640, 300); g.textBaseline = "alphabetic"; g.textAlign = "left"; g.lineJoin = "round"; g.lineCap = "round";
    g.fillStyle = W + ".14)"; g.fillRect(330, 14, 1, 272);

    // --- вляво: двойното кръвоснабдяване и жлъчният отток ---
    g.font = "600 11.5px Commissioner, sans-serif"; g.fillStyle = W + ".82)"; g.fillText(T_(TX.flow), 16, 24);
    const lobe = { x: 112, y: 54, w: 150, h: 104 };
    g.fillStyle = "rgba(216,160,172,.16)"; g.fillRect(lobe.x, lobe.y, lobe.w, lobe.h);
    g.strokeStyle = "rgba(216,160,172,.5)"; g.lineWidth = 1.2; g.strokeRect(lobe.x + 0.5, lobe.y + 0.5, lobe.w - 1, lobe.h - 1);
    // работещата част на паренхима
    g.fillStyle = "rgba(216,160,172,.42)"; g.fillRect(lobe.x, lobe.y + lobe.h * (1 - d.f), lobe.w, lobe.h * d.f);
    g.font = "10.5px Commissioner, sans-serif"; g.fillStyle = W + ".62)"; g.textAlign = "center";
    g.fillText(f2(100 * d.f, 0) + " %", lobe.x + lobe.w / 2, lobe.y + lobe.h / 2 + 4); g.textAlign = "left";

    const pipe = (x, y, w, lab, val, col, unit) => {
      g.strokeStyle = col; g.lineWidth = Math.max(1.6, w);
      g.beginPath(); g.moveTo(x, y); g.lineTo(lobe.x, y); g.stroke();
      g.beginPath(); g.moveTo(lobe.x, y); g.lineTo(lobe.x - 7, y - 4); g.lineTo(lobe.x - 7, y + 4); g.closePath(); g.fillStyle = col; g.fill();
      g.font = "10px Commissioner, sans-serif"; g.fillStyle = W + ".55)"; g.fillText(T_(lab), 16, y - 7);
      g.font = "600 11.5px Commissioner, sans-serif"; g.fillStyle = W + ".9)"; g.fillText(f2(val, 0) + " " + T_(unit), 16, y + 7);
    };
    pipe(16, 78, 2 + 7 * d.Qp / K.QP, TX.pv, d.Qp, C.pv, TX.mmin);
    pipe(16, 134, 2 + 4 * d.Qa / K.QA, TX.art, d.Qa, C.art, TX.mmin);
    // жлъчка надясно от делчето
    g.strokeStyle = C.bile; g.lineWidth = Math.max(1.2, 1 + 4 * d.BF / K.BF);
    g.beginPath(); g.moveTo(lobe.x + lobe.w, 106); g.lineTo(lobe.x + lobe.w + 44, 106); g.stroke();
    if (P.OBS > 4) {   // запушването е преграда, не липсваща тръба
      g.strokeStyle = W + ".85)"; g.lineWidth = 2.4;
      const bx = lobe.x + lobe.w + 26;
      g.beginPath(); g.moveTo(bx, 99); g.lineTo(bx, 113); g.stroke();
    }
    g.font = "10px Commissioner, sans-serif"; g.fillStyle = W + ".55)"; g.fillText(T_(TX.bile), lobe.x + lobe.w + 6, 96);
    g.font = "600 11.5px Commissioner, sans-serif"; g.fillStyle = W + ".9)"; g.fillText(f2(d.BF, 0) + " " + T_(TX.md), lobe.x + lobe.w - 36, 128);
    // портално налягане
    g.font = "10.5px Commissioner, sans-serif"; g.fillStyle = W + ".55)"; g.fillText(T_(L("Портално налягане", "Portal pressure")), 16, 184);
    g.fillStyle = W + ".07)"; g.fillRect(16, 190, 296, 11);
    g.fillStyle = "rgba(28,126,214,.22)"; g.fillRect(16, 190, 296 * 10 / 30, 11);
    g.fillStyle = d.Pp > 12 ? C.warn : C.pv; g.fillRect(16, 190, Math.max(2, 296 * Math.min(1, d.Pp / 30)), 11);
    g.font = "600 11.5px Commissioner, sans-serif"; g.fillStyle = d.Pp > 12 ? C.warn : W + ".92)"; g.textAlign = "right";
    g.fillText(f2(d.Pp, 1) + " " + TX.mhg, 312, 186); g.textAlign = "left";

    // запас гликоген и кръвна захар
    g.font = "10.5px Commissioner, sans-serif"; g.fillStyle = W + ".55)"; g.fillText(T_(TX.stores), 16, 224);
    const bar = (y, lab, val, max, col, unit, dg) => {
      g.fillStyle = W + ".07)"; g.fillRect(16, y, 296, 11);
      g.fillStyle = col; g.fillRect(16, y, Math.max(2, 296 * Math.min(1, val / max)), 11);
      g.font = "10px Commissioner, sans-serif"; g.fillStyle = W + ".55)"; g.fillText(T_(lab), 16, y - 3);
      g.font = "600 11px Commissioner, sans-serif"; g.fillStyle = W + ".9)"; g.textAlign = "right";
      g.fillText(f2(val, dg) + " " + T_(unit), 312, y - 3); g.textAlign = "left";
    };
    bar(244, TX.gly, s.GLY, 110, C.gly, TX.gr, 0);
    bar(278, TX.glc, s.BG, 10, s.BG < 3.9 || s.BG > 7.8 ? C.warn : C.glc, TX.mm, 1);

    // --- вдясно: билирубин, албумин, INR, амоняк ---
    const rx = 350, rw = 274;
    g.font = "600 11.5px Commissioner, sans-serif"; g.fillStyle = W + ".82)"; g.fillText(T_(TX.tbil), rx, 24);
    // стълб от двата дяла
    const tot = Math.max(1, d.BIL), hmax = 92, sc = Math.min(1, 60 / tot);
    const hu = hmax * Math.min(1, s.Bu / Math.max(34, tot)) * (tot > 34 ? 1 : sc * tot / 34 + 0.0);
    void hu;
    const colW = 52, cy = 128;
    const pu = Math.min(1, s.Bu / Math.max(34, tot)), pc = Math.min(1, s.Bc / Math.max(34, tot));
    g.fillStyle = C.bu; g.fillRect(rx, cy - hmax * pu, colW, hmax * pu);
    g.fillStyle = C.bc; g.fillRect(rx + colW + 12, cy - hmax * pc, colW, hmax * pc);
    g.font = "9.5px Commissioner, sans-serif"; g.fillStyle = W + ".55)";
    g.fillText(T_(TX.bu), rx, cy + 14); g.fillText(T_(TX.bc), rx + colW + 12, cy + 14);
    g.font = "600 13px Commissioner, sans-serif"; g.fillStyle = d.BIL > 34 ? C.warn : W + ".92)";
    g.fillText(f2(d.BIL, 0) + " " + T_(TX.um), rx + 2 * colW + 30, cy - 40);
    g.font = "10.5px Commissioner, sans-serif"; g.fillStyle = W + ".5)";
    g.fillText(T_(L("норма 5–17", "normal 5–17")), rx + 2 * colW + 30, cy - 24);
    g.fillText(f2(d.Bfrac, 0) + " % " + T_(TX.bc), rx + 2 * colW + 30, cy - 8);

    const rows = [
      [L("Албумин", "Albumin"), s.ALB, 35, 50, 55, TX.gl, C.alb, 0],
      [L("INR", "INR"), d.INR, 0.8, 1.2, 6, "", C.ur, 2],
      [L("Амоняк", "Ammonia"), s.NH, 15, 45, 200, TX.um, C.nh, 0],
      [L("Урея", "Urea"), d.urea, 18, 35, 40, TX.gd, C.ur, 0]
    ];
    rows.forEach((r, i) => {
      const y = 170 + i * 30, w = rw;
      g.font = "10.5px Commissioner, sans-serif"; g.fillStyle = W + ".6)"; g.fillText(T_(r[0]), rx, y - 4);
      g.fillStyle = W + ".07)"; g.fillRect(rx, y, w, 10);
      g.fillStyle = "rgba(77,171,247,.18)"; g.fillRect(rx + w * r[2] / r[4], y, w * (r[3] - r[2]) / r[4], 10);
      g.fillStyle = r[6]; g.fillRect(rx, y, Math.max(2, w * Math.min(1, r[1] / r[4])), 10);
      const bad = r[1] < r[2] || r[1] > r[3];
      g.font = "600 11.5px Commissioner, sans-serif"; g.fillStyle = bad ? C.warn : W + ".92)"; g.textAlign = "right";
      g.fillText(f2(r[1], r[7]) + (r[5] ? " " + T_(r[5]) : ""), rx + w, y - 4); g.textAlign = "left";
    });
    g.font = "600 12px Commissioner, sans-serif"; g.fillStyle = d.dx === 0 ? C.ok : C.warn;
    g.fillText(T_(TX.dx[d.dx]), rx, 292);
    g.font = "10.5px Commissioner, sans-serif"; g.fillStyle = W + ".5)"; g.textAlign = "right";
    g.fillText(f2(s.t, 0) + " " + TX.th, rx + rw, 292); g.textAlign = "left";
  }

  function stats() {
    const s = S.s, P = S.p, d = M.derived(s, P);
    const a = [
      [L("Общ билирубин", "Total bilirubin"), f2(d.BIL, 0) + " µmol/L"],
      [L("Конюгиран дял", "Conjugated fraction"), f2(d.Bfrac, 0) + " %"],
      [L("Кръвоток през черния дроб", "Liver blood flow"), f2(d.Qt, 0) + " mL/min"],
      [L("Портално налягане", "Portal pressure"), f2(d.Pp, 1) + " mmHg"],
      [L("Порто-системен шънт", "Porto-systemic shunt"), f2(100 * d.sh, 0) + " %"],
      [L("Жлъчка", "Bile"), f2(d.BF, 0) + " " + T_(TX.md)],
      [L("Кръвна захар", "Blood sugar"), f2(s.BG, 1) + " mmol/L"],
      [L("Гликоген в черния дроб", "Liver glycogen"), f2(s.GLY, 0) + " g"],
      [L("Амоняк", "Ammonia"), f2(s.NH, 0) + " µmol/L"],
      [L("Урея", "Urea"), f2(d.urea, 0) + " " + T_(TX.gd)],
      [L("Албумин", "Albumin"), f2(s.ALB, 0) + " g/L"],
      [L("Онкотично налягане", "Oncotic pressure"), f2(d.ONC, 0) + " mmHg"],
      [L("INR", "INR"), f2(d.INR, 2)],
      [L("Време", "Time"), f2(s.t, 0) + " " + TX.th]
    ];
    return a.map(x => [T_(x[0]), x[1]]);
  }

  function note() {
    const s = S.s, P = S.p, d = M.derived(s, P);
    const bil = f2(d.BIL, 0), frac = f2(d.Bfrac, 0);
    if (d.dx === 5) return T_(L(
      "INR е " + f2(d.INR, 2) + ", амонякът " + f2(s.NH, 0) + " µmol/L, албуминът " + f2(s.ALB, 0) + " g/L. Това е чернодробна недостатъчност: синтезът е спрял, а азотът подминава цикъла на уреята през шънтовете. Коагулопатията не се лекува с витамин K — факторите просто не се правят.",
      "The INR is " + f2(d.INR, 2) + ", ammonia " + f2(s.NH, 0) + " µmol/L and albumin " + f2(s.ALB, 0) + " g/L. This is liver failure: synthesis has stopped and nitrogen bypasses the urea cycle through the shunts. The coagulopathy does not answer to vitamin K — the factors are simply not being made."));
    if (d.dx === 4) return T_(L(
      "Порталното налягане е " + f2(d.Pp, 1) + " mmHg, а онкотичното " + f2(d.ONC, 0) + " mmHg. Високото налягане изтласква течност, ниският албумин не я връща — това е асцитът. Над 12 mmHg се отварят и варици.",
      "Portal pressure is " + f2(d.Pp, 1) + " mmHg and the oncotic pressure " + f2(d.ONC, 0) + " mmHg. The high pressure pushes fluid out and the low albumin fails to pull it back — that is ascites. Above 12 mmHg varices open as well."));
    if (d.dx === 1) return T_(L(
      "Билирубинът е " + bil + " µmol/L и " + frac + " % от него е конюгиран — водноразтворим, затова урината е тъмна, а изпражненията бледи. Жлъчката е " + f2(d.BF, 0) + " mL/ден. Блокът е след конюгацията.",
      "Bilirubin is " + bil + " µmol/L and " + frac + " % of it is conjugated — water-soluble, so the urine is dark and the stools pale. Bile output is " + f2(d.BF, 0) + " mL/day. The block lies after conjugation."));
    if (d.dx === 2) return T_(L(
      "Билирубинът е " + bil + " µmol/L, но само " + frac + " % е конюгиран. Неконюгираният е свързан с албумина, не минава в урината — жълтеница с бистра урина означава товар или липса на конюгация, не запушване.",
      "Bilirubin is " + bil + " µmol/L, yet only " + frac + " % is conjugated. The unconjugated form is bound to albumin and does not enter the urine — jaundice with clear urine means a load or a missing conjugation step, not an obstruction."));
    if (d.dx === 3) return T_(L(
      "Билирубинът е " + bil + " µmol/L при " + f2(100 * d.f, 0) + " % работещи хепатоцити: качват се и двата дяла, защото страдат и поемането, и конюгацията, и излъчването. Урея " + f2(d.urea, 0) + " g/ден, INR " + f2(d.INR, 2) + ".",
      "Bilirubin is " + bil + " µmol/L with " + f2(100 * d.f, 0) + " % of hepatocytes working: both fractions rise, because uptake, conjugation and excretion all suffer. Urea " + f2(d.urea, 0) + " g/day, INR " + f2(d.INR, 2) + "."));
    if (s.BG < 3.9) return T_(L(
      "Кръвната захар е " + f2(s.BG, 1) + " mmol/L при " + f2(s.GLY, 0) + " g гликоген. Черният дроб е единственият орган, който връща глюкоза в кръвта: падне ли функцията му или се изчерпи запасът, хипогликемията идва бързо.",
      "Blood sugar is " + f2(s.BG, 1) + " mmol/L with " + f2(s.GLY, 0) + " g of glycogen. The liver is the only organ that returns glucose to the blood: if its function falls or the store empties, hypoglycaemia follows quickly."));
    return T_(L(
      "Кръвоток " + f2(d.Qt, 0) + " mL/min, жлъчка " + f2(d.BF, 0) + " mL/ден, билирубин " + bil + " µmol/L, урея " + f2(d.urea, 0) + " g/ден, албумин " + f2(s.ALB, 0) + " g/L. Черният дроб смогва на всичките си задачи.",
      "A blood flow of " + f2(d.Qt, 0) + " mL/min, " + f2(d.BF, 0) + " mL of bile a day, a bilirubin of " + bil + " µmol/L, " + f2(d.urea, 0) + " g of urea a day and an albumin of " + f2(s.ALB, 0) + " g/L. The liver keeps up with all of its tasks."));
  }

  const tw = h => { const b = h.length ? h[h.length - 1][0] : 0; return [Math.max(0, b - 168), Math.max(24, b)]; };
  const plots = [
    { f: (p, R, h) => { const x = h.map(a => a[0]), tx = tw(h), hi = Math.max(40, ...h.map(a => a[1] + a[2]));
      return { xmin: tx[0], xmax: tx[1], ymin: 0, ymax: hi * 1.12, xlabel: TX.th, ylabel: T_(TX.um),
        series: [{ x, y: h.map(a => a[1] + a[2]), color: C.bu, width: 2.4 },
          { x, y: h.map(a => a[2]), color: C.bc, width: 2 },
          { x: tx, y: [17, 17], color: "rgba(255,255,255,.28)", width: 1 }] }; } },
    { f: (p, R, h) => { const x = h.map(a => a[0]), tx = tw(h);
      return { xmin: tx[0], xmax: tx[1], ymin: 0, ymax: 9, xlabel: TX.th, ylabel: T_(TX.mm),
        series: [{ x, y: h.map(a => a[3]), color: C.glc, width: 2.4 },
          { x, y: h.map(a => a[4] / 14), color: C.gly, width: 2 },
          { x: tx, y: [3.9, 3.9], color: "rgba(255,255,255,.28)", width: 1 }] }; } }
  ];

  /*GEN:BEGIN*/
const tests=[
 {q:L("Колко кръв минава през черния дроб и откъде идва тя?","How much blood passes through the liver, and where does it come from?"),
  opts:[L("350 mL/min, колкото през единия бъбрек","350 mL/min, as much as through one kidney"),L("1350 mL/min: 1050 от порталната вена и 300 от чернодробната артерия","1350 mL/min: 1050 from the portal vein and 300 from the hepatic artery"),L("1350 mL/min, всичките от чернодробната артерия","1350 mL/min, all of it from the hepatic artery"),L("5000 mL/min, целият сърдечен дебит","5000 mL/min, the whole cardiac output")],a:1,lvl:"R",stg:1,
  why:[L("Това е редът на бъбречния кръвоток за единия бъбрек; черният дроб получава четири пъти повече.","That is the order of renal blood flow for one kidney; the liver receives four times more."),
   L("Вярно: около 27 % от сърдечния дебит, три четвърти от обема по порталната вена.","Correct: about 27 % of the cardiac output, three quarters of the volume down the portal vein."),
   L("Артерията носи само около четвърт от обема, макар и половината кислород.","The artery brings only about a quarter of the volume, though half the oxygen."),
   L("Целият дебит минава през белите дробове, не през черния.","The whole output passes through the lungs, not the liver.")],
  expl:L("Порталната вена дава обема, артерията — кислорода. Затова черният дроб понася добре загубата на единия източник, но не и на двата.","The portal vein supplies the volume, the artery the oxygen. That is why the liver tolerates the loss of one source well, but not of both.")},
 {q:L("Порталният кръвоток пада наполовина. Какво прави чернодробната артерия?","Portal blood flow halves. What does the hepatic artery do?"),
  opts:[L("Не се променя — тя се управлява само от симпатикуса","Nothing — it is driven only by the sympathetic nerves"),L("Свива се, за да пази налягането в делчето","It constricts, to protect the pressure inside the lobule"),L("Разширява се и увеличава потока си (артериален буферен отговор)","It dilates and raises its own flow (the hepatic arterial buffer response)"),L("Затваря се напълно, докато порталният поток се върне","It closes completely until portal flow returns")],a:2,lvl:"U",stg:1,
  why:[L("Симпатикусът влияе, но буферният отговор е местен и работи и в денервиран черен дроб.","The sympathetic nerves matter, but the buffer response is local and works in a denervated liver too."),
   L("Свиване би добавило исхемия към вече намаления приток.","Constriction would add ischaemia to an already reduced supply."),
   L("Вярно: аденозинът се натрупва, когато порталният поток го отмива по-бавно, и разширява артериолата.","Correct: adenosine accumulates when the slower portal flow washes it away less, and dilates the arteriole."),
   L("Пълно затваряне би убило паренхима за минути.","A complete closure would kill the parenchyma within minutes.")],
  expl:L("Буферният отговор компенсира до около половината от загубения портален поток. Обратното не важи: черният дроб не може да регулира самия портален приток, защото той идва от червото.","The buffer response makes up about half of the lost portal flow. The reverse does not hold: the liver cannot regulate portal inflow itself, because it arrives from the gut.")},
 {q:L("В чернодробното делче накъде тече жлъчката спрямо кръвта?","In the hepatic lobule, which way does bile flow relative to the blood?"),
  opts:[L("В обратна посока: кръвта към централната вена, жлъчката към порталната триада","The opposite way: blood towards the central vein, bile towards the portal triad"),L("Жлъчката не тече в делчето, а се прави в жлъчния мехур","Bile does not flow in the lobule; it is made in the gallbladder"),L("В същата посока: и двете към порталната триада","The same way: both towards the portal triad"),L("В същата посока: и двете към централната вена","The same way: both towards the central vein")],a:0,lvl:"R",stg:2,
  why:[L("Вярно: двата потока са срещуположни, разделени само от мембраната на хепатоцита.","Correct: the two streams run against each other, separated only by the hepatocyte membrane."),
   L("Жлъчният мехур само събира и сгъстява жлъчката; прави я хепатоцитът.","The gallbladder only collects and concentrates bile; the hepatocyte makes it."),
   L("Кръвта влиза от триадата, а не излиза към нея.","Blood enters from the triad, it does not leave towards it."),
   L("Тогава жлъчката щеше да се излива във вената — точно това става при запушване и прави жълтеницата.","Bile would then pour into the vein — which is exactly what happens in obstruction and causes jaundice.")],
  expl:L("Каналикулът е просто цепнатина между два съседни хепатоцита, запечатана с плътни връзки. Пропуснат ли те, конюгираният билирубин минава право в кръвта.","The canaliculus is simply a cleft between two neighbouring hepatocytes, sealed by tight junctions. If those leak, conjugated bilirubin passes straight into the blood.")},
 {q:L("Коя зона на делчето страда първа при шок и при предозиране с парацетамол?","Which zone of the lobule suffers first in shock and in paracetamol overdose?"),
  opts:[L("Зона 1, до порталната триада","Zone 1, next to the portal triad"),L("Зона 2, по средата","Zone 2, in the middle"),L("Зона 3, около централната вена","Zone 3, around the central vein"),L("И трите еднакво","All three equally")],a:2,lvl:"U",stg:2,
  why:[L("Зона 1 получава кръвта първа и е най-богата на кислород; тя прави глюконеогенезата.","Zone 1 receives the blood first and is the richest in oxygen; it carries out gluconeogenesis."),
   L("Зона 2 е преходна и страда след зона 3.","Zone 2 is transitional and suffers after zone 3."),
   L("Вярно: там кислородът е най-малко, а ензимите на цитохром P450 — най-много.","Correct: oxygen is lowest there and the cytochrome P450 enzymes are most abundant."),
   L("Градиентът на кислород по синусоида прави зоните различни по устойчивост.","The oxygen gradient along the sinusoid makes the zones differ in resistance.")],
  expl:L("Затова хистологията на исхемичния черен дроб и на парацетамоловата некроза е централолобуларна — CYP2E1 стои в зона 3 и прави токсичния NAPQI точно там, където глутатионът свършва пръв.","That is why the histology of the ischaemic liver and of paracetamol necrosis is centrilobular — CYP2E1 sits in zone 3 and makes the toxic NAPQI exactly where glutathione runs out first.")},
 {q:L("Защо само черният дроб може да върне глюкоза в кръвта?","Why can only the liver return glucose to the blood?"),
  opts:[L("Само той има глюкозо-6-фосфатаза (заедно с бъбречната кора)","Only it has glucose-6-phosphatase (along with the renal cortex)"),L("Само той има гликоген","Only it has glycogen"),L("Само той има GLUT4","Only it has GLUT4"),L("Само той има глюкокиназа","Only it has glucokinase")],a:0,lvl:"U",stg:3,
  why:[L("Вярно: без този ензим глюкозо-6-фосфатът не може да излезе от клетката.","Correct: without that enzyme glucose-6-phosphate cannot leave the cell."),
   L("Мускулът има три пъти повече гликоген, но го ползва само за себе си.","Muscle holds three times more glycogen, but uses it only for itself."),
   L("GLUT4 е преносителят на мускула и мастната тъкан; хепатоцитът има GLUT2.","GLUT4 is the transporter of muscle and fat; the hepatocyte has GLUT2."),
   L("Глюкокиназата вкарва глюкозата в обмяната, не я изнася.","Glucokinase brings glucose into metabolism, it does not export it.")],
  expl:L("Мускулният гликоген не може да вдигне кръвната захар: без глюкозо-6-фосфатаза той стига най-много до лактат, който черният дроб после пак превръща в глюкоза (цикъл на Кори).","Muscle glycogen cannot raise blood sugar: without glucose-6-phosphatase it reaches lactate at best, which the liver then turns back into glucose (the Cori cycle).")},
 {q:L("Здрав човек не е ял 24 часа. Кое държи кръвната му захар?","A healthy person has not eaten for 24 hours. What holds their blood sugar up?"),
  opts:[L("Глюконеогенезата — запасът гликоген вече е почти изчерпан","Gluconeogenesis — the glycogen store is nearly empty by now"),L("Гликогенът, който стига за една седмица","Glycogen, which lasts for about a week"),L("Глюкозата, усвоена от мускулния гликоген","Glucose taken from muscle glycogen"),L("Бъбрекът, който спира да отделя глюкоза","The kidney, which stops excreting glucose")],a:0,lvl:"A",stg:3,
  why:[L("Вярно: 75–100 g гликоген стигат за 12–24 часа, после аминокиселините, лактатът и глицеролът поемат.","Correct: 75–100 g of glycogen last 12–24 hours, after which amino acids, lactate and glycerol take over."),
   L("Запасът покрива по-малко от един ден, не седмица.","The store covers less than a day, not a week."),
   L("Мускулният гликоген не излиза като глюкоза.","Muscle glycogen does not leave as glucose."),
   L("Бъбрекът нормално не отделя глюкоза; той дори добавя малко чрез глюконеогенеза.","The kidney normally excretes no glucose; it even adds a little through gluconeogenesis.")],
  expl:L("Затова при тежко чернодробно увреждане гладуването дава хипогликемия за часове: няма нито запас, нито ензимите, които правят нова глюкоза.","That is why fasting in severe liver damage brings hypoglycaemia within hours: there is neither a store nor the enzymes that make new glucose.")},
 {q:L("Защо неконюгираният билирубин никога не се появява в урината?","Why does unconjugated bilirubin never appear in the urine?"),
  opts:[L("Защото е здраво свързан с албумина и не се филтрира","Because it is tightly bound to albumin and is not filtered"),L("Защото е водноразтворим и се реабсорбира изцяло","Because it is water-soluble and is fully reabsorbed"),L("Защото изобщо не достига до бъбрека","Because it never reaches the kidney at all"),L("Защото бъбрекът го разгражда в проксималния тубул","Because the kidney breaks it down in the proximal tubule")],a:0,lvl:"R",stg:4,
  why:[L("Вярно: мастноразтворим и свързан с белтък — гломерулът не го пропуска.","Correct: fat-soluble and protein-bound — the glomerulus does not let it through."),
   L("Обратното: той е мастноразтворим, затова му трябва конюгация.","The opposite: it is fat-soluble, which is why it needs conjugation."),
   L("Достига до бъбрека с всяка капка кръв, но не минава филтъра.","It reaches the kidney with every drop of blood, but does not cross the filter."),
   L("Бъбрекът не го метаболизира.","The kidney does not metabolise it.")],
  expl:L("Затова билирубинът в урината винаги означава конюгиран билирубин, тоест проблем след конюгацията: чернодробна клетка или жлъчен път.","So bilirubin in the urine always means conjugated bilirubin, that is a problem after conjugation: the liver cell or the bile duct.")},
 {q:L("Жълтеница с тъмна урина, бледи изпражнения и сърбеж. Къде е блокът?","Jaundice with dark urine, pale stools and itching. Where is the block?"),
  opts:[L("След конюгацията — в жлъчния път (конюгираният дял е висок)","After conjugation — in the bile duct (the conjugated fraction is high)"),L("В конюгацията — намалена UGT1A1","In conjugation — a reduced UGT1A1"),L("Преди черния дроб — усилен разпад на еритроцити","Before the liver — an increased breakdown of red cells"),L("В костния мозък — неефективна еритропоеза","In the bone marrow — ineffective erythropoiesis")],a:0,lvl:"A",stg:4,
  why:[L("Вярно: конюгираният е водноразтворим, затова минава в урината, а в червото не стига жлъчка.","Correct: the conjugated form is water-soluble, so it enters the urine, while no bile reaches the gut."),
   L("При дефицит на UGT1A1 конюгиран билирубин почти не се образува.","With a UGT1A1 deficiency almost no conjugated bilirubin is formed."),
   L("При хемолиза урината е бистра, а изпражненията — нормални или тъмни.","In haemolysis the urine is clear and the stools normal or dark."),
   L("Неефективната еритропоеза дава неконюгирана жълтеница без промени в изпражненията.","Ineffective erythropoiesis gives unconjugated jaundice with unchanged stools.")],
  expl:L("Трите белега вървят заедно: тъмна урина (конюгиран билирубин), бледи изпражнения (липса на стеркобилин) и сърбеж (задържани жлъчни соли). Алкалната фосфатаза и ГГТ са високи.","The three signs travel together: dark urine (conjugated bilirubin), pale stools (no stercobilin) and itching (retained bile salts). Alkaline phosphatase and GGT are high.")},
 {q:L("Доносено новородено на третия ден е жълто, билирубинът е 230 µmol/L и почти целият неконюгиран. Какво е най-опасното?","A term newborn is jaundiced on day three with a bilirubin of 230 µmol/L, almost all unconjugated. What is the main danger?"),
  opts:[L("Жлъчните пътища да се запушат от сгъстена жлъчка","The bile ducts becoming blocked by inspissated bile"),L("Албуминът да се изчерпи и да падне онкотичното налягане","Albumin running out and the oncotic pressure falling"),L("Урината да потъмнее и да увреди бъбрека","The urine darkening and injuring the kidney"),L("Свободният билирубин да премине кръвно-мозъчната бариера и да увреди базалните ганглии","Free bilirubin crossing the blood–brain barrier and damaging the basal ganglia")],a:3,lvl:"A",stg:4,
  why:[L("Сгъстената жлъчка е усложнение на холестазата, не на неконюгираната жълтеница.","Inspissated bile is a complication of cholestasis, not of unconjugated jaundice."),
   L("Албуминът се насища като преносител, но не се изчерпва като белтък.","Albumin becomes saturated as a carrier, but is not used up as a protein."),
   L("Неконюгираният билирубин изобщо не минава в урината.","Unconjugated bilirubin does not enter the urine at all."),
   L("Вярно: това е керниктер — необратима увреда, затова прагът за фототерапия е строг.","Correct: this is kernicterus — irreversible damage, which is why the threshold for phototherapy is strict.")],
  expl:L("Фототерапията превръща билирубина в изомери, които се излъчват в жлъчката и урината без конюгация — точно затова работи при незряла UGT1A1.","Phototherapy turns bilirubin into isomers that are excreted in bile and urine without conjugation — which is exactly why it works with an immature UGT1A1.")},
 {q:L("При остро чернодробно увреждане кой показател на синтеза се променя пръв?","In acute liver injury, which marker of synthesis changes first?"),
  opts:[L("Албуминът — той пада за часове","Albumin — it falls within hours"),L("Общият белтък","Total protein"),L("INR — фактор VII живее около 6 часа","The INR — factor VII lives about 6 hours"),L("Холинестеразата, която се обновява за минути","Cholinesterase, which turns over in minutes")],a:2,lvl:"U",stg:5,
  why:[L("Албуминът живее около 20 дни; остро той не помръдва.","Albumin lives about 20 days; acutely it does not move."),
   L("Общият белтък се движи най-бавно от всички.","Total protein moves the slowest of all."),
   L("Вярно: най-късоживеещият фактор показва синтеза най-бързо.","Correct: the shortest-lived factor shows synthesis the fastest."),
   L("Холинестеразата също е чернодробна, но полуживотът ѝ е дни, не минути.","Cholinesterase is also hepatic, but its half-life is days, not minutes.")],
  expl:L("Затова INR е в MELD и в критериите за трансплантация: той мери функцията сега, а албуминът — функцията през последния месец.","That is why the INR sits in MELD and in transplant criteria: it measures function now, while albumin measures function over the past month.")},
 {q:L("Болен с цироза има портално налягане 20 mmHg и албумин 24 g/L. Защо се появява асцит?","A patient with cirrhosis has a portal pressure of 20 mmHg and an albumin of 24 g/L. Why does ascites appear?"),
  opts:[L("Защото бъбрекът задържа натрий, без друга причина","Because the kidney retains sodium, with no other cause"),L("Високото налягане изтласква течност, а ниският албумин не може да я върне","The high pressure drives fluid out while the low albumin cannot pull it back"),L("Само защото албуминът е нисък — налягането няма значение","Only because the albumin is low — the pressure does not matter"),L("Само защото налягането е високо — албуминът няма значение","Only because the pressure is high — the albumin does not matter")],a:1,lvl:"A",stg:6,
  why:[L("Задържането на натрий е следствие от разширените съдове и вторичния алдостеронизъм, не първата причина.","Sodium retention follows from the dilated splanchnic vessels and secondary aldosteronism; it is not the first cause."),
   L("Вярно: двете сили на Старлинг са нарушени едновременно.","Correct: both Starling forces are deranged at once."),
   L("Самостоятелно ниският албумин дава отоци по краката, не асцит.","A low albumin alone gives oedema of the legs, not ascites."),
   L("Самостоятелно високото налягане дава варици и спленомегалия без асцит.","A high pressure alone gives varices and splenomegaly without ascites.")],
  expl:L("Затова лечението хваща и двете: ограничаване на натрия и диуретик срещу обема, а при голяма парацентеза — албумин, за да не падне ефективният обем.","So treatment addresses both: sodium restriction and a diuretic against the volume, plus albumin with a large paracentesis so the effective volume does not fall.")},
 {q:L("Същият болен е сънлив, амонякът е 120 µmol/L, уреята — ниска. Кое е вярно?","The same patient is drowsy, with an ammonia of 120 µmol/L and a low urea. Which statement is true?"),
  opts:[L("Ниската урея е бъбречен проблем, не чернодробен","A low urea is a renal problem, not a hepatic one"),L("Трябва да се спре белтъкът в храната за дълго","Dietary protein should be stopped for a long period"),L("Високата урея доказва, че цикълът работи усилено","The high urea proves the cycle is working hard"),L("Амонякът минава през порто-системните шънтове и цикълът на уреята не го поема","Ammonia passes through the porto-systemic shunts and the urea cycle does not take it up")],a:3,lvl:"A",stg:6,
  why:[L("Бъбречната недостатъчност качва уреята, а не я сваля.","Renal failure raises the urea, it does not lower it."),
   L("Трайното ограничаване на белтъка влошава катаболизма; дневната нужда е 1,2–1,5 g/kg.","Sustained protein restriction worsens catabolism; the daily need is 1.2–1.5 g/kg."),
   L("Уреята е ниска, а не висока — точно защото цикълът не работи.","The urea is low, not high — precisely because the cycle is not working."),
   L("Вярно: ниска урея при висок амоняк е подписът на чернодробната недостатъчност.","Correct: a low urea with a high ammonia is the signature of liver failure.")],
  expl:L("Лечението е лактулоза (подкислява колона и задържа амоняка като амониев йон) и рифаксимин срещу уреазните бактерии — не глад.","Treatment is lactulose (which acidifies the colon and traps ammonia as the ammonium ion) and rifaximin against the urease-producing bacteria — not starvation.")},
 {q:L("Защо нитроглицеринът се дава под езика, а не се гълта?","Why is nitroglycerine given under the tongue rather than swallowed?"),
  opts:[L("Защото не се всмуква в тънкото черво","Because it is not absorbed in the small intestine"),L("Защото стомашната киселина го разрушава","Because stomach acid destroys it"),L("Защото дразни лигавицата на стомаха","Because it irritates the gastric lining"),L("За да заобиколи първото преминаване през черния дроб","To bypass the first pass through the liver")],a:3,lvl:"U",stg:1,
  why:[L("Всмуква се добре, но почти нищо не остава след черния дроб.","It is absorbed well, but almost nothing survives the liver."),
   L("Киселината не е основната пречка.","Acid is not the main obstacle."),
   L("Дразненето не е причината за този път на приложение.","Irritation is not the reason for this route."),
   L("Вярно: венозната кръв от устната лигавица отива право в горната празна вена, без да мине през черния дроб.","Correct: venous blood from the oral mucosa goes straight to the superior vena cava, without passing the liver.")],
  expl:L("Всичко, всмукано в стомаха и червото, минава първо през черния дроб. Затова дозата за уста и дозата за вена на някои лекарства се различават няколко пъти.","Everything absorbed in the stomach and gut passes through the liver first. That is why oral and intravenous doses of some drugs differ several-fold.")},
];
const EXP=[
 {q:L("Спри глюкозата от червото при здрав черен дроб (гладуване едно денонощие). Какво става?","Stop the glucose arriving from the gut in a healthy liver (a day of fasting). What happens?"),
  opts:[L("Гликогенът пада почти до нула, кръвната захар слиза до долната норма","Glycogen falls almost to zero and blood sugar settles at the lower limit of normal"),L("Кръвната захар пада веднага под 3 mmol/L","Blood sugar drops below 3 mmol/L at once"),L("Нищо не се променя — захарта идва от мускула","Nothing changes — the sugar comes from muscle"),L("Гликогенът расте, защото няма какво да го изразходва","Glycogen rises, because nothing is using it")],a:0,pre:"norm",sl:{"GLU": 0},
  expl:L("Запасът от 80 g гликоген се изразходва за 12–24 часа. Кръвната захар се задържа около 4,5 mmol/L, защото глюконеогенезата нараства точно толкова, колкото гликогенолизата отслабва.","The 80 g store is spent within 12–24 hours. Blood sugar holds near 4.5 mmol/L because gluconeogenesis grows by exactly as much as glycogenolysis fades.")},
 {q:L("Същото гладуване, но при 26 % работещи хепатоцити. Какво се променя?","The same fast, but with 26 % of hepatocytes working. What changes?"),
  opts:[L("Кръвната захар пада под 2,5 mmol/L — хипогликемия","Blood sugar falls below 2.5 mmol/L — hypoglycaemia"),L("Същото както при здрав човек","The same as in a healthy person"),L("Кръвната захар се вдига, защото черният дроб не я усвоява","Blood sugar rises, because the liver does not take it up"),L("Гликогенът остава непокътнат","Glycogen stays untouched")],a:0,pre:"cirr",sl:{"GLU": 0},
  expl:L("Малкото останали клетки не смогват нито да разграждат гликоген, нито да правят нова глюкоза. Затова при чернодробна недостатъчност гладуването е опасно и болните се хранят често.","The few remaining cells can neither break glycogen down nor make new glucose. That is why fasting is dangerous in liver failure and such patients eat often.")},
 {q:L("Запуши жлъчния път на 88 % при иначе здрав черен дроб. Кой дял билирубин расте?","Obstruct the bile duct by 88 % in an otherwise healthy liver. Which bilirubin fraction rises?"),
  opts:[L("Конюгираният — до над 90 % от общия","The conjugated one — to over 90 % of the total"),L("Неконюгираният, защото конюгацията спира","The unconjugated one, because conjugation stops"),L("И двата поравно","Both equally"),L("Никой: жлъчката просто намалява","Neither: bile output simply falls")],a:0,pre:"chol",sl:{},
  expl:L("Конюгацията върви, но MRP2 няма накъде да изхвърля. Конюгираният се връща в кръвта, минава в урината (тъмна урина) и не стига до червото (бледи изпражнения).","Conjugation continues, but MRP2 has nowhere to pump. The conjugated form returns to the blood, enters the urine (dark urine) and never reaches the gut (pale stools).")},
 {q:L("Учетвори товара с билирубин (хемолиза) при здрав черен дроб. Докъде стига общият билирубин?","Quadruple the bilirubin load (haemolysis) in a healthy liver. How far does the total bilirubin go?"),
  opts:[L("До 60–90 µmol/L, като конюгираният дял остава под една четвърт","To 60–90 µmol/L, with the conjugated fraction staying below a quarter"),L("До над 300 µmol/L с предимно конюгиран билирубин","Above 300 µmol/L, mostly conjugated"),L("Остава нормален — резервът е безкраен","It stays normal — the reserve is limitless"),L("Пада, защото черният дроб работи по-усилено","It falls, because the liver works harder")],a:0,pre:"hemo",sl:{},
  expl:L("Конюгацията има десеткратен резерв, затова жълтеницата от хемолиза рядко минава 100 µmol/L, а урината остава бистра. Високият билирубин при бистра урина насочва към разпад, не към запушване.","Conjugation has a tenfold reserve, so haemolytic jaundice rarely passes 100 µmol/L and the urine stays clear. A high bilirubin with clear urine points to breakdown, not obstruction.")},
 {q:L("Удвои белтъка в храната при цироза с шънтове. Какво става с амоняка?","Double the dietary protein in cirrhosis with shunts. What happens to the ammonia?"),
  opts:[L("Качва се силно, защото азотът подминава цикъла на уреята","It rises sharply, because the nitrogen bypasses the urea cycle"),L("Не се променя: цикълът поема всичко","It does not change: the cycle handles everything"),L("Пада, защото белтъкът свързва амоняка","It falls, because protein binds ammonia"),L("Качва се само уреята","Only the urea rises")],a:0,pre:"cirr",sl:{"PROT": 250},
  expl:L("При шънт от половината кръвоток цикълът среща само част от азота. Затова прекаленият белтъчен товар отключва енцефалопатия — но не чрез глад, а чрез лактулоза и рифаксимин се лекува.","With half the flow shunted, the cycle meets only part of the nitrogen. An excessive protein load therefore triggers encephalopathy — but it is treated with lactulose and rifaximin, not with starvation.")},
 {q:L("Остави 60 % работещи хепатоцити за десет дни. Кое се променя пръв?","Leave 60 % of hepatocytes working for ten days. What changes first?"),
  opts:[L("INR се вдига до около 1,5, докато билирубинът още е почти нормален","The INR rises to about 1.5 while the bilirubin is still nearly normal"),L("Албуминът пада под 30 g/L за ден","Albumin falls below 30 g/L within a day"),L("Билирубинът скача над 100 µmol/L","Bilirubin jumps above 100 µmol/L"),L("Нищо: 60 % е напълно достатъчно","Nothing: 60 % is entirely sufficient")],a:0,pre:"norm",sl:{"FUN": 60},
  expl:L("Резервът е голям, но не безкраен: късоживеещите коагулационни фактори показват загубата първи, а албуминът и билирубинът се движат със седмици.","The reserve is large but not limitless: the short-lived clotting factors show the loss first, while albumin and bilirubin move over weeks.")},
];
const gl=[
 {t:L("Портална вена","Portal vein"),re:"портална[та]* вена|порталната вена",d:L("Вената, която събира кръвта от цялото черво, слезката и панкреаса и я носи в черния дроб — 1050 mL/min, три четвърти от чернодробния кръвоток. Кръвта в нея е вече обеднена на кислород, но богата на всмукани вещества. Затова всичко изядено минава първо през черния дроб.","The vein that collects blood from the whole gut, the spleen and the pancreas and carries it into the liver — 1050 mL/min, three quarters of hepatic blood flow. Its blood is already low in oxygen but rich in absorbed substances. Everything eaten therefore passes through the liver first.")},
 {t:L("Артериален буферен отговор","Hepatic arterial buffer response"),re:"артериал(ен|ния|ен)? буферен отговор|буферен[ия]* отговор",d:L("Местният механизъм, с който чернодробната артерия се разширява, когато порталният поток намалее. Аденозинът, който обикновено се отмива от порталната кръв, се натрупва и разширява артериолата. Компенсира около половината загубен поток и работи и в денервиран (трансплантиран) черен дроб.","The local mechanism by which the hepatic artery dilates when portal flow falls. Adenosine, normally washed away by portal blood, accumulates and dilates the arteriole. It makes up about half of the lost flow and works even in a denervated (transplanted) liver.")},
 {t:L("Чернодробно делче","Hepatic lobule"),re:"чернодробно[то]* делче|делче[то]*|лобул[аят]*",d:L("Работната единица на черния дроб: шестоъгълна призма с централна вена в средата и портални триади в ъглите. Кръвта тече от периферията към центъра, жлъчката — обратно. Диаметърът му е около 1 mm, а в черния дроб има над 50 000 делчета.","The working unit of the liver: a hexagonal prism with a central vein in the middle and portal triads at the corners. Blood flows from the periphery to the centre, bile the other way. It is about 1 mm across, and the liver holds more than 50 000 of them.")},
 {t:L("Синусоид","Sinusoid"),re:"синусоид[аит]*|синусоиди[те]*",d:L("Широк капиляр с прекъснат ендотел без базална мембрана, през който плазмата стига направо до хепатоцитите (пространство на Disse). Съдържа и Купферови клетки — макрофагите, които улавят бактериите, дошли от червото.","A wide capillary with a discontinuous endothelium and no basement membrane, through which plasma reaches the hepatocytes directly (the space of Disse). It also holds Kupffer cells — the macrophages that capture bacteria arriving from the gut.")},
 {t:L("Жлъчен каналикул","Bile canaliculus"),re:"жлъчен[ия]* каналикул|каналикул[аит]*",d:L("Цепнатина между два съседни хепатоцита, запечатана с плътни връзки — първото звено на жлъчните пътища. Жлъчката в него тече към порталната триада, тоест срещу кръвта. Пропуснат ли плътните връзки, конюгираният билирубин минава право в кръвта.","A cleft between two neighbouring hepatocytes sealed by tight junctions — the first link of the biliary tree. The bile inside flows towards the portal triad, that is against the blood. If the tight junctions leak, conjugated bilirubin passes straight into the blood.")},
 {t:L("Зони на делчето","Zones of the lobule"),re:"зона 1|зона 3|зони[те]* на делчето|перицентрална[та]* зона",d:L("Зона 1 (до триадата) е богата на кислород и прави глюконеогенеза и уреен цикъл; зона 3 (до централната вена) е бедна на кислород, съдържа цитохром P450 и страда първа при шок и при отравяне с парацетамол. Затова некрозата в тези случаи е централолобуларна.","Zone 1 (next to the triad) is oxygen-rich and performs gluconeogenesis and the urea cycle; zone 3 (next to the central vein) is oxygen-poor, holds cytochrome P450 and suffers first in shock and in paracetamol poisoning. The necrosis in those cases is therefore centrilobular.")},
 {t:L("Неконюгиран билирубин","Unconjugated bilirubin"),re:"неконюгиран[ият]* билирубин|индиректен[ия]* билирубин",d:L("Продуктът от разпада на хема, свързан с албумина. Мастноразтворим е, не се филтрира в бъбрека и никога не се появява в урината. Високите му стойности означават усилен разпад или блок в поемането и конюгацията — а при новородено заплашват мозъка.","The product of haem breakdown, bound to albumin. It is fat-soluble, is not filtered in the kidney and never appears in the urine. High values mean increased breakdown or a block in uptake and conjugation — and in a newborn they threaten the brain.")},
 {t:L("Конюгиран билирубин","Conjugated bilirubin"),re:"конюгиран[ият]* билирубин|директен[ия]* билирубин",d:L("Билирубин с две глюкуронови групи, добавени от UGT1A1. Водноразтворим е: MRP2 го изхвърля в жлъчката, а при задръжка той се филтрира в бъбрека и потъмнява урината. Високият конюгиран дял насочва към чернодробна клетка или жлъчен път.","Bilirubin with two glucuronic groups added by UGT1A1. It is water-soluble: MRP2 pumps it into the bile, and when it is retained it is filtered in the kidney and darkens the urine. A high conjugated fraction points to the liver cell or the bile duct.")},
 {t:"UGT1A1",re:"UGT1A1|глюкуронил.?трансфераз[аат]*",d:L("Ензимът на гладкия ендоплазмен ретикулум, който добавя глюкуроновите групи към билирубина. Резервът му е около десетократен. Намалената му активност дава синдрома на Жилбер (лека неконюгирана жълтеница при глад или болест), а пълната липса — синдром на Криглер-Наяр.","The smooth endoplasmic reticulum enzyme that adds the glucuronic groups to bilirubin. Its reserve is about tenfold. Reduced activity gives Gilbert's syndrome (mild unconjugated jaundice on fasting or illness), and complete absence gives Crigler–Najjar syndrome.")},
 {t:L("Ентерохепатален кръг","Enterohepatic circulation"),re:"ентерохепатал(ен|ния)[а-я]* кръг|ентерохепатална[та]* циркулация",d:L("Жлъчните соли се отделят с жлъчката, вършат работата си в тънкото черво и 95 % от тях се реабсорбират в терминалния илеум, за да се върнат по порталната вена. Пулът обикаля 6–10 пъти на ден; при резекция на илеума кръгът се къса и мазнините остават несмлени.","Bile salts are secreted in the bile, do their work in the small intestine and 95 % of them are reabsorbed in the terminal ileum to return by the portal vein. The pool cycles 6–10 times a day; after ileal resection the circuit breaks and fat stays undigested.")},
 {t:L("Първо преминаване","First pass"),re:"първо[то]* преминаване|first.?pass|пресистемн[аои][а-я]* елиминация",d:L("Загубата на вещество при първия му път през черния дроб, преди да стигне до системната кръв. Затова нитроглицеринът се дава под езика, дозите за уста и за вена се различават, а чернодробният клирънс се мери с индоцианиново зелено.","The loss of a substance on its first journey through the liver, before it reaches the systemic circulation. Hence nitroglycerine is given under the tongue, oral and intravenous doses differ, and hepatic clearance is measured with indocyanine green.")},
 {t:L("Портална хипертония","Portal hypertension"),re:"портална[та]* хипертония|портално[то]* налягане",d:L("Налягане в порталната вена над 10 mmHg (нормата е 5–10). Фиброзата вдига съпротивлението, отварят се порто-системни колатерали — варици на хранопровода, caput medusae, хемороиди. Над 12 mmHg се появява асцит, а варици могат да кървят.","A portal vein pressure above 10 mmHg (normal 5–10). Fibrosis raises the resistance and porto-systemic collaterals open — oesophageal varices, caput medusae, haemorrhoids. Above 12 mmHg ascites appears and the varices may bleed.")},
 {t:L("Асцит","Ascites"),re:"асцит[ът]*|асцитна[та]* течност",d:L("Свободна течност в коремната кухина. Иска две условия едновременно: портално налягане над 12 mmHg и нисък албумин (ниско онкотично налягане). Само едното дава варици без асцит или отоци по краката без асцит.","Free fluid in the peritoneal cavity. It needs two conditions at once: a portal pressure above 12 mmHg and a low albumin (a low oncotic pressure). Either alone gives varices without ascites, or leg oedema without ascites.")},
 {t:L("Чернодробна енцефалопатия","Hepatic encephalopathy"),re:"чернодробна[та]* енцефалопати[яят]*|хепатална[та]* енцефалопати[яят]*",d:L("Обратимо мозъчно разстройство при чернодробна недостатъчност: амонякът минава през шънтовете, астроцитите го свързват като глутамин и се подуват. Дава обърнат сън, астериксис и накрая кома. Лекува се с лактулоза и рифаксимин, не с глад.","A reversible brain disturbance in liver failure: ammonia passes through the shunts, astrocytes bind it as glutamine and swell. It causes a reversed sleep pattern, asterixis and finally coma. It is treated with lactulose and rifaximin, not with starvation.")},
 {t:L("Цикъл на уреята","Urea cycle"),re:"цикъл[ът]* на уреята|уреен[ия]* цикъл|орнитинов[ия]* цикъл",d:L("Веригата реакции в митохондрия и цитозола на перипорталния хепатоцит, която свързва два азотни атома с въглероден диоксид и прави урея — 25–30 g на ден. Това е единственият път, по който тялото изхвърля азот; при блокада амонякът се качва и трови мозъка.","The chain of reactions in the mitochondrion and cytosol of the periportal hepatocyte that joins two nitrogen atoms to carbon dioxide and makes urea — 25–30 g a day. It is the body's only route for excreting nitrogen; when it is blocked, ammonia rises and poisons the brain.")},
];
/*GEN:END*/

  function view(main) {
    S.p = M.params0(); S.s = M.init(S.p); S.t = 0;
    const dot = (c, t) => `<span><i style="background:${c}"></i>${T_(t)}</span>`;
    const cfg = {
      key: ID, h2: L("Черният дроб: кръвоток, жлъчка и синтез", "The liver: blood flow, bile and synthesis"),
      lead: L("Един орган с две кръвоносни системи и две посоки на движение: кръвта тече навътре по синусоида, жлъчката — навън по каналикула. Мести функцията на хепатоцитите, жлъчния отток, товара с билирубин, белтъка в храната и глюкозата от червото и виж коя жълтеница е коя, откъде идва асцитът и защо INR расте пръв.",
        "One organ with two blood supplies and two directions of flow: blood runs inwards along the sinusoid, bile outwards along the canaliculus. Move hepatocyte function, bile outflow, the bilirubin load, dietary protein and glucose from the gut, and see which jaundice is which, where ascites comes from and why the INR is the first to rise."),
      ch: 300, cw: 640, speed: 6, dtmax: 0.5, sl: SL.map(o => Object.assign({}, o, { unit: T_(o.unit) })), pre: PRE, exp: EXP, plots, recdt: 0.25, hmax: 800,
      init: p => { S.p = full(p); S.s = M.init(S.p); S.t = 0; return S.s; },
      step(s, p, dt) { S.p = full(p); if (!(dt > 0)) return; S.s = M.step(S.s, S.p, dt); S.t = S.s.t; },
      rec: () => [S.s.t, S.s.Bu, S.s.Bc, S.s.BG, S.s.GLY],
      calc: () => null, stats: () => stats(), note: () => note(), draw,
      legend: dot(C.pv, TX.pv) + dot(C.art, TX.art) + dot(C.bile, TX.bile) + dot(C.bu, TX.bu) + dot(C.bc, TX.bc) +
        dot(C.gly, TX.gly) + dot(C.nh, TX.nh)
    };
    mkSim(main, cfg);
    const card = main.querySelector(".card");
    if (!(window.SEC3D && SEC3D[ID]) || !card) return;
    const box = document.createElement("div");
    box.innerHTML = typeof wrap3D === "function" ? wrap3D("w3" + ID, innerWidth <= 700 ? Math.min(460, Math.round(innerHeight * 0.62)) : 460) : `<div id="w3${ID}" style="height:460px"></div>`;
    const w3 = box.firstElementChild; card.parentNode.insertBefore(w3, card);
    const get = () => Object.assign({}, S.s, M.derived(S.s, S.p), { p: S.p });
    try { const stop = SEC3D[ID].mount(w3, get); if (typeof stop === "function") (window.__cleanups = window.__cleanups || []).push(stop); } catch (e) { console.error(e); }
  }

  // ---------- ТЕОРИЯ: цел → норма → механизъм → регулация → клиника → запомни ----------
  const li = a => "<ul>" + a.map(x => `<li>${x}</li>`).join("") + "</ul>";
  const book = {
    title: L("Черният дроб: кръвоток, жлъчка и синтез", "The liver: blood flow, bile and synthesis"),
    lead: L("Черният дроб е 1,5 kg химическа фабрика, през която минава четвърт от сърдечния дебит. Той стои между червото и останалото тяло: всичко всмукано минава първо през него. Прави жлъчка, обезврежда амоняка, пази кръвната захар, синтезира албумина и всички коагулационни фактори освен един.",
      "The liver is a 1.5 kg chemical plant through which a quarter of the cardiac output passes. It stands between the gut and the rest of the body: everything absorbed goes through it first. It makes bile, disposes of ammonia, guards blood sugar and synthesises albumin and every clotting factor but one."),
    adv: L("Guyton & Hall, 14 изд., гл. 71 и 68–70; Boron & Boulpaep, 3 изд., гл. 46; EASL 2018",
      "Guyton & Hall, 14th ed., ch. 71 and 68–70; Boron & Boulpaep, 3rd ed., ch. 46; EASL 2018"),
    secs: [
      { h: L("Цел", "Goal"), html: "<p>" + L("Да обясниш двойното кръвоснабдяване и устройството на делчето; да проследиш билирубина от еритроцита до изпражненията и да различиш трите жълтеници по конюгирания дял; да свържеш загубата на хепатоцити с хипогликемия, нисък албумин, високо INR, асцит и енцефалопатия.",
        "To explain the dual blood supply and the structure of the lobule; to follow bilirubin from the red cell to the stool and to tell the three jaundices apart by the conjugated fraction; and to link the loss of hepatocytes to hypoglycaemia, a low albumin, a high INR, ascites and encephalopathy.") + "</p>" },
      { h: L("Норма", "Normal values"), html: li([
        L("Маса 1,4–1,7 kg; кръвоток 1350 mL/min ≈ 27 % от сърдечния дебит: 1050 mL/min от порталната вена и 300 mL/min от чернодробната артерия.",
          "A mass of 1.4–1.7 kg; a blood flow of 1350 mL/min ≈ 27 % of the cardiac output: 1050 mL/min from the portal vein and 300 mL/min from the hepatic artery."),
        L("Налягане в порталната вена 5–10 mmHg; портален градиент (HVPG) 1–5 mmHg. Над 10 mmHg се отварят варици, над 12 — асцит.",
          "A portal vein pressure of 5–10 mmHg; a hepatic venous pressure gradient of 1–5 mmHg. Above 10 mmHg varices open, above 12 mmHg ascites appears."),
        L("Жлъчка 600–1000 mL/ден; съдържа жлъчни соли, фосфолипиди, холестерол и билирубин.",
          "Bile 600–1000 mL/day; it carries bile salts, phospholipids, cholesterol and bilirubin."),
        L("Билирубин общо 5–17 µmol/L, от тях конюгиран под 5 µmol/L (под една трета); продукция ≈ 300 µmol (4 mg/kg) на ден.",
          "Total bilirubin 5–17 µmol/L, of which conjugated is below 5 µmol/L (less than a third); production ≈ 300 µmol (4 mg/kg) a day."),
        L("Албумин 35–50 g/L; синтез 12–15 g/ден; време на полуживот около 20 дни. Онкотично налягане на плазмата ≈ 25 mmHg.",
          "Albumin 35–50 g/L; synthesis 12–15 g/day; a half-life of about 20 days. The plasma oncotic pressure is ≈ 25 mmHg."),
        L("Гликоген в черния дроб 75–100 g (около 5 % от масата му); урея 25–30 g/ден; амоняк 15–45 µmol/L.",
          "Liver glycogen 75–100 g (about 5 % of its mass); urea 25–30 g/day; ammonia 15–45 µmol/L.")]) },
      { h: L("Механизъм", "Mechanism"), html: li([
        L("<b>Двойното кръвоснабдяване.</b> Порталната вена носи три четвърти от обема, но е вече обеднена на кислород; артерията носи четвърт от обема и половината кислород. Двете се сливат в синусоида. Падне ли порталният поток, артерията се разширява и компенсира — артериален буферен отговор.",
          "<b>The dual supply.</b> The portal vein brings three quarters of the volume but is already low in oxygen; the artery brings a quarter of the volume and half the oxygen. The two merge in the sinusoid. If portal flow falls, the artery dilates and compensates — the hepatic arterial buffer response."),
        L("<b>Делчето.</b> Кръвта тече от периферията (портални триади) към централната вена, а жлъчката — в обратна посока, по каналикулите между хепатоцитите. Затова зона 1 е богата на кислород и прави глюконеогенеза, а зона 3 е бедна, метаболизира лекарства и страда първа при исхемия.",
          "<b>The lobule.</b> Blood flows from the periphery (the portal triads) to the central vein, while bile flows the other way, along the canaliculi between hepatocytes. Hence zone 1 is oxygen-rich and performs gluconeogenesis, while zone 3 is poor, metabolises drugs and is the first to suffer in ischaemia."),
        L("<b>Билирубинът, стъпка по стъпка.</b> Хемът от остарелите еритроцити става билирубин в макрофага; неконюгираният пътува свързан с албумина (неразтворим, не минава в урината); OATP го внася в хепатоцита; UGT1A1 добавя две глюкуронови групи; MRP2 го изхвърля в жлъчката; в колона бактериите го превръщат в уробилиноген и стеркобилин.",
          "<b>Bilirubin, step by step.</b> Haem from ageing red cells becomes bilirubin in the macrophage; the unconjugated form travels bound to albumin (insoluble, it does not enter the urine); OATP carries it into the hepatocyte; UGT1A1 adds two glucuronic groups; MRP2 pumps it into the bile; in the colon bacteria turn it into urobilinogen and stercobilin."),
        L("<b>Глюкозният буфер.</b> След хранене порталната кръв носи глюкозата право в черния дроб: GLUT2 я пуска вътре, глюкокиназата я задържа, и две трети се прибират като гликоген. Между храненията същият запас се връща в кръвта, а след 12–24 часа го сменя глюконеогенезата. Черният дроб е единственият орган, който връща глюкоза (има глюкозо-6-фосфатаза).",
          "<b>The glucose buffer.</b> After a meal the portal blood carries glucose straight into the liver: GLUT2 lets it in, glucokinase traps it, and two thirds are stored as glycogen. Between meals the same store returns to the blood, and after 12–24 hours gluconeogenesis takes over. The liver is the only organ that gives glucose back, because only it has glucose-6-phosphatase."),
        L("<b>Амоняк и урея.</b> Амонякът от чревните бактерии и от разграждането на аминокиселините е невротоксичен. В митохондрия и цитозола на перипорталния хепатоцит цикълът на уреята свързва два азота с въглероден диоксид и прави урея — водноразтворима и безвредна. Този цикъл е единственият начин тялото да изхвърля азот.",
          "<b>Ammonia and urea.</b> Ammonia from gut bacteria and from the breakdown of amino acids is neurotoxic. In the mitochondrion and cytosol of the periportal hepatocyte, the urea cycle joins two nitrogens to carbon dioxide and makes urea — water-soluble and harmless. This cycle is the body's only way of excreting nitrogen."),
        L("<b>Синтез.</b> Хепатоцитът прави целия албумин (12–15 g/ден), всички коагулационни фактори освен фактор VIII, транспортните белтъци и острофазовите белтъци. Фактор VII живее 6 часа, затова INR се покачва пръв при остро увреждане; албуминът живее 20 дни и пада чак при хронично.",
          "<b>Synthesis.</b> The hepatocyte makes all of the albumin (12–15 g/day), every clotting factor except factor VIII, the transport proteins and the acute-phase proteins. Factor VII lives 6 hours, so the INR rises first in acute injury; albumin lives 20 days and falls only in chronic disease.")]) },
      { h: L("Регулация", "Regulation"), html: li([
        L("Кръвотокът се пази от артериалния буферен отговор: аденозинът се натрупва, когато порталният поток намалее, и разширява артерията. Самият портален поток не се регулира от черния дроб — той идва от червото и слезката.",
          "Flow is protected by the arterial buffer response: adenosine accumulates when portal flow falls and dilates the artery. Portal flow itself is not regulated by the liver — it arrives from the gut and the spleen."),
        L("Секрецията на жлъчка се усилва от жлъчните соли, върнати по ентерохепаталния кръг (95 % се реабсорбират в терминалния илеум), и от секретина, който добавя богата на бикарбонат течност от дукталните клетки.",
          "Bile secretion is driven by the bile salts returned through the enterohepatic circulation (95 % are reabsorbed in the terminal ileum) and by secretin, which adds a bicarbonate-rich fluid from the duct cells."),
        L("Инсулинът включва гликогенсинтазата и изключва фосфорилазата; глюкагонът прави обратното. Съотношението инсулин/глюкагон в порталната кръв, а не абсолютната стойност, решава дали черният дроб трупа или отдава.",
          "Insulin switches glycogen synthase on and phosphorylase off; glucagon does the opposite. The insulin-to-glucagon ratio in the portal blood, not either value alone, decides whether the liver stores or releases."),
        L("Чернодробният резерв е огромен: при бавна загуба симптоми се появяват под 20–25 % работеща маса, а органът може да регенерира до изходния си обем за седмици.",
          "The hepatic reserve is large: with a slow loss, symptoms appear below 20–25 % of working mass, and the organ can regenerate to its original volume within weeks."),
        L("Портална хипертония: фиброзата вдига съпротивлението, разкриват се порто-системни колатерали (варици на хранопровода, caput medusae) и част от кръвта подминава хепатоцитите изцяло — затова амонякът расте дори при запазени клетки.",
          "Portal hypertension: fibrosis raises the resistance, porto-systemic collaterals open (oesophageal varices, caput medusae) and part of the blood bypasses the hepatocytes altogether — which is why ammonia rises even when cells are preserved.")]) },
      { h: L("Клиника", "Clinical"), html: li([
        L("<b>Трите жълтеници.</b> Прехепатална (хемолиза, Жилбер): висок неконюгиран, бистра урина, нормални изпражнения. Хепатоцелуларна: качени и двата дяла, високи трансаминази. Постхепатална (запушване): висок конюгиран, тъмна урина, бледи изпражнения, сърбеж, висока алкална фосфатаза.",
          "<b>The three jaundices.</b> Pre-hepatic (haemolysis, Gilbert's): a high unconjugated fraction, clear urine, normal stools. Hepatocellular: both fractions raised, high transaminases. Post-hepatic (obstruction): a high conjugated fraction, dark urine, pale stools, itching and a high alkaline phosphatase."),
        L("<b>Неонаталната жълтеница</b> идва от незряла UGT1A1 и кратък живот на феталните еритроцити. Свободният неконюгиран билирубин може да премине кръвно-мозъчната бариера и да увреди базалните ганглии (керниктер); фототерапията прави изомери, които се излъчват без конюгация.",
          "<b>Neonatal jaundice</b> comes from an immature UGT1A1 and the short life of fetal red cells. Free unconjugated bilirubin can cross the blood–brain barrier and damage the basal ganglia (kernicterus); phototherapy makes isomers that are excreted without conjugation."),
        L("<b>Асцитът</b> иска две неща едновременно: портално налягане над 12 mmHg и нисък албумин. Само високото налягане дава варици без асцит; само ниският албумин дава отоци по краката.",
          "<b>Ascites</b> needs two things at once: a portal pressure above 12 mmHg and a low albumin. High pressure alone gives varices without ascites; a low albumin alone gives oedema of the legs."),
        L("<b>Чернодробна енцефалопатия.</b> Амонякът минава през шънтовете, астроцитите го превръщат в глутамин, клетките се подуват. Лечението е лактулоза (подкислява колона и задържа амоняка) и рифаксимин, а не ограничаване на белтъка — гладът влошава катаболизма.",
          "<b>Hepatic encephalopathy.</b> Ammonia passes through the shunts, astrocytes convert it to glutamine and the cells swell. Treatment is lactulose (which acidifies the colon and traps ammonia) and rifaximin, not protein restriction — starvation worsens catabolism."),
        L("<b>Първото преминаване.</b> Всяко лекарство, всмукано в червото, минава през черния дроб, преди да стигне до кръвта — затова нитроглицеринът се дава под езика, а дозите за уста и за вена се различават няколко пъти.",
          "<b>First pass.</b> Every drug absorbed in the gut goes through the liver before it reaches the circulation — which is why nitroglycerine is given under the tongue, and why oral and intravenous doses differ several-fold."),
        L("<b>Парацетамолът</b> се обезврежда с глюкурониране и сулфатиране; при предозиране остава пътят през CYP2E1 и токсичният NAPQI изчерпва глутатиона в зона 3. Антидотът N-ацетилцистеин доставя цистеин за нов глутатион.",
          "<b>Paracetamol</b> is handled by glucuronidation and sulfation; in overdose the CYP2E1 route takes over and the toxic NAPQI depletes glutathione in zone 3. The antidote, N-acetylcysteine, supplies cysteine for new glutathione.")]) }
    ],
    key: [
      L("Двойно кръвоснабдяване: 1050 mL/min портална вена + 300 mL/min артерия = 27 % от дебита.", "A dual supply: 1050 mL/min of portal vein plus 300 mL/min of artery = 27 % of the cardiac output."),
      L("В делчето кръвта тече към центъра, жлъчката — към периферията.", "In the lobule blood flows to the centre, bile to the periphery."),
      L("Неконюгираният билирубин е свързан с албумина и никога не минава в урината; конюгираният минава.", "Unconjugated bilirubin is bound to albumin and never enters the urine; the conjugated form does."),
      L("Конюгираният дял разделя трите жълтеници по-добре от самата стойност на билирубина.", "The conjugated fraction separates the three jaundices better than the bilirubin value itself."),
      L("Само черният дроб връща глюкоза в кръвта — затова тежкото увреждане дава хипогликемия.", "Only the liver returns glucose to the blood — which is why severe damage causes hypoglycaemia."),
      L("INR се покачва пръв (фактор VII живее 6 h), албуминът пада последен (живее 20 дни).", "The INR rises first (factor VII lives 6 h), albumin falls last (it lives 20 days)."),
      L("Асцитът иска и портално налягане над 12 mmHg, и нисък албумин.", "Ascites needs both a portal pressure above 12 mmHg and a low albumin.")
    ]
  };
  L("Черният дроб: кръвоток, жлъчка и синтез — PhysioNova", "The liver: blood flow, bile and synthesis — PhysioNova");
  if (typeof zSection === "function") zSection(ID, { sec: "VIII", after: "absorb", t: L("Черният дроб: кръвоток, жлъчка и синтез", "The liver: blood flow, bile and synthesis") });
  zRegister(ID, { name: L("Черен дроб", "The liver"), view, book, tests, exp: EXP, gl, en: EN });
})();
