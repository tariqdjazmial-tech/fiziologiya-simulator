/* ===== elecsyn: Електричен синапс (gap junction) — хибридно надграждане (модел, пресети, урок, тест, речник, експерименти, EN) =====
   Спецификация: design/topics/elecsyn/spec.json. Модел: design/topics/elecsyn/model-ref.js (буквално).
   Старият изглед viewElecSyn (вградено 3D на коннексоните, плъзгачи g/amp, „Ацидоза“) и STAGES.elecsyn (STG_ES, id stgES) остават.
   Тук: window.__M.elecsyn (за spec-test и за числата в картата „Пресети“, урока и теста), карта „Пресети“ върху стария изглед
   (вика window.__esApply с ключовете cell, kind, g, acid), урок, тест, речник, EN.
   Вграденият модел на сцената е калмаров Hodgkin–Huxley (τm ≈ 1,5 ms) и не показва нискочестотния филтър;
   точните числа идват от window.__M.elecsyn (Wang–Buzsáki, τm ≈ 15 ms).
   Единици: mV, ms, mS/cm², µA/cm², µF/cm². */
(function () {
"use strict";
const ID = "elecsyn";
// ====================== МОДЕЛ (без DOM; model-ref.js буквално) ======================
  var GNA = 35, GK = 9, GL = 0.1, ENA = 55, EK = -90, EL = -65, CM = 1, PHI = 5;
  var PO_ACID = 0.08;            /* дял отворени канали при ацидоза / ↑Ca²⁺ (учебна стойност от стария изглед) */
  var T0 = 2, DCLEN = 60, DCMAX = 0.1, TRN = 6, TRPER = 20, PW = 1, HMAX = 0.01;
  function vtrap(x, y) { return Math.abs(x / y) < 1e-6 ? y * (1 - x / y / 2) : x / (Math.exp(x / y) - 1); }
  function rates(V) {
    return {
      am: 0.1 * vtrap(-(V + 35), 10), bm: 4 * Math.exp(-(V + 60) / 18),
      ah: PHI * 0.07 * Math.exp(-(V + 58) / 20), bh: PHI / (1 + Math.exp(-(V + 28) / 10)),
      an: PHI * 0.01 * vtrap(-(V + 34), 10), bn: PHI * 0.125 * Math.exp(-(V + 44) / 80)
    };
  }
  function Iss(V) { var r = rates(V), m = r.am / (r.am + r.bm), h = r.ah / (r.ah + r.bh), n = r.an / (r.an + r.bn);
    return GNA * m * m * m * h * (V - ENA) + GK * n * n * n * n * (V - EK) + GL * (V - EL); }
  var VREST = (function () { var lo = -80, hi = -55; for (var i = 0; i < 60; i++) { var mid = (lo + hi) / 2; if (Iss(mid) > 0) hi = mid; else lo = mid; } return (lo + hi) / 2; })();
  var GM = (Iss(VREST + 0.5) - Iss(VREST - 0.5));   /* входна (наклонова) проводимост в покой, mS/cm² */
  function gate(x, a, b, dt) { var inf = a / (a + b), tau = 1 / (a + b); return inf + (x - inf) * Math.exp(-dt / tau); }
  function rest() { var r = rates(VREST); return { h: r.ah / (r.ah + r.bh), n: r.an / (r.an + r.bn) }; }
  function Po(p) { return p.acid ? PO_ACID : 1; }
  function gEff(p) { return Math.max(0, +p.g || 0) * Po(p); }
  function Istim(p, t) {
    var a = +p.amp || 0, k = p.kind || "ap";
    if (k === "dc") return (t >= T0 && t < T0 + DCLEN) ? Math.min(a, DCMAX) : 0;
    var n = k === "tr" ? TRN : 1;
    for (var i = 0; i < n; i++) { var s = T0 + i * TRPER; if (t >= s && t < s + PW) return a; }
    return 0;
  }
  function hh(V, h, n, I) { var r = rates(V), m = r.am / (r.am + r.bm);   /* m = m∞(V), както при Wang–Buzsáki */
    return (I - GNA * m * m * m * h * (V - ENA) - GK * n * n * n * n * (V - EK) - GL * (V - EL)) / CM; }
  function params0() { return { g: 0.3, amp: 15, cell: 1, kind: "ap", acid: 0 }; }
  function init(p) {
    var q = rest();
    return { t: 0, V1: VREST, h1: q.h, n1: q.n, V2: VREST, h2: q.h, n2: q.n,
      Ic: 0, pk1: VREST, pk2: VREST, dc1: 0, dc2: 0, n1AP: 0, n2AP: 0, tc1: -1, tc2: -1 };
  }
  function sub(s, p, dt) {
    var g = gEff(p), I = Istim(p, s.t), c2 = +p.cell === 2;
    var Ic = g * (s.V1 - s.V2);                       /* ток от клетка 1 към клетка 2, µA/cm² */
    var r1 = rates(s.V1), r2 = rates(s.V2), p1 = s.V1, p2 = s.V2;
    var dV1 = hh(s.V1, s.h1, s.n1, (c2 ? 0 : I) - Ic), dV2 = hh(s.V2, s.h2, s.n2, (c2 ? I : 0) + Ic);
    s.h1 = gate(s.h1, r1.ah, r1.bh, dt); s.n1 = gate(s.n1, r1.an, r1.bn, dt);
    s.h2 = gate(s.h2, r2.ah, r2.bh, dt); s.n2 = gate(s.n2, r2.an, r2.bn, dt);
    s.V1 += dt * dV1; s.V2 += dt * dV2; s.Ic = Ic; s.t += dt;
    if (s.V1 > s.pk1) s.pk1 = s.V1; if (s.V2 > s.pk2) s.pk2 = s.V2;
    if (p1 < 0 && s.V1 >= 0) { s.n1AP++; if (s.tc1 < 0) s.tc1 = s.t; }
    if (p2 < 0 && s.V2 >= 0) { s.n2AP++; if (s.tc2 < 0) s.tc2 = s.t; }
    if (p.kind === "dc" && s.t >= T0 && s.t < T0 + DCLEN) { s.dc1 = s.V1 - VREST; s.dc2 = s.V2 - VREST; }
    return s;
  }
  function step(s, p, dt) {
    var n = Math.max(1, Math.ceil(dt / HMAX - 1e-9)), h = dt / n;
    for (var i = 0; i < n; i++) sub(s, p, h);
    return s;
  }
  function derived(s, p) {
    var g = gEff(p), gm = GM, c2 = +p.cell === 2, dc = p.kind === "dc";
    var a = dc ? (c2 ? s.dc2 : s.dc1) : (c2 ? s.pk2 : s.pk1) - VREST;   /* стимулираната клетка */
    var b = dc ? (c2 ? s.dc1 : s.dc2) : (c2 ? s.pk1 : s.pk2) - VREST;   /* следващата клетка */
    var nA = c2 ? s.n2AP : s.n1AP, nB = c2 ? s.n1AP : s.n2AP;
    var ta = c2 ? s.tc2 : s.tc1, tb = c2 ? s.tc1 : s.tc2;
    return {
      Vm1: s.V1, Vm2: s.V2, Po: Po(p), gEff: g, gm: gm, tau: CM / (g + gm), Vrest: VREST,
      k: g / (g + gm),                       /* теоретичен коефициент за постоянен ток */
      kObs: a > 0.05 ? b / a : 0,            /* измерен: ΔV на следващата / ΔV на стимулираната */
      dVpre: a, dVpost: b, nPre: nA, nPost: nB,
      follow: nA > 0 ? nB / nA : 0,
      delay: (ta >= 0 && tb >= 0) ? Math.abs(tb - ta) : 0   /* ms между пресичанията на 0 mV */
    };
  }
  var M = { params0: params0, init: init, step: step, derived: derived };
(window.__M = window.__M || {})[ID] = M;
if (typeof document === "undefined" || typeof zRegister !== "function") return;   // Node: само моделът

// ====================== БРАУЗЪР ======================
const T_=x=>(window.T?window.T(x):x),EN=(window.__EN=window.__EN||{}),L=(bg,en)=>{if(en)EN[bg]=en;return bg};
const S=((window.__S=window.__S||{})[ID]={p:M.params0(),s:null,pre:"norm"});
const OLDV=(typeof VIEWS!=="undefined"&&VIEWS[ID])||(typeof viewElecSyn==="function"?viewElecSyn:null);
/*GEN:BEGIN*/
const tests=[
 {q:L("От колко коннексина е изграден един цял канал между две клетки?","How many connexins make up one complete channel between two cells?"),
  opts:["4","6","12","24"],a:2,lvl:"R",stg:2,
  why:[L("Четири субединици имат волтаж-зависимите K⁺ канали, а не каналите на gap junction.","Four subunits form voltage-gated K⁺ channels, not gap junction channels."),
   L("Шест коннексина правят само един коннексон, тоест половин канал в едната мембрана.","Six connexins make only one connexon, that is half a channel in one membrane."),
   L("Каналът е от два коннексона по шест коннексина, по един от всяка клетка.","The channel is two connexons of six connexins each, one from each cell."),
   L("Двадесет и четири биха били два цели канала, не един.","Twenty-four would be two complete channels, not one.")],
  expl:L("Всяка клетка дава по един коннексон (хемиканал) от 6 коннексина; двата се скачват в цепката (Kandel гл. 11).","Each cell supplies one connexon (hemichannel) of 6 connexins; the two dock in the gap (Kandel ch. 11).")},
 {q:L("Колко е разстоянието между двете мембрани при електричния синапс?","How far apart are the two membranes at an electrical synapse?"),
  opts:["2–4 nm","20–40 nm",L("около 100 nm","about 100 nm"),L("около 1 µm","about 1 µm")],a:0,lvl:"R",stg:1,
  why:[L("Мембраните са почти допрени, за да могат двата коннексона да се скачат.","The membranes almost touch so that the two connexons can dock."),
   L("Толкова е широка цепката на химичния синапс, през която дифундира медиаторът.","That is the width of the chemical synaptic cleft, across which the transmitter diffuses."),
   L("Сто нанометра са много повече от дължината на извънклетъчните бримки на коннексона.","A hundred nanometres is far more than the length of the connexon's extracellular loops."),
   L("Един микрометър е размер на органел, а не на синаптична цепка.","One micrometre is the size of an organelle, not of a synaptic gap.")],
  expl:L("Тясната цепка е условието двата хемиканала да образуват обща пора (Kandel гл. 11; Guyton & Hall гл. 46).","The narrow gap is what lets the two hemichannels form a shared pore (Kandel ch. 11; Guyton & Hall ch. 46).")},
 {q:L("Кое от изброените НЕ преминава през канала на gap junction?","Which of the following does NOT pass through a gap junction channel?"),
  opts:[L("йони K⁺ и Na⁺","K⁺ and Na⁺ ions"),L("цикличен AMP (cAMP)","cyclic AMP (cAMP)"),L("инозитолтрифосфат (IP₃)","inositol trisphosphate (IP₃)"),L("белтък 50 kDa","a 50 kDa protein")],a:3,lvl:"R",stg:5,
  why:[L("K⁺ е основният носител на тока между двете цитоплазми.","K⁺ is the main carrier of current between the two cytoplasms."),
   L("cAMP е около 0,3 kDa и минава свободно, така сигналът се споделя.","cAMP is about 0.3 kDa and passes freely, so the signal is shared."),
   L("IP₃ е около 0,4 kDa и също минава, затова Ca²⁺ вълните се разпространяват между клетките.","IP₃ is about 0.4 kDa and also passes, which is why Ca²⁺ waves spread between cells."),
   L("Пората е около 1,5 nm и пропуска молекули само до около 1 kDa.","The pore is about 1.5 nm and admits molecules only up to about 1 kDa.")],
  expl:L("Каналът свързва клетките електрически и метаболитно, но белтъците и нуклеиновите киселини остават в клетката си (Boron гл. 6).","The channel couples cells electrically and metabolically, but proteins and nucleic acids stay in their own cell (Boron ch. 6).")},
 {q:L("При слаба връзка (g = 0,02 mS/cm²) дълъг подпрагов ток в клетка 1 дава в клетка 2 22 % от промяната, а АП дава само 1,2 %. Защо?","With weak coupling (g = 0.02 mS/cm²) a long subthreshold current in cell 1 gives 22 % of the change in cell 2, but an AP gives only 1.2 %. Why?"),
  opts:[L("Каналите се затварят по време на АП","The channels close during an AP"),L("Клетка 2 не се зарежда за 1 ms","Cell 2 cannot charge within 1 ms"),L("АП обръща посоката на тока през връзката","The AP reverses the current through the junction"),L("Na⁺ каналите на клетка 2 са инактивирани","The Na⁺ channels of cell 2 are inactivated")],a:1,lvl:"U",stg:3,
  why:[L("Каналите на gap junction остават отворени при АП; затварят ги Ca²⁺ и H⁺, не краткият импулс.","Gap junction channels stay open during an AP; they are closed by Ca²⁺ and H⁺, not by a brief impulse."),
   L("Мембраната на клетка 2 е RC верига с времева константа около 11 ms, затова краткият АП почти не я зарежда.","The membrane of cell 2 is an RC circuit with a time constant of about 11 ms, so a brief AP barely charges it."),
   L("Токът тече от клетка 1 към клетка 2 през целия АП, защото V₁ е по-висок от V₂.","Current flows from cell 1 to cell 2 throughout the AP because V₁ is higher than V₂."),
   L("Клетка 2 е в покой и нейните Na⁺ канали са готови; просто деполяризацията е твърде малка.","Cell 2 is at rest and its Na⁺ channels are ready; the depolarisation is simply too small.")],
  expl:L("Връзката е нискочестотен филтър: τ = Cm/(g_c + g_m). Малкият отговор на АП се нарича спайклет (в модела 1,3 mV).","The junction is a low-pass filter: τ = Cm/(g_c + g_m). The small response to an AP is called a spikelet (1.3 mV in the model).")},
 {q:L("Защо електричният синапс няма синаптичното забавяне от около 0,5 ms на химичния?","Why does an electrical synapse lack the roughly 0.5 ms synaptic delay of a chemical one?"),
  opts:[L("Няма освобождаване и дифузия на медиатор","No transmitter has to be released and diffuse"),L("Цепката е по-тясна и медиаторът стига по-бързо","The gap is narrower and transmitter arrives sooner"),L("Везикулите са предварително слети","The vesicles are already fused"),L("Рецепторите са по-чувствителни","The receptors are more sensitive")],a:0,lvl:"U",stg:3,
  why:[L("Токът минава направо през порите; закъснява само зареждането на клетка 2 до прага.","Current passes straight through the pores; only charging cell 2 to threshold takes time."),
   L("В електричния синапс изобщо няма медиатор, който да пресича цепката.","An electrical synapse has no transmitter at all crossing the gap."),
   L("Няма везикули; предаването не минава през екзоцитоза.","There are no vesicles; transmission does not involve exocytosis."),
   L("Няма постсинаптични рецептори; каналът свързва двете цитоплазми.","There are no postsynaptic receptors; the channel joins the two cytoplasms.")],
  expl:L("При силна връзка (g = 1) в модела АП в клетка 2 закъснява с около 0,01 ms; при g = 0,2 с 1,5 ms, защото клетката се зарежда по-бавно (Guyton & Hall гл. 46).","With strong coupling (g = 1) the AP in cell 2 lags by about 0.01 ms in the model; at g = 0.2 by 1.5 ms, because the cell charges more slowly (Guyton & Hall ch. 46).")},
 {q:L("Стимулираш клетка 2 вместо клетка 1 при същата връзка. Какво става?","You stimulate cell 2 instead of cell 1 with the same junction. What happens?"),
  opts:[L("Нищо: синапсът провежда само от 1 към 2","Nothing: the synapse conducts only from 1 to 2"),L("Клетка 1 се хиперполяризира","Cell 1 hyperpolarises"),L("Клетка 1 отговаря също толкова силно","Cell 1 responds just as strongly"),L("Сигналът минава, но със забавяне 0,5 ms","The signal passes, but with a 0.5 ms delay")],a:2,lvl:"U",stg:4,
  why:[L("Еднопосочен е химичният синапс, защото само едната страна има везикули.","It is the chemical synapse that is one-way, because only one side has vesicles."),
   L("Токът внася положителен заряд в клетка 1 и я деполяризира; знакът не се обръща.","The current brings positive charge into cell 1 and depolarises it; the sign is not inverted."),
   L("Каналът е симетричен и токът тече към по-малко деполяризираната клетка.","The channel is symmetrical and current flows towards the less depolarised cell."),
   L("Забавянето от 0,5 ms е за освобождаване на медиатор, какъвто тук няма.","The 0.5 ms delay is for transmitter release, which does not exist here.")],
  expl:L("В модела двете посоки дават еднакви k и delay. Някои връзки са ректифициращи, но повечето са двупосочни (Guyton & Hall гл. 46).","In the model both directions give the same k and delay. Some junctions rectify, but most are bidirectional (Guyton & Hall ch. 46).")},
 {q:L("Каква е ползата от това, че високият вътреклетъчен Ca²⁺ и ниското pH затварят коннексоните?","What is the benefit of high intracellular Ca²⁺ and low pH closing the connexons?"),
  opts:[L("Ускоряват провеждането между клетките","They speed conduction between cells"),L("Усилват сигнала към съседите","They amplify the signal to neighbours"),L("Запазват ATP на увредената клетка","They save the damaged cell's ATP"),L("Здравите съседи не губят йони","Healthy neighbours do not lose ions")],a:3,lvl:"U",stg:6,
  why:[L("Затварянето намалява g_c и забавя или спира провеждането.","Closure lowers g_c and slows or stops conduction."),
   L("Gap junction не усилва; при затворени канали сигналът отслабва.","A gap junction does not amplify; with closed channels the signal weakens."),
   L("ATP на умиращата клетка не се спасява; защитават се съседните клетки.","The dying cell's ATP is not rescued; it is the neighbours that are protected."),
   L("Умиращата клетка е пробита и деполяризирана; през отворени канали би повлякла и съседите.","A dying cell is leaky and depolarised; through open channels it would drag its neighbours down.")],
  expl:L("В модела Po пада на 0,08: при g = 1 остава 0,08 mS/cm² и АП вече не се предава (спайклет 5 mV). Това е „лечебното разкачване“ (Boron гл. 6).","In the model Po falls to 0.08: at g = 1 only 0.08 mS/cm² remains and the AP is no longer transmitted (5 mV spikelet). This is 'healing-over' (Boron ch. 6).")},
 {q:L("Мъж на 58 г. с остър инфаркт: в исхемичната зона pH е 6,4, а Ca²⁺ в миоцитите е повишен. Провеждането там се забавя и се появява камерна тахикардия. Кой е механизмът?","A 58-year-old man with acute infarction: in the ischaemic zone pH is 6.4 and myocyte Ca²⁺ is raised. Conduction there slows and ventricular tachycardia appears. What is the mechanism?"),
  opts:[L("Коннексоните се затварят от H⁺ и Ca²⁺","Connexons are closed by H⁺ and Ca²⁺"),L("Коннексините се разграждат за секунди","Connexins are degraded within seconds"),L("Натрупаният ATP блокира пората на канала","Accumulated ATP blocks the pore"),L("Интеркаларните дискове се разкъсват","The intercalated discs tear apart")],a:0,lvl:"A",stg:6,
  why:[L("H⁺ и Ca²⁺ затварят коннексоните; бавното и неравномерно провеждане дава условия за re-entry.","H⁺ and Ca²⁺ close the connexons; slow, uneven conduction sets up re-entry."),
   L("Полуживотът на Cx43 е часове; за секунди се променя отвореността, не броят на каналите.","The half-life of Cx43 is hours; within seconds it is channel opening that changes, not channel number."),
   L("При исхемия ATP спада, а не се натрупва.","In ischaemia ATP falls rather than accumulates."),
   L("Механично разкъсване няма; дисковете са цели, но каналите им са затворени.","There is no mechanical tearing; the discs are intact but their channels are closed.")],
  expl:L("В модела при ацидоза от АП в съседната клетка стигат само 5 mV. Разкачването пази здравия миокард, но е субстрат за аритмии (Guyton гл. 9; Boron гл. 6).","In the model, under acidosis only 5 mV of an AP reaches the neighbouring cell. Uncoupling protects healthy myocardium but is a substrate for arrhythmias (Guyton ch. 9; Boron ch. 6).")},
 {q:L("Новородено не преминава слуховия скрининг; открива се хомозиготна мутация 35delG в GJB2 (Cx26). Космените клетки и нервът са морфологично нормални. Защо детето не чува?","A newborn fails hearing screening; a homozygous 35delG mutation in GJB2 (Cx26) is found. Hair cells and nerve look normal. Why can the child not hear?"),
  opts:[L("Слуховият нерв няма електрични синапси","The auditory nerve has no electrical synapses"),L("Космените клетки не образуват везикули","Hair cells do not form vesicles"),L("Ендолимфата остава без Na⁺","Endolymph is left without Na⁺"),L("Поддържащите клетки не рециклират K⁺","Supporting cells do not recycle K⁺")],a:3,lvl:"A",stg:5,
  why:[L("Космените клетки предават на нерва с химичен (глутаматен) синапс, който тук е запазен.","Hair cells signal to the nerve through a chemical (glutamate) synapse, which is intact here."),
   L("Везикулите не зависят от Cx26; дефектът е в клетките около космените.","Vesicles do not depend on Cx26; the defect is in the cells around the hair cells."),
   L("Ендолимфата нормално е бедна на Na⁺ и богата на K⁺; проблемът е в K⁺.","Endolymph is normally low in Na⁺ and rich in K⁺; the problem concerns K⁺."),
   L("Cx26 свързва поддържащите клетки и фиброцитите; без него K⁺ не се рециклира и ендокохлеарният потенциал спада.","Cx26 couples supporting cells and fibrocytes; without it K⁺ is not recycled and the endocochlear potential falls.")],
  expl:L("GJB2 е най-честата причина за вродена несиндромна глухота. В симулацията това е g = 0: k = 0, клетките са напълно разделени.","GJB2 is the commonest cause of congenital non-syndromic deafness. In the simulation this is g = 0: k = 0, the cells are fully separated.")},
 {q:L("Мъж на 22 г. със слабост в стъпалата и забавена нервна проводимост има мутация в GJB1 (Cx32) на Х хромозомата. Къде липсва работещият канал?","A 22-year-old man with foot weakness and slowed nerve conduction has a mutation in GJB1 (Cx32) on the X chromosome. Where is the working channel missing?"),
  opts:[L("Между аксона и мускулното влакно","Between the axon and the muscle fibre"),L("Между слоевете миелин на Швановата клетка","Between the myelin layers of the Schwann cell"),L("Между съседни аксони в нерва","Between neighbouring axons in the nerve"),L("В прищъпванията на Ранвие, вместо Na⁺ канали","At the nodes of Ranvier, instead of Na⁺ channels")],a:1,lvl:"A",stg:1,
  why:[L("Нервно-мускулният синапс е химичен и ползва ацетилхолин, не коннексини.","The neuromuscular junction is chemical and uses acetylcholine, not connexins."),
   L("Cx32 прави къс радиален път през навивките на миелина; без него Швановата клетка не поддържа миелина и аксона.","Cx32 forms a short radial path across the myelin wraps; without it the Schwann cell cannot maintain myelin and axon."),
   L("Аксоните в периферния нерв не са свързани електрически помежду си.","Axons in a peripheral nerve are not electrically coupled to each other."),
   L("В прищъпванията са Na⁺ каналите на аксона; Cx32 е в Швановата клетка.","The nodes hold the axon's Na⁺ channels; Cx32 is in the Schwann cell.")],
  expl:L("Това е Х-свързаната болест на Шарко–Мари–Тут: gap junction между части на една и съща клетка. В модела: g = 0,01, k = 0,13 (Kandel гл. 11).","This is X-linked Charcot–Marie–Tooth disease: gap junctions between parts of one and the same cell. In the model: g = 0.01, k = 0.13 (Kandel ch. 11).")},
 {q:L("На ЕКГ комплексът QRS трае 0,08 s: двете камери се възбуждат почти едновременно, макар че са милиони отделни клетки. Кое свойство на миокарда го обяснява?","On the ECG the QRS complex lasts 0.08 s: both ventricles are excited almost together although they are millions of separate cells. Which property of myocardium explains this?"),
  opts:[L("Всеки миоцит има собствено нервно окончание","Each myocyte has its own nerve ending"),L("Миоцитите са слети в една многоядрена клетка","Myocytes are fused into one multinucleate cell"),L("Gap junctions в интеркаларните дискове","Gap junctions in the intercalated discs"),L("Ca²⁺ дифундира между клетките и ги активира","Ca²⁺ diffuses between cells and activates them")],a:2,lvl:"A",stg:3,
  why:[L("Така е в скелетния мускул; миокардът се възбужда от клетка на клетка.","That is true of skeletal muscle; myocardium is excited from cell to cell."),
   L("Миоцитите са отделни клетки с мембрани; синцитият е функционален, не анатомичен.","Myocytes are separate cells with membranes; the syncytium is functional, not anatomical."),
   L("Токът минава от клетка в клетка през коннексоните (Cx43) и АП обхваща цялата камера.","Current passes from cell to cell through connexons (Cx43) and the AP sweeps the whole ventricle."),
   L("Дифузията на Ca²⁺ е твърде бавна; провеждането е електрично.","Ca²⁺ diffusion is far too slow; conduction is electrical.")],
  expl:L("При силна връзка в модела (g = 1) k = 0,94 и забавянето е около 0,01 ms: двете клетки работят като една (Guyton гл. 9).","With strong coupling in the model (g = 1) k = 0.94 and the delay is about 0.01 ms: the two cells act as one (Guyton ch. 9).")},
 {q:L("Записваш от два съседни неврона. Вкарваш хиперполяризиращ ток в първия и вторият също се хиперполяризира, по-слабо и без забавяне. Какъв е синапсът?","You record from two neighbouring neurons. You inject hyperpolarising current into the first and the second also hyperpolarises, less and without delay. What kind of synapse is it?"),
  opts:[L("Електричен","Electrical"),L("Химичен възбуждащ","Chemical excitatory"),L("Химичен задръжен","Chemical inhibitory"),L("Няма синапс; това е артефакт","No synapse; this is an artefact")],a:0,lvl:"A",stg:4,
  why:[L("Каналът е омичен, затова и хиперполяризацията се предава с коефициент k.","The channel is ohmic, so hyperpolarisation is also transmitted with coefficient k."),
   L("Хиперполяризираното окончание не освобождава медиатор, значи втората клетка не би отговорила.","A hyperpolarised terminal releases no transmitter, so the second cell would not respond."),
   L("Задръжният синапс хиперполяризира при АП в първата клетка, не при нейната хиперполяризация.","An inhibitory synapse hyperpolarises when the first cell fires, not when it is hyperpolarised."),
   L("Отговор със същия знак, по-малък и без забавяне, е точно белегът на електрично свързване.","A same-sign, smaller, undelayed response is exactly the hallmark of electrical coupling.")],
  expl:L("Това е класическият тест за електрично свързване: k = ΔV₂/ΔV₁ се мери с подпрагов ток (Kandel гл. 11; Bennett & Zukin 2004).","This is the classical test for electrical coupling: k = ΔV₂/ΔV₁ is measured with subthreshold current (Kandel ch. 11; Bennett & Zukin 2004).")},
];
const EXP=[
 {q:L("Стимулираш клетка 2 вместо клетка 1. Ще се предаде ли АП към клетка 1?","You stimulate cell 2 instead of cell 1. Will the AP reach cell 1?"),
  opts:[L("Не: синапсите са еднопосочни","No: synapses are one-way"),L("Да, също толкова добре: връзката е двупосочна","Yes, just as well: the junction is bidirectional"),L("Само ако има медиатор","Only if there is a transmitter")],a:1,set:{"cell": 2, "kind": "ap", "g": 1},
  expl:L("Токът тече към по-малко деполяризираната клетка, в която и да е посока. В двете посоки k = 0,94 и забавянето е около 0,01 ms.","Current flows towards the less depolarised cell, in either direction. Both ways k = 0.94 and the delay is about 0.01 ms.")},
 {q:L("Намали връзката до g = 0,2 mS/cm². Какво става със забавянето на АП в клетка 2?","Reduce coupling to g = 0.2 mS/cm². What happens to the delay of the AP in cell 2?"),
  opts:[L("Остава около 0,01 ms","It stays about 0.01 ms"),L("Расте до около 1,5 ms: клетка 2 се зарежда по-бавно до прага","It grows to about 1.5 ms: cell 2 charges more slowly to threshold"),L("АП изобщо не се предава","The AP is not transmitted at all")],a:1,set:{"cell": 1, "kind": "ap", "g": 0.2},
  expl:L("Забавянето тук не е синаптично, а време за зареждане на капацитета. При g = 0,3 е 0,66 ms, при g = 1 около 0,01 ms; под g ≈ 0,15 АП вече не минава.","The delay here is not synaptic but the time needed to charge the capacitance. At g = 0.3 it is 0.66 ms, at g = 1 about 0.01 ms; below g ≈ 0.15 the AP no longer passes.")},
 {q:L("Слаба връзка (g = 0,02) и подпрагов продължителен ток в клетка 1. Каква част от промяната стига до клетка 2?","Weak coupling (g = 0.02) and a subthreshold long current in cell 1. What share of the change reaches cell 2?"),
  opts:[L("Почти 100 %","Almost 100 %"),L("Около 22 %","About 22 %"),L("Нищо","Nothing")],a:1,set:{"cell": 1, "kind": "dc", "g": 0.02},
  expl:L("k = g_c/(g_c + g_m) = 0,02/(0,02 + 0,068) = 0,23; измерено 0,22 (1,28 mV → 0,28 mV).","k = g_c/(g_c + g_m) = 0.02/(0.02 + 0.068) = 0.23; measured 0.22 (1.28 mV → 0.28 mV).")},
 {q:L("Същата слаба връзка (g = 0,02), но сега кратък импулс: АП в клетка 1. Какво се вижда в клетка 2?","The same weak coupling (g = 0.02), but now a brief pulse: an AP in cell 1. What appears in cell 2?"),
  opts:[L("АП със същата височина","An AP of the same height"),L("Спайклет около 1,3 mV: само 1,2 % от АП","A spikelet of about 1.3 mV: only 1.2 % of the AP"),L("22 % от АП, тоест около 23 mV","22 % of the AP, about 23 mV")],a:1,set:{"cell": 1, "kind": "ap", "g": 0.02},
  expl:L("Нискочестотен филтър: за 1 ms капацитетът на клетка 2 не се зарежда (τ ≈ 11 ms). Бавният ток минава с 22 %, бързият АП с 1,2 %.","Low-pass filter: within 1 ms the capacitance of cell 2 does not charge (τ ≈ 11 ms). The slow current passes at 22 %, the fast AP at 1.2 %.")},
 {q:L("Силна връзка (g = 1) и ацидоза / ↑Ca²⁺. Предава ли се АП към клетка 2?","Strong coupling (g = 1) with acidosis / ↑Ca²⁺. Is the AP transmitted to cell 2?"),
  opts:[L("Да, без промяна","Yes, unchanged"),L("Не: остава спайклет около 5 mV","No: a spikelet of about 5 mV remains"),L("Да, но с обратен знак","Yes, but with inverted sign")],a:1,set:{"acid": 1, "cell": 1, "kind": "ap", "g": 1},
  expl:L("Отворени остават 8 % от каналите: g пада от 1 на 0,08 mS/cm². Увредената клетка се разкачва от съседите; в миокарда това забавя провеждането.","Only 8 % of the channels stay open: g falls from 1 to 0.08 mS/cm². The damaged cell uncouples from its neighbours; in myocardium this slows conduction.")},
];
const gl=[
 {t:L("Електричен синапс","Electrical synapse"),re:"електрич(ен|ни|ния|ният|ните) синапс[а-я]*",d:L("Връзка между две клетки, при която токът минава направо през канали между цитоплазмите, без медиатор. Двупосочен и почти без забавяне.","A connection between two cells in which current passes directly through channels joining the cytoplasms, without a transmitter. Bidirectional and almost without delay.")},
 {t:"Gap junction",re:"gap junctions?|нексус[а-я]*|цепковидн[а-я]* връзк[а-я]*",d:L("Плака от стотици до хиляди междуклетъчни канали на място, където двете мембрани са на 2–4 nm. Структурата на електричния синапс.","A plaque of hundreds to thousands of intercellular channels where two membranes lie 2–4 nm apart. The structure of the electrical synapse.")},
 {t:L("Коннексин","Connexin"),re:"кон{1,2}ексин[а-я]*",d:L("Белтък с четири трансмембранни сегмента; субединицата на канала. Cx43 е в миокарда, Cx36 в невроните, Cx26 в кохлеята, Cx32 в Швановите клетки.","A protein with four transmembrane segments; the channel subunit. Cx43 is in myocardium, Cx36 in neurons, Cx26 in the cochlea, Cx32 in Schwann cells.")},
 {t:L("Коннексон","Connexon"),re:"кон{1,2}ексон[а-я]*|хемиканал[а-я]*",d:L("Хемиканал от 6 коннексина в една мембрана. Два коннексона от съседни клетки се скачват в един канал с пора около 1,5 nm.","A hemichannel of 6 connexins in one membrane. Two connexons from adjacent cells dock into one channel with a pore of about 1.5 nm.")},
 {t:L("Коефициент на свързване","Coupling coefficient"),re:"коефициент[а-я]* на свързване",d:L("k = ΔV₂/ΔV₁ за бавен сигнал = g_c/(g_c + g_m). В модела 0,23 при g = 0,02 и 0,94 при g = 1 mS/cm².","k = ΔV₂/ΔV₁ for a slow signal = g_c/(g_c + g_m). In the model 0.23 at g = 0.02 and 0.94 at g = 1 mS/cm².")},
 {t:L("Спайклет","Spikelet"),re:"спайклет[а-я]*",d:L("Малката бърза деполяризация (тук 1–5 mV) в свързаната клетка, когато съседната дава АП, а връзката е слаба.","The small fast depolarisation (here 1–5 mV) in a coupled cell when its neighbour fires an AP and coupling is weak.")},
 {t:L("Нискочестотен филтър","Low-pass filter"),re:"нискочестот[а-я]* филт[а-я]*",d:L("Свойство на връзката: бавните сигнали минават по-добре от бързите, защото капацитетът на следващата клетка се зарежда с τ = Cm/(g_c + g_m).","A property of the junction: slow signals pass better than fast ones, because the capacitance of the follower cell charges with τ = Cm/(g_c + g_m).")},
 {t:L("Функционален синцитий","Functional syncytium"),re:"(функционал[а-я]* )?синцити[а-я]*",d:L("Тъкан от отделни клетки, които се възбуждат като една, защото са свързани с gap junctions: миокард и висцерален гладък мускул.","A tissue of separate cells that are excited as one because they are joined by gap junctions: myocardium and visceral smooth muscle.")},
 {t:"GJB2 (Cx26)",re:"GJB2|Cx26|кон{1,2}ексин[а-я]* 26",d:L("Генът на коннексин 26. Мутациите му (най-често 35delG) са най-честата причина за вродена несиндромна глухота.","The gene for connexin 26. Its mutations (most often 35delG) are the commonest cause of congenital non-syndromic deafness.")},
 {t:L("Болест на Шарко–Мари–Тут (Х-свързана)","Charcot–Marie–Tooth disease (X-linked)"),re:"Шарко[–-]Мари[–-]Тут[а-я]*|GJB1|Cx32",d:L("Наследствена демиелинизираща невропатия при мутации в GJB1 (Cx32), който свързва слоевете миелин в Швановата клетка.","An inherited demyelinating neuropathy caused by mutations in GJB1 (Cx32), which links the myelin layers within the Schwann cell.")},
];
/*GEN:END*/

// ---------- ПРЕСЕТИ (spec.presets) ----------
// set = плоски ключове на window.__esApply (cell, kind, g, acid); същите влизат и в модела (amp остава 15; при dc моделът ползва min(amp; 0,1))
const PRE=[
 {key:"norm",label:L("Норма (силна връзка)","Normal (strong coupling)"),set:{g:1,kind:"ap",cell:1,acid:0},
  info:L("k = 0,94. АП в клетка 1 дава АП в клетка 2 практически без забавяне (≈0,01 ms): двете клетки работят като една.","k = 0.94. An AP in cell 1 gives an AP in cell 2 with practically no delay (≈0.01 ms): the two cells work as one.")},
 {key:"isch",label:L("Исхемия на миокарда","Myocardial ischaemia"),set:{g:1,kind:"ap",cell:1,acid:1},
  info:L("↓pH и ↑Ca²⁺ затварят каналите: Po = 0,08, g пада от 1 на 0,08 mS/cm². От АП в клетка 2 стига само спайклет 5 mV: клетките са разкачени.","↓pH and ↑Ca²⁺ close the channels: Po = 0.08, g falls from 1 to 0.08 mS/cm². Of the AP only a 5 mV spikelet reaches cell 2: the cells are uncoupled.")},
 {key:"weak",label:L("Слабо свързани неврони","Weakly coupled neurons"),set:{g:0.02,kind:"ap",cell:1,acid:0},
  info:L("k = 0,23 за бавен сигнал, но АП (105 mV) дава в клетка 2 спайклет само 1,3 mV (1,2 %): нискочестотен филтър.","k = 0.23 for a slow signal, but an AP (105 mV) gives a spikelet of only 1.3 mV (1.2 %) in cell 2: a low-pass filter.")},
 {key:"gjb2",label:L("Мутация GJB2 (глухота)","GJB2 mutation (deafness)"),set:{g:0,kind:"dc",cell:1,acid:0},
  info:L("Няма работещи канали от Cx26: k = 0, клетка 2 не усеща нищо. В кохлеята поддържащите клетки не могат да си предават K⁺.","No working Cx26 channels: k = 0, cell 2 senses nothing. In the cochlea the supporting cells cannot pass K⁺ to each other.")},
 {key:"cmtx",label:L("Шарко–Мари–Тут (Cx32)","Charcot–Marie–Tooth (Cx32)"),set:{g:0.01,kind:"dc",cell:1,acid:0},
  info:L("Малко работещи канали: k = 0,13; от 1,4 mV в клетка 1 до клетка 2 стигат 0,17 mV. В Швановата клетка Cx32 свързва слоевете на миелина.","Few working channels: k = 0.13; of 1.4 mV in cell 1 only 0.17 mV reaches cell 2. In the Schwann cell Cx32 links the layers of myelin.")}
];
const RUNT={ap:80,dc:80,tr:130};   // ms (spec.run.t = 80; серията от 6 импулса трае 102 ms)
const f=(x,d)=>typeof fmt==="function"?fmt(x,d):Number(x).toFixed(d).replace(".",",");
// пълният модел за даден набор → редове за статистиките
function runModel(set){
  const p=Object.assign(M.params0(),set||{}),s=M.init(p),T=RUNT[p.kind]||80;
  for(let t=0;t<T-1e-9;t+=0.01)M.step(s,p,0.01);
  return Object.assign({p,pk1:s.pk1,pk2:s.pk2},M.derived(s,p));
}
function statsHTML(d){
  const mV=T_(L("mV","mV")),ms=T_(L("ms","ms")),gu=T_(L("mS/cm²","mS/cm²")),row=(k,v)=>`<div class="stat"><div class="k">${k}</div><div class="v">${v}</div></div>`;
  const dc=d.p.kind==="dc";
  return row(T_(L("Проводимост g·Po","Conductance g·Po")),f(d.gEff,2)+" "+gu)+
    row(T_(L("Отворени канали Po","Open channels Po")),f(100*d.Po,0)+" %")+
    row(T_(L("Коефициент k (постоянен ток)","Coupling coefficient k (steady current)")),f(d.k,2))+
    row(T_(L("Измерен ΔV₂/ΔV₁","Measured ΔV₂/ΔV₁")),f(d.kObs,d.kObs<0.1?3:2))+
    row(T_(L("ΔV: стимулирана → следваща","ΔV: stimulated → next cell")),f(d.dVpre,d.dVpre<10?2:0)+" → "+f(d.dVpost,d.dVpost<10?2:0)+" "+mV)+
    (dc?"":row(T_(L("Връх Vm1 / Vm2","Peak Vm1 / Vm2")),f(d.pk1,0)+" / "+f(d.pk2,0)+" "+mV))+
    row(T_(L("АП: стимулирана / следваща","APs: stimulated / next cell")),d.nPre+" / "+d.nPost)+
    row(T_(L("Забавяне между двата АП","Delay between the two APs")),d.nPre>0&&d.nPost>0?f(d.delay,2)+" "+ms:"—")+
    row(T_(L("Времева константа τ","Time constant τ")),f(d.tau,1)+" "+ms);
}

// ---------- ИЗГЛЕД: старият viewElecSyn + карта „Пресети“ ----------
function view(main){
  S.p=M.params0();S.s=null;S.pre="norm";
  if(!OLDV)return;
  OLDV(main);
  const ctl=main.querySelector("#ctl"),ap=window.__esApply;
  if(!ctl||typeof ap!=="function")return;
  const card=document.createElement("div");card.className="card";
  card.innerHTML=`<h3 style="margin:0 0 8px">${T_(L("Пресети","Presets"))}</h3>
   <div class="btns" style="gap:8px;flex-wrap:wrap">${PRE.map(q=>`<button class="b" data-pre="${q.key}" style="min-height:44px">${T_(q.label)}</button>`).join("")}</div>
   <div class="note" id="esPre" style="margin-top:10px"></div>
   <div class="stats" id="esSt" style="margin-top:10px"></div>
   <p id="esSrc" style="margin:8px 0 0;font-size:14px;color:var(--muted)"></p>`;
  (ctl.parentNode&&ctl.parentNode.classList.contains("grid2")?ctl.parentNode:ctl).insertAdjacentElement("afterend",card);
  const note=card.querySelector("#esPre"),stEl=card.querySelector("#esSt"),src=card.querySelector("#esSrc");
  let busy=0;
  const mark=()=>{card.querySelectorAll("[data-pre]").forEach(b=>{const on=b.dataset.pre===S.pre;b.classList.toggle("primary",on);b.setAttribute("aria-pressed",on?"true":"false")});
    const q=PRE.find(x=>x.key===S.pre);
    if(!q){note.innerHTML=T_(L("Собствени настройки: стойностите са от плъзгачите и избора по-горе. Избери пресет, за да видиш числата на пълния модел.","Custom settings: the values come from the sliders and the choices above. Pick a preset to see the numbers of the full model."));
      stEl.innerHTML="";src.textContent="";return}
    note.innerHTML="<b>"+T_(q.label)+".</b> "+T_(q.info);
    let d=null;try{d=runModel(q.set);S.p=d.p}catch(e){console.error(e)}
    stEl.innerHTML=d?statsHTML(d):"";
    src.textContent=d?T_(L("Числата са от пълния модел на темата (неврон по Wang–Buzsáki, τm ≈ 15 ms). 3D сцената и графиката над нея смятат със собствен, по-бърз модел (калмаров аксон, τm ≈ 1,5 ms), затова стойностите там се различават и нискочестотният филтър не личи.","The numbers come from the topic's full model (Wang–Buzsáki neuron, τm ≈ 15 ms). The 3D scene and the plot above it use their own faster model (squid axon, τm ≈ 1.5 ms), so the values there differ and the low-pass filter does not show.")):""};
  const go=q=>{S.pre=q.key;busy=1;try{ap(Object.assign({},q.set))}finally{busy=0}mark()};
  card.querySelectorAll("[data-pre]").forEach(b=>b.onclick=()=>go(PRE.find(x=>x.key===b.dataset.pre)));
  // ръчна промяна на плъзгач, клетка, вид стимул или „Ацидоза“ → вече не е пресет
  const custom=()=>{if(busy||S.pre==null)return;S.pre=null;S.p=M.params0();mark()};
  ctl.addEventListener("input",custom);
  const acid=main.querySelector("#acid"),cell=main.querySelector("#cell"),kind=main.querySelector("#kind");
  if(acid)acid.addEventListener("click",custom);
  if(cell)cell.addEventListener("change",custom);
  if(kind)kind.addEventListener("change",custom);
  // експериментите задават плосък set (cell, kind, g, acid) → направо в стария apply
  const ex=main.querySelector("#ex");
  if(ex&&typeof experiments==="function"&&typeof EXP_ES!=="undefined"){ex.innerHTML="";
    experiments(ex,EXP_ES,ID,set=>{S.pre=null;S.p=M.params0();mark();busy=1;try{ap(set||{})}finally{busy=0}})}
  // началното състояние на стария изглед е g = 0,3 (не пресет): картата започва със „Собствени настройки“
  S.pre=null;mark();
  (window.__cleanups=window.__cleanups||[]).push(()=>{S.p=M.params0();S.s=null;S.pre="norm";
    if(window.__esApply===ap){try{delete window.__esApply}catch(e){window.__esApply=undefined}}});
}

// ---------- „Виж в 3D“: сцената е регистрирана като stgES (един механизъм); stg е номерът на етапа 1–6 ----------
try{if(typeof qStgBtn==="function"){
  const o=qStgBtn;
  window.qStgBtn=function(q,key){const b=o(q,key);
    if(!b||key!==ID)return b;
    b.onclick=()=>{const t=document.querySelector('.booktabs [data-tab="sim"]');if(t)t.click();let n=0;
      const run=()=>{const g=window.__stg&&(window.__stg.stgES||window.__stg[ID]);
        if(g&&g.go){g.go(q.stg-1);
          const w=document.getElementById("simBody");if(w)w.scrollIntoView({behavior:"smooth",block:"start"})}
        else if(++n<30)setTimeout(run,200)};
      setTimeout(run,300)};
    return b};
}}catch(e){console.error(e)}

// ---------- ТЕОРИЯ: цел → норма → механизъм → регулация → клиника → запомни ----------
const li=a=>"<ul>"+a.map(x=>`<li>${x}</li>`).join("")+"</ul>";
const ol=a=>"<ol>"+a.map(x=>`<li>${x}</li>`).join("")+"</ol>";
const fig=n=>{try{return typeof BF!=="undefined"&&BF[n]?BF[n]():undefined}catch(e){return undefined}};
const book={
 title:L("Електричен синапс (gap junction)","Electrical synapse (gap junction)"),
 lead:L("В електричния синапс двете клетки са свързани пряко с канали, през които йоните текат от едната цитоплазма в другата. Няма медиатор и няма рецептор: сигналът минава почти без забавяне и в двете посоки. Колко от него стига до съседната клетка, зависи от проводимостта на връзката и от това колко бърз е сигналът.","In an electrical synapse the two cells are joined directly by channels through which ions flow from one cytoplasm into the other. There is no transmitter and no receptor: the signal passes almost without delay and in both directions. How much of it reaches the neighbouring cell depends on the conductance of the junction and on how fast the signal is."),
 adv:L("3D модел на плаката от коннексони по етапи и модел на две свързани клетки с коефициент на свързване и нискочестотен филтър · Guyton & Hall, 14 изд., гл. 46 и гл. 9; Boron & Boulpaep, 3 изд., гл. 8; Kandel, 6 изд., гл. 11; Bennett и Zukin, 2004; Wang и Buzsáki, 1996","Staged 3D model of the connexon plaque and a model of two coupled cells with a coupling coefficient and a low-pass filter · Guyton & Hall, 14th ed., ch. 46 and ch. 9; Boron & Boulpaep, 3rd ed., ch. 8; Kandel, 6th ed., ch. 11; Bennett and Zukin, 2004; Wang and Buzsáki, 1996"),
 secs:[
  {h:L("Цел","Purpose"),fig:fig("gap"),cap:L("Два коннексона, по един от всяка клетка, образуват общ канал през цепката.","Two connexons, one from each cell, form a shared channel across the gap."),
   html:L("<p>Електричният синапс служи там, където клетките трябва да действат <b>едновременно</b>: работният миокард и едноединичният гладък мускул се съкращават като <b>функционален синцитий</b>, а групи неврони (долна олива, ретина, задръжни интерневрони в кората) изравняват ритъма си.</p><p>Освен ток през същите канали минават и малки молекули (cAMP, IP₃, Ca²⁺, глюкоза), така че съседните клетки споделят и метаболитни сигнали.</p>",
    "<p>The electrical synapse serves wherever cells must act <b>together</b>: working myocardium and single-unit smooth muscle contract as a <b>functional syncytium</b>, while groups of neurons (inferior olive, retina, inhibitory interneurons of the cortex) align their rhythm.</p><p>Besides current, small molecules (cAMP, IP₃, Ca²⁺, glucose) pass through the same channels, so neighbouring cells also share metabolic signals.</p>")},
  {h:L("Норма","Normal values"),
   html:L("<p>Стойностите за строежа са от Boron, гл. 8, и Kandel, гл. 11; тези за свързването са от модела на темата:</p>","<p>The structural values are from Boron, ch. 8, and Kandel, ch. 11; the coupling values come from the model of this topic:</p>")+li([
    L("цепката между двете мембрани е около <b>3,5 nm</b> (в химичния синапс 20–40 nm);","the gap between the two membranes is about <b>3.5 nm</b> (20–40 nm in a chemical synapse);"),
    L("<b>6 коннексина</b> = 1 коннексон (полуканал); 2 коннексона = 1 канал с пора около 1,5 nm;","<b>6 connexins</b> = 1 connexon (hemichannel); 2 connexons = 1 channel with a pore of about 1.5 nm;"),
    L("през пората минават йони и молекули до около <b>1 kDa</b>;","ions and molecules up to about <b>1 kDa</b> pass through the pore;"),
    L("забавянето е под 0,1 ms при силна връзка (в химичния синапс 0,5 ms и повече);","the delay is below 0.1 ms with strong coupling (0.5 ms or more in a chemical synapse);"),
    L("входната проводимост на една клетка в модела е g<sub>m</sub> = 0,068 mS/cm²;","the input conductance of one cell in the model is g<sub>m</sub> = 0.068 mS/cm²;"),
    L("<b>коефициент на свързване</b> k = ΔV₂/ΔV₁: при неврони обикновено 0,02–0,2, в миокарда близо до 1 (в модела 0,94 при g<sub>c</sub> = 1 mS/cm²).","<b>coupling coefficient</b> k = ΔV₂/ΔV₁: usually 0.02–0.2 between neurons, close to 1 in myocardium (0.94 in the model at g<sub>c</sub> = 1 mS/cm²).")])},
  {h:L("Механизъм","Mechanism"),fig:fig("synCompare"),cap:L("Електричен и химичен синапс: посока, забавяне и ширина на цепката.","Electrical and chemical synapse: direction, delay and width of the cleft."),
   html:ol([
    L("Клетка 1 се деполяризира. Между двете цитоплазми възниква разлика в потенциала V₁ − V₂.","Cell 1 depolarizes. A potential difference V₁ − V₂ appears between the two cytoplasms."),
    L("През отворените канали тече ток по закона на Ом: <b>I<sub>c</sub> = g<sub>c</sub>·P<sub>o</sub>·(V₁ − V₂)</b>. Носят го главно K⁺ и другите йони на цитоплазмата.","Current flows through the open channels according to Ohm's law: <b>I<sub>c</sub> = g<sub>c</sub>·P<sub>o</sub>·(V₁ − V₂)</b>. It is carried mainly by K⁺ and the other ions of the cytoplasm."),
    L("Токът зарежда мембраната на клетка 2. За постоянен или бавен сигнал делът, който стига, е <b>k = g<sub>c</sub>/(g<sub>c</sub> + g<sub>m</sub>)</b>.","The current charges the membrane of cell 2. For a steady or slow signal the fraction that arrives is <b>k = g<sub>c</sub>/(g<sub>c</sub> + g<sub>m</sub>)</b>."),
    L("Мембраната на клетка 2 е кондензатор и се зарежда с времева константа τ = C<sub>m</sub>/(g<sub>c</sub> + g<sub>m</sub>). Акционният потенциал трае около 1 ms и не успява да я зареди: връзката е <b>нискочестотен филтър</b>. При g<sub>c</sub> = 0,02 mS/cm² бавният сигнал минава с k = 0,23, а от АП 105 mV остава <b>спайклет</b> 1,3 mV (1,2 %).","The membrane of cell 2 is a capacitor and charges with a time constant τ = C<sub>m</sub>/(g<sub>c</sub> + g<sub>m</sub>). An action potential lasts about 1 ms and cannot charge it: the junction is a <b>low-pass filter</b>. At g<sub>c</sub> = 0.02 mS/cm² a slow signal passes with k = 0.23, while a 105 mV AP leaves a <b>spikelet</b> of 1.3 mV (1.2 %)."),
    L("Ако спайклетът стигне прага (силна връзка), клетка 2 дава собствен АП. При g<sub>c</sub> = 0,3 mS/cm² това става след 0,6–0,8 ms, при 1 mS/cm² — след около 0,01 ms.","If the spikelet reaches threshold (strong coupling), cell 2 fires its own AP. At g<sub>c</sub> = 0.3 mS/cm² this happens after 0.6–0.8 ms, at 1 mS/cm² after about 0.01 ms."),
    L("Каналът е симетричен: при стимул в клетка 2 същият ток тече обратно. Затова предаването е двупосочно.","The channel is symmetrical: with a stimulus in cell 2 the same current flows backwards. Transmission is therefore bidirectional.")])},
  {h:L("Регулация: какво отваря и затваря каналите","Regulation: what opens and closes the channels"),
   html:li([
    L("<b>Брой канали.</b> g<sub>c</sub> е пропорционална на броя отворени канали в плаката; коннексините се обновяват за часове.","<b>Number of channels.</b> g<sub>c</sub> is proportional to the number of open channels in the plaque; connexins turn over within hours."),
    L("<b>Вътреклетъчен Ca²⁺ и pH.</b> Висок Ca²⁺ и ацидоза затварят каналите. В модела делът отворени канали пада на P<sub>o</sub> = 0,08. Така увредената клетка се изолира от здравите.","<b>Intracellular Ca²⁺ and pH.</b> High Ca²⁺ and acidosis close the channels. In the model the open fraction falls to P<sub>o</sub> = 0.08. In this way a damaged cell is isolated from the healthy ones."),
    L("<b>Фосфорилиране.</b> Протеинкинази (PKA, PKC) променят проводимостта и вграждането на коннексините; в ретината допаминът разкачва хоризонталните клетки на светло.","<b>Phosphorylation.</b> Protein kinases (PKA, PKC) change the conductance and insertion of connexins; in the retina dopamine uncouples horizontal cells in the light."),
    L("<b>Напрежение през връзката.</b> Голяма разлика V₁ − V₂ бавно затваря част от каналите.","<b>Transjunctional voltage.</b> A large difference V₁ − V₂ slowly closes some of the channels."),
    L("<b>Вид коннексин.</b> Cx43 е в миокарда, Cx36 в невроните, Cx26 в кохлеята, Cx32 в Швановите клетки и черния дроб.","<b>Type of connexin.</b> Cx43 is found in myocardium, Cx36 in neurons, Cx26 in the cochlea, Cx32 in Schwann cells and the liver.")])},
  {h:L("Клиника","Clinical"),
   html:li([
    L("<b>Исхемия на миокарда.</b> ↓pH и ↑Ca²⁺ затварят каналите: g пада от 1 на 0,08 mS/cm² и от АП до съседната клетка стига само спайклет 5 mV. Разкачването пази здравата тъкан, но забавя провеждането и създава условия за re-entry аритмии.","<b>Myocardial ischaemia.</b> ↓pH and ↑Ca²⁺ close the channels: g falls from 1 to 0.08 mS/cm² and of the AP only a 5 mV spikelet reaches the neighbouring cell. Uncoupling protects healthy tissue, but it slows conduction and sets the stage for re-entry arrhythmias."),
    L("<b>Мутации в GJB2 (Cx26)</b> — най-честата причина за вродена несиндромна глухота. Поддържащите клетки в кохлеята не връщат K⁺ към ендолимфата; в модела k = 0.","<b>GJB2 (Cx26) mutations</b> — the commonest cause of congenital non-syndromic deafness. Supporting cells of the cochlea cannot recycle K⁺ to the endolymph; k = 0 in the model."),
    L("<b>Х-свързана болест на Шарко–Мари–Тут (Cx32).</b> В Швановата клетка Cx32 свързва слоевете на миелина; при мутация връзката е слаба (в модела k = 0,13) и се развива демиелинизираща невропатия.","<b>X-linked Charcot–Marie–Tooth disease (Cx32).</b> In the Schwann cell Cx32 links the layers of myelin; with a mutation coupling is weak (k = 0.13 in the model) and a demyelinating neuropathy develops."),
    L("<b>Раждане.</b> Преди термина естрогените увеличават Cx43 в миометриума и той започва да се съкращава синхронно.","<b>Labour.</b> Before term oestrogens increase Cx43 in the myometrium and it begins to contract synchronously."),
    L("<b>Епилепсия.</b> Електричните връзки между невроните улесняват синхронните разряди.","<b>Epilepsy.</b> Electrical coupling between neurons favours synchronous discharges.")])}
 ],
 key:[
  L("<b>Канал = 2 коннексона = 12 коннексина;</b> цепка 3,5 nm, пора за молекули до 1 kDa.","<b>Channel = 2 connexons = 12 connexins;</b> a 3.5 nm gap, a pore for molecules up to 1 kDa."),
  L("<b>Двупосочно и почти без забавяне;</b> няма медиатор, няма усилване.","<b>Bidirectional and almost without delay;</b> no transmitter, no amplification."),
  L("<b>k = g<sub>c</sub>/(g<sub>c</sub> + g<sub>m</sub>)</b> за бавен сигнал; при неврони 0,02–0,2.","<b>k = g<sub>c</sub>/(g<sub>c</sub> + g<sub>m</sub>)</b> for a slow signal; 0.02–0.2 between neurons."),
  L("<b>Нискочестотен филтър:</b> бързият АП минава като малък спайклет, бавните вълни минават добре.","<b>Low-pass filter:</b> a fast AP passes as a small spikelet, slow waves pass well."),
  L("<b>↑Ca²⁺ и ↓pH затварят каналите</b> и изолират увредената клетка (исхемия).","<b>↑Ca²⁺ and ↓pH close the channels</b> and isolate the damaged cell (ischaemia).")
 ]
};

// експериментите от spec заменят старите на място (EXP_ES се чете по препратка); старите отговори се чистят веднъж
try{if(typeof EXP_ES!=="undefined"&&typeof EXP!=="undefined"){EXP_ES.splice(0,EXP_ES.length,...EXP);
  if(typeof store!=="undefined"&&!store.get("exp_elecsyn_v2",0)){store.set("exp_elecsyn",{});store.set("exp_elecsyn_v2",1)}}}catch(e){console.error(e)}
// EN: заглавието на раздела идва от SYLLABUS; i18n.js помни липсващия превод отпреди зареждането на този файл, затова се поправя пряко (като в synapse.js)
Object.assign(EN,{"Електричен синапс (gap junction) — PhysioNova":"Electrical synapse (gap junction) — PhysioNova"});
{const TT="Електричен синапс (gap junction) — PhysioNova",fix=()=>{if(document.title===TT&&T_(book.title)!==book.title)document.title=EN[TT]};
 try{const te=document.querySelector("title");if(te&&window.MutationObserver)new MutationObserver(fix).observe(te,{childList:true,characterData:true,subtree:true});fix()}catch(e){}}
// view е обвивка: първо вика стария viewElecSyn, после добавя картата; stage не се подава → STAGES.elecsyn (STG_ES) остава
// EN за текстовете на старите сцени (събрани с __HARVEST)
Object.assign(EN,{"Клетка #: <b># mV</b> · Клетка #: <b># mV</b> · закъснение ≈ #": "Cell #: <b># mV</b> · Cell #: <b># mV</b> · delay ≈ #", "Клетка #: <b># mV</b> · Клетка #: <b>-# mV</b> · закъснение ≈ #": "Cell #: <b># mV</b> · Cell #: <b>-# mV</b> · delay ≈ #", "Клетка #: <b>-# mV</b> · Клетка #: <b># mV</b> · закъснение ≈ #": "Cell #: <b>-# mV</b> · Cell #: <b># mV</b> · delay ≈ #", "Клетка #: <b>-# mV</b> · Клетка #: <b>-# mV</b> · закъснение ≈ #": "Cell #: <b>-# mV</b> · Cell #: <b>-# mV</b> · delay ≈ #", "Електричният синапс служи там, където клетките трябва да действат <b>едновременно</b>: работният миокард и едноединичният гладък мускул се съкращават като <b>функционален синцитий</b>, а групи неврони (долна олива, ретина, задръжни интерневрони в кората) изравняват ритъма си.": "The electrical synapse serves where cells must act <b>simultaneously</b>: working myocardium and single-unit smooth muscle contract as a <b>functional syncytium</b>, while groups of neurons (inferior olive, retina, inhibitory cortical interneurons) synchronize their rhythm.", "Освен ток през същите канали минават и малки молекули (cAMP, IP₃, Ca²⁺, глюкоза), така че съседните клетки споделят и метаболитни сигнали.": "Besides current, small molecules (cAMP, IP₃, Ca²⁺, glucose) also pass through the same channels, so neighboring cells share metabolic signals too.", "Стойностите за строежа са от Boron, гл. 8, и Kandel, гл. 11; тези за свързването са от модела на темата:": "The structural values are from Boron, ch. 8, and Kandel, ch. 11; the coupling values are from the topic's model:", "Две съседни клетки с плака от междуклетъчни канали (в разрез отпред). Всеки канал е от два коннексона — по един от всяка клетка, а всеки коннексон е от 6 коннексина. Предните коннексини на средния канал са полупрозрачни, за да се вижда порът. Формата на коннексина е по рентгеновата структура на Cx26 (PDB 2ZW3).": "Two adjacent cells with a plaque of intercellular channels (front cross-section). Each channel is made of two connexons — one from each cell, and each connexon is made of 6 connexins. The front connexins of the middle channel are semitransparent so the pore is visible. The connexin shape follows the X-ray structure of Cx26 (PDB 2ZW3).", "<i class=\"box\" style=\"background:#3b5bdb\"></i>коннексон на клетка 1": "<i class=\"box\" style=\"background:#3b5bdb\"></i>connexon of cell 1", "<i class=\"dot\" style=\"background:#7950f2\"></i>K⁺ (основен носител на тока)": "<i class=\"dot\" style=\"background:#7950f2\"></i>K⁺ (main current carrier)", "<i class=\"box\" style=\"background:#ff8787\"></i>деполяризация / ток": "<i class=\"box\" style=\"background:#ff8787\"></i>depolarization / current", "<i style=\"background:#C8102E\"></i>клетка 1": "<i style=\"background:#C8102E\"></i>cell 1", "<i style=\"background:#1D1D1F\"></i>клетка 2": "<i style=\"background:#1D1D1F\"></i>cell 2"});
zRegister(ID,{name:L("Електричен синапс (gap junction)","Electrical synapse (gap junction)"),view,book,tests,gl,en:EN});
})();
