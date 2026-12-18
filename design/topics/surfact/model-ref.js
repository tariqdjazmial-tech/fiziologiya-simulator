/* surfact — референтен модел: сърфактант и закон на Лаплас.
   Източници: Guyton & Hall 14 изд., гл. 38 (повърхностно напрежение, сърфактант, закон на Лаплас: 5–30 mN/m със сърфактант,
   ≈ 50 mN/m на алвеоларната течност без него, 72 на чистата вода; r ≈ 100 µm; комплайънс на белите дробове ≈ 200 mL/cmH₂O);
   West, Respiratory Physiology 10 изд., гл. 7 (хистерезис, бял дроб, пълен с физиологичен разтвор — von Neergaard 1929);
   Clements 1957 (повърхностното напрежение пада почти до 0 при свиване на филма); Avery & Mead 1959 (RDS = липса на сърфактант).
   Време: s. Налягания в cmH₂O, радиуси в µm, повърхностно напрежение в mN/m, обеми в mL.
   Закон на Лаплас за сфера: P = 2T/r; с T в mN/m и r в µm P = 2T/r kPa = 20,4·T/r cmH₂O.
   Всяка алвеола i има стена (тъканна еластичност) и филм сърфактант с количество n (спрямо равновесната плътност при FRC).
   Плътността на филма x = n/a, a = v^(2/3) — площ спрямо площта при FRC; v — обем спрямо обема при FRC.
   Параметри: SF — сърфактант (запас и обновяване), % от нормата; dP — вдишително усилие (размах на транспулмоналното налягане), cmH₂O;
              PEEP — CPAP/PEEP, cmH₂O; Rm — среден радиус на алвеолите при FRC, µm; RR — дишания/min;
              скрити: SAL — 1 = белият дроб е пълен с физиологичен разтвор (няма граница въздух–течност); FRC — обем при FRC, mL. */
