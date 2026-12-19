/* Референтен модел: нервно-мускулен синапс (моторна крайна пластинка). Време в ms.
   Чист JS без DOM. Guyton & Hall 14 изд., гл. 7; Boron & Boulpaep 3 изд., гл. 8. Виж spec.json → equations. */
(function () {
  var W = typeof window !== "undefined" ? window : globalThis;
  var C = {
    KCa: 2.5, KMg: 1.2,        // mmol/L: насищане на Ca2+ входа и конкуренция от Mg2+
    Npool: 625, p0: 0.2, pmax: 0.5, // готови везикули; вероятност за сливане при норма → 125 кванта
    tauRec: 800,               // ms: попълване на готовия запас
    aF: 0.2, tauF: 80, kMob: 10, // улеснение (остатъчен Ca2+) и Ca2+-зависима мобилизация
    delay: 0.5, relDur: 1,     // ms: синаптично закъснение и продължителност на освобождаването
    kAChE: 1.2, kDiff: 0.15,   // 1/ms: хидролиза от AChE и дифузия извън цепката
    KA: 45,                    // кванти: ACh за половин отваряне (2 ACh на рецептор → степен 2)
    G: 8, Erev: 0, Vrest: -90, tauM: 1.5, // относителна проводимост, mV, mV, ms
    thr: -55, refr: 5,         // mV праг на мускулния АП; ms рефрактерност
    Ca0: 1.2, Mg0: 0.9, CaRest: 0.1, CaPeak: 50 // mmol/L; µmol/L в нанодомена
  };
  var PROTO = { single: [1, 0], tof: [4, 500], rep3: [10, 1000 / 3], tet: [25, 20] };
  function gCa(Ca, Mg) { return Ca / (1 + Ca / C.KCa + Mg / C.KMg); }
  function xCa(p) { return (p.cav / 100) * gCa(p.Ca, p.Mg) / gCa(C.Ca0, C.Mg0); }
  function pRel(p, F) { var y = Math.pow(xCa(p) * (1 + F), 4); return C.pmax * y / (y + C.pmax / C.p0 - 1); }
  function kE(p) { return C.kAChE * (p.neo ? 0.1 : 1) + C.kDiff; }
  function KA(p) { return C.KA * (1 + 6 * 0.8 * p.curare / 100); }
  function openF(A, p) { var K = KA(p); return (p.Rn / 100) * A * A / (A * A + K * K); }
  // връх на EPP (mV над покоя) при m кванта, без мускулен АП
  function eppPeak(m, p) {
    var A = 0, V = C.Vrest, pk = V, dt = 0.02, k = kE(p), e = Math.exp(-k * dt);
    for (var i = 0; i < 600; i++) {
      var r = i * dt < C.relDur ? m / C.relDur : 0;
      A = A * e + r * (1 - e) / k;
      var g = C.G * openF(A, p), Vinf = (C.Vrest + g * C.Erev) / (1 + g);
      V = Vinf + (V - Vinf) * Math.exp(-dt * (1 + g) / C.tauM);
      if (V > pk) pk = V;
    }
    return pk - C.Vrest;
  }
  var memo = {};
  function mThr(p) { // най-малкият брой кванти, който стига прага
    var key = [p.Rn, p.curare, p.neo ? 1 : 0].join("|");
    if (memo[key] != null) return memo[key];
    var need = C.thr - C.Vrest, lo = 0, hi = 4000;
    if (eppPeak(hi, p) < need) return (memo[key] = Infinity);
    for (var i = 0; i < 16; i++) { var mid = (lo + hi) / 2; if (eppPeak(mid, p) >= need) hi = mid; else lo = mid; }
    return (memo[key] = hi);
  }
  function m1(p) { return C.Npool * pRel(p, 0) * (1 - p.botox / 100); }
  var M = {
    C: C,
    params0: function () { return { Ca: 1.2, Mg: 0.9, Rn: 100, curare: 0, botox: 0, neo: 0, cav: 100, proto: "single" }; },
    init: function (p) {
      return { t: 0, Vep: C.Vrest, ACh_cleft: 0, R: 1, F: 0, Ca_i: C.CaRest, fusion: 0, nQ: 0,
        k: 0, tStim: -99, tAP: -99, armed: 1, nAP: 0, pk: 0, EPP: 0, EPP1: 0, EPPn: 0, apK: 0, ap1: 0, apN: 0 };
    },
    step: function (s, p, dt) {
      var n = Math.max(1, Math.ceil(dt / 0.02)), h = dt / n, pr = PROTO[p.proto] || PROTO.single;
      var k = kE(p), e = Math.exp(-k * h), tauRec = C.tauRec * (1 + 3 * 0.8 * p.curare / 100);
      for (var i = 0; i < n; i++) {
        if (s.k < pr[0] && s.t >= 2 + s.k * pr[1]) { // стимул: АП в терминала
          if (s.k > 0) { s.EPPn = s.pk; s.apN = s.apK; }
          if (s.k === 1) { s.EPP1 = s.pk; s.ap1 = s.apK; }
          var q = C.Npool * s.R * pRel(p, s.F) * (1 - p.botox / 100);
          s.R -= q / C.Npool; s.nQ = q; s.tStim = s.t; s.k++; s.pk = 0; s.apK = 0;
          s.Ca_i = C.CaRest + C.CaPeak * xCa(p) * (1 + s.F); s.F += C.aF * xCa(p);
        }
        var x = s.t - s.tStim - C.delay;
        s.fusion = x >= 0 && x < C.relDur ? s.nQ / C.relDur : 0;
        s.ACh_cleft = s.ACh_cleft * e + s.fusion * (1 - e) / k;
        s.R += (1 - s.R) * (1 - Math.exp(-h * (1 + C.kMob * s.F) / tauRec));
        s.F *= Math.exp(-h / C.tauF);
        s.Ca_i = C.CaRest + (s.Ca_i - C.CaRest) * Math.exp(-h / 0.5);
        var g = C.G * openF(s.ACh_cleft, p), Vinf = (C.Vrest + g * C.Erev) / (1 + g);
        s.Vep = Vinf + (s.Vep - Vinf) * Math.exp(-h * (1 + g) / C.tauM);
        if (s.Vep < -60) s.armed = 1;
        if (s.Vep > C.thr && s.armed && s.t - s.tAP > C.refr) { s.tAP = s.t; s.armed = 0; s.nAP++; s.apK = 1; }
        if (s.Vep - C.Vrest > s.pk) s.pk = s.Vep - C.Vrest;
        s.EPP = s.pk;
        s.t += h;
      }
      return s;
    },
    derived: function (s, p) {
      var x = s.t - s.tStim, y = s.t - s.tAP, Vm = s.Vep, pr = PROTO[p.proto] || PROTO.single;
      var Vt = -80; if (x >= 0 && x < 3) Vt = -80 + 110 * (x < 0.3 ? x / 0.3 : Math.exp(-(x - 0.3) / 0.4));
      if (y >= 0 && y < 4) Vm = s.Vep + (30 - s.Vep) * (y < 0.5 ? y / 0.5 : Math.exp(-(y - 0.5) / 0.9));
      var first = s.k > 1 ? s.EPP1 : s.pk, last = s.k > 1 ? (s.k >= pr[0] ? s.pk : s.EPPn) : s.pk;
      var mt = mThr(p), m = m1(p);
      return {
        Vm_term: Vt, Vm: Vm, nAChR_open: 100 * openF(s.ACh_cleft, p), AChE: p.neo ? 10 : 100,
        m: m, mThr: isFinite(mt) ? mt : 9999, SF: isFinite(mt) ? m / mt : 0,
        EPPfirst: first, EPPlast: last, ratio: first > 0.01 ? 100 * last / first : 100,
        nStim: s.k, block: s.k > 0 ? 100 * (1 - s.nAP / s.k) : 0, thr: C.thr
      };
    }
  };
  (W.__M = W.__M || {})["synapse"] = M;
})();
