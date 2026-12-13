/* ===== tubule: Тубулен транспорт и противотоков механизъм — модел за 3D и тестове (надгражда viewTubule в js/blood-renal.js) =====
   tubCalc е копиран дословно от js/blood-renal.js (≈532–543), за да се тества с Node (design/tools/spec-test.mjs tubule)
   и да захранва поетапната 3D сцена (tubule-3d.js). Моделът е стационарен: step() само брои времето.
   Живото състояние идва от стария изглед чрез getter-а, който той подава на k3Mount("tubule", …). Урокът, графиките,
   тестът (TESTS_TUB) и експериментите (EXP_TUB) остават. Guyton & Hall гл. 28–29; Boron & Boulpaep гл. 35–38. */
(function () {
  "use strict";
  const ID = "tubule";
  const cl = (v, a, b) => Math.max(a, Math.min(b, v));
  // ---- дословно от blood-renal.js ----
  function tubCalc(p) { // p:{adh 0–1 (≈ 0–10 pg/mL), resp, tal, dct, enac, aldo, vr, urea, load}
    const ae = p.adh * p.resp, G = p.tal * (0.55 + 0.45 * Math.min(1.4, p.urea) * (0.5 + 0.5 * Math.min(1, ae / 0.3))) / (0.6 + 0.4 * p.vr) / (0.85 + 0.15 * p.load);
    const Mp = Math.max(300, Math.min(1400, 300 + 900 * G));
    const Otal = 100 + 200 * (1 - p.tal), Odct = Otal - 40 * p.dct * p.tal, Umin = Math.max(50, Odct * 0.55), Umax = 0.95 * Mp;
    let U = Umin + (Umax - Umin) * (1 - Math.exp(-ae / 0.35)); U += (320 - U) * Math.min(0.8, Math.max(0, p.load - 1) * 0.35);
    const Sx = 0.5 * p.load * (1 + 2 * (1 - p.tal) + 0.5 * (1 - p.dct) + 0.25 * (1 - p.enac)) * (1 - 0.1 * (p.aldo - 1));
    const V = Sx * 1000 / U, Cosm = Sx * 1000 / 290, CH2O = V - Cosm;
    const UNa = Math.max(0.01, 0.1 * (1 + 4 * (1 - p.tal) + 1 * (1 - p.dct) + 0.6 * (1 - p.enac) + 0.8 * (p.load - 1)) * (1 - 0.3 * (p.aldo - 1)));
    const UK = 0.06 * Math.pow(p.aldo, 0.8) * (1 + 0.8 * (1 - p.tal) + 0.5 * (1 - p.dct) + 0.3 * (p.load - 1)) * (0.15 + 0.85 * p.enac);
    const fTip = 44 - 22 * (Mp - 300) / 900, Occd = Odct + (300 - Odct) * Math.min(1, ae / 0.25), fCcd = Math.max(V, fTip * Odct / Occd * 0.85);
    // Approximate segment weights, constrained by modeled fractional excretion.
    const weights = [65, 25*p.tal, 5*p.dct, 4*p.enac*Math.min(1.6,p.aldo)];
    const reabsorbed = 100 * (1 - UNa / (125 * 0.14));
    const total = weights.reduce((sum, w) => sum + w, 0);
    const segments = weights.map(w => reabsorbed * w / total);
    return { Mp, Otal, Odct, U, Sx, V, Cosm, CH2O, UNa, UK, segments, fTip, Occd, fCcd, ae };
  }
  // ---- договор на модела ----
  // параметри в мерните единици на плъзгачите: adh pg/mL (0–10); resp, aldo, urea, tal, dct, enac, vr, load — % от нормата
  const P0 = { adh: 2.5, resp: 100, aldo: 100, urea: 100, tal: 100, dct: 100, enac: 100, vr: 100, load: 100 };
  const q = p => ({ adh: p.adh / 10, resp: p.resp / 100, aldo: p.aldo / 100, urea: p.urea / 100, tal: p.tal / 100, dct: p.dct / 100, enac: p.enac / 100, vr: p.vr / 100, load: p.load / 100 });
  const GFR = 125, PCT_OUT = 44;   // mL/min: филтрат; поток в края на проксималния тубул (≈ 35 % от GFR)
  const M = {
    params0: () => Object.assign({}, P0),
    init: () => ({ t: 0 }),
    step(s, p, dt) { s.t += dt; return s; },
    derived(s, p, Rlive) {
      const Q = q(p), R = Rlive || tubCalc(Q);
      // дял на реабсорбирания филтриран Na⁺ по сегменти (%), както в стълбчетата на изгледа
      const [naP, naL, naD, naC] = R.segments;
      const FENa = R.UNa / (GFR * 0.14) * 100;   // филтриран Na⁺ = GFR × 140 mmol/L
      return {
        Uosm: R.U, V: R.V, Vday: R.V * 1.44, Mp: R.Mp, Otal: R.Otal, Odct: R.Odct, Occd: R.Occd, Pos: 290,   // mOsm/kg; mL/min; L/ден
        Cosm: R.Cosm, CH2O: R.CH2O, Sx: R.Sx,                                                              // mL/min; mOsm/min
        UNa: R.UNa * 1440, UK: R.UK * 1440, FENa,                                                          // mmol/ден; %
        fPct: GFR, fTip: R.fTip, fPctOut: PCT_OUT, fCcd: R.fCcd,                                           // mL/min по сегменти
        aqp2: cl(R.ae / 0.6, 0, 1), adhEff: R.ae,                                                          // дял вградени AQP2 (0–1)
        nkcc2: Q.tal, ncc: Q.dct, enac: Q.enac * Math.min(1.6, Q.aldo),   // активност на ENaC (1 = норма)
        aldo: Q.aldo, vr: Q.vr, urea: Q.urea, load: Q.load,
        utA: cl(R.ae / 0.3, 0, 1) * Math.min(1.4, Q.urea),                                                 // рециклиране на урея (UT-A1/3)
        naP, naL, naD, naC,
        grad: R.Mp - 300,                                                                                  // кортико-папиларен градиент, mOsm/kg
        conc: R.U > 320 ? 1 : R.U < 260 ? -1 : 0                                                            // 1 концентрирана, −1 разредена
      };
    }
  };
  (window.__M = window.__M || {})[ID] = M;

  if (typeof document === "undefined") return;   // Node: само моделът

  // ---------- браузър: оригиналният изглед без стария 3D (k3Mount) и с нова поетапна 3D сцена ----------
  const STORY = { 5: "dehyd", 6: "furo" };   // индекс на етапа → пресет от TUB_PRE
  const S = (window.__S = window.__S || {})[ID] = { p: M.params0(), s: M.init() };
  function hook() {
    if (!window.SEC3D || !SEC3D[ID] || typeof VIEWS === "undefined" || typeof viewTubule !== "function" || (VIEWS[ID] && VIEWS[ID].__z)) return;
    const view = function (main) {
      let live = null;
      const k3 = window.k3Mount;
      window.k3Mount = (kind, cv, g) => { if (kind === ID) { live = g; return; } if (typeof k3 === "function") k3(kind, cv, g); };
      try { viewTubule(main); } finally { window.k3Mount = k3; }
      const cv = document.getElementById("tbC"); if (!cv) return;
      const h = innerWidth <= 700 ? Math.min(460, Math.round(innerHeight * 0.62)) : 460;
      const box = document.createElement("div");
      box.innerHTML = typeof wrap3D === "function" ? wrap3D("w3" + ID, h) : `<div id="w3${ID}" style="height:${h}px"></div>`;
      const el = box.firstElementChild;
      cv.parentNode.insertBefore(el, cv); cv.style.display = "none";   // 2D схемата остава скрита
      const sel = document.getElementById("tbPre");
      const get = () => {
        let R = null, seg = null;
        if (live) { try { const L = live(); if (L && L.p) { R = L.R; seg = L.seg; const lp = L.p; S.p = { adh: lp.adh * 10, resp: lp.resp * 100, aldo: lp.aldo * 100, urea: lp.urea * 100, tal: lp.tal * 100, dct: lp.dct * 100, enac: lp.enac * 100, vr: lp.vr * 100, load: lp.load * 100, pre: sel ? sel.value : "" }; } } catch (e) { /* изгледът още не е готов */ } }
        S.s.t = performance.now() / 1000;
        let d = {}; try { d = M.derived(S.s, S.p, R); } catch (e) { d = {}; }
        return Object.assign({}, S.s, d, { seg, p: S.p });
      };
      // разказ: етапите 6–7 сами избират подходящото състояние, докато потребителят не избере пресет сам
      let user = false, auto = "";
      const onSel = e => { if (e.isTrusted && e.target === sel) { user = sel.value !== "normal"; auto = ""; } };
      document.addEventListener("change", onSel, true);
      const story = () => {
        const g = window.__stg || {}, k = Object.keys(g).find(x => /tubule/.test(x) && document.getElementById(x)), st = k && g[k].st;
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
