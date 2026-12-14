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
          ctx.vm.innerHTML = `Vₘ = <b>${fx(v, 0)} mV</b> · Pₒ = <b>${fx(po, 2)}</b> · i = <b>${fx(i1, 2)} pA</b>` + (ips > 0 ? ` · <b>${fx(mant, 1)}·10<sup>${e}</sup></b> ${tr("K⁺/s", "K⁺/s")}` : "");
          ctx.vm.style.display = "";
        }
      } catch (e) { }
      return r;
    };
  }
})();
