// Преснима картинките за заключените теми (site/img/{bg,en}_<id>.webp, 1280×800) от ЖИВАТА 3D сцена.
// Ползват се размазани на страницата „Темата е заключена“ и неразмазани в галерията на „Пълен достъп“.
//   NODE_PATH=$(npm root -g) node design/tools/qa/previews.js [--ids a,b] [--lang bg,en] [--stage 3] [--out <папка>]
// После: python3 -I design/tools/qa/previews_webp.py <папка> site/img
const { chromium } = require("playwright"); const fs = require("fs"), path = require("path");
const arg = (k, d) => { const i = process.argv.indexOf("--" + k); return i > 0 ? process.argv[i + 1] : d; };
const ROOT = path.resolve(__dirname, "../../.."), OUT = arg("out", path.join(process.env.SP || "/tmp", "previews"));
const LANGS = arg("lang", "bg,en").split(","), STAGE = +arg("stage", 3), ONLY = arg("ids", "");
fs.mkdirSync(OUT, { recursive: true });
(async () => {
  const b = await chromium.launch({ args: ["--use-gl=swiftshader", "--enable-unsafe-swiftshader", "--allow-file-access-from-files"] });
  for (const lang of LANGS) {
    const cx = await b.newContext({ viewport: { width: 780, height: 1100 }, deviceScaleFactor: 2 });
    await cx.addInitScript(l => {
      let c; Object.defineProperty(window, "PHYS_CFG", { configurable: true, get: () => c, set: v => { c = Object.assign({}, v, { testOpen: true }); } });
      window.__introPick = "none"; localStorage.setItem("fizsim_lang", JSON.stringify(l)); localStorage.setItem("fizsim_auth_seen", "1");
    }, lang);
    const p = await cx.newPage(); const errs = []; p.on("pageerror", e => errs.push(String(e).slice(0, 160)));
    await p.goto("file://" + ROOT + "/site/index.html#home"); await p.evaluate(() => window.__sectionsReady); await p.waitForTimeout(2000);
    const ids = ONLY ? ONLY.split(",") : await p.evaluate(() => (() => { const free = SYLLABUS[0].items.map(i => i.id); return READY.map(r => r.id).filter(id => !free.includes(id)); })());
    for (const id of ids) {
      try {
        await p.evaluate(h => { location.hash = "#" + h; }, id); await p.waitForTimeout(1200);
        await p.evaluate(() => { const o = document.getElementById("hxo"); if (o) o.remove(); const t = document.querySelector("[role=tab][data-tab=sim]"); if (t) t.click(); });
        await p.waitForTimeout(3500);
        const sel = await p.evaluate(st => {
          const S = window.__stg || {}; let k = Object.keys(S).find(k => document.getElementById(k) && document.getElementById(k).offsetWidth);
          if (k) { const n = (S[k].n || (S[k].stages || []).length || 0); try { S[k].go(Math.max(0, Math.min(st - 1, (n || st) - 1))); } catch (e) { } return "#" + k; }
          let best = null, ba = 0; document.querySelectorAll("#main canvas").forEach(c => { const r = c.getBoundingClientRect(), a = r.width * r.height; if (a > ba && r.width > 300) { ba = a; best = c; } });
          if (!best) return null; if (!best.id) best.id = "pvCanvas"; return "#" + best.id;
        }, STAGE);
        if (!sel) { console.log(lang, id, "НЯМА 3D"); continue; }
        await p.waitForTimeout(4500);
        await p.evaluate(s => document.querySelector(s).scrollIntoView({ block: "center" }), sel); await p.waitForTimeout(400);
        // скрий плаващите бутони върху сцената (шрифт, тестов режим, долна лента)
        await p.addStyleTag({ content: "#fontfab,.fontfab,#tabbar,.tabbar,[class*=testmode],#tmode{visibility:hidden!important}" }).catch(() => { });
        await p.locator(sel).screenshot({ path: path.join(OUT, `${lang}_${id}.png`) });
        console.log(lang, id, sel);
      } catch (e) { console.log(lang, id, "ГРЕШКА", String(e).slice(0, 140)); }
    }
    if (errs.length) console.log("pageerrors", lang, [...new Set(errs)].slice(0, 6));
    await cx.close();
  }
  await b.close();
})();
