/* ===== cardio: Сърдечен цикъл и PV примка — модел, урок, тест, речник =====
   Спецификация: design/topics/cardio/spec.json. Източници: Guyton & Hall 14 изд., гл. 9; Suga & Sagawa 1974;
   Stergiopulos 1996; Burkhoff 2005; Westerhof 2009. Модел: еластанс, който се мени във времето (ЛК и ЛП),
   клапи като диоди с линейно съпротивление, 2-елементен Windkessel; явен Ойлер, dt = 1e-4 s. */
(function () {
  "use strict";
  const ID = "cardio";

  // ---------- МОДЕЛ (чист JS, без DOM) ----------
  // нормиран еластанс на ЛК (двоен Hill; Stergiopulos 1996), Tmax = 0,2 + 0,15·T s
  function act(tc, T) { const tn = Math.max(0, tc) / (0.2 + 0.15 * T), a = Math.pow(tn / 0.7, 1.9), b = Math.pow(tn / 1.17, 21.9); return (a / (1 + a)) / (1 + b); }
  const P0 = {
    HR: 72,        // /min
    Pv: 9.5,       // mmHg, налягане в белодробните вени (преднатоварване)
    Ees: 2.8,      // mmHg/mL, наклон на ESPVR (контрактилитет)
    R: 1.1,        // mmHg·s/mL, периферно съпротивление (следнатоварване)
    C: 1.2,        // mL/mmHg, комплайънс на аортата
    V0: 10,        // mL, обем при нулево налягане (ESPVR)
    A: 0.6,        // mmHg, мащаб на EDPVR
    k: 0.024,      // 1/mL, диастолна скованост
    Rav: 0.004,    // mmHg·s/mL, отворена аортна клапа (стеноза: 0,3)
    Rmv: 0.004,    // mmHg·s/mL, отворена митрална клапа
    Rmr: 1e9,      // mmHg·s/mL, обратно съпротивление на затворена митрална клапа (регургитация: 0,4)
    Rar: 1e9,      // mmHg·s/mL, обратно съпротивление на затворена аортна клапа (аортна регургитация: 0,6; spec_sounds)
    Vmvp: 0,       // mL, критичен обем на ЛК за пролапс на митралната клапа (0 = няма; MVP: 90)
    Rmvp: 1e9,     // mmHg·s/mL, обратно съпротивление на митралната клапа след пролапса (MVP: 3)
    Rpv: 0.03,     // mmHg·s/mL, белодробни вени → ЛП
    Ela_min: 0.15, Ela_max: 0.3, // mmHg/mL, еластанс на ЛП
    V0_la: 4,      // mL
    PR: 0.10,      // s, механично закъснение: предсърдното съкращение започва PR преди камерното (електричният PR ≈ 0,16 s; механиката изостава)
    Tas: 0.08,     // s, полупродължителност на предсърдната систола
    Pven: 5,       // mmHg, налягане на изтичане на системния кръг
    Rlx: 1         // кратно на τ на изоволуметричната релаксация (1 = норма ≈ 35 ms; 2 = забавена релаксация ≈ 70 ms)
  };
  const fresh = () => ({ Vmax: -1e9, Vmin: 1e9, Pmax: -1e9, Pmin: 1e9, Plvmax: -1e9, Plamax: -1e9, sumP: 0, sumPla: 0, n: 0, qr: 0, qr_ao: 0, qf: 0, sw: 0, Pes: 0,
    // събития и индекси за тоновете и шумовете (spec_sounds.json: events, sounds, levine_mapping)
    mvo0: -1, dPla0: 0, tM1: -1, tAO: -1, tAC: -1, PaoAC: 0, tMO: -1, tS3: -1, dec: 0, tS4: -1, dPA: 0, tCl: -1, ph6: 0,
    dPdt1: 0, Wej: 0, tWej: -1, Wmr: 0, War: 0, Wms: 0, WmsA: 0, WmsE: 0, gms: 0, nms: 0, Qmax: 0, qavm: 0, qmvm: 0, qE: 0, qA: 0 });
  const tACref = T => 0.202 + 0.154 * T; // s, нормално време на A2 при тази честота (права през модела, HR 40–180)
  const grade = (W, Wr) => (W > 0 ? Math.min(6, Math.max(0, 1 + 2.5 * Math.log10(W / Wr))) : 0); // Levine от мощността на струята
  const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
  // нормиране и момент на пика на еластанса за дадена честота
  function norm(s, p) { const T = 60 / p.HR; let em = 0, tp = 0; for (let t = 0; t < T; t += 1e-4) { const a = act(t, T); if (a > em) { em = a; tp = t; } } s.em = em; s.tpk = tp; s.HR = p.HR; }
  const W = {}; // работен обект (без заемане на памет във всяка стъпка)
  function inst(s, p, o) {
    // забавена релаксация: спадът на еластанса след пика се разтяга Rlx пъти (τ ≈ 35 ms в норма, ≈ 70 ms при хипертрофия; Nagueh 2016)
    const rl = p.Rlx || 1, te = rl === 1 || s.tc <= s.tpk ? s.tc : s.tpk + (s.tc - s.tpk) / rl;
    const T = 60 / p.HR, e = act(te, T) / s.em, Pd = p.A * (Math.exp(p.k * (s.V_lv - p.V0)) - 1);
    const P_lv = e * p.Ees * (s.V_lv - p.V0) + (1 - e) * Pd;
    const PR = Math.min(p.PR, 0.2 * T), Tas = Math.min(p.Tas, 0.13 * T); // при тахикардия AV закъснението и предсърдната систола се скъсяват
    const x = ((s.tc - (T - PR)) % T + T) % T, ea = x < 2 * Tas ? Math.pow(Math.sin(Math.PI * x / (2 * Tas)), 2) : 0;
    const P_la = (p.Ela_min + (p.Ela_max - p.Ela_min) * ea) * (s.V_la - p.V0_la);
    o.T = T; o.e_lv = e; o.e_la = ea; o.P_lv = P_lv; o.P_la = P_la;
    o.Q_pv = (p.Pv - P_la) / p.Rpv;
    o.Q_mv = P_la > P_lv ? (P_la - P_lv) / p.Rmv : (P_la - P_lv) / (s.V_lv < p.Vmvp ? Math.min(p.Rmr, p.Rmvp) : p.Rmr);
    o.Q_av = P_lv > s.P_ao ? (P_lv - s.P_ao) / p.Rav : (P_lv - s.P_ao) / p.Rar; // < 0 = аортна регургитация
    o.Q_out = (s.P_ao - p.Pven) / p.R;
    o.mv_open = P_la > P_lv ? 1 : 0; o.av_open = P_lv > s.P_ao ? 1 : 0;
    // фаза 1–7 (Guyton гл. 9); s.ej = имало е изтласкване в този цикъл, s.red = вече е бавно изтласкване
    let ph;
    if (o.av_open) ph = !s.av0 || s.tc - s.tAO < s.ejT / 3 ? 2 : 3; // бързо = първата трета на изтласкването (Guyton гл. 9)
    else if (o.mv_open) ph = ea > 0 ? 7 : (!s.mv0 || s.tc - s.tMO < (T - s.tMO) / 3 ? 5 : 6);
    else ph = s.ej ? 4 : 1; // затворени клапи: след изтласкване = релаксация, след пълнене = съкращение
    o.phase = ph;
    return o;
  }
  const M = {
    params0: () => Object.assign({}, P0),
    init(p) { const s = { tc: 0, V_lv: 120, V_la: 50, P_ao: 85, tMO: 0, mv0: 1, tAO: 0, av0: 0, ej: 0, ejT: 0.27, em: 1, tpk: 0.3, HR: 0, Plv1: NaN, Qmv1: NaN, c: fresh(), sum: {} }; norm(s, p); return s; },
    step(s, p, dt) {
      if (!(dt > 0)) return s;
      if (s.HR !== p.HR) norm(s, p);
      const i = inst(s, p, W), c = s.c, dV = dt * (i.Q_mv - i.Q_av);
      if (s.V_lv > c.Vmax) c.Vmax = s.V_lv; if (s.V_lv < c.Vmin) c.Vmin = s.V_lv;
      if (s.P_ao > c.Pmax) c.Pmax = s.P_ao; if (s.P_ao < c.Pmin) c.Pmin = s.P_ao;
      if (i.P_lv > c.Plvmax) c.Plvmax = i.P_lv; if (i.P_la > c.Plamax) c.Plamax = i.P_la;
      c.sumP += s.P_ao; c.sumPla += i.P_la; c.n++;
      if (i.Q_mv < 0) c.qr -= i.Q_mv * dt; if (i.Q_av < 0) c.qr_ao -= i.Q_av * dt; c.qf += i.Q_av * dt; c.sw -= i.P_lv * dV;
      // --- събития (преходи между две подстъпки) и мощност на струите ---
      const tc = s.tc, dPdt = (i.P_lv - s.Plv1) / dt, dQ = (i.Q_mv - s.Qmv1) / dt;
      if (c.mvo0 < 0) { c.mvo0 = i.mv_open; c.dPla0 = i.P_la - i.P_lv; }
      if (c.tM1 < 0) { if (c.mvo0) { if (!i.mv_open && s.mv0) c.tM1 = tc; } else if (i.phase === 1 && dPdt > 300) c.tM1 = tc; }
      if (i.phase === 1 && dPdt > c.dPdt1) c.dPdt1 = dPdt;
      if (i.av_open && !s.av0 && c.tAO < 0) c.tAO = tc;
      if (!i.av_open && s.av0 && c.tAC < 0) { c.tAC = tc; c.PaoAC = s.P_ao; }
      if (i.mv_open && !s.mv0 && c.tAC >= 0 && c.tMO < 0) c.tMO = tc;
      if (i.phase === 6) c.ph6 = 1;
      if (i.mv_open && i.e_la === 0 && c.tMO >= 0) { if (i.Q_mv > c.Qmax) c.Qmax = i.Q_mv; else if (-dQ > c.dec && i.Q_mv < c.Qmax) { c.dec = -dQ; c.tS3 = tc; } }
      if (i.mv_open && i.e_la > 0 && c.tAC >= 0 && dPdt > c.dPA) { c.dPA = dPdt; c.tS4 = tc; }
      if (p.Vmvp > 0 && c.tCl < 0 && i.av_open && s.V_lv <= p.Vmvp) c.tCl = tc;
      if (i.Q_av > 0) { const w = (i.P_lv - s.P_ao) * i.Q_av; if (w > c.Wej) { c.Wej = w; c.tWej = tc; } }
      else { const w = (s.P_ao - i.P_lv) * -i.Q_av; if (w > c.War) c.War = w; }
      if (i.Q_mv < 0) { const w = (i.P_lv - i.P_la) * -i.Q_mv; if (w > c.Wmr) c.Wmr = w; }
      else if (i.mv_open) { const w = (i.P_la - i.P_lv) * i.Q_mv; if (w > c.Wms) c.Wms = w; if (i.e_la > 0) { if (w > c.WmsA) c.WmsA = w; } else if (w > c.WmsE) c.WmsE = w; c.gms += i.P_la - i.P_lv; c.nms++; }
      if (i.Q_av > c.qavm) c.qavm = i.Q_av; if (i.Q_mv > c.qmvm) c.qmvm = i.Q_mv;
      if (i.mv_open && i.Q_mv > 0) { if (i.e_la > 0) { if (i.Q_mv > c.qA) c.qA = i.Q_mv; } else if (i.Q_mv > c.qE) c.qE = i.Q_mv; } // пикове на E и A (mL/s)
      s.Plv1 = i.P_lv; s.Qmv1 = i.Q_mv;
      if (i.mv_open && !s.mv0) { s.tMO = s.tc; s.ej = 0; } s.mv0 = i.mv_open;
      if (i.av_open && !s.av0) s.tAO = s.tc;
      if (!i.av_open && s.av0) { s.ejT = ((s.tc - s.tAO) % i.T + i.T) % i.T; c.Pes = i.P_lv; } s.av0 = i.av_open;
      if (i.av_open) s.ej = 1;
      s.V_lv += dV; s.V_la += dt * (i.Q_pv - i.Q_mv); s.P_ao += dt * (i.Q_av - i.Q_out) / p.C; s.tc += dt;
      if (s.tc >= i.T) {
        s.tc %= i.T; s.tMO = 0; s.tAO -= i.T;
        const SV = c.Vmax - c.Vmin;
        const T = i.T, ms = p.Rmv > 0.02, gal = !ms && c.ph6, mob = 1 / (1 + Math.max(0, p.Rav - 0.004) / 0.1), arf = p.Rar > 1e6 ? 1 : p.Rar / (p.Rar + 0.6);
        const snd = { RSV_ao: c.qr_ao, MVgrad_mean: c.nms ? c.gms / c.nms : 0,
          t_M1: c.tM1, t_AO: c.tAO, t_AC: c.tAC, t_MO: c.tMO, t_S3: c.tS3, t_S4: c.tS4, t_click: c.tCl, P_ao_AC: c.PaoAC, dec: c.dec, dPA: c.dPA, dPdt_max: c.dPdt1,
          dA2: (c.tAC - tACref(T)) * 1000, A2OS: (c.tMO - c.tAC) * 1000, S3_A2: (c.tS3 - c.tAC) * 1000, click_ms: c.tCl >= 0 ? (c.tCl - c.tAO) * 1000 : NaN,
          I_S1: Math.sqrt(Math.max(0, c.dPdt1) / 1275) * clamp(1 + c.dPla0 / 10, 0.5, 2), I_A2: (c.PaoAC / 119) * mob * arf,
          I_S3: gal ? clamp((c.dec - 15000) / 6000, 0, 1.5) : 0, I_S4: gal ? clamp((c.dPA - 90) / 100, 0, 1.5) : 0, I_OS: ms ? clamp(c.sumPla / c.n / 20, 0.3, 1.5) : 0,
          W_ej: c.Wej, W_mr: c.Wmr, W_ar: c.War, W_ms: ms ? c.Wms : 0,
          G_as: grade(c.Wej, 2000), G_mr: grade(c.Wmr, 2000), G_ar: grade(c.War, 2000), G_ms: ms ? grade(c.Wms, 4000) : 0,
          as_peak_frac: c.tAC > c.tAO && c.tWej >= 0 ? (c.tWej - c.tAO) / (c.tAC - c.tAO) : 0, ms_AE: c.WmsE > 0 ? c.WmsA / c.WmsE : 0, ph6: c.ph6, Qav_max: c.qavm, Qmv_max: c.qmvm, E_pk: c.qE, A_pk: c.qA, EA: c.qA > 0 ? c.qE / c.qA : NaN };
        s.sum = { EDV: c.Vmax, ESV: c.Vmin, SV, SVf: c.qf, RSV: c.qr, RF: (c.qr + c.qr_ao) / SV, EF: SV / c.Vmax, CO: c.qf * p.HR / 1000,
          SBP: c.Pmax, DBP: c.Pmin, PP: c.Pmax - c.Pmin, MAP: c.sumP / c.n, LVSP: c.Plvmax, LVEDP: i.P_lv,
          AVgrad: c.Plvmax - c.Pmax, Pla_max: c.Plamax, Pla_mean: c.sumPla / c.n, SW: c.sw, Ea: (c.Pes || c.Plvmax) / SV, Pes: c.Pes };
        Object.assign(s.sum, snd);
        s.c = fresh();
      }
      return s;
    },
    derived(s, p) { return Object.assign(inst(s, p, {}), s.sum); }
  };
  (window.__M = window.__M || {})[ID] = M;
  if (typeof zRegister !== "function" || typeof mkSim !== "function") return; // в Node спираме тук

  const T_ = x => (window.T ? window.T(x) : x), EN = (window.__EN = window.__EN || {}), L = (bg, en) => { if (en) EN[bg] = en; return bg; };
  const f = (v, d) => (Number.isFinite(v) ? (typeof fmt === "function" ? fmt(v, d) : v.toFixed(d)) : "—");
  const ZCc = (typeof ZC !== "undefined" ? ZC : { grn: "#495057", red: "#e03131", blue: "#1c7ed6", vio: "#9c36b5", teal: "#0c8599", gray: "#868e96", org: "#e8590c", pink: "#c2566b" });

  // ---------- СЪСТОЯНИЕ ----------
  const S = (window.__S = window.__S || {})[ID] = { p: M.params0(), s: null };
  S.s = M.init(S.p);

  const PRE = {
    norm: { n: L("Норма", "Normal"), set: {}, info: L("Покой, 72/min: EDV ≈ 120 mL, ESV ≈ 50 mL, ударен обем ≈ 70 mL, EF ≈ 0,58, аорта 120/80 mmHg, дебит ≈ 5 L/min (Guyton, гл. 9).", "Rest, 72/min: EDV ≈ 120 mL, ESV ≈ 50 mL, stroke volume ≈ 70 mL, EF ≈ 0.58, aorta 120/80 mmHg, output ≈ 5 L/min (Guyton, ch. 9).") },
    htn: { n: L("Хипертония (↑следнатоварване)", "Hypertension (↑afterload)"), set: { R: 1.8, C: 0.8 }, info: L("Периферното съпротивление е ↑ и аортата е по-скована. Камерата изтласква срещу ≈ 160 mmHg: изтласкването спира по-рано по ESPVR, ESV ↑ и ударният обем ↓.", "Peripheral resistance is ↑ and the aorta is stiffer. The ventricle ejects against ≈ 160 mmHg: ejection stops earlier on the ESPVR, ESV ↑ and stroke volume ↓.") },
    symp: { n: L("Симпатикус (↑контрактилитет)", "Sympathetic drive (↑contractility)"), set: { Ees: 4.2, HR: 90 }, info: L("Норадреналин през β1 рецепторите: ESPVR е по-стръмна (Ees 2,8 → 4,2 mmHg/mL) и честотата е 90/min. Камерата се изпразва по-пълно: ESV ↓, EF ↑, дебитът ↑.", "Noradrenaline via β1 receptors: the ESPVR is steeper (Ees 2.8 → 4.2 mmHg/mL) and the rate is 90/min. The ventricle empties more completely: ESV ↓, EF ↑, output ↑.") },
    as: { n: L("Аортна стеноза", "Aortic stenosis"), set: { Rav: 0.3 }, info: L("Аортният отвор е стеснен. За да мине кръвта, налягането в ЛК трябва да е много над аортното: градиент пик-пик ≈ 75 mmHg (тежка АС; ехо критерий: среден градиент ≥ 40 mmHg), LVSP ≈ 180 mmHg. Хронично: концентрична хипертрофия.", "The aortic orifice is narrowed. For blood to pass, LV pressure must be far above aortic pressure: peak-to-peak gradient ≈ 75 mmHg (severe AS; echo criterion: mean gradient ≥ 40 mmHg), LVSP ≈ 180 mmHg. Chronically: concentric hypertrophy.") },
    mr: { n: L("Митрална регургитация", "Mitral regurgitation"), set: { Rmr: 0.4 }, info: L("Митралната клапа не се затваря плътно. В систолата около половината от кръвта се връща в ЛП: ЛП се раздува (v-вълна), EF изглежда висока, но дебитът напред и аортното налягане (≈ 80/50 mmHg) падат. Няма изоволумични фази. В модела налягането в белодробните вени е фиксирано, затова v-вълната е малка; при остра тежка МР тя е много по-висока и се развива белодробен застой.", "The mitral valve does not close tightly. In systole about half of the blood flows back into the LA: the LA distends (v wave), EF looks high, but forward output and aortic pressure (≈ 80/50 mmHg) fall. There are no isovolumic phases. In the model pulmonary venous pressure is fixed, so the v wave is small; in acute severe MR it is much higher and pulmonary congestion develops.") },
    ar: { n: L("Аортна регургитация", "Aortic regurgitation"), set: {"Rar": 0.6, "k": 0.016}, snd: 1, info: L("Аортните платна не се затварят в диастолата; кръвта се връща в ЛК. Широко пулсово налягане, голяма разширена ЛК, ранен диастолен декресчендо шум в точката на Erb.", "Aortic leaflets do not coapt in diastole; blood returns to the LV. Wide pulse pressure, large dilated LV, early diastolic decrescendo murmur at Erb's point.") },
    ms: { n: L("Митрална стеноза", "Mitral stenosis"), set: {"Rmv": 0.08, "Pv": 22}, snd: 1, info: L("Стеснен митрален отвор: високо налягане в ЛП, силен S1, opening snap и нисък диастолен тътен с пресистолно усилване. Слушай с бел на върха.", "Narrowed mitral orifice: high LA pressure, loud S1, opening snap and a low diastolic rumble with presystolic accentuation. Listen with the bell at the apex.") },
    mvp: { n: L("Пролапс на митралната клапа", "Mitral valve prolapse"), set: {"Vmvp": 90, "Rmvp": 3}, snd: 1, info: L("Средносистолно щракане, последвано от късносистолен шум. Валсалва и изправяне приближават щракането към S1.", "Midsystolic click followed by a late systolic murmur. Valsalva and standing bring the click closer to S1.") },
    hf3: { n: L("Систолна СН (S3)", "Systolic heart failure (S3)"), set: {"Ees": 1.2, "Pv": 20}, snd: 1, info: L("Слаба, разширена камера с високо налягане на пълнене: ранното пълнене спира рязко и дава S3. S1 е тих.", "Weak, dilated ventricle with high filling pressure: early filling stops abruptly and produces S3. S1 is soft.") },
    stiff4: { n: L("Скована камера (S4)", "Stiff ventricle (S4)"), set: {"k": 0.032, "Pv": 10.5, "Rlx": 2.2, "Ela_max": 0.45}, snd: 1, info: L("Хипертрофирала ЛК с забавена релаксация (τ ≈ 2 пъти по-дълго): ранното пълнене (E) намалява, пълненето зависи от силното предсърдно съкращение (E/A < 1). То рязко вдига налягането в сковата камера и дава S4 точно преди S1.", "Hypertrophied LV with impaired relaxation (τ about twice as long): early filling (E) falls and filling depends on a strong atrial kick (E/A < 1). The kick raises pressure sharply in the stiff chamber and produces S4 just before S1.") }
  };
  const PH = [null,
    L("Изоволумично съкращение", "Isovolumic contraction"), L("Бързо изтласкване", "Rapid ejection"), L("Бавно изтласкване", "Reduced ejection"),
    L("Изоволумична релаксация", "Isovolumic relaxation"), L("Бързо пълнене", "Rapid filling"), L("Диастаза (бавно пълнене)", "Diastasis (slow filling)"), L("Предсърдна систола", "Atrial systole")];
  const PHN = [null,
    L("<b>Изоволумично съкращение</b>: митралната клапа току-що се е затворила (I тон), аортната още е затворена. Обемът не се мени, а налягането в ЛК расте до аортното.", "<b>Isovolumic contraction</b>: the mitral valve has just closed (first sound), the aortic valve is still closed. Volume does not change while LV pressure rises to aortic pressure."),
    L("<b>Бързо изтласкване</b>: P<sub>ЛК</sub> е над аортното и аортната клапа е отворена. Около 70% от ударния обем излиза в първата трета на изтласкването и разтяга аортата.", "<b>Rapid ejection</b>: P<sub>LV</sub> is above aortic pressure and the aortic valve is open. About 70% of the stroke volume leaves in the first third of ejection and distends the aorta."),
    L("<b>Бавно изтласкване</b>: камерата още изтласква, но по-слабо, отколкото кръвта изтича към периферията — аортното налягане вече пада.", "<b>Reduced ejection</b>: the ventricle still ejects, but less than flows out to the periphery — aortic pressure is already falling."),
    L("<b>Изоволумична релаксация</b>: аортната клапа се е затворила (II тон, инцизура). Двете клапи са затворени, налягането в ЛК пада при постоянен обем (ESV).", "<b>Isovolumic relaxation</b>: the aortic valve has closed (second sound, incisura). Both valves are closed and LV pressure falls at constant volume (ESV)."),
    L("<b>Бързо пълнене</b>: P<sub>ЛК</sub> е под P<sub>ЛП</sub>, митралната клапа е отворена и натрупаната в ЛП кръв нахлува в камерата.", "<b>Rapid filling</b>: P<sub>LV</sub> is below P<sub>LA</sub>, the mitral valve is open and the blood stored in the LA rushes into the ventricle."),
    L("<b>Диастаза</b>: наляганията в ЛП и ЛК почти са се изравнили и притокът е малък. Аортата се свива и поддържа диастолното налягане (Windkessel).", "<b>Diastasis</b>: LA and LV pressures have almost equalised and inflow is small. The aorta recoils and maintains diastolic pressure (Windkessel)."),
    L("<b>Предсърдна систола</b>: ЛП се съкращава (a-вълна) и добавя около 20% от пълненето. Камерата достига крайния диастолен обем.", "<b>Atrial systole</b>: the LA contracts (a wave) and adds about 20% of filling. The ventricle reaches its end-diastolic volume.")];

  const PH_MR = { 1: L("Съкращение с регургитация", "Contraction with regurgitation"), 4: L("Релаксация с регургитация", "Relaxation with regurgitation") };
  const PHN_MR = {
    1: L("<b>Съкращение с регургитация</b>: аортната клапа още е затворена, но митралната не държи — кръвта се връща в ЛП и обемът на ЛК пада още преди изтласкването. Истинска изоволумична фаза няма.", "<b>Contraction with regurgitation</b>: the aortic valve is still closed but the mitral valve leaks — blood flows back into the LA and LV volume falls even before ejection. There is no true isovolumic phase."),
    4: L("<b>Релаксация с регургитация</b>: аортната клапа се е затворила, а през митралната още тече кръв назад към ЛП, докато P<sub>ЛК</sub> е над P<sub>ЛП</sub>.", "<b>Relaxation with regurgitation</b>: the aortic valve has closed, but blood still flows back through the mitral valve into the LA while P<sub>LV</sub> is above P<sub>LA</sub>.")
  };

  // ---------- 2D: Wiggers диаграма + PV примка от кръгов буфер ----------
  const NB = 1400, B = { t: new Float32Array(NB), plv: new Float32Array(NB), pao: new Float32Array(NB), pla: new Float32Array(NB), v: new Float32Array(NB), ph: new Uint8Array(NB), ms: new Float32Array(NB), md: new Float32Array(NB), mc: new Float32Array(NB), qa: new Float32Array(NB), i: 0, n: 0, last: -1 };
  let ref = null; // предишна примка (сиво) за сравнение след смяна на пресета
  function bufReset() { if (B.n > 50) ref = loopPts(); B.i = 0; B.n = 0; B.last = -1; MK.i = 0; MK.n = 0; PL.c = null; }
  function bufPush(t, s, d) { const k = B.i; B.t[k] = t; B.plv[k] = d.P_lv; B.pao[k] = s.P_ao; B.pla[k] = d.P_la; B.v[k] = s.V_lv; B.ph[k] = d.phase;
    const P = S.full || S.p, m = s.sum || {}; B.qa[k] = d.Q_av > 0 && m.Qav_max > 0 ? Math.sqrt(Math.min(1, d.Q_av / m.Qav_max)) : 0;
    murm(s, P, d, s.tc); let a = 0, b = 0, c = 0; const si = siteI();
    for (let j = 0; j < MUR.length; j++) { const v = SND.lv[j] * MUR[j].g[si] * chestK(MUR[j].c) * 0.35; if (MUR[j].cl === "sys") a += v * v; else if (MUR[j].cl === "dia") b += v * v; else c += v * v; }
    B.ms[k] = Math.sqrt(a); B.md[k] = Math.sqrt(b); B.mc[k] = Math.sqrt(c);
    B.i = (k + 1) % NB; if (B.n < NB) B.n++; }
  function each(fromT, fn) { for (let j = 0; j < B.n; j++) { const k = (B.i - B.n + j + NB) % NB; if (B.t[k] >= fromT) fn(k); } }
  function loopPts() { const T = 60 / S.p.HR, tn = B.t[(B.i - 1 + NB) % NB], x = [], y = []; each(tn - T, k => { x.push(B.v[k]); y.push(B.plv[k]); }); return { x, y }; }
  const css = (v, d) => { try { return getComputedStyle(document.documentElement).getPropertyValue(v).trim() || d; } catch (e) { return d; } };

  function draw(g, p, R, t, dt, s) {
    const cw = 640, ch = 440, x0 = 52, x1 = cw - 14, yP0 = 18, yP1 = 210, yV0 = 232, yV1 = 326;
    const ink = css("--ink", "#1D1D1F"), mut = css("--muted", "#5E5E63"), line = css("--line", "rgba(29,29,31,.12)");
    g.clearRect(0, 0, cw, ch); g.font = "12px Commissioner, sans-serif"; g.lineWidth = 1;
    if (!B.n) return;
    const T = 60 / S.p.HR, tn = B.t[(B.i - 1 + NB) % NB], t0 = tn - T;
    const X = tt => x0 + (tt - t0) / T * (x1 - x0), Pmax = Math.max(140, Math.ceil(((s.sum && s.sum.LVSP) || 120) / 20) * 20 + 20);
    const YP = v => yP1 - v / Pmax * (yP1 - yP0), YV = v => yV1 - (v - 20) / 160 * (yV1 - yV0);
    // ленти на фазите (сиви тонове)
    let pk = -1, px = x0;
    each(t0, k => { const ph = B.ph[k], xx = X(B.t[k]); if (ph !== pk) { if (pk > 0) { g.fillStyle = (pk === 1 || pk === 4) ? "rgba(73,80,87,.13)" : (pk <= 3 ? "rgba(134,142,150,.09)" : "rgba(0,0,0,0)"); g.fillRect(px, yP0, xx - px, 436 - yP0); } pk = ph; px = xx; } });
    if (pk > 0) { g.fillStyle = (pk === 1 || pk === 4) ? "rgba(73,80,87,.13)" : (pk <= 3 ? "rgba(134,142,150,.09)" : "rgba(0,0,0,0)"); g.fillRect(px, yP0, x1 - px, 436 - yP0); }
    // мрежа и оси
    g.strokeStyle = line; g.fillStyle = mut; g.textAlign = "right"; g.textBaseline = "middle";
    for (let v = 0; v <= Pmax; v += 40) { g.beginPath(); g.moveTo(x0, YP(v)); g.lineTo(x1, YP(v)); g.stroke(); g.fillText(v, x0 - 6, YP(v)); }
    for (const v of [50, 150]) { g.beginPath(); g.moveTo(x0, YV(v)); g.lineTo(x1, YV(v)); g.stroke(); g.fillText(v, x0 - 6, YV(v)); }
    g.save(); g.translate(13, (yP0 + yP1) / 2); g.rotate(-Math.PI / 2); g.textAlign = "center"; g.fillText(T_(L("налягане, mmHg", "pressure, mmHg")), 0, 0); g.restore();
    g.save(); g.translate(13, (yV0 + yV1) / 2); g.rotate(-Math.PI / 2); g.textAlign = "center"; g.fillText("mL", 0, 0); g.restore();
    const curve = (arr, Y, col, w) => { g.strokeStyle = col; g.lineWidth = w; g.beginPath(); let st = 0; each(t0, k => { const xx = X(B.t[k]), yy = Y(arr[k]); if (!st) { g.moveTo(xx, yy); st = 1; } else g.lineTo(xx, yy); }); g.stroke(); };
    curve(B.pao, YP, ZCc.blue, 2.2); curve(B.pla, YP, ZCc.vio, 2); curve(B.plv, YP, ZCc.red, 2.4); curve(B.v, YV, ZCc.teal, 2.2);
    // маркер „сега“
    g.strokeStyle = ink; g.lineWidth = 1.2; g.setLineDash([4, 3]); g.beginPath(); g.moveTo(x1, yP0); g.lineTo(x1, 436); g.stroke(); g.setLineDash([]);
    drawPCG(g, X, t0, tn, T, x0, x1, 334, 438);
    // надписи на кривите (вдясно, без застъпване)
    const d = inst(s, S.full || S.p, {}), labs = [[YP(d.P_lv), ZCc.red, L("ЛК", "LV")], [YP(s.P_ao), ZCc.blue, L("аорта", "aorta")], [YP(d.P_la), ZCc.vio, L("ЛП", "LA")]].map(l => (l[0] = Math.min(yP1 - 6, l[0] - 8), l)).sort((a, b) => b[0] - a[0]);
    for (let j = 1; j < labs.length; j++) if (labs[j - 1][0] - labs[j][0] < 14) labs[j][0] = labs[j - 1][0] - 14;
    g.textAlign = "right"; g.font = "600 12px Commissioner, sans-serif";
    labs.forEach(([y, c, tx]) => { g.fillStyle = c; g.fillText(T_(tx), x1 - 6, y); });
    g.fillStyle = ZCc.teal; g.fillText(T_(L("обем ЛК", "LV volume")), x1 - 6, YV(s.V_lv) - 10);
    g.fillStyle = ink; g.textAlign = "left"; g.font = "600 13px Commissioner, sans-serif"; g.fillText(T_((S.full || S.p).Rmr < 1e6 && (d.phase === 1 || d.phase === 4) ? PH_MR[d.phase] : PH[d.phase]), x0 + 4, yP0 + 8);
  }

  const plots = [{
    h: 230,
    f: (p, R, h, s) => {
      const P = S.full || S.p, lp = loopPts(), EDV = (s.sum && s.sum.EDV) || 120, ESV = (s.sum && s.sum.ESV) || 50, LVSP = (s.sum && s.sum.LVSP) || 120;
      const vx = [], es = [], ed = []; for (let v = P.V0; v <= 220; v += 5) { vx.push(v); es.push(P.Ees * (v - P.V0)); ed.push(P.A * (Math.exp(P.k * (v - P.V0)) - 1)); }
      const ser = [];
      if (ref && ref.x.length) ser.push({ x: ref.x, y: ref.y, color: ZCc.gray, width: 1.4, dash: [3, 3] });
      ser.push({ x: vx, y: es, color: ZCc.gray, width: 1.6, dash: [6, 4] }, { x: vx, y: ed, color: ZCc.grn || "#495057", width: 1.6, dash: [6, 4] },
        { x: [ESV, EDV], y: [LVSP, 0], color: ZCc.blue, width: 1.2, dash: [2, 3] }, { x: lp.x, y: lp.y, color: ZCc.red, width: 2.4 },
        { x: [s.V_lv - 1.5, s.V_lv + 1.5], y: [inst(s, P, {}).P_lv, inst(s, P, {}).P_lv], color: css("--ink", "#1D1D1F"), width: 7 });
      return { xmin: 0, xmax: 220, ymin: 0, ymax: Math.max(160, Math.ceil((LVSP + 20) / 20) * 20), xlabel: L("обем ЛК, mL", "LV volume, mL"), ylabel: L("P ЛК, mmHg", "LV P, mmHg"), series: ser };
    }
  }];

  const SL = [
    { k: "HR", label: L("Сърдечна честота HR", "Heart rate HR"), min: 40, max: 180, step: 1, value: 72, unit: "/min", hint: L("норма 60–80/min; при тахикардия се скъсява главно диастолата", "normal 60–80/min; tachycardia mainly shortens diastole") },
    { k: "Pv", label: L("Налягане на пълнене Pv", "Filling pressure Pv"), min: 3, max: 25, step: 0.5, value: 9.5, d: 1, unit: "mmHg", hint: L("преднатоварване: налягане в белодробните вени", "preload: pulmonary venous pressure") },
    { k: "Ees", label: L("Контрактилитет Ees", "Contractility Ees"), min: 1, max: 5, step: 0.1, value: 2.8, d: 1, unit: "mmHg/mL", hint: L("наклон на ESPVR; ↑ при симпатикус и инотропи", "ESPVR slope; ↑ with sympathetic drive and inotropes") },
    { k: "R", label: L("Периферно съпротивление R", "Peripheral resistance R"), min: 0.5, max: 2.5, step: 0.05, value: 1.1, d: 2, unit: "mmHg·s/mL", hint: L("следнатоварване; норма ≈ 1,1", "afterload; normal ≈ 1.1") },
    { k: "C", label: L("Комплайънс на аортата C", "Aortic compliance C"), min: 0.5, max: 3, step: 0.1, value: 1.2, d: 1, unit: "mL/mmHg", hint: L("↓ с възрастта (скована аорта → по-голямо пулсово налягане)", "↓ with age (stiff aorta → wider pulse pressure)") }
  ];

  const exp = [
    { q: L("Вдигни налягането на пълнене Pv до 16 mmHg (↑преднатоварване). Какво става с ударния обем и крайно-систолния обем?", "Raise the filling pressure Pv to 16 mmHg (↑preload). What happens to stroke volume and end-systolic volume?"),
      opts: [L("SV ↑, ESV се променя малко", "SV ↑, ESV changes little"), L("SV ↓, ESV ↑", "SV ↓, ESV ↑"), L("SV не се променя", "SV does not change")], a: 0, set: { pre: "norm", sl: { Pv: 16 } },
      expl: L("Франк–Старлинг: EDV расте (≈120 → ≈150 mL). ESV расте малко (≈52 → ≈62 mL), защото по-високото аортно налягане спира изтласкването малко по-рано, но SV расте много повече (≈71 → ≈90 mL). Примката се разширява надясно.", "Frank–Starling: EDV rises (≈120 → ≈150 mL). ESV rises a little (≈52 → ≈62 mL), because the higher aortic pressure stops ejection slightly earlier, but SV rises much more (≈71 → ≈90 mL). The loop widens to the right.") },
    { q: L("Включи „Хипертония“. Как се променя PV примката?", "Select “Hypertension”. How does the PV loop change?"),
      opts: [L("По-висока и по-тясна: ESV ↑, SV ↓", "Taller and narrower: ESV ↑, SV ↓"), L("По-ниска и по-широка", "Lower and wider"), L("Само се измества наляво", "It only shifts to the left")], a: 0, set: { pre: "htn" },
      expl: L("Камерата изтласква срещу ≈160 mmHg. Изтласкването свършва по-рано по ESPVR: ESV ≈67 mL, SV ≈60 mL, EF ≈0,47.", "The ventricle ejects against ≈160 mmHg. Ejection ends earlier on the ESPVR: ESV ≈67 mL, SV ≈60 mL, EF ≈0.47.") },
    { q: L("Включи „Симпатикус“. Какво става с ESPVR и ESV?", "Select “Sympathetic drive”. What happens to the ESPVR and ESV?"),
      opts: [L("ESPVR е по-стръмна, ESV ↓, EF ↑", "ESPVR is steeper, ESV ↓, EF ↑"), L("ESPVR е по-полегата, ESV ↑", "ESPVR is flatter, ESV ↑"), L("EDPVR става по-стръмна", "EDPVR becomes steeper")], a: 0, set: { pre: "symp" },
      expl: L("Ees расте (2,8 → 4,2 mmHg/mL): камерата се изпразва по-пълно (ESV ≈42 mL, EF ≈0,62), а с по-високата честота CO става ≈6 L/min.", "Ees rises (2.8 → 4.2 mmHg/mL): the ventricle empties more completely (ESV ≈42 mL, EF ≈0.62), and with the higher rate CO becomes ≈6 L/min.") },
    { q: L("Включи „Аортна стеноза“ и гледай Wiggers диаграмата. Какво се вижда по време на изтласкването?", "Select “Aortic stenosis” and watch the Wiggers diagram. What do you see during ejection?"),
      opts: [L("P_ЛК е много над P_аорта — градиент", "P_LV is far above P_aorta — a gradient"), L("P_аорта е над P_ЛК", "P_aorta is above P_LV"), L("Двете криви съвпадат", "The two curves coincide")], a: 0, set: { pre: "as" },
      expl: L("LVSP ≈180 mmHg при аортно ≈105 mmHg: градиент ≈75 mmHg. Струята през тесния отвор е бърза, а ударният обем леко пада.", "LVSP ≈180 mmHg with aortic ≈105 mmHg: a gradient of ≈75 mmHg. The jet through the narrow orifice is fast and stroke volume falls slightly.") },
    { q: L("Включи „Митрална регургитация“. Какво става с налягането в ЛП и с дебита напред?", "Select “Mitral regurgitation”. What happens to LA pressure and forward output?"),
      opts: [L("P_ЛП ↑ (v-вълна), дебитът напред ↓", "P_LA ↑ (v wave), forward output ↓"), L("P_ЛП ↓, дебитът ↑", "P_LA ↓, output ↑"), L("Без промяна", "No change")], a: 0, set: { pre: "mr" },
      expl: L("В систолата около половината от SV (RF ≈0,5) се връща в ЛП: върхът на P_ЛП расте (≈9 → ≈12 mmHg), а CO пада (≈5 → ≈3,3 L/min), въпреки че EF изглежда висока (≈0,78).", "In systole about half of SV (RF ≈0.5) flows back into the LA: peak P_LA rises (≈9 → ≈12 mmHg) and CO falls (≈5 → ≈3.3 L/min), although EF looks high (≈0.78).") },
    { q: L("Пусни пресета „Аортна стеноза“ и гледай ФКГ при издишване. В какъв ред идват компонентите на S2?", "Run the Aortic stenosis preset and watch the PCG in expiration. In what order do the S2 components come?"),
      opts: [L("A2, после P2 (нормален ред)", "A2 then P2 (normal order)"), L("P2, после A2 (обърнато разцепване)", "P2 then A2 (reversed splitting)"), L("Единичен тон, без промяна", "A single sound, unchanged")], a: 1, set: {"pre": "as"},
      expl: L("Изтласкването на ЛК се удължава и A2 закъснява с ≈ 40 ms (dA2 в отчета). При издишване P2 идва преди A2. При вдишване P2 се измества по-късно и двата тона се сливат: парадоксално разцепване.", "LV ejection is prolonged and A2 is delayed by ≈ 40 ms (dA2 in the readout). In expiration P2 comes before A2. On inspiration P2 moves later and the two merge: paradoxical splitting.") },
    { q: L("Пусни „Митрална стеноза“, после вдигни HR до 110/min. Какво става с интервала A2–OS и с тътена?", "Run Mitral stenosis, then raise HR to 110/min. What happens to the A2–OS interval and the rumble?"),
      opts: [L("A2–OS се скъсява, тътенът се усилва", "A2–OS shortens, the rumble gets louder"), L("A2–OS се удължава, тътенът изчезва", "A2–OS lengthens, the rumble disappears"), L("Нищо не се променя", "Nothing changes")], a: 0, set: {"pre": "ms", "sl": {"HR": 110}},
      expl: L("Диастолата се скъсява и налягането в ЛП расте: клапата се отваря по-рано (A2–OS ≈ 85 → 71 ms), а градиентът и потокът растат, затова тътенът е по-силен (G ≈ 1,3 → 1,9). Затова тахикардията (и мъжденето) се понася зле при MS.", "Diastole shortens and LA pressure rises: the valve opens earlier (A2–OS ≈ 85 → 71 ms), and the gradient and flow increase, so the rumble is louder (G ≈ 1.3 → 1.9). This is why tachycardia (and AF) is poorly tolerated in MS.") },
    { q: L("Пусни „Пролапс на митралната клапа“ и маневрата „Валсалва / изправяне“. Накъде се мести щракането?", "Run Mitral valve prolapse with the Valsalva / standing manoeuvre. Which way does the click move?"),
      opts: [L("Към S1 (по-рано)", "Toward S1 (earlier)"), L("Към S2 (по-късно)", "Toward S2 (later)"), L("Изчезва", "It disappears")], a: 0, set: {"pre": "mvp", "sl": {"Pv": 5}},
      expl: L("По-малкото пълнене (EDV ≈ 87 mL) значи, че камерата е под критичния обем още в началото на изтласкването. Щракането идва веднага след S1, а шумът е по-дълъг. При клякане (Pv 14) щракането отива ≈ 89 ms след отварянето на аортната клапа.", "Less filling (EDV ≈ 87 mL) means the ventricle is below the critical volume from the start of ejection. The click comes right after S1 and the murmur is longer. With squatting (Pv 14) the click moves to ≈ 89 ms after aortic valve opening.") },
    { q: L("Пусни „Систолна СН (S3)“ и слушай на върха с бел. Къде е допълнителният тон?", "Run Systolic heart failure (S3) and listen at the apex with the bell. Where is the extra sound?"),
      opts: [L("Точно преди S1", "Just before S1"), L("≈ 120 ms след S2, в края на бързото пълнене", "≈ 120 ms after S2, at the end of rapid filling"), L("Между S1 и S2", "Between S1 and S2")], a: 1, set: {"pre": "hf3"},
      expl: L("S3 съвпада с рязкото спиране на ранния приток (A2–S3 ≈ 120 ms в модела). Тонът е нисък, затова е по-ясен с бела. Пресетът дава и S4 (високо налягане на пълнене); при „Скована камера“ има само S4, точно преди S1.", "S3 coincides with abrupt deceleration of early inflow (A2–S3 ≈ 120 ms in the model). It is low-pitched, so it is clearer with the bell. This preset also gives S4 (high filling pressure); the Stiff ventricle preset has only S4, just before S1.") }
  ];


  // ---------- ТОНОВЕ И ШУМОВЕ (design/topics/cardio/spec_sounds.json) ----------
  // Събитията (M1, AO, AC, MO, щракане) идват от модела в реално време; S3, S4 и P2 — по времената от предишния цикъл (s.sum).
  // Дясното сърце (T1, P2, десни шумове) е приближение: закъснение спрямо левите събития + дишане.
  const SITES = [
    { k: "aortic", n: L("Аортна", "Aortic"), w: L("II междуребрие, десен стернален ръб", "2nd right intercostal space, right sternal border"), x: 205, y: 75 },
    { k: "pulmonic", n: L("Пулмонална", "Pulmonic"), w: L("II междуребрие, ляв стернален ръб", "2nd left intercostal space, left sternal border"), x: 287, y: 75 },
    { k: "erb", n: L("Erb", "Erb"), w: L("III междуребрие, ляв стернален ръб", "3rd left intercostal space, left sternal border"), x: 292, y: 128 },
    { k: "tricuspid", n: L("Трикуспидална", "Tricuspid"), w: L("IV–V междуребрие, долен ляв стернален ръб", "4th–5th left intercostal space, lower left sternal border"), x: 275, y: 222 },
    { k: "mitral", n: L("Митрална (връх)", "Mitral (apex)"), w: L("V междуребрие, медиоклавикуларна линия вляво", "5th left intercostal space, midclavicular line"), x: 362, y: 252 }
  ];
  // gain по точки [aortic, pulmonic, erb, tricuspid, mitral] (spec ui.points.gain: 1 най-добро място, 0,6 съседно, 0,3 останалите; ирадиация 0,5)
  const COL = { ink: "#1D1D1F", right: "#7950f2", gal: "#0c8599", clk: "#e8590c", sys: "#e03131", dia: "#1c7ed6", cont: "#9c36b5" };
  const TONES = [
    { k: "M1", lab: "S1", b: [30, 150], c: 60, dur: 60, rel: 1, col: "ink", g: [0.5, 0.5, 0.6, 0.8, 1] },
    { k: "T1", lab: "", b: [30, 150], c: 70, dur: 50, rel: 0.6, col: "right", right: 1, g: [0.3, 0.3, 0.6, 1, 0.6] },
    { k: "A2", lab: "A2", b: [50, 250], c: 100, dur: 40, rel: 0.9, col: "ink", g: [1, 0.8, 0.7, 0.5, 0.5] },
    { k: "P2", lab: "P2", b: [50, 250], c: 110, dur: 35, rel: 0.9, col: "right", right: 1, g: [0.3, 1, 0.6, 0.3, 0.2] },
    { k: "S3", lab: "S3", b: [20, 70], c: 40, dur: 50, rel: 0.4, col: "gal", g: [0.3, 0.3, 0.3, 0.6, 1] },
    { k: "S4", lab: "S4", b: [20, 60], c: 35, dur: 50, rel: 0.35, col: "gal", g: [0.3, 0.3, 0.3, 0.6, 1] },
    { k: "EC", lab: "EC", b: [100, 400], c: 200, dur: 15, rel: 0.6, col: "clk", g: [1, 0.6, 0.6, 0.6, 1] },
    { k: "ECp", lab: "EC", b: [100, 400], c: 200, dur: 15, rel: 0.6, col: "clk", right: 1, g: [0.3, 1, 0.6, 0.3, 0.3] },
    { k: "OS", lab: "OS", b: [80, 300], c: 150, dur: 30, rel: 0.7, col: "clk", g: [0.3, 0.3, 0.6, 1, 0.8] },
    { k: "C", lab: "C", b: [100, 400], c: 220, dur: 15, rel: 0.6, col: "clk", g: [0.3, 0.3, 0.3, 0.6, 1] },
    { k: "PK", lab: "PK", b: [60, 200], c: 110, dur: 40, rel: 0.7, col: "gal", g: [0.3, 0.3, 0.6, 1, 1] },
    { k: "TP", lab: "TP", b: [30, 100], c: 60, dur: 40, rel: 0.5, col: "gal", g: [0.3, 0.3, 0.3, 0.6, 1] }
  ];
  const TI = {}; TONES.forEach((t, i) => (TI[t.k] = i));
  // шумове: b = лента (Hz), cl = систолен / диастолен / непрекъснат, g = gain по точки
  const MUR = [
    { k: "INN", n: L("Функционален систолен шум", "Innocent systolic murmur"), b: [80, 200], cl: "sys", g: [0.6, 1, 1, 0.6, 0.3] },
    { k: "AS", n: L("Аортна стеноза", "Aortic stenosis"), b: [100, 400], cl: "sys", g: [1, 0.6, 0.6, 0.3, 0.5] },
    { k: "MR", n: L("Митрална регургитация", "Mitral regurgitation"), b: [150, 400], cl: "sys", g: [0.2, 0.2, 0.3, 0.4, 1] },
    { k: "AR", n: L("Аортна регургитация", "Aortic regurgitation"), b: [200, 500], cl: "dia", g: [0.8, 0.6, 1, 0.6, 0.5] },
    { k: "MS", n: L("Митрална стеноза", "Mitral stenosis"), b: [30, 120], cl: "dia", g: [0.15, 0.15, 0.15, 0.3, 1] },
    { k: "AF", n: L("Austin Flint", "Austin Flint"), b: [30, 120], cl: "dia", g: [0.15, 0.15, 0.15, 0.3, 1] },
    { k: "TR", n: L("Трикуспидална регургитация", "Tricuspid regurgitation"), b: [150, 400], cl: "sys", right: 1, g: [0.3, 0.3, 0.6, 1, 0.5] },
    { k: "TS", n: L("Трикуспидална стеноза", "Tricuspid stenosis"), b: [40, 150], cl: "dia", right: 1, g: [0.3, 0.3, 0.5, 1, 0.4] },
    { k: "PS", n: L("Пулмонална стеноза", "Pulmonary stenosis"), b: [100, 400], cl: "sys", right: 1, g: [0.6, 1, 0.6, 0.3, 0.3] },
    { k: "PR", n: L("Пулмонална регургитация", "Pulmonary regurgitation"), b: [150, 450], cl: "dia", right: 1, g: [0.5, 1, 1, 0.5, 0.3] },
    { k: "VSD", n: L("Камерен септален дефект", "Ventricular septal defect"), b: [150, 500], cl: "sys", g: [0.5, 0.6, 1, 1, 0.6] },
    { k: "ASD", n: L("Предсърден септален дефект", "Atrial septal defect"), b: [80, 250], cl: "sys", g: [0.3, 1, 0.6, 0.3, 0.3] },
    { k: "PDA", n: L("Персистиращ дуктус артериозус", "Patent ductus arteriosus"), b: [50, 400], cl: "cont", g: [0.5, 1, 0.6, 0.3, 0.3] },
    { k: "HOCM", n: L("Хипертрофична обструктивна кардиомиопатия", "Hypertrophic obstructive cardiomyopathy"), b: [100, 350], cl: "sys", g: [0.3, 0.3, 0.6, 1, 1] }
  ];
  const MI = {}; MUR.forEach((m, i) => { MI[m.k] = i; m.c = Math.sqrt(m.b[0] * m.b[1]); m.Q = Math.min(2, Math.max(0.8, 1.2 * m.c / (m.b[1] - m.b[0]))); });
  const CLN = { sys: L("систолен", "systolic"), dia: L("диастолен", "diastolic"), cont: L("непрекъснат", "continuous") };
  // „Само звук“: пороци извън модела на лявото сърце
  const XTRA = [
    ["", L("няма", "none")], ["VSD", L("Камерен септален дефект (VSD)", "Ventricular septal defect (VSD)")], ["ASD", L("Предсърден септален дефект (ASD)", "Atrial septal defect (ASD)")],
    ["PDA", L("Персистиращ дуктус (PDA)", "Patent ductus arteriosus (PDA)")], ["TR", L("Трикуспидална регургитация", "Tricuspid regurgitation")], ["TS", L("Трикуспидална стеноза", "Tricuspid stenosis")],
    ["PS", L("Пулмонална стеноза", "Pulmonary stenosis")], ["PR", L("Пулмонална регургитация", "Pulmonary regurgitation")], ["GS", L("Graham Steell (PR + белодробна хипертония)", "Graham Steell (PR + pulmonary hypertension)")],
    ["HOCM", L("Хипертрофична обструктивна КМП", "Hypertrophic obstructive CMP")], ["PK", L("Перикарден удар", "Pericardial knock")], ["TP", L("Tumor plop (миксом)", "Tumor plop (myxoma)")],
    ["LBBB", L("Ляв бедрен блок", "Left bundle branch block")], ["RBBB", L("Десен бедрен блок", "Right bundle branch block")], ["PH", L("Белодробна хипертония (силен P2)", "Pulmonary hypertension (loud P2)")],
    ["YOUNG", L("Млад човек / спортист (S3)", "Young person / athlete (S3)")]
  ];
  const SPLIT = { phys: [15, 30, L("физиологично", "physiologic")], wide: [45, 25, L("широко", "wide")], fixed: [50, 5, L("фиксирано", "fixed")], paradox: [15, 30, L("парадоксално", "paradoxical")] };
  const MAN = {
    none: { n: L("няма", "none") },
    insp: { n: L("Вдишване", "Inspiration") },
    valsalva: { n: L("Валсалва / изправяне", "Valsalva / standing"), f: (o, p) => { o.Pv = Math.max(3, p.Pv - 4.5); o.HR = Math.min(180, p.HR + 15); } },
    squat: { n: L("Клякане / вдигане на краката", "Squatting / leg raise"), f: (o, p) => { o.Pv = Math.min(25, p.Pv + 4); o.R = p.R * 1.2; } },
    grip: { n: L("Хандгрип", "Handgrip"), f: (o, p) => { o.R = p.R * 1.45; o.HR = Math.min(180, p.HR + 8); } },
    amyl: { n: L("Амилнитрит", "Amyl nitrite"), f: (o, p) => { o.R = p.R * 0.65; o.HR = Math.min(180, p.HR + 18); } },
    llat: { n: L("Ляв страничен декубитус", "Left lateral decubitus") },
    fwd: { n: L("Наведен напред, издишване", "Leaning forward, expiration") }
  };
  // препоръчана точка и слушалка за пресет / звук
  const REC = { as: ["aortic", "dia"], mr: ["mitral", "dia"], ar: ["erb", "dia"], ms: ["mitral", "bell"], mvp: ["mitral", "dia"], hf3: ["mitral", "bell"], stiff4: ["mitral", "bell"],
    VSD: ["erb", "dia"], ASD: ["pulmonic", "dia"], PDA: ["pulmonic", "dia"], TR: ["tricuspid", "dia"], TS: ["tricuspid", "bell"], PS: ["pulmonic", "dia"], PR: ["pulmonic", "dia"], GS: ["pulmonic", "dia"],
    HOCM: ["tricuspid", "dia"], PK: ["mitral", "dia"], TP: ["mitral", "bell"], LBBB: ["pulmonic", "dia"], RBBB: ["pulmonic", "dia"], PH: ["pulmonic", "dia"], YOUNG: ["mitral", "bell"] };
  const SND = { site: 4, chest: "dia", resp: "auto", man: "none", x: "", vol: 0.7, rt: 0, r: 0, lv: new Float32Array(MUR.length), Gm: new Float32Array(MUR.length) };
  const siteI = () => SND.site;
  const chestK = c => (SND.chest === "bell" ? (c <= 150 ? 1 : 150 / c) : (c >= 120 ? 1 : Math.pow(c / 120, 1.2)));
  const respNow = t => (SND.man === "insp" || SND.resp === "in" ? 1 : SND.resp === "ex" ? 0 : (1 - Math.cos(2 * Math.PI * t / 4)) / 2);
  const splitMode = () => (SND.x === "ASD" ? "fixed" : SND.x === "PS" || SND.x === "RBBB" ? "wide" : SND.x === "LBBB" ? "paradox" : "phys");
  const ampG = G => (G >= 1 ? Math.pow(10, 0.3 * (G - 3)) : 0); // +6 dB на степен; G < 1 не се чува
  // множител на маневрите „само звук“ (ляв декубитус, наведен напред)
  function manK(key) {
    if (SND.man === "llat" && SND.site === 4 && (key === "S3" || key === "S4" || key === "MS" || key === "AF")) return 1.5;
    if (SND.man === "fwd" && (SND.site === 1 || SND.site === 2) && (key === "AR" || key === "PR")) return 1.5;
    return 1;
  }
  // гъвкав клас „отваряне/затваряне на дясното сърце“ — Carvallo: десните ×(1 + 0,4·resp), левите ×(1 − 0,1·resp)
  const respK = (right, r) => (right ? 1 + 0.4 * r : 1 - 0.1 * r);

  // обвивка на шумовете a(t)·A(G) в момента (без gain по точка); пише SND.lv и SND.Gm
  function murm(s, P, d, tc) {
    const m = s.sum || {}, lv = SND.lv, Gm = SND.Gm, r = SND.r, x = SND.x; lv.fill(0); Gm.fill(0);
    if (!m.EDV) return;
    const Wej = d.Q_av > 0 ? (d.P_lv - s.P_ao) * d.Q_av : 0, Wmr = d.Q_mv < 0 ? (d.P_lv - d.P_la) * -d.Q_mv : 0, War = d.Q_av < 0 ? (s.P_ao - d.P_lv) * -d.Q_av : 0;
    const Wms = d.Q_mv > 0 && d.mv_open ? (d.P_la - d.P_lv) * d.Q_mv : 0, sq = (w, pk) => (pk > 0 && w > 0 ? Math.min(1, Math.sqrt(w / pk)) : 0);
    const set = (k, G, a) => { const i = MI[k]; Gm[i] = G; lv[i] = ampG(G) * a * respK(MUR[i].right, r) * manK(k); };
    set(P.Rav > 0.02 ? "AS" : "INN", m.G_as, sq(Wej, m.W_ej));
    set("MR", m.G_mr, sq(Wmr, m.W_mr));
    set("AR", m.G_ar, sq(War, m.W_ar));
    if (P.Rmv > 0.02) set("MS", m.G_ms, sq(Wms, m.W_ms));
    const fAF = clamp((m.RSV_ao - 40) / 30, 0, 1), qmv = d.Q_mv > 0 && d.mv_open && m.Qmv_max > 0 ? Math.min(1, d.Q_mv / m.Qmv_max) : 0;
    if (fAF > 0) set("AF", 1 + fAF, qmv);
    if (!x) return;
    const T = 60 / P.HR, ramp = (t, a, b) => Math.max(0, Math.min(1, (t - a) / 0.02, (b - t) / 0.02));
    const qav = d.Q_av > 0 && m.Qav_max > 0 ? Math.sqrt(Math.min(1, d.Q_av / m.Qav_max)) : 0;
    if (x === "TR") set("TR", 2.5, ramp(tc, (m.t_M1 || 0) + 0.025, PL.tP2));
    else if (x === "TS") set("TS", 1.5, qmv);
    else if (x === "PS") set("PS", 3, B.n > 10 ? B.qa[(B.i - 10 + NB) % NB] : 0); // форма на изтласкването, 30 ms по-късно
    else if (x === "PR" || x === "GS") set("PR", x === "GS" ? 2.5 : 2, tc > PL.tP2 ? Math.exp(-(tc - PL.tP2) / 0.15) : 0);
    else if (x === "VSD") set("VSD", 4 + 20 * Math.log10(Math.sqrt(P.R / 1.1)) / 6, d.P_lv > 25 && (d.phase <= 4) ? clamp((d.P_lv - 25) / Math.max(1, m.LVSP - 25), 0, 1) : 0);
    else if (x === "ASD") set("ASD", 2, sq(Wej, m.W_ej));
    else if (x === "PDA") set("PDA", 3, clamp((s.P_ao - (10 + 15 * d.e_lv)) / Math.max(1, m.SBP - 10), 0, 1));
    else if (x === "HOCM") {
      const F = clamp(1 + (55 - m.ESV) / 20, 0.3, 2), u = d.av_open && s.ejT > 0 ? (tc - s.tAO) / s.ejT : -1;
      set("HOCM", 3 + 20 * Math.log10(F) / 6, u >= 0 && u <= 1 ? (u < 0.6 ? u / 0.6 : (1 - u) / 0.4) : 0);
    }
    void T;
  }

  // ---------- събития за тоновете ----------
  const MKN = 64, MK = { t: new Float64Array(MKN), k: new Uint8Array(MKN), a: new Float32Array(MKN), i: 0, n: 0 };
  const PL = { c: null, fM1: 0, fAO: 0, fAC: 0, fMO: 0, fCl: 0, tS3: -1, tS4: -1, tP2: 9, fS3: 0, fS4: 0, fP2: 0, I3: 0, I4: 0, a2p2: 0 };
  // ключ, време в моделните секунди (tsim), относителна сила
  function fire(key, tt, I) {
    if (!(I > 0)) return;
    const i = TI[key], t = TONES[i], a = I * t.rel * respK(t.right, SND.r) * manK(key);
    const k = MK.i; MK.t[k] = tt; MK.k[k] = i; MK.a[k] = a; MK.i = (k + 1) % MKN; if (MK.n < MKN) MK.n++;
    AU.hit(i, tt, a * t.g[siteI()]);
  }
  function events(s, P, tsim) {
    const c = s.c, m = s.sum || {}, tc = s.tc, x = SND.x, r = SND.r;
    if (PL.c !== c) { // нов цикъл: планирай S3, S4 и P2 по предишния цикъл
      PL.c = c; PL.fM1 = PL.fAO = PL.fAC = PL.fMO = PL.fCl = PL.fS3 = PL.fS4 = PL.fP2 = 0;
      const T = 60 / P.HR, sp = SPLIT[splitMode()], ex = x === "LBBB" ? 0.05 : 0;
      let tP2 = tACref(T) + (sp[0] + sp[1] * r) / 1000;
      if (m.t_AC > 0) { const a2 = m.t_AC - 0.005 * r + ex; tP2 = clamp(tP2, a2 - 0.1, a2 + 0.1); PL.a2p2 = (tP2 - a2) * 1000; }
      PL.tP2 = tP2; PL.tS3 = m.t_S3; PL.tS4 = m.t_S4;
      PL.I3 = m.I_S3 || 0; if (x === "YOUNG" && P.Rmv <= 0.02 && m.ph6) PL.I3 = Math.max(PL.I3, 0.4);
      PL.I4 = m.I_S4 || 0;
    }
    if (!PL.fM1 && c.tM1 >= 0) { PL.fM1 = 1; fire("M1", tsim, m.I_S1 || 1); fire("T1", tsim + (x === "RBBB" ? 0.055 : 0.025), 1); }
    if (!PL.fAO && c.tAO >= 0) {
      PL.fAO = 1;
      if (P.Rav > 0.02 && P.Rav <= 0.2) fire("EC", tsim + 0.02, 1);
      if (x === "PS") fire("ECp", tsim + 0.01 - 0.015 * r, 1 - 0.7 * r);
    }
    if (!PL.fAC && c.tAC >= 0) {
      PL.fAC = 1; const ex = x === "LBBB" ? 0.05 : 0;
      fire("A2", tsim - 0.005 * r + ex, m.I_A2 || 1);
      if (x === "PK") fire("PK", tsim + 0.1, 1);
      if (x === "TP") fire("TP", tsim + 0.11, 1);
    }
    if (!PL.fMO && c.tMO >= 0) { PL.fMO = 1; if (P.Rmv > 0.02) fire("OS", tsim, m.I_OS || 0.5); }
    if (!PL.fCl && c.tCl >= 0) { PL.fCl = 1; if (P.Vmvp > 0) fire("C", tsim, 1); }
    if (!PL.fP2 && tc >= PL.tP2) { PL.fP2 = 1; fire("P2", tsim, 0.5 * (x === "PH" || x === "GS" ? 2 : x === "PS" ? 0.4 : 1)); }
    if (!PL.fS3 && PL.tS3 > 0 && tc >= PL.tS3) { PL.fS3 = 1; fire("S3", tsim, PL.I3); }
    if (!PL.fS4 && PL.tS4 > 0 && tc >= PL.tS4) { PL.fS4 = 1; fire("S4", tsim, PL.I4); }
  }

  // ---------- Web Audio (създава се само при докосване на „Слушай“) ----------
  const LAT = 0.06;
  // Записи: CirCor DigiScope Phonocardiogram Dataset (PhysioNet), ODC-BY 1.0 — вж. site/snd/credits.json.
  // s1/s2: по 6 удара в слотове от 0,3 s; tex_*: безшевни текстури с период 2 s (файлът е 2 периода + 0,3 s).
  const SMP = { s1: "snd/cardio_s1.mp3", s2: "snd/cardio_s2.mp3", harsh: "snd/cardio_tex_harsh.mp3", blow: "snd/cardio_tex_blow.mp3", dia: "snd/cardio_tex_dia.mp3", body: "snd/cardio_tex_body.mp3" };
  const SLOT = 0.3, TPER = 2;
  let RAW = null; // Promise с ArrayBuffer-ите (тегли се веднъж)
  const fetchRaw = () => RAW || (RAW = Promise.all(Object.entries(SMP).map(([k, u]) => fetch(u).then(r => { if (!r.ok) throw new Error(u + " " + r.status); return r.arrayBuffer(); }).then(b => [k, b]))).catch(e => { RAW = null; throw e; }));
  const decode = (ctx, ab) => new Promise((res, rej) => { const p = ctx.decodeAudioData(ab.slice(0), res, rej); if (p && p.then) p.then(res, rej); });
  // кой запис и как се пуска: тон → [буфер, playbackRate, филтър (тип, Hz), продължителност s]
  const TMAP = { M1: ["s1", 1], T1: ["s1", 1.05], A2: ["s2", 1], P2: ["s2", 1.06], S3: ["s1", 0.62, "lowpass", 80, 0.2], S4: ["s1", 0.66, "lowpass", 70, 0.18],
    EC: ["s2", 1.3, "highpass", 140, 0.07], ECp: ["s2", 1.3, "highpass", 140, 0.07], OS: ["s2", 1.2, "highpass", 130, 0.09], C: ["s2", 1.35, "highpass", 150, 0.06],
    PK: ["s2", 0.85, "lowpass", 220, 0.14], TP: ["s1", 0.7, "lowpass", 100, 0.16] };
  // шум → [текстура, playbackRate, филтър, Hz, Q]
  const MMAP = { INN: ["blow", 0.8, "bandpass", 150, 0.5], AS: ["harsh", 1, "bandpass", 220, 0.5], MR: ["blow", 1, "highpass", 140, 0.6], AR: ["dia", 1.1, "highpass", 180, 0.6],
    MS: ["harsh", 0.5, "lowpass", 140, 0.7], AF: ["harsh", 0.55, "lowpass", 140, 0.7], TR: ["blow", 0.95, "highpass", 130, 0.6], TS: ["harsh", 0.6, "lowpass", 170, 0.7],
    PS: ["harsh", 1.05, "bandpass", 220, 0.5], PR: ["dia", 1, "highpass", 150, 0.6], VSD: ["harsh", 1.15, "highpass", 150, 0.6], ASD: ["blow", 0.8, "bandpass", 160, 0.5],
    PDA: ["harsh", 0.9, "bandpass", 180, 0.4], HOCM: ["harsh", 1, "bandpass", 200, 0.5] };
  const AU = {
    ctx: null, on: 0, w0: 0, t0: 0, last: -1, smp: null, err: null,
    start() {
      const AC = typeof window !== "undefined" && (window.AudioContext || window.webkitAudioContext); if (!AC) return false;
      // iOS/iPadOS: Web Audio е „ambient“ и мълчи при тих режим на телефона; сесия „playback“ + кратък <audio> в същото докосване го отключват
      try { if (navigator.audioSession) navigator.audioSession.type = "playback"; } catch (e) { /* */ }
      try { if (!this.unl) { const sr0 = 8000, n0 = 800, b0 = new ArrayBuffer(44 + n0 * 2), v = new DataView(b0), ws = (o, t) => { for (let i = 0; i < t.length; i++) v.setUint8(o + i, t.charCodeAt(i)); };
        ws(0, "RIFF"); v.setUint32(4, 36 + n0 * 2, true); ws(8, "WAVEfmt "); v.setUint32(16, 16, true); v.setUint16(20, 1, true); v.setUint16(22, 1, true); v.setUint32(24, sr0, true); v.setUint32(28, sr0 * 2, true); v.setUint16(32, 2, true); v.setUint16(34, 16, true); ws(36, "data"); v.setUint32(40, n0 * 2, true);
        const el = new Audio(URL.createObjectURL(new Blob([b0], { type: "audio/wav" }))); el.loop = true; el.setAttribute("playsinline", ""); this.unl = el; }
        const pp = this.unl.play(); if (pp && pp.catch) pp.catch(() => { /* */ }); } catch (e) { /* */ }
      const ctx = new AC(); this.ctx = ctx; try { const r0 = ctx.resume(); if (r0 && r0.catch) r0.catch(() => { /* */ }); } catch (e) { /* */ }
      ctx.onstatechange = () => { if (this.ctx === ctx && this.on && ctx.state !== "running" && !document.hidden) this.need = 1; };
      const sr = ctx.sampleRate; this.smp = null; this.err = null;
      const comp = ctx.createDynamicsCompressor(); comp.threshold.value = -18; comp.ratio.value = 4;
      const an = ctx.createAnalyser(); an.fftSize = 2048; this.an = an; this.buf = new Float32Array(an.fftSize);
      const master = ctx.createGain(); master.gain.value = 0.5 * SND.vol; this.master = master;
      const f1 = ctx.createBiquadFilter(), f2 = ctx.createBiquadFilter(); this.f1 = f1; this.f2 = f2;
      f1.connect(f2); f2.connect(master); master.connect(comp); comp.connect(an); an.connect(ctx.destination);
      this.chest();
      // резерва (ако записите не се заредят): кратки шумови импулси в лентата на тона, без тонални синусоиди
      this.tb = TONES.map(t => {
        const n = Math.ceil(sr * t.dur * 3 / 1000), b = ctx.createBuffer(1, n, sr), y = b.getChannelData(0), tau = t.dur / 3000, a = Math.exp(-2 * Math.PI * t.c / sr); let lp = 0, lp2 = 0, pk = 0;
        for (let j = 0; j < n; j++) { const tt = j / sr; lp += (1 - a) * ((Math.random() * 2 - 1) - lp); lp2 += (1 - a) * (lp - lp2); y[j] = (lp - 0.5 * lp2) * Math.min(1, tt / 0.003) * Math.exp(-tt / tau); if (Math.abs(y[j]) > pk) pk = Math.abs(y[j]); }
        for (let j = 0; j < n; j++) y[j] /= pk || 1; return b;
      });
      // gain за всеки вид тон → собствен филтър (S3/S4 ниски, щракания високи) → слушалка
      this.tg = TONES.map(t => {
        const g = ctx.createGain(); g.gain.value = 0; const m = TMAP[t.k];
        if (m && m[2]) { const f = ctx.createBiquadFilter(); f.type = m[2]; f.frequency.value = m[3]; f.Q.value = 0.7; g.connect(f); f.connect(f1); } else g.connect(f1);
        return g;
      });
      // шумове: източник → филтър по типа → gain (обвивката от модела)
      const nb = () => { const b = ctx.createBuffer(1, sr * 2, sr), y = b.getChannelData(0); for (let j = 0; j < y.length; j++) y[j] = Math.random() * 2 - 1; const src = ctx.createBufferSource(); src.buffer = b; src.loop = true; return src; };
      this.ns = [nb(), nb()];
      this.mf = []; this.src = [];
      this.mg = MUR.map((m, i) => {
        const mm = MMAP[m.k], bp = ctx.createBiquadFilter(); bp.type = "bandpass"; bp.frequency.value = m.c; bp.Q.value = m.Q; this.mf.push([bp, mm]);
        const g = ctx.createGain(); g.gain.value = 0; this.ns[i % 2].connect(bp);
        if (m.k === "PDA") { // машинен шум: AM 10 Hz
          const am = ctx.createGain(); am.gain.value = 0.65; const lfo = ctx.createOscillator(); lfo.frequency.value = 10; const lg = ctx.createGain(); lg.gain.value = 0.35;
          lfo.connect(lg); lg.connect(am.gain); bp.connect(am); am.connect(g); lfo.start(); this.lfo = lfo;
        } else bp.connect(g);
        g.connect(f1); return g;
      });
      this.ns.forEach(s => s.start());
      try { ctx.resume(); } catch (e) { /* */ }
      this.on = 1; this.last = -1;
      this.load(ctx);
      return true;
    },
    // записите: тонове от слотовете, текстури вместо белия шум, тих телесен шум
    load(ctx) {
      fetchRaw().then(list => Promise.all(list.map(([k, ab]) => decode(ctx, ab).then(b => [k, b])))).then(list => {
        if (ctx !== this.ctx) return;
        const B2 = {}; list.forEach(([k, b]) => (B2[k] = b));
        const on = b => { // начало на всеки удар в слота (кодекът mp3 добавя закъснение)
          const y = b.getChannelData(0), sr = b.sampleRate, n = Math.round(SLOT * sr), r = []; let gm = 0, d = 0;
          for (let j = 0; j < Math.min(y.length, n * 2); j++) gm = Math.max(gm, Math.abs(y[j]));
          while (d < n * 2 && Math.abs(y[d]) < 0.15 * gm) d++;
          for (let s0 = Math.max(0, d - Math.round(0.03 * sr)); s0 + n <= y.length; s0 += n) { let mx = 0; for (let j = 0; j < n; j++) mx = Math.max(mx, Math.abs(y[s0 + j])); let j = 0; while (j < n && Math.abs(y[s0 + j]) < 0.15 * mx) j++; r.push(Math.max(0, (s0 + j) / b.sampleRate - 0.012)); }
          return r;
        };
        this.smp = { b: B2, on: { s1: on(B2.s1), s2: on(B2.s2) } };
        this.ns.forEach(s => { try { s.stop(); s.disconnect(); } catch (e) { /* */ } }); this.ns = [];
        const loop = (k, rate) => { const s = ctx.createBufferSource(); s.buffer = B2[k]; s.loop = true; s.loopStart = TPER * 0.5; s.loopEnd = TPER * 1.5; s.playbackRate.value = rate; s.start(0, TPER * (0.5 + Math.random())); this.src.push(s); return s; };
        this.mf.forEach(([bp, mm]) => { bp.type = mm[2]; bp.frequency.value = mm[3]; bp.Q.value = mm[4]; loop(mm[0], mm[1]).connect(bp); });
        const body = ctx.createBiquadFilter(); body.type = "lowpass"; body.frequency.value = 180; const bg = ctx.createGain(); bg.gain.value = 0.05; this.bodyG = bg;
        loop("body", 1).connect(body); body.connect(bg); bg.connect(this.f1);
      }).catch(e => { this.err = String(e && e.message || e); });
    },
    stop() {
      this.on = 0; const ctx = this.ctx; this.ctx = null; if (!ctx) return;
      try { this.ns.concat(this.src).forEach(s => s.stop()); if (this.lfo) this.lfo.stop(); } catch (e) { /* */ }
      this.src = []; this.ns = [];
      try { ctx.close(); } catch (e) { /* */ }
      try { if (this.unl) this.unl.pause(); } catch (e) { /* */ }
    },
    chest() {
      if (!this.ctx) return; const f1 = this.f1, f2 = this.f2;
      if (SND.chest === "bell") { f1.type = "lowpass"; f1.frequency.value = 200; f1.Q.value = 0.7; f2.type = "lowshelf"; f2.frequency.value = 100; f2.gain.value = 3; }
      else { f1.type = "highpass"; f1.frequency.value = 120; f1.Q.value = 0.5; f2.type = "lowshelf"; f2.frequency.value = 100; f2.gain.value = 0; }
    },
    wall(tt, sp) { const w = this.w0 + (tt - this.t0) / sp + LAT, m = this.ctx.currentTime + 0.005; return w < m ? m : w; },
    hit(i, tt, a) {
      if (!this.on || !this.ctx || this.ctx.state !== "running" || !(a > 0)) return;
      const when = this.wall(tt, SPD.v), src = this.ctx.createBufferSource(), g = this.tg[i], sm = this.smp, mp = TMAP[TONES[i].k];
      if (sm && mp) { // запис: случаен удар от 6-те, леко различна скорост
        const k = mp[0], o = sm.on[k], j = Math.floor(Math.random() * o.length);
        src.buffer = sm.b[k]; src.playbackRate.value = mp[1] * (0.97 + 0.06 * Math.random());
        g.gain.setValueAtTime(Math.min(2, a * 1.1), when); src.connect(g); src.start(when, o[j], mp[4] || 0.26);
      } else { src.buffer = this.tb[i]; src.playbackRate.value = 0.95 + 0.1 * Math.random(); g.gain.setValueAtTime(Math.min(1.5, a * 0.8), when); src.connect(g); src.start(when); }
      src.onended = () => { try { src.disconnect(); } catch (e) { /* */ } };
    },
    frame(tsim, moving) { // веднъж на кадър: котва за времето и обвивки на шумовете
      if (!this.on || !this.ctx) return;
      const now = this.ctx.currentTime; this.w0 = now; this.t0 = tsim;
      const si = siteI(), k = this.smp ? 0.5 : 0.35;
      for (let i = 0; i < MUR.length; i++) this.mg[i].gain.setTargetAtTime(moving ? Math.min(1.5, k * SND.lv[i] * MUR[i].g[si]) : 0, now + LAT, 0.01);
    },
    rms() { if (!this.an) return 0; this.an.getFloatTimeDomainData(this.buf); let q = 0; for (let j = 0; j < this.buf.length; j++) q += this.buf[j] * this.buf[j]; return Math.sqrt(q / this.buf.length); }
  };
  const SPD = { v: 0.5 };

  // ---------- ФКГ под Wiggers (същата времева ос) ----------
  const hsh = k => { const x = Math.sin(k * 12.9898) * 43758.5453; return (x - Math.floor(x)) * 2 - 1; };
  function drawPCG(g, X, t0, tn, T, x0, x1, y0, y1) {
    const yc = (y0 + y1) / 2 + 6, H = (y1 - y0) / 2 - 8, si = siteI();
    g.strokeStyle = css("--line", "rgba(29,29,31,.12)"); g.lineWidth = 1; g.beginPath(); g.moveTo(x0, yc); g.lineTo(x1, yc); g.stroke();
    // шумове: засенчена обвивка + „шум“ вътре
    for (const [arr, col] of [[B.ms, COL.sys], [B.md, COL.dia], [B.mc, COL.cont]]) {
      let any = 0; each(t0, k => { if (arr[k] > 0.004) any = 1; }); if (!any) continue;
      g.fillStyle = col + "33"; g.beginPath(); let st = 0;
      each(t0, k => { const xx = X(B.t[k]), a = Math.min(1, arr[k]) * H; if (!st) { g.moveTo(xx, yc - a); st = 1; } else g.lineTo(xx, yc - a); });
      for (let j = B.n - 1; j >= 0; j--) { const k = (B.i - B.n + j + NB) % NB; if (B.t[k] < t0) break; g.lineTo(X(B.t[k]), yc + Math.min(1, arr[k]) * H); }
      g.closePath(); g.fill();
      g.strokeStyle = col; g.lineWidth = 1; g.beginPath(); st = 0;
      each(t0, k => { const xx = X(B.t[k]), a = Math.min(1, arr[k]) * H * hsh(k + Math.floor(B.t[k] * 333)); if (!st) { g.moveTo(xx, yc - a); st = 1; } else g.lineTo(xx, yc - a); });
      g.stroke();
    }
    // тонове: затихващи трептения
    const labs = [];
    for (let j = 0; j < MK.n; j++) {
      const k = (MK.i - MK.n + j + MKN) % MKN, tm = MK.t[k]; if (tm < t0 || tm > tn) continue;
      const t = TONES[MK.k[k]], A = Math.min(1, MK.a[k] * t.g[si] * chestK(t.c)) * H, tau = t.dur / 3000, fv = Math.min(t.c, 120), xs = X(tm), xe = Math.min(x1, X(tm + tau * 4));
      g.strokeStyle = COL[t.col]; g.lineWidth = 1.4; g.beginPath(); g.moveTo(xs, yc);
      for (let xx = xs; xx <= xe; xx += 0.6) { const dtt = (xx - xs) / (x1 - x0) * T; g.lineTo(xx, yc - A * Math.min(1, dtt / 0.003) * Math.exp(-dtt / tau) * Math.sin(2 * Math.PI * fv * dtt)); }
      g.stroke();
      if (t.lab && A > 1) labs.push([xs, t.lab, COL[t.col]]);
    }
    labs.sort((a, b) => a[0] - b[0]);
    g.font = "600 11px Commissioner, sans-serif"; g.textAlign = "center"; g.textBaseline = "alphabetic";
    let lx = -99;
    for (let j = 0; j < labs.length; j++) {
      let [xx, tx, col] = labs[j];
      if ((tx === "A2" || tx === "P2") && labs[j + 1] && (labs[j + 1][1] === "P2" || labs[j + 1][1] === "A2") && labs[j + 1][0] - xx < 18) { tx = "S2"; col = COL.ink; j++; }
      if (xx - lx < 18) continue; lx = xx; g.fillStyle = col; g.fillText(tx, Math.max(x0 + 8, Math.min(x1 - 8, xx)), y0 + 10);
    }
    g.save(); g.translate(13, yc); g.rotate(-Math.PI / 2); g.textAlign = "center"; g.textBaseline = "middle"; g.fillStyle = css("--muted", "#5E5E63"); g.font = "12px Commissioner, sans-serif"; g.fillText(T_(L("ФКГ", "PCG")), 0, 0); g.restore();
    // фаза на дишането
    g.textAlign = "right"; g.font = "11px Commissioner, sans-serif"; g.fillStyle = COL.right;
    g.fillText(T_(SND.r > 0.5 ? L("вдишване", "inspiration") : L("издишване", "expiration")), x1 - 6, y1 - 3);
  }

  // най-силният шум в момента: [описание, степен]
  function topMur() {
    let bi = -1, bg = 0; for (let i = 0; i < MUR.length; i++) { const G = SND.Gm[i] + 20 * Math.log10(Math.max(1e-6, MUR[i].g[SND.site] * manK(MUR[i].k))) / 6; if (SND.Gm[i] >= 1 && G > bg) { bg = G; bi = i; } }
    if (bi < 0 || bg < 1) return null; return [MUR[bi], Math.max(1, Math.min(6, Math.round(bg)))];
  }
  const SNDK = ["ar", "ms", "mvp", "hf3", "stiff4"];
  const tg = (id, items, cur) => `<div class="toggle" id="${id}">${items.map(([v, n]) => `<button data-v="${v}" style="min-height:44px"${v === cur ? ' class="on"' : ""}>${n}</button>`).join("")}</div>`;
  const lab = t => `<div style="font-size:14px;color:var(--muted);margin-top:6px">${t}</div>`;
  // снимка на истински гръден кош (Wikimedia Commons: „MaleAbdomenPhoto.jpg“, Robystarm07, CC BY-SA 4.0; изрязана), координати в пиксели 500×310
  function chestSVG() {
    const pts = SITES.map((p, i) => `<g data-i="${i}" style="cursor:pointer"><circle cx="${p.x}" cy="${p.y}" r="26" fill="transparent"/><circle class="cdPt" cx="${p.x}" cy="${p.y}" r="10" fill="var(--muted)" stroke="#fff" stroke-width="3" opacity=".92"/><text x="${p.x}" y="${p.y + 4.5}" text-anchor="middle" font-size="12" font-weight="700" fill="#fff" style="pointer-events:none">${i + 1}</text></g>`).join("");
    // снимката е HTML <img> под SVG-слоя с точките: <image href> вътре в SVG не се зарежда навсякъде
    // (WebKit и вграден контекст), а и така има резервен вариант, ако файлът липсва
    return `<div style="position:relative;width:100%;max-width:420px;margin:4px auto 0">
      <img src="img/ausc_chest.jpg" alt="${L("Гръден кош", "Chest")}" width="500" height="310"
           style="width:100%;height:auto;display:block;border-radius:10px;background:var(--chip)"
           onerror="this.style.visibility='hidden';this.parentNode.style.background='var(--chip)';this.parentNode.style.borderRadius='10px'">
      <svg id="cdChest" viewBox="0 0 500 310" style="position:absolute;inset:0;width:100%;height:100%;touch-action:manipulation" role="img" aria-label="${L("Точки за аускултация", "Auscultation sites")}">${pts}</svg>
    </div>
      <div style="font-size:12px;color:var(--muted);text-align:center">${L("Снимка", "Photo")}: <a href="https://commons.wikimedia.org/wiki/File:MaleAbdomenPhoto.jpg" target="_blank" rel="noopener">Robystarm07</a>, CC BY-SA 4.0</div>`;
  }
  function auscHTML() {
    const opt = a => a.map(([v, n]) => `<option value="${v}">${n}</option>`).join("");
    return `<div class="card" id="cdAus" style="padding:12px;margin-top:12px">
      <h3 style="margin:0 0 6px">${L("Аускултация: тонове и шумове", "Auscultation: heart sounds and murmurs")}</h3>
      <div class="btns" style="display:flex;flex-wrap:wrap;gap:8px;align-items:center"><button class="b primary" id="cdL" style="min-height:44px;min-width:110px">${L("Слушай", "Listen")}</button>
        ${tg("cdSp", [["0.5", L("Бавно ×0,5", "Slow ×0.5")], ["1", L("Реално време ×1", "Real time ×1")]], "0.5")}</div>
      <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(260px,1fr));gap:12px;align-items:start">
        <div>${chestSVG()}<div id="cdSiteW" style="text-align:center;font-size:14px;color:var(--muted);min-height:2.6em"></div>
          ${tg("cdSite", SITES.map((p, i) => [String(i), p.n]), String(SND.site))}</div>
        <div>${lab(L("Слушалка", "Chestpiece"))}${tg("cdCh", [["bell", L("Бел (ниски)", "Bell (low)")], ["dia", L("Диафрагма (високи)", "Diaphragm (high)")]], SND.chest)}
          ${lab(L("Дишане", "Breathing"))}${tg("cdRs", [["auto", L("Авто", "Auto")], ["in", L("Вдишване", "Inspiration")], ["ex", L("Издишване", "Expiration")]], SND.resp)}
          ${lab(L("Маневра", "Manoeuvre"))}<select id="cdMan" style="width:100%;min-height:44px">${opt(Object.entries(MAN).map(([k, v]) => [k, v.n]))}</select>
          ${lab(L("Само звук (извън модела)", "Sound only (outside the model)"))}<select id="cdX" style="width:100%;min-height:44px">${opt(XTRA)}</select>
          ${lab(L("Сила на звука", "Volume"))}<input type="range" id="cdVol" min="0" max="1" step="0.05" value="${SND.vol}" style="width:100%;min-height:44px" aria-label="${L("Сила на звука", "Volume")}"></div>
      </div>
      <div class="note" id="cdRd" style="min-height:4.5em"></div>
      <div class="legend"><span><i style="background:${COL.ink}"></i>${T_(L("тонове", "sounds"))}</span><span><i style="background:${COL.right}"></i>${T_(L("десни (T1, P2)", "right (T1, P2)"))}</span><span><i style="background:${COL.gal}"></i>S3, S4</span><span><i style="background:${COL.clk}"></i>${T_(L("щракане, OS", "click, OS"))}</span><span><i style="background:${COL.sys}"></i>${T_(L("систолен шум", "systolic murmur"))}</span><span><i style="background:${COL.dia}"></i>${T_(L("диастолен шум", "diastolic murmur"))}</span><span><i style="background:${COL.cont}"></i>${T_(L("непрекъснат", "continuous"))}</span></div>
      <div style="font-size:14px;color:var(--muted)">${L("Дясното сърце (T1, P2 и десните шумове) е приближение: в модела няма дясна камера. „Само звук“ не променя хемодинамиката.", "The right heart (T1, P2 and right-sided murmurs) is an approximation: the model has no right ventricle. “Sound only” does not change the haemodynamics.")}</div>
      <div style="font-size:14px;color:var(--muted);margin-top:4px">${T_(L("Сърдечни звуци:", "Heart sounds:"))} <a href="https://physionet.org/content/circor-heart-sound/1.0.3/" target="_blank" rel="noopener">CirCor DigiScope (PhysioNet)</a>, <a href="https://opendatacommons.org/licenses/by/1-0/" target="_blank" rel="noopener">ODC-BY 1.0</a></div>
    </div>`;
  }
  function readout() {
    const m = (S.s && S.s.sum) || {}, P = S.full || S.p, gm = topMur(), sm = splitMode(), r = [];
    const row = (k, v) => r.push(`<b>${T_(k)}:</b> ${v}`);
    row(L("Шум", "Murmur"), gm ? `${T_(gm[0].n)} — ${gm[1]}/6, ${T_(CLN[gm[0].cl])}` : T_(L("не се чува", "not heard")));
    row(L("Разцепване A2–P2", "A2–P2 split"), `${f(PL.a2p2, 0)} ms (${T_(SPLIT[sm][2])})`);
    if (P.Rmv > 0.02) row(L("Интервал A2–OS", "A2–OS interval"), f(m.A2OS, 0) + " ms");
    if (P.Vmvp > 0) row(L("Щракане след отваряне на аортната клапа", "Click after aortic valve opening"), f(m.click_ms, 0) + " ms");
    if (m.I_S3 > 0 || PL.I3 > 0) row("A2–S3", f(m.S3_A2, 0) + " ms");
    row(L("Дишане", "Breathing"), T_(SND.r > 0.5 ? L("вдишване", "inspiration") : L("издишване", "expiration")));
    if (SND.man !== "none") row(L("Маневра", "Manoeuvre"), `${T_(MAN[SND.man].n)} (Pv ${f(P.Pv, 1)} mmHg, HR ${f(P.HR, 0)}/min, R ${f(P.R, 2)})`);
    return r.join(" · ");
  }

  function view(main) {
    B.i = 0; B.n = 0; ref = null; // ново влизане: без примка от предишното посещение
    const DTM = 1e-4; let lastPre = null, tsim = 0, nextRec = 0;
    const full = (p) => { const pr = PRE[p.pre] || PRE.norm, o = S.full && S.full.__k === p.pre ? S.full : Object.assign(M.params0(), pr.set, { __k: p.pre }); for (const d of SL) o[d.k] = p[d.k]; const mv = MAN[SND.man]; if (mv && mv.f) mv.f(o, p); return (S.full = o); };
    const cfg = {
      key: ID, h2: L("Сърдечен цикъл и PV примка", "Cardiac cycle and PV loop"),
      lead: L("Графиките вървят два пъти по-бавно, а етапите в 3D — още по-бавно.", "The graphs run at half speed and the 3D stages even slower."),
      ch: 440, cw: 640, speed: 0.5, dtmax: DTM, after: auscHTML(),
      sl: SL, pre: PRE, exp,
      init: (p) => { bufReset(); const s = M.init(full(p)); S.s = s; tsim = 0; nextRec = 0; onPre(p.pre); return s; },
      step(s, p, dt) {
        if (!(dt > 0)) return; // първият кадър на rLoop понякога дава dt ≤ 0
        const P = full(p); S.p = P; M.step(s, P, dt); tsim += dt;
        SND.r = respNow(tsim); events(s, P, tsim);
        if (tsim >= nextRec) { nextRec = tsim + 0.003; bufPush(tsim, s, inst(s, P, W)); }
      },
      calc: (p, s) => s,
      stats: (p, R, s) => {
        if (!s) return []; const m = s.sum || {}, P = S.full || S.p, d = inst(s, P, {});
        const a = [["EDV / ESV, mL", f(m.EDV, 0) + " / " + f(m.ESV, 0)], [L("Ударен обем", "Stroke volume"), f(m.SV, 0) + " mL"],
          ["EF", f(m.EF * 100, 0) + " %"], [L("Сърдечен дебит", "Cardiac output"), f(m.CO, 1) + " L/min"],
          [L("Аорта, mmHg", "Aorta, mmHg"), f(m.SBP, 0) + "/" + f(m.DBP, 0)], ["LVSP / LVEDP", f(m.LVSP, 0) + " / " + f(m.LVEDP, 0)],
          [L("Ударна работа", "Stroke work"), f(m.SW * 1.333e-4, 2) + " J"]];
        if (Number.isFinite(m.EA) && P.Rmv <= 0.02) a.push([L("E/A (митрален приток)", "E/A (mitral inflow)"), f(m.EA, 1) + (m.EA < 1 ? " · " + T_(L("доминира A", "A dominant")) : "")]);
        if (P.Rav > 0.01) a.push([L("Градиент, mmHg", "Gradient, mmHg"), f(m.AVgrad, 0)]);
        const gm = topMur(); a.push([L("Шум (Levine)", "Murmur (Levine)"), gm ? gm[1] + "/6 · " + T_(CLN[gm[0].cl]) : T_(L("няма", "none"))]);
        if (P.Rmr < 1e6 || P.Rar < 1e6 || P.Vmvp > 0) a.push([L("Регургитация", "Regurgitation"), f(m.RF * 100, 0) + " %"], [L("P ЛП макс.", "Peak LA P"), f(m.Pla_max, 0) + " mmHg"]);
        return a;
      },
      note: (p, R, s) => { if (!s) return ""; const P = S.full || S.p, ph = inst(s, P, {}).phase; return P.Rmr < 1e6 && (ph === 1 || ph === 4) ? PHN_MR[ph] : PHN[ph]; },
      legend: `<span><i style="background:${ZCc.red}"></i>${T_(L("налягане в ЛК", "LV pressure"))}</span><span><i style="background:${ZCc.blue}"></i>${T_(L("аорта", "aorta"))}</span><span><i style="background:${ZCc.vio}"></i>${T_(L("ляво предсърдие", "left atrium"))}</span><span><i style="background:${ZCc.teal}"></i>${T_(L("обем ЛК", "LV volume"))}</span><span><i style="background:${ZCc.gray}"></i>ESPVR</span><span><i style="background:${ZCc.grn || "#495057"}"></i>EDPVR</span>`,
      plots, draw: (g, p, R, t, dt, s) => { draw(g, p, R, t, dt, s); AU.frame(tsim, tsim > lastT); lastT = tsim; if (++frc % 10 === 0) { const h = readout(), el = document.getElementById("cdRd"); if (el && el.__h !== h) { el.__h = h; el.innerHTML = h; } } }
    };
    let lastT = -1, frc = 0, snd = null;
    // пресетите за тонове и шумове са във втори селектор; в основния остават скрити (за да се вижда избраното)
    function onPre(k) {
      if (snd) snd.value = SNDK.includes(k) ? k : "";
      const rc = REC[k]; if (rc && wired) setSite(SITES.findIndex(x => x.k === rc[0]), rc[1]);
    }
    let wired = 0;
    mkSim(main, cfg);
    const $q = q => main.querySelector(q), zp = $q("#zPre");
    [...zp.options].forEach(o => { if (SNDK.includes(o.value)) { o.hidden = true; o.disabled = true; } });
    snd = document.createElement("select"); snd.id = "cdSnd"; snd.style.cssText = "width:auto;max-width:100%";
    snd.innerHTML = `<option value="">${L("Тонове и шумове…", "Sounds and murmurs…")}</option>` + SNDK.map(k => `<option value="${k}">${PRE[k].n}</option>`).join("");
    zp.insertAdjacentElement("afterend", snd);
    snd.onchange = () => { const v = snd.value || "norm"; zp.disabled = false; zp.value = v; zp.onchange(); };
    const tgl = (id, fn) => { const w = $q("#" + id); w.querySelectorAll("button").forEach(b => (b.onclick = () => { w.querySelectorAll("button").forEach(x => x.classList.toggle("on", x === b)); fn(b.dataset.v); })); return w; };
    function setSite(i, ch) {
      if (i >= 0) SND.site = i; if (ch) { SND.chest = ch; AU.chest(); $q("#cdCh").querySelectorAll("button").forEach(x => x.classList.toggle("on", x.dataset.v === ch)); }
      $q("#cdSite").querySelectorAll("button").forEach(x => x.classList.toggle("on", +x.dataset.v === SND.site));
      main.querySelectorAll("#cdChest g[data-i]").forEach(gq => { const on = +gq.dataset.i === SND.site, c = gq.querySelector(".cdPt"); c.setAttribute("fill", on ? "var(--pri)" : "var(--muted)"); c.setAttribute("r", on ? 13 : 10); });
      const st = SITES[SND.site]; $q("#cdSiteW").innerHTML = `<b>${T_(st.n)}</b>: ${T_(st.w)}`;
    }
    tgl("cdSite", v => setSite(+v)); tgl("cdCh", v => setSite(-1, v)); tgl("cdRs", v => (SND.resp = v));
    tgl("cdSp", v => { cfg.speed = SPD.v = +v; });
    main.querySelectorAll("#cdChest g[data-i]").forEach(gq => (gq.onclick = () => setSite(+gq.dataset.i)));
    const man = $q("#cdMan"), xs = $q("#cdX"), vol = $q("#cdVol"), lb = $q("#cdL");
    man.value = SND.man; xs.value = SND.x; man.onchange = () => (SND.man = man.value);
    xs.onchange = () => { SND.x = xs.value; const rc = REC[SND.x]; if (rc) setSite(SITES.findIndex(x => x.k === rc[0]), rc[1]); };
    vol.oninput = () => { SND.vol = +vol.value; if (AU.master) AU.master.gain.setTargetAtTime(0.5 * SND.vol, AU.ctx ? AU.ctx.currentTime : 0, 0.02); };
    const setLb = () => { lb.textContent = T_(AU.on ? L("Спри", "Stop") : L("Слушай", "Listen")); };
    lb.onclick = () => { if (AU.on && AU.ctx && AU.ctx.state !== "running") { try { AU.ctx.resume(); if (AU.unl) AU.unl.play().catch(() => {}); } catch (e) { /* */ } return; } if (AU.on) AU.stop(); else if (!AU.start()) { lb.textContent = T_(L("Няма звук — пробвай пак", "No audio — tap again")); return; } setLb(); }; // не се заключва: на iOS звукът често тръгва чак при второ докосване
    const vis = () => { if (!AU.ctx) return; try { if (document.hidden) AU.ctx.suspend(); else AU.ctx.resume(); } catch (e) { /* */ } };
    document.addEventListener("visibilitychange", vis);
    (window.__cleanups = window.__cleanups || []).push(() => { AU.stop(); document.removeEventListener("visibilitychange", vis); });
    cfg.speed = SPD.v; $q("#cdSp").querySelectorAll("button").forEach(x => x.classList.toggle("on", +x.dataset.v === SPD.v));
    wired = 1; onPre(zp.value); setSite(-1, SND.chest);
    S.snd = { AU, SND, rms: () => AU.rms(), marks: () => MK.n };
    // 3D сцената е над картата с плъзгачите
    const card = main.querySelector(".card"), box = document.createElement("div");
    box.innerHTML = typeof wrap3D === "function" ? wrap3D("w3" + ID, innerWidth <= 700 ? Math.min(460, Math.round(innerHeight * 0.62)) : 460) : `<div id="w3${ID}" style="height:460px"></div>`;
    const w3 = box.firstElementChild; card.parentNode.insertBefore(w3, card);
    const get = () => { const P = S.full || S.p; return Object.assign({}, S.s, M.derived(S.s, P), { p: P }); };
    if (window.SEC3D && SEC3D[ID]) { try { const stop = SEC3D[ID].mount(w3, get); if (typeof stop === "function") (window.__cleanups = window.__cleanups || []).push(stop); } catch (e) { console.error(e); } }
  }

  // ---------- ТЕОРИЯ ----------
  const book = {
    title: L("Сърдечен цикъл и PV примка", "Cardiac cycle and PV loop"),
    lead: L("Как налягането, обемът и клапите на лявото сърце се сменят през един удар и как PV примката показва преднатоварването, контрактилитета и следнатоварването.", "How pressure, volume and the valves of the left heart change during one beat, and how the PV loop shows preload, contractility and afterload."),
    adv: L("Guyton & Hall, гл. 9; Boron & Boulpaep, гл. 21", "Guyton & Hall, ch. 9; Boron & Boulpaep, ch. 21"),
    secs: [
      { h: L("Цел", "Goal"), html: "<p>" + L("Да проследиш един сърдечен цикъл в лявото сърце по Wiggers диаграмата и PV примката: кога се отварят и затварят клапите, как се сменят фазите и защо ударният обем зависи от преднатоварването, контрактилитета и следнатоварването.", "To follow one cardiac cycle of the left heart on the Wiggers diagram and the PV loop: when the valves open and close, how the phases follow each other, and why stroke volume depends on preload, contractility and afterload.") + "</p>" },
      { h: L("Норма", "Normal values"), html: "<p>" + L("При 72/min цикълът трае 0,83 s; систолата е ≈ 0,3 s, а диастолата ≈ 0,5 s. Крайният диастолен обем (EDV) е 110–120 mL, крайният систолен (ESV) — 40–50 mL, ударният обем ≈ 70 mL, а фракцията на изтласкване ≈ 0,6. Налягането в аортата е 120/80 mmHg, в ЛК — 120/0–8 mmHg, а в ЛП 0–10 mmHg (a-вълна ≈ 7–8 mmHg). Сърдечният дебит е ≈ 5 L/min.", "At 72/min the cycle lasts 0.83 s; systole is ≈ 0.3 s and diastole ≈ 0.5 s. End-diastolic volume (EDV) is 110–120 mL, end-systolic volume (ESV) 40–50 mL, stroke volume ≈ 70 mL and ejection fraction ≈ 0.6. Aortic pressure is 120/80 mmHg, LV 120/0–8 mmHg and LA 0–10 mmHg (a wave ≈ 7–8 mmHg). Cardiac output is ≈ 5 L/min.") + "</p>" },
      { h: L("Механизъм: фазите", "Mechanism: the phases"), html: "<p>" + L("Клапите се движат пасивно по градиента на налягането. <b>Изоволумично съкращение</b>: камерата се съкращава, митралната клапа се затваря (I тон), аортната още е затворена — налягането расте без промяна на обема. <b>Изтласкване</b>: когато P<sub>ЛК</sub> надмине ≈ 80 mmHg, аортната клапа се отваря; ≈ 70% от кръвта излиза в първата трета (бързо), останалото — бавно. <b>Изоволумична релаксация</b>: аортната клапа се затваря (II тон, инцизура), налягането пада при постоянен обем. <b>Пълнене</b>: щом P<sub>ЛК</sub> падне под P<sub>ЛП</sub>, митралната клапа се отваря; бързо пълнене, диастаза и накрая предсърдна систола, която добавя ≈ 20%.", "The valves move passively along the pressure gradient. <b>Isovolumic contraction</b>: the ventricle contracts, the mitral valve closes (first sound) and the aortic valve is still closed — pressure rises without a change in volume. <b>Ejection</b>: when P<sub>LV</sub> exceeds ≈ 80 mmHg the aortic valve opens; ≈ 70% of the blood leaves in the first third (rapid), the rest slowly. <b>Isovolumic relaxation</b>: the aortic valve closes (second sound, incisura) and pressure falls at constant volume. <b>Filling</b>: as soon as P<sub>LV</sub> drops below P<sub>LA</sub> the mitral valve opens; rapid filling, diastasis and finally atrial systole, which adds ≈ 20%.") + "</p>" + "<p>" + L("<b>PV примка</b>: налягането в ЛК спрямо обема описва затворена крива. Ширината ѝ е ударният обем, площта — ударната работа. Горният ляв ъгъл (краят на систолата) лежи на <b>ESPVR</b>, P = E<sub>es</sub>·(V − V<sub>0</sub>); долният ръб следва пасивната <b>EDPVR</b>.", "<b>PV loop</b>: LV pressure plotted against volume forms a closed curve. Its width is the stroke volume and its area the stroke work. The upper-left corner (end of systole) lies on the <b>ESPVR</b>, P = E<sub>es</sub>·(V − V<sub>0</sub>); the lower edge follows the passive <b>EDPVR</b>.") + "</p>" },
      { h: L("Тонове и шумове", "Heart sounds and murmurs"), html: "<p>" + L("<b>Произход.</b> Клапите се затварят беззвучно; тоновете са вибрации на опънатите платна, хордите, стените и кръвта след рязкото спиране на потока (Guyton гл. 23). <b>S1</b> (M1 + T1, ≈ 0,14 s, нисък) е в началото на изоволумичното съкращение, когато налягането в ЛК рязко опъва затворените AV платна. <b>S2</b> (A2 + P2, ≈ 0,11 s, по-висок) е затварянето на полулунните клапи.", "<b>Origin.</b> Valves close silently; the sounds are vibrations of the taut leaflets, chordae, walls and blood after flow stops abruptly (Guyton ch. 23). <b>S1</b> (M1 + T1, ≈ 0.14 s, low-pitched) occurs at the start of isovolumic contraction, when LV pressure abruptly tenses the closed AV leaflets. <b>S2</b> (A2 + P2, ≈ 0.11 s, higher-pitched) is closure of the semilunar valves.") + "</p>" + "<p>" + L("<b>Разцепване на S2.</b> При вдишване P2 закъснява (повече кръв в ДК) и A2 леко избързва: A2–P2 е под 30 ms при издишване и 40–50 ms при вдишване. Широко е при RBBB и пулмонална стеноза, фиксирано при ASD, парадоксално (P2 преди A2) при LBBB и тежка аортна стеноза.", "<b>S2 splitting.</b> On inspiration P2 is delayed (more blood in the RV) and A2 comes slightly earlier: A2–P2 is under 30 ms in expiration and 40–50 ms on inspiration. It is wide in RBBB and pulmonary stenosis, fixed in ASD, and paradoxical (P2 before A2) in LBBB and severe aortic stenosis.") + "</p>" + "<p>" + L("<b>S3 и S4.</b> S3 е в края на бързото пълнене, ≈ 120–180 ms след A2: ранният приток спира рязко в разширена камера с високо налягане на пълнене (систолна СН; нормален при млади). S4 е точно преди S1: предсърдието се съкращава срещу скована камера (ЛКХ, хипертония). И двата са ниски — слушат се с бел на върха. При митрална стеноза липсват, а при предсърдно мъждене няма S4.", "<b>S3 and S4.</b> S3 occurs at the end of rapid filling, ≈ 120–180 ms after A2: early inflow stops abruptly in a dilated ventricle with high filling pressure (systolic heart failure; normal in the young). S4 comes just before S1: the atrium contracts into a stiff ventricle (LVH, hypertension). Both are low-pitched, heard with the bell at the apex. They are absent in mitral stenosis, and there is no S4 in atrial fibrillation.") + "</p>" + "<p>" + L("<b>Допълнителни тонове.</b> Opening snap (OS) при митрална стеноза: колкото по-къс е A2–OS, толкова по-високо е налягането в ЛП. Изтласкващо щракане (ejection click) при подвижна стенотична клапа. Средносистолно щракане при пролапс на митралната клапа — по-рано при по-малка камера (изправяне, Валсалва).", "<b>Extra sounds.</b> Opening snap (OS) in mitral stenosis: the shorter A2–OS, the higher the LA pressure. Ejection click with a mobile stenotic valve. Midsystolic click in mitral valve prolapse — earlier with a smaller ventricle (standing, Valsalva).") + "</p>" + "<p>" + L("<b>Шумове.</b> Шумът е турбулентна струя. В модела силата му следва хидравличната мощност на струята W = ΔP·Q, а степента по Levine е 1–6 (4 = с тръпка). Систолни: аортна стеноза (кресчендо-декресчендо, аортна точка, към каротидите), митрална регургитация (холосистолен, връх, към аксилата). Диастолни: аортна регургитация (ранен декресчендо, точка на Erb), митрална стеноза (нисък тътен с пресистолно усилване, връх, бел). Непрекъснат „машинен“: персистиращ дуктус.", "<b>Murmurs.</b> A murmur is a turbulent jet. In the model its loudness follows the hydraulic power of the jet W = ΔP·Q, and the Levine grade is 1–6 (4 = with a thrill). Systolic: aortic stenosis (crescendo–decrescendo, aortic area, to the carotids), mitral regurgitation (holosystolic, apex, to the axilla). Diastolic: aortic regurgitation (early decrescendo, Erb's point), mitral stenosis (low rumble with presystolic accentuation, apex, bell). Continuous \"machinery\": patent ductus arteriosus.") + "</p>" + "<p>" + L("<b>Маневри.</b> Валсалва и изправяне намаляват пълненето — почти всички шумове отслабват, а HOCM се усилва и щракането при MVP идва по-рано. Клякането и хандгрипът ги усилват (без HOCM). Десните шумове се усилват при вдишване (знак на Carvallo).", "<b>Manoeuvres.</b> Valsalva and standing reduce filling — almost all murmurs soften, while HOCM gets louder and the MVP click comes earlier. Squatting and handgrip make them louder (except HOCM). Right-sided murmurs increase on inspiration (Carvallo's sign).") + "</p>" },
      { h: L("Регулация", "Regulation"), html: "<p>" + L("<b>Преднатоварване</b> (закон на Франк–Старлинг): по-голямото пълнене разтяга саркомерите и камерата изтласква повече — примката се разширява надясно, ESV почти не се мени. <b>Контрактилитет</b>: симпатикусът (норадреналин през β1) прави ESPVR по-стръмна — ESV ↓, EF ↑. <b>Следнатоварване</b>: по-високото аортно налягане спира изтласкването по-рано по същата ESPVR — ESV ↑, SV ↓. <b>Честота</b>: тахикардията скъсява главно диастолата, затова ударният обем намалява постепенно с честотата. Над ≈ 120–150/min (без симпатикус; в модела ≈ 120/min) пада и сърдечният дебит.", "<b>Preload</b> (Frank–Starling law): greater filling stretches the sarcomeres and the ventricle ejects more — the loop widens to the right while ESV barely changes. <b>Contractility</b>: sympathetic drive (noradrenaline via β1) steepens the ESPVR — ESV ↓, EF ↑. <b>Afterload</b>: a higher aortic pressure stops ejection earlier on the same ESPVR — ESV ↑, SV ↓. <b>Rate</b>: tachycardia mainly shortens diastole, so stroke volume falls gradually with rate. Above ≈ 120–150/min (without sympathetic drive; ≈ 120/min in the model) cardiac output falls too.") + "</p>" },
      { h: L("Клиника", "Clinical relevance"), html: "<p>" + L("<b>Аортна стеноза</b>: стесненият отвор изисква голям градиент между ЛК и аортата; хронично води до концентрична хипертрофия, стенокардия и синкоп при усилие. <b>Митрална регургитация</b>: част от ударния обем се връща в ЛП — v-вълна, разширено ЛП, нормална или висока EF при намален дебит напред. <b>Систолна недостатъчност</b>: ниска Ees, ESV ↑, EF ≤ 0,40 (0,41–0,49 — леко намалена). <b>Скована аорта</b> с възрастта: по-малък комплайънс, по-голямо пулсово налягане (изолирана систолна хипертония).", "<b>Aortic stenosis</b>: the narrowed orifice requires a large LV–aorta gradient; chronically it causes concentric hypertrophy, angina and exertional syncope. <b>Mitral regurgitation</b>: part of the stroke volume flows back into the LA — v wave, dilated LA, normal or high EF with reduced forward output. <b>Systolic failure</b>: low Ees, ESV ↑, EF ≤ 0.40 (0.41–0.49 — mildly reduced). <b>Stiff aorta</b> with age: lower compliance, wider pulse pressure (isolated systolic hypertension).") + "</p>" }
    ],
    key: [
      L("Клапите се отварят и затварят пасивно, по градиента на налягането.", "The valves open and close passively, along the pressure gradient."),
      L("EDV ≈ 120 mL, ESV ≈ 50 mL, ударен обем ≈ 70 mL, EF ≈ 0,6.", "EDV ≈ 120 mL, ESV ≈ 50 mL, stroke volume ≈ 70 mL, EF ≈ 0.6."),
      L("Ширината на PV примката е ударният обем, площта е ударната работа.", "The width of the PV loop is the stroke volume; its area is the stroke work."),
      L("Наклонът на ESPVR (Ees) е мярка за контрактилитета; EDPVR — за диастолната скованост.", "The ESPVR slope (Ees) measures contractility; the EDPVR reflects diastolic stiffness."),
      L("↑преднатоварване → SV ↑; ↑следнатоварване → ESV ↑, SV ↓; ↑контрактилитет → ESV ↓.", "↑preload → SV ↑; ↑afterload → ESV ↑, SV ↓; ↑contractility → ESV ↓.")
    ]
  };

  // ---------- ТЕСТ ----------
  // why (по желание): [[bg, en], …] по един ред на всеки отговор, в реда на opts (виж design/topics/_template/section.js)
  const Q = (q, qe, opts, a, expl, ex, why) => Object.assign({ q: L(q, qe), opts: opts.map(o => L(o[0], o[1])), a, expl: L(expl, ex) }, why ? { why: why.map(w => L(w[0], w[1])) } : {});
  const tests = [
    Q("Нормалният краен диастолен обем на лявата камера (Guyton) е около:", "The normal end-diastolic volume of the left ventricle (Guyton) is about:", [["40–50 mL", "40–50 mL"], ["70 mL", "70 mL"], ["110–120 mL", "110–120 mL"], ["250 mL", "250 mL"]], 2, "EDV ≈ 110–120 mL, ESV ≈ 40–50 mL, ударният обем ≈ 70 mL.", "EDV ≈ 110–120 mL, ESV ≈ 40–50 mL, stroke volume ≈ 70 mL.", [["Това е ESV: обемът, който остава след систолата.", "That is the ESV: the volume left after systole."], ["Това е ударният обем (EDV − ESV), а не крайният диастолен обем.", "That is the stroke volume (EDV − ESV), not the end-diastolic volume."], ["В края на диастолата ЛК съдържа ≈110–120 mL; от тях ≈70 mL се изтласкват.", "At the end of diastole the LV holds ≈110–120 mL; ≈70 mL of it is ejected."], ["250 mL е EDV на силно дилатирана камера (напр. при дилатативна кардиомиопатия).", "250 mL is the EDV of a severely dilated ventricle (e.g. dilated cardiomyopathy)."]]),
    Q("Фракцията на изтласкване при EDV 120 mL и ESV 50 mL е:", "The ejection fraction with EDV 120 mL and ESV 50 mL is:", [["≈0,30", "≈0.30"], ["≈0,42", "≈0.42"], ["≈0,58", "≈0.58"], ["≈0,85", "≈0.85"]], 2, "EF = (EDV − ESV)/EDV = 70/120 ≈ 0,58 (≈60%). ≤ 0,40 е систолна недостатъчност с намалена EF (ESC 2021).", "EF = (EDV − ESV)/EDV = 70/120 ≈ 0.58 (≈60%). ≤ 0.40 is heart failure with reduced EF (ESC 2021).", [["0,30 е тежко намалена EF; тук ESV е само 50 mL.", "0.30 is a severely reduced EF; here ESV is only 50 mL."], ["Това е ESV/EDV = 50/120 — частта, която остава, а не тази, която излиза.", "That is ESV/EDV = 50/120 — the fraction that stays, not the fraction ejected."], ["EF = SV/EDV = (120 − 50)/120 = 70/120 ≈ 0,58.", "EF = SV/EDV = (120 − 50)/120 = 70/120 ≈ 0.58."], ["0,85 би изисквало ESV ≈ 18 mL — среща се само при хиперкинетична камера.", "0.85 would require ESV ≈ 18 mL — seen only in a hyperkinetic ventricle."]]),
    Q("По време на изоволумичното съкращение:", "During isovolumic contraction:", [["Аортната клапа е отворена и обемът намалява", "The aortic valve is open and volume decreases"], ["Двете клапи са затворени, налягането расте, обемът е постоянен", "Both valves are closed, pressure rises, volume is constant"], ["Митралната клапа е отворена", "The mitral valve is open"], ["Налягането в ЛК пада", "LV pressure falls"]], 1, "Митралната клапа вече е затворена, а аортната още не е отворена, защото P_ЛК < P_аорта (≈80 mmHg).", "The mitral valve is already closed and the aortic valve not yet open, because P_LV < P_aorta (≈80 mmHg).", [["Аортната клапа се отваря едва в края на тази фаза; докато обемът намалява, вече е изтласкване.", "The aortic valve opens only at the end of this phase; once volume falls, it is already ejection."], ["И двете клапи са затворени, затова обемът е постоянен, а налягането расте бързо (dP/dt е максимално).", "Both valves are closed, so volume is constant while pressure rises fast (dP/dt is maximal)."], ["Митралната клапа се затваря в началото на систолата (S1), щом P_ЛК > P_ЛП.", "The mitral valve closes at the start of systole (S1), as soon as P_LV > P_LA."], ["Налягането пада при изоволумичната релаксация, а не при съкращението.", "Pressure falls during isovolumic relaxation, not during contraction."]]),
    Q("Аортната клапа се отваря, когато налягането в ЛК надмине:", "The aortic valve opens when LV pressure exceeds:", [["≈8 mmHg", "≈8 mmHg"], ["≈80 mmHg (диастолното аортно)", "≈80 mmHg (aortic diastolic)"], ["≈120 mmHg", "≈120 mmHg"], ["≈25 mmHg", "≈25 mmHg"]], 1, "Клапите се движат пасивно по градиента. Аортната се отваря, щом P_ЛК &gt; P_аорта, което в края на диастолата е ≈80 mmHg.", "The valves move passively along the gradient. The aortic valve opens once P_LV &gt; P_aorta, which at the end of diastole is ≈80 mmHg."),
    Q("Митралната клапа се отваря:", "The mitral valve opens:", [["В началото на систолата", "At the start of systole"], ["В края на изоволумичната релаксация, когато P_ЛК падне под P_ЛП", "At the end of isovolumic relaxation, when P_LV falls below P_LA"], ["По време на изтласкването", "During ejection"], ["В края на предсърдната систола", "At the end of atrial systole"]], 1, "Отварянето ѝ бележи началото на бързото пълнене.", "Its opening marks the start of rapid filling."),
    Q("Каква част от кръвта се изтласква през първата трета на изтласкването (Guyton)?", "What fraction of the blood is ejected in the first third of ejection (Guyton)?", [["≈10%", "≈10%"], ["≈30%", "≈30%"], ["≈70%", "≈70%"], ["100%", "100%"]], 2, "Около 70% излиза в първата трета (бързо изтласкване), а 30% — в следващите две трети (бавно изтласкване).", "About 70% leaves in the first third (rapid ejection) and 30% in the next two thirds (reduced ejection)."),
    Q("Площта на PV примката е:", "The area of the PV loop is:", [["Ударният обем", "The stroke volume"], ["Ударната (външна) работа", "The (external) stroke work"], ["Фракцията на изтласкване", "The ejection fraction"], ["Сърдечният дебит", "The cardiac output"]], 1, "Ширината на примката е SV, а площта ∮P·dV е ударната работа (≈7000 mmHg·mL ≈ 0,9 J).", "The loop width is SV and the area ∮P·dV is the stroke work (≈7000 mmHg·mL ≈ 0.9 J)."),
    Q("Наклонът на ESPVR (Ees) отразява:", "The slope of the ESPVR (Ees) reflects:", [["Диастолната скованост", "Diastolic stiffness"], ["Контрактилитета, относително независимо от натоварването", "Contractility, relatively independent of loading"], ["Периферното съпротивление", "Peripheral resistance"], ["Сърдечната честота", "Heart rate"]], 1, "Ees е наклонът на крайно-систолната зависимост налягане–обем. Инотропните средства и симпатикусът го увеличават.", "Ees is the slope of the end-systolic pressure–volume relation. Inotropes and sympathetic drive increase it."),
    Q("При повишено преднатоварване (по-високо налягане на пълнене) при иначе същото сърце:", "With increased preload (higher filling pressure) in an otherwise unchanged heart:", [["EDV ↑ и SV ↑ (Франк–Старлинг)", "EDV ↑ and SV ↑ (Frank–Starling)"], ["EDV ↓ и SV ↓", "EDV ↓ and SV ↓"], ["ESV ↓ силно, EDV без промяна", "ESV ↓ strongly, EDV unchanged"], ["Нищо не се променя", "Nothing changes"]], 0, "Примката се разширява надясно по EDPVR; ESV се променя малко, затова SV расте.", "The loop widens to the right along the EDPVR; ESV changes little, so SV rises."),
    Q("При остро повишено следнатоварване (хипертония):", "With acutely increased afterload (hypertension):", [["ESV ↓, SV ↑", "ESV ↓, SV ↑"], ["ESV ↑, SV ↓", "ESV ↑, SV ↓"], ["EDV ↓, EF ↑", "EDV ↓, EF ↑"], ["Ees ↓", "Ees ↓"]], 1, "Изтласкването спира по-рано, при по-високо налягане по същата ESPVR, затова ESV расте и SV пада.", "Ejection stops earlier, at a higher pressure on the same ESPVR, so ESV rises and SV falls."),
    Q("Предсърдното съкращение повишава ефективността на камерното помпане с около (Guyton):", "Atrial contraction increases the effectiveness of ventricular pumping by about (Guyton):", [["5%", "5%"], ["20%", "20%"], ["50%", "50%"], ["80%", "80%"]], 1, "Около 80% от кръвта минава пасивно, а предсърдията добавят ≈20%. Затова предсърдното мъждене често се понася в покой.", "About 80% of the blood passes passively and the atria add ≈20%. That is why atrial fibrillation is often tolerated at rest."),
    Q("При тахикардия се скъсява предимно:", "Tachycardia mainly shortens:", [["Систолата", "Systole"], ["Диастолата", "Diastole"], ["Двете еднакво", "Both equally"], ["Изоволумичното съкращение", "Isovolumic contraction"]], 1, "Скъсената диастола ограничава пълненето: EDV ↓ и SV ↓. Над определена честота пада и сърдечният дебит.", "The shortened diastole limits filling: EDV ↓ and SV ↓. Above a certain rate cardiac output falls too."),
    Q("При тежка аортна стеноза систолното налягане в ЛК е:", "In severe aortic stenosis the systolic LV pressure is:", [["Равно на аортното", "Equal to aortic pressure"], ["Много по-високо от аортното (трансвалвуларен градиент)", "Much higher than aortic (transvalvular gradient)"], ["По-ниско от аортното", "Lower than aortic"], ["Под 80 mmHg", "Below 80 mmHg"]], 1, "Стесненият отвор изисква голям градиент, за да мине същият поток. Хронично това води до концентрична хипертрофия на ЛК.", "The narrowed orifice requires a large gradient for the same flow. Chronically this leads to concentric LV hypertrophy."),
    Q("При митрална регургитация фракцията на изтласкване често е нормална или висока, защото:", "In mitral regurgitation the ejection fraction is often normal or high because:", [["Контрактилитетът винаги расте", "Contractility always increases"], ["Част от SV отива назад в ЛП с ниско налягане, а напред излиза по-малко", "Part of SV goes back into the low-pressure LA and less goes forward"], ["Аортната клапа е стеснена", "The aortic valve is narrowed"], ["EDV пада до нула", "EDV falls to zero"]], 1, "Камерата се изпразва и към ЛП (ниско следнатоварване), затова ESV ↓ и EF ↑, но ударният обем напред и дебитът падат.", "The ventricle also empties into the LA (low afterload), so ESV ↓ and EF ↑, but forward stroke volume and output fall."),
    Q("Кое събитие в модела съвпада с първия тон (M1)?", "Which model event coincides with the first heart sound (M1)?", [["Отварянето на аортната клапа", "Aortic valve opening"], ["Рязкото покачване на налягането в ЛК, което опъва вече затворените митрални платна", "The steep rise in LV pressure that tenses the already closed mitral leaflets"], ["Края на бързото пълнене", "End of rapid filling"], ["Затварянето на аортната клапа", "Aortic valve closure"]], 1, "S1 се дължи на вибрацията на затворените AV платна и хордите при рязкото покачване на налягането в началото на систолата (Guyton гл. 23). Отварянето на аортната клапа в норма е беззвучно.", "S1 comes from vibration of the closed AV leaflets and chordae as pressure rises steeply at the start of systole (Guyton ch. 23). Normal aortic valve opening is silent."),
    Q("При здрав млад човек разцепването на S2 се разширява при:", "In a healthy young person, splitting of S2 widens during:", [["Издишване", "Expiration"], ["Вдишване", "Inspiration"], ["Валсалва", "Valsalva"], ["Клякане", "Squatting"]], 1, "При вдишване по-голям венозен приток удължава изтласкването на ДК (P2 по-късно), а пълненето на ЛК леко намалява (A2 малко по-рано). При издишване A2–P2 &lt; 30 ms и се чува един тон.", "Inspiration increases venous return to the RV and prolongs RV ejection (P2 later), while LV filling falls slightly (A2 slightly earlier). In expiration A2–P2 is &lt; 30 ms and is heard as a single sound."),
    Q("Фиксирано разцепване на S2, което не се мени с дишането, е характерно за:", "Fixed splitting of S2 that does not change with breathing is typical of:", [["Десен бедрен блок", "Right bundle branch block"], ["Предсърден септален дефект", "Atrial septal defect"], ["Ляв бедрен блок", "Left bundle branch block"], ["Аортна регургитация", "Aortic regurgitation"]], 1, "При ASD обемът през дясната камера е увеличен през целия дихателен цикъл и двете предсърдия се изравняват, затова разцепването е широко и фиксирано.", "In ASD the RV volume is increased throughout the respiratory cycle and the atria equalise, so the split is wide and fixed."),
    Q("Защо при тежка аортна стеноза S2 може да е парадоксално разцепено?", "Why can S2 be paradoxically split in severe aortic stenosis?", [["P2 закъснява заради белодробна хипертония", "P2 is delayed by pulmonary hypertension"], ["Изтласкването на ЛК се удължава и A2 идва след P2", "LV ejection is prolonged and A2 follows P2"], ["Аортната клапа се затваря по-рано", "The aortic valve closes earlier"], ["Митралната клапа се отваря по-рано", "The mitral valve opens earlier"]], 1, "Високото съпротивление удължава изтласкването на ЛК. В модела при Rav 0,3 A2 закъснява с ≈ 40 ms, така че при издишване P2 е преди A2, а при вдишване двата тона се сливат.", "The high resistance prolongs LV ejection. In the model at Rav 0.3, A2 is delayed by ≈ 40 ms, so in expiration P2 precedes A2 and on inspiration they merge."),
    Q("S3 при 65-годишен пациент с EF 0,35 най-вероятно отразява:", "An S3 in a 65-year-old with EF 0.35 most likely reflects:", [["Скована хипертрофирала камера", "A stiff hypertrophied ventricle"], ["Рязко спиране на ранното пълнене в разширена камера с високо налягане на пълнене", "Abrupt deceleration of early filling in a dilated ventricle with high filling pressure"], ["Затваряне на пулмоналната клапа", "Pulmonary valve closure"], ["Пролапс на митралната клапа", "Mitral valve prolapse"]], 1, "S3 е в края на бързото пълнене (≈ 120–180 ms след A2). След ≈ 40 години е белег на систолна СН или обемно претоварване. Скованата камера дава S4.", "S3 occurs at the end of rapid filling (≈ 120–180 ms after A2). After about 40 it signals systolic heart failure or volume overload. A stiff ventricle gives S4."),
    Q("S4 НЕ може да се чуе при:", "S4 CANNOT be heard in:", [["Хипертонична ЛКХ", "Hypertensive LVH"], ["Аортна стеноза", "Aortic stenosis"], ["Предсърдно мъждене", "Atrial fibrillation"], ["Остра исхемия", "Acute ischaemia"]], 2, "S4 се дължи на предсърдното съкращение срещу скована камера. При предсърдно мъждене няма ефективна предсърдна систола.", "S4 comes from atrial contraction into a stiff ventricle. In atrial fibrillation there is no effective atrial systole."),
    Q("При митрална стеноза по-късият интервал A2 – opening snap означава:", "In mitral stenosis, a shorter A2–opening snap interval means:", [["По-лека стеноза", "Milder stenosis"], ["По-високо налягане в ЛП и по-тежка стеноза", "Higher LA pressure and more severe stenosis"], ["Калцирана клапа", "A calcified valve"], ["Съпътстваща аортна регургитация", "Coexisting aortic regurgitation"]], 1, "Колкото по-високо е налягането в ЛП, толкова по-рано то надвишава падащото налягане в ЛК и клапата се отваря по-рано. В модела A2–OS пада от ≈ 93 ms (лека) до ≈ 76 ms (тежка) и до ≈ 71 ms при тахикардия.", "The higher the LA pressure, the sooner it exceeds the falling LV pressure and the earlier the valve opens. In the model A2–OS falls from ≈ 93 ms (mild) to ≈ 76 ms (severe) and to ≈ 71 ms with tachycardia."),
    Q("Кой систолен шум се усилва при Валсалва и изправяне?", "Which systolic murmur gets louder with Valsalva and standing?", [["Аортна стеноза", "Aortic stenosis"], ["Митрална регургитация", "Mitral regurgitation"], ["Хипертрофична обструктивна кардиомиопатия", "Hypertrophic obstructive cardiomyopathy"], ["Камерен септален дефект", "Ventricular septal defect"]], 2, "По-малкото пълнене смалява кухината на ЛК и засилва динамичната обструкция на изходния тракт. Почти всички други шумове отслабват.", "Less filling shrinks the LV cavity and worsens the dynamic outflow obstruction. Almost all other murmurs get softer."),
    Q("Шум на Austin Flint се различава от истинската митрална стеноза по това, че:", "An Austin Flint murmur differs from true mitral stenosis in that it:", [["Е систолен", "Is systolic"], ["Няма opening snap и отслабва при амилнитрит", "Has no opening snap and softens with amyl nitrite"], ["Се чува само в аортната точка", "Is heard only at the aortic area"], ["Ирадиира към каротидите", "Radiates to the carotids"]], 1, "Austin Flint е функционален тътен при тежка AR: струята стеснява митралния отвор. Амилнитритът намалява следнатоварването и AR, затова шумът отслабва, докато при MS се усилва.", "Austin Flint is a functional rumble in severe AR: the jet narrows the mitral orifice. Amyl nitrite reduces afterload and AR, so the murmur softens, whereas in MS it gets louder."),
    Q("Шум степен 4/6 по Levine означава:", "A Levine grade 4/6 murmur means:", [["Чува се само след вслушване", "Heard only after tuning in"], ["Силен шум с палпируема тръпка", "A loud murmur with a palpable thrill"], ["Чува се със стетоскоп, вдигнат от гърдите", "Heard with the stethoscope off the chest"], ["Диастолен шум", "A diastolic murmur"]], 1, "От степен 4 нагоре шумът е с тръпка. Степен 5 се чува със стетоскоп, едва допрян до гърдите, а степен 6 — с вдигнат стетоскоп.", "From grade 4 upward the murmur has a thrill. Grade 5 is heard with the stethoscope partly off the chest, grade 6 with it entirely off."),
    Q("Ниските честоти (S3, S4, тътенът при MS) се слушат най-добре с:", "Low frequencies (S3, S4, the MS rumble) are best heard with:", [["Диафрагмата, силно притисната", "The diaphragm pressed firmly"], ["Бела, леко допрян", "The bell applied lightly"], ["Без стетоскоп", "No stethoscope"], ["Диафрагмата в аортната точка", "The diaphragm at the aortic area"]], 1, "Белът, леко допрян до кожата, предава ниските честоти. Силният натиск опъва кожата като диафрагма и ги потиска.", "The bell, applied lightly to the skin, transmits low frequencies. Firm pressure stretches the skin into a diaphragm and filters them out."),
    Q("Непрекъснат „машинен“ шум с пик около S2 под лявата ключица е типичен за:", "A continuous \"machinery\" murmur peaking around S2 below the left clavicle is typical of:", [["Аортна стеноза + регургитация", "Combined aortic stenosis and regurgitation"], ["Персистиращ дуктус артериозус", "Patent ductus arteriosus"], ["Камерен септален дефект", "Ventricular septal defect"], ["Митрална регургитация", "Mitral regurgitation"]], 1, "Налягането в аортата е по-високо от белодробното и в систолата, и в диастолата, затова потокът през дуктуса е непрекъснат. Разликата е най-голяма около края на систолата (Guyton гл. 23). AS + AR дава шум „напред-назад“ с пауза около S2.", "Aortic pressure exceeds pulmonary pressure in both systole and diastole, so ductal flow is continuous. The difference is largest around end-systole (Guyton ch. 23). AS + AR gives a to-and-fro murmur with a gap at S2.")
  ];

  // ---------- РЕЧНИК ----------
  const G = (t, te, re, d, de) => ({ t: L(t, te), re, d: L(d, de) });
  const gl = [
    G("Изоволумично съкращение", "Isovolumic contraction", "изоволум[а-я]* съкращени[ея]", "Начало на систолата: двете клапи са затворени, налягането в камерата расте, обемът е постоянен (Guyton: 0,02–0,03 s; в модела ≈ 0,1 s).", "Start of systole: both valves are closed, ventricular pressure rises and volume is constant (Guyton: 0.02–0.03 s; ≈ 0.1 s in the model)."),
    G("Краен диастолен обем (EDV)", "End-diastolic volume (EDV)", "кра[ейн][а-я]*[ -]диастол[а-я]* обем[а-я]*|EDV", "Обемът на камерата в края на пълненето, ≈110–120 mL. Мярка за преднатоварването.", "Ventricular volume at the end of filling, ≈110–120 mL. A measure of preload."),
    G("Краен систолен обем (ESV)", "End-systolic volume (ESV)", "кра[ейн][а-я]*[ -]систол[а-я]* обем[а-я]*|ESV", "Обемът, останал в камерата след изтласкването, ≈40–50 mL.", "The volume left in the ventricle after ejection, ≈40–50 mL."),
    G("Фракция на изтласкване", "Ejection fraction", "фракци[яи]т?[а-я]* на изтласкване|EF\\b", "SV/EDV, нормално ≈0,55–0,65. Индекс на систолната функция.", "SV/EDV, normally ≈0.55–0.65. An index of systolic function."),
    G("Преднатоварване", "Preload", "преднатоварван[а-я]*|предобременяван[а-я]*|preload", "Разтягането на камерата в края на диастолата (EDV или крайно-диастолното налягане).", "Ventricular stretch at the end of diastole (EDV or end-diastolic pressure)."),
    G("Следнатоварване", "Afterload", "следнатоварван[а-я]*|следобременяван[а-я]*|afterload", "Налягането (съпротивлението), срещу което камерата изтласква кръвта; главно аортното налягане.", "The pressure (resistance) against which the ventricle ejects; mainly aortic pressure."),
    G("ESPVR", "ESPVR", "ESPVR|крайно-систолн[а-я]* зависимост", "Крайно-систолна зависимост налягане–обем: P = Ees·(V − V0). Наклонът Ees е индекс на контрактилитета.", "End-systolic pressure–volume relation: P = Ees·(V − V0). The slope Ees is an index of contractility."),
    G("EDPVR", "EDPVR", "EDPVR|крайно-диастолн[а-я]* зависимост", "Пасивна (експоненциална) диастолна зависимост налягане–обем; по-стръмна при скована камера.", "Passive (exponential) diastolic pressure–volume relation; steeper in a stiff ventricle."),
    G("Закон на Франк–Старлинг", "Frank–Starling law", "Франк[ -–]+Старлинг[а-я]*", "Колкото повече се пълни камерата, толкова по-силно се съкращава; сърцето изпомпва толкова, колкото му се връща.", "The more the ventricle fills, the more forcefully it contracts; the heart pumps what returns to it."),
    G("Windkessel", "Windkessel", "Windkessel|уиндкесел[а-я]*|вятърн[а-я]* котел", "Модел на аортата като еластичен резервоар (C) и периферно съпротивление (R): поема удара в систола и поддържа налягането в диастола.", "Model of the aorta as an elastic reservoir (C) and peripheral resistance (R): absorbs the stroke in systole and maintains pressure in diastole."),
    G("S3 (трети тон)", "S3 (third heart sound)", "S3|трет(и|ия) тон|камерен галоп", "Нисък тон в края на бързото пълнене, ≈ 120–180 ms след S2. Нормален при млади; след ≈ 40 години е белег на СН или обемно претоварване.", "Low-pitched sound at the end of rapid filling, ≈ 120–180 ms after S2. Normal in the young; after about 40 it signals heart failure or volume overload."),
    G("S4 (четвърти тон)", "S4 (fourth heart sound)", "S4|четвърт(и|ия) тон|предсърден галоп", "Нисък тон точно преди S1: предсърдното съкращение срещу скована камера. Липсва при предсърдно мъждене.", "Low-pitched sound just before S1: atrial contraction into a stiff ventricle. Absent in atrial fibrillation."),
    G("Разцепване на S2", "S2 splitting", "разцепван[а-я]* на S2|разцеп[а-я]* S2|A2[–-]P2", "Интервалът между A2 и P2. Физиологично е < 30 ms при издишване и 40–50 ms при вдишване; бива широко, фиксирано (ASD) и парадоксално (LBBB, AS).", "The interval between A2 and P2. Physiologically < 30 ms in expiration and 40–50 ms on inspiration; it can be wide, fixed (ASD) or paradoxical (LBBB, AS)."),
    G("Отварящ тон (opening snap)", "Opening snap", "отварящ[а-я]* тон|opening snap|\\bOS\\b", "Висок, кратък тон при отварянето на стенотична, но още подвижна митрална клапа. По-късият интервал A2–OS означава по-тежка стеноза.", "Short, high-pitched sound as a stenotic but still mobile mitral valve opens. A shorter A2–OS interval means more severe stenosis."),
    G("Изтласкващо щракане (ejection click)", "Ejection click", "изтласкващ[а-я]* щракан[а-я]*|ejection click", "Висок звук в ранната систола, при отварянето на стенотична, но подвижна аортна или пулмонална клапа. Пулмоналното отслабва при вдишване.", "High-pitched early systolic sound as a stenotic but mobile aortic or pulmonary valve opens. The pulmonic click softens on inspiration."),
    G("Средносистолно щракане", "Midsystolic click", "средносистолн[а-я]* щракан[а-я]*|midsystolic click", "Щракане при пролапс на митралната клапа. Идва по-рано, когато камерата е по-малка (изправяне, Валсалва).", "Click of mitral valve prolapse. It comes earlier when the ventricle is smaller (standing, Valsalva)."),
    G("Скала на Levine", "Levine scale", "Levine|Левайн|степен [1-6I-VI]/6", "Степени 1–6 за сила на шума: 1 — едва доловим; 4 — с тръпка; 6 — чува се с вдигнат стетоскоп.", "Grades 1–6 for murmur loudness: 1 barely audible; 4 with a thrill; 6 heard with the stethoscope off the chest."),
    G("Шум на Austin Flint", "Austin Flint murmur", "Austin Flint|Остин Флинт", "Среднодиастолен тътен на върха при тежка аортна регургитация. Струята стеснява митралния отвор; няма opening snap.", "Mid-diastolic apical rumble in severe aortic regurgitation. The jet narrows the mitral orifice; there is no opening snap."),
    G("Шум на Graham Steell", "Graham Steell murmur", "Graham Steell|Греъм Стийл", "Висок ранен диастолен шум на пулмонална регургитация при белодробна хипертония. Усилва се при вдишване.", "High-pitched early diastolic murmur of pulmonary regurgitation due to pulmonary hypertension. Louder on inspiration."),
    G("Фонокардиограма", "Phonocardiogram", "фонокардиограм[а-я]*|ФКГ|PCG", "Запис на сърдечните тонове и шумове във времето, синхронизиран с налягането или ЕКГ.", "A time recording of heart sounds and murmurs, synchronised with pressure tracings or the ECG."),
    G("Знак на Carvallo", "Carvallo's sign", "Carvallo|Карвальо", "Усилване на шума на трикуспидалната регургитация при вдишване. Отличава десните шумове от левите.", "Increase of the tricuspid regurgitation murmur on inspiration. It distinguishes right-sided from left-sided murmurs."),
    G("Машинен шум", "Machinery murmur", "машинен шум|непрекъснат шум|machinery murmur", "Непрекъснат шум през систолата и диастолата с пик около S2, типичен за персистиращ дуктус артериозус.", "Continuous murmur through systole and diastole peaking around S2, typical of patent ductus arteriosus.")
  ];

  // текстове от общото ядро на mkSim и 3D етикетите, които може да не са в __EN
  L("Сърдечен цикъл", "Cardiac cycle"); L("Сърдечен цикъл и PV примка — PhysioNova", "Cardiac cycle and PV loop — PhysioNova"); L("ESPVR", "ESPVR"); L("EDPVR", "EDPVR"); L("EDV / ESV, mL", "EDV / ESV, mL"); L("LVSP / LVEDP", "LVSP / LVEDP"); L("EF", "EF"); L("забавено ×0,5", "slowed ×0.5");
  zRegister(ID, { name: L("Сърдечен цикъл и PV примка", "Cardiac cycle and PV loop"), view, book, tests, exp, gl, en: EN });
})();
