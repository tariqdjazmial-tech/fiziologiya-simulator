/* ===== Макро режим „В организма“: блокиране на помпа/транспортер → ефект в органа =====
   Добавя карта към симулацията на nka (сърце, дигоксин) и transport (бъбрек, диуретици),
   без да пипа старите 3D сцени. Зарежда се от js/sections/index.js.
   Физиология:
   - nka:  блок на Na⁺/K⁺-ATPазата → ↑[Na⁺]ᵢ → NCX (3Na:1Ca) работи по-слабо → ↑[Ca²⁺]ᵢ
           → по-силно съкращение (позитивен инотроп); ↑вагусов тонус → ↓HR; при токсична доза — аритмия.
   - transport: блок на преносители в нефрона → отделяне на вода, Na⁺, глюкоза, K⁺.
   Числа по Guyton & Hall (гл. 22, 28, 31, 61) и клинична фармакология. */
(function () {
  "use strict";
  if (typeof VIEWS === "undefined") return;
  const T = () => window.T, EN = (bg, en) => { try { if (en) (window.__EN = window.__EN || {})[bg] = en; } catch (e) { } return typeof window.T === "function" ? window.T(bg) : bg; };
  const fx = (v, d) => (Number.isFinite(v) ? v.toFixed(d) : "—").replace("-", "−").replace(".", ",");
  const el = (t, a, h) => { const e = document.createElement(t); if (a) e.className = a; if (h != null) e.innerHTML = h; return e; };
  const clamp = (x, a, b) => Math.min(b, Math.max(a, x));
  const pushClean = f => { (window.__cleanups = window.__cleanups || []).push(f); };

  /* обща обвивка: добавя карта „В организма“ след края на оригиналния изглед */
  function wrap(id, mount) {
    const orig = VIEWS[id]; if (typeof orig !== "function" || orig.__macro) return;
    const w = function (body) { const r = orig.call(this, body); try { addCard(body, id, mount); } catch (e) { console.error("macro", e); } return r; };
    w.__macro = 1; VIEWS[id] = w;
  }
  function addCard(body, id, mount) {
    const card = el("div", "card");
    card.style.marginTop = "14px";
    body.appendChild(card);
    mount(card, id);
  }

  /* малък стандартен 3D прозорец (графитен фон като другите теми) */
  function stage(card, h) {
    const wrap = el("div");
    wrap.id = "mw3_" + Math.random().toString(36).slice(2, 7);
    wrap.style.cssText = "position:relative;width:100%;height:" + (h || 440) + "px;border-radius:10px;overflow:hidden;background:radial-gradient(ellipse at center,#20232b,#111318)";
    card.appendChild(wrap);
    return wrap;
  }
  /* на iPad едрото 3D платно с touch-action:none улавя плъзгането и спира скрола на страницата;
     тук орбитата не е нужна (моделите се анимират сами) → платното пропуска вертикалния скрол */
  function scrollSafe(G) { try { const cv = G && G.cv; if (!cv) return; cv.style.touchAction = "pan-y"; cv.style.pointerEvents = "none"; } catch (e) { } }
  const statRow = (card) => { const d = el("div", "stats"); d.style.marginTop = "10px"; card.appendChild(d); return d; };
  function statsHTML2(a) { return a.map(x => `<div class="stat"><div class="k">${x[0]}</div><div class="v" style="font-size:16px">${x[2] ? `<span style="color:${x[2]}">${x[1]}</span>` : x[1]}</div></div>`).join(""); }

  /* ============================ nka: сърце + дигоксин ============================ */
  function mountHeart(card) {
    card.insertBefore(el("h3", null, EN("В организма: дигоксин и сърцето", "In the body: digoxin and the heart")), card.firstChild);
    const p = el("p", "small", EN(
      "Сърдечните гликозиди (дигоксин) блокират част от Na⁺/K⁺-ATPазата. Вътреклетъчният Na⁺ се покачва, затова Na⁺/Ca²⁺-обменникът изнася по-малко Ca²⁺ — систоличният Ca²⁺ расте и съкращението се усилва. Високата доза е токсична: Ca²⁺ претоварване → аритмия.",
      "Cardiac glycosides (digoxin) block part of the Na⁺/K⁺-ATPase. Intracellular Na⁺ rises, so the Na⁺/Ca²⁺ exchanger extrudes less Ca²⁺ — systolic Ca²⁺ increases and contraction strengthens. A high dose is toxic: Ca²⁺ overload → arrhythmia."));
    p.style.cssText = "margin:0 0 10px;color:var(--muted);max-width:80ch"; card.appendChild(p);

    const w3 = stage(card, 440);
    const st = statRow(card);
    const note = el("div", "note"); note.style.marginTop = "10px"; card.appendChild(note);
    const ctr = el("div"); ctr.style.marginTop = "6px"; card.appendChild(ctr);

    let dose = 1.2;                   // плазмен дигоксин, nmol/L (терапевтичен 0,6–2,0; токсичен > 3,0)
    const slider = window.slider(ctr, { label: EN("Доза дигоксин в плазмата", "Plasma digoxin"), min: 0, max: 5, step: 0.1, value: dose, d: 1, unit: "nmol/L",
      hint: EN("Терапевтично 0,6–2,0 · токсично > 3,0", "Therapeutic 0.6–2.0 · toxic > 3.0") }, () => { dose = slider.get(); recompute(); });
    const presets = el("div", "toggle"); presets.style.marginTop = "8px";
    [["0", EN("Без лекарство", "No drug"), 0], ["1.2", EN("Терапевтична", "Therapeutic"), 1.2], ["3.6", EN("Токсична", "Toxic"), 3.6]]
      .forEach(([k, lab, v]) => { const b = el("button", "b", lab); b.onclick = () => { dose = v; slider.set(v); presets.querySelectorAll("button").forEach(x => x.classList.toggle("primary", x === b)); recompute(); }; presets.appendChild(b); });
    card.appendChild(presets);

    // модел (относителни, стабилни стойности)
    let M = {};
    function recompute() {
      const Kd = 1.8, inh = dose / (dose + Kd);                 // дял блокирани помпи (Hill, n=1)
      const Nai = 14 * (1 + 1.0 * inh);                         // mmol/L
      const Ca = 1 + 1.9 * inh;                                 // систоличен Ca²⁺, относително към нормата
      const contract = 1 + 1.25 * inh;                          // контрактилитет, относително
      const HR = Math.round(72 * (1 - 0.30 * inh));             // вагусово забавяне
      const toxic = dose > 3.0;
      M = { inh, Nai, Ca, contract, HR, toxic, dose };
      st.innerHTML = statsHTML2([
        [EN("Блокирани помпи", "Pumps blocked"), fx(inh * 100, 0) + " %"],
        ["[Na⁺]ᵢ", fx(Nai, 1) + " mmol/L", inh > 0.4 ? "var(--pri)" : null],
        [EN("Систоличен Ca²⁺", "Systolic Ca²⁺"), "×" + fx(Ca, 2), inh > 0.4 ? "var(--pri)" : null],
        [EN("Контрактилитет", "Contractility"), (contract >= 1 ? "+" : "") + fx((contract - 1) * 100, 0) + " %", "var(--ok)"],
        [EN("Сърдечна честота", "Heart rate"), fx(HR, 0) + " / min"],
        [EN("Ритъм", "Rhythm"), toxic ? EN("аритмия", "arrhythmia") : EN("синусов", "sinus"), toxic ? "var(--err)" : null]
      ]);
      let n = EN(
        `При <b>${fx(dose, 1)} nmol/L</b> дигоксинът блокира <b>${fx(inh * 100, 0)} %</b> от помпите. Вътреклетъчният Na⁺ се покачва до <b>${fx(Nai, 1)} mmol/L</b>, систоличният Ca²⁺ — до <b>×${fx(Ca, 2)}</b>, и ударът става <b>${fx((contract - 1) * 100, 0)} %</b> по-силен.`,
        `At <b>${fx(dose, 1)} nmol/L</b> digoxin blocks <b>${fx(inh * 100, 0)} %</b> of the pumps. Intracellular Na⁺ rises to <b>${fx(Nai, 1)} mmol/L</b>, systolic Ca²⁺ to <b>×${fx(Ca, 2)}</b>, and the beat is <b>${fx((contract - 1) * 100, 0)} %</b> stronger.`);
      if (toxic) n += " " + EN("Дозата е <b>токсична</b>: Ca²⁺ претоварването поражда ранни/късни последеполяризации и аритмия.", "The dose is <b>toxic</b>: Ca²⁺ overload triggers after-depolarizations and arrhythmia.");
      note.innerHTML = n; if (window.linkTerms) linkTerms(note);
    }
    recompute();

    // 3D сърце от ЕКГ темата
    const ctrl = window.mk3DView("#" + w3.id, () => {
      const G = window.make3D(w3, { r: 4.4, th: 0.5, phi: 1.25, target: [0, 0.1, 0], hq: true });
      scrollSafe(G);
      const msg = el("div"); msg.style.cssText = "position:absolute;inset:0;display:flex;align-items:center;justify-content:center;color:var(--muted)";
      msg.textContent = EN("Зареждане на сърцето…", "Loading the heart…"); w3.appendChild(msg);
      const ctx = { G, H: null, tS: 0, beatT: -9, phase: 0, es: 0 };
      window.makeRealHeart(G).then(H => { if (G.dead) return; msg.remove(); ctx.H = H; H.root.scale.setScalar(1); })
        .catch(e => { msg.textContent = EN("Сърцето не можа да се зареди.", "The heart could not load."); });
      return ctx;
    }, (ctx, dt) => {
      const G = ctx.G; if (!ctx.H) { G.render(); return; }
      const HR = (M.HR || 70), base = 60 / Math.max(35, HR);
      ctx.tS += dt;
      // такт на удара; при токсичност — нерегулярни интервали (екстрасистоли)
      if (ctx.tS - ctx.beatT >= ctx.ivl || ctx.beatT < 0) {
        ctx.beatT = ctx.tS;
        ctx.ivl = M.toxic ? base * (0.45 + Math.random() * 0.9) : base;
      }
      const ph = clamp((ctx.tS - ctx.beatT) / (base * 0.42), 0, 1.2);     // фаза на систолата
      const Es = ph <= 1 ? Math.sin(Math.PI * ph) ** 2 : 0;
      const Amp = 1.2 * (M.contract || 1);
      try { ctx.H.deform({ Es: Es, Ks: 0, Ss: 0, Ts: 0, Amp: Amp, P0: [0.6, 0.6, 0.6, 0.6] }); } catch (e) { }
      G.render();
    });
    pushClean(() => ctrl && ctrl.stop && ctrl.stop());
    if (window.ORG) { } // кредитът за сърцето си го слага makeRealHeart
  }

  /* ============================ transport: бъбрек + диуретици ============================ */
  function mountKidney(card) {
    card.insertBefore(el("h3", null, EN("В организма: диуретици и бъбрекът", "In the body: diuretics and the kidney")), card.firstChild);
    const p = el("p", "small", EN(
      "Диуретиците блокират преносители по нефрона. По-малко Na⁺ се реабсорбира, затова повече Na⁺ и вода остават в урината. Къде действа лекарството решава силата и състава на урината.",
      "Diuretics block transporters along the nephron. Less Na⁺ is reabsorbed, so more Na⁺ and water stay in the urine. Where the drug acts sets the strength and the composition of the urine."));
    p.style.cssText = "margin:0 0 10px;color:var(--muted);max-width:80ch"; card.appendChild(p);

    const sel = el("div", "toggle"); card.appendChild(sel);
    const DRUGS = [
      ["furo", EN("Фуросемид", "Furosemide"), EN("бримка — NKCC2", "loop — NKCC2")],
      ["thia", EN("Тиазид", "Thiazide"), EN("дистален — NCC", "distal — NCC")],
      ["sglt", EN("SGLT2 инхибитор", "SGLT2 inhibitor"), EN("проксимален — SGLT2", "proximal — SGLT2")],
      ["spiro", EN("Спиронолактон", "Spironolactone"), EN("събир. канал — ENaC", "collecting duct — ENaC")]
    ];
    let drug = "furo", dose = 1;
    DRUGS.forEach(([k, lab], i) => { const b = el("button", "b" + (i ? "" : " primary"), lab); b.dataset.d = k; b.onclick = () => { drug = k; sel.querySelectorAll("button").forEach(x => x.classList.toggle("primary", x.dataset.d === k)); recompute(); }; sel.appendChild(b); });

    const w3 = stage(card, 420);
    const flow = el("div"); flow.style.cssText = "position:absolute;left:10px;bottom:10px;z-index:2;pointer-events:none;font-size:12.5px;font-weight:600;background:color-mix(in srgb,var(--panel) 88%,transparent);border:1px solid var(--line);border-radius:10px;padding:5px 9px;font-variant-numeric:tabular-nums"; w3.appendChild(flow);
    const st = statRow(card);
    const note = el("div", "note"); note.style.marginTop = "10px"; card.appendChild(note);
    const ctr = el("div"); ctr.style.marginTop = "6px"; card.appendChild(ctr);
    const slider = window.slider(ctr, { label: EN("Доза (дял от максималния ефект)", "Dose (fraction of maximal effect)"), min: 0, max: 100, step: 5, value: 100, d: 0, unit: "%" }, () => { dose = slider.get() / 100; recompute(); });

    // базови стойности на нормалния нефрон
    const BASE = { urine: 1.0, Na: 140, glu: 0, K: 70 };   // урина mL/min, Na⁺ mmol/ден, глюкоза g/ден, K⁺ mmol/ден
    // ефект на всеки диуретик при максимална доза (мишена, относителни/клинични порядъци)
    const EFF = {
      furo: { urine: 4.5, Na: 1400, glu: 0, K: 160, site: EN("дебелия възходящ дял на бримката на Хенле", "thick ascending limb"), tx: EN("мощна диуреза, загуба на K⁺ и Ca²⁺", "powerful diuresis, loss of K⁺ and Ca²⁺") },
      thia: { urine: 2.2, Na: 500, glu: 0, K: 130, site: EN("дисталния извит каналец", "distal convoluted tubule"), tx: EN("умерена диуреза, задържа Ca²⁺", "moderate diuresis, retains Ca²⁺") },
      sglt: { urine: 1.8, Na: 260, glu: 70, K: 85, site: EN("проксималния каналец (SGLT2)", "proximal tubule (SGLT2)"), tx: EN("глюкозурия и осмотична диуреза", "glucosuria and osmotic diuresis") },
      spiro: { urine: 1.5, Na: 230, glu: 0, K: 45, site: EN("събирателния канал (ENaC/алдостерон)", "collecting duct (ENaC/aldosterone)"), tx: EN("слаба диуреза, задържа K⁺", "weak diuresis, spares K⁺") }
    };
    let M = {};
    function recompute() {
      const e = EFF[drug], f = dose;
      const urine = BASE.urine + (e.urine - BASE.urine) * f;
      const Na = Math.round(BASE.Na + (e.Na - BASE.Na) * f);
      const glu = Math.round(e.glu * f);
      const K = Math.round(BASE.K + (e.K - BASE.K) * f);
      M = { urine, drug };
      st.innerHTML = statsHTML2([
        [EN("Диуреза", "Urine output"), "×" + fx(urine / BASE.urine, 1), f > 0 ? "var(--pri)" : null],
        [EN("Урина", "Urine flow"), fx(urine, 1) + " mL/min"],
        [EN("Na⁺ в урината", "Urinary Na⁺"), fx(Na, 0) + " mmol/" + EN("ден", "day")],
        [EN("K⁺ в урината", "Urinary K⁺"), fx(K, 0) + " mmol/" + EN("ден", "day"), drug === "spiro" ? "var(--ok)" : (K > 120 ? "var(--err)" : null)],
        [EN("Глюкоза", "Glucose"), glu > 0 ? fx(glu, 0) + " g/" + EN("ден", "day") : "0", glu > 0 ? "var(--pri)" : null]
      ]);
      note.innerHTML = EN(
        `Лекарството действа в <b>${e.site}</b>. При пълна доза диурезата е <b>×${fx(urine / BASE.urine, 1)}</b> (${fx(urine, 1)} mL/min), с <b>${fx(Na, 0)} mmol</b> Na⁺ на ден — ${e.tx}.`,
        `The drug acts in the <b>${e.site}</b>. At full dose urine output is <b>×${fx(urine / BASE.urine, 1)}</b> (${fx(urine, 1)} mL/min), with <b>${fx(Na, 0)} mmol</b> Na⁺ per day — ${e.tx}.`);
      if (window.linkTerms) linkTerms(note);
    }
    recompute();

    // 3D: реалистичен бъбрек (ORG), бавно се върти; струята отдолу е число
    const ctrl = window.mk3DView("#" + w3.id, () => {
      const G = window.make3D(w3, { r: 3.4, th: 0.5, phi: 1.3, target: [0, 0, 0], hq: true });
      scrollSafe(G);
      const msg = el("div"); msg.style.cssText = "position:absolute;inset:0;display:flex;align-items:center;justify-content:center;color:var(--muted)";
      msg.textContent = EN("Зареждане на бъбрека…", "Loading the kidney…"); w3.appendChild(msg);
      const ctx = { G, kidney: null, drops: null, tS: 0, acc: 0 };
      if (window.ORG) ORG.env(G).then(() => ORG.load("kidney")).then(k => {
        if (G.dead) return; msg.remove(); ORG.fit(k, 2.6); G.scene.add(k); ctx.kidney = k;
        ORG.credit(w3, ["kidney"]);
        // капки урина под хилуса
        const Tr = G.T, geo = new Tr.SphereGeometry(0.03, 8, 6), mat = new Tr.MeshStandardMaterial({ color: new Tr.Color(0xcdd9e3).convertSRGBToLinear(), emissive: new Tr.Color(0x4a5a6a).convertSRGBToLinear(), emissiveIntensity: 0.3, roughness: 0.25 });
        const dm = new Tr.InstancedMesh(geo, mat, 40); dm.frustumCulled = false; G.scene.add(dm); ctx.drops = dm; ctx.dq = [];
        for (let i = 0; i < 40; i++) ctx.dq.push({ t: -Math.random() * 2 });
      }).catch(() => { msg.textContent = EN("Бъбрекът не можа да се зареди.", "The kidney could not load."); });
      return ctx;
    }, (ctx, dt) => {
      const G = ctx.G; ctx.tS += dt;
      if (ctx.kidney) ctx.kidney.rotation.y += dt * 0.25;
      if (ctx.drops) {
        const Tr = G.T, o = new Tr.Object3D(), rate = (M.urine || 1) / 1.0;   // капки/s ∝ диуреза
        ctx.dq.forEach((d, i) => {
          d.t += dt * (0.6 + 0.5 * rate);
          if (d.t > 1.6) d.t -= 1.6 + Math.random() * (2.2 / Math.max(0.3, rate));
          const vis = d.t >= 0 && d.t < 1.6;
          o.position.set(-0.15 + (i % 3 - 1) * 0.07, 0.4 - d.t * 1.6, 0.1);
          o.scale.setScalar(vis ? 1 : 0.0001); o.updateMatrix(); ctx.drops.setMatrixAt(i, o.matrix);
        });
        ctx.drops.instanceMatrix.needsUpdate = true;
      }
      G.render();
      flow.innerHTML = EN("Урина", "Urine") + " = <b>" + fx(M.urine || 1, 1) + " mL/min</b>";
    });
    pushClean(() => ctrl && ctrl.stop && ctrl.stop());
  }

  wrap("nka", mountHeart);
  wrap("transport", mountKidney);
})();
