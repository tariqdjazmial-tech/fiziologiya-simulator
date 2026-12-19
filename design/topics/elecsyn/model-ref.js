/* Референтен модел за тема elecsyn (електричен синапс / gap junction). Чист JS, без DOM.
   Две еднакви клетки от тип Hodgkin–Huxley с параметрите на Wang & Buzsáki (1996, J Neurosci 16:6402;
   хипокампален интерневрон: gL = 0,1 mS/cm², τm = 10 ms), свързани с проводимост g_c.
   Единици: mV, ms, mS/cm², µA/cm², µF/cm² (Cm = 1).
   ЗАЩО НЕ класическият калмаров HH от стария stepM: там τm ≈ 1,5 ms ≈ продължителността на АП и
   нискочестотният филтър не се получава (спайклетът минава по-добре от постоянния ток).
   Параметрите cell, kind, g, acid са точно ключовете на window.__esApply. */
(function () {
  var GNA = 35, GK = 9, GL = 0.1, ENA = 55, EK = -90, EL = -65, CM = 1, PHI = 5;
  var PO_ACID = 0.08;            /* дял отворени канали при ацидоза / ↑Ca²⁺ (учебна стойност от стария изглед) */
  var T0 = 2, DCLEN = 60, DCMAX = 0.1, TRN = 6, TRPER = 20, PW = 1, HMAX = 0.01;
  function vtrap(x, y) { return Math.abs(x / y) < 1e-6 ? y * (1 - x / y / 2) : x / (Math.exp(x / y) - 1); }
  function rates(V) {
    return {
      am: 0.1 * vtrap(-(V + 35), 10), bm: 4 * Math.exp(-(V + 60) / 18),
      ah: PHI * 0.07 * Math.exp(-(V + 58) / 20), bh: PHI / (1 + Math.exp(-(V + 28) / 10)),
      an: PHI * 0.01 * vtrap(-(V + 34), 10), bn: PHI * 0.125 * Math.exp(-(V + 44) / 80)
    };
  }
  function Iss(V) { var r = rates(V), m = r.am / (r.am + r.bm), h = r.ah / (r.ah + r.bh), n = r.an / (r.an + r.bn);
    return GNA * m * m * m * h * (V - ENA) + GK * n * n * n * n * (V - EK) + GL * (V - EL); }
  var VREST = (function () { var lo = -80, hi = -55; for (var i = 0; i < 60; i++) { var mid = (lo + hi) / 2; if (Iss(mid) > 0) hi = mid; else lo = mid; } return (lo + hi) / 2; })();
  var GM = (Iss(VREST + 0.5) - Iss(VREST - 0.5));   /* входна (наклонова) проводимост в покой, mS/cm² */
  function gate(x, a, b, dt) { var inf = a / (a + b), tau = 1 / (a + b); return inf + (x - inf) * Math.exp(-dt / tau); }
  function rest() { var r = rates(VREST); return { h: r.ah / (r.ah + r.bh), n: r.an / (r.an + r.bn) }; }
  function Po(p) { return p.acid ? PO_ACID : 1; }
  function gEff(p) { return Math.max(0, +p.g || 0) * Po(p); }
  function Istim(p, t) {
    var a = +p.amp || 0, k = p.kind || "ap";
    if (k === "dc") return (t >= T0 && t < T0 + DCLEN) ? Math.min(a, DCMAX) : 0;
    var n = k === "tr" ? TRN : 1;
    for (var i = 0; i < n; i++) { var s = T0 + i * TRPER; if (t >= s && t < s + PW) return a; }
    return 0;
  }
  function hh(V, h, n, I) { var r = rates(V), m = r.am / (r.am + r.bm);   /* m = m∞(V), както при Wang–Buzsáki */
    return (I - GNA * m * m * m * h * (V - ENA) - GK * n * n * n * n * (V - EK) - GL * (V - EL)) / CM; }
  function params0() { return { g: 0.3, amp: 15, cell: 1, kind: "ap", acid: 0 }; }
  function init(p) {
    var q = rest();
    return { t: 0, V1: VREST, h1: q.h, n1: q.n, V2: VREST, h2: q.h, n2: q.n,
      Ic: 0, pk1: VREST, pk2: VREST, dc1: 0, dc2: 0, n1AP: 0, n2AP: 0, tc1: -1, tc2: -1 };
  }
  function sub(s, p, dt) {
    var g = gEff(p), I = Istim(p, s.t), c2 = +p.cell === 2;
    var Ic = g * (s.V1 - s.V2);                       /* ток от клетка 1 към клетка 2, µA/cm² */
    var r1 = rates(s.V1), r2 = rates(s.V2), p1 = s.V1, p2 = s.V2;
    var dV1 = hh(s.V1, s.h1, s.n1, (c2 ? 0 : I) - Ic), dV2 = hh(s.V2, s.h2, s.n2, (c2 ? I : 0) + Ic);
    s.h1 = gate(s.h1, r1.ah, r1.bh, dt); s.n1 = gate(s.n1, r1.an, r1.bn, dt);
    s.h2 = gate(s.h2, r2.ah, r2.bh, dt); s.n2 = gate(s.n2, r2.an, r2.bn, dt);
    s.V1 += dt * dV1; s.V2 += dt * dV2; s.Ic = Ic; s.t += dt;
    if (s.V1 > s.pk1) s.pk1 = s.V1; if (s.V2 > s.pk2) s.pk2 = s.V2;
    if (p1 < 0 && s.V1 >= 0) { s.n1AP++; if (s.tc1 < 0) s.tc1 = s.t; }
    if (p2 < 0 && s.V2 >= 0) { s.n2AP++; if (s.tc2 < 0) s.tc2 = s.t; }
    if (p.kind === "dc" && s.t >= T0 && s.t < T0 + DCLEN) { s.dc1 = s.V1 - VREST; s.dc2 = s.V2 - VREST; }
    return s;
  }
  function step(s, p, dt) {
    var n = Math.max(1, Math.ceil(dt / HMAX - 1e-9)), h = dt / n;
    for (var i = 0; i < n; i++) sub(s, p, h);
    return s;
  }
  function derived(s, p) {
    var g = gEff(p), gm = GM, c2 = +p.cell === 2, dc = p.kind === "dc";
    var a = dc ? (c2 ? s.dc2 : s.dc1) : (c2 ? s.pk2 : s.pk1) - VREST;   /* стимулираната клетка */
    var b = dc ? (c2 ? s.dc1 : s.dc2) : (c2 ? s.pk1 : s.pk2) - VREST;   /* следващата клетка */
    var nA = c2 ? s.n2AP : s.n1AP, nB = c2 ? s.n1AP : s.n2AP;
    var ta = c2 ? s.tc2 : s.tc1, tb = c2 ? s.tc1 : s.tc2;
    return {
      Vm1: s.V1, Vm2: s.V2, Po: Po(p), gEff: g, gm: gm, tau: CM / (g + gm), Vrest: VREST,
      k: g / (g + gm),                       /* теоретичен коефициент за постоянен ток */
      kObs: a > 0.05 ? b / a : 0,            /* измерен: ΔV на следващата / ΔV на стимулираната */
      dVpre: a, dVpost: b, nPre: nA, nPost: nB,
      follow: nA > 0 ? nB / nA : 0,
      delay: (ta >= 0 && tb >= 0) ? Math.abs(tb - ta) : 0   /* ms между пресичанията на 0 mV */
    };
  }
  (window.__M = window.__M || {})["elecsyn"] = { params0: params0, init: init, step: step, derived: derived };
})();
