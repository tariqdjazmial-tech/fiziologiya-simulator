// node perf.js <id> [cpu=4] [net=1]  — зареждане и отваряне на симулацията: заявки, байтове, дълги задачи
const { chromium } = require("playwright");
(async () => {
  const [id = "ap", cpu = "4", net = "1"] = process.argv.slice(2);
  const b = await chromium.launch({ args: ["--use-gl=swiftshader", "--enable-unsafe-swiftshader"] });
  const c = await b.newContext({ viewport: { width: 820, height: 1180 } });
  const p = await c.newPage(); const errs = []; const reqs = [];
  const cdp = await c.newCDPSession(p);
  await cdp.send("Network.enable");
  if (+net) await cdp.send("Network.emulateNetworkConditions", { offline: false, latency: 60, downloadThroughput: 20e6 / 8, uploadThroughput: 5e6 / 8 });
  if (+cpu > 1) await cdp.send("Emulation.setCPUThrottlingRate", { rate: +cpu });
  p.on("pageerror", e => errs.push("PE " + e.message));
  p.on("requestfinished", async r => { try { const s = await r.sizes(); reqs.push([r.url().replace("http://localhost:8977/", ""), s.responseBodySize, r.timing().responseEnd | 0]); } catch (e) { } });
  await p.route("**/js/config.js", r => r.fulfill({ contentType: "application/javascript", body: 'window.PHYS_CFG={"testOpen":true};' }));
  await p.addInitScript(() => { window.__introPick = "none"; localStorage.setItem("fizsim_lang", '"bg"');
    window.__lt = []; try { new PerformanceObserver(l => l.getEntries().forEach(e => window.__lt.push([Math.round(e.startTime), Math.round(e.duration)]))).observe({ entryTypes: ["longtask"] }); } catch (e) { } });
  const t0 = Date.now();
  await p.goto("http://localhost:8977/index.html#" + id, { waitUntil: "load" });
  const tLoad = Date.now() - t0;
  await p.evaluate(() => window.__sectionsReady); const tSec = Date.now() - t0;
  const n0 = reqs.length, by0 = reqs.reduce((a, r) => a + r[1], 0);
  await p.evaluate(() => { const o = document.getElementById("hxo"); if (o) o.remove(); });
  const lt0 = await p.evaluate(() => window.__lt.slice());
  const t1 = Date.now();
  await p.evaluate(() => { const t = document.querySelector("#main [role=tab][data-tab=sim]"); if (t) t.click(); });
  await p.waitForTimeout(12000);
  const lt1 = (await p.evaluate(() => window.__lt.slice())).slice(lt0.length);
  const sum = a => a.reduce((x, y) => x + y[1], 0), mx = a => a.reduce((x, y) => Math.max(x, y[1]), 0);
  const fps = await p.evaluate(() => new Promise(r => { let n = 0, t = performance.now(), worst = 0, last = t; (function f(now) { n++; worst = Math.max(worst, now - last); last = now; if (now - t < 3000) requestAnimationFrame(f); else r({ fps: Math.round(n / 3), worst: Math.round(worst) }); })(t); }));
  const simReq = reqs.slice(n0);
  console.log(id, "cpu×" + cpu, "| load", tLoad, "ms, sectionsReady", tSec, "ms | заявки", n0, (by0 / 1e6).toFixed(1) + " MB",
    "| дълги задачи при зареждане:", lt0.length, "общо", sum(lt0), "ms, най-дълга", mx(lt0),
    "| сим: заявки", simReq.length, (simReq.reduce((a, r) => a + r[1], 0) / 1e6).toFixed(1) + " MB, дълги", lt1.length, "общо", sum(lt1), "най-дълга", mx(lt1), "| fps", JSON.stringify(fps), "| err", errs.length);
  if (process.env.TOP) { console.log("най-големи при зареждане:"); reqs.slice(0, n0).sort((a, b) => b[1] - a[1]).slice(0, 22).forEach(r => console.log("  ", (r[1] / 1024 | 0) + " KB", r[0])); console.log("при симулацията:"); simReq.sort((a, b) => b[1] - a[1]).slice(0, 12).forEach(r => console.log("  ", (r[1] / 1024 | 0) + " KB", r[0])); }
  await b.close();
})();
