// PORT 8977: cd site && python3 -m http.server 8977
// NODE_PATH=$(npm root -g) node design/tools/qa/t_fuzz.js [ids…] — всяка тема: плъзгачи на мин/макс, всяка опция на менютата, всеки бутон; търси NaN/undefined/∞, много тирета, грешки
const { chromium } = require("playwright");
(async () => {
  const b = await chromium.launch({ args: ["--use-gl=swiftshader", "--enable-unsafe-swiftshader"] });
  const mk = async () => { const p = await b.newPage({ viewport: { width: 820, height: 1180 } }); p.errs = [];
    p.on("pageerror", e => p.errs.push("PAGE " + e.message.slice(0, 140))); p.on("dialog", d => { p.errs.push("DIALOG " + d.message().slice(0, 60)); d.dismiss().catch(() => {}); });
    await p.addInitScript(() => { window.__introPick = "none"; localStorage.setItem("fizsim_lang", '"bg"'); });
    await p.route("**/js/config.js", r => r.fulfill({ contentType: "application/javascript", body: 'window.PHYS_CFG={"supabaseUrl":"","supabaseAnon":"","price":"24 \u20ac","email":"","testOpen":true};' })); return p; };
  let p = await mk(); await p.goto("http://localhost:8977/index.html#ghk", { waitUntil: "load" }); await p.evaluate(() => window.__sectionsReady);
  let ids = process.argv.slice(2); if (!ids.length) ids = await p.evaluate(() => Object.keys(VIEWS).filter(k => !/^(home|about|profile|tests?|gloss|journal|search|pay|login)$/.test(k)));
  await p.close(); console.log("теми", ids.length); let bad = 0;
  for (const id of ids) {
    p = await mk(); const notes = []; let cnt = { r: 0, s: 0, b: 0 };
    try {
      await p.goto("http://localhost:8977/index.html#" + id, { waitUntil: "load", timeout: 30000 }); await p.evaluate(() => window.__sectionsReady);
      await p.evaluate(() => { const h = document.querySelector("#hxo"); if (h) h.remove(); });
      const tb = await p.$("#main [role=tab][data-tab=sim]"); if (tb) await tb.click(); await p.waitForTimeout(1800);
      let dash0 = null;
      const chk = async what => { const r = await p.evaluate(() => { const out = []; let dash = 0; document.querySelectorAll("#main .stat .v, #main .note").forEach(e => { const t = e.innerText; if (/NaN|undefined|Infinity|\bnull\b/.test(t)) out.push(t.replace(/\s+/g, " ").slice(0, 46)); }); document.querySelectorAll("#main .stat .v").forEach(e => { if (/(^|\s)—(\s|$)/.test(e.innerText)) dash++; }); return { out: out.slice(0, 2), dash, hs: document.documentElement.scrollWidth > innerWidth + 1, hash: location.hash }; });
        if (dash0 == null) dash0 = r.dash; if (r.out.length) notes.push(what + " → " + r.out.join(" / ")); if (r.dash >= dash0 + 3) notes.push(what + " → тирета " + r.dash + " (нач. " + dash0 + ")"); if (r.hs) notes.push(what + " → хор. скрол"); return r; };
      await chk("начало");
      const SIM = '#main';
      // плъзгачи
      const nr = await p.evaluate(s => document.querySelectorAll(s + ' input[type=range]').length, SIM); cnt.r = nr;
      for (let i = 0; i < nr; i++) for (const which of ["min", "max", "orig"]) {
        const nm = await p.evaluate(([s, i, which]) => { const e = document.querySelectorAll(s + ' input[type=range]')[i]; if (!e || e.disabled || !e.offsetParent) return null; if (e.__o == null) e.__o = e.value; e.value = which === "orig" ? e.__o : e[which]; e.dispatchEvent(new Event("input", { bubbles: true })); e.dispatchEvent(new Event("change", { bubbles: true })); const l = e.closest("label,.sl,.slider,div"); return (l ? l.innerText : "").replace(/\s+/g, " ").slice(0, 28); }, [SIM, i, which]);
        if (nm == null) break; await p.waitForTimeout(which === "orig" ? 120 : 380); if (which !== "orig") await chk("плъзгач „" + nm + "“ " + which); }
      // менюта
      const ns = await p.evaluate(s => document.querySelectorAll(s + ' select').length, SIM); cnt.s = ns;
      for (let i = 0; i < ns; i++) { const n = await p.evaluate(([s, i]) => { const e = document.querySelectorAll(s + ' select')[i]; return e && e.offsetParent ? e.options.length : 0; }, [SIM, i]);
        for (let k = 0; k < n; k++) { const v = await p.evaluate(([s, i, k]) => { const e = document.querySelectorAll(s + ' select')[i]; if (!e) return null; e.selectedIndex = k; e.dispatchEvent(new Event("change", { bubbles: true })); return (e.id || "sel") + "=" + e.value; }, [SIM, i, k]); if (v == null) break; await p.waitForTimeout(450); await chk("меню " + v); } }
      // бутони (без табове, навигация, цял екран, връзки към други теми)
      const nb = await p.evaluate(s => { window.__fb = [...document.querySelectorAll(s + ' button, ' + s + ' .toggle')].filter(e => e.offsetParent && !e.disabled && !e.closest('[role=tablist],.tabs,nav,.stage-nav') && !e.dataset.tab && !/Цял екран|Изход|Следващ|Предишн|Провери|Нов тест|Отвори|Към |Купи|Вход/i.test(e.textContent) && !e.closest('#test,.quiz,.q,.exp,[id^=ex]')); return window.__fb.length; }, SIM); cnt.b = nb;
      for (let i = 0; i < Math.min(nb, 28); i++) { const h0 = await p.evaluate(() => location.hash); const nm = await p.evaluate(i => { const e = window.__fb[i]; if (!e || !e.isConnected || !e.offsetParent) return null; e.click(); return e.textContent.replace(/\s+/g, " ").slice(0, 26); }, i); if (nm == null) continue; await p.waitForTimeout(520); const r = await chk("бутон „" + nm + "“"); if (r.hash !== h0) { notes.push("бутон „" + nm + "“ смени темата → " + r.hash); break; } }
      if (p.errs.length) notes.push([...new Set(p.errs)].slice(0, 3).join(" ; "));
      if (notes.length) { bad++; console.log(id.padEnd(10), JSON.stringify(cnt), "|", [...new Set(notes)].slice(0, 5).join(" || ")); }
    } catch (e) { bad++; console.log(id, "ИЗКЛЮЧЕНИЕ", e.message.slice(0, 120)); }
    await p.close();
  }
  console.log("край, с бележки:", bad); await b.close();
})();
