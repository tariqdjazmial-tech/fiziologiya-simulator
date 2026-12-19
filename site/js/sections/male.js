/* ===== male: Мъжка полова ос — регулация и сперматогенеза (нова тема) =====
   Спецификация: design/topics/male/spec.json. Източници: Guyton & Hall гл. 81; Boron & Boulpaep гл. 54;
   Coviello 2005 и Jarow 2005 (интратестикуларен тестостерон); WHO 2021; Endocrine Society 2018.
   Модел: GnRH импулсен генератор → гонадотроф (LH, FSH) → клетки на Лайдиг (тестостерон, интратестикуларно ниво)
   и клетки на Сертоли (инхибин B, сперматогенеза в три стъпки по 25 дни) → обратна връзка от тестостерон,
   естрадиол и инхибин B. Време в дни. */
(function () {
  "use strict";
  const ID = "male";
  // ---------- МОДЕЛ (чист JS; тест: node design/tools/spec-test.mjs male) ----------
  const K = {
    LHmax: 30, FSHmax: 60,     // IU/L при напълно отпусната обратна връзка
    Kt: 18, Ke: 175, hX: 3,    // обратна връзка: тестостерон (nmol/L) и естрадиол (pmol/L), стръмност
    Tmax: 40, Kl: 4,           // тестостерон: максимум (nmol/L) и LH за половин отговор (IU/L)
    ITT0: 20, ITTk: 1080,      // интратестикуларен тестостерон: базален и LH-зависим дял (nmol/L)
    Imax: 270, Ki: 200, Kf: 2.5,   // инхибин B: максимум (ng/L), праг за FSH, FSH за половин стимул
    Kitt2: 250, KfS: 2.2, N0: 0.7478,   // сперматогенеза: прагове за ITT и FSH, стойност при норма
    SCmax: 78, SCthr: 0.30,    // сперматозоиди: млн/mL при норма и праг, под който каналчето не дава зрели клетки
    tGn: 0.3, tLH: 0.25, tFSH: 0.5, tT: 0.2, tITT: 0.3, tInh: 1.0, tS: 25,   // времеви константи, дни
    kHCG: 0.04,                // 100 % hCG ≈ 4 IU/L LH-еквивалент
    fDHT: 0.095, fE2: 6.5, fFT: 21, ngdl: 28.8, VT0: 2.5, VTk: 18,
    sub: 0.05                  // вътрешна стъпка, дни (бързите променливи искат малка стъпка)
  };
  const cl = (x, a, b) => Math.min(b, Math.max(a, x));
  const hill2 = (x, k) => (x * x) / (x * x + k * k);

  const M = {
    params0() { return { GNRH: 100, LEY: 100, SER: 100, AAS: 0, HCG: 0, ARI: 0, FIN: 0 }; },

    init(p) {
      const s = { Gn: 0.136, LH: 4, FSH: 4, T: 20, ITT: 560, InhB: 200, S1: 1, S2: 1, S3: 1, t: 0 };
      for (let i = 0; i < 420; i++) one(s, p, 1);     // равновесие при зададените параметри (420 дни > 5 цикъла)
      s.t = 0;
      return s;
    },

    step(s, p, dt) { if (dt > 0) one(s, p, dt); return s; },

    derived(s, p) {
      const Ttot = s.T + p.AAS;
      const SC = K.SCmax * Math.max(0, (s.S3 - K.SCthr) / (1 - K.SCthr));
      const Vt = K.VT0 + K.VTk * (p.SER / 100) * (0.35 + 0.65 * Math.sqrt(Math.max(0, s.S2)));
      const dx = p.AAS > 5 && s.LH < 1.5 ? 3 : Ttot < 10 ? (s.LH > 9 ? 1 : 2) : SC < 16 ? 4 : 0;
      return {
        Ttot, Tngdl: K.ngdl * Ttot, FT: K.fFT * Ttot,
        DHT: K.fDHT * Ttot * (1 - 0.7 * p.FIN),
        E2: K.fE2 * Ttot * (1 - 0.85 * p.ARI),
        SC, Vt, supp: 100 * s.ITT / 560, fert: SC >= 16 ? 1 : 0, dx,
        SCp: 100 * SC / K.SCmax
      };
    }
  };

  // една крачка: бързият контур се смята с вътрешни подстъпки (стабилно при всяко dt)
  function one(s, p, dt) {
    const n = Math.max(1, Math.ceil(dt / K.sub)), h = dt / n;
    const rel = tau => 1 - Math.exp(-h / tau);
    const rGn = rel(K.tGn), rLH = rel(K.tLH), rFSH = rel(K.tFSH), rT = rel(K.tT), rITT = rel(K.tITT), rI = rel(K.tInh), rS = rel(K.tS);
    for (let i = 0; i < n; i++) {
      const Ttot = s.T + p.AAS;
      const E2 = K.fE2 * Ttot * (1 - 0.85 * p.ARI);
      const X = Ttot / K.Kt + E2 / K.Ke;                       // обща сила на обратната връзка
      const Gn = (p.GNRH / 100) / (1 + X * X * X);             // GnRH пулсов генератор
      const LHt = K.LHmax * s.Gn;
      const FSHt = K.FSHmax * s.Gn * (1 - hill2(s.InhB, K.Ki));   // инхибин B потиска избирателно FSH
      const LHe = s.LH + K.kHCG * p.HCG;                       // hCG действа през същия рецептор
      const gLH = hill2(LHe, K.Kl);
      const Tt = K.Tmax * (p.LEY / 100) * gLH;
      const ITTt = (p.LEY / 100) * (K.ITT0 + K.ITTk * gLH);    // внесеният отвън андроген не влиза в каналчетата
      const Inht = K.Imax * (p.SER / 100) * (0.35 + 0.65 * s.FSH / (s.FSH + K.Kf)) * (0.25 + 0.75 * cl(s.S2, 0, 1));
      // високото вътрешно ниво на тестостерона е условието; FSH определя колко пълна е сперматогенезата (hCG сам я поддържа)
      const Ssig = cl((p.SER / 100) * hill2(s.ITT, K.Kitt2) * (0.55 + 0.45 * hill2(s.FSH, K.KfS)) / K.N0, 0, 1.05);
      s.Gn += (Gn - s.Gn) * rGn;
      s.LH += (LHt - s.LH) * rLH;
      s.FSH += (FSHt - s.FSH) * rFSH;
      s.T += (Tt - s.T) * rT;
      s.ITT += (ITTt - s.ITT) * rITT;
      s.InhB += (Inht - s.InhB) * rI;
      s.S1 += (Ssig - s.S1) * rS;                              // три стъпки по 25 дни ≈ цикълът от 74 дни
      s.S2 += (s.S1 - s.S2) * rS;
      s.S3 += (s.S2 - s.S3) * rS;
      s.t += h;
    }
  }
  (window.__M = window.__M || {})[ID] = M;
  if (typeof zRegister !== "function") return;                 // в Node спираме тук
  const T_ = x => (window.T ? window.T(x) : x), EN = (window.__EN = window.__EN || {}), L = (bg, en) => { if (en) EN[bg] = en; return bg; };
  const f = (v, d) => (Number.isFinite(v) ? (typeof fmt === "function" ? fmt(v, d) : v.toFixed(d)) : "—").replace("-", "−");
  const C = { gnrh: "#4dabf7", lh: "#7048e8", fsh: "#1c7ed6", t: "#e8590c", dht: "#c2410c", e2: "#e64980",
    inh: "#868e96", germ: "#d4a0ac", sert: "#9d7fa8", ley: "#c27c88", sperm: "#cbb8d9", warn: "#e8590c", ok: "#4dabf7", vess: "#c8102e" };

  // ---------- СЪСТОЯНИЕ: единственият източник за 3D и 2D ----------
  const S = (window.__S = window.__S || {})[ID] = { p: M.params0(), s: null, t: 0 };
  S.s = M.init(S.p);
  const PRE = {
    norm: { n: L("Здрав мъж на 25 години", "Healthy man, 25 years"), set: {},
      info: L("Всички стойности са в референтните граници: LH и FSH около 4 IU/L, тестостерон 20 nmol/L, вътре в каналчетата над 500 nmol/L, обем на тестиса ≈ 20 mL.",
        "Everything is within the reference range: LH and FSH around 4 IU/L, testosterone 20 nmol/L, over 500 nmol/L inside the tubules, testicular volume ≈ 20 mL.") },
    aas: { n: L("Внесен отвън андроген", "Androgen taken from outside"), set: { AAS: 45 },
      info: L("Серумният тестостерон е над 45 nmol/L, но LH пада под 0,5 IU/L. Без LH клетките на Лайдиг спират и вътре в каналчето остават под 10 % от нормата: сперматогенезата спира, обемът на тестиса намалява. Добави hCG и виж разликата.",
        "Serum testosterone is above 45 nmol/L, but LH falls below 0.5 IU/L. Without LH the Leydig cells stop and less than 10 % of normal remains inside the tubule: spermatogenesis stops and testicular volume falls. Add hCG and see the difference.") },
    prim: { n: L("Тестикуларен дефект (Клайнфелтер)", "Testicular defect (Klinefelter)"), set: { LEY: 15, SER: 5 },
      info: L("Кариотип 47,XXY, 1 на 600 мъже. Тестисите са малки и твърди (под 4 mL), тестостеронът е нисък, а LH и FSH са високи — командата стига, но тестисът не отговаря. Инхибин B е почти неоткриваем.",
        "Karyotype 47,XXY, 1 in 600 men. The testes are small and firm (under 4 mL), testosterone is low while LH and FSH are high — the command arrives but the testis does not answer. Inhibin B is barely detectable.") },
    sec: { n: L("Централен дефект (вроден)", "Central defect (congenital)"), set: { GNRH: 5, SER: 35 },
      info: L("GnRH невроните не работят (при синдром на Калман те не са мигрирали заедно с обонятелните). Тестостеронът е нисък при ниски или неадекватно нормални LH и FSH. Каналчетата са останали незрели, защото не е имало пубертет.",
        "The GnRH neurons do not work (in Kallmann syndrome they failed to migrate along with the olfactory ones). Testosterone is low with low or inappropriately normal LH and FSH. The tubules stayed immature because there was no puberty.") },
    age: { n: L("Късен хипогонадизъм (65 години)", "Late-onset hypogonadism (65 years)"), set: { GNRH: 85, LEY: 55 },
      info: L("Клетките на Лайдиг отговарят по-слабо: тестостеронът пада с около 1 % на година след 35–40, а LH се вдига компенсаторно. Сперматогенезата се запазва по-дълго от хормоналната функция.",
        "The Leydig cells respond less: testosterone falls about 1 % a year after 35–40 while LH rises to compensate. Spermatogenesis is preserved longer than the hormonal function.") }
  };
  const KEYS = ["GNRH", "LEY", "SER", "AAS", "HCG", "ARI", "FIN"];
  const full = p => { const o = Object.assign(M.params0(), (PRE[p.pre] || {}).set || {}); KEYS.forEach(k => { if (p[k] != null) o[k] = p[k]; }); return o; };

  // ---------- ИЗГЛЕД ----------
  const SL = [
    { k: "GNRH", label: L("GnRH неврони", "GnRH neurons"), min: 0, max: 120, step: 5, value: 100, unit: "%", hint: L("функция на хипоталамуса", "function of the hypothalamus") },
    { k: "LEY", label: L("Клетки на Лайдиг", "Leydig cells"), min: 0, max: 120, step: 5, value: 100, unit: "%", hint: L("правят тестостерона", "they make the testosterone") },
    { k: "SER", label: L("Клетки на Сертоли", "Sertoli cells"), min: 0, max: 120, step: 5, value: 100, unit: "%", hint: L("носят сперматогенезата", "they carry spermatogenesis") },
    { k: "AAS", label: L("Андроген отвън", "Androgen from outside"), min: 0, max: 60, step: 2.5, value: 0, unit: "nmol/L", hint: L("добавя се към серумния тестостерон", "added to serum testosterone") },
    { k: "HCG", label: "hCG", min: 0, max: 100, step: 5, value: 0, unit: "%", hint: L("действа през рецептора на LH", "acts through the LH receptor") }
  ];
  const TX = {
    axis: L("Оста", "The axis"), res: L("Изследвания", "Tests"), hyp: L("Хипоталамус", "Hypothalamus"), pit: L("Хипофиза", "Pituitary"),
    tes: L("Тестис", "Testis"), ley: L("Лайдиг", "Leydig"), sert: L("Сертоли", "Sertoli"), itt: L("в каналчето", "in the tubule"),
    td: L("дни", "days"), iu: "IU/L", nm: "nmol/L", pm: "pmol/L", ngl: "ng/L", pct: "%", mio: L("млн/mL", "mln/mL"), ml: "mL",
    sc: L("Сперматозоиди", "Sperm"), vt: L("Обем на тестиса", "Testicular volume"), supp: L("Тестостерон в каналчето", "Testosterone in the tubule"),
    norm: L("норма", "normal"), pulse: L("импулси GnRH", "GnRH pulses"),
    dx: [L("нормална ос", "normal axis"), L("тестикуларен дефект", "testicular defect"), L("централен дефект", "central defect"),
      L("потисната от внесен андроген", "suppressed by an androgen from outside"), L("занижена сперматогенеза", "reduced spermatogenesis")]
  };
  // ---------- информационна графика: оста вляво, изследванията вдясно ----------
  function draw(g) {
    const s = S.s, P = S.p, d = M.derived(s, P), W0 = "rgba(255,255,255,";
    g.fillStyle = "#16181c"; g.fillRect(0, 0, 640, 300); g.textBaseline = "alphabetic"; g.textAlign = "left"; g.lineJoin = "round"; g.lineCap = "round";
    g.font = "600 12px Commissioner, sans-serif"; g.fillStyle = W0 + ".85)";
    g.fillText(T_(TX.axis), 14, 18); g.fillText(T_(TX.res), 350, 18);
    g.fillStyle = W0 + ".14)"; g.fillRect(334, 14, 1, 272);
    // --- трите етажа ---
    const bx = 18, bw = 300, bh = 56, ys = [30, 110, 190];
    const box = (y, name, col) => { g.fillStyle = "rgba(255,255,255,.05)"; g.fillRect(bx, y, bw, bh);
      g.strokeStyle = col + "66"; g.lineWidth = 1.2; g.strokeRect(bx + 0.5, y + 0.5, bw - 1, bh - 1);
      g.font = "600 11.5px Commissioner, sans-serif"; g.fillStyle = W0 + ".8)"; g.fillText(T_(name), bx + 9, y + 16); };
    box(ys[0], TX.hyp, C.gnrh); box(ys[1], TX.pit, C.lh); box(ys[2], TX.tes, C.t);
    // хипоталамус: импулси GnRH, честотата расте с Gn
    const np = Math.max(1, Math.round(1 + 8 * Math.min(1, s.Gn / 0.14)));
    g.font = "10.5px Commissioner, sans-serif"; g.fillStyle = W0 + ".5)"; g.fillText(T_(TX.pulse), bx + 9, ys[0] + 48);
    for (let i = 0; i < np; i++) { const x = bx + 105 + i * 20;
      g.fillStyle = C.gnrh; g.beginPath(); g.arc(x, ys[0] + 32, 3.6, 0, 6.3); g.fill();
      g.strokeStyle = C.gnrh + "55"; g.lineWidth = 1.4; g.beginPath(); g.moveTo(x, ys[0] + 40); g.lineTo(x, ys[0] + 22); g.stroke(); }
    // хипофиза: LH и FSH като стълбчета спрямо горната норма
    const bar = (x, y, w, v, mx, col, lbl, val) => {
      g.fillStyle = W0 + ".08)"; g.fillRect(x, y, w, 10);
      g.fillStyle = col; g.fillRect(x, y, Math.max(2, w * Math.min(1, v / mx)), 10);
      g.font = "10.5px Commissioner, sans-serif"; g.fillStyle = W0 + ".62)"; g.fillText(T_(lbl), x, y - 3);
      g.font = "600 11px Commissioner, sans-serif"; g.fillStyle = W0 + ".9)"; g.textAlign = "right"; g.fillText(val, x + w, y - 3); g.textAlign = "left"; };
    bar(bx + 105, ys[1] + 16, 180, s.LH, 30, C.lh, "LH", f(s.LH, 1) + " " + TX.iu);
    bar(bx + 105, ys[1] + 42, 180, s.FSH, 60, C.fsh, "FSH", f(s.FSH, 1) + " " + TX.iu);
    // тестис: две клетки и двете нива на тестостерона
    const cy = ys[2] + 32;
    const lr = 7 + 7 * Math.min(1.3, (P.LEY / 100) * Math.min(1.3, s.LH / 4 + 0.04 * P.HCG / 4));
    g.fillStyle = C.ley; g.beginPath(); g.arc(bx + 42, cy, Math.max(4, lr), 0, 6.3); g.fill();
    g.font = "10px Commissioner, sans-serif"; g.fillStyle = W0 + ".55)"; g.textAlign = "center"; g.fillText(T_(TX.ley), bx + 42, ys[2] + 50); g.textAlign = "left";
    // каналче: стената е от Сертоли, вътре зародишни клетки по трите пласта
    const tx0 = bx + 86, tw0 = 150, ty0 = ys[2] + 12, th0 = 34;
    g.strokeStyle = C.sert; g.lineWidth = 2.4; g.strokeRect(tx0, ty0, tw0, th0);
    const layers = [s.S1, s.S2, s.S3];
    layers.forEach((v, i) => { const n = Math.round(10 * Math.max(0, Math.min(1, v)));
      for (let j = 0; j < n; j++) { const x = tx0 + 8 + j * 13.6, y = ty0 + 8 + i * 9;
        g.fillStyle = i === 2 ? C.sperm : C.germ; g.beginPath(); g.arc(x, y, i === 2 ? 2.2 : 3, 0, 6.3); g.fill(); } });
    g.font = "10px Commissioner, sans-serif"; g.fillStyle = W0 + ".55)"; g.textAlign = "center"; g.fillText(T_(TX.sert), tx0 + tw0 / 2, ys[2] + 50); g.textAlign = "left";
    // две капки тестостерон: в кръвта и в каналчето (площта е пропорционална на нивото)
    const drop = (x, y, v, mx, lbl) => { const r = 4 + 13 * Math.sqrt(Math.min(1, v / mx));
      g.fillStyle = C.t; g.globalAlpha = 0.85; g.beginPath(); g.arc(x, y, r, 0, 6.3); g.fill(); g.globalAlpha = 1;
      g.font = "10px Commissioner, sans-serif"; g.fillStyle = W0 + ".6)"; g.textAlign = "center"; g.fillText(T_(lbl), x, y + r + 11); g.textAlign = "left"; };
    drop(bx + 262, cy - 4, d.Ttot, 45, L("кръв", "blood"));
    drop(bx + 262 + 34, cy - 4, s.ITT, 700, TX.itt);
    // --- изследванията вдясно ---
    const rx = 352, rw = 272;
    const refs = [["LH", s.LH, 1.5, 9, TX.iu, C.lh, 1], ["FSH", s.FSH, 1.5, 12, TX.iu, C.fsh, 1],
      [L("Тестостерон", "Testosterone"), d.Ttot, 10, 35, TX.nm, C.t, 1],
      [L("Естрадиол", "Oestradiol"), d.E2, 40, 160, TX.pm, C.e2, 0],
      [L("Инхибин B", "Inhibin B"), s.InhB, 100, 300, TX.ngl, C.inh, 0]];
    refs.forEach((r, i) => {
      const y = 40 + i * 30, w = rw - 96, mx = r[3] * 1.8;
      g.font = "10.5px Commissioner, sans-serif"; g.fillStyle = W0 + ".62)"; g.fillText(T_(r[0]), rx, y - 3);
      g.fillStyle = W0 + ".07)"; g.fillRect(rx, y, w, 11);
      g.fillStyle = "rgba(77,171,247,.17)"; g.fillRect(rx + w * r[2] / mx, y, w * (r[3] - r[2]) / mx, 11);   // референтен коридор
      g.fillStyle = r[5]; g.fillRect(rx, y, Math.max(2, w * Math.min(1, r[1] / mx)), 11);
      const outside = r[1] < r[2] || r[1] > r[3];
      g.font = "600 11.5px Commissioner, sans-serif"; g.fillStyle = outside ? C.warn : W0 + ".92)";
      g.textAlign = "right"; g.fillText(f(r[1], r[6]) + " " + T_(r[4]), rx + rw, y + 9); g.textAlign = "left";
    });
    // трите извода
    const kv = [[TX.supp, f(d.supp, 0) + " %", d.supp < 40], [TX.sc, f(d.SC, 0) + " " + T_(TX.mio), d.SC < 16],
      [TX.vt, f(d.Vt, 1) + " " + TX.ml, d.Vt < 12]];
    kv.forEach((r, i) => { const y = 212 + i * 24;
      g.font = "11.5px Commissioner, sans-serif"; g.fillStyle = W0 + ".6)"; g.fillText(T_(r[0]), rx, y);
      g.font = "600 13.5px Commissioner, sans-serif"; g.fillStyle = r[2] ? C.warn : W0 + ".92)"; g.textAlign = "right"; g.fillText(r[1], rx + rw, y); g.textAlign = "left"; });
    g.font = "600 12px Commissioner, sans-serif"; g.fillStyle = d.dx === 0 ? C.ok : C.warn;
    g.fillText(T_(TX.dx[d.dx]), rx, 288);
    g.font = "11px Commissioner, sans-serif"; g.fillStyle = W0 + ".62)"; g.fillText(f(s.t, 0) + " " + T_(TX.td), 18, 288);
  }
  function stats() {
    const s = S.s, P = S.p, d = M.derived(s, P);
    const a = [["LH", f(s.LH, 1) + " IU/L"], ["FSH", f(s.FSH, 1) + " IU/L"],
      [L("Тестостерон (общ)", "Testosterone (total)"), f(d.Ttot, 1) + " nmol/L"],
      [L("Тестостерон (ng/dL)", "Testosterone (ng/dL)"), f(d.Tngdl, 0) + " ng/dL"],
      [L("Свободен тестостерон", "Free testosterone"), f(d.FT, 0) + " pmol/L"],
      [L("В семенните каналчета", "In the seminiferous tubules"), f(s.ITT, 0) + " nmol/L"],
      [L("Спрямо нормата вътре", "Relative to normal inside"), f(d.supp, 0) + " %"],
      ["DHT", f(d.DHT, 2) + " nmol/L"], [L("Естрадиол", "Oestradiol"), f(d.E2, 0) + " pmol/L"],
      [L("Инхибин B", "Inhibin B"), f(s.InhB, 0) + " ng/L"],
      [L("Сперматозоиди", "Sperm concentration"), f(d.SC, 0) + " " + T_(TX.mio)],
      [L("Обем на тестиса", "Testicular volume"), f(d.Vt, 1) + " mL"],
      [L("Зреещи клетки", "Maturing cells"), f(100 * s.S1, 0) + " / " + f(100 * s.S2, 0) + " / " + f(100 * s.S3, 0) + " %"],
      [L("Време", "Time"), f(s.t, 0) + " " + T_(TX.td)]];
    return a.map(x => [T_(x[0]), x[1]]);
  }
  function note() {
    const s = S.s, P = S.p, d = M.derived(s, P);
    if (d.dx === 3) return T_(L("Общият тестостерон е " + f(d.Ttot, 0) + " nmol/L, но LH е " + f(s.LH, 2) + " IU/L и вътре в каналчето остават " + f(d.supp, 0) + " % от нормата. Високото вътрешно ниво идва само от LH, затова сперматозоидите са " + f(d.SC, 0) + " млн/mL, а обемът на тестиса — " + f(d.Vt, 1) + " mL. hCG замества LH и връща вътрешното ниво.",
      "Total testosterone is " + f(d.Ttot, 0) + " nmol/L, but LH is " + f(s.LH, 2) + " IU/L and only " + f(d.supp, 0) + " % of normal remains inside the tubule. The high internal level comes only from LH, so the sperm concentration is " + f(d.SC, 0) + " mln/mL and testicular volume " + f(d.Vt, 1) + " mL. hCG replaces LH and restores the internal level."));
    if (d.dx === 1) return T_(L("Тестостеронът е " + f(d.Ttot, 1) + " nmol/L при LH " + f(s.LH, 0) + " и FSH " + f(s.FSH, 0) + " IU/L: командата стига, но тестисът не отговаря. Инхибин B е " + f(s.InhB, 0) + " ng/L, обемът е " + f(d.Vt, 1) + " mL — находка за тестикуларен дефект.",
      "Testosterone is " + f(d.Ttot, 1) + " nmol/L with LH " + f(s.LH, 0) + " and FSH " + f(s.FSH, 0) + " IU/L: the command arrives but the testis does not answer. Inhibin B is " + f(s.InhB, 0) + " ng/L and the volume " + f(d.Vt, 1) + " mL — the picture of a testicular defect."));
    if (d.dx === 2) return T_(L("Тестостеронът е " + f(d.Ttot, 1) + " nmol/L, а LH е само " + f(s.LH, 1) + " IU/L — неадекватно ниско за този тестостерон. Повредата е над тестиса. Лечението с гонадотропини или импулсен GnRH възстановява и тестостерона, и сперматогенезата; самият тестостерон потиска оста още повече.",
      "Testosterone is " + f(d.Ttot, 1) + " nmol/L while LH is only " + f(s.LH, 1) + " IU/L — inappropriately low for that testosterone. The fault is above the testis. Treatment with gonadotropins or pulsatile GnRH restores both testosterone and spermatogenesis; testosterone itself suppresses the axis further."));
    if (d.dx === 4) return T_(L("Тестостеронът е нормален (" + f(d.Ttot, 1) + " nmol/L), но сперматозоидите са " + f(d.SC, 0) + " млн/mL при FSH " + f(s.FSH, 1) + " IU/L и инхибин B " + f(s.InhB, 0) + " ng/L. Двата етажа на тестиса се измерват поотделно: клетките на Лайдиг работят, каналчетата — не.",
      "Testosterone is normal (" + f(d.Ttot, 1) + " nmol/L), but the sperm concentration is " + f(d.SC, 0) + " mln/mL with FSH " + f(s.FSH, 1) + " IU/L and inhibin B " + f(s.InhB, 0) + " ng/L. The two floors of the testis are measured separately: the Leydig cells work, the tubules do not."));
    if (P.HCG > 20) return T_(L("hCG на " + f(P.HCG, 0) + " % замества LH на клетките на Лайдиг: вътре в каналчето нивото е " + f(d.supp, 0) + " % от нормата. Промяната в броя на сперматозоидите се вижда чак след около три месеца, защото един цикъл е 74 дни.",
      "hCG at " + f(P.HCG, 0) + " % replaces LH on the Leydig cells: inside the tubule the level is " + f(d.supp, 0) + " % of normal. The change in sperm count shows only after about three months, because one cycle is 74 days."));
    return T_(L("Оста е в равновесие: LH " + f(s.LH, 1) + " и FSH " + f(s.FSH, 1) + " IU/L държат тестостерона на " + f(d.Ttot, 1) + " nmol/L в кръвта и " + f(s.ITT, 0) + " nmol/L в каналчетата. Инхибин B (" + f(s.InhB, 0) + " ng/L) отделно удържа FSH, затова той пръв се вдига при увредени каналчета.",
      "The axis is in balance: LH " + f(s.LH, 1) + " and FSH " + f(s.FSH, 1) + " IU/L hold testosterone at " + f(d.Ttot, 1) + " nmol/L in blood and " + f(s.ITT, 0) + " nmol/L in the tubules. Inhibin B (" + f(s.InhB, 0) + " ng/L) separately restrains FSH, which is why it rises first when the tubules are damaged."));
  }
  const tw = h => { const b = h.length ? h[h.length - 1][0] : 0; return [Math.max(0, b - 420), Math.max(60, b)]; };
  const plots = [
    { f: (p, R, h) => { const x = h.map(a => a[0]), tx = tw(h), hi = Math.max(12, ...h.map(a => Math.max(a[1], a[2])));
      return { xmin: tx[0], xmax: tx[1], ymin: 0, ymax: hi * 1.15, xlabel: T_(TX.td), ylabel: "IU/L",
        series: [{ x, y: h.map(a => a[1]), color: C.lh, width: 2.4 }, { x, y: h.map(a => a[2]), color: C.fsh, width: 2 }] }; } },
    { f: (p, R, h) => { const x = h.map(a => a[0]), tx = tw(h);
      return { xmin: tx[0], xmax: tx[1], ymin: 0, ymax: 125, xlabel: T_(TX.td), ylabel: T_(L("% от нормата", "% of normal")),
        series: [{ x, y: h.map(a => a[3]), color: C.t, width: 2.4 }, { x, y: h.map(a => a[4]), color: C.sperm, width: 2 }] }; } }
  ];

  /*GEN:BEGIN*/
const tests=[
 {q:L("Кое отделяне на GnRH поддържа оста работеща?","Which pattern of GnRH release keeps the axis working?"),
  opts:[L("Постоянно ниво в кръвта","A constant level in the blood"),L("Импулси на всеки 5 min","Pulses every 5 min"),L("Един импулс дневно","One pulse a day"),L("Импулси на всеки 90–120 min","Pulses every 90–120 min")],a:3,lvl:"R",stg:1,
  why:[L("Постоянното ниво сваля рецепторите и спира оста — на това се крепи лечението с GnRH агонисти.","A constant level downregulates the receptors and shuts the axis down — this is what GnRH agonist therapy relies on."),
   L("Твърде често: рецепторите не успяват да се възстановят.","Too frequent: the receptors cannot recover."),
   L("Твърде рядко: нивата на LH и FSH падат.","Too rare: LH and FSH fall."),
   L("Вярно: импулсният ритъм е условието гонадотрофът да отговаря.","Correct: the pulsatile rhythm is what makes the gonadotroph respond.")],
  expl:L("Точно затова продължително действащите GnRH агонисти (гозерелин, леупролид) се използват, за да изключат оста при хормонозависим рак на простатата.","This is exactly why long-acting GnRH agonists (goserelin, leuprolide) are used to switch the axis off in hormone-dependent prostate cancer.")},
 {q:L("Коя клетка носи рецептора за LH?","Which cell carries the LH receptor?"),
  opts:[L("Клетката на Лайдиг","The Leydig cell"),L("Сперматогонията","The spermatogonium"),L("Миоидната клетка","The myoid cell"),L("Клетката на Сертоли","The Sertoli cell")],a:0,lvl:"R",stg:3,
  why:[L("Вярно: LH рецепторът е на клетката на Лайдиг и води към тестостерон.","Correct: the LH receptor is on the Leydig cell and leads to testosterone."),
   L("Зародишните клетки нямат рецептор нито за LH, нито за FSH — действието върху тях е през Сертоли.","Germ cells have receptors for neither LH nor FSH — the action on them goes through Sertoli cells."),
   L("Миоидните клетки изтласкват сперматозоидите, но не отговарят на LH.","Myoid cells propel the spermatozoa but do not respond to LH."),
   L("Клетката на Сертоли носи рецептора за FSH.","The Sertoli cell carries the FSH receptor.")],
  expl:L("Запомня се като две двойки: LH → Лайдиг → тестостерон; FSH → Сертоли → инхибин B и подкрепа на сперматогенезата.","Remember it as two pairs: LH → Leydig → testosterone; FSH → Sertoli → inhibin B and support of spermatogenesis.")},
 {q:L("Колко пъти тестостеронът в семенните каналчета надвишава серумния?","How many times does testosterone in the seminiferous tubules exceed the serum level?"),
  opts:[L("2–3 пъти","2–3 times"),L("Приблизително толкова","About the same"),L("1000 пъти","1000 times"),L("50–100 пъти","50–100 times")],a:3,lvl:"R",stg:4,
  why:[L("Твърде малко.","Too little."),
   L("Не: разликата е огромна и е необходима на мейозата.","No: the difference is large and meiosis needs it."),
   L("Надценено: такава разлика не е измервана.","Overstated: no such difference is measured."),
   L("Вярно: 400–600 nmol/L вътре срещу 10–35 nmol/L в кръвта.","Correct: 400–600 nmol/L inside against 10–35 nmol/L in blood.")],
  expl:L("Високото вътрешно ниво се поддържа само от съседните клетки на Лайдиг и от андроген-свързващия белтък на клетките на Сертоли.","The high internal level is maintained only by the neighbouring Leydig cells and by the androgen-binding protein of the Sertoli cells.")},
 {q:L("Мъж приема андроген отвън месеци наред. Какво показват изследванията?","A man has been taking an androgen from outside for months. What do the tests show?"),
  opts:[L("Нисък тестостерон с високи гонадотропини","Low testosterone with high gonadotropins"),L("Висок общ тестостерон, високи LH и FSH","High total testosterone, high LH and FSH"),L("Висок общ тестостерон, потиснати LH и FSH, занижена сперматогенеза","High total testosterone, suppressed LH and FSH, reduced spermatogenesis"),L("Всичко нормално","Everything normal")],a:2,lvl:"A",stg:4,
  why:[L("Това е картина на тестикуларен дефект.","That is the picture of a testicular defect."),
   L("Обратната връзка не допуска високи гонадотропини при висок андроген.","Feedback does not allow high gonadotropins alongside a high androgen level."),
   L("Вярно: серумното ниво е високо, но без LH вътретестикуларното пада до няколко процента и сперматогенезата спира.","Correct: the serum level is high, but without LH the intratesticular level falls to a few per cent and spermatogenesis stops."),
   L("Оста е ясно потисната.","The axis is clearly suppressed.")],
  expl:L("Затова при внесен отвън андроген тестисите намаляват и броят на сперматозоидите пада; възстановяването отнема от 3 до 12 месеца, защото един цикъл е 74 дни.","This is why with an androgen taken from outside the testes shrink and the sperm count falls; recovery takes 3 to 12 months, because one cycle is 74 days.")},
 {q:L("Нисък тестостерон с LH 28 IU/L и FSH 45 IU/L насочва към:","A low testosterone with LH 28 IU/L and FSH 45 IU/L points to:"),
  opts:[L("Централен (хипоталамо-хипофизен) дефект","A central (hypothalamic–pituitary) defect"),L("Тестикуларен дефект","A testicular defect"),L("Внесен отвън андроген","An androgen taken from outside"),L("Нормална находка","A normal finding")],a:1,lvl:"A",stg:8,
  why:[L("При централен дефект гонадотропините са ниски или неадекватно нормални.","In a central defect the gonadotropins are low or inappropriately normal."),
   L("Вярно: командата стига, но тестисът не отговаря — класическият пример е синдромът на Клайнфелтер.","Correct: the command arrives but the testis does not answer — the classic example is Klinefelter syndrome."),
   L("При него гонадотропините са потиснати, а общият тестостерон — висок.","There the gonadotropins are suppressed and total testosterone is high."),
   L("Стойностите са извън границите.","The values are outside the reference range.")],
  expl:L("Високият FSH при ниския инхибин B показва, че и каналчетата са увредени, не само клетките на Лайдиг.","The high FSH alongside the low inhibin B shows that the tubules are damaged too, not only the Leydig cells.")},
 {q:L("Кой хормон потиска избирателно FSH?","Which hormone selectively suppresses FSH?"),
  opts:[L("Тестостерон","Testosterone"),L("Активин","Activin"),L("Инхибин B","Inhibin B"),L("Естрадиол","Oestradiol")],a:2,lvl:"R",stg:7,
  why:[L("Тестостеронът забавя най-вече честотата на GnRH импулсите и влияе и на двата гонадотропина.","Testosterone mainly slows the GnRH pulse frequency and affects both gonadotropins."),
   L("Активинът прави обратното — повишава FSH.","Activin does the opposite — it raises FSH."),
   L("Вярно: инхибин B от клетките на Сертоли потиска специално FSH.","Correct: inhibin B from the Sertoli cells suppresses FSH in particular."),
   L("Естрадиолът действа на гонадотрофа, но не избирателно на FSH.","Oestradiol acts on the gonadotroph, but not selectively on FSH.")],
  expl:L("Затова FSH се вдига пръв при увреда на каналчетата: инхибин B пада, преди тестостеронът да се промени.","This is why FSH rises first when the tubules are damaged: inhibin B falls before testosterone changes.")},
 {q:L("Какво прави кръвно-тестикуларната бариера?","What does the blood–testis barrier do?"),
  opts:[L("Задържа сперматозоидите в лумена","Holds the spermatozoa in the lumen"),L("Отделя зреещите клетки от имунната система","Separates the maturing cells from the immune system"),L("Спира хормоните да влизат в каналчето","Keeps hormones out of the tubule"),L("Пази клетките на Лайдиг","Protects the Leydig cells")],a:1,lvl:"U",stg:5,
  why:[L("Сперматозоидите излизат свободно по лумена.","Spermatozoa leave freely along the lumen."),
   L("Вярно: плътните връзки между Сертоли клетките крият клетките след мейозата от имунната система, която иначе би ги разпознала като чужди.","Correct: tight junctions between Sertoli cells hide the post-meiotic cells from the immune system, which would otherwise read them as foreign."),
   L("Хормоните преминават — иначе FSH и тестостеронът не биха действали.","Hormones do pass — otherwise FSH and testosterone could not act."),
   L("Клетките на Лайдиг са извън бариерата.","Leydig cells are outside the barrier.")],
  expl:L("Клетките след мейозата носят хаплоиден набор и се появяват след установяването на имунния толеранс в кърмаческа възраст; затова нараняване на тестиса може да доведе до антиспермални антитела.","Post-meiotic cells carry a haploid set and appear after immune tolerance is established in infancy; this is why injury to the testis can lead to antisperm antibodies.")},
 {q:L("Колко дни трае пътят от сперматогония до зрял сперматозоид?","How many days does the path from spermatogonium to mature spermatozoon take?"),
  opts:[L("14 дни","14 days"),L("180 дни","180 days"),L("28 дни","28 days"),L("74 дни","74 days")],a:3,lvl:"R",stg:5,
  why:[L("Твърде кратко.","Too short."),
   L("Твърде дълго за един цикъл.","Too long for one cycle."),
   L("Това е приблизително един етап от трите.","That is roughly one of the three stages."),
   L("Вярно: 74 дни в каналчето, плюс 10–14 дни зреене в епидидима.","Correct: 74 days in the tubule, plus 10–14 days of maturation in the epididymis.")],
  expl:L("Този срок обяснява защо всяко лечение, което засяга сперматогенезата, показва резултат чак след три месеца.","This interval explains why any treatment that affects spermatogenesis shows its result only after three months.")},
 {q:L("Финастерид блокира 5α-редуктазата. Какво се променя?","Finasteride blocks 5α-reductase. What changes?"),
  opts:[L("И двата падат","Both fall"),L("И двата се вдигат","Both rise"),L("Тестостеронът пада, DHT остава","Testosterone falls, DHT stays"),L("DHT пада, тестостеронът остава","DHT falls, testosterone stays")],a:3,lvl:"A",stg:6,
  why:[L("Тестостеронът е субстратът, не продуктът.","Testosterone is the substrate, not the product."),
   L("Блокадата не повишава нито единия.","The block raises neither."),
   L("Обратното: ензимът е след тестостерона.","The other way round: the enzyme acts after testosterone."),
   L("Вярно: DHT пада със 60–70 %, а серумният тестостерон почти не се променя.","Correct: DHT falls by 60–70 % while serum testosterone barely changes.")],
  expl:L("Затова финастеридът работи при доброкачествена простатна хиперплазия и андрогенна алопеция — и двете зависят от DHT, а не от самия тестостерон.","This is why finasteride works in benign prostatic hyperplasia and androgenetic alopecia — both depend on DHT, not on testosterone itself.")},
 {q:L("Защо инхибиторът на ароматазата вдига тестостерона?","Why does an aromatase inhibitor raise testosterone?"),
  opts:[L("Маха част от обратната връзка и LH се вдига","It removes part of the feedback and LH rises"),L("Прави повече тестостерон в тестиса","It makes more testosterone in the testis"),L("Увеличава свързващите белтъци","It increases the binding proteins"),L("Забавя разграждането на тестостерона","It slows the breakdown of testosterone")],a:0,lvl:"U",stg:6,
  why:[L("Вярно: по-малко естрадиол означава по-слабо потискане на гонадотрофа; LH расте и клетките на Лайдиг работят повече.","Correct: less oestradiol means weaker suppression of the gonadotroph; LH rises and the Leydig cells work harder."),
   L("Ензимът не участва в синтеза на тестостерона.","The enzyme takes no part in testosterone synthesis."),
   L("Ароматазата не влияе на SHBG по този начин.","Aromatase does not affect SHBG this way."),
   L("Полуживотът на тестостерона не се променя.","The half-life of testosterone does not change.")],
  expl:L("Същото обяснява гинекомастията при висок андроген: част от него се ароматизира до естрадиол.","The same explains gynaecomastia with a high androgen level: part of it is aromatised to oestradiol.")},
 {q:L("Мъж с нисък тестостерон, LH 1,2 IU/L, FSH 1,6 IU/L и загуба на обонянието. Най-вероятно:","A man with low testosterone, LH 1.2 IU/L, FSH 1.6 IU/L and loss of smell. Most likely:"),
  opts:[L("Вроден централен дефект (синдром на Калман)","A congenital central defect (Kallmann syndrome)"),L("Внесен отвън андроген","An androgen taken from outside"),L("Късен хипогонадизъм","Late-onset hypogonadism"),L("Синдром на Клайнфелтер","Klinefelter syndrome")],a:0,lvl:"A",stg:8,
  why:[L("Вярно: GnRH невроните и обонятелните неврони имат общ път на миграция в зародишното развитие, затова двете вървят заедно.","Correct: GnRH neurons and olfactory neurons share a migration path in embryonic development, so the two go together."),
   L("Тогава общият тестостерон щеше да е висок.","Then total testosterone would be high."),
   L("При него LH е нормално или повишено, а обонянието не страда.","There LH is normal or raised, and smell is unaffected."),
   L("При Клайнфелтер гонадотропините са високи.","In Klinefelter the gonadotropins are high.")],
  expl:L("Лечението възстановява фертилността с гонадотропини или с импулсен GnRH, а не със самия тестостерон, който потиска оста още повече.","Treatment restores fertility with gonadotropins or pulsatile GnRH, not with testosterone itself, which suppresses the axis further.")},
 {q:L("Защо hCG поддържа сперматогенезата, а тестостеронът отвън — не?","Why does hCG maintain spermatogenesis while testosterone from outside does not?"),
  opts:[L("hCG е по-силен андроген","hCG is a stronger androgen"),L("hCG действа направо върху зародишните клетки","hCG acts directly on the germ cells"),L("hCG минава кръвно-тестикуларната бариера","hCG crosses the blood–testis barrier"),L("hCG действа през LH рецептора и вдига тестостерона вътре в тестиса","hCG acts through the LH receptor and raises testosterone inside the testis")],a:3,lvl:"A",stg:4,
  why:[L("hCG не е андроген, а гликопротеинов хормон.","hCG is not an androgen but a glycoprotein hormone."),
   L("Зародишните клетки нямат такива рецептори.","Germ cells have no such receptors."),
   L("Не бариерата е въпросът, а източникът на тестостерона.","The barrier is not the issue; the source of the testosterone is."),
   L("Вярно: той замества LH на клетките на Лайдиг, затова интратестикуларното ниво се връща към нормата.","Correct: it replaces LH on the Leydig cells, so the intratesticular level returns towards normal.")],
  expl:L("Затова при мъже, които искат да запазят фертилността си, към лечението с тестостерон добавят hCG.","This is why hCG is added to testosterone treatment in men who want to preserve their fertility.")},
 {q:L("Кое изследване показва най-рано увреда на семенните каналчета?","Which test shows damage to the seminiferous tubules earliest?"),
  opts:["LH",L("FSH и инхибин B","FSH and inhibin B"),L("Общ тестостерон","Total testosterone"),"DHT"],a:1,lvl:"U",stg:7,
  why:[L("LH се вдига, когато страдат клетките на Лайдиг.","LH rises when the Leydig cells suffer."),
   L("Вярно: инхибин B пада и FSH се вдига още докато тестостеронът е нормален.","Correct: inhibin B falls and FSH rises while testosterone is still normal."),
   L("Тестостеронът зависи от клетките на Лайдиг и се задържа нормален дълго.","Testosterone depends on the Leydig cells and stays normal for a long time."),
   L("DHT просто следва тестостерона.","DHT simply follows testosterone.")],
  expl:L("Затова при оценка на фертилността се измерват FSH и инхибин B, а обемът на тестиса се проверява с орхидометър.","This is why FSH and inhibin B are measured when fertility is assessed, and testicular volume is checked with an orchidometer.")},
];
const EXP=[
 {q:L("Избери „Внесен отвън андроген“ и гледай етап 4. Какво става с тестостерона вътре в тестиса?","Choose 'Androgen taken from outside' and watch stage 4. What happens to testosterone inside the testis?"),
  opts:[L("Вдига се заедно със серумния","It rises along with the serum level"),L("Пада до няколко процента от нормата","It falls to a few per cent of normal"),L("Не се променя","It does not change")],a:1,set:{"pre": "aas"},
  expl:L("Серумният тестостерон е над 45 nmol/L, но LH пада под 0,5 IU/L и клетките на Лайдиг спират. Вътре в каналчето остават под 10 % — сперматогенезата спира, а обемът на тестиса намалява.","Serum testosterone is above 45 nmol/L, but LH falls below 0.5 IU/L and the Leydig cells stop. Inside the tubule less than 10 % remains — spermatogenesis stops and testicular volume falls.")},
 {q:L("Остави същия пресет и вдигни hCG на 100 %. Сравни интратестикуларния тестостерон и броя на сперматозоидите.","Keep the same preset and raise hCG to 100 %. Compare intratesticular testosterone and the sperm count."),
  opts:[L("Нищо не се мени","Nothing changes"),L("Вътрешният тестостерон се връща към нормата и сперматогенезата тръгва","Internal testosterone returns towards normal and spermatogenesis restarts"),L("LH също се вдига","LH rises as well")],a:1,set:{"pre": "aas", "HCG": 100},
  expl:L("hCG се свързва със същия рецептор като LH, затова клетките на Лайдиг пак работят. LH остава потиснат — обратната връзка не се променя. Промяната в сперматозоидите идва чак след около три месеца, защото един цикъл е 74 дни.","hCG binds the same receptor as LH, so the Leydig cells work again. LH stays suppressed — the feedback does not change. The change in sperm appears only after about three months, because one cycle is 74 days.")},
 {q:L("Сравни пресетите „Тестикуларен дефект“ и „Централен дефект“. По кой показател се различават?","Compare the presets 'Testicular defect' and 'Central defect'. Which measurement separates them?"),
  opts:[L("По тестостерона","Testosterone"),L("По LH и FSH: високи при първия, ниски при втория","LH and FSH: high in the first, low in the second"),L("По обема на тестиса","Testicular volume")],a:1,set:{"pre": "prim"},
  expl:L("И в двата случая тестостеронът е нисък. Гонадотропините казват къде е повредата: високи означават, че командата стига, но тестисът не отговаря; ниски — че командата не тръгва. Това е първото разклонение във всеки алгоритъм за хипогонадизъм.","Testosterone is low in both. The gonadotropins say where the fault is: high means the command arrives but the testis does not answer; low means the command never starts. This is the first branch in every hypogonadism algorithm.")},
 {q:L("От нормата свали клетките на Сертоли на 5 %, без да пипаш клетките на Лайдиг. Какво показват изследванията?","From normal, lower the Sertoli cells to 5 % without touching the Leydig cells. What do the tests show?"),
  opts:[L("Всичко пада","Everything falls"),L("Тестостеронът е нормален, FSH е висок, инхибин B е нисък, сперматозоиди няма","Testosterone is normal, FSH is high, inhibin B is low, there are no sperm"),L("Само LH се вдига","Only LH rises")],a:1,set:{"pre": "norm", "SER": 5},
  expl:L("Двата етажа на тестиса се измерват поотделно: LH и тестостеронът проверяват клетките на Лайдиг, а FSH и инхибин B — каналчетата. Тук има мъж с нормален тестостерон и напълно нарушена сперматогенеза — класическата находка при синдром само на клетките на Сертоли.","The two floors of the testis are measured separately: LH and testosterone check the Leydig cells, FSH and inhibin B the tubules. Here is a man with normal testosterone and completely absent spermatogenesis — the classic finding in Sertoli-cell-only syndrome.")},
 {q:L("От нормата включи инхибитора на ароматазата. Защо LH и тестостеронът се вдигат?","From normal, switch the aromatase inhibitor on. Why do LH and testosterone rise?"),
  opts:[L("Ензимът прави тестостерон","The enzyme makes testosterone"),L("Естрадиолът пада и потиска по-слабо хипофизата","Oestradiol falls and suppresses the pituitary less"),L("Повече рецептори за LH","More LH receptors")],a:1,set:{"pre": "norm", "ARI": 1},
  expl:L("Естрадиолът е частта от обратната връзка, която действа най-силно върху самия гонадотроф. Като падне, LH се вдига и клетките на Лайдиг правят повече тестостерон. Обратното обяснява гинекомастията при висок андроген.","Oestradiol is the part of the feedback that acts most strongly on the gonadotroph itself. When it falls, LH rises and the Leydig cells make more testosterone. The reverse explains gynaecomastia with a high androgen level.")},
 {q:L("Избери „Късен хипогонадизъм“. С какво се различава от централния дефект?","Choose 'Late-onset hypogonadism'. How does it differ from a central defect?"),
  opts:[L("LH е също толкова ниско","LH is just as low"),L("LH е нормално или леко повишено при умерено нисък тестостерон","LH is normal or slightly raised with a moderately low testosterone"),L("Тестостеронът е нормален","Testosterone is normal")],a:1,set:{"pre": "age"},
  expl:L("С възрастта клетките на Лайдиг отговарят по-слабо, затова тестостеронът пада бавно (около 1 % на година след 35–40), а LH се вдига компенсаторно. Сперматогенезата се запазва по-дълго от хормоналната функция.","With age the Leydig cells respond less, so testosterone falls slowly (about 1 % a year after 35–40) while LH rises to compensate. Spermatogenesis is preserved longer than the hormonal function.")},
];
const gl=[
 {t:"GnRH",re:"GnRH|гонадолиберин",d:L("Гонадотропин-освобождаващ хормон от аркуатното ядро; отделя се на импулси през 90–120 min и по портални съдове стига до предния дял на хипофизата.","Gonadotropin-releasing hormone from the arcuate nucleus; released in pulses every 90–120 min and carried by portal vessels to the anterior pituitary.")},
 {t:"LH",re:"LH|лутеинизиращ хормон",d:L("Лутеинизиращ хормон от гонадотрофа (норма 1,5–9 IU/L); свързва се с Gs рецептора на клетката на Лайдиг и води до тестостерон.","Luteinising hormone from the gonadotroph (normal 1.5–9 IU/L); binds the Gs receptor of the Leydig cell and leads to testosterone.")},
 {t:"FSH",re:"FSH|фоликулостимулиращ",d:L("Фоликулостимулиращ хормон (норма 1,5–12 IU/L); действа на клетката на Сертоли и поддържа сперматогенезата; потиска се избирателно от инхибин B.","Follicle-stimulating hormone (normal 1.5–12 IU/L); acts on the Sertoli cell and supports spermatogenesis; selectively suppressed by inhibin B.")},
 {t:L("Клетка на Лайдиг","Leydig cell"),re:"клетк[аи]т?е? на Лайдиг|Лайдиг",d:L("Клетка в съединителната тъкан между каналчетата; под действие на LH прави тестостерон от холестерола (6–7 mg дневно).","A cell in the connective tissue between the tubules; under LH it makes testosterone from cholesterol (6–7 mg a day).")},
 {t:L("Клетка на Сертоли","Sertoli cell"),re:"клетк[аи]т?е? на Сертоли|Сертоли",d:L("Опорна клетка, която стига от базалната мембрана до лумена и носи 30–50 зародишни клетки; прави инхибин B и андроген-свързващия белтък.","A supporting cell that spans from the basement membrane to the lumen and carries 30–50 germ cells; it makes inhibin B and androgen-binding protein.")},
 {t:L("Интратестикуларен тестостерон","Intratesticular testosterone"),re:"интратестикуларен тестостерон|ITT",d:L("Нивото в семенните каналчета: 400–600 nmol/L, петдесет до сто пъти над серумното. Зависи само от LH и е условие за мейозата.","The level inside the seminiferous tubules: 400–600 nmol/L, fifty to a hundred times the serum level. It depends only on LH and is a condition for meiosis.")},
 {t:L("Инхибин B","Inhibin B"),re:"инхибин B|инхибин",d:L("Гликопротеин от клетките на Сертоли (норма 100–300 ng/L); потиска избирателно FSH и е ранен показател за състоянието на каналчетата.","A glycoprotein from the Sertoli cells (normal 100–300 ng/L); it selectively suppresses FSH and is an early marker of the state of the tubules.")},
 {t:L("Кръвно-тестикуларна бариера","Blood–testis barrier"),re:"кръвно-тестикуларна[та]* бариера",d:L("Плътните връзки между съседни клетки на Сертоли; отделят клетките след мейозата от имунната система и създават отделна среда в каналчето.","The tight junctions between neighbouring Sertoli cells; they separate the post-meiotic cells from the immune system and create a separate environment in the tubule.")},
 {t:L("Сперматогенеза","Spermatogenesis"),re:"сперматогенеза[та]*",d:L("Пътят сперматогония → сперматоцит → сперматида → сперматозоид: 74 дни в каналчето и 10–14 дни зреене в епидидима.","The path spermatogonium → spermatocyte → spermatid → spermatozoon: 74 days in the tubule and 10–14 days of maturation in the epididymis.")},
 {t:"DHT",re:"DHT|дихидротестостерон",d:L("Дихидротестостерон от 5α-редуктазата (норма 1,0–3,0 nmol/L); свързва се със същия рецептор три пъти по-здраво и отговаря за простатата и окосмяването.","Dihydrotestosterone from 5α-reductase (normal 1.0–3.0 nmol/L); it binds the same receptor three times more tightly and is responsible for the prostate and body hair.")},
 {t:L("Ароматаза","Aromatase"),re:"ароматаза[та]*|CYP19",d:L("Ензимът CYP19 превръща тестостерона в естрадиол — в мастната тъкан, клетките на Сертоли и мозъка; естрадиолът затваря растежните зони и носи част от обратната връзка.","The enzyme CYP19 converts testosterone to oestradiol — in adipose tissue, Sertoli cells and the brain; oestradiol closes the growth plates and carries part of the feedback.")},
 {t:L("Първичен хипогонадизъм","Primary hypogonadism"),re:"първичен хипогонадизъм|хипергонадотропен",d:L("Повредата е в самия тестис: тестостеронът е нисък, а LH и FSH са високи. Пример: синдром на Клайнфелтер (47,XXY), 1 на 600 мъже.","The fault is in the testis itself: testosterone is low while LH and FSH are high. Example: Klinefelter syndrome (47,XXY), 1 in 600 men.")},
 {t:L("Вторичен хипогонадизъм","Secondary hypogonadism"),re:"вторичен хипогонадизъм|хипогонадотропен",d:L("Повредата е над тестиса: тестостеронът е нисък при ниски или неадекватно нормални LH и FSH. Вроденият вариант със загуба на обонянието е синдром на Калман.","The fault is above the testis: testosterone is low with low or inappropriately normal LH and FSH. The congenital form with loss of smell is Kallmann syndrome.")},
 {t:"hCG",re:"hCG|хорионгонадотропин",d:L("Човешки хорионгонадотропин; свързва се със същия рецептор като LH, затова вдига интратестикуларния тестостерон и пази сперматогенезата.","Human chorionic gonadotropin; it binds the same receptor as LH, so it raises intratesticular testosterone and preserves spermatogenesis.")},
 {t:L("Орхидометър","Orchidometer"),re:"орхидометър|обем на тестиса",d:L("Броеница от елипсоиди за сравнение: обемът на тестиса при възрастен е 15–25 mL; под 5 mL е малък и твърд.","A string of ellipsoids for comparison: adult testicular volume is 15–25 mL; below 5 mL is small and firm.")},
];
/*GEN:END*/

  function view(main) {
    S.p = M.params0(); S.s = M.init(S.p); S.t = 0;
    const dot = (c, t) => `<span><i style="background:${c}"></i>${T_(t)}</span>`;
    const cfg = {
      key: ID, h2: L("Мъжка полова ос: регулация и сперматогенеза", "The male reproductive axis: regulation and spermatogenesis"),
      lead: L("Три етажа в една верига. Мести функцията на всеки етаж, добави андроген отвън или hCG и виж по кой показател се разпознава къде е повредата — и защо високият тестостерон в кръвта не означава висок тестостерон в тестиса.",
        "Three floors in one chain. Change the function of each floor, add an androgen from outside or hCG, and see which measurement tells you where the fault is — and why a high testosterone in the blood does not mean a high testosterone in the testis."),
      ch: 300, cw: 640, speed: 15, dtmax: 0.5, sl: SL.map(o => Object.assign({}, o, { unit: T_(o.unit) })), pre: PRE, exp: EXP, plots, recdt: 2, hmax: 600,
      init: p => { S.p = full(p); S.s = M.init(S.p); S.t = 0; return S.s; },
      step(s, p, dt) { S.p = full(p); if (!(dt > 0)) return; S.s = M.step(S.s, S.p, dt); S.t = S.s.t; },
      rec: () => { const d = M.derived(S.s, S.p); return [S.s.t, S.s.LH, S.s.FSH, d.supp, d.SCp]; },
      calc: () => null, stats: () => stats(), note: () => note(), draw,
      legend: dot(C.gnrh, L("GnRH", "GnRH")) + dot(C.lh, "LH") + dot(C.fsh, "FSH") + dot(C.t, L("тестостерон", "testosterone")) +
        dot(C.ley, L("клетка на Лайдиг", "Leydig cell")) + dot(C.sert, L("клетка на Сертоли", "Sertoli cell")) +
        dot(C.germ, L("зреещи клетки", "maturing cells")) + dot(C.sperm, L("зрели клетки", "mature cells"))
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
    title: L("Мъжка полова ос: регулация и сперматогенеза", "The male reproductive axis: regulation and spermatogenesis"),
    lead: L("Една верига с три етажа: хипоталамус, хипофиза и тестис. Горе работи импулсен часовник, в средата две клетки пращат два различни сигнала, а долу два вида клетки вършат две различни работи — хормон и зародишни клетки. Повредата на всеки етаж оставя различен отпечатък върху четири изследвания.",
      "One chain with three floors: hypothalamus, pituitary and testis. At the top a pulse clock runs, in the middle two cells send two different signals, and at the bottom two cell types do two different jobs — hormone and germ cells. A fault at each floor leaves a different mark on four blood tests."),
    adv: L("Guyton & Hall, 14 изд., гл. 81; Boron & Boulpaep, 3 изд., гл. 54; Endocrine Society Guideline 2018; WHO 2021",
      "Guyton & Hall, 14th ed., ch. 81; Boron & Boulpaep, 3rd ed., ch. 54; Endocrine Society Guideline 2018; WHO 2021"),
    secs: [
      { h: L("Цел", "Goal"), html: "<p>" + L("Да проследиш веригата GnRH → LH и FSH → клетки на Лайдиг и Сертоли → тестостерон, инхибин B и сперматогенеза; да обясниш защо интратестикуларният тестостерон е 50–100 пъти по-висок от серумния и какво следва от това; да разпознаваш по LH и FSH дали повредата е в тестиса или над него.",
        "To follow the chain GnRH → LH and FSH → Leydig and Sertoli cells → testosterone, inhibin B and spermatogenesis; to explain why intratesticular testosterone is 50–100 times the serum level and what follows from that; to tell from LH and FSH whether the fault is in the testis or above it.") + "</p>" },
      { h: L("Норма", "Normal values"), html: li([
        L("GnRH: един импулс на 90–120 min; само импулсното отделяне работи.", "GnRH: one pulse every 90–120 min; only pulsatile release works."),
        L("LH 1,5–9 IU/L; FSH 1,5–12 IU/L; полуживот на LH 20–60 min, на FSH 3–4 h.", "LH 1.5–9 IU/L; FSH 1.5–12 IU/L; half-life of LH 20–60 min, of FSH 3–4 h."),
        L("Общ тестостерон 10–35 nmol/L (300–1000 ng/dL), от него свободен около 2 %; дневна продукция 6–7 mg.", "Total testosterone 10–35 nmol/L (300–1000 ng/dL), of which about 2 % is free; daily production 6–7 mg."),
        L("В семенните каналчета 400–600 nmol/L — петдесет до сто пъти над серумното.", "In the seminiferous tubules 400–600 nmol/L — fifty to a hundred times the serum level."),
        L("DHT 1,0–3,0 nmol/L; естрадиол 40–160 pmol/L; инхибин B 100–300 ng/L.", "DHT 1.0–3.0 nmol/L; oestradiol 40–160 pmol/L; inhibin B 100–300 ng/L."),
        L("Обем на единия тестис 15–25 mL; концентрация на сперматозоидите ≥ 16 млн/mL (WHO 2021); цикълът е 74 дни плюс 10–14 дни в епидидима.", "Volume of one testis 15–25 mL; sperm concentration ≥ 16 mln/mL (WHO 2021); the cycle is 74 days plus 10–14 days in the epididymis.")]) },
      { h: L("Механизъм", "Mechanism"), html: li([
        L("<b>Часовникът.</b> GnRH невроните в аркуатното ядро се разреждат заедно на всеки 90–120 min и по портални съдове пращат GnRH право в предния дял. Постоянно ниво вместо импулси сваля рецепторите и спира оста — на това се крепи лечението с GnRH агонисти.",
          "<b>The clock.</b> GnRH neurons in the arcuate nucleus fire together every 90–120 min and send GnRH through portal vessels straight into the anterior lobe. A constant level instead of pulses downregulates the receptors and shuts the axis down — this is what GnRH agonist therapy relies on."),
        L("<b>Двата сигнала.</b> Гонадотрофът (10 % от клетките на предния дял) изхвърля LH и FSH. LH върви към клетките на Лайдиг, FSH — към клетките на Сертоли. Двата хормона имат обща α-верига и различна β-верига, която определя към кой рецептор отиват.",
          "<b>The two signals.</b> The gonadotroph (10 % of the anterior lobe cells) releases LH and FSH. LH goes to the Leydig cells, FSH to the Sertoli cells. The two hormones share an α chain and differ in the β chain, which decides which receptor they reach."),
        L("<b>Синтезът.</b> LH → Gs → цАМФ → протеин киназа A → StAR внася холестерола в митохондрията; CYP11A1, 3β-HSD, 17α-хидроксилазата и 17β-HSD го превръщат в тестостерон. Полуживотът му в кръвта е 10–20 min, 98 % е свързан със SHBG и албумин.",
          "<b>The synthesis.</b> LH → Gs → cAMP → protein kinase A → StAR carries cholesterol into the mitochondrion; CYP11A1, 3β-HSD, 17α-hydroxylase and 17β-HSD turn it into testosterone. Its half-life in blood is 10–20 min and 98 % is bound to SHBG and albumin."),
        L("<b>Високото вътрешно ниво.</b> Тестостеронът от съседните клетки на Лайдиг се задържа в каналчето от андроген-свързващия белтък на клетките на Сертоли. Мейозата иска това ниво; то зависи само от LH и не се вдига от андроген, внесен отвън.",
          "<b>The high internal level.</b> Testosterone from the neighbouring Leydig cells is held in the tubule by the androgen-binding protein of the Sertoli cells. Meiosis needs that level; it depends only on LH and is not raised by an androgen taken from outside."),
        L("<b>Сперматогенезата.</b> Клетката на Сертоли стига от базалната мембрана до лумена и носи 30–50 зародишни клетки. Плътните връзки между съседни Сертоли клетки правят кръвно-тестикуларната бариера: мейозата върви от вътрешната ѝ страна, скрита от имунната система. Продукцията е около 120 милиона клетки дневно.",
          "<b>Spermatogenesis.</b> A Sertoli cell spans from the basement membrane to the lumen and carries 30–50 germ cells. Tight junctions between neighbouring Sertoli cells form the blood–testis barrier: meiosis runs on its inner side, hidden from the immune system. Production is about 120 million cells a day."),
        L("<b>Двата края на пътя.</b> В прицелните тъкани 5α-редуктазата прави DHT (три пъти по-здраво свързване със същия рецептор), а ароматазата — естрадиол. DHT отговаря за простатата и окосмяването, естрадиолът — за затварянето на растежните зони и костната плътност.",
          "<b>The two ends of the path.</b> In the target tissues 5α-reductase makes DHT (three times tighter binding to the same receptor) and aromatase makes oestradiol. DHT is responsible for the prostate and body hair, oestradiol for closing the growth plates and for bone density.")]) },
      { h: L("Регулация", "Regulation"), html: li([
        L("Тестостеронът забавя честотата на GnRH импулсите в хипоталамуса; естрадиолът, получен от него, действа най-силно върху самия гонадотроф.", "Testosterone slows the GnRH pulse frequency in the hypothalamus; the oestradiol derived from it acts most strongly on the gonadotroph itself."),
        L("Инхибин B от клетките на Сертоли потиска избирателно FSH; активинът прави обратното. Затова FSH измерва каналчетата, а LH — клетките на Лайдиг.", "Inhibin B from the Sertoli cells selectively suppresses FSH; activin does the opposite. This is why FSH measures the tubules and LH the Leydig cells."),
        L("Пролактинът в излишък потиска GnRH импулсите — затова пролактиномът дава вторичен хипогонадизъм.", "Excess prolactin suppresses the GnRH pulses — this is why a prolactinoma causes secondary hypogonadism."),
        L("Тежко общо заболяване, недоспиване, глад и големи натоварвания също свалят честотата на импулсите; това е обратимо.", "Severe illness, sleep loss, starvation and heavy training also lower the pulse frequency; this is reversible."),
        L("hCG има същата α-верига и се свързва с LH рецептора: действа като дълготраен LH.", "hCG shares the α chain and binds the LH receptor: it acts as a long-lasting LH.")]) },
      { h: L("Клиника", "Clinical"), html: li([
        L("<b>Къде е повредата.</b> Нисък тестостерон с високи LH и FSH значи тестикуларен (първичен) дефект; нисък тестостерон с ниски или неадекватно нормални LH и FSH значи централен (вторичен). Това е първото разклонение във всеки алгоритъм.",
          "<b>Where the fault is.</b> Low testosterone with high LH and FSH means a testicular (primary) defect; low testosterone with low or inappropriately normal LH and FSH means a central (secondary) one. This is the first branch in every algorithm."),
        L("<b>Синдром на Клайнфелтер</b> (47,XXY, 1 на 600 мъже): малки твърди тестиси под 4 mL, висок FSH, неоткриваем инхибин B, често гинекомастия и висок ръст.",
          "<b>Klinefelter syndrome</b> (47,XXY, 1 in 600 men): small firm testes under 4 mL, high FSH, undetectable inhibin B, often gynaecomastia and tall stature."),
        L("<b>Синдром на Калман</b>: GnRH невроните не мигрират заедно с обонятелните — липса на пубертет и загуба на обонянието. Фертилността се възстановява с гонадотропини или импулсен GnRH, не с тестостерон.",
          "<b>Kallmann syndrome</b>: the GnRH neurons fail to migrate along with the olfactory ones — absent puberty and loss of smell. Fertility is restored with gonadotropins or pulsatile GnRH, not with testosterone."),
        L("<b>Андроген, внесен отвън</b>: висок общ тестостерон с потиснати LH и FSH, намален обем на тестисите и ниска или нулева концентрация на сперматозоиди; част от андрогена се ароматизира и дава гинекомастия. Възстановяването отнема 3–12 месеца.",
          "<b>An androgen taken from outside</b>: high total testosterone with suppressed LH and FSH, reduced testicular volume and a low or zero sperm concentration; part of the androgen is aromatised and causes gynaecomastia. Recovery takes 3–12 months."),
        L("<b>Лекарства по пътя</b>: финастеридът блокира 5α-редуктазата (DHT пада, тестостеронът остава) — за простатна хиперплазия и алопеция; инхибиторът на ароматазата сваля естрадиола и така вдига LH; GnRH агонистите изключват оста при хормонозависим рак на простатата.",
          "<b>Drugs along the path</b>: finasteride blocks 5α-reductase (DHT falls, testosterone stays) — for prostatic hyperplasia and alopecia; an aromatase inhibitor lowers oestradiol and thereby raises LH; GnRH agonists switch the axis off in hormone-dependent prostate cancer."),
        L("<b>Оценка на фертилността</b>: обем с орхидометър, FSH и инхибин B, спермограма. Всяка промяна се вижда чак след три месеца, защото един цикъл е 74 дни.",
          "<b>Assessing fertility</b>: volume with an orchidometer, FSH and inhibin B, semen analysis. Any change shows only after three months, because one cycle is 74 days.")]) }
    ],
    key: [
      L("GnRH е импулсен (на 90–120 min); постоянно ниво изключва оста.", "GnRH is pulsatile (every 90–120 min); a constant level switches the axis off."),
      L("LH → клетка на Лайдиг → тестостерон; FSH → клетка на Сертоли → инхибин B и подкрепа на сперматогенезата.", "LH → Leydig cell → testosterone; FSH → Sertoli cell → inhibin B and support of spermatogenesis."),
      L("В каналчетата тестостеронът е 50–100 пъти по-висок и зависи само от LH — затова андроген отвън спира сперматогенезата, а hCG я пази.", "In the tubules testosterone is 50–100 times higher and depends only on LH — this is why an androgen from outside stops spermatogenesis while hCG preserves it."),
      L("Инхибин B потиска избирателно FSH, затова FSH се вдига пръв при увредени каналчета.", "Inhibin B selectively suppresses FSH, so FSH rises first when the tubules are damaged."),
      L("Нисък тестостерон с високи LH и FSH — повредата е в тестиса; с ниски — над него.", "Low testosterone with high LH and FSH — the fault is in the testis; with low ones — above it."),
      L("Цикълът е 74 дни: всяка промяна в сперматогенезата се вижда чак след три месеца.", "The cycle is 74 days: any change in spermatogenesis shows only after three months.")
    ]
  };
  L("Мъжка полова ос: регулация и сперматогенеза — PhysioNova", "The male reproductive axis: regulation and spermatogenesis — PhysioNova");
  if (typeof zSection === "function") zSection(ID, { sec: "X", after: "menst", t: L("Мъжка полова ос: регулация и сперматогенеза", "The male reproductive axis: regulation and spermatogenesis") });
  zRegister(ID, { name: L("Мъжка полова ос", "Male reproductive axis"), view, book, tests, exp: EXP, gl, en: EN });
})();
