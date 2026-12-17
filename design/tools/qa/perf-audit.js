// node audit.js <id…> — iPad емулация: какво рисува всяка симулация (контексти, кадри/сек, триъгълници, програми, модели)
const { chromium } = require("playwright");
(async () => {
  const b = await chromium.launch({ args: ["--use-gl=swiftshader", "--enable-unsafe-swiftshader"] });
  const out = [];
  for (const id of process.argv.slice(2)) {
    const c = await b.newContext({ viewport: { width: 820, height: 1180 }, deviceScaleFactor: 2, hasTouch: true, isMobile: true,
      userAgent: "Mozilla/5.0 (iPad; CPU OS 17_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.0 Mobile/15E148 Safari/604.1" });
    const p = await c.newPage(); const errs = [], reqs = [];
    p.on("pageerror", e => errs.push("PE " + e.message));
    p.on("requestfinished", async r => { try { const s = await r.sizes(); reqs.push([r.url().replace("http://localhost:8977/", ""), s.responseBodySize]); } catch (e) { } });
    await p.route("**/js/config.js", r => r.fulfill({ contentType: "application/javascript", body: 'window.PHYS_CFG={"testOpen":true};' }));
    await p.addInitScript(() => { window.__introPick = "none"; localStorage.setItem("fizsim_lang", '"bg"');
      window.__R = []; window.__raf = 0;
      const gc = HTMLCanvasElement.prototype.getContext; window.__ctx = 0;
      HTMLCanvasElement.prototype.getContext = function (t, ...a) { const r = gc.call(this, t, ...a); if (r && /webgl/.test(t) && !this.__counted) { this.__counted = 1; window.__ctx++; } return r; };
      const ra = window.requestAnimationFrame; window.requestAnimationFrame = function (f) { window.__raf++; return ra.call(window, f); };
      window.__GL = [];
      [window.WebGLRenderingContext, window.WebGL2RenderingContext].forEach(C => { if (!C) return; ["drawElements", "drawArrays", "drawElementsInstanced", "drawArraysInstanced"].forEach(fn => { const o = C.prototype[fn]; if (!o) return;
        C.prototype[fn] = function (...a) { let e = this.__st; if (!e) { e = this.__st = { gl: this, calls: 0, verts: 0, frames: 0, last: -1 }; window.__GL.push(e); }
          e.calls++; e.verts += (fn === "drawArrays" || fn === "drawArraysInstanced" ? a[2] : a[1]) * (/Instanced/.test(fn) ? a[a.length - 1] : 1); return o.apply(this, a); }; });
        const cl = C.prototype.clear; C.prototype.clear = function (...a) { const e = this.__st; if (e) e.frames++; return cl.apply(this, a); }; });
      window.__lt = []; try { new PerformanceObserver(l => l.getEntries().forEach(e => window.__lt.push(Math.round(e.duration)))).observe({ entryTypes: ["longtask"] }); } catch (e) { } });
    try {
      await p.goto("http://localhost:8977/index.html#" + id, { waitUntil: "load" });
      await p.evaluate(() => window.__sectionsReady);
      await p.evaluate(() => { const o = document.getElementById("hxo"); if (o) o.remove();
});
      const n0 = reqs.length;
      await p.evaluate(() => { const t = document.querySelector("#main [role=tab][data-tab=sim]"); if (t) t.click(); });
      await p.waitForTimeout(+(process.env.W1||9000));
      const a = await p.evaluate(() => { window.__GL.forEach(e => { e.c0 = e.calls; e.v0 = e.verts; }); window.__raf0 = window.__raf; return performance.now(); });
      await p.waitForTimeout(+(process.env.W2||4000));
      const r = await p.evaluate(t0 => { const dt = (performance.now() - t0) / 1000;
        return { raf: Math.round((window.__raf - window.__raf0) / dt), ctx: window.__ctx, lt: window.__lt.length,
          rens: window.__GL.map(e => { const cv = e.gl.canvas, bb = cv.getBoundingClientRect ? cv.getBoundingClientRect() : { bottom: 0, top: 0 };
            return { px: cv.width + "x" + cv.height, vis: !!cv.offsetParent && bb.bottom > 0 && bb.top < innerHeight, conn: !!cv.isConnected, shown: !!cv.offsetParent, callsS: Math.round((e.calls - e.c0) / dt), triS: Math.round((e.verts - e.v0) / 3 / dt), total: e.calls }; }) }; }, a);
      const sim = reqs.slice(n0), mb = sim.reduce((x, y) => x + y[1], 0) / 1e6;
      const line = { id, ctx: r.ctx, raf: r.raf, simReq: sim.length, simMB: +mb.toFixed(1), all: sim.map(x => [x[0], x[1]]), big: sim.filter(x => !/sec-.*webp/.test(x[0])).sort((x, y) => y[1] - x[1]).slice(0, 4).map(x => x[0].split("/").pop() + " " + (x[1] / 1024 | 0) + "K").join(", "), rens: r.rens, err: errs.length };
      out.push(line);
      console.log(id, "| ctx", r.ctx, "raf/s", r.raf, "| заявки", sim.length, mb.toFixed(1) + " MB (" + line.big + ")", "| err", errs.length, errs.slice(0,2).map(e=>e.slice(0,160)).join(" ## "));
      r.rens.forEach(x => console.log("    ", x.px, x.vis ? "на екрана" : (x.shown ? "извън екрана" : (x.conn ? "СКРИТ" : "откачен")), "draw/s", x.callsS, "tri/s", x.triS, "общо draw", x.total));
    } catch (e) { console.log(id, "FAIL", e.message.slice(0, 200)); }
    await c.close();
  }
  require("fs").writeFileSync("out/audit.json", JSON.stringify(out));
  await b.close();
})();
