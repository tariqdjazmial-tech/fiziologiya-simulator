/* ===== S1K — общ 3D комплект за раздел I (мембрана, йони, белтъци, стрелки, мащаб, етикети, легенда) =====
   Зарежда се ПРЕДИ темите (първи в PHYS_SECTIONS). Не регистрира тема, само дефинира window.S1K.
   Мерна единица: 1 единица в сцената = 1 nm. Отвън е +Y (горе), цитозолът е −Y (долу).
   Зависи от глобалните THREE r128, MK, LIN, LOWGPU (index.html). Цветове само от таблицата в 3D_API.md.
   Правило „цветът е функция“: тялото на белтъка е неутрална „глина“, цвят носят само пората, вратата и местата за свързване.

   API (T = THREE):
   S1K.C                      палитра (hex числа): head[], core, tail, clay, graphite, water
   S1K.ION                    {na,k,cl,ca,mg,h} → {hex, css, r (nm×3 за четимост), z, label, shape}
   S1K.env(G,{dim,exposure})  PMREM среда (MK.env) + ACES върху сцена от make3D({hq:true}); приглушава светлините ×0,7; веднъж в build
   S1K.mat(T,hex,o)           матов PBR материал (roughness .6, без emissive); o презаписва. Йоните са с roughness 1 (без отблясък)
   S1K.wet(T,hex,o)           „влажна тъкан“: MeshPhysical + clearcoat + процедурен шум (bump/roughness)
   S1K.membrane(T,{w,d,z0,holes:[[x,z,r]],sp,clip:[Plane],fringe})
        → Group; userData {heads, core, fringe, tails(=fringe), setClip(planes)}.
        Двоен слой 4 nm: коралови глави (InstancedMesh) върху непрекъсната розово-сива сърцевина (без хиляди опашки →
        няма „баркод“); огънати опашки се виждат само като ресни по предния срез (z = z0+d/2) и двата странични ръба. holes изрязва и сърцевината.
        За clip включи G.ren.localClippingEnabled=true (S1K.clip(G,true)). MK.cullLipids работи върху главите.
   S1K.ions(T,kind,n,{shell,scale}) → InstancedMesh с .put([{x,y,z,s}]) (като MK.pool, без заделяне на памет в кадъра).
        Форма по вид: Na⁺ малка сфера, K⁺ по-голяма сфера, Cl⁻ сфера с вдлъбнат пояс (анион), Ca²⁺/Mg²⁺ сфера с двоен пръстен (2+).
        shell:true добавя бледа хидратна обвивка (im.shell), която се мести заедно с йоните.
   S1K.protein(T,url|[url…],{s,ry,hex (цвят на тялото; без него — неутрална глина),pore:{hex|ion,r,y0,y1,x,z},sites:[[x,y,z,hex,r]],fallback:{r,h,n,seg,rad,off,a0,lump}})
        → Group; реалната PDB повърхност (MK.loadMesh) в неутрална глина с AO по върховете; пората е оцветена в цвета на йона.
        userData.setGate(u 0..1) (графит → цвят на йона, тапата се свива), userData.setSite(i,a 0..1), userData.ready.
        В режим „Опростен“ (MK.real=false) остава схематичното тяло (същите цветове и същите setGate/setSite).
   S1K.arrow(T,hex,{w,head,hw,outline,depth}) → Group; .set(fromV3,toV3), .setLen(L), .fit(cam,viewH,minPx=5) пази екранна дебелина ≥ minPx
   S1K.flow(T,[V3…],hex,{w})  извита стрелка на поток (тръба + връх) по точки от геометрията
   S1K.scale(T,len,"2 nm")    мащабна лента в света (лента + засечки + надпис)
   S1K.text(T,"txt",{size,color}) текстов спрайт (за мерни единици и числа; не за преводим текст)
   S1K.leaders(T,n=8)         → {obj, set([[html,anchorV3,labelV3],…]) → списък за G.render()}; водещи линии от обекта до етикета
   S1K.legend([kind|[css,текст,"box"]…]) → редове за cfg.legend ("lipid", "prot", "na", "k", …)
   S1K.clip(G,on), S1K.dispose(root)  локално изрязване; освобождаване на геометрии и материали (общите текстури остават)
   Опростения: размерът на йоните е кристалният радиус × 3; главите на липидите са сфери 0,86 nm; AO на белтъка е приблизително. */
