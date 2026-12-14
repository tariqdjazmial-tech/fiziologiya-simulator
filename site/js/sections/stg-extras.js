/* ===== Добавки върху старите 3D сцени (STG_AP — ap, STG_CH — channels) =====
   Сцените в index.html не се променят. Тук само:
   - каналите са в цвета на йона си (Na⁺ оранжев, K⁺ виолетов), и схемата, и реалната PDB повърхност; K⁺ йоните са #7950f2;
   - стойности с мерни единици в долния ляв ъгъл (ap: Vₘ и t; channels: Vₘ, Pₒ, i, йона/s от модела __M.channels).
   Зарежда се от js/sections/index.js преди темите. */
(function () {
  "use strict";
  if (typeof MK === "undefined") return;
  const NA = [0xf76707, 0xfd7e14, 0xe8590c, 0xff922b], KV = [0x7950f2, 0x845ef7, 0x7048e8, 0x9775fa];
  const fx = (v, d) => (Number.isFinite(v) ? v.toFixed(d) : "—").replace("-", "−").replace(".", ",");
  const tr = (bg, en) => { try { if (en) (window.__EN = window.__EN || {})[bg] = en; return typeof window.T === "function" ? window.T(bg) : bg; } catch (e) { return bg; } };
  const glb = n => { try { return eval(n); } catch (e) { return null; } };   // const STG_* са глобални лексикални имена

  /* временно подменя цветовете, с които старата сцена строи каналите и йоните */
  function withColors(map, fn) {
    const oV = MK.vgChan, oP = MK.pool, oM = MK.mat, sw = h => (map[h] !== undefined ? map[h] : h);
    if (oV) MK.vgChan = function (T, o) { if (o && o.col) o = Object.assign({}, o, { col: o.col.map((c, i) => map.__col && map.__col[o.col[0]] ? map.__col[o.col[0]][i % 4] : sw(c)) }); return oV.call(this, T, o); };
    if (oP) MK.pool = function (T, c, ...a) { return oP.call(this, T, sw(c), ...a); };
    if (oM && map.__mat) MK.mat = function (T, c, ...a) { return oM.call(this, T, sw(c), ...a); };
    try { return fn(); } finally { MK.vgChan = oV; MK.pool = oP; MK.mat = oM; }
  }
  /* реалната PDB повърхност идва асинхронно (MK.realize, renderOrder 4): боядисваме я, щом се появи */
  function paintGhost(g, hex, glow, op) {
    let n = 0;
    g.traverse(o => {
      if (!o.isMesh || o.renderOrder !== 4 || o.userData.pnTint) return;
      /* molMat има бял ръбов отблясък (MK.skin), който избелява цвета → прост материал в цвета на йона */
      const T = window.THREE, old = o.material, c = new T.Color(hex);
      if (T.Color.prototype.convertSRGBToLinear) c.convertSRGBToLinear();
      o.material = new T.MeshStandardMaterial({ color: c, emissive: c.clone(), emissiveIntensity: glow == null ? 0.25 : glow, roughness: 0.6, metalness: 0,
        transparent: true, opacity: op || 0.6, depthWrite: false });
      if (old && old.dispose) old.dispose(); o.userData.pnTint = 1; n++;
    });
    return n;
  }
  const fixLegend = (cfg, rep, add) => { if (!cfg.legend) return; cfg.legend = cfg.legend.map(r => (rep[r[0]] ? [rep[r[0]], ...r.slice(1)] : r)); if (add) add.forEach(a => { if (!cfg.legend.some(r => r[1] === a[1])) cfg.legend.unshift(a); }); };

  /* ---------- ap ---------- */
  const AP = glb("STG_AP");
  if (AP && !AP.__pn) {
    AP.__pn = 1;
    fixLegend(AP, { "#9c36b5": "#7950f2" }, [["#7950f2", tr("K⁺ канал", "K⁺ channel"), "box"], ["#f76707", tr("Na⁺ канал", "Na⁺ channel"), "box"]]);
    const b0 = AP.build, u0 = AP.update;
    AP.build = function (G, T, ctx) {
      const map = { 0x9c36b5: 0x7950f2, __col: { 0xc92a2a: NA, 0x7048e8: KV } };
      return withColors(map, () => b0.call(this, G, T, ctx));
    };
    const TT = [[0, 0.5], [0.5, 1.0], [1.0, 1.4], [1.4, 1.8], [1.8, 3.0], [3.0, 4.5], [4.5, 6]];   // същата времева ос като в STG_AP.update
    AP.update = function (ctx, i, u, dt, t) {
      const r = u0.apply(this, arguments);
      if (!ctx.pnDone && ctx.na && ctx.k) { paintGhost(ctx.na.g, NA[0], 0.25, 0.6); if (paintGhost(ctx.k.g, KV[0], 0.25, 0.6)) ctx.pnDone = 1; }
      const tt = TT[i] || TT[0], tA = tt[0] + (tt[1] - tt[0]) * Math.min(1, Math.max(0, u));
      if (ctx.vm && Number.isFinite(ctx.Vm)) ctx.vm.innerHTML = `Vₘ = <b>${fx(ctx.Vm, 0)} mV</b> · t = <b>${fx(tA, 1)} ms</b>`;
      return r;
    };
  }

  /* ---------- channels ---------- */
  const CH = glb("STG_CH");
  if (CH && !CH.__pn) {
    CH.__pn = 1;
    // спиралите на KcsA стават виолетови (K⁺ канал); кислородите и водата остават
    const HX = { 0x748ffc: 0x7048e8, 0x4dabf7: 0x9775fa, 0xe599f7: 0xb197fc, 0x9c36b5: 0x7950f2, __mat: 1 };
    fixLegend(CH, { "#9c36b5": "#7950f2", "#748ffc": "#7048e8", "#4dabf7": "#9775fa", "#e599f7": "#b197fc" });
    const b0 = CH.build, u0 = CH.update;
    CH.build = function (G, T, ctx) { return withColors(HX, () => b0.call(this, G, T, ctx)); };
    CH.update = function (ctx, i) {
      const r = u0.apply(this, arguments);
      try {
        const M = window.__M && __M.channels, S = window.__S && __S.channels;
        if (ctx.vm && M && S && S.s) {
          const d = M.derived ? M.derived(S.s, S.p) : {}, v = S.s.Vm;
          const po = d.PoK != null ? d.PoK : d.Po, i1 = d.iK != null ? d.iK : d.i, ips = d.ionsPerS;
          const e = ips > 0 ? Math.floor(Math.log10(ips)) : 0, mant = ips > 0 ? ips / Math.pow(10, e) : 0;
          ctx.vm.innerHTML = `Vₘ = <b>${fx(v, 0)} mV</b> · Pₒ = <b>${fx(po, 2)}</b> · i = <b>${fx(i1, 2)} pA</b>` + (ips > 0 ? (/Na⁺/.test(((CH.stages || [])[i] || {}).t || "") ? ` · Na⁺ ≈ 0 · ${tr("K⁺ : Na⁺ ≈ 1000 : 1", "K⁺ : Na⁺ ≈ 1000 : 1")}` : ` · <b>${fx(mant, 1)}·10<sup>${e}</sup></b> ${tr("K⁺/s (макс. ≈ 10⁸)", "K⁺/s (max ≈ 10⁸)")}`) : "");
          ctx.vm.style.display = "";
        }
      } catch (e) { }
      return r;
    };
  }

  /* ===================== общи добавки за раздел I ===================== */
  /* боядисва наново материали в поддърво по hex (sRGB); клонира материала, за да не пипа кеширани/споделени */
  function recolor(root, map) {
    if (!root || !root.traverse) return;
    const T = window.THREE, has = h => Object.prototype.hasOwnProperty.call(map, h);
    const conv = (c) => { const lin = c.clone(); if (lin.convertLinearToSRGB) lin.convertLinearToSRGB(); return [lin.getHex(), c.getHex()]; };
    root.traverse(o => {
      if (!o.material) return;
      const one = m => {
        if (!m || m.userData.pnRC || !m.color) return m;
        const [sh, rh] = conv(m.color), k = has(sh) ? sh : has(rh) ? rh : null;
        let ek = null; if (m.emissive) { const [es, er] = conv(m.emissive); ek = has(es) ? es : has(er) ? er : null; }
        if (k == null && ek == null) return m;
        const n = m.clone(); n.userData.pnRC = 1;
        if (k != null) { const c = new T.Color(map[k]); if (k === sh && c.convertSRGBToLinear) c.convertSRGBToLinear(); n.color.copy(c); }
        if (ek != null) { const c = new T.Color(map[ek]); if (c.convertSRGBToLinear) c.convertSRGBToLinear(); n.emissive.copy(c); }
        return n;
      };
      o.material = Array.isArray(o.material) ? o.material.map(one) : one(o.material);
    });
  }
  /* второ табло (числа с мерни единици за етапа) над Vₘ таблото */
  function facts(ctx, key, pair) {
    if (!ctx.vm || !ctx.vm.parentNode) return;
    if (!ctx.pnChip) { const d = document.createElement("div"); d.style.cssText = ctx.vm.style.cssText; d.style.bottom = "46px"; d.style.fontWeight = "500"; d.style.maxWidth = "calc(100% - 20px)"; d.style.display = "none"; ctx.vm.parentNode.appendChild(d); ctx.pnChip = d; }
    if (ctx.pnKey === key) return; ctx.pnKey = key;
    if (!pair) { ctx.pnChip.style.display = "none"; return; }
    ctx.pnChip.innerHTML = tr(pair[0], pair[1]); ctx.pnChip.style.display = "";
  }
  /* обвива сцена: цветове при строене, преоцветяване след него, табло с факти, допълнителни етикети */
  function patch(name, o) {
    const C = glb(name); if (!C || C.__pn2 || typeof C.build !== "function") return; C.__pn2 = 1;
    if (o.legend) o.legend(C);
    const b0 = C.build, u0 = C.update, l0 = C.labels;
    C.build = function (G, T, ctx) {
      const r = o.colors ? withColors(o.colors, () => b0.call(this, G, T, ctx)) : b0.call(this, G, T, ctx);
      try { if (o.after) o.after(G, ctx); } catch (e) { }
      return r;
    };
    C.update = function (ctx, i) {
      const r = u0 ? u0.apply(this, arguments) : undefined;
      try { if (o.late && !ctx.pnLate && (ctx.pnN = (ctx.pnN || 0) + 1) % 30 === 0) { if (o.late(ctx) || ctx.pnN > 600) ctx.pnLate = 1; } } catch (e) { }
      try { const m = ctx.st && ctx.st.mech, F = o.facts && (m && o.facts[m] ? o.facts[m] : o.facts); if (F) facts(ctx, (m || "") + ":" + i, Array.isArray(F) ? F[i] : null); } catch (e) { }
      return r;
    };
    if (o.labels && l0) C.labels = function (ctx, i) { const L = l0.apply(this, arguments) || []; try { const V = (x, y, z) => new ctx.T.Vector3(x, y, z); (o.labels(ctx, i, V) || []).forEach(a => { if (L.length < 7) L.push([tr(a[0], a[1]), a[2]]); }); } catch (e) { } return L; };
    if (o.text) try { o.text(C); } catch (e) { }
  }
  const K2 = { 0x9c36b5: 0x7950f2 };
  const leg = (C, rep, add) => { const r = {}; Object.keys(rep).forEach(k => { r[k] = rep[k]; }); if (!C.legend) return;
    C.legend = C.legend.map(x => { const n = r[x[0]]; return n ? [n[0] || x[0], n[1] ? tr(n[1][0], n[1][1]) : x[1], x[2]] : x; }); if (add) add.forEach(a => C.legend.push([a[0], tr(a[1], a[2]), a[3]])); };

  /* ---------- ghk (върнат стар модел): K⁺ виолетов, видима стрелка, факти ---------- */
  patch("STG_GHK", {
    colors: { 0x9c36b5: 0x7950f2 },
    legend: C => leg(C, { "#9c36b5": ["#7950f2", null], "#343a40": ["#868e96", null] }),
    after: (G) => recolor(G.scene, { 0x9c36b5: 0x7950f2, 0x343a40: 0x868e96 }),
    facts: [
      ["3 Na⁺ навън · 2 K⁺ навътре · [K⁺]ᵢ ≈ 140, [K⁺]ₑ ≈ 4 mmol/L", "3 Na⁺ out · 2 K⁺ in · [K⁺]ᵢ ≈ 140, [K⁺]ₑ ≈ 4 mmol/L"],
      ["P_K : P_Na ≈ 100 : 1 · K⁺ тече през каналите на изтичане (K2P)", "P_K : P_Na ≈ 100 : 1 · K⁺ flows through leak (K2P) channels"],
      ["Разделят се < 10⁻⁶ от йоните · мембраната е кондензатор ≈ 1 µF/cm²", "< 10⁻⁶ of the ions separate · the membrane is a ≈ 1 µF/cm² capacitor"],
      ["E_K = 61 · log([K⁺]ₑ / [K⁺]ᵢ) = 61 · log(4 / 140) ≈ −94 mV", "E_K = 61 · log([K⁺]ₒ / [K⁺]ᵢ) = 61 · log(4 / 140) ≈ −94 mV"],
      ["GHK: Vₘ ≈ −90 mV · помпата добавя ≈ −4 mV (електрогенна)", "GHK: Vₘ ≈ −90 mV · the pump adds ≈ −4 mV (electrogenic)"]] });

  /* ---------- ap: факти за етапа ---------- */
  patch("STG_AP", { facts: [
    ["g<sub>K</sub> ≫ g<sub>Na</sub> · E<sub>K</sub> ≈ −90 mV · E<sub>Na</sub> ≈ +60 mV", "g<sub>K</sub> ≫ g<sub>Na</sub> · E<sub>K</sub> ≈ −90 mV · E<sub>Na</sub> ≈ +60 mV"],
    ["Праг ≈ −55 mV · m-вратите започват да се отварят", "Threshold ≈ −55 mV · m gates start to open"],
    ["g<sub>Na</sub> ↑ до ≈ 5000 пъти · Vₘ → ≈ +35 mV", "g<sub>Na</sub> rises up to ≈ 5000-fold · Vₘ → ≈ +35 mV"],
    ["h-вратите се затварят за ≈ 0,1 ms · n-вратите се отварят", "h gates close within ≈ 0.1 ms · n gates open"],
    ["K⁺ излиза · Vₘ → −70 mV за ≈ 1 ms", "K⁺ leaves · Vₘ → −70 mV in ≈ 1 ms"],
    ["Vₘ ≈ −80…−90 mV · g<sub>K</sub> все още е висока", "Vₘ ≈ −80…−90 mV · g<sub>K</sub> is still high"],
    ["Na⁺/K⁺-ATPаза: 3 Na⁺ навън, 2 K⁺ навътре, 1 ATP", "Na⁺/K⁺-ATPase: 3 Na⁺ out, 2 K⁺ in, 1 ATP"]] });

  /* ---------- neuron3d (STG_NEU, STG_FIBERS): без кремав миелин, Na⁺ канали оранжеви ---------- */
  patch("STG_NEU", {
    legend: C => leg(C, { "#f8f0e3": ["#d8cdd3", null] }),
    after: (G) => recolor(G.scene, { 0xf8f0e3: 0xd8cdd3 }),
    facts: [
      ["EPSP ≈ 0,5–1 mV на синапс · Vₘ ≈ −65 mV", "EPSP ≈ 0.5–1 mV per synapse · Vₘ ≈ −65 mV"],
      ["Праг в хълмчето ≈ −45 mV · сумация пространствена и времева", "Threshold at the hillock ≈ −45 mV · spatial and temporal summation"],
      ["Vₘ: −45 → ≈ +35 mV за ≈ 0,5 ms", "Vₘ: −45 → ≈ +35 mV in ≈ 0.5 ms"],
      ["Междувъзлие ≈ 1 mm · възел ≈ 1 µm", "Internode ≈ 1 mm · node ≈ 1 µm"],
      ["v ≈ 70–120 m/s (миелинизирани Aα) · 0,5–2 m/s (C)", "v ≈ 70–120 m/s (myelinated Aα) · 0.5–2 m/s (C)"],
      ["Абсолютна рефрактерност ≈ 0,4–1 ms", "Absolute refractory period ≈ 0.4–1 ms"]] });
  patch("STG_FIBERS", {
    legend: C => leg(C, { "#1c7ed6": ["#f76707", null] }),
    after: (G) => recolor(G.scene, { 0x1c7ed6: 0xf76707 }) });

  /* ---------- transport ---------- */
  patch("STG_TR", {
    colors: { 0xfd7e14: 0xff8787 },
    legend: C => leg(C, { "#9c36b5": ["#7950f2", null], "#fd7e14": ["#ff8787", null], "#7950f2": ["#e64980", null], "#d9480f": ["#c2566b", null] }),
    after: (G) => recolor(G.scene, { 0x7950f2: 0xe64980, 0xd9480f: 0xc2566b, 0xfd7e14: 0xff8787 }),
    facts: {
      simple: ["J = P · A · (C₁ − C₂) · O₂: P<sub>O₂</sub> ≈ 100 → 40 mmHg", "J = P · A · (C₁ − C₂) · O₂: P<sub>O₂</sub> ≈ 100 → 40 mmHg"],
      facil: ["GLUT1 · плазмена глюкоза ≈ 5 mmol/L · насищане при V<sub>max</sub>", "GLUT1 · plasma glucose ≈ 5 mmol/L · saturates at V<sub>max</sub>"],
      pump: ["3 Na⁺ навън · 2 K⁺ навътре · 1 ATP за цикъл", "3 Na⁺ out · 2 K⁺ in · 1 ATP per cycle"],
      sglt: ["2 Na⁺ : 1 глюкоза · [Na⁺] 142 → 14 mmol/L · Vₘ ≈ −70 mV", "2 Na⁺ : 1 glucose · [Na⁺] 142 → 14 mmol/L · Vₘ ≈ −70 mV"] } });
  /* преоцветяването на SGLT1 не трябва да хване K⁺ (вече #7950f2 след строенето) → K⁺ се строи като #9c36b5, после става #7950f2 */
  { const C = glb("STG_TR"); if (C && C.__pn2) { const bb = C.build; C.build = function (G, T, ctx) { const o0 = MK.pool; MK.pool = function (T2, c, ...a) { return o0.call(this, T2, c === 0x9c36b5 ? 0x9c36b4 : c, ...a); };
    try { return bb.call(this, G, T, ctx); } finally { MK.pool = o0; recolor(G.scene, { 0x9c36b4: 0x7950f2 }); } }; } }

  /* ---------- nka ---------- */
  patch("STG_NKA", {
    colors: Object.assign({ 0xfd7e14: 0xff8787 }, K2),
    legend: C => { leg(C, { "#9c36b5": ["#7950f2", null], "#fd7e14": ["#ff8787", null] });
      if (C.legend) { const iM = C.legend.findIndex(x => x[0] === "#f06595"); if (iM >= 0) C.legend[iM] = ["#f06595", tr("M1–M2 и A-домен", "M1–M2 and A domain"), "box"]; let seen = 0; C.legend = C.legend.filter(x => x[0] !== "#f06595" || !seen++); } },
    after: (G) => recolor(G.scene, { 0xfd7e14: 0xff8787 }),
    facts: {
      norm: ["3 Na⁺ : 2 K⁺ : 1 ATP · ≈ 100 цикъла/s · [Na⁺]ᵢ ≈ 14 mmol/L", "3 Na⁺ : 2 K⁺ : 1 ATP · ≈ 100 cycles/s · [Na⁺]ᵢ ≈ 14 mmol/L"],
      ouab: ["Уабаин/дигоксин спират E2-P · ↑[Na⁺]ᵢ → по-слаб NCX → ↑[Ca²⁺]ᵢ", "Ouabain/digoxin lock E2-P · ↑[Na⁺]ᵢ → weaker NCX → ↑[Ca²⁺]ᵢ"] } });

  /* ---------- synapse (нервно-мускулен) ---------- */
  patch("STG_NMJ", {
    colors: K2,
    legend: C => leg(C, { "#9c36b5": ["#7950f2", null] }),
    facts: [
      ["Vₘ на терминала: −80 → +30 mV", "Terminal Vₘ: −80 → +30 mV"],
      ["[Ca²⁺] извън ≈ 1,2 mmol/L · вътре 0,1 → 10–100 µmol/L", "[Ca²⁺] outside ≈ 1.2 mmol/L · inside 0.1 → 10–100 µmol/L"],
      ["Синаптотагмин свързва ≈ 5 Ca²⁺ · закъснение ≈ 0,5 ms", "Synaptotagmin binds ≈ 5 Ca²⁺ · delay ≈ 0.5 ms"],
      ["≈ 125 везикули на АП · ≈ 10 000 ACh във везикула", "≈ 125 vesicles per AP · ≈ 10,000 ACh per vesicle"],
      ["Цепка ≈ 20–30 nm · 2 ACh на nAChR", "Cleft ≈ 20–30 nm · 2 ACh per nAChR"],
      ["Пора ≈ 0,65 nm · EPP ≈ 50–75 mV (от −90 mV)", "Pore ≈ 0.65 nm · EPP ≈ 50–75 mV (from −90 mV)"],
      ["AChE ≈ 25 000 ACh/s · холинът се връща чрез CHT", "AChE ≈ 25,000 ACh/s · choline returns via CHT"]],
    labels: (ctx, i, V) => i === 5 ? [["EPP 50–75 mV", "EPP 50–75 mV", V(-6, -8.4, 2)]] : [],
    text: C => { const fix = st => { if (!st || !st.d || st.d.indexOf("жълтият ") < 0) return; const old = st.d; st.d = old.replace("жълтият хидрофобен", "хидрофобният"); const E = window.__EN || {}; if (E[old]) E[st.d] = E[old].replace(/\byellow\s+/i, ""); };
      (C.stages || []).forEach(fix); (C.mechs || []).forEach(m => (m.stages || []).forEach(fix)); } });

  /* ---------- chemsyn ---------- */
  patch("STG_CS", {
    colors: Object.assign({ 0x7048e8: 0x4dabf7, 0x4dabf7: 0xe599f7 }, K2),
    legend: C => leg(C, { "#1c7ed6": ["#4dabf7", null] }, [["#7950f2", "K⁺", "K⁺"]]),
    after: (G, ctx) => { if (ctx.nmda) recolor(ctx.nmda.g, { 0xf76707: 0xc2255c, 0xe8590c: 0xa61e4d, 0xffa94d: 0xf06595, 0xff922b: 0xe64980 }); },
    facts: {
      glu: [["Цепка ≈ 20 nm · глутамат в цепката до ≈ 1 mmol/L", "Cleft ≈ 20 nm · glutamate in the cleft up to ≈ 1 mmol/L"],
        ["AMPA: Na⁺ навътре, K⁺ навън · EPSP ≈ 0,5–1 mV", "AMPA: Na⁺ in, K⁺ out · EPSP ≈ 0.5–1 mV"],
        ["NMDA: Mg²⁺ блок · махa се при деполяризация (> ≈ −50 mV)", "NMDA: Mg²⁺ block · relieved by depolarization (> ≈ −50 mV)"],
        ["Ca²⁺ през NMDA → CaMKII → LTP", "Ca²⁺ through NMDA → CaMKII → LTP"],
        ["EAAT: 3 Na⁺ + 1 H⁺ навътре, 1 K⁺ навън", "EAAT: 3 Na⁺ + 1 H⁺ in, 1 K⁺ out"]],
      gaba: [["Освобождаване на GABA · цепка ≈ 20 nm", "GABA release · cleft ≈ 20 nm"],
        ["GABA_A = Cl⁻ канал · E<sub>Cl</sub> ≈ −70 mV", "GABA_A = Cl⁻ channel · E<sub>Cl</sub> ≈ −70 mV"],
        ["Cl⁻ навлиза → IPSP: −65 → −70 mV", "Cl⁻ enters → IPSP: −65 → −70 mV"],
        ["GAT-1 връща GABA (с 2 Na⁺ и 1 Cl⁻)", "GAT-1 takes GABA back (with 2 Na⁺ and 1 Cl⁻)"]] } });
  { const C = glb("STG_CS"); if (C && C.legend) C.legend = C.legend.map(x => x[1] === "глутамат" || x[1] === tr("глутамат", "glutamate") ? ["#b197fc", x[1], x[2]] : x[1] === "GABA" ? ["#cc5de8", x[1], x[2]] : x[0] === "#f76707" && x[2] === "box" ? ["#c2255c", x[1], x[2]] : x); }

  /* ---------- elecsyn ---------- */
  patch("STG_ES", {
    colors: K2,
    legend: C => leg(C, { "#9c36b5": ["#7950f2", null] }),
    facts: [
      ["Коннексон = 6 коннексина (Cx43, Cx36…)", "Connexon = 6 connexins (Cx43, Cx36…)"],
      ["Цепка 2–4 nm · пора ≈ 1,2–2 nm", "Gap 2–4 nm · pore ≈ 1.2–2 nm"],
      ["Закъснение ≈ 0 ms (химичен синапс ≥ 0,5 ms)", "Delay ≈ 0 ms (chemical synapse ≥ 0.5 ms)"],
      ["Двупосочно: сърце, гладка мускулатура", "Both directions: heart, smooth muscle"],
      ["Пропуска молекули до ≈ 1 kDa: cAMP, IP₃", "Passes molecules up to ≈ 1 kDa: cAMP, IP₃"],
      ["↑[Ca²⁺]ᵢ, ↓pH → затваряне, увредената клетка се изолира", "↑[Ca²⁺]ᵢ, ↓pH → closure; the injured cell is sealed off"]] });
})();
