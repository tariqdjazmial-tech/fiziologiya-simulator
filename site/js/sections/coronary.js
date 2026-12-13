/* ===== coronary: Коронарно кръвообращение и O₂ баланс на миокарда — модел, изглед, урок, тест =====
   Спецификация: design/topics/coronary/spec.json. Източници: Guyton & Hall гл. 21; Boron гл. 24; Gould 1974; Pijls 1996.
   Модел: три съдови легла (субендокард ЛК, субепикард ЛК, ДК) с метаболитно регулирана проводимост G (τ 4 s),
   фазово притискане в систола, стеноза по Gould (ΔP = F·Q + S·Q², решава се с бисекция), FFR и коронарен резерв. */
(function () {
  "use strict";
  const ID = "coronary";
  // ---------- МОДЕЛ (чист JS; тест: node design/tools/spec-test.mjs coronary) ----------
  const M = (function () {
    const P0 = { HR: 72, SBP: 120, DBP: 80, LVEDP: 8, Inot: 1, Hb: 15, SaO2: 98, Sten: 0, RVSP: 25, Ado: 0 };
    const K = { Gmax: [8.0, 6.0, 4.2], Gmin: 0.25, tau: 4, Estar: 0.72, Emax: 0.85, Pzf: 10, kf: 0.005, ks: 0.045, mvoShare: [1.1, 0.9, 0.45], Mh: 300, Pim: 0.4 };
    const clamp = (x, a, b) => Math.max(a, Math.min(b, x));
    // хемодинамика на цикъла
    function cyc(p) {
      const T = 60 / p.HR, Ts = 0.33 * Math.pow(T, 0.4) / Math.pow(p.Inot, 0.25), DTF = 1 - Ts / T, PP = p.SBP - p.DBP;
      return { T, Ts, DTF, Pdia: p.DBP + 0.15 * PP, Psys: p.DBP + 0.55 * PP, MAP: p.DBP + PP / 3 };
    }
    // движеща сила (mmHg, усреднена за цикъла) за всеки слой при дистално налягане, намалено с dP
    function drive(p, c, dP) {
      const Pd = Math.max(0, c.Pdia - dP), Ps = Math.max(0, c.Psys - dP);
      const endo = c.DTF * Math.max(0, Pd - (p.LVEDP + K.Pzf));                                         // субендокард: само в диастола
      const epi = c.DTF * Math.max(0, Pd - K.Pzf) + (1 - c.DTF) * Math.max(0, Ps - (K.Pzf + K.Pim * p.SBP)); // субепикард: и в систола
      const rv = c.DTF * Math.max(0, Pd - K.Pzf) + (1 - c.DTF) * Math.max(0, Ps - (K.Pzf + 0.5 * p.RVSP)); // ДК: ниско налягане → поток и в систола
      return [endo, epi, rv];
    }
    const dPst = (p, q) => { // Gould: ΔP = F·Q + S·Q² (q на 100 g от басейна на стенозираната артерия)
      if (!(p.Sten > 0)) return 0; const a = 1 / Math.pow(1 - clamp(p.Sten, 0, 95) / 100, 2), x = q / 100;
      return K.kf * (a * a - 1) * x + K.ks * (a - 1) * (a - 1) * x * x;
    };
    // ЛК поток (средно ендо+епи) при проводимости G; стенозата е проксимално и намалява налягането и за двата слоя
    function solve(p, c, G) {
      const fq = dP => { const d = drive(p, c, dP); return [G[0] * d[0], G[1] * d[1]]; };
      let lo = 0, hi = (fq(0)[0] + fq(0)[1]) / 2;
      for (let i = 0; i < 40; i++) { const m = (lo + hi) / 2, f = fq(dPst(p, m)); ((f[0] + f[1]) / 2 > m) ? (lo = m) : (hi = m); }
      const q = (lo + hi) / 2, dP = dPst(p, q), f = fq(dP);
      return { q, dP, endo: f[0], epi: f[1], rv: G[2] * drive(p, c, 0)[2] };
    }
    const CaO2 = p => (1.34 * p.Hb * p.SaO2 / 100 + 0.003 * 95) / 100; // mL O₂/mL кръв
    const MVO2 = p => 1.5 + 8.5 * Math.pow(p.HR * p.SBP / 8640, 0.85) * (0.7 + 0.3 * p.Inot);
    return {
      K,
      params0: () => Object.assign({}, P0),
      init(p) { const s = { t: 0, ph: 0, G: [1.75, 0.95, 0.9] }; for (let i = 0; i < 400; i++) Object.assign(s, this.step(s, p, 0.25)); s.t = 0; return s; },
      step(s, p, dt) {
        const c = cyc(p), Ca = CaO2(p), mv = MVO2(p), r = solve(p, c, s.G), q = [r.endo, r.epi, r.rv], G = s.G.slice();
        for (let i = 0; i < 3; i++) {
          const need = K.mvoShare[i] * mv / (K.Estar * Ca);                     // поток, при който екстракцията е 72 %
          const err = Math.log(Math.max(1e-3, need) / Math.max(1e-3, q[i]));   // аденозин / K_ATP / NO: интегрален регулатор
          G[i] = p.Ado ? K.Gmax[i] : clamp(G[i] * Math.exp(clamp(err, -3, 3) * Math.min(1, dt / K.tau)), K.Gmin, K.Gmax[i]);
        }
        return { t: s.t + dt, ph: (s.ph + dt / c.T) % 1, G };
      },
      derived(s, p) {
        const c = cyc(p), Ca = CaO2(p), mv = MVO2(p), r = solve(p, c, s.G);
        const lay = [r.endo, r.epi], need = lay.map((q, i) => K.mvoShare[i] * mv);
        const E = lay.map((q, i) => Math.min(K.Emax, need[i] / Math.max(1e-6, Ca * q)));
        const isch = lay.map((q, i) => s.G[i] >= 0.98 * K.Gmax[i] ? Math.max(0, 1 - K.Emax * Ca * q / need[i]) : 0); // исхемия само при изчерпан резерв (иначе регулаторът още догонва)
        const Eav = Math.min(K.Emax, mv / Math.max(1e-6, Ca * r.q));
        const Sv = p.SaO2 / 100 * (1 - Eav), Pcs = 26.8 * Math.pow(Sv / Math.max(1e-6, 1 - Sv), 1 / 2.7);
        const hy = solve(p, c, K.Gmax), r0 = solve(Object.assign({}, p, { Sten: 0 }), c, K.Gmax);
        const sys = s.ph < c.Ts / c.T;
        // мигновен поток (за 3D): ендо спира в систола, епи намалява, ДК тече и в двете фази
        const dP = r.dP, Pd = Math.max(0, c.Pdia - dP), Ps = Math.max(0, c.Psys - dP);
        const iEndo = sys ? 0 : s.G[0] * Math.max(0, Pd - p.LVEDP - K.Pzf);
        const iEpi = sys ? s.G[1] * Math.max(0, Ps - K.Pzf - K.Pim * p.SBP) : s.G[1] * Math.max(0, Pd - K.Pzf);
        const iRV = s.G[2] * Math.max(0, (sys ? c.Psys - 0.5 * p.RVSP : c.Pdia) - K.Pzf);
        const occl = p.Sten >= 95 && isch[1] > 0.05;                          // ST↑ само при оклузия (трансмурална исхемия); иначе ST↓
        const ST = occl ? 0.1 + 0.3 * Math.min(1, isch[1] * 2) : isch[0] > 0.03 ? -(0.05 + 0.2 * Math.min(1, isch[0] * 2)) : 0;
        return {
          T: c.T, Tsys: c.Ts, DTF: c.DTF, Tdia: c.T - c.Ts, CPP: p.DBP - p.LVEDP, MAP: c.MAP, RPP: p.HR * p.SBP,
          MVO2: mv, CaO2: Ca * 100, q: r.q, qEndo: r.endo, qEpi: r.epi, qRV: r.rv, EndoEpi: r.endo / Math.max(1e-6, r.epi), Qtot: r.q * K.Mh / 100,
          Pd: c.MAP - dP, dPst: dP, FFR: (c.MAP - hy.dP) / c.MAP, CFR: hy.q / Math.max(1e-6, r.q), qHyp: hy.q, CFRn: r0.q / Math.max(1e-6, r.q),
          Ex: Eav, ExEndo: E[0], ExEpi: E[1], SvO2: Sv * 100, PcsO2: Pcs, IschEndo: isch[0], IschEpi: isch[1], Angina: isch[0] > 0.03 ? 1 : 0, ST, Transmural: occl ? 1 : 0,
          GEndo: s.G[0] / K.Gmax[0], GEpi: s.G[1] / K.Gmax[1], Reserve: K.Gmax[0] / s.G[0],
          sys: sys ? 1 : 0, iEndo, iEpi, iRV, DO2: r.q * Ca
        };
      }
    };
  })();
  (window.__M = window.__M || {})[ID] = M;
  if (typeof zRegister !== "function") return;                           // в Node спираме тук
  const T_ = x => (window.T ? window.T(x) : x), EN = (window.__EN = window.__EN || {}), L = (bg, en) => { if (en) EN[bg] = en; return bg; };
  const f = (v, d) => (Number.isFinite(v) ? (typeof fmt === "function" ? fmt(v, d) : v.toFixed(d)) : "—").replace("-", "−");
  const C = () => { const z = window.ZCc || {}; return { red: z.red || "#e03131", blue: z.blue || "#1c7ed6", vio: z.vio || "#7950f2", grape: "#9c36b5", orange: "#f76707", grey: "#868e96", isch: "#8a7fb0" }; };

  // ---------- СЪСТОЯНИЕ ----------
  const S = (window.__S = window.__S || {})[ID] = { p: M.params0(), s: null };
  S.s = M.init(S.p);
  const PRE = {
    norm: { n: L("Покой", "Rest"), set: {}, info: L("Покой: MVO₂ ≈ 10 mL O₂/min/100 g, поток ≈ 70 mL/min/100 g, екстракция 72 %.", "Rest: MVO₂ ≈ 10 mL O₂/min/100 g, flow ≈ 70 mL/min/100 g, extraction 72 %.") },
    ex: { n: L("Натоварване", "Exercise"), set: { HR: 140, SBP: 170, DBP: 78, Inot: 1.5 }, info: L("MVO₂ расте ≈2,8 пъти; потокът расте почти толкова, екстракцията остава 72 %.", "MVO₂ rises ≈2.8-fold; flow rises almost as much and extraction stays at 72 %.") },
    angina: { n: L("Стабилна стенокардия", "Stable angina"), set: { Sten: 80, HR: 140, SBP: 170, DBP: 78, Inot: 1.5 }, info: L("Стеноза 80 % на LAD + натоварване: резервът свършва, субендокардна исхемия, ST депресия.", "80 % LAD stenosis + exercise: the reserve runs out, subendocardial ischaemia, ST depression.") },
    bb: { n: L("Стенокардия на β-блокер", "Angina on a β-blocker"), set: { Sten: 80, HR: 105, SBP: 145, DBP: 76, Inot: 1.1 }, info: L("Същото натоварване на β-блокер: по-ниски HR и контрактилитет → по-малка MVO₂ и по-дълга диастола.", "Same exercise on a β-blocker: lower HR and contractility → lower MVO₂ and a longer diastole.") },
    tachy: { n: L("Тахикардия", "Tachycardia"), set: { HR: 170, SBP: 110, DBP: 70, LVEDP: 15 }, info: L("Диастолата се скъсява повече от систолата: субендокардът изразходва почти целия си резерв.", "Diastole shortens more than systole: the subendocardium uses up almost all of its reserve.") },
    ar: { n: L("Аортна регургитация", "Aortic regurgitation"), set: { DBP: 40, SBP: 160, LVEDP: 18, HR: 80, Inot: 1.2 }, info: L("Ниско DBP и високо LVEDP (декомпенсация) → CPP = DBP − LVEDP ≈ 22 mmHg. DBP е най-ниската точка; средното диастолно налягане е малко по-високо. Голяма част от резерва е изразходвана.", "Low DBP and high LVEDP (decompensation) → CPP = DBP − LVEDP ≈ 22 mmHg. DBP is the lowest point; mean diastolic pressure is a little higher. Much of the reserve is used.") },
    ffr: { n: L("Измерване на FFR", "FFR measurement"), set: { Sten: 70, Ado: 1 }, info: L("Аденозин i.v. разширява максимално артериолите; FFR = Pd/Pa. При FFR ≤ 0,80 стенозата е значима.", "IV adenosine dilates the arterioles maximally; FFR = Pd/Pa. With FFR ≤ 0.80 the stenosis is significant.") }
  };
  const full = p => {
    const o = Object.assign(M.params0(), (PRE[p.pre] || {}).set || {});
    ["HR", "SBP", "DBP", "Sten", "Hb"].forEach(k => { if (p[k] != null) o[k] = p[k]; });
    if (o.DBP > o.SBP - 10) o.DBP = o.SBP - 10;
    return o;
  };

  // ---------- ИЗГЛЕД ----------
  const SL = [
    { k: "HR", label: L("Сърдечна честота", "Heart rate"), min: 40, max: 190, step: 1, value: 72, unit: "/min", hint: L("по-къса диастола при тахикардия", "shorter diastole in tachycardia") },
    { k: "SBP", label: L("Систолно налягане", "Systolic pressure"), min: 70, max: 220, step: 1, value: 120, unit: "mmHg", hint: L("следнатоварване → MVO₂", "afterload → MVO₂") },
    { k: "DBP", label: L("Диастолно налягане", "Diastolic pressure"), min: 30, max: 120, step: 1, value: 80, unit: "mmHg", hint: L("движещо налягане за ЛК", "driving pressure for the LV") },
    { k: "Sten", label: L("Стеноза на LAD", "LAD stenosis"), min: 0, max: 95, step: 1, value: 0, unit: "%", hint: L("% от диаметъра", "% of diameter") },
    { k: "Hb", label: L("Хемоглобин", "Haemoglobin"), min: 5, max: 18, step: 0.5, value: 15, d: 1, unit: "g/dL", hint: L("CaO₂ = 1,34·Hb·SaO₂", "CaO₂ = 1.34·Hb·SaO₂") }
  ];
  const TX = {
    lad: L("ЛК (LAD)", "LV (LAD)"), rca: L("ДК (ДКА)", "RV (RCA)"), sys: L("систола", "systole"), dia: L("диастола", "diastole"),
    flow: L("Фазов поток, mL/min/100 g", "Phasic flow, mL/min/100 g"), bal: L("O₂: нужда и доставка", "O₂: demand and supply"),
    endo: L("субендокард", "subendocardium"), epi: L("субепикард", "subepicardium"), need: L("нужда", "demand"), sup: L("макс. доставка", "max supply"),
    res: L("използван резерв", "reserve used"), isch: L("ИСХЕМИЯ", "ISCHAEMIA"), press: L("Налягане преди и след стенозата", "Pressure before and after the stenosis")
  };
  // форма на фазовия поток за един цикъл (u = 0…1): в систола ЛК почти спира, в диастола пик и бавен спад
  function shape(u, fs, sysV, diaV) {
    // Unit mean in each phase, so the plotted area agrees with solve().
    if (u < fs) {
      const x = u / fs;
      return sysV * (0.35 + 0.65 * Math.sin(Math.PI * x)) / (0.35 + 1.3 / Math.PI);
    }
    const x = (u - fs) / (1 - fs);
    const peak = 1.18, tail = (2 - peak) / 0.92;
    return diaV * (x < 0.08 ? peak * x / 0.08 : peak + (tail - peak) * (x - 0.08) / 0.92);
  }
  function draw(g, p, R, t, dt) {
    const P = S.p, s = S.s, d = M.derived(s, P), c = C(), fs = d.Tsys / d.T;
    g.fillStyle = "#16181c"; g.fillRect(0, 0, 640, 300);
    g.font = "600 12px Commissioner, sans-serif"; g.textBaseline = "alphabetic"; g.textAlign = "left";
    // --- ляво: фазов поток в LAD и ДКА за 2 цикъла ---
    const dS = M.derived(Object.assign({}, s, { ph: 0.01 }), P), dD = M.derived(Object.assign({}, s, { ph: Math.min(0.99, fs + 0.05) }), P);
    const lad = [(dS.iEndo + dS.iEpi) / 2, (dD.iEndo + dD.iEpi) / 2], rca = [dS.iRV, dD.iRV];
    const X0 = 40, W = 330, Y0 = 34, H = 200, ymax = Math.max(120, 1.4 * Math.max(...lad, ...rca));
    g.fillStyle = "rgba(255,255,255,.85)"; g.fillText(T_(TX.flow), X0, 20);
    for (let k = 0; k < 2; k++) { g.fillStyle = "rgba(255,255,255,.07)"; g.fillRect(X0 + (k * W) / 2, Y0, (fs * W) / 2, H); }
    g.fillStyle = "rgba(255,255,255,.45)"; g.font = "11px Commissioner, sans-serif";
    g.fillText(T_(TX.sys), X0 + 3, Y0 + H + 14); g.fillText(T_(TX.dia), X0 + (fs * W) / 2 + 6, Y0 + H + 14);
    g.strokeStyle = "rgba(255,255,255,.18)"; g.beginPath(); g.moveTo(X0, Y0 + H); g.lineTo(X0 + W, Y0 + H); g.stroke();
    [0, 0.5, 1].forEach(v => { const y = Y0 + H - v * H; g.fillText(f(v * ymax, 0), 4, y + 4); });
    const curve = (v, col, w) => { g.strokeStyle = col; g.lineWidth = w; g.beginPath(); for (let i = 0; i <= 200; i++) { const u = (i / 100) % 1, y = Y0 + H - Math.min(1.05, shape(u, fs, v[0], v[1]) / ymax) * H, x = X0 + (i / 200) * W; i ? g.lineTo(x, y) : g.moveTo(x, y); } g.stroke(); };
    curve(rca, c.blue, 2); curve(lad, c.red, 2.6);
    const cx = X0 + (((s.ph % 1) + (Math.floor(t / d.T) % 2)) / 2) * W; g.fillStyle = "rgba(255,255,255,.35)"; g.fillRect(cx, Y0, 1.5, H);
    g.font = "600 12px Commissioner, sans-serif"; g.fillStyle = c.red; g.fillText(T_(TX.lad), X0 + W - 92, Y0 + 14); g.fillStyle = c.blue; g.fillText(T_(TX.rca), X0 + W - 92, Y0 + 30);
    // --- дясно: нужда и доставка на O₂ по слоеве ---
    const BX = 410, BW = 132, VX = BX + BW + 8; g.fillStyle = "rgba(255,255,255,.85)"; g.fillText(T_(TX.bal), BX, 20);
    const Ca = d.CaO2 / 100, rows = [[TX.endo, 1.1 * d.MVO2, 0.85 * Ca * d.qEndo, d.GEndo, d.IschEndo], [TX.epi, 0.9 * d.MVO2, 0.85 * Ca * d.qEpi, d.GEpi, d.IschEpi]];
    const vmax = Math.max(15, ...rows.map(r => Math.max(r[1], r[2]))) * 1.1;
    rows.forEach((r, i) => {
      const y = 44 + i * 78; g.fillStyle = "rgba(255,255,255,.8)"; g.font = "12px Commissioner, sans-serif"; g.fillText(T_(r[0]), BX, y);
      g.fillStyle = c.grape; g.fillRect(BX, y + 6, (r[1] / vmax) * BW, 12); g.fillStyle = c.red; g.fillRect(BX, y + 22, (r[2] / vmax) * BW, 12);
      g.fillStyle = "rgba(255,255,255,.6)"; g.font = "10.5px Commissioner, sans-serif";
      g.fillText(T_(TX.need) + " " + f(r[1], 1), VX, y + 16); g.fillText(T_(TX.sup) + " " + f(r[2], 1), VX, y + 32);
      g.fillStyle = "rgba(255,255,255,.12)"; g.fillRect(BX, y + 40, BW, 6); g.fillStyle = r[3] > 0.97 ? c.orange : "rgba(255,255,255,.55)"; g.fillRect(BX, y + 40, r[3] * BW, 6);
      g.fillStyle = "rgba(255,255,255,.55)"; g.fillText(T_(TX.res) + " " + f(r[3] * 100, 0) + " %", BX, y + 58);
      if (r[4] > 0.01) { g.fillStyle = c.isch; g.font = "700 12px Commissioner, sans-serif"; g.fillText(T_(TX.isch) + " " + f(r[4] * 100, 0) + " %", VX, y + 58); }
    });
    // налягане преди/след стенозата
    if (P.Sten > 0 || P.Ado) {
      const y = 214; g.fillStyle = "rgba(255,255,255,.8)"; g.font = "12px Commissioner, sans-serif"; g.fillText(T_(TX.press), BX, y);
      const pm = 140, bw = v => Math.max(0, Math.min(1, v / pm)) * BW;
      g.fillStyle = c.red; g.fillRect(BX, y + 8, bw(d.MAP), 10); g.fillStyle = c.vio; g.fillRect(BX, y + 22, bw(d.Pd), 10);
      g.fillStyle = "rgba(255,255,255,.65)"; g.font = "10.5px Commissioner, sans-serif";
      g.fillText("Pa " + f(d.MAP, 0), VX, y + 17); g.fillText("Pd " + f(d.Pd, 0) + (P.Ado ? "" : " " + T_(L("(покой)", "(rest)"))), VX, y + 31); g.fillText("FFR " + f(d.FFR, 2) + (P.Ado ? "" : " " + T_(L("(аденозин)", "(adenosine)"))), VX, y + 45);
    }
  }
  function stats() {
    const P = S.p, d = M.derived(S.s, P);
    const a = [[L("Поток, mL/min/100 g", "Flow, mL/min/100 g"), f(d.q, 0)], [L("Цяло сърце, mL/min", "Whole heart, mL/min"), f(d.Qtot, 0)],
      [L("MVO₂, mL/min/100 g", "MVO₂, mL/min/100 g"), f(d.MVO2, 1)], [L("HR × SBP", "HR × SBP"), f(d.RPP, 0)], [L("Екстракция на O₂", "O₂ extraction"), f(d.Ex * 100, 0) + " %"],
      [L("SO₂ в синуса", "Sinus SO₂"), f(d.SvO2, 0) + " %"], [L("PO₂ в синуса", "Sinus PO₂"), f(d.PcsO2, 0) + " mmHg"], [L("CPP = DBP − LVEDP", "CPP = DBP − LVEDP"), f(d.CPP, 0) + " mmHg"],
      [L("Диастола", "Diastole"), f(d.DTF * 100, 0) + " %"], [L("Ендо/епи", "Endo/epi"), f(d.EndoEpi, 2)], [L("Коронарен резерв", "Coronary reserve"), P.Ado ? "—" : f(d.CFR, 1) + "×"]];
    if (P.Sten > 0 || P.Ado) a.push([d.FFR <= 0.8 ? L("FFR (аденозин) — значима", "FFR (adenosine) — significant") : L("FFR (аденозин)", "FFR (adenosine)"), f(d.FFR, 2)]);
    if (d.IschEndo > 0.01 || d.IschEpi > 0.01) a.push([d.Transmural ? L("ST — трансмурално", "ST — transmural") : L("ST — субендокард", "ST — subendocardial"), (d.ST > 0 ? "+" : "") + f(d.ST, 2) + " mV"]);
    return a.map(x => [T_(x[0]), x[1]]);
  }
  function note() {
    const P = S.p, d = M.derived(S.s, P);
    if (d.Transmural) return T_(L("Оклузия: исхемията обхваща цялата стена — ST елевация. Ако продължи, настъпва инфаркт (STEMI); нужна е спешна реперфузия.", "Occlusion: ischaemia spans the whole wall — ST elevation. If it persists, infarction follows (STEMI); urgent reperfusion is needed."));
    if (d.IschEndo > 0.01) return T_(L("Субендокардна исхемия: артериолите са напълно разширени, екстракцията е на максимум (85 %), а нуждата е още по-голяма. Болка в гърдите и ST депресия.", "Subendocardial ischaemia: the arterioles are fully dilated, extraction is at its maximum (85 %), yet demand is higher still. Chest pain and ST depression."));
    if (P.Ado) return T_(L("Аденозин: всички артериоли са максимално разширени, потокът е максимален и екстракцията пада. Сега Pd/Pa = FFR.", "Adenosine: all arterioles are maximally dilated, flow is maximal and extraction falls. Now Pd/Pa = FFR."));
    if (d.GEndo > 0.95) return T_(L("Резервът на субендокарда е изчерпан: още малко натоварване или по-къса диастола ще доведе до исхемия.", "The subendocardial reserve is exhausted: a little more load or a shorter diastole will cause ischaemia."));
    if (P.Sten > 0 && d.CFR < 2.5) return T_(L("Стенозата не намалява потока в покой, защото артериолите след нея са разширени. Изразходван е резервът — при натоварване той няма да стигне.", "The stenosis does not reduce resting flow because the arterioles beyond it are dilated. The reserve is being used up — on exercise it will not be enough."));
    return T_(L("Нуждата от O₂ се покрива: артериолите регулират потока така, че екстракцията остава ≈72 %.", "O₂ demand is met: the arterioles adjust flow so that extraction stays ≈72 %."));
  }
  const EXP = [
    { q: L("Пусни натоварване. Как се покрива три пъти по-голямата MVO₂?", "Start exercise. How is a threefold MVO₂ met?"), opts: [L("С повече поток — екстракцията почти не расте", "With more flow — extraction barely rises"), L("С по-голяма екстракция при същия поток", "With higher extraction at the same flow"), L("С по-висок Hb", "With a higher Hb")], a: 0, pre: "ex", expl: L("Потокът расте ≈2,8 пъти, екстракцията остава ≈72 %, защото и в покой е близо до максимума.", "Flow rises ≈2.8-fold and extraction stays ≈72 %, because even at rest it is close to its maximum.") },
    { q: L("Стабилна стенокардия: кой слой страда първи?", "Stable angina: which layer suffers first?"), opts: [L("Субепикардът", "The subepicardium"), L("Субендокардът", "The subendocardium"), L("Дясната камера", "The right ventricle")], a: 1, pre: "angina", expl: L("Субендокардът се храни само в диастола и вече използва повече от резерва си. Съотношението ендо/епи пада (от ≈1,2 към 1) и се появява ST депресия.", "The subendocardium is perfused only in diastole and already uses more of its reserve. The endo/epi ratio falls (from ≈1.2 towards 1) and ST depression appears.") },
    { q: L("Сега β-блокер при същата стеноза. Какво става с исхемията?", "Now a β-blocker with the same stenosis. What happens to the ischaemia?"), opts: [L("Изчезва", "It disappears"), L("Засилва се", "It worsens"), L("Не се променя", "It does not change")], a: 0, pre: "bb", expl: L("По-ниските HR и контрактилитет намаляват MVO₂ и удължават диастолата — нуждата отново е под доставката.", "Lower HR and contractility reduce MVO₂ and lengthen diastole — demand is again below supply.") },
    { q: L("Тахикардия 170/min: кое се изчерпва?", "Tachycardia 170/min: what runs out?"), opts: [L("Вазодилататорният резерв на субендокарда", "The subendocardial vasodilator reserve"), L("Кислородът в артериалната кръв", "Oxygen in arterial blood"), L("Нищо", "Nothing")], a: 0, pre: "tachy", expl: L("Диастолата е само ≈38 % от цикъла. Артериолите на субендокарда са почти напълно разширени — резервът е почти изчерпан.", "Diastole is only ≈38 % of the cycle. The subendocardial arterioles are almost fully dilated — the reserve is nearly used up.") },
    { q: L("FFR при стеноза 70 %: значима ли е?", "FFR with a 70 % stenosis: is it significant?"), opts: [L("Да, FFR ≤ 0,80", "Yes, FFR ≤ 0.80"), L("Не, FFR > 0,90", "No, FFR > 0.90"), L("FFR не може да се измери", "FFR cannot be measured")], a: 0, pre: "ffr", expl: L("При аденозин потокът е максимален и градиентът през стенозата расте; Pd/Pa ≈ 0,75 — хемодинамично значима (≤ 0,80).", "Under adenosine flow is maximal and the gradient across the stenosis grows; Pd/Pa ≈ 0.75 — haemodynamically significant (≤ 0.80).") }
  ];

  function view(main) {
    S.p = M.params0(); S.s = M.init(S.p);
    const c = C();
    const cfg = {
      key: ID, h2: L("Коронарно кръвообращение и O₂ баланс", "Coronary circulation and O₂ balance"),
      lead: L("3D: къде текат коронарите, кога се пълнят и какво става при стеноза. Долу: фазовият поток в LAD и ДКА и балансът нужда/доставка на O₂ в субендокарда и субепикарда.", "3D: where the coronaries run, when they fill and what a stenosis does. Below: phasic flow in the LAD and RCA and the O₂ demand/supply balance in the subendocardium and subepicardium."),
      ch: 300, cw: 640, speed: 1, dtmax: 0.05, sl: SL, pre: PRE, exp: EXP,
      init: p => { S.p = full(p); S.s = M.init(S.p); return S.s; },
      step(s, p, dt) { if (!(dt > 0)) return; S.p = full(p); S.s = M.step(S.s, S.p, dt); },
      calc: () => null, stats: () => stats(), note: () => note(), draw,
      legend: `<span><i style="background:${c.red}"></i>${T_(L("поток в LAD / доставка", "LAD flow / supply"))}</span><span><i style="background:${c.blue}"></i>${T_(L("поток в ДКА", "RCA flow"))}</span><span><i style="background:${c.grape}"></i>${T_(L("нужда от O₂", "O₂ demand"))}</span><span><i style="background:${c.vio}"></i>${T_(L("налягане след стенозата", "pressure beyond the stenosis"))}</span><span><i style="background:${c.isch}"></i>${T_(L("исхемия", "ischaemia"))}</span>`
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
    title: L("Коронарно кръвообращение и O₂ баланс на миокарда", "Coronary circulation and myocardial O₂ balance"),
    lead: L("Сърцето изважда почти целия O₂ от кръвта още в покой. Затова всяка допълнителна нужда трябва да се покрие с повече поток, а той тече главно в диастола.", "The heart extracts almost all the O₂ from its blood even at rest. Any extra demand must therefore be met with more flow, and that flow arrives mainly in diastole."),
    adv: L("Guyton & Hall, 14 изд., гл. 21; Boron & Boulpaep, гл. 24", "Guyton & Hall, 14th ed., ch. 21; Boron & Boulpaep, ch. 24"),
    secs: [
      { h: L("Цел", "Goal"), html: "<p>" + L("Да разбереш от какво зависи доставката на O₂ към миокарда, защо субендокардът е най-уязвим и как стенозата води до стенокардия.", "To understand what determines O₂ delivery to the myocardium, why the subendocardium is the most vulnerable and how a stenosis leads to angina.") + "</p>" },
      { h: L("Норма", "Normal values"), html: li([
        L("Коронарен поток в покой ≈ 70–80 mL/min/100 g (≈ 225 mL/min, 4–5 % от МОС); при натоварване расте 3–4 пъти.", "Resting coronary flow ≈ 70–80 mL/min/100 g (≈ 225 mL/min, 4–5 % of cardiac output); on exercise it rises 3–4-fold."),
        L("MVO₂ в покой ≈ 8–10 mL O₂/min/100 g; екстракция 70–75 %; коронарен синус: SO₂ ≈ 25–30 %, PO₂ ≈ 20 mmHg.", "Resting MVO₂ ≈ 8–10 mL O₂/min/100 g; extraction 70–75 %; coronary sinus: SO₂ ≈ 25–30 %, PO₂ ≈ 20 mmHg."),
        L("Коронарен резерв 4–5; ≈80 % от потока в ЛК тече в диастола (в ранна систола в LAD може да тече и назад).", "Coronary reserve 4–5; ≈80 % of LV flow occurs in diastole (in early systole LAD flow may even reverse).")]) },
      { h: L("Механизъм", "Mechanism"), html: li([
        L("ЛКА (LAD, циркумфлексна) и ДКА излизат от синусите на аортата. Венозната кръв се събира в коронарния синус и се влива в ДП.", "The left (LAD, circumflex) and right coronary arteries arise from the aortic sinuses. Venous blood collects in the coronary sinus and drains into the RA."),
        L("В систола миокардът на ЛК притиска интрамуралните съдове: налягането в субендокарда е почти равно на това в кухината и потокът спира. Субендокардът се храни само в диастола.", "In systole the LV myocardium compresses the intramural vessels: subendocardial pressure nearly equals cavity pressure and flow stops. The subendocardium is perfused only in diastole."),
        L("Движещото налягане за ЛК е CPP = DBP − LVEDP. В ДК налягането е ниско и кръвта тече и в систола.", "The driving pressure for the LV is CPP = DBP − LVEDP. RV pressure is low, so blood flows there in systole too."),
        L("Тъй като екстракцията вече е близо до максимума, доставката на O₂ ≈ поток × CaO₂.", "Because extraction is already near its maximum, O₂ delivery ≈ flow × CaO₂.")]) },
      { h: L("Регулация", "Regulation"), html: li([
        L("Метаболитна: при по-голяма MVO₂ ATP се разгражда до аденозин; аденозин, K_ATP каналите, NO, H⁺ и CO₂ отпускат гладката мускулатура на артериолите.", "Metabolic: when MVO₂ rises, ATP is broken down to adenosine; adenosine, K_ATP channels, NO, H⁺ and CO₂ relax arteriolar smooth muscle."),
        L("Ауторегулация: потокът остава почти постоянен при средно налягане ≈ 60–140 mmHg, докато има резерв.", "Autoregulation: flow stays nearly constant at mean pressures of ≈ 60–140 mmHg while reserve remains."),
        L("Нервна: симпатикусът има малък пряк ефект (α-констрикция); главно действа непряко, като повишава MVO₂.", "Neural: sympathetic tone has a small direct effect (α-constriction); it acts mainly indirectly by raising MVO₂."),
        L("MVO₂ зависи от честотата, напрежението на стената (закон на Лаплас) и контрактилитета; клиничният показател е HR × SBP.", "MVO₂ depends on heart rate, wall tension (Laplace's law) and contractility; the clinical index is HR × SBP.")]) },
      { h: L("Клиника", "Clinical"), html: li([
        L("Стабилна стенокардия: фиксирана стеноза ≥ 70 % не пречи в покой, но ограничава резерва; при натоварване — субендокардна исхемия, ST депресия.", "Stable angina: a fixed stenosis ≥ 70 % causes no problem at rest but limits the reserve; on exercise — subendocardial ischaemia and ST depression."),
        L("FFR = Pd/Pa при аденозин; при FFR ≤ 0,80 стенозата е хемодинамично значима и обикновено се стентира (FAME).", "FFR = Pd/Pa under adenosine; with FFR ≤ 0.80 the stenosis is haemodynamically significant and is usually stented (FAME)."),
        L("Лечение: β-блокери (HR↓, по-дълга диастола), нитрати (преднатоварване↓, по-малко напрежение на стената), реваскуларизация.", "Treatment: β-blockers (HR↓, longer diastole), nitrates (preload↓, lower wall tension), revascularisation."),
        L("Без коронарна стеноза исхемия има при тахикардия, аортна регургитация (ниско DBP), аортна стеноза (хипертрофия, високо налягане в ЛК), тежка анемия и хипоксемия.", "Ischaemia without a coronary stenosis occurs with tachycardia, aortic regurgitation (low DBP), aortic stenosis (hypertrophy, high LV pressure), severe anaemia and hypoxaemia."),
        L("Трансмурална исхемия (оклузия или спазъм) дава ST елевация; ако продължи — инфаркт (STEMI).", "Transmural ischaemia (occlusion or spasm) gives ST elevation; if it persists — infarction (STEMI).")]) }
    ],
    key: [
      L("Миокардът изважда 70–75 % от O₂ още в покой — повече O₂ идва само с повече поток.", "The myocardium extracts 70–75 % of O₂ even at rest — more O₂ comes only with more flow."),
      L("ЛК се перфузира в диастола; CPP = DBP − LVEDP. Тахикардията скъсява диастолата.", "The LV is perfused in diastole; CPP = DBP − LVEDP. Tachycardia shortens diastole."),
      L("Аденозинът е главният метаболитен вазодилататор; резервът е 4–5 пъти.", "Adenosine is the main metabolic vasodilator; the reserve is 4–5-fold."),
      L("Субендокардът е най-уязвим: исхемията започва от него (ST депресия).", "The subendocardium is the most vulnerable: ischaemia starts there (ST depression)."),
      L("Стенозата първо намалява резерва, а чак при ≈ 90 % — потока в покой. FFR под 0,80 = значима.", "A stenosis first reduces the reserve and only at ≈ 90 % the resting flow. FFR below 0.80 = significant.")
    ]
  };
  const tests = [
    { q: L("Кога тече основният кръвоток в субендокарда на ЛК?", "When does most subendocardial LV flow occur?"), opts: [L("В систола", "In systole"), L("В диастола", "In diastole"), L("Еднакво в двете фази", "Equally in both phases"), L("Само при натоварване", "Only on exercise")], a: 1, expl: L("В систола интрамиокардното налягане в субендокарда е почти равно на налягането в ЛК и съдовете се притискат. Субендокардът се храни в диастола.", "In systole intramyocardial pressure in the subendocardium nearly equals LV pressure and the vessels are compressed. The subendocardium is perfused in diastole.") },
    { q: L("Каква е екстракцията на O₂ в миокарда в покой?", "What is myocardial O₂ extraction at rest?"), opts: [L("≈25 %", "≈25 %"), L("≈40 %", "≈40 %"), L("≈70–75 %", "≈70–75 %"), L("≈95 %", "≈95 %")], a: 2, expl: L("Миокардът изважда 70–75 % от O₂ още в покой (коронарен синус ≈25 % сатурация). Затова по-голямата нужда се покрива главно с повече поток.", "The myocardium extracts 70–75 % of O₂ even at rest (coronary sinus saturation ≈25 %). Extra demand is therefore met mainly by more flow.") },
    { q: L("Кой метаболит е главният коронарен вазодилататор при повишена MVO₂?", "Which metabolite is the main coronary vasodilator when MVO₂ rises?"), opts: [L("Аденозин", "Adenosine"), L("Норадреналин", "Noradrenaline"), L("Ангиотензин II", "Angiotensin II"), L("Ендотелин", "Endothelin")], a: 0, expl: L("При по-голяма консумация ATP се разгражда до AMP и аденозин, който отпуска гладката мускулатура на артериолите; помагат K_ATP каналите и NO.", "With higher consumption ATP is broken down to AMP and adenosine, which relaxes arteriolar smooth muscle; K_ATP channels and NO help.") },
    { q: L("Защо тахикардията е опасна за субендокарда?", "Why is tachycardia dangerous for the subendocardium?"), opts: [L("Повишава DBP", "It raises DBP"), L("Скъсява диастолата повече от систолата", "It shortens diastole more than systole"), L("Намалява MVO₂", "It lowers MVO₂"), L("Повишава CaO₂", "It raises CaO₂")], a: 1, expl: L("Систолата се скъсява малко, а диастолата — много. Времето за перфузия на субендокарда пада, а MVO₂ расте.", "Systole shortens a little and diastole a lot. Subendocardial perfusion time falls while MVO₂ rises.") },
    { q: L("Коронарното перфузионно налягане за ЛК е приблизително:", "Coronary perfusion pressure for the LV is approximately:"), opts: [L("SBP − LVEDP", "SBP − LVEDP"), L("DBP − LVEDP", "DBP − LVEDP"), L("MAP − ЦВН", "MAP − CVP"), L("SBP − DBP", "SBP − DBP")], a: 1, expl: L("ЛК се перфузира в диастола; движещото налягане е диастолното аортно налягане минус налягането в кухината (LVEDP).", "The LV is perfused in diastole; the driving pressure is diastolic aortic pressure minus cavity pressure (LVEDP).") },
    { q: L("Стеноза 70 % на LAD в покой обикновено:", "A 70 % LAD stenosis at rest usually:"), opts: [L("Намалява потока наполовина", "Halves the flow"), L("Не намалява потока в покой, но намалява резерва", "Does not reduce resting flow but reduces the reserve"), L("Причинява ST елевация", "Causes ST elevation"), L("Повишава FFR над 1", "Raises FFR above 1")], a: 1, expl: L("Артериолите дистално се разширяват и запазват потока в покой. Изразходван е част от резерва, затова при натоварване той не стига (стабилна стенокардия).", "The distal arterioles dilate and keep resting flow. Part of the reserve is used up, so on exercise it is not enough (stable angina).") },
    { q: L("FFR 0,72 означава, че:", "An FFR of 0.72 means that:"), opts: [L("Стенозата е хемодинамично значима", "The stenosis is haemodynamically significant"), L("Стенозата е незначима", "The stenosis is insignificant"), L("Потокът в покой е 72 %", "Resting flow is 72 %"), L("Екстракцията е 72 %", "Extraction is 72 %")], a: 0, expl: L("FFR = Pd/Pa при максимална хиперемия (аденозин). При FFR ≤ 0,80 стенозата ограничава максималния поток и обикновено се лекува.", "FFR = Pd/Pa at maximal hyperaemia (adenosine). With FFR ≤ 0.80 the stenosis limits maximal flow and is usually treated.") },
    { q: L("Кой показател най-добре отразява MVO₂ клинично?", "Which index best reflects MVO₂ clinically?"), opts: [L("Двойното произведение HR × SBP", "The rate–pressure product HR × SBP"), L("Хематокритът", "The haematocrit"), L("Пулсовото налягане", "The pulse pressure"), L("Сатурацията", "The saturation")], a: 0, expl: L("Консумацията на O₂ зависи от честотата, напрежението на стената (налягане × радиус / дебелина) и контрактилитета. HR × SBP ги обобщава.", "O₂ consumption depends on heart rate, wall tension (pressure × radius / thickness) and contractility. HR × SBP summarises them.") },
    { q: L("Как β-блокерите облекчават стабилната стенокардия?", "How do β-blockers relieve stable angina?"), opts: [L("Разширяват стенозата", "They widen the stenosis"), L("Намаляват HR и контрактилитета → по-малка MVO₂ и по-дълга диастола", "They lower HR and contractility → lower MVO₂ and a longer diastole"), L("Повишават Hb", "They raise Hb"), L("Повишават DBP над 120", "They raise DBP above 120")], a: 1, expl: L("По-ниската честота намалява консумацията и удължава диастолата, така субендокардът получава повече време за перфузия.", "A lower heart rate reduces consumption and lengthens diastole, giving the subendocardium more time to be perfused.") },
    { q: L("При анемия с Hb 7 g/dL коронарният поток в покой:", "With anaemia (Hb 7 g/dL) resting coronary flow:"), opts: [L("Намалява", "Falls"), L("Остава същият", "Stays the same"), L("Се увеличава около 2 пъти", "Rises about 2-fold"), L("Спира", "Stops")], a: 2, expl: L("CaO₂ пада почти наполовина, а екстракцията вече е близо до максимума. Затова потокът се удвоява и резервът намалява.", "CaO₂ falls almost by half and extraction is already near its maximum. Flow therefore doubles and the reserve shrinks.") },
    { q: L("Защо аортната регургитация може да предизвика стенокардия без стеноза?", "Why can aortic regurgitation cause angina without a stenosis?"), opts: [L("Ниско DBP и високо LVEDP → ниско CPP, а MVO₂ е повишена", "Low DBP and high LVEDP → low CPP, while MVO₂ is raised"), L("Високо DBP", "High DBP"), L("Ниска MVO₂", "Low MVO₂"), L("Висок CaO₂", "High CaO₂")], a: 0, expl: L("Диастолното налягане пада, LVEDP расте (при декомпенсация) и CPP намалява; разширената хипертрофирана камера консумира повече O₂.", "Diastolic pressure falls, LVEDP rises (when decompensated) and CPP drops; the dilated hypertrophied ventricle consumes more O₂.") },
    { q: L("Субендокардна исхемия се отразява в ЕКГ като:", "Subendocardial ischaemia appears on the ECG as:"), opts: [L("ST депресия", "ST depression"), L("ST елевация", "ST elevation"), L("Удължен PR", "A prolonged PR"), L("Делта вълна", "A delta wave")], a: 0, expl: L("Токът на увреждане от вътрешния слой се насочва навътре — ST депресия в отвежданията над зоната. Трансмуралната исхемия дава ST елевация.", "The injury current from the inner layer points inwards — ST depression in the leads over the area. Transmural ischaemia gives ST elevation.") },
    { q: L("Каква е PO₂ в коронарния синус в покой?", "What is the PO₂ in the coronary sinus at rest?"), opts: [L("≈95 mmHg", "≈95 mmHg"), L("≈40 mmHg", "≈40 mmHg"), L("≈20 mmHg", "≈20 mmHg"), L("≈5 mmHg", "≈5 mmHg")], a: 2, expl: L("Поради високата екстракция кръвта в коронарния синус е с най-ниската венозна PO₂ в тялото (≈20 mmHg).", "Because extraction is so high, coronary sinus blood has the lowest venous PO₂ in the body (≈20 mmHg).") },
  ];
  const gl = [
    { t: L("Коронарен резерв", "Coronary flow reserve"), re: "коронарн[а-я]* резерв", d: L("Отношение на максималния (при вазодилатация) към покойния коронарен поток; норма 4–5.", "Ratio of maximal (vasodilated) to resting coronary flow; normally 4–5.") },
    { t: L("FFR", "FFR"), re: "\\bFFR\\b", d: L("Фракционен резерв на кръвотока: Pd/Pa при максимална хиперемия (аденозин). При FFR ≤ 0,80 стенозата е хемодинамично значима.", "Fractional flow reserve: Pd/Pa at maximal hyperaemia (adenosine). With FFR ≤ 0.80 the stenosis is haemodynamically significant.") },
    { t: L("Субендокард", "Subendocardium"), re: "субендокард", d: L("Вътрешният слой на миокарда; притиска се най-силно в систола, храни се в диастола и е най-уязвим на исхемия.", "The inner layer of the myocardium; compressed most in systole, perfused in diastole and the most vulnerable to ischaemia.") },
    { t: L("Екстракция на O₂", "O₂ extraction"), re: "екстракци[яи]", d: L("Дял от доставения O₂, който тъканта изважда; миокард ≈70–75 % в покой.", "Fraction of delivered O₂ the tissue removes; myocardium ≈70–75 % at rest.") },
    { t: L("Коронарен синус", "Coronary sinus"), re: "коронарн[а-я]* синус", d: L("Голяма вена в задната AV бразда, която събира повечето венозна кръв на сърцето и се влива в ДП.", "Large vein in the posterior AV groove that collects most of the heart's venous blood and drains into the RA.") },
    { t: L("Двойно произведение", "Rate–pressure product"), re: "двойно[тo]* произведение", d: L("HR × SBP — клиничен показател на кислородната консумация на миокарда.", "HR × SBP — clinical index of myocardial oxygen consumption.") },
    { t: L("Коронарно перфузионно налягане", "Coronary perfusion pressure"), re: "перфузионно налягане", d: L("DBP − LVEDP; движещото налягане за кръвотока на ЛК в диастола.", "DBP − LVEDP; the driving pressure for LV flow in diastole.") },
    { t: L("Аденозин", "Adenosine"), re: "аденозин", d: L("Продукт на разграждането на ATP; главен метаболитен вазодилататор на коронарните артериоли.", "Breakdown product of ATP; the main metabolic vasodilator of the coronary arterioles.") },
    { t: L("Стабилна стенокардия", "Stable angina"), re: "стабилна стенокардия", d: L("Гръдна болка при натоварване поради фиксирана стеноза, която ограничава коронарния резерв; минава в покой или с нитроглицерин.", "Chest pain on exertion caused by a fixed stenosis that limits coronary reserve; relieved by rest or nitroglycerin.") },
    { t: L("Метаболитна ауторегулация", "Metabolic autoregulation"), re: "ауторегулаци", d: L("Поддържане на коронарния поток според кислородната нужда (аденозин, K_ATP, NO, хипоксия), независимо от налягането в широки граници.", "Keeping coronary flow matched to oxygen demand (adenosine, K_ATP, NO, hypoxia) over a wide pressure range.") },
    { t: L("LAD", "LAD"), re: "\\bLAD\\b", d: L("Предна междукамерна артерия (клон на ЛКА); снабдява предната стена, преградата и върха.", "Left anterior descending artery (branch of the LCA); supplies the anterior wall, septum and apex.") },
  ];
  L("Коронарно кръвообращение и O₂ баланс — PhysioNova", "Coronary circulation and O₂ balance — PhysioNova");
  if (typeof zSection === "function") zSection(ID, { sec: "IV", after: "starling", t: L("Коронарно кръвообращение и O₂ баланс", "Coronary circulation and O₂ balance") });
  zRegister(ID, { name: L("Коронарно кръвообращение", "Coronary circulation"), view, book, tests, gl, en: EN });
})();