(function () {
  "use strict";
  const LOW = () => (typeof LOWGPU !== "undefined" ? !!LOWGPU : !!window.LOWGPU); // LOWGPU и MK са const в index.html → не са свойства на window
  const HAS = typeof MK !== "undefined";
  const lin = (T, h) => (typeof LIN === "function" ? LIN(T, h) : new T.Color(h).convertSRGBToLinear());
  const css = h => "#" + ("000000" + h.toString(16)).slice(-6);
  const C = { head: [0xf0a39b, 0xe9958d, 0xe58f88, 0xd8807b, 0xf3b6ad], core: 0x7c525d, tail: 0xc48e8c, clay: 0x9a92a6, graphite: 0x343a40, water: 0x99e9f2 };
  const ION = {
    na: { hex: 0xf76707, r: 0.30, z: 1, label: "Na⁺", shape: "sph" },
    k: { hex: 0x7950f2, r: 0.42, z: 1, label: "K⁺", shape: "sph" },
    cl: { hex: 0x4dabf7, r: 0.54, z: -1, label: "Cl⁻", shape: "an" },
    ca: { hex: 0x74c0fc, r: 0.30, z: 2, label: "Ca²⁺", shape: "ring2" },
    mg: { hex: 0x868e96, r: 0.22, z: 2, label: "Mg²⁺", shape: "ring2" },
    h: { hex: 0xe03131, r: 0.15, z: 1, label: "H⁺", shape: "sph" }
  };
  Object.keys(ION).forEach(k => (ION[k].css = css(ION[k].hex)));

  // ---- общи процедурни текстури (кеширани; не се освобождават от dispose) ----
  let _noise = null;
  function noiseTex(T) {
    if (_noise) return _noise;
    const N = LOW() ? 128 : 256, c = document.createElement("canvas"); c.width = c.height = N;
    const g = c.getContext("2d"), im = g.createImageData(N, N), d = im.data;
    const h = (x, y) => { const s = Math.sin(x * 127.1 + y * 311.7) * 43758.5453; return s - Math.floor(s); };
    const vn = (x, y, f) => { // стойностен шум, периодичен по N/f
      const P = f, X = x * f / N, Y = y * f / N, x0 = Math.floor(X), y0 = Math.floor(Y), fx = X - x0, fy = Y - y0, sx = fx * fx * (3 - 2 * fx), sy = fy * fy * (3 - 2 * fy);
      const a = h(x0 % P, y0 % P), b = h((x0 + 1) % P, y0 % P), cc = h(x0 % P, (y0 + 1) % P), dd = h((x0 + 1) % P, (y0 + 1) % P);
      return a + (b - a) * sx + (cc - a) * sy + (a - b - cc + dd) * sx * sy;
    };
    for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
      const v = 0.5 * vn(x, y, 8) + 0.3 * vn(x, y, 16) + 0.2 * vn(x, y, 32), q = Math.round(90 + 150 * v), i = (y * N + x) * 4;
      d[i] = d[i + 1] = d[i + 2] = q; d[i + 3] = 255;
    }
    g.putImageData(im, 0, 0);
    _noise = new T.CanvasTexture(c); _noise.wrapS = _noise.wrapT = T.RepeatWrapping; _noise.userData = { shared: true };
    return _noise;
  }
  function tex(T, rep) { const t = noiseTex(T).clone(); t.needsUpdate = true; t.repeat.set(rep, rep); t.userData = { shared: false }; return t; }

  function mat(T, hex, o) { return new T.MeshStandardMaterial(Object.assign({ color: lin(T, hex), roughness: 0.6, metalness: 0, envMapIntensity: 0.55 }, o || {})); }
  function wet(T, hex, o) {
    o = o || {}; const rep = o.rep || 0.22; delete o.rep; const t = tex(T, rep);
    return new T.MeshPhysicalMaterial(Object.assign({ color: lin(T, hex), roughness: 0.62, roughnessMap: t, bumpMap: t, bumpScale: 0.06, metalness: 0,
      clearcoat: LOW() ? 0.35 : 0.6, clearcoatRoughness: 0.28, envMapIntensity: 0.7 }, o));
  }
  function env(G, o) { // o.dim: множител за светлините от make3D({hq:true}) — без него кораловото избелява под ACES
    const T = G.T || THREE, k = o && o.dim != null ? o.dim : 0.7;
    try {
      G.ren.outputEncoding = T.sRGBEncoding; G.ren.toneMapping = T.ACESFilmicToneMapping; G.ren.toneMappingExposure = (o && o.exposure) || 0.95;
      if (!G.scene.environment && HAS && MK.env) G.scene.environment = MK.env(T, G.ren);
      if (!G.scene.userData.s1dim) { G.scene.userData.s1dim = 1; G.scene.children.forEach(l => { if (l.isLight) l.intensity *= (l.isDirectionalLight ? Math.min(1, k * 1.25) : k * 0.75); }); }
    } catch (e) { console.warn("S1K.env", e); }
    return G;
  }
  function clip(G, on) { G.ren.localClippingEnabled = !!on; }

  // ---- мембрана ----
  function membrane(T, o) {
    o = o || {};
    const w = o.w || 30, d = o.d || 10, z0 = o.z0 || 0, sp = o.sp || 0.86, holes = o.holes || [], g = new T.Group(), low = LOW();
    const HY = 1.9, HR = 0.44, TH = 3.5; // центрове на главите ±1,9 nm → обща дебелина ≈ 4,7 nm с главите, 4 nm между фосфатите
    const inHole = (x, z, pad) => holes.some(h => Math.hypot(x - h[0], z - h[1]) < h[2] + (pad || 0));
    // сърцевина: правоъгълник с кръгли отвори, екструдиран по Y
    const sh = new T.Shape(); sh.moveTo(-w / 2, -(z0 + d / 2)); sh.lineTo(w / 2, -(z0 + d / 2)); sh.lineTo(w / 2, -(z0 - d / 2)); sh.lineTo(-w / 2, -(z0 - d / 2)); sh.closePath();
    holes.forEach(h => { const p = new T.Path(); p.absarc(h[0], -h[1], h[2], 0, Math.PI * 2, true); sh.holes.push(p); });
    const cg = new T.ExtrudeGeometry(sh, { depth: TH, bevelEnabled: false, curveSegments: low ? 10 : 18 }); cg.rotateX(-Math.PI / 2); cg.translate(0, -TH / 2, 0);
    const core = new T.Mesh(cg, wet(T, C.core, { rep: 0.3, roughness: 0.7, bumpScale: 0.14, clearcoat: low ? 0.2 : 0.4 })); g.add(core);
    // глави: шестоъгълна решетка с отместване, два листа
    const H = [], rnd = (x, z, s) => { const q = Math.sin(x * 12.9898 + z * 78.233 + s * 3.1) * 43758.5453; return q - Math.floor(q) - 0.5; };
    for (const side of [1, -1]) for (let iz = 0; iz * sp * 0.866 <= d; iz++) for (let ix = 0; ix * sp <= w; ix++) {
      const x = -w / 2 + ix * sp + (iz % 2) * sp / 2, z = z0 - d / 2 + iz * sp * 0.866; if (x > w / 2 || inHole(x, z, 0.1)) continue;
      H.push(x + rnd(x, z, side) * 0.28, side * (HY + rnd(z, x, side) * 0.28), z + rnd(x + 5, z, side) * 0.28, 0.9 + (rnd(x, z + 9, side) + 0.5) * 0.3);
    }
    const n = H.length / 4, seg = low ? [8, 6] : [14, 10];
    const hm = new T.InstancedMesh(new T.SphereGeometry(HR, seg[0], seg[1]), (() => { const t = tex(T, 2); return new T.MeshPhysicalMaterial({ color: 0xffffff, roughness: 0.86, roughnessMap: t, bumpMap: t, bumpScale: 0.05, metalness: 0, clearcoat: low ? 0 : 0.12, clearcoatRoughness: 0.5, envMapIntensity: 0.4 }); })(), n);
    const m = new T.Matrix4(), c = new T.Color(), pal = C.head.map(h => lin(T, h)), he = new T.Euler(), hq = new T.Quaternion(), hs = new T.Vector3(), hp = new T.Vector3();
    for (let i = 0; i < n; i++) {
      const s = H[i * 4 + 3], a1 = H[i * 4] * 7.3 + H[i * 4 + 2] * 3.1; he.set(0.35 * Math.sin(a1 * 1.7), a1, 0.35 * Math.cos(a1 * 2.3)); hq.setFromEuler(he); hs.set(s * 1.08, s * 0.84, s * 0.92); hp.set(H[i * 4], H[i * 4 + 1], H[i * 4 + 2]); m.compose(hp, hq, hs); hm.setMatrixAt(i, m);
      c.copy(pal[(i * 7 + (i >> 3)) % pal.length]).multiplyScalar(0.72 + 0.24 * (H[i * 4 + 3] - 0.9) / 0.3); hm.setColorAt(i, c);
    }
    hm.instanceMatrix.needsUpdate = true; g.add(hm);
    // ресни опашки само по срезовете (преден и двата странични ръба): огънати, с различна дължина и тон
    let fr = null;
    if (o.fringe !== false) {
      const zf = z0 + d / 2 + 0.03, F = [];
      for (const side of [1, -1]) { // преден срез и двата странични ръба
        for (let x = -w / 2 + sp * 0.2; x < w / 2 - 0.1; x += sp * 0.3) { if (inHole(x, zf, 0)) continue; F.push(x + rnd(x, side, 5) * 0.12, side, rnd(x, side, 1), rnd(x, side, 2), zf, 0); }
        for (const ex of [1, -1]) for (let z = z0 - d / 2 + sp * 0.2; z < z0 + d / 2 - 0.1; z += sp * 0.3) F.push(ex * (w / 2 + 0.03), side, rnd(z, side, 7 + ex), rnd(z, side, 3 + ex), z, 1);
      }
      const nf = F.length / 6, rs = low ? 5 : 7, a = new T.CylinderGeometry(0.085, 0.08, 0.5, rs, 1, false), b = new T.CylinderGeometry(0.08, 0.06, 0.52, rs, 1, false);
      a.translate(0, 0.25, 0); b.translate(0, 0.25, 0); b.rotateZ(0.42); b.translate(0, 0.48, 0); a.translate(0, -0.5, 0); b.translate(0, -0.5, 0); // огъната опашка (цис-връзка), дължина 1, център в 0
      fr = new T.InstancedMesh(merge(T, [a, b]), mat(T, 0xffffff, { roughness: 0.78, envMapIntensity: 0.35 }), nf);
      const q = new T.Quaternion(), qy = new T.Quaternion().setFromAxisAngle(new T.Vector3(0, 1, 0), Math.PI / 2), e = new T.Euler(), p = new T.Vector3(), sc = new T.Vector3(), tc = lin(T, C.tail);
      for (let i = 0; i < nf; i++) {
        const x = F[i * 6], side = F[i * 6 + 1], L = 1.62 + F[i * 6 + 2] * 0.5, sd = F[i * 6 + 5];
        e.set(side > 0 ? Math.PI : 0, i % 2 ? Math.PI : 0, F[i * 6 + 3] * 0.34); q.setFromEuler(e); if (sd) q.premultiply(qy); p.set(x + (sd ? Math.sign(x) * (i % 3) * 0.05 : 0), side * (HY - HR * 0.5 - L / 2), F[i * 6 + 4] + (sd ? 0 : (i % 3) * 0.05)); sc.set(1, L, 1); m.compose(p, q, sc); fr.setMatrixAt(i, m);
        c.copy(tc).multiplyScalar(0.7 + 0.5 * (F[i * 6 + 2] + 0.5)); fr.setColorAt(i, c);
      }
      fr.instanceMatrix.needsUpdate = true; g.add(fr);
    }
    const mats = [core.material, hm.material].concat(fr ? [fr.material] : []);
    const setClip = pl => mats.forEach(mm => { mm.clippingPlanes = pl && pl.length ? pl : null; mm.clipShadows = true; mm.side = pl && pl.length ? T.DoubleSide : T.FrontSide; mm.needsUpdate = true; });
    if (o.clip) setClip(o.clip);
    g.userData = { heads: hm, tails: fr, fringe: fr, core, setClip, thick: 2 * HY, w, d, z0 };
    if (HAS) (MK._bil = MK._bil || []).push(g);
    return g;
  }

  // ---- йони ----
  function merge(T, list) { // прости геометрии → една неиндексирана
    let n = 0; const gs = list.map(x => { const q = x.index ? x.toNonIndexed() : x; n += q.attributes.position.count; return q; });
    const P = new Float32Array(n * 3), N = new Float32Array(n * 3); let k = 0;
    gs.forEach(q => { P.set(q.attributes.position.array, k); N.set(q.attributes.normal.array, k); k += q.attributes.position.count * 3; });
    const g = new T.BufferGeometry(); g.setAttribute("position", new T.BufferAttribute(P, 3)); g.setAttribute("normal", new T.BufferAttribute(N, 3));
    list.forEach(x => x.dispose()); gs.forEach(x => x.dispose()); return g;
  }
  function ionGeo(T, I) {
    const low = LOW(), a = low ? 12 : 20, b = low ? 9 : 14, r = I.r;
    if (I.shape === "an") { // анион: сфера с вдлъбнат екваториален пояс
      const pts = [], K = low ? 14 : 22;
      for (let i = 0; i <= K; i++) { const f = i / K * Math.PI, dent = 1 - 0.3 * Math.exp(-Math.pow((f - Math.PI / 2) / 0.3, 2)); pts.push(new T.Vector2(Math.max(1e-4, r * Math.sin(f) * dent), -r * Math.cos(f))); }
      const g = new T.LatheGeometry(pts, a); g.computeVertexNormals(); return g;
    }
    if (I.shape === "ring2") { // двувалентен катион: сфера + два тънки пръстена
      const s = new T.SphereGeometry(r, a, b), t1 = new T.TorusGeometry(r * 1.02, r * 0.11, low ? 5 : 7, low ? 16 : 24), t2 = t1.clone();
      t1.rotateX(Math.PI / 2); t1.translate(0, r * 0.3, 0); t2.rotateX(Math.PI / 2); t2.translate(0, -r * 0.3, 0);
      t1.scale(0.955, 1, 0.955); t2.scale(0.955, 1, 0.955); return merge(T, [s, t1, t2]);
    }
    return new T.SphereGeometry(r, a, b);
  }
  function ions(T, kind, n, o) {
    o = o || {}; const I = ION[kind] || ION.na, k0 = o.scale || 1;
    const im = new T.InstancedMesh(ionGeo(T, I), mat(T, I.hex, { roughness: 1, envMapIntensity: 0.05 }), n);
    im.count = 0; im.frustumCulled = false; im.userData = { ion: kind, r: I.r * k0 };
    let sh = null;
    if (o.shell) { // хидратна обвивка: бледа, без запис в дълбочината
      sh = new T.InstancedMesh(new T.SphereGeometry(I.r * 1.7, LOW() ? 10 : 16, LOW() ? 7 : 11), new T.MeshBasicMaterial({ color: lin(T, C.water), transparent: true, opacity: 0.07, depthWrite: false }), n);
      sh.count = 0; sh.frustumCulled = false; sh.renderOrder = 3; im.add(sh); im.shell = sh;
    }
    const m = new T.Matrix4();
    im.put = pts => {
      let k = 0;
      for (const p of pts) { if (k >= n) break; const s = (p.s != null ? p.s : 1) * k0; m.makeScale(s, s, s); m.setPosition(p.x, p.y, p.z); im.setMatrixAt(k, m); if (sh) sh.setMatrixAt(k, m); k++; }
      im.count = k; im.instanceMatrix.needsUpdate = true; if (sh) { sh.count = k; sh.instanceMatrix.needsUpdate = true; }
    };
    return im;
  }

  // ---- белтък: неутрално тяло + оцветена пора/врата/места ----
  function outward(geo) { // някои PDB мрежи (cm_*) са с обърната намотка: знаковият обем < 0 → обръщаме индексите и нормалите
    const ix = geo.index, p = geo.attributes.position; if (!ix) return geo; const a = ix.array; let v = 0;
    for (let i = 0; i < a.length; i += 3) { const A = a[i], B = a[i + 1], D = a[i + 2];
      v += p.getX(A) * (p.getY(B) * p.getZ(D) - p.getZ(B) * p.getY(D)) - p.getY(A) * (p.getX(B) * p.getZ(D) - p.getZ(B) * p.getX(D)) + p.getZ(A) * (p.getX(B) * p.getY(D) - p.getY(B) * p.getX(D)); }
    if (v < 0) { for (let i = 0; i < a.length; i += 3) { const t = a[i + 1]; a[i + 1] = a[i + 2]; a[i + 2] = t; } ix.needsUpdate = true; geo.computeVertexNormals(); }
    return geo;
  }
  function paint(T, geo, P, hex) { // AO по върховете (вдлъбнатото е по-тъмно) + цвят на йона около оста на пората
    if (!geo.attributes.normal) geo.computeVertexNormals();
    geo.computeBoundingBox(); const bb = geo.boundingBox, cx = (bb.min.x + bb.max.x) / 2, cy = (bb.min.y + bb.max.y) / 2, cz = (bb.min.z + bb.max.z) / 2;
    const p = geo.attributes.position, nr = geo.attributes.normal, n = p.count, col = new Float32Array(n * 3), base = lin(T, hex != null ? hex : C.clay), ic = P ? lin(T, P.hex) : null;
    const R = Math.max(bb.max.x - bb.min.x, bb.max.z - bb.min.z) / 2; let top = -1e9;
    for (let i = 0; i < n; i++) {
      const x = p.getX(i), y = p.getY(i), z = p.getZ(i), dx = x - cx, dy = y - cy, dz = z - cz, L = Math.hypot(dx, dy, dz) || 1;
      const out = (nr.getX(i) * dx + nr.getY(i) * dy + nr.getZ(i) * dz) / L; // 1 = изпъкнало, −1 = вдлъбнато
      let ao = 0.42 + 0.5 * Math.min(1, Math.max(0, out * 0.5 + 0.5)) * Math.min(1, 0.5 + 0.5 * Math.hypot(dx, dz) / R);
      const gr = 0.86 + 0.2 * (Math.sin(x * 3.1 + y * 2.3) * Math.sin(z * 2.7 - y * 1.9) * 0.5 + 0.5) + 0.08 * Math.sin(x * 9.7 + z * 8.3 + y * 11.1); ao *= gr;
      const wm = 0.5 + 0.5 * Math.sin(x * 0.9 + 1.3) * Math.sin(y * 1.1 + z * 0.8); // топло–студена вариация на „глината“
      let r = base.r * ao * (1 + 0.1 * wm), g = base.g * ao * (1 - 0.03 * wm), b = base.b * ao * (1 - 0.08 * wm);
      if (P) {
        const dd = Math.hypot(x - (P.x || 0), z - (P.z || 0)), inY = y > P.y0 - 0.4 && y < P.y1 + 0.4;
        let t = inY ? 1 - Math.min(1, Math.max(0, (dd - P.r * 0.7) / (P.r * 0.75))) : 0; t = t * t * (3 - 2 * t) * 0.55; if (dd < P.r * 0.75 && y > top) top = y;
        r += (ic.r * ao - r) * t; g += (ic.g * ao - g) * t; b += (ic.b * ao - b) * t;
      }
      col[i * 3] = r; col[i * 3 + 1] = g; col[i * 3 + 2] = b;
    }
    geo.setAttribute("color", new T.BufferAttribute(col, 3)); geo.userData.poreTop = top > -1e8 ? Math.min(top, P.y1 + 0.4) : null; return geo;
  }
  function bodyMat(T) { // неутрална „глина“: слаб ръбов отблясък (MK.skin), за да не избелява тялото
    const m = new T.MeshPhysicalMaterial({ vertexColors: true, roughness: 0.76, metalness: 0, clearcoat: LOW() ? 0.08 : 0.14, clearcoatRoughness: 0.5, envMapIntensity: 0.4 });
    if (HAS && MK.skin) MK.skin(T, m, { rim: 0xe9e4f0, rimI: 0.1, pow: 2.6 });
    if (HAS && MK.tagMol) MK.tagMol(m); return m;
  }
  function protein(T, url, o) {
    o = o || {}; const g = new T.Group(), s = o.s || 1, low = LOW();
    const P = o.pore ? Object.assign({ r: 0.7, y0: -2.2, y1: 2.2, x: 0, z: 0 }, o.pore) : null;
    if (P && P.hex == null) P.hex = (ION[P.ion] || ION.na).hex;
    const fb = Object.assign({ r: 2.6, h: 6.4, n: 4 }, o.fallback || {});
    const bm = bodyMat(T), U = { ready: false, body: null, pore: P, dead: false };
    // схематично тяло (режим „Опростен“ и докато PDB се зарежда): n субединици около оста
    const sch = new T.Group();
    for (let k = 0; k < fb.n; k++) {
      // по избор: fb.seg [w,h] (гладкост), fb.rad / fb.off (радиус и отместване на субединицата, × r), fb.a0 (начален ъгъл), fb.lump (неравна „молекулна“ повърхност, nm)
      const sg = fb.seg || [low ? 14 : 22, low ? 10 : 16], a = k / fb.n * Math.PI * 2 + (fb.a0 != null ? fb.a0 : 0.4), ge = new T.SphereGeometry(1, sg[0], sg[1]), rr = fb.r * (fb.rad || 0.62), of = fb.r * (fb.off || 0.58);
      ge.scale(rr, fb.h / 2, rr);
      if (fb.lump) { ge.computeVertexNormals(); const q = ge.attributes.position, nn = ge.attributes.normal, f = 1.55, ph = k * 1.7;
        for (let i = 0; i < q.count; i++) { const x = q.getX(i), y = q.getY(i), z = q.getZ(i), d = fb.lump * (Math.sin(x * f + ph) * Math.cos(y * f * 1.3 - z * f) + 0.62 * Math.sin(y * f * 2.3 + z * f * 1.9 + ph) + 0.42 * Math.cos(x * f * 3.1 - y * f * 2.7 + z * f * 3.7) + 0.22 * Math.sin((x + y - z) * f * 5.3 + ph) + 1.5 * Math.sin(y * 0.62 + ph * 2.3) * Math.cos((x - z) * 0.5 + ph));   // последният член: едра, различна за всяка субединица деформация
          q.setXYZ(i, x + nn.getX(i) * d, y + nn.getY(i) * d, z + nn.getZ(i) * d); }
        ge.computeVertexNormals(); }
      ge.translate(Math.cos(a) * of + (P ? P.x : 0), 0, Math.sin(a) * of + (P ? P.z : 0));
      sch.add(new T.Mesh(paint(T, ge, P, o.hex), bm));
    }
    g.add(sch); U.schema = sch;
    // пора: полупрозрачен слой в цвета на йона + врата (графит → цвят на йона)
    if (P) {
      const ic = lin(T, P.hex), gc = lin(T, C.graphite), H = P.y1 - P.y0;
      const lum = new T.Mesh(new T.CylinderGeometry(P.r * 0.46, P.r * 0.36, H, low ? 14 : 24, 1, true), new T.MeshStandardMaterial({ color: ic, transparent: true, opacity: 0.22, roughness: 0.5, side: T.DoubleSide, depthWrite: false }));
      lum.position.set(P.x, (P.y0 + P.y1) / 2, P.z); lum.renderOrder = 2; g.add(lum);
      const gy = P.gy != null ? P.gy : P.y0 + H * 0.2;
      const ring = new T.Mesh(new T.TorusGeometry(P.r * 0.72, P.r * 0.2, low ? 6 : 10, low ? 18 : 28), mat(T, C.graphite, { roughness: 0.5 })); ring.rotation.x = Math.PI / 2; ring.position.set(P.x, gy, P.z); g.add(ring);
      const plug = new T.Mesh(new T.CylinderGeometry(P.r * 0.6, P.r * 0.6, P.r * 0.3, low ? 12 : 20), mat(T, C.graphite, { roughness: 0.55 })); plug.position.copy(ring.position); g.add(plug);
      // вход на пората: тънък непрекъснат ръб в цвета на йона + тъмен проход (ляга върху реалната повърхност, когато PDB се зареди)
      const mouth = new T.Mesh(new T.TorusGeometry(P.r * 0.8, P.r * 0.075, low ? 6 : 10, low ? 24 : 36), mat(T, P.hex, { roughness: 0.6 })); mouth.rotation.x = Math.PI / 2;
      const thr = new T.Mesh(new T.CircleGeometry(P.r * 0.74, low ? 20 : 32), new T.MeshBasicMaterial({ color: 0x0c0d10, transparent: true, opacity: 0.82 })); thr.rotation.x = -Math.PI / 2; g.add(mouth, thr);
      U.setMouth = y => { mouth.position.set(P.x, y, P.z); thr.position.set(P.x, y - P.r * 0.04, P.z); const hh = Math.max(0.1, y - P.y0); lum.scale.y = hh / H; lum.position.y = P.y0 + hh / 2; }; U.setMouth(P.y1);
      U.lumen = lum; U.gate = ring; U.plug = plug; U.mouth = mouth;
      U.setGate = u => { u = Math.min(1, Math.max(0, u)); ring.material.color.copy(gc).lerp(ic, u); const k = Math.max(0.001, 1 - u); plug.scale.set(k, 1, k); plug.visible = u < 0.98; lum.material.opacity = 0.08 + 0.16 * u; };
      U.setGate(o.open != null ? o.open : 1);
    } else U.setGate = () => {};
    // места за свързване: полупрозрачни петна, светват в цвета на лиганда
    U.sites = (o.sites || []).map(q => {
      const me = new T.Mesh(new T.SphereGeometry(q[4] || 0.55, low ? 10 : 16, low ? 8 : 12), new T.MeshStandardMaterial({ color: lin(T, q[3]), transparent: true, opacity: 0.25, roughness: 0.5, emissive: lin(T, q[3]), emissiveIntensity: 0, depthWrite: false }));
      me.position.set(q[0], q[1], q[2]); me.renderOrder = 2; g.add(me); return me;
    });
    U.setSite = (i, a) => { const me = U.sites[i]; if (!me) return; a = Math.min(1, Math.max(0, a)); me.material.opacity = 0.22 + 0.5 * a; me.material.emissiveIntensity = 0.35 * a; };
    g.userData = U;
    if (url && HAS && MK.real && MK.loadMesh) {
      // url може да е масив (многочастна структура, напр. k2p_a + k2p_b): всяка част е отделна мрежа със същата боя; ready след последната
      const urls = Array.isArray(url) ? url : [url]; U.parts = [];
      Promise.all(urls.map(u1 => MK.loadMesh(T, u1).catch(e => { console.warn("S1K.protein", u1, e && e.message); return null; }))).then(gs => {
        if (U.dead || gs.some(x => !x)) return;   // при грешка в коя да е част остава схематичното тяло; няма скрити клонинги
        let topY = -1e9;
        gs.forEach(g0 => { const ge = g0.clone(); if (s !== 1) ge.scale(s, s, s); if (o.ry) ge.rotateY(o.ry);
          const me = new T.Mesh(paint(T, outward(ge), P, o.hex), bm); if (P && ge.userData.poreTop != null) topY = Math.max(topY, ge.userData.poreTop); me.userData.prot = true; g.add(me); U.parts.push(me); });
        if (P && topY > -1e8) U.setMouth(topY - P.r * 0.5); sch.visible = false; U.body = U.parts[0]; U.ready = true; if (o.onReady) o.onReady(g);
      });
    }
    return g;
  }

  // ---- стрелки (обемни, с тъмен контур, за да се четат на iPad) ----
  function arrow(T, hex, o) {
    o = o || {}; const g = new T.Group(), w = o.w || 0.12, hl = o.head || 0.6, hw = o.hw || w * 2.6, dt = !!o.depth;
    const fm = new T.MeshBasicMaterial({ color: lin(T, hex), depthTest: dt, transparent: true, toneMapped: false });
    const om = new T.MeshBasicMaterial({ color: 0x14161a, depthTest: dt, transparent: true, opacity: 0.6, side: T.BackSide, toneMapped: false });
    const cg = new T.CylinderGeometry(1, 1, 1, 12); cg.translate(0, 0.5, 0); const kg = new T.ConeGeometry(1, 1, 16); kg.translate(0, 0.5, 0);
    const sh = new T.Mesh(cg, fm), hd = new T.Mesh(kg, fm), so = new T.Mesh(cg, om), ho = new T.Mesh(kg, om);
    [so, ho].forEach(x => { x.renderOrder = 20; x.visible = o.outline !== false; }); [sh, hd].forEach(x => (x.renderOrder = 21));
    g.add(so, ho, sh, hd); let L = 1, k = 1; const up = new T.Vector3(0, 1, 0), dir = new T.Vector3();
    const lay = () => {
      const W = w * k, HW = hw * k, h = Math.min(hl * Math.max(1, k * 0.8), L * 0.45), b = Math.max(0.001, L - h), ol = 0.02 * Math.max(1, k) + W * 0.12;
      sh.scale.set(W, b, W); hd.scale.set(HW, h, HW); hd.position.y = b;
      so.scale.set(W + ol, b + ol, W + ol); so.position.y = -ol * 0.5; ho.scale.set(HW + ol * 1.6, h + ol * 2.2, HW + ol * 1.6); ho.position.y = b - ol * 0.6; g.visible = L > 0.05;
    };
    g.setLen = l => { L = Math.max(0, l); lay(); return g; };
    g.set = (a, b) => { dir.copy(b).sub(a); const l = dir.length(); g.position.copy(a); if (l > 1e-6) g.quaternion.setFromUnitVectors(up, dir.multiplyScalar(1 / l)); return g.setLen(l); };
    g.setDirection = v => { g.quaternion.setFromUnitVectors(up, dir.copy(v).normalize()); return g; };
    g.fit = (cam, viewH, minPx) => { // най-малко minPx пиксела дебелина на стъблото при текущата камера
      const dist = cam.position.distanceTo(g.getWorldPosition(dir)), wpp = 2 * dist * Math.tan(cam.fov * Math.PI / 360) / Math.max(1, viewH), nk = Math.max(1, (minPx || 5) * wpp / (2 * w));
      if (Math.abs(nk - k) > 0.02) { k = nk; lay(); } return g;
    };
    g.setOpacity = a => { fm.opacity = a; om.opacity = 0.6 * a; return g; };
    g.userData = { fill: fm, outline: om }; lay(); return g;
  }
  function flow(T, pts, hex, o) {
    o = o || {}; const w = o.w || 0.14, g = new T.Group(), cv = new T.CatmullRomCurve3(pts), fm = new T.MeshBasicMaterial({ color: lin(T, hex), depthTest: !!o.depth, transparent: true, toneMapped: false });
    const tube = new T.Mesh(new T.TubeGeometry(cv, LOW() ? 20 : 36, w, 8, false), fm); tube.renderOrder = 21; g.add(tube);
    const hd = new T.Mesh(new T.ConeGeometry(w * 2.7, w * 6, 14), fm), e = pts[pts.length - 1], tg = cv.getTangent(1);
    hd.position.copy(e).addScaledVector(tg, w * 2.4); hd.quaternion.setFromUnitVectors(new T.Vector3(0, 1, 0), tg); hd.renderOrder = 21; g.add(hd);
    g.userData = { fill: fm, curve: cv }; return g;
  }

  // ---- текст, мащабна лента, водещи линии, легенда ----
  function text(T, txt, o) {
    o = o || {}; const c = document.createElement("canvas"), px = 44, g0 = c.getContext("2d"), f = "600 " + px + "px Commissioner, system-ui, sans-serif"; g0.font = f;
    c.width = Math.ceil(g0.measureText(txt).width) + 24; c.height = px + 20; const g = c.getContext("2d"); g.font = f; g.textAlign = "center"; g.textBaseline = "middle";
    g.lineWidth = 7; g.strokeStyle = "rgba(20,22,26,.9)"; g.strokeText(txt, c.width / 2, c.height / 2 + 2); g.fillStyle = o.color || "#f1f3f5"; g.fillText(txt, c.width / 2, c.height / 2 + 2);
    const t = new T.CanvasTexture(c), s = new T.Sprite(new T.SpriteMaterial({ map: t, depthTest: false, transparent: true, toneMapped: false })), h = o.size || 0.8;
    s.scale.set(h * c.width / c.height, h, 1); s.renderOrder = 22; return s;
  }
  function scale(T, len, label, o) {
    o = o || {}; const g = new T.Group(), th = o.th || 0.09, m = new T.MeshBasicMaterial({ color: lin(T, 0xf1f3f5), depthTest: false, transparent: true, toneMapped: false });
    const bar = new T.Mesh(new T.BoxGeometry(len, th, th), m), a = new T.Mesh(new T.BoxGeometry(th, th * 5, th), m), b = a.clone(); a.position.x = -len / 2; b.position.x = len / 2;
    [bar, a, b].forEach(x => { x.renderOrder = 22; g.add(x); });
    const t = text(T, label || (len + " nm"), { size: o.size || 0.75 }); t.position.set(0, th * 5 + (o.size || 0.75) * 0.45, 0); g.add(t); g.userData = { label: t }; return g;
  }
  function leaders(T, n) {
    n = n || 8; const pos = new Float32Array(n * 6), geo = new T.BufferGeometry(); geo.setAttribute("position", new T.BufferAttribute(pos, 3));
    const obj = new T.LineSegments(geo, new T.LineBasicMaterial({ color: 0xdee2e6, transparent: true, opacity: 0.8, depthTest: false, toneMapped: false })); obj.renderOrder = 19; obj.frustumCulled = false;
    const out = [];
    return { obj, set(list) { // [[html, anchor, labelPos]] → [[html, labelPos]] за G.render; без заделяне на памет при еднакъв брой
      const k = Math.min(n, list.length); out.length = k;
      for (let i = 0; i < k; i++) { const a = list[i][1], b = list[i][2] || a; pos[i * 6] = a.x; pos[i * 6 + 1] = a.y; pos[i * 6 + 2] = a.z; pos[i * 6 + 3] = b.x; pos[i * 6 + 4] = b.y; pos[i * 6 + 5] = b.z; (out[i] = out[i] || [])[0] = list[i][0]; out[i][1] = b; }
      geo.setDrawRange(0, k * 2); geo.attributes.position.needsUpdate = true; return out; } };
  }
  const LEG = { lipid: [css(C.head[0]), "липиди (мембрана)"], prot: [css(C.clay), "белтък (тяло)", "box"], water: [css(C.water), "хидратна обвивка"] };
  function legend(list) { return (list || []).map(k => Array.isArray(k) ? k : ION[k] ? [ION[k].css, ION[k].label] : LEG[k]).filter(Boolean); }

  function dispose(root) {
    if (!root) return; if (root.userData) root.userData.dead = true;
    root.traverse(o => {
      if (o.geometry) o.geometry.dispose();
      const ms = o.material ? (Array.isArray(o.material) ? o.material : [o.material]) : [];
      ms.forEach(m => { ["map", "bumpMap", "roughnessMap"].forEach(k => { const t = m[k]; if (t && !(t.userData && t.userData.shared)) t.dispose(); }); m.dispose(); });
    });
    if (HAS && MK._bil) MK._bil = MK._bil.filter(b => b !== root && !b.userData.dead);
  }

  window.S1K = { C, ION, env, clip, mat, wet, membrane, ions, protein, arrow, flow, text, scale, leaders, legend, dispose, version: 2 };
})();
