/* motor-3d.js — 3D за темата „Двигателен контрол“ (SEC3D.motor).
   Четири нива, всички от истински модели (виж design/tools/sculpt/motor_zan.py и motor_purk.py):
   • brain — мозъкът от атласа Z-Anatomy (BodyParts3D, CC BY-SA): кора, прецентрална гънка (M1), вътрешна капсула, ствол, малък мозък.
             Етап 1: пирамидният път от дясната M1 се кръстосва в продълговатия мозък към лявата ръка.
             Етап 6: мъхести влакна (кора → мост → ляв малък мозък), катерещи влакна (дясна долна олива → ляв малък мозък)
             и изходът от зъбчатото ядро към десния таламус и кората;
   • bg    — дълбоките ядра от атласа (опашато ядро, путамен, бледо кълбо, разделено на GPe и GPi, таламус) и изваяни STN и SN.
             Ядрата светят ∝ честотата си в цвета на медиатора; импулсите по пътищата са с честота ∝ честотата на източника;
             допамин SNc → стриатум ∝ DA; DBS електрод в STN, когато е включен (етапи 2–5);
   • purk  — истинска клетка на Пуркиние (forestman, CC BY) с паралелни влакна, гранулни клетки и катерещо влакно (етап 7);
   • arm   — костите на лявата ръка от атласа; лакътят следва th, полупрозрачният план следва ref, следа на пръстите (етап 8).
   Мерни единици: brain/bg/arm — cm (начало в средата на AC–PC, y нагоре, +z напред, +x вляво); purk — 10 µm.
   3D само чете getState(); не смята физиология. */
