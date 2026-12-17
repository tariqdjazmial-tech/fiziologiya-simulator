// EN + макро: обхожда разтворите и местата на дразнене във всяка тема, търси кирилица и грешки
const { chromium } = require("playwright");
(async () => {
  const b = await chromium.launch({ args: ["--use-gl=swiftshader", "--enable-unsafe-swiftshader"] });
  for (const id of process.argv.slice(2)) {
    const p = await b.newPage({ viewport: { width: 820, height: 1180 } }); const errs = [];
    p.on("console", m => { if (m.type() === "error") errs.push(m.text()); }); p.on("pageerror", e => errs.push("PE " + e.message));
    await p.addInitScript(() => { window.__introPick = "none"; window.__s1view = "macro"; localStorage.setItem("fizsim_lang", '"en"'); });
    await p.route("**/js/config.js", r => r.fulfill({ contentType: "application/javascript", body: 'window.PHYS_CFG={"testOpen":true};' }));
    await p.goto("http://localhost:8977/index.html#" + id, { waitUntil: "load" });
    await p.evaluate(() => window.__sectionsReady);
    await p.evaluate(() => { const o = document.getElementById("hxo"); if (o) o.remove(); const t = document.querySelector("#main [role=tab][data-tab=sim]"); if (t) t.click(); });
    await p.waitForTimeout(2500);
    const cyr = new Set(); let nb = 0; const seen = [];
    const grab = async () => { const t = await p.evaluate(() => { const f = document.querySelector(".s1-frog"), s = document.querySelector(".s1-sw"); return (s ? s.innerText : "") + "\n" + (f ? f.innerText : "NOFROG"); });
      (t.match(/[^\n.]*[А-Яа-я][^\n.]*/g) || []).forEach(x => cyr.add(x.trim().slice(0, 90))); if (/NOFROG/.test(t)) cyr.add("NOFROG"); };
    await grab();
    const n = await p.evaluate(() => document.querySelectorAll(".s1-frog .toggle button").length);
    for (let i = 0; i < n; i++) { await p.evaluate(i => document.querySelectorAll(".s1-frog .toggle button")[i].click(), i); await p.waitForTimeout(1300); await grab(); nb++;
      const st = await p.evaluate(() => { const s = window.__frogState && window.__frogState(); return s ? [s.sol, s.block | 0, s.mode, Math.round(s.pk_pct)].join("/") : ""; }); seen.push(st); }
    const sl = await p.evaluate(() => ({ sliders: document.querySelectorAll(".s1-frog input[type=range]").length, stats: document.querySelectorAll(".s1-frog .stat").length, w: document.documentElement.scrollWidth }));
    console.log(id, "buttons", nb, JSON.stringify(sl), seen.join(" "), "| cyr", JSON.stringify([...cyr]), "| errors", errs.length, errs.slice(0, 2).map(e => e.slice(0, 200)));
    await p.close();
  }
  await b.close();
})();
