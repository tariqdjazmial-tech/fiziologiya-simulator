/* ===== respreg: Регулация на дишането — модел за 3D и тестове (надгражда viewRespReg в index.html) =====
   Уравненията (drives, model, pattern, breath) са копирани от viewRespReg (index.html ≈6482–6528), за да се тестват с Node
   (design/tools/spec-test.mjs respreg) и да захранват поетапната 3D сцена (respreg-3d.js). Живото състояние идва от стария изглед
   (window.__R3 = {s, p}); урокът, графиките, тестът (TESTS_RR) и експериментите (EXP_RR) остават.
   Guyton & Hall гл. 42 (регулация на дишането); West гл. 8. */
(function () {
  "use strict";
  const ID = "respreg";
  const cl = (v, a, b) => Math.max(a, Math.min(b, v));
  // p: co2 %, alt m, fio2 %, hco3 mmol/L, ex %, sens % (10–100), pnx % (30–200), vag 0/1, copd 0/1
  const P0 = { co2: 0, alt: 0, fio2: 21, hco3: 24, ex: 0, sens: 100, pnx: 100, vag: 0, copd: 0 };
  const q = p => ({ co2: p.co2, alt: p.alt, fio2: p.fio2, hco3: p.hco3, ex: p.ex, sens: p.sens / 100, pnx: p.pnx / 100, vag: !!p.vag, copd: !!p.copd });

  // стимули → алвеоларна вентилация, L/min (cen: централни хеморецептори, hyp: хипоксия, acid: H⁺ в кръвта, exr: натоварване)
  // Взаимодействието O₂×CO₂ е мултипликативно (Lloyd–Cunningham; Guyton & Hall гл. 42, фиг. 42-7): хипоксичният стимул расте
  // с артериалния H⁺ (PaCO₂/HCO₃⁻) и изчезва при H⁺ ≈ 22 nmol/L, а хипокапнията може само да изключи централния стимул, не да го направи
  // отрицателен. Така на височина остава умерена хипервентилация, спирана от алкалозата (остро до ≈1,65× по G&H гл. 44).
  function drives(p, P, PaO2) {
    const H = Math.pow(10, 9 - (6.1 + Math.log10(p.hco3 / (0.03 * P)))), setp = (p.copd ? 50 : 40) + (1 - p.sens) * 25, gc = p.copd ? 0.07 : 2.0, base = p.copd ? 0.6 : 4.2,
      exr = 4.2 * 0.95 * (2800 * p.ex / 100) / 200, mO2 = Math.max(0, 1 + (H - 40) / 18), hyp = (p.copd ? 16 : 22) * Math.exp(-(PaO2 - 30) / 13) * mO2;
    let cen = gc * (P - setp), acid = 1.0 * (H - 40) * (p.copd ? 0.3 : 1);
    if (base + cen + acid < 0) { const r = -base / (cen + acid); cen *= r; acid *= r; }      // хеморефлексът по CO₂/H⁺ не пада под нула
    return { cen, hyp, acid, exr, H, tot: Math.max(0, (base + cen + acid + hyp) * p.sens + exr) };
  }
  function pattern(s, p) {
    const VA = s.VA, VD = 0.15; if (VA < 0.15) return { RR: 0, VT: 0, Ti: 2 };
    let RR = 12 * Math.pow(VA / 4.2, 0.42) * Math.sqrt(p.pnx); if (p.vag) RR *= 0.6; RR = Math.min(45, Math.max(4, RR));
    const VT = VA / RR + VD; return { RR, VT, Ti: 60 / RR * 0.38 };
  }
  function model(s, p, dt) {
    const Patm = 760 * Math.exp(-p.alt / 8050), Fi = p.fio2 / 100, PIO2 = Fi * (Patm - 47), PICO2 = p.co2 / 100 * (Patm - 47), VCO2 = 200 + 2800 * p.ex / 100, Aa = p.copd ? 25 : 6, PaO2 = Math.max(15, s.O - Aa);
    const d = drives(p, s.P, PaO2); s.dr = d; let tgt = d.tot; if (s.hv > 0) { tgt = 22; s.hv -= dt; } if (s.bh) { tgt = 0; if (s.P >= 52 || PaO2 < 55) s.bh = 0; }
    s.VA += (tgt - s.VA) * Math.min(1, dt / 4);
    s.P += (0.863 * VCO2 - s.VA * (s.P - PICO2)) / 600 * dt; s.P = cl(s.P, 8, 130);
    const Oeq = Math.max(20, PIO2 - (s.P - PICO2) * (Fi + (1 - Fi) / 0.8) - (s.VA < 0.4 ? (0.4 - s.VA) * 80 : 0)); s.O += (Oeq - s.O) * Math.min(1, dt / (s.VA < 0.4 ? 40 : 12));
    s.t += dt; s.pat = pattern(s, p);
  }
  function breath(s, dt) {
    const pat = s.pat; s.br = (s.br || 0) + dt;
    if (!pat || pat.RR === 0) { s.ramp *= Math.exp(-dt * 6); s.vol *= Math.exp(-dt * 1.5); return; }
    const T = 60 / pat.RR; s.ph += dt; if (s.ph >= T) s.ph -= T;
    if (s.ph < pat.Ti) { s.ramp = pat.VT / 0.5 * (s.ph / pat.Ti); s.vol = pat.VT * (1 - Math.cos(Math.PI * s.ph / pat.Ti)) / 2; }
    else { s.ramp = Math.max(0, s.ramp - dt * 12); s.vol = pat.VT * Math.exp(-(s.ph - pat.Ti) / 0.5); }
  }
  const fresh = () => ({ P: 40, O: 100, VA: 4.2, t: 0, ph: 0, ramp: 0, vol: 0, hv: 0, bh: 0, br: 0, dr: {}, pat: null });

  const M = {
    params0: () => Object.assign({}, P0),
    // като reset() в изгледа: 1500 s моделно време до равновесие, после събитията (хипервентилация 60 s / задържане на дъха)
    init(p) { const Q = q(p), s = fresh(); for (let i = 0; i < 3000; i++) model(s, Q, 0.5); s.t = 0; if (p.hv) s.hv = 60; if (p.bh) s.bh = 1; return s; },
    step(s, p, dt) { const Q = q(p), n = Math.max(1, Math.ceil(dt / 0.25)); for (let i = 0; i < n; i++) model(s, Q, dt / n); breath(s, dt); return s; },
    derived(s, p) {
      const Q = q(p), Aa = Q.copd ? 25 : 6, PaO2 = Math.max(15, s.O - Aa), pH = 6.1 + Math.log10(Q.hco3 / (0.03 * s.P)), pat = s.pat || { RR: 0, VT: 0, Ti: 2 }, d = s.dr || {};
      const insp = pat.RR > 0 && s.ph < pat.Ti;
      return {
        PaCO2: s.P, PAO2: s.O, PaO2, pH, H: Math.pow(10, 9 - pH),           // mmHg, mmHg, mmHg, —, nmol/L
        VA: s.VA, RR: pat.RR, VT: pat.VT, Ti: pat.Ti, VE: pat.RR * pat.VT,    // L/min, /min, L, s, L/min
        cen: d.cen || 0, hyp: d.hyp || 0, acid: d.acid || 0, exr: d.exr || 0, drive: d.tot || 0,   // приноси към вентилацията, L/min
        ramp: s.ramp || 0, vol: s.vol || 0, insp: insp ? 1 : 0, hv: s.hv > 0 ? 1 : 0, bh: s.bh ? 1 : 0,
        hering: Q.vag ? 0 : cl(((s.vol || 0) - 0.6) * 1.2, 0, 1),             // активност на рецепторите за разтягане (Херинг–Бройер)
        vag: Q.vag ? 1 : 0, copd: Q.copd ? 1 : 0, sens: p.sens, pnx: p.pnx, ex: p.ex, fio2: p.fio2, alt: p.alt, co2: p.co2, hco3: p.hco3
      };
    }
  };
  (window.__M = window.__M || {})[ID] = M;

  if (typeof document === "undefined") return;   // Node: само моделът

  // ---------- браузър: оригиналният изглед (без стария 3D на #rrC) + нова поетапна 3D сцена ----------
  const STORY = { 2: "co2", 3: "alt", 4: "vag", 5: "ex", 6: "opi" };   // индекс на етапа → пресет от RR_PRE
  const S = (window.__S = window.__S || {})[ID] = { p: M.params0(), s: fresh() };
  function hook() {
    if (!window.SEC3D || !SEC3D[ID] || typeof VIEWS === "undefined" || typeof viewRespReg !== "function" || (VIEWS[ID] && VIEWS[ID].__z)) return;
    const view = function (main) {
      viewRespReg(main);                                  // без обвивката от resp-renal-3d.js (стария ствол)
      const cv = document.getElementById("rrC"); if (!cv) return;
      const h = innerWidth <= 700 ? Math.min(460, Math.round(innerHeight * 0.62)) : 460;
      const box = document.createElement("div");
      box.innerHTML = typeof wrap3D === "function" ? wrap3D("w3" + ID, h) : `<div id="w3${ID}" style="height:${h}px"></div>`;
      const el = box.firstElementChild;
      cv.parentNode.insertBefore(el, cv); cv.style.display = "none";   // 2D схемата: моделът в rLoop продължава да тече
      const get = () => {
        const R = window.__R3;
        if (R && R.s) {
          S.s = R.s;
          const rp = R.p || {};
          S.p = Object.assign({}, S.p, rp, { sens: (rp.sens != null ? rp.sens * 100 : S.p.sens), pnx: (rp.pnx != null ? rp.pnx * 100 : S.p.pnx), vag: rp.vag ? 1 : 0, copd: rp.copd ? 1 : 0, pre: (document.getElementById("rrPre") || {}).value || "" });
        }
        let d = {}; try { d = M.derived(S.s, S.p); } catch (e) { d = {}; }
        return Object.assign({}, S.s, d, { p: S.p });
      };
      // разказ: етапите 3–7 сами избират подходящото състояние, докато потребителят не избере пресет сам
      const sel = document.getElementById("rrPre");
      let user = false, auto = "";
      const onSel = e => { if (e.isTrusted && e.target === sel) { user = sel.value !== "normal"; auto = ""; } };
      document.addEventListener("change", onSel, true);
      const story = () => {
        const g = window.__stg || {}, k = Object.keys(g).find(x => /respreg/.test(x) && document.getElementById(x)), st = k && g[k].st;
        if (!st || !sel || user) return;
        const want = STORY[st.i] || "normal";
        if (sel.value !== want && (sel.value === "normal" || sel.value === auto)) { auto = want === "normal" ? "" : want; sel.value = want; sel.dispatchEvent(new Event("change")); }
      };
      const iv = setInterval(story, 400);
      let stop = () => {};
      try { const r = SEC3D[ID].mount(el, get); if (typeof r === "function") stop = r; } catch (e) { console.error(e); }
      (window.__cleanups = window.__cleanups || []).push(() => { clearInterval(iv); document.removeEventListener("change", onSel, true); stop(); });
    };
    view.__z = 1;
    VIEWS[ID] = view;
    if (location.hash.slice(1) === ID && typeof route === "function") { try { route(); } catch (e) { console.error(e); } }
  }
  hook();
})();
