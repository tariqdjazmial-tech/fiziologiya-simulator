// Преглед на модел в осветлението на сайта (ORG.env + organMat) — преди да влезе в тема.
// Употреба (от корена на репото):
//   SP=<папка> NODE_PATH=$(npm root -g) node design/tools/qa/mview.js <id | id=път/до.glb> … [--raw] [--skip "^Object_(4|6)$"] [--w 900] [--h 700]
//   id        — орган от ORG.meta (site/js/organs.js)
//   id=x.glb  — външен GLB (не се записва в site/); --raw = оригиналните материали, без organMat
// Резултат: SP/mview/<id>_a.png (3/4 отпред), <id>_b.png (отстрани/отгоре) + имена на мрежите в конзолата.
// Оценявай снимките по design/reference/realism/RUBRIC.md (еталон: good_ecg_heart.png).
const { chromium } = require("playwright"), http = require("http"), fs = require("fs"), path = require("path");
const a = process.argv.slice(2), flag = k => a.includes(k), opt = (k, d) => (a.includes(k) ? a[a.indexOf(k) + 1] : d);
const items = a.filter((x, i) => !x.startsWith("--") && !(i && /^--(w|h|skip|tint)$/.test(a[i - 1])));
if (!items.length) { console.error("нужен е id или id=файл.glb"); process.exit(2); }
const ROOT = path.resolve(__dirname, "../../../site"), SP = process.env.SP || "/tmp/qa", OUT = path.join(SP, "mview"), TH = path.join(SP, "three/package");
fs.mkdirSync(OUT, { recursive: true });
const W = +opt("--w", 900), H = +opt("--h", 700), RAW = flag("--raw"), SKIP = opt("--skip", ""), TINT = opt("--tint", "");   // --tint 1,1,1 = вершинните цветове без розовия тон   // --skip: регулярен израз за имена на мрежи, които се махат (под, фон)
const ext = {}; items.forEach(x => { const [id, f] = x.split("="); if (f) ext[id] = path.resolve(f); });
const MIME = { ".js": "text/javascript; charset=utf-8", ".html": "text/html; charset=utf-8", ".css": "text/css", ".png": "image/png", ".woff2": "font/woff2" };
const srv = http.createServer((q, r) => {
  const u = decodeURIComponent(q.url.split("?")[0]), m = /^\/m\/__tmp_(.+)\.txt$/.exec(u);
  if (m && ext[m[1]]) { r.writeHead(200, { "content-type": "text/plain" }); return r.end(fs.readFileSync(ext[m[1]]).toString("base64")); }
  const p = path.join(ROOT, u.replace(/^\/$/, "/index.html")); if (!p.startsWith(ROOT) || !fs.existsSync(p) || fs.statSync(p).isDirectory()) { r.writeHead(404); return r.end(); }
  r.writeHead(200, { "content-type": MIME[path.extname(p)] || "text/plain; charset=utf-8" }); fs.createReadStream(p).pipe(r);
});
srv.listen(0, async () => {
  const port = srv.address().port, b = await chromium.launch({ args: ["--use-gl=swiftshader", "--enable-unsafe-swiftshader"] });
  const p = await (await b.newContext({ viewport: { width: W, height: H }, deviceScaleFactor: 1 })).newPage();
  p.on("pageerror", e => console.log("PAGE:", e.message.slice(0, 200))); p.on("console", m => { if (m.type() === "error") console.log("ERR:", m.text().slice(0, 200)); });
  if (fs.existsSync(TH)) await p.route(/three(\.min)?\.js$|three@0\.128\.0\/examples/, r => { const u = r.request().url(); const f = u.includes("examples") ? TH + "/examples" + u.split("/examples")[1] : TH + "/build/three.min.js"; fs.existsSync(f) ? r.fulfill({ path: f, contentType: "application/javascript" }) : r.continue(); });
  await p.addInitScript(() => { localStorage.setItem("fizsim_auth_seen", "1"); try { Object.defineProperty(window, "__introPick", { get: () => "none", set: () => {} }); } catch (e) {} });
  await p.goto(`http://localhost:${port}/index.html`, { waitUntil: "load", timeout: 120000 });
  await p.evaluate(() => window.__sectionsReady).catch(() => {});
  await p.waitForTimeout(1500);
  for (const x of items) {
    const id = x.split("=")[0];
    const info = await p.evaluate(async ([id, isExt, RAW, W, H, SKIP, TS]) => { const tint = TS ? TS.split(",").map(Number) : null;
      const T = THREE; document.body.innerHTML = ""; document.body.style.cssText = "margin:0;background:#15171c";
      const ren = new T.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true }); ren.setSize(W, H); document.body.appendChild(ren.domElement);
      const scene = new T.Scene(); scene.background = new T.Color(0x15171c);
      const cam = new T.PerspectiveCamera(32, W / H, 0.05, 200); scene.add(new T.HemisphereLight(0xffffff, 0x30343c, 0.55));
      await ORG.env({ ren, scene });
      if (isExt) ORG.meta[id] = { f: "__tmp_" + id, n: id, a: "", u: "" };
      let o;
      if (RAW) { const gl = await ORG.warm(id); o = gl.scene.clone(true); } else o = await ORG.load(id, tint ? { tint } : undefined);
      if (SKIP) { const rx = new RegExp(SKIP), del = []; o.traverse(m => { if (m.isMesh && rx.test(m.name)) del.push(m); }); del.forEach(m => m.parent.remove(m)); }
      ORG.fit(o, 3); scene.add(o);
      const names = []; let tris = 0; o.traverse(m => { if (m.isMesh) { const g = m.geometry; const n = g.index ? g.index.count / 3 : g.attributes.position.count / 3; tris += n; names.push(m.name + ":" + Math.round(n) + (m.material.map ? "+map" : "") + (m.material.normalMap ? "+nrm" : "") + (g.attributes.color ? "+vc" : "")); } });
      window.__mv = { ren, scene, cam, o };
      return { tris: Math.round(tris), names: names.slice(0, 40), n: names.length };
    }, [id, !!ext[id], RAW, W, H, SKIP, TINT]);
    console.log(id, JSON.stringify(info));
    for (const [tag, dir] of [["a", [1.5, 0.8, 2.6]], ["b", [-2.4, 1.6, 1.0]]]) {
      await p.evaluate(d => { const { ren, scene, cam, o } = window.__mv; cam.position.set(d[0], d[1], d[2]); ORG.frame(cam, o, 0.82); ren.render(scene, cam); }, dir);
      await p.waitForTimeout(150);
      await p.evaluate(() => { const { ren, scene, cam } = window.__mv; ren.render(scene, cam); });
      await p.locator("canvas").first().screenshot({ path: path.join(OUT, id + "_" + tag + ".png") });
    }
  }
  await b.close(); srv.close();
});
