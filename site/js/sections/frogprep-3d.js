/* ===== frogprep-3d: 3D на нервно-мускулния препарат (класическа постановка на статив) =====
   Само рендерира: чете getState() всеки кадър и мапва променливите към движение.
   Сцена: заден крайник на жаба (diceCT, The Leavey Lab, CC BY 4.0) с щипка на бедрената кост,
   освободен n. ischiadicus върху два платинени електрода, конец от ахилесовото сухожилие
   към записващ лост и въртящ се кимограф с кривата.
   Модел: m/org_frogleg.txt — части m_<мускул> (39) и b_0…b_8 (скелет), координати в mm, без нормали.
   Ключови точки (mm, от собствените оси на частите):
     тазобедрена става H(-11,0 16,7 -4,9) · коляно K(8,2 -18,2 -0,4) · глезен A(-13,5 -28,7 8,1)
     m. plantaris („гастрокнемиус“): проксимално P(10,3 -11,8 -0,3) → ахилесово сухожилие D(-13,1 -25,8 8,5) */
(function () {
  "use strict";
  const EN = bg => (typeof window.T === "function" ? window.T(bg) : bg);
  const HEX = { musc: 0x87333b, muscHi: 0xa23f49, bone: 0xd6d0d2, nerve: 0xcfc6dd, metal: 0x9aa1a8,
                wood: 0x2b2d33, thread: 0xf1ecee, spark: 0xf76707, ca: 0x74c0fc, drum: 0x3a3d45, ink: 0xe03131 };
  const MM = 0.1;                                   // 1 единица в сцената = 1 cm

  function frogGeom(T) {
    const V = (x, y, z) => new T.Vector3(x, y, z);
    const H = V(-11.0, 16.7, -4.9), K = V(8.2, -18.2, -0.4), A = V(-13.5, -28.7, 8.1);
    const P = V(10.3, -11.8, -0.3), D = V(-13.1, -25.8, 8.5);
    // изправяне: бедрото по +X, глезенът под коляното
    const q1 = new T.Quaternion().setFromUnitVectors(K.clone().sub(H).normalize(), V(1, 0, 0));
    const a2 = A.clone().sub(K).applyQuaternion(q1); a2.x = 0;
    const q2 = new T.Quaternion().setFromUnitVectors(a2.normalize(), V(0, -1, 0));
    const Q = q2.multiply(q1);
    const put = p => p.clone().sub(H).applyQuaternion(Q).multiplyScalar(MM);
    return { H, K, A, P, D, Q, put, axis: D.clone().sub(P).normalize(), len: D.distanceTo(P) };
  }

  /* --- деформация на мускула: скъсяване по оста си около проксималния край + издуване --- */
  function muscleMat(T, g, base) {
    const m = new T.MeshPhysicalMaterial({ color: LIN(T, base), roughness: 0.72, clearcoat: 0.22,
      clearcoatRoughness: 0.55, metalness: 0, side: T.DoubleSide, envMapIntensity: 0.8 });
    m.userData.uS = { value: 0 };
    m.onBeforeCompile = sh => {
      sh.uniforms.uS = m.userData.uS;
      sh.uniforms.uP = { value: g.P }; sh.uniforms.uA = { value: g.axis };
      sh.vertexShader = sh.vertexShader
        .replace("#include <common>", "#include <common>\nuniform float uS;uniform vec3 uP;uniform vec3 uA;\nvarying vec3 vOP;")
        .replace("#include <begin_vertex>", `#include <begin_vertex>
 {vec3 d=transformed-uP;float t=dot(d,uA);vec3 r=d-uA*t;
  transformed=uP+uA*(t*(1.0-uS))+r*(1.0+0.95*uS);} vOP=position;`);
      // снопчета и кръвоснабдяване: тъмни ивици по оста + петна
      sh.fragmentShader = sh.fragmentShader
        .replace("#include <common>", `#include <common>
varying vec3 vOP;uniform vec3 uP;uniform vec3 uA;
float fh(vec3 p){return fract(sin(dot(p,vec3(127.1,311.7,74.7)))*43758.5453);}
float fn(vec3 p){vec3 i=floor(p),f=fract(p);f=f*f*(3.0-2.0*f);
 return mix(mix(mix(fh(i),fh(i+vec3(1,0,0)),f.x),mix(fh(i+vec3(0,1,0)),fh(i+vec3(1,1,0)),f.x),f.y),
            mix(mix(fh(i+vec3(0,0,1)),fh(i+vec3(1,0,1)),f.x),mix(fh(i+vec3(0,1,1)),fh(i+vec3(1,1,1)),f.x),f.y),f.z);}`)
        .replace("#include <map_fragment>", `#include <map_fragment>
 {vec3 d=vOP-uP;float t=dot(d,uA);vec3 r=d-uA*t;
  float fib=sin(dot(r,vec3(2.3,1.9,2.7))*2.4+t*0.35);                  /* посока на влакната */
  float n=fn(vOP*0.55)*0.65+fn(vOP*1.7)*0.35;
  diffuseColor.rgb*=1.0-0.16*(n-0.5)*2.0-0.055*fib;
  diffuseColor.rgb=mix(diffuseColor.rgb,diffuseColor.rgb*vec3(0.84,0.72,0.74),0.3*smoothstep(0.58,0.92,n));}`);
    };
    return m;
  }

  /* --- тръба по крива --- */
  function tube(T, pts, rad, mat, seg) {
    const c = new T.CatmullRomCurve3(pts);
    return new T.Mesh(new T.TubeGeometry(c, seg || 48, rad, 8, false), mat);
  }

  function mount(sel, getState) {
    if (!window.mk3DView || !window.make3D) return () => {};
    const wrap = typeof sel === "string" ? document.querySelector(sel) : sel;
    if (!wrap) return () => {};
    const ctrl = window.mk3DView(sel, () => {
      const G = window.make3D(wrap, { r: 17, th: 0.6, phi: 1.08, target: [3.5, -1.65, 0.2], fov: 33, hq: true });
      const T = G.T, g = frogGeom(T), S = G.scene;
      const ctx = { G, T, g, parts: {}, muscMats: [], ready: 0, pen: null, drumA: 0, lastEv: -1, flash: 0, pk: 0 };
      if (window.ORG && ORG.env) ORG.env(G);

      /* ---------- статив, щипка, лост, кимограф ---------- */
      const metal = new T.MeshPhysicalMaterial({ color: LIN(T, HEX.metal), roughness: 0.34, metalness: 0.85, envMapIntensity: 1.1 });
      const dark = new T.MeshStandardMaterial({ color: LIN(T, 0x0e0f12), roughness: 0.95, metalness: 0, envMapIntensity: 0.06 });
      const dmet = new T.MeshPhysicalMaterial({ color: LIN(T, 0x4a4f57), roughness: 0.42, metalness: 0.8, envMapIntensity: 0.5 });
      const base = new T.Mesh(new T.BoxGeometry(10.5, 0.28, 4.8), dark); base.position.set(3.4, -5.0, 0.2); S.add(base);
      const post = new T.Mesh(new T.CylinderGeometry(0.15, 0.18, 7, 14), dmet); post.position.set(-3.1, -1.6, -2.5); S.add(post);
      // щипка на бедрената кост (началото на координатите е тазобедрената става)
      const cl = new T.Group(); S.add(ctx.clamp = cl);
      [-0.34, 0.34].forEach(dz => { const j = new T.Mesh(new T.BoxGeometry(1.5, 0.2, 0.22), metal); j.position.set(-0.45, 0, dz); cl.add(j); });
      const arm = new T.Mesh(new T.CylinderGeometry(0.13, 0.13, 2.1, 12), metal);
      arm.rotation.z = Math.PI / 2; arm.position.set(-1.9, 0, -1.25); arm.rotation.y = 0.5; cl.add(arm);

      /* ---------- записващ лост и кимограф ---------- */
      const PIV = new T.Vector3(2.2, -3.95, 0.1), HOOK_X = 1.5;
      const lev = new T.Group(); S.add(ctx.lever = lev); lev.position.copy(PIV);
      const beam = new T.Mesh(new T.BoxGeometry(5.8, 0.09, 0.18), metal); beam.position.x = 2.5; lev.add(beam);
      const hk = new T.Mesh(new T.TorusGeometry(0.1, 0.028, 6, 14), metal); hk.position.set(HOOK_X, 0.12, 0); lev.add(hk);
      const nib = new T.Mesh(new T.ConeGeometry(0.06, 0.3, 8), metal); nib.rotation.z = -Math.PI / 2; nib.position.set(5.2, 0, 0); lev.add(nib);
      const piv = new T.Mesh(new T.CylinderGeometry(0.17, 0.17, 0.4, 12), metal); piv.rotation.x = Math.PI / 2; piv.position.copy(PIV); S.add(piv);
      const pst = new T.Mesh(new T.CylinderGeometry(0.11, 0.14, 1.5, 12), metal); pst.position.set(2.2, -4.72, 0.1); S.add(pst);
      ctx.hookX = HOOK_X;

      // опушен барабан: сажди, писецът оставя светла следа (както в класическия практикум)
      const cvK = document.createElement("canvas"); cvK.width = 1024; cvK.height = 256;
      const kx = cvK.getContext("2d"); kx.fillStyle = "#17171b"; kx.fillRect(0, 0, 1024, 256);
      const tex = new T.CanvasTexture(cvK); tex.wrapS = T.RepeatWrapping; tex.encoding = T.sRGBEncoding;
      const drum = new T.Mesh(new T.CylinderGeometry(1.55, 1.55, 2.8, 44, 1, true),
        new T.MeshStandardMaterial({ map: tex, color: 0xffffff, roughness: 0.88, metalness: 0.04, side: T.DoubleSide }));
      drum.position.set(8.9, -3.5, 0.15); drum.rotation.x = Math.PI / 2; S.add(drum);
      [-1.42, 1.42].forEach(dz => { const cp = new T.Mesh(new T.CylinderGeometry(1.36, 1.36, 0.12, 44), dmet);
        cp.position.set(8.9, -3.5, 0.15 + dz); cp.rotation.x = Math.PI / 2; S.add(cp); });
      const spin = new T.Mesh(new T.CylinderGeometry(0.1, 0.12, 2.2, 12), dmet); spin.position.set(8.9, -4.6, 0.15); S.add(spin);
      ctx.drum = drum; ctx.kx = kx; ctx.tex = tex; ctx.px = 0;

      /* ---------- нерв и електроди ---------- */
      const V = (x, y, z) => g.put(new T.Vector3(x, y, z));
      const nMat = new T.MeshPhysicalMaterial({ color: LIN(T, HEX.nerve), roughness: 0.45, clearcoat: 0.6, clearcoatRoughness: 0.3 });
      // свободният край лежи върху двата електрода, после нервът влиза в бедрото към коляното
      const NP = [new T.Vector3(-2.55, -2.8, -0.95), new T.Vector3(-2.32, -2.2, -1.25), new T.Vector3(-1.85, -1.5, -1.5),
                  new T.Vector3(-1.1, -0.55, -1.45), new T.Vector3(-0.3, 0.1, -1.2), new T.Vector3(0.9, 0.1, -1.05),
                  new T.Vector3(2.0, 0.18, -0.78), new T.Vector3(2.85, 0.3, -0.42), new T.Vector3(3.55, 0.44, 0.22)];
      const nerve = tube(T, NP, 0.075, nMat, 72); S.add(nerve); ctx.nerve = nerve;
      ctx.nCurve = new T.CatmullRomCurve3(NP);
      // далечен електрод (≈40 mm по нерва до мускула) и близък (≈10 mm)
      ctx.eU = [0.12, 0.80];
      ctx.elec = ctx.eU.map(u => {
        const gp = new T.Group(); S.add(gp); gp.position.copy(ctx.nCurve.getPoint(u));
        [-0.15, 0.15].forEach(d => { const h = new T.Mesh(new T.TorusGeometry(0.13, 0.032, 6, 14, Math.PI), metal); h.position.x = d; h.rotation.y = Math.PI / 2; gp.add(h); });
        const w = new T.Mesh(new T.CylinderGeometry(0.035, 0.035, 1.2, 8), metal); w.position.set(0, -0.62, -0.2); gp.add(w);
        return gp;
      });
      const estd = new T.Mesh(new T.BoxGeometry(1.5, 0.25, 0.9), dark);
      estd.position.set(-2.1, -3.6, -1.35); S.add(estd);
      // точков електрод върху мускула (site 2)
      const me = new T.Group(); S.add(ctx.mElec = me);
      const tip = new T.Mesh(new T.ConeGeometry(0.12, 0.6, 10), metal); tip.rotation.z = Math.PI / 2; me.add(tip);
      const ms = new T.Mesh(new T.CylinderGeometry(0.05, 0.05, 2.2, 8), metal); ms.position.set(1.4, 0.6, 0); ms.rotation.z = -0.5; me.add(ms);
      me.position.set(3.1, -1.0, 0.75); me.visible = false;

      /* ---------- искра при дразнене ---------- */
      const spark = new T.Mesh(new T.SphereGeometry(0.19, 12, 10),
        new T.MeshBasicMaterial({ color: LIN(T, HEX.spark), transparent: true, opacity: 0 }));
      S.add(spark); ctx.spark = spark;
      const endp = new T.Mesh(new T.SphereGeometry(0.26, 12, 10),
        new T.MeshBasicMaterial({ color: LIN(T, HEX.ca), transparent: true, opacity: 0 }));
      S.add(endp); ctx.endp = endp; endp.position.copy(g.put(g.P.clone()));

      /* ---------- конец от ахилесовото сухожилие към лоста ---------- */
      ctx.achil = g.put(g.D.clone());
      const thr = new T.Mesh(new T.CylinderGeometry(0.035, 0.035, 1, 6),
        new T.MeshBasicMaterial({ color: LIN(T, HEX.thread) })); S.add(thr); ctx.thread = thr;

      /* ---------- крайникът ---------- */
      const simple = () => {                        // „Опростен“: схема от кости и вретено
        const grp = new T.Group(); S.add(grp); ctx.limb = grp;
        const bm = new T.MeshPhysicalMaterial({ color: LIN(T, HEX.bone), roughness: 0.52, clearcoat: 0.3 });
        const seg = (a, b, r) => { const p = g.put(a), q = g.put(b), m = new T.Mesh(new T.CylinderGeometry(r, r, p.distanceTo(q), 12), bm);
          m.position.copy(p).lerp(q, 0.5); m.quaternion.setFromUnitVectors(new T.Vector3(0, 1, 0), q.clone().sub(p).normalize()); grp.add(m); };
        seg(g.H, g.K, 0.17); seg(g.K, g.A, 0.14); seg(g.A, new T.Vector3(-6, -44, 6), 0.1);
        const P = g.put(g.P), D = g.put(g.D), L = P.distanceTo(D);
        const sp = new T.Mesh(new T.SphereGeometry(1, 20, 14), muscleMat(T, g, HEX.musc));
        sp.scale.set(0.52, L / 2, 0.52); sp.position.copy(P).lerp(D, 0.5);
        sp.quaternion.setFromUnitVectors(new T.Vector3(0, 1, 0), D.clone().sub(P).normalize());
        grp.add(sp); ctx.simpleMusc = sp; ctx.ready = 1;
      };

      const real = (typeof MK === "undefined" || MK.real !== false) && window.ORG;
      if (!real) simple();
      else ORG.load("frogleg", { roughness: 0.6, variation: 0.1 }).then(o => {
        if (G.dead) return;
        // p → MM · Q · (p − H): вътрешна група мести, външната върти и мащабира
        const inner = new T.Group(); inner.position.copy(g.H).multiplyScalar(-1); inner.add(o);
        const grp = new T.Group(); grp.quaternion.copy(g.Q); grp.scale.setScalar(MM); grp.add(inner);
        S.add(grp); ctx.limb = grp;
        o.traverse(m => {
          if (!m.isMesh) return;
          m.geometry.computeVertexNormals();
          const n = m.name || (m.parent && m.parent.name) || "";
          if (n.indexOf("b_") === 0) m.material = new T.MeshPhysicalMaterial({ color: LIN(T, HEX.bone), roughness: 0.5, clearcoat: 0.35, clearcoatRoughness: 0.35, metalness: 0 });
          else { const hero = n === "m_plantaris"; const mm = muscleMat(T, g, hero ? HEX.muscHi : HEX.musc);
            if (!hero) mm.userData.uS = { value: 0 }; m.material = mm; if (hero) ctx.muscMats.push(mm); ctx.parts[n] = m; }
        });
        ctx.ready = 1;
        if (window.ORG && ORG.credit) ORG.credit(wrap, ["frogleg"]);
      }).catch(() => { if (!G.dead) simple(); });

      window.__frogctx = ctx;
      return ctx;
    }, (ctx, dt) => {
      const { G, T, g } = ctx, s = getState() || {};
      const F = Math.max(0, Math.min(1, s.F || 0));
      const sh = 0.19 * F;                                           // скъсяване до 19 % при максимална сила (изотонично)

      /* мускулът */
      ctx.muscMats.forEach(m => { m.userData.uS.value = sh; });
      if (ctx.simpleMusc) { const m = ctx.simpleMusc.material; if (m.userData.uS) m.userData.uS.value = sh; }

      /* конецът и лостът: ахилесовият край се вдига с мускула */
      const ach = ctx.achil.clone().addScaledVector(g.axis.clone().applyQuaternion(g.Q).multiplyScalar(MM), -sh * g.len);
      const ang = Math.min(0.46, F * 0.46);
      if (ctx.lever) ctx.lever.rotation.z = ang;
      const hk = new T.Vector3(ctx.hookX, 0, 0).applyAxisAngle(new T.Vector3(0, 0, 1), ang).add(ctx.lever.position);
      const d = hk.clone().sub(ach), L = d.length();
      ctx.thread.position.copy(ach).lerp(hk, 0.5); ctx.thread.scale.y = L;
      ctx.thread.quaternion.setFromUnitVectors(new T.Vector3(0, 1, 0), d.normalize());

      /* електроди: кой е активен */
      const site = s.site | 0;
      ctx.elec.forEach((e, i) => { e.visible = site !== 2; e.children.forEach(c => c.material === c.material); });
      ctx.mElec.visible = site === 2;

      /* импулс по нерва, синапс и искра */
      const age = (s.t != null && s.tStim != null) ? s.t - s.tStim : 9;
      // истинските стойности са в милисекунди; за да се види пътят на импулса, показваме го
      // поне 0,22 s реално време (числата в статистиките и на кривата остават истинските)
      const spd = (window.__frogSpeed ? window.__frogSpeed() : 0.12), vis = 0.22 * spd;
      const tC = Math.max((s.tCond_ms || 0) / 1000, vis), tS = (s.tSyn_ms || 0) / 1000,
            tE = Math.max((s.tEC_ms || 0) / 1000, vis * 0.6);
      ctx.spark.material.opacity = age < tC * 0.25 + 0.0008 ? 1 : Math.max(0, 1 - age / 0.004);
      const u0 = ctx.eU[site === 1 ? 1 : 0];
      ctx.spark.position.copy(site === 2 ? ctx.mElec.position : ctx.nCurve.getPoint(u0));
      if (site !== 2 && s.cond && age >= 0 && age <= tC) {
        const u = u0 + (1 - u0) * (tC > 0 ? age / tC : 1);
        ctx.spark.position.copy(ctx.nCurve.getPoint(Math.min(1, u)));
        ctx.spark.material.opacity = 1;
      }
      const inSyn = age > tC && age < tC + tS + tE;
      ctx.endp.material.opacity = inSyn ? 0.85 * Math.min(1, (s.epp || 0) / 70) : Math.max(0, (ctx.endp.material.opacity || 0) - dt * 4);
      ctx.endp.scale.setScalar(1 + 0.5 * ctx.endp.material.opacity);

      /* кимограф: барабанът се върти, писецът чертае силата */
      const rot = dt * 0.55; ctx.drum.rotation.y -= rot; ctx.drumA += rot;
      const W = 1024, Hc = 256, x = (ctx.px = (ctx.px + rot / (2 * Math.PI) * W) % W);
      const k = ctx.kx; k.fillStyle = "#17171b"; k.fillRect(x, 0, 26, Hc);
      k.fillStyle = "#43454d"; k.fillRect(x, Hc - 18, 26, 1);
      const y = Hc - 18 - F * (Hc - 38);
      k.fillStyle = "#ffffff"; k.fillRect(x, y - 2, 3, 4);
      if (age < 0.004) { k.fillStyle = "#f76707"; k.fillRect(x, Hc - 16, 2, 13); }
      ctx.tex.needsUpdate = true;

      const V3 = (a, b, c) => new T.Vector3(a, b, c);
      G.render([
        [EN("n. ischiadicus"), ctx.nCurve.getPoint(0.45).clone().add(V3(0, -0.55, -0.3))],
        [site === 2 ? EN("електрод") : EN("електроди"), (site === 2 ? ctx.mElec.position : ctx.nCurve.getPoint(ctx.eU[site === 1 ? 1 : 0])).clone().add(V3(-0.1, 0.8, 0))],
        [EN("m. gastrocnemius"), ach.clone().lerp(ctx.endp.position, 0.45).add(V3(0.95, 0, 0))],
        [EN("кимограф"), ctx.drum.position.clone().add(V3(0, 1.9, 0))]
      ]);
    }, { lowhq: true });
    return ctrl && ctrl.stop ? () => ctrl.stop() : () => {};
  }

  window.FROG3D = { mount, HEX };
})();
