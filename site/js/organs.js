/* ===== ORG: реалистични текстурирани органи (Sketchfab, CC BY) — зареждане, материал, осветление, кадър, кредит =====
   Сърце (цяло): НЕ е тук — ползвай сърцето от ЕКГ (loadHeartGLB()/makeRealHeart, m/hglb3.txt), по желание на потребителя.
   Разрези на сърце (фотограметрия на препарати, UMCG): heart_plax (надлъжен, през ЛК, МК, АК), heart_a4c (4 кухини).
   Модели: site/m/org_<id>.txt (base64 GLB, текстури JPEG ≤1024, без зелено/жълто — design/tools/organs/). Мярка: design/reference/realism/RUBRIC.md.
   Употреба:  ORG.env(G)                         — RoomEnvironment + ACES в сцена от make3D (или {ren,scene})
              ORG.load("lungs").then(o=>{…})     — THREE.Group с „органичен“ материал; o.userData.org = мета
              ORG.fit(o, 3)                      — центрира и мащабира до най-голям размер 3
              ORG.credit(wrapEl, ["lungs"])      — ред с автор и лиценз (задължително по CC BY) */
(function () {
  "use strict";
  const M = {
    adrenal_cyp: { f: "mol/adrenal_cyp", n: "CYP21A2 · 4Y8W", a: "Pallan et al.", u: "https://www.rcsb.org/structure/4Y8W", lic: "CC0 1.0", lu: "https://creativecommons.org/publicdomain/zero/1.0/" },
    adrenal_gr: { f: "mol/adrenal_gr", n: "GR LBD · 1M2Z", a: "Bledsoe et al.", u: "https://www.rcsb.org/structure/1M2Z", lic: "CC0 1.0", lu: "https://creativecommons.org/publicdomain/zero/1.0/" },
    adrenal_hsp: { f: "mol/adrenal_hsp", n: "HSP90 · 7KRJ", a: "Noddings et al.", u: "https://www.rcsb.org/structure/7KRJ", lic: "CC0 1.0", lu: "https://creativecommons.org/publicdomain/zero/1.0/" },
    adrenal_enac: { f: "mol/adrenal_enac", n: "ENaC · 6BQN", a: "Noreng et al.", u: "https://www.rcsb.org/structure/6BQN", lic: "CC0 1.0", lu: "https://creativecommons.org/publicdomain/zero/1.0/" },
    adrenal_kir: { f: "mol/cm_kir_x", n: "Kir2.2 · 3JYC", a: "Tao et al.", u: "https://www.rcsb.org/structure/3JYC", lic: "CC0 1.0", lu: "https://creativecommons.org/publicdomain/zero/1.0/" },
    energy_mito: { f: "org_energy_mito", n: "Mitokondria", a: "winasafutri", u: "https://sketchfab.com/3d-models/c29592b6d4934b068ef6905b33b2367c" },
    energy_fat: { f: "org_energy_fat", n: "Perivascular Adipose Tissue And Nerve", a: "GLS", u: "https://sketchfab.com/3d-models/6f2aa839da5e4bc88e61ac2068024a54" },
    energy_ucp: { f: "mol/energy_ucp", n: "UCP1 · 8G8W A", a: "Gogoi et al.", u: "https://www.rcsb.org/structure/8G8W", lic: "CC0 1.0", lu: "https://creativecommons.org/publicdomain/zero/1.0/" },
    // hpaxis: изолирани части, олекотени мрежи и нови карти на тъканите
    hpaxis_pit: { f: "org_hpaxis_pit", n: "Limbic System – AP Psychology", a: "shojig", u: "https://sketchfab.com/3d-models/042b7c37263f4309bc8b4e18dc989102" },
    hpaxis_thy: { f: "org_hpaxis_thy", n: "Thyroid in the neck", a: "sophiewolfson", u: "https://sketchfab.com/3d-models/1397c94d778848cbae862ac78811f925" },
    hpaxis_cell: { f: "org_hpaxis_cell", n: "Human Cell", a: "markdragan", u: "https://sketchfab.com/3d-models/60ef7d2515b0403986ff9e8b7f234a66" },
    hemo_artery: { f: "org_hemo_artery", n: "Cross section of artery", a: "arloopa", u: "https://sketchfab.com/3d-models/334b981769944832917ad55f1aa0e613" },
    hemo_vein: { f: "org_hemo_vein", n: "Cross section of vein", a: "arloopa", u: "https://sketchfab.com/3d-models/ffc22da44d6d46779aa94a9317a3c134" },
    hemo_wall: { f: "", n: "Blood Vessel", a: "IMU University (elearning.imu)", u: "https://sketchfab.com/3d-models/5eb016b47434454eb764f4dc0a52f7ca" },
    starling_leg: { f: "org_starling_leg", n: "Leg-foot", a: "Diana Liu", u: "https://sketchfab.com/3d-models/37e2802a104141b982e15eda21d425ec" },
    starling_bed: { f: "org_starling_bed", n: "Capillary network", a: "yanosen", u: "https://sketchfab.com/3d-models/dabe5b7050494e66be33be3bb65592f0" },
    starling_isf: { f: "org_starling_isf", n: "Perivascular Adipose with Vascular Capillary", a: "XR Life Science", u: "https://sketchfab.com/3d-models/8f7c6cd4dcb84bdb99e5be9621de941d" },
    // заден крайник на жаба (diceCT, сегментиран): m_<мускул> × 39, b_0…b_8 скелет; координати в mm, без нормали
    spinalfrog: { f: "org_spinalfrog", n: "Leopard Frog - Undissected", a: "Bill Ryerson", u: "https://sketchfab.com/3d-models/leopard-frog-undissected-2df8a1af198d420baccc874271919051" },
    frogleg: { f: "org_frogleg", n: "Rana temporaria - diceCT frog", a: "The Leavey Lab (UCL)", u: "https://sketchfab.com/3d-models/rana-temporaria-dicect-frog-730338f8ce7545f7a9c56436d876e0bc" },
    menst: { f: "org_menst", n: "Female Reproductive Organs-X Section", a: "CVallance", u: "https://sketchfab.com/3d-models/female-reproductive-organs-x-section-6c89dc45574c40b3981e8de6310d28d4" },
    lungs: { f: "org_lungs", n: "Respiratory System", a: "vikrama1998", u: "https://sketchfab.com/3d-models/none-a7ac43a140644662a9b896b8a8a10f57" },
    liver: { f: "org_liver", n: "Liver", a: "errinroy", u: "https://sketchfab.com/3d-models/none-d0bce1a8e16a4b69b5b235e4248b2d19" },
    kidney: { f: "org_kidney", n: "Medicine: Organ - The human kidney", a: "thepersonS", u: "https://sketchfab.com/3d-models/none-54bd93f545064617bbef79013efd2192" },
    eeg_head: { f: "org_eeg_head", n: "Male Head Textured", a: "Daniel (danielpetrov)", u: "https://sketchfab.com/3d-models/male-head-textured-57058a999dee423899cc712099e328de" },
    brain: { f: "org_brain", n: "Human brain, Cerebrum & Brainstem", a: "pranktoy", u: "https://sketchfab.com/3d-models/none-0aa0e33c5c854d1bab7bac9e1c7acaec" },
    heart_plax: { f: "org_heart_plax", n: "Cardiac Anatomy: Parasternal Long Axis", a: "eLearningUMCG", u: "https://sketchfab.com/3d-models/381456fe61d04fa49984f38acfca3fd6", lic: "CC BY-SA 4.0", lu: "https://creativecommons.org/licenses/by-sa/4.0/" },
    heart_a4c: { f: "org_heart_a4c", n: "Cardiac Anatomy: Other Half Apical 4 Chamber", a: "eLearningUMCG", u: "https://sketchfab.com/3d-models/b5cb86ff51504e95a7ed6b4f6cb78700" },
    labyr: { f: "org_labyr", n: "COCHLEA", a: "mr_wang", u: "https://sketchfab.com/3d-models/c148afea611b4d079ad4e6f0985f46c4" },   // костен лабиринт: охлюв, преддверие, 3 полукръгли канала
    // шия (части, не ORG.load): site/m/nk_*.txt от design/tools/neck_sketchfab.py — само за кредита
    neck: { f: "", n: "Thyroid in the neck, Hololens model", a: "sophiewolfson", u: "https://sketchfab.com/3d-models/1397c94d778848cbae862ac78811f925" },
    // клетки (CC BY 4.0): олекотени, без зелено/жълто (design/tools/organs/recolor.mjs)
    neuron: { f: "cell_neuron", n: "Neuron", a: "thatdudeart", u: "https://sketchfab.com/3d-models/22fa9afe14724d9bbcffcc1160d6c447" },
    mito: { f: "cell_mito", n: "Mitochondria", a: "brianj.seely", u: "https://sketchfab.com/3d-models/7445a425050e49daa881070ca6917a91" },
    rbc: { f: "cell_rbc", n: "Red Blood Cells (Erythrocytes)", a: "_Bonehead14", u: "https://sketchfab.com/3d-models/657f7b34ab2e43878c4f366e3e940ebd" }
  };
  const GLTF = "https://cdn.jsdelivr.net/npm/three@0.128.0/examples/js/loaders/GLTFLoader.js";
  const ROOM = "https://cdn.jsdelivr.net/npm/three@0.128.0/examples/js/environments/RoomEnvironment.js";
  const ld = u => (typeof loadScript === "function" ? loadScript(u) : new Promise((res, rej) => { if ([...document.scripts].some(s => s.src === u)) return res(); const s = document.createElement("script"); s.src = u; s.onload = res; s.onerror = rej; document.head.appendChild(s); }));
  const cache = {}, tag = {};
  const vid = () => (location.hash || "").replace(/^#/, "").split(/[?&/]/)[0];
  /* освобождаване на паметта: разчетените модели (геометрии + текстури, десетки MB на орган) се пазят само за отворената тема.
     Вика се няколко секунди след смяна на темата; старите сцени вече са разрушени от route(). dispose() е обратимо (three качва наново при нужда). */
  function evict() {
    const v = vid();
    Object.keys(cache).forEach(id => {
      if (tag[id] === v) return;
      const pr = cache[id]; delete cache[id]; delete tag[id];
      pr.then(gl => { if (!gl || !gl.scene) return; gl.scene.traverse(o => { if (!o.isMesh) return; try { o.geometry.dispose(); } catch (e) { }
        (Array.isArray(o.material) ? o.material : [o.material]).forEach(m => { if (!m) return; ["map", "normalMap", "roughnessMap", "metalnessMap", "aoMap", "emissiveMap"].forEach(k => { if (m[k]) try { m[k].dispose(); } catch (e) { } }); try { m.dispose(); } catch (e) { } }); }); }).catch(() => { });
    });
  }
  const LOW = () => (typeof LOWGPU !== "undefined" && LOWGPU) || /iPhone|Android/.test(navigator.userAgent);

  // „органичен“ материал: пази PBR картите на модела; по-матов от еталона на ЕКГ (Codex: по-малко восък),
  // фина нискочестотна вариация на цвета (петна/кръвоснабдяване) в обектно пространство
  function organMat(om, o) {
    o = o || {}; const T = THREE;
    const m = new T.MeshPhysicalMaterial({
      map: om.map || null, normalMap: om.normalMap || null, roughnessMap: om.roughnessMap || null, aoMap: om.aoMap || null,
      color: om.color ? om.color.clone() : new T.Color(1, 1, 1), metalness: 0, roughness: o.roughness != null ? o.roughness : 0.74,
      clearcoat: LOW() ? 0 : (o.clearcoat != null ? o.clearcoat : 0.7), clearcoatRoughness: 0.24, envMapIntensity: o.env != null ? o.env : 0.85,
      side: T.DoubleSide, transparent: !!o.transparent, opacity: o.opacity != null ? o.opacity : 1
    });
    if (m.normalMap) m.normalScale = new T.Vector2(1.15, 1.15);
    const VAR = o.variation != null ? o.variation : 0.14, DEEP = o.deepen != null ? o.deepen : 0.04;
    m.onBeforeCompile = sh => {
      sh.vertexShader = sh.vertexShader.replace("#include <common>", "#include <common>\nvarying vec3 vOP;").replace("#include <begin_vertex>", "#include <begin_vertex>\nvOP=position;");
      sh.fragmentShader = sh.fragmentShader.replace("#include <common>", `#include <common>
varying vec3 vOP;
float oh(vec3 p){return fract(sin(dot(p,vec3(127.1,311.7,74.7)))*43758.5453);}
float on(vec3 p){vec3 i=floor(p),f=fract(p);f=f*f*(3.0-2.0*f);
 return mix(mix(mix(oh(i),oh(i+vec3(1,0,0)),f.x),mix(oh(i+vec3(0,1,0)),oh(i+vec3(1,1,0)),f.x),f.y),mix(mix(oh(i+vec3(0,0,1)),oh(i+vec3(1,0,1)),f.x),mix(oh(i+vec3(0,1,1)),oh(i+vec3(1,1,1)),f.x),f.y),f.z);}`)
        .replace("#include <color_fragment>", o.vc ? "#include <color_fragment>\n diffuseColor.rgb = pow(diffuseColor.rgb, vec3(2.2)); /* цветовете по върхове са sRGB */" : "#include <color_fragment>")
        .replace("#include <map_fragment>", `#include <map_fragment>
 {vec3 q=vOP*${(o.scale || 3.0).toFixed(2)};float n=on(q)*0.6+on(q*2.3)*0.4;
  float lum=dot(diffuseColor.rgb,vec3(0.299,0.587,0.114));
  diffuseColor.rgb=mix(vec3(lum),diffuseColor.rgb,1.0+${DEEP.toFixed(2)});         /* малко по-наситено (влажна тъкан) */
  diffuseColor.rgb*=vec3(${(o.tint || [0.96, 0.78, 0.81]).map(x => x.toFixed(3)).join(',')});   /* „кръвен“ оттенък на тъканта */
  diffuseColor.rgb*=1.0-${VAR.toFixed(2)}*(n-0.5)*2.0;                             /* петна */
  diffuseColor.rgb=mix(diffuseColor.rgb,diffuseColor.rgb*vec3(0.92,0.80,0.82),${(o.dark || 0.25).toFixed(2)}*smoothstep(0.55,0.9,n));}`);
    };
    return m;
  }

  function parse(id) {
    const meta = M[id]; if (!meta) return Promise.reject(new Error("ORG: няма " + id));
    tag[id] = vid();
    if (!cache[id]) cache[id] = ld(GLTF).then(() => fetch("m/" + meta.f + ".txt")).then(r => { if (!r.ok) throw new Error("ORG: " + meta.f); return r.text(); }).then(b64 => {
      const bin = atob(b64.trim()), u8 = new Uint8Array(bin.length); for (let i = 0; i < bin.length; i++) u8[i] = bin.charCodeAt(i);
      return new Promise((res, rej) => new THREE.GLTFLoader().parse(u8.buffer, "", res, rej));
    });
    { const pr = cache[id]; pr.catch(() => { if (cache[id] === pr) delete cache[id]; }); }   // неуспешно теглене не се помни: „Опитай отново“ тегли пак
    return cache[id];
  }

  const TK = p => (window.L3 ? L3.track(p) : p);
  window.ORG = {
    meta: M,
    material: organMat,
    evict,
    warm: parse,   // само изтегляне и разчитане (кешира се) — за предварително зареждане (preload.js)
    load(id, opt) {
      // L3.track: капакът за зареждане на 3D прозореца чака органа (виж L3 в index.html)
      return TK(parse(id).then(gl => {
        const g = gl.scene.clone(true);
        g.traverse(o => { if (o.isMesh) { const old = o.material; const vc = !!o.geometry.attributes.color; o.material = organMat(old, Object.assign({ vc }, (opt || {})[o.name] || {}, opt)); if (vc) o.material.vertexColors = true; o.castShadow = o.receiveShadow = false; } });
        g.userData.org = Object.assign({ id }, M[id]);
        g.userData.dispose = () => g.traverse(o => { if (o.isMesh) { o.geometry.dispose(); const mt = o.material; ["map", "normalMap", "roughnessMap", "aoMap"].forEach(k => mt[k] && mt[k].dispose()); mt.dispose(); } });
        return g;
      }));
    },
    fit(o, size) {
      const T = THREE, bb = new T.Box3().setFromObject(o), c = bb.getCenter(new T.Vector3()), s = bb.getSize(new T.Vector3()), k = (size || 3) / Math.max(s.x, s.y, s.z);
      o.scale.multiplyScalar(k); o.position.sub(c.multiplyScalar(k)); return o;
    },
    // камера: обектът заема fill (0–1) от по-тясната страна на кадъра (проекция на 8-те ъгъла на кутията)
    frame(cam, o, fill) {
      const T = THREE, P = [], v = new T.Vector3(); o.updateMatrixWorld(true);
      o.traverse(m => { if (!m.isMesh) return; const a = m.geometry.attributes.position, st = Math.max(1, Math.floor(a.count / 1500));
        for (let i = 0; i < a.count; i += st) P.push(v.fromBufferAttribute(a, i).applyMatrix4(m.matrixWorld).clone()); });
      const bb = new T.Box3().setFromPoints(P), c = bb.getCenter(new T.Vector3()), dir = cam.position.clone().sub(c).normalize();
      let lo = 0.05, hi = 500; fill = fill || 0.8;
      for (let k = 0; k < 40; k++) { const d = (lo + hi) / 2; cam.position.copy(c).addScaledVector(dir, d); cam.lookAt(c); cam.updateMatrixWorld(); let mx = 0;
        for (const p of P) { v.copy(p).project(cam); const q = Math.max(Math.abs(v.x), Math.abs(v.y)); if (q > mx) mx = q; } if (mx > fill) lo = d; else hi = d; }
      return cam;
    },
    env(G) {
      const T = THREE, ren = G.ren || G.renderer, sc = G.scene;
      ren.outputEncoding = T.sRGBEncoding; ren.toneMapping = T.ACESFilmicToneMapping; ren.toneMappingExposure = 0.98;
      return TK(ld(ROOM).catch(() => null)).then(() => {
        if (T.RoomEnvironment && !sc.environment) { const pm = new T.PMREMGenerator(ren); sc.environment = pm.fromScene(new T.RoomEnvironment(), 0.04).texture; pm.dispose(); }
        if (!sc.userData.orgLights) { const k = new T.DirectionalLight(0xffffff, 1.6); k.position.set(3, 5, 4); const r = new T.DirectionalLight(0xffe4e4, 0.9); r.position.set(-4, 2, -5); sc.add(k, r); sc.userData.orgLights = [k, r]; }
      });
    },
    credit(wrap, ids) {
      if (!wrap) return; let c = wrap.querySelector(".credit3d.org"); if (!c) { c = document.createElement("div"); c.className = "credit3d org"; wrap.appendChild(c); }
      c.innerHTML = "3D: " + ids.map(i => M[i]).filter(Boolean).map(m => `<a href="${m.u}" target="_blank" rel="noopener">„${m.n}“</a> — ${m.a}, <a href="${m.lu || "https://creativecommons.org/licenses/by/4.0/"}" target="_blank" rel="noopener">${m.lic || "CC BY 4.0"}</a>`).join("; ");
    }
  };
})();
