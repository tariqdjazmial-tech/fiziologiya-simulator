/* ===== frogprep-ui: картата „Опит с жабешки препарат“ =====
   12.2026: опитът е ОТДЕЛНА тема (frog.js вика window.FROGCARD.build(body)): един препарат, всички 16 разтвора
   в падащо меню, готови опити, втори препарат (Матеучи) по избор. Преди картата се повтаряше като изглед „Макро · жаба“
   във всяка тема от раздел I и в skeletal; това вече е изключено. Връща се с window.FROG_IN_TOPICS=1 преди този файл
   (тогава важат настройките по теми в TOPIC). Превключвателят „Макро / Микро“ (window.S1VIEW) остава за chemsyn (spinalfrog-ui).
   Моделът е в frogprep.js, 3D-то — в frogprep-3d.js. Опитът е класическият практикум: препарат от Rana, стимулатор, кимограф. */
(function () {
  "use strict";
  if (typeof VIEWS === "undefined") return;
  const EN = (bg, en) => { try { if (en) (window.__EN = window.__EN || {})[bg] = en; } catch (e) { } return typeof window.T === "function" ? window.T(bg) : bg; };
  const el = (t, a, h) => { const e = document.createElement(t); if (a) e.className = a; if (h != null) e.innerHTML = h; return e; };
  const fx = (v, d) => (Number.isFinite(v) ? v.toFixed(d) : "—").replace("-", "−").replace(".", ",");

  const SITES = [
    ["far", EN("Нерв, далечен електрод", "Nerve, far electrode"), EN("40 mm от мускула", "40 mm from the muscle")],
    ["near", EN("Нерв, до коляното", "Nerve, at the knee"), EN("10 mm от мускула", "10 mm from the muscle")],
    ["musc", EN("Направо върху мускула", "Directly on the muscle"), EN("заобикаля нерва", "bypasses the nerve")]
  ];
  const DRUGS = [
    ["ringer", EN("Разтвор на Рингер", "Ringer's solution"), EN("контрола", "control")],
    ["lido", EN("Лидокаин върху нерва", "Lidocaine on the nerve"), EN("блок на Na⁺ каналите", "Na⁺ channel block")],
    ["curare", EN("Кураре", "Curare"), EN("блок на н-ACh рецепторите", "nicotinic ACh receptor block")],
    ["curneo", EN("Кураре + неостигмин", "Curare + neostigmine"), EN("снема блока", "reverses the block")],
    ["neo", EN("Неостигмин", "Neostigmine"), EN("блок на ацетилхолинестеразата", "acetylcholinesterase block")],
    ["lowca", EN("Малко Ca²⁺, много Mg²⁺", "Low Ca²⁺, high Mg²⁺"), EN("по-малко освободени везикули", "fewer vesicles released")],
    ["dant", EN("Дантролен", "Dantrolene"), EN("блок на рианодиновия рецептор", "ryanodine receptor block")],
    ["ttx", EN("Тетродотоксин", "Tetrodotoxin"), EN("блок на Na⁺ каналите на нерва и мускула", "Na⁺ channel block in nerve and muscle")],
    ["hik8", EN("K⁺ 8 mmol/L", "K⁺ 8 mmol/L"), EN("хиперкалиемия: прагът пада", "hyperkalaemia: the threshold falls")],
    ["hik15", EN("K⁺ 15 mmol/L", "K⁺ 15 mmol/L"), EN("деполяризационен блок", "depolarisation block")],
    ["hik40", EN("K⁺ 40 mmol/L", "K⁺ 40 mmol/L"), EN("калиева контрактура", "potassium contracture")],
    ["lona", EN("Na⁺ 20 %", "Na⁺ 20 %"), EN("останалото е заменено със захароза", "the rest is replaced by sucrose")],
    ["hypo", EN("Хипотоничен разтвор", "Hypotonic solution"), EN("60 % от тоничността на Рингер", "60 % of Ringer's tonicity")],
    ["hyper", EN("Хипертоничен разтвор", "Hypertonic solution"), EN("250 % от тоничността на Рингер", "250 % of Ringer's tonicity")],
    ["ouab", EN("Уабаин", "Ouabain"), EN("блок на Na⁺/K⁺-помпата", "Na⁺/K⁺ pump block")],
    ["k0", EN("Разтвор без K⁺", "K⁺-free solution"), EN("помпата няма K⁺ за внасяне", "the pump has no K⁺ to bring in")]
  ];
  /* какво задава всеки разтвор в модела (останалото е като в Рингер) и кратък надпис за 3D */
  const SET = { hik8: { Ko: 8 }, hik15: { Ko: 15 }, hik40: { Ko: 40 }, lona: { Na: 20 }, hypo: { osm: 60 }, hyper: { osm: 250 }, k0: { Ko: 0 } };
  const SHORT = { ringer: EN("Рингер", "Ringer"), lido: EN("лидокаин", "lidocaine"), curare: EN("кураре", "curare"), curneo: EN("кураре + неостигмин", "curare + neostigmine"),
    neo: EN("неостигмин", "neostigmine"), lowca: EN("малко Ca²⁺", "low Ca²⁺"), dant: EN("дантролен", "dantrolene"), ttx: EN("тетродотоксин", "tetrodotoxin"),
    hik8: "K⁺ 8 mmol/L", hik15: "K⁺ 15 mmol/L", hik40: "K⁺ 40 mmol/L", lona: "Na⁺ 20 %", hypo: EN("хипотоничен", "hypotonic"), hyper: EN("хипертоничен", "hypertonic"),
    ouab: EN("уабаин", "ouabain"), k0: EN("без K⁺", "K⁺-free") };
  /* за всяка тема: кои вещества се показват (≤5), с какво започва опитът и на какво да гледаш */
  const TOPIC = {
    ghk: { drugs: ["ringer", "hik8", "hik15", "hik40", "lona"], sl: ["V", "f", "Ko", "Na", "spd"], st: ["Vm", "EK", "h", "pk", "mode"], micro: EN("канали", "channels"),
      lead: EN("Гледай потенциала на покой: той следва K⁺ в разтвора почти по Нернст (≈58 mV на десетократна промяна при 20 °C). Леко повишен K⁺ сваля прага. Над ≈14 mmol/L Na⁺ каналите се инактивират и мускулът не отговаря, а над ≈25 mmol/L самата деполяризация освобождава Ca²⁺ — калиева контрактура без стимул.",
        "Watch the resting potential: it follows bath K⁺ almost as Nernst predicts (≈58 mV per tenfold change at 20 °C). Slightly raised K⁺ lowers the threshold. Above ≈14 mmol/L the Na⁺ channels inactivate and the muscle stops responding, and above ≈25 mmol/L the depolarisation itself releases Ca²⁺ — a potassium contracture with no stimulus.") },
    neuron3d: { drugs: ["ringer", "lido", "ttx", "lona"], sl: ["V", "f", "T", "spd"], st: ["lat", "dlat", "vmeas", "pk", "mode"], micro: EN("неврон", "neuron"),
      lead: EN("Опитът на Хелмхолц (1850): дразниш нерва в две точки на 30 mm една от друга и мериш с колко закъснява съкращението. Скорост = разстояние / разлика в латентните периоди. Охлаждането и по-малкият Na⁺ ток забавят провеждането, местният анестетик го спира.",
        "Helmholtz's experiment (1850): stimulate the nerve at two points 30 mm apart and measure how much later the twitch starts. Velocity = distance / difference in latent periods. Cooling and a smaller Na⁺ current slow conduction; a local anaesthetic stops it.") },
    transport: { drugs: ["ringer", "hypo", "hyper", "ouab"], sl: ["V", "f", "osm", "tl", "spd"], st: ["vol", "Vm", "Nai", "pk", "mode"], f: 2, micro: EN("мембрана", "membrane"),
      lead: EN("Гледай обема на мускула: мембраната пропуска вода, но не и разтворените частици, затова в хипотоничен разтвор влакната набъбват, а в хипертоничен се свиват (осмоза). Над ≈220 % тоничност потенциалът на действие остава, но съкращението изчезва. Уабаинът спира активния транспорт и градиентите се изчерпват бавно, за десетки минути.",
        "Watch the muscle volume: the membrane lets water through but not the solutes, so the fibres swell in a hypotonic solution and shrink in a hypertonic one (osmosis). Above ≈220 % tonicity the action potential remains but contraction disappears. Ouabain stops active transport and the gradients run down slowly, over tens of minutes.") },
    nka: { drugs: ["ringer", "ouab", "k0"], sl: ["V", "f", "T", "Ko", "tl"], st: ["tmin", "Nai", "Ki", "Vm", "pump", "pk"], f: 2, tl: 1, micro: EN("помпа", "pump"),
      lead: EN("Гледай бавното време: помпата изнася 3 Na⁺ и внася 2 K⁺ за 1 ATP. Спреш ли я с уабаин, с охлаждане или с разтвор без K⁺, мускулът работи още десетки минути с натрупаните градиенти, но всеки импулс внася Na⁺ и след час-два съкращенията отслабват и изчезват. Ускори опита, за да го видиш.",
        "Watch the slow time scale: the pump moves 3 Na⁺ out and 2 K⁺ in per ATP. Stop it with ouabain, cooling or a K⁺-free solution and the muscle keeps working for tens of minutes on its stored gradients, but every impulse brings Na⁺ in, and after an hour or two the twitches weaken and vanish. Speed the experiment up to see it.") },
    elecsyn: { drugs: ["ringer", "curare", "lowca", "ttx"], sl: ["V", "f", "T", "spd"], st: ["lat", "lat2", "pk", "F2", "mode"], two: 1, micro: EN("конексони", "connexons"),
      lead: EN("Опитът на Матеучи (1842), „вторично съкращение“: нервът на втори препарат лежи върху първия мускул. Токът на действие на първия мускул възбужда направо втория нерв — електрическо предаване без медиатор. Това не е цепковиден контакт (там конексоните свързват цитоплазмите), но принципът е същият: токът сам минава към съседната клетка. Курарето спира химичния синапс, не и електрическата връзка — пробвай с директно дразнене на мускула.",
        "Matteucci's experiment (1842), the “secondary contraction”: the nerve of a second preparation lies on the first muscle. The action current of the first muscle excites the second nerve directly — electrical transmission with no transmitter. This is not a gap junction (there connexons join the cytoplasms), but the principle is the same: the current itself passes to the neighbouring cell. Curare stops the chemical synapse, not the electrical link — try it with direct stimulation of the muscle.") },
    ap: { drugs: ["ringer", "lido", "ttx", "curare", "dant"], micro: EN("канали", "channels"),
      lead: EN("Гледай прага и степенуването: един аксон отговаря по закона „всичко или нищо“, но нервът е сноп от влакна с различен праг, затова съкращението расте със силата на стимула до максималния.",
        "Watch threshold and grading: a single axon obeys the all-or-none law, but the nerve is a bundle of fibres with different thresholds, so the twitch grows with stimulus strength up to the maximal one.") },
    channels: { drugs: ["ringer", "ttx", "lowca", "curare", "dant"], micro: EN("канали", "channels"),
      lead: EN("Четири канала в една верига: потенциалзависимият Na⁺ канал (тетродотоксин), пресинаптичният Ca²⁺ канал (малко Ca²⁺, много Mg²⁺), никотиновият рецептор (кураре) и рианодиновият рецептор (дантролен). Спри всеки поотделно и виж докъде стига сигналът.",
        "Four channels in one chain: the voltage-gated Na⁺ channel (tetrodotoxin), the presynaptic Ca²⁺ channel (low Ca²⁺, high Mg²⁺), the nicotinic receptor (curare) and the ryanodine receptor (dantrolene). Block each in turn and see how far the signal gets.") },
    synapse: { drugs: ["ringer", "curare", "curneo", "neo", "lowca"], micro: EN("синапс", "synapse"),
      lead: EN("Гледай потенциала на крайната пластинка: нормално е два пъти над прага (фактор на сигурност), затова всеки нервен импулс дава мускулен. Веществата го свалят под прага или го задържат твърде дълго.",
        "Watch the endplate potential: normally it is twice the threshold (the safety factor), so every nerve impulse gives a muscle one. The drugs push it below threshold or keep it up for too long.") },
    skeletal: { drugs: ["ringer", "curare", "dant", "lowca"], f: 20, micro: EN("саркомер", "sarcomere"),
      lead: EN("Гледай честотата: под 10 Hz мускулът се отпуска напълно между стимулите, над 15 Hz съкращенията се сумират в назъбен тетанус, а над 50 Hz кривата се изглажда. Силата расте, защото Ca²⁺ не успява да се върне в ретикулума.",
        "Watch the frequency: below 10 Hz the muscle relaxes fully between stimuli, above 15 Hz the twitches summate into incomplete tetanus, and above 50 Hz the trace becomes smooth. Force rises because Ca²⁺ cannot return to the reticulum in time.") }
  };
  /* самостоятелната тема: всички разтвори, ≤5 видими плъзгача, останалите са под „Още настройки“ */
  TOPIC.frog = { solo: 1, sl: ["V", "f", "T", "Ko", "osm"], more: ["Na", "tl", "spd"],
    lead: EN("Дразни нерва или мускула, сменяй разтвора и гледай къде по веригата спира сигналът. Червената крива е силата на мускула, оранжевите чертички са стимулите.",
      "Stimulate the nerve or the muscle, change the solution and see where along the chain the signal stops. The red trace is muscle force; the orange ticks are the stimuli.") };
  const GROUPS = [
    [EN("Контрола", "Control"), ["ringer"]],
    [EN("Нерв и синапс", "Nerve and synapse"), ["lido", "ttx", "curare", "curneo", "neo", "lowca"]],
    [EN("Мускул", "Muscle"), ["dant"]],
    [EN("Йони и тоничност", "Ions and tonicity"), ["hik8", "hik15", "hik40", "lona", "hypo", "hyper"]],
    [EN("Na⁺/K⁺-помпа", "Na⁺/K⁺ pump"), ["ouab", "k0"]]
  ];
  const BASE = { V: 1.2, f: 1, T: 20, site: 0, two: 0, tl: 0 };
  const PRESETS = [
    [EN("Контрола", "Control"), { sol: "ringer" }],
    [EN("Гладък тетанус", "Smooth tetanus"), { sol: "ringer", f: 60 }],
    [EN("Блок с кураре", "Curare block"), { sol: "curare" }],
    [EN("Калиева контрактура", "Potassium contracture"), { sol: "hik40" }],
    [EN("Вторично съкращение", "Secondary contraction"), { sol: "ringer", two: 1 }]
  ];
  const BLOCK = {
    1: [EN("Стимулът е подпрагов", "The stimulus is subthreshold"), EN("Нервът не се възбужда: нито едно влакно не достига прага.", "The nerve is not excited: no fibre reaches threshold.")],
    2: [EN("Проводимостта е спряна", "Conduction is stopped"), EN("Лидокаинът блокира Na⁺ каналите в участъка под електрода — импулсът тръгва, но не стига до мускула. Директното дразнене на мускула още дава съкращение.", "Lidocaine blocks the Na⁺ channels under the electrode — the impulse starts but never reaches the muscle. Direct muscle stimulation still contracts.")],
    3: [EN("Предаването в синапса е спряно", "Transmission at the synapse is blocked"), EN("Потенциалът на крайната пластинка остава под прага, затова мускулното влакно не дава потенциал на действие.", "The endplate potential stays below threshold, so the muscle fibre fires no action potential.")],
    4: [EN("Свързването възбуждане–съкращение е нарушено", "Excitation–contraction coupling is impaired"), EN("Мускулният потенциал на действие е нормален, но от саркоплазмения ретикулум излиза малко Ca²⁺.", "The muscle action potential is normal, but little Ca²⁺ leaves the sarcoplasmic reticulum.")],
    6: [EN("Няма потенциал на действие", "No action potential"), EN("Тетродотоксинът запушва потенциалзависимите Na⁺ канали и на нерва, и на мускулното влакно. Затова не помага и директното дразнене на мускула — за разлика от лидокаина върху нерва и от курарето.", "Tetrodotoxin plugs the voltage-gated Na⁺ channels of both the nerve and the muscle fibre. So even direct muscle stimulation fails — unlike lidocaine on the nerve or curare.")],
    5: [EN("Деполяризационен блок", "Depolarising block"), EN("Натрупаният ацетилхолин държи крайната пластинка деполяризирана и Na⁺ каналите остават инактивирани.", "Accumulated acetylcholine keeps the endplate depolarised and the Na⁺ channels inactivated.")],
    7: [EN("Деполяризационен блок от K⁺", "Depolarisation block by K⁺"), EN("Високият K⁺ държи мембраната деполяризирана и потенциалзависимите Na⁺ канали остават инактивирани, затова стимулът не дава потенциал на действие.", "High K⁺ keeps the membrane depolarised and the voltage-gated Na⁺ channels stay inactivated, so the stimulus evokes no action potential.")],
    8: [EN("Няма градиент за Na⁺", "No Na⁺ gradient"), EN("Равновесният потенциал за Na⁺ е твърде нисък: каналите се отварят, но почти не влиза Na⁺ и потенциал на действие не възниква.", "The Na⁺ equilibrium potential is too low: the channels open, but hardly any Na⁺ enters and no action potential arises.")],
    9: [EN("Потенциал без съкращение", "Action potential without contraction"), EN("В силно хипертоничен разтвор влакната се свиват. Потенциалът на действие е налице, но свързването възбуждане–съкращение се прекъсва.", "In a strongly hypertonic solution the fibres shrink. The action potential is present, but excitation–contraction coupling fails.")]
  };
  // надписи вътре в 3D сцената (frogprep-3d.js ги чете през T())
  ["електроди|electrodes", "електрод|electrode", "кимограф|kymograph", "втори препарат|second preparation", "втори нерв|second nerve"].forEach(x => { const [bg, en] = x.split("|"); EN(bg, en); });
  const MODE = [EN("покой", "at rest"), EN("единични съкращения", "single twitches"), EN("назъбен тетанус", "incomplete tetanus"), EN("гладък тетанус", "smooth tetanus"), EN("калиева контрактура", "potassium contracture")];

  function card(body, id) {
    const M = window.__M && window.__M.frogprep; if (!M) return;
    const cfg = TOPIC[id] || TOPIC.ap, solo = !!cfg.solo;
    const list = solo ? DRUGS.slice() : DRUGS.filter(x => cfg.drugs.indexOf(x[0]) >= 0).sort((a, b) => cfg.drugs.indexOf(a[0]) - cfg.drugs.indexOf(b[0]));
    const c = el("div", "card"); if (!solo) c.style.marginTop = "14px"; body.appendChild(c);
    if (!solo) c.appendChild(el("h3", null, EN("Опит с жабешки препарат", "Frog nerve–muscle preparation")));
    let stop3d = null, gone = false, preClr = () => { }, setTwo = () => { }, applySet = () => { };
    const p = el("p", "small", EN(
      "Класическият препарат: бедрената кост е захваната в щипка, освободеният <i>n. ischiadicus</i> лежи върху два платинени електрода, а ахилесовото сухожилие е вързано с конец за записващ лост над кимографа. Дразниш нерва и проследяваш цялата верига — стимул → нервен импулс → синапс → мускулен потенциал на действие → Ca²⁺ → съкращение. Всяко вещество прекъсва веригата на различно място.",
      "The classic preparation: the femur is held in a clamp, the dissected <i>sciatic nerve</i> rests on two platinum electrodes, and the Achilles tendon is tied by a thread to a writing lever over the kymograph. Stimulate the nerve and follow the whole chain — stimulus → nerve impulse → synapse → muscle action potential → Ca²⁺ → contraction. Each substance interrupts the chain at a different point."));
    p.style.cssText = "margin:0 0 6px;color:var(--muted);max-width:80ch"; c.appendChild(p);
    const lead = el("p", "small", cfg.lead); lead.style.cssText = "margin:0 0 10px;max-width:80ch"; c.appendChild(lead);

    const w3 = el("div"); w3.id = "frog3d_" + Math.random().toString(36).slice(2, 7);
    w3.style.cssText = "position:relative;width:100%;height:440px;border-radius:10px;overflow:hidden;background:radial-gradient(ellipse at center,#20232b,#111318)";
    c.appendChild(w3);

    /* --- управление --- */
    const row = (lab) => { const d = el("div"); d.style.marginTop = "10px"; if (lab) { const h = el("div", "small", lab); h.style.cssText = "color:var(--muted);margin-bottom:4px"; d.appendChild(h); } c.appendChild(d); return d; };
    const p0 = M.params0(); const P = Object.assign({}, p0); if (cfg.f) P.f = cfg.f; if (cfg.two) P.two = 1; let S = M.init(P);
    const SLK = cfg.sl || ["V", "f", "T", "spd"], STK = cfg.st || ["lat", "cv", "epp", "pk", "mode"];
    let solKey = "ringer", speed = 0.2, tl = cfg.tl || 0;
    const SL = {};
    /* нов бърз опит със същия препарат: бавните променливи (Na⁺ в клетката, минути) се пазят */
    const refresh = () => { const k = { Nai: S.Nai, tMin: S.tMin }; S = M.init(P); S.Nai = k.Nai; S.tMin = k.tMin; upd(); };
    const fresh = () => { S = M.init(P); HIST.length = 0; upd(); };
    if (solo) {
      const sP = row(EN("Готови опити", "Ready-made experiments")); const tgP = el("div", "toggle"); sP.appendChild(tgP);
      PRESETS.forEach(([lab, o], i) => { const b = el("button", "b" + (i ? "" : " primary"), lab); b.style.minHeight = "44px";
        b.onclick = () => { applySet(Object.assign({}, BASE, o)); tgP.querySelectorAll("button").forEach((x, j) => x.classList.toggle("primary", j === i)); }; tgP.appendChild(b); });
      preClr = () => tgP.querySelectorAll("button.primary").forEach(x => x.classList.remove("primary"));
    }
    const sSite = row(EN("Къде дразним", "Where we stimulate")); const tgS = el("div", "toggle"); sSite.appendChild(tgS);
    SITES.forEach(([k, lab, hint], i) => { const b = el("button", "b" + (i ? "" : " primary"), lab); b.title = hint;
      b.onclick = () => { preClr(); P.site = i; refresh(); tgS.querySelectorAll("button").forEach((x, j) => x.classList.toggle("primary", j === i)); }; tgS.appendChild(b); });
    const sDrug = row(EN("Разтвор или вещество", "Solution or drug")); let tgD = null, selD = null, hintD = null, chk2 = null;
    const setSol = k => {
      const i = list.findIndex(x => x[0] === k); if (i < 0) return;
      solKey = k; const o = Object.assign({ Ko: p0.Ko, Na: p0.Na, osm: p0.osm }, SET[k] || {});
      P.drug = M.DRUG[k] != null ? M.DRUG[k] : 0; P.Ko = o.Ko; P.Na = o.Na; P.osm = o.osm;
      ["Ko", "Na", "osm"].forEach(n => { if (SL[n]) SL[n].set(P[n]); });
      if (tgD) tgD.querySelectorAll("button").forEach((x, j) => x.classList.toggle("primary", j === i));
      if (selD) { selD.value = k; hintD.textContent = list[i][2]; }
      refresh();
    };
    if (solo) {
      /* 16 разтвора са много за бутони: падащо меню по групи, под него — какво прави избраният разтвор */
      selD = document.createElement("select"); selD.setAttribute("aria-label", EN("Разтвор или вещество", "Solution or drug")); selD.style.maxWidth = "100%";
      GROUPS.forEach(([g, keys]) => { const og = document.createElement("optgroup"); og.label = g;
        keys.forEach(k => { const d = DRUGS.find(x => x[0] === k), o = document.createElement("option"); o.value = k; o.textContent = d[1]; og.appendChild(o); }); selD.appendChild(og); });
      selD.onchange = () => { preClr(); setSol(selD.value); };
      sDrug.appendChild(selD);
      hintD = el("div", null, list[0][2]); hintD.style.cssText = "color:var(--muted);font-size:14px;margin-top:6px"; sDrug.appendChild(hintD);
      const r2 = row(), lb = el("label", null, `<input type="checkbox"> <span>${EN("Втори препарат върху първия мускул (опит на Матеучи)", "Second preparation on the first muscle (Matteucci's experiment)")}</span>`);
      lb.style.fontSize = "15px"; r2.appendChild(lb); chk2 = lb.querySelector("input"); chk2.onchange = () => { preClr(); setTwo(chk2.checked); };
    } else {
      tgD = el("div", "toggle"); sDrug.appendChild(tgD);
      list.forEach(([k, lab, hint], i) => { const b = el("button", "b" + (i ? "" : " primary"), lab); b.title = hint; b.onclick = () => setSol(k); tgD.appendChild(b); });
    }

    let ctr = row();
    const mk = {
      V: () => window.slider(ctr, { label: EN("Сила на стимула", "Stimulus strength"), min: 0, max: 4, step: 0.05, value: P.V, d: 2, unit: "V",
        hint: EN("Праг ≈ 0,25 V · максимален ≈ 1,0 V · мускулът сам — над 1,5 V", "Threshold ≈ 0.25 V · maximal ≈ 1.0 V · the muscle itself — above 1.5 V") }, () => { preClr(); P.V = SL.V.get(); upd(); }),
      f: () => window.slider(ctr, { label: EN("Честота на дразнене", "Stimulation frequency"), min: 0.5, max: 80, step: 0.5, value: P.f, d: 1, unit: "Hz",
        hint: EN("Единични до 10 Hz · назъбен тетанус 12–55 Hz · гладък от 60 Hz", "Single twitches up to 10 Hz · incomplete tetanus 12–55 Hz · smooth from 60 Hz") }, () => { preClr(); P.f = SL.f.get(); upd(); }),
      T: () => window.slider(ctr, { label: EN("Температура на разтвора", "Bath temperature"), min: 2, max: 32, step: 1, value: P.T, d: 0, unit: "°C",
        hint: EN("Жабата е студенокръвна: 20 °C е нормата за препарата", "The frog is cold-blooded: 20 °C is the standard for the preparation") }, () => { preClr(); P.T = SL.T.get(); upd(); }),
      Ko: () => window.slider(ctr, { label: EN("K⁺ в разтвора", "K⁺ in the bath"), min: 0, max: 40, step: 0.5, value: P.Ko, d: 1, unit: "mmol/L",
        hint: EN("Рингер за жаба: 2,5 mmol/L · блок над ≈14 · контрактура над ≈25", "Frog Ringer: 2.5 mmol/L · block above ≈14 · contracture above ≈25") }, () => { preClr(); P.Ko = SL.Ko.get(); upd(); }),
      Na: () => window.slider(ctr, { label: EN("Na⁺ в разтвора", "Na⁺ in the bath"), min: 0, max: 120, step: 5, value: P.Na, d: 0, unit: "%",
        hint: EN("100 % = 115 mmol/L · останалото се заменя със захароза", "100 % = 115 mmol/L · the rest is replaced by sucrose") }, () => { preClr(); P.Na = SL.Na.get(); upd(); }),
      osm: () => window.slider(ctr, { label: EN("Тоничност на разтвора", "Bath tonicity"), min: 50, max: 300, step: 5, value: P.osm, d: 0, unit: "%",
        hint: EN("100 % = Рингер за жаба (≈230 mOsm/L) · над ≈220 % — потенциал без съкращение", "100 % = frog Ringer (≈230 mOsm/L) · above ≈220 % — action potential without contraction") }, () => { preClr(); P.osm = SL.osm.get(); upd(); }),
      tl: () => window.slider(ctr, { label: EN("Ускорение на опита", "Experiment speed-up"), min: 0, max: 10, step: 0.5, value: tl, d: 1, unit: "min/s",
        hint: EN("Минути от опита за една секунда на екрана · 0 = без ускорение", "Minutes of the experiment per second on screen · 0 = no speed-up") }, () => { tl = SL.tl.get(); }),
      spd: () => window.slider(ctr, { label: EN("Ход на времето", "Time scale"), min: 0.02, max: 1, step: 0.01, value: speed, d: 2, unit: "×",
        hint: EN("Истинското съкращение трае 0,1 s · при 0,02× виждаш и пътя на импулса по нерва", "A real twitch lasts 0.1 s · at 0.02× you also see the impulse travel along the nerve") }, () => { speed = SL.spd.get(); })
    };
    SLK.forEach(k => { if (mk[k]) SL[k] = mk[k](); });
    const MORE = cfg.more || [];
    if (MORE.length) {
      /* рядко нужните плъзгачи са сгънати, за да останат ≤5 видими */
      const dt = el("details", "adv"); dt.style.marginTop = "12px";
      const sm = el("summary", null, EN("Още настройки", "More settings")); sm.style.cssText = "padding:11px 0;font-weight:600;cursor:pointer"; dt.appendChild(sm);
      const keep = ctr; ctr = el("div"); dt.appendChild(ctr); c.appendChild(dt);
      MORE.forEach(k => { if (mk[k]) SL[k] = mk[k](); });
      if (MORE.indexOf("tl") >= 0) { const rb = el("div"); rb.style.marginTop = "10px"; const b = el("button", "b", EN("Нов препарат", "Fresh preparation")); b.style.minHeight = "44px";
        b.title = EN("Връща градиентите и часовника в начално положение", "Restores the gradients and resets the clock"); b.onclick = fresh; rb.appendChild(b); dt.appendChild(rb); }
      ctr = keep;
    }
    window.__frogSpeed = () => speed;
    const slow = SLK.indexOf("tl") >= 0 || MORE.indexOf("tl") >= 0;
    if (slow && !MORE.length) { const rb = row(); const b = el("button", "b", EN("Нов препарат", "Fresh preparation")); b.style.minHeight = "44px";
      b.title = EN("Връща градиентите и часовника в начално положение", "Restores the gradients and resets the clock"); b.onclick = fresh; rb.appendChild(b); }

    const stats = el("div", "stats"); stats.style.marginTop = "10px"; c.appendChild(stats);
    const cvT = el("canvas"); cvT.style.cssText = "width:100%;height:150px;margin-top:10px;border-radius:10px;display:block;background:#1a1c21";
    c.appendChild(cvT);
    let cvH = null;
    if (slow) { cvH = el("canvas"); cvH.style.cssText = "width:100%;height:150px;margin-top:8px;border-radius:10px;display:block;background:#1a1c21"; if (solo) cvH.style.display = "none"; c.appendChild(cvH); }
    const note = el("div", "note"); note.style.marginTop = "10px"; c.appendChild(note);

    /* --- запис за 2D кривата (моделно време) и за бавната крива (минути) --- */
    const REC = []; const RECT = 1.6;                 // s моделно време в прозореца
    const HIST = [];                                  // [min, съкращение/начално, Na⁺ᵢ]
    const D = () => Object.assign({}, S, M.derived(S, P), { p: P, sol: SHORT[solKey] || "" });

    const red = "var(--err)";
    const STAT = {
      lat: d => [EN("Латентен период", "Latent period"), fx(d.lat_ms, 1) + " ms"],
      cv: d => [EN("Скорост на провеждане", "Conduction velocity"), fx(d.cv, 1) + " m/s"],
      epp: d => [EN("Крайна пластинка", "Endplate potential"), fx(S.epp, 0) + " mV", S.epp < d.thr ? red : null],
      pk: d => [EN("Връх на силата", "Peak force"), fx(d.pk_pct, 0) + " % P₀"],
      mode: d => [EN("Отговор", "Response"), MODE[d.mode], d.mode === 0 ? red : null],
      Vm: d => [EN("Потенциал на покой", "Resting potential"), fx(d.Vm, 0) + " mV", d.avail < 0.5 ? red : null],
      EK: d => [EN("Равновесен за K⁺", "K⁺ equilibrium"), fx(d.EK, 0) + " mV"],
      h: d => [EN("Свободни Na⁺ канали", "Available Na⁺ channels"), fx(Math.min(100, d.h_pct), 0) + " %", d.avail < 0.5 ? red : null],
      vol: d => [EN("Обем на влакната", "Fibre volume"), fx(d.vol_pct, 0) + " %"],
      Nai: d => [EN("Na⁺ в клетката", "Intracellular Na⁺"), fx(d.Nai_c, 0) + " mmol/L", d.Nai_c > 40 ? red : null],
      Ki: d => [EN("K⁺ в клетката", "Intracellular K⁺"), fx(d.Ki_c, 0) + " mmol/L"],
      tmin: d => [EN("Време от началото", "Time elapsed"), fx(S.tMin, 0) + " min"],
      pump: d => [EN("Скорост на помпата", "Pump rate"), fx(d.pump_pct, 0) + " %", d.pump_pct < 30 ? red : null],
      dlat: d => [EN("Разлика далечен − близък", "Far − near difference"), fx(d.dLat_ms, 2) + " ms"],
      vmeas: d => [EN("Скорост = 30 mm / Δt", "Velocity = 30 mm / Δt"), (d.dLat_ms > 0 ? fx(30 / d.dLat_ms, 1) : "—") + " m/s"],
      lat2: d => [EN("Латентност, 2-ри мускул", "Latency, 2nd muscle"), (S.block2 | 0) || d.pk2_pct < 1 ? "—" : fx((P.site !== 2 ? d.tCond_ms + d.tSyn_ms : 0) + d.lat2_ms, 1) + " ms"],
      F2: d => [EN("Втори мускул", "Second muscle"), fx(d.pk2_pct, 0) + " % P₀", d.pk2_pct < 1 ? red : null]
    };

    /* самостоятелната тема: шест основни показателя, а останалите се появяват, когато опитът ги засяга */
    const keys = d => {
      if (!solo) return STK;
      const k = ["lat", "cv", "epp", "Vm", "pk", "mode"];
      if (P.two) k.splice(1, 1, "lat2"), k.splice(5, 0, "F2");
      if (Math.abs(P.osm - p0.osm) > 0.5) k.splice(3, 0, "vol");
      if (S.tMin >= 1 || tl > 0 || P.drug === M.DRUG.ouab || P.Ko < 0.5) k.push("tmin", "Nai", "pump");
      return k;
    };
    function upd() {
      const d = M.derived(S, P);
      const b = S.block | 0, info = BLOCK[b];
      if (solo && cvH) { const on = S.tMin >= 1 || tl > 0 || P.drug === M.DRUG.ouab || P.Ko < 0.5; const dsp = on ? "block" : "none"; if (cvH.style.display !== dsp) cvH.style.display = dsp; }
      stats.innerHTML = keys(d).map(k => STAT[k](d))
        .map(x => `<div class="stat"><div class="k">${x[0]}</div><div class="v" style="font-size:16px">${x[2] ? `<span style="color:${x[2]}">${x[1]}</span>` : x[1]}</div></div>`).join("");
      let n;
      if (d.mode === 4) n = EN(
        `<b>Калиева контрактура.</b> При <b>${fx(P.Ko, 1)} mmol/L</b> K⁺ мембраната е деполяризирана до <b>${fx(d.Vm, 0)} mV</b>. Това е над прага на датчика за потенциал в Т-тубулите и Ca²⁺ излиза от ретикулума без потенциал на действие. Силата расте и после сама спада, защото датчикът се инактивира.`,
        `<b>Potassium contracture.</b> At <b>${fx(P.Ko, 1)} mmol/L</b> K⁺ the membrane is depolarised to <b>${fx(d.Vm, 0)} mV</b>. That is above the threshold of the T-tubule voltage sensor, so Ca²⁺ leaves the reticulum with no action potential. Force rises and then falls by itself because the sensor inactivates.`);
      else if (info) n = `<b>${info[0]}.</b> ${info[1]}`;
      else n = EN(
        `Стимул <b>${fx(P.V, 2)} V</b> на <b>${fx(P.f, 1)} Hz</b> при <b>${fx(P.T, 0)} °C</b>: импулсът стига до мускула за <b>${fx(d.lat_ms, 1)} ms</b> и дава <b>${MODE[d.mode]}</b> с връх <b>${fx(d.pk_pct, 0)} %</b> от максималната тетанична сила.`,
        `A <b>${fx(P.V, 2)} V</b> stimulus at <b>${fx(P.f, 1)} Hz</b> and <b>${fx(P.T, 0)} °C</b>: the impulse reaches the muscle in <b>${fx(d.lat_ms, 1)} ms</b> and gives <b>${MODE[d.mode]}</b> peaking at <b>${fx(d.pk_pct, 0)} %</b> of maximal tetanic force.`);
      if (P.drug === 2 && P.site === 2 && !P.two) n += " " + EN("Това е опитът на Клод Бернар: курарето спира предаването в синапса, но самият мускул остава възбудим.", "This is Claude Bernard's experiment: curare stops transmission at the synapse, but the muscle itself stays excitable.");
      /* допълнение според темата */
      const slowOn = S.tMin >= 1 || P.drug === M.DRUG.ouab || P.Ko < 0.5;
      if ((id === "ghk" || (solo && Math.abs(P.Ko - p0.Ko) > 0.01 && !slowOn)) && d.mode !== 4) n += " " + EN(
        `K⁺ в разтвора <b>${fx(P.Ko, 1)} mmol/L</b> → равновесен потенциал за K⁺ <b>${fx(d.EK, 0)} mV</b>, потенциал на покой <b>${fx(d.Vm, 0)} mV</b>, прагът е <b>${fx(d.thrF * 100, 0)} %</b> от нормалния.`,
        `Bath K⁺ <b>${fx(P.Ko, 1)} mmol/L</b> → K⁺ equilibrium potential <b>${fx(d.EK, 0)} mV</b>, resting potential <b>${fx(d.Vm, 0)} mV</b>, threshold is <b>${fx(d.thrF * 100, 0)} %</b> of normal.`);
      if ((id === "neuron3d" || (solo && P.site < 2 && !P.two && solKey === "ringer" && d.mode === 1 && Math.abs(P.Ko - p0.Ko) < 0.01 && Math.abs(P.osm - p0.osm) < 0.5 && !slowOn)) && !info) n += " " + EN(
        `От далечния електрод съкращението закъснява с <b>${fx(d.dLat_ms, 2)} ms</b> спрямо близкия: 30 mm / ${fx(d.dLat_ms, 2)} ms = <b>${fx(30 / d.dLat_ms, 1)} m/s</b>.`,
        `From the far electrode the twitch starts <b>${fx(d.dLat_ms, 2)} ms</b> later than from the near one: 30 mm / ${fx(d.dLat_ms, 2)} ms = <b>${fx(30 / d.dLat_ms, 1)} m/s</b>.`);
      if (id === "transport" || (solo && Math.abs(P.osm - p0.osm) > 0.5)) n += " " + EN(
        `Тоничност <b>${fx(P.osm, 0)} %</b> → обемът на влакната е <b>${fx(d.vol_pct, 0)} %</b> от нормалния. Na⁺ в клетката: <b>${fx(d.Nai_c, 0)} mmol/L</b> след <b>${fx(S.tMin, 0)} min</b>.`,
        `Tonicity <b>${fx(P.osm, 0)} %</b> → fibre volume is <b>${fx(d.vol_pct, 0)} %</b> of normal. Intracellular Na⁺: <b>${fx(d.Nai_c, 0)} mmol/L</b> after <b>${fx(S.tMin, 0)} min</b>.`);
      if (id === "nka" || (solo && slowOn)) n += " " + EN(
        `След <b>${fx(S.tMin, 0)} min</b>: Na⁺ в клетката <b>${fx(d.Nai_c, 0)} mmol/L</b>, K⁺ <b>${fx(d.Ki_c, 0)} mmol/L</b>, помпата работи с <b>${fx(d.pump_pct, 0)} %</b> от скоростта си в покой.`,
        `After <b>${fx(S.tMin, 0)} min</b>: intracellular Na⁺ <b>${fx(d.Nai_c, 0)} mmol/L</b>, K⁺ <b>${fx(d.Ki_c, 0)} mmol/L</b>, the pump runs at <b>${fx(d.pump_pct, 0)} %</b> of its resting rate.`);
      if (P.two) {
        const b2 = S.block2 | 0;
        n += " " + (b2 === 3 ? EN("<b>Вторият мускул мълчи:</b> токът на първия мускул възбужда втория нерв, но химичният му синапс е блокиран. Електрическата връзка не зависи от медиатор, химичната — зависи.",
            "<b>The second muscle is silent:</b> the current of the first muscle excites the second nerve, but its chemical synapse is blocked. The electrical link needs no transmitter; the chemical one does.")
          : b2 === 1 ? EN("<b>Няма вторично съкращение:</b> първият мускул не дава достатъчен ток на действие, за да възбуди лежащия върху него нерв.",
            "<b>No secondary contraction:</b> the first muscle gives too little action current to excite the nerve lying on it.")
          : EN(`<b>Вторично съкращение:</b> вторият мускул отговаря с <b>${fx(d.pk2_pct, 0)} %</b>, макар че никой не го дразни — възбужда го токът на действие на първия мускул.`,
            `<b>Secondary contraction:</b> the second muscle responds with <b>${fx(d.pk2_pct, 0)} %</b> although nothing stimulates it — it is excited by the action current of the first muscle.`));
      }
      note.innerHTML = n; if (window.linkTerms) window.linkTerms(note);
    }
    upd();

    /* --- 2D крива: сила във времето с отметки на стимулите --- */
    const C2 = "#74c0fc";
    function trace() {
      const dpr = Math.min(2, window.devicePixelRatio || 1), W = cvT.clientWidth || 600, H = 150;
      if (cvT.width !== W * dpr) { cvT.width = W * dpr; cvT.height = H * dpr; }
      const x = cvT.getContext("2d"); x.setTransform(dpr, 0, 0, dpr, 0, 0);
      x.fillStyle = "#1a1c21"; x.fillRect(0, 0, W, H);
      const t1 = S.t, t0 = t1 - RECT, px = t => (t - t0) / RECT * (W - 44) + 38, py = v => H - 22 - v * (H - 40);
      x.strokeStyle = "rgba(255,255,255,.14)"; x.lineWidth = 1;
      x.beginPath(); x.moveTo(38, py(0)); x.lineTo(W - 6, py(0)); x.stroke();
      x.fillStyle = "rgba(255,255,255,.5)"; x.font = "11px Commissioner,sans-serif";
      x.fillText("100 %", 2, py(1) + 4); x.fillText("0", 26, py(0) + 4);
      x.fillText(fx(RECT * 1000, 0) + " ms", W - 60, H - 5);
      x.strokeStyle = "#f76707"; x.lineWidth = 1;
      REC.forEach(r => { if (r[2] && r[0] >= t0) { x.beginPath(); x.moveTo(px(r[0]), py(0) + 6); x.lineTo(px(r[0]), py(0) - 6); x.stroke(); } });
      const line = (k, col) => { x.strokeStyle = col; x.lineWidth = 2; x.beginPath(); let first = 1;
        REC.forEach(r => { if (r[0] < t0) return; const X = px(r[0]), Y = py(r[k]); if (first) { x.moveTo(X, Y); first = 0; } else x.lineTo(X, Y); }); x.stroke(); };
      if (P.two) line(3, C2);
      line(1, "#e03131");
      if (P.two) { x.font = "12px Commissioner,sans-serif";
        x.fillStyle = "#e03131"; x.fillRect(44, 9, 12, 3); x.fillStyle = "rgba(255,255,255,.78)"; x.fillText(EN("първи мускул", "first muscle"), 61, 15);
        x.fillStyle = C2; x.fillRect(164, 9, 12, 3); x.fillStyle = "rgba(255,255,255,.78)"; x.fillText(EN("втори мускул", "second muscle"), 181, 15); }
    }
    /* --- бавна крива: връх на съкращението и Na⁺ в клетката по минути --- */
    function hist() {
      if (!cvH || cvH.style.display === "none") return;
      const dpr = Math.min(2, window.devicePixelRatio || 1), W = cvH.clientWidth || 600, H = 150;
      if (cvH.width !== W * dpr) { cvH.width = W * dpr; cvH.height = H * dpr; }
      const x = cvH.getContext("2d"); x.setTransform(dpr, 0, 0, dpr, 0, 0);
      x.fillStyle = "#1a1c21"; x.fillRect(0, 0, W, H);
      const tM = Math.max(60, Math.ceil(S.tMin / 30) * 30), px = t => 38 + t / tM * (W - 82), py = v => H - 22 - Math.min(1.3, v) * (H - 72) ;
      x.strokeStyle = "rgba(255,255,255,.14)"; x.lineWidth = 1;
      x.beginPath(); x.moveTo(38, py(0)); x.lineTo(W - 44, py(0)); x.moveTo(38, py(1)); x.lineTo(W - 44, py(1)); x.stroke();
      x.fillStyle = "rgba(255,255,255,.5)"; x.font = "11px Commissioner,sans-serif";
      x.fillText("100 %", 2, py(1) + 4); x.fillText("0", 26, py(0) + 4);
      x.fillText("120", W - 40, py(1) + 4); x.fillText("0", W - 40, py(0) + 4);
      x.fillText("0", 38, H - 6); x.fillText(tM + " min", W - 84, H - 6);
      const line = (k, col, sc) => { x.strokeStyle = col; x.lineWidth = 2; x.beginPath();
        HIST.forEach((r, i) => { const X = px(r[0]), Y = py(r[k] * sc); if (i) x.lineTo(X, Y); else x.moveTo(X, Y); }); x.stroke(); };
      line(2, "#f76707", 1 / 120); line(1, "#e03131", 1);
      x.font = "12px Commissioner,sans-serif";
      x.fillStyle = "#e03131"; x.fillRect(44, 9, 12, 3); x.fillStyle = "rgba(255,255,255,.78)"; x.fillText(EN("съкращение, % от началното", "twitch, % of initial"), 61, 15);
      const w1 = x.measureText(EN("съкращение, % от началното", "twitch, % of initial")).width + 78, one = w1 + 170 < W, lx = one ? w1 : 44, ly = one ? 0 : 16;
      x.fillStyle = "#f76707"; x.fillRect(lx, 9 + ly, 12, 3); x.fillStyle = "rgba(255,255,255,.78)"; x.fillText(EN("Na⁺ в клетката, mmol/L", "intracellular Na⁺, mmol/L"), lx + 17, 15 + ly);
    }

    /* --- интегриране --- */
    let raf = 0, nf = 0, last = performance.now(), lastEv = S.ev, lastH = -1;
    (function loop(now) {
      raf = requestAnimationFrame(loop);
      const dtr = Math.min(0.05, (now - last) / 1000); last = now;
      if (!c.isConnected || c.offsetParent === null) return;         // скрита (изглед „Микро“) — не смята
      S = M.step(S, P, dtr * speed);
      if (M.slow) M.slow(S, P, dtr * speed / 60 + dtr * tl);
      REC.push([S.t, S.F, S.ev !== lastEv, S.F2 || 0]); lastEv = S.ev;
      while (REC.length && REC[0][0] < S.t - RECT * 1.1) REC.shift();
      if (cvH && (S.tMin - lastH >= 0.5 || S.tMin < lastH)) {
        if (S.tMin < lastH) HIST.length = 0;
        const e = M.env(S, P); HIST.push([S.tMin, e.avail * e.ecF, S.Nai]); lastH = S.tMin;   // очакваното съкращение спрямо началното
        if (HIST.length > 600) HIST.splice(0, HIST.length - 600);
      }
      trace(); if (++nf % 12 === 0) { upd(); hist(); }
    })(performance.now());
    (window.__cleanups = window.__cleanups || []).push(() => cancelAnimationFrame(raf));

    window.__frogState = D;   // за проверка от браузърните тестове
    const mount3d = () => { if (stop3d || gone || !window.FROG3D) return; stop3d = window.FROG3D.mount("#" + w3.id, D); };
    /* вторият препарат е друга сцена (FROG3D чете p.two при строежа), затова 3D-то се строи наново */
    setTwo = v => { v = v ? 1 : 0; if (chk2) chk2.checked = !!v; if ((P.two | 0) === v) return; P.two = v; REC.length = 0; refresh();
      if (stop3d) { try { stop3d(); } catch (e) { } stop3d = null; mount3d(); } };
    applySet = o => { if (o.two != null) setTwo(o.two); if (o.sol) setSol(o.sol); Object.keys(o).forEach(k => { if (k === "sol" || k === "two") return; if (k === "tl") tl = o[k]; else if (k === "speed") speed = o[k]; else P[k] = o[k];
      const n = k === "speed" ? "spd" : k; if (SL[n]) SL[n].set(o[k]); }); if (o.site != null) tgS.querySelectorAll("button").forEach((x, j) => x.classList.toggle("primary", j === o.site)); refresh(); };
    window.__frogSet = o => { preClr(); applySet(o); };
    (window.__cleanups = window.__cleanups || []).push(() => { gone = true; if (stop3d) { try { stop3d(); } catch (e) { } stop3d = null; } });
    p.style.margin = "12px 0 0"; c.appendChild(p);
    if (solo) { mount3d(); return c; }
    /* 3D сцената (WebGL контекст + модел 1,1 MB) се строи чак при първото показване на изгледа „Макро“ */
    c.__s1show = mount3d;
    S1.attach(body, id, c, cfg.micro);
    return c;
  }
  window.FROGCARD = { build: body => card(body, "frog") };

  /* ===== превключвател „Макро · жаба / Микро · …“ най-горе в симулацията =====
     Изборът важи до края на посещението (window.__s1view), без запис на устройството.
     В „Микро“ картата с жабата е скрита (и нейното 3D не се строи), в „Макро“ е скрито всичко останало. */
  const S1 = window.S1VIEW = {
    mode() { return window.__s1view === "macro" ? "macro" : "micro"; },
    css() {
      if (document.getElementById("s1view-css")) return;
      const st = document.createElement("style"); st.id = "s1view-css";
      st.textContent = ".s1-sw{display:flex;align-items:center;gap:10px;flex-wrap:wrap;margin:0 0 12px}.s1-sw .toggle{margin:0}.s1-sw .b{min-height:44px;min-width:44px}" +
        ".s1-sw .s1-cap{color:var(--muted);font-size:14px}.s1-micro>.s1-frog{display:none!important}.s1-macro>:not(.s1-sw):not(.s1-frog){display:none!important}.s1-macro>.s1-frog{margin-top:0!important}";
      document.head.appendChild(st);
    },
    attach(body, id, cardEl, micro) {
      if (!body || !cardEl) return;
      S1.css(); cardEl.classList.add("s1-frog");
      let sw = body.querySelector(":scope > .s1-sw");
      const set = m => {
        window.__s1view = m; body.classList.toggle("s1-macro", m === "macro"); body.classList.toggle("s1-micro", m !== "macro");
        sw.querySelectorAll("button").forEach(b => b.classList.toggle("primary", b.dataset.v === m));
        if (m === "macro") body.querySelectorAll(":scope > .s1-frog").forEach(x => { if (x.__s1show) { const f = x.__s1show; x.__s1show = null; try { f(); } catch (e) { console.error(e); } } });
        try { window.dispatchEvent(new Event("resize")); } catch (e) { }
      };
      if (!sw) {
        sw = el("div", "s1-sw"); sw.appendChild(el("span", "s1-cap", EN("Изглед", "View")));
        const tg = el("div", "toggle"); sw.appendChild(tg);
        [["macro", EN("Макро · жаба", "Macro · frog")], ["micro", EN("Микро", "Micro") + " · " + (micro || EN("канали", "channels"))]].forEach(([v, lab]) => {
          const b = el("button", "b", lab); b.dataset.v = v; b.onclick = () => set(v); tg.appendChild(b); });
        body.insertBefore(sw, body.firstChild);
      }
      set(S1.mode());
    }
  };

  function wrap(id) {
    const orig = VIEWS[id]; if (typeof orig !== "function" || orig.__frog) return;
    const w = function (body) { const r = orig.call(this, body); try { card(body, id); } catch (e) { console.error("frogprep", e); } return r; };
    w.__frog = 1; VIEWS[id] = w;
  }
  /* 12.2026: опитът е отделна тема („frog“) и вече не се повтаря във всяка тема; старото поведение се връща с window.FROG_IN_TOPICS=1 */
  if (window.FROG_IN_TOPICS) ["ghk", "ap", "neuron3d", "channels", "transport", "nka", "synapse", "elecsyn", "skeletal"].forEach(wrap);
})();
