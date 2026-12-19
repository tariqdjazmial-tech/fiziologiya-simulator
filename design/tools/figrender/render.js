// Рендерира реалистични фигури за теорията (раздел I) с истинските PDB модели и S1K.
// Употреба (от корена; локален сървър на site/ на :8765):
//   NODE_PATH=$(npm root -g) node design/tools/figrender/render.js <сцена> [--out папка]
// Сцената е design/tools/figrender/scenes/<сцена>.js: тяло на async функция (R) → {anchors:{име:[x,y,z]}}.
// R = {T, S1, MK, scene, cam, add, look(target,dist,th,phi), W, H}. Резултат: <out>/<сцена>.png (прозрачен фон) + .json (котви в 0..1).
const { chromium } = require("playwright"), fs = require("fs"), path = require("path");
const name = process.argv[2], out = process.argv.includes("--out") ? process.argv[process.argv.indexOf("--out") + 1] : "/tmp/figrender";
const body = fs.readFileSync(path.join(__dirname, "scenes", name + ".js"), "utf8"), lib = fs.readFileSync(path.join(__dirname, "scenes", "_lib.js"), "utf8");
const meta = (body.match(/^\/\/ size (\d+)x(\d+)/m) || [0, 1600, 900]).slice(1).map(Number);
fs.mkdirSync(out, { recursive: true });
(async () => {
  const b = await chromium.launch({ args: ["--use-gl=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"] });
  const p = await (await b.newContext({ viewport: { width: 1000, height: 800 } })).newPage(); const logs = [];
  p.on("console", m => { if (/error|warn/.test(m.type()) && !/ERR_FAILED|GoTrue|GL Driver/.test(m.text())) logs.push(m.type() + ": " + m.text().slice(0, 200)); }); p.on("pageerror", e => logs.push("PAGE " + e.message));
  await p.route(/intro\.js|intros\.js/, r => r.abort());
  await p.goto("http://localhost:8765/index.html#home", { waitUntil: "load", timeout: 120000 }); await p.evaluate(() => window.__sectionsReady);
  const res = await p.evaluate(async ([body, W, H]) => {
    await loadThree(); const T = THREE, S1 = window.S1K;
    const cv = document.createElement("canvas"); cv.width = W; cv.height = H;
    const ren = new T.WebGLRenderer({ canvas: cv, antialias: true, alpha: true, preserveDrawingBuffer: true }); ren.setPixelRatio(1); ren.setSize(W, H, false); ren.setClearColor(0x000000, 0);
    const scene = new T.Scene(), cam = new T.PerspectiveCamera(30, W / H, 0.5, 2000);
    const hemi = new T.HemisphereLight(0xffffff, 0x8a7f86, 0.75), key = new T.DirectionalLight(0xffffff, 1.15), fill = new T.DirectionalLight(0xf1eef6, 0.45), rim = new T.DirectionalLight(0xffffff, 0.5);
    key.position.set(-6, 10, 9); fill.position.set(8, 2, 6); rim.position.set(0, 4, -10); scene.add(hemi, key, fill, rim);
    const G = { T, ren, scene, cam }; S1.env(G, { dim: 0.85, exposure: 1.0 });
    const look = (t, d, th, ph) => { cam.position.set(t[0] + d * Math.sin(th) * Math.sin(ph), t[1] + d * Math.cos(ph), t[2] + d * Math.cos(th) * Math.sin(ph)); cam.lookAt(t[0], t[1], t[2]); cam.updateMatrixWorld(); };
    const R = { T, S1, MK, scene, cam, ren, W, H, look, add: o => (scene.add(o), o), wait: ms => new Promise(r => setTimeout(r, ms)) };
    const fn = new (Object.getPrototypeOf(async function () {}).constructor)("R", body); const r = (await fn(R)) || {};
    // дочакай белтъците (userData.ready) до 60 s
    const t0 = performance.now(); for (;;) { let pend = 0; scene.traverse(o => { if (o.userData && o.userData.ready === false && o.userData.pore !== undefined) pend++; }); if (!pend || performance.now() - t0 > 60000) break; await new Promise(r => setTimeout(r, 300)); }
    if (r.after) await r.after();
    ren.render(scene, cam);
    const A = {}; Object.entries(r.anchors || {}).forEach(([k, v]) => { const q = new T.Vector3(v[0], v[1], v[2]).project(cam); A[k] = [+((q.x + 1) / 2).toFixed(4), +((1 - q.y) / 2).toFixed(4)]; });
    return { png: cv.toDataURL("image/png"), anchors: A };
  }, [lib + "\n" + body, meta[0], meta[1]]);
  fs.writeFileSync(path.join(out, name + ".png"), Buffer.from(res.png.split(",")[1], "base64"));
  fs.writeFileSync(path.join(out, name + ".json"), JSON.stringify({ size: meta, anchors: res.anchors }, null, 1));
  console.log(name, meta.join("x"), JSON.stringify(res.anchors)); if (logs.length) console.log(logs.join("\n"));
  await b.close();
})();
