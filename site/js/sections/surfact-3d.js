/* surfact-3d.js — 3D за темата „Сърфактант и закон на Лаплас“ (SEC3D.surfact).
   Четири нива, всички от истински или изваяни модели:
   • acinus — „Alveoli Model“ (odesypt, Sketchfab, CC BY 4.0; design/tools/sculpt/surf_alv.py): бронхиола, три торбички,
              артериоли и венули. Всяка торбичка се свива поотделно по обема на своя клас от модела (s.A[k].v) във върховия
              шейдър; спадналите са по-тъмни, хиалинните мембрани ∝ 1 − fo; CPAP стрелки и капки сърфактант (етап 7);
   • pair   — две изваяни алвеоли с капилярна мрежа (surf_alv1.py) на общ ход: размер ∝ rA, rB; пръстен около отвора ∝ PA, PB;
              точки филм по вътрешната повърхност ∝ xA, xB; стрелка за въздуха ∝ промяната на VL;
   • wall   — срез на алвеоларната стена (surf_wall.py, 1 единица = 2 µm): клетки I и II тип, ядра, хипофаза, капиляри с
              еритроцити (m/cell_rbc); ламеларните телца се изхвърлят с честота ∝ SF;
   • film   — монослой DPPC върху хипофазата (1 единица = 1 nm): разстоянието между молекулите ∝ 1/√xB, опашките се изправят
              при свиване; SP-B (PDB 1SSZ) и SP-C (PDB 1SPF), резервоар от двоен слой под филма.
   3D само чете getState(); не смята физиология. */
