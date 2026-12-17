/* ===== gfr: Гломерулна филтрация и клирънс — модел за 3D и тестове (надгражда viewGFR в js/blood-renal.js) =====
   Уравненията (piLP, gfrCore, gfrSolve) са копирани дословно от js/blood-renal.js (≈398–410), за да се тестват с Node
   (design/tools/spec-test.mjs gfr) и да захранват поетапната 3D сцена (gfr-3d.js). Моделът е стационарен: step() само брои времето.
   Живото състояние идва от стария изглед чрез getter-а, който той подава на k3Mount("gfr", …). Урокът, клирънсът, графиките,
   тестът (TESTS_GFR) и експериментите (EXP_GFR) остават. Guyton & Hall гл. 27; Boron & Boulpaep гл. 34. */
(function () {
  "use strict";
  const ID = "gfr";
  const cl = (v, a, b) => Math.max(a, Math.min(b, v));
  // ---- дословно от blood-renal.js ----
  const piLP = C => 2.1 * C + 0.16 * C * C + 0.009 * C * C * C;   // Landis–Pappenheimer, C в g/dL → mmHg
  // Налягането в капсулата на Боуман зависи от тубулния поток: p.pb е стойността при GFR 125 mL/min, а при по-малка
  // филтрация то спада (до −8 mmHg при GFR 0) и при по-голяма расте. Без това филтрацията спираше твърде рязко
  // (аферентен тонус ×2 → GFR 0), а хипопротеинемията я удвояваше. Guyton & Hall гл. 27: P_B ≈ 18 mmHg в норма.
  const PB_K = 8 / 125, pbAt = (p, G) => Math.max(4, p.pb + PB_K * (G - 125) * cl(1 - (p.pb - 18) / 12, 0, 1));   // при обструкция (P_B ≥ 30) налягането се задава от запушването
  function filt(p, RPF, Pgc, pb, prof) {
    const N = 40; let Q = RPF, C = p.prot, G = 0;
    for (let i = 0; i < N; i++) { const net = Pgc - pb - piLP(C), f = Math.max(0, net) * p.kf / N; const df = Math.min(f, Q * 0.9); G += df; C = C * Q / (Q - df); Q -= df; if (prof) prof.push([i / (N - 1), Pgc, pb + piLP(C), net]); }
    return { G, C };
  }
  function gfrCore(p, Ra) {   // p:{map,Re,prot,pb,kf,hct}
    const Rv = 0.0127, Pv = 4, R = Ra + p.Re + Rv, RBF = Math.max(0, (p.map - Pv) / R), RPF = RBF * (1 - p.hct / 100), Pgc = p.map - RBF * Ra;
    let lo = 0, hi = filt(p, RPF, Pgc, pbAt(p, 0)).G;                       // G = F(P_B(G)): F намалява с P_B, P_B расте с G → един корен
    for (let i = 0; i < 24 && hi - lo > 0.02; i++) { const m = (lo + hi) / 2; filt(p, RPF, Pgc, pbAt(p, m)).G > m ? lo = m : hi = m; }
    const pb = pbAt(p, (lo + hi) / 2), prof = [], r = filt(p, RPF, Pgc, pb, prof);
    return { RBF, RPF, Pgc, GFR: r.G, FF: RPF ? r.G / RPF : 0, piE: piLP(r.C), prof, Ra, pb };
  }
  const GFR_RA0 = 0.0364, GFR_RE0 = 0.0382;
  function gfrSolve(p) {
    const Ra0 = GFR_RA0 * p.aff, base = gfrCore(p, Ra0); if (!p.auto) return base;
    // миогенен отговор + тубулогломерулна обратна връзка: аферентното съпротивление се настройва (в граници); компенсира ≈ 75 % от вътрешните промени
    const tgt0 = 125 * (1 + 0.08 * (p.map - 100) / 100) * (p.kf / 12.5 > 1 ? 1 : Math.pow(p.kf / 12.5, 0.15)), tgt = tgt0 + (gfrCore(Object.assign({}, p, { map: 100 }), Ra0).GFR - 125) * 0.25; let lo = Ra0 * 0.35, hi = Ra0 * 3.2;
    if (gfrCore(p, lo).GFR < tgt) return gfrCore(p, lo); if (gfrCore(p, hi).GFR > tgt) return gfrCore(p, hi);
    for (let i = 0; i < 40; i++) { const m = (lo + hi) / 2; gfrCore(p, m).GFR > tgt ? lo = m : hi = m; } return gfrCore(p, (lo + hi) / 2);
  }
  // ---- договор на модела ----
  // параметри като GFR_PRE: map mmHg, aff/eff — множители на тонуса (1 = норма), prot g/dL, pb mmHg, kf mL/min/mmHg, hct %, auto 0/1
  const P0 = { map: 100, aff: 1, eff: 1, prot: 7, pb: 18, kf: 12.5, hct: 45, auto: 1 };
  const q = p => ({ map: p.map, aff: p.aff, Re: GFR_RE0 * p.eff, prot: p.prot, pb: p.pb, kf: p.kf, hct: p.hct == null ? 45 : p.hct, auto: !!p.auto });
  let memo = { k: "", R: null };
  const solve = Q => { const k = JSON.stringify(Q); if (k !== memo.k) memo = { k, R: gfrSolve(Q) }; return memo.R; };
  const M = {
    params0: () => Object.assign({}, P0),
    init: () => ({ t: 0 }),
    step(s, p, dt) { s.t += dt; return s; },
    derived(s, p, Rlive) {
      const Q = q(p), R = Rlive || solve(Q), pr = R.prof, pi0 = piLP(Q.prot);
      const nfpA = pr.length ? pr[0][3] : 0, nfpE = pr.length ? pr[pr.length - 1][3] : 0;
      let eq = 1; for (const r of pr) if (r[3] <= 0.05) { eq = r[0]; break; }      // точка на филтрационно равновесие (дял от дължината)
      const affRel = R.Ra / GFR_RA0;                                                 // реален аферентен тонус след ауторегулацията
      return {
        GFR: R.GFR, RBF: R.RBF, RPF: R.RPF, FF: R.FF, Pgc: R.Pgc, piA: pi0, piE: R.piE, pb: R.pb == null ? Q.pb : R.pb,   // mL/min, mmHg
        nfpA, nfpE, nfp: (nfpA + nfpE) / 2, eqFrac: eq, Kf: Q.kf, map: Q.map,
        affTone: affRel, effTone: p.eff, autoOn: Q.auto ? 1 : 0, prot: Q.prot, prof: pr,
        Cin: R.GFR, Cpah: 0.9 * R.RPF,                                              // клирънс на инулин = GFR; PAH ≈ 90 % от RPF (mL/min)
        Ufl: R.GFR * 1440 / 1000                                                    // първична урина L/ден
      };
    }
  };
  (window.__M = window.__M || {})[ID] = M;

  if (typeof document === "undefined") return;   // Node: само моделът

  // ---------- браузър: оригиналният изглед без стария 3D (k3Mount) и без клетъчния STG_GFILT; нова поетапна 3D сцена ----------
  const STORY = { 4: "sym", 5: "ang", 6: "gn" };   // индекс на етапа → пресет от GFR_PRE
  const S = (window.__S = window.__S || {})[ID] = { p: M.params0(), s: M.init() };
  function hook() {
    if (!window.SEC3D || !SEC3D[ID] || typeof VIEWS === "undefined" || typeof viewGFR !== "function" || (VIEWS[ID] && VIEWS[ID].__z)) return;
    const view = function (main) {
      let live = null;
      const k3 = window.k3Mount;
      window.k3Mount = (kind, cv, g) => { if (kind === "gfr") { live = g; return; } if (typeof k3 === "function") k3(kind, cv, g); };
      try { viewGFR(main); } finally { window.k3Mount = k3; }
      const cv = document.getElementById("gfC"); if (!cv) return;
      const h = innerWidth <= 700 ? Math.min(460, Math.round(innerHeight * 0.62)) : 460;
      const box = document.createElement("div");
      box.innerHTML = typeof wrap3D === "function" ? wrap3D("w3" + ID, h) : `<div id="w3${ID}" style="height:${h}px"></div>`;
      const el = box.firstElementChild;
      cv.parentNode.insertBefore(el, cv); cv.style.display = "none";   // 2D схемата остава скрита
      const sel = document.getElementById("gfPre");
      const get = () => {
        let R = null;
        if (live) { try { const L = live(); if (L && L.p) { R = L.R; const lp = L.p; S.p = { map: lp.map, aff: lp.aff, eff: lp.Re / GFR_RE0, prot: lp.prot, pb: lp.pb, kf: lp.kf, hct: lp.hct, auto: lp.auto ? 1 : 0, pre: sel ? sel.value : "" }; } } catch (e) { /* изгледът още не е готов */ } }
        S.s.t = performance.now() / 1000;
        let d = {}; try { d = M.derived(S.s, S.p, R); } catch (e) { d = {}; }
        return Object.assign({}, S.s, d, { p: S.p });
      };
      // разказ: етапите 5–7 сами избират подходящото състояние, докато потребителят не избере пресет сам
      let user = false, auto = "";
      const onSel = e => { if (e.isTrusted && e.target === sel) { user = sel.value !== "normal"; auto = ""; } };
      document.addEventListener("change", onSel, true);
      const story = () => {
        const g = window.__stg || {}, k = Object.keys(g).find(x => /gfr/.test(x) && document.getElementById(x)), st = k && g[k].st;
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
