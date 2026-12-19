/* ===== frogprep: нервно-мускулен препарат от жаба (n. ischiadicus – m. gastrocnemius) =====
   Макро-опит за раздел I: електрически стимул → нервен импулс → синапс → мускулен ПД → Ca²⁺ → съкращение.
   Тук е само МОДЕЛЪТ (чист JS, без DOM) — window.__M.frogprep. Картата е в frogprep-ui.js, 3D-то в frogprep-3d.js.
   Числа: Guyton & Hall, гл. 4–7 (транспорт, потенциали, съкращение, нервно-мускулно предаване); класически практикум
   (препарат от Rana, 20 °C): латентен период ≈ 0,01 s, съкращение ≈ 0,04 s, отпускане ≈ 0,05 s; скорост на провеждане ≈ 30 m/s.
   Йонна среда (мускулно влакно на жаба): Hodgkin & Horowicz 1959–60 ([K⁺]i 140, [Na⁺]i 12, Рингер K⁺ 2,5 / Na⁺ 115 mmol/L,
   покой ≈ −94 mV, вход на Na⁺ в покой ≈ 3,5 pmol/cm²/s, ≈ 16 pmol/cm² на импулс; калиева контрактура над ≈ −55 mV, преходна);
   хипертоничен разтвор над ≈ 2,4× разкачва възбуждането от съкращението (Hodgkin & Horowicz 1957); неосмотичен обем 33 % (Blinks 1965).
   Време в секунди (бавните процеси — в минути), сила като дял от максималната тетанична (P₀), концентрации в mmol/L, потенциали в mV. */
