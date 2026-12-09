/* ===== lungmech: Механика на дишането — модел за 3D и тестове (надгражда viewLungMech в index.html) =====
   Моделът е същият като в стария изглед (lmDerive + стъпката на дишането), изнесен като чист JS без DOM,
   за да се тества с Node (design/tools/spec-test.mjs lungmech) и да захранва 3D сцената (lungmech-3d.js).
   Урокът, тестът (TESTS_LM), експериментите (EXP_LM) и речникът остават в стария код.
   Guyton & Hall гл. 38; West, Respiratory Physiology гл. 7. Време: секунди. */
(function () {
  "use strict";
  const ID = "lungmech";
  const cl = (v, a, b) => Math.max(a, Math.min(b, v));

  // статични обеми и спирометрия (= lmDerive от index.html)
  function stat(p) {
    const sf = 0.35 + 0.65 * p.surf / 100, c = p.C / 0.2 * sf, r = p.R / 2.5, CL = p.C * sf * (p.ptx ? 0.5 : 1), Crs = 1 / (1 / CL + 1 / 0.2);
    let TLC, RV;
    if (c < 1) { TLC = 5.8 * (0.45 + 0.55 * c); RV = 1.2 * (0.75 + 0.25 * c); } else { TLC = 5.8 * (1 + 0.12 * (c - 1)); RV = 1.2 + 0.9 * (c - 1); }
    RV = Math.min(RV + 0.12 * (r - 1), TLC - 1.4); if (p.ptx) TLC = RV + (TLC - RV) * 0.55;
    const VC = TLC - RV, ERV = 0.24 * VC, FRC = RV + ERV, tauF = 0.62 * Math.pow(r, 0.7) * Math.pow(c, c > 1 ? 0.9 : 0.6),
      FVC = VC * Math.max(0.6, 1 - 0.03 * (r - 1)), FEV1 = FVC * (1 - Math.exp(-1 / tauF));
    return { sf, c, CL, Crs, TLC, RV, VC, ERV, FRC, IRV: Math.max(0, VC - ERV - p.VT), tauF, FVC, FEV1, tauE: p.R * Crs };
  }
  const press = (s, p, D) => { const Palv = -p.R * s.flow, Ptp = 5 + s.V / (p.C * D.sf); return { Palv, Ptp, Ppl: Palv - Ptp }; };

  const M = {
    params0: () => ({ C: 0.2, R: 2.5, surf: 100, VT: 0.5, RR: 12, VD: 0.15, ptx: 0 }),
    init: () => ({ t: 0, ph: 0, V: 0, flow: 0, Vmax: 0, Vend: 0, PplMin: -5, PalvMin: 0, PalvMax: 0, _c: null }),
    step(s, p, dt) {
      const D = stat(p), T = 60 / p.RR, Ti = T / 3, n = Math.max(1, Math.ceil(dt / 0.005)), h = dt / n;
      const c = s._c || (s._c = { vmax: 0, pmin: 0, amin: 0, amax: 0 });
      for (let i = 0; i < n; i++) {
        s.ph += h;
        if (s.ph >= T) { s.ph -= T; s.Vmax = c.vmax; s.PplMin = c.pmin; s.PalvMin = c.amin; s.PalvMax = c.amax; s.Vend = s.V; c.vmax = s.V; c.pmin = 0; c.amin = 0; c.amax = 0; }
        const insp = s.ph < Ti;
        s.flow = insp ? p.VT * Math.PI / (2 * Ti) * Math.sin(Math.PI * s.ph / Ti) : -s.V / Math.max(D.tauE, Math.min(0.6, (T - Ti) / 5)) * (1 - Math.exp(-(s.ph - Ti) / 0.25));   // долна граница на τ само за видимост; при бързо дишане издишването е активно
        s.V = cl(s.V + s.flow * h, 0, D.TLC - D.FRC);
        const P = press(s, p, D);
        c.vmax = Math.max(c.vmax, s.V); c.pmin = Math.min(c.pmin, P.Ppl); c.amin = Math.min(c.amin, P.Palv); c.amax = Math.max(c.amax, P.Palv);
      }
      s.t += dt; return s;
    },
    derived(s, p) {
      const D = stat(p), P = press(s, p, D), T = 60 / p.RR, Ti = T / 3;
      const Vabs = D.FRC + s.V, a = cl((Vabs - D.RV) / (D.TLC - D.RV), 0, 1), sp = p.surf / 100;
      const collapse = cl((40 - p.surf) / 40, 0, 1);
      const rAlv = 100 * Math.cbrt(Vabs / D.FRC) * (1 - 0.35 * collapse);
      const Tsurf = (1 - sp) * 50 + sp * (5 + 20 * a);                 // mN/m (= dyn/cm)
      const Plap = 2 * Tsurf * 1e-3 / (rAlv * 1e-6) / 98.07;           // Лаплас, Pa → cmH₂O
      const Wel = 0.5 * p.VT * p.VT / D.Crs, Wres = p.R * Math.pow(p.VT * Math.PI / (2 * Ti), 2) * Ti / 2;
      return Object.assign({}, D, P, {
        PplL: p.ptx ? 0 : P.Ppl, PplR: P.Ppl, insp: s.flow > 0 ? 1 : 0, Vabs,
        ratio: 100 * D.FEV1 / D.FVC, VE: p.VT * p.RR, VA: Math.max(0, p.VT - p.VD) * p.RR,
        WOB: (Wel + Wres) * 0.098 * p.RR, rAlv, Tsurf, Plap, collapse, rAw: Math.pow(2.5 / p.R, 0.25),
        surf: p.surf, ptx: p.ptx, RR: p.RR, VT: p.VT, R: p.R, C: p.C,
        // за 3D: колко е изразена всяка патология (0–1) и размерът на белия дроб спрямо нормата
        fibK: cl((0.2 - p.C) / 0.13, 0, 1),                 // фиброза: твърд, малък, ретикуларен
        emphK: cl((p.C - 0.2) / 0.16, 0, 1),                // емфизем: голям, плоска диафрагма, були
        obsK: cl((p.R - 2.5) / 9.5, 0, 1),                  // обструкция: тесни бронхи, слуз
        sizeK: Math.cbrt(Vabs / 2.554),                     // линеен размер спрямо нормата в средата на вдишването
        hyperK: cl((D.FRC - 2.304) / 1.2, 0, 1),            // хиперинфлация (FRC над нормата)
        pre: p.pre || ""
      });
    }
  };
  (window.__M = window.__M || {})[ID] = M;

  if (typeof document === "undefined") return;   // Node: само моделът

  // ---------- браузър: стария изглед + нова поетапна 3D сцена ----------
  const S = (window.__S = window.__S || {})[ID] = { p: M.params0(), s: M.init() };
  // пресет за етапа (сценарий): само ако потребителят не е избрал друг пресет
  const STORY = { 3: "rds", 4: "asthma", 6: "ptx" };

  function hook() {
    if (!window.SEC3D || !SEC3D[ID] || typeof VIEWS === "undefined" || !VIEWS[ID] || VIEWS[ID].__z) return;
    const prev = VIEWS[ID];
    const view = function (main) {
      prev(main);
      const wrapOld = document.getElementById("lmWrap"); if (!wrapOld) return;
      // спираме стария 3D гръден кош (lungThorax) и махаме бутоните за изгледа му
      if (typeof window.__cleanup === "function") { try { window.__cleanup(); } catch (e) { /* вече спрян */ } }
      window.__cleanup = null;
      main.querySelectorAll("[data-lv]").forEach(b => { const row = b.parentNode; b.remove(); if (row && !row.children.length) row.remove(); });
      const h = innerWidth <= 700 ? Math.min(460, Math.round(innerHeight * 0.62)) : 460;
      wrapOld.innerHTML = typeof wrap3D === "function" ? wrap3D("w3" + ID, h) : `<div id="w3${ID}" style="height:${h}px"></div>`;
      const el = wrapOld.firstElementChild;
      const sel = document.getElementById("lmPre");
      let user = false, auto = "";
      const onSel = e => { if (e.isTrusted && e.target === sel) { user = sel.value !== "normal"; auto = ""; } };
      document.addEventListener("change", onSel, true);
      let lastI = -1;
      const story = () => {
        const g = window.__stg || {}, k = Object.keys(g).find(x => /lungmech/.test(x) && document.getElementById(x)), st = k && g[k].st;
        if (!st || !sel || user) return;
        const want = STORY[st.i] || "normal";
        if (sel.value !== want && (sel.value === "normal" || sel.value === auto)) { auto = want === "normal" ? "" : want; sel.value = want; sel.dispatchEvent(new Event("change")); }
        if (st.i !== lastI) { lastI = st.i; if (st.i === 5) { const b = document.getElementById("spF"); if (b) b.click(); } }
      };
      const get = () => {
        const R = window.__R3;
        if (R && R.p) { S.p = Object.assign({}, R.p, { pre: sel ? sel.value : "" }); S.s.V = R.V; S.s.flow = R.flow; }
        let d = {}; try { d = M.derived(S.s, S.p); } catch (e) { d = {}; }
        return Object.assign({}, S.s, d, { p: S.p });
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
  window.__lmHook = hook;   // lungmech-3d.js може да се зареди след модела — тогава вика hook() сам
})();
