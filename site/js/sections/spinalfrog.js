/* ===== spinalfrog: гръбначномозъчен (защитен флексорен) рефлекс на спинална жаба =====
   Макро-опит за раздел I (химичен синапс, сумация и задържане): електрически стимули върху кожата на стъпалото →
   кожни аференти → интерневрони и мотоневрони в гръбначния мозък (ВПСП, сумация) → флексори → отдръпване на крака.
   Тук е само МОДЕЛЪТ (чист JS, без DOM) — window.__M.spinalfrog. Картата е в spinalfrog-ui.js, 3D-то в spinalfrog-3d.js.
   Числа: Guyton & Hall, гл. 46 (ВПСП/ТПСП, сумация: покой −65…−70 mV, праг ≈ −55 mV, ТПСП към ≈ −75…−80 mV; стрихнин блокира
   глициновото задържане) и гл. 55 (флексорен рефлекс, кръстосан отговор, ирадиация, последействие); класически практикум
   със спинална жаба при 20 °C (рефлексно време по Тюрк: по-силен стимул → по-късо време; сумация на подпрагови стимули — Сеченов).
   Време в секунди, потенциали в mV, сила на стимула във V. */
(function () {
  "use strict";
  const clamp = (x, a, b) => Math.min(b, Math.max(a, x));
  const sstep = (x, a, b) => { const u = clamp((x - a) / (b - a), 0, 1); return u * u * (3 - 2 * u); };

  /* вмешателство: къде се прекъсва или променя рефлексната дъга
     0 контрола · 1 стрихнин (блок на глициновите рецептори → няма ТПСП) · 2 прокаин върху n. ischiadicus на дразнения крак
     · 3 разрушен гръбначен мозък · 4 MgSO₄ (по-малко Ca²⁺ в окончанията → по-малко медиатор → по-малък ВПСП) */
  const DRUG = { ringer: 0, strych: 1, procaine: 2, pithed: 3, mg: 4 };
  const K = {
    Vrest: -70, Vthr: -55, Eipsp: -78,   // mV: покой, праг и равновесен потенциал на ТПСП (Cl⁻) на мотоневрона
    V0: 0.30, V1: 2.00,                  // V: праг и максимален стимул за кожните аференти (дял възбудени влакна)
    gE: 20,                              // mV деполяризация на единица централно възбудно състояние c (сборен ВПСП)
    tauC: 0.30,                          // s: затихване на сборния полисинаптичен ВПСП (интерневронни вериги, последействие)
    cMax: 4,                             // насищане (всички интерневрони активни)
    occl: 1.7,                           // две точки по кожата: сборът е под 2× (припокриване на полетата — оклузия)
    gCross: 0.42, gFore: 0.28,           // ирадиация: дял на възбуждането към срещуположния крак и към предните крайници
    kI: 1.2,                             // реципрочно задържане: ТПСП на екстензорния мотоневрон се насища с c
    dAff: 0.006, dCen: 0.004,            // s: провеждане по аферентите (≈8 cm при ≈15 m/s) и централно (синаптично) закъснение
    tauM: 0.012,                         // s: еферентно провеждане + синапс + латентен период на мускула (като закъснение от 1-ви ред)
    tauUp: 0.07, tauDn: 0.28,            // s: свиване и отпускане на крайника
    gStr: 4, tauStr: 1.0,                // стрихнин: без задържане възбуждането се усилва ×4 и затихва бавно (последействие)
    gMg: 0.35,                           // MgSO₄: ВПСП пада до 35 %
    rest: 2.5                            // s: пауза между сериите
  };

  function params0() { return { V: 1.2, f: 10, n: 10, site: 0, drug: 0 }; }
  function init(p) {
    return { t: 0, tTrain: 0.4, k: 0, tPulse: 0.4, q: [],
      c: 0, cm: 0, Fi: 0, Fc: 0, Ff: 0, E: 0,
      ev: 0, tStim: -9, rt: NaN, ext: 0, nThr: 0, cPk: 0,   // последната серия: рефлексно време (ms), обхват, импулси до прага, връх на c
      _rt: NaN, _ext: 0, _n: 0, _pk: 0, _on: 0 };
  }
  const aff = (p) => sstep(p.V, K.V0, K.V1);                               // дял възбудени кожни аференти
  function volley(p) {                                                     // принос на един залп към c
    if (p.drug === DRUG.procaine || p.drug === DRUG.pithed) return 0;
    let A = aff(p) * (p.site === 1 ? K.occl : 1);
    if (p.drug === DRUG.strych) A *= K.gStr;
    if (p.drug === DRUG.mg) A *= K.gMg;
    return A;
  }
  const period = (p) => Math.max(3.5, p.n / p.f + K.rest);
  const act = (x) => clamp((x - 15) / 6, 0, 1);                            // деполяризация над прага (15 mV) → активност на ядрото 0…1

  function step(s, p, dt) {
    s = Object.assign({}, s); s.q = s.q.slice();
    let left = dt;
    while (left > 1e-9) {
      const h = Math.min(0.002, left); left -= h; s.t += h;
      if (s.t >= s.tTrain + period(p)) {                                   // нова серия
        s.tTrain += period(p); s.k = 0; s.tPulse = s.tTrain;
        s.rt = s._rt; s.ext = s._ext; s.nThr = s._n; s.cPk = s._pk; s._rt = NaN; s._ext = 0; s._n = 0; s._pk = 0; s._on = 0;
      }
      while (s.k < p.n && s.t >= s.tPulse) {                               // стимул върху кожата
        s.q.push(s.tPulse + K.dAff + K.dCen); s.k++; s.ev++; s.tStim = s.tPulse; s.tPulse += 1 / p.f;
      }
      while (s.q.length && s.t >= s.q[0]) {                                // залпът стига мотоневроните
        s.q.shift(); s.c += volley(p) * (1 - s.c / K.cMax);
        if (!s._n && K.gE * s.c >= K.Vthr - K.Vrest) s._n = s.k;
      }
      const tau = p.drug === DRUG.strych ? K.tauStr : K.tauC;
      s.c *= Math.exp(-h / tau); if (s.c > s._pk) s._pk = s.c;
      s.cm += (s.c - s.cm) * (1 - Math.exp(-h / K.tauM));
      const dep = K.gE * s.cm; let tI, tC, tF, tE;
      if (p.drug === DRUG.strych) { tE = act(dep); tI = tC = 0; tF = tE; }             // всички ядра заедно, екстензорите надделяват
      else { tI = act(dep); tC = act(dep * K.gCross); tF = act(dep * K.gFore); tE = 0; }
      const lag = (x, tg) => x + (tg - x) * (1 - Math.exp(-h / (tg > x ? K.tauUp : K.tauDn)));
      s.Fi = lag(s.Fi, tI); s.Fc = lag(s.Fc, tC); s.Ff = lag(s.Ff, tF); s.E = lag(s.E, tE);
      const moved = Math.max(s.Fi, s.E);
      if (!s._on && moved > 0.03) { s._on = 1; s._rt = (s.t - s.tTrain) * 1000; }
      const e = s.E > 0.03 ? 4 : s.Ff > 0.03 ? 3 : s.Fc > 0.03 ? 2 : s.Fi > 0.03 ? 1 : 0;
      if (e > s._ext) s._ext = e;
    }
    // докато серията върви, показваме нейните собствени числа веднага щом се появят
    if (s._on) { s.rt = s._rt; s.nThr = s._n; }
    if (s._ext > 0 || s.t > s.tTrain + p.n / p.f + 0.5) { s.ext = s._ext; s.cPk = s._pk; if (!s._on) { s.rt = NaN; s.nThr = 0; } }
    return s;
  }

  function derived(s, p) {
    const dep = K.gE * s.c, str = p.drug === DRUG.strych;
    const vF = K.Vrest + Math.min(dep, 34);                                           // флексорен мотоневрон (подпрагова обвивка)
    const vE = str ? vF : K.Vrest - (K.Vrest - K.Eipsp) * (1 - Math.exp(-K.kI * s.c)); // екстензорен: ТПСП (реципрочно задържане)
    return {
      a: aff(p), A: volley(p), vF, vE, thr: K.Vthr,
      rF: dep > 15 ? clamp(10 + (dep - 15) * 2.5, 0, 60) : 0,                          // Hz: честота на разрядите на флексорния мотоневрон
      rE: str && dep > 15 ? clamp(10 + (dep - 15) * 2.5, 0, 60) : 0,
      cRel: K.gE * s.c / (K.Vthr - K.Vrest),                                           // c спрямо прага (1 = праг)
      stimOn: s.k < p.n && s.t >= s.tTrain ? 1 : (s.t - s.tStim < 0.05 ? 1 : 0),
      tone: p.drug === DRUG.pithed ? 0 : 1,
      period: period(p)
    };
  }

  (window.__M = window.__M || {}).spinalfrog = { params0, init, step, derived, K, DRUG };
})();
