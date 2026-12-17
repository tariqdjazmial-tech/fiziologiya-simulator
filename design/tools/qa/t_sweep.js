// PORT 8977: cd site && python3 -m http.server 8977
// NODE_PATH=$(npm root -g) node design/tools/qa/t_sweep.js <ipad|phone> [ids…] — всяка тема: таб „Симулация“, грешки, хоризонтален скрол, широки статистики в тясна решетка
const { chromium } = require("playwright");
(async () => {
  const dev = process.argv[2] || "ipad", vp = dev === "phone" ? { width: 390, height: 844 } : { width: 820, height: 1180 };
  const b = await chromium.launch({ args: ["--use-gl=swiftshader", "--enable-unsafe-swiftshader"] });
  const mk = async () => { const p = await b.newPage({ viewport: vp }); p.errs = [];
    p.on("pageerror", e => p.errs.push("PAGE " + e.message.slice(0, 140))); p.on("console", m => { if (m.type() === "error" && !/Failed to load resource|WebGL|GL_|GPU/.test(m.text())) p.errs.push("CON " + m.text().slice(0, 140)); });
    await p.addInitScript(() => { window.__introPick = "none"; localStorage.setItem("fizsim_lang", '"bg"'); });
    await p.route("**/js/config.js", r => r.fulfill({ contentType: "application/javascript", body: 'window.PHYS_CFG={"supabaseUrl":"","supabaseAnon":"","price":"24 \u20ac","email":"","testOpen":true};' })); return p; };
  let p = await mk(); await p.goto("http://localhost:8977/index.html#ghk", { waitUntil: "load" }); await p.evaluate(() => window.__sectionsReady);
  let ids = process.argv.slice(3); if (!ids.length) ids = await p.evaluate(() => Object.keys(VIEWS).filter(k => !/^(home|about|profile|tests?|gloss|journal|search|pay|login)$/.test(k)));
  await p.close(); console.log(dev, "теми", ids.length); let bad = 0;
  for (const id of ids) {
    p = await mk();
    try {
      await p.goto("http://localhost:8977/index.html#" + id, { waitUntil: "load", timeout: 30000 }); await p.evaluate(() => window.__sectionsReady);
      await p.evaluate(() => { const h = document.querySelector("#hxo"); if (h) h.remove(); });
      const tb = await p.$("#main [role=tab][data-tab=sim]"); if (tb) await tb.click(); await p.waitForTimeout(3000);
      const r = await p.evaluate(() => { const se = document.scrollingElement; let narrow = 0, wide = 0, cut = [];
        document.querySelectorAll("#main .stat").forEach(e => { const span = getComputedStyle(e).gridColumnEnd === "span 2"; if (span) { wide++; const cols = getComputedStyle(e.parentNode).gridTemplateColumns.split(" ").length; if (cols < 2 || e.getBoundingClientRect().right > innerWidth + 1) narrow++; }
          const v = e.querySelector(".v"); if (v && v.scrollWidth > v.clientWidth) cut.push(v.innerText.slice(0, 26)); const k = e.querySelector(".k"); if (k && k.scrollWidth > k.clientWidth) cut.push("K:" + k.innerText.slice(0, 24)); });
        return { sw: se.scrollWidth, iw: innerWidth, wide, narrow, cut: cut.slice(0, 4) }; });
      const flag = p.errs.length || r.sw > r.iw + 1 || r.narrow || r.cut.length;
      if (flag) { bad++; console.log(id.padEnd(10), JSON.stringify(r), p.errs.slice(0, 2).join(" ; ")); }
    } catch (e) { bad++; console.log(id, "ИЗКЛЮЧЕНИЕ", e.message.slice(0, 120)); }
    await p.close();
  }
  console.log(dev, "край, с бележки:", bad); await b.close();
})();
