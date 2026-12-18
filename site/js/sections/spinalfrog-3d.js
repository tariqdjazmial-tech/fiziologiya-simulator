/* ===== spinalfrog-3d: 3D на опита със спинална жаба (флексорен рефлекс при електростимулация на кожата) =====
   Само рендерира: чете getState() всеки кадър и мапва променливите към движение.
   Модел: m/org_spinalfrog.txt — фотограметричен скан на препарат („Leopard Frog - Undissected“, Bill Ryerson, CC BY 4.0),
   олекотен и снабден с тегла за 13 кости от design/tools/spinalfrog.py. Координати на модела в cm:
   x — надясно, y — към главата, z — към гърба; началото е между тазобедрените стави; дъската е на z = extras.floor.
   Ставите се въртят само около оста z (жабата лежи по корем, крайниците се движат в равнината на дъската).
   Съответствие: Fi → свиване на дразнения (десен) заден крайник · Fc → отговор на левия · Ff → предните крайници ·
   E → общ екстензорен гърч (стрихнин) · cRel → светене над гръбначния мозък (сумация спрямо прага) · tStim → искра и импулс по крака. */
(function () {
  "use strict";
  const EN = bg => (typeof window.T === "function" ? window.T(bg) : bg);
  const HEX = { metal: 0x9aa1a8, board: 0x15171c, wax: 0x1b1e24, wireA: 0xc92a2a, wireB: 0x4c6ef5, spark: 0xf76707, epsp: 0x74c0fc,
                cotton: 0xdcdfe6, simple: 0x6d595f, handle: 0x23262d };
  const D2R = Math.PI / 180;
  /* целеви ъгли на сегментите (градуси от „назад“ към встрани), както в spinalfrog.py */
  const POSE = {
    R: { flex: { thigh: 78, shank: -66, tarsus: 30, foot: -10 }, ext: { thigh: 12, shank: 2, tarsus: 8, foot: 10 } },
    L: { flex: { thigh: 84, shank: -70, tarsus: 34, foot: -18 }, ext: { thigh: 58, shank: -40, tarsus: 14, foot: -4 } }
  };
  const ARM = { arm: 20, fore: 30 };                 // предни крайници: прибиране към гърдите

  function mount(sel, getState) {
    if (!window.mk3DView || !window.make3D) return () => {};
    const wrap = typeof sel === "string" ? document.querySelector(sel) : sel;
    if (!wrap) return () => {};
    const lowgpu = !!window.LOWGPU;
    let CTX = null; const KEEP = new Set(wrap.children);
    const ctrl = window.mk3DView(sel, () => {
      const G = window.make3D(wrap, { r: 29, th: 0.62, phi: 0.82, target: [0.9, -0.6, 1.9], fov: 33, hq: true });
      const T = G.T, S = G.scene;
      const ctx = { G, T, ready: 0, bones: null, B: null, bind: {}, wires: [], tmp: [new T.Vector3(), new T.Vector3(), new T.Vector3(), new T.Vector3()], tr: 0 };
      if (window.ORG && ORG.env) ORG.env(G);
      const R = new T.Group(); R.rotation.x = -Math.PI / 2; S.add(R); ctx.R = R;   // модел (x, y, z) → свят (x, z, −y)
      const metal = new T.MeshPhysicalMaterial({ color: LIN(T, HEX.metal), roughness: 0.34, metalness: 0.85, envMapIntensity: 1.1 });
      const dark = new T.MeshStandardMaterial({ color: LIN(T, HEX.board), roughness: 0.9, metalness: 0, envMapIntensity: 0.1 });
      ctx.mats = [metal, dark];

      function build(LM, skin) {
        const B = LM.bones, FL = LM.floor;
        ctx.B = B; ctx.LM = LM;
        /* ---------- препаровъчна дъска ---------- */
        const wax = new T.MeshStandardMaterial({ color: LIN(T, HEX.wax), roughness: 0.82, metalness: 0, envMapIntensity: 0.25 }); ctx.mats.push(wax);
        const tray = new T.Mesh(new T.BoxGeometry(13.5, 21.5, 0.5), wax); tray.position.set(0.3, -1.6, FL - 0.27); R.add(tray);
        const rim = new T.Mesh(new T.BoxGeometry(14.5, 22.5, 0.9), dark); rim.position.set(0.3, -1.6, FL - 0.62); R.add(rim);
        /* ---------- скелет ---------- */
        const bones = B.map(b => { const o = new T.Bone(); o.name = b.n; return o; });
        B.forEach((b, i) => { const p = b.p < 0 ? [0, 0, 0] : B[b.p].a; bones[i].position.set(b.a[0] - p[0], b.a[1] - p[1], b.a[2] - p[2]); if (b.p >= 0) bones[b.p].add(bones[i]); });
        B.forEach(b => { ctx.bind[b.n] = Math.atan2(b.b[0] - b.a[0], -(b.b[1] - b.a[1])) / D2R; });
        ctx.bones = bones; ctx.idx = {}; B.forEach((b, i) => { ctx.idx[b.n] = i; });
        if (skin) {
          const mat = new T.MeshPhysicalMaterial({ map: skin.material.map, skinning: true, roughness: 0.62, metalness: 0, clearcoat: lowgpu ? 0 : 0.12,
            clearcoatRoughness: 0.5, side: T.DoubleSide, envMapIntensity: 0.45 });
          // вътрешната страна на кожата (вижда се само в сгъвките) е в сянка
          mat.onBeforeCompile = sh => { sh.fragmentShader = sh.fragmentShader.replace("#include <map_fragment>", "#include <map_fragment>\n {float l=dot(diffuseColor.rgb,vec3(0.3,0.59,0.11));diffuseColor.rgb=mix(diffuseColor.rgb,vec3(l),0.2);} if(!gl_FrontFacing) diffuseColor.rgb*=0.3;"); };
          const sm = new T.SkinnedMesh(skin.geometry, mat); sm.frustumCulled = false; sm.add(bones[0]); R.add(sm); R.updateMatrixWorld(true);
          sm.bind(new T.Skeleton(bones)); ctx.mesh = sm; ctx.mats.push(mat);
        } else {                                       // „Опростен“: схема от сегменти върху същия скелет
          const sm = new T.MeshPhysicalMaterial({ color: LIN(T, HEX.simple), roughness: 0.6, clearcoat: lowgpu ? 0 : 0.25 }); ctx.mats.push(sm);
          const holder = new T.Group(); holder.add(bones[0]); R.add(holder);
          const RAD = { thigh: 0.62, shank: 0.42, tarsus: 0.26, foot: 0.3, arm: 0.34, fore: 0.3 };
          B.forEach((b, i) => {
            if (b.p < 0) return; const d = new T.Vector3(b.b[0] - b.a[0], b.b[1] - b.a[1], b.b[2] - b.a[2]), L = d.length(), r = RAD[b.n.slice(0, -1)] || 0.3;
            const m = new T.Mesh(new T.CylinderGeometry(r * 0.72, r, L, 12), sm); m.position.copy(d).multiplyScalar(0.5);
            m.quaternion.setFromUnitVectors(new T.Vector3(0, 1, 0), d.clone().normalize()); bones[i].add(m);
            const j = new T.Mesh(new T.SphereGeometry(r * 1.02, 12, 10), sm); bones[i].add(j);
            if (b.n.indexOf("foot") === 0 || b.n.indexOf("fore") === 0) { const e = new T.Mesh(new T.SphereGeometry(r * 1.25, 12, 8), sm); e.scale.set(1.2, 1.5, 0.45); e.position.copy(d); bones[i].add(e); }
          });
          const body = new T.Mesh(new T.SphereGeometry(1, 24, 16), sm); body.scale.set(1.75, 3.5, 1.2); body.position.set(0, 3.4, -0.1); bones[0].add(body);
          const head = new T.Mesh(new T.SphereGeometry(1, 20, 14), sm); head.scale.set(1.3, 1.25, 0.85); head.position.set(0, 6.0, -0.05); bones[0].add(head);
          R.updateMatrixWorld(true);
        }
        const bone = n => bones[ctx.idx[n]], rel = (n, p) => { const a = B[ctx.idx[n]].a; return new T.Vector3(p[0] - a[0], p[1] - a[1], p[2] - a[2]); };

        /* ---------- електроди: две щипки върху кожата, гъвкави проводници към клемите ---------- */
        const term = new T.Mesh(new T.BoxGeometry(2.4, 1.3, 0.8), dark); term.position.set(5.0, -5.6, FL + 0.4); R.add(term);
        ctx.posts = [-0.6, 0.6].map(dx => { const p = new T.Mesh(new T.CylinderGeometry(0.16, 0.16, 0.7, 12), metal); p.rotation.x = Math.PI / 2; p.position.set(5.0 + dx, -5.6, FL + 1.1); R.add(p); return p; });
        const wm = [HEX.wireA, HEX.wireB].map(c => { const m = new T.MeshStandardMaterial({ color: LIN(T, c), roughness: 0.55, metalness: 0.1 }); ctx.mats.push(m); return m; });
        const segG = new T.CylinderGeometry(0.035, 0.035, 1, 6);
        const toe = LM.toeR, footA = B[ctx.idx.footR].a, footB = B[ctx.idx.footR].b, shA = B[ctx.idx.shankR].a, shB = B[ctx.idx.shankR].b;
        const mid = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
        const P1 = mid(footA, footB, 0.72), P2 = mid(shA, shB, 0.55); P1[2] += 0.28; P2[2] += 0.62;
        ctx.clips = [["footR", P1], ["shankR", P2]].map(([bn, p], ci) => {
          const g = new T.Group(); g.position.copy(rel(bn, p)); bone(bn).add(g);
          [-0.14, 0.14].forEach(dx => { const c = new T.Mesh(new T.SphereGeometry(0.1, 10, 8), metal); c.position.set(dx, 0, 0); g.add(c); });
          const w = [0, 1].map(k => { const segs = []; for (let i = 0; i < 10; i++) { const m = new T.Mesh(segG, wm[k]); R.add(m); segs.push(m); } return segs; });
          return { g, w, dx: [-0.14, 0.14] };
        });
        /* ---------- искра при стимула, импулс по дъгата, сумация над гръбначния мозък ---------- */
        const glow = (c, r) => new T.Mesh(new T.SphereGeometry(r, 14, 10), new T.MeshBasicMaterial({ color: LIN(T, c), transparent: true, opacity: 0, depthWrite: false }));   // плътен цвят: адитивното смесване върху светла кожа избива към жълто
        const halo = () => {                                    // мек ореол над гърба (сумацията спрямо прага)
          const cv = document.createElement("canvas"); cv.width = cv.height = 64; const g = cv.getContext("2d"), gr = g.createRadialGradient(32, 32, 2, 32, 32, 31);
          gr.addColorStop(0, "rgba(255,255,255,1)"); gr.addColorStop(0.45, "rgba(255,255,255,.45)"); gr.addColorStop(1, "rgba(255,255,255,0)"); g.fillStyle = gr; g.fillRect(0, 0, 64, 64);
          const tx = new T.CanvasTexture(cv), sp = new T.Sprite(new T.SpriteMaterial({ map: tx, color: LIN(T, HEX.epsp), transparent: true, opacity: 0, depthWrite: false, depthTest: false }));
          ctx.haloTex = tx; return sp; };
        ctx.spark = [glow(HEX.spark, 0.3), glow(HEX.spark, 0.3)]; ctx.spark.forEach(m => R.add(m));
        ctx.aff = glow(HEX.spark, 0.2); R.add(ctx.aff);
        ctx.eff = [glow(HEX.spark, 0.2), glow(HEX.spark, 0.2)]; ctx.eff.forEach(m => R.add(m));
        ctx.cordP = new T.Vector3(0, 1.7, 1.12);
        ctx.cord = halo(); ctx.cord.position.copy(ctx.cordP); R.add(ctx.cord);
        ctx.cEpsp = new T.Color(LIN(T, HEX.epsp)); ctx.cHot = new T.Color(LIN(T, HEX.spark));
        /* ---------- вмешателства: тампон с прокаин върху бедрото, сонда в гръбначния канал ---------- */
        const cot = new T.Mesh(new T.SphereGeometry(0.42, 14, 10), new T.MeshStandardMaterial({ color: LIN(T, HEX.cotton), roughness: 0.95 }));
        cot.scale.set(1.25, 0.9, 0.55); const cp = mid(B[ctx.idx.thighR].a, B[ctx.idx.thighR].b, 0.5); cp[2] += 0.85; cot.position.copy(rel("thighR", cp)); bone("thighR").add(cot); ctx.cotton = cot;
        const pr = new T.Group(); R.add(pr); ctx.probe = pr;
        const nd = new T.Mesh(new T.CylinderGeometry(0.045, 0.03, 2.6, 8), metal); nd.position.y = 1.3; pr.add(nd);
        const hd = new T.Mesh(new T.CylinderGeometry(0.16, 0.14, 1.8, 10), new T.MeshStandardMaterial({ color: LIN(T, HEX.handle), roughness: 0.7 })); hd.position.y = 3.5; pr.add(hd);
        pr.position.set(0, 5.3, 1.0); pr.rotation.x = 1.0; pr.visible = false; cot.visible = false;
        ctx.ready = 1;
      }

      const real = (typeof MK === "undefined" || MK.real !== false) && window.ORG && ORG.warm;
      const loadLM = () => ORG.warm("spinalfrog").then(gl => { let m = null; gl.scene.traverse(o => { if (o.isMesh && !m) m = o; }); return m; });
      if (window.ORG && ORG.warm) loadLM().then(m => {
        if (G.dead || !m) return; build(m.userData, real ? m : null);
        if (real && ORG.credit) ORG.credit(wrap, ["spinalfrog"]);
      }).catch(e => { console.warn("spinalfrog-3d", e && e.message); if (!G.dead && typeof show3DError === "function") show3DError(wrap, e); });   // иначе капакът за зареждане чака предпазителя и остава празен прозорец
      window.__sfctx = ctx;
      CTX = ctx;
      return ctx;
    }, (ctx, dt) => {
      const { G, T } = ctx; if (!ctx.ready) { G.render([]); return; }
      const s = getState() || {}, p = s.p || {}, B = ctx.B, bones = ctx.bones, c01 = x => Math.max(0, Math.min(1, x || 0));
      const Fi = c01(s.Fi), Fc = c01(s.Fc), Ff = c01(s.Ff), E = c01(s.E);
      ctx.tr += dt; const trem = E > 0.2 ? Math.sin(ctx.tr * 2 * Math.PI * 11) * 1.5 * E : 0;      // тетанично треперене при гърча

      /* ---------- поза: ъгъл на всеки сегмент = покой + свиване + разгъване ---------- */
      const world = { trunk: 0 };
      for (let i = 1; i < B.length; i++) {
        const b = B[i], side = b.n.slice(-1), key = b.n.slice(0, -1), sg = side === "R" ? 1 : -1, a0 = ctx.bind[b.n] * sg; let a = a0;
        if (POSE[side] && POSE[side].flex[key] != null) {
          const f = side === "R" ? Fi : Fc;
          a = a0 + f * (POSE[side].flex[key] - a0) + E * (POSE[side].ext[key] - a0) + (key === "thigh" || key === "shank" ? trem * (key === "thigh" ? 1 : -1) : 0);
        } else if (ARM[key] != null) a = a0 + Math.max(Ff, E) * ARM[key] + trem * 0.6;
        const w = (a - a0) * sg * D2R; world[b.n] = w; bones[i].rotation.z = w - world[B[b.p].n];
      }
      ctx.R.updateMatrixWorld(true);
      const inv = ctx.inv || (ctx.inv = new T.Matrix4()); inv.copy(ctx.R.matrixWorld).invert();
      const toR = (obj, out) => obj.getWorldPosition(out).applyMatrix4(inv);                        // позиция в координатите на модела
      const jp = (n, out) => toR(bones[ctx.idx[n]], out);

      /* ---------- проводници: дъга от щипката до клемата ---------- */
      const two = (p.site | 0) === 1, [a, b, m, q] = ctx.tmp;
      ctx.clips.forEach((cl, ci) => {
        const on = ci === 0 || two; cl.g.visible = on;
        cl.w.forEach((segs, k) => {
          cl.g.children[k].getWorldPosition(a).applyMatrix4(inv); b.copy(ctx.posts[k].position); b.z += 0.3;
          m.copy(a).lerp(b, 0.5); m.z += 1.5 + ci * 0.5;
          let px = a.x, py = a.y, pz = a.z;
          for (let i = 0; i < segs.length; i++) {
            const t = (i + 1) / segs.length, u = 1 - t, x = u * u * a.x + 2 * u * t * m.x + t * t * b.x, y = u * u * a.y + 2 * u * t * m.y + t * t * b.y, z = u * u * a.z + 2 * u * t * m.z + t * t * b.z;
            const sg = segs[i]; sg.visible = on; q.set(x - px, y - py, z - pz); const L = q.length();
            sg.position.set((x + px) / 2, (y + py) / 2, (z + pz) / 2); sg.scale.y = L; sg.quaternion.setFromUnitVectors(T.Object3D.DefaultUp, q.multiplyScalar(1 / (L || 1)));
            px = x; py = y; pz = z;
          }
        });
      });

      /* ---------- стимул, импулс, сумация ---------- */
      const age = (s.t != null && s.tStim != null) ? s.t - s.tStim : 9, blocked = (p.drug | 0) === 2, dead = (p.drug | 0) === 3;
      ctx.spark.forEach((sp, ci) => { const on = (ci === 0 || two) && age >= 0 && age < 0.06; sp.material.opacity = on ? 0.95 * (1 - age / 0.06) : 0;
        if (on) { ctx.clips[ci].g.getWorldPosition(sp.position).applyMatrix4(inv); sp.scale.setScalar(0.7 + 6 * age); } });
      // аферентният залп: стъпало → глезен → коляно → тазобедрена става → гръбначен мозък (забавен, за да се вижда)
      const TA = 0.085, ua = age / TA;
      if (age >= 0 && ua < 1 && (s.A > 0 || blocked)) {
        const path = ["footR", "tarsusR", "shankR", "thighR"], lim = blocked ? 0.62 : 1, u = Math.min(ua, lim) * 4;   // прокаинът спира залпа в бедрото
        const k = Math.min(3, Math.floor(u)), f = u - k; jp(path[k], a); if (k < 3) jp(path[k + 1], b); else b.copy(ctx.cordP);
        ctx.aff.position.copy(a).lerp(b, f); ctx.aff.position.z += 0.5; ctx.aff.material.opacity = ua > lim ? 0 : 0.95;
      } else ctx.aff.material.opacity = 0;
      // еферентните залпове към отговарящите крайници
      const ph = (ctx.tr * 5) % 1;
      [["R", Math.max(Fi, E)], ["L", Math.max(Fc, E)]].forEach(([sd, act], i) => {
        const e = ctx.eff[i]; if (act < 0.04 || (s.rF || 0) + (s.rE || 0) <= 0) { e.material.opacity = 0; return; }
        jp("thigh" + sd, a); jp("shank" + sd, b); if (ph < 0.4) e.position.copy(ctx.cordP).lerp(a, ph / 0.4); else e.position.copy(a).lerp(b, (ph - 0.4) / 0.6);
        e.position.z += 0.5; e.material.opacity = 0.9;
      });
      const cr = dead ? 0 : Math.max(0, s.cRel || 0);
      ctx.cord.material.opacity = Math.min(0.9, 0.85 * Math.min(cr, 1) + 0.05); if (cr <= 0.001) ctx.cord.material.opacity = 0;
      ctx.cord.material.color.copy(cr >= 1 ? ctx.cHot : ctx.cEpsp); ctx.cord.scale.setScalar(1.5 + 1.1 * Math.min(cr, 2));
      ctx.cotton.visible = blocked; ctx.probe.visible = dead;

      /* ---------- надписи ---------- */
      const W = v => v.clone().applyMatrix4(ctx.R.matrixWorld), L = [];
      ctx.clips[0].g.getWorldPosition(a); L.push([EN("електроди"), a.clone().add(new T.Vector3(1.1, 0.9, 0.4))]);
      L.push([EN("гръбначен мозък"), W(new T.Vector3(-1.9, 2.2, 1.9))]);
      bones[ctx.idx.thighR].getWorldPosition(b); bones[ctx.idx.shankR].getWorldPosition(m);
      L.push([blocked ? EN("прокаин върху нерва") : EN("n. ischiadicus"), b.clone().lerp(m, 0.5).add(new T.Vector3(2.6, 1.5, -0.9))]);
      if (dead) L.push([EN("сонда"), W(new T.Vector3(1.6, 6.6, 3.9))]);
      if (E > 0.3) L.push([EN("екстензорен гърч"), W(new T.Vector3(-4.6, -7.6, 0.6))]);
      G.render(L);
    }, { lowhq: true });
    /* 12.2026: mk3DView връща самата функция за спиране (не обект със .stop), а make3D-обектът тук е ctx.G (не ctx.g) —
       затова досега сцената не се спираше и WebGL контекстът не се освобождаваше при излизане от темата. */
    return () => {
      try { if (typeof ctrl === "function") ctrl(); else if (ctrl && ctrl.stop) ctrl.stop(); } catch (e) { }
      const G = CTX && CTX.G; CTX = null;
      if (G && G.dispose) { try { G.dispose(); } catch (e) { } }
      try { [...wrap.children].forEach(n => { if (!KEEP.has(n)) n.remove(); }); } catch (e) { }
    };
  }

  window.SFROG3D = { mount, HEX };
})();