(function () {
  const ID = "motor";
  const EN = (window.__EN = window.__EN || {}), L = (bg, en) => { if (en) EN[bg] = en; return bg; };
  const tr = s => (window.PHYS_LANG === "en" && EN[s]) || s;
  const fx = (x, d) => (Number.isFinite(x) ? x.toFixed(d || 0) : "—").replace(".", window.PHYS_LANG === "en" ? "." : ",").replace("-", "−");
  const cl = (x, a, b) => Math.min(b, Math.max(a, x)), fr = x => x - Math.floor(x), mix = (a, b, u) => a + (b - a) * u;
  const LOW = () => typeof LOWGPU !== "undefined" && !!LOWGPU;
  const REAL = () => typeof MK === "undefined" || MK.real !== false;
  const RNG = seed => () => (seed = (seed * 1664525 + 1013904223) >>> 0) / 4294967296;
  const css = h => "#" + ("000000" + h.toString(16)).slice(-6);
  const lin = (T, h) => (typeof LIN === "function" ? LIN(T, h) : new T.Color(h).convertSRGBToLinear());
  const DEG = Math.PI / 180;
  const COL = { glu: 0xe03131, gaba: 0x1c7ed6, da: 0xbe4bdb, tgt: 0x74c0fc, trace: 0xff8787, ctx: 0xb39499, stem: 0xbfa8ab, cbl: 0xa88990, str: 0x987880,
    gp: 0xc9b6bb, thal: 0xa98d94, sn: 0x3e2a31, bone: 0xddd3d6, purk: 0xd6c4c9, gran: 0x9c8a92, pf: 0xcbb8be, dbs: 0xadb5bd };

  const STAGES = [
    { badge: "1", short: L("Кора", "Cortex"), t: L("Двигателна кора и пирамиден път", "Motor cortex and pyramidal tract"),
      d: L("Прецентралната гънка (<b>M1</b>) светва при всяко посягане. Аксоните на пирамидните неврони слизат през <b>вътрешната капсула</b>, мозъчното стъбло и пирамидите на продълговатия мозък към гръбначния мозък. Честотата им следва входа от таламуса.",
        "The precentral gyrus (<b>M1</b>) lights up with every reach. Axons of the pyramidal neurons descend through the <b>internal capsule</b>, the brainstem and the medullary pyramids to the spinal cord. Their rate follows the input from the thalamus.") },
    { badge: "2", short: L("Ядра", "Nuclei"), t: L("Базалните ганглии", "The basal ganglia"),
      d: L("Опашатото ядро и путаменът (<b>стриатум</b>) приемат входа от кората. Изходът е <b>GPi</b> (с SNr): в покой той задържа таламуса с ≈ 76 импулса/s. Светенето на всяко ядро е честотата му; синьо = ГАМК, червено = глутамат.",
        "The caudate and putamen (<b>striatum</b>) receive the input from the cortex. The output is <b>GPi</b> (with SNr): at rest it holds the thalamus back at ≈ 76 spikes/s. Each nucleus glows with its rate; blue = GABA, red = glutamate.") },
    { badge: "3", short: L("Пряк път", "Direct"), t: L("Пряк път: разрешава движението", "Direct pathway: permits movement"),
      d: L("Кората възбужда <b>D1 невроните</b> на стриатума. Те задържат GPi: честотата му пада от 76 на ≈ 58 Hz. Таламусът се освобождава (30 → 70 Hz) и усилва кората — движението тръгва. Това е <b>разтормозване</b>: задържане на задържащия.",
        "The cortex excites the <b>D1 neurons</b> of the striatum. They inhibit GPi: its rate falls from 76 to ≈ 58 Hz. The thalamus is released (30 → 70 Hz) and drives the cortex — the movement starts. This is <b>disinhibition</b>: inhibiting the inhibitor.") },
    { badge: "4", short: L("Непряк път", "Indirect"), t: L("Непряк път и STN: спирачка", "Indirect pathway and STN: the brake"),
      d: L("<b>D2 невроните</b> задържат GPe. Така субталамичното ядро (<b>STN</b>) се освобождава и възбужда GPi — таламусът е потиснат. Пряката връзка кора → STN спира неподходящите движения. При Паркинсон STN бие в <b>бета ритъм</b> (13–30 Hz).",
        "<b>D2 neurons</b> inhibit GPe. The subthalamic nucleus (<b>STN</b>) is then released and excites GPi — the thalamus is suppressed. The direct cortex → STN link stops unwanted movements. In Parkinson's the STN fires in a <b>beta rhythm</b> (13–30 Hz).") },
    { badge: "5", short: L("Допамин", "Dopamine"), t: L("Допамин от черното вещество", "Dopamine from the substantia nigra"),
      d: L("Невроните на <b>компактната част на черното вещество</b> (SNc) отделят допамин в стриатума. Чрез <b>D1</b> рецептори той възбужда прекия път, чрез <b>D2</b> задържа непрекия — и двата ефекта улесняват движението. Симптомите на Паркинсон идват след загуба на ≈ 70 % от допамина.",
        "Neurons of the <b>substantia nigra pars compacta</b> (SNc) release dopamine in the striatum. Through <b>D1</b> receptors it excites the direct pathway, through <b>D2</b> it inhibits the indirect one — both effects ease movement. Parkinson's symptoms appear after ≈ 70 % of the dopamine is lost.") },
    { badge: "6", short: L("Малък мозък", "Cerebellum"), t: L("Малкият мозък сравнява и коригира", "The cerebellum compares and corrects"),
      d: L("Копие на командата от кората идва през моста (<b>мъхести влакна</b>), а сигналът за грешка — от долната олива (<b>катерещи влакна</b>). Малкият мозък предсказва последствията на движението и през <b>зъбчатото ядро</b> и таламуса коригира кората, преди обратната връзка да закъснее.",
        "A copy of the cortical command arrives through the pons (<b>mossy fibres</b>), the error signal from the inferior olive (<b>climbing fibres</b>). The cerebellum predicts the consequences of the movement and corrects the cortex through the <b>dentate nucleus</b> and thalamus, before feedback arrives too late.") },
    { badge: "7", short: L("Пуркиние", "Purkinje"), t: L("Клетка на Пуркиние", "The Purkinje cell"),
      d: L("Хиляди <b>паралелни влакна</b> носят контекста; едно <b>катерещо влакно</b> обвива дендритите. Простите импулси (50–90 Hz) следват скоростта; сложните (≈ 1 Hz) идват при грешка и отслабват синапсите на паралелните влакна (<b>дългосрочна депресия</b>): така малкият мозък се учи.",
        "Thousands of <b>parallel fibres</b> carry the context; one <b>climbing fibre</b> wraps the dendrites. Simple spikes (50–90 Hz) follow velocity; complex spikes (≈ 1 Hz) come with an error and weaken the parallel-fibre synapses (<b>long-term depression</b>): this is how the cerebellum learns.") },
    { badge: "8", short: L("Посягане", "Reaching"), t: L("Посягане: енергичност и точност", "Reaching: vigour and accuracy"),
      d: L("Ръката посяга между 40° и 110° в лакътя. <b>Базалните ганглии</b> задават енергичността: при Паркинсон движението е бавно, с тремор в покой ≈ 5 Hz. <b>Малкият мозък</b> задава точността: без него ръката прескача целта и трепти около нея (интенционен тремор).",
        "The arm reaches between 40° and 110° at the elbow. The <b>basal ganglia</b> set the vigour: in Parkinson's the movement is slow, with a ≈ 5 Hz rest tremor. The <b>cerebellum</b> sets the accuracy: without it the hand overshoots the target and oscillates around it (intention tremor).") },
  ];
  const LEVELS = ["brain", "bg", "bg", "bg", "bg", "brain", "purk", "arm"];
  const TX = {
    m1: L("моторна кора", "motor cortex"), caps: L("вътрешна капсула", "internal capsule"), pyr: L("пирамида", "pyramid"), dec: L("кръстосване", "decussation"),
    stem: L("мозъчен ствол", "brainstem"), ctx: L("кора", "cortex"), caud: L("опашато ядро", "caudate nucleus"), put: L("путамен", "putamen"), thal: L("таламус", "thalamus"),
    sn: L("черно вещество", "substantia nigra"), str: L("стриатум", "striatum"), gp: L("бледо кълбо", "globus pallidus"), dbs: L("DBS електрод", "DBS electrode"),
    cbl: L("малък мозък", "cerebellum"), pons: L("мост", "pons"), olive: L("долна олива", "inferior olive"), dent: L("зъбчато ядро", "dentate nucleus"),
    purk: L("клетка на Пуркиние", "Purkinje cell"), pf: L("паралелни влакна", "parallel fibres"), cf: L("катерещо влакно", "climbing fibre"), axon: L("аксон", "axon"),
    gran: L("гранулни клетки", "granule cells"), hum: L("раменна кост", "humerus"), fore: L("предмишница", "forearm"), plan: L("планирано движение", "planned movement"),
    target: L("цел", "target"), trace: L("следа на пръстите", "fingertip path"), bone: L("кости", "bones"),
    glu: L("глутамат (възбуда)", "glutamate (excitation)"), gaba: L("ГАМК (задържане)", "GABA (inhibition)"), da: L("допамин", "dopamine"), plan2: L("цел и план", "target and plan"),
    sM1: L("M1 · таламус", "M1 · thalamus"), sV: L("Енергичност", "Vigour"), sGPi: L("GPi в покой / при движение", "GPi at rest / moving"), sTh: L("Таламус", "Thalamus"),
    sDir: L("D1 · GPi · таламус", "D1 · GPi · thalamus"), sC: L("Команда за движение", "Movement command"), sInd: L("GPe · STN · GPi", "GPe · STN · GPi"),
    sBeta: L("Бета мощност", "Beta power"), sDA: L("Допамин", "Dopamine"), sD12: L("D1 · D2", "D1 · D2"), sDN: L("Зъбчато ядро", "Dentate nucleus"),
    sCF: L("Катерещи влакна", "Climbing fibres"), sPC: L("Прости импулси", "Simple spikes"), sCS: L("Сложни импулси", "Complex spikes"),
    sTh2: L("Ъгъл в лакътя (цел)", "Elbow angle (target)"), sAcc: L("Скорост · прескачане · тремор", "Speed · overshoot · tremor"), hz: L(" Hz", " Hz")
  };
  ["GPe", "GPi", "STN", "M1"].forEach(k => (EN[k] = EN[k] || k));
  const LEG = [
    [["glu", "glu"], ["ctx", "ctx", "box"], ["stem", "stem", "box"], ["cbl", "cbl", "box"]],
    [["glu", "glu"], ["gaba", "gaba"], ["str", "str", "box"], ["gp", "gp", "box"], ["sn", "sn", "box"]],
    [["glu", "glu"], ["gaba", "gaba"], ["str", "str", "box"], ["gp", "gp", "box"], ["thal", "thal", "box"]],
    [["glu", "glu"], ["gaba", "gaba"], ["str", "str", "box"], ["gp", "gp", "box"]],
    [["da", "da"], ["glu", "glu"], ["gaba", "gaba"], ["str", "str", "box"], ["sn", "sn", "box"]],
    [["glu", "glu"], ["cbl", "cbl", "box"], ["stem", "stem", "box"], ["thal", "thal", "box"], ["ctx", "ctx", "box"]],
    [["glu", "glu"], ["gaba", "gaba"], ["purk", "purk", "box"], ["gran", "gran"]],
    [["bone", "bone", "box"], ["tgt", "plan2"], ["trace", "trace"]]
  ];
  const legend = (i, dbs) => LEG[i].concat(dbs && i >= 1 && i <= 4 ? [["dbs", "dbs", "box"]] : []).map(r => [css(COL[r[0]]), tr(TX[r[1]] || r[1]), r[2]]);
  //            x     y     z     r    th     phi
  const foc = [[-0.6, -0.4, -0.8, 31, -1.42, 1.45], [-1.7, 0.3, 0.4, 12.5, -1.2, 1.35], [-1.9, 0.5, 0.4, 11.5, -1.25, 1.35], [-1.6, -0.1, 0.3, 11, -1.15, 1.5],
    [-1.2, -0.4, 0.3, 11, -1.05, 1.65], [0.7, -3.0, -2.4, 23, 2.3, 1.72], [0, 3, 1, 84, 0.75, 1.45], [2, -3, 14, 104, 1.35, 1.5]];
  const mobile = [1, 1.05, 1.05, 1.05, 1.05, 1, 1, 1], mobY = [4.0, 1.4, 1.4, 1.3, 1.3, 3.2, 10, 12];   // телефон: обектът по-ниско (долу е текстът)
  const MOCK = () => ({ p: { DA: 100, iSPN: 100, DBS: 0, CB: 100, delay: 100 }, t: 0, th: 40, ref: 40, to: 110, from: 40, C: 0, D1: 1, D2: 1, GPe: 65, STN: 20, GPi: 76, Th: 30,
    M1: 23, PC: 50, CF: 1, DN: 40, V: 1, beta: 1, H: 0, dbs: 0, err: 0, moving: 0, PV: 292, OS: 0, TR: 0, GPiR: 76, GPiM: 58 });

  // пътища (cm, изчислени по атласа: дясното полукълбо → лявата ръка)
  const PYR = [[-3.0, 6.3, -2.2], [-2.7, 4.6, -1.7], [-2.4, 3.0, -1.2], [-2.15, 1.3, -0.8], [-1.6, 0.1, -0.3], [-1.0, -0.8, 0.15], [-0.7, -1.8, 0.2], [-0.55, -2.8, 0.3],
    [-0.45, -3.8, 0.0], [-0.35, -4.7, -0.5], [-0.28, -5.6, -0.95], [-0.05, -6.6, -1.7], [0.3, -7.4, -2.3], [0.5, -8.3, -2.7], [0.55, -9.6, -2.9]];
  const MOSSY = [[-2.9, 4.2, -0.4], [-2.3, 2.2, -0.4], [-1.9, 0.8, -0.4], [-1.1, -0.7, 0.1], [-0.6, -2.4, 0.35], [-0.2, -3.0, 0.3], [0.6, -3.1, 0.0], [1.5, -3.1, -0.9], [2.3, -3.3, -2.3], [2.9, -3.6, -3.6]];
  const CLIMB = [[-0.55, -6.0, -1.55], [-0.1, -5.9, -1.9], [0.4, -5.6, -2.2], [0.9, -4.9, -2.4], [1.4, -4.2, -2.9], [2.2, -3.9, -3.9], [2.6, -4.2, -4.8]];
  const DENT = [[1.45, -3.5, -3.9], [1.0, -2.8, -2.9], [0.5, -2.0, -2.1], [0.0, -1.3, -1.5], [-0.6, -0.8, -1.0], [-1.2, -0.1, -0.7], [-1.5, 0.6, -0.45], [-2.1, 2.4, -0.9], [-2.6, 4.4, -1.5], [-2.9, 6.0, -2.0]];
  const BGP = {
    ctxPut: [[-3.1, 5.0, 0.2], [-3.2, 3.4, 0.7], [-3.0, 2.0, 0.95], [-2.8, 1.2, 0.95]],
    putGpi: [[-2.75, 0.9, 0.95], [-2.45, 0.7, 0.7], [-2.15, 0.55, 0.5], [-1.95, 0.5, 0.38]],
    putGpe: [[-3.0, 1.4, 1.4], [-2.7, 0.95, 1.2], [-2.35, 0.55, 0.95]],
    gpeStn: [[-2.35, 0.45, 0.9], [-2.1, 0.0, 0.6], [-1.7, -0.35, 0.25], [-1.3, -0.5, -0.1]],
    stnGpi: [[-1.15, -0.4, -0.1], [-1.4, -0.05, 0.1], [-1.75, 0.3, 0.3], [-1.95, 0.45, 0.38]],
    gpiTh: [[-1.9, 0.4, 0.3], [-1.5, -0.1, 0.15], [-1.1, -0.05, -0.2], [-1.15, 0.35, -0.45], [-1.4, 0.65, -0.5]],
    thCtx: [[-1.5, 0.85, -0.55], [-2.0, 2.0, -0.9], [-2.5, 3.6, -1.3], [-2.9, 5.2, -1.8]],
    hyper: [[-3.2, 5.2, -0.9], [-2.5, 2.6, -0.7], [-2.0, 1.0, -0.5], [-1.6, 0.0, -0.25], [-1.3, -0.4, -0.1]],
    nigPut: [[-0.85, -1.05, -0.25], [-1.3, -0.8, 0.1], [-1.9, -0.3, 0.55], [-2.4, 0.3, 0.85], [-2.75, 0.8, 1.0]],
    nigCau: [[-0.8, -1.0, -0.3], [-1.0, -0.3, 0.2], [-1.3, 0.6, 0.7], [-1.55, 1.4, 1.3]]
  };
  // клетка на Пуркиние (10 µm): аксон и пет пътя сома → върхове на дендритите (по повърхността на модела)
  const PK = {"axon":[[-0.84,0.45,0.54],[-1.25,-0.64,0.38],[-0.91,-1.36,0.13],[-0.47,-2.27,0.06],[-0.56,-3.07,0.09],[-0.77,-3.7,0.16],[-1.07,-4.49,0.44],[-1.26,-5.11,0.51],[-1.53,-6.09,0.7],[-1.61,-6.92,0.92],[-1.52,-8.09,1.11],[-1.33,-8.99,1.23],[-1.14,-9.62,1.29],[-0.87,-10.63,1.26],[-0.7,-11.33,1.42],[-0.49,-12.79,1.65],[-0.42,-13.63,1.89],[-0.35,-14.45,2.12],[-0.28,-15.08,2.29],[-0.35,-16.08,2.69],[-0.36,-17.32,3.11],[-0.29,-18.07,3.38],[-0.12,-19.35,3.66],[0.12,-20.26,3.93],[0.3,-21.12,4.11],[0.42,-22.01,4.38],[0.55,-22.72,4.56],[0.71,-23.66,4.8],[0.79,-24.26,4.93],[1.1,-25.1,5.16],[1.4,-25.81,5.36],[1.72,-26.41,5.63],[2.3,-27.02,5.53],[2.84,-27.45,5.52],[2.86,-28.04,5.71],[3.12,-28.72,5.76]],"branches":[[[-0.84,0.45,0.54],[-0.4,1.32,0.39],[-0.17,2.05,0.18],[-0.69,3.22,0.14],[-0.96,3.98,0.24],[-1.02,4.78,0.37],[-1.06,5.51,0.42],[-1.53,6.11,0.49],[-1.95,6.76,0.41],[-2.26,7.35,0.36],[-2.74,8.29,0.14],[-3.4,9.23,0.16],[-3.95,10.02,0.06],[-4.01,11.03,0.19],[-4.27,11.66,0.26],[-4.53,12.41,0.21],[-4.71,13.21,0.09],[-5.01,14.01,-0.1],[-5.26,14.79,-0.13],[-5.88,15.38,-0.02],[-6.66,15.87,-0.12],[-7.21,16.22,-0.08],[-7.72,16.83,-0.24],[-8.13,17.51,-0.31],[-8.64,18.14,-0.34],[-9.11,18.73,-0.57],[-9.47,19.31,-0.61],[-9.92,20.25,-0.47],[-10.3,20.74,-0.49],[-10.73,21.3,-0.38],[-11.23,21.78,-0.19],[-11.92,22.53,-0.07]],[[-0.84,0.45,0.54],[-0.4,1.32,0.39],[-0.17,2.05,0.18],[-0.69,3.22,0.14],[-0.96,3.98,0.24],[-1.02,4.78,0.37],[-1.06,5.51,0.42],[-1.53,6.11,0.49],[-1.95,6.76,0.41],[-2.26,7.35,0.36],[-2.74,8.29,0.14],[-3.4,9.23,0.16],[-3.95,10.02,0.06],[-4.01,11.03,0.19],[-4.27,11.66,0.26],[-4.53,12.41,0.21],[-4.71,13.21,0.09],[-5.01,14.01,-0.1],[-5.26,14.79,-0.13],[-5.88,15.38,-0.02],[-6.49,15.9,-0.18],[-6.66,16.56,-0.26],[-6.95,17.09,-0.44],[-7.02,17.74,-0.47],[-7.01,18.09,0.16],[-6.94,18.19,1.02],[-7.11,18.73,1.26],[-7.2,19.45,1.35],[-7.49,20.23,1.22],[-7.89,20.91,1.09]],[[-0.84,0.45,0.54],[-0.4,1.32,0.39],[-0.17,2.05,0.18],[-0.69,3.22,0.14],[-0.96,3.98,0.24],[-1.02,4.78,0.37],[-1.06,5.51,0.42],[-1.53,6.11,0.49],[-1.95,6.76,0.41],[-2.26,7.35,0.36],[-2.74,8.29,0.14],[-3.4,9.23,0.16],[-3.95,10.02,0.06],[-3.98,10.83,0.02],[-3.87,11.51,0.04],[-3.6,12.05,0.01],[-2.99,12.74,0.06],[-2.92,13.77,0.1],[-2.8,14.79,0.32],[-2.6,15.36,0.46],[-2.55,16.37,0.38],[-2.64,17.17,0.37],[-2.59,17.86,0.4],[-2.44,18.5,0.39],[-1.81,19.17,0.54],[-1.33,19.66,0.59],[-0.77,20.33,0.71],[-0.1,21.13,0.62],[0.44,22.07,0.64],[1.02,22.66,0.68]],[[-0.84,0.45,0.54],[-0.4,1.32,0.39],[-0.17,2.05,0.18],[-0.69,3.22,0.14],[-0.96,3.98,0.24],[-1.02,4.78,0.37],[-1.06,5.51,0.42],[-1.53,6.11,0.49],[-1.95,6.76,0.41],[-2.26,7.35,0.36],[-2.74,8.29,0.14],[-3.4,9.23,0.16],[-3.95,10.02,0.06],[-3.98,10.83,0.02],[-3.87,11.51,0.04],[-3.6,12.05,0.01],[-2.99,12.74,0.06],[-2.92,13.77,0.1],[-2.8,14.79,0.32],[-2.6,15.36,0.46],[-2.55,16.37,0.38],[-2.64,17.17,0.37],[-2.59,17.86,0.4],[-2.44,18.5,0.39],[-1.81,19.17,0.54],[-1.33,19.66,0.59],[-0.77,20.33,0.71],[-0.1,21.13,0.62],[0.44,22.07,0.64],[1.02,22.66,0.68],[1.82,23.57,0.55],[2.17,24.21,0.65],[2.7,24.88,0.64],[3.15,25.47,0.49]],[[-0.84,0.45,0.54],[-0.4,1.32,0.39],[-0.17,2.05,0.18],[-0.69,3.22,0.14],[-0.74,3.96,0.17],[-0.74,5.23,0.28],[-0.47,5.82,0.07],[0.12,6.1,0.04],[0.66,6.76,0.01],[1.28,7.5,0.06],[1.72,8.03,-0.11],[1.69,8.62,-0.29],[1.67,9.43,-0.63],[1.8,10.09,-0.72],[2.04,10.87,-0.69],[2.48,11.65,-0.65],[3.51,12.38,-0.52],[4.45,13.33,-0.45],[5.09,14.24,-0.44],[5.57,15.13,-0.49],[6.06,16.03,-0.39],[7.08,17.12,-0.44],[7.47,17.85,-0.52],[7.78,18.49,-0.54],[8.12,19.05,-0.55],[8.64,19.67,-0.53],[9.05,20.12,-0.51],[9.57,20.66,-0.38],[9.96,21.1,-0.15],[10.17,21.69,-0.13],[10.27,22.39,-0.24],[10.8,23.08,-0.4],[11.27,23.73,-0.44]]]};
  const TH0 = 12.6, TIP = [6.83, -39.64, 12.87];       // ъгълът на предмишницата в атласа и върхът на средния пръст (cm, начало в лакътя)

  // ---------- общи помощници ----------
  function pool(T, geo, hex, n, o) {   // InstancedMesh с begin/add/end; без заделяне на памет в кадъра
    const im = new T.InstancedMesh(geo, S1K.mat(T, hex, Object.assign({ roughness: 0.45, envMapIntensity: 0.3 }, o || {})), n);
    im.frustumCulled = false;
    const m = new T.Matrix4(), q = new T.Quaternion(), e = new T.Euler(), p = new T.Vector3(), s = new T.Vector3(); let k = 0;
    im.count = 0;
    im.begin = () => { k = 0; };
    im.add = (x, y, z, sc, sx, sy, sz, rx) => { if (k >= n || !(sc > 0.001)) return; e.set(rx || 0, 0, 0); q.setFromEuler(e); p.set(x, y, z); s.set(sc * (sx || 1), sc * (sy || 1), sc * (sz || 1)); m.compose(p, q, s); im.setMatrixAt(k++, m); };
    im.end = () => { im.count = k; im.instanceMatrix.needsUpdate = true; };
    return im;
  }
  function polyLen(P) { const L0 = [0]; for (let i = 1; i < P.length; i++) L0.push(L0[i - 1] + Math.hypot(P[i][0] - P[i - 1][0], P[i][1] - P[i - 1][1], P[i][2] - P[i - 1][2])); return L0; }
  function along(o, P, Ls, d) {             // точка на начупена линия на разстояние d от началото (без заделяне)
    const s = cl(d, 0, Ls[Ls.length - 1] * 0.9999); let i = 1; while (i < Ls.length - 1 && Ls[i] < s) i++;
    const f = (s - Ls[i - 1]) / Math.max(1e-6, Ls[i] - Ls[i - 1]), a = P[i - 1], b = P[i];
    o[0] = mix(a[0], b[0], f); o[1] = mix(a[1], b[1], f); o[2] = mix(a[2], b[2], f); return o;
  }
  const TMP = [0, 0, 0], V3 = (T, x, y, z) => new T.Vector3(x, y, z);
  let _vo = null; const V3o = (T, x, y, z) => (_vo || (_vo = new T.Vector3())).set(x, y, z);   // временен вектор без заделяне
  // път с импулси: бледа тръба + импулси с постоянна скорост; честотата определя гъстотата им
  function tract(T, parent, P, hex, o) {
    o = o || {};
    const cv = new T.CatmullRomCurve3(P.map(p => V3(T, p[0], p[1], p[2])), false, "centripetal", 0.5), seg = o.seg || 120;
    const pts = cv.getSpacedPoints(seg).map(v => [v.x, v.y, v.z]), Ls = polyLen(pts);
    const tube = new T.Mesh(new T.TubeGeometry(cv, seg, o.r || 0.05, 6, false),
      new T.MeshBasicMaterial({ color: lin(T, hex), transparent: true, opacity: o.op != null ? o.op : 0.2, depthWrite: false, depthTest: !o.top }));
    tube.renderOrder = 6;
    const cap = o.n || 40, im = pool(T, o.geo, hex, cap, { emissive: lin(T, hex), emissiveIntensity: 1.5, depthTest: !o.top });
    im.renderOrder = 7; parent.add(tube, im);
    return { tube, im, pts, Ls, len: Ls[Ls.length - 1], s: new Float32Array(cap), k: 0, acc: 0, cap, v: o.v || 2, size: o.size || 0.1, init: 0, op: tube.material.opacity };
  }
  function runTract(t, f, dt, on, burst) {
    t.tube.visible = t.im.visible = !!on; if (!on) { t.init = 0; return; }
    f = Math.max(0, f);
    if (!t.init) { t.init = 1; t.k = 0; const sp = t.v / Math.max(f, 0.15); for (let d = t.len * 0.98; d > 0 && t.k < t.cap; d -= sp) t.s[t.k++] = d; t.acc = 0; }
    let j = 0; for (let i = 0; i < t.k; i++) { const d = t.s[i] + t.v * dt; if (d < t.len) t.s[j++] = d; } t.k = j;
    t.acc += f * dt + (burst || 0);
    while (t.acc >= 1) { t.acc -= 1; if (t.k < t.cap) t.s[t.k++] = 0; }
    const im = t.im, e = t.len * 0.04; im.begin();
    for (let i = 0; i < t.k; i++) { const d = t.s[i]; along(TMP, t.pts, t.Ls, d); im.add(TMP[0], TMP[1], TMP[2], t.size * cl(Math.min(d, t.len - d) / e, 0.25, 1)); }
    im.end();
  }
  // подмрежа: триъгълниците, за които test(центъра) е вярно; споделя атрибутите на оригинала
  function sub(T, m, test, mat) {
    const g = m.geometry, idx = g.index, pos = g.attributes.position, I = [], n = idx ? idx.count : pos.count;
    for (let f = 0; f < n; f += 3) {
      const a = idx ? idx.getX(f) : f, b = idx ? idx.getX(f + 1) : f + 1, c = idx ? idx.getX(f + 2) : f + 2;
      if (test((pos.getX(a) + pos.getX(b) + pos.getX(c)) / 3, (pos.getY(a) + pos.getY(b) + pos.getY(c)) / 3, (pos.getZ(a) + pos.getZ(b) + pos.getZ(c)) / 3)) I.push(a, b, c);
    }
    const ng = new T.BufferGeometry(); for (const k in g.attributes) ng.setAttribute(k, g.attributes[k]); ng.setIndex(I);
    let mt = mat; if (!mt) { mt = m.material.clone(); mt.onBeforeCompile = m.material.onBeforeCompile; }   // clone() не пренася шейдъра на organMat
    const out = new T.Mesh(ng, mt); out.name = m.name + "_sub"; m.parent.add(out); return out;
  }
  function glass(m, op) { const mt = m.material; mt.transparent = true; mt.depthWrite = op > 0.95; mt.opacity = op; m.renderOrder = op > 0.95 ? 0 : 3; }
  function setOp(m, op) { if (!m) return; const mt = m.material; mt.opacity = op; mt.transparent = op < 0.99; mt.depthWrite = op >= 0.99; m.visible = op > 0.01; m.renderOrder = op < 0.99 ? 3 : 0; }
  function glow(T, m, hex) { if (!m) return; m.material.emissive = lin(T, hex); m.material.emissiveIntensity = 0; }
  function wrinkly(T, ax, ay, az, k) {          // сгънато ядро (олива, зъбчато ядро): сфера с вълни
    const g = new T.SphereGeometry(1, 48, 32), p = g.attributes.position, v = new T.Vector3();
    for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i); const th = Math.atan2(v.z, v.x), ph = Math.acos(cl(v.y, -1, 1));
      const r = 1 + k * Math.sin(th * 9) * Math.sin(ph * 7) + 0.5 * k * Math.sin(th * 15 + ph * 4); p.setXYZ(i, v.x * r * ax, v.y * r * ay, v.z * r * az); }
    g.computeVertexNormals(); return g;
  }

  // листчетата (folia) на малкия мозък: тънки бразди, концентрични около входа на средната дръжка (в шейдъра — атласът е гладък)
  function folia(m) {
    const mt = m.material, ob = mt.onBeforeCompile;
    mt.onBeforeCompile = sh => { ob(sh); sh.fragmentShader = sh.fragmentShader.replace("#include <emissivemap_fragment>", `#include <emissivemap_fragment>
 { vec3 c = vec3(clamp(vOP.x, -1.5, 1.5), -3.0, -1.9); float d = length((vOP - c) * vec3(0.85, 1.0, 1.0));
   float f = sin(d * 25.0 + 0.7 * sin(vOP.x * 2.1 + vOP.y * 1.3) + 0.3 * sin(vOP.z * 4.7));
   diffuseColor.rgb *= 1.0 - 0.38 * smoothstep(0.5, 0.98, f); }`); };
    mt.customProgramCacheKey = () => "motor-folia";
    mt.needsUpdate = true;
  }

  // ---------- ниво „мозък“ ----------
  function buildBrain(ctx, T) {
    const g = new T.Group(), lv = { g, M: {}, op: {} }, real = ctx.real, low = ctx.low;
    ORG.load("motor_brain", { tint: [1, 1, 1], clearcoat: real && !low ? 0.25 : 0, variation: 0.07, dark: 0.12, deepen: 0, scale: 2.2 }).then(o => {
      if (ctx.dead) { o.userData.dispose(); return; } lv.D = o.userData.dispose; g.add(o);
      o.traverse(m => { if (m.isMesh) lv.M[m.name] = m; });
      const M = lv.M; ["caud", "put", "gp", "stn", "sn"].forEach(k => { if (M[k]) M[k].visible = false; });
      if (M.m1) { lv.m1R = sub(T, M.m1, x => x < 0); glow(T, lv.m1R, COL.glu); lv.m1L = sub(T, M.m1, x => x >= 0); M.m1.visible = false; }
      if (M.thal) { lv.thR = sub(T, M.thal, x => x < 0); glow(T, lv.thR, COL.glu); M.thal.visible = false; }
      if (M.cortex) { lv.cR = sub(T, M.cortex, x => x < 0); lv.cL = sub(T, M.cortex, x => x >= 0); M.cortex.visible = false; }
      if (M.cbl) folia(M.cbl);
      lv.list = { cR: lv.cR, cL: lv.cL, m1R: lv.m1R, m1L: lv.m1L, capsule: M.capsule, stem: M.stem, cbl: M.cbl, thR: lv.thR };
      for (const k in lv.list) if (lv.list[k]) { glass(lv.list[k], 0.3); lv.op[k] = 0.3; }
      lv.ready = 1;
    }).catch(e => console.error(e));
    const gP = new T.SphereGeometry(1, low ? 8 : 12, low ? 6 : 8);
    lv.pyr = tract(T, g, PYR, COL.glu, { geo: gP, r: 0.16, op: 0.16, size: 0.17, v: 4.5, n: 48, seg: 160 });
    lv.mos = tract(T, g, MOSSY, COL.glu, { geo: gP, r: 0.1, op: 0.16, size: 0.15, v: 3.5, n: 40 });
    lv.cf = tract(T, g, CLIMB, COL.glu, { geo: gP, r: 0.08, op: 0.18, size: 0.15, v: 3.0, n: 30 });
    lv.dn = tract(T, g, DENT, COL.glu, { geo: gP, r: 0.1, op: 0.16, size: 0.15, v: 3.5, n: 40 });
    const nm = S1K.mat(T, COL.str, { roughness: 0.6, emissive: lin(T, COL.glu), emissiveIntensity: 0 });
    lv.olive = new T.Mesh(wrinkly(T, 0.22, 0.6, 0.3, 0.1), nm); lv.olive.position.set(-0.6, -6.0, -1.6);
    lv.dent = new T.Mesh(wrinkly(T, 0.75, 0.55, 0.85, 0.12), nm.clone()); lv.dent.position.set(1.45, -3.5, -3.9); lv.dent.rotation.y = 0.5;
    [lv.olive, lv.dent].forEach(m => { m.renderOrder = 4; g.add(m); });
    lv.lab = {
      m1: [V3(T, -3.1, 6.6, -2.3), V3(T, -3.4, 8.7, 1.2)], caps: [V3(T, -2.15, 1.3, -0.8), V3(T, -7.5, 2.8, 2.5)], pyr: [V3(T, -0.3, -5.4, -0.9), V3(T, -6.5, -5.2, 2.5)],
      dec: [V3(T, -0.05, -6.6, -1.7), V3(T, -5.5, -9.2, 0.5)], cbl: [V3(T, -2.2, -4.0, -5.0), V3(T, -7.5, -2.2, -7.5)],
      cblL: [V3(T, 3.2, -4.2, -5.6), V3(T, 7.6, -1.2, -8.0)], pons: [V3(T, 0.9, -3.0, -0.6), V3(T, 6.5, -1.6, 0.6)], olive: [V3(T, -0.6, -6.0, -1.6), V3(T, 3.6, -8.4, -0.4)],
      dent: [V3(T, 1.45, -3.5, -3.9), V3(T, 6.2, -5.6, -5.4)], thal: [V3(T, -1.3, 0.8, -1.0), V3(T, 2.6, 3.4, -4.2)]
    };
    return lv;
  }
  const BOP = [{ cR: 0.2, cL: 1, m1R: 0.8, m1L: 1, capsule: 0.45, stem: 0.42, cbl: 0.4, thR: 0 }, { cR: 0.12, cL: 0.1, m1R: 0.14, m1L: 0.08, capsule: 0.08, stem: 0.45, cbl: 0.62, thR: 0.75 }];
  function updBrain(ctx, lv, i, dt) {
    const v = ctx.v, t = ctx.t, s1 = i === 0, e = Math.min(1, dt * 3);
    if (lv.ready) { const O = BOP[s1 ? 0 : 1]; for (const k in lv.list) { const m = lv.list[k]; if (!m) continue; lv.op[k] += (O[k] - lv.op[k]) * e; setOp(m, lv.op[k]); } }
    if (lv.m1R) lv.m1R.material.emissiveIntensity = s1 ? 0.15 + 1.1 * cl((v.M1 - 15) / 35, 0, 1.4) : 0.05;
    if (lv.thR) lv.thR.material.emissiveIntensity = 0.1 + 0.8 * cl(v.Th / 70, 0, 1.4);
    runTract(lv.pyr, 0.14 * v.M1, dt, s1);
    runTract(lv.mos, 0.12 * v.M1, dt, !s1);
    lv.cfE = (lv.cfE || 0) + v.CF * dt * 0.8; let b = 0; if (lv.cfE >= 1) { lv.cfE -= 1; b = 1; lv.flash = 1; }
    runTract(lv.cf, 0.6 * v.CF, dt, !s1, b);
    runTract(lv.dn, 0.08 * v.DN, dt, !s1);
    lv.flash = (lv.flash || 0) * Math.exp(-dt / 0.3);
    lv.olive.visible = lv.dent.visible = !s1;
    lv.olive.material.emissiveIntensity = 0.15 + 1.8 * lv.flash; lv.dent.material.emissiveIntensity = 0.1 + 0.9 * cl(v.DN / 70, 0, 1.3);
    void t;
  }

  // ---------- ниво „базални ганглии“ ----------
  function buildBG(ctx, T) {
    const g = new T.Group(), lv = { g, R: {} }, real = ctx.real, low = ctx.low;
    ORG.load("motor_brain", { tint: [1, 1, 1], clearcoat: real && !low ? 0.3 : 0, variation: 0.06, dark: 0.1, deepen: 0, scale: 3 }).then(o => {
      if (ctx.dead) { o.userData.dispose(); return; } lv.D = o.userData.dispose; g.add(o);
      const M = {}; o.traverse(m => { if (m.isMesh) M[m.name] = m; });
      ["cortex", "m1", "cbl", "capsule"].forEach(k => { if (M[k]) M[k].visible = false; });
      if (M.stem) { glass(M.stem, 0.22); lv.stem = M.stem; }
      const R = lv.R, gl = (k, m, hex) => { R[k] = m; glow(T, m, hex); };
      ["caud", "put", "thal", "stn", "sn", "gp"].forEach(k => { if (M[k]) M[k].visible = false; });   // лявото полукълбо не се показва
      if (M.caud) gl("caud", sub(T, M.caud, x => x < 0), COL.gaba);
      if (M.put) gl("put", sub(T, M.put, x => x < 0), COL.gaba);
      // GPi = медиалната трета по дебелината на бледото кълбо (ос n от главните компоненти, виж motor_zan.py)
      const gpd = (x, y, z) => (x + 2.19) * 0.916 - (y - 0.5) * 0.035 - (z - 0.73) * 0.401;
      if (M.gp) { gl("gpi", sub(T, M.gp, (x, y, z) => x < 0 && gpd(x, y, z) > 0.087), COL.gaba); gl("gpe", sub(T, M.gp, (x, y, z) => x < 0 && gpd(x, y, z) <= 0.087), COL.gaba); R.gpe.material.color.multiplyScalar(0.9); }
      [["put", 0.2], ["caud", 0.5], ["thal", 0.62]].forEach(([k, op]) => { if (R[k]) { glass(R[k], op); R[k].material.side = T.FrontSide; } });
      if (M.thal) gl("thal", sub(T, M.thal, x => x < 0), COL.glu);
      if (M.stn) gl("stn", sub(T, M.stn, x => x < 0), COL.glu);
      if (M.sn) { gl("sn", sub(T, M.sn, x => x < 0), COL.da); lv.snCol = R.sn.material.color.clone(); }
      lv.ready = 1;
    }).catch(e => console.error(e));
    const gP = new T.SphereGeometry(1, low ? 8 : 12, low ? 6 : 8), P = BGP, o = (hex, n) => ({ geo: gP, r: 0.035, op: 0.3, size: 0.075, v: 1.6, n: n || 30, seg: 80, top: true });   // пътищата се виждат през ядрата
    lv.T = {
      ctxPut: tract(T, g, P.ctxPut, COL.glu, o()), putGpi: tract(T, g, P.putGpi, COL.gaba, o()), putGpe: tract(T, g, P.putGpe, COL.gaba, o()),
      gpeStn: tract(T, g, P.gpeStn, COL.gaba, o()), stnGpi: tract(T, g, P.stnGpi, COL.glu, o()), gpiTh: tract(T, g, P.gpiTh, COL.gaba, o()),
      thCtx: tract(T, g, P.thCtx, COL.glu, o()), hyper: tract(T, g, P.hyper, COL.glu, o()),
      nigPut: tract(T, g, P.nigPut, COL.da, Object.assign(o(), { size: 0.06, v: 1.1 })), nigCau: tract(T, g, P.nigCau, COL.da, Object.assign(o(), { size: 0.06, v: 1.1 }))
    };
    // DBS: електрод отгоре-отпред в десния STN; четири контакта на върха
    const eg = new T.Group(), dir = V3(T, -0.32, 1, 0.42).normalize(), tip = V3(T, -1.2, -0.5, -0.15);
    const shaft = new T.Mesh(new T.CylinderGeometry(0.065, 0.065, 9, 16, 1, true), S1K.mat(T, COL.dbs, { roughness: 0.3, metalness: 0.6 }));
    shaft.position.y = 4.5; eg.add(shaft);
    lv.dbsC = S1K.mat(T, 0x495057, { roughness: 0.25, metalness: 0.9, emissive: lin(T, 0xe9ecef), emissiveIntensity: 0 });
    for (let k = 0; k < 4; k++) { const c = new T.Mesh(new T.CylinderGeometry(0.07, 0.07, 0.15, 16), lv.dbsC); c.position.y = 0.12 + k * 0.2; eg.add(c); }
    lv.halo = new T.Mesh(new T.SphereGeometry(0.42, 20, 14), new T.MeshBasicMaterial({ color: lin(T, 0xe9ecef), transparent: true, opacity: 0, depthWrite: false, blending: T.AdditiveBlending }));
    lv.halo.position.y = 0.35; eg.add(lv.halo);
    eg.position.copy(tip); eg.quaternion.setFromUnitVectors(V3(T, 0, 1, 0), dir); eg.visible = false; g.add(eg); lv.dbs = eg;
    lv.lab = {
      caud5: [V3(T, -1.6, 2.1, 0.0), V3(T, -0.7, 3.0, 1.17)], put5: [V3(T, -3.0, 0.9, 1.0), V3(T, 0.1, 1.0, 2.56)],
      caud: [V3(T, -1.6, 2.1, 0.0), V3(T, -2.4, 3.9, 1.0)], put: [V3(T, -3.0, 0.9, 1.0), V3(T, -4.5, 2.2, 3.6)], gpi: [V3(T, -1.97, 0.5, 0.38), V3(T, -3.8, 0.4, -3.0)],
      gpe: [V3(T, -2.31, 0.49, 0.91), V3(T, -4.4, -1.4, 3.6)], thal: [V3(T, -1.2, 1.0, -1.1), V3(T, -3.0, 2.8, -2.6)], stn: [V3(T, -1.25, -0.55, -0.15), V3(T, -3.2, -2.4, -2.4)],
      sn: [V3(T, -0.7, -1.25, -0.3), V3(T, -2.6, -3.2, 1.6)], dbs: [V3(T, -1.94, 1.8, 0.81), V3(T, -2.4, 2.6, -1.9)]
    };
    return lv;
  }
  const BGE = [null, ["ctxPut", "putGpi", "gpiTh", "thCtx"], ["ctxPut", "putGpi", "gpiTh", "thCtx"], ["putGpe", "gpeStn", "stnGpi", "hyper", "gpiTh"], ["nigPut", "nigCau", "putGpi", "putGpe"]];
  function updBG(ctx, lv, i, dt) {
    const v = ctx.v, p = v.p || {}, t = ctx.t, R = lv.R, kb = cl((v.beta - 1) / 5, 0, 1), fl = 1 + 0.55 * kb * Math.sin(2 * Math.PI * 2.2 * t);
    const I = (m, x) => { if (m) m.material.emissiveIntensity = 0.02 + 0.3 * cl(x, 0, 1.6); };
    I(R.caud, (v.D1 + v.D2) / 9); I(R.put, (v.D1 + v.D2) / 9); I(R.gpe, v.GPe / 80); I(R.gpi, (v.GPi / 90) * (i >= 3 ? fl : 1)); I(R.thal, v.Th / 70);
    I(R.stn, 0.5 * (v.STN / 28) * (i >= 3 ? fl : 1)); I(R.sn, 0.4 * (p.DA || 100) / 120);
    if (R.sn && lv.snCol) { const k = 1 + 1.9 * cl(1 - (p.DA || 100) / 100, 0, 1); R.sn.material.color.copy(lv.snCol).multiplyScalar(k); }
    const on = BGE[i] || [], Tt = lv.T, f = {
      ctxPut: 0.12 * v.M1, putGpi: 0.45 * v.D1, putGpe: 2.2 * v.D2, gpeStn: 0.07 * v.GPe, stnGpi: 0.2 * v.STN, gpiTh: 0.07 * v.GPi, thCtx: 0.09 * v.Th,
      hyper: 0.08 * v.M1, nigPut: 0.045 * (p.DA || 100), nigCau: 0.03 * (p.DA || 100)
    };
    for (const k in Tt) runTract(Tt[k], f[k], dt, on.includes(k));
    const dOn = (p.DBS || 0) > 1; if (lv.dbs.visible !== dOn) ctx.labDirty = true; lv.dbs.visible = dOn;
    if (dOn) { const ph = fr(t * Math.min(8, (p.DBS || 0) / 20)); lv.dbsC.emissiveIntensity = 0.4 + 1.4 * (ph < 0.25 ? 1 : 0); lv.halo.material.opacity = 0.12 + 0.2 * cl(v.dbs, 0, 1) * (ph < 0.25 ? 1 : 0.4); }
    if (lv.stem) setOp(lv.stem, i === 4 ? 0.3 : 0.18);
  }

  // ---------- ниво „клетка на Пуркиние“ (1 единица = 10 µm) ----------
  function buildPurk(ctx, T) {
    const g = new T.Group(), lv = { g }, real = ctx.real, low = ctx.low, r = RNG(31);
    ORG.load("motor_purk", { tint: [1, 1, 1], clearcoat: real && !low ? 0.35 : 0, variation: 0.05, dark: 0.08, deepen: 0, scale: 0.6 }).then(o => {
      if (ctx.dead) { o.userData.dispose(); return; } lv.D = o.userData.dispose; g.add(o);
      o.traverse(m => { if (m.isMesh) { lv.cell = m; glow(T, m, COL.glu); } });
      lv.ready = 1;
    }).catch(e => console.error(e));
    // паралелни влакна: напречно на равнината на дървото (по z), в молекулния слой
    const nPF = low ? 26 : 44, cyl = new T.CylinderGeometry(0.07, 0.07, 1, 6, 1, true);
    lv.pfIm = new T.InstancedMesh(cyl, S1K.mat(T, COL.pf, { transparent: true, opacity: 0.5, roughness: 0.6, depthWrite: false }), nPF);
    lv.pf = []; const m4 = new T.Matrix4(), q = new T.Quaternion().setFromEuler(new T.Euler(Math.PI / 2, 0, 0)), sc = new T.Vector3(1, 56, 1), ps = new T.Vector3();
    for (let k = 0; k < nPF; k++) { const x = -18 + 36 * r(), y = 4 + 24 * r(); lv.pf.push([x, y, r()]); ps.set(x, y, 1); m4.compose(ps, q, sc); lv.pfIm.setMatrixAt(k, m4); }
    lv.pfIm.renderOrder = 2; g.add(lv.pfIm);
    const gP = new T.SphereGeometry(1, low ? 8 : 10, low ? 6 : 8);
    lv.pfP = pool(T, gP, COL.glu, nPF * 3, { emissive: lin(T, COL.glu), emissiveIntensity: 1.6 }); lv.pfP.renderOrder = 7; g.add(lv.pfP);
    // гранулни клетки в гранулния слой и възходящите им аксони към паралелните влакна (Т-разклонение)
    const nG = low ? 30 : 60, gG = new T.SphereGeometry(1, 12, 8), gm = S1K.mat(T, COL.gran, { roughness: 0.55 });
    lv.gr = new T.InstancedMesh(gG, gm, nG); const nA = Math.min(14, nPF), axIm = new T.InstancedMesh(cyl, S1K.mat(T, COL.pf, { transparent: true, opacity: 0.55, depthWrite: false }), nA);
    for (let k = 0; k < nG; k++) {
      let x, y, z;
      if (k < nA) { x = lv.pf[k][0]; z = -6 + 12 * r(); y = -6 - 18 * r(); const top = lv.pf[k][1], len = top - y;
        ps.set(x, y + len / 2, z); m4.compose(ps, new T.Quaternion(), new T.Vector3(0.7, len, 0.7)); axIm.setMatrixAt(k, m4); }
      else { x = -17 + 34 * r(); y = -4 - 22 * r(); z = -8 + 16 * r(); }
      const s = 0.3 + 0.12 * r(); ps.set(x, y, z); m4.compose(ps, new T.Quaternion(), new T.Vector3(s, s, s)); lv.gr.setMatrixAt(k, m4);
    }
    g.add(lv.gr, axIm);
    // катерещо влакно: идва отдолу (от долната олива) и се увива около ствола и клоните на дендритите
    const cfMat = new T.MeshStandardMaterial({ color: lin(T, COL.glu), roughness: 0.45, emissive: lin(T, COL.glu), emissiveIntensity: 0.12 });
    lv.cfMat = cfMat; lv.cfT = [];
    const entry = [[10, -30, 3.5], [8.5, -18, 2.8], [5, -7, 1.8], [1.6, -1.6, 0.9]];
    PK.branches.forEach((B, bi) => {
      const P = entry.concat(B.filter((_, k) => k % 2 === 0).map((p, k) => [p[0] + 0.32 * Math.sin(k * 1.25 + bi), p[1], p[2] + 0.32 * Math.cos(k * 1.25 + bi)]));
      const cv = new T.CatmullRomCurve3(P.map(p => V3(T, p[0], p[1], p[2])), false, "centripetal");
      const m = new T.Mesh(new T.TubeGeometry(cv, low ? 90 : 160, 0.11, 5, false), cfMat); m.renderOrder = 5; g.add(m); lv.cfT.push(m);
    });
    // аксон: прости импулси (ГАМК) надолу към дълбоките ядра
    lv.ax = tract(T, g, PK.axon, COL.gaba, { geo: gP, r: 0.12, op: 0.0, size: 0.5, v: 26, n: 30, seg: 140 });
    const b2 = PK.branches[3], pb = b2[Math.floor(b2.length * 0.45)], f0 = lv.pf[1];
    lv.lab = { purk: [V3(T, -0.8, 0.4, 1.0), V3(T, -15, 1, 8)], pf: [V3(T, f0[0], f0[1], 22), V3(T, f0[0] + 4, f0[1] + 8, 28)], cf: [V3(T, pb[0], pb[1], pb[2]), V3(T, 18, pb[1] - 4, 8)],
      axon: [V3(T, PK.axon[20][0], PK.axon[20][1], PK.axon[20][2]), V3(T, -12, PK.axon[20][1] - 3, 6)], gran: [V3(T, 9, -15, 2), V3(T, 18, -21, 8)] };
    return lv;
  }
  function updPurk(ctx, lv, i, dt) {
    const v = ctx.v, t = ctx.t;
    lv.csE = (lv.csE || 0) + v.CF * dt * 0.8; let b = 0; if (lv.csE >= 1) { lv.csE -= 1; lv.flash = 1; b = 3; }
    lv.flash = (lv.flash || 0) * Math.exp(-dt / 0.28);
    lv.cfMat.emissiveIntensity = 0.12 + 3.0 * lv.flash;
    if (lv.cell) lv.cell.material.emissiveIntensity = 0.02 + 0.35 * lv.flash;
    runTract(lv.ax, 0.1 * v.PC, dt, true, b);
    // импулси по паралелните влакна: броят на активните влакна ∝ простите импулси (контекст → PC)
    const n = lv.pf.length, act = Math.round(n * cl((v.PC - 35) / 60, 0.15, 1)), im = lv.pfP; im.begin();
    for (let k = 0; k < act; k++) { const f = lv.pf[k]; for (let j = 0; j < 3; j++) { const u = fr(f[2] + j / 3 + t * 0.35); im.add(f[0], f[1], 1 - 28 + 56 * u, 0.32 * cl(Math.min(u, 1 - u) * 12, 0.2, 1)); } }
    im.end();
  }

  // ---------- ниво „ръка“ ----------
  function buildArm(ctx, T) {
    const g = new T.Group(), lv = { g }, real = ctx.real, low = ctx.low;
    lv.piv = new T.Group(); lv.gpiv = new T.Group(); g.add(lv.piv, lv.gpiv);
    ORG.load("motor_arm", { tint: [1, 1, 1], clearcoat: real && !low ? 0.2 : 0, variation: 0.05, dark: 0.06, deepen: 0, scale: 0.35, roughness: 0.55 }).then(o => {
      if (ctx.dead) { o.userData.dispose(); return; } lv.D = o.userData.dispose; g.add(o);
      const M = {}; o.traverse(m => { if (m.isMesh) M[m.name] = m; });
      if (M.fore) { lv.piv.add(M.fore);
        lv.ghost = new T.Mesh(M.fore.geometry, new T.MeshStandardMaterial({ color: lin(T, COL.tgt), transparent: true, opacity: 0.2, depthWrite: false, roughness: 0.5, emissive: lin(T, COL.tgt), emissiveIntensity: 0.25 }));
        lv.ghost.renderOrder = 4; lv.gpiv.add(lv.ghost); }
      lv.ready = 1;
    }).catch(e => console.error(e));
    // цел: кълбо и пръстен на мястото на пръстите при целевия ъгъл; дъга на движението
    lv.tg = new T.Group();
    lv.tg.add(new T.Mesh(new T.SphereGeometry(1.4, 24, 16), new T.MeshBasicMaterial({ color: lin(T, COL.tgt), transparent: true, opacity: 0.28, depthWrite: false })));
    const ring = new T.Mesh(new T.TorusGeometry(2.3, 0.12, 8, 48), new T.MeshBasicMaterial({ color: lin(T, COL.tgt), transparent: true, opacity: 0.75 })); ring.rotation.y = Math.PI / 2; lv.tg.add(ring);
    g.add(lv.tg);
    const arc = []; for (let a = 20; a <= 140; a += 5) arc.push(tipAt(T, a));
    lv.arc = new T.Mesh(new T.TubeGeometry(new T.CatmullRomCurve3(arc), 90, 0.08, 6, false), new T.MeshBasicMaterial({ color: lin(T, COL.tgt), transparent: true, opacity: 0.22, depthWrite: false }));
    g.add(lv.arc);
    // следа на пръстите: последните ≈1,6 s
    lv.NT = 72; lv.trP = new Float32Array(lv.NT * 3); lv.trK = 0; lv.trT = 0;
    lv.trail = pool(T, new T.SphereGeometry(1, 10, 8), COL.trace, lv.NT, { emissive: lin(T, COL.trace), emissiveIntensity: 0.9 }); g.add(lv.trail);
    lv.lab = { hum: [V3(T, 0.5, 18, 0), V3(T, 8, 26, -8)] };
    return lv;
  }
  function tipAt(T, th, o) {          // върхът на пръстите при ъгъл th (въртене около оста на лакътя x)
    const a = -(th - TH0) * DEG, c = Math.cos(a), s = Math.sin(a), y = TIP[1] * c - TIP[2] * s, z = TIP[1] * s + TIP[2] * c;
    return o ? o.set(TIP[0], y, z) : V3(T, TIP[0], y, z);
  }
  function updArm(ctx, lv, i, dt) {
    const S = ctx.state, T = ctx.T, th = cl(+S.th || 40, 0, 150), ref = cl(+S.ref || th, 0, 150), to = +S.to || 110;
    lv.piv.rotation.x = -(th - TH0) * DEG; lv.gpiv.rotation.x = -(ref - TH0) * DEG;
    if (lv.ghost) lv.ghost.visible = Math.abs(ref - th) > 1.2 || (S.moving || 0) > 0;
    tipAt(T, to, lv.tg.position); lv.tg.children[0].material.opacity = 0.2 + 0.15 * Math.sin(ctx.t * 4);
    lv.trT += dt; const p = lv.tmp || (lv.tmp = V3(T, 0, 0, 0)); tipAt(T, th, p);
    if (!lv.trK) for (let k = 0; k < lv.NT; k++) { lv.trP[k * 3] = p.x; lv.trP[k * 3 + 1] = p.y; lv.trP[k * 3 + 2] = p.z; }
    while (lv.trT > 1 / 60) { lv.trT -= 1 / 60; lv.trP.copyWithin(0, 3); lv.trP.set([p.x, p.y, p.z], (lv.NT - 1) * 3); } lv.trK = 1;
    const im = lv.trail; im.begin(); for (let k = 0; k < lv.NT; k++) im.add(lv.trP[k * 3], lv.trP[k * 3 + 1], lv.trP[k * 3 + 2], 0.35 + 0.75 * (k / lv.NT)); im.end();
    const A = lv.LA || (lv.LA = [V3(T, 0, 0, 0), V3(T, 0, 0, 0), V3(T, 0, 0, 0), V3(T, 0, 0, 0)]);
    tipAt(T, th, A[0]).multiplyScalar(0.42); A[1].copy(A[0]).add(V3o(T, 0, 5, -10)); tipAt(T, to, A[2]); A[3].copy(A[2]).add(V3o(T, 0, 6, 9)); lv.labT = A;
  }

  // ---------- сцена ----------
  function build(ctx, H) {
    const { G, T } = ctx; H.ctx = ctx; ctx.low = LOW(); ctx.real = REAL(); ctx.get = H.get; ctx.wrap = G.cv.parentElement; ctx.si = -1; ctx.t = 0; ctx.v = {}; ctx.labels = []; ctx.T = T; ctx.G = G;
    S1K.env(G, { dim: 0.7, exposure: 0.95 });
    if (!ORG.meta.motor_brain) {
      const za = { a: "Z-Anatomy (BodyParts3D)", u: "https://sketchfab.com/3d-models/neurology-3bfe9ac6efd84555a311f8ea50dd174d", lic: "CC BY-SA 4.0", lu: "https://creativecommons.org/licenses/by-sa/4.0/" };
      ORG.meta.motor_brain = Object.assign({ f: "org_motor_brain", n: "Neurology" }, za);
      ORG.meta.motor_arm = Object.assign({ f: "org_motor_arm", n: "Z-Anatomy" }, za);
      ORG.meta.motor_purk = { f: "org_motor_purk", n: "Purkinje Cel V01", a: "Forest man", u: "https://sketchfab.com/3d-models/purkinje-cel-v01-22f7bcac37bd49929a319c3990fe9853", lic: "CC BY 4.0" };
    }
    ctx.lead = S1K.leaders(T, 8); G.scene.add(ctx.lead.obj);
    ctx.LV = { brain: buildBrain(ctx, T), bg: buildBG(ctx, T), purk: buildPurk(ctx, T), arm: buildArm(ctx, T) };
    for (const k in ctx.LV) { ctx.LV[k].g.visible = false; G.scene.add(ctx.LV[k].g); }
  }
  const BL = [["m1", "caps", "pyr", "dec"], ["caud", "put", "gpi", "thal", "stn", "sn"], ["put", "gpi", "thal"], ["put", "gpe", "stn", "gpi"], ["sn", "put5", "caud5"],
    ["cblL", "pons", "olive", "dent", "thal"]];
  const LTX = { put5: "put", caud5: "caud", cblL: "cbl", gpi: "GPi", gpe: "GPe", stn: "STN" };
  function setLabels(ctx, i) {
    const k = LEVELS[i], lv = ctx.LV[k], T = ctx.T; ctx.labels.length = 0; ctx.labDirty = false; let list = [];
    const name = n => { const x = LTX[n] || n; return TX[x] ? tr(TX[x]) : x; };
    if (k === "brain" || k === "bg") {
      list = BL[i].map(n => [name(n), lv.lab[n][0], lv.lab[n][1]]);
      if (k === "bg" && lv.dbs && lv.dbs.visible && i >= 3) list.push([tr(TX.dbs), lv.lab.dbs[0], lv.lab.dbs[1]]);
    } else if (k === "purk") list = ["purk", "pf", "cf", "axon", "gran"].map(n => [tr(TX[n]), lv.lab[n][0], lv.lab[n][1]]);
    else if (lv.labT) {
      const a = lv.labT; list = [[tr(TX.hum), lv.lab.hum[0], lv.lab.hum[1]], [tr(TX.fore), a[0], a[1]], [tr(TX.target), a[2], a[3]]];
    }
    ctx.lead.set(list).forEach(x => ctx.labels.push(x));
  }
  function select(ctx, i) {
    ctx.si = i; for (const k in ctx.LV) ctx.LV[k].g.visible = k === LEVELS[i];
    setLabels(ctx, i);
    ORG.credit(ctx.wrap, LEVELS[i] === "purk" ? ["motor_purk"] : LEVELS[i] === "arm" ? ["motor_arm"] : ["motor_brain"]);
    refreshLegend(ctx, i);
  }
  function refreshLegend(ctx, i) {
    const dbs = ((ctx.v.p || {}).DBS || 0) > 1; ctx.legDbs = dbs;
    const card = ctx.wrap.closest(".stage-card"), lg = card && card.querySelector(".legend");
    if (lg) lg.innerHTML = legend(i, dbs).map(r => '<span><i class="' + (r[2] || "dot") + '" style="background:' + r[0] + '"></i>' + r[1] + "</span>").join("");
  }
  const SM = ["M1", "Th", "GPi", "GPe", "STN", "D1", "D2", "PC", "CF", "DN", "beta", "dbs", "V", "C"];
  function update(ctx, i, dt) {
    const S = (ctx.state = ctx.get() || MOCK()), v = ctx.v, e = ctx.si < 0 ? 1 : 1 - Math.exp(-dt * 6);
    for (const k of SM) { const x = +S[k]; if (!Number.isFinite(x)) continue; v[k] = v[k] == null ? x : v[k] + (x - v[k]) * e; }
    v.p = S.p || {}; ctx.t += dt;
    if (ctx.si !== i) select(ctx, i);
    if ((((v.p.DBS || 0) > 1) !== !!ctx.legDbs)) { refreshLegend(ctx, i); ctx.labDirty = true; }
    const k = LEVELS[i], lv = ctx.LV[k];
    if (k === "brain") updBrain(ctx, lv, i, dt);
    else if (k === "bg") updBG(ctx, lv, i, dt);
    else if (k === "purk") updPurk(ctx, lv, i, dt);
    else { updArm(ctx, lv, i, dt); ctx.labDirty = true; }
    if (lv.ready && !lv.labOk) { lv.labOk = 1; ctx.labDirty = true; }
    if (ctx.labDirty) setLabels(ctx, i);
  }
  function stats(ctx, i) {
    const s = ctx.state; if (!s) return []; const p = s.p || {}, hz = tr(TX.hz);
    if (i === 0) return [[tr(TX.sM1), fx(s.M1) + " · " + fx(s.Th) + hz], [tr(TX.sV), fx(100 * (s.V || 1)) + " %"]];
    if (i === 1) return [[tr(TX.sGPi), fx(s.GPiR) + " / " + fx(s.GPiM) + hz], [tr(TX.sTh), fx(s.Th) + hz]];
    if (i === 2) return [[tr(TX.sDir), fx(s.D1, 1) + " · " + fx(s.GPi) + " · " + fx(s.Th) + hz], [tr(TX.sC), fx(100 * (s.C || 0)) + " %"]];
    if (i === 3) return [[tr(TX.sInd), fx(s.GPe) + " · " + fx(s.STN) + " · " + fx(s.GPi) + hz], [tr(TX.sBeta), "× " + fx(s.beta, 1)]];
    if (i === 4) return [[tr(TX.sDA), fx(p.DA) + " %"], [tr(TX.sD12), fx(s.D1, 1) + " · " + fx(s.D2, 1) + hz]];
    if (i === 5) return [[tr(TX.sDN), fx(s.DN) + hz], [tr(TX.sCF), fx(s.CF, 1) + hz]];
    if (i === 6) return [[tr(TX.sPC), fx(s.PC) + hz], [tr(TX.sCS), fx(s.CF, 1) + hz]];
    return [[tr(TX.sTh2), fx(s.th) + "° (" + fx(s.to) + "°)"], [tr(TX.sAcc), fx(s.PV) + "°/s · " + fx(s.OS) + "° · " + fx(s.TR, 1) + "°"]];
  }
  function dispose(ctx) {
    if (!ctx || ctx.dead) return; ctx.dead = true;
    try {
      for (const k in ctx.LV || {}) { const lv = ctx.LV[k]; if (lv.D) lv.D(); }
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
        id: wrap.id, title: tr(L("От намерение до движение", "From intention to movement")),
        intro: tr(L("Осем етапа: двигателната кора, базалните ганглии с прекия и непрекия път, допаминът, малкият мозък, клетката на Пуркиние и самото посягане. Всичко следва модела.",
          "Eight stages: the motor cortex, the basal ganglia with the direct and indirect pathways, dopamine, the cerebellum, the Purkinje cell and the reach itself. Everything follows the model.")),
        h: parseInt(wrap.style.height, 10) || 460, dur: 9,
        cam: { target: first.slice(0, 3), r: first[3], th: first[4], phi: first[5], fov: 38, min: 3, max: 200 },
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