(function () {
  const ID = "surfact";
  const EN = (window.__EN = window.__EN || {}), L = (bg, en) => { if (en) EN[bg] = en; return bg; };
  const tr = s => (window.PHYS_LANG === "en" && EN[s]) || s;
  const fx = (x, d) => (Number.isFinite(x) ? x.toFixed(d || 0) : "—").replace(".", window.PHYS_LANG === "en" ? "." : ",").replace("-", "−");
  const cl = (x, a, b) => Math.min(b, Math.max(a, x)), fr = x => x - Math.floor(x), mix = (a, b, u) => a + (b - a) * u;
  const LOW = () => typeof LOWGPU !== "undefined" && !!LOWGPU;
  const REAL = () => typeof MK === "undefined" || MK.real !== false;
  const RNG = seed => () => (seed = (seed * 1664525 + 1013904223) >>> 0) / 4294967296;
  const css = h => "#" + ("000000" + h.toString(16)).slice(-6);
  const lin = (T, h) => (typeof LIN === "function" ? LIN(T, h) : new T.Color(h).convertSRGBToLinear());
  const COL = { wall: 0xe099a3, art: 0xc7293a, vein: 0x5270cc, hya: 0xcf8fd9, atel: 0x8c5862, film: 0xff8787, A: 0xf76707, B: 0x4dabf7, air: 0xdee2e6,
    t2: 0xdea3c7, lb: 0xff8787, hypo: 0xbfdbfa, rbc: 0xc92a2a, nuc: 0x6b549e, head: 0xf0a39b, tail: 0xc48e8c, spb: 0x9775fa, spc: 0x339af0, water: 0xa5d8ff };

  const STAGES = [
    { badge: "1", short: L("Ацинус", "Acinus"), t: L("Ацинус: краят на дихателните пътища", "The acinus: the end of the airways"),
      d: L("Дихателната бронхиола се разклонява на алвеоларни ходове и торбички. Възрастният има ≈ 300 милиона алвеоли с радиус ≈ 100 µm и площ ≈ 70 m². При всяко вдишване торбичките се разширяват, а около тях минава капилярната мрежа.",
        "The respiratory bronchiole branches into alveolar ducts and sacs. An adult has ≈ 300 million alveoli with a radius of ≈ 100 µm and an area of ≈ 70 m². With each breath the sacs expand, and the capillary network runs around them.") },
    { badge: "2", short: L("Лаплас", "Laplace"), t: L("Закон на Лаплас: P = 2T/r", "Law of Laplace: P = 2T/r"),
      d: L("Повърхностното напрежение T свива всяка алвеола. Налягането, което я държи отворена, е P = 2T/r. При еднакво T малката алвеола има по-голямо налягане от голямата. Без сърфактант (T ≈ 50 mN/m) тя се изпразва в голямата.",
        "Surface tension T shrinks every alveolus. The pressure that keeps it open is P = 2T/r. With the same T, the small alveolus has a higher pressure than the large one. Without surfactant (T ≈ 50 mN/m) it empties into the large one.") },
    { badge: "3", short: L("Пневмоцит II", "Type II cell"), t: L("Пневмоцит II тип", "Type II pneumocyte"),
      d: L("Кубичните клетки II тип пазят сърфактанта в ламеларни телца и го изхвърлят в тънкия течен слой. Той е ≈ 90 % липиди (наполовина DPPC) и ≈ 10 % белтъци SP-A, SP-B, SP-C и SP-D. Тънките клетки I тип покриват ≈ 95 % от площта и стоят над капиляра.",
        "Cuboidal type II cells store surfactant in lamellar bodies and release it into the thin liquid layer. It is ≈ 90 % lipid (half of it DPPC) and ≈ 10 % proteins SP-A, SP-B, SP-C and SP-D. Thin type I cells cover ≈ 95 % of the area and lie over the capillary.") },
    { badge: "4", short: L("Филм", "Film"), t: L("Филмът при вдишване и издишване", "The film during inspiration and expiration"),
      d: L("DPPC образува слой с дебелина една молекула: главите са в течността, опашките — във въздуха. При издишване площта намалява, молекулите се сгъстяват и T пада почти до 0. При вдишване се раздалечават и T расте до ≈ 25 mN/m. SP-B и SP-C вкарват нови липиди във филма.",
        "DPPC forms a layer one molecule thick: the heads are in the liquid, the tails in the air. On expiration the area shrinks, the molecules crowd together and T falls almost to 0. On inspiration they spread apart and T rises to ≈ 25 mN/m. SP-B and SP-C insert new lipids into the film.") },
    { badge: "5", short: L("Стабилност", "Stability"), t: L("Стабилност и комплайънс", "Stability and compliance"),
      d: L("Малката алвеола свива филма си повече, затова T в нея е по-ниско и наляганията се изравняват: двете остават отворени. Сърфактантът удвоява комплайънса, намалява работата при вдишване и пази алвеолите сухи, защото намалява силата, която тегли течност от капилярите.",
        "The small alveolus compresses its film more, so its T is lower and the pressures even out: both stay open. Surfactant doubles compliance, lowers the work of inspiration and keeps the alveoli dry, because it reduces the force that pulls fluid out of the capillaries.") },
    { badge: "6", short: "RDS", t: L("Респираторен дистрес синдром", "Respiratory distress syndrome"),
      d: L("Преди 34-та седмица клетките II тип не правят достатъчно сърфактант. Пресет „Недоносено с RDS“: торбичките спадат при всяко издишване (ателектаза), по стените се отлагат хиалинни мембрани, кръвта минава покрай неотворени алвеоли и SaO₂ пада. Бебето диша бързо, със стенание и прибиране на гръдния кош.",
        "Before week 34 the type II cells do not make enough surfactant. Preset 'Preterm infant with RDS': the sacs collapse with every expiration (atelectasis), hyaline membranes form on the walls, blood flows past unopened alveoli and SaO₂ falls. The baby breathes fast, with grunting and chest retractions.") },
    { badge: "7", short: L("Лечение", "Treatment"), t: L("Лечение: стероиди, сърфактант, CPAP", "Treatment: steroids, surfactant, CPAP"),
      d: L("Кортикостероиди на майката преди раждането ускоряват узряването на клетките II тип. След раждането CPAP 5–8 cmH₂O държи алвеолите отворени в края на издишването, а сърфактант се дава направо в трахеята. Спадналите торбички се отварят, шънтът изчезва и работата на дишането пада.",
        "Corticosteroids given to the mother before birth speed up the maturation of type II cells. After birth, CPAP 5–8 cmH₂O keeps the alveoli open at the end of expiration, and surfactant is given straight into the trachea. The collapsed sacs open, the shunt disappears and the work of breathing falls.") }
  ];
  const LEVELS = ["acinus", "pair", "wall", "film", "pair", "acinus", "acinus"];
  const TX = {
    bronch: L("бронхиола", "bronchiole"), sac: L("алвеоларна торбичка", "alveolar sac"), art: L("артериола", "arteriole"), vein: L("венула", "venule"),
    atel: L("ателектаза", "atelectasis"), hya: L("хиалинни мембрани", "hyaline membranes"), cpap: L("CPAP налягане", "CPAP pressure"), drops: L("сърфактант (капки)", "surfactant (drops)"),
    wall: L("стена и капиляри", "wall and capillaries"), alvA: L("малка алвеола A", "small alveolus A"), alvB: L("голяма алвеола B", "large alveolus B"),
    duct: L("алвеоларен ход", "alveolar duct"), film: L("филм сърфактант", "surfactant film"), air: L("въздух", "air"),
    t2: L("пневмоцит II", "type II cell"), t1: L("пневмоцит I", "type I cell"), t1w: L("пневмоцит I и стена", "type I cell and wall"), lb: L("ламеларни телца", "lamellar bodies"),
    hypo: L("хипофаза", "hypophase"), rbc: L("еритроцит", "red blood cell"), cap: L("капиляр", "capillary"), nuc: L("ядра", "nuclei"),
    head: L("DPPC (глави)", "DPPC (heads)"), tail: L("опашки", "tails"), res: L("резервоар", "reservoir"),
    sVL: L("Обем на белите дробове", "Lung volume"), sOpen: L("Отворени алвеоли", "Open alveoli"), sR: L("Радиус A · B", "Radius A · B"), sP: L("Налягане A · B", "Pressure A · B"),
    sSF: L("Сърфактант", "Surfactant"), sTm: L("Средно T", "Mean T"), sTB: L("T в алвеола B", "T in alveolus B"), sX: L("Плътност на филма", "Film density"),
    sT: L("T в A · B", "T in A · B"), sC: L("Комплайънс", "Compliance"), sSa: L("SaO₂", "SaO₂"), sPeep: L("CPAP · SaO₂", "CPAP · SaO₂"),
    um: " µm", cm: " cmH₂O", mn: " mN/m", ml: " mL", mlc: " mL/cmH₂O"
  };
  const LEG = [
    [["wall", "wall", "box"], ["art", "art"], ["vein", "vein"]],
    [["A", "alvA"], ["B", "alvB"], ["film", "film"], ["wall", "wall", "box"], ["air", "air"]],
    [["t2", "t2", "box"], ["wall", "t1w", "box"], ["lb", "lb"], ["hypo", "hypo", "box"], ["rbc", "rbc"], ["nuc", "nuc"]],
    [["head", "head"], ["tail", "tail"], ["spb", "SP-B", "box"], ["spc", "SP-C", "box"], ["water", "hypo", "box"]],
    [["A", "alvA"], ["B", "alvB"], ["film", "film"], ["wall", "wall", "box"], ["air", "air"]],
    [["wall", "wall", "box"], ["atel", "atel", "box"], ["hya", "hya", "box"], ["art", "art"], ["vein", "vein"]],
    [["wall", "wall", "box"], ["film", "drops"], ["air", "cpap"], ["art", "art"], ["vein", "vein"]]
  ];
  const legend = i => LEG[i].map(r => [css(COL[r[0]]), tr(TX[r[1]] || r[1]), r[2]]);
  //            x     y     z     r    th     phi
  const foc = [[-0.4, 0.3, 0, 18.5, 0.3, 1.42], [0.1, 0.9, 0, 14, 0.0, 1.48], [0.4, -0.7, 0, 24, 0.5, 1.2], [0, -1.6, 0, 24, 0.5, 1.25],
    [0.1, 0.9, 0, 14, 0.3, 1.4], [1.0, 0.2, 0, 16.5, 0.45, 1.45], [-1.0, 0.5, 0, 18, -0.25, 1.42]];
  const mobile = [1.12, 1.15, 1.2, 1.15, 1.15, 1.12, 1.12], mobY = [1.4, 1.2, 2.0, 1.2, 1.2, 1.2, 1.4];   // телефон: по-далеч и обектът по-ниско (долу е текстът)
  const MOCK = () => ({ p: { SF: 100, dP: 2.5, PEEP: 0, Rm: 100, RR: 12, SAL: 0, FRC: 2300 }, t: 0, VL: 2300, rA: 57, rB: 125, PA: 4.2, PB: 2.8, TA: 11.9, TB: 17.4,
    xA: 1.25, xB: 1.14, vA: 1, vB: 1.2, fo: 1, SaO2: 98, C: 188, Tm: 15, A: [0.9, 0.95, 1, 1.05, 1.1, 1.2, 1.25, 1.3, 0.9, 1.25].map(v => ({ v })) });

  // торбичките на ацинуса (същите центрове като в surf_alv.py) → класове от популацията на модела (малки → големи)
  const SAC = [[2.08, 2.99, -0.21], [3.43, 0.14, -0.29], [1.84, -3.03, 0.31]], SACK = [0, 3, 6];
  const INLET = [-5.0, 2.9, 0.4], BRONCH = [INLET, [-4.0, 2.2, 0.3], [-3.0, 1.2, 0.3], [-2.0, 0.7, 0.35], [-0.8, 0.45, 0.3], [0.4, 0.4, 0.3]];

  // ---------- общи помощници ----------
  function pool(T, geo, mat, n) {   // InstancedMesh с begin/add/end; без заделяне на памет в кадъра
    const im = new T.InstancedMesh(geo, mat, n);
    im.frustumCulled = false;
    const m = new T.Matrix4(), q = new T.Quaternion(), p = new T.Vector3(), s = new T.Vector3(); let k = 0;
    im.count = 0;
    im.begin = () => { k = 0; };
    im.add = (x, y, z, sx, sy, sz, quat) => { if (k >= n || !(sx > 0.001)) return; p.set(x, y, z); s.set(sx, sy == null ? sx : sy, sz == null ? sx : sz); m.compose(p, quat || q, s); im.setMatrixAt(k++, m); };
    im.end = () => { im.count = k; im.instanceMatrix.needsUpdate = true; };
    return im;
  }
  const V3 = (T, x, y, z) => new T.Vector3(x, y, z);
  function fib(n) { const P = [], g = Math.PI * (3 - Math.sqrt(5)); for (let i = 0; i < n; i++) { const y = 1 - 2 * (i + 0.5) / n, r = Math.sqrt(1 - y * y); P.push([r * Math.cos(g * i), y, r * Math.sin(g * i)]); } return P; }

  // торбичките: алфата на цвета по върховете носи номер·64 + тегло·63 → атрибут aSW (номер, тегло), цветът става RGB
  function prepSac(T, geo) {
    if (geo.attributes.aSW) return; const c = geo.attributes.color; if (!c || c.itemSize !== 4) return;
    const n = c.count, k = c.array instanceof Uint8Array ? 1 / 255 : c.array instanceof Uint16Array ? 1 / 65535 : 1;
    const rgb = new Float32Array(n * 3), sw = new Float32Array(n * 2);
    for (let i = 0; i < n; i++) {
      rgb[i * 3] = c.getX(i) * k; rgb[i * 3 + 1] = c.getY(i) * k; rgb[i * 3 + 2] = c.getZ(i) * k;
      const a = Math.round(c.getW(i) * k * 255), id = a >> 6; sw[i * 2] = id; sw[i * 2 + 1] = id ? (a - id * 64) / 63 : 0;
    }
    geo.setAttribute("color", new T.BufferAttribute(rgb, 3)); geo.setAttribute("aSW", new T.BufferAttribute(sw, 2));
  }
  function patchSac(mat, U) {
    const ob = mat.onBeforeCompile;
    mat.onBeforeCompile = sh => {
      if (ob) ob(sh);
      Object.assign(sh.uniforms, U);
      sh.vertexShader = sh.vertexShader.replace("#include <common>", "#include <common>\nattribute vec2 aSW;\nuniform float uS[3];\nuniform vec3 uC[3];\nuniform float uD[3];\nvarying float vW;\nvarying float vDk;")
        .replace("#include <begin_vertex>", `#include <begin_vertex>
 { float w=aSW.y, s=1.0, d=0.0; vec3 c=vec3(0.0); int k=int(aSW.x+0.5);
   if(k==1){s=uS[0];c=uC[0];d=uD[0];} else if(k==2){s=uS[1];c=uC[1];d=uD[1];} else if(k==3){s=uS[2];c=uC[2];d=uD[2];} else {w=0.0;}
   transformed=c+(transformed-c)*mix(1.0,s,w); vW=w; vDk=w*d; }`);
      sh.fragmentShader = sh.fragmentShader.replace("#include <common>", "#include <common>\nuniform float uH;\nuniform vec3 uHc;\nvarying float vW;\nvarying float vDk;")
        .replace("#include <emissivemap_fragment>", "#include <emissivemap_fragment>\n diffuseColor.rgb=mix(diffuseColor.rgb,diffuseColor.rgb*vec3(0.46,0.33,0.40),vDk);\n diffuseColor.rgb=mix(diffuseColor.rgb,uHc,uH*vW*0.38);");
    };
    mat.customProgramCacheKey = () => "surfSac";
    mat.needsUpdate = true;
  }

  // ---------- ниво „ацинус“ ----------
  function buildAcinus(ctx, T) {
    const g = new T.Group(), lv = { g }, low = ctx.low;
    lv.U = { uS: { value: [1, 1, 1] }, uC: { value: SAC.map(c => V3(T, c[0], c[1], c[2])) }, uD: { value: [0, 0, 0] }, uH: { value: 0 }, uHc: { value: lin(T, COL.hya) } };
    const tis = { tint: [1, 1, 1], deepen: -0.32 }, ves = { tint: [1, 1, 1], deepen: 0 };
    ORG.load("surf_acinus", { clearcoat: ctx.real && !low ? 0.35 : 0, variation: 0.06, dark: 0.08, scale: 0.9, roughness: 0.62, tissue: tis, tissue0: tis, tissue1: tis, art: ves, vein: ves }).then(o => {
      if (ctx.dead) { o.userData.dispose(); return; } lv.D = o.userData.dispose; g.add(o);
      o.traverse(m => {
        if (!m.isMesh) return; prepSac(T, m.geometry); patchSac(m.material, lv.U);
      });
      lv.ready = 1;
    }).catch(e => console.error(e));
    // CPAP: две стрелки в бронхиолата (налягането в края на издишването)
    lv.arr = [0, 1].map(k => { const a = S1K.arrow(T, COL.air, { w: 0.16, head: 0.42 }), o = k ? 0.42 : -0.42; a.set(V3(T, INLET[0] - 1.9 + 0.6 * o, INLET[1] + 1.45 + 0.8 * o, INLET[2] + 0.5), V3(T, INLET[0] + 0.1 + 0.6 * o, INLET[1] - 0.05 + 0.8 * o, INLET[2] + 0.5)); a.visible = false; g.add(a); return a; });
    // капки сърфактант: бронхиола → торбичките (виждат се през стената)
    const dm = new T.MeshStandardMaterial({ color: lin(T, COL.film), emissive: lin(T, COL.film), emissiveIntensity: 0.9, roughness: 0.35, transparent: true, opacity: 0.9, depthTest: false });
    lv.drop = pool(T, new T.SphereGeometry(1, 12, 9), dm, low ? 24 : 40); lv.drop.renderOrder = 8; g.add(lv.drop);
    lv.path = SAC.map(c => { const P = BRONCH.concat([[c[0] * 0.55 + 0.3, c[1] * 0.55 + 0.2, c[2]], c]); const Ls = [0]; for (let i = 1; i < P.length; i++) Ls.push(Ls[i - 1] + Math.hypot(P[i][0] - P[i - 1][0], P[i][1] - P[i - 1][1], P[i][2] - P[i - 1][2])); return { P, Ls }; });
    lv.dS = new Float32Array(64); lv.dK = new Uint8Array(64); lv.nd = 0; lv.dAcc = 0;
    lv.lab = { bronch: [V3(T, -4.0, 2.4, 1.0), V3(T, -7.4, 4.6, 1.2)], sac: [V3(T, 2.5, 3.6, 1.3), V3(T, 5.8, 5.2, 1.2)], atel: [V3(T, SAC[0][0], SAC[0][1] + 0.4, 1.2), V3(T, 6.4, 3.9, 1.2)],
      art: [V3(T, 1.25, -2.91, 1.74), V3(T, -2.6, -4.9, 2.0)], vein: [V3(T, 1.2, 3.01, 0.92), V3(T, -1.6, 5.4, 1.2)],
      cpap: [V3(T, INLET[0] - 0.9, INLET[1] + 0.7, 0.9), V3(T, INLET[0] - 3.2, INLET[1] - 1.6, 1.2)] };
    return lv;
  }
  const TMP = [0, 0, 0];
  function alongP(o, P, Ls, d) {
    const s = cl(d, 0, Ls[Ls.length - 1] * 0.9999); let i = 1; while (i < Ls.length - 1 && Ls[i] < s) i++;
    const f = (s - Ls[i - 1]) / Math.max(1e-6, Ls[i] - Ls[i - 1]), a = P[i - 1], b = P[i];
    o[0] = mix(a[0], b[0], f); o[1] = mix(a[1], b[1], f); o[2] = mix(a[2], b[2], f); return o;
  }
  function updAcinus(ctx, lv, i, dt) {
    const v = ctx.v, A = v.A || [], U = lv.U;
    for (let k = 0; k < 3; k++) {
      const a = A[SACK[k]], vv = a && Number.isFinite(a.v) ? a.v : 1;
      U.uS.value[k] = cl(Math.cbrt(vv / 1.15), 0.48, 1.28);
      U.uD.value[k] = cl((0.5 - vv) / 0.3, 0, 1);
    }
    U.uH.value = cl(1 - (v.fo == null ? 1 : v.fo), 0, 1);
    const p = v.p || {}, peep = i === 6 ? cl((p.PEEP || 0) / 8, 0, 1) : 0, pulse = 0.55 + 0.45 * Math.sin(ctx.t * 3);
    lv.arr.forEach(a => { a.visible = peep > 0.05; if (a.visible && a.setOpacity) a.setOpacity(0.35 + 0.6 * peep * pulse); });
    // капки: честота ∝ SF (само на етап 7)
    const im = lv.drop, cap = lv.dK.length, sp = 2.4;
    if (i === 6) {
      lv.dAcc += dt * 3.2 * cl((p.SF || 0) / 100, 0, 2);
      while (lv.dAcc >= 1 && lv.nd < cap) { lv.dAcc -= 1; lv.dS[lv.nd] = 0; lv.dK[lv.nd] = (lv.seq = ((lv.seq || 0) + 1) % 3); lv.nd++; }
      if (lv.dAcc >= 1) lv.dAcc = 0;
    }
    let j = 0; im.begin();
    for (let n = 0; n < lv.nd; n++) {
      const path = lv.path[lv.dK[n]], d = lv.dS[n] + sp * dt, end = path.Ls[path.Ls.length - 1];
      if (d >= end || i !== 6) continue;
      lv.dS[j] = d; lv.dK[j] = lv.dK[n]; j++;
      alongP(TMP, path.P, path.Ls, d); const s = 0.16 * cl(Math.min(d, end - d) / 0.6, 0.3, 1);
      im.add(TMP[0], TMP[1], TMP[2], s);
    }
    lv.nd = j; im.end();
  }

  // ---------- ниво „две алвеоли“ (1 единица = 60 µm) ----------
  const MA = [-2.35, -0.55, 0], MB = [2.45, -0.55, 0], UM = 60;
  function buildPair(ctx, T) {
    const g = new T.Group(), lv = { g, al: [null, null] }, low = ctx.low;
    const duct = S1K.wet(T, COL.wall, { roughness: 0.6, side: T.DoubleSide });
    const tube = (P, r) => { const cv = new T.CatmullRomCurve3(P.map(p => V3(T, p[0], p[1], p[2])), false, "centripetal"); const m = new T.Mesh(new T.TubeGeometry(cv, 48, r, low ? 12 : 18, false), duct); g.add(m); return m; };
    tube([[0, -4.4, 0], [0, -3.0, 0], [0, -2.1, 0]], 0.36);
    tube([[0.05, -2.35, 0], [-0.9, -1.75, 0], [-1.9, -1.15, 0], [MA[0], MA[1] - 0.1, 0], [MA[0], MA[1] + 0.12, 0]], 0.24);
    tube([[-0.05, -2.35, 0], [0.9, -1.75, 0], [1.95, -1.15, 0], [MB[0], MB[1] - 0.1, 0], [MB[0], MB[1] + 0.12, 0]], 0.24);
    const jn = new T.Mesh(new T.SphereGeometry(0.4, 18, 12), duct); jn.position.set(0, -2.25, 0); g.add(jn);
    [0, 1].forEach(k => ORG.load("surf_alv", { tint: [1, 1, 1], clearcoat: ctx.real && !low ? 0.35 : 0, variation: 0.05, dark: 0.06, deepen: 0, scale: 2.2, roughness: 0.6 }).then(o => {
      if (ctx.dead) { o.userData.dispose(); return; } (lv.D = lv.D || []).push(o.userData.dispose); g.add(o); lv.al[k] = o; o.visible = false;
      if (lv.al[0] && lv.al[1]) lv.ready = 1;
    }).catch(e => console.error(e)));
    // пръстени около отворите: светят ∝ P
    lv.ring = [COL.A, COL.B].map((h, k) => {
      const m = new T.Mesh(new T.TorusGeometry(0.32, 0.06, 10, 40), new T.MeshStandardMaterial({ color: lin(T, h), emissive: lin(T, h), emissiveIntensity: 0.5, roughness: 0.4 }));
      m.rotation.x = Math.PI / 2; const M = k ? MB : MA; m.position.set(M[0], M[1] + 0.08, M[2]); g.add(m); return m;
    });
    // точки филм по вътрешната повърхност (без отвора долу и без изрязания прозорец отпред)
    lv.fp = fib(low ? 220 : 340).filter(p => p[1] > -0.86 && p[2] < 0.45);
    const fm = new T.MeshStandardMaterial({ color: lin(T, COL.film), emissive: lin(T, COL.film), emissiveIntensity: 0.35, roughness: 0.45 });
    lv.dot = [0, 1].map(() => { const im = pool(T, new T.SphereGeometry(1, 8, 6), fm, lv.fp.length); g.add(im); return im; });
    lv.arr = S1K.arrow(T, COL.air, { w: 0.08, head: 0.24 }); g.add(lv.arr);
    lv.bar = S1K.scale(T, 100 / UM, "100 µm", { size: 0.42, th: 0.05 }); lv.bar.position.set(4.6, -3.2, 0); g.add(lv.bar);
    lv.lab = { A: [V3(T, 0, 0, 0), V3(T, -4.8, 2.8, 0.6)], B: [V3(T, 0, 0, 0), V3(T, 5.6, 4.0, 0.6)], duct: [V3(T, -0.3, -3.2, 0.3), V3(T, -3.4, -3.3, 0.6)], film: [V3(T, 0, 0, 0), V3(T, 6.2, 0.8, 1.0)] };
    lv.vPrev = null; lv.flow = 0;
    return lv;
  }
  function updPair(ctx, lv, i, dt) {
    const v = ctx.v, t = ctx.t, R = [v.rA, v.rB], P = [v.PA, v.PB], X = [v.xA, v.xB];
    for (let k = 0; k < 2; k++) {
      const s = cl((Number.isFinite(R[k]) ? R[k] : 60) / UM, 0.18, 2.6), M = k ? MB : MA, o = lv.al[k];
      const cx = M[0], cy = M[1] + 0.94 * s, cz = M[2];
      if (o) { o.visible = true; o.scale.setScalar(s); o.position.set(cx, cy, cz); }
      const rg = lv.ring[k], pp = Number.isFinite(P[k]) ? P[k] : 0; rg.material.emissiveIntensity = 0.25 + 2.2 * cl(pp / 10, 0, 1.2);
      const im = lv.dot[k], n = Math.round(lv.fp.length * cl((X[k] || 0) / 1.45, 0, 1)), ds = 0.035 + 0.02 * Math.sqrt(s);
      im.begin(); for (let q = 0; q < n; q++) { const f = lv.fp[q]; im.add(cx + 0.93 * s * f[0], cy + 0.93 * s * f[1], cz + 0.93 * s * f[2], ds); } im.end();
      const lab = lv.lab[k ? "B" : "A"][0]; lab.set(cx + (k ? 0.45 : -0.45) * s, cy + 0.82 * s, cz + 0.3 * s);
      if (k) { const f = lv.fp[Math.min(lv.fp.length - 1, 40)]; lv.lab.film[0].set(cx + 0.93 * s * Math.abs(f[0]), cy + 0.2 * s, cz - 0.3 * s); }
    }
    // въздух в хода: посока и дължина по промяната на обема на белите дробове
    const VL = v.VL || 0; if (lv.vPrev == null) lv.vPrev = VL;
    const q = (VL - lv.vPrev) / Math.max(dt, 1e-3) / Math.max(200, (v.p || {}).FRC || 2300); lv.vPrev = VL;
    lv.flow += (q - lv.flow) * (1 - Math.exp(-dt * 5));
    const len = cl(Math.abs(lv.flow) * 6, 0, 1.3), x0 = 0.85, y0 = -3.3;
    lv.arr.visible = len > 0.12;
    if (lv.arr.visible) { if (lv.flow > 0) lv.arr.set(V3o(ctx.T, x0, y0, 0.2), V3o2(ctx.T, x0, y0 + len, 0.2)); else lv.arr.set(V3o(ctx.T, x0, y0 + 1.3, 0.2), V3o2(ctx.T, x0, y0 + 1.3 - len, 0.2)); }
    ctx.labDirty = true;
  }
  let _va = null, _vb = null;
  const V3o = (T, x, y, z) => (_va || (_va = new T.Vector3())).set(x, y, z), V3o2 = (T, x, y, z) => (_vb || (_vb = new T.Vector3())).set(x, y, z);

  // ---------- ниво „стена“ (1 единица = 2 µm) ----------
  const T2C = [1.7, 0.75, 0.2], T2R = [2.5, 1.65, 2.4], NUC2 = [1.3, 0.4, 0.2], CAPS = [[-3.0, -1.35, 1.75], [5.6, -1.5, 1.6]];
  const hypoTop = (x, z) => { const u = ((x - T2C[0]) / T2R[0]) ** 2 + ((z - T2C[2]) / T2R[2]) ** 2; return u < 1 ? T2C[1] + T2R[1] * Math.sqrt(1 - u) + 0.22 : 0.78; };
  function buildWall(ctx, T) {
    const g = new T.Group(), lv = { g }, low = ctx.low, real = ctx.real, r = RNG(7);
    const cc = real && !low ? 0.3 : 0;
    ORG.load("surf_wall", { clearcoat: cc, variation: 0.05, dark: 0.06, deepen: 0, scale: 1.4, roughness: 0.62,
      sept: { tint: [1, 1, 1] }, t2: { tint: [0.93, 0.86, 1.0] }, nuc: { tint: [1, 1, 1], roughness: 0.5 }, hypo: { tint: [1, 1, 1], roughness: 0.15 } }).then(o => {
      if (ctx.dead) { o.userData.dispose(); return; } lv.D = o.userData.dispose; g.add(o);
      o.traverse(m => {
        if (!m.isMesh) return; const mt = m.material;
        if (m.name === "t2") { mt.transparent = true; mt.opacity = 0.62; mt.depthWrite = false; m.renderOrder = 3; }
        if (m.name === "hypo") { mt.transparent = true; mt.opacity = 0.3; mt.depthWrite = false; m.renderOrder = 5; mt.clearcoat = real && !low ? 0.8 : 0; }
      });
      lv.ready = 1;
    }).catch(e => console.error(e));
    // ламеларни телца в горната част на клетката II тип (извън ядрото)
    const nLB = low ? 9 : 13; lv.lb = [];
    while (lv.lb.length < nLB) {
      const x = T2C[0] + (r() * 2 - 1) * T2R[0] * 0.7, y = T2C[1] + (r() * 1.1 - 0.15) * T2R[1] * 0.75, z = T2C[2] + (r() * 2 - 1) * T2R[2] * 0.68;
      const e = ((x - T2C[0]) / (T2R[0] * 0.78)) ** 2 + ((y - T2C[1]) / (T2R[1] * 0.8)) ** 2 + ((z - T2C[2]) / (T2R[2] * 0.78)) ** 2;
      const nn = ((x - NUC2[0]) / 1.25) ** 2 + ((y - NUC2[1]) / 1.05) ** 2 + ((z - NUC2[2]) / 1.25) ** 2;
      if (e < 1 && nn > 1 && y > 0.5) lv.lb.push({ x, y, z, u: r() * 0.7, s: 0.24 + 0.1 * r() });
    }
    const lbm = S1K.mat(T, COL.lb, { roughness: 0.35, emissive: lin(T, COL.lb), emissiveIntensity: 0.12 });
    lv.lbIm = pool(T, new T.SphereGeometry(1, 18, 12), lbm, nLB); lv.lbIm.renderOrder = 2; g.add(lv.lbIm);
    // изхвърленото съдържание: плоски петна по повърхността на хипофазата, които се разливат
    const pm = new T.MeshStandardMaterial({ color: lin(T, COL.film), emissive: lin(T, COL.film), emissiveIntensity: 0.25, roughness: 0.4, transparent: true, opacity: 0.75, depthWrite: false });
    lv.pIm = pool(T, new T.SphereGeometry(1, 14, 8), pm, 24); lv.pIm.renderOrder = 6; g.add(lv.pIm); lv.pt = [];
    // еритроцити в двата капиляра (по z)
    lv.rbc = []; CAPS.forEach((c, k) => { for (let q = 0; q < 2; q++) lv.rbc.push({ c, z: -3 + 3 * q + 1.2 * k }); });
    ORG.load("rbc").then(root => {
      if (ctx.dead) { root.userData.dispose(); return; }
      const m = root.getObjectByProperty("isMesh", true), geo = m.geometry.clone(), size = new T.Vector3();
      geo.center(); geo.computeBoundingBox(); geo.boundingBox.getSize(size);
      if (size.y < size.x && size.y < size.z) geo.rotateX(Math.PI / 2); else if (size.x < size.y && size.x < size.z) geo.rotateY(Math.PI / 2);
      geo.computeBoundingBox(); geo.boundingBox.getSize(size); const s = 2.9 / Math.max(size.x, size.y); geo.scale(s, s, s);
      lv.rbcIm = pool(T, geo, m.material, lv.rbc.length); g.add(lv.rbcIm); lv.rbcD = root.userData.dispose; m.geometry.dispose();
    }).catch(e => console.error(e));
    lv.bar = S1K.scale(T, 2.5, "5 µm", { size: 0.6, th: 0.07 }); lv.bar.position.set(1.0, -4.4, 3.0); g.add(lv.bar);
    lv.lab = { t2: [V3(T, 3.3, 2.0, 1.4), V3(T, 6.4, 4.6, 2.2)], t1: [V3(T, -5.6, 0.55, 1.6), V3(T, -7.6, 3.6, 2.2)], cap: [V3(T, -3.0, 0.45, 2.9), V3(T, -7.6, -3.9, 3.2)],
      lb: [V3(T, 0, 0, 0), V3(T, 0.2, 5.0, 2.4)], hypo: [V3(T, 6.0, 0.72, 0.8), V3(T, 8.6, 2.6, 1.2)], rbc: [V3(T, 5.6, -1.5, 2.9), V3(T, 8.4, -4.2, 3.2)] };
    return lv;
  }
  function updWall(ctx, lv, i, dt) {
    const v = ctx.v, p = v.p || {}, rate = 0.11 * cl((p.SF || 0) / 100, 0, 2), t = ctx.t;
    const im = lv.lbIm; im.begin();
    lv.lb.forEach((b, k) => {
      b.u += dt * rate * (0.8 + 0.4 * ((k * 0.37) % 1));
      let x = b.x, y = b.y + 0.04 * Math.sin(t * 1.3 + k), z = b.z, s = b.s;
      if (b.u > 0.72) {   // към апикалната мембрана и сливане
        const f = cl((b.u - 0.72) / 0.2, 0, 1), ty = hypoTop(b.x, b.z) - 0.3; y = mix(b.y, ty, f * f * (3 - 2 * f));
        if (b.u > 0.92) s = b.s * cl(1 - (b.u - 0.92) / 0.08, 0, 1);
      } else if (b.u < 0.12) s = b.s * cl(b.u / 0.12, 0.05, 1);   // ново телце (апарат на Голджи)
      if (b.u >= 1) { b.u = 0; if (lv.pt.length < 24) lv.pt.push({ x: b.x, z: b.z, a: Math.atan2(b.z - T2C[2], b.x - T2C[0]), age: 0 }); }
      im.add(x, y, z, s);
    });
    im.end();
    const pi = lv.pIm; pi.begin(); let j = 0;
    for (let n = 0; n < lv.pt.length; n++) {
      const q = lv.pt[n]; q.age += dt; if (q.age > 9) continue; lv.pt[j++] = q;
      const d = q.age * 0.55, x = q.x + Math.cos(q.a) * d, z = q.z + Math.sin(q.a) * d, sz = 0.28 + 0.12 * q.age;
      if (Math.abs(x) > 7.6 || Math.abs(z) > 2.7) continue;
      pi.add(x, hypoTop(x, z) - 0.04, z, sz, 0.06, sz);
    }
    lv.pt.length = j; pi.end();
    if (lv.rbcIm) { const r = lv.rbcIm; r.begin(); lv.rbc.forEach((b, k) => { b.z += dt * 0.9; if (b.z > 3.6) b.z -= 7.2; r.add(b.c[0] + 0.15 * Math.sin(k), b.c[1] + 0.1 * Math.cos(k * 2), b.z, 1); }); r.end(); }
    const b0 = lv.lb[0]; if (b0) lv.lab.lb[0].set(b0.x, b0.y, b0.z);
    if ((ctx.lbT = (ctx.lbT || 0) + dt) > 0.25) { ctx.lbT = 0; ctx.labDirty = true; }
  }

  // ---------- ниво „филм“ (1 единица = 1 nm) ----------
  const FW = 14, FD = 9;
  function buildFilm(ctx, T) {
    const g = new T.Group(), lv = { g }, low = ctx.low, r = RNG(11), w = low ? 10 : FW, d = low ? 7 : FD;
    lv.w = w; lv.d = d;
    const water = new T.Mesh(new T.BoxGeometry(w + 1, 6, d + 1), new T.MeshBasicMaterial({ color: lin(T, 0x74c0fc), transparent: true, opacity: 0.2, depthWrite: false }));
    water.position.set(0, -3.15, 0); water.renderOrder = 6; g.add(water);
    const surf = new T.Mesh(new T.PlaneGeometry(w + 1, d + 1), new T.MeshPhysicalMaterial({ color: lin(T, COL.water), roughness: 0.08, metalness: 0, transparent: true, opacity: 0.35, depthWrite: false, clearcoat: low ? 0 : 0.8, side: T.DoubleSide }));
    surf.rotation.x = -Math.PI / 2; surf.position.y = -0.17; surf.renderOrder = 6; g.add(surf);
    const maxN = Math.ceil((w / 0.62) * (d / 0.54)) + 8; lv.max = maxN;
    lv.jit = new Float32Array(maxN * 3); for (let k = 0; k < maxN * 3; k++) lv.jit[k] = r();
    const hm = S1K.mat(T, COL.head, { roughness: 0.55 }), tm = S1K.mat(T, COL.tail, { roughness: 0.7 });
    lv.heads = pool(T, new T.SphereGeometry(1, low ? 10 : 14, low ? 7 : 10), hm, maxN); g.add(lv.heads);
    const tg = new T.CylinderGeometry(1, 0.7, 1, 8, 1); tg.translate(0, 0.5, 0);
    lv.tails = pool(T, tg, tm, maxN * 2); g.add(lv.tails);
    lv.q = new T.Quaternion(); lv.e = new T.Euler();
    // резервоар под филма (двоен слой), свързан с филма чрез SP-B
    lv.res = S1K.membrane(T, { w: 5.2, d: 3.6 }); lv.res.position.set(3.4, -4.0, -1.8); g.add(lv.res);
    // белтъци от PDB
    lv.prot = {};
    const put = (key, url, hex, pos, dir) => {
      const ph = new T.Mesh(new T.CylinderGeometry(0.45, 0.45, 3.2, 10), S1K.mat(T, hex, { roughness: 0.5 }));
      ph.position.set(pos[0], pos[1], pos[2]); ph.quaternion.setFromUnitVectors(V3(T, 0, 1, 0), V3(T, dir[0], dir[1], dir[2]).normalize()); g.add(ph); lv.prot[key] = ph;
      if (typeof MK === "undefined" || !MK.loadMesh) return;
      MK.loadMesh(T, url).then(geo => {
        if (ctx.dead) return; const gg = geo.clone(); gg.center();
        // главната ос (по-дългата посока) → dir
        const a = gg.attributes.position, C = [0, 0, 0, 0, 0, 0]; for (let k = 0; k < a.count; k++) { const x = a.getX(k), y = a.getY(k), z = a.getZ(k); C[0] += x * x; C[1] += y * y; C[2] += z * z; C[3] += x * y; C[4] += x * z; C[5] += y * z; }
        let u = [1, 1, 1]; for (let it = 0; it < 30; it++) { const n = [C[0] * u[0] + C[3] * u[1] + C[4] * u[2], C[3] * u[0] + C[1] * u[1] + C[5] * u[2], C[4] * u[0] + C[5] * u[1] + C[2] * u[2]], l = Math.hypot(n[0], n[1], n[2]) || 1; u = [n[0] / l, n[1] / l, n[2] / l]; }
        const m = new T.Mesh(gg, MK.molMat ? MK.molMat(T, {}) : S1K.mat(T, hex));
        if (!gg.attributes.color) m.material = S1K.mat(T, hex, { roughness: 0.5 });
        m.quaternion.setFromUnitVectors(V3(T, u[0], u[1], u[2]), V3(T, dir[0], dir[1], dir[2]).normalize()); m.position.copy(ph.position);
        g.add(m); ph.visible = false; ph.geometry.dispose(); lv.prot[key] = m;
      }).catch(e => console.warn(e));
    };
    put("spc", "m/mol/surf_spc.txt", COL.spc, [-3.2, -0.2, 1.2], [0.35, 1, 0.1]);   // спирала през слоя, под ъгъл
    put("spb", "m/mol/surf_spb.txt", COL.spb, [2.6, -1.25, 0.4], [1, 0.15, 0.2]);    // на границата глави–течност, над резервоара
    lv.bar = S1K.scale(T, 2, "2 nm", { size: 0.55, th: 0.06 }); lv.bar.position.set(0.6, -6.8, d / 2 + 0.6); g.add(lv.bar);
    lv.lab = { head: [V3(T, 0, 0, 0), V3(T, -6.4, -2.6, 5.6)], spb: [V3(T, 2.6, -1.25, 0.4), V3(T, 7.6, 1.6, 3.2)], spc: [V3(T, -3.2, 0.6, 1.2), V3(T, -6.2, 3.4, 3.6)],
      hypo: [V3(T, -4.5, -3.8, d / 2 + 0.5), V3(T, -7.8, -5.4, d / 2 + 1.2)], res: [V3(T, 3.4, -3.0, 0.2), V3(T, 7.6, -6.4, 2.6)], tail: [V3(T, 0, 0, 0), V3(T, 2.2, 3.6, 4.8)] };
    lv.ready = 1;
    return lv;
  }
  function updFilm(ctx, lv, i, dt) {
    const v = ctx.v, x = cl(Number.isFinite(v.xB) ? v.xB : 1, 0.5, 1.6), t = ctx.t;
    const a = 0.84 / Math.sqrt(x), rowH = a * 0.866, tilt = mix(0.62, 0.12, cl((x - 0.8) / 0.65, 0, 1));
    const H = lv.heads, Tl = lv.tails, q = lv.q, e = lv.e, w = lv.w, d = lv.d, J = lv.jit;
    H.begin(); Tl.begin(); let k = 0, labSet = 0;
    for (let row = 0, z = -d / 2 + 0.3; z < d / 2 - 0.2; z += rowH, row++) {
      for (let xx = -w / 2 + 0.3 + (row % 2) * a / 2; xx < w / 2 - 0.2; xx += a) {
        if (k >= lv.max) break;
        // место за SP-C
        if ((xx + 3.2) * (xx + 3.2) + (z - 1.2) * (z - 1.2) < 0.7) continue;
        const j0 = J[k * 3], j1 = J[k * 3 + 1], j2 = J[k * 3 + 2];
        const px = xx + 0.08 * Math.sin(t * 1.7 + j0 * 9), pz = z + 0.08 * Math.cos(t * 1.4 + j1 * 9), py = -0.55 + 0.06 * Math.sin(t * 2.1 + j2 * 7);
        H.add(px, py, pz, 0.3);
        e.set(tilt * (0.6 + 0.4 * j1), j0 * 0.5, tilt * 0.3 * (j2 - 0.5)); q.setFromEuler(e);
        Tl.add(px - 0.13, py + 0.16, pz, 0.085, 1.85 + 0.15 * j2, 0.085, q); Tl.add(px + 0.13, py + 0.16, pz, 0.085, 1.75 + 0.2 * j0, 0.085, q);
        if (!labSet && xx > -6 && z > d / 2 - 1.2) { lv.lab.head[0].set(px, py, pz); lv.lab.tail[0].set(px + 0.4, py + 1.4, pz); labSet = 1; }
        k++;
      }
    }
    H.end(); Tl.end();
    lv.n = k;
  }

  // ---------- сцена ----------
  function build(ctx, H) {
    const { G, T } = ctx; H.ctx = ctx; ctx.low = LOW(); ctx.real = REAL(); ctx.get = H.get; ctx.wrap = G.cv.parentElement; ctx.si = -1; ctx.t = 0; ctx.v = {}; ctx.labels = []; ctx.T = T; ctx.G = G;
    S1K.env(G, { dim: 0.7, exposure: 0.95 });
    if (!ORG.meta.surf_acinus) {
      ORG.meta.surf_acinus = { f: "org_surf_acinus", n: "Alveoli Model", a: "odesypt", u: "https://sketchfab.com/3d-models/alveoli-model-bb1526fdcd204973ba5128b948eefc26", lic: "CC BY 4.0" };
      ORG.meta.surf_alv = { f: "org_surf_alv", n: "Alveolus", a: "PhysioNova", u: "#", lic: "" };
      ORG.meta.surf_wall = { f: "org_surf_wall", n: "Alveolar wall", a: "PhysioNova", u: "#", lic: "" };
    }
    ctx.lead = S1K.leaders(T, 8); G.scene.add(ctx.lead.obj);
    ctx.LV = { acinus: buildAcinus(ctx, T), pair: buildPair(ctx, T), wall: buildWall(ctx, T), film: buildFilm(ctx, T) };
    for (const k in ctx.LV) { ctx.LV[k].g.visible = false; G.scene.add(ctx.LV[k].g); }
  }
  const BL = { acinus: ["bronch", "sac", "art", "vein"], pair: ["A", "B", "duct"], wall: ["t2", "t1", "cap", "lb", "hypo", "rbc"], film: ["head", "tail", "spb", "spc", "res", "hypo"] };
  const LTX = { A: "alvA", B: "alvB", t1: "t1" };
  function setLabels(ctx, i) {
    const k = LEVELS[i], lv = ctx.LV[k]; ctx.labels.length = 0; ctx.labDirty = false;
    let names = BL[k].slice();
    if (k === "acinus") { if (i === 5 && (ctx.LV.acinus.U.uD.value[0] > 0.4)) names = ["bronch", "atel", "art", "vein"]; if (i === 6 && ctx.LV.acinus.arr[0].visible) names = ["cpap", "sac", "art", "vein"]; }
    if (k === "pair" && i === 4) names.push("film");
    const list = names.filter(n => lv.lab[n]).map(n => { const x = LTX[n] || n; return [TX[x] ? tr(TX[x]) : x === "spb" ? "SP-B" : x === "spc" ? "SP-C" : x, lv.lab[n][0], lv.lab[n][1]]; });
    ctx.lead.set(list).forEach(x => ctx.labels.push(x));
  }
  function credit(ctx, i) {
    const k = LEVELS[i], w = ctx.wrap;
    if (k === "acinus") return ORG.credit(w, ["surf_acinus"]);
    if (k === "wall") return ORG.credit(w, ["rbc"]);
    let c = w.querySelector(".credit3d.org"); if (!c) { c = document.createElement("div"); c.className = "credit3d org"; w.appendChild(c); }
    c.innerHTML = k === "film" ? 'PDB: <a href="https://www.rcsb.org/structure/1SSZ" target="_blank" rel="noopener">1SSZ</a> (SP-B) · <a href="https://www.rcsb.org/structure/1SPF" target="_blank" rel="noopener">1SPF</a> (SP-C)' : "";
    c.style.display = c.innerHTML ? "" : "none";
  }
  function select(ctx, i) {
    ctx.si = i; for (const k in ctx.LV) ctx.LV[k].g.visible = k === LEVELS[i];
    const c = ctx.wrap.querySelector(".credit3d.org"); if (c) c.style.display = "";
    credit(ctx, i); setLabels(ctx, i);
    const card = ctx.wrap.closest(".stage-card"), lg = card && card.querySelector(".legend");
    if (lg) lg.innerHTML = legend(i).map(r => '<span><i class="' + (r[2] || "dot") + '" style="background:' + r[0] + '"></i>' + r[1] + "</span>").join("");
  }
  const SM = ["VL", "rA", "rB", "PA", "PB", "TA", "TB", "xA", "xB", "fo", "SaO2", "C", "Tm"];
  function update(ctx, i, dt) {
    const S = (ctx.state = ctx.get() || MOCK()), v = ctx.v, e = ctx.si < 0 ? 1 : 1 - Math.exp(-dt * 8);
    for (const k of SM) { const x = +S[k]; if (!Number.isFinite(x)) continue; v[k] = v[k] == null ? x : v[k] + (x - v[k]) * e; }
    v.A = S.A || v.A; v.p = S.p || {}; ctx.t += dt;
    if (ctx.si !== i) select(ctx, i);
    const k = LEVELS[i], lv = ctx.LV[k];
    if (k === "acinus") {
      updAcinus(ctx, lv, i, dt);
      const atel = i === 5 && lv.U.uD.value[0] > 0.4, cp = i === 6 && lv.arr[0].visible;
      if (atel !== !!lv.atelL || cp !== !!lv.cpL) { lv.atelL = atel; lv.cpL = cp; ctx.labDirty = true; }
    } else if (k === "pair") updPair(ctx, lv, i, dt);
    else if (k === "wall") updWall(ctx, lv, i, dt);
    else updFilm(ctx, lv, i, dt);
    if (lv.ready && !lv.labOk) { lv.labOk = 1; ctx.labDirty = true; }
    if (k === "film" && (ctx.fT = (ctx.fT || 0) + dt) > 0.3) { ctx.fT = 0; ctx.labDirty = true; }
    if (ctx.labDirty) setLabels(ctx, i);
  }
  function stats(ctx, i) {
    const s = ctx.state; if (!s) return []; const p = s.p || {};
    const open = Number.isFinite(s.fo) ? fx(100 * s.fo) + " %" : "—";
    if (i === 0) return [[tr(TX.sVL), fx(s.VL) + tr(TX.ml)], [tr(TX.sOpen), open]];
    if (i === 1) return [[tr(TX.sR), fx(s.rA) + " · " + fx(s.rB) + tr(TX.um)], [tr(TX.sP), fx(s.PA, 1) + " · " + fx(s.PB, 1) + tr(TX.cm)]];
    if (i === 2) return [[tr(TX.sSF), fx(p.SF) + " %"], [tr(TX.sTm), fx(s.Tm, 1) + tr(TX.mn)]];
    if (i === 3) return [[tr(TX.sTB), fx(s.TB, 1) + tr(TX.mn)], [tr(TX.sX), "× " + fx(s.xB, 2)]];
    if (i === 4) return [[tr(TX.sT), fx(s.TA, 1) + " · " + fx(s.TB, 1) + tr(TX.mn)], [tr(TX.sC), fx(s.C) + tr(TX.mlc)]];
    if (i === 5) return [[tr(TX.sOpen), open], [tr(TX.sSa), fx(s.SaO2) + " %"]];
    return [[tr(TX.sPeep), fx(p.PEEP) + tr(TX.cm) + " · " + fx(s.SaO2) + " %"], [tr(TX.sOpen), open]];
  }
  function dispose(ctx) {
    if (!ctx || ctx.dead) return; ctx.dead = true;
    try {
      for (const k in ctx.LV || {}) { const lv = ctx.LV[k]; if (typeof lv.D === "function") lv.D(); else if (Array.isArray(lv.D)) lv.D.forEach(f => f()); if (lv.rbcD) lv.rbcD(); }
      const sc = ctx.G.scene; S1K.dispose(sc);
      sc.traverse(o => { if (o.isInstancedMesh && o.dispose) o.dispose(); });
      if (sc.environment && sc.environment.dispose && !(sc.environment.userData && sc.environment.userData.shared)) { try { sc.environment.dispose(); } catch (e) { } } sc.environment = null;
    } catch (e) { /* вече изчистено */ }
  }
  (window.SEC3D = window.SEC3D || {})[ID] = {
    mount(wrap, get) {
      const H = { get, small: innerWidth <= 700 };
      const frames = foc.map((f, i) => (H.small ? [f[0], f[1] + mobY[i], f[2], f[3] * mobile[i], f[4], f[5]] : f));
      const first = frames[0], par = wrap.parentNode, next = wrap.nextSibling; wrap.remove();
      const sv = stageViewer(par, {
        id: wrap.id, title: tr(L("От ацинуса до молекулния филм", "From the acinus to the molecular film")),
        intro: tr(L("Седем етапа: ацинусът, законът на Лаплас с две алвеоли, клетката II тип, филмът DPPC, стабилността, RDS и лечението. Всичко следва модела.",
          "Seven stages: the acinus, the law of Laplace with two alveoli, the type II cell, the DPPC film, stability, RDS and treatment. Everything follows the model.")),
        h: parseInt(wrap.style.height, 10) || 460, dur: 9,
        cam: { target: first.slice(0, 3), r: first[3], th: first[4], phi: first[5], fov: 38, min: 3, max: 80 },
        foc: frames, legend: legend(0),
        stages: STAGES.map(s => ({ t: tr(s.t), d: tr(s.d), short: tr(s.short), badge: s.badge })),
        build(G, T, ctx) { if (!H.dead) build(ctx, H); },
        update(ctx, i, u, dt) { if (!H.dead) update(ctx, i, dt); },
        labels: ctx => ctx.labels, stats
      }, next);
      return () => { H.dead = true; dispose(H.ctx); sv.card.remove(); };
    }
  };
})();
