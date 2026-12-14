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
   S1K.protein(T,url|[url…],{s,ry,pore:{hex|ion,r,y0,y1,x,z},sites:[[x,y,z,hex,r]],fallback:{r,h,n,seg,rad,off,a0,lump}})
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
   S1.scene(wrap,getState,scene3d,{id,text:{title,intro,introS,stages},mock}) → stop   цяла поетапна сцена от описанието spec.scene3d (виж схемата при S1.recipe)
   S1.recipe.channel / S1.recipe.pump      рецепти за белтъци (канал с пора и поток ∝ J; помпа с цикъл out:[йон,n] / in:[йон,n] и 1 ATP, скорост ∝ rate)
   Котви: forces (везна на силите), balance, flux, charges, leaflet, conc, pump321 (брояч 3:2:1), vscale (батерии в паралел)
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
  function paint(T, geo, P) { // AO по върховете (вдлъбнатото е по-тъмно) + цвят на йона около оста на пората
    if (!geo.attributes.normal) geo.computeVertexNormals();
    geo.computeBoundingBox(); const bb = geo.boundingBox, cx = (bb.min.x + bb.max.x) / 2, cy = (bb.min.y + bb.max.y) / 2, cz = (bb.min.z + bb.max.z) / 2;
    const p = geo.attributes.position, nr = geo.attributes.normal, n = p.count, col = new Float32Array(n * 3), base = lin(T, C.clay), ic = P ? lin(T, P.hex) : null;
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
      sch.add(new T.Mesh(paint(T, ge, P), bm));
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
          const me = new T.Mesh(paint(T, outward(ge), P), bm); if (P && ge.userData.poreTop != null) topY = Math.max(topY, ge.userData.poreTop); me.userData.prot = true; g.add(me); U.parts.push(me); });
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


  // ======================= 3D по „рецепти“: S1.scene + S1.recipe.* (описание в spec.scene3d) =======================
  // Схема (накратко; пълният пример е ghk-3d.js / design/topics/ghk/spec.json → scene3d):
  //  {recipe, membrane:{w,d}, objects:[{id,kind:"channel"|"pump",pdb?,pdbLow?,ion?,pos:[x,z],pore?,fallback?,gate?,flux?,rate?,out?,in?,tint?,clear?,label?}],
  //   anions:[[x,y,z,r]], ions:{perMM,temp,<ion>:{out,in,max:[o,i],inClamp?}}, anchors:{<тип>:{настройки по подразбиране}},
  //   stages:[{foc:[x,y,z,r,th,phi]|"<obj id>", nar, show:[id], act, dens, el:[a,b], clearX, bar, barAt, anchors:[{a,…}], labels:[{t,at,d,to|p,if}], hud:[a,b], stats:[[име,стойност]]}]}
  //  Текстове: низ или [bg,en]; шаблони {Var:d} {p.X:d} {|Var} (модул) {+Var} (знак) {%Var} (×100 %) {/Var} (≈1/N) {@need} (вътрешно) {?усл|текст|усл|текст|иначе}.
  //  Условия: "Var>0.02", "~A-B>0.3" (модул на разликата). Котви: forces, flux, balance, charges, leaflet, conc, pump321, vscale (батерии в паралел).
  //  Волтаж-зависими канали: kind:"vchannel" + s4, s4range, inact, inactRange, open, openMax, flux, fluxK. Котви: electrode {tip,dir,len,v,imax,n},
  //  trace {y,yr,tmax,curves:[[var,hex,max,label]]}, lamps {vars:[[var,hex,label]]}; charges {q:"Vm",abs:1}. replay {keys,n,dt} + етап tw:[t0,t1], rdur (s) → показва записания прозорец.
  //  3D само рендерира: всичко идва от getState(); нищо не се пише в състоянието.
  const clamp = (x, a, b) => (x < a ? a : x > b ? b : x), sm = x => (x <= 0 ? 0 : x >= 1 ? 1 : x * x * (3 - 2 * x)), num = (v, d) => (typeof v === "number" && isFinite(v) ? v : d);
  const frc = x => x - Math.floor(x), hsh = (k, s) => frc(Math.sin(k * 127.1 + s * 311.7) * 43758.5453);
  const isEN = () => window.PHYS_LANG === "en", TT = s => (typeof window.T === "function" ? window.T(s) : s);
  const LG = x => (Array.isArray(x) ? (isEN() ? x[1] : x[0]) : x == null ? "" : String(x));
  const fx = (x, d) => { let s = (isFinite(x) ? +x : 0).toFixed(d); if (+s === 0) s = s.replace("-", ""); return (isEN() ? s : s.replace(".", ",")).replace(/^-/, "−"); };
  const frac = q => { const N = 1 / Math.max(1e-9, num(q, 2e-5)), p10 = Math.pow(10, Math.floor(Math.log10(N)) - 1); return String(Math.round(N / p10) * p10).replace(/\B(?=(\d{3})+(?!\d))/g, " "); };
  const RNG = seed => { let s = seed >>> 0; return () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296); };
  const val = (S, k, X) => (typeof k === "number" ? k : !k ? 0 : k[0] === "@" ? num(X && X.sh[k.slice(1)], 0) : k.slice(0, 2) === "p." ? num((S.p || {})[k.slice(2)], 0) : num(S[k], 0));
  const CRX = /^(~)?([@\w.]+)(?:-([@\w.]+))?([<>])(-?[\d.]+)$/;
  function cond(c, S, X) { if (!c) return true; const m = CRX.exec(c); if (!m) return false; let v = val(S, m[2], X) - (m[3] ? val(S, m[3], X) : 0); if (m[1]) v = Math.abs(v); return m[4] === ">" ? v > +m[5] : v < +m[5]; }
  function tpl(s, S, X) {
    return LG(s).replace(/\{([^{}]+)\}/g, (_, b) => {
      if (b[0] === "?") { const a = b.slice(1).split("|"); for (let i = 0; i + 1 < a.length; i += 2) if (cond(a[i], S, X)) return a[i + 1]; return a.length % 2 ? a[a.length - 1] : ""; }
      let md = ""; if ("|+%/".indexOf(b[0]) >= 0) { md = b[0]; b = b.slice(1); }
      const q = b.split(":"), d = q[1] != null ? +q[1] : 0; let v = val(S, q[0], X);
      if (md === "|") v = Math.abs(v); if (md === "%") return fx(100 * v, d) + " %"; if (md === "/") return "≈ 1/" + frac(v);
      return (md === "+" && v > 0 ? "+" : "") + fx(v, d);
    });
  }
  let VC = null;
  function vcol(T, v, out) { // Vm → цвят (опорни точки като vcolor в index.html), без заделяне на памет
    if (!VC) VC = ["#7f8fc9", "#c98a84", "#ff6b6b", "#c8102e"].map(h => new T.Color(h));
    const t = clamp((v + 90) / 120, 0, 1);
    if (t < 0.25) out.copy(VC[0]).lerp(VC[1], t / 0.25); else if (t < 0.6) out.copy(VC[1]).lerp(VC[2], (t - 0.25) / 0.35); else out.copy(VC[2]).lerp(VC[3], (t - 0.6) / 0.4);
    return out;
  }
  const gateOf = P => (P > 0 ? clamp(0.4 + 0.22 * (Math.log10(P) + 2), 0.2, 1) : 0);   // отвореност ∝ log P
  const RC = { chem: 0xc2566b, el: 0x1c7ed6, atp: 0xff8787, ax: 0xadb5bd, ghost: 0x868e96 };
  // легенда: само реално ползваното (ключовете се попълват от етапа)
  const LEGR = {
    lipid: () => [css(C.head[0]), ["липиди (мембрана)", "lipids (membrane)"]],
    prot: X => { const c = []; X.chans.forEach(R => { const h = ION[R.ion].css; if (c.indexOf(h) < 0) c.push(h); }); if (X.pumps.length) c.push("#c2566b"); return [c.length ? c : ["#7950f2"], X.pumps.length ? ["канал в цвета на йона си; помпата е розова", "each channel in its ion's colour; the pump is rose"] : ["канал в цвета на йона си", "each channel in its ion's colour"], "box"]; },
    gates: () => [[css(RC.el), css(RC.chem)], ["S4 сензори (m, n); топка h (IFM)", "S4 sensors (m, n); h ball (IFM)"], "box"],
    elec: () => [css(RC.ax), ["микроелектрод (стимул)", "microelectrode (stimulus)"], "box"],
    anion: () => [css(C.clay), ["белтъчни аниони A⁻", "protein anions A⁻"], "box"],
    atp: () => [css(RC.atp), ["ATP", "ATP"]],
    chem: () => [css(RC.chem), ["химична сила (1 nm ≈ 40 mV)", "chemical force (1 nm ≈ 40 mV)"], "box"],
    el: () => [css(RC.el), ["електрична сила и заряди „+“/„−“", "electrical force and “+”/“−” charges"], "box"],
    q: () => [css(RC.el), ["заряди „+“ / „−“", "“+” / “−” charges"], "box"],
    vm: () => ["#7f8fc9", ["V_m: вътрешен лист и игла (−90 синьо-сиво → червено)", "V_m: inner leaflet and needle (−90 blue-grey → red)"]]
  };
  const sw = (c, sh) => (Array.isArray(c) ? c : [c]).map(x => `<i class="${sh || "dot"}" style="background:${x}"></i>`).join("");
  function legRows(X, st) {
    const A = st._A, R = ["lipid", "prot"], ions = Object.keys(X.pool), rows = [];
    if (X.anI) R.push("anion");
    if (X.pumps.some(P => st._show[P.id])) R.push("atp");
    if (A.forces || A.balance) R.push("chem");
    if ((A.forces && A.forces.some(f => f.el)) || A.balance) R.push("el"); else if (A.charges) R.push("q");
    if (A.leaflet || A.vscale) R.push("vm");
    if (X.chans.some(c => c.vc && st._show[c.id] && (c.s4.length || c.ball))) R.push("gates");
    if (A.electrode) R.push("elec");
    R.forEach((k, j) => { const r = LEGR[k](X); rows.push(r); if (j === 1 && ions.length) rows.push([ions.map(n => ION[n].css), [ions.map(n => ION[n].label).join(", ") + "; стрелка = нетен поток", ions.map(n => ION[n].label).join(", ") + "; arrow = net flux"]]); });
    return rows.slice(0, 7);
  }

  // ---- белтъчна повърхност: зърнистост, „контактна сянка“ при липидите, шумов релеф (общо за всички рецепти) ----
  function enrich(T, g, ntex, low) {
    const U = g.userData, ms = U.parts && U.parts.length ? U.parts : U.schema.children;
    ms.forEach(me => { const ge = me.geometry, P = ge.attributes.position, Cc = ge.attributes.color; if (!Cc || ge.userData.rich) return; ge.userData.rich = 1; const uv = new Float32Array(P.count * 2), oy = g.position.y;
      for (let i = 0; i < P.count; i++) { const x = P.getX(i), y = P.getY(i), z = P.getZ(i), ya = Math.abs(y + oy);
        const n = 0.5 + 0.5 * (0.6 * Math.sin(x * 2.3 + y * 1.1) * Math.cos(z * 2.1 - y * 1.7) + 0.4 * Math.sin(x * 5.1 - z * 4.3 + y * 3.7));
        const cs = 1 - 0.46 * Math.exp(-Math.pow((ya - 2.5) / 0.75, 2)), tm = ya < 2.1 ? 1 : 0, k = (0.82 + 0.3 * n) * cs;
        Cc.setXYZ(i, Cc.getX(i) * k * (1 - 0.03 * tm), Cc.getY(i) * k * (1 - 0.09 * tm), Cc.getZ(i) * k * (1 - 0.12 * tm)); uv[i * 2] = x * 0.42 + z * 0.23; uv[i * 2 + 1] = y * 0.42 + z * 0.17; }
      Cc.needsUpdate = true; ge.setAttribute("uv", new T.BufferAttribute(uv, 2));
      const m = me.material; if (!m.bumpMap) { m.bumpMap = ntex; m.bumpScale = low ? 0.045 : 0.06; m.roughnessMap = ntex; m.roughness = 1; m.clearcoat = low ? 0.1 : 0.16; m.clearcoatRoughness = 0.45; m.envMapIntensity = 0.5; if (U.tint) { m.color.copy(U.tint); if (U.schema) { const sm = U.schema.children[0].material; m.emissive = sm.emissive.clone(); m.emissiveIntensity = sm.emissiveIntensity; } } m.needsUpdate = true; } });
  }
  const murl = n => (/\//.test(n) ? n : "m/mol/" + n + ".txt");
  // цвят на белтъка: hex (напр. цветът на йона) → по-светъл множител върху „глината“ (vertexColors ≈0,6), + слабо собствено светене, за да се чете на тъмен фон
  function tintP(T, g, t, glow) {
    const m = g.userData.schema.children[0].material, c = typeof t === "string" || typeof t === "number" ? lin(T, t) : new T.Color(t[0], t[1], t[2]);
    if (typeof t !== "object") { const k = 1.55 / Math.max(0.35, c.r, c.g, c.b); c.multiplyScalar(k); c.lerp(new T.Color(1, 1, 1), 0.18); }
    g.userData.tint = c; m.color.copy(c); m.emissive = (typeof t !== "object" ? lin(T, t) : c.clone()); m.emissiveIntensity = glow == null ? 0.1 : glow;
    g.userData.glow = m.emissiveIntensity; return m;
  }

  // ---- рецепти: всяка връща обект {id, kind, g, x, z, …, upd(X, S, st, dt)} ----
  const recipe = {
    // канал с пора: тяло от PDB (или схема), пора/врата в цвета на йона, йони минават по оста с честота ∝ |J|
    channel(X, o) {
      const T = X.T, real = X.real, fbx = real && o.schem ? { seg: [X.low ? 30 : 40, X.low ? 22 : 28], lump: 0.15 } : {};
      const g = S1K.protein(T, o.pdb && real ? o.pdb.map(murl) : null, { pore: Object.assign({ ion: o.ion }, o.pore || {}), open: 0, fallback: Object.assign({}, o.fallback || {}, fbx), onReady: q => enrich(T, q, X.ntex, X.low) });
      const R = { id: o.id, kind: "channel", o, g, U: g.userData, x: o.pos[0], z: o.pos[1], ion: o.ion, gs: 0, ci: lin(T, ION[o.ion].hex), ch: { x: o.pos[0], z: o.pos[1], ph: hsh(o.pos[0], 3), cap: o.cap ? 1 : 0 }, slots: o.slots || 3 };
      g.position.set(R.x, 0, R.z); X.root.add(g);
      if (o.schem) { R.U.gate.visible = false; R.U.mouth.visible = false; g.children.forEach(c => { if (c.geometry && c.geometry.type === "CircleGeometry") c.visible = false; }); }
      else { const lu = R.U.lumen; lu.material.depthTest = false; lu.renderOrder = 16; lu.scale.x = lu.scale.z = 0.7; }
      R.pm = tintP(T, g, o.color || ION[o.ion].hex); if (real) enrich(T, g, X.ntex, X.low);
      R.upd = (S, st, dt) => {
        const on = !!st._show[R.id], gt = !on ? 0 : typeof o.gate === "string" ? gateOf(val(S, o.gate.replace(/^logP:/, ""), X)) : num(o.gate, 1);
        R.gs += (gt - R.gs) * Math.min(1, dt * 3); g.visible = on; R.U.setGate(R.gs);
        const U = R.U, a = o.schem ? Math.min(1, R.gs * 1.6) : R.gs; U.lumen.material.color.copy(X.gc).lerp(R.ci, a); U.lumen.material.opacity = (o.schem ? 0.1 : 0.02) + (o.schem ? 0.34 : 0.12) * a; if (o.schem) U.plug.visible = false;
      };
      return R;
    },

    // волтаж-зависим канал (Nav, Kv, Cav …): тялото и поток като channel + по избор
    //   s4:"m"|"n" (4 сензора S4 се вдигат ∝ променливата; s4range:[ниско,високо]), inact:"h" (топка IFM на верига: запушва пората ∝ 1−h; inactRange:[отворено,запушено]),
    //   open:"m3h"|"n4" + openMax (пора: графит → цвят на йона, плътност ∝ open/openMax), flux:"INa"|"IK" + fluxK (+ = навън).
    //   Сензорите са в предната дъга (за да се виждат); в белтъка VSD са в 4-те ъгъла — опростено.
    vchannel(X, o) {
      const T = X.T, low = X.low, R = recipe.channel(X, Object.assign({}, o, { gate: 0 })), g = R.g, P = (o.pore || {}), fr = (o.fallback || {}).r || 3;
      R.vc = 1; R.be = 0; R.se = 0;
      const cap = (r, h) => { const pts = [], n = low ? 5 : 8; for (let i = 0; i <= n; i++) { const a = -Math.PI / 2 + i / n * Math.PI / 2; pts.push(new T.Vector2(r * Math.cos(a), -h / 2 + r + r * Math.sin(a))); } for (let i = 0; i <= n; i++) { const a = i / n * Math.PI / 2; pts.push(new T.Vector2(r * Math.cos(a), h / 2 - r + r * Math.sin(a))); } return new T.LatheGeometry(pts, low ? 10 : 16); };
      R.s4 = [];
      if (o.s4) { const rg = cap(0.36, o.s4h || 2.4), rm = mat(T, RC.el, { roughness: 0.42, envMapIntensity: 0.7 }), rs = o.s4r || fr * 0.98, y0 = o.s4y != null ? o.s4y : -1.1;
        rm.emissive = lin(T, RC.el); rm.emissiveIntensity = 0.14;
        for (let k = 0; k < 4; k++) { const a = Math.PI * (0.12 + 0.76 * k / 3), me = new T.Mesh(rg, rm); me.position.set(Math.cos(a) * rs, y0, Math.sin(a) * rs); me.userData.y0 = y0; me.rotation.z = -Math.cos(a) * 0.12; g.add(me); R.s4.push(me); } }
      if (o.inact) { const bm = mat(T, RC.chem, { roughness: 0.55, envMapIntensity: 0.6 }); bm.emissive = lin(T, RC.chem); bm.emissiveIntensity = 0.16;
        R.ball = new T.Mesh(new T.SphereGeometry(o.ballR || 0.62, low ? 14 : 22, low ? 10 : 16), bm); g.add(R.ball);
        const lg = new T.SphereGeometry(0.17, low ? 6 : 10, low ? 5 : 8); R.link = []; for (let k = 0; k < 7; k++) { const me = new T.Mesh(lg, bm); g.add(me); R.link.push(me); }
        const yb = (P.y0 != null ? P.y0 : -2.2); R.bA = [fr * 0.62, yb - 0.2, fr * 0.5]; R.bOut = o.ballOut || [fr * 0.95, yb - 2.4, fr * 0.55]; R.bIn = [0, yb - 0.45, 0]; }
      R.upd = (S, st, dt) => {
        const on = !!st._show[R.id], op = on && o.open ? clamp(val(S, o.open, X) / (o.openMax || 1), 0, 1) : 0, k = Math.min(1, dt * 8); g.visible = on;
        R.gs += (op - R.gs) * k; R.U.setGate(R.gs); R.op = op;
        const U = R.U, a = o.schem ? Math.min(1, R.gs * 1.6) : R.gs; U.lumen.material.color.copy(X.gc).lerp(R.ci, a); U.lumen.material.opacity = (o.schem ? 0.1 : 0.03) + (o.schem ? 0.34 : 0.2) * a; if (o.schem) U.plug.visible = false;
        if (!on) return;
        if (R.s4.length) { const rr = o.s4range || [0, 1], e = clamp((val(S, o.s4, X) - rr[0]) / (rr[1] - rr[0]), 0, 1); R.se += (e - R.se) * k;
          R.s4.forEach((me, j) => { const ej = clamp(R.se * 1.15 - j * 0.05, 0, 1); me.position.y = me.userData.y0 + (o.s4trav || 1.0) * ej; }); }
        if (R.ball) { const ir = o.inactRange || [0.6, 0.1], e = clamp((ir[0] - val(S, o.inact, X)) / (ir[0] - ir[1]), 0, 1), b = R.be += (e - R.be) * Math.min(1, dt * 5), q = sm(b), A = R.bA, O = R.bOut, I = R.bIn;
          const bx = O[0] + (I[0] - O[0]) * q, by = O[1] + (I[1] - O[1]) * q, bz = O[2] + (I[2] - O[2]) * q; R.ball.position.set(bx, by, bz);
          const cx = (A[0] + bx) / 2, cy = Math.min(A[1], by) - 1.0 + 0.6 * q, cz = (A[2] + bz) / 2 + 0.4;
          R.link.forEach((me, j) => { const t = (j + 1) / (R.link.length + 1), u1 = 1 - t; me.position.set(u1 * u1 * A[0] + 2 * u1 * t * cx + t * t * bx, u1 * u1 * A[1] + 2 * u1 * t * cy + t * t * by, u1 * u1 * A[2] + 2 * u1 * t * cz + t * t * bz); }); }
      };
      return R;
    },
    // помпа (NKA и подобни): цикъл с фаза ∝ rate; out:[йон,n] излизат горе, in:[йон,n] влизат долу, 1 ATP/цикъл; при rate = 0 спира и посивява
    pump(X, o) {
      const T = X.T, real = X.real, low = X.low, urls = !real ? null : low && o.pdbLow ? murl(o.pdbLow) : (o.pdb || []).map(murl);
      const g = S1K.protein(T, urls, { sites: [[...(o.atpSite || [-3.3, -6.3, 1.7]), RC.atp, 0.62]], fallback: o.fallback || { r: 3.3, h: 8.4, n: 3 }, onReady: q => enrich(T, q, X.ntex, X.low) });
      const R = { id: o.id, kind: "pump", o, g, U: g.userData, x: o.pos[0], z: o.pos[1], ph: 0, f: 0, on: false, gk: -1, out: o.out || ["na", 3], inn: o.in || ["k", 2] };
      g.position.set(R.x, 0, R.z); X.root.add(g);
      R.pm = tintP(T, g, o.color || "#c2566b"); if (real) enrich(T, g, X.ntex, X.low); R.mats = [R.pm];
      if (!real) { const cy = S1K.protein(T, null, { fallback: { r: 3.0, h: 5.6, n: 3 } }); cy.position.set(-1.2, -6.2, 0); g.add(cy); R.mats.push(cy.userData.schema.children[0].material); }   // цитозолни домейни A/N/P (опростено)
      // ATP: аденин и рибоза сиви, фосфатите #ff8787
      { const a = R.atp = new T.Group(), ma = S1K.mat(T, 0x868e96, { roughness: 0.9 }), mp = S1K.mat(T, RC.atp, { roughness: 0.85 }), sg = new T.SphereGeometry(1, low ? 10 : 16, low ? 8 : 12);
        const add = (x, y, r, m) => { const me = new T.Mesh(sg, m); me.position.set(x, y, 0); me.scale.setScalar(r); a.add(me); return me; };
        add(-0.62, 0.14, 0.3, ma); add(-0.34, 0.42, 0.25, ma); add(-0.06, 0.08, 0.27, ma); add(0.36, 0, 0.23, mp); add(0.74, 0.1, 0.23, mp); R.atpG = add(1.12, 0, 0.23, mp); a.visible = false; X.root.add(a); }
      R.upd = (S, st, dt) => {
        const on = !!st._show[R.id], rate = clamp(val(S, o.rate || "IpN", X), 0, 3); g.visible = on;
        R.ph += dt * 0.26 * rate; const f = R.f = frc(R.ph); R.on = on && rate > 0.02; R.rate = rate;
        const gk = 0.5 + 0.5 * Math.min(1, rate); if (R.gk !== gk) { R.gk = gk; R.mats.forEach(m => m.color.copy(R.U.tint).multiplyScalar(gk)); }
        let s = 0, e = 0, dk = 0; if (f < 0.2) { e = sm(f / 0.18); s = sm(f / 0.05); } else if (f < 0.42) { e = 1; s = 1; dk = 1; } else if (f < 0.58) { e = 1 - sm((f - 0.42) / 0.16); s = 1 - sm((f - 0.5) / 0.08); }
        R.atp.visible = R.on && s > 0.02; R.atp.position.set(R.x - 6.6 + 3.0 * e, -9.0 + 2.6 * e, R.z + 3.8 - 1.7 * e); R.atp.scale.setScalar(1.25 * Math.max(0.01, s)); R.atp.rotation.z = 0.5 + X.t * 0.4 * (1 - e); R.atpG.visible = f < 0.42;   // после си тръгва ADP
        R.U.setSite(0, R.on ? dk : 0);
      };
      // пътища на йоните през трансмембранния домейн (фаза 0..1): out[1] излизат (0,3–0,62), in[1] влизат (0,5–0,94)
      R.ions = (P, k, kind, dirOut) => {
        const f = R.f, Xp = R.x - 0.9, Z = R.z + 1.0, n = dirOut ? R.out[1] : R.inn[1];
        for (let j = 0; j < n; j++) { const p = P[k++]; let s = 1;
          if (dirOut) { const c = j - (n - 1) / 2, ax = Xp - 3.6 + c * 1.2, ay = -3.9 - 0.5 * j, az = R.z + 4.0, sy = -0.7 + j * 0.6, ox = Xp - 2.2 + c * 2.0, oy = 6.2 + 0.5 * (j % 2), oz = R.z + 3.2;
            if (f < 0.3) { const e = sm((f - j * 0.025) / 0.22); p.x = ax + (Xp - ax) * e; p.y = ay + (sy - ay) * e; p.z = az + (Z - az) * e; s = sm(f / 0.05); }
            else if (f < 0.37) { p.x = Xp; p.y = sy; p.z = Z; }
            else if (f < 0.62) { const e = sm((f - 0.37 - j * 0.02) / 0.15), a = (1 - e) * (1 - e), b = 2 * e * (1 - e), d = e * e; p.x = a * Xp + b * Xp + d * ox; p.y = a * sy + b * 4.6 + d * oy; p.z = a * Z + b * Z + d * oz; s = 1 - sm((f - 0.55) / 0.07); }
            else { p.x = ox; p.y = oy; p.z = oz; s = 0; }
          } else { const bx = Xp + (j % 2 ? 0.4 : -2.6) + (j >> 1) * 1.1, by = 6.6 + 0.5 * j, bz = R.z + 3.2, sy = -0.3 + j * 0.7, ix = Xp - 4.4 + j * 1.3, iy = -4.2 - 0.6 * j, iz = R.z + 4.0;
            if (f < 0.5) { p.x = bx; p.y = by; p.z = bz; s = 0; }
            else if (f < 0.76) { const e = sm((f - 0.5 - j * 0.03) / 0.2), a = (1 - e) * (1 - e), b = 2 * e * (1 - e), d = e * e; p.x = a * bx + b * Xp + d * Xp; p.y = a * by + b * 4.6 + d * sy; p.z = a * bz + b * Z + d * Z; s = sm((f - 0.5) / 0.05); }
            else if (f < 0.81) { p.x = Xp; p.y = sy; p.z = Z; }
            else { const e = sm((f - 0.81 - j * 0.02) / 0.13); p.x = Xp + (ix - Xp) * e; p.y = sy + (iy - sy) * e; p.z = Z + (iz - Z) * e; s = 1 - sm((f - 0.94) / 0.06); } }
          p.s = R.on ? s : 0; }
        return k;
      };
      return R;
    }
  };

  // ---- частици: бани (∝ концентрацията, топлинно трептене) и преминаване през пора ----
  function bulk(P, k, hm, sArr, n, t, amp, dt, seed, exX) {
    const N = sArr.length, r = Math.min(1, dt * 3.5);
    for (let j = 0; j < N; j++) {
      const s = (sArr[j] += ((j < n && !(hm[j * 3] < exX) ? 1 : 0) - sArr[j]) * r), p = P[k++], f = 0.9 + 0.13 * ((j * 7 + seed) % 9), q = j * 1.713 + seed;
      p.x = hm[j * 3] + amp * (Math.sin(t * f + q) + 0.5 * Math.sin(t * f * 2.3 + q * 2.1)); p.y = hm[j * 3 + 1] + amp * 0.8 * (Math.cos(t * f * 1.2 + q * 1.3) + 0.5 * Math.sin(t * f * 2.7 + q));
      p.z = hm[j * 3 + 2] + amp * (Math.sin(t * f * 0.8 + q * 0.7) + 0.5 * Math.cos(t * f * 1.9 + q * 1.9)); p.s = s < 0.02 ? 0 : s;
    }
    return k;
  }
  function transit(P, k, ch, J, open, dt, slots) { // честота ∝ |J|, посока по знака (+ = навън); |J| < 0,05 → поравно в двете посоки
    const both = Math.abs(J) < 0.05, rate = both ? 0.13 : clamp(Math.abs(J) * 0.11, 0.03, 1.1); ch.ph += dt * rate * (open > 0.15 ? 1 : 0);
    for (let j = 0; j < slots; j++) {
      const q = ch.ph + j / slots, c = Math.floor(q), u = q - c, dir = both ? ((j + c) % 2 ? 1 : -1) : (J > 0 ? 1 : -1), p = P[k++];
      const a0 = hsh(c * 3 + j, 1.3) * 6.283, a1 = hsh(c * 5 + j, 2.9) * 6.283, r0 = 1.6 + 1.6 * hsh(c, j + 7.1), r1 = 2.6 + 1.8 * hsh(c + 2, j + 3.3);
      const x0 = ch.x + r0 * Math.cos(a0), y0 = -dir * (4.6 + 1.2 * hsh(c, j)), z0 = ch.z + 0.6 * r0 * Math.sin(a0), x3 = ch.x + r1 * Math.cos(a1), y3 = dir * (5.4 + 1.6 * hsh(c + 1, j)), z3 = ch.z + 1.6 + 0.5 * r1 * Math.abs(Math.sin(a1)), yi = -dir * 2.8, yo = dir * 2.5;
      if (u < 0.3) { const e = sm(u / 0.3); p.x = x0 + (ch.x - x0) * e; p.y = y0 + (yi - y0) * e; p.z = z0 + (ch.z - z0) * e; }
      else if (u < 0.68) { const e = (u - 0.3) / 0.38; p.x = ch.x; p.y = yi + (yo - yi) * e; p.z = ch.z; }
      else { const e = sm((u - 0.68) / 0.32), sd = ch.cap && dir > 0 ? ((j + c) % 2 ? 1 : -1) : 0, cx = ch.x + (sd ? 0 : (x3 - ch.x) * 0.2), cy = yo + dir * (sd ? 0.5 : 1.4), cz = ch.z + (sd ? sd * 3.0 : 0.5), ze = sd ? ch.z + sd * Math.abs(z3 - ch.z) : z3, a = (1 - e) * (1 - e), b = 2 * e * (1 - e), d = e * e;
        p.x = a * ch.x + b * cx + d * x3; p.y = a * yo + b * cy + d * y3; p.z = a * ch.z + b * cz + d * ze; }   // при „шапка“ над пората (K2P) излиза странично
      p.s = sm(Math.min(u / 0.08, (1 - u) / 0.1, 1)) * (open > 0.15 ? 1 : 0);
    }
    return k;
  }

  // ---- котви (механизми за запомняне) ----
  const MVN = 0.024;   // сили: 100 mV = 2,4 nm
  function forces(T, root) { // „везна на силите“: химична (#c2566b) и електрична (#1c7ed6) стрелка върху йона в пората
    const mk = hex => { const a = arrow(T, hex, { w: 0.075, head: 0.46 }); a.setOpacity(0.78); a.visible = false; root.add(a); return a; };
    return { c: mk(RC.chem), e: mk(RC.el) };
  }
  function balance(T, root, low) { // везна: наклон ∝ химична + електрична (= Vm − E), тежести ∝ |mV|
    const g = new T.Group(), mg = mat(T, RC.ax, { roughness: 0.75 }); g.scale.setScalar(0.8);
    const ful = new T.Mesh(new T.ConeGeometry(0.42, 1.7, low ? 10 : 18), mg); ful.position.y = 0.85; g.add(ful);
    const beam = new T.Group(); beam.position.y = 1.72; g.add(beam); beam.add(new T.Mesh(new T.BoxGeometry(3.7, 0.11, 0.42), mg));
    const bg = new T.BoxGeometry(0.8, 1, 0.5); bg.translate(0, 0.5, 0);
    const wC = new T.Mesh(bg, wet(T, RC.chem, { rep: 1.2, roughness: 0.85, clearcoat: 0.05, bumpScale: 0.03 })); wC.position.set(-1.35, 0.055, 0);
    const wE = new T.Mesh(bg, wet(T, RC.el, { rep: 1.2, roughness: 0.85, clearcoat: 0.05, bumpScale: 0.03 })); wE.position.set(1.35, 0.055, 0); beam.add(wC, wE);
    g.visible = false; root.add(g); return { g, beam, wC, wE, tilt: 0, glow: 0 };
  }
  function battery(T, root, D, low) { // „батерии в паралел“: скала на Vm, резки E_X, батерии с дължина ∝ w_X, игла Vm, „призрак“ (напр. GHK)
    const g = new T.Group(); g.visible = false; root.add(g);
    const r = D.range || [-130, 80], x0 = -17, x1 = 17, sx = v => x0 + (clamp(v, r[0], r[1]) - r[0]) / (r[1] - r[0]) * (x1 - x0);
    const bm = c => new T.MeshBasicMaterial({ color: lin(T, c), toneMapped: false, transparent: true, opacity: 0.92 }), am = bm(RC.ax);
    g.add(new T.Mesh(new T.BoxGeometry(x1 - x0 + 0.6, 0.07, 0.07), am)); const tkL = [];
    [-100, -50, 0, 50].forEach(v => { const tk = new T.Mesh(new T.BoxGeometry(0.05, 0.42, 0.05), am); tk.position.set(sx(v), -0.2, 0); g.add(tk); const tx = text(T, (v > 0 ? "+" : v < 0 ? "−" : "") + Math.abs(v) + (v === 50 ? " mV" : ""), { size: 0.8, color: "#ced4da" }); tx.position.set(sx(v) + (v === 50 ? 0.6 : 0), -0.95, 0); g.add(tx); tkL.push(tx); });
    const tg = new T.BoxGeometry(0.22, 1.7, 0.22); tg.translate(0, 0.55, 0); const cg = new T.CylinderGeometry(0.5, 0.5, 1, low ? 14 : 24); cg.rotateZ(Math.PI / 2);
    const ng = new T.CylinderGeometry(0.26, 0.26, 0.3, low ? 10 : 16); ng.rotateZ(Math.PI / 2); const sg = new T.BoxGeometry(0.05, 1, 0.05); sg.translate(0, 0.5, 0);
    const E = {}; Object.keys(D.E || {}).forEach(k => {
      const c = ION[k].hex, row = (D.rows || {})[k] || 4, tick = new T.Mesh(tg, bm(c)); g.add(tick);
      const bat = new T.Group(); bat.position.y = row; bat.visible = false; g.add(bat);
      const m = mat(T, c, { roughness: 0.95, envMapIntensity: 0.08 }), body = new T.Mesh(cg, m), nub = new T.Mesh(ng, mat(T, 0xadb5bd, { roughness: 0.9, envMapIntensity: 0.1 })), band = new T.Mesh(cg, mat(T, C.graphite, { roughness: 0.7 }));
      band.scale.set(0.16, 1.03, 1.03); m.color.multiplyScalar(0.72); bat.add(body, nub, band);
      const stem = new T.Mesh(sg, am); stem.position.y = 1.4; stem.scale.y = row - 1.9; stem.visible = false; g.add(stem); E[k] = { tick, bat, body, nub, band, stem, row };
    });
    const nd = new T.Group(); g.add(nd); const cone = new T.Mesh(new T.ConeGeometry(0.36, 0.9, low ? 12 : 20), new T.MeshBasicMaterial({ color: 0xffffff, toneMapped: false })); cone.rotation.x = Math.PI; cone.position.y = 0.55; nd.add(cone);
    const st = new T.Mesh(new T.BoxGeometry(0.09, 0.75, 0.09), cone.material); st.position.y = 1.3; nd.add(st);
    const gh = new T.Mesh(new T.ConeGeometry(0.26, 0.65, low ? 10 : 16), bm(RC.ghost)); gh.rotation.x = Math.PI; gh.position.y = 0.42; gh.visible = false; g.add(gh);
    const pa = arrow(T, RC.el, { w: 0.07, head: 0.46 }); pa.setOpacity(0.78); pa.visible = false; root.add(pa);
    return { g, sx, E, need: nd, needM: cone.material, ghost: gh, tkL, pa, k: 1, ox: 0, oy: D.y || -11.3, z: D.z || 5.2, nv: -90, nums: null };
  }
  function counter(T, root, low) { // „3 : 2 : 1“: пръстен от 3 оранжеви, 2 виолетови и 1 ATP; светва това, което помпата пренася в момента
    const n = 6, im = new T.InstancedMesh(new T.SphereGeometry(0.34, low ? 10 : 16, low ? 8 : 12), mat(T, 0xffffff, { roughness: 0.8, envMapIntensity: 0.2 }), n);
    const base = [ION.na.hex, ION.na.hex, ION.na.hex, ION.k.hex, ION.k.hex, RC.atp].map(h => lin(T, h)), ring = new T.Mesh(new T.TorusGeometry(1.25, 0.05, 6, low ? 32 : 48), new T.MeshBasicMaterial({ color: lin(T, RC.ax), transparent: true, opacity: 0.5, toneMapped: false }));
    const g = new T.Group(); g.add(ring, im); g.visible = false; root.add(g); im.frustumCulled = false;
    return { g, im, base, n };
  }

  // ======================= S1.scene =======================
  function scene(wrap, getState, SC, opts) {
    opts = opts || {}; const id = opts.id || SC.id || "s1";
    const H = { get: typeof getState === "function" ? getState : null, dead: false, ctx: null };
    if (!wrap || !wrap.parentNode || typeof stageViewer !== "function") return () => {};
    const par = wrap.parentNode, next = wrap.nextSibling, wid = wrap.id || "w3" + id, hpx = parseInt(wrap.style.height, 10) || 460, nar = (par.clientWidth || window.innerWidth) < 520;
    wrap.remove();
    const CL = (window.__cleanups = window.__cleanups || []), n0 = CL.length;
    let sv = null; try { sv = stageViewer(par, sceneCfg(H, SC, opts, wid, hpx, nar), next); } catch (e) { console.error(e); }
    const stop3 = CL.length > n0 ? CL[n0] : null;   // stop на mk3DView (rAF + WebGL)
    return () => { if (H.dead) return; H.dead = true; sceneDispose(H.ctx); try { if (stop3) stop3(); } catch (e) { /* */ } if (window.__stg) delete window.__stg[wid]; if (sv && sv.card && sv.card.parentNode) sv.card.remove(); };
  }
  function regText(tx) { // текстовете на етапите → __EN (stageViewer превежда през T())
    const EN = window.__EN = window.__EN || {}, P = (a, b) => { if (a && b) EN[a] = b; };
    return (tx.stages || []).map((a, i) => { P(a[0], a[1]); P(a[2], a[3]); P(a[5], a[6]); EN["#. " + a[0]] = "#. " + a[1];
      [a[4], String(i + 1)].forEach(n => { EN[n + ". " + a[0]] = n + ". " + a[1]; EN[n + ". " + a[2]] = n + ". " + a[3]; EN["<span>" + n + "</span>" + a[2]] = "<span>" + n + "</span>" + a[3]; });
      return { t: a[0], short: a[2], badge: a[4], d: a[5] }; });
  }
  function focOf(SC, st) {
    if (Array.isArray(st.foc)) return st.foc.slice();
    if (st.cam && st.cam.target) { const c = st.cam; return [c.target[0], c.target[1], c.target[2], c.r || 24, c.th || 0, c.phi || 1.4]; }
    const o = (SC.objects || []).find(q => q.id === st.foc); return o ? [o.pos[0], 1.2, 0, 20, -0.3, 1.3] : [0, 0, 0, (SC.membrane || {}).w || 40, 0.15, 1.4];
  }
  function sceneCfg(H, SC, opts, wid, h, nar) {
    const tx = opts.text || {}, stg = regText(tx), EN = window.__EN;
    [tx.title, tx.intro, tx.introS].forEach(p => { if (Array.isArray(p)) EN[p[0]] = p[1]; });
    SC.stages.forEach(st => { // предварително: видимост и котви по тип
      st._show = {}; (st.show || []).forEach(k => (st._show[k] = 1)); st._A = {};
      (st.anchors || []).forEach(a0 => { const a = typeof a0 === "string" ? { a: a0 } : a0, D = Object.assign({}, (SC.anchors || {})[a.a] || {}, a); (st._A[a.a] = st._A[a.a] || []).push(D); });
    });
    const real = !(typeof MK !== "undefined" && MK.real === false), foc = SC.stages.map(st => { const f = focOf(SC, st); if (nar) f[3] *= st.nar || 1.2; return f; });
    const legI = SC.stages.map(() => null);
    return {
      id: wid, title: LGs(tx.title), intro: LGs(real ? tx.intro : tx.introS || tx.intro), h: h || 460, dur: opts.dur || 8,
      cam: (f => ({ r: f[3], th: f[4], phi: f[5], target: [f[0], f[1], f[2]], min: 6, max: 140, fov: 38 }))(foc[0]),
      foc, legend: [], stages: stg,
      build(G, T, ctx) { sceneBuild(G, T, ctx, H, SC, opts); },
      update(ctx, i, u, dt) { if (ctx.dead || H.dead) return; try { sceneUpd(ctx, i, u, dt); } catch (e) { if (!ctx.errLogged) { ctx.errLogged = 1; console.error("S1.scene update:", e); } } },
      labels(ctx) { return ctx.dead || !ctx.labOut ? [] : ctx.labOut; },
      stats(ctx, i) { try { if (ctx.dead || !ctx.S) return []; return (SC.stages[i].stats || []).map(r => [LG(r[0]), tpl(r[1], ctx.S, ctx)]); } catch (e) { return []; } },
      _legI: legI
    };
  }
  const LGs = x => (Array.isArray(x) ? x[0] : x || "");   // в cfg се подава българският текст; stageViewer го превежда през __EN
  function sceneBuild(G, T, X, H, SC, opts) {
    H.ctx = X; Object.assign(X, { G, T, SC, H, opts, low: LOW(), real: !(typeof MK !== "undefined" && MK.real === false), t: 0, fr: 0, si: -1, sh: { el: 0, need: -90, elS: 0, chS: 0 }, lk: [] });
    X.get = () => { try { const s = H.get ? H.get() : null; if (s) return s; } catch (e) { /* MOCK */ } return opts.mock ? opts.mock() : {}; };
    (window.__cleanups = window.__cleanups || []).push(() => sceneDispose(X));
    const low = X.low, root = X.root = new T.Group(); G.scene.add(root);
    if (low && G.ren && G.ren.setPixelRatio) { const ph = Math.min(screen.width, screen.height) < 600; G.ren.setPixelRatio(Math.min(window.devicePixelRatio || 1, ph ? 1.25 : 1.5)); }
    env(G, { dim: 0.72, exposure: 0.98 });
    { const rim = new T.DirectionalLight(0xcdd6ff, 0.6); rim.position.set(-7, 7, -12); const key = new T.DirectionalLight(0xfff1e6, 0.32); key.position.set(-9, 11, 14); root.add(rim, key); }   // контражур + мека ключова светлина
    G.cam.near = 0.5; G.cam.far = 400; G.cam.updateProjectionMatrix();
    const V = (x, y, z) => new T.Vector3(x, y, z), M = SC.membrane || {}, MW = X.MW = M.w || 40, MD = M.d || 6.4, ZF = X.ZF = MD / 2, ZI = X.ZI = M.zi || 4.6;
    Object.assign(X, { _a: V(0, 0, 0), _b: V(0, 0, 0), _s: V(1, 1, 1), _m: new T.Matrix4(), _q: new T.Quaternion(), _q2: new T.Quaternion(), _qz: new T.Quaternion().setFromAxisAngle(V(0, 0, 1), Math.PI / 2), _col: new T.Color(), _cz: V(0, 0, 1), gc: lin(T, C.graphite) });
    // мембрана; индекси на вътрешния лист (Vm → оттенък)
    const mem = X.mem = membrane(T, { w: MW, d: MD, sp: low ? 0.95 : 0.86 }); root.add(mem);
    { const hm = mem.userData.heads, ic = hm.instanceColor, idx = [], m = X._m; for (let i = 0; i < hm.count; i++) { hm.getMatrixAt(i, m); if (m.elements[13] < 0) idx.push(i); }
      X.inner = { hm, idx: Uint16Array.from(idx), base: ic ? Float32Array.from(ic.array) : null, v: 1e9, a: -1 }; }
    X.ntex = (() => { const w = wet(T, 0xffffff, { rep: 1 }), t = w.bumpMap; w.dispose(); return t; })();
    // белтъци по рецепти
    X.obj = {}; X.chans = []; X.pumps = [];
    (SC.objects || []).forEach(o => { const f = recipe[o.kind]; if (!f) return; const R = f(X, o); X.obj[o.id] = R; (R.kind === "pump" ? X.pumps : X.chans).push(R); });
    // белтъчни аниони A⁻ (не минават през мембраната)
    const AN = X.AN = SC.anions || [];
    if (AN.length) { const ge = new T.SphereGeometry(1, low ? 16 : 28, low ? 12 : 20), p = ge.attributes.position;
      for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i), k = 1 + 0.16 * Math.sin(x * 3.1 + y * 1.7) * Math.cos(z * 2.9 - x * 1.3) + 0.1 * Math.sin(y * 5.3 + z * 4.1) + 0.07 * Math.cos(x * 7.7 - y * 6.1 + z * 3.3); p.setXYZ(i, x * k, y * k, z * k); }
      ge.computeVertexNormals(); const im = X.anI = new T.InstancedMesh(ge, wet(T, C.clay, { rep: 1.6, roughness: 0.8, bumpScale: 0.05, clearcoat: low ? 0.05 : 0.14, envMapIntensity: 0.4 }), AN.length); im.frustumCulled = false; root.add(im); }
    // йони: бани с места без застъпване (белтъци, A⁻, другите йони) + места за каналите и помпите
    const I = SC.ions || {}, taken = AN.map(a => [a[0], a[1], a[2], a[3] + 0.5]);
    const PROT = (SC.objects || []).filter(o => o.clear).map(o => [o.pos[0], o.clear[0], o.clear[1], o.clear[2]]);
    const homes = (n, side, seed) => { const R = RNG(seed), out = new Float32Array(n * 3);
      for (let i = 0; i < n; i++) { let x = 0, y = 0, z = 0;
        for (let tr = 0; tr < 60; tr++) { x = -MW / 2 + 0.8 + R() * (MW - 1.6); y = side * (3.7 + R() * 5.2); z = -ZI + R() * 2 * ZI; const md = tr < 40 ? 1.5 : 1.1;
          if (PROT.some(q => Math.abs(x - q[0]) < q[1] && (side > 0 ? y < q[2] : y > q[3]))) continue; if (taken.some(q => Math.hypot(x - q[0], y - q[1], z - q[2]) < (q[3] || md))) continue; break; }
        out[i * 3] = x; out[i * 3 + 1] = y; out[i * 3 + 2] = z; taken.push([x, y, z, 0]); }
      return out; };
    X.baths = []; X.pool = {}; X.pts = {}; let seed = 11;
    Object.keys(I).filter(k => ION[k]).forEach(k => { const D = I[k], mx = D.max || [30, 10];
      X.baths.push({ ion: k, side: 1, e: D.out, max: mx[0], hm: homes(mx[0], 1, seed), bs: new Float32Array(mx[0]), cl: null }); seed += 12;
      X.baths.push({ ion: k, side: -1, e: D.in, max: mx[1], hm: homes(mx[1], -1, seed), bs: new Float32Array(mx[1]), cl: D.inClamp || null }); seed += 12; });
    const cap = {}; X.baths.forEach(b => (cap[b.ion] = (cap[b.ion] || 0) + b.max)); X.chans.forEach(R => (cap[R.ion] = (cap[R.ion] || 0) + R.slots)); X.pumps.forEach(R => { cap[R.out[0]] = (cap[R.out[0]] || 0) + R.out[1]; cap[R.inn[0]] = (cap[R.inn[0]] || 0) + R.inn[1]; });
    Object.keys(cap).forEach(k => { const im = ions(T, k, cap[k], { scale: 0.84 }); im.material.color.multiplyScalar(0.66); root.add(im); X.pool[k] = im; X.pts[k] = []; for (let i = 0; i < cap[k]; i++) X.pts[k].push({ x: 0, y: 0, z: 0, s: 0 }); });
    // котви (строят се само ако ги ползва някой етап)
    const used = {}; SC.stages.forEach(st => Object.keys(st._A).forEach(k => (used[k] = 1)));
    X.feat = {}; X.fP = [{ x: 0, y: 0, z: 0, s: 1 }]; X.F = {};
    SC.stages.forEach(st => (st._A.forces || []).forEach(D => { const R = X.obj[D.obj]; if (!R || X.F[D.obj]) return; X.F[D.obj] = forces(T, root);
      if (!X.feat[R.ion]) { const im = ions(T, R.ion, 1, { scale: 0.9 }); im.material.color.multiplyScalar(0.7); im.material.depthTest = false; im.material.transparent = true; im.renderOrder = 17; im.visible = false; root.add(im); X.feat[R.ion] = im; } }));
    if (used.flux) { X.jA = arrow(T, ION.k.hex, { w: 0.065, head: 0.46 }); X.jA.setOpacity(0.78); X.jA.visible = false; root.add(X.jA); }
    if (used.balance) X.bal = balance(T, root, low);
    if (used.vscale) X.vs = battery(T, root, Object.assign({ z: ZI + 0.6 }, (SC.anchors || {}).vscale || {}), low);
    if (used.pump321) X.ctr = counter(T, root, low);
    if (used.conc) { const g = X.cb = new T.Group(); root.add(g); const bg = new T.BoxGeometry(0.6, 1, 0.6); bg.translate(0, 0.5, 0); X.cbar = {};
      (((SC.anchors || {}).conc || {}).bars || []).forEach((b, j) => [[b[1], 1, "O"], [b[2], -1, "I"]].forEach(([e, side, sfx]) => {
        const me = new T.Mesh(bg, mat(T, ION[b[0]].hex, { roughness: 1, envMapIntensity: 0.05 })); me.material.color.multiplyScalar(0.66); me.position.set(-MW / 2 - 1.3 - 1.2 * j, side * 2.45, ZF - 0.9); me.userData = { side, e, h: 1 }; g.add(me); X.cbar[b[0] + sfx] = me; }));
      const base = new T.Mesh(new T.BoxGeometry(2.6, 0.08, 1.1), mat(T, RC.ax, { roughness: 0.8 })); base.position.set(-MW / 2 - 1.9, 2.45, ZF - 0.9); const b2 = base.clone(); b2.position.y = -2.45; g.add(base, b2); }
    // заряди: два реда до канала (∝ Q), „−“ на всеки A⁻, един „+“ на цикъл през помпата
    { const DQ = (SC.anchors || {}).charges || {}, NQ = X.NQ = DQ.max || 30, NE = X.NE = used.electrode ? (((SC.anchors || {}).electrode || {}).n || 12) : 0, NCH = X.NCH = 2 * NQ + AN.length + X.pumps.length + NE;
      const chips = X.chips = new T.InstancedMesh(new T.CircleGeometry(0.3, low ? 14 : 22), new T.MeshBasicMaterial({ color: 0x0d0f13, toneMapped: false, transparent: true, opacity: 0.32, depthWrite: false }), NCH);
      const bars = X.bars = new T.InstancedMesh(new T.BoxGeometry(0.4, 0.105, 0.02), new T.MeshBasicMaterial({ color: lin(T, 0x3d8fe0), toneMapped: false }), NCH * 2);
      chips.frustumCulled = bars.frustumCulled = false; chips.renderOrder = 10; bars.renderOrder = 11; root.add(chips, bars);
      const P = X.chP = new Float32Array(NCH * 3), xc = X.obj[DQ.obj] ? X.obj[DQ.obj].x : 0, holes = (SC.objects || []).map(o => [o.pos[0], (o.fallback || {}).r || 2.6]), XS = []; X.chS = new Float32Array(NCH);
      for (let j = 0; XS.length < NQ && j < 200; j++) { const x = xc + (j % 2 ? -1 : 1) * (3.5 + (j >> 1) * 0.9); if (Math.abs(x) > MW / 2 - 0.6 || holes.some(h => Math.abs(x - h[0]) < h[1] + 0.8)) continue; XS.push(x); }
      for (let s = 0; s < 2 * NQ; s++) { P[s * 3] = XS[s % NQ] != null ? XS[s % NQ] : 0; P[s * 3 + 1] = (s < NQ ? 1 : -1) * 2.9; P[s * 3 + 2] = ZF + 0.3; } }
    // котва „микроелектрод“: стъклена пипета в цитозола; от върха излизат „+“ заряди ∝ Iext
    if (used.electrode) { const D = (SC.anchors || {}).electrode || {}, tip = D.tip || [0, -4.4, 2], dir = new T.Vector3(...(D.dir || [0.35, -1, 0.5])).normalize(), L = D.len || 9, e = X.el = { g: new T.Group(), tip, D };
      const gm = new T.MeshStandardMaterial({ color: lin(T, RC.ax), transparent: true, opacity: 0.38, roughness: 0.15, metalness: 0, depthWrite: false, side: T.DoubleSide }), cg = new T.CylinderGeometry(0.06, 0.62, L, low ? 12 : 20, 1, true); cg.translate(0, L / 2, 0);
      const wm = mat(T, 0x868e96, { roughness: 0.4, metalness: 0.6 }), wg = new T.CylinderGeometry(0.035, 0.12, L * 0.92, 6); wg.translate(0, L * 0.92 / 2 + L * 0.06, 0);
      const pip = new T.Mesh(cg, gm), wire = new T.Mesh(wg, wm); pip.renderOrder = 3; e.g.add(pip, wire); e.g.position.set(tip[0], tip[1], tip[2]); e.g.quaternion.setFromUnitVectors(new T.Vector3(0, 1, 0), dir); e.g.visible = false; root.add(e.g); }
    // котви „trace“ (мини-графика: y + до 2 криви, курсор при t) и „lamps“ (лампи на вратите): 2D панел горе вдясно
    if (used.trace || used.lamps) { const w = G.cv.parentNode, cv = document.createElement("canvas"), D = (SC.anchors || {}).trace || {}, nar = G.cv.clientWidth < 520, cw = nar ? 150 : 196, chh = (used.trace ? (nar ? 74 : 96) : 0) + (used.lamps ? 26 : 0), dpr = Math.min(2, window.devicePixelRatio || 1);
      cv.width = cw * dpr; cv.height = chh * dpr; cv.style.cssText = `position:absolute;right:10px;top:54px;z-index:2;pointer-events:none;width:${cw}px;height:${chh}px;background:color-mix(in srgb,var(--panel) 88%,transparent);border:1px solid var(--line);border-radius:10px`;
      w.appendChild(cv); const cs = getComputedStyle(w); X.tp = { cv, g: cv.getContext("2d"), w: cw, h: chh, dpr, D, ink: cs.getPropertyValue("--ink").trim() || "#1d1d1f", mut: cs.getPropertyValue("--muted").trim() || "#5e5e63", hasT: !!used.trace }; }
    // запис на историята (за replay на прозорците tw и за мини-графиката); само чете getState()
    if (SC.replay) { const K = ["t", ...(SC.replay.keys || [])], HN = SC.replay.n || 1400, mk = () => ({ n: 0, t: new Float32Array(HN), v: new Float32Array(HN * K.length) }); X.rp = { K, HN, rec: mk(), play: mk(), last: -1e9, dtm: SC.replay.dt || 0.03 }; X.Sr = {}; }
    // мащабни ленти, водещи линии, HUD
    X.sc5 = scale(T, 5, "5 nm", { size: 0.9 }); X.sc2 = scale(T, 2, "2 nm", { size: 0.5, th: 0.05 }); root.add(X.sc5, X.sc2);
    if (G.cv.clientWidth < 520) { ((X.vs && X.vs.tkL) || []).forEach(t => { t.scale.multiplyScalar(2.1); t.position.y -= 0.6; }); [X.sc5, X.sc2].forEach(g => { const l = g.userData.label; if (l) { l.scale.multiplyScalar(2.1); l.position.y *= 1.9; } }); }
    X.lead = leaders(T, 8); root.add(X.lead.obj); X.LP = []; for (let k = 0; k < 8; k++) X.LP.push(["", V(0, 0, 0), V(0, 0, 0)]); X.LA = [];
    { const w = G.cv.parentNode, d = document.createElement("div");
      d.style.cssText = "position:absolute;left:10px;bottom:10px;z-index:2;pointer-events:none;font-size:12.5px;font-weight:600;background:color-mix(in srgb,var(--panel) 88%,transparent);border:1px solid var(--line);border-radius:10px;padding:6px 9px;max-width:min(340px,66%);font-variant-numeric:tabular-nums";
      d.innerHTML = `<div data-k="t"></div><div data-k="s" style="font-weight:500;color:var(--muted);margin-top:2px"></div>`; w.appendChild(d); X.hud = { d, t: d.querySelector("[data-k=t]"), s: d.querySelector("[data-k=s]"), key: "" }; }
    if (typeof MK !== "undefined") { try { MK.usedView = typeof curView !== "undefined" ? curView : location.hash; } catch (e) { /* */ } }
  }
  function chip(X, i, x, y, z, s, plus, nd) { // чип със знак, обърнат към камерата
    const m = X._m, a = X._a, sc = X._s; a.set(x, y, z); if (nd) sc.set(0, 0, 0); else sc.set(s, s, s); m.compose(a, X._q, sc); X.chips.setMatrixAt(i, m);
    a.addScaledVector(X._cz, 0.03); sc.set(s, s, s); m.compose(a, X._q, sc); X.bars.setMatrixAt(i * 2, m); if (!plus) sc.set(0, 0, 0); m.compose(a, X._q2, sc); X.bars.setMatrixAt(i * 2 + 1, m);
  }
  function vArrow(X, a, x, y, z, mv, on, sep) { // вертикална стрелка: дължина ∝ |mV|, посока по знака (+ = навън, горе)
    if (!on || Math.abs(mv) < 1.5) { a.visible = false; return; }
    const d = mv > 0 ? 1 : -1, len = Math.abs(mv) * MVN; X._a.set(x, y + d * sep, z); X._b.set(x, y + d * (sep + len), z); a.set(X._a, X._b); a.visible = true; a.fit(X.G.cam, X.vh, 4.5);
  }
  function sceneUpd(X, i, u, dt) {
    const SC = X.SC, st = SC.stages[i] || SC.stages[0], S = X.S = replay(X, i, st, X.get() || {}, dt), p = S.p || {}, T = X.T, G = X.G, A = st._A, sh = X.sh; dt = clamp(dt, 0, 0.05); X.t += dt; X.fr++; const t = X.t;
    X.vh = G.cv.clientHeight || 460;
    if (i !== X.si) { X.si = i; X.lk.length = 0; const lg = G.cv.closest(".stage-card"), el = lg && lg.querySelector(".legend"); if (el) el.innerHTML = legRows(X, st).map(([c, l, s]) => `<span>${sw(c, s)}${LG(l)}</span>`).join(""); }
    const Vm = num(S.Vm, -90), r4 = Math.min(1, dt * 3);
    // „разказ“: зарядът и електричната сила растат до стойността от модела (st.el = [от, до] по хода на етапа)
    const eR = st.el || [1, 1], elT = eR[0] + (eR[1] - eR[0]) * sm(u / 0.7); sh.el += (elT - sh.el) * Math.min(1, dt * 6); const el = sh.el;
    X.chans.forEach(R => R.upd(S, st, dt)); X.pumps.forEach(R => R.upd(S, st, dt));
    [...X.chans, ...X.pumps].forEach(R => { const tg = st.act === R.id ? 0.16 : 0; R.pm.emissiveIntensity += (tg - R.pm.emissiveIntensity) * r4; });
    X._q.copy(G.cam.quaternion); X._q2.copy(X._q).multiply(X._qz); X._cz.set(0, 0, 1).applyQuaternion(X._q);
    // йони: бани ∝ концентрацията (в близък план наполовина, съотношенията се запазват), преминаване, помпи
    const I = SC.ions || {}, amp = 0.36 * (num(val(S, I.temp || "p.T", X), 37) + 273.15) / 310.15, fI = (st.dens != null ? st.dens : 1) * (I.perMM || 0.3), exX = st.clearX != null ? st.clearX : -1e9, kk = {};
    Object.keys(X.pts).forEach(k => (kk[k] = 0));
    X.baths.forEach((b, j) => { let c = val(S, b.e, X); if (b.cl) c = clamp(c, b.cl[0], b.cl[1]); kk[b.ion] = bulk(X.pts[b.ion], kk[b.ion], b.hm, b.bs, clamp(Math.round(c * fI), 1, b.max), t, amp, dt, j + 1, b.side > 0 ? exX : -1e9); });
    X.chans.forEach(R => { kk[R.ion] = transit(X.pts[R.ion], kk[R.ion], R.ch, val(S, R.o.flux, X) * (R.o.fluxK || 1), R.gs, dt, R.slots); });
    X.pumps.forEach(R => { kk[R.out[0]] = R.ions(X.pts[R.out[0]], kk[R.out[0]], R.out[0], true); kk[R.inn[0]] = R.ions(X.pts[R.inn[0]], kk[R.inn[0]], R.inn[0], false); });
    Object.keys(X.pool).forEach(k => X.pool[k].put(X.pts[k]));
    if (X.anI) { const im = X.anI, m = X._m, a = X._a, sc = X._s;
      for (let j = 0; j < X.AN.length; j++) { const Q = X.AN[j]; a.set(Q[0] + 0.12 * Math.sin(t * 0.5 + j), Q[1] + 0.1 * Math.cos(t * 0.43 + j * 2), Q[2]); sc.set(Q[3] * 1.1, Q[3] * 0.9, Q[3]); m.makeRotationY(j * 1.9 + 0.08 * Math.sin(t * 0.3 + j)); m.scale(sc); m.setPosition(a); im.setMatrixAt(j, m); }
      im.instanceMatrix.needsUpdate = true; }
    // заряди: брой ∝ Q × „разказа“; при Vm > 0 знаците си разменят страните
    { const DQ = A.charges ? A.charges[0] : null, NQ = X.NQ, n = DQ ? clamp(Math.round(Math.max(0, DQ.abs ? Math.abs(val(S, DQ.q || "Q", X)) : val(S, DQ.q || "Q", X)) / (DQ.q0 || 5676) * (DQ.n || 14) * el), 0, NQ) : 0, P = X.chP, cs = X.chS, neg = Vm < 0, rr = Math.min(1, dt * 5);
      for (let s = 0; s < 2 * NQ; s++) { const on = (s < NQ ? s : s - NQ) < n; cs[s] += ((on ? 1 : 0) - cs[s]) * rr; chip(X, s, P[s * 3], P[s * 3 + 1], P[s * 3 + 2], cs[s] < 0.02 ? 0 : cs[s], (s < NQ) === neg); }
      for (let j = 0; j < X.AN.length; j++) { const Q = X.AN[j]; chip(X, 2 * NQ + j, Q[0] + 0.12 * Math.sin(t * 0.5 + j) + Q[3] * 0.55, Q[1] + Q[3] * 0.62, Q[2] + Q[3] * 0.8, 1.25, false, true); }
      const pc = (A.pump321 || []).filter(d => d.chg).map(d => d.obj);
      X.pumps.forEach((R, j) => { const f = R.f, on = pc.indexOf(R.id) >= 0 && R.on, e = sm((f - 0.37) / 0.17), s = on && f > 0.3 && f < 0.66 ? sm((f - 0.3) / 0.05) * (1 - sm((f - 0.58) / 0.08)) : 0; chip(X, 2 * NQ + X.AN.length + j, R.x - 5.6, -3.15 + 6.3 * e, X.ZF + 0.3, s * 1.3, true); });   // един „+“ на цикъл излиза
      if (X.NE) { const E = X.el, D = A.electrode ? A.electrode[0] : null, base = X.NCH - X.NE, on = !!D, iv = on ? val(S, D.v || "Iext", X) : 0, ne = clamp(Math.round(Math.abs(iv) / (D ? D.imax || 10 : 10) * X.NE), 0, X.NE), tp = E.tip, sp = (D && D.spread) || 4.5, yl = (D && D.yTo) != null ? D.yTo : -2.9; E.g.visible = on;
        for (let j = 0; j < X.NE; j++) { const ph = frc(t * 0.45 + j / X.NE), an = (j * 2.399) % 6.283, r = sp * sm(ph), s = j < ne ? sm(ph / 0.12) * (1 - sm((ph - 0.8) / 0.2)) : 0;
          chip(X, base + j, tp[0] + r * Math.cos(an), tp[1] + (yl - tp[1]) * sm(ph / 0.5), tp[2] + 0.5 * r * Math.sin(an) + 0.3, s * 1.15, true); } }
      X.chips.instanceMatrix.needsUpdate = true; X.bars.instanceMatrix.needsUpdate = true; }
    // вътрешният лист: оттенък по Vm (× „разказа“)
    { const vS = Vm * el, a = A.leaflet ? 0.42 : 0, I2 = X.inner;
      if (I2.base && (Math.abs(vS - I2.v) > 0.6 || Math.abs(a - I2.a) > 0.01)) { I2.v = vS; I2.a = a; const c = vcol(T, vS, X._col).convertSRGBToLinear(), arr = I2.hm.instanceColor.array, b = I2.base, id = I2.idx;
        for (let k = 0; k < id.length; k++) { const o = id[k] * 3; arr[o] = b[o] + (c.r - b[o]) * a; arr[o + 1] = b[o + 1] + (c.g - b[o + 1]) * a; arr[o + 2] = b[o + 2] + (c.b - b[o + 2]) * a; }
        I2.hm.instanceColor.needsUpdate = true; } }
    // котва „везна на силите“: един йон минава през пората; химична и електрична стрелка до оста (дължина ∝ mV)
    Object.keys(X.feat).forEach(k => (X.feat[k].visible = false)); Object.keys(X.F).forEach(k => { X.F[k].c.visible = X.F[k].e.visible = false; });
    (A.forces || []).forEach(D => { const R = X.obj[D.obj], F = X.F[D.obj]; if (!R || !F) return; const ch = val(S, D.chem, X), ev = D.el ? val(S, D.el, X) * el : 0, J = val(S, R.o.flux, X), y = D.y != null ? D.y : 0.7;
      sh.chS = ch; sh.elS = ev; const im = X.feat[R.ion], on = R.gs > 0.15; im.visible = on;
      if (on) { const q = X.fP[0], uu = frc(R.ch.ph * 1.5), d = J < -0.05 ? -1 : 1; q.x = R.x; q.y = d * (-3.1 + 6.2 * uu); q.z = R.z; q.s = sm(Math.min(uu / 0.12, (1 - uu) / 0.12, 1)); im.put(X.fP); }
      vArrow(X, F.c, R.x - 0.95, y, R.z, ch, true, 0.05); vArrow(X, F.e, R.x + 0.95, y, R.z, ev, !!D.el, 0.05); });
    // нетен поток: стрелка до канала, дължина ∝ |J|
    if (X.jA) { const D = A.flux ? A.flux[0] : null, R = D && X.obj[D.obj], J = R ? val(S, D.v || R.o.flux, X) : 0, on = !!R && Math.abs(J) > 0.05; X.jA.visible = on;
      if (on) { const L2 = clamp(Math.abs(J) * 0.55, 0.5, 4), d = J > 0 ? 1 : -1, xx = R.x + (D.dx || 3.8); X.jA.userData.fill.color.copy(lin(T, ION[R.ion].hex)); X._a.set(xx, -d * L2 / 2, X.ZF + 0.3); X._b.set(xx, d * L2 / 2, X.ZF + 0.3); X.jA.set(X._a, X._b); X.jA.fit(G.cam, X.vh, 4.5); } }
    // везна: наклон ∝ DF (химична + електрична), ±30°; под 1 mV е хоризонтална и устието на пората светва
    if (X.bal) { const D = A.balance ? A.balance[0] : null, B = X.bal; B.g.visible = !!D; let lv = 0;
      if (D) { const R = X.obj[D.obj], ch = val(S, D.chem, X), ev = val(S, D.el, X) * el, df = ch + ev; B.g.position.set(R.x + (D.dx != null ? D.dx : -6.6), D.y != null ? D.y : 2.5, X.ZF - 0.6);
        const tg = clamp(df * 1.5, -30, 30) * Math.PI / 180 * (Math.abs(df) < 1 ? 0 : 1); B.tilt += (tg - B.tilt) * Math.min(1, dt * 5); B.beam.rotation.z = B.tilt;
        B.wC.scale.y = Math.max(0.05, Math.abs(ch) * 0.014); B.wE.scale.y = Math.max(0.05, Math.abs(ev) * 0.014); lv = Math.abs(df) < 1 ? 1 : 0;
        B.glow += (lv - B.glow) * Math.min(1, dt * 4); const mo = R.U.mouth; if (mo) { mo.material.emissive.copy(mo.material.color); mo.material.emissiveIntensity = 0.9 * B.glow; } } }
    // „батерии в паралел“: скала на Vm; игла (от → до по хода на етапа), резки E, батерии ∝ тегло, „призрак“ и стрелка на помпата
    if (X.vs) { const D = A.vscale ? A.vscale[0] : null, B = X.vs; B.g.visible = !!D; B.pa.visible = false;
      if (D) { const R = D.at ? X.obj[D.at] : null; B.k = D.k || 1; B.ox = R ? R.x + (D.dx || 0) - B.k * B.sx(D.v0 || 0) : 0; B.oy = D.y != null ? D.y : ((SC.anchors || {}).vscale || {}).y || -11.3;
        B.g.scale.set(B.k, 1, 1); B.g.position.set(B.ox, B.oy, B.z); const nk = D.bats ? 1.5 : 1.1; B.need.scale.set(nk / B.k, nk, nk); B.ghost.scale.set(1.2 / B.k, 1.2, 1.2);
        if (B.nums !== !!D.nums) { B.nums = !!D.nums; B.tkL.forEach(x => (x.visible = B.nums)); }
        const nd = D.needle || "Vm", nT = Array.isArray(nd) ? val(S, nd[0], X) + (val(S, nd[1], X) - val(S, nd[0], X)) * sm(u / 0.7) : val(S, nd, X);
        sh.need += (nT - sh.need) * Math.min(1, dt * 8); B.need.position.x = B.sx(sh.need); vcol(T, sh.need, B.needM.color);
        const tk = D.ticks || Object.keys(B.E); Object.keys(B.E).forEach(k => { const e = B.E[k], x = B.sx(val(S, D.E[k], X)), w = clamp(val(S, (D.w || {})[k] || "", X), 0, 1), bt = !!D.bats && w > 0.002;
          e.tick.scale.x = 1 / B.k; e.tick.position.x = x; e.tick.visible = tk.indexOf(k) >= 0; e.bat.visible = e.stem.visible = bt;
          if (bt) { const len = 0.8 + 5.4 * w; e.bat.position.x = x; e.stem.position.x = x; e.body.scale.x = len; e.nub.position.x = len / 2 + 0.14; e.band.position.x = -len / 2 + 0.3; } });
        const gv = D.ghost ? val(S, D.ghost, X) : 0, gh = !!D.ghost && Math.abs(Vm - gv) > 0.3; B.ghost.visible = gh; B.ghost.position.x = B.sx(gv);
        if (gh && D.parrow) { X._a.set(B.ox + B.k * B.sx(gv), B.oy + 2.3, B.z); X._b.set(B.ox + B.k * B.sx(sh.need), B.oy + 2.3, B.z); if (Math.abs(X._b.x - X._a.x) > 0.15) { B.pa.set(X._a, X._b); B.pa.visible = true; B.pa.fit(G.cam, X.vh, 4.5); } } } }
    // стълбове на концентрациите: линейна скала, 0,04 nm на mmol/L
    if (X.cb) { const on = !!A.conc; X.cb.visible = on; if (on) Object.keys(X.cbar).forEach(k => { const me = X.cbar[k], h = Math.max(0.1, 0.04 * val(S, me.userData.e, X)); me.scale.y = h; me.position.y = me.userData.side > 0 ? 2.5 : -2.5 - h; me.userData.h = h; }); }
    // брояч „3 : 2 : 1“ до помпата: светва това, което се пренася в момента
    if (X.ctr) { const D = A.pump321 ? A.pump321[0] : null, Cn = X.ctr, R = D && X.obj[D.obj]; Cn.g.visible = !!(R && R.g.visible);
      if (Cn.g.visible) { const f = R.f, m = X._m, a = X._a, sc = X._s, c = X._col; Cn.g.position.set(R.x + (D.dx != null ? D.dx : 5.2), D.y != null ? D.y : -6.6, R.z + 2.6); Cn.g.quaternion.copy(G.cam.quaternion);
        for (let j = 0; j < Cn.n; j++) { const lit = !R.on ? 0 : j < 3 ? (f > 0.37 && f < 0.62 ? 1 : 0) : j < 5 ? (f > 0.76 && f < 0.95 ? 1 : 0) : (f < 0.42 ? 1 : 0), an = Math.PI / 2 - j / Cn.n * Math.PI * 2;
          a.set(1.25 * Math.cos(an), 1.25 * Math.sin(an), 0); const s = 0.75 + 0.35 * lit; sc.set(s, s, s); m.compose(a, X._q.identity(), sc); Cn.im.setMatrixAt(j, m); Cn.im.setColorAt(j, c.copy(Cn.base[j]).multiplyScalar(0.3 + 0.7 * lit)); }
        X._q.copy(G.cam.quaternion); Cn.im.instanceMatrix.needsUpdate = true; if (Cn.im.instanceColor) Cn.im.instanceColor.needsUpdate = true; } }
    // мащабна лента
    { const big = (st.bar || "5 nm") === "5 nm", F = focOf(SC, st), nar = G.cv.clientWidth < 520, kx = nar ? 0.2 : big ? 0.42 : 0.33; X.sc5.visible = big; X.sc2.visible = !big;
      const b = big ? X.sc5 : X.sc2; if (st.barAt && !nar) b.position.set(st.barAt[0], st.barAt[1], X.ZF + 0.4); else b.position.set(F[0] + F[3] * kx, F[1] - F[3] * (nar ? 0.34 : big ? 0.275 : 0.2), X.ZF + 0.4); }
    if (X.tp && !(X.fr % 3)) drawPanel(X, st, S);
    labels(X, i, st, S);
    if (X.hud && !(X.fr % 6)) { const Hh = X.hud, h = st.hud || [], a = tpl(h[0] || "V<sub>m</sub> = {Vm:1} mV", S, X), b = tpl(h[1] || "", S, X), nar = G.cv.clientWidth < 520, k = a + "|" + b + "|" + nar;
      if (k !== Hh.key) { Hh.key = k; Hh.t.innerHTML = a; Hh.s.innerHTML = b; Hh.d.style.fontSize = nar ? "11.5px" : "12.5px"; } }
  }

  // ---- replay: запис на getState() по t; в етап с tw:[t0,t1] се показва записаният прозорец (бавно, в цикъл), иначе живото състояние ----
  function rpAt(B, K, tq, out) { let lo = 0, hi = B.n - 1; if (hi < 1) return; while (hi - lo > 1) { const m = (lo + hi) >> 1; if (B.t[m] <= tq) lo = m; else hi = m; }
    const f = clamp((tq - B.t[lo]) / Math.max(1e-6, B.t[hi] - B.t[lo]), 0, 1), nk = K.length; for (let j = 0; j < nk; j++) { const a = B.v[lo * nk + j]; out[K[j]] = a + (B.v[hi * nk + j] - a) * f; } }
  function replay(X, i, st, S, dt) {
    const P = X.rp; if (!P) return S;
    const t = num(S.t, NaN), K = P.K, nk = K.length; if (isFinite(t)) {
      if (t < P.last - 0.2) { if (P.rec.n > 10) { const q = P.play; P.play = P.rec; P.rec = q; } P.rec.n = 0; P.last = -1e9; }
      if (t >= P.last + P.dtm && P.rec.n < P.HN) { const B = P.rec, o = B.n * nk; B.t[B.n] = t; for (let j = 0; j < nk; j++) B.v[o + j] = num(S[K[j]], 0); B.n++; P.last = t; } }
    if (X.rpi !== i) { X.rpi = i; X.rpt = 0; } X.rpt += dt;
    const tw = st.tw, cov = B => B.n > 2 && B.t[0] <= tw[0] + 0.05 && B.t[B.n - 1] >= tw[1] - 0.05;
    P.use = P.rec.n > 2 && P.rec.t[P.rec.n - 1] >= (P.play.n ? P.play.t[P.play.n - 1] : 0) ? P.rec : P.play.n > 2 ? P.play : P.rec;
    if (!tw) { P.tq = t; return S; }
    const B = cov(P.rec) ? P.rec : cov(P.play) ? P.play : null; if (!B) { P.tq = t; return S; }
    P.use = B; const D = st.rdur || 7, ph = clamp(frc(X.rpt / (D + 1.5)) * (D + 1.5) / D, 0, 1), tq = tw[0] + (tw[1] - tw[0]) * ph, R = X.Sr;
    for (const k in S) R[k] = S[k]; rpAt(B, K, tq, R); R.t = tq; P.tq = tq; return R;
  }
  // ---- 2D панел: мини-графика (y по t + криви, курсор, прозорец на етапа) и лампи на вратите ----
  function drawPanel(X, st, S) {
    const Q = X.tp, A = st._A, onT = !!A.trace, onL = !!A.lamps; Q.cv.style.display = onT || onL ? "" : "none"; if (!onT && !onL) return;
    const g = Q.g, D = Q.D, w = Q.w, h = Q.h, P = X.rp; g.setTransform(Q.dpr, 0, 0, Q.dpr, 0, 0); g.clearRect(0, 0, w, h);
    if (Q.hasT && onT) { const yr = D.yr || [-90, 50], tm = typeof D.tmax === "number" ? D.tmax : num(val(S, D.tmax || "p.tmax", X), 50) || 50, x0 = 26, x1 = w - 6, y0 = 6, y1 = (h - (X.tp && onL ? 26 : 0)) - 14;
      const XX = v => x0 + clamp(v / tm, 0, 1) * (x1 - x0), YY = v => y1 - clamp((v - yr[0]) / (yr[1] - yr[0]), 0, 1) * (y1 - y0);
      g.font = "600 10px Commissioner, sans-serif"; g.fillStyle = Q.mut; g.textAlign = "right"; g.fillText(String(yr[1]), x0 - 3, y0 + 8); g.fillText(String(yr[0]).replace("-", "−"), x0 - 3, y1); g.textAlign = "left"; g.fillText((D.unit || "mV") + " · " + (D.tl || "ms"), x0 + 2, h - (onL ? 28 : 3));
      g.strokeStyle = Q.mut; g.globalAlpha = 0.35; g.lineWidth = 1; g.beginPath(); g.moveTo(x0, y0); g.lineTo(x0, y1); g.lineTo(x1, y1); g.stroke(); g.globalAlpha = 1;
      if (st.tw) { g.fillStyle = Q.ink; g.globalAlpha = 0.08; g.fillRect(XX(st.tw[0]), y0, Math.max(2, XX(st.tw[1]) - XX(st.tw[0])), y1 - y0); g.globalAlpha = 1; }
      const B = P && P.use, K = P ? P.K : [], nk = K.length;
      const line = (key, col, mx, lw) => { const j = K.indexOf(key); if (!B || j < 0 || B.n < 2) return; g.strokeStyle = col; g.lineWidth = lw; g.beginPath(); const st2 = Math.max(1, Math.floor(B.n / 220));
        for (let s = 0; s < B.n; s += st2) { const v = B.v[s * nk + j], yy = mx ? y1 - clamp(v / mx, 0, 1) * (y1 - y0) : YY(v); if (s) g.lineTo(XX(B.t[s]), yy); else g.moveTo(XX(B.t[s]), yy); } g.stroke(); };
      (D.curves || []).slice(0, 2).forEach(c => line(c[0], c[1], c[2] || 1, 1.6)); line(D.y || "Vm", Q.ink, 0, 1.8);
      const tq = P && isFinite(P.tq) ? P.tq : num(S.t, 0); g.strokeStyle = RCc; g.lineWidth = 1.4; g.beginPath(); g.moveTo(XX(tq), y0); g.lineTo(XX(tq), y1); g.stroke();
      let lx = x1; (D.curves || []).slice(0, 2).reverse().forEach(c => { const tx = LG(c[3] || c[0]); g.fillStyle = c[1]; g.textAlign = "right"; g.fillText(tx, lx, y0 + 9); lx -= g.measureText(tx).width + 8; }); g.textAlign = "left"; }
    if (onL) { const L = (((X.SC.anchors || {}).lamps || {}).vars || []), yy = h - 13, dx = (w - 12) / Math.max(1, L.length); g.font = "600 11px Commissioner, sans-serif";
      L.forEach((c, j) => { const v = clamp(val(S, c[0], X), 0, 1), cx = 14 + j * dx; g.globalAlpha = 0.18 + 0.82 * v; g.fillStyle = c[1]; g.beginPath(); g.arc(cx, yy, 6.5, 0, 6.283); g.fill(); g.globalAlpha = 1; g.strokeStyle = c[1]; g.lineWidth = 1.2; g.stroke();
        g.fillStyle = Q.ink; g.fillText(LG(c[2] || c[0]) + " " + fx(v, 2), cx + 10, yy + 4); }); }
  }
  const RCc = "#c8102e";
  // точка на котва: "s4:<id>", "ball:<id>", "tip" (електрод), id на обект, "anion:N", "bal:c|e", "vm:Var" / "vm:A~B" (среда), "bat:<йон>", "conc:<ключ>" или [x,y,z]
  function anchorPt(X, at, S, out) {
    if (Array.isArray(at)) return out.set(at[0], at[1], at[2]);
    const [k, q] = String(at).split(":"), B = X.vs;
    if (k === "anion") { const A = X.AN[+q] || [0, 0, 0, 0]; return out.set(A[0], A[1], A[2] + A[3]); }
    if (k === "bal" && X.bal) { const b = X.bal.g.position, s = X.bal.g.scale.x; return out.set(b.x + (q === "c" ? -1.35 : 1.35) * s, b.y + 1.72 * s, b.z); }
    if (k === "vm" && B) { const v = q.indexOf("~") > 0 ? q.split("~").reduce((s, n) => s + val(S, n, X) / 2, 0) : val(S, q, X); return out.set(B.ox + B.k * B.sx(v), B.oy, B.z); }
    if (k === "bat" && B && B.E[q]) { const D = X.SC.stages[X.si]._A.vscale[0]; return out.set(B.ox + B.k * B.sx(val(S, D.E[q], X)), B.oy + B.E[q].row, B.z); }
    if (k === "conc" && X.cbar && X.cbar[q]) { const me = X.cbar[q], h = me.userData.h || 1; return out.set(me.position.x, me.userData.side > 0 ? 2.5 + h : -2.5 - h, me.position.z); }
    if (k === "tip" && X.el) { const p = X.el.tip; return out.set(p[0], p[1], p[2]); }
    if ((k === "s4" || k === "ball") && X.obj[q]) { const R = X.obj[q], me = k === "s4" ? R.s4 && R.s4[1] : R.ball; if (me) return out.set(R.x + me.position.x, me.position.y, R.z + me.position.z); }
    const R = X.obj[k]; return R ? out.set(R.x, 0, R.z) : out.set(0, 0, 0);
  }
  function labels(X, i, st, S) { // ≤ 5 етикета на етап (на тесен екран ≤ 4); числата се опресняват на всеки 10 кадъра
    const LA = X.LA, LP = X.LP, max = X.G.cv.clientWidth < 520 ? 4 : 5, tick = X.fr % 10 === 0, lang = window.PHYS_LANG || ""; let n = 0; LA.length = 0;
    (st.labels || []).forEach((L0, j) => { if (n >= max || !cond(L0.if, S, X)) return; const e = LP[n], key = i + lang + j;
      if (X.lk[n] !== key || tick) { X.lk[n] = key; const tx = tpl(L0.t, S, X); if (e[0] !== tx) e[0] = tx; }
      anchorPt(X, L0.at || [0, 0, 0], S, e[1]); const d = L0.d; if (d) { e[1].x += d[0]; e[1].y += d[1]; e[1].z += d[2] || 0; }
      if (L0.p) e[2].set(L0.p[0], L0.p[1], L0.p[2]); else { const o = L0.to || [0, 0, 0]; e[2].set(e[1].x + o[0], e[1].y + o[1], e[1].z + (o[2] || 0)); }
      LA.push(e); n++; });
    X.labOut = X.lead.set(LA);
  }
  function sceneDispose(X) {
    if (!X || X.dead) return; X.dead = true;
    try { const G = X.G; if (!G) return; Object.keys(X.obj || {}).forEach(k => { const U = X.obj[k].U; if (U) U.dead = true; });
      dispose(X.root); G.scene.remove(X.root); if (X.ntex) X.ntex.dispose();
      G.scene.traverse(o => { if (o.geometry) o.geometry.dispose(); if (o.material) (Array.isArray(o.material) ? o.material : [o.material]).forEach(m => { if (m.map) m.map.dispose(); m.dispose(); }); });
      if (X.hud && X.hud.d) X.hud.d.remove(); if (X.tp && X.tp.cv) X.tp.cv.remove(); } catch (e) { /* вече изчистено */ }
  }

  window.S1K = { C, ION, env, clip, mat, wet, membrane, ions, protein, arrow, flow, text, scale, leaders, legend, dispose, recipe, scene, tpl, vcol, enrich: (T, g, low) => enrich(T, g, (() => { const w = wet(T, 0xffffff, { rep: 1 }), t = w.bumpMap; w.dispose(); return t; })(), low), version: 3 };
  window.S1 = window.S1K;   // кратко име от AGENT_BRIEF: S1.scene, S1.recipe.*
})();
