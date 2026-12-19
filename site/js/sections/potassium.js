/* ===== potassium: калиев баланс — клетката, бъбрекът и сърцето (нова тема) =====
   Спецификация: design/topics/potassium/spec.json. Източници: Guyton & Hall гл. 29 и гл. 5;
   Boron & Boulpaep гл. 37; Palmer NEJM 2015; Palmer & Clegg CJASN 2016; Adrogué & Madias 1981.
   Модел: два обема (извънклетъчен 14 L, вътреклетъчен 28 L) с помпа и утечка между тях (вътрешен баланс)
   и прием срещу бъбречна и фекална екскреция (външен баланс). Време в часове. */
(function () {
  "use strict";
  const ID = "potassium";
  // ---------- МОДЕЛ (чист JS; тест: node design/tools/spec-test.mjs potassium) ----------
  const K = {
    Ve: 14, Vi: 28,              // обеми, L (извънклетъчна и вътреклетъчна течност при 70 kg)
    kP: 20,                      // помпа: клирънс от извънклетъчната течност, L/h
    rPL: 0.03, gKi: 2.5,         // утечка: Jout = kP·rPL·l·Ki·(Ki/140)^2,5 — вътреклетъчното ниво е стегнато
    EXK: 1.4, EXA: 2.4, CPH: 1.9,   // стръмност на екскрецията по Ke, на алдостерона по Ke, на pH ефекта
    UK0: 6, UKk: 86, FK0: 8,     // mmol/ден: несвиваема бъбречна загуба, регулируем дял, фекална загуба
    tALD: 2, tAD: 48,            // времеви константи, h: алдостерон и калиева адаптация
    Ke0: 4.2, Ki0: 140, Ktot0: 3979,
    sub: 0.1                     // вътрешна стъпка, h (най-бързата константа е 14/20 = 0,7 h)
  };
  const cl = (x, a, b) => Math.min(b, Math.max(a, x));

  const M = {
    params0() { return { IN: 100, GFR: 100, INS: 100, PH: 0, ALDX: 100, FLOW: 100, LYS: 0 }; },

    // здравият изходен баланс: при стойностите по подразбиране това е точка на равновесие
    init() { return { Ke: K.Ke0, Ki: K.Ki0, ALD: 1, AD: 1, t: 0 }; },

    step(s, p, dt) { if (dt > 0) one(s, p, dt); return s; },

    derived(s, p) {
      const gfr = Math.max(0.03, p.GFR / 100);
      const UK = (K.UK0 + K.UKk * Math.pow(s.Ke / K.Ke0, K.EXK) * s.ALD * Math.pow(p.FLOW / 100, 0.45) * s.AD) * Math.pow(gfr, 0.85);
      const FK = K.FK0 * (1 + 1.5 * Math.max(0, 1 - gfr)) * Math.sqrt(Math.max(0.01, s.AD));
      const Ktot = K.Ve * s.Ke + K.Vi * s.Ki;
      const EK = -61.5 * Math.log10(s.Ki / s.Ke);
      const QRS = 90 * (1 + 0.42 * Math.pow(Math.max(0, s.Ke - 5.5), 1.3));
      const Tamp = s.Ke >= 4.3 ? 1 + 0.75 * (s.Ke - 4.3) : Math.max(0.05, 1 - 0.42 * (4.3 - s.Ke));
      const dx = s.Ke >= 7.5 || QRS >= 160 ? 5 : s.Ke >= 6.0 ? 4 : s.Ke > 5.0 ? 3 : s.Ke >= 3.5 ? 0 : s.Ke >= 3.0 ? 1 : 2;
      return {
        UK, FK, Ktot, Kdef: Ktot - K.Ktot0, EK, Vm: EK + 6, QRS, Tamp,
        Pamp: cl(1 - (s.Ke - 6.5) / 1.2, 0, 1),
        Uamp: cl((3.6 - s.Ke) / 1.4, 0, 1.2),
        bal: p.IN - UK - FK,                      // дневен баланс, mmol/ден
        Kep: 100 * K.Ve * s.Ke / Ktot, dx
      };
    }
  };

  // една крачка: вътрешни подстъпки, за да е стабилна при всяко dt
  function one(s, p, dt) {
    const n = Math.max(1, Math.ceil(dt / K.sub)), h = dt / n;
    const gfr = Math.max(0.03, p.GFR / 100);
    const pmp = 0.75 + 0.25 * (p.INS / 100);      // помпата има и базална, независима от инсулина работа
    const lk = 1 - K.CPH * p.PH;                  // ацидозата отваря изхода, алкалозата го затваря
    const aldx = p.ALDX / 100, flow = Math.pow(p.FLOW / 100, 0.45);
    const adT = Math.max(0.05, Math.pow(Math.max(0, p.IN) / 100, 0.65));
    const rA = 1 - Math.exp(-h / K.tALD), rD = 1 - Math.exp(-h / K.tAD);
    for (let i = 0; i < n; i++) {
      const aldT = aldx * cl(Math.pow(s.Ke / K.Ke0, K.EXA), 0.05, 8);
      s.ALD += (aldT - s.ALD) * rA;
      s.AD += (adT - s.AD) * rD;
      const UK = (K.UK0 + K.UKk * Math.pow(s.Ke / K.Ke0, K.EXK) * s.ALD * flow * s.AD) * Math.pow(gfr, 0.85);
      const FK = K.FK0 * (1 + 1.5 * Math.max(0, 1 - gfr)) * Math.sqrt(Math.max(0.01, s.AD));
      const Jin = K.kP * pmp * s.Ke;                                            // Na⁺/K⁺-ATP-аза: навътре
      const Jout = K.kP * K.rPL * lk * s.Ki * Math.pow(s.Ki / K.Ki0, K.gKi);    // канали за изтичане: навън
      const dAe = (p.IN - UK - FK) / 24 - Jin + Jout + p.LYS;
      const dAi = Jin - Jout - p.LYS;
      s.Ke = Math.max(0.4, s.Ke + dAe * h / K.Ve);
      s.Ki = Math.max(5, s.Ki + dAi * h / K.Vi);
      s.t += h;
    }
  }
  (window.__M = window.__M || {})[ID] = M;
  if (typeof zRegister !== "function") return;                 // в Node спираме тук
  const T_ = x => (window.T ? window.T(x) : x), EN = (window.__EN = window.__EN || {}), L = (bg, en) => { if (en) EN[bg] = en; return bg; };
  const f = (v, d) => (Number.isFinite(v) ? (typeof fmt === "function" ? fmt(v, d) : v.toFixed(d)) : "—").replace("-", "−");
  const C = { k: "#7048e8", na: "#f76707", h: "#4dabf7", pump: "#9aa0b4", enac: "#c2410c", romk: "#a98cd8",
    ald: "#e64980", ecg: "#c8102e", cell: "#d8a0ac", warn: "#e8590c", ok: "#4dabf7", ink: "rgba(255,255,255," };

  // ---------- СЪСТОЯНИЕ: единственият източник за 3D и 2D ----------
  const S = (window.__S = window.__S || {})[ID] = { p: M.params0(), s: null, t: 0 };
  S.s = M.init(S.p);
  const PRE = {
    norm: { n: L("Здрав възрастен", "Healthy adult"), set: {},
      info: L("Прием 100 mmol/ден, от тях 92 излизат с урината и 8 с изпражненията. Плазменият калий стои на 4,2 mmol/L, вътре в клетките 140 — 98 % от общите 3980 mmol.",
        "An intake of 100 mmol/day, of which 92 leave in the urine and 8 in the stool. Plasma potassium sits at 4.2 mmol/L and 140 inside the cells — 98 % of the total 3980 mmol.") },
    loop: { n: L("Бримков диуретик", "Loop diuretic"), set: { FLOW: 260, ALDX: 150, IN: 70 },
      info: L("Две причини се събират: силният дистален поток отваря BK канала, а загубата на обем вдига алдостерона. За седмица плазменото ниво пада под 3,5, а дефицитът е 200–300 mmol.",
        "Two causes add up: the brisk distal flow opens the BK channel, and the loss of volume raises aldosterone. Within a week the plasma level falls below 3.5 and the deficit reaches 200–300 mmol.") },
    dka: { n: L("Диабетна кетоацидоза", "Diabetic ketoacidosis"), set: { PH: -0.15, INS: 35, FLOW: 160, IN: 25 },
      info: L("Капанът на темата: липсата на инсулин и ацидозата държат калия извън клетките, затова плазменото ниво е високо, а осмотичната диуреза вече е изнесла стотици милимоли. Започне ли инсулин, нивото пада рязко.",
        "The trap of this topic: the lack of insulin and the acidosis hold potassium outside the cells, so the plasma level is high while the osmotic diuresis has already removed hundreds of millimoles. Once insulin starts, the level drops sharply.") },
    ckd: { n: L("Бъбречна недостатъчност с блокиран алдостерон", "Kidney failure with aldosterone blocked"), set: { GFR: 18, ALDX: 35 },
      info: L("Бъбречна функция 18 % плюс АСЕ-инхибитор или спиронолактон. Малкото останали нефрони не могат да секретират без алдостерон; колонът поема част от товара, но не достатъчно.",
        "Kidney function at 18 % plus an ACE inhibitor or spironolactone. The few remaining nephrons cannot secrete without aldosterone; the colon takes part of the load, but not enough.") },
    crush: { n: L("Смазване на мускул (рабдомиолиза)", "Crush injury (rhabdomyolysis)"), set: { LYS: 40, GFR: 25 },
      info: L("Разпадащият се мускул изсипва 40 mmol калий на час, а миоглобинът е увредил бъбрека. Общият калий в тялото не се променя — променя се само къде стои той.",
        "The breaking-down muscle pours out 40 mmol of potassium an hour while myoglobin has injured the kidney. Total body potassium does not change — only where it sits.") }
  };
  const KEYS = ["IN", "GFR", "INS", "PH", "ALDX", "FLOW", "LYS"];
  const full = p => { const o = Object.assign(M.params0(), (PRE[p.pre] || {}).set || {}); KEYS.forEach(k => { if (p[k] != null) o[k] = p[k]; }); return o; };

  // ---------- ИЗГЛЕД ----------
  const SL = [
    { k: "IN", label: L("Прием с храната", "Intake with food"), min: 0, max: 400, step: 10, value: 100, unit: "mmol/" + L("ден", "day"), hint: L("обичайно 50–150", "usually 50–150") },
    { k: "GFR", label: L("Бъбречна функция", "Kidney function"), min: 5, max: 120, step: 1, value: 100, unit: "%", hint: L("100 % = 180 L/ден", "100 % = 180 L/day") },
    { k: "INS", label: L("Инсулин и β₂", "Insulin and β₂"), min: 0, max: 220, step: 5, value: 100, unit: "%", hint: L("действат на помпата", "they act on the pump") },
    { k: "ALDX", label: L("Минералкортикоид", "Mineralocorticoid"), min: 0, max: 300, step: 5, value: 100, unit: "%", hint: L("спиронолактон сваля, алдостероном качва", "spironolactone lowers it, an aldosteronoma raises it") },
    { k: "FLOW", label: L("Дистален поток", "Distal flow"), min: 20, max: 300, step: 5, value: 100, unit: "%", hint: L("диуретиците го качват", "diuretics raise it") },
    { k: "PH", label: L("Отместване на pH", "pH shift"), min: -0.2, max: 0.2, step: 0.01, value: 0, unit: L("ед.", "units"), hint: L("минус = ацидоза", "minus = acidosis") }
  ];
  const TX = {
    ecf: L("Извънклетъчна", "Extracellular"), icf: L("Вътреклетъчна", "Intracellular"),
    inn: L("прием", "intake"), ur: L("урина", "urine"), st: L("черво", "gut"), pump: L("помпа", "pump"), leak: L("утечка", "leak"),
    ecg: L("ЕКГ", "ECG"), th: "h", mm: "mmol/L", mmd: "mmol/" + L("ден", "day"), mmol: "mmol", mv: "mV",
    ref: L("референтен коридор", "reference range"), tot: L("Общ калий", "Total potassium"),
    dx: [L("нормален калиев баланс", "normal potassium balance"), L("лека хипокалиемия", "mild hypokalaemia"),
      L("тежка хипокалиемия", "severe hypokalaemia"), L("лека хиперкалиемия", "mild hyperkalaemia"),
      L("тежка хиперкалиемия", "severe hyperkalaemia"), L("животозастрашаваща хиперкалиемия", "life-threatening hyperkalaemia")]
  };

  // ---------- информационна графика: двата обема вляво, ЕКГ вдясно ----------
  function ecgPath(g, x0, y0, w, h, d) {
    // един удар: P (Pamp) → QRS (ширина QRS ms) → T (Tamp) → U (Uamp); хоризонталната ос е 0,8 s
    const beat = w / 2, qw = Math.min(0.42, d.QRS / 1000 / 0.8);   // дял от удара
    const pt = [];
    const add = (u, v) => pt.push([x0 + u * beat, y0 - v * h * 0.42]);
    for (let b = 0; b < 2; b++) {
      const o = b * beat, A = (u, v) => pt.push([x0 + o + u * beat, y0 - v * h * 0.42]);
      A(0, 0);
      for (let i = 0; i <= 10; i++) { const u = 0.06 + 0.10 * i / 10; A(u, 0.26 * d.Pamp * Math.sin(Math.PI * i / 10)); }
      A(0.20, 0); A(0.26, 0);
      A(0.26 + qw * 0.14, -0.14);                       // Q
      A(0.26 + qw * 0.45, 1.0);                         // R
      A(0.26 + qw * 0.80, -0.30);                       // S
      A(0.26 + qw, 0);
      const t0 = 0.30 + qw;
      for (let i = 0; i <= 14; i++) { const u = t0 + 0.26 * i / 14; A(u, 0.34 * d.Tamp * Math.sin(Math.PI * i / 14)); }
      if (d.Uamp > 0.02) for (let i = 0; i <= 8; i++) { const u = t0 + 0.30 + 0.14 * i / 8; A(u, 0.12 * d.Uamp * Math.sin(Math.PI * i / 8)); }
      A(0.98, 0);
    }
    void add;
    g.beginPath(); pt.forEach((q, i) => (i ? g.lineTo(q[0], q[1]) : g.moveTo(q[0], q[1]))); g.stroke();
  }

  function draw(g) {
    const s = S.s, P = S.p, d = M.derived(s, P), W = C.ink;
    g.fillStyle = "#16181c"; g.fillRect(0, 0, 640, 300); g.textBaseline = "alphabetic"; g.textAlign = "left"; g.lineJoin = "round"; g.lineCap = "round";
    g.fillStyle = W + ".14)"; g.fillRect(330, 14, 1, 272);

    // --- двата обема: ширината е пропорционална на обема, точките — на концентрацията ---
    const bx = 16, by = 52, bw = 296;
    const we = Math.round(bw * K.Ve / (K.Ve + K.Vi)), wi = bw - we;
    const boxH = 128;
    const vol = (x, w, lab, lit, col, conc, cmax, n) => {
      g.fillStyle = "rgba(255,255,255,.05)"; g.fillRect(x, by, w, boxH);
      g.strokeStyle = col + "55"; g.lineWidth = 1.2; g.strokeRect(x + 0.5, by + 0.5, w - 1, boxH - 1);
      g.font = "600 11.5px Commissioner, sans-serif"; g.fillStyle = W + ".82)"; g.fillText(T_(lab), x + 8, by - 16);
      g.font = "10.5px Commissioner, sans-serif"; g.fillStyle = W + ".5)"; g.fillText(lit, x + 8, by - 4);
      const cols = Math.max(2, Math.floor((w - 16) / 13));
      const dots = Math.max(1, Math.round(n * Math.min(1.6, conc / cmax)));
      g.fillStyle = col;
      for (let i = 0; i < dots; i++) {
        const cx = x + 12 + (i % cols) * 13, cy = by + 34 + Math.floor(i / cols) * 12.5;
        if (cy > by + boxH - 22) break;
        g.beginPath(); g.arc(cx, cy, 3, 0, 6.3); g.fill();
      }
      g.font = "600 15px Commissioner, sans-serif"; g.fillStyle = W + ".92)"; g.textAlign = "center";
      g.fillText(f(conc, 1), x + w / 2, by + boxH - 8); g.textAlign = "left";
    };
    vol(bx, we, TX.ecf, "14 L", C.k, s.Ke, 6, 26);
    vol(bx + we, wi, TX.icf, "28 L", C.k, s.Ki, 150, 84);

    // помпа и утечка между обемите
    const mx = bx + we;
    g.strokeStyle = C.pump; g.lineWidth = 2.2;
    const arrow = (x, y, dir, len, col, w2) => {
      g.strokeStyle = col; g.lineWidth = w2 || 2.2;
      g.beginPath(); g.moveTo(x, y); g.lineTo(x + dir * len, y); g.stroke();
      g.beginPath(); g.moveTo(x + dir * len, y); g.lineTo(x + dir * (len - 6), y - 4); g.lineTo(x + dir * (len - 6), y + 4); g.closePath();
      g.fillStyle = col; g.fill();
    };
    const pmp = 0.75 + 0.25 * (P.INS / 100), lkv = 1 - K.CPH * P.PH;
    arrow(mx - 13, by + 24, 1, 14 + 12 * Math.min(1.4, pmp), C.pump);
    arrow(mx + 13, by + boxH - 30, -1, 14 + 12 * Math.min(1.6, lkv), C.romk);
    g.font = "10px Commissioner, sans-serif"; g.fillStyle = W + ".55)"; g.textAlign = "center";
    g.fillText(T_(TX.pump), mx + 14, by + 18); g.fillText(T_(TX.leak), mx - 14, by + boxH - 36); g.textAlign = "left";

    // прием отгоре, загуби отдолу
    const flux = (x, y, lab, val, col, dir) => {
      arrow(x, y, dir, 22, col, 2);
      g.font = "10px Commissioner, sans-serif"; g.fillStyle = W + ".55)"; g.fillText(T_(lab), x + (dir > 0 ? 26 : -64), y - 6);
      g.font = "600 11.5px Commissioner, sans-serif"; g.fillStyle = W + ".9)"; g.fillText(f(val, 0) + " " + T_(TX.mmd), x + (dir > 0 ? 26 : -64), y + 8);
    };
    flux(bx - 2, by + boxH + 28, TX.inn, P.IN, C.k, 1);
    flux(bx + we + 86, by + boxH + 28, TX.ur, d.UK, C.romk, 1);
    flux(bx + we + 190, by + boxH + 28, TX.st, d.FK, C.enac, 1);

    // общ калий и дефицит
    g.font = "10.5px Commissioner, sans-serif"; g.fillStyle = W + ".55)"; g.fillText(T_(TX.tot), bx, 24);
    g.font = "600 13px Commissioner, sans-serif"; g.fillStyle = Math.abs(d.Kdef) > 150 ? C.warn : W + ".92)";
    g.fillText(f(d.Ktot, 0) + " " + T_(TX.mmol) + "  (" + (d.Kdef >= 0 ? "+" : "−") + f(Math.abs(d.Kdef), 0) + ")", bx + 86, 24);

    // --- вдясно: ЕКГ и референтните ленти ---
    const rx = 350, rw = 274;
    g.font = "600 11.5px Commissioner, sans-serif"; g.fillStyle = W + ".82)"; g.fillText(T_(TX.ecg), rx, 24);
    g.fillStyle = "rgba(255,255,255,.04)"; g.fillRect(rx, 34, rw, 96);
    g.strokeStyle = W + ".10)"; g.lineWidth = 1; g.beginPath(); g.moveTo(rx, 100.5); g.lineTo(rx + rw, 100.5); g.stroke();
    g.strokeStyle = C.ecg; g.lineWidth = 2;
    ecgPath(g, rx + 6, 100, rw - 12, 120, d);

    const rows = [
      [L("Калий в плазмата", "Plasma potassium"), s.Ke, 3.5, 5.0, 9, TX.mm, C.k, 1],
      [L("Калий с урината", "Urinary potassium"), d.UK, 25, 125, 300, TX.mmd, C.romk, 0],
      [L("Потенциал на покой", "Resting potential"), -d.Vm, 84, 94, 115, TX.mv, C.pump, 0]
    ];
    rows.forEach((r, i) => {
      const y = 158 + i * 34, w = rw;
      g.font = "10.5px Commissioner, sans-serif"; g.fillStyle = W + ".6)"; g.fillText(T_(r[0]), rx, y - 4);
      g.fillStyle = W + ".07)"; g.fillRect(rx, y, w, 11);
      g.fillStyle = "rgba(112,72,232,.20)"; g.fillRect(rx + w * r[2] / r[4], y, w * (r[3] - r[2]) / r[4], 11);
      g.fillStyle = r[6]; g.fillRect(rx, y, Math.max(2, w * Math.min(1, r[1] / r[4])), 11);
      const bad = r[1] < r[2] || r[1] > r[3];
      g.font = "600 11.5px Commissioner, sans-serif"; g.fillStyle = bad ? C.warn : W + ".92)"; g.textAlign = "right";
      g.fillText((i === 2 ? "−" : "") + f(r[1], r[7]) + " " + T_(r[5]), rx + w, y - 4); g.textAlign = "left";
    });
    g.font = "600 12px Commissioner, sans-serif"; g.fillStyle = d.dx === 0 ? C.ok : C.warn;
    g.fillText(T_(TX.dx[d.dx]), rx, 288);
    g.font = "10.5px Commissioner, sans-serif"; g.fillStyle = W + ".5)"; g.textAlign = "right";
    g.fillText(f(s.t, 0) + " " + TX.th, rx + rw, 288); g.textAlign = "left";
  }

  function stats() {
    const s = S.s, P = S.p, d = M.derived(s, P);
    const a = [
      [L("Калий в плазмата", "Plasma potassium"), f(s.Ke, 2) + " mmol/L"],
      [L("Калий в клетките", "Potassium in cells"), f(s.Ki, 0) + " mmol/L"],
      [L("Общ калий в тялото", "Total body potassium"), f(d.Ktot, 0) + " mmol"],
      [L("Излишък или дефицит", "Surplus or deficit"), (d.Kdef >= 0 ? "+" : "−") + f(Math.abs(d.Kdef), 0) + " mmol"],
      [L("Калий с урината", "Urinary potassium"), f(d.UK, 0) + " " + T_(TX.mmd)],
      [L("Калий с изпражненията", "Faecal potassium"), f(d.FK, 0) + " " + T_(TX.mmd)],
      [L("Дневен баланс", "Daily balance"), (d.bal >= 0 ? "+" : "−") + f(Math.abs(d.bal), 0) + " " + T_(TX.mmd)],
      [L("Равновесен потенциал", "Equilibrium potential"), f(d.EK, 0) + " mV"],
      [L("Потенциал на покой", "Resting potential"), f(d.Vm, 0) + " mV"],
      [L("Височина на Т вълната", "T wave height"), f(100 * d.Tamp, 0) + " %"],
      [L("Ширина на QRS", "QRS width"), f(d.QRS, 0) + " ms"],
      [L("Алдостерон", "Aldosterone"), f(100 * s.ALD, 0) + " %"],
      [L("Калиева адаптация", "Potassium adaptation"), f(100 * s.AD, 0) + " %"],
      [L("Време", "Time"), f(s.t, 0) + " " + TX.th]
    ];
    return a.map(x => [T_(x[0]), x[1]]);
  }

  function note() {
    const s = S.s, P = S.p, d = M.derived(s, P);
    const ke = f(s.Ke, 2), def = f(Math.abs(d.Kdef), 0), uk = f(d.UK, 0);
    if (d.dx >= 4) return T_(L(
      "Калият е " + ke + " mmol/L, QRS е " + f(d.QRS, 0) + " ms, а Т вълната е " + f(100 * d.Tamp, 0) + " % от нормата. Първият ход е калциев глюконат — той не мести калий, а връща прага на възбудимост. После инсулин с глюкоза мести калия в клетките, но само диуретик, смола или диализа го маха от тялото.",
      "Potassium is " + ke + " mmol/L, the QRS is " + f(d.QRS, 0) + " ms and the T wave is " + f(100 * d.Tamp, 0) + " % of normal. The first move is calcium gluconate — it moves no potassium, it restores the threshold of excitability. Insulin with glucose then shifts potassium into the cells, but only a diuretic, a binder or dialysis removes it from the body."));
    if (d.dx === 3) return T_(L(
      "Калият е " + ke + " mmol/L при екскреция " + uk + " mmol/ден. Ниска екскреция при високо плазмено ниво сочи към бъбрека или към липса на алдостерон; висока означава, че калият идва отнякъде по-бързо, отколкото бъбрекът го изнася.",
      "Potassium is " + ke + " mmol/L with an excretion of " + uk + " mmol/day. A low excretion with a high plasma level points to the kidney or to a lack of aldosterone; a high one means potassium is arriving faster than the kidney can export it."));
    if (d.dx >= 1) return T_(L(
      "Калият е " + ke + " mmol/L, а дефицитът е около " + def + " mmol — правилото е приблизително 300 mmol за всеки 1 mmol/L под нормата. Екскрецията с урината е " + uk + " mmol/ден: над 30 означава бъбречна загуба, под 20 — загуба през червото или изместване в клетките.",
      "Potassium is " + ke + " mmol/L and the deficit is about " + def + " mmol — the rule is roughly 300 mmol for every 1 mmol/L below normal. Urinary excretion is " + uk + " mmol/day: above 30 means a renal loss, below 20 a loss through the gut or a shift into the cells."));
    if (Math.abs(d.Kdef) > 150) return T_(L(
      "Плазменото ниво е нормално (" + ke + " mmol/L), но общият калий се е отместил с " + def + " mmol. Точно това прави темата трудна: нивото в плазмата показва само 2 % от запасите.",
      "The plasma level is normal (" + ke + " mmol/L), yet total body potassium has moved by " + def + " mmol. This is exactly what makes the topic hard: the plasma level shows only 2 % of the stores."));
    return T_(L(
      "Балансът е затворен: " + f(P.IN, 0) + " mmol влизат, " + uk + " излизат с урината и " + f(d.FK, 0) + " с изпражненията. Плазменото ниво стои на " + ke + " mmol/L, потенциалът на покой е " + f(d.Vm, 0) + " mV.",
      "The balance is closed: " + f(P.IN, 0) + " mmol in, " + uk + " out in the urine and " + f(d.FK, 0) + " in the stool. The plasma level holds at " + ke + " mmol/L and the resting potential is " + f(d.Vm, 0) + " mV."));
  }

  const tw = h => { const b = h.length ? h[h.length - 1][0] : 0; return [Math.max(0, b - 168), Math.max(24, b)]; };
  const plots = [
    { f: (p, R, h) => { const x = h.map(a => a[0]), tx = tw(h);
      return { xmin: tx[0], xmax: tx[1], ymin: 1.5, ymax: 8.5, xlabel: TX.th, ylabel: T_(TX.mm),
        series: [{ x, y: h.map(a => a[1]), color: C.k, width: 2.4 },
          { x: tx, y: [3.5, 3.5], color: "rgba(255,255,255,.28)", width: 1 },
          { x: tx, y: [5.0, 5.0], color: "rgba(255,255,255,.28)", width: 1 }] }; } },
    { f: (p, R, h) => { const x = h.map(a => a[0]), tx = tw(h), hi = Math.max(150, ...h.map(a => a[2]));
      return { xmin: tx[0], xmax: tx[1], ymin: 0, ymax: hi * 1.15, xlabel: TX.th, ylabel: T_(TX.mmd),
        series: [{ x, y: h.map(a => a[2]), color: C.romk, width: 2.4 },
          { x, y: h.map(() => S.p.IN), color: C.k, width: 1.6 }] }; } }
  ];

  /*GEN:BEGIN*/
const tests=[
 {q:L("Колко от калия в тялото стои извън клетките?","How much of the body's potassium sits outside the cells?"),
  opts:[L("Около 80 %","About 80 %"),L("Около 2 %","About 2 %"),L("Около половината","About half"),L("Около 20 %","About 20 %")],a:1,lvl:"R",stg:1,
  why:[L("Обърнато: 98 % от калия е вътре в клетките.","The other way round: 98 % of potassium is inside the cells."),
   L("Вярно: 59 mmol в 14 L срещу 3920 mmol вътре в клетките.","Correct: 59 mmol in 14 L against 3920 mmol inside the cells."),
   L("Това важи за натрия, не за калия.","That holds for sodium, not for potassium."),
   L("Твърде много: тогава плазменото ниво би било много по-стабилно.","Too much: the plasma level would then be far steadier.")],
  expl:L("Затова едно и също плазмено ниво може да стои над много различни запаси — нормален калий при дефицит от 400 mmol е обичайна находка.","This is why the same plasma level can sit on top of very different stores — a normal potassium with a 400 mmol deficit is a common finding.")},
 {q:L("Инсулинът сваля плазмения калий. Къде отива той?","Insulin lowers the plasma potassium. Where does it go?"),
  opts:[L("Влиза в клетките","Into the cells"),L("Излиза с изпражненията","Out in the stool"),L("Изнася се с урината","Out in the urine"),L("Свързва се с албумина","Bound to albumin")],a:0,lvl:"R",stg:2,
  why:[L("Вярно: инсулинът ускорява Na⁺/K⁺-ATP-азата и калият влиза в мускула и черния дроб.","Correct: insulin speeds up the Na⁺/K⁺-ATPase and potassium enters muscle and liver."),
   L("Чревната загуба остава същата.","The intestinal loss stays the same."),
   L("Инсулинът не действа на бъбречната секреция; общият калий не се променя.","Insulin does not act on renal secretion; total body potassium does not change."),
   L("Калият не се свързва с белтъци — за разлика от калция.","Potassium does not bind to proteins — unlike calcium.")],
  expl:L("Затова инсулинът с глюкоза действа за 15 min и трае няколко часа, но не маха и един милимол от тялото — след него нивото се връща, ако калият не е изкаран.","This is why insulin with glucose works within 15 min and lasts a few hours, yet removes not one millimole from the body — the level returns unless the potassium is taken out.")},
 {q:L("Минерална ацидоза сваля pH с 0,1. Какво става с плазмения калий?","A mineral acidosis lowers pH by 0.1. What happens to plasma potassium?"),
  opts:[L("Качва се с ≈ 3 mmol/L","Rises by ≈ 3 mmol/L"),L("Качва се с ≈ 0,6 mmol/L","Rises by ≈ 0.6 mmol/L"),L("Пада с ≈ 0,6 mmol/L","Falls by ≈ 0.6 mmol/L"),L("Не се променя","Does not change")],a:1,lvl:"U",stg:2,
  why:[L("Твърде много: такава промяна би била смъртоносна при всяка лека ацидоза.","Far too much: such a change would be lethal with every mild acidosis."),
   L("Вярно: H⁺ влиза в клетките, а калият излиза, за да се запази зарядът.","Correct: H⁺ enters the cells and potassium leaves to keep the charge balanced."),
   L("Обратна посока: това става при алкалоза.","The other direction: that is what alkalosis does."),
   L("Промяната е значителна и бърза — за минути до часове.","The change is large and fast — within minutes to hours.")],
  expl:L("Диапазонът е широк (0,2–1,7) и зависи от киселината: солната и другите минерални киселини местят най-много калий, млечната и кетокиселините — почти никак.","The range is wide (0.2–1.7) and depends on the acid: hydrochloric and other mineral acids move the most potassium, lactic and keto acids almost none.")},
 {q:L("Кой йон прави лумена на събирателния канал отрицателен и така задвижва секрецията на калий?","Which ion makes the collecting duct lumen negative and so drives potassium secretion?"),
  opts:[L("Калцият през TRPV5","Calcium through TRPV5"),L("Водородът през H⁺-ATP-аза","Hydrogen through the H⁺-ATPase"),L("Натрият през ENaC","Sodium through ENaC"),L("Хлорът през CFTR","Chloride through CFTR")],a:2,lvl:"R",stg:4,
  why:[L("Калцият се реабсорбира в дисталния навит канал и не участва.","Calcium is reabsorbed in the distal convoluted tubule and takes no part."),
   L("H⁺-ATP-азата е на интеркаларните клетки тип A и прави лумена по-положителен.","The H⁺-ATPase sits on type A intercalated cells and makes the lumen more positive."),
   L("Вярно: ENaC вкарва Na⁺ без придружаващ анион и оставя лумена отрицателен.","Correct: ENaC brings Na⁺ in without an accompanying anion and leaves the lumen negative."),
   L("Хлорът върви след натрия и намалява, а не създава отрицателния заряд.","Chloride follows sodium and reduces, rather than creates, the negative charge.")],
  expl:L("Затова амилоридът, който блокира ENaC, спира и секрецията на калий — и затова калий-съхраняващите диуретици могат да докарат хиперкалиемия.","This is why amiloride, which blocks ENaC, also stops potassium secretion — and why potassium-sparing diuretics can cause hyperkalaemia.")},
 {q:L("Защо бримковият диуретик сваля калия, щом не действа на събирателния канал?","Why does a loop diuretic lower potassium when it does not act on the collecting duct?"),
  opts:[L("Спира инсулина","It stops insulin"),L("Блокира ROMK в бримката","It blocks ROMK in the loop"),L("Увеличава дисталния поток и доставката на Na⁺","It raises distal flow and sodium delivery"),L("Понижава алдостерона","It lowers aldosterone")],a:2,lvl:"U",stg:4,
  why:[L("Инсулинът не участва.","Insulin takes no part."),
   L("Той блокира NKCC2; ROMK в бримката всъщност рециклира калий и не е мишената.","It blocks NKCC2; ROMK in the loop actually recycles potassium and is not the target."),
   L("Вярно: повече течност и натрий стигат до събирателния канал, луменът става по-отрицателен и BK каналът се отваря.","Correct: more fluid and sodium reach the collecting duct, the lumen becomes more negative and the BK channel opens."),
   L("Обратното: загубата на обем вдига алдостерона и засилва секрецията.","The opposite: volume loss raises aldosterone and strengthens secretion.")],
  expl:L("Двете причини се събират: по-силен поток плюс вторичен хипералдостеронизъм. Затова хипокалиемията при бримков диуретик се развива за дни, а не за часове.","The two causes add up: a brisker flow plus secondary hyperaldosteronism. This is why hypokalaemia from a loop diuretic develops over days, not hours.")},
 {q:L("Кой е първият признак на хиперкалиемия върху ЕКГ?","What is the first sign of hyperkalaemia on the ECG?"),
  opts:[L("Видима U вълна","A visible U wave"),L("Разширен QRS","A wide QRS"),L("Висока остра Т вълна","A tall peaked T wave"),L("Изчезнала P вълна","A lost P wave")],a:2,lvl:"R",stg:5,
  why:[L("U вълната е признак на хипокалиемия, не на хиперкалиемия.","The U wave is a sign of hypokalaemia, not hyperkalaemia."),
   L("Разширяването идва по-късно, обикновено над 6,5 mmol/L.","Widening comes later, usually above 6.5 mmol/L."),
   L("Вярно: Т вълната се заостря и израства още при 5,5–6,5 mmol/L.","Correct: the T wave peaks and grows as early as 5.5–6.5 mmol/L."),
   L("P вълната се губи след разширяването на QRS.","The P wave disappears after the QRS widens.")],
  expl:L("Редът е: висока Т → удължен PR → изчезнала P → широк QRS → синусоида → асистолия. Липсата на промени в ЕКГ обаче не изключва опасно ниво.","The order is: tall T → long PR → lost P → wide QRS → sine wave → asystole. A normal ECG, however, does not rule out a dangerous level.")},
 {q:L("Болен с диабетна кетоацидоза има калий 5,4 mmol/L. Кое е вярно за запасите му?","A patient in diabetic ketoacidosis has a potassium of 5.4 mmol/L. What is true of the stores?"),
  opts:[L("Запасите са нормални","The stores are normal"),L("Има излишък от калий","There is a surplus of potassium"),L("Има голям дефицит","There is a large deficit"),L("Не може да се прецени изобщо","It cannot be judged at all")],a:2,lvl:"A",stg:1,
  why:[L("Осмотичната диуреза вече е изнесла стотици милимоли.","The osmotic diuresis has already removed hundreds of millimoles."),
   L("Високото плазмено ниво е от изместването навън, не от излишък.","The high plasma level comes from the shift out of cells, not from a surplus."),
   L("Вярно: ацидозата и липсата на инсулин държат калия извън клетките, а бъбрекът го губи — типично 300–600 mmol дефицит.","Correct: acidosis and the lack of insulin hold potassium outside the cells while the kidney loses it — typically a 300–600 mmol deficit."),
   L("Може: кетоацидозата почти винаги върви с дефицит.","It can: ketoacidosis almost always goes with a deficit.")],
  expl:L("Затова при започване на инсулин калият пада рязко. Правилото е: ако нивото е под 5,3, калият се добавя още в първия литър, а под 3,3 инсулинът се отлага.","This is why potassium falls sharply once insulin is started. The rule is: below 5.3 potassium goes into the first litre of fluid, and below 3.3 insulin is held back.")},
 {q:L("Защо при хронично бъбречно заболяване калият дълго остава нормален?","Why does potassium stay normal for a long time in chronic kidney disease?"),
  opts:[L("Клетките поемат всичко","The cells absorb all of it"),L("Останалите нефрони и колонът увеличават изнасянето","The remaining nephrons and the colon export more"),L("Алдостеронът спира","Aldosterone shuts down"),L("Приемът пада сам","Intake falls by itself")],a:1,lvl:"U",stg:6,
  why:[L("Вътреклетъчният обем не е безкраен буфер и се изчерпва.","The intracellular space is not an endless buffer and gets used up."),
   L("Вярно: всеки останал нефрон секретира повече, а фекалната загуба расте от 8 до над 30 mmol/ден.","Correct: each surviving nephron secretes more, and faecal loss rises from 8 to over 30 mmol/day."),
   L("Обратното: алдостеронът се вдига и помага.","The opposite: aldosterone rises and helps."),
   L("Приемът не се променя сам; ограничаването му е съвет, не физиология.","Intake does not change by itself; restricting it is advice, not physiology.")],
  expl:L("Затова хиперкалиемията обикновено идва чак под 20 % бъбречна функция — или по-рано, ако се добави АСЕ-инхибитор, спиронолактон или НСПВС.","This is why hyperkalaemia usually appears only below 20 % kidney function — or earlier if an ACE inhibitor, spironolactone or an NSAID is added.")},
 {q:L("Какво прави калциевият глюконат при хиперкалиемия?","What does calcium gluconate do in hyperkalaemia?"),
  opts:[L("Връща прага на възбудимост","Restores the threshold of excitability"),L("Мести калия в клетките","Moves potassium into cells"),L("Свързва калия в червото","Binds potassium in the gut"),L("Изнася калий с урината","Removes potassium in the urine")],a:0,lvl:"A",stg:6,
  why:[L("Вярно: калцият не мести калий — той отдалечава прага от потенциала на покой и пази сърцето за 30–60 min.","Correct: calcium moves no potassium — it moves the threshold away from the resting potential and protects the heart for 30–60 min."),
   L("Това правят инсулинът с глюкоза и β₂-агонистът.","That is what insulin with glucose and a β₂ agonist do."),
   L("Това прави свързващата смола.","That is what a binder does."),
   L("Това прави бримковият диуретик или диализата.","That is what a loop diuretic or dialysis does.")],
  expl:L("Затова след калций винаги следва ход, който наистина мести или маха калия: сам по себе си калцият печели време, но не променя нито едно ниво.","This is why calcium is always followed by a move that really shifts or removes potassium: on its own it buys time but changes no level.")},
 {q:L("Плазменият калий е 2,8 mmol/L. Какво става с потенциала на покой на мускулната клетка?","Plasma potassium is 2.8 mmol/L. What happens to the resting potential of a muscle cell?"),
  opts:[L("Хиперполяризира се","It hyperpolarises"),L("Става положителен","It becomes positive"),L("Деполяризира се","It depolarises"),L("Не се променя","It does not change")],a:0,lvl:"U",stg:3,
  why:[L("Вярно: отношението вътре/вън расте, EK става по-отрицателен и клетката се отдалечава от прага.","Correct: the inside/outside ratio rises, EK becomes more negative and the cell moves away from threshold."),
   L("Положителен потенциал на покой не се среща.","A positive resting potential does not occur."),
   L("Деполяризация настъпва при хиперкалиемия, не при хипокалиемия.","Depolarisation happens in hyperkalaemia, not hypokalaemia."),
   L("Потенциалът на покой зависи главно точно от този градиент.","The resting potential depends mainly on exactly this gradient.")],
  expl:L("Затова тежката хипокалиемия дава мускулна слабост до парализа: клетката е хиперполяризирана и по-трудно стига до прага.","This is why severe hypokalaemia causes muscle weakness up to paralysis: the cell is hyperpolarised and reaches threshold less easily.")},
 {q:L("Защо при хиперкалиемия клетките в крайна сметка стават по-трудно възбудими, въпреки че потенциалът се приближава до прага?","Why do cells finally become harder to excite in hyperkalaemia, even though the potential moves closer to threshold?"),
  opts:[L("Натриевите канали се инактивират","Sodium channels inactivate"),L("Помпата спира","The pump stops"),L("Калиевите канали се затварят","Potassium channels close"),L("Прагът се вдига","The threshold rises")],a:0,lvl:"A",stg:3,
  why:[L("Вярно: трайната деполяризация държи инактивационната врата на Na⁺ каналите затворена и клетката не може да задейства потенциал.","Correct: the sustained depolarisation holds the inactivation gate of the Na⁺ channels shut and the cell cannot fire."),
   L("Помпата работи — дори по-бързо, защото външният калий я подхранва.","The pump works — even faster, since external potassium feeds it."),
   L("Калиевите канали всъщност се отварят по-широко при висок външен калий.","Potassium channels actually open wider when external potassium is high."),
   L("Прагът се мести малко, но решаващото е инактивацията.","The threshold shifts a little, but inactivation is what decides.")],
  expl:L("Затова хиперкалиемията първо увеличава възбудимостта (за кратко), а после я унищожава — и затова ЕКГ минава от високи Т вълни към широк QRS и спиране.","This is why hyperkalaemia first raises excitability (briefly) and then destroys it — and why the ECG moves from tall T waves to a wide QRS and arrest.")},
 {q:L("Болен приема 300 mmol калий дневно от плодове и зеленчуци. Какво показва плазменото му ниво след седмица?","A person takes 300 mmol of potassium a day from fruit and vegetables. What does the plasma level show after a week?"),
  opts:[L("Без промяна от 4,2","Unchanged at 4.2"),L("Под 3,5 mmol/L","Below 3.5 mmol/L"),L("Около 4,5–5,0 mmol/L","About 4.5–5.0 mmol/L"),L("Над 6 mmol/L","Above 6 mmol/L")],a:2,lvl:"A",stg:4,
  why:[L("Малка промяна все пак има — тя е част от сигнала, който усилва секрецията.","There is a small change — it is part of the signal that strengthens secretion."),
   L("Високият прием не сваля калия.","A high intake does not lower potassium."),
   L("Вярно: бъбрекът увеличава екскрецията почти колкото приема; нивото се вдига само с 0,3–0,6 mmol/L.","Correct: the kidney raises excretion almost to match intake; the level rises by only 0.3–0.6 mmol/L."),
   L("Здравият бъбрек не допуска такова ниво при запазена функция.","A healthy kidney does not allow such a level while function is preserved.")],
  expl:L("Адаптацията е двойна: плазменото ниво усилва секрецията веднага, а за дни плътността на ROMK и BK в събирателния канал нараства — това е калиевата адаптация.","The adaptation is twofold: the plasma level strengthens secretion at once, and over days the density of ROMK and BK in the collecting duct grows — this is potassium adaptation.")},
 {q:L("Кое изследване разграничава бъбречна от извънбъбречна причина за хипокалиемия?","Which test separates a renal from a non-renal cause of hypokalaemia?"),
  opts:[L("Натрий в серума","Serum sodium"),L("Осмоларитет на плазмата","Plasma osmolality"),L("Креатинин в серума","Serum creatinine"),L("Калий в урината за 24 часа","Urine potassium over 24 hours")],a:3,lvl:"A",stg:4,
  why:[L("Натрият не казва нищо за източника на калиевата загуба.","Sodium says nothing about the source of the potassium loss."),
   L("Осмоларитетът помага при натриеви нарушения, не тук.","Osmolality helps with sodium disorders, not here."),
   L("Креатининът показва бъбречната функция, но не и откъде изтича калият.","Creatinine shows kidney function, but not where the potassium is leaking from."),
   L("Вярно: под 20 mmol/ден загубата е извън бъбрека (черво, изместване), над 30 mmol/ден — бъбречна.","Correct: below 20 mmol/day the loss is outside the kidney (gut, shift), above 30 mmol/day it is renal.")],
  expl:L("Същата логика важи и за хиперкалиемия: ниска уринна екскреция при високо плазмено ниво сочи към бъбрека или към липса на алдостерон.","The same logic applies to hyperkalaemia: a low urinary excretion with a high plasma level points to the kidney or to a lack of aldosterone.")},
];
const EXP=[
 {q:L("Инфузия глюкоза с инсулин при здрав човек: какво се променя след 4 часа?","Glucose with insulin in a healthy person: what changes after 4 hours?"),
  opts:[L("Плазменият калий пада, общият остава същият","Plasma potassium falls, total body potassium stays the same"),L("И плазменият, и общият падат","Both plasma and total fall"),L("Само общият пада","Only total falls"),L("Нищо не се променя","Nothing changes")],a:0,set:{"INS": 220},
  expl:L("Помпата работи по-бързо, калият влиза в мускула и черния дроб: плазменото ниво пада с 0,8–1,0 mmol/L. От тялото не излиза нищо — общият калий стои на 3980 mmol.","The pump runs faster and potassium enters muscle and liver: the plasma level falls by 0.8–1.0 mmol/L. Nothing leaves the body — total potassium stays at 3980 mmol.")},
 {q:L("β-блокер при здрав човек: накъде тръгва плазменият калий?","A β-blocker in a healthy person: which way does plasma potassium go?"),
  opts:[L("Нагоре с 0,3–0,5 mmol/L","Up by 0.3–0.5 mmol/L"),L("Надолу с 0,5 mmol/L","Down by 0.5 mmol/L"),L("Не се променя","No change"),L("Нагоре с 2 mmol/L","Up by 2 mmol/L")],a:0,set:{"INS": 55},
  expl:L("β₂-рецепторът подхранва помпата; блокирането ѝ оставя повече калий отвън. Промяната е малка при здрав бъбрек, но при бъбречно заболяване или заедно с АСЕ-инхибитор става значима.","The β₂ receptor feeds the pump; blocking it leaves more potassium outside. The change is small with healthy kidneys, but becomes significant in kidney disease or alongside an ACE inhibitor.")},
 {q:L("Минерална ацидоза с pH −0,15: какво показва плазменият калий?","A mineral acidosis of pH −0.15: what does the plasma potassium show?"),
  opts:[L("Вдига се с около 0,9 mmol/L","Rises by about 0.9 mmol/L"),L("Пада с 0,9 mmol/L","Falls by 0.9 mmol/L"),L("Не се променя","No change"),L("Вдига се с 4 mmol/L","Rises by 4 mmol/L")],a:0,set:{"PH": -0.15},
  expl:L("H⁺ влиза в клетките и изтласква K⁺ навън — приблизително 0,6 mmol/L на всеки 0,1 pH. Общият калий не се променя: това е чисто преразпределение.","H⁺ enters the cells and pushes K⁺ out — roughly 0.6 mmol/L for every 0.1 of pH. Total potassium does not change: this is pure redistribution.")},
 {q:L("Спиронолактон (минералкортикоидното действие пада до 10 %): какво става за една седмица?","Spironolactone (mineralocorticoid action down to 10 %): what happens over a week?"),
  opts:[L("Хиперкалиемия с ниска уринна екскреция","Hyperkalaemia with low urinary excretion"),L("Хипокалиемия","Hypokalaemia"),L("Нищо, бъбрекът компенсира","Nothing, the kidney compensates"),L("Хиперкалиемия с висока уринна екскреция","Hyperkalaemia with high urinary excretion")],a:0,set:{"ALDX": 10},
  expl:L("Без алдостерон ENaC и ROMK са малко: луменът не става достатъчно отрицателен и секрецията пада. Калият се натрупва, а урината остава бедна на калий — точно това разграничава причината.","Without aldosterone there are few ENaC and ROMK channels: the lumen does not become negative enough and secretion falls. Potassium accumulates while the urine stays poor in potassium — exactly what separates the cause.")},
 {q:L("Бримков диуретик за седмица при непроменен прием: какво показва общият калий?","A loop diuretic for a week with unchanged intake: what does total body potassium show?"),
  opts:[L("Дефицит от 200–300 mmol","A deficit of 200–300 mmol"),L("Излишък от 200 mmol","A surplus of 200 mmol"),L("Без промяна","No change"),L("Дефицит от 2000 mmol","A deficit of 2000 mmol")],a:0,set:{"FLOW": 280},
  expl:L("Силният дистален поток отваря BK канала и измива калия. Плазменото ниво пада само с около 1 mmol/L, а дефицитът е стотици милимоли — съотношението е около 300 mmol на 1 mmol/L.","The brisk distal flow opens the BK channel and washes potassium out. The plasma level falls by only about 1 mmol/L while the deficit is hundreds of millimoles — roughly 300 mmol per 1 mmol/L.")},
 {q:L("Бъбречна функция 12 % при нормален прием: откъде излиза калият?","Kidney function at 12 % with a normal intake: where does the potassium leave?"),
  opts:[L("Делът на червото расте до една трета","The gut's share grows to about a third"),L("Само през бъбрека, както обикновено","Only through the kidney, as usual"),L("През потта","Through sweat"),L("Калият спира да излиза","Potassium stops leaving")],a:0,set:{"GFR": 12},
  expl:L("Колонът поема все по-голям дял: фекалната загуба се качва от 8 към над 20 mmol/ден под действието на алдостерона. Това отлага хиперкалиемията, но не я предотвратява.","The colon takes an ever larger share: faecal loss climbs from 8 to over 20 mmol/day under aldosterone. This delays hyperkalaemia but does not prevent it.")},
];
const gl=[
 {t:L("Хипокалиемия","Hypokalaemia"),re:"хипокалиеми[як]|хипокалиемична",d:L("Плазмен калий под 3,5 mmol/L. Дава мускулна слабост, запек, сплескана Т вълна и U вълна, а при стойности под 2,5 — рабдомиолиза и животозастрашаващи аритмии. Дефицитът е около 300 mmol за всеки 1 mmol/L под нормата.","A plasma potassium below 3.5 mmol/L. It causes muscle weakness, constipation, a flat T wave and a U wave; below 2.5 it causes rhabdomyolysis and life-threatening arrhythmias. The deficit is about 300 mmol for every 1 mmol/L below normal.")},
 {t:L("Хиперкалиемия","Hyperkalaemia"),re:"хиперкалиеми[як]|хиперкалиемична",d:L("Плазмен калий над 5,0 mmol/L. Най-честите причини са бъбречна недостатъчност, лекарства, които блокират алдостерона, и разпад на клетки. Опасността е сърдечна: висока Т вълна, широк QRS, синусоида, асистолия.","A plasma potassium above 5.0 mmol/L. The commonest causes are kidney failure, drugs that block aldosterone, and cell breakdown. The danger is cardiac: a tall T wave, a wide QRS, a sine wave, asystole.")},
 {t:L("Na⁺/K⁺-ATP-аза","Na⁺/K⁺-ATPase"),re:"Na.{0,2}/K.{0,2}-ATP-аза[та]*|натриево-калиева помпа",d:L("Помпата на всяка клетъчна мембрана: за една молекула ATP изнася 3 Na⁺ и внася 2 K⁺. Тя държи 98 % от калия вътре в клетките и прави градиента, от който идва потенциалът на покой. Инсулинът и β₂-стимулацията я ускоряват.","The pump on every cell membrane: for one ATP it exports 3 Na⁺ and imports 2 K⁺. It holds 98 % of potassium inside cells and builds the gradient that the resting potential comes from. Insulin and β₂ stimulation speed it up.")},
 {t:"ROMK",re:"ROMK|Kir1\\.1",d:L("Калиевият канал на луменната мембрана на главната клетка (Kir1.1). Отворен е постоянно и изнася калий, когато луменът е отрицателен. Алдостеронът увеличава броя му; богатият на калий прием също.","The potassium channel on the luminal membrane of the principal cell (Kir1.1). It is open at all times and exports potassium whenever the lumen is negative. Aldosterone increases its number, and so does a potassium-rich diet.")},
 {t:L("BK канал","BK channel"),re:"BK канал[ът]*|maxi-K",d:L("Вторият калиев канал на събирателния канал. Отваря се при силен поток в лумена — усеща срязващото напрежение. Затова всичко, което ускорява дисталния поток (бримков или тиазиден диуретик, осмотична диуреза), сваля калия.","The second potassium channel of the collecting duct. It opens with a brisk luminal flow — it senses shear stress. That is why anything speeding up distal flow (a loop or thiazide diuretic, an osmotic diuresis) lowers potassium.")},
 {t:"ENaC",re:"ENaC|епителен натриев канал",d:L("Епителният натриев канал на луменната мембрана. Вкарва Na⁺ без придружаващ анион и прави лумена отрицателен — това е движещата сила за секрецията на калий. Амилоридът го блокира и задържа калий.","The epithelial sodium channel on the luminal membrane. It brings Na⁺ in without an accompanying anion and makes the lumen negative — that is the driving force for potassium secretion. Amiloride blocks it and retains potassium.")},
 {t:L("Алдостерон","Aldosterone"),re:"алдостерон[ът]*",d:L("Стероидът от гломерулозната зона. Отделя се при висок калий и при ангиотензин II; увеличава ENaC, ROMK и Na⁺/K⁺-ATP-азата на главната клетка и така усилва едновременно задържането на натрий и изнасянето на калий.","The steroid from the zona glomerulosa. It is released by a high potassium and by angiotensin II; it increases ENaC, ROMK and the Na⁺/K⁺-ATPase of the principal cell, and so strengthens sodium retention and potassium export at once.")},
 {t:L("Вътрешен калиев баланс","Internal potassium balance"),re:"вътрешен[ия]*т? калиев баланс|трансцелуларно изместване",d:L("Разпределението между извънклетъчната течност и клетките. Мести се за минути до часове: инсулин, β₂-стимулация и алкалоза вкарват калия навътре; ацидоза, хиперосмоларитет, β-блокада и клетъчен разпад го изкарват.","The distribution between the extracellular fluid and the cells. It shifts within minutes to hours: insulin, β₂ stimulation and alkalosis move potassium in; acidosis, hyperosmolality, β-blockade and cell breakdown move it out.")},
 {t:L("Външен калиев баланс","External potassium balance"),re:"външен[ия]*т? калиев баланс",d:L("Приетото срещу изнесеното: 50–150 mmol/ден влизат с храната, 90–95 % излизат с урината и 5–10 % с изпражненията. Бъбрекът има нужда от часове до дни, за да изравни баланса — затова преразпределението винаги е първата защита.","Intake against output: 50–150 mmol/day enter with food, 90–95 % leave in the urine and 5–10 % in the stool. The kidney needs hours to days to match the balance — which is why redistribution is always the first defence.")},
 {t:L("Калиева адаптация","Potassium adaptation"),re:"калиева[та]* адаптация",d:L("Увеличаването на капацитета за секреция при траен висок прием: за дни броят на ROMK и BK каналите в събирателния канал нараства. Затова здрав човек понася 300 mmol дневно с плазмено ниво, вдигнато само с 0,3–0,6 mmol/L.","The rise in secretory capacity with a sustained high intake: over days the number of ROMK and BK channels in the collecting duct grows. This is why a healthy person tolerates 300 mmol a day with the plasma level up by only 0.3–0.6 mmol/L.")},
 {t:L("Равновесен потенциал за калия","Potassium equilibrium potential"),re:"равновесен[ия]*т? потенциал|EK|E_K",d:L("Напрежението, при което калият няма нетно движение: EK = −61,5·log(вътре/вън). При 140 и 4,2 mmol/L това е −94 mV. Потенциалът на покой стои близо до него, защото мембраната е най-пропусклива точно за калия.","The voltage at which potassium has no net movement: EK = −61.5·log(inside/outside). At 140 and 4.2 mmol/L that is −94 mV. The resting potential sits close to it because the membrane is most permeable to potassium.")},
 {t:L("Псевдохиперкалиемия","Pseudohyperkalaemia"),re:"псевдохиперкалиеми[як]",d:L("Високо измерено ниво без високо ниво у болния: калият излиза от клетките в самата епруветка — при хемолиза от трудно вземане, при стискане на юмрука с турникет, при много висок брой тромбоцити или левкоцити.","A high measured level without a high level in the patient: potassium leaves cells inside the tube itself — from haemolysis during a difficult draw, from fist clenching under a tourniquet, or with a very high platelet or white cell count.")},
 {t:L("Калциев глюконат","Calcium gluconate"),re:"калциев[ия]*т? глюконат|калций глюконат",d:L("Първият ход при хиперкалиемия с промени в ЕКГ. Не мести и не изнася калий: връща прага на възбудимост далеч от потенциала на покой и пази сърцето 30–60 min, докато другите мерки подействат.","The first move in hyperkalaemia with ECG changes. It neither shifts nor removes potassium: it moves the threshold of excitability away from the resting potential and protects the heart for 30–60 min until the other measures work.")},
 {t:L("Рабдомиолиза","Rhabdomyolysis"),re:"рабдомиолиза[та]*",d:L("Разпад на скелетен мускул: калият, фосфатът и миоглобинът от клетките излизат наведнъж. Миоглобинът уврежда бъбрека, затова калият едновременно се освобождава и не може да се изнесе — комбинацията дава най-бързата тежка хиперкалиемия.","Breakdown of skeletal muscle: potassium, phosphate and myoglobin leave the cells at once. Myoglobin injures the kidney, so potassium is released and cannot be excreted at the same time — this combination gives the fastest severe hyperkalaemia.")},
 {t:L("Синусоидна крива","Sine wave"),re:"синусоидна[та]* крива|синусоида[та]*",d:L("Последният стадий на хиперкалиемията върху ЕКГ: разширеният QRS се слива с Т вълната и кривата става правилна вълна без разпознаваеми комплекси. Следва камерно мъждене или асистолия; изисква калций веднага.","The last stage of hyperkalaemia on the ECG: the widened QRS merges with the T wave and the trace becomes a regular wave with no recognisable complexes. Ventricular fibrillation or asystole follows; it calls for calcium at once.")},
];
/*GEN:END*/

  function view(main) {
    S.p = M.params0(); S.s = M.init(S.p); S.t = 0;
    const dot = (c, t) => `<span><i style="background:${c}"></i>${T_(t)}</span>`;
    const cfg = {
      key: ID, h2: L("Калиев баланс: клетката, бъбрекът и сърцето", "Potassium balance: the cell, the kidney and the heart"),
      lead: L("Два обема и две врати. Мести приема, бъбречната функция, инсулина, алдостерона, потока и pH — и виж защо плазменото ниво може да е нормално при дефицит от 300 mmol и защо инсулинът сваля калия, без да маха и един милимол от тялото.",
        "Two compartments and two doors. Move the intake, kidney function, insulin, aldosterone, flow and pH — and see why the plasma level can be normal with a 300 mmol deficit, and why insulin lowers potassium without removing a single millimole from the body."),
      ch: 300, cw: 640, speed: 6, dtmax: 0.5, sl: SL.map(o => Object.assign({}, o, { unit: T_(o.unit) })), pre: PRE, exp: EXP, plots, recdt: 0.25, hmax: 800,
      init: p => { S.p = full(p); S.s = M.init(S.p); S.t = 0; return S.s; },
      step(s, p, dt) { S.p = full(p); if (!(dt > 0)) return; S.s = M.step(S.s, S.p, dt); S.t = S.s.t; },
      rec: () => { const d = M.derived(S.s, S.p); return [S.s.t, S.s.Ke, d.UK]; },
      calc: () => null, stats: () => stats(), note: () => note(), draw,
      legend: dot(C.k, "K⁺") + dot(C.na, "Na⁺") + dot(C.h, "H⁺") + dot(C.pump, L("Na⁺/K⁺-ATP-аза", "Na⁺/K⁺-ATPase")) +
        dot(C.enac, "ENaC") + dot(C.romk, L("ROMK · BK", "ROMK · BK")) + dot(C.ald, L("алдостерон", "aldosterone"))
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
    title: L("Калиев баланс: клетката, бъбрекът и сърцето", "Potassium balance: the cell, the kidney and the heart"),
    lead: L("Калият е най-обикновеният йон в тялото и най-опасният в кръвта. Две системи го пазят: за минути клетките го скриват или изпускат, а за часове и дни бъбрекът решава колко остава в тялото. Плазменото ниво е само върхът на този айсберг.",
      "Potassium is the commonest ion in the body and the most dangerous one in the blood. Two systems guard it: within minutes the cells hide or release it, and over hours to days the kidney decides how much stays in the body. The plasma level is only the tip of that iceberg."),
    adv: L("Guyton & Hall, 14 изд., гл. 29 и гл. 5; Boron & Boulpaep, 3 изд., гл. 37; Palmer, N Engl J Med 2015; KDIGO 2024",
      "Guyton & Hall, 14th ed., ch. 29 and ch. 5; Boron & Boulpaep, 3rd ed., ch. 37; Palmer, N Engl J Med 2015; KDIGO 2024"),
    secs: [
      { h: L("Цел", "Goal"), html: "<p>" + L("Да отделиш вътрешния баланс (къде стои калият) от външния (колко има в тялото); да обясниш как ENaC, ROMK и BK правят секрецията в събирателния канал; и да разчетеш ЕКГ при хипо- и хиперкалиемия.",
        "To separate the internal balance (where potassium sits) from the external one (how much is in the body); to explain how ENaC, ROMK and BK carry out secretion in the collecting duct; and to read the ECG in hypo- and hyperkalaemia.") + "</p>" },
      { h: L("Норма", "Normal values"), html: li([
        L("Плазмен калий 3,5–5,0 mmol/L; вътре в клетките около 140 mmol/L.", "Plasma potassium 3.5–5.0 mmol/L; inside cells about 140 mmol/L."),
        L("Общо в тялото ≈ 3900–4000 mmol (50–55 mmol/kg); 98 % вътре в клетките, 2 % извън тях.", "Total in the body ≈ 3900–4000 mmol (50–55 mmol/kg); 98 % inside cells, 2 % outside."),
        L("Прием 50–150 mmol/ден; с урината 90–95 %, с изпражненията 5–10 % (≈ 8 mmol/ден).", "Intake 50–150 mmol/day; 90–95 % in the urine, 5–10 % in the stool (≈ 8 mmol/day)."),
        L("Филтрира се ≈ 750 mmol/ден; 65 % се връщат в проксималния тубул, 25–30 % в дебелия възходящ сегмент.", "About 750 mmol/day is filtered; 65 % returns in the proximal tubule, 25–30 % in the thick ascending limb."),
        L("Равновесен потенциал за калия ≈ −94 mV; потенциал на покой на скелетния мускул ≈ −88 mV.", "The potassium equilibrium potential is ≈ −94 mV; the resting potential of skeletal muscle ≈ −88 mV."),
        L("Дефицит ≈ 300 mmol за всеки 1 mmol/L под 3,5; отношението е много по-слабо при хиперкалиемия.", "A deficit of ≈ 300 mmol for every 1 mmol/L below 3.5; the relation is much weaker in hyperkalaemia.")]) },
      { h: L("Механизъм", "Mechanism"), html: li([
        L("<b>Двата обема.</b> Извънклетъчната течност е 14 L с 59 mmol калий, вътреклетъчната е 28 L с около 3920 mmol. Едно хранене с 50 mmol би вдигнало плазменото ниво с 3,5 mmol/L, ако клетките не го поемеха за минути.",
          "<b>The two compartments.</b> The extracellular fluid is 14 L holding 59 mmol of potassium, the intracellular one is 28 L holding about 3920 mmol. A meal with 50 mmol would raise the plasma level by 3.5 mmol/L if the cells did not take it up within minutes."),
        L("<b>Помпата и утечката.</b> Na⁺/K⁺-ATP-азата внася 2 K⁺ и изнася 3 Na⁺ за една ATP; калият се връща навън през каналите за изтичане. Отношението на двете скорости — не самата помпа — определя плазменото ниво.",
          "<b>The pump and the leak.</b> The Na⁺/K⁺-ATPase imports 2 K⁺ and exports 3 Na⁺ per ATP; potassium returns outwards through leak channels. The ratio of the two rates — not the pump alone — sets the plasma level."),
        L("<b>Какво мести калия навътре.</b> Инсулинът (през фосфорилиране на помпата), β₂-стимулацията и алкалозата. Навън го местят минералната ацидоза (≈ 0,6 mmol/L на 0,1 pH), хиперосмоларитетът (0,4–0,8 на 10 mosm/kg), β-блокадата, тежкото физическо натоварване и всеки клетъчен разпад.",
          "<b>What moves potassium in.</b> Insulin (by phosphorylating the pump), β₂ stimulation and alkalosis. What moves it out: mineral acidosis (≈ 0.6 mmol/L per 0.1 pH), hyperosmolality (0.4–0.8 per 10 mosm/kg), β-blockade, heavy exercise and any cell breakdown."),
        L("<b>Бъбрекът.</b> Филтрираният калий се връща почти целият; решаващата стъпка е секрецията в дисталния нефрон. ENaC вкарва Na⁺ без анион и прави лумена с 10–40 mV по-отрицателен; този заряд изтласква K⁺ през ROMK. При силен поток се отваря и BK каналът.",
          "<b>The kidney.</b> Almost all the filtered potassium is reclaimed; the decisive step is secretion in the distal nephron. ENaC brings Na⁺ in without an anion and makes the lumen 10–40 mV more negative; that charge pushes K⁺ out through ROMK. With a brisk flow the BK channel opens as well."),
        L("<b>Трите условия за секреция.</b> Пълна клетка (базолатералната помпа я зарежда), отрицателен лумен (ENaC) и отворен канал (ROMK, BK). Липсва ли едно от трите, секрецията спира — затова амилоридът и спиронолактонът задържат калий.",
          "<b>The three conditions for secretion.</b> A loaded cell (the basolateral pump fills it), a negative lumen (ENaC) and an open channel (ROMK, BK). If one of the three is missing, secretion stops — which is why amiloride and spironolactone retain potassium."),
        L("<b>Червото.</b> Нормално 5–10 % от приема. При хронично бъбречно заболяване колонът поема до една трета, защото алдостеронът усилва BK каналите на колоноцита. Диарията превръща това в голяма загуба.",
          "<b>The gut.</b> Normally 5–10 % of intake. In chronic kidney disease the colon takes up to a third, because aldosterone strengthens the BK channels of the colonocyte. Diarrhoea turns this into a large loss.")]) },
      { h: L("Регулация", "Regulation"), html: li([
        L("Високият калий сам вдига алдостерона направо от гломерулозната зона — без ангиотензин II. Алдостеронът увеличава ENaC, ROMK и помпата на главната клетка.",
          "A high potassium raises aldosterone directly from the zona glomerulosa — without angiotensin II. Aldosterone increases ENaC, ROMK and the pump of the principal cell."),
        L("Дисталният поток е вторият силен регулатор: колкото по-бързо тече течността, толкова по-стръмен остава градиентът и толкова повече BK канали се отварят.",
          "Distal flow is the second strong regulator: the faster the fluid moves, the steeper the gradient stays and the more BK channels open."),
        L("Калиева адаптация: при траен висок прием за дни нараства броят на ROMK и BK каналите, затова 300 mmol дневно вдигат нивото само с 0,3–0,6 mmol/L.",
          "Potassium adaptation: with a sustained high intake the number of ROMK and BK channels grows over days, so 300 mmol a day raise the level by only 0.3–0.6 mmol/L."),
        L("При изчерпване интеркаларните клетки тип A включват H⁺/K⁺-ATP-аза и връщат калий — екскрецията пада под 20 mmol/ден, но никога до нула.",
          "In depletion, type A intercalated cells switch on an H⁺/K⁺-ATPase and reclaim potassium — excretion falls below 20 mmol/day, but never to zero."),
        L("Калият в червото се усеща още преди да е влязъл в кръвта: чревен сигнал ускорява бъбречната екскреция преди плазменото ниво да се е вдигнало.",
          "Potassium in the gut is sensed before it reaches the blood: a gut signal speeds renal excretion up before the plasma level has risen.")]) },
      { h: L("Клиника", "Clinical"), html: li([
        L("<b>Хипокалиемия</b> (под 3,5): мускулна слабост, запек, полиурия, сплескана Т вълна, ST депресия и U вълна; под 2,5 — рабдомиолиза и torsades de pointes. Причини: диуретици, повръщане, диария, хипералдостеронизъм, изместване в клетките.",
          "<b>Hypokalaemia</b> (below 3.5): muscle weakness, constipation, polyuria, a flat T wave, ST depression and a U wave; below 2.5 — rhabdomyolysis and torsades de pointes. Causes: diuretics, vomiting, diarrhoea, hyperaldosteronism, a shift into cells."),
        L("<b>Хиперкалиемия</b> (над 5,0): висока остра Т вълна, удължен PR, изчезнала P, широк QRS, синусоида, асистолия. Най-чести причини: бъбречна недостатъчност, АСЕ-инхибитор или спиронолактон, клетъчен разпад.",
          "<b>Hyperkalaemia</b> (above 5.0): a tall peaked T wave, a long PR, a lost P, a wide QRS, a sine wave, asystole. Commonest causes: kidney failure, an ACE inhibitor or spironolactone, cell breakdown."),
        L("<b>Трите хода при висок калий.</b> Калциев глюконат пази сърцето за 30–60 min, без да мести калий; инсулин с глюкоза и β₂-агонист го местят в клетките за часове; бримков диуретик, свързваща смола или диализа го изкарват от тялото. Само третият ход е окончателен.",
          "<b>The three moves against a high potassium.</b> Calcium gluconate protects the heart for 30–60 min without shifting potassium; insulin with glucose and a β₂ agonist shift it into cells for hours; a loop diuretic, a binder or dialysis takes it out of the body. Only the third is definitive."),
        L("<b>Кетоацидозата е капан.</b> Калият в плазмата е висок или нормален, а в тялото липсват 300–600 mmol. Под 5,3 mmol/L калият влиза още в първата инфузия, под 3,3 инсулинът се отлага, докато нивото се вдигне.",
          "<b>Ketoacidosis is a trap.</b> Plasma potassium is high or normal while 300–600 mmol are missing from the body. Below 5.3 mmol/L potassium goes into the first infusion; below 3.3 insulin is held back until the level rises."),
        L("<b>Псевдохиперкалиемия.</b> Хемолиза в епруветката, стискане на юмрука с турникет или много висок брой тромбоцити дават високо измерено ниво у напълно здрав човек. Проверява се с ново вземане и с ЕКГ.",
          "<b>Pseudohyperkalaemia.</b> Haemolysis in the tube, fist clenching under a tourniquet or a very high platelet count give a high measured level in a perfectly healthy person. It is checked with a repeat draw and an ECG."),
        L("<b>Магнезият.</b> Хипокалиемия, която не се коригира, често стои върху хипомагнезиемия: без магнезий ROMK остава отворен и калият продължава да изтича.",
          "<b>Magnesium.</b> A hypokalaemia that will not correct often sits on top of hypomagnesaemia: without magnesium ROMK stays open and potassium keeps leaking out.")]) }
    ],
    key: [
      L("98 % от калия е вътре в клетките — плазменото ниво показва 2 % от запасите.", "98 % of potassium is inside the cells — the plasma level shows 2 % of the stores."),
      L("Вътрешният баланс работи за минути (инсулин, β₂, pH), външният — за часове и дни (бъбрек).", "The internal balance works within minutes (insulin, β₂, pH), the external one over hours and days (the kidney)."),
      L("Секрецията иска три неща: пълна клетка, отрицателен лумен (ENaC) и отворен канал (ROMK, BK).", "Secretion needs three things: a loaded cell, a negative lumen (ENaC) and an open channel (ROMK, BK)."),
      L("Ацидозата вдига калия с ≈ 0,6 mmol/L на 0,1 pH; алкалозата го сваля.", "Acidosis raises potassium by ≈ 0.6 mmol/L per 0.1 pH; alkalosis lowers it."),
      L("Хиперкалиемията първо заостря Т вълната, после разширява QRS — редът е постоянен.", "Hyperkalaemia first peaks the T wave, then widens the QRS — the order is constant."),
      L("Калцият пази сърцето, инсулинът мести калия, само диуретикът и диализата го махат.", "Calcium protects the heart, insulin shifts potassium, only a diuretic and dialysis remove it.")
    ]
  };
  L("Калиев баланс: клетката, бъбрекът и сърцето — PhysioNova", "Potassium balance: the cell, the kidney and the heart — PhysioNova");
  if (typeof zSection === "function") zSection(ID, { sec: "VI", after: "acidbase", t: L("Калиев баланс: клетката, бъбрекът и сърцето", "Potassium balance: the cell, the kidney and the heart") });
  zRegister(ID, { name: L("Калиев баланс", "Potassium balance"), view, book, tests, exp: EXP, gl, en: EN });
})();
