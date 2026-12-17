/* ===== frog: Нервно-мускулен препарат от жаба — отделна тема (12.2026) =====
   Преди опитът се повтаряше като изглед „Макро · жаба“ във всяка тема от раздел I. Сега е една тема с всички разтвори.
   Модел: js/sections/frogprep.js (window.__M.frogprep) — не се променя тук. 3D: frogprep-3d.js (FROG3D).
   Изглед: window.FROGCARD.build(body) от frogprep-ui.js. Числата в текста и теста са от модела при 20 °C
   (design/tools/qa/frogprep-model.js). Източници: Guyton & Hall, гл. 5, 6, 7; класическите опити на Матеучи (1842),
   Хелмхолц (1850), Клод Бернар (1857), Рингер (1882), Ходжкин и Хорович (1959–1960). */
(function () {
  "use strict";
  const ID = "frog";
  if (typeof zRegister !== "function") return;
  const L = (bg, en) => { if (en) (window.__EN = window.__EN || {})[bg] = en; return bg; };
  const P = (bg, en) => `<p>${L(bg, en)}</p>`;
  const UL = rows => `<ul>${rows.map(r => `<li>${L(r[0], r[1])}</li>`).join("")}</ul>`;
  const TB = (head, rows) => `<table class="t"><thead><tr>${head.map(h => `<th>${L(h[0], h[1])}</th>`).join("")}</tr></thead><tbody>${rows.map(r => `<tr>${r.map(c => `<td>${L(c[0], c[1])}</td>`).join("")}</tr>`).join("")}</tbody></table>`;
  const TITLE = L("Нервно-мускулен препарат от жаба", "The frog nerve–muscle preparation");
  L("Нервно-мускулен препарат: опити с жаба — PhysioNova", "The nerve–muscle preparation: frog experiments — PhysioNova");   // заглавието на раздела в браузъра

  /* ---------- ТЕОРИЯ: цел → норма → механизъм → регулация → клиника → „Запомни“ ---------- */
  const fig = n => { try { return typeof BF !== "undefined" && BF[n] ? BF[n]() : ""; } catch (e) { return ""; } };
  const book = {
    title: TITLE,
    adv: L("3D препарат със стимулатор и кимограф: 16 разтвора, сила и честота на стимула, втори препарат", "3D preparation with stimulator and kymograph: 16 solutions, stimulus strength and frequency, a second preparation"),
    lead: L("Един мускул, един нерв и два електрода стигат, за да се види цялата физиология на възбудимите тъкани: праг, провеждане, синапс, тетанус и действието на отровите. По Guyton, гл. 5–7.",
      "One muscle, one nerve and two electrodes are enough to show the whole physiology of excitable tissue: threshold, conduction, the synapse, tetanus and the action of poisons. After Guyton, ch. 5–7."),
    secs: [
      { h: L("Цел: защо жаба", "Aim: why a frog"),
        html: P("Целта е да проследиш цялата верига върху жива тъкан: стимул → нервен импулс → синапс → мускулен потенциал на действие → Ca²⁺ → сила.",
            "The aim is to follow the whole chain in living tissue: stimulus → nerve impulse → synapse → muscle action potential → Ca²⁺ → force.") +
          P("<b>Нервно-мускулният препарат</b> е <i>m. gastrocnemius</i> на жаба заедно с <i>n. ischiadicus</i> и парче от бедрената кост. Костта се захваща в щипка, нервът лежи върху два електрода, а ахилесовото сухожилие е вързано за лост, който пише върху въртящ се барабан — <b>кимограф</b>.",
            "The <b>nerve–muscle preparation</b> is the frog <i>gastrocnemius</i> together with the <i>sciatic nerve</i> and a piece of the femur. The bone is held in a clamp, the nerve rests on two electrodes, and the Achilles tendon is tied to a lever that writes on a rotating drum — the <b>kymograph</b>.") +
          P("Жабата е студенокръвна. При стайна температура тъканите ѝ изразходват малко кислород, затова препаратът работи с часове без кръвообращение, стига да е влажен. Мокри се с <b>разтвор на Рингер</b> за жаба: около 115 mmol/L Na⁺, 2,5 mmol/L K⁺ и 1,8 mmol/L Ca²⁺, общо около 230 mOsm/L.",
            "The frog is cold-blooded. At room temperature its tissues use little oxygen, so the preparation works for hours without a circulation as long as it is kept moist. It is bathed in frog <b>Ringer's solution</b>: about 115 mmol/L Na⁺, 2.5 mmol/L K⁺ and 1.8 mmol/L Ca²⁺, about 230 mOsm/L in total.") +
          P("С този препарат са направени основните открития за възбудимите тъкани: Матеучи (1842) описва вторичното съкращение, Хелмхолц (1850) измерва скоростта на нервния импулс, а Клод Бернар (1857) намира къде действа курарето.",
            "The basic discoveries about excitable tissue were made with this preparation: Matteucci (1842) described the secondary contraction, Helmholtz (1850) measured the velocity of the nerve impulse, and Claude Bernard (1857) found where curare acts.") },
      { h: L("Норма: единично съкращение", "Normal: the single twitch"),
        html: P("Един надпрагов стимул върху нерва дава едно <b>единично съкращение</b>. На записа то започва след кратък <b>латентен период</b>, после силата расте бързо и спада по-бавно. При 20 °C цялото съкращение трае около 0,1 s.",
            "One suprathreshold stimulus to the nerve gives one <b>single twitch</b>. On the record it starts after a short <b>latent period</b>; force then rises quickly and falls more slowly. At 20 °C the whole twitch lasts about 0.1 s.") +
          P("Латентният период е сбор от три закъснения. От далечния електрод (40 mm от мускула) те са:", "The latent period is the sum of three delays. From the far electrode (40 mm from the muscle) they are:") +
          TB([["Закъснение", "Delay"], ["Какво става", "What happens"], ["Време при 20 °C", "Time at 20 °C"]], [
            [["Провеждане по нерва", "Conduction along the nerve"], ["40 mm при 30 m/s", "40 mm at 30 m/s"], ["1,3 ms", "1.3 ms"]],
            [["Предаване в синапса", "Transmission at the synapse"], ["освобождаване и свързване на ацетилхолина", "release and binding of acetylcholine"], ["0,8 ms", "0.8 ms"]],
            [["Свързване възбуждане–съкращение", "Excitation–contraction coupling"], ["Т-тубули → Ca²⁺ от ретикулума → напречни мостчета", "T-tubules → Ca²⁺ from the reticulum → cross-bridges"], ["4,5 ms", "4.5 ms"]],
            [["<b>Общо</b>", "<b>Total</b>"], ["от стимула до началото на силата", "from the stimulus to the start of force"], ["<b>6,6 ms</b>", "<b>6.6 ms</b>"]]
          ]) +
          P("Върхът на единичното съкращение е само около една пета от най-голямата сила на мускула (в модела 18 % от P₀). Ca²⁺ се връща в ретикулума, преди да е заел всички места на тропонина.",
            "The peak of a single twitch is only about one fifth of the greatest force the muscle can produce (18 % of P₀ in the model). Ca²⁺ returns to the reticulum before it has filled all the troponin sites.") },
      { h: L("Механизъм: къде спира сигналът", "Mechanism: where the signal stops"), fig: fig("epp"),
        cap: "Нормалният EPP е много над прага. При кураре той остава под прага и мускулът не се съкращава.",
        html: P("Всяко вещество прекъсва веригата на точно определено място. Мястото се познава с два опита: дразнене на нерва и дразнене направо върху мускула.",
            "Each drug breaks the chain at one precise place. The place is found with two tests: stimulating the nerve and stimulating the muscle directly.") +
          TB([["Вещество", "Drug"], ["Мишена", "Target"], ["През нерва", "Via the nerve"], ["Направо върху мускула", "Directly on the muscle"]], [
            [["Лидокаин върху нерва", "Lidocaine on the nerve"], ["Na⁺ каналите на нерва", "Na⁺ channels of the nerve"], ["няма отговор", "no response"], ["съкращение", "contraction"]],
            [["Тетродотоксин", "Tetrodotoxin"], ["Na⁺ каналите на нерва и мускула", "Na⁺ channels of nerve and muscle"], ["няма отговор", "no response"], ["няма отговор", "no response"]],
            [["Кураре", "Curare"], ["никотиновите рецептори", "nicotinic receptors"], ["няма отговор", "no response"], ["съкращение", "contraction"]],
            [["Малко Ca²⁺, много Mg²⁺", "Low Ca²⁺, high Mg²⁺"], ["пресинаптичните Ca²⁺ канали", "presynaptic Ca²⁺ channels"], ["няма отговор", "no response"], ["съкращение", "contraction"]],
            [["Дантролен", "Dantrolene"], ["рианодиновия рецептор", "the ryanodine receptor"], ["много слабо съкращение", "very weak contraction"], ["много слабо съкращение", "very weak contraction"]]
          ]) +
          P("При кураре нервът провежда, а мускулът отговаря на директно дразнене. Значи блокът е между тях — в синапса. Това е опитът на Клод Бернар. За директното дразнене трябва по-силен стимул (над 1,5 V), защото мускулните влакна са по-слабо възбудими от нерва.",
            "With curare the nerve conducts and the muscle responds to direct stimulation. So the block lies between them — at the synapse. This is Claude Bernard's experiment. Direct stimulation needs a stronger stimulus (above 1.5 V), because muscle fibres are less excitable than the nerve.") +
          P("Неостигминът спира разграждането на ацетилхолина. Повече ацетилхолин измества курарето от рецепторите и предаването се връща. Сам, при дразнене над 15 Hz, неостигминът пречи: ацетилхолинът се натрупва и държи крайната пластинка деполяризирана.",
            "Neostigmine stops the breakdown of acetylcholine. More acetylcholine displaces curare from the receptors and transmission returns. On its own, with stimulation above 15 Hz, neostigmine is harmful: acetylcholine accumulates and keeps the endplate depolarised.") },
      { h: L("Регулация на силата: стимул и честота", "Grading force: stimulus and frequency"), fig: fig("tet"),
        cap: "При по-висока честота единичните съкращения се сливат в тетанус.",
        html: P("Един аксон отговаря по закона „всичко или нищо“. Нервът обаче е сноп от аксони с различен праг. Слабият стимул възбужда само най-възбудимите, по-силният включва още. Затова съкращението на целия мускул расте от прага (около 0,25 V) до <b>максималния стимул</b> (около 1,0 V) и после не се променя.",
            "A single axon obeys the all-or-none law. The nerve, however, is a bundle of axons with different thresholds. A weak stimulus excites only the most excitable ones; a stronger one recruits more. So the twitch of the whole muscle grows from threshold (about 0.25 V) to the <b>maximal stimulus</b> (about 1.0 V) and then stays the same.") +
          P("Втората степен е честотата. До 10 Hz мускулът се отпуска напълно между стимулите. От около 12 Hz следващото съкращение започва, преди да е свършило предишното — <b>назъбен тетанус</b>. От около 60 Hz кривата се изглажда — <b>гладък тетанус</b>, с почти четири пъти по-голяма сила от единичното съкращение.",
            "The second step is frequency. Up to 10 Hz the muscle relaxes fully between stimuli. From about 12 Hz the next twitch starts before the previous one has ended — <b>incomplete tetanus</b>. From about 60 Hz the trace becomes smooth — <b>smooth tetanus</b>, with almost four times the force of a single twitch.") +
          P("Силата расте, защото Ca²⁺ не успява да се върне в ретикулума между стимулите и остава висок. Потенциалите на действие не се сумират: те остават отделни и еднакви.",
            "Force rises because Ca²⁺ cannot return to the reticulum between stimuli and stays high. The action potentials do not summate: they remain separate and identical.") },
      { h: L("Регулация от средата: йони, вода, температура", "The bath: ions, water, temperature"),
        html: UL([
            ["<b>K⁺ в разтвора.</b> Потенциалът на покой следва K⁺ почти по Нернст (58 mV на десетократна промяна при 20 °C). При 8 mmol/L мембраната е на −72 mV и прагът пада наполовина. Над 14 mmol/L Na⁺ каналите са инактивирани и мускулът не отговаря. Над 25 mmol/L самата деполяризация освобождава Ca²⁺ — <b>калиева контрактура</b> без потенциал на действие.",
              "<b>Bath K⁺.</b> The resting potential follows K⁺ almost as Nernst predicts (58 mV per tenfold change at 20 °C). At 8 mmol/L the membrane sits at −72 mV and the threshold falls by half. Above 14 mmol/L the Na⁺ channels are inactivated and the muscle does not respond. Above 25 mmol/L the depolarisation itself releases Ca²⁺ — a <b>potassium contracture</b> with no action potential."],
            ["<b>Na⁺ в разтвора.</b> При по-малко Na⁺ потенциалът на действие е по-нисък и провеждането е по-бавно: 13,5 m/s при 20 % от нормалния Na⁺. Под около 12 % импулс няма.",
              "<b>Bath Na⁺.</b> With less Na⁺ the action potential is smaller and conduction is slower: 13.5 m/s at 20 % of normal Na⁺. Below about 12 % there is no impulse."],
            ["<b>Тоничност.</b> В хипотоничен разтвор влакната набъбват, в хипертоничен се свиват. Над 220 % от тоничността на Рингер потенциалът на действие остава, но съкращението изчезва.",
              "<b>Tonicity.</b> Fibres swell in a hypotonic solution and shrink in a hypertonic one. Above 220 % of Ringer's tonicity the action potential remains but contraction disappears."],
            ["<b>Температура.</b> Охлаждането с 10 °C намалява скоростта на провеждане 1,8 пъти: 30 m/s при 20 °C, 16,5 m/s при 10 °C. Латентният период се удвоява.",
              "<b>Temperature.</b> Cooling by 10 °C slows conduction 1.8-fold: 30 m/s at 20 °C, 16.5 m/s at 10 °C. The latent period doubles."],
            ["<b>Na⁺/K⁺-помпа.</b> Уабаинът я спира. Мускулът работи още дълго със запасените градиенти, но всеки импулс внася Na⁺ и след часове съкращенията отслабват.",
              "<b>Na⁺/K⁺ pump.</b> Ouabain stops it. The muscle keeps working for a long time on its stored gradients, but every impulse brings Na⁺ in and after hours the twitches weaken."]
          ]) +
          P("<b>Вторично съкращение</b> (Матеучи). Нервът на втори препарат лежи върху първия мускул. Когато първият мускул се възбуди, токът на неговия потенциал на действие възбужда втория нерв и вторият мускул също се съкращава. Между двата препарата няма медиатор.",
            "<b>Secondary contraction</b> (Matteucci). The nerve of a second preparation lies on the first muscle. When the first muscle is excited, the current of its action potential excites the second nerve and the second muscle contracts too. There is no transmitter between the two preparations.") },
      { h: L("Клиника", "Clinical"),
        html: UL([
            ["<b>Миорелаксанти.</b> Рокуроният и другите вещества с действие като кураре блокират никотиновите рецептори при обща анестезия. В края на операцията блокът се снема с неостигмин.",
              "<b>Muscle relaxants.</b> Rocuronium and other curare-like drugs block the nicotinic receptors during general anaesthesia. At the end of surgery the block is reversed with neostigmine."],
            ["<b>Миастения гравис.</b> Антитела намаляват броя на рецепторите. Потенциалът на крайната пластинка пада близо до прага и мускулите се уморяват бързо. Инхибиторите на холинестеразата го повишават.",
              "<b>Myasthenia gravis.</b> Antibodies reduce the number of receptors. The endplate potential falls close to threshold and the muscles tire quickly. Cholinesterase inhibitors raise it."],
            ["<b>Местни анестетици.</b> Лидокаинът спира провеждането в нерва, без да засяга мускула.",
              "<b>Local anaesthetics.</b> Lidocaine stops conduction in the nerve without affecting the muscle."],
            ["<b>Злокачествена хипертермия.</b> Неконтролирано освобождаване на Ca²⁺ през рианодиновия рецептор по време на анестезия. Лекува се с дантролен.",
              "<b>Malignant hyperthermia.</b> Uncontrolled Ca²⁺ release through the ryanodine receptor during anaesthesia. It is treated with dantrolene."],
            ["<b>Хиперкалиемия.</b> Първо повишава възбудимостта, после я потиска чрез инактивация на Na⁺ каналите: мускулна слабост и опасни сърдечни аритмии.",
              "<b>Hyperkalaemia.</b> It first raises excitability and then depresses it by inactivating the Na⁺ channels: muscle weakness and dangerous cardiac arrhythmias."],
            ["<b>Скорост на провеждане.</b> Методът на Хелмхолц се ползва и днес: нервът се дразни в две точки и разстоянието се дели на разликата в латентните периоди. В нервите на ръката при човек нормата е 50–60 m/s.",
              "<b>Conduction velocity.</b> Helmholtz's method is still used: the nerve is stimulated at two points and the distance is divided by the difference in latent periods. In the nerves of the human arm the normal value is 50–60 m/s."]
          ]) }
    ],
    key: [
      L("Латентен период = провеждане по нерва + синапс + свързване възбуждане–съкращение. Най-дълго трае последното.", "Latent period = nerve conduction + synapse + excitation–contraction coupling. The last is the longest."),
      L("Един аксон: всичко или нищо. Цял мускул: степенуван отговор, защото по-силният стимул включва повече влакна.", "One axon: all or none. Whole muscle: a graded response, because a stronger stimulus recruits more fibres."),
      L("Тетанусът е сумация на силата (Ca²⁺ остава висок), не на потенциалите на действие.", "Tetanus is summation of force (Ca²⁺ stays high), not of action potentials."),
      L("Кураре: през нерва няма отговор, направо върху мускула има → блокът е в синапса. Тетродотоксин: няма отговор и в двата случая.", "Curare: no response via the nerve, a response on the muscle itself → the block is at the synapse. Tetrodotoxin: no response either way."),
      L("Висок K⁺: първо по-нисък праг, после блок (инактивирани Na⁺ канали), накрая контрактура.", "High K⁺: first a lower threshold, then block (inactivated Na⁺ channels), finally contracture.")
    ]
  };

  /* ---------- ЕКСПЕРИМЕНТИ: отговорът задава опита в симулацията (window.__frogSet) ---------- */
  const EXP = [
    { q: L("Предскажи: стимулът върху нерва е 0,6 V. Какво става със съкращението, ако го увеличиш до 1,0 V?", "Predict: the stimulus on the nerve is 0.6 V. What happens to the twitch if you raise it to 1.0 V?"),
      opts: [L("Не се променя — законът е „всичко или нищо“", "No change — the law is all or none"), L("Става около два пъти по-силно", "It becomes about twice as strong"), L("Изчезва", "It disappears")], a: 1, set: { sol: "ringer", V: 1.0, f: 1, T: 20, site: 0, two: 0 },
      expl: L("„Всичко или нищо“ важи за един аксон. Нервът е сноп от аксони с различен праг: при 0,6 V работят част от тях (9 % от P₀), при 1,0 V — всички (18 %). Над 1,0 V съкращението вече не расте.",
        "All-or-none holds for a single axon. The nerve is a bundle of axons with different thresholds: at 0.6 V some of them fire (9 % of P₀), at 1.0 V all of them (18 %). Above 1.0 V the twitch grows no further.") },
    { q: L("Дразниш с 60 Hz вместо с 1 Hz. Какво показва кривата на силата?", "You stimulate at 60 Hz instead of 1 Hz. What does the force trace show?"),
      opts: [L("Отделни съкращения със същата височина", "Separate twitches of the same height"), L("Гладко плато, почти четири пъти по-високо", "A smooth plateau almost four times higher"), L("По-ниски съкращения заради умора", "Lower twitches because of fatigue")], a: 1, set: { sol: "ringer", V: 1.2, f: 60, T: 20, site: 0, two: 0 },
      expl: L("Между стимулите Ca²⁺ не успява да се върне в ретикулума. Съкращенията се сливат в гладък тетанус: 67 % от P₀ срещу 18 % за единичното съкращение.",
        "Between stimuli Ca²⁺ cannot return to the reticulum. The twitches fuse into smooth tetanus: 67 % of P₀ against 18 % for a single twitch.") },
    { q: L("В разтвора има кураре и нервът вече не предизвиква съкращение. Какво става при стимул 3 V направо върху мускула?", "Curare is in the bath and the nerve no longer produces a twitch. What happens with a 3 V stimulus directly on the muscle?"),
      opts: [L("Мускулът се съкращава", "The muscle contracts"), L("Няма отговор — курарето парализира мускула", "No response — curare paralyses the muscle"), L("Получава се контрактура", "A contracture develops")], a: 0, set: { sol: "curare", V: 3, f: 1, T: 20, site: 2, two: 0 },
      expl: L("Курарето блокира само никотиновите рецептори на крайната пластинка. Мембраната и съкратителният апарат на мускула са здрави. Това е опитът на Клод Бернар.",
        "Curare blocks only the nicotinic receptors of the endplate. The muscle membrane and the contractile apparatus are intact. This is Claude Bernard's experiment.") },
    { q: L("Охлаждаш разтвора от 20 на 10 °C. Какво става с латентния период?", "You cool the bath from 20 to 10 °C. What happens to the latent period?"),
      opts: [L("Скъсява се", "It shortens"), L("Не се променя", "No change"), L("Удвоява се", "It doubles")], a: 2, set: { sol: "ringer", V: 1.2, f: 1, T: 10, site: 0, two: 0 },
      expl: L("И трите закъснения се удължават: каналите се отварят по-бавно, медиаторът се освобождава по-бавно. Скоростта на провеждане пада от 30 на 16,5 m/s, а латентният период расте от 6,6 на 13 ms.",
        "All three delays lengthen: channels open more slowly and the transmitter is released more slowly. Conduction velocity falls from 30 to 16.5 m/s and the latent period rises from 6.6 to 13 ms.") },
    { q: L("Сменяш разтвора с K⁺ 15 mmol/L. Мембраната е деполяризирана до −58 mV. Как отговаря мускулът на стимул?", "You change to a solution with K⁺ 15 mmol/L. The membrane is depolarised to −58 mV. How does the muscle respond to a stimulus?"),
      opts: [L("По-силно, защото е по-близо до прага", "More strongly, because it is closer to threshold"), L("Не отговаря", "It does not respond"), L("Както преди", "As before")], a: 1, set: { sol: "hik15", V: 1.2, f: 1, T: 20, site: 0, two: 0 },
      expl: L("Трайната деполяризация инактивира потенциалзависимите Na⁺ канали — остават свободни под 20 % от тях. Това е деполяризационен блок. При 8 mmol/L ефектът е обратен: прагът пада.",
        "Sustained depolarisation inactivates the voltage-gated Na⁺ channels — fewer than 20 % remain available. This is depolarisation block. At 8 mmol/L the effect is the opposite: the threshold falls.") },
    { q: L("Нервът на втори препарат лежи върху първия мускул. Дразниш първия нерв. Какво прави вторият мускул?", "The nerve of a second preparation lies on the first muscle. You stimulate the first nerve. What does the second muscle do?"),
      opts: [L("Нищо — никой не го дразни", "Nothing — nobody stimulates it"), L("Съкращава се малко след първия", "It contracts shortly after the first"), L("Съкращава се преди първия", "It contracts before the first")], a: 1, set: { sol: "ringer", V: 1.2, f: 1, T: 20, site: 0, two: 1 },
      expl: L("Токът на потенциала на действие на първия мускул възбужда лежащия върху него нерв. Това е вторичното съкращение на Матеучи (1842): предаване само с електричен ток, без медиатор.",
        "The action-potential current of the first muscle excites the nerve lying on it. This is Matteucci's secondary contraction (1842): transmission by electric current alone, with no transmitter.") }
  ];

  /* ---------- ТЕСТ ---------- */
  const tests = [
    { q: L("От какво се състои класическият нервно-мускулен препарат?", "What does the classic nerve–muscle preparation consist of?"),
      opts: [L("m. gastrocnemius, n. ischiadicus и парче от бедрената кост", "the gastrocnemius, the sciatic nerve and a piece of the femur"), L("Сърце и n. vagus", "The heart and the vagus nerve"), L("Гръбначен мозък и заден крайник", "The spinal cord and a hind limb"), L("m. sartorius без нерв", "The sartorius without its nerve")], a: 0, lvl: "R",
      why: [L("Костта служи за захващане, нервът — за дразнене, сухожилието — за записа.", "The bone is for clamping, the nerve for stimulation, the tendon for the record."), L("Това е препаратът за опитите със сърцето.", "That is the preparation for heart experiments."), L("Това е гръбначната жаба за рефлексите.", "That is the spinal frog used for reflexes."), L("Без нерв не може да се изследват провеждането и синапсът.", "Without the nerve neither conduction nor the synapse can be studied.")],
      expl: L("Препаратът съдържа всичко от веригата стимул → нерв → синапс → мускул → сила.", "The preparation contains the whole chain stimulus → nerve → synapse → muscle → force.") },
    { q: L("Защо препаратът от жаба работи с часове без кръвообращение?", "Why does a frog preparation work for hours without a circulation?"),
      opts: [L("Жабешкият мускул не ползва ATP", "Frog muscle does not use ATP"), L("При стайна температура тъканта на студенокръвното изразходва малко O₂ и ѝ стига разтворът на Рингер", "At room temperature the tissue of a cold-blooded animal uses little O₂ and Ringer's solution suffices"), L("Нервът доставя кислород", "The nerve supplies oxygen"), L("В разтвора на Рингер има хемоглобин", "Ringer's solution contains haemoglobin")], a: 1, lvl: "U",
      why: [L("Всеки мускул ползва ATP за мостчетата и помпите.", "Every muscle uses ATP for cross-bridges and pumps."), L("Нисък метаболизъм + подходящи йони и тоничност.", "Low metabolism plus the right ions and tonicity."), L("Нервът носи импулси, не кислород.", "The nerve carries impulses, not oxygen."), L("Рингер е солев разтвор: Na⁺, K⁺, Ca²⁺.", "Ringer's is a salt solution: Na⁺, K⁺, Ca²⁺.")],
      expl: L("Разтворът на Рингер за жаба съдържа около 115 mmol/L Na⁺, 2,5 mmol/L K⁺ и 1,8 mmol/L Ca²⁺.", "Frog Ringer's solution contains about 115 mmol/L Na⁺, 2.5 mmol/L K⁺ and 1.8 mmol/L Ca²⁺.") },
    { q: L("Латентният период от далечния електрод е 6,6 ms. Коя част от него е най-дълга?", "The latent period from the far electrode is 6.6 ms. Which part of it is the longest?"),
      opts: [L("Провеждането по нерва", "Conduction along the nerve"), L("Предаването в синапса", "Transmission at the synapse"), L("Свързването възбуждане–съкращение", "Excitation–contraction coupling"), L("Рефрактерният период", "The refractory period")], a: 2, lvl: "U",
      why: [L("40 mm при 30 m/s са само 1,3 ms.", "40 mm at 30 m/s is only 1.3 ms."), L("Около 0,8 ms.", "About 0.8 ms."), L("Около 4,5 ms: Т-тубули → Ca²⁺ → мостчета.", "About 4.5 ms: T-tubules → Ca²⁺ → cross-bridges."), L("Рефрактерният период не е част от латентния.", "The refractory period is not part of the latent period.")],
      expl: L("6,6 ms = 1,3 ms (нерв) + 0,8 ms (синапс) + 4,5 ms (от мускулния потенциал на действие до началото на силата).", "6.6 ms = 1.3 ms (nerve) + 0.8 ms (synapse) + 4.5 ms (from the muscle action potential to the start of force).") },
    { q: L("От далечния електрод латентният период е 6,6 ms, от близкия — 5,6 ms. Електродите са на 30 mm един от друг. Каква е скоростта на провеждане?", "From the far electrode the latent period is 6.6 ms, from the near one 5.6 ms. The electrodes are 30 mm apart. What is the conduction velocity?"),
      opts: [L("3 m/s", "3 m/s"), L("30 m/s", "30 m/s"), L("4,5 m/s", "4.5 m/s"), L("120 m/s", "120 m/s")], a: 1, lvl: "A",
      why: [L("30 mm / 1 ms = 30 m/s, не 3.", "30 mm / 1 ms = 30 m/s, not 3."), L("30 mm / (6,6 − 5,6) ms = 30 m/s.", "30 mm / (6.6 − 5.6) ms = 30 m/s."), L("Това е 30 mm, делено на целия латентен период — в него влизат синапсът и мускулът.", "That is 30 mm divided by the whole latent period — which includes the synapse and the muscle."), L("Толкова е в най-дебелите влакна на бозайник при 37 °C.", "That is the value for the thickest mammalian fibres at 37 °C.")],
      expl: L("Методът на Хелмхолц: разликата в латентните периоди е само времето по нерва между двата електрода. Синапсът и мускулът се изваждат.", "Helmholtz's method: the difference in latent periods is just the time along the nerve between the two electrodes. The synapse and the muscle cancel out.") },
    { q: L("Защо съкращението на целия мускул расте със силата на стимула, щом аксонът отговаря по закона „всичко или нищо“?", "Why does the twitch of the whole muscle grow with stimulus strength if an axon obeys the all-or-none law?"),
      opts: [L("Потенциалите на действие стават по-високи", "The action potentials become taller"), L("По-силният стимул възбужда повече аксони с по-висок праг", "A stronger stimulus excites more axons with a higher threshold"), L("Освобождава се повече ацетилхолин на импулс", "More acetylcholine is released per impulse"), L("Законът не важи за жаба", "The law does not apply to frogs")], a: 1, lvl: "U",
      why: [L("Амплитудата на потенциала на действие не зависи от стимула.", "Action-potential amplitude does not depend on the stimulus."), L("Нервът е сноп; включват се още двигателни единици.", "The nerve is a bundle; more motor units are recruited."), L("Количеството на импулс е постоянно.", "The amount per impulse is constant."), L("Важи за всяко възбудимо влакно.", "It holds for every excitable fibre.")],
      expl: L("От прага (0,25 V) до максималния стимул (1,0 V) се включват все повече влакна. Над него всички вече работят.", "From threshold (0.25 V) to the maximal stimulus (1.0 V) more and more fibres are recruited. Above it all are already active.") },
    { q: L("Защо силата при гладък тетанус е няколко пъти по-голяма от единичното съкращение?", "Why is force in smooth tetanus several times greater than in a single twitch?"),
      opts: [L("Потенциалите на действие се сумират", "The action potentials summate"), L("Ca²⁺ в саркоплазмата остава висок и повече мостчета работят едновременно", "Sarcoplasmic Ca²⁺ stays high and more cross-bridges work at once"), L("Включват се нови двигателни единици", "New motor units are recruited"), L("Саркомерите се удължават", "The sarcomeres lengthen")], a: 1, lvl: "U",
      why: [L("Те остават отделни заради рефрактерния период.", "They stay separate because of the refractory period."), L("Ретикулумът не успява да прибере Ca²⁺ между стимулите.", "The reticulum cannot take Ca²⁺ back between stimuli."), L("Стимулът вече е максимален — всички работят.", "The stimulus is already maximal — all are active."), L("Дължината не се променя от честотата.", "Length does not change with frequency.")],
      expl: L("Сумира се механичният отговор, не електричният. В модела: 18 % от P₀ при 1 Hz и 67 % при 60 Hz.", "The mechanical response summates, not the electrical one. In the model: 18 % of P₀ at 1 Hz and 67 % at 60 Hz.") },
    { q: L("След добавяне на вещество X нервът не предизвиква съкращение, но мускулът отговаря на директен стимул. Потенциалът на крайната пластинка е 21 mV при праг 35 mV. Кое е X?", "After drug X is added the nerve no longer produces a twitch, but the muscle responds to a direct stimulus. The endplate potential is 21 mV with a threshold of 35 mV. What is X?"),
      opts: [L("Тетродотоксин", "Tetrodotoxin"), L("Дантролен", "Dantrolene"), L("Кураре", "Curare"), L("Уабаин", "Ouabain")], a: 2, lvl: "A",
      why: [L("Тогава и директният стимул няма да действа.", "Then the direct stimulus would fail too."), L("Тогава потенциалът на пластинката е нормален, а силата е слаба и при двата стимула.", "Then the endplate potential is normal and force is weak with either stimulus."), L("Блок на никотиновите рецептори: потенциалът на пластинката остава под прага.", "Block of the nicotinic receptors: the endplate potential stays below threshold."), L("Уабаинът действа бавно и не променя пластинката.", "Ouabain acts slowly and does not change the endplate.")],
      expl: L("Нормалният потенциал на крайната пластинка е два пъти над прага (фактор на сигурност). Курарето го сваля под прага, без да засяга нерва и мускула.", "The normal endplate potential is twice the threshold (the safety factor). Curare pushes it below threshold without affecting nerve or muscle.") },
    { q: L("При кое вещество няма отговор нито при дразнене на нерва, нито при дразнене направо върху мускула?", "With which drug is there no response either to nerve stimulation or to direct muscle stimulation?"),
      opts: [L("Лидокаин върху нерва", "Lidocaine on the nerve"), L("Кураре", "Curare"), L("Малко Ca²⁺, много Mg²⁺", "Low Ca²⁺, high Mg²⁺"), L("Тетродотоксин", "Tetrodotoxin")], a: 3, lvl: "A",
      why: [L("Блокът е само в участъка на нерва; мускулът отговаря.", "The block is only in that stretch of nerve; the muscle responds."), L("Блокът е в синапса; мускулът отговаря.", "The block is at the synapse; the muscle responds."), L("Намалява освобождаването на медиатор; мускулът отговаря.", "It reduces transmitter release; the muscle responds."), L("Запушва Na⁺ каналите и на нерва, и на мускулното влакно.", "It plugs the Na⁺ channels of both nerve and muscle fibre.")],
      expl: L("Без потенциалзависими Na⁺ канали няма потенциал на действие никъде по веригата.", "Without voltage-gated Na⁺ channels there is no action potential anywhere along the chain.") },
    { q: L("Мускулът е блокиран с кураре. Защо неостигминът връща съкращенията?", "The muscle is blocked with curare. Why does neostigmine bring the twitches back?"),
      opts: [L("Разгражда курарето", "It breaks curare down"), L("Спира ацетилхолинестеразата — повече ацетилхолин измества курарето от рецепторите", "It inhibits acetylcholinesterase — more acetylcholine displaces curare from the receptors"), L("Отваря директно Na⁺ каналите на мускула", "It opens the muscle Na⁺ channels directly"), L("Увеличава Ca²⁺ в ретикулума", "It raises Ca²⁺ in the reticulum")], a: 1, lvl: "U",
      why: [L("Неостигминът не е ензим и не разгражда курарето.", "Neostigmine is not an enzyme and does not break curare down."), L("Курарето е конкурентен блокер; надделява по-високата концентрация.", "Curare is a competitive blocker; the higher concentration wins."), L("Не действа върху потенциалзависимите канали.", "It does not act on voltage-gated channels."), L("Не действа върху ретикулума.", "It does not act on the reticulum.")],
      expl: L("В модела потенциалът на пластинката се връща от 21 на 46 mV — отново над прага от 35 mV.", "In the model the endplate potential returns from 21 to 46 mV — above the 35 mV threshold again.") },
    { q: L("С вещество Y потенциалът на крайната пластинка и мускулният потенциал на действие са нормални, но силата е 3 % от P₀. Къде действа Y?", "With drug Y the endplate potential and the muscle action potential are normal, but force is 3 % of P₀. Where does Y act?"),
      opts: [L("На никотиновия рецептор", "At the nicotinic receptor"), L("На Na⁺ каналите на нерва", "At the nerve Na⁺ channels"), L("На рианодиновия рецептор на ретикулума", "At the ryanodine receptor of the reticulum"), L("На ацетилхолинестеразата", "At acetylcholinesterase")], a: 2, lvl: "A",
      why: [L("Тогава потенциалът на пластинката щеше да е нисък.", "Then the endplate potential would be low."), L("Тогава нямаше да има импулс изобщо.", "Then there would be no impulse at all."), L("Дантролен: от ретикулума излиза малко Ca²⁺.", "Dantrolene: little Ca²⁺ leaves the reticulum."), L("Тогава пластинката щеше да е по-висока, не силата по-ниска.", "Then the endplate potential would be higher, not the force lower.")],
      expl: L("Нарушено е свързването възбуждане–съкращение. Дантроленът се ползва при злокачествена хипертермия.", "Excitation–contraction coupling is impaired. Dantrolene is used in malignant hyperthermia.") },
    { q: L("При K⁺ 15 mmol/L мускулът не отговаря на стимул, а при 40 mmol/L развива сила без стимул. Защо?", "At K⁺ 15 mmol/L the muscle does not respond to a stimulus, and at 40 mmol/L it develops force with no stimulus. Why?"),
      opts: [L("При 40 mmol/L Na⁺ каналите се възстановяват", "At 40 mmol/L the Na⁺ channels recover"), L("Силната деполяризация задейства датчика за потенциал в Т-тубулите и Ca²⁺ излиза без потенциал на действие", "Strong depolarisation activates the T-tubule voltage sensor and Ca²⁺ is released with no action potential"), L("K⁺ се свързва с тропонина", "K⁺ binds to troponin"), L("Нервът започва да изпраща импулси сам", "The nerve starts to fire by itself")], a: 1, lvl: "A",
      why: [L("При −34 mV те са напълно инактивирани.", "At −34 mV they are completely inactivated."), L("Калиева контрактура: при 15 mmol/L има само блок, над 25 mmol/L — контрактура.", "Potassium contracture: at 15 mmol/L there is only block, above 25 mmol/L contracture."), L("С тропонина се свързва Ca²⁺.", "It is Ca²⁺ that binds to troponin."), L("Нервът също е в деполяризационен блок.", "The nerve is in depolarisation block too.")],
      expl: L("Контрактурата отминава сама, защото датчикът за потенциал се инактивира.", "The contracture passes by itself because the voltage sensor inactivates.") },
    { q: L("В разтвор с 250 % от тоничността на Рингер мускулното влакно дава потенциал на действие, но не се съкращава. Какво е нарушено?", "In a solution of 250 % of Ringer's tonicity the muscle fibre gives an action potential but does not contract. What is impaired?"),
      opts: [L("Провеждането по нерва", "Nerve conduction"), L("Предаването в синапса", "Synaptic transmission"), L("Свързването възбуждане–съкращение", "Excitation–contraction coupling"), L("Na⁺/K⁺-помпата", "The Na⁺/K⁺ pump")], a: 2, lvl: "A",
      why: [L("Импулсът стига до мускула.", "The impulse reaches the muscle."), L("Има мускулен потенциал на действие, значи синапсът работи.", "There is a muscle action potential, so the synapse works."), L("Свитите влакна прекъсват връзката между Т-тубулите и ретикулума.", "The shrunken fibres break the link between T-tubules and reticulum."), L("Помпата работи; ефектът е незабавен.", "The pump works; the effect is immediate.")],
      expl: L("Над 220 % тоничност електричният отговор остава, а механичният изчезва.", "Above 220 % tonicity the electrical response remains while the mechanical one disappears.") },
    { q: L("В разтвора има кураре. Дразниш първия мускул направо с 3 V, а върху него лежи нервът на втори препарат. Какво прави вторият мускул?", "Curare is in the bath. You stimulate the first muscle directly with 3 V, and the nerve of a second preparation lies on it. What does the second muscle do?"),
      opts: [L("Съкращава се — електричната връзка не зависи от кураре", "It contracts — the electrical link does not depend on curare"), L("Не се съкращава: вторият нерв се възбужда, но неговият синапс е блокиран", "It does not contract: the second nerve is excited, but its synapse is blocked"), L("Не се съкращава: първият мускул не дава ток", "It does not contract: the first muscle gives no current"), L("Развива контрактура", "It develops a contracture")], a: 1, lvl: "A",
      why: [L("Връзката мускул → нерв е електрична, но после идва химичен синапс.", "The muscle → nerve link is electrical, but a chemical synapse follows."), L("Курарето блокира химичния синапс на втория препарат.", "Curare blocks the chemical synapse of the second preparation."), L("Първият мускул се съкращава и дава потенциал на действие.", "The first muscle contracts and gives an action potential."), L("Контрактура дава високият K⁺, не курарето.", "Contracture is caused by high K⁺, not by curare.")],
      expl: L("Електричното предаване не зависи от медиатор, химичното зависи. Опитът на Матеучи показва и двете в една верига.", "Electrical transmission needs no transmitter; chemical transmission does. Matteucci's experiment shows both in one chain.") }
  ];

  /* ---------- РЕЧНИК ---------- */
  const gl = [
    { t: L("Нервно-мускулен препарат", "Nerve–muscle preparation"), re: "нервно-мускулн[а-я]* препарат[а-я]*", d: L("m. gastrocnemius на жаба с n. ischiadicus и парче от бедрената кост; класическият обект за изучаване на възбудимостта.", "The frog gastrocnemius with the sciatic nerve and a piece of femur; the classic object for studying excitability.") },
    { t: L("Разтвор на Рингер", "Ringer's solution"), re: "разтвор[а-я]* на Рингер", d: L("Солев разтвор, който поддържа изолирана тъкан жива. За жаба: около 115 mmol/L Na⁺, 2,5 mmol/L K⁺, 1,8 mmol/L Ca²⁺.", "A salt solution that keeps isolated tissue alive. For the frog: about 115 mmol/L Na⁺, 2.5 mmol/L K⁺, 1.8 mmol/L Ca²⁺.") },
    { t: L("Кимограф", "Kymograph"), re: "кимограф[а-я]*", d: L("Въртящ се барабан, върху който лост записва съкращенията на мускула във времето.", "A rotating drum on which a lever records the contractions of the muscle over time.") },
    { t: L("Латентен период", "Latent period"), re: "латент[а-я]* период[а-я]*", d: L("Времето от стимула до началото на силата: провеждане по нерва + синапс + свързване възбуждане–съкращение.", "The time from the stimulus to the start of force: nerve conduction + synapse + excitation–contraction coupling.") },
    { t: L("Максимален стимул", "Maximal stimulus"), re: "максимал[а-я]* стимул[а-я]*", d: L("Най-слабият стимул, който възбужда всички влакна на нерва; по-силният не увеличава съкращението.", "The weakest stimulus that excites all the fibres of the nerve; a stronger one does not increase the twitch.") },
    { t: L("Назъбен тетанус", "Incomplete tetanus"), re: "назъбен[а-я]* тетанус[а-я]*", d: L("Сумация на съкращения с частично отпускане между стимулите; кривата е назъбена.", "Summation of twitches with partial relaxation between stimuli; the trace is serrated.") },
    { t: L("Гладък тетанус", "Smooth tetanus"), re: "глад[а-я]* тетанус[а-я]*", d: L("Слято съкращение без отпускане между стимулите; най-голямата сила на мускула (P₀).", "Fused contraction with no relaxation between stimuli; the greatest force of the muscle (P₀).") },
    { t: L("Вторично съкращение", "Secondary contraction"), re: "вторичн[а-я]* съкращени[а-я]*", d: L("Опит на Матеучи: токът на потенциала на действие на един мускул възбужда нерва на втори препарат, който лежи върху него.", "Matteucci's experiment: the action-potential current of one muscle excites the nerve of a second preparation lying on it.") },
    { t: L("Калиева контрактура", "Potassium contracture"), re: "калиев[а-я]* контрактур[а-я]*", d: L("Продължително съкращение без потенциал на действие, предизвикано от деполяризация с висок K⁺ (над 25 mmol/L).", "A prolonged contraction with no action potential, caused by depolarisation with high K⁺ (above 25 mmol/L).") },
    { t: L("Деполяризационен блок", "Depolarisation block"), re: "деполяризацион[а-я]* блок[а-я]*", d: L("Невъзбудимост при трайна деполяризация: потенциалзависимите Na⁺ канали остават инактивирани.", "Inexcitability during sustained depolarisation: the voltage-gated Na⁺ channels stay inactivated.") },
    { t: L("Дантролен", "Dantrolene"), re: "дантролен[а-я]*", d: L("Блокер на рианодиновия рецептор: намалява освобождаването на Ca²⁺ от ретикулума. Лекарство при злокачествена хипертермия.", "A ryanodine receptor blocker: it reduces Ca²⁺ release from the reticulum. The drug for malignant hyperthermia.") }
  ];

  /* ---------- ИЗГЛЕД ---------- */
  function view(body) {
    body.innerHTML = `<h2>${TITLE}</h2>`;
    if (!window.FROGCARD || !(window.__M && window.__M.frogprep)) { body.insertAdjacentHTML("beforeend", `<div class="card">${L("Симулацията не се зареди. Презареди страницата.", "The simulation did not load. Reload the page.")}</div>`); return; }
    const card = window.FROGCARD.build(body);
    body.insertAdjacentHTML("beforeend", `<h3>Експерименти</h3><div id="ex"></div>`);
    if (typeof experiments === "function") experiments(body.querySelector("#ex"), EXP, ID, set => {
      if (window.__frogSet) window.__frogSet(set);
      if (card) try { card.scrollIntoView({ behavior: "smooth", block: "start" }); } catch (e) { }
    });
  }

  if (typeof zSection === "function") zSection(ID, { sec: "I", after: "elecsyn", t: L("Нервно-мускулен препарат: опити с жаба", "The nerve–muscle preparation: frog experiments") });
  zRegister(ID, { name: L("Нервно-мускулен препарат", "Nerve–muscle preparation"), view, book, tests, exp: EXP, gl });
})();
