/* ===== motor: Двигателен контрол — базални ганглии и малък мозък (нова тема) =====
   Спецификация: design/topics/motor/spec.json. Източници: Guyton & Hall гл. 56–57; Albin 1989; DeLong 1990; Wichmann 1994; Miall 1993; Flash & Hogan 1985.
   Модел: честоти в кръга кора – стриатум (D1/D2) – GPe – STN – GPi – таламус с допамин и DBS; ръка в лакътя с обратна връзка със закъснение,
   която малкият мозък предсказва (предиктор на Смит). Време в секунди. Моделът е копие на model-ref.js. */
(function () {
  "use strict";
  const ID = "motor";
  // ---------- МОДЕЛ (чист JS; тест: node design/tools/spec-test.mjs motor) ----------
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
  (typeof window !== "undefined" ? window : globalThis).__M = Object.assign((typeof window !== "undefined" ? window : globalThis).__M || {}, { [ID]: M });

  if (typeof zRegister !== "function") return;                           // в Node спираме тук
  const T_ = x => (window.T ? window.T(x) : x), EN = (window.__EN = window.__EN || {}), L = (bg, en) => { if (en) EN[bg] = en; return bg; };
  const f = (v, d) => (Number.isFinite(v) ? (typeof fmt === "function" ? fmt(v, d) : v.toFixed(d)) : "—").replace("-", "−");
  const C = { glu: "#e03131", gaba: "#1c7ed6", da: "#be4bdb", arm: "#ff8787", ref: "#74c0fc", grey: "#868e96", warn: "#e8590c" };

  // ---------- СЪСТОЯНИЕ: единственият източник за 3D и 2D ----------
  const S = (window.__S = window.__S || {})[ID] = { p: M.params0(), s: null, t: 0 };
  S.s = M.init(S.p);
  const PRE = {
    norm: { n: L("Здрав човек", "Healthy adult"), set: {}, info: L("Ръката посяга между 40° и 110° в лакътя на всеки 3 s. GPi задържа таламуса с 76 импулса/s; при движение прекият път го сваля до ≈ 58 и таламусът се освобождава. Малкият мозък предсказва движението и ръката спира точно.", "The arm reaches between 40° and 110° at the elbow every 3 s. GPi holds the thalamus back at 76 spikes/s; during movement the direct pathway lowers it to ≈ 58 and the thalamus is released. The cerebellum predicts the movement and the hand stops accurately.") },
    pd: { n: L("Болест на Паркинсон", "Parkinson's disease"), set: { DA: 15 }, info: L("Допаминът в путамена е 15 % от нормата. Непрекият път е засилен, прекият — отслабен: GPi ≈ 97 Hz, таламусът е потиснат. Движението е бавно, с тремор в покой ≈ 5 Hz.", "Putaminal dopamine is 15 % of normal. The indirect pathway is strengthened, the direct one weakened: GPi ≈ 97 Hz, the thalamus is suppressed. Movement is slow, with a ≈ 5 Hz rest tremor.") },
    dbs: { n: L("Паркинсон + DBS", "Parkinson's + DBS"), set: { DA: 15, DBS: 130 }, info: L("Същият допаминов дефицит, но електрод в STN стимулира със 130 Hz. Патологичният изход на STN е заглушен, GPi пада до ≈ 71 Hz, треморът намалява. Свали честотата под 100 Hz и сравни.", "The same dopamine deficit, but an electrode in the STN stimulates at 130 Hz. The pathological STN output is jammed, GPi falls to ≈ 71 Hz, the tremor lessens. Lower the frequency below 100 Hz and compare.") },
    hd: { n: L("Болест на Хънтингтън", "Huntington's disease"), set: { iSPN: 35 }, info: L("Загинали са 65 % от D2 невроните на непрекия път. Спирачката отслабва: GPi ≈ 64 Hz, таламусът е разтормозен и ръката прави неволеви движения (хорея).", "65 % of the D2 neurons of the indirect pathway have died. The brake weakens: GPi ≈ 64 Hz, the thalamus is disinhibited and the arm makes involuntary movements (chorea).") },
    cbl: { n: L("Увреда на малкия мозък", "Cerebellar lesion"), set: { CB: 0 }, info: L("Малкият мозък не предсказва. Командата се коригира само по обратна връзка, която закъснява със 100 ms: ръката прескача целта с ≈ 15° и се люшка около нея. Базалните ганглии са нормални.", "The cerebellum makes no prediction. The command is corrected only by feedback delayed by 100 ms: the hand overshoots the target by ≈ 15° and swings around it. The basal ganglia are normal.") }
  };
  const KEYS = ["DA", "iSPN", "DBS", "CB", "delay"];
  const full = p => { const o = Object.assign(M.params0(), (PRE[p.pre] || {}).set || {}); KEYS.forEach(k => { if (p[k] != null) o[k] = p[k]; }); return o; };

  // ---------- ИЗГЛЕД ----------
  const SL = [
    { k: "DA", label: L("Допамин в стриатума", "Striatal dopamine"), min: 0, max: 200, step: 5, value: 100, unit: "%", hint: L("симптомите идват под ≈ 30 %; L-DOPA го вдига", "symptoms appear below ≈ 30 %; L-DOPA raises it") },
    { k: "iSPN", label: L("Неврони на непрекия път (D2)", "Indirect-pathway neurons (D2)"), min: 20, max: 100, step: 5, value: 100, unit: "%", hint: L("при Хънтингтън загиват първи", "in Huntington's they die first") },
    { k: "DBS", label: L("Стимулация на STN (DBS)", "STN stimulation (DBS)"), min: 0, max: 185, step: 5, value: 0, unit: "Hz", hint: L("действа над ≈ 100 Hz", "acts above ≈ 100 Hz") },
    { k: "CB", label: L("Функция на малкия мозък", "Cerebellar function"), min: 0, max: 100, step: 5, value: 100, unit: "%", hint: L("предсказание и упреждаваща команда", "prediction and feed-forward command") },
    { k: "delay", label: L("Закъснение на обратната връзка", "Feedback delay"), min: 40, max: 150, step: 5, value: 100, unit: "ms", hint: L("проприоцепция и зрение", "proprioception and vision") }
  ];
  const TX = {
    ctx: L("Кора", "Cortex"), d1: "D1", d2: "D2", gpe: "GPe", stn: "STN", gpi: "GPi/SNr", th: L("Таламус", "Thalamus"), snc: "SNc",
    circ: L("Кръг кора – базални ганглии – таламус", "Cortex – basal ganglia – thalamus loop"), arm: L("Ъгъл в лакътя", "Elbow angle"),
    deg: L("ъгъл, °", "angle, °"), ts: L("време, s", "time, s"), hz: L("честота, Hz", "rate, Hz"), plan: L("план", "plan"), act: L("ръка", "arm"),
    vig: L("Енергичност", "Vigour"), mt: L("Време на движението", "Movement time"), os: L("Прескачане", "Overshoot"), tr: L("Тремор при задържане", "Tremor at hold"),
    dx: [L("норма", "normal"), L("хипокинезия", "hypokinesia"), L("хиперкинезия", "hyperkinesia"), L("атаксия", "ataxia")],
    glu: L("глутамат", "glutamate"), gaba: L("ГАМК", "GABA"), da: L("допамин", "dopamine"), tgt: L("цел", "target")
  };
  // възли на схемата (x, y, ключ, норма в Hz, медиатор)
  const ND = { ctx: [196, 34, "M1", 23, "glu"], d1: [96, 96, "D1", 6, "gaba"], d2: [296, 96, "D2", 1.5, "gaba"], snc: [196, 150, null, 1, "da"],
    gpe: [296, 168, "GPe", 65, "gaba"], stn: [296, 246, "STN", 20, "glu"], gpi: [96, 196, "GPi", 76, "gaba"], th: [96, 262, "Th", 30, "glu"] };
  const ED = [["ctx", "d1", "glu"], ["ctx", "d2", "glu"], ["d1", "gpi", "gaba"], ["d2", "gpe", "gaba"], ["gpe", "stn", "gaba"], ["stn", "gpi", "glu"], ["gpi", "th", "gaba"], ["th", "ctx", "glu", [[22, 262], [22, 34]]], ["ctx", "stn", "glu", [[370, 34], [370, 246]]], ["snc", "d1", "da"], ["snc", "d2", "da"]];
  const rate = (k, s, P) => (k === "snc" ? P.DA / 100 * 4 : s[ND[k][2]]);
  function draw(g) {
    const s = S.s, P = S.p, d = M.derived(s, P), W0 = "rgba(255,255,255,", now = performance.now() / 1000;
    g.fillStyle = "#16181c"; g.fillRect(0, 0, 640, 300); g.textBaseline = "alphabetic"; g.textAlign = "left"; g.lineJoin = "round"; g.lineCap = "round";
    g.font = "600 12px Commissioner, sans-serif"; g.fillStyle = W0 + ".85)"; g.fillText(T_(TX.circ), 14, 18);
    // ръбове с импулси: плътност ∝ честотата на източника
    for (const e of ED) {
      const a = ND[e[0]], b = ND[e[1]], pts = [[a[0], a[1]]].concat(e[3] || [], [[b[0], b[1]]]), col = C[e[2]];
      const r = rate(e[0], s, P), rn = e[0] === "snc" ? 4 : a[3], w = 1 + 2.4 * Math.min(2, r / rn);
      g.strokeStyle = col; g.globalAlpha = 0.45; g.lineWidth = w; g.beginPath(); pts.forEach((p, i) => (i ? g.lineTo(p[0], p[1]) : g.moveTo(p[0], p[1]))); g.stroke(); g.globalAlpha = 1;
      // дължина и точки
      const seg = []; let Ls = 0; for (let i = 1; i < pts.length; i++) { const l = Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]); seg.push(l); Ls += l; }
      const at = u => { let x = u * Ls; for (let i = 0; i < seg.length; i++) { if (x <= seg[i]) { const k = x / seg[i]; return [pts[i][0] + (pts[i + 1][0] - pts[i][0]) * k, pts[i][1] + (pts[i + 1][1] - pts[i][1]) * k]; } x -= seg[i]; } return pts[pts.length - 1]; };
      const n = Math.max(0, Math.min(9, Math.round(2.2 * r / rn))); g.fillStyle = col;
      for (let i = 0; i < n; i++) { const u = (now * 0.35 + i / n + (e[0].length * 0.13)) % 1; const p = at(u); g.beginPath(); g.arc(p[0], p[1], 2.6, 0, 6.3); g.fill(); }
      // знак на края: стрелка (възбуда) или черта (задържане)
      const q = at(0.82), q2 = at(0.78), ang = Math.atan2(q[1] - q2[1], q[0] - q2[0]);
      g.save(); g.translate(q[0], q[1]); g.rotate(ang); g.strokeStyle = col; g.lineWidth = 2.2; g.beginPath();
      if (e[2] === "gaba" || (e[2] === "da" && e[1] === "d2")) { g.moveTo(0, -6); g.lineTo(0, 6); } else { g.moveTo(-7, -5); g.lineTo(0, 0); g.lineTo(-7, 5); }
      g.stroke(); g.restore();
    }
    // възли: яркост ∝ честота / норма; бета трептене на STN и GPi
    const beta = Math.max(0, d.beta - 1) / 4;
    for (const [k, n] of Object.entries(ND)) {
      const r = rate(k, s, P), rel = k === "snc" ? P.DA / 100 : r / n[3], col = C[n[4]];
      const fl = (k === "stn" || k === "gpi") ? 1 + 0.35 * beta * Math.sin(now * 2 * Math.PI * 2.2) : 1;
      g.globalAlpha = Math.min(0.95, 0.18 + 0.32 * rel * fl); g.fillStyle = col; g.beginPath(); g.roundRect ? g.roundRect(n[0] - 44, n[1] - 15, 88, 30, 8) : g.rect(n[0] - 44, n[1] - 15, 88, 30); g.fill();
      g.globalAlpha = 1; g.strokeStyle = col; g.lineWidth = 1.4; g.stroke();
      g.textAlign = "center"; g.font = "600 11.5px Commissioner, sans-serif"; g.fillStyle = "#fff"; g.fillText(T_(TX[k]), n[0], n[1] - 2);
      g.font = "11px Commissioner, sans-serif"; g.fillStyle = W0 + ".8)"; g.fillText(k === "snc" ? f(P.DA, 0) + " %" : f(r, 0) + " Hz", n[0], n[1] + 11); g.textAlign = "left";
    }
    if (d.dbs > 0.05) { g.strokeStyle = W0 + ".85)"; g.lineWidth = 1.6; g.setLineDash([3, 3]); g.beginPath(); g.arc(ND.stn[0], ND.stn[1], 24 + 3 * Math.sin(now * 30), 0, 6.3); g.stroke(); g.setLineDash([]);
      g.font = "10.5px Commissioner, sans-serif"; g.fillStyle = W0 + ".8)"; g.fillText("DBS " + f(P.DBS, 0) + " Hz", ND.stn[0] - 40, ND.stn[1] + 34); }
    // --- дясно: ъгъл в лакътя (последните 3 s) ---
    const AX = 418, AY = 32, AW = 206, AH = 150; g.fillStyle = W0 + ".14)"; g.fillRect(398, 14, 1, 272);
    g.font = "600 12px Commissioner, sans-serif"; g.fillStyle = W0 + ".85)"; g.fillText(T_(TX.arm), AX - 4, 18);
    const yv = v => AY + AH - AH * Math.max(0, Math.min(150, v)) / 150;
    g.strokeStyle = W0 + ".22)"; g.lineWidth = 1; g.beginPath(); g.moveTo(AX, AY); g.lineTo(AX, AY + AH); g.lineTo(AX + AW, AY + AH); g.stroke();
    g.font = "10.5px Commissioner, sans-serif"; g.fillStyle = W0 + ".55)"; g.textAlign = "right"; [0, 50, 100, 150].forEach(v => g.fillText(v, AX - 4, yv(v) + 4)); g.textAlign = "left";
    [M.K.thA, M.K.thB].forEach(v => { g.fillStyle = "rgba(116,192,252,.10)"; g.fillRect(AX, yv(v + 5), AW, yv(v - 5) - yv(v + 5)); });
    const H = S.tr || []; const tn = s.t, xs = v => AX + AW * (1 - (tn - v) / 3);
    const line = (k, col, w, dash) => { g.strokeStyle = col; g.lineWidth = w; g.setLineDash(dash || []); g.beginPath(); let st = 0; for (const p of H) { if (tn - p[0] > 3) continue; const x = xs(p[0]), y = yv(p[k]); if (st++) g.lineTo(x, y); else g.moveTo(x, y); } g.stroke(); g.setLineDash([]); };
    line(2, C.ref, 1.6, [4, 3]); line(1, C.arm, 2.4);
    g.font = "10.5px Commissioner, sans-serif"; g.fillStyle = C.ref; g.fillText(T_(TX.plan), AX + 6, AY + 10); g.fillStyle = C.arm; g.fillText(T_(TX.act), AX + 50, AY + 10);
    const kv = [[TX.vig, "× " + f(d.V, 2)], [TX.os, f(s.OS, 1) + "°"], [TX.tr, f(s.TR, 1) + "°"]];
    kv.forEach((r, i) => { const y = 214 + i * 26; g.font = "11.5px Commissioner, sans-serif"; g.fillStyle = W0 + ".6)"; g.fillText(T_(r[0]), AX - 4, y); g.font = "600 14px Commissioner, sans-serif"; g.fillStyle = W0 + ".92)"; g.textAlign = "right"; g.fillText(r[1], 628, y); g.textAlign = "left"; });
    g.font = "12px Commissioner, sans-serif"; g.fillStyle = d.dx ? C.warn : W0 + ".8)"; g.fillText(T_(TX.dx[d.dx]), AX - 4, 292);
  }
  function stats() {
    const s = S.s, d = M.derived(s, S.p);
    const a = [[L("GPi в покой", "GPi at rest"), f(d.GPiR, 0) + " Hz"], [L("GPe в покой", "GPe at rest"), f(d.GPeR, 0) + " Hz"], [L("STN в покой", "STN at rest"), f(d.STNR, 0) + " Hz"], [L("Таламус в покой", "Thalamus at rest"), f(d.ThR, 0) + " Hz"],
      [L("GPi при движение", "GPi during movement"), f(d.GPiM, 0) + " Hz"], [L("Таламус при движение", "Thalamus during movement"), f(d.ThM, 0) + " Hz"], [TX.vig, "× " + f(d.V, 2)],
      [TX.mt, f(s.MT, 2) + " s"], [L("Максимална скорост", "Peak velocity"), f(s.PV, 0) + " °/s"], [TX.os, f(s.OS, 1) + "°"], [TX.tr, f(s.TR, 1) + "°"],
      [L("Бета ритъм в STN", "Beta rhythm in STN"), "× " + f(d.beta, 1)], [L("Ригидност", "Rigidity"), "× " + f(d.rig, 1)], [L("Хиперкинезия", "Hyperkinesia"), f(d.H, 2)],
      [L("Клетки на Пуркиние", "Purkinje cells"), f(s.PC, 0) + " Hz"], [L("Катерещи влакна", "Climbing fibres"), f(s.CF, 1) + " Hz"], [L("Зъбчато ядро", "Dentate nucleus"), f(s.DN, 0) + " Hz"]];
    return a.map(x => [T_(x[0]), x[1]]);
  }
  function note() {
    const s = S.s, P = S.p, d = M.derived(s, P);
    if (P.CB < 50 && d.V < 0.75) return T_(L("Две увреди наведнъж: движението е и бавно (базални ганглии), и неточно (малък мозък).", "Two lesions at once: the movement is both slow (basal ganglia) and inaccurate (cerebellum)."));
    if (d.dx === 2 && P.DA > 120) return T_(L("Дискинезия от L-DOPA: твърде много допамин изключва непрекия път, GPi пада под нормата (" + f(d.GPiR, 0) + " Hz) и таламусът пропуска неволеви движения.", "L-DOPA dyskinesia: too much dopamine switches off the indirect pathway, GPi falls below normal (" + f(d.GPiR, 0) + " Hz) and the thalamus lets involuntary movements through."));
    if (d.dx === 2) return T_(L("Хиперкинезия: без непрекия път GPe се освобождава и задържа STN; GPi пада до " + f(d.GPiR, 0) + " Hz и таламусът е разтормозен. Ръката прави неритмични неволеви движения (хорея).", "Hyperkinesia: without the indirect pathway GPe is released and inhibits the STN; GPi falls to " + f(d.GPiR, 0) + " Hz and the thalamus is disinhibited. The arm makes irregular involuntary movements (chorea)."));
    if (d.dbs > 0.5 && P.DA < 60) return T_(L("DBS заглушава патологичния изход на STN: GPi " + f(d.GPiR, 0) + " Hz вместо ≈ 97, бета ритъмът е × " + f(d.beta, 1) + ". Движението е по-бързо, треморът — по-малък.", "DBS jams the pathological STN output: GPi " + f(d.GPiR, 0) + " Hz instead of ≈ 97, the beta rhythm is × " + f(d.beta, 1) + ". The movement is faster, the tremor smaller."));
    if (d.dx === 1) return T_(L("Хипокинезия: допаминът не стига, непрекият път надделява и GPi задържа таламуса (" + f(d.GPiR, 0) + " Hz). Енергичността е × " + f(d.V, 2) + ": движението е бавно, с ригидност и тремор в покой ≈ 5 Hz, който намалява при движение.", "Hypokinesia: dopamine is insufficient, the indirect pathway prevails and GPi holds the thalamus back (" + f(d.GPiR, 0) + " Hz). Vigour is × " + f(d.V, 2) + ": the movement is slow, with rigidity and a ≈ 5 Hz rest tremor that lessens during movement."));
    if (d.dx === 3) return T_(L("Атаксия: без предсказанието на малкия мозък командата се коригира с " + f(P.delay, 0) + " ms закъснение. Ръката прескача целта с " + f(s.OS, 0) + "° и трепти около нея (дисметрия, интенционен тремор).", "Ataxia: without the cerebellum's prediction the command is corrected with a " + f(P.delay, 0) + " ms delay. The hand overshoots the target by " + f(s.OS, 0) + "° and oscillates around it (dysmetria, intention tremor)."));
    if (P.DA < 70) return T_(L("Компенсация: допаминът е " + f(P.DA, 0) + " %, но оцелелите неврони отделят повече, а рецепторите са по-чувствителни. Симптомите се появяват след загуба на ≈ 70 %.", "Compensation: dopamine is " + f(P.DA, 0) + " %, but the surviving neurons release more and the receptors are more sensitive. Symptoms appear after ≈ 70 % is lost."));
    if (P.CB < 100) return T_(L("Малкият мозък работи частично: ръката прескача целта с " + f(s.OS, 1) + "°. Колкото по-дълго е закъснението, толкова по-голяма е грешката без предсказание.", "The cerebellum works partly: the hand overshoots the target by " + f(s.OS, 1) + "°. The longer the delay, the larger the error without prediction."));
    if (P.delay > 120) return T_(L("Обратната връзка закъснява с " + f(P.delay, 0) + " ms, но малкият мозък предсказва къде е ръката сега — движението остава точно.", "Feedback is delayed by " + f(P.delay, 0) + " ms, but the cerebellum predicts where the arm is now — the movement stays accurate."));
    return T_(L("Норма: при всяко посягане прекият път сваля GPi от 76 на ≈ 58 Hz, таламусът се усилва и кората дава команда. Малкият мозък предсказва движението: ръката стига целта за ≈ 0,35 s без прескачане.", "Normal: with every reach the direct pathway lowers GPi from 76 to ≈ 58 Hz, the thalamus is boosted and the cortex issues the command. The cerebellum predicts the movement: the hand reaches the target in ≈ 0.35 s without overshoot."));
  }
  const tw = h => { const b = h.length ? h[h.length - 1][0] : 0; return [Math.max(0, b - 9), Math.max(9, b)]; };
  const plots = [
    { f: (p, R, h) => { const x = h.map(a => a[0]), tx = tw(h);
      return { xmin: tx[0], xmax: tx[1], ymin: 0, ymax: 150, xlabel: T_(TX.ts), ylabel: T_(TX.deg), series: [{ x, y: h.map(a => a[2]), color: C.ref, width: 1.6 }, { x, y: h.map(a => a[1]), color: C.arm, width: 2.4 }] }; } },
    { f: (p, R, h) => { const x = h.map(a => a[0]), tx = tw(h);
      return { xmin: tx[0], xmax: tx[1], ymin: 0, ymax: 120, xlabel: T_(TX.ts), ylabel: T_(TX.hz), series: [{ x, y: h.map(a => a[3]), color: C.gaba, width: 2.4 }, { x, y: h.map(a => a[4]), color: C.glu, width: 2.4 }, { x, y: h.map(a => a[5]), color: C.warn, width: 1.8 }] }; } }
  ];

  /*GEN:BEGIN*/
