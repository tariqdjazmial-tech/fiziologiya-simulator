/* ===== frogprep: нервно-мускулен препарат от жаба (n. ischiadicus – m. gastrocnemius) =====
   Макро-опит за раздел I: електрически стимул → нервен импулс → синапс → мускулен ПД → Ca²⁺ → съкращение.
   Тук е само МОДЕЛЪТ (чист JS, без DOM) — window.__M.frogprep. Картата е в frogprep-ui.js, 3D-то в frogprep-3d.js.
   Числа: Guyton & Hall, гл. 5–7 (ПД, съкращение, нервно-мускулно предаване); класически практикум по физиология
   (препарат от Rana, 20 °C): латентен период ≈ 0,01 s, съкращение ≈ 0,04 s, отпускане ≈ 0,05 s; скорост на провеждане ≈ 30 m/s.
   Време в секунди, сила като дял от максималната тетанична (P₀). */
(function () {
  "use strict";
  const clamp = (x, a, b) => Math.min(b, Math.max(a, x));
  const sstep = (x, a, b) => { const u = clamp((x - a) / (b - a), 0, 1); return u * u * (3 - 2 * u); };

  /* разтвор / вещество: къде прекъсва веригата
     0 Рингер · 1 местен анестетик върху нерва · 2 кураре · 3 кураре + неостигмин · 4 неостигмин · 5 малко Ca²⁺, много Mg²⁺ · 6 дантролен */
  const DRUG = { ringer: 0, lido: 1, curare: 2, curneo: 3, neo: 4, lowca: 5, dant: 6, ttx: 7 };   // ttx: в банята, блокира Na⁺ каналите на нерва И на мускула
  const K = {
    Vn0: 0.20, Vn1: 1.00,     // V: праг и максимален стимул за нерва (всички влакна)
    Vt0: 0.60, Vt1: 2.00,     // V: нервни клончета в мускула при директен стимул
    Vm0: 1.50, Vm1: 4.00,     // V: самите мускулни влакна (по-висок праг)
    cv20: 30,                 // m/s при 20 °C (миелинизирани Aα влакна на жаба)
    Lfar: 0.040, Lnear: 0.010, // m: разстояние електрод → мускул
    dSyn: 0.0008,             // s: синаптично закъснение
    dEC: 0.0045,              // s: мускулен ПД + T-тубули + освобождаване на Ca²⁺ до начало на силата
    EPP0: 70, thr: 35,        // mV: нормален потенциал на крайната пластинка и праг за мускулен ПД (запас ≈ 2×)
    tauFac: 0.15, aFac: 0.25, // улеснение (остатъчен Ca²⁺ в окончанието)
    uDep: 0.02, tauRec: 0.5,  // изчерпване и възстановяване на готовите везикули
    tauC: 0.022, Kc: 1.05, hC: 2.6,   // активиране от Ca²⁺
    tauUp: 0.012, tauDn: 0.028,       // развитие и спад на силата
    q10: 2.0, q10cv: 1.8
  };

  function params0() { return { site: 0, V: 1.2, f: 1, T: 20, drug: 0 }; }
  function init(p) {
    return { t: 0, tNext: 0.05, c: 0, F: 0, R: 0, fac: 0, n: 1, ach: 0,
      q: [],                                   // чакащи събития [време, вид, стойност]
      ev: 0, tStim: -9, nerveFrac: 0, cond: 0, epp: 0, mAP: 0, rel: 1, block: 0,
      Fmax: 0, Fmin: 0, pk: 0, tr: 0, _w: 0, _mx: 0, _mn: 1 };
  }
  const rate = (p) => Math.pow(K.q10, (p.T - 20) / 10);
  function latency(p) {
    const cv = K.cv20 * Math.pow(K.q10cv, (p.T - 20) / 10), r = rate(p);
    const L = p.site === 0 ? K.Lfar : p.site === 1 ? K.Lnear : 0;
    return { cv, tCond: L / cv, tSyn: K.dSyn / r, tEC: K.dEC / r };
  }

  /* един стимул: решава докъде стига сигналът и нарежда пристигането му в мускула */
  function stimulus(s, p) {
    const L = latency(p), d = p.drug | 0;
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
    let mFrac = 0, tArr = 0;
    if (p.site === 2) {                                             // директно върху мускула
      const direct = sstep(p.V, K.Vm0, K.Vm1), twig = sstep(p.V, K.Vt0, K.Vt1);
      s.nerveFrac = twig; s.cond = twig > 0 ? 1 : 0;
      const via = twig > 0 ? synapse(twig) : 0;
      if (twig <= 0) s.epp = 0;
      mFrac = Math.max(direct, via); tArr = L.tEC + (direct >= via ? 0 : L.tSyn);
      if (mFrac > 0) s.block = 0; else if (direct <= 0 && twig <= 0) s.block = 1;
      if (d === DRUG.ttx) { if (direct > 0 || twig > 0) s.block = 6; mFrac = 0; s.cond = 0; s.epp = 0; }   // без Na⁺ канали няма потенциал на действие и в самото влакно
    } else {
      const nf = sstep(p.V, K.Vn0, K.Vn1);
      s.nerveFrac = nf;
      if (nf <= 0) { s.block = 1; s.cond = 0; s.epp = 0; }
      else if (d === DRUG.ttx) { s.block = 6; s.cond = 0; s.epp = 0; }
      else if (d === DRUG.lido) { s.block = 2; s.cond = 0; s.epp = 0; }   // импулсът тръгва, но спира в участъка с анестетик
      else { s.cond = 1; mFrac = synapse(nf); }
      tArr = L.tCond + L.tSyn + L.tEC;
    }
    s.mAP = mFrac;
    s.rel = d === DRUG.dant ? 0.42 : 1;                              // по-малко Ca²⁺ от саркоплазмения ретикулум
    if (mFrac > 0) { s.q.push([s.t + tArr, mFrac, s.rel]); if (d === DRUG.dant) s.block = 4; }
  }

  function step(s, p, dt) {
    const r = rate(p);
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
      while (s.q.length && s.q[0][0] <= s.t) { const e = s.q.shift(); s.c += e[2]; s.R = e[1]; }
      // синапс
      s.fac -= s.fac * h / K.tauFac * r;
      s.n += (1 - s.n) * h / K.tauRec * r;
      s.ach -= s.ach * h / ((p.drug === DRUG.neo || p.drug === DRUG.curneo) ? 0.25 : 0.004);
      // Ca²⁺ и сила
      s.c -= s.c * h / K.tauC * r;
      const ch = Math.pow(s.c, K.hC), A = ch / (ch + Math.pow(K.Kc, K.hC));
      const tgt = s.R * A, tau = (tgt > s.F ? K.tauUp : K.tauDn) / r;
      s.F += (tgt - s.F) * h / tau;
      s.t += h;
      // прозорец за връх / пулсация (за разпознаване на тетанус)
      if (s.F > s._mx) s._mx = s.F; if (s.F < s._mn) s._mn = s.F; s._w += h;
      // прозорецът винаги покрива поне един интервал между стимулите, за да хване поне едно съкращение
      const win = p.f > 0 ? Math.min(2.5, Math.max(0.12, 1.15 / p.f)) : 0.5;
      if (s._w >= win) { s.Fmax = s._mx; s.Fmin = s._mn; s._mx = 0; s._mn = 1; s._w = 0; }
    }
    return s;
  }

  function derived(s, p) {
    const L = latency(p), nerveRoute = p.site !== 2;
    const lat = nerveRoute ? L.tCond + L.tSyn + L.tEC : L.tEC;
    const pk = Math.max(s.Fmax, s._mx);                 // върхът се показва веднага
    const rip = s.Fmax > 0.02 ? (s.Fmax - s.Fmin) / s.Fmax : 1;
    // 0 покой · 1 единични съкращения · 2 назъбен тетанус · 3 гладък тетанус
    const mode = pk < 0.02 ? 0 : rip > 0.9 ? 1 : rip > 0.08 ? 2 : 3;
    return { lat_ms: lat * 1000, cv: L.cv, tCond_ms: L.tCond * 1000, tSyn_ms: L.tSyn * 1000, tEC_ms: L.tEC * 1000,
      pk, rip, mode, F_pct: s.F * 100, pk_pct: pk * 100, thr: K.thr };
  }

  (window.__M = window.__M || {}).frogprep = { params0, init, step, derived, K, DRUG };
})();
