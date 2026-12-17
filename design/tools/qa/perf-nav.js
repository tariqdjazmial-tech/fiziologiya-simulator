// навигация между теми в една сесия: грешки, брой живи WebGL контексти, размер на кешовете след освобождаването
const { chromium } = require("playwright");
(async () => {
  const seq = process.argv.slice(2);
  const b = await chromium.launch({ args: ["--use-gl=swiftshader", "--enable-unsafe-swiftshader"] });
  const c = await b.newContext({ viewport: { width: 820, height: 1180 }, deviceScaleFactor: 2, hasTouch: true, isMobile: true,
    userAgent: "Mozilla/5.0 (iPad; CPU OS 17_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.0 Mobile/15E148 Safari/604.1" });
  const p = await c.newPage(); const errs = [];
  p.on("console", m => { if (m.type() === "error") errs.push(m.text()); }); p.on("pageerror", e => errs.push("PE " + e.message));
  await p.route("**/js/config.js", r => r.fulfill({ contentType: "application/javascript", body: 'window.PHYS_CFG={"testOpen":true};' }));
  await p.addInitScript(() => { window.__introPick = "none"; localStorage.setItem("fizsim_lang", '"bg"');
    window.__GL = []; [window.WebGLRenderingContext, window.WebGL2RenderingContext].forEach(C => { if (!C) return; ["drawElements", "drawArrays"].forEach(fn => { const o = C.prototype[fn];
      C.prototype[fn] = function (...a) { let e = this.__st; if (!e) { e = this.__st = { gl: this, calls: 0 }; window.__GL.push(e); } e.calls++; return o.apply(this, a); }; }); }); });
  await p.goto("http://localhost:8977/index.html#home", { waitUntil: "load" });
  await p.evaluate(() => window.__sectionsReady);
  await p.evaluate(() => { const o = document.getElementById("hxo"); if (o) o.remove(); });
  for (const id of seq) {
    const e0 = errs.length;
    await p.evaluate(id => { location.hash = "#" + id; }, id); await p.waitForTimeout(1500);
    await p.evaluate(() => { const t = document.querySelector("#main [role=tab][data-tab=sim]"); if (t) t.click(); });
    await p.waitForTimeout(8000);
    const r = await p.evaluate(() => { window.__GL.forEach(e => e.c0 = e.calls); return new Promise(res => setTimeout(() => res({
      live: window.__GL.filter(e => !e.gl.isContextLost()).length, drawing: window.__GL.filter(e => e.calls > e.c0 && e.gl.canvas.isConnected).length, lost: window.__GL.filter(e => e.gl.isContextLost()).length,
      mc: Object.keys(MK._mc).length, heap: performance.memory ? Math.round(performance.memory.usedJSHeapSize / 1e6) : -1, cv: [...document.querySelectorAll("#simBody canvas")].filter(c => c.offsetParent).length }), 1500)); });
    console.log(id, JSON.stringify(r), "нови грешки", errs.length - e0, errs.slice(e0, e0 + 2).map(e => e.slice(0, 160)).join(" ## "));
  }
  await b.close();
})();