const tests=[
 {q:L("Кое е изходното ядро на базалните ганглии към таламуса?","Which nucleus is the output of the basal ganglia to the thalamus?"),
  opts:[L("Путаменът","The putamen"),L("Вътрешният сегмент на бледото кълбо (GPi) и SNr","The internal globus pallidus (GPi) and SNr"),L("Субталамичното ядро","The subthalamic nucleus"),L("Опашатото ядро","The caudate nucleus")],a:1,lvl:"R",stg:2,
  why:[L("Путаменът е входът: приема влакна от кората.","The putamen is the input: it receives fibres from the cortex."),
   L("Вярно: GPi и ретикуларната част на черното вещество задържат таламуса и стволовите центрове с ГАМК.","Correct: GPi and the substantia nigra pars reticulata hold back the thalamus and brainstem centres with GABA."),
   L("STN е част от непрекия път; изпраща глутамат към GPi.","STN belongs to the indirect pathway; it sends glutamate to GPi."),
   L("Опашатото ядро също е вход (стриатум).","The caudate is also an input (striatum).")],
  expl:L("Входът е стриатумът, изходът — GPi/SNr. И двата са задържащи (ГАМК).","The input is the striatum, the output GPi/SNr. Both are inhibitory (GABA).")},
 {q:L("Как прекият път улеснява движението?","How does the direct pathway facilitate movement?"),
  opts:[L("Задържа GPi и така освобождава таламуса","It inhibits GPi and so releases the thalamus"),L("Възбужда STN","It excites STN"),L("Възбужда GPi, а той възбужда таламуса","It excites GPi, which excites the thalamus"),L("Задържа кората","It inhibits the cortex")],a:0,lvl:"U",stg:3,
  why:[L("Вярно: стриатум ⊣ GPi ⊣ таламус — две задържащи връзки дават освобождаване (разтормозване).","Correct: striatum ⊣ GPi ⊣ thalamus — two inhibitory links give release (disinhibition)."),
   L("STN е в непрекия път и спира движението.","STN is in the indirect pathway and stops movement."),
   L("GPi е задържащ; възбуденият GPi потиска таламуса.","GPi is inhibitory; an excited GPi suppresses the thalamus."),
   L("Таламусът и кората се усилват, не се задържат.","The thalamus and cortex are boosted, not inhibited.")],
  expl:L("Двойното задържане действа като включване — затова прекият път е „газта“.","Double inhibition works as a switch-on — that is why the direct pathway is the 'accelerator'.")},
 {q:L("Кой медиатор отделя субталамичното ядро към GPi?","Which transmitter does the subthalamic nucleus release onto GPi?"),
  opts:[L("Допамин","Dopamine"),L("ГАМК","GABA"),L("Глутамат","Glutamate"),L("Ацетилхолин","Acetylcholine")],a:2,lvl:"R",stg:4,
  why:[L("Допамин идва от SNc към стриатума.","Dopamine comes from SNc to the striatum."),
   L("Почти всички ядра на базалните ганглии са ГАМК-ергични, но STN е изключението.","Almost all basal ganglia nuclei are GABAergic, but the STN is the exception."),
   L("Вярно: STN е единственото възбудно ядро в кръга; възбужда GPi и GPe.","Correct: the STN is the only excitatory nucleus in the loop; it excites GPi and GPe."),
   L("Ацетилхолин отделят вставъчните неврони на стриатума.","Acetylcholine is released by striatal interneurons.")],
  expl:L("Затова при свръхактивен STN изходът GPi се засилва и таламусът се потиска.","That is why an overactive STN boosts GPi output and suppresses the thalamus.")},
 {q:L("Какво прави допаминът в стриатума?","What does dopamine do in the striatum?"),
  opts:[L("Възбужда D1 и D2 невроните еднакво","It excites D1 and D2 neurons equally"),L("Възбужда D1 (пряк път) и задържа D2 (непряк път)","It excites D1 (direct pathway) and inhibits D2 (indirect pathway)"),L("Задържа и двата пътя","It inhibits both pathways"),L("Действа само в GPi","It acts only in GPi")],a:1,lvl:"U",stg:5,
  why:[L("Рецепторите имат обратни ефекти: D1 е свързан с Gs, D2 — с Gi.","The receptors have opposite effects: D1 is coupled to Gs, D2 to Gi."),
   L("Вярно: и двата ефекта водят към по-малко GPi и повече таламус — движението се улеснява.","Correct: both effects lead to less GPi and more thalamus — movement is eased."),
   L("Тогава загубата му би засилила движението, а при Паркинсон е обратното.","Then its loss would increase movement, whereas in Parkinson's the opposite happens."),
   L("Нигростриарният път завършва в стриатума.","The nigrostriatal pathway ends in the striatum.")],
  expl:L("Загубата на допамин отслабва газта и натиска спирачката едновременно.","Losing dopamine weakens the accelerator and presses the brake at the same time.")},
 {q:L("Какво показва моделът при болест на Паркинсон (допамин 15 %) за GPi в покой?","What does the model show for resting GPi in Parkinson's disease (dopamine 15 %)?"),
  opts:["≈ 97 Hz","0 Hz","≈ 50 Hz","≈ 76 Hz"],a:0,lvl:"A",stg:5,
  why:[L("Вярно: GPe пада (≈ 52), STN расте (≈ 26) и двата засилват GPi — таламусът е потиснат.","Correct: GPe falls (≈ 52), STN rises (≈ 26) and both drive GPi up — the thalamus is suppressed."),
   L("GPi не мълчи; проблемът е, че е свръхактивен.","GPi is not silent; the problem is that it is overactive."),
   L("Толкова е GPe при Паркинсон, не GPi.","That is GPe in Parkinson's, not GPi."),
   L("Това е нормата.","That is normal.")],
  expl:L("Тези честоти са измерени при маймуни с MPTP паркинсонизъм (Wichmann 1994).","These rates were measured in monkeys with MPTP parkinsonism (Wichmann 1994).")},
 {q:L("Кои са трите основни двигателни признака на болестта на Паркинсон?","What are the three main motor signs of Parkinson's disease?"),
  opts:[L("Хорея, хипотония, деменция","Chorea, hypotonia, dementia"),L("Брадикинезия, ригидност, тремор в покой","Bradykinesia, rigidity, rest tremor"),L("Спастичност, хиперрефлексия, Бабински","Spasticity, hyperreflexia, Babinski sign"),L("Атаксия, дисметрия, интенционен тремор","Ataxia, dysmetria, intention tremor")],a:1,lvl:"R",stg:8,
  why:[L("Хорея е хиперкинезия (Хънтингтън).","Chorea is hyperkinesia (Huntington's)."),
   L("Вярно: бавни и малки движения, „оловна тръба“ при пасивно движение и тремор ≈ 5 Hz, който намалява при движение.","Correct: slow, small movements, 'lead-pipe' resistance to passive movement and a ≈ 5 Hz tremor that diminishes with movement."),
   L("Това е увреда на горния моторен неврон (пирамиден синдром).","That is upper motor neuron damage (pyramidal syndrome)."),
   L("Това са признаци на увреда на малкия мозък.","Those are signs of cerebellar damage.")],
  expl:L("Към тях често се добавя постурална нестабилност.","Postural instability is often added to them.")},
 {q:L("При болест на Хънтингтън първо загиват D2 невроните на непрекия път. Какво става с таламуса?","In Huntington's disease the D2 neurons of the indirect pathway die first. What happens to the thalamus?"),
  opts:[L("Не се променя","It does not change"),L("Потиска се — акинезия","It is suppressed — akinesia"),L("Освобождава се — неволеви движения (хорея)","It is released — involuntary movements (chorea)"),L("Спира да получава вход","It stops receiving input")],a:2,lvl:"A",stg:4,
  why:[L("Изходът на базалните ганглии се променя ясно.","Basal ganglia output changes clearly."),
   L("Това е картината при Паркинсон.","That is the picture in Parkinson's."),
   L("Вярно: GPe се освобождава (≈ 73 Hz), STN и GPi отслабват (≈ 64 Hz), таламусът е разтормозен.","Correct: GPe is released (≈ 73 Hz), STN and GPi weaken (≈ 64 Hz), the thalamus is disinhibited."),
   L("Кортикалният вход остава.","The cortical input remains.")],
  expl:L("Хиперкинезиите (хорея, балистизъм, дискинезия от L-DOPA) са обратната страна на Паркинсон.","Hyperkinesias (chorea, ballism, L-DOPA dyskinesia) are the opposite side of Parkinson's.")},
 {q:L("Защо дълбоката мозъчна стимулация на STN помага при Паркинсон?","Why does deep brain stimulation of the STN help in Parkinson's?"),
  opts:[L("Възбужда малкия мозък","It excites the cerebellum"),L("Унищожава черното вещество","It destroys the substantia nigra"),L("Добавя допамин в стриатума","It adds dopamine to the striatum"),L("Високочестотната стимулация (≈ 130 Hz) „заглушава“ патологичния изход на STN и GPi пада","High-frequency stimulation (≈ 130 Hz) 'jams' the pathological STN output and GPi falls")],a:3,lvl:"U",stg:4,
  why:[L("Стимулира се субталамичното ядро.","It is the subthalamic nucleus that is stimulated."),
   L("Черното вещество вече е загубило невроните си.","The substantia nigra has already lost its neurons."),
   L("DBS не отделя допамин.","DBS releases no dopamine."),
   L("Вярно: GPi пада от ≈ 97 на ≈ 71 Hz, бета ритъмът отслабва, тремор и брадикинезия намаляват; при 90 Hz ефектът е слаб.","Correct: GPi falls from ≈ 97 to ≈ 71 Hz, the beta rhythm weakens, tremor and bradykinesia lessen; at 90 Hz the effect is weak.")],
  expl:L("Ефектът е като при лезия на STN, но е обратим и настройваем.","The effect resembles an STN lesion but is reversible and adjustable.")},
 {q:L("Кое влакно носи сигнала за грешка към клетките на Пуркиние?","Which fibre carries the error signal to Purkinje cells?"),
  opts:[L("Катерещото влакно от долната олива","The climbing fibre from the inferior olive"),L("Паралелните влакна","Parallel fibres"),L("Аксонът на клетката на Пуркиние","The Purkinje cell axon"),L("Мъхестите влакна от моста","Mossy fibres from the pons")],a:0,lvl:"R",stg:7,
  why:[L("Вярно: всяка клетка на Пуркиние има едно катерещо влакно; то дава сложен импулс при неочаквана грешка.","Correct: each Purkinje cell has a single climbing fibre; it produces a complex spike on an unexpected error."),
   L("Паралелните влакна (аксони на гранулните клетки) носят контекста: всяка клетка получава ≈ 200 000.","Parallel fibres (granule cell axons) carry the context: each cell receives ≈ 200,000."),
   L("Аксонът е изходът към дълбоките ядра.","The axon is the output to the deep nuclei."),
   L("Мъхестите влакна стигат до гранулните клетки, не пряко до Пуркиние.","Mossy fibres reach the granule cells, not Purkinje cells directly.")],
  expl:L("Едновременната активност на паралелно и катерещо влакно отслабва синапса — дългосрочна депресия.","Simultaneous parallel and climbing fibre activity weakens the synapse — long-term depression.")},
 {q:L("Какъв е медиаторът на клетките на Пуркиние и къде отиват аксоните им?","What is the transmitter of Purkinje cells and where do their axons go?"),
  opts:[L("Допамин, към стриатума","Dopamine, to the striatum"),L("ГАМК, към дълбоките ядра на малкия мозък","GABA, to the deep cerebellar nuclei"),L("Глутамат, към кората на големия мозък","Glutamate, to the cerebral cortex"),L("Ацетилхолин, към мускулите","Acetylcholine, to the muscles")],a:1,lvl:"R",stg:7,
  why:[L("Допамин идва от черното вещество.","Dopamine comes from the substantia nigra."),
   L("Вярно: клетките на Пуркиние задържат зъбчатото, кълбовидното, запушалковидното и покривното ядро.","Correct: Purkinje cells inhibit the dentate, globose, emboliform and fastigial nuclei."),
   L("Единственият изход от кората на малкия мозък е задържащ.","The only output of the cerebellar cortex is inhibitory."),
   L("Мускулите се инервират от мотоневроните в гръбначния мозък.","Muscles are innervated by spinal motor neurons.")],
  expl:L("Дълбоките ядра получават възбуда от колатерали и я „извайват“ чрез задържането от Пуркиние.","The deep nuclei receive excitation from collaterals and 'sculpt' it with Purkinje inhibition.")},
 {q:L("Пациент с увреда на малкия мозък посяга към носа си. Какво ще видиш?","A patient with a cerebellar lesion reaches for their nose. What will you see?"),
  opts:[L("Бавно, но точно движение","A slow but accurate movement"),L("Неволеви хореични движения","Involuntary choreic movements"),L("Тремор само в покой","Tremor only at rest"),L("Прескачане на целта и трептене около нея, което расте близо до целта","Overshooting the target and oscillating around it, worse near the target")],a:3,lvl:"A",stg:8,
  why:[L("Бавни движения има при Паркинсон.","Slow movements occur in Parkinson's."),
   L("Хореята е от базалните ганглии.","Chorea comes from the basal ganglia."),
   L("Треморът в покой е паркинсонов.","Rest tremor is parkinsonian."),
   L("Вярно: дисметрия и интенционен тремор. Без предсказанието командата се коригира чрез закъсняла обратна връзка и се „люшка“.","Correct: dysmetria and intention tremor. Without prediction the command is corrected by delayed feedback and 'swings'.")],
  expl:L("Моделът: без малкия мозък и при закъснение 100 ms ръката прескача целта с ≈ 15°.","In the model, without the cerebellum and with a 100 ms delay the hand overshoots the target by ≈ 15°.")},
 {q:L("Защо дългото закъснение на обратната връзка (150 ms) не пречи на здрав човек, но е тежко без малкия мозък?","Why does a long feedback delay (150 ms) not trouble a healthy person but is severe without the cerebellum?"),
  opts:[L("Базалните ганглии компенсират закъснението","The basal ganglia compensate for the delay"),L("Малкият мозък предсказва сегашното състояние от копието на командата (предиктор на Смит)","The cerebellum predicts the current state from a copy of the command (Smith predictor)"),L("Закъснението не зависи от малкия мозък","The delay does not depend on the cerebellum"),L("Здравият човек има по-бързи нерви","The healthy person has faster nerves")],a:1,lvl:"U",stg:6,
  why:[L("Базалните ганглии задават енергичността, не времето на обратната връзка.","The basal ganglia set vigour, not feedback timing."),
   L("Вярно: вътрешният модел изчислява къде е ръката сега, без да чака сигнала от мускулните вретена; в модела прескачането е 0° срещу ≈ 35°.","Correct: the internal model computes where the arm is now without waiting for the muscle-spindle signal; in the model the overshoot is 0° versus ≈ 35°."),
   L("Закъснението е същото, но малкият мозък го заобикаля.","The delay is the same, but the cerebellum bypasses it."),
   L("Скоростта на провеждане е еднаква.","Conduction velocity is the same.")],
  expl:L("Затова малкият мозък се нарича „компаратор“ и „предиктор“.","That is why the cerebellum is called a 'comparator' and a 'predictor'.")},
 {q:L("Пациент с Паркинсон получава прекалено висока доза L-DOPA (допамин 200 %). Какво показва моделът?","A Parkinson's patient takes too high a dose of L-DOPA (dopamine 200 %). What does the model show?"),
  opts:[L("Неволеви движения (дискинезия): GPi ≈ 69 Hz, таламусът е освободен","Involuntary movements (dyskinesia): GPi ≈ 69 Hz, the thalamus is released"),L("Без промяна","No change"),L("Атаксия","Ataxia"),L("Още по-бавни движения","Even slower movements")],a:0,lvl:"A",stg:5,
  why:[L("Вярно: твърде много допамин изключва непрекия път; изходът GPi пада под нормата.","Correct: too much dopamine switches off the indirect pathway; GPi output falls below normal."),
   L("Изходът на базалните ганглии се променя.","Basal ganglia output does change."),
   L("Атаксията е от малкия мозък.","Ataxia comes from the cerebellum."),
   L("Допаминът ускорява, не забавя.","Dopamine speeds up, it does not slow down.")],
  expl:L("Терапевтичният прозорец на L-DOPA се стеснява с годините — затова се добавя DBS.","The therapeutic window of L-DOPA narrows over the years — that is why DBS is added.")},
 {q:L("По кой път слиза командата от моторната кора към гръбначния мозък?","By which route does the command from the motor cortex descend to the spinal cord?"),
  opts:[L("През малкия мозък","Through the cerebellum"),L("През базалните ганглии","Through the basal ganglia"),L("През вътрешната капсула, мозъчното стъбло и пирамидите","Through the internal capsule, brainstem and pyramids"),L("През таламуса","Through the thalamus")],a:2,lvl:"R",stg:1,
  why:[L("Малкият мозък получава копие, но не е в пряката верига.","The cerebellum receives a copy but is not in the direct chain."),
   L("Базалните ганглии са в страничен кръг: кора → стриатум → GPi → таламус → кора.","The basal ganglia lie in a side loop: cortex → striatum → GPi → thalamus → cortex."),
   L("Вярно: кортикоспиналният (пирамиден) път; ≈ 80 % се кръстосват в долната част на продълговатия мозък.","Correct: the corticospinal (pyramidal) tract; ≈ 80 % cross in the lower medulla."),
   L("Таламусът изпраща към кората, не към гръбначния мозък.","The thalamus projects to the cortex, not to the spinal cord.")],
  expl:L("Базалните ганглии и малкият мозък не стигат пряко до гръбначния мозък — те променят командата на кората.","The basal ganglia and cerebellum do not reach the spinal cord directly — they modify the cortical command.")},
];
const EXP=[
 {q:L("Избери „Здрав човек“ и свали допамина на 30 %. Какво става с GPi в покой и с движението?","Choose 'Healthy adult' and lower dopamine to 30 %. What happens to resting GPi and to the movement?"),
  opts:[L("GPi ≈ 76, нормално движение","GPi ≈ 76, normal movement"),L("GPi ≈ 90 Hz, движението е по-бавно","GPi ≈ 90 Hz, the movement is slower"),L("GPi ≈ 40 Hz, хорея","GPi ≈ 40 Hz, chorea")],a:1,set:{"pre": "norm", "sl": {"DA": 30}},
  expl:L("Под ≈ 30 % компенсацията не стига: непрекият път се засилва, прекият отслабва, GPi расте и таламусът се потиска. При 50 % моделът още няма симптоми.","Below ≈ 30 % compensation is no longer enough: the indirect pathway strengthens, the direct one weakens, GPi rises and the thalamus is suppressed. At 50 % the model still has no symptoms.")},
 {q:L("Избери „Болест на Паркинсон“ и пусни DBS на 130 Hz. Какво става с GPi и с тремора?","Choose 'Parkinson's disease' and turn DBS on at 130 Hz. What happens to GPi and to the tremor?"),
  opts:[L("Без промяна","No change"),L("GPi пада до ≈ 71 Hz, треморът е ≈ 1°","GPi falls to ≈ 71 Hz, tremor is ≈ 1°"),L("GPi расте над 110 Hz","GPi rises above 110 Hz")],a:1,set:{"pre": "pd", "sl": {"DBS": 130}},
  expl:L("Стимулацията заглушава патологичния изход на STN: GPi се връща към нормата, бета ритъмът отслабва, движението се ускорява. Опитай и 90 Hz — ефектът е слаб.","Stimulation jams the pathological STN output: GPi returns towards normal, the beta rhythm weakens, the movement speeds up. Try 90 Hz as well — the effect is weak.")},
 {q:L("„Болест на Паркинсон“, вдигни допамина на 60 % (L-DOPA). Как се променя енергичността?","'Parkinson's disease', raise dopamine to 60 % (L-DOPA). How does vigour change?"),
  opts:[L("Остава ≈ 0,55","It stays ≈ 0.55"),L("Расте до ≈ 0,9","It rises to ≈ 0.9"),L("Пада до 0","It falls to 0")],a:1,set:{"pre": "pd", "sl": {"DA": 60}},
  expl:L("Прекурсорът L-DOPA се превръща в допамин в оцелелите терминали. Треморът изчезва, движението се ускорява. При 200 % се появява дискинезия.","The precursor L-DOPA is converted to dopamine in the surviving terminals. The tremor disappears and the movement speeds up. At 200 % dyskinesia appears.")},
 {q:L("Избери „Болест на Хънтингтън“. Какво става с GPi и с ръката?","Choose 'Huntington's disease'. What happens to GPi and to the arm?"),
  opts:[L("GPi ≈ 64 Hz, неволеви движения","GPi ≈ 64 Hz, involuntary movements"),L("GPi ≈ 97 Hz, тремор в покой","GPi ≈ 97 Hz, rest tremor"),L("GPi ≈ 76 Hz, нищо","GPi ≈ 76 Hz, nothing")],a:0,set:{"pre": "hd"},
  expl:L("Без непрекия път GPe се освобождава, STN и GPi отслабват, таламусът е разтормозен. Ръката прави неритмични неволеви движения — хорея.","Without the indirect pathway GPe is released, STN and GPi weaken and the thalamus is disinhibited. The arm makes irregular involuntary movements — chorea.")},
 {q:L("Избери „Увреда на малкия мозък“ и сменяй закъснението: 60, 100, 150 ms. Как се мени прескачането на целта?","Choose 'Cerebellar lesion' and vary the delay: 60, 100, 150 ms. How does the overshoot change?"),
  opts:[L("Не зависи от закъснението","It does not depend on the delay"),L("Расте: ≈ 4°, ≈ 15°, ≈ 35°","It grows: ≈ 4°, ≈ 15°, ≈ 35°"),L("Намалява","It decreases")],a:1,set:{"pre": "cbl", "sl": {"delay": 150}},
  expl:L("Без предсказанието командата се коригира само от закъсняла обратна връзка. Колкото по-голямо е закъснението, толкова повече ръката „изпреварва“ сигнала и се люшка. Със здрав малък мозък прескачане няма дори при 150 ms.","Without prediction the command is corrected only by delayed feedback. The longer the delay, the more the arm 'gets ahead' of the signal and swings. With a healthy cerebellum there is no overshoot even at 150 ms.")},
];
const gl=[
 {t:L("Базални ганглии","Basal ganglia"),re:"базалн[а-я]* ганглии",d:L("Подкорови ядра (стриатум, бледо кълбо, STN, черно вещество), които в кръг кора → базални ганглии → таламус → кора избират и задават енергичността на движенията.","Subcortical nuclei (striatum, globus pallidus, STN, substantia nigra) that, in a cortex → basal ganglia → thalamus → cortex loop, select movements and set their vigour.")},
 {t:L("Стриатум","Striatum"),re:"стриатум[а-я]*",d:L("Опашатото ядро и путаменът: входът на базалните ганглии. 95 % от невроните му са средни шипести ГАМК неврони с D1 или D2 рецептори.","The caudate and putamen: the input of the basal ganglia. 95 % of its neurons are medium spiny GABA neurons with D1 or D2 receptors.")},
 {t:L("Бледо кълбо","Globus pallidus"),re:"бледо[а-я]* кълбо|GPi|GPe",d:L("Външен (GPe) и вътрешен (GPi) сегмент. GPi е изходът към таламуса; и двата са ГАМК-ергични и тонично активни (60–80 Hz).","External (GPe) and internal (GPi) segments. GPi is the output to the thalamus; both are GABAergic and tonically active (60–80 Hz).")},
 {t:L("Субталамично ядро","Subthalamic nucleus"),re:"субталамичн[а-я]* ядро|STN",d:L("Малко глутаматергично ядро под таламуса; възбужда GPi. При Паркинсон е свръхактивно и бие в бета ритъм — мишена на DBS.","A small glutamatergic nucleus below the thalamus; it excites GPi. In Parkinson's it is overactive and fires in a beta rhythm — the DBS target.")},
 {t:L("Черно вещество","Substantia nigra"),re:"черно[а-я]* веществ[а-я]*|SNc|SNr",d:L("Ядро в средния мозък. Компактната част (SNc) с невромеланин отделя допамин в стриатума; ретикуларната (SNr) е изход като GPi.","A midbrain nucleus. The pars compacta (SNc), pigmented with neuromelanin, releases dopamine in the striatum; the pars reticulata (SNr) is an output like GPi.")},
 {t:L("Пряк път","Direct pathway"),re:"пряк[а-я]* път",d:L("Стриатум (D1) ⊣ GPi ⊣ таламус: двойно задържане, което освобождава таламуса и разрешава движението.","Striatum (D1) ⊣ GPi ⊣ thalamus: a double inhibition that releases the thalamus and permits movement.")},
 {t:L("Непряк път","Indirect pathway"),re:"непряк[а-я]* път",d:L("Стриатум (D2) ⊣ GPe ⊣ STN → GPi ⊣ таламус: засилва изхода и спира движението.","Striatum (D2) ⊣ GPe ⊣ STN → GPi ⊣ thalamus: it strengthens the output and stops movement.")},
 {t:L("Брадикинезия","Bradykinesia"),re:"брадикинези[а-я]*",d:L("Бавни и малки движения с трудно започване; основен признак на Паркинсон. Отразява ниската енергичност, която задават базалните ганглии.","Slow, small movements that are hard to initiate; a cardinal sign of Parkinson's. It reflects the low vigour set by the basal ganglia.")},
 {t:L("Хорея","Chorea"),re:"хоре[а-я]*",d:L("Неволеви, неритмични, бързи движения, които „прескачат“ между частите на тялото; при Хънтингтън и при предозиране на L-DOPA.","Involuntary, irregular, rapid movements that flit between body parts; in Huntington's and with L-DOPA overdose.")},
 {t:L("Дълбока мозъчна стимулация","Deep brain stimulation"),re:"дълбок[а-я]* мозъчн[а-я]* стимулаци[а-я]*|DBS",d:L("Вграден електрод (обикновено в STN или GPi), който стимулира с 130–185 Hz; намалява патологичния изход на базалните ганглии.","An implanted electrode (usually in STN or GPi) stimulating at 130–185 Hz; it reduces the pathological output of the basal ganglia.")},
 {t:L("Клетка на Пуркиние","Purkinje cell"),re:"Пуркиние",d:L("Голям ГАМК неврон в кората на малкия мозък с плоско дендритно дърво; единственият ѝ изход задържа дълбоките ядра.","A large GABA neuron of the cerebellar cortex with a flat dendritic tree; its sole output inhibits the deep nuclei.")},
 {t:L("Катерещи влакна","Climbing fibres"),re:"катерещ[а-я]* влакн[а-я]*",d:L("Аксони от долната олива; всяко обвива една клетка на Пуркиние и предизвиква сложен импулс. Носят сигнала за грешка.","Axons from the inferior olive; each wraps one Purkinje cell and evokes a complex spike. They carry the error signal.")},
 {t:L("Мъхести влакна","Mossy fibres"),re:"мъхест[а-я]* влакн[а-я]*",d:L("Вход от моста, гръбначния мозък и вестибуларните ядра към гранулните клетки; носят копие на командата и сетивния контекст.","Input from the pons, spinal cord and vestibular nuclei to the granule cells; they carry a copy of the command and the sensory context.")},
 {t:L("Дисметрия","Dysmetria"),re:"дисметри[а-я]*",d:L("Неточно спиране на движението: прескачане (хиперметрия) или недостигане на целта; признак на увреда на малкия мозък.","Inaccurate stopping of a movement: overshooting (hypermetria) or undershooting the target; a sign of cerebellar damage.")},
 {t:L("Интенционен тремор","Intention tremor"),re:"интенционен[а-я]* тремор",d:L("Трептене, което се появява при целенасочено движение и расте близо до целта; при увреда на малкия мозък. В покой липсва.","An oscillation that appears during goal-directed movement and grows near the target; seen in cerebellar damage. Absent at rest.")},
 {t:L("Пирамиден път","Pyramidal tract"),re:"пирамиден[а-я]* път|кортикоспинал[а-я]*",d:L("Аксоните на моторната кора, които слизат през вътрешната капсула и пирамидите на продълговатия мозък до гръбначния мозък; ≈ 80 % се кръстосват.","Axons of the motor cortex that descend through the internal capsule and the medullary pyramids to the spinal cord; ≈ 80 % cross over.")},
];
/*GEN:END*/

  function view(main) {
    S.p = M.params0(); S.s = M.init(S.p); S.t = 0; S.tr = [];
    const dot = (c, t) => `<span><i style="background:${c}"></i>${T_(t)}</span>`;
    const cfg = {
      key: ID, h2: L("Двигателен контрол: базални ганглии и малък мозък", "Motor control: basal ganglia and cerebellum"),
      lead: L("Ръката посяга между две цели. Мести допамина, невроните на непрекия път, стимулацията на STN, функцията на малкия мозък и закъснението на обратната връзка и виж как се менят честотите в кръга и самото движение.", "The arm reaches between two targets. Move dopamine, the indirect-pathway neurons, STN stimulation, cerebellar function and the feedback delay and see how the rates in the loop and the movement itself change."),
      ch: 300, cw: 640, speed: 1, dtmax: 0.05, sl: SL.map(o => Object.assign({}, o, { unit: T_(o.unit) })), pre: PRE, exp: EXP, plots, recdt: 0.02, hmax: 500,
      init: p => { S.p = full(p); S.s = M.init(S.p); S.t = 0; S.tr = []; return S.s; },
      step(s, p, dt) { S.p = full(p); if (!(dt > 0)) return; S.s = M.step(S.s, S.p, dt); S.t = S.s.t;
        S.tr.push([S.s.t, S.s.th, S.s.ref]); while (S.tr.length && S.s.t - S.tr[0][0] > 3.2) S.tr.shift(); },
      rec: () => [S.s.t, S.s.th, S.s.ref, S.s.GPi, S.s.Th, S.s.STN],
      calc: () => null, stats: () => stats(), note: () => note(), draw,
      legend: dot(C.arm, TX.act) + dot(C.ref, TX.plan) + dot(C.gaba, L("GPi · ГАМК", "GPi · GABA")) + dot(C.glu, L("таламус · глутамат", "thalamus · glutamate")) + dot(C.warn, "STN") + dot(C.da, TX.da)
    };
    mkSim(main, cfg);
    const card = main.querySelector(".card");
    if (!(window.SEC3D && SEC3D[ID]) || !card) return;
    const box = document.createElement("div");
    box.innerHTML = typeof wrap3D === "function" ? wrap3D("w3" + ID, innerWidth <= 700 ? Math.min(460, Math.round(innerHeight * 0.62)) : 460) : `<div id="w3${ID}" style="height:460px"></div>`;
    const w3 = box.firstElementChild; card.parentNode.insertBefore(w3, card);
    const get = () => Object.assign({}, S.s, M.derived(S.s, S.p), { p: S.p, net: M.net });
    try { const stop = SEC3D[ID].mount(w3, get); if (typeof stop === "function") (window.__cleanups = window.__cleanups || []).push(stop); } catch (e) { console.error(e); }
  }

  // ---------- ТЕОРИЯ: цел → норма → механизъм → регулация → клиника → запомни ----------
  const li = a => "<ul>" + a.map(x => `<li>${x}</li>`).join("") + "</ul>";
  const book = {
    title: L("Двигателен контрол: базални ганглии и малък мозък", "Motor control: basal ganglia and cerebellum"),
    lead: L("Моторната кора дава командата, но не решава сама кога, колко енергично и колко точно да се движим. Базалните ганглии избират и „пускат“ движението, а малкият мозък го сравнява с плана и го коригира, преди обратната връзка да е пристигнала.", "The motor cortex issues the command, but it does not decide alone when, how vigorously and how accurately we move. The basal ganglia select and 'release' the movement, while the cerebellum compares it with the plan and corrects it before feedback has arrived."),
    adv: L("Guyton & Hall, 14 изд., гл. 56 и 57; Albin 1989; DeLong 1990; Wichmann 1994", "Guyton & Hall, 14th ed., ch. 56 and 57; Albin 1989; DeLong 1990; Wichmann 1994"),
    secs: [
      { h: L("Цел", "Goal"), html: "<p>" + L("Да обясниш прекия и непрекия път на базалните ганглии и ролята на допамина, защо болестите на Паркинсон и Хънтингтън са противоположни, как действа дълбоката мозъчна стимулация и как малкият мозък прави движенията точни.", "To explain the direct and indirect pathways of the basal ganglia and the role of dopamine, why Parkinson's and Huntington's diseases are opposites, how deep brain stimulation works and how the cerebellum makes movements accurate.") + "</p>" },
      { h: L("Норма", "Normal values"), html: li([
        L("Тонична активност в покой: GPe ≈ 65, STN ≈ 20, GPi ≈ 76 импулса/s; средните шипести неврони на стриатума почти мълчат (≈ 1 Hz).", "Tonic activity at rest: GPe ≈ 65, STN ≈ 20, GPi ≈ 76 spikes/s; the medium spiny neurons of the striatum are almost silent (≈ 1 Hz)."),
        L("Посягане в лакътя на 70° трае ≈ 0,4 s, с максимална скорост ≈ 300 °/s и камбанообразен профил на скоростта.", "A 70° elbow reach lasts ≈ 0.4 s, with a peak velocity of ≈ 300 °/s and a bell-shaped velocity profile."),
        L("Клетки на Пуркиние: прости импулси 50–100 Hz, сложни импулси ≈ 1 Hz. Всяка клетка получава ≈ 200 000 паралелни влакна и едно катерещо влакно.", "Purkinje cells: simple spikes 50–100 Hz, complex spikes ≈ 1 Hz. Each cell receives ≈ 200,000 parallel fibres and one climbing fibre."),
        L("Закъснение на обратната връзка: дълъг рефлексен път ≈ 50–100 ms, зрителна корекция ≈ 150–200 ms.", "Feedback delay: long-latency reflex path ≈ 50–100 ms, visual correction ≈ 150–200 ms."),
        L("Пирамидният път съдържа ≈ 1 милион аксона на всяка страна; ≈ 80 % се кръстосват в долната част на продълговатия мозък.", "The pyramidal tract contains ≈ 1 million axons on each side; ≈ 80 % cross in the lower medulla.")]) },
      { h: L("Механизъм", "Mechanism"), html: li([
        L("<b>Кръгът.</b> Кора → стриатум (опашато ядро и путамен) → бледо кълбо → таламус (VA/VL) → кора. Изходът GPi/SNr е ГАМК-ергичен и тонично задържа таламуса: в покой движението е „заключено“.", "<b>The loop.</b> Cortex → striatum (caudate and putamen) → globus pallidus → thalamus (VA/VL) → cortex. The GPi/SNr output is GABAergic and tonically inhibits the thalamus: at rest movement is 'locked'."),
        L("<b>Пряк път</b> (D1): стриатум ⊣ GPi ⊣ таламус. Двойното задържане освобождава таламуса — „газ“ за избраното движение.", "<b>Direct pathway</b> (D1): striatum ⊣ GPi ⊣ thalamus. The double inhibition releases the thalamus — the 'accelerator' for the chosen movement."),
        L("<b>Непряк път</b> (D2): стриатум ⊣ GPe ⊣ STN → GPi. Засилва изхода и спира конкуриращите движения — „спирачка“. <b>Хипердиректният път</b> кора → STN спира бързо движение, което вече е тръгнало.", "<b>Indirect pathway</b> (D2): striatum ⊣ GPe ⊣ STN → GPi. It strengthens the output and stops competing movements — the 'brake'. The <b>hyperdirect pathway</b> cortex → STN rapidly stops a movement already under way."),
        L("<b>Допамин</b> от SNc: чрез D1 (Gs) засилва прекия, чрез D2 (Gi) отслабва непрекия път. Резултатът е по-малко GPi и повече движение; допаминът носи и сигнал за награда, който учи кои движения си струват.", "<b>Dopamine</b> from SNc: through D1 (Gs) it strengthens the direct pathway, through D2 (Gi) it weakens the indirect one. The result is less GPi and more movement; dopamine also carries a reward signal that teaches which movements are worth it."),
        L("<b>Малкият мозък.</b> Мъхестите влакна носят копие на командата и сетивния контекст към гранулните клетки; паралелните им влакна стигат до клетките на Пуркиние. Катерещото влакно от долната олива дава сигнал за грешка. Изходът (ГАМК от Пуркиние) извайва активността на дълбоките ядра, които през таламуса коригират кората.", "<b>The cerebellum.</b> Mossy fibres bring a copy of the command and the sensory context to the granule cells; their parallel fibres reach the Purkinje cells. The climbing fibre from the inferior olive gives an error signal. The output (GABA from Purkinje cells) sculpts the activity of the deep nuclei, which correct the cortex via the thalamus."),
        L("<b>Предсказание.</b> Обратната връзка от мускулите закъснява с 50–150 ms. Малкият мозък съдържа вътрешен модел на тялото: от копието на командата изчислява къде е крайникът сега и спира движението навреме (функция на „демпфер“).", "<b>Prediction.</b> Feedback from the muscles is delayed by 50–150 ms. The cerebellum holds an internal model of the body: from the copy of the command it computes where the limb is now and stops the movement in time (a 'damping' function).")]) },
      { h: L("Регулация", "Regulation"), html: li([
        L("Енергичността на движението (скорост и амплитуда) се задава от изхода на базалните ганглии; изборът кое движение да тръгне — от фокусираното разтормозване на един канал при задържане на съседните.", "The vigour of movement (speed and amplitude) is set by the basal ganglia output; the choice of which movement starts comes from focused disinhibition of one channel while neighbouring ones stay inhibited."),
        L("Ученето в малкия мозък: едновременната активност на паралелно и катерещо влакно отслабва синапса (дългосрочна депресия); така грешката постепенно изчезва при повтаряне.", "Learning in the cerebellum: simultaneous parallel and climbing fibre activity weakens the synapse (long-term depression); this is how the error gradually disappears with practice."),
        L("Вестибулоцеребелумът пази равновесието и движенията на очите, спиноцеребелумът — тонуса и походката, цереброцеребелумът (латералните полукълба и зъбчатото ядро) — планирането и времето на сложните движения.", "The vestibulocerebellum keeps balance and eye movements, the spinocerebellum muscle tone and gait, the cerebrocerebellum (lateral hemispheres and dentate nucleus) the planning and timing of complex movements.")]) },
      { h: L("Клиника", "Clinical"), html: li([
        L("<b>Паркинсон:</b> загуба на допаминовите неврони на SNc. Брадикинезия, ригидност („оловна тръба“, „зъбчато колело“), тремор в покой 4–6 Hz, постурална нестабилност, маскообразно лице. Симптомите се появяват след загуба на ≈ 70–80 % от допамина в путамена.", "<b>Parkinson's:</b> loss of the dopaminergic neurons of SNc. Bradykinesia, rigidity ('lead pipe', 'cogwheel'), a 4–6 Hz rest tremor, postural instability, a mask-like face. Symptoms appear after ≈ 70–80 % of putaminal dopamine is lost."),
        L("<b>Лечение:</b> L-DOPA (с инхибитор на декарбоксилазата), агонисти на D2, инхибитори на МАО-B. С годините терапевтичният прозорец се стеснява и се появяват дискинезии — тогава се прилага дълбока мозъчна стимулация на STN или GPi (130–185 Hz).", "<b>Treatment:</b> L-DOPA (with a decarboxylase inhibitor), D2 agonists, MAO-B inhibitors. Over the years the therapeutic window narrows and dyskinesias appear — then deep brain stimulation of the STN or GPi (130–185 Hz) is used."),
        L("<b>Хънтингтън:</b> автозомно-доминантна болест (CAG повтор в гена на хънтингтина). Първо загиват D2 невроните на непрекия път: хорея, после деменция.", "<b>Huntington's:</b> an autosomal dominant disease (CAG repeat in the huntingtin gene). The D2 neurons of the indirect pathway die first: chorea, then dementia."),
        L("<b>Хемибализъм:</b> инсулт в субталамичното ядро — резки, мятащи движения на половината тяло.", "<b>Hemiballismus:</b> a stroke in the subthalamic nucleus — violent flinging movements of one half of the body."),
        L("<b>Малкомозъчен синдром:</b> атаксия, дисметрия (проба пръст–нос), интенционен тремор, дисдиадохокинезия, скандирана реч, нистагъм, хипотония. Увредата е на същата страна като симптомите.", "<b>Cerebellar syndrome:</b> ataxia, dysmetria (finger–nose test), intention tremor, dysdiadochokinesia, scanning speech, nystagmus, hypotonia. The lesion is on the same side as the symptoms.")]) }
    ],
    key: [
      L("Изходът GPi/SNr задържа таламуса. Прекият път (D1) го задържа — движение; непрекият (D2, през GPe и STN) го засилва — спиране.", "The GPi/SNr output inhibits the thalamus. The direct pathway (D1) inhibits it — movement; the indirect one (D2, via GPe and STN) strengthens it — stopping."),
      L("Допаминът възбужда D1 и задържа D2 — и двете улесняват движението.", "Dopamine excites D1 and inhibits D2 — both ease movement."),
      L("Паркинсон = малко допамин, GPi ↑ (брадикинезия, ригидност, тремор в покой). Хънтингтън = загуба на D2 невроните, GPi ↓ (хорея).", "Parkinson's = little dopamine, GPi ↑ (bradykinesia, rigidity, rest tremor). Huntington's = loss of D2 neurons, GPi ↓ (chorea)."),
      L("STN е единственото възбудно ядро в кръга; DBS на STN с 130 Hz сваля патологичния изход.", "The STN is the only excitatory nucleus in the loop; DBS of the STN at 130 Hz lowers the pathological output."),
      L("Малкият мозък предсказва и коригира: без него — дисметрия и интенционен тремор, на същата страна.", "The cerebellum predicts and corrects: without it — dysmetria and intention tremor, on the same side.")
    ]
  };
  L("Двигателен контрол: базални ганглии и малък мозък — PhysioNova", "Motor control: basal ganglia and cerebellum — PhysioNova");
  if (typeof zSection === "function") zSection(ID, { sec: "XII", after: "cbf", t: L("Двигателен контрол: базални ганглии и малък мозък", "Motor control: basal ganglia and cerebellum") });
  zRegister(ID, { name: L("Двигателен контрол", "Motor control"), view, book, tests, exp: EXP, gl, en: EN });
})();