(function () {
  "use strict";
  const clamp = (x, a, b) => Math.min(b, Math.max(a, x));
  const sstep = (x, a, b) => { const u = clamp((x - a) / (b - a), 0, 1); return u * u * (3 - 2 * u); };

  /* разтвор / вещество: къде прекъсва веригата
     0 Рингер · 1 местен анестетик върху нерва · 2 кураре · 3 кураре + неостигмин · 4 неостигмин · 5 малко Ca²⁺, много Mg²⁺ · 6 дантролен
     7 тетродотоксин (в банята: Na⁺ каналите на нерва И на мускула) · 8 уабаин (спира Na⁺/K⁺-помпата) */
  const DRUG = { ringer: 0, lido: 1, curare: 2, curneo: 3, neo: 4, lowca: 5, dant: 6, ttx: 7, ouab: 8 };
  const K = {
    Vn0: 0.20, Vn1: 1.00,     // V: праг и максимален стимул за нерва (всички влакна)
    Vt0: 0.60, Vt1: 2.00,     // V: нервни клончета в мускула при директен стимул
    Vm0: 1.50, Vm1: 4.00,     // V: самите мускулни влакна (по-висок праг)
    cv20: 30,                 // m/s при 20 °C (миелинизирани Aα влакна на жаба)
    Lfar: 0.040, Lnear: 0.010, // m: разстояние електрод → мускул
    L2: 0.030,                // m: нервът на втория препарат (опит на Матеучи)
    dSyn: 0.0008,             // s: синаптично закъснение
    dEC: 0.0045,              // s: мускулен ПД + T-тубули + освобождаване на Ca²⁺ до начало на силата
    EPP0: 70, thr: 35,        // mV: нормален потенциал на крайната пластинка и праг за мускулен ПД (запас ≈ 2×)
    tauFac: 0.15, aFac: 0.25, // улеснение (остатъчен Ca²⁺ в окончанието)
    uDep: 0.02, tauRec: 0.5,  // изчерпване и възстановяване на готовите везикули
    tauC: 0.022, Kc: 1.05, hC: 2.6,   // активиране от Ca²⁺
    tauUp: 0.012, tauDn: 0.028,       // развитие и спад на силата
    q10: 2.0, q10cv: 1.8,
    /* йонна среда */
    Ko0: 2.5, Nao0: 115, Ki0: 140, Nai0: 12,   // mmol/L: Рингер за жаба и вътреклетъчна течност
    aNa: 0.01,                // P_Na / P_K в покой
    RTF: 58.2,                // mV на десетократна разлика при 20 °C (2,303·RT/F)
    hV: -68, hS: 6,           // mV: полуинактивиране и наклон на Na⁺ каналите
    Vthr: -55,                // mV: праг
    dVp: 2.5,                 // mV: електрогенен принос на помпата в покой
    bOsm: 0.33,               // неосмотичен дял от обема на влакното
    Jleak: 0.2,               // mmol/L/min: вход на Na⁺ в покой (= изпомпване в равновесие)
    perImp: 0.006,            // mmol/L Na⁺ на един потенциал на действие
    KmNa: 15, KmK: 0.8,       // mmol/L: полунасищане на помпата за вътрешен Na⁺ (степен 3) и външен K⁺
    q10p: 2.5,                // температурен коефициент на помпата
    tauCI: 4, tauFc: 0.25     // s: инактивиране и развитие на калиевата контрактура
  };
  const JMAX = K.Jleak / (Math.pow(K.Nai0 / (K.Nai0 + K.KmNa), 3) * (K.Ko0 / (K.Ko0 + K.KmK)));

  function params0() { return { site: 0, V: 1.2, f: 1, T: 20, drug: 0, Ko: K.Ko0, Na: 100, osm: 100, two: 0 }; }
  function init(p) {
    return { t: 0, tNext: 0.05, c: 0, F: 0, Ft: 0, Fc: 0, ci: 1, R: 0, fac: 0, n: 1, ach: 0,
      q: [],                                   // чакащи събития [време, дял влакна, Ca²⁺]
      ev: 0, tStim: -9, nerveFrac: 0, cond: 0, epp: 0, mAP: 0, rel: 1, block: 0,
      Fmax: 0, Fmin: 0, pk: 0, tr: 0, _w: 0, _mx: 0, _mn: 1,
      Nai: K.Nai0, tMin: 0,                    // бавно състояние: вътреклетъчен Na⁺ и изминало време на опита (min)
      q2: [], c2: 0, R2: 0, F2: 0, sec: 0, block2: 0, t2: -9, _mx2: 0, pk2: 0 };   // втори препарат (Матеучи)
  }
  const rate = (p) => Math.pow(K.q10, (p.T - 20) / 10);

  /* помпа: mmol/L/min изнесен Na⁺ (3 Na⁺ навън : 2 K⁺ навътре); уабаинът я спира, без K⁺ отвън също спира */
  function pump(s, p, Ko) {
    if ((p.drug | 0) === DRUG.ouab) return 0;
    return JMAX * Math.pow(s.Nai / (s.Nai + K.KmNa), 3) * (Ko / (Ko + K.KmK)) * Math.pow(K.q10p, (p.T - 20) / 10);
  }
  /* йонна среда → потенциал на покой (Goldman–Hodgkin–Katz), налични Na⁺ канали, обем на влакното */
  function envRaw(s, p) {
    const osm = (p.osm == null ? 100 : p.osm) / 100, dil = Math.min(1, osm);        // под 100 % разтворът е разреден Рингер, над 100 % — с добавена захароза
    const vol = K.bOsm + (1 - K.bOsm) / osm;                                         // Бойл–ван’т Хоф
    const Ko = Math.max(0.05, (p.Ko == null ? K.Ko0 : p.Ko) * dil), Nao = Math.max(0.5, K.Nao0 * (p.Na == null ? 100 : p.Na) / 100 * dil);
    const Nai = s.Nai / vol, Ki = (K.Ki0 + K.Nai0 - s.Nai) / vol;
    const RT = K.RTF * (273 + p.T) / 293, J = pump(s, p, Ko);
    const Vm = RT * Math.log10((Ko + K.aNa * Nao) / (Ki + K.aNa * Nai)) - K.dVp * Math.min(3, J / K.Jleak);
    const ENa = RT * Math.log10(Nao / Nai), EK = RT * Math.log10(Ko / Ki);
    const h = 1 / (1 + Math.exp((Vm - K.hV) / K.hS));
    return { osm, vol, Ko, Nao, Nai, Ki, Vm, ENa, EK, h, J };
  }
  const REF = envRaw({ Nai: K.Nai0 }, { T: 20, drug: 0, Ko: K.Ko0, Na: 100, osm: 100 });
  function env(s, p) {
    const e = envRaw(s, p);
    e.avail = sstep(e.h, 0.12, 0.55) * sstep(e.ENa, 5, 25);                          // дял влакна, които още дават ПД
    e.thrF = clamp((K.Vthr - e.Vm) / (K.Vthr - REF.Vm), 0.2, 2.5) / Math.sqrt(Math.max(e.h, 0.15) / REF.h);   // праг на стимула спрямо нормата
    e.ecF = (1 - sstep(e.osm, 1.6, 2.4)) * (1 + 0.25 * sstep(1 - e.osm, 0, 0.4));    // свързване възбуждане–съкращение
    e.cvF = Math.sqrt(clamp(e.Nao / K.Nao0, 0.04, 1.3)) * (0.45 + 0.55 * e.h / REF.h);
    return e;
  }
  function latency(p, e) {
    const cv = K.cv20 * Math.pow(K.q10cv, (p.T - 20) / 10) * (e ? e.cvF : 1), r = rate(p);
    const L = p.site === 0 ? K.Lfar : p.site === 1 ? K.Lnear : 0;
    return { cv, tCond: L / cv, tSyn: K.dSyn / r, tEC: K.dEC / r, dLat: (K.Lfar - K.Lnear) / cv, tC2: K.L2 / cv };
  }

  /* един стимул: решава докъде стига сигналът и нарежда пристигането му в мускула */
  function stimulus(s, p) {
    const e = env(s, p), L = latency(p, e), d = p.drug | 0, tf = e.thrF;
    s.ev++; s.tStim = s.t; s.block = 0;
    const neo = d === DRUG.neo || d === DRUG.curneo;
    // --- синапс: количество освободен ацетилхолин и потенциал на крайната пластинка
    const qRel = d === DRUG.lowca ? 0.25 : 1;                       // вероятност за освобождаване
    const post = (d === DRUG.curare || d === DRUG.curneo ? 0.30 : 1) * (neo ? 2.2 : 1);   // блокирани рецептори / по-дълго действие на ACh
    const synapse = (frac) => {
      const rel = s.n * qRel * (1 + s.fac * (1 - qRel));
      let epp = K.EPP0 * rel * post;
      const deplBlock = d === DRUG.neo && s.ach > 3.2;              // натрупан ACh → трайна деполяризация, Na⁺ каналите са инактивирани
      s.fac += K.aFac; s.n = Math.max(0, s.n - K.uDep * rel); s.ach += 1;
      s.epp = Math.min(epp, 95);
      const ok = epp >= K.thr && !deplBlock;
      if (!ok) s.block = deplBlock ? 5 : 3;
      return ok ? frac : 0;
    };
    const dead = e.avail < 0.02 ? (e.ENa < 25 && e.h > 0.3 ? 8 : 7) : 0;   // 7: Na⁺ каналите са инактивирани (деполяризация) · 8: няма градиент за Na⁺
    let mFrac = 0, tArr = 0, tAP = 0;
    if (p.site === 2) {                                             // директно върху мускула
      const direct = sstep(p.V, K.Vm0 * tf, K.Vm1 * tf), twig = sstep(p.V, K.Vt0 * tf, K.Vt1 * tf);
      s.nerveFrac = twig; s.cond = twig > 0 ? 1 : 0;
      const via = twig > 0 && !dead ? synapse(twig) : 0;
      if (twig <= 0) s.epp = 0;
      mFrac = Math.max(direct, via); tAP = direct >= via ? 0 : L.tSyn; tArr = L.tEC + tAP;
      if (mFrac > 0) s.block = 0; else if (direct <= 0 && twig <= 0) s.block = 1;
      if (d === DRUG.ttx) { if (direct > 0 || twig > 0) s.block = 6; mFrac = 0; s.cond = 0; s.epp = 0; }   // без Na⁺ канали няма потенциал на действие и в самото влакно
    } else {
      const nf = sstep(p.V, K.Vn0 * tf, K.Vn1 * tf);
      s.nerveFrac = nf;
      if (nf <= 0) { s.block = 1; s.cond = 0; s.epp = 0; }
      else if (d === DRUG.ttx) { s.block = 6; s.cond = 0; s.epp = 0; }
      else if (d === DRUG.lido) { s.block = 2; s.cond = 0; s.epp = 0; }   // импулсът тръгва, но спира в участъка с анестетик
      else if (dead) { s.cond = 0; s.epp = 0; }
      else { s.cond = 1; mFrac = synapse(nf); }
      tAP = L.tCond + L.tSyn; tArr = tAP + L.tEC;
    }
    if (dead && s.block !== 1 && s.block !== 6) { s.block = dead; mFrac = 0; s.cond = 0; }
    mFrac *= e.avail;
    s.mAP = mFrac;
    s.rel = (d === DRUG.dant ? 0.42 : 1) * e.ecF;                    // по-малко Ca²⁺ от саркоплазмения ретикулум
    if (mFrac > 0) {
      s.q.push([s.t + tArr, mFrac, s.rel]);
      if (d === DRUG.dant) s.block = 4; else if (e.ecF < 0.08) s.block = 9;   // 9: ПД има, но в хипертоничен разтвор не стига до съкращение
    }
    /* втори препарат (опит на Матеучи): токовете на действие на първия мускул дразнят нерва, който лежи върху него.
       Електричната стъпка няма медиатор и няма закъснение; нервът на втория препарат обаче пак завършва с химичен синапс. */
    if (p.two) {
      const n2 = sstep(mFrac, 0.3, 0.8);                             // трябва синхронен ПД в достатъчно влакна
      s.sec = 0; s.block2 = 0;
      if (n2 <= 0) s.block2 = 1;
      else if (K.EPP0 * qRel * post < K.thr) { s.block2 = 3; s.t2 = s.t + tAP; }   // вторият нерв се възбужда, но синапсът му е блокиран
      else { s.sec = n2; s.t2 = s.t + tAP; s.q2.push([s.t + tAP + L.tC2 + L.tSyn + L.tEC, n2, s.rel]); }
    }
  }

  function step(s, p, dt) {
    const r = rate(p), e = env(s, p);
    const ciInf = 1 - sstep(e.Vm, -60, -35), FcT0 = sstep(e.Vm, -55, -22) * (e.ecF > 0.08 ? 1 : 0);
    let left = dt;
    while (left > 1e-9) {
      const h = Math.min(left, 0.0005); left -= h;
      // стимулатор
      if (p.f > 0) {
        const iv = 1 / p.f;
        if (s.tNext > s.t + iv) s.tNext = s.t + iv;      // честотата е вдигната по време на опита
        if (s.t >= s.tNext) { stimulus(s, p); s.tNext += iv; if (s.tNext < s.t) s.tNext = s.t + iv; }
      }
      // пристигане на мускулния ПД → освобождаване на Ca²⁺
      while (s.q.length && s.q[0][0] <= s.t) { const ev = s.q.shift(); s.c += ev[2]; s.R = ev[1]; }
      // синапс
      s.fac -= s.fac * h / K.tauFac * r;
      s.n += (1 - s.n) * h / K.tauRec * r;
      s.ach -= s.ach * h / ((p.drug === DRUG.neo || p.drug === DRUG.curneo) ? 0.25 : 0.004);
      // Ca²⁺ и сила на съкращението
      s.c -= s.c * h / K.tauC * r;
      const ch = Math.pow(s.c, K.hC), A = ch / (ch + Math.pow(K.Kc, K.hC));
      const tgt = s.R * A, tau = (tgt > s.Ft ? K.tauUp : K.tauDn) / r;
      s.Ft += (tgt - s.Ft) * h / tau;
      // калиева контрактура: трайна деполяризация над ≈ −55 mV отваря пътя за Ca²⁺ без ПД, после се инактивира
      s.ci += (ciInf - s.ci) * h / (K.tauCI / r);
      s.Fc += (FcT0 * s.ci - s.Fc) * h / (K.tauFc / r);
      s.F = Math.min(1, s.Ft + s.Fc);
      // втори препарат
      if (p.two) {
        while (s.q2.length && s.q2[0][0] <= s.t) { const ev = s.q2.shift(); s.c2 += ev[2]; s.R2 = ev[1]; }
        s.c2 -= s.c2 * h / K.tauC * r;
        const c2 = Math.pow(s.c2, K.hC), A2 = c2 / (c2 + Math.pow(K.Kc, K.hC)), g2 = s.R2 * A2;
        s.F2 += (g2 - s.F2) * h / ((g2 > s.F2 ? K.tauUp : K.tauDn) / r);
        if (s.F2 > s._mx2) s._mx2 = s.F2;
      }
      s.t += h;
      // прозорец за връх / пулсация (за разпознаване на тетанус)
      if (s.F > s._mx) s._mx = s.F; if (s.F < s._mn) s._mn = s.F; s._w += h;
      // прозорецът винаги покрива поне един интервал между стимулите, за да хване поне едно съкращение
      const win = p.f > 0 ? Math.min(2.5, Math.max(0.12, 1.15 / p.f)) : 0.5;
      if (s._w >= win) { s.Fmax = s._mx; s.Fmin = s._mn; s._mx = 0; s._mn = 1; s._w = 0; s.pk2 = s._mx2; s._mx2 = 0; }
    }
    return s;
  }

  /* бавни процеси (минути): Na⁺ влиза в покой и с всеки ПД, помпата го изнася; K⁺ следва обратно (сборът е постоянен) */
  function slow(s, p, dtMin) {
    let left = dtMin;
    while (left > 1e-9) {
      const h = Math.min(left, 0.1); left -= h;
      const e = envRaw(s, p), fEff = (p.f > 0 ? p.f : 0) * (s.mAP || 0);
      const Jin = K.Jleak * (e.Nao / K.Nao0) + K.perImp * fEff * 60;
      s.Nai = clamp(s.Nai + (Jin - e.J) * h, 3, 146);
      s.tMin += h;
    }
    return s;
  }

  function derived(s, p) {
    const e = env(s, p), L = latency(p, e), nerveRoute = p.site !== 2;
    const lat = nerveRoute ? L.tCond + L.tSyn + L.tEC : L.tEC;
    const pk = Math.max(s.Fmax, s._mx);                 // върхът се показва веднага
    const rip = s.Fmax > 0.02 ? (s.Fmax - s.Fmin) / s.Fmax : 1;
    // 0 покой · 1 единични съкращения · 2 назъбен тетанус · 3 гладък тетанус · 4 контрактура (сила без стимул)
    const mode = s.Fc > 0.05 && s.Fc >= s.Ft ? 4 : pk < 0.02 ? 0 : rip > 0.9 ? 1 : rip > 0.08 ? 2 : 3;
    return { lat_ms: lat * 1000, cv: L.cv, tCond_ms: L.tCond * 1000, tSyn_ms: L.tSyn * 1000, tEC_ms: L.tEC * 1000,
      dLat_ms: L.dLat * 1000, lat2_ms: (L.tC2 + L.tSyn + L.tEC) * 1000,
      pk, rip, mode, F_pct: s.F * 100, pk_pct: pk * 100, thr: K.thr,
      Vm: e.Vm, EK: e.EK, ENa: e.ENa, h_pct: e.h / REF.h * 100, avail: e.avail, thrF: e.thrF, vol_pct: e.vol * 100,
      Nai_c: e.Nai, Ki_c: e.Ki, Ko: e.Ko, Nao: e.Nao, pump_pct: e.J / K.Jleak * 100, Fc_pct: s.Fc * 100,
      F2_pct: s.F2 * 100, pk2_pct: Math.max(s.pk2, s._mx2) * 100 };
  }

  (window.__M = window.__M || {}).frogprep = { params0, init, step, slow, derived, env, K, DRUG, REF };
})();
