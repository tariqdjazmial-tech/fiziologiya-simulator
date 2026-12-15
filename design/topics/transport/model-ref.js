/* Мембранен транспорт: референтен модел (чист JS, без DOM).
   Учебна епителна клетка (апикално SGLT, базолатерално GLUT2 и Na⁺/K⁺-ATP-аза, O₂ през липидите)
   + съседна мускулна/мастна клетка с GLUT4 и хексокиназа, къпани в същата извънклетъчна течност.
   Време: s. Концентрации: mmol/L клетъчна вода. Потоци: mmol/(L·s). O₂: mmHg. Vm: mV.
   Източници и калибриране: design/topics/transport/spec.json (params, equations). */
(function () {
  var RTF = 26.7;                 // RT/F при 37 °C, mV
  var C = {
    Ko: 4, CAT: 154,              // [K⁺]ₑ; [Na⁺]ᵢ + [K⁺]ᵢ = 154 mmol/L (14 + 140, Guyton гл. 4)
    aNa: 0.05,                    // P_Na/P_K в покой (учебно)
    Nao0: 142, Nai0: 14,
    KO2: 1,                       // mmHg: над 1–3 mmHg потреблението не зависи от PO₂ (Guyton гл. 41)
    QO2: 17.74,                   // mmHg/s: калибрирано за PO₂ᵢ = 23 при PO₂ₑ = 40 mmHg
    aO2: 1.34,                    // µmol/(L·mmHg): разтворимост 0,003 mL O₂/dL/mmHg
    KmG4: 5, JgMax: 0.0004,       // GLUT4: Km, mmol/L; базален Jmax, mmol/(L·s)
    Vhk: 0.006, Khk: 0.1,         // хексокиназа
    KmG2: 17, Jg2Max: 0.28,       // GLUT2 (базолатерален изход)
    KG1: 0.5, KG2: 5,             // видима Km за глюкоза: SGLT1, SGLT2
    JsMax: 0.045,                 // SGLT, mmol/(L·s)
    kL: 0.0005,                   // пасивен теч на Na⁺, 1/s
    KNa: 10, JpMax: 0.06629       // помпа: K0,5 за Na⁺ᵢ (Хил, n = 3); Jmax в цикли, mmol/(L·s)
  };
  function vm(Nai, Nao) {
    var Ki = Math.max(0.5, C.CAT - Nai);
    return RTF * Math.log((C.Ko + C.aNa * Nao) / (Ki + C.aNa * Nai));
  }
  var U0 = vm(C.Nai0, C.Nao0) / RTF;
  function cl(x, a, b) { return x < a ? a : x > b ? b : x; }
  function params0() {
    return { Go: 5, PO2o: 40, ins: 0, inhS: 0, ouab: 0, Nao: 142, nNa: 2, Gb: 5, PA: 1, insFold: 15, Vcell: 2 };
  }
  function init(p) {
    return { t: 0, O2i: 23, Nai: 14, Gi: p.nNa >= 1.5 ? 10.1 : 7.5, Gm: 0.0034 };
  }
  function rates(s, p) {
    var n = p.nNa >= 1.5 ? 2 : 1, KG = n === 2 ? C.KG1 : C.KG2;
    var Nai = Math.max(0, s.Nai), Gi = Math.max(0, s.Gi), Gm = Math.max(0, s.Gm), O2i = Math.max(0, s.O2i);
    var Ki = Math.max(0.5, C.CAT - Nai), Vm = vm(Nai, p.Nao), u = Vm / RTF;
    // 1. проста дифузия (Фик) и потребление на O₂
    var JO2 = p.PA * (p.PO2o - O2i), mO2 = O2i / (C.KO2 + O2i), QO2 = C.QO2 * mO2;
    var atp = Math.min(1, mO2 / (23 / 24));
    // 2. улеснена дифузия (GLUT4) + хексокиназа
    var N4 = 1 + (p.insFold - 1) * cl(p.ins, 0, 1);
    var satG = p.Go / (C.KmG4 + p.Go);
    var Jglut = C.JgMax * N4 * (satG - Gm / (C.KmG4 + Gm));
    var Jhk = C.Vhk * Gm / (C.Khk + Gm);
    // 3. първичен активен (Na⁺/K⁺-ATP-аза), цикли
    var act = (1 - cl(p.ouab, 0, 1)) * atp, n3 = Nai * Nai * Nai;
    var Jpump = C.JpMax * act * n3 / (n3 + C.KNa * C.KNa * C.KNa);
    var Jleak = C.kL * (p.Nao - Nai);
    // 4. вторичен активен (SGLT): термодинамично съгласувана обратима кинетика
    var a = (p.Go / KG) * Math.pow(p.Nao / C.Nao0, n) * Math.exp(-n * (u - U0) / 2);
    var b = (Gi / KG) * Math.pow(Nai / C.Nao0, n) * Math.exp(n * (u + U0) / 2);
    var Jsglt = C.JsMax * (1 - cl(p.inhS, 0, 1)) * (a - b) / (1 + a + b);
    var Jg2 = C.Jg2Max * (Gi / (C.KmG2 + Gi) - p.Gb / (C.KmG2 + p.Gb));
    return { n: n, KG: KG, Ki: Ki, Vm: Vm, u: u, JO2: JO2, QO2: QO2, atp: atp, N4: N4, satG: satG, Jglut: Jglut, Jhk: Jhk,
      act: act, Jpump: Jpump, Jleak: Jleak, Jsglt: Jsglt, Jg2: Jg2, a: a };
  }
  function step(s, p, dt) {
    var k = Math.max(1, Math.ceil(dt / 0.02)), h = dt / k;
    for (var i = 0; i < k; i++) {
      var r = rates(s, p);
      s.O2i = s.O2i + h * (r.JO2 - r.QO2); if (!(s.O2i > 1e-9)) s.O2i = 0;
      s.Gm = s.Gm + h * (r.Jglut - r.Jhk); if (!(s.Gm > 1e-9)) s.Gm = 0;
      s.Nai = cl(s.Nai + h * (r.Jleak + r.n * r.Jsglt - 3 * r.Jpump), 0.1, 153);
      s.Gi = Math.max(0, s.Gi + h * (r.Jsglt - r.Jg2));
      s.t += h;
    }
    return s;
  }
  function derived(s, p) {
    var r = rates(s, p), Nai = Math.max(0.1, s.Nai);
    var ENa = RTF * Math.log(p.Nao / Nai);
    return {
      Vm: r.Vm, Ki: r.Ki, ENa: ENa, dfNa: ENa - r.Vm,
      JO2: r.JO2, O2c: C.aO2 * s.O2i, atp: 100 * r.atp,
      N4: r.N4, satGLUT: 100 * r.satG, Jglut: 1000 * r.Jglut, Jhk: 1000 * r.Jhk,
      pumpAct: 100 * r.act, Jpump: 1000 * r.Jpump, JNaP: 3000 * r.Jpump, JNaL: 1000 * r.Jleak,
      nNaS: r.n, KmS: r.KG, Jsglt: 1000 * r.Jsglt, JNaS: 1000 * r.n * r.Jsglt, satSGLT: 100 * r.a / (1 + r.a),
      Jg2: 1000 * r.Jg2, accum: p.Go > 0.01 ? s.Gi / p.Go : 0,
      accMax: Math.pow(p.Nao / Nai, r.n) * Math.exp(-r.n * r.u),
      nGlc: 1000 * r.Jsglt * p.Vcell
    };
  }
  var M = { C: C, params0: params0, init: init, step: step, derived: derived };
  (window.__M = window.__M || {})["transport"] = M;
})();