(function () {
  "use strict";
  const K = {
    Tw: 50,          // mN/m: алвеоларна течност без сърфактант (G&H)
    Teq: 25,         // mN/m: равновесно напрежение на филма (максимално при вдишване)
    Tmin: 1,         // mN/m: свит филм — почти нула
    xc: 1.45,        // плътност на филма, при която напрежението е минимално (свиване на площта до ≈ 69 %)
    kad: 2,          // 1/s: адсорбция от хипофазата при нормален запас
    kloss: 0.3,      // 1/s: загуба на филма, когато запасът не стига (недоносено, ARDS)
    Pb: 5,           // cmH₂O: транспулмонално налягане в края на издишването без PEEP
    Et: 5.9,         // cmH₂O: еластичност на тъканта (наклон спрямо v)
    v0: 0.76,        // обем без напрежение на тъканта (спрямо FRC)
    Es: 30, vs: 1.8, // втвърдяване към TLC (v = 2,5)
    Rv: 1.2,         // cmH₂O·s: съпротивление на пълненето (τ ≈ 0,1 s)
    vmin: 0.15,      // спаднала алвеола (ателектаза)
    vopen: 0.4,      // под това алвеолата не участва в обмяната
    SvO2: 0.70, Sc: 0.98,
    NP: 8            // класове алвеоли в популацията (радиус 0,6–1,3 × Rm)
  };
  const cl = (x, a, b) => Math.min(b, Math.max(a, x));
  const sp = z => Math.log1p(Math.exp(12 * z)) / 12;
  const breath = ph => (ph < 0.4 ? Math.pow(Math.sin(Math.PI * ph / 0.8), 2) : Math.pow(Math.cos(Math.PI * (ph - 0.4) / 1.2), 2));
  // повърхностно напрежение от плътността на филма
  const Tof = (x, sal) => (sal ? 0 : x < 1 ? K.Tw - (K.Tw - K.Teq) * Math.max(0, x) : x < K.xc ? K.Teq - (K.Teq - K.Tmin) * (x - 1) / (K.xc - 1) : K.Tmin);
  const Ptis = v => K.Et * sp(v - K.v0) + K.Es * Math.pow(Math.max(0, v - K.vs), 2);
  const radii = p => { const R = []; for (let k = 0; k < K.NP; k++) R.push(p.Rm * (0.6 + 0.7 * k / (K.NP - 1))); R.push(0.6 * p.Rm, 1.2 * p.Rm); return R; }; // последните две: A (малка, 0,6·Rm) и B (голяма, 1,2·Rm)
  const Ptp = (t, p) => K.Pb + p.PEEP + p.dP * breath(((t * p.RR / 60) % 1 + 1) % 1);
  function alv(a, R, P, p, dt) {        // една алвеола: стена + филм
    const area = Math.pow(a.v, 2 / 3);
    let x = a.n / area;
    const SFf = cl(p.SF / 100, 0, 1.5);
    let dn = 0;
    if (x < 1) dn += K.kad * SFf * (1 - x) * area;
    dn -= K.kloss * cl(1 - SFf / 0.4, 0, 1) * a.n;      // под ≈ 40 % запасът не стига да поддържа филма
    a.n = Math.max(0, a.n + dn * dt);
    x = a.n / area;
    if (x > K.xc) { a.n = K.xc * area; x = K.xc; }   // изтласкване на излишъка в резервоара
    a.T = Tof(x, p.SAL);
    const r = R * Math.cbrt(a.v);
    a.Pst = 20.4 * a.T / r;
    a.r = r; a.x = x;
    const dv = (P - Ptis(a.v) - a.Pst) / K.Rv;
    a.v = cl(a.v + dv * dt, K.vmin, 3);
  }
  const M = {
    K,
    params0: () => ({ SF: 100, dP: 2.5, PEEP: 0, Rm: 100, RR: 12, SAL: 0, FRC: 2300 }),
    init(p) {
      const R = radii(p), n0 = 1.14 * cl(p.SF / 100, 0, 1);
      const s = { t: 0, A: R.map(() => ({ v: 1, n: n0, T: 0, Pst: 0, r: 0, x: 0 })), Ptp: K.Pb + p.PEEP, VL: p.FRC, Vt: 0, Vmax: 0, Vmin: 1e9, W: 0, Wb: 0, Hy: 0, Hb: 0,
        ph: 0, lastP: K.Pb + p.PEEP, lastV: p.FRC, vt0: 0 };
      // разгрявка 20 s (белият дроб „намира“ своето периодично състояние)
      for (let i = 0; i < 4000; i++) M.step(s, p, 0.005);
      s.t = 0; return s;
    },
    step(s, p, dt) {
      const n = Math.max(1, Math.ceil(dt / 0.005)), h = dt / n, R = radii(p);
      for (let i = 0; i < n; i++) {
        s.t += h;
        const P = Ptp(s.t, p);
        s.A.forEach((a, k) => alv(a, R[k], P, p, h));
        let vm = 0; for (let k = 0; k < K.NP; k++) vm += s.A[k].v;
        const VL = p.FRC * vm / K.NP, dV = VL - s.lastV;
        if (dV > 0) s.Wb += (P - K.Pb - p.PEEP) * dV;           // работа при вдишване, cmH₂O·mL
        s.Hb += 0.5 * (s.lastV + VL) * (P - s.lastP);           // ∮ V dP → площ на примката
        s.Vmax = Math.max(s.Vmax, VL); s.Vmin = Math.min(s.Vmin, VL);
        const ph = ((s.t * p.RR / 60) % 1 + 1) % 1;
        if (ph < s.ph) {                                        // нов дъх
          s.Vt = s.Vmax - s.Vmin; s.W = s.Wb; s.Hy = Math.abs(s.Hb);
          s.Vmax = -1e9; s.Vmin = 1e9; s.Wb = 0; s.Hb = 0;
        }
        s.ph = ph; s.Ptp = P; s.VL = VL; s.lastV = VL; s.lastP = P;
      }
      const a = s.A[K.NP], b = s.A[K.NP + 1];
      s.TA = a.T; s.TB = b.T; s.PA = a.Pst; s.PB = b.Pst; s.rA = a.r; s.rB = b.r; s.xA = a.x; s.xB = b.x; s.vA = a.v; s.vB = b.v;
      return s;
    },
    derived(s, p) {
      let op = 0; for (let k = 0; k < K.NP; k++) op += s.A[k].v > K.vopen ? 1 : 0;
      const fo = op / K.NP, sh = 1 - fo;
      const SaO2 = 100 * ((1 - sh) * K.Sc + sh * K.SvO2);
      const C = s.Vt / Math.max(0.1, p.dP);
      const WOB = s.W * 9.81e-5 * p.RR;                        // J/min
      const WOBL = s.Vt > 0.5 ? s.W * 9.81e-5 / (s.Vt / 1000) : 0; // J за литър дихателен обем
      let Tm = 0; for (let k = 0; k < K.NP; k++) Tm += s.A[k].T; Tm /= K.NP;
      const PrB = s.PB > 0 ? s.PA / s.PB : 1;
      const dx = p.SAL ? 4 : fo < 0.5 ? 2 : fo < 1 ? 1 : 0;   // 0 норма, 1 частична ателектаза, 2 масивна, 4 физиологичен разтвор
      return { fo, sh, SaO2, C, Cn: 1000 * C / p.FRC, WOB, WOBL, Tm, PrB, open: op, dx, Hy: s.Hy, FRCr: s.Vmin < 1e8 ? s.Vmin : s.VL };
    }
  };
  (typeof window !== "undefined" ? window : globalThis).__M = (typeof window !== "undefined" ? window : globalThis).__M || {};
  (typeof window !== "undefined" ? window : globalThis).__M.surfact = M;
})();
