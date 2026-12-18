/* cbf-3d.js — 3D за темата „Мозъчен кръвоток и вътречерепно налягане“ (SEC3D.cbf).
   Три нива, всички от истински или офлайн изваяни модели (виж design/tools/sculpt/):
   • brain   — мозъкът (org_brain, Sketchfab CC BY) и истинското артериално дърво „Arteriae Cerebri“ (mp.reaviz.info, CC BY),
               подрязано и напаснато към мозъка (cbf_art.py); кръв тече по осите на сънните, гръбначните и мозъчните артерии; етапи 1 и 7;
   • vessel  — мозъчна артериола в надлъжен разрез (arteriole.py): ендотел, еластична мембрана, гладкомускулни клетки, адвентиция;
               радиусът следва r от модела със запазена площ на стената; етапи 2–3;
   • section — фронтален срез на главата (headsec.py, рисувана текстура + маска); шейдърът рисува хематома, камерите, изместването
               на средната линия, заличаването на браздите и исхемичното избледняване по модела; етапи 4–6.
   3D само чете getState(); не смята физиология. */
(function () {
  const ID = "cbf";
  const EN = (window.__EN = window.__EN || {}), L = (bg, en) => { if (en) EN[bg] = en; return bg; };
  const tr = s => (window.PHYS_LANG === "en" && EN[s]) || s;
  const fx = (x, d) => (Number.isFinite(x) ? x.toFixed(d || 0) : "—").replace(".", window.PHYS_LANG === "en" ? "." : ",").replace("-", "−");
  const cl = (x, a, b) => Math.min(b, Math.max(a, x)), fr = x => x - Math.floor(x), mix = (a, b, u) => a + (b - a) * u;
  const LOW = () => typeof LOWGPU !== "undefined" && !!LOWGPU;
  const REAL = () => typeof MK === "undefined" || MK.real !== false;
  const RNG = seed => () => (seed = (seed * 1664525 + 1013904223) >>> 0) / 4294967296;
  const css = h => "#" + ("000000" + h.toString(16)).slice(-6);
  const lin = (T, h) => (typeof LIN === "function" ? LIN(T, h) : new T.Color(h).convertSRGBToLinear());
  const COL = { art: 0xe03131, ven: 0x1c7ed6, csf: 0x74c0fc, co2: 0xadb5bd, haem: 0x7a1f2b, muscle: 0xc2566b, brain: 0x8f6f72, endo: 0xd8a2ae, adv: 0xa48aa0,
    rbc: 0xc92a2a, dark: 0x7d1f3a, stem: 0xff6b6b, bone: 0xe1e1e8, gm: 0xa17f88, wm: 0xede2e3, heart: 0xb02a37 };

  const title = L("Кръвта в затворената кутия", "Blood in a closed box");
  const intro = L("Седем етапа: артериите на мозъка, ауторегулацията на артериолата, CO₂ и O₂, Monro–Kellie, ликворът, декомпенсацията и рефлексът на Cushing. Всичко следва модела.",
    "Seven stages: the arteries of the brain, arteriolar autoregulation, CO₂ and O₂, Monro–Kellie, CSF, decompensation and the Cushing reflex. Everything follows the model.");
  const STAGES = [
    { badge: "1", short: L("Кръвоток", "Blood flow"), t: L("Мозъчен кръвоток: 15 % от дебита", "Cerebral blood flow: 15 % of output"),
      d: L("Мозъкът тежи 1,4 kg, но получава <b>750 mL кръв в минута</b> — 50 mL на 100 g. Кръвта идва по двете вътрешни сънни и двете гръбначни артерии, свързани в кръга на Уилис. Тласка я перфузионното налягане: <b>CPP = MAP − ВЧН</b>.",
        "The brain weighs 1.4 kg but receives <b>750 mL of blood per minute</b> — 50 mL per 100 g. Blood arrives through the two internal carotid and two vertebral arteries, joined in the circle of Willis. It is driven by the perfusion pressure: <b>CPP = MAP − ICP</b>.") },
    { badge: "2", short: L("Ауторегулация", "Autoregulation"), t: L("Ауторегулация: постоянен поток", "Autoregulation: constant flow"),
      d: L("Когато налягането се качи, гладкият мускул на артериолата се разтяга и отговаря със <b>свиване</b>; когато падне, съдът се <b>разширява</b>. Затова между MAP ≈ 60 и 160 mmHg кръвотокът остава 50 mL/100 g. Под долната граница потокът пада заедно с налягането.",
        "When pressure rises, the arteriolar smooth muscle is stretched and answers by <b>constricting</b>; when it falls, the vessel <b>dilates</b>. So between MAP ≈ 60 and 160 mmHg flow stays at 50 mL/100 g. Below the lower limit flow falls together with pressure.") },
    { badge: "3", short: L("CO₂ и O₂", "CO₂ and O₂"), t: L("CO₂ и O₂: химичен контрол", "CO₂ and O₂: chemical control"),
      d: L("CO₂ минава през стената, образува H⁺ и <b>отпуска</b> гладкия мускул: всеки mmHg над 40 дава ≈ 3 % повече кръвоток. Хипервентилацията прави обратното и свива съдовете. Кислородът действа едва под PaO₂ ≈ 50 mmHg, когато хипоксията разширява артериолите.",
        "CO₂ crosses the wall, forms H⁺ and <b>relaxes</b> the smooth muscle: each mmHg above 40 gives ≈ 3 % more flow. Hyperventilation does the opposite and constricts the vessels. Oxygen acts only below PaO₂ ≈ 50 mmHg, when hypoxia dilates the arterioles.") },
    { badge: "4", short: L("Monro–Kellie", "Monro–Kellie"), t: L("Monro–Kellie: затворена кутия", "Monro–Kellie: a closed box"),
      d: L("Черепът не се разтяга: мозък 1400 mL, кръв 100 mL и ликвор 150 mL дават постоянен сбор. Растящият хематом първо <b>измества ликвор</b> и венозна кръв, затова ВЧН остава около 10 mmHg. Камерите се свиват, а средната линия се измества.",
        "The skull does not stretch: brain 1400 mL, blood 100 mL and CSF 150 mL add up to a constant. A growing haematoma first <b>displaces CSF</b> and venous blood, so ICP stays near 10 mmHg. The ventricles shrink and the midline shifts.") },
    { badge: "5", short: L("Ликвор", "CSF"), t: L("Ликвор: образуване и оттичане", "CSF: formation and drainage"),
      d: L("Хороидните плексуси в камерите образуват <b>0,35 mL ликвор в минута</b> (500 mL на ден). Той излиза в субарахноидното пространство и се всмуква през арахноидните гранулации в сагиталния синус. В равновесие <b>ВЧН = P<sub>синус</sub> + образуване × съпротивление</b>.",
        "The choroid plexuses in the ventricles form <b>0.35 mL of CSF per minute</b> (500 mL a day). It leaves into the subarachnoid space and is absorbed through the arachnoid granulations into the sagittal sinus. At equilibrium <b>ICP = P<sub>sinus</sub> + formation × resistance</b>.") },
    { badge: "6", short: L("Декомпенсация", "Decompensation"), t: L("Декомпенсация: стръмната крива", "Decompensation: the steep curve"),
      d: L("Когато резервът свърши, всеки нов милилитър вдига налягането все повече: кривата налягане–обем е <b>експоненциална</b>. ВЧН притиска съдовете, CPP пада, артериолите се разширяват докрай и добавят още обем. Под CPP ≈ 50 mmHg кръвотокът започва да спада.",
        "When the reserve is used up, each new millilitre raises pressure more and more: the pressure–volume curve is <b>exponential</b>. ICP squeezes the vessels, CPP falls, the arterioles dilate fully and add yet more volume. Below CPP ≈ 50 mmHg flow begins to fall.") },
    { badge: "7", short: L("Cushing", "Cushing"), t: L("Рефлекс на Cushing", "The Cushing reflex"),
      d: L("Исхемията на продълговатия мозък включва мощен симпатиков отговор: артериалното налягане <b>се качва над ВЧН</b> и връща част от перфузията. Барорецепторите отговарят с <b>брадикардия</b>. Хипертония, бавен пулс и неравно дишане са триадата на Cushing — знак за вклиняване.",
        "Ischaemia of the medulla triggers a powerful sympathetic response: arterial pressure <b>rises above ICP</b> and restores part of the perfusion. The baroreceptors answer with <b>bradycardia</b>. Hypertension, a slow pulse and irregular breathing are Cushing's triad — a sign of herniation.") }
  ];
  const LEVELS = ["brain", "vessel", "vessel", "section", "section", "section", "brain"];
  const TX = {
    brain: L("мозък", "brain"), arteries: L("артерии", "arteries"), blood: L("артериална кръв", "arterial blood"), ica: L("вътрешна сънна", "internal carotid"), mca: L("средна мозъчна", "middle cerebral"),
    aca: L("предна мозъчна", "anterior cerebral"), basilar: L("базиларна", "basilar"), willis: L("кръг на Уилис", "circle of Willis"), stem: L("мозъчен ствол", "brainstem"), stemOn: L("ствол (исхемия)", "brainstem (ischaemia)"), heart: L("сърце", "heart"),
    endo: L("ендотел", "endothelium"), muscle: L("гладък мускул", "smooth muscle"), adv: L("адвентиция", "adventitia"), rbc: L("еритроцит", "red cell"), rbcDark: L("еритроцит без O₂", "red cell without O₂"), lumen: L("лумен", "lumen"),
    skull: L("череп", "skull"), csf: L("ликвор", "CSF"), vent: L("камера", "ventricle"), haem: L("хематом", "haematoma"), falx: L("сърп (средна линия)", "falx (midline)"), sinus: L("сагитален синус", "sagittal sinus"),
    plexus: L("хороиден плексус", "choroid plexus"), tissue: L("мозъчна тъкан", "brain tissue"), pale: L("исхемична тъкан", "ischaemic tissue"), venous: L("венозна кръв", "venous blood"),
    sCbf: L("Кръвоток", "Blood flow"), sCpp: L("CPP = MAP − ВЧН", "CPP = MAP − ICP"), sR: L("Радиус на артериолата", "Arteriolar radius"), sMap: L("Артериално налягане", "Arterial pressure"),
    sCo2: L("PaCO₂ → кръвоток", "PaCO₂ → flow"), sSjv: L("Венозна сатурация (югуларна)", "Jugular venous saturation"), sIcp: L("ВЧН", "ICP"), sMass: L("Хематом · изместване", "Haematoma · shift"),
    sCsf: L("Образуване / всмукване", "Formation / absorption"), sC: L("Комплайанс", "Compliance"), sHr: L("Пулс", "Heart rate"), u100: L(" mL/100 g/min", " mL/100 g/min")
  };
  ["CO₂", "O₂"].forEach(k => (EN[k] = EN[k] || k));
  const LEG = [
    [["brain", "brain", "box"], ["art", "arteries", "box"], ["rbc", "blood"]],
    [["muscle", "muscle", "box"], ["endo", "endo", "box"], ["adv", "adv", "box"], ["rbc", "rbc"]],
    [["muscle", "muscle", "box"], ["rbc", "rbc"], ["dark", "rbcDark"], ["co2", "CO₂"]],
    [["haem", "haem", "box"], ["csf", "csf"], ["wm", "tissue", "box"], ["ven", "sinus", "box"], ["bone", "skull", "box"]],
    [["csf", "csf"], ["art", "plexus", "box"], ["ven", "sinus", "box"], ["wm", "tissue", "box"]],
    [["haem", "haem", "box"], ["csf", "csf"], ["wm", "tissue", "box"], ["gm", "pale", "box"]],
    [["brain", "brain", "box"], ["art", "arteries", "box"], ["rbc", "blood"], ["stem", "stemOn", "box"], ["heart", "heart", "box"]]
  ];
  const legend = i => LEG[i].map(r => [css(COL[r[0]]), TX[r[1]] ? tr(TX[r[1]]) : r[1], r[2]]);
  //            x     y     z     r    th     phi
  const foc = [[0, -1.2, 0, 36, 0.55, 1.72], [0.6, 0, 0, 15, 0.3, 1.32], [0.6, 0.4, 0, 16, 0.3, 1.3], [0, 0.2, 0, 31, 0.22, 1.47], [0, 0.6, 0, 29, -0.18, 1.48], [0, 0.4, 0, 29, 0.28, 1.45], [2.6, -3.6, 0, 44, 0.45, 1.5]];
  const mobile = [0.86, 1.2, 1.2, 0.9, 0.9, 0.9, 0.95], mobY = [5.0, 1.2, 1.2, 4.6, 4.6, 4.6, 7.0];   // телефон: по-близо и обектът по-ниско (долу е панелът с текста)
  const MOCK = () => ({ p: { MAP: 93, PaCO2: 40, PaO2: 95, Vm: 0, Rout: 8, auto: 1 }, Vcsf: 150, Vmass: 0, g: 1, dMAP: 0, ICP: 10, MAPa: 93, CPP: 83, CBF: 50, r: 1, C: 1.09, amp: 0.92,
    qf: 0.35, qa: 0.35, vent: 1, vfill: 1, shift: 0, SaO2: 97, SjvO2: 64, HR: 72, isch: 0, cush: 0, fCO2: 1, fO2: 1 });
  // данни от design/tools/sculpt/cbf_art.py и headsec.py (cm)
  const ART_R = [[0.77263,0.0,-0.63485],[0.0,1.0,0.0],[0.63485,0.0,0.77263]], ART_C = [-4.08, 0.0, -1.24];
  const APATH = [[[-3.3,-8.6,-0.5],[-3.3,-8.0,-0.5],[-3.3,-7.4,-0.5],[-3.3,-6.8,-0.5],[-3.3,-6.2,-0.4],[-3.3,-5.6,-0.4],[-3.4,-5.0,-0.4],[-3.4,-4.4,-0.4],[-3.4,-3.8,-0.4],[-3.4,-3.2,-0.3],[-3.1,-2.7,-0.1],[-2.8,-2.2,0.1],[-2.4,-1.8,0.3],[-2.0,-1.4,0.6],[-1.6,-1.0,0.8],[-1.3,-0.6,1.0],[-1.1,-0.2,1.4],[-1.0,0.3,1.3],[-1.0,0.7,0.8],[-1.5,0.8,0.9],[-2.0,0.8,1.2],[-2.6,0.8,1.5],[-3.0,1.1,1.7],[-3.4,1.4,2.0],[-3.8,1.9,2.2],[-4.1,2.3,2.0],[-4.2,2.6,1.5],[-4.2,2.8,0.9],[-4.4,3.0,0.3],[-4.7,3.1,-0.1],[-5.3,3.1,-0.2],[-5.9,3.0,-0.2],[-6.2,2.5,-0.2],[-6.3,2.0,-0.5],[-6.4,1.4,-0.6]],[[3.4,-8.5,-0.6],[3.4,-7.9,-0.6],[3.4,-7.3,-0.6],[3.4,-6.7,-0.6],[3.4,-6.1,-0.5],[3.5,-5.5,-0.5],[3.5,-4.9,-0.5],[3.6,-4.3,-0.5],[3.6,-3.7,-0.5],[3.5,-3.1,-0.4],[3.2,-2.6,-0.2],[2.9,-2.1,0.1],[2.5,-1.7,0.3],[2.1,-1.3,0.5],[1.8,-0.9,0.7],[1.4,-0.5,1.0],[1.2,-0.1,1.4],[1.2,0.5,1.2],[1.4,0.8,0.8],[1.9,0.8,1.0],[2.5,0.8,1.2],[3.0,0.9,1.4],[3.5,1.2,1.6],[3.9,1.6,1.9],[4.3,2.1,1.9],[4.4,2.5,1.5],[4.5,2.8,1.0],[4.5,2.9,0.4],[4.8,3.1,-0.1],[5.4,3.1,-0.3],[5.9,3.0,-0.4],[6.3,2.5,-0.5],[6.5,2.0,-0.7],[6.5,1.4,-0.8],[6.6,0.9,-0.5]],[[-3.3,-8.6,-0.5],[-3.3,-8.0,-0.5],[-3.3,-7.4,-0.5],[-3.3,-6.8,-0.5],[-3.3,-6.2,-0.4],[-3.3,-5.6,-0.4],[-3.4,-5.0,-0.4],[-3.4,-4.4,-0.4],[-3.4,-3.8,-0.4],[-3.4,-3.2,-0.3],[-3.1,-2.7,-0.1],[-2.8,-2.2,0.1],[-2.4,-1.8,0.3],[-2.0,-1.4,0.6],[-1.6,-1.0,0.8],[-1.3,-0.6,1.0],[-1.1,-0.2,1.4],[-1.0,0.3,1.3],[-0.9,0.7,0.9],[-0.6,1.1,1.2],[-0.1,1.1,1.4],[0.1,1.2,1.9],[0.2,1.2,2.5],[0.2,1.6,2.9],[0.1,2.2,2.9],[0.2,2.8,2.9],[0.2,3.3,3.1],[0.3,3.9,3.1],[0.3,4.4,2.8],[0.3,5.0,2.6],[0.3,5.5,2.8],[0.3,6.1,2.7],[0.3,6.5,2.3],[0.2,7.0,2.2],[0.1,7.1,2.8],[0.2,7.6,3.0],[0.6,7.8,3.0]],[[3.4,-8.5,-0.6],[3.4,-7.9,-0.6],[3.4,-7.3,-0.6],[3.4,-6.7,-0.6],[3.4,-6.1,-0.5],[3.5,-5.5,-0.5],[3.5,-4.9,-0.5],[3.6,-4.3,-0.5],[3.6,-3.7,-0.5],[3.5,-3.1,-0.4],[3.2,-2.6,-0.2],[2.9,-2.1,0.1],[2.5,-1.7,0.3],[2.1,-1.3,0.5],[1.8,-0.9,0.7],[1.4,-0.5,1.0],[1.2,-0.1,1.4],[1.2,0.5,1.2],[1.0,0.9,1.0],[0.6,1.1,1.3],[0.1,1.2,1.7],[0.2,1.1,2.3],[0.2,1.4,2.8],[0.2,2.0,2.9],[0.2,2.6,2.8],[0.2,3.1,3.0],[0.3,3.7,3.2],[0.3,4.2,2.9],[0.3,4.8,2.6],[0.3,5.3,2.7],[0.3,5.9,2.8],[0.3,6.4,2.5],[0.2,6.8,2.1],[0.1,7.1,2.5],[0.1,7.4,3.0],[0.4,7.9,3.0]],[[1.0,-3.5,-1.9],[0.4,-3.4,-1.7],[0.1,-3.0,-1.4],[0.1,-2.5,-1.0],[0.0,-2.0,-0.7],[0.0,-1.4,-0.6],[-0.0,-0.8,-0.6],[-0.5,-0.5,-0.7],[-1.0,-0.4,-0.8],[-1.4,-0.3,-1.2],[-1.6,-0.2,-1.8],[-1.7,-0.1,-2.3],[-1.9,-0.1,-2.9],[-2.3,-0.3,-3.2],[-2.8,-0.4,-3.6],[-2.9,-0.5,-4.2],[-2.8,-0.6,-4.8],[-2.5,-0.8,-5.3],[-2.5,-1.1,-5.8],[-2.3,-1.5,-6.2],[-2.1,-1.9,-6.5]],[[1.0,-3.5,-1.9],[0.4,-3.4,-1.7],[0.1,-3.0,-1.4],[0.1,-2.5,-1.0],[0.0,-2.0,-0.7],[0.1,-1.4,-0.6],[0.1,-0.8,-0.6],[0.5,-0.4,-0.7],[1.1,-0.3,-0.8],[1.6,-0.3,-1.1],[1.8,-0.3,-1.7],[1.8,-0.2,-2.2],[1.8,-0.1,-2.8],[1.7,0.0,-3.4],[1.5,0.1,-4.0],[1.4,0.2,-4.6],[1.3,0.6,-5.0],[0.9,0.9,-5.3],[0.6,1.2,-5.8],[0.3,1.6,-6.2],[0.1,2.1,-6.4],[-0.0,2.5,-6.8],[-0.1,2.9,-7.2],[-0.1,3.1,-7.8],[0.3,3.1,-8.2],[0.8,3.0,-8.4]]];
  const OUTL = [[5.72,-7.4],[5.31,-7.4],[4.9,-7.4],[4.5,-7.4],[4.09,-7.4],[3.68,-7.4],[3.27,-7.4],[2.86,-7.4],[2.45,-7.4],[2.04,-7.4],[1.63,-7.4],[1.22,-7.4],[0.82,-7.4],[0.41,-7.4],[-0.0,-7.4],[-0.41,-7.4],[-0.82,-7.4],[-1.23,-7.4],[-1.64,-7.4],[-2.05,-7.4],[-2.46,-7.4],[-2.86,-7.4],[-3.27,-7.4],[-3.68,-7.4],[-4.09,-7.4],[-4.5,-7.4],[-4.91,-7.4],[-5.32,-7.4],[-5.73,-7.39],[-6.01,-7.1],[-6.26,-6.8],[-6.48,-6.48],[-6.69,-6.16],[-6.88,-5.83],[-7.05,-5.49],[-7.2,-5.14],[-7.33,-4.79],[-7.45,-4.43],[-7.57,-4.07],[-7.66,-3.7],[-7.73,-3.32],[-7.8,-2.94],[-7.85,-2.55],[-7.9,-2.16],[-7.93,-1.76],[-7.96,-1.37],[-7.98,-0.97],[-7.99,-0.56],[-7.99,-0.16],[-7.99,0.25],[-7.99,0.66],[-7.99,1.07],[-7.98,1.48],[-7.96,1.87],[-7.93,2.27],[-7.88,2.66],[-7.83,3.05],[-7.75,3.42],[-7.67,3.8],[-7.57,4.16],[-7.45,4.53],[-7.32,4.88],[-7.16,5.22],[-6.99,5.56],[-6.8,5.89],[-6.58,6.21],[-6.34,6.52],[-6.08,6.82],[-5.8,7.11],[-5.5,7.37],[-5.18,7.61],[-4.87,7.82],[-4.53,8.01],[-4.19,8.18],[-3.85,8.32],[-3.49,8.46],[-3.13,8.57],[-2.76,8.66],[-2.38,8.74],[-1.99,8.79],[-1.61,8.84],[-1.21,8.87],[-0.81,8.89],[-0.4,8.89],[0.0,8.91],[0.41,8.89],[0.81,8.89],[1.21,8.87],[1.61,8.84],[2.0,8.79],[2.39,8.74],[2.76,8.66],[3.13,8.57],[3.49,8.45],[3.85,8.32],[4.2,8.18],[4.54,8.01],[4.87,7.82],[5.19,7.61],[5.5,7.37],[5.8,7.11],[6.08,6.82],[6.34,6.52],[6.58,6.21],[6.8,5.89],[6.99,5.56],[7.16,5.22],[7.32,4.88],[7.45,4.52],[7.57,4.16],[7.67,3.8],[7.76,3.42],[7.83,3.04],[7.88,2.65],[7.93,2.27],[7.96,1.87],[7.98,1.47],[7.99,1.07],[7.99,0.66],[7.99,0.25],[7.99,-0.16],[7.99,-0.57],[7.98,-0.97],[7.96,-1.37],[7.93,-1.77],[7.9,-2.17],[7.85,-2.55],[7.8,-2.94],[7.73,-3.32],[7.66,-3.7],[7.56,-4.07],[7.45,-4.43],[7.33,-4.79],[7.2,-5.15],[7.04,-5.49],[6.88,-5.83],[6.69,-6.16],[6.48,-6.48],[6.25,-6.8],[6.0,-7.1]];

  // ---------- общи помощници ----------
  function pool(T, geo, hex, n, o, colored) {   // InstancedMesh с begin/add/end; без заделяне на памет в кадъра
    const im = new T.InstancedMesh(geo, S1K.mat(T, colored ? 0xffffff : hex, Object.assign({ roughness: 0.5, envMapIntensity: 0.3 }, o || {})), n);
    im.frustumCulled = false;
    const m = new T.Matrix4(), q = new T.Quaternion(), e = new T.Euler(), p = new T.Vector3(), s = new T.Vector3(), c = new T.Color(); let k = 0;
    if (colored) { c.copy(lin(T, hex)); for (let i = 0; i < n; i++) im.setColorAt(i, c); }
    im.count = 0;
    im.begin = () => { k = 0; };
    im.add = (x, y, z, sc, rx, ry, rz) => { if (k >= n || !(sc > 0.001)) return; e.set(rx || 0, ry || 0, rz || 0); q.setFromEuler(e); p.set(x, y, z); s.set(sc, sc, sc); m.compose(p, q, s); im.setMatrixAt(k++, m); };
    im.col = (r, g, b) => { if (k < n) { c.setRGB(r, g, b); im.setColorAt(k, c); } };
    im.end = () => { im.count = k; im.instanceMatrix.needsUpdate = true; if (colored && im.instanceColor) im.instanceColor.needsUpdate = true; };
    return im;
  }
  const seeds = (n, seed) => { const r = RNG(seed), a = new Float32Array(n * 4); for (let i = 0; i < a.length; i++) a[i] = r(); return a; };
  const V3 = (T, x, y, z) => new T.Vector3(x, y, z);
  function polyLen(P) { const L = [0]; for (let i = 1; i < P.length; i++) L.push(L[i - 1] + Math.hypot(P[i][0] - P[i - 1][0], P[i][1] - P[i - 1][1], (P[i][2] || 0) - (P[i - 1][2] || 0))); return L; }
  function along(o, P, Ls, u) {             // точка на начупена линия при дял u от дължината (без заделяне)
    const s = cl(u, 0, 0.9999) * Ls[Ls.length - 1]; let i = 1; while (i < Ls.length - 1 && Ls[i] < s) i++;
    const f = (s - Ls[i - 1]) / Math.max(1e-6, Ls[i] - Ls[i - 1]), a = P[i - 1], b = P[i];
    o[0] = mix(a[0], b[0], f); o[1] = mix(a[1], b[1], f); o[2] = mix(a[2] || 0, b[2] || 0, f); return o;
  }
  const TMP = [0, 0, 0];

  // ---------- ниво „мозък“ (1 единица = 1 cm, център = центъра на мозъка) ----------
  function buildBrain(ctx, T) {
    const g = new T.Group(), lv = { g, ready: 0, op: 0.45, glow: 0 }, real = ctx.real, low = ctx.low;
    const inner = new T.Group(); inner.matrixAutoUpdate = false;     // световните координати на org_brain (m) → рамка на мозъка (cm)
    const R = ART_R, Mr = new T.Matrix4().set(R[0][0], R[0][1], R[0][2], 0, R[1][0], R[1][1], R[1][2], 0, R[2][0], R[2][1], R[2][2], 0, 0, 0, 0, 1);
    inner.matrix.makeTranslation(-ART_C[0], -ART_C[1], -ART_C[2]).multiply(new T.Matrix4().makeScale(100, 100, 100)).multiply(Mr);
    g.add(inner); lv.inner = inner;
    if (!ORG.meta.cbf_arteries) ORG.meta.cbf_arteries = { f: "org_cbf_arteries", n: "Arteriae Cerebri", a: "mp.reaviz.info", u: "https://sketchfab.com/3d-models/543ff831897146de88d35577df141a3f" };
    lv.U = { uC: { value: V3(T, 0, -6, 0) }, uR: { value: 3.2 }, uG: { value: 0 }, uCol: { value: lin(T, COL.stem) } };
    ORG.load("brain", { clearcoat: real && !low ? 0.3 : 0, tint: [0.92, 0.84, 0.88], deepen: -0.4 }).then(o => {
      if (ctx.dead) { o.userData.dispose(); return; } lv.brD = o.userData.dispose; inner.add(o); lv.brain = o;
      const mats = [];
      const ms = []; o.traverse(m => { if (m.isMesh) ms.push(m); });
      ms.forEach(m => { m.material.transparent = true; m.material.depthWrite = false; m.material.opacity = lv.op; m.renderOrder = 3; mats.push(m.material);
        const gl = new T.Mesh(m.geometry, lv.glowMat || (lv.glowMat = new T.ShaderMaterial({ uniforms: lv.U, transparent: true, depthWrite: false, blending: T.AdditiveBlending,
          vertexShader: "varying vec3 vW; void main(){ vec4 w = modelMatrix * vec4(position,1.0); vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }",
          fragmentShader: "uniform vec3 uC, uCol; uniform float uR, uG; varying vec3 vW; void main(){ vec3 d = (vW - uC) * vec3(1.0, 0.6, 1.0); float w = 1.0 - smoothstep(0.0, uR, length(d)); if (w <= 0.0 || uG <= 0.0) discard; gl_FragColor = vec4(uCol * w * uG, 1.0); }" })));
        gl.renderOrder = 4; m.add(gl); });
      lv.bmats = mats;
      // мозъчният ствол: средата на най-ниската четвърт от мозъка (в рамката на нивото)
      g.updateMatrixWorld(true); const v = new T.Vector3(); let ymin = 1e9, ymax = -1e9; const pts = [];
      o.traverse(m => { if (!m.isMesh || !m.geometry.attributes.position) return; const a = m.geometry.attributes.position, st = Math.max(1, Math.floor(a.count / 2500));
        for (let i = 0; i < a.count; i += st) { v.fromBufferAttribute(a, i).applyMatrix4(m.matrixWorld); g.worldToLocal(v); pts.push(v.clone()); ymin = Math.min(ymin, v.y); ymax = Math.max(ymax, v.y); } });
      let sx = 0, sz = 0, c = 0; pts.forEach(p => { if (p.y < ymin + 0.2 * (ymax - ymin)) { sx += p.x; sz += p.z; c++; } });
      lv.stem = V3(T, c ? sx / c : 0, ymin + 3.0, c ? sz / c : 0); lv.U.uC.value.copy(lv.stem); lv.ymin = ymin; lv.ready++;
    }).catch(e => console.error(e));
    ORG.load("cbf_arteries", { clearcoat: real && !low ? 0.55 : 0, dark: 0.05, variation: 0.08, tint: [1, 0.92, 0.92] }).then(o => {
      if (ctx.dead) { o.userData.dispose(); return; } lv.arD = o.userData.dispose; inner.add(o); o.traverse(m => { if (m.isMesh) m.renderOrder = 1; }); lv.art = o; lv.ready++;
    }).catch(e => console.error(e));
    ORG.credit(ctx.wrap, ["brain", "cbf_arteries"]);
    // кръв по осите на артериите
    lv.P = APATH; lv.Ls = APATH.map(polyLen); lv.N = low ? 110 : 190; lv.sd = seeds(lv.N, 17);
    const gD = new T.SphereGeometry(1, low ? 8 : 12, low ? 6 : 8); gD.scale(1, 1, 0.5);
    lv.rbc = pool(T, gD, 0xd63636, lv.N, { roughness: 0.4, emissive: lin(T, COL.art), emissiveIntensity: 0.35 }); lv.rbc.renderOrder = 2; g.add(lv.rbc);
    // сърцето от ЕКГ (етап 7), под мозъка
    const G0 = ctx.G, fake = Object.create(G0); fake.T = T; Object.defineProperty(fake, "dead", { get: () => !!ctx.dead || !!G0.dead });
    lv.hg = new T.Group(); g.add(lv.hg); lv.hg.visible = false;
    lv.hbox = new T.Box3(V3(T, 5.5, -17, -3), V3(T, 13, -9.5, 3));
    lv.mkHeart = () => { if (lv.RH || typeof RealHeart !== "function") return; try { lv.RH = RealHeart(fake, lv.hg, lv.hbox, { k: 1.25 }); } catch (e) { console.error(e); } };
    // етикети: котви в рамката на нивото
    const a = APATH;
    lv.lab = {
      ica: [V3(T, a[0][4][0] - 4.5, a[0][4][1] - 1.5, a[0][4][2]), V3(T, ...a[0][4])], mca: [V3(T, a[1][30][0] + 3.5, a[1][30][1] + 3.0, a[1][30][2]), V3(T, ...a[1][30])],
      aca: [V3(T, a[2][a[2].length - 6][0] + 4, a[2][a[2].length - 6][1] + 2.5, a[2][a[2].length - 6][2]), V3(T, ...a[2][a[2].length - 6])],
      basilar: [V3(T, a[4][2][0] + 4.5, a[4][2][1] - 3.2, a[4][2][2]), V3(T, ...a[4][2])]
    };
    return lv;
  }
  function updBrain(ctx, lv, i, dt) {
    const v = ctx.v, S = ctx.state, T = ctx.T, t = ctx.t;
    const target = i === 6 ? 0.62 : 0.42; lv.op += (target - lv.op) * Math.min(1, dt * 3);
    if (lv.bmats) lv.bmats.forEach(m => { m.opacity = lv.op; });
    const glowT = i === 6 ? cl((v.dMAP || 0) / 40, 0, 1) * (0.75 + 0.25 * Math.sin(t * 5)) : 0; lv.glow += (glowT - lv.glow) * Math.min(1, dt * 4); lv.U.uG.value = lv.glow * 1.3;
    if (i === 6) { lv.hg.visible = true; lv.mkHeart(); if (lv.RH && lv.RH.ready) lv.RH.update(dt, cl(v.HR || 72, 30, 200)); } else lv.hg.visible = false;
    // поток: брой и скорост на частиците ∝ CBF; на етап 7 скоростта следва и MAPa
    const q = cl((v.CBF || 50) / 50, 0, 2.2), sp = 0.16 * (0.25 + 0.75 * q) * (i === 6 ? cl((v.MAPa || 93) / 93, 0.6, 1.8) : 1);
    lv.ph = (lv.ph || 0) + dt * sp;
    const n = Math.round(lv.N * cl(0.15 + 0.85 * q / 1.2, 0.08, 1)), im = lv.rbc; im.begin();
    for (let j = 0; j < n; j++) {
      const s0 = lv.sd[j * 4], k = j % lv.P.length, u = fr(s0 + lv.ph * (0.85 + 0.3 * lv.sd[j * 4 + 1]));
      along(TMP, lv.P[k], lv.Ls[k], u);
      const r = 0.12 + 0.06 * lv.sd[j * 4 + 2], ox = (lv.sd[j * 4 + 3] - 0.5) * 0.16, oy = (lv.sd[j * 4 + 2] - 0.5) * 0.16;
      im.add(TMP[0] + ox, TMP[1] + oy, TMP[2] - ox, r * (u < 0.04 ? u / 0.04 : u > 0.95 ? (1 - u) / 0.05 : 1), s0 * 6, lv.sd[j * 4 + 1] * 6, 0);
    }
    im.end();
  }

  // ---------- ниво „артериола“ (лумен с радиус 1 при нормален тонус; 1 единица ≈ 15 µm) ----------
  function buildVessel(ctx, T) {
    const g = new T.Group(), lv = { g, rv: 1, uD: { value: 0 } }, real = ctx.real, low = ctx.low;
    if (real) {
      if (!ORG.meta.cbf_arteriole) ORG.meta.cbf_arteriole = { f: "org_cbf_arteriole", n: "Cerebral arteriole", a: "PhysioNova", u: "" };
      ORG.load("cbf_arteriole", { clearcoat: low ? 0 : 0.35, dark: 0.04, variation: 0.08, tint: [1, 0.95, 0.96], scale: 1.2 }).then(o => {
        if (ctx.dead) { o.userData.dispose(); return; } lv.D = o.userData.dispose;
        o.traverse(m => { if (!m.isMesh) return; const mt = m.material, prev = mt.onBeforeCompile;
          mt.onBeforeCompile = (sh, r) => { prev.call(mt, sh, r); sh.uniforms.uD = lv.uD;
            sh.vertexShader = "uniform float uD;\n" + sh.vertexShader.replace("#include <begin_vertex>", "#include <begin_vertex>\n{ float rh = length(transformed.yz); float rn = sqrt(max(rh * rh + uD, 0.002)); transformed.yz *= rn / max(rh, 1e-4); }"); };
          mt.customProgramCacheKey = () => "cbf-arteriole"; mt.needsUpdate = true; });
        g.add(o); lv.model = o;
      }).catch(e => console.error(e));
    } else {                                    // опростен: полуотворена тръба с пръстени гладък мускул
      const sg = new T.Group(); lv.simple = sg; g.add(sg);
      const th0 = Math.PI * 0.62, thL = Math.PI * 2 - 2.13;
      const wall = new T.Mesh(new T.CylinderGeometry(1.4, 1.4, 12, 40, 1, true, th0, thL), S1K.mat(T, COL.muscle, { side: T.DoubleSide, roughness: 0.7 })); wall.rotation.z = Math.PI / 2; sg.add(wall);
      const endo = new T.Mesh(new T.CylinderGeometry(1.02, 1.02, 12, 40, 1, true, th0, thL), S1K.mat(T, COL.endo, { side: T.BackSide, roughness: 0.6 })); endo.rotation.z = Math.PI / 2; sg.add(endo);
      const rg = new T.TorusGeometry(1.42, 0.09, 6, 32, thL); const rm = S1K.mat(T, 0xa94456, { roughness: 0.7 });
      for (let x = -5.6; x <= 5.6; x += 0.5) { const t = new T.Mesh(rg, rm); t.rotation.set(0, Math.PI / 2, th0 + Math.PI / 2); t.position.x = x; sg.add(t); }
    }
    const gD = new T.SphereGeometry(1, low ? 10 : 16, low ? 6 : 10); gD.scale(1, 1, 0.38);
    lv.N = low ? 46 : 70; lv.sd = seeds(lv.N, 29);
    lv.rbc = pool(T, gD, 0xffffff, lv.N, { roughness: 0.38, emissive: lin(T, 0x3a0a10), emissiveIntensity: 0.4 }, true); g.add(lv.rbc);
    lv.NC = low ? 50 : 80; lv.sc = seeds(lv.NC, 31);
    lv.co2 = pool(T, new T.SphereGeometry(1, 8, 6), COL.co2, lv.NC, { roughness: 0.45, emissive: lin(T, COL.co2), emissiveIntensity: 0.35 }); g.add(lv.co2);
    lv.c1 = lin(T, 0xd63636); lv.c0 = lin(T, COL.dark);
    return lv;
  }
  function vesselLab(T, rv) {
    const r = Math.sqrt(1.95 * 1.95 + (rv * rv - 1)), ang = 104 * Math.PI / 180;
    return { endo: [V3(T, 4.6, -2.4, 2.2), V3(T, 3.2, -0.35 * rv, -0.92 * rv)], muscle: [V3(T, 2.2, 3.4, 0.6), V3(T, 2.4, 1.25 * Math.sin(ang) * r / 1.95, 1.25 * Math.cos(ang) * r / 1.95)],
      adv: [V3(T, -4.6, 2.9, 1.0), V3(T, -4.2, 0.9, 1.4)], rbc: [V3(T, 5.6, 1.8, 1.4), V3(T, 4.0, 0.15, 0.1)], co2: [V3(T, -1.4, 3.6, 1.6), V3(T, -1.0, 2.6, 1.2)] };
  }
  function updVessel(ctx, lv, i, dt) {
    const v = ctx.v, t = ctx.t;
    const rv = 1 + ((v.r || 1) - 1) * 2.2; lv.rv += (rv - lv.rv) * Math.min(1, dt * 3); lv.uD.value = lv.rv * lv.rv - 1;
    if (lv.simple) lv.simple.scale.set(1, lv.rv, lv.rv);
    // еритроцити: скорост ∝ CBF / r² (същият поток през по-тесен съд тече по-бързо), брой ∝ кръвотока
    const sp = 1.6 * cl((v.CBF || 50) / 50, 0, 2.5) / (lv.rv * lv.rv); lv.ph = (lv.ph || 0) + dt * sp;
    const sat = cl(((v.SaO2 || 97) - 40) / 57, 0, 1), im = lv.rbc, n = lv.N;
    im.begin();
    for (let j = 0; j < n; j++) {
      const a = lv.sd[j * 4], b = lv.sd[j * 4 + 1], c = lv.sd[j * 4 + 2], d = lv.sd[j * 4 + 3];
      const x = -6 + fr(a + lv.ph / 12 * (0.8 + 0.4 * c) ) * 12, rho = lv.rv * 0.68 * Math.sqrt(b), th = d * 6.283;
      const s = 0.27 * (x < -5.6 ? (x + 6) / 0.4 : x > 5.6 ? (6 - x) / 0.4 : 1);
      im.col(mix(lv.c0.r, lv.c1.r, sat), mix(lv.c0.g, lv.c1.g, sat), mix(lv.c0.b, lv.c1.b, sat));
      im.add(x, rho * Math.sin(th), rho * Math.cos(th), s, c * 3, Math.PI / 2 + (d - 0.5) * 0.8, b * 2);
    }
    im.end();
    // CO₂ от тъканта към стената: брой ∝ PaCO₂ (само на етап 3)
    const co = lv.co2; co.begin();
    if (i === 2) {
      const nc = Math.round(lv.NC * cl((v.p && v.p.PaCO2 || 40) / 80, 0.1, 1));
      for (let j = 0; j < nc; j++) {
        const a = lv.sc[j * 4], b = lv.sc[j * 4 + 1], c = lv.sc[j * 4 + 2], u = fr(a + t * (0.12 + 0.08 * b));
        const th = mix(-1.0, 2.2, c) + Math.PI * (j % 3 === 0 ? 1 : 0), rho = mix(4.2, 1.75 * Math.sqrt(lv.rv * lv.rv + 1.6) / 1.9, u), x = -5.4 + lv.sc[j * 4 + 3] * 10.8;
        co.add(x, rho * Math.sin(th), rho * Math.cos(th), 0.13 * Math.min(1, u / 0.15, (1 - u) / 0.15));
      }
    }
    co.end();
  }

  // ---------- ниво „срез“ (1 единица = 1 cm; срезът е 20 × 20 cm в равнината z = 0) ----------
  const CY = 0.4, TH0 = 0.82, TW = 0.8;            // хематомът: ъгъл на центъра и полуширина (rad) откъм дясното полукълбо (+x)
  const RC = [9.08, 7.31, 6.68, 6.92, 7.28, 7.82, 8.06, 7.7, 7.31, 6.95, 6.71, 6.62, 6.62, 6.71, 6.89, 7.04, 7.22, 7.4, 7.52, 7.58, 7.55, 7.49, 7.37, 7.25, 7.22, 7.25, 7.37, 7.49, 7.55, 7.58, 7.52, 7.4, 7.22, 7.04, 6.89, 6.71, 6.62, 6.62, 6.71, 6.95, 7.31, 7.7, 8.06, 7.82, 7.28, 6.92, 6.68, 7.31];
  const rcav = a => { const f = (a + Math.PI) / (7.5 * Math.PI / 180), i = Math.floor(f), u = f - i; return mix(RC[((i % 48) + 48) % 48], RC[(((i + 1) % 48) + 48) % 48], u); };
  const hProf = (a, H) => { const x = (a - TH0) / TW; return Math.abs(x) >= 1 ? 0 : H * Math.pow(Math.cos(x * Math.PI / 2), 0.8); };
  // пътища на ликвора: хороиден плексус → отвор на Monro → III камера → акведукт → IV камера → цистерни → Силвиева бразда → над изпъкналостта → синус
  const CSFP = s => [[s * 1.15, 0.86], [s * 0.6, 0.75], [s * 0.1, 0.55], [0, 0.1], [0, -0.9], [0, -2.8], [s * 0.15, -3.6], [s * 0.7, -4.2], [s * 1.15, -3.4], [s * 1.6, -2.45], [s * 2.6, -2.05],
    [s * 3.7, -0.4], [s * 5.3, -0.55], [s * 6.75, -0.6], [s * 7.0, 1.5], [s * 6.55, 3.9], [s * 5.2, 5.9], [s * 3.2, 7.05], [s * 1.2, 7.48], [s * 0.15, 7.25]];
  function buildSection(ctx, T) {
    const g = new T.Group(), lv = { g, H: 0, sh: 0, thr: 0, eff: 0, isch: 0, pul: 0 }, real = ctx.real, low = ctx.low;
    const U = lv.U = { tC: { value: null }, tM: { value: null }, uH: { value: 0 }, uShift: { value: 0 }, uThr: { value: 0 }, uEff: { value: 0 }, uIsch: { value: 0 }, uPulse: { value: 0 }, uT: { value: 0 },
      cCsf: { value: new T.Color(COL.csf) }, cHaem: { value: new T.Color(COL.haem) }, cGm: { value: new T.Color(COL.gm) }, uReal: { value: real ? 1 : 0 } };
    const mat = new T.ShaderMaterial({ uniforms: U, transparent: false,
      vertexShader: "varying vec2 vP; void main(){ vP = position.xy; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }",
      fragmentShader: `
uniform sampler2D tC, tM; uniform float uH, uShift, uThr, uEff, uIsch, uPulse, uT, uReal; uniform vec3 cCsf, cHaem, cGm; varying vec2 vP;
const float CY = ${CY.toFixed(2)}, TH0 = ${TH0.toFixed(3)}, TW = ${TW.toFixed(3)};
vec2 uvOf(vec2 p){ return (p + 10.0) / 20.0; }
float hh(float a){ float x = (a - TH0) / TW; return abs(x) >= 1.0 ? 0.0 : uH * pow(cos(x * 1.5708), 0.8); }
float nz(vec2 p){ return fract(sin(dot(floor(p), vec2(127.1, 311.7))) * 43758.5453); }
float vn(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(nz(i), nz(i + vec2(1, 0)), f.x), mix(nz(i + vec2(0, 1)), nz(i + vec2(1, 1)), f.x), f.y); }
void main(){
  vec2 p = vP; vec4 c0 = texture2D(tC, uvOf(p)); if (c0.a < 0.5) discard;
  vec4 m0 = texture2D(tM, uvOf(p)); float dd = m0.b * 5.0, cav = step(0.004, m0.b);
  vec3 col = c0.rgb;
  if (cav > 0.5) {
    vec2 rd = normalize(p - vec2(0.0, CY) + 1e-5); float a = atan(rd.x, rd.y), h = hh(a);
    if (dd < h) {                                                     // епидурален хематом: съсирек между черепа и твърдата обвивка
      float n = vn(p * 9.0) * 0.6 + vn(p * 23.0) * 0.4, rim = smoothstep(h - 0.12, h, dd);
      col = cHaem * (0.78 + 0.34 * n) * (1.0 - 0.35 * rim); col = mix(col, vec3(0.47, 0.35, 0.45), smoothstep(h - 0.05, h, dd));
    } else {
      float D = 5.2, del = h * clamp(1.0 - (dd - h) / max(D - h, 0.1), 0.0, 1.0);
      vec2 q = p + rd * del;                                           // мозъкът под хематома е избутан навътре
      q.x += uShift * exp(-pow(p.x / 3.4, 2.0)) * smoothstep(0.25, 2.2, dd) * smoothstep(-6.5, -1.0, p.y);   // изместване на средната линия (сърпът се огъва)
      q = vec2(0.0, CY) + (q - vec2(0.0, CY)) * (1.0 - uPulse * smoothstep(0.0, 1.5, dd));
      vec4 c = texture2D(tC, uvOf(q)), m = texture2D(tM, uvOf(q)); col = c.rgb;
      float csf = m.r; col = mix(col, cGm * 0.92, csf * uEff);           // заличени бразди при изчерпан резерв
      float sd = (m.g - 0.5) * 0.8, ve = smoothstep(uThr - 0.015, uThr + 0.015, sd) * step(0.01, m.g);
      float ti = (1.0 - csf) * (1.0 - ve) * smoothstep(0.08, 0.3, dd); float l = dot(col, vec3(0.33));
      col = mix(col, vec3(l * 1.06, l * 1.02, l * 1.04), uIsch * 0.6 * ti);    // исхемично избледняване
      vec3 vc = cCsf * (0.9 + 0.1 * vn(q * 14.0 + uT * 0.6));
      float ep = ve * (1.0 - smoothstep(uThr, uThr + 0.07, sd));
      vc = mix(vc, vec3(0.45, 0.34, 0.44), ep * 0.7);
      float pl = 0.0; for (int k = 0; k < 2; k++) { vec2 cc = vec2(k == 0 ? -1.2 : 1.2, 0.86); float r = length((q - cc) * vec2(1.0, 1.6)); pl = max(pl, (1.0 - smoothstep(0.1, 0.2, r)) * (0.6 + 0.4 * vn(q * 30.0))); }
      vc = mix(vc, vec3(0.70, 0.27, 0.34), pl * uReal);                 // хороиден плексус
      col = mix(col, vc, ve);
    }
  }
  gl_FragColor = vec4(col * 0.94, 1.0);
}` });
    const plane = new T.Mesh(new T.PlaneGeometry(20, 20, 1, 1), mat); plane.position.z = 0.03; plane.renderOrder = 1; g.add(plane); lv.plane = plane;
    const ld = new T.TextureLoader(), prep = t => { t.anisotropy = 8; t.generateMipmaps = true; return t; };
    ld.load(real ? "m/cbf_head.webp" : "m/cbf_head_s.webp", t => { if (ctx.dead) { t.dispose(); return; } U.tC.value = prep(t); }, undefined, e => console.error(e));
    ld.load("m/cbf_head_m.webp", t => { if (ctx.dead) { t.dispose(); return; } t.generateMipmaps = false; t.minFilter = T.LinearFilter; U.tM.value = t; }, undefined, e => console.error(e));
    // плътна пластина зад среза: главата продължава назад 3 cm
    const sh = new T.Shape(OUTL.map(p => new T.Vector2(p[0], p[1])));
    const ex = new T.ExtrudeGeometry(sh, { depth: 3.0, bevelEnabled: real && !low, bevelThickness: 0.25, bevelSize: 0.22, bevelSegments: 3, curveSegments: 1 }); ex.translate(0, 0, -3.25);
    const skin = new T.MeshPhysicalMaterial({ color: lin(T, 0xc99c98), roughness: 0.62, clearcoat: real && !low ? 0.25 : 0, clearcoatRoughness: 0.5, envMapIntensity: 0.6 });
    g.add(new T.Mesh(ex, skin));
    // ликвор: частици по пътя от плексусите до синуса; брой на влизащите в синуса ∝ qa/qf
    lv.paths = [CSFP(-1), CSFP(1)]; lv.Ls = lv.paths.map(polyLen); lv.N = low ? 70 : 110; lv.sd = seeds(lv.N, 43);
    lv.csf = pool(T, new T.SphereGeometry(1, 8, 6), COL.csf, lv.N, { roughness: 0.3, emissive: lin(T, COL.csf), emissiveIntensity: 0.6 }); lv.csf.material.depthTest = false; lv.csf.renderOrder = 6; g.add(lv.csf);
    return lv;
  }
  function sectionLab(T, lv, i) {
    const a = TH0, rd = [Math.sin(a), Math.cos(a)], rc = rcav(a), hp = [rd[0] * (rc - lv.H / 2), CY + rd[1] * (rc - lv.H / 2)];
    const vx = -0.75 - lv.sh * 0.9, z = 0.06;
    const o = { skull: [V3(T, -8.6, 7.6, z), V3(T, -5.3, 6.45, z)], csf: [V3(T, -9.0, -2.4, z), V3(T, -6.95, -0.75, z)], vent: [V3(T, -4.6, 3.9, z), V3(T, vx, 1.05, z)],
      falx: [V3(T, 2.2, 8.8, z), V3(T, 0.02, 4.6, z)], sinus: [V3(T, 3.6, 9.2, z), V3(T, 0, 7.3, z)], plexus: [V3(T, 4.8, 2.6, z), V3(T, 1.2 - lv.sh * 0.9, 0.86, z)],
      haem: [V3(T, hp[0] + 2.4, hp[1] + 2.6, z), V3(T, hp[0], hp[1], z)] };
    const list = i === 3 ? ["haem", "vent", "falx", "skull", "csf"] : i === 4 ? ["plexus", "vent", "csf", "sinus"] : ["haem", "vent", "falx", "csf"];
    return list.filter(k => k !== "haem" || lv.H > 0.25).map(k => [tr(TX[k]), o[k][1], o[k][0]]);
  }
  function updSection(ctx, lv, i, dt) {
    const v = ctx.v, U = lv.U, t = ctx.t, e = Math.min(1, dt * 3);
    const H = cl((v.Vmass || 0) / 58, 0, 2.6), sh = cl((v.shift || 0) / 10, 0, 1.6), vf = v.vfill == null ? 1 : v.vfill;
    const thr = vf < 1 ? 0.13 * (1 - cl(vf, 0, 1)) : -cl((vf - 1) * 1.2, 0, 0.38);
    lv.H += (H - lv.H) * e; lv.sh += (sh - lv.sh) * e; lv.thr += (thr - lv.thr) * e; lv.eff += (cl(1 - vf, 0, 1) * 0.75 - lv.eff) * e; lv.isch += (cl((v.isch || 0) / 3, 0, 1) - lv.isch) * e;
    const beat = Math.pow(Math.max(0, Math.sin(t * 6.283 * (v.HR || 72) / 60)), 3);
    U.uH.value = lv.H; U.uShift.value = lv.sh; U.uThr.value = lv.thr; U.uEff.value = lv.eff; U.uIsch.value = lv.isch; U.uT.value = t;
    U.uPulse.value = (i === 5 ? 0.0035 : 0.0015) * cl(v.amp || 1, 0.3, 6) * beat;
    if (Math.abs(lv.labH - lv.H) > 0.05 || Math.abs(lv.labS - lv.sh) > 0.05 || lv.labI !== i) { lv.labH = lv.H; lv.labS = lv.sh; lv.labI = i; ctx.labDirty = true; }
    // частици ликвор (етап 5; на 4 и 6 — по-малко)
    const im = lv.csf, frac = cl((v.qa || 0) / Math.max(0.01, v.qf || 0.35), 0, 1.3), n = i === 4 ? lv.N : Math.round(lv.N * 0.35);
    lv.ph = (lv.ph || 0) + dt * 0.035 * cl((v.qf || 0.35) / 0.35, 0.3, 2); im.begin();
    for (let j = 0; j < n; j++) {
      const k = j % 2, u = fr(lv.sd[j * 4] + lv.ph * (0.85 + 0.3 * lv.sd[j * 4 + 1]));
      if (u > 0.86 && lv.sd[j * 4 + 2] > frac) continue;              // всмукването в синуса изостава, когато оттичането е запушено
      along(TMP, lv.paths[k], lv.Ls[k], u);
      const w = Math.exp(-Math.pow(TMP[0] / 3.4, 2)) * (TMP[1] > -6.5 ? 1 : 0); const x = TMP[0] - lv.sh * w * 0.9;
      const s = 0.085 * Math.min(1, u / 0.03, (1 - u) / 0.03);
      im.add(x + (lv.sd[j * 4 + 3] - 0.5) * 0.12, TMP[1] + (lv.sd[j * 4 + 2] - 0.5) * 0.12, 0.12, s);
    }
    im.end();
  }

  function build(ctx, H) {
    const { G, T } = ctx; H.ctx = ctx; ctx.low = LOW(); ctx.real = REAL(); ctx.get = H.get; ctx.wrap = G.cv.parentElement; ctx.si = -1; ctx.t = 0; ctx.v = {}; ctx.labels = []; ctx.T = T; ctx.G = G;
    S1K.env(G, { dim: 0.7, exposure: 0.95 });
    ctx.lead = S1K.leaders(T, 8); G.scene.add(ctx.lead.obj);
    ctx.LV = { brain: buildBrain(ctx, T), vessel: buildVessel(ctx, T), section: buildSection(ctx, T) };
    for (const k in ctx.LV) { ctx.LV[k].g.visible = false; G.scene.add(ctx.LV[k].g); }
  }
  const BLAB = [["ica", "mca", "aca", "basilar"], null, null, null, null, null, ["ica", "mca"]];
  function setLabels(ctx, i) {
    const k = LEVELS[i], lv = ctx.LV[k], T = ctx.T; ctx.labels.length = 0; ctx.labDirty = false; let list = [];
    if (k === "brain") { list = BLAB[i].map(n => [tr(TX[n]), lv.lab[n][1], lv.lab[n][0]]);
      if (i === 6 && lv.stem) list.push([tr(TX.stem), lv.stem, V3(T, lv.stem.x + 7.5, lv.stem.y - 0.5, lv.stem.z)]);
      if (i === 6 && lv.RH && lv.RH.ready) list.push([tr(TX.heart), V3(T, 9.5, -13, 1.5), V3(T, 15.5, -9.5, 1.5)]); }
    else if (k === "vessel") { const L0 = vesselLab(T, lv.rv); list = (i === 1 ? ["endo", "muscle", "adv", "rbc"] : ["muscle", "rbc", "co2"]).map(n => [n === "co2" ? "CO₂" : tr(TX[n]), L0[n][1], L0[n][0]]); }
    else list = sectionLab(T, lv, i);
    ctx.lead.set(list).forEach(x => ctx.labels.push(x));
  }
  function select(ctx, i) {
    ctx.si = i; for (const k in ctx.LV) ctx.LV[k].g.visible = k === LEVELS[i];
    setLabels(ctx, i);
    ctx.wrap.querySelectorAll(".credit3d").forEach(c => { c.style.display = LEVELS[i] === "brain" ? "" : "none"; });
    const card = ctx.wrap.closest(".stage-card"), lg = card && card.querySelector(".legend");
    if (lg) lg.innerHTML = legend(i).map(r => '<span><i class="' + (r[2] || "dot") + '" style="background:' + r[0] + '"></i>' + r[1] + "</span>").join("");
  }
  const SM = ["ICP", "MAPa", "CPP", "CBF", "r", "C", "amp", "qf", "qa", "vfill", "shift", "SaO2", "SjvO2", "HR", "isch", "dMAP", "Vmass", "Vcsf"];
  function update(ctx, i, dt) {
    const S = (ctx.state = ctx.get() || MOCK()), v = ctx.v, e = ctx.si < 0 ? 1 : 1 - Math.exp(-dt * 4);
    for (const k of SM) { const x = +S[k]; if (!Number.isFinite(x)) continue; v[k] = v[k] == null ? x : v[k] + (x - v[k]) * e; }
    v.p = S.p; ctx.t += dt;
    if (ctx.si !== i) select(ctx, i);
    const k = LEVELS[i], lv = ctx.LV[k];
    if (k === "brain") { updBrain(ctx, lv, i, dt); if (lv.ready >= 2 && !lv.labOk) { lv.labOk = 1; ctx.labDirty = true; } if (i === 6 && lv.RH && lv.RH.ready && !lv.hOk) { lv.hOk = 1; ctx.labDirty = true; } }
    else if (k === "vessel") { updVessel(ctx, lv, i, dt); if (Math.abs((lv.lr || 0) - lv.rv) > 0.03) { lv.lr = lv.rv; ctx.labDirty = true; } }
    else updSection(ctx, lv, i, dt);
    if (ctx.labDirty) setLabels(ctx, i);
  }
  function stats(ctx, i) {
    const s = ctx.state; if (!s) return []; const p = s.p || {};
    if (i === 0) return [[tr(TX.sCbf), fx(s.CBF) + tr(TX.u100)], [tr(TX.sCpp), fx(s.MAPa) + " − " + fx(s.ICP) + " = " + fx(s.CPP) + " mmHg"]];
    if (i === 1) return [[tr(TX.sMap) + " → " + tr(TX.sCbf).toLowerCase(), fx(s.MAPa) + " mmHg → " + fx(s.CBF) + tr(TX.u100)], [tr(TX.sR), fx(100 * (s.r || 1)) + " %"]];
    if (i === 2) return [[tr(TX.sCo2), fx(p.PaCO2) + " mmHg → " + fx(s.CBF) + tr(TX.u100)], [tr(TX.sSjv), fx(s.SjvO2) + " %"]];
    if (i === 3) return [[tr(TX.sIcp), fx(s.ICP) + " mmHg"], [tr(TX.sMass), fx(s.Vmass) + " mL · " + fx(s.shift) + " mm"]];
    if (i === 4) return [[tr(TX.sCsf), fx(s.qf, 2) + " / " + fx(s.qa, 2) + " mL/min"], [tr(TX.sIcp), fx(s.ICP) + " mmHg"]];
    if (i === 5) return [[tr(TX.sIcp) + " · CPP", fx(s.ICP) + " · " + fx(s.CPP) + " mmHg"], [tr(TX.sC), fx(s.C, 2) + " mL/mmHg"]];
    return [[tr(TX.sMap), fx(s.MAPa) + " mmHg"], [tr(TX.sHr), fx(s.HR) + "/min"]];
  }
  function dispose(ctx) {
    if (!ctx || ctx.dead) return; ctx.dead = true;
    try {
      const B = ctx.LV && ctx.LV.brain; if (B) { if (B.glowMat) B.glowMat.dispose(); [B.brD, B.arD].forEach(f => f && f()); }
      const Vv = ctx.LV && ctx.LV.vessel; if (Vv && Vv.D) Vv.D();
      const Sx = ctx.LV && ctx.LV.section; if (Sx) { ["tC", "tM"].forEach(k => { const t = Sx.U[k].value; if (t) t.dispose(); }); }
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
        id: wrap.id, title: tr(title), intro: tr(intro), h: parseInt(wrap.style.height, 10) || 460, dur: 9,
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
