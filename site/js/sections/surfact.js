/* ===== surfact: Сърфактант и закон на Лаплас (нова тема) =====
   Спецификация: design/topics/surfact/spec.json. Източници: Guyton & Hall гл. 38; West гл. 7; von Neergaard 1929; Clements 1957; Avery & Mead 1959.
   Модел: популация алвеоли (стена + филм сърфактант), закон на Лаплас P = 2T/r, общо транспулмонално налягане; шънт при ателектаза.
   Моделът е копие на model-ref.js. */
(function () {
  "use strict";
  const ID = "surfact";
  // ---------- МОДЕЛ (чист JS; тест: node design/tools/spec-test.mjs surfact) ----------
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
  (window.__M = window.__M || {})[ID] = M;
  if (typeof zRegister !== "function") return;                           // в Node спираме тук
  const T_ = x => (window.T ? window.T(x) : x), EN = (window.__EN = window.__EN || {}), L = (bg, en) => { if (en) EN[bg] = en; return bg; };
  const f = (v, d) => (Number.isFinite(v) ? (typeof fmt === "function" ? fmt(v, d) : v.toFixed(d)) : "—").replace("-", "−");
  const C = { film: "#ff8787", wall: "#e599a3", air: "#74c0fc", A: "#f76707", B: "#4dabf7", vol: "#ff8787", ptp: "#adb5bd", warn: "#e8590c", ok: "#74c0fc" };

  // ---------- СЪСТОЯНИЕ: единственият източник за 3D и 2D ----------
  const S = (window.__S = window.__S || {})[ID] = { p: M.params0(), s: null, t: 0 };
  S.s = M.init(S.p);
  const PRE = {
    norm: { n: L("Здрав възрастен", "Healthy adult"), set: {}, info: L("FRC 2,3 L, 12 дишания/min, транспулмонално налягане от 5 до 7,5 cmH₂O. Повърхностното напрежение е 10–20 mN/m, комплайънсът ≈ 190 mL/cmH₂O. Малката алвеола (60 µm) свива филма си повече и остава отворена.", "FRC 2.3 L, 12 breaths/min, transpulmonary pressure from 5 to 7.5 cmH₂O. Surface tension is 10–20 mN/m and compliance ≈ 190 mL/cmH₂O. The small alveolus (60 µm) compresses its film more and stays open.") },
    term: { n: L("Доносено новородено", "Term newborn"), set: { Rm: 50, RR: 40, FRC: 90, dP: 4 }, info: L("≈ 3 kg, FRC ≈ 90 mL, 40 дишания/min. Алвеолите са по-малки (≈ 50 µm), затова повърхностното налягане е по-голямо — но сърфактантът стига: всички алвеоли са отворени, комплайънсът е ≈ 4 mL/cmH₂O.", "≈ 3 kg, FRC ≈ 90 mL, 40 breaths/min. The alveoli are smaller (≈ 50 µm), so the surface pressure is higher — but there is enough surfactant: all alveoli are open and compliance is ≈ 4 mL/cmH₂O.") },
    rds: { n: L("Недоносено с RDS", "Preterm infant with RDS"), set: { SF: 25, dP: 18, Rm: 50, RR: 60, FRC: 40 }, info: L("28–30 седмица, ≈ 1,3 kg. Сърфактантът е ≈ 25 % от нормата: половината алвеоли спадат при всяко издишване, SaO₂ ≈ 84 %. Бебето диша 60 пъти в минута с голямо усилие (18 cmH₂O) — работата за литър е ≈ 10 пъти над нормата.", "Weeks 28–30, ≈ 1.3 kg. Surfactant is ≈ 25 % of normal: half of the alveoli collapse with every expiration, SaO₂ ≈ 84 %. The baby breathes 60 times a minute with great effort (18 cmH₂O) — the work per litre is ≈ 10 times normal.") },
    cpap: { n: L("RDS на CPAP", "RDS on CPAP"), set: { SF: 25, dP: 18, Rm: 50, RR: 60, FRC: 40, PEEP: 6 }, info: L("Същото бебе на CPAP 6 cmH₂O. Алвеолите, които са отворени, не спадат в края на издишването: отворени са 75 %, SaO₂ ≈ 91 %. Най-малките алвеоли остават затворени, докато няма сърфактант.", "The same baby on CPAP 6 cmH₂O. Open alveoli no longer collapse at end-expiration: 75 % are open, SaO₂ ≈ 91 %. The smallest alveoli stay closed as long as there is no surfactant.") },
    treat: { n: L("RDS след сърфактант", "RDS after surfactant"), set: { SF: 100, dP: 8, Rm: 50, RR: 60, FRC: 40, PEEP: 5 }, info: L("След сърфактант в трахеята и CPAP 5 cmH₂O всички алвеоли са отворени, SaO₂ ≈ 98 %, а усилието е спаднало до 8 cmH₂O. Работата за литър е ≈ 3 пъти по-малка, отколкото при RDS.", "After surfactant into the trachea and CPAP 5 cmH₂O all alveoli are open, SaO₂ ≈ 98 %, and the effort has fallen to 8 cmH₂O. The work per litre is ≈ 3 times lower than in RDS.") }
  };
  const KEYS = ["SF", "dP", "PEEP", "Rm", "RR", "SAL", "FRC"];
  const full = p => { const o = Object.assign(M.params0(), (PRE[p.pre] || {}).set || {}); KEYS.forEach(k => { if (p[k] != null) o[k] = p[k]; }); return o; };

  // ---------- ИЗГЛЕД ----------
  const SL = [
    { k: "SF", label: L("Сърфактант", "Surfactant"), min: 0, max: 150, step: 5, value: 100, unit: "%", hint: L("под ≈ 40 % филмът не се поддържа", "below ≈ 40 % the film cannot be maintained") },
    { k: "dP", label: L("Вдишително усилие", "Inspiratory effort"), min: 1, max: 30, step: 0.5, value: 2.5, unit: "cmH₂O", hint: L("размах на транспулмоналното налягане", "swing of transpulmonary pressure") },
    { k: "PEEP", label: L("CPAP / PEEP", "CPAP / PEEP"), min: 0, max: 12, step: 1, value: 0, unit: "cmH₂O", hint: L("налягане в края на издишването", "end-expiratory pressure") },
    { k: "Rm", label: L("Радиус на алвеолите", "Alveolar radius"), min: 30, max: 150, step: 5, value: 100, unit: "µm", hint: L("възрастен ≈ 100, недоносено ≈ 40–50", "adult ≈ 100, preterm ≈ 40–50") },
    { k: "RR", label: L("Честота на дишане", "Breathing rate"), min: 6, max: 80, step: 1, value: 12, unit: "/min", hint: L("възрастен 12, новородено 40–60", "adult 12, newborn 40–60") }
  ];
  const TX = {
    A: L("алвеола A", "alveolus A"), B: L("алвеола B", "alveolus B"), pv: L("Налягане – обем (последното дишане)", "Pressure – volume (last breath)"),
    lap: L("Закон на Лаплас: P = 2T/r", "Law of Laplace: P = 2T/r"), ptp: L("транспулмонално налягане, cmH₂O", "transpulmonary pressure, cmH₂O"), vl: L("обем, mL", "volume, mL"),
    ts: L("време, s", "time, s"), tmn: L("напрежение, mN/m", "tension, mN/m"), sat: "SaO₂", open: L("Отворени алвеоли", "Open alveoli"), comp: L("Комплайънс", "Compliance"),
    col: L("спаднала", "collapsed"), dx: [L("норма", "normal"), L("частична ателектаза", "partial atelectasis"), L("масивна ателектаза", "massive atelectasis"), "", L("физиологичен разтвор", "saline")],
    film: L("филм", "film")
  };
  // запис за примката налягане–обем
  function draw(g) {
    const s = S.s, P = S.p, d = M.derived(s, P), W0 = "rgba(255,255,255,";
    g.fillStyle = "#16181c"; g.fillRect(0, 0, 640, 300); g.textBaseline = "alphabetic"; g.textAlign = "left"; g.lineJoin = "round"; g.lineCap = "round";
    g.font = "600 12px Commissioner, sans-serif"; g.fillStyle = W0 + ".85)"; g.fillText(T_(TX.lap), 14, 18);
    // две алвеоли на общ ход: размер ∝ r (µm → px), точки на филма ∝ x
    const sc = 0.62 * Math.min(1, 100 / Math.max(P.Rm, 60)) * (P.Rm < 60 ? 1.6 : 1);
    const al = [[C.A, s.rA, s.TA, s.PA, s.xA, s.vA, 120], [C.B, s.rB, s.TB, s.PB, s.xB, s.vB, 290]];
    const by = 150, jy = 252;
    g.strokeStyle = W0 + ".35)"; g.lineWidth = 7; g.beginPath(); g.moveTo(205, 292); g.lineTo(205, jy); g.lineTo(al[0][6], jy - 10); g.moveTo(205, jy); g.lineTo(al[1][6], jy - 10); g.stroke();
    al.forEach(([col, r, T, Pl, x, v, cx], i) => {
      const R = Math.max(6, r * sc), cy = by;
      g.strokeStyle = W0 + ".35)"; g.lineWidth = 7; g.beginPath(); g.moveTo(cx, jy - 10); g.lineTo(cx, cy + R); g.stroke();
      g.fillStyle = "rgba(229,153,163,.16)"; g.strokeStyle = C.wall; g.lineWidth = 2.2; g.beginPath(); g.arc(cx, cy, R, 0, 6.283); g.fill(); g.stroke();
      // филм: точки по вътрешния контур, гъстота ∝ x
      const n = Math.round(Math.max(0, Math.min(1.6, x)) * Math.min(64, 2 * Math.PI * R / 5));
      g.fillStyle = C.film; for (let k = 0; k < n; k++) { const a = k / n * 6.283; g.beginPath(); g.arc(cx + (R - 4) * Math.cos(a), cy + (R - 4) * Math.sin(a), 1.6, 0, 6.3); g.fill(); }
      // налягане: пръстен ∝ P
      const pw = Math.min(10, 0.35 * Pl); g.strokeStyle = col; g.globalAlpha = 0.85; g.lineWidth = Math.max(1, pw); g.beginPath(); g.arc(cx, cy + R + 2, 7, 0, 6.283); g.stroke(); g.globalAlpha = 1;
      g.textAlign = "center"; g.font = "600 11.5px Commissioner, sans-serif"; g.fillStyle = col; g.fillText(T_(i ? TX.B : TX.A), cx, 44);
      g.font = "11px Commissioner, sans-serif"; g.fillStyle = W0 + ".82)";
      g.fillText("r " + f(r, 0) + " µm · T " + f(T, 1) + " mN/m", cx, 60);
      g.fillText("P = 2T/r = " + f(Pl, 1) + " cmH₂O", cx, 74);
      if (v < 0.25) { g.fillStyle = C.warn; g.fillText(T_(TX.col), cx, by + 4); }
      g.textAlign = "left";
    });
    // дясно: примка налягане–обем
    const X0 = 418, Y0 = 40, Wd = 200, Hd = 150; g.fillStyle = W0 + ".14)"; g.fillRect(398, 14, 1, 272);
    g.font = "600 12px Commissioner, sans-serif"; g.fillStyle = W0 + ".85)"; g.fillText(T_(TX.pv), X0 - 6, 18);
    const H = S.pv || []; let p0 = 1e9, p1 = -1e9, v0 = 1e9, v1 = -1e9;
    H.forEach(a => { p0 = Math.min(p0, a[0]); p1 = Math.max(p1, a[0]); v0 = Math.min(v0, a[1]); v1 = Math.max(v1, a[1]); });
    if (!(p1 > p0)) { p0 = 0; p1 = 10; } if (!(v1 > v0 + 1e-6)) { v0 = (v0 < 1e8 ? v0 : 0) - 1; v1 = v0 + 2; }
    const pa = Math.floor(p0) - 1, pb = Math.ceil(p1) + 1, vm = (v1 - v0) * 0.15, va = v0 - vm, vb = v1 + vm;
    const xp = q => X0 + Wd * (q - pa) / (pb - pa), yp = q => Y0 + Hd - Hd * (q - va) / (vb - va);
    g.strokeStyle = W0 + ".22)"; g.lineWidth = 1; g.beginPath(); g.moveTo(X0, Y0); g.lineTo(X0, Y0 + Hd); g.lineTo(X0 + Wd, Y0 + Hd); g.stroke();
    g.font = "10.5px Commissioner, sans-serif"; g.fillStyle = W0 + ".55)"; g.textAlign = "center"; g.fillText(f(pa, 0), X0, Y0 + Hd + 13); g.fillText(f(pb, 0), X0 + Wd, Y0 + Hd + 13); g.fillText("cmH₂O", X0 + Wd / 2, Y0 + Hd + 13);
    g.textAlign = "right"; g.fillText(f(vb, vb < 100 ? 1 : 0), X0 - 4, Y0 + 8); g.fillText(f(va, va < 100 ? 1 : 0), X0 - 4, Y0 + Hd); g.fillText("mL", X0 - 4, Y0 + Hd / 2); g.textAlign = "left";
    g.strokeStyle = C.vol; g.lineWidth = 2.2; g.beginPath(); H.forEach((a, i) => (i ? g.lineTo(xp(a[0]), yp(a[1])) : g.moveTo(xp(a[0]), yp(a[1])))); g.stroke();
    if (H.length) { const a = H[H.length - 1]; g.fillStyle = "#fff"; g.beginPath(); g.arc(xp(a[0]), yp(a[1]), 3.2, 0, 6.3); g.fill(); }
    const kv = [[TX.open, f(100 * d.fo, 0) + " %"], [TX.sat, f(d.SaO2, 0) + " %"], [TX.comp, f(d.C, d.C < 10 ? 2 : 0) + " mL/cmH₂O"]];
    kv.forEach((r, i) => { const y = 228 + i * 22; g.font = "11.5px Commissioner, sans-serif"; g.fillStyle = W0 + ".6)"; g.fillText(T_(r[0]), X0 - 6, y); g.font = "600 13.5px Commissioner, sans-serif"; g.fillStyle = W0 + ".92)"; g.textAlign = "right"; g.fillText(r[1], X0 + Wd, y); g.textAlign = "left"; });
    g.font = "12px Commissioner, sans-serif"; g.fillStyle = d.dx === 1 || d.dx === 2 ? C.warn : W0 + ".8)"; g.fillText(T_(TX.dx[d.dx]), X0 - 6, 292);
  }
  function stats() {
    const s = S.s, P = S.p, d = M.derived(s, P);
    const a = [[L("Дихателен обем", "Tidal volume"), f(s.Vt, s.Vt < 100 ? 1 : 0) + " mL"], [L("Обем в края на издишването", "End-expiratory volume"), f(d.FRCr, d.FRCr < 100 ? 1 : 0) + " mL"],
      [TX.comp, f(d.C, d.C < 10 ? 2 : 0) + " mL/cmH₂O"], [L("Специфичен комплайънс", "Specific compliance"), f(d.Cn, 0) + " mL/cmH₂O/L"],
      [L("T в алвеола A", "T in alveolus A"), f(s.TA, 1) + " mN/m"], [L("T в алвеола B", "T in alveolus B"), f(s.TB, 1) + " mN/m"], [L("Средно T", "Mean T"), f(d.Tm, 1) + " mN/m"],
      [L("P на Лаплас в A", "Laplace P in A"), f(s.PA, 1) + " cmH₂O"], [L("P на Лаплас в B", "Laplace P in B"), f(s.PB, 1) + " cmH₂O"], ["PA / PB", "× " + f(d.PrB, 2)],
      [TX.open, f(100 * d.fo, 0) + " %"], [L("Шънт", "Shunt"), f(100 * d.sh, 0) + " %"], ["SaO₂", f(d.SaO2, 0) + " %"],
      [L("Работа на дишането", "Work of breathing"), f(d.WOB, 2) + " J/min"], [L("Работа за литър", "Work per litre"), f(d.WOBL, 2) + " J/L"]];
    return a.map(x => [T_(x[0]), x[1]]);
  }
  function note() {
    const s = S.s, P = S.p, d = M.derived(s, P);
    if (P.SAL) return T_(L("Белият дроб е пълен с физиологичен разтвор: няма граница въздух–течност и повърхностно напрежение. Остава само еластичността на тъканта — комплайънсът е " + f(d.C, 0) + " mL/cmH₂O, много повече от нормата. Така von Neergaard показва, че повърхностните сили са ≈ 2/3 от тягата на белия дроб.", "The lung is filled with saline: there is no air–liquid boundary and no surface tension. Only tissue elasticity remains — compliance is " + f(d.C, 0) + " mL/cmH₂O, much higher than normal. This is how von Neergaard showed that surface forces are ≈ 2/3 of lung recoil."));
    if (d.fo === 0) return T_(L("Всички алвеоли са спаднали: T ≈ " + f(d.Tm, 0) + " mN/m и налягането на Лаплас (" + f(s.PB, 0) + " cmH₂O в голямата алвеола) е над това, което дишането създава. Кръвта минава покрай неотворени алвеоли: SaO₂ ≈ " + f(d.SaO2, 0) + " %.", "All alveoli have collapsed: T ≈ " + f(d.Tm, 0) + " mN/m and the Laplace pressure (" + f(s.PB, 0) + " cmH₂O in the large alveolus) exceeds what breathing can generate. Blood flows past unopened alveoli: SaO₂ ≈ " + f(d.SaO2, 0) + " %."));
    if (d.fo < 1 && P.PEEP > 0 && P.SF < 40) return T_(L("CPAP " + f(P.PEEP, 0) + " cmH₂O държи отворените алвеоли да не спадат в края на издишването (отворени " + f(100 * d.fo, 0) + " %). Най-малките остават затворени: при T ≈ " + f(s.TA, 0) + " mN/m им трябват " + f(s.PA, 0) + " cmH₂O. Нужен е сърфактант.", "CPAP " + f(P.PEEP, 0) + " cmH₂O keeps open alveoli from collapsing at end-expiration (" + f(100 * d.fo, 0) + " % open). The smallest stay closed: at T ≈ " + f(s.TA, 0) + " mN/m they need " + f(s.PA, 0) + " cmH₂O. Surfactant is needed."));
    if (d.fo < 1) return T_(L("Частична ателектаза: отворени са " + f(100 * d.fo, 0) + " % от алвеолите. Малката алвеола има P = 2T/r = " + f(s.PA, 0) + " cmH₂O срещу " + f(s.PB, 1) + " в голямата и се изпразва в нея. Шънтът сваля SaO₂ до " + f(d.SaO2, 0) + " %, а работата за литър е " + f(d.WOBL, 2) + " J/L.", "Partial atelectasis: " + f(100 * d.fo, 0) + " % of alveoli are open. The small alveolus has P = 2T/r = " + f(s.PA, 0) + " cmH₂O against " + f(s.PB, 1) + " in the large one and empties into it. The shunt lowers SaO₂ to " + f(d.SaO2, 0) + " %, and the work per litre is " + f(d.WOBL, 2) + " J/L."));
    if (P.dP >= 8 && P.Rm >= 80) return T_(L("Дълбоко дишане: при голямо разпъване във филма влиза нов сърфактант и при издишване той се свива повече. Средното T пада до " + f(d.Tm, 1) + " mN/m — затова въздишките отварят алвеоли.", "Deep breathing: with large stretch new surfactant enters the film, and on expiration it is compressed more. Mean T falls to " + f(d.Tm, 1) + " mN/m — this is why sighs open alveoli."));
    if (P.Rm < 70) return T_(L("Малки алвеоли (среден радиус " + f(P.Rm, 0) + " µm): налягането на Лаплас расте, но филмът се свива повече и T пада до " + f(d.Tm, 1) + " mN/m. Алвеолите остават отворени, но комплайънсът е по-нисък. Без сърфактант те биха спаднали първи.", "Small alveoli (mean radius " + f(P.Rm, 0) + " µm): the Laplace pressure rises, but the film is compressed more and T falls to " + f(d.Tm, 1) + " mN/m. The alveoli stay open, but compliance is lower. Without surfactant they would collapse first."));
    return T_(L("Норма: в малката алвеола T е " + f(s.TA, 1) + " mN/m, в голямата " + f(s.TB, 1) + " — по-гъстият филм сваля напрежението там, където радиусът е малък. Наляганията на Лаплас са близки (" + f(s.PA, 1) + " и " + f(s.PB, 1) + " cmH₂O) и всички алвеоли остават отворени.", "Normal: T is " + f(s.TA, 1) + " mN/m in the small alveolus and " + f(s.TB, 1) + " in the large one — the denser film lowers tension where the radius is small. The Laplace pressures are close (" + f(s.PA, 1) + " and " + f(s.PB, 1) + " cmH₂O) and all alveoli stay open."));
  }
  const tw = h => { const b = h.length ? h[h.length - 1][0] : 0; return [Math.max(0, b - 10), Math.max(10, b)]; };
  const plots = [
    { f: (p, R, h) => { const x = h.map(a => a[0]), tx = tw(h);
      return { xmin: tx[0], xmax: tx[1], ymin: 0, ymax: 50, xlabel: T_(TX.ts), ylabel: T_(TX.tmn), series: [{ x, y: h.map(a => a[1]), color: C.A, width: 2.2 }, { x, y: h.map(a => a[2]), color: C.B, width: 2.2 }] }; } },
    { f: (p, R, h) => { const x = h.map(a => a[0]), tx = tw(h), ys = h.map(a => a[3]); let lo = Math.min(...ys), hi = Math.max(...ys); if (!(hi > lo)) { lo -= 1; hi += 1; } const m = (hi - lo) * 0.15;
      return { xmin: tx[0], xmax: tx[1], ymin: Math.max(0, lo - m), ymax: hi + m, xlabel: T_(TX.ts), ylabel: T_(TX.vl), series: [{ x, y: ys, color: C.vol, width: 2.4 }] }; } }
  ];

  /*GEN:BEGIN*/
const tests=[
 {q:L("Каква е формулата на закона на Лаплас за сферична алвеола?","What is the law of Laplace for a spherical alveolus?"),
  opts:["P = T/2r","P = 2r/T","P = T·r/2","P = 2T/r"],a:3,lvl:"R",stg:2,
  why:[L("Множителят е 2 (две главни кривини), не 1/2.","The factor is 2 (two principal curvatures), not 1/2."),
   L("Обърнато: T е в числителя.","Reversed: T is in the numerator."),
   L("Тогава по-голямата алвеола би имала по-голямо налягане — обратното е вярно.","Then the larger alveolus would have the higher pressure — the opposite is true."),
   L("Вярно: налягането расте с напрежението и намалява с радиуса.","Correct: pressure rises with tension and falls with radius.")],
  expl:L("За сфера двете кривини са еднакви, затова P = 2T/r. За цилиндър (кръвоносен съд) P = T/r.","For a sphere both curvatures are equal, so P = 2T/r. For a cylinder (a blood vessel) P = T/r.")},
 {q:L("Две алвеоли с еднакво T са на общ ход: радиус 50 и 100 µm. Какво става без сърфактант?","Two alveoli with the same T share a duct: radius 50 and 100 µm. What happens without surfactant?"),
  opts:[L("Малката се изпразва в голямата","The small one empties into the large one"),L("И двете се разширяват","Both expand"),L("Голямата се изпразва в малката","The large one empties into the small one"),L("Нищо — наляганията са равни","Nothing — the pressures are equal")],a:0,lvl:"U",stg:2,
  why:[L("Вярно: P малка = 2T/50 е два пъти по-голямо от 2T/100; въздухът тече към голямата.","Correct: P small = 2T/50 is twice 2T/100; air flows into the large one."),
   L("Без промяна на транспулмоналното налягане общият обем не расте.","Without a change in transpulmonary pressure the total volume does not rise."),
   L("Въздухът тече от по-високото налягане (малката) към по-ниското.","Air flows from the higher pressure (the small one) to the lower."),
   L("Наляганията са равни само ако T/r е еднакво.","The pressures are equal only if T/r is the same.")],
  expl:L("Затова без сърфактант малките алвеоли спадат (ателектаза), а големите се преразпъват.","That is why, without surfactant, small alveoli collapse (atelectasis) and large ones overdistend.")},
 {q:L("Кои клетки произвеждат сърфактанта?","Which cells produce surfactant?"),
  opts:[L("Клетките на Клара в трахеята","Club (Clara) cells in the trachea"),L("Пневмоцитите II тип","Type II pneumocytes"),L("Алвеоларните макрофаги","Alveolar macrophages"),L("Пневмоцитите I тип","Type I pneumocytes")],a:1,lvl:"R",stg:3,
  why:[L("Клубовите (Клара) клетки са в бронхиолите и правят друг белтък (CC16).","Club cells are in the bronchioles and make another protein (CC16)."),
   L("Вярно: кубичните клетки II тип пазят го в ламеларни телца.","Correct: the cuboidal type II cells store it in lamellar bodies."),
   L("Макрофагите поемат и разграждат сърфактант, но не го правят.","Macrophages take up and break down surfactant but do not make it."),
   L("Клетките I тип са тънки и служат за обмяна на газове.","Type I cells are thin and serve gas exchange.")],
  expl:L("Клетките II тип са ≈ 5 % от площта, но ≈ 60 % от клетките на алвеолите; служат и като стволови клетки за I тип.","Type II cells cover ≈ 5 % of the area but make up ≈ 60 % of alveolar epithelial cells; they also act as stem cells for type I.")},
 {q:L("Кой е главният повърхностно активен компонент на сърфактанта?","What is the main surface-active component of surfactant?"),
  opts:["SP-A",L("Холестерол","Cholesterol"),L("Фосфатидилглицерол","Phosphatidylglycerol"),L("Дипалмитоилфосфатидилхолин (DPPC)","Dipalmitoylphosphatidylcholine (DPPC)")],a:3,lvl:"R",stg:4,
  why:[L("SP-A е белтък за имунна защита и обмяна на сърфактанта.","SP-A is a protein for immune defence and surfactant turnover."),
   L("Холестеролът е ≈ 5–10 % и прави филма по-течен, не по-нисконапрегнат.","Cholesterol is ≈ 5–10 % and makes the film more fluid, not lower in tension."),
   L("Фосфатидилглицеролът е малък дял; появата му в амниотичната течност е знак за зрялост.","Phosphatidylglycerol is a small fraction; its appearance in amniotic fluid marks maturity."),
   L("Вярно: наситените палмитинови вериги позволяват плътно свиване и T почти 0.","Correct: the saturated palmitate chains allow tight packing and T near 0.")],
  expl:L("DPPC е ≈ 40–50 % от липидите. Ненаситените липиди не издържат силно свиване.","DPPC is ≈ 40–50 % of the lipid. Unsaturated lipids cannot withstand strong compression.")},
 {q:L("Защо T пада почти до нула при издишване?","Why does T fall almost to zero on expiration?"),
  opts:[L("Сърфактантът се разтваря във водата","Surfactant dissolves in the water"),L("Площта намалява и молекулите DPPC се сгъстяват","The area shrinks and the DPPC molecules crowd together"),L("Клетките II тип спират да секретират","Type II cells stop secreting"),L("Въздухът в алвеолата се затопля","The air in the alveolus warms up")],a:1,lvl:"U",stg:4,
  why:[L("DPPC не се разтваря: той стои на границата въздух–течност.","DPPC does not dissolve: it sits at the air–liquid boundary."),
   L("Вярно: повече молекули на единица площ изместват водата от повърхността.","Correct: more molecules per unit area displace water from the surface."),
   L("Секрецията е бавна (минути–часове), не следва всяко дишане.","Secretion is slow (minutes–hours) and does not follow each breath."),
   L("Температурата почти не се мени.","The temperature barely changes.")],
  expl:L("При вдишване площта расте, молекулите се раздалечават и T се връща към ≈ 25 mN/m.","On inspiration the area grows, the molecules spread apart and T returns towards ≈ 25 mN/m.")},
 {q:L("Защо сърфактантът прави алвеолите стабилни?","Why does surfactant make alveoli stable?"),
  opts:[L("Свива бронхиолите","It constricts the bronchioles"),L("Прави стените по-дебели","It thickens the walls"),L("Повишава T в малките алвеоли","It raises T in small alveoli"),L("В малката алвеола филмът е по-гъст и T е по-ниско, затова P = 2T/r се изравнява","In the small alveolus the film is denser and T is lower, so P = 2T/r evens out")],a:3,lvl:"U",stg:5,
  why:[L("Сърфактантът не действа на гладката мускулатура.","Surfactant does not act on smooth muscle."),
   L("Дебелината на стената не се мени.","Wall thickness does not change."),
   L("Обратното: T е по-ниско в по-малката алвеола.","The opposite: T is lower in the smaller alveolus."),
   L("Вярно: T намалява заедно с r, така че отношението T/r остава близко.","Correct: T falls together with r, so T/r stays similar.")],
  expl:L("В модела при норма T е ≈ 12 mN/m в малката и ≈ 17 в голямата алвеола; без сърфактант и в двете е 50.","In the model, at baseline T is ≈ 12 mN/m in the small alveolus and ≈ 17 in the large one; without surfactant it is 50 in both.")},
 {q:L("Как се мени комплайънсът на белия дроб без сърфактант?","How does lung compliance change without surfactant?"),
  opts:[L("Расте само при вдишване","It rises only on inspiration"),L("Не се мени","It does not change"),L("Расте","It rises"),L("Пада","It falls")],a:3,lvl:"A",stg:5,
  why:[L("Хистерезисът е отделно явление.","Hysteresis is a separate phenomenon."),
   L("Комплайънсът зависи силно от повърхностното напрежение.","Compliance depends strongly on surface tension."),
   L("По-високото T изисква по-голямо налягане за същия обем.","Higher T needs more pressure for the same volume."),
   L("Вярно: повърхностните сили са ≈ 2/3 от еластичната тяга на белия дроб; без сърфактант той е твърд.","Correct: surface forces are ≈ 2/3 of the lung's elastic recoil; without surfactant the lung is stiff.")],
  expl:L("Бял дроб, пълен с физиологичен разтвор (няма граница въздух–течност), се разпъва много по-лесно — опитът на von Neergaard (1929).","A lung filled with saline (no air–liquid boundary) expands much more easily — von Neergaard's experiment (1929).")},
 {q:L("Бял дроб е напълнен с физиологичен разтвор вместо с въздух. Какво се вижда на кривата налягане–обем?","A lung is filled with saline instead of air. What does the pressure–volume curve show?"),
  opts:[L("Белият дроб не може да се разпъне","The lung cannot expand"),L("Кривата не се мени","The curve does not change"),L("Нужно е по-малко налягане и хистерезисът почти изчезва","Less pressure is needed and hysteresis almost disappears"),L("Нужно е по-голямо налягане","More pressure is needed")],a:2,lvl:"A",stg:5,
  why:[L("Разпъва се дори по-лесно.","It expands even more easily."),
   L("Разликата е голяма — така е открито значението на повърхностните сили.","The difference is large — that is how the role of surface forces was discovered."),
   L("Вярно: няма граница въздух–течност, няма повърхностно напрежение.","Correct: no air–liquid boundary, no surface tension."),
   L("Обратното: без повърхностно напрежение остава само тъканната еластичност.","The opposite: without surface tension only tissue elasticity remains.")],
  expl:L("В модела комплайънсът расте от ≈ 190 на ≈ 300 mL/cmH₂O при същото усилие.","In the model compliance rises from ≈ 190 to ≈ 300 mL/cmH₂O with the same effort.")},
 {q:L("От коя гестационна седмица сърфактантът обикновено е достатъчен?","From which gestational week is surfactant usually sufficient?"),
  opts:[L("≈ 20-та","≈ week 20"),L("Само след раждането","Only after birth"),L("≈ 34–35-та","≈ weeks 34–35"),L("≈ 24-та","≈ week 24")],a:2,lvl:"R",stg:6,
  why:[L("На 20 седмици алвеолите още не са образувани.","At 20 weeks the alveoli have not yet formed."),
   L("Сърфактант има преди раждането; раждането ускорява секрецията.","Surfactant is present before birth; birth speeds up secretion."),
   L("Вярно: след ≈ 34–35 седмица количеството обикновено стига.","Correct: after ≈ weeks 34–35 the amount is usually enough."),
   L("Клетките II тип започват да правят сърфактант ≈ 24–26 седмица, но малко.","Type II cells start making surfactant at ≈ weeks 24–26, but little.")],
  expl:L("Зрялостта се преценява от отношението лецитин/сфингомиелин > 2 и от фосфатидилглицерол в амниотичната течност.","Maturity is judged by a lecithin/sphingomyelin ratio > 2 and by phosphatidylglycerol in amniotic fluid.")},
 {q:L("Защо при RDS SaO₂ пада, въпреки че бебето диша бързо?","Why does SaO₂ fall in RDS even though the baby breathes fast?"),
  opts:[L("Мъртвото пространство е нула","Dead space is zero"),L("Дишането е твърде дълбоко","Breathing is too deep"),L("Кръвта минава покрай спаднали алвеоли (шънт)","Blood flows past collapsed alveoli (shunt)"),L("Хемоглобинът е фетален","Haemoglobin is fetal")],a:2,lvl:"U",stg:6,
  why:[L("Мъртвото пространство не е причината.","Dead space is not the cause."),
   L("При RDS дишането е повърхностно и бързо.","In RDS breathing is shallow and fast."),
   L("Вярно: спадналите алвеоли са перфузирани, но не вентилирани — шънт.","Correct: collapsed alveoli are perfused but not ventilated — a shunt."),
   L("Феталният Hb свързва O₂ по-добре, не по-лошо.","Fetal Hb binds O₂ better, not worse.")],
  expl:L("В модела при 50 % отворени алвеоли SaO₂ е ≈ 84 %; повече кислород помага малко, защото шънтовата кръв не вижда алвеоли.","In the model, with 50 % of alveoli open SaO₂ is ≈ 84 %; extra oxygen helps little because shunted blood meets no alveoli.")},
 {q:L("Какво прави CPAP при RDS?","What does CPAP do in RDS?"),
  opts:[L("Дава сърфактант","It gives surfactant"),L("Увеличава повърхностното напрежение","It raises surface tension"),L("Държи алвеолите отворени в края на издишването и вдига FRC","It keeps alveoli open at end-expiration and raises FRC"),L("Намалява честотата на дишане до нула","It lowers the breathing rate to zero")],a:2,lvl:"U",stg:7,
  why:[L("CPAP е налягане, не лекарство.","CPAP is pressure, not a drug."),
   L("Повърхностното напрежение не се мени от CPAP.","Surface tension is not changed by CPAP."),
   L("Вярно: постоянното положително налягане не позволява алвеолите да спаднат при издишване.","Correct: the constant positive pressure keeps alveoli from collapsing on expiration."),
   L("Бебето продължава да диша само.","The baby keeps breathing on its own.")],
  expl:L("В модела CPAP 6 cmH₂O вдига отворените алвеоли от 50 на 75 % и SaO₂ от ≈ 84 на ≈ 91 %.","In the model CPAP 6 cmH₂O raises open alveoli from 50 to 75 % and SaO₂ from ≈ 84 to ≈ 91 %.")},
 {q:L("Кое лечение преди раждането намалява риска от RDS?","Which treatment before birth lowers the risk of RDS?"),
  opts:[L("Окситоцин","Oxytocin"),L("Кортикостероиди на майката (бетаметазон)","Corticosteroids for the mother (betamethasone)"),L("Инсулин на майката","Insulin for the mother"),L("Антибиотици на майката","Antibiotics for the mother")],a:1,lvl:"R",stg:7,
  why:[L("Окситоцинът предизвиква контракции.","Oxytocin causes contractions."),
   L("Вярно: глюкокортикоидите ускоряват узряването на клетките II тип.","Correct: glucocorticoids speed up the maturation of type II cells."),
   L("Инсулинът на майката не минава плацентата; хиперинсулинизмът на плода дори забавя узряването.","Maternal insulin does not cross the placenta; fetal hyperinsulinism actually delays maturation."),
   L("Антибиотиците лекуват инфекция, не узряват белия дроб.","Antibiotics treat infection, they do not mature the lung.")],
  expl:L("Дават се между 24 и 34 седмица, при заплашващо преждевременно раждане; действат след ≈ 24 h.","They are given between weeks 24 and 34 when preterm birth threatens; they act after ≈ 24 h.")},
 {q:L("Защо децата на майки с диабет са с по-висок риск от RDS?","Why are infants of diabetic mothers at higher risk of RDS?"),
  opts:[L("Хипергликемията разрушава алвеолите","Hyperglycaemia destroys alveoli"),L("Те се раждат винаги преждевременно","They are always born preterm"),L("Майчиният инсулин минава в плода","Maternal insulin crosses to the fetus"),L("Инсулинът на плода потиска синтеза на сърфактант","Fetal insulin suppresses surfactant synthesis")],a:3,lvl:"A",stg:6,
  why:[L("Хипергликемията сама не разрушава алвеолите.","Hyperglycaemia alone does not destroy alveoli."),
   L("Рискът е по-висок дори на термин.","The risk is higher even at term."),
   L("Инсулинът не минава през плацентата.","Insulin does not cross the placenta."),
   L("Вярно: хиперинсулинизмът на плода забавя узряването на клетките II тип.","Correct: fetal hyperinsulinism delays the maturation of type II cells.")],
  expl:L("Глюкозата минава плацентата, панкреасът на плода отговаря с инсулин, а инсулинът противодейства на ефекта на кортизола върху клетките II тип.","Glucose crosses the placenta, the fetal pancreas responds with insulin, and insulin opposes the effect of cortisol on type II cells.")},
 {q:L("Как сърфактантът пази алвеолите от оток?","How does surfactant protect alveoli from oedema?"),
  opts:[L("Повишава колоидно-осмотичното налягане","It raises colloid osmotic pressure"),L("Намалява повърхностното напрежение, което дърпа течност от интерстициума към алвеолата","It lowers the surface tension that pulls fluid from the interstitium into the alveolus"),L("Затваря порите на капилярите","It closes capillary pores"),L("Задържа белтъците в кръвта","It keeps proteins in the blood")],a:1,lvl:"U",stg:5,
  why:[L("Онкотичното налягане не се мени.","Oncotic pressure does not change."),
   L("Вярно: високо T създава отрицателно налягане под повърхността и привлича течност.","Correct: high T creates a negative pressure beneath the surface and draws fluid in."),
   L("Порите не се затварят от сърфактант.","Pores are not closed by surfactant."),
   L("Сърфактантът не мени белтъците на плазмата.","Surfactant does not change plasma proteins.")],
  expl:L("Без сърфактант налягането под течния слой пада и Старлинговото равновесие се измества към филтрация в алвеолата.","Without surfactant the pressure under the liquid layer falls and the Starling balance shifts towards filtration into the alveolus.")},
];
const EXP=[
 {q:L("Избери „Здрав възрастен“ и свали сърфактанта на 0 %. Какво става с двете алвеоли на етап 2?","Choose 'Healthy adult' and lower surfactant to 0 %. What happens to the two alveoli in stage 2?"),
  opts:[L("Остават отворени","They stay open"),L("Малката спада, наляганията са в отношение 2:1","The small one collapses; the pressures are in a 2:1 ratio"),L("Голямата спада","The large one collapses")],a:1,set:{"pre": "norm", "sl": {"SF": 0}},
  expl:L("Без сърфактант T = 50 mN/m и в двете; P = 2T/r е два пъти по-голямо в малката. Тя се изпразва, а цялата популация спада: SaO₂ ≈ 70 %.","Without surfactant T = 50 mN/m in both; P = 2T/r is twice as high in the small one. It empties, and the whole population collapses: SaO₂ ≈ 70 %.")},
 {q:L("Избери „Недоносено с RDS“ и вдигни PEEP (CPAP) на 6 cmH₂O. Как се мени SaO₂?","Choose 'Preterm infant with RDS' and raise PEEP (CPAP) to 6 cmH₂O. How does SaO₂ change?"),
  opts:[L("Пада","It falls"),L("Расте от ≈ 84 на ≈ 91 %","It rises from ≈ 84 to ≈ 91 %"),L("Става 100 %","It becomes 100 %")],a:1,set:{"pre": "rds", "sl": {"PEEP": 6}},
  expl:L("CPAP пази отворените алвеоли да не спадат в края на издишването; FRC расте, шънтът намалява. Без сърфактант обаче малките алвеоли остават затворени.","CPAP keeps open alveoli from collapsing at end-expiration; FRC rises and the shunt shrinks. Without surfactant, however, the small alveoli stay closed.")},
 {q:L("От „Недоносено с RDS“ вдигни сърфактанта на 100 %. Какво става?","From 'Preterm infant with RDS', raise surfactant to 100 %. What happens?"),
  opts:[L("SaO₂ остава ≈ 84 %","SaO₂ stays at ≈ 84 %"),L("Всички алвеоли се отварят, SaO₂ ≈ 98 %, средното T пада от ≈ 23 на ≈ 6 mN/m","All alveoli open, SaO₂ ≈ 98 %, mean T falls from ≈ 23 to ≈ 6 mN/m"),L("Алвеолите се преразпъват и спадат","The alveoli overdistend and collapse")],a:1,set:{"pre": "rds", "sl": {"SF": 100}},
  expl:L("С нормален филм малките алвеоли свиват T при издишване и не спадат; шънтът изчезва. Бебето вече може да диша с по-малко усилие (пресет „RDS след сърфактант“).","With a normal film the small alveoli lower T on expiration and do not collapse; the shunt disappears. The baby can now breathe with less effort (preset 'RDS after surfactant').")},
 {q:L("Избери „Здрав възрастен“ и намали усилието dP на 1 cmH₂O, после го вдигни на 10. Как се мени средното T?","Choose 'Healthy adult', lower the effort dP to 1 cmH₂O, then raise it to 10. How does mean T change?"),
  opts:[L("Не се мени","It does not change"),L("При дълбоко дишане T е по-ниско, защото във филма влиза повече сърфактант","With deep breathing T is lower, because more surfactant enters the film"),L("При дълбоко дишане T е 50 mN/m","With deep breathing T is 50 mN/m")],a:1,set:{"pre": "norm", "sl": {"dP": 10}},
  expl:L("При голямо разпъване филмът поема нов сърфактант от хипофазата; при издишването той се свива повече и T пада (≈ 7 mN/m). Затова въздишките и дълбоките вдишвания отварят алвеоли.","With large stretch the film takes up new surfactant from the hypophase; on expiration it is compressed more and T falls (≈ 7 mN/m). That is why sighs and deep breaths open alveoli.")},
 {q:L("Избери „Доносено новородено“ и смени средния радиус на алвеолите от 50 на 30 µm. Какво става?","Choose 'Term newborn' and change the mean alveolar radius from 50 to 30 µm. What happens?"),
  opts:[L("Нищо","Nothing"),L("Комплайънсът пада ≈ 2 пъти, но алвеолите остават отворени, защото T пада до ≈ 6 mN/m","Compliance falls ≈ 2-fold, but the alveoli stay open because T falls to ≈ 6 mN/m"),L("Всички алвеоли спадат","All alveoli collapse")],a:1,set:{"pre": "term", "sl": {"Rm": 30}},
  expl:L("При по-малък радиус налягането на Лаплас расте. Сърфактантът го компенсира: филмът се свива повече и T пада. Без него (опитай SF = 0) същите алвеоли спадат веднага.","With a smaller radius the Laplace pressure rises. Surfactant compensates: the film is compressed more and T falls. Without it (try SF = 0) the same alveoli collapse at once.")},
];
const gl=[
 {t:L("Сърфактант","Surfactant"),re:"сърфактант[а-я]*",d:L("Смес от липиди (≈ 90 %, главно DPPC) и белтъци SP-A, B, C, D, която покрива течния слой в алвеолите и намалява повърхностното напрежение.","A mixture of lipids (≈ 90 %, mainly DPPC) and proteins SP-A, B, C, D that coats the liquid layer in the alveoli and lowers surface tension.")},
 {t:L("Закон на Лаплас","Law of Laplace"),re:"закон[а-я]* на Лаплас",d:L("P = 2T/r за сфера: налягането, нужно да държи мехур отворен, расте с повърхностното напрежение и намалява с радиуса.","P = 2T/r for a sphere: the pressure needed to keep a bubble open rises with surface tension and falls with radius.")},
 {t:L("Повърхностно напрежение","Surface tension"),re:"повърхностн[а-я]* напрежени[а-я]*",d:L("Сила на единица дължина по границата течност–въздух (mN/m), с която водните молекули дърпат повърхността да се свие.","The force per unit length along a liquid–air boundary (mN/m) with which water molecules pull the surface to shrink.")},
 {t:"DPPC",re:"DPPC",d:L("Дипалмитоилфосфатидилхолин: наситен фосфолипид, главният повърхностно активен компонент на сърфактанта.","Dipalmitoylphosphatidylcholine: a saturated phospholipid, the main surface-active component of surfactant.")},
 {t:L("Пневмоцит II тип","Type II pneumocyte"),re:"пневмоцит[а-я]* II",d:L("Кубична алвеоларна клетка, която синтезира, пази (в ламеларни телца) и секретира сърфактант; стволова клетка за I тип.","A cuboidal alveolar cell that synthesises, stores (in lamellar bodies) and secretes surfactant; a stem cell for type I.")},
 {t:L("Пневмоцит I тип","Type I pneumocyte"),re:"пневмоцит[а-я]* I(?!I)",d:L("Тънка плоска клетка, която покрива ≈ 95 % от алвеоларната повърхност; през нея минават газовете.","A thin flat cell covering ≈ 95 % of the alveolar surface; gases pass through it.")},
 {t:L("Ламеларно телце","Lamellar body"),re:"ламеларн[а-я]* тел[а-я]*",d:L("Органела на клетката II тип с концентрични мембрани от сърфактант; изхвърля се чрез екзоцитоза.","An organelle of the type II cell with concentric membranes of surfactant; released by exocytosis.")},
 {t:L("Ателектаза","Atelectasis"),re:"ателектаз[а-я]*",d:L("Спадане на алвеоли: те са перфузирани, но не вентилирани (шънт).","Collapse of alveoli: they are perfused but not ventilated (shunt).")},
 {t:L("Респираторен дистрес синдром","Respiratory distress syndrome"),re:"дистрес синдром|RDS",d:L("Болест на недоносените (хиалиномембранна болест): липса на сърфактант → ателектаза, хиалинни мембрани, хипоксемия.","A disease of preterm infants (hyaline membrane disease): lack of surfactant → atelectasis, hyaline membranes, hypoxaemia.")},
 {t:L("Комплайънс","Compliance"),re:"комплайънс[а-я]*",d:L("Промяна на обема на единица налягане (mL/cmH₂O); при възрастен белият дроб има ≈ 200 mL/cmH₂O.","Change in volume per unit pressure (mL/cmH₂O); an adult lung has ≈ 200 mL/cmH₂O.")},
 {t:L("Хистерезис","Hysteresis"),re:"хистерезис[а-я]*",d:L("Разлика между кривите налягане–обем при вдишване и издишване; дължи се главно на филма сърфактант.","The difference between the pressure–volume curves on inspiration and expiration; mainly due to the surfactant film.")},
 {t:"CPAP",re:"CPAP",d:L("Постоянно положително налягане в дихателните пътища при спонтанно дишане; държи алвеолите отворени в края на издишването.","Continuous positive airway pressure during spontaneous breathing; keeps alveoli open at end-expiration.")},
 {t:L("Отношение лецитин/сфингомиелин","Lecithin/sphingomyelin ratio"),re:"лецитин/сфингомиелин",d:L("Показател за зрялост на белия дроб в амниотичната течност; над 2 рискът от RDS е малък.","A marker of lung maturity in amniotic fluid; above 2 the risk of RDS is low.")},
 {t:L("Транспулмонално налягане","Transpulmonary pressure"),re:"транспулмонал[а-я]* налягане",d:L("Разлика между алвеоларното и плевралното налягане; разпъва белия дроб (≈ 5 cmH₂O при FRC).","The difference between alveolar and pleural pressure; it distends the lung (≈ 5 cmH₂O at FRC).")},
 {t:L("Шънт","Shunt"),re:"шънт[а-я]*",d:L("Кръв, която минава от дясното към лявото сърце, без да среща вентилирани алвеоли.","Blood that passes from the right to the left heart without meeting ventilated alveoli.")},
];
/*GEN:END*/

  function view(main) {
    S.p = M.params0(); S.s = M.init(S.p); S.t = 0; S.pv = [];
    const dot = (c, t) => `<span><i style="background:${c}"></i>${T_(t)}</span>`;
    const cfg = {
      key: ID, h2: L("Сърфактант и закон на Лаплас", "Surfactant and the law of Laplace"),
      lead: L("Две алвеоли с различен радиус дишат от общ въздухоносен път. Мести сърфактанта, усилието, CPAP, радиуса на алвеолите и честотата и виж как се менят повърхностното напрежение, наляганията на Лаплас, отворените алвеоли и кислородът.", "Two alveoli of different radius breathe through a common airway. Move surfactant, effort, CPAP, alveolar radius and rate, and watch surface tension, Laplace pressures, open alveoli and oxygen change."),
      ch: 300, cw: 640, speed: 1, dtmax: 0.05, sl: SL.map(o => Object.assign({}, o, { unit: T_(o.unit) })), pre: PRE, exp: EXP, plots, recdt: 0.05, hmax: 400,
      init: p => { S.p = full(p); S.s = M.init(S.p); S.t = 0; S.pv = []; return S.s; },
      step(s, p, dt) { S.p = full(p); if (!(dt > 0)) return; S.s = M.step(S.s, S.p, dt); S.t = S.s.t;
        S.pv.push([S.s.Ptp, S.s.VL, S.s.t]); const Tb = 60 / S.p.RR; while (S.pv.length && S.s.t - S.pv[0][2] > Tb) S.pv.shift(); },
      rec: () => [S.s.t, S.s.TA, S.s.TB, S.s.VL],
      calc: () => null, stats: () => stats(), note: () => note(), draw,
      legend: dot(C.A, L("малка алвеола A", "small alveolus A")) + dot(C.B, L("голяма алвеола B", "large alveolus B")) + dot(C.film, L("филм сърфактант", "surfactant film")) + dot(C.vol, L("обем на белия дроб", "lung volume"))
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
    title: L("Сърфактант и закон на Лаплас", "Surfactant and the law of Laplace"),
    lead: L("Вътрешността на алвеолите е покрита с тънък воден слой. Повърхностното му напрежение свива алвеолите и би ги затворило, ако не беше сърфактантът — смес от липиди и белтъци, която клетките II тип изливат върху водата.", "The inside of the alveoli is lined with a thin layer of water. Its surface tension shrinks the alveoli and would close them, were it not for surfactant — a mixture of lipids and proteins that type II cells pour onto the water."),
    adv: L("Guyton & Hall, 14 изд., гл. 38; West, Respiratory Physiology, гл. 7; Avery & Mead 1959", "Guyton & Hall, 14th ed., ch. 38; West, Respiratory Physiology, ch. 7; Avery & Mead 1959"),
    secs: [
      { h: L("Цел", "Goal"), html: "<p>" + L("Да обясниш закона на Лаплас и защо без сърфактант малките алвеоли спадат, как филмът от DPPC сваля и променя повърхностното напрежение, как това влияе на комплайънса и работата на дишането и защо недоносените бебета развиват респираторен дистрес синдром.", "To explain the law of Laplace and why small alveoli collapse without surfactant, how the DPPC film lowers and varies surface tension, how this affects compliance and the work of breathing, and why preterm infants develop respiratory distress syndrome.") + "</p>" },
      { h: L("Норма", "Normal values"), html: li([
        L("Повърхностно напрежение: чиста вода 72 mN/m, алвеоларна течност без сърфактант ≈ 50, със сърфактант 5–30 mN/m; при силно свиване на филма — почти 0.", "Surface tension: pure water 72 mN/m, alveolar fluid without surfactant ≈ 50, with surfactant 5–30 mN/m; with strong film compression — almost 0."),
        L("Алвеола с радиус ≈ 100 µm: налягането на Лаплас е ≈ 4 cmH₂O със сърфактант и ≈ 4,5 пъти повече без него.", "An alveolus of radius ≈ 100 µm: the Laplace pressure is ≈ 4 cmH₂O with surfactant and ≈ 4.5 times more without it."),
        L("Комплайънс на белите дробове ≈ 200 mL/cmH₂O при възрастен, ≈ 5 mL/cmH₂O при доносено новородено; транспулмонално налягане 5 cmH₂O при FRC и 7,5 cmH₂O в края на вдишването.", "Lung compliance ≈ 200 mL/cmH₂O in an adult, ≈ 5 mL/cmH₂O in a term newborn; transpulmonary pressure 5 cmH₂O at FRC and 7.5 cmH₂O at end-inspiration."),
        L("Състав: ≈ 90 % липиди (≈ 40–50 % DPPC, фосфатидилглицерол, холестерол) и ≈ 10 % белтъци SP-A, SP-B, SP-C, SP-D.", "Composition: ≈ 90 % lipid (≈ 40–50 % DPPC, phosphatidylglycerol, cholesterol) and ≈ 10 % proteins SP-A, SP-B, SP-C, SP-D."),
        L("Възрастният има ≈ 300 милиона алвеоли с площ ≈ 70 m²; клетките I тип покриват ≈ 95 %, клетките II тип ≈ 5 % от нея.", "An adult has ≈ 300 million alveoli with an area of ≈ 70 m²; type I cells cover ≈ 95 % of it, type II cells ≈ 5 %.")]) },
      { h: L("Механизъм", "Mechanism"), html: li([
        L("<b>Закон на Лаплас.</b> P = 2T/r: налягането, нужно да държи мехур отворен, расте с повърхностното напрежение T и намалява с радиуса r. Две алвеоли с еднакво T на общ ход не могат да съществуват: малката има по-голямо налягане и се изпразва в голямата.", "<b>Law of Laplace.</b> P = 2T/r: the pressure needed to keep a bubble open rises with surface tension T and falls with radius r. Two alveoli with the same T on a common duct cannot coexist: the small one has the higher pressure and empties into the large one."),
        L("<b>Филмът.</b> DPPC застава на границата въздух–вода с хидрофилните глави във водата и наситените опашки във въздуха. Той измества водните молекули от повърхността и сваля T.", "<b>The film.</b> DPPC sits at the air–water boundary with the hydrophilic heads in the water and the saturated tails in the air. It displaces water molecules from the surface and lowers T."),
        L("<b>T зависи от площта.</b> При издишване площта намалява, молекулите се сгъстяват и T пада почти до 0; при вдишване се раздалечават и T расте. Колкото по-малка е алвеолата, толкова повече се свива филмът — T/r остава близко и алвеолите са стабилни.", "<b>T depends on area.</b> On expiration the area shrinks, the molecules crowd together and T falls almost to 0; on inspiration they spread out and T rises. The smaller the alveolus, the more its film is compressed — T/r stays similar and the alveoli are stable."),
        L("<b>Белтъците.</b> SP-B и SP-C (хидрофобни) вкарват липидите бързо във филма и пазят резервоар под него; SP-A и SP-D (колектини) свързват микроби и регулират обмяната на сърфактанта.", "<b>The proteins.</b> SP-B and SP-C (hydrophobic) insert lipids rapidly into the film and keep a reservoir beneath it; SP-A and SP-D (collectins) bind microbes and regulate surfactant turnover."),
        L("<b>Хистерезис.</b> Кривата налягане–обем при вдишване е по-вдясно от тази при издишване: при вдишване филмът изостава с поемането на нови липиди. Бял дроб с физиологичен разтвор (без граница въздух–течност) се разпъва много по-лесно и почти без хистерезис.", "<b>Hysteresis.</b> The inspiratory pressure–volume curve lies to the right of the expiratory one: on inspiration the film lags in taking up new lipids. A saline-filled lung (no air–liquid boundary) expands much more easily and with almost no hysteresis.")]) },
      { h: L("Регулация", "Regulation"), html: li([
        L("Клетките II тип изхвърлят ламеларни телца при разтягане (дълбоко вдишване, въздишка), при β-адренергично стимулиране и под действие на АТФ (P2Y₂).", "Type II cells release lamellar bodies on stretch (deep breath, sigh), on β-adrenergic stimulation and in response to ATP (P2Y₂)."),
        L("Синтезът се засилва от глюкокортикоиди и тиреоидни хормони, а инсулинът го потиска; затова стероидите преди раждането помагат, а хиперинсулинизмът на плода при майка с диабет вреди.", "Synthesis is enhanced by glucocorticoids and thyroid hormones and suppressed by insulin; that is why steroids before birth help, and fetal hyperinsulinism in a diabetic mother harms."),
        L("Обмяната е бърза: половината от алвеоларния сърфактант се сменя за ≈ 5–10 h; клетките II тип поемат и преработват стария, а макрофагите разграждат останалото.", "Turnover is fast: half of alveolar surfactant is replaced in ≈ 5–10 h; type II cells take up and recycle old surfactant, and macrophages break down the rest.")]) },
      { h: L("Клиника", "Clinical"), html: li([
        L("<b>Респираторен дистрес синдром на новороденото</b> (хиалиномембранна болест): недоносеност < 34 седмица. Тахипнея, стенание, прибиране на гръдния кош, цианоза; на рентген — фино зърнист вид и въздушна бронхограма.", "<b>Neonatal respiratory distress syndrome</b> (hyaline membrane disease): prematurity < 34 weeks. Tachypnoea, grunting, chest retractions, cyanosis; on X-ray — a fine granular pattern and air bronchograms."),
        L("<b>Профилактика и лечение:</b> бетаметазон на майката (24–34 седмица), CPAP 5–8 cmH₂O след раждането, сърфактант в трахеята (INSURE/LISA) при нужда от FiO₂ > 0,30.", "<b>Prevention and treatment:</b> betamethasone for the mother (weeks 24–34), CPAP 5–8 cmH₂O after birth, surfactant into the trachea (INSURE/LISA) when FiO₂ > 0.30 is needed."),
        L("<b>Зрялост:</b> отношение лецитин/сфингомиелин в амниотичната течност > 2 и наличие на фосфатидилглицерол.", "<b>Maturity:</b> a lecithin/sphingomyelin ratio in amniotic fluid > 2 and the presence of phosphatidylglycerol."),
        L("<b>ARDS при възрастни:</b> белтъци от отока инактивират сърфактанта → ателектаза, твърд бял дроб, хипоксемия; удавяне, аспирация и пневмония действат подобно.", "<b>ARDS in adults:</b> proteins from oedema inactivate surfactant → atelectasis, a stiff lung, hypoxaemia; drowning, aspiration and pneumonia act similarly."),
        L("<b>Генетични дефекти</b> на SP-B, SP-C или ABCA3 дават тежка дихателна недостатъчност при доносени деца; алвеоларна протеиноза — натрупване на сърфактант при дефект на макрофагите (GM-CSF).", "<b>Genetic defects</b> of SP-B, SP-C or ABCA3 cause severe respiratory failure in term infants; alveolar proteinosis — accumulation of surfactant when macrophages fail (GM-CSF).")]) }
    ],
    key: [
      L("P = 2T/r: при еднакво T малката алвеола има по-голямо налягане и се изпразва в голямата.", "P = 2T/r: at the same T the small alveolus has the higher pressure and empties into the large one."),
      L("Сърфактантът (DPPC + SP-B, SP-C) сваля T от ≈ 50 до 5–30 mN/m и прави T зависимо от площта: малката алвеола има по-ниско T — стабилност.", "Surfactant (DPPC + SP-B, SP-C) lowers T from ≈ 50 to 5–30 mN/m and makes T depend on area: the small alveolus has a lower T — stability."),
      L("Повърхностните сили са ≈ 2/3 от тягата на белия дроб; без сърфактант комплайънсът пада, а работата на дишането расте.", "Surface forces are ≈ 2/3 of lung recoil; without surfactant compliance falls and the work of breathing rises."),
      L("RDS: недоносеност < 34 седмица → ателектаза, шънт, хипоксемия. Лечение: стероиди на майката, CPAP, сърфактант в трахеята.", "RDS: prematurity < 34 weeks → atelectasis, shunt, hypoxaemia. Treatment: steroids for the mother, CPAP, surfactant into the trachea."),
      L("Синтезът се засилва от кортизол и тиреоидни хормони и се потиска от инсулин (майка с диабет).", "Synthesis is enhanced by cortisol and thyroid hormones and suppressed by insulin (diabetic mother).")
    ]
  };
  L("Сърфактант и закон на Лаплас — PhysioNova", "Surfactant and the law of Laplace — PhysioNova");
  if (typeof zSection === "function") zSection(ID, { sec: "V", after: "lungmech", t: L("Сърфактант и закон на Лаплас", "Surfactant and the law of Laplace") });
  zRegister(ID, { name: L("Сърфактант", "Surfactant"), view, book, tests, exp: EXP, gl, en: EN });
})();
