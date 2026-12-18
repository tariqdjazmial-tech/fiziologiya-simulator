/* ===== cbf: Мозъчен кръвоток и вътречерепно налягане (нова тема) =====
   Спецификация: design/topics/cbf/spec.json. Източници: Guyton & Hall гл. 62 и 18; Marmarou 1978 (крива налягане–обем); Ursino & Lodi 1997; Lassen 1959.
   Модел: едно отделение (Monro–Kellie): ликвор, лезия, артериален и венозен кръвен обем; ауторегулация с граници; рефлекс на Cushing.
   Време в минути. Моделът е копие на model-ref.js. */
(function () {
  "use strict";
  const ID = "cbf";
  // ---------- МОДЕЛ (чист JS; тест: node design/tools/spec-test.mjs cbf) ----------
  const K = {
    P0: 10,                       // mmHg: нормално ВЧН (легнал човек)
    PVI: 25,                      // mL: обем, който вдига ВЧН десет пъти (Marmarou)
    If: 0.35,                     // mL/min: образуване на ликвор (≈ 500 mL/ден)
    Rn: 8,                        // mmHg·min/mL: нормално съпротивление за оттичане
    Pss: 7.2,                     // mmHg: налягане в горния сагитален синус (P0 − If·Rn)
    Vcsf0: 150, Vcmin: 80,        // mL: ликвор в норма и остатъкът, който не може да се измести
    Va0: 25, Vv0: 70, Vvmin: 45,  // mL: артериален (реактивен) и венозен кръвен обем; венозният се притиска до Vvmin
    CPPn: 83, CBFn: 50,           // норма: 93 − 10 mmHg; 50 mL/(100 g·min)
    gmin: 0.55, gmax: 1.75,       // граници на проводимостта на съдовете (спрямо нормата): максимално свиване и разширение
    gpas: 1.15,                   // проводимост при отпаднала ауторегулация (съдова парализа)
    tg: 0.25,                     // min: бързина на ауторегулацията (≈ 15 s)
    rate: 1, evac: 20,            // mL/min: нарастване на лезията и евакуация
    Gc: 3, tc: 0.5, cmax: 70,     // рефлекс на Cushing: усилване, време, таван на покачването (mmHg)
    hb: 15, P50: 26.8, nH: 2.7,   // кислород
    CMR: 3.3, Emax: 0.8           // mL O₂/(100 g·min): мозъчна консумация; максимална екстракция
  };
  const cl = (x, a, b) => Math.min(b, Math.max(a, x));
  const fCO2 = c => cl(1 + 0.03 * (c - 40), 0.45, 2.2);                           // ≈ 3 % на 1 mmHg (20–80 mmHg)
  const fO2 = o => 1 + Math.pow(Math.max(0, 50 - o) / 20, 1.3);                   // хипоксията разширява под ≈ 50 mmHg
  const sat = o => 1 / (1 + Math.pow(K.P50 / Math.max(1, o), K.nH));
  const Vv = icp => (icp >= K.P0 ? K.Vvmin + (K.Vv0 - K.Vvmin) * Math.exp(-(icp - K.P0) / 15) : K.Vv0 + 0.4 * (K.P0 - icp));
  // ВЧН от обемите (Monro–Kellie): P = P0·10^(ΔV/PVI). Кръвният обем сам зависи от ВЧН (вените се притискат), затова се решава с бисекция.
  function icpOf(s, p) {
    const map = p.MAP + s.dMAP, base = (s.Vcsf - K.Vcsf0) + s.Vmass - K.Va0 - K.Vv0;
    const f = x => K.P0 * Math.pow(10, (base + Vv(x) + K.Va0 * Math.sqrt(s.g) * cl((map - x) / 20, 0, 1)) / K.PVI) - x;
    let lo = 0, hi = 400; for (let i = 0; i < 40; i++) { const m = (lo + hi) / 2; if (f(m) > 0) lo = m; else hi = m; }
    return (lo + hi) / 2;
  }
  const M = {
    K,
    params0: () => ({ MAP: 93, PaCO2: 40, PaO2: 95, Vm: 0, Rout: 8, auto: 1 }),
    // eq: 1 → пресетът започва в установено състояние (лезията вече е с обем Vm, ликворът се е преразпределил)
    init(p) { p = p || M.params0(); const s = { Vcsf: K.Vcsf0, Vmass: 0, g: 1, dMAP: 0, t: 0 };
      if (p.eq) { s.Vmass = p.Vm; s.Vcsf = Math.max(K.Vcmin, K.Vcsf0 - p.Vm); M.step(s, p, 240); s.t = 0; }
      return s; },
    step(s, p, dt) {
      const n = Math.max(1, Math.ceil(dt / 0.01)), h = dt / n;
      for (let i = 0; i < n; i++) {
        const icp = icpOf(s, p), cpp = Math.max(0, p.MAP + s.dMAP - icp);
        const dv = p.Vm - s.Vmass; s.Vmass += cl(dv, -K.evac * h, K.rate * h);
        const out = Math.max(0, icp - K.Pss) / p.Rout; let dc = K.If - out;
        if (s.Vcsf <= K.Vcmin && dc < 0) dc = 0;                                  // няма повече ликвор за изместване
        s.Vcsf = Math.max(K.Vcmin, s.Vcsf + dc * h);
        const gt = p.auto ? cl(fCO2(p.PaCO2) * fO2(p.PaO2) * K.CPPn / Math.max(1, cpp), K.gmin, K.gmax) : K.gpas;
        s.g += (gt - s.g) * (1 - Math.exp(-h / K.tg));
        const ct = Math.min(K.cmax, K.Gc * Math.max(0, 50 - cpp) * cl((icp - 15) / 15, 0, 1));                  // исхемия на ствола при високо ВЧН
        s.dMAP += (ct - s.dMAP) * (1 - Math.exp(-h / K.tc));
        s.t += h;
      }
      return s;
    },
    derived(s, p) {
      const ICP = icpOf(s, p), MAPa = p.MAP + s.dMAP, CPP = Math.max(0, MAPa - ICP);
      const fc = fCO2(p.PaCO2), fo = fO2(p.PaO2);
      const brk = 0.012 * Math.max(0, CPP - 160);                                 // пробив: налягането разтяга съдовете насила
      const CBF = K.CBFn * (s.g + brk) * CPP / K.CPPn;
      const Va = K.Va0 * Math.sqrt(s.g) * cl(CPP / 20, 0, 1), Vven = Vv(ICP);
      const SaO2 = sat(p.PaO2), CaO2 = 1.34 * K.hb * SaO2 + 0.003 * p.PaO2, DO2 = CBF * CaO2 / 100;
      const CMRO2 = Math.min(K.CMR, K.Emax * DO2), OEF = DO2 > 0 ? CMRO2 / DO2 : K.Emax;
      const C = K.PVI / (Math.LN10 * ICP), qa = s.Vcsf <= K.Vcmin + 1e-6 ? Math.min(K.If, Math.max(0, ICP - K.Pss) / p.Rout) : Math.max(0, ICP - K.Pss) / p.Rout;
      const st = CPP < 15 ? 4 : ICP > 40 ? 3 : ICP > 20 ? 2 : s.Vmass > 5 || p.Rout > 12 ? 1 : 0;
      const isch = CBF < 10 ? 3 : CBF < 20 ? 2 : CBF < 35 ? 1 : 0;
      return {
        ICP, MAPa, CPP, CBF, r: Math.pow(s.g + brk, 0.25), CVR: CBF > 0.5 ? CPP / CBF : 99,
        Vblood: Va + Vven, Va, Vven, dV: (s.Vcsf - K.Vcsf0) + s.Vmass + Va + Vven - K.Va0 - K.Vv0,
        C, amp: 1 / C, qf: K.If, qa, vent: s.Vcsf / K.Vcsf0, vfill: (s.Vcsf - K.Vcmin) / (K.Vcsf0 - K.Vcmin), shift: cl(0.11 * s.Vmass, 0, 16),
        SaO2: 100 * SaO2, CaO2, DO2, CMRO2, OEF: 100 * OEF, SjvO2: 100 * SaO2 * (1 - OEF),
        HR: cl(72 + 0.8 * Math.max(0, 93 - p.MAP) - 0.5 * s.dMAP, 36, 150),
        fCO2: fc, fO2: fo, lla: ICP + K.CPPn * fc * fo / K.gmax, ula: ICP + K.CPPn * fc * fo / K.gmin,
        st, isch, cush: s.dMAP > 5 ? 1 : 0
      };
    }
  };
  (typeof window !== "undefined" ? window : globalThis).__M = Object.assign((typeof window !== "undefined" ? window : globalThis).__M || {}, { [ID]: M });
  if (typeof zRegister !== "function") return;                           // в Node спираме тук
  const T_ = x => (window.T ? window.T(x) : x), EN = (window.__EN = window.__EN || {}), L = (bg, en) => { if (en) EN[bg] = en; return bg; };
  const f = (v, d) => (Number.isFinite(v) ? (typeof fmt === "function" ? fmt(v, d) : v.toFixed(d)) : "—").replace("-", "−");
  const C = { art: "#e03131", icp: "#da77f2", cpp: "#4dabf7", cbf: "#ff6b6b", csf: "#74c0fc", mass: "#c2566b", grey: "#868e96", warn: "#e8590c" };

  // ---------- СЪСТОЯНИЕ: единственият източник за 3D и 2D ----------
  const S = (window.__S = window.__S || {})[ID] = { p: M.params0(), s: null, t: 0, auto: null };
  S.s = M.init(S.p);
  const PRE = {
    norm: { n: L("Здрав човек", "Healthy adult"), set: {}, info: L("ВЧН 10 mmHg, перфузионно налягане 83 mmHg, кръвоток 50 mL/100 g в минута. Мести налягането и газовете и виж кое мозъкът удържа сам.", "ICP 10 mmHg, perfusion pressure 83 mmHg, flow 50 mL/100 g per minute. Move the pressure and the gases and see what the brain holds on its own.") },
    haem: { n: L("Епидурален хематом", "Epidural haematoma"), set: { Vm: 110, eq: 1 }, info: L("Хематом 110 mL: резервът от 95 mL е изчерпан. ВЧН ≈ 85 mmHg, рефлексът на Cushing вдига артериалното налягане и забавя пулса. Намали обема (евакуация) и виж обратния път.", "A 110 mL haematoma: the 95 mL reserve is used up. ICP ≈ 85 mmHg, the Cushing reflex raises arterial pressure and slows the pulse. Reduce the volume (evacuation) and watch the way back.") },
    hydro: { n: L("Хидроцефалия", "Hydrocephalus"), set: { Rout: 40, eq: 1 }, info: L("Оттичането на ликвора е затруднено пет пъти. ВЧН = 7,2 + 0,35 × 40 ≈ 21 mmHg, камерите са разширени, но кръвотокът още е нормален.", "CSF drainage is five times harder. ICP = 7.2 + 0.35 × 40 ≈ 21 mmHg, the ventricles are dilated, yet flow is still normal.") },
    tbi: { n: L("Тежка мозъчна травма", "Severe brain injury"), set: { Vm: 85, MAP: 80, auto: 0, eq: 1 }, info: L("Оток и контузия 85 mL, ауторегулацията е отпаднала: съдовете са пасивни тръби и кръвотокът следва налягането. Мести артериалното налягане и сравни със здравия мозък.", "Oedema and contusion of 85 mL, autoregulation is lost: the vessels are passive tubes and flow follows pressure. Move arterial pressure and compare with the healthy brain.") },
    shock: { n: L("Артериална хипотония", "Arterial hypotension"), set: { MAP: 45, eq: 1 }, info: L("Средно налягане 45 mmHg е под долната граница на ауторегулацията. Артериолите са разширени докрай, а кръвотокът вече пада; мозъкът взема повече кислород от всяка порция кръв.", "A mean pressure of 45 mmHg is below the lower limit of autoregulation. The arterioles are fully dilated and flow is already falling; the brain takes more oxygen from each portion of blood.") }
  };
  const KEYS = ["MAP", "PaCO2", "PaO2", "Vm", "Rout"];
  const full = p => { const o = Object.assign(M.params0(), (PRE[p.pre] || {}).set || {}); KEYS.forEach(k => { if (p[k] != null) o[k] = p[k]; }); if (S.auto != null) o.auto = S.auto; return o; };

  // ---------- ИЗГЛЕД ----------
  const SL = [
    { k: "MAP", label: L("Средно артериално налягане", "Mean arterial pressure"), min: 40, max: 200, step: 1, value: 93, unit: "mmHg", hint: L("без добавката от рефлекса на Cushing", "without the Cushing reflex increment") },
    { k: "PaCO2", label: "PaCO₂", min: 20, max: 80, step: 1, value: 40, unit: "mmHg", hint: L("хипервентилация ↔ хиповентилация", "hyperventilation ↔ hypoventilation") },
    { k: "PaO2", label: "PaO₂", min: 30, max: 150, step: 1, value: 95, unit: "mmHg", hint: L("действа под ≈ 50 mmHg", "acts below ≈ 50 mmHg") },
    { k: "Vm", label: L("Обем на лезията", "Lesion volume"), min: 0, max: 120, step: 5, value: 0, unit: "mL", hint: L("хематом, тумор или оток; расте с 1 mL/min", "haematoma, tumour or oedema; grows at 1 mL/min") },
    { k: "Rout", label: L("Съпротивление за оттичане на ликвора", "CSF outflow resistance"), min: 5, max: 60, step: 1, value: 8, unit: L("mmHg·min/mL", "mmHg·min/mL"), hint: L("арахноидни гранулации", "arachnoid granulations") }
  ];
  const TX = {
    auto: L("Ауторегулация", "Autoregulation"), pv: L("Крива налягане–обем", "Pressure–volume curve"),
    map: L("MAP, mmHg", "MAP, mmHg"), cbf: L("кръвоток", "flow"), vol: L("лезия, mL", "lesion, mL"), icp: L("ВЧН", "ICP"), cpp: L("Перфузионно налягане", "Perfusion pressure"),
    flow: L("Кръвоток", "Blood flow"), bp: L("Артериално налягане", "Arterial pressure"), hr: L("пулс", "pulse"), wave: L("Крива на ВЧН", "ICP waveform"), comp: L("комплайънс", "compliance"),
    isch: L("исхемия", "ischaemia"), off: L("ауторегулацията е изключена", "autoregulation is off"), time: L("Време", "Time"), min: L("мин", "min"), tmin: L("време, мин", "time, min"),
    pax: L("налягане, mmHg", "pressure, mmHg"), fax: L("кръвоток, mL/100 g в минута", "flow, mL/100 g per minute"), vax: L("обем, mL", "volume, mL"), csf: L("ликвор", "CSF"), les: L("лезия", "lesion"),
    st: [L("норма", "normal"), L("компенсация", "compensated"), L("повишено ВЧН", "raised ICP"), L("декомпенсация", "decompensated"), L("кръвотокът спира", "flow is stopping")],
    l20: L("20: праг на исхемията", "20: ischaemic threshold"), l22: L("22 mmHg", "22 mmHg"), mapl: L("артериално", "arterial")
  };
  // установената крива налягане–обем на здрав човек (смята се веднъж)
  let PV0 = null;
  const pv0 = () => { if (!PV0) { PV0 = []; for (let v = 0; v <= 120; v += 5) { const p = Object.assign(M.params0(), { Vm: v, eq: 1 }); PV0.push([v, M.derived(M.init(p), p).ICP]); } } return PV0; };
  function draw(g) {
    const s = S.s, P = S.p, d = M.derived(s, P), W0 = "rgba(255,255,255,";
    g.fillStyle = "#16181c"; g.fillRect(0, 0, 640, 300); g.textBaseline = "alphabetic"; g.textAlign = "left"; g.lineJoin = "round";
    // --- ляво: ауторегулация ---
    const ax = (x0, y0, w, h, xl, yl, xt, yt, xm, ym) => { g.strokeStyle = W0 + ".22)"; g.lineWidth = 1; g.beginPath(); g.moveTo(x0, y0); g.lineTo(x0, y0 + h); g.lineTo(x0 + w, y0 + h); g.stroke();
      g.font = "10.5px Commissioner, sans-serif"; g.fillStyle = W0 + ".55)"; g.textAlign = "center"; xt.forEach(v => g.fillText(v, x0 + w * v / xm, y0 + h + 13)); g.textAlign = "right"; yt.forEach(v => g.fillText(v, x0 - 4, y0 + h - h * v / ym + 4));
      g.textAlign = "right"; g.fillText(T_(xl), x0 + w, y0 + h + 26); g.textAlign = "left"; g.fillText(T_(yl), x0 + 4, y0 + 9); };
    g.font = "600 12px Commissioner, sans-serif"; g.fillStyle = W0 + ".85)"; g.fillText(T_(TX.auto), 14, 20);
    const AX = 36, AY = 32, AW = 250, AH = 138; ax(AX, AY, AW, AH, TX.map, TX.cbf, [50, 100, 150, 200], [50, 100], 200, 110);
    const fy = v => AY + AH - AH * Math.min(110, v) / 110, fx = v => AX + AW * v / 200, f0 = d.fCO2 * d.fO2;
    const cbfAt = m => { const cpp = Math.max(0, m - d.ICP), gg = P.auto ? Math.min(M.K.gmax, Math.max(M.K.gmin, f0 * 83 / Math.max(1, cpp))) : M.K.gpas; return 50 * (gg + 0.012 * Math.max(0, cpp - 160)) * cpp / 83; };
    g.setLineDash([3, 3]); g.strokeStyle = W0 + ".3)"; g.beginPath(); g.moveTo(AX, fy(20)); g.lineTo(AX + AW, fy(20)); g.stroke(); g.setLineDash([]);
    g.font = "10px Commissioner, sans-serif"; g.fillStyle = W0 + ".5)"; g.textAlign = "right"; g.fillText(T_(TX.l20), AX + AW, fy(20) - 3); g.textAlign = "left";
    g.strokeStyle = C.cbf; g.lineWidth = 2.4; g.beginPath(); for (let m = 20; m <= 200; m += 2) { const x = fx(m), y = fy(cbfAt(m)); if (m === 20) g.moveTo(x, y); else g.lineTo(x, y); } g.stroke();
    g.fillStyle = "#fff"; g.beginPath(); g.arc(fx(Math.min(200, d.MAPa)), fy(d.CBF), 5, 0, 6.3); g.fill(); g.strokeStyle = C.cbf; g.lineWidth = 2; g.stroke();
    if (!P.auto) { g.font = "10.5px Commissioner, sans-serif"; g.fillStyle = C.warn; g.fillText(T_(TX.off), AX + 70, AY + 9); }
    // --- среда: крива налягане–обем ---
    const BX = 336, BW = 150; g.font = "600 12px Commissioner, sans-serif"; g.fillStyle = W0 + ".85)"; g.fillText(T_(TX.pv), BX - 22, 20);
    ax(BX, AY, BW, AH, TX.vol, TX.icp, [40, 80, 120], [50, 100], 120, 110);
    const py = v => AY + AH - AH * Math.min(110, v) / 110, px = v => BX + BW * Math.min(120, v) / 120;
    g.strokeStyle = C.icp; g.lineWidth = 2.4; g.beginPath(); pv0().forEach((a, i) => { if (i) g.lineTo(px(a[0]), py(a[1])); else g.moveTo(px(a[0]), py(a[1])); }); g.stroke();
    g.fillStyle = "#fff"; g.beginPath(); g.arc(px(s.Vmass), py(d.ICP), 5, 0, 6.3); g.fill(); g.strokeStyle = C.icp; g.lineWidth = 2; g.stroke();
    // --- дясно: числа ---
    const RX = 512, kv = [[TX.icp, f(d.ICP, 0) + " mmHg", d.ICP > 22 ? C.warn : W0 + ".92)"], ["CPP", f(d.CPP, 0) + " mmHg", d.CPP < 50 ? C.warn : W0 + ".92)"], [TX.flow, f(d.CBF, 0) + " mL/100 g", d.CBF < 35 ? C.warn : W0 + ".92)"], [TX.bp, f(d.MAPa, 0) + " · " + T_(TX.hr) + " " + f(d.HR, 0), d.cush ? C.warn : W0 + ".92)"]];
    g.fillStyle = W0 + ".14)"; g.fillRect(RX - 14, 14, 1, 272);
    kv.forEach((r, i) => { const y = 34 + i * 46; g.font = "11.5px Commissioner, sans-serif"; g.fillStyle = W0 + ".6)"; g.fillText(r[0] === "CPP" ? "CPP" : T_(r[0]), RX, y); g.font = "600 16px Commissioner, sans-serif"; g.fillStyle = r[2]; g.fillText(r[1], RX, y + 21); });
    // --- долу: крива на ВЧН (пулсовата амплитуда расте, когато комплайънсът пада; P2 надвишава P1) ---
    const WY = 214, WH = 62, WX = 36, WW = 450; g.font = "600 12px Commissioner, sans-serif"; g.fillStyle = W0 + ".85)"; g.fillText(T_(TX.wave), 14, WY - 6);
    g.font = "10.5px Commissioner, sans-serif"; g.fillStyle = W0 + ".55)"; g.textAlign = "right"; g.fillText(T_(TX.comp) + " " + f(d.C, 2) + " mL/mmHg", WX + WW, WY - 6); g.textAlign = "left";
    const amp = Math.min(22, d.amp * 2.6 + 1.5), stiff = Math.min(1, Math.max(0, (d.amp - 1) / 3)), per = 60 / Math.max(36, d.HR), t0 = performance.now() / 1000;
    g.strokeStyle = C.icp; g.lineWidth = 2; g.beginPath();
    for (let i = 0; i <= WW; i += 2) { const ph = ((i / WW * 4.2 + t0) / per) % 1, e = (c, w) => Math.exp(-Math.pow((ph - c) / w, 2));
      const v = (1 - 0.45 * stiff) * e(0.14, 0.06) + (0.62 + 0.75 * stiff) * e(0.3, 0.085) + 0.42 * e(0.5, 0.1), y = WY + WH - 8 - amp * v * 1.9; if (i) g.lineTo(WX + i, y); else g.moveTo(WX + i, y); }
    g.stroke();
    g.font = "12px Commissioner, sans-serif"; g.fillStyle = d.st >= 2 ? C.warn : W0 + ".8)"; g.fillText(T_(TX.time) + ": " + f(s.t, 0) + " " + T_(TX.min) + " · " + T_(TX.st[d.st]) + (d.isch >= 2 ? " · " + T_(TX.isch) : ""), 14, 292);
  }
  function stats() {
    const s = S.s, d = M.derived(s, S.p);
    const a = [[TX.icp, f(d.ICP, 1) + " mmHg"], [TX.cpp, f(d.CPP, 0) + " mmHg"], [TX.flow, f(d.CBF, 0) + " mL/(100 g·min)"], [TX.bp, f(d.MAPa, 0) + " mmHg"],
      [L("Пулс", "Heart rate"), f(d.HR, 0) + " /min"], [L("Радиус на съда", "Vessel radius"), "× " + f(d.r, 2)], [L("Съдово съпротивление", "Vascular resistance"), f(d.CVR, 2) + " mmHg·100 g·min/mL"],
      [L("Граници на ауторегулацията", "Limits of autoregulation"), f(d.lla, 0) + "–" + f(Math.min(d.ula, 300), 0) + " mmHg"], [L("Ликвор", "CSF"), f(s.Vcsf, 0) + " mL"], [L("Кръв в черепа", "Intracranial blood"), f(d.Vblood, 0) + " mL"],
      [L("Обем на лезията", "Lesion volume"), f(s.Vmass, 0) + " mL"], [L("Изместване на средната линия", "Midline shift"), f(d.shift, 1) + " mm"], [L("Комплайънс", "Compliance"), f(d.C, 2) + " mL/mmHg"],
      [L("Пулсова амплитуда на ВЧН", "ICP pulse amplitude"), f(d.amp, 1) + " mmHg"], [L("Всмукване на ликвор", "CSF absorption"), f(d.qa, 2) + " mL/min"], [L("Екстракция на O₂", "O₂ extraction"), f(d.OEF, 0) + " %"],
      [L("Сатурация в югуларната вена", "Jugular venous saturation"), f(d.SjvO2, 0) + " %"], [L("Доставка на O₂", "O₂ delivery"), f(d.DO2, 1) + " mL/(100 g·min)"]];
    return a.map(x => [T_(x[0]), x[1]]);
  }
  function note() {
    const s = S.s, P = S.p, d = M.derived(s, P);
    if (d.st === 4) return T_(L("Перфузионното налягане е под 15 mmHg: кръвотокът спира. ВЧН е почти равно на артериалното налягане. Без незабавно сваляне на обема следва мозъчна смърт.", "Perfusion pressure is below 15 mmHg: flow is stopping. ICP almost equals arterial pressure. Without immediate reduction of volume brain death follows."));
    if (d.cush) return T_(L("Рефлекс на Cushing: исхемичният мозъчен ствол вдига артериалното налягане с " + f(s.dMAP, 0) + " mmHg, за да върне перфузията, а барорефлексът забавя пулса. Това е късен и опасен знак.", "Cushing reflex: the ischaemic brainstem raises arterial pressure by " + f(s.dMAP, 0) + " mmHg to restore perfusion, and the baroreflex slows the pulse. This is a late and dangerous sign."));
    if (d.st === 3) return T_(L("Декомпенсация: резервът е изчерпан и всеки милилитър вдига ВЧН стръмно. Артериолите се разширяват, за да пазят потока, и добавят още кръв в черепа.", "Decompensation: the reserve is used up and every millilitre raises ICP steeply. The arterioles dilate to protect flow and add yet more blood to the skull."));
    if (!P.auto) return T_(L("Ауторегулацията е отпаднала: кръвотокът следва перфузионното налягане по права линия. Ниското налягане дава исхемия, високото — хиперемия и оток.", "Autoregulation is lost: flow follows perfusion pressure along a straight line. Low pressure gives ischaemia, high pressure hyperaemia and oedema."));
    if (Math.abs(s.Vmass - P.Vm) > 0.5) return T_(P.Vm > s.Vmass ? L("Лезията расте с 1 mL в минута. Ликворът се оттича срещу съпротивление, затова ВЧН е леко повишено, докато обемът се мести.", "The lesion grows by 1 mL per minute. CSF drains against a resistance, so ICP is slightly raised while volume is shifting.") : L("Лезията се евакуира: освободеното място се запълва от ликвор и венозна кръв, ВЧН пада.", "The lesion is being evacuated: the freed space fills with CSF and venous blood, ICP falls."));
    if (d.st === 2) return T_(P.Rout > 12 && s.Vmass < 5 ? L("Затруднено оттичане: ВЧН = налягане в синуса + образуване × съпротивление. Ликворът се задържа и камерите се разширяват.", "Impaired drainage: ICP = sinus pressure + formation × resistance. CSF is retained and the ventricles dilate.") : L("Повишено ВЧН: изместимият ликвор свърши и комплайънсът пада. Кръвотокът още се държи от ауторегулацията.", "Raised ICP: the displaceable CSF is gone and compliance is falling. Flow is still held by autoregulation."));
    if (P.PaCO2 <= 32) return T_(L("Хипокапния: артериолите са свити, кръвотокът е под нормата, а мозъкът взема повече кислород от всяка порция кръв. ВЧН пада само временно: ликворът запълва мястото.", "Hypocapnia: the arterioles are constricted, flow is below normal and the brain takes more oxygen from each portion of blood. ICP falls only temporarily: CSF fills the space."));
    if (P.PaCO2 >= 50) return T_(L("Хиперкапния: H⁺ отпуска гладкия мускул, кръвотокът расте и в черепа има повече кръв. При здрав мозък ВЧН се качва малко; при изчерпан резерв — рязко.", "Hypercapnia: H⁺ relaxes smooth muscle, flow rises and there is more blood in the skull. In a healthy brain ICP rises a little; with the reserve used up, sharply."));
    if (P.PaO2 < 50) return T_(L("Хипоксия: под PaO₂ ≈ 50 mmHg артериолите се разширяват и кръвотокът расте, за да запази доставката на кислород.", "Hypoxia: below a PaO₂ of ≈ 50 mmHg the arterioles dilate and flow rises to preserve oxygen delivery."));
    if (d.CPP < d.lla - d.ICP + 1 && d.CBF < 47) return T_(L("Под долната граница на ауторегулацията: артериолите са разширени докрай и кръвотокът пада заедно с налягането.", "Below the lower limit of autoregulation: the arterioles are fully dilated and flow falls together with pressure."));
    if (d.CBF > 56) return T_(L("Над горната граница: налягането разтяга свитите артериоли насила, кръвотокът расте и кръвно-мозъчната бариера пропуска течност (хипертонична енцефалопатия).", "Above the upper limit: pressure forces the constricted arterioles open, flow rises and the blood–brain barrier leaks fluid (hypertensive encephalopathy)."));
    if (d.st === 1) return T_(L("Компенсация: лезията е изместила ликвор и венозна кръв, затова ВЧН е нормално. Резервът обаче е по-малък и комплайънсът ще падне рязко при следващите милилитри.", "Compensation: the lesion has displaced CSF and venous blood, so ICP is normal. But the reserve is smaller and compliance will drop sharply with the next millilitres."));
    if (Math.abs(P.MAP - 93) > 12) return T_(L("Ауторегулация: артериолите са променили радиуса си (× " + f(d.r, 2) + ") и кръвотокът остава 50 mL/100 g въпреки новото налягане.", "Autoregulation: the arterioles have changed their radius (× " + f(d.r, 2) + ") and flow stays at 50 mL/100 g despite the new pressure."));
    return T_(L("Норма: кръвоток 50 mL/100 g в минута, екстракция на кислород 33 %, ВЧН 10 mmHg. Образуването и всмукването на ликвора са равни: 0,35 mL/min.", "Normal: flow 50 mL/100 g per minute, oxygen extraction 33 %, ICP 10 mmHg. CSF formation and absorption are equal: 0.35 mL/min."));
  }
  const cut = h => { let i = h.length - 1; while (i > 0 && h[i - 1][0] <= h[i][0]) i--; return h.slice(i); };   // само след последното нулиране
  const tax = h => { const b = h.length ? h[h.length - 1][0] : 0, m = Math.max(30, Math.ceil(b / 10) * 10); return [Math.max(0, m - 180), m]; };
  const plots = [
    { f: (p, R, h0) => { const h = cut(h0), x = h.map(a => a[0]), tx = tax(h), m = Math.max(120, ...h.map(a => a[3]), ...h.map(a => a[1]));
      return { xmin: tx[0], xmax: tx[1], ymin: 0, ymax: Math.ceil(m / 20) * 20, xlabel: T_(TX.tmin), ylabel: T_(TX.pax), series: [{ x, y: h.map(a => a[3]), color: C.art, width: 2 }, { x, y: h.map(a => a[2]), color: C.cpp, width: 2.2 }, { x, y: h.map(a => a[1]), color: C.icp, width: 2.6 }], hlines: [{ y: 22, color: C.grey, label: T_(TX.l22) }] }; } },
    { f: (p, R, h0) => { const h = cut(h0), x = h.map(a => a[0]), tx = tax(h), m = Math.max(80, ...h.map(a => a[4]));
      return { xmin: tx[0], xmax: tx[1], ymin: 0, ymax: Math.ceil(m / 20) * 20, xlabel: T_(TX.tmin), ylabel: T_(TX.fax), series: [{ x, y: h.map(a => a[4]), color: C.cbf, width: 2.6 }], hlines: [{ y: 20, color: C.grey, label: T_(TX.l20) }] }; } },
    { f: (p, R, h0) => { const h = cut(h0), x = h.map(a => a[0]), tx = tax(h);
      return { xmin: tx[0], xmax: tx[1], ymin: 0, ymax: 200, xlabel: T_(TX.tmin), ylabel: T_(TX.vax), series: [{ x, y: h.map(a => a[5]), color: C.csf, width: 2.6 }, { x, y: h.map(a => a[6]), color: C.mass, width: 2.6 }] }; } }
  ];

  /*GEN:BEGIN*/
const tests=[
 {q:L("Колко е нормалният мозъчен кръвоток?","What is normal cerebral blood flow?"),
  opts:["≈ 200 mL/(100 g·min)","≈ 50 mL/(100 g·min)","≈ 100 mL/(100 g·min)","≈ 20 mL/(100 g·min)"],a:1,lvl:"R",stg:1,
  why:[L("Това е близо до кръвотока на бъбрека, не на мозъка.","That is close to renal blood flow, not cerebral."),
   L("Вярно: 50 mL на 100 g, общо ≈ 750 mL/min, около 15 % от сърдечния дебит.","Correct: 50 mL per 100 g, ≈ 750 mL/min in total, about 15 % of cardiac output."),
   L("Толкова получава сивото вещество при силна хиперкапния, не мозъкът в покой.","That is what grey matter gets in marked hypercapnia, not the resting brain."),
   L("При 20 mL/100 g електрическата активност на кората вече спира.","At 20 mL/100 g cortical electrical activity already stops.")],
  expl:L("Мозъкът е 2 % от телесната маса, но получава 15 % от дебита и харчи 20 % от кислорода в покой.","The brain is 2 % of body mass but receives 15 % of the output and uses 20 % of resting oxygen.")},
 {q:L("Пациент има средно артериално налягане 90 mmHg и вътречерепно налягане 30 mmHg. Перфузионното налягане на мозъка е:","A patient has a mean arterial pressure of 90 mmHg and an intracranial pressure of 30 mmHg. Cerebral perfusion pressure is:"),
  opts:["30 mmHg","90 mmHg","60 mmHg","120 mmHg"],a:2,lvl:"A",stg:1,
  why:[L("Това е самото ВЧН, не разликата.","That is ICP itself, not the difference."),
   L("Това е артериалното налягане; от него трябва да се извади ВЧН.","That is arterial pressure; ICP must be subtracted from it."),
   L("Вярно: CPP = MAP − ВЧН = 90 − 30 = 60 mmHg.","Correct: CPP = MAP − ICP = 90 − 30 = 60 mmHg."),
   L("Наляганията не се събират: ВЧН пречи на притока, не го подпомага.","The pressures are not added: ICP opposes inflow, it does not help it.")],
  expl:L("Когато ВЧН е по-високо от венозното налягане, то играе ролята на „изходно“ налягане за мозъчните съдове.","When ICP exceeds venous pressure it acts as the 'outflow' pressure for the cerebral vessels.")},
 {q:L("Средното артериално налягане на здрав човек пада от 100 на 70 mmHg. Какво става с мозъчния кръвоток?","The mean arterial pressure of a healthy person falls from 100 to 70 mmHg. What happens to cerebral blood flow?"),
  opts:[L("Удвоява се","It doubles"),L("Почти не се променя","It hardly changes"),L("Спира","It stops"),L("Пада с около 30 %","It falls by about 30 %")],a:1,lvl:"U",stg:2,
  why:[L("Няма причина потокът да расте при по-ниско налягане.","There is no reason for flow to rise at a lower pressure."),
   L("Вярно: 70 mmHg е над долната граница на ауторегулацията, съдовете се разширяват и потокът остава ≈ 50 mL/100 g.","Correct: 70 mmHg is above the lower limit of autoregulation, the vessels dilate and flow stays ≈ 50 mL/100 g."),
   L("Потокът спира едва когато перфузионното налягане се доближи до нула.","Flow stops only when perfusion pressure approaches zero."),
   L("Така би било в пасивна тръба; мозъчните артериоли обаче се разширяват.","That would be true of a passive tube; cerebral arterioles dilate instead.")],
  expl:L("Ауторегулацията е миогенна (реакция на разтягане) и метаболитна; работи между ≈ 60 и 160 mmHg.","Autoregulation is myogenic (a response to stretch) and metabolic; it works between ≈ 60 and 160 mmHg.")},
 {q:L("При дългогодишна хипертония кривата на ауторегулацията е изместена надясно. Какъв е рискът, ако налягането на такъв болен се свали бързо до 100/60?","In long-standing hypertension the autoregulation curve is shifted to the right. What is the risk if such a patient's pressure is quickly lowered to 100/60?"),
  opts:[L("Мозъчен оток от хиперемия","Brain oedema from hyperaemia"),L("Мозъчна исхемия, защото 73 mmHg е под неговата долна граница","Cerebral ischaemia, because 73 mmHg is below his lower limit"),L("Няма риск: това е нормално налягане","No risk: this is a normal pressure"),L("Повишено ВЧН от разширени вени","Raised ICP from dilated veins")],a:1,lvl:"A",stg:2,
  why:[L("Хиперемия настъпва над горната граница, не под долната.","Hyperaemia occurs above the upper limit, not below the lower one."),
   L("Вярно: долната му граница може да е 90–100 mmHg; под нея кръвотокът пада заедно с налягането.","Correct: his lower limit may be 90–100 mmHg; below it flow falls with pressure."),
   L("„Нормалното“ за здрав човек налягане е ниско за съдове, свикнали с хипертония.","A pressure that is 'normal' for a healthy person is low for vessels adapted to hypertension."),
   L("Вените не определят кръвотока в този случай.","Veins do not set flow in this case.")],
  expl:L("Стената на артериолите хипертрофира и те не могат да се разширят докрай. Затова налягането се сваля постепенно.","The arteriolar wall hypertrophies and cannot dilate fully. That is why pressure is lowered gradually.")},
 {q:L("Кой е най-силният физиологичен вазодилататор за мозъчните съдове?","What is the strongest physiological vasodilator of cerebral vessels?"),
  opts:[L("CO₂ (чрез H⁺)","CO₂ (via H⁺)"),L("Адреналинът","Adrenaline"),L("Кислородът","Oxygen"),L("Глюкозата","Glucose")],a:0,lvl:"U",stg:3,
  why:[L("Вярно: CO₂ минава през кръвно-мозъчната бариера, образува H⁺ и отпуска гладкия мускул; ≈ 3 % кръвоток на 1 mmHg.","Correct: CO₂ crosses the blood–brain barrier, forms H⁺ and relaxes smooth muscle; ≈ 3 % of flow per mmHg."),
   L("Мозъчните съдове реагират слабо на циркулиращи катехоламини.","Cerebral vessels respond weakly to circulating catecholamines."),
   L("Кислородът свива слабо; разширява едва липсата му, под PaO₂ ≈ 50 mmHg.","Oxygen constricts weakly; only its lack dilates, below PaO₂ ≈ 50 mmHg."),
   L("Глюкозата не действа пряко на съдовия тонус.","Glucose does not act directly on vascular tone.")],
  expl:L("Затова хиповентилацията вдига ВЧН, а хипервентилацията го сваля.","That is why hypoventilation raises ICP and hyperventilation lowers it.")},
 {q:L("Болен с повишено ВЧН се хипервентилира до PaCO₂ 28 mmHg. Какво се очаква?","A patient with raised ICP is hyperventilated to PaCO₂ 28 mmHg. What is expected?"),
  opts:[L("ВЧН и кръвотокът растат","ICP and flow rise"),L("ВЧН пада, а кръвотокът расте","ICP falls and flow rises"),L("Нищо: CO₂ не влияе на мозъчните съдове","Nothing: CO₂ does not affect cerebral vessels"),L("ВЧН пада, но кръвотокът също намалява","ICP falls, but flow also decreases")],a:3,lvl:"A",stg:3,
  why:[L("Хипокапнията свива съдовете, не ги разширява.","Hypocapnia constricts vessels, it does not dilate them."),
   L("По-малкият радиус не може да даде по-голям поток при същото налягане.","A smaller radius cannot give more flow at the same pressure."),
   L("Мозъчните съдове са най-чувствителните към CO₂ в тялото.","Cerebral vessels are the most CO₂-sensitive in the body."),
   L("Вярно: свитите артериоли държат по-малко кръв (ВЧН ↓), но и пропускат по-малко: рискът е исхемия.","Correct: constricted arterioles hold less blood (ICP ↓) but also let less through: the risk is ischaemia.")],
  expl:L("Хипервентилацията е временна мярка: ефектът отслабва за часове, а сатурацията в югуларната вена пада.","Hyperventilation is a temporary measure: the effect wanes within hours and jugular venous saturation falls.")},
 {q:L("Какво гласи доктрината на Monro–Kellie?","What does the Monro–Kellie doctrine state?"),
  opts:[L("Ликворът се образува със скорост, пропорционална на ВЧН","CSF is formed at a rate proportional to ICP"),L("Кръвотокът зависи само от PaCO₂","Flow depends only on PaCO₂"),L("ВЧН е равно на артериалното налягане","ICP equals arterial pressure"),L("Сборът от обемите на мозъка, кръвта и ликвора в черепа е постоянен","The sum of the volumes of brain, blood and CSF in the skull is constant")],a:3,lvl:"R",stg:4,
  why:[L("Образуването е почти постоянно; от ВЧН зависи всмукването.","Formation is nearly constant; it is absorption that depends on ICP."),
   L("Това е само един от факторите и не е съдържанието на доктрината.","That is only one factor and not what the doctrine says."),
   L("ВЧН е около 10 mmHg, далеч под артериалното.","ICP is about 10 mmHg, far below arterial pressure."),
   L("Вярно: черепът е твърда кутия; ако един обем расте, друг трябва да намалее или налягането се качва.","Correct: the skull is a rigid box; if one volume grows, another must shrink or pressure rises.")],
  expl:L("Мозък ≈ 1400 mL, кръв ≈ 100 mL, ликвор ≈ 150 mL.","Brain ≈ 1400 mL, blood ≈ 100 mL, CSF ≈ 150 mL.")},
 {q:L("Бавно растящ менингиом е достигнал 50 mL, а ВЧН е 11 mmHg. Как е възможно?","A slowly growing meningioma has reached 50 mL, yet ICP is 11 mmHg. How is that possible?"),
  opts:[L("Туморът не заема обем","The tumour takes up no volume"),L("Ликвор и венозна кръв са изместени от черепа","CSF and venous blood have been displaced from the skull"),L("Черепът се е разширил","The skull has expanded"),L("Мозъчната тъкан се е свила наполовина","Brain tissue has shrunk by half")],a:1,lvl:"U",stg:4,
  why:[L("Всяка маса заема обем; въпросът е какво е отстъпило място.","Every mass takes up volume; the question is what gave way."),
   L("Вярно: изместват се ≈ 70 mL ликвор (към гръбначния канал и чрез всмукване) и ≈ 25 mL венозна кръв.","Correct: ≈ 70 mL of CSF (to the spinal canal and by absorption) and ≈ 25 mL of venous blood are displaced."),
   L("При възрастен шевовете са сраснали и черепът не се разтяга.","In adults the sutures are fused and the skull does not stretch."),
   L("Мозъчната тъкан е почти несвиваема.","Brain tissue is almost incompressible.")],
  expl:L("Това е компенсаторният резерв. Когато свърши, ВЧН расте експоненциално.","This is the compensatory reserve. When it is used up, ICP rises exponentially.")},
 {q:L("Къде се образува и къде се всмуква ликворът?","Where is CSF formed and where is it absorbed?"),
  opts:[L("Образува се и се всмуква в гръбначния мозък","Formed and absorbed in the spinal cord"),L("Образува се в арахноидните гранулации, всмуква се в хороидните плексуси","Formed in the arachnoid granulations, absorbed in the choroid plexuses"),L("Образува се в хипофизата, всмуква се в лимфните възли","Formed in the pituitary, absorbed in lymph nodes"),L("Образува се в хороидните плексуси, всмуква се през арахноидните гранулации във венозните синуси","Formed in the choroid plexuses, absorbed through the arachnoid granulations into the venous sinuses")],a:3,lvl:"R",stg:5,
  why:[L("Гръбначният канал съдържа ликвор, но не е мястото на образуване.","The spinal canal contains CSF but is not where it is formed."),
   L("Обратно е: гранулациите са клапи за оттичане, плексусите секретират.","It is the reverse: the granulations are outflow valves, the plexuses secrete."),
   L("Хипофизата не образува ликвор.","The pituitary does not form CSF."),
   L("Вярно: ≈ 500 mL на ден от плексусите в камерите; оттичане в горния сагитален синус.","Correct: ≈ 500 mL a day from the plexuses in the ventricles; drainage into the superior sagittal sinus.")],
  expl:L("Целият ликвор (≈ 150 mL) се подменя три-четири пъти на ден.","All the CSF (≈ 150 mL) is replaced three to four times a day.")},
 {q:L("След субарахноиден кръвоизлив гранулациите са запушени и съпротивлението за оттичане е 4 пъти по-голямо (32 mmHg·min/mL). Образуването е 0,35 mL/min, налягането в синуса 7 mmHg. Към какво ВЧН се стреми?","After a subarachnoid haemorrhage the granulations are clogged and outflow resistance is 4 times higher (32 mmHg·min/mL). Formation is 0.35 mL/min, sinus pressure 7 mmHg. What does ICP tend to?"),
  opts:["≈ 40 mmHg","≈ 10 mmHg","≈ 80 mmHg","≈ 18 mmHg"],a:3,lvl:"A",stg:5,
  why:[L("За 40 mmHg съпротивлението трябва да е ≈ 95.","For 40 mmHg the resistance would have to be ≈ 95."),
   L("Това е нормата при съпротивление 8.","That is the norm at a resistance of 8."),
   L("Толкова високо ВЧН идва от обемен процес, не от забавено оттичане.","ICP that high comes from a mass lesion, not from slowed drainage."),
   L("Вярно: 7 + 0,35 × 32 ≈ 18 mmHg — комуникираща хидроцефалия.","Correct: 7 + 0.35 × 32 ≈ 18 mmHg — communicating hydrocephalus.")],
  expl:L("В равновесие всмукването е равно на образуването: (ВЧН − Pсинус)/R = If.","At equilibrium absorption equals formation: (ICP − P sinus)/R = If.")},
 {q:L("Защо при ВЧН 35 mmHg добавянето на 5 mL обем вдига налягането много повече, отколкото при ВЧН 10 mmHg?","Why does adding 5 mL of volume at an ICP of 35 mmHg raise pressure much more than at an ICP of 10 mmHg?"),
  opts:[L("Защото образуването на ликвор се ускорява","Because CSF formation speeds up"),L("Защото комплайънсът намалява с растящото налягане (експоненциална крива)","Because compliance falls as pressure rises (exponential curve)"),L("Защото черепът се свива","Because the skull shrinks"),L("Защото артериалното налягане пада","Because arterial pressure falls")],a:1,lvl:"U",stg:6,
  why:[L("Образуването почти не зависи от налягането.","Formation hardly depends on pressure."),
   L("Вярно: C = PVI/(2,3·ВЧН); при 35 mmHg комплайънсът е три и половина пъти по-малък.","Correct: C = PVI/(2.3·ICP); at 35 mmHg compliance is three and a half times smaller."),
   L("Черепът не променя обема си.","The skull does not change its volume."),
   L("Обикновено е обратно: налягането се качва (Cushing).","Usually the opposite: pressure rises (Cushing).")],
  expl:L("Затова и пулсовата амплитуда на ВЧН расте, когато резервът свършва.","That is also why the ICP pulse amplitude grows as the reserve runs out.")},
 {q:L("При болен с травма ВЧН е 40 mmHg, а средното артериално налягане 80 mmHg. Какво е вярно?","In a trauma patient ICP is 40 mmHg and mean arterial pressure 80 mmHg. Which is true?"),
  opts:[L("CPP е 120 mmHg, кръвотокът е повишен","CPP is 120 mmHg, flow is increased"),L("CPP е 80 mmHg, няма проблем","CPP is 80 mmHg, no problem"),L("CPP няма значение, щом сатурацията е 98 %","CPP does not matter as long as saturation is 98 %"),L("CPP е 40 mmHg — под долната граница на ауторегулацията; кръвотокът намалява","CPP is 40 mmHg — below the lower limit of autoregulation; flow decreases")],a:3,lvl:"A",stg:6,
  why:[L("Наляганията не се събират.","The pressures are not added."),
   L("ВЧН трябва да се извади.","ICP must be subtracted."),
   L("Сатурацията показва оксигенацията на кръвта, не колко кръв стига до мозъка.","Saturation shows blood oxygenation, not how much blood reaches the brain."),
   L("Вярно: съдовете вече са максимално разширени и потокът следва налягането; целта е CPP 60–70 mmHg.","Correct: the vessels are already maximally dilated and flow follows pressure; the target is a CPP of 60–70 mmHg.")],
  expl:L("CPP се подобрява по два начина: сваля се ВЧН или се поддържа артериалното налягане.","CPP is improved in two ways: lowering ICP or supporting arterial pressure.")},
 {q:L("Кои три признака образуват триадата на Cushing?","Which three signs make up Cushing's triad?"),
  opts:[L("Хипертония, брадикардия, неравномерно дишане","Hypertension, bradycardia, irregular breathing"),L("Хипотония, тахикардия, тахипнея","Hypotension, tachycardia, tachypnoea"),L("Треска, вратна ригидност, фотофобия","Fever, neck stiffness, photophobia"),L("Миоза, птоза, анхидроза","Miosis, ptosis, anhidrosis")],a:0,lvl:"U",stg:7,
  why:[L("Вярно: симпатикусът вдига налягането, барорефлексът забавя сърцето, притиснатият ствол нарушава дишането.","Correct: the sympathetic system raises pressure, the baroreflex slows the heart, the compressed brainstem disturbs breathing."),
   L("Това е картината на шок, не на повишено ВЧН.","That is the picture of shock, not of raised ICP."),
   L("Това е менингеалният синдром.","That is the meningeal syndrome."),
   L("Това е синдромът на Horner.","That is Horner's syndrome.")],
  expl:L("Триадата е късен признак: показва исхемия на мозъчния ствол и заплашващо вклиняване.","The triad is a late sign: it shows brainstem ischaemia and impending herniation.")},
 {q:L("Болен с епидурален хематом има налягане 190/100 mmHg и пулс 46/min. Лекар иска да свали налягането с вазодилататор. Какво ще стане?","A patient with an epidural haematoma has a pressure of 190/100 mmHg and a pulse of 46/min. A doctor wants to lower the pressure with a vasodilator. What will happen?"),
  opts:[L("Перфузионното налягане ще падне и исхемията ще се задълбочи","Perfusion pressure will fall and ischaemia will deepen"),L("Мозъчната перфузия ще се подобри","Cerebral perfusion will improve"),L("ВЧН ще се нормализира","ICP will normalise"),L("Пулсът ще се забави още","The pulse will slow further")],a:0,lvl:"A",stg:7,
  why:[L("Вярно: хипертонията е компенсаторна (Cushing); лечението е да се свали ВЧН — евакуация на хематома.","Correct: the hypertension is compensatory (Cushing); the treatment is to lower ICP — evacuate the haematoma."),
   L("Перфузията зависи от разликата MAP − ВЧН; тя ще намалее.","Perfusion depends on the difference MAP − ICP; it will decrease."),
   L("Вазодилататорът не намалява обема на хематома; може дори да увеличи кръвния обем в черепа.","A vasodilator does not reduce the haematoma volume; it may even increase intracranial blood volume."),
   L("При по-ниско налягане барорефлексът би ускорил пулса.","At a lower pressure the baroreflex would speed the pulse up.")],
  expl:L("Хипертонията при повишено ВЧН пази мозъка. Лекува се причината, не числото.","Hypertension with raised ICP protects the brain. Treat the cause, not the number.")},
];
const EXP=[
 {q:L("Избери „Здрав човек“ и свали артериалното налягане на 60 mmHg. Мозъчният кръвоток става:","Choose 'Healthy adult' and lower arterial pressure to 60 mmHg. Cerebral blood flow becomes:"),
  opts:["≈ 32 mL/100 g","≈ 50 mL/100 g","≈ 75 mL/100 g"],a:1,set:{"pre": "norm", "sl": {"MAP": 60}},
  expl:L("Перфузионното налягане е ≈ 50 mmHg — точно над долната граница. Артериолите се разширяват (проводимост × 1,68) и потокът остава 50.","Perfusion pressure is ≈ 50 mmHg — just above the lower limit. The arterioles dilate (conductance × 1.68) and flow stays at 50.")},
 {q:L("„Здрав човек“, PaCO₂ = 25 mmHg (хипервентилация). Какво става с кръвотока и с ВЧН в първата минута?","'Healthy adult', PaCO₂ = 25 mmHg (hyperventilation). What happens to flow and to ICP in the first minute?"),
  opts:[L("Кръвоток ≈ 28, ВЧН ≈ 6,5 mmHg","Flow ≈ 28, ICP ≈ 6.5 mmHg"),L("Кръвоток ≈ 50, ВЧН ≈ 10 mmHg","Flow ≈ 50, ICP ≈ 10 mmHg"),L("Кръвоток ≈ 80, ВЧН ≈ 15 mmHg","Flow ≈ 80, ICP ≈ 15 mmHg")],a:0,set:{"pre": "norm", "sl": {"PaCO2": 25}},
  expl:L("Хипокапнията свива артериолите: кръвотокът пада до 55 %, а кръвният обем в черепа намалява с ≈ 6 mL, затова ВЧН спада. За около 20 минути ликворът запълва мястото и ВЧН се връща.","Hypocapnia constricts the arterioles: flow falls to 55 % and intracranial blood volume decreases by ≈ 6 mL, so ICP drops. Within about 20 minutes CSF fills the space and ICP returns.")},
 {q:L("„Здрав човек“, обем на лезията 60 mL. Изчакай да порасне (един час моделно време). Към какво се връща ВЧН?","'Healthy adult', lesion volume 60 mL. Wait for it to grow (one hour of model time). What does ICP return to?"),
  opts:["≈ 10 mmHg","≈ 30 mmHg","≈ 60 mmHg"],a:0,set:{"pre": "norm", "sl": {"Vm": 60}},
  expl:L("Докато хематомът расте, ВЧН е леко повишено (≈ 17 mmHg), защото ликворът се оттича срещу съпротивление. После 60 mL ликвор са изместени и налягането е отново ≈ 10. Камерите са тесни, средната линия е изместена с ≈ 7 mm.","While the haematoma grows ICP is slightly raised (≈ 17 mmHg), because CSF drains against a resistance. Then 60 mL of CSF have been displaced and pressure is ≈ 10 again. The ventricles are narrow and the midline is shifted by ≈ 7 mm.")},
 {q:L("Избери „Епидурален хематом“ (110 mL). Какво показват артериалното налягане и пулсът?","Choose 'Epidural haematoma' (110 mL). What do arterial pressure and pulse show?"),
  opts:[L("Налягане ↓, пулс ↑","Pressure ↓, pulse ↑"),L("Налягане ↑ (≈ 125), пулс ↓ (≈ 56)","Pressure ↑ (≈ 125), pulse ↓ (≈ 56)"),L("Без промяна","No change")],a:1,set:{"pre": "haem"},
  expl:L("ВЧН е ≈ 85 mmHg. Без рефлекса перфузионното налягане би било 8 mmHg; рефлексът на Cushing вдига артериалното с ≈ 30 mmHg и държи CPP ≈ 40. Барорефлексът забавя сърцето.","ICP is ≈ 85 mmHg. Without the reflex perfusion pressure would be 8 mmHg; the Cushing reflex raises arterial pressure by ≈ 30 mmHg and keeps CPP ≈ 40. The baroreflex slows the heart.")},
 {q:L("„Епидурален хематом“ и хипервентилация до PaCO₂ 28 mmHg. ВЧН пада от 85 на ≈ 52 mmHg. А кръвотокът?","'Epidural haematoma' and hyperventilation to PaCO₂ 28 mmHg. ICP falls from 85 to ≈ 52 mmHg. And flow?"),
  opts:[L("Расте до ≈ 55","It rises to ≈ 55"),L("Остава ≈ 42","It stays ≈ 42"),L("Пада до ≈ 32 mL/100 g","It falls to ≈ 32 mL/100 g")],a:2,set:{"pre": "haem", "sl": {"PaCO2": 28}},
  expl:L("Свитите артериоли освобождават място, но и пропускат по-малко кръв. Екстракцията на кислород расте над 50 %, сатурацията в югуларната вена пада под 50 %. Хипервентилацията печели време до операцията, не лекува.","Constricted arterioles free up space but also let less blood through. Oxygen extraction rises above 50 % and jugular venous saturation falls below 50 %. Hyperventilation buys time until surgery; it does not cure.")},
 {q:L("Избери „Хидроцефалия“ (съпротивление 40). Колко е ВЧН?","Choose 'Hydrocephalus' (resistance 40). What is ICP?"),
  opts:["≈ 10 mmHg","≈ 21 mmHg","≈ 60 mmHg"],a:1,set:{"pre": "hydro"},
  expl:L("ВЧН = 7,2 + 0,35 × 40 ≈ 21 mmHg. Ликворът се задържа, камерите се разширяват. Кръвотокът още е нормален: перфузионното налягане е 72 mmHg.","ICP = 7.2 + 0.35 × 40 ≈ 21 mmHg. CSF is retained and the ventricles widen. Flow is still normal: perfusion pressure is 72 mmHg.")},
];
const gl=[
 {t:L("Мозъчно перфузионно налягане","Cerebral perfusion pressure"),re:"перфузионно[а-я]* налягане|CPP",d:L("CPP = средно артериално налягане − вътречерепно налягане. Норма ≈ 80 mmHg; под 50 mmHg кръвотокът пада.","CPP = mean arterial pressure − intracranial pressure. Normal ≈ 80 mmHg; below 50 mmHg flow falls.")},
 {t:L("Ауторегулация","Autoregulation"),re:"ауторегулаци[а-я]*",d:L("Способността на мозъчните артериоли да държат кръвотока постоянен при промяна на налягането между ≈ 60 и 160 mmHg, като менят радиуса си.","The ability of cerebral arterioles to keep flow constant as pressure changes between ≈ 60 and 160 mmHg by changing their radius.")},
 {t:L("Вътречерепно налягане","Intracranial pressure"),re:"вътречерепно[а-я]* налягане|ВЧН",d:L("Налягането в черепната кухина, мерено в ликвора. Норма 7–15 mmHg в легнало положение; над 20–22 mmHg се лекува.","The pressure inside the cranial cavity, measured in the CSF. Normal 7–15 mmHg lying down; above 20–22 mmHg it is treated.")},
 {t:L("Доктрина на Monro–Kellie","Monro–Kellie doctrine"),re:"Monro–Kellie",d:L("Черепът е твърда кутия: сборът от обемите на мозъка, кръвта и ликвора е постоянен. Нов обем измества друг или вдига налягането.","The skull is a rigid box: the sum of the volumes of brain, blood and CSF is constant. A new volume displaces another or raises pressure.")},
 {t:L("Вътречерепен комплайънс","Intracranial compliance"),re:"комплайънс[а-я]*",d:L("Обемът, нужен за покачване на ВЧН с 1 mmHg (ΔV/ΔP). Намалява с растящото налягане: кривата налягане–обем е експоненциална.","The volume needed to raise ICP by 1 mmHg (ΔV/ΔP). It falls as pressure rises: the pressure–volume curve is exponential.")},
 {t:L("Ликвор","Cerebrospinal fluid"),re:"ликвор[а-я]*",d:L("Гръбначномозъчна течност: ≈ 150 mL, образуват се ≈ 500 mL на ден. Носи мозъка (той „тежи“ 50 g в нея), буферира обема и изнася отпадни продукти.","CSF: ≈ 150 mL, about 500 mL formed a day. It buoys the brain (which 'weighs' 50 g in it), buffers volume and carries away waste.")},
 {t:L("Хороиден плексус","Choroid plexus"),re:"хороид[а-я]* плексус[а-я]*",d:L("Гъсто кръвоснабден ресничест епител в камерите, който секретира ликвора чрез активен транспорт на Na⁺, Cl⁻ и HCO₃⁻.","A richly perfused villous epithelium in the ventricles that secretes CSF by active transport of Na⁺, Cl⁻ and HCO₃⁻.")},
 {t:L("Арахноидни гранулации","Arachnoid granulations"),re:"арахноидн[а-я]* гранулаци[а-я]*",d:L("Издатини на паяжиновидната обвивка във венозните синуси. Работят като еднопосочни клапи: пропускат ликвор, когато налягането му е над венозното.","Protrusions of the arachnoid into the venous sinuses. They work as one-way valves: they let CSF through when its pressure exceeds venous pressure.")},
 {t:L("Хидроцефалия","Hydrocephalus"),re:"хидроцефали[а-я]*",d:L("Натрупване на ликвор с разширени камери: запушен път (обструктивна) или нарушено всмукване (комуникираща).","Accumulation of CSF with dilated ventricles: a blocked pathway (obstructive) or impaired absorption (communicating).")},
 {t:L("Рефлекс на Cushing","Cushing reflex"),re:"рефлекс[а-я]* на Cushing|Cushing",d:L("Отговор на исхемия на мозъчния ствол при високо ВЧН: симпатикова хипертония, рефлекторна брадикардия и неравномерно дишане.","The response to brainstem ischaemia at high ICP: sympathetic hypertension, reflex bradycardia and irregular breathing.")},
 {t:L("Вклиняване","Herniation"),re:"вклиняване[а-я]*|херниаци[а-я]*",d:L("Изместване на мозъчна тъкан през отвор: под фалкса, през тенториума (ункус) или през големия тилен отвор (тонзили). Притиска ствола.","Displacement of brain tissue through an opening: under the falx, through the tentorium (uncus) or through the foramen magnum (tonsils). It compresses the brainstem.")},
 {t:L("Кръг на Уилис","Circle of Willis"),re:"кръг[а-я]* на Уилис",d:L("Артериален пръстен на основата на мозъка, който свързва двете сънни и базиларната система и позволява заобиколен кръвоток.","An arterial ring at the base of the brain linking the two carotid systems and the basilar system and allowing collateral flow.")},
 {t:L("Исхемична полусянка","Ischaemic penumbra"),re:"полусянка[а-я]*|пенумбра[а-я]*",d:L("Тъкан с кръвоток 10–20 mL/100 g: невроните мълчат, но са живи и могат да се спасят, ако потокът се върне навреме.","Tissue with a flow of 10–20 mL/100 g: neurons are silent but alive and can be saved if flow returns in time.")},
 {t:L("Екстракция на кислород","Oxygen extraction fraction"),re:"екстракци[а-я]* на кислород|OEF",d:L("Делът от доставения кислород, който мозъкът взема: ≈ 35 % в норма. Расте, когато кръвотокът пада; сатурацията в югуларната вена тогава спада.","The share of delivered oxygen the brain takes up: ≈ 35 % normally. It rises when flow falls; jugular venous saturation then drops.")},
];
/*GEN:END*/

  function view(main) {
    S.auto = null; S.p = M.params0(); S.s = M.init(S.p); S.t = 0;
    const dot = (c, t) => `<span><i style="background:${c}"></i>${T_(t)}</span>`;
    const cfg = {
      key: ID, h2: L("Мозъчен кръвоток и вътречерепно налягане", "Cerebral blood flow and intracranial pressure"),
      lead: L("Черепът е затворена кутия. Мести артериалното налягане, газовете, обема на лезията и оттичането на ликвора и виж как се менят кръвотокът и вътречерепното налягане. 1 s на екрана = 4 min.", "The skull is a closed box. Move arterial pressure, the gases, the lesion volume and CSF drainage and see how flow and intracranial pressure change. 1 s on screen = 4 min."),
      ch: 300, cw: 640, speed: 4, dtmax: 0.2, sl: SL.map(o => Object.assign({}, o, { unit: T_(o.unit) })), pre: PRE, exp: EXP, plots, recdt: 0.5, hmax: 600,
      ev: { auto: { l: T_(L("Ауторегулация: вкл. / изкл.", "Autoregulation: on / off")), f: () => { S.auto = S.p.auto ? 0 : 1; } } },
      init: p => { S.auto = null; S.p = full(p); S.s = M.init(S.p); S.t = 0; return S.s; },
      step(s, p, dt) { S.p = full(p); if (!(dt > 0)) return; S.s = M.step(S.s, S.p, dt); S.t = S.s.t; },
      rec: () => { const d = M.derived(S.s, S.p); return [S.s.t, d.ICP, d.CPP, d.MAPa, d.CBF, S.s.Vcsf, S.s.Vmass]; },
      calc: () => null, stats: () => stats(), note: () => note(), draw,
      legend: dot(C.cbf, TX.flow) + dot(C.icp, TX.icp) + dot(C.cpp, TX.cpp) + dot(C.art, TX.mapl) + dot(C.csf, TX.csf) + dot(C.mass, TX.les)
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
    title: L("Мозъчен кръвоток и вътречерепно налягане", "Cerebral blood flow and intracranial pressure"),
    lead: L("Мозъкът няма запас от кислород и глюкоза: десет секунди без кръвоток стигат за загуба на съзнание. Затова потокът му е най-строго пазеният в тялото, а твърдият череп превръща всеки излишен милилитър в налягане.", "The brain has no store of oxygen or glucose: ten seconds without flow are enough to lose consciousness. Its flow is therefore the most tightly guarded in the body, and the rigid skull turns every extra millilitre into pressure."),
    adv: L("Guyton & Hall, 14 изд., гл. 62 и 18; Marmarou 1978; Lassen 1959", "Guyton & Hall, 14th ed., ch. 62 and 18; Marmarou 1978; Lassen 1959"),
    secs: [
      { h: L("Цел", "Goal"), html: "<p>" + L("Да обясниш как мозъкът поддържа постоянен кръвоток, как CO₂ го променя, защо вътречерепното налягане дълго остава нормално при растящ обем и после се качва рязко, и какво означава триадата на Cushing.", "To explain how the brain keeps its flow constant, how CO₂ changes it, why intracranial pressure stays normal for a long time as a volume grows and then rises abruptly, and what Cushing's triad means.") + "</p>" },
      { h: L("Норма", "Normal values"), html: li([
        L("Кръвоток: 50 mL/(100 g·min), общо ≈ 750 mL/min (15 % от сърдечния дебит). Сиво вещество ≈ 80, бяло ≈ 20 mL/100 g.", "Flow: 50 mL/(100 g·min), ≈ 750 mL/min in total (15 % of cardiac output). Grey matter ≈ 80, white ≈ 20 mL/100 g."),
        L("Кислородна консумация 3,3 mL/(100 g·min), 20 % от тази на тялото в покой; екстракция ≈ 35 %, сатурация в югуларната вена 60–70 %.", "Oxygen consumption 3.3 mL/(100 g·min), 20 % of the body's at rest; extraction ≈ 35 %, jugular venous saturation 60–70 %."),
        L("Вътречерепно налягане 7–15 mmHg в легнало положение. Перфузионно налягане CPP = MAP − ВЧН ≈ 80 mmHg.", "Intracranial pressure 7–15 mmHg lying down. Perfusion pressure CPP = MAP − ICP ≈ 80 mmHg."),
        L("Обеми в черепа: мозък ≈ 1400 mL, кръв ≈ 100 mL, ликвор ≈ 150 mL (половината е в гръбначния канал).", "Volumes in the skull: brain ≈ 1400 mL, blood ≈ 100 mL, CSF ≈ 150 mL (half of it in the spinal canal)."),
        L("Ликвор: образуване 0,35 mL/min (≈ 500 mL на ден), съпротивление за оттичане 6–10 mmHg·min/mL.", "CSF: formation 0.35 mL/min (≈ 500 mL a day), outflow resistance 6–10 mmHg·min/mL."),
        L("Прагове на исхемията: под 20 mL/100 g невроните млъкват (полусянка), под 10 клетките загиват.", "Ischaemic thresholds: below 20 mL/100 g neurons fall silent (penumbra), below 10 cells die.")]) },
      { h: L("Механизъм", "Mechanism"), html: li([
        L("<b>Ауторегулация.</b> Между MAP ≈ 60 и 160 mmHg кръвотокът е постоянен. Гладкият мускул на артериолите се свива при разтягане (миогенен отговор) и се отпуска от метаболитите, когато потокът е недостатъчен. Под долната граница съдовете са разширени докрай и потокът пада; над горната налягането ги разтяга насила.", "<b>Autoregulation.</b> Between a MAP of ≈ 60 and 160 mmHg flow is constant. Arteriolar smooth muscle contracts when stretched (the myogenic response) and is relaxed by metabolites when flow is insufficient. Below the lower limit the vessels are fully dilated and flow falls; above the upper limit pressure forces them open."),
        L("<b>CO₂.</b> Най-силният регулатор. CO₂ минава през кръвно-мозъчната бариера, дава H⁺ и отпуска гладкия мускул: ≈ 3 % кръвоток на всеки mmHg между 20 и 80 mmHg. Самите H⁺ от кръвта не минават бариерата.", "<b>CO₂.</b> The strongest regulator. CO₂ crosses the blood–brain barrier, yields H⁺ and relaxes smooth muscle: ≈ 3 % of flow for every mmHg between 20 and 80 mmHg. Blood H⁺ itself does not cross the barrier."),
        L("<b>Кислород и активност.</b> Хипоксията разширява съдовете едва под PaO₂ ≈ 50 mmHg. Активните неврони увеличават местния кръвоток чрез астроцитите, K⁺, аденозин и NO (невросъдово свързване) — основата на функционалния ЯМР.", "<b>Oxygen and activity.</b> Hypoxia dilates the vessels only below a PaO₂ of ≈ 50 mmHg. Active neurons raise local flow through astrocytes, K⁺, adenosine and NO (neurovascular coupling) — the basis of functional MRI."),
        L("<b>Monro–Kellie.</b> Черепът не се разтяга, затова сборът от мозък, кръв и ликвор е постоянен. Нов обем първо измества ликвор (към гръбначния канал и чрез всмукване) и венозна кръв: резерв от ≈ 100 mL при бавен процес.", "<b>Monro–Kellie.</b> The skull does not stretch, so the sum of brain, blood and CSF is constant. A new volume first displaces CSF (to the spinal canal and by absorption) and venous blood: a reserve of ≈ 100 mL for a slow process."),
        L("<b>Крива налягане–обем.</b> Когато резервът свърши, ВЧН расте експоненциално: ВЧН = P₀·10^(ΔV/PVI). Комплайънсът намалява с налягането, затова пулсовата амплитуда на ВЧН расте.", "<b>The pressure–volume curve.</b> When the reserve is used up, ICP rises exponentially: ICP = P₀·10^(ΔV/PVI). Compliance falls with pressure, which is why the ICP pulse amplitude grows."),
        L("<b>Ликвор.</b> Хороидните плексуси го секретират активно, почти независимо от налягането. Всмукването през арахноидните гранулации е пасивно и расте с ВЧН. В равновесие ВЧН = налягане в синуса + образуване × съпротивление.", "<b>CSF.</b> The choroid plexuses secrete it actively, almost independently of pressure. Absorption through the arachnoid granulations is passive and rises with ICP. At equilibrium ICP = sinus pressure + formation × resistance.")]) },
      { h: L("Регулация", "Regulation"), html: li([
        L("Симпатикусът има слаб ефект в покой, но при рязко покачване на налягането свива големите артерии и пази малките съдове от пробив.", "Sympathetic nerves have little effect at rest, but with a sharp rise in pressure they constrict the large arteries and protect the small vessels from breakthrough."),
        L("Порочен кръг при високо ВЧН: CPP пада → артериолите се разширяват → кръвният обем расте → ВЧН се качва още.", "The vicious circle at high ICP: CPP falls → arterioles dilate → blood volume grows → ICP rises further."),
        L("Рефлекс на Cushing: исхемията на вазомоторния център вдига артериалното налягане над ВЧН; барорефлексът отговаря с брадикардия.", "The Cushing reflex: ischaemia of the vasomotor centre raises arterial pressure above ICP; the baroreflex answers with bradycardia."),
        L("При хронична хипертония цялата крива на ауторегулацията е изместена надясно: „нормалното“ налягане може да е под долната граница.", "In chronic hypertension the whole autoregulation curve is shifted to the right: a 'normal' pressure may lie below the lower limit."),
        L("Привикване към CO₂: за 6–24 часа бикарбонатът в ликвора се променя и ефектът на хипо- или хиперкапнията върху съдовете отслабва.", "Adaptation to CO₂: within 6–24 hours CSF bicarbonate changes and the effect of hypo- or hypercapnia on the vessels wanes.")]) },
      { h: L("Клиника", "Clinical"), html: li([
        L("<b>Епидурален хематом:</b> светъл период, после бързо влошаване, когато резервът свърши. Лечението е евакуация.", "<b>Epidural haematoma:</b> a lucid interval, then rapid deterioration once the reserve is gone. The treatment is evacuation."),
        L("<b>Повишено ВЧН:</b> главоболие, повръщане, оток на папилата. Цел при травма: ВЧН под 22 mmHg и CPP 60–70 mmHg.", "<b>Raised ICP:</b> headache, vomiting, papilloedema. Targets in trauma: ICP below 22 mmHg and a CPP of 60–70 mmHg."),
        L("<b>Мерки:</b> повдигната глава на 30°, седация, хиперосмоларни разтвори (манитол, хипертоничен NaCl), дрениране на ликвор, кратка хипервентилация, декомпресивна краниектомия.", "<b>Measures:</b> head elevated to 30°, sedation, hyperosmolar solutions (mannitol, hypertonic saline), CSF drainage, brief hyperventilation, decompressive craniectomy."),
        L("<b>Хипервентилацията</b> сваля ВЧН бързо, но намалява и кръвотока: ползва се кратко, като мост до операцията.", "<b>Hyperventilation</b> lowers ICP quickly but also reduces flow: it is used briefly, as a bridge to surgery."),
        L("<b>Вклиняване:</b> ункусът притиска III нерв (широка зеница от същата страна) и ствола; тонзилите в големия тилен отвор спират дишането.", "<b>Herniation:</b> the uncus compresses the third nerve (a dilated pupil on the same side) and the brainstem; the tonsils in the foramen magnum stop breathing."),
        L("<b>Хидроцефалия:</b> обструктивна (тумор, стеноза на акведукта) или комуникираща (след кръвоизлив или менингит); лекува се с шънт.", "<b>Hydrocephalus:</b> obstructive (tumour, aqueduct stenosis) or communicating (after haemorrhage or meningitis); treated with a shunt."),
        L("<b>Инсулт:</b> около мъртвото ядро има полусянка с 10–20 mL/100 g; тя е целта на тромболизата и тромбектомията.", "<b>Stroke:</b> around the dead core lies a penumbra with 10–20 mL/100 g; it is the target of thrombolysis and thrombectomy.")]) }
    ],
    key: [
      L("CPP = MAP − ВЧН. Кръвотокът е 50 mL/100 g и не се мени между MAP ≈ 60 и 160 mmHg.", "CPP = MAP − ICP. Flow is 50 mL/100 g and does not change between a MAP of ≈ 60 and 160 mmHg."),
      L("CO₂ е най-силният вазодилататор: ≈ 3 % кръвоток на 1 mmHg. Хипервентилацията сваля и ВЧН, и кръвотока.", "CO₂ is the strongest vasodilator: ≈ 3 % of flow per mmHg. Hyperventilation lowers both ICP and flow."),
      L("Monro–Kellie: мозък + кръв + ликвор = постоянен обем. Първо се изместват ликвор и венозна кръв.", "Monro–Kellie: brain + blood + CSF = constant volume. CSF and venous blood are displaced first."),
      L("След изчерпване на резерва ВЧН расте експоненциално, а комплайънсът пада.", "Once the reserve is used up ICP rises exponentially and compliance falls."),
      L("Триада на Cushing: хипертония, брадикардия, неравномерно дишане. Хипертонията е компенсаторна.", "Cushing's triad: hypertension, bradycardia, irregular breathing. The hypertension is compensatory.")
    ]
  };
  L("Мозъчен кръвоток и вътречерепно налягане — PhysioNova", "Cerebral blood flow and intracranial pressure — PhysioNova");
  if (typeof zSection === "function") zSection(ID, { sec: "XII", after: "eeg", t: L("Мозъчен кръвоток и вътречерепно налягане", "Cerebral blood flow and intracranial pressure") });
  zRegister(ID, { name: L("Мозъчен кръвоток", "Cerebral blood flow"), view, book, tests, exp: EXP, gl, en: EN });
})();
