/* leuko-3d.js — 3D за темата „Левкоцити и имунен отговор“ (SEC3D.leuko).
   Четири нива, всички от изваяни модели (design/tools/sculpt/leuk_*.py) и cell_rbc (Sketchfab, CC BY):
   • blood — петте левкоцита (мембрана + ядро) и еритроцити в поток; броят на всеки вид следва Nb, Ly, Mo;
   • focus — посткапилярна венула в срез (1 единица = 4 µm) над тъкан: ендотел, базална мембрана, макрофаг,
             бактерии (брой ∝ logB), цитокини, ролиране и диапедеза на неутрофилите (скоростта ∝ ADH), гной ∝ pus;
   • neut  — един неутрофил отблизо: псевдопод обгражда бактерията (деформация във върховия шейдър),
             гранули се сливат с фагозомата, светене ∝ респираторния взрив;
   • node  — лимфен възел в срез: капсула, кора с фоликули, медула, хилус; дендритна клетка → Т-хелпер → антитела ∝ Ab.
   3D само чете getState(); не смята физиология. */
(function () {
  const ID = "leuko";
  const EN = (window.__EN = window.__EN || {}), L = (bg, en) => { if (en) EN[bg] = en; return bg; };
  const tr = s => (window.PHYS_LANG === "en" && EN[s]) || s;
  const fx = (x, d) => (Number.isFinite(x) ? x.toFixed(d || 0) : "—").replace(".", window.PHYS_LANG === "en" ? "." : ",").replace("-", "−");
  const cl = (x, a, b) => Math.min(b, Math.max(a, x)), fr = x => x - Math.floor(x), mix = (a, b, u) => a + (b - a) * u;
  const LOW = () => typeof LOWGPU !== "undefined" && !!LOWGPU;
  const REAL = () => typeof MK === "undefined" || MK.real !== false;
  const RNG = seed => () => (seed = (seed * 1664525 + 1013904223) >>> 0) / 4294967296;
  const css = h => "#" + ("000000" + h.toString(16)).slice(-6);
  const lin = (T, h) => (typeof LIN === "function" ? LIN(T, h) : new T.Color(h).convertSRGBToLinear());
  const COL = { neu: 0xe0a0b4, lym: 0x6f8fe8, mon: 0xa98cd8, eos: 0xef7d7d, bas: 0x8a7ae0, nuc: 0x6b549e, rbc: 0xc92a2a,
    bac: 0xe8590c, mac: 0xc98bb0, endo: 0xd1737f, bm: 0x9e85a0, tiss: 0xbd9aa0, ck: 0xff8787, pus: 0xc9b2bd,
    foll: 0x8a6fd0, lymf: 0xa5c0f0, bly: 0xb197fc, dc: 0xdba3eb, ab: 0x4dabf7, g1: 0xff8787, g2: 0x74a0e8, vas: 0xc8102e };

  const STAGES = [
    { badge: "5", short: L("Левкоцити", "Leukocytes"), t: L("Петте левкоцита в кръвта", "The five leukocytes in blood"),
      d: L("В 1 L кръв има 4–11·10⁹ левкоцита: неутрофили 50–70 %, лимфоцити 20–40 %, моноцити 2–8 %, еозинофили 1–4 %, базофили под 1 %. Неутрофилът живее в кръвта 6–10 h, после излиза в тъканите. Еритроцитите са 1000 пъти повече и минават покрай тях.",
      "A litre of blood holds 4–11·10⁹ leukocytes: neutrophils 50–70 %, lymphocytes 20–40 %, monocytes 2–8 %, eosinophils 1–4 %, basophils under 1 %. A neutrophil lives 6–10 h in the blood, then leaves for the tissues. Red cells are a thousand times more numerous and flow past them.") },
    { badge: "0–2 h", short: L("Тревога", "Alarm"), t: L("Нахлуване: макрофагът вдига тревога", "Invasion: the macrophage raises the alarm"),
      d: L("Бактериите се делят на всеки ≈ 40 min. Тъканният макрофаг ги разпознава по PAMP с TLR рецептори, изяжда първите и отделя IL-1, TNF-α и IL-6. Комплементът се отлага като C3b по бактериите (опсонизация). Съдовете се разширяват и стават пропускливи: зачервяване, оток, топлина, болка.",
      "The bacteria divide every ≈ 40 min. The tissue macrophage recognises their PAMPs through TLRs, eats the first ones and releases IL-1, TNF-α and IL-6. Complement deposits C3b on the bacteria (opsonisation). Vessels dilate and leak: redness, swelling, heat and pain.") },
    { badge: "CD18", short: L("Адхезия", "Adhesion"), t: L("Ролиране и здрава адхезия", "Rolling and firm adhesion"),
      d: L("Цитокините карат ендотела да изкара P- и E-селектин. Неутрофилът се закача за тях с въглехидратни лиганди и се търкаля по стената. Хемокините активират β₂-интегрините CD11/CD18, които се свързват с ICAM-1 — клетката спира и се разпластява. При LAD-I този етап липсва.",
      "Cytokines make the endothelium display P- and E-selectin. The neutrophil catches them with carbohydrate ligands and rolls along the wall. Chemokines activate the β₂-integrins CD11/CD18, which bind ICAM-1 — the cell stops and flattens. In LAD-I this step is missing.") },
    { badge: "→", short: L("Диапедеза", "Diapedesis"), t: L("Диапедеза и хемотаксис", "Diapedesis and chemotaxis"),
      d: L("Неутрофилът се провира между две ендотелни клетки (PECAM-1), минава базалната мембрана и тръгва по градиента на C5a, IL-8 и бактериални пептиди. Костният мозък изпразва резерва си: левкоцитите в кръвта се удвояват и се появяват незрели пръчкоядрени форми — „изместване вляво“.",
      "The neutrophil squeezes between two endothelial cells (PECAM-1), crosses the basement membrane and follows the gradient of C5a, IL-8 and bacterial peptides. The bone marrow empties its reserve: blood leukocytes double and immature band forms appear — a 'left shift'.") },
    { badge: "O₂⁻", short: L("Фагоцитоза", "Phagocytosis"), t: L("Фагоцитоза и респираторен взрив", "Phagocytosis and the respiratory burst"),
      d: L("Опсонизираната бактерия се свързва с Fc- и C3b-рецепторите. Псевдоподите я обграждат, фагозомата се слива с гранулите и NADPH-оксидазата прави супероксид; миелопероксидазата го превръща в хипохлорит. Един неутрофил поглъща 5–20 бактерии и умира: гнойта са загинали неутрофили.",
      "The opsonised bacterium binds Fc and C3b receptors. Pseudopods surround it, the phagosome fuses with the granules and NADPH oxidase makes superoxide; myeloperoxidase turns it into hypochlorite. One neutrophil engulfs 5–20 bacteria and dies: pus is dead neutrophils.") },
    { badge: "CRP", short: L("Картина", "Blood count"), t: L("Кръвна картина и треска", "Blood count and fever"),
      d: L("IL-1 и IL-6 стигат до преоптичната област, където PGE2 вдига зададената точка: втрисане, свиване на съдовете, треска. Черният дроб прави острофазови белтъци — CRP расте от 1 до над 100 mg/L за 24–48 h. В кръвта: левкоцитоза с неутрофилия и изместване вляво.",
      "IL-1 and IL-6 reach the preoptic area, where PGE2 raises the set point: shivering, vasoconstriction, fever. The liver makes acute-phase proteins — CRP rises from 1 to over 100 mg/L within 24–48 h. In the blood: leukocytosis with neutrophilia and a left shift.") },
    { badge: "B · T", short: L("Възел", "Lymph node"), t: L("Лимфен възел: антитела", "Lymph node: antibodies"),
      d: L("Дендритната клетка носи антигена до регионалния лимфен възел и го показва на Т-хелпера през MHC II. Т-хелперът помага на В-лимфоцита, той се дели и става плазматична клетка. Първият отговор отнема 5–7 дни (IgM), вторият — 1–3 дни и е десет пъти по-силен (IgG).",
      "The dendritic cell carries the antigen to the regional lymph node and shows it to the T helper through MHC II. The T helper helps the B lymphocyte, which divides into a plasma cell. The first response takes 5–7 days (IgM), the second 1–3 days and is ten times stronger (IgG).") },
    { badge: "dx", short: L("Изход", "Outcome"), t: L("Изход: оздравяване, абсцес или сепсис", "Outcome: healing, abscess or sepsis"),
      d: L("Ако неутрофилите надвият, огнището се изчиства за часове и остава малко гной, която се резорбира. При капсулиран щам гнойта се огражда в абсцес и се нуждае от дренаж. Ако бактериите преливат в кръвта, цитокините разширяват съдовете навсякъде: налягането пада — сепсис.",
      "If the neutrophils win, the focus is cleared within hours and the little pus left is resorbed. With an encapsulated strain the pus is walled off into an abscess and needs drainage. If the bacteria spill into the blood, cytokines dilate vessels everywhere: pressure falls — sepsis.") }
  ];
  const LEVELS = ["blood", "focus", "focus", "focus", "neut", "blood", "node", "focus"];
  const TX = {
    neu: L("неутрофил", "neutrophil"), lym: L("лимфоцит", "lymphocyte"), mon: L("моноцит", "monocyte"), eos: L("еозинофил", "eosinophil"),
    bas: L("базофил", "basophil"), rbc: L("еритроцит", "red cell"), nuc: L("ядро", "nucleus"), band: L("пръчкоядрени", "band forms"),
    bac: L("бактерии", "bacteria"), mac: L("макрофаг", "macrophage"), ck: L("цитокини", "cytokines"), endo: L("ендотел", "endothelium"),
    bm: L("базална мембрана", "basement membrane"), tiss: L("тъкан", "tissue"), lum: L("лумен", "lumen"), roll: L("ролиране", "rolling"),
    adh: L("адхезия", "adhesion"), dia: L("диапедеза", "diapedesis"), chem: L("хемотаксис", "chemotaxis"), pus: L("гной", "pus"),
    g1: L("първични гранули", "primary granules"), g2: L("вторични гранули", "secondary granules"), phag: L("фагозома", "phagosome"),
    pseu: L("псевдопод", "pseudopod"), cap: L("капсула", "capsule"), cort: L("кора", "cortex"), foll: L("фоликул", "follicle"),
    med: L("медула", "medulla"), vas: L("съдове", "vessels"), aff: L("аферентна лимфа", "afferent lymph"), dend: L("дендритна клетка", "dendritic cell"),
    th: L("Т-хелпер", "T helper"), bly: L("В-лимфоцит", "B lymphocyte"), blyp: L("В-клетка, плазмоцит", "B cell, plasma cell"),
    pla: L("плазматична клетка", "plasma cell"), ag: L("антиген", "antigen"), ab: L("антитела", "antibodies"), sep: L("бактериемия", "bacteraemia"),
    sWBC: L("Левкоцити", "Leukocytes"), sANC: L("Неутрофили", "Neutrophils"), sLy: L("Лимфоцити", "Lymphocytes"), sB: L("Бактерии", "Bacteria"),
    sCK: L("Цитокини", "Cytokines"), sAdh: L("Адхезия CD11/CD18", "Adhesion CD11/CD18"), sNt: L("В огнището", "In the focus"),
    sBand: L("Пръчкоядрени", "Band forms"), sOp: L("Опсонизация", "Opsonisation"), sPus: L("Гной", "Pus"), sTb: L("Температура", "Temperature"),
    sCRP: "CRP", sAb: L("Антитела", "Antibodies"), sTh: L("Т-хелпери", "T helpers"), sMAP: L("Артериално налягане", "Arterial pressure"),
    sDx: L("Изход", "Outcome"), dx: [L("изчистено", "cleared"), L("в ход", "in progress"), L("абсцес", "abscess"), L("сепсис", "sepsis")],
    u9: " ×10⁹/L", u6: " ×10⁶", mmhg: " mmHg", mgl: " mg/L", deg: " °C"
  };
  const LEG = [
    [["neu", "neu"], ["lym", "lym"], ["mon", "mon"], ["eos", "eos"], ["bas", "bas"], ["nuc", "nuc"], ["rbc", "rbc"]],
    [["bac", "bac"], ["mac", "mac"], ["ck", "ck"], ["endo", "endo", "box"], ["bm", "bm", "box"], ["tiss", "tiss", "box"]],
    [["neu", "neu"], ["endo", "endo", "box"], ["bm", "bm", "box"], ["ck", "ck"], ["tiss", "tiss", "box"]],
    [["neu", "neu"], ["bac", "bac"], ["endo", "endo", "box"], ["bm", "bm", "box"], ["mac", "mac"], ["tiss", "tiss", "box"]],
    [["neu", "neu"], ["nuc", "nuc"], ["g1", "g1"], ["g2", "g2"], ["bac", "bac"]],
    [["neu", "neu"], ["lym", "lym"], ["mon", "mon"], ["nuc", "nuc"], ["rbc", "rbc"]],
    [["foll", "foll", "box"], ["lym", "th"], ["bly", "blyp"], ["dc", "dend"], ["bac", "ag"], ["ab", "ab"], ["vas", "vas"]],
    [["bac", "bac"], ["pus", "pus"], ["neu", "neu"], ["endo", "endo", "box"], ["tiss", "tiss", "box"]]
  ];
  const legend = i => LEG[i].map(r => [css(COL[r[0]]), tr(TX[r[1]] || r[1]), r[2]]);
  //            x     y     z    r    th    phi
  const foc = [[3, 0, 0, 62, 0.12, 1.50], [-1.2, 0.3, 0.3, 15, 0.5, 1.20], [-0.4, 0.8, 0.0, 14, 0.46, 1.26], [-1.2, 0.2, 0.3, 14, 0.44, 1.24],
    [0, 0, 0, 26, 0.2, 1.42], [0, 0, 0, 122, 0.22, 1.42], [0, 0.2, 0, 28, 0.0, 1.40], [0.6, 0.1, 0.3, 17, 0.42, 1.22]];
  const mobile = [1.3, 1.18, 1.18, 1.16, 1.14, 1.14, 0.92, 1.16], mobY = [0, 1.0, 1.2, 1.0, 1.0, 1.0, -0.2, 1.0];
  const MOCK = () => ({ p: { INO: 5, VIR: 1, NEU: 100, ADH: 100, AB: 0, IMM: 0, GC: 0 }, t: 6, B: 4e6, CK: 1.1, Mt: 2.4, Nb: 8, Nt: 15, Nd: 8,
    bands: 0.11, Mo: 0.9, Ly: 1.3, Th: 0.2, Ab: 0.05, C: 0.5, Tb: 39, CRP: 18, WBC: 10.2, ANC: 8, pus: 0.03, op: 0.5, MAP: 87,
    bac: 0, sirs: 3, dx: 1, logB: 6.6, bandsP: 11, tClear: -1, Bpk: 6.6, CKpk: 1.1 });

  // ---------- общи помощници ----------
  function pool(T, geo, mat, n) {
    const im = new T.InstancedMesh(geo, mat, n); im.frustumCulled = false;
    const m = new T.Matrix4(), q = new T.Quaternion(), p = new T.Vector3(), s = new T.Vector3(); let k = 0;
    im.count = 0; im.begin = () => { k = 0; };
    im.add = (x, y, z, sx, sy, sz, quat) => { if (k >= n || !(sx > 0.001)) return; p.set(x, y, z); s.set(sx, sy == null ? sx : sy, sz == null ? sx : sz); m.compose(p, quat || q, s); im.setMatrixAt(k++, m); };
    im.end = () => { im.count = k; im.instanceMatrix.needsUpdate = true; };
    return im;
  }
  const V3 = (T, x, y, z) => new T.Vector3(x, y, z);
  function cellMat(T, hex, o) {
    o = o || {};
    return new T.MeshPhysicalMaterial({ color: lin(T, hex), roughness: o.rough != null ? o.rough : 0.56, metalness: 0,
      clearcoat: LOW() ? 0 : (o.cc != null ? o.cc : 0.45), clearcoatRoughness: 0.3, transparent: !!o.op, opacity: o.op || 1,
      depthWrite: o.op ? false : true, emissive: lin(T, o.em || 0x000000), emissiveIntensity: o.ei || 0, side: T.DoubleSide });
  }
  // геометриите на изваяните части (без материалите на ORG): четем ги веднъж и ги ползваме за InstancedMesh
  function grab(src, names) {
    const out = {};
    src.traverse(o => { if (o.isMesh && names.indexOf(o.name) >= 0) out[o.name] = o.geometry; });
    return out;
  }

  // ORG.material няма собствен ключ за шейдъра: three.js кешира програмите по onBeforeCompile.toString(), което е еднакво
  // за всички органни материали, и оттенъкът (tint/scale/variation) на втората част се губи. Ключ по действителните константи.
  function orgKey(m, e) { const k = "lk" + JSON.stringify([!!e.vc, e.scale, e.tint, e.variation, e.deepen, e.dark]); m.customProgramCacheKey = () => k; return m; }
  function orgLoad(id, opt) {
    return ORG.load(id, opt).then(o => { o.traverse(m => { if (m.isMesh && m.material) orgKey(m.material, Object.assign({ vc: !!m.geometry.attributes.color }, opt[m.name] || {}, opt)); }); return o; });
  }

  // ---------- ниво „кръв“ ----------
  const KINDS = [["neu", 12], ["lym", 8.5], ["mon", 16], ["eos", 13], ["bas", 11]];   // име, диаметър µm
  function buildBlood(ctx, T) {
    const g = new T.Group(), lv = { g, lab: {}, im: {}, D: [] };
    g.scale.setScalar(1);
    orgLoad("leuk_cells", { tint: [1, 1, 1], variation: 0.05, dark: 0.1, scale: 2.2, roughness: 0.55, clearcoat: ctx.real && !ctx.low ? 0.4 : 0 }).then(o => {
      if (ctx.dead) { o.userData.dispose(); return; }
      lv.D.push(o.userData.dispose);
      const G = grab(o, ["neu_ml", "lym_ml", "mon_ml", "eos_ml", "bas_ml", "neu_nl", "lym_nl", "mon_nl", "eos_nl", "bas_nl"]);
      KINDS.forEach(([k, d]) => {
        if (!G[k + "_ml"]) return;
        const nmax = k === "neu" ? 16 : k === "lym" ? 10 : 6;
        const mm = pool(T, G[k + "_ml"], cellMat(T, COL[k], { op: 0.72 }), nmax);
        const nn = pool(T, G[k + "_nl"], cellMat(T, COL.nuc, { rough: 0.5 }), nmax);
        mm.renderOrder = 2; lv.im[k] = [mm, nn, d / 2]; g.add(nn, mm);
      });
      lv.ready = 1;
    }).catch(e => console.error(e));
    ORG.load("rbc").then(o => {
      if (ctx.dead) { o.userData.dispose(); return; }
      lv.rbcD = o.userData.dispose;
      let geo = null; o.traverse(m => { if (m.isMesh && !geo) geo = m.geometry; });
      if (!geo) return;
      geo.computeBoundingSphere(); const k = 3.75 / geo.boundingSphere.radius;
      const im = pool(T, geo, cellMat(T, COL.rbc, { rough: 0.62 }), 56); im.scaleK = k; g.add(im); lv.rbc = im;
    }).catch(e => console.error(e));
    lv.seed = RNG(7);
    lv.P = []; for (let i = 0; i < 160; i++) lv.P.push([lv.seed(), lv.seed(), lv.seed(), lv.seed()]);
    return lv;
  }
  function updBlood(ctx, lv, i, dt) {
    const T = ctx.T, v = ctx.v, t = ctx.t, q = new T.Quaternion(), ax = new T.Vector3();
    const row = i === 0;                                   // етап 1: петте вида в редица; етап 6: кръвна картина
    const cnt = row ? { neu: 1, lym: 1, mon: 1, eos: 1, bas: 1 }
      : { neu: cl(Math.round((v.Nb || 4) * 1.1), 1, 16), lym: cl(Math.round((v.Ly || 2) * 2.4), 1, 10),
          mon: cl(Math.round((v.Mo || 0.4) * 4), 1, 6), eos: 2, bas: 1 };
    const W = 62, H = 20, D = 15, flow = 7.5;
    const R2 = (n, k) => fr(n * (k ? 0.7548776662 : 0.6180339887) + 0.13 * k);   // равномерно разпръсване (нискодискрепансна редица)
    const RX = { neu: -26, lym: -11, mon: 3, eos: 19, bas: 32 };
    const RP = { neu: -15, lym: 0, mon: 16, eos: -8, bas: 10 }; for (const k in RP) RP[k] = [RP[k], k === "eos" || k === "bas" ? -11 : 10];
    // етап 6: всеки вид има своя зона за етикета (иначе етикетите на близки клетки се застъпват)
    const ZL = { neu: [-26, 14, -34, 30], lym: [-26, -12, -34, -30], mon: [24, 14, 34, 30], eos: [24, -12, 34, -30], bas: [0, 0, 0, 34] };
    let idx = 0;
    for (const [k] of KINDS) {
      const e = lv.im[k]; if (!e) continue;
      const [mm, nn, r] = e; mm.begin(); nn.begin(); let zb = -1e9;
      for (let j = 0; j < cnt[k]; j++) {
        const p = lv.P[(idx + j) % lv.P.length];
        let x, y, z;
        if (row) {
          const P2 = ctx.small ? RP[k] : [RX[k], 0];
          x = P2[0]; y = P2[1] + 1.5 * Math.sin(t * 0.5 + RX[k]); z = 0;
        }
        else {
          const n0 = idx + j;
          x = ((p[0] * W * 2 - W) + flow * t * (0.6 + 0.5 * p[1]) + 3 * W) % (2 * W) - W;
          y = (R2(n0, 0) * 2 - 1) * H + 0.6 * Math.sin(t * 0.8 + p[2] * 6.3);
          z = (R2(n0, 1) * 2 - 1) * D;
        }
        ax.set(p[0] - 0.5, p[1] - 0.5 + 0.3, p[3] - 0.5).normalize(); q.setFromAxisAngle(ax, t * (row ? 0.22 : 0.25) + p[3] * 6.3);
        mm.add(x, y, z, r, r, r, q); nn.add(x, y, z, r, r, r, q);
        if (row) {
          const dn = ctx.small && (k === "eos" || k === "bas");          // долният ред на телефона: етикет отдолу
          if (j === 0) lv.lab[k] = [V3(T, x, y + (dn ? -r : r) * 0.7, z + r * 0.4), V3(T, x, y + (dn ? -r - 6 : r + (ctx.small && k === "lym" ? 12 : 7)), z)];   // на телефона етикетът на лимфоцита е по-високо: не опира в съседите
        }
        else {
          const zl = ZL[k], sc = -((x - zl[0]) ** 2 + (y - zl[1]) ** 2) + 3 * z;   // най-близо до зоната и до камерата
          if (sc > zb) { zb = sc; lv.lab[k] = [V3(T, x, y, z + r * 0.6), V3(T, zl[2], zl[3], z + r)]; }
        }
      }
      mm.end(); nn.end(); idx += 23;
    }
    if (lv.rbc) {
      const im = lv.rbc, k = im.scaleK, n = row ? 18 : (ctx.low ? 30 : 46); im.begin();
      lv.rbcL = -1e9;
      for (let j = 0; j < n; j++) {
        const p = lv.P[(j * 2 + 1) % lv.P.length];
        const x = ((p[1] * W * 2 - W) + flow * t * (0.8 + 0.5 * p[0]) + 3 * W) % (2 * W) - W;
        const y = (R2(j + 11, 0) * 2 - 1) * (row ? H * 1.15 : H), z = row ? -14 - 6 * p[3] : (R2(j + 11, 1) * 2 - 1) * D - 2;
        ax.set(p[3] - 0.5, 0.6, p[0] - 0.5).normalize(); q.setFromAxisAngle(ax, t * 0.6 + p[1] * 6.3);
        im.add(x, y, z, k, k, k, q);
        if (row) { if (j === 3) lv.lab.rbc = [V3(T, x, y, z), V3(T, x - 4, y - 8, z + 4)]; }
        else {                                              // еритроцит отпред, в долната дясна зона
          const sc = -((x - 22) ** 2 + (y + 14) ** 2) + 6 * z;
          if (sc > lv.rbcL) { lv.rbcL = sc; lv.lab.rbc = [V3(T, x, y, z + 2), V3(T, 34, -32, z + 6)]; }
        }
      }
      im.end();
    }
    if (lv.lab.neu) lv.lab.nuc = [lv.lab.neu[0].clone().add(V3(T, 0, -2, 1)), lv.lab.neu[1].clone().add(V3(T, -6, -14, 0))];
  }

  // ---------- ниво „огнище“ (1 единица = 4 µm) ----------
  const VY = 1.7, VR = 2.35;                      // ос и вътрешен радиус на венулата (единици)
  function buildFocus(ctx, T) {
    const g = new T.Group(), lv = { g, lab: {}, D: [] };
    const tis = { tint: [1, 1, 1] };
    orgLoad("leuk_focus", { variation: 0.07, dark: 0.14, scale: 1.6, roughness: 0.62,
      clearcoat: ctx.real && !ctx.low ? 0.3 : 0, vwall: { tint: [1.0, 0.92, 0.93] }, tiss: { tint: [0.80, 0.62, 0.64] },
      bm: { tint: [0.88, 0.84, 0.96] }, mac: tis, macn: tis }).then(o => {
      if (ctx.dead) { o.userData.dispose(); return; }
      lv.D.push(o.userData.dispose); g.add(o); lv.org = o;
      o.traverse(m => { if (m.isMesh && m.name === "vwall") lv.wall = m; });
      lv.ready = 1;
    }).catch(e => console.error(e));
    // клетки и бактерии: инстанции от изваяните форми
    orgLoad("leuk_cells", { tint: [1, 1, 1], variation: 0.05, scale: 2.2 }).then(o => {
      if (ctx.dead) { o.userData.dispose(); return; }
      lv.D.push(o.userData.dispose);
      const G = grab(o, ["neu_ml", "neu_nl", "rod_l"]);
      lv.neu = pool(T, G.neu_ml, cellMat(T, COL.neu, { op: 0.8 }), 20); lv.neu.renderOrder = 2;
      lv.neun = pool(T, G.neu_nl, cellMat(T, COL.nuc), 20);
      lv.rod = pool(T, G.rod_l, cellMat(T, COL.bac, { rough: 0.5 }), 64);
      lv.dead = pool(T, G.neu_ml, cellMat(T, COL.pus, { rough: 0.85, cc: 0.05 }), 16);   // гной: мъртви неутрофили
      lv.deadn = pool(T, G.neu_nl, cellMat(T, COL.nuc, { rough: 0.7 }), 16);
      g.add(lv.neun, lv.neu, lv.rod, lv.deadn, lv.dead);
      lv.cellsOk = 1;
    }).catch(e => console.error(e));
    // цитокини и гной
    lv.ck = pool(T, new T.SphereGeometry(0.1, 8, 6), cellMat(T, COL.ck, { em: COL.ck, ei: 0.9, rough: 0.4 }), 40); g.add(lv.ck);
    lv.arr = [0, 1, 2].map(() => { const a = S1K.arrow(T, COL.ck, { w: 0.09, head: 0.26 }); a.visible = false; g.add(a); return a; });
    lv.seed = RNG(11); lv.P = []; for (let i = 0; i < 80; i++) lv.P.push([lv.seed(), lv.seed(), lv.seed(), lv.seed()]);
    lv.NE = []; for (let i = 0; i < 20; i++) lv.NE.push({ ph: i / 20, lane: (i % 5) / 5 });
    return lv;
  }
  const MACP = [-3.3, -0.45, 0.45];          // = mc в leuk_focus.py
  function updFocus(ctx, lv, i, dt) {
    const T = ctx.T, v = ctx.v, t = ctx.t, q = new T.Quaternion(), ax = new T.Vector3(0, 0, 1);
    const adh = cl((v.p && v.p.ADH != null ? v.p.ADH : 100) / 100, 0, 1), ck = cl(v.CK || 0, 0, 3);
    const logB = cl(v.logB || 0, 0, 9.4), Nt = v.Nt || 0, pus = v.pus || 0, bacr = (v.bac || 0) > 0.5;
    // бактерии в тъканта (и в съда при бактериемия)
    if (lv.rod) {
      const im = lv.rod, n = Math.round(cl(logB / 9.4, 0, 1) * 48); im.begin();
      for (let j = 0; j < n; j++) {
        const p = lv.P[j % lv.P.length];
        const x = -0.8 + (p[0] * 2 - 1) * 4.6, z = 0.4 + 0.3 * p[1];          // в равнината на среза на тъканта
        const y = -1.55 + 0.75 * p[2] + 0.06 * Math.sin(t * 1.6 + j);
        ax.set(p[2] - 0.5, p[3] - 0.5, p[0] - 0.5).normalize(); q.setFromAxisAngle(ax, t * 0.4 + p[1] * 6.3);
        im.add(x, y, z, 0.25, 0.25, 0.25, q);
        if (j === 1) lv.lab.bac = [V3(T, x, y + 0.4, z), V3(T, x - 1.4, y + 2.2, z)];
      }
      if (bacr) for (let j = 0; j < 10; j++) {           // бактериемия: пръчици и в лумена
        const p = lv.P[(j * 3 + 5) % lv.P.length];
        const x = ((p[0] * 16 - 8) + 2.2 * t) % 16 - 8, y = VY + (p[1] * 2 - 1) * 1.5, z = (p[2] * 2 - 1) * 1.3;
        ax.set(0.3, p[3] - 0.5, 0.6).normalize(); q.setFromAxisAngle(ax, t + j);
        im.add(x, y, z, 0.25, 0.25, 0.25, q);
      }
      im.end();
    }
    // неутрофили: в лумена се търкалят, спират и излизат (етапи 3–4, 8)
    if (lv.neu) {
      const mm = lv.neu, nn = lv.neun; mm.begin(); nn.begin();
      const inLumen = cl(Math.round((v.Nb || 4) * 1.1), 2, 12), out = cl(Math.round(Nt / 3), 0, 8);
      for (let j = 0; j < inLumen; j++) {
        const e = lv.NE[j], rolling = j < Math.round(inLumen * adh * cl(ck / 0.4, 0, 1));
        const sp = rolling ? 0.35 + 0.5 * (1 - adh) : 1.5;
        const u = fr(e.ph + t * sp * 0.08);
        const x = -8.2 + u * 16.4;
        const a = Math.PI + 0.12 + e.lane * (rolling ? 0.85 : 1.5);         // дъно и задна стена (z < 0): видими през среза
        const r = rolling ? VR - 0.55 : (0.3 + 0.75 * e.lane) * (VR - 0.8);
        const y = VY + r * Math.cos(a), z = r * Math.sin(a);
        const fl = rolling ? 1.18 : 1;                       // разпластена клетка по стената
        mm.add(x, y, z, 0.62 * fl, 0.62 / fl, 0.62); nn.add(x, y, z, 0.62, 0.62, 0.62);
        if (j === 0) lv.lab.neu = [V3(T, x, y + 0.7, z), V3(T, x - 1.0, y + 2.6, z + 0.6)];
      }
      if (i === 3 || i === 7) {                              // диапедеза: клетка минава през стената и върви към бактериите
        const u = fr(t * 0.14);
        const u2 = cl((u - 0.45) / 0.5, 0, 1), rr = mix(VR - 0.7, VR + 0.95, cl(u * 2.2, 0, 1));
        const px = u < 0.45 ? -1.4 : mix(-1.4, 0.2, u2);                  // през стената в дъното, после към бактериите
        const y0 = VY - rr, z0 = 0.25;
        const y = u < 0.45 ? y0 : mix(y0, -1.15, u2);
        const z = u < 0.45 ? z0 : mix(z0, 0.5, u2);
        const sq = u > 0.2 && u < 0.5 ? Math.sin((u - 0.2) / 0.3 * Math.PI) : 0;   // провиране между ендотелните клетки
        mm.add(px, y, z, 0.62 * (1 - 0.35 * sq), 0.62 * (1 + 0.32 * sq), 0.62 * (1 - 0.2 * sq)); nn.add(px, y, z, 0.5, 0.5 * (1 + 0.3 * sq), 0.5);
        lv.lab.dia = [V3(T, px, y, z), V3(T, px + 2.6, y + 2.0, z + 0.4)];
      }
      for (let j = 0; j < out; j++) {                        // клетки, които вече са в тъканта
        const p = lv.P[(j * 7 + 3) % lv.P.length];
        const x = -0.6 + (p[0] * 2 - 1) * 3.6, z = 0.5 + 0.2 * p[1];
        const y = -1.3 + 0.4 * p[2] + 0.08 * Math.sin(t * 1.1 + j * 2);
        mm.add(x, y, z, 0.6); nn.add(x, y, z, 0.6);
      }
      mm.end(); nn.end();
    }
    // цитокини: от макрофага към съда
    if (lv.ck) {
      const im = lv.ck, n = Math.round(cl(ck / 2, 0, 1) * 30); im.begin();
      for (let j = 0; j < n; j++) {
        const p = lv.P[(j * 5 + 2) % lv.P.length], u = fr(p[0] + t * 0.3);
        const x = mix(MACP[0], MACP[0] + 1.6 + 2.4 * p[1], u) + 0.3 * Math.sin(t * 2 + j);
        const y = mix(MACP[1] + 0.5, VY - VR + 0.1, u), z = mix(MACP[2], 0.1 - 0.5 * p[2], u);
        im.add(x, y, z, 1 - 0.4 * u);
        if (j === 0) lv.lab.ck = [V3(T, x, y, z), V3(T, x - 2.4, y + 1.4, z)];
      }
      im.end();
    }
    // гной
    const nd = Math.round(cl(Math.pow(cl(pus, 0, 4) / 4, 0.45), 0, 1) * 16);
    if (lv.dead) {
      const im = lv.dead, inn = lv.deadn; im.begin(); inn.begin();
      for (let j = 0; j < nd; j++) {                       // купчина: плътна в центъра, разширява се с обема на гнойта
        const p = lv.P[(j * 11 + 7) % lv.P.length], a = j * 2.4, rr = 0.25 * Math.sqrt(j + 0.5);
        const x = 2.0 + rr * Math.cos(a), y = -1.2 + 0.32 * p[2] + 0.18 * (j % 3), z = 0.45 + rr * Math.sin(a) * 0.45;
        ax.set(p[0] - 0.5, p[1] - 0.5, p[2] - 0.5).normalize(); q.setFromAxisAngle(ax, p[3] * 6.3);
        im.add(x, y, z, 0.5, 0.42, 0.5, q); inn.add(x, y, z, 0.44, 0.36, 0.44, q);
      }
      im.end(); inn.end();
    }
    if (nd > 0) lv.lab.pus = [V3(T, 2.0, -0.7, 0.5), V3(T, 4.4, 0.9, 0.5)];
    else delete lv.lab.pus;
    // хемотаксис: стрелки от съда към бактериите (етап 4)
    const showArr = i === 3;
    lv.arr.forEach((a, k) => {
      a.visible = showArr;
      if (!showArr) return;
      const x0 = -3.6 + k * 2.4;
      a.set(V3(T, x0, VY - VR - 0.1, 0.4), V3(T, x0 + 0.5, -1.2, 0.5));
    });
    // етикети на модела
    lv.lab.mac = [V3(T, MACP[0], MACP[1] + 0.9, MACP[2]), V3(T, MACP[0] - 2.2, MACP[1] + 3.0, MACP[2])];
    lv.lab.endo = [V3(T, 3.6, VY + 0.4, -VR + 0.3), V3(T, 5.4, VY + 2.4, -1.4)];        // задната стена (вижда се през среза)
    lv.lab.bm = [V3(T, 6.6, VY + 0.2, 0.2), V3(T, 8.2, VY + 1.2, 0.2)];
    lv.lab.tiss = [V3(T, 5.2, -1.6, 0.35), V3(T, 7.0, -3.0, 0.4)];
    lv.lab.sep = bacr ? [V3(T, 3.0, VY, 0.8), V3(T, 4.6, VY + 2.6, 0.8)] : null;
    if (!lv.lab.sep) delete lv.lab.sep;
    // съдът се разширява с цитокините (вазодилатация)
    if (lv.org) { const s = 1 + 0.06 * cl(ck / 2, 0, 1); lv.org.scale.set(1, s, s); }
  }

  // ---------- ниво „неутрофил отблизо“ (1 единица = 1 µm, клетката ×6) ----------
  function buildNeut(ctx, T) {
    const g = new T.Group(), lv = { g, lab: {}, D: [] };
    lv.U = { uPh: { value: 0 }, uDir: { value: new T.Vector3(1, 0, 0.3).normalize() } };
    orgLoad("leuk_cells", { tint: [1, 1, 1], variation: 0.05, scale: 2.2, roughness: 0.52,
      clearcoat: ctx.real && !ctx.low ? 0.5 : 0, neu_m: { opacity: 0.55, transparent: true } }).then(o => {
      if (ctx.dead) { o.userData.dispose(); return; }
      lv.D.push(o.userData.dispose);
      const G = grab(o, ["neu_m", "neu_n", "rod"]);
      const mm = new T.Mesh(G.neu_m, cellMat(T, COL.neu, { op: 0.5 }));
      mm.scale.setScalar(6); mm.renderOrder = 3; patchPseudo(mm.material, lv.U); g.add(mm); lv.mem = mm;
      const nn = new T.Mesh(G.neu_n, cellMat(T, COL.nuc)); nn.scale.setScalar(6); g.add(nn); lv.nuc = nn;
      lv.bac = new T.Mesh(G.rod, cellMat(T, COL.bac, { rough: 0.5 })); lv.bac.scale.setScalar(1.1); g.add(lv.bac);
      lv.g1 = pool(T, new T.SphereGeometry(0.34, 10, 8), cellMat(T, COL.g1, { rough: 0.45 }), 46);
      lv.g2 = pool(T, new T.SphereGeometry(0.27, 10, 8), cellMat(T, COL.g2, { rough: 0.45 }), 46);
      g.add(lv.g1, lv.g2);
      lv.burst = new T.Mesh(new T.SphereGeometry(1, 18, 12), new T.MeshBasicMaterial({ color: lin(T, COL.g1), transparent: true, opacity: 0.0, depthWrite: false }));
      lv.ph = new T.Mesh(new T.SphereGeometry(1.5, 20, 14), cellMat(T, COL.neu, { op: 0.34, rough: 0.4 }));
      lv.ph.visible = false; lv.ph.renderOrder = 2;
      g.add(lv.burst, lv.ph);
      lv.ready = 1;
    }).catch(e => console.error(e));
    lv.seed = RNG(23); lv.P = []; for (let i = 0; i < 60; i++) lv.P.push([lv.seed(), lv.seed(), lv.seed()]);
    return lv;
  }
  // псевдопод: върховете близо до посоката uDir се изтеглят напред и образуват чаша около бактерията
  function patchPseudo(mat, U) {
    const ob = mat.onBeforeCompile;
    mat.onBeforeCompile = sh => {
      if (ob) ob(sh);
      Object.assign(sh.uniforms, U);
      sh.vertexShader = sh.vertexShader.replace("#include <common>", "#include <common>\nuniform float uPh;\nuniform vec3 uDir;")
        .replace("#include <begin_vertex>", `#include <begin_vertex>
 { vec3 n=normalize(transformed); float c=dot(n,uDir);
   float cup=smoothstep(0.35,0.95,c)*uPh;             // чашката се издува напред
   float rim=smoothstep(0.1,0.55,c)*(1.0-smoothstep(0.75,0.98,c))*uPh;
   transformed += uDir*cup*0.55 + n*rim*0.42 - n*cup*0.18; }`);
    };
    mat.customProgramCacheKey = () => "leukPseudo";
    mat.needsUpdate = true;
  }
  function updNeut(ctx, lv, i, dt) {
    if (!lv.mem) return;
    const T = ctx.T, v = ctx.v, t = ctx.t, q = new T.Quaternion(), ax = new T.Vector3();
    const op = cl(v.op || 0.2, 0, 1.6), cyc = fr(t * (0.07 + 0.05 * op));     // колкото по-добра опсонизация, толкова по-бърз цикъл
    const eat = cl((cyc - 0.1) / 0.35, 0, 1), inside = cyc > 0.5;
    lv.U.uPh.value = inside ? 0 : eat;
    const d = lv.U.uDir.value, R = 6;
    const bx = inside ? mix(R * 0.72, R * 0.3, cl((cyc - 0.5) / 0.3, 0, 1)) : mix(R * 1.32, R * 0.78, eat);
    lv.bac.position.set(d.x * bx, d.y * bx, d.z * bx);
    ax.set(0.2, 1, 0.3).normalize(); lv.bac.quaternion.setFromAxisAngle(ax, t * 0.5);
    lv.bac.scale.setScalar(inside ? mix(1.1, 0.55, cl((cyc - 0.6) / 0.35, 0, 1)) : 1.1);
    // гранули: пътуват към фагозомата, когато бактерията е вътре
    const gp = inside ? cl((cyc - 0.5) / 0.3, 0, 1) : 0;
    [[lv.g1, 0], [lv.g2, 1]].forEach(([im, kk]) => {
      if (!im) return; im.begin();
      for (let j = 0; j < 22; j++) {
        const p = lv.P[(j * 2 + kk) % lv.P.length];
        const a = p[0] * 6.283, b = Math.acos(2 * p[1] - 1), rr = (2.2 + 2.2 * p[2]);
        const hx = rr * Math.sin(b) * Math.cos(a), hy = rr * Math.cos(b) * 0.9, hz = rr * Math.sin(b) * Math.sin(a);
        const u = gp * cl(1.4 * p[2] + 0.2, 0, 1);
        const x = mix(hx, d.x * bx, u), y = mix(hy, d.y * bx, u), z = mix(hz, d.z * bx, u);
        im.add(x, y + 0.1 * Math.sin(t + j), z, 1 - 0.4 * u);
        if (j === 0) lv.lab[kk ? "g2" : "g1"] = [V3(T, x, y, z), V3(T, kk ? 7.0 : -8.0, -5.2, z)];   // долу вдясно / долу вляво
      }
      im.end();
    });
    // респираторен взрив: кратко светене около фагозомата
    const bu = inside ? Math.max(0, Math.sin((cyc - 0.5) / 0.4 * Math.PI)) : 0;
    if (lv.ph) { lv.ph.visible = inside; lv.ph.position.copy(lv.bac.position); lv.ph.scale.setScalar(mix(1.0, 0.8, gp)); }
    lv.burst.position.copy(lv.bac.position);
    lv.burst.scale.setScalar(1.1 + 1.5 * bu);
    lv.burst.material.opacity = 0.42 * bu;
    lv.nuc.rotation.y = 0.12 * Math.sin(t * 0.3);
    lv.mem.rotation.y = lv.nuc.rotation.y;
    lv.lab.neu = [V3(T, -R * 0.78, R * 0.42, 0), V3(T, -R * 1.45, R * 0.92, 0)];
    lv.lab.nuc = [V3(T, 0.4, 1.3, 1.4), V3(T, 5.6, 5.2, 1.4)];
    lv.lab.bac = [lv.bac.position.clone(), V3(T, 9.5, -0.6, 0)];
    lv.lab.phag = inside ? [lv.bac.position.clone(), V3(T, 9.0, 2.6, 0)] : null;
    if (!lv.lab.phag) delete lv.lab.phag;
    lv.lab.pseu = !inside && eat > 0.25 ? [V3(T, d.x * R * 1.05, d.y * R * 1.05 + 1.5, d.z * R * 1.05), V3(T, d.x * R * 1.3 + 1, R * 1.1, d.z * R)] : null;
    if (!lv.lab.pseu) delete lv.lab.pseu;
  }

  // ---------- ниво „лимфен възел“: вляво възелът (1 единица ≈ 0,6 mm), вдясно „лупа“ на един фоликул ----------
  // В лупата радиусът на лимфоцита е 1 единица (≈ 3,5 µm): дендритна клетка → Т-хелпер → В-лимфоцит → плазматична клетка → IgG.
  const FOLL = [[2.59, 0.75, -0.22, 0.65], [1.51, 1.47, -0.19, 0.55], [-0.06, 1.73, -0.12, 0.57], [-1.60, 1.44, -0.21, 0.51],
    [-2.64, 0.69, -0.14, 0.68], [-2.84, -0.27, -0.17, 0.54], [-2.15, -1.15, -0.23, 0.68], [-0.77, -1.66, -0.17, 0.65],
    [0.84, -1.65, -0.18, 0.59], [2.20, -1.12, -0.21, 0.51]];
  // разположение: iPad — един до друг; телефон — възелът горе, лупата долу (етикетите са в света, в същите единици)
  const NL = sm => sm
    ? { nx: 0, ny: 6.4, ns: 1.25, cx: 0, cy: -4.6, R: 6.3, fi: 8,
      lab: { foll: [5.0, 2.4], dend: [-5.0, 2.4], th: [5.0, 0.2], bly: [5.6, -7.4], pla: [-4.8, -11.5], ab: [4.8, -11.5] } }
    : { nx: -7.4, ny: 0.5, ns: 1.45, cx: 7.9, cy: 0, R: 6.6, fi: 0,
      lab: { foll: [-1.4, -5.6], dend: [2.0, 7.9], th: [9.6, 8.0], bly: [14.0, 5.0], pla: [3.0, -7.9], ab: [12.6, -6.9] } };
  // клетките в лупата (местни координати при радиус на лупата 6,3; +z е към камерата)
  const ZC = { dc: [-2.55, 0.45, -0.3, 2.1], th: [0.45, 1.8, 0.25, 0.9], b: [2.15, 0.2, 0.15, 0.9], pla: [0.25, -3.0, 0.0, 1.75],
    cl: [[3.9, 1.8, -0.15], [4.3, -0.7, 0.0], [3.05, 3.15, -0.3]],
    bg: [[-4.6, 3.6], [-1.4, 4.9], [1.9, 4.6], [-5.4, -1.6], [-4.1, -3.9], [-1.9, -5.1], [2.9, -5.0], [5.2, -2.6], [5.4, 0.9], [-0.8, -1.0], [4.4, 3.6], [-3.0, 2.9]] };
  function yGeo(T) {   // опростено антитяло „Y“ (в опростения режим молекулата от PDB не се тегли)
    const parts = [[0, -0.16, 0, 0], [0.13, 0.1, 0, -0.62], [-0.13, 0.1, 0, 0.62]], P = [], N = [];
    parts.forEach(([x, y, z, a]) => {
      const c = new T.CylinderGeometry(0.06, 0.06, 0.32, 8).toNonIndexed(); c.rotateZ(a); c.translate(x, y, z);
      P.push(...c.attributes.position.array); N.push(...c.attributes.normal.array); c.dispose();
    });
    const g = new T.BufferGeometry(); g.setAttribute("position", new T.Float32BufferAttribute(P, 3)); g.setAttribute("normal", new T.Float32BufferAttribute(N, 3));
    return g;
  }
  function buildNode(ctx, T) {
    const g = new T.Group(), Lo = NL(ctx.small), lv = { g, lab: {}, D: [], L: Lo };
    const nd = lv.nd = new T.Group(); nd.position.set(Lo.nx, Lo.ny, 0); nd.scale.setScalar(Lo.ns); g.add(nd);
    const zm = lv.zm = new T.Group(); zm.position.set(Lo.cx, Lo.cy, 0); g.add(zm);
    const zi = lv.zi = new T.Group(); zi.scale.setScalar(Lo.R / 6.3); zm.add(zi);
    // фон на лупата: тъмен диск с лек преход към ръба и тънък светъл пръстен; линии от фоликула до лупата
    const cv = document.createElement("canvas"); cv.width = cv.height = 128;
    const c2 = cv.getContext("2d"), gr = c2.createRadialGradient(64, 64, 8, 64, 64, 64);
    gr.addColorStop(0, "#3a3842"); gr.addColorStop(0.8, "#2a2930"); gr.addColorStop(1, "#202026"); c2.fillStyle = gr; c2.fillRect(0, 0, 128, 128);
    const tex = new T.CanvasTexture(cv); tex.encoding = T.sRGBEncoding;
    const disk = new T.Mesh(new T.CircleGeometry(6.3, 72), new T.MeshBasicMaterial({ map: tex, toneMapped: false }));
    disk.position.z = -2.4; zi.add(disk);
    const LM = new T.LineBasicMaterial({ color: 0xdedbe6, transparent: true, opacity: 0.6, toneMapped: false });
    const ring = new T.Mesh(new T.TorusGeometry(6.3, 0.05, 6, 120), new T.MeshBasicMaterial({ color: 0xdedbe6, toneMapped: false }));
    zi.add(ring);
    const f = FOLL[Lo.fi], fr0 = new T.Mesh(new T.TorusGeometry(f[3] * 1.12, 0.035, 6, 64), ring.material);
    fr0.position.set(f[0], f[1], 0.3); nd.add(fr0);
    lv.con = new T.LineSegments(new T.BufferGeometry().setAttribute("position", new T.Float32BufferAttribute(new Float32Array(12), 3)), LM);
    lv.con.frustumCulled = false; g.add(lv.con);
    lv.D.push(() => { tex.dispose(); disk.geometry.dispose(); disk.material.dispose(); ring.geometry.dispose(); ring.material.dispose();
      fr0.geometry.dispose(); lv.con.geometry.dispose(); LM.dispose(); });
    orgLoad("leuk_node", { variation: 0.06, dark: 0.1, scale: 1.1, roughness: 0.6,
      clearcoat: ctx.real && !ctx.low ? 0.3 : 0, cap: { tint: [0.96, 0.86, 0.88] }, cortex: { tint: [1, 1, 1] }, foll: { tint: [1, 1, 1] },
      med: { tint: [0.94, 0.84, 0.86] }, vas: { tint: [1, 1, 1] }, aff: { tint: [1, 1, 1] } }).then(o => {
      if (ctx.dead) { o.userData.dispose(); return; }
      lv.D.push(o.userData.dispose); nd.add(o); lv.ready = 1;
    }).catch(e => console.error(e));
    orgLoad("leuk_cells", { tint: [1, 1, 1], variation: 0.05, scale: 2.2 }).then(o => {
      if (ctx.dead) { o.userData.dispose(); return; }
      lv.D.push(o.userData.dispose);
      const G = grab(o, ["lym_ml"]);
      // фоликулите са В-зона: малки В-лимфоцити във възела и плътен фон от лимфоцити в лупата
      lv.ly = pool(T, G.lym_ml, cellMat(T, COL.bly, { rough: 0.6 }), 26); nd.add(lv.ly);
      lv.bg = pool(T, G.lym_ml, cellMat(T, COL.bly, { rough: 0.85, cc: 0.05 }), 12); lv.bg.material.color.multiplyScalar(0.24); zi.add(lv.bg);   // в сянка, извън фокус
    }).catch(e => console.error(e));
    // изваяните клетки (форми по SEM/TEM): лимфоцит с микровили, плазматична клетка в срез, дендритна клетка с антиген
    const cc = ctx.real && !ctx.low ? 0.35 : 0, W = { tint: [1, 1, 1] };
    orgLoad("leuk_lymph", { variation: 0.05, dark: 0.08, scale: 3.0, roughness: 0.5, clearcoat: cc,
      ly_m: W, pla_m: { tint: [1.7, 2.3, 1.12] }, pla_n: W, pla_go: W, pla_er: W, dc_m: W, dc_n: W, dc_ag: W }).then(o => {
      if (ctx.dead) { o.userData.dispose(); return; }
      lv.D.push(o.userData.dispose);
      const M = {}; o.traverse(m => { if (m.isMesh) M[m.name] = m; });
      lv.D.push(() => Object.values(M).forEach(m => { try { m.geometry.dispose(); m.material.dispose(); } catch (e) { } }));   // частите се местят от o
      const lyMat = hex => { const c = lin(T, hex), e = { vc: true, tint: [c.r * 1.2, c.g * 1.2, c.b * 1.12], variation: 0.06, dark: 0.08, scale: 3.0, roughness: 0.5, clearcoat: cc };
        const m = orgKey(ORG.material({}, e), e); m.vertexColors = true; lv.D.push(() => m.dispose()); return m; };
      const mTh = lyMat(COL.lym), mB = lyMat(COL.bly);
      const cell = (geo, mat, p) => { const m = new T.Mesh(geo, mat); m.position.set(p[0], p[1], p[2]); m.scale.setScalar(p[3]); zi.add(m); return m; };
      lv.th = cell(M.ly_m.geometry, mTh, ZC.th);
      lv.b = cell(M.ly_m.geometry, mB, ZC.b);
      lv.cl = ZC.cl.map(p => cell(M.ly_m.geometry, mB, [p[0], p[1], p[2], 0.001]));
      // дендритна клетка с комплексите антиген–MHC II (оранжево)
      const dc = lv.dc = new T.Group(); dc.add(M.dc_m, M.dc_ag); dc.position.set(ZC.dc[0], ZC.dc[1], ZC.dc[2]); dc.scale.setScalar(ZC.dc[3]); zi.add(dc);
      // плазматична клетка в срез: ядро „колело“, концентричен гранулярен ЕР, Голджи до ядрото
      const pl = lv.pla = new T.Group(); pl.add(M.pla_m, M.pla_n, M.pla_go, M.pla_er);
      pl.position.set(ZC.pla[0], ZC.pla[1], ZC.pla[2]); pl.scale.setScalar(ZC.pla[3]); zi.add(pl);
      // малка дендритна клетка във възела: идва по аферентния лимфен съд
      lv.dcs = new T.Mesh(M.dc_m.geometry, M.dc_m.material); lv.dcs.scale.setScalar(0.3); nd.add(lv.dcs);
      lv.ready2 = 1;
    }).catch(e => console.error(e));
    // антитела IgG: PDB молекула (в реалистичния режим), иначе опростено „Y“
    const abMat = cellMat(T, COL.ab, { em: COL.ab, ei: 0.35, rough: 0.4 });
    lv.ab = pool(T, yGeo(T), abMat, 24); zi.add(lv.ab);
    lv.abs = pool(T, yGeo(T), abMat, 24); nd.add(lv.abs);
    if (ctx.real) MK.loadMesh(T, "m/mol/igg.txt").then(geo => {
      if (!geo || ctx.dead) return;
      const gg = geo.clone(); gg.computeBoundingBox(); const bb = gg.boundingBox, c = bb.getCenter(new T.Vector3()), s = bb.getSize(new T.Vector3());
      gg.translate(-c.x, -c.y, -c.z); const k = 0.8 / Math.max(s.x, s.y, s.z); gg.scale(k, k, k); if (!gg.attributes.normal) gg.computeVertexNormals();
      const old = lv.ab.geometry; lv.ab.geometry = gg; old.dispose(); lv.D.push(() => gg.dispose());
    }).catch(e => console.warn("leuko-3d: igg", e && e.message));
    lv.seed = RNG(31); lv.P = []; for (let i = 0; i < 60; i++) lv.P.push([lv.seed(), lv.seed(), lv.seed()]);
    lv.v = new T.Vector3(); lv.w = new T.Vector3();
    return lv;
  }
  function updNode(ctx, lv, i, dt) {
    const T = ctx.T, v = ctx.v, t = ctx.t, q = new T.Quaternion(), ax = new T.Vector3(), Lo = lv.L, nd = lv.nd, zi = lv.zi;
    const Ab = cl(v.Ab || 0, 0, 3.2), Th = cl(v.Th || 0, 0, 3);
    // лупата гледа към камерата (дискът и пръстенът остават концентрични)
    if (ctx.G.cam) { lv.zm.lookAt(ctx.G.cam.position); }
    lv.g.updateMatrixWorld(true);
    const W = (o, x, y, z) => o.localToWorld(new T.Vector3(x, y, z));
    // линии от фоликула до лупата
    {
      const f = FOLL[Lo.fi], F = W(nd, f[0], f[1], 0.3), C = W(zi, 0, 0, 0), u = C.clone().sub(F).normalize(), p = new T.Vector3(-u.y, u.x, 0);
      const rf = f[3] * 1.12 * Lo.ns, a = lv.con.geometry.attributes.position, A = [F.clone().addScaledVector(p, rf), C.clone().addScaledVector(p, Lo.R),
        F.clone().addScaledVector(p, -rf), C.clone().addScaledVector(p, -Lo.R)];
      A.forEach((P, j) => a.setXYZ(j, P.x, P.y, P.z)); a.needsUpdate = true;
    }
    const lab = (k, P) => { const L2 = Lo.lab[k]; lv.lab[k] = [P, new T.Vector3(L2[0], L2[1], P.z)]; };
    // възелът: дендритната клетка идва по аферентния съд; В-лимфоцитите пълнят фоликулите
    if (lv.dcs) {
      const u = cl(fr(t * 0.06) * 1.6, 0, 1);
      lv.dcs.position.set(mix(-2.1, -1.2, u), mix(3.3, 1.2, u), 0.42); lv.dcs.rotation.y = t * 0.3;
    }
    if (lv.ly) {
      const mm = lv.ly; mm.begin();
      const n = cl(Math.round(16 + 10 * cl(Th / 1.2, 0, 1)), 16, 26);
      for (let j = 0; j < n; j++) {
        const f = FOLL[j % FOLL.length], p = lv.P[j % lv.P.length];
        const a = p[0] * 6.283 + t * 0.2, r = f[3] * (0.28 + 0.46 * p[1]);
        ax.set(p[0] - 0.5, p[1] - 0.5, p[2] - 0.5).normalize(); q.setFromAxisAngle(ax, t * 0.4 + j);
        mm.add(f[0] * 0.93 + r * Math.cos(a), f[1] * 0.93 + r * Math.sin(a) * 0.8, 0.24 + 0.1 * p[2] + 0.05 * Math.sin(t + j), 0.14, 0.14, 0.14, q);
      }
      mm.end();
    }
    if (lv.bg) {   // фон в лупата: другите лимфоцити на фоликула
      const mm = lv.bg; mm.begin();
      ZC.bg.forEach((b, j) => { const p = lv.P[j]; ax.set(p[0] - 0.5, p[1] - 0.5, p[2] - 0.5).normalize(); q.setFromAxisAngle(ax, t * 0.1 + j);
        mm.add(b[0], b[1], -1.9 - 0.3 * p[2], 0.78, 0.78, 0.78, q); });
      mm.end();
    }
    // лупата: Т-хелперът „опипва“ дендрита; В-клетката се дели ∝ Th; плазматичната клетка отделя IgG ∝ Ab
    if (lv.ready2) {
      lv.dc.rotation.set(0.06 * Math.sin(t * 0.4), 0.12 * Math.sin(t * 0.27), 0.05 * Math.sin(t * 0.33));
      lv.th.rotation.y = t * 0.12; lv.th.position.x = ZC.th[0] + 0.05 * Math.sin(t * 0.9);
      lv.b.rotation.y = -t * 0.1;
      const c3 = cl(Th / 1.5, 0, 1) * 3;
      lv.cl.forEach((m, j) => { const s = 0.9 * cl(c3 - j, 0, 1); m.scale.setScalar(Math.max(0.001, s)); m.visible = s > 0.02; m.rotation.y = t * 0.1 + j; });
      lv.pla.rotation.set(0.04 * Math.sin(t * 0.3), 0.08 * Math.sin(t * 0.21), 0.03 * Math.sin(t * 0.4));
      lab("dend", W(zi, ZC.dc[0] - 0.4, ZC.dc[1] + 0.5, ZC.dc[2] + 0.5));
      lab("th", W(zi, ZC.th[0], ZC.th[1] + 0.5, ZC.th[2] + 0.6));
      lab("bly", W(zi, ZC.b[0] + 0.4, ZC.b[1] + 0.3, ZC.b[2] + 0.6));
      lab("pla", W(zi, ZC.pla[0] - 0.6, ZC.pla[1] - 0.4, 0.2));
    }
    {
      const im = lv.ab, n = Math.round(cl(Ab / 2, 0, 1) * 24); im.begin(); let a0 = null;
      for (let j = 0; j < n; j++) {
        const p = lv.P[(j * 3 + 1) % lv.P.length], u = fr(p[0] + t * 0.07);
        const ang = -0.75 + 1.0 * p[1], d = 1.6 + 3.3 * u;
        const x = ZC.pla[0] + 0.9 + d * Math.cos(ang), y = ZC.pla[1] + 0.25 + d * Math.sin(ang) * 0.8, z = 0.3 + 0.6 * p[2];
        const s = (1 - Math.pow(u, 6)) * cl(u * 8, 0, 1);
        ax.set(p[2] - 0.5, p[0] - 0.5, p[1] - 0.5).normalize(); q.setFromAxisAngle(ax, t * 0.5 + j * 1.7);
        im.add(x, y, z, s, s, s, q);
        if (u > 0.35 && u < 0.75 && (!a0 || x > a0[0])) a0 = [x, y, z];
      }
      im.end();
      if (n && a0) lab("ab", W(zi, a0[0], a0[1], a0[2])); else delete lv.lab.ab;
    }
    {   // във възела антителата излизат през медулата по еферентния съд, броят ∝ Ab
      const im = lv.abs, n = Math.round(cl(Ab / 2, 0, 1) * 14); im.begin();
      for (let j = 0; j < n; j++) {
        const p = lv.P[(j * 5 + 2) % lv.P.length], u = fr(p[0] + t * 0.18), s = 0.8 * (1 - 0.3 * u);
        ax.set(0, 0, 1); q.setFromAxisAngle(ax, p[1] * 6.28 + t);
        im.add(mix(2.6, 5.6, u) + 0.2 * Math.sin(t + j), mix(-0.4 + p[1] * 0.8, -1.6 + p[1] * 2.4, u), mix(0.1, 0.3 + p[2] * 0.5, u), s, s, s, q);
      }
      im.end();
    }
    const ff = FOLL[Lo.fi]; lab("foll", W(nd, ff[0] - ff[3] * 0.7, ff[1] - ff[3] * 0.6, 0.3));
  }

  // ---------- сцена ----------
  function build(ctx, H) {
    const { G, T } = ctx; H.ctx = ctx; ctx.low = LOW(); ctx.real = REAL(); ctx.get = H.get; ctx.wrap = G.cv.parentElement;
    ctx.si = -1; ctx.t = 0; ctx.v = {}; ctx.labels = []; ctx.T = T; ctx.G = G; ctx.small = !!H.small;
    S1K.env(G, { dim: 0.7, exposure: 0.95 });
    if (!ORG.meta.leuk_cells) {
      ORG.meta.leuk_cells = { f: "org_leuk_cells", n: "Leukocytes", a: "PhysioNova", u: "#", lic: "" };
      ORG.meta.leuk_focus = { f: "org_leuk_focus", n: "Inflammatory focus", a: "PhysioNova", u: "#", lic: "" };
      ORG.meta.leuk_node = { f: "org_leuk_node", n: "Lymph node", a: "PhysioNova", u: "#", lic: "" };
    }
    if (!ORG.meta.leuk_lymph) {
      ORG.meta.leuk_lymph = { f: "org_leuk_lymph", n: "Lymphatic cells", a: "PhysioNova", u: "#", lic: "" };
    }
    ctx.lead = S1K.leaders(T, 7); G.scene.add(ctx.lead.obj);
    ctx.LV = { blood: buildBlood(ctx, T), focus: buildFocus(ctx, T), neut: buildNeut(ctx, T), node: buildNode(ctx, T) };
    for (const k in ctx.LV) { ctx.LV[k].g.visible = false; G.scene.add(ctx.LV[k].g); }
  }
  const BL = { blood: ["neu", "lym", "mon", "eos", "bas", "rbc"], focus: ["bac", "mac", "ck", "endo", "tiss"],
    neut: ["neu", "nuc", "g1", "g2", "bac"], node: ["foll", "dend", "th", "bly", "pla", "ab"] };
  function setLabels(ctx, i) {
    const k = LEVELS[i], lv = ctx.LV[k]; ctx.labels.length = 0; ctx.labDirty = false;
    let names = BL[k].slice();
    if (k === "focus") {
      if (i === 2) names = ["neu", "endo", "bm", "ck", "tiss"];
      if (i === 3) names = ["dia", "neu", "bac", "endo", "mac"];
      if (i === 7) names = ["bac", "pus", "neu", "tiss", "sep"];
    }
    if (k === "blood" && i === 5) names = ["neu", "lym", "mon", "rbc"];
    if (k === "blood" && i === 0) names = ["neu", "lym", "mon", "eos", "bas"];
    if (k === "neut") names = ["neu", "nuc", "g1", "g2", "bac", "phag", "pseu"].filter(n => lv.lab[n]).slice(0, 5);
    const list = names.filter(n => lv.lab[n]).map(n => [tr(TX[n] || n), lv.lab[n][0], lv.lab[n][1]]);
    ctx.lead.set(list).forEach(x => ctx.labels.push(x));
  }
  function credit(ctx, i) {
    const k = LEVELS[i], w = ctx.wrap;
    if (k === "blood") return ORG.credit(w, ["rbc"]);
    let c = w.querySelector(".credit3d.org"); if (c) c.style.display = "none";
  }
  function select(ctx, i) {
    ctx.si = i; for (const k in ctx.LV) ctx.LV[k].g.visible = k === LEVELS[i];
    credit(ctx, i); setLabels(ctx, i);
    const card = ctx.wrap.closest(".stage-card"), lg = card && card.querySelector(".legend");
    if (lg) lg.innerHTML = legend(i).map(r => '<span><i class="' + (r[2] || "dot") + '" style="background:' + r[0] + '"></i>' + r[1] + "</span>").join("");
  }
  const SM = ["Nb", "Nt", "Ly", "Mo", "CK", "Mt", "Tb", "CRP", "Ab", "Th", "logB", "pus", "op", "MAP", "WBC", "ANC", "bandsP", "bac", "dx"];
  function update(ctx, i, dt) {
    const S = (ctx.state = ctx.get() || MOCK()), v = ctx.v, e = ctx.si < 0 ? 1 : 1 - Math.exp(-dt * 6);
    for (const k of SM) { const x = +S[k]; if (!Number.isFinite(x)) continue; v[k] = v[k] == null ? x : v[k] + (x - v[k]) * e; }
    v.p = S.p || {}; ctx.t += dt;
    if (ctx.si !== i) select(ctx, i);
    const k = LEVELS[i], lv = ctx.LV[k];
    if (k === "blood") updBlood(ctx, lv, i, dt);
    else if (k === "focus") updFocus(ctx, lv, i, dt);
    else if (k === "neut") updNeut(ctx, lv, i, dt);
    else updNode(ctx, lv, i, dt);
    if (lv.ready && !lv.labOk) { lv.labOk = 1; ctx.labDirty = true; }
    // всички шейдъри наведнъж, щом всичко е заредено: без насичане при първото показване на всеки етап
    if (!ctx.pre && ctx.G.ren && ctx.G.cam && ["blood", "focus", "neut", "node"].every(n => ctx.LV[n].ready) && ctx.LV.node.ready2) {
      ctx.pre = 1; const vis = {}; for (const n in ctx.LV) { vis[n] = ctx.LV[n].g.visible; ctx.LV[n].g.visible = true; }
      try { ctx.G.ren.compile(ctx.G.scene, ctx.G.cam); } catch (e) { /* само оптимизация */ }
      for (const n in ctx.LV) ctx.LV[n].g.visible = vis[n];
    }
    if ((ctx.fT = (ctx.fT || 0) + dt) > 0.25) { ctx.fT = 0; ctx.labDirty = true; }
    if (ctx.labDirty) setLabels(ctx, i);
  }
  function stats(ctx, i) {
    const s = ctx.state; if (!s) return []; const p = s.p || {};
    if (i === 0) return [[tr(TX.sWBC), fx(s.WBC, 1) + tr(TX.u9)], [tr(TX.sLy), fx(s.Ly, 1) + tr(TX.u9)]];
    if (i === 1) return [[tr(TX.sB), "10^" + fx(s.logB, 1)], [tr(TX.sCK), fx(s.CK, 2)]];
    if (i === 2) return [[tr(TX.sAdh), fx(p.ADH) + " %"], [tr(TX.sANC), fx(s.ANC, 1) + tr(TX.u9)]];
    if (i === 3) return [[tr(TX.sNt), fx(s.Nt) + tr(TX.u6)], [tr(TX.sBand), fx(s.bandsP) + " %"]];
    if (i === 4) return [[tr(TX.sOp), "× " + fx(s.op, 2)], [tr(TX.sPus), fx(s.pus, 2) + " mL"]];
    if (i === 5) return [[tr(TX.sWBC), fx(s.WBC, 1) + tr(TX.u9)], [tr(TX.sTb), fx(s.Tb, 1) + tr(TX.deg) + " · CRP " + fx(s.CRP) + tr(TX.mgl)]];
    if (i === 6) return [[tr(TX.sAb), fx(s.Ab, 2)], [tr(TX.sTh), fx(s.Th, 2)]];
    return [[tr(TX.sDx), tr(TX.dx[cl(Math.round(s.dx || 0), 0, 3)])], [tr(TX.sMAP), fx(s.MAP) + tr(TX.mmhg)]];
  }
  function dispose(ctx) {
    if (!ctx || ctx.dead) return; ctx.dead = true;
    try {
      for (const k in ctx.LV || {}) { const lv = ctx.LV[k]; (lv.D || []).forEach(f => { try { f(); } catch (e) { } }); if (lv.rbcD) lv.rbcD(); }
      const sc = ctx.G.scene; S1K.dispose(sc);
      sc.traverse(o => { if (o.isInstancedMesh && o.dispose) o.dispose(); });
      if (sc.environment && sc.environment.dispose && !(sc.environment.userData && sc.environment.userData.shared)) { try { sc.environment.dispose(); } catch (e) { } }
      sc.environment = null;
    } catch (e) { /* вече изчистено */ }
  }
  (window.SEC3D = window.SEC3D || {})[ID] = {
    mount(wrap, get) {
      const H = { get, small: innerWidth <= 700 };
      const frames = foc.map((f, i) => (H.small ? [f[0], f[1] + mobY[i], f[2], f[3] * mobile[i], f[4], f[5]] : f));
      const first = frames[0], par = wrap.parentNode, next = wrap.nextSibling; wrap.remove();
      const sv = stageViewer(par, {
        id: wrap.id, title: tr(L("От кръвта до лимфния възел", "From the blood to the lymph node")),
        intro: tr(L("Осем етапа: петте левкоцита, тревогата на макрофага, ролирането и адхезията, диапедезата, фагоцитозата, кръвната картина, лимфния възел и изхода. Всичко следва модела.",
          "Eight stages: the five leukocytes, the macrophage's alarm, rolling and adhesion, diapedesis, phagocytosis, the blood count, the lymph node and the outcome. Everything follows the model.")),
        h: parseInt(wrap.style.height, 10) || 460, dur: 9,
        cam: { target: first.slice(0, 3), r: first[3], th: first[4], phi: first[5], fov: 38, min: 4, max: 90 },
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
