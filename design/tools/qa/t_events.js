// PORT 8977: cd site && python3 -m http.server 8977
// NODE_PATH=$(npm root -g) node design/tools/qa/t_events.js [ids…] — във всяка тема натиска всеки бутон за събитие и всеки пресет и търси NaN/undefined/∞ в статистиките
const { chromium } = require("playwright");
(async () => {
  const b = await chromium.launch({ args: ["--use-gl=swiftshader", "--enable-unsafe-swiftshader"] });
  const mk = async () => { const p = await b.newPage({ viewport: { width: 820, height: 1180 } }); p.errs = [];
    p.on("pageerror", e => p.errs.push("PAGE " + e.message.slice(0, 140)));
    await p.addInitScript(() => { window.__introPick = "none"; localStorage.setItem("fizsim_lang", '"bg"'); });
    await p.route("**/js/config.js", r => r.fulfill({ contentType: "application/javascript", body: 'window.PHYS_CFG={"supabaseUrl":"","supabaseAnon":"","price":"24 \u20ac","email":"","testOpen":true};' })); return p; };
  let p = await mk(); await p.goto("http://localhost:8977/index.html#ghk", { waitUntil: "load" }); await p.evaluate(() => window.__sectionsReady);
  let ids = process.argv.slice(2); if (!ids.length) ids = await p.evaluate(() => Object.keys(VIEWS).filter(k => !/^(home|about|profile|tests?|gloss|journal|search|pay|login)$/.test(k)));
  await p.close(); console.log("теми", ids.length); let bad = 0;
  const BADRE = "NaN|undefined|Infinity|∞|null";
  for (const id of ids) {
    p = await mk(); const notes = [];
    try {
      await p.goto("http://localhost:8977/index.html#" + id, { waitUntil: "load", timeout: 30000 }); await p.evaluate(() => window.__sectionsReady);
      await p.evaluate(() => { const h = document.querySelector("#hxo"); if (h) h.remove(); });
      const tb = await p.$("#main [role=tab][data-tab=sim]"); if (tb) await tb.click(); await p.waitForTimeout(1800);
      let dash0 = null; const chk = async what => { const r = await p.evaluate(re => { const R = new RegExp(re), out = []; let dash = 0, n = 0; document.querySelectorAll("#main .stat .v, #main .note").forEach(e => { const t = e.innerText; if (R.test(t)) out.push(t.replace(/\s+/g, " ").slice(0, 50)); }); document.querySelectorAll("#main .stat .v").forEach(e => { n++; if (/(^|\s)—(\s|$)/.test(e.innerText)) dash++; }); return { out: out.slice(0, 3), dash, n }; }, BADRE);
        if (dash0 == null) dash0 = r.dash; if (r.out.length) notes.push(what + " → " + r.out.join(" / ")); if (r.dash >= dash0 + 3) notes.push(what + " → тирета " + r.dash + "/" + r.n + " (в началото " + dash0 + ")"); };
      await chk("начало");
      const n = await p.evaluate(() => document.querySelectorAll("#main button[data-ev]").length);
      for (let i = 0; i < n; i++) { const nm = await p.evaluate(i => { const x = document.querySelectorAll("#main button[data-ev]")[i]; if (!x) return null; x.click(); return x.dataset.ev; }, i); await p.waitForTimeout(1500); await chk("ev:" + nm); }
      const pre = await p.evaluate(() => { const e = document.getElementById("zPre"); return e ? [...e.options].map(o => o.value) : []; });
      for (const v of pre) { await p.evaluate(v => { const e = document.getElementById("zPre"); e.value = v; e.dispatchEvent(new Event("change", { bubbles: true })); }, v); await p.waitForTimeout(900); await chk("pre:" + v);
        if (n) { await p.evaluate(() => { const x = document.querySelector("#main button[data-ev]"); if (x) x.click(); }); await p.waitForTimeout(900); await chk("pre:" + v + "+ev"); } }
      if (p.errs.length) notes.push(p.errs.slice(0, 2).join(" ; "));
      if (notes.length) { bad++; console.log(id.padEnd(10), "ev", n, "pre", pre.length, "|", notes.slice(0, 4).join(" || ")); }
    } catch (e) { bad++; console.log(id, "ИЗКЛЮЧЕНИЕ", e.message.slice(0, 120)); }
    await p.close();
  }
  console.log("край, с бележки:", bad); await b.close();
})();
