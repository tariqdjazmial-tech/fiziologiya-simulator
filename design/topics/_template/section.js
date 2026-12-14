/* ===== <id>: <заглавие> — модел, урок, тест (шаблон; копирай в site/js/sections/<id>.js) =====
   Спецификация: design/topics/<id>/spec.json. Източници: … */
(function () {
  "use strict";
  const ID = "_template";
  // ---------- МОДЕЛ (чист JS, без DOM; тества се с node design/tools/spec-test.mjs <id>) ----------
  const M = {
    params0: () => ({ Vrest: -70, Rm: 20, Cm: 0.5, I: 0 }),        // mV, MΩ, nF, nA
    init: p => ({ t: 0, V: p.Vrest }),                             // ms, mV
    step(s, p, dt) { const dV = (p.Vrest - s.V) / (p.Rm * p.Cm) + p.I / p.Cm; return { t: s.t + dt, V: s.V + dt * dV }; },
    derived: (s, p) => ({ tau: p.Rm * p.Cm })                      // ms
  };
  (window.__M = window.__M || {})[ID] = M;
  if (typeof zRegister !== "function") return;                     // в Node спираме тук

  // ---------- СЪСТОЯНИЕ: единственият източник за 3D и 2D ----------
  const S = (window.__S = window.__S || {})[ID] = { p: M.params0(), s: null };
  S.s = M.init(S.p);

  function view(main) {
    // mkSim(main,{sl,ev,pre,init,step,stats,note,plots,exp}) — вж. site/js/sys2.js и PROJECT_MAP.md
    main.innerHTML = `<h2>…</h2><p class="lead">…</p>` + wrap3D("w3" + ID, 440);
    const get = () => Object.assign({}, S.s, M.derived(S.s, S.p), { p: S.p });
    if (window.SEC3D && SEC3D[ID]) (window.__cleanups = window.__cleanups || []).push(SEC3D[ID].mount(document.getElementById("w3" + ID), get));
  }
  // ---------- ТЕСТ: формат на въпроса (index.html: experiments()/testCard/viewTest) ----------
  // { q, opts:[4 отговора], a, expl, why:[4 реда], lvl:"R|U|A", stg:N }
  //  a    — индекс на верния отговор в opts (оригиналния ред). При всяко показване отговорите се разбъркват
  //         равномерно; А/Б/В/Г (A/B/C/D на EN) са по позиция; в store се пази оригиналният индекс.
  //  expl — общо обяснение (старо име `e` също се приема). why — по желание, успоредно на opts: защо всеки
  //         отговор е верен/грешен. След отговор: why[избран] („Защо е грешен твоят отговор“), why[a]
  //         („Защо е верен“), после expl. Вместо why може opts:[{t:"…", why:"…"}].
  //  lvl  — R запомняне, U разбиране, A приложение/казус (за баланса 20/40/40 %).
  //  stg  — номер на етапа (от 1): бутон „Виж в 3D“ → таб „Симулация“ и __stg[ID].go(stg-1).
  //  Всеки текст през L(bg, en), за да влезе в __EN. Пример:
  const L = (bg, en) => { if (en) (window.__EN = window.__EN || {})[bg] = en; return bg; };
  const tests = [
    { q: L("Vm = −90 mV, E_K = −94 mV. Нетният K⁺ ток е:", "Vm = −90 mV, E_K = −94 mV. The net K⁺ current is:"),
      opts: [L("Нула", "Zero"), L("Голям, навътре", "Large, inward"), L("Малък, навън", "Small, outward"), L("Малък, навътре", "Small, inward")], a: 2,
      why: [L("Нулев е само при Vm = E_K.", "It is zero only when Vm = E_K."), L("Движещата сила е само 4 mV.", "The driving force is only 4 mV."),
            L("Vm − E_K = +4 mV > 0 → K⁺ излиза.", "Vm − E_K = +4 mV > 0 → K⁺ leaves."), L("Знакът е обърнат: Vm е над E_K.", "The sign is reversed: Vm is above E_K.")],
      expl: L("I_K = g_K·(Vm − E_K) (Guyton, гл. 5).", "I_K = g_K·(Vm − E_K) (Guyton, ch. 5)."), lvl: "U", stg: 2 },
  ];
  if (typeof zSection === "function") zSection(ID, { sec: "I", after: "ghk", t: "…" }); // само за НОВА тема
  zRegister(ID, { name: "…", view, book: { title: "…", lead: "…", adv: "…", secs: [], key: [] }, tests, exp: [], gl: [], en: {} });
})();
