/* motor — референтен модел: двигателен контрол (базални ганглии и малък мозък).
   Източници: Guyton & Hall 14 изд., гл. 56 (кора и мозъчен ствол), гл. 57 (малък мозък и базални ганглии);
   Albin, Young, Penney 1989 и DeLong 1990 (модел на пряк и непряк път); Wichmann, Bergman, DeLong 1994 (честоти в GPe, STN, GPi при MPTP);
   Turner & Desmurget 2010 (базалните ганглии задават „енергичността“ на движението); Miall, Weir, Wolpert, Stein 1993 (малкият мозък като предиктор на Смит);
   Flash & Hogan 1985 (траектория с минимален тласък).
   Време: s. Честоти в Hz (импулси/s), ъгли в градуси, моменти в N·m.
   Параметри: DA — допамин в стриатума, % от нормата; iSPN — оцелели неврони на непрекия път (D2), %; DBS — дълбока мозъчна стимулация на STN, Hz;
              CB — функция на малкия мозък, %; delay — закъснение на проприоцептивната обратна връзка, ms. */
(function () {
  "use strict";
  const K = {
    Tc: 3,                          // s: цикъл на задачата — посягане между 40° и 110° сгъване в лакътя
    thA: 40, thB: 110,              // °
    MT0: 0.45,                      // s: време на движението при нормална „енергичност“
    I: 0.065,                       // kg·m²: предмишница + ръка около лакътя
    B0: 0.25, K0: 0.5,              // N·m·s/rad и N·m/rad: пасивен вискозитет и тонус
    Kp: 2, Kd: 0.35, ff0: 0.5,      // N·m/rad, N·m·s/rad: усилване на обратната връзка; ff0 — упреждане без малкия мозък
    tau: 0.015,                     // s: времеконстанта на честотите
    // мрежа на базалните ганглии (норма в покой: GPe 65, STN 20, GPi 76, таламус 30 Hz)
    ge0: 65, stn0: 20, gpi0: 76, th0: 30,
    wD2: 14, wSG: 0.3, wGS: 0.47, wD1: 2.6, wEI: 0.8, wSI: 1.6, wGT: 0.8, hyper: 4, thC: 25
  };
  const cl = (x, a, b) => Math.min(b, Math.max(a, x));
  const sm = (a, b, x) => { const t = cl((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
  const dbsE = f => sm(60, 130, f);                                   // високочестотната стимулация „заглушава“ изхода на STN
  // компенсация (по-голямо освобождаване от оцелелите неврони, свръхчувствителни рецептори): симптомите се появяват след ≈ 70 % загуба
  const dEff = DA => { const d = Math.max(0, DA) / 100; return d < 1 ? 1 - (1 - d) * (1 - d) : d; };
  // стационарна мрежа при кортикален вход C (0 покой, 1 движение)
  function net(C, p) {
    const d = dEff(p.DA), n2 = p.iSPN / 100, e = dbsE(p.DBS);
    const g1 = d / (0.3 + 0.7 * d), g2 = d < 1 ? 1 + 1.5 * (1 - d) : 1 / (1 + 0.6 * (d - 1));
    const D1 = 1 + 11 * C * g1, D2 = n2 * g2 * (1 + 0.3 * C);
    let x = 0, y = 0;
    for (let i = 0; i < 60; i++) { x = -K.wD2 * (D2 - 1) + K.wSG * y; y = K.hyper * C - K.wGS * x; }
    const GPe = Math.max(0, K.ge0 + x), STN = Math.max(0, K.stn0 + y), STNo = STN * (1 - 0.6 * e);
    const GPi = Math.max(3, K.gpi0 - K.wD1 * (D1 - 1) - K.wEI * (GPe - K.ge0) + K.wSI * (STNo - K.stn0));
    const Th = Math.max(2, K.th0 + K.thC * C - K.wGT * (GPi - K.gpi0));
    return { D1, D2, GPe, STN, GPi, Th, M1: 8 + 0.5 * Th };
  }
  const N1 = net(1, { DA: 100, iSPN: 100, DBS: 0 });                  // нормално движение — мярка за „енергичност“
  // траектория с минимален тласък
  const mj = u => { u = cl(u, 0, 1); return u * u * u * (10 - 15 * u + 6 * u * u); };
  const mjv = u => (u <= 0 || u >= 1 ? 0 : 30 * u * u * (1 - u) * (1 - u));
  const mja = u => (u <= 0 || u >= 1 ? 0 : 60 * u * (1 - u) * (1 - 2 * u));
  const R = Math.PI / 180;
  const M = {
    K, net, dEff,
    params0: () => ({ DA: 100, iSPN: 100, DBS: 0, CB: 100, delay: 100 }),
    init(p) {
      p = p || M.params0(); const r = net(0, p);
      return { t: 0, th: K.thA, om: 0, C: 0, D1: r.D1, D2: r.D2, GPe: r.GPe, STN: r.STN, GPi: r.GPi, Th: r.Th, M1: r.M1,
        PC: 50, CF: 1, DN: 40, buf: [], from: K.thA, to: K.thB, t0: 0, ref: K.thA, vref: 0,
        pv: 0, os: 0, mt: 0, lo: 1e9, hi: -1e9, PV: 0, OS: 0, MT: 0, TR: 0, ERR: 0 };
    },
    step(s, p, dt) {
      const h = 0.001, n = Math.max(1, Math.round(dt / h));
      const d = dEff(p.DA), e = dbsE(p.DBS), cb = cl(p.CB / 100, 0, 1), nd = Math.max(1, Math.round(p.delay / 1000 / h));
      const rest = net(0, p), mv = net(1, p), V = cl(mv.Th / N1.Th, 0.15, 1.6);
      const MT = K.MT0 / V;
      const B = K.B0 * (1 + 3 * Math.max(0, 1 - d) * (1 - 0.6 * e));                     // ригидност: по-голямо съпротивление
      const Kt = K.K0 * (1 + 4 * Math.max(0, 1 - d) * (1 - 0.6 * e));
      const Atr = 6 * cl((0.6 - d) / 0.5, 0, 1) * (1 - 0.85 * e) * R;                    // тремор в покой, 5 Hz
      const w = 2 * Math.PI * 5, Ztr = Math.hypot(K.Kp + Kt - K.I * w * w, (K.Kd + B) * w);
      const H = cl((rest.Th - K.th0) / 30, 0, 1);                                        // хиперкинезия (хорея, дискинезия)
      if (s.buf.length !== nd) s.buf = Array(nd).fill([s.th, s.om]);
      for (let i = 0; i < n; i++) {
        let ts = s.t - s.t0;
        if (ts >= K.Tc) {                                                                 // нова цел: запиши мерките на изминалото посягане
          s.PV = s.pv; s.OS = s.os; s.MT = s.mt; s.TR = s.hi > s.lo ? (s.hi - s.lo) / 2 : 0; s.ERR = Math.abs(s.th - s.to);
          s.from = s.to; s.to = s.to === K.thB ? K.thA : K.thB; s.t0 = s.t; ts = 0; s.pv = 0; s.os = 0; s.mt = 0; s.lo = 1e9; s.hi = -1e9;
        }
        const u = ts / MT, A = s.to - s.from, sg = Math.sign(A);
        s.ref = s.from + A * mj(u); s.vref = A * mjv(u) / MT; const aref = A * mja(u) / (MT * MT);
        const C = u < 1.15 ? 1 : 0; s.C += (C - s.C) * h / 0.03;
        // проприоцепция със закъснение; малкият мозък добавя предсказаната промяна (предиктор на Смит)
        const old = s.buf.shift(); s.buf.push([s.th, s.om]);
        const thE = old[0] + cb * (s.th - old[0]), omE = old[1] + cb * (s.om - old[1]);
        const ff = K.ff0 + (1 - K.ff0) * cb;                                            // упреждаваща команда: кората + обратният модел на малкия мозък
        let tq = ff * (K.I * aref + K.B0 * s.vref) * R + K.Kp * (s.ref - thE) * R + K.Kd * (s.vref - omE) * R;
        tq += -B * s.om * R - Kt * (s.th - s.ref) * R * 0.3;
        const mov = Math.abs(s.vref) > 5 ? 0.25 : 1;
        tq += Atr * Ztr * mov * Math.sin(w * s.t);
        tq += H * 0.9 * (Math.sin(2 * Math.PI * 0.73 * s.t) * Math.sin(2 * Math.PI * 1.9 * s.t + 1) + 0.6 * Math.sin(2 * Math.PI * 2.7 * s.t + 2) * Math.sin(2 * Math.PI * 0.41 * s.t));
        s.om += tq / K.I / R * h; s.th += s.om * h; s.th = cl(s.th, 0, 145); if (s.th <= 0 || s.th >= 145) s.om = 0;
        // мерки
        s.pv = Math.max(s.pv, Math.abs(s.om));
        s.os = Math.max(s.os, sg * (s.th - s.to));
        if (!s.mt && Math.abs(s.th - s.to) < 5) s.mt = ts;
        if (ts > K.Tc - 1) { const dv = s.th - s.to; s.lo = Math.min(s.lo, dv); s.hi = Math.max(s.hi, dv); }
        // честоти (първи ред към стационарните стойности)
        const tgt = net(s.C, p), k = h / K.tau;
        for (const q of ["D1", "D2", "GPe", "STN", "GPi", "Th", "M1"]) s[q] += (tgt[q] - s[q]) * k;
        const PCt = 50 + cb * 0.12 * Math.abs(s.vref), CFt = cl(1 + 0.3 * Math.abs(s.th - s.ref), 1, 10), DNt = Math.max(5, 40 + 30 * s.C * cb - 0.3 * (s.PC - 50));
        s.PC += (PCt - s.PC) * k; s.CF += (CFt - s.CF) * h / 0.1; s.DN += (DNt - s.DN) * k;
        s.t += h;
      }
      return s;
    },
    derived(s, p) {
      const d = dEff(p.DA), e = dbsE(p.DBS), rest = net(0, p), mv = net(1, p), V = cl(mv.Th / N1.Th, 0.15, 1.6);
      const beta = 1 + 5 * Math.pow(Math.max(0, 1 - Math.min(1, d)), 1.5) * (1 - 0.8 * e);
      const rig = 1 + 3 * Math.max(0, 1 - d) * (1 - 0.6 * e);
      const H = cl((rest.Th - K.th0) / 30, 0, 1);
      const cb = cl(p.CB / 100, 0, 1);
      const dx = H > 0.15 ? 2 : V < 0.75 ? 1 : (cb < 0.5 ? 3 : 0);
      return { V, MTp: K.MT0 / V, beta, rig, H, dx, dbs: e, GPiR: rest.GPi, ThR: rest.Th, GPiM: mv.GPi, ThM: mv.Th, STNR: rest.STN, GPeR: rest.GPe,
        err: Math.abs(s.th - s.ref), moving: Math.abs(s.vref) > 5 ? 1 : 0 };
    }
  };
  (typeof window !== "undefined" ? window : globalThis).__M = (typeof window !== "undefined" ? window : globalThis).__M || {};
  (typeof window !== "undefined" ? window : globalThis).__M.motor = M;
})();
